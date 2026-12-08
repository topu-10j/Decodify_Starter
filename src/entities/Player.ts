import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import { TUNING } from '@/config/physics';
import { DASH_SPEED, DashManager } from '@/systems/DashManager';
import { gameSettings } from '@/systems/GameSettings';
import { input } from '@/systems/InputManager';
import { approach } from '@/utils/math';
import type { PlayerSpec } from '@/content/player';

export const PLAYER_ANIM = {
  idle: 'player-idle',
  run: 'player-run',
  jump: 'player-jump',
  fall: 'player-fall',
  hurt: 'player-hurt',
} as const;

/**
 * The reference character controller.
 *
 * The feel comes from four things working together:
 *   1. acceleration toward a target speed (not instant velocity)
 *   2. a variable-height jump (release early to cut the jump)
 *   3. coyote time (jump shortly after leaving a ledge)
 *   4. a jump buffer (press slightly before landing)
 *
 * All numbers live in src/config/physics.ts and are live-editable with `~`.
 *
 * Want your own hero? Subclass this in src/content/player.ts and override
 * `update()` — see docs/EXTENDING.md.
 */
export class Player extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  readonly spec: PlayerSpec;
  dead = false;

  private coyote = 0;
  private buffer = 0;
  private jumpCutDone = true;
  private invulnUntil = 0;
  private facing = 1;
  private readonly dash = new DashManager();
  private dashStateInitialized = false;
  private nextDashTrailAt = 0;
  private dashTrailImages = new Set<Phaser.GameObjects.Image>();
  private nextDustAt = 0;
  private wasGrounded = false;

  constructor(scene: Phaser.Scene, x: number, y: number, spec: PlayerSpec) {
    super(scene, x, y, spec.texture, spec.anims.idle[0] ?? 0);
    this.spec = spec;

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setDepth(DEPTH.player);
    this.body.setSize(spec.body.width, spec.body.height);
    this.body.setOffset(spec.body.offsetX, spec.body.offsetY);
    this.body.setCollideWorldBounds(false);
    this.play(PLAYER_ANIM.idle);
  }

  /** Facing direction: 1 = right, -1 = left. */
  get direction(): number {
    return this.facing;
  }

  get dashReady(): boolean {
    return this.dash.ready;
  }

  isInvulnerable(time: number): boolean {
    return time < this.invulnUntil;
  }

  override update(time: number, delta: number): void {
    if (this.dead) return;

    if (!this.dashStateInitialized) {
      this.dash.emitInitialState();
      this.dashStateInitialized = true;
    }

    const dt = Math.min(delta, 40) / 1000;
    const onGround = this.body.blocked.down;
    this.dash.update(time, onGround);
    const horizontalSpeed = Math.abs(this.body.velocity.x);
    const motionEffectsEnabled =
      gameSettings.current.particleEffects && !gameSettings.current.reducedMotion;

    // Lightweight anime-style motion accents; visual only, never alter the hitbox.
    if (motionEffectsEnabled && onGround && horizontalSpeed > 65 && time >= this.nextDustAt) {
      this.spawnFootDust();
      this.nextDustAt = time + 95;
    }
    if (motionEffectsEnabled && onGround && !this.wasGrounded && time > 100) {
      this.spawnLandingDust();
    }
    this.wasGrounded = onGround;

    // Terminal velocity is enforced here so the tuning panel can change it.
    this.body.setMaxVelocity(Math.max(TUNING.maxRun * 2.2, DASH_SPEED), TUNING.maxFall);

    // --- coyote time + jump buffer -------------------------------------
    this.coyote = onGround ? TUNING.coyoteMs : Math.max(0, this.coyote - delta);
    if (input.consumeJump()) this.buffer = TUNING.jumpBufferMs;
    else this.buffer = Math.max(0, this.buffer - delta);

    // --- horizontal movement -------------------------------------------
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (dir !== 0) {
      this.facing = dir;
      this.setFlipX(dir < 0);
    }

    if (input.consumeDash()) {
      const direction = dir || this.facing;
      if (this.dash.tryStart(time, onGround, direction)) {
        this.facing = direction;
        this.setFlipX(direction < 0);
        this.nextDashTrailAt = time;
      }
    }

    if (this.dash.isDashing(time)) {
      this.body.setVelocityX(this.dash.dashDirection * DASH_SPEED);
      if (
        gameSettings.current.particleEffects &&
        !gameSettings.current.reducedMotion &&
        time >= this.nextDashTrailAt
      ) {
        this.emitDashTrail(time);
      }
    } else {
      const target = dir * TUNING.maxRun;
      const accel = onGround ? (dir !== 0 ? TUNING.runAccel : TUNING.runDecel) : TUNING.airAccel;
      this.body.setVelocityX(approach(this.body.velocity.x, target, accel * dt));
    }

    // --- jump ------------------------------------------------------------
    // A grounded jump wins. If there is no coyote time left, the subclass gets
    // a chance to spend the press on an air jump instead.
    if (this.buffer > 0) {
      if (this.coyote > 0) {
        this.body.setVelocityY(-TUNING.jumpVelocity);
        this.buffer = 0;
        this.coyote = 0;
        this.jumpCutDone = false;
      } else if (this.tryAirJump()) {
        this.buffer = 0;
        this.jumpCutDone = false;
      }
    }

    // Release early => shorter hop. Only cut once per jump.
    if (!input.jumpHeld && !this.jumpCutDone && this.body.velocity.y < 0) {
      this.body.setVelocityY(this.body.velocity.y * TUNING.jumpCut);
      this.jumpCutDone = true;
    }

    // --- animation -------------------------------------------------------
    const vx = horizontalSpeed;
    if (!onGround) {
      this.play(this.body.velocity.y < 0 ? PLAYER_ANIM.jump : PLAYER_ANIM.fall, true);
    } else if (vx > 18) {
      this.play(PLAYER_ANIM.run, true);
    } else {
      this.play(PLAYER_ANIM.idle, true);
    }

    // --- invulnerability blink -------------------------------------------
    const showInvulnerabilityBlink =
      this.isInvulnerable(time) &&
      !gameSettings.current.flashReduction &&
      !gameSettings.current.reducedMotion;
    this.setAlpha(showInvulnerabilityBlink ? 0.45 + 0.25 * Math.sin(time / 55) : 1);
  }

  private spawnFootDust(): void {
    const x = this.x - this.facing * 8;
    const y = this.body.bottom - 2;
    const dust = this.scene.add.circle(x, y, 2.2, 0x67e8f9, 0.5).setDepth(DEPTH.effects);
    this.scene.tweens.add({
      targets: dust, x: x - this.facing * 10, y: y - 5, alpha: 0, scale: 1.8,
      duration: 260, onComplete: () => dust.destroy(),
    });
  }

  private spawnLandingDust(): void {
    for (const direction of [-1, 1]) {
      const dust = this.scene.add.circle(this.x + direction * 7, this.body.bottom - 2, 2.8, 0xa5f3fc, 0.62)
        .setDepth(DEPTH.effects);
      this.scene.tweens.add({
        targets: dust, x: dust.x + direction * 13, y: dust.y - 4, alpha: 0, scale: 1.5,
        duration: 300, onComplete: () => dust.destroy(),
      });
    }
  }

  /** A stomp bounce. Refills the jump so chaining feels good. */
  bounce(strength = TUNING.stompBounce): void {
    this.body.setVelocityY(-strength);
    this.jumpCutDone = true;
  }

  /**
   * Extension hook for extra air jumps.
   *
   * The default does nothing. Override it in a `Player` subclass, apply your
   * own upward velocity, and return `true` when you have handled the press.
   * See docs/CHALLENGES.md, challenge 8.
   */
  protected tryAirJump(): boolean {
    return false;
  }

  springBounce(): void {
    this.body.setVelocityY(-TUNING.springVelocity);
    this.jumpCutDone = false;
  }

  resetDash(): void {
    this.dash.reset();
    this.clearDashTrail();
  }

  /**
   * Take a hit. Returns false when still invulnerable (nothing happened).
   */
  hurt(fromX: number, time: number): boolean {
    if (this.dead || this.isInvulnerable(time)) return false;

    this.dash.cancelActive();
    this.clearDashTrail();
    this.invulnUntil = time + TUNING.invulnMs;
    const away = this.x < fromX ? -1 : 1;
    this.body.setVelocity(away * TUNING.knockbackX, -TUNING.knockbackY);
    this.play(PLAYER_ANIM.hurt, true);

    this.setTint(0xff8a8a);
    this.scene.time.delayedCall(150, () => this.clearTint());
    return true;
  }

  /** Death animation. The scene decides when to restart. */
  kill(): void {
    if (this.dead) return;
    this.dead = true;
    this.resetDash();
    this.body.checkCollision.none = true;
    this.body.setVelocity(0, -260);
    this.body.setAllowGravity(true);
    this.play(PLAYER_ANIM.hurt, true);
    this.setTint(0xff6b6b);
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      y: this.y - 48,
      duration: 550,
      delay: 120,
    });
  }

  private emitDashTrail(time: number): void {
    this.nextDashTrailAt = time + 28;
    const ghost = this.scene.add
      .image(this.x - this.dash.dashDirection * 10, this.y, TEX.particle)
      .setDepth(DEPTH.player - 1)
      .setTint(0x43e8ff)
      .setAlpha(0.7)
      .setScale(1.2);
    this.dashTrailImages.add(ghost);

    this.scene.tweens.add({
      targets: ghost,
      alpha: 0,
      scale: 0.15,
      duration: 140,
      onComplete: () => {
        this.dashTrailImages.delete(ghost);
        ghost.destroy();
      },
    });
  }

  private clearDashTrail(): void {
    for (const ghost of this.dashTrailImages) {
      this.scene.tweens.killTweensOf(ghost);
      ghost.destroy();
    }
    this.dashTrailImages.clear();
  }
}
