import { timeAgo } from './time.js';

export const STALE_MIN = 30; // después de esto, la franja avisa que las noticias están viejas

// Texto de estado: qué pasó con la última actualización.
export function refreshStatus({ loading, error, updatedAt, result, now = Date.now() }) {
  const ago = updatedAt ? Date.now() - new Date(updatedAt).getTime() : null;
  const stale = ago !== null && ago > STALE_MIN * 60000;
  if (loading) return { text: 'Buscando noticias nuevas…', tone: 'busy', stale: false };
  if (error) return { text: 'No se pudo actualizar. Revisá la conexión e intentá de nuevo.', tone: 'error', stale: true };
  const base = updatedAt ? `Actualizado ${timeAgo(new Date(updatedAt).getTime(), now)}` : 'Todavía sin actualizar';
  const extra = result?.added > 0 ? ` · ${result.added} ${result.added === 1 ? 'nota nueva' : 'notas nuevas'}`
    : result && result.added === 0 ? ' · sin notas nuevas' : '';
  return { text: base + extra, tone: stale ? 'stale' : 'ok', stale };
}
