import test from 'node:test';
import assert from 'node:assert/strict';
import { allow, groqBudget, sameSiteOnly } from '../api/_guard.js';

const realFetch = globalThis.fetch;
const res = () => { const r = { headers: {}, setHeader(k, v) { r.headers[k] = v; }, status(c) { r.c = c; return r; }, json(d) { r.body = d; return r; }, end() { return r; } }; return r; };
const req = (ip, extra = {}) => ({ headers: { 'x-forwarded-for': ip, ...extra } });
const clean = () => { delete process.env.KV_REST_API_URL; delete process.env.KV_REST_API_TOKEN; delete process.env.UPSTASH_REDIS_REST_URL; delete process.env.UPSTASH_REDIS_REST_TOKEN; };

test('pedidos de otros sitios: se rechazan los de origen cruzado y pasan los propios o los directos', async () => {
  clean();
  for (const site of ['same-origin', 'none', undefined]) assert.equal(await allow(req('10.0.0.1', site ? { 'sec-fetch-site': site } : {}, ), res(), { name: 'x1', perMinute: 99 }), true, `debe pasar: ${site}`);
  const r = res();
  assert.equal(await allow(req('10.0.0.1', { 'sec-fetch-site': 'cross-site' }), r, { name: 'x1', perMinute: 99 }), false);
  assert.equal(r.c, 403);
  const r2 = res();
  assert.equal(sameSiteOnly(req('10.0.0.2', { 'sec-fetch-site': 'cross-site' }), r2), false);
  assert.equal(r2.c, 403);
  assert.equal(sameSiteOnly(req('10.0.0.2', { 'sec-fetch-site': 'same-origin' }), res()), true);
});

test('límite por minuto: corta al pasarse, avisa cuánto esperar y no afecta a otro visitante', async () => {
  clean();
  const now = Date.parse('2026-12-21T12:00:10Z');
  for (let i = 0; i < 3; i++) assert.equal(await allow(req('10.0.1.1'), res(), { name: 'm', perMinute: 3 }, now), true);
  const r = res();
  assert.equal(await allow(req('10.0.1.1'), r, { name: 'm', perMinute: 3 }, now), false);
  assert.equal(r.c, 429); assert.equal(r.headers['Retry-After'], '60'); assert.match(r.body.error, /Esperá un minuto/);
  assert.equal(await allow(req('10.0.1.2'), res(), { name: 'm', perMinute: 3 }, now), true, 'otro visitante no se ve afectado');
  assert.equal(await allow(req('10.0.1.1'), res(), { name: 'm', perMinute: 3 }, now + 61000), true, 'al minuto siguiente se habilita');
});

test('límite diario por visitante: corta aunque no haya ráfaga y se renueva al día siguiente', async () => {
  clean();
  const day1 = Date.parse('2026-12-21T09:00:00Z'), day2 = Date.parse('2026-12-22T09:00:00Z');
  for (let i = 0; i < 4; i++) assert.equal(await allow(req('10.0.2.1'), res(), { name: 'd', perMinute: 99, perDay: 4 }, day1 + i * 120000), true);
  const r = res();
  assert.equal(await allow(req('10.0.2.1'), r, { name: 'd', perMinute: 99, perDay: 4 }, day1 + 600000), false);
  assert.match(r.body.error, /límite diario/);
  assert.equal(await allow(req('10.0.2.1'), res(), { name: 'd', perMinute: 99, perDay: 4 }, day2), true);
});

test('tope diario global de Groq: se cuenta por unidades, corta con 429 y se renueva al día siguiente', async () => {
  clean();
  process.env.GROQ_DAILY_LIMIT = '5';
  const day1 = Date.parse('2026-12-23T09:00:00Z'), day2 = Date.parse('2026-12-24T09:00:00Z');
  try {
    await groqBudget(3, day1); await groqBudget(2, day1);
    await assert.rejects(() => groqBudget(1, day1), e => e.status === 429 && /tope diario/.test(e.message));
    await groqBudget(1, day2);
  } finally { delete process.env.GROQ_DAILY_LIMIT; }
});

test('con almacenamiento: los contadores se comparten, el vencimiento se fija una sola vez y, si falla, sigue el contador local', async () => {
  clean();
  process.env.KV_REST_API_URL = 'https://r'; process.env.KV_REST_API_TOKEN = 't';
  const store = new Map(), expires = [];
  globalThis.fetch = async (url, opts) => {
    const [cmd, key, arg] = JSON.parse(opts.body);
    if (cmd === 'INCRBY') { store.set(key, (store.get(key) || 0) + Number(arg)); return { ok: true, json: async () => ({ result: store.get(key) }) }; }
    if (cmd === 'EXPIRE') { expires.push(key); return { ok: true, json: async () => ({ result: 1 }) }; }
    throw new Error('comando no soportado');
  };
  try {
    const now = Date.parse('2026-12-25T10:00:00Z');
    for (let i = 0; i < 3; i++) await allow(req('10.0.3.1'), res(), { name: 'r', perMinute: 5 }, now);
    const keys = [...store.keys()].filter(k => k.includes(':rl:r:10.0.3.1'));
    assert.equal(store.get(keys[0]), 3, 'el contador vive en el almacenamiento');
    assert.equal(expires.filter(k => k === keys[0]).length, 1, 'el vencimiento se fija solo en el primer uso');
    globalThis.fetch = async () => { throw new Error('almacenamiento caído'); };
    const ok = [];
    for (let i = 0; i < 4; i++) ok.push(await allow(req('10.0.3.9'), res(), { name: 'caido', perMinute: 2 }, now));
    assert.deepEqual(ok, [true, true, false, false], 'sin almacenamiento sigue limitando en memoria');
  } finally { globalThis.fetch = realFetch; clean(); }
});

test('integración: analyze responde 429 al pasarse del límite y 403 a pedidos de otro sitio, sin gastar Groq', async () => {
  clean();
  process.env.GROQ_API_KEY = 'x'; process.env.GROQ_MODEL = 'm';
  let groqCalls = 0;
  globalThis.fetch = async () => { groqCalls++; return { ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify({ groups: [] }) } }] }) }; };
  try {
    const { default: analyze } = await import('../api/analyze.js');
    const call = async (headers) => { const r = res(); await analyze({ method: 'POST', headers, body: { mode: 'group', items: [{ title: 'a' }, { title: 'b' }] } }, r); return r; };
    const cross = await call({ 'x-forwarded-for': '10.0.4.1', 'sec-fetch-site': 'cross-site' });
    assert.equal(cross.c, 403); assert.equal(groqCalls, 0, 'un pedido de otro sitio no llega a Groq');
    let last;
    for (let i = 0; i < 21; i++) last = await call({ 'x-forwarded-for': '10.0.4.2' });
    assert.equal(last.c, 429, 'a partir del pedido 21 en el mismo minuto se corta');
    assert.equal(groqCalls, 20, 'solo se gastaron los 20 permitidos');
  } finally { globalThis.fetch = realFetch; delete process.env.GROQ_API_KEY; delete process.env.GROQ_MODEL; }
});
