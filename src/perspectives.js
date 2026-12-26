// Lógica de "panorama por posición": qué lado cubrió un hecho, qué destaca cada uno y qué quedaría fuera de la burbuja del lector.
// Todo se calcula con código a partir de los datos con cita; el modelo no interviene.
import { profileFor } from './mediaProfiles.js';

export const SIDES = [
  { id: 'left', label: 'Izquierda y centroizquierda', phrase: 'la izquierda o el centroizquierda' },
  { id: 'center', label: 'Centro', phrase: 'el centro' },
  { id: 'right', label: 'Derecha y centroderecha', phrase: 'la derecha o la centroderecha' }
];
export const sidePhrase = id => SIDES.find(s => s.id === id)?.phrase || '';

// Solo los medios con orientación asignada cuentan para un lado. "Público" y "sin clasificar" quedan afuera a propósito.
export const sideOf = source => { const s = profileFor(source).spectrum; return s === 'left' || s === 'center' || s === 'right' ? s : null; };
const nameOf = source => profileFor(source).name;

export function sidesPresent(articles) {
  return new Set(articles.map(a => sideOf(a.source)).filter(Boolean));
}

// Punto ciego: al menos dos medios clasificados y todos del mismo lado.
export function blindSpot(articles) {
  const classified = new Set(articles.filter(a => sideOf(a.source)).map(a => nameOf(a.source)));
  const sides = sidesPresent(articles);
  return classified.size >= 2 && sides.size === 1 ? { only: [...sides][0] } : null;
}

// Lo que el lector se pierde según los medios que dice leer. `mine` son nombres de medios.
export function bubbleNote(articles, mine) {
  if (!mine?.length) return null;
  const here = new Set(articles.map(a => nameOf(a.source)));
  const mineHere = mine.filter(n => here.has(n));
  if (!mineHere.length) return { kind: 'absent' };
  const mySides = new Set(mineHere.map(sideOf).filter(Boolean));
  const present = sidesPresent(articles);
  const others = SIDES.map(s => s.id).filter(id => present.has(id) && !mySides.has(id)); // siempre en el orden izquierda, centro, derecha
  return mySides.size === 1 && others.length ? { kind: 'oneSide', mine: [...mySides][0], others } : null;
}

const supporters = claim => Object.keys(claim.support).map(Number);

// Datos que reconocen medios de al menos dos lados distintos: lo más cercano a un piso común de hechos.
export function sharedAcrossSides(list, claims) {
  return claims.filter(c => new Set(supporters(c).map(n => sideOf(list[n].source)).filter(Boolean)).size >= 2);
}

// Para cada lado: sus medios, lo que solo informa ese lado y lo que no menciona aunque lo informe buena parte de los demás.
export function panorama(list, claims) {
  const side = list.map(a => sideOf(a.source));
  return SIDES.map(({ id, label }) => {
    const inside = list.map((_, n) => n).filter(n => side[n] === id);
    const outside = list.map((_, n) => n).filter(n => side[n] && side[n] !== id);
    const comparable = inside.length > 0 && outside.length > 0;
    const only = comparable ? claims.filter(c => { const s = supporters(c); return s.length && s.every(n => inside.includes(n)); }) : [];
    const missing = comparable ? claims.filter(c => {
      const s = supporters(c), fromOthers = s.filter(n => outside.includes(n)).length;
      return !s.some(n => inside.includes(n)) && fromOthers >= 1 && fromOthers * 2 >= outside.length;
    }) : [];
    return { id, label, outlets: inside, only, missing };
  });
}

export const outletCount = group => new Set(group.articles.map(a => profileFor(a.source).name)).size;

// Composición de los medios que el lector dice leer. Describe de dónde viene lo que lee; no mide qué tan informado está.
export function dietOf(mine) {
  const counts = { left: 0, center: 0, right: 0, other: 0 };
  for (const name of mine) counts[sideOf(name) || 'other']++;
  return { counts, total: mine.length, missing: SIDES.map(s => s.id).filter(id => counts[id] === 0) };
}

// Balance de los hechos bien cubiertos (por lo menos `minOutlets` medios): cuáles no cubrieron los medios del lector,
// cuáles ve desde un solo lado y en cuáles ya tiene más de una posición.
export function bubbleReport(groups, mine, minOutlets = 3) {
  const eligible = groups.filter(g => outletCount(g) >= minOutlets);
  const absent = [], oneSide = [], balanced = [];
  for (const group of eligible) {
    const note = mine?.length ? bubbleNote(group.articles, mine) : null;
    if (note?.kind === 'absent') absent.push(group);
    else if (note?.kind === 'oneSide') oneSide.push({ group, ...note });
    else balanced.push(group);
  }
  return { total: eligible.length, absent, oneSide, balanced };
}

// Notas del hecho que vienen de los lados indicados: el camino concreto para "leer el otro lado".
export const articlesFromSides = (group, sides) => group.articles.filter(a => sides.includes(sideOf(a.source)));

// Datos que ninguno de los medios del lector menciona aunque lo informen otros, y los que solo informan ellos.
export function mineContrast(list, claims, mine) {
  const names = list.map(a => profileFor(a.source).name);
  const mineIdx = list.map((_, n) => n).filter(n => mine.includes(names[n]));
  const others = list.length - mineIdx.length;
  if (!mineIdx.length) return { covered: false, theyMiss: [], onlyMine: [], mineIdx };
  const sup = c => Object.keys(c.support).map(Number);
  return { covered: true, mineIdx,
    theyMiss: claims.filter(c => sup(c).length && !sup(c).some(n => mineIdx.includes(n))),
    onlyMine: others ? claims.filter(c => sup(c).length && sup(c).every(n => mineIdx.includes(n))) : [] };
}

const firstPerOutlet = articles => { const seen = new Set(); return articles.filter(a => { const n = profileFor(a.source).name; return !seen.has(n) && seen.add(n); }); };

// Cómo titula el mismo hecho cada posición: los titulares reales de los medios del lector y, por cada posición, los de otros medios.
export function contrastFor(group, mine = []) {
  const isMine = a => mine.includes(profileFor(a.source).name);
  return {
    mine: firstPerOutlet(group.articles.filter(isMine)).slice(0, 2),
    sides: SIDES.map(s => ({ id: s.id, label: s.label, articles: firstPerOutlet(group.articles.filter(a => sideOf(a.source) === s.id && !isMine(a))).slice(0, 2) })).filter(s => s.articles.length)
  };
}

// Hechos que solo cubren medios de las mismas posiciones que los medios del lector: lo que "el otro lado" no contó.
// Es la contracara de los puntos ciegos del lector, para que la herramienta no señale solo a un lado.
export function theirGaps(groups, mine, minOutlets = 3) {
  const mySides = new Set(mine.map(sideOf).filter(Boolean));
  if (!mySides.size) return [];
  return groups.filter(g => outletCount(g) >= minOutlets).filter(g => { const b = blindSpot(g.articles); return b && mySides.has(b.only); });
}

// Notas recientes de medios de las posiciones que los medios del lector no incluyen. No depende de que la app haya agrupado
// ningún hecho: es la forma de que la sección tenga siempre algo para leer.
export function otherSidesFeed(articles, mine = [], perSide = 4) {
  const mySides = new Set(mine.map(sideOf).filter(Boolean));
  const mineNames = new Set(mine);
  const recent = [...articles].sort((a, b) => (Date.parse(b.pubDate) || 0) - (Date.parse(a.pubDate) || 0));
  return SIDES.filter(s => !mySides.has(s.id)).map(s => {
    const seen = new Set();
    const items = recent.filter(a => { const n = profileFor(a.source).name; return sideOf(a.source) === s.id && !mineNames.has(n) && !seen.has(n) && seen.add(n); }).slice(0, perSide);
    return { id: s.id, label: s.label, articles: items };
  }).filter(s => s.articles.length);
}

// Elige qué medios entran en la comparación: se toma uno de cada posición por turnos (y después público o sin
// clasificar), para que el cupo no lo llene un solo lado. Dentro de cada posición se respeta el orden recibido.
export function balancedOutlets(articles, max = 8) {
  const queues = ['left', 'center', 'right', null].map(side => articles.filter(a => sideOf(a.source) === side));
  const out = [];
  for (let i = 0; out.length < max && queues.some(q => q[i]); i++) for (const q of queues) if (q[i] && out.length < max) out.push(q[i]);
  return articles.filter(a => out.includes(a)); // el orden original no cambia
}
