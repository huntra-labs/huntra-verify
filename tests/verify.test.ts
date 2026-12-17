import assert from "node:assert/strict";
import { test } from "node:test";
import { messageOf } from "huntra-proof";
import { privateKeyToAccount } from "viem/accounts";
import { verifyProof } from "../src/verify.ts";
import { fakeLoader, TEST_KEY, walkData, walkProof } from "./helpers.ts";

const failed = (rows: { name: string; ok: boolean }[]) => rows.filter((r) => !r.ok).map((r) => r.name);

test("a proof from the engine passes and reads the data with its to", async () => {
  const calls: [string, number][] = [], p = walkProof();
  const r = await verifyProof(p, fakeLoader(undefined, calls));
  assert.ok(r.ok);
  assert.deepEqual(r.rows.map((x) => x.name), ["Strategy", "Market data", "Report"]);
  assert.deepEqual(calls, [["BTC", p.report.to]]);
});

test("an edited result, other data or an edited strategy fails the right row", async () => {
  const p = walkProof(), d = walkData();
  assert.deepEqual(failed((await verifyProof({ ...p, report: { ...p.report, unseen: { ...p.report.unseen, return: 0.5 } } }, fakeLoader())).rows), ["Report"]);
  const other = { ...d, bars: d.bars.map((b, i) => (i === 10 ? { ...b, c: b.c * 1.01 } : b)), hash: "0x01" as const };
  assert.deepEqual(failed((await verifyProof(p, fakeLoader(other))).rows), ["Market data", "Report"]);
  assert.deepEqual(failed((await verifyProof({ ...p, strategy: { ...p.strategy, p: [13, 60] } }, fakeLoader())).rows), ["Strategy", "Report"]);
});

test("the author row checks the signature against the re-run report", async () => {
  const p = walkProof(), me = privateKeyToAccount(TEST_KEY), author = { address: me.address, signature: await me.signMessage({ message: messageOf(p.report) }) };
  assert.ok((await verifyProof({ ...p, author }, fakeLoader())).ok);
  // A signature on an edited report fails, even when the edited report keeps its own hash.
  const edited = { ...p.report, attempts: 1 }, sig = await me.signMessage({ message: messageOf(edited) });
  assert.deepEqual(failed((await verifyProof({ ...p, author: { address: me.address, signature: sig } }, fakeLoader())).rows), ["Author"]);
});
