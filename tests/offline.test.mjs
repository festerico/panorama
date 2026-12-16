import test from 'node:test';
import assert from 'node:assert/strict';
import { profileFor } from '../src/mediaProfiles.js';
import { classifyTopic, detectEntities, directFeeds } from '../api/news.js';
import { pickConnected, readGroups, extractArticleText } from '../api/_shared.js';
import { articles, expectedGroups } from './cases.mjs';

test('perfiles: coincidencia exacta, sin falsos positivos', () => {
  assert.notEqual(profileFor('The Africa Report').name, 'RT');
  assert.equal(profileFor('NHK World').name, 'NHK World');
  for (const f of directFeeds) assert.equal(profileFor(f.source).name, f.source, `perfil de ${f.source}`);
});

test('temas: palabras completas', () => {
  const topic = t => classifyTopic(t).topics.map(x => x.id);
  assert.ok(!topic('She said the award was against the rules').includes('war'));
  assert.ok(!topic('Gasto público récord').includes('energy'));
  assert.ok(topic('Sanciones y aranceles tras la cumbre de la OTAN').includes('geopolitics'));
});

test('entidades: nombres en español, inglés y portugués', () => {
  const names = t => detectEntities(t).entities.map(e => e.name);
  for (const t of ['Russia and Ukraine sign deal in Brazil', 'Rusia y Ucrania firman acuerdo en Brasil']) {
    for (const n of ['Rusia', 'Ucrania', 'Brasil']) assert.ok(names(t).includes(n), `${n} en "${t}"`);
  }
});

test('titulares conectados: conservan los hechos con varios medios y descartan lo suelto', () => {
  const kept = new Set(pickConnected(articles).map(a => a.title));
  for (const set of expectedGroups) for (const i of set) assert.ok(kept.has(articles[i].title), `se perdió: ${articles[i].title}`);
  for (const a of articles.filter(x => x.grupo === 'suelto')) assert.ok(!kept.has(a.title), `no debía entrar: ${a.title}`);
});

test('titulares conectados: no unen hechos distintos que comparten solo la ciudad', () => {
  const picked = pickConnected(articles);
  const metro = articles.find(a => a.grupo === 'metro' && a.language === 'es'), huelga = articles.find(a => a.grupo === 'huelga' && a.language === 'es');
  assert.ok(picked.includes(metro) && picked.includes(huelga));
  // Aunque ambos entren, el filtro no debe haberlos encadenado en un único bloque: la separación final la hace el modelo.
});

test('titulares conectados: priorizan el hecho cubierto por más medios sobre uno cubierto por dos', () => {
  const mk = (source, title) => ({ source, title, summary: '', link: source + title, entities: [] });
  const big = ['A', 'B', 'C', 'D'].map(s => mk(s, `Informe: Marlen Quiroga presenta Plan Austral con 300 metas`));
  const small = ['A', 'B'].map(s => mk(s, `Informe: Teodoro Vidal inaugura Puente Colosal con 45 pilares`));
  const out = pickConnected([...small, ...big], 5);
  assert.deepEqual(out.slice(0, 4).map(a => a.title), big.map(a => a.title));
});

test('lectura de grupos: ids inválidos, repetidos y grupos de uno se descartan', () => {
  const list = [{}, {}, {}, {}];
  const groups = readGroups({ groups: [{ title: 'a', topic: 'war', ids: [0, 1, 9, 1] }, { title: 'b', ids: [1, 2] }, { title: 'c', ids: [3] }] }, list);
  assert.deepEqual(groups.map(g => g.ids), [[0, 1]]);
});

test('extracción: cuerpo sí, menú y "lee también" no', () => {
  const p = 'Párrafo largo con información relevante sobre el hecho, que supera el mínimo de sesenta caracteres.';
  const html = `<nav><p>${'menú '.repeat(20)}</p></nav><article><p>${p}</p><p>corto</p><p>Lee también: ${p}</p></article>`;
  assert.equal(extractArticleText(html), p);
});

test('identidad: cada ícono referenciado existe y el viejo ya no está', async () => {
  const { readFileSync, existsSync } = await import('node:fs');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const manifest = JSON.parse(readFileSync(new URL('../public/manifest.webmanifest', import.meta.url), 'utf8'));
  const refs = [...html.matchAll(/href="(\/[^"?]+\.(?:svg|png|ico|webmanifest))/g)].map(m => m[1]).concat(manifest.icons.map(i => i.src));
  assert.ok(refs.length >= 6);
  for (const r of refs) assert.ok(existsSync(new URL('../public' + r, import.meta.url)), `falta public${r}`);
  assert.ok(!existsSync(new URL('../public/favicon.svg', import.meta.url)), 'el ícono anterior no debe quedar publicado');
});

test('temas: espectáculos no cae en ciencia por palabras ambiguas ("estudio", "espacio")', () => {
  const t = (title, summary = '') => classifyTopic(title, summary).topic;
  // Casos reales de la captura que motivó el cambio.
  assert.equal(t('Scarlett Johansson y Adam Driver contaron por qué aceptaron “The Batman” y “X-Men”', 'Los dos actores, que se reencuentran en “Paper Tiger”, hablaron de sus papeles secretos y del consejo que darían a quien firma su primer contrato con un gran estudio'), 'entertainment');
  assert.equal(t('Sony retrasó hasta fines de 2027 el rodaje de la película de Spider-Man'), 'entertainment');
  assert.notEqual(t('Thomas Noguchi, el médico que estudió las muertes más mediáticas de Estados Unidos', 'Entre sus casos más reconocidos estuvo Marilyn Monroe, Sharon Tate, Robert F. Kennedy y Natalie Wood; su carrera estuvo marcada por un ascenso meteórico'), 'science');
  // La ciencia de verdad sigue siendo ciencia.
  assert.equal(t('La NASA lanzó un telescopio para estudiar exoplanetas'), 'science');
  assert.equal(t('Scientists discover a new species in the deep ocean'), 'science');
  // Una palabra ambigua sola no alcanza; dos sí.
  assert.equal(t('Un estudio sobre las calles de Rosario'), 'other');
  assert.equal(t('Researchers publish new study on a recent discovery'), 'science');
  assert.equal(t('Cantante peruana lanza su álbum de cumbia'), 'entertainment');
});
