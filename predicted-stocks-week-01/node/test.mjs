import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createBot, signalFor, pickCandidates, weightsFor, orderTag, sessionAt, exitDecision } from './bot.mjs';

const FIRST = '2026-12-23';
const LAST = '2026-12-30';

function chart(date, price = 101) {
  const open = Date.parse(`${date}T14:30:00Z`) / 1000;
  return {
    meta: { chartPreviousClose: 100 },
    timestamp: Array.from({ length: 13 }, (_, i) => open + 300 * i),
    indicators: { quote: [{ close: [...Array(12).fill(100), price], volume: Array(13).fill(1) }] },
  };
}

test('chart uses previous close, 12 valid bars back and volume-weighted closes, skipping nulls', () => {
  const data = chart(FIRST, 102);
  data.meta.chartPreviousClose = 80;
  const quote = data.indicators.quote[0];
  quote.volume[12] = 4;
  data.timestamp.splice(1, 0, data.timestamp[0] + 1, data.timestamp[0] + 2, null);
  quote.close.splice(1, 0, null, 500, 500);
  quote.volume.splice(1, 0, 500, null, 500);
  assert.deepEqual(signalFor('SPY', { chart: { result: [data] } }, FIRST), {
    symbol: 'SPY', price: 102, dayRetPct: 27.5, mom60Pct: 2, vwap: (1200 + 102 * 4) / 16,
  });
  assert.equal(signalFor('SPY', data, LAST), null);
  quote.close[0] = null;
  assert.equal(signalFor('SPY', data), null);
});

test('incomplete, zero-volume or malformed quotes do not generate a trade', () => {
  const data = chart(FIRST);
  data.indicators.quote[0].volume.fill(0);
  assert.equal(signalFor('AAPL', data), null);
  assert.equal(signalFor('AAPL', {}), null);
  assert.equal(signalFor('AAPL', { ...chart(FIRST), meta: { chartPreviousClose: 0 } }), null);
});

test('all three entry tests must pass, VWAP threshold is strict and rank uses the sum', () => {
  const spy = { symbol: 'SPY', dayRetPct: 0.25, mom60Pct: 0.15, price: 101, vwap: 100 };
  const picks = pickCandidates([
    null, spy, { ...spy, dayRetPct: 0.249 }, { ...spy, mom60Pct: 0.149 },
    { ...spy, price: 100 * 1.0005 }, { ...spy, symbol: 'NVDA', mom60Pct: 0.5 },
  ]);
  assert.deepEqual(picks.map(s => [s.symbol, s.score]), [['NVDA', 0.75], ['SPY', 0.4]]);
  assert.equal(spy.score, undefined);
});

test('weights cover empty, single, NVDA cap, and inclusive 60% runner-up', () => {
  const first = { symbol: 'AAPL', score: 1 };
  const other = { symbol: 'NVDA', score: 0.6 };
  assert.deepEqual(weightsFor([]), []);
  assert.deepEqual(weightsFor([first, { ...other, score: 0.5999 }]), [{ symbol: 'AAPL', weight: 0.25 }]);
  assert.deepEqual(weightsFor([other]), [{ symbol: 'NVDA', weight: 0.18 }]);
  assert.deepEqual(weightsFor([first, other, { symbol: 'SPY', score: 0.5 }]), [
    { symbol: 'AAPL', weight: 0.18 }, { symbol: 'NVDA', weight: 0.12 },
  ]);
});

test('order tags validate both the commit and sequence', () => {
  assert.equal(orderTag('DEadBeeF', 10), 'mf1.deadbeef.10');
  for (const value of ['', '1234567g', '012345678', undefined]) {
    assert.throws(() => orderTag(value, 1), /RACE_COMMIT8/);
  }
  for (const seq of [0, -1, 1.23, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => orderTag('deadbeef', seq), /sequence/);
  }
});

test('EST clock covers only the five sessions, with half-open regular hours', () => {
  const at = t => sessionAt(`${FIRST}T${t}Z`);
  assert.equal(at('14:29:59').inSession, false);
  assert.equal(at('14:30:00').inSession, true);
  assert.equal(at('14:59:59').entryOpen, false);
  assert.equal(at('15:00:00').entryOpen, true);
  assert.equal(at('19:29:59').entryOpen, true);
  assert.equal(at('19:30:00').entryOpen, false);
  assert.equal(at('20:44:59').flatten, false);
  assert.equal(at('20:45:00').flatten, true);
  assert.equal(at('21:00:00').inSession, false);
  for (let d = 22; d <= 31; d++) {
    assert.equal(sessionAt(`2026-12-${d}T15:30:00Z`).entryOpen, [23, 24, 28, 29, 30].includes(d));
  }
  assert.equal(sessionAt('2026-12-24T03:00:00Z').date, FIRST);
});

test('Christmas Eve early close and final cutoff use UTC-5', () => {
  const at = t => sessionAt(`2026-12-24T${t}Z`);
  assert.equal(at('16:29:59').entryOpen, true);
  assert.equal(at('16:30:00').entryOpen, false);
  assert.equal(at('17:44:59').flatten, false);
  assert.equal(at('17:45:00').flatten, true);
  assert.equal(at('18:00:00').inSession, false);
  assert.equal(sessionAt(`${LAST}T22:12:59Z`).expired, false);
  assert.equal(sessionAt(`${LAST}T22:13:00Z`).expired, true);
});

test('profit lock activates at +120 and exits at +80 or a $50 drawdown from peak', () => {
  const start = { dayStartEquity: 100_000 };
  assert.equal(exitDecision(start, 100_119).trailing, false);
  const armed = { ...start, ...exitDecision(start, 100_120) };
  assert.equal(armed.trailing, true);
  assert.equal(exitDecision(armed, 100_081).reason, null);
  assert.equal(exitDecision(armed, 100_080).reason, 'trailing_stop');
  const high = { ...armed, ...exitDecision(armed, 100_210) };
  assert.equal(high.peakNet, 210);
  assert.equal(exitDecision(high, 100_161).reason, null);
  assert.equal(exitDecision(high, 100_160).reason, 'trailing_stop');
});

test('target, hard loss and session exit sell all, 1.2% decline sells only the affected symbol', () => {
  const day = { dayStartEquity: 100_000 };
  const held = [{ symbol: 'SPY', entryPrice: 100, price: 98.8 }, { symbol: 'AAPL', entryPrice: 100, price: 98.81 }];
  assert.deepEqual(exitDecision(day, 99_751, held).sell, ['SPY']);
  assert.equal(exitDecision(day, 99_750, held).reason, 'hard_stop');
  assert.equal(exitDecision(day, 100_260, held).reason, 'profit_target');
  assert.deepEqual(exitDecision(day, 100_260, held).sell, ['SPY', 'AAPL']);
  assert.deepEqual(exitDecision(day, null, held, true).sell, ['SPY', 'AAPL']);
});

// In-memory venue, fake clock and a fresh state file under the repository for each test.
function fixture(t, time = `${FIRST}T15:30:00Z`) {
  const dir = mkdtempSync(join(process.cwd(), '.bot-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const env = { CT_API_KEY: 'dummy', RACE_COMMIT8: 'deadbeef', BOT_STATE: join(dir, 'state.json') };
  const f = {
    dir, env, time: Date.parse(time), equity: 100_000, fills: 12,
    positions: [], prices: { SPY: 101, AAPL: 100, NVDA: 100 },
    logs: [], requests: [], orders: [], failed: new Set(),
    state: () => JSON.parse(readFileSync(env.BOT_STATE, 'utf8')),
    tickLog: () => f.logs.findLast(row => row.event === 'tick'),
  };
  async function fetchFn(url, init) {
    const path = new URL(url).pathname;
    f.requests.push({ url, init });
    if (f.failed.has(path)) throw new Error(`offline ${path}`);
    if (f.throttled === path) return new Response('slow down', { status: 429, headers: { 'Retry-After': '3600' } });
    if (path === '/v1/account') return Response.json({ equity: String(f.equity) });
    if (path === '/v1/positions') return Response.json({ items: f.positions });
    if (path === '/v1/fills') return Response.json(f.fillBody ?? { items: Array(f.fills).fill({ asset_class: 'stock' }) });
    if (path.startsWith('/v8/finance/chart/')) {
      const result = chart(sessionAt(f.time).date, f.prices[path.split('/').at(-1)]);
      return Response.json({ chart: { result: [result] } });
    }
    if (path !== '/v1/orders' || init.method !== 'POST') throw new Error('Unexpected request');
    const order = JSON.parse(init.body);
    f.orders.push({ ...order, time: f.time, savedSeq: f.state().seq });
    const failure = f.reject?.(order);
    if (failure) return failure;
    if (!f.lag) {
      let p = f.positions.find(pos => pos.symbol === order.symbol);
      if (order.side === 'buy' && !p) {
        p = { symbol: order.symbol, qty: '0', avg_entry_price: '100', mark_price: '100' };
        f.positions.push(p);
      }
      const delta = order.side === 'buy' ? Number(order.notional) / 100 : -Number(order.qty);
      p.qty = (Number(p.qty) + delta).toFixed(8);
      f.positions = f.positions.filter(pos => Number(pos.qty) !== 0);
      f.fills++;
    }
    return Response.json({ order: { status: 'accepted' }, receipt: { order_id: String(f.orders.length) } });
  }
  f.bot = () => createBot(env, {
    now: () => f.time, sleep: async ms => { f.time += ms; }, fetchFn,
    log: line => f.logs.push(JSON.parse(line)),
  });
  return f;
}

test('first equity survives a restart, dual entry has 3 tagged slices each, trailing exit has 2 each', async t => {
  const f = fixture(t, `${FIRST}T14:30:00Z`);
  await f.bot().tick();
  assert.equal(f.state().days[FIRST].dayStartEquity, 100_000);
  assert.equal(f.orders.length, 0);
  f.time = Date.parse(`${FIRST}T15:30:00Z`);
  f.prices.AAPL = 100.75;
  f.equity = 100_010;
  await f.bot().tick();
  assert.deepEqual(f.orders.map(o => o.notional), ['6000.60', '6000.60', '6000.60', '4000.40', '4000.40', '4000.40']);
  for (const symbol of ['SPY', 'AAPL']) {
    const buys = f.orders.filter(o => o.symbol === symbol);
    assert.equal(buys[1].time - buys[0].time, 5000);
    assert.equal(buys[2].time - buys[1].time, 5000);
  }
  f.equity = 100_150;
  await f.bot().tick();
  assert.equal(f.orders.length, 6);
  assert.equal(f.state().days[FIRST].trailing, true);
  f.equity = 100_100;
  await f.bot().tick();
  assert.equal(f.state().days[FIRST].phase, 'done');
  assert.deepEqual(f.positions, []);
  await f.bot().tick();
  assert.equal(f.orders.length, 10);
  assert.equal(f.orders.filter(o => o.side === 'sell' && o.qty && !o.notional).length, 4);
  f.orders.forEach((o, i) => {
    assert.equal(o.client_order_id, orderTag('deadbeef', i + 1));
    assert.equal(o.savedSeq, i + 1);
    assert.deepEqual([o.asset_class, o.type, o.time_in_force], ['stock', 'market', 'day']);
  });
  assert.equal(statSync(f.env.BOT_STATE).mode & 0o777, 0o600);
  assert.deepEqual(readdirSync(f.dir), ['state.json']);
  assert.ok(f.logs.every(row => row.time && row.pid === process.pid));
  assert.ok(f.requests.filter(r => r.url.includes('yahoo.com')).every(({ url, init }) =>
    url.endsWith('?interval=5m&range=1d') && init.headers['User-Agent'] && !init.headers.authorization));
});

test('rejections split exactly, Retry-After delays the retry, rejected sells retain the original response', async t => {
  const f = fixture(t);
  f.reject = () => {
    if (f.orders.length === 1) return new Response('rate limit', { status: 429, headers: { 'Retry-After': '7' } });
    if (f.orders.length === 2) return new Response('volume_cap buy', { status: 422 });
  };
  const bot = f.bot();
  await bot.tick();
  assert.equal(f.orders[1].time - f.orders[0].time, 7000);
  assert.deepEqual(f.orders.slice(2).map(o => o.notional), ['4166.66', '4166.67', '8333.33', '8333.34']);
  assert.equal(Number(f.positions[0].qty), 250);
  f.positions[0].qty = '1.23456789';
  f.reject = () => f.orders.length === 7
    ? Response.json({ order: { status: 'rejected', reason: 'volume_cap sell' } }) : null;
  f.equity = 99_750;
  await bot.tick();
  assert.deepEqual(f.orders.slice(7).map(o => o.qty), ['0.30864197', '0.30864197', '0.61728395']);
  assert.deepEqual(f.positions, []);
  assert.ok(f.logs.some(row => row.event === 'error' && row.message.includes('volume_cap sell')));
  assert.ok(f.logs.some(row => row.event === 'error' && row.message.includes('volume_cap buy')));
  assert.equal(f.state().seq, 10);
});

test('partial symbol stop never reopens the sold leg, external liquidation ends the day', async t => {
  const f = fixture(t);
  f.prices.NVDA = 100.9;
  await f.bot().tick();
  f.prices.SPY = 98.8;
  await f.bot().tick();
  assert.equal(f.orders.length, 8);
  assert.deepEqual(f.positions.map(pos => pos.symbol), ['NVDA']);
  f.prices.SPY = 105;
  await f.bot().tick();
  assert.equal(f.orders.length, 8);
  f.positions = [];
  await f.bot().tick();
  assert.equal(f.state().days[FIRST].phase, 'done');
  assert.equal(f.orders.length, 8);
});

test('no signal, a broken feed and the entry cutoff leave the account flat', async t => {
  const f = fixture(t);
  const bot = f.bot();
  f.prices.SPY = 100;
  await bot.tick();
  assert.equal(f.tickLog().phase, 'waiting');
  f.prices.SPY = 105;
  f.failed.add('/v8/finance/chart/NVDA');
  await bot.tick();
  assert.deepEqual(f.tickLog().actions, ['quotes_unavailable']);
  f.failed.clear();
  f.time = Date.parse(`${FIRST}T19:30:00Z`);
  await bot.tick();
  assert.equal(f.state().days[FIRST].phase, 'flat');
  assert.equal(f.orders.length, 0);
});

test('an early close flattens even without account or market data, stale positions cannot trigger duplicate sells', async t => {
  const f = fixture(t, '2026-12-24T17:45:00Z');
  f.positions = [{ symbol: 'SPY', qty: '1.000001' }];
  f.lag = true;
  f.failed.add('/v1/account');
  await f.bot().tick();
  assert.deepEqual(f.orders.map(o => o.qty), ['0.500000', '0.500001']);
  assert.equal(f.requests.some(r => r.url.includes('yahoo')), false);
  await f.bot().tick();
  assert.equal(f.orders.length, 2);
  f.positions = [];
  await f.bot().tick();
  assert.equal(f.tickLog().phase, 'done');
});

test('a delayed retry cannot buy after the entry cutoff', async t => {
  const f = fixture(t, '2026-12-24T16:29:58Z');
  f.reject = () => new Response('retry', { status: 429, headers: { 'Retry-After': '3' } });
  await f.bot().tick();
  assert.equal(f.orders.length, 1);
  assert.equal(f.orders[0].time, Date.parse('2026-12-24T16:29:58Z'));
});

test('last day with 11 fills buys and sells SPY twice at least ten seconds apart and finishes once', async t => {
  const f = fixture(t, `${LAST}T15:00:00Z`);
  f.fillBody = { data: { items: Array(11).fill({}) } };
  assert.equal(await f.bot().tick(), true);
  assert.deepEqual(f.orders.map(o => [o.side, o.symbol, o.notional ?? o.qty]), [
    ['buy', 'SPY', '500.00'], ['sell', 'SPY', '5.00000000'],
    ['buy', 'SPY', '500.00'], ['sell', 'SPY', '5.00000000'],
  ]);
  for (let i = 1; i < 4; i++) assert.ok(f.orders[i].time - f.orders[i - 1].time >= 10_000);
  assert.equal(f.state().days[LAST].fillsTopUpDone, true);
  assert.equal(f.state().days[LAST].phase, 'done');
  assert.deepEqual(f.positions, []);
  await f.bot().tick();
  assert.equal(f.orders.length, 4);
});

test('12 fills bypass top-up, last day waits for confirmed liquidation', async t => {
  const f = fixture(t, `${LAST}T15:30:00Z`);
  const bot = f.bot();
  assert.equal(await bot.tick(), false);
  assert.equal(f.orders.length, 3);
  f.time = Date.parse(`${LAST}T20:45:00Z`);
  f.lag = true;
  assert.equal(await bot.tick(), false);
  assert.equal(f.orders.length, 5);
  f.positions = [];
  assert.equal(await bot.tick(), true);
});

test('outside the session only a heartbeat is emitted until expiry', async t => {
  const f = fixture(t, '2026-12-25T15:00:00Z');
  const bot = f.bot();
  assert.equal(await bot.tick(), false);
  assert.deepEqual(f.tickLog().actions, ['heartbeat']);
  f.time = Date.parse(`${LAST}T22:13:00Z`);
  assert.equal(await bot.tick(), true);
  assert.deepEqual(f.requests, []);
  assert.equal(existsSync(f.env.BOT_STATE), false);
});

test('dry run simulates equity on venue failure, reports intended slices and never posts or saves', async t => {
  const f = fixture(t);
  f.env.DRY_RUN = '1';
  f.failed = new Set(['/v1/account', '/v1/positions', '/v1/fills']);
  assert.equal(await f.bot().tick(), true);
  assert.equal(f.tickLog().equity, 100_000);
  assert.equal(f.tickLog().simulated, true);
  assert.equal(f.logs.filter(row => row.event === 'entry' && row.status === 'intent').length, 3);
  assert.equal(f.requests.some(r => r.init.method === 'POST'), false);
  assert.equal(existsSync(f.env.BOT_STATE), false);
});

test('the next trading day starts fresh, using a new baseline and continuing the same tag sequence', async t => {
  const f = fixture(t);
  const bot = f.bot();
  await bot.tick();
  f.equity += 260;
  f.requests = [];
  await bot.tick();
  assert.equal(f.requests.some(r => r.url.includes('yahoo.com')), false);
  assert.equal(f.state().days[FIRST].phase, 'done');
  f.time = Date.parse('2026-12-24T15:30:00Z');
  await bot.tick();
  const day = f.state().days['2026-12-24'];
  assert.equal(day.dayStartEquity, 100_260);
  assert.equal(day.peakNet, 0);
  assert.equal(day.trailing, false);
  assert.equal(day.phase, 'holding');
  assert.equal(f.orders.at(-1).client_order_id, 'mf1.deadbeef.8');
});

test('an unknown buy outcome is not resubmitted after a restart', async t => {
  const f = fixture(t);
  f.reject = () => { throw new Error('connection lost'); };
  await f.bot().tick();
  assert.equal(f.state().seq, 1);
  assert.equal(f.orders.length, 1);
  f.reject = null;
  await f.bot().tick();
  assert.equal(f.orders.length, 1);
  assert.equal(f.state().days[FIRST].phase, 'done');
});

test('a restart during a top-up resumes the pending sell without another buy', async t => {
  const f = fixture(t, `${LAST}T15:30:00Z`);
  f.fills = 5;
  f.reject = () => {
    if (f.orders.length === 1) f.failed.add('/v1/positions');
  };
  assert.equal(await f.bot().tick(), false);
  assert.equal(f.state().days[LAST].topUp.leg, 'sell');
  f.failed.clear();
  assert.equal(await f.bot().tick(), true);
  assert.deepEqual(f.orders.map(o => o.side), ['buy', 'sell', 'buy', 'sell']);
  assert.equal(f.state().days[LAST].fillsTopUpDone, true);
});

test('failed positions lookup prevents any new exposure; recovery can still enter', async t => {
  const f = fixture(t);
  f.failed.add('/v1/positions');
  const bot = f.bot();
  await bot.tick();
  assert.equal(f.orders.length, 0);
  assert.equal(f.state().days[FIRST].dayStartEquity, 100_000);
  f.failed.clear();
  await bot.tick();
  assert.equal(f.orders.length, 3);
});

test('missing credentials, an invalid commit or an invalid polling interval fail before requests', t => {
  const f = fixture(t);
  f.env.RACE_COMMIT8 = 'oops';
  assert.throws(f.bot, /RACE_COMMIT8/);
  f.env.RACE_COMMIT8 = 'deadbeef';
  f.env.POLL_SEC = '0';
  assert.throws(f.bot, /POLL_SEC/);
  delete f.env.CT_API_KEY;
  assert.throws(f.bot, /CT_API_KEY/);
  assert.equal(f.requests.length, 0);
});

test('a throttled quote feed does not block polling or the scheduled exit', async t => {
  const f = fixture(t);
  const bot = f.bot();
  await bot.tick();
  f.time = Date.parse(`${FIRST}T20:43:00Z`);
  f.requests = [];
  f.throttled = '/v8/finance/chart/SPY';
  await bot.tick();
  assert.equal(f.time, Date.parse(`${FIRST}T20:43:00Z`));
  f.time += 60_000;
  await bot.tick();
  assert.equal(f.requests.filter(r => r.url.includes(f.throttled)).length, 1);
  f.time += 60_000;
  await bot.tick();
  assert.equal(f.tickLog().phase, 'done');
  assert.equal(f.positions.length, 0);
  assert.equal(f.orders[3].time, sessionAt(f.time).flattenAt);
});

test('on the last day a failed fills lookup is not mistaken for zero or enough fills', async t => {
  const f = fixture(t, `${LAST}T15:30:00Z`);
  f.failed.add('/v1/fills');
  const bot = f.bot();
  await bot.tick();
  assert.deepEqual(f.tickLog().actions, ['fills_unavailable']);
  assert.equal(f.orders.length, 0);
  f.failed.clear();
  await bot.tick();
  assert.equal(f.orders.length, 3);
});
