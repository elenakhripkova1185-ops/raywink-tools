"use client";

import {
  deriveDbcPoolAddress,
  DynamicBondingCurveClient,
  U64_MAX,
} from "@meteora-ag/dynamic-bonding-curve-sdk";
import { NATIVE_MINT } from "@solana/spl-token";
import {
  Keypair,
  PublicKey,
  TransactionMessage,
  VersionedTransaction,
  type Connection,
  type SimulatedTransactionResponse,
  type Transaction,
} from "@solana/web3.js";
import { buildRaywinkCurve } from "./curve";
export { buildRaywinkCurve };
import BN from "bn.js";

import {
  DBC_BASE_FEE_BPS,
} from "../presets";

export interface TransactionEstimate {
  feeLamports: string;
  walletDebitLamports: string;
}

import {quoteFirstBuy,type FirstBuyQuote} from "../quote";
export {quoteFirstBuy,type FirstBuyQuote};

export interface PreparedDbcConfig {
  transaction: Transaction;
  configKeypair: Keypair;
  baseMintKeypair: Keypair;
  configAddress: string;
  poolAddress: string;
  blockhash: string;
  lastValidBlockHeight: number;
  minContextSlot?: number;
  estimate: TransactionEstimate;
  initialBuyQuote: FirstBuyQuote;
}

export interface PreparedDbcPool {
  transaction: Transaction;
  poolAddress: string;
  blockhash: string;
  lastValidBlockHeight: number;
  minContextSlot?: number;
  estimate: TransactionEstimate;
  initialBuyQuote: FirstBuyQuote;
}

export interface PreparedCreatorFeeClaim {
  transaction: Transaction;
  blockhash: string;
  lastValidBlockHeight: number;
  minContextSlot?: number;
  estimate: TransactionEstimate;
}

function createClient(connection: Connection) {
  return new DynamicBondingCurveClient(connection, "confirmed");
}

function estimateFromSimulation(
  simulation: SimulatedTransactionResponse,
): TransactionEstimate {
  const detailed = simulation as SimulatedTransactionResponse & {
    preBalances: number[];
    postBalances: number[];
    fee?: number;
  };
  const preBalance = detailed.preBalances[0];
  const postBalance = detailed.postBalances[0];
  return {
    feeLamports: String(detailed.fee ?? 0),
    walletDebitLamports: String(Math.max(0, preBalance - postBalance)),
  };
}

async function simulate(
  connection: Connection,
  transaction: Transaction,
  payer: PublicKey,
): Promise<SimulatedTransactionResponse> {
  if (!transaction.recentBlockhash) {
    throw new Error("The DBC transaction does not have a recent blockhash.");
  }
  const message = new TransactionMessage({
    payerKey: payer,
    recentBlockhash: transaction.recentBlockhash,
    instructions: transaction.instructions,
  }).compileToV0Message();
  const simulationTransaction = new VersionedTransaction(message);
  simulationTransaction.signatures = Array.from(
    { length: message.header.numRequiredSignatures },
    () => new Uint8Array(64),
  );
  const result = await connection.simulateTransaction(simulationTransaction, {
    commitment: "confirmed",
    sigVerify: false,
    replaceRecentBlockhash: true,
  });
  if (result.value.err) {
    const logs =
      result.value.logs?.slice(-14).join("\n") ??
      "Solana returned no simulation logs.";
    throw new Error(
      `Mainnet simulation failed: ${JSON.stringify(result.value.err)}\n${logs}`,
    );
  }
  return result.value;
}

const preparedInstructions = new WeakMap<Transaction,string>();
function fingerprint(tx:Transaction){
  return JSON.stringify([tx.feePayer?.toBase58(),tx.instructions.map(ix=>[
    ix.programId.toBase58(), ix.keys.map(k=>[k.pubkey.toBase58(),k.isSigner,k.isWritable]),Array.from(ix.data)
  ])]);
}
export function assertPrepared(tx:Transaction){
  if(preparedInstructions.get(tx)!==fingerprint(tx)) throw new Error("Prepared transaction changed.");
}

async function setFreshBlockhash(
  connection: Connection,
  transaction: Transaction,
  payer: PublicKey,
  signers: Keypair[],
) {
  const {
    context: { slot: minContextSlot },
    value: { blockhash, lastValidBlockHeight },
  } = await connection.getLatestBlockhashAndContext("confirmed");
  if(preparedInstructions.has(transaction)){
    assertPrepared(transaction);
    if(!transaction.feePayer?.equals(payer)) throw new Error("Wallet changed.");
  }
  transaction.feePayer = payer;
  preparedInstructions.set(transaction,fingerprint(transaction));
  transaction.recentBlockhash = blockhash;
  transaction.signatures = [];
  for (const signer of signers) transaction.partialSign(signer);
  return { blockhash, lastValidBlockHeight, minContextSlot };
}

export async function prepareDbcConfig(input: {
  connection: Connection;
  walletPublicKey: PublicKey;
  initialBuyLamports: bigint;
  feeBps?: number;
  configKeypair?: Keypair;
  baseMintKeypair?: Keypair;
}): Promise<PreparedDbcConfig> {
  const client = createClient(input.connection);
  const feeBps = input.feeBps ?? DBC_BASE_FEE_BPS;
  const configKeypair = input.configKeypair ?? Keypair.generate();
  const baseMintKeypair = input.baseMintKeypair ?? Keypair.generate();
  const transaction = await client.partner.createConfig2({
    ...buildRaywinkCurve(feeBps),
    config: configKeypair.publicKey,
    feeClaimer: input.walletPublicKey,
    leftoverReceiver: input.walletPublicKey,
    payer: input.walletPublicKey,
    quoteMint: NATIVE_MINT,
    transferFeeParameters: null,
  });
  const block = await setFreshBlockhash(
    input.connection,
    transaction,
    input.walletPublicKey,
    [configKeypair],
  );
  const simulation = await simulate(
    input.connection,
    transaction,
    input.walletPublicKey,
  );

  return {
    transaction,
    configKeypair,
    baseMintKeypair,
    configAddress: configKeypair.publicKey.toBase58(),
    poolAddress: deriveDbcPoolAddress(
      NATIVE_MINT,
      baseMintKeypair.publicKey,
      configKeypair.publicKey,
    ).toBase58(),
    ...block,
    estimate: estimateFromSimulation(simulation),
    initialBuyQuote: quoteFirstBuy(input.initialBuyLamports, feeBps),
  };
}

export async function prepareDbcPool(input: {
  connection: Connection;
  walletPublicKey: PublicKey;
  configAddress: string;
  name: string;
  symbol: string;
  uri: string;
  initialBuyLamports: bigint;
  feeBps?: number;
  baseMintKeypair: Keypair;
}): Promise<PreparedDbcPool> {
  const client = createClient(input.connection);
  const config = new PublicKey(input.configAddress);
  const feeBps = input.feeBps ?? DBC_BASE_FEE_BPS;
  const savedConfig = await client.state.getPoolConfig(config);
  if (!savedConfig || !savedConfig.quoteMint.equals(NATIVE_MINT)) {
    throw new Error("The saved SOL pool configuration is unavailable.");
  }
  const curve = buildRaywinkCurve(feeBps);
  if (
    !savedConfig.sqrtStartPrice.eq(curve.sqrtStartPrice) ||
    !savedConfig.migrationQuoteThreshold.eq(curve.migrationQuoteThreshold) ||
    !savedConfig.poolFees.baseFee.cliffFeeNumerator.eq(
      curve.poolFees.baseFee.cliffFeeNumerator,
    ) ||
    curve.curve.some(
      (point, i) =>
        !savedConfig.curve[i]?.sqrtPrice.eq(point.sqrtPrice) ||
        !savedConfig.curve[i]?.liquidity.eq(point.liquidity),
    )
  )
    throw new Error("Unexpected DBC curve.");
  const quote = quoteFirstBuy(input.initialBuyLamports, feeBps, {
    ...curve,
    curve: savedConfig.curve,
    sqrtStartPrice: savedConfig.sqrtStartPrice,
    migrationQuoteThreshold: savedConfig.migrationQuoteThreshold,
    collectFeeMode: savedConfig.collectFeeMode,
    enableFirstSwapWithMinFee: savedConfig.enableFirstSwapWithMinFee === 1,
    poolFees: {
      ...curve.poolFees,
      baseFee: savedConfig.poolFees.baseFee,
    },
  });
  const transaction = await client.creator.createPoolWithFirstBuy({
    createPoolParam: {
      baseMint: input.baseMintKeypair.publicKey,
      config,
      name: input.name,
      symbol: input.symbol,
      uri: input.uri,
      payer: input.walletPublicKey,
      poolCreator: input.walletPublicKey,
    },
    firstBuyParam: {
      buyer: input.walletPublicKey,
      receiver: input.walletPublicKey,
      buyAmount: new BN(input.initialBuyLamports.toString()),
      minimumAmountOut: new BN(quote.minimumTokensRaw),
      referralTokenAccount: null,
    },
  });
  const block = await setFreshBlockhash(
    input.connection,
    transaction,
    input.walletPublicKey,
    [input.baseMintKeypair],
  );
  const simulation = await simulate(
    input.connection,
    transaction,
    input.walletPublicKey,
  );

  return {
    transaction,
    poolAddress: deriveDbcPoolAddress(
      NATIVE_MINT,
      input.baseMintKeypair.publicKey,
      config,
    ).toBase58(),
    ...block,
    estimate: estimateFromSimulation(simulation),
    initialBuyQuote: quote,
  };
}

export async function prepareCreatorFeeClaim(input: {
  connection: Connection;
  walletPublicKey: PublicKey;
  poolAddress: string;
}): Promise<PreparedCreatorFeeClaim> {
  const client = createClient(input.connection);
  const transaction = await client.creator.claimCreatorTradingFee({
    creator: input.walletPublicKey,
    payer: input.walletPublicKey,
    pool: new PublicKey(input.poolAddress),
    maxBaseAmount: new BN(0),
    maxQuoteAmount: U64_MAX,
    receiver: input.walletPublicKey,
  });
  const block = await setFreshBlockhash(
    input.connection,
    transaction,
    input.walletPublicKey,
    [],
  );
  const simulation = await simulate(
    input.connection,
    transaction,
    input.walletPublicKey,
  );

  return {
    transaction,
    ...block,
    estimate: estimateFromSimulation(simulation),
  };
}

export async function refreshTransactionForSigning(input: {
  connection: Connection;
  transaction: Transaction;
  payer: PublicKey;
  signers: Keypair[];
}) {
  return setFreshBlockhash(
    input.connection,
    input.transaction,
    input.payer,
    input.signers,
  );
}
