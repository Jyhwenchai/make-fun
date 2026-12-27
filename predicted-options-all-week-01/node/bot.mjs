// Northstar Options. Node 22+, no dependencies. Run on the entrant's machine only.
import {
  closeSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync, unlinkSync, writeFileSync,
} from 'node:fs';
import { dirname, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const COINS = ['BTC', 'ETH'];
const SESSION_DAYS = ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-04'];
const FINAL_DAY = SESSION_DAYS.at(-1);
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const DEADLINE = '2027-01-04T21:30:00Z';
const FORCE_CLOSE = Date.parse('2027-01-04T15:30:00-05:00');
const US_CLOSE = Date.parse('2027-01-04T16:00:00-05:00');
const EXIT_BUFFER = 120_000;
const STOOQ = 'https://stooq.com/q/l/?s=spy.us&f=sd2t2ohlcv&h&e=csv';
const OCC = /^[A-Z]{1,6}\d{6}[CP]\d{8}$/;
const DERIBIT = /^(BTC|ETH)_USDC-(\d{1,2}[A-Z]{3}\d{2})-(\d+(?:[d.]\d+)?)-([PC])$/;
const NY = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

export function nySession(time) {
  const p = Object.fromEntries(NY.formatToParts(time).map(({ type, value }) => [type, value]));
  const day = `${p.year}-${p.month}-${p.day}`;
  const minute = Number(p.hour) * 60 + Number(p.minute);
  const sessionDay = SESSION_DAYS.includes(day);
  return { day, minute, sessionDay, regular: sessionDay && minute >= 570 && minute < 960 };
}

export function occSymbol(root, expiration, kind, strike) {
  const mills = Math.round(strike * 1000);
  if (!/^[A-Z]{1,6}$/.test(root) || !/^20\d\d-\d\d-\d\d$/.test(expiration) ||
      !/^[CP]$/.test(kind) || !Number.isSafeInteger(mills) || mills <= 0 || mills > 99_999_999) {
    throw new Error('Invalid OCC contract');
  }
  return root + expiration.slice(2).replaceAll('-', '') + kind + String(mills).padStart(8, '0');
}

export function stooqClose(csv) {
  const [header, row] = csv.trim().split(/\r?\n/);
  const column = header?.toLowerCase().split(',').indexOf('close');
  const price = Number(row?.split(',')[column]);
  if (!positive(price)) throw new Error('Stooq SPY close unavailable');
  return price;
}

function positive(x) {
  return Number.isFinite(x) && x > 0;
}

function decimals(symbol) {
  if (symbol === 'BTC' || symbol.startsWith('BTC_USDC-')) return 2;
  if (symbol === 'ETH' || symbol.startsWith('ETH_USDC-')) return 1;
  if (OCC.test(symbol)) return 0;
  throw new Error(`Unsupported option: ${symbol}`);
}

export function floorQty(symbol, qty) {
  const n = decimals(symbol);
  if (!Number.isFinite(qty) || qty < 0) throw new Error('Invalid order quantity');
  return (Math.floor(qty * 10 ** n + 1e-9) / 10 ** n).toFixed(n);
}

export function legSize(coin, half = false) {
  const full = coin === 'BTC' ? 0.2 : 2;
  return Number(floorQty(coin, full / (half ? 2 : 1)));
}

export function spreadOk(ticker) {
  const bid = Number(ticker?.best_bid_price);
  const ask = Number(ticker?.best_ask_price);
  return positive(bid) && positive(ask) && ask >= bid && 2 * (ask - bid) / (ask + bid) <= 0.15 + 1e-12;
}

// Standard normal CDF, Abramowitz & Stegun 26.2.17.
function normalCdf(x) {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const tail = Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI) * t *
    (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x < 0 ? tail : 1 - tail;
}

// Deribit mark_iv is annualized in percent. Use zero carry for the fallback.
export function absDelta(ticker, spot, strike, kind, years) {
  const raw = ticker?.greeks?.delta;
  if (raw != null && raw !== '' && Math.abs(raw) <= 1) return Math.abs(raw);
  const sigma = Number(ticker?.mark_iv) / 100;
  if (![sigma, spot, strike, years].every(positive)) return NaN;
  const d1 = (Math.log(spot / strike) + sigma ** 2 * years / 2) / (sigma * Math.sqrt(years));
  return normalCdf(kind === 'P' ? -d1 : d1);
}

function contract(item) {
  const symbol = item.instrument_name;
  const match = DERIBIT.exec(symbol);
  if (!match || item.is_active === false) return null;
  const [, coin, , price, kind] = match;
  const strike = Number(price.replace('d', '.'));
  const expiry = Number(item.expiration_timestamp);
  return positive(strike) && positive(expiry) ? { coin, symbol, kind, strike, expiry } : null;
}

// Search the requested band first, then nearest available maturities.
function expiries(contracts, now) {
  const rank = (expiry) => {
    const dte = (expiry - now) / DAY;
    return Math.max(11 - dte, dte - 18, 0);
  };
  return [...new Set(contracts.map(c => c.expiry))]
    .filter(t => (t - now) / DAY >= 7) // never fall back to near-expiry gamma
    .sort((a, b) => rank(a) - rank(b) || a - b);
}

// A chain contains one underlying, possibly several expiries, with ticker fields merged in.
// Optimize pairs, so selecting the nearest short cannot strand an incompatible wing.
export function selectLegs(chain, spot, now) {
  if (!positive(spot)) return null;
  const candidates = [];
  for (const item of chain) {
    const c = contract(item);
    if (!c || !spreadOk(item) || (c.kind === 'P' ? c.strike >= spot : c.strike <= spot)) continue;
    const delta = absDelta(item, spot, c.strike, c.kind, (c.expiry - now) / (365 * DAY));
    if (Number.isFinite(delta)) candidates.push({ ...c, delta, ticker: item });
  }
  for (const expiry of expiries(candidates, now)) {
    const legs = [];
    for (const kind of ['P', 'C']) {
      const side = candidates.filter(c => c.expiry === expiry && c.kind === kind);
      let best = Infinity;
      let pair;
      for (const short of side.filter(c => c.delta >= 0.12 && c.delta <= 0.18)) {
        for (const wing of side.filter(c => c.delta >= 0.04 && c.delta <= 0.07)) {
          if (wing.coin !== short.coin || (kind === 'P' ? wing.strike >= short.strike : wing.strike <= short.strike)) continue;
          const distance = Math.abs(short.delta - 0.15) + Math.abs(wing.delta - 0.055);
          if (distance < best) {
            best = distance;
            pair = [{ ...wing, side: 'buy' }, { ...short, side: 'sell' }];
          }
        }
      }
      if (pair) legs.push(...pair);
    }
    if (legs.length === 4 && legs.every(l => l.coin === legs[0].coin)) return legs;
  }
  return null;
}

export function closeReason({ dayPnl, force, shorts = [], spots = {}, netPremium, unrealized }) {
  if (dayPnl < -250) return 'daily-loss';
  if (force) return 'final-session';
  for (const { coin, kind, strike } of shorts) {
    const spot = spots[coin];
    if (positive(spot) && (kind === 'P' ? spot <= 0.92 * strike : spot >= 1.08 * strike)) return 'strike-touch';
  }
  if (netPremium > 0 && Number.isFinite(unrealized)) {
    if (unrealized < -1.2 * netPremium) return 'stop-loss';
    if (unrealized >= 0.4 * netPremium) return 'take-profit';
  }
  return null;
}

export function configFromEnv(env) {
  const dryRun = env.DRY_RUN === '1';
  const key = env.CT_API_KEY?.trim();
  const commit = (env.RACE_COMMIT8?.trim() || env.COMMIT8?.trim() || (dryRun ? '00000000' : '')).toLowerCase();
  if (!dryRun && !key) throw new Error('Missing CT_API_KEY');
  if (!/^[a-f0-9]{8}$/.test(commit)) throw new Error('RACE_COMMIT8 or COMMIT8 must be eight hex digits');
  const deadline = Date.parse(env.DEADLINE_UTC?.trim() || DEADLINE);
  const poll = Math.max(30, Number(env.POLL_INTERVAL_SEC?.trim() || 120));
  if (!Number.isFinite(deadline) || !Number.isFinite(poll)) throw new Error('Invalid deadline or poll interval');
  const file = resolve(env.BOT_STATE_PATH?.trim() || './bot-state.json');
  return {
    key, commit, dryRun, once: env.ONCE === '1', deadline, poll,
    file: dryRun ? file + '.dry-run' : file,
    api: (env.PREDICTED_API_URL?.trim() || env.CT_API_URL?.trim() || 'https://api.predicted.gg').replace(/\/+$/, ''),
    deribit: (env.DERIBIT_API_URL?.trim() || 'https://www.deribit.com/api/v2/public').replace(/\/+$/, ''),
  };
}

export function initialState(now, dryRun = false) {
  return {
    version: 1, dryRun, seq: Math.floor(now / 1000), fills: 0,
    day: null, firstEquity: null, locked: false, round: null,
    usLegDone: false, us: null, usAttempts: 0, exitUS: false,
    positions: {}, pending: {}, paperCash: 0,
  };
}

// Write the next sequence number and the order intent durably BEFORE any POST.
export function saveState(file, state) {
  const temp = `${file}.${process.pid}.tmp`;
  writeFileSync(temp, JSON.stringify(state) + '\n', { mode: 0o600, flush: true });
  renameSync(temp, file);
  const dir = openSync(dirname(file), 'r');
  try { fsyncSync(dir); } finally { closeSync(dir); }
}

export function loadState(config, now) {
  let state;
  try {
    state = JSON.parse(readFileSync(config.file, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return initialState(now, config.dryRun);
  }
  if (state?.version !== 1 || state.dryRun !== config.dryRun || !Number.isSafeInteger(state.seq) ||
      !Number.isSafeInteger(state.fills) || !state.positions || !state.pending) {
    throw new Error('Invalid or incompatible bot state. Check the state file before continuing.');
  }
  return state;
}

export function acquireLock(file) {
  mkdirSync(dirname(file), { recursive: true });
  const lock = file + '.lock';
  let fd;
  try {
    fd = openSync(lock, 'wx', 0o600);
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    const pid = Number(readFileSync(lock, 'utf8'));
    if (!Number.isSafeInteger(pid) || pid < 1) throw new Error(`Invalid lock: ${lock}`);
    try {
      process.kill(pid, 0);
      throw new Error(`Already running (PID ${pid})`);
    } catch (check) {
      if (check.code !== 'ESRCH') throw check;
    }
    unlinkSync(lock);
    fd = openSync(lock, 'wx', 0o600);
  }
  try { writeFileSync(fd, String(process.pid)); } finally { closeSync(fd); }
  return () => unlinkSync(lock);
}

function excerpt(text, key) {
  return (key ? text.replaceAll(key, '[redacted]') : text).replace(/\s+/g, ' ').slice(0, 400);
}

function signedQty(order) {
  return order.side === 'buy' ? order.qty : -order.qty;
}

function rounded(qty) {
  return Number(qty.toFixed(8));
}

function positionMap(doc) {
  const items = Array.isArray(doc) ? doc : doc?.items;
  if (!Array.isArray(items)) throw new Error('Invalid /v1/positions response');
  const positions = {};
  for (const { symbol, qty, side } of items) {
    if (qty == null || !Number.isFinite(Number(qty))) throw new Error('Invalid position quantity');
    if (!Number(qty)) continue;
    if (!DERIBIT.test(symbol) && !OCC.test(symbol)) throw new Error(`Unexpected position: ${symbol}`);
    positions[symbol] = side === 'short' ? -Math.abs(Number(qty)) : Number(qty);
  }
  return positions;
}

async function mapLimited(values, limit, fn) {
  const result = [];
  let index = 0;
  async function worker() {
    while (index < values.length) {
      const i = index++;
      result[i] = await fn(values[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, values.length) }, worker));
  return result;
}

export class Northstar {
  constructor(config, state, {
    now = Date.now, request = fetch, wait = sleep, log = console.log,
    save = () => saveState(config.file, state),
  } = {}) {
    this.config = config;
    this.state = state;
    this.now = now;
    this.request = request;
    this.wait = wait;
    this.save = save;
    this.log = (event, fields = {}) => log(JSON.stringify({ time: new Date(now()).toISOString(), event, ...fields }));
    this.cutoff = Math.min(FORCE_CLOSE, config.deadline) - EXIT_BUFFER;
    this.lastUSBuy = Math.min(US_CLOSE, config.deadline) - HOUR - EXIT_BUFFER;
  }

  async get(url, { privateApi = false, csv = false } = {}) {
    const headers = { accept: csv ? 'text/csv' : 'application/json' };
    if (privateApi) headers.authorization = 'Bearer ' + this.config.key;
    for (let attempt = 0; ; attempt++) {
      try {
        const res = await this.request(url, { headers, signal: AbortSignal.timeout(10_000), redirect: 'error' });
        const text = await res.text();
        if (!res.ok) throw new Error(`GET ${new URL(url).pathname} HTTP ${res.status} ${excerpt(text, this.config.key)}`);
        if (csv) return text;
        const doc = JSON.parse(text);
        if (doc?.error) throw new Error(`GET failed: ${excerpt(text, this.config.key)}`);
        return doc;
      } catch (error) {
        if (attempt >= 2) throw error;
        await this.wait(400 * 2 ** attempt);
      }
    }
  }

  async deribit(method, params) {
    const doc = await this.get(`${this.config.deribit}/${method}?${new URLSearchParams(params)}`);
    if (doc?.result == null) throw new Error(`Missing Deribit ${method} result`);
    return doc.result;
  }

  async spot(coin) {
    const data = await this.deribit('get_index_price', { index_name: coin.toLowerCase() + '_usdc' });
    const price = Number(data.index_price);
    if (!positive(price)) throw new Error(`Missing ${coin} index price`);
    return price;
  }

  async ticker(symbol) {
    const t = await this.deribit('ticker', { instrument_name: symbol });
    if (t.instrument_name && t.instrument_name !== symbol) throw new Error('Ticker symbol mismatch');
    return t;
  }

  async instruments(coin) {
    const list = (currency) => this.deribit('get_instruments', { currency, kind: 'option', expired: 'false' });
    const filter = (items) => items.map(contract).filter(c => c?.coin === coin && c.expiry > this.now());
    let contracts = filter(await list(coin));
    // Some catalogues group linear options by settlement currency. Never trade inverse names.
    if (!contracts.length) {
      this.usdcList ??= list('USDC');
      contracts = filter(await this.usdcList);
    }
    return contracts;
  }

  async selectCoin(coin) {
    const [contracts, spot] = await Promise.all([this.instruments(coin), this.spot(coin)]);
    for (const expiry of expiries(contracts, this.now())) {
      const otm = contracts.filter(c => c.expiry === expiry && (c.kind === 'P' ? c.strike < spot : c.strike > spot));
      if (['P', 'C'].some(k => otm.filter(c => c.kind === k).length < 2)) continue;
      const chain = await mapLimited(otm, 4, async c => {
        if (!this.canEnter()) return null;
        try {
          return { ...await this.ticker(c.symbol), instrument_name: c.symbol, expiration_timestamp: expiry };
        } catch (error) {
          this.log('quote-unavailable', { symbol: c.symbol, error: error.message });
          return null;
        }
      });
      const legs = selectLegs(chain.filter(Boolean), spot, this.now());
      if (legs) return legs;
      if (!this.canEnter()) break;
    }
    return null;
  }

  async getPositions() {
    return positionMap(await this.get(this.config.api + '/v1/positions', { privateApi: true }));
  }

  // Confirm fills either directly from the market-order response or by the change
  // in signed position. An acceptance alone (especially filled_qty=0) is not a wing.
  recordFill(p) {
    const s = this.state;
    const after = rounded(p.before + signedQty(p));
    if (after) s.positions[p.symbol] = after;
    else delete s.positions[p.symbol];
    delete s.pending[p.symbol];
    s.fills++;
    if (p.intent === 'open') s.round.netPremium = rounded(s.round.netPremium - signedQty(p) * p.price);
    if (p.intent === 'usBuy') {
      s.usLegDone = true;
      s.us = { symbol: p.symbol, qty: after, openedAt: this.now() };
    }
    if (p.intent === 'usSell' && !after) s.us = null;
    if (s.dryRun && DERIBIT.test(p.symbol)) s.paperCash -= signedQty(p) * p.price;
    this.save();
    this.log('fill', { ...p, dryRun: s.dryRun });
  }

  reconcile(positions) {
    const s = this.state;
    s.positions = positions;
    for (const p of Object.values(s.pending)) {
      const actual = positions[p.symbol] ?? 0;
      if (actual === rounded(p.before + signedQty(p))) { this.recordFill(p); continue; }
      // A pending order older than 10 minutes that never fully landed must not
      // wedge flattening forever: book whatever actually arrived (partial fill)
      // or drop it if nothing did, then let normal management take over.
      if (this.now() - (p.at ?? 0) > 600_000) {
        const delta = rounded(actual - p.before);
        if (delta !== 0 && Math.sign(delta) === Math.sign(signedQty(p))) {
          this.log('pending-partial-booked', { id: p.id, symbol: p.symbol, delta });
          this.recordFill({ ...p, qty: Math.abs(delta) });
        } else {
          this.log('pending-expired', { id: p.id, symbol: p.symbol });
          delete s.pending[p.symbol];
          this.save();
        }
        continue;
      }
      this.log('awaiting-confirmation', { id: p.id, symbol: p.symbol });
    }
    if (s.us && !positions[s.us.symbol]) s.us = null;
    const spy = Object.keys(positions).find(symbol => /^SPY270115C\d{8}$/.test(symbol));
    if (spy && !s.us && !s.pending[spy]) {
      s.usLegDone = true;
      s.us = { symbol: spy, qty: positions[spy], openedAt: this.now() };
    }
    this.save();
  }

  async confirm(p) {
    for (const delay of [250, 500, 1000]) {
      await this.wait(delay);
      let positions;
      try { positions = await this.getPositions(); } catch { continue; }
      if ((positions[p.symbol] ?? 0) === rounded(p.before + signedQty(p))) {
        this.recordFill(p);
        return 'filled';
      }
    }
    this.log('awaiting-confirmation', { id: p.id, symbol: p.symbol });
    return 'pending';
  }

  canEnter() {
    const { day, sessionDay } = nySession(this.now());
    return sessionDay && day === this.state.day && !this.state.locked && this.now() < this.cutoff;
  }

  async submit(symbol, side, quantity, intent) {
    const s = this.state;
    if (s.pending[symbol]) return 'pending';
    const qty = floorQty(symbol, quantity);
    if (!positive(Number(qty)) || Number(qty) !== rounded(quantity)) throw new Error(`Invalid size for ${symbol}`);
    let price;
    if (DERIBIT.test(symbol)) {
      // Recheck each child, even if we just used this ticker to select the contract.
      // Closing orders are exempt from the spread gate: a wide spread or a dead
      // ticker must never trap a short leg.
      const closing = intent === 'close' || intent === 'usSell';
      let t;
      try {
        t = await this.ticker(symbol);
      } catch (error) {
        this.log('quote-unavailable', { symbol, error: error.message });
        if (!closing) return 'blocked';
      }
      if (t && !closing && !spreadOk(t)) {
        this.log('spread-blocked', { symbol, bid: t.best_bid_price, ask: t.best_ask_price });
        return 'blocked';
      }
      if (t) price = Number(side === 'buy' ? t.best_ask_price : t.best_bid_price);
    } else if (!OCC.test(symbol) || !nySession(this.now()).regular) return 'blocked';

    if (this.now() >= this.config.deadline) return 'blocked';
    if ((intent === 'open' || intent === 'topup') && !this.canEnter()) return 'blocked';
    if (intent === 'usBuy') {
      if (this.now() >= this.lastUSBuy || s.locked || s.usAttempts >= 3) return 'blocked';
      s.usAttempts++;
    }
    const id = `mf1.${this.config.commit}.${s.seq++}`;
    const p = { id, symbol, side, qty: Number(qty), before: s.positions[symbol] ?? 0, price, intent, at: this.now() };
    s.pending[symbol] = p;
    this.save();
    if (s.dryRun) {
      this.recordFill(p);
      return 'filled';
    }

    const body = { client_order_id: id, symbol, asset_class: 'option', side, type: 'market', qty, time_in_force: 'day' };
    let res, text, order;
    try {
      res = await this.request(this.config.api + '/v1/orders', {
        method: 'POST', body: JSON.stringify(body), signal: AbortSignal.timeout(15_000), redirect: 'error',
        headers: { authorization: 'Bearer ' + this.config.key, 'content-type': 'application/json', accept: 'application/json' },
      });
      text = await res.text();
      if (res.ok) order = JSON.parse(text)?.order;
    } catch (error) {
      this.log('order-uncertain', { id, symbol, status: res?.status, error: error.message, body: excerpt(text ?? '', this.config.key) });
      return this.confirm(p);
    }

    const status = String(order?.status ?? '').toLowerCase();
    const terminal = ['rejected', 'cancelled', 'canceled', 'expired', 'failed'].includes(status);
    const filled = Number(order?.filled_qty);
    if (!res.ok || terminal) {
      const detail = excerpt(text, this.config.key);
      this.log('order-rejected', { id, symbol, status: res.status, body: detail });
      // A timeout, duplicate ID or server failure can follow execution. Never replay it.
      if (res.status >= 500 || [408, 409].includes(res.status)) return this.confirm(p);
      if (!positive(filled)) {
        delete s.pending[symbol];
        this.save();
        return /margin|buying.power|insufficient.(funds|collateral|balance)/i.test(text) ? 'margin' : 'rejected';
      }
    }
    const execution = Number(order?.filled_avg_price ?? order?.avg_fill_price ?? order?.fill_price ?? order?.avg_price);
    if (positive(execution)) p.price = execution;
    if (filled === p.qty || (status === 'filled' && order.filled_qty == null)) {
      this.recordFill(p);
      return 'filled';
    }
    if (terminal && positive(filled) && filled < p.qty) {
      this.recordFill({ ...p, qty: filled });
      return 'partial';
    }
    this.save();
    return this.confirm(p);
  }

  symbols(pattern = DERIBIT) {
    return Object.keys(this.state.positions).filter(s => pattern.test(s));
  }

  pending(pattern = DERIBIT) {
    return Object.keys(this.state.pending).some(s => pattern.test(s));
  }

  async marketValue() {
    const values = await mapLimited(this.symbols(), 4, async symbol => {
      try {
        const mark = Number((await this.ticker(symbol)).mark_price);
        if (!Number.isFinite(mark) || mark < 0) throw new Error('No mark');
        return this.state.positions[symbol] * mark;
      } catch (error) {
        this.log('missing-mark', { symbol, error: error.message });
        return NaN; // Never treat a missing mark as a zero-dollar option.
      }
    });
    return values.reduce((sum, v) => sum + v, 0);
  }

  async measureRisk(round) {
    const spots = {};
    await Promise.all(COINS.map(async coin => {
      try { spots[coin] = await this.spot(coin); }
      catch (error) { this.log('missing-index', { coin, error: error.message }); }
    }));
    const value = this.paperValue ?? await this.marketValue();
    const unrealized = rounded(round.netPremium + value);
    if (!Number.isFinite(unrealized)) {
      this.missingMarkCycles = (this.missingMarkCycles ?? 0) + 1;
      if (this.missingMarkCycles >= 3) return 'missing-mark';
    } else this.missingMarkCycles = 0;
    const shorts = round.legs.filter(l => l.side === 'sell');
    this.log('valuation', { spots, netPremium: round.netPremium, unrealized });
    return closeReason({ shorts, spots, netPremium: round.netPremium, unrealized });
  }

  updateDay(equity) {
    const s = this.state;
    const { day } = nySession(this.now());
    if (day !== s.day) {
      const wasSession = SESSION_DAYS.includes(s.day);
      s.day = day;
      // Over the New Year weekend the Dec 31 round stays open; keep its equity
      // baseline so weekend losses still count against the daily-loss lock.
      if (SESSION_DAYS.includes(day) && (wasSession || s.firstEquity == null || !s.round || s.round.status === 'closed')) {
        s.firstEquity = null;
        s.locked = false;
      }
      if (SESSION_DAYS.includes(day)) s.usAttempts = 0;
    }
    this.equity = equity;
    if (Number.isFinite(equity)) {
      s.firstEquity ??= equity;
      this.dayPnl = rounded(equity - s.firstEquity);
      if (closeReason({ dayPnl: this.dayPnl }) === 'daily-loss') {
        s.locked = true;
        s.exitUS = true;
      }
    }
    this.save();
  }

  async closePosition(symbol) {
    const qty = this.state.positions[symbol];
    return this.submit(symbol, qty < 0 ? 'buy' : 'sell', Math.abs(qty), OCC.test(symbol) ? 'usSell' : 'close');
  }

  async flattenDeribit() {
    const isShort = symbol => this.state.positions[symbol] < 0;
    for (const symbol of this.symbols().filter(isShort)) await this.closePosition(symbol);
    // Even an uncertain sell could have opened a short. Keep every wing until all
    // shorts have been confirmed closed, including on retry and after a restart.
    if (this.symbols().some(isShort) || this.pending()) return false;
    for (const symbol of this.symbols()) await this.closePosition(symbol);
    return !this.symbols().length && !this.pending();
  }

  async manageUS() {
    const s = this.state;
    if (!nySession(this.now()).regular) return;
    if (s.exitUS || s.locked) {
      for (const symbol of this.symbols(OCC)) await this.closePosition(symbol);
      s.exitUS = this.symbols(OCC).length > 0 || this.pending(OCC);
      this.save();
      return;
    }
    if (this.pending(OCC)) return;
    if (s.us) {
      const { minute: minutes } = nySession(this.now());
      if (this.now() - s.us.openedAt >= HOUR || minutes >= 15 * 60) {
        await this.closePosition(s.us.symbol);
      }
      return;
    }
    if (s.usLegDone || s.usAttempts >= 3 || this.now() >= this.lastUSBuy || nySession(this.now()).minute >= 898 || !Number.isFinite(this.equity)) return;
    const spot = stooqClose(await this.get(STOOQ, { csv: true }));
    while (s.usAttempts < 3) {
      const strike = Math.round(spot * [0.90, 0.95, 1][s.usAttempts]);
      const result = await this.submit(occSymbol('SPY', '2027-01-15', 'C', strike), 'buy', 1, 'usBuy');
      if (result !== 'rejected' && result !== 'margin') break;
    }
  }

  async planRound() {
    const legs = [];
    for (const coin of COINS) {
      const selection = await this.selectCoin(coin);
      if (!selection) {
        this.log('no-condor', { coin });
        return null;
      }
      const credit = selection.reduce((sum, { side, ticker }) =>
        sum + (side === 'sell' ? Number(ticker.best_bid_price) : -Number(ticker.best_ask_price)), 0);
      if (!(credit > 0)) return null;
      for (const { symbol, side, coin, kind, strike, expiry } of selection) {
        legs.push({ symbol, side, coin, kind, strike, expiry });
      }
    }
    legs.sort((a, b) => Number(a.side === 'sell') - Number(b.side === 'sell'));
    return { day: this.state.day, status: 'opening', half: false, legs, netPremium: 0 };
  }

  closeRound(reason, retryHalf = false) {
    const round = this.state.round;
    Object.assign(round, { status: 'closing', reason, retryHalf });
    this.save();
    this.log('closing', { reason, retryHalf });
  }

  validHoldings(round) {
    const { positions } = this.state;
    if (this.symbols().some(symbol => !round.legs.some(l => l.symbol === symbol))) return false;
    const sold = round.legs.some(l => l.side === 'sell' && positions[l.symbol]);
    return round.legs.every(l => {
      const actual = positions[l.symbol] ?? 0;
      const target = legSize(l.coin, round.half) * (l.side === 'buy' ? 1 : -1);
      if (round.status === 'open' || (sold && l.side === 'buy')) return actual === target;
      return [0, target / 2, target].includes(actual);
    });
  }

  async openLegs(round) {
    const { positions } = this.state;
    for (const leg of round.legs) {
      const { symbol, coin, side } = leg;
      const target = legSize(coin, round.half);
      // Completed children are reconstructed from confirmed holdings on restart.
      while (Math.abs(positions[symbol] ?? 0) < target) {
        if (side === 'sell' && !round.legs.filter(l => l.side === 'buy').every(
          l => positions[l.symbol] === legSize(l.coin, round.half))) {
          return this.closeRound('missing-wing');
        }
        const result = await this.submit(symbol, side, target / 2, 'open');
        if (result === 'pending') return;
        if (result !== 'filled') {
          const retry = side === 'sell' && result === 'margin' && !round.half;
          return this.closeRound(`open-${result}`, retry);
        }
      }
    }
    if (round.netPremium <= 0) return this.closeRound('no-credit');
    round.status = 'open';
    this.save();
    this.log('opened', { half: round.half, netPremium: round.netPremium });
  }

  async manageDeribit() {
    const s = this.state;
    let round = s.round;
    if (!round || round.status === 'closed') {
      // A top-up sell may have failed, or the process may have stopped between
      // the two orders. Flatten any remaining exposure before another entry.
      if (this.symbols().length || this.pending()) {
        await this.flattenDeribit();
        return;
      }
      if (!this.canEnter() || !Number.isFinite(this.equity) || round?.closedDay === s.day || round?.day === s.day) return;
      round = await this.planRound();
      if (!round || !this.canEnter()) return;
      s.round = round;
      this.save();
    }

    if (s.locked || this.now() >= this.cutoff) this.closeRound(s.locked ? 'daily-loss' : 'final-session');
    if (round.status === 'opening' && round.day !== s.day) this.closeRound('interrupted-entry');
    if (round.status !== 'closing') {
      if (this.pending()) return;
      if (!this.validHoldings(round)) this.closeRound('position-mismatch');
    }
    if (round.status === 'open') {
      const reason = await this.measureRisk(round);
      if (reason) this.closeRound(reason);
      else if (this.now() >= this.cutoff) this.closeRound('final-session');
    }

    // The only second entry here is the single, fully unwound half-size retry.
    for (;;) {
      if (round.status === 'opening' && Number.isFinite(this.equity)) await this.openLegs(round);
      if (round.status !== 'closing' || !await this.flattenDeribit()) return;
      if (round.retryHalf && !round.half && round.day === s.day && this.canEnter()) {
        Object.assign(round, { status: 'opening', half: true, netPremium: 0, retryHalf: false, reason: null });
        this.save();
        continue;
      }
      round.status = 'closed';
      round.closedDay = nySession(this.now()).day;
      this.save();
      this.log('closed', { day: round.closedDay, reason: round.reason });
      return;
    }
  }

  async topUp() {
    const s = this.state;
    const eligible = () => s.day === FINAL_DAY && nySession(this.now()).regular && this.canEnter() &&
      Number.isFinite(this.equity) && s.fills < 14 && !Object.keys(s.positions).length &&
      !Object.keys(s.pending).length && (!s.round || s.round.status === 'closed');
    if (!eligible()) return;
    const [contracts, spot] = await Promise.all([this.instruments('BTC'), this.spot('BTC')]);
    for (const expiry of expiries(contracts, this.now())) {
      const slice = contracts.filter(c => c.expiry === expiry);
      const distance = Math.min(...slice.map(c => Math.abs(c.strike - spot)));
      for (const { symbol } of slice.filter(c => Math.abs(c.strike - spot) === distance)) {
        while (eligible()) {
          const buy = await this.submit(symbol, 'buy', 0.01, 'topup');
          if (buy === 'blocked' || buy === 'rejected' || buy === 'margin') break;
          if (buy !== 'filled' || await this.closePosition(symbol) !== 'filled') return;
        }
        if (!eligible()) return;
      }
    }
  }

  async cycle() {
    const s = this.state;
    this.usdcList = null;
    this.equity = this.dayPnl = this.paperValue = null;
    try {
      if (this.now() >= this.config.deadline) return;
      if (s.dryRun) {
        this.paperValue = await this.marketValue();
        this.updateDay(s.paperCash + this.paperValue);
      } else {
        // Missing equity prevents new risk, but must not block stop or time exits.
        let equity = NaN;
        try {
          const account = await this.get(this.config.api + '/v1/account', { privateApi: true });
          if (account?.equity == null || account.equity === '' || !Number.isFinite(Number(account.equity))) {
            throw new Error('Account equity unavailable');
          }
          equity = Number(account.equity);
        } catch (error) {
          this.log('account-error', { error: error.message });
        }
        this.updateDay(equity);
        this.reconcile(await this.getPositions());
      }
      // Keep venue data failures independent: Stooq cannot disable Deribit stops.
      for (const action of [this.manageDeribit, this.manageUS, this.topUp]) {
        try { await action.call(this); }
        catch (error) { this.log('cycle-error', { action: action.name, error: error.message }); }
      }
    } catch (error) {
      this.log('cycle-error', { error: error.message });
    } finally {
      this.log('heartbeat', {
        dryRun: s.dryRun, day: s.day, equity: this.equity, dayPnl: this.dayPnl, locked: s.locked,
        positions: s.positions, fills: s.fills, pending: Object.keys(s.pending), usLegDone: s.usLegDone,
        round: s.round?.status ?? 'idle', netPremium: s.round?.netPremium, reason: s.round?.reason,
      });
    }
  }
}

async function main() {
  const config = configFromEnv(process.env);
  const release = acquireLock(config.file);
  const stop = new AbortController();
  const shutdown = () => stop.abort();
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  try {
    const state = loadState(config, Date.now());
    const bot = new Northstar(config, state);
    do {
      await bot.cycle();
      const now = Date.now();
      if (config.once || stop.signal.aborted || now >= config.deadline) break;
      const wake = [now + config.poll * 1000, bot.cutoff, config.deadline, state.us?.openedAt + HOUR]
        .filter(t => t > now);
      await sleep(Math.min(...wake) - now, null, { signal: stop.signal }).catch(error => {
        if (error.name !== 'AbortError') throw error;
      });
    } while (!stop.signal.aborted);
  } finally {
    process.off('SIGINT', shutdown);
    process.off('SIGTERM', shutdown);
    release();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
