import {
  getOfflineHint,
  requestHint,
  resetHintState,
  type HintResult,
  type LevelFacts,
  type PlayerSnapshot,
} from '@/ai/nexus';

type HintRequest = (snapshot: PlayerSnapshot, facts: LevelFacts) => Promise<HintResult>;
type HintPublisher = (result: HintResult) => void;
type HintContext = Pick<PlayerSnapshot, 'levelId' | 'zoneId' | 'phase'>;
type HintContextCheck = (context: HintContext) => boolean;

const OFFLINE_HINT_INTERVAL_MS = 1_000;

/** Publishes immediate offline help and filters late live replies by generation. */
export class HintCoordinator {
  private generation = 0;
  private pending = false;
  private lastOfflineAt = -Infinity;
  private contextKey?: string;

  constructor(
    private readonly publish: HintPublisher,
    private readonly fetchHint: HintRequest = requestHint,
  ) {}

  request(
    snapshot: PlayerSnapshot,
    facts: LevelFacts,
    allowLive: boolean,
    isContextCurrent: HintContextCheck = () => true,
  ): boolean {
    const context: HintContext = {
      levelId: snapshot.levelId,
      zoneId: snapshot.zoneId,
      phase: snapshot.phase,
    };
    this.setContext(context);
    if (this.pending) return false;

    const now = Date.now();
    if (now - this.lastOfflineAt < OFFLINE_HINT_INTERVAL_MS) return false;

    const offlineResult: HintResult = {
      text: getOfflineHint(snapshot, facts),
      source: 'offline',
    };
    this.lastOfflineAt = now;
    this.publish(offlineResult);

    if (!allowLive) return true;

    const generation = this.generation;
    this.pending = true;
    void this.fetchHint(snapshot, facts)
      .then(
        (result) => {
          if (
            generation === this.generation &&
            result.source === 'live' &&
            isContextCurrent(context)
          ) {
            this.publish(result);
          }
        },
        (error: unknown) => {
          if (generation === this.generation) {
            console.error('[NEXUS] Hint request failed unexpectedly', error);
          }
        },
      )
      .finally(() => {
        if (generation === this.generation) this.pending = false;
      });

    return true;
  }

  setContext(context: HintContext): void {
    const key = JSON.stringify([context.levelId, context.zoneId ?? null, context.phase]);
    if (this.contextKey !== undefined && this.contextKey !== key) this.invalidate();
    this.contextKey = key;
  }

  invalidate(resetModule = false): void {
    this.generation += 1;
    this.pending = false;
    if (resetModule) {
      resetHintState();
      this.lastOfflineAt = -Infinity;
      this.contextKey = undefined;
    }
  }
}
