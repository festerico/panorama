import Parser from 'rss-parser';

const parser = new Parser({
  timeout: 6000,
  headers: { 'User-Agent': 'PANORAMA/1.0 (+https://panorama.app; personal news research)' },
  customFields: { item: [['source', 'sourceMeta'], ['media:content', 'mediaContent']] }
});

// Fuentes directas: el nombre editorial se fija en el registro del feed y no
// se deduce del titular. Los feeds pueden fallar temporalmente sin detener el resto.
const directFeeds = [
  { source: 'BBC Mundo', country: 'Reino Unido', language: 'es', url: 'https://feeds.bbci.co.uk/mundo/rss.xml' },
  { source: 'DW Español', country: 'Alemania', language: 'es', url: 'https://rss.dw.com/rdf/rss-sp-top' },
  { source: 'El País', country: 'España', language: 'es', url: 'https://feeds.elpais.com/mrss-s/pages/ep/site/elpais.com/section/internacional/portada' },
  { source: 'El Mundo', country: 'España', language: 'es', url: 'https://e00-elmundo.uecdn.es/elmundo/rss/portada.xml' },
  { source: 'France 24', country: 'Francia', language: 'es', url: 'https://www.france24.com/es/rss' },
  { source: 'The Guardian', country: 'Reino Unido', language: 'en', url: 'https://www.theguardian.com/world/rss' },
  { source: 'Al Jazeera', country: 'Qatar', language: 'en', url: 'https://www.aljazeera.com/xml/rss/all.xml' },
  { source: 'The New York Times', country: 'Estados Unidos', language: 'en', url: 'https://rss.nytimes.com/services/xml/rss/nyt/World.xml' },
  { source: 'The Washington Post', country: 'Estados Unidos', language: 'en', url: 'https://feeds.washingtonpost.com/rss/world' },
  { source: 'South China Morning Post', country: 'Hong Kong', language: 'en', url: 'https://www.scmp.com/rss/91/feed/' },
  { source: 'Times of India', country: 'India', language: 'en', url: 'https://timesofindia.indiatimes.com/rssfeedstopstories.cms' },
  { source: 'La Nación', country: 'Argentina', language: 'es', url: 'https://www.lanacion.com.ar/arc/outboundfeeds/rss/?outputType=xml' },
  { source: 'Clarín', country: 'Argentina', language: 'es', url: 'https://www.clarin.com/rss/lo-ultimo/' },
  { source: 'Página/12', country: 'Argentina', language: 'es', url: 'https://www.pagina12.com.ar/rss/portada' },
  { source: 'Infobae', country: 'Argentina', language: 'es', url: 'https://www.infobae.com/arc/outboundfeeds/rss/' },
  { source: 'Perfil', country: 'Argentina', language: 'es', url: 'https://www.perfil.com/feed' },
  { source: 'Ámbito', country: 'Argentina', language: 'es', url: 'https://www.ambito.com/rss/pages/home.xml' },
  { source: 'Foreign Policy', country: 'Estados Unidos', language: 'en', url: 'https://foreignpolicy.com/feed/' },
  { source: 'Foreign Affairs', country: 'Estados Unidos', language: 'en', url: 'https://www.foreignaffairs.com/rss.xml' },
  { source: 'War on the Rocks', country: 'Estados Unidos', language: 'en', url: 'https://warontherocks.com/feed/' },
  { source: 'Wall Street Journal', country: 'Estados Unidos', language: 'en', url: 'https://feeds.content.dowjones.io/public/rss/RSSWorldNews' },
  { source: 'Fox Business', country: 'Estados Unidos', language: 'en', url: 'https://moxie.foxbusiness.com/google-publisher/latest.xml' },
  { source: 'Fox News', country: 'Estados Unidos', language: 'en', url: 'https://moxie.foxnews.com/google-publisher/world.xml' },
  { source: 'Ars Technica', country: 'Estados Unidos', language: 'en', url: 'https://feeds.arstechnica.com/arstechnica/index' },
  { source: 'The Verge', country: 'Estados Unidos', language: 'en', url: 'https://www.theverge.com/rss/index.xml' },
  { source: 'Wired', country: 'Estados Unidos', language: 'en', url: 'https://www.wired.com/feed/rss' },
  // Ampliación regional y lingüística. Cada feed se prueba en cada ciclo de
  // actualización; solo se cuenta como activo si responde y entrega artículos.
  { source: 'NPR', country: 'Estados Unidos', language: 'en', url: 'https://feeds.npr.org/1004/rss.xml' },
  { source: 'CBC News', country: 'Canadá', language: 'en', url: 'https://www.cbc.ca/webfeed/rss/rss-world' },
  { source: 'ABC News Australia', country: 'Australia', language: 'en', url: 'https://www.abc.net.au/news/feed/51120/rss.xml' },
  { source: 'NHK World', country: 'Japón', language: 'en', url: 'https://www3.nhk.or.jp/nhkworld/en/news/feeds/index.xml' },
  { source: 'The Hindu', country: 'India', language: 'en', url: 'https://www.thehindu.com/news/international/feeder/default.rss' },
  { source: 'The Japan Times', country: 'Japón', language: 'en', url: 'https://www.japantimes.co.jp/feed/' },
  { source: 'The Korea Herald', country: 'Corea del Sur', language: 'en', url: 'https://www.koreaherald.com/rss/' },
  { source: 'Euronews', country: 'Francia', language: 'en', url: 'https://www.euronews.com/rss?level=theme&name=news' },
  { source: 'RFI Español', country: 'Francia', language: 'es', url: 'https://www.rfi.fr/es/rss' },
  { source: 'VOA Español', country: 'Estados Unidos', language: 'es', url: 'https://www.vozdeamerica.com/api/zmgqpe-vomx-tpeqvm' },
  { source: 'El Tiempo', country: 'Colombia', language: 'es', url: 'https://www.eltiempo.com/rss/mundo.xml' },
  { source: 'El Universal', country: 'México', language: 'es', url: 'https://www.eluniversal.com.mx/rss.xml' },
  { source: 'Folha de S.Paulo', country: 'Brasil', language: 'pt', url: 'https://feeds.folha.uol.com.br/mundo/rss091.xml' },
  { source: 'O Globo', country: 'Brasil', language: 'pt', url: 'https://oglobo.globo.com/rss.xml' },
  { source: 'Africanews', country: 'República del Congo', language: 'en', url: 'https://www.africanews.com/feed/rss' },
  { source: 'The Africa Report', country: 'Francia', language: 'en', url: 'https://www.theafricareport.com/feed/' },
  { source: 'The Moscow Times', country: 'Rusia', language: 'en', url: 'https://www.themoscowtimes.com/rss/news' },
  { source: 'The Straits Times', country: 'Singapur', language: 'en', url: 'https://www.straitstimes.com/news/world/rss.xml' }
];

// No se atribuyen resultados de Google News a Reuters/AP sin poder comprobar
// el editor original. La pluralidad se calcula solo con fuentes identificadas.

const topicRules = [
  { id: 'war', label: 'Guerras y conflictos', terms: ['war','warfare','conflict','ceasefire','missile','military','army','troops','invasion','attack','hostage','gaza','ukraine','russia','iran','israel','sudan','syria','yemen','hezbollah','hamas','drone','bombing','fighting','peace talks','guerra','conflicto','alto el fuego','misil','militar','ejército','tropas','invasión','ataque','rehén','ucrania','rusia','irán','israel','sudán','siria','yemen','bombardeo','combates'] },
  { id: 'politics', label: 'Política y diplomacia', terms: ['election','president','government','parliament','congress','minister','diplomacy','sanction','policy','vote','campaign','court','supreme court','political','democracy','opposition','summit','elections','elección','presidente','gobierno','parlamento','congreso','ministro','diplomacia','sanción','política','voto','campaña','justicia','tribunal','democracia','oposición','cumbre'] },
  { id: 'geopolitics', label: 'Geopolítica', terms: ['geopolitics','geopolítica','sanctions','sanciones','tariff','aranceles','nato','otan','brics','summit','cumbre','foreign policy','política exterior','sovereignty','soberanía','trade war','guerra comercial','alliance','nuclear deal'] },
  { id: 'economy', label: 'Economía y mercados', terms: ['economy','economic','inflation','interest rate','central bank','stock market','markets','trade','tariff','debt','gdp','recession','unemployment','finance','bank','currency','dollar','peso','economía','inflación','tasa de interés','banco central','bolsa','mercados','comercio','arancel','deuda','recesión','desempleo','finanzas','moneda','dólar'] },
  { id: 'technology', label: 'Tecnología', terms: ['technology','artificial intelligence',' AI ','software','cybersecurity','semiconductor','chipmaker','social media','platform','robot','data breach','tech company','tecnología','inteligencia artificial','software','ciberseguridad','semiconductor','microchip','redes sociales','plataforma','robot','filtración de datos'] },
  { id: 'science', label: 'Ciencia y espacio', terms: ['science','scientist','research','study finds','discovery','nasa','space','astronomy','physics','biology','genome','experiment','scientific','ciencia','científico','investigación','estudio','descubrimiento','espacio','astronomía','física','biología','genoma','experimento'] },
  { id: 'climate', label: 'Clima y medioambiente', terms: ['climate','global warming','emissions','carbon','biodiversity','wildfire','drought','flood','storm','hurricane','earthquake','environment','pollution','renewable','clima','calentamiento global','emisiones','carbono','biodiversidad','incendio forestal','sequía','inundación','tormenta','huracán','terremoto','medioambiente','contaminación','renovable'] },
  { id: 'energy', label: 'Energía y recursos', terms: ['oil','gas','energy','electricity','nuclear power','solar power','wind power','opec','pipeline','fuel','petroleum','mining','lithium','petróleo','gas','energía','electricidad','energía nuclear','energía solar','energía eólica','oleoducto','combustible','minería','litio'] },
  { id: 'health', label: 'Salud', terms: ['health','hospital','medicine','medical','disease','virus','vaccine','pandemic','outbreak','public health','salud','hospital','medicina','médico','enfermedad','virus','vacuna','pandemia','brote','oms','salud pública'] },
  { id: 'society', label: 'Sociedad y derechos', terms: ['society','social','human rights','protest','migration','immigration','refugee','education','school','crime','labor','workers','women','inequality','sociedad','social','derechos humanos','protesta','migración','inmigración','refugiado','educación','escuela','delito','trabajo','trabajadores','mujeres','desigualdad'] },
  { id: 'sports', label: 'Deportes', terms: ['football','soccer','tennis','basketball','formula 1','f1','olympic','world cup','champions league','fútbol','tenis','básquet','baloncesto','mundial','juegos olímpicos'] },
  { id: 'other', label: 'Otros temas', terms: [] }
];

const cleanText = (value = '') => String(value)
  .replace(/<[^>]*>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&')
  .replace(/&#39;|&apos;/gi, "'").replace(/&quot;/gi, '"').replace(/\s+/g, ' ').trim();

function normalizeText(value = '') {
  return cleanText(value).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

// Palabras completas, sin puntuación, para evitar que "award" cuente como "war".
const words = value => normalizeText(value).replace(/[^a-z0-9]+/g, ' ').trim();

// Nombres en inglés y portugués de las entidades del diccionario.
const aliases = { 'Brasil':['brazil'], 'Estados Unidos':['united states','eua','eeuu'], 'Ucrania':['ukraine'], 'Rusia':['russia','russian'], 'Irán':['iran','iranian'], 'Irak':['iraq'], 'Siria':['syria'], 'Líbano':['lebanon'], 'Sudán':['sudan'], 'Taiwán':['taiwan'], 'Japón':['japan','japao'], 'Alemania':['germany','alemanha'], 'Francia':['france','franca'], 'Reino Unido':['united kingdom','britain'], 'España':['spain','espanha'], 'Italia':['italy'], 'Turquía':['turkey','turkiye','turquia'], 'Arabia Saudita':['saudi arabia'], 'Egipto':['egypt'], 'Polonia':['poland'], 'Corea del Sur':['south korea'], 'Corea del Norte':['north korea'], 'Unión Europea':['european union'], 'OTAN':['nato'], 'Naciones Unidas':['united nations'], 'Palestina':['palestine','palestinian'], 'Israel':['israeli'], 'China':['chinese'] };

// Clasificación multietiqueta: una noticia puede pertenecer a más de un área.
// Los puntajes son heurísticos y se exponen para poder auditar la decisión.
function classifyTopic(title = '', summary = '') {
  const text = ` ${words(`${title} ${summary}`)} `;
  const ranked = topicRules.filter(rule => rule.id !== 'other').map(rule => {
    const hits = rule.terms.filter(term => ['', 's', 'es'].some(end => text.includes(` ${words(term)}${end} `)));
    const score = hits.reduce((total, term) => total + (term.trim().includes(' ') ? 2 : 1), 0);
    return { id: rule.id, label: rule.label, score, matchedTerms: hits.slice(0, 8) };
  }).filter(item => item.score > 0).sort((a,b) => b.score-a.score);
  const selected = ranked.filter((item, index) => item.score >= 2 || (index === 0 && item.score >= 1)).slice(0, 3);
  const primary = selected[0] || { id:'other', label:'Otros temas', score:0, matchedTerms:[] };
  return {
    topic: primary.id,
    topicLabel: primary.label,
    topics: selected.length ? selected.map(({id,label,score}) => ({id,label,score})) : [{id:'other',label:'Otros temas',score:0}],
    topicConfidence: primary.score >= 4 ? 'alta' : primary.score >= 2 ? 'media' : 'baja',
    topicMethod: 'Reglas léxicas multietiqueta sobre título y resumen; no es una evaluación editorial.'
  };
}

const entityDictionary = [
  ['Argentina','Argentina','América del Sur'],['Brasil','Brasil','América del Sur'],['Chile','Chile','América del Sur'],['México','México','América del Norte'],['Estados Unidos','Estados Unidos','América del Norte'],['Canadá','Canadá','América del Norte'],['Venezuela','Venezuela','América del Sur'],['Colombia','Colombia','América del Sur'],['Perú','Perú','América del Sur'],['Bolivia','Bolivia','América del Sur'],['Ecuador','Ecuador','América del Sur'],['Ucrania','Ucrania','Europa'],['Rusia','Rusia','Europa / Asia'],['Israel','Israel','Oriente Medio'],['Gaza','Franja de Gaza','Oriente Medio'],['Palestina','Palestina','Oriente Medio'],['Irán','Irán','Oriente Medio'],['Irak','Irak','Oriente Medio'],['Siria','Siria','Oriente Medio'],['Líbano','Líbano','Oriente Medio'],['Sudán','Sudán','África'],['China','China','Asia oriental'],['Taiwán','Taiwán','Asia oriental'],['India','India','Asia meridional'],['Pakistán','Pakistán','Asia meridional'],['Japón','Japón','Asia oriental'],['Corea del Sur','Corea del Sur','Asia oriental'],['Corea del Norte','Corea del Norte','Asia oriental'],['Francia','Francia','Europa'],['Alemania','Alemania','Europa'],['Reino Unido','Reino Unido','Europa'],['España','España','Europa'],['Italia','Italia','Europa'],['Unión Europea','Unión Europea','Europa'],['África','África','África'],['OTAN','OTAN','Internacional'],['Naciones Unidas','Naciones Unidas','Internacional'],
  ['Turquía','Turquía','Europa / Oriente Medio'],['Arabia Saudita','Arabia Saudita','Oriente Medio'],['Emiratos Árabes Unidos','Emiratos Árabes Unidos','Oriente Medio'],['Egipto','Egipto','África'],['Etiopía','Etiopía','África'],['Nigeria','Nigeria','África'],['Sudáfrica','Sudáfrica','África'],['Kenia','Kenia','África'],['Marruecos','Marruecos','África'],['Argelia','Argelia','África'],['Libia','Libia','África'],['República Democrática del Congo','República Democrática del Congo','África'],['Australia','Australia','Oceanía'],['Indonesia','Indonesia','Asia oriental'],['Vietnam','Vietnam','Asia oriental'],['Filipinas','Filipinas','Asia oriental'],['Bangladesh','Bangladesh','Asia meridional'],['Afganistán','Afganistán','Asia meridional'],['Nepal','Nepal','Asia meridional'],['Polonia','Polonia','Europa'],['Bielorrusia','Bielorrusia','Europa'],['Noruega','Noruega','Europa'],['Suecia','Suecia','Europa'],['Finlandia','Finlandia','Europa'],['Grecia','Grecia','Europa'],['Hungría','Hungría','Europa'],['Serbia','Serbia','Europa'],['Armenia','Armenia','Europa / Asia'],['Azerbaiyán','Azerbaiyán','Europa / Asia'],['Georgia','Georgia','Europa / Asia'],['Corea','Corea','Asia oriental'],['Mar Rojo','Mar Rojo','Oriente Medio'],['Mar de China Meridional','Mar de China Meridional','Asia oriental'],['BRICS','BRICS','Internacional'],['G7','G7','Internacional'],['G20','G20','Internacional'],['Banco Mundial','Banco Mundial','Internacional'],['Fondo Monetario Internacional','Fondo Monetario Internacional','Internacional'],['Unión Africana','Unión Africana','África'],['Mercosur','Mercosur','América del Sur']
];
function detectEntities(title = '', summary = '') {
  const text = ` ${words(`${title} ${summary}`)} `;
  const found = entityDictionary.filter(([term, name]) => [term, ...(aliases[name] || [])]
    .some(alias => text.includes(` ${words(alias)} `))
  ).map(([term,name,region]) => ({name, region, type: ['OTAN','Naciones Unidas','Unión Europea'].includes(name) ? 'organización' : 'país o territorio'}));
  const unique = [...new Map(found.map(item => [item.name,item])).values()];
  return { entities: unique.slice(0, 8), regions: [...new Set(unique.map(item => item.region))] };
}

function cleanTitle(title = '', source = '') {
  let result = cleanText(title);
  const suffix = ` - ${source}`;
  if (source && result.toLowerCase().endsWith(suffix.toLowerCase())) result = result.slice(0, -suffix.length).trim();
  return result;
}
const stopWords = new Set(('the and for with from that this after before over into about says said los las del una uno por para con sobre tras desde entre como que sus unos unas este esta estos estas segun según ante hacia más muy a an of in on to at as is are be will new durante contra mientras hoy ayer latest update live').split(' '));
function tokens(title = '') {
  return new Set(cleanText(title).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !stopWords.has(w)));
}
function similarity(a, b) {
  const A = tokens(a), B = tokens(b);
  if (!A.size || !B.size) return 0;
  let common = 0;
  for (const word of A) if (B.has(word)) common++;
  return common / (A.size + B.size - common);
}
function articleSimilarity(a, b) {
  const titleScore = similarity(a.title, b.title);
  const summaryScore = similarity(a.summary || '', b.summary || '');
  const sharedEntities = (a.entities || []).filter(x => (b.entities || []).some(y => y.name === x.name)).length;
  const entityBoost = sharedEntities ? Math.min(0.16, sharedEntities * 0.05) : 0;
  return Math.min(1, titleScore * 0.72 + summaryScore * 0.28 + entityBoost);
}
// Devuelve la distancia temporal entre dos publicaciones en horas.
// Si falta una fecha o no puede interpretarse, evita agrupar por tiempo.
function hoursApart(a, b) {
  const timeA = a ? new Date(a).getTime() : NaN;
  const timeB = b ? new Date(b).getTime() : NaN;
  if (!Number.isFinite(timeA) || !Number.isFinite(timeB)) return Infinity;
  return Math.abs(timeA - timeB) / 3_600_000;
}

// Identificador estable y reproducible para cada acontecimiento.
function stableId(value = '') {
  let hash = 2166136261;
  for (let i = 0; i < String(value).length; i++) {
    hash ^= String(value).charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function sharesTopic(a, b) {
  const left = new Set((a.topics || [{id:a.topic}]).map(x => x.id));
  return (b.topics || [{id:b.topic}]).some(x => left.has(x.id));
}
function canonicalLink(value = '') {
  try {
    const url = new URL(value);
    url.hash = '';
    for (const key of [...url.searchParams.keys()]) if (/^(utm_|fbclid|gclid|ocid|cmpid)/i.test(key)) url.searchParams.delete(key);
    return `${url.hostname.toLowerCase().replace(/^www\./,'')}${url.pathname.replace(/\/$/,'')}${url.search}`.toLowerCase();
  } catch { return String(value).trim().toLowerCase(); }
}
function deduplicateArticles(items) {
  const unique = new Map();
  for (const item of items) {
    const key = canonicalLink(item.link) || `${item.source}:${normalizeText(item.title)}`;
    const existing = unique.get(key);
    if (!existing || (item.summary || '').length > (existing.summary || '').length) unique.set(key, item);
  }
  // Syndicación/republicación: mismo titular casi idéntico en una ventana corta
  // dentro del mismo medio no debe inflar el número de artículos.
  const result = [];
  for (const item of [...unique.values()].sort((a,b)=>new Date(b.pubDate||0)-new Date(a.pubDate||0))) {
    const duplicate = result.some(existing => existing.source === item.source &&
      hoursApart(existing.pubDate,item.pubDate) <= 36 && similarity(existing.title,item.title) >= 0.88);
    if (!duplicate) result.push(item);
  }
  return result;
}
function groupStories(items) {
  const groups = [];
  for (const item of items) {
    let best = null, bestScore = 0;
    for (const group of groups) {
      const recentMatch = group.items.some(existing => hoursApart(existing.pubDate, item.pubDate) <= 72);
      if (!recentMatch || !group.items.some(existing => sharesTopic(existing, item))) continue;
      const score = Math.max(...group.items.map(existing => articleSimilarity(item, existing)));
      // Umbral más estricto: evita agrupar noticias distintas solo por compartir país/tema.
      if (score > bestScore) { bestScore = score; best = group; }
    }
    if (best && bestScore >= 0.36) best.items.push(item);
    else groups.push({ topic: item.topic, items: [item] });
  }
  return groups.map(group => {
    const sorted = [...group.items].sort((a, b) => new Date(b.pubDate || 0) - new Date(a.pubDate || 0));
    const sourceNames = [...new Set(sorted.map(x => x.source))];
    const sourceCountries = [...new Set(sorted.map(x => x.country).filter(Boolean))];
    const pairScores = [];
    for (let i = 0; i < sorted.length; i++) for (let j = i + 1; j < sorted.length; j++) pairScores.push(articleSimilarity(sorted[i], sorted[j]));
    const avg = pairScores.length ? pairScores.reduce((a, b) => a + b, 0) / pairScores.length : 1;
    const topicTotals = new Map();
    sorted.forEach(article => (article.topics || [{id:article.topic,label:article.topicLabel,score:1}]).forEach(t => topicTotals.set(t.id, {id:t.id,label:t.label,count:(topicTotals.get(t.id)?.count || 0) + 1})));
    const storyTopics = [...topicTotals.values()].sort((a,b) => b.count-a.count).slice(0,4);
    const entityTotals = new Map();
    sorted.forEach(article => (article.entities || []).forEach(entity => entityTotals.set(entity.name, {...entity,count:(entityTotals.get(entity.name)?.count || 0)+1})));
    const topEntities = [...entityTotals.values()].sort((a,b)=>b.count-a.count).slice(0,8);
    const regionSet = [...new Set(sorted.flatMap(article => article.regions || []))];
    return {
      id: `story-${stableId(`${group.topic}:${sorted[0].title}`)}`, title: sorted[0].title,
      topic: storyTopics[0]?.id || group.topic, topicLabel: storyTopics[0]?.label || sorted[0].topicLabel,
      topics: storyTopics, entities: topEntities, regions: regionSet,
      articles: sorted, sourceCount: sourceNames.length, sourceCountries, countryCount: sourceCountries.length,
      pluralityLabel: `${sourceNames.length} ${sourceNames.length === 1 ? 'medio' : 'medios'} de ${sourceCountries.length} ${sourceCountries.length === 1 ? 'país' : 'países'}`,
      updatedAt: sorted[0].pubDate,
      groupingConfidence: sorted.length < 2 ? 'single' : avg >= 0.43 ? 'media' : 'baja',
      topicConfidence: sorted.some(article => article.topicConfidence === 'alta') ? 'alta' : sorted.some(article => article.topicConfidence === 'media') ? 'media' : 'baja',
      groupingMethod: 'Coincidencia ponderada de titulares, resúmenes, entidades detectadas y proximidad temporal (72 horas), con umbral conservador. Requiere revisión humana.'
    };
  });
}

async function readDirectFeed(feed) {
  const parsed = await parser.parseURL(feed.url);
  return (parsed.items || []).slice(0, 35).map(item => {
    const title = cleanTitle(item.title || 'Sin título', feed.source);
    const summary = cleanText(item.contentSnippet || item.summary || item.content || item.description || '').slice(0, 700);
    const classification = classifyTopic(title, summary);
    const context = detectEntities(title, summary);
    return {
      title, source: feed.source, country: feed.country, language: feed.language,
      link: item.link || item.guid, pubDate: item.isoDate || item.pubDate || null,
      summary, ...classification, ...context, feedType: 'RSS directo'
    };
  }).filter(item => item.title && item.link);
}


export default async function handler(req, res) {
  res.setHeader('Cache-Control', 's-maxage=600, stale-while-revalidate=3600');
  if (req.method !== 'GET') return res.status(405).json({ error: 'Método no permitido' });
  try {
    const checkedAt = new Date().toISOString();
    const feedResults = await Promise.all(directFeeds.map(async feed => {
      try {
        const items = await readDirectFeed(feed);
        return { feed: feed.source, country: feed.country, language: feed.language, status: items.length ? 'active' : 'empty', items };
      } catch (error) {
        return { feed: feed.source, country: feed.country, language: feed.language, status: 'error', error: error?.message || 'Feed no disponible', items: [] };
      }
    }));
    const articles = deduplicateArticles(feedResults.flatMap(result => result.items))
      .sort((a, b) => new Date(b.pubDate || 0) - new Date(a.pubDate || 0));
    const stories = groupStories(articles).sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0));
    const sourceNames = [...new Set(articles.map(a => a.source))];
    const topicCounts = topicRules.map(rule => ({ topic: rule.id, topicLabel: rule.label, articles: articles.filter(a => a.topic === rule.id).length }));
    const feedsOk = feedResults.filter(feed => feed.status === 'active').length;
    const countriesCovered = [...new Set(feedResults.filter(f=>f.status==='active').map(f=>f.country))];
    return res.status(200).json({
      stories, articlesCount: articles.length, storiesCount: stories.length, sourcesCount: sourceNames.length,
      fetchedAt: checkedAt, feedsOk, feedsTotal: feedResults.length,
      sourceCountriesCount: countriesCovered.length,
      feedStatus: feedResults.map(({ feed, country, language, status, items }) => ({ feed, country, language, status, articles: items.length, checkedAt })),
      topicCounts,
      methodology: 'RSS directos de medios con comprobación en cada ciclo de actualización (caché de 5 minutos). Deduplicación por URL canónica y republicación casi idéntica dentro de un mismo medio. Agrupación de acontecimientos con similitud conservadora de titulares, resúmenes, entidades y ventana temporal de 72 horas. Pluralidad = medios editoriales únicos y países de origen de esos medios dentro de la muestra; no equivale a cobertura mundial completa.'
    });
  } catch (error) {
    console.error('[PANORAMA /api/news] Error al procesar las noticias:', error);
    return res.status(502).json({
      error: 'No fue posible procesar las noticias. Intenta nuevamente en unos minutos.',
      detail: process.env.NODE_ENV === 'development' ? (error?.message || String(error)) : undefined
    });
  }
}

export { classifyTopic, detectEntities, directFeeds };
