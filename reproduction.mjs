import assert from "node:assert/strict";
import {simulator as sdk} from "raywink-tools";
const buy=(s,v)=>sdk.step(s,true,sdk.raw(v));
const first=buy(sdk.start,"1");
const sold=sdk.step(first.state,false,first.output);
assert.deepEqual([first.output,sold.output,sold.state.reserve],[11856736053538119n,960399999n,1n]);
console.log("round-trip PASS",first.output,sold.output,sold.state.reserve);
let state=first.state;
for(let i=0;i<20;i++)state=buy(state,"10").state;
assert.equal(state.reserve,196980000000n);
for(const amount of ["4","4.102","4.102040816","4.102040817","4.102040818"]){
 try{const q=buy(state,amount);console.log("edge",amount,q.state.reserve,q.creator+q.protocol)}
 catch{console.log("edge",amount,"rejected")}
}
