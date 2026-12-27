// Northstar Perpetuals bot for predicted-perps-week-01 (Node 22+, stdlib only).
//
// Strategy (one core swing per UTC day, long or short):
//   - Direction needs BTC and ETH to agree: price vs EMA20(1h), 1h momentum and
//     4h momentum all pointing the same way (Hyperliquid public candles + allMids).
//   - Amplitude gate: the last 4h range must exceed 3x the round-trip taker cost
//     (~0.1%/side, so > 0.6%) or there is no trade that day.
//   - Sizing: BTC 18% + ETH 12% of equity (total <= 30%, single coin <= 18%),
//     each coin's entry split into 3 sub-orders. SOL is monitored/closed if a
//     position somehow exists, but is not part of the core entry.
//   - Exits, on the UTC day's net PnL (equity vs day-start equity, so funding
//     and fees are included): +$280 take profit, -$220 hard stop, and a tight
//     trailing lock armed at +$120 (floor +$80, $50 drawdown from the day peak).
//     A single coin moving 1.2% against its entry is closed on its own.
//   - After any close the day is locked: no re-entry until the next UTC day.
//     Core positions are force-closed at 23:30 UTC and 2h before the deadline.
//   - If tracked fills are still < 12 within 12h of the deadline and the book
//     is flat, small BTC-PERP round-trips top the fill count up (tagged),
//     after the entry window and stopping at deadline-2h unless fills are
//     below the hard gate of 10.
//
// Safety / idempotency:
//   - Every order carries client_order_id "mf1.<COMMIT8>.<seq>". The sequence
//     number and the day's trade intent are persisted to the state file BEFORE
//     an order is sent, so a crash/restart can never reuse an id or re-enter
//     a day that was already traded.
//   - A triggered exit-all is persisted (exitLock) and retried every tick
//     until the book is verified flat — across UTC midnight and even if
//     PnL bounces back above the trigger. A single-instance PID lock stops
//     a watchdog overlap from running two bots on one account, and a
//     corrupt state file fails closed instead of guessing.
//   - Closes send the exact observed quantity in the opposite direction.
//   - If Hyperliquid is unreachable the tick still runs on account/positions
//     alone: dollar exits and force-closes keep working, only new entries
//     and the 1.2% single-coin check wait for prices.
//
// Required env (never commit keys):
//   CT_API_KEY                 API key of the bound predicted.gg agent
//   COMMIT8                    First 8 hex chars of the submitted commit SHA
//                              (RACE_COMMIT8 is accepted as a fallback name)
// Optional env:
//   PREDICTED_API_URL/CT_API_URL  API base (default https://api.predicted.gg)
//   RACE_DEADLINE_ISO          Race deadline (default 2027-01-02T23:48:00Z)
//   POLL_INTERVAL_SEC          Tick interval (default 60)
//   BOT_STATE_PATH             State file (default ./bot-state.json)
//   KNOWN_FILLS                Seed the tracked fill count on a fresh state
//   ONCE=1                     Run a single tick and exit
//   DRY_RUN=1                  Log orders instead of sending, default state
//                              path ./bot-state.dry-run.json

import { mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import { createVenue } from './venue.mjs';

export const SYMBOLS = {
  BTC: 'BTC-PERP.HYPERLIQUID',
  ETH: 'ETH-PERP.HYPERLIQUID',
  SOL: 'SOL-PERP.HYPERLIQUID',
};
export const CORE_WEIGHTS = [
  { coin: 'BTC', frac: 0.18 },
  { coin: 'ETH', frac: 0.12 },
];
export const MAX_TOTAL_FRAC = 0.3;
export const MAX_SINGLE_FRAC = 0.18;
export const SUB_ORDERS = 3;
export const TRAIL_ACTIVATE_USD = 120;
export const TRAIL_FLOOR_USD = 80;
export const TRAIL_DRAWDOWN_USD = 50;
export const TAKE_PROFIT_USD = 280;
export const STOP_LOSS_USD = -220;
export const ADVERSE_PCT = 0.012;
// Round-trip taker cost is ~0.2% (0.1%/side); demand a 4h range above 3x that.
export const AMPLITUDE_MIN = 0.006;
export const MOM4_MIN = 0.0025;
export const ENTRY_START_MIN_UTC = 5; // 00:05 UTC
export const ENTRY_END_MIN_UTC = 18 * 60; // 18:00 UTC, leaves room to work
export const DAY_CLOSE_MIN_UTC = 23 * 60 + 30; // 23:30 UTC, lock the split
export const DEADLINE_CLOSE_MS = 2 * 60 * 60 * 1000;
export const TOPUP_WINDOW_MS = 12 * 60 * 60 * 1000;
export const TOPUP_TARGET_FILLS = 12;
const RACE_OPEN_MS = Date.parse('2026-12-26T23:48:00Z');
const MIN_WINDOW_FILLS = 10;
const FINAL_TOPUP_BUFFER_MS = 15 * 60_000;
export const DEFAULT_DEADLINE_ISO = '2027-01-02T23:48:00Z';
const HL_INFO_URL = 'https://api.hyperliquid.xyz/info';
const COMMIT8_RE = /^[0-9a-f]{8}$/;
const MANAGED_SYMBOLS = new Set(Object.values(SYMBOLS));
const DECIMAL_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;

// ---------- pure helpers (unit-tested) ----------

export function utcDayKey(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

export function minutesOfDayUtc(ms) {
  const d = new Date(ms);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

/** Exponential moving average of the last `period` values (seeded by SMA). */
export function ema(values, period = 20) {
  if (!Array.isArray(values) || values.length < period) return null;
  const k = 2 / (period + 1);
  let acc = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (let i = period; i < values.length; i += 1) {
    acc = values[i] * k + acc * (1 - k);
  }
  return acc;
}

/** Direction for one coin: +1 long, -1 short, 0 no signal. */
export function coinDirection({ price, closes1h }) {
  if (!Number.isFinite(price) || price <= 0 || !Array.isArray(closes1h) || closes1h.length < 21 ||
      closes1h.some((n) => !Number.isFinite(n) || n <= 0)) return 0;
  const e = ema(closes1h, 20);
  const prev1h = closes1h[closes1h.length - 2];
  const prev4h = closes1h[closes1h.length - 5];
  if (!(e > 0) || !(prev1h > 0) || !(prev4h > 0)) return 0;
  if (price > e && price > prev1h && price >= prev4h * (1 + MOM4_MIN)) return 1;
  if (price < e && price < prev1h && price <= prev4h * (1 - MOM4_MIN)) return -1;
  return 0;
}

/** Last-4h range as a fraction of price, from 15m candles [{h, l}]. */
export function amplitude(candles15m, price) {
  if (!Number.isFinite(price) || price <= 0 || !Array.isArray(candles15m) || candles15m.length === 0) return 0;
  let hi = -Infinity;
  let lo = Infinity;
  for (const c of candles15m) {
    const h = decimal(c?.h);
    const l = decimal(c?.l);
    if (!(l > 0 && h >= l)) return 0;
    hi = Math.max(hi, h);
    lo = Math.min(lo, l);
  }
  return (hi - lo) / price;
}

function priceNearClose(price, close) {
  return price > 0 && close > 0 && Math.abs(price / close - 1) <= 0.05;
}

/**
 * Combine per-coin data into an entry plan, or null for no trade.
 * data: { BTC: {price, closes1h, candles15m}, ETH: {...} }
 * BTC must confirm direction and pass the amplitude gate; ETH must confirm
 * direction, and joins the position only if it also passes the gate.
 */
export function evaluateSignal(data) {
  const dirs = {};
  const amps = {};
  for (const coin of ['BTC', 'ETH']) {
    const d = data?.[coin];
    if (!d) return null;
    // Reject stale/corrupt mids: price far from the last hourly close.
    if (!Array.isArray(d.closes1h) || !priceNearClose(d.price, d.closes1h.at(-1))) return null;
    dirs[coin] = coinDirection(d);
    amps[coin] = amplitude(d.candles15m, d.price);
  }
  if (dirs.BTC === 0 || dirs.BTC !== dirs.ETH) return null;
  if (amps.BTC <= AMPLITUDE_MIN) return null;
  const legs = [{ coin: 'BTC', frac: CORE_WEIGHTS[0].frac }];
  if (amps.ETH > AMPLITUDE_MIN) legs.push({ coin: 'ETH', frac: CORE_WEIGHTS[1].frac });
  const totalFrac = legs.reduce((a, l) => a + l.frac, 0);
  if (totalFrac > MAX_TOTAL_FRAC || legs.some((l) => l.frac > MAX_SINGLE_FRAC)) return null;
  return { direction: dirs.BTC, legs, amps };
}

/** Trailing-lock decision for a day PnL and the running peak. */
export function trailingDecision(dayPnl, peakDayPnl, active) {
  const peak = Math.max(peakDayPnl ?? -Infinity, dayPnl);
  const nowActive = active || dayPnl >= TRAIL_ACTIVATE_USD;
  const trigger = Math.max(TRAIL_FLOOR_USD, peak - TRAIL_DRAWDOWN_USD);
  return { peak, active: nowActive, exit: nowActive && dayPnl <= trigger, trigger };
}

/** True when price has moved ADVERSE_PCT against the entry. */
export function adverseMove(direction, entryPrice, price) {
  if (!(entryPrice > 0) || !(price > 0) || direction === 0) return false;
  const move = (price / entryPrice - 1) * direction;
  return move <= -ADVERSE_PCT;
}

/** Floor a quantity to 6 decimals and render it as a trimmed decimal string. */
export function formatQty(qty) {
  if (!Number.isFinite(qty) || qty <= 0) return '0';
  const units = Math.floor(qty * 1e6);
  if (!Number.isSafeInteger(units) || units <= 0) return '0';
  return (units / 1e6).toFixed(6).replace(/\.?0+$/, '');
}

/** Sub-order quantities for one leg: SUB_ORDERS equal slices of the notional. */
export function planLeg(equity, frac, price) {
  const notional = equity * frac;
  const subQty = formatQty(notional / SUB_ORDERS / price);
  return { notional, subQty, subOrders: SUB_ORDERS };
}

// ---------- state ----------

function freshState(nowMs, knownFills) {
  if (!validCount(knownFills)) throw new Error('KNOWN_FILLS must be a non-negative integer');
  return {
    version: 1,
    seq: Math.floor(nowMs),
    fills: knownFills,
    dayKey: null,
    dayStartEquity: null,
    tradedDay: null,
    lockedDay: null,
    peakDayPnl: null,
    trailingActive: false,
    entries: {},
    exitLock: null,
    topups: 0,
    lastTickAt: null,
  };
}

function validCount(n) {
  return Number.isSafeInteger(n) && n >= 0;
}

function validDay(day) {
  return typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) &&
    Number.isFinite(Date.parse(day)) && utcDayKey(Date.parse(day)) === day;
}

function validState(s) {
  if (s?.version !== 1 || ![s.seq, s.fills, s.topups].every(validCount)) return false;
  if (![s.dayKey, s.tradedDay, s.lockedDay].every((day) => day === null || validDay(day))) return false;
  const hasBaseline = Number.isFinite(s.dayStartEquity) && s.dayStartEquity > 0;
  if (s.dayKey === null ? s.dayStartEquity !== null : !hasBaseline) return false;
  if (s.peakDayPnl !== null && !Number.isFinite(s.peakDayPnl)) return false;
  if (typeof s.trailingActive !== 'boolean' || (s.trailingActive && s.peakDayPnl < TRAIL_ACTIVATE_USD)) return false;
  if (s.exitLock !== null && (typeof s.exitLock?.reason !== 'string' || !s.exitLock.reason.trim())) return false;
  if (!s.entries || typeof s.entries !== 'object' || Array.isArray(s.entries)) return false;
  return Object.entries(s.entries).every(([symbol, entry]) =>
    MANAGED_SYMBOLS.has(symbol) && [1, -1].includes(entry?.direction) && validDay(entry.dayKey) &&
    (entry.entryPrice === null || (Number.isFinite(entry.entryPrice) && entry.entryPrice > 0)) &&
    (entry.closing === undefined || typeof entry.closing === 'boolean'));
}

function loadState(path, nowMs, knownFills) {
  // Never fill in missing fields on a partial file: a missing day lock
  // would otherwise look like permission to open a second position.
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(path, 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return freshState(nowMs, knownFills);
    throw new Error(`State file ${path} is corrupt or unreadable`, { cause: err });
  }
  if (!validState(parsed)) throw new Error(`State file ${path} is corrupt or has an unsupported version`);
  return parsed;
}

function saveState(path, state) {
  mkdirSync(dirname(resolve(path)), { recursive: true });
  const tmp = `${path}.${process.pid}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(state, null, 2)}\n`, { mode: 0o600, flush: true });
  renameSync(tmp, path);
}

// JSON numbers and decimal strings only. Number(null), Number(true) and
// Number('') are all finite but are not valid venue data.
function decimal(value) {
  if (typeof value === 'string' && DECIMAL_RE.test(value.trim())) value = Number(value);
  return Number.isFinite(value) ? value : NaN;
}

function cryptoPerp({ asset_class = 'crypto', instrument_type = 'perp' }) {
  return asset_class === 'crypto' && instrument_type === 'perp';
}

/** Exact held quantity as a plain decimal string (never scientific notation). */
export function normalizeQtyText(qtyRaw) {
  if (!(Math.abs(decimal(qtyRaw)) > 0)) return '0';
  const text = String(qtyRaw).trim().replace(/^[+-]/, '');
  // Move the decimal point in the original digits. Rounding a close with
  // toFixed() can turn a small residual position into a trade the other way.
  const [mantissa, exponent = '0'] = text.toLowerCase().split('e');
  const [integer, fraction = ''] = mantissa.split('.');
  const digits = integer + fraction;
  const point = integer.length + Number(exponent);
  if (point <= 0) return '0.' + '0'.repeat(-point) + digits;
  if (point >= digits.length) return digits.padEnd(point, '0');
  return digits.slice(0, point) + '.' + digits.slice(point);
}

/**
 * Parse a /v1/positions payload into a Map symbol -> position.
 * Tolerates a top-level array, an unsigned qty with a side field
 * ({side:'short', qty:'0.02'}), and flags symbols outside the perp
 * whitelist as unmanaged: the bot never sends orders for those, so it
 * cannot create an out-of-class fill while closing someone else's spot.
 */
export function parsePositions(posList) {
  const items = Array.isArray(posList) ? posList : (posList?.items ?? posList?.positions);
  if (!Array.isArray(items) || posList.has_more || posList.next_cursor) {
    throw new Error('Invalid or incomplete positions response');
  }
  const out = new Map();
  for (const p of items) {
    const symbol = p?.symbol;
    const qtyRaw = p?.qty ?? p?.quantity ?? p?.size;
    let qty = decimal(qtyRaw);
    if (typeof symbol !== 'string' || !symbol.trim() || !Number.isFinite(qty) || out.has(symbol)) {
      throw new Error('Invalid or duplicate position');
    }
    if (qty === 0) continue;
    const side = String(p.side ?? '').toLowerCase();
    if (side === 'short' || side === 'sell') qty = -Math.abs(qty);
    else if (side && (qty < 0 || (side !== 'long' && side !== 'buy'))) {
      throw new Error('Ambiguous position side');
    }
    const avg = decimal(p.avg_price ?? p.average_price ?? p.entry_price ?? p.avgPrice);
    out.set(symbol, {
      symbol,
      qty,
      qtyText: normalizeQtyText(qtyRaw),
      avgPrice: avg > 0 ? avg : null,
      managed: MANAGED_SYMBOLS.has(symbol) && cryptoPerp(p),
    });
  }
  return out;
}

// A 2xx response can be an acknowledgement, rejection, or an actual fill.
// A supplied quantity takes precedence over the status when they disagree.
function confirmsFill(accepted, request) {
  const { order, receipt } = accepted ?? {};
  if (!order || typeof order !== 'object' || !cryptoPerp(order)) return false;
  for (const record of [order, receipt]) {
    if (record?.client_order_id != null && record.client_order_id !== request.client_order_id) return false;
  }
  if (order.symbol != null && order.symbol !== request.symbol) return false;
  if (order.side != null && order.side !== request.side) return false;
  if (receipt?.order_id && order.id && receipt.order_id !== order.id) return false;
  const status = String(order.status ?? '').toLowerCase();
  if (['rejected', 'canceled', 'cancelled', 'expired', 'failed'].includes(status)) return false;
  if ('filled_qty' in order || 'filledQty' in order) return decimal(order.filled_qty ?? order.filledQty) > 0;
  return status === 'filled';
}

// ---------- bot ----------

export function createBot(deps = {}) {
  const env = deps.env ?? process.env;
  const fetchFn = deps.fetchFn ?? globalThis.fetch;
  const nowFn = deps.nowFn ?? Date.now;
  const log = deps.logger ?? console;
  const venue = createVenue(env, fetchFn);
  const commit8 = (env.COMMIT8 || env.RACE_COMMIT8 || '').trim().toLowerCase();
  const deadlineMs = Date.parse(env.RACE_DEADLINE_ISO || DEFAULT_DEADLINE_ISO);
  const pollSec = Math.max(10, Number(env.POLL_INTERVAL_SEC || 60));
  const dryRun = env.DRY_RUN === '1';
  const statePath = env.BOT_STATE_PATH || resolve(process.cwd(), dryRun ? 'bot-state.dry-run.json' : 'bot-state.json');
  if (!COMMIT8_RE.test(commit8)) {
    throw new Error('COMMIT8 must be exactly 8 hex characters from the submitted commit SHA');
  }
  if (!Number.isFinite(deadlineMs)) throw new Error('RACE_DEADLINE_ISO is not a valid date');
  if (!Number.isFinite(pollSec) || pollSec * 1000 > 2_147_483_647) throw new Error('Invalid POLL_INTERVAL_SEC');

  const readState = () => loadState(statePath, nowFn(), Number(env.KNOWN_FILLS || 0));
  let state = readState();
  const persist = () => saveState(statePath, state);

  async function hlJson(payload) {
    const res = await fetchFn(HL_INFO_URL, {
      method: 'POST',
      signal: AbortSignal.timeout(15_000),
      headers: { accept: 'application/json', 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const body = await res.text();
    if (!res.ok) throw new Error(`Hyperliquid HTTP ${res.status}`);
    return JSON.parse(body);
  }

  async function fetchPrices() {
    const prices = {};
    try {
      const mids = await hlJson({ type: 'allMids' });
      for (const [coin, symbol] of Object.entries(SYMBOLS)) {
        const mid = decimal(mids?.[coin]);
        if (mid > 0) prices[symbol] = mid;
      }
    } catch (err) {
      log.warn(`Hyperliquid mids unavailable (${err.message})`);
    }
    return prices;
  }

  // Anchor both histories to completed UTC bars. Sorting alone can silently
  // turn old or missing hours into apparently current 1h/4h momentum.
  async function closedBars(coin, interval, nowMs) {
    const hourly = interval === '1h';
    const step = hourly ? 3600_000 : 900_000;
    const end = Math.floor(nowMs / step) * step;
    const startTime = end - (hourly ? 72 : 16) * step;
    const bars = await hlJson({
      type: 'candleSnapshot',
      req: { coin, interval, startTime, endTime: nowMs },
    });
    if (!Array.isArray(bars)) throw new Error('Invalid candle snapshot');
    const closed = bars.filter((bar) => decimal(bar?.t) >= startTime && decimal(bar.t) < end)
      .sort((a, b) => a.t - b.t);
    if (closed.length < (hourly ? 21 : 16) ||
        closed.some((bar, i) => decimal(bar.t) !== end - (closed.length - i) * step)) {
      throw new Error(`Stale or incomplete ${coin} ${interval} candles`);
    }
    return closed;
  }

  async function fetchEntryData(nowMs) {
    const prices = await fetchPrices();
    if (!prices[SYMBOLS.BTC] || !prices[SYMBOLS.ETH]) return null;
    const data = {};
    try {
      await Promise.all(CORE_WEIGHTS.map(async ({ coin }) => {
        const [hourly, candles15m] = await Promise.all([
          closedBars(coin, '1h', nowMs),
          closedBars(coin, '15m', nowMs),
        ]);
        data[coin] = {
          price: prices[SYMBOLS[coin]],
          closes1h: hourly.map((bar) => decimal(bar.c)),
          candles15m,
        };
      }));
      return data;
    } catch (err) {
      log.warn(`Skipping entry, Hyperliquid candles unavailable (${err.message})`);
      return null;
    }
  }

  function entryWindow(ms, day) {
    const minutes = minutesOfDayUtc(ms);
    return ms >= RACE_OPEN_MS && ms < deadlineMs - DEADLINE_CLOSE_MS && utcDayKey(ms) === day &&
      minutes >= ENTRY_START_MIN_UTC && minutes < ENTRY_END_MIN_UTC;
  }

  function topupWindow(ms) {
    const cutoff = state.fills < MIN_WINDOW_FILLS ? FINAL_TOPUP_BUFFER_MS : DEADLINE_CLOSE_MS;
    return state.fills < TOPUP_TARGET_FILLS && minutesOfDayUtc(ms) >= ENTRY_END_MIN_UTC &&
      ms >= RACE_OPEN_MS && ms >= deadlineMs - TOPUP_WINDOW_MS && ms < deadlineMs - cutoff;
  }

  /**
   * Send one tagged market order. The sequence number is persisted before
   * sending, so a crash can waste an id but never reuse one.
   * Live orders only count when the venue reports execution.
   */
  async function placeOrder({ symbol, side, qtyText, reason }) {
    if (!MANAGED_SYMBOLS.has(symbol) || !(decimal(qtyText) > 0)) return false;
    if (!Number.isSafeInteger(state.seq + 1)) throw new Error('Order sequence exhausted');
    state.seq += 1;
    const clientOrderId = `mf1.${commit8}.${state.seq}`;
    persist();
    const request = {
      client_order_id: clientOrderId,
      symbol,
      asset_class: 'crypto',
      side,
      type: 'market',
      qty: qtyText,
      time_in_force: 'gtc',
    };
    if (dryRun) {
      // Simulated orders never count as fills: a dry run must not be able
      // to talk the top-up logic out of reaching the real fills gate.
      log.log(`[${new Date(nowFn()).toISOString()}] DRY_RUN ${side} ${qtyText} ${symbol} id=${clientOrderId} (${reason})`);
      return true;
    }
    let accepted;
    try {
      accepted = await venue.order(request);
    } catch (err) {
      log.error(`[${new Date(nowFn()).toISOString()}] order unconfirmed ${side} ${qtyText} ${symbol} id=${clientOrderId} (${reason}): ${err.message}`);
      return false;
    }
    if (!confirmsFill(accepted, request)) {
      log.error(`[${new Date(nowFn()).toISOString()}] no confirmed fill ${side} ${qtyText} ${symbol} id=${clientOrderId} (${reason})`);
      return false;
    }
    state.fills += 1;
    persist();
    const orderId = accepted.receipt?.order_id ?? accepted.order.id ?? '';
    log.log(`[${new Date(nowFn()).toISOString()}] ${side} ${qtyText} ${symbol} id=${clientOrderId} order=${orderId} (${reason})`);
    return true;
  }

  /** Close one managed position using its latest signed quantity. */
  async function closePosition(pos, reason) {
    if (!pos.managed) return false;
    const side = pos.qty > 0 ? 'sell' : 'buy';
    return placeOrder({ symbol: pos.symbol, side, qtyText: pos.qtyText, reason });
  }

  // Core exits and top-ups both keep their intent until a fresh positions
  // snapshot confirms that the managed book is flat.
  async function closeAll(positions, reason, dk) {
    state.exitLock = { dayKey: dk, reason };
    persist();
    let confirmed = true;
    for (const pos of positions) {
      if (!(await closePosition(pos, reason))) confirmed = false;
    }
    if (!confirmed) return;
    if (!dryRun) {
      try {
        const after = parsePositions(await venue.positions());
        if ([...after.values()].some((p) => p.managed)) {
          log.warn(`Positions remain after ${reason}, retrying next tick`);
          return;
        }
      } catch (err) {
        log.warn(`Could not verify flat after ${reason} (${err.message}), keeping exitLock`);
        return;
      }
      if (reason === 'topup-close') state.topups += 1;
    }
    state.entries = {};
    state.exitLock = null;
    state.lockedDay = dk;
    persist();
    log.log(`[${new Date(nowFn()).toISOString()}] closed all (${reason}), day locked`);
  }

  async function topUp(nowMs, equity, dk) {
    const iso = new Date(nowMs).toISOString();
    const price = (await fetchPrices())[SYMBOLS.BTC];
    if (!price) return;
    // Apply the same sizing sanity check as a core entry. A corrupt low
    // mid would otherwise turn a small dollar amount into a large order.
    try {
      const hourly = await closedBars('BTC', '1h', nowMs);
      if (!priceNearClose(price, decimal(hourly.at(-1).c))) return;
    } catch (err) {
      log.warn(`Skipping top-up, BTC candles unavailable (${err.message})`);
      return;
    }
    const qtyText = formatQty(Math.min(200, equity * 0.02) / price);
    if (qtyText === '0' || !topupWindow(nowFn())) return;
    log.log(`[${iso}] fills top-up round-trip: fills=${state.fills} target=${TOPUP_TARGET_FILLS}`);
    // A crash or timeout after the buy must leave a pending close.
    if (!dryRun) {
      state.exitLock = { dayKey: dk, reason: 'topup-close' };
      persist();
    }
    await placeOrder({ symbol: SYMBOLS.BTC, side: 'buy', qtyText, reason: 'fills-topup-open' });
    if (dryRun) {
      await placeOrder({ symbol: SYMBOLS.BTC, side: 'sell', qtyText, reason: 'topup-close' });
      return;
    }
    // Even a timed-out buy may have filled. Never guess a sell size
    // from the requested quantity or from the order acknowledgement.
    let held;
    try {
      held = parsePositions(await venue.positions()).get(SYMBOLS.BTC);
    } catch (err) {
      log.warn(`[${iso}] could not verify top-up position (${err.message}), keeping exitLock`);
      return;
    }
    if (held?.managed && held.qty > 0) await closeAll([held], 'topup-close', dk);
  }

  async function tick() {
    if (nowFn() < RACE_OPEN_MS) return; // Genesis Lock: no pre-window fills.
    const [account, posList] = await Promise.all([
      venue.account().catch((err) => {
        log.warn(`Account unavailable (${err.message})`);
        return null;
      }),
      venue.positions(),
    ]);
    const nowMs = nowFn();
    const iso = new Date(nowMs).toISOString();
    const dk = utcDayKey(nowMs);
    const equity = decimal(account?.equity ?? account?.equity_usd);
    const positions = parsePositions(posList);
    const managed = new Map([...positions].filter(([, p]) => p.managed));
    const unmanaged = [...positions.values()].filter((p) => !p.managed);
    if (unmanaged.length > 0) {
      log.error(
        `[${iso}] unmanaged non-whitelist positions present (${unmanaged.map((p) => p.symbol).join(',')}); bot will not order on them or add new risk`,
      );
    }

    // A forced or previously triggered exit requires only a valid position
    // snapshot. Do not wait for a price feed or a new PnL calculation.
    let exitAllReason = state.exitLock?.reason;
    if (!exitAllReason && nowMs >= deadlineMs - DEADLINE_CLOSE_MS) exitAllReason = 'deadline-close';
    const missedClose = Object.entries(state.entries).some(([symbol, entry]) =>
      managed.has(symbol) && entry.dayKey < dk);
    if (!exitAllReason && (missedClose || minutesOfDayUtc(nowMs) >= DAY_CLOSE_MIN_UTC)) exitAllReason = 'day-close';
    if (!(equity > 0)) {
      if (managed.size && exitAllReason) {
        await closeAll(managed.values(), exitAllReason, dk);
        return;
      }
      throw new Error('Account equity unavailable or non-positive');
    }

    // Day rollover: new baseline, trailing reset. A position inherited across
    // midnight (bot was down at day-close) still counts as today's trade.
    if (state.dayKey !== dk) {
      state.dayKey = dk;
      state.dayStartEquity = equity;
      state.peakDayPnl = null;
      state.trailingActive = false;
    }
    const dayPnl = equity - state.dayStartEquity;
    if (managed.size) state.tradedDay = dk;
    for (const symbol of Object.keys(state.entries)) {
      if (!managed.has(symbol)) delete state.entries[symbol];
    }

    state.lastTickAt = iso;
    const posDesc = [...positions.values()].map((p) => `${p.symbol}:${p.qty}`).join(',') || 'flat';
    log.log(
      `[${iso}] hb equity=${equity.toFixed(2)} dayPnl=${dayPnl.toFixed(2)} pos=${posDesc} fills=${state.fills} traded=${state.tradedDay === dk} locked=${state.lockedDay === dk} trail=${state.trailingActive ? `peak=${(state.peakDayPnl ?? 0).toFixed(2)}` : 'off'}`,
    );
    // ---- exits ----
    if (managed.size > 0) {
      if (!exitAllReason && dayPnl <= STOP_LOSS_USD) exitAllReason = 'stop-loss';
      if (!exitAllReason && dayPnl >= TAKE_PROFIT_USD) exitAllReason = 'take-profit';
      if (!exitAllReason) {
        const trail = trailingDecision(dayPnl, state.peakDayPnl, state.trailingActive);
        state.peakDayPnl = trail.peak;
        state.trailingActive = trail.active;
        if (trail.exit) exitAllReason = 'trailing-lock';
      }

      if (exitAllReason) {
        await closeAll(managed.values(), exitAllReason, dk);
        return;
      }

      // The venue average supersedes the pre-order mid. Adopt an unfamiliar
      // position or a changed side without reusing the old trade's stop.
      persist(); // Keep the trailing peak across a crash during the price request.
      const prices = await fetchPrices();
      for (const pos of managed.values()) {
        const direction = Math.sign(pos.qty);
        let entry = state.entries[pos.symbol];
        if (entry?.direction !== direction) {
          entry = { direction, dayKey: dk, adopted: true };
          state.entries[pos.symbol] = entry;
        }
        const price = prices[pos.symbol];
        entry.entryPrice = pos.avgPrice ?? entry.entryPrice ?? price ?? null;
        if (entry.closing || adverseMove(direction, entry.entryPrice, price)) {
          entry.closing = true;
          state.lockedDay = dk;
          persist();
          await closePosition(pos, 'adverse-1.2pct');
        }
      }
      persist();
      return; // Holding: no new entries while a position is open.
    }

    // Flat (managed book). Clear stale entry records and any completed
    // exitLock; a traded day stays locked (no re-entry), whatever happened.
    if (state.exitLock) {
      state.exitLock = null;
      state.lockedDay = dk;
    }
    if (state.tradedDay === dk && state.lockedDay !== dk) state.lockedDay = dk;
    persist();
    if (nowMs >= deadlineMs || unmanaged.length > 0) return;

    // Top-ups must not preempt the last core entry, even below ten fills.
    if (topupWindow(nowMs)) return topUp(nowMs, equity, dk);

    // ---- entry ----
    if (state.lockedDay === dk || state.tradedDay === dk) return;
    if (!entryWindow(nowMs, dk)) return;
    const market = await fetchEntryData(nowMs);
    const signal = evaluateSignal(market);
    if (!signal || !entryWindow(nowFn(), dk)) return;

    // Record intent before the first order: a crash mid-entry leaves the day
    // marked traded, so a restart manages what filled instead of re-entering.
    state.tradedDay = dk;
    for (const leg of signal.legs) {
      state.entries[SYMBOLS[leg.coin]] = {
        direction: signal.direction,
        entryPrice: market[leg.coin].price,
        dayKey: dk,
      };
    }
    persist();
    log.log(
      `[${iso}] entry signal direction=${signal.direction > 0 ? 'long' : 'short'} legs=${signal.legs.map((l) => `${l.coin}:${l.frac}`).join(',')} amps=${Object.entries(signal.amps).map(([c, a]) => `${c}:${(a * 100).toFixed(2)}%`).join(',')}`,
    );
    const side = signal.direction > 0 ? 'buy' : 'sell';
    for (const leg of signal.legs) {
      const symbol = SYMBOLS[leg.coin];
      const { subQty } = planLeg(equity, leg.frac, market[leg.coin].price);
      for (let i = 0; i < SUB_ORDERS; i += 1) {
        if (!entryWindow(nowFn(), dk)) return;
        const ok = await placeOrder({ symbol, side, qtyText: subQty, reason: `entry-${i + 1}/${SUB_ORDERS}` });
        if (!ok) {
          log.error(`[${iso}] entry sub-order failed for ${symbol}; stopping entry, day stays traded`);
          return;
        }
      }
    }
  }

  // Single-instance lock: a watchdog restart that overlaps the old process
  // must not produce two bots trading the same account and state file.
  function acquireLock() {
    const lockPath = env.BOT_LOCK_PATH || `${statePath}.lock`;
    mkdirSync(dirname(resolve(lockPath)), { recursive: true });
    const claim = () => writeFileSync(lockPath, String(process.pid), { flag: 'wx', mode: 0o600 });
    try {
      claim();
    } catch (err) {
      if (err.code !== 'EEXIST') throw err;
      const holder = Number(readFileSync(lockPath, 'utf8').trim());
      if (!Number.isSafeInteger(holder) || holder <= 0) throw new Error(`Invalid PID in lock ${lockPath}`);
      let stale = false;
      try {
        process.kill(holder, 0);
      } catch (killErr) {
        // A permission error does not prove the holder is dead.
        stale = killErr.code === 'ESRCH';
      }
      if (!stale) throw new Error(`Another bot instance (pid ${holder}) holds ${lockPath}`);

      // Serialize stale-lock removal. A second watchdog may already have
      // replaced this PID, so recheck it and claim exclusively again.
      const guard = `${lockPath}.reclaim.lock`;
      writeFileSync(guard, String(process.pid), { flag: 'wx', mode: 0o600 });
      try {
        if (Number(readFileSync(lockPath, 'utf8').trim()) !== holder) throw new Error(`Lock changed: ${lockPath}`);
        unlinkSync(lockPath);
        claim();
      } finally {
        unlinkSync(guard);
      }
    }
    return () => {
      try {
        if (Number(readFileSync(lockPath, 'utf8').trim()) === process.pid) unlinkSync(lockPath);
      } catch {
        // Lock already gone; nothing to release.
      }
    };
  }

  async function withLock(run) {
    const releaseLock = acquireLock();
    try {
      // The owner may have advanced the sequence since createBot().
      state = readState();
      return await run();
    } finally {
      releaseLock();
    }
  }

  async function start() {
    log.log(
      `[${new Date(nowFn()).toISOString()}] starting Northstar Perpetuals bot commit8=${commit8} deadline=${new Date(deadlineMs).toISOString()} poll=${pollSec}s dryRun=${dryRun} state=${statePath}`,
    );
    if (env.ONCE === '1') return tick();
    for (;;) {
      try {
        await tick();
      } catch (err) {
        log.error(`[${new Date(nowFn()).toISOString()}] tick error: ${err.message}`);
      }
      await new Promise((r) => setTimeout(r, pollSec * 1000));
    }
  }

  return {
    tick: () => withLock(tick),
    start: () => withLock(start),
    get state() { return state; },
    config: { baseUrl: venue.baseUrl, commit8, deadlineMs, pollSec, statePath, dryRun },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    await createBot().start();
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}
