import assert from 'node:assert/strict';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';

import {
  clampConfig,
  contractSymbol,
  createState,
  exitReason,
  filterByBooks,
  loadState,
  parseGamma,
  positionNotional,
  runBot,
  saveState,
  stepOnce,
  utcDate,
  DAY_MS,
} from '../node/bot.mjs';
import { bindAgent, computeBindNonce, toLowerBase32 } from '../node/bind.mjs';

const NOW = Date.parse('2026-12-28T12:00:00Z');
const cfg = clampConfig();

function tempDir(t) {
  const dir = mkdtempSync(join(tmpdir(), 'pred-week-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function market(slug, { days = 20, volume = 50_000, event = slug, active = true, closed = false } = {}) {
  return {
    slug,
    version: 'v1',
    outcomes: JSON.stringify(['Yes', 'No']),
    clobTokenIds: JSON.stringify([`${slug}-yes-token`, `${slug}-no-token`]),
    endDate: new Date(NOW + days * DAY_MS).toISOString(),
    volume24hr: volume,
    active,
    closed,
    acceptingOrders: true,
    enableOrderBook: true,
    events: [{ id: event }],
  };
}

function instrumentsFor(markets) {
  const set = new Set();
  for (const m of markets) {
    const tokens = JSON.parse(m.clobTokenIds);
    set.add(contractSymbol(m.slug, 'YES', tokens[0]));
    set.add(contractSymbol(m.slug, 'NO', tokens[1]));
  }
  return set;
}

function booksFor(markets, yesBid, yesAsk) {
  // NO book mirrors YES: noBid = 1 - yesAsk, noAsk = 1 - yesBid.
  const books = new Map();
  for (const m of markets) {
    const [yes, no] = JSON.parse(m.clobTokenIds);
    books.set(yes, { bid: yesBid, ask: yesAsk, mid: (yesBid + yesAsk) / 2 });
    books.set(no, { bid: 1 - yesAsk, ask: 1 - yesBid, mid: 1 - (yesBid + yesAsk) / 2 });
  }
  return books;
}

function mockDeps({ markets = [], books = new Map(), equity = 10_000, cash, positions = [], orders = [], now = NOW } = {}) {
  return {
    commit8: 'abcd1234',
    now: () => now,
    log: () => {},
    save: () => {},
    heartbeat: () => {},
    getAccount: async () => ({ equity, cash }),
    getPositions: async () => positions,
    getInstruments: async () => instrumentsFor(markets),
    getGamma: async () => markets,
    getBooks: async (tokens) => new Map(tokens.filter((t) => books.has(t)).map((t) => [t, books.get(t)])),
    placeOrder: async (req) => {
      orders.push(req);
      return { order: { status: 'filled' }, receipt: { order_id: `o${orders.length}` } };
    },
  };
}

test('contractSymbol: slug mapping, side suffix, long-slug hash truncation', () => {
  assert.equal(contractSymbol('will-it-rain', 'YES', 't1'), 'WILL_IT_RAIN_YES.POLYMARKET');
  assert.equal(contractSymbol('will-it-rain', 'NO', 't2'), 'WILL_IT_RAIN_NO.POLYMARKET');
  const long = contractSymbol('a'.repeat(120), 'YES', 'tok');
  assert.ok(long.length <= 64);
  assert.ok(long.endsWith('_YES.POLYMARKET'));
  assert.notEqual(contractSymbol('a'.repeat(120), 'YES', 'tok1'), contractSymbol('a'.repeat(120), 'YES', 'tok2'));
});

test('parseGamma: end-window, volume, active and instrument alignment filters', () => {
  const markets = [
    market('good', { days: 20 }),
    market('too-soon', { days: 5 }),
    market('too-far', { days: 60 }),
    market('quiet', { days: 20, volume: 10 }),
    market('closed-one', { days: 20, closed: true }),
    market('not-listed', { days: 20 }),
  ];
  const instruments = instrumentsFor(markets.filter((m) => m.slug !== 'not-listed'));
  const { candidates, bySymbol } = parseGamma(markets, instruments, NOW, cfg);
  assert.deepEqual([...new Set(candidates.map((c) => c.slug))], ['good']);
  assert.equal(candidates.length, 2); // both sides pass gamma filters; book picks the favorite
  assert.ok(bySymbol.has(contractSymbol('not-listed', 'YES', 'not-listed-yes-token')));
});

test('filterByBooks: favorite band, spread cap, one per event, volume order', () => {
  const markets = [
    market('fav-yes', { volume: 90_000, event: 'e1' }),
    market('fav-no', { volume: 80_000, event: 'e2' }),
    market('wide', { volume: 70_000, event: 'e3' }),
    market('mid-price', { volume: 60_000, event: 'e4' }),
    market('same-event', { volume: 95_000, event: 'e1' }),
  ];
  const { candidates } = parseGamma(markets, instrumentsFor(markets), NOW, cfg);
  const books = new Map();
  const set = (slug, yb, ya) => {
    books.set(`${slug}-yes-token`, { bid: yb, ask: ya, mid: (yb + ya) / 2 });
    books.set(`${slug}-no-token`, { bid: 1 - ya, ask: 1 - yb, mid: 1 - (yb + ya) / 2 });
  };
  set('fav-yes', 0.9, 0.91); // YES favorite
  set('fav-no', 0.09, 0.1); // NO favorite at 0.90/0.91
  set('wide', 0.88, 0.915); // spread 0.035 > cap
  set('mid-price', 0.5, 0.51); // neither side in band
  set('same-event', 0.92, 0.93); // same event as fav-yes, higher volume wins
  const picks = filterByBooks(candidates, books, cfg);
  assert.deepEqual(picks.map((p) => p.symbol), [
    contractSymbol('same-event', 'YES', 'same-event-yes-token'),
    contractSymbol('fav-no', 'NO', 'fav-no-no-token'),
  ]);
});

test('exitReason: stop-drop, stop-floor, take-price, take-gain, hold', () => {
  assert.equal(exitReason(0.9, 0.84), 'stop-drop'); // exactly entry - 0.06
  assert.equal(exitReason(0.82, 0.74), 'stop-floor');
  assert.equal(exitReason(0.96, 0.98), 'take-price');
  assert.equal(exitReason(0.85, 0.9), 'take-gain'); // entry + 0.05
  assert.equal(exitReason(0.9, 0.88), null);
  assert.equal(exitReason(0.9, 0.94), null);
  assert.equal(exitReason(null, 0.9), null);
  assert.equal(exitReason(null, 0.7), 'stop-floor'); // adopted position still protected
});

test('positionNotional: per-position frac, deployment cap, floor', () => {
  assert.equal(positionNotional(10_000, 0, cfg), 700);
  assert.equal(positionNotional(10_000, 5_200, cfg), 300); // 55% cap leaves 300
  assert.equal(positionNotional(10_000, 5_400, cfg), 0); // below meaningful floor
  assert.equal(positionNotional(10_000, 6_000, cfg), 0);
});

test('stepOnce: buys 7 diversified favorites, 2 subs each, tagged, <=55% deployed', async () => {
  const markets = Array.from({ length: 10 }, (_, i) => market(`m${i}`, { volume: 100_000 - i * 1000 }));
  const books = booksFor(markets, 0.9, 0.91);
  const orders = [];
  const state = createState(NOW);
  const summary = await stepOnce(state, cfg, mockDeps({ markets, books, orders }));
  const buys = orders.filter((o) => o.side === 'buy');
  assert.equal(buys.length, 14); // 7 positions x 2 requests, actual fills are venue-side
  assert.equal(new Set(buys.map((o) => o.symbol)).size, 7);
  const total = buys.reduce((s, o) => s + Number(o.notional), 0);
  assert.ok(total <= 0.55 * 10_000, `deployed ${total}`);
  assert.ok(Math.abs(total - 4900) < 1);
  for (const o of buys) {
    assert.match(o.client_order_id, /^mf1\.abcd1234\.\d+$/);
    assert.equal(o.asset_class, 'prediction');
    assert.equal(o.time_in_force, 'gtc');
  }
  const seqs = buys.map((o) => Number(o.client_order_id.split('.')[2]));
  assert.deepEqual(seqs, [...seqs].sort((a, b) => a - b));
  assert.equal(new Set(seqs).size, seqs.length);
  assert.equal(summary.held, 7);
});

test('stepOnce: no churn — full book of holdings places no orders', async () => {
  const markets = Array.from({ length: 7 }, (_, i) => market(`h${i}`));
  const books = booksFor(markets, 0.9, 0.91);
  const state = createState(NOW);
  const positions = markets.map((m) => {
    const symbol = contractSymbol(m.slug, 'YES', `${m.slug}-yes-token`);
    state.entries[symbol] = {
      entryPrice: 0.91, targetNotional: 700, subsDone: 2, subsPlanned: 2,
      date: utcDate(NOW), token: `${m.slug}-yes-token`, eventKey: m.slug,
    };
    return { symbol, qty: '769.23' };
  });
  state.initialized = true;
  const orders = [];
  await stepOnce(state, cfg, mockDeps({ markets, books, positions, orders }));
  assert.equal(orders.length, 0);
});

test('stepOnce: stop-loss sells, slot refills next cycle, exited market banned same day', async () => {
  const markets = Array.from({ length: 9 }, (_, i) => market(`s${i}`, { volume: 100_000 - i * 1000 }));
  const books = booksFor(markets, 0.9, 0.91);
  const state = createState(NOW);
  const orders = [];
  await stepOnce(state, cfg, mockDeps({ markets, books, orders }));
  assert.equal(orders.filter((o) => o.side === 'buy').length, 14);

  // First holding crashes through the stop; positions now reflect the buys.
  const heldSymbols = Object.keys(state.entries);
  const crashed = heldSymbols[0];
  books.set(state.entries[crashed].token, { bid: 0.8, ask: 0.81, mid: 0.805 });
  const positions = heldSymbols.map((symbol) => ({ symbol, qty: '769.23' }));
  orders.length = 0;
  const deps = mockDeps({ markets, books, positions, orders });
  await stepOnce(state, cfg, deps);
  const sells = orders.filter((o) => o.side === 'sell');
  assert.deepEqual(sells.map((o) => o.symbol), [crashed]);
  assert.equal(sells[0].qty, '769.23'); // full close, exact quantity
  assert.equal(state.exited[crashed], utcDate(NOW));

  // Next cycle: slot refills from a fresh market, never the crashed one.
  const remaining = positions.filter((p) => p.symbol !== crashed);
  orders.length = 0;
  await stepOnce(state, cfg, mockDeps({ markets, books, positions: remaining, orders }));
  const rebuys = orders.filter((o) => o.side === 'buy');
  assert.equal(rebuys.length, 2);
  assert.ok(rebuys.every((o) => o.symbol !== crashed));
});

test('stepOnce: daily loss > $250 sells everything and pauses entries', async () => {
  const markets = Array.from({ length: 7 }, (_, i) => market(`d${i}`));
  const books = booksFor(markets, 0.9, 0.91);
  const state = createState(NOW);
  state.dayStart = { date: utcDate(NOW), equity: 10_000 };
  const positions = markets.map((m) => {
    const symbol = contractSymbol(m.slug, 'YES', `${m.slug}-yes-token`);
    state.entries[symbol] = {
      entryPrice: 0.91, targetNotional: 700, subsDone: 2, subsPlanned: 2,
      date: utcDate(NOW), token: `${m.slug}-yes-token`, eventKey: m.slug,
    };
    return { symbol, qty: '769.23' };
  });
  const orders = [];
  const summary = await stepOnce(state, cfg, mockDeps({ markets, books, equity: 9_700, positions, orders }));
  assert.equal(summary.paused, true);
  assert.equal(orders.filter((o) => o.side === 'sell').length, 7);
  assert.equal(orders.filter((o) => o.side === 'buy').length, 0);
  assert.equal(state.pausedDate, utcDate(NOW));

  // Next UTC day: pause lifts, day-start re-anchors.
  const nextDay = NOW + DAY_MS;
  const orders2 = [];
  const summary2 = await stepOnce(
    state, cfg,
    mockDeps({ markets, books, equity: 9_700, positions: [], orders: orders2, now: nextDay }),
  );
  assert.equal(summary2.paused, false);
  assert.ok(orders2.filter((o) => o.side === 'buy').length > 0);
});

test('stepOnce: take-profit at >=0.98 banks the position', async () => {
  const markets = [market('tp')];
  const books = booksFor(markets, 0.98, 0.985);
  const state = createState(NOW);
  const symbol = contractSymbol('tp', 'YES', 'tp-yes-token');
  state.entries[symbol] = {
    entryPrice: 0.95, targetNotional: 700, subsDone: 2, subsPlanned: 2,
    date: utcDate(NOW), token: 'tp-yes-token', eventKey: 'tp',
  };
  const orders = [];
  await stepOnce(state, cfg, mockDeps({ markets, books, positions: [{ symbol, qty: '736.84' }], orders }));
  assert.deepEqual(orders.map((o) => o.side), ['sell']);
});

test('state persistence: save/load round-trip, seq never goes backwards', (t) => {
  const dir = tempDir(t);
  const path = join(dir, 'state.json');
  const state = createState(NOW);
  state.seq += 5;
  state.entries['X_YES.POLYMARKET'] = { entryPrice: 0.9, subsDone: 2, subsPlanned: 2, date: utcDate(NOW), token: 't', eventKey: 'x' };
  saveState(path, state);
  const loaded = loadState(path, NOW);
  assert.equal(loaded.seq, state.seq);
  assert.equal(loaded.entries['X_YES.POLYMARKET'].entryPrice, 0.9);
  // Clock-based floor: even a fresh state starts above any earlier tag.
  assert.ok(createState(NOW + 60_000).seq > createState(NOW).seq);
});

test('bind nonce: format, determinism, base32 vector', () => {
  const nonce = computeBindNonce('predicted-predictions-week-01', 'acct1', 'agt_1');
  assert.equal(nonce, 'mf1:2gnsetu7gfivt2s7drhxoqfvysfipt2xascho6hv');
  assert.match(nonce, /^mf1:[a-z2-7]{40}$/);
  assert.equal(nonce, computeBindNonce('predicted-predictions-week-01', 'acct1', 'agt_1'));
  assert.notEqual(nonce, computeBindNonce('predicted-predictions-week-01', 'acct1', 'agt_2'));
  // RFC 4648 test vectors, lowercase unpadded.
  assert.equal(toLowerBase32(Buffer.from('f')), 'my');
  assert.equal(toLowerBase32(Buffer.from('fo')), 'mzxq');
  assert.equal(toLowerBase32(Buffer.from('foobar')), 'mzxw6ytboi');
});

test('parseGamma: reversed outcomes order maps tokens to the right side', () => {
  const m = market('rev');
  m.outcomes = JSON.stringify(['No', 'Yes']);
  m.clobTokenIds = JSON.stringify(['rev-no-token', 'rev-yes-token']);
  const instruments = new Set([
    contractSymbol('rev', 'YES', 'rev-yes-token'),
    contractSymbol('rev', 'NO', 'rev-no-token'),
  ]);
  const { candidates } = parseGamma([m], instruments, NOW, cfg);
  const yes = candidates.find((c) => c.side === 'YES');
  const no = candidates.find((c) => c.side === 'NO');
  assert.equal(yes.token, 'rev-yes-token');
  assert.equal(no.token, 'rev-no-token');
  // Non-binary outcomes are skipped entirely.
  const m2 = market('ternary');
  m2.outcomes = JSON.stringify(['A', 'B']);
  assert.equal(parseGamma([m2], instrumentsFor([m2]), NOW, cfg).candidates.length, 0);
});

test('stepOnce: transient venue failure does not ban markets or burn the day budget', async () => {
  const markets = Array.from({ length: 9 }, (_, i) => market(`t${i}`, { volume: 100_000 - i * 1000 }));
  const books = booksFor(markets, 0.9, 0.91);
  const state = createState(NOW);
  const orders = [];
  const deps = mockDeps({ markets, books, orders });
  deps.placeOrder = async () => {
    throw new Error('HTTP 503 /v1/orders: upstream unavailable');
  };
  await stepOnce(state, cfg, deps);
  assert.equal(Object.keys(state.entries).length, 0);
  assert.equal(Object.keys(state.exited).length, 0);
  assert.equal(state.entriesByDate[utcDate(NOW)] ?? 0, 0);
  // Venue recovers: the same markets are still buyable.
  const deps2 = mockDeps({ markets, books, orders });
  await stepOnce(state, cfg, deps2);
  assert.equal(orders.filter((o) => o.side === 'buy').length, 14);
});

test('stepOnce: accepted-but-unfilled sell is not sold twice', async () => {
  const markets = [market('ps')];
  const books = booksFor(markets, 0.8, 0.81);
  const state = createState(NOW);
  const symbol = contractSymbol('ps', 'YES', 'ps-yes-token');
  state.entries[symbol] = {
    entryPrice: 0.91, targetNotional: 700, subsDone: 2, subsPlanned: 2,
    date: utcDate(NOW), token: 'ps-yes-token', eventKey: 'ps',
  };
  const orders = [];
  const positions = [{ symbol, qty: '769.23' }];
  await stepOnce(state, cfg, mockDeps({ markets, books, positions, orders }));
  assert.equal(orders.filter((o) => o.side === 'sell').length, 1);
  // Position still visible next cycle (fill lag): no second sell.
  await stepOnce(state, cfg, mockDeps({ markets, books, positions, orders, now: NOW + 120_000 }));
  await stepOnce(state, cfg, mockDeps({ markets, books, positions, orders, now: NOW + 7 * 3_600_000 }));
  assert.equal(orders.filter((o) => o.side === 'sell').length, 1);
});

test('stepOnce: gamma outage cannot block stop-loss exits', async () => {
  const markets = [market('go')];
  const books = booksFor(markets, 0.8, 0.81);
  const state = createState(NOW);
  const symbol = contractSymbol('go', 'YES', 'go-yes-token');
  state.entries[symbol] = {
    entryPrice: 0.91, targetNotional: 700, subsDone: 2, subsPlanned: 2,
    date: utcDate(NOW), token: 'go-yes-token', eventKey: 'go',
  };
  const orders = [];
  const deps = mockDeps({ markets, books, positions: [{ symbol, qty: '769.23' }], orders });
  deps.getGamma = async () => {
    throw new Error('HTTP 503 gamma');
  };
  deps.getInstruments = async () => {
    throw new Error('HTTP 503 instruments');
  };
  await stepOnce(state, cfg, deps);
  assert.deepEqual(orders.map((o) => o.side), ['sell']);
});

test('Gamma requires an unambiguous binary outcome and token pair, including v2 markets', () => {
  const m = market('binary');
  const instruments = instrumentsFor([m]);
  for (const changes of [
    { outcomes: null }, { outcomes: 'bad-json' }, { outcomes: ['Yes'] },
    { outcomes: ['Yes', 'No', 'Maybe'] }, { outcomes: ['No', 'No'] },
    { clobTokenIds: ['same', 'same'] }, { clobTokenIds: [null, 'n'] },
  ]) {
    const result = parseGamma([{ ...m, ...changes }], instruments, NOW, cfg);
    assert.equal(result.candidates.length, 0);
    assert.equal(result.bySymbol.size, 0);
  }
  const v2 = { ...m, version: 'v2', outcomes: [' No ', 'YES'], positionIds: ['n', 'y'] };
  const result = parseGamma([v2], instruments, NOW, cfg);
  assert.equal(result.bySymbol.get('BINARY_YES.POLYMARKET').token, 'y');
  assert.equal(result.bySymbol.get('BINARY_NO.POLYMARKET').token, 'n');
});

test('accept inclusive price boundaries, reject crossed, non-finite and shallow books', () => {
  const candidate = { token: 'token', eventKey: 'event', volume: 5000 };
  const count = (book) => filterByBooks([candidate], new Map([['token', book]]), cfg, false, 350).length;
  assert.equal(count({ bid: 0.895, ask: 0.91, askDepthUsd: 350 }), 1);
  for (const changes of [{ bid: 0.92 }, { bid: null }, { ask: NaN }, { askDepthUsd: NaN }, { askDepthUsd: 349.99 }]) {
    assert.equal(count({ bid: 0.90, ask: 0.91, askDepthUsd: 350, ...changes }), 0);
  }
  assert.equal(exitReason(0.91, 0.96), 'take-gain');
  assert.equal(exitReason(0.86, 0.80), 'stop-drop');
  assert.equal(exitReason(0.91, 5), null);
});

test('TRADE_SYMBOLS limits purchases while held contracts still exit on bid-only quotes', async () => {
  const markets = [market('held'), market('other'), market('allowed')];
  const books = booksFor(markets, 0.9, 0.91);
  books.set('held-yes-token', { bid: 0.99, ask: null });
  const positions = [{ symbol: 'HELD_YES.POLYMARKET', qty: '10.5000', avg_entry_price: '0.90' }];
  const orders = [];
  const custom = clampConfig({ tradeSymbols: ' allowed_yes.polymarket ' });
  await stepOnce(createState(NOW), custom, mockDeps({ markets, books, positions, orders }));
  assert.deepEqual(orders.map((o) => o.symbol), ['HELD_YES.POLYMARKET', 'ALLOWED_YES.POLYMARKET', 'ALLOWED_YES.POLYMARKET']);
  assert.equal(orders[0].qty, '10.5000');
  assert.throws(() => clampConfig({ tradeSymbols: 'BTC-USD' }), /TRADE_SYMBOLS/);
});

test('strict picks come first, relaxed picks stop at five different events', async () => {
  const markets = [
    market('strict', { volume: 1000 }), market('related', { event: 'strict', days: 8 }),
    ...Array.from({ length: 7 }, (_, i) => market(`relaxed-${i}`, { days: 8 })),
  ];
  const books = booksFor(markets, 0.8, 0.81);
  books.set('strict-yes-token', { bid: 0.9, ask: 0.91 });
  const state = createState(NOW);
  const result = await stepOnce(state, cfg, mockDeps({ markets, books }));
  assert.equal(result.bought.length, 10);
  assert.equal(result.bought[0], 'STRICT_YES.POLYMARKET');
  assert.equal(new Set(Object.values(state.entries).map((e) => e.eventKey)).size, 5);
});

test('the same-day ban covers a change of side, including hashed symbols', async () => {
  const slug = 'flip-'.repeat(20);
  const markets = [market(slug)];
  const books = booksFor(markets, 0.09, 0.1);
  const state = createState(NOW);
  state.exited[contractSymbol(slug, 'YES', `${slug}-yes-token`)] = utcDate(NOW);
  const orders = [];
  await stepOnce(state, cfg, mockDeps({ markets, books, orders }));
  assert.equal(orders.length, 0);
  await stepOnce(state, cfg, mockDeps({ markets, books, orders, now: NOW + DAY_MS }));
  assert.equal(orders.length, 2);
  assert.equal(orders[0].symbol, contractSymbol(slug, 'NO', `${slug}-no-token`));
});

test('refused first entries free daily capacity, replacements stay capped by UTC day', async () => {
  const markets = Array.from({ length: 8 }, (_, i) => market(`replacement-${i}`));
  const books = booksFor(markets, 0.9, 0.91);
  const state = createState(NOW);
  state.initialized = true;
  const orders = [];
  const deps = mockDeps({ markets, books, orders });
  const place = deps.placeOrder;
  deps.placeOrder = async (req) => {
    if (req.symbol === 'REPLACEMENT_0_YES.POLYMARKET') throw new Error('HTTP 422 invalid instrument');
    return place(req);
  };
  await stepOnce(state, cfg, deps);
  await stepOnce(state, cfg, deps);
  assert.equal(state.exited['REPLACEMENT_0_YES.POLYMARKET'], utcDate(NOW));
  assert.equal(state.entriesByDate[utcDate(NOW)], 3);
  assert.equal(state.replacementsByDate[utcDate(NOW)], 3);
  assert.equal(orders.length, 6);
  const positions = Object.keys(state.entries).map((symbol) => ({ symbol, qty: '769.23' }));
  await stepOnce(state, cfg, mockDeps({ markets, books, positions, orders, now: NOW + DAY_MS }));
  assert.equal(orders.length, 12);
});

const buyCents = (orders) => orders.filter((o) => o.side === 'buy')
  .reduce((sum, o) => sum + Math.round(Number(o.notional) * 100), 0);

test('deployment uses exact cents, includes full buy cost and never exceeds reported cash', async () => {
  const markets = Array.from({ length: 8 }, (_, i) => market(`max-${i}`));
  const books = booksFor(markets, 0.9, 0.91);
  const custom = clampConfig({ targetPositions: 8, perPositionFrac: 0.08 });
  const orders = [];
  await stepOnce(createState(NOW), custom, mockDeps({ markets, books, orders, equity: '10000.20' }));
  assert.deepEqual(orders.slice(0, 2).map((o) => o.notional), ['400.00', '400.01']);
  assert.equal(buyCents(orders), 550011);
  orders.length = 0;
  await stepOnce(createState(NOW), cfg, mockDeps({ markets, books, orders, cash: '500.01' }));
  assert.equal(buyCents(orders), 50001);
  orders.length = 0;
  await stepOnce(createState(NOW), cfg, mockDeps({ markets, books, orders, cash: 'invalid' }));
  assert.equal(orders.length, 0);
});

test('pending buys and unconfirmed sells reserve capital, even across midnight', async () => {
  const custom = clampConfig({ maxDeployFrac: 0.10 });
  const markets = [market('first'), market('second'), market('third')];
  const books = booksFor(markets, 0.865, 0.875);
  const now = Date.parse('2026-12-28T23:59:00Z');
  const state = createState(now);
  const orders = [];
  await stepOnce(state, custom, mockDeps({ markets: [markets[0]], books, orders, now }));
  assert.equal(buyCents(orders), 70000);
  await stepOnce(state, custom, mockDeps({ markets, books, orders, now: now + 120_000 }));
  assert.equal(buyCents(orders), 100000);
  assert.equal(orders[2].symbol, 'SECOND_YES.POLYMARKET');
  books.set('first-yes-token', { bid: 0.78, ask: 0.79 });
  const positions = [{ symbol: 'FIRST_YES.POLYMARKET', qty: '800' }];
  await stepOnce(state, custom, mockDeps({ markets, books, orders, positions, now: now + 240_000 }));
  assert.equal(orders.at(-1).side, 'sell');
  assert.equal(buyCents(orders), 100000);
});

test('a partial plan resumes once within the cap, only on a tradable, deep book', async (t) => {
  const path = join(tempDir(t), 'state.json');
  const markets = [market('resume'), market('held')];
  const books = booksFor(markets, 0.865, 0.875);
  books.set('held-yes-token', { bid: 0.80, ask: 0.81 });
  const custom = clampConfig({ maxDeployFrac: 0.1 });
  const positions = [{ symbol: 'HELD_YES.POLYMARKET', qty: '375', avgPrice: 0.8 }];
  const state = createState(NOW);
  const deps = mockDeps({ markets, books, positions });
  deps.save = () => saveState(path, state);
  let attempts = 0;
  deps.placeOrder = async () => {
    attempts += 1;
    if (attempts === 2) throw new Error('HTTP 429 rate limited');
    return { order: { status: 'filled' } };
  };
  await stepOnce(state, custom, deps);
  const symbol = 'RESUME_YES.POLYMARKET';
  const restarted = loadState(path, NOW);
  assert.equal(restarted.entries[symbol].subsDone, 1);
  positions.push({ symbol, qty: '400', avgPrice: 0.875 });
  const orders = [];
  const next = mockDeps({ markets, books, positions, orders });
  const open = next.getInstruments;
  next.getInstruments = async () => new Set();
  await stepOnce(restarted, custom, next);
  next.getInstruments = open;
  books.get('resume-yes-token').askDepthUsd = 349;
  await stepOnce(restarted, custom, next);
  assert.equal(orders.length, 0);
  books.get('resume-yes-token').askDepthUsd = 350;
  await stepOnce(restarted, custom, next);
  await stepOnce(restarted, custom, next);
  assert.deepEqual(orders.map((o) => o.notional), ['350.00']);
  assert.equal(restarted.entries[symbol].subsDone, 2);
});

test('a lost acknowledgement preserves the intent on disk and prevents replay', async (t) => {
  const path = join(tempDir(t), 'state.json');
  const markets = [market('lag')];
  const books = booksFor(markets, 0.865, 0.875);
  const symbol = 'LAG_YES.POLYMARKET';
  const state = createState(NOW);
  const deps = mockDeps({ markets, books });
  deps.save = () => saveState(path, state);
  let beforePost;
  let tag;
  deps.placeOrder = async (req) => {
    beforePost = loadState(path, NOW);
    tag = req.client_order_id;
    throw new Error('connection closed before response');
  };
  await stepOnce(state, cfg, deps);
  assert.equal(beforePost.entries[symbol].pendingBuyTag, tag);
  assert.equal(beforePost.entries[symbol].subsDone, 0);
  const restarted = loadState(path, NOW);
  const orders = [];
  await stepOnce(restarted, cfg, mockDeps({ markets, books, orders }));
  assert.equal(orders.length, 0);
  const positions = [{ symbol, qty: '400', avgPrice: 0.875 }];
  await stepOnce(restarted, cfg, mockDeps({ markets, books, orders, positions }));
  assert.equal(orders.length, 1);
  assert.notEqual(orders[0].client_order_id, tag);
  assert.equal(restarted.entries[symbol].subsDone, 2);
  assert.equal(restarted.entries[symbol].pendingBuyTag, undefined);
});

test('an order is never sent if the pre-order state write fails', async () => {
  const markets = [market('disk')];
  const orders = [];
  const state = createState(NOW);
  const deps = mockDeps({ markets, books: booksFor(markets, 0.9, 0.91), orders });
  deps.save = () => { if (state.entries['DISK_YES.POLYMARKET']?.pendingBuyTag) throw new Error('disk full'); };
  await assert.rejects(stepOnce(state, cfg, deps), /disk full/);
  assert.equal(orders.length, 0);
});

test('a rejected exit cannot trigger a buy into the same partial position', async () => {
  const markets = [market('risk')];
  const symbol = 'RISK_YES.POLYMARKET';
  const state = createState(NOW);
  state.entries[symbol] = {
    entryPrice: 0.94, targetNotional: 700, subsDone: 1, subsPlanned: 2,
    date: utcDate(NOW), token: 'risk-yes-token', eventKey: 'risk',
  };
  const orders = [];
  const deps = mockDeps({ markets, books: booksFor(markets, 0.87, 0.88), positions: [{ symbol, qty: '372' }] });
  deps.placeOrder = async (req) => {
    orders.push(req);
    return { order: { status: 'rejected' } };
  };
  await stepOnce(state, cfg, deps);
  assert.deepEqual(orders.map((o) => o.side), ['sell']);
  assert.equal(state.entries[symbol].pendingSellAt, undefined);
  assert.equal(state.exited[symbol], undefined);
});

test('unpriced holdings defer new risk, then recover their event and actual entry price', async () => {
  const state = createState(NOW);
  const symbol = 'ADOPT_YES.POLYMARKET';
  const positions = [{ symbol, qty: '100' }];
  const orders = [];
  const markets = [market('adopt', { event: 'shared' }), market('related', { event: 'shared' }), market('fresh')];
  const books = booksFor(markets, 0.90, 0.91);
  const deps = mockDeps({ markets, books, positions, orders });
  const unavailable = async () => { throw new Error('offline'); };
  await stepOnce(state, cfg, { ...deps, getGamma: unavailable });
  assert.equal(state.entries[symbol].token, null);
  await stepOnce(state, cfg, { ...deps, getBooks: unavailable });
  assert.equal(state.entries[symbol].eventKey, 'shared');
  assert.equal(orders.length, 0);
  await stepOnce(state, cfg, deps);
  assert.equal(state.entries[symbol].entryPrice, 0.9);
  assert.deepEqual(orders.map((o) => o.symbol), ['FRESH_YES.POLYMARKET', 'FRESH_YES.POLYMARKET']);
  positions[0].avgPrice = '0.96';
  await stepOnce(state, cfg, deps);
  assert.equal(state.entries[symbol].entryPrice, 0.96);
  assert.equal(orders.at(-1).side, 'sell');
  assert.equal(orders.at(-1).symbol, symbol);
});

test('an ambiguous sell remains pending across restarts until positions confirm the exit', async () => {
  const symbol = 'UNCERTAIN_NO.POLYMARKET';
  const markets = [market('uncertain')];
  const positions = [{ symbol, qty: '10', avgPrice: 0.91 }];
  const books = booksFor(markets, 0.19, 0.20);
  for (const respond of [
    () => { throw new Error('HTTP 504 gateway timeout'); },
    () => ({ order: { status: 'filled', client_order_id: 'unrelated' } }),
  ]) {
    const state = createState(NOW);
    const orders = [];
    const deps = mockDeps({ markets, books, positions, orders });
    deps.placeOrder = async (req) => {
      orders.push(req);
      return respond();
    };
    const result = await stepOnce(state, cfg, deps);
    assert.equal(result.sold.length, 0);
    const saved = structuredClone(state);
    assert.equal(saved.entries[symbol].pendingSellTag, orders[0].client_order_id);
    await stepOnce(saved, cfg, { ...deps, now: () => NOW + DAY_MS });
    assert.equal(orders.length, 1);
    await stepOnce(saved, cfg, mockDeps({ now: NOW + DAY_MS, orders }));
    assert.equal(saved.entries[symbol], undefined);
    assert.equal(saved.exited[symbol], utcDate(NOW));
  }
});

test('a definitive second-sub refusal closes only the remaining plan', async () => {
  const state = createState(NOW);
  const markets = [market('half')];
  const books = booksFor(markets, 0.865, 0.875);
  const symbol = 'HALF_YES.POLYMARKET';
  const orders = [];
  const deps = mockDeps({ markets, books, orders });
  deps.placeOrder = async (req) => {
    orders.push(req);
    return { order: { status: orders.length === 1 ? 'filled' : 'rejected' } };
  };
  await stepOnce(state, cfg, deps);
  const e = state.entries[symbol];
  assert.equal(e.targetNotional, 350);
  assert.equal(e.subsPlanned, 1);
  const positions = [{ symbol, qty: '400', avgPrice: 0.875 }];
  await stepOnce(state, cfg, mockDeps({ markets, books, orders, positions }));
  assert.equal(orders.length, 2);
});

test('daily loss skips market data, excludes other asset classes and preserves exact quantities', async (t) => {
  const state = createState(NOW);
  state.dayStart = { date: utcDate(NOW), equity: 10_000 };
  const positions = [
    { symbol: 'BTC-USD', qty: '1' },
    { symbol: 'ABC_YES.POLYMARKET', qty: '1', asset_class: 'crypto' },
    { symbol: 'DEF_NO.POLYMARKET', qty: 1.01, qtyText: '1.010000', asset_class: 'prediction' },
  ];
  const orders = [];
  const deps = mockDeps({ equity: 9749.99, positions, orders });
  const marketCall = t.mock.fn(() => { throw new Error('market data unavailable'); });
  deps.getInstruments = deps.getGamma = deps.getBooks = marketCall;
  await stepOnce(state, cfg, deps);
  assert.equal(marketCall.mock.callCount(), 0);
  assert.equal(orders.length, 1);
  assert.deepEqual(orders[0], {
    client_order_id: `mf1.abcd1234.${state.seq}`, symbol: 'DEF_NO.POLYMARKET', asset_class: 'prediction',
    side: 'sell', type: 'market', time_in_force: 'gtc', qty: '1.010000',
  });
});

test('an invalid tag, account, positions snapshot or saved state cannot silently start fresh', async (t) => {
  const state = createState(NOW);
  await assert.rejects(stepOnce(state, cfg, { ...mockDeps(), commit8: 'not-a-sha' }), /commit8/);
  await assert.rejects(stepOnce(state, cfg, mockDeps({ equity: Infinity })), /equity/);
  await assert.rejects(stepOnce(state, cfg, mockDeps({ positions: null })), /positions/);
  const positions = [{ symbol: 'BAD_NO.POLYMARKET', qty: 'Infinity' }];
  await assert.rejects(stepOnce(state, cfg, mockDeps({ positions })), /position/);
  const path = join(tempDir(t), 'bad.json');
  for (const change of [{ version: 2 }, { seq: 'NaN' }, { entries: [] }, { entriesByDate: null }]) {
    writeFileSync(path, JSON.stringify({ ...state, ...change }));
    assert.throws(() => loadState(path, NOW), /invalid/);
  }
});

function liveEnv(t) {
  const dir = tempDir(t);
  t.mock.method(console, 'log', () => {});
  t.mock.method(Date, 'now', () => NOW);
  return {
    ONCE: '1', RACE_COMMIT8: 'ABCD1234', CT_API_KEY: 'test-only', CT_API_URL: 'https://example.invalid/',
    BOT_STATE_PATH: join(dir, 'state.json'), BOT_LOCK_PATH: join(dir, 'bot.lock'),
    HEARTBEAT_PATH: join(dir, 'heartbeat.json'),
  };
}

test('live adapter paginates instruments, keeps credentials private and isolates dry runs', async (t) => {
  const env = liveEnv(t);
  const now = Date.now();
  saveState(env.BOT_STATE_PATH, createState(now));
  const original = readFileSync(env.BOT_STATE_PATH);
  const markets = ['allowed', 'closed', 'other'].map((slug) => ({
    ...market(slug), endDate: new Date(now + 20 * DAY_MS).toISOString(),
  }));
  const requests = [];
  const posts = [];
  const symbol = 'ALLOWED_YES.POLYMARKET';
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const { hostname, pathname, searchParams } = new URL(url);
    requests.push({ hostname, pathname, searchParams, init });
    switch (pathname) {
      case '/v1/account': return Response.json({ equity: '10000', cash: '10000' });
      case '/v1/positions': return Response.json({ items: [] });
      case '/v1/instruments':
        if (!searchParams.has('cursor')) {
          return Response.json({
            items: [
              { symbol: 'CLOSED_YES.POLYMARKET', tradable: true, resolution_status: 'resolved' },
              { symbol: 'OTHER_YES.POLYMARKET', tradable: true, asset_class: 'crypto' },
            ],
            has_more: true, next_cursor: 'page 2/+',
          });
        }
        return Response.json({ items: [{ symbol, tradable: true, asset_class: 'prediction', resolution_status: 'open' }] });
      case '/markets': return Response.json(markets);
      case '/books':
        return Response.json([{
          asset_id: 'allowed-yes-token',
          bids: [{ price: '1', size: '0' }, { price: '0.90', size: '50' }],
          asks: [
            { price: '0.75', size: '-1' }, { price: '0.92', size: '250' },
            { price: '0.91', size: '200' }, { price: '0.88', size: 'Infinity' },
          ],
        }]);
      case '/v1/orders': {
        const req = JSON.parse(init.body);
        const saved = loadState(env.BOT_STATE_PATH, now);
        posts.push({ req, pending: saved.entries[symbol]?.pendingBuyTag });
        return Response.json({ order: { ...req, status: 'filled' } });
      }
      default: throw new Error('unexpected request');
    }
  });
  const simulated = await runBot({ ...env, DRY_RUN: '1' });
  assert.deepEqual(simulated.bought, [symbol, symbol]);
  assert.equal(posts.length, 0);
  assert.deepEqual(readFileSync(env.BOT_STATE_PATH), original);
  assert.equal(existsSync(env.HEARTBEAT_PATH), false);
  assert.equal(existsSync(env.BOT_LOCK_PATH), false);

  const result = await runBot(env);
  assert.deepEqual(result.bought, [symbol, symbol]);
  assert.equal(posts.length, 2);
  assert.equal(existsSync(env.BOT_LOCK_PATH), false);
  assert.equal(JSON.parse(readFileSync(env.HEARTBEAT_PATH)).held, 1);
  assert.equal(loadState(env.BOT_STATE_PATH, now).entries[symbol].subsDone, 2);
  for (const { req, pending } of posts) {
    assert.match(req.client_order_id, /^mf1\.abcd1234\.\d+$/);
    assert.equal(pending, req.client_order_id);
    assert.equal(req.asset_class, 'prediction');
    assert.equal(req.type, 'market');
    assert.equal(req.notional, '350.00');
  }
  for (const { hostname, pathname, searchParams, init } of requests) {
    if (pathname.startsWith('/v1/')) {
      assert.equal(hostname, 'example.invalid');
      assert.equal(init.headers.authorization, 'Bearer test-only');
    } else {
      assert.equal(init.headers.authorization, undefined);
    }
    if (pathname === '/v1/instruments') {
      assert.equal(searchParams.get('asset_class'), 'prediction');
      assert.equal(searchParams.get('resolution_status'), 'open');
      if (searchParams.has('cursor')) assert.equal(searchParams.get('cursor'), 'page 2/+');
    }
    if (pathname === '/books') assert.deepEqual(JSON.parse(init.body), [{ token_id: 'allowed-yes-token' }]);
  }
});

test('one-shot errors propagate, preserve state and release only the owned lock', async (t) => {
  const env = liveEnv(t);
  const request = t.mock.method(globalThis, 'fetch', async (url) =>
    Response.json(url.endsWith('/account') ? { equity: '10000' } : { unexpected: [] }),
  );
  await assert.rejects(runBot({ ...env, RACE_COMMIT8: 'abcdef' }), /8 hex/);
  await assert.rejects(runBot({ ...env, DRY_RUN: 'yes' }), /DRY_RUN/);
  await assert.rejects(runBot({ ...env, HEARTBEAT_PATH: env.BOT_STATE_PATH }), /distinct/);
  await assert.rejects(runBot(env), /positions/);
  assert.equal(existsSync(env.BOT_LOCK_PATH), false);
  assert.equal(existsSync(env.BOT_STATE_PATH), false);
  assert.equal(request.mock.callCount(), 2);
  writeFileSync(env.BOT_LOCK_PATH, String(process.pid));
  await assert.rejects(runBot(env), /another bot instance/);
  assert.equal(readFileSync(env.BOT_LOCK_PATH, 'utf8'), String(process.pid));
  writeFileSync(env.BOT_LOCK_PATH, '');
  await assert.rejects(runBot(env), /invalid lock/);
  assert.equal(request.mock.callCount(), 2);
});

test('a second positions page is included in daily exits and a repeated cursor aborts trading', async (t) => {
  const env = liveEnv(t);
  const state = createState(Date.now());
  state.dayStart = { date: utcDate(Date.now()), equity: 10_000 };
  saveState(env.BOT_STATE_PATH, state);
  const posts = [];
  let repeat = true;
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const { pathname, searchParams } = new URL(url);
    if (pathname === '/v1/account') return Response.json({ equity: '9500' });
    if (pathname === '/v1/positions') {
      if (repeat || !searchParams.has('cursor')) return Response.json({ items: [], has_more: true, next_cursor: 'second' });
      return Response.json({ items: [{ symbol: 'SECOND_NO.POLYMARKET', qty: '5.60', asset_class: 'prediction' }] });
    }
    if (pathname !== '/v1/orders') throw new Error('unexpected request');
    posts.push(JSON.parse(init.body));
    return Response.json({ order: { status: 'accepted' } });
  });
  await assert.rejects(runBot(env), /cursor/);
  assert.equal(posts.length, 0);
  repeat = false;
  await runBot(env);
  assert.deepEqual(posts.map((o) => [o.side, o.symbol, o.qty]), [['sell', 'SECOND_NO.POLYMARKET', '5.60']]);
});

function bindEnv(t) {
  return {
    PREDICTED_OUT: join(tempDir(t), 'PREDICTED.json'),
    CT_API_KEY: 'test-only', MAKEFUN_ACCOUNT_ID: 'acct1',
    PREDICTED_AGENT_ID: 'agt_1', PREDICTED_AGENT_HANDLE: 'northstar',
    PREDICTED_API_URL: 'https://example.invalid/',
  };
}

function acceptedBind(req) {
  return {
    order: { ...req, agent_id: 'agt_1', id: 'o1', status: 'accepted', filled_qty: '0' },
    receipt: { agent_id: 'agt_1', client_order_id: req.client_order_id, order_id: 'o1', signature: 'sig' },
  };
}

test('bind places exactly one resting BTC limit order and preserves the venue response', async (t) => {
  const env = bindEnv(t);
  const order = {
    client_order_id: 'mf1:2gnsetu7gfivt2s7drhxoqfvysfipt2xascho6hv',
    symbol: 'BTC-USD', asset_class: 'crypto', side: 'buy', type: 'limit',
    qty: '0.0001', limit_price: '1', time_in_force: 'gtc',
  };
  const request = t.mock.fn(async (url, init) => {
    assert.equal(url, 'https://example.invalid/v1/orders');
    assert.equal(init.method, 'POST');
    assert.equal(init.headers.authorization, 'Bearer test-only');
    assert.deepEqual(JSON.parse(init.body), order);
    return Response.json(acceptedBind(order));
  });
  await bindAgent(env, request);
  const contents = readFileSync(env.PREDICTED_OUT, 'utf8');
  assert.deepEqual(JSON.parse(contents), { handle: 'northstar', ...acceptedBind(order) });
  await bindAgent(env, request);
  await assert.rejects(bindAgent({ ...env, PREDICTED_AGENT_HANDLE: 'other' }, request), /handle/);
  assert.equal(request.mock.callCount(), 1);
  assert.equal(readFileSync(env.PREDICTED_OUT, 'utf8'), contents);
});

test('bind refuses missing inputs, HTTP errors, mismatched and filled receipts', async (t) => {
  const env = bindEnv(t);
  await assert.rejects(bindAgent({ ...env, CT_API_KEY: ' ' }, assert.fail), /CT_API_KEY/);
  const missingDir = { ...env, PREDICTED_OUT: join(env.PREDICTED_OUT, 'missing', 'receipt.json') };
  await assert.rejects(bindAgent(missingDir, assert.fail), { code: 'ENOENT' });
  await assert.rejects(bindAgent(env, async () => new Response('', { status: 429 })), /HTTP 429/);
  for (const corrupt of [
    (data) => { data.order.client_order_id = 'wrong'; },
    (data) => { data.order.filled_qty = '0.0001'; },
    (data) => { data.receipt.agent_id = 'agt_2'; },
    (data) => { data.receipt.order_id = 'o2'; },
    (data) => { delete data.receipt.signature; },
  ]) {
    await assert.rejects(bindAgent(env, async (_, init) => {
      const data = acceptedBind(JSON.parse(init.body));
      corrupt(data);
      return Response.json(data);
    }), /bind/);
    assert.equal(existsSync(env.PREDICTED_OUT), false);
  }
});

test('main.ts copies the adjacent receipt byte-for-byte without credentials or a subprocess', async (t) => {
  const dir = tempDir(t);
  const payload = Buffer.from('{ "handle": "h", "order": {}, "receipt": {} }\r\n');
  writeFileSync(join(dir, 'PREDICTED.json'), payload);
  // The entrypoint is also ordinary ESM, including on Node 22 without TS support.
  const main = join(dir, 'main.mjs');
  copyFileSync(new URL('../main.ts', import.meta.url), main);
  const env = process.env;
  t.after(() => { process.env = env; });
  process.env = { OUTPUT_DIR: join(dir, 'out') };
  await import(pathToFileURL(main).href);
  assert.deepEqual(readFileSync(join(dir, 'out', 'PREDICTED.json')), payload);
  process.env.PREDICTED_SRC = join(dir, 'missing.json');
  await assert.rejects(import(`${pathToFileURL(main).href}?missing`), { code: 'ENOENT' });
});
