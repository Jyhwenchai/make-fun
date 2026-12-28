// Northstar Crypto | predicted-crypto-week-02 | Node 22, standard library only.
import { randomUUID } from 'node:crypto';
import {
  closeSync, fsyncSync, linkSync, mkdirSync, openSync, readFileSync, renameSync, unlinkSync, writeFileSync,
} from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import {
  createMarket, createVenue, decimal, isManagedSymbol, orderOutcome, parsePositions, SYMBOLS,
} from './venue.mjs';
export { normalizeQtyText, parsePositions, SYMBOLS } from './venue.mjs';

export const CORE_WEIGHTS = Object.freeze([
  Object.freeze({ coin: 'BTC', frac: 0.18 }),
  Object.freeze({ coin: 'ETH', frac: 0.12 }),
]);
export const MAX_TOTAL_FRAC = 0.3;
export const MAX_SINGLE_FRAC = 0.18;
export const SUB_ORDERS = 3;
export const TRAIL_ACTIVATE_USD = 120;
export const TRAIL_FLOOR_USD = 80;
export const TRAIL_DRAWDOWN_USD = 50;
export const TAKE_PROFIT_USD = 300;
export const STOP_LOSS_USD = -200;
export const ADVERSE_PCT = 0.012;
export const AMPLITUDE_MIN = 0.006;
export const DAY_CLOSE_MIN_UTC = 23 * 60 + 30; // 23:30 UTC, lock the split
export const DEADLINE_CLOSE_MS = 2 * 60 * 60 * 1000;
export const TOPUP_WINDOW_MS = 12 * 60 * 60 * 1000;
export const TOPUP_TARGET_FILLS = 12;
export const MAX_TOPUP_ATTEMPTS = 8;
export const FINAL_TOPUP_BUFFER_MS = 15 * 60_000;
export const REJECT_COOLDOWN_MS = 3 * 60_000;
export const RACE_OPEN_MS = Date.parse('2026-12-28T21:54:00Z');
export const DEFAULT_DEADLINE_ISO = '2027-01-04T21:54:00Z';
const COMMIT8_RE = /^[0-9a-f]{8}$/;

// ---------- pure helpers (unit-tested) ----------

export function utcDayKey(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

export function minutesOfDayUtc(ms) {
  const d = new Date(ms);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

/** Exponential moving average seeded by the first period's simple average. */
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
  if (!Number.isFinite(price) || price <= 0 || !Array.isArray(closes1h) || closes1h.length < 20 ||
      closes1h.some((n) => !Number.isFinite(n) || n <= 0)) return 0;
  const e = ema(closes1h, 20);
  // The references are one and four hours before the latest completed bar.
  const prev1h = closes1h.at(-2);
  const prev4h = closes1h.at(-5);
  if (price > e && price > prev1h && price > prev4h) return 1;
  if (price < e && price < prev1h && price < prev4h) return -1;
  return 0;
}

/** Last-4h range as a fraction of price, from 15m candles [{h, l}]. */
export function amplitude(candles15m, price) {
  if (!Number.isFinite(price) || price <= 0 || !Array.isArray(candles15m) || candles15m.length < 16) return 0;
  let hi = -Infinity;
  let lo = Infinity;
  for (const c of candles15m.slice(-16)) {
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

/** Both legs must independently pass the range gate and agree on direction. */
export function evaluateSignal(data) {
  const dirs = {};
  const amps = {};
  for (const { coin } of CORE_WEIGHTS) {
    const d = data?.[coin];
    if (!d) return null;
    // Reject stale/corrupt mids: price far from the last hourly close.
    if (!Array.isArray(d.closes1h) || !priceNearClose(d.price, d.closes1h.at(-1))) return null;
    dirs[coin] = coinDirection(d);
    amps[coin] = amplitude(d.candles15m, d.price);
    // Avoid treating a floating-point rounding error at exactly 0.6% as a pass.
    if (amps[coin] <= AMPLITUDE_MIN + Number.EPSILON) return null;
  }
  if (dirs.BTC === 0 || dirs.BTC !== dirs.ETH) return null;
  const legs = CORE_WEIGHTS;
  const totalFrac = legs.reduce((a, l) => a + l.frac, 0);
  if (totalFrac > MAX_TOTAL_FRAC || legs.some((l) => l.frac > MAX_SINGLE_FRAC)) return null;
  return { direction: dirs.BTC, legs, amps };
}

/** Trailing-lock decision for a day PnL and the running peak. */
export function trailingDecision(dayPnl, peakDayPnl, active) {
  const peak = Math.max(peakDayPnl ?? -Infinity, dayPnl);
  const nowActive = active || peak >= TRAIL_ACTIVATE_USD;
  const trigger = Math.max(TRAIL_FLOOR_USD, peak - TRAIL_DRAWDOWN_USD);
  return { peak, active: nowActive, exit: nowActive && dayPnl <= trigger, trigger };
}

/** True when price has moved ADVERSE_PCT against the entry. */
export function adverseMove(direction, entryPrice, price) {
  if (!(entryPrice > 0) || !(price > 0) || direction === 0) return false;
  const move = (price / entryPrice - 1) * direction;
  return move <= -ADVERSE_PCT + Number.EPSILON;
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
    version: 2,
    seq: Math.max(RACE_OPEN_MS, Math.floor(nowMs)),
    fills: knownFills,
    filledOrders: [],
    dayKey: null,
    dayStartEquity: null,
    tradedDay: null,
    lockedDay: null,
    peakDayPnl: null,
    trailingActive: false,
    entries: {},
    exitLock: null,
    retryAfterMs: 0,
    topups: 0,
    topupAttempts: 0,
    pendingTopup: null,
    pendingCloses: {},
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

const EXIT_REASONS = [
  'deadline-close', 'day-close', 'stop-loss', 'take-profit', 'trailing-lock',
  'topup-close', 'direction-flip', 'state-recovery',
];

function validClientId(id, seq) {
  if (typeof id !== 'string' || !/^mf1\.[0-9a-f]{8}\.\d+$/.test(id)) return false;
  const n = Number(id.split('.')[2]);
  return n > RACE_OPEN_MS && n <= seq;
}

function validPending(order, seq) {
  const qty = decimal(order?.qty);
  return validClientId(order?.clientOrderId, seq) && qty > 0 &&
    (order.orderId === null || typeof order.orderId === 'string') &&
    (order.terminalQty === null || (Number.isFinite(order.terminalQty) &&
      order.terminalQty >= 0 && order.terminalQty <= qty));
}

function validState(s) {
  if (s?.version !== 2 || ![s.seq, s.fills, s.topups, s.topupAttempts, s.retryAfterMs].every(validCount)) return false;
  if (s.seq < RACE_OPEN_MS || s.topups > s.topupAttempts) return false;
  if (!Array.isArray(s.filledOrders) || s.filledOrders.length > s.fills ||
      !s.filledOrders.every((o) => validClientId(o?.clientOrderId, s.seq) &&
        (o.orderId === null || typeof o.orderId === 'string') && Number.isFinite(o.qty) && o.qty > 0)) return false;
  const pending = s.pendingTopup;
  if (pending !== null && (!validPending(pending, s.seq) || s.topupAttempts <= s.topups ||
      ![pending.observedQty, pending.flattenedQty].every((n) => Number.isFinite(n) && n >= 0))) return false;
  if (!s.pendingCloses || typeof s.pendingCloses !== 'object' || Array.isArray(s.pendingCloses)) return false;
  for (const [symbol, order] of Object.entries(s.pendingCloses)) {
    if (!isManagedSymbol(symbol) || !validPending(order, s.seq) || !['buy', 'sell'].includes(order.side)) return false;
    if (!s.exitLock && !s.entries?.[symbol]?.closing) return false;
  }
  if (![s.dayKey, s.tradedDay, s.lockedDay].every((day) => day === null || validDay(day))) return false;
  if (s.lastTickAt !== null && (typeof s.lastTickAt !== 'string' || !Number.isFinite(Date.parse(s.lastTickAt)))) return false;
  const hasBaseline = Number.isFinite(s.dayStartEquity) && s.dayStartEquity > 0;
  if (s.dayKey === null ? s.dayStartEquity !== null : !hasBaseline) return false;
  if (s.peakDayPnl !== null && !Number.isFinite(s.peakDayPnl)) return false;
  if (s.trailingActive !== (s.peakDayPnl >= TRAIL_ACTIVATE_USD)) return false;
  if (s.exitLock !== null && (!validDay(s.exitLock?.dayKey) || !EXIT_REASONS.includes(s.exitLock.reason))) return false;
  if (!s.entries || typeof s.entries !== 'object' || Array.isArray(s.entries)) return false;
  if (Object.keys(s.entries).length && (!s.tradedDay || pending)) return false;
  return Object.entries(s.entries).every(([symbol, entry]) =>
    isManagedSymbol(symbol) && [1, -1].includes(entry?.direction) && validDay(entry.dayKey) &&
    entry.dayKey <= s.tradedDay &&
    (entry.entryPrice === null || (Number.isFinite(entry.entryPrice) && entry.entryPrice > 0)) &&
    typeof entry.closing === 'boolean');
}

function loadState(path) {
  // Never fill in missing fields on a partial file: a missing day lock
  // would otherwise look like permission to open a second position.
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(path, 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw new Error(`State file ${path} is corrupt or unreadable`, { cause: err });
  }
  // A complete v1 state predates order reconciliation. Never backfill fields
  // on an incomplete v2 state, which could silently discard a pending order.
  if (parsed?.version === 1 && !['filledOrders', 'pendingTopup', 'pendingCloses', 'topupAttempts'].some((k) => k in parsed)) {
    const inProgress = parsed.exitLock?.reason === 'topup-close';
    parsed = { ...parsed, version: 2, filledOrders: [], pendingTopup: null, pendingCloses: {},
      topupAttempts: parsed.topups + (inProgress ? 1 : 0) };
  }
  if (!validState(parsed)) throw new Error(`State file ${path} is corrupt or has an unsupported version`);
  return parsed;
}

function saveState(path, state) {
  if (!validState(state)) throw new Error('Refusing to persist invalid state');
  const directory = dirname(path);
  mkdirSync(directory, { recursive: true });
  const tmp = `${path}.${process.pid}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(state, null, 2)}\n`, { mode: 0o600, flush: true });
  renameSync(tmp, path);
  // The rename must be durable before a tagged order can leave this process.
  if (process.platform !== 'win32') {
    const fd = openSync(directory, 'r');
    try { fsyncSync(fd); } finally { closeSync(fd); }
  }
}

// ---------- bot ----------

export function createBot(deps = {}) {
  const env = deps.env ?? process.env;
  const fetchFn = deps.fetchFn ?? globalThis.fetch;
  const nowFn = deps.nowFn ?? Date.now;
  const log = deps.logger ?? console;
  const venue = createVenue(env, fetchFn);
  const { fetchPrices, closedBars, fetchEntryData } = createMarket(fetchFn, log);
  const commit8 = (env.COMMIT8?.trim() || env.RACE_COMMIT8?.trim() || '').toLowerCase();
  const deadlineMs = Date.parse(env.RACE_DEADLINE_ISO || DEFAULT_DEADLINE_ISO);
  const pollSec = Number(env.POLL_INTERVAL_SEC || 60);
  const dryRun = env.DRY_RUN === '1';
  const livePath = env.BOT_STATE_PATH ? resolve(env.BOT_STATE_PATH) : resolve(import.meta.dirname, 'bot-state.json');
  const statePath = dryRun ? `${livePath}.dry-run` : livePath;
  if (!COMMIT8_RE.test(commit8)) {
    throw new Error('COMMIT8 must be exactly 8 hex characters from the submitted commit SHA');
  }
  if (!(deadlineMs > RACE_OPEN_MS && deadlineMs <= Date.parse(DEFAULT_DEADLINE_ISO))) {
    throw new Error(`Invalid RACE_DEADLINE_ISO (latest ${DEFAULT_DEADLINE_ISO})`);
  }
  if (!Number.isInteger(pollSec) || pollSec < 10 || pollSec > 60) throw new Error('Invalid POLL_INTERVAL_SEC');
  if (env.DRY_RUN && !['0', '1'].includes(env.DRY_RUN)) throw new Error('DRY_RUN must be 0 or 1');
  if (env.ONCE && !['0', '1'].includes(env.ONCE)) throw new Error('ONCE must be 0 or 1');

  let missingState;
  let state;
  function readState() {
    const saved = loadState(statePath);
    missingState = saved === null;
    // If the file vanished mid-run, retain the in-memory sequence and locks.
    return saved ?? state ?? freshState(nowFn(), Number(env.KNOWN_FILLS || 0));
  }
  state = readState();
  function persist() {
    saveState(statePath, state);
    missingState = false;
  }

  function entryWindow(ms, day) {
    return ms >= RACE_OPEN_MS && ms < deadlineMs - DEADLINE_CLOSE_MS && utcDayKey(ms) === day &&
      minutesOfDayUtc(ms) < DAY_CLOSE_MIN_UTC;
  }

  function topupWindow(ms, day) {
    return ms >= RACE_OPEN_MS && utcDayKey(ms) === day &&
      minutesOfDayUtc(ms) < DAY_CLOSE_MIN_UTC &&
      ms >= deadlineMs - TOPUP_WINDOW_MS && ms < deadlineMs - FINAL_TOPUP_BUFFER_MS;
  }

  // The original acknowledgement and a later lookup can describe the same
  // execution. Count a partial fill once, even when it later becomes full.
  function recordOutcome(reply, request, pending) {
    const outcome = orderOutcome(reply, request);
    const { order, receipt } = reply ?? {};
    const clientOrderId = request.client_order_id;
    const id = order?.id ?? order?.order_id ?? receipt?.order_id;
    const orderId = id == null ? pending?.orderId ?? null : String(id);
    if (pending?.orderId && orderId && pending.orderId !== orderId) return 'unknown';
    if (orderId && state.filledOrders.some((o) => o.orderId === orderId && o.clientOrderId !== clientOrderId)) {
      return 'unknown';
    }
    if (outcome === 'unknown') {
      if (pending && order?.client_order_id === clientOrderId && order.status === 'accepted' &&
          (!receipt?.order_id || receipt.order_id === id)) pending.orderId ??= orderId;
      return outcome;
    }
    const previous = state.filledOrders.find((o) => o.clientOrderId === clientOrderId);
    const qty = outcome === 'rejected' ? 0 : decimal(order.filled_qty ?? order.filledQty ?? request.qty);
    if (previous && qty < previous.qty) return 'unknown';
    if (pending) {
      pending.orderId ??= orderId;
      if (String(order.status).toLowerCase() !== 'partially_filled') pending.terminalQty = qty;
    }
    const buy = state.pendingTopup;
    if (buy && pending?.side === 'sell' && request.symbol === SYMBOLS.BTC) {
      // A later buy fill can arrive while the first sell settles, with no
      // flat snapshot in between. Account for each sale's incremental fill.
      const sold = qty - (previous?.qty ?? 0);
      buy.flattenedQty += sold;
      buy.observedQty = Math.max(0, buy.observedQty - sold);
    }
    if (previous) {
      previous.qty = qty;
      previous.orderId ??= orderId;
    } else if (qty > 0) {
      state.filledOrders.push({ clientOrderId, orderId, qty });
      state.fills += 1;
    }
    return outcome;
  }

  async function reconcile(pending, symbol, side) {
    if (pending.terminalQty !== null) return;
    const client_order_id = pending.clientOrderId;
    let reply;
    try {
      reply = await venue.lookupOrder(client_order_id);
    } catch (err) {
      log.warn(`Unconfirmed order ${client_order_id} (${err.message})`);
      return;
    }
    const outcome = recordOutcome(reply, { client_order_id, symbol, side, qty: pending.qty }, pending);
    if (outcome === 'rejected' && pending === state.pendingTopup) state.retryAfterMs = nowFn() + REJECT_COOLDOWN_MS;
    persist();
  }

  /**
   * Send one tagged market order. The sequence number is persisted before
   * sending, so a crash can waste an id but never reuse one.
   * Live orders only count when the venue reports execution.
   */
  async function placeOrder({ symbol, side, qtyText, reason, openingDay }) {
    if (!isManagedSymbol(symbol) || !(decimal(qtyText) > 0)) throw new Error('Unsafe order');
    if (!Number.isSafeInteger(state.seq + 1)) throw new Error('Order sequence exhausted');
    state.seq += 1;
    const clientOrderId = `mf1.${commit8}.${state.seq}`;
    const topup = reason === 'fills-topup-open';
    let pending;
    if (!dryRun && (topup || !openingDay)) {
      const intent = { clientOrderId, orderId: null, qty: qtyText, terminalQty: null };
      if (topup) {
        state.topupAttempts++;
        state.exitLock = { dayKey: openingDay, reason: 'topup-close' };
        pending = { ...intent, observedQty: 0, flattenedQty: 0 };
        state.pendingTopup = pending;
      } else {
        pending = { ...intent, side };
        state.pendingCloses[symbol] = pending;
        const buy = state.pendingTopup;
        if (buy && symbol === SYMBOLS.BTC && side === 'sell') {
          buy.observedQty = Math.max(buy.observedQty, decimal(qtyText));
        }
      }
    }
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
    // Durability can take us past the cutoff. No await or disk I/O between
    // this final clock sample and submitting an opening order.
    const sendTime = nowFn();
    const inWindow = topup ? topupWindow : entryWindow;
    if (openingDay && !inWindow(sendTime, openingDay)) {
      if (topup && !dryRun) {
        state.topupAttempts--;
        state.pendingTopup = null;
        state.exitLock = null;
        persist();
      }
      return 'cutoff';
    }
    const desc = `[${new Date(sendTime).toISOString()}] ${side} ${qtyText} ${symbol} id=${clientOrderId} (${reason})`;
    if (dryRun) {
      log.log(`DRY_RUN ${desc}`);
      return 'simulated';
    }
    let reply;
    try {
      reply = await venue.order(request);
    } catch (err) {
      log.error(`${desc} ${err.message}`);
      if (err.rejected) reply = { order: { status: 'rejected' } };
    }
    const outcome = recordOutcome(reply, request, pending);
    if (pending && !topup && outcome === 'rejected') delete state.pendingCloses[symbol];
    persist();
    if (outcome === 'filled' || outcome === 'partial') {
      log.log(`${desc} ${outcome}`);
    } else {
      log.warn(`${desc} ${outcome}`);
    }
    return outcome;
  }

  /** Close one managed position using its latest signed quantity. */
  async function closePosition(pos, reason) {
    if (!pos.managed) return false;
    const side = pos.qty > 0 ? 'sell' : 'buy';
    const prior = state.pendingCloses[pos.symbol];
    if (prior?.side === side) {
      await reconcile(prior, pos.symbol, side);
      // An unchanged snapshot can predate a successful close. A later buy
      // fill can also replenish the position before we observe a flat book.
      const buy = state.pendingTopup;
      const bought = buy && (buy.terminalQty ?? state.filledOrders.find((o) => o.clientOrderId === buy.clientOrderId)?.qty);
      const replenished = buy && pos.symbol === SYMBOLS.BTC && pos.qty > 0 &&
        bought - buy.flattenedQty + Number.EPSILON >= pos.qty;
      if (prior.terminalQty === null ||
          (prior.terminalQty > 0 && Math.abs(pos.qty) >= decimal(prior.qty) && !replenished)) {
        log.warn(`Waiting for close ${prior.clientOrderId} to settle`);
        return;
      }
    }
    return placeOrder({ symbol: pos.symbol, side, qtyText: pos.qtyText, reason });
  }

  // Keep the exit intent until a fresh positions snapshot confirms a flat account.
  function lockExit(day, reason) {
    if (!state.exitLock || reason === 'direction-flip') state.exitLock = { dayKey: day, reason };
    if (state.exitLock.reason !== 'topup-close') state.lockedDay = day;
    persist();
  }

  function confirmFlat(day) {
    const reason = state.exitLock?.reason;
    const buy = state.pendingTopup;
    if (reason !== 'topup-close' && (reason || (!buy && state.tradedDay === day))) state.lockedDay = day;
    state.entries = {};
    state.pendingCloses = {};
    state.exitLock = null;
    if (buy) {
      // A flat snapshot settles only inventory we have actually observed.
      // The buy can still be working, or its last fill not yet visible.
      buy.flattenedQty += buy.observedQty;
      buy.observedQty = 0;
      if (buy.terminalQty !== null && buy.flattenedQty + Number.EPSILON >= buy.terminalQty) {
        if (buy.terminalQty > 0) state.topups++;
        state.pendingTopup = null;
      }
    }
    persist();
  }

  async function closeAll(positions, reason, day) {
    lockExit(day, reason);
    for (const pos of positions) await closePosition(pos, reason);
    if (dryRun) return;
    try {
      const after = parsePositions(await venue.positions());
      if (after.size > 0) {
        log.warn(`Positions remain after ${reason}, retrying next tick`);
        return;
      }
    } catch (err) {
      log.warn(`Could not verify flat after ${reason} (${err.message}), keeping exitLock`);
      return;
    }
    confirmFlat(utcDayKey(nowFn()));
    log.log(`[${new Date(nowFn()).toISOString()}] closed all (${reason})`);
  }

  async function topUp(nowMs, equity, day) {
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
    if (qtyText === '0' || !topupWindow(nowFn(), day)) return;
    log.log(`[${iso}] fills top-up round-trip: fills=${state.fills} target=${TOPUP_TARGET_FILLS}`);
    const result = await placeOrder({
      symbol: SYMBOLS.BTC, side: 'buy', qtyText, reason: 'fills-topup-open', openingDay: day,
    });
    if (result === 'cutoff') return;
    if (dryRun) {
      await placeOrder({ symbol: SYMBOLS.BTC, side: 'sell', qtyText, reason: 'topup-close' });
      return;
    }
    if (result === 'rejected') {
      state.retryAfterMs = nowFn() + REJECT_COOLDOWN_MS;
      persist();
    }
    // Even a timed-out buy may have filled. Never guess a sell size
    // from the requested quantity or from the order acknowledgement.
    let book;
    try {
      book = parsePositions(await venue.positions());
    } catch (err) {
      log.warn(`[${iso}] could not verify top-up position (${err.message}), keeping exitLock`);
      return;
    }
    const held = book.get(SYMBOLS.BTC);
    if (held?.managed && held.qty > 0) return closeAll([held], 'topup-close', day);
    if (result === 'rejected' && book.size === 0) confirmFlat(day);
  }

  function forcedExit(ms, day) {
    if (ms >= deadlineMs - DEADLINE_CLOSE_MS) return 'deadline-close';
    if (utcDayKey(ms) !== day || minutesOfDayUtc(ms) >= DAY_CLOSE_MIN_UTC) return 'day-close';
    return null;
  }

  async function flattenEntry(day, reason) {
    if (dryRun) return;
    lockExit(day, reason);
    const book = parsePositions(await venue.positions());
    const held = [...book.values()].filter((p) => p.managed);
    if (held.length) await closeAll(held, reason, utcDayKey(nowFn()));
  }

  async function enter(market, signal, equity, day) {
    const legs = signal.legs.map(({ coin, frac }) => {
      const price = market[coin].price;
      return { symbol: SYMBOLS[coin], price, ...planLeg(equity, frac, price) };
    });
    if (legs.some((leg) => leg.subQty === '0') || !entryWindow(nowFn(), day)) return;

    // Reserve the whole swing. A crash between slices must never replay it.
    state.tradedDay = day;
    for (const { symbol, price } of legs) {
      state.entries[symbol] = { direction: signal.direction, entryPrice: price, dayKey: day, closing: false };
    }
    persist();
    const side = signal.direction > 0 ? 'buy' : 'sell';
    log.log(`Core signal ${side} BTC range=${signal.amps.BTC} ETH range=${signal.amps.ETH}`);
    let sent = 0;
    for (const { symbol, subQty, subOrders } of legs) {
      for (let i = 1; i <= subOrders; i++) {
        const before = nowFn();
        if (!entryWindow(before, day)) {
          if (sent) await flattenEntry(day, forcedExit(before, day) ?? 'day-close');
          return;
        }
        const outcome = await placeOrder({
          symbol, side, qtyText: subQty, reason: `entry-${i}/${subOrders}`, openingDay: day,
        });
        if (outcome === 'cutoff') {
          if (sent) await flattenEntry(day, forcedExit(nowFn(), day) ?? 'day-close');
          return;
        }
        sent++;
        if (outcome === 'rejected' && sent === 1) {
          state.tradedDay = null;
          state.entries = {};
          state.retryAfterMs = nowFn() + REJECT_COOLDOWN_MS;
          persist();
          return;
        }
        // An in-flight order can cross a cutoff. Close only verified inventory.
        const reason = forcedExit(nowFn(), day);
        if (reason) return flattenEntry(day, reason);
        if (outcome !== 'filled' && outcome !== 'simulated') return;
      }
    }
  }

  function updateExitDecision(day, dayPnl, nowMs) {
    const reason = state.exitLock?.reason ?? (state.pendingTopup ? 'topup-close' : forcedExit(nowMs, day));
    if (reason) return reason;
    if (Object.values(state.entries).some((entry) => entry.dayKey < day)) return 'day-close';
    if (!Number.isFinite(dayPnl)) return null;
    const trail = trailingDecision(dayPnl, state.peakDayPnl, state.trailingActive);
    state.peakDayPnl = trail.peak;
    state.trailingActive = trail.active;
    if (dayPnl <= STOP_LOSS_USD) return 'stop-loss';
    if (dayPnl >= TAKE_PROFIT_USD) return 'take-profit';
    return trail.exit ? 'trailing-lock' : null;
  }

  async function managePositions(positions, day, dayPnl, nowMs) {
    // Never replace a recorded direction (including a single-leg stop)
    // with a reversed position. Flatten the entire managed book instead.
    const flipped = positions.some(({ symbol, qty }) => {
      const expected = state.entries[symbol]?.direction ?? (state.pendingTopup && symbol === SYMBOLS.BTC ? 1 : null);
      const prior = state.pendingCloses[symbol];
      return (expected && expected !== Math.sign(qty)) || (prior && prior.side !== (qty > 0 ? 'sell' : 'buy'));
    });
    let reason = flipped ? 'direction-flip' : updateExitDecision(day, dayPnl, nowMs);
    if (reason !== 'topup-close') state.tradedDay = day;
    if (reason) return closeAll(positions, reason, day);

    // Adopt the venue's average and side before requesting public prices.
    for (const pos of positions) {
      const direction = Math.sign(pos.qty);
      let entry = state.entries[pos.symbol];
      if (!entry) {
        entry = { direction, dayKey: day, entryPrice: null, closing: false };
        state.entries[pos.symbol] = entry;
      }
      if (pos.avgPrice) entry.entryPrice = pos.avgPrice;
    }
    persist();
    const needsPrice = positions.some((p) => !state.entries[p.symbol].closing);
    const prices = needsPrice ? await fetchPrices() : {};
    reason = forcedExit(nowFn(), day);
    if (reason) return closeAll(positions, reason, day);
    for (const pos of positions) {
      const entry = state.entries[pos.symbol];
      const price = prices[pos.symbol];
      entry.entryPrice ??= price ?? null;
      if (adverseMove(entry.direction, entry.entryPrice, price)) entry.closing = true;
      if (entry.closing) state.lockedDay = day;
    }
    // Persist all stop decisions before sending even the first close.
    persist();
    for (const pos of positions) {
      if (state.entries[pos.symbol].closing) await closePosition(pos, 'adverse-1.2pct');
    }
  }

  async function onFlatBook(nowMs, day, equity) {
    const pending = state.exitLock !== null || state.pendingTopup !== null;
    confirmFlat(day);
    if (pending || nowMs >= deadlineMs || nowMs < state.retryAfterMs) return;
    if (!(equity > 0)) throw new Error('Account equity unavailable or non-positive');

    // Check core entries first. Top-ups can still run on a locked day.
    if (state.lockedDay !== day && state.tradedDay !== day && entryWindow(nowMs, day)) {
      const market = await fetchEntryData(nowMs);
      const signal = evaluateSignal(market);
      if (signal) return enter(market, signal, equity, day);
    }
    if (state.fills < TOPUP_TARGET_FILLS && state.topupAttempts < MAX_TOPUP_ATTEMPTS && topupWindow(nowFn(), day)) {
      await topUp(nowFn(), equity, day);
    }
  }

  function heartbeat(ms, equity, dayPnl, positions) {
    const day = utcDayKey(ms);
    const amount = (n) => Number.isFinite(n) ? n.toFixed(2) : 'unavailable';
    const description = positions
      ? [...positions.values()].map((p) => p.managed ? `${p.symbol}:${p.qty}` : 'unmanaged').join(',') || 'flat'
      : 'unavailable';
    log.log([
      `[${new Date(ms).toISOString()}] hb`, `equity=${amount(equity)}`, `dayPnl=${amount(dayPnl)}`,
      `positions=${description}`, `fills=${state.fills}`, `locked=${state.lockedDay === day || !!state.exitLock || !!state.pendingTopup}`,
      `traded=${state.tradedDay === day}`, `exitLock=${state.exitLock?.reason ?? 'none'}`,
      `topupAttempts=${state.topupAttempts}`, `pendingTopup=${state.pendingTopup?.clientOrderId ?? 'none'}`,
      `trail=${state.trailingActive ? amount(state.peakDayPnl) : 'off'}`,
    ].join(' '));
  }

  async function tick() {
    // Reload under the PID lock, including after a failed write in a prior tick.
    state = readState();
    if (nowFn() < RACE_OPEN_MS) {
      heartbeat(nowFn());
      return;
    }
    const [account, book] = await Promise.allSettled([venue.account(), venue.positions().then(parsePositions)]);
    const nowMs = nowFn();
    const day = utcDayKey(nowMs);
    if (account.status === 'rejected') log.warn(account.reason.message);
    const equity = decimal(account.value?.equity ?? account.value?.equity_usd);
    if (state.dayKey > day || state.tradedDay > day || state.lockedDay > day) {
      throw new Error('Clock precedes saved UTC day');
    }
    if (state.dayKey !== day && equity > 0) {
      state.dayKey = day;
      state.dayStartEquity = equity;
      state.peakDayPnl = null;
      state.trailingActive = false;
    }
    const dayPnl = state.dayKey === day ? equity - state.dayStartEquity : NaN;
    heartbeat(nowMs, equity, dayPnl, book.value);
    state.lastTickAt = new Date(nowMs).toISOString();
    const managed = book.value ? [...book.value.values()].filter((p) => p.managed) : [];
    if (book.value?.size > managed.length) log.warn('Unmanaged position present, blocking new exposure');
    if (missingState) {
      // Never turn a failed first snapshot into a clean initial state.
      if (book.status === 'rejected') throw book.reason;
      if (book.value.size && !state.pendingTopup) {
        log.warn('Missing state with existing exposure, entering close-only recovery');
        state.retryAfterMs = Math.max(state.retryAfterMs, Date.parse(day) + 86_400_000);
        lockExit(day, 'state-recovery');
      }
    }
    if (book.status === 'rejected' || (book.value.size > 0 && managed.length === 0)) {
      // An unknown book cannot authorize orders or clear a lock. Preserve
      // a new dollar/time trigger even if PnL recovers before the next tick.
      const tracking = state.exitLock || state.pendingTopup || Object.keys(state.entries).length;
      const reason = tracking && updateExitDecision(day, dayPnl, nowMs);
      if (reason) lockExit(day, reason);
      else persist();
      if (book.status === 'rejected') throw book.reason;
      return;
    }
    for (const symbol of Object.keys(state.entries)) {
      if (!book.value.has(symbol)) delete state.entries[symbol];
    }
    for (const symbol of Object.keys(state.pendingCloses)) {
      if (!book.value.has(symbol)) delete state.pendingCloses[symbol];
    }
    if (state.pendingTopup) await reconcile(state.pendingTopup, SYMBOLS.BTC, 'buy');
    if (managed.length) return managePositions(managed, day, dayPnl, nowMs);
    return onFlatBook(nowMs, day, equity);
  }

  function claimPid(path) {
    // Publish a fully written PID exclusively. A kill between open and write
    // must not strand an empty main lock or an unreadable reclaim guard.
    const tmp = `${path}.${randomUUID()}.tmp`;
    writeFileSync(tmp, String(process.pid), { flag: 'wx', mode: 0o600 });
    try { linkSync(tmp, path); } finally { unlinkSync(tmp); }
  }

  function deadHolder(path) {
    const holder = Number(readFileSync(path, 'utf8').trim());
    if (!Number.isSafeInteger(holder) || holder <= 0) throw new Error(`Invalid PID in lock ${path}`);
    try {
      process.kill(holder, 0);
    } catch (err) {
      // A permission error does not prove the holder is dead.
      if (err.code === 'ESRCH') return holder;
    }
    throw new Error(`Another bot instance (pid ${holder}) holds ${path}`);
  }

  function releasePid(path, pid = process.pid) {
    if (Number(readFileSync(path, 'utf8').trim()) !== pid) throw new Error(`Lock changed: ${path}`);
    unlinkSync(path);
  }

  // Single-instance lock: a watchdog restart that overlaps the old process
  // must not produce two bots trading the same account and state file.
  function acquireLock() {
    const lockPath = env.BOT_LOCK_PATH || `${statePath}.lock`;
    mkdirSync(dirname(resolve(lockPath)), { recursive: true });
    try {
      claimPid(lockPath);
    } catch (err) {
      if (err.code !== 'EEXIST') throw err;
      const holder = deadHolder(lockPath);
      const guard = `${lockPath}.reclaim.lock`;
      try {
        claimPid(guard);
      } catch (guardErr) {
        if (guardErr.code !== 'EEXIST') throw guardErr;
        releasePid(guard, deadHolder(guard));
        claimPid(guard);
      }
      try {
        // A competing watchdog may have replaced the original PID.
        releasePid(lockPath, holder);
        claimPid(lockPath);
      } finally {
        releasePid(guard);
      }
    }
    return () => {
      try {
        releasePid(lockPath);
      } catch {
        // Lock already gone; nothing to release.
      }
    };
  }

  async function withLock(run) {
    const releaseLock = acquireLock();
    try {
      return await run();
    } finally {
      releaseLock();
    }
  }

  async function start() {
    log.log(
      `[${new Date(nowFn()).toISOString()}] starting Northstar Crypto commit8=${commit8} deadline=${new Date(deadlineMs).toISOString()} poll=${pollSec}s dryRun=${dryRun} state=${statePath}`,
    );
    if (env.ONCE === '1') return tick();
    for (;;) {
      const started = nowFn();
      try {
        await tick();
      } catch (err) {
        log.error(`[${new Date(nowFn()).toISOString()}] tick error: ${err.message}`);
      }
      const delay = Math.max(0, pollSec * 1000 - (nowFn() - started));
      await new Promise((r) => setTimeout(r, delay));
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
