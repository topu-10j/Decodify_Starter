import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { bus } from '@/core/EventBus';
import { getLevel, nextLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import { Button } from '@/ui/Button';
import { gameSettings } from '@/systems/GameSettings';
import type { RunResult } from '@/types';

interface RunStatsView {
  levelId: string;
  outcome: 'complete' | 'gameover';
  deaths: number;
  elapsedMs: number;
  formattedElapsed: string;
  score: number;
  coins: number;
  lives: number;
  rank: 'S' | 'A' | 'B' | 'C';
}

/** End-of-level / game-over screen. */
export class ResultScene extends Phaser.Scene {
  private result!: RunResult & { stats?: RunStatsView };

  constructor() {
    super(SCENES.RESULT);
  }

  create(data: RunResult & { stats?: RunStatsView }): void {
    this.result = data;
    const stats = data.stats;
    const levelId = stats?.levelId ?? data.levelId;
    const outcome = stats?.outcome ?? data.outcome;
    const complete = outcome === 'complete';
    const level = getLevel(levelId);
    const next = nextLevel(levelId);
    const best = save.bestFor(levelId);

    const backdrop = this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, complete ? 0x10251c : 0x26141a, 0.92)
      .setOrigin(0)
      .setDepth(DEPTH.background)
      .setAlpha(0);
    if (!gameSettings.current.reducedMotion) {
      this.tweens.add({ targets: backdrop, alpha: 0.94, duration: 420, ease: 'Sine.Out' });
    } else backdrop.setAlpha(0.94);

    const panel = this.add.rectangle(GAME.WIDTH / 2, 300, 610, 420, 0x071426, 0.76)
      .setStrokeStyle(2, complete ? 0x34d399 : 0xfb7185, 0.72)
      .setDepth(DEPTH.overlay - 1).setAlpha(0).setScale(0.94);
    if (!gameSettings.current.reducedMotion) {
      this.tweens.add({ targets: panel, alpha: 1, scale: 1, duration: 360, ease: 'Back.Out' });
    } else panel.setAlpha(1).setScale(1);

    const heading = this.add
      .text(GAME.WIDTH / 2, 118, complete ? 'LEVEL COMPLETE' : 'GAME OVER', {
        fontFamily: GAME.FONT,
        fontSize: '54px',
        fontStyle: 'bold',
        color: complete ? '#b7f0c8' : '#ffb4b4',
        stroke: '#0b1220',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay)
      .setScale(0.82);
    if (!gameSettings.current.reducedMotion) this.tweens.add({ targets: heading, scale: 1, duration: 420, ease: 'Back.Out' });
    else heading.setScale(1);

    this.add
      .text(GAME.WIDTH / 2, 172, level?.name ?? levelId, {
        fontFamily: GAME.FONT,
        fontSize: '20px',
        color: '#eaf3ff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    const elapsedSeconds = gameState.runStartedAt > 0
      ? Math.max(0, Math.floor((Date.now() - gameState.runStartedAt) / 1000))
      : 0;
    const legacyElapsed = `${String(Math.floor(elapsedSeconds / 60)).padStart(2, '0')}:${String(elapsedSeconds % 60).padStart(2, '0')}`;
    const lines = [
      `LEVEL ID          ${levelId}`,
      `OUTCOME           ${outcome.toUpperCase()}`,
      `RANK              ${stats?.rank ?? 'UNAVAILABLE'}`,
      `SCORE             ${stats?.score ?? data.score}`,
      `COINS             ${stats?.coins ?? data.coins}`,
      `DEATHS            ${stats?.deaths ?? gameState.deaths}`,
      `ELAPSED           ${stats?.formattedElapsed ?? legacyElapsed}`,
      `ELAPSED MS        ${stats?.elapsedMs ?? 'UNAVAILABLE'}`,
      `LIVES             ${stats?.lives ?? data.lives}`,
    ];

    this.add
      .text(GAME.WIDTH / 2, 184, lines.join('\n'), {
        fontFamily: GAME.MONO,
        fontSize: '14px',
        color: '#dbe7ff',
        align: 'left',
        lineSpacing: 5,
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.overlay);

    this.add.text(GAME.WIDTH / 2, 358, 'ROOTx TEAM  ·  DECODIFY', {
      fontFamily: GAME.MONO, fontSize: '11px', color: '#9fb4cc', letterSpacing: 1,
    }).setOrigin(0.5).setDepth(DEPTH.overlay);

    if (complete && best) {
      this.add
        .text(GAME.WIDTH / 2, 380, `BEST  ${best.coins} COINS  ·  ${best.score} PTS`, {
          fontFamily: GAME.MONO, fontSize: '11px', color: '#9fb4cc',
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
    }

    if (complete && next) {
      new Button(this, GAME.WIDTH / 2, 426, `Next: ${next.name}`, {
        primary: true,
        onClick: () => this.startNext(next.id),
      });
      new Button(this, GAME.WIDTH / 2 - 135, 480, 'Retry this level', { width: 220, onClick: () => this.retry() });
      new Button(this, GAME.WIDTH / 2 + 135, 480, 'Level select', { width: 220, onClick: () => this.toSelect() });
    } else {
      new Button(this, GAME.WIDTH / 2 - 135, 455, 'Retry this level', {
        width: 220, primary: !complete, onClick: () => this.retry(),
      });
      new Button(this, GAME.WIDTH / 2 + 135, 455, 'Level select', {
        width: 220, onClick: () => this.toSelect(),
      });
    }

    this.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT - 8,
        complete && next
          ? 'ENTER  next      R  retry      ESC  level select'
          : 'ENTER / ESC  level select      R  retry',
        { fontFamily: GAME.MONO, fontSize: '10px', color: '#c9d6e8' },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    const keyboard = this.input.keyboard;
    const onEnter = (): void => {
      if (complete && next) this.startNext(next.id);
      else this.toSelect();
    };
    const onEscape = (): void => this.toSelect();
    const onRetry = (): void => this.retry();
    keyboard?.on('keydown-ENTER', onEnter);
    keyboard?.on('keydown-ESC', onEscape);
    keyboard?.on('keydown-R', onRetry);
    this.events.once('shutdown', () => {
      keyboard?.off('keydown-ENTER', onEnter);
      keyboard?.off('keydown-ESC', onEscape);
      keyboard?.off('keydown-R', onRetry);
    });
  }

  private startNext(levelId: string): void {
    gameState.startLevel(levelId);
    this.scene.start(SCENES.GAME, { levelId });
  }

  private retry(): void {
    const levelId = this.result.stats?.levelId ?? this.result.levelId;
    gameState.startRun(levelId);
    this.scene.start(SCENES.GAME, { levelId });
  }

  private toSelect(): void {
    bus.emit('toast', { text: '' });
    gameState.reset();
    this.scene.start(SCENES.LEVEL_SELECT);
  }
}
