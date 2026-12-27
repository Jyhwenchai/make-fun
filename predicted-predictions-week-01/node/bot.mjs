// Northstar Forecasts — predicted-predictions-week-01 live bot (Node 22+, stdlib only).
//
// Strategy (favorite-longshot bias + time decay): buy the high-probability side
// (YES or NO priced 0.82-0.96) of liquid Polymarket markets that end 9-45 days
// out, hold while the price drifts toward 1, and cut fast when it does not.
// Diversified over 6-8 events, ~7% of equity each, <=55% deployed at entry.
// Split each entry into 2 sub-orders. Holdings are never trimmed or
// topped up; a slot is refilled only after a position exits, and a market that
// exited today is not re-bought today.
//
// Risk exits per contract (on the Polymarket best bid):
//   stop:  bid <= entry - 0.06  OR  bid < 0.75
//   take:  bid >= 0.98          OR  bid >= entry + 0.05
// Day risk: UTC-day equity down more than $250 from the day-start equity ->
// sell everything and pause new entries until the next UTC day.
// No forced liquidation before the deadline (open contracts count at mark);
// >=0.98 is banked early by the take-profit rule.
//
// Every order is tagged client_order_id = "mf1.<commit8>.<n>" with a persisted,
// monotonic <n>. State (entries, seq, day-start equity, exits) is written
// atomically before each request. Unacknowledged orders need reconciliation.
//
// Required env (never commit keys):
//   CT_API_KEY            API key for the bound predicted.gg agent
//   RACE_COMMIT8          first 8 hex chars of the submitted commit SHA
// Optional env:
//   PREDICTED_API_URL / CT_API_URL   default https://api.predicted.gg
//   POLL_INTERVAL_SEC     default 120 (min 30)
//   BOT_STATE_PATH        default ./bot-state.json
//   HEARTBEAT_PATH        default ./bot-heartbeat.json
//   BOT_LOCK_PATH         default ./bot.lock
//   TARGET_POSITIONS      6-8, default 7
//   PER_POSITION_FRAC     0.06-0.08, default 0.07
//   MAX_DEPLOY_FRAC       <=0.55, default 0.55
//   DAILY_LOSS_LIMIT      default 250 (USD)
//   TRADE_SYMBOLS         optional comma-separated entry allowlist
//   ONCE=1                one cycle then exit
//   DRY_RUN=1             evaluate and log orders without placing them

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, openSync, readFileSync, renameSync, unlinkSync, writeFileSync, closeSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const DAY_MS = 86_400_000;
const COMMIT8_RE = /^[0-9a-f]{8}$/i;
const POLY_SYMBOL = /^[A-Z0-9_]+_(?:YES|NO)\.POLYMARKET$/;
const EPS = 1e-9; // roundoff at inclusive price and cent boundaries
const validPrice = (value) => Number.isFinite(value) && value > 0 && value <= 1;

function decimal(value) {
  if (typeof value === 'number') return value;
  return typeof value === 'string' && /^-?(?:\d+\.?\d*|\.\d+)$/.test(value.trim()) ? Number(value) : NaN;
}

export const DEFAULTS = Object.freeze({
  targetPositions: 7,
  perPositionFrac: 0.07,
  maxDeployFrac: 0.55,
  dailyLossLimit: 250,
  minPrice: 0.82,
  maxPrice: 0.96,
  maxSpread: 0.015,
  minDaysToEnd: 9,
  maxDaysToEnd: 45,
  minVolume24hr: 1000,
  subsPerEntry: 2,
  maxNewPerDayAfterInit: 3,
  maxNewPerDayInitial: 8,
  stopDrop: 0.06,
  stopFloor: 0.75,
  takePrice: 0.98,
  takeGain: 0.05,
  marketsRead: 1000,
});

export function clampConfig(overrides = {}) {
  const c = { ...DEFAULTS, ...overrides };
  const finite = (key) => {
    const value = Number(c[key]);
    return Number.isFinite(value) && value !== 0 ? value : DEFAULTS[key];
  };
  c.targetPositions = Math.min(8, Math.max(6, Math.round(finite('targetPositions'))));
  c.perPositionFrac = Math.min(0.08, Math.max(0.06, finite('perPositionFrac')));
  c.maxDeployFrac = Math.min(0.55, Math.max(0.1, finite('maxDeployFrac')));
  c.dailyLossLimit = Math.max(1, finite('dailyLossLimit'));
  if (typeof c.tradeSymbols === 'string' && c.tradeSymbols.trim()) {
    const symbols = c.tradeSymbols.split(',').map((s) => s.trim().toUpperCase());
    if (symbols.some((s) => !POLY_SYMBOL.test(s))) throw new Error('invalid TRADE_SYMBOLS');
    c.tradeSymbols = new Set(symbols);
  } else if (!(c.tradeSymbols instanceof Set)) {
    c.tradeSymbols = null;
  }
  return c;
}

export function utcDate(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * predicted.gg's symbol for one side of a Polymarket market, derived from the
 * market slug (the instruments API does not expose Polymarket token ids, so
 * contracts are matched to gamma markets by this name).
 */
export function contractSymbol(slug, side, token) {
  const suffix = `_${side}.POLYMARKET`;
  let name = String(slug).toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  const room = 64 - suffix.length;
  if (name.length > room) {
    const hash = createHash('sha256').update(`${name}:${token}`).digest('hex').slice(0, 8).toUpperCase();
    name = `${name.slice(0, room - 9).replace(/_$/, '')}_${hash}`;
  }
  return name + suffix;
}

function parseList(v) {
  if (Array.isArray(v)) return v;
  try {
    const parsed = JSON.parse(v || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Parse gamma markets into per-side contract records. Returns every side that
 * maps to a symbol (for token lookup of held positions) plus, separately, the
 * candidates passing the strategy filters and aligned with the predicted
 * instruments open list.
 */
export function parseGamma(markets, instruments, nowMs, cfg, relaxed = false) {
  const minDays = relaxed ? 8 : cfg.minDaysToEnd;
  const maxDays = relaxed ? 60 : cfg.maxDaysToEnd;
  const minVolume = relaxed ? 250 : cfg.minVolume24hr;
  const bySymbol = new Map();
  const candidates = [];
  for (const m of markets ?? []) {
    if (typeof m?.slug !== 'string' || !m.slug.trim()) continue;
    const tokens = parseList(m.version === 'v2' ? m.positionIds : m.clobTokenIds);
    if (tokens.length !== 2 || tokens.some((t) => typeof t !== 'string' || !t.trim()) || tokens[0] === tokens[1]) continue;
    const endsAt = Date.parse(m.endDate);
    const volume = decimal(m.volume24hr);
    const eventKey = String(m.events?.[0]?.id ?? m.events?.[0]?.slug ?? m.slug);
    // Token order follows the outcomes array; never assume YES is first.
    // A market whose outcomes are not exactly Yes/No is not tradable here.
    const sides = parseList(m.outcomes).map((x) => typeof x === 'string' ? x.trim().toUpperCase() : '');
    if (sides.length !== 2 || !sides.includes('YES') || !sides.includes('NO')) continue;
    for (const [i, side] of sides.entries()) {
      const symbol = contractSymbol(m.slug, side, tokens[i]);
      const rec = { symbol, side, token: String(tokens[i]), slug: m.slug, eventKey, volume, endsAt };
      bySymbol.set(symbol, rec);
      if (!instruments.has(symbol) || (cfg.tradeSymbols && !cfg.tradeSymbols.has(symbol))) continue;
      if (m.active !== true || m.closed !== false) continue;
      if ((m.acceptingOrders ?? true) !== true || (m.enableOrderBook ?? true) !== true) continue;
      if (!Number.isFinite(endsAt)) continue;
      const days = (endsAt - nowMs) / DAY_MS;
      if (days < minDays || days > maxDays) continue;
      if (!Number.isFinite(volume) || volume < minVolume) continue;
      candidates.push(rec);
    }
  }
  candidates.sort((a, b) => b.volume - a.volume);
  return { bySymbol, candidates };
}

function entryBookOK(book, cfg, relaxed, minAskDepthUsd) {
  if (!validPrice(book?.bid) || !validPrice(book.ask) || book.bid > book.ask) return false;
  const minPrice = relaxed ? 0.8 : cfg.minPrice;
  const maxPrice = relaxed ? 0.97 : cfg.maxPrice;
  const maxSpread = relaxed ? 0.025 : cfg.maxSpread;
  if (book.ask < minPrice - EPS || book.ask > maxPrice + EPS || book.bid < minPrice - 0.02 - EPS) return false;
  if (book.ask - book.bid > maxSpread + EPS) return false;
  return minAskDepthUsd <= 0 || book.askDepthUsd === undefined ||
    (Number.isFinite(book.askDepthUsd) && book.askDepthUsd + EPS >= minAskDepthUsd);
}

/**
 * Keep candidates whose book is a tight favorite: ask inside the buy band and
 * spread within the cap. Sorted by 24h volume, one contract per event (the
 * diversification / no-correlation rule), best first.
 */
export function filterByBooks(candidates, books, cfg, relaxed = false, minAskDepthUsd = 0) {
  const seenEvents = new Set();
  const out = [];
  for (const c of [...candidates].sort((a, b) => b.volume - a.volume)) {
    const book = books.get(c.token);
    if (!entryBookOK(book, cfg, relaxed, minAskDepthUsd)) continue;
    if (seenEvents.has(c.eventKey)) continue;
    seenEvents.add(c.eventKey);
    out.push({ ...c, bid: book.bid, ask: book.ask, mid: book.mid, relaxed });
  }
  return out;
}

/** Exit decision for a held contract at the current best bid; null = hold. */
export function exitReason(entryPrice, bid, cfg = DEFAULTS) {
  if (!validPrice(bid)) return null;
  if (bid < cfg.stopFloor) return 'stop-floor';
  if (validPrice(entryPrice) && bid <= entryPrice - cfg.stopDrop + EPS) return 'stop-drop';
  if (bid >= cfg.takePrice) return 'take-price';
  if (validPrice(entryPrice) && bid >= entryPrice + cfg.takeGain - EPS) return 'take-gain';
  return null;
}

/**
 * Notional for one new position: per-position fraction of equity, capped by
 * the remaining deployment budget. Returns 0 when the slot is not worth
 * filling (too little budget left for a meaningful, diversifying position).
 */
export function positionNotional(equity, deployed, cfg, cash = Infinity) {
  const budget = cfg.maxDeployFrac * equity - deployed;
  const target = Math.min(cfg.perPositionFrac * equity, budget, cash);
  const floor = Math.max(20, 0.03 * equity);
  return target + EPS >= floor ? Math.floor(target * 100 + EPS) / 100 : 0;
}

// Allocate whole cents across the plan. Every prefix has a deterministic cost,
// including after a restart with only the first sub-order recorded.
function plannedCents(e, count) {
  return Math.floor(Math.round(e.targetNotional * 100) * count / e.subsPlanned);
}

function nextSub(e) {
  return (plannedCents(e, e.subsDone + 1) - plannedCents(e, e.subsDone)) / 100;
}

function endPartialPlan(e) {
  e.targetNotional = plannedCents(e, e.subsDone) / 100;
  e.subsPlanned = e.subsDone;
}

export function createState(nowMs) {
  return {
    version: 1,
    // A clock floor reduces the chance of collision if local state is lost.
    seq: Math.floor(nowMs / 1000),
    firstDate: utcDate(nowMs),
    dayStart: null, // {date, equity}
    pausedDate: null,
    initialized: false,
    entries: {}, // symbol -> {entryPrice, targetNotional, subsDone, subsPlanned, date, token, eventKey}
    exited: {}, // symbol -> utcDate of exit (same-day rebuy ban)
    entriesByDate: {}, // utcDate -> new symbols entered
    replacementsByDate: {}, // utcDate -> refill entries after the initial fill
    lastEquity: null,
  };
}

export function loadState(path, nowMs) {
  if (!existsSync(path)) return createState(nowMs);
  const parsed = JSON.parse(readFileSync(path, 'utf8'));
  const record = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const count = (v) => Number.isSafeInteger(v) && v >= 0;
  if (parsed?.version !== 1 || !count(parsed.seq) || !record(parsed.entries)) {
    throw new Error('invalid or unsupported bot state');
  }
  const state = { ...createState(nowMs), ...parsed };
  if (!record(state.exited) || ![state.entriesByDate, state.replacementsByDate].every(
    (counts) => record(counts) && Object.values(counts).every(count),
  ) || (state.dayStart !== null && (!Number.isFinite(state.dayStart.equity) || state.dayStart.equity <= 0))) {
    throw new Error('invalid daily risk state');
  }
  for (const e of Object.values(state.entries)) {
    if (!record(e) || !count(e.subsDone) || !count(e.subsPlanned) || !e.subsPlanned ||
        e.subsDone > e.subsPlanned || (e.targetNotional != null && !(Number.isFinite(e.targetNotional) && e.targetNotional > 0))) {
      throw new Error('invalid saved entry plan');
    }
  }
  state.seq = Math.max(state.seq, Math.floor(nowMs / 1000));
  return state;
}

export function saveState(path, state) {
  mkdirSync(dirname(resolve(path)), { recursive: true });
  const tmp = `${path}.tmp-${process.pid}`;
  writeFileSync(tmp, `${JSON.stringify(state, null, 2)}\n`, { mode: 0o600 });
  renameSync(tmp, path);
}

function writeHeartbeat(path, info) {
  try {
    mkdirSync(dirname(resolve(path)), { recursive: true });
    const tmp = `${path}.tmp-${process.pid}`;
    writeFileSync(tmp, `${JSON.stringify(info)}\n`, { mode: 0o600 });
    renameSync(tmp, path);
  } catch {
    // Heartbeat is observability only; never let it break trading.
  }
}

function predictionPositions(list) {
  if (!Array.isArray(list)) throw new Error('positions unavailable');
  const positions = new Map();
  for (const p of list) {
    const assetClass = p?.assetClass ?? p?.asset_class;
    if (assetClass != null && assetClass !== 'prediction') continue;
    // Older position snapshots omit asset_class. Only recognize our own
    // contract format in that case, never a BTC balance or the bind order.
    if (assetClass == null && p?.symbol && !POLY_SYMBOL.test(p.symbol)) continue;
    const qtyText = String(p?.qtyText ?? p?.qty ?? '').trim();
    const qty = decimal(qtyText);
    if (typeof p?.symbol !== 'string' || !p.symbol.trim() || Object.hasOwn(Object.prototype, p.symbol) ||
        !Number.isFinite(qty) || qty < 0 || positions.has(p.symbol)) {
      throw new Error('invalid prediction position');
    }
    if (qty === 0) continue;
    const avg = decimal(p.avgPrice ?? p.avg_price ?? p.avg_entry_price ?? p.average_price ?? p.entry_price);
    positions.set(p.symbol, { qty, qtyText, avgPrice: validPrice(avg) ? avg : null });
  }
  return positions;
}

// Persist the intent before submission. A lost response is different from
// a refusal: keep the intent until positions confirm it, even across restarts.
async function submitOrder(state, deps, symbol, fields) {
  const e = state.entries[symbol];
  const seq = state.seq + 1;
  if (!Number.isSafeInteger(seq)) throw new Error('invalid order sequence');
  state.seq = seq;
  const tag = `mf1.${deps.commit8.toLowerCase()}.${seq}`;
  const buy = fields.side === 'buy';
  if (buy) e.pendingBuyTag = tag;
  else {
    e.pendingSellAt = deps.now();
    e.pendingSellTag = tag;
  }
  deps.save();

  const req = { client_order_id: tag, symbol, asset_class: 'prediction', type: 'market', time_in_force: 'gtc', ...fields };
  let outcome;
  try {
    const { order } = await deps.placeOrder(req);
    const status = String(order?.status ?? '').toLowerCase();
    if (!order || ['client_order_id', 'symbol', 'side', 'asset_class'].some(
      (key) => order[key] != null && order[key] !== req[key],
    )) {
      outcome = 'unknown';
    } else if (['rejected', 'failed', 'canceled', 'cancelled', 'expired'].includes(status)) {
      outcome = decimal(order.filled_qty) > 0 ? 'accepted' : 'refused';
    } else {
      outcome = ['accepted', 'filled', 'partially_filled', 'dry-run'].includes(status) ? 'accepted' : 'unknown';
    }
  } catch (err) {
    const status = Number(err?.status ?? /^HTTP (\d{3})/.exec(err?.message)?.[1]);
    // A timeout, gateway error or conflicting tag can mask an accepted POST.
    if (!status || [408, 409, 502, 504].includes(status)) outcome = 'unknown';
    else if (status >= 500 || [401, 403, 429].includes(status)) outcome = 'transient';
    else outcome = 'refused';
    deps.log?.(`${tag} order error: ${err?.message ?? err}`);
  }

  if (outcome !== 'unknown') {
    if (buy) {
      delete e.pendingBuyTag;
      if (outcome === 'accepted') e.subsDone += 1;
    } else if (outcome !== 'accepted') {
      delete e.pendingSellAt;
      delete e.pendingSellTag;
    }
  }
  deps.log?.(`${fields.side} ${fields.qty ?? '$' + fields.notional} ${symbol} id=${tag} ${outcome}`);
  return outcome;
}

/**
 * One evaluation cycle. All I/O is injected via deps so tests can mock the
 * predicted API, gamma and the CLOB books:
 *   deps.now() -> ms
 *   deps.getAccount() -> {equity, ...}
 *   deps.getPositions() -> [{symbol, qty, qtyText, assetClass?, avgPrice?}]
 *   deps.getInstruments() -> Set<symbol> (open, tradable prediction contracts)
 *   deps.getGamma() -> raw gamma markets array (volume24hr descending)
 *   deps.getBooks(tokens) -> Map<token, {bid, ask, mid}>
 *   deps.placeOrder(req) -> accepted response (throws on refusal)
 *   deps.save() persist state; deps.heartbeat(info); deps.log(msg)
 */
export async function stepOnce(state, cfg, deps) {
  if (typeof deps.commit8 !== 'string' || !COMMIT8_RE.test(deps.commit8)) throw new Error('invalid commit8');
  const nowMs = deps.now();
  const today = utcDate(nowMs);
  const log = deps.log ?? (() => {});

  const [account, posList] = await Promise.all([deps.getAccount(), deps.getPositions()]);
  const equity = decimal(account?.equity);
  if (!Number.isFinite(equity) || equity <= 0) throw new Error('account equity unavailable or non-positive');
  const positions = predictionPositions(posList);
  state.lastEquity = equity;

  // UTC-day bookkeeping: day-start equity anchors the daily loss limit.
  if (!state.dayStart || state.dayStart.date !== today) {
    state.dayStart = { date: today, equity };
    if (state.pausedDate && state.pausedDate < today) state.pausedDate = null;
    for (const [sym, d] of Object.entries(state.exited)) if (d < today) delete state.exited[sym];
    deps.save();
  }
  const dayPnl = equity - state.dayStart.equity;
  if (dayPnl < -cfg.dailyLossLimit - EPS && state.pausedDate !== today) {
    state.pausedDate = today;
    log(`daily loss limit hit: day PnL ${dayPnl.toFixed(2)} < -${cfg.dailyLossLimit}; selling all, paused for ${today}`);
    deps.save();
  }
  const paused = state.pausedDate === today;

  // Drop entry records for positions that vanished: a confirmed sell
  // (pendingSell), or a settlement/resolution without our sell. The slot is
  // free and the market is not re-bought today.
  for (const sym of Object.keys(state.entries)) {
    const e = state.entries[sym];
    if (positions.has(sym)) continue;
    const stale = e.createdAt != null ? nowMs - e.createdAt >= DAY_MS : e.date < today;
    if (e.pendingSellAt != null || (!e.pendingBuyTag && stale)) {
      delete state.entries[sym];
      // The rebuy ban runs from the exit day, not the confirmation day:
      // a sell confirmed after midnight must not ban the market all next day.
      if (e.pendingSellAt != null) state.exited[sym] = utcDate(e.pendingSellAt);
      else if (e.subsDone > 0) state.exited[sym] = today;
      deps.save();
    }
  }

  if (positions.size >= 6) state.initialized = true;
  // Initial fill may enter up to maxNewPerDayInitial markets in a day; once
  // initialized, only replacement entries count against the tighter daily cap,
  // so a same-day stop-out can still be refilled (brief: replace exited slots).
  const entryBudget = () =>
    state.initialized
      ? cfg.maxNewPerDayAfterInit - (state.replacementsByDate[today] ?? 0)
      : cfg.maxNewPerDayInitial - (state.entriesByDate[today] ?? 0);

  // Adopt held positions we have no entry record for (restart with lost state,
  // manual buys). Token lookup via gamma is best-effort and must never block
  // exits, so failures are logged and the cycle continues.
  const unknownHeld = [...positions.keys()].filter((s) => !state.entries[s]?.token);
  let gammaBySymbol = new Map();
  let markets;
  if (unknownHeld.length > 0 && !paused) {
    try {
      markets = await deps.getGamma();
      gammaBySymbol = parseGamma(markets, new Set(), nowMs, cfg).bySymbol;
    } catch (err) {
      log(`gamma token lookup failed, continuing without it: ${err.message}`);
    }
  }
  for (const [sym, pos] of positions) {
    if (!state.entries[sym]) {
      const g = gammaBySymbol.get(sym);
      state.entries[sym] = {
        entryPrice: pos.avgPrice,
        targetNotional: null,
        subsDone: cfg.subsPerEntry,
        subsPlanned: cfg.subsPerEntry,
        date: today,
        token: g?.token ?? null,
        eventKey: g?.eventKey ?? sym,
        adopted: true,
      };
      deps.save();
    } else {
      const e = state.entries[sym];
      let dirty = false;
      if (!e.token && gammaBySymbol.get(sym)) {
        e.token = gammaBySymbol.get(sym).token;
        e.eventKey = gammaBySymbol.get(sym).eventKey;
        dirty = true;
      }
      // Correct the entry anchor to the actual fill average when reported.
      if (validPrice(pos.avgPrice) && Math.abs((e.entryPrice ?? 0) - pos.avgPrice) > EPS) {
        e.entryPrice = pos.avgPrice;
        dirty = true;
      }
      if (e.subsDone === 0 || (e.pendingBuyTag && pos.qty * e.entryPrice > plannedCents(e, e.subsDone) / 100 + EPS)) {
        // At least some of the unacknowledged sub filled. Count it once and
        // never top up the remainder of a partial fill.
        e.subsDone += 1;
        delete e.pendingBuyTag;
        dirty = true;
      }
      if (dirty) deps.save();
    }
  }

  // Books for held + pending-entry tokens only, before exits. Candidate
  // fetching happens after exits. Price-based exits need a bid. A daily-loss
  // pause bypasses all market data.
  const books = new Map();
  if (!paused) {
    const tokens = [
      ...new Set(
        Object.values(state.entries)
          .map((e) => e.token)
          .filter(Boolean),
      ),
    ];
    if (tokens.length > 0) {
      try {
        for (const [t, b] of await deps.getBooks(tokens)) books.set(t, b);
      } catch (err) {
        log(`held books fetch failed, exits deferred this cycle: ${err.message}`);
      }
    }
  }
  const bookOf = (sym) => {
    const token = state.entries[sym]?.token;
    return token ? books.get(token) : undefined;
  };
  for (const sym of positions.keys()) {
    const e = state.entries[sym];
    if (e && !Number.isFinite(e.entryPrice)) {
      const book = bookOf(sym);
      if (validPrice(book?.bid)) {
        e.entryPrice = book.bid;
        deps.save();
      }
    }
  }

  const summary = { equity, dayPnl, held: positions.size, paused, sold: [], bought: [] };

  // ---- Exits first -------------------------------------------------------
  let allowBuys = !paused;
  for (const [sym, pos] of positions) {
    const e = state.entries[sym];
    // Elapsed time alone cannot tell us an accepted order failed.
    if (e.pendingSellAt != null) continue;
    const bid = bookOf(sym)?.bid;
    const reason = paused ? 'daily-loss-pause' : exitReason(e.entryPrice, bid, cfg);
    if (!reason) continue;
    log(`exit ${sym} (${reason}, bid=${bid ?? 'n/a'}, entry=${e.entryPrice ?? 'n/a'})`);
    const outcome = await submitOrder(state, deps, sym, { side: 'sell', qty: pos.qtyText });
    if (outcome === 'accepted') {
      state.exited[sym] = today;
      summary.sold.push(sym);
    } else {
      // In particular, never resume a half-built position we just tried to exit.
      allowBuys = false;
    }
    deps.save();
  }

  // If a held contract cannot be priced, wait for its exit check before
  // adding risk. Other holdings' exits still run on any available bids.
  if (allowBuys && [...positions.keys()].every((sym) =>
    state.entries[sym].pendingSellAt != null || validPrice(bookOf(sym)?.bid),
  )) {
    await enterPositions(state, cfg, deps, {
      nowMs, today, equity, cash: account.cash, positions, books, markets, summary, budget: entryBudget(),
    });
  }

  // Report expected holdings, but reserve both the slot and exposure of a
  // pending sale until a later positions snapshot confirms the exit.
  summary.held = Object.entries(state.entries).filter(([sym, e]) =>
    e.pendingSellAt == null && (positions.has(sym) || e.subsDone > 0),
  ).length;
  deps.heartbeat?.({
    ts: new Date(nowMs).toISOString(),
    equity,
    dayPnl: Number(dayPnl.toFixed(2)),
    held: summary.held,
    paused,
    seq: state.seq,
  });
  deps.save();
  return summary;
}

// Use the more conservative of cost and current bid. Reserve the part of
// every planned purchase still missing from positions, including accepted
// orders and fills since the snapshot. A resumed plan pays for its own next
// sub separately, so reserve only its already submitted portion here.
function availableFunds(entries, positions, books, cash, resuming) {
  let deployed = 0;
  let available = cash == null ? Infinity : decimal(cash);
  for (const [symbol, e] of Object.entries(entries)) {
    const qty = positions.get(symbol)?.qty ?? 0;
    const bid = books.get(e.token)?.bid;
    const cost = validPrice(e.entryPrice) ? e.entryPrice : 1;
    const reserved = symbol === resuming ? plannedCents(e, e.subsDone) / 100 : (e.targetNotional ?? 0);
    const outstanding = Math.max(0, reserved - qty * cost);
    deployed += qty * Math.max(cost, validPrice(bid) ? bid : 0) + outstanding;
    available -= outstanding;
  }
  return { deployed, available };
}

async function selectEntries(state, cfg, deps, { markets, instruments, books, nowMs, today, equity }) {
  const heldEvents = new Set(Object.values(state.entries).map((e) => e.eventKey));
  const picks = [];
  // Two sub-orders per entry make five contracts the initial fill target.
  const needed = Math.max(0, Math.ceil(10 / cfg.subsPerEntry) - Object.keys(state.entries).length);
  for (const relaxed of [false, true]) {
    if (relaxed && picks.length >= needed) break;
    const { candidates, bySymbol } = parseGamma(markets, instruments, nowMs, cfg, relaxed);
    // Both sides of a market share a slug, even when a long symbol has a
    // token-specific hash. Banning the exited symbol alone could flip sides.
    const exitedMarkets = new Set(Object.keys(state.exited)
      .filter((symbol) => state.exited[symbol] === today)
      .map((symbol) => bySymbol.get(symbol)?.slug));
    const eligible = candidates.filter((p) =>
      !state.entries[p.symbol] && !exitedMarkets.has(p.slug) && !heldEvents.has(p.eventKey),
    );
    const tokens = [...new Set(eligible.map((p) => p.token).filter((token) => !books.has(token)))];
    if (tokens.length) {
      try {
        for (const [token, book] of await deps.getBooks(tokens)) books.set(token, book);
      } catch (err) {
        deps.log?.(`candidate books fetch failed: ${err.message}`);
        break;
      }
    }
    const minDepth = 0.5 * cfg.perPositionFrac * equity;
    for (const pick of filterByBooks(eligible, books, cfg, relaxed, minDepth)) {
      picks.push(pick);
      heldEvents.add(pick.eventKey);
      if (relaxed && picks.length >= needed) break;
    }
  }
  return picks;
}

async function enterPositions(state, cfg, deps, context) {
  const { nowMs, today, equity, cash, positions, books, summary } = context;
  const { entries, entriesByDate, replacementsByDate } = state;
  const slots = () => cfg.targetPositions - Object.keys(entries).length;
  const funds = (symbol) => availableFunds(entries, positions, books, cash, symbol);
  const unfinished = Object.entries(entries).filter(([, e]) =>
    e.subsDone < e.subsPlanned && e.targetNotional && !e.pendingBuyTag && e.pendingSellAt == null,
  );
  if (!unfinished.length && (slots() <= 0 || context.budget <= 0)) return;

  let instruments;
  try {
    instruments = await deps.getInstruments();
  } catch (err) {
    deps.log?.(`instrument fetch failed, skipping buys: ${err.message}`);
    return;
  }

  const buy = async (symbol, e) => {
    const notional = nextSub(e).toFixed(2);
    const outcome = await submitOrder(state, deps, symbol, { side: 'buy', notional });
    if (outcome === 'accepted') {
      summary.bought.push(symbol);
    } else if (outcome !== 'unknown' && !e.subsDone) {
      // A refused first sub has no exposure. Release its slot and daily counts.
      delete entries[symbol];
      if (entriesByDate[e.date]) entriesByDate[e.date] -= 1;
      if (e.replacement && replacementsByDate[e.date]) replacementsByDate[e.date] -= 1;
      if (outcome === 'refused') state.exited[symbol] = today;
    } else if (outcome === 'refused') {
      // Permanent refusal on a later sub: keep only the accepted part.
      endPartialPlan(e);
    }
    deps.save();
    return outcome;
  };

  // Only resume a partial plan with a current, tradable book and enough funds.
  for (const [symbol, e] of unfinished) {
    const pos = positions.get(symbol);
    if (e.subsDone && !pos) continue; // wait for an acknowledged first buy
    const amount = nextSub(e);
    if (e.date < today || (pos && pos.qty * e.entryPrice + amount > e.targetNotional + 0.01)) {
      if (e.subsDone > 0) endPartialPlan(e);
      else delete entries[symbol];
      deps.save();
      continue;
    }
    if (slots() < 0 || !instruments.has(symbol) || state.exited[symbol] === today ||
        (cfg.tradeSymbols && !cfg.tradeSymbols.has(symbol))) continue;
    if (!entryBookOK(books.get(e.token), cfg, e.relaxed, amount)) continue;
    const { deployed, available } = funds(symbol);
    if (!(amount <= available + EPS && deployed + amount <= cfg.maxDeployFrac * equity + EPS)) continue;
    const outcome = await buy(symbol, e);
    if (outcome === 'transient' || outcome === 'unknown') return;
  }

  let budget = context.budget;
  if (slots() <= 0 || budget <= 0) return;
  let picks;
  try {
    const markets = context.markets ?? await deps.getGamma();
    picks = await selectEntries(state, cfg, deps, { ...context, instruments, markets });
  } catch (err) {
    deps.log?.(`candidate fetch failed, skipping new entries: ${err.message}`);
    return;
  }
  for (const pick of picks) {
    if (slots() <= 0 || budget <= 0) break;
    if (entries[pick.symbol] || state.exited[pick.symbol] === today) continue;
    const { deployed, available } = funds();
    const targetNotional = positionNotional(equity, deployed, cfg, available);
    if (targetNotional <= 0) break;
    const e = {
      entryPrice: pick.ask, targetNotional, subsDone: 0, subsPlanned: cfg.subsPerEntry,
      date: today, createdAt: nowMs, token: pick.token, eventKey: pick.eventKey,
      relaxed: pick.relaxed, replacement: state.initialized,
    };
    entries[pick.symbol] = e;
    entriesByDate[today] = (entriesByDate[today] ?? 0) + 1;
    if (e.replacement) replacementsByDate[today] = (replacementsByDate[today] ?? 0) + 1;
    // submitOrder persists the plan, counts and tag together before each POST.
    while (e.subsDone < e.subsPlanned) {
      const outcome = await buy(pick.symbol, e);
      if (outcome === 'transient' || outcome === 'unknown') return;
      if (outcome === 'refused') break;
    }
    if (e.subsDone > 0) budget -= 1;
  }
}

// ---- Live wiring ----------------------------------------------------------

function requiredEnv(env, name) {
  const val = env[name]?.trim();
  if (!val) throw new Error(`missing required environment variable: ${name}`);
  return val;
}

async function httpJson(url, init = {}, timeoutMs = 30_000) {
  const res = await fetch(url, { ...init, redirect: 'error', signal: AbortSignal.timeout(timeoutMs) });
  const body = await res.text();
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status} ${new URL(url).pathname}`);
    err.status = res.status;
    throw err;
  }
  try {
    return JSON.parse(body);
  } catch {
    throw new Error(`invalid JSON from ${new URL(url).pathname}`);
  }
}

function validLevels(levels) {
  if (!Array.isArray(levels)) return [];
  return levels
    .map((level) => ({ price: decimal(level?.price), size: decimal(level?.size) }))
    .filter((level) => validPrice(level.price) && Number.isFinite(level.size) && level.size > 0);
}

function makeLiveDeps(env, cfg, state, statePath, heartbeatPath, commit8, dryRun) {
  const baseUrl = (env.PREDICTED_API_URL?.trim() || env.CT_API_URL?.trim() || 'https://api.predicted.gg').replace(/\/+$/, '');
  const apiKey = requiredEnv(env, 'CT_API_KEY');
  const api = (path, init = {}) =>
    httpJson(`${baseUrl}${path}`, {
      ...init,
      headers: { accept: 'application/json', 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
    });
  async function list(path, complete) {
    const items = [];
    const cursors = new Set();
    let url = path;
    for (let pageNo = 0; pageNo < 40; pageNo += 1) {
      const page = await api(url);
      if (!Array.isArray(page?.items)) throw new Error(`invalid ${path} response`);
      items.push(...page.items);
      if (!page.has_more) return items;
      const cursor = page.next_cursor;
      if (!cursor || cursors.has(cursor)) throw new Error(`${path} pagination cursor did not advance`);
      cursors.add(cursor);
      url = `${path}${path.includes('?') ? '&' : '?'}cursor=${encodeURIComponent(cursor)}`;
    }
    // A bounded instrument universe is OK. A partial account snapshot could
    // incorrectly release a slot and trigger another purchase.
    if (complete) throw new Error(`incomplete ${path} response`);
    return items;
  }
  return {
    commit8,
    now: () => Date.now(),
    log: (msg) => console.log(`[${new Date().toISOString()}] ${msg}`),
    save: () => { if (!dryRun) saveState(statePath, state); },
    heartbeat: (info) => { if (!dryRun) writeHeartbeat(heartbeatPath, info); },
    getAccount: () => api('/v1/account'),
    getPositions: () => list('/v1/positions', true),
    getInstruments: async () => {
      const out = new Set();
      const items = await list('/v1/instruments?asset_class=prediction&resolution_status=open&limit=500', false);
      for (const i of items) {
        if (i?.tradable !== true || i.close_only || !POLY_SYMBOL.test(i.symbol)) continue;
        if (i.asset_class != null && i.asset_class !== 'prediction') continue;
        if (i.resolution_status != null && i.resolution_status !== 'open') continue;
        out.add(i.symbol);
      }
      return out;
    },
    getGamma: async () => {
      const markets = [];
      for (let offset = 0; offset < cfg.marketsRead; offset += 100) {
        const page = await httpJson(
          `https://gamma-api.polymarket.com/markets?active=true&closed=false&order=volume24hr&ascending=false&limit=100&offset=${offset}`,
          { headers: { accept: 'application/json' } },
          15_000,
        );
        if (!Array.isArray(page) || page.length === 0) break;
        markets.push(...page);
        if (page.length < 100) break;
      }
      return markets;
    },
    getBooks: async (tokens) => {
      const books = new Map();
      for (let i = 0; i < tokens.length; i += 100) {
        const chunk = tokens.slice(i, i + 100);
        if (chunk.length === 0) continue;
        let docs;
        try {
          docs = await httpJson(
            'https://clob.polymarket.com/books',
            { method: 'POST', headers: { accept: 'application/json', 'content-type': 'application/json' }, body: JSON.stringify(chunk.map((t) => ({ token_id: t }))) },
            15_000,
          );
        } catch (err) {
          // One bad chunk must not take down quotes for the other tokens.
          console.error(`[${new Date().toISOString()}] books chunk failed: ${err.message}`);
          continue;
        }
        if (!Array.isArray(docs)) continue;
        for (const doc of docs) {
          if (!chunk.includes(doc?.asset_id)) continue;
          const bidLevels = validLevels(doc.bids);
          const askLevels = validLevels(doc.asks);
          if (bidLevels.length === 0 && askLevels.length === 0) continue;
          // Keep one-sided books: a 0.99 contract often has bids but no asks,
          // and the bid alone must still trigger take-profit. Entry filtering
          // requires both sides finite, so this cannot cause a blind buy.
          const bid = bidLevels.length ? Math.max(...bidLevels.map((l) => l.price)) : null;
          const ask = askLevels.length ? Math.min(...askLevels.map((l) => l.price)) : null;
          const askDepthUsd =
            ask === null
              ? 0
              : askLevels.filter((l) => l.price <= ask + 0.01 + EPS).reduce((s, l) => s + l.price * l.size, 0);
          books.set(String(doc.asset_id), {
            bid,
            ask,
            mid: bid !== null && ask !== null ? (bid + ask) / 2 : (bid ?? ask),
            askDepthUsd,
          });
        }
      }
      return books;
    },
    placeOrder: async (req) => {
      if (dryRun) {
        console.log(`[${new Date().toISOString()}] DRY_RUN would place ${JSON.stringify(req)}`);
        return { order: { status: 'dry-run' }, receipt: {} };
      }
      return api('/v1/orders', { method: 'POST', body: JSON.stringify(req) });
    },
  };
}

function acquireLock(lockPath) {
  mkdirSync(dirname(resolve(lockPath)), { recursive: true });
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const fd = openSync(lockPath, 'wx', 0o600);
      try {
        writeFileSync(fd, `${process.pid}\n`);
      } finally {
        closeSync(fd);
      }
      return () => {
        try {
          if (readFileSync(lockPath, 'utf8').trim() === String(process.pid)) unlinkSync(lockPath);
        } catch {}
      };
    } catch (err) {
      if (err.code !== 'EEXIST') throw err;
      const pid = Number(readFileSync(lockPath, 'utf8').trim());
      // An empty file may belong to a competing process still writing its PID.
      if (!Number.isSafeInteger(pid) || pid <= 0) throw new Error(`invalid lock ${lockPath}`);
      try {
        process.kill(pid, 0);
      } catch (probeError) {
        if (probeError.code !== 'ESRCH') throw probeError;
        unlinkSync(lockPath);
        continue;
      }
      throw new Error(`another bot instance is running (pid ${pid}, lock ${lockPath})`);
    }
  }
  throw new Error(`could not acquire lock ${lockPath}`);
}

export async function runBot(env = process.env) {
  const commit8 = requiredEnv(env, 'RACE_COMMIT8').toLowerCase();
  if (!COMMIT8_RE.test(commit8)) throw new Error('RACE_COMMIT8 must be exactly 8 hex characters');
  const cfg = clampConfig({
    targetPositions: env.TARGET_POSITIONS,
    perPositionFrac: env.PER_POSITION_FRAC,
    maxDeployFrac: env.MAX_DEPLOY_FRAC,
    dailyLossLimit: env.DAILY_LOSS_LIMIT,
    tradeSymbols: env.TRADE_SYMBOLS,
  });
  const pollSec = Math.max(30, Number(env.POLL_INTERVAL_SEC) || 120);
  const statePath = env.BOT_STATE_PATH?.trim() || './bot-state.json';
  const heartbeatPath = env.HEARTBEAT_PATH?.trim() || './bot-heartbeat.json';
  const lockPath = env.BOT_LOCK_PATH?.trim() || './bot.lock';
  const flag = (name) => {
    if (env[name] == null || env[name] === '0') return false;
    if (env[name] === '1') return true;
    throw new Error(`${name} must be 0 or 1`);
  };
  const dryRun = flag('DRY_RUN');
  const runOnce = flag('ONCE');
  if (new Set([statePath, heartbeatPath, lockPath].map((p) => resolve(p))).size !== 3) {
    throw new Error('state, heartbeat and lock paths must be distinct');
  }

  const releaseLock = dryRun ? undefined : acquireLock(lockPath);
  // Finish the in-flight cycle and state writes before releasing the lock.
  let shuttingDown = false;
  const shutdown = () => { shuttingDown = true; };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  try {
    const state = loadState(statePath, Date.now());
    const deps = makeLiveDeps(env, cfg, state, statePath, heartbeatPath, commit8, dryRun);
    console.log(
      `Northstar Forecasts bot starting: commit8=${commit8} target=${cfg.targetPositions} perPos=${cfg.perPositionFrac} maxDeploy=${cfg.maxDeployFrac} dailyLossLimit=${cfg.dailyLossLimit} poll=${pollSec}s dryRun=${dryRun}`,
    );
    while (!shuttingDown) {
      try {
        // Simulated orders must not change live state or the next simulation.
        const s = await stepOnce(dryRun ? structuredClone(state) : state, cfg, deps);
        console.log(
          `[${new Date().toISOString()}] cycle equity=${s.equity.toFixed(2)} dayPnl=${s.dayPnl.toFixed(2)} held=${s.held} paused=${s.paused} sold=${s.sold.length} bought=${s.bought.length}`,
        );
        if (runOnce) return s;
      } catch (err) {
        if (runOnce || err.syscall) throw err;
        console.error(`[${new Date().toISOString()}] cycle error: ${err.message}`);
      }
      for (let waited = 0; waited < pollSec && !shuttingDown; waited += 1) {
        await new Promise((r) => setTimeout(r, 1000));
      }
    }
    console.log('bot stopped cleanly');
  } finally {
    process.off('SIGINT', shutdown);
    process.off('SIGTERM', shutdown);
    releaseLock?.();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  runBot().catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  });
}
