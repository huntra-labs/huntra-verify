import { parse, type Strategy } from "huntra-backtest";
import { readProof, type Proof } from "huntra-proof";

/** The Huntra dapp. The proof API re-runs a backtest on the server with the same engine. */
export const DAPP = "https://dapp.huntra.app";

export type ApiOptions = {
  /** The end of the data, a full hour in unix seconds. Default: the last full hour on the server. */
  to?: number;
  /** Versions that the builder tried. Default 1. */
  attempts?: number;
  /** Base URL. Default {@link DAPP}. */
  base?: string;
  /** A label for the public run log of the dapp, sent as the x-huntra-from header. */
  from?: string;
  fetch?: typeof fetch;
};

/** Asks POST /api/proof for a report. Returns the reply as a proof file. */
export async function requestProof(strategy: Strategy, o: ApiOptions = {}): Promise<Proof> {
  const body: Record<string, unknown> = { strategy: parse(strategy), attempts: o.attempts ?? 1 };
  if (o.to !== undefined) body.to = o.to;
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (o.from) headers["x-huntra-from"] = o.from;
  const r = await (o.fetch ?? fetch)(`${o.base ?? DAPP}/api/proof`, { method: "POST", headers, body: JSON.stringify(body), signal: AbortSignal.timeout(60000) });
  const text = await r.text();
  if (!r.ok) { let e = `The proof API replied ${r.status}.`; try { e = JSON.parse(text).error ?? e; } catch { /* not JSON */ } throw new Error(e); }
  return readProof(text);
}
