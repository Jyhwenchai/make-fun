# Token Launch Radar

A static dashboard ranking pre-token DeFi protocols by implied value, built from the sealed
DefiLlama snapshot (`as_of 2026-11-14`, 758 protocols). The board covers all 40 watchlist
protocols plus early pre-token protocols below the $50M floor — 178 rows in total — and sets
live-token protocols aside in their own view.

## Model

Implied value = TVL × category multiple × growth × maturity.

- Category multiple: median market-cap/TVL of live-token protocols in the same category,
  shrunk toward the global median (0.214×) by sample size, clamped to 0.04×–1.20×.
- Growth: 7-day TVL change, clamped, weight 0.35.
- Maturity: 0.65–1.00 over three years since first listing.
- Signal tiers S/A/B/C by implied-value percentile; every row carries a model band,
  valuation logic with its own numbers, a six-step farm plan with cost and time, and risks.

Model estimates only, not financial advice. No token is promised to launch.

## Run

Node 22, standard library only:

    mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>

Writes `board.json`, `data.js`, `dashboard/`, `screenshots/` and `dossier.json` to the output
directory. The dashboard is static with no network requests; open `dashboard/index.html`
beside the generated `data.js`. Filter, sort, search, open any protocol's detail view, or
switch to the Live tokens tab.
