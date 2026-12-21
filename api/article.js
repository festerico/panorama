// Texto de una nota para la lectura rápida. El contenido pertenece al medio; solo se muestra, no se guarda.
import { fetchArticleText } from './_shared.js';
import { allow } from './_guard.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Método no permitido.' });
  if (!(await allow(req, res, { name: 'article', perMinute: 40, perDay: 1000 }))) return;
  const url = String(req.query?.url || '');
  let parsed;
  try { parsed = new URL(url); } catch { return res.status(400).json({ error: 'Dirección inválida.' }); }
  if (parsed.protocol !== 'https:') return res.status(400).json({ error: 'Solo se leen direcciones https.' });
  const text = await fetchArticleText(url);
  res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');
  const paragraphs = text.split('\n').map(p => p.trim().slice(0, 1500)).filter(Boolean).slice(0, 40);
  // Menos de ~300 caracteres suele ser un muro de pago, un bloqueo o una página sin texto.
  return res.status(200).json({ ok: paragraphs.join(' ').length > 300, paragraphs });
}
