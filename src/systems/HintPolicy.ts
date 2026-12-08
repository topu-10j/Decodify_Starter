export interface HintGatewayPolicy {
  development: boolean;
  secureGatewayEnabled: boolean;
  gatewayBaseUrl?: string;
}

/** Static builds stay offline unless a secure gateway is explicitly configured. */
export function liveHintsAllowed(policy: HintGatewayPolicy): boolean {
  if (policy.development) return true;
  return policy.secureGatewayEnabled && Boolean(policy.gatewayBaseUrl?.trim());
}
