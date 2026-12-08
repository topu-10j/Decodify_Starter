import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';
import type { RealityPhase } from '@/types';

const PHASE_TINT: Record<RealityPhase, number> = {
  normal: 0x37dce8,
  corrupted: 0x9a6cff,
};

const INACTIVE_ALPHA = 0.32;

/**
 * A platform that is solid only in its assigned reality phase.
 */
export class PhasePlatform extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;

  constructor(
    scene: GameScene,
    x: number,
    y: number,
    readonly phase: RealityPhase,
    widthTiles: number,
  ) {
    super(scene, x, y, TEX.platform);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.platforms);
    this.setTint(PHASE_TINT[phase]);
    this.setDisplaySize(widthTiles * scene.level.tileSize, 24);

    scene.groups.phasePlatforms.add(this);

    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(96, 14);
    this.body.setOffset(0, 5);
    this.body.updateBounds();
    this.setSolid(phase === 'normal');
  }

  setSolid(solid: boolean): void {
    this.body.enable = solid;
    this.body.checkCollision.none = !solid;
    this.setAlpha(solid ? 1 : INACTIVE_ALPHA);
  }
}
