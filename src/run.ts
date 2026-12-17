import { readFile, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { parse, starter, starters } from "huntra-backtest";
import { diskCache } from "huntra-lighter";
import { readProof, type Proof } from "huntra-proof";
import { requestProof } from "./api.ts";
import { readRuns, readStats } from "./log.ts";
import { lighterLoader, verifyProof, type Loader } from "./verify.ts";

export const HELP = `huntra-verify: re-run a Huntra proof of backtest on Lighter data.

Usage:
  huntra-verify <proof.json|-> [--json] [--cache-dir <dir>] [--no-cache]
  huntra-verify --api (--starter <id> | --strategy <file>) [--to <unix>] [--attempts <n>] [--save <file>] [--json]
  huntra-verify log [--limit <n>] [--json]

The first form reads the proof file, loads the same Lighter data and runs the engine again.
--api first asks POST https://dapp.huntra.app/api/proof for a report, then re-runs it here.
  Starters: ${starters.map((s) => s.id).join(", ")}
  --from <label> sends the x-huntra-from header, a label for the public run log.
log reads the public run log of the dapp (GET /api/runs and /api/stats).

Exit codes: 0 all rows ok, 1 a row does not match, 2 usage error, 3 other error.`;

export type Io = { out: (s: string) => void; err: (s: string) => void; fetch?: typeof fetch; loader?: Loader; stdin?: () => Promise<string> };

class UsageError extends Error {}
const stdin = async () => { let s = ""; for await (const c of process.stdin) s += c; return s; };
const iso = (t: number) => new Date(t * 1000).toISOString().replace(".000Z", "Z");
const pct = (x: number) => `${(x * 100).toFixed(2)}%`;

/** Runs the CLI. Returns the exit code. */
export async function main(argv: string[], io: Io): Promise<number> {
  let a;
  try {
    a = parseArgs({ args: argv, allowPositionals: true, options: {
      api: { type: "boolean" }, starter: { type: "string" }, strategy: { type: "string" }, to: { type: "string" }, attempts: { type: "string" },
      from: { type: "string" }, save: { type: "string" }, limit: { type: "string" }, json: { type: "boolean" },
      "cache-dir": { type: "string" }, "no-cache": { type: "boolean" }, help: { type: "boolean", short: "h" },
    } });
  } catch (e) { io.err(`${(e as Error).message}\n\n${HELP}`); return 2; }
  const v = a.values, [first] = a.positionals;
  if (v.help) { io.out(HELP); return 0; }
  const num = (x: string | undefined, name: string) => {
    if (x === undefined) return undefined;
    const n = Number(x);
    if (!Number.isInteger(n) || n < 1) throw new UsageError(`${name} must be a whole number, 1 or more.`);
    return n;
  };
  try {
    if (first === "log") return await log(num(v.limit, "--limit") ?? 20, !!v.json, io);
    let proof: Proof;
    if (v.api) {
      if (!!v.starter === !!v.strategy || first) throw new UsageError("With --api, give one of --starter or --strategy, and no file.");
      const s = v.starter ? starter(v.starter) : parse(JSON.parse(await readFile(v.strategy!, "utf8")));
      proof = await requestProof(s, { to: num(v.to, "--to"), attempts: num(v.attempts, "--attempts"), from: v.from, fetch: io.fetch });
      if (v.save) await writeFile(v.save, JSON.stringify(proof, null, 2) + "\n");
    } else {
      if (!first) throw new UsageError("Give a proof file, or --api.");
      try { proof = readProof(first === "-" ? await (io.stdin ?? stdin)() : await readFile(first, "utf8")); }
      catch (e) { throw new UsageError((e as Error).message); }
    }
    const loader = io.loader ?? lighterLoader({ fetch: io.fetch, cache: v["no-cache"] ? undefined : diskCache(v["cache-dir"]) });
    const r = await verifyProof(proof, loader), old = proof.report;
    if (v.json) io.out(JSON.stringify({ ok: r.ok, rows: r.rows, file: { hash: old.hash, dataHash: old.dataHash }, rerun: { hash: r.report.hash, dataHash: r.data.hash, bars: r.data.bars.length }, report: r.report }, null, 2));
    else io.out([
      `${old.market} ${proof.strategy.kind} ${proof.strategy.hours}h, data to ${iso(old.to)}, ${old.attempts} ${old.attempts === 1 ? "attempt" : "attempts"}`,
      `Re-run on ${r.data.bars.length} hourly bars from Lighter. Unseen return ${pct(r.report.unseen.return)}, score ${r.report.unseen.score.toFixed(2)}, ${r.report.passed ? "passed" : "not passed"}.`,
      "",
      ...r.rows.map((x) => `${x.ok ? "ok  " : "FAIL"}  ${x.name}: ${x.text}`),
      "",
      `File report hash    ${old.hash}`,
      `Re-run report hash  ${r.report.hash}`,
      r.ok ? "VERIFIED" : "DOES NOT MATCH",
    ].join("\n"));
    return r.ok ? 0 : 1;
  } catch (e) {
    io.err(e instanceof UsageError ? `${e.message}\n\n${HELP}` : (e as Error).message);
    return e instanceof UsageError ? 2 : 3;
  }
}

async function log(limit: number, json: boolean, io: Io): Promise<number> {
  const [stats, runs] = await Promise.all([readStats({ fetch: io.fetch }), readRuns(limit, { fetch: io.fetch })]);
  if (json) { io.out(JSON.stringify({ stats, runs }, null, 2)); return 0; }
  io.out([
    `${stats.runs} runs, ${stats.passed} passed, ${stats.strategies} strategies, ${stats.markets} markets. Marked as team runs: ${stats.team}.`,
    ...(stats.note ? [stats.note] : []),
    "",
    ...runs.map((r) => `${iso(r.at)}  ${r.market.padEnd(6)}${`${r.kind} ${r.hours}h`.padEnd(14)}${(r.passed ? "passed" : "not passed").padEnd(12)}unseen ${pct(r.unseen).padStart(8)}  score ${r.score.toFixed(2).padStart(5)}  ${r.team ? "team" : r.source.padEnd(4)}  ${r.hash.slice(0, 18)}`),
  ].join("\n"));
  return 0;
}
