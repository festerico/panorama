// Azure Translator F0 primary; Google Cloud Translation Basic v2 fallback.
// Credentials stay server-side. Google is opt-in until a hard provider quota is configured.
const memoryCache = new Map();
const CACHE_LIMIT = 1200;
const MAX_TEXT_LENGTH = 12000;
const DEFAULT_TIMEOUT_MS = 10000;

function cacheSet(key, value) {
  memoryCache.set(key, value);
  if (memoryCache.size > CACHE_LIMIT) memoryCache.delete(memoryCache.keys().next().value);
}
function fail(res, status, error, extra = {}) { return res.status(status).json({ error, ...extra }); }
async function timedFetch(url, options, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try { return await fetch(url, { ...options, signal: controller.signal }); }
  finally { clearTimeout(timer); }
}
function langCode(language) { return String(language || '').toLowerCase().slice(0, 2); }

async function azureTranslate(texts, source) {
  const key = process.env.AZURE_TRANSLATOR_KEY;
  if (!key) throw new Error('Azure no configurado');
  const endpoint = process.env.AZURE_TRANSLATOR_ENDPOINT || 'https://api.cognitive.microsofttranslator.com';
  const url = new URL('/translate', endpoint);
  url.searchParams.set('api-version', '3.0'); url.searchParams.set('from', source); url.searchParams.set('to', 'es');
  const headers = { 'Content-Type': 'application/json; charset=UTF-8', 'Ocp-Apim-Subscription-Key': key };
  if (process.env.AZURE_TRANSLATOR_REGION) headers['Ocp-Apim-Subscription-Region'] = process.env.AZURE_TRANSLATOR_REGION;
  const response = await timedFetch(url, { method: 'POST', headers, body: JSON.stringify(texts.map(text => ({ text }))) }, Number(process.env.AZURE_TRANSLATOR_TIMEOUT_MS || DEFAULT_TIMEOUT_MS));
  if (!response.ok) { const error = new Error(`Azure respondió ${response.status}`); error.status = response.status; throw error; }
  const data = await response.json();
  const translations = Array.isArray(data) ? data.map(item => item?.translations?.[0]?.text) : [];
  if (translations.length !== texts.length || translations.some(value => typeof value !== 'string' || !value.trim())) throw new Error('Azure devolvió una respuesta incompleta');
  return translations;
}

async function googleTranslate(texts, source) {
  const key = process.env.GOOGLE_TRANSLATE_API_KEY;
  if (!key) throw new Error('Google no configurado');
  const url = new URL('https://translation.googleapis.com/language/translate/v2'); url.searchParams.set('key', key);
  const response = await timedFetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8' }, body: JSON.stringify({ q: texts, source, target: 'es', format: 'text' }) }, Number(process.env.GOOGLE_TRANSLATOR_TIMEOUT_MS || DEFAULT_TIMEOUT_MS));
  if (!response.ok) { const error = new Error(`Google respondió ${response.status}`); error.status = response.status; throw error; }
  const data = await response.json();
  const translations = data?.data?.translations?.map(item => item?.translatedText);
  if (!Array.isArray(translations) || translations.length !== texts.length || translations.some(value => typeof value !== 'string' || !value.trim())) throw new Error('Google devolvió una respuesta incompleta');
  return translations;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') return res.status(200).json({
    status: 'ok',
    providers: {
      azure: { configured: Boolean(process.env.AZURE_TRANSLATOR_KEY), role: 'primary' },
      google: { configured: Boolean(process.env.GOOGLE_TRANSLATE_API_KEY) && process.env.GOOGLE_TRANSLATE_ENABLED === 'true', enabled: process.env.GOOGLE_TRANSLATE_ENABLED === 'true', role: 'fallback' }
    },
    note: 'La configuración no garantiza disponibilidad ni cuota.'
  });
  if (req.method !== 'POST') return fail(res, 405, 'Método no permitido');
  const { texts, sourceLanguage, targetLanguage = 'es' } = req.body || {};
  if (!Array.isArray(texts) || texts.length < 1 || texts.length > 2 || texts.some(text => typeof text !== 'string' || text.length > MAX_TEXT_LENGTH)) return fail(res, 400, 'Se requieren uno o dos textos válidos de hasta 12.000 caracteres.');
  if (targetLanguage !== 'es') return fail(res, 400, 'Por ahora el destino admitido es español.');
  if (!sourceLanguage || typeof sourceLanguage !== 'string' || sourceLanguage.length > 12) return fail(res, 400, 'Falta el idioma de origen.');
  const source = langCode(sourceLanguage);
  if (source === 'es') return res.status(200).json({ translations: texts, engine: 'original', cached: false });
  const cacheKey = `${source}|${texts.join('\u241f')}`;
  if (memoryCache.has(cacheKey)) return res.status(200).json({ ...memoryCache.get(cacheKey), cached: true });
  const failures = [];

  if (process.env.AZURE_TRANSLATOR_KEY) {
    try {
      const translations = await azureTranslate(texts, source);
      const result = { translations, engine: 'Azure Translator', cached: false, fallback: false };
      cacheSet(cacheKey, result); return res.status(200).json(result);
    } catch (error) {
      failures.push({ engine: 'Azure Translator', reason: error?.name === 'AbortError' ? 'timeout' : error?.message || 'fallo' });
      console.warn('[PANORAMA translate] Azure:', failures.at(-1).reason);
      // A 429 can mean quota exhaustion. Do not consume Google quota in that case.
      if (error?.status === 429) return fail(res, 503, 'Azure alcanzó su cuota o límite temporal. Se conserva el original.', { code: 'PROVIDER_LIMIT', retryAfterSeconds: 900, failures });
    }
  } else failures.push({ engine: 'Azure Translator', reason: 'no configurado' });

  // Explicit opt-in only. Configure a provider-side quota before enabling to avoid paid overage.
  if (process.env.GOOGLE_TRANSLATE_ENABLED === 'true' && process.env.GOOGLE_TRANSLATE_API_KEY) {
    try {
      const translations = await googleTranslate(texts, source);
      const result = { translations, engine: 'Google Cloud Translation', cached: false, fallback: true };
      cacheSet(cacheKey, result); return res.status(200).json(result);
    } catch (error) {
      failures.push({ engine: 'Google Cloud Translation', reason: error?.name === 'AbortError' ? 'timeout' : error?.message || 'fallo' });
      console.warn('[PANORAMA translate] Google:', failures.at(-1).reason);
      if (error?.status === 429) return fail(res, 503, 'Google alcanzó su cuota o límite temporal. Se conserva el original.', { code: 'PROVIDER_LIMIT', retryAfterSeconds: 1800, failures });
    }
  } else failures.push({ engine: 'Google Cloud Translation', reason: process.env.GOOGLE_TRANSLATE_ENABLED === 'true' ? 'no configurado' : 'respaldo deshabilitado hasta configurar un límite de gasto seguro' });
  return fail(res, 503, 'La traducción no está disponible temporalmente. El artículo original sigue disponible.', { code: 'TRANSLATION_UNAVAILABLE', retryAfterSeconds: 900, failures });
}
