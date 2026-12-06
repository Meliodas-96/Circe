/**
 * Hook de bucle de animación a 60 FPS basado en requestAnimationFrame.
 * Mantiene el callback en una referencia estable para no reiniciar el bucle
 * ante cambios de estado de React y limita `dt` para evitar saltos tras cambiar de pestaña.
 */

import { useEffect, useRef } from 'react';

export function useAnimationFrame(
  callback: (dt: number, elapsed: number) => void,
  active: boolean = true,
): void {
  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  useEffect(() => {
    if (!active) {
      return;
    }

    let rafId = 0;
    let lastTimestamp = performance.now();
    let elapsed = 0;

    const tick = (now: number): void => {
      const rawDt = (now - lastTimestamp) / 1000;
      lastTimestamp = now;
      // Limitamos dt a 50ms para estabilidad física y visual
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      elapsed += dt;

      callbackRef.current(dt, elapsed);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [active]);
}
