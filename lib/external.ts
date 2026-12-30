import {PublicKey,Connection,type AccountInfo} from "@solana/web3.js";
import {NATIVE_MINT,TOKEN_PROGRAM_ID,TOKEN_2022_PROGRAM_ID,unpackMint} from "@solana/spl-token";
import {DynamicBondingCurveClient,deriveDbcPoolAddress,feeNumeratorToBps,MigrationOption,
 deriveDammV2PoolAddress,DAMM_V2_MIGRATION_FEE_ADDRESS,DAMM_V2_PROGRAM_ID} from "@meteora-ag/dynamic-bonding-curve-sdk";
import {discoverPool,creationCandidate} from "./pool-discovery";
import {balances,metadataSignals,share} from "./signals";
import {DBC_PROGRAM_ID} from "./presets";

const mainnet="5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d";
export function validKey(text:string){
 try{return new PublicKey(text).toBase58()===text}catch{return false}
}
// DAMM v2 Pool layout, https://github.com/MeteoraAg/damm-v2-sdk/blob/main/src/idl/cp_amm.json
export function poolLock(account:AccountInfo<Buffer>|null,mint:PublicKey){
 if(!account)return "Unavailable";
 const d=account.data;
 if(!account.owner.equals(DAMM_V2_PROGRAM_ID)||account.executable)return "Mismatch";
 if(d.length!==1112||!d.subarray(0,8).equals(Buffer.from([241,154,109,4,17,177,109,188]))||d[696]>1)return "Unsupported";
 const pair=[new PublicKey(d.subarray(168,200)),new PublicKey(d.subarray(200,232))];
 if(!pair.some(x=>x.equals(mint))||!pair.some(x=>x.equals(NATIVE_MINT)))return "Mismatch";
 const u128=(n:number)=>d.readBigUInt64LE(n)+(d.readBigUInt64LE(n+8)<<64n);
 if(u128(552)>u128(360)||u128(360)===0n)return "Inconclusive liquidity";
 return share(u128(552),u128(360))+" · "+u128(552)+" permanent / "+u128(360)+" total (raw pool liquidity)";
}
export async function inspectExternal(connection:Connection,text:string,signature="",options:{discoverBuy?:boolean;historyPages?:number}={}){
 if(!validKey(text))return {status:"Invalid mint" as const};
 if(await connection.getGenesisHash()!==mainnet)return {status:"Network mismatch" as const};
 const mint=new PublicKey(text);
 const client=new DynamicBondingCurveClient(connection,"finalized");
 const pool=await discoverPool(connection,text);
 if(!pool){
  const token=await connection.getAccountInfo(mint,"finalized");
  if(!token)return {status:"Mint account not found" as const};
  return {status:"No indexed DBC pool for this address" as const};
 }
 const account=await client.state.getPool(pool);
 if(!account)return {status:"Unavailable" as const};
 const state=account.poolState;
 const config=state.config;
 if(!state.baseMint.equals(mint))return {status:"Mismatch" as const};
 const [token,p,c]=await connection.getMultipleAccountsInfo([mint,pool,config],"finalized");
 if(!token||!p||!c)return {status:"Unavailable" as const};
 if([p,c].some(x=>x.executable||x.owner.toBase58()!==DBC_PROGRAM_ID))return {status:"Mismatch" as const};
 if(![TOKEN_PROGRAM_ID,TOKEN_2022_PROGRAM_ID].some(k=>token.owner.equals(k)))return {status:"Unsupported mint" as const};
 const info=unpackMint(mint,token,token.owner);
 const cfg=await client.state.getPoolConfig(config);
 if(!cfg)return {status:"Unavailable" as const};
 if(!cfg.quoteMint.equals(NATIVE_MINT))return {status:"Unsupported quote asset · SOL only" as const};
 if(!pool.equals(deriveDbcPoolAddress(NATIVE_MINT,mint,config)))return {status:"Pool address mismatch" as const};
 const vaults=[String(state.baseVault)];
 let lock="No migration reported",destination="";
 if(state.isMigrated){
  lock="Unsupported migration";
  const fee=DAMM_V2_MIGRATION_FEE_ADDRESS[cfg.migrationFeeOption];
  if(cfg.migrationOption===MigrationOption.MET_DAMM_V2&&fee){
   const target=deriveDammV2PoolAddress(fee,mint,NATIVE_MINT);
   destination=String(target);
   const account=await connection.getAccountInfo(target,"finalized").catch(()=>null);
   lock=poolLock(account,mint);
   if(account&&lock.includes(" permanent / ")){
    // The recognized Pool layout stores token A/B vaults immediately after the mints.
    const offset=mint.toBuffer().equals(account.data.subarray(168,200))?232:264;
    vaults.push(new PublicKey(account.data.subarray(offset,offset+32)).toBase58());
   }
  }
 }
 let source=signature?"User-provided signature":"Manual lookup";
 if(!signature&&options.discoverBuy){
  try{
   const {candidate,reason}=await creationCandidate(connection,pool,options.historyPages);
   signature=candidate;
   source=reason;
  }catch{source="History RPC unavailable"}
 }
 let firstBuy="Unavailable · enter the pool creation signature";
 if(signature){
  firstBuy="Unavailable";
  try{
   const tx=await connection.getParsedTransaction(signature,{commitment:"finalized",maxSupportedTransactionVersion:0});
   if(tx?.meta&&tx.transaction.signatures[0]===signature){
    firstBuy="Unsupported transaction layout";
    const keys=tx.transaction.message.accountKeys;
    const creator=String(state.creator);
    const ix=tx.transaction.message.instructions.filter(i=>String(i.programId)===DBC_PROGRAM_ID);
    const [init,swap]=ix;
    if(tx.meta.err)firstBuy="Mismatch · transaction failed";
    else if(ix.length===2&&"data" in init&&"data" in swap){
     const coder=client.state.program.coder.instruction as unknown as {decode:(d:string,e:"base58")=>{name:string}|null};
     const name=(data:string)=>coder.decode(data,"base58")?.name.replaceAll("_","").toLowerCase();
     const a=init.accounts.map(String),b=swap.accounts.map(String);
     if(name(init.data)==="initializevirtualpoolwithtoken2022"&&name(swap.data)==="swap"){
      firstBuy="Mismatch";
      if(a[0]===String(config)&&a[2]===creator&&a[3]===text&&a[4]===String(NATIVE_MINT)&&a[5]===String(pool)&&
         b[1]===String(config)&&b[2]===String(pool)&&b[7]===text&&b[8]===String(NATIVE_MINT)&&b[9]===creator&&
         keys.some(k=>k.signer&&String(k.pubkey)===creator)){
       const at=keys.findIndex(k=>String(k.pubkey)===b[4]);
       const post=tx.meta.postTokenBalances?.find(x=>x.accountIndex===at);
       const pre=tx.meta.preTokenBalances?.find(x=>x.accountIndex===at);
       firstBuy="Unavailable";
       if(at>=0&&tx.meta.preTokenBalances&&post?.mint===text&&post.owner===creator&&(!pre||pre.mint===text&&pre.owner===creator)){
        const delta=BigInt(post.uiTokenAmount.amount)-BigInt(pre?.uiTokenAmount.amount??0);
        firstBuy=delta>0n?delta+" raw · net receiver credit across the entire transaction":"Mismatch";
       }
      }
     }
    }
   }
  }catch{firstBuy="Unavailable"}
 }
 const firstBuyMatched=/^[0-9]+ raw/.test(firstBuy);
 if(source!=="User-provided signature"&&signature&&!firstBuyMatched){
  source+=" · "+firstBuy;
  firstBuy="Inconclusive · supply the creation signature";
  signature="";
 }
 const f=cfg.poolFees;
 const ownership=await balances(connection,info,state.creator,vaults);
 return {status:"External DBC snapshot" as const,network:"mainnet",commitment:"finalized",observedAt:new Date().toISOString(),
  ...ownership,...metadataSignals(info),excludedVaults:vaults.join(", "),periods:String(f.baseFee.firstFactor),
  mint:text,pool:String(pool),config:String(config),creator:String(state.creator),tokenProgram:String(token.owner),
  supplyRaw:String(info.supply),decimals:info.decimals,mintAuthority:info.mintAuthority?.toBase58()??"None",
  freezeAuthority:info.freezeAuthority?.toBase58()??"None",cliffFeeBps:feeNumeratorToBps(f.baseFee.cliffFeeNumerator),
  feeMode:f.baseFee.baseFeeMode,dynamicFee:!!f.dynamicFee.initialized,
  quoteReserveLamports:String(state.quoteReserve),thresholdLamports:String(cfg.migrationQuoteThreshold),
  migrated:!!state.isMigrated,destination,lock,signature,firstBuy,firstBuySource:source,firstBuyMatched};
}
