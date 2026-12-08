import { gameSettings } from '@/systems/GameSettings';

/** Lightweight synthesized SFX/music: no external assets or network requests. */
class AudioManager {
  private context?: AudioContext;
  private resumePromise?: Promise<boolean>;
  private musicNodes: OscillatorNode[] = [];
  private musicGain?: GainNode;

  unlock(): void {
    if (typeof window === 'undefined') return;
    const AudioContextClass = window.AudioContext;
    if (!AudioContextClass) return;
    this.context ??= new AudioContextClass();
    void this.ensureRunning().then((running) => {
      if (running) this.syncMusic();
    });
  }

  play(kind: 'ui' | 'jump' | 'coin' | 'stomp' | 'hurt' | 'spring' | 'victory' | 'gameover'): void {
    if (!gameSettings.current.soundEnabled || gameSettings.current.sfxVolume <= 0) return;
    const ctx = this.context;
    if (!ctx) return;
    if (ctx.state !== 'running') {
      void this.ensureRunning().then((running) => {
        if (running && this.context === ctx && ctx.state === 'running') this.playTone(ctx, kind);
      });
      return;
    }
    this.playTone(ctx, kind);
  }

  private ensureRunning(): Promise<boolean> {
    const ctx = this.context;
    if (!ctx) return Promise.resolve(false);
    if (ctx.state === 'running') return Promise.resolve(true);
    if (this.resumePromise) return this.resumePromise;

    let attempt: Promise<boolean>;
    attempt = Promise.resolve()
      .then(() => ctx.resume())
      .then(() => ctx.state === 'running')
      .catch(() => false)
      .finally(() => {
        if (this.resumePromise === attempt) this.resumePromise = undefined;
      });
    this.resumePromise = attempt;
    return attempt;
  }

  private playTone(ctx: AudioContext, kind: 'ui' | 'jump' | 'coin' | 'stomp' | 'hurt' | 'spring' | 'victory' | 'gameover'): void {
    const presets: Record<typeof kind, [number, number, number, OscillatorType]> = {
      ui: [560, 720, 0.075, 'sine'],
      jump: [420, 680, 0.12, 'sine'], coin: [740, 1120, 0.16, 'sine'],
      stomp: [180, 90, 0.13, 'triangle'], hurt: [260, 100, 0.24, 'sawtooth'],
      spring: [300, 820, 0.22, 'triangle'], victory: [520, 1040, 0.52, 'sine'],
      gameover: [360, 95, 0.58, 'triangle'],
    };
    const [from, to, duration, type] = presets[kind];
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, ctx.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, to), ctx.currentTime + duration);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    const peak = kind === 'ui' ? 0.055 : 0.12;
    gain.gain.exponentialRampToValueAtTime(peak * gameSettings.current.sfxVolume, ctx.currentTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + duration + 0.02);
  }

  syncMusic(): void {
    const ctx = this.context;
    if (!ctx || ctx.state !== 'running') return;
    if (!gameSettings.current.musicEnabled || gameSettings.current.musicVolume <= 0) {
      this.stopMusic();
      return;
    }
    if (this.musicNodes.length) {
      this.musicGain?.gain.setTargetAtTime(0.025 * gameSettings.current.musicVolume, ctx.currentTime, 0.08);
      return;
    }
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.025 * gameSettings.current.musicVolume, ctx.currentTime + 1.2);
    gain.connect(ctx.destination);
    this.musicGain = gain;
    [110, 164.81, 220].forEach((frequency, index) => {
      const oscillator = ctx.createOscillator();
      oscillator.type = index === 1 ? 'triangle' : 'sine';
      oscillator.frequency.value = frequency;
      oscillator.detune.value = index === 2 ? 5 : 0;
      oscillator.connect(gain);
      oscillator.start();
      this.musicNodes.push(oscillator);
    });
  }

  stopMusic(): void {
    const ctx = this.context;
    if (!ctx) return;
    this.musicGain?.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.12);
    const nodes = this.musicNodes.splice(0);
    this.musicGain = undefined;
    nodes.forEach((node) => {
      try {
        node.addEventListener('ended', () => node.disconnect(), { once: true });
        node.stop(ctx.currentTime + 0.55);
      } catch {
        // Ignore nodes that have already stopped.
      }
    });
  }
}

export const audio = new AudioManager();
