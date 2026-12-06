/**
 * Escena 2 — Sentidos apagándose y bajada de inhibiciones.
 * Ondas hipnóticas y líneas de escaneo Xerox que pierden foco,
 * se degradan con ruido FBM y se desintegran alrededor del cursor.
 */

import { AsciiGrid, clearAsciiGrid, setAsciiCell } from '../lib/asciiGrid';
import { ASCII_RAMPS, PaletteColor, intensityToCharCode } from '../lib/ramps';
import { clamp, fbm2D, hash2D } from '../lib/noise';
import { computeSceneViewport } from '../lib/viewport';
import { AsciiScene, SceneEffectHints, SceneFrameContext } from './types';

export class SensesDullScene implements AsciiScene {
  public readonly id = 'senses-dull' as const;
  private driftPhase = 0;

  public init(_cols: number, _rows: number): void {
    this.driftPhase = 0;
  }

  public update(ctx: SceneFrameContext): void {
    const rate = ctx.reducedMotion ? 0.25 : 1 + ctx.audio.mid * 1.1;
    this.driftPhase += ctx.dt * rate;
  }

  public render(grid: AsciiGrid, ctx: SceneFrameContext): void {
    clearAsciiGrid(grid);
    const cols = grid.cols;
    const rows = grid.rows;
    const { xScale, yScale } = computeSceneViewport(cols, rows, 0.56, 0.85);
    const t = this.driftPhase;
    const degradation = clamp(0.25 + ctx.sceneProgress * 0.65 + ctx.audio.bass * 0.2, 0.2, 1);

    for (let row = 0; row < rows; row++) {
      const ny = ((row / Math.max(1, rows - 1)) * 2 - 1) * yScale;
      // Deriva horizontal de líneas que se deshilachan como fotocopia movida
      const lineDrift =
        Math.sin(ny * 7.5 + t * 1.4) * 0.14 * degradation +
        (hash2D(row, Math.floor(t * 6)) - 0.5) * 0.08 * ctx.audio.treble;

      for (let col = 0; col < cols; col++) {
        const nx = ((col / Math.max(1, cols - 1)) * 2 - 1) * xScale;
        const dx = nx - ctx.pointer.smoothX * xScale;
        const dy = ny - ctx.pointer.smoothY * yScale;
        const pointerDist = Math.hypot(dx, dy);

        // Local gravitational blur lens enhanced by pointer movement speed
        const localBlur = Math.exp(-pointerDist * pointerDist * (4.8 - ctx.pointer.speed * 1.8));
        const shockDist = Math.hypot(
          nx - ctx.pointer.clickX * xScale,
          ny - ctx.pointer.clickY * yScale,
        );
        const shockWave =
          ctx.pointer.shockRadius < 2.2
            ? Math.exp(-Math.abs(shockDist - ctx.pointer.shockRadius) * 18) *
              clamp(1 - ctx.pointer.shockRadius * 0.45, 0, 1)
            : 0;

        const angle = Math.atan2(ny, nx);
        const radius = Math.hypot(nx + lineDrift, ny);

        // Hypnotic spiraling rings blurring out of focus
        const rings = Math.sin(radius * 13.0 - t * 2.6 + angle * 2 + Math.sin(angle * 3 + t) * 0.55);
        const scan = Math.sin(row * 0.85 + t * 4.0) * 0.5 + 0.5;
        const fbm = fbm2D(
          (nx + lineDrift) * (2.6 + localBlur * 2.4) + t * 0.25,
          ny * 2.6 - t * 0.18,
          2,
        );

        const dissolveMask = hash2D(col + Math.floor(t * 4), row);
        if (dissolveMask < degradation * 0.3 + localBlur * 0.26 && shockWave < 0.3) {
          if (fbm > 0.62) {
            setAsciiCell(
              grid,
              col,
              row,
              intensityToCharCode(fbm * 0.45, ASCII_RAMPS.ethereal),
              PaletteColor.Ash,
              fbm * 0.35,
            );
          }
          continue;
        }

        const waveIntensity = clamp(
          (rings * 0.5 + 0.5) * (1 - degradation * 0.35) +
            fbm * 0.56 +
            scan * 0.14 -
            radius * 0.3 +
            ctx.audio.mid * 0.22 +
            shockWave * 0.6,
          0,
          1,
        );

        if (waveIntensity < 0.22) {
          continue;
        }

        const charCode = intensityToCharCode(
          waveIntensity,
          localBlur > 0.35 ? ASCII_RAMPS.ethereal : ASCII_RAMPS.xerox,
        );

        let color = PaletteColor.Ash;
        if (shockWave > 0.38 || (waveIntensity > 0.82 && (localBlur > 0.25 || ctx.audio.bass > 0.5))) {
          color = PaletteColor.Scarlet;
        } else if (waveIntensity > 0.72) {
          color = PaletteColor.XeroxWhite;
        } else if (waveIntensity > 0.48) {
          color = PaletteColor.BoneDim;
        } else if (fbm > 0.66) {
          color = PaletteColor.BloodDark;
        }

        setAsciiCell(grid, col, row, charCode, color, waveIntensity);
      }
    }
  }

  public getEffectHints(ctx: SceneFrameContext): SceneEffectHints {
    return {
      aberration: 0.12 + ctx.audio.mid * 0.26 + ctx.pointer.clickPulse * 0.6,
      glitchTear: 0.08 + ctx.sceneProgress * 0.22 + ctx.pointer.clickPulse * 0.5,
      pulse: ctx.audio.bass * 0.45,
    };
  }

  public dispose(): void {
    this.driftPhase = 0;
  }
}
