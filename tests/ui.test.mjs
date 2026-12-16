// Prueba de interfaz: la portada no se vacía ni se reinicia cuando llegan noticias nuevas, y "Todos los temas" funciona.
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = root + 'tests/.cv.mjs';
await build({ entryPoints: [root + 'src/CrossView.jsx'], bundle: true, format: 'esm', outfile: out, jsx: 'automatic', loader: { '.js': 'jsx' }, logLevel: 'error', external: ['react', 'react-dom', 'react/jsx-runtime'] });
const dom = new JSDOM('<div id="r"></div>', { url: 'http://localhost/' });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, localStorage: dom.window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
const React = (await import('react')).default;
const { createRoot } = await import('react-dom/client');
const { CrossView, Framing } = await import(out);

const art = (source, title) => ({ source, title, link: 'https://' + title, country: 'x', topics: [] });
const groups = [
  { title: 'G1', topic: 'war', articles: [art('BBC News', 'a'), art('CNN', 'b')] },
  { title: 'G2', topic: 'tema-raro', articles: [art('Medio Inventado', 'c'), art('Clarín', 'd')] },
  { title: 'G3', topic: '', articles: [art('Infobae', 'e'), art('Perfil', 'f')] },
  { title: 'G4', articles: [art('Ámbito', 'g'), art('Wired', 'h')] }
];
const wait = ms => new Promise(r => setTimeout(r, ms));
const tick = async () => { await React.act(async () => { await wait(30); }); };

test('Todos los temas muestra todos los hechos y la portada sobrevive a un refresco de noticias', async () => {
  let stateCalls = 0;
  globalThis.fetch = async url => { if (String(url).includes('state')) stateCalls++; return { ok: true, json: async () => (String(url).includes('state') ? { at: Date.now(), groups } : {}) }; };
  const view = createRoot(document.getElementById('r'));
  const render = articles => React.act(async () => view.render(React.createElement(CrossView, { articles, loading: false, error: '', onOpen() {} })));
  await render([art('BBC News', 'a')]);
  await tick();
  const count = () => document.querySelectorAll('.cross-story').length;
  assert.ok(count() >= 1);
  await render([art('BBC News', 'a'), art('CNN', 'b')]); // llegan noticias nuevas: nuevo arreglo, mismo contenido de portada
  await tick();
  assert.equal(stateCalls, 1, 'no debe volver a consultar al servidor por cada refresco');
  assert.ok(count() >= 1, 'la portada no debe vaciarse');
  await React.act(async () => [...document.querySelectorAll('button')].find(b => b.textContent === 'Todos los temas').click());
  assert.equal(count(), 4);
});

test('detalle: el mapa de cobertura dibuja un punto por medio y dato, y marca el énfasis de cada uno', async () => {
  const claims = [{ claim: 'dato uno', support: { 0: 'a', 1: 'a', 2: 'a' } }, { claim: 'dato dos', support: { 0: 'a' } }];
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ claims, texts: [{ focus: 'foco A' }, { focus: 'foco B' }, { focus: 'foco C' }] }) });
  const el = document.createElement('div'); document.body.appendChild(el);
  const view = createRoot(el);
  const articles = [art('BBC News', 'x1'), art('CNN', 'x2'), art('Clarín', 'x3')];
  await React.act(async () => view.render(React.createElement(Framing, { articles })));
  await tick();
  assert.equal(el.querySelectorAll('.dot').length, 6);
  assert.equal(el.querySelectorAll('.dot.on').length, 4);
  assert.equal(el.querySelectorAll('.dot.solo').length, 1);
  assert.match(el.textContent, /foco B/);
  assert.match(el.textContent, /Solo BBC News/);
});

test('detalle: acceso visible a cada nota y un medio cuenta una sola vez aunque tenga varias notas', async () => {
  const opened = [];
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ claims: [{ claim: 'dato', support: { 0: 'a', 1: 'a' } }], texts: [] }) });
  const el = document.createElement('div'); document.body.appendChild(el);
  const view = createRoot(el);
  const articles = [art('Infobae', 'nota 1'), art('Infobae', 'nota 2 con resumen'), art('The Times of India', 'nota 3')];
  articles[1].summary = 'resumen mucho más largo que el de la otra nota de Infobae';
  await React.act(async () => view.render(React.createElement(Framing, { articles, onRead: a => opened.push(a.title) })));
  await tick();
  assert.equal(el.querySelectorAll('.cross-read li').length, 2, 'un renglón por medio, no por nota');
  assert.equal(el.querySelectorAll('.cross-read-actions a').length, 2, 'enlace al original en cada renglón');
  assert.equal(el.querySelectorAll('.dot').length, 2, 'un punto por medio y dato');
  await React.act(async () => el.querySelector('.cross-read-actions button').click());
  assert.deepEqual(opened, ['nota 2 con resumen'], 'se conserva la nota con el resumen más largo');
});
