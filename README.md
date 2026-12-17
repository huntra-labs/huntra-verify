# huntra-verify

Re-run a [Huntra](https://dapp.huntra.app) proof of backtest on Lighter data and check each hash. CLI and library.

A Huntra report says how a strategy did on past Lighter perps data. Do not trust the numbers. Run them again. `huntra-verify` loads the same hourly candles and funding from Lighter, runs the same engine ([huntra-backtest](https://github.com/huntra-labs/huntra-backtest)) and compares the result with the file.

| Row | ok when |
|---|---|
| Strategy | The strategy in the file has the strategy hash in the report. |
| Market data | Lighter returns data with the same data hash, up to the same `to`. |
| Report | The re-run gives the same report, field by field, and the same report hash. |
| Author | The file is signed, and the signature fits the re-run report. Shown only for a signed file. |

## Install

```sh
npm install github:huntra-labs/huntra-verify#v0.1.0
```

Node.js 22 or later. It uses [huntra-lighter](https://github.com/huntra-labs/huntra-lighter), [huntra-backtest](https://github.com/huntra-labs/huntra-backtest), [huntra-proof](https://github.com/huntra-labs/huntra-proof) and viem.

## Quickstart

Verify a proof file that you downloaded from the studio, or that the proof API returned:

```sh
npx huntra-verify proof.json
```

Output of a real run on the BTC trend starter with data to 2026-12-17T00:00:00Z:

```
BTC trend 1h, data to 2026-12-17T00:00:00Z, 1 attempt
Re-run on 4156 hourly bars from Lighter. Unseen return 15.14%, score 0.66, not passed.

ok    Strategy: The strategy in the file has the hash in the report.
ok    Market data: Lighter returns the same price and funding data.
ok    Report: The re-run gives the same results and the same report hash.

File report hash    0xbfd246bc9303dc82fb489306117779da923e063bce073f1d2f474311e8e0fd21
Re-run report hash  0xbfd246bc9303dc82fb489306117779da923e063bce073f1d2f474311e8e0fd21
VERIFIED
```

Ask the Huntra server for a report, then check it here. Both sides read the same Lighter data, so the hashes must be equal:

```sh
npx huntra-verify --api --starter btc-trend --to 1797465600 --save proof.json
```

Change one number in the file and run it again. The Report row fails and the exit code is 1:

```
FAIL  Report: The re-run gives the same results and the same report hash.
DOES NOT MATCH
```

Read the public run log of the dapp:

```sh
npx huntra-verify log --limit 3
```

From code:

```js
import { readFile } from "node:fs/promises";
import { readProof } from "huntra-proof";
import { verifyProof } from "huntra-verify";

const { ok, rows } = await verifyProof(readProof(await readFile("proof.json", "utf8")));
console.log(ok, rows.map((r) => `${r.name} ${r.ok}`).join(", "));
```

## CLI

```
huntra-verify <proof.json|-> [--json] [--cache-dir <dir>] [--no-cache]
huntra-verify --api (--starter <id> | --strategy <file>) [--to <unix>] [--attempts <n>] [--save <file>] [--from <label>] [--json]
huntra-verify log [--limit <n>] [--json]
```

| Option | Use |
|---|---|
| `--api` | Asks `POST https://dapp.huntra.app/api/proof` for a report first. |
| `--starter <id>` | A starter strategy: `btc-trend`, `eth-breakout`, `spy-reversion`, `xau-trend`, `nvda-breakout`, `hype-funding`. |
| `--strategy <file>` | A strategy JSON file. |
| `--to <unix>` | The end of the data, a full hour. Without it, the server uses its last full hour. |
| `--attempts <n>` | Versions that you tried. It sets the luck bar. Default 1. |
| `--save <file>` | Saves the API reply as a proof file. |
| `--from <label>` | Sends the `x-huntra-from` header, a label for the public run log. |
| `--cache-dir`, `--no-cache` | The disk cache of finished Lighter pages. Default `~/.cache/huntra-lighter`. |
| `--json` | Prints rows, both hashes and the re-run report as JSON. |

`log` reads `GET /api/runs` and `GET /api/stats`. It does not write.

Exit codes: 0 all rows ok, 1 a row does not match, 2 usage error or not a proof file, 3 other error (network, Lighter).

## API

| Export | Use |
|---|---|
| `verifyProof(proof, loader?)` | Re-runs and returns `{ ok, rows, report, data }`. |
| `lighterLoader(options?)` | The default loader: Lighter data up to `to`, with an optional cache. |
| `requestProof(strategy, { to, attempts, from, base, fetch })` | Calls the proof API and returns a proof. |
| `readRuns(limit?)`, `readStats()` | The public run log, read only. |

## Limits

- The engine uses hourly prices. It does not see the order book or moves inside the hour.
- Lighter limits requests. The loader waits and tries again on 429, and caches finished pages. A first run can take some seconds.
- Verification shows that the numbers come from the data and the engine. It does not show that the strategy is good.
- A report shows the past. It does not promise profit.

## Tests

```sh
npm test            # offline
npm run test:live   # parity with POST /api/proof, calls Lighter and the dapp
```

The live test asks the API for the BTC trend starter with `to` 1797465600 and checks that the local re-run gives report hash `0xbfd246bc9303dc82fb489306117779da923e063bce073f1d2f474311e8e0fd21`. It sends `x-huntra-from: team`.

## License

Apache-2.0
