// predicted-stocks-week-01, Node 22+. Only the local runner talks to the paper venue.
import { randomUUID } from 'node:crypto';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const SYMBOLS = ['SPY', 'AAPL', 'NVDA'];
const DAYS = ['2026-12-23', '2026-12-24', '2026-12-28', '2026-12-29', '2026-12-30'];
const DEADLINE = Date.parse('2026-12-30T22:13:00Z');
// America/New_York is on EST (UTC-5) throughout these five December sessions only.
const EST_OFFSET = 5 * 60 * 60 * 1000;

export function sessionAt(time) {
  const ms = new Date(time).getTime();
  const et = new Date(ms - EST_OFFSET);
  const date = et.toISOString().slice(0, 10);
  const minute = et.getUTCHours() * 60 + et.getUTCMinutes();
  const close = (date === '2026-12-24' ? 13 : 16) * 60;
  const inSession = DAYS.includes(date) && minute >= 9 * 60 + 30 && minute < close;
  const flattenAt = Date.parse(date) + EST_OFFSET + (close - 15) * 60_000;
  return {
    date, inSession, flattenAt,
    entryOpen: inSession && minute >= 10 * 60 && minute < close - 90,
    entryEnded: inSession && minute >= close - 90,
    flatten: inSession && minute >= close - 15,
    lastDay: date === DAYS.at(-1),
    expired: ms >= DEADLINE,
  };
}

export function orderTag(commit8, seq) {
  if (typeof commit8 !== 'string' || !/^[0-9a-f]{8}$/i.test(commit8)) {
    throw new Error('RACE_COMMIT8 must be exactly 8 hex characters');
  }
  if (!Number.isSafeInteger(seq) || seq < 1) throw new Error('Invalid order sequence');
  return `mf1.${commit8.toLowerCase()}.${seq}`;
}

// The percent thresholds are in percentage points. A 12-bar lookback needs 13 valid bars.
export function signalFor(symbol, chart, date) {
  const result = chart?.chart?.result?.[0] ?? chart;
  const previous = result?.meta?.chartPreviousClose;
  const quote = result?.indicators?.quote?.[0];
  const timestamps = result?.timestamp;
  if (!Number.isFinite(previous) || previous <= 0 || !Array.isArray(timestamps) || !quote) return null;

  const prices = [];
  let value = 0;
  let volume = 0;
  for (const [i, ts] of timestamps.entries()) {
    const close = quote.close?.[i];
    const size = quote.volume?.[i];
    if (!Number.isFinite(ts) || !Number.isFinite(close) || close <= 0 ||
        !Number.isFinite(size) || size < 0) continue;
    if (date && new Date(ts * 1000 - EST_OFFSET).toISOString().slice(0, 10) !== date) continue;
    prices.push(close);
    value += close * size;
    volume += size;
  }
  if (prices.length < 13 || !volume) return null;
  const price = prices.at(-1);
  const past = prices.at(-13);
  return {
    symbol, price,
    dayRetPct: (price - previous) * 100 / previous,
    mom60Pct: (price - past) * 100 / past,
    vwap: value / volume,
  };
}

export function pickCandidates(signals) {
  return signals
    .filter(s => s && s.dayRetPct >= 0.25 && s.mom60Pct >= 0.15 && s.price > s.vwap * 1.0005)
    .map(s => ({ ...s, score: s.dayRetPct + s.mom60Pct }))
    .sort((a, b) => b.score - a.score);
}

export function weightsFor(candidates) {
  const [first, second] = candidates;
  if (!first) return [];
  if (second && second.score >= first.score * 0.6) {
    return [{ symbol: first.symbol, weight: 0.18 }, { symbol: second.symbol, weight: 0.12 }];
  }
  return [{ symbol: first.symbol, weight: first.symbol === 'NVDA' ? 0.18 : 0.25 }];
}

// A latched full exit must survive a rebound while the venue is still liquidating.
export function exitDecision(day, equity, positions = [], flatten = false) {
  const net = equity == null || day.dayStartEquity == null ? null : equity - day.dayStartEquity;
  const peakNet = Math.max(day.peakNet ?? 0, net ?? 0);
  const trailing = Boolean(day.trailing || peakNet >= 120);
  let reason = day.stop ?? null;
  if (flatten) reason = 'session_exit';
  else if (net !== null && net <= -250) reason = 'hard_stop';
  else if (net !== null && net >= 260) reason = 'profit_target';
  else if (net !== null && trailing && (net <= 80 || peakNet - net >= 50)) reason = 'trailing_stop';
  const sell = positions
    .filter(p => reason || (p.price > 0 && p.entryPrice > 0 && p.price <= p.entryPrice * 0.988))
    .map(p => p.symbol);
  return { net, peakNet, trailing, reason, sell };
}

function loadState(path) {
  try {
    const state = JSON.parse(readFileSync(path, 'utf8'));
    if (!Number.isSafeInteger(state.seq) || state.seq < 0 ||
        !state.days || typeof state.days !== 'object' || Array.isArray(state.days)) {
      throw new Error('Invalid BOT_STATE, refusing to reset order sequence');
    }
    return state;
  } catch (err) {
    if (err.code === 'ENOENT') return { seq: 0, days: {} };
    throw err;
  }
}

function newDay(equity) {
  return {
    dayStartEquity: equity, phase: 'waiting', entries: [], peakNet: 0,
    trailing: false, fillsTopUpDone: false, closing: {}, pendingSells: {},
  };
}

function itemsOf(doc, key) {
  const items = Array.isArray(doc) ? doc : doc?.items ?? doc?.[key] ?? doc?.data?.items ?? doc?.data;
  if (!Array.isArray(items)) throw new Error(`Invalid ${key} response`);
  return items;
}

function parsePositions(doc) {
  const positions = [];
  for (const p of itemsOf(doc, 'positions')) {
    if (!SYMBOLS.includes(p.symbol)) continue;
    if (p.side === 'short' || p.qty == null || !Number.isFinite(Number(p.qty)) || Number(p.qty) < 0) {
      throw new Error(`Unexpected long position quantity for ${p.symbol}`);
    }
    if (Number(p.qty) > 0) {
      positions.push({
        symbol: p.symbol, qty: String(p.qty),
        price: Number(p.mark_price) || null,
        entryPrice: Number(p.avg_entry_price ?? p.average_entry_price ?? p.avg_price) || null,
      });
    }
  }
  return positions;
}

// Work in integer cents or fractional shares. The last slice includes the exact remainder.
function amountUnits(amount, decimals) {
  const [whole, fraction = ''] = amount.split('.');
  if (!/^\d+(\.\d+)?$/.test(amount)) throw new Error('Invalid order size');
  const scale = Math.max(decimals, fraction.length);
  const units = BigInt(whole + fraction.padEnd(scale, '0'));
  const format = n => {
    const digits = n.toString().padStart(scale + 1, '0');
    return `${digits.slice(0, -scale)}.${digits.slice(-scale)}`;
  };
  return { units, format };
}

function retryDelay(header, now) {
  if (!header) return 1000;
  const ms = Number.isFinite(Number(header)) ? Number(header) * 1000 : Date.parse(header) - now;
  return Number.isFinite(ms) ? Math.max(0, ms) : 1000;
}

async function request(fetchFn, url, init) {
  const response = await fetchFn(url, { signal: AbortSignal.timeout(8000), ...init });
  const text = await response.text();
  const doc = response.ok ? JSON.parse(text) : null;
  if (!response.ok || doc?.order?.status === 'rejected' || doc?.status === 'rejected') {
    const err = new Error(`HTTP ${response.status} ${new URL(url).pathname}: ${text}`);
    err.status = response.status;
    err.body = text;
    err.retryAfter = response.headers.get('retry-after');
    err.rejected = response.ok || (response.status >= 400 && response.status < 500);
    throw err;
  }
  return doc;
}

// Inject time and transport so the whole order path can be exercised without a live account.
export function createBot(env, { now = Date.now, sleep = delay, fetchFn = fetch, log = console.log } = {}) {
  const apiKey = env.CT_API_KEY?.trim();
  if (!apiKey) throw new Error('CT_API_KEY is required');
  const commit8 = env.RACE_COMMIT8?.trim();
  const path = env.BOT_STATE?.trim() || './bot-state.json';
  const state = loadState(path);
  orderTag(commit8, state.seq + 1); // Validate before doing any I/O with the venue.
  const base = (env.PREDICTED_API_URL?.trim() || 'https://api.predicted.gg').replace(/\/+$/, '');
  const dryRun = env.DRY_RUN === '1';
  const pollMs = Number(env.POLL_SEC || 60) * 1000;
  if (!Number.isFinite(pollMs) || pollMs <= 0) throw new Error('POLL_SEC must be positive');

  function save() {
    if (dryRun) return;
    const tmp = `${path}.${randomUUID()}.tmp`;
    writeFileSync(tmp, JSON.stringify(state) + '\n', { mode: 0o600, flag: 'wx' });
    renameSync(tmp, path);
  }

  function emit(event, fields) {
    log(JSON.stringify({ time: new Date(now()).toISOString(), pid: process.pid, event, ...fields }));
  }

  function reportError(err, fields = {}) {
    const message = String(err.message).replaceAll(apiKey, '[redacted]');
    if (err.cause?.code) fields.code = err.cause.code;
    emit('error', { message, ...fields });
  }

  async function optional(label, fn) {
    try {
      return await fn();
    } catch (err) {
      reportError(err, { source: label });
      return null;
    }
  }

  // A throttled GET must not put the entire portfolio to sleep. Defer that resource
  // until a tick at or after Retry-After. Order retries recheck the session in send().
  const retryAt = new Map();
  async function rateLimited(resource, send) {
    const until = retryAt.get(resource);
    if (until > now()) throw new Error(`${resource} rate limited until ${new Date(until).toISOString()}`);
    for (let retries = 0; ; retries++) {
      try {
        return await send();
      } catch (err) {
        if (err.status !== 429) throw err;
        const waitMs = retryDelay(err.retryAfter, now());
        retryAt.set(resource, now() + waitMs);
        if (resource !== 'orders' || retries >= 2) throw err;
        reportError(err, { source: resource, waitMs });
        await sleep(Math.min(waitMs, Math.max(0, DEADLINE - now())));
        if (now() >= DEADLINE) throw err;
      }
    }
  }

  const venue = (endpoint, order) => request(fetchFn, base + '/v1/' + endpoint, {
    method: order ? 'POST' : 'GET',
    headers: { accept: 'application/json', 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
    body: order && JSON.stringify(order),
  });
  const get = endpoint => rateLimited(endpoint, () => venue(endpoint));
  const readPositions = async () => parsePositions(await get('positions'));
  const readEquity = async () => {
    const account = await get('account');
    if (account?.equity == null || !Number.isFinite(Number(account.equity))) {
      throw new Error('Missing account equity');
    }
    return Number(account.equity);
  };
  const countFills = async () => itemsOf(await get('fills'), 'fills')
    .filter(f => !f?.asset_class || f.asset_class === 'stock').length;

  async function quotes(date) {
    const rows = await Promise.all(SYMBOLS.map(symbol => optional(symbol, async () => {
      const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?interval=5m&range=1d`;
      const chart = await rateLimited(symbol, () => request(fetchFn, url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; makefun-stock-bot/1.0)', accept: 'application/json' },
      }));
      if (chart?.chart?.error) throw new Error(JSON.stringify(chart.chart.error));
      return { signal: signalFor(symbol, chart, date) };
    })));
    return { complete: rows.every(Boolean), signals: rows.map(r => r?.signal).filter(Boolean) };
  }

  // Allocate each ID durably before sending. Never replay a POST with an ambiguous outcome.
  async function trade(day, symbol, side, amount, count, reason) {
    const buy = side === 'buy';
    const { units, format } = amountUnits(amount, buy ? 2 : 6);
    let remaining = units;
    let lastBuy;
    async function slice(size, depth = 0) {
      if (!size) return;
      try {
        await rateLimited('orders', async () => {
          if (buy && lastBuy != null && !dryRun) {
            await sleep(Math.max(0, lastBuy + 5000 - now()));
          }
          const session = sessionAt(now());
          if (state.days[session.date] !== day || !session.inSession || (buy && !session.entryOpen)) {
            throw new Error('Order window closed');
          }
          const order = {
            client_order_id: orderTag(commit8, ++state.seq), symbol, side,
            asset_class: 'stock', type: 'market', time_in_force: 'day',
            [buy ? 'notional' : 'qty']: format(size),
          };
          // Reserve the sold shares until a positions snapshot reflects this slice.
          if (!buy) day.pendingSells[symbol] = format(remaining - size);
          save();
          if (buy) lastBuy = now();
          let reply;
          try {
            if (!dryRun) reply = await venue('orders', order);
          } catch (err) {
            if (!buy && err.rejected) {
              day.pendingSells[symbol] = format(remaining);
              save();
            }
            throw err;
          }
          remaining -= size;
          emit(buy ? 'entry' : 'exit', {
            reason, ...order, dryRun, status: dryRun ? 'intent' : reply?.order?.status ?? 'accepted',
            orderId: reply?.receipt?.order_id ?? reply?.order?.id,
          });
        });
      } catch (err) {
        // Only explicit rejections can be safely replaced by two smaller orders.
        const volumeCap = /volume[_ -]?cap/i.test(err.body);
        const buyRejected = buy && (err.status === 422 || err.status === 400 || err.status < 300);
        if (!err.rejected || !(volumeCap || buyRejected) || /session_closed/i.test(err.body) ||
            size < 2n || depth >= 4) throw err;
        reportError(err, { symbol, side, split: format(size) });
        await slice(size / 2n, depth + 1);
        await slice(size - size / 2n, depth + 1);
      }
    }
    for (let i = count; i > 0; i--) await slice(remaining / BigInt(i));
  }

  async function closePositions(day, positions, report) {
    for (const { symbol, qty } of positions) {
      const reason = day.closing[symbol];
      if (!reason) continue;
      const pending = day.pendingSells[symbol];
      if (pending != null && Number(qty) > Number(pending)) {
        report.actions.push(`await_sell:${symbol}`);
        continue;
      }
      report.actions.push(`sell:${symbol}:${reason}`);
      await optional(symbol, () => trade(day, symbol, 'sell', qty, 2, reason));
    }
  }

  async function enter(day, plan, report) {
    day.phase = 'holding';
    for (const { symbol, weight } of plan) {
      const entryPrice = report.signals.find(s => s.symbol === symbol).price;
      day.entries.push({ symbol, weight, entryPrice });
      report.actions.push(`buy:${symbol}:${weight}`);
      await trade(day, symbol, 'buy', (report.equity * weight).toFixed(2), 3, 'momentum');
    }
  }

  // A single, persisted two-trip exception to the daily entry limit. Always sell the
  // actual position, never a quantity inferred from the Yahoo price or the $500 budget.
  async function topUp(day, positions, report) {
    const job = day.topUp ??= { round: 1, leg: 'buy', notBefore: 0 };
    report.actions.push(`top_up:SPY:500.00:round_${job.round}:${job.leg}`);
    if (dryRun) {
      emit('entry', { dryRun, status: 'intent', symbol: 'SPY', notional: '500.00',
        reason: 'fills_top_up', rounds: 3 - job.round, exit: 'sell actual qty after 10s' });
      return;
    }

    while (true) {
      if (job.leg === 'buy') {
        if (positions.length) throw new Error('Top-up requires a flat account');
        if (!(report.equity > 0)) return;
        if (job.notBefore > now()) await sleep(job.notBefore - now());
        if (!sessionAt(now()).entryOpen) {
          day.phase = 'done';
          delete day.topUp;
          return;
        }
        day.phase = 'holding';
        job.leg = 'sell';
        job.notBefore = now() + 10_000;
        day.entries.push({ symbol: 'SPY', weight: 500 / report.equity,
          entryPrice: report.signals.find(s => s.symbol === 'SPY')?.price ?? null });
        await trade(day, 'SPY', 'buy', '500.00', 1, 'fills_top_up');
        job.notBefore = now() + 10_000;
        save();
      }
      if (job.leg === 'sell') {
        if (job.notBefore > now()) await sleep(job.notBefore - now());
        positions = await readPositions();
        const spy = positions.find(p => p.symbol === 'SPY');
        const pending = day.pendingSells.SPY;
        if (!spy && pending == null) {
          report.actions.push('await_top_up_buy');
          return;
        }
        if (spy) {
          if (pending != null && Number(spy.qty) > Number(pending)) return;
          day.entries.at(-1).entryPrice = spy.entryPrice ?? day.entries.at(-1).entryPrice ?? spy.price;
          await trade(day, 'SPY', 'sell', spy.qty, 1, 'fills_top_up');
        }
        job.leg = 'confirm';
        job.notBefore = now() + 10_000;
        save();
        positions = await readPositions();
      }
      if (positions.length) {
        report.actions.push('await_top_up_sell');
        return;
      }
      delete day.pendingSells.SPY;
      if (job.round === 2) {
        day.fillsTopUpDone = true;
        day.phase = 'done';
        delete day.topUp;
        return;
      }
      job.round++;
      job.leg = 'buy';
      save();
    }
  }

  async function cycle(session, report) {
    const { date } = session;
    if (!session.inSession && !dryRun) {
      report.actions.push(session.expired ? 'deadline' : 'heartbeat');
      return;
    }

    const waiting = (state.days[date]?.phase ?? 'waiting') === 'waiting';
    const needFills = dryRun || (waiting && session.entryOpen);
    let [equity, positions, fills] = await Promise.all([
      optional('account', readEquity), optional('positions', readPositions),
      needFills ? optional('fills', countFills) : null,
    ]);
    if (dryRun && (equity == null || !positions || fills == null)) {
      equity = 100_000;
      positions ??= [];
      report.simulated = true;
    }
    report.equity = equity;
    report.fills = fills;
    const day = session.inSession ? state.days[date] ??= newDay(equity) : null;
    if (day) {
      day.dayStartEquity ??= equity;
      day.closing ??= {};
      day.pendingSells ??= {};
      save();
    }

    // An account stop or timed liquidation takes priority over the external feed.
    const exitNow = day && exitDecision(day, equity, [], session.flatten).reason;
    let complete = false;
    if (dryRun || (!exitNow && (positions?.length || (session.entryOpen && waiting)))) {
      const market = await quotes(session.inSession ? date : undefined);
      complete = market.complete;
      report.signals = market.signals;
      report.plan = weightsFor(pickCandidates(report.signals));
      emit('signal', { signals: report.signals, plan: report.plan, complete });
    }

    // After network waits, recheck both the calendar and the entry/exit boundary.
    session = sessionAt(now());
    if (!day || !session.inSession || session.date !== date) {
      report.actions.push('heartbeat');
      return;
    }
    if (positions?.length) {
      if (day.phase === 'done' || day.phase === 'flat') day.stop = 'late_position';
      day.phase = 'holding';
      for (const p of positions) {
        let entry = day.entries.findLast(e => e.symbol === p.symbol);
        if (!entry) {
          entry = { symbol: p.symbol, weight: null, entryPrice: null };
          day.entries.push(entry);
        }
        p.price = report.signals.find(s => s.symbol === p.symbol)?.price ?? p.price;
        entry.entryPrice = p.entryPrice ?? entry.entryPrice ?? p.price;
        p.entryPrice = entry.entryPrice;
      }
    } else if (positions && !day.topUp && (day.phase === 'holding' || day.entries.length)) {
      day.phase = 'done';
    }

    const risk = exitDecision(day, equity, positions ?? [], session.flatten);
    report.net = risk.net;
    day.peakNet = risk.peakNet;
    day.trailing = risk.trailing;
    if (risk.reason) day.stop = risk.reason;
    if (risk.reason || risk.sell.length) delete day.topUp;
    for (const symbol of risk.sell) day.closing[symbol] = risk.reason ?? 'symbol_stop';
    save();

    if (!positions) {
      report.actions.push('positions_unavailable');
    } else if (day.topUp) {
      await topUp(day, positions, report);
    } else if (positions.length) {
      if (positions.some(p => day.closing[p.symbol])) {
        await closePositions(day, positions, report);
        if (!dryRun && !(await readPositions()).length) day.phase = 'done';
      } else {
        report.actions.push('hold');
      }
    } else if (day.phase === 'holding') {
      day.phase = 'done';
    } else if (day.phase === 'waiting') {
      if (session.entryEnded) {
        day.phase = 'flat';
      } else if (day.stop) {
        day.phase = 'done';
      } else if (session.entryOpen && equity > 0) {
        if (session.lastDay && fills == null && !dryRun) {
          report.actions.push('fills_unavailable');
        } else if (session.lastDay && fills != null && fills < 12 && !day.fillsTopUpDone) {
          await topUp(day, positions, report);
        } else if (complete && report.plan?.length) {
          await enter(day, report.plan, report);
        } else {
          report.actions.push(complete ? 'no_candidate' : 'quotes_unavailable');
        }
      }
    }
    if (day.phase === 'done') day.pendingSells = {};
    if (!report.actions.length) report.actions.push(day.phase);
    return session.lastDay && positions != null &&
      (day.phase === 'done' || (session.flatten && day.phase === 'flat'));
  }

  async function tick() {
    const session = sessionAt(now());
    const report = { date: session.date, equity: null, signals: [], actions: [], dryRun };
    let finished;
    try {
      finished = await cycle(session, report);
    } catch (err) {
      reportError(err);
      report.actions.push('error');
    }
    const day = state.days[session.date];
    if (day && session.inSession) save();
    emit('tick', { ...report, phase: day?.phase ?? (session.inSession ? 'waiting' : 'off_session') });
    return dryRun || Boolean(finished) || now() >= DEADLINE;
  }

  emit('start', { commit8, dryRun, pollMs, symbols: SYMBOLS });
  return { tick, pollMs };
}

async function main() {
  const bot = createBot(process.env);
  while (!(await bot.tick())) {
    const now = Date.now();
    const { inSession, flattenAt } = sessionAt(now);
    const wakeAt = inSession && flattenAt > now ? flattenAt : DEADLINE;
    await delay(Math.max(0, Math.min(bot.pollMs, wakeAt - now)));
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(err => {
    console.error(JSON.stringify({ time: new Date().toISOString(), event: 'error', pid: process.pid, message: err.message }));
    process.exitCode = 1;
  });
}
