import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { after } from 'node:test';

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
  SYMBOLS,
  trailingDecision,
} from './bot.mjs';

const testRoot = mkdtempSync(join(tmpdir(), 'perps-bot-'));
const caseDir = () => mkdtempSync(join(testRoot, 'case-'));
after(() => rmSync(testRoot, { recursive: true, force: true }));

const silent = { log() {}, warn() {}, error() {} };
const DAY = '2026-12-28';
const T0 = Date.parse(`${DAY}T10:00:00Z`);
const DEADLINE = Date.parse('2027-01-02T23:48:00Z');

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
    mids: { BTC: 94_000, ETH: 3_100, SOL: 200 },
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
        return respond({ order: { id, ...order, status: world.orderStatus }, receipt: { order_id: id } });
      }
      const qty = Number(order.qty) * (order.side === 'buy' ? 1 : -1);
      const next = (world.positions.get(order.symbol) ?? 0) + qty;
      if (Math.abs(next) < 1e-12) world.positions.delete(order.symbol);
      else world.positions.set(order.symbol, next);
      const id = `ord${world.orders.length}`;
      return respond({ order: { id, ...order, status: 'filled' }, receipt: { order_id: id } });
    }
    return respond({}, false, 404);
  };
  return world;
}

function makeBot(world, { now = T0, seedState = null, env = {}, statePath, logger = silent } = {}) {
  statePath ??= join(caseDir(), 'bot-state.json');
  if (seedState) writeFileSync(statePath, JSON.stringify(seedState));
  const clock = { now };
  const bot = createBot({
    env: { CT_API_KEY: 'test-key', COMMIT8: 'abcd1234', BOT_STATE_PATH: statePath, ...env },
    fetchFn: world.fetchFn,
    nowFn: () => clock.now,
    logger,
  });
  return { bot, clock, statePath };
}

function seededHolding(overrides = {}) {
  return {
    version: 1,
    seq: 100,
    fills: 6,
    dayKey: DAY,
    dayStartEquity: 10_000,
    tradedDay: DAY,
    lockedDay: null,
    peakDayPnl: null,
    trailingActive: false,
    entries: {
      [SYMBOLS.BTC]: { direction: 1, entryPrice: 94_000, dayKey: DAY },
      [SYMBOLS.ETH]: { direction: 1, entryPrice: 3_100, dayKey: DAY },
    },
    exitLock: null,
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
  const btcOnly = evaluateSignal({ BTC: up(90_000), ETH: ethQuiet });
  assert.deepEqual(btcOnly.legs.map((l) => l.coin), ['BTC']);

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
    env: { CT_API_KEY: 'test-key', COMMIT8: 'abcd1234', BOT_STATE_PATH: statePath },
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

test('take profit +280 and stop loss -220 close everything', async () => {
  for (const equity of [10_290, 9_770]) {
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
    seedState: seededHolding({ dayKey: '2027-01-02', tradedDay: '2027-01-02' }),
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

test('fills top-up round-trips near deadline when fills < 12', async () => {
  const world = makeWorld();
  const { bot } = makeBot(world, {
    now: DEADLINE - 5 * 3600_000, // 18:48 UTC: entry window closed, top-up runs
    seedState: seededHolding({ dayKey: '2027-01-02', tradedDay: '2027-01-01', entries: {}, fills: 8 }),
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
    () => createBot({ env: { CT_API_KEY: 'k', COMMIT8: 'xyz' }, fetchFn: world.fetchFn, logger: silent }),
    /COMMIT8/,
  );
  assert.throws(
    () => createBot({ env: { COMMIT8: 'abcd1234' }, fetchFn: world.fetchFn, logger: silent }),
    /CT_API_KEY/,
  );
});

// ---------- regression tests from independent review ----------

test('exitLock survives UTC midnight until flat', async () => {
  const world = makeWorld();
  world.positions.set(SYMBOLS.BTC, 0.02);
  const { bot } = makeBot(world, {
    now: Date.parse('2026-12-29T00:10:00Z'),
    seedState: seededHolding({ exitLock: { dayKey: DAY, reason: 'day-close' } }),
  });
  await bot.tick(); // day PnL reset to 0, but the failed day-close must retry
  assert.equal(world.orders.length, 1);
  assert.equal(world.orders[0].side, 'sell');
  assert.equal(world.positions.size, 0);
  assert.equal(bot.state.exitLock, null);
});

test('top-up stops at deadline-2h unless below the hard fills gate', async () => {
  const calm = makeWorld();
  const a = makeBot(calm, {
    now: DEADLINE - 3600_000,
    seedState: seededHolding({ dayKey: '2027-01-02', tradedDay: '2027-01-02', entries: {}, fills: 11 }),
  });
  await a.bot.tick();
  assert.equal(calm.orders.length, 0); // 11 fills: honour deadline-2h flat

  const urgent = makeWorld();
  const b = makeBot(urgent, {
    now: DEADLINE - 3600_000,
    seedState: seededHolding({ dayKey: '2027-01-02', tradedDay: '2027-01-02', entries: {}, fills: 9 }),
  });
  await b.bot.tick();
  assert.equal(urgent.orders.length, 2); // 9 fills: hard gate wins, round-trip
  assert.equal(urgent.positions.size, 0);
});

test('top-up sell failure sets exitLock and closes next tick', async () => {
  const world = makeWorld();
  world.failSellOnce = true;
  const { bot } = makeBot(world, {
    now: DEADLINE - 5 * 3600_000,
    seedState: seededHolding({ dayKey: '2027-01-02', tradedDay: '2027-01-01', entries: {}, fills: 8 }),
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
  assert.equal(normalizeQtyText('-1.2300', -1.23), '1.2300');
  assert.equal(normalizeQtyText('1e-5', 0.00001), '0.00001');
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
        env: { CT_API_KEY: 'k', COMMIT8: 'abcd1234', BOT_STATE_PATH: statePath },
        fetchFn: world.fetchFn,
        logger: silent,
      }),
    /corrupt/,
  );
});

test('single-instance lock blocks a second live bot, stale lock is taken over', async () => {
  const world = makeWorld();
  const { bot, statePath } = makeBot(world, { env: { ONCE: '1' } });
  writeFileSync(`${statePath}.lock`, '1'); // pid 1 is alive
  await assert.rejects(bot.start(), /Another bot instance/);
  writeFileSync(`${statePath}.lock`, '4194303'); // stale
  await bot.start(); // ONCE tick, then releases
  assert.throws(() => readFileSync(`${statePath}.lock`, 'utf8'), /ENOENT/);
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
  assert.equal(normalizeQtyText('1.234567890123e-5', 1.234567890123e-5), '0.00001234567890123');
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

test('top-ups never preempt the final core entry window, even below ten fills', async () => {
  const world = makeWorld();
  const { bot } = makeBot(world, { now: DEADLINE - 10 * 3600_000 });
  await bot.tick();
  assert.equal(world.orders.length, 6);
  assert.ok(world.orders.every((order) => order.side === 'buy'));
  assert.equal(bot.state.topups, 0);
});

test('top-up records exit intent before buying and never sells an unverified quantity', async () => {
  for (const snapshot of [{ items: [] }, { items: [{ symbol: SYMBOLS.BTC, qty: '-0.01' }] }, {}, null]) {
    const world = makeWorld();
    const fetch = world.fetchFn;
    let saved;
    const now = DEADLINE - 5 * 3600_000;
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
  const { bot } = makeBot(world, { now: DEADLINE - 5 * 3600_000 });
  await bot.tick();
  assert.equal(world.orders[1].qty, '0.00012345');
  assert.equal(world.positions.size, 0);
  assert.equal(bot.state.exitLock, null);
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
  const { bot } = makeBot(world, { now: DEADLINE - 5 * 3600_000 });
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
    const { bot } = makeBot(world, { seedState: seededHolding() });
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
  for (const now of [Date.parse('2026-12-26T10:00Z'), DEADLINE - 15 * 60_000, DEADLINE]) {
    const world = makeWorld();
    await makeBot(world, { now }).bot.tick();
    assert.equal(world.orders.length, 0);
  }
});

test('recheck the entry cutoff between slices and the top-up cutoff after price I/O', async () => {
  const world = makeWorld();
  const fetch = world.fetchFn;
  world.fetchFn = (url, init) => {
    if (url.endsWith('/orders')) clock.now += 2000;
    return fetch(url, init);
  };
  const { bot, clock } = makeBot(world, { now: Date.parse(`${DAY}T17:59:59Z`) });
  await bot.tick();
  assert.equal(world.orders.length, 1);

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
    { fills: '8' }, { fills: -1 }, { dayStartEquity: null }, { dayKey: 'bad' },
    { tradedDay: undefined }, { lockedDay: false }, { entries: [] },
    { entries: { [SYMBOLS.BTC]: { direction: 0 } } }, { exitLock: {} }, { trailingActive: 'no' },
  ]) {
    assert.throws(() => makeBot(makeWorld(), { seedState: seededHolding(patch) }), /state file/i);
  }
  for (const env of [{ KNOWN_FILLS: '-1' }, { KNOWN_FILLS: '1.5' }, { POLL_INTERVAL_SEC: 'Infinity' }]) {
    assert.throws(() => makeBot(makeWorld(), { env }), /KNOWN_FILLS|POLL_INTERVAL_SEC/);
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
  const { bot } = makeBot(world, { now: DEADLINE - 5 * 3600_000 });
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
  assert.equal(bot.state.lockedDay, '2026-12-29');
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
  assert.equal(world.orders[0].client_order_id, 'mf1.abcd1234.102');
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
    assert.equal(auth, url.startsWith('https://venue.test/') ? 'Bearer test-key' : undefined);
  }
  assert.match(logs.join(' '), /401/);
  assert.doesNotMatch(logs.join(' '), /test-key/);
});
