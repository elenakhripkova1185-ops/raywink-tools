import { TOTAL_SUPPLY } from "./presets";
import { buildRaywinkCurve } from "./solana/curve";

const start = BigInt(buildRaywinkCurve().sqrtStartPrice.toString());
const scale = 1n << 128n; // Q64.64 squared. Both assets use 9 decimals.
export const minimumUsd = 4_000;
export const initialSol = Number(start * start * TOTAL_SUPPLY) / Number(scale);

export function valueOpening(
  tick: { price?: unknown; bid?: unknown; time?: unknown },
  now = Date.now(),
) {
  const timestamp = typeof tick.time === "string" ? Date.parse(tick.time) : NaN;
  if (
    !Number.isFinite(timestamp) ||
    timestamp > now + 3000 ||
    now - timestamp > 30000
  )
    throw new Error("Stale SOL/USD ticker.");
  function parse(value: unknown) {
    if (
      typeof value !== "string" ||
      !/^\d{1,7}(?:\.\d{1,8})?$/.test(value) ||
      Number(value) <= 0
    )
      throw new Error("Invalid SOL/USD ticker.");
    const [whole, fraction = ""] = value.split(".");
    return BigInt(whole + fraction.padEnd(8, "0"));
  }
  const price = parse(tick.price);
  const bid = parse(tick.bid);
  const usd = price < bid ? price : bid;
  const cents = (start * start * TOTAL_SUPPLY * usd) / (scale * 1_000_000n);
  return {
    initialSol,
    solUsd: Number(usd) / 1e8,
    timestamp,
    openingUsd: Number(cents) / 100,
    eligible: cents >= BigInt(minimumUsd * 100),
  };
}

export async function readOpening() {
  const response = await fetch(
    "https://api.exchange.coinbase.com/products/SOL-USD/ticker",
    {
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
      headers: { Accept: "application/json" },
    },
  );
  if (!response.ok) throw new Error("SOL/USD unavailable.");
  return valueOpening(await response.json());
}
