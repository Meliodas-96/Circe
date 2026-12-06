/**
 * SceneManager: coordina el ciclo de vida de las 8 escenas ASCII y gestiona
 * las transiciones sin cortes bruscos usando buffers reutilizables.
 */

import { SceneId } from '../data/timeline';
import {
  AsciiGrid,
  TransitionStyle,
  blendAsciiGrids,
  createAsciiGrid,
  resizeAsciiGrid,
} from '../lib/asciiGrid';
import { clamp, lerp } from '../lib/noise';
import { AsciiScene, SceneEffectHints, SceneFrameContext } from './types';
import { IntroWineScene } from './IntroWineScene';
import { SensesDullScene } from './SensesDullScene';
import { FleshMorphScene } from './FleshMorphScene';
import { CelestialChorusScene } from './CelestialChorusScene';
import { WildLionScene } from './WildLionScene';
import { FeverEyeScene } from './FeverEyeScene';
import { SavageBeastsScene } from './SavageBeastsScene';
import { AshFinaleScene } from './AshFinaleScene';

export class SceneManager {
  private readonly scenes: Record<SceneId, AsciiScene>;
  private currentId: SceneId = 'intro-wine';
  private previousId: SceneId | null = null;
  private transitionProgress = 1;
  private transitionDuration = 1.0;
  private transitionStyle: TransitionStyle = 'dissolve';

  private currentGrid: AsciiGrid;
  private previousGrid: AsciiGrid;
  private outputGrid: AsciiGrid;

  constructor(cols: number, rows: number) {
    this.scenes = {
      'intro-wine': new IntroWineScene(),
      'senses-dull': new SensesDullScene(),
      'flesh-morph': new FleshMorphScene(),
      'celestial-chorus': new CelestialChorusScene(),
      'wild-lion': new WildLionScene(),
      'fever-eye': new FeverEyeScene(),
      'savage-beasts': new SavageBeastsScene(),
      'ash-finale': new AshFinaleScene(),
    };

    this.currentGrid = createAsciiGrid(cols, rows);
    this.previousGrid = createAsciiGrid(cols, rows);
    this.outputGrid = createAsciiGrid(cols, rows);

    this.initAll(cols, rows);
  }

  public initAll(cols: number, rows: number): void {
    const list = Object.values(this.scenes);
    for (let i = 0; i < list.length; i++) {
      list[i].init(cols, rows);
    }
  }

  public resize(cols: number, rows: number): void {
    resizeAsciiGrid(this.currentGrid, cols, rows);
    resizeAsciiGrid(this.previousGrid, cols, rows);
    resizeAsciiGrid(this.outputGrid, cols, rows);
    this.initAll(cols, rows);
  }

  public getCurrentSceneId(): SceneId {
    return this.currentId;
  }

  /**
   * Inicia una transición suave hacia otra escena ASCII sin cortes bruscos.
   */
  public setScene(
    nextId: SceneId,
    style: TransitionStyle = 'dissolve',
    duration: number = 1.0,
  ): void {
    if (nextId === this.currentId) {
      return;
    }
    this.previousId = this.currentId;
    this.currentId = nextId;
    this.transitionStyle = style;
    this.transitionDuration = Math.max(0.25, duration);
    this.transitionProgress = 0;
  }

  /**
   * Actualiza la escena activa (y la saliente durante la transición) y compone el buffer final.
   */
  public renderFrame(ctx: SceneFrameContext): {
    grid: AsciiGrid;
    effects: SceneEffectHints;
  } {
    const activeScene = this.scenes[this.currentId];
    activeScene.update(ctx);

    const activeHints: SceneEffectHints = activeScene.getEffectHints
      ? activeScene.getEffectHints(ctx)
      : { aberration: 0, glitchTear: 0, pulse: 0 };

    if (this.previousId !== null && this.transitionProgress < 1) {
      const prevScene = this.scenes[this.previousId];
      prevScene.update(ctx);

      this.transitionProgress = clamp(
        this.transitionProgress + ctx.dt / this.transitionDuration,
        0,
        1,
      );

      prevScene.render(this.previousGrid, ctx);
      activeScene.render(this.currentGrid, ctx);

      blendAsciiGrids(
        this.previousGrid,
        this.currentGrid,
        this.outputGrid,
        this.transitionProgress,
        this.transitionStyle,
        ctx.time,
        ctx.reducedMotion,
      );

      const prevHints: SceneEffectHints = prevScene.getEffectHints
        ? prevScene.getEffectHints(ctx)
        : { aberration: 0, glitchTear: 0, pulse: 0 };

      const burst = Math.sin(this.transitionProgress * Math.PI);
      const glitchBoost =
        this.transitionStyle === 'glitch' || this.transitionStyle === 'shatter-bars'
          ? burst * 0.62
          : this.transitionStyle === 'iris-wipe'
            ? burst * 0.42
            : burst * 0.24;

      if (this.transitionProgress >= 1) {
        this.previousId = null;
      }

      return {
        grid: this.outputGrid,
        effects: {
          aberration: clamp(
            lerp(prevHints.aberration, activeHints.aberration, this.transitionProgress) +
              glitchBoost,
            0,
            1,
          ),
          glitchTear: clamp(
            lerp(prevHints.glitchTear, activeHints.glitchTear, this.transitionProgress) +
              glitchBoost * 0.8,
            0,
            1,
          ),
          pulse: lerp(prevHints.pulse, activeHints.pulse, this.transitionProgress),
        },
      };
    }

    activeScene.render(this.currentGrid, ctx);
    return {
      grid: this.currentGrid,
      effects: activeHints,
    };
  }

  public dispose(): void {
    const list = Object.values(this.scenes);
    for (let i = 0; i < list.length; i++) {
      list[i].dispose();
    }
  }
}
