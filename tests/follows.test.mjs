import test from 'node:test';
import assert from 'node:assert/strict';
import { createFollowStore, localBackend, mergeFollows, remoteBackend, DEFAULT_TOPICS } from '../src/followStore.js';

const memory = (seed = {}) => { const m = { ...seed }; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, m }; };

test('seguimiento: sin nada guardado arranca con los temas por defecto', () => {
  const store = createFollowStore(localBackend(memory()));
  assert.deepEqual(store.get().topics, DEFAULT_TOPICS);
  assert.deepEqual(store.get().keywords, []);
});

test('seguimiento: guarda y recupera temas y palabras en las claves históricas', () => {
  const st = memory();
  const store = createFollowStore(localBackend(st));
  store.setTopics(['economy', 'entertainment']);
  store.addKeyword({ label: 'aranceles', terms: ['aranceles', 'tariffs'] });
  store.addKeyword({ label: 'aranceles', terms: ['otra'] }); // repetida: se ignora
  assert.deepEqual(JSON.parse(st.m['panorama:favoritos']), ['economy', 'entertainment']);
  assert.deepEqual(JSON.parse(st.m['panorama:palabras']).map(k => k.label), ['aranceles']);
  const again = createFollowStore(localBackend(st)); // "recarga de la página"
  assert.deepEqual(again.get().topics, ['economy', 'entertainment']);
  assert.deepEqual(again.get().keywords[0].terms, ['aranceles', 'tariffs']);
  again.removeKeyword('aranceles');
  assert.deepEqual(createFollowStore(localBackend(st)).get().keywords, []);
});

test('seguimiento: lo que ya tenían guardado los lectores (versión 4.10) se conserva', () => {
  const st = memory({ 'panorama:favoritos': '["health"]', 'panorama:palabras': '[{"label":"IA","terms":["IA","AI"]}]' });
  const data = createFollowStore(localBackend(st)).get();
  assert.deepEqual(data.topics, ['health']);
  assert.equal(data.keywords[0].label, 'IA');
});

test('seguimiento: datos dañados no rompen nada', () => {
  const st = memory({ 'panorama:favoritos': '{roto', 'panorama:palabras': '"x"' });
  const data = createFollowStore(localBackend(st)).get();
  assert.deepEqual(data.topics, DEFAULT_TOPICS);
  assert.deepEqual(data.keywords, []);
});

test('seguimiento: un backend asincrónico (base de datos) se fusiona con lo local sin perder nada', async () => {
  let saved = null;
  const remote = { read: async () => ({ topics: ['sports'], keywords: [{ label: 'Milei', terms: ['Milei'] }], updatedAt: 5 }), write: async d => { saved = d; } };
  const store = createFollowStore(remote);
  const seen = []; store.subscribe(d => seen.push(d));
  store.get(); await new Promise(r => setTimeout(r, 5));
  assert.ok(store.get().topics.includes('sports'));
  assert.equal(store.get().keywords[0].label, 'Milei');
  store.addKeyword({ label: 'dólar', terms: ['dólar'] });
  assert.deepEqual(saved.keywords.map(k => k.label), ['Milei', 'dólar']);
});

test('seguimiento: mergeFollows une temas y palabras de ambas copias', () => {
  const m = mergeFollows({ topics: ['a'], keywords: [{ label: 'x', terms: ['x'] }], updatedAt: 1 }, { topics: ['b'], keywords: [{ label: 'X', terms: ['x', 'ex'] }, { label: 'y', terms: ['y'] }], updatedAt: 9 });
  assert.deepEqual(m.topics.sort(), ['a', 'b']);
  assert.deepEqual(m.keywords.map(k => k.label.toLowerCase()).sort(), ['x', 'y']);
  assert.equal(m.updatedAt, 9);
});

test('seguimiento: el backend remoto manda el identificador del dispositivo y la forma de datos acordada', async () => {
  const calls = [];
  const backend = remoteBackend({ id: 'dev-1', fetchImpl: async (url, opts = {}) => { calls.push({ url, ...opts }); return { ok: true, json: async () => ({ topics: ['economy'], keywords: [] }) }; } });
  const data = await backend.read();
  await backend.write({ version: 1, topics: ['economy'], keywords: [], updatedAt: 1 });
  assert.deepEqual(data.topics, ['economy']);
  assert.equal(calls[1].method, 'PUT');
  assert.equal(calls[1].headers['X-Device-Id'], 'dev-1');
});
