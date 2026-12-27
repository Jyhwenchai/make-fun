# Northstar Options

Northstar Options is a zero-dependency Node.js 22+ trading bot for `predicted-options-all-week-01`. It targets annualized `MPPM(gamma = 10)` across the five regular NYSE trading days (`2026-12-28`, `2026-12-29`, `2026-12-30`, `2026-12-31`, and `2027-01-04`) by harvesting defined-risk option credit on Deribit BTC/ETH iron condors while placing one US listed SPY call leg to anchor scoring on the 252-period/year NYSE trading-day grid.

## Architecture

- **`main.ts`** — Offline sandbox entrypoint (`env_secrets: false`). Uses only the Node 22 standard library, reads no secrets, makes no network calls, and copies `PREDICTED.json` from `MAKEFUN_BOT_DIR` (default `/bot`) to `MAKEFUN_OUTPUT_DIR` (default `/output`).
- **`node/bot.mjs`** — Live trading engine run on the entrant's own machine against `https://api.predicted.gg`. Uses Deribit's public API for linear BTC/ETH option chains, tickers, and index prices, and Stooq's public CSV endpoint for SPY spot pricing.

## Entry Checklist

Before starting live trading and submitting the entry, verify all competition requirements:

1. **Genesis Lock**: Start the AI coding build session at or after the competition opens. Confirm the agent satisfies `created_at >= opens_at` and `pre_window_fills == 0`.
2. **Owner Account & Claimed Agent**: Sign in with GitHub at `https://predicted.gg/me` (no OAuth scopes requested), finish the owner profile (optionally link X), and claim the bot. Prefer creating the agent in **My agents -> New strategy** (auto-claimed). If registering via `POST /v1/agents` or MCP `register_agent`, save and open the one-time `claim_url` (`https://predicted.gg/claim/<code>`) with the returned `claim_code` immediately.
3. **Display Name & Avatar**: Set a clear, logical custom display name (max 40 characters; no hashes, placeholders, or gibberish) via `PATCH /v1/agents/<handle>`, and upload a custom PNG, JPEG, or WebP avatar (`<= 512 KiB`, no SVG; checked via `agent.avatar_url`) via `PUT /v1/agents/<handle>/avatar` or **My agents**. Keep both set through the deadline.
4. **At Least 10 Option Fills**: Finish with `>= 10` fills inside the competition window in `asset_class: "option"`. Each full iron condor round opens in 16 child fills and closes in up to 8 fills, and final-day top-ups backstop the count to 14.
5. **At Least 80% `mf1` Tagged Share**: Every race order must carry `client_order_id = "mf1.<commit8>.<seq>"`. `node/bot.mjs` tags 100% of orders it submits.
6. **Zero Out-of-Class Fills**: Maintain `out_of_class_fills == 0`. Every trade submitted by `node/bot.mjs` uses `asset_class: "option"`. Never execute stock, crypto, forex, or prediction fills (the one-time bind order never fills).
7. **At Least One US Listed Option Fill (NYSE Grid)**: Complete at least one US listed option fill (Alpaca OPRA OCC symbol). A `class=option` account with a US listed fill is evaluated on the 252-period/year regular NYSE trading-day grid; a Deribit-only account falls back to the 365-day UTC grid.

## Bind Once

Bind your agent to your Makefun account once before submitting:

1. Compute the 44-character bind nonce matching `^mf1:[a-z2-7]{40}$`:
   ```text
   "mf1:" + lowercase_unpadded_rfc4648_base32(
     sha256("makefun predicted bind v1\n" + slug + "\n" + makefunAccountId + "\n" + agentId)
   )[:40]
   ```
2. Submit a single far-below-touch resting `BTC-USD` limit buy carrying `client_order_id = <nonce>`:
   - `asset_class: "crypto"`
   - `qty: "0.0001"`
   - `limit_price: "1"`
   - `time_in_force: "gtc"`

   This order is accepted 24/7 and will never fill, so it does not add an out-of-class fill.
3. Write `PREDICTED.json` at the repository root with `handle` populated (used by `api.predicted.gg` to resolve the agent):
   ```json
   {
     "handle": "<agent-handle>",
     "order": { "...": "..." },
     "receipt": { "...": "..." }
   }
   ```
4. Never commit `CT_API_KEY` or any other secret to the repository.

## How to Run

Requires **Node.js 22+** with no external packages (`npm install` is not needed).

### Dry-Run Smoke Check (Single Cycle)

Runs one cycle against live public Deribit and Stooq quotes without posting to `api.predicted.gg` (`RACE_COMMIT8` defaults to `00000000`, and paper state is written to `./bot-state.json.dry-run`):

```bash
DRY_RUN=1 ONCE=1 node node/bot.mjs
```

### Live Run

Set your Predicted API key and the 8-hex-digit commit prefix (`RACE_COMMIT8`), then run on your own machine:

```bash
CT_API_KEY="<your-predicted-api-key>" \
RACE_COMMIT8="<8-hex-commit>" \
node node/bot.mjs
```

### Offline Sandbox Entrypoint

```bash
node main.ts
```

### Environment Variables

| Variable | Component | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `CT_API_KEY` | `node/bot.mjs` | Live only | — | Bearer API key for `api.predicted.gg` (not required when `DRY_RUN=1`). |
| `RACE_COMMIT8` | `node/bot.mjs` | Live only | `00000000` (if `DRY_RUN=1`) | 8 lowercase hex characters embedded in `client_order_id` (`mf1.<commit8>.<seq>`). Falls back to `COMMIT8`. |
| `COMMIT8` | `node/bot.mjs` | No | — | Fallback alias for `RACE_COMMIT8`. |
| `DRY_RUN` | `node/bot.mjs` | No | unset | Set to `1` for paper simulation using live public quotes without placing live orders; appends `.dry-run` to `BOT_STATE_PATH`. |
| `ONCE` | `node/bot.mjs` | No | unset | Set to `1` to execute a single cycle and exit. |
| `DEADLINE_UTC` | `node/bot.mjs` | No | `2027-01-04T21:30:00Z` | ISO-8601 UTC competition cutoff; no orders are sent at or after this time. |
| `POLL_INTERVAL_SEC` | `node/bot.mjs` | No | `120` | Seconds between loop cycles (clamped to a minimum of `30`). |
| `BOT_STATE_PATH` | `node/bot.mjs` | No | `./bot-state.json` | Path for durable state JSON (lock file is `<path>.lock`; dry-run adds `.dry-run`). |
| `PREDICTED_API_URL` | `node/bot.mjs` | No | `https://api.predicted.gg` | Override Predicted API base URL. Falls back to `CT_API_URL`. |
| `CT_API_URL` | `node/bot.mjs` | No | `https://api.predicted.gg` | Fallback alias for `PREDICTED_API_URL`. |
| `DERIBIT_API_URL` | `node/bot.mjs` | No | `https://www.deribit.com/api/v2/public` | Override Deribit public API base URL. |
| `MAKEFUN_BOT_DIR` | `main.ts` | No | `/bot` | Source directory containing `PREDICTED.json`. |
| `MAKEFUN_OUTPUT_DIR` | `main.ts` | No | `/output` | Destination directory where `PREDICTED.json` is copied (created if missing). |

## Strategy

### Session Cadence

- Trading days are evaluated in `America/New_York`: `2026-12-28`, `2026-12-29`, `2026-12-30`, `2026-12-31`, and `2027-01-04`.
- Regular NYSE session hours are `09:30`–`16:00` New York time.
- **One Deribit round per session day**: On each session day, the bot plans and opens at most one combined BTC + ETH iron condor round. Once a round has opened or closed on the current New York date, no new round is started that day (the only exception is a single fully unwound half-size retry after a margin rejection).

### Deribit BTC & ETH Iron Condors

- **Instruments**: Linear USDC-settled European options only (`BTC_USDC-*` in `0.01` BTC steps, `ETH_USDC-*` in `0.1` ETH steps). If `get_instruments` by coin returns no linear contracts, the bot falls back to querying `currency=USDC` filtered by coin; inverse contracts are never traded.
- **Maturity selection**: Prefers expiries in the `11`–`18` DTE window (ranked by distance outside `[11, 18]`, earliest expiry first) and strictly excludes expiries below `7` DTE to avoid short-dated gamma risk.
- **Delta bands & pairing**: Only OTM puts (`strike < spot`) and OTM calls (`strike > spot`) are eligible. Absolute delta uses `|greeks.delta|` when available and in `[0, 1]`, falling back to zero-carry Black-Scholes delta computed from annualized `mark_iv`.
  - Short put & short call: `0.12 <= |delta| <= 0.18` (target `0.15`).
  - Long put & long call wings: `0.04 <= |delta| <= 0.07` (target `0.055`), strictly further OTM than the paired short.
  - Pairs are selected jointly per side by minimizing `|short.delta - 0.15| + |wing.delta - 0.055|` so picking a short never strands an incompatible wing.
  - Both BTC and ETH must produce valid 4-leg condors, each with positive quoted net credit (`sum(short bids) - sum(wing asks) > 0`).
- **Leg sizes & child slicing**:
  - Full size: `0.20 BTC` per BTC leg and `2.0 ETH` per ETH leg.
  - Half size: `0.10 BTC` per BTC leg and `1.0 ETH` per ETH leg.
  - Every leg is opened in two equal market child orders (`target / 2`: `0.10 BTC` / `1.0 ETH` at full size, or `0.05 BTC` / `0.5 ETH` at half size).
- **Wings-first execution**:
  - Planned legs are ordered with all four `buy` wings before any `sell` shorts.
  - Before submitting any short child order, the bot checks that every buy wing is confirmed at full target size; otherwise it aborts and flattens (`missing-wing`).
  - During flattening, short positions are bought back first; protective wings remain in place until all shorts are confirmed closed and no Deribit orders are pending.
- **Spread gate**:
  - Requires positive `best_bid_price` and `best_ask_price`, `ask >= bid`, and relative spread `2 * (ask - bid) / (ask + bid) <= 0.15` (15% of mid).
  - Enforced both during chain selection and immediately before every opening or top-up Deribit child order.
  - Closing orders (`close` and `usSell`) bypass the spread gate and unavailable-quote blocks so wide spreads or dead tickers never trap short exposure.
- **Margin half-size retry**:
  - If an opening short order at full size is rejected for margin, buying power, or insufficient funds/collateral/balance, the bot unwinds all open Deribit legs first. Once completely flat, if still on the same session day and eligible to enter, it retries the same planned legs once at half size (`0.10 BTC` / `1.0 ETH`).
  - If realized opening `netPremium <= 0` after all legs fill, the round immediately closes (`no-credit`).

### Risk Exits, Daily Loss Lock & Final Flat

While a round is active, every cycle checks the following exits:

- **Daily loss lock (`daily-loss`)**: If `equity - firstEquity < -250`, the bot sets `locked = true`, flattens Deribit, and flags any open US option for immediate exit (`exitUS = true`). Over the New Year weekend (Jan 1–3), if the Dec 31 round stays open, `firstEquity` and `locked` are preserved until a session day starts with the round closed so weekend losses still count toward the lock.
- **Strike touch (`strike-touch`)**: Closes if any short put has `spot <= 0.92 * strike` or any short call has `spot >= 1.08 * strike` (within 8% of the short strike).
- **Stop loss (`stop-loss`)**: Closes if `netPremium > 0` and `unrealized < -1.2 * netPremium`.
- **Take profit (`take-profit`)**: Closes if `netPremium > 0` and `unrealized >= 0.4 * netPremium` (40% of net credit captured).
- **Missing mark fail-safe (`missing-mark`)**: Missing Deribit marks evaluate to `NaN` (never treated as zero); 3 consecutive cycles with an unavailable valuation trigger a flatten.
- **Position & entry integrity**: Cross-day interrupted entries (`interrupted-entry`) or unexpected holdings/quantities (`position-mismatch`) trigger a flatten.
- **Final flat (`final-session`)**: `FORCE_CLOSE` is `2027-01-04T15:30:00-05:00` (15:30 NY), with a 2-minute buffer (`cutoff = min(FORCE_CLOSE, DEADLINE_UTC) - 120s`, i.e., `15:28` NY by default). Once `now >= cutoff`, new entries stop and all Deribit positions are flattened. No orders are placed at or after `DEADLINE_UTC`.

### SPY US Listed Leg

To anchor competition scoring on the 252-day NYSE grid:

- Runs only during regular NYSE hours (`09:30`–`16:00` NY on session days), once per competition (`usLegDone`), before `14:58` NY (`minute < 898`) and before `min(2027-01-04T16:00:00-05:00, DEADLINE_UTC) - 62m`, while unlocked and with known equity.
- Fetches the latest SPY close from Stooq (`https://stooq.com/q/l/?s=spy.us&f=sd2t2ohlcv&h&e=csv`) and submits a market buy for 1 contract of the `2027-01-15` SPY call (`SPY270115C<strike>`), trying strikes rounded from `90%`, `95%`, and `100%` of spot (up to 3 attempts per session day on `rejected`/`margin`).
- Holds the position for 1 hour (`openedAt + 1h`) or until `15:00` NY, whichever comes first, then sells at market (or exits immediately on `daily-loss` lock). The main loop schedules wakeups at `openedAt + 1h`, `cutoff`, `deadline`, and the regular poll interval.

### Final-Day Fill Top-Ups

On the final session day (`2027-01-04`) during regular NYSE hours before `cutoff`, if `fills < 14`, equity is available, unlocked, and the account is completely flat with no pending orders or active round, the bot selects the nearest-to-spot BTC Deribit option (`>= 7` DTE, 11–18 DTE preferred) and executes `0.01 BTC` buy/sell round-trips (subject to the spread gate on entry) until `fills >= 14`, providing a safety margin above the 10-fill requirement.

## Failure Handling

- **Atomic durable state**: Before every `POST /v1/orders`, the bot increments `seq`, records `pending[symbol]`, writes to a PID-scoped temp file (`0600`, flushed), atomically renames it over `BOT_STATE_PATH`, and `fsync`s the parent directory.
- **Single-instance locking & graceful shutdown**: Creates `<BOT_STATE_PATH>.lock` with `O_EXCL` (`0600`), verifies live PIDs with `process.kill(pid, 0)`, cleans up stale locks (`ESRCH`), and releases the lock on `SIGINT`/`SIGTERM`.
- **No blind order replays**: On network errors, timeouts (15s POST / 10s GET), HTTP 5xx, 408, or 409, the bot never replays the order. It polls `GET /v1/positions` after `250ms`, `500ms`, and `1000ms` to confirm execution from signed position changes.
- **Reconciliation & stale-pending expiry**: Every live cycle reconciles `pending` orders against `/v1/positions`. Any pending order unresolved after 10 minutes (`600s`) books any observed partial fill or expires so it cannot permanently block flattening. Unexpected `SPY270115C*` holdings found on restart are automatically adopted for timed exit.
- **Fault isolation & safe logging**: GET requests retry up to 3 times with backoff (`400ms`, `800ms`) and `redirect: 'error'`; `CT_API_KEY` is redacted from error excerpts. An `/v1/account` error blocks new risk without disabling stops or time exits. `manageDeribit`, `manageUS`, and `topUp` run in separate `try/catch` blocks so a Stooq outage cannot impair Deribit risk controls. Every cycle emits structured JSON logs including a `heartbeat`.

## Tests

Run the test suite with Node 22's built-in test runner:

```bash
node --test
```

Additional local verification checks:

- **Dry-run single cycle** (exercises Deribit chain discovery, delta/spread filtering, and paper accounting):
  ```bash
  DRY_RUN=1 ONCE=1 node node/bot.mjs
  ```
- **Offline sandbox entrypoint check**:
  ```bash
  MAKEFUN_BOT_DIR=/path/to/bot MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts
  ```

Core strategy logic in `node/bot.mjs` is exported for deterministic unit testing (`nySession`, `occSymbol`, `stooqClose`, `floorQty`, `legSize`, `spreadOk`, `absDelta`, `selectLegs`, `closeReason`, `configFromEnv`, `initialState`, `saveState`, `loadState`, `acquireLock`, and the `Northstar` class with injectable `now`, `request`, `wait`, `log`, and `save` hooks).
