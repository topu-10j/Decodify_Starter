import { afterEach, describe, expect, it } from 'vitest';
import { gameState } from '@/systems/GameState';

afterEach(() => gameState.reset());

describe('GameState run coin collection', () => {
  it('prevents recollecting coins across level restarts and resets for a new run', () => {
    gameState.startRun('1-1');

    expect(gameState.collectCoin('1-1:coin:0')).toBe(true);
    gameState.addCoin();
    expect(gameState.collectCoin('1-1:coin:0')).toBe(false);
    expect(gameState.hasCollectedCoin('1-1:coin:0')).toBe(true);
    expect(gameState.levelCoins).toBe(1);
    expect(gameState.coins).toBe(1);
    expect(gameState.score).toBe(10);

    gameState.startLevel('1-1');
    expect(gameState.levelCoins).toBe(1);

    gameState.startLevel('1-2');
    expect(gameState.hasCollectedCoin('1-1:coin:0')).toBe(true);
    expect(gameState.collectCoin('1-2:coin:0')).toBe(true);
    expect(gameState.levelCoins).toBe(0);

    gameState.startRun('1-1');
    expect(gameState.hasCollectedCoin('1-1:coin:0')).toBe(false);
    expect(gameState.coins).toBe(0);
    expect(gameState.score).toBe(0);
    expect(gameState.collectCoin('1-1:coin:0')).toBe(true);
  });

  it('awards each stable enemy reward once across restarts and resets for a new run', () => {
    gameState.startRun('1-1');

    expect(gameState.awardEnemyReward('1-1:enemy:3', 100)).toBe(true);
    gameState.startLevel('1-1');
    expect(gameState.awardEnemyReward('1-1:enemy:3', 100)).toBe(false);
    expect(gameState.score).toBe(100);

    gameState.startLevel('1-2');
    expect(gameState.awardEnemyReward('1-2:enemy:3', 100)).toBe(true);
    expect(gameState.score).toBe(200);

    gameState.startRun('1-1');
    expect(gameState.awardEnemyReward('1-1:enemy:3', 100)).toBe(true);
    expect(gameState.score).toBe(100);
  });
});
