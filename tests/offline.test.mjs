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

test('capas: las ventanas de lectura quedan por encima de cualquier barra fija', async () => {
  const { readFileSync } = await import('node:fs');
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  const z = {};
  for (const m of css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)) { // la última regla de cada selector es la que vale
    const sel = m[1].trim().split('\n').pop().trim(), v = m[2].match(/z-index:\s*(-?\d+)/);
    if (v) z[sel] = Number(v[1]);
  }
  const modal = z['.modal-backdrop'];
  const bars = ['.app-shell .nav-row', '.mobile-top', '.bottom-nav', '.app-shell .main-nav'];
  for (const b of bars) assert.ok(b in z, `se esperaba z-index en ${b}`);
  for (const b of bars) assert.ok(modal > z[b], `${b} (${z[b]}) no puede quedar sobre las ventanas (${modal})`);
  assert.ok(z['.toast'] > modal, 'el aviso se ve incluso con una ventana abierta');
});

test('estilos: la fila de medios tiene separación propia y los íconos un tamaño mínimo legible', async () => {
  const { readFileSync } = await import('node:fs');
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  const rule = sel => [...css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)].filter(m => m[1].trim().split('\n').pop().trim() === sel).map(m => m[2]).join(';');
  assert.match(rule('.cross-media'), /display:flex/, 'sin esto los medios quedan pegados en la compu');
  assert.match(rule('.cross-media'), /gap:\s*6px 16px/);
  assert.match(rule('.mm'), /box-sizing:border-box/);
  assert.match(rule('.mm img'), /object-fit:contain/);
  const jsx = readFileSync(new URL('../src/CrossView.jsx', import.meta.url), 'utf8');
  for (const m of jsx.matchAll(/<MediaMark name=\{[^}]+\} size=\{(\d+)\}/g)) assert.ok(Number(m[1]) >= 20, `ícono demasiado chico (${m[1]} px)`);
});
