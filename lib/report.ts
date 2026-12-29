export function units(value:string,decimals:number){
 const raw=value.padStart(decimals+1,"0");
 const digits=decimals?raw.slice(0,-decimals):raw;
 const tail=decimals?raw.slice(-decimals).replace(/0+$/,""):"";
 return BigInt(digits).toLocaleString("en-US")+(tail?"."+tail:"");
}
export function fields(d:Record<string,string|number|boolean>){
 const remaining=BigInt(String(d.thresholdLamports))-BigInt(String(d.quoteReserveLamports));
 return [
 ["Supply",units(String(d.supplyRaw),Number(d.decimals))],
 ["Decimals",String(d.decimals)],
 ["Initial fee",Number(d.cliffFeeBps)/100+"%"],
 ["Fee schedule",(Number(d.feeMode)<2&&d.periods==="0")?"Fixed base":["Linear","Exponential","Rate limiter"][Number(d.feeMode)]??"Unsupported"],
 ["Dynamic fee",d.dynamicFee?"Enabled":"Disabled"],
 ["Reserve",units(String(d.quoteReserveLamports),9)+" SOL"],
 ["Graduation",units(String(d.thresholdLamports),9)+" SOL"],
 ["Migration",d.migrated?"Migrated":"Not migrated"],
 ["Mint authority",d.mintAuthority==="None"?"Revoked":"Present"],
 ["Freeze authority",d.freezeAuthority==="None"?"Revoked":"Present"],
 ["Pool lock",String(d.lock)],["To graduation",d.migrated?"Migrated":remaining<=0n?"Threshold reached":units(String(remaining),9)+" SOL"],
 ["Metadata",String(d.metadata??"Unknown")],["Extensions",String(d.extensions??"Unknown")],
 ["Creator balance",String(d.creatorShare??"Unknown")],["Top 10 accounts",String(d.topShare??"Unknown")],
 ["First buy",String(d.firstBuy)]
 ];
}
