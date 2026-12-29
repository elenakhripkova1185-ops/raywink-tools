import {PublicKey,type AccountInfo} from "@solana/web3.js";
const loader=new PublicKey("BPFLoaderUpgradeab1e11111111111111111111111");
type Account=AccountInfo<Buffer>|null;
export function decodeProgram(id:PublicKey,program:Account,data:Account){
 const [address]=PublicKey.findProgramAddressSync([id.toBuffer()],loader);
 if(!program)return {status:"Program not found",authority:"Unknown"};
 if(!program.executable||!program.owner.equals(loader)||program.data.length!==36||program.data.readUInt32LE()!==2||
 !program.data.subarray(4).equals(address.toBuffer())||!data||data.executable||!data.owner.equals(loader)||
 data.data.length<45||data.data.readUInt32LE()!==3||data.data[12]>1)return {status:"Unsupported layout",authority:"Unknown"};
 return {status:"Executable",authority:data.data[12]?new PublicKey(data.data.subarray(13,45)).toBase58():"None",
  programData:String(address),deploymentSlot:String(data.data.readBigUInt64LE(4))};
}