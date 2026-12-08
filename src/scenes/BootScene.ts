import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { loadTuningOverrides } from '@/config/physics';
import { resolveTheme } from '@/config/theme';
import { registerAnimations } from '@/core/animations';
import { createBackground } from '@/core/background';
import { createGameTextures } from '@/core/textures';
import { PLAYER_SPEC } from '@/content/player';
import { save } from '@/systems/SaveManager';
import { gameSettings } from '@/systems/GameSettings';
import { audio } from '@/systems/AudioManager';

/**
 * Boot: build the generated art and restore tuning, then move on.
 * Nothing is drawn here — this scene exists so the rest of the game can assume
 * textures already exist. Animations are registered at the end of preload, so
 * custom spritesheets have loaded by then.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENES.BOOT);
  }

  create(): void {
    loadTuningOverrides();
    createGameTextures(this);
    this.scene.start(SCENES.PRELOAD);
  }
}

/**
 * Preload: the place to load external files.
 *
 * The starter has none, so this scene is instant. It is still here because
 * every workshop participant eventually adds a sprite, and this is where it
 * goes. See docs/CHARACTERS.md for the full draw → export → load walkthrough.
 */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super(SCENES.PRELOAD);
  }

  preload(): void {
    // Original anime-inspired Decodify hero (8 frames, 32x32 each).
    this.load.spritesheet('decodify-anime-hero', 'assets/decodify-anime-hero.png', {
      frameWidth: 32,
      frameHeight: 32,
    });
    // Blue-hooded shadow ninja enemy: two-frame patrol sheet.
    this.load.spritesheet('ninja-enemy', 'assets/ninja-enemy.png', {
      frameWidth: 32,
      frameHeight: 32,
    });
    // Ready-made examples live in public/assets/demo-*.png. Uncomment to try
    // them before drawing your own (see docs/CHARACTERS.md).
    // this.load.spritesheet('demo-hero', 'assets/demo-hero.png', {
    //   frameWidth: 32,
    //   frameHeight: 32,
    // });
    // this.load.image('demo-npc', 'assets/demo-npc.png');
    // this.load.spritesheet('demo-enemy', 'assets/demo-enemy.png', {
    //   frameWidth: 32,
    //   frameHeight: 32,
    // });
    //
    // Your hero: an 8-frame strip, 32×32 per frame (256×32 total).
    // this.load.spritesheet('my-hero', 'assets/hero.png', {
    //   frameWidth: 32,
    //   frameHeight: 32,
    // });
    //
    // NPC or single sprite: a 32×32 PNG with a transparent background.
    // this.load.image('npc-smith', 'assets/npc-smith.png');
    //
    // Then point `PLAYER_SPEC.texture` (src/content/player.ts) or the level
    // object's `"texture"` at the new key.
  }

  create(): void {
    // Animations are registered *after* preload, so a custom hero sheet is
    // guaranteed to exist when the animation frames are resolved.
    registerAnimations(this, PLAYER_SPEC);
    this.scene.start(SCENES.TITLE);
  }
}

export class TitleScene extends Phaser.Scene {
  private resetArmed = false;
  private modalOpen = false;
  private closeModal?: () => void;
  private footer!: Phaser.GameObjects.Text;
  private settingsLayer?: Phaser.GameObjects.Container;

  constructor() {
    super(SCENES.TITLE);
  }

  create(): void {
    createBackground(this, resolveTheme('neon'), GAME.WIDTH);
    const centerX = GAME.WIDTH / 2;

    // Subtle animated digital stars; visual-only and safe for gameplay.
    for (let i = 0; i < 42; i += 1) {
      const x = Phaser.Math.Between(18, GAME.WIDTH - 18);
      const y = Phaser.Math.Between(16, GAME.HEIGHT - 16);
      const dot = this.add.circle(x, y, Phaser.Math.Between(1, 2), 0x67e8f9, 0.55);
      this.tweens.add({
        targets: dot, alpha: 0.12, duration: Phaser.Math.Between(700, 1800),
        yoyo: true, repeat: -1, delay: Phaser.Math.Between(0, 1200),
      });
    }

    const panel = this.add.rectangle(centerX, 264, 590, 390, 0x071426, 0.86);
    panel.setStrokeStyle(2, 0x22d3ee, 0.85);
    panel.setDepth(1);

    this.add.text(centerX, 90, 'DECODIFY', {
      fontFamily: GAME.FONT, fontSize: '66px', fontStyle: 'bold',
      color: '#f3fbff', stroke: '#071426', strokeThickness: 9,
    }).setOrigin(0.5).setShadow(0, 0, '#22d3ee', 22).setDepth(2);

    this.add.text(centerX, 139, 'FRACTURED REALITY', {
      fontFamily: GAME.MONO, fontSize: '16px', letterSpacing: 5,
      color: '#67e8f9',
    }).setOrigin(0.5).setDepth(2);

    const hero = this.add.sprite(centerX, 224, PLAYER_SPEC.texture, 0).setScale(3.1).setDepth(3);
    hero.play('player-idle');
    this.tweens.add({
      targets: hero, y: 214, duration: 950, yoyo: true, repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.makeMenuButton(centerX, 300, '▶  PLAY / LEVEL SELECT', () => this.play(), true);
    this.makeMenuButton(centerX, 344, '⚙  SETTINGS', () => this.showSettings(), false);
    this.makeMenuButton(centerX, 388, '⌨  HOW TO PLAY', () => this.showHelp(), false);
    this.makeMenuButton(centerX, 432, '✦  CREDITS', () => this.showCredits(), false);

    this.footer = this.add.text(centerX, GAME.HEIGHT - 18,
      'A / D or ← → MOVE     SPACE JUMP     ESC PAUSE     R RESET PROGRESS', {
        fontFamily: GAME.MONO, fontSize: '10px', color: '#b9d9e8',
      }).setOrigin(0.5).setDepth(3);

    this.modalOpen = false;
    this.input.keyboard?.on('keydown-ENTER', () => { if (!this.modalOpen) this.play(); });
    this.input.keyboard?.on('keydown-SPACE', () => { if (!this.modalOpen) this.play(); });
    this.input.keyboard?.on('keydown-H', () => this.showHelp());
    this.input.keyboard?.on('keydown-R', () => this.resetProgress());
    this.input.keyboard?.on('keydown-ESC', () => {
      if (this.modalOpen) this.closeModal?.();
      else this.play();
    });
  }

  private makeMenuButton(x: number, y: number, label: string, action: () => void, primary: boolean): void {
    const bg = this.add.rectangle(x, y, 330, 42, primary ? 0x0e7490 : 0x10243a, 0.98)
      .setStrokeStyle(1, primary ? 0x67e8f9 : 0x31536c, 0.95).setDepth(3);
    const txt = this.add.text(x, y, label, {
      fontFamily: GAME.MONO, fontSize: '14px', fontStyle: 'bold',
      color: primary ? '#ffffff' : '#c9e9f5',
    }).setOrigin(0.5).setDepth(4);
    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerover', () => {
      bg.setFillStyle(0x155e75, 1);
      this.tweens.add({ targets: [bg, txt], scaleX: 1.035, scaleY: 1.035, duration: 100 });
    });
    bg.on('pointerout', () => {
      bg.setFillStyle(primary ? 0x0e7490 : 0x10243a, 0.98);
      this.tweens.add({ targets: [bg, txt], scaleX: 1, scaleY: 1, duration: 100 });
    });
    bg.on('pointerdown', action);
  }

  private showSettings(): void {
    this.settingsLayer?.destroy(true);
    const layer = this.add.container(0, 0).setDepth(20);
    this.modalOpen = true;
    this.settingsLayer = layer;
    const shade = this.add.rectangle(GAME.WIDTH / 2, GAME.HEIGHT / 2, GAME.WIDTH, GAME.HEIGHT, 0x020817, 0.96);
    const panel = this.add.rectangle(GAME.WIDTH / 2, GAME.HEIGHT / 2, 520, 340, 0x0a2034, 1)
      .setStrokeStyle(2, 0x8b5cf6, 0.95);
    const title = this.add.text(GAME.WIDTH / 2, 145, 'SYSTEM SETTINGS', {
      fontFamily: GAME.FONT, fontSize: '30px', color: '#c4b5fd', fontStyle: 'bold',
    }).setOrigin(0.5);
    layer.add([shade, panel, title]);

    const rows: Array<{ key: 'soundEnabled' | 'musicEnabled' | 'screenShake' | 'particleEffects'; label: string; y: number }> = [
      { key: 'soundEnabled', label: 'SOUND EFFECTS', y: 205 },
      { key: 'musicEnabled', label: 'BACKGROUND MUSIC', y: 250 },
      { key: 'screenShake', label: 'SCREEN SHAKE', y: 295 },
      { key: 'particleEffects', label: 'PARTICLE EFFECTS', y: 340 },
    ];
    const controls = new Map<string, Phaser.GameObjects.Text>();
    const refresh = () => rows.forEach(({ key }) => {
      const control = controls.get(key);
      if (!control) return;
      const enabled = gameSettings.current[key];
      control.setText(enabled ? 'ON  ●' : 'OFF  ○').setColor(enabled ? '#86efac' : '#fda4af');
    });

    rows.forEach(({ key, label, y }) => {
      const name = this.add.text(GAME.WIDTH / 2 - 170, y, label, {
        fontFamily: GAME.MONO, fontSize: '15px', color: '#e0f2fe',
      }).setOrigin(0, 0.5);
      const value = this.add.text(GAME.WIDTH / 2 + 160, y, '', {
        fontFamily: GAME.MONO, fontSize: '14px', fontStyle: 'bold', color: '#86efac',
      }).setOrigin(1, 0.5).setInteractive({ useHandCursor: true });
      value.on('pointerdown', () => {
        const enabled = gameSettings.toggle(key);
        if (key === 'soundEnabled') this.sound.mute = !enabled;
        if (key === 'musicEnabled') audio.syncMusic();
        refresh();
      });
      controls.set(key, value);
      layer.add([name, value]);
    });
    refresh();

    const back = this.add.text(GAME.WIDTH / 2, 415, '‹  BACK TO MAIN MENU', {
      fontFamily: GAME.MONO, fontSize: '13px', color: '#67e8f9',
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    back.on('pointerdown', () => {
      this.settingsLayer?.destroy(true);
      this.settingsLayer = undefined;
      this.modalOpen = false;
      this.closeModal = undefined;
    });
    layer.add(back);
    shade.setInteractive();
    this.closeModal = () => {
      this.settingsLayer?.destroy(true);
      this.settingsLayer = undefined;
      this.modalOpen = false;
      this.closeModal = undefined;
    };
  }

  private showHelp(): void {
    if (this.modalOpen) return;
    this.modalOpen = true;
    const overlay = this.add.container(0, 0).setDepth(20);
    const shade = this.add.rectangle(GAME.WIDTH / 2, GAME.HEIGHT / 2, GAME.WIDTH, GAME.HEIGHT, 0x020817, 0.94);
    const title = this.add.text(GAME.WIDTH / 2, 190, 'FIELD MANUAL', {
      fontFamily: GAME.FONT, fontSize: '30px', color: '#67e8f9', fontStyle: 'bold',
    }).setOrigin(0.5);
    const copy = this.add.text(GAME.WIDTH / 2, 285,
      'A / D or LEFT / RIGHT  —  MOVE\nSPACE  —  JUMP\nQ  —  DASH (NOT CONFIGURED)\nSHIFT  —  SPRINT (NOT CONFIGURED)\nH  —  HELP\nESC  —  CLOSE / PAUSE\nCOLLECT COINS AND REACH THE EXIT\n\nCLICK OR PRESS ESC TO RETURN', {
        fontFamily: GAME.MONO, fontSize: '16px', color: '#e2f5ff', align: 'center', lineSpacing: 12,
      }).setOrigin(0.5);
    overlay.add([shade, title, copy]);
    shade.setInteractive();
    const close = () => { overlay.destroy(); this.modalOpen = false; this.closeModal = undefined; };
    this.closeModal = close;
    shade.once('pointerdown', close);
  }

  private showCredits(): void {
    if (this.modalOpen) return;
    this.modalOpen = true;
    const overlay = this.add.container(0, 0).setDepth(20);
    const shade = this.add.rectangle(GAME.WIDTH / 2, GAME.HEIGHT / 2, GAME.WIDTH, GAME.HEIGHT, 0x020817, 0.94);
    const title = this.add.text(GAME.WIDTH / 2, 190, 'DECODIFY · FRACTURED REALITY', {
      fontFamily: GAME.FONT, fontSize: '28px', color: '#67e8f9', fontStyle: 'bold',
    }).setOrigin(0.5);
    const copy = this.add.text(GAME.WIDTH / 2, 270,
      'An original cyberpunk platform adventure\nOriginal anime-inspired hero art\nBuilt with Phaser 3 + TypeScript\n\nROOTx TEAM  ·  PERSON 1 / PERSON 2 / PERSON 3\n\nClick or press ESC to return', {
        fontFamily: GAME.MONO, fontSize: '16px', color: '#e2f5ff', align: 'center', lineSpacing: 10,
      }).setOrigin(0.5);
    overlay.add([shade, title, copy]);
    shade.setInteractive();
    const close = () => { overlay.destroy(); this.modalOpen = false; this.closeModal = undefined; };
    this.closeModal = close;
    shade.once('pointerdown', close);
  }

  private play(): void {
    this.scene.start(SCENES.LEVEL_SELECT);
  }

  private resetProgress(): void {
    if (!this.resetArmed) {
      this.resetArmed = true;
      this.footer.setText('PRESS R AGAIN TO ERASE SAVED PROGRESS').setColor('#fda4af');
      this.time.delayedCall(2500, () => {
        this.resetArmed = false;
        this.footer.setText('A / D or ← → MOVE     SPACE JUMP     ESC PAUSE     R RESET PROGRESS').setColor('#b9d9e8');
      });
      return;
    }
    save.reset();
    this.resetArmed = false;
    this.footer.setText('PROGRESS ERASED').setColor('#86efac');
  }
}
