/**
 * Escena 5 — León salvaje que no se deja enjaular.
 * Cabeza de león esculpida en ASCII con melena de llamas cinéticas y
 * barrotes verticales de hierro que se doblan y quiebran con los graves.
 */

import { AsciiGrid, clearAsciiGrid, setAsciiCell } from '../lib/asciiGrid';
import { ASCII_RAMPS, PaletteColor, intensityToCharCode } from '../lib/ramps';
import { clamp, fbm2D, hash1D, sdBox, sdCircle, sdSegment } from '../lib/noise';
import { computeSceneViewport } from '../lib/viewport';
import { AsciiScene, SceneEffectHints, SceneFrameContext } from './types';

export class WildLionScene implements AsciiScene {
  public readonly id = 'wild-lion' as const;
  private roarPhase = 0;

  public init(_cols: number, _rows: number): void {
    this.roarPhase = 0;
  }

  public update(ctx: SceneFrameContext): void {
    const rate = ctx.reducedMotion ? 0.3 : 1 + ctx.audio.bass * 0.8;
    this.roarPhase += ctx.dt * rate;
  }

  public render(grid: AsciiGrid, ctx: SceneFrameContext): void {
    clearAsciiGrid(grid);
    const cols = grid.cols;
    const rows = grid.rows;
    const { xScale, yScale } = computeSceneViewport(cols, rows, 0.55, 1.05);
    const t = this.roarPhase;
    const bass = ctx.audio.bass;
    const autoRoar = Math.pow(Math.sin(t * 1.15) * 0.5 + 0.5, 2) * 0.38;
    const breakForce = clamp(
      ctx.sceneProgress * 1.0 + autoRoar + ctx.audio.beat * 0.35 + ctx.pointer.clickPulse * 0.6,
      0.1,
      1.4,
    );

    const shiftX = ctx.pointer.smoothX * 0.12;
    const shiftY = ctx.pointer.smoothY * 0.08;

    // 1. Escultura del león + melena radial en llamas (elevada ligeramente sobre la letra)
    for (let row = 0; row < rows; row++) {
      const ny = ((row / Math.max(1, rows - 1)) * 2 - 1) * yScale + 0.08;
      for (let col = 0; col < cols; col++) {
        const nx = ((col / Math.max(1, cols - 1)) * 2 - 1) * xScale;
        const px = nx - shiftX;
        const py = ny - shiftY;

        const dist = Math.hypot(px, py);
        if (dist > 1.08) {
          continue;
        }
        const ax = Math.abs(px);
        const angle = Math.atan2(py, px);

        // Melena radial feroz agitada por el rugido (graves)
        const maneSpikes =
          0.66 +
          0.22 * Math.sin(angle * 16 + Math.sin(t * 2.2) * 0.4) +
          0.16 * fbm2D(Math.cos(angle) * 2.8 + t * 0.85, Math.sin(angle) * 2.8 - t * 0.55, 2) +
          bass * 0.14;

        // Geometría facial del león
        const faceMask = sdCircle(px * 1.15, py * 0.98, 0.44);
        const earLeft = sdCircle(ax - 0.34, py + 0.36, 0.13);

        if (faceMask < 0 || earLeft < 0) {
          const snout = sdBox(px, py - 0.17, 0.17, 0.16);
          const nose = sdSegment(ax, py, 0, 0.05, 0.085, 0.0) - 0.032;
          const eyeSlit = sdSegment(ax, py, 0.13, -0.08, 0.27, -0.14) - 0.034;
          const roarOpen = 0.04 + bass * 0.09 + ctx.pointer.clickPulse * 0.06;
          const mouth = sdCircle(px * 1.25, py - 0.28, roarOpen + 0.065);

          // Ojos felinos ardientes
          if (eyeSlit < 0) {
            setAsciiCell(grid, col, row, 64, PaletteColor.Scarlet, 1);
            continue;
          }

          // Nariz oscura de león
          if (nose < 0) {
            setAsciiCell(grid, col, row, 35, PaletteColor.BloodDark, 0.7);
            continue;
          }

          // Fauces rugiendo con colmillos en blanco xerox
          if (mouth < 0) {
            const isFang = Math.abs(ax - 0.09) < 0.025 && py < 0.27;
            if (isFang) {
              setAsciiCell(grid, col, row, 86, PaletteColor.XeroxWhite, 1); // 'V'
            } else if (mouth > -0.03) {
              setAsciiCell(grid, col, row, 37, PaletteColor.Crimson, 0.75); // '%'
            }
            continue;
          }

          // Plano del rostro y hocico
          const fur = fbm2D(px * 7.5, py * 7.5 + t * 0.3, 2);
          const ridge = snout < 0.04 ? 0.25 : 0;
          const intensity = clamp(0.45 + (0.44 - dist) * 0.8 + fur * 0.28 + ridge, 0.2, 1);
          const code = intensityToCharCode(intensity, ASCII_RAMPS.xerox);
          const color =
            intensity > 0.76
              ? PaletteColor.XeroxWhite
              : intensity > 0.48
                ? PaletteColor.BoneDim
                : PaletteColor.Ash;
          setAsciiCell(grid, col, row, code, color, intensity);
        } else if (dist < maneSpikes) {
          // Melena ardiente carmesí y ceniza
          const maneRatio = clamp((maneSpikes - dist) / 0.55, 0, 1);
          const flame = fbm2D(px * 4.0 + Math.cos(angle) * t * 1.2, py * 4.0 + Math.sin(angle) * t * 1.2, 2);
          const intensity = clamp(maneRatio * 0.8 + flame * 0.42 + bass * 0.18, 0.14, 1);
          const code = intensityToCharCode(intensity, ASCII_RAMPS.gothic);
          const color =
            intensity > 0.78
              ? PaletteColor.Scarlet
              : intensity > 0.52
                ? PaletteColor.Crimson
                : PaletteColor.BloodDark;
          setAsciiCell(grid, col, row, code, color, intensity);
        }
      }
    }

    // 2. Barrotes de la jaula que se doblan hacia afuera y se parten en el centro
    const barCount = 7;
    for (let b = 0; b < barCount; b++) {
      const baseNormX = ((b + 0.5) / barCount) * 2 - 1;
      const distFromCenter = Math.abs(baseNormX);
      const side = baseNormX < 0 ? -1 : 1;
      const isCentralBar = distFromCenter < 0.52;

      for (let row = 0; row < rows; row++) {
        const ny = (row / Math.max(1, rows - 1)) * 2 - 1;
        const centerProximity = Math.exp(-ny * ny * 3.2);

        // Los barrotes centrales se rompen y abren hueco cuando breakForce supera 0.35
        if (isCentralBar && breakForce > 0.35) {
          const gapHalf = (breakForce - 0.35) * (0.68 - distFromCenter * 0.45);
          if (Math.abs(ny) < gapHalf) {
            // Chispas metálicas en los extremos fracturados
            if (Math.abs(Math.abs(ny) - gapHalf) < 0.09) {
              const bend = side * centerProximity * breakForce * 0.24;
              const sparkCol = Math.round(((baseNormX + bend + 1) * 0.5) * (cols - 1));
              setAsciiCell(grid, sparkCol, row, 42, PaletteColor.HotBone, 1); // '*'
            }
            continue;
          }
        }

        // Doblez hacia los lados empujado por el león
        const bend = side * centerProximity * breakForce * (isCentralBar ? 0.28 : 0.08);
        const jitter =
          ctx.reducedMotion ? 0 : (hash1D(b * 11 + row + Math.floor(t * 20)) - 0.5) * 0.015 * bass;
        const barCol = Math.round(((baseNormX + bend + jitter + 1) * 0.5) * (cols - 1));

        setAsciiCell(grid, barCol, row, 35, PaletteColor.XeroxWhite, 0.92); // '#'
        if (barCol + 1 < cols) {
          setAsciiCell(grid, barCol + 1, row, 124, PaletteColor.BoneDim, 0.65); // '|'
        }
      }
    }
  }

  public getEffectHints(ctx: SceneFrameContext): SceneEffectHints {
    return {
      aberration: 0.18 + ctx.audio.beat * 0.48 + ctx.pointer.clickPulse * 0.72,
      glitchTear: 0.12 + ctx.audio.bass * 0.32 + ctx.pointer.clickPulse * 0.62,
      pulse: clamp(ctx.audio.bass * 0.9 + ctx.pointer.clickPulse * 0.6, 0, 1),
    };
  }

  public dispose(): void {
    this.roarPhase = 0;
  }
}
