// Cuánto aporta cada medio al conjunto de datos verificados. Es un cálculo, no una opinión del modelo.
export function coverageStats(claims, count) {
  const sets = claims.map(c => Object.keys(c.support).map(Number));
  const kind = have => (have.length === count ? 'todos' : have.length === 1 ? 'exclusivo' : have.length * 2 > count ? 'mayoria' : 'minoria');
  const media = Array.from({ length: count }, (_, n) => {
    const reported = sets.filter(h => h.includes(n)).length;
    return { reported, exclusive: sets.filter(h => h.length === 1 && h[0] === n).length,
      missed: sets.filter(h => !h.includes(n) && h.length * 2 > count).length, share: claims.length ? reported / claims.length : 0 };
  });
  const kinds = sets.map(kind);
  return { media, kinds, common: kinds.filter(k => k === 'todos').length, exclusive: kinds.filter(k => k === 'exclusivo').length };
}
