/**
 * Unified finite state machine governing the continuous 8-chapter Circe story arc.
 * Drives coherent transitions between scenes and a dedicated `Narration` phase
 * in every chapter that triggers autonomous character-dissolve animations even
 * without any user input.
 */

import { SCENE_CUES, SceneCue, SceneId } from '../data/timeline';
import { TransitionStyle } from './asciiGrid';
import { clamp, hash1D } from './noise';

export enum StoryPhase {
  Entering = 'entering',
  Narration = 'narration',
  Climax = 'climax',
  Dissolving = 'dissolving',
}

export interface StoryMachineState {
  /** Active index inside SCENE_CUES (0..SCENE_CUES.length - 1) */
  cueIndex: number;
  sceneId: SceneId;
  previousSceneId: SceneId | null;
  sceneLabel: string;
  storyBeat: string;
  storyPhase: StoryPhase;
  /** Progress [0..1] across the active chapter */
  chapterProgress: number;
  /** Progress [0..1] inside the active StoryPhase */
  phaseProgress: number;
  /** Strength [0..1] driving character-dissolve animation in canvas & narration text */
  narrationDissolve: number;
  /** Text reveal progress [0..1] for the chapter's narrative beat */
  narrationReveal: number;
  transitionStyle: TransitionStyle;
  transitionDuration: number;
  /** Autonomous virtual story clock (seconds) used when audio is paused or hands-free */
  autonomousTime: number;
  /** Whether autonomous progression is active */
  autoAdvance: boolean;
  /** True once the story arc finishes Chapter VIII */
  completed: boolean;
}

const ENTER_END = 0.14;
const NARRATION_END = 0.44;
const CLIMAX_END = 0.86;

const DISSOLVE_GLYPHS = '.:;+*=#%@/-\\';

/**
 * Pure helper mapping normalized chapter progress [0..1] to the active StoryPhase,
 * local phaseProgress, canvas character-dissolve intensity, and narration text reveal.
 */
export function computeStoryPhase(chapterProgress: number): {
  storyPhase: StoryPhase;
  phaseProgress: number;
  narrationDissolve: number;
  narrationReveal: number;
} {
  const p = clamp(chapterProgress, 0, 1);

  if (p < ENTER_END) {
    const local = p / ENTER_END;
    return {
      storyPhase: StoryPhase.Entering,
      phaseProgress: local,
      narrationDissolve: clamp(1 - local * 0.75, 0.25, 1),
      narrationReveal: local * 0.4,
    };
  }

  if (p < NARRATION_END) {
    const local = (p - ENTER_END) / (NARRATION_END - ENTER_END);
    // Smooth bell wave peaking mid-narration for autonomous character-dissolve shimmer
    const wave = Math.sin(local * Math.PI);
    return {
      storyPhase: StoryPhase.Narration,
      phaseProgress: local,
      narrationDissolve: clamp(0.18 + wave * 0.62, 0, 1),
      narrationReveal: clamp(0.4 + local * 0.6, 0, 1),
    };
  }

  if (p < CLIMAX_END) {
    const local = (p - NARRATION_END) / (CLIMAX_END - NARRATION_END);
    return {
      storyPhase: StoryPhase.Climax,
      phaseProgress: local,
      narrationDissolve: 0,
      narrationReveal: 1,
    };
  }

  const local = (p - CLIMAX_END) / Math.max(0.001, 1 - CLIMAX_END);
  return {
    storyPhase: StoryPhase.Dissolving,
    phaseProgress: local,
    narrationDissolve: clamp(local * 0.9, 0, 1),
    narrationReveal: clamp(1 - local, 0, 1),
  };
}

/**
 * Resolves cue index & chapter progress from any timeline timestamp (0..132s).
 */
export function resolveCueAtTime(
  timeSec: number,
  cues: readonly SceneCue[] = SCENE_CUES,
): { cueIndex: number; cue: SceneCue; chapterProgress: number } {
  const safeTime = Math.max(0, timeSec);
  for (let i = 0; i < cues.length; i++) {
    const cue = cues[i];
    if (safeTime >= cue.startTime && safeTime < cue.endTime) {
      const span = Math.max(0.5, cue.endTime - cue.startTime);
      return {
        cueIndex: i,
        cue,
        chapterProgress: clamp((safeTime - cue.startTime) / span, 0, 1),
      };
    }
  }
  const lastIndex = cues.length - 1;
  const lastCue = cues[lastIndex];
  return {
    cueIndex: lastIndex,
    cue: lastCue,
    chapterProgress: 1,
  };
}

/**
 * Initial coherent story state at Chapter I (The Goblet).
 */
export function createInitialStoryState(): StoryMachineState {
  const firstCue = SCENE_CUES[0];
  const phase = computeStoryPhase(0.18); // Start softly inside Chapter I narration
  return {
    cueIndex: 0,
    sceneId: firstCue.id,
    previousSceneId: null,
    sceneLabel: firstCue.label,
    storyBeat: firstCue.storyBeat,
    storyPhase: phase.storyPhase,
    chapterProgress: 0.18,
    phaseProgress: phase.phaseProgress,
    narrationDissolve: phase.narrationDissolve,
    narrationReveal: phase.narrationReveal,
    transitionStyle: firstCue.transition,
    transitionDuration: firstCue.transitionDuration,
    autonomousTime: 0,
    autoAdvance: true,
    completed: false,
  };
}

/**
 * Pure FSM transition driven by a specific playback or seek timestamp.
 */
export function transitionStoryToTime(
  prev: StoryMachineState,
  timeSec: number,
  cues: readonly SceneCue[] = SCENE_CUES,
): StoryMachineState {
  const totalEnd = cues[cues.length - 1].endTime;
  const safeTime = Math.max(0, Math.min(timeSec, totalEnd));
  const { cueIndex, cue, chapterProgress } = resolveCueAtTime(safeTime, cues);
  const phase = computeStoryPhase(chapterProgress);
  const sceneChanged = cue.id !== prev.sceneId || cueIndex !== prev.cueIndex;

  return {
    ...prev,
    cueIndex,
    sceneId: cue.id,
    previousSceneId: sceneChanged ? prev.sceneId : prev.previousSceneId,
    sceneLabel: cue.label,
    storyBeat: cue.storyBeat,
    storyPhase: phase.storyPhase,
    chapterProgress,
    phaseProgress: phase.phaseProgress,
    narrationDissolve: phase.narrationDissolve,
    narrationReveal: phase.narrationReveal,
    transitionStyle: cue.transition,
    transitionDuration: cue.transitionDuration,
    autonomousTime: safeTime,
    completed: safeTime >= totalEnd - 0.15,
  };
}

/**
 * Pure FSM step advancing the continuous 8-chapter story arc automatically
 * even without user input or audio playback, completing cleanly at the end of Chapter VIII.
 */
export function stepAutonomousStory(
  prev: StoryMachineState,
  dt: number,
  cues: readonly SceneCue[] = SCENE_CUES,
): StoryMachineState {
  if (!prev.autoAdvance || prev.completed || dt <= 0) {
    return prev;
  }
  const totalEnd = cues[cues.length - 1].endTime;
  const nextTime = Math.min(prev.autonomousTime + dt, totalEnd);
  return transitionStoryToTime(prev, nextTime, cues);
}

/**
 * Pure deterministic character-dissolve text formatter for the Narration Phase.
 * At `reveal = 1`, returns the exact text; for `0 <= reveal < 1`, dissolves
 * unrevealed characters through Xerox ASCII glyphs.
 */
export function dissolveTextToAscii(
  text: string,
  reveal: number,
  seed: number,
): string {
  const r = clamp(reveal, 0, 1);
  if (r >= 0.99) {
    return text;
  }
  if (r <= 0.01) {
    return '';
  }

  const len = text.length;
  let out = '';
  const bucket = Math.floor(seed * 14);

  for (let i = 0; i < len; i++) {
    const ch = text[i];
    if (ch === ' ') {
      out += ' ';
      continue;
    }
    const charThreshold = (i / Math.max(1, len)) * 0.65 + hash1D(i * 17.3 + 2.1) * 0.35;
    if (r >= charThreshold) {
      out += ch;
    } else if (charThreshold - r < 0.22) {
      const glyphIdx = Math.floor(hash1D(i * 31.7 + bucket * 7.3) * DISSOLVE_GLYPHS.length);
      out += DISSOLVE_GLYPHS[glyphIdx % DISSOLVE_GLYPHS.length];
    } else {
      out += ' ';
    }
  }
  return out;
}
