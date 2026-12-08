import { describe, expect, it } from 'vitest';
import {
  computeRank,
  formatElapsed,
  RunAnalyticsTracker,
  runAnalytics,
  summarizeRun,
  type RunStats,
} from '@/systems/RunAnalytics';
import { gameState } from '@/systems/GameState';

const stats = (overrides: Partial<RunStats> = {}): RunStats => ({
  deaths: 0,
  elapsedMs: 0,
  score: 0,
  coins: 0,
  ...overrides,
});

describe('computeRank', () => {
  it('awards each rank at its threshold', () => {
    expect(computeRank(stats({ score: 1_500 }))).toBe('S');
    expect(computeRank(stats({ score: 1_000 }))).toBe('A');
    expect(computeRank(stats({ score: 500 }))).toBe('B');
    expect(computeRank(stats({ score: 499 }))).toBe('C');
  });

  it('uses inclusive boundaries for each rank threshold', () => {
    expect(computeRank(stats({ score: 1_499.99 }))).toBe('A');
    expect(computeRank(stats({ score: 999.99 }))).toBe('B');
    expect(computeRank(stats({ score: 499.99 }))).toBe('C');
  });

  it('applies coin bonuses and death and time penalties', () => {
    expect(computeRank(stats({ score: 990, coins: 1 }))).toBe('A');
    expect(computeRank(stats({ score: 1_500, deaths: 1 }))).toBe('A');
    expect(computeRank(stats({ score: 1_500, elapsedMs: 1_000_000 }))).toBe('A');
  });

  it('treats negative and non-finite values as zero', () => {
    expect(
      computeRank(
        stats({
          deaths: Number.POSITIVE_INFINITY,
          elapsedMs: Number.NaN,
          score: Number.NEGATIVE_INFINITY,
          coins: -10,
        }),
      ),
    ).toBe('C');
    expect(computeRank(stats({ score: 1_500, deaths: Number.NaN }))).toBe('S');
  });
});

describe('formatElapsed', () => {
  it('formats elapsed time as mm:ss.t', () => {
    expect(formatElapsed(0)).toBe('00:00.0');
    expect(formatElapsed(1_234)).toBe('00:01.2');
    expect(formatElapsed(59_999)).toBe('00:59.9');
    expect(formatElapsed(60_000)).toBe('01:00.0');
    expect(formatElapsed(3_661_200)).toBe('61:01.2');
  });

  it('formats negative and non-finite values safely as zero', () => {
    expect(formatElapsed(-1)).toBe('00:00.0');
    expect(formatElapsed(Number.NaN)).toBe('00:00.0');
    expect(formatElapsed(Number.POSITIVE_INFINITY)).toBe('00:00.0');
  });
});

describe('RunAnalyticsTracker', () => {
  it('counts life losses once and excludes paused time', () => {
    const tracker = new RunAnalyticsTracker();
    tracker.resume(1_000);
    expect(tracker.recordDeath()).toBe(1);
    expect(tracker.snapshot(1_500, 120, 4)).toEqual({
      deaths: 1,
      elapsedMs: 500,
      score: 120,
      coins: 4,
    });

    tracker.pause(1_500);
    expect(tracker.elapsedMs(3_000)).toBe(500);
    tracker.resume(3_000);
    expect(tracker.elapsedMs(3_250)).toBe(750);
  });

  it('resets run counters and creates final rank and elapsed fields', () => {
    const tracker = new RunAnalyticsTracker();
    tracker.resume(0);
    tracker.recordDeath();
    tracker.pause(1_000);
    tracker.reset();

    expect(tracker.deaths).toBe(0);
    expect(tracker.elapsedMs(10_000)).toBe(0);
    expect(summarizeRun({ deaths: 0, elapsedMs: 1_234, score: 1_000, coins: 0 })).toEqual({
      deaths: 0,
      elapsedMs: 1_234,
      score: 1_000,
      coins: 0,
      formattedElapsed: '00:01.2',
      rank: 'B',
    });
  });

  it('resets run analytics when GameState starts a new run', () => {
    runAnalytics.resume(100);
    runAnalytics.recordDeath();

    gameState.startRun('1-1');

    expect(runAnalytics.deaths).toBe(0);
    expect(runAnalytics.elapsedMs(500)).toBe(0);
  });
});
