import { PublicKey, SystemProgram, TransactionInstruction, type AccountInfo } from "@solana/web3.js";

export const DEVNET_GENESIS = "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG";
export const DEVNET_CANDIDATE = new PublicKey("FByjKR9Tz82dfdBWVmRv3zm7nJRCYq5eyAJ5mLpSe8By");

export function launchRecordAddress(program: PublicKey, mint: PublicKey) {
  return PublicKey.findProgramAddressSync([Buffer.from("launch"), mint.toBuffer()], program);
}

// Build only. No RPC requests, wallet access or signature.
export function registerLaunchInstruction(programId: PublicKey, creator: PublicKey,
  mint: PublicKey, config: PublicKey, pool: PublicKey, declaredBuy: bigint) {
  if (declaredBuy < 10_000_000n || declaredBuy > 10_000_000_000n) throw RangeError("Declared buy");
  const data = Buffer.alloc(16);
  data.set([114,114,67,23,41,70,0,225]);
  data.writeBigUInt64LE(declaredBuy, 8);
  const [record] = launchRecordAddress(programId, mint);
  return new TransactionInstruction({programId, data,
    keys: [creator,mint,config,pool,record,SystemProgram.programId].map((pubkey,i) =>
      ({pubkey,isSigner:i===0,isWritable:i===0 || i===4}))});
}

export function decodeLaunchRecord(program: PublicKey, mint: PublicKey, address: PublicKey,
  account: AccountInfo<Buffer>) {
  const [expected,bump] = launchRecordAddress(program,mint);
  const d = account.data;
  const key = (i:number) => new PublicKey(d.subarray(i,i+32));
  if (!expected.equals(address) || !account.owner.equals(program) || account.executable ||
      d.length !== 171 || !d.subarray(0,8).equals(Buffer.from([146,240,197,204,6,6,87,75])) ||
      d[8] !== 1 || d[9] !== bump || !key(42).equals(mint) || d[170] > 1)
    throw Error("Invalid launch record");
  const declaredBuyLamports = d.readBigUInt64LE(146);
  const observedSupply = d.readBigUInt64LE(138);
  if (declaredBuyLamports < 10_000_000n || declaredBuyLamports > 10_000_000_000n ||
      observedSupply !== 10n**18n) throw Error("Invalid RLS-1 values");
  return {version:1, creator:key(10),mint,config:key(74),pool:key(106),observedSupply,
    declaredBuyLamports, registeredSlot:d.readBigUInt64LE(154), registeredAt:d.readBigInt64LE(162),
    migratedAtRegistration:d[170] === 1};
}
