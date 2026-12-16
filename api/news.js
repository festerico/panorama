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

// Cada tema tiene palabras claras (`terms`) y palabras ambiguas (`weak`). Una palabra clara alcanza para clasificar;
// las ambiguas ("estudio", "espacio", "actor") valen la mitad y hacen falta al menos dos. Así "un gran estudio de cine"
// no termina en Ciencia, y lo que no encaja en ningún tema queda en "Otros temas" en vez de forzarse.
const topicRules = [
  { id: 'war', label: 'Guerras y conflictos',
    terms: ['war','warfare','ceasefire','missile','troops','invasion','hostage','gaza','ukraine','hezbollah','hamas','bombing','peace talks','guerra','alto el fuego','misil','tropas','invasión','rehén','ucrania','bombardeo'],
    weak: ['conflict','conflicto','military','militar','army','ejército','attack','ataque','drone','dron','fighting','combates','russia','rusia','iran','irán','israel','sudan','sudán','syria','siria','yemen'] },
  { id: 'politics', label: 'Política y diplomacia',
    terms: ['election','elections','parliament','congress','minister','diplomacy','supreme court','democracy','opposition','elección','elecciones','parlamento','congreso','ministro','diplomacia','democracia','oposición','corte suprema'],
    weak: ['president','presidente','government','gobierno','policy','political','política','vote','voto','campaign','campaña','court','tribunal','justicia','summit','cumbre','sanction','sanción'] },
  { id: 'geopolitics', label: 'Geopolítica',
    terms: ['geopolitics','geopolítica','sanctions','sanciones','nato','otan','brics','foreign policy','política exterior','sovereignty','soberanía','trade war','guerra comercial','nuclear deal'],
    weak: ['tariff','aranceles','summit','cumbre','alliance','alianza'] },
  { id: 'economy', label: 'Economía y mercados',
    terms: ['economy','economic','inflation','interest rate','central bank','stock market','gdp','recession','unemployment','economía','inflación','tasa de interés','banco central','bolsa','recesión','desempleo','riesgo país','pbi'],
    weak: ['markets','mercados','trade','comercio','tariff','arancel','debt','deuda','finance','finanzas','bank','banco','currency','moneda','dollar','dólar','peso'] },
  { id: 'technology', label: 'Tecnología',
    terms: ['technology','artificial intelligence',' AI ','software','cybersecurity','semiconductor','chipmaker','data breach','tech company','tecnología','inteligencia artificial','ciberseguridad','microchip','filtración de datos','smartphone','chatgpt','openai'],
    weak: ['platform','plataforma','robot','social media','redes sociales','app','aplicación'] },
  { id: 'science', label: 'Ciencia y espacio',
    terms: ['science','scientist','scientists','scientific','ciencia','científico','científicos','nasa','astronomy','astronomía','biology','biología','genome','genoma','study finds','scientific study','estudio científico','telescope','telescopio','asteroid','asteroide','rocket launch','satellite','satélite','spacecraft','nave espacial','cohete'],
    weak: ['research','researchers','investigación','investigadores','study','estudio','discovery','descubrimiento','space','espacio','physics','física','experiment','experimento'] },
  { id: 'climate', label: 'Clima y medioambiente',
    terms: ['climate','global warming','emissions','biodiversity','wildfire','drought','hurricane','earthquake','clima','calentamiento global','emisiones','biodiversidad','incendio forestal','sequía','huracán','terremoto','cambio climático'],
    weak: ['storm','tormenta','flood','inundación','environment','medioambiente','carbon','carbono','pollution','contaminación','renewable','renovable'] },
  { id: 'energy', label: 'Energía y recursos',
    terms: ['opec','petroleum','petróleo','lithium','litio','nuclear power','solar power','wind power','energía nuclear','energía solar','energía eólica','oleoducto','electricity','electricidad','vaca muerta'],
    weak: ['oil','gas','energy','energía','fuel','combustible','pipeline','mining','minería'] },
  { id: 'health', label: 'Salud',
    terms: ['vaccine','vacuna','pandemic','pandemia','outbreak','brote','public health','salud pública','oms','disease','enfermedad'],
    weak: ['health','salud','hospital','medicine','medicina','medical','médico','virus'] },
  { id: 'society', label: 'Sociedad y derechos',
    terms: ['human rights','derechos humanos','protest','protesta','migration','migración','immigration','inmigración','refugee','refugiado','inequality','desigualdad'],
    weak: ['society','sociedad','social','education','educación','school','escuela','crime','delito','labor','trabajo','workers','trabajadores','women','mujeres'] },
  { id: 'sports', label: 'Deportes',
    terms: ['football','soccer','tennis','basketball','formula 1','f1','olympic','world cup','champions league','fútbol','tenis','básquet','baloncesto','mundial','juegos olímpicos','rugby','nba','nfl','fifa','premier league','copa libertadores','gol','goles','torneo'],
    weak: ['liga','copa','partido','match','equipo','team'] },
  { id: 'entertainment', label: 'Espectáculos y cultura',
    terms: ['película','películas','cine','estreno','rodaje','óscar','oscar','grammy','cantante','álbum','concierto','celebridad','famosos','hollywood','netflix','disney','marvel','hbo','batman','x men','movie','movies','film','box office','celebrity','singer','album','cumbia','streaming','serie de televisión','festival de cine'],
    weak: ['actor','actores','actriz','actress','actors','serie','series','música','music','banda','band','concert','teatro','cultura','show','libro','novela','gira','tour'] },
  { id: 'other', label: 'Otros temas', terms: [], weak: [] }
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
  const found = term => ['', 's', 'es'].some(end => text.includes(` ${words(term)}${end} `));
  const ranked = topicRules.filter(rule => rule.id !== 'other').map(rule => {
    const hits = rule.terms.filter(found);
    const weakHits = (rule.weak || []).filter(found);
    // Clara: 1 punto (2 si tiene varias palabras). Ambigua: medio punto.
    const score = hits.reduce((total, term) => total + (term.trim().includes(' ') ? 2 : 1), 0) + weakHits.length * 0.5;
    return { id: rule.id, label: rule.label, score, matchedTerms: [...hits, ...weakHits].slice(0, 8) };
  }).filter(item => item.score >= 1).sort((a,b) => b.score-a.score);
  // El tema principal necesita al menos 1 punto; los secundarios, 2.
  const selected = ranked.filter((item, index) => item.score >= 2 || index === 0).slice(0, 3);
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

function canonicalLink(value = '') {
  try {
    const url = new URL(value);
    url.hash = '';
    for (const key of [...url.searchParams.keys()]) if (/^(utm_|fbclid|gclid|ocid|cmpid)/i.test(key)) url.searchParams.delete(key);
    return `${url.hostname.toLowerCase().replace(/^www\./,'')}${url.pathname.replace(/\/$/,'')}${url.search}`.toLowerCase();
  } catch { return String(value).trim().toLowerCase(); }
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
function hoursApart(a, b) {
  const timeA = a ? new Date(a).getTime() : NaN;
  const timeB = b ? new Date(b).getTime() : NaN;
  if (!Number.isFinite(timeA) || !Number.isFinite(timeB)) return Infinity;
  return Math.abs(timeA - timeB) / 3_600_000;
}

// Identificador estable y reproducible para cada acontecimiento.
function cleanTitle(title = '', source = '') {
  let result = cleanText(title);
  const suffix = ` - ${source}`;
  if (source && result.toLowerCase().endsWith(suffix.toLowerCase())) result = result.slice(0, -suffix.length).trim();
  return result;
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
    const sourceNames = [...new Set(articles.map(a => a.source))];
    const topicCounts = topicRules.map(rule => ({ topic: rule.id, topicLabel: rule.label, articles: articles.filter(a => a.topic === rule.id).length }));
    const feedsOk = feedResults.filter(feed => feed.status === 'active').length;
    const countriesCovered = [...new Set(feedResults.filter(f=>f.status==='active').map(f=>f.country))];
    return res.status(200).json({
      articles, articlesCount: articles.length, sourcesCount: sourceNames.length,
      fetchedAt: checkedAt, feedsOk, feedsTotal: feedResults.length,
      sourceCountriesCount: countriesCovered.length,
      feedStatus: feedResults.map(({ feed, country, language, status, items }) => ({ feed, country, language, status, articles: items.length, checkedAt })),
      topicCounts,
      methodology: 'RSS directos de medios con comprobación en cada ciclo de actualización (caché de 5 minutos). Deduplicación por URL canónica y republicación casi idéntica dentro de un mismo medio. La agrupación por hecho se hace aparte, con un modelo de lenguaje. La muestra no equivale a cobertura mundial completa.'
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
