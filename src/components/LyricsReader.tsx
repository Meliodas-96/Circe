/**
 * Clean, fully opaque full-lyrics reader drawer for "Circe" by Zak Azoury.
 * Groups all 32 lyrics by narrative chapter, highlights the active line live,
 * and allows clicking any line to seek directly to that moment.
 */

import { useEffect, useMemo, useRef } from 'react';
import { motion } from 'motion/react';
import { BookOpen, X } from 'lucide-react';
import {
  LYRICS_TIMELINE,
  LyricLine,
  SCENE_CUES,
  TRACK_METADATA,
  formatTime,
} from '../data/timeline';
import { usePlayerStore } from '../store/usePlayerStore';

interface ChapterLyricsGroup {
  key: string;
  label: string;
  subtitle: string;
  lines: LyricLine[];
}

export function LyricsReader() {
  const activeLyricIndex = usePlayerStore((s) => s.activeLyricIndex);
  const reducedMotion = usePlayerStore((s) => s.reducedMotion);
  const toggleLyricsReader = usePlayerStore((s) => s.toggleLyricsReader);
  const requestSeek = usePlayerStore((s) => s.requestSeek);

  const activeLineRef = useRef<HTMLButtonElement | null>(null);

  const groupedChapters = useMemo<ChapterLyricsGroup[]>(() => {
    const groups: ChapterLyricsGroup[] = [];
    for (let i = 0; i < SCENE_CUES.length; i++) {
      const cue = SCENE_CUES[i];
      const lines = LYRICS_TIMELINE.filter(
        (line) => line.time >= cue.startTime && line.time < cue.endTime,
      );
      if (lines.length > 0) {
        groups.push({
          key: `${cue.id}-${cue.startTime}`,
          label: cue.label,
          subtitle: cue.subtitle,
          lines,
        });
      }
    }
    return groups;
  }, []);

  useEffect(() => {
    if (activeLineRef.current) {
      activeLineRef.current.scrollIntoView({
        block: 'nearest',
        behavior: reducedMotion ? 'auto' : 'smooth',
      });
    }
  }, [activeLyricIndex, reducedMotion]);

  return (
    <motion.aside
      role="dialog"
      aria-label="Full lyrics reader"
      data-ui-control="true"
      data-testid="lyrics-reader"
      initial={reducedMotion ? { opacity: 0 } : { opacity: 0, x: 24 }}
      animate={reducedMotion ? { opacity: 1 } : { opacity: 1, x: 0 }}
      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: 24 }}
      transition={{ duration: reducedMotion ? 0.12 : 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="absolute inset-0 z-30 lg:relative lg:inset-auto lg:w-[370px] shrink-0 flex h-full flex-col lg:border-l border-[#2B2425] bg-[#060505] text-[#F2EFE9]"
    >
      {/* Reader header */}
      <div className="flex items-center justify-between gap-3 border-b border-[#221D1E] px-4 sm:px-5 py-3 sm:py-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-[#DC143C] shrink-0" aria-hidden="true" />
            <h2 className="font-serif text-lg sm:text-xl font-semibold tracking-[0.12em] text-[#F2EFE9]">
              LYRICS
            </h2>
          </div>
          <p className="mt-0.5 truncate font-mono text-[11px] tracking-[0.08em] text-[#9E958E]">
            {TRACK_METADATA.title} — {TRACK_METADATA.artist} · {LYRICS_TIMELINE.length} lines
          </p>
        </div>

        <button
          type="button"
          onClick={toggleLyricsReader}
          aria-label="Close lyrics reader"
          className="inline-flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center border border-[#2F2829] text-[#C9C1B9] transition-colors duration-150 hover:border-[#DC143C] hover:text-[#F2EFE9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F2EFE9] shrink-0 cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Scrollable chapter-grouped lyrics */}
      <div className="flex-1 overflow-y-auto overscroll-contain px-4 sm:px-5 py-4 space-y-6">
        {groupedChapters.map((group) => (
          <section key={group.key} aria-label={group.label}>
            <div className="mb-2.5 flex items-baseline justify-between gap-2 border-b border-[#1E191A] pb-1.5">
              <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#DC143C]">
                {group.label}
              </h3>
              <span className="truncate font-mono text-[10px] text-[#7D746D]">
                {group.subtitle}
              </span>
            </div>

            <div className="space-y-1">
              {group.lines.map((line) => {
                const isActive = line.id === activeLyricIndex;
                return (
                  <button
                    key={line.id}
                    ref={isActive ? activeLineRef : undefined}
                    type="button"
                    onClick={() => requestSeek(line.time + 0.05)}
                    aria-current={isActive ? 'true' : undefined}
                    className={`flex min-h-[44px] w-full items-center gap-3 border-l-2 px-3 py-2.5 sm:py-2 text-left font-mono transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#F2EFE9] ${
                      isActive
                        ? 'border-[#DC143C] bg-[#160B0D] text-[#F2EFE9]'
                        : 'border-transparent bg-transparent text-[#BEB6AE] hover:border-[#4A3A3D] hover:bg-[#110E0F] hover:text-[#F2EFE9]'
                    }`}
                  >
                    <span
                      className={`w-10 shrink-0 text-[11px] tabular-nums ${
                        isActive ? 'text-[#FF4D6D]' : 'text-[#736B65]'
                      }`}
                    >
                      {formatTime(line.time)}
                    </span>
                    <span
                      className={`text-[13px] leading-relaxed ${
                        isActive ? 'font-semibold text-[#F2EFE9]' : 'font-normal'
                      }`}
                    >
                      {line.text}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      {/* Footer guidance */}
      <div className="border-t border-[#221D1E] bg-[#090808] px-4 sm:px-5 py-2.5 font-mono text-[11px] text-[#8E857E]">
        Tap or click any lyric line to jump straight to that moment.
      </div>
    </motion.aside>
  );
}
