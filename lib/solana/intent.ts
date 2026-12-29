import { deriveDbcPoolAddress } from "@meteora-ag/dynamic-bonding-curve-sdk";
import { PublicKey, SystemProgram, Transaction } from "@solana/web3.js";
import { ASSOCIATED_TOKEN_PROGRAM_ID, getAssociatedTokenAddressSync, NATIVE_MINT, TOKEN_2022_PROGRAM_ID, TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { DBC_PROGRAM_ID } from "../presets";
import { quoteFirstBuy } from "../quote";

export type LaunchIntent = { payer: string } & (
  | {kind:"config"; config:string}
  | {kind:"pool"; config:string; mint:string; amount:bigint}
  | {kind:"claim"; pool:string; mint:string}
);

function check(ok:unknown): asserts ok {
  if (!ok) throw new Error("Unexpected transaction. Check your wallet and launch details before retrying.");
}

// SDK 2.0.0 direct DBC transactions only. Reject unrelated instructions.
export function inspectTransaction(tx:Transaction, intent:LaunchIntent) {
  const {payer,kind}=intent;
  check(tx.feePayer?.toBase58()===payer && tx.recentBlockhash);
  const owner=new PublicKey(payer);
  const sol=NATIVE_MINT.toBase58();
  const wrapped=getAssociatedTokenAddressSync(NATIVE_MINT,owner,true).toBase58();
  const mint=kind==="config" ? undefined : new PublicKey(intent.mint);
  const tokens=mint && getAssociatedTokenAddressSync(mint,owner,true,TOKEN_2022_PROGRAM_ID).toBase58();
  const pool=kind==="pool" ? deriveDbcPoolAddress(NATIVE_MINT,new PublicKey(intent.mint),new PublicKey(intent.config)).toBase58() : undefined;
  const seen=new Set<string>();
  const once=(step:string)=>{check(!seen.has(step)); seen.add(step);};
  for(const ix of tx.instructions){
    const a=ix.keys.map(k=>k.pubkey.toBase58());
    const data=ix.data;
    const code=Array.from(data.slice(0,8)).join(",");
    const u64=(offset:number)=>new DataView(data.buffer,data.byteOffset,data.byteLength).getBigUint64(offset,true);
    if(ix.programId.toBase58()===DBC_PROGRAM_ID){
      if(kind==="config"){
        once("config");
        check(code==="9,202,24,203,143,212,252,81" && data.length>8 && a[0]===intent.config && a[1]===payer && a[2]===payer && a[3]===sol && a[4]===payer);
      } else if(kind==="claim"){
        once("claim");
        check(code==="82,220,250,189,3,85,107,45" && a[1]===intent.pool && a[2]===tokens && a[3]===wrapped && a[6]===intent.mint && a[7]===sol && a[8]===payer);
        check(data.length===24 && u64(8)===0n && u64(16)===18446744073709551615n);
      } else if(code==="169,118,51,78,145,110,220,155"){
        once("initialize");
        check(a[0]===intent.config && a[2]===payer && a[3]===intent.mint && a[4]===sol && a[5]===pool && a[8]===payer);
      } else {
        once("pool");
        check(code==="248,198,158,145,225,117,135,200" && seen.has("initialize") && seen.has("sync"));
        check(a[1]===intent.config && a[2]===pool && a[3]===wrapped && a[4]===tokens && a[7]===intent.mint && a[8]===sol && a[9]===payer && a[12]===DBC_PROGRAM_ID);
        check(data.length===24 && u64(8)===intent.amount && String(u64(16))===quoteFirstBuy(intent.amount).minimumTokensRaw);
      }
    } else if(ix.programId.equals(ASSOCIATED_TOKEN_PROGRAM_ID)){
      check(kind!=="config" && (data.length===0 || (data.length===1 && data[0]===1)));
      check(a[0]===payer && a[2]===payer && (a[3]===sol ? a[1]===wrapped : a[3]===intent.mint && a[1]===tokens));
      once("ata-"+a[1]);
    } else if(ix.programId.equals(SystemProgram.programId)){
      once("wrap");
      check(kind==="pool" && a[0]===payer && a[1]===wrapped && data.length===12 && data.slice(0,4).join(",")==="2,0,0,0" && u64(4)===intent.amount);
    } else {
      check(ix.programId.equals(TOKEN_PROGRAM_ID) && a[0]===wrapped && data.length===1);
      if(data[0]===17){
        once("sync");
        check(seen.has("wrap"));
      } else {
        once("unwrap");
        check(data[0]===9 && seen.has(kind) && kind!=="config" && a[1]===payer && a[2]===payer);
      }
    }
  }
  check(seen.has(kind));
  const msg=tx.compileMessage();
  const signers=msg.accountKeys.slice(0,msg.header.numRequiredSignatures).map(k=>k.toBase58());
  check(signers[0]===payer && (kind==="claim" ? signers.length===1 :
    signers.length===2 && signers[1]===(kind==="config"?intent.config:intent.mint)));
  return Array.from(tx.serializeMessage());
}

export function verifySignedMessage(tx:Transaction, expected:readonly number[]){
  const bytes=tx.serializeMessage();
  check(bytes.length===expected.length && bytes.every((x,i)=>x===expected[i]) && tx.verifySignatures());
}
