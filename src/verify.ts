import { backtest, strategyHash, type Data, type Report } from "huntra-backtest";
import { diskCache, load, market, type Options } from "huntra-lighter";
import { messageOf, type Proof } from "huntra-proof";
import { verifyMessage } from "viem";

export type Row = { name: string; ok: boolean; text: string };
export type Loader = (symbol: string, to: number) => Promise<Data>;

/** Reads hourly Lighter data up to `to`, with an optional cache. This is the default loader. */
export const lighterLoader = (o: Options = {}): Loader => async (symbol, to) => load(await market(symbol, o), to, o) as Promise<Data>;

/**
 * Re-runs the backtest of a proof on Lighter data with the same `to`, and compares.
 * Rows: Strategy, Market data, Report and, when the file has an author, Author. Same rows as the Huntra studio.
 */
export async function verifyProof(proof: Proof, loader: Loader = lighterLoader({ cache: diskCache() })): Promise<{ report: Report; rows: Row[]; ok: boolean; data: Data }> {
  const old = proof.report, data = await loader(proof.strategy.market, old.to), a = proof.author;
  const { report } = backtest(data, proof.strategy, old.attempts);
  const rows: Row[] = [
    { name: "Strategy", ok: old.strategyHash === strategyHash(proof.strategy), text: "The strategy in the file has the hash in the report." },
    { name: "Market data", ok: old.dataHash === data.hash, text: "Lighter returns the same price and funding data." },
    { name: "Report", ok: old.hash === report.hash && JSON.stringify(old) === JSON.stringify(report), text: "The re-run gives the same results and the same report hash." },
  ];
  // The message comes from the new report, so a signature on an edited report fails.
  if (a) rows.push({ name: "Author", ok: await verifyMessage({ address: a.address, message: messageOf(report), signature: a.signature }).catch(() => false), text: `${a.address} signed this report.` });
  return { report, rows, ok: rows.every((r) => r.ok), data };
}
