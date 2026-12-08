export const LASER_WARNING_MS = 350;

export type LaserState = 'warning' | 'active' | 'inactive';

export interface LaserConfig {
  periodMs: number;
  activeMs: number;
}

export type LaserConfigValidation =
  { valid: true; config: LaserConfig } | { valid: false; message: string };

function isPositiveSafeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

export function validateLaserConfig(periodMs: unknown, activeMs: unknown): LaserConfigValidation {
  if (!isPositiveSafeInteger(periodMs)) {
    return { valid: false, message: '`periodMs` must be a positive safe integer' };
  }
  if (!isPositiveSafeInteger(activeMs)) {
    return { valid: false, message: '`activeMs` must be a positive safe integer' };
  }
  if (periodMs - activeMs <= LASER_WARNING_MS) {
    return {
      valid: false,
      message: '`periodMs` must leave time for warning and inactive states after `activeMs`',
    };
  }

  return { valid: true, config: { periodMs, activeMs } };
}

export function laserStateAt(elapsedMs: number, config: LaserConfig): LaserState {
  const position = ((elapsedMs % config.periodMs) + config.periodMs) % config.periodMs;
  const inactiveMs = config.periodMs - config.activeMs - LASER_WARNING_MS;

  if (position < inactiveMs) return 'inactive';
  if (position < inactiveMs + LASER_WARNING_MS) return 'warning';
  return 'active';
}
