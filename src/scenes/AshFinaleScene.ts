/**
 * Escena 8 — "¿Fue todo mentira?" y final.
 * Todo se desmorona en ceniza ascendente y ruido Xerox mientras un eclipse
 * ocular carmesí se cierra y se apaga lentamente hasta el silencio final.
 */

import { AsciiGrid, clearAsciiGrid, setAsciiCell } from '../lib/asciiGrid';
import { ASCII_RAMPS, PaletteColor, intensityToCharCode } from '../lib/ramps';
import { clamp, fbm2D, hash1D, hash2D, lerp, smoothstep } from '../lib/noise';
import { computeSceneViewport } from '../lib/viewport';
import { AsciiScene, SceneEffectHints, SceneFrameContext } from './types';

interface AshParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

const ASH_COUNT = 120;

export class AshFinaleScene implements AsciiScene {
  public readonly id = 'ash-finale' as const;
  private ash: AshParticle[] = [];
  private initialized = false;

  public init(_cols: number, _rows: number): void {
    if (this.initialized) {
      return;
    }
    this.ash = [];
    for (let i = 0; i < ASH_COUNT; i++) {
      this.ash.push({
        x: hash1D(i * 11.3 + 2.1),
        y: hash1D(i * 23.7 + 0.9),
        vx: (hash1D(i * 5.9) - 0.5) * 0.05,
        vy: -(0.04 + hash1D(i * 17.1) * 0.11),
        life: hash1D(i * 37.3),
      });
    }
    this.initialized = true;
  }

  public update(ctx: SceneFrameContext): void {
    const speed = ctx.reducedMotion ? 0.25 : 1 + ctx.audio.energy * 0.6;
    const pointerU = (ctx.pointer.smoothX + 1) * 0.5;
    const pointerV = (ctx.pointer.smoothY + 1) * 0.5;

    for (let i = 0; i < this.ash.length; i++) {
      const p = this.ash[i];
      p.y += p.vy * ctx.dt * speed;
      p.x += (p.vx + Math.sin(ctx.time * 1.3 + i) * 0.025) * ctx.dt * speed;

      // Suave remolino al pasar el cursor por las cenizas
      const dx = p.x - pointerU;
      const dy = p.y - pointerV;
      const d = Math.hypot(dx, dy);
      if (d < 0.2 && d > 0.001) {
        p.x += (dx / d) * 0.14 * ctx.dt;
        p.y += (dy / d) * 0.14 * ctx.dt;
      }

      if (p.y < -0.05) {
        p.y = 1.05;
        p.x = hash1D(i * 19.7 + ctx.time);
      }
      if (p.x < 0) p.x += 1;
      if (p.x > 1) p.x -= 1;
    }
  }

  public render(grid: AsciiGrid, ctx: SceneFrameContext): void {
    clearAsciiGrid(grid);
    const cols = grid.cols;
    const rows = grid.rows;
    const { xScale, yScale } = computeSceneViewport(cols, rows, 0.56, 1.02);
    const t = ctx.reducedMotion ? ctx.time * 0.25 : ctx.time;
    const decay = clamp(ctx.sceneProgress, 0, 1);

    // Dying eclipse eye closes gently at the end; clicks briefly rekindle it
    const closingFactor = clamp(smoothstep(0.6, 0.98, decay) - ctx.pointer.clickPulse * 0.25, 0, 1);
    const fadeOut = clamp(1 - smoothstep(0.84, 1.0, decay) * 0.68 + ctx.pointer.clickPulse * 0.25, 0.2, 1);
    const gazeX = ctx.pointer.smoothX * 0.16;
    const gazeY = ctx.pointer.smoothY * 0.1;

    // 1. Dying lunar eye shedding crimson tears while crumbling into rising ash
    for (let row = 0; row < rows; row++) {
      const ny = ((row / Math.max(1, rows - 1)) * 2 - 1) * yScale + 0.12;
      for (let col = 0; col < cols; col++) {
        const nx = ((col / Math.max(1, cols - 1)) * 2 - 1) * xScale;

        const crumble = fbm2D(nx * 3.8 + t * 0.22, ny * 3.8 + t * 0.42, 2);
        const erosionThreshold = decay * 0.56 + (ny + 1) * 0.11;
        if (hash2D(col, row + Math.floor(t * 5)) < erosionThreshold * 0.4) {
          continue;
        }

        // Falling crimson tear stream dripping from the inner eye corner
        const tearStream = Math.abs(nx - 0.12) < 0.032 && ny > 0.18 && ny < 0.85;
        if (tearStream) {
          const dropWave = Math.sin(ny * 20 - t * 5.2) * 0.5 + 0.5;
          if (dropWave > 0.42) {
            setAsciiCell(
              grid,
              col,
              row,
              intensityToCharCode(dropWave, ASCII_RAMPS.liquid),
              dropWave > 0.78 ? PaletteColor.Scarlet : PaletteColor.Crimson,
              dropWave * fadeOut,
            );
            continue;
          }
        }

        const normX = nx / 0.88;
        const arch = Math.max(0, 1 - normX * normX);
        const lidOpen = lerp(0.42, 0.015, closingFactor);
        const upperLid = -Math.pow(arch, 0.9) * lidOpen;
        const lowerLid = Math.pow(arch, 0.95) * lidOpen;

        const inAperture = Math.abs(normX) < 1 && ny >= upperLid && ny <= lowerLid;
        const distCenter = Math.hypot(nx - gazeX, ny - gazeY);
        const crescentCut = Math.hypot(nx - (gazeX - 0.12), ny - (gazeY - 0.03));

        if (inAperture) {
          const isPupil = distCenter < 0.16;
          const isIris = distCenter < 0.34;
          const rim = Math.min(Math.abs(ny - upperLid), Math.abs(ny - lowerLid));

          if (rim < 0.032) {
            setAsciiCell(
              grid,
              col,
              row,
              45, // '-'
              closingFactor > 0.65 ? PaletteColor.Crimson : PaletteColor.XeroxWhite,
              0.78 * fadeOut,
            );
          } else if (isPupil) {
            // Pupila vacía con luna menguante en su interior
            if (distCenter > 0.11 && crescentCut > 0.14) {
              setAsciiCell(grid, col, row, 42, PaletteColor.XeroxWhite, 0.85 * fadeOut);
            }
          } else if (isIris) {
            const val = clamp((0.75 - distCenter + crumble * 0.4 + ctx.audio.bass * 0.25) * fadeOut, 0.12, 1);
            setAsciiCell(
              grid,
              col,
              row,
              intensityToCharCode(val, ASCII_RAMPS.xerox),
              val > 0.58 ? PaletteColor.Scarlet : PaletteColor.Crimson,
              val,
            );
          } else {
            const val = clamp((0.45 + crumble * 0.3) * fadeOut, 0.1, 0.75);
            setAsciiCell(
              grid,
              col,
              row,
              intensityToCharCode(val, ASCII_RAMPS.ethereal),
              PaletteColor.BoneDim,
              val,
            );
          }
        } else {
          // Halo de ceniza alrededor del eclipse que se evapora hacia arriba
          const ringDist = Math.abs(Math.hypot(nx, ny) - (0.58 + decay * 0.18));
          const halo = Math.exp(-ringDist * 8.5) * crumble * fadeOut * (0.7 + ctx.audio.mid * 0.45);
          if (halo > 0.16) {
            setAsciiCell(
              grid,
              col,
              row,
              intensityToCharCode(halo, ASCII_RAMPS.ethereal),
              halo > 0.42 ? PaletteColor.BloodDark : PaletteColor.Ash,
              halo,
            );
          }
        }
      }
    }

    // 2. Cenizas y brasas finales elevándose
    for (let i = 0; i < this.ash.length; i++) {
      const p = this.ash[i];
      const col = Math.floor(p.x * (cols - 1));
      const row = Math.floor(p.y * (rows - 1));
      if (col < 0 || col >= cols || row < 0 || row >= rows) {
        continue;
      }
      const ember = hash1D(i * 9.1 + Math.floor(t * 3)) > 0.78;
      const charCode = ember ? 42 : p.life > 0.5 ? 46 : 44; // '*', '.', ','
      const color = ember
        ? PaletteColor.Crimson
        : p.life > 0.65
          ? PaletteColor.BoneDim
          : PaletteColor.Ash;
      setAsciiCell(grid, col, row, charCode, color, (ember ? 0.85 : 0.45) * fadeOut);
    }
  }

  public getEffectHints(ctx: SceneFrameContext): SceneEffectHints {
    return {
      aberration: 0.1 + ctx.audio.beat * 0.25 + ctx.pointer.clickPulse * 0.55,
      glitchTear: ctx.pointer.clickPulse * 0.45 + (1 - ctx.sceneProgress) * ctx.audio.beat * 0.18,
      pulse: ctx.audio.bass * 0.5,
    };
  }

  public dispose(): void {
    this.ash = [];
    this.initialized = false;
  }
}
