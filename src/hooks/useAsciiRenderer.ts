/**
 * Hook principal de renderizado ASCII en <canvas> a 60 FPS.
 * Coordina el atlas de glifos, el SceneManager, el redimensionamiento responsivo,
 * la lectura de audio/puntero y las transiciones sin generar re-renders en React.
 */

import { RefObject, useEffect, useRef } from 'react';
import {
  GlyphAtlas,
  computeGridMetrics,
  createGlyphAtlas,
  drawAsciiGridToCanvas,
} from '../lib/glyphAtlas';
import { applyNarrationDissolve } from '../lib/asciiGrid';
import { StoryPhase } from '../lib/storyStateMachine';
import { SceneManager } from '../scenes/SceneManager';
import { AudioMetrics, PointerState, SceneFrameContext } from '../scenes/types';
import { usePlayerStore } from '../store/usePlayerStore';
import { useAnimationFrame } from './useAnimationFrame';
import { clamp } from '../lib/noise';

export interface UseAsciiRendererOptions {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  pointerRef: RefObject<PointerState>;
  stepPointer: (dt: number, elapsed: number) => void;
  sampleAudio: (time: number, dt: number) => AudioMetrics;
  getExactTime: () => number;
}

interface CanvasLayoutState {
  width: number;
  height: number;
  cols: number;
  rows: number;
  offsetX: number;
  offsetY: number;
  dpr: number;
}

export function useAsciiRenderer({
  canvasRef,
  pointerRef,
  stepPointer,
  sampleAudio,
  getExactTime,
}: UseAsciiRendererOptions): void {
  const managerRef = useRef<SceneManager | null>(null);
  const atlasRef = useRef<GlyphAtlas | null>(null);
  const ctx2dRef = useRef<CanvasRenderingContext2D | null>(null);
  const simTimeRef = useRef<number>(0);
  const lastPausedRenderKeyRef = useRef<string>('');
  const surfaceVersionRef = useRef<number>(0);
  const layoutRef = useRef<CanvasLayoutState>({
    width: 0,
    height: 0,
    cols: 80,
    rows: 40,
    offsetX: 0,
    offsetY: 0,
    dpr: 1,
  });

  // Objeto reutilizable para el contexto de frame (cero asignaciones por tick)
  const frameCtxRef = useRef<SceneFrameContext>({
    time: 0,
    dt: 0.016,
    sceneProgress: 0,
    trackTime: 0,
    audio: { bass: 0, mid: 0, treble: 0, energy: 0, beat: 0 },
    pointer: pointerRef.current,
    reducedMotion: false,
  });

  // Inicialización del SceneManager, Atlas de glifos y observación de viewport
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    ctx2dRef.current = canvas.getContext('2d', { alpha: false });

    const rebuildSurface = (): void => {
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(320, Math.floor(rect.width || window.innerWidth));
      const height = Math.max(240, Math.floor(rect.height || window.innerHeight));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);

      const metrics = computeGridMetrics(width, height);
      layoutRef.current = {
        width,
        height,
        cols: metrics.cols,
        rows: metrics.rows,
        offsetX: metrics.offsetX,
        offsetY: metrics.offsetY,
        dpr,
      };

      atlasRef.current = createGlyphAtlas(
        metrics.cellWidth,
        metrics.cellHeight,
        metrics.fontSize,
        dpr,
      );

      if (!managerRef.current) {
        managerRef.current = new SceneManager(metrics.cols, metrics.rows);
      } else {
        managerRef.current.resize(metrics.cols, metrics.rows);
      }
      surfaceVersionRef.current += 1;
    };

    rebuildSurface();

    const observer = new ResizeObserver(() => {
      rebuildSurface();
    });
    observer.observe(canvas);

    return () => {
      observer.disconnect();
      managerRef.current?.dispose();
      managerRef.current = null;
      atlasRef.current = null;
      ctx2dRef.current = null;
    };
  }, [canvasRef]);

  // Bucle de renderizado a 60 FPS (se congela limpiamente al pausar)
  useAnimationFrame((dt) => {
    const manager = managerRef.current;
    const atlas = atlasRef.current;
    const ctx2d = ctx2dRef.current;
    if (!manager || !atlas || !ctx2d) {
      return;
    }

    const store = usePlayerStore.getState();
    const isFrozen = store.hasEntered && store.isPaused;
    const trackTime = getExactTime();
    const story = store.story;
    const targetSceneId = store.manualSceneId ?? story.sceneId;

    if (isFrozen) {
      const renderKey = `${surfaceVersionRef.current}:${targetSceneId}:${trackTime.toFixed(2)}`;
      if (renderKey === lastPausedRenderKeyRef.current) {
        return;
      }
      lastPausedRenderKeyRef.current = renderKey;
      if (manager.getCurrentSceneId() !== targetSceneId) {
        manager.setScene(targetSceneId, story.transitionStyle, 0);
      }
    } else {
      lastPausedRenderKeyRef.current = '';
      simTimeRef.current += dt;
      stepPointer(dt, simTimeRef.current);
      if (manager.getCurrentSceneId() !== targetSceneId) {
        manager.setScene(targetSceneId, story.transitionStyle, story.transitionDuration);
      }
    }

    const simTime = simTimeRef.current;
    const effectiveDt = isFrozen ? 0 : dt;
    const audio = sampleAudio(simTime, effectiveDt);
    const sceneProgress =
      store.manualSceneId !== null ? (simTime * 0.08) % 1 : story.chapterProgress;

    const frameCtx = frameCtxRef.current;
    frameCtx.time = simTime;
    frameCtx.dt = effectiveDt;
    frameCtx.sceneProgress = sceneProgress;
    frameCtx.trackTime = trackTime;
    frameCtx.audio = audio;
    frameCtx.pointer = pointerRef.current;
    frameCtx.reducedMotion = store.reducedMotion;

    const { grid, effects } = manager.renderFrame(frameCtx);

    // Autonomous character-dissolve shimmer during each chapter's Narration & Dissolving phases
    const dissolveStrength =
      story.storyPhase === StoryPhase.Narration || story.storyPhase === StoryPhase.Dissolving
        ? story.narrationDissolve
        : 0;
    if (dissolveStrength > 0.04) {
      applyNarrationDissolve(grid, dissolveStrength, simTime, store.reducedMotion);
    }

    const layout = layoutRef.current;
    const narrationAberration =
      story.storyPhase === StoryPhase.Narration ? story.narrationDissolve * 0.18 : 0;

    ctx2d.save();
    ctx2d.setTransform(layout.dpr, 0, 0, layout.dpr, 0, 0);
    drawAsciiGridToCanvas(
      ctx2d,
      grid,
      atlas,
      layout.width,
      layout.height,
      layout.offsetX,
      layout.offsetY,
      {
        aberration: clamp(effects.aberration + narrationAberration, 0, 1),
        glitchTear: isFrozen ? 0 : effects.glitchTear,
        pulse: isFrozen ? 0 : effects.pulse,
        time: simTime,
        reducedMotion: store.reducedMotion,
      },
    );
    ctx2d.restore();
  }, true);
}
