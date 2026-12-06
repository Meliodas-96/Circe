/**
 * Calibrate Mode: press Space (or tap the button) at the start of each lyric line
 * while the song plays to record exact timestamps and copy the TypeScript array
 * directly into `src/data/timeline.ts`.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Copy, RotateCcw, Undo2, X } from 'lucide-react';
import {
  LYRICS_TIMELINE,
  formatCalibratedTimeline,
  formatTime,
} from '../data/timeline';
import { usePlayerStore } from '../store/usePlayerStore';

export interface CalibrateModeProps {
  getExactTime: () => number;
}

export function CalibrateMode({ getExactTime }: CalibrateModeProps) {
  const [copied, setCopied] = useState(false);

  const calibratedTimes = usePlayerStore((s) => s.calibratedTimes);
  const recordCalibratedTime = usePlayerStore((s) => s.recordCalibratedTime);
  const undoCalibratedTime = usePlayerStore((s) => s.undoCalibratedTime);
  const resetCalibratedTimes = usePlayerStore((s) => s.resetCalibratedTimes);
  const toggleCalibrateMode = usePlayerStore((s) => s.toggleCalibrateMode);

  const totalLines = LYRICS_TIMELINE.length;
  const recordedCount = calibratedTimes.length;
  const isComplete = recordedCount >= totalLines;
  const nextLine = !isComplete ? LYRICS_TIMELINE[recordedCount] : null;

  const stampCurrentLine = useCallback(() => {
    if (usePlayerStore.getState().calibratedTimes.length >= LYRICS_TIMELINE.length) {
      return;
    }
    recordCalibratedTime(getExactTime());
  }, [getExactTime, recordCalibratedTime]);

  // Blur header button on mount so Space immediately stamps timestamps instead of closing panel
  useEffect(() => {
    const active = document.activeElement;
    if (active instanceof HTMLElement) {
      active.blur();
    }
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.code === 'Space' && !event.repeat) {
        const activeTag = document.activeElement?.tagName;
        if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') {
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        stampCurrentLine();
      } else if (event.code === 'Backspace' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        undoCalibratedTime();
      } else if (event.code === 'Escape') {
        toggleCalibrateMode();
      }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => {
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
    };
  }, [stampCurrentLine, undoCalibratedTime, toggleCalibrateMode]);

  const exportedSnippet = useMemo(
    () => formatCalibratedTimeline(LYRICS_TIMELINE, calibratedTimes),
    [calibratedTimes],
  );

  const handleCopy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(exportedSnippet);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <motion.aside
      role="dialog"
      aria-label="Calibrate lyric timestamps"
      data-ui-control="true"
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 24 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-x-3 top-14 bottom-[102px] sm:inset-auto sm:right-4 sm:top-16 sm:bottom-24 z-30 flex sm:w-[420px] flex-col border border-[#2D2828] bg-[#080707]/96 p-3.5 sm:p-4"
    >
      <div className="flex items-start justify-between gap-3 border-b border-[#242020] pb-3">
        <div className="min-w-0">
          <h2 className="font-mono text-sm font-semibold text-[#F2EFE9]">
            Calibrate Lyrics
          </h2>
          <p className="mt-1 font-mono text-[11px] sm:text-xs text-[#9C938C] tabular-nums">
            {recordedCount} / {totalLines} stamped · Tap button or press Space
          </p>
        </div>
        <button
          type="button"
          onClick={toggleCalibrateMode}
          aria-label="Close calibrate mode"
          className="inline-flex h-11 w-11 sm:h-8 sm:w-8 shrink-0 items-center justify-center border border-[#2A2424] sm:border-transparent text-[#A89F98] hover:text-[#F2EFE9] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F2EFE9]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Next line card */}
      <div className="mt-3 border border-[#2A2424] bg-[#0F0C0C] p-3">
        {nextLine ? (
          <>
            <p className="font-mono text-[11px] text-[#9A918A]">
              Next line (#{nextLine.id + 1})
            </p>
            <p className="mt-1.5 font-mono text-sm font-semibold text-[#F2EFE9]">
              {nextLine.text}
            </p>
            <button
              type="button"
              onClick={stampCurrentLine}
              className="mt-3 min-h-[48px] sm:min-h-[40px] w-full border border-[#DC143C] bg-[#DC143C] px-3 py-2.5 font-mono text-xs font-semibold text-[#F2EFE9] transition-colors hover:bg-[#E11D48] active:bg-[#BE123C] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F2EFE9]"
            >
              Stamp Line Now (Space)
            </button>
          </>
        ) : (
          <p className="font-mono text-xs text-[#F2EFE9]">
            Calibration complete. Copy the generated array below and paste it into{' '}
            <span className="text-[#FF4D6D]">src/data/timeline.ts</span>.
          </p>
        )}
      </div>

      {/* Toolbar actions */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={undoCalibratedTime}
            disabled={recordedCount === 0}
            className="inline-flex min-h-[44px] sm:min-h-0 items-center gap-1.5 border border-[#2E2929] px-3 sm:px-2.5 py-1.5 font-mono text-xs text-[#C9C1B9] hover:border-[#F2EFE9] hover:text-[#F2EFE9] disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Undo</span>
          </button>
          <button
            type="button"
            onClick={resetCalibratedTimes}
            disabled={recordedCount === 0}
            className="inline-flex min-h-[44px] sm:min-h-0 items-center gap-1.5 border border-[#2E2929] px-3 sm:px-2.5 py-1.5 font-mono text-xs text-[#C9C1B9] hover:border-[#DC143C] hover:text-[#F2EFE9] disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex min-h-[44px] sm:min-h-0 items-center gap-1.5 border border-[#DC143C] px-3 py-1.5 font-mono text-xs text-[#F2EFE9] hover:bg-[#DC143C] cursor-pointer whitespace-nowrap"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copy array</span>
            </>
          )}
        </button>
      </div>

      {/* Timestamp list or final export snippet */}
      <div className="mt-3 flex-1 overflow-y-auto overscroll-contain border border-[#221E1E] bg-[#050505] p-2.5 font-mono text-[11px]">
        {isComplete ? (
          <pre
            data-testid="calibrated-export"
            className="whitespace-pre-wrap break-words text-[#D6CEC7] leading-relaxed"
          >
            {exportedSnippet}
          </pre>
        ) : (
          <ul className="space-y-1.5">
            {LYRICS_TIMELINE.map((line, index) => {
              const stamped = index < calibratedTimes.length;
              const active = index === calibratedTimes.length;
              const displayTime = stamped ? calibratedTimes[index] : line.time;

              return (
                <li
                  key={line.id}
                  className={`flex items-baseline gap-2.5 px-2 py-1 ${
                    active
                      ? 'bg-[#DC143C]/15 text-[#F2EFE9]'
                      : stamped
                        ? 'text-[#E5DDD6]'
                        : 'text-[#6D6560]'
                  }`}
                >
                  <span className="w-12 shrink-0 tabular-nums text-[#DC143C]">
                    {displayTime.toFixed(2)}s
                  </span>
                  <span className="w-10 shrink-0 tabular-nums text-[#7C736D]">
                    {formatTime(displayTime)}
                  </span>
                  <span className="truncate">{line.text}</span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </motion.aside>
  );
}
