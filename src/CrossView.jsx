import React, { useEffect, useState } from 'react';
import { profileFor } from './mediaProfiles';

const spectrumName = { left: 'Izquierda / centroizquierda', center: 'Centro', right: 'Derecha / centroderecha', public: 'Público', unknown: 'Sin clasificar' };

async function analyze(mode, items) {
  const key = `pan3:${mode}:${items.map(a => a.link || a.title).join('|')}`;
  try { const saved = JSON.parse(localStorage.getItem(key)); if (saved && Date.now() - saved.at < 864e5) return saved.data; } catch {}
  const r = await fetch('/api/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode, items: items.map(({ title, summary }) => ({ title, summary })) }) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'No se pudo analizar.');
  try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), data })); }
  catch { try { Object.keys(localStorage).filter(k => k.startsWith('pan2:')).forEach(k => localStorage.removeItem(k)); } catch {} }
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

// Sin un nombre propio, cifra o entidad en común con otro medio, un titular casi no puede agruparse: no se envía.
const hooks = a => new Set([...(a.entities || []).map(e => e.name), ...(a.title.match(/\p{Lu}[\p{L}]{3,}|\p{Lu}{2,}|\d{2,}/gu) || [])]
  .map(w => w.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().slice(0, 5)));
function candidates(articles) {
  const seen = new Map();
  const all = articles.map(a => [a, hooks(a)]);
  all.forEach(([a, h]) => h.forEach(w => (seen.get(w) || seen.set(w, new Set()).get(w)).add(a.source)));
  return all.filter(([, h]) => [...h].some(w => seen.get(w).size > 1)).map(([a]) => a);
}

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
  const [attempt, setAttempt] = useState(0);
  const list = articles.slice(0, 8);
  const id = list.map(a => a.link || a.title).join('|');
  useEffect(() => {
    let alive = true;
    setFrame(null);
    analyze('frame', list).then(d => alive && setFrame({ id, ...d })).catch(e => alive && setFrame({ id, error: e.message }));
    return () => { alive = false; };
  }, [id, attempt]);
  if (frame?.id !== id) return <p role="status" className="cross-loading">Analizando encuadres…</p>;
  if (frame.error) return <p>{frame.error} <button type="button" onClick={() => setAttempt(attempt + 1)}>Reintentar</button></p>;
  const names = list.map(a => profileFor(a.source).name);
  const claims = [...(frame.claims || [])].sort((a, b) => Object.keys(b.support).length - Object.keys(a.support).length);
  return <div className="cross-view">
    <h3>Quién informa qué</h3>
    {!claims.length && <p>No se pudo verificar ningún dato con citas.</p>}
    <ul className="cross-claims">{claims.map((c, k) => {
      const have = Object.keys(c.support).map(Number);
      return <li key={k}><details><summary>{c.claim}
        <span>{have.length === list.length ? <b>Todos</b> : names.map((name, n) => <b key={n} className={have.includes(n) ? '' : 'off'}>{name}</b>)}</span></summary>
        {have.map(n => <blockquote key={n}><strong>{names[n]}:</strong> “{c.support[n]}”</blockquote>)}
      </details></li>;
    })}</ul>
    <p><small>Tocá un dato para ver las citas. Un medio atenuado significa que no se encontró el dato en su titular o resumen, no que lo haya omitido en la nota.</small></p>
    <h3>Cómo lo presenta cada uno</h3>
    <div className="cross-grid">{list.map((a, n) => {
      const p = profileFor(a.source), t = frame.texts?.[n];
      const color = (sides.find(x => x[0] === p.spectrum) || sides[4])[2];
      return <article key={a.link || n} className="cross-card" style={{ borderTopColor: color }}>
        <header><strong>{p.name}</strong><em style={{ borderColor: color }}>{spectrumName[p.spectrum] || p.orientation}</em></header>
        <a href={a.link} target="_blank" rel="noreferrer">{t?.title || a.title} ↗</a>
        {t?.title && t.title !== a.title && <small className="cross-original">{a.title}</small>}
        {t?.focus && <details><summary>Encuadre</summary><dl><dt>Destaca</dt><dd>{t.focus}</dd><dt>Cómo nombra</dt><dd>{t.terms}</dd></dl></details>}
      </article>;
    })}</div>
    <p><small>El encuadre es una interpretación automática, sin verificar.</small></p>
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
    const lastKey = 'pan3:last:' + favs.join();
    let last;
    try { last = JSON.parse(localStorage.getItem(lastKey)); } catch {}
    if (last) { setGroups(last.found); setStatus(''); }
    // Una agrupación de menos de 30 minutos se reutiliza sin volver a consultar a Groq.
    if (last && Date.now() - last.at < 18e5) return;
    let alive = true;
    const preferred = articles.filter(a => topicsOf(a).some(id => favs.includes(id)));
    // Cada tema favorito aporta titulares, para que política y guerra no ocupen todo el cupo.
    const pool = candidates(articles);
    const queues = favs.map(id => sample(pool.filter(a => topicsOf(a).includes(id))));
    const picked = new Set();
    for (let i = 0; i < 70; i++) for (const q of queues) if (q[i] && picked.size < 70) picked.add(q[i]);
    const list = picked.size >= 20 ? [...picked] : sample(pool);
    if (!last) { setGroups(null); setStatus('Buscando coincidencias entre medios…'); }
    analyze('group', list).then(data => {
      if (!alive) return;
      const found = data.groups.map(g => ({ title: g.title, topic: g.topic, articles: g.ids.map(i => list[i]) }))
        .filter(g => new Set(g.articles.map(a => a.source)).size > 1)
        .sort((a, b) => b.articles.length - a.articles.length).slice(0, 30);
      try { localStorage.setItem(lastKey, JSON.stringify({ at: Date.now(), found })); } catch {}
      setGroups(found); setStatus(found.length ? '' : 'No se encontraron hechos cubiertos por más de un medio.');
    }).catch(e => alive && setStatus(e.message));
    return () => { alive = false; };
  }, [articles, favs.join()]);

  const shown = groups?.filter(g => tab === 'all' || (tab === 'ar' ? g.articles.filter(isLocal).length * 2 >= g.articles.length : g.articles.some(a => !isLocal(a))));
  const card = (g, i) => <article key={g.title + i} className="cross-story">
    <button type="button" onClick={() => onOpen({ title: g.title, articles: g.articles, topicLabel: 'Cobertura comparada' })}>{g.title}</button>
    <p className="cross-media">{[...new Set(g.articles.map(a => profileFor(a.source).name))].join(' · ')}</p>
    <Bar articles={g.articles} />
  </article>;
  const chip = (label, active, onClick) => <button key={label} type="button" aria-pressed={active} onClick={onClick}>{label}</button>;
  return <section className="cross-view">
    <div className="cross-toolbar"><div className="cross-tabs">
      {chip('Mis temas', onlyFavs, () => setOnlyFavs(true))}
      {chip('Todos los temas', !onlyFavs, () => setOnlyFavs(false))}
      {chip('Elegir temas', editing, () => { setDraft(favs); setEditing(!editing); })}
    </div>
    <div className="cross-tabs">{[['all', 'Todo'], ['ar', 'Argentina'], ['int', 'Internacional']].map(([id, label]) => chip(label, tab === id, () => setTab(id)))}</div></div>
    {editing && <div className="cross-tabs">{TOPICS.map(([id, label]) => chip(label, draft.includes(id), () => setDraft(draft.includes(id) ? draft.filter(x => x !== id) : [...draft, id])))}{chip('Guardar', false, save)}</div>}
    {(error || loading || status) && <p role="status">{error || (loading ? 'Reuniendo noticias…' : status)}</p>}
    {shown?.length > 0 && <div className="cross-lead">{card(shown[0], 0)}</div>}
    {shown && !onlyFavs && <div className="cross-list">{shown.slice(1).map((g, i) => card(g, i + 1))}</div>}
    {shown && onlyFavs && TOPICS.filter(([id]) => favs.includes(id)).map(([id, label]) => {
      const list = shown.slice(1).filter(g => (favs.includes(g.topic) ? g.topic : groupTopic(g, favs)) === id);
      // Sin comparación posible: se muestran las notas sueltas más recientes del tema.
      const used = new Set(shown.flatMap(g => g.articles.map(a => a.link || a.title)));
      const loose = list.length ? [] : articles.filter(a => !used.has(a.link || a.title) && topicsOf(a).includes(id) && (tab === 'all' || (tab === 'ar') === isLocal(a)))
        .sort((a, b) => new Date(b.pubDate || 0) - new Date(a.pubDate || 0)).slice(0, 4);
      return <section key={id}><h3 className="cross-section">{label}</h3>{list.length ? <div className="cross-list">{list.map(card)}</div> : loose.length ? <><p><small>Sin comparación por ahora. Notas recientes de un solo medio:</small></p>
        <div className="cross-list">{loose.map(a => <article key={a.link || a.title} className="cross-story"><a href={a.link} target="_blank" rel="noreferrer">{a.title} ↗</a><p className="cross-media">{profileFor(a.source).name}</p></article>)}</div></>
        : <p><small>Los feeds no trajeron notas de este tema.</small></p>}</section>;
    })}
  </section>;
}
