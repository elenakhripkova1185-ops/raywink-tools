export const TOTAL_SUPPLY = 1_000_000_000n;
export const TOKEN_DECIMALS = 9;
export const RAW_SUPPLY = TOTAL_SUPPLY * 10n ** BigInt(TOKEN_DECIMALS);
export const INITIAL_BUY_MIN_LAMPORTS = 10_000_000n;
export const INITIAL_BUY_DEFAULT_LAMPORTS = 100_000_000n;
export const INITIAL_BUY_MAX_LAMPORTS = 10_000_000_000n;
export const NEW_DBC_FEE_BPS = [200] as const;
export const SUPPORTED_DBC_FEE_BPS = NEW_DBC_FEE_BPS;
export type DbcFeeBps = (typeof SUPPORTED_DBC_FEE_BPS)[number];
export const DEFAULT_DBC_FEE_BPS = 200;
export const DBC_BASE_FEE_BPS = DEFAULT_DBC_FEE_BPS;
export const DBC_MIGRATION_SUPPLY_PERCENT = 20;
export const DBC_MIGRATION_QUOTE_THRESHOLD = 201;
export const DBC_SLIPPAGE_BPS = 100;
export const DBC_PROGRAM_ID = "dbcij3LWUppWqq96dh6gJWwBifmcGfLSB5D4DuSMaqN";

export function isDbcFeeBps(value: number): value is DbcFeeBps {
  return SUPPORTED_DBC_FEE_BPS.includes(value as DbcFeeBps);
}
