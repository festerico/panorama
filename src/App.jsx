import React, { useEffect, useMemo, useRef, useState } from 'react';
import { enqueueTranslation, getTranslationCache, setTranslationCache } from './translationQueue';
import { mediaProfiles, profileFor } from './mediaProfiles';
import { CompareButton, CompareTray } from './Compare';

const topics = [
  { id:'all', label:'Todas las áreas' }, { id:'politics', label:'Política y diplomacia' },
  { id:'economy', label:'Economía' }, { id:'war', label:'Guerras y conflictos' },
  { id:'technology', label:'Tecnología' }, { id:'science', label:'Ciencia y espacio' },
  { id:'climate', label:'Clima y ambiente' }, { id:'energy', label:'Energía' },
  { id:'health', label:'Salud' }, { id:'society', label:'Sociedad y derechos' },
  { id:'sports', label:'Deportes' }, { id:'other', label:'Otros temas' }
];
const spectrumLabels = { left:'Izquierda / progresista', center:'Centro / liberal', right:'Derecha / conservador', agency:'Agencias', institutional:'Medios públicos / institucionales', state:'Medios estatales', unknown:'Sin clasificar' };
const spectrumOrder = ['left','center','right','agency','institutional','state','unknown'];
const formatDate = value => {
  if (!value) return 'Fecha no disponible';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Fecha no disponible' : date.toLocaleString('es-AR', { dateStyle:'medium', timeStyle:'short' });
};
const percent = (n, total) => total ? Math.round(n / total * 100) : 0;

function ArticleTranslation({ article, compact = false, titleId }) {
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
      <span className={`translation-state ${status}`}>{status === 'waiting' ? 'Traducción en espera' : status === 'loading' ? 'Traduciendo al español…' : status === 'ready' ? `Español · ${translated?.engine || 'caché'}` : status === 'unavailable' ? 'Traducción no disponible · original' : 'Original en español'}</span>
      {status === 'ready' && <button type="button" onClick={() => setShowOriginal(value => !value)}>{showOriginal ? 'Ver en español' : 'Ver original'}</button>}
      {status === 'unavailable' && <span className="translation-retry-note">Se conserva el original. Se evitarán reintentos repetidos durante 15 minutos.</span>}
    </div>}
    <TitleTag id={titleId}>{useTranslation ? translated.title : originalTitle}</TitleTag>
    {(useTranslation ? translated.summary : originalSummary) && <p>{useTranslation ? translated.summary : originalSummary}</p>}
  </div>;
}

function SpectrumTag({ profile }) {
  return <span className={`bias ${profile.spectrum}`}>{profile.orientation}</span>;
}
function SourceProfile({ source, compact = false }) {
  const profile = profileFor(source);
  return <div className="source-profile">
    <div className="source-profile-head"><div><strong>{profile.name}</strong><small>{profile.country} · {profile.kind}</small></div><SpectrumTag profile={profile}/></div>
    {!compact && <><p>{profile.note}</p><dl><div><dt>Propiedad / control</dt><dd>{profile.ownership}</dd></div><div><dt>Financiación</dt><dd>{profile.funding}</dd></div><div><dt>Confianza de la ficha</dt><dd>{profile.confidence === 'high' ? 'Alta' : profile.confidence === 'medium' ? 'Media' : profile.confidence === 'low' ? 'Baja / discutida' : 'Sin evaluar'}</dd></div></dl></>}
  </div>;
}

const comparisonStopWords = new Set(`the and for with from that this after before over into about says said are was were has have had will would could should their they them its our your you but not all any can may more than then when where while who what why how los las del una uno por para con sobre tras desde entre como que sus unos unas este esta estos estas según ante hacia más muy también luego hoy ayer durante contra mientras desde hasta pero porque donde quien quienes qué cómo cuál cuáles al el la de en y a un una es se su sus le les lo por para no ni ya`.split(/\s+/));
const lensRules = [
  { id:'security', label:'Seguridad y dimensión militar', terms:['military','army','troops','missile','attack','weapon','defense','security','war','guerra','militar','ejército','tropas','misil','ataque','armas','defensa','seguridad','ofensiva','bombardeo'] },
  { id:'humanitarian', label:'Impacto humanitario y social', terms:['civilian','casualties','displaced','refugee','humanitarian','hospital','children','food','aid','civilians','civiles','víctimas','desplazados','refugiados','humanitario','hospital','niños','alimentos','ayuda','población','muertos','heridos'] },
  { id:'diplomatic', label:'Diplomacia y derecho', terms:['diplomacy','negotiation','talks','agreement','treaty','sanction','united nations','court','law','diplomacia','negociación','diálogo','acuerdo','tratado','sanción','naciones unidas','tribunal','derecho','onu','resolución'] },
  { id:'economic', label:'Economía y recursos', terms:['economy','economic','market','oil','gas','energy','trade','price','inflation','economía','mercado','petróleo','gas','energía','comercio','precios','inflación','inversión','suministro','exportación'] },
  { id:'political', label:'Política interna y poder', terms:['president','government','election','parliament','minister','opposition','party','vote','presidente','gobierno','elección','parlamento','ministro','oposición','partido','voto','congreso','administración','gabinete'] }
];
function normalizedWords(value='') {
  return value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9\s]/g,' ').split(/\s+/).filter(word => word.length > 3 && !comparisonStopWords.has(word));
}
function analyzeCoverage(story) {
  const articles = story.articles || [];
  const bySource = articles.map(article => ({
    article,
    profile: profileFor(article.source),
    words: new Set(normalizedWords(`${article.title || ''} ${article.summary || ''}`)),
    text: `${article.title || ''} ${article.summary || ''}`.toLowerCase()
  }));
  const sourceWords = new Map();
  bySource.forEach(({article,words}) => {
    if (!sourceWords.has(article.source)) sourceWords.set(article.source, new Set());
    words.forEach(word => sourceWords.get(article.source).add(word));
  });
  const frequency = new Map();
  sourceWords.forEach(words => words.forEach(word => frequency.set(word, (frequency.get(word) || 0) + 1)));
  const sourceCount = sourceWords.size;
  const sharedTerms = [...frequency].filter(([,count]) => count >= Math.min(2, sourceCount)).sort((a,b) => b[1]-a[1] || a[0].localeCompare(b[0])).slice(0,12);
  const uniqueTerms = [...sourceWords].map(([source,words]) => ({
    source, terms: [...words].filter(word => frequency.get(word) === 1).sort((a,b) => a.localeCompare(b)).slice(0,8)
  })).filter(item => item.terms.length);
  const lenses = bySource.map(({article,text}) => ({
    source: article.source, title: article.title,
    labels: lensRules.filter(rule => rule.terms.some(term => text.includes(term))).map(rule => rule.label)
  }));
  const sourceLenses = new Map();
  lenses.forEach(item => {
    if (!sourceLenses.has(item.source)) sourceLenses.set(item.source, new Set());
    item.labels.forEach(label => sourceLenses.get(item.source).add(label));
  });
  const lensCounts = lensRules.map(rule => ({...rule, count:[...sourceLenses.values()].filter(labels => labels.has(rule.label)).length}))
    .filter(item => item.count).sort((a,b) => b.count-a.count);
  const timeline = [...articles].filter(item => item.pubDate && !Number.isNaN(new Date(item.pubDate).getTime()))
    .sort((a,b) => new Date(a.pubDate)-new Date(b.pubDate));
  const firstDate = timeline[0]?.pubDate;
  const lastDate = timeline[timeline.length-1]?.pubDate;
  const countries = [...new Set(articles.map(item => item.country).filter(Boolean))];
  return { articles, bySource, sharedTerms, uniqueTerms, lenses, lensCounts, sourceCount, timeline, firstDate, lastDate, countries };
}
function CoverageAnalysis({story}) {
  const analysis = analyzeCoverage(story);
  const multiSource = analysis.sourceCount > 1;
  return <section className="coverage-analysis">
    <div className="analysis-kicker">ANÁLISIS COMPARATIVO · BASADO EN LOS TEXTOS RECUPERADOS</div>
    <h3>Coincidencias y diferencias de cobertura</h3>
    <p className="analysis-lead">Se comparan titulares y resúmenes RSS disponibles. Los resultados describen esta muestra concreta; no equivalen a un análisis de los artículos completos ni permiten inferir intenciones editoriales.</p>
    {!multiSource && <div className="analysis-empty">Solo hay una fuente en esta cobertura. Se muestran sus datos, pero no es posible establecer coincidencias o diferencias entre medios.</div>}
    <div className="analysis-stats"><div><strong>{analysis.sourceCount}</strong><span>Medios distintos</span></div><div><strong>{analysis.sharedTerms.length}</strong><span>Términos compartidos</span></div><div><strong>{analysis.lensCounts.length}</strong><span>Enfoques detectados</span></div></div>
    <div className="analysis-columns">
      <div className="analysis-panel"><h4>Temas y términos comunes</h4><p>Palabras presentes en más de una publicación de la muestra.</p>
        {analysis.sharedTerms.length ? <div className="term-cloud">{analysis.sharedTerms.map(([word,count])=><span key={word}>{word}<b>{count}/{analysis.sourceCount}</b></span>)}</div> : <small className="muted-note">No hay términos comunes suficientes en los textos recuperados.</small>}
      </div>
      <div className="analysis-panel"><h4>Dimensiones destacadas</h4><p>Indicadores léxicos orientativos; no son etiquetas ideológicas.</p>
        {analysis.lensCounts.length ? analysis.lensCounts.map(item=><div className="lens-row" key={item.id}><span>{item.label}</span><div className="lens-track"><i style={{width:`${Math.round(item.count/Math.max(1,analysis.sourceCount)*100)}%`}}/></div><b>{item.count}/{analysis.sourceCount}</b></div>) : <small className="muted-note">No se detectaron indicadores suficientes para estas dimensiones.</small>}
      </div>
    </div>
    <div className="analysis-panel unique-panel"><h4>Vocabulario que aparece en una sola fuente</h4><p>Estos términos son exclusivos dentro de los titulares y resúmenes disponibles. No demuestran que otros medios hayan omitido deliberadamente esa información.</p>
      {analysis.uniqueTerms.length ? <div className="unique-list">{analysis.uniqueTerms.map(item=><div key={item.source}><strong>{item.source}</strong><span>{item.terms.join(' · ')}</span></div>)}</div> : <small className="muted-note">No se encontraron términos exclusivos relevantes.</small>}
    </div>
    <div className="analysis-panel"><h4>Enfoque detectado por publicación</h4><div className="lens-source-list">{analysis.lenses.map((item,index)=><div key={`${item.source}-${index}`}><strong>{item.source}</strong><span>{item.labels.length ? item.labels.join(' · ') : 'Sin indicadores claros en el texto recuperado'}</span></div>)}</div></div>
    <div className="analysis-panel timeline-panel"><h4>Secuencia temporal de publicaciones</h4>{analysis.timeline.length ? <ol>{analysis.timeline.map((article,index)=><li key={`${article.link}-${index}`}><time>{formatDate(article.pubDate)}</time><strong>{article.source}</strong><span>{article.title}</span></li>)}</ol> : <small className="muted-note">Las fuentes no proporcionaron fechas interpretables.</small>}</div>
    <p className="analysis-method">Método: normalización de palabras, frecuencia entre fuentes, diccionario de indicadores temáticos y orden cronológico de fechas RSS. Se analizan solo los campos title y summary recuperados. Una palabra compartida no prueba que los medios sostengan la misma interpretación.</p>
  </section>;
}

function PerspectiveMatrix({ story, onOpenSource }) {
  const grouped = spectrumOrder.map(key => ({
    key,
    label: spectrumLabels[key],
    sources: [...new Map(story.articles.filter(article => profileFor(article.source).spectrum === key)
      .map(article => [profileFor(article.source).name, { profile: profileFor(article.source), articles: [] }])).values()]
      .map(item => ({ ...item, articles: story.articles.filter(article => profileFor(article.source).name === item.profile.name) }))
  })).filter(group => group.sources.length);
  const distinctSources = new Set(story.articles.map(article => profileFor(article.source).name)).size;
  return <section className="perspective-matrix">
    <div className="analysis-kicker">LECTURA EN PARALELO · FUENTES DISPONIBLES</div>
    <div className="perspective-heading"><div><h3>Cómo presenta cada medio el acontecimiento</h3><p>Compará titulares y resúmenes publicados. La orientación caracteriza al medio, no determina la posición de cada artículo.</p></div><span>{distinctSources} medios</span></div>
    <div className="perspective-groups">
      {grouped.map(group => <section className="perspective-group" key={group.key}>
        <header className="perspective-group-head"><span className={`spectrum-dot ${group.key}`}/><strong>{group.label}</strong><span>{group.sources.length} {group.sources.length === 1 ? 'medio' : 'medios'}</span></header>
        <div className="perspective-source-grid">
          {group.sources.map(({ profile, articles }) => <article className="perspective-source" key={profile.name}>
            <button className="perspective-source-name source-name-button" onClick={() => onOpenSource?.(profile.name)}><strong>{profile.name}</strong><small>{profile.country} · {profile.kind} · Ver todas sus noticias →</small></button>
            {articles.map((article, index) => <div className="perspective-publication" key={`${article.link || article.title}-${index}`}>
              <time>{formatDate(article.pubDate)}</time>
              <ArticleTranslation article={article} compact />
              {!article.summary && <p className="muted-note">Este feed no proporcionó un resumen.</p>}
              {article.link && <a className="read-link" href={article.link} target="_blank" rel="noreferrer">Leer en el medio original ↗</a>}
              <CompareButton article={article}/>
            </div>)}
          </article>)}
        </div>
      </section>)}
    </div>
    <p className="analysis-method">La comparación utiliza únicamente titulares, resúmenes, fechas y fichas de fuente recuperados por PANORAMA. No se atribuyen intenciones, no se infieren omisiones y no se califica la veracidad sin comprobar las afirmaciones con evidencia independiente.</p>
  </section>;
}

function StoryDetail({ story, onClose, onOpenSource }) {
  if (!story) return null;
  const profiles = story.articles.map(article => ({ article, profile:profileFor(article.source) }));
  const unique = [...new Map(profiles.map(x => [x.profile.name, x.profile])).values()];
  const grouped = spectrumOrder.map(key => ({ key, count:unique.filter(p => p.spectrum === key).length })).filter(x => x.count);
  return <div className="modal-backdrop" role="presentation" onMouseDown={e => e.target === e.currentTarget && onClose()}>
    <section className="detail-modal" role="dialog" aria-modal="true" aria-labelledby="detail-title">
      <div className="modal-top"><span className="eyebrow">EXPEDIENTE DE COBERTURA · {story.topicLabel}</span><button className="icon-button" onClick={onClose} aria-label="Cerrar">×</button></div>
      {story.articles[0] ? <ArticleTranslation article={story.articles[0]} titleId="detail-title" /> : <h2 id="detail-title">{story.title}</h2>}
      <p className="detail-intro">{story.articles.length} artículos recuperados de {unique.length} medios distintos y {story.countryCount ?? new Set(story.articles.map(a=>a.country).filter(Boolean)).size} países de origen. La selección refleja los resultados disponibles en el feed, no la totalidad de la cobertura mundial.</p>
      {story.topics?.length > 0 && <div className="detail-topic-list"><strong>Temas detectados</strong>{story.topics.map(item => <span key={item.id}>{item.label}</span>)}</div>}
      {story.entities?.length > 0 && <div className="detail-topic-list"><strong>Países, territorios y actores identificados</strong>{story.entities.map(item => <span key={item.name}>{item.name} · {item.region}</span>)}</div>}
      <CoverageAnalysis story={story}/>
      <div className="detail-metrics"><div><strong>{story.articles.length}</strong><span>Artículos</span></div><div><strong>{unique.length}</strong><span>Medios</span></div><div><strong>{story.countryCount ?? new Set(story.articles.map(a=>a.country).filter(Boolean)).size}</strong><span>Países de origen</span></div><div><strong>{story.groupingConfidence === 'single' ? 'Único' : story.groupingConfidence === 'media' ? 'Media' : 'Baja'}</strong><span>Confianza de agrupación</span></div></div>
      <h3>Distribución de medios identificados</h3>
      <div className="detail-spectrum">{grouped.map(item => <div key={item.key}><span>{spectrumLabels[item.key]}</span><strong>{item.count} · {percent(item.count, unique.length)}%</strong><div className="track"><i className={item.key} style={{width:`${percent(item.count, unique.length)}%`}}/></div></div>)}</div>
      <PerspectiveMatrix story={story} onOpenSource={onOpenSource}/>
      <div className="comparison-heading"><h3>Ficha editorial de las fuentes</h3><span>Contexto de cada publicación</span></div>
      <div className="detail-articles">{unique.map(profile => <article className="detail-article" key={profile.name}>
        <div className="detail-article-head"><strong>{profile.name}</strong><span>{profile.country} · {profile.kind}</span></div>
        <SpectrumTag profile={profile}/>
        <p className="source-context">{profile.note}</p>
        <p className="source-context"><strong>Propiedad / control:</strong> {profile.ownership}</p>
        <p className="source-context"><strong>Financiación:</strong> {profile.funding}</p>
      </article>)}</div>
      <p className="method-note">PANORAMA compara las publicaciones disponibles y el contexto de sus fuentes. No determina por sí solo cuál versión es correcta ni infiere intenciones editoriales a partir de un titular.</p>
    </section>
  </div>;
}
function StoryCard({ story, onOpen }) {
  const profiles = story.articles.map(a => profileFor(a.source));
  const unique = [...new Map(profiles.map(p => [p.name, p])).values()];
  const counts = spectrumOrder.map(key => ({ key, count:unique.filter(p => p.spectrum === key).length })).filter(x => x.count);
  const confidenceText = story.groupingConfidence === 'single' ? 'Un artículo' : story.groupingConfidence === 'media' ? 'Coincidencia media' : 'Coincidencia baja';
  return <article className="story-card">
    <div className="card-meta"><span>{story.topicLabel}</span><span>{formatDate(story.updatedAt)}</span></div>
    {story.topics?.length > 1 && <div className="story-tags">{story.topics.map(item => <span key={item.id}>{item.label}</span>)}</div>}
    {story.entities?.length > 0 && <div className="story-context"><span>EN FOCO</span>{story.entities.slice(0,4).map(item => <b key={item.name}>{item.name}</b>)}{story.regions?.length > 0 && <small>{story.regions.slice(0,2).join(' · ')}</small>}</div>}
    {story.articles[0] ? <ArticleTranslation article={story.articles[0]} compact /> : <h3>{story.title}</h3>}
    <div className="story-count">{story.articles.length} {story.articles.length === 1 ? 'artículo' : 'artículos'} · {unique.length} {unique.length === 1 ? 'medio' : 'medios'} · {story.countryCount ?? new Set(story.articles.map(a=>a.country).filter(Boolean)).size} países</div><div className="plurality-indicator">{story.pluralityLabel || `${unique.length} medios de ${new Set(story.articles.map(a=>a.country).filter(Boolean)).size} países`}</div>
    <div className="topic-confidence">Clasificación temática automática · confianza {story.topicConfidence === 'alta' ? 'alta' : story.topicConfidence === 'media' ? 'media' : 'baja'}</div>
    <div className="mini-bar">{counts.map(item => <span key={item.key} className={`bar-${item.key}`} style={{width:`${percent(item.count, unique.length)}%`}} title={`${spectrumLabels[item.key]}: ${item.count}`}/>)}</div>
    <div className="story-legend">{counts.slice(0,4).map(item => <span key={item.key}>{spectrumLabels[item.key]} <b>{item.count}</b></span>)}</div>
    <div className="story-preview">{story.articles.slice(0,3).map((article, i) => { const profile = profileFor(article.source); return <div className="story-preview-item" key={`${article.link}-${i}`}><div className="preview-source"><strong>{profile.name}</strong><SpectrumTag profile={profile}/></div><a className="preview-headline" href={article.link || '#'} target={article.link ? '_blank' : undefined} rel={article.link ? 'noreferrer' : undefined} onClick={e => { if (!article.link) e.preventDefault(); }}>{article.title}</a><span className="preview-meta">{article.country || profile.country} · {formatDate(article.pubDate)}</span></div>; })}</div>
    <div className="card-bottom"><span className="confidence">{confidenceText}</span><button className="open-story" onClick={() => onOpen(story)}>Comparar los {story.articles.length} artículos <span>→</span></button></div>
  </article>;
}

function ArticleReader({ article, onClose, onCompare }) {
  if (!article) return null;
  const profile = profileFor(article.source);
  return <div className="modal-backdrop" role="presentation" onMouseDown={e => e.target === e.currentTarget && onClose()}>
    <section className="detail-modal article-reader" role="dialog" aria-modal="true" aria-labelledby="reader-title">
      <div className="modal-top"><span className="eyebrow">LECTURA RÁPIDA · NOTICIA INDIVIDUAL</span><button className="icon-button" onClick={onClose} aria-label="Cerrar">×</button></div>
      <div className="reader-source"><div><strong>{profile.name}</strong><span>{article.country || profile.country} · {article.language?.toUpperCase() || 'Idioma no indicado'} · {formatDate(article.pubDate)}</span></div><SpectrumTag profile={profile}/></div>
      <div className="reader-summary"><span className="eyebrow">TÍTULO Y RESUMEN DEL FEED</span><ArticleTranslation article={article} titleId="reader-title" /></div>
      {!article.summary && <p className="detail-intro">El feed no proporcionó un resumen para esta publicación. Podés consultar el artículo completo en el sitio del medio.</p>}
      <div className="reader-profile"><h3>Quién informa</h3><SourceProfile source={article.source}/></div>
      <div className="reader-actions">
        {article.link && <a className="read-link reader-original" href={article.link} target="_blank" rel="noreferrer">Leer artículo original en {profile.name} ↗</a>}
        <button className="open-story" onClick={onCompare}>Ver otras coberturas de este acontecimiento →</button>
      </div>
      <p className="method-note">PANORAMA muestra el título y el resumen entregados por el feed RSS. El texto completo, sus imágenes y las condiciones de acceso pertenecen al medio original. La orientación editorial describe al medio, no determina la veracidad de esta noticia.</p>
    </section>
  </div>;
}

function ArticleCard({ article, onRead }) {
  const profile = profileFor(article.source);
  return <article className="article-card">
    <div className="article-card-top"><span>{article.topicLabel || article.topic || 'Actualidad internacional'}</span><time>{formatDate(article.pubDate)}</time></div>
    <div className="article-card-source"><strong>{profile.name}</strong><SpectrumTag profile={profile}/></div>
    <ArticleTranslation article={article} compact />
    <div className="article-card-meta"><span>{article.country || profile.country}</span><span>{article.language?.toUpperCase() || 'Idioma no indicado'}</span><span>{profile.kind}</span></div>
    <div className="article-card-actions"><button className="open-story" onClick={onRead}>Vista rápida y ficha del medio →</button>{article.link && <a href={article.link} target="_blank" rel="noreferrer">Ir al original ↗</a>}<CompareButton article={article}/></div>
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
      {geoStories.length?<div className="geo-event-list">{geoStories.map(story=><article className="geo-event" key={story.id}><div className="geo-event-meta"><span>{story.topicLabel}</span><time>{formatDate(story.updatedAt)}</time></div><h4>{story.title}</h4><div className="geo-entity-tags">{story.geoEntities.slice(0,5).map(e=><span key={e.name}>{e.name}</span>)}{story.geoRegions.map(r=><span className="region-tag" key={r}>{r}</span>)}</div><div className="geo-event-bottom"><span>{story.articles.length} artículos · {new Set(story.articles.map(a=>a.source)).size} medios · {story.countryCount ?? new Set(story.articles.map(a=>a.country).filter(Boolean)).size} países</span><button className="open-story" onClick={()=>onOpenStory(story)}>Analizar cobertura →</button></div></article>)}</div>:<div className="state">No hay acontecimientos para esta selección.</div>}
    </div><aside className="geo-sidebar"><div className="geo-side-panel"><span className="eyebrow">TEMAS MÁS PRESENTES</span><h3>Agenda temática</h3>{topicStats.length?topicStats.map(t=><button className="geo-topic-row" key={t.id} onClick={()=>{setTopicFilter(t.id);setRegionFilter('all')}}><span>{t.label}</span><b>{t.count}</b></button>):<p className="muted-note">Todavía no hay datos suficientes.</p>}</div><div className="geo-side-panel"><span className="eyebrow">ACTORES Y TERRITORIOS</span><h3>Entidades mencionadas</h3>{uniqueEntities.length?uniqueEntities.sort((a,b)=>b.storyCount-a.storyCount).slice(0,12).map(e=><div className="geo-entity-row" key={e.name}><strong>{e.name}</strong><span>{e.region} · {e.storyCount} coberturas</span></div>):<p className="muted-note">No se detectaron entidades geográficas.</p>}</div><div className="geo-caveat"><strong>Metodología y límites</strong><p>Las noticias se vinculan a países por menciones en titulares, resúmenes RSS y entidades detectadas. Esto permite descubrir cobertura relacionada, pero no demuestra que el país sea el escenario principal. El punto sobre cada país es un centro aproximado, no una geolocalización del hecho.</p></div></aside></div>
  </section>;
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
  const [sourceArticleQuery, setSourceArticleQuery] = useState('');
  const [sourceTopicFilter, setSourceTopicFilter] = useState('all');
  const [feedMode, setFeedMode] = useState('articles');
  const [visibleArticles, setVisibleArticles] = useState(30);
  const [sourceQuery, setSourceQuery] = useState('');
  const [sourceSort, setSourceSort] = useState('orientation');
  const [sourceSpectrumFilter, setSourceSpectrumFilter] = useState('all');
  const [sourceCountryFilter, setSourceCountryFilter] = useState('all');
  const [comparisonQuery, setComparisonQuery] = useState('');
  const [comparisonTopic, setComparisonTopic] = useState('all');
  const [spectrum, setSpectrum] = useState('all');
  const [country, setCountry] = useState('all');
  const [language, setLanguage] = useState('all');
  const [source, setSource] = useState('all');
  const [feedStatus, setFeedStatus] = useState([]);
  const [feedsOk, setFeedsOk] = useState(0);
  const [feedsTotal, setFeedsTotal] = useState(0);
  const [sourceCountriesCount, setSourceCountriesCount] = useState(0);

  async function loadNews() {
    setLoading(true); setError('');
    try {
      const response = await fetch('/api/news');
      if (!response.ok) throw new Error(`No se pudieron cargar las noticias (${response.status}).`);
      const data = await response.json();
      setStories(data.stories || []); setArticlesCount(data.articlesCount || 0);
      setFeedStatus(data.feedStatus || []); setFeedsOk(data.feedsOk || 0); setFeedsTotal(data.feedsTotal || 0); setSourceCountriesCount(data.sourceCountriesCount || 0);
      setUpdatedAt(new Date(data.fetchedAt || Date.now()));
    } catch (err) { setError(err.message || 'Error al cargar noticias.'); }
    finally { setLoading(false); }
  }
  useEffect(() => { loadNews(); }, []);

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
  const blindspots = useMemo(() => {
    return stories.map(story => {
      const profiles = [...new Map(story.articles.map(a => { const p = profileFor(a.source); return [p.name,p]; })).values()];
      const known = profiles.filter(p => ['left','center','right'].includes(p.spectrum));
      const represented = new Set(known.map(p => p.spectrum));
      const missing = ['left','center','right'].filter(s => !represented.has(s));
      return { story, knownCount:known.length, represented:represented.size, missing };
    }).filter(x => x.knownCount >= 3 && x.represented >= 1 && x.missing.length >= 1)
      .sort((a,b) => b.missing.length - a.missing.length || b.knownCount - a.knownCount).slice(0,8);
  }, [stories]);
  const sourceDirectory = useMemo(() => {
    const order = {left:0,center:1,right:2,agency:3,institutional:4,state:5,unknown:6};
    return Object.keys(mediaProfiles).map(name => ({name,...mediaProfiles[name]}))
      .filter(p => `${p.name} ${p.country} ${p.orientation} ${p.kind} ${p.ownership} ${p.funding}`.toLowerCase().includes(sourceQuery.toLowerCase()))
      .filter(p => sourceSpectrumFilter === 'all' || p.spectrum === sourceSpectrumFilter)
      .filter(p => sourceCountryFilter === 'all' || p.country === sourceCountryFilter)
      .sort((a,b) => sourceSort === 'orientation' ? (order[a.spectrum] ?? 6) - (order[b.spectrum] ?? 6) || a.name.localeCompare(b.name) : sourceSort === 'country' ? a.country.localeCompare(b.country, 'es') || a.name.localeCompare(b.name) : sourceSort === 'type' ? a.kind.localeCompare(b.kind, 'es') || a.name.localeCompare(b.name) : a.name.localeCompare(b.name));
  }, [sourceQuery, sourceSort]);
  const comparisonStories = useMemo(() => stories.map(story => ({...story, distinctMedia:new Set(story.articles.map(a=>profileFor(a.source).name)).size}))
    .filter(story => story.distinctMedia > 1)
    .sort((a,b) => b.distinctMedia-a.distinctMedia || new Date(b.updatedAt||0)-new Date(a.updatedAt||0)), [stories]);
  const comparisonResults = useMemo(() => comparisonStories.filter(story => (comparisonTopic === 'all' || story.topic === comparisonTopic || (story.topics || []).some(item => item.id === comparisonTopic)) && (!comparisonQuery || `${story.title} ${story.articles.map(a=>`${a.title} ${a.summary || ''} ${a.source}`).join(' ')}`.toLowerCase().includes(comparisonQuery.toLowerCase()))), [comparisonStories, comparisonTopic, comparisonQuery]);
  const directoryCountries = useMemo(() => [...new Set(Object.values(mediaProfiles).map(profile=>profile.country).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es')), []);
  const allArticles = useMemo(() => stories.flatMap(story => story.articles.map(article => ({...article, story}))), [stories]);
  const selectedSourceProfile = selectedSource ? profileFor(selectedSource) : null;
  const selectedSourceArticles = useMemo(() => allArticles.filter(article => profileFor(article.source).name === selectedSource)
    .filter(article => sourceTopicFilter === 'all' || article.topic === sourceTopicFilter || (article.story.topics || []).some(item => item.id === sourceTopicFilter))
    .filter(article => !sourceArticleQuery || `${article.title} ${article.summary || ''} ${article.story.title}`.toLowerCase().includes(sourceArticleQuery.toLowerCase()))
    .sort((a,b) => new Date(b.pubDate || 0) - new Date(a.pubDate || 0)), [allArticles, selectedSource, sourceTopicFilter, sourceArticleQuery]);
  const trendTopics = useMemo(() => topics.filter(item => item.id !== 'all').map(item => {
    const matches = allArticles.filter(article => article.topic === item.id || (article.story.topics || []).some(t => t.id === item.id));
    const uniqueStories = new Set(matches.map(article => article.story.id));
    const uniqueSources = new Set(matches.map(article => profileFor(article.source).name));
    return {...item, articles:matches.length, stories:uniqueStories.size, sources:uniqueSources.size};
  }).filter(item => item.articles).sort((a,b) => b.articles-a.articles), [allArticles]);
  const trendSources = useMemo(() => {
    const counts = new Map(); allArticles.forEach(article => { const name = profileFor(article.source).name; counts.set(name, (counts.get(name)||0)+1); });
    return [...counts].map(([name,count])=>({name,count,profile:profileFor(name)})).sort((a,b)=>b.count-a.count).slice(0,12);
  }, [allArticles]);

  return <div className="app-shell">
    <header className="topbar"><a className="brand" href="#top"><span className="brand-mark">P</span><span>PANORAMA<small>EL MUNDO, DESDE DISTINTAS PERSPECTIVAS</small></span></a><div className="top-actions"><span className="live-indicator">AGREGADOR INTERNACIONAL</span><button className="refresh" onClick={loadNews} disabled={loading}>{loading ? 'Actualizando…' : '↻ Actualizar'}</button></div></header>
    <main id="top">
      <section className="hero"><div className="hero-copy"><div className="eyebrow">ACTUALIDAD INTERNACIONAL · VERSIÓN 2.2</div><h1>Una noticia.<br/><em>Distintas perspectivas.</em></h1><p>Compará cómo distintos medios informan sobre los mismos acontecimientos. Conocé quién publica, qué tipo de medio es y cuál es su contexto editorial.</p><div className="hero-stats"><span>COBERTURA INTERNACIONAL</span><i></i><span>FUENTES MULTILINGÜES</span><i></i><span>FUENTES IDENTIFICADAS</span></div></div><div className="hero-index"><span>ÍNDICE</span><strong>01—10</strong><small>POLÍTICA<br/>ECONOMÍA<br/>CONFLICTOS<br/>CIENCIA Y MÁS</small></div></section>
      <nav className="main-nav"><button className={view==='coverage'?'selected':''} onClick={()=>setView('coverage')}>Noticias y coberturas <span>01</span></button><button className={view==='compare'?'selected':''} onClick={()=>setView('compare')}>Comparador de acontecimientos <span>02</span></button><button className={view==='blindspots'?'selected':''} onClick={()=>setView('blindspots')}>Cobertura desigual <span>03</span></button><button className={view==='sources'?'selected':''} onClick={()=>setView('sources')}>Directorio de medios <span>04</span></button><button className={view==='geopolitics'?'selected':''} onClick={()=>setView('geopolitics')}>Panorama geopolítico <span>05</span></button><button className={view==='trends'?'selected':''} onClick={()=>setView('trends')}>Observatorio de tendencias <span>06</span></button></nav>
      {view === 'coverage' && <>
        <section className="toolbar"><div className="tabs">{topics.map(t=><button key={t.id} className={topic===t.id?'tab active':'tab'} onClick={()=>setTopic(t.id)}>{t.label}</button>)}</div><div className="toolbar-filters"><div className="filter-selects"><select value={spectrum} onChange={e=>setSpectrum(e.target.value)} aria-label="Filtrar por orientación del medio"><option value="all">Todas las orientaciones</option><option value="left">Izquierda / progresista</option><option value="center">Centro / liberal</option><option value="right">Derecha / conservador</option><option value="agency">Agencias</option><option value="institutional">Públicos / institucionales</option><option value="state">Estatales</option><option value="unknown">Sin clasificar</option></select><select value={country} onChange={e=>setCountry(e.target.value)} aria-label="Filtrar por país"><option value="all">Todos los países</option>{availableCountries.map(value=><option key={value} value={value}>{value}</option>)}</select><select value={language} onChange={e=>setLanguage(e.target.value)} aria-label="Filtrar por idioma"><option value="all">Todos los idiomas</option><option value="es">Español</option><option value="en">Inglés</option></select><select value={source} onChange={e=>setSource(e.target.value)} aria-label="Filtrar por medio"><option value="all">Todos los medios</option>{availableSources.map(value=><option key={value} value={value}>{value}</option>)}</select></div><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar acontecimiento, palabra o medio…" aria-label="Buscar acontecimientos"/><button className="reset-filters" onClick={()=>{setTopic('all');setSpectrum('all');setCountry('all');setLanguage('all');setSource('all');setQuery('');}}>Limpiar filtros</button></div></section>
        <section className="overview"><div className="overview-head"><div><span className="eyebrow">PANORAMA DE FUENTES</span><h2>Quién está cubriendo la actualidad</h2></div><div className="overview-actions"><a className="jump-to-news" href="#news-feed">Ir a las noticias <span>↓</span></a><span className="overview-date">{updatedAt ? `Última consulta ${updatedAt.toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit'})} · ${feedsOk}/${feedsTotal} feeds activos` : 'Esperando actualización'}</span></div></div><div className="overview-stats"><div><strong>{sourceMap.length}</strong><span>Medios detectados</span></div><div><strong>{articlesCount}</strong><span>Artículos recuperados</span></div><div><strong>{knownSources}</strong><span>Con perfil editorial</span></div><div><strong>{filtered.length}</strong><span>Coberturas agrupadas</span></div><div><strong>{feedsOk}/{feedsTotal || '—'}</strong><span>Feeds RSS activos</span></div><div><strong>{sourceCountriesCount}</strong><span>Países de origen de fuentes activas</span></div></div><div className="spectrum-bar">{counts.map(x=><i key={x.key} className={x.key} style={{width:`${percent(x.count,sourceMap.length)}%`}} title={`${spectrumLabels[x.key]}: ${x.count}`}/>)}</div><div className="spectrum-legend">{counts.map(x=><span key={x.key}><i className={x.key}/>{spectrumLabels[x.key]} <b>{x.count}</b></span>)}</div><p className="feed-health">{feedsOk === feedsTotal && feedsTotal > 0 ? `Todos los feeds respondieron (${feedsOk}/${feedsTotal}).` : `Feeds activos con artículos: ${feedsOk}/${feedsTotal || '—'}. ${feedStatus.filter(feed => feed.status !== 'active').length ? `Sin artículos o con problemas en esta consulta: ${feedStatus.filter(feed => feed.status !== 'active').map(feed => feed.feed).join(', ')}.` : ''}`}</p><p className="disclaimer">La distribución cuenta medios únicos por ficha editorial. No mide veracidad, calidad, neutralidad ni representatividad del ecosistema mediático. Agencias, medios estatales y servicios públicos se muestran por separado del eje ideológico. La clasificación temática es automática y puede requerir corrección.</p></section>
        <section className="feed-section" id="news-feed"><div className="feed-heading"><div><span className="eyebrow">ACTUALIDAD INTERNACIONAL</span><h2>Noticias para leer</h2><p className="feed-subtitle">Cada artículo aparece por separado, con su medio y orientación editorial. Abrí la vista rápida o visitá la publicación original.</p></div><span className="feed-count">{articleFeed.length} artículos · {filtered.length} coberturas</span></div>
          <div className="feed-mode-switch" role="group" aria-label="Modo de visualización"><button className={feedMode === 'articles' ? 'active' : ''} onClick={() => setFeedMode('articles')}>Noticias individuales <b>{articleFeed.length}</b></button><button className={feedMode === 'stories' ? 'active' : ''} onClick={() => setFeedMode('stories')}>Coberturas agrupadas <b>{filtered.length}</b></button></div>
          {loading && <div className="state">Reuniendo noticias internacionales de distintas fuentes…</div>}{error && <div className="error"><strong>No se pudo actualizar el feed.</strong><p>{error}</p><small>La consulta depende de la disponibilidad de los feeds RSS y de la función de Vercel.</small></div>}
          {!loading&&!error&&!articleFeed.length&&<div className="state">No hay noticias para estos filtros. Probá otra categoría o palabra.</div>}
          {feedMode === 'articles' ? <><div className="article-feed">{articleFeed.slice(0,visibleArticles).map((article,index)=><ArticleCard key={`${article.link || article.title}-${index}`} article={article} onRead={() => setSelectedArticle(article)}/>)}</div>{articleFeed.length > visibleArticles && <button className="load-more" onClick={() => setVisibleArticles(n => n + 30)}>Cargar 30 noticias más ({articleFeed.length - visibleArticles} restantes)</button>}</> : <div className="news-grid">{filtered.map(story=><StoryCard key={story.id} story={story} onOpen={setSelectedStory}/>)}</div>}
        </section>
      </>}
      {view === 'geopolitics' && <GeopoliticalDashboard stories={stories} onOpenStory={setSelectedStory}/> }
      {view === 'blindspots' && <section className="directory-section"><div className="section-intro"><span className="eyebrow">LECTURAS AUSENTES O DESIGUALES</span><h2>¿Qué perspectivas no aparecen?</h2><p>Esta vista señala coberturas donde, entre los medios clasificados recuperados, falta representación de una o más posiciones del eje editorial. Es una alerta exploratoria, no una prueba de censura, sesgo ni ausencia real de cobertura.</p></div>
        <div className="caution-banner"><strong>Cómo interpretar esta sección</strong><span>Solo se muestran acontecimientos con al menos tres medios clasificados en izquierda, centro o derecha. Los resultados dependen de la selección de Google News y del catálogo de perfiles; no representan a todos los medios del mundo.</span></div>
        {blindspots.length ? <div className="blindspot-list">{blindspots.map(({story,knownCount,missing})=><article className="blindspot-card" key={story.id}><div><span className="eyebrow">{story.topicLabel} · {knownCount} medios clasificados</span><h3>{story.title}</h3><p>En esta muestra no aparecen medios clasificados como: <strong>{missing.map(x=>spectrumLabels[x]).join(', ')}</strong>.</p></div><button className="open-story" onClick={()=>setSelectedStory(story)}>Examinar cobertura →</button></article>)}</div> : <div className="state">Todavía no hay suficientes coberturas con tres o más medios clasificados para generar alertas. Actualizá las noticias o volvé más tarde.</div>}
      </section>}
      {view === 'compare' && <section className="directory-section"><div className="section-intro"><span className="eyebrow">LECTURA EN PARALELO</span><h2>Comparador de un mismo acontecimiento</h2><p>Reunimos publicaciones que el sistema ha agrupado como cobertura de un mismo hecho. Abrí un acontecimiento para comparar titulares, resúmenes, fechas, países de origen y contexto editorial de cada medio.</p></div><div className="comparison-summary"><strong>{comparisonResults.length}</strong><span>acontecimientos con más de un medio que coinciden con los filtros</span><small>La agrupación es automática y puede contener coincidencias imperfectas; la confianza se indica en cada ficha.</small></div><div className="comparison-toolbar"><input value={comparisonQuery} onChange={e=>setComparisonQuery(e.target.value)} placeholder="Buscar acontecimiento, medio o término…" aria-label="Buscar en el comparador"/><select value={comparisonTopic} onChange={e=>setComparisonTopic(e.target.value)} aria-label="Filtrar acontecimientos por tema"><option value="all">Todos los temas</option>{topics.filter(t=>t.id!=='all').map(t=><option key={t.id} value={t.id}>{t.label}</option>)}</select></div>{comparisonResults.length ? <div className="comparison-event-grid">{comparisonResults.map(story=><article className="comparison-event-card" key={story.id}><div className="card-meta"><span>{story.topicLabel}</span><span>{formatDate(story.updatedAt)}</span></div><h3>{story.title}</h3><div className="comparison-event-count">{story.distinctMedia} medios · {new Set(story.articles.map(a=>a.country).filter(Boolean)).size} países de origen · {story.articles.length} publicaciones</div><div className="comparison-event-sources">{[...new Set(story.articles.map(a=>profileFor(a.source).name))].slice(0,5).map(name=><button type="button" key={name} onClick={()=>{setSelectedSource(name);setSourceArticleQuery('');setSourceTopicFilter('all')}}>{name}</button>)}{story.distinctMedia>5&&<span>+{story.distinctMedia-5}</span>}</div><div className="comparison-event-foot"><small>Confianza de agrupación: {story.groupingConfidence==='media'?'media':story.groupingConfidence==='single'?'única':'baja'}</small><button className="open-story" onClick={()=>setSelectedStory(story)}>Comparar perspectivas →</button></div></article>)}</div> : <div className="state">Todavía no hay acontecimientos agrupados con más de un medio. Actualizá los feeds o revisá la cobertura individual.</div>}</section>}
      {view === 'sources' && <section className="directory-section"><div className="section-intro"><span className="eyebrow">CONTEXTO EDITORIAL</span><h2>Directorio de medios</h2><p>Una ficha orientativa para conocer país, tipo de medio, propiedad y financiación. La clasificación ideológica es una referencia general y no debe trasladarse automáticamente a cada artículo.</p></div><div className="directory-toolbar"><input value={sourceQuery} onChange={e=>setSourceQuery(e.target.value)} placeholder="Buscar medio, país o categoría…" aria-label="Buscar en directorio"/><label className="directory-sort">Ordenar por<select value={sourceSort} onChange={e=>setSourceSort(e.target.value)} aria-label="Ordenar directorio"><option value="orientation">Orientación política</option><option value="name">Nombre del medio</option><option value="country">País</option><option value="type">Tipo de medio</option></select></label><label className="directory-sort">Orientación<select value={sourceSpectrumFilter} onChange={e=>setSourceSpectrumFilter(e.target.value)}><option value="all">Todas</option><option value="left">Izquierda</option><option value="center">Centro</option><option value="right">Derecha</option><option value="agency">Agencias</option><option value="institutional">Públicos</option><option value="state">Estatales</option><option value="unknown">Sin clasificar</option></select></label><label className="directory-sort">País<select value={sourceCountryFilter} onChange={e=>setSourceCountryFilter(e.target.value)}><option value="all">Todos</option>{directoryCountries.map(c=><option key={c} value={c}>{c}</option>)}</select></label><span>{sourceDirectory.length} fichas de referencia</span></div><div className="source-grid">{sourceDirectory.map(profile=><article className="directory-card" key={profile.name}><SourceProfile source={profile.name}/><button className="open-story source-open" onClick={()=>{setSelectedSource(profile.name);setSourceArticleQuery('');setSourceTopicFilter('all')}}>Ver todas sus noticias ({allArticles.filter(a=>profileFor(a.source).name===profile.name).length}) →</button></article>)}</div></section>}
    </main>
      {view === 'trends' && <section className="directory-section"><div className="section-intro"><span className="eyebrow">OBSERVATORIO INTERNACIONAL</span><h2>Qué está captando la atención de los medios</h2><p>Una lectura descriptiva de la muestra RSS disponible. Los recuentos reflejan los feeds conectados y no una medida objetiva de importancia global.</p></div><div className="comparison-summary"><strong>{allArticles.length}</strong><span>publicaciones analizadas</span><strong>{new Set(allArticles.map(a=>profileFor(a.source).name)).size}</strong><span>medios únicos</span><strong>{stories.length}</strong><span>acontecimientos agrupados</span></div><div className="trend-layout"><section className="trend-panel"><h3>Temas con mayor presencia</h3><p>Ordenados por cantidad de publicaciones recuperadas.</p>{trendTopics.map((item,index)=><div className="trend-row" key={item.id}><span className="trend-rank">{index+1}</span><div className="trend-info"><strong>{item.label}</strong><small>{item.stories} acontecimientos · {item.sources} medios</small><div className="trend-track"><i style={{width:`${Math.max(4,item.articles/Math.max(...trendTopics.map(x=>x.articles))*100)}%`}}/></div></div><b>{item.articles}</b></div>)}</section><section className="trend-panel"><h3>Medios con más publicaciones</h3><p>Volumen dentro de los feeds conectados.</p>{trendSources.map((item,index)=><button className="trend-source" key={item.name} onClick={()=>{setSelectedSource(item.name);setSourceArticleQuery('');setSourceTopicFilter('all')}}><span>{index+1}. {item.name}</span><b>{item.count}</b></button>)}</section></div><p className="method-note">La vista no calcula tendencias temporales históricas todavía: muestra la distribución de la consulta actual. Para medir crecimiento o pérdida de atención se necesitará almacenar series históricas de cada actualización.</p></section>}
    <footer><strong>PANORAMA</strong><span>Informarse también es conocer quién informa.</span><small>Proyecto personal · Versión 2.2 · Observatorio internacional de medios y coberturas</small></footer>
    {selectedSource && <div className="modal-backdrop source-backdrop" role="presentation" onMouseDown={e=>e.target===e.currentTarget&&setSelectedSource(null)}><section className="detail-modal source-detail" role="dialog" aria-modal="true" aria-labelledby="source-detail-title"><div className="modal-top"><span className="eyebrow">ARCHIVO DEL MEDIO · TODAS LAS NOTICIAS DISPONIBLES</span><button className="icon-button" onClick={()=>setSelectedSource(null)} aria-label="Cerrar">×</button></div><h2 id="source-detail-title">{selectedSourceProfile?.name}</h2><SourceProfile source={selectedSource}/><div className="source-detail-stats"><strong>{selectedSourceArticles.length}</strong><span>publicaciones que coinciden con los filtros</span><strong>{new Set(allArticles.filter(a=>profileFor(a.source).name===selectedSource).map(a=>a.story.id)).size}</strong><span>acontecimientos cubiertos</span></div><div className="source-detail-filters"><input value={sourceArticleQuery} onChange={e=>setSourceArticleQuery(e.target.value)} placeholder="Buscar en las noticias de este medio…" aria-label="Buscar noticias del medio"/><select value={sourceTopicFilter} onChange={e=>setSourceTopicFilter(e.target.value)} aria-label="Filtrar noticias por tema"><option value="all">Todos los temas</option>{topics.filter(t=>t.id!=='all').map(t=><option key={t.id} value={t.id}>{t.label}</option>)}</select></div><div className="source-news-list">{selectedSourceArticles.map((article,index)=><article className="source-news-item" key={`${article.link||article.title}-${index}`}><span className="eyebrow">{article.topicLabel || article.story.topicLabel} · {formatDate(article.pubDate)}</span><ArticleTranslation article={article} compact /><div className="source-news-actions"><button className="open-story" onClick={()=>{setSelectedArticle(article);setSelectedSource(null)}}>Lectura rápida →</button><button className="open-story" onClick={()=>{setSelectedStory(article.story);setSelectedSource(null)}}>Ver acontecimiento →</button>{article.link&&<a href={article.link} target="_blank" rel="noreferrer">Original ↗</a>}</div></article>)}{!selectedSourceArticles.length&&<div className="state">No hay noticias de este medio que coincidan con los filtros actuales.</div>}</div></section></div>}
    <StoryDetail story={selectedStory} onClose={()=>setSelectedStory(null)} onOpenSource={name=>{setSelectedStory(null);setSelectedSource(name);setSourceArticleQuery('');setSourceTopicFilter('all')}}/>
    <CompareTray/>
    <ArticleReader article={selectedArticle} onClose={()=>setSelectedArticle(null)} onCompare={()=>{const story=selectedArticle?.story;setSelectedArticle(null);if(story)setSelectedStory(story);}}/>
  </div>;
}
