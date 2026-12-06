/**
 * Pointer & autonomous choreography hook (mouse + touch) with zero 60Hz React re-renders.
 * Tracks cursor position, velocity, press-hold state, and shockwave ripples.
 * When idle, smoothly transitions into living autonomous figure-8 / saccade motion
 * and periodic ambient pulses so every chapter performs on its own.
 */

import { RefObject, useCallback, useEffect, useRef } from 'react';
import { PointerState } from '../scenes/types';
import { clamp, lerp } from '../lib/noise';

export interface UsePointerReturn {
  pointerRef: RefObject<PointerState>;
  stepPointer: (dt: number, elapsed: number) => void;
  triggerPulse: (nx?: number, ny?: number) => void;
}

export function usePointer(): UsePointerReturn {
  const pointerRef = useRef<PointerState>({
    nx: 0,
    ny: 0,
    smoothX: 0,
    smoothY: 0,
    vx: 0,
    vy: 0,
    speed: 0,
    active: false,
    isDown: false,
    clickPulse: 0,
    clickX: 0,
    clickY: 0,
    shockRadius: 2.5,
  });

  const lastInteractionRef = useRef<number>(-10);
  const nextAutoPulseRef = useRef<number>(3.8);

  const triggerPulse = useCallback((nx?: number, ny?: number) => {
    const p = pointerRef.current;
    p.clickPulse = 1;
    p.clickX = nx ?? p.smoothX;
    p.clickY = ny ?? p.smoothY;
    p.shockRadius = 0.02;
  }, []);

  useEffect(() => {
    const updateFromClient = (clientX: number, clientY: number): void => {
      const canvasEl = document.querySelector<HTMLCanvasElement>('[data-testid="ascii-canvas"]');
      const rect = canvasEl?.getBoundingClientRect();
      const left = rect && rect.width > 0 ? rect.left : 0;
      const top = rect && rect.top > 0 ? rect.top : 0;
      const width = rect && rect.width > 0 ? rect.width : window.innerWidth || 1;
      const height = rect && rect.height > 0 ? rect.height : window.innerHeight || 1;
      const p = pointerRef.current;
      const nextX = clamp(((clientX - left) / width) * 2 - 1, -1, 1);
      const nextY = clamp(((clientY - top) / height) * 2 - 1, -1, 1);
      p.vx = nextX - p.nx;
      p.vy = nextY - p.ny;
      p.nx = nextX;
      p.ny = nextY;
      p.active = true;
      lastInteractionRef.current = performance.now() / 1000;
    };

    const handlePointerMove = (event: PointerEvent): void => {
      if (!event.isPrimary) {
        return;
      }
      if (event.pointerType === 'touch') {
        const target = event.target as HTMLElement | null;
        if (target && target.closest('[data-ui-control="true"]')) {
          return;
        }
      }
      updateFromClient(event.clientX, event.clientY);
    };

    const handlePointerDown = (event: PointerEvent): void => {
      if (!event.isPrimary) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (target && target.closest('[data-ui-control="true"]')) {
        return;
      }
      updateFromClient(event.clientX, event.clientY);
      const p = pointerRef.current;
      p.isDown = true;
      p.clickPulse = 1;
      p.clickX = p.nx;
      p.clickY = p.ny;
      p.shockRadius = 0.02;
    };

    const handlePointerUp = (): void => {
      pointerRef.current.isDown = false;
    };

    const handlePointerLeave = (): void => {
      pointerRef.current.active = false;
      pointerRef.current.isDown = false;
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('pointerup', handlePointerUp, { passive: true });
    window.addEventListener('pointercancel', handlePointerUp, { passive: true });
    document.addEventListener('pointerleave', handlePointerLeave);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      document.removeEventListener('pointerleave', handlePointerLeave);
    };
  }, []);

  const stepPointer = useCallback((dt: number, elapsed: number) => {
    const p = pointerRef.current;
    const nowSec = performance.now() / 1000;
    const idleSec = nowSec - lastInteractionRef.current;
    const userControlling = p.active && idleSec < 4.5;

    // Autonomous cinematic drift when the user is hands-free
    const autoX = Math.sin(elapsed * 0.55) * 0.42 + Math.sin(elapsed * 1.35) * 0.14;
    const autoY = Math.cos(elapsed * 0.42) * 0.28 + Math.sin(elapsed * 0.95) * 0.1;

    const targetX = userControlling ? p.nx : autoX;
    const targetY = userControlling ? p.ny : autoY;

    const prevX = p.smoothX;
    const prevY = p.smoothY;
    const smoothRate = Math.min(1, dt * (userControlling ? 12 : 4.5));
    p.smoothX = lerp(p.smoothX, targetX, smoothRate);
    p.smoothY = lerp(p.smoothY, targetY, smoothRate);

    const frameSpeed = Math.hypot(p.smoothX - prevX, p.smoothY - prevY) / Math.max(0.008, dt);
    p.speed = lerp(p.speed, clamp(frameSpeed * 0.45, 0, 1), Math.min(1, dt * 10));
    p.vx *= 0.85;
    p.vy *= 0.85;

    // Periodic autonomous dramatic pulse when hands-free so scenes self-trigger ripples
    if (!userControlling && elapsed >= nextAutoPulseRef.current) {
      p.clickPulse = 0.65;
      p.clickX = p.smoothX;
      p.clickY = p.smoothY;
      p.shockRadius = 0.04;
      nextAutoPulseRef.current = elapsed + 4.4 + (Math.sin(elapsed * 2.1) * 0.5 + 0.5) * 2.4;
    }

    // Holding pointer down sustains subtle kinetic pressure
    if (p.isDown) {
      p.clickPulse = Math.max(p.clickPulse, 0.45);
      p.clickX = p.smoothX;
      p.clickY = p.smoothY;
    }

    p.clickPulse = Math.max(0, p.clickPulse - dt * 2.1);
    if (p.shockRadius < 2.4) {
      p.shockRadius += dt * 1.85;
    }
  }, []);

  return { pointerRef, stepPointer, triggerPulse };
}
