// Northstar Forex — Node 22+, live process only. See README.md for the race clock and state format.
import { mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

export const SYMBOLS = Object.freeze([
  'EUR-USD.KRAKEN', 'GBP-USD.KRAKEN', 'AUD-USD.KRAKEN', 'USD-CAD.KRAKEN', 'USD-CHF.KRAKEN',
]);
const EUR = SYMBOLS[0];
const FINAL_DAY = '2027-01-04';
const DEADLINE = '2027-01-04T22:00:00Z';
const FLAT_MINUTE = 16 * 60 + 40;
const SPLIT_MINUTE = 17 * 60;
const DEFAULT_API = 'https://api.predicted.gg';
const KRAKEN = 'https://api.kraken.com/0/public';
const MAX_PAIRS = 3;
const TOP_UP_USD = 500;
const positive = n => Number.isFinite(n) && n > 0;

// A split is named for the NY date on which it ends. Advance the calendar date,
// not the instant, so this works on both 23- and 25-hour days.
const nyFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York', hourCycle: 'h23',
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
});

export function nyTime(instant) {
  const parts = Object.fromEntries(nyFormatter.formatToParts(new Date(instant)).map(p => [p.type, p.value]));
  const { year, month, day, hour, minute } = parts;
  const date = `${year}-${month}-${day}`;
  const minutes = Number(hour) * 60 + Number(minute);
  const calendar = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  const weekday = calendar.getUTCDay();
  if (minutes >= SPLIT_MINUTE) calendar.setUTCDate(calendar.getUTCDate() + 1);
  return { date, minutes, weekday, splitDay: calendar.toISOString().slice(0, 10) };
}

export function isMarketOpen({ weekday, minutes, splitDay }) {
  if (minutes >= 16 * 60 + 55 && minutes < 17 * 60 + 15) return false;
  if (weekday === 6 || (weekday === 5 && minutes >= SPLIT_MINUTE) ||
      (weekday === 0 && minutes < SPLIT_MINUTE)) return false;
  return splitDay < '2027-01-01' || splitDay > '2027-01-03';
}

export function inEntryWindow(time) {
  return isMarketOpen(time) && time.minutes >= 3 * 60 && time.minutes <= 15 * 60 + 30;
}

export function shouldTopUp({ time, fills, flat, locked }) {
  return time.date === FINAL_DAY && time.minutes < FLAT_MINUTE && isMarketOpen(time) &&
    fills < 12 && flat && !locked;
}

// Momentum uses the same completed quarter-hour close at both horizons.
// hourly and quarters are chronological arrays of completed candles only.
export function computeSignal(mid, hourly, quarters) {
  if (!positive(mid) || hourly.length < 20 || quarters.length < 17) return null;
  const recent = quarters.slice(-17);
  if (!hourly.every(bar => positive(bar.close)) ||
      !recent.every(bar => positive(bar.close) && positive(bar.low) &&
        positive(bar.high) && bar.low <= bar.close && bar.close <= bar.high)) return null;

  let ema = hourly.slice(0, 20).reduce((sum, bar) => sum + bar.close, 0) / 20;
  for (let i = 20; i < hourly.length; i++) ema += (hourly[i].close - ema) * (2 / 21);
  const last = recent.at(-1).close;
  const fourHours = last - recent[0].close;
  const quarter = last - recent.at(-2).close;
  const window = recent.slice(1);
  const range = Math.max(...window.map(b => b.high)) - Math.min(...window.map(b => b.low));
  if (mid < ema && fourHours < 0 && quarter < 0) return -1;
  // Keep exact threshold ties out even when subtraction introduces roundoff.
  if (mid > ema && fourHours > 0 && quarter > 0 && range > mid * (0.0012 + Number.EPSILON)) return 1;
  return 0;
}

export function dailyRisk(previous, splitDay, equity) {
  if (!Number.isFinite(equity)) throw new Error('Invalid account equity');
  const prior = previous?.splitDay === splitDay ? previous : null;
  const startEquity = prior?.startEquity ?? equity;
  const dayPnl = equity - startEquity;
  const peakPnl = Math.max(prior?.peakPnl ?? 0, dayPnl);
  let lockReason = prior?.lockReason ?? null;
  if (!lockReason) {
    if (dayPnl >= 300) lockReason = 'take-profit';
    else if (dayPnl <= -180) lockReason = 'daily-stop';
    else if (peakPnl >= 150 && dayPnl <= Math.max(90, peakPnl - 60)) lockReason = 'trailing-stop';
  }
  return { splitDay, startEquity, dayPnl, peakPnl, lockReason };
}

export function unitValueUsd(symbol, mid) {
  return symbol.startsWith('USD-') ? 1 : mid;
}

// Compute the entire entry first. Reserve it when considering later pairs in
// the same snapshot. A pending second leg must also fit the current USD caps.
export function entrySize({ equity, gross, count, held = 0, pending = null }) {
  if (!positive(equity) || !Number.isFinite(gross) || gross < 0 || count > MAX_PAIRS) return 0;
  if (pending === null && (held > 0 || count >= MAX_PAIRS)) return 0;
  const room = Math.min(equity * 0.20 - held, equity * 0.55 - gross, pending ?? Infinity);
  return Math.max(0, Math.floor(room * 100) / 100);
}

function configuration(env) {
  const apiKey = env.CT_API_KEY?.trim();
  if (!apiKey) throw new Error('CT_API_KEY is required, including for dry runs');
  const dryRun = env.DRY_RUN === '1';
  const commit8 = (env.RACE_COMMIT8?.trim() || env.COMMIT8?.trim() || '').toLowerCase();
  if ((!dryRun || commit8) && !/^[0-9a-f]{8}$/.test(commit8)) {
    throw new Error('RACE_COMMIT8 or COMMIT8 must be exactly eight hex digits');
  }
  const base = env.PREDICTED_API_URL?.trim() || env.CT_API_URL?.trim() || DEFAULT_API;
  const api = new URL(base);
  if (api.username || api.password || api.search || api.hash ||
      (api.protocol !== 'https:' && !(api.protocol === 'http:' &&
        ['localhost', '127.0.0.1', '[::1]'].includes(api.hostname)))) {
    throw new Error('Use an HTTPS API base URL without credentials, query or fragment (HTTP allowed on loopback)');
  }
  const deadline = Date.parse(env.DEADLINE_ISO?.trim() || DEADLINE);
  if (!Number.isFinite(deadline)) throw new Error('Invalid DEADLINE_ISO');
  const pollSec = Number(env.POLL_INTERVAL_SEC?.trim() || 60);
  if (!Number.isFinite(pollSec) || pollSec > 2_147_483) throw new Error('Invalid POLL_INTERVAL_SEC');
  const file = resolve(env.BOT_STATE_PATH?.trim() || './bot-state.json');
  return {
    apiKey, base: base.replace(/\/+$/, ''), commit8: commit8 || 'dryrun', dryRun, once: env.ONCE === '1',
    file: dryRun ? file + '.dry-run' : file, pollMs: Math.max(10, pollSec) * 1000,
    stopAt: deadline - 10 * 60_000,
  };
}

// Fail closed on unreadable state. Reinitializing could lose a day lock or
// reuse a tag. The lock covers the entire read/modify/write lifetime.
function acquireLock(file) {
  mkdirSync(dirname(file), { recursive: true });
  const lock = file + '.lock';
  for (let attempt = 0; ; attempt++) {
    try {
      writeFileSync(lock, String(process.pid) + '\n', { flag: 'wx', mode: 0o600 });
      break;
    } catch (err) {
      if (err.code !== 'EEXIST' || attempt > 0) {
        if (err.code === 'EEXIST') throw new Error(`Bot state is locked: ${lock}`);
        throw err;
      }
      let holder = NaN;
      try { holder = Number(readFileSync(lock, 'utf8').trim()); } catch {}
      let alive = false;
      if (Number.isSafeInteger(holder) && holder > 0 && holder !== process.pid) {
        try { process.kill(holder, 0); alive = true; } catch (e) { alive = e.code === 'EPERM'; }
      }
      if (alive) throw new Error(`Bot state is locked by live pid ${holder}: ${lock}`);
      unlinkSync(lock); // stale lock from an unclean crash
    }
  }
  return () => unlinkSync(lock);
}

function loadState(file, now) {
  let state;
  try {
    state = JSON.parse(readFileSync(file, 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') {
      return { version: 1, seq: Math.floor(now / 1000), fills: 0, day: null, entries: {} };
    }
    throw err;
  }
  const { version, seq, fills, day, entries } = state;
  const validDay = day === null || (day && typeof day.splitDay === 'string' &&
    [day.startEquity, day.dayPnl, day.peakPnl].every(Number.isFinite) &&
    (day.lockReason === null || typeof day.lockReason === 'string'));
  if (version !== 1 || !Number.isSafeInteger(seq) || seq < 0 || !Number.isSafeInteger(fills) ||
      fills < 0 || !validDay || !entries || typeof entries !== 'object' || Array.isArray(entries) ||
      !Object.entries(entries).every(([symbol, e]) => SYMBOLS.includes(symbol) && e &&
        (e.mid === null || positive(e.mid)) && typeof e.splitDay === 'string' &&
        (e.pending === undefined || positive(e.pending)) && (!e.exit || typeof e.exit === 'string') &&
        (e.exitAttemptAt === undefined || Number.isFinite(e.exitAttemptAt)) &&
        (e.exitAttemptQty === undefined || typeof e.exitAttemptQty === 'string'))) {
    throw new Error('Invalid bot state; refusing to reset it');
  }
  return state;
}

function saveState(file, state) {
  const temp = `${file}.${process.pid}.tmp`;
  try { unlinkSync(temp); } catch {}
  writeFileSync(temp, JSON.stringify(state) + '\n', { flag: 'wx', mode: 0o600, flush: true });
  renameSync(temp, file);
}

function createClient(config, fetchImpl, wait) {
  async function request(url, headers, order) {
    let response, body;
    try {
      response = await fetchImpl(url, {
        method: order ? 'POST' : 'GET', redirect: 'error', signal: AbortSignal.timeout(6000),
        headers: { accept: 'application/json', ...headers },
        body: order ? JSON.stringify(order) : undefined,
      });
      body = await response.text();
    } catch (err) {
      throw Object.assign(new Error(`status=${response?.status ?? 'network'} body=unavailable ${err.message}`),
        { retryable: true });
    }
    const status = response.status;
    const failure = () => new Error(`status=${status} body=${body.slice(0, 400)}`);
    if (!response.ok) {
      throw Object.assign(failure(), { retryable: status === 408 || status === 429 || status >= 500 });
    }
    let doc;
    try {
      doc = JSON.parse(body);
    } catch {
      throw failure();
    }
    if (!doc || typeof doc !== 'object') throw failure();
    if (order) {
      const result = doc.order?.status ?? doc.status;
      if (doc.accepted === false || doc.success === false || doc.error ||
          /^(rejected|refused|denied|failed|error|cancelled|canceled|expired)$/i.test(result)) throw failure();
    }
    if (Array.isArray(doc.error) && doc.error.length) {
      throw Object.assign(failure(), { retryable: /rate limit|throttled|unavailable/i.test(doc.error.join()) });
    }
    return doc;
  }

  async function get(url, headers) {
    for (let attempt = 0; ; attempt++) {
      try {
        return await request(url, headers);
      } catch (err) {
        if (!err.retryable || attempt >= 2) throw err;
        await wait(500 * 2 ** attempt);
      }
    }
  }

  const auth = { authorization: `Bearer ${config.apiKey}` };
  return {
    predicted: path => get(config.base + path, auth),
    order: order => request(config.base + '/v1/orders', { ...auth, 'content-type': 'application/json' }, order),
    async kraken(endpoint, pair, query = {}) {
      const params = new URLSearchParams({ assetVersion: '1', pair, ...query });
      const doc = await get(`${KRAKEN}/${endpoint}?${params}`);
      if (!doc.result) throw new Error('Missing Kraken result');
      return doc.result;
    },
  };
}

const pairName = symbol => symbol.slice(0, 7).replace('-', '');
const pairData = (result, symbol) =>
  result[symbol.slice(0, 7).replace('-', '/')] ?? result[pairName(symbol)];

function createMarket(client, now, log) {
  const cache = new Map();
  let listing;

  async function prices() {
    const result = await client.kraken('Ticker', SYMBOLS.map(pairName).join(','));
    const mids = new Map();
    for (const symbol of SYMBOLS) {
      const ticker = pairData(result, symbol);
      const ask = Number(ticker?.a?.[0]);
      const bid = Number(ticker?.b?.[0]);
      if (positive(ask) && positive(bid) && ask >= bid) mids.set(symbol, (ask + bid) / 2);
      else log(`${symbol} missing or invalid bid/ask`);
    }
    return mids;
  }

  // Kraken's last OHLC row is still forming. Refresh each interval only when
  // it rolls over. Never trade a signal from a stale or discontinuous series.
  async function candles(symbol, interval) {
    const key = symbol + interval;
    const seconds = interval * 60;
    const bucket = Math.floor(now() / 1000 / seconds) * seconds;
    const cached = cache.get(key);
    if (cached?.bucket === bucket) return cached.bars;
    const result = await client.kraken('OHLC', pairName(symbol), { interval });
    const rows = pairData(result, symbol);
    const count = interval === 15 ? 17 : 20;
    if (!Array.isArray(rows) || rows.length < count + 1 || Number(rows.at(-1)?.[0]) !== bucket) {
      throw new Error(`Insufficient or stale ${interval}m candles`);
    }
    const completed = rows.slice(interval === 15 ? -18 : -61, -1);
    const bars = completed.map(([timestamp, , high, low, close], i) => {
      if (Number(timestamp) !== bucket - (completed.length - i) * seconds) {
        throw new Error(`Gap in ${interval}m candles`);
      }
      return { high: Number(high), low: Number(low), close: Number(close) };
    });
    cache.set(key, { bucket, bars });
    return bars;
  }

  async function signal(symbol, mid) {
    if (!positive(mid)) return null;
    try {
      const [hourly, quarters] = await Promise.all([candles(symbol, 60), candles(symbol, 15)]);
      const direction = computeSignal(mid, hourly, quarters);
      if (direction === null) log(`${symbol} invalid candles`);
      return direction;
    } catch (err) {
      log(`${symbol} history unavailable: ${err.message}`);
      return null;
    }
  }

  // The venue can change its FX listings daily. Only filter new buys, never
  // suppress an exit because an instrument disappeared from the listing.
  async function instruments(splitDay) {
    if (listing?.splitDay === splitDay) return listing.symbols;
    try {
      const { items } = await client.predicted('/v1/instruments?asset_class=fx');
      if (!Array.isArray(items)) throw new Error('Invalid instrument list');
      const symbols = new Set(items.map(item => item.symbol));
      listing = { splitDay, symbols };
      return symbols;
    } catch (err) {
      log(`FX listings unavailable, using configured pairs: ${err.message}`);
      return new Set(SYMBOLS);
    }
  }
  return { prices, signal, instruments };
}

function readPositions(doc) {
  if (!Array.isArray(doc?.items)) throw new Error('Invalid positions response');
  const positions = new Map();
  for (const p of doc.items) {
    let qty = Number(p.qty);
    if (p.qty == null || String(p.qty).trim() === '' || !Number.isFinite(qty) ||
        !p.symbol || positions.has(p.symbol)) throw new Error('Invalid or duplicate position');
    const side = String(p.side ?? '').toLowerCase();
    if (side === 'short' || side === 'sell') qty = -Math.abs(qty);
    else if (side && side !== 'long' && side !== 'buy') throw new Error('Ambiguous position side');
    if (qty !== 0) {
      positions.set(p.symbol, {
        qty, qtyText: String(p.qty).replace(/^-/, ''),
        entry: Number(p.avg_entry_price ?? p.avg_price ?? p.entry_price),
      });
    }
  }
  return positions;
}

function orderSender({ config, client, state, save, clock, log }) {
  const attempted = new Set();
  return async (symbol, fields, reason, entry, pending) => {
    const { time, stopped, flatten } = clock();
    if (attempted.has(symbol) || stopped || !isMarketOpen(time)) return;
    if (fields.notional && (flatten || state.day?.lockReason || state.day?.splitDay !== time.splitDay ||
        (reason === 'top-up' ? time.date !== FINAL_DAY : !inEntryWindow(time)))) return;
    attempted.add(symbol);

    const size = fields.notional ? '$' + fields.notional : fields.qty;
    const description = `${fields.side} ${size} ${symbol} reason=${reason}`;
    if (config.dryRun) {
      log(`DRY_RUN ${description}`);
      return;
    }

    const order = {
      client_order_id: `mf1.${config.commit8}.${state.seq++}`,
      symbol, asset_class: 'fx', type: 'market', time_in_force: 'gtc', ...fields,
    };
    // Reserve the ID and original mid before any network I/O. A lost response
    // must never trigger a second POST or authorize the second half of a buy.
    if (entry) state.entries[symbol] = entry;
    save();
    let result;
    try {
      result = await client.order(order);
    } catch (err) {
      log(`Order failed ${description} id=${order.client_order_id} ${err.message}`);
      return;
    }
    const filledQty = Number(result.order?.filled_qty ?? result.filled_qty);
    if (filledQty > 0 || (!Number.isFinite(filledQty) && !/^(accepted|open|pending|new)$/i.test(result.order?.status ?? result.status ?? ''))) state.fills++;
    else if (!Number.isFinite(filledQty)) state.fills++; // venue gave no fill detail; market order assumed filled
    if (pending) entry.pending = pending;
    save();
    log(`${description} id=${order.client_order_id} status=${result.order?.status ?? result.status ?? 'accepted'}`);
  };
}

async function cycle(bot, report) {
  const { state, market, client, save, log, clock } = bot;
  const send = orderSender(bot);
  const read = async (name, get) => {
    try {
      return await get();
    } catch (err) {
      log(`${name} unavailable: ${err.message}`);
      return null;
    }
  };

  // An unavailable quote or position list must not discard the day's first
  // equity observation. Conversely, scheduled exits need no quote or equity.
  const [account, positions, prices] = await Promise.all([
    read('Account', async () => {
      const { equity } = await client.predicted('/v1/account');
      if (equity == null || String(equity).trim() === '' || !Number.isFinite(Number(equity))) {
        throw new Error('Invalid equity');
      }
      return { equity: Number(equity), splitDay: clock().time.splitDay };
    }),
    read('Positions', async () => readPositions(await client.predicted('/v1/positions'))),
    read('Ticker', market.prices),
  ]);
  if (account) {
    state.day = dailyRisk(state.day, account.splitDay, account.equity);
    report.equity = account.equity;
    report.dayPnl = state.day.dayPnl;
    save();
  }
  if (!positions) return;
  report.positions = positions.size;
  const held = SYMBOLS.filter(symbol => positions.has(symbol));
  const mids = prices ?? new Map();
  for (const symbol of SYMBOLS) {
    if (!positions.has(symbol)) delete state.entries[symbol];
  }
  for (const symbol of held) {
    const pos = positions.get(symbol);
    const entry = state.entries[symbol] ??= { mid: null, splitDay: clock().time.splitDay };
    entry.mid ??= positive(pos.entry) ? pos.entry : mids.get(symbol) ?? null;
    if (pos.qty < 0) entry.exit = 'cover-short';
    if (entry.mid && mids.get(symbol) <= entry.mid * (1 - 0.0035)) entry.exit = 'price-stop';
  }

  // Keep a close instruction until positions confirm flat, including after
  // partial fills, rejections, a restart, or an intervening market closure.
  async function closeIfNeeded(symbol) {
    const { time, flatten } = clock();
    const entry = state.entries[symbol];
    if (state.day?.lockReason) entry.exit = state.day.lockReason;
    if (flatten || entry.splitDay !== time.splitDay) entry.exit ??= 'force-flat';
    if (!entry.exit) return;
    delete entry.pending;
    const pos = positions.get(symbol);
    const nowMs = Date.now();
    if (entry.exitAttemptAt && nowMs - entry.exitAttemptAt < 150_000 && entry.exitAttemptQty === pos.qtyText) return;
    entry.exitAttemptAt = nowMs;
    entry.exitAttemptQty = pos.qtyText;
    save();
    await send(symbol, { side: pos.qty > 0 ? 'sell' : 'buy', qty: pos.qtyText }, entry.exit);
  }

  for (const symbol of held) await closeIfNeeded(symbol);
  const { time, stopped, flatten } = clock();
  if (stopped || !isMarketOpen(time) || flatten || state.day?.lockReason) return;

  const canBuy = positive(account?.equity) && account.splitDay === time.splitDay && held.length === positions.size;
  const topUp = canBuy && shouldTopUp({
    time, fills: state.fills, flat: positions.size === 0, locked: Boolean(state.day.lockReason),
  });
  if (topUp) {
    const mid = mids.get(EUR);
    if (!mid || entrySize({ equity: account.equity, count: 0, gross: 0 }) < TOP_UP_USD) return;
    const listed = await market.instruments(time.splitDay);
    if (listed.has(EUR)) {
      await send(EUR, { side: 'buy', notional: TOP_UP_USD.toFixed(2) }, 'top-up',
        { mid, splitDay: time.splitDay, exit: 'top-up' });
    }
    return;
  }

  const directions = new Map();
  const active = held.filter(symbol => !state.entries[symbol].exit);
  await Promise.all(active.map(async symbol => {
    directions.set(symbol, await market.signal(symbol, mids.get(symbol)));
  }));
  for (const symbol of active) {
    if (directions.get(symbol) === -1) state.entries[symbol].exit = 'signal-flip';
    await closeIfNeeded(symbol);
  }
  if (!canBuy || !inEntryWindow(clock().time)) {
    for (const symbol of held) delete state.entries[symbol].pending;
    return;
  }

  // Use the observed snapshot even after a successful sell. Do not spend
  // proceeds or reuse a slot until /positions confirms that it is free.
  let gross = 0;
  for (const symbol of held) {
    const value = unitValueUsd(symbol, mids.get(symbol));
    if (!positive(value)) return;
    gross += Math.abs(positions.get(symbol).qty) * value;
  }
  const equity = account.equity;
  let count = held.length;
  const pending = active.filter(symbol => state.entries[symbol].pending);
  if (!pending.length && count >= MAX_PAIRS) return;
  const listed = await market.instruments(time.splitDay);
  for (const symbol of pending) {
    const entry = state.entries[symbol];
    const remaining = entry.pending;
    delete entry.pending;
    if (entry.exit || directions.get(symbol) !== 1 || !listed.has(symbol)) continue;
    const value = positions.get(symbol).qty * unitValueUsd(symbol, mids.get(symbol));
    const amount = entrySize({ equity, gross, count, held: value, pending: remaining });
    if (!amount) continue;
    gross += amount;
    await send(symbol, { side: 'buy', notional: amount.toFixed(2) }, 'entry-2');
  }

  for (const symbol of SYMBOLS) {
    if (positions.has(symbol) || !listed.has(symbol)) continue;
    const target = entrySize({ equity, gross, count });
    if (target < 0.02) break;
    const mid = mids.get(symbol);
    if (await market.signal(symbol, mid) !== 1) continue;
    const first = Math.floor(target * 100 / 2) / 100;
    const second = Number((target - first).toFixed(2));
    gross += target;
    count++;
    await send(symbol, { side: 'buy', notional: first.toFixed(2) }, 'entry-1',
      { mid, splitDay: time.splitDay }, second);
  }
}

export async function runBot(env = process.env, {
  fetchImpl = globalThis.fetch, now = Date.now, wait = sleep, output = console.log, signal,
} = {}) {
  const config = configuration(env);
  const log = message => output(`[${new Date(now()).toISOString()}] ${message}`
    .replaceAll(config.apiKey, '[redacted]').replace(/[\r\n]+/g, ' '));
  // The final cutoff is earlier than 16:40. Schedule a liquidation poll
  // while orders can still be sent, including with a non-default cadence.
  const flattenAt = config.stopAt - Math.max(60_000, config.pollMs);
  const clock = () => {
    const ms = now();
    const time = nyTime(ms);
    return {
      time, stopped: signal?.aborted || ms >= config.stopAt,
      flatten: ms >= flattenAt || time.minutes >= FLAT_MINUTE,
    };
  };

  const release = acquireLock(config.file);
  try {
    const state = loadState(config.file, now());
    const save = () => saveState(config.file, state);
    const client = createClient(config, fetchImpl, wait);
    const market = createMarket(client, now, log);
    const bot = { config, state, save, client, market, clock, log };
    log(`Northstar Forex mode=${config.dryRun ? 'dry-run' : 'live'} poll=${config.pollMs / 1000}s stop=${new Date(config.stopAt).toISOString()}`);
    do {
      const report = {};
      try {
        await cycle(bot, report);
        save();
      } catch (err) {
        log(`cycle error: ${err.message}`);
      } finally {
        log(`heartbeat equity=${report.equity ?? 'n/a'} dayPnl=${report.dayPnl?.toFixed(2) ?? 'n/a'}` +
          ` positions=${report.positions ?? 'n/a'} fills=${state.fills} lock=${state.day?.lockReason ?? 'none'}`);
      }
      if (config.once || clock().stopped) break;
      const ms = now();
      const nextBoundary = ms < flattenAt ? flattenAt : config.stopAt;
      try {
        await wait(Math.min(config.pollMs, nextBoundary - ms), undefined, { signal });
      } catch (err) {
        if (err.name !== 'AbortError') throw err;
      }
    } while (!clock().stopped);
  } finally {
    release();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const shutdown = new AbortController();
  for (const name of ['SIGINT', 'SIGTERM']) process.once(name, () => shutdown.abort());
  runBot(process.env, { signal: shutdown.signal }).catch(err => {
    console.error(err.message);
    process.exitCode = 1;
  });
}
