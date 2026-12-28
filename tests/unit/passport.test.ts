import {expect,test} from "vitest";
import {PublicKey,type Connection} from "@solana/web3.js";
import {checkSnapshot,readDevnetSample,inspectPassport} from "../../passport";
import {DEVNET_GENESIS} from "../../registry";
import sample from "../../lib/devnet.json";
const data=Buffer.from(sample.registry.dataBase64,"base64");
const rpc=(hash:string,account:unknown)=>({getGenesisHash:async()=>hash,getAccountInfo:async()=>account} as unknown as Connection);
test("archived record and counterexamples",()=>{
 expect(checkSnapshot(data)).toBe("snapshot-matched");
 expect(checkSnapshot(null)).toBe("unavailable");
 const changed=Buffer.from(data);
 changed[74]^=1;
 expect(checkSnapshot(changed)).toBe("inconsistent");
});
test("separate clusters and validate owner",async()=>{
 const c=rpc(DEVNET_GENESIS,{data,owner:new PublicKey(sample.registry.program)});
 expect(await readDevnetSample(c)).toBe("snapshot-matched");
 expect(await readDevnetSample(rpc("other",null))).toBe("wrong-network");
 expect(await readDevnetSample(rpc(DEVNET_GENESIS,null))).toBe("unavailable");
 expect(await readDevnetSample(rpc(DEVNET_GENESIS,{data,owner:new PublicKey(sample.pool)}))).toBe("inconsistent");
 await expect(inspectPassport(c,sample)).rejects.toThrow("Expected mainnet");
 await expect(inspectPassport(c,{...sample,network:"mainnet"})).rejects.toThrow("Expected mainnet");
});
