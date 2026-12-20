import { timeSpan } from './time.js';
import { outletCount } from './perspectives.js';

// Un hecho vale por cuántos medios lo cubren, y menos a medida que pasan las horas desde su última nota.
export const groupScore = g => { const t = timeSpan(g.articles); const hours = t ? (Date.now() - t.latest) / 36e5 : 0; return outletCount(g) * Math.pow(0.5, Math.max(0, hours) / 36); };
