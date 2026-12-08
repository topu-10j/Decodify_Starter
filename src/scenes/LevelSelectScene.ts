import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { resolveTheme } from '@/config/theme';
import { createBackground } from '@/core/background';
import { WORLDS, type World } from '@/levels/worlds';
import { save } from '@/systems/SaveManager';
import { gameSettings } from '@/systems/GameSettings';
import { gameState } from '@/systems/GameState';
import { audio } from '@/systems/AudioManager';
import type { LevelDef } from '@/types';

interface Card {
  level: LevelDef;
  container: Phaser.GameObjects.Container;
  frame: Phaser.GameObjects.Rectangle;
  locked: boolean;
  placeholder: boolean;
}

const LEVEL_LABELS: Record<string, string> = {
  '1-1': 'First Steps',
  '1-2': 'The Toolkit',
  '1-3': 'Glitch Dimension',
  '1-4': 'Zero-Trust Vault',
};

/**
 * Level select. Shows every level in the world, greys out locked ones, and
 * starts the chosen level. Progression is read from the save file.
 */
export class LevelSelectScene extends Phaser.Scene {
  private cards: Card[] = [];
  private selected = 0;
  private contentHeight: number = GAME.HEIGHT;
  private readonly onUnlockAll = (): void => {
    save.unlockAll(WORLDS.flatMap((world) => world.levels.map((level) => level.id)));
    this.scene.restart();
  };
  private readonly onKeyDown = (event: KeyboardEvent): void => {
    switch (event.code) {
      case 'ArrowLeft':
        this.move(-1);
        break;
      case 'ArrowRight':
        this.move(1);
        break;
      case 'Enter':
      case 'NumpadEnter':
      case 'Space':
        this.startSelected();
        break;
      case 'KeyU':
        this.onUnlockAll();
        break;
      case 'Escape':
        this.scene.start(SCENES.TITLE);
        break;
      default: {
        const match = /^Digit([1-9])$/.exec(event.code);
        if (!match) return;
        const index = Number(match[1]) - 1;
        if (index < this.cards.length) {
          this.select(index);
          this.startSelected();
        }
      }
    }
  };

  constructor() {
    super(SCENES.LEVEL_SELECT);
  }

  create(): void {
    // Scene instances can be restarted (for example after U unlock-all).
    // Never retain card references or a previous keyboard selection.
    this.cards = [];
    this.selected = 0;
    createBackground(this, resolveTheme('neon'), GAME.WIDTH);
    this.contentHeight = Math.max(GAME.HEIGHT, 168 + Math.max(0, WORLDS.length - 1) * 210 + 108 + 88 + 40);
    this.cameras.main.setBounds(0, 0, GAME.WIDTH, this.contentHeight);
    this.cameras.main.setScroll(0, 0);
    for (let i = 0; i < (gameSettings.current.reducedMotion ? 0 : 24); i += 1) {
      const glow = this.add.circle(Phaser.Math.Between(20, GAME.WIDTH - 20),
        Phaser.Math.Between(20, GAME.HEIGHT - 20), 2, 0x22d3ee, 0.35);
      this.tweens.add({ targets: glow, alpha: 0.08, duration: 1200 + i * 25, yoyo: true, repeat: -1 });
    }

    this.add
      .text(GAME.WIDTH / 2, 64, 'SELECT YOUR REALITY', {
        fontFamily: GAME.FONT,
        fontSize: '38px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#1b2430',
        strokeThickness: 8,
      })
      .setOrigin(0.5).setScrollFactor(0);

    this.add
      .text(GAME.WIDTH / 2, 106, 'CLEAR A STAGE TO UNLOCK THE NEXT • YOUR JOURNEY STARTS HERE', {
        fontFamily: GAME.FONT,
        fontSize: '13px',
        color: '#e6f0ff',
      })
      .setOrigin(0.5).setScrollFactor(0);

    let worldIndex = 0;
    for (const world of WORLDS) {
      this.add
        .text(GAME.WIDTH / 2, 168 + worldIndex * 210, world.name, {
          fontFamily: GAME.MONO,
          fontSize: '14px',
          color: '#ffe9a8',
        })
        .setOrigin(0.5);

      // Two presentation-only locked cards reserve space for the next stages.
      // They are not registered levels and cannot be launched or saved.
      const placeholderSpecs = [
        { id: '1-3', name: LEVEL_LABELS['1-3'], hint: 'Coming online soon.' },
        { id: '1-4', name: LEVEL_LABELS['1-4'], hint: 'Coming online soon.' },
      ];
      const placeholders = world.id === 1 && world.levels[0]
        ? placeholderSpecs
            .filter((placeholder) => !world.levels.some((level) => level.id === placeholder.id))
            .map((placeholder) => ({ ...world.levels[0], ...placeholder }))
        : [];
      const displayWorld: World = { ...world, levels: [...world.levels, ...placeholders] };
      const registeredIds = new Set(world.levels.map((level) => level.id));
      displayWorld.levels.forEach((level, localIndex) => {
        this.createCard(displayWorld, level, localIndex, 168 + worldIndex * 210 + 108, !registeredIds.has(level.id));
      });
      worldIndex += 1;
    }

    this.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT - 34,
        '← →  select        ENTER  play        1-9  quick play        U  unlock all        ESC  back',
        { fontFamily: GAME.MONO, fontSize: '13px', color: '#dbe7ff' },
      )
      .setOrigin(0.5).setScrollFactor(0);

    this.select(0);

    window.addEventListener('keydown', this.onKeyDown);
    this.events.once('shutdown', () => {
      window.removeEventListener('keydown', this.onKeyDown);
    });
  }

  private createCard(world: World, level: LevelDef, localIndex: number, y: number, placeholder: boolean): void {
    const unlocked = !placeholder && save.isUnlocked(level.id);
    const height = 176;
    const gap = 14;
    const sidePadding = 48;
    const available = GAME.WIDTH - sidePadding * 2;
    const width = Math.min(250, (available - (world.levels.length - 1) * gap) / world.levels.length);
    const total = world.levels.length * width + (world.levels.length - 1) * gap;
    const x = GAME.WIDTH / 2 - total / 2 + width / 2 + localIndex * (width + gap);

    const frame = this.add.rectangle(0, 0, width, height, 0x081a2c, 0.96).setOrigin(0.5);
    frame.setStrokeStyle(2, 0x22d3ee, 0.42);

    const number = this.add
      .text(0, -height / 2 + 8, level.id, {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        color: '#9fb4cc',
      })
      .setOrigin(0.5, 0);

    const displayName = LEVEL_LABELS[level.id] ?? level.name;
    const name = this.add
      .text(0, -22, displayName, {
        fontFamily: GAME.FONT,
        fontSize: width < 220 ? '18px' : '22px',
        color: unlocked ? '#ffffff' : '#7d8ea6',
        align: 'center',
        wordWrap: { width: width - 30 },
      })
      .setOrigin(0.5);

    const best = save.bestFor(level.id);
    const stats = this.add
      .text(0, 34, placeholder ? 'COMING SOON' : best ? `best  ${best.coins} coins  ·  ${best.score} pts` : 'not played yet', {
        fontFamily: GAME.MONO,
        fontSize: width < 220 ? '10px' : '12px',
        color: '#b9c9dd',
        align: 'center',
      })
      .setOrigin(0.5);

    const badge = this.add
      .text(0, height / 2 - 26, unlocked ? 'PLAY' : 'LOCKED', {
        fontFamily: GAME.FONT,
        fontSize: '14px',
        fontStyle: 'bold',
        color: unlocked ? '#67e8f9' : '#fda4af',
      })
      .setOrigin(0.5);

    const container = this.add.container(x, y, [frame, number, name, stats, badge]);
    container.setSize(width, height);
    container.setInteractive({ useHandCursor: true });

    const cardIndex = this.cards.length;
    container.on('pointerover', () => this.select(cardIndex));
    container.on('pointerdown', () => {
      audio.unlock();
      audio.play('ui');
      this.select(cardIndex);
      this.startSelected();
    });

    this.cards.push({ level, container, frame, locked: placeholder || !unlocked, placeholder });
  }

  private select(index: number): void {
    if (this.cards.length === 0) return;
    this.selected = (index + this.cards.length) % this.cards.length;
    this.cards.forEach((card, i) => {
      const active = i === this.selected;
      card.frame.setStrokeStyle(active ? 3 : 2, active ? 0x67e8f9 : 0x22d3ee, active ? 1 : 0.35);
      card.frame.setFillStyle(active ? 0x12344a : 0x081a2c, 0.94);
    });
    const selectedCard = this.cards[this.selected];
    if (selectedCard) {
      const maxScroll = Math.max(0, this.contentHeight - GAME.HEIGHT);
      const targetScroll = Phaser.Math.Clamp(selectedCard.container.y - GAME.HEIGHT / 2, 0, maxScroll);
      this.cameras.main.setScroll(0, targetScroll);
    }
  }

  private move(delta: number): void {
    this.select(this.selected + delta);
  }

  private startSelected(): void {
    const card = this.cards[this.selected];
    if (!card) return;

    if (card.locked) {
      if (!gameSettings.current.reducedMotion && gameSettings.current.screenShake) this.cameras.main.shake(120, 0.004);
      return;
    }

    gameState.startRun(card.level.id);
    this.scene.start(SCENES.GAME, { levelId: card.level.id });
  }
}
