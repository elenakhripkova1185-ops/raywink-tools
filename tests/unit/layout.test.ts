// @vitest-environment node
import {test,expect} from "vitest";
import {Connection} from "@solana/web3.js";
import {createDbcProgram} from "@meteora-ag/dynamic-bonding-curve-sdk";
import BN from "bn.js";
import {buildRaywinkCurve} from "../../lib/solana/curve";
import {valueOpening} from "../../lib/valuation";
test("SDK account positions and exact input payload",()=>{
 const program=createDbcProgram(new Connection("http://127.0.0.1:8899"));
 const swap=program.idl.instructions.find(i=>i.name==="swap")!;
 expect(swap.accounts.slice(1,10).map(a=>a.name)).toEqual(["config","pool","inputTokenAccount","outputTokenAccount","baseVault","quoteVault","baseMint","quoteMint","payer"]);
 const init=program.idl.instructions.find(i=>i.name==="initializeVirtualPoolWithToken2022")!;
 expect(init.accounts[5].name).toBe("pool");
 const coder=program.coder.instruction;
 const raw=coder.encode("swap",{params:{amountIn:new BN(100000000),minimumAmountOut:new BN("1182228642328173")}});
 expect(String(coder.decode(raw).data.params.amountIn)).toBe("100000000");
});
test("immutable numerical reference",()=>{
 const c=buildRaywinkCurve();
 expect(c.sqrtStartPrice.toString()).toBe("5282343616948537");
 expect(c.curve.map(p=>[String(p.sqrtPrice),String(p.liquidity)])).toEqual([["7225546077031099","7922244494054355604900000000000000"],["18492803431484993","4704093382577716868000000000000000"]]);
 expect(valueOpening({price:"50",bid:"50",time:new Date(0).toISOString()},0).openingUsd).toBe(4099.99);
});
