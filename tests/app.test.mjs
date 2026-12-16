// Prueba de humo: la app completa carga, recorre todas sus vistas y abre una nota sin errores.
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = root + 'tests/.app.mjs';
await build({ entryPoints: [root + 'src/App.jsx'], bundle: true, format: 'esm', outfile: out, jsx: 'automatic', loader: { '.js': 'jsx' }, logLevel: 'error', external: ['react', 'react-dom', 'react/jsx-runtime'] });
const dom = new JSDOM('<div id="r"></div>', { url: 'http://localhost/' });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, localStorage: dom.window.localStorage, sessionStorage: dom.window.sessionStorage, IS_REACT_ACT_ENVIRONMENT: true });
dom.window.HTMLElement.prototype.scrollIntoView = () => {};
const React = (await import('react')).default;
const { createRoot } = await import('react-dom/client');
const App = (await import(out)).default;

const art = (source, title, country, topic = 'war') => ({ source, title, summary: 'Resumen de ' + title, link: 'https://x/' + title.replace(/\W/g, ''), country, language: 'es', pubDate: new Date().toISOString(),
  topic, topics: [{ id: topic, label: 'Guerras' }], entities: [{ name: 'Ucrania', region: 'Europa' }] });
const arts = [art('Clarín', 'Ucrania recibe ayuda', 'Argentina'), art('BBC News', 'Ukraine gets aid', 'Reino Unido'), art('Infobae', 'Nota suelta sobre economía', 'Argentina', 'economy')];
const wait = ms => new Promise(r => setTimeout(r, ms));
const tick = async () => { await React.act(async () => { await wait(40); }); };
const click = async text => React.act(async () => [...document.querySelectorAll('button, a')].find(b => b.textContent.trim().startsWith(text)).click());

test('la app recorre todas sus vistas sin errores', async () => {
  const errors = [];
  const ce = console.error; console.error = (...a) => { if (!/act\(|deprecated/.test(String(a[0]))) errors.push(String(a[0]).slice(0, 200)); };
  globalThis.fetch = async url => {
    url = String(url);
    if (url.includes('/api/news')) return { ok: true, json: async () => ({ articles: arts, articlesCount: 3, fetchedAt: new Date().toISOString() }) };
    if (url.includes('/api/state')) return { ok: true, json: async () => ({ unavailable: true }) };
    if (url.includes('/api/analyze')) return { ok: true, json: async () => ({ groups: [{ title: 'Ayuda a Ucrania', topic: 'war', ids: [0, 1] }] }) };
    throw new Error('sin red');
  };
  const view = createRoot(document.getElementById('r'));
  await React.act(async () => view.render(React.createElement(App)));
  await tick(); await tick();
  assert.match(document.body.textContent, /Ayuda a Ucrania/, 'la portada muestra el hecho agrupado');
  for (const nav of ['Mapa', 'Todas las notas', 'Medios', 'Portada']) { await click(nav); await tick(); }
  await click('Todas las notas'); await tick();
  assert.ok(document.querySelectorAll('.article-card').length >= 1, 'hay notas en el listado');
  await React.act(async () => document.querySelector('.article-card button, .article-card a')?.click());
  console.error = ce;
  assert.deepEqual(errors, []);
});
