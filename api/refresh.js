// Reúne las noticias, las agrupa con Groq y guarda el resultado. Lo dispara la app cuando lo guardado está viejo.
import newsHandler from './news.js';
import { allow } from './_guard.js';
import { pickModel, askJson, GROUP_SYSTEM, groupUser, eventItems, resolveGroups, connectedBatches, neutralizeTitles, mergeRecent, groupInTurns, mergeGroups, fixTitle, groupBriefs, redis, storageConfigured } from './_shared.js';

const MIN_MS = 20 * 60 * 1000;
const fields = ({ title, summary, link, source, country, language, pubDate, topics, topic, entities }) => ({ title, summary: String(summary || '').slice(0, 400), link, source, country, language, pubDate, topics, topic, entities: (entities || []).map(e => ({ name: e.name })) });

async function fetchArticles() {
  let data;
  const fake = { setHeader() {}, status() { return this; }, json(d) { data = d; return this; } };
  await newsHandler({ method: 'GET' }, fake);
  const seen = new Set();
  return (data?.articles || []).filter(a => a.link && !seen.has(a.link) && seen.add(a.link));
}

export default async function handler(req, res) {
  const t0 = Date.now(); // la función dispone de 60 s en total: noticias, memoria, agrupación y resúmenes
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido.' });
  if (!(await allow(req, res, { name: 'refresh', perMinute: 3, perDay: 60 }))) return;
  const key = process.env.GROQ_API_KEY;
  if (!key || !storageConfigured()) return res.status(503).json({ error: 'Falta GROQ_API_KEY o el almacenamiento.' });
  try {
    const current = JSON.parse((await redis('GET', 'panorama:grupos')) || 'null');
    // Una actualización pedida a mano acepta datos de hace más de 2 minutos; la automática, de más de 20.
    const minMs = req.body?.force === true ? 2 * 60 * 1000 : MIN_MS;
    if (current && Date.now() - current.at < minMs) return res.status(200).json({ skipped: true, at: current.at });
    // Candado para que dos dispositivos no consuman Groq a la vez.
    if (!(await redis('SET', 'panorama:candado', '1', 'NX', 'EX', '120'))) return res.status(200).json({ skipped: true, busy: true });
    const fresh = await fetchArticles();
    // Se agrupa sobre las notas de las últimas 72 horas, no solo sobre lo que trajo esta consulta.
    let articles = fresh;
    try { articles = await mergeRecent(fresh); } catch (error) { console.error('mergeRecent', error.message); }
    const model = await pickModel(key);
    const groups = [];
    // Las notas que ya están en un hecho no se vuelven a mandar: cada hecho entra como una sola línea.
    const previous = mergeGroups([], current?.groups);
    const grouped = new Set(previous.flatMap(g => g.articles.map(a => a.link)));
    // Tandas de 45 líneas, repartidas por tema; se corta si Groq rechaza una o si se acaba el tiempo de la función.
    const batches = connectedBatches([...articles.filter(a => !grouped.has(a.link)), ...eventItems(previous)], { size: 45, maxBatches: 5 });
    const { results, next } = await groupInTurns(batches, (current?.cursor || 0) % (batches.length || 1),
      list => askJson(model, key, GROUP_SYSTEM, groupUser(list), 2500), () => Date.now() - t0 < 38000);
    for (const { list, out } of results) groups.push(...resolveGroups(out, list, fields));
    await neutralizeTitles(groups.map(g => Object.assign(g, { headlines: g.articles.map(a => a.title) })), model, key);
    const merged = mergeGroups(groups, previous);
    // El resumen "en común / difieren" se rehace solo en los hechos nuevos o que sumaron notas.
    const sign = g => g.articles.map(a => a.link).sort().join('|');
    const before = new Set(previous.map(sign));
    if (Date.now() - t0 < 46000) await groupBriefs(merged.filter(g => !before.has(sign(g))), model, key);
    const found = merged.filter(g => new Set(g.articles.map(a => a.source)).size > 1)
      .sort((a, b) => b.articles.length - a.articles.length).slice(0, 40).map(({ headlines, ...g }) => ({ ...g, title: fixTitle(g.title, g.articles) }));
    const state = { at: Date.now(), model, cursor: next, groups: found };
    await redis('SET', 'panorama:grupos', JSON.stringify(state), 'EX', 172800);
    return res.status(200).json({ ok: true, groups: found.length });
  } catch (error) {
    console.error('refresh', error.message);
    return res.status(502).json({ error: error.message });
  }
}
