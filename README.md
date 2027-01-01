# Raywink Tools · RLS-1

## v1.4.0 offline replay

Run `npm run check:package` after setup. The packed SDK consumer buys with 1 SOL and sells the whole output. Expected raw units are 11856736053538119 tokens, 960399999 lamports returned and one lamport left in reserve. The example excludes rent, network fees and migration. Reference environment: Node 22.23.2, tsx 4.23.15, DBC SDK 2.0.0. Other versions unverified.

## Local npm package (main branch)

Node 22.23.2 and tsx 4.23.15. This TypeScript source package is private to npm publication. No registry release. Pin a reviewed Git commit and run in isolated CI. Do not supply wallet secrets.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run check:package
npm pack --ignore-scripts
# In a separate TypeScript consumer, replace the path with the resulting archive
npm install --ignore-scripts --legacy-peer-deps /path/to/raywink-tools-1.4.0.tgz tsx@4.23.15
node --import tsx --input-type=module -e 'import {quoteFirstBuy} from "raywink-tools"; console.log(quoteFirstBuy(100000000n))'
```

The package check loads a packed copy against the locked dependency tree and compares an integer quote. It does not certify every consumer dependency graph. From the checkout, run `npm run inspect -- 8sFygmbxADqGXwcPUn9QavtenxXXLcNg5XVhXEvSTS2F` for a read-only example. Public RPCs can throttle requests. The SDK checks same-transaction history only. The hosted archive path can also resolve split transactions.

## Self-managed Devnet evidence

[Program](https://explorer.solana.com/address/FByjKR9Tz82dfdBWVmRv3zm7nJRCYq5eyAJ5mLpSe8By?cluster=devnet) · [Deployment](https://explorer.solana.com/tx/2hmo6SDu2bj7ypYoU9b2V6was9R8kj98VtPaStCEciVQfacpa9K4mKmnMKT5izdhZnKM6cFqTz8WarUf6h68SS3X?cluster=devnet) · [Registration](https://explorer.solana.com/tx/5KbBCxucJb4NdvXAq3z3FRbepyAVZ4pF6UxvYpAbeVegMwPDwdfqBefzJNPVPe6aKiL7867vGvJQ9VcMYRLxCfAc?cluster=devnet) · [Record](https://explorer.solana.com/address/Hy7c8uc46wXPdUXfoAMWGoJDvfdae8vMZHr4TSr47B7z?cluster=devnet) · [Snapshot](lib/self-managed.json)

The project Devnet signer deployed the program at slot 538360250 and held upgrade authority at verification. Finalized executable and ProgramData ownership, program linkage and ELF bytes were checked. SHA-256: `021e96ad17326e4f183d46cd7ee8df424d3ccd672939319f4e944f4c28dc8096`.

The same Devnet DBC fixture used in the earlier 0tx experiment was registered under the new program at slot 538360281. The SDK decoded the 171-byte record. Duplicate registration failed in simulation and the record remained unchanged. The declared buy does not prove execution. This is a second registration of one test mint. Mainnet issuance is unchanged.

Public TypeScript source SDK for the [technical whitepaper](https://raywink.fun/whitepaper). The SDK never connects a wallet or broadcasts. Builders can generate ephemeral config and mint keypairs and apply their partial signatures locally. Never log, commit or transmit prepared objects. This repository is distributed as source, not an npm release.

## Reproduce
Use Linux Node 22.23.2 and npm 10.9.8. Run `npm ci --ignore-scripts`, `npm test` and `npm run example`. The lockfile and project npm settings pin the tested dependency resolution. Tests and sample calculations run offline after installation.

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

An allocation-matched result covers the finalized transaction and selected current DBC state. Missing balances or unavailable accounts are inconclusive. RPC or decoding exceptions terminate the check. Verify the configuration transaction, mint authorities, historical supply, metadata and any migrated LP separately. This cannot prove website provenance, economic safety or lock status. No mainnet Registry is deployed. See the historical Devnet experiment below.


## Registry SDK (experimental)

Import launchRecordAddress, registerLaunchInstruction and decodeLaunchRecord from registry.ts. Supply an explicit program key. DEVNET_CANDIDATE identifies the self-managed Devnet deployment. Compare the RPC genesis hash with DEVNET_GENESIS before any Devnet operation. The SDK never signs or broadcasts a registration.

```ts
const [address] = launchRecordAddress(program, mint)
const account = await connection.getAccountInfo(address, "finalized")
if (account) console.log(decodeLaunchRecord(program, mint, address, account))
```

The decoder checks the owner, PDA, discriminator, bump, version, mint and integer bounds. Verify the program binary and DBC accounts independently. Declared buy is supplied by the signer. Migration is a snapshot at registration.

## Temporary Devnet test · 2026-12-28

A temporary 0tx Draft program on Solana Devnet registered a Meteora DBC fixture at slot 538038461. 0tx held upgrade authority for this time-limited deployment. The program bytes matched the local build during testing. The SDK decoded the finalized record. A repeat submission failed in simulation and the record remained unchanged.

- [Deployment](https://explorer.solana.com/tx/3XAkvoCembtyGfKcpWWxkuWTsP256RSebzBPm7scG4CxgML6L5VF4kfpxMyMS3AJ1jjgJG1X1amYQaXawUCPko4c?cluster=devnet)
- [Configuration](https://explorer.solana.com/tx/4NdkKec15LZYp3SHt2TgauVSwZx1B9MwtYzi2MfVro9MXSWmzmh8kKFADH5B31Lq6VS4gewNmYedJ9cw8pzqT6VF?cluster=devnet)
- [Pool and first buy](https://explorer.solana.com/tx/2fwvTuXyYQF7W1zSxAsDNcCGnhwtEwMKMNY6mZCRsihHA9fjQC8YStJX2tsx6xZYGTLHTHGRNbMkhzZAgJqYYPVB?cluster=devnet)
- [Registration](https://explorer.solana.com/tx/34LfNnSRqqy7jas4RfmKLMptY41yru3qKi8umBpBWpexu1aFymPbjNgEDQXEkn95ugNwbARNdmSVyMpV25PkCZXQ?cluster=devnet)

The test used the public Registry source at commit 003318e with the temporary address HUa2RfrWEGs9Pm2nzTsSjopByjk9iq81qCxDLgD2SSp7 substituted in the program, Anchor configuration, IDL and simulator. The verification script targeted sbpfv3-solana-solana. Stripped ELF SHA-256 was 24c494320defe61741eb0e2ca1e082414d373560d581809220f0be2d845a1e8c.

- Mint EBVhNp4Nt4XEUgc8KgPNuHW7WXJXnmcWHrc53RcisXsB
- Record 3EUswNdG5cwWkN4iTyPRZVedR6wBCXfDxwQ6D2R9tZuv
- Declared buy 10,000,000 lamports

Use the temporary ID for these historical addresses. The lease may expire and Devnet data may be pruned. No mainnet, migration or adoption claims follow from this test.

## Launch Passport

[Look up a launch or download the sample](https://raywink.fun/passport). Schema `raywink/passport/1` uses decimal strings for raw amounts. No wallet is required.

1. Run `npm ci --ignore-scripts` then `npx --no-install vitest run tests/unit/passport.test.ts`. The archived [Devnet sample](lib/devnet.json) includes the finalized 171-byte record. The test derives its PDA and compares decoded fields, then changes a configuration byte and tests missing data, a wrong owner and wrong networks.
2. To compare against a trusted Devnet RPC, call `await readDevnetSample(connection)`. The adapter checks cluster, owner, executable flag and record bytes. A snapshot match covers the record only. Offline bytes alone cannot prove chain provenance. Pruned data or an RPC failure returns unavailable.
3. For a complete mainnet export, call `await inspectPassport(connection, JSON.parse(fileText))`. This uses the pool signature and first-buy input, checks mainnet genesis and independently runs the allocation checks above. Treat missing fields, errors and unavailable history as inconclusive. Never trust a downloaded status field alone. Inspect current permissions and LP positions separately.

The sample records the declared buy. The SDK does not infer a fill from this declaration. The temporary Devnet authority and self-managed program are distinct.

## RLS-1 whitepaper v1.3

[Protocol](https://raywink.fun/protocol) · [Security assumptions](https://raywink.fun/security) · [Reproduction map](https://raywink.fun/whitepaper)

Compare the 1 SOL example with the homepage preview. The interface formats raw units for display. Use the integer strings from npm run example for regression checks. The opening valuation depends on a separate timestamped SOL/USD observation. A below-floor observation prevents launch eligibility even when the token quote is available.

## Curve simulator and external inspection

Source release v1.2.0 under MIT. After npm ci --ignore-scripts, run npm test and npm run example.
The SDK simulates only the fixed RLS-1 curve, with nine decimals and quote-side fees.
Each step uses the previous SDK square-root price. Buys add net input to reserves.
Sells remove gross output including fees. Threshold-crossing exact inputs can fail.

```ts
import {simulator, inspectExternal} from "./index";
const buy = simulator.step(simulator.start, true, simulator.raw("1"));
const sell = simulator.step(buy.state, false, buy.output / 2n);
console.log(sell.state);
```

Call await inspectExternal(connection, mint, optionalSignature) with a trusted mainnet
Connection supporting getProgramAccounts. Reads finalized accounts at potentially different
slots. Only SOL pairs are supported. The first-buy check covers direct Token-2022 init plus
swap transactions with the current creator as signer. It reports the transaction-wide
receiver delta, not a guaranteed isolated swap fill. Other layouts may be unsupported.
The DAMM v2 pool total uses the [Pool IDL](https://github.com/MeteoraAg/damm-v2-sdk/blob/main/src/idl/cp_amm.json)
for recognized fixed-fee migrations. It does not establish creator LP ownership or token safety.
Network errors are inconclusive. [Security](SECURITY.md) · [Contributing](CONTRIBUTING.md)

## Developer evidence

Run a [side-by-side mainnet query](https://raywink.fun/inspect?q=8sFygmbxADqGXwcPUn9QavtenxXXLcNg5XVhXEvSTS2F&q=8cdN2ZTocs4xHrT1udHK3rxP2SML2ULzyR5Apb4jQhF3). Live results may change. The two third-party mints are examples only. Compare raw units using the decimals of each mint. The workflow runs SDK tests and the offline example.

[Developer guide](https://raywink.fun/developers) · [Public check history](https://github.com/elenakhripkova1185-ops/raywink-tools/actions/workflows/public-checks.yml)

## Current main branch · pool signals

Call `inspectExternal(connection, mint)` with a finalized Solana mainnet connection. On an External DBC snapshot, pass the result to `inspectionFields`. Creator balances aggregate accounts of the current creator. Top share sums up to ten accounts from getTokenLargestAccounts after filtering identified DBC and supported DAMM v2 vaults. The denominator is total mint supply. Other custodians and pools can remain. Accounts do not identify people. Separate reads can span slots.

Metadata covers a self-pointing Token-2022 mint. A mutable pointer can change the target. Unknown is inconclusive. Review [live examples](https://raywink.fun/inspect), [preset JSON](https://raywink.fun/api/protocol) and [maintainers](https://raywink.fun/project). Source on main can differ from the latest release.

## Transaction review

See [the offline fixture](tests/unit/intent.test.ts) for all three transactions with synthetic RPC responses, real SDK 2.0.0 instruction construction and throwaway signers. Run `npm ci --ignore-scripts && npm test` on Node 22. No live RPC or funds are required for the tests.

1. Supply a trusted connection and public wallet key to prepareDbcConfig, then prepareDbcPool after config confirmation. For fees use prepareCreatorFeeClaim. These builders simulate against the supplied connection. Keep temporary keys local.
2. After refreshing the blockhash, call assertPrepared on the same transaction instance. It compares payer and instruction bytes with the original local construction. Pass independently expected public keys and lamports to inspectTransaction. Retain the returned message bytes.
3. After wallet approval, verifySignedMessage checks the message and required signatures. Never sign an untrusted transaction based solely on this inspector.

The direct instruction profile checks selected DBC accounts, SOL wrapping, first buy and minimum output, payout destinations and instruction families. It does not independently decode every configuration field, validate RPC truth, check program upgrades or guarantee execution. See [project identity](https://raywink.fun/project).

## Reproduce interrupted approvals and recovery

On v1.2.0, with Node 22.23.2 and the checked-in lockfile, run `npm ci --ignore-scripts` and `npm test` in an isolated checkout.
[Recovery tests](tests/unit/recovery.test.ts) use injected signing, history, block-height and delivery functions.
They exercise cancellation, disconnection, switching accounts, lost acknowledgements,
expiry, duplicate calls and bounded resends. [Transaction tests](tests/unit/intent.test.ts)
use ephemeral keys. No funded account or RPC credentials are required.
[Public checks](https://github.com/elenakhripkova1185-ops/raywink-tools/actions/workflows/public-checks.yml) report outcomes per commit.
These checks cover client decisions within one running page. They cannot enforce
cross-device idempotence, validate wallet extensions or establish mainnet performance.

## Reproduce v1.2.0

Use a clean isolated Linux runner with Node 22.23.2. No keypair or environment file is needed.

```sh
git clone --depth 1 --branch v1.2.0 https://github.com/elenakhripkova1185-ops/raywink-tools.git
cd raywink-tools
npm ci --ignore-scripts --no-fund --no-audit
npm test
npm run example
```

Expected results include a passing [recovery suite](tests/unit/recovery.test.ts) and
[pool discovery suite](tests/unit/pool-discovery.test.ts). The latter replays 20 public
Solana mainnet DBC pool snapshots from finalized slot 487487188 (ten migrated,
ten before migration) and two DAMM v2 accounts observed at slot 487487704.
Candidates came from DEX Screener and GeckoTerminal. Addresses, account owners
and SOL quote configurations were checked against public RPC at collection.
Fixtures describe historical account data, never Raywink usage. They contain no keys for signing.

For a live read, pass `{discoverBuy:true}` as the fourth argument to
`inspectExternal(connection, mint, "", options)`. The optional read looks at
up to 256 recent pool signatures. Only a decoded direct Token-2022 initialization
and swap with matching accounts, creator signature and positive net credit can
produce a match. Partial histories may require the original signature.
A transaction-wide net change cannot isolate a trade from unrelated transfers.
Lock reads cover recognized DAMM v2 pool layouts and report pool-wide raw liquidity.
A ratio does not identify the owner of a position.

[DBC SDK](https://github.com/MeteoraAg/dynamic-bonding-curve-sdk) ·
[DAMM v2 SDK](https://github.com/MeteoraAg/damm-v2-sdk) ·
[Solana signature history](https://solana.com/docs/rpc/http/getsignaturesforaddress)

## Inspect v1.3.0

Use the tagged TypeScript source with Node 22.23.2 and npm ci --ignore-scripts.
Run npm test and npm run example offline. For an optional live mainnet read use

    npm run --silent inspect -- 8sFygmbxADqGXwcPUn9QavtenxXXLcNg5XVhXEvSTS2F

An optional second argument is the pool creation signature. INSPECT_RPC_URL overrides public RPC locally. Never attach credentials to reports. The CLI uses at most four pages of 256 signatures. The library defaults to one page. Use inspectExternal(connection, mint, "", {discoverBuy:true, historyPages:4}) and narrow InspectionResult by status. A partial history never proves an initial purchase. No npm publication.

### Independent reproduction template

Report tag, commit, OS and Node version, command without secrets, expected and observed status, slot if available, missing fields and whether checks passed. Use a private advisory for security concerns.

## Hosted inspection sample

The manual Inspect public sample workflow queries 100 third-party mainnet pairs sequentially without a wallet or RPC key. The first 20 are the historical regression set. The next 80 are the first distinct additional base mints in a bounded Helius getProgramAccountsV2 read of DBC VirtualPool accounts, before inspecting outcomes. No random sampling or SOL quote filter. Unsupported quotes stay in the denominator for attempts. This set cannot estimate population coverage. Read-only requests affect operational counts, never voluntary analytics. Run only with operator approval. Inspect the per-row logs, including missing matches. Stop on transport, identity or service errors. This tests hosted responses, not independent chain verification.

## Replay the published archive

Fork this repository and run Public checks on a hosted runner. The workflow uses the locked dependencies and runs `bash reproduce.sh` against the SHA-256 pinned GitHub asset, independently of the local index.ts. Expected raw outputs are 11856736053538119, 960399999 and 1. Boundary observations are diagnostic. No wallet or RPC is required. Share a public run link using the reproduction issue form. Maintainer runs are not external validation.
