// Controles para traer noticias nuevas. Es la acción más importante de la app (en la app instalada no existe el botón
// de recarga del navegador), así que hay tres vías: la franja bajo el título, un botón flotante al bajar y el gesto de deslizar.
import React from 'react';
import { refreshStatus } from './refreshStatus.js';


function Icon({ spinning }) {
  return <svg className={`refresh-icon${spinning ? ' spin' : ''}`} viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
    <path d="M20 12a8 8 0 1 1-2.6-5.9" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
    <path d="M20.5 3.5v5h-5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
}

export function RefreshBar({ loading, error, updatedAt, result, now, onRefresh }) {
  const s = refreshStatus({ loading, error, updatedAt, result, now });
  return <div className={`refresh-bar tone-${s.tone}`}>
    <div className="refresh-status" role="status" aria-live="polite"><i className="refresh-dot" aria-hidden="true" />{s.text}</div>
    <button type="button" className="refresh-btn" onClick={onRefresh} disabled={loading} aria-busy={loading}>
      <Icon spinning={loading} /><span>{loading ? 'Actualizando…' : error ? 'Reintentar' : 'Actualizar'}</span>
    </button>
  </div>;
}

// Botón flotante: sigue al lector cuando baja y la franja ya no se ve. Respeta las zonas seguras del celular.
export function RefreshFab({ visible, loading, onRefresh }) {
  if (!visible) return null;
  return <button type="button" className="refresh-fab" onClick={onRefresh} disabled={loading} aria-busy={loading} aria-label={loading ? 'Actualizando noticias' : 'Actualizar noticias'}>
    <Icon spinning={loading} /><span>{loading ? 'Actualizando…' : 'Actualizar'}</span>
  </button>;
}

export function PullIndicator({ pull, loading }) {
  if (!pull && !loading) return null;
  const ready = pull >= 1;
  return <div className="pull-indicator" style={{ transform: `translateY(${loading ? 0 : Math.round(pull * 56) - 56}px)`, opacity: loading ? 1 : Math.min(1, pull * 1.4) }} aria-hidden="true">
    <Icon spinning={loading} /><span>{loading ? 'Actualizando…' : ready ? 'Soltá para actualizar' : 'Deslizá para actualizar'}</span>
  </div>;
}
