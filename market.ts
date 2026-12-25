import { SOL_PAIRING } from "./pairing.ts";
export const frames = {
  "1m": 60,
  "5m": 300,
  "15m": 900,
  "1h": 3600,
  "4h": 14400,
  "1d": 86400,
} as const;
export type Frame = keyof typeof frames;
export type Candle = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};
export type Fill = {
  time: number;
  price: number;
  volume: number;
  buy: boolean;
  signature: string;
};
export type Market = {
  pool: string;
  migrated: boolean | null;
  reserve: number | null;
  price: number | null;
  solUsd: number | null;
  candles: Candle[];
  trades: Fill[];
  observedAt: number;
  historyAt: number | null;
  chainLive: boolean;
  partial: boolean;
};
export function isFrame(value: string): value is Frame {
  return Object.hasOwn(frames, value);
}
export function priceFromSqrt(q: string) {
  // Raw quote/base ratio from the Q64.64 pool price, before decimal scaling.
  const p = (Number(q) / 2 ** 64) ** 2;
  if (!Number.isFinite(p) || p <= 0) throw Error("Invalid DBC price");
  return p;
}
export function readHistory(
  raw: unknown,
  mint: string,
  frame: Frame,
): Candle[] {
  const body = raw as {
    meta?: { base?: { address?: string }; quote?: { address?: string } };
    data?: { attributes?: { ohlcv_list?: unknown } };
  };
  const rows = body?.data?.attributes?.ohlcv_list;
  if (
    !Array.isArray(rows) ||
    body.meta?.base?.address !== mint ||
    body.meta?.quote?.address !== SOL_PAIRING.quoteMint
  )
    throw Error("Market mismatch");
  const unique = new Map<number, Candle>();
  for (const row of rows) {
    if (
      !Array.isArray(row) ||
      row.length < 6 ||
      !row.slice(0, 6).every(Number.isFinite)
    )
      continue;
    const [time, open, high, low, close, volume] = row;
    if (
      time <= 0 ||
      time % frames[frame] !== 0 ||
      time > Date.now() / 1000 + 5 ||
      low <= 0 ||
      high < Math.max(open, close) ||
      low > Math.min(open, close) ||
      volume < 0
    )
      continue;
    unique.set(time, { time, open, high, low, close, volume });
  }
  return [...unique.values()].sort((a, b) => a.time - b.time);
}
// Oldest first. RPC order breaks ties between swaps in the same second.
// Never add a provider's volume to an overlapping on-chain bucket.
export function candlesFor(
  frame: Frame,
  history: Candle[],
  swaps: Fill[],
  coveredFrom: number,
) {
  const step = frames[frame],
    bars = new Map(history.map((x) => [x.time, x]));
  const live = new Map<number, Candle>();
  for (const f of swaps) {
    const time = Math.floor(f.time / step) * step;
    let bar = live.get(time);
    if (!bar) {
      bar = {
        time,
        open: f.price,
        close: f.price,
        high: f.price,
        low: f.price,
        volume: 0,
      };
      live.set(time, bar);
    }
    bar.close = f.price;
    bar.high = Math.max(bar.high, f.price);
    bar.low = Math.min(bar.low, f.price);
    bar.volume += f.volume;
  }
  for (const [time, bar] of live) {
    const old = bars.get(time);
    if (!old || time >= coveredFrom) bars.set(time, bar);
    else if (time === history.at(-1)?.time)
      bars.set(time, {
        ...old,
        high: Math.max(old.high, bar.high),
        low: Math.min(old.low, bar.low),
        close: bar.close,
        volume: Math.max(old.volume, bar.volume),
      });
  }
  return [...bars.values()].sort((a, b) => a.time - b.time).slice(-500);
}
