import { describe, expect, it, vi } from 'vitest';

describe('AudioManager', () => {
  it('handles rejected resume attempts without retry loops', async () => {
    vi.resetModules();
    const resumeAttempt = vi.fn().mockRejectedValue(new Error('Audio unlock denied'));
    class SuspendedAudioContext {
      state = 'suspended';
      resume = resumeAttempt;
    }

    vi.stubGlobal('window', { AudioContext: SuspendedAudioContext });

    try {
      const { audio } = await import('@/systems/AudioManager');
      audio.unlock();
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(resumeAttempt).toHaveBeenCalledTimes(1);

      audio.play('ui');
      await new Promise((resolve) => setTimeout(resolve, 0));
      await new Promise((resolve) => setTimeout(resolve, 10));
      expect(resumeAttempt).toHaveBeenCalledTimes(2);
    } finally {
      vi.unstubAllGlobals();
      vi.resetModules();
    }
  });
});
