import { describe, expect, it } from 'vitest';
import { liveHintsAllowed } from '@/systems/HintPolicy';

describe('live hint gateway policy', () => {
  it('allows the local development gateway', () => {
    expect(
      liveHintsAllowed({
        development: true,
        secureGatewayEnabled: false,
      }),
    ).toBe(true);
  });

  it('keeps static deployments offline without an explicit secure gateway', () => {
    expect(
      liveHintsAllowed({
        development: false,
        secureGatewayEnabled: false,
        gatewayBaseUrl: '/llm/v1',
      }),
    ).toBe(false);
    expect(
      liveHintsAllowed({
        development: false,
        secureGatewayEnabled: true,
      }),
    ).toBe(false);
  });

  it('allows a static deployment only with explicit gateway opt-in and URL', () => {
    expect(
      liveHintsAllowed({
        development: false,
        secureGatewayEnabled: true,
        gatewayBaseUrl: 'https://gateway.example/api/llm',
      }),
    ).toBe(true);
  });
});
