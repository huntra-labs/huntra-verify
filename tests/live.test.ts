import assert from "node:assert/strict";
import { test } from "node:test";
import { starter } from "huntra-backtest";
import { requestProof } from "../src/api.ts";
import { verifyProof, lighterLoader } from "../src/verify.ts";

// Parity: the local engine on Lighter data must give the same report hash as the dapp server.
// It calls Lighter and POST /api/proof, so it runs only with HUNTRA_LIVE=1.
const live = process.env.HUNTRA_LIVE !== "1";
const TO = 1797465600; // 2026-12-17T00:00:00Z
const REPORT = "0xbfd246bc9303dc82fb489306117779da923e063bce073f1d2f474311e8e0fd21";

test("BTC trend starter: the local re-run hashes the same as POST /api/proof", { skip: live && "set HUNTRA_LIVE=1", timeout: 300000 }, async () => {
  // x-huntra-from: team labels this call as a team run in the public log of the dapp.
  const proof = await requestProof(starter("btc-trend"), { to: TO, attempts: 1, from: "team" });
  assert.equal(proof.report.hash, REPORT);
  const r = await verifyProof(proof, lighterLoader());
  assert.deepEqual(r.rows.map((x) => [x.name, x.ok]), [["Strategy", true], ["Market data", true], ["Report", true]]);
  assert.equal(r.report.hash, REPORT);
  assert.equal(r.data.hash, "0x508b8badfbaae756fa0859a80908efc3e72149869c90bf63aace765b9984a378");
});
