/**
 * Opaque Gothic Xerox End Cover shown when "Circe" reaches its finale (2:12),
 * allowing viewers to replay the entire visual story, open the full Lyrics Reader,
 * or return to explore individual chapters.
 */

import { motion } from 'motion/react';
import { BookOpen, Compass, RotateCcw } from 'lucide-react';
import { TRACK_METADATA, formatTime } from '../data/timeline';
import { usePlayerStore } from '../store/usePlayerStore';

export interface EndScreenProps {
  onReplay: () => Promise<void>;
  onReadLyrics: () => void;
  onExplore: () => void;
}

export function EndScreen({ onReplay, onReadLyrics, onExplore }: EndScreenProps) {
  const reducedMotion = usePlayerStore((s) => s.reducedMotion);

  return (
    <motion.section
      data-ui-control="true"
      data-testid="end-cover"
      aria-label="Circe finale cover"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reducedMotion ? 0.15 : 0.7, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#050505] p-4 sm:p-8"
    >
      <div className="relative flex h-full w-full max-w-5xl flex-col items-center justify-between border border-[#241D1E] bg-[#050505] px-6 py-8 sm:px-12 sm:py-12">
        {/* Corner xerox registration marks */}
        <span aria-hidden="true" className="pointer-events-none absolute -top-[1px] -left-[1px] h-4 w-4 border-t-2 border-l-2 border-[#DC143C]" />
        <span aria-hidden="true" className="pointer-events-none absolute -top-[1px] -right-[1px] h-4 w-4 border-t-2 border-r-2 border-[#DC143C]" />
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-[1px] -left-[1px] h-4 w-4 border-b-2 border-l-2 border-[#DC143C]" />
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-[1px] -right-[1px] h-4 w-4 border-b-2 border-r-2 border-[#DC143C]" />

        {/* Top finale metadata line */}
        <div className="flex w-full items-center justify-between gap-4 border-b border-[#1E191A] pb-4 font-mono text-[11px] sm:text-xs tracking-[0.2em] text-[#A89F98]">
          <span>FINALE · CHAPTER VIII</span>
          <span className="tabular-nums text-[#C9C1B9]">
            {TRACK_METADATA.title.toUpperCase()} — {TRACK_METADATA.artist.toUpperCase()} ·{' '}
            {formatTime(TRACK_METADATA.duration)}
          </span>
        </div>

        {/* Center finale composition */}
        <div className="my-auto flex max-w-2xl flex-col items-center py-6 text-center">
          {/* Closed eye & rising ash sigil */}
          <svg
            width="60"
            height="48"
            viewBox="0 0 60 48"
            fill="none"
            aria-hidden="true"
            className="mb-6 text-[#DC143C]"
          >
            <path d="M8 24C15 31 22 34 30 34C38 34 45 31 52 24" stroke="#F2EFE9" strokeWidth="1.35" />
            <line x1="16" y1="30" x2="13" y2="36" stroke="#8C837C" strokeWidth="1" />
            <line x1="30" y1="34" x2="30" y2="41" stroke="currentColor" strokeWidth="1.2" />
            <line x1="44" y1="30" x2="47" y2="36" stroke="#8C837C" strokeWidth="1" />
            <circle cx="24" cy="14" r="1.5" fill="currentColor" />
            <circle cx="31" cy="9" r="1.2" fill="#F2EFE9" />
            <circle cx="37" cy="16" r="1.2" fill="currentColor" />
          </svg>

          <p className="font-mono text-xs tracking-[0.26em] text-[#DC143C]">
            OH MY DARLING CIRCE
          </p>

          <h2 className="mt-3 font-serif text-5xl sm:text-6xl md:text-7xl font-semibold tracking-[0.08em] text-[#F2EFE9] leading-[1.05]">
            WHAT HAVE YOU DONE?
          </h2>

          <p className="mt-6 max-w-lg font-mono text-xs sm:text-sm leading-relaxed text-[#CFC7BF]">
            The crimson goblet lies empty and every beast fades into rising ash. Eight chapters
            complete — replay from the first drop of wine or read the full lyrics.
          </p>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => void onReplay()}
              className="inline-flex min-h-[48px] items-center justify-center gap-2.5 border border-[#DC143C] bg-[#DC143C] px-8 py-3 font-mono text-xs sm:text-sm font-semibold tracking-[0.18em] text-[#F2EFE9] transition-colors duration-150 hover:bg-[#E11D48] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F2EFE9] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>REPLAY STORY</span>
            </button>

            <button
              type="button"
              onClick={onReadLyrics}
              className="inline-flex min-h-[48px] items-center justify-center gap-2.5 border border-[#342D2D] bg-[#0D0B0B] px-6 py-3 font-mono text-xs sm:text-sm tracking-[0.14em] text-[#E8E2DC] transition-colors duration-150 hover:border-[#DC143C] hover:text-[#F2EFE9] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F2EFE9] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              <span>READ LYRICS</span>
            </button>

            <button
              type="button"
              onClick={onExplore}
              className="inline-flex min-h-[48px] items-center justify-center gap-2.5 border border-[#262020] bg-transparent px-6 py-3 font-mono text-xs sm:text-sm tracking-[0.14em] text-[#A89F98] transition-colors duration-150 hover:border-[#6B625D] hover:text-[#F2EFE9] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F2EFE9] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Compass className="h-4 w-4" aria-hidden="true" />
              <span>EXPLORE CHAPTERS</span>
            </button>
          </div>
        </div>

        {/* Bottom colophon */}
        <div className="w-full border-t border-[#1E191A] pt-4 text-center font-mono">
          <p className="text-[11px] tracking-[0.16em] text-[#7D746D]">
            WAS IT ALL A LIE, WAS IT ALL PRETEND?
          </p>
          <p className="mt-1.5 text-[10px] tracking-[0.14em] text-[#6A625D]">
            developed by Ali
          </p>
        </div>
      </div>
    </motion.section>
  );
}
