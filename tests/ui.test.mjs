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
  assert.ok(!el3.querySelector('.cross-note'));
});

test('lectura en niveles: la tarjeta trae "en común / difieren" y el detalle abre con "En un minuto" y los datos plegados', async () => {
  localStorage.clear();
  const when = h => new Date(Date.now() - h * 36e5).toISOString();
  const arts = ['Clarín', 'Página/12', 'La Nación'].map((s, i) => ({ ...art(s, 'Hecho ' + i), pubDate: when(i + 1) }));
  const groups = [{ title: 'Reforma laboral', topic: 'politics', articles: arts, brief: { common: 'Se aprobó la reforma.', differ: 'Clarín destaca a los gobernadores y Página/12 el paro.' } }];
  globalThis.fetch = async url => ({ ok: true, json: async () => (String(url).includes('/api/state') ? { at: Date.now(), groups } : {}) });
  let el = document.createElement('div'); document.body.appendChild(el);
  let view = createRoot(el);
  await React.act(async () => view.render(React.createElement(CrossView, { articles: arts, loading: false, error: '', onOpen() {} })));
  await tick(); await tick();
  assert.match(el.querySelector('.cross-brief').textContent, /En común: Se aprobó la reforma\./);
  assert.match(el.querySelector('.cross-brief').textContent, /Difieren: Clarín destaca a los gobernadores/);

  const claims = Array.from({ length: 7 }, (_, k) => ({ claim: 'dato ' + k, support: k === 0 ? { 0: 'a', 1: 'a', 2: 'a' } : k === 1 ? { 1: 'a' } : { 0: 'a', 2: 'a' } }));
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ claims, texts: [{ terms: 'lo llama ajuste' }, { terms: 'lo llama ajuste brutal' }, { terms: 'lo llama reforma' }] }) });
  el = document.createElement('div'); document.body.appendChild(el);
  view = createRoot(el);
  await React.act(async () => view.render(React.createElement(Framing, { articles: arts })));
  await tick();
  const minute = el.querySelector('.cross-minute');
  assert.ok(minute, 'resumen de un minuto');
  assert.match(minute.textContent, /Lo que reconocen medios de posiciones distintas: dato 0/, 'con medios de lados distintos, el piso común es lo primero');
  assert.match(minute.textContent, /Solo|Lo que informa un solo medio/);
  assert.match(minute.textContent, /Cómo lo nombran/);
  assert.equal(el.querySelectorAll('.cross-claims > li').length, 5, 'cinco datos visibles al principio');
  await React.act(async () => el.querySelector('.cross-more').click());
  assert.equal(el.querySelectorAll('.cross-claims > li').length, 7);
});

test('orden de la portada: un hecho muy cubierto pero viejo no tapa a uno reciente casi igual de cubierto', async () => {
  localStorage.clear();
  const at = h => new Date(Date.now() - h * 36e5).toISOString();
  const mk = (title, hours, sources) => ({ title, topic: 'politics', articles: sources.map((s, i) => ({ ...art(s, title + i), pubDate: at(hours + i * 0.1) })) });
  const groups = [mk('Hecho viejo con cinco medios', 70, ['A1', 'A2', 'A3', 'A4', 'A5']), mk('Hecho de hoy con cuatro medios', 2, ['B1', 'B2', 'B3', 'B4'])];
  globalThis.fetch = async url => ({ ok: true, json: async () => (String(url).includes('/api/state') ? { at: Date.now(), groups } : {}) });
  const el = document.createElement('div'); document.body.appendChild(el);
  const view = createRoot(el);
  await React.act(async () => view.render(React.createElement(CrossView, { articles: [art('A1', 'x')], loading: false, error: '', onOpen() {} })));
  await tick(); await tick();
  assert.match(el.querySelector('.cross-lead').textContent, /Hecho de hoy con cuatro medios/);
});

test('portada: la pestaña Argentina muestra hechos sobre Argentina y Internacional el resto, sin importar de qué país es el medio', async () => {
  localStorage.clear();
  const at = h => new Date(Date.now() - h * 36e5).toISOString();
  const note = (source, title, entities) => ({ ...art(source, title), entities, pubDate: at(1) });
  const groups = [
    { title: 'Milei firma un decreto sobre importaciones', topic: 'politics', articles: [note('Clarín', 'Milei firmó el decreto', []), note('Página/12', 'Decreto de Milei', []), note('The Guardian', 'Milei signs decree', [])] },
    { title: 'Terremoto en el noroeste de China', topic: 'politics', articles: [note('Clarín', 'Sismo en China', [{ name: 'China' }]), note('La Nación', 'Terremoto en China', [{ name: 'China' }]), note('Infobae', 'Sismo en China deja muertos', [{ name: 'China' }])] }
  ];
  globalThis.fetch = async url => ({ ok: true, json: async () => (String(url).includes('/api/state') ? { at: Date.now(), groups } : {}) });
  const el = document.createElement('div'); document.body.appendChild(el);
  const view = createRoot(el);
  await React.act(async () => view.render(React.createElement(CrossView, { articles: [art('Clarín', 'x')], loading: false, error: '', onOpen() {} })));
  await tick(); await tick();
  const visible = () => [...el.querySelectorAll('.cross-story button')].map(b => b.textContent);
  const press = async label => React.act(async () => [...el.querySelectorAll('.cross-tabs button')].find(b => b.textContent === label).click());
  await React.act(async () => [...el.querySelectorAll('.cross-tabs button')].find(b => b.textContent === 'Todos los temas').click());
  await press('Todo'); assert.equal(visible().length, 2);
  await press('Argentina'); assert.deepEqual(visible(), ['Milei firma un decreto sobre importaciones']);
  await press('Internacional'); assert.deepEqual(visible(), ['Terremoto en el noroeste de China']);
});

test('panorama por posición: tres columnas con lo que destaca cada lado, y un aviso claro cuando un lado no cubrió el hecho', async () => {
  localStorage.clear();
  const claims = [{ claim: 'dato común', support: { 0: 'a', 1: 'a', 2: 'a' } }, { claim: 'dato solo del centro', support: { 1: 'a' } }, { claim: 'dato que la izquierda no menciona', support: { 1: 'a', 2: 'a' } }];
  const texts = [{ focus: 'destaca el costo social' }, { focus: 'destaca el acuerdo político' }, { focus: 'destaca el efecto fiscal' }];
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ claims, texts }) });
  let el = document.createElement('div'); document.body.appendChild(el);
  let view = createRoot(el);
  await React.act(async () => view.render(React.createElement(Framing, { articles: [art('Página/12', 'a'), art('Clarín', 'b'), art('La Nación', 'c')] })));
  await tick();
  const cols = [...el.querySelectorAll('.cross-side-col')];
  assert.equal(cols.length, 3);
  assert.deepEqual(cols.map(c => c.querySelector('h4').textContent), ['Izquierda y centroizquierda', 'Centro', 'Derecha y centroderecha']);
  assert.match(cols[0].textContent, /Página\/12/); assert.match(cols[0].textContent, /destaca el costo social/);
  assert.match(cols[1].textContent, /Solo lo cuenta este lado/); assert.match(cols[1].textContent, /dato solo del centro/);
  assert.match(cols[0].textContent, /No lo menciona/); assert.match(cols[0].textContent, /dato que la izquierda no menciona/);
  assert.match(el.querySelector('.cross-sides-note').textContent, /no significa que tenga el mismo respaldo/);

  el = document.createElement('div'); document.body.appendChild(el);
  view = createRoot(el);
  await React.act(async () => view.render(React.createElement(Framing, { articles: [art('Página/12', 'a'), art('El Destape', 'b'), art('Clarín', 'c')] })));
  await tick();
  const empty = el.querySelector('.cross-side-col.empty');
  assert.ok(empty, 'la derecha no cubrió el hecho');
  assert.match(empty.textContent, /Derecha y centroderecha/);
  assert.match(empty.textContent, /Ningún medio de este lado cubrió el hecho/);
});

test('punto ciego y burbuja: la tarjeta avisa lo que solo cubre un lado y lo que tus medios no cubrieron', async () => {
  localStorage.clear();
  localStorage.setItem('panorama:mis-medios', JSON.stringify(['Infobae', 'TN']));
  const at = h => new Date(Date.now() - h * 36e5).toISOString();
  const mk = (title, sources) => ({ title, topic: 'politics', articles: sources.map((s, i) => ({ ...art(s, title + i), pubDate: at(i + 1) })) });
  const groups = [mk('Hecho que solo cubre un lado', ['Página/12', 'El Destape', 'RFI Español']), mk('Hecho que tus medios no cubrieron', ['Página/12', 'Clarín', 'La Nación']), mk('Hecho que tus medios cubren desde un lado', ['Infobae', 'La Nación', 'Página/12']), mk('Hecho cubierto por todos', ['Infobae', 'TN', 'RFI Español'])];
  globalThis.fetch = async url => ({ ok: true, json: async () => (String(url).includes('/api/state') ? { at: Date.now(), groups } : {}) });
  const el = document.createElement('div'); document.body.appendChild(el);
  const view = createRoot(el);
  await React.act(async () => view.render(React.createElement(CrossView, { articles: [art('Clarín', 'x')], loading: false, error: '', onOpen() {} })));
  await tick(); await tick();
  const card = t => [...el.querySelectorAll('.cross-story')].find(a => a.querySelector('button')?.textContent === t);
  assert.match(card('Hecho que solo cubre un lado').querySelector('.cross-blind').textContent, /Punto ciego: solo lo cubren medios de la izquierda o el centroizquierda/);
  assert.match(el.textContent, /Fuera de tu burbuja/);
  assert.match(card('Hecho que tus medios no cubrieron').querySelector('.cross-bubble').textContent, /ninguno de tus medios lo cubrió/);
  const oneSide = card('Hecho que tus medios cubren desde un lado');
  assert.ok(!oneSide.querySelector('.cross-blind'), 'tiene dos lados: no es punto ciego');
  assert.ok(!card('Hecho cubierto por todos').querySelector('.cross-bubble'), 'sus medios cubren el hecho desde dos posiciones: no hay aviso');
  assert.match(oneSide.querySelector('.cross-bubble').textContent, /Tus medios lo cubren desde la derecha o la centroderecha/, 'Infobae es el único de sus medios en ese hecho y hay otras posiciones');
});

test('mis medios: se eligen en el panel, se guardan en el navegador y activan los avisos', async () => {
  localStorage.clear();
  const at = h => new Date(Date.now() - h * 36e5).toISOString();
  const groups = [{ title: 'Hecho sin tus medios', topic: 'politics', articles: ['Página/12', 'Clarín', 'La Nación'].map((s, i) => ({ ...art(s, 'h' + i), pubDate: at(i + 1) })) }, { title: 'Otro hecho', topic: 'politics', articles: ['BBC News', 'CNN', 'Wired'].map((s, i) => ({ ...art(s, 'o' + i), pubDate: at(i + 1) })) }];
  globalThis.fetch = async url => ({ ok: true, json: async () => (String(url).includes('/api/state') ? { at: Date.now(), groups } : {}) });
  const el = document.createElement('div'); document.body.appendChild(el);
  const view = createRoot(el);
  await React.act(async () => view.render(React.createElement(CrossView, { articles: [art('Clarín', 'x')], loading: false, error: '', onOpen() {} })));
  await tick(); await tick();
  assert.doesNotMatch(el.textContent, /Fuera de tu burbuja/, 'sin medios elegidos no hay avisos');
  await React.act(async () => [...el.querySelectorAll('.cross-tabs button')].find(b => b.textContent === 'Elegir temas').click());
  const box = [...el.querySelectorAll('.cross-mine-grid label')].find(l => l.textContent.includes('Infobae')).querySelector('input');
  await React.act(async () => box.click());
  assert.deepEqual(JSON.parse(localStorage.getItem('panorama:mis-medios')), ['Infobae']);
  assert.match(el.textContent, /Mis medios habituales \(1\)/);
  await tick();
  assert.match(el.textContent, /Fuera de tu burbuja/, 'ahora la app muestra lo que Infobae no cubrió');
});

test('en un minuto: prioriza los datos que reconocen medios de posiciones distintas', async () => {
  localStorage.clear();
  const claims = [{ claim: 'dato reconocido por ambos lados', support: { 0: 'a', 1: 'a' } }, { claim: 'dato solo de un lado', support: { 0: 'a' } }];
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ claims, texts: [] }) });
  const el = document.createElement('div'); document.body.appendChild(el);
  const view = createRoot(el);
  await React.act(async () => view.render(React.createElement(Framing, { articles: [art('Página/12', 'a'), art('La Nación', 'b'), art('Wired', 'c')] })));
  await tick();
  assert.match(el.querySelector('.cross-minute').textContent, /Lo que reconocen medios de posiciones distintas: dato reconocido por ambos lados/);
});

test('detalle con tus medios: lo que no mencionan y lo que solo informan, con la advertencia de que no prueba omisión', async () => {
  localStorage.clear();
  localStorage.setItem('panorama:mis-medios', JSON.stringify(['Infobae']));
  const claims = [{ claim: 'dato que todos informan', support: { 0: 'a', 1: 'a', 2: 'a' } }, { claim: 'dato que tus medios no mencionan', support: { 1: 'a', 2: 'a' } }, { claim: 'dato solo de tus medios', support: { 0: 'a' } }];
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ claims, texts: [] }) });
  let el = document.createElement('div'); document.body.appendChild(el);
  let view = createRoot(el);
  await React.act(async () => view.render(React.createElement(Framing, { articles: [art('Infobae', 'a'), art('Página/12', 'b'), art('La Nación', 'c')] })));
  await tick();
  const box = el.querySelector('.cross-mine-contrast');
  assert.ok(box);
  assert.match(box.textContent, /Lo que tus medios no mencionan y informan otros/);
  assert.match(box.textContent, /dato que tus medios no mencionan/);
  assert.match(box.textContent, /Lo que solo informan tus medios/);
  assert.match(box.textContent, /dato solo de tus medios/);
  assert.match(box.textContent, /no prueba que lo haya omitido a propósito/);
  assert.match(el.textContent, /tu medio/, 'el medio propio se marca en el panorama');

  el = document.createElement('div'); document.body.appendChild(el);
  view = createRoot(el);
  await React.act(async () => view.render(React.createElement(Framing, { articles: [art('Página/12', 'b'), art('La Nación', 'c'), art('Clarín', 'd')] })));
  await tick();
  assert.match(el.querySelector('.cross-mine-contrast').textContent, /Ninguno de tus medios habituales cubrió este hecho/);

  localStorage.clear();
  el = document.createElement('div'); document.body.appendChild(el);
  view = createRoot(el);
  await React.act(async () => view.render(React.createElement(Framing, { articles: [art('Página/12', 'b'), art('La Nación', 'c'), art('Clarín', 'd')] })));
  await tick();
  assert.ok(!el.querySelector('.cross-mine-contrast'), 'sin medios elegidos no aparece');
});
