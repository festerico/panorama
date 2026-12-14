import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/translate.js';

function response() {
  return {
    statusCode: 200, body: null, headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    json(value) { this.body = value; return this; }
  };
}
async function invoke(body, ip) {
  const res = response();
  await handler({ method: 'POST', headers: { 'x-forwarded-for': ip }, socket: {}, body }, res);
  return res;
}

test('MyMemory is used as the free primary provider', async () => {
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ responseStatus: 200, responseData: { translatedText: 'El presidente habló.' } }), { status: 200 });
  try {
    const res = await invoke({ texts: ['The president spoke.'], sourceLanguage: 'en' }, 'test-primary');
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.engine, 'MyMemory (gratuito)');
    assert.equal(res.body.translations[0], 'El presidente habló.');
  } finally { globalThis.fetch = previousFetch; }
});

test('Apertium is attempted when MyMemory fails and publishes the language pair', async () => {
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async url => {
    const value = String(url);
    if (value.includes('mymemory')) return new Response('unavailable', { status: 503 });
    if (value.endsWith('/listPairs')) return new Response(JSON.stringify({ responseData: [{ sourceLanguage: 'eng', targetLanguage: 'spa' }] }), { status: 200 });
    return new Response(JSON.stringify({ responseStatus: 200, responseData: { translatedText: 'La conversación continúa.' } }), { status: 200 });
  };
  try {
    const res = await invoke({ texts: ['The conversation continues.'], sourceLanguage: 'en' }, 'test-fallback');
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.engine, 'Apertium (gratuito)');
    assert.equal(res.body.fallback, true);
  } finally { globalThis.fetch = previousFetch; }
});

test('if both free providers fail, the API returns a safe 503', async () => {
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async url => {
    const value = String(url);
    if (value.includes('mymemory')) return new Response('unavailable', { status: 503 });
    if (value.endsWith('/listPairs')) return new Response(JSON.stringify({ responseData: [] }), { status: 200 });
    return new Response('unavailable', { status: 503 });
  };
  try {
    const res = await invoke({ texts: ['A unique sentence for the outage test.'], sourceLanguage: 'en' }, 'test-outage');
    assert.equal(res.statusCode, 503);
    assert.equal(res.body.code, 'TRANSLATION_UNAVAILABLE');
    assert.match(res.body.error, /Se conserva el artículo original/);
  } finally { globalThis.fetch = previousFetch; }
});

test('translation status endpoint states that credentials and billing are not required', async () => {
  const res = response();
  await handler({ method: 'GET', headers: {}, socket: {} }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.credentialsRequired, false);
  assert.equal(res.body.billingRequired, false);
});
