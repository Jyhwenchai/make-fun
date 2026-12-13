'use strict';

const app = document.querySelector('#app');
const data = window.RADAR;
if (!data) {
  app.textContent = 'Snapshot missing. Open dashboard/index.html in the generated output beside data.js.';
  throw new Error('Missing radar data');
}

const { rows, model, totals, category_multiples: multiples } = data;
const bySlug = new Map(rows.map(row => [row.slug, row]));
const byCategory = new Map(multiples.map(row => [row.category, row]));
const signals = Object.keys(model.signal_cutoffs);
const category = p => p.category ?? 'Unclassified';
const covered = rows.filter(r => r.watchlist).length;
const cash = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const usd = n => cash.format(n);
const compact = n => {
  const [unit, suffix] = n >= 1e9 ? [1e9, 'B'] : n >= 1e6 ? [1e6, 'M'] : [1e3, 'K'];
  return '$' + (n / unit).toFixed(2) + suffix;
};
const percent = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });
const pct = (n, digits = 2) => n == null ? '—' : (n > 0 ? '+' : '') + (digits === 2 ? percent.format(n) : n.toFixed(digits)) + '%';
const changeClass = n => n > 0 ? 'up' : n < 0 ? 'down' : '';
const mult = (n, digits = 3) => n == null ? '—' : n.toFixed(digits) + '×';
const age = n => n == null ? '—' : n.toLocaleString('en-US') + 'd';
const two = n => String(n).padStart(2, '0');
const esc = s => String(s).replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c]);

// Shared line icons inherit each control's color.
const icons = {
  book: 'M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1Zm0 0v14',
  date: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm2-3v6m10-6v6M3 11h18',
  rows: 'M3 4h18v4H3zm0 8h18M3 16h18M3 20h18',
  watch: 'M5 4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17l-7-5-7 5z',
  layers: 'm2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  chart: 'M3 20V12m6 8V8m6 12V11m6 9V4',
  median: 'M3 18h18M3 6h18M8 12h8m-4-4v8',
  info: 'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0ZM12 11v5M12 7.6v.3',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5',
  down: 'm6 9 6 6 6-6', right: 'm9 6 6 6-6 6', back: 'M21 12H3m7-7-7 7 7 7',
  sort: 'm8 8 4-4 4 4m-8 8 4 4 4-4', arrow: 'M12 3v17m-6-6 6 6 6-6',
  clear: 'M3 4v6h6M3 10a9 9 0 1 1 2 8',
  coins: 'M16 9A7 7 0 1 1 2 9a7 7 0 1 1 14 0ZM8 18a7 7 0 1 0 10-10M9 7v4m6 5v2',
  time: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 6v6l4 2',
  list: 'm2 6 2 2 3-4m3 2h11M2 16l2 2 3-4m3 2h11',
  alert: 'M12 3 1.5 21h21ZM12 10v4m0 3v.3',
  grid: 'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z',
};
const icon = name => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${icons[name]}"/></svg>`;
document.querySelector('#version').textContent = 'Model ' + data.model_version;
document.querySelector('#source').innerHTML = `${icon('date')} ${esc(data.source)} snapshot <time>${esc(data.as_of)}</time>`;
document.querySelector('#how').insertAdjacentHTML('afterbegin', icon('book'));

function metrics() {
  const kpi = (glyph, label, value, exact = '') =>
    `<div class="metric" title="${esc(exact)}"><span>${icon(glyph)}${label}</span><strong>${value}</strong></div>`;
  return `<section class="summary" aria-label="Full board metrics">
    <div class="metrics">
      ${kpi('rows', 'Board rows', data.board_size, data.early_size + ' below the watchlist floor')}
      ${kpi('watch', 'Watchlist covered', covered + '<small> / ' + data.watchlist_size + '</small>')}
      ${kpi('layers', 'Board TVL', compact(totals.board_tvl_usd), usd(totals.board_tvl_usd))}
      ${kpi('chart', 'Top 10 implied', compact(totals.top10_implied_usd), usd(totals.top10_implied_usd))}
      ${kpi('median', 'Global median', mult(data.global_median), data.total_comps + ' positive market caps')}
    </div>
    ${document.querySelector('#scope').innerHTML}
    <div class="formula">
      <b>Implied <i>=</i> TVL <i>×</i> Category multiple <i>×</i> Growth <i>×</i> Maturity</b>
      <span>Category multiple blends local and global market cap / TVL medians</span>
      <em>${icon('info')} Model estimate, not financial advice</em>
    </div>
  </section>`;
}

function badge(p) {
  const letters = p.name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
  let hash = 0;
  for (const ch of p.slug) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return `<span class="badge hue${hash % 7}" aria-hidden="true">${esc(letters)}</span>`;
}
function chip(p) {
  return `<span class="chip ${esc(p.signal)}" title="Signal ${esc(p.signal)} · rank ${p.rank} of ${rows.length}">${esc(p.signal)}</span>`;
}
function protocol(p) {
  return `<span class="protocol">${badge(p)}<span title="${esc(p.name)}">${esc(p.name)}</span>${p.watchlist ? '<i class="watch-dot" role="img" aria-label="Watchlist" title="Watchlist"></i>' : ''}</span>`;
}
function chains(p, selected) {
  const count = p.chains.length;
  // Surface a chain match even if it would be hidden behind the overflow count.
  const ordered = selected ? [selected, ...p.chains.filter(c => c !== selected)] : p.chains;
  const names = ordered.slice(0, 2).map(c => c === selected ? `<mark>${esc(c)}</mark>` : esc(c));
  return `<span class="chains" title="${esc(p.chains.join(', '))}"><span>${names.join(' · ') || '—'}</span>${count > 2 ? `<small>+${count - 2}</small>` : ''}</span>`;
}

// A single dollar axis across the whole board keeps the bands comparable under filters.
const logMin = Math.log(rows.at(-1).implied_low_usd);
const logMax = Math.log(rows[0].implied_high_usd);
const position = dollars => (Math.log(dollars) - logMin) / (logMax - logMin) * 100;
function band(p) {
  const range = usd(p.implied_low_usd) + ' – ' + usd(p.implied_high_usd);
  return `<span class="estimate" title="Estimate ${usd(p.implied_value_usd)} · Model band ${range}">
    <span class="track" aria-label="Model band ${range}" role="img" style="--lo:${position(p.implied_low_usd)}%;--mid:${position(p.implied_value_usd)}%;--hi:${position(p.implied_high_usd)}%"></span>
    <b>${compact(p.implied_value_usd)}</b>
  </span>`;
}

const unique = values => [...new Set(values)].sort((a, b) => a.localeCompare(b, 'en'));
const chainOptions = unique(rows.flatMap(p => p.chains));
const categoryOptions = unique(rows.map(category));
let sort = { key: 'implied_value_usd', direction: -1 };
let lastBoard = '';
let returnRow = '';
let returnY = 0;

function readFilters(params) {
  const find = (key, options) => options.find(v => v.toLowerCase() === params.get(key)?.toLowerCase()) || '';
  const amount = /^(\d+(?:\.\d+)?)([kmb]?)$/i.exec(params.get('min') || '');
  const units = { '': 1, k: 1e3, m: 1e6, b: 1e9 };
  const min = amount ? Number(amount[1]) * units[amount[2].toLowerCase()] : 0;
  return {
    q: params.get('q') || '',
    chain: find('chain', chainOptions), cat: find('cat', categoryOptions),
    signal: find('signal', signals),
    min: Number.isFinite(min) ? min : 0,
    watch: params.get('watch') === '1',
  };
}

function filterRows(f) {
  const needle = f.q.trim().toLowerCase();
  const list = rows.filter(p =>
    (!needle || (p.name + ' ' + p.slug).toLowerCase().includes(needle)) &&
    (!f.chain || p.chains.includes(f.chain)) && (!f.cat || category(p) === f.cat) &&
    (!f.signal || p.signal === f.signal) && (!f.watch || p.watchlist) && p.implied_value_usd >= f.min);
  const { key, direction } = sort;
  return list.sort((a, b) => {
    const x = a[key], y = b[key];
    if (x == null || y == null) return (x == null) - (y == null) || a.rank - b.rank;
    return direction * (key === 'name' ? x.localeCompare(y, 'en') : x - y) || a.rank - b.rank;
  });
}

function controls(f) {
  const moneyOptions = [1e6, 5e6, 10e6, 25e6, 50e6, 100e6, 250e6, 500e6, 1e9];
  if (f.min && !moneyOptions.includes(f.min)) moneyOptions.push(f.min);
  const field = (name, label, options) => `<label class="field">
    <select name="${name}" id="${name}" aria-label="${label}">
      <option value="">${label}</option>
      ${options.map(v => {
        const text = name === 'min' ? 'Implied ≥ ' + (v < 1000 ? usd(v) : compact(v).replace('.00', '')) : name === 'signal' ? 'Signal ' + v : v;
        return `<option value="${esc(v)}" ${f[name] === v ? 'selected' : ''}>${esc(text)}</option>`;
      }).join('')}
    </select>${icon('down')}</label>`;
  return `<form id="filters" role="search">
    <label class="field search">${icon('search')}<input type="search" autocomplete="off" name="q" id="q" aria-label="Search protocols" placeholder="Search protocols" value="${esc(f.q)}"><kbd>/</kbd></label>
    ${field('chain', 'All chains', chainOptions)}
    ${field('cat', 'All categories', categoryOptions)}
    ${field('signal', 'All signals', signals)}
    ${field('min', 'Min implied', moneyOptions)}
    <label class="toggle"><input type="checkbox" id="watch" name="watch" value="1" ${f.watch ? 'checked' : ''}><span></span>Watchlist only</label>
    <button type="button" data-clear>${icon('clear')}Clear</button>
  </form>`;
}

function headers() {
  const th = (key, label, hint = '') => {
    const active = sort.key === key;
    const order = active ? (sort.direction > 0 ? 'ascending' : 'descending') : 'none';
    return `<th aria-sort="${order}" title="${esc(hint || 'Sort by ' + label)}">
      <button data-sort="${key}">${label}${icon(active ? 'arrow' : 'sort')}</button></th>`;
  };
  return `<tr>
    ${th('rank', '#', 'Sort by rank')}${th('name', 'Protocol')}
    <th>Category</th><th>Chains</th>
    ${th('tvl_usd', 'TVL')}${th('change_7d', '7d', '7-day TVL change')}
    ${th('age_days', 'Age', 'Days since listing')}
    ${th('category_multiple', 'Multiple', 'Market cap / TVL multiple and number of live comps')}
    ${th('implied_value_usd', 'Implied value', 'Model band and point estimate in USD')}
    <th>Signal</th>
  </tr>`;
}

function boardRows(list, selectedChain) {
  if (!list.length) return `<tr><td colspan="10" class="empty">No protocols match these filters. <button data-clear>Clear filters</button></td></tr>`;
  return list.map(p => `<tr tabindex="0" data-slug="${esc(p.slug)}" class="${p.rank <= 10 ? 'leader' : ''}">
    <td>${two(p.rank)}</td>
    <td>${protocol(p)}</td>
    <td title="${esc(category(p))}">${esc(category(p))}</td>
    <td>${chains(p, selectedChain)}</td>
    <td title="${usd(p.tvl_usd)}">${compact(p.tvl_usd)}</td>
    <td class="${changeClass(p.change_7d)}" title="${pct(p.change_7d, 4)}">${pct(p.change_7d)}</td>
    <td title="${esc(p.listed_at || 'Listing date unknown')}">${age(p.age_days)}</td>
    <td title="${mult(p.category_multiple, 6)} · ${p.comps} category comps">${mult(p.category_multiple, 2)} <small>(${p.comps})</small></td>
    <td>${band(p)}</td>
    <td>${chip(p)}${icon('right')}</td>
  </tr>`).join('');
}

function tabs(live) {
  return `<nav class="tabs" aria-label="Protocol lists">
    <a href="#${esc(lastBoard)}" ${live ? '' : 'aria-current="page"'}>${icon('grid')}Pre-token board <small>${rows.length}</small></a>
    <a href="#live=1" ${live ? 'aria-current="page"' : ''}>${icon('coins')}Live tokens <small>${data.live_size}</small></a>
    ${live ? '' : `<div class="legend"><span><i class="watch-dot"></i>Watchlist</span><span title="Number of live category comparables">(n) Live comps</span><span><i class="track"></i>Model band</span></div>
      <span id="count" aria-live="polite"></span>`}
  </nav>`;
}

function renderBoard(f) {
  return `${metrics()}${tabs(false)}
    <section id="ranking" aria-label="Ranked pre-token protocols">
      ${controls(f)}
      <div class="scroll"><table id="ranked" aria-label="Protocols by implied value">
        <colgroup>${[4.3, 17.2, 13.5, 14.5, 8.6, 7.1, 6.1, 8.9, 14.2, 5.6].map(w => `<col style="width:${w}%">`).join('')}</colgroup>
        <thead></thead><tbody></tbody>
      </table></div>
    </section>${methodology()}`;
}

function updateTable(f, refocusSort = false) {
  const list = filterRows(f);
  document.querySelector('#count').innerHTML = `<b>${list.length}</b> of ${rows.length} results`;
  document.querySelector('#ranked thead').innerHTML = headers();
  document.querySelector('#ranked tbody').innerHTML = boardRows(list, f.chain);
  if (refocusSort) document.querySelector(`[data-sort="${sort.key}"]`).focus({ preventScroll: true });
}

function renderLive() {
  return `${metrics()}${tabs(true)}
    <p class="live-note">${icon('info')} <strong>Each token already trades — excluded from ranking.</strong>
      Showing the top ${data.live_size} of ${data.total_comps} live comparables by market cap.</p>
    <div class="scroll"><table class="live" aria-label="Live tokens by market capitalization">
      <thead><tr><th>Protocol</th><th>Symbol</th><th>Category</th><th>TVL</th><th>Market cap</th><th>Market cap / TVL</th></tr></thead>
      <tbody>${data.live.map(p => `<tr>
        <td>${protocol(p)}</td><td>${esc(p.symbol ?? '—')}</td><td>${esc(category(p))}</td>
        <td title="${usd(p.tvl_usd)}">${compact(p.tvl_usd)}</td>
        <td title="${usd(p.mcap_usd)}">${compact(p.mcap_usd)}</td><td>${mult(p.mcap_usd / p.tvl_usd)}</td>
      </tr>`).join('')}</tbody>
    </table></div>`;
}

// Reproduce the model from raw snapshot figures, independently of the exported
// factors. The ranking, labels and farm plans always stay tied to board.json.
function verifyEstimates() {
  const medianRatio = inputs => {
    const values = inputs.map(p => p.mcap_usd / p.tvl_usd).sort((a, b) => a - b);
    const half = values.length / 2;
    return (values[Math.floor(half)] + values[Math.ceil(half) - 1]) / 2;
  };
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const global = medianRatio(multiples.flatMap(c => c.inputs));
  const bases = new Map(multiples.map(c => {
    const n = c.inputs.length;
    const w = n / (n + model.prior_weight);
    const blend = n ? w * medianRatio(c.inputs) + (1 - w) * global : global;
    return [c.category, clamp(blend, model.multiple_floor, model.multiple_cap)];
  }));
  return rows.filter(p => {
    const ageDays = p.listed_at ? (Date.parse(data.as_of) - Date.parse(p.listed_at)) / 86400000 : model.unknown_age_days;
    const growth = 1 + clamp(p.change_7d ?? 0, model.growth_floor, model.growth_cap) / 100 * model.growth_weight;
    const maturity = model.maturity_floor + model.maturity_range * clamp(ageDays / model.maturity_days, 0, 1);
    const base = bases.get(p.category);
    const value = Math.round(p.tvl_usd * base * growth * maturity);
    return base === p.category_multiple && value === p.implied_value_usd &&
      Math.round(value * model.band_low) === p.implied_low_usd &&
      Math.round(value * model.band_high) === p.implied_high_usd;
  }).length;
}
const verified = verifyEstimates();

function compTable(comp) {
  if (!comp.comps) return '';
  const n = comp.comps;
  return `<div id="observations" hidden>
    <table aria-label="Live inputs in order of market cap to TVL">
      <thead><tr><th>Live protocol</th><th>TVL</th><th>Market cap</th><th>Ratio</th></tr></thead>
      <tbody>${comp.inputs.map((c, i) => `<tr class="${Math.abs(2 * i + 1 - n) <= 1 ? 'middle' : ''}">
        <td>${esc(c.name)} ${c.symbol ? '<small>' + esc(c.symbol) + '</small>' : ''}</td>
        <td title="${usd(c.tvl_usd)}">${compact(c.tvl_usd)}</td><td title="${usd(c.mcap_usd)}">${compact(c.mcap_usd)}</td>
        <td>${mult(c.mcap_usd / c.tvl_usd, 5)}</td></tr>`).join('')}</tbody>
    </table>
    <p>Highlighted ${n % 2 ? 'ratio sets' : 'ratios average to'} the median. Local weight = ${n} / (${n} + ${model.prior_weight}).</p>
  </div>`;
}

function valuation(p) {
  const comp = byCategory.get(p.category);
  const sample = comp.comps ? `<button data-comps aria-expanded="false" aria-controls="observations">${comp.comps} live comp${comp.comps === 1 ? '' : 's'} ${icon('down')}</button>` : '';
  const source = comp.comps === 1 ? esc(comp.inputs[0].name) : comp.comps + ' live';
  const basis = comp.comps ? `${source} · ${mult(comp.median)} median` : 'Global median · no local comps';
  const growth = p.change_7d == null ? 'Missing → neutral' :
    `1 + ${model.growth_weight} × (${pct(p.model.growth_pct)})${p.change_7d !== p.model.growth_pct ? ' capped' : ''}`;
  const days = Math.min(p.age_days ?? model.unknown_age_days, model.maturity_days);
  const maturity = `${model.maturity_floor} + ${model.maturity_range} × ${days}/${model.maturity_days}`;
  return `<section class="panel valuation">
    <h2>${icon('info')}Why pre-token?</h2>
    <p>${esc(p.why_no_token)}</p>
    <h2>${icon('chart')}Valuation logic ${sample}</h2>
    ${compTable(comp)}
    <p>${esc(p.valuation_logic)}</p>
    <table class="factors" aria-label="Implied value calculation"><tbody>
      <tr><td>TVL</td><td>Snapshot</td><td>${usd(p.tvl_usd)}</td></tr>
      <tr><td>Category multiple</td><td>${basis}</td><td title="${p.category_multiple}">× ${p.category_multiple.toFixed(6)}</td></tr>
      <tr><td>7d growth</td><td>${growth}</td><td title="${p.growth_multiplier}">× ${p.growth_multiplier.toFixed(6)}</td></tr>
      <tr><td>Maturity</td><td>${maturity}${p.age_days == null ? ' (assumed)' : ''}</td><td title="${p.maturity_multiplier}">× ${p.maturity_multiplier.toFixed(6)}</td></tr>
      <tr><td>Implied value</td><td>Rounded to USD</td><td>= ${usd(p.implied_value_usd)}</td></tr>
    </tbody></table>
  </section>`;
}

function peers(p) {
  const list = rows.filter(other => other.category === p.category && other.slug !== p.slug).slice(0, 5);
  return `<section class="panel peers"><h2>${icon('layers')}Same-category peers <small>${esc(category(p))}</small></h2>
    ${!list.length ? '<p>No other ranked protocols in this category.</p>' : `
    <table aria-label="Peers by implied value">
      <thead><tr><th>Rank</th><th>Protocol</th><th>TVL</th><th>Implied</th><th></th></tr></thead>
      <tbody>${list.map(r => `<tr tabindex="0" data-slug="${esc(r.slug)}">
        <td>${two(r.rank)}</td><td>${esc(r.name)}</td><td>${compact(r.tvl_usd)}</td>
        <td>${compact(r.implied_value_usd)}</td><td>${icon('right')}</td></tr>`).join('')}
      </tbody>
    </table>`}
  </section>`;
}

function farm(p) {
  const steps = p.farm_steps.map((step, i) => {
    const [action, budget] = step.split(' Cost: ');
    const [cost, time] = budget.slice(0, -1).split('. Time: ');
    return `<li><b>${two(i + 1)}</b><div>${esc(action)}
      <div class="budget"><span>${icon('coins')}Cost: ${esc(cost)}</span><span>${icon('time')}Time: ${esc(time)}</span></div>
      </div></li>`;
  });
  return `<section class="panel plan">
      <h2>${icon('list')}Farm plan <small>Illustrative budgets &amp; time</small></h2>
      <ol>${steps.join('')}</ol>
    </section>
    <section class="panel risks"><h2>${icon('alert')}Risks</h2>
      <ul>${p.risks.map(r => `<li>${esc(r)}</li>`).join('')}</ul>
    </section>`;
}

function renderDetail(p) {
  const stat = (label, value, cls = '') => `<div><dt>${label}</dt><dd class="${cls}">${value}</dd></div>`;
  return `<div class="backline">
      <button data-back>${icon('back')}Back to board <kbd>Esc</kbd></button>
      <em>Model estimate, not financial advice</em>
    </div>
    <article class="detail">
      <header class="profile">
        <div class="identity">${badge(p)}<div>
          <div class="eyebrow">Rank #${two(p.rank)} ${p.watchlist ? '<span><i class="watch-dot"></i>Watchlist</span>' : ' · Below floor'}</div>
          <h1 tabindex="-1">${esc(p.name)} ${chip(p)}</h1>
        </div></div>
        <div class="quote"><div><span>Implied value</span><strong>${compact(p.implied_value_usd)}</strong></div>
          <div><span>Model band</span><b>${compact(p.implied_low_usd)} – ${compact(p.implied_high_usd)}</b></div></div>
        <dl>
          ${stat('TVL', compact(p.tvl_usd))}
          ${stat('7d change', pct(p.change_7d), changeClass(p.change_7d))}
          ${stat('Age / listed', age(p.age_days) + ' <small>' + esc(p.listed_at || 'Unknown') + '</small>')}
          ${stat('Category', esc(category(p)), 'text')}
          ${stat('Chains (' + p.chains.length + ')', esc(p.chains.join(' · ') || 'Unreported'), 'text networks')}
        </dl>
      </header>
      <div class="detail-grid">
        <div>${valuation(p)}${peers(p)}</div>
        <div>${farm(p)}</div>
      </div>
    </article>`;
}

function methodology() {
  const { S, A, B } = model.signal_cutoffs;
  return `<section class="method" id="methodology" tabindex="-1">
    <h2>${icon('book')}Methodology <button data-top>Back to board ↑</button></h2>
    <div class="method-grid">
      <div class="explain">
        <h3>Snapshot and coverage</h3>
        <p>${esc(data.source)} · ${esc(data.as_of)} · ${data.snapshot_size} protocols. ${data.pre_token_size} have no recorded symbol, CoinGecko ID or market cap. A blank record does not establish that a token is absent.</p>
        <p>The supplied watchlist includes ${data.watchlist_size} protocols with at least ${compact(data.floor_usd)} TVL, no recorded token or parent protocol, and no version, exchange or wrapped, staked or bridged product flags. All ${covered} are ranked. The ${data.early_size} entries below the floor pass the same name and category screens. Parent data is unavailable for this extra check.</p>
        <h3>Market cap / TVL</h3>
        <p>All ${data.total_comps} positive market caps contribute one ratio each, including the ${data.live_size} largest shown under Live tokens. The global median is ${mult(data.global_median, 6)}. For each category, the median gets weight n / (n + ${model.prior_weight}), where n counts live comps. The global median gets the rest, or all the weight for zero comps. Clamp this blend to ${mult(model.multiple_floor, 2)}–${mult(model.multiple_cap, 2)}.</p>
        <h3>Implied value</h3>
        <p class="${verified === rows.length ? 'up' : 'down'}">Local check · ${verified} of ${rows.length} estimates and bands match a fresh calculation from the snapshot figures.</p>
        <p><b>TVL × category multiple × growth × maturity</b>, rounded to the nearest dollar. Growth = 1 + ${model.growth_weight} × 7d change, with change limited to ${model.growth_floor}% through +${model.growth_cap}% and missing values set to zero.</p>
        <p>Maturity = ${model.maturity_floor} + ${model.maturity_range} × min(days tracked, ${model.maturity_days}) / ${model.maturity_days}. Age counts UTC days from listing to snapshot. Unknown age uses ${model.unknown_age_days} days. Chains do not change the score.</p>
        <p>The model band spans ${model.band_low}× to ${model.band_high}× the estimate. Bars share a logarithmic USD scale. The bright tick marks the estimate. The bounds are scenario assumptions, with no statistical confidence attached.</p>
        <h3>Signals and limits</h3>
        <p>Rank by implied value, breaking ties by slug. Signal tiers use full-board ranks with each cutoff rounded up.</p>
        <div class="tiers">${[S, A - S, B - A, 100 - B].map((share, i) => `<span><b class="chip ${signals[i]}">${signals[i]}</b>${i === 0 ? 'Top' : i === 3 ? 'Last' : 'Next'} ${share}%</span>`).join('')}</div>
        <p>TVL can overlap across protocols. Prices, fee schedules and access can change. These estimates say nothing about launch timing, eligibility or payouts. Farm plans are examples by category. Verify the product, minimums, local rules and actual fees before acting.</p>
        <p>Model estimate, not financial advice.</p>
      </div>
      <section class="panel calibration"><h3>Category multiples</h3>
        <table aria-label="Category calibration">
          <thead><tr><th>Category</th><th>Comps</th><th>Median</th><th>Multiple</th></tr></thead>
          <tbody>${multiples.map(c => `<tr><td>${esc(category(c))}</td><td>${c.comps}</td>
            <td>${mult(c.median)}</td><td>${mult(c.multiple)}</td></tr>`).join('')}</tbody>
        </table>
      </section>
    </div>
  </section>`;
}

function route() {
  const hash = location.hash.slice(1);
  const params = new URLSearchParams(hash);
  const detail = bySlug.get(params.get('p'));
  const live = params.get('live') === '1';
  const method = hash === 'methodology';
  document.title = (detail ? detail.name + ' · ' : live ? 'Live tokens · ' : '') + 'Token Launch Radar';
  if (detail) {
    app.innerHTML = renderDetail(detail);
    app.querySelector('h1').focus({ preventScroll: true });
  } else if (live) {
    app.innerHTML = renderLive();
  } else {
    if (!method) lastBoard = hash;
    const f = readFilters(new URLSearchParams(lastBoard));
    app.innerHTML = renderBoard(f);
    updateTable(f);
    if (method) {
      document.querySelector('#methodology').scrollIntoView();
      return;
    }
    if (returnRow) {
      const target = [...app.querySelectorAll('tr[data-slug]')].find(el => el.dataset.slug === returnRow);
      returnRow = '';
      if (target) {
        target.focus({ preventScroll: true });
        window.scrollTo(0, returnY);
        return;
      }
    }
  }
  window.scrollTo(0, 0);
}

function openRow(row) {
  const target = '#p=' + encodeURIComponent(row.dataset.slug);
  if (document.querySelector('#ranked')) {
    returnRow = row.dataset.slug;
    returnY = window.scrollY;
    location.hash = target;
  } else {
    // Switching peers keeps Back and Escape one step from the filtered list.
    history.replaceState(null, '', target);
    route();
  }
}

function backToBoard() {
  if (returnRow) history.back();
  else location.hash = '#' + lastBoard;
}

app.addEventListener('submit', event => event.preventDefault());
app.addEventListener('input', event => {
  const form = event.target.form;
  if (!form) return;
  const params = new URLSearchParams();
  for (const [key, value] of new FormData(form)) if (value) params.set(key, value);
  lastBoard = params.toString();
  history.replaceState(null, '', '#' + lastBoard);
  app.querySelector('.tabs [aria-current]').href = '#' + lastBoard;
  updateTable(readFilters(params));
  if (form.getBoundingClientRect().top === 0) document.querySelector('#ranking').scrollIntoView();
});

app.addEventListener('click', event => {
  const row = event.target.closest('tr[data-slug]');
  if (row) return openRow(row);
  const button = event.target.closest('button');
  if (!button) return;
  const { sort: key, clear, back, top } = button.dataset;
  if (button.hasAttribute('data-comps')) {
    const sample = document.querySelector('#observations');
    sample.hidden = !sample.hidden;
    button.setAttribute('aria-expanded', String(!sample.hidden));
  } else if (key) {
    sort = { key, direction: sort.key === key ? -sort.direction : ['rank', 'name'].includes(key) ? 1 : -1 };
    updateTable(readFilters(new URLSearchParams(lastBoard)), true);
    const ranking = document.querySelector('#ranking');
    if (ranking.getBoundingClientRect().top < 0) ranking.scrollIntoView();
  } else if (clear !== undefined) {
    sort = { key: 'implied_value_usd', direction: -1 };
    history.replaceState(null, '', '#');
    route();
  } else if (back !== undefined || top !== undefined) {
    backToBoard();
  }
});

document.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const row = event.target.closest('tr[data-slug]');
  if (event.key === 'Enter' && row) openRow(row);
  if (event.key === 'Escape' && !event.target.closest('input,select') &&
      (app.querySelector('.detail, .live') || location.hash === '#methodology')) backToBoard();
  if (event.key === '/' && !event.target.closest('input,select') && app.querySelector('#q')) {
    event.preventDefault();
    document.querySelector('#q').focus();
  }
});
history.scrollRestoration = 'manual';
window.addEventListener('hashchange', route);
route();
