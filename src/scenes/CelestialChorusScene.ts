/**
 * Chapter IV — The Eclipse ("We had the world, the moon and the sun / I fell in your arms").
 * Monumental ASCII Sun & Crescent Moon locked in an autonomous orbital ballet,
 * tilted planetary rings, and twin outstretched silhouettes reaching beneath the eclipse.
 */

import { AsciiGrid, clearAsciiGrid, setAsciiCell } from '../lib/asciiGrid';
import { ASCII_RAMPS, PaletteColor, intensityToCharCode } from '../lib/ramps';
import { clamp, fbm2D, hash2D, sdCircle, sdSegment } from '../lib/noise';
import { computeSceneViewport } from '../lib/viewport';
import { AsciiScene, SceneEffectHints, SceneFrameContext } from './types';

export class CelestialChorusScene implements AsciiScene {
  public readonly id = 'celestial-chorus' as const;
  private orbitPhase = 0;

  public init(_cols: number, _rows: number): void {
    this.orbitPhase = 0;
  }

  public update(ctx: SceneFrameContext): void {
    const rate = ctx.reducedMotion ? 0.2 : 1 + ctx.audio.energy * 0.55;
    this.orbitPhase += ctx.dt * rate;
  }

  public render(grid: AsciiGrid, ctx: SceneFrameContext): void {
    clearAsciiGrid(grid);
    const cols = grid.cols;
    const rows = grid.rows;
    const { xScale, yScale } = computeSceneViewport(cols, rows, 0.55, 1.05);
    const t = this.orbitPhase;
    const bass = ctx.audio.bass;
    const flare = ctx.pointer.clickPulse;

    // Autonomous lunar eclipse orbit + cursor gravitational pull
    const autoOrbitX = Math.cos(t * 0.55) * 0.12;
    const autoOrbitY = Math.sin(t * 0.55) * 0.05;
    const shiftX = ctx.pointer.smoothX * 0.16;
    const shiftY = ctx.pointer.smoothY * 0.1;

    const sunX = -0.14 + shiftX * 0.8;
    const sunY = -0.12 + shiftY * 0.8;
    const sunRadius = 0.4 + bass * 0.09 + flare * 0.07;

    const moonX = 0.22 + autoOrbitX + shiftX * 1.2;
    const moonY = -0.16 + autoOrbitY + shiftY * 1.2;
    const moonRadius = 0.32 + bass * 0.04;

    for (let row = 0; row < rows; row++) {
      const ny = ((row / Math.max(1, rows - 1)) * 2 - 1) * yScale;
      for (let col = 0; col < cols; col++) {
        const nx = ((col / Math.max(1, cols - 1)) * 2 - 1) * xScale;

        // 1. Two reaching human silhouettes at the horizon ("I fell in your arms")
        if (ny > 0.28) {
          const reach = Math.sin(t * 1.4) * 0.04 + bass * 0.04;
          const leftHead = sdCircle(nx + 0.38, ny - 0.45, 0.07);
          const leftBody = sdSegment(nx, ny, -0.42, 0.85, -0.36, 0.52) - 0.055;
          const leftArm = sdSegment(nx, ny, -0.35, 0.56, -0.06 + reach, 0.44 - reach * 0.6) - 0.025;

          const rightHead = sdCircle(nx - 0.38, ny - 0.45, 0.07);
          const rightBody = sdSegment(nx, ny, 0.42, 0.85, 0.36, 0.52) - 0.055;
          const rightArm = sdSegment(nx, ny, 0.35, 0.56, 0.06 - reach, 0.44 - reach * 0.6) - 0.025;

          const figDist = Math.min(leftHead, leftBody, leftArm, rightHead, rightBody, rightArm);
          if (figDist < 0.015) {
            const rim = clamp(1 - Math.abs(figDist) * 18, 0.3, 1);
            setAsciiCell(
              grid,
              col,
              row,
              intensityToCharCode(rim, ASCII_RAMPS.xerox),
              rim > 0.72 ? PaletteColor.XeroxWhite : PaletteColor.Crimson,
              rim,
            );
            continue;
          }
        }

        const dSun = Math.hypot(nx - sunX, ny - sunY);
        const aSun = Math.atan2(ny - sunY, nx - sunX);
        const dMoon = Math.hypot(nx - moonX, ny - moonY);
        const dMoonCut = Math.hypot(nx - (moonX - 0.13), ny - (moonY - 0.04));

        // 2. Razor-sharp xerox Crescent Moon
        if (dMoon < moonRadius) {
          const isCrescent = dMoonCut > moonRadius * 0.86;
          if (isCrescent) {
            const crater = fbm2D(nx * 9.0, ny * 9.0, 2);
            const rim = clamp(1 - Math.abs(dMoon - moonRadius * 0.92) * 8, 0.3, 1);
            const intensity = clamp(0.62 + crater * 0.35 + rim * 0.2, 0.35, 1);
            setAsciiCell(
              grid,
              col,
              row,
              intensityToCharCode(intensity, ASCII_RAMPS.xerox),
              intensity > 0.78 ? PaletteColor.XeroxWhite : PaletteColor.BoneDim,
              intensity,
            );
          } else {
            const edgeGlow = Math.exp(-Math.abs(dMoon - moonRadius) * 28);
            if (edgeGlow > 0.22) {
              setAsciiCell(grid, col, row, 58, PaletteColor.Crimson, edgeGlow);
            }
          }
          continue;
        }

        // 3. Blazing crimson Sun disc
        if (dSun < sunRadius) {
          const surface = fbm2D(nx * 6.5 + t * 0.7, ny * 6.5 - t * 0.4, 2);
          const radial = 1 - dSun / sunRadius;
          const intensity = clamp(0.45 + radial * 0.45 + surface * 0.38 + bass * 0.2, 0.2, 1);
          setAsciiCell(
            grid,
            col,
            row,
            intensityToCharCode(intensity, ASCII_RAMPS.gothic),
            intensity > 0.86
              ? PaletteColor.HotBone
              : intensity > 0.62
                ? PaletteColor.Scarlet
                : PaletteColor.Crimson,
            intensity,
          );
          continue;
        }

        // 4. Rotating solar rays + tilted planetary ring + shockwave burst
        const rays =
          Math.pow(Math.sin(aSun * 12 + t * 0.95) * 0.5 + 0.5, 2.2) * 0.65 +
          Math.pow(Math.sin(aSun * 5 - t * 0.45) * 0.5 + 0.5, 3) * 0.35;
        const corona =
          Math.exp(-(dSun - sunRadius) * (2.6 - bass * 0.85)) * (0.45 + rays * 0.85 + flare * 0.5);

        const tiltAngle = 0.38 + Math.sin(t * 0.4) * 0.08;
        const cosA = Math.cos(tiltAngle);
        const sinA = Math.sin(tiltAngle);
        const rotX = nx * cosA + (ny + 0.1) * sinA;
        const rotY = -nx * sinA + (ny + 0.1) * cosA;
        const ellipseDist = Math.abs(Math.hypot(rotX * 0.72, rotY * 2.45) - (0.86 + bass * 0.05));
        const ring = Math.exp(-ellipseDist * 26) * 0.9;

        const shockDist = Math.hypot(
          nx - ctx.pointer.clickX * xScale,
          ny - ctx.pointer.clickY * yScale,
        );
        const shock =
          ctx.pointer.shockRadius < 2.2
            ? Math.exp(-Math.abs(shockDist - ctx.pointer.shockRadius) * 18) *
              clamp(1 - ctx.pointer.shockRadius * 0.45, 0, 1)
            : 0;

        const combined = clamp(Math.max(corona, ring, shock), 0, 1);
        if (combined > 0.14) {
          const charCode = intensityToCharCode(combined, ASCII_RAMPS.ethereal);
          let color = PaletteColor.Ash;
          if (shock > 0.4) {
            color = PaletteColor.HotBone;
          } else if (ring > corona && ring > 0.35) {
            color = ring > 0.65 ? PaletteColor.XeroxWhite : PaletteColor.BoneDim;
          } else if (combined > 0.72) {
            color = PaletteColor.Scarlet;
          } else if (combined > 0.44) {
            color = PaletteColor.Crimson;
          } else if (combined > 0.24) {
            color = PaletteColor.BloodDark;
          }
          setAsciiCell(grid, col, row, charCode, color, combined);
          continue;
        }

        // Twinkling starfield reactive to treble
        const starHash = hash2D(col * 7, row * 13);
        if (starHash > 0.986 - ctx.audio.treble * 0.008) {
          const twinkle = Math.sin(t * 5 + starHash * 100) * 0.5 + 0.5;
          setAsciiCell(
            grid,
            col,
            row,
            twinkle > 0.72 ? 42 : 46,
            twinkle > 0.75 ? PaletteColor.XeroxWhite : PaletteColor.BoneDim,
            0.4 + twinkle * 0.4,
          );
        }
      }
    }
  }

  public getEffectHints(ctx: SceneFrameContext): SceneEffectHints {
    return {
      aberration: 0.14 + ctx.audio.beat * 0.42 + ctx.pointer.clickPulse * 0.68,
      glitchTear: ctx.audio.beat * 0.25 + ctx.pointer.clickPulse * 0.52,
      pulse: clamp(ctx.audio.bass * 0.95 + ctx.pointer.clickPulse * 0.5, 0, 1),
    };
  }

  public dispose(): void {
    this.orbitPhase = 0;
  }
}
