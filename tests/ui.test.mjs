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

test('buscador: expande a otros idiomas, guarda el favorito y reaparece solo al recargar; las tarjetas muestran la antigüedad', async () => {
  localStorage.clear();
  const hoursAgo = h => new Date(Date.now() - h * 36e5).toISOString();
  const withDate = (a, h) => ({ ...a, pubDate: hoursAgo(h) });
  const ia = [withDate(art('La Nación', 'Milei rechaza regular la inteligencia artificial'), 3), withDate(art('Wired', 'AI rules split the G20'), 9)];
  const group = { title: 'Regulación de la IA en el G20', topic: 'technology', articles: ia };
  const others = [{ title: 'Otro hecho', topic: 'war', articles: [withDate(art('BBC News', 'otro a'), 1), withDate(art('CNN', 'otro b'), 2)] }];
  globalThis.fetch = async (url, opts) => {
    url = String(url);
    if (url.includes('/api/state')) return { ok: true, json: async () => ({ at: Date.now(), groups: [...others, group] }) };
    if (url.includes('/api/analyze')) { const body = JSON.parse(opts.body); return { ok: true, status: 200, json: async () => (body.mode === 'expand' ? { terms: [body.term, 'AI', 'artificial intelligence'] } : { groups: [] }) }; }
    return { ok: true, json: async () => ({}) };
  };
  const setValue = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value').set;
  const mount = async () => {
    const el = document.createElement('div'); document.body.appendChild(el);
    const view = createRoot(el);
    await React.act(async () => view.render(React.createElement(CrossView, { articles: [...ia, ...others[0].articles], loading: false, error: '', onOpen() {} })));
    await tick(); await tick();
    return el;
  };
  let el = await mount();
  assert.match(el.querySelector('.cross-time').textContent, /Última nota hace \d+ h/, 'antigüedad visible en la tarjeta');
  assert.match(el.textContent, /primera nota hace 9 h/, 'se indica desde cuándo viene la cobertura');

  const input = el.querySelector('input[type="search"]');
  await React.act(async () => { setValue.call(input, 'inteligencia artificial'); input.dispatchEvent(new dom.window.Event('input', { bubbles: true })); });
  await React.act(async () => el.querySelector('form').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true })));
  await tick(); await tick();
  assert.match(el.textContent, /Resultados para “inteligencia artificial”/);
  assert.match(el.textContent, /También busca: AI, artificial intelligence/);
  assert.match(el.textContent, /Regulación de la IA en el G20/, 'encuentra el hecho aunque una nota esté en inglés');
  await React.act(async () => [...el.querySelectorAll('button')].find(b => /Guardar en favoritos/.test(b.textContent)).click());
  assert.deepEqual(JSON.parse(localStorage.getItem('panorama:palabras')).map(k => k.label), ['inteligencia artificial']);

  el = await mount(); // recarga
  assert.match(el.textContent, /★ inteligencia artificial/, 'el favorito aparece solo en Mis temas');
});

test('cobertura limitada: el hecho con dos medios se marca y no encabeza la portada', async () => {
  localStorage.clear();
  const when = h => new Date(Date.now() - h * 36e5).toISOString();
  const mk = (title, topic, sources) => ({ title, topic, articles: sources.map((s, i) => ({ ...art(s, title + i), pubDate: when(i + 1) })) });
  const groups = [mk('Hecho con dos medios', 'war', ['BBC News', 'CNN']), mk('Hecho con cuatro medios', 'war', ['Clarín', 'La Nación', 'Infobae', 'Wired'])];
  globalThis.fetch = async url => ({ ok: true, json: async () => (String(url).includes('/api/state') ? { at: Date.now(), groups } : {}) });
  const el = document.createElement('div'); document.body.appendChild(el);
  const view = createRoot(el);
  await React.act(async () => view.render(React.createElement(CrossView, { articles: [art('BBC News', 'x')], loading: false, error: '', onOpen() {} })));
  await tick(); await tick();
  assert.match(el.querySelector('.cross-lead').textContent, /Hecho con cuatro medios/, 'encabeza el hecho mejor cubierto');
  assert.doesNotMatch(el.querySelector('.cross-lead').textContent, /Cobertura limitada/);
  const limited = [...el.querySelectorAll('.cross-story')].find(a => /Hecho con dos medios/.test(a.textContent));
  assert.match(limited.querySelector('.cross-limited').textContent, /Cobertura limitada: 2 medios/);
});

test('detalle: con menos de tres medios avisa que la comparación es limitada', async () => {
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ claims: [], texts: [] }) });
  const el = document.createElement('div'); document.body.appendChild(el);
  const view = createRoot(el);
  await React.act(async () => view.render(React.createElement(Framing, { articles: [art('BBC News', 'a'), art('CNN', 'b')] })));
  await tick();
  assert.match(el.querySelector('.cross-note').textContent, /Solo 2 medios cubrieron este hecho/);
  const el3 = document.createElement('div'); document.body.appendChild(el3);
  const v3 = createRoot(el3);
  await React.act(async () => v3.render(React.createElement(Framing, { articles: [art('BBC News', 'a'), art('CNN', 'b'), art('Clarín', 'c')] })));
  await tick();
  assert.equal(el3.querySelector('.cross-note'), null);
});
