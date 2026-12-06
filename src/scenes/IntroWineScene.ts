/**
 * Chapter I — The Goblet ("The night is young, honey dripping crimson wine").
 * A sculpted Gothic ASCII Chalice stands at the center overflowing with crimson wine
 * into a dark rippling pool while nocturnal embers rise around it.
 * Self-animating overflow + cursor tilt/splash interaction + click shockwaves.
 */

import { AsciiGrid, clearAsciiGrid, setAsciiCell } from '../lib/asciiGrid';
import { ASCII_RAMPS, PaletteColor, intensityToCharCode } from '../lib/ramps';
import { clamp, fbm2D, hash1D, sdBox, sdSegment } from '../lib/noise';
import { computeSceneViewport } from '../lib/viewport';
import { AsciiScene, SceneEffectHints, SceneFrameContext } from './types';

interface WineDrop {
  x: number;
  y: number;
  speed: number;
  trail: number;
  phase: number;
  isEmber: boolean;
}

const MAX_DROPS = 104;

export class IntroWineScene implements AsciiScene {
  public readonly id = 'intro-wine' as const;
  private drops: WineDrop[] = [];
  private initialized = false;

  public init(_cols: number, _rows: number): void {
    if (this.initialized) {
      return;
    }
    this.drops = [];
    for (let i = 0; i < MAX_DROPS; i++) {
      const isEmber = i >= 60;
      this.drops.push({
        x: hash1D(i * 13.7 + 1.1),
        y: hash1D(i * 29.3 + 4.7),
        speed: isEmber ? 0.045 + hash1D(i * 7.1) * 0.085 : 0.16 + hash1D(i * 17.9) * 0.25,
        trail: isEmber ? 1 : 4 + Math.floor(hash1D(i * 41.3) * 9),
        phase: hash1D(i * 53.1) * Math.PI * 2,
        isEmber,
      });
    }
    this.initialized = true;
  }

  public update(ctx: SceneFrameContext): void {
    const speedScale = ctx.reducedMotion
      ? 0.28
      : 1 + ctx.audio.bass * 0.9 + ctx.pointer.clickPulse * 0.75;
    const pointerU = (ctx.pointer.smoothX + 1) * 0.5;
    const pointerV = (ctx.pointer.smoothY + 1) * 0.5;

    for (let i = 0; i < this.drops.length; i++) {
      const d = this.drops[i];
      if (d.isEmber) {
        d.y -= d.speed * ctx.dt * speedScale;
        d.x += Math.sin(ctx.time * 0.85 + d.phase) * 0.02 * ctx.dt;
        if (d.y < -0.05) {
          d.y = 1.04;
          d.x = hash1D(i * 19.3 + ctx.time);
        }
      } else {
        d.y += d.speed * ctx.dt * speedScale;
        const dx = d.x - pointerU;
        const dy = d.y - pointerV;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.24 && dist > 0.001) {
          const push = (1 - dist / 0.24) * (0.28 + ctx.pointer.clickPulse * 0.6) * ctx.dt;
          d.x += (dx / dist) * push;
        }
        if (d.y > 1.2) {
          // Concentrate half the drops pouring directly from the goblet rim
          d.y = i % 2 === 0 ? 0.34 : -0.14 - hash1D(i * 31.1 + ctx.time) * 0.22;
          d.x =
            i % 2 === 0
              ? 0.5 + (hash1D(i * 7.7 + ctx.time) - 0.5) * 0.24
              : hash1D(i * 9.7 + ctx.time * 0.5);
        }
      }
      if (d.x < 0) d.x += 1;
      if (d.x > 1) d.x -= 1;
    }
  }

  public render(grid: AsciiGrid, ctx: SceneFrameContext): void {
    clearAsciiGrid(grid);
    const cols = grid.cols;
    const rows = grid.rows;
    const { xScale, yScale } = computeSceneViewport(cols, rows, 0.56, 0.72);
    const t = ctx.reducedMotion ? ctx.time * 0.25 : ctx.time;
    const bass = ctx.audio.bass;

    // Chalice subtly sways on its own and tilts toward cursor
    const tilt = ctx.pointer.smoothX * 0.16 + Math.sin(t * 0.9) * 0.04;
    const cosT = Math.cos(tilt);
    const sinT = Math.sin(tilt);
    const pointerU = (ctx.pointer.smoothX + 1) * 0.5;

    for (let row = 0; row < rows; row++) {
      const v = row / Math.max(1, rows - 1);
      const ny = (v * 2 - 1) * yScale + 0.05;

      for (let col = 0; col < cols; col++) {
        const u = col / Math.max(1, cols - 1);
        const nx = (u * 2 - 1) * xScale;

        // Expanding click/autonomous shockwave ring
        const shockDist = Math.hypot(
          nx - ctx.pointer.clickX * xScale,
          ny - ctx.pointer.clickY * yScale,
        );
        const shockWave =
          ctx.pointer.shockRadius < 2.2
            ? Math.exp(-Math.abs(shockDist - ctx.pointer.shockRadius) * 20) *
              clamp(1 - ctx.pointer.shockRadius * 0.45, 0, 1)
            : 0;

        // Rotate into chalice local coordinates
        const rx = nx * cosT - (ny - 0.05) * sinT;
        const ry = nx * sinT + (ny - 0.05) * cosT;
        const arx = Math.abs(rx);

        // Sculpted Gothic Chalice SDF (bowl + rim + slender stem + wide base)
        const inBowlY = ry > -0.44 && ry < 0.06;
        const bowlHalfW = clamp(0.32 - Math.pow(clamp((ry + 0.44) / 0.52, 0, 1), 1.65) * 0.23, 0.06, 0.34);
        const inBowl = inBowlY && arx < bowlHalfW;
        const isRim = Math.abs(ry + 0.44) < 0.045 && arx < 0.35;
        const stem = sdSegment(rx, ry, 0, 0.04, 0, 0.42) - (0.04 + Math.abs(ry - 0.23) * 0.04);
        const base = sdBox(rx, ry - 0.44, 0.24, 0.045);
        const gobletHit = inBowl || isRim || stem < 0 || base < 0;

        if (gobletHit) {
          // Bubbling crimson wine surface sloshing inside the upper bowl
          const wineLevel = -0.34 + Math.sin(rx * 10 + t * 3.2) * 0.028 + bass * 0.04;
          const isWineInside = inBowl && ry < wineLevel + 0.24 && ry > -0.42 && arx < bowlHalfW - 0.035;
          const sheen = clamp(0.45 + (0.28 - rx) * 1.15 + shockWave * 0.5, 0.15, 1);

          if (isWineInside) {
            const swirl = fbm2D(rx * 6 + t * 0.6, ry * 6 - t * 0.4, 2);
            const wineVal = clamp(0.55 + swirl * 0.4 + bass * 0.2 + shockWave * 0.3, 0.25, 1);
            setAsciiCell(
              grid,
              col,
              row,
              intensityToCharCode(wineVal, ASCII_RAMPS.liquid),
              wineVal > 0.8 ? PaletteColor.Scarlet : PaletteColor.Crimson,
              wineVal,
            );
          } else {
            const metalCode = intensityToCharCode(sheen, ASCII_RAMPS.xerox);
            const color =
              isRim || sheen > 0.78
                ? PaletteColor.XeroxWhite
                : sheen > 0.48
                  ? PaletteColor.BoneDim
                  : PaletteColor.Ash;
            setAsciiCell(grid, col, row, metalCode, color, sheen);
          }
          continue;
        }

        // Overflowing honey-wine tendrils cascading off the goblet edges
        const overflowLeft = Math.abs(rx + 0.31) < 0.055 && ry > -0.42 && ry < 0.55;
        const overflowRight = Math.abs(rx - 0.31) < 0.055 && ry > -0.42 && ry < 0.55;
        if (overflowLeft || overflowRight) {
          const flow = Math.sin(ry * 18 - t * 6.2 + rx * 8) * 0.5 + 0.5;
          if (flow > 0.25) {
            setAsciiCell(
              grid,
              col,
              row,
              intensityToCharCode(flow, ASCII_RAMPS.liquid),
              flow > 0.72 ? PaletteColor.Scarlet : PaletteColor.Crimson,
              flow,
            );
            continue;
          }
        }

        // Upper dripping crimson veil from the ceiling
        const dripWave =
          0.08 +
          0.16 * fbm2D(u * 5.0 + Math.sin(t * 0.35) * 0.2, t * 0.18, 2) +
          0.09 * Math.pow(Math.sin(u * 14.0 + t * 0.6) * 0.5 + 0.5, 3) +
          bass * 0.06;
        const cursorPull = Math.exp(-Math.pow((u - pointerU) * 5.5, 2)) * 0.07;
        const ceilingDepth = dripWave + cursorPull;

        if (v < ceilingDepth) {
          const edgeRatio = v / Math.max(0.01, ceilingDepth);
          const density = clamp(1 - edgeRatio * 0.45, 0.15, 1);
          setAsciiCell(
            grid,
            col,
            row,
            intensityToCharCode(density, ASCII_RAMPS.liquid),
            edgeRatio > 0.85 ? PaletteColor.Scarlet : edgeRatio > 0.5 ? PaletteColor.Crimson : PaletteColor.BloodDark,
            density,
          );
          continue;
        }

        // Dark crimson wine pool rippling at the bottom
        if (v > 0.82) {
          const poolDepth = (v - 0.82) / 0.18;
          const ripple = Math.sin(Math.abs(nx) * 18 - t * 3.8 + bass * 4) * 0.5 + 0.5;
          const intensity = clamp(poolDepth * 0.6 + ripple * 0.3 + shockWave * 0.35, 0, 0.95);
          if (intensity > 0.22) {
            setAsciiCell(
              grid,
              col,
              row,
              intensityToCharCode(intensity, ASCII_RAMPS.ethereal),
              intensity > 0.72 ? PaletteColor.Crimson : intensity > 0.45 ? PaletteColor.BloodDark : PaletteColor.Ash,
              intensity,
            );
          }
          continue;
        }

        if (shockWave > 0.24) {
          setAsciiCell(
            grid,
            col,
            row,
            intensityToCharCode(shockWave, ASCII_RAMPS.ethereal),
            PaletteColor.Scarlet,
            shockWave,
          );
        }
      }
    }

    // Falling wine drops & rising nocturnal embers
    for (let i = 0; i < this.drops.length; i++) {
      const d = this.drops[i];
      const col = Math.floor(d.x * (cols - 1));
      const headRow = Math.floor(d.y * (rows - 1));

      if (d.isEmber) {
        if (headRow >= 0 && headRow < rows) {
          const glow = 0.45 + 0.55 * (Math.sin(ctx.time * 4 + d.phase) * 0.5 + 0.5);
          const charCode = glow > 0.82 ? 42 : glow > 0.55 ? 43 : 46;
          setAsciiCell(
            grid,
            col,
            headRow,
            charCode,
            glow > 0.82 ? PaletteColor.XeroxWhite : PaletteColor.BoneDim,
            glow,
          );
        }
      } else {
        for (let k = 0; k < d.trail; k++) {
          const r = headRow - k;
          if (r < 0 || r >= rows) {
            continue;
          }
          const fade = 1 - k / d.trail;
          const charCode = k === 0 ? 64 : k === 1 ? 35 : intensityToCharCode(fade * 0.75, ASCII_RAMPS.liquid);
          setAsciiCell(
            grid,
            col,
            r,
            charCode,
            k === 0 ? PaletteColor.Scarlet : k < 3 ? PaletteColor.Crimson : PaletteColor.BloodDark,
            fade,
          );
        }
      }
    }
  }

  public getEffectHints(ctx: SceneFrameContext): SceneEffectHints {
    return {
      aberration: ctx.pointer.clickPulse * 0.58 + ctx.audio.beat * 0.18,
      glitchTear: ctx.pointer.clickPulse * 0.42,
      pulse: ctx.audio.bass * 0.65,
    };
  }

  public dispose(): void {
    this.drops = [];
    this.initialized = false;
  }
}
