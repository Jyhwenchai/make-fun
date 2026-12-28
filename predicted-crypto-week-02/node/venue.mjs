export const SYMBOLS = Object.freeze({
  BTC: 'BTC-PERP.HYPERLIQUID',
  ETH: 'ETH-PERP.HYPERLIQUID',
});
const HL_INFO_URL = 'https://api.hyperliquid.xyz/info';
const MANAGED_SYMBOLS = new Set(Object.values(SYMBOLS));
export const isManagedSymbol = (symbol) => MANAGED_SYMBOLS.has(symbol);
const DECIMAL_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;

// Only the live clients use this authenticated predicted.gg connection.
export function createVenue(env, fetchFn) {
  const baseUrl = (env.PREDICTED_API_URL?.trim() || env.CT_API_URL?.trim() || 'https://api.predicted.gg').replace(/\/+$/, '');
  const apiKey = env.CT_API_KEY?.trim();
  if (!apiKey) throw new Error('Missing required environment variable: CT_API_KEY');

  async function request(path, order) {
    let response;
    let body;
    try {
      response = await fetchFn(baseUrl + path, {
        method: order ? 'POST' : 'GET',
        redirect: 'error',
        signal: AbortSignal.timeout(10_000),
        headers: {
          accept: 'application/json',
          'content-type': 'application/json',
          authorization: `Bearer ${apiKey}`,
        },
        body: order ? JSON.stringify(order) : undefined,
      });
      body = await response.text();
    } catch (err) {
      const failure = err?.name === 'TimeoutError' ? 'timed out' : 'failed';
      throw new Error(`Request to ${path} ${failure}`);
    }
    // Error pages, JSON parse errors and transport exceptions can echo
    // credentials. Only surface the endpoint and status to the CLI.
    if (!response.ok) {
      const err = new Error(`HTTP ${response.status} ${path}`);
      // Timeouts, conflicts and server failures can follow an execution.
      err.rejected = [400, 401, 403, 404, 405, 413, 415, 422, 429].includes(response.status);
      if (order && err.rejected) {
        // Even a 4xx cannot release an intent if an attached order conflicts
        // with the request or reports some execution. Never log the body.
        let problem;
        try { problem = JSON.parse(body); } catch { /* No structured order. */ }
        if (problem?.order) err.rejected = orderOutcome(problem, order) === 'rejected';
      }
      throw err;
    }
    try {
      return JSON.parse(body);
    } catch {
      throw new Error(`Invalid JSON from ${path}`);
    }
  }

  return {
    baseUrl,
    account: () => request('/v1/account'),
    positions: () => request('/v1/positions'),
    order: (order) => request('/v1/orders', order),
    async lookupOrder(clientOrderId) {
      // A server may ignore a filter or return a page of unrelated orders.
      // Absence from the response is never evidence of cancellation.
      const result = await request(`/v1/orders?client_order_id=${encodeURIComponent(clientOrderId)}`);
      if (result?.order) {
        if ([result.order, result.receipt].some((r) => r?.client_order_id === clientOrderId)) return result;
        return null;
      }
      const rows = Array.isArray(result) ? result : result?.items ?? result?.orders ?? [result];
      if (!Array.isArray(rows)) return null;
      const matches = rows.filter((r) => r?.client_order_id === clientOrderId);
      return matches.length === 1 ? { order: matches[0] } : null;
    },
  };
}

// JSON numbers and decimal strings only. Number(null), Number(true) and
// Number('') are all finite but are not valid venue data.
export function decimal(value) {
  if (typeof value === 'string' && DECIMAL_RE.test(value.trim())) value = Number(value);
  return Number.isFinite(value) ? value : NaN;
}

function cryptoPerp({ asset_class = 'crypto', instrument_type = 'perp' }) {
  return asset_class === 'crypto' && instrument_type === 'perp';
}

/** Exact held quantity as a plain decimal string (never scientific notation). */
export function normalizeQtyText(qtyRaw) {
  if (!(Math.abs(decimal(qtyRaw)) > 0)) return '0';
  const text = String(qtyRaw).trim().replace(/^[+-]/, '');
  // Move the decimal point in the original digits. Rounding a close with
  // toFixed() can turn a small residual position into a trade the other way.
  const [mantissa, exponent = '0'] = text.toLowerCase().split('e');
  const [integer, fraction = ''] = mantissa.split('.');
  const digits = integer + fraction;
  const point = integer.length + Number(exponent);
  if (point <= 0) return '0.' + '0'.repeat(-point) + digits;
  if (point >= digits.length) return digits.padEnd(point, '0');
  return digits.slice(0, point) + '.' + digits.slice(point);
}

/** Accept signed quantities or explicit sides. Retain other assets to block new exposure. */
export function parsePositions(posList) {
  const items = Array.isArray(posList) ? posList : (posList?.items ?? posList?.positions);
  if (!Array.isArray(items) || posList.has_more || posList.next_cursor) {
    throw new Error('Invalid or incomplete positions response');
  }
  const out = new Map();
  for (const p of items) {
    const symbol = p?.symbol;
    const qtyRaw = p?.qty ?? p?.quantity ?? p?.size;
    let qty = decimal(qtyRaw);
    if (typeof symbol !== 'string' || !symbol.trim() || !Number.isFinite(qty) || out.has(symbol)) {
      throw new Error('Invalid or duplicate position');
    }
    if (qty === 0) continue;
    const side = String(p.side ?? '').toLowerCase();
    if (side === 'short' || side === 'sell') qty = -Math.abs(qty);
    else if (side && (qty < 0 || (side !== 'long' && side !== 'buy'))) {
      throw new Error('Ambiguous position side');
    }
    const avg = decimal(p.avg_price ?? p.average_price ?? p.entry_price ?? p.avg_entry_price ?? p.avgPrice);
    out.set(symbol, {
      symbol,
      qty,
      qtyText: normalizeQtyText(qtyRaw),
      avgPrice: avg > 0 ? avg : null,
      managed: isManagedSymbol(symbol) && cryptoPerp(p),
    });
  }
  return out;
}

// Only an explicit refusal with no execution can release a reserved entry.
export function orderOutcome(accepted, request) {
  const { order, receipt } = accepted ?? {};
  if (!order || typeof order !== 'object' || !cryptoPerp(order)) return 'unknown';
  let linked = false;
  for (const record of [order, receipt]) {
    if (record?.client_order_id != null) {
      if (record.client_order_id !== request.client_order_id) return 'unknown';
      linked = true;
    }
    if (record?.symbol != null && record.symbol !== request.symbol) return 'unknown';
    if (record?.side != null && record.side !== request.side) return 'unknown';
  }
  const ids = [order.id, order.order_id, receipt?.order_id].filter((id) => id != null);
  if (new Set(ids).size > 1) return 'unknown';
  if (ids.some((id) => !(typeof id === 'string' && id.trim()) && !Number.isSafeInteger(id))) return 'unknown';
  const status = String(order.status ?? '').toLowerCase();
  const hasQty = 'filled_qty' in order || 'filledQty' in order;
  const qty = decimal(order.filled_qty ?? order.filledQty);
  const requested = decimal(request.qty);
  if (status === 'rejected') return !hasQty || qty === 0 ? 'rejected' : 'unknown';
  if (hasQty && !(qty >= 0 && qty <= requested)) return 'unknown';
  if (status === 'filled') {
    if (!hasQty) return linked ? 'filled' : 'unknown';
    if (qty === requested && qty > 0) return 'filled';
    return linked && qty > 0 ? 'partial' : 'unknown';
  }
  if (linked && ['canceled', 'cancelled', 'expired'].includes(status)) {
    if (qty === 0) return 'rejected';
    if (qty > 0) return 'partial';
  }
  if (linked && status === 'partially_filled' && qty > 0 && qty < requested) return 'partial';
  return 'unknown';
}

export function createMarket(fetchFn, log) {
  async function hlJson(payload) {
    const res = await fetchFn(HL_INFO_URL, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(8_000),
      headers: { accept: 'application/json', 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const body = await res.text();
    if (!res.ok) throw new Error(`Hyperliquid HTTP ${res.status}`);
    return JSON.parse(body);
  }

  async function fetchPrices() {
    const prices = {};
    try {
      const mids = await hlJson({ type: 'allMids' });
      for (const [coin, symbol] of Object.entries(SYMBOLS)) {
        const mid = decimal(mids?.[coin]);
        if (mid > 0) prices[symbol] = mid;
      }
    } catch (err) {
      log.warn(`Hyperliquid mids unavailable (${err.message})`);
    }
    return prices;
  }

  // Anchor both histories to completed UTC bars. Sorting alone can silently
  // turn old or missing hours into apparently current 1h/4h momentum.
  async function closedBars(coin, interval, nowMs) {
    const hourly = interval === '1h';
    const step = hourly ? 3600_000 : 900_000;
    const end = Math.floor(nowMs / step) * step;
    const startTime = end - (hourly ? 72 : 16) * step;
    const bars = await hlJson({
      type: 'candleSnapshot',
      req: { coin, interval, startTime, endTime: nowMs },
    });
    if (!Array.isArray(bars)) throw new Error('Invalid candle snapshot');
    const closed = bars.filter((bar) => decimal(bar?.t) >= startTime && decimal(bar.t) < end)
      .sort((a, b) => a.t - b.t);
    if (closed.length < (hourly ? 20 : 16) ||
        closed.some((bar, i) => decimal(bar.t) !== end - (closed.length - i) * step)) {
      throw new Error(`Stale or incomplete ${coin} ${interval} candles`);
    }
    return closed;
  }

  async function fetchEntryData(nowMs) {
    const prices = await fetchPrices();
    if (!prices[SYMBOLS.BTC] || !prices[SYMBOLS.ETH]) return null;
    const data = {};
    try {
      await Promise.all(Object.keys(SYMBOLS).map(async (coin) => {
        const [hourly, candles15m] = await Promise.all([
          closedBars(coin, '1h', nowMs),
          closedBars(coin, '15m', nowMs),
        ]);
        data[coin] = {
          price: prices[SYMBOLS[coin]],
          closes1h: hourly.map((bar) => decimal(bar.c)),
          candles15m,
        };
      }));
      return data;
    } catch (err) {
      log.warn(`Skipping entry, Hyperliquid candles unavailable (${err.message})`);
      return null;
    }
  }

  return { fetchPrices, closedBars, fetchEntryData };
}
