import React, { useEffect, useState } from 'react';
import { profileFor } from './mediaProfiles';

const spectrumName = { left: 'Izquierda / centroizquierda', center: 'Centro', right: 'Derecha / centroderecha', public: 'Público', unknown: 'Sin clasificar' };

async function analyze(mode, items) {
  const key = `pan:${mode}:${items.map(a => a.link || a.title).join('|')}`;
  try { const saved = sessionStorage.getItem(key); if (saved) return JSON.parse(saved); } catch {}
  const r = await fetch('/api/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode, items: items.map(({ title, summary }) => ({ title, summary })) }) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'No se pudo analizar.');
  try { sessionStorage.setItem(key, JSON.stringify(data)); } catch {}
  return data;
}

const isLocal = a => (a.country || profileFor(a.source).country) === 'Argentina';
const sides = [['left', 'Izq.', '#c0504d'], ['center', 'Centro', '#8e7cc3'], ['right', 'Der.', '#3d78b8'], ['public', 'Público', '#4e9a6b'], ['unknown', 'Sin clasificar', '#999']];

// Cupos separados para que lo argentino no quede tapado por el volumen internacional.
function sample(articles) {
  const take = (list, max) => {
    const by = {};
    [...list].sort((a, b) => new Date(b.pubDate || 0) - new Date(a.pubDate || 0)).forEach(a => (by[a.source] ||= []).push(a));
    const out = [];
    for (let i = 0; i < 12; i++) for (const l of Object.values(by)) if (l[i] && out.length < max) out.push(l[i]);
    return out;
  };
  return [...take(articles.filter(isLocal), 45), ...take(articles.filter(a => !isLocal(a)), 55)];
}

function Bar({ articles }) {
  const media = [...new Map(articles.map(a => [a.source, profileFor(a.source)])).values()];
  const parts = sides.map(([k, label, color]) => ({ label, color, n: media.filter(p => (p.spectrum || 'unknown') === k).length })).filter(x => x.n);
  return <>
    <div className="cross-bar" aria-hidden="true">{parts.map(p => <i key={p.label} style={{ flex: p.n, background: p.color }} />)}</div>
    <small>{media.length} medios · {parts.map(p => `${p.label} ${p.n}`).join(' · ')}</small>
  </>;
}

export function Framing({ articles }) {
  const [frame, setFrame] = useState(null);
  const list = articles.slice(0, 8);
  const id = list.map(a => a.link || a.title).join('|');
  useEffect(() => {
    let alive = true;
    setFrame(null);
    analyze('frame', list).then(d => alive && setFrame({ id, ...d })).catch(e => alive && setFrame({ id, error: e.message }));
    return () => { alive = false; };
  }, [id]);
  if (frame?.id !== id) return <p role="status">Analizando encuadres…</p>;
  return <div className="cross-view">
    {frame.error ? <p>{frame.error}</p> : <p><strong>En común:</strong> {frame.common}</p>}
    <div className="cross-grid">{list.map((a, n) => {
      const p = profileFor(a.source), t = frame.texts?.[n];
      return <div key={a.link || n} className="cross-card">
        <strong>{p.name}</strong> <small>{spectrumName[p.spectrum] || p.orientation}</small>
        <p><a href={a.link} target="_blank" rel="noreferrer">{a.title}</a></p>
        {t && <dl><dt>Destaca</dt><dd>{t.focus}</dd><dt>Cómo nombra</dt><dd>{t.terms}</dd><dt>Voces</dt><dd>{t.voices}</dd><dt>No incluye</dt><dd>{t.absent}</dd></dl>}
        {t?.quote && <blockquote>“{t.quote}”</blockquote>}
      </div>;
    })}</div>
    <p><small>Análisis automático sobre titular y resumen, no sobre la nota completa.</small></p>
  </div>;
}

export function CrossView({ articles, loading, error, onOpen }) {
  const [tab, setTab] = useState('all');
  const [groups, setGroups] = useState(null);
  const [status, setStatus] = useState('Buscando coincidencias entre medios…');

  useEffect(() => {
    if (!articles.length) return;
    let alive = true;
    const list = sample(articles);
    analyze('group', list).then(data => {
      if (!alive) return;
      const found = data.groups.map(g => ({ title: g.title, articles: g.ids.map(i => list[i]) }))
        .filter(g => new Set(g.articles.map(a => a.source)).size > 1)
        .sort((a, b) => b.articles.length - a.articles.length).slice(0, 15);
      setGroups(found); setStatus(found.length ? '' : 'No se encontraron hechos cubiertos por más de un medio.');
    }).catch(e => alive && setStatus(e.message));
    return () => { alive = false; };
  }, [articles]);

  const shown = groups?.filter(g => tab === 'all' || (tab === 'ar' ? g.articles.filter(isLocal).length * 2 >= g.articles.length : g.articles.some(a => !isLocal(a))));
  return <section className="cross-view">
    <h2>Un hecho, distintas perspectivas</h2>
    <div className="cross-tabs">{[['all', 'Todo'], ['ar', 'Argentina'], ['int', 'Internacional']].map(([id, label]) => <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>)}</div>
    {(error || loading || status) && <p role="status">{error || (loading ? 'Reuniendo noticias…' : status)}</p>}
    {groups?.length > 0 && !shown.length && <p>No hay hechos comparables en esta pestaña.</p>}
    {shown?.map((g, i) => <article key={g.title + i} className="cross-story">
      <button type="button" onClick={() => onOpen({ title: g.title, articles: g.articles, topicLabel: 'Cobertura comparada' })}>{g.title}</button>
      <Bar articles={g.articles} />
    </article>)}
  </section>;
}
