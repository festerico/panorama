// "Actualizar" es la acción clave: tiene que traer noticias nuevas, volver a agrupar la portada y poder usarse
// desde la app instalada (botón visible, botón flotante al bajar, gesto de deslizar).
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { createPull } from '../src/pullToRefresh.js';
import { refreshStatus } from '../src/refreshStatus.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = root + 'tests/.rf.mjs';
await build({ entryPoints: [root + 'src/App.jsx'], bundle: true, format: 'esm', outfile: out, jsx: 'automatic', loader: { '.js': 'jsx' }, logLevel: 'error', external: ['react', 'react-dom', 'react/jsx-runtime'] });
const dom = new JSDOM('<div id="r"></div>', { url: 'http://localhost/' });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, localStorage: dom.window.localStorage, sessionStorage: dom.window.sessionStorage, IS_REACT_ACT_ENVIRONMENT: true });
dom.window.HTMLElement.prototype.scrollIntoView = () => {};
const React = (await import('react')).default;
const { createRoot } = await import('react-dom/client');
const App = (await import(out)).default;

const art = (source, title, topic = 'war') => ({ source, title, summary: 'Resumen de ' + title, link: 'https://x/' + title.replace(/\W/g, ''), country: 'x', language: 'es', pubDate: new Date().toISOString(), topic, topics: [{ id: topic, label: 'Guerras' }], entities: [{ name: 'Ucrania', region: 'Europa' }] });
const first = [art('Clarín', 'Ucrania recibe ayuda'), art('BBC News', 'Ukraine gets aid')];
const second = [...first, art('Reuters', 'Ukraine peace talks open'), art('Perfil', 'Ucrania: comienzan negociaciones')];
const wait = ms => new Promise(r => setTimeout(r, ms));
const tick = async () => { await React.act(async () => { await wait(40); }); };
const ce = console.error; console.error = (...a) => { if (!/act\(|deprecated/.test(String(a[0]))) ce(...a); };

async function mount({ state = { unavailable: true }, newsBy = () => first, failNews = () => false } = {}) {
  const calls = { news: [], analyze: 0, refresh: 0, state: 0 };
  localStorage.clear();
  globalThis.fetch = async (url, opts = {}) => {
    url = String(url);
    if (url.includes('/api/news')) { calls.news.push(url); if (failNews(calls.news.length)) return { ok: false, status: 500, json: async () => ({}) }; return { ok: true, json: async () => ({ articles: newsBy(calls.news.length), articlesCount: 4, fetchedAt: new Date().toISOString() }) }; }
    if (url.includes('/api/state')) { calls.state++; return { ok: true, json: async () => state }; }
    if (url.includes('/api/refresh')) { calls.refresh++; return { ok: true, json: async () => ({ skipped: true }) }; }
    if (url.includes('/api/analyze')) { calls.analyze++; return { ok: true, json: async () => ({ groups: [{ title: 'Ayuda a Ucrania', topic: 'war', ids: [0, 1] }] }) }; }
    throw new Error('sin red');
  };
  const el = document.getElementById('r'); el.innerHTML = '';
  const view = createRoot(el);
  await React.act(async () => view.render(React.createElement(App)));
  await tick(); await tick();
  return { calls, el, unmount: () => React.act(async () => view.unmount()) };
}
const refreshBtn = el => el.querySelector('.refresh-btn');

test('gesto: solo arranca desde arriba, vertical y con arrastre suficiente', () => {
  const g = createPull({ threshold: 80 });
  g.start(100, 50, 0); g.move(100, 70); assert.equal(g.end(), false, 'un arrastre corto no actualiza');
  g.start(100, 50, 0); g.move(100, 600); assert.equal(g.end(), true, 'un arrastre largo sí');
  g.start(100, 50, 300); g.move(100, 600); assert.equal(g.end(), false, 'si la página está scrolleada es scroll, no gesto');
  g.start(100, 50, 0); g.move(300, 70); g.move(300, 600); assert.equal(g.end(), false, 'un gesto horizontal se descarta');
  g.start(100, 500, 0); assert.equal(g.move(100, 300), 0, 'hacia arriba no avanza'); assert.equal(g.end(), false);
});

test('estado: dice cuándo se actualizó, cuántas notas nuevas llegaron y avisa si está viejo o falló', () => {
  const now = Date.now();
  const ago = min => new Date(now - min * 60000);
  assert.match(refreshStatus({ updatedAt: ago(3), now }).text, /Actualizado hace 3 min/);
  assert.match(refreshStatus({ updatedAt: ago(3), result: { added: 7 }, now }).text, /7 notas nuevas/);
  assert.match(refreshStatus({ updatedAt: ago(3), result: { added: 1 }, now }).text, /1 nota nueva/);
  assert.match(refreshStatus({ updatedAt: ago(3), result: { added: 0 }, now }).text, /sin notas nuevas/);
  assert.equal(refreshStatus({ updatedAt: ago(90), now }).tone, 'stale');
  assert.equal(refreshStatus({ updatedAt: ago(2), error: 'x', now }).tone, 'error');
  assert.equal(refreshStatus({ updatedAt: ago(2), loading: true, now }).tone, 'busy');
});

test('botón: está a la vista en la cabecera, es grande y vuelve a agrupar la portada con las noticias nuevas', async () => {
  let n = 0;
  const m = await mount({ newsBy: () => (n++ === 0 ? first : second) });
  assert.ok(refreshBtn(m.el), 'el botón Actualizar existe en la cabecera');
  assert.match(refreshBtn(m.el).textContent, /Actualizar/);
  assert.equal(m.calls.analyze, 1);
  assert.ok(!/t=/.test(m.calls.news[0]), 'la carga inicial puede usar la caché del servidor');
  await React.act(async () => refreshBtn(m.el).click());
  await tick(); await tick();
  assert.match(m.calls.news[1], /\/api\/news\?t=\d+/, 'al actualizar se salta la caché de 10 minutos');
  assert.equal(m.calls.analyze, 2, 'la portada vuelve a agrupar con las notas nuevas');
  assert.match(m.el.querySelector('.refresh-status').textContent, /2 notas nuevas/);
  await m.unmount();
});

test('botón: con almacenamiento compartido pide igual al servidor que actualice la agrupación', async () => {
  const groups = [{ title: 'Ayuda a Ucrania', topic: 'war', articles: first }];
  const m = await mount({ state: { at: Date.now(), groups } });
  assert.equal(m.calls.refresh, 0, 'con la agrupación reciente no se pide nada al abrir');
  await React.act(async () => refreshBtn(m.el).click());
  await tick(); await tick();
  assert.equal(m.calls.refresh, 1, 'actualizar manualmente sí');
  await m.unmount();
});

test('botón: si falla la conexión lo dice y deja reintentar', async () => {
  const m = await mount({ failNews: n => n >= 2 });
  await React.act(async () => refreshBtn(m.el).click());
  await tick();
  assert.match(m.el.querySelector('.refresh-status').textContent, /No se pudo actualizar/);
  assert.match(refreshBtn(m.el).textContent, /Reintentar/);
  assert.equal(refreshBtn(m.el).disabled, false);
  await m.unmount();
});

test('botón flotante: aparece al bajar y actualiza desde ahí', async () => {
  const m = await mount();
  assert.equal(m.el.querySelector('.refresh-fab'), null, 'arriba no hace falta');
  await React.act(async () => { Object.defineProperty(window, 'scrollY', { value: 500, configurable: true }); window.dispatchEvent(new window.Event('scroll')); });
  const fab = m.el.querySelector('.refresh-fab');
  assert.ok(fab, 'al bajar aparece el botón flotante');
  const before = m.calls.news.length;
  await React.act(async () => fab.click()); await tick();
  assert.equal(m.calls.news.length, before + 1);
  await React.act(async () => { Object.defineProperty(window, 'scrollY', { value: 0, configurable: true }); window.dispatchEvent(new window.Event('scroll')); });
  assert.equal(m.el.querySelector('.refresh-fab'), null);
  await m.unmount();
});

test('app instalada: deslizar hacia abajo desde arriba actualiza', async () => {
  window.matchMedia = q => ({ matches: /standalone/.test(q) });
  const m = await mount();
  const touch = (type, y) => { const e = new window.Event(type); e.touches = type === 'touchend' ? [] : [{ clientX: 120, clientY: y }]; window.dispatchEvent(e); };
  const before = m.calls.news.length;
  await React.act(async () => { touch('touchstart', 80); touch('touchmove', 200); });
  assert.ok(m.el.querySelector('.pull-indicator'), 'se ve el indicador mientras se arrastra');
  await React.act(async () => { touch('touchmove', 700); touch('touchend'); });
  await tick();
  assert.equal(m.calls.news.length, before + 1, 'soltar después del umbral actualiza');
  await m.unmount();
  delete window.matchMedia;
});

test('app instalada: volver a abrir con noticias de hace más de 10 minutos actualiza sola', async () => {
  const m = await mount();
  const before = m.calls.news.length;
  const realNow = Date.now; Date.now = () => realNow() + 11 * 60000;
  try {
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    await React.act(async () => document.dispatchEvent(new window.Event('visibilitychange')));
    await tick();
  } finally { Date.now = realNow; }
  assert.equal(m.calls.news.length, before + 1);
  await m.unmount();
});
