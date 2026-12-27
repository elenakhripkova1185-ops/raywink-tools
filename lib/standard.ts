import {buildRaywinkCurve} from "./solana/curve";
import {RAW_SUPPLY} from "./presets";
import {bpsToFeeNumerator,CollectFeeMode,DynamicBondingCurveClient,MigrationOption,TokenAuthorityOption,TokenType} from "@meteora-ag/dynamic-bonding-curve-sdk";
import {NATIVE_MINT} from "@solana/spl-token";
import {PublicKey} from "@solana/web3.js";
import BN from "bn.js";
type Config = NonNullable<Awaited<ReturnType<DynamicBondingCurveClient["state"]["getPoolConfig"]>>>;
export function matchesStandard(config:Config,creator:string,feeBps=200,quoteMint=NATIVE_MINT.toBase58()){
  if(quoteMint!==NATIVE_MINT.toBase58()) return false;
  const creatorKey = new PublicKey(creator);
  const expectedFee = bpsToFeeNumerator(feeBps);
  const supply = new BN(RAW_SUPPLY.toString());
  const expected = buildRaywinkCurve();
  const invalid =
    config.migrationFeeOption !== expected.migrationFeeOption ||
    config.migrationFeePercentage !== 0 || config.creatorMigrationFeePercentage !== 0 ||
    config.partnerLiquidityPercentage !== 0 || config.partnerPermanentLockedLiquidityPercentage !== 0 ||
    config.creatorLiquidityPercentage !== 0 || config.activationType !== expected.activationType ||
    config.enableFirstSwapWithMinFee !== 1 ||
    feeBps !== 200 ||
    !config.migrationQuoteThreshold.eq(expected.migrationQuoteThreshold) ||
    !config.sqrtStartPrice.eq(expected.sqrtStartPrice) ||
    config.creatorPermanentLockedLiquidityPercentage !== 100 ||
    config.poolFees.dynamicFee.initialized !== 0 ||
    config.poolFees.baseFee.baseFeeMode !==
      expected.poolFees.baseFee.baseFeeMode ||
    config.poolFees.baseFee.firstFactor !== 0 ||
    !config.poolFees.baseFee.secondFactor.isZero() ||
    !config.poolFees.baseFee.thirdFactor.isZero() ||
    expected.curve.some(
      (segment, i) =>
        !config.curve[i]?.sqrtPrice.eq(segment.sqrtPrice) ||
        !config.curve[i]?.liquidity.eq(segment.liquidity),
    ) ||
    config.curve
      .slice(expected.curve.length)
      .some((segment) => !segment.liquidity.isZero()) ||
    !config.quoteMint.equals(new PublicKey(quoteMint)) ||
    !config.feeClaimer.equals(creatorKey) ||
    !config.leftoverReceiver.equals(creatorKey) ||
    config.tokenType !== TokenType.Token2022 ||
    config.tokenDecimal !== 9 ||
    config.tokenUpdateAuthority !== TokenAuthorityOption.Immutable ||
    config.creatorTradingFeePercentage !== 100 ||
    config.poolCreationFee.toString() !== "0" ||
    config.transferFeeFlag !== 0 ||
    config.migrationOption !== MigrationOption.MET_DAMM_V2 ||
    config.collectFeeMode !== CollectFeeMode.QuoteToken ||
    !config.poolFees.baseFee.cliffFeeNumerator.eq(expectedFee) ||
    !config.preMigrationTokenSupply.eq(supply) ||
    !config.postMigrationTokenSupply.eq(supply);
  return !invalid;
}
