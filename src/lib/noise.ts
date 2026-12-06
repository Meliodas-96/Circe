/**
 * Utilidades matemáticas puras, funciones de ruido procedural y primitivas SDF
 * optimizadas para renderizado ASCII a 60 FPS sin asignaciones de memoria.
 */

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Hash determinista rápido [0, 1) a partir de coordenadas enteras 2D */
export function hash2D(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = ((h ^ (h >> 13)) * 1274126177) | 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

/** Hash 1D rápido [0, 1) */
export function hash1D(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/** Ruido de valor 2D continuo [0, 1] con interpolación cúbica Hermite */
export function valueNoise2D(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;

  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);

  const a = hash2D(xi, yi);
  const b = hash2D(xi + 1, yi);
  const c = hash2D(xi, yi + 1);
  const d = hash2D(xi + 1, yi + 1);

  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}

/** Movimiento browniano fraccional (FBM) en 2D, 3 octavas rápidas */
export function fbm2D(x: number, y: number, octaves: number = 3): number {
  let value = 0;
  let amplitude = 0.5;
  let frequency = 1;
  let norm = 0;

  for (let i = 0; i < octaves; i++) {
    value += amplitude * valueNoise2D(x * frequency, y * frequency);
    norm += amplitude;
    frequency *= 2.02;
    amplitude *= 0.5;
  }

  return norm > 0 ? value / norm : 0;
}

/** Distancia con signo a un círculo centrado en el origen */
export function sdCircle(px: number, py: number, radius: number): number {
  return Math.hypot(px, py) - radius;
}

/** Distancia con signo a un segmento AB */
export function sdSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const denom = bax * bax + bay * bay;
  const h = denom > 0.000001 ? clamp((pax * bax + pay * bay) / denom, 0, 1) : 0;
  return Math.hypot(pax - bax * h, pay - bay * h);
}

/** Distancia con signo a un rectángulo centrado en el origen */
export function sdBox(px: number, py: number, halfW: number, halfH: number): number {
  const dx = Math.abs(px) - halfW;
  const dy = Math.abs(py) - halfH;
  const outside = Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
  const inside = Math.min(Math.max(dx, dy), 0);
  return outside + inside;
}

/** Unión suave entre dos campos de distancia (smooth minimum) */
export function smin(a: number, b: number, k: number): number {
  const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1);
  return lerp(b, a, h) - k * h * (1 - h);
}
