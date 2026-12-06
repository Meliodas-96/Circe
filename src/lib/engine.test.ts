import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LYRICS_TIMELINE,
  UNIQUE_SCENES,
  formatCalibratedTimeline,
  formatTime,
  getActiveLyricIndex,
  getActiveSceneCue,
  isAccentWord,
} from '../data/timeline';
import {
  ASCII_MAX_CODE,
  ASCII_MIN_CODE,
  PALETTE_HEX,
  PaletteColor,
  intensityToCharCode,
} from './ramps';
import {
  TransitionStyle,
  applyNarrationDissolve,
  blendAsciiGrids,
  createAsciiGrid,
  setAsciiCell,
} from './asciiGrid';
import {
  StoryPhase,
  computeStoryPhase,
  createInitialStoryState,
  dissolveTextToAscii,
  stepAutonomousStory,
  transitionStoryToTime,
} from './storyStateMachine';
import { SceneManager } from '../scenes/SceneManager';
import { SceneFrameContext } from '../scenes/types';
import { computeGridMetrics } from './glyphAtlas';
import { computeSceneViewport } from './viewport';

test('getActiveLyricIndex resolves intro, exact cue timestamps, and final line', () => {
  assert.equal(getActiveLyricIndex(0), -1);
  assert.equal(getActiveLyricIndex(7.99), -1);
  assert.equal(getActiveLyricIndex(8.0), 0);
  assert.equal(getActiveLyricIndex(71.5), 17);
  assert.equal(LYRICS_TIMELINE[17].text, "but there's fever in those eyes");
  assert.equal(getActiveLyricIndex(131.0), LYRICS_TIMELINE.length - 1);
});

test('getActiveSceneCue maps all 8 English story chapters cleanly across the 2:12 track', () => {
  assert.equal(getActiveSceneCue(2.0).id, 'intro-wine');
  assert.equal(getActiveSceneCue(18.0).id, 'senses-dull');
  assert.equal(getActiveSceneCue(28.0).id, 'flesh-morph');
  assert.equal(getActiveSceneCue(42.0).id, 'celestial-chorus');
  assert.equal(getActiveSceneCue(58.0).id, 'wild-lion');
  assert.equal(getActiveSceneCue(73.0).id, 'fever-eye');
  assert.equal(getActiveSceneCue(88.0).id, 'celestial-chorus');
  assert.equal(getActiveSceneCue(102.0).id, 'savage-beasts');
  assert.equal(getActiveSceneCue(115.0).id, 'ash-finale');
  for (const cue of UNIQUE_SCENES) {
    assert.ok(cue.storyBeat.length > 10);
  }
});

test('keyword detection, time formatting, and calibration export work accurately', () => {
  assert.equal(isAccentWord('Circe,'), true);
  assert.equal(isAccentWord('fever'), true);
  assert.equal(isAccentWord('ordinary'), false);
  assert.equal(formatTime(0), '0:00');
  assert.equal(formatTime(71.9), '1:11');
  assert.equal(formatTime(132), '2:12');

  const exported = formatCalibratedTimeline(LYRICS_TIMELINE.slice(0, 2), [8.15, 10.42]);
  assert.match(exported, /time: 8\.15/);
  assert.match(exported, /time: 10\.42/);
  assert.match(exported, /export const LYRICS_TIMELINE/);
});

test('blendAsciiGrids supports all 6 narrative transition shaders cleanly', () => {
  const from = createAsciiGrid(20, 10);
  const to = createAsciiGrid(20, 10);
  const out = createAsciiGrid(20, 10);

  for (let y = 0; y < 10; y++) {
    for (let x = 0; x < 20; x++) {
      setAsciiCell(from, x, y, 46, PaletteColor.BoneDim, 0.3);
      setAsciiCell(to, x, y, 64, PaletteColor.Scarlet, 0.9);
    }
  }

  const styles: readonly TransitionStyle[] = [
    'char-fade',
    'glitch',
    'dissolve',
    'wine-curtain',
    'iris-wipe',
    'shatter-bars',
  ];

  for (const style of styles) {
    blendAsciiGrids(from, to, out, 0, style, 1.0, false);
    assert.equal(out.chars[0], 46);

    blendAsciiGrids(from, to, out, 1, style, 1.0, false);
    assert.equal(out.chars[0], 64);

    blendAsciiGrids(from, to, out, 0.5, style, 2.0, false);
    for (let i = 0; i < out.chars.length; i++) {
      assert.ok(out.chars[i] >= ASCII_MIN_CODE && out.chars[i] <= ASCII_MAX_CODE);
      assert.ok(out.colors[i] < PALETTE_HEX.length);
    }
  }
});

test('SceneManager renders every one of the 8 chapters with visible ASCII glyphs and valid colors', () => {
  const manager = new SceneManager(64, 32);
  const frameCtx: SceneFrameContext = {
    time: 4.5,
    dt: 0.016,
    sceneProgress: 0.45,
    trackTime: 72.0,
    audio: { bass: 0.65, mid: 0.5, treble: 0.4, energy: 0.55, beat: 0.5 },
    pointer: {
      nx: 0.25,
      ny: -0.15,
      smoothX: 0.25,
      smoothY: -0.15,
      vx: 0.02,
      vy: -0.01,
      speed: 0.3,
      active: true,
      isDown: false,
      clickPulse: 0.3,
      clickX: 0.2,
      clickY: -0.1,
      shockRadius: 0.65,
    },
    reducedMotion: false,
  };

  for (const cue of UNIQUE_SCENES) {
    manager.setScene(cue.id, cue.transition, 0.4);
    let nonSpace = 0;
    for (let step = 0; step < 30; step++) {
      frameCtx.time += 0.02;
      const { grid } = manager.renderFrame(frameCtx);
      nonSpace = 0;
      for (let i = 0; i < grid.chars.length; i++) {
        assert.ok(grid.chars[i] >= ASCII_MIN_CODE && grid.chars[i] <= ASCII_MAX_CODE);
        assert.ok(grid.colors[i] < PALETTE_HEX.length);
        if (grid.chars[i] > ASCII_MIN_CODE) {
          nonSpace++;
        }
      }
    }
    assert.ok(nonSpace > 40, `Scene ${cue.id} should render visible ASCII cells (got ${nonSpace})`);
  }

  assert.equal(intensityToCharCode(0), ASCII_MIN_CODE);
  assert.ok(intensityToCharCode(1) > ASCII_MIN_CODE);
  manager.dispose();
});

test('storyStateMachine cycles through Entering, Narration, Climax, and Dissolving phases', () => {
  const entering = computeStoryPhase(0.05);
  assert.equal(entering.storyPhase, StoryPhase.Entering);
  assert.ok(entering.narrationDissolve > 0);

  const narration = computeStoryPhase(0.28);
  assert.equal(narration.storyPhase, StoryPhase.Narration);
  assert.ok(narration.narrationDissolve > 0.5);
  assert.ok(narration.narrationReveal > 0.5 && narration.narrationReveal < 1);

  const climax = computeStoryPhase(0.65);
  assert.equal(climax.storyPhase, StoryPhase.Climax);
  assert.equal(climax.narrationDissolve, 0);
  assert.equal(climax.narrationReveal, 1);

  const dissolving = computeStoryPhase(0.95);
  assert.equal(dissolving.storyPhase, StoryPhase.Dissolving);
  assert.ok(dissolving.narrationDissolve > 0.4);
});

test('stepAutonomousStory unfolds all 8 scenes coherently without user input', () => {
  let state = createInitialStoryState();
  const visited = new Set<string>([state.sceneId]);
  let sawNarrationPhase = state.storyPhase === StoryPhase.Narration;
  let sawDissolvingPhase = false;

  // Step forward in 0.5s increments across the full 132s arc
  for (let step = 0; step < 270; step++) {
    state = stepAutonomousStory(state, 0.5);
    visited.add(state.sceneId);
    if (state.storyPhase === StoryPhase.Narration) sawNarrationPhase = true;
    if (state.storyPhase === StoryPhase.Dissolving) sawDissolvingPhase = true;
  }

  assert.equal(visited.size, 8);
  assert.equal(sawNarrationPhase, true);
  assert.equal(sawDissolvingPhase, true);
  assert.equal(state.completed, true);

  const jumped = transitionStoryToTime(state, 72.0);
  assert.equal(jumped.sceneId, 'fever-eye');
  assert.equal(jumped.completed, false);
});

test('dissolveTextToAscii and applyNarrationDissolve produce safe bounded ASCII output', () => {
  const phrase = 'VI · Behind an innocent gaze, her crimson iris locks onto you.';
  assert.equal(dissolveTextToAscii(phrase, 1, 2.5), phrase);
  assert.equal(dissolveTextToAscii(phrase, 0, 2.5), '');
  const mid = dissolveTextToAscii(phrase, 0.5, 2.5);
  assert.equal(mid.length, phrase.length);
  assert.notEqual(mid, phrase);

  const grid = createAsciiGrid(24, 12);
  for (let y = 0; y < 12; y++) {
    for (let x = 0; x < 24; x++) {
      setAsciiCell(grid, x, y, 64, PaletteColor.XeroxWhite, 0.8);
    }
  }
  applyNarrationDissolve(grid, 0.8, 1.2, false);
  for (let i = 0; i < grid.chars.length; i++) {
    assert.ok(grid.chars[i] >= ASCII_MIN_CODE && grid.chars[i] <= ASCII_MAX_CODE);
    assert.ok(grid.colors[i] < PALETTE_HEX.length);
  }
});

test('computeSceneViewport preserves desktop scale and zooms out smoothly on portrait mobile grids', () => {
  // Desktop 118x42 grid: aspect ~1.57 -> zoom remains 1
  const desktop = computeSceneViewport(118, 42, 0.56, 1.14);
  assert.equal(desktop.zoom, 1);
  assert.equal(desktop.isPortrait, false);
  assert.ok(desktop.xScale > 1.4);
  assert.equal(desktop.yScale, 1);

  // Portrait phone 55x50 grid (390x620 stage): aspect ~0.616 -> zooms out so full 3D eye fits
  const portrait = computeSceneViewport(55, 50, 0.56, 1.14);
  assert.equal(portrait.isPortrait, true);
  assert.ok(portrait.zoom > 1.5);
  assert.ok(Math.abs(portrait.xScale - 1.14) < 0.01);
  assert.equal(portrait.yScale, portrait.zoom);
});

test('computeGridMetrics adapts font size and density cleanly for portrait, landscape mobile, and desktop', () => {
  const portrait = computeGridMetrics(390, 620);
  assert.equal(portrait.fontSize, 10);
  assert.ok(portrait.cols >= 48 && portrait.cols <= 64);
  assert.ok(portrait.rows >= 40 && portrait.rows <= 56);
  assert.ok(portrait.offsetX >= 0 && portrait.offsetY >= 0);

  const landscapePhone = computeGridMetrics(844, 240);
  assert.equal(landscapePhone.fontSize, 10);
  assert.ok(landscapePhone.rows >= 16 && landscapePhone.rows <= 32);

  const desktop = computeGridMetrics(1440, 740);
  assert.equal(desktop.fontSize, 15);
  assert.ok(desktop.cols >= 100 && desktop.cols <= 118);
});


