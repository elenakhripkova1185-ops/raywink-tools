export const MINT_SEARCH_MS = 60_000;
export const MAX_MINT_SUFFIX_LENGTH = 3;
export const MINT_SUFFIX_PATTERN = new RegExp(
  `^[1-9A-HJ-NP-Za-km-z]{1,${MAX_MINT_SUFFIX_LENGTH}}$`,
);

export type MintSearchMessage =
  | { kind: "progress" | "timeout"; attempts: number }
  | { kind: "match"; attempts: number; secret: Uint8Array };
