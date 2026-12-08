import { bus } from '@/core/EventBus';
import { runAnalytics } from '@/systems/RunAnalytics';

/**
 * Run state that must survive a scene restart: lives, coins, score.
 *
 * Kept as a module singleton on purpose — restarting the GameScene (death,
 * retry) should not wipe the run.
 */
class GameState {
  lives = 3;
  /** Coins collected across the whole run (shown in the HUD). */
  coins = 0;
  score = 0;
  /** Coins collected in the current level (saved as the level best). */
  levelCoins = 0;
  currentLevelId = '';
  private collectedCoinIds = new Set<string>();
  private rewardedEnemyIds = new Set<string>();

  startRun(levelId: string): void {
    this.lives = 3;
    this.coins = 0;
    this.score = 0;
    this.levelCoins = 0;
    this.collectedCoinIds.clear();
    this.rewardedEnemyIds.clear();
    runAnalytics.reset();
    this.startLevel(levelId);
  }

  /** Entering a new level keeps lives/score, resets per-level counters. */
  startLevel(levelId: string): void {
    if (this.currentLevelId !== levelId) this.levelCoins = 0;
    this.currentLevelId = levelId;
  }

  addCoin(): void {
    this.coins += 1;
    this.levelCoins += 1;
    this.addScore(10);
    bus.emit('coins:changed', { coins: this.coins });
  }

  hasCollectedCoin(id: string): boolean {
    return this.collectedCoinIds.has(id);
  }

  collectCoin(id: string): boolean {
    if (this.collectedCoinIds.has(id)) return false;
    this.collectedCoinIds.add(id);
    return true;
  }

  awardEnemyReward(id: string, points: number): boolean {
    if (this.rewardedEnemyIds.has(id)) return false;
    this.rewardedEnemyIds.add(id);
    this.addScore(points);
    return true;
  }

  addScore(points: number): void {
    this.score += points;
    bus.emit('score:changed', { score: this.score });
  }

  /** Returns true when the player still has lives left. */
  loseLife(): boolean {
    this.lives = Math.max(0, this.lives - 1);
    bus.emit('lives:changed', { lives: this.lives });
    return this.lives > 0;
  }

  reset(): void {
    this.lives = 3;
    this.coins = 0;
    this.score = 0;
    this.levelCoins = 0;
    this.currentLevelId = '';
    this.collectedCoinIds.clear();
    this.rewardedEnemyIds.clear();
    runAnalytics.reset();
  }
}

export const gameState = new GameState();
