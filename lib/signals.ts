import {ExtensionType,getExtensionData,getExtensionTypes,getMetadataPointerState,type Mint} from "@solana/spl-token";
import {PublicKey,type Connection} from "@solana/web3.js";

export function share(amount:bigint,total:bigint){
 if(total<=0n||amount<0n||amount>total)return "Unknown";
 const bp=amount*10000n/total;
 return amount>0n&&bp===0n?"<0.01%":(Number(bp)/100).toFixed(2)+"%";
}

export function metadataSignals(mint:Mint){
 const data=mint.tlvData;
 const extensions=getExtensionTypes(data).map(t=>ExtensionType[t]??"Unknown extension "+t).join(", ")||"None";
 const pointer=getMetadataPointerState(mint);
 const raw=getExtensionData(ExtensionType.TokenMetadata,data);
 let metadata="Unknown",updateAuthority="";
 // TokenMetadata starts with a nullable update authority and the metadata mint.
 if(pointer?.metadataAddress?.equals(mint.address)&&raw&&raw.length>=64&&mint.address.toBuffer().equals(raw.subarray(32,64))){
  const key=new PublicKey(raw.subarray(0,32));
  if(!key.equals(PublicKey.default))updateAuthority=key.toBase58();
  metadata=updateAuthority?"Mutable":"Immutable";
 }
 return {extensions,metadata,updateAuthority,pointerAuthority:pointer?.authority?.toBase58()??""};
}

export function concentration(rows:{address:PublicKey;amount:string}[],excluded:string[],supply:bigint){
 const top=rows.filter(r=>!excluded.includes(String(r.address))).slice(0,10);
 return {
  topShare:top.length?share(top.reduce((sum,r)=>sum+BigInt(r.amount),0n),supply):"Unknown",
  topAccounts:top.map(r=>String(r.address)+" / "+r.amount).join(", ")
 };
}

export async function balances(rpc:Connection,mint:Mint,creator:PublicKey,vaults:string[]){
 const [creatorShare,top]=await Promise.all([
  rpc.getParsedTokenAccountsByOwner(creator,{mint:mint.address},"finalized").then(({value})=>{
   let amount=0n;
   for(const {account} of value){
    const info=account.data.parsed.info;
    if(info.owner!==String(creator)||info.mint!==String(mint.address))return "Unknown";
    amount+=BigInt(info.tokenAmount.amount);
   }
   return share(amount,mint.supply);
  }).catch(()=>"Unknown"),
  rpc.getTokenLargestAccounts(mint.address,"finalized").then(({value})=>concentration(value,vaults,mint.supply))
   .catch(()=>({topShare:"Unknown",topAccounts:""}))
 ]);
 return {creatorShare,...top};
}