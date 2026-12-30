import {Connection} from "@solana/web3.js";
import {inspectExternal,validKey} from "./lib/external";
const [mint,signature=""]=process.argv.slice(2);
if(!validKey(mint)||signature&&!/^[1-9A-HJ-NP-Za-km-z]{64,88}$/.test(signature))throw Error("Expected a mint and optional creation signature");
try{
 const c=new Connection(process.env.INSPECT_RPC_URL||"https://api.mainnet-beta.solana.com",{commitment:"finalized",disableRetryOnRateLimit:true});
 const report=await inspectExternal(c,mint,signature,{discoverBuy:true,historyPages:4});
 console.log(JSON.stringify(report,null,2));
 if(report.status!=="External DBC snapshot")process.exitCode=2;
}catch{console.error("RPC read incomplete");process.exitCode=1}
