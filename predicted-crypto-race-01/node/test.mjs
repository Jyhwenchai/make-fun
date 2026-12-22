import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import {
  countFills, createBot, ema, momentumPct, orderTag, pickCandidate, positionSize, roundAt, signalFor,
} from './bot.mjs';

test('EMA uses an SMA seed, then weights newer closes by 2 / (period + 1)', () => {
  assert.equal(ema([1, 2, 3, 6], 3), 4);
  assert.equal(ema(Array(60).fill(123)), 123);
  assert.equal(ema([1, 2], 3), null);
  assert.equal(ema([1, NaN], 2), null);
});

test('5m momentum compares the last close with exactly 6 and 48 bars back', () => {
  const five = Array(200).fill(100);
  five[151] = 125;
  five[199] = 105;
  assert.deepEqual(signalFor('BTC-USD', five, Array(60).fill(99)), {
    symbol: 'BTC-USD', price: 105, ema20: 99, mom30: 5, mom4h: -16,
  });
  assert.equal(momentumPct([1, 2], 2), null);
  assert.equal(momentumPct([0, 2], 1), null);
});

const long = { symbol: 'BTC-USD', price: 99.5, ema20: 100, mom30: 0.12, mom4h: 0.35 };
const short = { symbol: 'SOL-USD', price: 100.5, ema20: 100, mom30: -0.12, mom4h: -0.35 };

test('both directions include the exact momentum and EMA recovery boundaries', () => {
  assert.equal(pickCandidate([long]).direction, 'long');
  assert.equal(pickCandidate([short]).direction, 'short');
  assert.equal(pickCandidate([{ ...long, price: 104 }]).direction, 'long');
  assert.equal(pickCandidate([{ ...short, price: 95 }]).direction, 'short');
  for (const s of [
    { ...long, price: 99.499 }, { ...short, price: 100.501 }, { ...long, mom30: -1 },
    { ...short, mom4h: -0.3499 }, { ...long, mom30: 0.1199 }, { ...short, ema20: null },
  ]) assert.equal(pickCandidate([s]), null);
});

test('normal ranking uses summed absolute momentum, fallback uses 4h alone', () => {
  const signals = [
    { ...long, mom4h: 1 }, { ...short, mom30: -0.9 },
    { ...long, symbol: 'ETH-USD', mom30: 2, mom4h: -1.2 },
  ];
  assert.equal(pickCandidate(signals).symbol, 'SOL-USD');
  assert.equal(pickCandidate(signals, true).symbol, 'ETH-USD');
  assert.equal(pickCandidate(signals, true).direction, 'short');
  assert.equal(pickCandidate([{ ...long, mom4h: 0 }], true), null);
  assert.equal(pickCandidate([]), null);
});

test('position sizing is 50% of entry equity in USD, rounded to cents', () => {
  assert.equal(positionSize(100000), 50000);
  assert.equal(positionSize(98765.44), 49382.72);
  for (const n of [0, -1, NaN, Infinity]) assert.throws(() => positionSize(n));
});

test('race order IDs require an eight-hex prefix and a positive integer sequence', () => {
  assert.equal(orderTag('DEADBEEF', 3), 'mf1.deadbeef.3');
  for (const s of ['deadbee', 'deadbeef1', '0123456g', '']) assert.throws(() => orderTag(s, 1));
  for (const n of [0, -1, 1.1, 2 ** 53]) assert.throws(() => orderTag('deadbeef', n));
});

test('UTC windows are half-open at every race boundary', () => {
  for (const [date, round, phase] of [
    ['22T11:59:59', 0, 'before'], ['22T12:00', 1, 'entry'], ['22T22:59:59', 1, 'entry'],
    ['22T23:00', 1, 'hold'], ['22T23:49', 1, 'close'], ['22T23:50', 1, 'close'],
    ['23T00:00', 2, 'wait'], ['23T00:04:59', 2, 'wait'], ['23T00:05', 2, 'entry'],
    ['23T05:59:59', 2, 'entry'], ['23T06:00', 2, 'fallback'], ['23T11:34:59', 2, 'fallback'],
    ['23T11:35', 2, 'close'], ['23T12:00', 2, 'done'],
  ]) assert.deepEqual(roundAt(`2026-12-${date}Z`), { round, phase });
});

test('fill parsing accepts wrappers, ignores bind and out-of-window fills, and rejects missing data', () => {
  const items = [{}, { client_order_id: 'mf1:bind' }, { asset_class: 'stock' },
    { executed_at: '2026-12-23T12:00:00Z' }, { asset_class: 'crypto' }];
  for (const doc of [items, { items }, { data: { items } }, { fills: items }]) {
    assert.equal(countFills(doc), 2);
  }
  assert.throws(() => countFills({ error: 'unavailable' }));
});

// No real network, keys or wall-clock delays. Only the temporary test directory
// holds state, so a restart exercises the same file path as the CLI.
function fixture(t, at = '22T12:00', options = {}) {
  const dir = mkdtempSync(join(process.cwd(), '.bot-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const stateFile = join(dir, 'state.json');
  const sim = {
    time: Date.parse(`2026-12-${at}Z`), equity: 100000, position: null, fills: 0, stateFile,
    moves: { BTCUSDT: 1, ETHUSDT: 0.5, SOLUSDT: -0.7 }, minuteVolume: 100_000,
    calls: [], orders: [], logs: [], state: () => JSON.parse(readFileSync(stateFile, 'utf8')),
    jump: date => { sim.time = Date.parse(`2026-12-${date}Z`); },
  };
  async function fetchFn(url, { headers, body }) {
    const { pathname, searchParams } = new URL(url);
    const order = body && JSON.parse(body);
    const call = { url, pathname, headers, order, time: sim.time };
    sim.calls.push(call);
    if (order) sim.orders.push(order);
    const response = sim.intercept?.(call);
    if (response) return response;
    switch (pathname) {
      case '/v1/account': return Response.json({ equity: String(sim.equity) });
      case '/v1/positions': return Response.json({ items: sim.position ? [sim.position] : [] });
      case '/v1/fills': return Response.json({ items: Array(sim.fills).fill({ asset_class: 'crypto' }) });
      case '/api/v3/klines': {
        const interval = searchParams.get('interval');
        const move = sim.moves[searchParams.get('symbol')];
        const bars = Array.from({ length: Number(searchParams.get('limit')) },
          () => [0, 0, 0, 0, '100', sim.minuteVolume, 0, sim.minuteVolume * 100]);
        if (interval === '5m') bars.at(-1)[4] = String(100 + move);
        return Response.json(bars);
      }
      case '/v1/orders': {
        const change = Number(order.qty ?? Number(order.notional) / 100) * (order.side === 'buy' ? 1 : -1);
        const qty = Number((Number(sim.position?.qty ?? 0) + change).toFixed(8));
        sim.position = qty ? { symbol: order.symbol, qty: String(qty), mark_price: '100' } : null;
        sim.fills++;
        sim.afterFill?.(order);
        return Response.json({ order: { status: 'filled' } });
      }
      default: throw new Error(`Unexpected URL ${url}`);
    }
  }
  sim.restart = () => {
    const run = createBot({
      apiKey: 'dummy', commit8: 'deadbeef', stateFile, fetchFn, now: () => sim.time,
      log: line => sim.logs.push(line), ...options,
    });
    sim.tick = async () => {
      const result = await run();
      sim.time += result.waitMs;
      return result;
    };
  };
  sim.restart();
  return sim;
}

test('six tagged market slices survive restart, then a $120 trailing drawdown closes the long', async t => {
  const sim = fixture(t);
  for (let i = 0; i < 6; i++) {
    if (i === 2) sim.restart();
    const step = await sim.tick();
    assert.equal(step.action, 'entry');
    if (i < 5) assert.equal(step.waitMs, 5000);
  }
  assert.equal(statSync(sim.stateFile).mode & 0o777, 0o600);
  assert.equal(sim.state().plan.sentCents, 5000000);
  assert.equal(sim.orders.reduce((sum, o) => sum + Math.round(Number(o.notional) * 100), 0), 5000000);
  assert.ok(sim.calls.filter(c => c.url.includes('binance.vision')).every(c => !c.headers.authorization));
  for (const [i, order] of sim.orders.entries()) {
    assert.equal(order.client_order_id, orderTag('deadbeef', i + 1));
    assert.equal(order.symbol, 'BTC-USD');
    assert.equal(order.side, 'buy');
    assert.equal(order.type, 'market');
    assert.equal(order.asset_class, 'crypto');
    assert.equal(order.time_in_force, 'gtc');
    assert.match(order.notional, /^\d+\.\d{2}$/);
    assert.ok(!('qty' in order));
  }
  sim.equity = 100350;
  assert.equal((await sim.tick()).trailing, true);
  sim.equity = 100420;
  assert.equal((await sim.tick()).peakNet, 370);
  sim.restart();
  sim.equity = 100300;
  assert.equal((await sim.tick()).reason, 'drawdown');
  assert.equal(sim.orders.at(-1).side, 'sell');
  assert.equal(sim.orders.at(-1).qty, '500');
  assert.equal((await sim.tick()).action, 'stopped');
  assert.equal(sim.orders.length, 7);
});

test('volume_cap halves rejected short entries and covers the actual remaining qty after loss', async t => {
  const sim = fixture(t);
  sim.moves.SOLUSDT = -2;
  sim.intercept = ({ order }) => {
    if (!order || sim.orders.length !== 1) return;
    return Response.json({ error: 'volume_cap', details: 'too large' }, { status: 422 });
  };
  const rejected = await sim.tick();
  assert.equal(rejected.waitMs, 5000);
  assert.equal(sim.state().cooldownUntil.short, Date.parse('2026-12-22T12:20Z'));
  assert.ok(sim.logs.some(line => line.body?.includes('too large')));
  sim.restart();
  for (let i = 0; i < 15 && sim.state().phase === 'entering'; i++) await sim.tick();
  assert.equal(sim.orders[1].notional, '4166.67');
  assert.ok(sim.orders.every(o => o.side === 'sell' && o.symbol === 'SOL-USD'));
  assert.equal(sim.position.qty, '-500');
  assert.equal(sim.state().phase, 'holding');
  sim.equity = 98850;
  sim.intercept = ({ order }) => {
    if (order) return Response.json({ order: { status: 'rejected', reason: 'volume_cap' } });
  };
  assert.equal((await sim.tick()).reason, 'loss');
  sim.intercept = null;
  sim.restart();
  sim.equity = 100000;
  for (let i = 0; i < 2; i++) {
    assert.equal((await sim.tick()).action, 'exit');
    assert.equal(sim.orders.at(-1).side, 'buy');
    assert.equal(typeof sim.orders.at(-1).qty, 'string');
    assert.equal(Number(sim.orders.at(-1).qty), 250);
  }
  assert.equal(sim.position, null);
});

test('trailing floor is latched across restart and net includes the closing fee', async t => {
  const sim = fixture(t);
  for (let i = 0; i < 6; i++) await sim.tick();
  sim.equity = 100349;
  assert.equal((await sim.tick()).trailing, false);
  sim.equity = 100350;
  assert.equal((await sim.tick()).net, 300);
  sim.restart();
  sim.equity = 100250;
  assert.equal((await sim.tick()).reason, 'floor');
  assert.equal(sim.position, null);
});

test('flat after entry stops the round, then split two resets equity and permits fallback', async t => {
  const sim = fixture(t);
  await sim.tick();
  sim.position = null;
  sim.restart();
  assert.equal((await sim.tick()).action, 'stopped');
  sim.jump('23T00:00');
  assert.equal((await sim.tick()).action, 'wait');
  sim.jump('23T00:05');
  sim.equity = 102000;
  sim.moves = { BTCUSDT: 0.01, ETHUSDT: -0.05, SOLUSDT: 0.02 };
  assert.equal((await sim.tick()).action, 'no_signal');
  sim.jump('23T06:00');
  assert.equal((await sim.tick()).action, 'entry');
  assert.equal(sim.orders.length, 2);
  assert.equal(sim.orders[1].symbol, 'ETH-USD');
  assert.equal(sim.orders[1].side, 'sell');
  assert.equal(sim.orders[1].notional, '8500.00');
  assert.equal(sim.state().seq, 2);
});

test('round one skips late signals and starts closing by 23:50 even on Binance outage', async t => {
  const sim = fixture(t, '22T23:00');
  assert.equal((await sim.tick()).action, 'stopped');
  assert.equal(sim.orders.length, 0);
  sim.jump('22T23:49');
  sim.position = { symbol: 'ETH-USD', qty: '-2.12004' };
  sim.intercept = ({ pathname }) => pathname.includes('klines') && Response.json({}, { status: 503 });
  assert.equal((await sim.tick()).action, 'exit');
  assert.equal(sim.orders[0].side, 'buy');
  assert.equal(sim.orders[0].qty, '2.12004');
});

test('round two flattens before top-up and sells BTC next poll even after hitting 12 fills', async t => {
  const sim = fixture(t, '23T11:35');
  sim.position = { symbol: 'SOL-USD', qty: '100' };
  sim.fills = 10;
  assert.equal((await sim.tick()).action, 'exit');
  assert.equal((await sim.tick()).action, 'topup_buy');
  assert.equal(sim.orders[1].notional, '2000.00');
  assert.equal(sim.fills, 12);
  sim.restart();
  assert.equal((await sim.tick()).action, 'topup_sell');
  assert.equal(sim.orders[2].qty, '20');
  assert.equal(sim.position, null);
  assert.equal((await sim.tick()).action, 'fills_complete');
  assert.equal(sim.state().fillsComplete, true);
  assert.deepEqual(sim.orders.map(o => o.client_order_id), [1, 2, 3].map(i => orderTag('deadbeef', i)));
  sim.jump('23T12:00');
  assert.equal((await sim.tick()).exit, true);
  assert.equal(sim.orders.length, 3);
});

test('one-minute cap limits the first slice, lost response never reuses the reserved ID', async t => {
  const sim = fixture(t);
  sim.minuteVolume = 100;
  let reservation;
  sim.afterFill = () => {
    reservation = sim.state();
    throw new Error('lost reply');
  };
  assert.equal((await sim.tick()).action, 'skip_error');
  assert.equal(reservation.seq, 1);
  assert.equal(reservation.plan.sentCents, Math.round(Number(sim.orders[0].notional) * 100));
  sim.afterFill = null;
  sim.restart();
  assert.equal((await sim.tick()).action, 'entry');
  assert.equal(sim.orders[1].client_order_id, 'mf1.deadbeef.2');
  assert.ok(sim.orders.every(order => Number(order.notional) <= 1000));
  assert.equal(sim.state().plan.sentCents,
    sim.orders.reduce((sum, order) => sum + Math.round(Number(order.notional) * 100), 0));
});

test('HTTP 429 respects Retry-After and a single missing feed blocks the whole selection', async t => {
  const sim = fixture(t);
  sim.intercept = ({ pathname }) => pathname.endsWith('account') &&
    Response.json({}, { status: 429, headers: { 'Retry-After': '91' } });
  assert.equal((await sim.tick()).waitMs, 91000);
  sim.intercept = ({ url }) => url.includes('ETHUSDT') && Response.json({}, { status: 503 });
  assert.equal((await sim.tick()).action, 'skip_error');
  assert.equal(sim.orders.length, 0);
  sim.intercept = null;
  assert.equal((await sim.tick()).action, 'entry');
});

test('dry run substitutes simulated equity, emits the intent once and never writes state or POSTs', async t => {
  const sim = fixture(t, '22T18:00', { dryRun: true });
  sim.intercept = ({ pathname }) => pathname.startsWith('/v1/') && Response.json({}, { status: 401 });
  const step = await sim.tick();
  assert.equal(step.action, 'would_entry');
  assert.equal(step.exit, true);
  assert.equal(step.equity, 100000);
  assert.equal(step.signals.length, 3);
  assert.equal(sim.orders.length, 0);
  assert.ok(!existsSync(sim.stateFile));
  assert.ok(sim.logs.every(line => line.pid === process.pid && line.time));
  assert.ok(sim.logs.some(line => line.event === 'entry' && line.order.notional === '8333.33'));
});

test('requests that cross the round-one cutoff cannot place a late order', async t => {
  const sim = fixture(t, '22T22:59:58');
  sim.intercept = ({ url }) => {
    if (url.includes('interval=1m')) sim.jump('22T23:00');
  };
  assert.equal((await sim.tick()).action, 'clock_changed');
  assert.equal((await sim.tick()).action, 'stopped');
  assert.equal(sim.orders.length, 0);
});

test('a second split with no prior fills completes six round trips then stays flat', async t => {
  const sim = fixture(t, '23T11:35');
  for (let i = 0; i < 6; i++) {
    const buy = await sim.tick();
    assert.equal(buy.action, 'topup_buy');
    assert.equal(buy.waitMs, 60000);
    assert.equal((await sim.tick()).action, 'topup_sell');
    assert.equal(sim.position, null);
  }
  assert.equal((await sim.tick()).action, 'fills_complete');
  sim.restart();
  assert.equal((await sim.tick()).action, 'stopped');
  assert.equal(sim.orders.length, 12);
  assert.equal(sim.fills, 12);
});

test('a rate-limited POST preserves the target, consumes its tag and obeys HTTP-date Retry-After', async t => {
  const sim = fixture(t);
  sim.intercept = ({ order }) => order && Response.json({ error: 'rate_limited' }, {
    status: 429, headers: { 'Retry-After': new Date(sim.time + 12000).toUTCString() },
  });
  assert.equal((await sim.tick()).waitMs, 12000);
  assert.equal(sim.state().plan.sentCents, 0);
  sim.intercept = null;
  assert.equal((await sim.tick()).action, 'entry');
  assert.equal(sim.orders[1].notional, sim.orders[0].notional);
  assert.equal(sim.orders[1].client_order_id, 'mf1.deadbeef.2');
});

test('a short left at the split is covered before a new round can begin', async t => {
  const sim = fixture(t, '22T18:00');
  sim.moves.ETHUSDT = -3;
  await sim.tick();
  sim.jump('23T00:06');
  sim.restart();
  assert.equal((await sim.tick()).reason, 'previous_split');
  assert.equal(sim.position, null);
  assert.equal((await sim.tick()).round, 2);
  assert.equal(sim.state().round, 2);
  assert.equal(sim.orders.at(-1).client_order_id, 'mf1.deadbeef.3');
});

test('missing credentials, malformed commit and bad poll intervals fail before startup', () => {
  const valid = { apiKey: 'dummy', commit8: 'deadbeef', dryRun: true };
  assert.throws(() => createBot({ ...valid, apiKey: '' }), /CT_API_KEY/);
  assert.throws(() => createBot({ ...valid, commit8: 'abcdefgh' }), /RACE_COMMIT8/);
  assert.throws(() => createBot({ ...valid, pollSec: 0 }), /POLL_SEC/);
});
