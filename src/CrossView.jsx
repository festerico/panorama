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

const TOPICS = [['politics','Política'],['war','Guerras'],['geopolitics','Geopolítica'],['economy','Economía'],['technology','Tecnología'],['science','Ciencia'],['climate','Clima'],['energy','Energía'],['health','Salud'],['society','Sociedad'],['sports','Deportes']];
const FAV_KEY = 'panorama:favoritos';
const loadFavs = () => {
  try { const v = JSON.parse(localStorage.getItem(FAV_KEY)); if (Array.isArray(v)) return v; } catch {}
  return ['politics', 'war', 'geopolitics', 'economy', 'technology'];
};
const topicsOf = a => (a.topics?.length ? a.topics.map(t => t.id) : [a.topic]);
// Tema del grupo: el favorito presente en más notas (al menos la mitad).
const groupTopic = (g, favs) => favs.map(id => [id, g.articles.filter(a => topicsOf(a).includes(id)).length])
  .filter(([, n]) => n * 2 >= g.articles.length).sort((a, b) => b[1] - a[1])[0]?.[0];

// Cupos separados para que lo argentino no quede tapado por el volumen internacional.
function sample(articles) {
  const take = (list, max) => {
    const by = {};
    [...list].sort((a, b) => new Date(b.pubDate || 0) - new Date(a.pubDate || 0)).forEach(a => (by[a.source] ||= []).push(a));
    const out = [];
    for (let i = 0; i < 12; i++) for (const l of Object.values(by)) if (l[i] && out.length < max) out.push(l[i]);
    return out;
  };
  return [...take(articles.filter(isLocal), 30), ...take(articles.filter(a => !isLocal(a)), 40)];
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
    {frame.error ? <p>{frame.error}</p> : <div className="cross-common"><span>Lo que comparten</span><p>{frame.common}</p></div>}
    <div className="cross-grid">{list.map((a, n) => {
      const p = profileFor(a.source), t = frame.texts?.[n];
      const color = (sides.find(x => x[0] === p.spectrum) || sides[4])[2];
      return <article key={a.link || n} className="cross-card" style={{ borderTopColor: color }}>
        <header><strong>{p.name}</strong><em style={{ borderColor: color }}>{spectrumName[p.spectrum] || p.orientation}</em></header>
        <a href={a.link} target="_blank" rel="noreferrer">{t?.title || a.title} ↗</a>
        {t?.title && t.title !== a.title && <small className="cross-original">{a.title}</small>}
        {t && <dl>{[['Destaca', t.focus], ['Cómo nombra', t.terms], ['A quién cita', t.voices], ['No incluye', t.absent]].map(([k, v]) => v && <React.Fragment key={k}><dt>{k}</dt><dd>{v}</dd></React.Fragment>)}</dl>}
        {t?.quote && <blockquote>“{t.quote}”</blockquote>}
      </article>;
    })}</div>
    <p><small>Análisis automático sobre titular y resumen, no sobre la nota completa.</small></p>
  </div>;
}

export function CrossView({ articles, loading, error, onOpen }) {
  const [tab, setTab] = useState('all');
  const [favs, setFavs] = useState(loadFavs);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(favs);
  const [onlyFavs, setOnlyFavs] = useState(true);
  const save = () => { setFavs(draft); setEditing(false); try { localStorage.setItem(FAV_KEY, JSON.stringify(draft)); } catch {} };
  const [groups, setGroups] = useState(null);
  const [status, setStatus] = useState('Buscando coincidencias entre medios…');

  useEffect(() => {
    if (!articles.length) return;
    let alive = true;
    const preferred = articles.filter(a => topicsOf(a).some(id => favs.includes(id)));
    const list = sample(preferred.length >= 30 ? preferred : articles);
    setGroups(null); setStatus('Buscando coincidencias entre medios…');
    analyze('group', list).then(data => {
      if (!alive) return;
      const found = data.groups.map(g => ({ title: g.title, articles: g.ids.map(i => list[i]) }))
        .filter(g => new Set(g.articles.map(a => a.source)).size > 1)
        .sort((a, b) => b.articles.length - a.articles.length).slice(0, 30);
      setGroups(found); setStatus(found.length ? '' : 'No se encontraron hechos cubiertos por más de un medio.');
    }).catch(e => alive && setStatus(e.message));
    return () => { alive = false; };
  }, [articles, favs.join()]);

  const shown = groups?.filter(g => tab === 'all' || (tab === 'ar' ? g.articles.filter(isLocal).length * 2 >= g.articles.length : g.articles.some(a => !isLocal(a))));
  const card = (g, i) => <article key={g.title + i} className="cross-story">
    <button type="button" onClick={() => onOpen({ title: g.title, articles: g.articles, topicLabel: 'Cobertura comparada' })}>{g.title}</button>
    <Bar articles={g.articles} />
  </article>;
  const chip = (label, active, onClick) => <button key={label} type="button" aria-pressed={active} onClick={onClick}>{label}</button>;
  return <section className="cross-view">
    <h2>Un hecho, distintas perspectivas</h2>
    <div className="cross-tabs">
      {chip('Mis temas', onlyFavs, () => setOnlyFavs(true))}
      {chip('Todos los temas', !onlyFavs, () => setOnlyFavs(false))}
      {chip('Elegir temas', editing, () => { setDraft(favs); setEditing(!editing); })}
    </div>
    {editing && <div className="cross-tabs">{TOPICS.map(([id, label]) => chip(label, draft.includes(id), () => setDraft(draft.includes(id) ? draft.filter(x => x !== id) : [...draft, id])))}{chip('Guardar', false, save)}</div>}
    <div className="cross-tabs">{[['all', 'Todo'], ['ar', 'Argentina'], ['int', 'Internacional']].map(([id, label]) => chip(label, tab === id, () => setTab(id)))}</div>
    {(error || loading || status) && <p role="status">{error || (loading ? 'Reuniendo noticias…' : status)}</p>}
    {shown && !onlyFavs && shown.map(card)}
    {shown && onlyFavs && TOPICS.filter(([id]) => favs.includes(id)).map(([id, label]) => {
      const list = shown.filter(g => groupTopic(g, favs) === id);
      return <section key={id}><h3>{label}</h3>{list.length ? list.map(card) : <p><small>Sin hechos comparables por ahora.</small></p>}</section>;
    })}
  </section>;
}
