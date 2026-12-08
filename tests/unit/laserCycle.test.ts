import { describe, expect, it } from 'vitest';
import { laserStateAt, validateLaserConfig } from '@/utils/laserCycle';

describe('laser cycle', () => {
  const config = { periodMs: 2400, activeMs: 900 };

  it('runs inactive, warning, and active intervals in each period', () => {
    expect(laserStateAt(0, config)).toBe('inactive');
    expect(laserStateAt(1149, config)).toBe('inactive');
    expect(laserStateAt(1150, config)).toBe('warning');
    expect(laserStateAt(1499, config)).toBe('warning');
    expect(laserStateAt(1500, config)).toBe('active');
    expect(laserStateAt(2399, config)).toBe('active');
    expect(laserStateAt(2400, config)).toBe('inactive');
  });

  it('requires positive integer timings and room for every state', () => {
    expect(validateLaserConfig(2400, 900)).toEqual({
      valid: true,
      config,
    });
    expect(validateLaserConfig(2400, 0).valid).toBe(false);
    expect(validateLaserConfig(1250, 900).valid).toBe(false);
    expect(validateLaserConfig('2400', 900).valid).toBe(false);
  });
});
