/**
 * Escena 6 — "You look so pure, but there's fever in those eyes".
 * Ojo 3D gótico renderizado en ASCII puro a 60 FPS mediante proyección esférica 3D
 * (sin sobrecarga de WebGL): seguimiento real del cursor en 3D, dilatación y contracción
 * de pupila, venas carmesí en la esclerótica, parpadeo orgánico y aberración cromática
 * rojo/cian en picos de intensidad.
 */

import { AsciiGrid, clearAsciiGrid, setAsciiCell } from '../lib/asciiGrid';
import { ASCII_RAMPS, PaletteColor, intensityToCharCode } from '../lib/ramps';
import { clamp, fbm2D, hash1D, lerp, smoothstep } from '../lib/noise';
import { computeSceneViewport } from '../lib/viewport';
import { AsciiScene, SceneEffectHints, SceneFrameContext } from './types';

export class FeverEyeScene implements AsciiScene {
  public readonly id = 'fever-eye' as const;
  private blinkTimer = 2.4;
  private blinkProgress = 0; // 0 = open, 1 = closed
  private isBlinking = false;
  private lookX = 0;
  private lookY = 0;
  private pupilRadius = 0.21;
  private lastClickPulse = 0;

  public init(_cols: number, _rows: number): void {
    this.blinkTimer = 2.0;
    this.blinkProgress = 0;
    this.isBlinking = false;
    this.lookX = 0;
    this.lookY = 0;
    this.pupilRadius = 0.21;
    this.lastClickPulse = 0;
  }

  public update(ctx: SceneFrameContext): void {
    // Autonomous hunting saccades when idle vs direct 3D gaze lock when steering cursor
    const saccadeStep = Math.floor(ctx.time * 0.75);
    const saccadeX = (hash1D(saccadeStep * 13.7) - 0.5) * 0.82;
    const saccadeY = (hash1D(saccadeStep * 29.1) - 0.5) * 0.42;

    const targetX = ctx.pointer.active
      ? clamp(ctx.pointer.smoothX * 0.65, -0.6, 0.6)
      : clamp(saccadeX * 0.65 + ctx.pointer.smoothX * 0.35, -0.56, 0.56);
    const targetY = ctx.pointer.active
      ? clamp(ctx.pointer.smoothY * 0.46, -0.44, 0.44)
      : clamp(saccadeY * 0.65 + ctx.pointer.smoothY * 0.35, -0.4, 0.4);

    const smoothFactor = Math.min(1, ctx.dt * (ctx.pointer.active ? 11 : 7.5));
    this.lookX = lerp(this.lookX, targetX, smoothFactor);
    this.lookY = lerp(this.lookY, targetY, smoothFactor);

    // Pupil dilates dynamically with bass, cursor proximity, click shock, and autonomous fever waves
    const pointerCenterDist = Math.hypot(ctx.pointer.smoothX, ctx.pointer.smoothY);
    const proximityDilate = clamp(1 - pointerCenterDist * 0.65, 0, 1) * 0.08;
    const targetPupil = clamp(
      0.165 +
        ctx.audio.bass * 0.145 +
        proximityDilate +
        ctx.pointer.clickPulse * 0.1 +
        Math.sin(ctx.time * 2.8) * 0.022,
      0.125,
      0.35,
    );
    this.pupilRadius = lerp(this.pupilRadius, targetPupil, Math.min(1, ctx.dt * 12));

    // Trigger an involuntary snap-blink on sharp user clicks
    if (ctx.pointer.clickPulse > 0.85 && this.lastClickPulse <= 0.85 && !this.isBlinking && !ctx.reducedMotion) {
      this.isBlinking = true;
      this.blinkProgress = 0;
    }
    this.lastClickPulse = ctx.pointer.clickPulse;

    if (ctx.reducedMotion) {
      this.blinkProgress = 0;
      return;
    }

    if (!this.isBlinking) {
      this.blinkTimer -= ctx.dt;
      if (this.blinkTimer <= 0) {
        this.isBlinking = true;
        this.blinkProgress = 0;
      }
    } else {
      this.blinkProgress += ctx.dt * 6.2;
      if (this.blinkProgress >= 2) {
        this.isBlinking = false;
        this.blinkProgress = 0;
        this.blinkTimer = 2.1 + hash1D(ctx.time * 17.3) * 2.8;
      }
    }
  }

  public render(grid: AsciiGrid, ctx: SceneFrameContext): void {
    clearAsciiGrid(grid);
    const cols = grid.cols;
    const rows = grid.rows;
    const { xScale, yScale } = computeSceneViewport(cols, rows, 0.56, 1.14);
    const t = ctx.reducedMotion ? ctx.time * 0.25 : ctx.time;
    const bass = ctx.audio.bass;
    const fever = clamp(0.45 + ctx.audio.energy * 0.65 + ctx.pointer.clickPulse * 0.7, 0.35, 1.3);

    // Factor de cierre del párpado [0 = abierto, 1 = cerrado]
    const blinkAmount = this.isBlinking
      ? this.blinkProgress <= 1
        ? smoothstep(0, 1, this.blinkProgress)
        : smoothstep(0, 1, 2 - this.blinkProgress)
      : 0;

    // Rotación 3D del globo ocular hacia (lookX, lookY)
    const yaw = this.lookX * 0.78;
    const pitch = this.lookY * 0.58;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);

    // Dirección de la luz principal (3D)
    const lightX = -0.35 + this.lookX * 0.2;
    const lightY = -0.45 + this.lookY * 0.15;
    const lightZ = 0.82;
    const lightLen = Math.hypot(lightX, lightY, lightZ);
    const lx = lightX / lightLen;
    const ly = lightY / lightLen;
    const lz = lightZ / lightLen;

    const eyeHalfW = 1.06;
    const sphereRadius = 0.76;

    for (let row = 0; row < rows; row++) {
      const ny = ((row / Math.max(1, rows - 1)) * 2 - 1) * yScale + 0.09;
      for (let col = 0; col < cols; col++) {
        const nx = ((col / Math.max(1, cols - 1)) * 2 - 1) * xScale;

        // Forma almendrada gótica de los párpados superior e inferior
        const normEyeX = nx / eyeHalfW;
        const absX = Math.abs(normEyeX);

        if (absX > 1.18) {
          // Textura xerox gótica de fondo oscuro alrededor de la ventana del ojo
          const grain = fbm2D(nx * 4.0 + t * 0.15, ny * 4.0 - t * 0.1, 2);
          if (grain > 0.72) {
            setAsciiCell(
              grid,
              col,
              row,
              intensityToCharCode((grain - 0.72) * 1.4, ASCII_RAMPS.ethereal),
              PaletteColor.Ash,
              0.25,
            );
          }
          continue;
        }

        const arch = Math.max(0, 1 - normEyeX * normEyeX);
        const openScale = lerp(0.54 + bass * 0.05, 0.02, blinkAmount);
        const upperLid = -Math.pow(arch, 0.88) * openScale;
        const lowerLid = Math.pow(arch, 0.96) * openScale * 0.92;

        // Pliegue exterior de párpados y pestañas góticas en tinta xerox
        const distToUpper = Math.abs(ny - upperLid);
        const distToLower = Math.abs(ny - lowerLid);
        const lidRim = Math.min(distToUpper, distToLower);

        if (ny < upperLid || ny > lowerLid) {
          // Pestañas radiando desde el borde del párpado
          const lashZone =
            absX < 1.02 &&
            ((ny < upperLid && upperLid - ny < 0.14 * arch) ||
              (ny > lowerLid && ny - lowerLid < 0.09 * arch));

          if (lidRim < 0.036 && absX < 1.04) {
            setAsciiCell(grid, col, row, 35, PaletteColor.XeroxWhite, 0.92); // '#'
          } else if (lashZone) {
            const lashPattern = Math.sin(nx * 36 + (ny < 0 ? 1 : -1) * ny * 18);
            if (lashPattern > 0.25) {
              setAsciiCell(
                grid,
                col,
                row,
                ny < 0 ? 47 : 92, // '/' o '\'
                lidRim < 0.07 ? PaletteColor.BoneDim : PaletteColor.Ash,
                0.55,
              );
            }
          } else {
            // Sombra orbital alrededor del ojo
            const browFold = Math.abs(ny - (upperLid - 0.16 * arch - 0.04));
            if (browFold < 0.028 && absX < 0.95) {
              setAsciiCell(grid, col, row, 45, PaletteColor.BloodDark, 0.42); // '-'
            }
          }
          continue;
        }

        // Intersección 3D con la esfera del globo ocular
        const sx = nx / sphereRadius;
        const sy = ny / sphereRadius;
        const r2 = sx * sx + sy * sy;

        // Sombra proyectada por los párpados sobre la parte superior e inferior del ojo
        const lidShadow = smoothstep(0.0, 0.12, ny - upperLid) * smoothstep(0.0, 0.09, lowerLid - ny);

        if (r2 >= 1) {
          // Comisura interna/externa del ojo (carúncula oscura carmesí)
          const cornerShade = clamp(lidShadow * 0.55, 0.12, 0.65);
          setAsciiCell(
            grid,
            col,
            row,
            intensityToCharCode(cornerShade, ASCII_RAMPS.ethereal),
            PaletteColor.BloodDark,
            cornerShade,
          );
          continue;
        }

        const sz = Math.sqrt(Math.max(0, 1 - r2));

        // Rotamos el punto normal (sx, sy, sz) al espacio local del ojo que mira al cursor
        const rx1 = sx * cosY - sz * sinY;
        const rz1 = sx * sinY + sz * cosY;
        const ry2 = sy * cosP - rz1 * sinP;
        const rz2 = sy * sinP + rz1 * cosP;

        // Distancia angular desde el polo frontal del iris (0, 0, 1)
        const irisDist = Math.hypot(rx1, ry2);
        const irisAngle = Math.atan2(ry2, rx1);

        // Iluminación 3D Lambert + brillo especular corneal
        const ndotl = clamp(sx * lx + sy * ly + sz * lz, 0.08, 1);
        const spec = Math.pow(
          clamp(
            sx * (lx * 0.5) + sy * (ly * 0.5) + sz * ((lz + 1) * 0.5),
            0,
            1,
          ),
          28,
        );

        const irisOuterRadius = 0.46;
        const limbalRing = Math.abs(irisDist - irisOuterRadius);

        // A. Brillo especular húmedo en blanco puro Xerox
        if (spec > 0.58) {
          setAsciiCell(grid, col, row, 64, PaletteColor.XeroxWhite, 1); // '@'
          continue;
        }

        // B. Pupila central (negro abisal dilatándose al ritmo)
        if (irisDist < this.pupilRadius && rz2 > 0) {
          const innerRim = smoothstep(this.pupilRadius - 0.04, this.pupilRadius, irisDist);
          if (innerRim > 0.55) {
            setAsciiCell(grid, col, row, 58, PaletteColor.Scarlet, 0.72); // ':'
          } else {
            // Centro abisal casi vacío con micro reflejo
            setAsciiCell(grid, col, row, 32, PaletteColor.Void, 0);
          }
          continue;
        }

        // C. Iris carmesí estriado con fibra radial febril
        if (irisDist < irisOuterRadius && rz2 > 0) {
          const irisNorm = clamp(
            (irisDist - this.pupilRadius) / Math.max(0.05, irisOuterRadius - this.pupilRadius),
            0,
            1,
          );
          const fiber =
            0.5 +
            0.35 * Math.sin(irisAngle * 22 + fbm2D(rx1 * 5, ry2 * 5 + t * 0.5, 2) * 5.0) +
            0.2 * Math.cos(irisAngle * 9 - t * 1.1);
          const feverGlow = (1 - irisNorm * 0.55) * fever;
          const intensity = clamp((0.35 + fiber * 0.55 + ndotl * 0.25) * lidShadow * feverGlow, 0.18, 1);

          const code = intensityToCharCode(intensity, ASCII_RAMPS.gothic);
          let color = PaletteColor.Crimson;
          if (limbalRing < 0.035) {
            color = PaletteColor.BloodDark;
          } else if (intensity > 0.84) {
            color = PaletteColor.HotBone;
          } else if (intensity > 0.58) {
            color = PaletteColor.Scarlet;
          }
          setAsciiCell(grid, col, row, code, color, intensity);
          continue;
        }

        // D. Esclerótica blanca xerox con venas carmesí serpenteando hacia el iris
        const veinField = fbm2D(rx1 * 6.2 + Math.sin(t * 0.4) * 0.2, ry2 * 6.2, 3);
        const isVein =
          irisDist > irisOuterRadius + 0.04 &&
          Math.abs(veinField - 0.5) < 0.024 * (0.65 + bass * 0.9 + ctx.pointer.clickPulse * 0.7);

        const scleraIntensity = clamp((0.28 + ndotl * 0.72) * lidShadow, 0.1, 1);
        const code = intensityToCharCode(scleraIntensity, ASCII_RAMPS.xerox);
        let color =
          scleraIntensity > 0.74
            ? PaletteColor.XeroxWhite
            : scleraIntensity > 0.42
              ? PaletteColor.BoneDim
              : PaletteColor.Ash;

        if (isVein) {
          color = scleraIntensity > 0.55 ? PaletteColor.Crimson : PaletteColor.BloodDark;
        }

        setAsciiCell(grid, col, row, code, color, scleraIntensity);
      }
    }
  }

  public getEffectHints(ctx: SceneFrameContext): SceneEffectHints {
    // Escena insignia con aberración cromática rojo/cian pronunciada en picos
    const peak = Math.max(ctx.audio.beat, ctx.audio.treble * 0.85, ctx.pointer.clickPulse);
    return {
      aberration: clamp(0.24 + peak * 0.78, 0, 1),
      glitchTear: clamp(0.1 + ctx.audio.beat * 0.45 + ctx.pointer.clickPulse * 0.72, 0, 1),
      pulse: clamp(ctx.audio.bass * 0.9 + ctx.pointer.clickPulse * 0.5, 0, 1),
    };
  }

  public dispose(): void {
    this.isBlinking = false;
    this.blinkProgress = 0;
  }
}
