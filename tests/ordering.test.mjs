import test from 'node:test';
import assert from 'node:assert/strict';
import { orderFeed } from '../src/ordering.js';

const now = Date.parse('2026-12-16T15:00:00Z');
const at = (min, source, title = `${source}-${min}`) => ({ source, title, pubDate: new Date(now - min * 60000).toISOString() });

test('orden: lo más nuevo primero', () => {
  const out = orderFeed([at(90, 'A'), at(5, 'B'), at(45, 'C')], { now });
  assert.deepEqual(out.map(a => a.source), ['B', 'C', 'A']);
});

test('orden: una tanda de un mismo medio con la misma hora se alterna con los demás', () => {
  // Caso de la captura: Infobae sella todo a la misma hora y llena el listado.
  const feed = [at(2, 'Infobae', 'i1'), at(2, 'Infobae', 'i2'), at(2, 'Infobae', 'i3'), at(4, 'La Nación', 'n1'), at(4, 'Clarín', 'c1')];
  const out = orderFeed(feed, { now }).map(a => a.title);
  assert.equal(out[0], 'i1');
  assert.notEqual(out[1], 'i2', 'no deben salir dos del mismo medio seguidas mientras haya otros en la ventana');
  assert.deepEqual([...out].sort(), ['c1', 'i1', 'i2', 'i3', 'n1']);
});

test('orden: fuera de la ventana se respeta la cronología estricta', () => {
  const out = orderFeed([at(1, 'A', 'a1'), at(2, 'A', 'a2'), at(120, 'B', 'b1'), at(121, 'B', 'b2')], { now, windowMin: 15 }).map(a => a.title);
  assert.deepEqual(out, ['a1', 'a2', 'b1', 'b2']);
});

test('orden: fecha futura cuenta como ahora y sin fecha va al final; no modifica la lista original', () => {
  const future = { source: 'X', title: 'futuro', pubDate: new Date(now + 5 * 3600000).toISOString() };
  const nodate = { source: 'Y', title: 'sin fecha' }, bad = { source: 'Z', title: 'rota', pubDate: 'no es fecha' };
  const input = [nodate, at(30, 'B'), future, bad];
  const copy = [...input];
  const out = orderFeed(input, { now }).map(a => a.title);
  assert.equal(out[0], 'futuro');
  assert.deepEqual(out.slice(-2).sort(), ['rota', 'sin fecha']);
  assert.deepEqual(input, copy);
});
