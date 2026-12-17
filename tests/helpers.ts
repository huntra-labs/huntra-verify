import { backtest, dataHash, starter, type Data } from "huntra-backtest";
import type { Proof } from "huntra-proof";
import type { Loader } from "../src/verify.ts";

/** A random walk with a fixed seed, as BTC data. */
export function walkData(n = 3000): Data {
  let seed = 7, p = 100;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const bars = Array.from({ length: n }, (_, i) => {
    const o = p; p *= 1 + (rnd() - 0.5) * 0.02;
    return { t: i * 3600, o, h: Math.max(o, p) * 1.002, l: Math.min(o, p) * 0.998, c: p, f: (rnd() - 0.5) * 1e-4 };
  });
  return { market: { symbol: "BTC", feeBps: 2, maintenance: 0.03, maxLeverage: 20 }, from: 0, to: n * 3600, bars, hash: dataHash(bars) };
}

/** A loader that returns the walk and records the calls. */
export const fakeLoader = (data = walkData(), calls: [string, number][] = []): Loader => async (symbol, to) => { calls.push([symbol, to]); return data; };

/** A proof that the engine made on the walk. */
export const walkProof = (attempts = 2): Proof => { const strategy = starter("btc-trend"); return { strategy, report: backtest(walkData(), strategy, attempts).report }; };

/** A public test key. It is not a secret and it holds no funds. */
export const TEST_KEY = `0x${"11".repeat(32)}` as const;
