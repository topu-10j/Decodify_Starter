import { afterEach, describe, expect, it, vi } from 'vitest';
import { bus } from '@/core/EventBus';
import { PhaseManager } from '@/systems/PhaseManager';
import type { RealityPhase } from '@/types';

const phaseLevelFixture = [
  { type: 'platform.phase', x: 12, y: 9, phase: 'normal', widthTiles: 3 },
  { type: 'platform.phase', x: 17, y: 7, phase: 'corrupted', widthTiles: 3 },
] as const;

function platform(phase: RealityPhase, x: number, y: number) {
  return {
    phase,
    body: { x, y, width: 96, height: 14 },
    setSolid: vi.fn(),
  };
}

describe('PhaseManager', () => {
  afterEach(() => bus.clear());

  it('switches once per accepted shift, emits the phase, and enforces the cooldown', () => {
    const player = { body: { x: 0, y: 0, width: 20, height: 24 } };
    const normal = platform(phaseLevelFixture[0].phase, 384, 288);
    const corrupted = platform(phaseLevelFixture[1].phase, 544, 224);
    const manager = new PhaseManager(player, [normal, corrupted]);
    const changed = vi.fn();
    const toast = vi.fn();
    bus.on('phase:changed', changed);
    bus.on('toast', toast);

    expect(manager.tryToggle(100)).toBe(true);
    expect(manager.phase).toBe('corrupted');
    expect(normal.setSolid).toHaveBeenLastCalledWith(false);
    expect(corrupted.setSolid).toHaveBeenLastCalledWith(true);
    expect(changed).toHaveBeenCalledWith({ phase: 'corrupted' });
    expect(toast).toHaveBeenLastCalledWith({ text: 'REALITY SHIFT: CORRUPTED' });

    expect(manager.tryToggle(349)).toBe(false);
    expect(manager.tryToggle(350)).toBe(true);
    expect(manager.phase).toBe('normal');
    expect(changed).toHaveBeenLastCalledWith({ phase: 'normal' });
    expect(toast).toHaveBeenLastCalledWith({ text: 'REALITY SHIFT: NORMAL' });
    expect(toast).toHaveBeenCalledTimes(2);
  });

  it('blocks a shift into occupied space and resets phase safely', () => {
    const player = { body: { x: 40, y: 50, width: 20, height: 24 } };
    const normal = platform('normal', 200, 200);
    const corrupted = platform('corrupted', 50, 60);
    const manager = new PhaseManager(player, [normal, corrupted]);

    expect(manager.tryToggle(0)).toBe(false);
    expect(manager.phase).toBe('normal');
    expect(corrupted.setSolid).toHaveBeenLastCalledWith(false);

    player.body.x = 150;
    player.body.y = 150;
    expect(manager.tryToggle(0)).toBe(true);

    player.body.x = 205;
    player.body.y = 205;
    expect(manager.tryToggle(250)).toBe(false);
    manager.reset();

    expect(manager.phase).toBe('normal');
    expect(normal.setSolid).toHaveBeenLastCalledWith(true);
    expect(corrupted.setSolid).toHaveBeenLastCalledWith(false);
  });

  it('throttles feedback when occupied space blocks a shift', () => {
    const player = { body: { x: 40, y: 50, width: 20, height: 24 } };
    const corrupted = platform('corrupted', 50, 60);
    const manager = new PhaseManager(player, [corrupted]);
    const toast = vi.fn();
    bus.on('toast', toast);

    expect(manager.tryToggle(0)).toBe(false);
    expect(manager.tryToggle(999)).toBe(false);
    expect(toast).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenCalledWith({
      text: 'REALITY SHIFT BLOCKED: OCCUPIED SPACE',
    });

    expect(manager.tryToggle(1_000)).toBe(false);
    expect(toast).toHaveBeenCalledTimes(2);
  });
});
