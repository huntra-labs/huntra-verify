# Changelog

## v0.1.0

- `verifyProof`: re-runs a proof on Lighter data and returns the rows Strategy, Market data, Report and Author.
- `requestProof`: calls `POST https://dapp.huntra.app/api/proof`, with an optional `x-huntra-from` label.
- `readRuns` and `readStats`: read the public run log of the dapp.
- CLI `huntra-verify <file>`, `--api`, `log`, `--json`. Exit 1 when a row does not match.
- Live parity test: the BTC trend starter with `to` 1797465600 gives the same report hash as the API.
