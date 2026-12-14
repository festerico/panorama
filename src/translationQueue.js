// Shared browser-side translation scheduler and IndexedDB cache.
// It limits concurrent requests across all ArticleTranslation instances.
const MAX_CONCURRENT = 2;
const queue = [];
const inFlight = new Map();
let active = 0;

function pump() {
  while (active < MAX_CONCURRENT && queue.length) {
    const job = queue.shift();
    active += 1;
    Promise.resolve().then(job.task).then(job.resolve, job.reject).finally(() => {
      active -= 1;
      inFlight.delete(job.key);
      pump();
    });
  }
}

export function enqueueTranslation(key, task) {
  if (inFlight.has(key)) return inFlight.get(key);
  const promise = new Promise((resolve, reject) => {
    queue.push({ key, task, resolve, reject });
    pump();
  });
  inFlight.set(key, promise);
  return promise;
}

const DB_NAME = 'panorama-translations';
const STORE_NAME = 'translations';
let dbPromise;
function openDb() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (!dbPromise) dbPromise = new Promise(resolve => {
    try {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME, { keyPath: 'key' });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch { resolve(null); }
  });
  return dbPromise;
}

export async function getTranslationCache(key) {
  const db = await openDb();
  if (db) return new Promise(resolve => {
    try {
      const request = db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).get(key);
      request.onsuccess = () => resolve(request.result?.value || null);
      request.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
  try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; }
}

export async function setTranslationCache(key, value) {
  const db = await openDb();
  if (db) return new Promise(resolve => {
    try {
      const request = db.transaction(STORE_NAME, 'readwrite').objectStore(STORE_NAME).put({ key, value, savedAt: Date.now() });
      request.onsuccess = () => resolve(true);
      request.onerror = () => resolve(false);
    } catch { resolve(false); }
  });
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}
