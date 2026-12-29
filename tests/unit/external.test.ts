// @vitest-environment node
import {expect,test} from "vitest";
import {PublicKey} from "@solana/web3.js";
import {NATIVE_MINT} from "@solana/spl-token";
import {DAMM_V2_PROGRAM_ID} from "@meteora-ag/dynamic-bonding-curve-sdk";
import {poolLock,validKey} from "../../lib/external";
test("pool identity, layout, pair and raw liquidity",()=>{
 const data=Buffer.alloc(1112), mint=new PublicKey(Buffer.alloc(32,7));
 const a={owner:DAMM_V2_PROGRAM_ID,executable:false,lamports:1,data,rentEpoch:0};
 expect(poolLock(null,mint)).toBe("Unavailable");
 expect(poolLock(a,mint)).toBe("Unsupported");
 data.set([241,154,109,4,17,177,109,188]);
 expect(poolLock(a,mint)).toBe("Mismatch");
 data.set(mint.toBuffer(),168);data.set(NATIVE_MINT.toBuffer(),200);
 data.writeBigUInt64LE(5n,552);data.writeBigUInt64LE(7n,360);
 expect(poolLock(a,mint)).toContain("5 permanent / 7 total");
 expect(poolLock({...a,owner:mint},mint)).toBe("Mismatch");
 expect(validKey(String(mint))).toBe(true);
 expect(validKey("0O")).toBe(false);
});
