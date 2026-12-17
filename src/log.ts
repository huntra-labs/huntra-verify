import { DAPP } from "./api.ts";

/** One row of the public run log: a report that the dapp server made or re-ran. `seen` and `unseen` are returns. */
export type Run = { hash: string; at: number; source: string; team: boolean; market: string; kind: string; hours: number; attempts: number; passed: boolean; seen: number; unseen: number; score: number; luck: number; to: number; strategyHash: string };
export type Stats = { runs: number; passed: number; strategies: number; markets: number; team: number; notMarkedTeam: number; first: number | null; last: number | null; note?: string };

type O = { base?: string; fetch?: typeof fetch };
const read = async <T>(path: string, o: O): Promise<T> => {
  const r = await (o.fetch ?? fetch)(`${o.base ?? DAPP}${path}`, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${path} replied ${r.status}.`);
  return r.json() as Promise<T>;
};

/** Reads the newest runs of the public log, read only. `limit` is 1 to 100. */
export const readRuns = async (limit = 20, o: O = {}) => (await read<{ runs: Run[] }>(`/api/runs?limit=${Math.min(100, Math.max(1, Math.floor(limit)))}`, o)).runs;
/** Reads the totals of the public log, read only. */
export const readStats = (o: O = {}) => read<Stats>("/api/stats", o);
