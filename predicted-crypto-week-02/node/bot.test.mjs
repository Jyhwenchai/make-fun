import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { after, mock } from 'node:test';

import {
  adverseMove,
  amplitude,
  coinDirection,
  createBot,
  ema,
  evaluateSignal,
  formatQty,
  normalizeQtyText,
  parsePositions,
  planLeg,
  RACE_OPEN_MS,
  REJECT_COOLDOWN_MS,
  SYMBOLS,
  trailingDecision,
} from './bot.mjs';
import { apiJson as bindApiJson } from './bind.mjs';
import { orderOutcome } from './venue.mjs';

// A missing injection must fail locally, even if the host has credentials.
const network = mock.method(globalThis, 'fetch', () => assert.fail('Unexpected network request'));
after(() => assert.equal(network.mock.callCount(), 0));
const mockToken = randomUUID();
const testRoot = mkdtempSync(join(tmpdir(), 'northstar-crypto-'));
const caseDir = () => mkdtempSync(join(testRoot, 'case-'));
after(() => rmSync(testRoot, { recursive: true, force: true }));

const silent = { log() {}, warn() {}, error() {} };
const DAY = '2026-12-29';
const T0 = Date.parse(`${DAY}T10:00:00Z`);
const DEADLINE = Date.parse('2027-01-04T21:54:00Z');

const respond = (obj, ok = true, status = 200) => ({
  ok,
  status,
  text: async () => JSON.stringify(obj),
});

function closes(start, stepPct, n = 30) {
  const out = [];
  let p = start;
  for (let i = 0; i < n; i += 1) {
    out.push(p);
    p *= 1 + stepPct;
  }
  return out;
}

function rangeCandles(price, halfPct) {
  return Array.from({ length: 16 }, (_, i) => ({
    t: T0 - (16 - i) * 900_000,
    h: String(price * (1 + halfPct)),
    l: String(price * (1 - halfPct)),
    c: String(price),
  }));
}

/** Mock world: predicted.gg account/positions/orders + Hyperliquid info. */
function makeWorld() {
  const world = {
    equity: 10_000,
    positions: new Map(), // symbol -> signed qty
    orders: [],
    lookups: [],
    orderHistory: [],
    mids: { BTC: 94_000, ETH: 3_100 },
    closes1h: { BTC: closes(90_000, 0.0015), ETH: closes(3_000, 0.0015) },
    candles15m: { BTC: rangeCandles(94_000, 0.004), ETH: rangeCandles(3_100, 0.004) },
    failOrders: false,
    failHyperliquid: false,
    failSellOnce: false,
    orderStatus: 'filled',
    unclosedClose: null,
  };
  world.mids.BTC = world.closes1h.BTC.at(-1) * 1.001;
  world.mids.ETH = world.closes1h.ETH.at(-1) * 1.001;
  world.candles15m.BTC = rangeCandles(world.mids.BTC, 0.004);
  world.candles15m.ETH = rangeCandles(world.mids.ETH, 0.004);

  world.fetchFn = async (url, init = {}) => {
    if (String(url).includes('hyperliquid')) {
      if (world.failHyperliquid) return respond({ error: 'down' }, false, 503);
      const body = JSON.parse(init.body);
      if (body.type === 'allMids') {
        return respond(Object.fromEntries(Object.entries(world.mids).map(([k, v]) => [k, String(v)])));
      }
      if (body.type === 'candleSnapshot') {
        const { coin, interval, endTime } = body.req;
        if (interval === '1h') {
          const currentHour = Math.floor(endTime / 3600_000) * 3600_000;
          const bars = world.closes1h[coin].map((c, i) => ({
            t: currentHour - (world.closes1h[coin].length - i) * 3600_000,
            c: String(c),
            h: String(c),
            l: String(c),
          }));
          if (world.unclosedClose) {
            // The still-forming current-hour bar Hyperliquid also returns.
            bars.push({ t: currentHour, c: String(world.unclosedClose), h: String(world.unclosedClose), l: String(world.unclosedClose) });
          }
          return respond(bars);
        }
        const shift = Math.floor(endTime / 900_000) * 900_000 - T0;
        return respond(world.candles15m[coin].map((bar) => ({ ...bar, t: bar.t + shift })));
      }
      return respond({}, false, 400);
    }
    if (String(url).endsWith('/v1/account')) return respond({ equity: world.equity });
    if (String(url).includes('/v1/orders?')) {
      world.lookups.push({ method: init.method, id: new URL(url).searchParams.get('client_order_id') });
      return respond({ items: world.orderHistory });
    }
    if (String(url).endsWith('/v1/positions')) {
      return respond({
        items: [...world.positions.entries()]
          .filter(([, q]) => q !== 0)
          .map(([symbol, qty]) => ({ symbol, qty: String(qty) })),
      });
    }
    if (String(url).endsWith('/v1/orders')) {
      if (world.failOrders) return respond({ error: 'refused' }, false, 400);
      const order = JSON.parse(init.body);
      if (world.failSellOnce && order.side === 'sell') {
        world.failSellOnce = false;
        return respond({ error: 'refused' }, false, 400);
      }
      world.orders.push(order);
      if (world.orderStatus !== 'filled') {
        const id = `ord${world.orders.length}`;
        return respond({ order: { id, ...order, status: world.orderStatus, filled_qty: '0' }, receipt: { order_id: id } });
      }
      const qty = Number(order.qty) * (order.side === 'buy' ? 1 : -1);
      const next = (world.positions.get(order.symbol) ?? 0) + qty;
      if (Math.abs(next) < 1e-12) world.positions.delete(order.symbol);
      else world.positions.set(order.symbol, next);
      const id = `ord${world.orders.length}`;
      return respond({ order: { id, ...order, status: 'filled', filled_qty: order.qty }, receipt: { order_id: id } });
    }
    return respond({}, false, 404);
  };
  return world;
}

function makeBot(world, { now = T0, nowFn, seedState = null, env = {}, statePath, logger = silent } = {}) {
  statePath ??= join(caseDir(), 'bot-state.json');
  if (seedState) writeFileSync(statePath, JSON.stringify(seedState));
  const clock = { now };
  const bot = createBot({
    env: { CT_API_KEY: mockToken, COMMIT8: 'abcd1234', BOT_STATE_PATH: statePath, ...env },
    fetchFn: world.fetchFn,
    nowFn: nowFn ?? (() => clock.now),
    logger,
  });
  return { bot, clock, statePath };
}

function seededHolding(overrides = {}) {
  return {
    version: 1,
    seq: T0,
    fills: 6,
    dayKey: DAY,
    dayStartEquity: 10_000,
    tradedDay: DAY,
    lockedDay: null,
    peakDayPnl: null,
    trailingActive: false,
    entries: {
      [SYMBOLS.BTC]: { direction: 1, entryPrice: 94_000, dayKey: overrides.dayKey ?? DAY, closing: false },
      [SYMBOLS.ETH]: { direction: 1, entryPrice: 3_100, dayKey: overrides.dayKey ?? DAY, closing: false },
    },
    exitLock: null,
    retryAfterMs: 0,
    topups: 0,
    lastTickAt: null,
    ...overrides,
  };
}

// ---------- pure helpers ----------

test('ema and coinDirection follow trend, reject flat data', () => {
  assert.equal(ema([1, 2, 3], 20), null);
  const up = closes(100, 0.002);
  assert.ok(ema(up, 20) < up.at(-1));
  assert.equal(coinDirection({ price: up.at(-1) * 1.001, closes1h: up }), 1);
  const down = closes(100, -0.002);
  assert.equal(coinDirection({ price: down.at(-1) * 0.999, closes1h: down }), -1);
  const flat = closes(100, 0);
  assert.equal(coinDirection({ price: 100, closes1h: flat }), 0);
  assert.equal(coinDirection({ price: 100.25, closes1h: flat }), 1);
  assert.equal(coinDirection({ price: 99.75, closes1h: flat }), -1);
});

test('amplitude gate measures 4h range against price', () => {
  assert.ok(Math.abs(amplitude(rangeCandles(100, 0.004), 100) - 0.008) < 1e-9);
  assert.equal(amplitude([], 100), 0);
});

test('evaluateSignal needs BTC+ETH agreement and amplitude', () => {
  const up = (start) => ({
    price: closes(start, 0.0015).at(-1) * 1.001,
    closes1h: closes(start, 0.0015),
    candles15m: rangeCandles(start, 0.004),
  });
  const both = evaluateSignal({ BTC: up(90_000), ETH: up(3_000) });
  assert.equal(both.direction, 1);
  assert.deepEqual(both.legs.map((l) => l.frac), [0.18, 0.12]);

  const ethQuiet = up(3_000);
  ethQuiet.candles15m = rangeCandles(3_000, 0.001); // 0.2% range, below gate
  assert.equal(evaluateSignal({ BTC: up(90_000), ETH: ethQuiet }), null);

  const btcQuiet = up(90_000);
  btcQuiet.candles15m = rangeCandles(90_000, 0.001);
  assert.equal(evaluateSignal({ BTC: btcQuiet, ETH: up(3_000) }), null);

  const ethDown = {
    price: closes(3_000, -0.0015).at(-1) * 0.999,
    closes1h: closes(3_000, -0.0015),
    candles15m: rangeCandles(3_000, 0.004),
  };
  assert.equal(evaluateSignal({ BTC: up(90_000), ETH: ethDown }), null);
});

test('trailing lock arms at +120, floors at +80, trails $50', () => {
  assert.equal(trailingDecision(119, null, false).active, false);
  const armed = trailingDecision(120, null, false);
  assert.equal(armed.active, true);
  assert.equal(armed.exit, false);
  assert.equal(trailingDecision(85, 120, true).exit, false);
  assert.equal(trailingDecision(80, 120, true).exit, true);
  assert.equal(trailingDecision(151, 200, true).exit, false);
  assert.equal(trailingDecision(150, 200, true).exit, true);
});

test('adverseMove is sign-aware at 1.2%', () => {
  assert.equal(adverseMove(1, 100, 98.9), false);
  assert.equal(adverseMove(1, 100, 98.8), true);
  assert.equal(adverseMove(-1, 100, 101.1), false);
  assert.equal(adverseMove(-1, 100, 101.2), true);
});

test('sizing respects 30% total / 18% single and splits in 3', () => {
  const btc = planLeg(10_000, 0.18, 90_000);
  assert.equal(btc.notional, 1800);
  assert.equal(btc.subOrders, 3);
  assert.ok(Number(btc.subQty) * 90_000 * 3 <= 1800);
  assert.equal(formatQty(0.0066666), '0.006666');
  assert.equal(formatQty(0), '0');
});

// ---------- bot ticks with mocked venue ----------

test('entry: dual-coin long, 3 sub-orders each, tagged, persisted, no duplicate', async () => {
  const world = makeWorld();
  const { bot, statePath } = makeBot(world);
  await bot.tick();
  assert.equal(world.orders.length, 6);
  assert.deepEqual(
    world.orders.map((o) => o.symbol),
    [SYMBOLS.BTC, SYMBOLS.BTC, SYMBOLS.BTC, SYMBOLS.ETH, SYMBOLS.ETH, SYMBOLS.ETH],
  );
  assert.ok(world.orders.every((o) => o.side === 'buy' && o.asset_class === 'crypto' && o.type === 'market'));
  const ids = world.orders.map((o) => o.client_order_id);
  assert.ok(ids.every((id) => /^mf1\.abcd1234\.\d+$/.test(id)));
  assert.equal(new Set(ids).size, 6);
  const btcNotional = world.orders.slice(0, 3).reduce((a, o) => a + Number(o.qty) * world.mids.BTC, 0);
  const ethNotional = world.orders.slice(3).reduce((a, o) => a + Number(o.qty) * world.mids.ETH, 0);
  assert.ok(btcNotional <= 1800 && btcNotional > 1700, `btc notional ${btcNotional}`);
  assert.ok(ethNotional <= 1200 && ethNotional > 1100, `eth notional ${ethNotional}`);

  const saved = JSON.parse(readFileSync(statePath, 'utf8'));
  assert.equal(saved.tradedDay, DAY);
  assert.equal(saved.fills, 6);

  // Holding: further ticks place nothing, and a restarted bot does not re-enter.
  await bot.tick();
  assert.equal(world.orders.length, 6);
  const restarted = createBot({
    env: { CT_API_KEY: mockToken, COMMIT8: 'abcd1234', BOT_STATE_PATH: statePath },
    fetchFn: world.fetchFn,
    nowFn: () => T0,
    logger: silent,
  });
  await restarted.tick();
  assert.equal(world.orders.length, 6);
});

test('short entry when both coins trend down, closes buy back exact qty', async () => {
  const world = makeWorld();
  world.closes1h = { BTC: closes(95_000, -0.0015), ETH: closes(3_200, -0.0015) };
  world.mids.BTC = world.closes1h.BTC.at(-1) * 0.999;
  world.mids.ETH = world.closes1h.ETH.at(-1) * 0.999;
  world.candles15m = { BTC: rangeCandles(world.mids.BTC, 0.004), ETH: rangeCandles(world.mids.ETH, 0.004) };
  const { bot } = makeBot(world);
  await bot.tick();
  assert.equal(world.orders.length, 6);
  assert.ok(world.orders.every((o) => o.side === 'sell'));
  assert.ok(world.positions.get(SYMBOLS.BTC) < 0);

  world.equity = 9_760; // day PnL -240: hard stop
  await bot.tick();
  const closesOrders = world.orders.slice(6);
  assert.equal(closesOrders.length, 2);
  assert.ok(closesOrders.every((o) => o.side === 'buy' && Number(o.qty) > 0));
  assert.equal(world.positions.size, 0);
});

test('no entry when amplitude gate fails or coins disagree', async () => {
  const quiet = makeWorld();
  quiet.candles15m = { BTC: rangeCandles(quiet.mids.BTC, 0.001), ETH: rangeCandles(quiet.mids.ETH, 0.001) };
  const a = makeBot(quiet);
  await a.bot.tick();
  assert.equal(quiet.orders.length, 0);
  assert.equal(a.bot.state.tradedDay, null);

  const split = makeWorld();
  split.closes1h.ETH = closes(3_200, -0.0015);
  split.mids.ETH = split.closes1h.ETH.at(-1) * 0.999;
  const b = makeBot(split);
  await b.bot.tick();
  assert.equal(split.orders.length, 0);
});

test('trailing lock closes all and locks the day against re-entry', async () => {
  const world = makeWorld();
  world.positions.set(SYMBOLS.BTC, 0.02);
  world.positions.set(SYMBOLS.ETH, 0.4);
  world.mids.BTC = 94_000;
  world.mids.ETH = 3_100;
  const { bot } = makeBot(world, { seedState: seededHolding() });

  world.equity = 10_150; // +150: arms trailing, peak 150, trigger 100
  await bot.tick();
  assert.equal(world.orders.length, 0);
  assert.equal(bot.state.trailingActive, true);

  world.equity = 10_095; // +95 <= trigger 100: exit all
  await bot.tick();
  assert.equal(world.orders.length, 2);
  assert.ok(world.orders.every((o) => o.side === 'sell'));
  assert.deepEqual(world.orders.map((o) => o.qty).sort(), ['0.02', '0.4']);
  assert.equal(world.positions.size, 0);
  assert.equal(bot.state.lockedDay, DAY);

  // Signal is still long, but the day is locked: no re-entry.
  world.mids.BTC = world.closes1h.BTC.at(-1) * 1.001;
  world.mids.ETH = world.closes1h.ETH.at(-1) * 1.001;
  await bot.tick();
  assert.equal(world.orders.length, 2);
});

test('take profit +300 and stop loss -200 close everything', async () => {
  for (const equity of [10_300, 9_800]) {
    const world = makeWorld();
    world.positions.set(SYMBOLS.BTC, 0.02);
    world.positions.set(SYMBOLS.ETH, 0.4);
    const { bot } = makeBot(world, { seedState: seededHolding() });
    world.equity = equity;
    await bot.tick();
    assert.equal(world.orders.length, 2, `equity ${equity}`);
    assert.equal(world.positions.size, 0);
  }
});

test('the hard stop holds at -199.99 and exits at exactly -200', async () => {
  const world = makeWorld();
  world.positions.set(SYMBOLS.BTC, 0.02);
  world.positions.set(SYMBOLS.ETH, 0.4);
  const { bot } = makeBot(world, { seedState: seededHolding() });
  world.equity = 9_800.01;
  await bot.tick();
  assert.deepEqual(world.orders, []);
  assert.equal(bot.state.exitLock, null);
  world.equity = 9_800;
  await bot.tick();
  assert.deepEqual(world.orders.map((o) => o.side), ['sell', 'sell']);
  assert.equal(world.positions.size, 0);
});

test('lockedDay alone blocks an otherwise valid core signal', async () => {
  const world = makeWorld();
  const { bot } = makeBot(world, {
    seedState: seededHolding({ entries: {}, tradedDay: null, lockedDay: DAY }),
  });
  await bot.tick();
  assert.equal(bot.state.tradedDay, null);
  assert.equal(bot.state.exitLock, null);
  assert.deepEqual(world.orders, []);
});

test('single coin adverse 1.2% closes only that coin', async () => {
  const world = makeWorld();
  world.positions.set(SYMBOLS.BTC, 0.02);
  world.positions.set(SYMBOLS.ETH, 0.4);
  world.mids.BTC = 94_000 * 0.986; // -1.4% vs entry
  world.mids.ETH = 3_100;
  const { bot } = makeBot(world, { seedState: seededHolding() });
  await bot.tick();
  assert.equal(world.orders.length, 1);
  assert.equal(world.orders[0].symbol, SYMBOLS.BTC);
  assert.equal(world.orders[0].side, 'sell');
  assert.ok(world.positions.has(SYMBOLS.ETH));
  await bot.tick();
  assert.equal(world.orders.length, 1); // no re-entry while ETH still held
});

test('deadline-2h and day-close force-close regardless of PnL', async () => {
  const deadlineWorld = makeWorld();
  deadlineWorld.positions.set(SYMBOLS.BTC, 0.02);
  const a = makeBot(deadlineWorld, {
    now: DEADLINE - 60 * 60_000,
    seedState: seededHolding({ dayKey: '2027-01-04', tradedDay: '2027-01-04' }),
  });
  deadlineWorld.equity = 10_010;
  await a.bot.tick();
  assert.equal(deadlineWorld.orders.length, 1);
  assert.equal(deadlineWorld.positions.size, 0);

  const dayWorld = makeWorld();
  dayWorld.positions.set(SYMBOLS.ETH, 0.4);
  const b = makeBot(dayWorld, { now: Date.parse(`${DAY}T23:35:00Z`), seedState: seededHolding() });
  await b.bot.tick();
  assert.equal(dayWorld.orders.length, 1);
  assert.equal(dayWorld.positions.size, 0);
});

test('exit failure is retried next tick even if PnL recovers', async () => {
  const world = makeWorld();
  world.positions.set(SYMBOLS.BTC, 0.02);
  const { bot } = makeBot(world, { seedState: seededHolding() });
  world.equity = 9_770; // stop-loss trigger
  world.failOrders = true;
  await bot.tick();
  assert.equal(world.positions.size, 1);
  assert.equal(bot.state.exitLock.reason, 'stop-loss');
  world.failOrders = false;
  world.equity = 10_050; // recovered, but exitLock must still close
  await bot.tick();
  assert.equal(world.positions.size, 0);
  assert.equal(bot.state.lockedDay, DAY);
});

test('a reversed leg triggers a durable emergency flatten, including during a single-leg stop retry', async () => {
  for (const path of ['ordinary', 'closing', 'exitLock']) {
    const world = makeWorld();
    world.positions.set(SYMBOLS.BTC, 0.02);
    world.positions.set(SYMBOLS.ETH, 0.4);
    const { bot, statePath } = makeBot(world, { seedState: seededHolding() });
    world.failOrders = true;
    if (path === 'closing') {
      world.mids.BTC = 91_000;
      await bot.tick();
      assert.equal(bot.state.entries[SYMBOLS.BTC].closing, true);
      assert.equal(bot.state.exitLock, null);
    } else if (path === 'exitLock') {
      world.equity = 9_800;
      await bot.tick();
      assert.equal(bot.state.exitLock.reason, 'stop-loss');
    }
    world.equity = 10_000;
    world.failHyperliquid = true;
    world.positions.set(SYMBOLS.BTC, -0.007);
    await makeBot(world, { statePath }).bot.tick();
    const saved = JSON.parse(readFileSync(statePath));
    assert.equal(saved.exitLock.reason, 'direction-flip', path);
    assert.equal(saved.entries[SYMBOLS.BTC].direction, 1);
    assert.equal(saved.entries[SYMBOLS.BTC].closing, path === 'closing');
    assert.equal(saved.lockedDay, DAY);
    world.failOrders = false;
    const restarted = makeBot(world, { statePath }).bot;
    await restarted.tick();
    assert.deepEqual(world.orders.map((o) => [o.symbol, o.side, o.qty]), [
      [SYMBOLS.BTC, 'buy', '0.007'], [SYMBOLS.ETH, 'sell', '0.4'],
    ]);
    assert.equal(world.positions.size, 0);
    assert.equal(restarted.state.exitLock, null);
  }
});

test('a lost close response and a stale position after restart cannot replay the close', async () => {
  const world = makeWorld();
  world.positions.set(SYMBOLS.BTC, 0.02);
  world.equity = 9_790;
  const fetch = world.fetchFn;
  let stale = true;
  let before;
  world.fetchFn = async (url, init) => {
    if (url.endsWith('/positions') && world.orders.length && stale) {
      return respond([{ symbol: SYMBOLS.BTC, qty: '0.02' }]);
    }
    if (url.endsWith('/orders')) {
      before = JSON.parse(readFileSync(statePath)).pendingCloses[SYMBOLS.BTC];
      await fetch(url, init);
      throw new Error('lost receipt');
    }
    return fetch(url, init);
  };
  const { bot, statePath } = makeBot(world, { seedState: seededHolding() });
  await bot.tick();
  const [sell] = world.orders;
  assert.equal(before.clientOrderId, sell.client_order_id);
  assert.equal(before.side, 'sell');
  assert.equal(before.qty, '0.02');
  assert.equal(world.positions.size, 0);
  const restarted = makeBot(world, { statePath }).bot;
  await restarted.tick();
  assert.equal(world.orders.length, 1);
  assert.equal(restarted.state.fills, 6);
  world.orderHistory.push({ ...sell, id: 'ord1', status: 'filled', filled_qty: sell.qty });
  await restarted.tick();
  assert.equal(restarted.state.fills, 7);
  assert.equal(world.orders.length, 1);
  assert.equal(restarted.state.exitLock.reason, 'stop-loss');
  stale = false;
  await restarted.tick();
  assert.equal(restarted.state.exitLock, null);
  assert.deepEqual(restarted.state.pendingCloses, {});
  assert.equal(world.positions.size, 0);
});

test('after one leg closes, a restart retries only the refused residual leg', async () => {
  const world = makeWorld();
  world.positions.set(SYMBOLS.BTC, 0.02);
  world.positions.set(SYMBOLS.ETH, 0.4);
  world.equity = 9_800;
  const fetch = world.fetchFn;
  world.fetchFn = (url, init) => url.endsWith('/orders') && JSON.parse(init.body).symbol === SYMBOLS.ETH
    ? respond({}, false, 422) : fetch(url, init);
  const { bot, statePath } = makeBot(world, { seedState: seededHolding() });
  await bot.tick();
  assert.equal(bot.state.exitLock.reason, 'stop-loss');
  assert.deepEqual([...world.positions.keys()], [SYMBOLS.ETH]);
  world.fetchFn = fetch;
  world.equity = 10_000;
  await makeBot(world, { statePath }).bot.tick();
  assert.deepEqual(world.orders.map((o) => o.symbol), [SYMBOLS.BTC, SYMBOLS.ETH]);
  assert.equal(world.positions.size, 0);
});

test('fills top-up round-trips near deadline when fills < 12', async () => {
  const world = makeWorld();
  const { bot } = makeBot(world, {
    now: DEADLINE - 3_600_000,
    seedState: seededHolding({ dayKey: '2027-01-04', tradedDay: '2027-01-04', entries: {}, fills: 8 }),
  });
  await bot.tick();
  assert.equal(world.orders.length, 2);
  assert.deepEqual(world.orders.map((o) => o.side), ['buy', 'sell']);
  assert.ok(world.orders.every((o) => o.symbol === SYMBOLS.BTC && /^mf1\.abcd1234\.\d+$/.test(o.client_order_id)));
  assert.equal(world.positions.size, 0);
  assert.equal(bot.state.fills, 10);
  await bot.tick();
  assert.equal(bot.state.fills, 12);
  await bot.tick();
  assert.equal(world.orders.length, 4); // target reached: no more churn
});

test('Hyperliquid outage still runs dollar exits', async () => {
  const world = makeWorld();
  world.positions.set(SYMBOLS.BTC, 0.02);
  world.failHyperliquid = true;
  const { bot } = makeBot(world, { seedState: seededHolding() });
  world.equity = 9_700;
  await bot.tick();
  assert.equal(world.positions.size, 0);
});

test('config validation: COMMIT8 and API key required', () => {
  const world = makeWorld();
  assert.throws(
    () => createBot({ env: { CT_API_KEY: mockToken, COMMIT8: 'xyz' }, fetchFn: world.fetchFn, logger: silent }),
    /COMMIT8/,
  );
  assert.throws(
    () => createBot({ env: { COMMIT8: 'abcd1234' }, fetchFn: world.fetchFn, logger: silent }),
    /CT_API_KEY/,
  );
});

// ---------- restarts, cutoffs and transport faults ----------

test('exitLock survives UTC midnight until flat', async () => {
  const world = makeWorld();
  world.positions.set(SYMBOLS.BTC, 0.02);
  const { bot } = makeBot(world, {
    now: Date.parse('2026-12-30T00:10:00Z'),
    seedState: seededHolding({ entries: {}, exitLock: { dayKey: DAY, reason: 'day-close' } }),
  });
  await bot.tick(); // day PnL reset to 0, but the failed day-close must retry
  assert.equal(world.orders.length, 1);
  assert.equal(world.orders[0].side, 'sell');
  assert.equal(world.positions.size, 0);
  assert.equal(bot.state.exitLock, null);
});

test('inside the last two hours only a small round-trip is allowed while fills < 12', async () => {
  for (const fills of [9, 10, 11, 12, 15]) {
    const world = makeWorld();
    const { bot } = makeBot(world, { now: DEADLINE - 3_600_000, env: { KNOWN_FILLS: String(fills) } });
    await bot.tick();
    assert.equal(world.orders.length, fills < 12 ? 2 : 0);
    assert.ok(world.orders.every((o) => o.symbol === SYMBOLS.BTC && Number(o.qty) * world.mids.BTC <= 200));
    assert.equal(world.positions.size, 0);
  }
});

test('a small account caps each top-up at 2% of equity, below the $200 ceiling', async () => {
  const world = makeWorld();
  world.equity = 1_000;
  await makeBot(world, { now: DEADLINE - 3_600_000 }).bot.tick();
  assert.deepEqual(world.orders.map((o) => o.side), ['buy', 'sell']);
  const notional = Number(world.orders[0].qty) * world.mids.BTC;
  assert.ok(notional > 19.9 && notional <= 20, String(notional));
});

test('top-up sell failure sets exitLock and closes next tick', async () => {
  const world = makeWorld();
  world.failSellOnce = true;
  const { bot } = makeBot(world, {
    now: DEADLINE - 3_600_000,
    seedState: seededHolding({ dayKey: '2027-01-04', tradedDay: '2027-01-04', entries: {}, fills: 8 }),
  });
  await bot.tick();
  assert.equal(world.positions.size, 1); // bought, sell refused
  assert.equal(bot.state.exitLock.reason, 'topup-close');
  await bot.tick();
  assert.equal(world.positions.size, 0);
  assert.equal(bot.state.exitLock, null);
});

test('parsePositions handles side-short, top-level array, scientific qty, whitelist', () => {
  const parsed = parsePositions([
    { symbol: SYMBOLS.BTC, side: 'short', qty: '0.02' },
    { symbol: SYMBOLS.ETH, qty: '5e-7' },
    { symbol: 'BTC-USD', qty: '0.5' },
  ]);
  assert.equal(parsed.get(SYMBOLS.BTC).qty, -0.02);
  assert.equal(parsed.get(SYMBOLS.BTC).managed, true);
  assert.equal(parsed.get(SYMBOLS.ETH).qtyText, '0.0000005');
  assert.equal(parsed.get('BTC-USD').managed, false);
  assert.equal(normalizeQtyText('-1.2300'), '1.2300');
  assert.equal(normalizeQtyText('1e-5'), '0.00001');
});

test('rejected order status does not count as a fill', async () => {
  const world = makeWorld();
  world.orderStatus = 'rejected';
  const { bot } = makeBot(world);
  await bot.tick();
  assert.equal(world.orders.length, 1); // entry stops at first failed sub-order
  assert.equal(bot.state.fills, 0);
  assert.equal(world.positions.size, 0);
});

test('unclosed hourly bar does not distort the signal', async () => {
  const world = makeWorld();
  world.unclosedClose = world.mids.BTC * 0.9; // forming bar crashing: ignored
  const { bot } = makeBot(world);
  await bot.tick();
  assert.equal(world.orders.length, 6);
});

test('amplitude ignores missing lows instead of faking a huge range', () => {
  const candles = rangeCandles(100, 0.001);
  candles[3] = { t: 0, h: '100.1', l: null };
  assert.ok(amplitude(candles, 100) < 0.006);
});

test('adopted position backfills entryPrice for the adverse stop', async () => {
  const world = makeWorld();
  world.positions.set(SYMBOLS.BTC, 0.02);
  world.mids.BTC = 94_000;
  const seed = seededHolding();
  seed.entries[SYMBOLS.BTC].entryPrice = null;
  delete seed.entries[SYMBOLS.ETH];
  const { bot } = makeBot(world, { seedState: seed });
  await bot.tick();
  assert.equal(bot.state.entries[SYMBOLS.BTC].entryPrice, 94_000);
});

test('corrupt state file fails closed', () => {
  const world = makeWorld();
  const dir = caseDir();
  const statePath = join(dir, 'bot-state.json');
  writeFileSync(statePath, '{not json');
  assert.throws(
    () =>
      createBot({
        env: { CT_API_KEY: mockToken, COMMIT8: 'abcd1234', BOT_STATE_PATH: statePath },
        fetchFn: world.fetchFn,
        logger: silent,
      }),
    /corrupt/,
  );
});

test('single-instance lock blocks a second live bot, stale lock is taken over', async () => {
  const world = makeWorld();
  const { bot, statePath } = makeBot(world, { env: { ONCE: '1' } });
  writeFileSync(`${statePath}.lock`, String(process.pid));
  await assert.rejects(bot.start(), /Another bot instance/);
  writeFileSync(`${statePath}.lock`, '2147483647'); // stale
  await bot.start(); // ONCE tick, then releases
  assert.throws(() => readFileSync(`${statePath}.lock`, 'utf8'), /ENOENT/);
});

test('the reclaim guard is recoverable only for a dead PID', async () => {
  const world = makeWorld();
  const { bot, statePath } = makeBot(world, { env: { ONCE: '1' } });
  const lock = `${statePath}.lock`;
  const guard = `${lock}.reclaim.lock`;
  writeFileSync(lock, '2147483647');
  for (const pid of [String(process.pid), 'unreadable', '0']) {
    writeFileSync(guard, pid);
    await assert.rejects(bot.start(), /lock/i);
    assert.equal(readFileSync(guard, 'utf8'), pid);
    assert.equal(readFileSync(lock, 'utf8'), '2147483647');
    assert.equal(world.orders.length, 0);
  }
  writeFileSync(guard, '2147483646');
  await bot.start();
  assert.equal(world.orders.length, 6);
  assert.equal(existsSync(lock), false);
  assert.equal(existsSync(guard), false);
});

test('unknown or ambiguous position data never means flat', async () => {
  const btc = { symbol: SYMBOLS.BTC, qty: '0.01' };
  for (const payload of [
    {}, { items: null }, { positions: {} }, { items: [], has_more: true },
    { items: [], next_cursor: 'more' }, [null], [{ qty: 1 }],
    [{ symbol: SYMBOLS.BTC }], [{ ...btc, qty: '' }], [{ ...btc, qty: 'bad' }],
    [{ ...btc, qty: true }], [btc, btc], [{ ...btc, qty: '-1', side: 'long' }],
  ]) {
    assert.throws(() => parsePositions(payload), /position/i, JSON.stringify(payload));
  }
  assert.equal(parsePositions({ positions: [{ ...btc, qty: '0' }] }).size, 0);

  const world = makeWorld();
  const fetch = world.fetchFn;
  world.fetchFn = (url, init) => url.endsWith('/positions') ? respond({}) : fetch(url, init);
  const { bot } = makeBot(world);
  await assert.rejects(bot.tick(), /position/i);
  assert.equal(world.orders.length, 0);
});

test('a bad verification response cannot release an exit lock', async () => {
  const world = makeWorld();
  world.positions.set(SYMBOLS.BTC, 0.02);
  world.equity = 9700;
  const fetch = world.fetchFn;
  world.fetchFn = (url, init) => url.endsWith('/positions') && world.orders.length ? respond({}) : fetch(url, init);
  const { bot, statePath } = makeBot(world, { seedState: seededHolding() });
  await bot.tick();
  assert.equal(JSON.parse(readFileSync(statePath)).exitLock.reason, 'stop-loss');
});

test('spot or conflicting instrument metadata blocks entry and is never traded', async () => {
  for (const position of [
    { symbol: 'BTC-USD' },
    { symbol: SYMBOLS.BTC, instrument_type: 'spot' },
    { symbol: SYMBOLS.ETH, asset_class: 'equity' },
  ]) {
    const world = makeWorld();
    const fetch = world.fetchFn;
    world.fetchFn = (url, init) => url.endsWith('/positions')
      ? respond({ items: [{ ...position, qty: '0.1' }] }) : fetch(url, init);
    const { bot } = makeBot(world, { now: DEADLINE - 3600_000 });
    await bot.tick();
    assert.deepEqual(world.orders, []);
  }
});

test('closing tiny scientific quantities never rounds them up or down', async () => {
  const world = makeWorld();
  world.positions.set(SYMBOLS.BTC, -9.99e-9);
  const { bot } = makeBot(world, { now: DEADLINE - 3600_000 });
  await bot.tick();
  assert.equal(world.orders[0].side, 'buy');
  assert.equal(world.orders[0].qty, '0.00000000999');
  assert.equal(normalizeQtyText('1.234567890123e-5'), '0.00001234567890123');
});

test('an acknowledgement without evidence of execution stops the entry and counts no fills', async () => {
  for (const reply of [
    {}, { order: {} }, { order: { status: 'accepted' } }, { order: { status: 'pending' } },
    { order: { filled_qty: '0' } }, { order: { status: 'filled', filled_qty: 'garbage' } },
    { order: { status: 'filled', instrument_type: 'spot' } },
    { order: { status: 'filled', client_order_id: 'another-order' } },
    { order: { status: 'filled' }, receipt: { client_order_id: 'another-order' } },
  ]) {
    const world = makeWorld();
    const fetch = world.fetchFn;
    world.fetchFn = (url, init) => {
      if (!url.endsWith('/orders')) return fetch(url, init);
      world.orders.push(JSON.parse(init.body));
      return respond(reply);
    };
    const { bot } = makeBot(world);
    await bot.tick();
    assert.equal(world.orders.length, 1, JSON.stringify(reply));
    assert.equal(bot.state.fills, 0);
    assert.equal(bot.state.tradedDay, DAY);
  }
});

test('fill evidence must correlate by client ID or explicit full execution at the requested size', () => {
  const request = { client_order_id: 'mf1.abcd1234.42', symbol: SYMBOLS.BTC, side: 'buy', qty: '0.01' };
  const filled = { status: 'filled', id: 'first' };
  const client = { client_order_id: request.client_order_id };
  const outcome = (order, receipt) => orderOutcome({ order, receipt }, request);
  assert.equal(outcome(filled), 'unknown');
  assert.equal(outcome({ ...filled, ...client }), 'filled');
  assert.equal(outcome(filled, { ...client, order_id: 'first' }), 'filled');
  assert.equal(outcome({ ...filled, filled_qty: '0.0100' }), 'filled');
  assert.equal(outcome({ ...filled, filled_qty: '0.005' }), 'unknown');
  assert.equal(outcome({ ...filled, ...client, filled_qty: '0.011' }), 'unknown');
  assert.equal(outcome({ ...filled, ...client, filled_qty: request.qty }, { order_id: 'second' }), 'unknown');
  assert.equal(outcome({ ...filled, filled_qty: request.qty }, { client_order_id: 'other' }), 'unknown');
  assert.equal(outcome({ ...client, status: 'partially_filled', filled_qty: '0.005' }), 'partial');
  assert.equal(outcome({ status: 'partially_filled', filled_qty: '0.005' }), 'unknown');
  for (const status of ['accepted', 'pending', 'open', undefined]) {
    assert.equal(outcome({ ...client, status, filled_qty: request.qty }), 'unknown');
    assert.equal(outcome({ status, filled_qty: request.qty }), 'unknown');
  }
  assert.equal(outcome({ ...client, status: 'rejected', filled_qty: '0' }), 'rejected');
  assert.equal(outcome({ ...client, status: 'rejected', filled_qty: '0.001' }), 'unknown');
});

test('repeated unlinked filled replies, accepted quantities and conflicting receipts never count or release a swing', async () => {
  for (const response of [
    () => ({ order: { id: 'old', status: 'filled' }, receipt: { order_id: 'old' } }),
    (o) => ({ order: { ...o, status: 'accepted', filled_qty: o.qty } }),
    (o) => ({ order: { ...o, status: 'rejected', filled_qty: '0.0001' } }),
    (o) => ({ order: { ...o, id: 'new', status: 'filled', filled_qty: o.qty }, receipt: { order_id: 'old' } }),
  ]) {
    const world = makeWorld();
    const fetch = world.fetchFn;
    world.fetchFn = (url, init) => {
      if (!url.endsWith('/orders')) return fetch(url, init);
      const order = JSON.parse(init.body);
      world.orders.push(order);
      return respond(response(order));
    };
    const { bot, clock } = makeBot(world);
    for (let i = 1; i <= 3; i++) {
      await bot.tick();
      assert.equal(bot.state.fills, 0);
      assert.equal(bot.state.tradedDay, new Date(clock.now).toISOString().slice(0, 10));
      clock.now += REJECT_COOLDOWN_MS;
      await bot.tick();
      assert.equal(world.orders.length, i);
      clock.now += 86_400_000;
    }
  }
});

test('a venue order ID replay with a matching quantity is counted once across restarts', async () => {
  const world = makeWorld();
  const fetch = world.fetchFn;
  world.fetchFn = (url, init) => {
    if (!url.endsWith('/orders')) return fetch(url, init);
    const order = JSON.parse(init.body);
    world.orders.push(order);
    return respond({ order: { status: 'filled', id: 'same-order', filled_qty: order.qty } });
  };
  const { bot, statePath } = makeBot(world);
  await bot.tick();
  assert.equal(bot.state.fills, 1);
  assert.equal(world.orders.length, 2);
  const restarted = makeBot(world, { statePath, now: T0 + 86_400_000 }).bot;
  await restarted.tick();
  assert.equal(restarted.state.fills, 1);
  assert.equal(world.orders.length, 3);
});

test('a 422 with a nonzero rejected quantity cannot release an entry or a pending top-up', async () => {
  for (const now of [T0, DEADLINE - 3_600_000]) {
    const world = makeWorld();
    const fetch = world.fetchFn;
    world.fetchFn = (url, init) => {
      if (!url.endsWith('/orders')) return fetch(url, init);
      const order = JSON.parse(init.body);
      world.orders.push(order);
      return respond({ order: { ...order, status: 'rejected', filled_qty: '0.0001' } }, false, 422);
    };
    const { bot, clock } = makeBot(world, { now });
    await bot.tick();
    clock.now += REJECT_COOLDOWN_MS;
    await bot.tick();
    assert.equal(bot.state.fills, 0);
    assert.equal(world.orders.length, 1);
    if (now === T0) assert.equal(bot.state.tradedDay, DAY);
    else assert.equal(bot.state.pendingTopup.terminalQty, null);
  }
});

test('top-ups never preempt the final core entry window, even below ten fills', async () => {
  const world = makeWorld();
  const { bot } = makeBot(world, { now: DEADLINE - 10 * 3600_000 });
  await bot.tick();
  assert.equal(world.orders.length, 6);
  assert.ok(world.orders.every((order) => order.side === 'buy'));
  assert.equal(bot.state.topups, 0);
});

test('a quiet-market top-up leaves all six final-day core slices available, including after a close retry', async () => {
  for (const failSellOnce of [false, true]) {
    const world = makeWorld();
    const now = DEADLINE - 11 * 3_600_000;
    const active = world.candles15m.ETH;
    world.candles15m.ETH = rangeCandles(world.mids.ETH, 0.001);
    world.failSellOnce = failSellOnce;
    const { bot, statePath } = makeBot(world, { now });
    await bot.tick();
    assert.equal(bot.state.lockedDay, null);
    assert.equal(bot.state.tradedDay, null);
    const restarted = makeBot(world, { now: now + 60_000, statePath });
    if (failSellOnce) {
      assert.equal(bot.state.exitLock.reason, 'topup-close');
      await restarted.bot.tick();
    }
    assert.deepEqual(world.orders.map((o) => o.side), ['buy', 'sell']);
    assert.equal(restarted.bot.state.topups, 1);
    assert.equal(restarted.bot.state.pendingTopup, null);
    assert.equal(restarted.bot.state.lockedDay, null);
    assert.equal(restarted.bot.state.tradedDay, null);
    world.candles15m.ETH = active;
    restarted.clock.now += 60_000;
    await restarted.bot.tick();
    assert.deepEqual(world.orders.slice(2).map((o) => o.symbol),
      [SYMBOLS.BTC, SYMBOLS.BTC, SYMBOLS.BTC, SYMBOLS.ETH, SYMBOLS.ETH, SYMBOLS.ETH]);
    assert.ok(world.orders.slice(2).every((o) => o.side === 'buy'));
    assert.equal(restarted.bot.state.tradedDay, '2027-01-04');
  }
});

test('a top-up that is flat only on the next snapshot preserves existing core locks without creating any', async () => {
  for (const priorDay of [null, DAY, '2027-01-04']) {
    const world = makeWorld();
    const fetch = world.fetchFn;
    const now = DEADLINE - 10 * 3_600_000;
    world.candles15m.ETH = rangeCandles(world.mids.ETH, 0.001);
    world.fetchFn = (url, init) => url.endsWith('/positions') && world.orders.length === 2
      ? respond({}, false, 503) : fetch(url, init);
    const { bot, statePath } = makeBot(world, {
      now, seedState: seededHolding({ entries: {}, tradedDay: priorDay, lockedDay: priorDay }),
    });
    await bot.tick();
    assert.equal(bot.state.exitLock.reason, 'topup-close');
    world.fetchFn = fetch;
    const restarted = makeBot(world, { statePath, now: now + 60_000 }).bot;
    await restarted.tick();
    assert.equal(restarted.state.exitLock, null);
    assert.equal(restarted.state.pendingTopup, null);
    assert.equal(restarted.state.lockedDay, priorDay);
    assert.equal(restarted.state.tradedDay, priorDay);
    assert.equal(restarted.state.topups, 1);
    assert.equal(world.orders.length, 2);
  }
});

test('a persisted budget stops after eight top-up attempts, including refusals or unconfirmed sell receipts', async () => {
  for (const refused of [false, true]) {
    const world = makeWorld();
    const fetch = world.fetchFn;
    if (refused) world.orderStatus = 'rejected';
    world.fetchFn = async (url, init) => {
      const res = await fetch(url, init);
      if (!refused && url.endsWith('/orders') && JSON.parse(init.body).side === 'sell') {
        return respond({ order: { status: 'filled', id: 'unrelated' } });
      }
      return res;
    };
    const statePath = join(caseDir(), 'topups.json');
    for (let i = 0; i < 10; ++i) {
      const now = DEADLINE - 3_600_000 + i * REJECT_COOLDOWN_MS;
      const { bot } = makeBot(world, { now, statePath });
      await bot.tick();
      assert.equal(bot.state.topupAttempts, Math.min(8, i + 1));
      assert.equal(bot.state.fills, refused ? 0 : Math.min(8, i + 1));
    }
    assert.equal(world.orders.filter((o) => o.side === 'buy').length, 8);
    assert.equal(world.orders.filter((o) => o.side === 'sell').length, refused ? 0 : 8);
    assert.equal(world.positions.size, 0);
  }
});

test('an accepted top-up survives flat snapshots, restart and delayed partial fills without a second opening', async () => {
  const world = makeWorld();
  const active = world.candles15m.ETH;
  world.candles15m.ETH = rangeCandles(world.mids.ETH, 0.001);
  world.orderStatus = 'accepted';
  const now = DEADLINE - 11 * 3_600_000;
  const { bot, statePath } = makeBot(world, { now });
  await bot.tick();
  const [buy] = world.orders;
  assert.equal(bot.state.fills, 0);
  assert.equal(bot.state.pendingTopup.clientOrderId, buy.client_order_id);
  // Empty history, then unrelated executions, cannot resolve this buy.
  world.orderStatus = 'filled';
  await bot.tick();
  assert.equal(bot.state.exitLock, null);
  assert.equal(bot.state.pendingTopup.terminalQty, null);
  assert.equal(world.orders.length, 1);
  world.candles15m.ETH = active;
  const { bot: retry } = makeBot(world, { now: now + 10 * 60_000, statePath });
  world.orderHistory = [
    { ...buy, id: 'other', status: 'filled', filled_qty: buy.qty },
    { ...buy, id: 'ord1', client_order_id: 'another-client', status: 'filled', filled_qty: buy.qty },
  ];
  await retry.tick();
  assert.equal(retry.state.fills, 0);
  assert.equal(world.orders.length, 1);
  assert.equal(retry.state.pendingTopup.terminalQty, null);
  assert.ok(world.lookups.length >= 2);
  assert.ok(world.lookups.every(({ method, id }) => method === 'GET' && id === buy.client_order_id));

  const partial = { ...buy, id: 'ord1', status: 'partially_filled', filled_qty: '0.0001' };
  world.orderHistory = [partial];
  world.positions.set(SYMBOLS.BTC, 0.0001);
  await retry.tick();
  assert.equal(world.orders[1].side, 'sell');
  assert.equal(world.orders[1].qty, '0.0001');
  assert.equal(world.positions.size, 0);
  assert.equal(retry.state.fills, 2);
  assert.equal(retry.state.pendingTopup.terminalQty, null);
  await retry.tick();
  assert.equal(retry.state.fills, 2);
  assert.equal(world.orders.length, 2);
  // Even a terminal order needs its remaining inventory observed and flattened.
  world.orderHistory = [{ ...partial, status: 'filled', filled_qty: buy.qty }];
  await retry.tick();
  await retry.tick();
  assert.equal(retry.state.fills, 2);
  assert.equal(retry.state.pendingTopup.terminalQty, Number(buy.qty));
  assert.equal(world.orders.length, 2);
  const remainder = Number((Number(buy.qty) - 0.0001).toFixed(6));
  world.positions.set(SYMBOLS.BTC, remainder);
  const resumed = makeBot(world, { now: now + 20 * 60_000, statePath }).bot;
  await resumed.tick();
  assert.equal(world.orders[2].side, 'sell');
  assert.equal(Number(world.orders[2].qty), remainder);
  assert.equal(resumed.state.pendingTopup, null);
  assert.equal(resumed.state.topups, 1);
  assert.equal(resumed.state.fills, 3);
  assert.equal(resumed.state.lockedDay, null);
  assert.equal(resumed.state.tradedDay, null);
  await resumed.tick();
  assert.equal(world.orders.length, 9);
});

test('a failed order lookup cannot prevent closing a delayed top-up, even past the deadline', async () => {
  const world = makeWorld();
  const fetch = world.fetchFn;
  world.orderStatus = 'accepted';
  world.fetchFn = (url, init) => url.includes('/orders?') ? respond({}, false, 503) : fetch(url, init);
  const { bot, clock, statePath } = makeBot(world, { now: DEADLINE - 3_600_000 });
  await bot.tick();
  const [buy] = world.orders;
  world.orderStatus = 'filled';
  clock.now += 10 * 60_000;
  await bot.tick();
  assert.equal(world.orders.length, 1);
  clock.now = DEADLINE + 1;
  world.positions.set(SYMBOLS.BTC, 0.00007);
  await bot.tick();
  assert.deepEqual(world.orders.map((o) => o.side), ['buy', 'sell']);
  assert.equal(world.orders[1].qty, '0.00007');
  assert.equal(bot.state.fills, 1);
  assert.equal(bot.state.pendingTopup.terminalQty, null);
  assert.equal(world.positions.size, 0);
  world.fetchFn = fetch;
  world.orderHistory = [{ ...buy, id: 'ord1', status: 'cancelled', filled_qty: '0.00007' }];
  const restarted = makeBot(world, { now: DEADLINE + 60_000, statePath }).bot;
  await restarted.tick();
  assert.equal(restarted.state.fills, 2);
  assert.equal(restarted.state.pendingTopup, null);
  assert.equal(restarted.state.topups, 1);
});

test('a confirmed buy remains reserved when multiple flat snapshots precede delivery', async () => {
  const world = makeWorld();
  const fetch = world.fetchFn;
  let stale = true;
  world.fetchFn = (url, init) => url.endsWith('/positions') && stale ? respond([]) : fetch(url, init);
  const { bot, clock } = makeBot(world, { now: DEADLINE - 3_600_000 });
  await bot.tick();
  for (let i = 0; i < 3; ++i) {
    clock.now += REJECT_COOLDOWN_MS;
    await bot.tick();
    assert.equal(world.orders.length, 1);
    assert.equal(bot.state.pendingTopup.terminalQty, Number(world.orders[0].qty));
  }
  stale = false;
  await bot.tick();
  assert.deepEqual(world.orders.map((o) => o.side), ['buy', 'sell']);
  assert.equal(bot.state.pendingTopup, null);
  assert.equal(world.positions.size, 0);
});

test('a second, larger top-up fill arriving during the first sell is flattened without an intervening flat snapshot', async () => {
  const world = makeWorld();
  const fetch = world.fetchFn;
  let remainder;
  world.fetchFn = async (url, init) => {
    const res = await fetch(url, init);
    if (!url.endsWith('/orders')) return res;
    const [buy] = world.orders;
    if (world.orders.length === 1) {
      world.positions.set(SYMBOLS.BTC, 0.0001);
      return respond({ order: { ...buy, id: 'ord1', status: 'partially_filled', filled_qty: '0.0001' } });
    }
    if (world.orders.length === 2) {
      remainder = Number((Number(buy.qty) - 0.0001).toFixed(6));
      world.positions.set(SYMBOLS.BTC, remainder);
      world.orderHistory.push({ ...buy, id: 'ord1', status: 'filled', filled_qty: buy.qty });
    }
    return res;
  };
  const now = DEADLINE - 3_600_000;
  const { bot, statePath } = makeBot(world, { now });
  await bot.tick();
  assert.equal(bot.state.exitLock.reason, 'topup-close');
  assert.equal(bot.state.pendingTopup.flattenedQty, 0.0001);
  assert.ok(remainder > 0.0001);
  const resumed = makeBot(world, { statePath, now: now + 60_000 }).bot;
  await resumed.tick();
  assert.deepEqual(world.orders.slice(1).map((o) => [o.side, Number(o.qty)]), [['sell', 0.0001], ['sell', remainder]]);
  assert.equal(world.positions.size, 0);
  assert.equal(resumed.state.pendingTopup, null);
  assert.equal(resumed.state.topups, 1);
  assert.equal(resumed.state.fills, 3);
});

test('top-up records exit intent before buying and never sells an unverified quantity', async () => {
  for (const snapshot of [{ items: [] }, { items: [{ symbol: SYMBOLS.BTC, qty: '-0.01' }] }, {}, null]) {
    const world = makeWorld();
    const fetch = world.fetchFn;
    let saved;
    const now = DEADLINE - 3_600_000;
    world.fetchFn = (url, init) => {
      if (url.endsWith('/orders') && !world.orders.length) saved = JSON.parse(readFileSync(statePath));
      if (url.endsWith('/positions') && world.orders.length === 1) {
        if (!snapshot) throw new Error('lost position response');
        return respond(snapshot);
      }
      return fetch(url, init);
    };
    const { bot, statePath } = makeBot(world, { now });
    await bot.tick();
    assert.deepEqual(world.orders.map((o) => o.side), ['buy']);
    assert.equal(saved.exitLock.reason, 'topup-close');
    assert.equal(saved.pendingTopup.clientOrderId, world.orders[0].client_order_id);
    assert.equal(saved.pendingTopup.qty, world.orders[0].qty);
    assert.equal(saved.pendingTopup.terminalQty, null);
    assert.equal(saved.topupAttempts, 1);
    assert.equal(JSON.parse(readFileSync(statePath)).exitLock.reason, 'topup-close');
    assert.equal(bot.state.topups, 0);
    world.fetchFn = fetch;
    const restarted = makeBot(world, { now, statePath }).bot;
    await restarted.tick();
    assert.equal(world.positions.size, 0);
    assert.deepEqual(world.orders.map((o) => o.side), ['buy', 'sell']);
    assert.equal(restarted.state.exitLock, null);
  }
});

test('top-up closes the actual partial fill even after a lost buy response', async () => {
  const world = makeWorld();
  const fetch = world.fetchFn;
  world.fetchFn = async (url, init) => {
    const res = await fetch(url, init);
    if (url.endsWith('/orders') && world.orders.length === 1) {
      world.positions.set(SYMBOLS.BTC, 0.00012345);
      throw new Error('lost buy response');
    }
    return res;
  };
  const { bot } = makeBot(world, { now: DEADLINE - 3_600_000 });
  await bot.tick();
  assert.equal(world.orders[1].qty, '0.00012345');
  assert.equal(world.positions.size, 0);
  assert.equal(bot.state.exitLock, null);
  assert.equal(bot.state.pendingTopup.terminalQty, null);
  assert.equal(bot.state.pendingTopup.flattenedQty, 0.00012345);
  assert.equal(bot.state.fills, 1);
});

test('a reported top-up sell that leaves a residual position is retried until verified flat', async () => {
  const world = makeWorld();
  const fetch = world.fetchFn;
  world.fetchFn = async (url, init) => {
    const res = await fetch(url, init);
    if (url.endsWith('/orders') && world.orders.length === 2) world.positions.set(SYMBOLS.BTC, 0.00012);
    return res;
  };
  const { bot } = makeBot(world, { now: DEADLINE - 3_600_000 });
  await bot.tick();
  assert.equal(bot.state.exitLock.reason, 'topup-close');
  assert.equal(bot.state.topups, 0);
  await bot.tick();
  assert.equal(world.orders[2].qty, '0.00012');
  assert.equal(world.positions.size, 0);
  assert.equal(bot.state.exitLock, null);
  assert.equal(bot.state.topups, 1);
});

test('stale, gapped, or corrupt candle history cannot generate an entry', async () => {
  for (const corrupt of [
    (bars) => bars.slice(0, -1),
    (bars) => bars.filter((_, i) => i !== bars.length - 3),
    (bars) => [...bars, bars.at(-1)],
    (bars) => [...bars.slice(0, -1), { ...bars.at(-1), c: 'NaN', l: '0' }],
  ]) {
    for (const interval of ['1h', '15m']) {
      const world = makeWorld();
      const fetch = world.fetchFn;
      world.fetchFn = async (url, init) => {
        const res = await fetch(url, init);
        if (url.includes('hyperliquid') && JSON.parse(init.body).req?.interval === interval) {
          return respond(corrupt(JSON.parse(await res.text())));
        }
        return res;
      };
      const { bot } = makeBot(world);
      await bot.tick();
      assert.deepEqual(world.orders, [], interval);
      assert.equal(bot.state.tradedDay, null);
    }
  }
});

test('exit checks use the venue average entry and live side, independent of candles', async () => {
  for (const [side, avg] of [['long', '96000'], ['short', '92000']]) {
    const world = makeWorld();
    const fetch = world.fetchFn;
    world.mids.BTC = 94000;
    const pricesRequested = [];
    world.fetchFn = (url, init) => {
      if (url.endsWith('/positions')) {
        return respond([{ symbol: SYMBOLS.BTC, qty: '0.01', side, avg_price: avg }]);
      }
      if (url.includes('hyperliquid')) {
        const { type } = JSON.parse(init.body);
        pricesRequested.push(type);
        if (type === 'candleSnapshot') return respond({}, false, 503);
      }
      return fetch(url, init);
    };
    const seed = seededHolding();
    seed.entries[SYMBOLS.BTC].direction = side === 'long' ? 1 : -1;
    const { bot } = makeBot(world, { seedState: seed });
    await bot.tick();
    assert.deepEqual(pricesRequested, ['allMids']);
    assert.equal(world.orders[0].side, side === 'long' ? 'sell' : 'buy');
    assert.equal(bot.state.lockedDay, DAY);
  }
});

test('forced exits need only valid positions, even during account and price outages', async () => {
  for (const down of [false, true]) {
    const world = makeWorld();
    const fetch = world.fetchFn;
    let requestedPrices = false;
    world.positions.set(SYMBOLS.ETH, -0.1);
    world.fetchFn = (url, init) => {
      if (down && url.endsWith('/account')) return respond({}, false, 503);
      if (url.includes('hyperliquid')) requestedPrices = true;
      return fetch(url, init);
    };
    const { bot } = makeBot(world, { now: DEADLINE - 3600_000 });
    await bot.tick();
    assert.equal(world.positions.size, 0);
    assert.equal(requestedPrices, false);
    assert.equal(bot.state.exitLock, null);
  }
});

test('no orders before the race opens or new exposure at the final top-up cutoff', async () => {
  for (const now of [Date.parse('2026-12-28T21:53:59.999Z'), DEADLINE - 15 * 60_000, DEADLINE]) {
    const world = makeWorld();
    await makeBot(world, { now }).bot.tick();
    assert.equal(world.orders.length, 0);
  }
});

test('the configured deadline can be shortened but never extended past the official instant', () => {
  for (const value of ['2027-01-04T21:54:00.001Z', '2027-01-05T21:54:00Z', '2026-12-28T21:54:00Z']) {
    assert.throws(() => makeBot(makeWorld(), { env: { RACE_DEADLINE_ISO: value } }), /RACE_DEADLINE_ISO/);
  }
  for (const ms of [DEADLINE - 1, DEADLINE]) {
    const { bot } = makeBot(makeWorld(), { env: { RACE_DEADLINE_ISO: new Date(ms).toISOString() } });
    assert.equal(bot.config.deadlineMs, ms);
  }
});

test('the final opening-order check samples the clock after seq and intent are on disk', async () => {
  for (const cutoff of [Date.parse(`${DAY}T23:30:00Z`), DEADLINE - 2 * 3_600_000, DEADLINE - 15 * 60_000]) {
    const world = makeWorld();
    const statePath = join(caseDir(), 'cutoff.json');
    const start = cutoff - 1;
    let crossed = false;
    const { bot } = makeBot(world, {
      statePath, nowFn() {
        if (existsSync(statePath) && JSON.parse(readFileSync(statePath)).seq > start) crossed = true;
        return crossed ? cutoff : start;
      },
    });
    await bot.tick();
    assert.equal(crossed, true);
    assert.deepEqual(world.orders, []);
    assert.equal(bot.state.seq, start + 1);
    assert.equal(bot.state.pendingTopup, null);
    assert.equal(bot.state.topupAttempts, 0);
    assert.equal(bot.state.exitLock, null);
  }
});

test('crossing the cutoff at the next slice head immediately closes prior fills in the same tick', async () => {
  for (const cutoff of [Date.parse(`${DAY}T23:30:00Z`), DEADLINE - 2 * 3_600_000]) {
    const world = makeWorld();
    let readsAfterFirst = 0;
    const { bot } = makeBot(world, {
      nowFn() {
        // One in-window check at the tail of slice 1, then the cutoff.
        if (world.orders.length && ++readsAfterFirst > 1) return cutoff;
        return cutoff - 1;
      },
    });
    await bot.tick();
    assert.deepEqual(world.orders.map((o) => o.side), ['buy', 'sell']);
    assert.equal(world.orders[0].qty, world.orders[1].qty);
    assert.equal(world.positions.size, 0);
    assert.equal(bot.state.seq, cutoff - 1 + 2);
    assert.equal(bot.state.lockedDay, new Date(cutoff).toISOString().slice(0, 10));
  }
});

test('if a later slice crosses the cutoff during its disk write, only the previous position is closed', async () => {
  const world = makeWorld();
  const statePath = join(caseDir(), 'cutoff.json');
  const cutoff = DEADLINE - 2 * 3_600_000;
  const start = cutoff - 1;
  const { bot } = makeBot(world, {
    statePath,
    nowFn: () => existsSync(statePath) && JSON.parse(readFileSync(statePath)).seq >= start + 2 ? cutoff : start,
  });
  await bot.tick();
  assert.deepEqual(world.orders.map((o) => o.side), ['buy', 'sell']);
  assert.equal(world.orders[0].qty, world.orders[1].qty);
  assert.equal(world.positions.size, 0);
  assert.equal(bot.state.seq, start + 3);
  assert.equal(bot.state.fills, 2);
});

test('recheck the entry cutoff between slices and the top-up cutoff after price I/O', async () => {
  const world = makeWorld();
  const fetch = world.fetchFn;
  world.fetchFn = (url, init) => {
    if (url.endsWith('/orders')) clock.now += 2000;
    return fetch(url, init);
  };
  const { bot, clock } = makeBot(world, { now: Date.parse(`${DAY}T23:29:59Z`) });
  await bot.tick();
  assert.deepEqual(world.orders.map((o) => o.side), ['buy', 'sell']);
  assert.equal(world.positions.size, 0);

  const urgent = makeWorld();
  const fetchUrgent = urgent.fetchFn;
  urgent.fetchFn = (url, init) => {
    if (url.includes('hyperliquid')) late.clock.now += 2000;
    return fetchUrgent(url, init);
  };
  const late = makeBot(urgent, { now: DEADLINE - 15 * 60_000 - 1000 });
  await late.bot.tick();
  assert.equal(urgent.orders.length, 0);
});

test('partial or corrupt state cannot silently reset counters, day locks or stops', () => {
  for (const patch of [
    { version: 2 }, { seq: 1.5 }, { seq: Number.MAX_SAFE_INTEGER + 1 },
    { tradedDay: null }, { tradedDay: null, seq: 0 }, { seq: 0 }, { seq: 100 }, { seq: RACE_OPEN_MS - 1 },
    { tradedDay: '2026-12-28' },
    { fills: '8' }, { fills: -1 }, { dayStartEquity: null }, { dayKey: 'bad' },
    { tradedDay: undefined }, { lockedDay: false }, { entries: [] }, { retryAfterMs: -1 },
    { exitLock: { reason: 'stop-loss' } }, { exitLock: { dayKey: DAY, reason: 'unexpected' } },
    { entries: { [SYMBOLS.BTC]: { direction: 0 } } }, { exitLock: {} }, { trailingActive: 'no' },
  ]) {
    assert.throws(() => makeBot(makeWorld(), { seedState: seededHolding(patch) }), /state file/i);
  }
  for (const env of [
    { KNOWN_FILLS: '-1' }, { KNOWN_FILLS: '1.5' }, { POLL_INTERVAL_SEC: 'Infinity' },
    { DRY_RUN: 'yes' }, { ONCE: 'true' }, { RACE_DEADLINE_ISO: 'invalid' },
  ]) {
    assert.throws(() => makeBot(makeWorld(), { env }), new RegExp(Object.keys(env)[0]));
  }
});

test('missing state and a nonempty account enter close-only recovery, then restart without an initialization flag', async () => {
  const world = makeWorld();
  world.positions.set(SYMBOLS.ETH, -0.42);
  world.failOrders = true;
  const { bot, statePath } = makeBot(world);
  await bot.tick();
  const saved = JSON.parse(readFileSync(statePath));
  assert.equal(saved.exitLock.reason, 'state-recovery');
  assert.equal(saved.lockedDay, DAY);
  assert.equal(saved.seq, T0 + 1);
  assert.deepEqual(saved.entries, {});
  world.failOrders = false;
  const retry = makeBot(world, { statePath });
  await retry.bot.tick();
  await retry.bot.tick();
  assert.deepEqual(world.orders.map((o) => [o.symbol, o.side, o.qty]), [[SYMBOLS.ETH, 'buy', '0.42']]);
  assert.equal(world.positions.size, 0);
  assert.equal(retry.bot.state.exitLock, null);
  retry.clock.now += 86_400_000;
  await retry.bot.tick();
  assert.equal(world.orders.length, 7);
  assert.equal(retry.bot.state.tradedDay, '2026-12-30');
});

test('a failed first snapshot cannot mask missing state or permit a recovery-day top-up', async () => {
  const world = makeWorld();
  const fetch = world.fetchFn;
  const now = DEADLINE - 11 * 3_600_000;
  world.fetchFn = (url, init) => url.endsWith('/positions') ? respond({}, false, 503) : fetch(url, init);
  const { bot, statePath } = makeBot(world, { now });
  await assert.rejects(bot.tick(), /503/);
  assert.equal(existsSync(statePath), false);
  world.fetchFn = fetch;
  world.positions.set(SYMBOLS.BTC, 0.01);
  const retry = makeBot(world, { statePath, now });
  await retry.bot.tick();
  retry.clock.now += 10 * 3_600_000;
  await retry.bot.tick();
  assert.equal(world.positions.size, 0);
  assert.deepEqual(world.orders.map((o) => o.side), ['sell']);
  assert.equal(retry.bot.state.topupAttempts, 0);
});

test('losing the state file mid-run preserves the current sequence and permits only recovery closes', async () => {
  const world = makeWorld();
  const { bot, statePath } = makeBot(world);
  await bot.tick();
  const last = bot.state.seq;
  rmSync(statePath);
  await bot.tick();
  assert.equal(world.positions.size, 0);
  assert.deepEqual(world.orders.slice(6).map((o) => o.side), ['sell', 'sell']);
  assert.equal(bot.state.seq, last + 2);
  assert.equal(bot.state.fills, 8);
  const restarted = makeBot(world, { statePath }).bot;
  await restarted.tick();
  assert.equal(world.orders.length, 8);
  assert.equal(restarted.state.lockedDay, DAY);
});

test('a v2 state must preserve order and attempt records across restarts', async () => {
  const world = makeWorld();
  world.orderStatus = 'accepted';
  const { bot, statePath } = makeBot(world, { now: DEADLINE - 3_600_000 });
  await bot.tick();
  const saved = JSON.parse(readFileSync(statePath));
  for (const patch of [
    { pendingTopup: undefined }, { pendingCloses: undefined }, { topupAttempts: undefined },
    { filledOrders: undefined }, { topupAttempts: 0 }, { pendingTopup: { ...saved.pendingTopup, qty: '0' } },
    { pendingTopup: { ...saved.pendingTopup, clientOrderId: 'bad' } },
    { pendingTopup: { ...saved.pendingTopup, terminalQty: 10 } },
  ]) {
    assert.throws(() => makeBot(world, { seedState: { ...saved, ...patch } }), /state file/i);
  }
});

test('competing instances cannot write before obtaining the lock and reload state after acquisition', async () => {
  const world = makeWorld();
  const { bot, statePath } = makeBot(world);
  const waiting = makeBot(world, { statePath, env: { ONCE: '1' } }).bot;
  assert.throws(() => readFileSync(statePath), /ENOENT/);
  const firstTick = bot.tick();
  await assert.rejects(waiting.start(), /Another bot instance/);
  await firstTick;
  assert.equal(world.orders.length, 6);

  // Simulate a manual flatten while the other instance is waiting.
  world.positions.clear();
  await waiting.start();
  assert.equal(world.orders.length, 6);
  assert.equal(waiting.state.seq, bot.state.seq);
  assert.equal(waiting.state.lockedDay, DAY);
});

test('an unreadable PID is not proof of a stale lock', async () => {
  const { bot, statePath } = makeBot(makeWorld(), { env: { ONCE: '1' } });
  for (const pid of ['', 'bogus', '0']) {
    writeFileSync(`${statePath}.lock`, pid);
    await assert.rejects(bot.start(), /lock/i);
    assert.equal(readFileSync(`${statePath}.lock`, 'utf8'), pid);
  }
});

test('ONCE propagates tick failures and releases the lock', async () => {
  const world = makeWorld();
  world.equity = false;
  const { bot, statePath } = makeBot(world, { env: { ONCE: '1' } });
  await assert.rejects(bot.start(), /equity/);
  assert.throws(() => readFileSync(`${statePath}.lock`), /ENOENT/);
  assert.equal(world.orders.length, 0);
});

test('dry-run top-ups do not send orders or count simulated fills', async () => {
  const world = makeWorld();
  const { bot } = makeBot(world, { now: DEADLINE - 3600_000, env: { KNOWN_FILLS: '8', DRY_RUN: '1' } });
  await bot.tick();
  assert.deepEqual(world.orders, []);
  assert.equal(bot.state.fills, 8);
  assert.equal(bot.state.topups, 0);
  assert.equal(bot.state.exitLock, null);
});

test('a corrupt BTC mid cannot inflate the top-up size', async () => {
  const world = makeWorld();
  world.mids.BTC = 1;
  const { bot } = makeBot(world, { now: DEADLINE - 3_600_000 });
  await bot.tick();
  assert.deepEqual(world.orders, []);
  assert.equal(bot.state.exitLock, null);
});

test('a restart after a missed day-close flattens the previous day’s holding', async () => {
  const world = makeWorld();
  world.positions.set(SYMBOLS.BTC, 0.02);
  world.failHyperliquid = true;
  const { bot } = makeBot(world, { now: T0 + 24 * 3600_000, seedState: seededHolding() });
  await bot.tick();
  assert.equal(world.positions.size, 0);
  assert.equal(bot.state.lockedDay, '2026-12-30');
});

test('an adverse close retries after a restart even without fresh mids', async () => {
  const world = makeWorld();
  world.positions.set(SYMBOLS.BTC, 0.02);
  world.mids.BTC = 91000;
  world.failSellOnce = true;
  const { bot, statePath } = makeBot(world, { seedState: seededHolding() });
  await bot.tick();
  assert.equal(bot.state.entries[SYMBOLS.BTC].closing, true);
  world.failHyperliquid = true;
  await makeBot(world, { statePath }).bot.tick();
  assert.equal(world.positions.size, 0);
  assert.equal(world.orders[0].client_order_id, `mf1.abcd1234.${T0 + 2}`);
});

test('only the configured venue receives credentials, and errors do not log them', async () => {
  const world = makeWorld();
  const fetch = world.fetchFn;
  const logs = [];
  const requests = [];
  world.fetchFn = (url, init) => {
    requests.push({ url, auth: init.headers.authorization });
    if (url.endsWith('/orders')) return respond({ error: init.headers.authorization }, false, 401);
    return fetch(url, init);
  };
  const { bot } = makeBot(world, {
    env: { PREDICTED_API_URL: 'https://venue.test/', CT_API_URL: 'https://fallback.test/' },
    logger: { ...silent, error: (str) => logs.push(str) },
  });
  await bot.tick();
  assert.ok(requests.some(({ url }) => url === 'https://venue.test/v1/orders'));
  assert.ok(requests.some(({ url }) => url.includes('hyperliquid')));
  for (const { url, auth } of requests) {
    assert.equal(auth, url.startsWith('https://venue.test/') ? `Bearer ${mockToken}` : undefined);
  }
  assert.match(logs.join(' '), /401/);
  assert.ok(!logs.join(' ').includes(mockToken));
});

test('bind HTTP failures include only status and path, even when the body echoes authorization', async () => {
  for (const status of [401, 500, 200]) {
    let read = false;
    const fetch = async (url, init) => ({
      ok: status === 200, status,
      text: async () => {
        read = true;
        return `invalid JSON echoing ${init.headers.authorization}`;
      },
    });
    await assert.rejects(bindApiJson('https://venue.test', mockToken, '/v1/orders', {}, fetch), {
      message: `HTTP ${status} /v1/orders`,
    });
    assert.equal(read, status === 200);
  }
});

// ---------- Northstar Crypto window and state transitions ----------

test('the opening minute is tradable, with no network calls before it', async () => {
  assert.equal(RACE_OPEN_MS, Date.parse('2026-12-28T21:54:00Z'));
  const world = makeWorld();
  const fetch = world.fetchFn;
  let calls = 0;
  world.fetchFn = (...args) => {
    calls++;
    return fetch(...args);
  };
  const { bot, clock } = makeBot(world, { now: RACE_OPEN_MS - 1 });
  assert.equal(bot.config.deadlineMs, DEADLINE);
  assert.equal(bot.config.pollSec, 60);
  await bot.tick();
  assert.equal(calls, 0);
  clock.now++;
  await bot.tick();
  assert.equal(world.orders.length, 6);
  assert.equal(bot.state.tradedDay, '2026-12-28');
});

test('each momentum comparison and EMA must agree, without a minimum momentum threshold', () => {
  const series = Array(20).fill(100);
  const direction = (closes1h) => coinDirection({ price: 100.01, closes1h });
  assert.equal(direction(series), 1);
  assert.equal(direction(series.with(-2, 100.02)), 0);
  assert.equal(direction(series.with(-5, 100.01)), 0);
  assert.equal(direction(series.with(0, 110)), 0);
  assert.equal(direction(series.slice(1)), 0);
});

test('exactly 0.6% fails for either leg and a 17th older bar cannot widen the range', () => {
  const coin = (halfPct) => ({ price: 100, closes1h: Array(20).fill(99.99), candles15m: rangeCandles(100, halfPct) });
  const exact = coin(0.003);
  const wide = coin(0.00301);
  exact.candles15m.unshift({ h: 200, l: 50 });
  assert.equal(evaluateSignal({ BTC: exact, ETH: wide }), null);
  assert.equal(evaluateSignal({ BTC: wide, ETH: exact }), null);
  assert.equal(evaluateSignal({ BTC: wide, ETH: wide }).direction, 1);
  assert.equal(amplitude(wide.candles15m.slice(1), 100), 0);
});

test('the disk record precedes every order, including the first slice and both exit orders', async () => {
  const world = makeWorld();
  const fetch = world.fetchFn;
  const snapshots = [];
  world.fetchFn = (url, init) => {
    if (url.endsWith('/v1/orders')) snapshots.push(JSON.parse(readFileSync(statePath, 'utf8')));
    return fetch(url, init);
  };
  const env = { COMMIT8: '', RACE_COMMIT8: 'FEdC1234' };
  const { bot, statePath } = makeBot(world, { env });
  await bot.tick();
  world.equity = 10_300;
  const restarted = makeBot(world, { env, statePath }).bot;
  await restarted.tick();
  assert.equal(snapshots.length, 8);
  for (const [i, saved] of snapshots.entries()) {
    assert.equal(saved.seq, T0 + i + 1);
    assert.equal(saved.fills, i);
    assert.equal(saved.tradedDay, DAY);
    assert.equal(world.orders[i].client_order_id, `mf1.fedc1234.${saved.seq}`);
    assert.equal(world.orders[i].time_in_force, 'gtc');
    if (i < 6) assert.deepEqual(Object.keys(saved.entries), [SYMBOLS.BTC, SYMBOLS.ETH]);
    else assert.equal(saved.exitLock.reason, 'take-profit');
  }
  assert.equal(restarted.state.seq, T0 + 8);
  assert.equal(restarted.state.exitLock, null);
  assert.ok(!readFileSync(statePath, 'utf8').includes(mockToken));
});

test('a rejected first slice releases the swing after a persistent cooldown in the same direction', async () => {
  for (const refusal of ['rejected', 'http']) {
    const world = makeWorld();
    if (refusal === 'http') world.failOrders = true;
    else world.orderStatus = 'rejected';
    const { bot, statePath } = makeBot(world);
    await bot.tick();
    assert.equal(bot.state.seq, T0 + 1);
    assert.equal(bot.state.fills, 0);
    assert.equal(bot.state.tradedDay, null);
    assert.deepEqual(bot.state.entries, {});
    world.failOrders = false;
    world.orderStatus = 'filled';
    const retry = makeBot(world, { statePath, now: T0 + REJECT_COOLDOWN_MS - 1 });
    await retry.bot.tick();
    assert.equal(retry.bot.state.seq, T0 + 1);
    retry.clock.now++;
    await retry.bot.tick();
    assert.equal(retry.bot.state.fills, 6);
    assert.equal(retry.bot.state.seq, T0 + 7);
    assert.ok(world.orders.every((o) => o.side === 'buy'));
  }
});

test('a refusal after a confirmed execution never starts a second swing', async () => {
  const world = makeWorld();
  const fetch = world.fetchFn;
  world.fetchFn = async (url, init) => {
    if (url.endsWith('/orders') && world.orders.length === 1) return respond({}, false, 422);
    return fetch(url, init);
  };
  const { bot, statePath } = makeBot(world);
  await bot.tick();
  assert.equal(bot.state.seq, T0 + 2);
  assert.equal(bot.state.fills, 1);
  assert.equal(bot.state.tradedDay, DAY);
  world.fetchFn = fetch;
  world.positions.clear();
  const retry = makeBot(world, { statePath, now: T0 + REJECT_COOLDOWN_MS });
  await retry.bot.tick();
  assert.equal(world.orders.length, 1);
  assert.equal(retry.bot.state.lockedDay, DAY);
});

test('transport errors and server failures reserve the day even if the book looks empty', async () => {
  for (const status of [408, 409, 503, null]) {
    const world = makeWorld();
    const fetch = world.fetchFn;
    world.fetchFn = async (url, init) => {
      if (!url.endsWith('/orders')) return fetch(url, init);
      if (status === null) throw new Error('connection reset');
      return respond({}, false, status);
    };
    const { bot, statePath } = makeBot(world);
    await bot.tick();
    world.fetchFn = fetch;
    const retry = makeBot(world, { statePath, now: T0 + 10 * 60_000 });
    await retry.bot.tick();
    assert.equal(retry.bot.state.seq, T0 + 1);
    assert.equal(retry.bot.state.fills, 0);
    assert.equal(retry.bot.state.lockedDay, DAY);
    assert.deepEqual(world.orders, []);
  }
});

test('partial execution consumes the swing, counts once and cancels the remaining slices', async () => {
  const world = makeWorld();
  const fetch = world.fetchFn;
  world.fetchFn = (url, init) => {
    if (!url.endsWith('/orders')) return fetch(url, init);
    const order = JSON.parse(init.body);
    world.orders.push(order);
    world.positions.set(order.symbol, 0.0001);
    return respond({ order: { ...order, status: 'partially_filled', filled_qty: '0.0001' } });
  };
  const { bot, statePath } = makeBot(world);
  await bot.tick();
  assert.equal(bot.state.fills, 1);
  assert.equal(world.orders.length, 1);
  world.fetchFn = fetch;
  world.equity = 9800;
  await makeBot(world, { statePath }).bot.tick();
  assert.equal(world.orders[1].qty, '0.0001');
  assert.equal(world.positions.size, 0);
});

test('a persisted trailing peak exits at the floor or a $50 pullback during a price outage', async () => {
  for (const [peak, trigger] of [[120, 80], [230, 180]]) {
    const world = makeWorld();
    const { bot, statePath } = makeBot(world);
    await bot.tick();
    world.failHyperliquid = true;
    world.equity = 10_000 + peak;
    await bot.tick();
    assert.equal(bot.state.trailingActive, true);
    const restarted = makeBot(world, { statePath }).bot;
    world.equity = 10_000 + trigger + 0.01;
    await restarted.tick();
    assert.equal(world.positions.size, 2);
    world.equity -= 0.01;
    await restarted.tick();
    assert.equal(world.positions.size, 0);
    assert.equal(restarted.state.lockedDay, DAY);
  }
});

test('the day stays locked until 00:00 UTC and the next day gets a fresh baseline', async () => {
  const world = makeWorld();
  const { bot, clock } = makeBot(world);
  await bot.tick();
  world.equity = 10_299;
  await bot.tick();
  assert.equal(world.positions.size, 2);
  world.equity++;
  await bot.tick();
  assert.equal(world.positions.size, 0);
  await bot.tick();
  assert.equal(world.orders.length, 8);
  clock.now = Date.parse('2026-12-30T00:00:00Z');
  world.equity = 10_295;
  await bot.tick();
  assert.equal(world.orders.length, 14);
  assert.equal(bot.state.tradedDay, '2026-12-30');
  assert.equal(bot.state.dayStartEquity, 10_295);
  assert.equal(bot.state.peakDayPnl, null);
  assert.equal(bot.state.trailingActive, false);
});

test('top-ups start at 12 hours for a flat locked day and stop at 15 minutes', async () => {
  const world = makeWorld();
  const { bot, clock } = makeBot(world, {
    now: DEADLINE - 12 * 3_600_000 - 1,
    seedState: seededHolding({ dayKey: '2027-01-04', tradedDay: '2027-01-04', entries: {}, fills: 6 }),
  });
  await bot.tick();
  assert.equal(world.orders.length, 0);
  clock.now++;
  await bot.tick();
  assert.equal(bot.state.fills, 8);
  clock.now = DEADLINE - 15 * 60_000 - 1;
  await bot.tick();
  assert.equal(bot.state.fills, 10);
  clock.now++;
  await bot.tick();
  assert.equal(bot.state.fills, 10);
  assert.equal(world.positions.size, 0);
});

test('a failed top-up close must still flatten after the final cutoff', async () => {
  const world = makeWorld();
  world.failSellOnce = true;
  const { bot, statePath } = makeBot(world, { now: DEADLINE - 16 * 60_000 });
  await bot.tick();
  assert.equal(bot.state.exitLock.reason, 'topup-close');
  world.failHyperliquid = true;
  const restarted = makeBot(world, { now: DEADLINE - 1, statePath }).bot;
  await restarted.tick();
  assert.deepEqual(world.orders.map((o) => o.side), ['buy', 'sell']);
  assert.equal(world.positions.size, 0);
  assert.equal(restarted.state.exitLock, null);
});

test('dry-run ONCE logs six simulated orders and a heartbeat without changing live state', async () => {
  const world = makeWorld();
  const statePath = join(caseDir(), 'state.json');
  const original = JSON.stringify(seededHolding());
  writeFileSync(statePath, original);
  const logs = [];
  const { bot } = makeBot(world, {
    statePath, env: { DRY_RUN: '1', ONCE: '1' }, logger: { ...silent, log: (line) => logs.push(line) },
  });
  await bot.start();
  assert.notEqual(bot.config.statePath, statePath);
  assert.equal(readFileSync(statePath, 'utf8'), original);
  assert.deepEqual(world.orders, []);
  assert.equal(bot.state.fills, 0);
  assert.equal(logs.filter((line) => line.includes('DRY_RUN')).length, 6);
  assert.match(logs.join(' '), /Northstar Crypto/);
  assert.match(logs.join(' '), /hb equity=10000.00 dayPnl=0.00 positions=flat fills=0 locked=false/);
});

test('a damaged state after initialization blocks the next tick before any I/O to the venue', async () => {
  const world = makeWorld();
  const { bot, statePath } = makeBot(world);
  await bot.tick();
  writeFileSync(statePath, '{"version":1}');
  world.equity = 9_500;
  await assert.rejects(bot.tick(), /corrupt/);
  assert.equal(readFileSync(statePath, 'utf8'), '{"version":1}');
  assert.equal(world.orders.length, 6);
});

test('a missed positions snapshot still latches a stop before equity recovers', async () => {
  const world = makeWorld();
  const fetch = world.fetchFn;
  let unavailable = false;
  world.fetchFn = (url, init) => unavailable && url.endsWith('/positions')
    ? respond({}, false, 503) : fetch(url, init);
  const { bot, statePath } = makeBot(world);
  await bot.tick();
  world.equity = 9800;
  unavailable = true;
  await assert.rejects(bot.tick(), /503/);
  assert.equal(world.orders.length, 6);
  assert.equal(JSON.parse(readFileSync(statePath)).exitLock.reason, 'stop-loss');
  unavailable = false;
  world.equity = 10050;
  world.failHyperliquid = true;
  const restarted = makeBot(world, { statePath }).bot;
  await restarted.tick();
  assert.equal(world.positions.size, 0);
  assert.equal(restarted.state.exitLock, null);
  assert.equal(restarted.state.lockedDay, DAY);
});

test('conflicting instrument metadata never confirms an exit or creates a trade', async () => {
  const world = makeWorld();
  const fetch = world.fetchFn;
  world.positions.set(SYMBOLS.BTC, 0.01);
  world.fetchFn = (url, init) => url.endsWith('/positions')
    ? respond([{ symbol: SYMBOLS.BTC, qty: '0.01', instrument_type: 'spot' }]) : fetch(url, init);
  const { bot, statePath } = makeBot(world, {
    seedState: seededHolding({ exitLock: { dayKey: DAY, reason: 'stop-loss' } }),
  });
  await bot.tick();
  assert.equal(world.orders.length, 0);
  assert.equal(bot.state.exitLock.reason, 'stop-loss');
  world.fetchFn = fetch;
  await makeBot(world, { statePath }).bot.tick();
  assert.deepEqual(world.orders.map((o) => o.side), ['sell']);
  assert.equal(world.positions.size, 0);
});

test('a failed sequence write blocks the POST and leaves the already saved intent intact', async () => {
  const world = makeWorld();
  const statePath = join(caseDir(), 'state.json');
  const { bot } = makeBot(world, {
    statePath,
    logger: { ...silent, log(line) {
      if (line.startsWith('Core signal')) mkdirSync(`${statePath}.${process.pid}.tmp`);
    } },
  });
  await assert.rejects(bot.tick(), { code: 'EISDIR' });
  const disk = JSON.parse(readFileSync(statePath, 'utf8'));
  assert.equal(disk.seq, T0);
  assert.equal(disk.tradedDay, DAY);
  assert.deepEqual(world.orders, []);
});

test('the exact two-hour boundary flattens both legs and forbids another core entry', async () => {
  const world = makeWorld();
  const { bot, clock } = makeBot(world, { now: DEADLINE - 2 * 3_600_000 - 1, env: { KNOWN_FILLS: '12' } });
  await bot.tick();
  assert.equal(world.positions.size, 2);
  clock.now++;
  await bot.tick();
  assert.equal(world.positions.size, 0);
  await bot.tick();
  assert.equal(world.orders.length, 8);
  assert.equal(bot.state.lockedDay, '2027-01-04');
});

test('a refused top-up waits for a flat snapshot and cooldown before another buy', async () => {
  const world = makeWorld();
  const now = DEADLINE - 60 * 60_000;
  const { bot, statePath } = makeBot(world, { now, env: { KNOWN_FILLS: '10' } });
  world.failOrders = true;
  await bot.tick();
  assert.equal(bot.state.fills, 10);
  assert.equal(bot.state.exitLock, null);
  assert.equal(bot.state.seq, now + 1);
  world.failOrders = false;
  const retry = makeBot(world, { now: now + REJECT_COOLDOWN_MS - 1, statePath });
  await retry.bot.tick();
  assert.deepEqual(world.orders, []);
  retry.clock.now++;
  await retry.bot.tick();
  assert.equal(retry.bot.state.fills, 12);
  assert.deepEqual(world.orders.map((o) => o.side), ['buy', 'sell']);
});

test('a missing BTC candle history blocks top-ups without reserving an order ID', async () => {
  const world = makeWorld();
  world.closes1h.BTC = [];
  const now = DEADLINE - 3_600_000;
  const { bot } = makeBot(world, { now });
  await bot.tick();
  assert.equal(bot.state.exitLock, null);
  assert.equal(bot.state.seq, now);
  assert.deepEqual(world.orders, []);
});

test('authenticated transport and JSON failures cannot echo request credentials to logs', async () => {
  for (const failure of ['transport', 'json']) {
    const world = makeWorld();
    const fetch = world.fetchFn;
    const logs = [];
    const capture = (line) => logs.push(line);
    world.fetchFn = async (url, init) => {
      if (!url.endsWith('/orders')) return fetch(url, init);
      if (failure === 'transport') throw new Error(init.headers.authorization);
      return { ok: true, text: async () => init.headers.authorization };
    };
    const { bot } = makeBot(world, { logger: { log: capture, error: capture, warn: capture } });
    await bot.tick();
    assert.match(logs.join(' '), /\/v1\/orders/);
    assert.ok(!logs.join(' ').includes(mockToken));
    assert.equal(bot.state.fills, 0);
    assert.equal(bot.state.tradedDay, DAY);
  }
});
