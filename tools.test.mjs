import test from "node:test";
import assert from "node:assert/strict";
import {candlesFor} from "./market.ts";
import {MINT_SUFFIX_PATTERN as pattern} from "./mint-suffix.ts";
test("base58 suffix",()=>{
  for(const x of ["1","aB","xyz"]) assert.ok(pattern.test(x));
  for(const x of ["","0","l","I","O","abcd"]) assert.ok(!pattern.test(x));
});
test("covered history never doubles volume",()=>{
 const fills=[4,1,5].map((price,i)=>({time:60+i,price,volume:2,buy:true,signature:String(i)}));
 const bars=candlesFor("1m",[],fills,60);
 assert.deepEqual(bars,[{time:60,open:4,close:5,low:1,high:5,volume:6}]);
 assert.deepEqual(candlesFor("1m",bars,fills,60),bars);
});