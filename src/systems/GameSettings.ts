/** Small persistent settings store for presentation-only game preferences. */
export interface GameSettings {
  soundEnabled: boolean;
  musicEnabled: boolean;
  screenShake: boolean;
  particleEffects: boolean;
}

const SETTINGS_KEY = 'decodify.settings.v1';
const DEFAULTS: GameSettings = {
  soundEnabled: true,
  musicEnabled: true,
  screenShake: true,
  particleEffects: true,
};

class SettingsManager {
  private value: GameSettings = this.read();

  get current(): Readonly<GameSettings> {
    return this.value;
  }

  toggle<K extends keyof GameSettings>(key: K): boolean {
    this.value = { ...this.value, [key]: !this.value[key] };
    this.write();
    return this.value[key];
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
