import type { ParsedTransactionWithMeta } from "@solana/web3.js";
import { PublicKey } from "@solana/web3.js";
import { NATIVE_MINT, TOKEN_2022_PROGRAM_ID } from "@solana/spl-token";
import { deriveDbcPoolAddress } from "@meteora-ag/dynamic-bonding-curve-sdk";
import { DBC_PROGRAM_ID } from "./presets";
import { quoteFirstBuy } from "./quote";

export type LaunchTarget = {mint:string; config:string; pool:string; creator:string; initialBuyLamports:bigint};
export type Decoder = {decode(data:string, encoding:"base58"): {name:string;data:unknown}|null};

// Scope: Raywink's direct, unwrapped Token-2022 create + swap transaction.
export function allocationEvidence(tx:ParsedTransactionWithMeta, target:LaunchTarget, coder:Decoder) {
  const {mint,config,pool,creator,initialBuyLamports:q}=target;
  const meta=tx.meta;
  if (!meta || !meta.postTokenBalances || !meta.preTokenBalances) return "unavailable";
  if (meta.err || !tx.transaction.message.accountKeys.some(k=>k.signer && k.pubkey.toBase58()===creator)) return "inconsistent";
  if (deriveDbcPoolAddress(NATIVE_MINT,new PublicKey(mint),new PublicKey(config)).toBase58()!==pool) return "inconsistent";
  const quote=quoteFirstBuy(q);
  let initialized=false, received=0n;
  for(const ix of tx.transaction.message.instructions){
    if(ix.programId.toBase58()!==DBC_PROGRAM_ID) continue;
    if(!("data" in ix)) return "unavailable";
    const decoded=coder.decode(ix.data,"base58");
    if(!decoded) return "unavailable";
    const name=decoded.name.replaceAll("_","").toLowerCase();
    const a=ix.accounts.map(x=>x.toBase58());
    if(name==="initializevirtualpoolwithtoken2022"){
      if(initialized || a[0]!==config || a[2]!==creator || a[3]!==mint || a[4]!==NATIVE_MINT.toBase58() || a[5]!==pool) return "inconsistent";
      initialized=true;
      continue;
    }
    if(name!=="swap" || !initialized || received || a[1]!==config || a[2]!==pool || a[7]!==mint || a[8]!==NATIVE_MINT.toBase58() || a[9]!==creator || a[12]!==DBC_PROGRAM_ID) return "inconsistent";
    const params=(decoded.data as {params?:{amountIn:unknown;minimumAmountOut:unknown}})?.params;
    if(String(params?.amountIn)!==String(q) || String(params?.minimumAmountOut)!==quote.minimumTokensRaw) return "inconsistent";
    const index=tx.transaction.message.accountKeys.findIndex(k=>k.pubkey.toBase58()===a[4]);
    if(index<0) return "inconsistent";
    const post=meta.postTokenBalances.find(b=>b.accountIndex===index);
    if(!post?.owner) return "unavailable";
    if(post.owner!==creator || post.mint!==mint || post.uiTokenAmount.decimals!==9 || (post.programId && post.programId!==TOKEN_2022_PROGRAM_ID.toBase58())) return "inconsistent";
    const pre=meta.preTokenBalances.find(b=>b.accountIndex===index);
    if(pre && pre.mint!==mint) return "inconsistent";
    received=BigInt(post.uiTokenAmount.amount)-BigInt(pre?.uiTokenAmount.amount??0);
    if(received<BigInt(quote.minimumTokensRaw)) return "inconsistent";
  }
  return received>0n ? received : "inconsistent";
}
