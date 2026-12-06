/**
 * Ultra-slim, non-overlapping cinema bars for chapter narration and
 * synchronized active lyrics — docked cleanly outside the ASCII <canvas>
 * so zero animations or figures are ever obscured.
 */

import { useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { LYRICS_TIMELINE, isAccentWord } from '../data/timeline';
import { StoryPhase, dissolveTextToAscii } from '../lib/storyStateMachine';
import { usePlayerStore } from '../store/usePlayerStore';

export function ChapterBanner() {
  const activeStoryBeat = usePlayerStore((s) => s.activeStoryBeat);
  const storyPhase = usePlayerStore((s) => s.storyPhase);
  const narrationReveal = usePlayerStore((s) => s.narrationReveal);
  const currentTime = usePlayerStore((s) => s.currentTime);
  const reducedMotion = usePlayerStore((s) => s.reducedMotion);

  const displayedBeat = useMemo(() => {
    if (reducedMotion || storyPhase === StoryPhase.Climax) {
      return activeStoryBeat;
    }
    return dissolveTextToAscii(activeStoryBeat, narrationReveal, currentTime);
  }, [activeStoryBeat, narrationReveal, currentTime, storyPhase, reducedMotion]);

  const isNarrationActive =
    storyPhase === StoryPhase.Narration || storyPhase === StoryPhase.Entering;

  return (
    <div
      aria-label="Chapter narration"
      data-ui-control="true"
      className="shrink-0 flex h-6 sm:h-7 items-center justify-center border-b border-[#1A1617] bg-[#050505] px-3 sm:px-4 overflow-hidden"
    >
      <AnimatePresence mode="wait">
        <motion.p
          key={activeStoryBeat}
          data-testid="story-beat"
          data-story-phase={storyPhase}
          initial={{ opacity: 0 }}
          animate={{ opacity: storyPhase === StoryPhase.Dissolving ? 0.72 : 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reducedMotion ? 0.08 : 0.3 }}
          className={`truncate font-mono text-[10px] sm:text-[11px] tracking-[0.06em] sm:tracking-[0.08em] transition-colors duration-300 ${
            isNarrationActive ? 'text-[#F2EFE9]' : 'text-[#A89F98]'
          }`}
        >
          {displayedBeat || activeStoryBeat}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}

export function SubtitleBar() {
  const activeIndex = usePlayerStore((s) => s.activeLyricIndex);
  const reducedMotion = usePlayerStore((s) => s.reducedMotion);

  const currentLine = activeIndex >= 0 ? LYRICS_TIMELINE[activeIndex] : null;

  return (
    <section
      aria-label="Synchronized lyrics"
      aria-live="polite"
      data-ui-control="true"
      data-testid="subtitle-bar"
      className="shrink-0 flex min-h-[38px] sm:min-h-[42px] items-center justify-center border-t border-[#221C1D] bg-[#050505] px-3 sm:px-4 py-1.5 text-center"
    >
      <AnimatePresence mode="wait">
        {currentLine ? (
          <motion.p
            key={`curr-${currentLine.id}`}
            data-testid="active-lyric"
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: reducedMotion ? 0.1 : 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-full font-mono text-[13px] sm:text-base md:text-lg font-semibold tracking-wide text-[#F2EFE9] leading-snug text-balance"
          >
            {currentLine.text.split(' ').map((word, wordIdx) => {
              const accent = isAccentWord(word, currentLine.accentWords);
              return (
                <span
                  key={`${currentLine.id}-${wordIdx}`}
                  className="inline-block mr-[0.34em] last:mr-0"
                >
                  {accent ? (
                    <motion.span
                      animate={
                        reducedMotion
                          ? undefined
                          : {
                              x: [0, -1, 1, 0],
                              textShadow: [
                                '0 0 0 rgba(220,20,60,0)',
                                '-1.5px 0 0 rgba(34,211,238,0.85), 1.5px 0 0 rgba(255,30,66,0.95)',
                                '0 0 10px rgba(220,20,60,0.45)',
                              ],
                            }
                      }
                      transition={{
                        duration: 0.38,
                        repeat: reducedMotion ? 0 : 1,
                        repeatDelay: 1.4,
                      }}
                      className="inline-block text-[#FF2E50]"
                    >
                      {word}
                    </motion.span>
                  ) : (
                    word
                  )}
                </span>
              );
            })}
          </motion.p>
        ) : (
          <motion.p
            key="intro-cue"
            data-testid="active-lyric"
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.6 }}
            exit={{ opacity: 0 }}
            className="font-mono text-xs sm:text-sm tracking-[0.18em] text-[#8E857E]"
          >
            — instrumental prologue —
          </motion.p>
        )}
      </AnimatePresence>
    </section>
  );
}
