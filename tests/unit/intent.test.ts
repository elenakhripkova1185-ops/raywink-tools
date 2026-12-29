// @vitest-environment node
import { expect, test, vi } from "vitest";
import { Connection, Keypair, PublicKey, SystemProgram, Transaction } from "@solana/web3.js";
import { DynamicBondingCurveClient } from "@meteora-ag/dynamic-bonding-curve-sdk";
import { NATIVE_MINT, TOKEN_PROGRAM_ID } from "@solana/spl-token";
import {prepareDbcConfig,prepareDbcPool,prepareCreatorFeeClaim,buildRaywinkCurve,assertPrepared} from "../../lib/solana/client";
import {inspectTransaction,verifySignedMessage} from "../../lib/solana/intent";

// Synthetic RPC data, real SDK instruction builders. No endpoint or live signer.
test("config, first buy and creator claim preserve direct wallet intent",async()=>{
  const wallet=Keypair.generate(), payer=wallet.publicKey.toBase58(), amount=10000000n;
  const connection=new Connection("http://127.0.0.1:1");
  const nativeData=Buffer.alloc(82);
  nativeData[44]=9;
  nativeData[45]=1;
  Object.assign(connection,{
    getEpochInfo:async()=>({epoch:1}),
    getLatestBlockhashAndContext:async()=>({context:{slot:1},value:{blockhash:PublicKey.default.toBase58(),lastValidBlockHeight:10}}),
    simulateTransaction:async()=>({value:{err:null,preBalances:[1],postBalances:[1]}}),
    getAccountInfo:async(k:PublicKey)=>k.equals(NATIVE_MINT)?{owner:TOKEN_PROGRAM_ID,data:nativeData}:null,
    getMultipleAccountsInfo:async(keys:PublicKey[])=>keys.map(()=>null)
  });
  const base={connection,walletPublicKey:wallet.publicKey,initialBuyLamports:amount};
  const a=await prepareDbcConfig(base), config=a.configAddress, mint=a.baseMintKeypair.publicKey.toBase58(), pool=a.poolAddress;
  const ci={payer,kind:"config",config} as const;
  assertPrepared(a.transaction);
  const expected=inspectTransaction(a.transaction,ci);
  a.transaction.partialSign(wallet);
  verifySignedMessage(a.transaction,expected);
  a.transaction.recentBlockhash=mint;
  expect(()=>verifySignedMessage(a.transaction,expected)).toThrow();
  a.transaction.instructions[0].keys[1].pubkey=new PublicKey(mint);
  expect(()=>assertPrepared(a.transaction)).toThrow();
  expect(()=>inspectTransaction(a.transaction,ci)).toThrow();
  const proto=Object.getPrototypeOf(new DynamicBondingCurveClient(connection,"confirmed").state);
  const curve={...buildRaywinkCurve(200),quoteMint:NATIVE_MINT,quoteTokenFlag:0,tokenType:1};
  vi.spyOn(proto,"getPoolConfig").mockResolvedValue(curve);
  vi.spyOn(proto,"getPoolConfigWithKind").mockResolvedValue({poolConfig:curve,transferHookConfig:null});
  vi.spyOn(proto,"getPoolWithKind").mockResolvedValue({virtualPool:{poolState:{baseMint:new PublicKey(mint),config:new PublicKey(config),baseVault:new PublicKey(mint),quoteVault:new PublicKey(config)}}});
  try{
    const b=await prepareDbcPool({...base,configAddress:config,baseMintKeypair:a.baseMintKeypair,name:"Offline",symbol:"OFF",uri:"https://example.invalid/token"});
    const pi={payer,kind:"pool",mint,config,amount} as const;
    const original=inspectTransaction(b.transaction,pi);
    expect(()=>inspectTransaction(b.transaction,{...pi,amount:amount+1n})).toThrow();
    const swap=b.transaction.instructions.find(ix=>ix.data[0]===248)!;
    swap.data[16]^=1;
    expect(()=>inspectTransaction(b.transaction,pi)).toThrow();
    swap.data[16]^=1;
    b.transaction.partialSign(wallet);
    const restored=Transaction.from(b.transaction.serialize());
    verifySignedMessage(restored,original);
    expect(inspectTransaction(restored,pi)).toEqual(original);
    restored.add(SystemProgram.transfer({fromPubkey:wallet.publicKey,toPubkey:new PublicKey(mint),lamports:1}));
    expect(()=>inspectTransaction(restored,pi)).toThrow();
    const c=await prepareCreatorFeeClaim({...base,poolAddress:pool});
    const claim={payer,kind:"claim",pool,mint} as const;
    inspectTransaction(c.transaction,claim);
    expect(()=>inspectTransaction(c.transaction,{...claim,payer:mint})).toThrow();
    const ix=c.transaction.instructions.find(i=>i.data[0]===82)!;
    ix.keys[3].pubkey=new PublicKey(mint);
    expect(()=>inspectTransaction(c.transaction,claim)).toThrow();
  } finally { vi.restoreAllMocks(); }
});
