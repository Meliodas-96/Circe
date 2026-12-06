/**
 * Lifecycle contracts for audio-reactive, story-driven ASCII scenes.
 */

import { AsciiGrid } from '../lib/asciiGrid';
import { SceneId } from '../data/timeline';

export interface AudioMetrics {
  /** Bass energy [0..1] (20Hz - 250Hz) */
  bass: number;
  /** Mid-range energy [0..1] (250Hz - 2kHz) */
  mid: number;
  /** Treble energy [0..1] (2kHz - 14kHz) */
  treble: number;
  /** Overall average energy [0..1] */
  energy: number;
  /** Percussion / beat transient peak [0..1] */
  beat: number;
}

export interface PointerState {
  /** Raw normalized horizontal pointer [-1..1] */
  nx: number;
  /** Raw normalized vertical pointer [-1..1] */
  ny: number;
  /** Effective focal X [-1..1]: blends seamlessly between user cursor & autonomous choreography */
  smoothX: number;
  /** Effective focal Y [-1..1]: blends seamlessly between user cursor & autonomous choreography */
  smoothY: number;
  /** Instantaneous pointer velocity */
  vx: number;
  vy: number;
  /** Clamped pointer speed [0..1] for trail smears & turbulence */
  speed: number;
  /** True while user cursor is actively steering */
  active: boolean;
  /** True while mouse button or touch is held down on canvas */
  isDown: boolean;
  /** Decaying pulse [0..1] triggered by clicks/taps or autonomous dramatic beats */
  clickPulse: number;
  /** Coordinates of latest shockwave epicenter [-1..1] */
  clickX: number;
  clickY: number;
  /** Expanding shockwave radius [0..2.2] from latest click or autonomous pulse */
  shockRadius: number;
}

export interface SceneFrameContext {
  /** Accumulated animation time in seconds */
  time: number;
  /** Clamped frame delta in seconds */
  dt: number;
  /** Normalized progress [0..1] within the current chapter */
  sceneProgress: number;
  /** Current track playback time in seconds */
  trackTime: number;
  audio: AudioMetrics;
  pointer: PointerState;
  reducedMotion: boolean;
}

export interface SceneEffectHints {
  aberration: number;
  glitchTear: number;
  pulse: number;
}

export interface AsciiScene {
  readonly id: SceneId;
  init(cols: number, rows: number): void;
  update(ctx: SceneFrameContext): void;
  render(grid: AsciiGrid, ctx: SceneFrameContext): void;
  getEffectHints?(ctx: SceneFrameContext): SceneEffectHints;
  dispose(): void;
}
