# Raywink Tools · RLS-1

Public TypeScript source SDK for the [technical whitepaper](https://raywink.fun/whitepaper). No wallet, signing key or transaction submission. This repository is distributed as source, not an npm release.

## Reproduce
Use Linux Node 22.23.2 and npm 10.9.8. Run `npm ci`, `npm test` and `npm run example`. The lockfile and project npm settings pin the tested dependency resolution. Tests and sample calculations run offline after installation.

- lib/presets.ts and lib/solana/curve.ts define the issuance profile and Meteora DBC 2.0.0 inputs.
- lib/valuation.ts computes FDV in integer cents. valueOpening accepts a supplied tick. readOpening contacts Coinbase.
- lib/quote.ts uses the SDK exact-input initialization quote. lib/rls-v1.json columns are input lamports, output raw, minimum raw, creator lamports and protocol lamports. Compare integer strings. The 10,000,001 fixture exercises fee rounding.
- lib/standard.ts checks selected configuration invariants. lib/allocation.ts checks the direct Token-2022 init and swap layout plus net receiver credit. It rejects wrapped and unrelated DBC calls. A balance delta describes a transaction, not an isolated transfer.
- market.ts merges chronological OHLCV observations. mint-suffix.ts validates Base58 suffixes.

## Read-only mainnet inspection
Set SOLANA_RPC_URL locally to a trusted archival endpoint. Never provide a wallet secret.

```
npx --no-install tsx inspect-cli.ts POOL_SIGNATURE MINT CONFIG POOL CREATOR INPUT_LAMPORTS
```

An allocation-matched result covers the finalized transaction and selected current DBC state. Missing balances or unavailable accounts are inconclusive. RPC or decoding exceptions terminate the check. Verify the configuration transaction, mint authorities, historical supply, metadata and any migrated LP separately. This cannot prove website provenance, economic safety or lock status. No registry program is deployed.


## Registry SDK (experimental)

Import launchRecordAddress, registerLaunchInstruction and decodeLaunchRecord from registry.ts. Supply an explicit program key. DEVNET_CANDIDATE identifies a test build with deployment pending. Compare the RPC genesis hash with DEVNET_GENESIS before any Devnet operation. The SDK never signs or broadcasts a registration.

```ts
const [address] = launchRecordAddress(program, mint)
const account = await connection.getAccountInfo(address, "finalized")
if (account) console.log(decodeLaunchRecord(program, mint, address, account))
```

The decoder checks the owner, PDA, discriminator, bump, version, mint and integer bounds. Verify the program binary and DBC accounts independently. Declared buy is supplied by the signer. Migration is a snapshot at registration.