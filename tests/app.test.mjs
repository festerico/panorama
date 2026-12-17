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
const roots = [];
test.after(async () => { await React.act(async () => roots.forEach(r => r.unmount())); }); // desmontar detiene los relojes de la app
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
  const view = createRoot(document.getElementById('r')); roots.push(view);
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

test('actualizar: botón visible con estado, trae notas sin la copia del servidor, vuelve a agrupar y avisa el resultado', async () => {
  const calls = [];
  const batch = [...arts, art('Wired', 'Nota nueva de Wired', 'Estados Unidos', 'technology')];
  globalThis.fetch = async (url, opts) => {
    url = String(url); calls.push(url + (opts?.body ? ' ' + opts.body : ''));
    if (url.includes('/api/news')) return { ok: true, json: async () => ({ articles: url.includes('fresh=') ? batch : arts, articlesCount: 3, fetchedAt: new Date().toISOString() }) };
    if (url.includes('/api/state')) return { ok: true, json: async () => ({ at: Date.now() - 3600000, groups: [{ title: 'Ayuda a Ucrania', topic: 'war', articles: arts.slice(0, 2) }] }) };
    if (url.includes('/api/refresh')) return { ok: true, json: async () => ({ ok: true }) };
    return { ok: true, json: async () => ({ groups: [] }) };
  };
  localStorage.clear();
  const el = document.createElement('div'); document.body.appendChild(el);
  const view = createRoot(el); roots.push(view);
  await React.act(async () => view.render(React.createElement(App)));
  await tick(); await tick();
  const buttons = () => [...el.querySelectorAll('button.update-btn')];
  assert.equal(buttons().length, 2, 'botón en la barra y botón flotante para el celular');
  assert.ok(buttons().every(b => /Actualizar noticias/.test(b.getAttribute('aria-label'))));
  assert.match(el.querySelector('.update-btn.bar').textContent, /actualizado/, 'dice cuándo fue la última actualización');
  assert.ok(el.querySelector('.nav-row .update-btn'), 'está dentro de la barra fija de navegación');
  calls.length = 0;
  await React.act(async () => el.querySelector('.update-btn.bar').click());
  await tick(); await tick();
  assert.ok(calls.some(c => /\/api\/news\?fresh=\d+/.test(c)), 'evita la copia guardada del servidor');
  assert.ok(calls.some(c => c.includes('/api/refresh') && c.includes('"force":true')), 'pide al servidor reagrupar');
  assert.match(el.querySelector('.toast').textContent, /1 nota nueva/);
  assert.ok(!el.querySelector('.update-btn.bar').disabled, 'el botón vuelve a estar disponible');
});

test('lectura rápida: muestra el texto de la nota primero, traduce a pedido y deja la ficha del medio plegada', async () => {
  const en = { ...art('BBC News', 'Ukraine gets aid', 'Reino Unido'), language: 'en' };
  const text = ['Texto original uno con detalles suficientes sobre la ayuda anunciada.', 'Texto original dos con más datos del acuerdo y sus condiciones.'];
  const requested = [];
  globalThis.fetch = async (url, opts) => {
    url = String(url); requested.push(url);
    if (url.includes('/api/news')) return { ok: true, json: async () => ({ articles: [en], articlesCount: 1, fetchedAt: new Date().toISOString() }) };
    if (url.includes('/api/state')) return { ok: true, json: async () => ({ unavailable: true }) };
    if (url.includes('/api/article')) return { ok: true, json: async () => ({ ok: true, paragraphs: text }) };
    if (url.includes('/api/translate')) return { ok: false, status: 503, json: async () => ({}) };
    if (url.includes('/api/analyze')) { const b = JSON.parse(opts.body); return { ok: true, json: async () => (b.mode === 'translate' ? { paragraphs: ['Traducción uno.', 'Traducción dos.'] } : { groups: [] }) }; }
    return { ok: true, json: async () => ({}) };
  };
  localStorage.clear();
  const el = document.createElement('div'); document.body.appendChild(el);
  const view = createRoot(el); roots.push(view);
  await React.act(async () => view.render(React.createElement(App)));
  await tick(); await tick();
  await React.act(async () => [...el.querySelectorAll('button')].find(b => b.textContent.trim() === 'Todas las notas').click());
  await tick();
  await React.act(async () => [...el.querySelectorAll('.article-card button')].find(b => /Lectura rápida/.test(b.textContent)).click());
  await tick(); await tick();
  const reader = el.querySelector('.article-reader');
  assert.ok(reader, 'se abre la lectura rápida');
  assert.ok(requested.some(u => u.includes('/api/article?url=')), 'pide el texto de la nota');
  assert.match(reader.querySelector('.reader-text').textContent, /Texto original uno/);
  assert.match(reader.querySelector('.reader-meta').textContent, /BBC News/);
  assert.match(reader.querySelector('.reader-meta').textContent, /min de lectura/);
  assert.equal(reader.querySelector('.reader-about').hasAttribute('open'), false, 'la ficha del medio está plegada');
  assert.equal(reader.querySelector('h3'), null, 'ya no hay una sección "Quién informa" ocupando espacio');
  await React.act(async () => [...reader.querySelectorAll('.reader-tools button')].find(b => /Traducir/.test(b.textContent)).click());
  await tick();
  assert.match(reader.querySelector('.reader-text').textContent, /Traducción uno\./);
  await React.act(async () => [...reader.querySelectorAll('.reader-tools button')].find(b => /Ver original/.test(b.textContent)).click());
  assert.match(reader.querySelector('.reader-text').textContent, /Texto original uno/);
});

test('lectura rápida: si la nota no se puede leer, lo dice y ofrece el original', async () => {
  const note = art('Clarín', 'Nota bloqueada', 'Argentina');
  globalThis.fetch = async url => {
    url = String(url);
    if (url.includes('/api/news')) return { ok: true, json: async () => ({ articles: [note], articlesCount: 1, fetchedAt: new Date().toISOString() }) };
    if (url.includes('/api/state')) return { ok: true, json: async () => ({ unavailable: true }) };
    if (url.includes('/api/article')) return { ok: true, json: async () => ({ ok: false, paragraphs: [] }) };
    return { ok: true, json: async () => ({ groups: [] }) };
  };
  localStorage.clear();
  const el = document.createElement('div'); document.body.appendChild(el);
  const view = createRoot(el); roots.push(view);
  await React.act(async () => view.render(React.createElement(App)));
  await tick(); await tick();
  await React.act(async () => [...el.querySelectorAll('button')].find(b => b.textContent.trim() === 'Todas las notas').click());
  await tick();
  await React.act(async () => [...el.querySelectorAll('.article-card button')].find(b => /Lectura rápida/.test(b.textContent)).click());
  await tick(); await tick();
  const reader = el.querySelector('.article-reader');
  assert.match(reader.querySelector('.reader-fail').textContent, /No se pudo leer el texto completo/);
  assert.ok(reader.querySelector('.reader-original'), 'sigue el enlace al original');
  assert.match(reader.textContent, /Nota bloqueada/, 'el título y el resumen se siguen viendo');
});
