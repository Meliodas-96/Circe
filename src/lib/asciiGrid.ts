/**
 * Reusable TypedArray ASCII grid buffer.
 * Zero per-frame heap allocations + 6 narrative scene transition shaders
 * (char-fade, glitch, dissolve, wine-curtain, iris-wipe, shatter-bars).
 */

import { ASCII_MIN_CODE, ASCII_RAMPS, PaletteColor, glitchCharCode, intensityToCharCode } from './ramps';
import { hash1D, hash2D } from './noise';

export type TransitionStyle =
  | 'char-fade'
  | 'glitch'
  | 'dissolve'
  | 'wine-curtain'
  | 'iris-wipe'
  | 'shatter-bars';

export interface AsciiGrid {
  cols: number;
  rows: number;
  chars: Uint8Array;
  colors: Uint8Array;
  intensities: Float32Array;
}

export function createAsciiGrid(cols: number, rows: number): AsciiGrid {
  const size = Math.max(1, cols * rows);
  const grid: AsciiGrid = {
    cols,
    rows,
    chars: new Uint8Array(size),
    colors: new Uint8Array(size),
    intensities: new Float32Array(size),
  };
  clearAsciiGrid(grid);
  return grid;
}

export function resizeAsciiGrid(grid: AsciiGrid, cols: number, rows: number): void {
  if (grid.cols === cols && grid.rows === rows) {
    return;
  }
  const size = Math.max(1, cols * rows);
  grid.cols = cols;
  grid.rows = rows;
  grid.chars = new Uint8Array(size);
  grid.colors = new Uint8Array(size);
  grid.intensities = new Float32Array(size);
  clearAsciiGrid(grid);
}

export function clearAsciiGrid(grid: AsciiGrid): void {
  grid.chars.fill(ASCII_MIN_CODE);
  grid.colors.fill(PaletteColor.Void);
  grid.intensities.fill(0);
}

export function setAsciiCell(
  grid: AsciiGrid,
  col: number,
  row: number,
  charCode: number,
  color: PaletteColor,
  intensity: number,
): void {
  if (col < 0 || col >= grid.cols || row < 0 || row >= grid.rows) {
    return;
  }
  const idx = row * grid.cols + col;
  grid.chars[idx] = charCode;
  grid.colors[idx] = color;
  grid.intensities[idx] = intensity;
}

/**
 * Blends two ASCII buffers (`from` -> `to`) into `out` using a story-matched
 * character-level transition without allocating arrays.
 */
export function blendAsciiGrids(
  from: AsciiGrid,
  to: AsciiGrid,
  out: AsciiGrid,
  progress: number,
  style: TransitionStyle,
  time: number,
  reducedMotion: boolean,
): void {
  const t = progress <= 0 ? 0 : progress >= 1 ? 1 : progress;
  const cols = out.cols;
  const rows = out.rows;
  const total = cols * rows;

  if (t <= 0.001) {
    out.chars.set(from.chars);
    out.colors.set(from.colors);
    out.intensities.set(from.intensities);
    return;
  }
  if (t >= 0.999) {
    out.chars.set(to.chars);
    out.colors.set(to.colors);
    out.intensities.set(to.intensities);
    return;
  }

  const effectiveStyle: TransitionStyle = reducedMotion ? 'char-fade' : style;
  const timeSeed = Math.floor(time * 24);
  const aspect = (cols / Math.max(1, rows)) * 0.56;

  for (let row = 0; row < rows; row++) {
    const v = row / Math.max(1, rows - 1);
    const ny = v * 2 - 1;

    const rowShift =
      effectiveStyle === 'glitch'
        ? Math.round((hash2D(row, timeSeed) - 0.5) * cols * 0.24 * Math.sin(t * Math.PI))
        : effectiveStyle === 'shatter-bars'
          ? Math.round(
              (row % 2 === 0 ? 1 : -1) *
                Math.sin(t * Math.PI) *
                cols *
                0.12 *
                hash1D(row * 13.1),
            )
          : 0;

    for (let col = 0; col < cols; col++) {
      const idx = row * cols + col;
      if (idx >= total) {
        continue;
      }

      if (effectiveStyle === 'char-fade') {
        const threshold = hash2D(col, row);
        if (t >= threshold) {
          out.chars[idx] = to.chars[idx];
          out.colors[idx] = to.colors[idx];
          out.intensities[idx] = to.intensities[idx];
        } else {
          out.chars[idx] = from.chars[idx];
          out.colors[idx] = from.colors[idx];
          out.intensities[idx] = from.intensities[idx];
        }
      } else if (effectiveStyle === 'wine-curtain') {
        // Viscous crimson curtain dripping down from the top with uneven tendrils
        const u = col / Math.max(1, cols - 1);
        const dripOffset =
          Math.sin(u * 18 + 1.2) * 0.14 +
          Math.sin(u * 41 - 0.5) * 0.06 +
          hash1D(col * 7.3) * 0.11;
        const front = t * 1.32 - 0.16 + dripOffset;
        const delta = front - v;

        if (delta > 0.09) {
          out.chars[idx] = to.chars[idx];
          out.colors[idx] = to.colors[idx];
          out.intensities[idx] = to.intensities[idx];
        } else if (delta > -0.04) {
          const edgeGlow = 1 - Math.abs(delta - 0.025) / 0.07;
          out.chars[idx] = intensityToCharCode(edgeGlow, ASCII_RAMPS.liquid);
          out.colors[idx] = delta > 0.03 ? PaletteColor.Crimson : PaletteColor.Scarlet;
          out.intensities[idx] = 0.9;
        } else {
          out.chars[idx] = from.chars[idx];
          out.colors[idx] = from.colors[idx];
          out.intensities[idx] = from.intensities[idx];
        }
      } else if (effectiveStyle === 'iris-wipe') {
        // Expanding radial crimson-white aperture opening from the center
        const nx = ((col / Math.max(1, cols - 1)) * 2 - 1) * aspect;
        const dist = Math.hypot(nx, ny);
        const maxRadius = Math.hypot(aspect, 1) + 0.12;
        const radius = t * maxRadius;
        const rim = Math.abs(dist - radius);

        if (rim < 0.085) {
          out.chars[idx] = rim < 0.035 ? 64 : 35; // '@' / '#'
          out.colors[idx] = rim < 0.035 ? PaletteColor.XeroxWhite : PaletteColor.Scarlet;
          out.intensities[idx] = 0.95;
        } else if (dist < radius) {
          out.chars[idx] = to.chars[idx];
          out.colors[idx] = to.colors[idx];
          out.intensities[idx] = to.intensities[idx];
        } else {
          out.chars[idx] = from.chars[idx];
          out.colors[idx] = from.colors[idx];
          out.intensities[idx] = from.intensities[idx];
        }
      } else if (effectiveStyle === 'shatter-bars') {
        // Vertical iron bars slam and shatter outward into the next scene
        const u = col / Math.max(1, cols - 1);
        const barPhase = Math.abs(((u * 8) % 1) - 0.5);
        const burst = Math.sin(t * Math.PI);
        const shiftedCol = (col + rowShift + cols) % cols;
        const shiftedIdx = row * cols + shiftedCol;

        if (barPhase < 0.09 * burst) {
          out.chars[idx] = barPhase < 0.04 * burst ? 35 : 124; // '#' / '|'
          out.colors[idx] = hash2D(col, row + timeSeed) > 0.72 ? PaletteColor.Scarlet : PaletteColor.XeroxWhite;
          out.intensities[idx] = 0.95;
        } else if (t > 0.48 + (hash2D(Math.floor(col / 3), Math.floor(row / 3)) - 0.5) * 0.35) {
          out.chars[idx] = to.chars[shiftedIdx];
          out.colors[idx] = to.colors[shiftedIdx];
          out.intensities[idx] = to.intensities[shiftedIdx];
        } else {
          out.chars[idx] = from.chars[shiftedIdx];
          out.colors[idx] = from.colors[shiftedIdx];
          out.intensities[idx] = from.intensities[shiftedIdx];
        }
      } else if (effectiveStyle === 'dissolve') {
        // Rising ash dissolution burning upward across the frame
        const wave = (1 - v) * 0.45 + hash2D(col * 3, row * 3) * 0.55;
        const edge = Math.abs(wave - t);
        if (edge < 0.055) {
          out.chars[idx] = glitchCharCode(col * 0.3 + row * 0.7 + time * 12);
          out.colors[idx] = edge < 0.025 ? PaletteColor.Scarlet : PaletteColor.Crimson;
          out.intensities[idx] = 0.85;
        } else if (t >= wave) {
          out.chars[idx] = to.chars[idx];
          out.colors[idx] = to.colors[idx];
          out.intensities[idx] = to.intensities[idx];
        } else {
          out.chars[idx] = from.chars[idx];
          out.colors[idx] = from.colors[idx];
          out.intensities[idx] = from.intensities[idx];
        }
      } else {
        // 'glitch': chromatic horizontal block shifts + corrupted glyph bursts
        const shiftedCol = (col + rowShift + cols) % cols;
        const shiftedIdx = row * cols + shiftedCol;
        const blockHash = hash2D(Math.floor(col / 4), Math.floor(row / 2) + timeSeed);
        const burst = Math.sin(t * Math.PI);

        if (blockHash < burst * 0.2) {
          out.chars[idx] = glitchCharCode(blockHash * 100 + time * 30);
          out.colors[idx] =
            blockHash < burst * 0.08 ? PaletteColor.GlitchCyan : PaletteColor.Scarlet;
          out.intensities[idx] = 0.95;
        } else if (t + (blockHash - 0.5) * 0.35 > 0.5) {
          out.chars[idx] = to.chars[shiftedIdx];
          out.colors[idx] = to.colors[shiftedIdx];
          out.intensities[idx] = to.intensities[shiftedIdx];
        } else {
          out.chars[idx] = from.chars[shiftedIdx];
          out.colors[idx] = from.colors[shiftedIdx];
          out.intensities[idx] = from.intensities[shiftedIdx];
        }
      }
    }
  }
}

/**
 * Applies an autonomous character-dissolve veil wave across an ASCII grid during
 * each chapter's `Narration` or `Dissolving` story phase — zero allocations per frame.
 */
export function applyNarrationDissolve(
  grid: AsciiGrid,
  strength: number,
  time: number,
  reducedMotion: boolean,
): void {
  const s = strength <= 0 ? 0 : strength >= 1 ? 1 : strength;
  if (s < 0.04) {
    return;
  }

  const cols = grid.cols;
  const rows = grid.rows;
  const effective = reducedMotion ? s * 0.22 : s;
  const sweepPos = (time * 0.42) % 1.4 - 0.2;
  const bucket = Math.floor(time * 16);

  for (let row = 0; row < rows; row++) {
    const v = row / Math.max(1, rows - 1);
    const rowOffset = row * cols;

    for (let col = 0; col < cols; col++) {
      const idx = rowOffset + col;
      if (grid.chars[idx] <= ASCII_MIN_CODE) {
        continue;
      }

      const u = col / Math.max(1, cols - 1);
      const diag = u * 0.65 + v * 0.35;
      const waveDist = Math.abs(diag - sweepPos);
      const band = waveDist < 0.14 ? (1 - waveDist / 0.14) * effective : 0;

      const cellNoise = hash2D(col + bucket, row);
      if (band > 0.25 && cellNoise < band * 0.58) {
        grid.chars[idx] = glitchCharCode(col * 0.5 + row * 1.1 + bucket);
        grid.colors[idx] =
          cellNoise < band * 0.22 ? PaletteColor.Scarlet : PaletteColor.BoneDim;
        grid.intensities[idx] = Math.min(1, grid.intensities[idx] + 0.18);
      } else if (effective > 0.65 && cellNoise < (effective - 0.65) * 0.45) {
        // Gentle edge character erosion as a chapter dissolves toward the next
        grid.chars[idx] = intensityToCharCode(
          Math.max(0.08, grid.intensities[idx] * 0.45),
          ASCII_RAMPS.ethereal,
        );
        grid.colors[idx] = PaletteColor.Ash;
      }
    }
  }
}

