import { PublicKey, type Connection } from "@solana/web3.js";
import { DEVNET_GENESIS, decodeLaunchRecord } from "./registry";
import { inspectAllocation } from "./inspect";
import sample from "./lib/devnet.json";

export function checkSnapshot(bytes: Buffer | null) {
  if (!bytes) return "unavailable";
  const r = sample.registry;
  try {
    const owner = new PublicKey(r.program);
    const row = decodeLaunchRecord(owner, new PublicKey(sample.mint), new PublicKey(r.record),
      { owner, data: bytes, executable: false, lamports: 0, rentEpoch: 0 });
    return String(row.creator) === sample.creator && String(row.config) === sample.config &&
      String(row.pool) === sample.pool && String(row.registeredSlot) === r.slot &&
      String(row.observedSupply) === r.observedSupplyRaw && row.migratedAtRegistration === r.migrated &&
      String(row.declaredBuyLamports) === sample.initialBuyLamports &&
      bytes.equals(Buffer.from(r.dataBase64,"base64")) ? "snapshot-matched" : "inconsistent";
  } catch { return "inconsistent"; }
}

export async function readDevnetSample(connection: Connection) {
  try {
    if (await connection.getGenesisHash() !== DEVNET_GENESIS) return "wrong-network";
    const r = sample.registry;
    const account = await connection.getAccountInfo(new PublicKey(r.record),"finalized");
    if (!account) return "unavailable";
    if (account.executable || account.owner.toBase58() !== r.program) return "inconsistent";
    return checkSnapshot(account.data);
  } catch { return "unavailable"; }
}

export async function inspectPassport(connection: Connection, p: {
  schema:string; network:string; mint:string; creator:string; pool:string; config:string;
  initialBuyLamports:string; signature:string
}) {
  if (p.network !== "mainnet") throw Error("Expected mainnet");
  if (p.schema !== sample.schema || !/^\d{8,11}$/.test(p.initialBuyLamports) ||
      !/^[1-9A-HJ-NP-Za-km-z]{64,88}$/.test(p.signature)) throw Error("Invalid passport");
  const initialBuyLamports = BigInt(p.initialBuyLamports);
  if(initialBuyLamports < 10000000n || initialBuyLamports > 10000000000n) throw Error("Invalid buy");
  return inspectAllocation(connection,p.signature,{mint:p.mint, creator:p.creator,
    pool:p.pool,config:p.config,initialBuyLamports});
}
