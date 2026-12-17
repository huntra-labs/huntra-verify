import assert from "node:assert/strict";
import { test } from "node:test";
import { starter } from "huntra-backtest";
import { requestProof } from "../src/api.ts";
import { walkProof } from "./helpers.ts";

test("requestProof posts the strategy, to, attempts and the log label", async () => {
  let sent: { url: string; init: RequestInit } | undefined;
  const fetch = (async (url: string, init: RequestInit) => { sent = { url, init }; return new Response(JSON.stringify(walkProof())); }) as unknown as typeof globalThis.fetch;
  const p = await requestProof({ ...starter("btc-trend"), extra: 1 } as never, { to: 1797465600, attempts: 2, from: "team", fetch });
  assert.equal(sent!.url, "https://dapp.huntra.app/api/proof");
  assert.equal((sent!.init.headers as Record<string, string>)["x-huntra-from"], "team");
  assert.deepEqual(JSON.parse(String(sent!.init.body)), { strategy: starter("btc-trend"), attempts: 2, to: 1797465600 });
  assert.equal(p.report.attempts, 2);
});

test("requestProof shows the error of the API", async () => {
  const fetch = (async () => new Response(JSON.stringify({ error: "Too many requests. Wait one minute." }), { status: 429 })) as unknown as typeof globalThis.fetch;
  await assert.rejects(requestProof(starter("btc-trend"), { fetch }), /Too many requests/);
  const html = (async () => new Response("<html>", { status: 502 })) as unknown as typeof globalThis.fetch;
  await assert.rejects(requestProof(starter("btc-trend"), { fetch: html }), /replied 502/);
});
