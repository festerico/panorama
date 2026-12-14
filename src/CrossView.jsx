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

// Toma noticias recientes de todos los medios por turnos, para que ninguno acapare el cupo.
function sample(articles, max = 100) {
  const by = {};
  [...articles].sort((a, b) => new Date(b.pubDate || 0) - new Date(a.pubDate || 0)).forEach(a => (by[a.source] ||= []).push(a));
  const out = [];
  for (let i = 0; i < 6; i++) for (const list of Object.values(by)) if (list[i] && out.length < max) out.push(list[i]);
  return out;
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

export function CrossView({ articles, onOpen }) {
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

  return <section className="cross-view">
    <h2>Un hecho, distintas perspectivas</h2>
    {status && <p role="status">{status}</p>}
    {groups?.map((g, i) => <article key={g.title + i} className="cross-story">
      <button type="button" onClick={() => onOpen({ title: g.title, articles: g.articles, topicLabel: 'Cobertura comparada' })}>{g.title} <small>{g.articles.length} notas</small></button>
    </article>)}
  </section>;
}
