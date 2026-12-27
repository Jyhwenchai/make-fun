import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { closeSync, existsSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';

import { computeBindNonce, runBind, toLowerBase32 } from './bind.mjs';

const testRoot = mkdtempSync(join(tmpdir(), 'perps-bind-'));
const caseDir = () => mkdtempSync(join(testRoot, 'case-'));
after(() => rmSync(testRoot, { recursive: true, force: true }));

const silent = { log() {}, warn() {}, error() {} };

test('base32 matches RFC 4648 vectors, lowercase unpadded', () => {
  assert.equal(toLowerBase32(Buffer.from('f')), 'my');
  assert.equal(toLowerBase32(Buffer.from('fo')), 'mzxq');
  assert.equal(toLowerBase32(Buffer.from('foo')), 'mzxw6');
  assert.equal(toLowerBase32(Buffer.from('foob')), 'mzxw6yq');
  assert.equal(toLowerBase32(Buffer.from('fooba')), 'mzxw6ytb');
  assert.equal(toLowerBase32(Buffer.from('foobar')), 'mzxw6ytboi');
});

test('bind nonce format, determinism, input sensitivity', () => {
  const nonce = computeBindNonce('predicted-perps-week-01', 'acct-1', 'agt_123');
  assert.equal(nonce, 'mf1:2qbmcu6cm2wk4wg45lgpz5ob65l2x2kv2eiucd6r');
  assert.match(nonce, /^mf1:[a-z2-7]{40}$/);
  assert.equal(nonce.length, 44);
  assert.equal(nonce, computeBindNonce('predicted-perps-week-01', 'acct-1', 'agt_123'));
  assert.notEqual(nonce, computeBindNonce('predicted-perps-week-01', 'acct-2', 'agt_123'));
  assert.notEqual(nonce, computeBindNonce('predicted-perps-week-01', 'acct-1', 'agt_124'));
  assert.notEqual(nonce, computeBindNonce('other-slug', 'acct-1', 'agt_123'));
});

function bindEnv(outPath, extra = {}) {
  return {
    CT_API_KEY: 'test-key',
    MAKEFUN_ACCOUNT_ID: 'acct-1',
    PREDICTED_AGENT_ID: 'agt_123',
    PREDICTED_AGENT_HANDLE: 'northstar-perps',
    PREDICTED_OUT: outPath,
    ...extra,
  };
}

function bindResponse(request) {
  return {
    order: { id: 'ord-bind', ...request, agent_id: 'agt_123', status: 'accepted', filled_qty: '0' },
    receipt: {
      agent_id: 'agt_123',
      client_order_id: request.client_order_id,
      order_id: 'ord-bind',
      signature: 'sig',
    },
  };
}

test('runBind places resting BTC-USD order and writes PREDICTED.json, idempotently', async () => {
  const outPath = join(caseDir(), 'PREDICTED.json');
  const calls = [];
  const fetchFn = async (url, init) => {
    calls.push({ url, init });
    const order = JSON.parse(init.body);
    return {
      ok: true,
      status: 200,
      text: async () => JSON.stringify(bindResponse(order)),
    };
  };

  const first = await runBind({ env: bindEnv(outPath), fetchFn, logger: silent });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.predicted.gg/v1/orders');
  assert.equal(calls[0].init.headers.authorization, 'Bearer test-key');
  const sent = JSON.parse(calls[0].init.body);
  assert.equal(sent.symbol, 'BTC-USD');
  assert.equal(sent.asset_class, 'crypto');
  assert.equal(sent.side, 'buy');
  assert.equal(sent.type, 'limit');
  assert.equal(sent.qty, '0.0001');
  assert.equal(sent.limit_price, '1');
  assert.equal(sent.time_in_force, 'gtc');
  assert.equal(sent.client_order_id, first.nonce);
  assert.match(sent.client_order_id, /^mf1:[a-z2-7]{40}$/);

  const written = JSON.parse(readFileSync(outPath, 'utf8'));
  assert.equal(written.handle, 'northstar-perps');
  assert.equal(written.order.client_order_id, first.nonce);
  assert.equal(written.receipt.signature, 'sig');

  const second = await runBind({ env: bindEnv(outPath, { CT_API_KEY: '' }), fetchFn, logger: silent });
  assert.equal(second.alreadyBound, true);
  assert.equal(calls.length, 1); // no second order
});

test('bind rejects incomplete, filled, or mismatched proofs without writing the output', async () => {
  const outPath = join(caseDir(), 'PREDICTED.json');
  for (const [part, patch] of [
    ['order', { client_order_id: undefined }], ['order', { client_order_id: 'different' }],
    ['order', { agent_id: 'agt_wrong' }], ['order', { status: 'rejected' }],
    ['order', { filled_qty: '0.0001' }], ['order', { limit_price: '10' }],
    ['order', { symbol: 'ETH-USD' }], ['order', { time_in_force: 'day' }],
    ['receipt', { client_order_id: 'different' }], ['receipt', { order_id: 'wrong' }],
    ['receipt', { agent_id: 'agt_wrong' }], ['receipt', { signature: '' }],
  ]) {
    const fetchFn = async (url, init) => {
      const payload = bindResponse(JSON.parse(init.body));
      Object.assign(payload[part], patch);
      return { ok: true, text: async () => JSON.stringify(payload) };
    };
    await assert.rejects(runBind({ env: bindEnv(outPath), fetchFn, logger: silent }), /bind/i);
    assert.equal(existsSync(outPath), false);
  }
});

test('invalid or conflicting local receipts are preserved without issuing another order', async () => {
  const outPath = join(caseDir(), 'PREDICTED.json');
  const env = bindEnv(outPath);
  const nonce = computeBindNonce('predicted-perps-week-01', env.MAKEFUN_ACCOUNT_ID, env.PREDICTED_AGENT_ID);
  const invalid = { handle: env.PREDICTED_AGENT_HANDLE, order: { client_order_id: nonce }, receipt: {} };
  let calls = 0;
  const fetchFn = async () => { calls += 1; };
  for (const content of ['{bad', JSON.stringify(invalid), JSON.stringify({ ...invalid, handle: 'someone-else' })]) {
    writeFileSync(outPath, content);
    await assert.rejects(runBind({ env, fetchFn, logger: silent }), /existing/i);
    assert.equal(readFileSync(outPath, 'utf8'), content);
    assert.equal(calls, 0);
  }
});

test('concurrent binding publishes one complete receipt and sends only one order', async () => {
  const outPath = join(caseDir(), 'nested', 'PREDICTED.json');
  const env = bindEnv(outPath, { CT_API_URL: 'https://venue.test/' });
  const calls = [];
  const fetchFn = async (url, init) => {
    calls.push(url);
    return { ok: true, text: async () => JSON.stringify(bindResponse(JSON.parse(init.body))) };
  };
  const results = await Promise.allSettled([1, 2].map(() => runBind({ env, fetchFn, logger: silent })));
  assert.deepEqual(calls, ['https://venue.test/v1/orders']);
  assert.ok(results.some((result) => result.status === 'fulfilled'));
  assert.equal(JSON.parse(readFileSync(outPath)).receipt.order_id, 'ord-bind');
});

test('venue errors never include an echoed API key', async () => {
  const outPath = join(caseDir(), 'PREDICTED.json');
  const env = bindEnv(outPath);
  for (const ok of [false, true]) {
    const fetchFn = async () => ({ ok, status: ok ? 200 : 401, text: async () => env.CT_API_KEY });
    await assert.rejects(runBind({ env, fetchFn, logger: silent }), (err) => {
      assert.doesNotMatch(err.message, /test-key/);
      assert.match(err.message, ok ? /JSON/ : /401/);
      return true;
    });
    assert.equal(existsSync(outPath), false);
  }
});

test('runBind DRY_RUN sends nothing; missing env throws', async () => {
  const outPath = join(caseDir(), 'PREDICTED.json');
  let called = false;
  const result = await runBind({
    env: bindEnv(outPath, { DRY_RUN: '1' }),
    fetchFn: async () => {
      called = true;
      throw new Error('must not be called');
    },
    logger: silent,
  });
  assert.equal(called, false);
  assert.match(result.nonce, /^mf1:[a-z2-7]{40}$/);

  await assert.rejects(
    runBind({ env: { PREDICTED_OUT: outPath }, fetchFn: async () => {}, logger: silent }),
    /MAKEFUN_ACCOUNT_ID/,
  );
});

async function runMain(botDir, outDir) {
  const main = fileURLToPath(new URL('../main.ts', import.meta.url));
  const stderr = join(botDir, 'stderr');
  const fd = openSync(stderr, 'w');
  try {
    const child = spawn(process.execPath, [main], {
      env: { MAKEFUN_BOT_DIR: botDir, MAKEFUN_OUTPUT_DIR: outDir },
      stdio: ['ignore', 'ignore', fd],
    });
    const [code] = await once(child, 'close');
    return { code, stderr: readFileSync(stderr, 'utf8') };
  } finally {
    closeSync(fd);
  }
}

test('main.ts copies PREDICTED.json to the output dir byte for byte', async () => {
  const botDir = caseDir();
  const outDir = join(caseDir(), 'nested');
  const payload = '{"handle":"northstar-perps","order":{},"receipt":{}}\n';
  writeFileSync(join(botDir, 'PREDICTED.json'), payload);
  const { code, stderr } = await runMain(botDir, outDir);
  assert.equal(code, 0, stderr);
  assert.equal(readFileSync(join(outDir, 'PREDICTED.json'), 'utf8'), payload);
});

test('main.ts reports missing input and unusable output paths as copy failures', async () => {
  const botDir = caseDir();
  const file = join(botDir, 'file');
  writeFileSync(file, 'not a directory');
  for (const outDir of [join(botDir, 'out'), file]) {
    const { code, stderr } = await runMain(botDir, outDir);
    assert.equal(code, 1);
    assert.match(stderr, /PREDICTED\.json could not be copied/);
  }
});
