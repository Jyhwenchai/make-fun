# Northstar Crypto · predicted-crypto-week-02

## Runtime boundaries

- Use Node.js 22 standard library modules only. Run offline tests from the repository root with `node --test node/bot.test.mjs` or `npm --prefix node test`.
- Keep `main.ts` offline. The sandbox has no network and uses `env_secrets: false`. It only copies `PREDICTED.json` from the bot directory to the output directory.
- The live entrypoint is `node/bot.mjs`. Both live and dry runs contact external services. `DRY_RUN=1` suppresses order submission. `ONCE=1` limits execution to one cycle and can still trade.
- Inject the credential through `CT_API_KEY` only. Send it only to the configured predicted.gg API. Keep secrets, wallet addresses and runtime state out of source files and logs. Use a mock transport and a temporary state directory for tests.
- The default window runs from 2026-12-28T21:54:00Z to 2027-01-04T21:54:00Z. Preserve the guard against pre-window orders.

## Strategy and order handling

- Trade only `BTC-PERP.HYPERLIQUID` and `ETH-PERP.HYPERLIQUID`. Hyperliquid supplies public `allMids` and completed 1h and 15m `candleSnapshot` data. Use predicted.gg for `GET /v1/account`, `GET /v1/positions` and `POST /v1/orders`.
- Require both coins to agree on EMA20, 1h and 4h momentum, with each 4h range above 0.6%. Target 18% and 12% of equity respectively in three slices each, once per UTC day. Send market orders with `asset_class: "crypto"` and `time_in_force: "gtc"`.
- Every order including exits and fill top-ups needs `client_order_id = mf1.<commit8>.<seq>`. Read `COMMIT8` or `RACE_COMMIT8`. Persist the intent and incremented sequence before sending. Keep ambiguous attempts reserved. Only a definitive first-slice refusal permits a retry after cooldown.
- Use net daily equity change for the +300 / −200 USD exits and the +120 USD trailing trigger with an 80 USD floor and 50 USD drawdown. Close an individual leg at 1.2% adverse movement. A close locks the UTC day for core trades.
- Flatten at 23:30 UTC and two hours before the deadline. In the last 12 hours a flat book with fewer than 12 confirmed fills may make small BTC round-trips until 15 minutes before the deadline. Continue pending exits past all entry cutoffs.
- Preserve the PID lock, atomic state writes and validation. Retain `exitLock` until a fresh positions snapshot confirms the account is flat. Price-feed failures must never gate dollar exits, forced closes or pending exit retries.

## Account and binding

- Preserve the genesis constraints for this window. The agent must be created at or after 2026-12-26T18:30:00Z with zero pre-window fills. The owner should claim the agent at [predicted.gg](https://predicted.gg/me) and maintain a descriptive name and a custom avatar.
- Use only crypto instruments. Keep the per-order opening cap of 25% of equity, 5× perpetual leverage ceiling, minimum of 10 window fills, and at least 80% tagged orders in mind. The strategy targets 12 fills and tags every trading order.
- `node/bind.mjs` is a separate one-time operation. It posts a resting BTC-USD limit buy for 0.0001 at USD 1 with GTC and writes the handle, order and receipt to `PREDICTED.json`. Keep the receipt intact during development and testing.
- The binding ID is `mf1:` followed by the first 40 lowercase, unpadded RFC 4648 base32 characters of the SHA-256 digest of `makefun predicted bind v1\n<slug>\n<makefunAccountId>\n<agentId>`. Trading orders use the separate dotted ID format above.
