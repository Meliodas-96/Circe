/**
 * Opaque Gothic Xerox Start Cover for "Circe" by Zak Azoury.
 * Presents clean, unobstructed typography and chapter overview before
 * unlocking Web Audio playback and revealing the live 60 FPS ASCII stage.
 */

import { useState } from 'react';
import { motion } from 'motion/react';
import { Play } from 'lucide-react';
import { TRACK_METADATA, UNIQUE_SCENES, formatTime } from '../data/timeline';
import { usePlayerStore } from '../store/usePlayerStore';

export interface EnterScreenProps {
  onEnter: () => Promise<void>;
}

export function EnterScreen({ onEnter }: EnterScreenProps) {
  const [isEntering, setIsEntering] = useState(false);
  const reducedMotion = usePlayerStore((s) => s.reducedMotion);

  const handleEnterClick = async (): Promise<void> => {
    setIsEntering(true);
    await onEnter();
    setIsEntering(false);
  };

  return (
    <motion.section
      data-ui-control="true"
      data-testid="start-cover"
      aria-label="Circe start cover"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reducedMotion ? 0.15 : 0.65, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-30 overflow-y-auto overscroll-contain bg-[#050505] p-3 sm:p-8 pt-safe pb-safe"
    >
      <div className="mx-auto flex min-h-full w-full max-w-5xl items-stretch">
        {/* Editorial hairline poster frame */}
        <div className="relative flex min-h-full w-full flex-col items-center justify-between border border-[#241D1E] bg-[#050505] px-4 py-5 sm:px-12 sm:py-12">
          {/* Corner xerox registration marks */}
          <span aria-hidden="true" className="pointer-events-none absolute -top-[1px] -left-[1px] h-4 w-4 border-t-2 border-l-2 border-[#DC143C]" />
          <span aria-hidden="true" className="pointer-events-none absolute -top-[1px] -right-[1px] h-4 w-4 border-t-2 border-r-2 border-[#DC143C]" />
          <span aria-hidden="true" className="pointer-events-none absolute -bottom-[1px] -left-[1px] h-4 w-4 border-b-2 border-l-2 border-[#DC143C]" />
          <span aria-hidden="true" className="pointer-events-none absolute -bottom-[1px] -right-[1px] h-4 w-4 border-b-2 border-r-2 border-[#DC143C]" />

          {/* Top editorial metadata line */}
          <div className="flex w-full flex-col items-center justify-between gap-1 border-b border-[#1E191A] pb-3.5 text-center font-mono text-[10px] sm:flex-row sm:gap-4 sm:pb-4 sm:text-left sm:text-xs tracking-[0.16em] sm:tracking-[0.2em] text-[#A89F98]">
            <span className="uppercase">{TRACK_METADATA.artist}</span>
            <span className="tabular-nums text-[#C9C1B9]">
              {formatTime(TRACK_METADATA.duration)} · EIGHT-CHAPTER ASCII MYTH
            </span>
          </div>

          {/* Center hero typography */}
          <div className="my-auto flex w-full max-w-2xl flex-col items-center py-5 sm:py-6 text-center">
            {/* Minimal Gothic Xerox eclipse & chalice crest */}
            <svg
              width="56"
              height="56"
              viewBox="0 0 56 56"
              fill="none"
              aria-hidden="true"
              className="mb-4 h-11 w-11 sm:mb-6 sm:h-14 sm:w-14 text-[#DC143C]"
            >
              <circle cx="28" cy="28" r="24" stroke="#2D2324" strokeWidth="1" />
              <circle cx="28" cy="28" r="15" stroke="currentColor" strokeWidth="1.25" />
              <path d="M12 28C17 20.5 22.5 18 28 18C33.5 18 39 20.5 44 28C39 35.5 33.5 38 28 38C22.5 38 17 35.5 12 28Z" stroke="#F2EFE9" strokeWidth="1.15" />
              <circle cx="28" cy="28" r="4" fill="currentColor" />
              <line x1="28" y1="2" x2="28" y2="10" stroke="currentColor" strokeWidth="1" />
              <line x1="28" y1="46" x2="28" y2="54" stroke="currentColor" strokeWidth="1" />
            </svg>

            <h1 className="font-serif text-6xl sm:text-8xl md:text-9xl font-semibold tracking-[0.14em] text-[#F2EFE9] leading-none">
              CIRCE
            </h1>

            <p className="mt-3 sm:mt-4 font-serif text-base sm:text-xl italic tracking-[0.06em] text-[#DC143C]">
              Honey dripping crimson wine
            </p>

            <p className="mt-4 sm:mt-6 max-w-lg font-mono text-xs sm:text-sm leading-relaxed text-[#CFC7BF]">
              An interactive ASCII visual story synchronized to &ldquo;{TRACK_METADATA.title}&rdquo;
              by {TRACK_METADATA.artist}. Drag or move to bend the spell, tap or click to fracture
              the frame, or watch all eight chapters unfold automatically.
            </p>

            <div className="mt-7 sm:mt-9 flex w-full flex-col items-center">
              <button
                type="button"
                onClick={() => void handleEnterClick()}
                disabled={isEntering}
                className="inline-flex min-h-[52px] w-full max-w-[260px] sm:w-auto sm:max-w-none items-center justify-center gap-3 border border-[#DC143C] bg-[#DC143C] px-10 sm:px-12 py-3.5 font-mono text-sm font-semibold tracking-[0.2em] text-[#F2EFE9] transition-colors duration-150 hover:bg-[#E11D48] active:bg-[#BE123C] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F2EFE9] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                <span>{isEntering ? 'STARTING...' : 'ENTER'}</span>
              </button>
            </div>
          </div>

          {/* Bottom 8-chapter narrative index */}
          <div className="w-full border-t border-[#1E191A] pt-3.5 sm:pt-4 text-center">
            <p className="font-mono text-[10px] sm:text-[11px] leading-relaxed tracking-[0.08em] sm:tracking-[0.1em] text-[#8E857E]">
              {UNIQUE_SCENES.map((scene, index) => (
                <span key={`${scene.id}-${scene.startTime}`}>
                  <span className="text-[#C9C1B9]">{scene.shortLabel}</span>
                  {index < UNIQUE_SCENES.length - 1 && (
                    <span className="mx-1.5 sm:mx-2 text-[#473E3E]" aria-hidden="true">
                      ·
                    </span>
                  )}
                </span>
              ))}
            </p>
          </div>
        </div>
      </div>
    </motion.section>
  );
}
