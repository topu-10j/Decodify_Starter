/** Small persistent settings store for presentation-only game preferences. */
export interface GameSettings {
  soundEnabled: boolean;
  musicEnabled: boolean;
  screenShake: boolean;
  particleEffects: boolean;
  reducedMotion: boolean;
  flashReduction: boolean;
  musicVolume: number;
  sfxVolume: number;
}

const SETTINGS_KEY = 'decodify.settings.v1';
const DEFAULTS: GameSettings = {
  soundEnabled: true,
  musicEnabled: true,
  screenShake: true,
  particleEffects: true,
  reducedMotion: false,
  flashReduction: false,
  musicVolume: 0.35,
  sfxVolume: 0.75,
};

class SettingsManager {
  private value: GameSettings = this.read();

  get current(): Readonly<GameSettings> {
    return this.value;
  }

  toggle<K extends 'soundEnabled' | 'musicEnabled' | 'screenShake' | 'particleEffects' | 'reducedMotion' | 'flashReduction'>(key: K): boolean {
    this.value = { ...this.value, [key]: !this.value[key] };
    // Accessibility modes also disable the two optional impact-heavy effects
    // consumed by GameScene, without changing gameplay or its event contracts.
    if ((key === 'reducedMotion' || key === 'flashReduction') && this.value[key]) {
      this.value = { ...this.value, screenShake: false, particleEffects: false };
    }
    this.write();
    return this.value[key];
  }

  adjustVolume(key: 'musicVolume' | 'sfxVolume', delta: number): number {
    const next = Math.max(0, Math.min(1, Math.round((this.value[key] + delta) * 100) / 100));
    this.value = { ...this.value, [key]: next };
    this.write();
    return next;
  }

  cycleVolume(key: 'musicVolume' | 'sfxVolume'): number {
    const levels = [0, 0.25, 0.5, 0.75, 1];
    let currentIndex = levels.findIndex((value) => Math.abs(value - this.value[key]) < 0.02);
    if (currentIndex < 0) {
      currentIndex = levels.reduce((best, value, index) =>
        Math.abs(value - this.value[key]) < Math.abs(levels[best] - this.value[key]) ? index : best, 0);
    }
    const next = levels[(currentIndex + 1) % levels.length];
    this.value = { ...this.value, [key]: next };
    this.write();
    return next;
  }

  private read(): GameSettings {
    try {
      const raw = globalThis.localStorage?.getItem(SETTINGS_KEY);
      if (!raw) return { ...DEFAULTS };
      const parsed = JSON.parse(raw) as Partial<GameSettings>;
      return {
        soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : DEFAULTS.soundEnabled,
        musicEnabled: typeof parsed.musicEnabled === 'boolean' ? parsed.musicEnabled : DEFAULTS.musicEnabled,
        screenShake: typeof parsed.screenShake === 'boolean' ? parsed.screenShake : DEFAULTS.screenShake,
        particleEffects: typeof parsed.particleEffects === 'boolean' ? parsed.particleEffects : DEFAULTS.particleEffects,
        reducedMotion: typeof parsed.reducedMotion === 'boolean' ? parsed.reducedMotion : DEFAULTS.reducedMotion,
        flashReduction: typeof parsed.flashReduction === 'boolean' ? parsed.flashReduction : DEFAULTS.flashReduction,
        musicVolume: typeof parsed.musicVolume === 'number' ? Math.max(0, Math.min(1, parsed.musicVolume)) : DEFAULTS.musicVolume,
        sfxVolume: typeof parsed.sfxVolume === 'number' ? Math.max(0, Math.min(1, parsed.sfxVolume)) : DEFAULTS.sfxVolume,
      };
    } catch {
      return { ...DEFAULTS };
    }
  }

  private write(): void {
    try {
      globalThis.localStorage?.setItem(SETTINGS_KEY, JSON.stringify(this.value));
    } catch {
      // Settings still work for the current session if storage is unavailable.
    }
  }
}

export const gameSettings = new SettingsManager();
