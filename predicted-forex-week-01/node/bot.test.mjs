import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import {
  SYMBOLS, computeSignal, dailyRisk, entrySize, inEntryWindow, isMarketOpen,
  nyTime, runBot, shouldTopUp, unitValueUsd,
} from './bot.mjs';

const [eur, gbp, aud, cad, chf] = SYMBOLS;
const candle = close => ({ close, high: close, low: close });
const hours = Array.from({ length: 20 }, () => candle(1));
const trend = (step = 0.0002) => Array.from({ length: 17 }, (_, i) => candle(1 + step * i));

test('a long requires all three directions, a reversal is bearish, mixed signals are neutral', () => {
  assert.equal(computeSignal(1.002, hours, trend()), 1);
  assert.equal(computeSignal(0.998, hours, trend(-0.0002)), -1);
  assert.equal(computeSignal(0.999, hours, trend()), 0);
  assert.equal(computeSignal(1, hours, trend()), 0);
  assert.equal(computeSignal(1.002, hours, [...trend().slice(0, -1), candle(1.001)]), 0);
  assert.equal(computeSignal(1.002, hours, [candle(1.01), ...trend().slice(1)]), 0);
  assert.equal(computeSignal(1.002, hours.slice(1), trend()), null);
  assert.equal(computeSignal(1.002, hours, trend().slice(1)), null);
  assert.equal(computeSignal(NaN, hours, trend()), null);
});

test('hourly EMA20 weights a new close by 2/21 and preserves exact ties', () => {
  const series = [...hours, candle(1.021)];
  assert.equal(computeSignal(1.0019, series, trend()), 0);
  assert.equal(computeSignal(1.0021, series, trend()), 1);
  assert.equal(computeSignal(1.1, hours.map(() => candle(1.1)), trend(-0.0002)), 0);
});

test('range strictly exceeds 0.12% of the mid using only the last 16 highs and lows', () => {
  const below = hours.map(() => candle(0.99));
  const quiet = trend(0.00001);
  quiet[0].high = 2; // outside the window
  quiet[1].low = 1;
  assert.equal(computeSignal(1, below, quiet), 0);
  quiet[1].high = 1.0012;
  assert.equal(computeSignal(1, below, quiet), 0);
  quiet[1].high = 1.00121;
  assert.equal(computeSignal(1, below, quiet), 1);
  assert.equal(computeSignal(1.02, below, quiet), 0);
});

test('split label changes at 17:00 NY, crossing midnight and the year correctly', () => {
  assert.equal(nyTime('2026-12-28T21:59:59Z').splitDay, '2026-12-28');
  assert.equal(nyTime('2026-12-28T22:00:00Z').splitDay, '2026-12-29');
  assert.equal(nyTime('2026-12-31T22:00:00Z').splitDay, '2027-01-01');
  assert.equal(nyTime('2027-01-04T04:59:59Z').splitDay, '2027-01-04');
  assert.equal(nyTime('2027-01-04T05:00:00Z').minutes, 0);
  assert.equal(nyTime('2026-06-02T21:00:00Z').splitDay, '2026-06-03');
});

test('winter entry window includes the 03:00 and 15:30 NY minutes', () => {
  for (const [utc, expected] of [['07:59', false], ['08:00', true], ['20:30', true], ['20:31', false]]) {
    assert.equal(inEntryWindow(nyTime(`2026-12-28T${utc}:00Z`)), expected, utc);
  }
  assert.equal(inEntryWindow(nyTime('2027-01-01T14:00:00Z')), false);
});

test('weekend, New Year closure and daily pause overlap at reopening', () => {
  for (const [utc, expected] of [
    ['2026-12-25T22:30', false], ['2026-12-26T14:00', false], ['2026-12-27T21:54', false],
    ['2026-12-27T22:00', false], ['2026-12-27T22:15', true],
    ['2026-12-28T21:54', true], ['2026-12-28T21:55', false], ['2026-12-28T22:14', false],
    ['2026-12-28T22:15', true], ['2026-12-31T22:15', false], ['2027-01-01T12:00', false],
    ['2027-01-03T21:50', false], ['2027-01-03T22:14', false], ['2027-01-03T22:15', true],
  ]) assert.equal(isMarketOpen(nyTime(utc + ':00Z')), expected, utc);
});

const day = '2026-12-28';
const opening = dailyRisk(null, day, 10_000);
const risk = (equity, prior = opening) => dailyRisk(prior, day, equity);

test('trailing protection arms at +150, floors at +90 and follows the peak by $60', () => {
  assert.equal(risk(10_080, risk(10_149.99)).lockReason, null);
  const armed = risk(10_150);
  assert.equal(armed.lockReason, null);
  assert.equal(risk(10_090.01, armed).lockReason, null);
  assert.equal(risk(10_090, armed).lockReason, 'trailing-stop');
  const peak = risk(10_250, armed);
  assert.equal(risk(10_190.01, peak).lockReason, null);
  assert.equal(risk(10_190, peak).lockReason, 'trailing-stop');
});

test('profit and loss limits are inclusive, persist through recovery and reset next split', () => {
  assert.equal(risk(10_299.99).lockReason, null);
  assert.equal(risk(10_300).lockReason, 'take-profit');
  assert.equal(risk(9_820.01).lockReason, null);
  const loss = risk(9_820);
  assert.equal(loss.lockReason, 'daily-stop');
  assert.equal(risk(10_050, loss).lockReason, 'daily-stop');
  assert.deepEqual(dailyRisk(loss, '2026-12-29', 9_810), {
    splitDay: '2026-12-29', startEquity: 9_810, dayPnl: 0, peakPnl: 0, lockReason: null,
  });
});

test('USD sizing limits each pair, total, pair count and any pending half', () => {
  const size = overrides => entrySize({ equity: 10_000, gross: 0, count: 0, ...overrides });
  assert.equal(size({}), 2_000);
  assert.equal(size({ gross: 4_000, count: 2 }), 1_500);
  assert.equal(size({ gross: 5_500, count: 2 }), 0);
  assert.equal(size({ gross: 2_000, count: 3 }), 0);
  assert.equal(size({ gross: 200, count: 1, held: 200 }), 0);
  assert.equal(size({ gross: 4_000, count: 3, held: 1_100, pending: 1_000 }), 900);
  assert.equal(size({ gross: 5_450.123, count: 3, held: 900, pending: 1_000 }), 49.87);
  assert.equal(size({ gross: 2_000, count: 1, held: 500, pending: 750 }), 750);
  assert.equal(unitValueUsd(eur, 1.14), 1.14);
  assert.equal(unitValueUsd(cad, 1.34), 1);
  assert.equal(unitValueUsd(chf, 0.8), 1);
});

test('top-up requires a flat, unlocked January 4 before 16:40 NY and fewer than 12 fills', () => {
  const eligible = changes => shouldTopUp({
    time: nyTime('2027-01-04T21:39:59Z'), fills: 11, flat: true, locked: false, ...changes,
  });
  assert.equal(eligible({}), true);
  assert.equal(eligible({ time: nyTime('2027-01-04T21:40:00Z') }), false);
  assert.equal(eligible({ time: nyTime('2027-01-04T03:00:00Z') }), false); // still Sunday in NY
  assert.equal(eligible({ fills: 12 }), false);
  assert.equal(eligible({ flat: false }), false);
  assert.equal(eligible({ locked: true }), false);
});
