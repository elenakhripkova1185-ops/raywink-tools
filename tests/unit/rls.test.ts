// @vitest-environment node
import {expect,test} from "vitest";
import {PublicKey, type ParsedTransactionWithMeta} from "@solana/web3.js";
import {deriveDbcPoolAddress} from "@meteora-ag/dynamic-bonding-curve-sdk";
import {NATIVE_MINT} from "@solana/spl-token";
import {quoteFirstBuy} from "../../lib/quote";
import {allocationEvidence} from "../../lib/allocation";
import {DBC_PROGRAM_ID} from "../../lib/presets";
import vectors from "../../lib/rls-v1.json";
for(const [q,out,min,c,p] of vectors)test("RLS-1 "+q,()=>{
 const result=quoteFirstBuy(BigInt(q));
 expect(Object.values(result)).toEqual([out,min,c,p,String(BigInt(c)+BigInt(p))]);
});
const key=(i:number)=>new PublicKey(new Uint8Array(32).fill(i));
const creator=key(1),mint=key(2),config=key(3),dest=key(4),programId=new PublicKey(DBC_PROGRAM_ID);
const pool=deriveDbcPoolAddress(NATIVE_MINT,mint,config);
const target={mint:String(mint),creator:String(creator),pool:String(pool),config:String(config),initialBuyLamports:100000000n};
const init={programId,data:"initializeVirtualPoolWithToken2022",accounts:[config,key(6),creator,mint,NATIVE_MINT,pool]};
const swap={programId,data:"swap",accounts:[key(6),config,pool,key(5),dest,key(7),key(8),mint,NATIVE_MINT,creator,key(9),key(10),programId]};
const decode=(name:string)=>({name,data:{params:{amountIn:"100000000",minimumAmountOut:vectors[2][2]}}});
function verify(ix=[init,swap],owner=String(creator),value=vectors[2][1],available=true){
 const tx={transaction:{message:{instructions:ix,accountKeys:[{signer:true,pubkey:creator},{pubkey:dest}]}},meta:{err:null,preTokenBalances:[],postTokenBalances:available?[{owner,mint:String(mint),accountIndex:1,uiTokenAmount:{amount:value,decimals:9}}]:null}};
 return allocationEvidence(tx as unknown as ParsedTransactionWithMeta,target,{decode});
}
test("transaction-time allocation",()=>expect(verify()).toBe(BigInt(vectors[2][1])));
test("missing historical data",()=>expect(verify(undefined,undefined,undefined,false)).toBe("unavailable"));
test("wrong owner or insufficient credit",()=>{
 expect(verify(undefined,String(key(5)))).toBe("inconsistent");
 expect(verify(undefined,undefined,"1")).toBe("inconsistent");
});
test("wrong order and duplicate swaps",()=>{
 expect(verify([swap,init])).toBe("inconsistent");
 expect(verify([init,swap,swap])).toBe("inconsistent");
});
for(const i of [1,2,4,7,8,9,12])test("wrong swap account "+i,()=>{
 const accounts=swap.accounts.slice(); accounts[i]=key(22);
 expect(verify([init,{...swap,accounts}])).toBe("inconsistent");
});
