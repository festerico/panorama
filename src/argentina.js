import { makeMatcher } from './keywords.js';
import { profileFor } from './mediaProfiles.js';

// La pestaña "Argentina" filtra por de qué trata la noticia, no por el país del medio que la publica.
// Lista de apoyo: nombres que casi siempre indican un hecho argentino. Es una aproximación y hay que mantenerla.
const TERMS = ['argentina', 'argentino', 'argentine', 'milei', 'buenos aires', 'casa rosada', 'kicillof', 'kirchner', 'bullrich', 'luis caputo', 'sturzenegger', 'bcra', 'indec', 'malvinas', 'falklands', 'falkland'];
const mentions = makeMatcher(TERMS);
const textOf = a => `${a.title} ${String(a.summary || '').slice(0, 300)}`;
const fromArgentinaOutlet = a => (a.country || profileFor(a.source).country) === 'Argentina';

export function aboutArgentina(article) {
  if (mentions(textOf(article))) return true;
  if (!Array.isArray(article.entities)) return false; // sin entidades detectadas no se puede inferir nada más
  const names = article.entities.map(e => e.name);
  if (names.includes('Argentina')) return true;
  // Un medio argentino que no nombra ningún otro país ni organismo suele estar contando algo local ("el Gobierno anunció...").
  return fromArgentinaOutlet(article) && names.length === 0;
}

export function groupAboutArgentina(group) {
  if (mentions(group.title)) return true;
  const hits = group.articles.filter(aboutArgentina).length;
  return hits * 2 >= group.articles.length;
}
