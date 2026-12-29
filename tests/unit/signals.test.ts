// @vitest-environment node
import {test,expect} from "vitest";
import {PublicKey} from "@solana/web3.js";
import {concentration,share} from "../../lib/signals";
import {fields} from "../../lib/report";
import {decodeProgram} from "../../lib/program-status";
const id=PublicKey.default;
const loader=new PublicKey("BPFLoaderUpgradeab1e11111111111111111111111");
test("concentration excludes recognized vaults and uses exact amounts",()=>{
 expect(share(1n,0n)).toBe("Unknown");
 expect(share(1n,100001n)).toBe("<0.01%");
 expect(share(9n,8n)).toBe("Unknown");
 expect(concentration([{address:loader,amount:"900"},{address:id,amount:"37"}],[String(loader)],1000n).topShare).toBe("3.70%");
});
test("reserve gap and migration state remain distinct",()=>{
 const raw={supplyRaw:"1",decimals:0,thresholdLamports:"201000000000",quoteReserveLamports:"200999999999"};
 expect(Object.fromEntries(fields(raw))["To graduation"]).toBe("0.000000001 SOL");
 expect(Object.fromEntries(fields({...raw,migrated:true}))["To graduation"]).toBe("Migrated");
});
test("verify the program-data link and distinguish unknown and immutable",()=>{
 const [pda]=PublicKey.findProgramAddressSync([id.toBuffer()],loader);
 const program={owner:loader,executable:true,data:Buffer.concat([Buffer.from([2,0,0,0]),pda.toBuffer()]),lamports:1};
 const data={...program,executable:false,data:Buffer.alloc(45)};
 data.data[0]=3;
 expect(decodeProgram(id,program,data).authority).toBe("None");
 data.data[12]=1;loader.toBuffer().copy(data.data,13);
 expect(decodeProgram(id,program,data).authority).toBe(String(loader));
 expect(decodeProgram(id,program,{...data,owner:id}).authority).toBe("Unknown");
 expect(decodeProgram(id,null,null).authority).toBe("Unknown");
});
