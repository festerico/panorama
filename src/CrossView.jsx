import React, { useEffect, useRef, useState } from 'react';
import { coverageStats } from './coverage.js';
import { aboutArgentina, groupAboutArgentina } from './argentina.js';
import { panorama, sharedAcrossSides, sideOf, balancedOutlets, blindSpot, bubbleNote, sidePhrase, outletCount, mineContrast } from './perspectives.js';
import { loadMine, saveMine } from './mine.js';
import { MineSelector } from './MineSelector.jsx';
import { groupScore } from './ranking.js';
import { MediaMark, OutletTag, spectrumColor } from './MediaMark.jsx';
import { timeAgo, timeSpan, fullDate } from './time.js';
import { loadKeywords, saveKeywords, expandTerm, matchArticles, matchGroup } from './keywords.js';
import { pickConnected } from '../api/_shared.js';
import { profileFor } from './mediaProfiles';

const spectrumName = { left: 'Izquierda / centroizquierda', center: 'Centro', right: 'Derecha / centroderecha', public: 'Público', unknown: 'Sin clasificar' };

const validShape = (mode, d) => Boolean(d) && (mode === 'group' ? Array.isArray(d.groups) : mode === 'frame' ? Array.isArray(d.claims) : true);

async function analyze(mode, items) {
  const key = `pan4:${mode}:${items.map(a => a.link || a.title).join('|')}`;
  try { const saved = JSON.parse(localStorage.getItem(key)); if (saved && Date.now() - saved.at < 864e5 && validShape(mode, saved.data)) return saved.data; } catch {}
  const r = await fetch('/api/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode, items: items.map(({ title, summary, link, pubDate }) => ({ title, summary, link, pubDate })) }) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'No se pudo analizar.');
  if (!validShape(mode, data)) throw new Error('La respuesta del servidor llegó incompleta. Probá de nuevo.');
  try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), data })); }
  catch { try { Object.keys(localStorage).filter(k => k.startsWith('pan2:')).forEach(k => localStorage.removeItem(k)); } catch {} }
  return data;
}

const sides = [['left', 'Izq.', spectrumColor('left')], ['center', 'Centro', spectrumColor('center')], ['right', 'Der.', spectrumColor('right')], ['public', 'Público', spectrumColor('public')], ['unknown', 'Sin clasificar', spectrumColor('unknown')]];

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

function Bar({ articles }) {
  const media = [...new Map(articles.map(a => [a.source, profileFor(a.source)])).values()];
  const parts = sides.map(([k, label, color]) => ({ label, color, n: media.filter(p => (p.spectrum || 'unknown') === k).length })).filter(x => x.n);
  return <>
    <div className="cross-bar" aria-hidden="true">{parts.map(p => <i key={p.label} style={{ flex: p.n, background: p.color }} />)}</div>
    <small>{media.length} medios · {parts.map(p => `${p.label} ${p.n}`).join(' · ')}</small>
  </>;
}

const order = ['left', 'center', 'right', 'public', 'unknown'];
const colorOf = spectrum => (sides.find(x => x[0] === spectrum) || sides[4])[2];

function OneMinute({ list, claims, frame }) {
  const bridge = sharedAcrossSides(list, claims).slice(0, 2);
  const names = list.map(a => profileFor(a.source).name);
  const stats = coverageStats(claims, list.length);
  const common = claims.filter((_, k) => stats.kinds[k] === 'todos').slice(0, 2);
  const solo = claims.map((c, k) => ({ c, k })).filter(({ k }) => stats.kinds[k] === 'exclusivo').slice(0, 3);
  const naming = list.map((_, n) => ({ n, terms: frame.texts?.[n]?.terms })).filter(x => x.terms).slice(0, 4);
  if (!bridge.length && !common.length && !solo.length && !naming.length) return null;
  return <section className="cross-minute" aria-label="En un minuto">
    <h3>En un minuto</h3>
    {bridge.length > 0 ? <p><b>Lo que reconocen medios de posiciones distintas:</b> {bridge.map(c => c.claim).join(' · ')}</p>
      : common.length > 0 && <p><b>En todos los medios:</b> {common.map(c => c.claim).join(' · ')}</p>}
    {solo.length > 0 && <><p><b>Lo que informa un solo medio:</b></p><ul>{solo.map(({ c }) => <li key={c.claim}><OutletTag name={names[Number(Object.keys(c.support)[0])]} strong /> {c.claim}</li>)}</ul></>}
    {naming.length > 0 && <><p><b>Cómo lo nombran</b> <small>(interpretación automática)</small></p><ul>{naming.map(({ n, terms }) => <li key={n}><OutletTag name={names[n]} strong /> {terms}</li>)}</ul></>}
  </section>;
}

function SidesPanorama({ list, claims, frame, mine }) {
  const sides = panorama(list, claims);
  const names = list.map(a => profileFor(a.source).name);
  const unclassified = list.map((_, n) => n).filter(n => !sideOf(list[n].source));
  const classified = list.filter(a => sideOf(a.source));
  const weak = classified.filter(a => ['low', 'none'].includes(profileFor(a.source).confidence)).length;
  return <section className="cross-sides" aria-label="Cómo lo ve cada posición">
    <h3>Cómo lo ve cada posición</h3>
    <p className="cross-sides-note">Los medios se agrupan según su orientación (ver la sección Medios). Que una mirada aparezca acá no significa que tenga el mismo respaldo que otra: comparalas con los datos y sus citas.{weak > 0 ? ` ${weak} de ${classified.length} clasificaciones tienen confianza baja.` : ''}</p>
    <div className="cross-sides-grid">{sides.map(s => <div key={s.id} className={`cross-side-col${s.outlets.length ? '' : ' empty'}`}>
      <h4>{s.label}</h4>
      {s.outlets.length ? <>
        <ul className="cross-side-outlets">{s.outlets.map(n => <li key={n}><OutletTag name={names[n]} strong mine={mine.includes(names[n])} />{frame.texts?.[n]?.focus && <span className="focus">Destaca: {frame.texts[n].focus}</span>}</li>)}</ul>
        {s.only.length > 0 && <><p className="lbl">Solo lo cuenta este lado</p><ul>{s.only.slice(0, 3).map(c => <li key={c.claim}>{c.claim}</li>)}</ul></>}
        {s.missing.length > 0 && <><p className="lbl">No lo menciona</p><ul>{s.missing.slice(0, 3).map(c => <li key={c.claim}>{c.claim}</li>)}</ul></>}
      </> : <p className="cross-gap">Ningún medio de este lado cubrió el hecho en las notas analizadas. Puede ser una ausencia real o un medio que la app no sigue.</p>}
    </div>)}</div>
    {unclassified.length > 0 && <p className="cross-sides-note"><small>Sin orientación asignada: {unclassified.map(n => names[n]).join(', ')}.</small></p>}
  </section>;
}

function MineContrast({ list, claims, mine }) {
  if (!mine.length) return null;
  const r = mineContrast(list, claims, mine);
  return <section className="cross-mine-contrast" aria-label="Tus medios frente al resto">
    <h3>Tus medios frente al resto</h3>
    {!r.covered ? <p>Ninguno de tus medios habituales cubrió este hecho en las notas analizadas: todo lo que ves acá viene de medios que no leés.</p> : <>
      {r.theyMiss.length > 0 ? <><p className="lbl">Lo que tus medios no mencionan y informan otros</p><ul>{r.theyMiss.slice(0, 4).map(c => <li key={c.claim}>{c.claim}</li>)}</ul></>
        : <p>En los datos verificados, tus medios no dejan afuera nada de lo que informan los demás.</p>}
      {r.onlyMine.length > 0 && <><p className="lbl">Lo que solo informan tus medios</p><ul>{r.onlyMine.slice(0, 3).map(c => <li key={c.claim}>{c.claim}</li>)}</ul></>}
    </>}
    <p className="note"><small>Que un medio no mencione un dato no prueba que lo haya omitido a propósito: el texto leído puede estar incompleto. Mirá las citas antes de sacar conclusiones.</small></p>
  </section>;
}

function CoverageMap({ list, claims, frame, reveal }) {
  const profiles = list.map(a => profileFor(a.source));
  const stats = coverageStats(claims, list.length);
  const rows = list.map((_, n) => n).sort((a, b) => order.indexOf(profiles[a].spectrum || 'unknown') - order.indexOf(profiles[b].spectrum || 'unknown'));
  const go = k => { reveal?.(); setTimeout(() => { const el = document.getElementById('claim-' + k); if (el) { el.querySelector('details')?.setAttribute('open', ''); el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } }, 0); };
  return <aside className="cross-side" aria-label="Mapa de la cobertura">
    <h3>Mapa de la cobertura</h3>
    <p className="cross-sum">{claims.length} datos verificados: <b>{stats.common}</b> en todos los medios, <b>{stats.exclusive}</b> en uno solo.</p>
    {claims.length > 0 && <div className="cross-matrix" style={{ gridTemplateColumns: `minmax(90px,1.4fr) repeat(${claims.length}, 1fr)` }} role="table" aria-label="Datos informados por cada medio">
      <span />{claims.map((c, k) => <button key={k} type="button" className="cross-col" title={c.claim} onClick={() => go(k)}>{k + 1}</button>)}
      {rows.map(n => <React.Fragment key={n}>
        <span className="cross-rowname"><OutletTag name={profiles[n].name} size={16} /></span>
        {claims.map((c, k) => c.support[n] !== undefined
          ? <i key={k} className={`dot on ${stats.kinds[k] === 'exclusivo' ? 'solo' : ''}`} style={{ background: colorOf(profiles[n].spectrum) }} title={`${profiles[n].name} informa: ${c.claim}`} />
          : <i key={k} className="dot" title={`No se encontró en ${profiles[n].name}: ${c.claim}`} />)}
      </React.Fragment>)}
    </div>}
    <h3>Qué hace cada medio</h3>
    <ul className="cross-media-list">{rows.map(n => {
      const m = stats.media[n], t = frame.texts?.[n];
      return <li key={n}>
        <div className="cross-media-head"><OutletTag name={profiles[n].name} strong size={20} /><em style={{ borderColor: colorOf(profiles[n].spectrum) }}>{spectrumName[profiles[n].spectrum] || profiles[n].orientation}</em></div>
        <div className="cross-meter" title={`${m.reported} de ${claims.length} datos`}><i style={{ width: `${Math.round(m.share * 100)}%`, background: colorOf(profiles[n].spectrum) }} /></div>
        <small>{m.reported}/{claims.length} datos{m.exclusive ? ` · ${m.exclusive} solo acá` : ''}{m.missed ? ` · no trae ${m.missed} que la mayoría sí` : ''}</small>
        {t?.focus && <p className="cross-focus"><b>Énfasis:</b> {t.focus}</p>}
      </li>;
    })}</ul>
    <p className="cross-legend">{sides.filter(x => profiles.some(p => (p.spectrum || 'unknown') === x[0])).map(([k, label, color]) => <span key={k}><i style={{ background: color }} />{label}</span>)}</p>
  </aside>;
}

// Un medio, una nota: dos notas del mismo diario no son dos medios distintos (se conserva la de resumen más largo).
export function onePerOutlet(articles) {
  const by = new Map();
  for (const a of articles) {
    const key = profileFor(a.source).name, cur = by.get(key);
    if (!cur || (a.summary || '').length > (cur.summary || '').length) by.set(key, a);
  }
  return [...by.values()];
}

function ReadList({ list, onRead }) {
  return <section className="cross-read" aria-label="Leer las notas">
    <h3>Leer las notas</h3>
    <ul>{list.map(a => {
      const p = profileFor(a.source);
      return <li key={a.link || a.title}>
        <MediaMark name={p.name} size={24} />
        <div className="cross-read-body"><strong>{p.name}</strong> <small>{spectrumName[p.spectrum] || p.orientation}{a.pubDate && <> · <time dateTime={a.pubDate} title={fullDate(a.pubDate)}>{timeAgo(a.pubDate)}</time></>}</small>
          <a href={a.link} target="_blank" rel="noreferrer">{a.title}</a></div>
        <div className="cross-read-actions">
          {onRead && <button type="button" onClick={() => onRead(a)}>Lectura rápida</button>}
          <a href={a.link} target="_blank" rel="noreferrer">Original ↗</a>
        </div>
      </li>;
    })}</ul>
  </section>;
}

export function Framing({ articles, onRead }) {
  const [frame, setFrame] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const mine = loadMine();
  const list = balancedOutlets(onePerOutlet(articles));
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
    <ReadList list={list} onRead={onRead} />
    {list.length < MIN_OUTLETS && <p className="cross-note">Solo {list.length === 1 ? 'un medio cubrió' : `${list.length} medios cubrieron`} este hecho: la comparación es limitada y no alcanza para hablar de perspectivas.</p>}
    {list.length >= 2 && <SidesPanorama list={list} claims={claims} frame={frame} mine={mine} />}
    <MineContrast list={list} claims={claims} mine={mine} />
    <div className="cross-layout">
    <CoverageMap list={list} claims={claims} frame={frame} reveal={() => setShowAll(true)} />
    <div className="cross-main">
    <OneMinute list={list} claims={claims} frame={frame} />
    <h3>Quién informa qué</h3>
    {!claims.length && <p>No se pudo verificar ningún dato con citas.</p>}
    <ul className="cross-claims">{claims.map((c, k) => (showAll || k < 5) && {c, k}).filter(Boolean).map(({ c, k }) => {
      const have = Object.keys(c.support).map(Number);
      const kind = have.length === list.length ? 'Todos' : have.length === 1 ? 'Solo' : null;
      return <li key={k} id={`claim-${k}`}><details><summary><span className="cross-n">{k + 1}</span>{c.claim}
        <span className="cross-who">{kind === 'Todos' ? <em className="cross-kind">Todos</em> : kind === 'Solo' ? <><em className="cross-kind">Solo</em> <OutletTag name={names[have[0]]} /></> : names.map((name, n) => <OutletTag key={n} name={name} dim={!have.includes(n)} />)}</span></summary>
        {have.map(n => <blockquote key={n}><strong><a href={list[n].link} target="_blank" rel="noreferrer">{names[n]} ↗</a>:</strong> “{c.support[n]}”</blockquote>)}
      </details></li>;
    })}</ul>
    {claims.length > 5 && !showAll && <button type="button" className="cross-more" onClick={() => setShowAll(true)}>Ver los {claims.length} datos</button>}
    <p><small>Tocá un dato para ver las citas. Un medio atenuado significa que no se encontró el dato en el texto leído de esa nota.</small></p>
    <h3>Cómo lo presenta cada uno</h3>
    <div className="cross-grid">{list.map((a, n) => {
      const p = profileFor(a.source), t = frame.texts?.[n];
      const color = (sides.find(x => x[0] === p.spectrum) || sides[4])[2];
      return <article key={a.link || n} className="cross-card" style={{ borderTopColor: color }}>
        <header><OutletTag name={p.name} strong size={20} /><em style={{ borderColor: color }}>{spectrumName[p.spectrum] || p.orientation}</em></header>
        <a href={a.link} target="_blank" rel="noreferrer">{t?.title || a.title} ↗</a>
        {t?.title && t.title !== a.title && <small className="cross-original">{a.title}</small>}
        <small className="cross-depth">{t?.full ? 'Basado en la nota completa' : 'Solo titular y resumen'}</small>
        {t?.focus && <details><summary>Encuadre</summary><dl><dt>Destaca</dt><dd>{t.focus}</dd><dt>Cómo nombra</dt><dd>{t.terms}</dd></dl></details>}
      </article>;
    })}</div>
    <p><small>Los datos con cita están verificados contra el texto leído; el encuadre es una interpretación automática. Si una nota está bloqueada o es paga, se usa solo su resumen.</small></p>
    </div>
    </div>
  </div>;
}

// Un hecho con menos de tres medios no alcanza para hablar de perspectivas: se marca y no encabeza la portada.
const MIN_OUTLETS = 3;

export function CrossView({ articles, loading, error, onOpen, refreshKey = 0, onBusy, mine: mineProp, onMineChange, onGroups, onGoBubble }) {
  const [tab, setTab] = useState('all');
  const [favs, setFavs] = useState(loadFavs);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(favs);
  const [onlyFavs, setOnlyFavs] = useState(true);
  const save = () => { setFavs(draft); setEditing(false); try { localStorage.setItem(FAV_KEY, JSON.stringify(draft)); } catch {} };
  const [keywords, setKeywords] = useState(loadKeywords);
  const [mineOwn, setMineOwn] = useState(loadMine);
  const mine = mineProp ?? mineOwn;
  const persistMine = list => { if (onMineChange) onMineChange(list); else { setMineOwn(list); saveMine(list); } };
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState(null); // { label, terms } de la búsqueda activa
  const persistKeywords = list => { setKeywords(list); saveKeywords(list); };
  const runSearch = async e => {
    e.preventDefault();
    const label = query.trim();
    if (label.length < 2) return;
    setSearch({ label, terms: [label] });
    const terms = await expandTerm(label);
    setSearch(cur => (cur?.label === label ? { label, terms } : cur));
  };
  const saveSearch = () => { if (search && !keywords.some(k => k.label === search.label)) persistKeywords([...keywords, search]); };
  const [groups, setGroups] = useState(null);
  const [onboardDismissed, setOnboardDismissed] = useState(() => { try { return localStorage.getItem('panorama:burbuja-aviso') === '1'; } catch { return false; } });
  const dismissOnboard = () => { setOnboardDismissed(true); try { localStorage.setItem('panorama:burbuja-aviso', '1'); } catch {} };
  const [status, setStatus] = useState('Buscando coincidencias entre medios…');
  useEffect(() => { onGroups?.(groups || [], status); }, [groups, status]); // la sección Tu burbuja necesita los hechos y saber por qué faltan

  // La agrupación se arma una vez por sesión y tema: el refresco de noticias en segundo plano no la reinicia.
  const articlesRef = useRef(articles);
  articlesRef.current = articles;
  const ready = articles.length > 0;
  const handledRefresh = useRef(0);
  useEffect(() => {
    if (!ready) return;
    const lastKey = 'pan3:last:' + favs.join();
    const force = refreshKey !== handledRefresh.current; // el usuario tocó "Actualizar"
    handledRefresh.current = refreshKey;
    let last;
    if (!force) { try { last = JSON.parse(localStorage.getItem(lastKey)); } catch {} }
    if (last && Date.now() - last.at > 1728e5) last = undefined; // más de 48 h: se descarta
    if (last) { setGroups(last.found); setStatus(''); }
    // Una agrupación de menos de 30 minutos se reutiliza sin volver a consultar a Groq.
    if (last && Date.now() - last.at < 18e5) return;
    let alive = true;
    onBusy?.(true);
    const local = () => {
    const list = pickConnected(articlesRef.current, 45);
    if (list.length < 2) { setStatus('No hay coincidencias entre medios en las noticias actuales.'); onBusy?.(false); return; }
    if (!last) setStatus('Buscando coincidencias entre medios…');
    analyze('group', list).then(data => {
      if (!alive) return;
      const found = data.groups.map(g => ({ title: g.title, topic: g.topic, articles: g.ids.map(i => list[i]) }))
        .filter(g => new Set(g.articles.map(a => a.source)).size > 1)
        .sort((a, b) => b.articles.length - a.articles.length).slice(0, 40);
      try { localStorage.setItem(lastKey, JSON.stringify({ at: Date.now(), found })); } catch {}
      setGroups(found); setStatus(found.length ? '' : 'No se encontraron hechos cubiertos por más de un medio.');
    }).catch(e => alive && setStatus(e.message)).finally(() => alive && onBusy?.(false));
    };
    const fromServer = async () => {
      const read = async () => (await fetch('/api/state')).json();
      let state = await read();
      if (state.unavailable) return false;
      if (alive && state.groups) { setGroups(state.groups); setStatus(''); }
      if (!state.groups || force || Date.now() - state.at > 18e5) {
        if (alive && !state.groups) setStatus('Preparando la primera agrupación…');
        const r = await fetch('/api/refresh', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ force }) });
        if (r.ok) { state = await read(); if (alive && state.groups) { setGroups(state.groups); setStatus(state.groups.length ? '' : 'No se encontraron hechos cubiertos por más de un medio.'); } }
        else if (!state.groups) return false;
        else if (alive) { // antes el error se ocultaba y quedaban a la vista hechos viejos sin explicación
          const { error: why } = await r.json().catch(() => ({}));
          setStatus(`No se pudo actualizar la agrupación${why ? `: ${why}` : '.'} Se muestra la del ${fullDate(state.at)}.`);
        }
      }
      return true;
    };
    fromServer().then(ok => { if (!alive) return; if (ok) onBusy?.(false); else local(); }).catch(() => alive && local());
    return () => { alive = false; onBusy?.(false); };
  }, [ready, favs.join(), refreshKey]);

  const fitTab = a => tab === 'all' || (tab === 'ar') === aboutArgentina(a);
  const fitGroup = g => tab === 'all' || (tab === 'ar') === groupAboutArgentina(g);
  const sortedGroups = groups && [...groups].sort((a, b) => groupScore(b) - groupScore(a));
  const shown = sortedGroups?.filter(fitGroup);
  const leadAt = shown ? Math.max(0, shown.findIndex(g => outletCount(g) >= MIN_OUTLETS)) : 0;
  const lead = shown?.[leadAt];
  const outside = shown ? shown.filter((g, i) => i !== leadAt && outletCount(g) >= MIN_OUTLETS && bubbleNote(g.articles, mine)?.kind === 'absent').slice(0, 4) : [];
  const rest = shown ? shown.filter((g, i) => i !== leadAt && !outside.includes(g)) : [];
  useEffect(() => {
    if (!lead) return;
    const items = balancedOutlets(onePerOutlet(lead.articles));
    if (items.length >= 2) analyze('frame', items).catch(() => {}); // deja listo el detalle del hecho principal
  }, [lead?.title]);
  const card = (g, i) => <GroupCard key={g.title + i} g={g} mine={mine} onOpen={onOpen} />;
  const chip = (label, active, onClick) => <button key={label} type="button" aria-pressed={active} onClick={onClick}>{label}</button>;
  const block = (k, extra) => <KeywordBlock key={k.label} label={k.label} terms={k.terms} articles={articles} groups={groups} fitTab={fitTab} fitGroup={fitGroup} card={card} {...extra} />;
  return <section className="cross-view">
    <form className="cross-search" role="search" onSubmit={runSearch}>
      <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar un tema o palabra…" aria-label="Buscar un tema o palabra" />
      <button type="submit">Buscar</button>
    </form>
    {onGoBubble && !mine.length && !onboardDismissed && <aside className="cross-onboard" aria-label="Elegir tus medios"><div><b>¿Qué medios leés?</b> Contanos y te mostramos lo que ellos no cubrieron o cubren desde un solo lado. Se guarda solo en tu navegador.</div><div className="cross-onboard-actions"><button type="button" onClick={onGoBubble}>Elegir mis medios</button><button type="button" className="quiet" onClick={dismissOnboard}>Ahora no</button></div></aside>}
    <div className="cross-toolbar"><div className="cross-tabs">
      {chip('Mis temas', onlyFavs, () => { setOnlyFavs(true); setSearch(null); })}
      {chip('Todos los temas', !onlyFavs, () => { setOnlyFavs(false); setSearch(null); })}
      {chip('Elegir temas', editing, () => { setDraft(favs); setEditing(!editing); })}
    </div>
    <div className="cross-tabs">{[['all', 'Todo'], ['ar', 'Argentina'], ['int', 'Internacional']].map(([id, label]) => chip(label, tab === id, () => setTab(id)))}</div></div>
    {editing && <div className="cross-tabs">{TOPICS.map(([id, label]) => chip(label, draft.includes(id), () => setDraft(draft.includes(id) ? draft.filter(x => x !== id) : [...draft, id])))}{chip('Guardar', false, save)}</div>}
    {editing && <MineSelector mine={mine} onChange={persistMine} />}
    {editing && keywords.length > 0 && <div className="cross-tabs"><small>Mis palabras:</small>{keywords.map(k => <button key={k.label} type="button" title="Quitar de favoritos" onClick={() => persistKeywords(keywords.filter(x => x.label !== k.label))}>{k.label} ×</button>)}</div>}
    {(error || loading || status) && <p role="status">{error || (loading ? 'Reuniendo noticias…' : status)}</p>}
    {search ? block(search, { saved: keywords.some(k => k.label === search.label), onSave: saveSearch, onClose: () => setSearch(null) }) : <>
      {lead && <div className="cross-lead">{card(lead, 0)}</div>}
      {outside.length > 0 && <section><h3 className="cross-section">Fuera de tu burbuja</h3><p><small>Hechos cubiertos por al menos tres medios que ninguno de tus medios habituales cubrió.</small></p><div className="cross-list">{outside.map(card)}</div></section>}
      {onlyFavs && keywords.map(k => block(k, { onRemove: () => persistKeywords(keywords.filter(x => x.label !== k.label)), compact: true }))}
      {shown && !onlyFavs && <div className="cross-list">{rest.map((g, i) => card(g, i + 1))}</div>}
      {shown && onlyFavs && TOPICS.filter(([id]) => favs.includes(id)).map(([id, label]) => {
        const list = rest.filter(g => (favs.includes(g.topic) ? g.topic : groupTopic(g, favs)) === id);
        // Sin comparación posible: se muestran las notas sueltas más recientes del tema.
        const used = new Set(shown.flatMap(g => g.articles.map(a => a.link || a.title)));
        const loose = list.length ? [] : articles.filter(a => !used.has(a.link || a.title) && topicsOf(a).includes(id) && fitTab(a))
          .sort((a, b) => new Date(b.pubDate || 0) - new Date(a.pubDate || 0)).slice(0, 4);
        const above = [lead, ...outside].some(g => g && (favs.includes(g.topic) ? g.topic : groupTopic(g, favs)) === id);
        return <section key={id}><h3 className="cross-section">{label}</h3>{list.length ? <div className="cross-list">{list.map(card)}</div> : loose.length ? <><p><small>Sin comparación por ahora. Notas recientes de un solo medio:</small></p>
          <div className="cross-list">{loose.map(a => <LooseNote key={a.link || a.title} a={a} />)}</div></>
          : <p><small>{above ? 'Los hechos de este tema ya aparecen más arriba.' : 'Los feeds no trajeron notas de este tema.'}</small></p>}</section>;
      })}
    </>}
  </section>;
}

// Tarjeta de un hecho: la usan la portada y la sección Tu burbuja.
export function GroupCard({ g, mine, onOpen }) {
  return <article className="cross-story">
    <button type="button" onClick={() => onOpen({ title: g.title, articles: g.articles, topicLabel: 'Cobertura comparada' })}>{g.title}</button>
    <p className="cross-media">{[...new Map(g.articles.map(a => [profileFor(a.source).name, profileFor(a.source)])).values()].map(p => <span key={p.name} className="cm"><MediaMark name={p.name} size={20} />{p.name}</span>)}</p>
    <GroupTime articles={g.articles} />
    {g.brief && <div className="cross-brief"><p><b>En común:</b> {g.brief.common}</p>{g.brief.differ && <p><b>Difieren:</b> {g.brief.differ}</p>}</div>}
    <PerspectiveFlags articles={g.articles} mine={mine} />
    {outletCount(g) < MIN_OUTLETS && <p className="cross-limited">Cobertura limitada: {outletCount(g)} medios, la comparación es parcial.</p>}
    <Bar articles={g.articles} />
  </article>;
}

function PerspectiveFlags({ articles, mine }) {
  const blind = blindSpot(articles), bubble = bubbleNote(articles, mine);
  return <>
    {blind && <p className="cross-blind"><b>Punto ciego:</b> solo lo cubren medios de {sidePhrase(blind.only)}.</p>}
    {bubble?.kind === 'absent' && <p className="cross-bubble"><b>Fuera de tu burbuja:</b> ninguno de tus medios lo cubrió.</p>}
    {bubble?.kind === 'oneSide' && <p className="cross-bubble"><b>Tus medios lo cubren desde {sidePhrase(bubble.mine)}.</b> Mirá cómo lo cuentan {bubble.others.map(sidePhrase).join(' y ')}.</p>}
  </>;
}

function GroupTime({ articles }) {
  const t = timeSpan(articles);
  if (!t) return null;
  return <p className={`cross-time${t.stale ? ' stale' : ''}`}>
    <time dateTime={new Date(t.latest).toISOString()} title={fullDate(t.latest)}>{t.stale ? `Cobertura de ${t.last}` : `Última nota ${t.last}`}</time>
    {t.spread >= 3 * 36e5 && <> · primera nota {t.first}</>}
  </p>;
}

function LooseNote({ a }) {
  return <article className="cross-story">
    <a href={a.link} target="_blank" rel="noreferrer">{a.title} ↗</a>
    <p className="cross-media"><span className="cm"><MediaMark name={profileFor(a.source).name} size={20} />{profileFor(a.source).name}</span>{a.pubDate && <> · <time dateTime={a.pubDate} title={fullDate(a.pubDate)}>{timeAgo(a.pubDate)}</time></>}</p>
  </article>;
}

// Resultados de una palabra o tema: hechos ya comparados, hechos nuevos agrupados al momento y notas sueltas.
function KeywordBlock({ label, terms, articles, groups, fitTab, fitGroup, card, saved, onSave, onRemove, onClose, compact }) {
  const matchedGroups = (groups || []).filter(g => matchGroup(g, terms) && fitGroup(g));
  const inGroups = new Set(matchedGroups.flatMap(g => g.articles.map(a => a.link || a.title)));
  const loose = matchArticles(articles, terms).filter(a => !inGroups.has(a.link || a.title) && fitTab(a))
    .sort((a, b) => new Date(b.pubDate || 0) - new Date(a.pubDate || 0));
  const looseKey = loose.slice(0, 40).map(a => a.link || a.title).join('|');
  const [extra, setExtra] = useState([]);
  useEffect(() => {
    const pool = loose.slice(0, 40);
    if (new Set(pool.map(a => a.source)).size < 2) { setExtra([]); return; }
    let alive = true;
    analyze('group', pool).then(d => alive && setExtra(d.groups.map(g => ({ title: g.title, topic: g.topic, articles: g.ids.map(i => pool[i]) }))
      .filter(g => new Set(g.articles.map(a => a.source)).size > 1))).catch(() => alive && setExtra([]));
    return () => { alive = false; };
  }, [looseKey]);
  const inExtra = new Set(extra.flatMap(g => g.articles.map(a => a.link || a.title)));
  const rest = loose.filter(a => !inExtra.has(a.link || a.title));
  const all = [...matchedGroups, ...extra];
  return <section className="cross-keyword">
    <h3 className="cross-section">{compact ? `★ ${label}` : `Resultados para “${label}”`}</h3>
    <p className="cross-terms"><small>{terms.length > 1 ? `También busca: ${terms.filter(t => t !== label).join(', ')}. ` : ''}</small>
      {onSave && !saved && <button type="button" onClick={onSave}>☆ Guardar en favoritos</button>}
      {onSave && saved && <small>★ Guardada en tus favoritos</small>}
      {onRemove && <button type="button" onClick={onRemove}>Quitar de favoritos</button>}
      {onClose && <button type="button" onClick={onClose}>Volver a la portada</button>}</p>
    {all.length > 0 && <div className="cross-list">{all.map(card)}</div>}
    {rest.length > 0 && <><p><small>{all.length ? 'Otras notas, de un solo medio:' : 'Notas de un solo medio:'}</small></p>
      <div className="cross-list">{rest.slice(0, 12).map(a => <LooseNote key={a.link || a.title} a={a} />)}</div></>}
    {!all.length && !rest.length && <p><small>No hay notas sobre esto en las noticias actuales.</small></p>}
  </section>;
}
