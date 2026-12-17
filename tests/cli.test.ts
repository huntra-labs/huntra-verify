import assert from "node:assert/strict";
import { test } from "node:test";
import { main, type Io } from "../src/run.ts";
import { fakeLoader, walkProof } from "./helpers.ts";

const run = async (args: string[], extra: Partial<Io> = {}) => {
  const out: string[] = [], err: string[] = [];
  const code = await main(args, { out: (s) => out.push(s), err: (s) => err.push(s), loader: fakeLoader(), ...extra });
  return { code, out: out.join("\n"), err: err.join("\n") };
};

test("a good proof from stdin prints ok rows and exits 0", async () => {
  const p = walkProof();
  const r = await run(["-"], { stdin: async () => JSON.stringify(p) });
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /ok {4}Strategy/);
  assert.match(r.out, /ok {4}Market data/);
  assert.match(r.out, /ok {4}Report/);
  assert.match(r.out, /VERIFIED$/);
  const j = JSON.parse((await run(["-", "--json"], { stdin: async () => JSON.stringify(p) })).out);
  assert.equal(j.ok, true);
  assert.equal(j.rerun.hash, p.report.hash);
});

test("an edited proof exits 1", async () => {
  const p = walkProof();
  p.report.unseen.return = 0.5;
  const r = await run(["-"], { stdin: async () => JSON.stringify(p) });
  assert.equal(r.code, 1);
  assert.match(r.out, /FAIL {2}Report/);
  assert.match(r.out, /DOES NOT MATCH$/);
});

test("--api posts the starter with the team label, then re-runs", async () => {
  const sent: RequestInit[] = [];
  const fetch = (async (_: string, init: RequestInit) => { sent.push(init); return new Response(JSON.stringify(walkProof(1))); }) as unknown as typeof globalThis.fetch;
  const r = await run(["--api", "--starter", "btc-trend", "--to", "1797465600", "--from", "team"], { fetch });
  assert.equal(r.code, 0, r.err);
  assert.equal((sent[0].headers as Record<string, string>)["x-huntra-from"], "team");
  assert.equal(JSON.parse(String(sent[0].body)).to, 1797465600);
});

test("log prints the totals and the runs", async () => {
  const fetch = (async (url: string) => new Response(JSON.stringify(url.endsWith("stats")
    ? { runs: 1, passed: 0, strategies: 1, markets: 1, team: 1, notMarkedTeam: 0, first: 1, last: 1 }
    : { runs: [{ hash: "0xbfd246bc9303dc82fb489306117779da923e063bce073f1d2f474311e8e0fd21", at: 1797517756, source: "api", team: true, market: "BTC", kind: "trend", hours: 1, attempts: 1, passed: false, seen: -0.186144, unseen: 0.15138, score: 0.6577, luck: 1, to: 1797465600, strategyHash: "0x9e" }] }))) as unknown as typeof globalThis.fetch;
  const r = await run(["log", "--limit", "5"], { fetch });
  assert.equal(r.code, 0);
  assert.match(r.out, /^1 runs, 0 passed/);
  assert.match(r.out, /BTC {3}trend 1h {6}not passed {2}unseen {3}15\.14% {2}score {2}0\.66 {2}team/);
});

test("usage errors exit 2", async () => {
  assert.equal((await run([])).code, 2);
  assert.equal((await run(["--api"])).code, 2);
  assert.equal((await run(["--api", "--starter", "btc-trend", "--strategy", "x.json"])).code, 2);
  assert.equal((await run(["-"], { stdin: async () => "{}" })).code, 2);
  assert.equal((await run(["log", "--limit", "0"])).code, 2);
  assert.equal((await run(["--nope"])).code, 2);
});

test("--strategy reads a strategy file", async () => {
  const { writeFile, mkdtemp, rm } = await import("node:fs/promises");
  const { join } = await import("node:path");
  const dir = await mkdtemp(join(import.meta.dirname, ".tmp-")), file = join(dir, "s.json");
  try {
    await writeFile(file, JSON.stringify(walkProof().strategy));
    let body: { strategy: { kind: string } } | undefined;
    const fetch = (async (_: string, init: RequestInit) => { body = JSON.parse(String(init.body)); return new Response(JSON.stringify(walkProof(1))); }) as unknown as typeof globalThis.fetch;
    assert.equal((await run(["--api", "--strategy", file], { fetch })).code, 0);
    assert.equal(body!.strategy.kind, "trend");
  } finally { await rm(dir, { recursive: true }); }
});

test("a network or Lighter error exits 3", async () => {
  const r = await run(["-"], { stdin: async () => JSON.stringify(walkProof()), loader: async () => { throw new Error("Lighter replied 503."); } });
  assert.equal(r.code, 3);
  assert.match(r.err, /Lighter replied 503/);
});
