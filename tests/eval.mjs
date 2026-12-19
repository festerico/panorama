// Evaluación contra Groq real: node tests/eval.mjs   (requiere GROQ_API_KEY; consume pocas llamadas)
// Mide: agrupación (precisión/recall), datos encontrados, ausencias falsas y citas inexistentes.
import { articles, expectedGroups, facts } from './cases.mjs';
import { pickModel, askJson, GROUP_SYSTEM, groupUser, readGroups, isLoaded } from '../api/_shared.js';
import handler from '../api/analyze.js';

export function scoreGroups(found, expected) {
  const pairs = sets => new Set(sets.flatMap(s => s.flatMap((a, i) => s.slice(i + 1).map(b => `${Math.min(a, b)}-${Math.max(a, b)}`))));
  const f = pairs(found), e = pairs(expected);
  const hit = [...f].filter(x => e.has(x)).length;
  return { precision: f.size ? hit / f.size : 1, recall: e.size ? hit / e.size : 1 };
}

// Cuántas notas que deberían compararse quedaron en algún grupo, y cuántas uniones erróneas hubo
// (pares de notas agrupadas que en realidad son hechos distintos, o notas sueltas metidas en un grupo).
export function scoreCoverage(found, expected) {
  const inFound = new Set(found.flat()), shouldGroup = new Set(expected.flat());
  const pairs = sets => new Set(sets.flatMap(s => s.flatMap((a, i) => s.slice(i + 1).map(b => `${Math.min(a, b)}-${Math.max(a, b)}`))));
  const good = pairs(expected);
  return { comparadas: shouldGroup.size ? [...shouldGroup].filter(i => inFound.has(i)).length / shouldGroup.size : 1,
    unionesErroneas: [...pairs(found)].filter(p => !good.has(p)).length, sueltasUnidas: [...inFound].filter(i => !shouldGroup.has(i)).length };
}

export function scoreFacts(claimsByGroup) {
  let found = 0, falseAbsence = 0, total = 0;
  for (const f of facts) {
    total++;
    const claims = claimsByGroup[f.grupo] || [];
    const match = claims.find(c => f.palabras.some(w => c.claim.toLowerCase().includes(w.toLowerCase())));
    if (!match) continue;
    found++;
    const support = Object.keys(match.support).map(Number).sort();
    if (f.todos.some(i => !support.includes(i))) falseAbsence++; // dice que un medio no lo informa, y sí lo informa
  }
  return { datosEncontrados: found / total, ausenciasFalsas: falseAbsence / Math.max(found, 1) };
}

if (process.argv[1].endsWith('eval.mjs')) {
  const key = process.env.GROQ_API_KEY;
  if (!key) { console.log('Falta GROQ_API_KEY.'); process.exit(1); }
  const model = await pickModel(key);
  const read = readGroups(await askJson(model, key, GROUP_SYSTEM, groupUser(articles)), articles);
  const groups = read.map(g => g.ids);
  console.log('Modelo:', model, '\nAgrupación', scoreGroups(groups, expectedGroups), '\nCobertura', scoreCoverage(groups, expectedGroups));
  console.log('Titulares con palabras valorativas (antes de la corrección automática):', read.filter(g => isLoaded(g.title)).length, 'de', read.length);
  const claimsByGroup = {};
  for (const g of new Set(articles.map(a => a.grupo))) {
    const idx = articles.map((a, i) => a.grupo === g ? i : -1).filter(i => i >= 0);
    if (idx.length < 2 || g === 'suelto') continue;
    let out; await handler({ method: 'POST', body: { mode: 'frame', items: idx.map(i => articles[i]).map(({ title, summary }) => ({ title, summary })) } }, { status() { return this; }, json(d) { out = d; } });
    claimsByGroup[g] = out.claims || [];
  }
  console.log('Comparación', scoreFacts(claimsByGroup));
}
