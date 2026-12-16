// Deslizar hacia abajo para actualizar (el gesto que se espera en una app instalada, donde no hay botón de recarga).
import { useEffect, useRef, useState } from 'react';

export const PULL_THRESHOLD = 80; // píxeles de arrastre (ya con resistencia) para disparar la actualización

// Lógica pura del gesto, separada del DOM para poder probarla.
export function createPull({ threshold = PULL_THRESHOLD } = {}) {
  let startY = null, startX = 0, dy = 0, dead = false;
  const progress = () => Math.min(1, dy / threshold);
  return {
    start(x, y, scrollTop) { startY = scrollTop > 0 ? null : y; startX = x; dy = 0; dead = false; },
    // Devuelve el avance 0..1 mientras se arrastra, o 0 si el gesto no corresponde (scroll, horizontal, hacia arriba).
    move(x, y) {
      if (startY === null || dead) return 0;
      const rawY = y - startY;
      if (Math.abs(x - startX) > Math.abs(rawY) && Math.abs(x - startX) > 12) { dead = true; dy = 0; return 0; }
      dy = rawY > 0 ? Math.sqrt(rawY) * 6.5 : 0; // resistencia: cuesta más cuanto más se estira
      return progress();
    },
    // Al soltar: true si alcanzó el umbral.
    end() { const fire = startY !== null && !dead && dy >= threshold; startY = null; dy = 0; dead = false; return fire; },
    cancel() { startY = null; dy = 0; dead = false; }
  };
}

export function usePullToRefresh(onRefresh, { enabled = true } = {}) {
  const [pull, setPull] = useState(0);
  const cb = useRef(onRefresh); cb.current = onRefresh;
  useEffect(() => {
    if (!enabled) return;
    const gesture = createPull();
    const top = () => window.scrollY || document.documentElement.scrollTop || 0;
    const onStart = e => { if (e.touches.length === 1) gesture.start(e.touches[0].clientX, e.touches[0].clientY, top()); else gesture.cancel(); };
    const onMove = e => { if (e.touches.length === 1) setPull(gesture.move(e.touches[0].clientX, e.touches[0].clientY)); };
    const onEnd = () => { const fire = gesture.end(); setPull(0); if (fire) cb.current(); };
    const onCancel = () => { gesture.cancel(); setPull(0); };
    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onEnd, { passive: true });
    window.addEventListener('touchcancel', onCancel, { passive: true });
    return () => { for (const [n, f] of [['touchstart', onStart], ['touchmove', onMove], ['touchend', onEnd], ['touchcancel', onCancel]]) window.removeEventListener(n, f); };
  }, [enabled]);
  return pull;
}
