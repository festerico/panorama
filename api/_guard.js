// Protección de las funciones públicas: límites por visitante, tope diario global de Groq y rechazo de pedidos desde otros sitios.
// Con almacenamiento conectado los contadores se comparten entre instancias; sin él, cada instancia lleva los suyos
// (más débil, pero frena ráfagas). Es una barrera contra el abuso casual, no un control de acceso.
import { redis, storageConfigured } from './_shared.js';

const memory = new Map();

async function bump(key, ttlSeconds, by = 1) {
  if (storageConfigured()) {
    try {
      const n = Number(await redis('INCRBY', key, by));
      if (n === by) await redis('EXPIRE', key, ttlSeconds); // el vencimiento se fija en el primer uso
      if (Number.isFinite(n)) return n;
    } catch { /* cae al contador local */ }
  }
  const now = Date.now(), cur = memory.get(key);
  if (!cur || cur.exp < now) { memory.set(key, { n: by, exp: now + ttlSeconds * 1000 }); return by; }
  cur.n += by;
  return cur.n;
}

const clientOf = req => String(req.headers?.['x-forwarded-for'] || req.socket?.remoteAddress || 'anonimo').split(',')[0].trim();
const reject = (res, status, error, retry) => { if (retry) res.setHeader?.('Retry-After', String(retry)); res.status(status).json({ error }); return false; };

// Los navegadores indican si el pedido viene de la propia página. Si viene de otro sitio, se rechaza.
export function sameSiteOnly(req, res) {
  const site = req.headers?.['sec-fetch-site'];
  if (site && site !== 'same-origin' && site !== 'none') { res.status(403).end?.(); res.json?.({ error: 'Origen no permitido.' }); return false; }
  return true;
}

export async function allow(req, res, { name, perMinute, perDay }, now = Date.now()) {
  const site = req.headers?.['sec-fetch-site'];
  if (site && site !== 'same-origin' && site !== 'none') return reject(res, 403, 'Origen no permitido.');
  const ip = clientOf(req), minute = Math.floor(now / 60000), day = new Date(now).toISOString().slice(0, 10);
  if ((await bump(`panorama:rl:${name}:${ip}:${minute}`, 90)) > perMinute) return reject(res, 429, 'Demasiados pedidos seguidos. Esperá un minuto y probá de nuevo.', 60);
  if (perDay && (await bump(`panorama:rd:${name}:${ip}:${day}`, 90000)) > perDay) return reject(res, 429, 'Llegaste al límite diario de esta función. Volvé a intentar mañana.', 3600);
  return true;
}

// Tope diario global de consultas a Groq, para que una ráfaga no agote la cuota ni genere costos.
export async function groqBudget(units = 1, now = Date.now()) {
  const limit = Number(process.env.GROQ_DAILY_LIMIT || 1500);
  const day = new Date(now).toISOString().slice(0, 10);
  if ((await bump(`panorama:groq:${day}`, 90000, units)) > limit) {
    throw Object.assign(new Error('Se alcanzó el tope diario de consultas a Groq. Volvé a intentar mañana.'), { status: 429 });
  }
}
