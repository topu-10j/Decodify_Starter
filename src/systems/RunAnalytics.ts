const RANK_S_THRESHOLD = 1_500;
const RANK_A_THRESHOLD = 1_000;
const RANK_B_THRESHOLD = 500;
const COIN_RANK_BONUS = 10;
const DEATH_RANK_PENALTY = 150;
const TIME_RANK_PENALTY_PER_SECOND = 0.5;
const MAX_SAFE_STAT = Number.MAX_SAFE_INTEGER;

export type RunRank = 'S' | 'A' | 'B' | 'C';

export interface RunStats {
  deaths: number;
  elapsedMs: number;
  score: number;
  coins: number;
}

export interface RunSummary extends RunStats {
  formattedElapsed: string;
  rank: RunRank;
}

export class RunAnalyticsTracker {
  private deathCount = 0;
  private accumulatedMs = 0;
  private activeSince: number | null = null;

  get deaths(): number {
    return this.deathCount;
  }

  reset(): void {
    this.deathCount = 0;
    this.accumulatedMs = 0;
    this.activeSince = null;
  }

  resume(nowMs: number): void {
    if (this.activeSince === null) this.activeSince = nowMs;
  }

  pause(nowMs: number): void {
    if (this.activeSince === null) return;
    this.accumulatedMs += Math.max(0, nowMs - this.activeSince);
    this.activeSince = null;
  }

  recordDeath(): number {
    this.deathCount += 1;
    return this.deathCount;
  }

  snapshot(nowMs: number, score: number, coins: number): RunStats {
    return {
      deaths: this.deathCount,
      elapsedMs: this.elapsedMs(nowMs),
      score,
      coins,
    };
  }

  elapsedMs(nowMs: number): number {
    const activeMs = this.activeSince === null ? 0 : Math.max(0, nowMs - this.activeSince);
    return safeStat(this.accumulatedMs + activeMs);
  }
}

function safeStat(value: number): number {
  return Number.isFinite(value) ? Math.min(MAX_SAFE_STAT, Math.max(0, value)) : 0;
}

export function computeRank(stats: RunStats): RunRank {
  const rankScore =
    safeStat(stats.score) +
    safeStat(stats.coins) * COIN_RANK_BONUS -
    safeStat(stats.deaths) * DEATH_RANK_PENALTY -
    (safeStat(stats.elapsedMs) / 1_000) * TIME_RANK_PENALTY_PER_SECOND;

  if (rankScore >= RANK_S_THRESHOLD) return 'S';
  if (rankScore >= RANK_A_THRESHOLD) return 'A';
  if (rankScore >= RANK_B_THRESHOLD) return 'B';
  return 'C';
}

export function formatElapsed(ms: number): string {
  const safeMs = Math.floor(safeStat(ms));
  const tenths = Math.floor(safeMs / 100);
  const minutes = Math.floor(tenths / 600);
  const seconds = Math.floor(tenths / 10) % 60;
  const tenth = tenths % 10;

  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${tenth}`;
}

export function summarizeRun(stats: RunStats): RunSummary {
  return {
    ...stats,
    formattedElapsed: formatElapsed(stats.elapsedMs),
    rank: computeRank(stats),
  };
}

export const runAnalytics = new RunAnalyticsTracker();
