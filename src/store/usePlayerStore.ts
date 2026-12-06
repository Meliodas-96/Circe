/**
 * Unified Zustand store integrating Circe playback state, dedicated Lyrics Reader,
 * Calibrate Mode, Start/End Covers, and the finite state machine driving the 8-chapter story arc.
 */

import { create } from 'zustand';
import {
  LYRICS_TIMELINE,
  SCENE_CUES,
  SceneId,
  TRACK_METADATA,
  getActiveLyricIndex,
} from '../data/timeline';
import {
  StoryMachineState,
  StoryPhase,
  createInitialStoryState,
  stepAutonomousStory,
  transitionStoryToTime,
} from '../lib/storyStateMachine';

export interface PlayerState {
  hasEntered: boolean;
  hasEnded: boolean;
  isPlaying: boolean;
  isPaused: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  audioUrl: string;
  audioLabel: string;
  audioError: string | null;

  /** Unified finite state machine for the continuous 8-chapter story arc */
  story: StoryMachineState;

  /** Convenience mirrors kept in lockstep with `story` */
  activeSceneId: SceneId;
  activeSceneLabel: string;
  activeStoryBeat: string;
  storyPhase: StoryPhase;
  narrationDissolve: number;
  narrationReveal: number;

  manualSceneId: SceneId | null;
  activeLyricIndex: number;
  showCaptions: boolean;
  isLyricsOpen: boolean;
  isCalibrating: boolean;
  calibratedTimes: number[];
  reducedMotion: boolean;
  /** Incremental counter notifying <audio> element of user timeline seeks */
  seekRequest: { time: number; nonce: number } | null;

  enterExperience: () => void;
  markEnded: () => void;
  replayStory: () => void;
  dismissEndCover: () => void;
  setPlaying: (playing: boolean) => void;
  togglePlay: () => void;
  setCurrentTime: (time: number) => void;
  /** Advances the autonomous story state machine when audio is not actively driving time */
  advanceStoryArc: (dt: number) => void;
  requestSeek: (time: number) => void;
  setDuration: (duration: number) => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  setAudioError: (error: string | null) => void;
  setManualScene: (sceneId: SceneId | null) => void;
  toggleCaptions: () => void;
  toggleLyricsReader: () => void;
  toggleCalibrateMode: () => void;
  recordCalibratedTime: (time: number) => void;
  undoCalibratedTime: () => void;
  resetCalibratedTimes: () => void;
  setReducedMotion: (reduced: boolean) => void;
}

const initialStory = createInitialStoryState();

function storyProjection(story: StoryMachineState) {
  return {
    story,
    activeSceneId: story.sceneId,
    activeSceneLabel: story.sceneLabel,
    activeStoryBeat: story.storyBeat,
    storyPhase: story.storyPhase,
    narrationDissolve: story.narrationDissolve,
    narrationReveal: story.narrationReveal,
  };
}

export const usePlayerStore = create<PlayerState>((set, get) => ({
  hasEntered: false,
  hasEnded: false,
  isPlaying: false,
  isPaused: false,
  currentTime: 0,
  duration: TRACK_METADATA.duration,
  volume: 0.85,
  isMuted: false,
  audioUrl: TRACK_METADATA.defaultAudioUrl,
  audioLabel: `${TRACK_METADATA.title} — ${TRACK_METADATA.artist}`,
  audioError: null,

  ...storyProjection(initialStory),

  manualSceneId: null,
  activeLyricIndex: -1,
  showCaptions: true,
  isLyricsOpen: false,
  isCalibrating: false,
  calibratedTimes: [],
  reducedMotion: false,
  seekRequest: null,

  enterExperience: () => {
    set({ hasEntered: true, hasEnded: false, isPaused: false });
  },

  markEnded: () => {
    set({ hasEnded: true, isPlaying: false, isPaused: false });
  },

  replayStory: () => {
    const resetStory = createInitialStoryState();
    set((state) => ({
      hasEntered: true,
      hasEnded: false,
      isPlaying: true,
      isPaused: false,
      currentTime: 0,
      activeLyricIndex: -1,
      manualSceneId: null,
      ...storyProjection(resetStory),
      seekRequest: { time: 0, nonce: (state.seekRequest?.nonce ?? 0) + 1 },
    }));
  },

  dismissEndCover: () => {
    set({ hasEnded: false });
  },

  setPlaying: (playing) => {
    set((state) => ({
      isPlaying: playing,
      isPaused: playing ? false : state.isPaused,
      hasEnded: playing ? false : state.hasEnded,
    }));
  },

  togglePlay: () => {
    const state = get();
    if (state.hasEnded) {
      state.replayStory();
      return;
    }
    const nextPlaying = !state.isPlaying;
    set({ isPlaying: nextPlaying, isPaused: !nextPlaying });
  },

  setCurrentTime: (time) => {
    const safeTime = Math.max(0, time);
    const { story, manualSceneId } = get();
    const nextStory = transitionStoryToTime(story, safeTime);
    const lyricIdx = getActiveLyricIndex(safeTime);

    if (manualSceneId) {
      const overrideCue = SCENE_CUES.find((c) => c.id === manualSceneId);
      const overridden: StoryMachineState = overrideCue
        ? {
            ...nextStory,
            sceneId: overrideCue.id,
            sceneLabel: overrideCue.label,
            storyBeat: overrideCue.storyBeat,
          }
        : nextStory;
      set({
        currentTime: safeTime,
        activeLyricIndex: lyricIdx,
        ...storyProjection(overridden),
      });
      return;
    }

    set({
      currentTime: safeTime,
      activeLyricIndex: lyricIdx,
      ...storyProjection(nextStory),
    });
  },

  advanceStoryArc: (dt) => {
    const state = get();
    if (state.isPlaying || state.isPaused || state.hasEnded || state.manualSceneId !== null || dt <= 0) {
      return;
    }
    const nextStory = stepAutonomousStory(state.story, dt);
    const syncedTime = nextStory.autonomousTime;
    const lyricIdx = getActiveLyricIndex(syncedTime);

    set({
      currentTime: syncedTime,
      activeLyricIndex: lyricIdx,
      hasEnded: nextStory.completed,
      ...storyProjection(nextStory),
    });
  },

  requestSeek: (time) => {
    const duration = get().duration || TRACK_METADATA.duration;
    const clamped = Math.max(0, Math.min(duration, time));
    const nextStory = transitionStoryToTime(get().story, clamped);
    const lyricIdx = getActiveLyricIndex(clamped);

    set((state) => ({
      currentTime: clamped,
      hasEnded: false,
      manualSceneId: null,
      activeLyricIndex: lyricIdx,
      ...storyProjection(nextStory),
      seekRequest: { time: clamped, nonce: (state.seekRequest?.nonce ?? 0) + 1 },
    }));
  },

  setDuration: (duration) => {
    if (Number.isFinite(duration) && duration > 0) {
      set({ duration });
    }
  },

  setVolume: (volume) => {
    const clamped = Math.max(0, Math.min(1, volume));
    set({ volume: clamped, isMuted: clamped === 0 });
  },

  toggleMute: () => {
    set((state) => ({ isMuted: !state.isMuted }));
  },

  setAudioError: (error) => {
    set({ audioError: error });
  },

  setManualScene: (sceneId) => {
    if (sceneId === null) {
      const nextStory = transitionStoryToTime(get().story, get().currentTime);
      set({
        manualSceneId: null,
        ...storyProjection(nextStory),
      });
      return;
    }
    const found = SCENE_CUES.find((c) => c.id === sceneId);
    const nextStory = found
      ? transitionStoryToTime(get().story, found.startTime + 0.1)
      : get().story;
    set({
      manualSceneId: sceneId,
      hasEnded: false,
      ...storyProjection(nextStory),
    });
  },

  toggleCaptions: () => {
    set((state) => ({ showCaptions: !state.showCaptions }));
  },

  toggleLyricsReader: () => {
    set((state) => ({
      isLyricsOpen: !state.isLyricsOpen,
      isCalibrating: !state.isLyricsOpen ? false : state.isCalibrating,
    }));
  },

  toggleCalibrateMode: () => {
    set((state) => ({
      isCalibrating: !state.isCalibrating,
      isLyricsOpen: !state.isCalibrating ? false : state.isLyricsOpen,
    }));
  },

  recordCalibratedTime: (time) => {
    set((state) => {
      if (state.calibratedTimes.length >= LYRICS_TIMELINE.length) {
        return state;
      }
      const rounded = Math.round(Math.max(0, time) * 100) / 100;
      return {
        calibratedTimes: [...state.calibratedTimes, rounded],
      };
    });
  },

  undoCalibratedTime: () => {
    set((state) => ({
      calibratedTimes: state.calibratedTimes.slice(0, -1),
    }));
  },

  resetCalibratedTimes: () => {
    set({ calibratedTimes: [] });
  },

  setReducedMotion: (reduced) => {
    set({ reducedMotion: reduced });
  },
}));
