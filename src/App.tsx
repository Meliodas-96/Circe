/**
 * Root component for the "Circe" interactive ASCII visual story.
 * Frames the 60 FPS ASCII <canvas> inside a dedicated unobstructed cinema stage
 * between slim docked top/bottom bars, with opaque Start/End Covers and a docked Lyrics panel.
 */

import { useCallback, useEffect } from 'react';
import { AnimatePresence } from 'motion/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { AsciiCanvas } from './components/AsciiCanvas';
import { EnterScreen } from './components/EnterScreen';
import { EndScreen } from './components/EndScreen';
import { ChapterBanner, SubtitleBar } from './components/LyricsOverlay';
import { LyricsReader } from './components/LyricsReader';
import { PlaybackBar, TopBar } from './components/Controls';
import { CalibrateMode } from './components/CalibrateMode';
import { useAudioAnalyser } from './hooks/useAudioAnalyser';
import { usePointer } from './hooks/usePointer';
import { usePlayerStore } from './store/usePlayerStore';
import { SCENE_CUES, SceneId } from './data/timeline';

export default function App() {
  const hasEntered = usePlayerStore((s) => s.hasEntered);
  const hasEnded = usePlayerStore((s) => s.hasEnded);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const isPaused = usePlayerStore((s) => s.isPaused);
  const activeSceneId = usePlayerStore((s) => s.activeSceneId);
  const storyPhase = usePlayerStore((s) => s.storyPhase);
  const storyCueIndex = usePlayerStore((s) => s.story.cueIndex);
  const showCaptions = usePlayerStore((s) => s.showCaptions);
  const isLyricsOpen = usePlayerStore((s) => s.isLyricsOpen);
  const isCalibrating = usePlayerStore((s) => s.isCalibrating);

  const setReducedMotion = usePlayerStore((s) => s.setReducedMotion);
  const enterExperience = usePlayerStore((s) => s.enterExperience);
  const markEnded = usePlayerStore((s) => s.markEnded);
  const replayStory = usePlayerStore((s) => s.replayStory);
  const dismissEndCover = usePlayerStore((s) => s.dismissEndCover);
  const toggleLyricsReader = usePlayerStore((s) => s.toggleLyricsReader);
  const requestSeek = usePlayerStore((s) => s.requestSeek);

  const { pointerRef, stepPointer } = usePointer();
  const { unlockAndPlay, sampleAudio, getExactTime } = useAudioAnalyser();

  // Respect OS prefers-reduced-motion automatically
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(media.matches);
    const onChange = (event: MediaQueryListEvent): void => {
      setReducedMotion(event.matches);
    };
    media.addEventListener('change', onChange);
    return () => {
      media.removeEventListener('change', onChange);
    };
  }, [setReducedMotion]);

  // Support ?autostart=1, ?scene=<SceneId>, and ?end=1 for direct chapter & cover testing
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      enterExperience();
    }
    const requestedScene = params.get('scene') as SceneId | null;
    if (requestedScene) {
      const cue = SCENE_CUES.find((c) => c.id === requestedScene);
      if (cue) {
        requestSeek(cue.startTime + 2.5);
      }
    }
    if (params.get('end') === '1') {
      enterExperience();
      markEnded();
    }
  }, [enterExperience, markEnded, requestSeek]);

  // Autonomous story unfolding: only advances when unpaused and audio is not driving time
  useEffect(() => {
    if (!hasEntered || hasEnded || isPlaying || isPaused || isCalibrating) {
      return;
    }
    const timerId = window.setInterval(() => {
      usePlayerStore.getState().advanceStoryArc(0.1);
    }, 100);
    return () => {
      window.clearInterval(timerId);
    };
  }, [hasEntered, hasEnded, isPlaying, isPaused, isCalibrating]);

  // Global keyboard shortcuts outside Calibrate Mode
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      const store = usePlayerStore.getState();
      if (!store.hasEntered || store.isCalibrating) {
        return;
      }
      if (event.key === 'Escape' && store.isLyricsOpen) {
        store.toggleLyricsReader();
        return;
      }
      if (store.hasEnded) {
        return;
      }
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') {
        return;
      }
      if (event.code === 'Space') {
        event.preventDefault();
        store.togglePlay();
      } else if (event.key.toLowerCase() === 'm') {
        store.toggleMute();
      } else if (event.key.toLowerCase() === 'l') {
        store.toggleLyricsReader();
      } else if (event.key.toLowerCase() === 'c') {
        store.toggleCaptions();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleReplay = useCallback(async (): Promise<void> => {
    replayStory();
    await unlockAndPlay();
  }, [replayStory, unlockAndPlay]);

  const handleReadLyricsFromEnd = useCallback((): void => {
    dismissEndCover();
    if (!usePlayerStore.getState().isLyricsOpen) {
      toggleLyricsReader();
    }
  }, [dismissEndCover, toggleLyricsReader]);

  const showStageChrome = hasEntered && !hasEnded;
  const appState = !hasEntered
    ? 'cover'
    : hasEnded
      ? 'ended'
      : isPlaying
        ? 'playing'
        : isPaused
          ? 'paused'
          : 'autonomous';

  return (
    <main
      data-state={appState}
      data-scene={activeSceneId}
      data-story-phase={storyPhase}
      data-chapter={storyCueIndex}
      className="relative flex h-dvh w-full flex-col overflow-hidden bg-[#050505] text-[#F2EFE9]"
    >
      <SpeedInsights />
      {/* Top navigation & slim chapter narration bar (outside canvas — zero overlap) */}
      {showStageChrome && <TopBar />}
      {showStageChrome && <ChapterBanner />}

      {/* Dedicated unobstructed ASCII stage + optional docked Lyrics panel */}
      <div className="relative flex flex-1 min-h-0 w-full overflow-hidden">
        <div className="relative flex-1 min-w-0 h-full">
          <AsciiCanvas
            pointerRef={pointerRef}
            stepPointer={stepPointer}
            sampleAudio={sampleAudio}
            getExactTime={getExactTime}
          />
        </div>

        <AnimatePresence>
          {showStageChrome && isLyricsOpen && <LyricsReader key="lyrics-reader" />}
        </AnimatePresence>
      </div>

      {/* Slim single-line subtitle strip & playback footer (outside canvas — zero overlap) */}
      {showStageChrome && showCaptions && <SubtitleBar />}
      {showStageChrome && <PlaybackBar />}

      {/* Opaque Start & End Covers */}
      <AnimatePresence mode="wait">
        {!hasEntered && <EnterScreen key="enter-screen" onEnter={unlockAndPlay} />}
        {hasEntered && hasEnded && (
          <EndScreen
            key="end-screen"
            onReplay={handleReplay}
            onReadLyrics={handleReadLyricsFromEnd}
            onExplore={dismissEndCover}
          />
        )}
      </AnimatePresence>

      {/* Calibrate Mode modal */}
      <AnimatePresence>
        {showStageChrome && isCalibrating && (
          <CalibrateMode key="calibrate" getExactTime={getExactTime} />
        )}
      </AnimatePresence>
    </main>
  );
}
