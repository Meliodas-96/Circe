/**
 * Master narrative timeline for "Circe" by Zak Azoury (2:12).
 * Maps every lyric line, 8 cohesive visual story chapters, custom ASCII transitions,
 * and pure helpers for live synchronization and Calibrate Mode export.
 */

import { TransitionStyle } from '../lib/asciiGrid';

export type SceneId =
  | 'intro-wine'
  | 'senses-dull'
  | 'flesh-morph'
  | 'celestial-chorus'
  | 'wild-lion'
  | 'fever-eye'
  | 'savage-beasts'
  | 'ash-finale';

export interface LyricLine {
  id: number;
  time: number;
  text: string;
  /** Keywords that trigger crimson emphasis & chromatic micro-glitch */
  accentWords?: readonly string[];
}

export interface SceneCue {
  id: SceneId;
  order: number;
  label: string;
  shortLabel: string;
  subtitle: string;
  /** Short story caption connecting each chapter into one continuous myth */
  storyBeat: string;
  startTime: number;
  endTime: number;
  transition: TransitionStyle;
  transitionDuration: number;
}

export const TRACK_METADATA = {
  title: 'Circe',
  artist: 'Zak Azoury',
  duration: 132,
  defaultAudioUrl: '/assets/aistudio/Circe_759228f0.mp3',
} as const;

/**
 * Global keywords that trigger kinetic crimson tremor in LyricsOverlay.
 */
export const GLITCH_KEYWORDS: readonly string[] = [
  'wine',
  'crimson',
  'honey',
  'flesh',
  'mind',
  'human',
  'circe',
  'wild',
  'lion',
  'cage',
  'magic',
  'fever',
  'eyes',
  'savage',
  'command',
  'lie',
] as const;

/**
 * Narrative chapters synchronized across the full 2:12 song.
 * Each chapter flows into the next with a tailored ASCII transition.
 */
export const SCENE_CUES: readonly SceneCue[] = [
  {
    id: 'intro-wine',
    order: 1,
    label: 'I. The Goblet',
    shortLabel: 'I. Goblet',
    subtitle: 'Honey dripping crimson wine',
    storyBeat: 'I · She pours crimson honey into the dark; the feast begins.',
    startTime: 0,
    endTime: 15.0,
    transition: 'wine-curtain',
    transitionDuration: 1.15,
  },
  {
    id: 'senses-dull',
    order: 2,
    label: 'II. The Dulling',
    shortLabel: 'II. Senses',
    subtitle: 'Inhibitions dissolving into fog',
    storyBeat: 'II · The chalice takes hold; reason blurs into hypnotic rings.',
    startTime: 15.0,
    endTime: 22.8,
    transition: 'wine-curtain',
    transitionDuration: 1.2,
  },
  {
    id: 'flesh-morph',
    order: 3,
    label: 'III. Unmaking',
    shortLabel: 'III. Flesh',
    subtitle: 'Nothing human left',
    storyBeat: 'III · Bone bends and horns rise as the human face fractures.',
    startTime: 22.8,
    endTime: 38.0,
    transition: 'dissolve',
    transitionDuration: 1.25,
  },
  {
    id: 'celestial-chorus',
    order: 4,
    label: 'IV. Moon & Sun',
    shortLabel: 'IV. Eclipse',
    subtitle: 'Falling into her arms',
    storyBeat: 'IV · World, moon, and sun lock into a crimson eclipse around her.',
    startTime: 38.0,
    endTime: 53.2,
    transition: 'iris-wipe',
    transitionDuration: 1.0,
  },
  {
    id: 'wild-lion',
    order: 5,
    label: 'V. The Uncaged',
    shortLabel: 'V. Lion',
    subtitle: 'A lion you will not cage',
    storyBeat: 'V · The beast within roars until the iron cage bends and snaps.',
    startTime: 53.2,
    endTime: 68.4,
    transition: 'shatter-bars',
    transitionDuration: 0.95,
  },
  {
    id: 'fever-eye',
    order: 6,
    label: 'VI. Fever Eyes',
    shortLabel: 'VI. 3D Eye',
    subtitle: 'Pure surface, fever beneath',
    storyBeat: 'VI · Behind an innocent gaze, her crimson iris locks onto you.',
    startTime: 68.4,
    endTime: 83.5,
    transition: 'iris-wipe',
    transitionDuration: 1.0,
  },
  {
    id: 'celestial-chorus',
    order: 4,
    label: 'IV. Moon & Sun',
    shortLabel: 'IV. Eclipse',
    subtitle: 'Drawn back into the eclipse',
    storyBeat: 'IV · Caught once more between the burning sun and silver moon.',
    startTime: 83.5,
    endTime: 99.2,
    transition: 'glitch',
    transitionDuration: 0.9,
  },
  {
    id: 'savage-beasts',
    order: 7,
    label: 'VII. On All Fours',
    shortLabel: 'VII. Beasts',
    subtitle: 'A savage of every man',
    storyBeat: 'VII · Upright shadows drop to all fours beneath her command.',
    startTime: 99.2,
    endTime: 107.0,
    transition: 'wine-curtain',
    transitionDuration: 0.9,
  },
  {
    id: 'ash-finale',
    order: 8,
    label: 'VIII. Ashes',
    shortLabel: 'VIII. Ashes',
    subtitle: 'Was it all a lie?',
    storyBeat: 'VIII · The spell unravels to rising ash as the eye closes on the lie.',
    startTime: 107.0,
    endTime: 132.5,
    transition: 'dissolve',
    transitionDuration: 1.45,
  },
] as const;

/**
 * Unique list of the 8 distinct story chapters for top-bar navigation.
 */
export const UNIQUE_SCENES: readonly SceneCue[] = [
  SCENE_CUES[0],
  SCENE_CUES[1],
  SCENE_CUES[2],
  SCENE_CUES[3],
  SCENE_CUES[4],
  SCENE_CUES[5],
  SCENE_CUES[7],
  SCENE_CUES[8],
] as const;

/**
 * Synchronized line-by-line lyrics for "Circe" by Zak Azoury.
 */
export const LYRICS_TIMELINE: readonly LyricLine[] = [
  { id: 0, time: 8.0, text: 'The night is young,' },
  { id: 1, time: 10.3, text: 'honey dripping crimson wine', accentWords: ['honey', 'crimson', 'wine'] },
  { id: 2, time: 15.3, text: 'Your senses dull,' },
  { id: 3, time: 17.7, text: 'inhibitions have declined' },
  { id: 4, time: 23.0, text: 'If you indulge' },
  { id: 5, time: 25.2, text: 'in the pleasures of the flesh', accentWords: ['flesh'] },
  { id: 6, time: 30.6, text: "You'll lose your mind,", accentWords: ['mind'] },
  { id: 7, time: 32.9, text: "there'll be nothing human left", accentWords: ['human'] },
  { id: 8, time: 38.2, text: 'We had the world, the moon and the sun' },
  { id: 9, time: 42.2, text: 'I fell in your arms when I should have run' },
  { id: 10, time: 45.9, text: 'Oh my darling Circe,', accentWords: ['Circe'] },
  { id: 11, time: 49.8, text: 'what have you done?' },
  { id: 12, time: 53.5, text: 'You make me wild,', accentWords: ['wild'] },
  { id: 13, time: 55.8, text: "I'm a lion you won't cage", accentWords: ['lion', 'cage'] },
  { id: 14, time: 61.0, text: "I can't control" },
  { id: 15, time: 63.4, text: 'what your magic does to me', accentWords: ['magic'] },
  { id: 16, time: 68.7, text: 'You look so pure,' },
  { id: 17, time: 71.0, text: "but there's fever in those eyes", accentWords: ['fever', 'eyes'] },
  { id: 18, time: 76.2, text: 'To win your heart,' },
  { id: 19, time: 78.6, text: 'better men than I have tried' },
  { id: 20, time: 83.8, text: 'We had the world, the moon and the sun' },
  { id: 21, time: 87.8, text: 'I fell in your arms when I should have run' },
  { id: 22, time: 91.5, text: 'Oh my darling Circe,', accentWords: ['Circe'] },
  { id: 23, time: 95.3, text: 'what have you done?' },
  { id: 24, time: 99.8, text: 'On all fours at your command', accentWords: ['command'] },
  { id: 25, time: 103.7, text: 'You make a savage of every man', accentWords: ['savage'] },
  { id: 26, time: 107.3, text: 'Was it all a lie, was it all pretend?', accentWords: ['lie'] },
  { id: 27, time: 111.0, text: 'Oh, it should have been us until the end' },
  { id: 28, time: 116.0, text: 'We had the world, the moon and the sun' },
  { id: 29, time: 119.9, text: 'I fell in your arms when I should have run' },
  { id: 30, time: 123.6, text: 'Oh my darling Circe,', accentWords: ['Circe'] },
  { id: 31, time: 127.4, text: 'what have you done?' },
] as const;

/**
 * Returns the active lyric index for a given playback time in seconds,
 * or -1 during the instrumental intro.
 */
export function getActiveLyricIndex(
  currentTime: number,
  lyrics: readonly LyricLine[] = LYRICS_TIMELINE,
): number {
  let active = -1;
  for (let i = 0; i < lyrics.length; i++) {
    if (currentTime >= lyrics[i].time) {
      active = i;
    } else {
      break;
    }
  }
  return active;
}

/**
 * Returns the active narrative SceneCue for a given playback time.
 */
export function getActiveSceneCue(
  currentTime: number,
  cues: readonly SceneCue[] = SCENE_CUES,
): SceneCue {
  for (let i = 0; i < cues.length; i++) {
    const cue = cues[i];
    if (currentTime >= cue.startTime && currentTime < cue.endTime) {
      return cue;
    }
  }
  return cues[cues.length - 1];
}

/**
 * Checks whether a word matches any kinetic accent keyword.
 */
export function isAccentWord(word: string, extraWords?: readonly string[]): boolean {
  const clean = word.toLowerCase().replace(/[^a-z]/gi, '');
  if (!clean) {
    return false;
  }
  if (extraWords && extraWords.some((w) => w.toLowerCase() === clean)) {
    return true;
  }
  return GLITCH_KEYWORDS.includes(clean);
}

/**
 * Formats seconds as tabular mm:ss.
 */
export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return '0:00';
  }
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Formats recorded Calibrate Mode timestamps as ready-to-paste TypeScript for `src/data/timeline.ts`.
 */
export function formatCalibratedTimeline(
  lyrics: readonly LyricLine[],
  recordedTimes: readonly number[],
): string {
  const rows = lyrics.map((line, index) => {
    const t = index < recordedTimes.length ? recordedTimes[index] : line.time;
    const rounded = Math.round(t * 100) / 100;
    const escapedText = line.text.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    const accentPart =
      line.accentWords && line.accentWords.length > 0
        ? `, accentWords: [${line.accentWords.map((w) => `'${w}'`).join(', ')}]`
        : '';
    return `  { id: ${line.id}, time: ${rounded.toFixed(2)}, text: '${escapedText}'${accentPart} },`;
  });

  return `export const LYRICS_TIMELINE: readonly LyricLine[] = [\n${rows.join('\n')}\n] as const;`;
}
