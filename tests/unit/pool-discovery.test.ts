// @vitest-environment node
import {test,expect,vi} from "vitest";
import {Connection,PublicKey} from "@solana/web3.js";
import {discoverPool} from "../../lib/pool-discovery";
import {DBC_PROGRAM_ID} from "../../lib/presets";
test("sample hints skip both scans and discovery filters owner and discriminator",async()=>{
 const owner=new PublicKey(DBC_PROGRAM_ID);
 const data=Buffer.from([213,224,5,209,98,69,119,92]);
 const valid={data,executable:false,owner,lamports:1,rentEpoch:0};
 const scan=vi.fn(async()=>[
  {account:{...valid,owner:PublicKey.default},pubkey:PublicKey.default},
  {account:{...valid,data:Buffer.alloc(8)},pubkey:PublicKey.default},
  {account:valid,pubkey:owner}
 ]);
 const rpc={getProgramAccounts:scan} as unknown as Connection;
 for(const m of ["8sFygmbxADqGXwcPUn9QavtenxXXLcNg5XVhXEvSTS2F","8cdN2ZTocs4xHrT1udHK3rxP2SML2ULzyR5Apb4jQhF3"]){
   expect(await discoverPool(rpc,m)).toBeInstanceOf(PublicKey);
 }
 expect(scan).not.toHaveBeenCalled();
 const mint=PublicKey.default.toBase58();
 expect(await discoverPool(rpc,mint)).toEqual(owner);
 expect(scan).toHaveBeenCalledTimes(1);
 expect(scan).toHaveBeenCalledWith(owner,{commitment:"finalized",dataSlice:{offset:0,length:8},filters:[{memcmp:{offset:136,bytes:mint}}]});
});

import {creationCandidate} from "../../lib/pool-discovery";
import {poolLock} from "../../lib/external";
import {deriveDbcPoolAddress,deriveDammV2PoolAddress,DAMM_V2_MIGRATION_FEE_ADDRESS} from "@meteora-ag/dynamic-bonding-curve-sdk";
import {NATIVE_MINT} from "@solana/spl-token";
import archive from "../fixtures/mainnet-pools.json";

test("20 recorded DBC accounts with two migration states match derived pool addresses",()=>{
 expect(new Set(archive.pools.map(p=>p.pool)).size).toBe(20);
 expect(archive.pools.filter(p=>p.migrated).length).toBe(10);
 for(const p of archive.pools){
  const data=Buffer.from(p.data,"base64");
  expect(data.length).toBe(424);
  expect(data.subarray(0,8).equals(Buffer.from([213,224,5,209,98,69,119,92]))).toBe(true);
  const mint=new PublicKey(data.subarray(136,168)),config=new PublicKey(data.subarray(72,104));
  expect(mint.toBase58()).toBe(p.mint);
  expect(config.toBase58()).toBe(p.config);
  expect(p.quote).toEqual(NATIVE_MINT.toBase58());
  expect(data[305]).toBe(p.migrated);
  expect(deriveDbcPoolAddress(NATIVE_MINT,mint,config).toBase58()).toBe(p.pool);
 }
});
test("recorded DAMM v2 accounts match supported migration configs and liquidity bounds",()=>{
 archive.locks.forEach((l,i)=>{
  const mint=new PublicKey(archive.pools[i].mint);
  const a={owner:new PublicKey(l.owner),executable:false,data:Buffer.from(l.data,"base64"),lamports:1,rentEpoch:0};
  expect(DAMM_V2_MIGRATION_FEE_ADDRESS.some(c=>deriveDammV2PoolAddress(c,mint,NATIVE_MINT).toBase58()===l.key)).toBe(true);
  expect(poolLock(a,mint)).toContain("permanent /");
  expect(poolLock(a,PublicKey.default)).toBe("Mismatch");
  a.data.fill(0,360,376);
  expect(poolLock(a,mint)).toBe("Inconclusive liquidity");
 });
});
test("never assume the last item on a full history page was the creation",async()=>{
 const rpc=(rows:unknown[])=>({getSignaturesForAddress:async()=>rows} as unknown as Connection);
 expect((await creationCandidate(rpc(Array(256).fill({err:null,signature:"later"})),PublicKey.default)).candidate).toBe("");
 expect((await creationCandidate(rpc([{err:null,signature:"new"},{err:null,signature:"old"},{err:{},signature:"bad"}]),PublicKey.default)).candidate).toBe("old");
 expect((await creationCandidate(rpc([]),PublicKey.default)).candidate).toBe("");
});

test("history cursors preserve oldest success and refuse a truncated search",async()=>{
 const pages=vi.fn(async(_k:PublicKey,opt:{before?:string})=>opt.before?[{signature:"first",err:null}]:Array(256).fill({signature:"cursor",err:null}));
 const rpc={getSignaturesForAddress:pages} as unknown as Connection;
 expect((await creationCandidate(rpc,PublicKey.default,2)).candidate).toBe("first");
 expect(pages.mock.calls[1][1].before).toBe("cursor");
 let counter=0; const endless=vi.fn(async()=>Array(256).fill({signature:String(++counter),err:null}));
 expect((await creationCandidate({getSignaturesForAddress:endless},PublicKey.default,100)).candidate).toBe("");
 expect(endless).toHaveBeenCalledTimes(4);
});
