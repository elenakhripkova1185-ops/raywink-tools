import {Connection,PublicKey} from "@solana/web3.js";
import {createDbcProgram, DynamicBondingCurveClient} from "@meteora-ag/dynamic-bonding-curve-sdk";
import {allocationEvidence, type Decoder, type LaunchTarget} from "./lib/allocation";
import {matchesStandard} from "./lib/standard";
import {DBC_PROGRAM_ID} from "./lib/presets";

export async function inspectAllocation(connection:Connection, signature:string, target:LaunchTarget){
  const commitment="finalized";
  if(await connection.getGenesisHash()!=="5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d") throw Error("Expected mainnet");
  const tx=await connection.getParsedTransaction(signature,{commitment,maxSupportedTransactionVersion:0});
  if(!tx) return {status:"unavailable"};
  const output=allocationEvidence(tx,target,createDbcProgram(connection).coder.instruction as unknown as Decoder);
  if(typeof output!=="bigint")return {status:output};
  const [configAccount,poolAccount]=await connection.getMultipleAccountsInfo([new PublicKey(target.config),new PublicKey(target.pool)],commitment);
  if(!poolAccount || !configAccount)return {status:"unavailable"};
  if([poolAccount,configAccount].some(a=>a.owner.toBase58()!==DBC_PROGRAM_ID))return {status:"inconsistent"};
  const client=new DynamicBondingCurveClient(connection,commitment);
  const cfg=await client.state.getPoolConfig(target.config);
  const state=(await client.state.getPool(target.pool))?.poolState;
  if(!cfg||!state)return {status:"unavailable"};
  if(!matchesStandard(cfg,target.creator)||String(state.creator)!==target.creator||String(state.config)!==target.config||String(state.baseMint)!==target.mint)return {status:"inconsistent"};
  return {status:"allocation-matched",commitment,slot:tx.slot,outputRaw:String(output)};
}
