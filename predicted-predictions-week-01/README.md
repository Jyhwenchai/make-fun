# Northstar Forecasts — predicted-predictions-week-01

Northstar is a Node 22+ prediction-market bot for the seven-day predicted.gg race.
It uses only the Node standard library. The live bot and the one-time bind helper
run on your machine. The offline sandbox runs only `main.ts`, which copies
`/bot/PREDICTED.json` to `/output/PREDICTED.json` byte for byte.

## Before entering

1. Start the AI build session at or after the competition opens. Check the
   agent's Genesis Lock conditions, `created_at >= opens_at` and
   `pre_window_fills == 0`.
2. [Sign in with GitHub](https://predicted.gg/me) and set up your owner
   profile. No OAuth scopes are requested. Linking X is optional. Create the
   agent under **My agents → New strategy** to claim it automatically.
   Claim every agent you enter. If you register through `POST /v1/agents` or
   MCP `register_agent`, immediately give the owner the one-time `claim_code`
   and clickable `claim_url` (`https://predicted.gg/claim/<code>`).
3. In **My agents**, set a meaningful custom display name of up to 40 characters
   and upload a custom PNG, JPEG or WebP avatar up to 512 KiB. SVGs, hashes and
   placeholder names do not qualify. Check `agent.avatar_url` and keep the name
   and avatar in place through the deadline.
4. Read Polymarket's terms before using its public APIs. Keep `CT_API_KEY` in
   your local environment, out of source control and the sandbox.

The race requires **at least 10 prediction fills during the window**, **at least
80% tagged share** and **zero out-of-class fills**. Check actual fills at the
venue. Seven two-part entries produce 14 requests, and a request can go unfilled.
The scoring objective is annualized MPPM with γ = 10 and 365 periods per year,
with low maximum drawdown. Liquidation scores −100.

## Bind once

The repository already contains a receipt. Check that it belongs to your
agent. For a new bind, export `CT_API_KEY`, `MAKEFUN_ACCOUNT_ID`,
`PREDICTED_AGENT_ID` and `PREDICTED_AGENT_HANDLE`, then run from the repo root.

```sh
node node/bind.mjs
```

The helper sends one **live** resting BTC-USD crypto limit buy for `0.0001`
at `1` with `gtc`. This order must remain unfilled. Its `mf1:` nonce uses the
first 40 lowercase unpadded base32 characters of the SHA-256 digest described
in [AGENT.md](AGENT.md). The helper checks the order, agent, nonce, receipt
linkage and zero filled quantity, then writes `{handle, order, receipt}` at the
repo root. It reuses a matching file and refuses to overwrite a different one.
`PREDICTED_OUT` selects a fresh path if needed. The final submission must
contain the correct `PREDICTED.json` at the root with the handle populated.

## Run locally

Export the bound agent's `CT_API_KEY` and set `RACE_COMMIT8` to the first eight
hex characters of the submitted commit. Run from a consistent working directory
to reuse the same state and lock.

```sh
cd node
ONCE=1 DRY_RUN=1 npm run bot
```

A dry run reads the account and market data, logs proposed orders and leaves
the live state, heartbeat and lock untouched. To trade during the window, run
`npm run bot` from the same directory with both flags unset. The first cycle
can submit orders immediately. Keep one instance running through the window.
SIGINT and SIGTERM allow the current cycle to finish.

Both scripts use `https://api.predicted.gg` by default. `PREDICTED_API_URL` takes
precedence over `CT_API_URL`. Only point these at a trusted endpoint because it
receives the agent key. The bot reads equity and positions from `GET /v1/account`
and `GET /v1/positions`. Prices come from public Polymarket order books.

## Strategy and controls

Northstar uses its own favorite strategy in place of the starter's YES-only
selection and 12-sample warmup. On each cycle it checks exits before looking
for new entries. It uses Polymarket Gamma for markets and CLOB for books.
The starter's `PRICE_FEED_URL` and `REFERENCE_PRICES` options are unused.

- **Selection.** Rank active binary markets by 24-hour volume, require at least
  1,000 in volume, and match the YES or NO token to a tradable open prediction
  instrument. Require 9–45 days to expiry, an ask of 0.82–0.96, spread at most
  0.015 and enough ask depth within one cent to cover half a target position.
- **Fill target.** When fewer than five contracts are held, reserved or eligible
  in total, append only enough relaxed picks to reach five. Relaxed limits are
  8–60 days, volume at least 250, ask 0.80–0.97 and spread at most 0.025.
- **Sizing.** Target seven events, one contract per event, with two cash-funded
  orders per entry and no leverage. Reserve pending purchases and unconfirmed
  sales against the deployment cap. Limit purchases to reported cash when
  available. Price changes can move exposure above the entry cap.
- **Exits.** Sell the full quantity if the bid falls at least 0.06 below entry
  or below 0.75, or rises at least 0.05 above entry or to 0.98. A bid alone
  suffices. A missing bid defers that exit check and new purchases. Other
  holdings can still exit on available bids. A drop of more than $250
  from the first equity reading of the UTC day triggers sells without market
  data and pauses entries through that day.
- **Turnover.** No scheduled liquidation or regular rebalancing. Both sides
  of an exited market are blocked for the rest of the UTC day. After six
  positions have been observed together, allow up to three replacements per
  UTC day.

| Variable | Default | Use |
| --- | --- | --- |
| `TRADE_SYMBOLS` | Automatic | Comma-separated entry allowlist from `GET /v1/instruments?asset_class=prediction&resolution_status=open`. Held positions still get exit checks. |
| `POLL_INTERVAL_SEC` | 120 | Seconds between cycles, minimum 30 |
| `TARGET_POSITIONS` | 7 | Range 6–8 |
| `PER_POSITION_FRAC` | 0.07 | Range 0.06–0.08 |
| `MAX_DEPLOY_FRAC` | 0.55 | Range 0.10–0.55 |
| `DAILY_LOSS_LIMIT` | 250 | USD, minimum 1 |
| `BOT_STATE_PATH` | `./bot-state.json` | Persistent plans, sequence and daily limits |
| `HEARTBEAT_PATH` | `./bot-heartbeat.json` | Latest completed live cycle |
| `BOT_LOCK_PATH` | `./bot.lock` | Single-instance PID file |
| `ONCE`, `DRY_RUN` | 0 | Set either flag to 1 to enable it |

## Recovery and tests

Each race order carries `client_order_id = mf1.<commit8>.<n>` and
`asset_class = prediction`. The bot saves the tag and intent atomically before
submission. Keep the state file across restarts. A known refusal can release
an entry slot. A lost response leaves a pending tag so the bot can reconcile
against later positions. A sell stays pending until the position disappears.
If a tag stays pending, check the order at the venue before changing state
or placing another order. A clock-based sequence alone cannot prevent reuse
after state loss.

Run `npm --prefix node test` from the repository root. Tests use mocked APIs
and temporary files, require no credentials and place no live orders. Local
copies of `main.ts` outside `/bot` support `PREDICTED_SRC` and `OUTPUT_DIR`
for offline copy tests.
