import React, { useState } from 'react';
import { profileFor } from './mediaProfiles';
import { LOCAL_LOGOS, logoSlug } from './logos';

// Un solo lugar para el color de cada orientación: lo usan la barra de espectro, la leyenda y los íconos.
const COLORS = { left: '#c0504d', center: '#8e7cc3', right: '#3d78b8', public: '#4e9a6b', unknown: '#999' };
export const spectrumColor = spectrum => COLORS[spectrum] || COLORS.unknown;

const SKIP = new Set(['the', 'de', 'del', 'el', 'la', 'las', 'los', 'of', 'le', 'o']);
export const initials = name => {
  const words = String(name).split(/[\s/.]+/).filter(w => w && !SKIP.has(w.toLowerCase()));
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] || '?').slice(0, 1)).toUpperCase();
};

// Ícono del medio dentro de un aro del color de su orientación. Orden: logo propio, ícono del sitio, iniciales.
export function MediaMark({ name, size = 18 }) {
  const profile = profileFor(name);
  const slug = logoSlug(profile.name);
  const sources = [LOCAL_LOGOS.has(slug) && `/logos/${slug}.svg`, profile.site && `/api/logo?domain=${encodeURIComponent(profile.site)}`].filter(Boolean);
  const [failed, setFailed] = useState(0);
  return <span className="mm" style={{ width: size, height: size, borderColor: spectrumColor(profile.spectrum) }} aria-hidden="true">
    {failed < sources.length
      ? <img src={sources[failed]} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(failed + 1)} />
      : <b style={{ fontSize: Math.round(size * 0.5) }}>{initials(profile.name)}</b>}
  </span>;
}

// Nombre del medio con su ícono, sin recuadro.
export function OutletTag({ name, dim = false, strong = false, size = 18, mine = false }) {
  return <span className={`outlet${dim ? ' off' : ''}`}><MediaMark name={name} size={size} /><span className={strong ? 'outlet-name strong' : 'outlet-name'}>{name}</span>{mine && <small className="mine">tu medio</small>}</span>;
}
