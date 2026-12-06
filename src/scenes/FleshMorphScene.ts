/**
 * Escena 3 — Placeres de la carne / "no quedará nada humano".
 * Rostro humano esculpido mediante campos de distancia (SDF) en ASCII que se
 * deforma gradualmente hacia un cráneo bestial con cuernos y grietas carmesí.
 */

import { AsciiGrid, clearAsciiGrid, setAsciiCell } from '../lib/asciiGrid';
import { ASCII_RAMPS, PaletteColor, intensityToCharCode } from '../lib/ramps';
import { clamp, fbm2D, lerp, sdCircle, sdSegment, smin } from '../lib/noise';
import { computeSceneViewport } from '../lib/viewport';
import { AsciiScene, SceneEffectHints, SceneFrameContext } from './types';

export class FleshMorphScene implements AsciiScene {
  public readonly id = 'flesh-morph' as const;
  private pulsePhase = 0;

  public init(_cols: number, _rows: number): void {
    this.pulsePhase = 0;
  }

  public update(ctx: SceneFrameContext): void {
    const rate = ctx.reducedMotion ? 0.3 : 1;
    this.pulsePhase += ctx.dt * rate;
  }

  public render(grid: AsciiGrid, ctx: SceneFrameContext): void {
    clearAsciiGrid(grid);
    const cols = grid.cols;
    const rows = grid.rows;
    const { xScale, yScale } = computeSceneViewport(cols, rows, 0.55, 0.92);
    const t = this.pulsePhase;

    // Metamorphosis factor [0 = human, 1 = horned beast] with autonomous breathing surge
    const autoWave = (Math.sin(t * 0.95) * 0.5 + 0.5) * 0.24;
    const morph = clamp(
      ctx.sceneProgress * 0.88 +
        autoWave +
        ctx.audio.bass * 0.16 +
        ctx.pointer.clickPulse * 0.3,
      0.06,
      1,
    );
    const tiltX = ctx.pointer.smoothX * 0.16;
    const tiltY = ctx.pointer.smoothY * 0.1;

    for (let row = 0; row < rows; row++) {
      const ny = ((row / Math.max(1, rows - 1)) * 2 - 1) * yScale + 0.08;
      for (let col = 0; col < cols; col++) {
        const nx = ((col / Math.max(1, cols - 1)) * 2 - 1) * xScale;
        const px = nx - tiltX;
        const py = ny - tiltY;
        const ax = Math.abs(px);

        // Distorsión orgánica que crece al perder la forma humana
        const warp =
          (fbm2D(px * 3.2 + t * 0.55, py * 3.2 - t * 0.35, 3) - 0.5) *
          (0.06 + morph * 0.18 + ctx.audio.mid * 0.06);
        const wx = px + warp;
        const wy = py + warp * 0.7;
        const wax = Math.abs(wx);

        // Cráneo humano que se estrecha arriba y se alarga en hocico abajo
        const cranium = sdCircle(wx * lerp(1.18, 1.32, morph), (wy + 0.12) * 0.95, 0.56);
        const jaw = sdCircle(
          wx * lerp(1.45, 1.85, morph),
          wy - lerp(0.28, 0.38, morph),
          lerp(0.36, 0.31, morph),
        );
        let head = smin(cranium, jaw, 0.18);

        // Cuernos curvos / orejas salvajes que emergen conforme avanza el morph
        if (morph > 0.15) {
          const hornGrow = clamp((morph - 0.15) / 0.85, 0, 1);
          const horn1 =
            sdSegment(
              wax,
              wy,
              0.3,
              -0.42,
              0.3 + hornGrow * 0.42,
              -0.42 - hornGrow * 0.44,
            ) -
            lerp(0.08, 0.025, clamp((wax - 0.3) / 0.45, 0, 1));
          const cheekSpike =
            sdSegment(wax, wy, 0.44, 0.05, 0.44 + hornGrow * 0.24, 0.22) - 0.04;
          head = smin(head, Math.min(horn1, cheekSpike), 0.07);
        }

        // Cuencas oculares (se rasgan en diagonal al transformarse)
        const eyeTilt = morph * 0.09;
        const eyeDist = sdSegment(
          ax,
          py,
          0.14,
          -0.11 + eyeTilt,
          0.32,
          -0.13 - eyeTilt,
        ) - lerp(0.065, 0.048, morph);

        // Fosas nasales / hocico
        const nose = sdSegment(ax, py, 0.0, -0.02, 0.05 + morph * 0.03, 0.15) - 0.03;

        // Boca que se ensancha en fauces dentadas
        const mouthY = lerp(0.34, 0.4, morph) + Math.sin(ax * 26) * 0.018 * morph;
        const mouth =
          sdSegment(ax, py, 0.0, mouthY, lerp(0.18, 0.31, morph), mouthY - morph * 0.04) -
          lerp(0.026, 0.055 + ctx.audio.bass * 0.035, morph);

        if (head < 0.04) {
          // Ojos ardientes en carmesí dentro de las cuencas
          if (eyeDist < 0.01) {
            const pupilCore = sdCircle(ax - 0.22, py + 0.12, 0.032 + ctx.audio.bass * 0.02);
            const eyeGlow = clamp(1 - Math.max(0, eyeDist + 0.05) * 9, 0.2, 1);
            if (pupilCore < 0) {
              setAsciiCell(grid, col, row, 64, PaletteColor.HotBone, 1);
            } else {
              setAsciiCell(
                grid,
                col,
                row,
                intensityToCharCode(eyeGlow, ASCII_RAMPS.gothic),
                morph > 0.35 ? PaletteColor.Scarlet : PaletteColor.Crimson,
                eyeGlow,
              );
            }
            continue;
          }

          // Fauces abiertas oscuras con destellos de colmillos
          if (mouth < 0.005) {
            const fang = morph > 0.45 && Math.abs(ax - 0.14) < 0.028 && py < mouthY + 0.01;
            if (fang) {
              setAsciiCell(grid, col, row, 86, PaletteColor.XeroxWhite, 0.95); // 'V'
            } else if (mouth > -0.02) {
              setAsciiCell(grid, col, row, 35, PaletteColor.BloodDark, 0.55); // '#'
            }
            continue;
          }

          if (nose < 0.0) {
            setAsciiCell(grid, col, row, 58, PaletteColor.BloodDark, 0.4); // ':'
            continue;
          }

          // Sombreado volumétrico pseudo-3D del rostro xerox
          const ridge = fbm2D(wx * 5.0, wy * 5.0 + t * 0.3, 3);
          const contour = clamp(1 - Math.abs(head) * 2.1, 0, 1);
          const light = clamp(
            0.35 + (0.55 - Math.hypot(wx - 0.16, wy + 0.22)) * 0.9 + ridge * 0.24,
            0.12,
            1,
          );
          const intensity = clamp(light * 0.78 + contour * 0.28, 0.14, 1);

          // Grietas carmesí recorriendo la carne durante la mutación
          const crack = Math.abs(ridge - 0.52) < 0.022 * (0.4 + morph * 1.4);
          const charCode = intensityToCharCode(intensity, ASCII_RAMPS.xerox);
          let color = PaletteColor.BoneDim;
          if (crack) {
            color = morph > 0.55 ? PaletteColor.Scarlet : PaletteColor.Crimson;
          } else if (head > -0.045) {
            color = PaletteColor.XeroxWhite;
          } else if (intensity > 0.7) {
            color = PaletteColor.XeroxWhite;
          } else if (intensity < 0.36) {
            color = PaletteColor.Ash;
          }

          setAsciiCell(grid, col, row, charCode, color, intensity);
        } else {
          // Halo de carne/humo periférico latiendo al ritmo
          const aura = Math.exp(-head * 4.5) * (0.42 + ctx.audio.energy * 0.5);
          if (aura > 0.14) {
            const noise = fbm2D(nx * 3.5 + t * 0.4, ny * 3.5 - t * 0.3, 2);
            const val = aura * noise;
            if (val > 0.12) {
              setAsciiCell(
                grid,
                col,
                row,
                intensityToCharCode(val, ASCII_RAMPS.ethereal),
                val > 0.32 ? PaletteColor.BloodDark : PaletteColor.Ash,
                val,
              );
            }
          }
        }
      }
    }
  }

  public getEffectHints(ctx: SceneFrameContext): SceneEffectHints {
    return {
      aberration: 0.15 + ctx.sceneProgress * 0.28 + ctx.pointer.clickPulse * 0.65,
      glitchTear: 0.08 + ctx.audio.beat * 0.24 + ctx.pointer.clickPulse * 0.55,
      pulse: ctx.audio.bass * 0.75,
    };
  }

  public dispose(): void {
    this.pulsePhase = 0;
  }
}
