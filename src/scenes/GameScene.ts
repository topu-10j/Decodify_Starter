import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { TUNING } from '@/config/physics';
import { resolveTheme } from '@/config/theme';
import { createBackground } from '@/core/background';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { getLevelFacts } from '@/ai/levelFacts';
import type { PlayerSnapshot } from '@/ai/nexus';
import { createPlayer } from '@/content/player';
import type { Coin } from '@/entities/Coin';
import type { Enemy } from '@/entities/Enemy';
import type { MovingPlatform } from '@/entities/MovingPlatform';
import type { Npc } from '@/entities/Npc';
import type { PhasePlatform } from '@/entities/PhasePlatform';
import type { Player } from '@/entities/Player';
import type { Spring } from '@/entities/Spring';
import { getLevel, nextLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { HintCoordinator } from '@/systems/HintCoordinator';
import { liveHintsAllowed } from '@/systems/HintPolicy';
import { input } from '@/systems/InputManager';
import { LevelManager } from '@/systems/LevelManager';
import { PhaseManager } from '@/systems/PhaseManager';
import { runAnalytics, summarizeRun } from '@/systems/RunAnalytics';
import { save } from '@/systems/SaveManager';
import { gameSettings } from '@/systems/GameSettings';
import { audio } from '@/systems/AudioManager';
import { TuningPanel } from '@/ui/TuningPanel';
import { worldToTileIndex } from '@/utils/math';
import type { LevelDef, RunResult, RunStatsPayload } from '@/types';

export interface WorldGroups {
  coins: Phaser.Physics.Arcade.Group;
  enemies: Phaser.Physics.Arcade.Group;
  npcs: Phaser.Physics.Arcade.StaticGroup;
  springs: Phaser.Physics.Arcade.StaticGroup;
  hazards: Phaser.Physics.Arcade.StaticGroup;
  platforms: Phaser.Physics.Arcade.Group;
  phasePlatforms: Phaser.Physics.Arcade.Group;
}

interface GameSceneData {
  levelId?: string;
}

/**
 * The level scene: builds the world, owns the player, and resolves every
 * interaction (collect, stomp, hurt, bounce, finish).
 *
 * Deliberately flat — you can read it top to bottom. Systems live in
 * `src/systems` so this file stays about *rules*, not plumbing.
 */
export class GameScene extends Phaser.Scene {
  groups!: WorldGroups;
  level!: LevelManager;
  player!: Player;
  phaseManager!: PhaseManager;
  levelDef!: LevelDef;

  private finished = false;
  private dying = false;
  private gameOverPending = false;
  private gameOverEmitted = false;
  private resultStarted = false;
  private scenePaused = false;
  private previousVelocityY = 0;
  private tuning?: TuningPanel;
  private hazardsOverlap?: Phaser.Physics.Arcade.Collider;
  private readonly hintCoordinator = new HintCoordinator((result) => {
    bus.emit('ai:hint', result);
    bus.emit('toast', {
      text: `${result.source === 'live' ? 'AI' : 'OFFLINE'} HINT: ${result.text}`,
    });
  });
  /** Last-seen platform positions, so we can compute their per-frame motion. */
  private platformPrev = new Map<MovingPlatform, { x: number; y: number }>();

  constructor() {
    super(SCENES.GAME);
  }

  create(data: GameSceneData): void {
    const levelId = data.levelId ?? gameState.currentLevelId;
    const def = getLevel(levelId);
    if (!def) {
      this.scene.start(SCENES.LEVEL_SELECT);
      return;
    }

    this.levelDef = def;
    this.sound.mute = true;
    this.input.once('pointerdown', () => audio.unlock());
    this.input.keyboard?.once('keydown', () => audio.unlock());
    this.finished = false;
    this.dying = false;
    this.gameOverPending = false;
    this.gameOverEmitted = false;
    this.resultStarted = false;
    this.scenePaused = false;
    this.previousVelocityY = 0;
    this.platformPrev.clear();
    this.hintCoordinator.invalidate(true);
    gameState.startLevel(def.id);
    runAnalytics.resume(performance.now());
    input.setGameplayActionsEnabled(true);
    input.clearTransient();
    this.events.on(Phaser.Scenes.Events.PAUSE, this.onScenePause);
    this.events.on(Phaser.Scenes.Events.RESUME, this.onSceneResume);

    this.physics.world.gravity.y = TUNING.gravity;

    const theme = resolveTheme(def.theme);
    createBackground(this, theme, (def.map[0]?.length ?? 0) * GAME.TILE_SIZE);

    this.groups = {
      coins: this.physics.add.group({ allowGravity: false }),
      enemies: this.physics.add.group(),
      npcs: this.physics.add.staticGroup(),
      springs: this.physics.add.staticGroup(),
      hazards: this.physics.add.staticGroup(),
      platforms: this.physics.add.group({ allowGravity: false }),
      phasePlatforms: this.physics.add.group({ allowGravity: false }),
    };

    this.level = new LevelManager(this, def);
    this.level.build();
    for (const coin of this.groups.coins.getChildren() as Coin[]) {
      if (gameState.hasCollectedCoin(coin.runCoinId)) coin.collect();
    }

    const spawn = this.level.tileToWorld(def.playerStart.x, def.playerStart.y);
    this.player = createPlayer(this, spawn.x, spawn.y);
    this.phaseManager = new PhaseManager(
      this.player,
      this.groups.phasePlatforms.getChildren() as PhasePlatform[],
    );
    this.syncHintContext();

    this.setupCamera();
    this.setupCollisions();

    // HUD is a parallel scene so it never scrolls or fades with the camera.
    this.scene.launch(SCENES.HUD, { levelId: def.id });
    this.scene.bringToTop(SCENES.HUD);

    bus.emit('level:started', {
      levelId: def.id,
      name: def.name,
      hint: def.hint,
      lives: gameState.lives,
      coins: gameState.coins,
      score: gameState.score,
    });

    this.bindKeys();

    this.events.once('shutdown', () => {
      this.phaseManager.reset();
      this.player.resetDash();
      runAnalytics.pause(performance.now());
      this.hintCoordinator.invalidate(true);
      this.hazardsOverlap?.world?.removeCollider(this.hazardsOverlap);
      this.hazardsOverlap = undefined;
      this.input.keyboard?.off('keydown-H', this.onHintKey);
      this.events.off(Phaser.Scenes.Events.PAUSE, this.onScenePause);
      this.events.off(Phaser.Scenes.Events.RESUME, this.onSceneResume);
      input.setGameplayActionsEnabled(true);
      input.clearTransient();
      this.scene.stop(SCENES.HUD);
      this.tuning?.destroy();
      this.tuning = undefined;
    });
  }

  override update(time: number, delta: number): void {
    if (!this.level || !this.player) return;

    // Live-tunable gravity.
    this.physics.world.gravity.y = TUNING.gravity;

    if (this.finished || this.dying) return;

    if (input.consumePhase()) this.phaseManager.tryToggle(time);
    this.player.update(time, delta);
    if (this.previousVelocityY >= 0 && this.player.body.velocity.y < -80) audio.play('jump');
    this.previousVelocityY = this.player.body.velocity.y;
    this.carryRiders();
    this.syncHintContext();

    if (this.player.y > this.level.heightPx + 120) this.killPlayer();
  }

  /* ------------------------------------------------------------- setup */

  private setupCamera(): void {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.level.widthPx, Math.max(this.level.heightPx, GAME.HEIGHT));
    cam.startFollow(this.player, true, 0.14, 0.14);
    cam.setDeadzone(150, 90);
    cam.fadeIn(220, 0, 0, 0);
  }

  private setupCollisions(): void {
    this.physics.add.collider(this.player, this.level.solids);
    this.physics.add.collider(this.player, this.level.oneways);
    this.physics.add.collider(this.player, this.groups.platforms);
    this.physics.add.collider(this.player, this.groups.phasePlatforms);

    this.physics.add.collider(this.groups.enemies, this.level.solids);
    this.physics.add.collider(this.groups.enemies, this.level.oneways);
    this.physics.add.collider(this.groups.enemies, this.groups.platforms);
    this.physics.add.collider(this.groups.enemies, this.groups.phasePlatforms);
    this.physics.add.collider(this.groups.enemies, this.groups.enemies);

    this.physics.add.overlap(this.player, this.groups.coins, (_p, object) => {
      this.handleCoin(object as Coin);
    });

    this.physics.add.overlap(this.player, this.groups.enemies, (_p, object) => {
      this.handleEnemy(object as Enemy);
    });

    this.hazardsOverlap = this.physics.add.overlap(this.player, this.groups.hazards, () => {
      this.killPlayer();
    });

    this.physics.add.overlap(this.player, this.groups.springs, (_p, object) => {
      this.handleSpring(object as Spring);
    });

    this.physics.add.overlap(this.player, this.groups.npcs, (_p, object) => {
      (object as Npc).talk(this.time.now);
    });

    if (this.level.goal) {
      this.physics.add.overlap(this.player, this.level.goal, () => {
        this.completeLevel();
      });
    }
  }

  private bindKeys(): void {
    this.input.keyboard?.on('keydown-ESC', () => this.pauseGame());
    this.input.keyboard?.on('keydown-P', () => this.pauseGame());
    this.input.keyboard?.on('keydown-H', this.onHintKey);
    this.input.keyboard?.on('keydown-R', () => {
      if (!this.finished && !this.dying && gameState.lives > 0) {
        this.phaseManager.reset();
        this.player.resetDash();
        input.clearTransient();
        this.scene.restart({ levelId: this.levelDef.id });
      }
    });
    this.input.keyboard?.on('keydown-BACKTICK', () => {
      if (!this.tuning) this.tuning = new TuningPanel(this);
      this.tuning.toggle();
    });
  }

  /* ------------------------------------------------------- interaction */

  private handleCoin(coin: Coin): void {
    if (this.finished || this.dying) return;
    if (!coin.collect()) return;
    if (!gameState.collectCoin(coin.runCoinId)) return;
    gameState.addCoin();
    this.burst(coin.x, coin.y, 0xffd166, 6);
    audio.play('coin');
  }

  private handleEnemy(enemy: Enemy): void {
    if (this.finished || this.dying) return;
    if (!enemy.alive) return;

    const player = this.player;
    const stomping = player.body.velocity.y > 40 && player.body.bottom <= enemy.body.top + 18;

    if (stomping) {
      enemy.kill();
      player.bounce();
      gameState.awardEnemyReward(enemy.rewardId, enemy.points);
      this.burst(enemy.x, enemy.y, 0x9a6cff, 8);
      audio.play('stomp');
      if (gameSettings.current.screenShake) this.cameras.main.shake(70, 0.0035);
      return;
    }

    if (!player.hurt(enemy.x, this.time.now)) return;
    this.burst(player.x, player.y, 0xff6b6b, 5);
    audio.play('hurt');
    if (!this.recordLifeLoss()) this.gameOver();
  }

  private handleSpring(spring: Spring): void {
    if (this.finished || this.dying) return;
    const player = this.player;
    // Only launch when not already travelling upward: avoids re-triggering.
    if (player.body.velocity.y < -50 || !spring.canTrigger()) return;
    spring.trigger();
    player.springBounce();
    this.burst(spring.x, spring.y - 8, 0xff8ba5, 6);
    audio.play('spring');
  }

  /* ------------------------------------------------------------- state */

  private killPlayer(): void {
    if (this.dying || this.finished) return;
    this.dying = true;
    this.hintCoordinator.invalidate();

    this.player.kill();
    this.phaseManager.reset();
    const alive = this.recordLifeLoss();
    runAnalytics.pause(performance.now());
    if (gameSettings.current.screenShake) this.cameras.main.shake(140, 0.009);

    if (!alive) this.scene.stop(SCENES.HUD);
    this.time.delayedCall(780, () => {
      if (alive) this.scene.restart({ levelId: this.levelDef.id });
      else this.gameOver();
    });
  }

  private gameOver(): void {
    if (this.finished || this.gameOverPending || this.resultStarted) return;
    this.gameOverPending = true;
    this.finished = true;
    this.dying = true;
    this.hintCoordinator.invalidate();
    runAnalytics.pause(performance.now());

    if (!this.player.dead) this.player.kill();
    this.player.resetDash();
    this.player.body.enable = false;
    this.phaseManager.reset();
    this.scene.stop(SCENES.HUD);

    if (!this.gameOverEmitted) {
      this.gameOverEmitted = true;
      bus.emit('game:over', {
        levelId: this.levelDef.id,
        coins: gameState.coins,
        score: gameState.score,
      });
    }

    this.time.delayedCall(120, () => this.finishRun('gameover'));
  }

  private completeLevel(): void {
    if (this.finished || this.dying || this.gameOverPending) return;
    this.finished = true;
    this.hintCoordinator.invalidate();
    runAnalytics.pause(performance.now());
    audio.play('victory');

    this.player.body.setVelocity(0, 0);
    this.player.body.enable = false;
    this.player.resetDash();
    this.phaseManager.reset();

    save.recordBest(this.levelDef.id, {
      coins: gameState.levelCoins,
      score: gameState.score,
    });

    const next = nextLevel(this.levelDef.id);
    if (next) save.unlock(next.id);

    bus.emit('level:complete', {
      levelId: this.levelDef.id,
      coins: gameState.levelCoins,
      score: gameState.score,
      lives: gameState.lives,
    });

    this.burst(this.player.x, this.player.y - 24, 0x7ef2d0, 18);
    if (!gameSettings.current.flashReduction && !gameSettings.current.reducedMotion) {
      this.cameras.main.flash(180, 255, 255, 255);
    }

    this.time.delayedCall(550, () => this.finishRun('complete'));
  }

  private finishRun(outcome: RunResult['outcome']): void {
    if (this.resultStarted) return;
    this.resultStarted = true;
    this.finished = true;
    this.hintCoordinator.invalidate();
    runAnalytics.pause(performance.now());

    const stats = this.buildRunStats(outcome);
    bus.emit('run:stats', stats);
    if (outcome === 'gameover') audio.play('gameover');

    const result: RunResult = {
      outcome,
      levelId: this.levelDef.id,
      coins: gameState.coins,
      score: gameState.score,
      lives: outcome === 'gameover' ? 0 : gameState.lives,
      stats,
    };

    this.player.resetDash();
    this.phaseManager.reset();
    this.scene.stop(SCENES.HUD);
    this.scene.start(SCENES.RESULT, result);
  }

  pauseGame(): void {
    if (this.finished || this.dying || this.scenePaused) return;
    this.scene.pause();
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelDef.id });
  }

  private onScenePause = (): void => {
    this.scenePaused = true;
    this.hintCoordinator.invalidate();
    input.setGameplayActionsEnabled(false);
    runAnalytics.pause(performance.now());
  };

  private onSceneResume = (): void => {
    this.scenePaused = false;
    input.setGameplayActionsEnabled(true);
    runAnalytics.resume(performance.now());
  };

  private onHintKey = (event: KeyboardEvent): void => {
    if (event.repeat || this.scenePaused || this.finished || this.dying) return;
    this.requestContextualHint();
  };

  private requestContextualHint(): void {
    const facts = getLevelFacts(this.levelDef.id);
    const tileSize = this.levelDef.tileSize ?? GAME.TILE_SIZE;
    const xTile = worldToTileIndex(this.player.x, tileSize);
    const yTile = worldToTileIndex(this.player.y, tileSize);
    const zone = facts.zones.find(
      (candidate) =>
        (candidate.xMin !== undefined || candidate.xMax !== undefined) &&
        (candidate.xMin === undefined || xTile >= candidate.xMin) &&
        (candidate.xMax === undefined || xTile <= candidate.xMax),
    );
    const stats = runAnalytics.snapshot(performance.now(), gameState.score, gameState.coins);
    const snapshot: PlayerSnapshot = {
      levelId: this.levelDef.id,
      phase: this.phaseManager.phase,
      lives: gameState.lives,
      coins: gameState.coins,
      score: gameState.score,
      deaths: stats.deaths,
      elapsedMs: stats.elapsedMs,
      dashReady: this.player.dashReady,
      xTile,
      yTile,
      ...(zone ? { zoneId: zone.zoneId } : {}),
    };

    this.hintCoordinator.request(
      snapshot,
      facts,
      this.liveHintGatewayEnabled(),
      (context) =>
        !this.scenePaused &&
        !this.finished &&
        !this.dying &&
        this.levelDef.id === context.levelId &&
        this.phaseManager.phase === context.phase &&
        this.currentZoneId() === context.zoneId,
    );
  }

  private liveHintGatewayEnabled(): boolean {
    return liveHintsAllowed({
      development: import.meta.env.DEV,
      secureGatewayEnabled: import.meta.env.VITE_AI_SECURE_GATEWAY === 'true',
      gatewayBaseUrl: import.meta.env.VITE_AI_BASE_URL,
    });
  }

  private currentZoneId(): string | undefined {
    const facts = getLevelFacts(this.levelDef.id);
    const xTile = worldToTileIndex(this.player.x, this.levelDef.tileSize ?? GAME.TILE_SIZE);
    return facts.zones.find(
      (candidate) =>
        (candidate.xMin !== undefined || candidate.xMax !== undefined) &&
        (candidate.xMin === undefined || xTile >= candidate.xMin) &&
        (candidate.xMax === undefined || xTile <= candidate.xMax),
    )?.zoneId;
  }

  private syncHintContext(): void {
    this.hintCoordinator.setContext({
      levelId: this.levelDef.id,
      phase: this.phaseManager.phase,
      zoneId: this.currentZoneId(),
    });
  }

  private recordLifeLoss(): boolean {
    const lives = gameState.loseLife();
    const deaths = runAnalytics.recordDeath();
    this.hintCoordinator.invalidate();
    const zoneId = this.currentZoneId();
    bus.emit('player:died', {
      levelId: this.levelDef.id,
      deaths,
      lives: gameState.lives,
      ...(zoneId ? { zoneId } : {}),
    });
    return lives;
  }

  private buildRunStats(outcome: RunResult['outcome']): RunStatsPayload {
    const summary = summarizeRun(
      runAnalytics.snapshot(performance.now(), gameState.score, gameState.coins),
    );
    return {
      levelId: this.levelDef.id,
      outcome,
      ...summary,
      lives: gameState.lives,
    };
  }

  /* -------------------------------------------------------- platform ride */

  /**
   * Carry whoever stands on a moving platform by its per-frame motion.
   *
   * We cannot use `platform.body.deltaX()` here: Arcade resets its delta after
   * the physics step, so by the time the scene's `update` runs it is always 0.
   * Instead we remember where each platform was last frame and move the rider
   * by the difference.
   */
  private carryRiders(): void {
    const body = this.player.body;
    const seen = new Set<MovingPlatform>();

    for (const child of this.groups.platforms.getChildren()) {
      const platform = child as MovingPlatform;
      const platformBody = platform.body;
      if (!platformBody || !platformBody.enable) continue;

      seen.add(platform);
      const prev = this.platformPrev.get(platform);
      const dx = prev ? platform.x - prev.x : 0;
      const dy = prev ? platform.y - prev.y : 0;
      this.platformPrev.set(platform, { x: platform.x, y: platform.y });
      if (dx === 0 && dy === 0) continue;

      if (!body.blocked.down) continue;
      if (Math.abs(body.bottom - platformBody.top) > 8) continue;
      if (body.right <= platformBody.left || body.left >= platformBody.right) continue;

      this.player.x += dx;
      this.player.y += dy;
    }

    for (const platform of this.platformPrev.keys()) {
      if (!seen.has(platform)) this.platformPrev.delete(platform);
    }
  }

  /* ------------------------------------------------------------ effects */

  private burst(x: number, y: number, tint: number, quantity: number): void {
    if (!gameSettings.current.particleEffects || gameSettings.current.reducedMotion) return;
    const emitter = this.add.particles(x, y, TEX.particle, {
      speed: { min: 60, max: 190 },
      angle: { min: 200, max: 340 },
      lifespan: 420,
      gravityY: 520,
      scale: { start: 0.9, end: 0 },
      alpha: { start: 1, end: 0 },
      tint,
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(quantity);
    this.time.delayedCall(700, () => emitter.destroy());
  }
}
