// One sealed DefiLlama snapshot supplies both the live comparables and the ranking.
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

export const MODEL_VERSION = 'v2.0';
export const MODEL = {
  prior_weight: 4, multiple_floor: 0.04, multiple_cap: 1.20,
  growth_floor: -50, growth_cap: 100, growth_weight: 0.35,
  maturity_floor: 0.65, maturity_range: 0.35, maturity_days: 1095, unknown_age_days: 365,
  band_low: 0.55, band_high: 1.8,
  signal_cutoffs: { S: 5, A: 20, B: 55, C: 100 },
};

type Signal = keyof typeof MODEL.signal_cutoffs;
type Category = SnapshotProtocol['category'];
type LiveRow = SnapshotProtocol & { mcap_usd: number };
type Comparable = Pick<LiveRow, 'name' | 'symbol' | 'mcap_usd' | 'tvl_usd'>;
interface CategoryMultiple {
  category: Category;
  comps: number;
  median: number | null;
  multiple: number;
  inputs: Comparable[];
}

export interface BoardRow extends SnapshotProtocol {
  token_status: 'pre-token';
  rank: number;
  watchlist: boolean;
  signal: Signal;
  age_days: number | null;
  category_multiple: number;
  comps: number;
  implied_value_usd: number;
  implied_low_usd: number;
  implied_high_usd: number;
  model: {
    base_multiple: number;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    age_days: number | null;
  };
  why_no_token: string;
  valuation_logic: string;
  farm_steps: string[];
  risks: string[];
}

export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: typeof MODEL;
  model_version: string;
  snapshot_size: number;
  pre_token_size: number;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  total_comps: number;
  global_median: number;
  category_multiples: CategoryMultiple[];
  totals: { board_tvl_usd: number; top10_implied_usd: number };
  rows: (BoardRow & { growth_multiplier: number; maturity_multiplier: number })[];
  live: LiveRow[];
}

export function parseSnapshot(text: string): Snapshot {
  const s = JSON.parse(text);
  if (!s || typeof s.source !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s.as_of) ||
      !Number.isFinite(Date.parse(s.as_of)) || !Number.isSafeInteger(s.floor_usd) || s.floor_usd <= 0 ||
      !Array.isArray(s.watchlist) || !s.watchlist.every((v: unknown) => typeof v === 'string') ||
      !Array.isArray(s.protocols)) throw new Error('Invalid snapshot metadata or collections');

  const optionalText = (v: unknown) => v === null || typeof v === 'string';
  const seen = new Set<string>();
  for (const p of s.protocols) {
    if (!p || typeof p.slug !== 'string' || !/^\S{1,128}$/.test(p.slug) || seen.has(p.slug) ||
        typeof p.name !== 'string' || !p.name.trim() || !Number.isFinite(p.tvl_usd) || p.tvl_usd <= 0 ||
        !Array.isArray(p.chains) || !p.chains.every((c: unknown) => typeof c === 'string') ||
        ![p.category, p.listed_at, p.gecko_id, p.symbol].every(optionalText) ||
        ![p.mcap_usd, p.change_7d].every(v => v === null || Number.isFinite(v))) {
      throw new Error(`Invalid or duplicate protocol at index ${seen.size}`);
    }
    seen.add(p.slug);
  }
  return s;
}

const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x));
const compareText = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const dollars = (n: number) => '$' + n.toLocaleString('en-US');

export function ageDays(asOf: string, listed: string | null): number | null {
  if (!listed) return null;
  const elapsed = Date.parse(asOf) - Date.parse(listed);
  return Number.isFinite(elapsed) ? Math.max(0, Math.floor(elapsed / 86_400_000)) : null;
}

export function isPreToken(p: SnapshotProtocol): boolean {
  return p.symbol === null && p.gecko_id === null && p.mcap_usd === null;
}

// The supplied watchlist is authoritative above the floor. Below it, apply the same
// observable product exclusions. The parent-protocol field isn't in the export.
const PRODUCTS = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);
const VERSION = /\s([vV]\d+(\.\d+)?|\d+\.\d+)$/;
const PRODUCT_NAME = /\b(wrapped|staked|staking)\b|^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)/i;
function earlyCandidate(p: SnapshotProtocol, floor: number): boolean {
  return p.tvl_usd < floor && !PRODUCTS.has(p.category ?? '') && !VERSION.test(p.name) && !PRODUCT_NAME.test(p.name);
}

function median(values: number[]): number {
  const ordered = [...values].sort((a, b) => a - b);
  const middle = Math.floor(ordered.length / 2);
  return ordered.length % 2 ? ordered[middle]! : (ordered[middle - 1]! + ordered[middle]!) / 2;
}

// Pool raw ratios before clamping. The display limit on the live table never
// restricts this population, and the global median weights each protocol once.
function calibrate(protocols: SnapshotProtocol[]) {
  const live = protocols.filter((p): p is LiveRow => p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0);
  if (!live.length) throw new Error('The snapshot has no positive market caps to calibrate against');
  const groups = new Map<Category, Comparable[]>();
  for (const { category } of protocols) {
    if (!groups.has(category)) groups.set(category, []);
  }
  for (const { category, name, symbol, tvl_usd, mcap_usd } of live) {
    groups.get(category)!.push({ name, symbol, tvl_usd, mcap_usd });
  }
  const ratio = (p: Comparable) => p.mcap_usd / p.tvl_usd;
  const globalMedian = median(live.map(ratio));
  const table = new Map<Category, CategoryMultiple>();
  for (const [category, inputs] of groups) {
    const comps = inputs.length;
    inputs.sort((a, b) => ratio(a) - ratio(b) || compareText(a.name, b.name));
    const local = comps ? median(inputs.map(ratio)) : null;
    const weight = comps / (comps + MODEL.prior_weight);
    const blended = weight * (local ?? globalMedian) + (1 - weight) * globalMedian;
    table.set(category, { category, comps, median: local, inputs,
      multiple: clamp(blended, MODEL.multiple_floor, MODEL.multiple_cap) });
  }
  live.sort((a, b) => b.mcap_usd - a.mcap_usd || compareText(a.slug, b.slug));
  return { globalMedian, table, live };
}

function valueProtocol(p: SnapshotProtocol, asOf: string, comp: CategoryMultiple, globalMedian: number) {
  const age = ageDays(asOf, p.listed_at);
  const days = age ?? MODEL.unknown_age_days;
  const growth = clamp(p.change_7d ?? 0, MODEL.growth_floor, MODEL.growth_cap);
  const growthMult = 1 + growth / 100 * MODEL.growth_weight;
  const maturityMult = MODEL.maturity_floor + MODEL.maturity_range * Math.min(1, days / MODEL.maturity_days);
  // Keep full-precision factors for reproduction. Only the dollar values are rounded.
  const implied = Math.max(1, Math.round(p.tvl_usd * comp.multiple * growthMult * maturityMult));
  const tracked = age === null ? 'Listing date unknown' : `${age} days since listing`;
  const footprint = p.chains.length > 1 ? `${p.chains[0]} and ${p.chains.length - 1} other chains` : p.chains[0] ?? 'Chain unknown';
  const why = `${tracked} · ${p.category ?? 'Unclassified'} · ${footprint}. The snapshot records no ticker, CoinGecko ID or market cap.`;
  const weight = (100 * comp.comps / (comp.comps + MODEL.prior_weight)).toFixed(1);
  const basis = comp.median === null
    ? 'With no local comps, the model uses the global median'
    : `The ${comp.median.toFixed(3)}× category median gets ${weight}% weight against the ${globalMedian.toFixed(3)}× global median`;
  const bound = comp.multiple === MODEL.multiple_cap ? 'a capped ' : comp.multiple === MODEL.multiple_floor ? 'a floored ' : '';
  const logic = `${basis}, yielding ${bound}${comp.multiple.toFixed(3)}× TVL and ${dollars(implied)} after growth and maturity adjustments.`;

  return {
    age_days: age, category_multiple: comp.multiple, comps: comp.comps,
    implied_value_usd: implied,
    implied_low_usd: Math.round(implied * MODEL.band_low),
    implied_high_usd: Math.round(implied * MODEL.band_high),
    model: {
      base_multiple: comp.multiple, growth_pct: growth, growth_multiplier: growthMult,
      maturity_multiplier: maturityMult, age_days: age,
    },
    why_no_token: why, valuation_logic: logic,
  };
}

// Use the starting percentile of each row. A partial row at a cutoff stays
// in the higher tier. Filter and sort operations never change these labels.
function signalAt(index: number, size: number): Signal {
  const percentile = index * 100 / size;
  const cuts = MODEL.signal_cutoffs;
  return percentile < cuts.S ? 'S' : percentile < cuts.A ? 'A' : percentile < cuts.B ? 'B' : 'C';
}

interface Strategy {
  open: string;
  weekly: string;
  monitor: string;
  risk: string;
}

// Conditional playbooks by product type. The snapshot cannot verify a specific
// pool, asset, minimum, access rule or reward program.
function strategyFor(category: Category, capital: number): Strategy {
  const small = dollars(Math.floor(capital / 10));
  switch (category) {
    case 'Risk Curators':
    case 'Onchain Capital Allocator':
    case 'Yield Aggregator':
      return {
        open: 'Choose a managed vault, check its asset and exit queue, then deposit a supported stablecoin. Verify the share balance.',
        weekly: 'Check the vault allocation and add up to $5 only if the strategy still fits.',
        monitor: 'track share price and withdrawal liquidity',
        risk: 'Vault losses or withdrawal queues can block an exit.',
      };
    case 'RWA':
      return {
        open: 'Check investor eligibility and redemption terms. If approved, mint a small share of a tokenized asset and hold the receipt.',
        weekly: 'Check for a distribution and reinvest up to $5 if permitted.',
        monitor: 'check the issuer’s redemption window before exiting',
        risk: 'Issuer default, transfer limits or KYC rules can prevent redemption.',
      };
    case 'Uncollateralized Lending':
    case 'Lending':
      return {
        open: `Supply an accepted stablecoin. If approved and below the borrowing limit, borrow up to ${small} and reserve it for repayment.`,
        weekly: 'Make a partial repayment of up to $5 and check accrued interest.',
        monitor: 'watch debt limits and repay in full before withdrawing',
        risk: 'Borrowing creates interest costs and possible liquidation or default.',
      };
    case 'Dexs':
    case 'Liquidity Manager':
      return {
        open: 'Select a liquid pair, swap into the required split with a slippage cap, then supply both assets as LP. Save the position ID.',
        weekly: 'Rebalance only if needed with a swap of up to $5. Check LP fees.',
        monitor: 'compare the LP value with holding the pair separately',
        risk: 'Price divergence and slippage can outweigh swap fees.',
      };
    case 'Derivatives':
    case 'Interest Rate Derivatives':
    case 'Basis Trading':
    case 'Perpetuals':
      return {
        open: `Hedge up to ${small} of existing spot exposure with a matched short or hedged vault. Check funding and avoid added leverage.`,
        weekly: 'Check the hedge ratio and trim up to $5 of excess exposure if needed.',
        monitor: 'review margin daily and close both legs together',
        risk: 'Funding can reverse and margin positions can be liquidated.',
      };
    case 'Restaking':
    case 'Collateral Markets':
    case 'Staking Pool':
      return {
        open: 'Check the operator, slashing terms and unlock delay. Stake a supported asset in one pool and record the receipt.',
        weekly: 'Check operator performance and restake up to $5 of earned rewards if available.',
        monitor: 'allow for the unbonding period before withdrawing',
        risk: 'Slashing and cooldowns can reduce or lock the stake.',
      };
    case 'CDP':
    case 'CDP Manager':
      return {
        open: `Lock accepted collateral. Check the debt floor and mint up to ${small} of stable debt only within the collateral limit.`,
        weekly: 'Repay up to $5 of debt if open and check the liquidation threshold.',
        monitor: 'watch collateral daily and clear debt before unlocking',
        risk: 'Collateral declines can liquidate the vault. Debt accrues fees.',
      };
    case 'Payments':
    case 'Crypto Card Issuer':
      return {
        open: `Fund a supported payment balance and pay a real invoice up to ${small}. Verify settlement with the recipient.`,
        weekly: 'Pay one planned expense of up to $5 and keep the settlement receipt.',
        monitor: 'reconcile the balance with invoices and settlement fees',
        risk: 'Routing fees and failed payments can leave funds in transit.',
      };
    case 'Insurance':
      return {
        open: 'Quote cover for an existing exposure. Read exclusions and buy only if the premium fits the budget. Save the policy ID.',
        weekly: 'Check coverage and update the insured amount only if the exposure changed.',
        monitor: 'verify the policy remains active and note its expiry',
        risk: 'Exclusions can invalidate claims. Premiums may be non-refundable.',
      };
    case 'Chain':
      return {
        open: 'Fund the chain wallet with its native fee asset. Use a verified ecosystem app for a small swap and confirm settlement.',
        weekly: 'Use an ecosystem app for a genuine swap or transfer of up to $5.',
        monitor: 'check finality and keep enough native gas to exit',
        risk: 'Network outages or thin liquidity can delay settlement.',
      };
    case 'Stablecoin Wrapper':
    case 'Dual-Token Stablecoin':
      return {
        open: 'Check the redemption ratio, deposit supported collateral and mint the stable asset. Verify the amount received.',
        weekly: 'Test redemption of up to $5 if needed and compare proceeds with the quoted rate.',
        monitor: 'check the peg and redeem only through the verified issuer',
        risk: 'Depegging and redemption fees can reduce proceeds.',
      };
    case 'Prediction Market':
      return {
        open: `Read the resolution rules. If eligible, fund a balance and limit exposure to ${small} on a single market.`,
        weekly: 'Review settlement evidence and reduce exposure by up to $5 if the facts change.',
        monitor: 'check the resolution date and dispute window',
        risk: 'A disputed outcome can delay settlement or lose the entire stake.',
      };
    case 'Governance Incentives':
      return {
        open: 'Review lock terms and deposit the minimum eligible asset amount. Confirm voting power before delegating.',
        weekly: 'Read one proposal and vote only when you have a position on it.',
        monitor: 'check vote deadlines and the earliest unlock date',
        risk: 'Long governance locks can prevent an early exit.',
      };
    default:
      return {
        open: 'Check the accepted assets and exit terms. Make a small deposit without leverage and verify the credited balance.',
        weekly: 'Review the net rate and add up to $5 only if the deposit still serves a purpose.',
        monitor: 'check net fees and test a small withdrawal before exiting',
        risk: 'Contract failures or asset depegging can cause a loss.',
      };
  }
}

function farmPlan(p: SnapshotProtocol, age: number | null, comps: number) {
  const tvl = p.tvl_usd;
  const capital = tvl >= 1e9 ? 250 : tvl >= 250e6 ? 150 : tvl >= 50e6 ? 100 : 50;
  const hold = age === null ? 30 : age < 180 ? 60 : age < 365 ? 45 : age < 1095 ? 30 : 21;
  const chain = p.chains[0] ?? 'a verified network';
  const plan = strategyFor(p.category, capital);
  const step = (action: string, cost: string, time: string) => `${action} Cost: ${cost}. Time: ${time}.`;
  const farm_steps = [
    step(`Verify ${p.name}’s official app and contracts on ${chain}. Check access and minimums. Skip if the plan is unavailable or over budget.`, '$0', '10 min'),
    step(`On ${chain}, ${plan.open[0]!.toLowerCase()}${plan.open.slice(1)}`, `$${capital} max + $5 fee cap`, '15 min'),
    step(`Check weekly eligibility rules. ${plan.weekly} Use one wallet for genuine activity (anti-sybil).`, 'up to $5 + $2 fees/week', '10 min/week'),
    step(`During a ${hold}-day hold, ${plan.monitor}. Exit early if needed.`, `up to $${capital} at risk`, `${hold} days`),
    step('If claims open, verify the official link and signature. Reject seed phrase or payment requests.', '$0 to check', '5 min'),
    step(`Log ${chain} transaction IDs, dates and fees. Review on day ${hold} and record your exit.`, '$0', '5 min'),
  ];
  const uncertainty = comps === 0 ? 'No local comps. The estimate uses the global median.'
    : comps < 4 ? `Thin sample of ${comps} live comp${comps === 1 ? '' : 's'}. The multiple may be unstable.`
    : 'One week of TVL changes may reflect price moves or temporary inflows.';
  return { farm_steps, risks: [plan.risk, uncertainty, 'A token or reward may never launch. Fees can exceed any payout.'] };
}

export function buildRadar(snapshot: Snapshot): { board: BoardRow[]; radar: RadarData } {
  const { table, globalMedian, live } = calibrate(snapshot.protocols);
  const watch = new Set(snapshot.watchlist);
  const unmarked = snapshot.protocols.filter(isPreToken);
  const scored = unmarked
    .filter(p => watch.has(p.slug) || earlyCandidate(p, snapshot.floor_usd))
    .map(p => ({ ...p, watchlist: watch.has(p.slug), ...valueProtocol(p, snapshot.as_of, table.get(p.category)!, globalMedian) }))
    .sort((a, b) => b.implied_value_usd - a.implied_value_usd || compareText(a.slug, b.slug));

  const board: BoardRow[] = scored.map((row, i) => ({
    rank: i + 1, ...row, token_status: 'pre-token',
    signal: signalAt(i, scored.length),
    ...farmPlan(row, row.age_days, row.comps),
  }));

  const radar: RadarData = {
    as_of: snapshot.as_of, source: snapshot.source.split(' ')[0]!, floor_usd: snapshot.floor_usd,
    model: MODEL, model_version: MODEL_VERSION,
    snapshot_size: snapshot.protocols.length, pre_token_size: unmarked.length,
    watchlist_size: watch.size, board_size: board.length,
    early_size: board.filter(row => !row.watchlist).length,
    live_size: Math.min(live.length, 24), total_comps: live.length,
    global_median: globalMedian,
    category_multiples: [...table.values()].sort((a, b) => compareText(a.category ?? '', b.category ?? '')),
    totals: {
      board_tvl_usd: board.reduce((sum, row) => sum + row.tvl_usd, 0),
      top10_implied_usd: board.slice(0, 10).reduce((sum, row) => sum + row.implied_value_usd, 0),
    },
    rows: board.map(row => ({ ...row,
      growth_multiplier: row.model.growth_multiplier, maturity_multiplier: row.model.maturity_multiplier,
    })),
    live: live.slice(0, 24),
  };
  return { board, radar };
}

export function validateBoard(board: BoardRow[], snapshot: Snapshot): void {
  const slugs = new Set(board.map(row => row.slug));
  const missing = snapshot.watchlist.filter(slug => !slugs.has(slug));
  if (missing.length) throw new Error(`Missing watchlist entries: ${missing.join(', ')}`);
  if (board.length < 100 || board.length > 4000 || board.length !== slugs.size) {
    throw new Error(`Expected 100–4000 unique protocols, found ${slugs.size} of ${board.length}`);
  }
  if (board[0]!.implied_value_usd === board.at(-1)!.implied_value_usd) throw new Error('Constant implied value');
  let previous = 1e14;
  for (const [index, row] of board.entries()) {
    const value = row.implied_value_usd;
    if (row.rank !== index + 1 || !isPreToken(row) || !Number.isSafeInteger(value) || value < 1 || value > previous) {
      throw new Error(`Invalid ranked protocol: ${row.slug}`);
    }
    previous = value;
    if (row.farm_steps.length !== 6 || row.farm_steps.some(s =>
      s.trim().length < 20 || s.length > 600 || !s.includes(' Cost: ') || !s.includes(' Time: '))) {
      throw new Error(`Invalid farm plan: ${row.slug}`);
    }
  }
}

export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar).replaceAll('<', '\\u003c')};\n`;
}
