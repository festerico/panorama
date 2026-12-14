import { createHash } from 'node:crypto';
// PANORAMA translation gateway: self-hosted Argos first, M2M100 fallback.
// The model services are deliberately outside Vercel serverless functions.
const memoryCache = new Map();
const CACHE_LIMIT = 1200;
const MAX_TEXT_LENGTH = 12000;

function cacheSet(key, value) {
  memoryCache.set(key, value);
  if (memoryCache.size > CACHE_LIMIT) memoryCache.delete(memoryCache.keys().next().value);
}


async function persistentCacheRequest(path, options = {}) {
  const baseUrl = process.env.TRANSLATION_CACHE_URL;
  if (!baseUrl) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Number(process.env.TRANSLATION_CACHE_TIMEOUT_MS || 1800));
  try {
    const response = await fetch(`${baseUrl.replace(/\/$/, '')}${path}`, {
      ...options, signal: controller.signal,
      headers: { 'Content-Type': 'application/json', ...(process.env.PANORAMA_TRANSLATION_TOKEN ? { Authorization: `Bearer ${process.env.PANORAMA_TRANSLATION_TOKEN}` } : {}), ...(options.headers || {}) }
    });
    if (!response.ok) return null;
    return await response.json();
  } catch { return null; }
  finally { clearTimeout(timer); }
}

async function callEngine(baseUrl, payload, timeoutMs, engine) {
  if (!baseUrl) throw new Error(`${engine} no configurado`);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${baseUrl.replace(/\/$/, '')}/translate`, {
      method: 'POST',
      body: JSON.stringify(payload), signal: controller.signal, headers: { 'Content-Type': 'application/json', ...(process.env.PANORAMA_TRANSLATION_TOKEN ? { Authorization: `Bearer ${process.env.PANORAMA_TRANSLATION_TOKEN}` } : {}) }
    });
    if (!response.ok) throw new Error(`${engine} respondió ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data.translations) || data.translations.length !== payload.texts.length || data.translations.some(x => typeof x !== 'string' || !x.trim())) {
      throw new Error(`${engine} devolvió una respuesta incompleta`);
    }
    return data.translations;
  } finally { clearTimeout(timer); }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });
  const { texts, sourceLanguage, targetLanguage = 'es' } = req.body || {};
  if (!Array.isArray(texts) || texts.length < 1 || texts.length > 2 || texts.some(text => typeof text !== 'string' || text.length > MAX_TEXT_LENGTH)) {
    return res.status(400).json({ error: 'Se requieren uno o dos textos válidos de hasta 12.000 caracteres.' });
  }
  if (targetLanguage !== 'es') return res.status(400).json({ error: 'Por ahora el destino admitido es español.' });
  if (!sourceLanguage || typeof sourceLanguage !== 'string' || sourceLanguage.length > 12) return res.status(400).json({ error: 'Falta el idioma de origen.' });
  if (sourceLanguage.toLowerCase().startsWith('es')) return res.status(200).json({ translations: texts, engine: 'original', cached: false });

  const key = `${sourceLanguage.toLowerCase()}|${texts.join('\u241f')}`;
  if (memoryCache.has(key)) return res.status(200).json({ ...memoryCache.get(key), cached: true });
  const persistentKey = createHash('sha256').update(JSON.stringify({ source: sourceLanguage.toLowerCase().slice(0, 2), target: 'es', texts })).digest('hex');
  const persisted = await persistentCacheRequest(`/cache/${persistentKey}`);
  if (persisted?.value?.translations?.length === texts.length) {
    cacheSet(key, persisted.value);
    return res.status(200).json({ ...persisted.value, cached: true, cache: 'persistent' });
  }

  const payload = { texts, source_language: sourceLanguage.toLowerCase().slice(0, 2), target_language: 'es' };
  const attempts = [
    { name: 'Argos Translate', url: process.env.ARGOS_TRANSLATE_URL, timeout: Number(process.env.ARGOS_TRANSLATE_TIMEOUT_MS || 10000) },
    { name: 'M2M100', url: process.env.M2M100_TRANSLATE_URL, timeout: Number(process.env.M2M100_TRANSLATE_TIMEOUT_MS || 18000) }
  ];
  const failures = [];
  for (const engine of attempts) {
    try {
      const translations = await callEngine(engine.url, payload, engine.timeout, engine.name);
      const result = { translations, engine: engine.name, cached: false, fallback: failures.length > 0 };
      cacheSet(key, result);
      await persistentCacheRequest('/cache', { method: 'POST', body: JSON.stringify({ key: persistentKey, value: result }) });
      return res.status(200).json(result);
    } catch (error) {
      failures.push({ engine: engine.name, reason: error?.name === 'AbortError' ? 'timeout' : (error?.message || 'fallo') });
      console.warn(`[PANORAMA translate] ${engine.name}: ${failures.at(-1).reason}`);
    }
  }
  return res.status(503).json({ error: 'Los dos motores de traducción están temporalmente fuera de servicio.', failures });
}
