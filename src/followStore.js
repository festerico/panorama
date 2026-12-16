// Seguimiento del lector: temas favoritos y palabras seguidas.
//
// Hoy se guarda en el navegador (por dispositivo). Todo el acceso pasa por un "backend" con dos funciones, `read()` y
// `write(data)`, así que sumar una base de datos más adelante es cambiar el backend, no la interfaz. Ver docs/DB.md.
//
// Forma de los datos (versión 1):
//   { version: 1, topics: ['economy', ...], keywords: [{ label, terms: [...], createdAt }], updatedAt }
import { useEffect, useState } from 'react';

export const DEFAULT_TOPICS = ['politics', 'war', 'geopolitics', 'economy', 'technology'];
// Claves históricas: se mantienen para no perder lo que ya guardaron los lectores.
const KEYS = { topics: 'panorama:favoritos', keywords: 'panorama:palabras', device: 'panorama:dispositivo' };

const clean = (data = {}) => ({
  version: 1,
  topics: Array.isArray(data.topics) ? data.topics.filter(t => typeof t === 'string') : DEFAULT_TOPICS,
  keywords: (Array.isArray(data.keywords) ? data.keywords : []).filter(k => k && k.label && Array.isArray(k.terms)),
  updatedAt: data.updatedAt || 0
});

// Backend actual: localStorage (sincrónico). Acepta otro `storage` para pruebas.
export function localBackend(storage = globalThis.localStorage) {
  const get = key => { try { return JSON.parse(storage.getItem(key)); } catch { return null; } };
  return {
    read() {
      const topics = get(KEYS.topics);
      return clean({ topics: Array.isArray(topics) ? topics : undefined, keywords: get(KEYS.keywords) || [], updatedAt: Number(get('panorama:seguimiento:at')) || 0 });
    },
    write(data) {
      try {
        storage.setItem(KEYS.topics, JSON.stringify(data.topics));
        storage.setItem(KEYS.keywords, JSON.stringify(data.keywords));
        storage.setItem('panorama:seguimiento:at', String(data.updatedAt));
      } catch { /* sin almacenamiento: queda solo en memoria */ }
    }
  };
}

// Identificador anónimo del dispositivo: es la clave que usará la base de datos mientras no haya cuentas.
export function deviceId(storage = globalThis.localStorage) {
  try {
    let id = storage.getItem(KEYS.device);
    if (!id) { id = (globalThis.crypto?.randomUUID?.() || `d-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`); storage.setItem(KEYS.device, id); }
    return id;
  } catch { return null; }
}

// Backend remoto (todavía desactivado): mismo contrato, pero asincrónico. Ver api/follows.js y docs/DB.md.
export function remoteBackend({ url = '/api/follows', fetchImpl = globalThis.fetch, id = deviceId() } = {}) {
  const headers = { 'Content-Type': 'application/json', 'X-Device-Id': id || '' };
  return {
    async read() { const r = await fetchImpl(url, { headers }); if (!r.ok) throw new Error('seguimiento remoto no disponible'); return clean(await r.json()); },
    async write(data) { const r = await fetchImpl(url, { method: 'PUT', headers, body: JSON.stringify(data) }); if (!r.ok) throw new Error('no se pudo guardar el seguimiento'); }
  };
}

// Une dos copias (por ejemplo, la local y la de la base): temas y palabras de ambas; gana la más reciente en el resto.
export function mergeFollows(a, b) {
  const [x, y] = [clean(a), clean(b)];
  const byLabel = new Map();
  for (const k of [...y.keywords, ...x.keywords]) byLabel.set(k.label.toLowerCase(), { ...byLabel.get(k.label.toLowerCase()), ...k });
  return { version: 1, topics: [...new Set([...x.topics, ...y.topics])], keywords: [...byLabel.values()], updatedAt: Math.max(x.updatedAt, y.updatedAt) };
}

// Almacén compartido por todos los componentes. `setBackend` permite cambiar el destino (base de datos) sin tocar la interfaz.
export function createFollowStore(backend = localBackend()) {
  let data = clean(), listeners = new Set(), loaded = false;
  const emit = () => listeners.forEach(fn => fn(data));
  const init = () => { if (loaded) return; loaded = true; const first = backend.read(); if (first && typeof first.then === 'function') first.then(d => { data = mergeFollows(data, d); emit(); }).catch(() => {}); else data = clean(first); };
  const commit = next => { data = { ...clean(next), updatedAt: Date.now() }; try { const w = backend.write(data); if (w?.catch) w.catch(() => {}); } catch { /* se reintenta en el próximo cambio */ } emit(); };
  return {
    get() { init(); return data; },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    setBackend(next) { backend = next; loaded = false; data = clean(); init(); emit(); },
    setTopics(topics) { init(); commit({ ...data, topics }); },
    addKeyword(keyword) {
      init();
      if (!keyword?.label || data.keywords.some(k => k.label === keyword.label)) return;
      commit({ ...data, keywords: [...data.keywords, { label: keyword.label, terms: keyword.terms || [keyword.label], createdAt: Date.now() }] });
    },
    removeKeyword(label) { init(); commit({ ...data, keywords: data.keywords.filter(k => k.label !== label) }); }
  };
}

export const followStore = createFollowStore();

export function useFollows(store = followStore) {
  const [data, setData] = useState(() => store.get());
  useEffect(() => { setData(store.get()); return store.subscribe(setData); }, [store]);
  return { ...data, setTopics: t => store.setTopics(t), addKeyword: k => store.addKeyword(k), removeKeyword: l => store.removeKeyword(l) };
}
