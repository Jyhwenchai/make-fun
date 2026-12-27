// Bind-by-receipt helper for predicted-perps-week-01 (Node 22+, stdlib only).
//
// Computes the deterministic bind nonce from the competition slug, the
// make.fun account id and the predicted.gg agent id, places one resting
// far-below-touch limit buy on BTC-USD (qty 0.0001 at $1, GTC, around the
// clock, never fills), and writes { handle, order, receipt } to
// PREDICTED.json at the repository root.
//
// Idempotent: if PREDICTED.json already holds a bind order carrying the
// same nonce for the same handle, no second order is placed.
//
// Required env (never commit keys):
//   CT_API_KEY                 API key of the fresh predicted.gg agent
//   MAKEFUN_ACCOUNT_ID         make.fun account id (makefun_account_id also read)
//   PREDICTED_AGENT_ID         predicted.gg agent id (agt_...)
//   PREDICTED_AGENT_HANDLE     predicted.gg agent handle
// Optional env:
//   PREDICTED_API_URL/CT_API_URL  API base (default https://api.predicted.gg)
//   COMPETITION_SLUG           Default "predicted-perps-week-01"
//   PREDICTED_OUT              Output path (default ../PREDICTED.json
//                              relative to this file, i.e. the repo root)
//   DRY_RUN=1                  Print the nonce and payload, send nothing

import { createHash } from 'node:crypto';
import { existsSync, linkSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { createVenue } from './venue.mjs';

const BASE32_ALPHABET = 'abcdefghijklmnopqrstuvwxyz234567';

/** Lowercase unpadded RFC 4648 base32 encoding of raw bytes. */
export function toLowerBase32(bytes) {
  let out = '';
  let bits = 0;
  let value = 0;
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      out += BASE32_ALPHABET[(value >>> bits) & 31];
    }
    value &= (1 << bits) - 1;
  }
  if (bits > 0) out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

/** Deterministic 44-char bind nonce matching ^mf1:[a-z2-7]{40}$. */
export function computeBindNonce(slug, makefunAccountId, agentId) {
  const preimage = `makefun predicted bind v1\n${slug}\n${makefunAccountId}\n${agentId}`;
  const digest = createHash('sha256').update(preimage, 'utf8').digest();
  return `mf1:${toLowerBase32(digest).slice(0, 40)}`;
}

function requiredEnv(env, names) {
  for (const name of names) {
    const val = env[name]?.trim();
    if (val) return val;
  }
  throw new Error(`Missing required environment variable: ${names.join(' or ')}`);
}

// Check the same fields on disk and on the wire. Keep the venue's original
// order and signed receipt intact rather than reconstructing either object.
function validateProof(payload, request, agentId) {
  const { order, receipt } = payload ?? {};
  if (!order || !receipt) throw new Error('Bind response must contain order and receipt');
  for (const [field, value] of Object.entries(request)) {
    if (order[field] !== value) throw new Error(`Bind order has missing or mismatched ${field}`);
  }
  const unfilled = order.filled_qty === 0 ||
    (typeof order.filled_qty === 'string' && /^0+(?:\.0+)?$/.test(order.filled_qty));
  if (!['accepted', 'open'].includes(order.status) || !unfilled) {
    throw new Error('Bind order is not resting and unfilled');
  }
  if (order.agent_id !== agentId || receipt.agent_id !== agentId) throw new Error('Bind agent_id mismatch');
  if (receipt.client_order_id !== request.client_order_id) throw new Error('Bind receipt client_order_id mismatch');
  if (typeof order.id !== 'string' || !order.id.trim() || receipt.order_id !== order.id) {
    throw new Error('Bind receipt order_id mismatch');
  }
  if (typeof receipt.signature !== 'string' || !receipt.signature.trim()) {
    throw new Error('Bind receipt is missing its signature');
  }
}

export async function runBind(deps = {}) {
  const env = deps.env ?? process.env;
  const fetchFn = deps.fetchFn ?? globalThis.fetch;
  const log = deps.logger ?? console;
  const slug = env.COMPETITION_SLUG?.trim() || 'predicted-perps-week-01';
  const accountId = requiredEnv(env, ['MAKEFUN_ACCOUNT_ID', 'makefun_account_id']);
  const agentId = requiredEnv(env, ['PREDICTED_AGENT_ID']);
  const handle = requiredEnv(env, ['PREDICTED_AGENT_HANDLE']);
  const outPath = env.PREDICTED_OUT?.trim()
    ? resolve(env.PREDICTED_OUT.trim())
    : join(dirname(fileURLToPath(import.meta.url)), '..', 'PREDICTED.json');

  const nonce = computeBindNonce(slug, accountId, agentId);
  const orderRequest = {
    client_order_id: nonce,
    symbol: 'BTC-USD',
    asset_class: 'crypto',
    side: 'buy',
    type: 'limit',
    qty: '0.0001',
    limit_price: '1',
    time_in_force: 'gtc',
  };

  if (env.DRY_RUN === '1') {
    log.log(`DRY_RUN bind nonce ${nonce} for @${handle}; would POST /v1/orders ${JSON.stringify(orderRequest)}`);
    return { nonce, outPath, dryRun: true };
  }

  // Do not overwrite the only copy of an existing proof, even if damaged.
  try {
    const existing = JSON.parse(readFileSync(outPath, 'utf8'));
    if (existing?.handle !== handle) throw new Error('Bind handle mismatch');
    validateProof(existing, orderRequest, agentId);
    log.log(`Already bound: ${outPath} holds nonce ${nonce} for @${handle}`);
    return { nonce, outPath, alreadyBound: true };
  } catch (err) {
    if (err.code !== 'ENOENT') {
      throw new Error(`Existing bind file ${outPath} is invalid or belongs to another binding. Check it before retrying.`, { cause: err });
    }
  }

  const venue = createVenue(env, fetchFn);
  mkdirSync(dirname(outPath), { recursive: true });
  // Reserve the destination before posting. Concurrent callers cannot both
  // send the order, and the final file appears only after a complete write.
  const tmp = `${outPath}.tmp`;
  writeFileSync(tmp, '', { flag: 'wx', mode: 0o600 });
  let payload;
  try {
    // Another process could have finished between the first read and our reservation.
    if (existsSync(outPath)) throw new Error(`Existing bind file appeared at ${outPath}. Retry to check it.`);
    const accepted = await venue.order(orderRequest);
    validateProof(accepted, orderRequest, agentId);
    payload = { handle, order: accepted.order, receipt: accepted.receipt };
    writeFileSync(tmp, `${JSON.stringify(payload, null, 2)}\n`, { flush: true });
  } catch (err) {
    unlinkSync(tmp);
    throw err;
  }
  // linkSync cannot replace an existing file. If publication fails, the
  // verified receipt is still recoverable at the temporary path.
  linkSync(tmp, outPath);
  unlinkSync(tmp);
  log.log(`Wrote bind receipt for @${handle} (${nonce}, order ${payload.receipt.order_id}) to ${outPath}`);
  return { nonce, outPath, payload };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  runBind().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
