// Búsqueda por tema o palabra, con términos equivalentes en varios idiomas, y favoritos guardados en el navegador.
export const norm = v => String(v || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const escape = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');

// Coincide por palabra completa (con plural simple): "ai" no encuentra "said", y "aranceles" sí encuentra "arancel".
export function makeMatcher(terms) {
  const patterns = terms.map(t => norm(t).trim()).filter(t => t.length >= 2)
    .map(t => new RegExp(`(^|[^a-z0-9])${escape(t)}(s|es)?([^a-z0-9]|$)`));
  return text => { const n = norm(text); return patterns.some(p => p.test(n)); };
}

export const articleText = a => `${a.title} ${String(a.summary || '').slice(0, 300)}`;
export const matchArticles = (articles, terms) => { const m = makeMatcher(terms); return articles.filter(a => m(articleText(a))); };
export const matchGroup = (group, terms) => { const m = makeMatcher(terms); return m(group.title) || group.articles.some(a => m(articleText(a))); };

const KEY = 'panorama:palabras';
export function loadKeywords() {
  try { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) ? v.filter(k => k && k.label && Array.isArray(k.terms)) : []; } catch { return []; }
}
export function saveKeywords(list) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* sin almacenamiento */ } }

export async function expandTerm(label) {
  const key = 'panorama:exp:' + norm(label);
  try { const hit = JSON.parse(localStorage.getItem(key)); if (hit?.terms?.length) return hit.terms; } catch {}
  try {
    const r = await fetch('/api/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'expand', term: label }) });
    const data = await r.json();
    if (r.ok && data.terms?.length) { try { localStorage.setItem(key, JSON.stringify({ terms: data.terms })); } catch {} return data.terms; }
  } catch { /* se busca solo la palabra tal cual */ }
  return [label];
}
