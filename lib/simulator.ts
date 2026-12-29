import BN from "bn.js";
import {getMigrationThresholdPrice,swapQuote} from "@meteora-ag/dynamic-bonding-curve-sdk";
import {buildRaywinkCurve} from "./solana/curve";
import {TOTAL_SUPPLY,INITIAL_BUY_MIN_LAMPORTS,INITIAL_BUY_MAX_LAMPORTS} from "./presets";

const curve=buildRaywinkCurve();
if(curve.poolFees.dynamicFee) throw Error("Simulator requires fixed fees");
const config:Parameters<typeof swapQuote>[1]={
  ...curve, poolFees:{baseFee:curve.poolFees.baseFee,dynamicFee:{initialized:0,binStep:0,variableFeeControl:0}},
  migrationSqrtPrice:getMigrationThresholdPrice(curve.migrationQuoteThreshold,curve.sqrtStartPrice,curve.curve),
  enableFirstSwapWithMinFee:Number(curve.enableFirstSwapWithMinFee),quoteTokenFlag:0,transferFeeFlag:0,transferFeeBasisPoints:0
};
const threshold=BigInt(curve.migrationQuoteThreshold.toString());
export const start={sqrt:BigInt(curve.sqrtStartPrice.toString()),reserve:0n,tokens:0n,creator:0n,protocol:0n,count:0};
export const fdv=(sqrt:bigint)=>Number(sqrt*sqrt*TOTAL_SUPPLY)/2**128;
export function raw(text:string){
 if(!/^\d{1,10}(?:\.\d{1,9})?$/.test(text))throw Error("Use up to nine decimal places.");
 const [a,b=""]=text.split(".");
 return BigInt(a+b.padEnd(9,"0"));
}
export function step(prev:typeof start,buy:boolean,input:bigint){
 if(prev.reserve>=threshold)throw Error("Migration threshold reached. Reset to replay.");
 if(buy && (input<INITIAL_BUY_MIN_LAMPORTS||input>INITIAL_BUY_MAX_LAMPORTS)) throw Error("Buy between 0.01 and 10 SOL.");
 if(!buy&&(input<=0n||input>prev.tokens))throw Error("Sell only tokens held in this simulation.");
 const zero=new BN(0);
 const {outputAmount,actualInputAmount,tradingFee,protocolFee,nextSqrtPrice}=swapQuote(
   {poolState:{sqrtPrice:new BN(prev.sqrt.toString()),quoteReserve:new BN(prev.reserve.toString()),
    hasSwap:prev.count?1:0,activationPoint:zero,volatilityTracker:{volatilityAccumulator:zero}}},
   config,!buy,new BN(input.toString()),0,false,zero,!prev.count);
 const output=BigInt(outputAmount.toString());
 const creator=BigInt(tradingFee.toString()),protocol=BigInt(protocolFee.toString());
 const delta=buy?BigInt(actualInputAmount.toString()):-(output+creator+protocol);
 const reserve=prev.reserve+delta;
 if(output<=0n||reserve<0n||reserve>threshold)throw Error("Outside curve liquidity. Reduce the amount.");
 const sqrt=BigInt(nextSqrtPrice.toString());
 return {output,creator,protocol,impact:(fdv(sqrt)/fdv(prev.sqrt)-1)*100,
   state:{sqrt,reserve,tokens:prev.tokens+(buy?output:-input),creator:prev.creator+creator,
   protocol:prev.protocol+protocol,count:prev.count+1}};
}
