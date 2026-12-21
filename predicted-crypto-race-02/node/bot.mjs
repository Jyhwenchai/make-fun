// predicted-crypto-race-02 · Node 22, standard library only.
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const SPLIT2_START = Date.parse('2026-12-22T00:00:00Z');
const FALLBACK_ENTRY = Date.parse('2026-12-22T18:00:00Z');
const FLATTEN_AT = Date.parse('2026-12-22T20:50:00Z');
const RACE_END = Date.parse('2026-12-22T21:15:00Z');
const BINANCE = 'https://data-api.binance.vision/api/v3/klines';
const SYMBOLS = ['ETH-USD', 'BTC-USD'];
const PARTS = 5;
const CHILD_INTERVAL = 5_000;
const FEE = 0.001;
const PROFIT_FLOOR = 50;
const DISASTER_STOP = -500;
const FILL_TARGET = 12;
const TOP_UP = 200;

export function ema(closes, period = 20) {
  if (!Number.isInteger(period) || period < 1 || closes.length < period) {
    throw new RangeError('Insufficient EMA history or invalid period');
  }
  let value = closes.slice(0, period).reduce((sum, n) => sum + n, 0) / period;
  const alpha = 2 / (period + 1);
  for (const price of closes.slice(period)) value += alpha * (price - value);
  return value;
}

export function momentumPct(closes, bars) {
  const base = closes.at(-1 - bars);
  if (!Number.isInteger(bars) || bars < 1 || !(base > 0)) {
    throw new RangeError('Invalid momentum lookback or base price');
  }
  return (closes.at(-1) - base) / base * 100;
}

export function decideDirection(btc, eth, fallback = false) {
  if (fallback) return btc.mom4h > 0 ? 'long' : btc.mom4h < 0 ? 'short' : null;
  if ([btc, eth].every(s => s.price > s.ema20 && s.mom30 > 0)) return 'long';
  if ([btc, eth].every(s => s.price < s.ema20 && s.mom30 < 0)) return 'short';
  return null;
}

export function positionSizes(equity) {
  if (!Number.isFinite(equity) || equity <= 0) throw new RangeError('Invalid entry equity');
  const total = equity * 0.18;
  return { 'ETH-USD': total * 0.60, 'BTC-USD': total * 0.40 };
}

export function orderTag(commit8, seq) {
  if (typeof commit8 !== 'string' || !/^[0-9a-f]{8}$/i.test(commit8)) {
    throw new Error('RACE_COMMIT8 must be exactly 8 hex characters');
  }
  if (!Number.isSafeInteger(seq) || seq < 1) throw new RangeError('Invalid order sequence');
  return `mf1.${commit8.toLowerCase()}.${seq}`;
}

const INITIAL = {
  entryEquity: null, direction: null, peakNet: 0, trailingActive: false,
  done: false, seq: 0, fillsAtEntry: null,
  nextChild: null, nextChildAt: 0, rejected: [], closing: null,
  seenPosition: false, topUpTarget: null, fillsComplete: false,
};

function loadState(file) {
  let saved;
  try {
    saved = JSON.parse(readFileSync(file, 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return { ...INITIAL };
    throw new Error(`Cannot read state at ${file}`, { cause: err });
  }
  const s = { ...INITIAL, ...saved };
  if (!Number.isSafeInteger(saved?.seq) || s.seq < 0 ||
      (s.entryEquity !== null && (!(s.entryEquity > 0) || !['long', 'short'].includes(s.direction))) ||
      (s.nextChild !== null && (!Number.isInteger(s.nextChild) || s.nextChild < 0 ||
        s.nextChild >= SYMBOLS.length * PARTS || s.entryEquity === null))) {
    throw new Error(`Invalid state at ${file}`);
  }
  return s;
}

class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

function items(data, key) {
  const rows = Array.isArray(data) ? data : data?.items ?? data?.data?.items ?? data?.[key];
  if (!Array.isArray(rows)) throw new ApiError(`Invalid /v1/${key} response`);
  return rows;
}

function number(value) {
  if (typeof value === 'number' || (typeof value === 'string' && value.trim())) {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

// Cancel floating-point noise from subtracting two large equity balances.
function usd(value) {
  return Number(value.toFixed(8));
}

function parsePositions(data) {
  return items(data, 'positions').map(p => {
    const qty = number(p?.qty);
    if (qty === null || !p.symbol) throw new ApiError('Invalid position');
    return {
      symbol: p.symbol,
      qty: String(p.qty).trim().replace(/^[+-]/, ''),
      closeSide: qty < 0 || p.side === 'short' ? 'buy' : 'sell',
      value: number(p.mark_price) > 0 ? Math.abs(qty * p.mark_price)
        : number(p.market_value) ?? number(p.notional),
    };
  }).filter(p => Number(p.qty) > 0);
}

function exposure(positions, account) {
  if (positions.every(p => p.value !== null)) {
    return positions.reduce((sum, p) => sum + Math.abs(p.value), 0);
  }
  const long = number(account?.long_market_value);
  const short = number(account?.short_market_value);
  if (long !== null && short !== null) return Math.abs(long) + Math.abs(short);
  return null;
}

function signal(fiveMin, hourly) {
  function closes(rows, min) {
    if (!Array.isArray(rows) || rows.length < min) throw new ApiError('Short Binance history');
    return rows.map(row => {
      const price = number(row?.[4]);
      if (!(price > 0)) throw new ApiError('Invalid Binance close');
      return price;
    });
  }
  const prices = closes(fiveMin, 49);
  return {
    price: prices.at(-1), ema20: hourly === undefined ? null : ema(closes(hourly, 20)),
    mom30: momentumPct(prices, 6), mom4h: momentumPct(prices, 48),
  };
}

function retryDelay(header, now, fallback) {
  const seconds = number(header);
  if (seconds !== null && seconds >= 0) return seconds * 1000;
  const date = Date.parse(header);
  return Number.isFinite(date) ? Math.max(0, date - now) : fallback;
}

export class RaceBot {
  constructor(env, { fetch = globalThis.fetch, now = Date.now } = {}) {
    this.key = env.CT_API_KEY?.trim();
    if (!this.key) throw new Error('CT_API_KEY is required');
    this.commit8 = env.RACE_COMMIT8?.trim();
    orderTag(this.commit8, 1);
    this.baseUrl = (env.PREDICTED_API_URL?.trim() || 'https://api.predicted.gg').replace(/\/+$/, '');
    this.file = env.BOT_STATE?.trim() || './bot-state.json';
    this.dry = env.DRY_RUN === '1';
    this.poll = Number(env.POLL_SEC ?? 60) * 1000;
    if (!Number.isFinite(this.poll) || this.poll <= 0) throw new Error('POLL_SEC must be positive');
    this.now = now;
    this.fetch = fetch;
    this.retryAt = 0;
    this.state = loadState(this.file);
  }

  save(patch) {
    const next = { ...this.state, ...patch };
    if (!this.dry) {
      const tmp = `${this.file}.${process.pid}.tmp`;
      writeFileSync(tmp, JSON.stringify(next) + '\n', { mode: 0o600 });
      renameSync(tmp, this.file);
    }
    this.state = next;
  }

  async request(path, order) {
    const venue = path.startsWith('/v1/');
    const headers = { accept: 'application/json' };
    if (venue) headers.authorization = `Bearer ${this.key}`;
    if (order) headers['content-type'] = 'application/json';
    try {
      const res = await this.fetch(venue ? this.baseUrl + path : path, {
        method: order ? 'POST' : 'GET', headers, redirect: 'error',
        body: order && JSON.stringify(order), signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) {
        if (res.status === 429) {
          const now = this.now();
          const delay = retryDelay(res.headers.get('retry-after'), now, this.poll);
          this.retryAt = Math.max(this.retryAt, now + delay);
        }
        await res.body?.cancel();
        throw new ApiError(`HTTP ${res.status} ${path}`, res.status);
      }
      return await res.json();
    } catch (err) {
      if (err instanceof ApiError) throw err;
      throw new ApiError(`${path} ${err.name}`);
    }
  }

  async markets(fallback) {
    if (fallback) {
      const rows = await this.request(`${BINANCE}?symbol=BTCUSDT&interval=5m&limit=100`);
      return { btc: signal(rows), eth: null };
    }
    const queries = ['BTCUSDT', 'ETHUSDT'].flatMap(symbol =>
      ['5m&limit=100', '1h&limit=60'].map(interval =>
        this.request(`${BINANCE}?symbol=${symbol}&interval=${interval}`)));
    const results = await Promise.allSettled(queries);
    const failed = results.find(r => r.status === 'rejected');
    if (failed) throw failed.reason;
    const [b5, b1, e5, e1] = results.map(r => r.value);
    return { btc: signal(b5, b1), eth: signal(e5, e1) };
  }

  async fillCount(log) {
    try {
      const data = await this.request('/v1/fills');
      return items(data, 'fills').length;
    } catch (err) {
      if (!this.dry || !(err instanceof ApiError) || err.status === 429) throw err;
      log.errors.push(err.message);
      return 0;
    }
  }

  async order(log, params, patch = {}) {
    const now = this.now();
    if (now >= RACE_END || (params.notional && now >= FLATTEN_AT)) {
      throw new ApiError('Order window closed');
    }
    const seq = this.state.seq + 1;
    const body = {
      client_order_id: orderTag(this.commit8, seq), asset_class: 'crypto',
      type: 'market', time_in_force: 'gtc', ...params,
    };
    // Reserve the tag before I/O, including orders with an uncertain outcome.
    this.save({ ...patch, seq });
    log.orders.push(body);
    if (this.dry) return;
    const result = await this.request('/v1/orders', body);
    const status = result?.order?.status ?? result?.status;
    if (['rejected', 'canceled', 'cancelled', 'expired', 'failed'].includes(status) || result?.error) {
      throw new ApiError('Order rejected', 422);
    }
    if (!result?.order && !status) throw new ApiError('Unrecognized order response');
  }

  async enter(log) {
    const s = this.state;
    const index = s.nextChild ?? 0;
    let { direction, entryEquity, fillsAtEntry } = s;
    if (index === 0) {
      if (!(log.equity > 0)) throw new ApiError('Non-positive entry equity');
      log.signal = await this.markets(this.now() >= FALLBACK_ENTRY);
      const fallback = this.now() >= FALLBACK_ENTRY;
      direction = decideDirection(log.signal.btc, log.signal.eth, fallback);
      Object.assign(log.signal, { fallback, direction });
      if (!direction) return 'wait_signal';
      if (s.rejected.includes(direction)) return 'wait_rejected_' + direction;
      fillsAtEntry = await this.fillCount(log);
      entryEquity = log.equity;
    }
    if (this.now() < s.nextChildAt) return 'wait_child';
    log.phase = 'entering';
    const symbol = SYMBOLS[index % SYMBOLS.length];
    const side = direction === 'long' ? 'buy' : 'sell';
    const notional = (positionSizes(entryEquity)[symbol] / PARTS).toFixed(2);
    const entry = { entryEquity, direction, fillsAtEntry };
    try {
      // Only schedule another child after a positive acknowledgement.
      await this.order(log, { symbol, side, notional }, { ...entry, nextChild: null });
    } catch (err) {
      if (!(err instanceof ApiError)) throw err;
      if (err.status === 429) {
        this.save({ ...s, seq: this.state.seq });
      } else if ([400, 403, 409, 422].includes(err.status)) {
        if (index === 0) {
          this.save({ ...s, seq: this.state.seq, rejected: [...s.rejected, direction] });
          log.phase = 'waiting';
        }
        log.errors.push(err.message);
        return 'rejected_' + direction;
      }
      throw err;
    }
    const more = index + 1 < PARTS * SYMBOLS.length;
    this.save({ nextChild: more ? index + 1 : null, nextChildAt: this.now() + CHILD_INTERVAL });
    if (index === 0) log.net = 0;
    return 'enter_' + direction;
  }

  async close(log, positions, reason) {
    // Keep closing on later polls even if prices move back across the threshold.
    if (!this.state.done && !this.state.closing) this.save({ closing: reason, nextChild: null });
    for (const p of positions) {
      try {
        await this.order(log, { symbol: p.symbol, side: p.closeSide, qty: p.qty });
      } catch (err) {
        if (!(err instanceof ApiError)) throw err;
        log.errors.push(err.message);
        if (err.status === 429) break;
      }
    }
    return reason;
  }

  async finish(log) {
    if (!this.state.done) this.save({ done: true, closing: null, nextChild: null });
    log.phase = 'done';
    if (this.now() >= FLATTEN_AT) log.exit = true;
    const s = this.state;
    if (s.fillsComplete || s.entryEquity === null) return 'done';
    log.fills = await this.fillCount(log);
    // A buy can bring the count to 12 before the position is visible. Wait for
    // the matching sale as well, even if the count already meets the target.
    if (s.topUpTarget !== null && log.fills < s.topUpTarget && this.now() < FLATTEN_AT) {
      return 'wait_fills';
    }
    if (log.fills >= FILL_TARGET || this.now() >= FLATTEN_AT) {
      this.save({ fillsComplete: true, topUpTarget: null });
      return 'done';
    }
    if (log.net === null) return 'wait_equity';
    if (log.net < PROFIT_FLOOR + 2 * TOP_UP * FEE) {
      this.save({ fillsComplete: true, topUpTarget: null });
      return 'protect_floor';
    }
    try {
      await this.order(log, { symbol: 'BTC-USD', side: 'buy', notional: TOP_UP.toFixed(2) },
        { topUpTarget: log.fills + 2 });
    } catch (err) {
      if (err.status === 429) this.save({ topUpTarget: s.topUpTarget });
      throw err;
    }
    return 'top_up_buy';
  }

  async step(log) {
    if (this.now() >= RACE_END) {
      log.exit = true;
      return 'race_end';
    }
    if (this.now() < SPLIT2_START) {
      if (this.dry) log.equity = 100000;
      return 'wait_split2';
    }
    if (this.now() < this.retryAt) return 'rate_limited';
    this.retryAt = 0;
    const [balance, book] = await Promise.allSettled([
      this.request('/v1/account'), this.request('/v1/positions').then(parsePositions),
    ]);
    for (const result of [balance, book]) {
      if (result.status === 'rejected') log.errors.push(result.reason.message);
    }
    const account = balance.value;
    const positions = book.value ?? (this.dry ? [] : null);
    log.equity = number(account?.equity);
    if (log.equity === null) {
      if (balance.status === 'fulfilled') log.errors.push('Invalid equity');
      if (this.dry) log.equity = 100000;
    }
    const s = this.state;
    if (log.equity !== null && s.entryEquity !== null) log.net = usd(log.equity - s.entryEquity);
    if (this.now() >= RACE_END) {
      log.exit = true;
      return 'race_end';
    }
    if (this.retryAt) return 'rate_limited';
    if (!positions) return 'wait_positions';

    // Closing only requires actual quantities. An account outage must not block it.
    if (this.now() >= FLATTEN_AT || s.closing) {
      if (!positions.length) return this.finish(log);
      const reason = this.now() >= FLATTEN_AT ? 'flatten' : s.closing;
      return this.close(log, positions, reason);
    }
    if (s.done) {
      if (!positions.length) return this.finish(log);
      const btc = positions.find(p => p.symbol === 'BTC-USD' && p.closeSide === 'sell');
      if (s.topUpTarget !== null && btc) return this.close(log, [btc], 'top_up_sell');
      return 'done';
    }
    if (log.equity === null) return 'wait_equity';
    if (s.entryEquity === null) {
      if (positions.length) return 'unexpected_position';
      return this.enter(log);
    }
    if (positions.length) {
      const value = exposure(positions, account);
      if (value === null && log.net > DISASTER_STOP) throw new ApiError('Missing position value');
      log.closeFee = value === null ? null : value * FEE;
      log.netAfterFees = usd(log.net - (log.closeFee ?? 0));
      const peakNet = Math.max(s.peakNet, log.netAfterFees);
      const trailingActive = s.trailingActive || log.netAfterFees >= 75;
      if (!s.seenPosition || peakNet !== s.peakNet || trailingActive !== s.trailingActive) {
        this.save({ seenPosition: true, peakNet, trailingActive });
      }
      if (log.netAfterFees <= DISASTER_STOP) return this.close(log, positions, 'disaster_stop');
      if (trailingActive && log.netAfterFees < Math.max(PROFIT_FLOOR, usd(peakNet - 30))) {
        return this.close(log, positions, 'trailing_stop');
      }
    } else if (s.seenPosition) {
      return this.finish(log);
    }
    if (s.nextChild !== null) return this.enter(log);
    return positions.length ? 'hold' : 'wait_position';
  }

  async tick() {
    const start = this.now();
    const s = this.state;
    const log = {
      time: new Date(start).toISOString(), dryRun: this.dry,
      phase: s.done ? 'done' : s.nextChild !== null ? 'entering' : s.entryEquity !== null ? 'holding' : 'waiting',
      equity: null, net: null, signal: null, action: null, orders: [], errors: [],
    };
    try {
      log.action = await this.step(log);
    } catch (err) {
      if (!(err instanceof ApiError)) throw err;
      log.errors.push(err.message);
      log.action = err.status === 429 ? 'rate_limited' : 'api_error';
    }
    const now = this.now();
    const boundary = [SPLIT2_START, FALLBACK_ENTRY, FLATTEN_AT, RACE_END].find(t => t > start);
    let wake = Math.min(now + this.poll, boundary ?? RACE_END);
    if (this.state.nextChild !== null && (log.action.startsWith('enter_') || log.action === 'wait_child')) {
      wake = Math.min(boundary, this.state.nextChildAt);
    }
    if (this.retryAt) wake = Math.min(this.retryAt, RACE_END);
    return { log, delay: Math.max(0, wake - now), exit: log.exit || now >= RACE_END };
  }
}

async function main() {
  const bot = new RaceBot(process.env);
  for (;;) {
    const { log, delay, exit } = await bot.tick();
    console.log(JSON.stringify(log));
    if (exit) return;
    await sleep(delay);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(err => {
    console.error(err.message);
    process.exitCode = 1;
  });
}
