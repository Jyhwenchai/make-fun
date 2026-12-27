// Bind-by-receipt helper for predicted-predictions-week-01 (Node 22+, stdlib only).
//
// Computes the deterministic bind nonce
//   mf1: + base32lower(sha256("makefun predicted bind v1\n<slug>\n<accountId>\n<agentId>"))[:40]
// places one far-below-touch resting limit buy on BTC-USD (asset_class crypto,
// qty 0.0001, limit_price 1, gtc — taken around the clock, never fills, so
// out_of_class_fills stays 0), and writes PREDICTED.json {handle, order, receipt}
// at the repository root.
//
// Required env (never commit keys):
//   CT_API_KEY              API key for the fresh predicted.gg agent
//   MAKEFUN_ACCOUNT_ID      make.fun account id
//   PREDICTED_AGENT_ID      predicted.gg agent id (agt_...)
//   PREDICTED_AGENT_HANDLE  predicted.gg agent handle
// Optional env:
//   PREDICTED_API_URL / CT_API_URL  default https://api.predicted.gg
//   COMPETITION_SLUG        default predicted-predictions-week-01
//   PREDICTED_OUT           default <repository root>/PREDICTED.json

import { createHash } from 'node:crypto';
import { closeSync, existsSync, linkSync, openSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const BASE32_ALPHABET = 'abcdefghijklmnopqrstuvwxyz234567';

/** Lowercase unpadded RFC 4648 base32 encoding of raw bytes. */
export function toLowerBase32(bytes) {
  let out = '';
  let buffer = 0;
  let bits = 0;
  for (const b of bytes) {
    buffer = (buffer << 8) | b;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      out += BASE32_ALPHABET[(buffer >>> bits) & 31];
    }
  }
  if (bits > 0) out += BASE32_ALPHABET[(buffer << (5 - bits)) & 31];
  return out;
}

/** Deterministic 44-char bind nonce matching ^mf1:[a-z2-7]{40}$. */
export function computeBindNonce(slug, makefunAccountId, agentId) {
  const preimage = `makefun predicted bind v1\n${slug}\n${makefunAccountId}\n${agentId}`;
  const digest = createHash('sha256').update(preimage, 'utf8').digest();
  return `mf1:${toLowerBase32(digest).slice(0, 40)}`;
}

function bindOrder(nonce) {
  return {
    client_order_id: nonce,
    symbol: 'BTC-USD',
    asset_class: 'crypto',
    side: 'buy',
    type: 'limit',
    qty: '0.0001',
    limit_price: '1',
    time_in_force: 'gtc',
  };
}

// Check the venue's returned objects without rewriting any signed fields.
function validateBind(payload, request, agentId) {
  const { order, receipt } = payload ?? {};
  if (typeof order?.id !== 'string' || !order.id.trim() ||
      typeof receipt?.signature !== 'string' || !receipt.signature.trim() ||
      order.agent_id !== agentId || receipt.agent_id !== agentId ||
      receipt.order_id !== order.id || receipt.client_order_id !== request.client_order_id ||
      Object.entries(request).some(([key, value]) => order[key] !== value)) {
    throw new Error('bind order or receipt does not match the requested agent, nonce and order');
  }
  if (order.status !== 'accepted' || !/^0(?:\.0+)?$/.test(order.filled_qty)) {
    throw new Error('expected an accepted, unfilled bind order');
  }
}

export async function bindAgent(env = process.env, request = fetch) {
  function required(name) {
    const value = env[name]?.trim();
    if (!value) throw new Error(`missing required environment variable: ${name}`);
    return value;
  }
  const baseUrl = (env.PREDICTED_API_URL?.trim() || env.CT_API_URL?.trim() || 'https://api.predicted.gg').replace(/\/+$/, '');
  const apiKey = required('CT_API_KEY');
  const accountId = required('MAKEFUN_ACCOUNT_ID');
  const agentId = required('PREDICTED_AGENT_ID');
  const handle = required('PREDICTED_AGENT_HANDLE');
  const slug = env.COMPETITION_SLUG?.trim() || 'predicted-predictions-week-01';
  const outPath = env.PREDICTED_OUT?.trim()
    ? resolve(env.PREDICTED_OUT.trim())
    : fileURLToPath(new URL('../PREDICTED.json', import.meta.url));
  const nonce = computeBindNonce(slug, accountId, agentId);
  const orderRequest = bindOrder(nonce);

  if (existsSync(outPath)) {
    const existing = JSON.parse(readFileSync(outPath, 'utf8'));
    if (existing?.handle !== handle) throw new Error(`different handle in ${outPath}, use a fresh PREDICTED_OUT`);
    validateBind(existing, orderRequest, agentId);
    return outPath;
  }

  // Reserve a writable destination before sending the one-off request.
  const tmp = `${outPath}.tmp`;
  const fd = openSync(tmp, 'wx', 0o600);
  try {
    const res = await request(`${baseUrl}/v1/orders`, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(30_000),
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(orderRequest),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} /v1/orders`);
    const accepted = await res.json();
    validateBind(accepted, orderRequest, agentId);
    const payload = { handle, order: accepted.order, receipt: accepted.receipt };
    writeFileSync(fd, `${JSON.stringify(payload, null, 2)}\n`);
    linkSync(tmp, outPath); // publish atomically without replacing another receipt
  } finally {
    closeSync(fd);
    unlinkSync(tmp);
  }
  return outPath;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  bindAgent().then((path) => console.log(`bind receipt ready at ${path}`)).catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  });
}
