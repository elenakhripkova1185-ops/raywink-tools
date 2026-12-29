// @vitest-environment node
import {test,expect} from "vitest";
import {raw,start,step} from "../../lib/simulator";
import {quoteFirstBuy} from "../../lib/quote";
test("initial swap matches the launch SDK in raw units",()=>{
 for(const text of ["0.01","0.010000001","0.1","1","10"]){
  const amount=raw(text),q=step(start,true,amount),expected=quoteFirstBuy(amount);
  expect(String(q.output)).toBe(expected.expectedTokensRaw);
  expect(String(q.creator)).toBe(expected.creatorFeeLamports);
  expect(String(q.protocol)).toBe(expected.protocolFeeLamports);
  expect(q.state.reserve+q.creator+q.protocol).toBe(amount);
 }
});
test("sequential prices, sell fees and limits",()=>{
 const a=step(start,true,raw("1")),b=step(a.state,true,raw("1"));
 expect(b.output<a.output).toBe(true);
 const c=step(b.state,false,b.output);
 expect(c.state.tokens).toBe(a.output);
 expect(c.state.reserve+c.output+c.creator+c.protocol).toBe(b.state.reserve);
 expect(c.impact).toBeLessThan(0);
 expect(()=>step(start,false,1n)).toThrow();
 expect(()=>step(start,true,raw("11"))).toThrow();
 expect(()=>step({...start,reserve:201000000000n},true,raw("1"))).toThrow();
 expect(()=>raw("0.0000000001")).toThrow();
});
