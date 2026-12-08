import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { getLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { TouchControls } from '@/ui/TouchControls';

/** Neon HUD overlay. It listens to the event bus and never touches game physics. */
export class HudScene extends Phaser.Scene {
  private coinsText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private livesText!: Phaser.GameObjects.Text;
  private healthSegments: Phaser.GameObjects.Rectangle[] = [];
  private toast!: Phaser.GameObjects.Text;
  private touch?: TouchControls;
  private unsubscribers: Array<() => void> = [];
  private levelId = '';
  private toastHideEvent?: Phaser.Time.TimerEvent;
  private toastSequence = 0;

  constructor() {
    super(SCENES.HUD);
  }

  create(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? gameState.currentLevelId;
    const level = getLevel(this.levelId);
    const depth = DEPTH.hud;

    const bar = this.add.rectangle(GAME.WIDTH / 2, 34, GAME.WIDTH - 28, 54, 0x061426, 0.92)
      .setStrokeStyle(1, 0x22d3ee, 0.75).setDepth(depth - 1).setScrollFactor(0);
    this.add.rectangle(GAME.WIDTH / 2, 61, GAME.WIDTH - 56, 1, 0x22d3ee, 0.35)
      .setDepth(depth).setScrollFactor(0);

    // Left: collected coins.
    this.add.circle(42, 34, 17, 0x12364a, 1).setStrokeStyle(1, 0xfacc15, 0.85)
      .setDepth(depth).setScrollFactor(0);
    this.add.image(42, 34, TEX.coin).setScale(0.9).setDepth(depth + 1).setScrollFactor(0);
    this.coinsText = this.add.text(66, 34, '0', {
      fontFamily: GAME.FONT, fontSize: '20px', fontStyle: 'bold', color: '#fde68a',
    }).setOrigin(0, 0.5).setDepth(depth + 1).setScrollFactor(0);

    this.scoreText = this.add.text(174, 34, 'SCORE 00000', {
      fontFamily: GAME.MONO, fontSize: '14px', color: '#d9f4ff',
    }).setOrigin(0, 0.5).setDepth(depth + 1).setScrollFactor(0);

    this.add.text(GAME.WIDTH / 2, 20, level?.name?.toUpperCase() ?? 'DECODIFY', {
      fontFamily: GAME.FONT, fontSize: '16px', fontStyle: 'bold', color: '#f0fbff',
    }).setOrigin(0.5, 0).setDepth(depth + 1).setScrollFactor(0);
    this.add.text(GAME.WIDTH / 2, 43, `PHASE ${String(level?.world ?? 1).padStart(2, '0')}  //  FRACTURED REALITY`, {
      fontFamily: GAME.MONO, fontSize: '9px', color: '#67e8f9', letterSpacing: 1,
    }).setOrigin(0.5, 0).setDepth(depth + 1).setScrollFactor(0);

    const corrupted = ['dusk', 'cave', 'neon'].includes(level?.theme ?? '');
    this.add.text(12, 76, corrupted ? 'REALITY: CORRUPTED' : 'REALITY: NORMAL', {
      fontFamily: GAME.MONO, fontSize: '10px', color: corrupted ? '#fda4af' : '#86efac',
      backgroundColor: '#071426cc', padding: { x: 7, y: 4 },
    }).setOrigin(0, 0).setDepth(depth + 2).setScrollFactor(0);
    this.add.text(GAME.WIDTH - 12, 76, 'DASH: NOT CONFIGURED', {
      fontFamily: GAME.MONO, fontSize: '10px', color: '#fcd34d',
      backgroundColor: '#071426cc', padding: { x: 7, y: 4 },
    }).setOrigin(1, 0).setDepth(depth + 2).setScrollFactor(0);

    const hintPanel = this.add.container(18, GAME.HEIGHT - 142).setDepth(depth + 2).setScrollFactor(0);
    const hintBg = this.add.rectangle(0, 0, 300, 46, 0x071426, 0.86).setOrigin(0, 0)
      .setStrokeStyle(1, 0x8b5cf6, 0.75);
    const hintLabel = this.add.text(10, 6, 'NEXUS  ·  OFFLINE', {
      fontFamily: GAME.MONO, fontSize: '9px', color: '#c4b5fd', fontStyle: 'bold',
    });
    const hintText = this.add.text(10, 20, level?.hint ?? 'No local hint available.', {
      fontFamily: GAME.MONO, fontSize: '9px', color: '#e2e8f0',
      wordWrap: { width: 278 },
    });
    hintPanel.add([hintBg, hintLabel, hintText]);

    this.add.text(GAME.WIDTH - 190, 34, 'HP', {
      fontFamily: GAME.MONO, fontSize: '11px', fontStyle: 'bold', color: '#a7f3d0',
    }).setOrigin(0, 0.5).setDepth(depth + 1).setScrollFactor(0);
    this.healthSegments = [0, 1, 2].map((index) =>
      this.add.rectangle(GAME.WIDTH - 158 + index * 24, 34, 18, 10, 0x334155, 1)
        .setStrokeStyle(1, 0x64748b, 0.9).setDepth(depth + 1).setScrollFactor(0),
    );
    this.livesText = this.add.text(GAME.WIDTH - 76, 34, '', {
      fontFamily: GAME.FONT, fontSize: '18px', color: '#fb7185',
    }).setOrigin(1, 0.5).setDepth(depth + 1).setScrollFactor(0);

    const pause = this.add.container(GAME.WIDTH - 42, 34).setDepth(depth + 2).setScrollFactor(0);
    const pauseBg = this.add.rectangle(0, 0, 42, 38, 0x12364a, 1).setStrokeStyle(1, 0x67e8f9, 0.85);
    const pauseLabel = this.add.text(0, 0, 'Ⅱ', {
      fontFamily: GAME.MONO, fontSize: '20px', color: '#e0fbff',
    }).setOrigin(0.5);
    pause.add([pauseBg, pauseLabel]);
    pause.setSize(42, 38).setInteractive({ useHandCursor: true });
    pause.on('pointerover', () => pauseBg.setFillStyle(0x155e75));
    pause.on('pointerout', () => pauseBg.setFillStyle(0x12364a));
    pause.on('pointerdown', () => this.pauseGame());

    this.toast = this.add.text(GAME.WIDTH / 2, GAME.HEIGHT - 76, '', {
      fontFamily: GAME.FONT, fontSize: '16px', color: '#f0fbff',
      backgroundColor: '#071426eF', padding: { x: 14, y: 8 }, align: 'center',
      wordWrap: { width: 620 },
    }).setOrigin(0.5).setDepth(depth + 3).setAlpha(0).setScrollFactor(0);

    this.refreshStats();
    this.unsubscribers.push(
      bus.on('coins:changed', () => this.refreshStats()),
      bus.on('score:changed', () => this.refreshStats()),
      bus.on('lives:changed', () => this.refreshStats()),
      bus.on('toast', ({ text }) => this.showToast(text)),
    );

    // The bundled level hint is available without network access; NEXUS marks it OFFLINE.
    if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches) {
      this.touch = new TouchControls(this);
    }

    this.events.once('shutdown', () => {
      this.toastSequence += 1;
      this.toastHideEvent?.remove(false);
      this.unsubscribers.forEach((off) => off());
      this.unsubscribers = [];
      this.touch?.destroy();
      this.touch = undefined;
    });
  }

  private refreshStats(): void {
    this.coinsText.setText(String(gameState.coins).padStart(2, '0'));
    this.scoreText.setText(`SCORE ${String(gameState.score).padStart(5, '0')}`);
    this.livesText.setText('♥'.repeat(gameState.lives) + '♡'.repeat(Math.max(0, 3 - gameState.lives)));
    this.healthSegments.forEach((segment, index) => {
      const active = index < gameState.lives;
      segment.setFillStyle(active ? 0x84cc16 : 0x263548, 1);
      segment.setStrokeStyle(1, active ? 0xd9f99d : 0x475569, 0.95);
    });
  }

  private showToast(text: string): void {
    if (!text) return;
    const sequence = ++this.toastSequence;
    this.toastHideEvent?.remove(false);
    this.tweens.killTweensOf(this.toast);
    this.toast.setText(text).setAlpha(0);
    this.tweens.add({
      targets: this.toast,
      alpha: 1,
      duration: 180,
      onComplete: () => {
        this.toastHideEvent?.remove(false);
        this.toastHideEvent = this.time.delayedCall(3600, () => {
          if (sequence !== this.toastSequence || !this.toast.active) return;
          this.tweens.add({ targets: this.toast, alpha: 0, duration: 350 });
        });
      },
    });
  }

  private pauseGame(): void {
    if (this.scene.isPaused(SCENES.GAME)) return;
    this.scene.pause(SCENES.GAME);
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelId });
  }
}
