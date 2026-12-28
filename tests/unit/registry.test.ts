import { test, expect } from "vitest";
import { PublicKey } from "@solana/web3.js";
import { DEVNET_CANDIDATE as p, registerLaunchInstruction as build, decodeLaunchRecord as decode, launchRecordAddress } from "../../registry";
const [c,m,k,q] = [1,2,3,4].map(i=>new PublicKey(Buffer.alloc(32,i)));
const [address,bump] = launchRecordAddress(p,m);
test("Anchor account order, signer, buy bounds and little-endian encoding",()=>{
  for (const buy of [10000000n,10000000000n]) {
    const ix = build(p,c,m,k,q,buy);
    expect(ix.keys.slice(0,5).map(x=>x.pubkey)).toEqual([c,m,k,q,address]);
    expect(ix.keys.map(x=>x.isSigner)).toEqual([true,false,false,false,false,false]);
    expect(ix.data.readBigUInt64LE(8)).toBe(buy);
  }
  for (const buy of [9999999n,10000000001n]) expect(()=>build(p,c,m,k,q,buy)).toThrow();
});
test("record snapshot and rejection of malformed accounts",()=>{
  const data = Buffer.alloc(171);
  data.set([146,240,197,204,6,6,87,75,1,bump]);
  [c,m,k,q].forEach((x,i)=>data.set(x.toBytes(),10+32*i));
  data.writeBigUInt64LE(10n**18n,138);
  data.writeBigUInt64LE(10000000n,146);
  data.writeBigInt64LE(-1n,162);
  const a = {owner:p,data,executable:false,lamports:1,rentEpoch:0};
  expect(decode(p,m,address,a)).toMatchObject({creator:c,config:k,pool:q,registeredAt:-1n,declaredBuyLamports:10000000n});
  for(const i of [0,8,9,42,138,153,170]){
    const bad=Buffer.from(data); bad[i]^=255;
    expect(()=>decode(p,m,address,{...a,data:bad})).toThrow();
  }
  expect(()=>decode(p,m,address,{...a,owner:q})).toThrow();
  expect(()=>decode(p,m,q,a)).toThrow();
});
