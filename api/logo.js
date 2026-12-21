// Ícono de un medio. Solo atiende los sitios de la lista de medios (no es un proxy abierto) y se guarda un mes en la red de entrega,
// así el navegador del lector solo habla con esta app y no con servicios de terceros.
import { mediaProfiles } from '../src/mediaProfiles.js';
import { sameSiteOnly } from './_guard.js';

const allowed = new Set(Object.values(mediaProfiles).map(p => p.site).filter(Boolean));

export default async function handler(req, res) {
  if (!sameSiteOnly(req, res)) return;
  const domain = String(req.query?.domain || '').toLowerCase();
  if (!allowed.has(domain)) return res.status(404).end();
  try {
    const r = await fetch(`https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`, { signal: AbortSignal.timeout(6000) });
    if (!r.ok) return res.status(404).end();
    const bytes = Buffer.from(await r.arrayBuffer());
    if (bytes.length < 50) return res.status(404).end();
    res.setHeader('Content-Type', r.headers.get('content-type') || 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=604800, s-maxage=2592000, stale-while-revalidate=7776000');
    return res.status(200).send(bytes);
  } catch { return res.status(404).end(); }
}
