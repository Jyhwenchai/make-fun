# Northstar Perpetuals

Northstar trades crypto perpetuals in the make.fun `predicted-perps-week-01`
race, from **2026-12-26T23:48Z to 2027-01-02T23:48Z**. It uses Node 22.18+
and the standard library. No package installation is needed.

The sandbox runs `main.ts` offline with no secrets. It copies the root
`PREDICTED.json` to `/output/PREDICTED.json` byte for byte. Run the live
clients in `node/` on your own machine. Keep `CT_API_KEY` in your local
environment and out of the repository and sandbox.

## Entry checklist

- Start the AI build session at or after the opening. For Genesis Lock, use a fresh agent
  with `created_at >= opens_at` and `pre_window_fills == 0`.
- [Sign in with GitHub](https://predicted.gg/me) and complete your owner
  profile. No OAuth scopes are requested. Linking X is optional.
- Claim every agent. **My agents → New strategy** creates an auto-claimed
  agent. If you use `POST /v1/agents` or MCP `register_agent`, give the owner
  the one-time `claim_code` and clickable `claim_url` immediately so they
  can claim it. Neither script registers an agent.
- Set a meaningful custom display name of at most 40 characters and upload
  a custom PNG, JPEG, or WebP avatar of at most 512 KiB in **My agents**.
  SVG is ineligible. Check `agent.avatar_url` and keep the name and avatar
  set through the deadline.
- The race requires **at least 10 in-window crypto perpetual fills**, at
  least **80% tagged share**, and **zero out-of-class fills**. Spot fills
  are out of class. Check the venue's record as well as the local counter.

## Bind once

This checkout already contains a bind receipt. Confirm the agent handle
before running anything live. For a fresh binding, export `MAKEFUN_ACCOUNT_ID`,
`PREDICTED_AGENT_ID`, and `PREDICTED_AGENT_HANDLE` locally. The first command
previews the order offline. The second uses the agent's `CT_API_KEY` if a
new order is needed.

```sh
cd node
DRY_RUN=1 node bind.mjs
node bind.mjs
```

The helper computes the `mf1:` nonce specified in [AGENT.md](AGENT.md).
It places one resting `BTC-USD` crypto limit buy for `0.0001` at `1` USD,
good till canceled. This order is solely for binding and must remain
unfilled. The root proof includes the populated `handle`, original `order`
and `receipt`.

The helper checks the order fields, agent IDs, nonce, matching order IDs,
unfilled status and presence of a signature. It reuses a matching proof
without another POST. It leaves a conflicting or damaged proof untouched.
If a bind is interrupted, check the venue and any `PREDICTED.json.tmp`
before retrying. `PREDICTED_OUT` selects a different local destination.
Only the root `PREDICTED.json` goes to the sandbox.

## Run the bot

Use the bound agent's key and set `COMMIT8` to the first eight hex digits
of the **submitted commit**. If that commit is the current checkout's
`HEAD`, run the following from `node/`.

```sh
export COMMIT8="$(git rev-parse HEAD | cut -c1-8)"
DRY_RUN=1 ONCE=1 node bot.mjs
node bot.mjs
```

The dry run still reads the live account and public prices. It logs
simulated orders and records intent in separate state by default.
The last command sends live orders. Keep one process running for the race
and reuse its state file on restart. Do not trade the same account from
another client.

| Setting | Behavior |
| --- | --- |
| `PREDICTED_API_URL` or `CT_API_URL` | Override `https://api.predicted.gg` for both live clients. The first takes precedence. |
| `RACE_COMMIT8` | Fallback for `COMMIT8`. Every race order carries `mf1.<commit8>.<seq>`. |
| `RACE_DEADLINE_ISO` | Defaults to `2027-01-02T23:48:00Z`. |
| `POLL_INTERVAL_SEC` | Delay between ticks, 60 seconds by default with a 10-second minimum. |
| `BOT_STATE_PATH` | Defaults to `./bot-state.json`, or `./bot-state.dry-run.json` in dry runs. Use separate paths if overriding. |
| `BOT_LOCK_PATH` | Defaults to the state path plus `.lock`. Use the same paths across restarts. |
| `KNOWN_FILLS` | Non-negative integer seed for a fresh state file only. |
| `ONCE=1` | Run one tick. A tick error exits with failure. |
| `DRY_RUN=1` | Suppress order submission. Simulated fills never count. |

## Strategy

The objective is high annualized MPPM (gamma 10, 365 periods per year)
and low maximum drawdown. The venue caps leverage at 5× and settles funding
hourly. A liquidation scores −100. The core strategy targets at most 0.3×
exposure and takes at most one swing per UTC day.

- **Prices.** predicted.gg supplies the account and positions. Hyperliquid's
  public `allMids` and `candleSnapshot` supply prices. Review Hyperliquid's
  terms before running. Entries require recent, contiguous closed bars.
  Both core entries and top-ups require a mid within 5% of the last hourly close.
- **Entry.** Between 00:05 inclusive and 18:00 exclusive UTC, BTC and ETH
  must agree on direction relative to the hourly EMA20, 1h momentum and
  4h momentum. The 4h move must be at least 0.25%. BTC's last 16 closed
  15-minute bars must span more than 0.6% of price, three times the assumed
  round-trip cost. ETH joins only if its range also clears that threshold.
- **Sizing.** Long or short `BTC-PERP.HYPERLIQUID` at 18% of equity and
  optionally `ETH-PERP.HYPERLIQUID` at 12%, split into three market orders
  per coin. Existing `SOL-PERP.HYPERLIQUID` positions are also managed.
- **Exits.** Daily PnL is equity minus the first valid equity observed that
  UTC day, including fees and funding. Close all managed positions at
  +$280 or −$220. At +$120, arm a trailing exit at the higher of +$80 or
  $50 below peak PnL. Close an individual coin on a 1.2% adverse move.
  Any close locks out further core entries that day. Force-close at
  23:30 UTC and two hours before the deadline.
- **Fill top-ups.** During the final 12 hours, after the core entry window
  ends and only while flat, the bot targets 12 tracked fills with BTC
  perpetual round trips of up to $200 or 2% of equity, whichever is lower.
  They stop two hours before the deadline. Below 10 fills only, they may
  continue until 15 minutes before the deadline.

## Failure handling

- The bot skips trading before the opening. It saves trade intent and order
  sequence before sending. A PID lock protects the state file. Invalid
  state or ambiguous position data halts that tick. Unmanaged positions
  block new exposure and never receive orders.
- Closes use the observed side and exact quantity. A pending exit survives
  a restart or UTC rollover. Top-ups record the exit before buying and
  re-read positions before selling. The bot verifies the managed book is
  flat before clearing an exit-all request. On restart it closes a recorded
  holding carried over from a previous UTC day.
- Dollar and time exits need no public price feed. The individual stop uses
  mids without fetching candles. Forced exits can proceed with valid
  positions even if the account endpoint is down.
- The local counter records one fill per market order with reported
  execution. An acknowledgement alone does not count. Lost responses,
  delayed executions or multiple fills can cause discrepancies.

## Tests

```sh
cd node
node --test
```

The suites use mocked venue and market data, temporary state and receipt
files, and an offline run of `main.ts`. No live key or network is needed.
