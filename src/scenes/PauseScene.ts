import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { Button } from '@/ui/Button';
import { input } from '@/systems/InputManager';
import { gameSettings } from '@/systems/GameSettings';
import { audio } from '@/systems/AudioManager';

/** Pause overlay with persistent presentation settings. */
export class PauseScene extends Phaser.Scene {
  private levelId = '1-1';
  private settingsLayer?: Phaser.GameObjects.Container;

  constructor() {
    super(SCENES.PAUSE);
  }

  create(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? '1-1';
    this.settingsLayer?.destroy(true);
    this.settingsLayer = undefined;
    input.clearTransient();

    this.add.rectangle(GAME.WIDTH / 2, GAME.HEIGHT / 2, GAME.WIDTH, GAME.HEIGHT, 0x020817, 0.82)
      .setDepth(DEPTH.overlay - 1);
    const panel = this.add.rectangle(GAME.WIDTH / 2, GAME.HEIGHT / 2, 440, 390, 0x081a2c, 0.98)
      .setStrokeStyle(2, 0x22d3ee, 0.9).setDepth(DEPTH.overlay);
    if (!gameSettings.current.reducedMotion) {
      this.tweens.add({ targets: panel, alpha: 0.92, duration: 650, yoyo: true, repeat: -1 });
    }

    this.add.text(GAME.WIDTH / 2, 112, 'SYSTEM PAUSED', {
      fontFamily: GAME.FONT, fontSize: '38px', fontStyle: 'bold', color: '#f0fbff',
      stroke: '#071426', strokeThickness: 6,
    }).setOrigin(0.5).setDepth(DEPTH.overlay + 1).setShadow(0, 0, '#22d3ee', 16);
    this.add.text(GAME.WIDTH / 2, 151, 'TAKE A BREATHER, RUNNER', {
      fontFamily: GAME.MONO, fontSize: '11px', color: '#67e8f9', letterSpacing: 2,
    }).setOrigin(0.5).setDepth(DEPTH.overlay + 1);

    new Button(this, GAME.WIDTH / 2, 220, '▶  RESUME', {
      primary: true, width: 260, onClick: () => this.resume(),
    });
    new Button(this, GAME.WIDTH / 2, 276, '↻  RESTART LEVEL', {
      width: 260, onClick: () => this.restart(),
    });
    new Button(this, GAME.WIDTH / 2, 332, '⚙  SETTINGS', {
      width: 260, onClick: () => this.showSettings(),
    });
    new Button(this, GAME.WIDTH / 2, 388, '⌂  LEVEL SELECT', {
      width: 260, onClick: () => this.quit(),
    });

    this.add.text(GAME.WIDTH / 2, 464, 'ESC / P  RESUME     R  RESTART     Q  LEVEL SELECT', {
      fontFamily: GAME.MONO, fontSize: '10px', color: '#a9c7d8',
    }).setOrigin(0.5).setDepth(DEPTH.overlay + 1);

    const keyboard = this.input.keyboard;
    const onEscape = (): void => {
      if (this.settingsLayer) this.closeSettings();
      else this.resume();
    };
    const onPause = (): void => {
      if (this.settingsLayer) this.closeSettings();
      else this.resume();
    };
    const onRestart = (): void => { if (!this.settingsLayer) this.restart(); };
    const onQuit = (): void => { if (!this.settingsLayer) this.quit(); };
    keyboard?.on('keydown-ESC', onEscape);
    keyboard?.on('keydown-P', onPause);
    keyboard?.on('keydown-R', onRestart);
    keyboard?.on('keydown-Q', onQuit);
    this.events.once('shutdown', () => {
      keyboard?.off('keydown-ESC', onEscape);
      keyboard?.off('keydown-P', onPause);
      keyboard?.off('keydown-R', onRestart);
      keyboard?.off('keydown-Q', onQuit);
      this.settingsLayer?.destroy(true);
      this.settingsLayer = undefined;
    });
  }

  private showSettings(): void {
    this.settingsLayer?.destroy(true);
    const layer = this.add.container(0, 0).setDepth(DEPTH.overlay + 20);
    this.settingsLayer = layer;
    const shade = this.add.rectangle(GAME.WIDTH / 2, GAME.HEIGHT / 2, GAME.WIDTH, GAME.HEIGHT, 0x020817, 0.96);
    const panel = this.add.rectangle(GAME.WIDTH / 2, GAME.HEIGHT / 2, 580, 500, 0x0a2034, 1)
      .setStrokeStyle(2, 0x8b5cf6, 0.95);
    const title = this.add.text(GAME.WIDTH / 2, 72, 'SYSTEM SETTINGS', {
      fontFamily: GAME.FONT, fontSize: '30px', color: '#c4b5fd', fontStyle: 'bold',
    }).setOrigin(0.5);
    layer.add([shade, panel, title]);

    const rows: Array<{ key: 'soundEnabled' | 'musicEnabled' | 'screenShake' | 'particleEffects' | 'reducedMotion' | 'flashReduction'; label: string; y: number }> = [
      { key: 'soundEnabled', label: 'SOUND EFFECTS', y: 150 },
      { key: 'musicEnabled', label: 'BACKGROUND MUSIC', y: 190 },
      { key: 'screenShake', label: 'SCREEN SHAKE', y: 230 },
      { key: 'particleEffects', label: 'PARTICLE EFFECTS', y: 270 },
      { key: 'reducedMotion', label: 'REDUCED MOTION', y: 310 },
      { key: 'flashReduction', label: 'REDUCE FLASH', y: 350 },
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
        fontFamily: GAME.MONO, fontSize: '13px', color: '#e0f2fe',
      }).setOrigin(0, 0.5);
      const value = this.add.text(GAME.WIDTH / 2 + 160, y, '', {
        fontFamily: GAME.MONO, fontSize: '13px', fontStyle: 'bold', color: '#86efac',
      }).setOrigin(1, 0.5).setInteractive({ useHandCursor: true });
      value.on('pointerdown', () => {
        audio.play('ui');
        const enabled = gameSettings.toggle(key);
        if (key === 'soundEnabled') this.sound.mute = !enabled;
        if (key === 'musicEnabled') audio.syncMusic();
        // Reduced motion also disables shake and particle bursts without
        // taking ownership of Person 1's gameplay scene implementation.
        if (key === 'reducedMotion' && enabled) {
          if (gameSettings.current.screenShake) gameSettings.toggle('screenShake');
          if (gameSettings.current.particleEffects) gameSettings.toggle('particleEffects');
        }
        refresh();
      });
      value.on('pointerover', () => value.setScale(1.06));
      value.on('pointerout', () => value.setScale(1));
      controls.set(key, value);
      layer.add([name, value]);
    });
    refresh();

    const volumeRows: Array<{ key: 'musicVolume' | 'sfxVolume'; label: string; y: number }> = [
      { key: 'musicVolume', label: 'MUSIC VOLUME', y: 395 },
      { key: 'sfxVolume', label: 'SFX VOLUME', y: 435 },
    ];
    volumeRows.forEach(({ key, label, y }) => {
      const name = this.add.text(GAME.WIDTH / 2 - 170, y, label, {
        fontFamily: GAME.MONO, fontSize: '13px', color: '#e0f2fe',
      }).setOrigin(0, 0.5);
      const value = this.add.text(GAME.WIDTH / 2 + 160, y, '', {
        fontFamily: GAME.MONO, fontSize: '13px', color: '#67e8f9', fontStyle: 'bold',
      }).setOrigin(1, 0.5).setInteractive({ useHandCursor: true });
      const update = () => value.setText(`${Math.round(gameSettings.current[key] * 100)}%  CYCLE`);
      update();
      value.on('pointerdown', () => {
        audio.play('ui');
        gameSettings.cycleVolume(key);
        if (key === 'musicVolume') audio.syncMusic();
        update();
      });
      layer.add([name, value]);
    });

    const back = this.add.text(GAME.WIDTH / 2, 490, '‹  BACK TO PAUSE MENU', {
      fontFamily: GAME.MONO, fontSize: '13px', color: '#67e8f9',
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    back.on('pointerdown', () => {
      audio.play('ui');
      this.closeSettings();
    });
    layer.add(back);
    shade.setInteractive();
  }

  private closeSettings(): void {
    this.settingsLayer?.destroy(true);
    this.settingsLayer = undefined;
  }

  private resume(): void {
    this.sound.mute = !gameSettings.current.soundEnabled;
    audio.syncMusic();
    this.scene.resume(SCENES.GAME);
    this.scene.stop();
  }

  private restart(): void {
    const manager = this.scene.manager;
    manager.stop(SCENES.PAUSE);
    manager.stop(SCENES.HUD);
    manager.stop(SCENES.GAME);
    manager.start(SCENES.GAME, { levelId: this.levelId });
  }

  private quit(): void {
    const manager = this.scene.manager;
    manager.stop(SCENES.PAUSE);
    manager.stop(SCENES.HUD);
    manager.stop(SCENES.GAME);
    manager.start(SCENES.LEVEL_SELECT);
  }
}
