import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = root + 'tests/.bubble.mjs';
await build({ entryPoints: [root + 'src/Bubble.jsx'], bundle: true, format: 'esm', outfile: out, jsx: 'automatic', loader: { '.js': 'jsx' }, logLevel: 'error', external: ['react', 'react-dom', 'react/jsx-runtime'] });
const dom = new JSDOM('<div id="r"></div>', { url: 'http://localhost/' });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, localStorage: dom.window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
const React = (await import('react')).default;
const { createRoot } = await import('react-dom/client');
const { BubbleView } = await import(out);

const at = h => new Date(Date.now() - h * 36e5).toISOString();
const group = (title, ...sources) => ({ title, topic: 'politics', articles: sources.map((source, i) => ({ source, title: `${title} ${i}`, link: `https://x/${title}${i}`, pubDate: at(i + 1), summary: '' })) });
const groups = [
  group('Hecho que tus medios no cubrieron', 'Página/12', 'Clarín', 'La Nación'),
  group('Hecho que ves desde un solo lado', 'Infobae', 'Página/12', 'RFI Español'),
  group('Hecho que ves desde dos posiciones', 'Página/12', 'Infobae', 'TN'),
  group('Hecho poco cubierto', 'Página/12', 'La Nación')
];
const mount = async props => { const el = document.createElement('div'); document.body.appendChild(el); const view = createRoot(el); await React.act(async () => view.render(React.createElement(BubbleView, { onOpen() {}, onMineChange() {}, ...props }))); return el; };

test('sin medios elegidos: explica para qué sirve, abre el selector y no afirma nada', async () => {
  const el = await mount({ groups, mine: [] });
  assert.match(el.textContent, /Elegí los medios que leés seguido/);
  assert.ok(el.querySelector('.cross-mine[open]'), 'el selector arranca abierto');
  assert.ok(!el.querySelector('.bubble-stats'), 'sin medios no hay estadísticas');
  assert.match(el.querySelector('.bubble-privacy').textContent, /No se envía a ningún servidor/);
});

test('con medios elegidos: dieta, balance de hoy y listas, con las cuentas correctas', async () => {
  const el = await mount({ groups, mine: ['Infobae', 'TN'] });
  const diet = el.querySelector('[aria-label="De dónde viene lo que leés"]').textContent;
  assert.match(diet, /Tus 2 medios: 1 de centro, 1 de derecha o centroderecha/);
  assert.match(diet, /Ninguno se ubica en la izquierda o el centroizquierda/);
  assert.match(diet, /describe a tus medios, no a vos/);
  const stats = [...el.querySelectorAll('.bubble-stats strong')].map(n => n.textContent);
  assert.deepEqual(stats, ['2', '1', '1'], 'dos ausentes (uno de solo dos medios), uno de un solo lado y uno equilibrado');
  assert.match(el.textContent, /De 4 hechos cubiertos por al menos dos medios/);
  assert.match(el.textContent, /Los de solo dos medios son de cobertura limitada/);
  assert.match(el.querySelector('[aria-label="Lo que tus medios no cubrieron"]').textContent, /Hecho que tus medios no cubrieron/);
  assert.match(el.querySelector('[aria-label="Lo que tus medios no cubrieron"]').textContent, /no prueba que lo hayan ocultado/);
  assert.match(el.querySelector('[aria-label="Lo que ves desde un solo lado"]').textContent, /Hecho que ves desde un solo lado/);
  assert.match(el.querySelector('[aria-label="Lo que ves desde un solo lado"]').textContent, /Los otros lados también tienen sus puntos ciegos/);
});

test('contraste: cada hecho de un solo lado muestra cómo lo titula cada posición, con los titulares reales', async () => {
  const read = [];
  const el = await mount({ groups, mine: ['Infobae', 'TN'], onRead: a => read.push(a.source) });
  const box = el.querySelector('[aria-label="Lo que ves desde un solo lado"] .bubble-contrast');
  assert.match(box.textContent, /Así lo titula cada uno/);
  assert.match(box.textContent, /Tus medios/);
  assert.match(box.textContent, /Otra posición: Izquierda y centroizquierda/);
  assert.match(box.textContent, /Hecho que ves desde un solo lado 1/, 'el titular de Página/12 tal cual');
  assert.match(box.textContent, /sin resumir/);
  await React.act(async () => [...box.querySelectorAll('button.linklike')].find(b => /solo lado 1/.test(b.textContent)).click());
  assert.deepEqual(read, ['Página/12'], 'el titular abre la lectura de esa nota');
});

test('hechos que tus medios no cubrieron: muestran cómo los titula cada posición, sin columna de tus medios', async () => {
  const el = await mount({ groups, mine: ['Infobae', 'TN'] });
  const box = el.querySelector('[aria-label="Lo que tus medios no cubrieron"] .bubble-contrast');
  assert.ok(box);
  assert.doesNotMatch(box.textContent, /Tus medios/);
  assert.match(box.textContent, /Izquierda y centroizquierda/);
  assert.match(box.textContent, /Centro/);
});

test('contracara: muestra lo que solo cubren medios de tu lado y aclara que los puntos ciegos no son de un solo lado', async () => {
  const own = [group('Hecho solo de tu lado', 'Infobae', 'La Nación', 'La Derecha Diario'), group('Hecho solo del otro lado', 'Página/12', 'El Destape', 'La Izquierda Diario')];
  const el = await mount({ groups: own, mine: ['Infobae'] });
  const sec = el.querySelector('[aria-label="Lo que cubre tu lado y el otro no"]');
  assert.ok(sec);
  assert.match(sec.textContent, /Hecho solo de tu lado/);
  assert.doesNotMatch(sec.textContent, /Hecho solo del otro lado/);
  assert.match(sec.textContent, /no son solo de un lado/);
  const none = await mount({ groups: [group('Hecho equilibrado', 'Infobae', 'Página/12', 'La Nación')], mine: ['Infobae'] });
  assert.ok(!none.querySelector('[aria-label="Lo que cubre tu lado y el otro no"]'));
});

test('borrar mis datos: pide confirmación, limpia el navegador y vacía la selección', async () => {
  localStorage.setItem('panorama:mis-medios', '["Infobae"]'); localStorage.setItem('panorama:favoritos', '["war"]'); localStorage.setItem('pan4:frame:x', '{}'); localStorage.setItem('ajeno', 'se conserva');
  const cleared = [];
  const el = await mount({ groups, mine: ['Infobae'], onMineChange: l => cleared.push(l) });
  await React.act(async () => el.querySelector('.bubble-privacy button').click());
  assert.match(el.querySelector('.bubble-privacy').textContent, /¿Borrar tus medios/);
  assert.equal(localStorage.getItem('panorama:mis-medios'), '["Infobae"]', 'todavía no se borró nada');
  await React.act(async () => [...el.querySelectorAll('.bubble-privacy button')].find(b => /Sí, borrar/.test(b.textContent)).click());
  assert.equal(localStorage.getItem('panorama:mis-medios'), null);
  assert.equal(localStorage.getItem('pan4:frame:x'), null);
  assert.equal(localStorage.getItem('ajeno'), 'se conserva', 'no toca datos que no son de la app');
  assert.deepEqual(cleared, [[]]);
});

test('cobertura limitada: un hecho de dos medios entra en la burbuja y la tarjeta lo marca', async () => {
  const el = await mount({ groups, mine: ['Infobae', 'TN'] });
  const limited = [...el.querySelectorAll('.cross-story')].find(a => /Hecho poco cubierto/.test(a.textContent));
  assert.ok(limited, 'aparece en "no cubrieron"');
  assert.match(limited.querySelector('.cross-limited').textContent, /Cobertura limitada: 2 medios/);
});

test('lo ya equilibrado también se lista, para que la sección no quede vacía', async () => {
  const el = await mount({ groups, mine: ['Infobae', 'TN'] });
  const sec = el.querySelector('[aria-label="Lo que ya ves desde más de una posición"]');
  assert.ok(sec);
  assert.match(sec.textContent, /Hecho que ves desde dos posiciones/);
});

test('siempre hay algo para leer: notas recientes de otras posiciones, sin depender de la agrupación', async () => {
  const read = [];
  const arts = [
    { source: 'Página/12', title: 'Nota de izquierda 1', link: 'l1', pubDate: at(1), language: 'es' },
    { source: 'El Destape', title: 'Nota de izquierda 2', link: 'l2', pubDate: at(2), language: 'es' },
    { source: 'La Nación', title: 'Nota de derecha', link: 'r1', pubDate: at(3), language: 'es' },
    { source: 'Infobae', title: 'Nota de un medio tuyo', link: 'm1', pubDate: at(1), language: 'es' },
    { source: 'Wired', title: 'Nota de izquierda en inglés', link: 'l3', pubDate: at(4), language: 'en' }
  ];
  const el = await mount({ groups: [], articles: arts, mine: ['Infobae', 'TN'], status: 'Buscando coincidencias entre medios…', onRead: a => read.push(a.link) });
  assert.match(el.querySelector('.bubble-why').textContent, /La portada todavía no agrupó hechos \(Buscando coincidencias/, 'explica por qué no hay hechos');
  const sec = el.querySelector('[aria-label="Qué destacan hoy otras posiciones"]');
  assert.ok(sec, 'la sección de otras posiciones aparece aunque no haya grupos');
  assert.match(sec.textContent, /Izquierda y centroizquierda/);
  assert.doesNotMatch(sec.textContent, /Derecha y centroderecha/, 'Infobae ya cubre la derecha');
  assert.doesNotMatch(sec.textContent, /Nota de derecha/);
  assert.doesNotMatch(sec.textContent, /Nota de un medio tuyo/, 'no repite los medios que ya leés');
  assert.doesNotMatch(sec.textContent, /\bCentro\b/, 'Infobae y TN ya cubren la derecha y el centro: no se repiten esas posiciones');
  await React.act(async () => [...sec.querySelectorAll('button.linklike')].find(b => /izquierda 1/.test(b.textContent)).click());
  assert.deepEqual(read, ['l1'], 'el titular abre la lectura');
});

test('si tus medios ya cubren las tres posiciones no se muestra la sección de otras posiciones', async () => {
  const el = await mount({ groups: [], articles: [{ source: 'Página/12', title: 'x', link: 'a', pubDate: at(1) }], mine: ['Página/12', 'Clarín', 'La Nación'] });
  assert.ok(!el.querySelector('[aria-label="Qué destacan hoy otras posiciones"]'));
});
