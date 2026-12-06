/**
 * Compact docked playback controls and 3-zone top bar positioned cleanly outside
 * the ASCII <canvas> stage so animations are never obscured.
 */

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  ChevronDown,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  SlidersHorizontal,
  Subtitles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  SCENE_CUES,
  TRACK_METADATA,
  UNIQUE_SCENES,
  formatTime,
} from '../data/timeline';
import { usePlayerStore } from '../store/usePlayerStore';

export function TopBar() {
  const [isChapterMenuOpen, setIsChapterMenuOpen] = useState(false);

  const activeSceneId = usePlayerStore((s) => s.activeSceneId);
  const activeSceneLabel = usePlayerStore((s) => s.activeSceneLabel);
  const audioError = usePlayerStore((s) => s.audioError);
  const isCalibrating = usePlayerStore((s) => s.isCalibrating);
  const reducedMotion = usePlayerStore((s) => s.reducedMotion);

  const requestSeek = usePlayerStore((s) => s.requestSeek);
  const toggleCalibrateMode = usePlayerStore((s) => s.toggleCalibrateMode);

  useEffect(() => {
    if (!isChapterMenuOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setIsChapterMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isChapterMenuOpen]);

  const handleSelectChapter = (startTime: number): void => {
    requestSeek(startTime + 0.2);
    setIsChapterMenuOpen(false);
  };

  return (
    <>
      <header
        data-ui-control="true"
        className="shrink-0 z-20 pt-safe border-b border-[#1D1819] bg-[#050505]"
      >
        <div className="flex h-12 items-center justify-between gap-2 sm:gap-6 px-3 sm:px-6">
          <span className="font-serif text-lg sm:text-2xl font-semibold tracking-[0.16em] text-[#F2EFE9] whitespace-nowrap shrink-0">
            CIRCE
          </span>

          {/* Desktop direct chapter navigation (triggers smooth ASCII transitions) */}
          <nav aria-label="Story chapters" className="hidden lg:flex items-center gap-1.5">
            {UNIQUE_SCENES.map((scene) => {
              const isActive = scene.id === activeSceneId;
              return (
                <button
                  key={`${scene.id}-${scene.startTime}`}
                  type="button"
                  onClick={() => requestSeek(scene.startTime + 0.2)}
                  aria-current={isActive ? 'true' : undefined}
                  title={`${scene.label} — ${scene.subtitle}`}
                  className={`px-2.5 py-1 font-mono text-xs transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F2EFE9] ${
                    isActive
                      ? 'text-[#F2EFE9] border-b border-[#DC143C]'
                      : 'text-[#8C837C] hover:text-[#F2EFE9]'
                  }`}
                >
                  {scene.shortLabel}
                </button>
              );
            })}
          </nav>

          {/* Mobile & tablet interactive chapter picker */}
          <button
            type="button"
            onClick={() => setIsChapterMenuOpen((open) => !open)}
            aria-expanded={isChapterMenuOpen}
            aria-controls="mobile-chapter-sheet"
            aria-label={`Switch chapter, current: ${activeSceneLabel}`}
            data-testid="mobile-chapter-trigger"
            className="lg:hidden inline-flex min-h-[44px] max-w-[58vw] items-center justify-center gap-1.5 px-2.5 font-mono text-xs text-[#E8E2DC] transition-colors duration-150 hover:text-[#F2EFE9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F2EFE9] cursor-pointer"
          >
            <span className="truncate">{activeSceneLabel}</span>
            <ChevronDown
              className={`h-3.5 w-3.5 shrink-0 text-[#DC143C] transition-transform duration-150 ${
                isChapterMenuOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => {
                setIsChapterMenuOpen(false);
                toggleCalibrateMode();
              }}
              aria-pressed={isCalibrating}
              aria-label="Calibrate lyrics"
              className={`inline-flex h-11 min-w-[44px] sm:h-8 sm:min-w-0 items-center justify-center gap-2 border px-2.5 sm:px-3 font-mono text-xs transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F2EFE9] ${
                isCalibrating
                  ? 'border-[#DC143C] bg-[#DC143C] text-[#F2EFE9]'
                  : 'border-[#2D2929] bg-[#0B0A0A] text-[#E2DBD4] hover:border-[#DC143C] hover:text-[#F2EFE9]'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Calibrate</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile & tablet chapter selector bottom sheet */}
      <AnimatePresence>
        {isChapterMenuOpen && (
          <motion.div
            data-ui-control="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0.08 : 0.18 }}
            className="fixed inset-0 z-40 flex items-end justify-center bg-black/75 lg:hidden"
            onClick={() => setIsChapterMenuOpen(false)}
          >
            <motion.nav
              id="mobile-chapter-sheet"
              role="dialog"
              aria-label="Select story chapter"
              data-testid="mobile-chapter-sheet"
              initial={reducedMotion ? { opacity: 0 } : { y: '100%' }}
              animate={reducedMotion ? { opacity: 1 } : { y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { y: '100%' }}
              transition={{ duration: reducedMotion ? 0.1 : 0.24, ease: [0.16, 1, 0.3, 1] }}
              onClick={(event) => event.stopPropagation()}
              className="flex max-h-[80dvh] w-full max-w-lg flex-col border-t border-[#2E2526] bg-[#070606] pb-safe text-[#F2EFE9]"
            >
              <div className="flex justify-center pt-2.5 pb-1">
                <span aria-hidden="true" className="h-1 w-10 bg-[#352C2D]" />
              </div>

              <div className="flex items-center justify-between border-b border-[#1E191A] px-4 py-2.5">
                <div>
                  <h2 className="font-serif text-lg font-semibold tracking-[0.14em] text-[#F2EFE9]">
                    CHAPTERS
                  </h2>
                  <p className="font-mono text-[11px] text-[#9E958E]">
                    Jump directly to any visual act
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsChapterMenuOpen(false)}
                  aria-label="Close chapters menu"
                  className="inline-flex h-11 w-11 items-center justify-center border border-[#2F2829] text-[#C9C1B9] hover:border-[#DC143C] hover:text-[#F2EFE9] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F2EFE9]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <ul className="flex-1 divide-y divide-[#181415] overflow-y-auto overscroll-contain px-2 py-1">
                {UNIQUE_SCENES.map((scene) => {
                  const isActive = scene.id === activeSceneId;
                  return (
                    <li key={`${scene.id}-${scene.startTime}`}>
                      <button
                        type="button"
                        onClick={() => handleSelectChapter(scene.startTime)}
                        aria-current={isActive ? 'true' : undefined}
                        className={`flex min-h-[54px] w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#F2EFE9] ${
                          isActive
                            ? 'bg-[#180A0D] text-[#F2EFE9]'
                            : 'bg-transparent text-[#CFC7BF] active:bg-[#131011]'
                        }`}
                      >
                        <div className="min-w-0">
                          <p
                            className={`font-mono text-xs font-semibold tracking-[0.06em] ${
                              isActive ? 'text-[#FF385C]' : 'text-[#F2EFE9]'
                            }`}
                          >
                            {scene.label}
                          </p>
                          <p className="mt-0.5 truncate font-mono text-[11px] text-[#9E958E]">
                            {scene.subtitle}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-[11px] tabular-nums text-[#8E857E]">
                          {formatTime(scene.startTime)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </motion.nav>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Audio error notice */}
      {audioError && (
        <div
          role="alert"
          data-ui-control="true"
          className="fixed inset-x-4 top-16 sm:inset-x-auto sm:left-1/2 sm:top-20 z-30 sm:-translate-x-1/2 border border-[#DC143C] bg-[#0B0A0A] px-4 py-2 text-center font-mono text-xs text-[#F2EFE9]"
        >
          {audioError}
        </div>
      )}
    </>
  );
}

export function PlaybackBar() {
  const [isFullscreen, setIsFullscreen] = useState(false);

  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const currentTime = usePlayerStore((s) => s.currentTime);
  const duration = usePlayerStore((s) => s.duration);
  const volume = usePlayerStore((s) => s.volume);
  const isMuted = usePlayerStore((s) => s.isMuted);
  const audioLabel = usePlayerStore((s) => s.audioLabel);
  const showCaptions = usePlayerStore((s) => s.showCaptions);
  const isLyricsOpen = usePlayerStore((s) => s.isLyricsOpen);

  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const requestSeek = usePlayerStore((s) => s.requestSeek);
  const setVolume = usePlayerStore((s) => s.setVolume);
  const toggleMute = usePlayerStore((s) => s.toggleMute);
  const toggleCaptions = usePlayerStore((s) => s.toggleCaptions);
  const toggleLyricsReader = usePlayerStore((s) => s.toggleLyricsReader);

  useEffect(() => {
    const handleFsChange = (): void => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
    };
  }, []);

  const handleToggleFullscreen = async (): Promise<void> => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Embedded iframes may block fullscreen requests silently
    }
  };

  const safeDuration = duration > 0 ? duration : TRACK_METADATA.duration;
  const progressPct = Math.min(100, Math.max(0, (currentTime / safeDuration) * 100));

  return (
    <footer
      data-ui-control="true"
      className="shrink-0 z-20 pb-safe border-t border-[#231F1F] bg-[#050505]"
    >
      <div className="px-3 sm:px-6 pb-2 sm:pb-2.5 pt-1">
        {/* Scrubber with chapter markers, crisp xerox playhead, and generous touch hitbox */}
        <div className="relative flex items-center">
          <div className="pointer-events-none absolute inset-x-0 h-[3px] bg-[#242020]">
            <div
              className="h-full bg-[#DC143C] transition-[width] duration-75"
              style={{ width: `${progressPct}%` }}
            />
            <span
              style={{ left: `${progressPct}%` }}
              className="absolute top-1/2 h-3.5 w-3.5 sm:h-2.5 sm:w-2.5 -translate-x-1/2 -translate-y-1/2 bg-[#F2EFE9] border border-[#DC143C]"
            />
            {SCENE_CUES.map((cue) => {
              const leftPct = Math.min(100, (cue.startTime / safeDuration) * 100);
              return (
                <span
                  key={`${cue.id}-${cue.startTime}`}
                  style={{ left: `${leftPct}%` }}
                  className="absolute top-1/2 h-2 w-[1px] -translate-y-1/2 bg-[#7A716B]/70"
                />
              );
            })}
          </div>

          <input
            type="range"
            min={0}
            max={safeDuration}
            step={0.1}
            value={Math.min(currentTime, safeDuration)}
            onChange={(event) => requestSeek(Number(event.target.value))}
            aria-label="Track progress"
            className="relative z-10 h-7 sm:h-4 w-full cursor-pointer opacity-0"
          />
        </div>

        {/* Controls row */}
        <div className="mt-0.5 sm:mt-1 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? 'Pause playback' : 'Play track'}
              className="inline-flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center border border-[#342E2E] bg-[#110E0E] text-[#F2EFE9] transition-colors duration-150 hover:border-[#DC143C] hover:bg-[#DC143C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F2EFE9] shrink-0 cursor-pointer"
            >
              {isPlaying ? (
                <Pause className="h-4 w-4 sm:h-3.5 sm:w-3.5 fill-current" aria-hidden="true" />
              ) : (
                <Play
                  className="h-4 w-4 sm:h-3.5 sm:w-3.5 fill-current translate-x-[1px]"
                  aria-hidden="true"
                />
              )}
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2 font-mono text-[11px] sm:text-xs tabular-nums text-[#F2EFE9] whitespace-nowrap">
                <span data-testid="time-current">{formatTime(currentTime)}</span>
                <span className="text-[#6E6660]" aria-hidden="true">
                  /
                </span>
                <span className="text-[#9E958E]">{formatTime(safeDuration)}</span>
                <span className="hidden sm:inline text-[#5C544F]" aria-hidden="true">
                  ·
                </span>
                <span className="hidden sm:inline truncate max-w-[220px] md:max-w-[300px] text-[#A89F98]">
                  {audioLabel}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Volume control */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted || volume === 0 ? 'Unmute audio' : 'Mute audio'}
                className="inline-flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center text-[#C9C1B9] transition-colors duration-150 hover:text-[#F2EFE9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F2EFE9] cursor-pointer"
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={isMuted ? 0 : volume}
                onChange={(event) => setVolume(Number(event.target.value))}
                aria-label="Volume"
                className="hidden sm:block h-1 w-20 cursor-pointer"
              />
            </div>

            {/* Toggle slim subtitle bar on/off */}
            <button
              type="button"
              onClick={toggleCaptions}
              aria-pressed={showCaptions}
              aria-label={showCaptions ? 'Hide subtitle bar' : 'Show subtitle bar'}
              data-testid="captions-toggle"
              title={showCaptions ? 'Hide subtitle bar' : 'Show subtitle bar'}
              className={`inline-flex h-11 min-w-[44px] sm:h-9 sm:min-w-0 items-center justify-center gap-1.5 border px-2.5 font-mono text-xs transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F2EFE9] whitespace-nowrap shrink-0 cursor-pointer ${
                showCaptions
                  ? 'border-[#3C3334] bg-[#120F10] text-[#F2EFE9] hover:border-[#DC143C]'
                  : 'border-[#252021] bg-[#080707] text-[#8E857E] hover:border-[#DC143C] hover:text-[#F2EFE9]'
              }`}
            >
              <Subtitles className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
              <span className="hidden md:inline">CC</span>
            </button>

            {/* Clean docked Lyrics Reader toggle */}
            <button
              type="button"
              onClick={toggleLyricsReader}
              aria-pressed={isLyricsOpen}
              data-testid="lyrics-toggle"
              className={`inline-flex h-11 sm:h-9 items-center justify-center gap-1.5 border px-3 font-mono text-xs transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F2EFE9] whitespace-nowrap shrink-0 cursor-pointer ${
                isLyricsOpen
                  ? 'border-[#DC143C] bg-[#DC143C] text-[#F2EFE9]'
                  : 'border-[#2D2929] bg-[#0B0A0A] text-[#E2DBD4] hover:border-[#DC143C] hover:text-[#F2EFE9]'
              }`}
            >
              <BookOpen className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
              <span>Lyrics</span>
            </button>

            {/* Fullscreen toggle (desktop & tablet; iOS Safari does not support Fullscreen API) */}
            <button
              type="button"
              onClick={() => void handleToggleFullscreen()}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              className="hidden sm:inline-flex h-9 w-9 items-center justify-center border border-[#2D2929] text-[#C9C1B9] transition-colors duration-150 hover:border-[#DC143C] hover:text-[#F2EFE9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F2EFE9] shrink-0 cursor-pointer"
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Maximize2 className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
