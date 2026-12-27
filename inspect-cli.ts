import {Connection} from "@solana/web3.js";
import {inspectAllocation} from "./inspect";
const [signature,mint,config,pool,creator,input]=process.argv.slice(2);
if(!process.env.SOLANA_RPC_URL||!input)throw Error("Supply SOLANA_RPC_URL and signature mint config pool creator lamports");
const result=await inspectAllocation(new Connection(process.env.SOLANA_RPC_URL),signature,{mint,config,pool,creator,initialBuyLamports:BigInt(input)});
console.log(result);
if(result.status!=="allocation-matched")process.exitCode=1;
