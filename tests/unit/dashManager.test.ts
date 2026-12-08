import { afterEach, describe, expect, it, vi } from 'vitest';
import { bus } from '@/core/EventBus';
import { DASH_COOLDOWN_MS, DASH_DURATION_MS, DASH_SPEED, DashManager } from '@/systems/DashManager';

describe('DashManager', () => {
  afterEach(() => bus.clear());

  it('uses the configured speed and duration and emits cooldown readiness', () => {
    const manager = new DashManager();
    const changed = vi.fn();
    const toast = vi.fn();
    bus.on('dash:changed', changed);
    bus.on('toast', toast);

    manager.emitInitialState();
    expect(changed).toHaveBeenLastCalledWith({ ready: true, cooldownMs: 0 });
    expect(DASH_SPEED).toBe(600);
    expect(DASH_DURATION_MS).toBe(150);
    expect(DASH_COOLDOWN_MS).toBe(900);

    expect(manager.tryStart(100, true, -1)).toBe(true);
    expect(manager.dashDirection).toBe(-1);
    expect(manager.isDashing(249)).toBe(true);
    expect(manager.isDashing(250)).toBe(false);
    expect(changed).toHaveBeenLastCalledWith({ ready: false, cooldownMs: 900 });
    expect(toast).toHaveBeenLastCalledWith({ text: 'DASH RECHARGING' });

    expect(manager.tryStart(999, true, 1)).toBe(false);
    manager.update(1000, true);
    expect(manager.ready).toBe(true);
    expect(changed).toHaveBeenLastCalledWith({ ready: true, cooldownMs: 0 });
    expect(toast).toHaveBeenLastCalledWith({ text: 'DASH READY' });
  });

  it('allows only one aerial dash until grounded and resets safely', () => {
    const manager = new DashManager();
    expect(manager.tryStart(0, false, 1)).toBe(true);
    manager.update(900, false);

    expect(manager.ready).toBe(false);
    expect(manager.tryStart(901, false, -1)).toBe(false);
    expect(manager.tryStart(902, true, -1)).toBe(true);
    expect(manager.dashDirection).toBe(-1);

    manager.reset();
    expect(manager.ready).toBe(true);
    expect(manager.isDashing(903)).toBe(false);
  });
});
