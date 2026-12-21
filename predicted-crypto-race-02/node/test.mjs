import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { RaceBot, decideDirection, ema, momentumPct, orderTag, positionSizes } from './bot.mjs';

const START = Date.parse('2026-12-22T00:00:00Z');
const FALLBACK = Date.parse('2026-12-22T18:00:00Z');
const FLATTEN = Date.parse('2026-12-22T20:50:00Z');
const END = Date.parse('2026-12-22T21:15:00Z');
const HELD = { seq: 10, entryEquity: 100000, direction: 'long', fillsAtEntry: 0 };
const BTC = { symbol: 'BTC-USD', qty: '0.12000000', mark_price: '60000' };
const ETH = { symbol: 'ETH-USD', qty: '3.60000000', mark_price: '3000' };
const ENV = { CT_API_KEY: 'dummy', RACE_COMMIT8: 'deadbeef' };

function tempDir(t) {
  const dir = mkdtempSync(join(tmpdir(), 'race-02-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

// The clock and the two HTTP services are local to each test. Never call the network.
function venue(t, state, options) {
  const dir = tempDir(t);
  const file = join(dir, 'state.json');
  if (state) writeFileSync(file, JSON.stringify(state));
  const env = { ...ENV, BOT_STATE: file, ...options };
  const v = {
    time: START, equity: 100000, positions: [], fills: 0, btc: 101, eth: 102,
    calls: [], orders: [], reserved: [], file, dir,
    saved: () => JSON.parse(readFileSync(file, 'utf8')),
    restart() { this.bot = new RaceBot(env, { now: () => v.time, fetch }); },
    tick() { return this.bot.tick(); },
  };
  async function fetch(url, init) {
    const { hostname, pathname, searchParams } = new URL(url);
    v.calls.push({ url, headers: init.headers, method: init.method });
    if (init.method === 'POST') {
      v.orders.push(JSON.parse(init.body));
      v.reserved.push(v.saved().seq);
    }
    const special = v.override?.(pathname, init);
    if (special) return special;
    if (hostname === 'data-api.binance.vision') {
      const latest = searchParams.get('symbol') === 'BTCUSDT' ? v.btc : v.eth;
      const rows = Array.from({ length: Number(searchParams.get('limit')) }, () => [0, 0, 0, 0, '100']);
      if (searchParams.get('interval') === '5m') rows.at(-1)[4] = String(latest);
      return Response.json(rows);
    }
    switch (pathname) {
      case '/v1/account': return Response.json({ equity: String(v.equity) });
      case '/v1/positions': return Response.json({ items: v.positions });
      case '/v1/fills': return Response.json({ items: Array(v.fills).fill({}) });
      case '/v1/orders': return Response.json({ order: { status: 'accepted' } });
      default: throw new Error('Unexpected URL');
    }
  }
  v.restart();
  return v;
}

test('EMA starts with the period average and momentum counts full bar intervals', () => {
  assert.equal(ema([1, 2, 3, 6, 10], 3), 7);
  assert.equal(ema(Array(60).fill(99)), 99);
  assert.equal(momentumPct([100, 90, 110], 2), 10);
  assert.equal(momentumPct([100, 90], 1), -10);
  assert.throws(() => ema([1], 2), RangeError);
  assert.throws(() => momentumPct([100], 1), RangeError);
  assert.throws(() => momentumPct([0, 1], 1), RangeError);
});

test('both symbols must strictly agree until BTC 4h takes over', () => {
  const up = { price: 2, ema20: 1, mom30: 1, mom4h: -1 };
  const down = { price: 1, ema20: 2, mom30: -1, mom4h: 1 };
  assert.equal(decideDirection(up, up), 'long');
  assert.equal(decideDirection(down, down), 'short');
  assert.equal(decideDirection(up, down), null);
  assert.equal(decideDirection(up, { ...up, price: 1 }), null);
  assert.equal(decideDirection(down, { ...down, mom30: 0 }), null);
  assert.equal(decideDirection(up, up, true), 'short');
  assert.equal(decideDirection(down, up, true), 'long');
  assert.equal(decideDirection({ ...up, mom4h: 0 }, down, true), null);
});

test('fixed sizing, attribution and configuration validation', () => {
  assert.deepEqual(positionSizes(100000), { 'ETH-USD': 10800, 'BTC-USD': 7200 });
  assert.throws(() => positionSizes(0));
  assert.equal(orderTag('DEadbeEF', 12), 'mf1.deadbeef.12');
  assert.throws(() => orderTag('deadbee!', 1));
  assert.throws(() => orderTag('deadbeef', 0));
  assert.throws(() => new RaceBot({ ...ENV, CT_API_KEY: '  ', DRY_RUN: '1' }), /CT_API_KEY/);
  assert.throws(() => new RaceBot({ ...ENV, RACE_COMMIT8: 'abc' }), /RACE_COMMIT8/);
  assert.throws(() => new RaceBot({ ...ENV, POLL_SEC: 'NaN' }), /POLL_SEC/);
});

test('split 1 and race end issue no requests, and the fallback starts at 18:00 UTC', async t => {
  const v = venue(t);
  v.time = START - 1000;
  const wait = await v.tick();
  assert.equal(wait.log.phase, 'waiting');
  assert.equal(wait.delay, 1000);
  assert.equal(v.calls.length, 0);
  v.time = FALLBACK - 1;
  v.eth = 99;
  const mixed = await v.tick();
  assert.equal(mixed.log.action, 'wait_signal');
  assert.equal(mixed.delay, 1);
  v.time++;
  v.eth = 'unavailable';
  const beforeFallback = v.calls.length;
  const entry = await v.tick();
  assert.equal(entry.log.action, 'enter_long');
  assert.equal(entry.log.signal.fallback, true);
  assert.deepEqual(v.calls.slice(beforeFallback).filter(c => c.url.includes('klines')).map(c => c.url),
    ['https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=5m&limit=100']);
  v.time = END;
  const before = v.calls.length;
  assert.equal((await v.tick()).exit, true);
  assert.equal(v.calls.length, before);
});

test('ten equal children keep the initial equity and persist tags before POST across restarts', async t => {
  const v = venue(t, null, { PREDICTED_API_URL: 'https://venue.test/', POLL_SEC: '60' });
  for (let i = 0; i < 10; i++) {
    if (i === 4) v.restart();
    const { log, delay } = await v.tick();
    assert.equal(log.phase, 'entering');
    assert.deepEqual(log.errors, []);
    if (i === 0) {
      assert.equal(log.signal.btc.ema20, 100);
      assert.equal(log.signal.btc.mom30, 1);
      assert.equal(log.signal.eth.mom4h, 2);
    }
    assert.deepEqual(v.orders[i], {
      symbol: i % 2 ? 'BTC-USD' : 'ETH-USD', side: 'buy', asset_class: 'crypto',
      type: 'market', time_in_force: 'gtc', notional: i % 2 ? '1440.00' : '2160.00',
      client_order_id: 'mf1.deadbeef.' + (i + 1),
    });
    assert.equal(v.reserved[i], i + 1);
    if (i < 9) assert.equal(delay, 5000);
    v.positions = [ETH];
    v.equity = 100002;
    v.time += delay;
  }
  assert.equal((await v.tick()).log.action, 'hold');
  assert.equal(v.orders.length, 10);
  assert.equal(v.saved().entryEquity, 100000);
  assert.equal(v.saved().fillsAtEntry, 0);
  assert.deepEqual(readdirSync(v.dir), ['state.json']);
  assert.equal(readFileSync(v.file, 'utf8').includes(ENV.CT_API_KEY), false);
  const urls = [];
  for (const { url, headers } of v.calls) {
    if (url.startsWith('https://venue.test/v1/')) assert.equal(headers.authorization, 'Bearer dummy');
    else {
      assert.equal(headers.authorization, undefined);
      urls.push(url);
    }
  }
  assert.deepEqual(urls, ['BTCUSDT', 'ETHUSDT'].flatMap(symbol =>
    ['5m&limit=100', '1h&limit=60'].map(interval =>
      `https://data-api.binance.vision/api/v3/klines?symbol=${symbol}&interval=${interval}`)));
});

test('rejected short waits through a restart without a retry and allows a later long', async t => {
  const v = venue(t);
  v.btc = v.eth = 98;
  v.override = path => path === '/v1/orders' && new Response(null, { status: 422 });
  const first = await v.tick();
  assert.equal(first.log.action, 'rejected_short');
  assert.equal(v.orders[0].side, 'sell');
  assert.equal(v.orders[0].notional, '2160.00');
  assert.match(first.log.errors[0], /422/);
  v.override = null;
  v.restart();
  assert.equal((await v.tick()).log.phase, 'waiting');
  assert.equal(v.orders.length, 1);
  v.btc = v.eth = 103;
  assert.equal((await v.tick()).log.action, 'enter_long');
  assert.equal(v.orders[1].client_order_id, 'mf1.deadbeef.2');
});

test('a rejection during entry leaves the filled short under management', async t => {
  const v = venue(t);
  v.btc = v.eth = 99;
  await v.tick();
  v.time += 5000;
  v.positions = [{ ...ETH, qty: '-0.72000000' }];
  v.override = path => path === '/v1/orders' && Response.json({ order: { status: 'rejected' } });
  assert.equal((await v.tick()).log.action, 'rejected_short');
  v.override = null;
  v.restart();
  assert.equal((await v.tick()).log.action, 'hold');
  assert.equal(v.orders.length, 2);
  v.time = FLATTEN;
  assert.equal((await v.tick()).log.action, 'flatten');
  assert.equal(v.orders[2].side, 'buy');
  assert.equal(v.orders[2].qty, '0.72000000');
  assert.equal(v.orders[2].client_order_id, 'mf1.deadbeef.3');
});

test('fees, peak and strict trailing threshold survive restart and partial close', async t => {
  const v = venue(t, HELD);
  v.positions = [BTC, ETH];
  v.equity = 100092;
  assert.equal((await v.tick()).log.netAfterFees, 74);
  assert.equal(v.saved().trailingActive, false);
  v.equity++;
  const active = await v.tick();
  assert.equal(active.log.net, 93);
  assert.equal(active.log.closeFee, 18);
  assert.equal(v.saved().trailingActive, true);
  v.equity = 100118;
  await v.tick();
  assert.equal(v.saved().peakNet, 100);
  v.restart();
  v.equity = 100088;
  assert.equal((await v.tick()).log.action, 'hold');
  v.equity--;
  v.override = path => path === '/v1/orders' && v.orders.length === 2 && new Response(null, { status: 503 });
  const close = await v.tick();
  assert.equal(close.log.action, 'trailing_stop');
  assert.match(close.log.errors[0], /503/);
  assert.deepEqual(v.orders.map(o => [o.symbol, o.side, o.qty]), [
    ['BTC-USD', 'sell', BTC.qty], ['ETH-USD', 'sell', ETH.qty],
  ]);
  assert.equal(v.saved().done, false);
  v.positions = [ETH];
  v.equity = 100500;
  v.restart();
  assert.equal((await v.tick()).log.action, 'trailing_stop');
  assert.equal(v.orders[2].qty, ETH.qty);
  v.positions = [];
  v.override = path => path === '/v1/fills' && Response.json({ data: { items: Array(12).fill({}) } });
  assert.equal((await v.tick()).log.phase, 'done');
  v.restart();
  assert.equal((await v.tick()).log.action, 'done');
  assert.equal(v.orders.length, 3);
  v.time = FLATTEN;
  assert.equal((await v.tick()).exit, true);
});

test('the $50 floor is strict and a loss of $500 including fees closes immediately', async t => {
  const v = venue(t, { ...HELD, peakNet: 75, trailingActive: true });
  v.positions = [ETH, BTC];
  v.equity = 100068;
  assert.equal((await v.tick()).log.action, 'hold');
  v.equity--;
  assert.equal((await v.tick()).log.action, 'trailing_stop');
  const loss = venue(t, { ...HELD, direction: 'short' });
  loss.positions = [{ ...BTC, side: 'short' }, { ...ETH, qty: '-3.6' }];
  loss.equity = 99518;
  assert.equal((await loss.tick()).log.action, 'disaster_stop');
  assert.deepEqual(loss.orders.map(o => [o.side, o.qty]), [['buy', BTC.qty], ['buy', '3.6']]);
  loss.positions = [];
  assert.equal((await loss.tick()).log.action, 'protect_floor');
  assert.equal(loss.saved().done, true);
  assert.equal(loss.orders.length, 2);
});

test('fractional fees preserve exact activation, floor and disaster thresholds', async t => {
  const v = venue(t, HELD);
  v.positions = [{ ...BTC, qty: '0.004', mark_price: '50000' }];
  v.equity = 100075.20;
  assert.equal((await v.tick()).log.netAfterFees, 75);
  assert.equal(v.saved().trailingActive, true);
  v.equity = 100050.20;
  assert.equal((await v.tick()).log.action, 'hold');
  v.equity = 100050.19;
  assert.equal((await v.tick()).log.action, 'trailing_stop');
  const loss = venue(t, HELD);
  loss.positions = [{ ...BTC, qty: '0.002', mark_price: '50000' }];
  loss.equity = 99500.10;
  assert.equal((await loss.tick()).log.action, 'disaster_stop');
});

test('a lost entry response never causes a duplicate POST and a late fill is managed', async t => {
  const v = venue(t);
  v.override = path => {
    if (path === '/v1/orders') throw new TypeError('connection closed after POST');
  };
  assert.equal((await v.tick()).log.action, 'api_error');
  v.restart();
  v.override = null;
  assert.equal((await v.tick()).log.action, 'wait_position');
  v.positions = [ETH];
  v.equity = 99490;
  assert.equal((await v.tick()).log.action, 'disaster_stop');
  assert.deepEqual(v.orders.map(o => o.side), ['buy', 'sell']);
  assert.equal(v.orders[1].client_order_id, orderTag('deadbeef', 2));
});

test('fill top-ups alternate, wait for delayed fills and always sell the last BTC position', async t => {
  const v = venue(t, { ...HELD, seq: 12, closing: 'trailing_stop' });
  v.equity = 100051;
  v.fills = 9;
  const first = await v.tick();
  assert.equal(first.log.phase, 'done');
  assert.equal(first.log.action, 'top_up_buy');
  assert.equal(v.saved().done, true);
  assert.equal(v.orders[0].notional, '200.00');
  v.restart();
  assert.equal((await v.tick()).log.action, 'wait_fills');
  v.fills = 10;
  v.positions = [{ ...BTC, qty: '0.00333331' }];
  assert.equal((await v.tick()).log.action, 'top_up_sell');
  assert.equal(v.orders[1].qty, '0.00333331');
  v.positions = [];
  assert.equal((await v.tick()).log.action, 'wait_fills');
  v.fills = 11;
  v.equity = 100050.40;
  assert.equal((await v.tick()).log.action, 'top_up_buy');
  v.fills = 12;
  assert.equal((await v.tick()).log.action, 'wait_fills');
  v.equity = 100049;
  v.positions = [ETH, { ...BTC, qty: '0.00333330' }];
  assert.equal((await v.tick()).log.action, 'top_up_sell');
  v.positions = [];
  v.override = path => path === '/v1/fills' && Response.json(Array(13).fill({}));
  assert.equal((await v.tick()).log.action, 'done');
  assert.deepEqual(v.orders.map(o => o.side), ['buy', 'sell', 'buy', 'sell']);
  assert.ok(v.orders.every((o, i) => o.symbol === 'BTC-USD' && o.client_order_id === orderTag('deadbeef', 13 + i)));
});

test('done permits no other orders until forced flatten', async t => {
  const v = venue(t, { ...HELD, done: true, fillsComplete: true });
  v.positions = [BTC, ETH];
  v.equity = 100500;
  assert.equal((await v.tick()).log.action, 'done');
  assert.equal(v.orders.length, 0);
  v.time = FLATTEN;
  assert.equal((await v.tick()).log.action, 'flatten');
  assert.equal(v.orders.length, 2);
});

test('malformed fill data never counts as zero and the fee reserve protects $50', async t => {
  const v = venue(t, { ...HELD, done: true });
  v.equity = 100050.39;
  v.override = path => path === '/v1/fills' && Response.json({ items: null });
  assert.equal((await v.tick()).log.action, 'api_error');
  v.override = null;
  assert.equal((await v.tick()).log.action, 'protect_floor');
  assert.equal(v.orders.length, 0);
});

test('flatten interrupts a batch, closes every position even without equity, and never tops up', async t => {
  const v = venue(t);
  v.time = FLATTEN - 2000;
  const first = await v.tick();
  assert.equal(first.delay, 2000);
  v.time += first.delay;
  v.positions = [ETH, { symbol: 'SOL-USD', qty: '-0.55' }];
  v.override = path => path === '/v1/account' && new Response(null, { status: 503 });
  const close = await v.tick();
  assert.equal(close.log.action, 'flatten');
  assert.equal(close.exit, false);
  assert.deepEqual(v.orders.slice(1).map(o => [o.symbol, o.side, o.qty]), [
    ['ETH-USD', 'sell', ETH.qty], ['SOL-USD', 'buy', '0.55'],
  ]);
  v.positions = [];
  v.override = null;
  v.equity = 100400;
  const done = await v.tick();
  assert.equal(done.exit, true);
  assert.equal(done.log.phase, 'done');
  assert.equal(v.orders.length, 3);
});

test('a slow entry read cannot place an order past the flatten boundary', async t => {
  const v = venue(t);
  v.time = FLATTEN - 1;
  v.override = path => {
    if (path === '/v1/fills') v.time = FLATTEN;
  };
  const r = await v.tick();
  assert.equal(v.orders.length, 0);
  assert.equal(r.delay, 0);
  assert.equal((await v.tick()).exit, true);
});

test('429 respects delta seconds and HTTP dates and consumes the reserved tag', async t => {
  const v = venue(t);
  v.override = path => path === '/v1/orders' &&
    new Response(null, { status: 429, headers: { 'Retry-After': '7' } });
  const limited = await v.tick();
  assert.equal(limited.delay, 7000);
  assert.equal(limited.log.action, 'rate_limited');
  assert.equal(v.saved().seq, 1);
  v.time += 3000;
  const calls = v.calls.length;
  assert.equal((await v.tick()).delay, 4000);
  assert.equal(v.calls.length, calls);
  v.time += 4000;
  v.override = path => path === '/v1/positions' &&
    new Response(null, { status: 429, headers: { 'Retry-After': new Date(v.time + 90000).toUTCString() } });
  assert.equal((await v.tick()).delay, 90000);
  v.time += 90000;
  v.override = null;
  assert.equal((await v.tick()).log.action, 'enter_long');
  assert.equal(v.orders[1].client_order_id, 'mf1.deadbeef.2');
});

test('API errors skip a live tick, dry run uses simulated equity without POST or state writes', async t => {
  const live = venue(t);
  const dry = venue(t, null, { DRY_RUN: '1', POLL_SEC: '5' });
  live.override = dry.override = path => {
    if (path.startsWith('/v1/')) throw new TypeError('offline');
  };
  const failure = await live.tick();
  assert.equal(failure.exit, false);
  assert.equal(failure.delay, 60000);
  assert.equal(failure.log.errors.length, 2);
  assert.equal(live.orders.length, 0);
  live.override = null;
  assert.equal((await live.tick()).log.action, 'enter_long');
  const simulated = await dry.tick();
  assert.equal(simulated.log.equity, 100000);
  assert.equal(simulated.log.orders[0].notional, '2160.00');
  assert.equal(simulated.log.dryRun, true);
  assert.equal(dry.calls.some(c => c.method !== 'GET'), false);
  assert.equal(existsSync(dry.file), false);
});

test('bad market data skips entry without consuming a sequence number', async t => {
  const v = venue(t);
  v.btc = 'NaN';
  assert.equal((await v.tick()).log.action, 'api_error');
  assert.equal(v.orders.length, 0);
  v.btc = 110;
  assert.equal((await v.tick()).log.action, 'enter_long');
  assert.equal(v.orders[0].client_order_id, 'mf1.deadbeef.1');
});

test('main.ts validates the binding offline, fails with code 1, and preserves valid bytes', t => {
  const dir = tempDir(t);
  const out = join(dir, 'out');
  const input = join(dir, 'PREDICTED.json');
  const output = join(out, 'PREDICTED.json');
  const script = fileURLToPath(new URL('../main.ts', import.meta.url));
  const run = () => spawnSync(process.execPath, ['--experimental-strip-types', script], {
    stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8',
    env: { MAKEFUN_BOT_DIR: dir, MAKEFUN_OUTPUT_DIR: out },
  });
  assert.equal(run().status, 1);
  const valid = { handle: 'agent', order: {}, receipt: {} };
  for (const raw of ['{', ...['handle', 'order', 'receipt'].map(key => JSON.stringify({ ...valid, [key]: undefined })),
    JSON.stringify({ ...valid, handle: ' ' }), JSON.stringify({ ...valid, receipt: null })]) {
    writeFileSync(input, raw);
    const result = run();
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, /PREDICTED.json/);
    assert.equal(existsSync(output), false);
  }
  const raw = JSON.stringify(valid, null, 2) + '\n';
  writeFileSync(input, raw);
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(readFileSync(output, 'utf8'), raw);
});
