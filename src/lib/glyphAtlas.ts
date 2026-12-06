/**
 * Atlas de glifos ASCII pre-renderizado en un <canvas> fuera de pantalla.
 * Permite dibujar miles de caracteres por frame mediante drawImage a 60 FPS,
 * con soporte de aberración cromática (canales rojo y cian) y desgarros glitch.
 */

import {
  ASCII_CHAR_COUNT,
  ASCII_MIN_CODE,
  PALETTE_HEX,
  PaletteColor,
} from './ramps';
import { AsciiGrid } from './asciiGrid';
import { hash1D } from './noise';

export interface GlyphAtlas {
  canvas: HTMLCanvasElement;
  cellWidth: number;
  cellHeight: number;
  fontSize: number;
  dpr: number;
}

export interface RenderEffects {
  /** Intensidad de aberración cromática [0..1] */
  aberration: number;
  /** Intensidad de desgarro horizontal glitch [0..1] */
  glitchTear: number;
  /** Pulso de brillo / escala en golpes graves [0..1] */
  pulse: number;
  /** Tiempo en segundos para semillas deterministas */
  time: number;
  /** Respeto a prefers-reduced-motion */
  reducedMotion: boolean;
}

/**
 * Genera el atlas offscreen con todos los caracteres imprimibles (32..126)
 * en cada color de la paleta gótica Xerox.
 */
export function createGlyphAtlas(
  cellWidth: number,
  cellHeight: number,
  fontSize: number,
  dpr: number,
): GlyphAtlas {
  const safeDpr = Math.min(Math.max(dpr, 1), 2);
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(ASCII_CHAR_COUNT * cellWidth * safeDpr);
  canvas.height = Math.ceil(PALETTE_HEX.length * cellHeight * safeDpr);

  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(safeDpr, safeDpr);
    ctx.font = `600 ${fontSize}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let colorIdx = 0; colorIdx < PALETTE_HEX.length; colorIdx++) {
      ctx.fillStyle = PALETTE_HEX[colorIdx];
      const y = colorIdx * cellHeight + cellHeight * 0.54;
      for (let i = 0; i < ASCII_CHAR_COUNT; i++) {
        const char = String.fromCharCode(ASCII_MIN_CODE + i);
        if (char === ' ') {
          continue;
        }
        const x = i * cellWidth + cellWidth * 0.5;
        ctx.fillText(char, x, y);
      }
    }
  }

  return {
    canvas,
    cellWidth,
    cellHeight,
    fontSize,
    dpr: safeDpr,
  };
}

/**
 * Calcula dimensiones óptimas de cuadrícula ASCII adaptadas al viewport y al dispositivo.
 */
export function computeGridMetrics(
  viewportWidth: number,
  viewportHeight: number,
): {
  cols: number;
  rows: number;
  cellWidth: number;
  cellHeight: number;
  fontSize: number;
  offsetX: number;
  offsetY: number;
} {
  const isPhonePortrait = viewportWidth < 520;
  const isCompactLandscape = viewportHeight < 460 && viewportWidth < 960;
  const isTablet = viewportWidth >= 520 && viewportWidth < 1024;

  const fontSize =
    isPhonePortrait || isCompactLandscape
      ? 10
      : isTablet
        ? 12
        : viewportWidth < 1280
          ? 14
          : 15;
  const cellWidth = Math.max(6, Math.round(fontSize * 0.66));
  const cellHeight = Math.max(11, Math.round(fontSize * 1.18));

  // Crisp, legible Xerox shader grid tuned for steady 60 FPS across phones and desktops
  const maxCols = isPhonePortrait ? 64 : isCompactLandscape ? 92 : isTablet ? 86 : 118;
  const maxRows = isPhonePortrait ? 56 : isCompactLandscape ? 32 : 50;

  const minCols = viewportWidth < 340 ? 28 : 34;
  const minRows = viewportHeight < 280 ? 16 : 22;

  const cols = Math.max(minCols, Math.min(maxCols, Math.floor(viewportWidth / cellWidth)));
  const rows = Math.max(minRows, Math.min(maxRows, Math.floor(viewportHeight / cellHeight)));

  const usedW = cols * cellWidth;
  const usedH = rows * cellHeight;

  return {
    cols,
    rows,
    cellWidth,
    cellHeight,
    fontSize,
    offsetX: Math.max(0, Math.floor((viewportWidth - usedW) * 0.5)),
    offsetY: Math.max(0, Math.floor((viewportHeight - usedH) * 0.5)),
  };
}

/**
 * Dibuja la cuadrícula ASCII sobre el contexto 2D usando el atlas pre-renderizado.
 * Aplica aberración cromática rojo/cian y desgarros de línea en picos de energía.
 */
export function drawAsciiGridToCanvas(
  ctx: CanvasRenderingContext2D,
  grid: AsciiGrid,
  atlas: GlyphAtlas,
  canvasWidth: number,
  canvasHeight: number,
  offsetX: number,
  offsetY: number,
  effects: RenderEffects,
): void {
  // Fondo negro tinta xerox
  ctx.fillStyle = '#050505';
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  const { cellWidth, cellHeight, dpr, canvas: atlasCanvas } = atlas;
  const srcW = cellWidth * dpr;
  const srcH = cellHeight * dpr;
  const cols = grid.cols;
  const rows = grid.rows;

  const aberration = effects.reducedMotion ? 0 : effects.aberration;
  const glitchTear = effects.reducedMotion ? 0 : effects.glitchTear;
  const chromaShiftPx = aberration > 0.14 ? Math.round(2 + aberration * 7) : 0;
  const timeBucket = Math.floor(effects.time * 18);

  // 1. Pasada de aberración cromática (solo celdas más luminosas para mantener 60 FPS)
  if (chromaShiftPx > 0) {
    const cyanSrcY = PaletteColor.GlitchCyan * srcH;
    const scarletSrcY = PaletteColor.Scarlet * srcH;
    ctx.globalAlpha = Math.min(0.68, 0.24 + aberration * 0.48);

    for (let row = 0; row < rows; row++) {
      const dy = offsetY + row * cellHeight;
      const rowOffset = row * cols;

      for (let col = 0; col < cols; col++) {
        const idx = rowOffset + col;
        const intensity = grid.intensities[idx];
        if (intensity < 0.56) {
          continue;
        }
        const code = grid.chars[idx];
        if (code <= ASCII_MIN_CODE) {
          continue;
        }
        const charIdx = code - ASCII_MIN_CODE;
        if (charIdx <= 0 || charIdx >= ASCII_CHAR_COUNT) {
          continue;
        }

        const sx = charIdx * srcW;
        const dx = offsetX + col * cellWidth;

        // Canal cian desplazado a la izquierda
        ctx.drawImage(
          atlasCanvas,
          sx,
          cyanSrcY,
          srcW,
          srcH,
          dx - chromaShiftPx,
          dy,
          cellWidth,
          cellHeight,
        );
        // Canal carmesí/escarlata desplazado a la derecha
        ctx.drawImage(
          atlasCanvas,
          sx,
          scarletSrcY,
          srcW,
          srcH,
          dx + chromaShiftPx,
          dy,
          cellWidth,
          cellHeight,
        );
      }
    }
    ctx.globalAlpha = 1;
  }

  // 2. Pasada principal con desgarro de bandas horizontales en picos glitch
  for (let row = 0; row < rows; row++) {
    let tearPx = 0;
    if (glitchTear > 0.08) {
      const bandHash = hash1D(Math.floor(row / 2) * 19.3 + timeBucket * 7.1);
      if (bandHash > 1 - glitchTear * 0.34) {
        tearPx = Math.round((hash1D(row * 31.7 + timeBucket) - 0.5) * 34 * glitchTear);
      }
    }

    const dy = offsetY + row * cellHeight;
    const rowOffset = row * cols;

    for (let col = 0; col < cols; col++) {
      const idx = rowOffset + col;
      const code = grid.chars[idx];
      if (code <= ASCII_MIN_CODE) {
        continue;
      }
      const colorIdx = grid.colors[idx];
      if (colorIdx === PaletteColor.Void) {
        continue;
      }
      const charIdx = code - ASCII_MIN_CODE;
      if (charIdx <= 0 || charIdx >= ASCII_CHAR_COUNT) {
        continue;
      }

      const sx = charIdx * srcW;
      const sy = colorIdx * srcH;
      const dx = offsetX + col * cellWidth + tearPx;

      ctx.drawImage(
        atlasCanvas,
        sx,
        sy,
        srcW,
        srcH,
        dx,
        dy,
        cellWidth,
        cellHeight,
      );
    }
  }

  // 3. Pulso sutil de destello carmesí en bordes cuando golpean los graves
  if (!effects.reducedMotion && effects.pulse > 0.35) {
    const edgeAlpha = (effects.pulse - 0.35) * 0.14;
    const grad = ctx.createRadialGradient(
      canvasWidth * 0.5,
      canvasHeight * 0.5,
      Math.min(canvasWidth, canvasHeight) * 0.25,
      canvasWidth * 0.5,
      canvasHeight * 0.5,
      Math.max(canvasWidth, canvasHeight) * 0.72,
    );
    grad.addColorStop(0, 'rgba(200, 16, 46, 0)');
    grad.addColorStop(1, `rgba(200, 16, 46, ${edgeAlpha.toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);
  }
}
