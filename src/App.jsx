import React, { useEffect, useMemo, useRef, useState } from 'react';
import { enqueueTranslation, getTranslationCache, setTranslationCache } from './translationQueue';
import { mediaProfiles, profileFor } from './mediaProfiles';
import { CrossView, Framing } from './CrossView';
import { OutletTag } from './MediaMark.jsx';
import { BubbleView } from './Bubble.jsx';
import { loadMine, saveMine } from './mine.js';
import { timeSpan, timeAgo, fullDate } from './time';

const topics = [
  { id:'geopolitics', label:'Geopolítica' },
  { id:'all', label:'Todas las áreas' }, { id:'politics', label:'Política y diplomacia' },
  { id:'economy', label:'Economía' }, { id:'war', label:'Guerras y conflictos' },
  { id:'technology', label:'Tecnología' }, { id:'science', label:'Ciencia y espacio' },
  { id:'climate', label:'Clima y ambiente' }, { id:'energy', label:'Energía' },
  { id:'health', label:'Salud' }, { id:'society', label:'Sociedad y derechos' },
  { id:'sports', label:'Deportes' }, { id:'other', label:'Otros temas' }
];
const spectrumOrder = ['left','center','right','agency','institutional','state','unknown'];
// Cada nota es la unidad: la agrupación por hecho la hace la portada con Groq, no el servidor.
function toStories(data) {
  const seen = new Set();
  return (data.articles || (data.stories || []).flatMap(s => s.articles)).filter(a => a.link && !seen.has(a.link) && seen.add(a.link)).map(a => ({
    id: a.link, title: a.title, summary: a.summary, topic: a.topic || a.topics?.[0]?.id, topics: a.topics || [],
    topicLabel: a.topics?.[0]?.label || topics.find(t => t.id === a.topic)?.label || 'Actualidad',
    entities: a.entities || [], regions: [...new Set((a.entities || []).map(e => e.region).filter(Boolean))], articles: [a], updatedAt: a.pubDate
  }));
}

const formatDate = value => {
  if (!value) return 'Fecha no disponible';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Fecha no disponible' : date.toLocaleString('es-AR', { dateStyle:'medium', timeStyle:'short' });
};
function ArticleTranslation({ article, compact = false, titleId, hideSummary = false }) {
  const language = String(article.language || '').toLowerCase().slice(0, 2);
  const originalTitle = article.title || '';
  const originalSummary = article.summary || '';
  const [translated, setTranslated] = useState(null);
  const [status, setStatus] = useState(language === 'es' ? 'original' : 'waiting');
  const [showOriginal, setShowOriginal] = useState(false);
  const hostRef = useRef(null);
  const [isNearViewport, setIsNearViewport] = useState(false);

  useEffect(() => {
    if (language === 'es' || !language || (!originalTitle && !originalSummary)) {
      setStatus('original');
      return;
    }
    const node = hostRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setIsNearViewport(true);
      return;
    }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setIsNearViewport(true);
        observer.disconnect();
      }
    }, { rootMargin: '320px 0px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [language, originalTitle, originalSummary]);

  useEffect(() => {
    if (!language || language === 'es' || (!originalTitle && !originalSummary) || !isNearViewport) return;
    let cancelled = false;
    const source = `${language}\u241f${originalTitle}\u241f${originalSummary}`;
    let hash = 2166136261;
    for (let i = 0; i < source.length; i++) { hash ^= source.charCodeAt(i); hash = Math.imul(hash, 16777619); }
    const cacheKey = `panorama:translation:v4:${(hash >>> 0).toString(36)}`;
    const cooldownKey = `${cacheKey}:retry-after`;
    try {
      const retryAfter = Number(localStorage.getItem(cooldownKey) || 0);
      if (retryAfter > Date.now()) { setStatus('unavailable'); return; }
      if (retryAfter) localStorage.removeItem(cooldownKey);
    } catch { /* El almacenamiento local es opcional. */ }
    setStatus('loading');
    enqueueTranslation(cacheKey, async () => {
      const cached = await getTranslationCache(cacheKey);
      if (cached?.title && typeof cached.title === 'string') return { ...cached, cached: true };
      const response = await fetch('/api/translate', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ texts: [originalTitle, originalSummary || originalTitle], sourceLanguage: language, targetLanguage: 'es' })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Traducción no disponible');
      const result = { title: data.translations[0], summary: originalSummary ? data.translations[1] : '', engine: data.engine };
      await setTranslationCache(cacheKey, result);
      try { localStorage.removeItem(cooldownKey); } catch { /* opcional */ }
      return result;
    }).then(result => {
      if (!cancelled) { setTranslated(result); setStatus('ready'); }
    }).catch(() => {
      try { localStorage.setItem(cooldownKey, String(Date.now() + 15 * 60 * 1000)); } catch { /* opcional */ }
      if (!cancelled) setStatus('unavailable');
    });
    return () => { cancelled = true; };
  }, [language, originalTitle, originalSummary, isNearViewport]);

  const useTranslation = status === 'ready' && !showOriginal;
  const TitleTag = compact ? 'h3' : 'h2';
  return <div className={`article-translation ${compact ? 'translation-compact' : ''}`} ref={hostRef}>
    {language && language !== 'es' && <div className="translation-toolbar">
      <span className={`translation-state ${status}`}>{status === 'waiting' ? 'Traducción en espera' : status === 'loading' ? 'Traduciendo al español…' : status === 'ready' ? `Español · ${translated?.engine || 'caché'}` : status === 'unavailable' ? 'Traducción no disponible por ahora: se muestra el original' : 'Original en español'}</span>
      {status === 'ready' && <button type="button" onClick={() => setShowOriginal(value => !value)}>{showOriginal ? 'Ver en español' : 'Ver original'}</button>}
    </div>}
    <TitleTag id={titleId}>{useTranslation ? translated.title : originalTitle}</TitleTag>
    {!hideSummary && (useTranslation ? translated.summary : originalSummary) && <p>{useTranslation ? translated.summary : originalSummary}</p>}
  </div>;
}

function SpectrumTag({ profile }) {
  return <span className={`bias ${profile.spectrum}`}>{profile.orientation}</span>;
}
function SourceProfile({ source, compact = false }) {
  const profile = profileFor(source);
  return <div className="source-profile">
    <div className="source-profile-head"><div><OutletTag name={profile.name} strong size={24} /><small>{profile.country} · {profile.kind}</small></div><SpectrumTag profile={profile}/></div>
    {!compact && <><p>{profile.note}</p><dl><div><dt>Propiedad / control</dt><dd>{profile.ownership}</dd></div><div><dt>Financiación</dt><dd>{profile.funding}</dd></div><div><dt>Confianza de la ficha</dt><dd>{profile.confidence === 'high' ? 'Alta' : profile.confidence === 'medium' ? 'Media' : profile.confidence === 'low' ? 'Baja / discutida' : 'Sin evaluar'}</dd></div></dl></>}
  </div>;
}

function StoryDetail({ story, onClose, onOpenSource, onRead }) {
  if (!story) return null;
  const profiles = story.articles.map(article => ({ article, profile:profileFor(article.source) }));
  const unique = [...new Map(profiles.map(x => [x.profile.name, x.profile])).values()];
  const grouped = spectrumOrder.map(key => ({ key, count:unique.filter(p => p.spectrum === key).length })).filter(x => x.count);
  return <div className="modal-backdrop" role="presentation" onMouseDown={e => e.target === e.currentTarget && onClose()}>
    <section className="detail-modal" role="dialog" aria-modal="true" aria-labelledby="detail-title">
      <div className="modal-top"><span className="eyebrow">{story.topicLabel}</span><button className="icon-button" onClick={onClose} aria-label="Cerrar">×</button></div>
      {story.articles[0] ? <ArticleTranslation article={story.articles[0]} titleId="detail-title" /> : <h2 id="detail-title">{story.title}</h2>}
      <p className="detail-intro">{story.topicLabel === 'Cobertura comparada' ? 'Titular redactado automáticamente a partir de las notas · ' : ''}{story.articles.length} notas de {unique.length} {unique.length===1?'medio':'medios'}{(()=>{const t=timeSpan(story.articles);return t?` · última nota ${t.last}${t.spread>=3*36e5?`, primera ${t.first}`:''}`:'';})()}</p>
      <Framing articles={story.articles} onRead={onRead}/>
    </section>
  </div>;
}
const bodyCache = new Map();
const wordsOf = paragraphs => paragraphs.join(' ').split(/\s+/).filter(Boolean).length;

// Texto de la nota leído del sitio del medio, con traducción al español a pedido.
function ArticleBody({ article, onStatus }) {
  const language = String(article.language || '').toLowerCase().slice(0, 2);
  const [body, setBody] = useState(bodyCache.get(article.link) || { status: 'loading', paragraphs: [] });
  const [translation, setTranslation] = useState({ status: 'idle', paragraphs: [] });
  const [showOriginal, setShowOriginal] = useState(false);
  useEffect(() => {
    if (!article.link) { setBody({ status: 'fail', paragraphs: [] }); return; }
    if (bodyCache.has(article.link)) return;
    let alive = true;
    fetch(`/api/article?url=${encodeURIComponent(article.link)}`).then(r => r.json()).then(d => {
      const next = d.ok ? { status: 'ok', paragraphs: d.paragraphs } : { status: 'fail', paragraphs: [] };
      bodyCache.set(article.link, next);
      if (alive) setBody(next);
    }).catch(() => alive && setBody({ status: 'fail', paragraphs: [] }));
    return () => { alive = false; };
  }, [article.link]);
  useEffect(() => { onStatus(body.status, body.paragraphs); }, [body]);
  async function translate() {
    setTranslation({ status: 'loading', paragraphs: [] });
    try {
      const r = await fetch('/api/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'translate', paragraphs: body.paragraphs }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setTranslation({ status: 'ready', paragraphs: d.paragraphs }); setShowOriginal(false);
    } catch { setTranslation({ status: 'error', paragraphs: [] }); }
  }
  if (body.status === 'loading') return <div className="reader-skeleton" role="status" aria-label="Leyendo la nota"><i /><i /><i /><i style={{ width: '60%' }} /></div>;
  if (body.status === 'fail') return <p className="reader-fail">No se pudo leer el texto completo desde aquí: el sitio puede pedir suscripción o bloquear la lectura. Abrí la nota en el medio.</p>;
  const translated = translation.status === 'ready' && !showOriginal;
  const text = translated ? translation.paragraphs : body.paragraphs;
  return <div className="reader-text">
    {language && language !== 'es' && <div className="reader-tools">
      {translation.status === 'idle' && <button type="button" onClick={translate}>Traducir la nota al español</button>}
      {translation.status === 'loading' && <span role="status">Traduciendo…</span>}
      {translation.status === 'error' && <><span>No se pudo traducir.</span> <button type="button" onClick={translate}>Reintentar</button></>}
      {translation.status === 'ready' && <button type="button" onClick={() => setShowOriginal(v => !v)}>{showOriginal ? 'Ver en español' : 'Ver original'}</button>}
      {translated && <small>Traducción automática, puede tener errores.</small>}
    </div>}
    {text.map((p, n) => <p key={n}>{p}</p>)}
  </div>;
}

function ArticleReader({ article, onClose }) {
  if (!article) return null;
  return <ReaderView key={article.link || article.title} article={article} onClose={onClose} />;
}

function ReaderView({ article, onClose }) {
  const profile = profileFor(article.source);
  const [state, setState] = useState({ status: 'loading', minutes: 0 });
  const onStatus = (status, paragraphs) => setState({ status, minutes: status === 'ok' ? Math.max(1, Math.round(wordsOf(paragraphs) / 200)) : 0 });
  const when = article.pubDate ? timeAgo(article.pubDate) : '';
  return <div className="modal-backdrop" role="presentation" onMouseDown={e => e.target === e.currentTarget && onClose()}>
    <section className="detail-modal article-reader" role="dialog" aria-modal="true" aria-labelledby="reader-title">
      <div className="modal-top"><span className="eyebrow">Lectura rápida</span>
        <span className="reader-top-actions">{article.link && <a href={article.link} target="_blank" rel="noreferrer">Original ↗</a>}<button className="icon-button" onClick={onClose} aria-label="Cerrar">×</button></span></div>
      <p className="reader-meta"><OutletTag name={profile.name} strong size={20} /><span>{profile.orientation}</span><span>{article.country || profile.country}</span>
        {when && <span><time dateTime={article.pubDate} title={fullDate(article.pubDate)}>{when}</time></span>}
        {state.minutes > 0 && <span>{state.minutes} min de lectura</span>}</p>
      <ArticleTranslation article={article} titleId="reader-title" hideSummary={state.status === 'ok'} />
      <ArticleBody article={article} onStatus={onStatus} />
      <div className="reader-actions">{article.link && <a className="reader-original" href={article.link} target="_blank" rel="noreferrer">Seguir leyendo en {profile.name} ↗</a>}</div>
      <details className="reader-about"><summary>Sobre {profile.name}</summary><SourceProfile source={article.source}/></details>
      <p className="method-note">El texto pertenece al medio original y se muestra solo para esta lectura. La orientación describe al medio, no la veracidad de esta nota.</p>
    </section>
  </div>;
}

function ArticleCard({ article, onRead }) {
  const profile = profileFor(article.source);
  return <article className="article-card">
    <div className="article-card-top"><span>{article.topicLabel || article.topic || 'Actualidad internacional'}</span><time>{formatDate(article.pubDate)}</time></div>
    <div className="article-card-source"><OutletTag name={profile.name} strong /><SpectrumTag profile={profile}/></div>
    <ArticleTranslation article={article} compact />
    <div className="article-card-meta"><span>{article.country || profile.country}</span><span>{article.language?.toUpperCase() || 'Idioma no indicado'}</span><span>{profile.kind}</span></div>
    <div className="article-card-actions"><button className="open-story" onClick={onRead}>Lectura rápida →</button>{article.link && <a href={article.link} target="_blank" rel="noreferrer">Ir al original ↗</a>}</div>
  </article>;
}


const geoRegions = [
  { id:'América del Sur', label:'América del Sur', short:'AMÉRICA DEL SUR' },
  { id:'América del Norte', label:'América del Norte', short:'AMÉRICA DEL NORTE' },
  { id:'Europa', label:'Europa', short:'EUROPA' },
  { id:'Oriente Medio', label:'Oriente Medio', short:'ORIENTE MEDIO' },
  { id:'África', label:'África', short:'ÁFRICA' },
  { id:'Asia oriental', label:'Asia oriental', short:'ASIA ORIENTAL' },
  { id:'Asia meridional', label:'Asia meridional', short:'ASIA MERIDIONAL' },
  { id:'Oceanía', label:'Oceanía', short:'OCEANÍA' },
  { id:'Internacional', label:'Internacional', short:'INTERNACIONAL' }
];
function geopoliticalRegion(region='') {
  const value = region.toLowerCase();
  if (value.includes('américa del sur')) return 'América del Sur';
  if (value.includes('américa del norte')) return 'América del Norte';
  if (value.includes('europa')) return 'Europa';
  if (value.includes('oriente medio')) return 'Oriente Medio';
  if (value.includes('áfrica')) return 'África';
  if (value.includes('asia oriental')) return 'Asia oriental';
  if (value.includes('asia meridional')) return 'Asia meridional';
  if (value.includes('oceanía')) return 'Oceanía';
  if (value.includes('internacional')) return 'Internacional';
  return 'Sin región identificada';
}
const countryAliases = {
  'Argentina':['argentina','buenos aires','milei'], 'Ukraine':['ucrania','ukraine','kyiv','kiev'],
  'Israel':['israel','tel aviv','jerusalem','jerusalen','gaza','hamas'], 'China':['china','beijing','pekin','taiwan'],
  'United States of America':['estados unidos','united states','washington','white house'],
  'Russia':['rusia','russia','moscu','moscow','kremlin'], 'Iran':['iran','teheran','tehran'],
  'Palestine':['palestina','palestinian','palestinos'], 'Lebanon':['libano','lebanon','beirut'],
  'Syria':['siria','syria','damascus'], 'Brazil':['brasil','brazil'], 'United Kingdom':['reino unido','united kingdom','britain','londres','london'],
  'France':['francia','france','paris'], 'Germany':['alemania','germany','berlin'], 'India':['india','nueva delhi','new delhi'],
  'Japan':['japon','japan','tokyo'], 'Mexico':['mexico','méxico'], 'Venezuela':['venezuela','caracas'],
  'Colombia':['colombia','bogota','bogotá'], 'South Korea':['corea del sur','south korea','seul','seoul'],
  'North Korea':['corea del norte','north korea','pyongyang'], 'Turkey':['turquia','turkey','ankara','istanbul'],
  'Saudi Arabia':['arabia saudita','saudi arabia','riyadh'], 'South Africa':['sudafrica','south africa'],
  'Australia':['australia','canberra','sydney'], 'Canada':['canada','ottawa'], 'Spain':['españa','espana','spain','madrid']
};
const countryNameMap = {'United States of America':'Estados Unidos','Russian Federation':'Rusia','Türkiye':'Turquía','Iran (Islamic Republic of)':'Irán','Democratic Republic of the Congo':'República Democrática del Congo','Republic of the Congo':'República del Congo','Syrian Arab Republic':'Siria','Lao PDR':'Laos','Korea':'Corea del Sur','Dem. Rep. Korea':'Corea del Norte','Viet Nam':'Vietnam','Côte d’Ivoire':'Costa de Marfil','United Kingdom':'Reino Unido'};
function storyMatchesCountry(story, country) {
  const name = country.properties?.ADMIN || country.properties?.name || '';
  const aliases = countryAliases[name] || [name.toLowerCase()];
  const haystack = `${story.title || ''} ${story.summary || ''} ${(story.entities || []).map(e=>e.name).join(' ')} ${(story.articles || []).map(a=>`${a.title || ''} ${a.summary || ''}`).join(' ')}`.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  return aliases.some(alias => haystack.includes(alias.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')));
}
function countryCenter(feature) {
  const geometry=feature.geometry; let points=[];
  const collect = coords => { if (typeof coords[0] === 'number') points.push(coords); else coords.forEach(collect); };
  collect(geometry.coordinates); if(!points.length)return [0,0];
  return [points.reduce((a,p)=>a+p[0],0)/points.length,points.reduce((a,p)=>a+p[1],0)/points.length];
}
function geoPath(feature) {
  const project = ([lon,lat]) => [((lon+180)/360)*1000, ((90-lat)/180)*500];
  const ringPath = ring => ring.map((pt,i)=>{const [x,y]=project(pt);return `${i?'L':'M'}${x.toFixed(1)},${y.toFixed(1)}`}).join(' ')+' Z';
  const polygonPath = poly => poly.map(ringPath).join(' ');
  const g=feature.geometry; return g.type==='Polygon'?polygonPath(g.coordinates):g.type==='MultiPolygon'?g.coordinates.map(polygonPath).join(' '):'';
}
function GeopoliticalDashboard({ stories, onOpenStory }) {
  const [regionFilter, setRegionFilter] = useState('all'); const [topicFilter, setTopicFilter] = useState('all');
  const [countries,setCountries]=useState([]); const [mapStatus,setMapStatus]=useState('loading'); const [selectedCountry,setSelectedCountry]=useState(null); const [zoom,setZoom]=useState(1);
  useEffect(()=>{let alive=true;fetch('https://d2ad6b4ur7yvpq.cloudfront.net/naturalearth-3.3.0/ne_110m_admin_0_countries.geojson').then(r=>{if(!r.ok)throw new Error('No se pudo cargar la cartografía');return r.json()}).then(data=>{if(alive){setCountries(data.features||[]);setMapStatus('ready')}}).catch(()=>{if(alive)setMapStatus('error')});return()=>{alive=false}},[]);
  const geoStories = useMemo(() => stories.map(story => {const regions=[...new Set((story.regions||[]).map(geopoliticalRegion))];return {...story,geoRegions:regions.length?regions:['Sin región identificada'],geoEntities:story.entities||[]};}).filter(story=>(regionFilter==='all'||story.geoRegions.includes(regionFilter))&&(topicFilter==='all'||story.topic===topicFilter||(story.topics||[]).some(t=>t.id===topicFilter))),[stories,regionFilter,topicFilter]);
  const selectedStories = useMemo(()=>selectedCountry?stories.filter(s=>storyMatchesCountry(s,selectedCountry)):[],[stories,selectedCountry]);
  const countryEvents = useMemo(()=>countries.map(country=>({country,stories:stories.filter(s=>storyMatchesCountry(s,country))})).filter(x=>x.stories.length),[countries,stories]);
  const regionStats=geoRegions.map(region=>({...region,count:geoStories.filter(s=>s.geoRegions.includes(region.id)).length,articles:geoStories.reduce((n,s)=>n+(s.geoRegions.includes(region.id)?s.articles.length:0),0)})).filter(r=>r.count).sort((a,b)=>b.count-a.count);
  const topicStats=topics.filter(t=>t.id!=='all').map(t=>({...t,count:geoStories.filter(s=>s.topic===t.id||(s.topics||[]).some(x=>x.id===t.id)).length})).filter(t=>t.count).sort((a,b)=>b.count-a.count).slice(0,7);
  const identified=geoStories.filter(s=>s.geoEntities.length); const uniqueEntities=[...new Map(identified.flatMap(s=>s.geoEntities.map(e=>[e.name,{...e,storyCount:identified.filter(x=>x.geoEntities.some(y=>y.name===e.name)).length}]))).values()];
  const project=([lon,lat])=>[((lon+180)/360)*1000,((90-lat)/180)*500];
  return <section className="geo-section">
    <div className="section-intro"><span className="eyebrow">ETAPA 4 · LECTURA GEOPOLÍTICA</span><h2>El mundo, organizado por países</h2><p>Explorá fronteras nacionales y consultá qué noticias y medios mencionan cada territorio. La cobertura depende de las fuentes conectadas y no representa un inventario completo de acontecimientos mundiales.</p></div>
    <div className="geo-kpis"><div><strong>{geoStories.length}</strong><span>Acontecimientos en la muestra</span></div><div><strong>{identified.length}</strong><span>Con actores o territorios detectados</span></div><div><strong>{countryEvents.length}</strong><span>Países con menciones detectadas</span></div><div><strong>{geoStories.reduce((n,s)=>n+s.articles.length,0)}</strong><span>Artículos asociados</span></div></div>
    <section className="geo-map-panel">
      <div className="geo-section-heading"><div><span className="eyebrow">MAPA GEOGRÁFICO · NATURAL EARTH</span><h3>Explorador geopolítico mundial</h3><p>Seleccioná cualquier país para consultar su cobertura. Usá la rueda del mouse o los controles para acercar y alejar.</p></div><span>{countries.length?`${countries.length} territorios cartografiados`:'Cargando fronteras…'}</span></div>
      <div className="geo-map-toolbar"><span>{selectedCountry?(countryNameMap[selectedCountry.properties.ADMIN]||selectedCountry.properties.ADMIN):'Vista mundial'} · {selectedStories.length} acontecimientos relacionados</span><div><button onClick={()=>setZoom(z=>Math.min(5,z*1.35))} aria-label="Acercar">＋</button><button onClick={()=>setZoom(z=>Math.max(1,z/1.35))} aria-label="Alejar">−</button><button onClick={()=>{setZoom(1);setSelectedCountry(null)}}>Ver todo</button></div></div>
      <div className="geo-map-wrap real-map-wrap">
        {mapStatus==='loading'&&<div className="geo-map-message">Cargando fronteras y países…</div>}{mapStatus==='error'&&<div className="geo-map-message">No se pudo cargar la cartografía. Revisá la conexión y volvé a intentar.</div>}
        {mapStatus==='ready'&&<svg className="geo-world-map real-world-map" viewBox={`${(1000-1000/zoom)/2} ${(500-500/zoom)/2} ${1000/zoom} ${500/zoom}`} role="img" aria-label="Mapa mundial interactivo con fronteras nacionales" onWheel={e=>{e.preventDefault();setZoom(z=>Math.max(1,Math.min(5,z*(e.deltaY<0?1.12:.89))))}}>
          <rect x="0" y="0" width="1000" height="500" fill="#eaf2f5"/>
          <g>{countries.map((country,i)=>{const name=country.properties.ADMIN||country.properties.name;const active=selectedCountry?.properties.ADMIN===name;const hasNews=countryEvents.some(x=>(x.country.properties.ADMIN||x.country.properties.name)===name);return <path key={country.properties.ADM0_A3||country.properties.ISO_A3||name||i} d={geoPath(country)} className={`geo-country ${active?'selected':''} ${hasNews?'has-news':''}`} role="button" tabIndex="0" aria-label={`Seleccionar ${countryNameMap[name]||name}`} onClick={()=>setSelectedCountry(active?null:country)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setSelectedCountry(active?null:country)}}}><title>{countryNameMap[name]||name}{hasNews?' · con noticias detectadas':''} · Hacé clic para consultar</title></path>})}</g>
          <g className="geo-country-points">{countryEvents.map(({country,stories:items})=>{const [lon,lat]=countryCenter(country);const [x,y]=project([lon,lat]);return <g key={country.properties.ADM0_A3||country.properties.ADMIN} onClick={()=>setSelectedCountry(country)} className="geo-country-point"><circle cx={x} cy={y} r={Math.min(10,4+items.length)} /><text x={x} y={y-9}>{items.length}</text><title>{countryNameMap[country.properties.ADMIN]||country.properties.ADMIN}: {items.length} acontecimientos</title></g>})}</g>
        </svg>}
        <div className="geo-map-legend"><span><i/>País con noticias relacionadas</span><span><i className="selected-dot"/>País seleccionado</span><small>Fronteras generalizadas de Natural Earth. Los puntos indican el centro aproximado del país, no el lugar exacto del acontecimiento.</small></div>
      </div>
      {selectedCountry&&<div className="geo-country-detail"><div className="geo-country-detail-head"><div><span className="eyebrow">PAÍS SELECCIONADO</span><h4>{countryNameMap[selectedCountry.properties.ADMIN]||selectedCountry.properties.ADMIN}</h4><small>{selectedStories.length} acontecimientos · {selectedStories.reduce((n,s)=>n+s.articles.length,0)} artículos · {new Set(selectedStories.flatMap(s=>s.articles.map(a=>a.source))).size} medios</small></div><button onClick={()=>setSelectedCountry(null)}>Cerrar ×</button></div>
        {selectedStories.length?selectedStories.map(story=><article className="geo-country-story" key={story.id}><div className="geo-event-meta"><span>{story.topicLabel}</span><time>{formatDate(story.updatedAt)}</time></div><h5>{story.title}</h5><div className="geo-country-media">{[...new Set(story.articles.map(a=>a.source))].map(source=><span key={source}>{source}</span>)}</div><button className="open-story" onClick={()=>onOpenStory(story)}>Comparar perspectivas de esta noticia →</button></article>):<p className="muted-note">No encontramos noticias que mencionen este país en los titulares, resúmenes y entidades de la muestra actual. Probá otro país o revisá las fuentes disponibles.</p>}
      </div>}
    </section>
    <div className="geo-layout"><div className="geo-main"><div className="geo-section-heading"><div><span className="eyebrow">TABLERO REGIONAL</span><h3>Focos informativos por región</h3></div><span>Según artículos recuperados</span></div>
      <div className="geo-region-grid">{regionStats.map(r=><button key={r.id} className={`geo-region-card ${regionFilter===r.id?'active':''}`} onClick={()=>setRegionFilter(regionFilter===r.id?'all':r.id)}><span>{r.short}</span><strong>{r.count}</strong><small>{r.articles} artículos relacionados</small><i style={{width:`${Math.max(8,r.count/Math.max(1,...regionStats.map(x=>x.count))*100)}%`}}/></button>)}</div>
      <div className="geo-filter-row"><label>Región<select value={regionFilter} onChange={e=>setRegionFilter(e.target.value)}><option value="all">Todas las regiones</option>{geoRegions.map(r=><option key={r.id} value={r.id}>{r.label}</option>)}</select></label><label>Área temática<select value={topicFilter} onChange={e=>setTopicFilter(e.target.value)}>{topics.map(t=><option key={t.id} value={t.id}>{t.label}</option>)}</select></label><button onClick={()=>{setRegionFilter('all');setTopicFilter('all')}}>Restablecer</button></div>
      <div className="geo-section-heading geo-events-heading"><div><span className="eyebrow">AGENDA DE ACONTECIMIENTOS</span><h3>{regionFilter==='all'?'Coberturas internacionales recientes':`Coberturas · ${regionFilter}`}</h3></div><span>{geoStories.length} resultados</span></div>
      {geoStories.length?<div className="geo-event-list">{geoStories.slice(0,60).map(story=><article className="geo-event" key={story.id}><div className="geo-event-meta"><span>{story.topicLabel}</span><time>{formatDate(story.updatedAt)}</time></div><h4>{story.title}</h4><div className="geo-entity-tags">{story.geoEntities.slice(0,5).map(e=><span key={e.name}>{e.name}</span>)}{story.geoRegions.map(r=><span className="region-tag" key={r}>{r}</span>)}</div><div className="geo-event-bottom"><span>{story.articles.length} artículos · {new Set(story.articles.map(a=>a.source)).size} medios · {story.countryCount ?? new Set(story.articles.map(a=>a.country).filter(Boolean)).size} países</span><button className="open-story" onClick={()=>onOpenStory(story)}>Analizar cobertura →</button></div></article>)}</div>:<div className="state">No hay acontecimientos para esta selección.</div>}
    </div><aside className="geo-sidebar"><div className="geo-side-panel"><span className="eyebrow">TEMAS MÁS PRESENTES</span><h3>Agenda temática</h3>{topicStats.length?topicStats.map(t=><button className="geo-topic-row" key={t.id} onClick={()=>{setTopicFilter(t.id);setRegionFilter('all')}}><span>{t.label}</span><b>{t.count}</b></button>):<p className="muted-note">Todavía no hay datos suficientes.</p>}</div><div className="geo-side-panel"><span className="eyebrow">ACTORES Y TERRITORIOS</span><h3>Entidades mencionadas</h3>{uniqueEntities.length?uniqueEntities.sort((a,b)=>b.storyCount-a.storyCount).slice(0,12).map(e=><div className="geo-entity-row" key={e.name}><strong>{e.name}</strong><span>{e.region} · {e.storyCount} coberturas</span></div>):<p className="muted-note">No se detectaron entidades geográficas.</p>}</div><div className="geo-caveat"><strong>Metodología y límites</strong><p>Las noticias se vinculan a países por menciones en titulares, resúmenes RSS y entidades detectadas. Esto permite descubrir cobertura relacionada, pero no demuestra que el país sea el escenario principal. El punto sobre cada país es un centro aproximado, no una geolocalización del hecho.</p></div></aside></div>
  </section>;
}

// Tres tamaños: celular (hasta 600 px), tablet en vertical (601 a 900 px) y escritorio o tablet en horizontal.
function useMedia(query) {
  const get = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(query).matches;
  const [matches, setMatches] = useState(get);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(query), on = () => setMatches(mq.matches);
    mq.addEventListener ? mq.addEventListener('change', on) : mq.addListener(on);
    return () => { mq.removeEventListener ? mq.removeEventListener('change', on) : mq.removeListener(on); };
  }, [query]);
  return matches;
}

// Botón principal de la app: en la versión instalada no existe el botón de recargar del navegador.
function UpdateButton({ variant, busy, updatedAt, onClick }) {
  const ago = updatedAt ? timeAgo(updatedAt.getTime()) : '';
  const old = Boolean(updatedAt) && Date.now() - updatedAt.getTime() > 60 * 60000;
  return <button type="button" className={`update-btn ${variant}${busy ? ' busy' : ''}${old ? ' old' : ''}`} onClick={onClick} disabled={busy} aria-label={busy ? 'Actualizando noticias' : 'Actualizar noticias'}>
    <span className="update-chip"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/></svg></span>
    <span className="update-label"><strong>{busy ? 'Actualizando…' : 'Actualizar'}</strong>
      {variant === 'bar' && <small>{busy ? 'buscando noticias nuevas' : ago ? `${old ? 'Desactualizado · ' : ''}${ago === 'ahora' ? 'actualizado ahora' : `actualizado ${ago}`}` : 'traer noticias nuevas'}</small>}
      {variant === 'top' && <small>{busy ? 'buscando…' : ago ? `${old ? '⚠ ' : ''}${ago}` : 'tocá para traer'}</small>}</span>
  </button>;
}

export default function App() {
  const [topic, setTopic] = useState('all');
  const [query, setQuery] = useState('');
  const [stories, setStories] = useState([]);
  const [articlesCount, setArticlesCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatedAt, setUpdatedAt] = useState(null);
  const [view, setView] = useState('coverage');
  const [selectedStory, setSelectedStory] = useState(null);
  const [selectedArticle, setSelectedArticle] = useState(null);
  const [selectedSource, setSelectedSource] = useState(null);
  // Con una ventana de lectura abierta, la página de atrás no se desplaza.
  const windowOpen = Boolean(selectedStory || selectedArticle || selectedSource);
  useEffect(() => { document.body.style.overflow = windowOpen ? 'hidden' : ''; return () => { document.body.style.overflow = ''; }; }, [windowOpen]);
  const [sourceArticleQuery, setSourceArticleQuery] = useState('');
  const [sourceTopicFilter, setSourceTopicFilter] = useState('all');
  const [visibleArticles, setVisibleArticles] = useState(30);
  const [sourceQuery, setSourceQuery] = useState('');
  const [sourceSort, setSourceSort] = useState('orientation');
  const [sourceSpectrumFilter, setSourceSpectrumFilter] = useState('all');
  const [sourceCountryFilter, setSourceCountryFilter] = useState('all');
  const [spectrum, setSpectrum] = useState('all');
  const [country, setCountry] = useState('all');
  const [language, setLanguage] = useState('all');
  const [source, setSource] = useState('all');
  const isMobile = useMedia('(max-width: 900px)'); // diseño compacto: encabezado chico y barra inferior
  const isPhone = useMedia('(max-width: 600px)'); // en el celular el mapa no se ofrece
  const [mine, setMine] = useState(loadMine);
  const changeMine = list => { setMine(list); saveMine(list); };
  const [bubbleGroups, setBubbleGroups] = useState([]);
  const [bubbleStatus, setBubbleStatus] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [grouping, setGrouping] = useState(false);
  const [toast, setToast] = useState('');
  const toastTimer = useRef(null);
  const [, setClock] = useState(0);
  useEffect(() => { const id = setInterval(() => setClock(n => n + 1), 30000); return () => clearInterval(id); }, []);
  const [feedStatus, setFeedStatus] = useState([]);
  const [feedsOk, setFeedsOk] = useState(0);
  const [feedsTotal, setFeedsTotal] = useState(0);
  const [sourceCountriesCount, setSourceCountriesCount] = useState(0);

  const storiesRef = useRef(stories);
  storiesRef.current = stories;
  async function loadNews({ fresh = false } = {}) {
    setLoading(true); setError('');
    try {
      // Con ?fresh se evita la copia que el servidor guarda hasta 10 minutos.
      const response = await fetch(fresh ? `/api/news?fresh=${Date.now()}` : '/api/news');
      if (!response.ok) throw new Error(`No se pudieron cargar las noticias (${response.status}).`);
      const data = await response.json();
      const before = new Set(storiesRef.current.map(s => s.id));
      apply(data);
      try { localStorage.setItem('panorama:noticias', JSON.stringify(data)); } catch {}
      if (fresh) {
        const added = toStories(data).filter(s => !before.has(s.id)).length;
        showToast(added ? `${added} ${added === 1 ? 'nota nueva' : 'notas nuevas'}` : 'Sin notas nuevas por ahora');
      }
    } catch (err) { setError(err.message || 'Error al cargar noticias.'); }
    finally { setLoading(false); }
  }
  useEffect(() => { if (isPhone && view === 'geopolitics') setView('coverage'); }, [isPhone, view]);
  function showToast(text) { setToast(text); clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setToast(''), 4500); }
  // Actualizar = traer notas nuevas Y volver a agrupar; antes solo se hacía lo primero.
  function refreshAll() {
    if (loading || grouping) return;
    try { Object.keys(localStorage).filter(k => k.startsWith('pan3:last:')).forEach(k => localStorage.removeItem(k)); } catch {}
    setRefreshKey(k => k + 1);
    loadNews({ fresh: true });
  }
  function apply(data) {
      setStories(toStories(data)); setArticlesCount(data.articlesCount || 0);
      setFeedStatus(data.feedStatus || []); setFeedsOk(data.feedsOk || 0); setFeedsTotal(data.feedsTotal || 0); setSourceCountriesCount(data.sourceCountriesCount || 0);
      setUpdatedAt(new Date(data.fetchedAt || Date.now()));
  }
  // Primero lo último guardado; después se actualiza por detrás.
  useEffect(() => {
    try { const saved = JSON.parse(localStorage.getItem('panorama:noticias')); if (saved) apply(saved); } catch {}
    loadNews();
  }, []);

  const availableCountries = useMemo(() => [...new Set(stories.flatMap(story => story.articles.map(article => article.country).filter(Boolean)))].sort((a,b) => a.localeCompare(b, 'es')), [stories]);
  const availableSources = useMemo(() => [...new Set(stories.flatMap(story => story.articles.map(article => article.source).filter(Boolean)))].sort((a,b) => a.localeCompare(b, 'es')), [stories]);
  const filtered = useMemo(() => stories.map(story => {
    const matchesTopic = topic === 'all' || story.topic === topic || (story.topics || []).some(item => item.id === topic);
    const matchingArticles = story.articles.filter(article => {
      const profile = profileFor(article.source);
      const articleText = `${article.source} ${article.summary || ''} ${article.title}`.toLowerCase();
      return (spectrum === 'all' || profile.spectrum === spectrum)
        && (country === 'all' || article.country === country)
        && (language === 'all' || article.language === language)
        && (source === 'all' || article.source === source)
        && (!query || articleText.includes(query.toLowerCase()) || story.title.toLowerCase().includes(query.toLowerCase()));
    });
    return matchesTopic && matchingArticles.length ? { ...story, articles: matchingArticles } : null;
  }).filter(Boolean), [stories, topic, spectrum, country, language, source, query]);
  const articleFeed = useMemo(() => filtered.flatMap(story => story.articles.map(article => ({
    ...article, storyId:story.id, storyTitle:story.title, topicLabel:story.topicLabel, story
  }))).sort((a,b) => {
    const da = new Date(a.pubDate || 0).getTime(); const db = new Date(b.pubDate || 0).getTime();
    return (Number.isFinite(db) ? db : 0) - (Number.isFinite(da) ? da : 0);
  }), [filtered]);

  const sourceMap = useMemo(() => {
    const map = new Map();
    filtered.forEach(story => story.articles.forEach(article => {
      const profile = profileFor(article.source);
      if (!map.has(profile.name)) map.set(profile.name, { ...profile, articleCount:0, topics:new Set() });
      const item = map.get(profile.name); item.articleCount++; item.topics.add(story.topicLabel);
    }));
    return [...map.values()].sort((a,b) => b.articleCount - a.articleCount || a.name.localeCompare(b.name));
  }, [filtered]);
  const counts = spectrumOrder.map(key => ({ key, count:sourceMap.filter(x => x.spectrum === key).length })).filter(x => x.count);
  const knownSources = sourceMap.filter(x => x.spectrum !== 'unknown').length;
  const sourceDirectory = useMemo(() => {
    const order = {left:0,center:1,right:2,agency:3,institutional:4,state:5,unknown:6};
    return Object.keys(mediaProfiles).map(name => ({name,...mediaProfiles[name]}))
      .filter(p => `${p.name} ${p.country} ${p.orientation} ${p.kind} ${p.ownership} ${p.funding}`.toLowerCase().includes(sourceQuery.toLowerCase()))
      .filter(p => sourceSpectrumFilter === 'all' || p.spectrum === sourceSpectrumFilter)
      .filter(p => sourceCountryFilter === 'all' || p.country === sourceCountryFilter)
      .sort((a,b) => sourceSort === 'orientation' ? (order[a.spectrum] ?? 6) - (order[b.spectrum] ?? 6) || a.name.localeCompare(b.name) : sourceSort === 'country' ? a.country.localeCompare(b.country, 'es') || a.name.localeCompare(b.name) : sourceSort === 'type' ? a.kind.localeCompare(b.kind, 'es') || a.name.localeCompare(b.name) : a.name.localeCompare(b.name));
  }, [sourceQuery, sourceSort]);
  const directoryCountries = useMemo(() => [...new Set(Object.values(mediaProfiles).map(profile=>profile.country).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es')), []);
  const allArticles = useMemo(() => stories.flatMap(story => story.articles.map(article => ({...article, story}))), [stories]);
  const selectedSourceProfile = selectedSource ? profileFor(selectedSource) : null;
  const selectedSourceArticles = useMemo(() => allArticles.filter(article => profileFor(article.source).name === selectedSource)
    .filter(article => sourceTopicFilter === 'all' || article.topic === sourceTopicFilter || (article.story.topics || []).some(item => item.id === sourceTopicFilter))
    .filter(article => !sourceArticleQuery || `${article.title} ${article.summary || ''} ${article.story.title}`.toLowerCase().includes(sourceArticleQuery.toLowerCase()))
    .sort((a,b) => new Date(b.pubDate || 0) - new Date(a.pubDate || 0)), [allArticles, selectedSource, sourceTopicFilter, sourceArticleQuery]);
  return <div className="app-shell">
    {isMobile ? <header className="mobile-top"><a href="#top" className="mobile-brand" aria-label="Panorama"><span className="mark" aria-hidden="true">P</span><span aria-hidden="true">anorama</span></a><UpdateButton variant="top" busy={loading || grouping} updatedAt={updatedAt} onClick={refreshAll}/></header>
    : <header className="masthead">
      <div className="masthead-line"><span>{new Date().toLocaleDateString('es-AR',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</span></div>
      <a href="#top" aria-label="Panorama"><span className="mark" aria-hidden="true">P</span><span aria-hidden="true">anorama</span></a>
      <p>Un mismo hecho, distintas miradas</p>
    </header>}
    <main id="top">
      {!isMobile && <div className="nav-row"><nav className="main-nav">{[['coverage','Portada'],['bubble','Tu burbuja'],['geopolitics','Mapa'],['all','Todas las notas'],['sources','Medios']].map(([id,label])=><button key={id} className={view===id?'selected':''} onClick={()=>setView(id)}>{label}</button>)}</nav><UpdateButton variant="bar" busy={loading || grouping} updatedAt={updatedAt} onClick={refreshAll}/></div>}
      {/* La portada queda montada aunque se mire otra sección: no vuelve a pedir ni a agrupar nada al volver. */}
      <div hidden={view !== 'coverage'}><CrossView articles={allArticles} loading={loading} error={error} onOpen={setSelectedStory} refreshKey={refreshKey} onBusy={setGrouping} mine={mine} onMineChange={changeMine} onGroups={(g, st) => { setBubbleGroups(g); setBubbleStatus(st || ''); }} onGoBubble={() => setView('bubble')}/></div>
      {view === 'bubble' && <BubbleView groups={bubbleGroups} articles={allArticles} status={bubbleStatus} mine={mine} onMineChange={changeMine} onOpen={setSelectedStory} onRead={article => setSelectedArticle({ ...article })}/>}
      {view === 'all' && <>
        <section className="toolbar"><div className="tabs">{topics.map(t=><button key={t.id} className={topic===t.id?'tab active':'tab'} onClick={()=>setTopic(t.id)}>{t.label}</button>)}</div><div className="toolbar-filters"><details className="filter-details" open={!isMobile}><summary>Filtros</summary><div className="filter-selects"><select value={spectrum} onChange={e=>setSpectrum(e.target.value)} aria-label="Filtrar por orientación del medio"><option value="all">Todas las orientaciones</option><option value="left">Izquierda / progresista</option><option value="center">Centro / liberal</option><option value="right">Derecha / conservador</option><option value="agency">Agencias</option><option value="institutional">Públicos / institucionales</option><option value="state">Estatales</option><option value="unknown">Sin clasificar</option></select><select value={country} onChange={e=>setCountry(e.target.value)} aria-label="Filtrar por país"><option value="all">País del medio: todos</option>{availableCountries.map(value=><option key={value} value={value}>{value}</option>)}</select><select value={language} onChange={e=>setLanguage(e.target.value)} aria-label="Filtrar por idioma"><option value="all">Todos los idiomas</option><option value="es">Español</option><option value="en">Inglés</option></select><select value={source} onChange={e=>setSource(e.target.value)} aria-label="Filtrar por medio"><option value="all">Todos los medios</option>{availableSources.map(value=><option key={value} value={value}>{value}</option>)}</select></div></details><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar acontecimiento, palabra o medio…" aria-label="Buscar acontecimientos"/><button className="reset-filters" onClick={()=>{setTopic('all');setSpectrum('all');setCountry('all');setLanguage('all');setSource('all');setQuery('');}}>Limpiar filtros</button></div></section>
        <section className="feed-section" id="news-feed"><div className="feed-heading"><div><span className="eyebrow">TODAS LAS NOTAS</span><h2>Noticias para leer</h2><p className="feed-subtitle">Cada artículo aparece por separado, con su medio y orientación editorial. Abrí la vista rápida o visitá la publicación original.</p></div><span className="feed-count">{articleFeed.length} artículos · {filtered.length} coberturas</span></div>
          
          {loading && <div className="state">Reuniendo noticias internacionales de distintas fuentes…</div>}{error && <div className="error"><strong>No se pudo actualizar el feed.</strong><p>{error}</p><small>La consulta depende de la disponibilidad de los feeds RSS y de la función de Vercel.</small></div>}
          {!loading&&!error&&!articleFeed.length&&<div className="state">No hay noticias para estos filtros. Probá otra categoría o palabra.</div>}
          <><div className="article-feed">{articleFeed.slice(0,visibleArticles).map((article,index)=><ArticleCard key={`${article.link || article.title}-${index}`} article={article} onRead={() => setSelectedArticle(article)}/>)}</div>{articleFeed.length > visibleArticles && <button className="load-more" onClick={() => setVisibleArticles(n => n + 30)}>Cargar 30 noticias más ({articleFeed.length - visibleArticles} restantes)</button>}</>
        </section>
      </>}
      {view === 'geopolitics' && <GeopoliticalDashboard stories={stories} onOpenStory={story => setSelectedArticle({ ...story.articles[0], story })}/> }
      {view === 'sources' && <section className="directory-section"><div className="section-intro"><span className="eyebrow">CONTEXTO EDITORIAL</span><h2>Directorio de medios</h2><p>Una ficha orientativa para conocer país, tipo de medio, propiedad y financiación. La clasificación ideológica es una referencia general y no debe trasladarse automáticamente a cada artículo.</p></div><div className="directory-toolbar"><input value={sourceQuery} onChange={e=>setSourceQuery(e.target.value)} placeholder="Buscar medio, país o categoría…" aria-label="Buscar en directorio"/><label className="directory-sort">Ordenar por<select value={sourceSort} onChange={e=>setSourceSort(e.target.value)} aria-label="Ordenar directorio"><option value="orientation">Orientación política</option><option value="name">Nombre del medio</option><option value="country">País</option><option value="type">Tipo de medio</option></select></label><label className="directory-sort">Orientación<select value={sourceSpectrumFilter} onChange={e=>setSourceSpectrumFilter(e.target.value)}><option value="all">Todas</option><option value="left">Izquierda</option><option value="center">Centro</option><option value="right">Derecha</option><option value="agency">Agencias</option><option value="institutional">Públicos</option><option value="state">Estatales</option><option value="unknown">Sin clasificar</option></select></label><label className="directory-sort">País<select value={sourceCountryFilter} onChange={e=>setSourceCountryFilter(e.target.value)}><option value="all">Todos</option>{directoryCountries.map(c=><option key={c} value={c}>{c}</option>)}</select></label><span>{sourceDirectory.length} fichas de referencia</span></div><div className="source-grid">{sourceDirectory.map(profile=><article className="directory-card" key={profile.name}><SourceProfile source={profile.name}/>{(() => { const f = feedStatus.find(x => x.feed === profile.name); return <p className={`feed-state ${f ? f.status : 'none'}`}>{!f ? 'Sin feed conectado a la app' : f.status === 'active' ? `Feed activo · ${f.articles} notas` : f.status === 'empty' ? 'Feed sin notas' : 'Feed sin respuesta'}</p>; })()}<button className="open-story source-open" onClick={()=>{setSelectedSource(profile.name);setSourceArticleQuery('');setSourceTopicFilter('all')}}>Ver todas sus noticias ({allArticles.filter(a=>profileFor(a.source).name===profile.name).length}) →</button></article>)}</div></section>}
    </main>
    {isMobile && <nav className="bottom-nav" aria-label="Secciones">{[['coverage','Portada','M4 5h16M4 12h16M4 19h10'],['all','Notas','M5 4h14v16H5zM8 9h8M8 13h8M8 17h5'],...(isPhone ? [] : [['geopolitics','Mapa','M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14']]),['bubble','Burbuja','M12 3a9 9 0 100 18 9 9 0 000-18zM12 9a3 3 0 100 6 3 3 0 000-6z'],['sources','Medios','M12 3a4 4 0 100 8 4 4 0 000-8zM4 21a8 8 0 0116 0']].map(([id,label,d])=><button key={id} type="button" className={view===id?'selected':''} aria-current={view===id?'page':undefined} onClick={()=>{setView(id);window.scrollTo?.(0,0);}}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d}/></svg><span>{label}</span></button>)}</nav>}
    <div className="toast" role="status" aria-live="polite">{toast}</div>
    <footer><strong>PANORAMA</strong><span>Informarse también es conocer quién informa.</span><small>Proyecto personal · Versión 4.26 · Observatorio internacional de medios y coberturas</small></footer>
    {selectedSource && <div className="modal-backdrop source-backdrop" role="presentation" onMouseDown={e=>e.target===e.currentTarget&&setSelectedSource(null)}><section className="detail-modal source-detail" role="dialog" aria-modal="true" aria-labelledby="source-detail-title"><div className="modal-top"><span className="eyebrow">ARCHIVO DEL MEDIO · TODAS LAS NOTICIAS DISPONIBLES</span><button className="icon-button" onClick={()=>setSelectedSource(null)} aria-label="Cerrar">×</button></div><h2 id="source-detail-title">{selectedSourceProfile?.name}</h2><SourceProfile source={selectedSource}/><div className="source-detail-stats"><strong>{selectedSourceArticles.length}</strong><span>publicaciones que coinciden con los filtros</span><strong>{new Set(allArticles.filter(a=>profileFor(a.source).name===selectedSource).map(a=>a.story.id)).size}</strong><span>acontecimientos cubiertos</span></div><div className="source-detail-filters"><input value={sourceArticleQuery} onChange={e=>setSourceArticleQuery(e.target.value)} placeholder="Buscar en las noticias de este medio…" aria-label="Buscar noticias del medio"/><select value={sourceTopicFilter} onChange={e=>setSourceTopicFilter(e.target.value)} aria-label="Filtrar noticias por tema"><option value="all">Todos los temas</option>{topics.filter(t=>t.id!=='all').map(t=><option key={t.id} value={t.id}>{t.label}</option>)}</select></div><div className="source-news-list">{selectedSourceArticles.map((article,index)=><article className="source-news-item" key={`${article.link||article.title}-${index}`}><span className="eyebrow">{article.topicLabel || article.story.topicLabel} · {formatDate(article.pubDate)}</span><ArticleTranslation article={article} compact /><div className="source-news-actions"><button className="open-story" onClick={()=>{setSelectedArticle(article);setSelectedSource(null)}}>Lectura rápida →</button><button className="open-story" onClick={()=>{setSelectedStory(article.story);setSelectedSource(null)}}>Ver acontecimiento →</button>{article.link&&<a href={article.link} target="_blank" rel="noreferrer">Original ↗</a>}</div></article>)}{!selectedSourceArticles.length&&<div className="state">No hay noticias de este medio que coincidan con los filtros actuales.</div>}</div></section></div>}
    <StoryDetail story={selectedStory} onClose={()=>setSelectedStory(null)} onRead={article=>{const story=selectedStory;setSelectedStory(null);setSelectedArticle({...article,story});}} onOpenSource={name=>{setSelectedStory(null);setSelectedSource(name);setSourceArticleQuery('');setSourceTopicFilter('all')}}/>
    <ArticleReader article={selectedArticle} onClose={()=>setSelectedArticle(null)}/>
  </div>;
}
