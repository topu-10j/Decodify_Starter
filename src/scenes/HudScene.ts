import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { getLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { gameSettings } from '@/systems/GameSettings';
import { TouchControls } from '@/ui/TouchControls';

interface HudIntegrationEvents {
  'phase:changed': { phase: 'normal' | 'corrupted' };
  'dash:changed': { ready: boolean; cooldownMs: number };
  'ai:hint': { text: string; source: 'live' | 'offline' };
}

interface HudIntegrationBus {
  on<K extends keyof HudIntegrationEvents>(
    event: K,
    handler: (payload: HudIntegrationEvents[K]) => void,
  ): () => void;
}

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
  private phaseText!: Phaser.GameObjects.Text;
  private dashText!: Phaser.GameObjects.Text;
  private hintPanel!: Phaser.GameObjects.Container;
  private hintBackground!: Phaser.GameObjects.Rectangle;
  private hintBadge!: Phaser.GameObjects.Text;
  private hintText!: Phaser.GameObjects.Text;
  private hintBottomInset = 98;
  private hintHideEvent?: Phaser.Time.TimerEvent;
  private toastHideEvent?: Phaser.Time.TimerEvent;
  private toastSequence = 0;

  constructor() {
    super(SCENES.HUD);
  }

  create(data: { levelId?: string }): void {
    this.unsubscribers.splice(0).forEach((unsubscribe) => unsubscribe());
    this.hintHideEvent?.remove(false);
    this.hintHideEvent = undefined;
    this.levelId = data.levelId ?? gameState.currentLevelId;
    const level = getLevel(this.levelId);
    const depth = DEPTH.hud;
    const coarsePointer = typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches);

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

    this.phaseText = this.add.text(12, 76, '', {
      fontFamily: GAME.MONO, fontSize: '10px', color: '#22d3ee',
      backgroundColor: '#071426cc', padding: { x: 7, y: 4 },
    }).setOrigin(0, 0).setDepth(depth + 2).setScrollFactor(0);
    this.dashText = this.add.text(GAME.WIDTH - 12, 76, '', {
      fontFamily: GAME.MONO, fontSize: '10px', color: '#22d3ee',
      backgroundColor: '#071426cc', padding: { x: 7, y: 4 },
    }).setOrigin(1, 0).setDepth(depth + 2).setScrollFactor(0);
    this.updatePhase('normal');
    this.updateDash(true, 0);

    const hintHeight = 68;
    this.hintBottomInset = coarsePointer ? 136 : 98;
    this.hintPanel = this.add.container(18, GAME.HEIGHT - this.hintBottomInset - hintHeight)
      .setDepth(depth + 2).setScrollFactor(0);
    this.hintBackground = this.add.rectangle(0, 0, 300, hintHeight, 0x071426, 0.9).setOrigin(0, 0)
      .setStrokeStyle(1, 0x8b5cf6, 0.75);
    this.hintBadge = this.add.text(10, 6, 'NEXUS  ·  PRESS H', {
      fontFamily: GAME.MONO, fontSize: '9px', color: '#c4b5fd', fontStyle: 'bold',
    });
    this.hintText = this.add.text(10, 22, 'Request a contextual hint.', {
      fontFamily: GAME.MONO, fontSize: '9px', color: '#e2e8f0',
      wordWrap: { width: 278, useAdvancedWrap: true },
    });
    this.hintPanel.add([this.hintBackground, this.hintBadge, this.hintText]);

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

    this.toast = this.add.text(GAME.WIDTH / 2, 124, '', {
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
    const integrationBus = bus as unknown as HudIntegrationBus;
    this.unsubscribers.push(
      integrationBus.on('phase:changed', ({ phase }) => this.updatePhase(phase)),
      integrationBus.on('dash:changed', ({ ready, cooldownMs }) => this.updateDash(ready, cooldownMs)),
      integrationBus.on('ai:hint', (hint) => this.showHint(hint.text, hint.source)),
    );

    if (coarsePointer) {
      this.touch = new TouchControls(this);
    }

    this.events.once('shutdown', () => {
      this.toastSequence += 1;
      this.toastHideEvent?.remove(false);
      this.hintHideEvent?.remove(false);
      this.hintHideEvent = undefined;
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

  private updatePhase(phase: 'normal' | 'corrupted'): void {
    const normal = phase === 'normal';
    this.phaseText.setText(`PHASE: ${normal ? 'NORMAL' : 'CORRUPTED'}`);
    this.phaseText.setColor(normal ? '#22d3ee' : '#c084fc');
  }

  private updateDash(ready: boolean, cooldownMs: number): void {
    if (ready) {
      this.dashText.setText('DASH READY').setColor('#22d3ee');
    } else if (cooldownMs === 0) {
      this.dashText.setText('LAND TO RESET').setColor('#fcd34d');
    } else {
      this.dashText.setText('DASH RECHARGING').setColor('#c084fc');
    }
  }

  private showHint(text: string, source: 'live' | 'offline'): void {
    this.hintHideEvent?.remove(false);
    this.hintHideEvent = undefined;
    this.hintBadge.setText(`NEXUS  ·  ${source.toUpperCase()}`);
    this.hintText.setText(text.slice(0, 160));
    const panelHeight = Math.max(68, this.hintText.y + this.hintText.height + 8);
    this.hintBackground.setSize(300, panelHeight);
    this.hintPanel.setY(GAME.HEIGHT - this.hintBottomInset - panelHeight);
    this.hintPanel.setVisible(true);
    this.hintHideEvent = this.time.delayedCall(8000, () => {
      this.hintPanel.setVisible(false);
      this.hintHideEvent = undefined;
    });
  }

  private showToast(text: string): void {
    if (!text) return;
    const sequence = ++this.toastSequence;
    this.toastHideEvent?.remove(false);
    this.tweens.killTweensOf(this.toast);
    this.toast.setText(text).setAlpha(gameSettings.current.reducedMotion ? 1 : 0);
    if (gameSettings.current.reducedMotion) {
      this.toastHideEvent = this.time.delayedCall(3600, () => {
        if (sequence !== this.toastSequence || !this.toast.active) return;
        this.toast.setAlpha(0);
      });
      return;
    }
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
