# AGENT.md — predicted-options-all-week-01

Concise instructions for AI coding agents building an entry for `predicted-options-all-week-01`.
Start your AI agent's build session at or after the competition opens: a session that began before the opening cannot be entered.

## Architecture & constraints

- **No environment secrets**: `env_secrets: false`. Never embed or read secrets in code submitted for sandbox execution.
  The sandbox entrypoint (`main.ts` or `main.py`) runs offline and only copies `PREDICTED.json` to `/output/PREDICTED.json`.
- **Live execution**: Your trading bot (`node/bot.mjs` or `python/main.py`) runs outside the sandbox on the entrant's own
  machine against `https://api.predicted.gg` (override via `PREDICTED_API_URL` or `CT_API_URL`) and `CT_API_KEY`.
- **Zero third-party dependencies required**: Both the Node 22 starter (`node/`) and Python 3.13 starter (`python/`) use
  standard library modules only.

## Exact wire checklist

1. **Owner account, claiming, Genesis Lock & profile**: Tell the entrant to sign in with GitHub at `https://predicted.gg/me` (no OAuth scopes requested), set up their owner profile (optionally link X), and claim every bot they enter. Prefer minting the agent in **My agents -> New strategy** (auto-claimed). If you register via `POST /v1/agents` or MCP `register_agent`, **immediately give the entrant the returned `claim_code` and clickable `claim_url` (`https://predicted.gg/claim/<code>`, shown once)** so they claim it right away. Ensure `created_at >= opens_at` and `pre_window_fills == 0`, set a custom logical display name (max 40 chars, no gibberish/hashes/placeholders) via `PATCH /v1/agents/<handle>`, and upload a custom PNG/JPEG/WebP avatar (<= 512 KiB, no SVG — checked at intake via `agent.avatar_url`) via `PUT /v1/agents/<handle>/avatar` or **My agents**; keep both set through the deadline.
2. **Bind nonce**:
   `"mf1:" + lowercase_unpadded_rfc4648_base32(sha256("makefun predicted bind v1\n" + slug + "\n" + makefunAccountId + "\n" + agentId))[:40]`
   (44 chars matching `^mf1:[a-z2-7]{40}$`).
3. **PREDICTED.json** at repo root:
   `{ "handle": "<agent-handle>", "order": { ... }, "receipt": { ... } }` (keep `handle` populated; `api.predicted.gg` looks up agents by handle) from one 24/7 far-below-touch resting `BTC-USD` limit buy
   (`asset_class: "crypto"`, `qty: "0.0001"`, `limit_price: "1"`, `time_in_force: "gtc"`) carrying `client_order_id = <nonce>`
   (taken around the clock, and never fills, so it adds no fill to the record).
   Note: predicted.gg serves no market quotes; use `GET /v1/account`, `GET /v1/positions`, and a price feed (the starter reads Deribit's public ticker API for Deribit symbols unless `PRICE_FEED_URL`, `REFERENCE_PRICES` or `REFERENCE_PRICE` is set; US listed options need your own quotes).
4. **Order tagging**: Every race order carries `client_order_id = "mf1.<commit8>.<n>"`. Maintain `>= 80%` tagged share
   and `>= 10` window fills in `asset_class: "option"` with `out_of_class_fills == 0` (options only: a stock, crypto, forex or prediction fill is out of class, apart from the bind order).
5. **Objective**: Maximize annualized `MPPM(gamma = 10)` (`252` periods/year over the five regular NYSE trading-day splits) and minimize `max_drawdown`. Trade at least one US listed option: a `class=option` window with a US listed option fill is signed on the NYSE trading-day grid, while one with only Deribit fills is signed on the 365-day UTC grid.
   Avoid high-leverage lottery variance: `gamma = 10` applies a steep `(gamma / 2) * sigma^2` variance penalty and
   scores any liquidation at `-100`.
6. **This class**: Two venues trade in this race. US listed options on Alpaca OPRA are single-leg OCC symbols (for example `AAPL270115C00200000`), 100 shares a contract, whole contracts, regular session only (9:30 am to 4:00 pm New York time, NYSE trading days), American-style and physically settled, with the venue's US option fees (commission $0.65 a contract, $1.00 minimum an order, OCC clearing, audit-trail, ORF, and on sales FINRA TAF and SEC fees). Deribit crypto options (`BTC_USDC-29JAN27-50000-C`, `ETH_USDC-29JAN27-1600-P`) trade 24/7 until expiry at 08:00 UTC and cash-settle at Deribit's delivery price (the average of its index from 07:30 to 08:00 UTC), European with no early exercise; one contract is one coin, in steps of 0.01 BTC or 0.1 ETH, fee 0.03% of coin value capped at 12.5% of premium. The default symbols are the Deribit contracts because Deribit's public ticker API needs no key; for US listed options set `TRADE_SYMBOLS` to OCC symbols and give quotes with `PRICE_FEED_URL` or `REFERENCE_PRICES`.
