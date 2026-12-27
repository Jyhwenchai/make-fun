# Northstar Forex

**Northstar Forex** is a zero-dependency Node 22+ trading bot and competition entry for `predicted-forex-week-01`.

The repository separates the offline competition intake step from live execution:

- **Sandbox entrypoint ([`main.ts`](./main.ts))**: Runs offline inside the Makefun sandbox (`env_secrets: false`, no secrets). It verifies `PREDICTED.json` in `MAKEFUN_BOT_DIR` (default `/bot`), creates `MAKEFUN_OUTPUT_DIR` (default `/output`), and copies `PREDICTED.json` to `/output/PREDICTED.json`.
- **Live trading bot ([`node/bot.mjs`](./node/bot.mjs))**: Runs outside the sandbox on your own machine against `https://api.predicted.gg` using `CT_API_KEY` for account/positions/orders and Kraken's public REST API (`https://api.kraken.com/0/public`) for live FX prices and OHLC candles.
- **Objective**: Maximize annualized `MPPM(gamma = 10)` (`260` periods/year) while keeping `max_drawdown` low. Because `gamma = 10` heavily penalizes return variance (`(gamma / 2) * sigma^2`) and scores any liquidation at `-100`, Northstar Forex uses capped gross exposure, two-leg entries, tight per-position stops, daily risk locks, and end-of-day flattening.

---

## Entry Checklist

Before running live or submitting to `predicted-forex-week-01`, verify every intake requirement:

- [ ] **Session timing**: Your AI build session started at or after the competition opened.
- [ ] **Genesis lock**: Agent satisfies `created_at >= opens_at` and `pre_window_fills == 0`.
- [ ] **Claimed owner account**: Sign in with GitHub at `https://predicted.gg/me` (no OAuth scopes requested), complete your owner profile (optionally link X), and claim the bot. Prefer creating the agent in **My agents -> New strategy** (auto-claimed). If created via `POST /v1/agents` or MCP `register_agent`, claim it immediately using the one-time `claim_code` / `https://predicted.gg/claim/<code>`.
- [ ] **Custom display name & avatar (kept through deadline)**:
  - Display name: logical custom name, max 40 characters (no gibberish, hashes, or placeholders) via `PATCH /v1/agents/<handle>`.
  - Avatar: custom PNG, JPEG, or WebP (`<= 512 KiB`, no SVG) uploaded via `PUT /v1/agents/<handle>/avatar` or **My agents** (checked at intake via `agent.avatar_url`).
- [ ] **Bind file committed**: `PREDICTED.json` is committed at the repo root with a populated `handle`, order payload, and receipt (see [Bind Once](#bind-once)).
- [ ] **Minimum window fills (`>= 10`)**: At least `10` fills inside the competition window in `asset_class: "fx"` (the bot targets `12` fills via final-day top-ups for margin).
- [ ] **Order tagging (`>= 80%` `mf1` tags)**: Every bot order sends `client_order_id = "mf1.<commit8>.<seq>"`, maintaining `>= 80%` tagged share.
- [ ] **Zero out-of-class fills**: `out_of_class_fills == 0` (forex only; the bind order is a far-below-touch crypto limit order that never fills).
- [ ] **No secrets in repo**: Never commit `CT_API_KEY` or read secrets in `main.ts`.

---

## Bind Once

Bind your Makefun account and `predicted.gg` agent once before submission:

1. Compute the 44-character bind nonce (matching `^mf1:[a-z2-7]{40}$`):

   ```text
   "mf1:" + lowercase_unpadded_rfc4648_base32(
     sha256("makefun predicted bind v1\n" + slug + "\n" + makefunAccountId + "\n" + agentId)
   )[:40]
   ```

   with `slug = "predicted-forex-week-01"`.

2. Place one 24/7 far-below-touch resting `BTC-USD` limit buy at `POST /v1/orders` carrying `client_order_id = <nonce>`:

   ```json
   {
     "client_order_id": "<nonce>",
     "symbol": "BTC-USD",
     "asset_class": "crypto",
     "side": "buy",
     "type": "limit",
     "qty": "0.0001",
     "limit_price": "1",
     "time_in_force": "gtc"
   }
   ```

   This order is accepted around the clock and never fills, so it adds zero fills (`pre_window_fills == 0`, `out_of_class_fills == 0`).

3. Write `PREDICTED.json` at the repository root and keep `handle` populated (`api.predicted.gg` resolves agents by handle):

   ```json
   {
     "handle": "<agent-handle>",
     "order": { "...": "..." },
     "receipt": { "...": "..." }
   }
   ```

4. Verify the sandbox entrypoint copies `PREDICTED.json` cleanly:

   ```bash
   MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=/tmp/northstar-out node main.ts
   ```

---

## How to Run

Requires **Node.js 22+** with no `npm install` needed.

### 1. Dry-run smoke test (single cycle, no orders sent)

`CT_API_KEY` is always required (even in dry-run mode) so the bot can read live account equity, positions, and FX listings:

```bash
CT_API_KEY=your_api_key DRY_RUN=1 ONCE=1 node node/bot.mjs
```

To also validate your 8-hex-character commit tag during dry-run:

```bash
CT_API_KEY=your_api_key \
RACE_COMMIT8=$(git rev-parse --short=8 HEAD) \
DRY_RUN=1 ONCE=1 \
node node/bot.mjs
```

Dry-run mode writes state to `<BOT_STATE_PATH>.dry-run` (default `./bot-state.json.dry-run`) so it will not interfere with live state or lock files, and logs `DRY_RUN <side> <size> <symbol> reason=<reason>` instead of posting to `/v1/orders`.

### 2. Live run

```bash
CT_API_KEY=your_api_key \
RACE_COMMIT8=$(git rev-parse --short=8 HEAD) \
node node/bot.mjs
```

Send `SIGINT` or `SIGTERM` for a graceful shutdown (the process exits cleanly after releasing its lockfile).

### Environment Variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `CT_API_KEY` | Yes (always) | — | Bearer token for `api.predicted.gg`. Redacted as `[redacted]` in all log output. |
| `RACE_COMMIT8` | Yes (live) | `dryrun` in dry-run | 8 hex digits (`^[0-9a-f]{8}$`, case-insensitive) used in `client_order_id = mf1.<commit8>.<seq>`. Optional in `DRY_RUN=1`, but validated if set. |
| `COMMIT8` | No | — | Fallback alias for `RACE_COMMIT8`. |
| `DRY_RUN` | No | unset | Set to `1` to skip `POST /v1/orders` and isolate state in `<BOT_STATE_PATH>.dry-run`. |
| `ONCE` | No | unset | Set to `1` to run a single poll cycle and exit. |
| `PREDICTED_API_URL` | No | `https://api.predicted.gg` | Override API base URL. Must use `https:` (or `http:` on loopback: `localhost`, `127.0.0.1`, `[::1]`) with no credentials, query, or fragment. |
| `CT_API_URL` | No | — | Fallback alias for `PREDICTED_API_URL`. |
| `DEADLINE_ISO` | No | `2027-01-04T22:00:00Z` | Race deadline timestamp (ISO-8601). Bot stops 10 minutes before this deadline (`stopAt`). |
| `POLL_INTERVAL_SEC` | No | `60` | Polling cadence in seconds. Clamped to a minimum of `10` seconds (max `2147483`). |
| `BOT_STATE_PATH` | No | `./bot-state.json` | Path to persistent JSON state file (`.dry-run` appended when `DRY_RUN=1`; `.lock` used for process locking). |
| `MAKEFUN_BOT_DIR` | No (`main.ts`) | `/bot` | Source directory containing `PREDICTED.json` for the sandbox entrypoint. |
| `MAKEFUN_OUTPUT_DIR` | No (`main.ts`) | `/output` | Destination directory where `main.ts` writes `PREDICTED.json`. |

---

## Strategy

### Universe & Direction

Northstar Forex trades **5 major FX pairs**, **long-or-flat** only:

- `EUR-USD.KRAKEN`
- `GBP-USD.KRAKEN`
- `AUD-USD.KRAKEN`
- `USD-CAD.KRAKEN`
- `USD-CHF.KRAKEN`

Once per split day, the bot fetches `GET /v1/instruments?asset_class=fx` to check which pairs are currently listed. Listing checks only gate new buys—an open position will still be exited even if a pair disappears from the daily listing. All orders are submitted as `asset_class: "fx"`, `type: "market"`, `time_in_force: "gtc"`.

### Market Data (Kraken Public API)

Because `predicted.gg` serves no market quotes, `node/bot.mjs` fetches prices directly from Kraken's public REST API (`https://api.kraken.com/0/public`, `assetVersion=1`, no API key):

- **Live mid-prices**: One batched `Ticker` request per cycle across all 5 pairs. Each mid is `(ask + bid) / 2`, accepted only when `ask > 0`, `bid > 0`, and `ask >= bid`.
- **OHLC candles**: Queried per pair at **60-minute** and **15-minute** intervals and cached per candle bucket (refreshed only when a new bucket starts). Kraken's last forming bar is discarded; the bot verifies that the forming bar's timestamp matches the current bucket and requires contiguous, gap-free completed bars (at least 20 completed 60m bars—up to 60 used—and 17 completed 15m bars) with positive prices and `low <= close <= high`.

### Race Clock & Entry Window

All trading-day boundaries use **America/New_York** local time (`nyTime`). A `splitDay` rolls over at **17:00 NY** and is named for the NY calendar date on which it ends (advancing the calendar date rather than adding fixed hours so 23- and 25-hour DST transitions stay exact).

- **Market closed**:
  - Daily pause: **16:55–17:15 NY** (`[16:55, 17:15)`).
  - Weekends: **Friday 17:00 NY – Sunday 17:00 NY**.
  - New Year holiday closure: **split days `2027-01-01` through `2027-01-03`** (Thursday Dec 31, 2026 17:00 NY to Sunday Jan 3, 2027 17:00 NY).
- **Entry window**: New positions and second-leg additions are allowed only when the market is open and NY time is between **03:00 and 15:30 NY inclusive**. Outside this window, any pending second legs are cleared.

### Signal (`computeSignal`)

Using live `mid`, completed 60-minute bars (20-period EMA seeded from the SMA of the first 20 bars, smoothed with `2 / 21` across up to 60 completed bars), and the latest 17 completed 15-minute bars:

- `fourHours` = latest completed 15m close minus the close 16 bars (4 hours) earlier.
- `quarter` = latest completed 15m close minus the previous completed 15m close.
- `range` = highest high minus lowest low across the latest 16 completed 15m bars (4-hour range).

Signals:

- **Long (`+1`)**: `mid > ema`, `fourHours > 0`, `quarter > 0`, and `range > mid * (0.0012 + Number.EPSILON)` (4-hour range strictly above 12 bps).
- **Bearish flip (`-1`)**: `mid < ema`, `fourHours < 0`, and `quarter < 0`.
- **Neutral (`0`)**: All other valid states (`null` if candle data is unavailable, stale, gapped, or invalid).

### Sizing & Two-Leg Entries

- **Caps**: Up to **3 concurrent pairs** (`MAX_PAIRS = 3`), max **20% of equity per pair**, and max **55% of equity gross exposure**. New buys also require that all held positions belong to the 5 configured pairs.
- **USD valuation (`unitValueUsd`)**: `$1` per base unit for `USD-CAD.KRAKEN` and `USD-CHF.KRAKEN`; `mid` USD per base unit for `EUR-USD.KRAKEN`, `GBP-USD.KRAKEN`, and `AUD-USD.KRAKEN`.
- **Two-leg scaling**:
  - When a flat pair triggers `+1`, the bot computes total room (`min(0.20 * equity, 0.55 * equity - gross)`, floored to cents, minimum `$0.02`) and immediately reserves the full target against `gross` and `count` for the remainder of the cycle.
  - **Leg 1 (`entry-1`)**: Buys half (`floor(target * 100 / 2) / 100` USD notional). Only after Leg 1 is accepted does the bot persist the remaining half in `entry.pending`.
  - **Leg 2 (`entry-2`)**: On a subsequent cycle inside the entry window, if the pair is still listed, has no exit flag, and still signals `+1`, the bot buys the pending remainder clamped to current 20% per-pair and 55% gross caps.
- Freed capital and slots from sells are never reused in the same cycle; the bot waits until `/v1/positions` confirms the position is flat.

### Exits

Once an exit reason is attached to a position, it is persisted in state and retried until `/v1/positions` confirms the position is closed (surviving partial fills, rejections, restarts, and market closures):

| Reason | Trigger |
| --- | --- |
| `cover-short` | Unexpected negative quantity (`pos.qty < 0`) detected; submits a market `buy` for `qty`. |
| `price-stop` | Live `mid <= entry.mid * (1 - 0.0035)` (**-0.35%** from recorded entry mid, falling back to venue entry price or first observed mid). |
| `take-profit` / `daily-stop` / `trailing-stop` | Active daily risk lock closes all open positions. |
| `force-flat` | Time reaches **16:40 NY**, pre-deadline `flattenAt`, or an open position carries over from an earlier `splitDay`. |
| `signal-flip` | `computeSignal` returns `-1` (`mid < ema`, `fourHours < 0`, `quarter < 0`). |
| `top-up` | Final-day fill-count top-up position (tagged for immediate close on the next cycle). |

Exits submit the exact venue quantity string (`pos.qtyText`). To avoid duplicate close orders while a fill settles, repeated close attempts for the same `qtyText` are throttled for **150 seconds** (`150_000 ms`); if a partial fill changes `qtyText`, the remainder is closed immediately on the next cycle.

### Daily Risk Locks (`dailyRisk`)

Reset on each new NY `splitDay` (17:00 NY) using the day's first observed equity (`startEquity`), tracking `dayPnl = equity - startEquity` and `peakPnl = max(0, max_dayPnl)`:

- **`take-profit`**: `dayPnl >= +$300`
- **`daily-stop`**: `dayPnl <= -$180`
- **`trailing-stop`**: Once `peakPnl >= +$150`, locks if `dayPnl <= max($90, peakPnl - $60)`

Once latched, `lockReason` holds for the rest of the split day, flattens all open positions, and blocks all new buys (including final-day top-ups).

### Force-Flat at 16:40 NY & Deadline Cutoff

- Every day at **16:40 NY**, the bot halts entries and marks every open position `force-flat`, clearing inventory 15 minutes before the 16:55 NY daily maintenance pause and 20 minutes before the 17:00 NY split-day boundary.
- On the final day (`DEADLINE_ISO`, default `2027-01-04T22:00:00Z`), the bot stops at `stopAt = deadline - 10 min` (`21:50:00Z`) and schedules a liquidation boundary at `flattenAt = stopAt - max(60s, pollMs)`. The sleep loop wakes precisely at `flattenAt` and `stopAt` even when `POLL_INTERVAL_SEC` is customized.

### Final-Day Top-Ups (`shouldTopUp`)

To ensure the entry comfortably meets the `>= 10` window fills rule (targeting `12` fills), on **`2027-01-04`** before **16:40 NY** while the market is open:

- If `fills < 12`, the account is completely flat (`positions.size === 0`), no daily risk lock is active, and `EUR-USD.KRAKEN` is listed with a valid mid and at least `$500` of allowed entry room, the bot buys **`$500.00`** notional of `EUR-USD.KRAKEN` (`reason=top-up`) with `exit: "top-up"` pre-set.
- On the following cycle, the bot sells the position back to flat, adding 2 fills per round trip until `fills >= 12`.

---

## Failure Handling

- **Timeouts & safe retries**: Every HTTP call enforces a **6-second** timeout (`AbortSignal.timeout(6000)`) and rejects redirects (`redirect: 'error'`). `GET` requests retry up to 2 times (3 attempts total) with `500 ms` / `1000 ms` backoff on network errors, HTTP `408`/`429`/`5xx`, or retryable Kraken throttling messages. **`POST /v1/orders` is never retried** so a lost response can never double-submit an order.
- **Order-ID reservation before I/O**: Before posting an order, `state.seq` is incremented, the entry record is created, and state is atomically flushed to disk. Each symbol is also limited to at most one order attempt per cycle.
- **Explicit rejection handling**: Responses with `accepted === false`, `success === false`, an `error` field, or rejected/cancelled/failed/expired statuses are treated as failures—never incrementing `fills` or scheduling `entry-2`.
- **Independent degradation per data source**:
  - `/v1/account`, `/v1/positions`, and Kraken `Ticker` are fetched in parallel with isolated error handling.
  - A Ticker or Positions outage does not discard the day's first equity snapshot or daily lock calculation.
  - An Account or Ticker outage does not block scheduled exits (`force-flat`, daily risk lock, `cover-short`, or persisted exit flags).
  - If `/v1/instruments` fails, the bot falls back to the 5 configured pairs.
  - If Kraken OHLC candles are stale, gapped, or invalid, the pair's signal resolves to `null` and is skipped.
- **Fail-closed state & process lock**:
  - State (`version: 1`) is written atomically via `<state>.<pid>.tmp` (`0o600`, `flush: true`) + `renameSync`.
  - Corrupt or invalid state causes startup to fail closed rather than resetting (protecting daily risk locks and monotonic `client_order_id` sequence numbers).
  - An exclusive `<state>.lock` file (`flag: 'wx'`, `0o600`) blocks concurrent instances on the same state file while automatically removing stale locks left behind by dead PIDs.
- **Resilient loop & log hygiene**: Per-cycle exceptions are caught and logged alongside a heartbeat (`equity`, `dayPnl`, `positions`, `fills`, `lock`), with newlines stripped and `CT_API_KEY` redacted.

---

## Tests

Run the built-in Node 22 test suite (no external test runner required):

```bash
node --test
```

[`node/bot.mjs`](./node/bot.mjs) exports its pure strategy/clock helpers and an injectable `runBot(env, { fetchImpl, now, wait, output, signal })` runner so deterministic tests can cover:

- **Clock & market schedule**: `nyTime` (17:00 NY `splitDay` rollover and DST transitions), `isMarketOpen` (16:55–17:15 pause, weekends, Dec 31 17:00–Jan 3 17:00 holiday), `inEntryWindow` (03:00–15:30 NY), and `shouldTopUp` (`2027-01-04` fill-count top-ups).
- **Signal & sizing math**: `computeSignal` (20h EMA, 4h/15m momentum, 12 bps range filter, `-1`/`0`/`+1`/`null`), `unitValueUsd`, and `entrySize` (20% per-pair, 55% gross, max 3 pairs, cent rounding).
- **Risk controls**: `dailyRisk` (`+$300` take-profit, `-$180` daily stop, `+$150` peak trailing stop at `max($90, peak - $60)`, split-day reset).
- **End-to-end bot behavior**: Two-leg entry lifecycle, exit persistence and 150s retry throttle, `POST` non-retry / `GET` backoff, state validation and stale-lock recovery, dry-run isolation, and `flattenAt` / `stopAt` scheduling via `runBot`.

You can also smoke-test both entrypoints directly:

```bash
# Sandbox entrypoint (copies PREDICTED.json offline)
MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=/tmp/northstar-out node main.ts

# Live bot single dry-run cycle
CT_API_KEY=your_api_key DRY_RUN=1 ONCE=1 node node/bot.mjs
```
