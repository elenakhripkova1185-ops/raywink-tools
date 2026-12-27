import {getQuoteFromInputAmount,SwapMode} from "@meteora-ag/dynamic-bonding-curve-sdk";
import BN from "bn.js";
import {buildRaywinkCurve} from "./solana/curve";
import {DBC_BASE_FEE_BPS,INITIAL_BUY_MIN_LAMPORTS,INITIAL_BUY_MAX_LAMPORTS,DBC_SLIPPAGE_BPS} from "./presets";
export interface FirstBuyQuote {
  expectedTokensRaw: string;
  minimumTokensRaw: string;
  creatorFeeLamports: string;
  protocolFeeLamports: string;
  tradingFeeLamports: string;
}

export function quoteFirstBuy(
  initialBuyLamports: bigint,
  feeBps: number = DBC_BASE_FEE_BPS,
  config = buildRaywinkCurve(feeBps),
): FirstBuyQuote {
  if (
    initialBuyLamports < INITIAL_BUY_MIN_LAMPORTS ||
    initialBuyLamports > INITIAL_BUY_MAX_LAMPORTS ||
    feeBps !== DBC_BASE_FEE_BPS
  )
    throw new Error("Invalid Raywink first buy or fee.");
  const quote = getQuoteFromInputAmount({
    config,
    swapBaseForQuote: false,
    amountIn: new BN(initialBuyLamports.toString()),
    swapMode: SwapMode.ExactIn,
    slippageBps: DBC_SLIPPAGE_BPS,
    hasReferral: false,
    eligibleForFirstSwapWithMinFee: true,
  }) as unknown as {
    outputAmount: BN;
    minimumAmountOut?: BN;
    tradingFee: BN;
    protocolFee: BN;
    excludedFeeInputAmount: BN;
    includedFeeInputAmount: BN;
  };
  if (!quote.minimumAmountOut) {
    throw new Error("The DBC quote did not return a protected minimum output.");
  }
  return {
    expectedTokensRaw: quote.outputAmount.toString(),
    minimumTokensRaw: quote.minimumAmountOut.toString(),
    creatorFeeLamports: quote.tradingFee.toString(),
    protocolFeeLamports: quote.protocolFee.toString(),
    tradingFeeLamports: quote.excludedFeeInputAmount
      .sub(quote.includedFeeInputAmount)
      .abs()
      .toString(),
  };
}

