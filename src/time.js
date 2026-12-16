// Antigüedad legible de las notas.
export function timeAgo(value, now = Date.now()) {
  const t = typeof value === 'number' ? value : Date.parse(value);
  if (!t) return '';
  const min = Math.round((now - t) / 60000);
  if (min < 1) return 'ahora';
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.floor(h / 24);
  if (d === 1) return 'ayer';
  if (d < 30) return `hace ${d} días`;
  return new Date(t).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' });
}

export const fullDate = value => { const t = Date.parse(value); return t ? new Date(t).toLocaleString('es-AR', { dateStyle: 'full', timeStyle: 'short' }) : ''; };

// Primera y última nota de un hecho, y si el conjunto ya es viejo.
export function timeSpan(articles, now = Date.now()) {
  const ts = articles.map(a => Date.parse(a.pubDate)).filter(Boolean);
  if (!ts.length) return null;
  const latest = Math.max(...ts), earliest = Math.min(...ts);
  return { latest, earliest, last: timeAgo(latest, now), first: timeAgo(earliest, now), spread: latest - earliest, stale: now - latest > 48 * 36e5 };
}
