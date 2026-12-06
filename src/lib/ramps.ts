/**
 * Rampas de caracteres ASCII y paleta gótica estilo tinta Xerox (carmesí / negro / hueso).
 * Todas las rampas van ordenadas de menor a mayor densidad visual.
 */

export enum PaletteColor {
  Void = 0,          // #050505 — negro tinta
  Ash = 1,           // #3A3434 — ceniza tenue
  BoneDim = 2,       // #8B837E — papel envejecido
  XeroxWhite = 3,    // #F2EFE9 — blanco xerox alto contraste
  BloodDark = 4,     // #5C0A16 — vino oscuro / sangre seca
  Crimson = 5,       // #C8102E — carmesí principal
  Scarlet = 6,       // #FF1E42 — fiebre / pico intenso
  HotBone = 7,       // #FFD6DC — brillo especular cálido
  GlitchCyan = 8,    // #22D3EE — canal cian exclusivo para aberración cromática
}

export const PALETTE_HEX: readonly string[] = [
  '#050505',
  '#3A3434',
  '#8B837E',
  '#F2EFE9',
  '#5C0A16',
  '#C8102E',
  '#FF1E42',
  '#FFD6DC',
  '#22D3EE',
] as const;

export const ASCII_RAMPS = {
  /** Rampa principal equilibrada para volumen 3D y sombreado tipo Xerox */
  xerox: ' .,:;i1tfLCG08@#',
  /** Rampa suave atmosférica para partículas, humo y ceniza */
  ethereal: ' .·:`-\'"~+=*#%@',
  /** Rampa angulosa de alto contraste para rejas, melena y glitch */
  gothic: ' .:-=+*#%@MW&8B$',
  /** Rampa de líquido viscoso para el vino carmesí */
  liquid: ' .,:;!|IlT#WM@',
  /** Caracteres de corrupción digital para picos de glitch */
  glitch: '/\\|[]{}<>?#$%@&*!~^',
} as const;

export type RampKey = keyof typeof ASCII_RAMPS;

export const ASCII_MIN_CODE = 32;
export const ASCII_MAX_CODE = 126;
export const ASCII_CHAR_COUNT = ASCII_MAX_CODE - ASCII_MIN_CODE + 1;

/**
 * Convierte una intensidad normalizada [0, 1] en un código ASCII imprimible de la rampa elegida.
 */
export function intensityToCharCode(intensity: number, ramp: string = ASCII_RAMPS.xerox): number {
  const clamped = intensity <= 0 ? 0 : intensity >= 1 ? 1 : intensity;
  const idx = Math.floor(clamped * (ramp.length - 1));
  const code = ramp.charCodeAt(idx);
  if (code < ASCII_MIN_CODE || code > ASCII_MAX_CODE) {
    return 46; // '.' como respaldo seguro dentro del rango imprimible
  }
  return code;
}

/**
 * Devuelve un código ASCII de glitch determinista a partir de una semilla numérica.
 */
export function glitchCharCode(seed: number): number {
  const ramp = ASCII_RAMPS.glitch;
  const idx = Math.abs(Math.floor(seed * 997)) % ramp.length;
  return ramp.charCodeAt(idx);
}
