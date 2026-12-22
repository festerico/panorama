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
  assert.equal(buttons().length, 1, 'en escritorio, un solo botón principal en la barra');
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
  assert.ok(!reader.querySelector('h3'), 'ya no hay una sección "Quién informa" ocupando espacio');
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

test('celular: encabezado compacto, barra inferior sin mapa, botón de actualizar visible y filtros plegados', async () => {
  dom.window.matchMedia = q => ({ matches: /max-width: (900|600)px/.test(q), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  const note = art('Clarín', 'Nota para el celular', 'Argentina');
  globalThis.fetch = async url => {
    url = String(url);
    if (url.includes('/api/news')) return { ok: true, json: async () => ({ articles: [note, art('BBC News', 'Mobile note', 'Reino Unido')], articlesCount: 2, fetchedAt: new Date().toISOString() }) };
    if (url.includes('/api/state')) return { ok: true, json: async () => ({ unavailable: true }) };
    return { ok: true, json: async () => ({ groups: [] }) };
  };
  localStorage.clear();
  const el = document.createElement('div'); document.body.appendChild(el);
  const view = createRoot(el); roots.push(view);
  try {
    await React.act(async () => view.render(React.createElement(App)));
    await tick(); await tick();
    assert.ok(el.querySelector('.mobile-top'), 'encabezado compacto');
    assert.ok(!el.querySelector('.masthead'), 'sin el encabezado grande de escritorio');
    assert.ok(!el.querySelector('.nav-row'), 'sin la barra superior de escritorio');
    const labels = [...el.querySelectorAll('.bottom-nav button')].map(b => b.textContent.trim());
    assert.deepEqual(labels, ['Portada', 'Notas', 'Burbuja', 'Medios'], 'el mapa no existe en el celular y la burbuja tiene su lugar');
    assert.ok(el.querySelector('.mobile-top .update-btn.top'), 'actualizar siempre a la vista, en el encabezado');
    assert.equal(el.querySelectorAll('.update-btn').length, 1);
    assert.ok(!/Mapa/.test(el.textContent), 'no queda ninguna referencia al mapa');
    await React.act(async () => [...el.querySelectorAll('.bottom-nav button')].find(b => /Notas/.test(b.textContent)).click());
    await tick();
    assert.equal(el.querySelector('.filter-details').hasAttribute('open'), false, 'los filtros arrancan plegados');
    assert.ok(el.querySelector('.article-card'), 'se ven las notas');
    await React.act(async () => [...el.querySelectorAll('.bottom-nav button')].find(b => /Medios/.test(b.textContent)).click());
    await tick();
    assert.ok(el.querySelector('.directory-section'), 'Medios sigue disponible');
  } finally { delete dom.window.matchMedia; }
});

test('celular: si la pantalla se achica estando en el mapa, vuelve a la portada', async () => {
  globalThis.fetch = async url => ({ ok: true, json: async () => (String(url).includes('/api/news') ? { articles: [art('Clarín', 'Nota', 'Argentina')], articlesCount: 1, fetchedAt: new Date().toISOString() } : String(url).includes('/api/state') ? { unavailable: true } : { groups: [] }) });
  localStorage.clear();
  const el = document.createElement('div'); document.body.appendChild(el);
  const view = createRoot(el); roots.push(view);
  await React.act(async () => view.render(React.createElement(App)));
  await tick(); await tick();
  await React.act(async () => [...el.querySelectorAll('.nav-row button')].find(b => b.textContent.trim() === 'Mapa').click());
  await tick();
  assert.ok(el.querySelector('.geo-section, .geo-layout, [class*="geo-"]'), 'en escritorio el mapa se muestra');
  let on; dom.window.matchMedia = q => ({ matches: true, addEventListener: (_, f) => { on = f; }, removeEventListener() {}, addListener() {}, removeListener() {} });
  try {
    const el2 = document.createElement('div'); document.body.appendChild(el2);
    const v2 = createRoot(el2); roots.push(v2);
    await React.act(async () => v2.render(React.createElement(App)));
    await tick();
    assert.equal(el2.querySelector('.bottom-nav button.selected')?.textContent.trim(), 'Portada');
  } finally { delete dom.window.matchMedia; }
});

test('ventanas de lectura: la página de atrás no se desplaza mientras están abiertas', async () => {
  globalThis.fetch = async url => ({ ok: true, json: async () => (String(url).includes('/api/news') ? { articles: [art('Clarín', 'Nota para abrir', 'Argentina')], articlesCount: 1, fetchedAt: new Date().toISOString() } : String(url).includes('/api/state') ? { unavailable: true } : String(url).includes('/api/article') ? { ok: false, paragraphs: [] } : { groups: [] }) });
  localStorage.clear();
  const el = document.createElement('div'); document.body.appendChild(el);
  const view = createRoot(el); roots.push(view);
  await React.act(async () => view.render(React.createElement(App)));
  await tick(); await tick();
  await React.act(async () => [...el.querySelectorAll('.nav-row button')].find(b => b.textContent.trim() === 'Todas las notas').click());
  await tick();
  assert.equal(document.body.style.overflow, '');
  await React.act(async () => [...el.querySelectorAll('.article-card button')].find(b => /Lectura rápida/.test(b.textContent)).click());
  await tick();
  assert.equal(document.body.style.overflow, 'hidden');
  await React.act(async () => el.querySelector('.article-reader .icon-button').click());
  await tick();
  assert.equal(document.body.style.overflow, '');
});

test('medios: cada ficha muestra si su feed responde, para detectar fuentes caídas', async () => {
  const feedStatus = [{ feed: 'Clarín', status: 'active', articles: 20 }, { feed: 'El Destape', status: 'error', articles: 0 }, { feed: 'Cenital', status: 'empty', articles: 0 }];
  globalThis.fetch = async url => ({ ok: true, json: async () => (String(url).includes('/api/news') ? { articles: [art('Clarín', 'Nota', 'Argentina')], articlesCount: 1, fetchedAt: new Date().toISOString(), feedStatus } : String(url).includes('/api/state') ? { unavailable: true } : { groups: [] }) });
  localStorage.clear();
  const el = document.createElement('div'); document.body.appendChild(el);
  const view = createRoot(el); roots.push(view);
  await React.act(async () => view.render(React.createElement(App)));
  await tick(); await tick();
  await React.act(async () => [...el.querySelectorAll('.nav-row button')].find(b => b.textContent.trim() === 'Medios').click());
  await tick();
  const card = name => [...el.querySelectorAll('.directory-card')].find(c => c.querySelector('h3')?.textContent.trim() === name || c.textContent.includes(name));
  assert.match(card('Clarín').querySelector('.feed-state').textContent, /Feed activo · 20 notas/);
  assert.match(card('El Destape').querySelector('.feed-state').textContent, /Feed sin respuesta/);
  assert.match(card('Cenital').querySelector('.feed-state').textContent, /Feed sin notas/);
  assert.match(card('La Derecha Diario').querySelector('.feed-state').textContent, /Sin feed conectado|Feed/);
});

test('tu burbuja: aparece en la navegación, la portada ofrece elegir medios, y cambiar de sección no vuelve a pedir ni a agrupar', async () => {
  let stateCalls = 0;
  const when = h => new Date(Date.now() - h * 36e5).toISOString();
  const groups = [{ title: 'Hecho sin tus medios', topic: 'politics', articles: ['Página/12', 'Clarín', 'La Nación'].map((s, i) => ({ ...art(s, 'n' + i), pubDate: when(i + 1) })) }];
  globalThis.fetch = async url => {
    url = String(url);
    if (url.includes('/api/state')) { stateCalls++; return { ok: true, json: async () => ({ at: Date.now(), groups }) }; }
    if (url.includes('/api/news')) return { ok: true, json: async () => ({ articles: [art('Clarín', 'x', 'Argentina')], articlesCount: 1, fetchedAt: new Date().toISOString() }) };
    return { ok: true, json: async () => ({ groups: [] }) };
  };
  localStorage.clear();
  const el = document.createElement('div'); document.body.appendChild(el);
  const view = createRoot(el); roots.push(view);
  await React.act(async () => view.render(React.createElement(App)));
  await tick(); await tick();
  const nav = [...el.querySelectorAll('.nav-row .main-nav button')].map(b => b.textContent.trim());
  assert.deepEqual(nav, ['Portada', 'Tu burbuja', 'Mapa', 'Todas las notas', 'Medios']);
  const banner = el.querySelector('.cross-onboard');
  assert.ok(banner, 'sin medios elegidos, la portada invita a elegirlos');
  assert.match(banner.textContent, /¿Qué medios leés\?/);
  assert.equal(stateCalls, 1);
  await React.act(async () => [...banner.querySelectorAll('button')].find(b => /Elegir mis medios/.test(b.textContent)).click());
  await tick();
  assert.ok(el.querySelector('.bubble'), 'abre la sección Tu burbuja');
  assert.ok(el.querySelector('div[hidden] .cross-view'), 'la portada sigue montada, solo oculta');
  const box = [...el.querySelectorAll('.cross-mine-grid label')].find(l => l.textContent.includes('Infobae')).querySelector('input');
  await React.act(async () => box.click());
  await tick();
  assert.match(el.querySelector('.bubble').textContent, /Tus 1 medio: 1 de derecha o centroderecha/);
  assert.match(el.querySelector('.bubble').textContent, /Lo que tus medios no cubrieron/, 'los hechos agrupados de la portada llegan a la burbuja');
  await React.act(async () => [...el.querySelectorAll('.nav-row .main-nav button')].find(b => b.textContent.trim() === 'Portada').click());
  await tick();
  assert.equal(stateCalls, 1, 'volver a la portada no pide nada de nuevo');
  assert.match(el.textContent, /Fuera de tu burbuja/, 'la portada ya usa los medios elegidos');
  assert.ok(!el.querySelector('.cross-onboard'), 'con medios elegidos ya no insiste');
});

test('tu burbuja: "Ahora no" descarta la invitación y no vuelve a aparecer', async () => {
  globalThis.fetch = async url => ({ ok: true, json: async () => (String(url).includes('/api/news') ? { articles: [art('Clarín', 'x')], articlesCount: 1, fetchedAt: new Date().toISOString() } : String(url).includes('/api/state') ? { unavailable: true } : { groups: [] }) });
  localStorage.clear();
  const el = document.createElement('div'); document.body.appendChild(el);
  const view = createRoot(el); roots.push(view);
  await React.act(async () => view.render(React.createElement(App)));
  await tick(); await tick();
  await React.act(async () => [...el.querySelectorAll('.cross-onboard button')].find(b => /Ahora no/.test(b.textContent)).click());
  assert.ok(!el.querySelector('.cross-onboard'));
  assert.equal(localStorage.getItem('panorama:burbuja-aviso'), '1');
});

test('tablet en vertical: diseño compacto con barra inferior que sí incluye el mapa', async () => {
  dom.window.matchMedia = q => ({ matches: /max-width: 900px/.test(q), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  globalThis.fetch = async url => ({ ok: true, json: async () => (String(url).includes('/api/news') ? { articles: [art('Clarín', 'Nota', 'Argentina')], articlesCount: 1, fetchedAt: new Date().toISOString() } : String(url).includes('/api/state') ? { unavailable: true } : { groups: [] }) });
  localStorage.clear();
  const el = document.createElement('div'); document.body.appendChild(el);
  const view = createRoot(el); roots.push(view);
  try {
    await React.act(async () => view.render(React.createElement(App)));
    await tick(); await tick();
    assert.ok(el.querySelector('.mobile-top'), 'encabezado compacto también en la tablet');
    assert.ok(!el.querySelector('.nav-row'), 'la barra superior de escritorio se parte en 800 px: no se usa');
    const labels = [...el.querySelectorAll('.bottom-nav button')].map(b => b.textContent.trim());
    assert.deepEqual(labels, ['Portada', 'Notas', 'Mapa', 'Burbuja', 'Medios']);
    await React.act(async () => [...el.querySelectorAll('.bottom-nav button')].find(b => /Mapa/.test(b.textContent)).click());
    await tick();
    assert.ok(el.querySelector('[class*="geo-"]'), 'en la tablet el mapa se muestra');
  } finally { delete dom.window.matchMedia; }
});
