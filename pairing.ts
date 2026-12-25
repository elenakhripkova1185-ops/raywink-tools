export const SOL_PAIRING = {
  module: "pairing",
  version: 1,
  quoteMint: "So11111111111111111111111111111111111111112",
  symbol: "SOL",
  decimals: 9,
} as const;

export type MarketFilter = "all" | "sol";

export function resolvePairing(quoteMint: string) {
  return quoteMint === SOL_PAIRING.quoteMint ? SOL_PAIRING : null;
}
