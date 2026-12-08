import { bus } from '@/core/EventBus';
import type { RealityPhase } from '@/types';

export const PHASE_SWITCH_COOLDOWN_MS = 250;
const PHASE_BLOCKED_TOAST_INTERVAL_MS = 1_000;
const PHASE_BLOCKED_TOAST = 'REALITY SHIFT BLOCKED: OCCUPIED SPACE';

interface BodyBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface PhasePlatformTarget {
  phase: RealityPhase;
  body: BodyBounds;
  setSolid(solid: boolean): void;
}

interface PlayerBodyOwner {
  body: BodyBounds;
}

/** Owns the current reality and safely applies phase-platform collisions. */
export class PhaseManager {
  private lastSwitchAt = -Infinity;
  private lastBlockedToastAt = -Infinity;
  private currentPhase: RealityPhase = 'normal';

  constructor(
    private readonly player: PlayerBodyOwner,
    private readonly platforms: readonly PhasePlatformTarget[],
  ) {
    this.applyPhase();
  }

  get phase(): RealityPhase {
    return this.currentPhase;
  }

  tryToggle(now: number): boolean {
    if (now - this.lastSwitchAt < PHASE_SWITCH_COOLDOWN_MS) return false;

    const nextPhase: RealityPhase = this.currentPhase === 'normal' ? 'corrupted' : 'normal';
    if (this.wouldOverlapSolidSpace(nextPhase)) {
      if (now - this.lastBlockedToastAt >= PHASE_BLOCKED_TOAST_INTERVAL_MS) {
        this.lastBlockedToastAt = now;
        bus.emit('toast', { text: PHASE_BLOCKED_TOAST });
      }
      return false;
    }

    this.currentPhase = nextPhase;
    this.lastSwitchAt = now;
    this.applyPhase();
    bus.emit('phase:changed', { phase: this.currentPhase });
    bus.emit('toast', { text: `REALITY SHIFT: ${this.currentPhase.toUpperCase()}` });
    return true;
  }

  /** Restore the safe default during death, restart, or level transitions. */
  reset(): void {
    this.lastSwitchAt = -Infinity;
    this.lastBlockedToastAt = -Infinity;
    if (this.currentPhase === 'normal') {
      this.applyPhase();
      return;
    }

    this.currentPhase = 'normal';
    this.applyPhase();
    bus.emit('phase:changed', { phase: this.currentPhase });
  }

  private wouldOverlapSolidSpace(phase: RealityPhase): boolean {
    const player = this.player.body;
    const playerRight = player.x + player.width;
    const playerBottom = player.y + player.height;

    return this.platforms.some((platform) => {
      if (platform.phase !== phase) return false;

      const body = platform.body;
      return (
        playerRight > body.x &&
        player.x < body.x + body.width &&
        playerBottom > body.y &&
        player.y < body.y + body.height
      );
    });
  }

  private applyPhase(): void {
    for (const platform of this.platforms) {
      platform.setSolid(platform.phase === this.currentPhase);
    }
  }
}
