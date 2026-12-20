// Medios que el lector dice leer habitualmente. Se guardan solo en su navegador y sirven para mostrarle lo que esos medios no cubrieron.
const KEY = 'panorama:mis-medios';
export function loadMine() {
  try { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) ? v.filter(x => typeof x === 'string') : []; } catch { return []; }
}
export function saveMine(list) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* sin almacenamiento */ } }
