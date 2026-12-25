# Raywink Tools
Standalone TypeScript helpers for Solana markets. No wallet, RPC or dependencies.
Run with Node 24 or later using `node --test tools.test.mjs`.
- market.ts groups chronological fills into OHLCV bars. Set coveredFrom to the first fully covered Unix second. Only matching SOL history is accepted.
- mint-suffix.ts validates 1–3 case-sensitive Base58 characters. It does not generate keys.
- pairing.ts defines the wrapped SOL quote mint.
Amounts use JavaScript numbers for display, not settlement.
