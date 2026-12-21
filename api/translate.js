import { allow } from './_guard.js';
// PANORAMA free translation gateway.
// No API keys, billing account, card, or paid-provider fallback is used.
// Provider order: MyMemory (free public API) -> Apertium public APy (when pair exists).
const memoryCache = new Map();
const CACHE_LIMIT = 1800;
const MAX_TEXT_LENGTH = 2500;
const MAX_TOTAL_LENGTH = 3000;
const REQUEST_TIMEOUT_MS = 9000;
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 35;
const rateBuckets = new Map();
let apertiumPairsCache = { expires: 0, pairs: new Set() };

const APERTIUM_CODES = {
  en: 'eng', es: 'spa', fr: 'fra', de: 'deu', it: 'ita', pt: 'por', ca: 'cat',
  gl: 'glg', oc: 'oci', ro: 'ron', eo: 'epo', cy: 'cym', eu: 'eus', ar: 'ara',
  ru: 'rus', uk: 'ukr', be: 'bel', pl: 'pol', cs: 'ces', sk: 'slk', bg: 'bul',
  mk: 'mkd', sr: 'srp', hr: 'hrv', bs: 'bos', sl: 'slv', nl: 'nld', da: 'dan',
  sv: 'swe', nb: 'nob', nn: 'nno', fi: 'fin', is: 'isl', el: 'ell', tr: 'tur',
  he: 'heb', fa: 'fas', hi: 'hin', bn: 'ben', id: 'ind', ms: 'msa', vi: 'vie',
  th: 'tha', zh: 'zho', ja: 'jpn', ko: 'kor'
};

function cacheSet(key, value) {
  memoryCache.set(key, value);
  if (memoryCache.size > CACHE_LIMIT) memoryCache.delete(memoryCache.keys().next().value);
}
function fail(res, status, error, extra = {}) {
  return res.status(status).json({ error, ...extra });
}
async function timedFetch(url, options = {}, timeoutMs = REQUEST_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal, headers: { 'User-Agent': 'PANORAMA-news/2.4 (free translation gateway)', ...(options.headers || {}) } });
  } finally { clearTimeout(timer); }
}
function normalizeLanguage(language) { return String(language || '').trim().toLowerCase().split(/[-_]/)[0]; }
function decodeEntities(value) {
  return String(value).replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (match, entity) => {
    const key = entity.toLowerCase();
    if (key[0] === '#') {
      const number = key[1] === 'x' ? parseInt(key.slice(2), 16) : parseInt(key.slice(1), 10);
      return Number.isFinite(number) ? String.fromCodePoint(Math.min(number, 0x10ffff)) : match;
    }
    return ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' })[key] || match;
  });
}
function splitUtf8(text, maxBytes = 380) {
  const words = String(text).match(/\S+\s*/gu) || [];
  const chunks = [];
  let current = '';
  const bytes = value => new TextEncoder().encode(value).length;
  for (const word of words) {
    if (bytes(word) > maxBytes) {
      if (current) { chunks.push(current.trimEnd()); current = ''; }
      let piece = '';
      for (const char of word) {
        if (piece && bytes(piece + char) > maxBytes) { chunks.push(piece); piece = ''; }
        piece += char;
      }
      if (piece) chunks.push(piece.trimEnd());
      continue;
    }
    if (current && bytes(current + word) > maxBytes) { chunks.push(current.trimEnd()); current = ''; }
    current += word;
  }
  if (current.trim()) chunks.push(current.trimEnd());
  return chunks.length ? chunks : [''];
}
function rateLimit(req) {
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const ip = forwarded || req.socket?.remoteAddress || 'unknown';
  const now = Date.now();
  const bucket = rateBuckets.get(ip);
  if (!bucket || now - bucket.start >= RATE_WINDOW_MS) {
    rateBuckets.set(ip, { start: now, count: 1 });
    return true;
  }
  bucket.count += 1;
  return bucket.count <= RATE_LIMIT;
}

async function myMemoryTranslate(text, source) {
  const chunks = splitUtf8(text);
  const output = [];
  // Keep a small concurrency window while preserving chunk order.
  for (let index = 0; index < chunks.length; index += 3) {
    const batch = chunks.slice(index, index + 3);
    const translatedBatch = await Promise.all(batch.map(async chunk => {
      const url = new URL('https://api.mymemory.translated.net/get');
      url.searchParams.set('q', chunk);
      url.searchParams.set('langpair', `${source}|es`);
      const response = await timedFetch(url, {}, 5000);
      if (!response.ok) { const error = new Error(`MyMemory respondió ${response.status}`); error.status = response.status; throw error; }
      const data = await response.json();
      const translated = data?.responseData?.translatedText;
      if (Number(data?.responseStatus) !== 200 || typeof translated !== 'string' || !translated.trim()) throw new Error(data?.responseDetails || 'MyMemory no devolvió una traducción válida');
      return decodeEntities(translated);
    }));
    output.push(...translatedBatch);
  }
  return output.join(' ');
}

async function getApertiumPairs() {
  if (apertiumPairsCache.expires > Date.now() && apertiumPairsCache.pairs.size) return apertiumPairsCache.pairs;
  const response = await timedFetch('https://apertium.org/apy/listPairs', {}, 6000);
  if (!response.ok) throw new Error(`Apertium listPairs respondió ${response.status}`);
  const data = await response.json();
  const pairs = new Set((data?.responseData || []).map(item => `${item.sourceLanguage}-${item.targetLanguage}`.toLowerCase()));
  apertiumPairsCache = { expires: Date.now() + 6 * 60 * 60 * 1000, pairs };
  return pairs;
}
async function apertiumTranslate(text, source) {
  const sourceCode = APERTIUM_CODES[source];
  if (!sourceCode) throw new Error(`Apertium no tiene código configurado para ${source}`);
  const pairs = await getApertiumPairs();
  const pair = `${sourceCode}-spa`;
  if (!pairs.has(pair)) throw new Error(`Apertium no publica el par ${sourceCode}-spa`);
  const url = new URL('https://apertium.org/apy/translate');
  url.searchParams.set('langpair', `${sourceCode}|spa`);
  url.searchParams.set('q', text);
  url.searchParams.set('format', 'txt');
  const response = await timedFetch(url, {}, 12_000);
  if (!response.ok) { const error = new Error(`Apertium respondió ${response.status}`); error.status = response.status; throw error; }
  const data = await response.json();
  const translated = data?.responseData?.translatedText;
  if (Number(data?.responseStatus) !== 200 || typeof translated !== 'string' || !translated.trim()) throw new Error(data?.responseDetails || 'Apertium no devolvió una traducción válida');
  return decodeEntities(translated);
}

export default async function handler(req, res) {
  if (!(await allow(req, res, { name: 'translate', perMinute: 30, perDay: 1500 }))) return;
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') return res.status(200).json({
    status: 'ready', mode: 'public-free-apis', credentialsRequired: false, billingRequired: false,
    providers: [
      { name: 'MyMemory', role: 'primary', apiKeyRequired: false, publishedFreeLimit: '5.000 caracteres/día anónimos; 50.000 con email' },
      { name: 'Apertium', role: 'fallback', apiKeyRequired: false, publishedFreeLimit: 'API pública; pares de idiomas y disponibilidad variables' }
    ],
    note: 'Sin tarjeta, claves ni facturación. Los proveedores públicos pueden limitar o interrumpir el servicio; el original siempre permanece disponible.'
  });
  if (req.method !== 'POST') return fail(res, 405, 'Método no permitido');
  if (!rateLimit(req)) return fail(res, 429, 'Se alcanzó el límite temporal de solicitudes. El original sigue disponible.', { code: 'LOCAL_RATE_LIMIT', retryAfterSeconds: 60 });

  const { texts, sourceLanguage, targetLanguage = 'es' } = req.body || {};
  if (!Array.isArray(texts) || texts.length < 1 || texts.length > 2 || texts.some(text => typeof text !== 'string' || text.length > MAX_TEXT_LENGTH) || texts.reduce((sum, text) => sum + text.length, 0) > MAX_TOTAL_LENGTH) {
    return fail(res, 400, 'Se requieren uno o dos textos válidos, con un máximo total de 16.000 caracteres.');
  }
  if (targetLanguage !== 'es') return fail(res, 400, 'Por ahora el destino admitido es español.');
  if (!sourceLanguage || typeof sourceLanguage !== 'string' || sourceLanguage.length > 12) return fail(res, 400, 'Falta el idioma de origen.');
  const source = normalizeLanguage(sourceLanguage);
  if (source === 'es') return res.status(200).json({ translations: texts, engine: 'original', cached: false });
  const cacheKey = `${source}|${texts.join('\u241f')}`;
  if (memoryCache.has(cacheKey)) return res.status(200).json({ ...memoryCache.get(cacheKey), cached: true });

  const failures = [];
  try {
    const translations = await Promise.all(texts.map(text => myMemoryTranslate(text, source)));
    const result = { translations, engine: 'MyMemory (gratuito)', cached: false, fallback: false };
    cacheSet(cacheKey, result);
    return res.status(200).json(result);
  } catch (error) {
    failures.push({ engine: 'MyMemory', reason: error?.name === 'AbortError' ? 'timeout' : error?.message || 'fallo' });
    console.warn('[PANORAMA translate] MyMemory:', failures.at(-1).reason);
  }

  try {
    const translations = await Promise.all(texts.map(text => apertiumTranslate(text, source)));
    const result = { translations, engine: 'Apertium (gratuito)', cached: false, fallback: true };
    cacheSet(cacheKey, result);
    return res.status(200).json(result);
  } catch (error) {
    failures.push({ engine: 'Apertium', reason: error?.name === 'AbortError' ? 'timeout' : error?.message || 'fallo' });
    console.warn('[PANORAMA translate] Apertium:', failures.at(-1).reason);
  }
  return fail(res, 503, 'Los servicios gratuitos de traducción no están disponibles para este idioma en este momento. Se conserva el artículo original.', { code: 'TRANSLATION_UNAVAILABLE', retryAfterSeconds: 900, failures });
}
