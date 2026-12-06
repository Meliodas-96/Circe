/**
 * Chapter VII — On All Fours ("On all fours at your command / You make a savage of every man").
 * Upright human shadows visibly collapse onto all fours and morph into prowling beasts
 * beneath Circe's floating Gothic Crown sigil radiating crimson command waves.
 */

import { AsciiGrid, clearAsciiGrid, setAsciiCell } from '../lib/asciiGrid';
import { ASCII_RAMPS, PaletteColor, intensityToCharCode } from '../lib/ramps';
import { clamp, fbm2D, lerp, sdCircle, sdSegment } from '../lib/noise';
import { computeSceneViewport } from '../lib/viewport';
import { AsciiScene, SceneEffectHints, SceneFrameContext } from './types';

interface BeastActor {
  baseX: number;
  baseY: number;
  scale: number;
  speed: number;
  facing: number;
  phase: number;
}

const BEASTS: readonly BeastActor[] = [
  { baseX: -0.64, baseY: 0.34, scale: 0.86, speed: 0.24, facing: 1, phase: 0.2 },
  { baseX: 0.04, baseY: 0.4, scale: 1.04, speed: 0.19, facing: 1, phase: 1.7 },
  { baseX: 0.64, baseY: 0.32, scale: 0.84, speed: 0.26, facing: -1, phase: 3.1 },
] as const;

/**
 * Morphs a figure smoothly from standing human (`drop = 0`) to prowling four-legged beast (`drop = 1`).
 */
function sdTransformingFigure(
  px: number,
  py: number,
  stride: number,
  drop: number,
): { dist: number; eyeX: number; eyeY: number } {
  // Torso rotates from vertical upright to horizontal spine
  const hipX = lerp(-0.04, -0.22, drop);
  const hipY = lerp(0.04, -0.02, drop);
  const shoulderX = lerp(0.02, 0.18, drop);
  const shoulderY = lerp(-0.24, -0.08, drop);
  const torso = sdSegment(px, py, hipX, hipY, shoulderX, shoulderY) - lerp(0.075, 0.095, drop);

  // Head lowers forward and grows snout + feral ear
  const headX = lerp(0.04, 0.28, drop);
  const headY = lerp(-0.34, -0.08, drop);
  const head = sdCircle(px - headX, py - headY, 0.082);
  const snout =
    drop > 0.25
      ? sdSegment(px, py, headX, headY + 0.01, headX + 0.12 * drop, headY + 0.04) - 0.032
      : 1;
  const ear =
    drop > 0.3
      ? sdSegment(px, py, headX - 0.04, headY - 0.06, headX - 0.08, headY - 0.17 * drop) - 0.02
      : 1;

  // Arms drop down to become front legs on the ground
  const fLeg1 =
    sdSegment(
      px,
      py,
      shoulderX,
      shoulderY + 0.02,
      lerp(0.14, 0.19 + stride * 0.09, drop),
      lerp(-0.04, 0.24, drop),
    ) - 0.027;
  const fLeg2 =
    sdSegment(
      px,
      py,
      shoulderX - 0.04,
      shoulderY + 0.04,
      lerp(-0.1, 0.05 - stride * 0.08, drop),
      lerp(-0.02, 0.24, drop),
    ) - 0.025;

  // Hind legs stride
  const bLeg1 =
    sdSegment(
      px,
      py,
      hipX,
      hipY + 0.04,
      lerp(-0.09, -0.26 - stride * 0.09, drop),
      0.24,
    ) - 0.03;
  const bLeg2 =
    sdSegment(
      px,
      py,
      hipX + 0.04,
      hipY + 0.05,
      lerp(0.06, -0.09 + stride * 0.08, drop),
      0.24,
    ) - 0.027;

  // Tail extends as transformation completes
  const tail =
    drop > 0.35
      ? sdSegment(px, py, hipX - 0.02, hipY, hipX - 0.18 * drop, hipY - 0.08 + stride * 0.04) - 0.02
      : 1;

  return {
    dist: Math.min(torso, head, snout, ear, fLeg1, fLeg2, bLeg1, bLeg2, tail),
    eyeX: headX + 0.035,
    eyeY: headY - 0.015,
  };
}

export class SavageBeastsScene implements AsciiScene {
  public readonly id = 'savage-beasts' as const;
  private marchPhase = 0;

  public init(_cols: number, _rows: number): void {
    this.marchPhase = 0;
  }

  public update(ctx: SceneFrameContext): void {
    const rate = ctx.reducedMotion ? 0.25 : 1 + ctx.audio.bass * 0.7;
    this.marchPhase += ctx.dt * rate;
  }

  public render(grid: AsciiGrid, ctx: SceneFrameContext): void {
    clearAsciiGrid(grid);
    const cols = grid.cols;
    const rows = grid.rows;
    const { xScale, yScale } = computeSceneViewport(cols, rows, 0.56, 1.15);
    const t = this.marchPhase;
    const bass = ctx.audio.bass;

    // Circe's floating Gothic Crown / Command Sigil follows smooth pointer (or glides autonomously)
    const commandX = ctx.pointer.smoothX * 0.52;
    const commandY = -0.52 + ctx.pointer.smoothY * 0.14;

    // Transformation from upright human (0) to all fours (1) happens automatically over the chapter
    const autoDrop = clamp(
      ctx.sceneProgress * 1.35 + (Math.sin(t * 0.65) * 0.5 + 0.5) * 0.25 + ctx.pointer.clickPulse * 0.35,
      0.15,
      1,
    );

    for (let row = 0; row < rows; row++) {
      const ny = ((row / Math.max(1, rows - 1)) * 2 - 1) * yScale;
      for (let col = 0; col < cols; col++) {
        const nx = ((col / Math.max(1, cols - 1)) * 2 - 1) * xScale;

        // 1. Circe's Gothic Crown Sigil floating above the pack
        const cx = nx - commandX;
        const cy = ny - commandY;
        if (Math.abs(cx) < 0.32 && Math.abs(cy) < 0.22) {
          const crownBase = sdSegment(cx, cy, -0.2, 0.08, 0.2, 0.08) - 0.022;
          const spireL = sdSegment(cx, cy, -0.18, 0.08, -0.22, -0.09) - 0.018;
          const spireC = sdSegment(cx, cy, 0, 0.08, 0, -0.15 - bass * 0.04) - 0.02;
          const spireR = sdSegment(cx, cy, 0.18, 0.08, 0.22, -0.09) - 0.018;
          const crown = Math.min(crownBase, spireL, spireC, spireR);
          if (crown < 0.01) {
            setAsciiCell(
              grid,
              col,
              row,
              crown < -0.005 ? 64 : 35,
              PaletteColor.XeroxWhite,
              1,
            );
            continue;
          }
        }

        // 2. Three transforming figures dropping onto all fours
        let hitBeast = false;
        let beastEye = false;
        let beastEdge = 0;

        for (let i = 0; i < BEASTS.length; i++) {
          const b = BEASTS[i];
          const wander = Math.sin(t * b.speed * 3 + b.phase) * 0.16;
          const bx = ((nx - (b.baseX + wander)) * b.facing) / b.scale;
          const by = (ny - b.baseY) / b.scale;

          if (Math.abs(bx) > 0.54 || Math.abs(by) > 0.48) {
            continue;
          }

          const stride = Math.sin(t * 5.2 + b.phase);
          const figureDrop = clamp(autoDrop - i * 0.08, 0.12, 1);
          const { dist, eyeX, eyeY } = sdTransformingFigure(bx, by, stride, figureDrop);

          if (dist < 0.015) {
            hitBeast = true;
            beastEdge = clamp(1 - Math.abs(dist) * 14, 0.25, 1);
            if (Math.hypot(bx - eyeX, by - eyeY) < 0.032) {
              beastEye = true;
            }
            break;
          }
        }

        if (hitBeast) {
          if (beastEye) {
            setAsciiCell(grid, col, row, 64, PaletteColor.Scarlet, 1);
          } else {
            const fur = fbm2D(nx * 8.5, ny * 8.5 + t * 0.55, 2);
            const intensity = clamp(0.5 + fur * 0.45 + beastEdge * 0.25, 0.3, 1);
            setAsciiCell(
              grid,
              col,
              row,
              intensityToCharCode(intensity, ASCII_RAMPS.gothic),
              beastEdge > 0.72 ? PaletteColor.XeroxWhite : PaletteColor.BoneDim,
              intensity,
            );
          }
          continue;
        }

        // 3. Jagged ground beneath the pack
        const groundY = 0.65 + fbm2D(nx * 2.5 + t * 0.2, 1.5, 2) * 0.1;
        if (ny > groundY) {
          const depth = clamp((ny - groundY) / 0.35, 0, 1);
          const groundVal = clamp(0.3 + depth * 0.55, 0.2, 0.85);
          setAsciiCell(
            grid,
            col,
            row,
            intensityToCharCode(groundVal, ASCII_RAMPS.xerox),
            depth < 0.18 ? PaletteColor.Crimson : PaletteColor.BloodDark,
            groundVal,
          );
          continue;
        }

        // 4. Concentric crimson command rings + click whip shockwave
        const distCmd = Math.hypot(nx - commandX, ny - commandY);
        const cmdWave = Math.sin(distCmd * 15.0 - t * 4.8);
        const fadeCmd = Math.exp(-distCmd * 1.15);
        const shock =
          ctx.pointer.shockRadius < 2.2
            ? Math.exp(-Math.abs(distCmd - ctx.pointer.shockRadius) * 20) *
              clamp(1 - ctx.pointer.shockRadius * 0.45, 0, 1)
            : 0;
        const spellVal = clamp(
          Math.max((cmdWave * 0.5 + 0.5) * fadeCmd * (0.72 + bass * 0.55), shock),
          0,
          1,
        );

        if (spellVal > 0.16) {
          setAsciiCell(
            grid,
            col,
            row,
            intensityToCharCode(spellVal, ASCII_RAMPS.ethereal),
            shock > 0.45
              ? PaletteColor.HotBone
              : spellVal > 0.68
                ? PaletteColor.Scarlet
                : spellVal > 0.42
                  ? PaletteColor.Crimson
                  : PaletteColor.BloodDark,
            spellVal,
          );
        }
      }
    }
  }

  public getEffectHints(ctx: SceneFrameContext): SceneEffectHints {
    return {
      aberration: 0.18 + ctx.audio.beat * 0.42 + ctx.pointer.clickPulse * 0.72,
      glitchTear: 0.1 + ctx.audio.bass * 0.28 + ctx.pointer.clickPulse * 0.6,
      pulse: clamp(ctx.audio.bass * 0.85, 0, 1),
    };
  }

  public dispose(): void {
    this.marchPhase = 0;
  }
}
