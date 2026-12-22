// predicted-crypto-race-01, Node 22+. Only the direct entry point reads credentials.
import { randomUUID } from 'node:crypto';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const SYMBOLS = ['BTC-USD', 'ETH-USD', 'SOL-USD'];
const BINANCE = 'https://data-api.binance.vision/api/v3/klines';
const MINUTE = 60_000;
const SLICE_MS = 5_000;
const SLICES = 6;
const MIN_FILLS = 12;
const TOP_UP_CENTS = 200_000;
const COMMIT8 = /^[a-f0-9]{8}$/i;

// Fixed UTC race clock. Split 1 runs from Dec 22 12:00 to midnight. Start
// flattening one minute ahead of 23:50 to allow for volume_cap retries.
// Split 2 runs from midnight to Dec 23 12:00, with a five-minute opening delay.
const START = Date.parse('2026-12-22T12:00Z');
const CUT_OFF = Date.parse('2026-12-22T23:00Z');
const CLOSE_1 = Date.parse('2026-12-22T23:50Z') - MINUTE;
const MIDNIGHT = Date.parse('2026-12-23T00:00Z');
const OPEN_2 = Date.parse('2026-12-23T00:05Z');
const FALLBACK = Date.parse('2026-12-23T06:00Z');
const CLOSE_2 = Date.parse('2026-12-23T11:35Z');
const END = Date.parse('2026-12-23T12:00Z');
const BOUNDARIES = [START, CUT_OFF, CLOSE_1, MIDNIGHT, OPEN_2, FALLBACK, CLOSE_2, END];

export function roundAt(time) {
  const ms = new Date(time).getTime();
  if (!Number.isFinite(ms)) throw new RangeError('Invalid race time');
  if (ms < START) return { round: 0, phase: 'before' };
  if (ms < CUT_OFF) return { round: 1, phase: 'entry' };
  if (ms < CLOSE_1) return { round: 1, phase: 'hold' };
  if (ms < MIDNIGHT) return { round: 1, phase: 'close' };
  if (ms < OPEN_2) return { round: 2, phase: 'wait' };
  if (ms < FALLBACK) return { round: 2, phase: 'entry' };
  if (ms < CLOSE_2) return { round: 2, phase: 'fallback' };
  if (ms < END) return { round: 2, phase: 'close' };
  return { round: 2, phase: 'done' };
}

export function ema(closes, period = 20) {
  if (!Number.isInteger(period) || period < 1 || closes.length < period ||
      !closes.every(Number.isFinite)) return null;
  let mean = closes.slice(0, period).reduce((sum, x) => sum + x, 0) / period;
  for (const close of closes.slice(period)) mean += (close - mean) * 2 / (period + 1);
  return mean;
}

// Percentage points, e.g. 0.12 means +0.12%. The last bar can be in progress.
export function momentumPct(closes, bars) {
  if (!Number.isInteger(bars) || bars < 1 || closes.length <= bars) return null;
  const start = closes.at(-1 - bars);
  const end = closes.at(-1);
  if (![start, end].every(x => Number.isFinite(x) && x > 0)) return null;
  return (end - start) * 100 / start;
}

export function signalFor(symbol, fiveMinute, hourly) {
  return {
    symbol, price: fiveMinute.at(-1), ema20: ema(hourly),
    mom30: momentumPct(fiveMinute, 6), mom4h: momentumPct(fiveMinute, 48),
  };
}

export function pickCandidate(signals, fallback = false) {
  let best = null;
  for (const signal of signals) {
    const { price, ema20, mom30, mom4h } = signal;
    if (!Number.isFinite(mom4h) || mom4h === 0) continue;
    const long = mom4h > 0;
    if (!fallback) {
      // Ratios avoid 100 * 1.005 rounding just below the inclusive 100.50 boundary.
      const gap = (price - ema20) / ema20;
      if (![price, ema20, mom30].every(Number.isFinite) || price <= 0 || ema20 <= 0 ||
          mom30 * mom4h <= 0 || Math.abs(mom30) + 1e-12 < 0.12 || Math.abs(mom4h) + 1e-12 < 0.35 ||
          (long ? -gap : gap) > 0.005 + 1e-12) continue;
    }
    const score = Math.abs(mom4h) + (fallback ? 0 : Math.abs(mom30));
    if (!best || score > best.score) {
      best = { ...signal, direction: long ? 'long' : 'short', score };
    }
  }
  return best;
}

export function positionSize(equity) {
  if (!Number.isFinite(equity) || equity <= 0) throw new RangeError('Invalid entry equity');
  return Math.round(equity * 50) / 100;
}

export function orderTag(commit8, seq) {
  if (!COMMIT8.test(commit8) || !Number.isSafeInteger(seq) || seq < 1) {
    throw new RangeError('Expected 8 hex characters and a positive sequence number');
  }
  return `mf1.${commit8.toLowerCase()}.${seq}`;
}

// Cumulative targets keep all six child orders and any smaller retries exact to the cent.
function nextCents({ targetCents, sentCents, maxCents }) {
  if (!maxCents) return 0;
  for (let i = 1; i <= SLICES; i++) {
    const remaining = Math.round(targetCents * i / SLICES) - sentCents;
    // Divide evenly under the cap instead of leaving a one-cent order.
    if (remaining > 0) return Math.ceil(remaining / Math.ceil(remaining / maxCents));
  }
  return 0;
}

function newRound(round) {
  return {
    round, phase: 'watching', done: false, symbol: null, direction: null, entryEquity: null,
    peakNet: 0, trailing: false, plan: null, exitReason: null, maxCloseQty: null,
    fillsComplete: false, topUpCents: TOP_UP_CENTS,
  };
}

function loadState(file) {
  if (file) {
    try {
      const state = JSON.parse(readFileSync(file, 'utf8'));
      if (!Number.isSafeInteger(state.seq) || state.seq < 0 || !state.cooldownUntil ||
          ![0, 1, 2].includes(state.round)) throw new Error('Invalid bot state');
      return state;
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
    }
  }
  return { ...newRound(0), seq: 0, nextOrderAt: 0, cooldownUntil: { long: 0, short: 0 } };
}

function saveState(file, data) {
  const tmp = `${file}.${randomUUID()}.tmp`;
  writeFileSync(tmp, data + '\n', { mode: 0o600, flag: 'wx', flush: true });
  renameSync(tmp, file);
}

function itemsOf(doc, key) {
  const list = [doc, doc?.items, doc?.[key], doc?.data, doc?.data?.items,
    doc?.[key]?.items, doc?.data?.[key]].find(Array.isArray);
  if (!list) throw new Error(`Missing ${key} array`);
  return list;
}

export function countFills(doc) {
  return itemsOf(doc, 'fills').filter(fill => {
    if (!fill || (fill.asset_class && fill.asset_class !== 'crypto')) return false;
    if (String(fill.client_order_id ?? fill.order?.client_order_id).startsWith('mf1:')) return false;
    const at = Date.parse(fill.filled_at ?? fill.executed_at ?? fill.created_at);
    return !Number.isFinite(at) || (at >= START && at < END);
  }).length;
}

function readPosition(doc) {
  for (const item of itemsOf(doc, 'positions')) {
    const qty = Number(item.qty);
    if (item.qty == null || !Number.isFinite(qty)) throw new Error('Invalid position qty');
    if (!qty) continue;
    if (!SYMBOLS.includes(item.symbol)) throw new Error('Unexpected open symbol');
    const short = qty < 0 || ['short', 'sell'].includes(String(item.side).toLowerCase());
    return {
      symbol: item.symbol, direction: short ? 'short' : 'long',
      qty: Math.abs(qty), qtyText: /e/i.test(String(item.qty))
        ? Math.abs(qty).toFixed(8) : String(item.qty).replace(/^[-+]/, ''),
      mark: Number(item.mark_price), value: Math.abs(Number(item.market_value ?? item.notional)),
    };
  }
  return null;
}

function retryDelay(header, now) {
  if (!header) return MINUTE;
  const delay = Number.isFinite(Number(header)) ? Number(header) * 1000 : Date.parse(header) - now;
  return Number.isFinite(delay) ? Math.max(0, delay) : MINUTE;
}

class RequestError extends Error {
  constructor(path, status, body, retryAt, rejected) {
    super(`HTTP ${status} ${path}`);
    this.body = body;
    this.status = status;
    this.retryAt = retryAt;
    this.rejected = rejected;
  }
}

function closes(rows, minimum) {
  if (!Array.isArray(rows) || rows.length < minimum) throw new Error('Insufficient Binance bars');
  const values = rows.map(row => Number(row[4]));
  if (!values.every(n => Number.isFinite(n) && n > 0)) throw new Error('Invalid Binance close');
  return values;
}

// One tick may send at most one order. Suborders get their own account/position
// snapshot and five-second wake-up, independent of the normal polling interval.
export function createBot({
  apiKey, commit8, baseUrl = 'https://api.predicted.gg', stateFile = './bot-state.json',
  dryRun = false, pollSec = 60, now = Date.now, fetchFn = fetch,
  log = record => console.log(JSON.stringify(record)),
}) {
  if (!apiKey) throw new Error('CT_API_KEY is required');
  if (!COMMIT8.test(commit8)) throw new Error('RACE_COMMIT8 must be exactly 8 hex characters');
  if (!Number.isFinite(pollSec) || pollSec <= 0) throw new Error('POLL_SEC must be positive');
  const state = loadState(dryRun ? null : stateFile);
  const limits = new Map();
  let saved = JSON.stringify(state);
  let tick;
  let wakeAt;
  let retryAt = 0;

  function persist() {
    if (dryRun) return;
    const data = JSON.stringify(state);
    if (data !== saved) {
      saveState(stateFile, data);
      saved = data;
    }
  }

  function event(name, fields = {}) {
    log({ time: new Date(now()).toISOString(), pid: process.pid, event: name, ...fields });
  }

  function report(err) {
    retryAt = Math.max(retryAt, err.retryAt || 0);
    event('error', {
      message: err.message.replaceAll(apiKey, '[redacted]'),
      body: err.body?.replaceAll(apiKey, '[redacted]'),
      retryAt: err.retryAt ? new Date(err.retryAt).toISOString() : undefined,
    });
  }

  async function request(path, order) {
    const venue = path.startsWith('/v1/');
    const headers = { accept: 'application/json' };
    if (venue) headers.authorization = `Bearer ${apiKey}`;
    if (order) headers['content-type'] = 'application/json';
    let response, body;
    try {
      response = await fetchFn(venue ? baseUrl.replace(/\/+$/, '') + path : path, {
        method: order ? 'POST' : 'GET', headers, signal: AbortSignal.timeout(8_000),
        body: order ? JSON.stringify(order) : undefined,
      });
      body = await response.text();
    } catch (err) {
      throw new Error(`${path} ${err.cause?.code ?? err.message}`, { cause: err });
    }
    const { status } = response;
    const retry = status === 429 ? now() + retryDelay(response.headers.get('retry-after'), now()) : 0;
    if (!response.ok) {
      throw new RequestError(path, status, body, retry, order && status !== 429 &&
        (status === 400 || status === 422 || /volume_cap|rejected/i.test(body)));
    }
    let data;
    try {
      data = JSON.parse(body);
    } catch {
      throw new RequestError(path, status, body);
    }
    if (order && (/^(rejected|canceled|cancelled|expired)$/i.test(data?.order?.status ?? data?.status) ||
        (!data?.order && /volume_cap/i.test(body)))) {
      throw new RequestError(path, status, body, 0, true);
    }
    if (order && !data?.order && !data?.receipt) throw new RequestError(path, status, body);
    return data;
  }

  function klines(symbol, interval, limit) {
    const pair = symbol.replace('-USD', 'USDT');
    return request(`${BINANCE}?symbol=${pair}&interval=${interval}&limit=${limit}`);
  }

  async function signals() {
    const values = await Promise.all(SYMBOLS.map(async symbol => {
      const [five, hourly] = await Promise.all([klines(symbol, '5m', 200), klines(symbol, '1h', 60)]);
      return signalFor(symbol, closes(five, 49), closes(hourly, 20));
    }));
    tick.signals = values;
    return values;
  }

  // Use the last completed one-minute candle for a preflight cap. The venue's
  // own volume can differ, so an explicit rejection also reduces the slice.
  async function volumeLimit(symbol) {
    const minute = Math.floor(now() / MINUTE);
    const cached = limits.get(symbol);
    if (cached?.minute === minute) return cached;
    const rows = await klines(symbol, '1m', 2);
    const bar = rows.at(-2);
    const qty = Number(bar?.[5]) * 0.1;
    const cents = Math.floor(Number(bar?.[7] ?? bar?.[5] * bar?.[4]) * 10);
    if (!Number.isFinite(qty) || qty < 0 || !Number.isFinite(cents) || cents < 0) {
      throw new Error('Invalid Binance minute volume');
    }
    const limit = { minute, qty, cents };
    limits.set(symbol, limit);
    return limit;
  }

  async function snapshot() {
    try {
      const [account, positions, fills] = await Promise.all([
        request('/v1/account'), request('/v1/positions'), dryRun ? request('/v1/fills') : null,
      ]);
      const equity = Number(account.equity);
      if (account.equity == null || !Number.isFinite(equity)) throw new Error('Invalid account equity');
      if (dryRun) tick.fills = countFills(fills);
      return { equity, pos: readPosition(positions) };
    } catch (err) {
      if (!dryRun) throw err;
      report(err);
      tick.simulated = true;
      tick.fills = 0;
      return { equity: 100_000, pos: null };
    }
  }

  function stopRound(reason) {
    state.phase = 'stopped';
    state.done = true;
    state.exitReason = reason;
    state.maxCloseQty = null;
  }

  function shrink(kind, cents, qty) {
    if (kind === 'entry') {
      state.cooldownUntil[state.direction] = now() + 20 * MINUTE;
      state.plan.maxCents = cents > 1 ? Math.ceil(cents / 2) : 0;
      if (!state.plan.maxCents) {
        if (state.plan.sentCents) state.phase = 'holding';
        else Object.assign(state, newRound(state.round));
        return;
      }
    } else if (kind === 'topup_buy') {
      state.cooldownUntil.long = now() + 20 * MINUTE;
      state.topUpCents = Math.max(1, Math.floor(cents / 2));
    } else {
      state.maxCloseQty = Number(qty) / 2;
    }
    wakeAt = state.nextOrderAt;
  }

  async function place(kind, symbol, side, { cents, qty }) {
    // A quote or account request may have straddled a boundary. Re-evaluate
    // on the new clock before sending any order, including a fallback entry.
    const clock = roundAt(now());
    if (clock.phase !== tick.window || clock.round !== tick.round) {
      if (kind === 'entry' && !state.plan.sentCents) Object.assign(state, newRound(state.round));
      wakeAt = now();
      return 'clock_changed';
    }
    if (now() < state.nextOrderAt) {
      wakeAt = state.nextOrderAt;
      return 'slice_wait';
    }

    const order = {
      client_order_id: orderTag(commit8, state.seq + 1),
      symbol, asset_class: 'crypto', side, type: 'market', time_in_force: 'gtc',
      ...(cents ? { notional: (cents / 100).toFixed(2) } : { qty }),
    };
    const name = cents ? 'entry' : 'exit';
    if (dryRun) {
      event(name, { dryRun, kind, order });
      return `would_${kind}`;
    }

    // Reserve the tag and debit the slice atomically BEFORE POST. If the reply
    // is lost, never replay that slice. Positions are authoritative next tick.
    const previous = state.phase;
    state.seq++;
    state.nextOrderAt = now() + SLICE_MS;
    if (kind === 'entry') {
      state.plan.sentCents += cents;
      if (state.plan.sentCents === state.plan.targetCents) state.phase = 'holding';
    } else if (kind === 'topup_buy') {
      state.phase = 'topup';
    }
    persist();

    let result;
    try {
      result = await request('/v1/orders', order);
    } catch (err) {
      // Only an unambiguous rejection permits retrying the same amount.
      if (err.rejected || (err.status >= 400 && err.status < 500 && err.status !== 408)) {
        state.phase = previous;
        if (kind === 'entry') state.plan.sentCents -= cents;
        if (err.rejected) shrink(kind, cents, qty);
      }
      throw err;
    }
    event(name, { kind, order, status: result.order?.status, reason: state.exitReason });
    if (state.phase === 'entering' || qty) wakeAt = state.nextOrderAt;
    if (kind === 'topup_buy') wakeAt = Math.max(wakeAt, state.nextOrderAt);
    return kind;
  }

  async function enter(preflight) {
    const { symbol, direction, plan } = state;
    const limit = preflight ?? await volumeLimit(symbol);
    const cents = nextCents({ ...plan, maxCents: Math.min(plan.maxCents, limit.cents) });
    if (!cents) return 'volume_wait';
    tick.targetUsd = plan.targetCents / 100;
    tick.remainingUsd = (plan.targetCents - plan.sentCents) / 100;
    return place('entry', symbol, direction === 'long' ? 'buy' : 'sell', { cents });
  }

  async function flatten(pos, reason) {
    const topUp = state.phase === 'topup';
    if (!topUp) {
      state.phase = 'closing';
      state.exitReason = reason;
    }
    tick.reason = reason;
    let cap = state.maxCloseQty ?? Infinity;
    try {
      cap = Math.min(cap, (await volumeLimit(pos.symbol)).qty);
    } catch (err) {
      // A missing public quote must never disable a time stop or risk exit.
      report(err);
    }
    const partial = cap < pos.qty;
    const qty = partial ? (Math.floor(cap * 1e8) / 1e8).toFixed(8) : pos.qtyText;
    if (!(Number(qty) > 0)) {
      state.maxCloseQty = null;
      return 'volume_wait';
    }
    return place(topUp ? 'topup_sell' : 'exit', pos.symbol, pos.direction === 'long' ? 'sell' : 'buy', { qty });
  }

  async function finish() {
    if (state.round !== 2 || state.fillsComplete) return 'stopped';
    tick.fills ??= countFills(await request('/v1/fills'));
    if (tick.fills >= MIN_FILLS) {
      state.fillsComplete = true;
      return 'fills_complete';
    }
    // Never open a new round trip without time for the next poll to unwind it.
    if (now() + Math.max(pollSec * 1000, SLICE_MS) >= END) return 'too_late_for_topup';
    if (state.topUpCents === TOP_UP_CENTS && now() < state.cooldownUntil.long) return 'cooldown';
    const limit = await volumeLimit('BTC-USD');
    const cents = Math.min(limit.cents, state.topUpCents);
    if (!cents) return 'volume_wait';
    return place('topup_buy', 'BTC-USD', 'buy', { cents });
  }

  async function managePosition(pos) {
    if (state.phase === 'topup') return flatten(pos, 'fills');
    if (state.phase === 'closing') return flatten(pos, state.exitReason);
    if (tick.window === 'wait' || tick.window === 'close' || state.done) return flatten(pos, 'time');
    if (state.symbol !== pos.symbol || state.direction !== pos.direction || !state.entryEquity) {
      // Adopt an existing position even if no local entry record survived.
      Object.assign(state, {
        phase: 'holding', symbol: pos.symbol, direction: pos.direction, entryEquity: tick.equity,
        peakNet: 0, trailing: false, plan: null,
      });
    }
    let notional = pos.mark > 0 ? pos.qty * pos.mark : pos.value;
    if (!(notional > 0)) notional = pos.qty * closes(await klines(pos.symbol, '5m', 200), 1).at(-1);
    const net = tick.equity - state.entryEquity - 0.001 * notional;
    state.peakNet = Math.max(state.peakNet, net);
    state.trailing ||= net >= 300;
    Object.assign(tick, { net, peakNet: state.peakNet, trailing: state.trailing });
    if (net <= -1200) return flatten(pos, 'loss');
    if (state.trailing && net <= 200) return flatten(pos, 'floor');
    if (state.trailing && state.peakNet - net >= 120) return flatten(pos, 'drawdown');
    if (state.phase === 'entering' && tick.window !== 'hold') return enter();
    state.phase = 'holding';
    return 'hold';
  }

  async function evaluate() {
    if (tick.window === 'done') return 'race_over';
    if (tick.window === 'before' && !dryRun) return 'before';
    const { equity, pos } = await snapshot();
    tick.equity = equity;
    if (state.round !== tick.round) {
      if (state.round && pos) return flatten(pos, 'previous_split');
      Object.assign(state, newRound(tick.round));
    }
    if (pos) return managePosition(pos);

    // Flat at the venue after a reserved entry or exit means the round is over.
    // An explicitly rejected first slice has sentCents == 0 and can be split.
    if (['holding', 'closing', 'topup'].includes(state.phase) ||
        (state.phase === 'entering' && state.plan.sentCents > 0)) {
      stopRound(state.exitReason ?? 'flat');
      state.topUpCents = TOP_UP_CENTS;
    }
    if (!state.done && ['hold', 'close'].includes(tick.window)) stopRound('no_entry');
    if (state.done) return finish();
    if (['before', 'wait'].includes(tick.window)) return tick.window;
    if (state.phase === 'entering') return enter();

    const fallback = tick.window === 'fallback';
    const candidate = pickCandidate(await signals(), fallback);
    event('signal', { round: tick.round, fallback, candidate });
    if (!candidate) return 'no_signal';
    const { symbol, direction } = candidate;
    if (now() < state.cooldownUntil[direction]) return 'cooldown';
    const limit = await volumeLimit(symbol);
    if (!limit.cents) return 'volume_wait';
    const targetCents = Math.round(positionSize(equity) * 100);
    Object.assign(state, {
      phase: 'entering', entryEquity: equity, symbol, direction,
      plan: { targetCents, sentCents: 0, maxCents: targetCents },
    });
    return enter(limit);
  }

  event('start', { commit8, dryRun, pollSec, seq: state.seq });
  return async function runTick() {
    const start = now();
    const { round, phase } = roundAt(start);
    tick = { round, window: phase, equity: null, signals: [] };
    wakeAt = start + pollSec * 1000;
    try {
      tick.action = await evaluate();
    } catch (err) {
      report(err);
      tick.action = 'skip_error';
    }
    persist();
    const nextBoundary = BOUNDARIES.find(time => time > start) ?? END;
    const next = Math.min(END, retryAt > start ? retryAt : Math.min(wakeAt, nextBoundary));
    const waitMs = Math.max(0, next - now());
    const exit = dryRun || now() >= END;
    tick.phase = state.phase;
    event('tick', tick);
    return { ...tick, waitMs, exit };
  };
}

async function main() {
  const env = process.env;
  const runTick = createBot({
    apiKey: env.CT_API_KEY?.trim(), commit8: env.RACE_COMMIT8?.trim(),
    baseUrl: env.PREDICTED_API_URL?.trim() || undefined,
    stateFile: env.BOT_STATE?.trim() || undefined,
    dryRun: env.DRY_RUN === '1', pollSec: Number(env.POLL_SEC || 60),
  });
  for (;;) {
    const { waitMs, exit } = await runTick();
    if (exit) break;
    await sleep(waitMs);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(err => {
    console.error(JSON.stringify({ time: new Date().toISOString(), pid: process.pid, event: 'error', message: err.message }));
    process.exitCode = 1;
  });
}
