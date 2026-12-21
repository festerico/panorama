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
  assert.deepEqual(stats, ['1', '1', '1'], 'uno ausente, uno de un solo lado, uno equilibrado; el poco cubierto no cuenta');
  assert.match(el.textContent, /De 3 hechos cubiertos por al menos tres medios/);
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
