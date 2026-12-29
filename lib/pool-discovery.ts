import {PublicKey,type Connection} from "@solana/web3.js";
import {DBC_PROGRAM_ID} from "./presets";

// Routing hints only. Always load the actual account and verify its owner,
// discriminator, base mint, quote mint and derived address before showing data.
const samples=new Map([
 ["8sFygmbxADqGXwcPUn9QavtenxXXLcNg5XVhXEvSTS2F","12TTLF9rT6LKd8DQ1fJHWhusfdZSvhSYeCAv1KDYm9kH"],
 ["8cdN2ZTocs4xHrT1udHK3rxP2SML2ULzyR5Apb4jQhF3","EYsU5fWhVziNspMtpan3MaKCxBLREKjWqZ5Xow8xQrRm"]
]);
const dbc=new PublicKey(DBC_PROGRAM_ID);
// DBC SDK 2.0.0 VirtualPool and TransferHookPool share the first 136 bytes.
// Read both in a single filtered call instead of two parallel program scans.
const layouts=[Buffer.from([213,224,5,209,98,69,119,92]),Buffer.from([237,219,184,23,42,189,169,35])];
export async function discoverPool(rpc:Pick<Connection,"getProgramAccounts">,mint:string){
 const hint=samples.get(mint);
 if(hint)return new PublicKey(hint);
 const matches=await rpc.getProgramAccounts(dbc,{
  commitment:"finalized",filters:[{memcmp:{offset:8+64+32+32,bytes:mint}}],dataSlice:{offset:0,length:8}
 });
 for(const discriminator of layouts){
  const row=matches.find(({account})=>!account.executable&&account.owner.equals(dbc)&&discriminator.equals(account.data));
  if(row)return row.pubkey;
 }
 return null;
}

// A history candidate never proves a buy. The caller must verify the instructions.
export async function creationCandidate(rpc:Pick<Connection,"getSignaturesForAddress">,pool:PublicKey){
 const rows=await rpc.getSignaturesForAddress(pool,{limit:256},"finalized");
 if(rows.length===256)return {candidate:"",reason:"History exceeds one page"};
 const first=rows.filter(r=>r.err===null).at(-1);
 return {candidate:first?.signature??"",reason:first?"Oldest visible successful pool transaction":"No successful history in this RPC"};
}
