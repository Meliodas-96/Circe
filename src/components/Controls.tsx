/**
 * Compact docked playback controls and 3-zone top bar positioned cleanly outside
 * the ASCII <canvas> stage so animations are never obscured.
 */

import { useEffect, useState } from 'react';
import {
  BookOpen,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  SlidersHorizontal,
  Subtitles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  SCENE_CUES,
  TRACK_METADATA,
  UNIQUE_SCENES,
  formatTime,
} from '../data/timeline';
import { usePlayerStore } from '../store/usePlayerStore';

export function TopBar() {
  const activeSceneId = usePlayerStore((s) => s.activeSceneId);
  const activeSceneLabel = usePlayerStore((s) => s.activeSceneLabel);
  const audioError = usePlayerStore((s) => s.audioError);
  const isCalibrating = usePlayerStore((s) => s.isCalibrating);

  const requestSeek = usePlayerStore((s) => s.requestSeek);
  const toggleCalibrateMode = usePlayerStore((s) => s.toggleCalibrateMode);

  return (
    <>
      <header
        data-ui-control="true"
        className="shrink-0 z-20 flex h-12 items-center justify-between gap-4 sm:gap-8 border-b border-[#1D1819] bg-[#050505] px-4 sm:px-6"
      >
        <span className="font-serif text-xl sm:text-2xl font-semibold tracking-[0.16em] text-[#F2EFE9] whitespace-nowrap shrink-0">
          CIRCE
        </span>

        {/* Direct chapter navigation (triggers smooth ASCII transitions) */}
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

        {/* Compact chapter label on smaller viewports */}
        <p className="lg:hidden font-mono text-xs text-[#C9C1B9] truncate">{activeSceneLabel}</p>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={toggleCalibrateMode}
            aria-pressed={isCalibrating}
            className={`inline-flex h-8 items-center gap-2 border px-3 font-mono text-xs transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F2EFE9] ${
              isCalibrating
                ? 'border-[#DC143C] bg-[#DC143C] text-[#F2EFE9]'
                : 'border-[#2D2929] bg-[#0B0A0A] text-[#E2DBD4] hover:border-[#DC143C] hover:text-[#F2EFE9]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Calibrate</span>
          </button>
        </div>
      </header>

      {/* Audio error notice */}
      {audioError && (
        <div
          role="alert"
          data-ui-control="true"
          className="fixed left-1/2 top-20 z-30 -translate-x-1/2 border border-[#DC143C] bg-[#0B0A0A] px-4 py-2 font-mono text-xs text-[#F2EFE9]"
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
      className="shrink-0 z-20 border-t border-[#231F1F] bg-[#050505] px-4 sm:px-6 pb-2.5 pt-1.5"
    >
      {/* Scrubber with chapter markers & crisp xerox playhead */}
      <div className="relative flex items-center py-0.5">
        <div className="pointer-events-none absolute inset-x-0 h-[3px] bg-[#242020]">
          <div
            className="h-full bg-[#DC143C] transition-[width] duration-75"
            style={{ width: `${progressPct}%` }}
          />
          <span
            style={{ left: `${progressPct}%` }}
            className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 bg-[#F2EFE9] border border-[#DC143C]"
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
          className="relative z-10 h-4 w-full cursor-pointer opacity-0"
        />
      </div>

      {/* Controls row */}
      <div className="mt-1 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? 'Pause playback' : 'Play track'}
            className="inline-flex h-9 w-9 items-center justify-center border border-[#342E2E] bg-[#110E0E] text-[#F2EFE9] transition-colors duration-150 hover:border-[#DC143C] hover:bg-[#DC143C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F2EFE9] shrink-0 cursor-pointer"
          >
            {isPlaying ? (
              <Pause className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current translate-x-[1px]" aria-hidden="true" />
            )}
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2 font-mono text-xs tabular-nums text-[#F2EFE9]">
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

        <div className="flex items-center gap-2 shrink-0">
          {/* Volume control */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted || volume === 0 ? 'Unmute audio' : 'Mute audio'}
              className="inline-flex h-9 w-9 items-center justify-center text-[#C9C1B9] transition-colors duration-150 hover:text-[#F2EFE9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F2EFE9] cursor-pointer"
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
            data-testid="captions-toggle"
            title={showCaptions ? 'Hide subtitle bar' : 'Show subtitle bar'}
            className={`inline-flex h-9 items-center gap-1.5 border px-2.5 font-mono text-xs transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F2EFE9] whitespace-nowrap shrink-0 cursor-pointer ${
              showCaptions
                ? 'border-[#3C3334] bg-[#120F10] text-[#F2EFE9] hover:border-[#DC143C]'
                : 'border-[#252021] bg-[#080707] text-[#8E857E] hover:border-[#DC143C] hover:text-[#F2EFE9]'
            }`}
          >
            <Subtitles className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden md:inline">CC</span>
          </button>

          {/* Clean docked Lyrics Reader toggle */}
          <button
            type="button"
            onClick={toggleLyricsReader}
            aria-pressed={isLyricsOpen}
            data-testid="lyrics-toggle"
            className={`inline-flex h-9 items-center gap-1.5 border px-3 font-mono text-xs transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F2EFE9] whitespace-nowrap shrink-0 cursor-pointer ${
              isLyricsOpen
                ? 'border-[#DC143C] bg-[#DC143C] text-[#F2EFE9]'
                : 'border-[#2D2929] bg-[#0B0A0A] text-[#E2DBD4] hover:border-[#DC143C] hover:text-[#F2EFE9]'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Lyrics</span>
          </button>

          {/* Fullscreen toggle */}
          <button
            type="button"
            onClick={() => void handleToggleFullscreen()}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            className="inline-flex h-9 w-9 items-center justify-center border border-[#2D2929] text-[#C9C1B9] transition-colors duration-150 hover:border-[#DC143C] hover:text-[#F2EFE9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F2EFE9] shrink-0 cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </footer>
  );
}
