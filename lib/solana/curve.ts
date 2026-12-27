import {
  ActivationType,
  BaseFeeMode,
  buildCurveWithTwoSegments,
  CollectFeeMode,
  MigrationFeeOption,
  MigrationOption,
  TokenAuthorityOption,
  TokenDecimal,
  TokenType,
} from "@meteora-ag/dynamic-bonding-curve-sdk";
import {
  DBC_BASE_FEE_BPS,
  DBC_MIGRATION_QUOTE_THRESHOLD,
  DBC_MIGRATION_SUPPLY_PERCENT,
  isDbcFeeBps,
  TOTAL_SUPPLY,
} from "../presets";

export function buildRaywinkCurve(feeBps: number = DBC_BASE_FEE_BPS) {
  if (!isDbcFeeBps(feeBps)) {
    throw new Error("The selected trading fee is not supported.");
  }
  return buildCurveWithTwoSegments({
    token: {
      tokenType: TokenType.Token2022,
      tokenBaseDecimal: TokenDecimal.NINE,
      tokenQuoteDecimal: 9,
      tokenAuthorityOption: TokenAuthorityOption.Immutable,
      totalTokenSupply: Number(TOTAL_SUPPLY),
      // Reserve 10,000 raw units to cover SDK migration rounding.
      leftover: 0.00001,
    },
    fee: {
      baseFeeParams: {
        baseFeeMode: BaseFeeMode.FeeSchedulerLinear,
        feeSchedulerParam: {
          startingFeeBps: feeBps,
          endingFeeBps: feeBps,
          numberOfPeriod: 0,
          totalDuration: 0,
        },
      },
      dynamicFeeEnabled: false,
      collectFeeMode: CollectFeeMode.QuoteToken,
      creatorTradingFeePercentage: 100,
      poolCreationFee: 0,
      enableFirstSwapWithMinFee: true,
    },
    migration: {
      migrationOption: MigrationOption.MET_DAMM_V2,
      migrationFeeOption: MigrationFeeOption.FixedBps25,
      migrationFee: {
        feePercentage: 0,
        creatorFeePercentage: 0,
      },
    },
    liquidityDistribution: {
      partnerLiquidityPercentage: 0,
      partnerPermanentLockedLiquidityPercentage: 0,
      creatorLiquidityPercentage: 0,
      creatorPermanentLockedLiquidityPercentage: 100,
    },
    lockedVesting: {
      totalLockedVestingAmount: 0,
      numberOfVestingPeriod: 0,
      cliffUnlockAmount: 0,
      totalVestingDuration: 0,
      cliffDurationFromMigrationTime: 0,
    },
    activationType: ActivationType.Timestamp,
    percentageSupplyOnMigration: DBC_MIGRATION_SUPPLY_PERCENT,
    initialMarketCap: 82,
    migrationMarketCap:
      (DBC_MIGRATION_QUOTE_THRESHOLD * 100) / DBC_MIGRATION_SUPPLY_PERCENT,
  });
}
