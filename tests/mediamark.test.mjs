import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = root + 'tests/.mm.mjs';
await build({ entryPoints: [root + 'src/MediaMark.jsx'], bundle: true, format: 'esm', outfile: out, jsx: 'automatic', loader: { '.js': 'jsx' }, logLevel: 'error', external: ['react', 'react-dom', 'react/jsx-runtime'] });
const dom = new JSDOM('<div id="r"></div>', { url: 'http://localhost/' });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
const React = (await import('react')).default;
const { createRoot } = await import('react-dom/client');
const { MediaMark, OutletTag, initials, spectrumColor } = await import(out);

const mount = async node => { const el = document.createElement('div'); document.body.appendChild(el); const v = createRoot(el); await React.act(async () => v.render(node)); return { el, v }; };

test('iniciales: sin artículos ni preposiciones y con un tope de dos letras', () => {
  assert.equal(initials('The Wall Street Journal'), 'WS');
  assert.equal(initials('El País'), 'P');
  assert.equal(initials('Fox News'), 'FN');
  assert.equal(initials('Página/12'), 'P1');
  assert.equal(initials(''), '?');
});

test('ícono del medio: usa el servicio propio, el aro lleva el color de su orientación y, si falla, aparecen las iniciales', async () => {
  const { el, v } = await mount(React.createElement(MediaMark, { name: 'Clarín', size: 20 }));
  const img = el.querySelector('img');
  assert.match(img.getAttribute('src'), /^\/api\/logo\?domain=clarin\.com$/);
  assert.equal(el.querySelector('.mm').style.borderColor, 'rgb(142, 124, 195)', 'Clarín es centro: aro violeta');
  await React.act(async () => img.dispatchEvent(new dom.window.Event('error')));
  assert.equal(el.querySelector('img'), null, 'tras el error se dejan de pedir imágenes');
  assert.equal(el.querySelector('.mm b').textContent, 'C');
  v.unmount();
});

test('etiqueta del medio: nombre plano con su ícono, sin recuadro, y atenuada cuando no informó el dato', async () => {
  const { el } = await mount(React.createElement('div', null, React.createElement(OutletTag, { name: 'BBC News', strong: true }), React.createElement(OutletTag, { name: 'CNN', dim: true })));
  assert.equal(el.querySelectorAll('.outlet').length, 2);
  assert.ok(el.querySelector('.outlet.off'));
  assert.equal(el.querySelector('.outlet-name.strong').textContent, 'BBC News');
  assert.equal(spectrumColor('left'), '#c0504d');
  assert.equal(spectrumColor('inventado'), '#999');
});
