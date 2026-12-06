/**
 * Pure responsive viewport math for the ASCII scenes.
 * Keeps every chapter's focal subject (3D Eye, Chalice, Lion, Skull, Eclipse, Beasts)
 * proportionally framed on portrait phones, landscape phones, tablets, and desktops
 * without distorting circles or clipping wide compositions.
 */

export interface SceneViewport {
  /** Horizontal half-span in scene space when zoom = 1 */
  aspect: number;
  /** Multiplier applied to (nx, ny) so narrow portrait screens zoom out smoothly */
  zoom: number;
  /** Effective horizontal coordinate multiplier: (u * 2 - 1) * xScale */
  xScale: number;
  /** Effective vertical coordinate multiplier: (v * 2 - 1) * yScale */
  yScale: number;
  /** True when rendered in a narrow portrait mobile aspect */
  isPortrait: boolean;
}

/**
 * Computes aspect-preserving scene coordinates for any ASCII grid resolution.
 *
 * On desktop/landscape (`aspect >= minHalfSpan`), `zoom` is `1` so coordinates match
 * the original desktop framing (`xScale = aspect`, `yScale = 1`).
 * On narrow portrait mobile viewports (`aspect < minHalfSpan`), both axes scale
 * uniformly by `minHalfSpan / aspect` so wide scenes (such as the 3D eye, lion mane,
 * or beast pack) remain fully visible inside the horizontal bounds without stretching.
 */
export function computeSceneViewport(
  cols: number,
  rows: number,
  cellAspect = 0.56,
  minHalfSpan = 1.05,
): SceneViewport {
  const safeCols = Math.max(1, cols);
  const safeRows = Math.max(1, rows);
  const aspect = (safeCols / safeRows) * cellAspect;
  const safeAspect = Math.max(0.28, aspect);
  const zoom = safeAspect < minHalfSpan ? Math.min(2.1, minHalfSpan / safeAspect) : 1;

  return {
    aspect,
    zoom,
    xScale: aspect * zoom,
    yScale: zoom,
    isPortrait: safeAspect < 0.85,
  };
}
