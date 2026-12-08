import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetHintState, type HintResult, type LevelFacts, type PlayerSnapshot } from '@/ai/nexus';
import { HintCoordinator } from '@/systems/HintCoordinator';

const snapshot: PlayerSnapshot = {
  levelId: '1-1',
  phase: 'normal',
  lives: 3,
  coins: 0,
  score: 0,
  deaths: 0,
  elapsedMs: 1200,
  dashReady: true,
  xTile: 12.5,
  yTile: 8.5,
  zoneId: 'bridge',
};

const facts: LevelFacts = {
  levelId: '1-1',
  zones: [{ zoneId: 'bridge', hint: 'The bridge is ahead.' }],
  defaultHint: 'Look around before moving on.',
};

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

afterEach(() => {
  resetHintState();
  vi.restoreAllMocks();
});

describe('HintCoordinator', () => {
  it('publishes offline feedback immediately without requesting live AI when disabled', () => {
    const publish = vi.fn();
    const fetchHint = vi.fn();
    const coordinator = new HintCoordinator(publish, fetchHint);

    expect(coordinator.request(snapshot, facts, false)).toBe(true);
    expect(publish).toHaveBeenCalledWith({
      text: 'The bridge is ahead.',
      source: 'offline',
    });
    expect(fetchHint).not.toHaveBeenCalled();
  });

  it('throttles repeated offline hints and resets the throttle on a new level', () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(1_000);
    const publish = vi.fn();
    const fetchHint = vi.fn();
    const coordinator = new HintCoordinator(publish, fetchHint);

    expect(coordinator.request(snapshot, facts, false)).toBe(true);
    expect(coordinator.request(snapshot, facts, false)).toBe(false);
    expect(publish).toHaveBeenCalledTimes(1);

    now.mockReturnValue(1_999);
    expect(coordinator.request(snapshot, facts, false)).toBe(false);
    now.mockReturnValue(2_000);
    expect(coordinator.request(snapshot, facts, false)).toBe(true);
    expect(publish).toHaveBeenCalledTimes(2);
    expect(fetchHint).not.toHaveBeenCalled();

    coordinator.invalidate(true);
    expect(coordinator.request(snapshot, facts, false)).toBe(true);
    expect(publish).toHaveBeenCalledTimes(3);
  });

  it('prevents duplicate live requests while one is pending and publishes the live result', async () => {
    const pending = deferred<HintResult>();
    const publish = vi.fn();
    const fetchHint = vi.fn(() => pending.promise);
    const coordinator = new HintCoordinator(publish, fetchHint);

    coordinator.request(snapshot, facts, true);
    expect(publish).toHaveBeenCalledWith({ text: 'The bridge is ahead.', source: 'offline' });
    expect(coordinator.request(snapshot, facts, true)).toBe(false);
    expect(fetchHint).toHaveBeenCalledOnce();

    pending.resolve({ text: 'Watch the bridge.', source: 'live' });
    await Promise.resolve();
    await Promise.resolve();

    expect(publish).toHaveBeenLastCalledWith({ text: 'Watch the bridge.', source: 'live' });
  });

  it('discards a response invalidated by death, restart, or scene shutdown', async () => {
    const pending = deferred<HintResult>();
    const publish = vi.fn();
    const coordinator = new HintCoordinator(publish, () => pending.promise);

    coordinator.request(snapshot, facts, true);
    coordinator.invalidate();
    pending.resolve({ text: 'Stale advice.', source: 'live' });
    await Promise.resolve();
    await Promise.resolve();

    expect(publish).toHaveBeenCalledTimes(1);
    expect(publish).toHaveBeenCalledWith({ text: 'The bridge is ahead.', source: 'offline' });
  });

  it.each([
    { name: 'level', changes: { levelId: '1-2' } },
    { name: 'zone', changes: { zoneId: 'upper-path' } },
    { name: 'phase', changes: { phase: 'corrupted' as const } },
  ])('discards a pending live hint when the $name changes', async ({ changes }) => {
    const pending = deferred<HintResult>();
    const publish = vi.fn();
    const coordinator = new HintCoordinator(publish, () => pending.promise);

    coordinator.request(snapshot, facts, true);
    coordinator.setContext({ ...snapshot, ...changes });
    pending.resolve({ text: 'Stale advice.', source: 'live' });
    await Promise.resolve();
    await Promise.resolve();

    expect(publish).toHaveBeenCalledTimes(1);
    expect(publish).toHaveBeenCalledWith({ text: 'The bridge is ahead.', source: 'offline' });
  });

  it('invalidates live publication on pause without resetting offline feedback throttle', async () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(1_000);
    const pending = deferred<HintResult>();
    const publish = vi.fn();
    const coordinator = new HintCoordinator(publish, () => pending.promise);

    coordinator.request(snapshot, facts, true);
    coordinator.invalidate();
    now.mockReturnValue(1_500);

    expect(coordinator.request(snapshot, facts, false)).toBe(false);
    pending.resolve({ text: 'Paused advice.', source: 'live' });
    await Promise.resolve();
    await Promise.resolve();

    expect(publish).toHaveBeenCalledTimes(1);
    expect(publish).toHaveBeenCalledWith({ text: 'The bridge is ahead.', source: 'offline' });
  });
});
