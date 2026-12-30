// Anonymous read-only observations, never opt in to product analytics.
import {readFileSync,appendFileSync} from "node:fs";
import assert from "node:assert/strict";
import {setTimeout as pause} from "node:timers/promises";
const rows=readFileSync("tests/fixtures/inspect-100.txt","utf8").trim().split(/\r?\n/).map(l=>l.split(" "));
assert.equal(rows.length,100);
for(const i of [0,1]){
 assert.equal(new Set(rows.map(row=>row[i])).size,100);
 for(const row of rows)assert.match(row[i],/^[1-9A-HJ-NP-Za-km-z]{32,44}$/);
}
let matched=0,resolved=0,baseline=0;
for(const [i,[mint,pool]] of rows.entries()){
 if(i)await pause(2200);
 const r=await fetch("https://raywink.fun/inspect?q="+mint,{redirect:"error",signal:AbortSignal.timeout(25000)});
 assert.equal(r.status,200);
 const page=await r.text();
 const data=page.match(/href="data:application\/json;charset=utf-8,([^"]+)"/);
 if(!data){
  const unsupported=page.includes("Unsupported quote asset");
  assert.ok(unsupported,"Unresolved sample "+mint);
  console.log("SAMPLE",i+1,mint,"unsupported-quote");
  continue;
 }
 const d=JSON.parse(decodeURIComponent(data[1]));
 assert.equal(d.mint,mint);
 assert.equal(d.pool,pool);
 resolved++;
 if(d.firstBuyMatched){
  assert.ok(d.signature);
  matched++;
  if(i<20)baseline++;
 }
 console.log("SAMPLE",i+1,mint,d.migrated,d.firstBuyMatched,d.firstBuySource,d.signature||"-");
}
const summary={baseline,matched,resolved,attempts:rows.length};
console.log("RESULT",JSON.stringify(summary));
appendFileSync(process.env.GITHUB_STEP_SUMMARY,JSON.stringify(summary));
assert.equal(baseline,20);
