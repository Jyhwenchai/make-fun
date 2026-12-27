import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmdirSync, unlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  Northstar, absDelta, acquireLock, closeReason, configFromEnv, floorQty, initialState, legSize,
  loadState, nySession, occSymbol, saveState, selectLegs, spreadOk, stooqClose,
} from './bot.mjs';

const START = Date.parse('2026-12-28T12:00:00Z');
const EXPIRY = Date.parse('2027-01-08T08:00:00Z');
const HOUR = 3_600_000;
const SPY = 'SPY270115C00540000';
const CSV = 'Symbol,Date,Time,Open,High,Low,Close,Volume\r\nSPY.US,2026-12-28,14:30,598,615,590,600,32000000\r\n';

function chain(coin = 'BTC') {
  const spot = coin === 'BTC' ? 100_000 : 2_000;
  return [[0.8, 'P', -0.055], [0.9, 'P', -0.15], [1.1, 'C', 0.15], [1.2, 'C', 0.055]].map(
    ([ratio, type, delta]) => {
      const strike = Math.round(spot * ratio);
      const mark = (Math.abs(delta) > 0.1 ? 500 : 200) / (coin === 'BTC' ? 1 : 10);
      return {
        instrument_name: `${coin}_USDC-8JAN27-${strike}-${type}`, strike,
        expiration_timestamp: EXPIRY, option_type: type === 'P' ? 'put' : 'call',
        greeks: { delta }, best_bid_price: 0.99 * mark, best_ask_price: 1.01 * mark, mark_price: mark,
      };
    },
  );
}

test('OCC strikes have exactly eight digits in thousandths, including leading zeros', () => {
  assert.equal(occSymbol('SPY', '2027-01-15', 'C', 540), SPY);
  assert.equal(occSymbol('AAPL', '2027-01-15', 'C', 200), 'AAPL270115C00200000');
  assert.equal(occSymbol('SPY', '2027-01-15', 'P', 501.125), 'SPY270115P00501125');
  assert.throws(() => occSymbol('SPY', '2027-01-15', 'X', 0));
  assert.equal(stooqClose(CSV), 600);
  assert.throws(() => stooqClose(CSV.replace(',600,', ',N/D,')));
});

test('spread gate uses mid, includes 15% and rejects crossed, missing and one-sided markets', () => {
  const ok = (best_bid_price, best_ask_price) => spreadOk({ best_bid_price, best_ask_price });
  assert.ok(ok('92.5', '107.5'));
  assert.ok(!ok(92.49, 107.51));
  assert.ok(!ok(101, 100));
  assert.ok(!ok(0, 1));
  assert.ok(!ok(100, null));
  assert.ok(!spreadOk({ mark_price: 100 }));
});

test('step sizes floor quantities, and full and half orders split exactly in two', () => {
  assert.equal(floorQty('BTC', 0.0199), '0.01');
  assert.equal(floorQty('ETH', 0.1999), '0.1');
  assert.equal(floorQty('BTC', 0.3 - 0.2), '0.10');
  assert.equal(floorQty(SPY, 1.9), '1');
  assert.equal(floorQty('ETH', 0.09), '0.0');
  for (const [coin, full, half] of [['BTC', '0.10', '0.05'], ['ETH', '1.0', '0.5']]) {
    assert.equal(floorQty(coin, legSize(coin) / 2), full);
    assert.equal(floorQty(coin, legSize(coin, true) / 2), half);
  }
});

test('leg selection uses delta, OTM ordering, spreads and a single preferred expiry', () => {
  const normal = chain();
  const outside = normal.map(c => ({
    ...c, expiration_timestamp: Date.parse('2027-01-29T08:00Z'), instrument_name: c.instrument_name.replace('8JAN', '29JAN'),
  }));
  const early = normal.map(c => ({
    ...c, expiration_timestamp: Date.parse('2027-01-01T08:00Z'), instrument_name: c.instrument_name.replace('8JAN', '1JAN'),
  }));
  const alternative = { ...normal[1], greeks: { delta: -0.17 }, instrument_name: 'BTC_USDC-8JAN27-91000-P' };
  const legs = selectLegs([...early, alternative, ...outside, ...normal], 100000, START);
  assert.deepEqual(legs.map(l => [l.side, l.strike]), [
    ['buy', 80000], ['sell', 90000], ['buy', 120000], ['sell', 110000],
  ]);
  assert.ok(legs.every(l => l.expiry === EXPIRY));
  assert.equal(selectLegs([...normal.slice(1), outside[0]], 100000, START), null);
  assert.equal(selectLegs([{ ...normal[0], best_ask_price: 300 }, ...normal.slice(1)], 100000, START), null);
  assert.equal(selectLegs([{ ...normal[0], instrument_name: 'BTC_USDC-8JAN27-95000-P' }, ...normal.slice(1)], 100000, START), null);
  assert.equal(selectLegs([normal[0], { ...normal[1], greeks: { delta: -0.35 } }, ...normal.slice(2)], 100000, START), null);
});

test('no greeks: estimate both sides by strike, time and mark IV with Black-Scholes', () => {
  const years = 14 / 365;
  // Choose strikes for |d1|=1.04 and 1.60 at 50% IV.
  const quotes = chain().map((c, i) => {
    const d1 = [1.60, 1.04, -1.04, -1.60][i];
    const strike = Math.round(100000 * Math.exp(0.125 * years - d1 * 0.5 * Math.sqrt(years)));
    return {
      ...c, greeks: undefined, mark_iv: 50, strike, instrument_name: c.instrument_name.replace(String(c.strike), strike),
    };
  });
  const legs = selectLegs(quotes, 100000, EXPIRY - 14 * 24 * HOUR);
  assert.equal(legs.length, 4);
  for (const l of legs) assert.ok(Math.abs(l.delta - (l.side === 'sell' ? 0.15 : 0.055)) < 0.002);
  assert.ok(Number.isNaN(absDelta({}, 1, 2, 'P', years)));
  assert.equal(absDelta({ greeks: { delta: -0.16 }, mark_iv: 50 }, 1, 2, 'P', years), 0.16);
});

test('risk boundaries use strict losses, inclusive profit and strike touches', () => {
  const base = { dayPnl: -250, netPremium: 100 };
  assert.equal(closeReason({ ...base, unrealized: -120 }), null);
  assert.equal(closeReason({ ...base, unrealized: -120.01 }), 'stop-loss');
  assert.equal(closeReason({ ...base, unrealized: 39.99 }), null);
  assert.equal(closeReason({ ...base, unrealized: 40 }), 'take-profit');
  assert.equal(closeReason({ ...base, unrealized: 50, dayPnl: -250.01 }), 'daily-loss');
  assert.equal(closeReason({ ...base, force: true }), 'final-session');
  const shorts = [{ coin: 'BTC', kind: 'P', strike: 100 }, { coin: 'ETH', kind: 'C', strike: 100 }];
  assert.equal(closeReason({ shorts, spots: { BTC: 92.01, ETH: 107.99 } }), null);
  assert.equal(closeReason({ shorts, spots: { BTC: 92 } }), 'strike-touch');
  assert.equal(closeReason({ shorts, spots: { ETH: 108 } }), 'strike-touch');
});

test('NY calendar midnight, regular hours, five split days, holiday and weekend', () => {
  const ny = time => nySession(Date.parse(time + 'Z'));
  assert.equal(ny('2026-12-28T04:59').day, '2026-12-27');
  assert.deepEqual(ny('2026-12-28T05:00'), { day: '2026-12-28', minute: 0, sessionDay: true, regular: false });
  assert.ok(!ny('2026-12-28T14:29').regular);
  for (const day of ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-04']) {
    assert.ok(ny(day + 'T14:30').regular);
    assert.ok(ny(day + 'T20:59').regular);
    assert.ok(!ny(day + 'T21:00').regular);
  }
  for (const day of ['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-05']) {
    assert.ok(!ny(day + 'T15:00').sessionDay);
  }
});

test('configuration, state durability, lock exclusion and dry-run isolation', t => {
  const dir = mkdtempSync(resolve('.northstar-test-'));
  const file = resolve(dir, 'state.json');
  const env = { CT_API_KEY: 'mock', COMMIT8: 'A12cDE34', BOT_STATE_PATH: file, CT_API_URL: 'https://mock.invalid/' };
  const config = configFromEnv(env);
  const dry = configFromEnv({ ...env, DRY_RUN: '1', POLL_INTERVAL_SEC: '1' });
  t.after(() => {
    for (const path of [file, dry.file, file + '.lock']) if (existsSync(path)) unlinkSync(path);
    rmdirSync(dir);
  });
  assert.equal(config.poll, 120);
  assert.equal(config.deadline, Date.parse('2027-01-04T21:30Z'));
  assert.equal(dry.poll, 30);
  assert.equal(config.api, 'https://mock.invalid');
  assert.notEqual(dry.file, file);
  assert.throws(() => configFromEnv({}), /CT_API_KEY/);
  const release = acquireLock(file);
  assert.throws(() => acquireLock(file), /Already running/);
  release();
  const state = loadState(config, START);
  state.seq += 80;
  state.usLegDone = true;
  saveState(file, state);
  saveState(dry.file, initialState(START, true));
  assert.equal(loadState(config, START + HOUR).seq, START / 1000 + 80);
  assert.equal(loadState(config, START + HOUR).usLegDone, true);
  assert.equal(loadState(dry, START).usLegDone, false);
  assert.ok(!readFileSync(file, 'utf8').includes(env.CT_API_KEY));
});
