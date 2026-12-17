import assert from "node:assert/strict";
import { test } from "node:test";
import { readRuns, readStats } from "../src/log.ts";

test("readRuns and readStats use GET with a limit from 1 to 100", async () => {
  const urls: string[] = [];
  const fetch = (async (url: string, init?: RequestInit) => {
    urls.push(`${init?.method ?? "GET"} ${url}`);
    return new Response(JSON.stringify(url.includes("runs") ? { runs: [{ hash: "0x1" }] } : { runs: 3, passed: 0 }));
  }) as unknown as typeof globalThis.fetch;
  assert.equal((await readRuns(500, { fetch }))[0].hash, "0x1");
  assert.equal((await readStats({ fetch })).runs, 3);
  assert.deepEqual(urls, ["GET https://dapp.huntra.app/api/runs?limit=100", "GET https://dapp.huntra.app/api/stats"]);
});
