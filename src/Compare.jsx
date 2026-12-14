import React, { useState, useSyncExternalStore } from 'react';
import { profileFor } from './mediaProfiles';

// Selección manual de coberturas: permite comparar entre idiomas, donde la agrupación automática no llega.
let items = [];
const subs = new Set();
const subscribe = fn => { subs.add(fn); return () => subs.delete(fn); };
const set = next => { items = next; subs.forEach(fn => fn()); };
const useSelection = () => useSyncExternalStore(subscribe, () => items);
const keyOf = a => a.link || `${a.source}:${a.title}`;
const letter = i => String.fromCharCode(65 + i);

export function CompareButton({ article }) {
  const on = useSelection().some(x => keyOf(x) === keyOf(article));
  return <button type="button" className="read-link" aria-pressed={on}
    onClick={() => set(on ? items.filter(x => keyOf(x) !== keyOf(article)) : [...items, article].slice(0, 6))}>
    {on ? '✓ En la comparación (quitar)' : '+ Comparar'}</button>;
}

function buildPrompt(list) {
  return `Compará cómo estos textos encuadran un mismo hecho. No intentes adivinar el medio. Respondé en español.

Primero confirmá que tratan el mismo hecho. Después compará:
1. Agente: quién actúa, quién padece, usos de la voz pasiva.
2. Léxico: distintas formas de nombrar lo mismo.
3. Voces: a quién se cita, en qué orden y con qué verbo.
4. Causa y responsabilidad: qué antecedentes se usan para explicar.
5. Ausencias: datos presentes en unos textos y no en otros (dentro de lo provisto).
6. Supuestos morales que se dan por sentados.

Cada observación debe incluir una cita textual en el idioma original, con su letra. Distinguí observación de interpretación. Si solo hay titular y resumen, aclarà que el análisis es limitado.

${list.map((a, i) => `--- TEXTO ${letter(i)} (${a.language || '?'}) ---
Titular: ${a.title}
Resumen: ${a.summary || '(sin resumen)'}
Texto completo (opcional, pegalo acá):
`).join('\n')}`.replace('aclarà', 'aclará');
}

export function CompareTray() {
  const list = useSelection();
  const [text, setText] = useState('');
  const [status, setStatus] = useState('');
  if (!list.length) return null;
  async function copy() {
    const prompt = buildPrompt(list);
    setText(prompt);
    try { await navigator.clipboard.writeText(prompt); setStatus('Copiado. Pegalo en un chat.'); }
    catch { setStatus('No se pudo copiar: seleccioná el texto de abajo.'); }
  }
  return <aside className="compare-tray" aria-label="Comparación">
    <strong>Comparación ({list.length}/6)</strong>
    <ul>{list.map((a, i) => <li key={keyOf(a)}>{letter(i)} · {profileFor(a.source).name}: {a.title} <CompareButton article={a} /></li>)}</ul>
    <button type="button" onClick={copy} disabled={list.length < 2}>Copiar pedido de análisis</button>{' '}
    <button type="button" onClick={() => { set([]); setText(''); setStatus(''); }}>Vaciar</button>
    <p>{status}</p>
    {text && <textarea readOnly value={text} rows={6} onFocus={e => e.target.select()} />}
  </aside>;
}
