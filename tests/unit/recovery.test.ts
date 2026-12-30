import {test,expect} from "vitest";
import {expiredDraft,unsignedDraft,requireAbsentTarget} from "../../lib/solana/recovery";
test("only unused drafts expire on reopening",()=>{
 const draft={phase:"draft",createdAt:1};
 expect(expiredDraft(draft,86400001)).toBe(true);
 expect(expiredDraft(draft,86400000)).toBe(false);
 expect(expiredDraft({phase:"draft"},90000000)).toBe(false);
 for(const status of [{pending:{}},{configSignature:"signed"},{poolSignature:"pending"},{phase:"config_created"},{phase:"pool_submitted"}]){
   expect(unsignedDraft({...draft,...status})).toBe(false);
   expect(expiredDraft({...draft,...status},90000000)).toBe(false);
 }
});

test("an expired signature alone never authorizes a replacement",async()=>{
 await expect(requireAbsentTarget("A","B",async()=>null)).rejects.toThrow("original creator");
 await expect(requireAbsentTarget("A","A",async()=>({}))).rejects.toThrow("already exists");
 await expect(requireAbsentTarget("A","A",async()=>{throw Error("offline")})).rejects.toThrow("offline");
 await expect(requireAbsentTarget("A","A",async()=>null)).resolves.toBeUndefined();
});

import {deliverOnce,signForCreator} from "../../lib/solana/recovery";

test("interrupted prompts never deliver a signed result to the next account",async()=>{
 let wallet:string|undefined="A";
 const current=()=>wallet;
 await expect(signForCreator("A",current,async()=>{throw Error("cancelled")})).rejects.toThrow("cancelled");
 for(const next of [undefined,"B"]){
   wallet="A";
   await expect(signForCreator("A",current,async()=>{wallet=next;return "signed"})).rejects.toThrow("original creator");
 }
 wallet="A";
 expect(await signForCreator("A",current,async()=>"signed")).toBe("signed");
});

function setup(){
 let sends=0;
 const ops:Parameters<typeof deliverOnce>[1]={
   creator:"A",current:()=>"A",lastValidBlockHeight:12,
   seen:async()=>false,height:async()=>12,preflight:async()=>{},
   send:async()=>{sends++},retryable:()=>false,wait:async()=>{}
 };
 return {ops,count:()=>sends};
}
test("concurrent resume shares one delivery and a known signature skips send",async()=>{
 const {ops,count}=setup();
 await Promise.all([deliverOnce("s",ops),deliverOnce("s",ops)]);
 await deliverOnce("s",{...ops,seen:async()=>true});
 expect(count()).toBe(1);
});
test("lost response reconciles from history before retry",async()=>{
 const {ops,count}=setup();
 await deliverOnce("lost",{...ops,seen:async()=>count()>0,send:async()=>{await ops.send();throw Error("timeout")}});
 expect(count()).toBe(1);
});
test("offline history, expired height and disconnected or switched creator stop submission",async()=>{
 const {ops,count}=setup();
 for(const patch of [{seen:async()=>{throw Error("offline")}},{height:async()=>13},{current:()=>undefined},{current:()=>"B"}]){
   await expect(deliverOnce("blocked",{...ops,...patch})).rejects.toThrow();
 }
 expect(count()).toBe(0);
 await deliverOnce("blocked",ops);
 expect(count()).toBe(1);
});
test("bounded retries of one saved signature",async()=>{
 const {ops,count}=setup();
 await expect(deliverOnce("retry",{...ops,retryable:()=>true,send:async()=>{await ops.send();throw Error("stale")}})).rejects.toThrow("stale");
 expect(count()).toBe(3);
});

test("rejected mock approval cannot broadcast",async()=>{
 const {count,ops}=setup();
 await expect(signForCreator("A",ops.current,async()=>{throw Error("Rejected")}).then(()=>deliverOnce("rejected",ops))).rejects.toThrow("Rejected");
 expect(count()).toBe(0);
});
test("changing wallet during preflight stops a send",async()=>{
 const {ops,count}=setup();
 let owner="A";
 await expect(deliverOnce("changed",{...ops,current:()=>owner,preflight:async()=>{owner="B"}})).rejects.toThrow();
 expect(count()).toBe(0);
});
