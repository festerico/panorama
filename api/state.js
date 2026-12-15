// Entrega la última agrupación guardada, para abrir la app al instante desde cualquier dispositivo.
import { redis, storageConfigured } from './_shared.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!storageConfigured()) return res.status(200).json({ unavailable: true });
  try {
    const raw = await redis('GET', 'panorama:grupos');
    return res.status(200).json(raw ? JSON.parse(raw) : { empty: true });
  } catch (error) {
    console.error('state', error.message);
    return res.status(200).json({ unavailable: true });
  }
}
