// La barra de orientación debe contar todos los medios, incluidos agencias, públicos y estatales.
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { profileFor } from '../src/mediaProfiles.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = root + 'tests/.sp.mjs';
await build({ entryPoints: [root + 'src/CrossView.jsx'], bundle: true, format: 'esm', outfile: out, jsx: 'automatic', loader: { '.js': 'jsx' }, logLevel: 'error', external: ['react', 'react-dom', 'react/jsx-runtime'] });
const dom = new JSDOM('<div id="r"></div>', { url: 'http://localhost/' });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, localStorage: dom.window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
const React = (await import('react')).default;
const { createRoot } = await import('react-dom/client');
const { CrossView } = await import(out);

const art = (source, title) => ({ source, title, link: 'https://x/' + title, country: 'x', topics: [], pubDate: new Date().toISOString() });
const wait = ms => new Promise(r => setTimeout(r, ms));

test('barra de orientación: la suma por categoría coincide con el total de medios', async () => {
  const sources = ['Clarín', 'BBC News', 'Reuters', 'RT'];
  assert.deepEqual(sources.map(s => profileFor(s).spectrum), ['center', 'institutional', 'agency', 'state']);
  const groups = [{ title: 'Hecho', topic: 'war', articles: sources.map((s, i) => art(s, 't' + i)) }];
  globalThis.fetch = async url => ({ ok: true, json: async () => (String(url).includes('state') ? { at: Date.now(), groups } : {}) });
  const view = createRoot(document.getElementById('r'));
  await React.act(async () => view.render(React.createElement(CrossView, { articles: [art('Clarín', 'a')], loading: false, error: '', onOpen() {} })));
  await React.act(async () => { await wait(40); });
  const line = document.querySelector('.cross-story small').textContent;
  assert.match(line, /^4 medios/);
  const counts = [...line.matchAll(/(\d+)(?= ·|$)/g)].map(m => +m[1]);
  const labels = line.split(' · ').slice(1);
  assert.equal(labels.reduce((n, l) => n + +l.match(/(\d+)$/)[1], 0), 4, `las categorías deben sumar 4: ${line}`);
  for (const name of ['Agencias', 'Públicos', 'Estatales']) assert.match(line, new RegExp(name));
});
