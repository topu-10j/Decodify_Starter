import { bus } from '@/core/EventBus';

export const DASH_SPEED = 600;
export const DASH_DURATION_MS = 150;
export const DASH_COOLDOWN_MS = 900;

export class DashManager {
  private dashEndsAt = -Infinity;
  private cooldownEndsAt = 0;
  private cooldownReady = true;
  private airborneDashUsed = false;
  private grounded = true;
  private lastNow = 0;
  private direction: -1 | 1 = 1;
  private hasPublishedState = false;

  get ready(): boolean {
    return this.cooldownReady && (this.grounded || !this.airborneDashUsed);
  }

  get cooldownMs(): number {
    return Math.max(0, this.cooldownEndsAt - this.lastNow);
  }

  get dashDirection(): -1 | 1 {
    return this.direction;
  }

  emitInitialState(): void {
    if (this.hasPublishedState) return;
    this.publishState(this.ready, this.cooldownMs);
  }

  update(now: number, onGround: boolean): void {
    const wasReady = this.ready;
    const wasCooldownReady = this.cooldownReady;

    this.lastNow = now;
    this.grounded = onGround;
    if (onGround) this.airborneDashUsed = false;
    if (!this.cooldownReady && now >= this.cooldownEndsAt) {
      this.cooldownReady = true;
    }

    if (!wasCooldownReady && this.cooldownReady) {
      this.publishState(this.ready, this.cooldownMs);
      if (this.ready) bus.emit('toast', { text: 'DASH READY' });
    } else if (wasReady !== this.ready) {
      this.publishState(this.ready, this.cooldownMs);
      if (this.ready) bus.emit('toast', { text: 'DASH READY' });
    }
  }

  tryStart(now: number, onGround: boolean, direction: number): boolean {
    this.update(now, onGround);
    if (!this.cooldownReady) {
      this.publishState(false, this.cooldownMs);
      bus.emit('toast', { text: 'DASH RECHARGING' });
      return false;
    }
    if (!onGround && this.airborneDashUsed) {
      this.publishState(false, 0);
      bus.emit('toast', { text: 'AIR DASH USED - LAND TO RESET' });
      return false;
    }

    this.direction = direction < 0 ? -1 : 1;
    this.dashEndsAt = now + DASH_DURATION_MS;
    this.cooldownEndsAt = now + DASH_COOLDOWN_MS;
    this.cooldownReady = false;
    this.grounded = onGround;
    this.lastNow = now;
    if (!onGround) this.airborneDashUsed = true;

    this.publishState(false, DASH_COOLDOWN_MS);
    bus.emit('toast', { text: 'DASH RECHARGING' });
    return true;
  }

  isDashing(now: number): boolean {
    return now < this.dashEndsAt;
  }

  cancelActive(): void {
    this.dashEndsAt = -Infinity;
  }

  reset(): void {
    const wasReady = this.ready;
    const wasDashing = this.dashEndsAt > this.lastNow;
    this.dashEndsAt = -Infinity;
    this.cooldownEndsAt = 0;
    this.cooldownReady = true;
    this.airborneDashUsed = false;
    this.grounded = true;
    this.lastNow = 0;
    this.direction = 1;

    if (!wasReady || wasDashing) this.publishState(true, 0);
  }

  private publishState(ready: boolean, cooldownMs: number): void {
    this.hasPublishedState = true;
    bus.emit('dash:changed', { ready, cooldownMs });
  }
}
