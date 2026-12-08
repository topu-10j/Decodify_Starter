import type { Theme, ThemeName } from '@/types';

/**
 * Visual themes. A level picks one with `"theme": "cave"`.
 *
 * Colours are plain numbers so you can pass them straight to Phaser.
 * Add a theme here and it is instantly usable in any level JSON.
 */
export const THEMES: Record<ThemeName, Theme> = {
  // TODO(workshop): add your own theme here (challenge 7).
  meadow: {
    sky: 0x080b18,
    hillFar: 0x101b33,
    hillNear: 0x162747,
    cloud: 0x00e5ff,
    accent: 0x39ff88,
  },
  cave: {
    sky: 0x080b18,
    hillFar: 0x21113a,
    hillNear: 0x3b174d,
    cloud: 0xff3864,
    accent: 0x00e5ff,
  },
  neon: {
    sky: 0x071426,
    hillFar: 0x102d49,
    hillNear: 0x164b63,
    cloud: 0x2de2e6,
    accent: 0x8b5cf6,
  },
  dusk: {
    sky: 0x140b24,
    hillFar: 0x29154a,
    hillNear: 0x4a1e65,
    cloud: 0x9b5cff,
    accent: 0xff3864,
  },
};

export function resolveTheme(name?: string): Theme {
  if (name && name in THEMES) return THEMES[name as ThemeName];
  return THEMES.meadow;
}
