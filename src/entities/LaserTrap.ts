import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import type { GameScene } from '@/scenes/GameScene';
import {
  laserStateAt,
  validateLaserConfig,
  type LaserConfig,
  type LaserState,
} from '@/utils/laserCycle';

export const LASER_WIDTH = 16;
export const LASER_HEIGHT = 64;

const LASER_TEXTURE = 'laser-trap-core';

function ensureLaserTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(LASER_TEXTURE)) return;

  const graphics = scene.make.graphics();
  graphics.fillStyle(0xffffff);
  graphics.fillRect(0, 0, LASER_WIDTH, LASER_HEIGHT);
  graphics.generateTexture(LASER_TEXTURE, LASER_WIDTH, LASER_HEIGHT);
  graphics.destroy();
}

/** A timed beam hazard with an exact-size Arcade overlap body. */
export class LaserTrap extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  override state: LaserState = 'inactive';

  private readonly ownerScene: GameScene;
  private readonly config: LaserConfig;
  private readonly glow: Phaser.GameObjects.Graphics;
  private elapsedMs = 0;

  private readonly onUpdate = (_time: number, delta: number): void => {
    this.elapsedMs += Math.max(0, delta);
    const state = laserStateAt(this.elapsedMs, this.config);
    if (state !== this.state) this.applyState(state);

    if (state === 'warning') {
      const pulse = (Math.sin(this.elapsedMs / 48) + 1) / 2;
      this.setAlpha(0.4 + pulse * 0.55);
      this.glow.setAlpha(0.25 + pulse * 0.55);
    } else {
      this.setAlpha(state === 'active' ? 1 : 0.2);
      this.glow.setAlpha(state === 'active' ? 0.85 : 0.12);
    }
  };

  private readonly onSceneShutdown = (): void => this.destroy();
  private readonly onDestroy = (): void => {
    this.ownerScene.events.off(Phaser.Scenes.Events.UPDATE, this.onUpdate);
    this.ownerScene.events.off(Phaser.Scenes.Events.SHUTDOWN, this.onSceneShutdown);
    this.ownerScene.groups.hazards.remove(this, false, false);
    this.glow.destroy();
  };

  constructor(scene: GameScene, x: number, y: number, config: LaserConfig) {
    const validation = validateLaserConfig(config.periodMs, config.activeMs);
    if (!validation.valid) throw new TypeError(validation.message);

    ensureLaserTexture(scene);
    super(scene, x, y, LASER_TEXTURE);
    this.ownerScene = scene;
    this.config = validation.config;

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.hazards + 1);
    this.body.setSize(LASER_WIDTH, LASER_HEIGHT);
    this.body.setOffset(0, 0);
    this.body.enable = false;
    scene.groups.hazards.add(this);

    this.glow = scene.add.graphics().setPosition(x, y).setDepth(DEPTH.hazards);
    this.once(Phaser.GameObjects.Events.DESTROY, this.onDestroy);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.onSceneShutdown);
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.onUpdate);

    this.applyState('inactive');
  }

  private applyState(state: LaserState): void {
    this.state = state;
    this.body.enable = state === 'active';

    const tint = state === 'active' ? 0xff3038 : state === 'warning' ? 0xff8745 : 0x7d252b;
    this.setTint(tint);

    const glowColor = state === 'warning' ? 0xff8a36 : 0xff2028;
    this.glow.clear();
    this.glow.fillStyle(glowColor, 0.1);
    this.glow.fillRect(-14, -38, 28, 76);
    this.glow.fillStyle(glowColor, 0.18);
    this.glow.fillRect(-10, -35, 20, 70);
  }
}
