// @vitest-environment node
import {test,expect} from "vitest";
import {PublicKey} from "@solana/web3.js";
import {decodeLaunchRecord, DEVNET_CANDIDATE} from "../../registry";
import snapshot from "../../lib/self-managed.json";
test("finalized self-managed Devnet record decodes independently of 0tx",()=>{
 expect(snapshot.program).toBe(String(DEVNET_CANDIDATE));
 const record=decodeLaunchRecord(DEVNET_CANDIDATE,new PublicKey(snapshot.mint),new PublicKey(snapshot.record),
 {owner:DEVNET_CANDIDATE,executable:false,lamports:0,data:Buffer.from(snapshot.dataBase64,"base64")});
 for(const key of ["creator","config","pool"] as const)expect(String(record[key])).toBe(snapshot[key]);
 expect(String(record.registeredSlot)).toBe(snapshot.slot);
 expect(String(record.declaredBuyLamports)).toBe(snapshot.declaredBuyLamports);
});
