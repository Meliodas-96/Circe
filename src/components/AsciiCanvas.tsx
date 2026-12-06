/**
 * Full-viewport ASCII <canvas> stage driven at 60 FPS by useAsciiRenderer.
 */

import { RefObject, useRef } from 'react';
import { useAsciiRenderer } from '../hooks/useAsciiRenderer';
import { AudioMetrics, PointerState } from '../scenes/types';

export interface AsciiCanvasProps {
  pointerRef: RefObject<PointerState>;
  stepPointer: (dt: number, elapsed: number) => void;
  sampleAudio: (time: number, dt: number) => AudioMetrics;
  getExactTime: () => number;
}

export function AsciiCanvas({
  pointerRef,
  stepPointer,
  sampleAudio,
  getExactTime,
}: AsciiCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useAsciiRenderer({
    canvasRef,
    pointerRef,
    stepPointer,
    sampleAudio,
    getExactTime,
  });

  return (
    <canvas
      ref={canvasRef}
      data-testid="ascii-canvas"
      aria-label="Interactive Circe ASCII visual canvas"
      className="block h-full w-full cursor-crosshair select-none touch-none"
    />
  );
}
