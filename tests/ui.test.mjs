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
const { CrossView } = await import(out);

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
