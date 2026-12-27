import {quoteFirstBuy, valueOpening} from "./index";
console.log(quoteFirstBuy(100_000_000n));
console.log(valueOpening({price:"50",bid:"50",time:"2026-01-01T00:00:00Z"},Date.UTC(2026,0,1)));
