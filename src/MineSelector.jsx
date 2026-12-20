import React from 'react';
import { mediaProfiles } from './mediaProfiles';
import { OutletTag } from './MediaMark.jsx';

// Selector de los medios que el lector suele leer: argentinos primero.
export function MineSelector({ mine, onChange, startOpen = mine.length === 0 }) {
  const names = Object.entries(mediaProfiles).sort(([a, x], [b, y]) => (y.country === 'Argentina') - (x.country === 'Argentina') || a.localeCompare(b)).map(([n]) => n);
  const toggle = name => onChange(mine.includes(name) ? mine.filter(x => x !== name) : [...mine, name]);
  return <details className="cross-mine" open={startOpen}>
    <summary>Mis medios habituales ({mine.length})</summary>
    <p><small>Marcá los medios que leés seguido. Se guardan solo en tu navegador y sirven para mostrarte lo que esos medios no cubrieron o cubren desde un solo lado.</small></p>
    <div className="cross-mine-grid">{names.map(n => <label key={n}><input type="checkbox" checked={mine.includes(n)} onChange={() => toggle(n)} /><OutletTag name={n} size={18} /></label>)}</div>
  </details>;
}
