/* DFW Housing Monitor — Modern Spatial Glass App Controller */

const ZIP_METRICS = [
  // Prices & Valuation
  { id: 'peak_to_current_pct', group: 'Prices & Valuation', label: 'Peak-to-Current %', short: 'Peak-Curr', source: 'Derived · Zillow', desc: 'Percent change from each ZIP’s highest Zillow ZHVI since Jan 2020 to today. Deeper red = steeper drawdown.', fmt: 'pct_signed', scale: 'diverging_neg_red', domain: [-15, 0], defaultSort: 'asc' },
  { id: 'zhvi', group: 'Prices & Valuation', label: 'Typical Home Value (ZHVI)', short: 'Home Value', source: 'Zillow ZHVI', desc: 'Zillow Home Value Index (mid-tier SFR & condo, seasonally adjusted). Replayable in Time-Machine.', fmt: 'usd', scale: 'seq_blue_amber', domain: [180000, 650000], defaultSort: 'desc', tlKey: 'zhvi' },
  { id: 'zhvi_yoy_pct', group: 'Prices & Valuation', label: 'Home Value YoY %', short: 'Value YoY', source: 'Zillow ZHVI', desc: 'Trailing 12-month percent change in typical home value. Replayable in Time-Machine.', fmt: 'pct_signed', scale: 'diverging_center0', domain: [-5, 12], defaultSort: 'asc', tlKey: 'zhvi_yoy' },
  { id: 'zhvi_5y_pct', group: 'Prices & Valuation', label: 'Home Value 5-Year %', short: 'Value 5Y', source: 'Zillow ZHVI', desc: 'Cumulative 5-year home value change.', fmt: 'pct_signed', scale: 'seq_teal_amber', domain: [0, 25], defaultSort: 'desc' },
  { id: 'zhvf_12m_pct', group: 'Prices & Valuation', label: 'Zillow 12-Mo Forecast %', short: 'Zillow 12M', source: 'Zillow ZHVF', desc: 'Zillow’s public 12-month Home Value Forecast percentage change.', fmt: 'pct_signed', scale: 'diverging_center0', domain: [-5, 5], defaultSort: 'asc' },
  { id: 'median_list_price', group: 'Prices & Valuation', label: 'Median Listing Price', short: 'List Price', source: 'Realtor.com', desc: 'Current median asking price of active listings.', fmt: 'usd', scale: 'seq_blue_amber', domain: [220000, 800000], defaultSort: 'desc' },
  { id: 'list_ppsf', group: 'Prices & Valuation', label: 'Listing $/SqFt', short: '$/SqFt', source: 'Realtor.com', desc: 'Median asking price per square foot across active listings.', fmt: 'usd_int', scale: 'seq_blue_amber', domain: [140, 320], defaultSort: 'desc' },
  { id: 'median_sale_price', group: 'Prices & Valuation', label: 'Median Closed Sale Price', short: 'Sale Price', source: 'Zillow Sales', desc: 'Smoothed median closed home sale price (higher-volume ZIPs).', fmt: 'usd', scale: 'seq_blue_amber', domain: [220000, 750000], defaultSort: 'desc' },

  // Affordability, Buy vs. Rent & Tax (Live)
  { id: 'buy_vs_rent_usd', group: 'Affordability & Buy–Rent (Live)', label: 'Buy-vs-Rent Spread ($/mo)', short: 'Buy–Rent $', source: 'Live · PITI − Rent', desc: 'Est. monthly PITI (P&I + TX/OK Tax + Insurance) minus typical monthly rent. Updates live with Stress-Test.', fmt: 'usd_signed', scale: 'diverging_pos_red', domain: [-200, 2600], defaultSort: 'desc' },
  { id: 'buy_vs_rent_pct', group: 'Affordability & Buy–Rent (Live)', label: 'Buy-vs-Rent Premium %', short: 'Buy–Rent %', source: 'Live · PITI / Rent', desc: 'Percent ownership cost premium/discount over typical monthly rent.', fmt: 'pct_signed', scale: 'diverging_pos_red', domain: [-15, 160], defaultSort: 'desc' },
  { id: 'payment_to_income_pct', group: 'Affordability & Buy–Rent (Live)', label: 'PITI Payment-to-Income %', short: 'PITI / Inc', source: 'Live · PITI / Census', desc: 'Est. monthly P&I + TX/OK Property Tax + Insurance as % of gross monthly median income.', fmt: 'pct', scale: 'seq_heat', domain: [24, 58], defaultSort: 'desc' },
  { id: 'est_monthly_piti', group: 'Affordability & Buy–Rent (Live)', label: 'Est. Monthly Payment (PITI)', short: 'PITI / mo', source: 'Live · Stress-Test', desc: 'Total monthly P&I + TX/OK Property Tax + Homeowners Insurance (excludes HOA).', fmt: 'usd_int', scale: 'seq_blue_amber', domain: [1600, 5600], defaultSort: 'desc' },
  { id: 'est_eff_tax_rate_pct', group: 'Affordability & Buy–Rent (Live)', label: 'Est. Property Tax Rate %', short: 'Tax Rate', source: 'County · Census', desc: 'New-buyer effective annual property tax rate (TX $140k homestead toggleable; OK uses Census effective rate).', fmt: 'pct2', scale: 'seq_heat', domain: [0.7, 2.25], defaultSort: 'desc' },
  { id: 'price_to_income', group: 'Affordability & Buy–Rent (Live)', label: 'Price-to-Income Ratio', short: 'Price/Inc', source: 'Zillow · Census', desc: 'Typical home value divided by 2024 Census median household income.', fmt: 'ratio', scale: 'seq_heat', domain: [2.5, 6.0], defaultSort: 'desc' },
  { id: 'gross_rent_yield_pct', group: 'Affordability & Buy–Rent (Live)', label: 'Gross Rent Yield %', short: 'Rent Yield', source: 'ZORI · Census', desc: 'Annualized typical rent divided by typical home value.', fmt: 'pct', scale: 'seq_green', domain: [2.5, 8.8], defaultSort: 'desc' },
  { id: 'monthly_rent', group: 'Affordability & Buy–Rent (Live)', label: 'Typical Monthly Rent', short: 'Rent/mo', source: 'ZORI · Census', desc: 'Monthly typical rent (Zillow ZORI first, Census ACS 2024 fallback).', fmt: 'usd_int', scale: 'seq_blue_amber', domain: [1200, 2800], defaultSort: 'desc' },
  { id: 'zori_yoy_pct', group: 'Affordability & Buy–Rent (Live)', label: 'Rent Growth YoY % (ZORI)', short: 'Rent YoY', source: 'Zillow ZORI', desc: 'Trailing 12-month rent change for Zillow-covered ZIPs.', fmt: 'pct_signed', scale: 'diverging_center0', domain: [-5, 6], defaultSort: 'asc' },

  // Supply & Market Heat
  { id: 'inv_vs_2019_pct', group: 'Supply & Market Heat', label: 'Inventory vs. 2019 %', short: 'Inv vs 19', source: 'Derived · Realtor', desc: 'Active listings vs. same calendar month in 2019. Replayable in Time-Machine.', fmt: 'pct_signed', scale: 'diverging_pos_red', domain: [-50, 180], defaultSort: 'desc', tlKey: 'inv19' },
  { id: 'active_listings', group: 'Supply & Market Heat', label: 'Active Listings', short: 'Active Inv', source: 'Realtor.com', desc: 'Total count of active residential listings. Replayable in Time-Machine.', fmt: 'int', scale: 'seq_heat', domain: [15, 250], defaultSort: 'desc', tlKey: 'inv' },
  { id: 'inv_yoy_pct', group: 'Supply & Market Heat', label: 'Inventory YoY %', short: 'Inv YoY', source: 'Realtor.com', desc: 'Year-over-year percentage change in active listings.', fmt: 'pct_signed', scale: 'diverging_pos_red', domain: [-30, 60], defaultSort: 'desc' },
  { id: 'median_dom', group: 'Supply & Market Heat', label: 'Median Days on Market', short: 'Med DOM', source: 'Realtor.com', desc: 'Median days active listings stay on market. Replayable in Time-Machine.', fmt: 'days', scale: 'seq_heat', domain: [30, 110], defaultSort: 'desc', tlKey: 'dom' },
  { id: 'price_cut_pct', group: 'Supply & Market Heat', label: '% Listings w/ Price Cuts', short: 'Price Cuts', source: 'Realtor · Zillow', desc: 'Share of active listings with a price reduction. Replayable in Time-Machine.', fmt: 'pct', scale: 'seq_heat', domain: [6, 34], defaultSort: 'desc', tlKey: 'cuts' },
  { id: 'pending_ratio_pct', group: 'Supply & Market Heat', label: 'Pending-to-Active %', short: 'Pending %', source: 'Realtor.com', desc: 'Pending listings as % of active listings. Lower = softer demand.', fmt: 'pct', scale: 'diverging_low_red', domain: [8, 45], defaultSort: 'asc' },
  { id: 'sale_to_list_pct', group: 'Supply & Market Heat', label: 'Sale-to-List Ratio %', short: 'Sale/List', source: 'Zillow Sales', desc: 'Average closing price as % of list price.', fmt: 'pct', scale: 'diverging_low_red', domain: [95, 101], defaultSort: 'asc' },

  // Demographics & County Context
  { id: 'median_income', group: 'Demographics & Macro', label: 'Median Household Income', short: 'Income', source: 'Census ACS 2024', desc: '2024 ACS 5-Year median household income by ZCTA.', fmt: 'usd', scale: 'seq_green', domain: [50000, 160000], defaultSort: 'desc' },
  { id: 'pop_growth_pct', group: 'Demographics & Macro', label: 'Pop Growth % (2020→24)', short: 'Pop Growth', source: 'Census 20/24', desc: 'Population change from 2020 Decennial Census to 2024 ACS.', fmt: 'pct_signed', scale: 'diverging_center0', domain: [-8, 25], defaultSort: 'desc' },
  { id: 'zip_unemp_rate_pct', group: 'Demographics & Macro', label: 'ZIP Unemployment % (ACS)', short: 'ZIP Unemp', source: 'Census ACS 2024', desc: '2024 ACS 5-Year civilian unemployment rate.', fmt: 'pct', scale: 'seq_heat', domain: [2.0, 7.5], defaultSort: 'desc' },
  { id: 'vacancy_rate_pct', group: 'Demographics & Macro', label: 'Housing Vacancy %', short: 'Vacancy %', source: 'Census ACS 2024', desc: 'Share of housing units classified as vacant (includes seasonal/lake homes).', fmt: 'pct', scale: 'seq_heat', domain: [3, 20], defaultSort: 'desc' },
  { id: 'owner_occ_pct', group: 'Demographics & Macro', label: 'Owner-Occupied %', short: 'Owner %', source: 'Census ACS 2024', desc: 'Share of occupied housing units that are owner-occupied.', fmt: 'pct', scale: 'seq_blue_amber', domain: [30, 88], defaultSort: 'desc' },
  { id: 'county_permits_per_1k', group: 'Demographics & Macro', label: 'County Permits / 1k Pop', short: 'Permits/1k', source: 'Census BPS', desc: 'Annualized county building permits per 1,000 residents.', fmt: 'num1', scale: 'seq_heat', domain: [1, 22], defaultSort: 'desc' },
  { id: 'county_unemp_rate_pct', group: 'Demographics & Macro', label: 'County Unemp % (BLS)', short: 'Cty Unemp', source: 'BLS LAUS', desc: 'Latest monthly county unemployment rate from BLS.', fmt: 'pct', scale: 'seq_heat', domain: [3.0, 6.0], defaultSort: 'desc' },
];

const ISD_METRICS = [
  { id: 'zhvi', group: 'School District Valuation', label: 'ISD Median Home Value', short: 'ISD Value', source: 'Zillow · TIGER', desc: 'Median Zillow ZHVI across ZIP codes inside each school district.', fmt: 'usd', scale: 'seq_blue_amber', domain: [180000, 700000], defaultSort: 'desc' },
  { id: 'peak_to_current_pct', group: 'School District Valuation', label: 'ISD Peak-to-Current %', short: 'Peak-Curr', source: 'Derived · Zillow', desc: 'Median peak-to-current home value drawdown across ZIPs in each ISD.', fmt: 'pct_signed', scale: 'diverging_neg_red', domain: [-15, 0], defaultSort: 'asc' },
  { id: 'zhvi_yoy_pct', group: 'School District Valuation', label: 'ISD Home Value YoY %', short: 'Value YoY', source: 'Zillow ZHVI', desc: 'Median 1-year home value change across the school district.', fmt: 'pct_signed', scale: 'diverging_center0', domain: [-5, 4], defaultSort: 'asc' },
  { id: 'est_monthly_piti', group: 'School District Affordability', label: 'ISD Est. Monthly PITI', short: 'ISD PITI', source: 'Live · Stress', desc: 'Estimated monthly PITI for the school district median home value.', fmt: 'usd_int', scale: 'seq_blue_amber', domain: [1600, 5800], defaultSort: 'desc' },
  { id: 'buy_vs_rent_usd', group: 'School District Affordability', label: 'ISD Buy–Rent Spread', short: 'Buy–Rent $', source: 'Live · PITI−Rent', desc: 'Monthly PITI minus median monthly rent across the school district.', fmt: 'usd_signed', scale: 'diverging_pos_red', domain: [-200, 2800], defaultSort: 'desc' },
  { id: 'inv_vs_2019_pct', group: 'School District Supply', label: 'ISD Inventory vs. 2019 %', short: 'Inv vs 19', source: 'Realtor.com', desc: 'Total active listings inside the ISD vs. same-month 2019 baseline.', fmt: 'pct_signed', scale: 'diverging_pos_red', domain: [-30, 180], defaultSort: 'desc' },
  { id: 'active_listings', group: 'School District Supply', label: 'ISD Active Listings', short: 'Active Inv', source: 'Realtor.com', desc: 'Total active for-sale listings inside the school district.', fmt: 'int', scale: 'seq_heat', domain: [10, 800], defaultSort: 'desc' },
  { id: 'median_dom', group: 'School District Supply', label: 'ISD Median DOM', short: 'Med DOM', source: 'Realtor.com', desc: 'Median days on market across ZIPs in the ISD.', fmt: 'days', scale: 'seq_heat', domain: [45, 110], defaultSort: 'desc' },
  { id: 'price_cut_pct', group: 'School District Supply', label: 'ISD Price Cuts %', short: 'Price Cuts', source: 'Realtor.com', desc: 'Median share of listings with price reductions.', fmt: 'pct', scale: 'seq_heat', domain: [8, 34], defaultSort: 'desc' },
  { id: 'median_income', group: 'School District Demographics', label: 'ISD Median Income', short: 'Income', source: 'Census ACS', desc: 'Median household income across ZIPs in the school district.', fmt: 'usd', scale: 'seq_green', domain: [50000, 175000], defaultSort: 'desc' },
];

const COUNTY_METRICS = [
  { id: 'permits_per_1k_pop', group: 'New Construction (Census BPS)', label: 'Permits / 1k Pop (Ann.)', short: 'Permits/1k', source: 'Census BPS', desc: 'Annualized YTD total housing permits per 1,000 county residents.', fmt: 'num1', scale: 'seq_heat', domain: [1, 24], defaultSort: 'desc' },
  { id: 'sf_permits_ytd', group: 'New Construction (Census BPS)', label: 'Single-Family Permits YTD', short: 'SF Permits', source: 'Census BPS', desc: 'Year-to-date 1-unit single-family residential building permits.', fmt: 'int', scale: 'seq_blue_amber', domain: [50, 9000], defaultSort: 'desc' },
  { id: 'total_permits_ytd', group: 'New Construction (Census BPS)', label: 'Total Permits (SF + MF)', short: 'All Permits', source: 'Census BPS', desc: 'Year-to-date total residential units permitted.', fmt: 'int', scale: 'seq_blue_amber', domain: [50, 12000], defaultSort: 'desc' },
  { id: 'sf_permits_yoy_pct', group: 'New Construction (Census BPS)', label: 'SF Permits YoY %', short: 'SF YoY %', source: 'Census BPS', desc: 'Year-over-year % change in YTD single-family permits.', fmt: 'pct_signed', scale: 'diverging_pos_red', domain: [-35, 35], defaultSort: 'desc' },
  { id: 'unemp_rate_pct', group: 'Labor Market (BLS LAUS)', label: 'County Unemployment %', short: 'Unemp %', source: 'BLS LAUS', desc: 'Latest monthly county unemployment rate from BLS.', fmt: 'pct', scale: 'seq_heat', domain: [3.0, 5.8], defaultSort: 'desc' },
  { id: 'unemp_yoy_pp', group: 'Labor Market (BLS LAUS)', label: 'Unemployment YoY (pp)', short: 'Unemp YoY', source: 'BLS LAUS', desc: 'Year-over-year percentage-point change in county unemployment.', fmt: 'pp_signed', scale: 'diverging_pos_red', domain: [-0.6, 0.8], defaultSort: 'desc' },
];

const ZIP_METRIC_MAP = Object.fromEntries(ZIP_METRICS.map(m => [m.id, m]));
const ISD_METRIC_MAP = Object.fromEntries(ISD_METRICS.map(m => [m.id, m]));
const COUNTY_METRIC_MAP = Object.fromEntries(COUNTY_METRICS.map(m => [m.id, m]));
const WATCHLIST_KEY = 'dfw_watchlist_v1';

const state = {
  summary: null,
  geojson: null,
  isdsGeo: null,
  countiesGeo: null,
  timeline: null,
  mapMode: 'zip',
  activeZipMetric: 'peak_to_current_pct',
  activeIsdMetric: 'zhvi',
  activeCountyMetric: 'permits_per_1k_pop',
  // Filters
  activePreset: 'all',
  corridorFilter: 'ALL',
  maxRadius: 100,
  stateFilter: 'ALL',
  minInv: 10,
  maxZhvi: 0,
  minZhvi: 0,
  maxPeak: null,
  minInv19: null,
  minCuts: 0,
  minYield: 0,
  minCountyPermits1k: 0,
  sortDir: 'asc',
  // Visual Toggles
  showRoads: true,
  showRings: true,
  showIsdOutlines: false,
  // Stress-Test
  liveRate: 7.21,
  stressRate: 7.21,
  stressDownPct: 20,
  stressInsPct: 1.0,
  txHomestead: true,
  // Time-Machine
  timeActive: false,
  timeIdx: 0,
  timeTimer: null,
  // Selection
  watchlist: [],
  selectedZip: null,
  selectedIsd: null,
  selectedCounty: null,
  selectedHistory: null,
  chartTab: 'values',
  chartYears: 5,
  showDfwOverlay: true,
  zipCache: new Map(),
};

let map = null;
let geoLayer = null;
let isdLayer = null;
let isdOutlineLayer = null;
let countyLayer = null;
let roadsLayer = null;
let ringLayer = null;
let layerByZip = new Map();
let layerByIsd = new Map();
let layerByCounty = new Map();
let zipChart = null;
let refreshPollTimer = null;

function activeMetricObj() {
  if (state.mapMode === 'zip') return ZIP_METRIC_MAP[state.activeZipMetric];
  if (state.mapMode === 'isd') return ISD_METRIC_MAP[state.activeIsdMetric];
  return COUNTY_METRIC_MAP[state.activeCountyMetric];
}

// ---------------------------------------------------------------------------
// Watchlist Persistence
// ---------------------------------------------------------------------------
function loadWatchlist() {
  try {
    const arr = JSON.parse(localStorage.getItem(WATCHLIST_KEY) || '[]');
    state.watchlist = Array.isArray(arr) ? arr.slice(0, 6) : [];
  } catch { state.watchlist = []; }
  updateWatchlistBadge();
}

function saveWatchlist() {
  try { localStorage.setItem(WATCHLIST_KEY, JSON.stringify(state.watchlist)); } catch {}
  updateWatchlistBadge();
}

function updateWatchlistBadge() {
  const el = document.getElementById('watchlist-count');
  if (el) el.textContent = String(state.watchlist.length);
  const pinBtn = document.getElementById('btn-drawer-pin');
  if (pinBtn && state.selectedZip) {
    const pinned = isWatched(state.selectedZip);
    pinBtn.textContent = pinned ? '★' : '☆';
    pinBtn.classList.toggle('pinned', pinned);
    pinBtn.title = pinned ? 'Remove from Watchlist' : 'Pin to Compare Watchlist';
  }
}

function isWatched(z) { return state.watchlist.includes(z); }

function toggleWatchlistZip(z) {
  if (!z) return;
  if (state.watchlist.includes(z)) state.watchlist = state.watchlist.filter(x => x !== z);
  else { if (state.watchlist.length >= 6) state.watchlist.shift(); state.watchlist.push(z); }
  saveWatchlist();
  renderScreener();
}

// ---------------------------------------------------------------------------
// Live Payment, Tax & Buy-vs-Rent Math
// ---------------------------------------------------------------------------
function calcMonthlyPI(price, ratePct, downPct) {
  const loan = price * (1 - downPct / 100);
  const r = (ratePct / 100) / 12;
  const n = 360;
  if (r <= 0) return loan / n;
  return loan * (r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
}

function calcLiveMetrics(d) {
  if (!d) return {};
  const price = d.zhvi ?? d.median_list_price;
  if (!price || price <= 0) return {};

  const pi = calcMonthlyPI(price, state.stressRate, state.stressDownPct);
  const tax = state.txHomestead ? d.est_monthly_tax : d.est_monthly_tax_no_hs;
  const taxRate = state.txHomestead ? d.est_eff_tax_rate_pct : d.est_nom_tax_rate_pct;
  const ins = (price * (state.stressInsPct / 100)) / 12;
  const piti = pi + (tax ?? 0) + ins;
  const pitiToInc = d.median_income && d.median_income > 0 ? (piti / (d.median_income / 12)) * 100 : null;
  const rent = d.monthly_rent;
  const bvrUsd = rent && rent > 0 ? piti - rent : null;
  const bvrPct = rent && rent > 0 ? ((piti - rent) / rent) * 100 : null;

  return {
    pi: Math.round(pi),
    tax: tax !== null && tax !== undefined ? Math.round(tax) : null,
    taxRate,
    ins: Math.round(ins),
    piti: Math.round(piti),
    pitiToInc: pitiToInc !== null ? Math.round(pitiToInc * 10) / 10 : null,
    bvrUsd: bvrUsd !== null ? Math.round(bvrUsd) : null,
    bvrPct: bvrPct !== null ? Math.round(bvrPct * 10) / 10 : null,
  };
}

function getZipValue(d, metricId) {
  if (!d) return null;
  if (state.timeActive && state.timeline && state.mapMode === 'zip') {
    const m = ZIP_METRIC_MAP[metricId];
    if (m && m.tlKey) {
      const zt = state.timeline.zips[d.zip];
      return (zt && zt[m.tlKey]) ? (zt[m.tlKey][state.timeIdx] ?? null) : null;
    }
  }
  if (['buy_vs_rent_usd', 'buy_vs_rent_pct', 'payment_to_income_pct', 'est_monthly_piti', 'est_eff_tax_rate_pct'].includes(metricId)) {
    const lv = calcLiveMetrics(d);
    if (metricId === 'buy_vs_rent_usd') return lv.bvrUsd ?? null;
    if (metricId === 'buy_vs_rent_pct') return lv.bvrPct ?? null;
    if (metricId === 'payment_to_income_pct') return lv.pitiToInc ?? null;
    if (metricId === 'est_monthly_piti') return lv.piti ?? null;
    if (metricId === 'est_eff_tax_rate_pct') return lv.taxRate ?? null;
  }
  return d[metricId] ?? null;
}

function getIsdValue(isd, metricId) {
  if (!isd) return null;
  if (metricId === 'est_monthly_piti' || metricId === 'buy_vs_rent_usd') {
    const lv = calcLiveMetrics(isd);
    return metricId === 'est_monthly_piti' ? (lv.piti ?? null) : (lv.bvrUsd ?? null);
  }
  return isd[metricId] ?? null;
}

// ---------------------------------------------------------------------------
// Formatting & Color Scales
// ---------------------------------------------------------------------------
function fmtVal(val, fmt) {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  switch (fmt) {
    case 'usd': return val >= 1e6 ? `$${(val / 1e6).toFixed(2)}M` : `$${Math.round(val).toLocaleString()}`;
    case 'usd_k': return val >= 1e6 ? `$${(val / 1e6).toFixed(2)}M` : `$${Math.round(val / 1000).toLocaleString()}k`;
    case 'usd_int': return `$${Math.round(val).toLocaleString()}`;
    case 'usd_signed': { const r = Math.round(val); return `${r > 0 ? '+' : r < 0 ? '-' : ''}$${Math.abs(r).toLocaleString()}`; }
    case 'pct': return `${Number(val).toFixed(1)}%`;
    case 'pct2': return `${Number(val).toFixed(2)}%`;
    case 'pct_signed': { const n = Number(val); return `${n > 0 ? '+' : ''}${n.toFixed(1)}%`; }
    case 'pp_signed': { const n = Number(val); return `${n > 0 ? '+' : ''}${n.toFixed(1)} pp`; }
    case 'num1': return Number(val).toFixed(1);
    case 'ratio': return `${Number(val).toFixed(2)}x`;
    case 'days': return `${Math.round(val)}d`;
    case 'int': return Math.round(val).toLocaleString();
    case 'int_k': return val >= 1000 ? `${(val / 1000).toFixed(1)}k` : Math.round(val).toLocaleString();
    default: return String(val);
  }
}

function median(arr) {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

const PALETTES = {
  diverging_neg_red: ['#e11d48', '#f43f5e', '#fb923c', '#facc15', '#38bdf8', '#10b981'],
  diverging_center0: ['#e11d48', '#fb923c', '#475569', '#22d3ee', '#10b981'],
  diverging_pos_red: ['#0284c7', '#38bdf8', '#475569', '#f59e0b', '#f43f5e', '#be123c'],
  diverging_low_red: ['#e11d48', '#fb923c', '#facc15', '#38bdf8', '#10b981'],
  seq_heat: ['#1e3a5f', '#2563eb', '#eab308', '#f97316', '#e11d48'],
  seq_blue_amber: ['#1e3a5f', '#0284c7', '#06b6d4', '#f59e0b', '#f43f5e'],
  seq_teal_amber: ['#1e293b', '#0d9488', '#10b981', '#eab308', '#f97316'],
  seq_green: ['#1e293b', '#0f766e', '#10b981', '#34d399', '#a7f3d0'],
};

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function interpolatePalette(palette, t) {
  const clamped = Math.max(0, Math.min(1, t));
  const scaled = clamped * (palette.length - 1);
  const idx = Math.floor(scaled);
  const frac = scaled - idx;
  if (idx >= palette.length - 1) return palette[palette.length - 1];
  const a = hexToRgb(palette[idx]), b = hexToRgb(palette[idx + 1]);
  return `rgb(${Math.round(a[0] + (b[0] - a[0]) * frac)},${Math.round(a[1] + (b[1] - a[1]) * frac)},${Math.round(a[2] + (b[2] - a[2]) * frac)})`;
}

function getMetricColor(val, metric) {
  if (val === null || val === undefined || Number.isNaN(val)) return '#1e293b';
  const [min, max] = metric.domain;
  return interpolatePalette(PALETTES[metric.scale] || PALETTES.seq_heat, (val - min) / (max - min || 1));
}

function getMetricNorm(val, metric) {
  if (val === null || val === undefined || Number.isNaN(val)) return 0;
  const [min, max] = metric.domain;
  const t = (val - min) / (max - min || 1);
  return Math.max(0.06, Math.min(1, state.sortDir === 'asc' ? (1 - t) : t));
}

// ---------------------------------------------------------------------------
// Initialization
// ---------------------------------------------------------------------------
async function init() {
  loadWatchlist();
  populateMetricDropdown();
  bindEvents();
  initMap();
  checkRefreshStatus();

  // Start with left rail collapsed on phone screens so the map is immediately visible
  if (window.innerWidth <= 720) {
    document.getElementById('left-rail').classList.add('collapsed');
    document.getElementById('btn-expand-rail').classList.remove('hidden');
  }

  try {
    const [sumResp, geoResp, isdResp, cntyResp] = await Promise.all([
      fetch('data/summary.json'),
      fetch('data/dfw_zctas.geojson'),
      fetch('data/dfw_isds.geojson'),
      fetch('data/dfw_counties.geojson'),
    ]);
    if (!sumResp.ok || !geoResp.ok) throw new Error('Data files missing — run refresh_data.py');
    state.summary = await sumResp.json();
    state.geojson = await geoResp.json();
    state.isdsGeo = isdResp.ok ? await isdResp.json() : null;
    state.countiesGeo = cntyResp.ok ? await cntyResp.json() : null;

    state.liveRate = Number(state.summary.meta.mortgage_30y_rate || 7.21);
    state.stressRate = state.liveRate;
    document.getElementById('stress-rate').value = state.liveRate;
    updateStressSummaryPill();
    populateCorridorDropdown();

    renderHeaderKPIs();
    renderGeoLayer();
    if (state.isdsGeo) renderIsdLayers();
    if (state.countiesGeo) renderCountyLayer();
    updateFilterBadge();
    updateMapAndScreener();
    document.getElementById('loading-overlay').classList.add('hidden');
  } catch (err) {
    document.getElementById('loading-overlay').innerHTML = `
      <div style="color:#fb7185;font-weight:600">Failed to load data</div>
      <div style="max-width:400px;text-align:center;line-height:1.5">${err.message}</div>
    `;
  }
}

function populateCorridorDropdown() {
  const sel = document.getElementById('corridor-filter');
  const sorted = [...new Set(Object.values(state.summary.zips).map(z => z.corridor).filter(Boolean))].sort();
  sel.innerHTML = '<option value="ALL">All Corridors</option>' + sorted.map(c => `<option value="${c}">${c}</option>`).join('');
}

function populateMetricDropdown() {
  const sel = document.getElementById('metric-select');
  const list = state.mapMode === 'zip' ? ZIP_METRICS : state.mapMode === 'isd' ? ISD_METRICS : COUNTY_METRICS;
  const activeId = state.mapMode === 'zip' ? state.activeZipMetric : state.mapMode === 'isd' ? state.activeIsdMetric : state.activeCountyMetric;
  const groups = {};
  for (const m of list) (groups[m.group] ||= []).push(m);
  sel.innerHTML = '';
  for (const [gName, items] of Object.entries(groups)) {
    const og = document.createElement('optgroup');
    og.label = gName;
    for (const m of items) {
      const opt = document.createElement('option');
      opt.value = m.id;
      opt.textContent = m.label;
      if (m.id === activeId) opt.selected = true;
      og.appendChild(opt);
    }
    sel.appendChild(og);
  }
}

function initMap() {
  map = L.map('map', { center: [32.82, -96.80], zoom: 9, preferCanvas: true, zoomControl: false });

  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
    attribution: '&copy; Esri, OpenStreetMap',
    maxZoom: 16,
  }).addTo(map);

  map.createPane('roads');
  map.getPane('roads').style.zIndex = 440;
  map.getPane('roads').style.pointerEvents = 'none';
  map.getPane('roads').classList.add('leaflet-roads-pane');
  roadsLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}', {
    pane: 'roads',
    maxZoom: 16,
    opacity: 0.68,
  }).addTo(map);

  map.createPane('labels');
  map.getPane('labels').style.zIndex = 450;
  map.getPane('labels').style.pointerEvents = 'none';
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}', {
    pane: 'labels',
    maxZoom: 16,
    opacity: 0.85,
  }).addTo(map);

  ringLayer = L.layerGroup().addTo(map);
  const center = [32.7767, -96.7970];
  const milesToM = 1609.344;
  [{ mi: 25, op: 0.22, dash: '4 6' }, { mi: 50, op: 0.28, dash: '5 6' }, { mi: 100, op: 0.50, dash: '6 5' }].forEach(r => {
    L.circle(center, { radius: r.mi * milesToM, color: '#38bdf8', weight: r.mi === 100 ? 1.5 : 1, opacity: r.op, dashArray: r.dash, fill: false, interactive: false }).addTo(ringLayer);
  });
  L.circleMarker(center, { radius: 4, color: '#fff', fillColor: '#38bdf8', fillOpacity: 1, weight: 1.5, interactive: false }).addTo(ringLayer);
}

function updateStressSummaryPill() {
  document.getElementById('stress-rate-lbl').textContent = `${state.stressRate.toFixed(2)}%`;
  document.getElementById('stress-down-lbl').textContent = `${state.stressDownPct}%`;
  document.getElementById('stress-ins-lbl').textContent = `${state.stressInsPct.toFixed(1)}%`;
  const isCustom = Math.abs(state.stressRate - state.liveRate) > 0.02 || state.stressDownPct !== 20 || Math.abs(state.stressInsPct - 1.0) > 0.01 || !state.txHomestead;
  document.getElementById('stress-summary-pill').textContent = `${state.stressRate.toFixed(2)}%`;
  const btn = document.getElementById('btn-toggle-stress');
  btn.title = `Payment Stress-Test: ${state.stressRate.toFixed(2)}% · ${state.stressDownPct}% down · ${state.stressInsPct.toFixed(1)}% ins · ${state.txHomestead ? 'TX HS' : 'No HS'}`;
  btn.classList.toggle('active', isCustom || !document.getElementById('stress-panel').classList.contains('hidden'));
}

function updateFilterBadge() {
  let cnt = 0;
  if (state.corridorFilter !== 'ALL') cnt++;
  if (state.maxRadius < 100) cnt++;
  if (state.stateFilter !== 'ALL') cnt++;
  if (state.minInv !== 10) cnt++;
  if (state.maxZhvi > 0) cnt++;
  if (state.minZhvi > 0) cnt++;
  if (state.maxPeak !== null) cnt++;
  if (state.minInv19 !== null) cnt++;
  if (state.minCuts > 0) cnt++;
  if (state.minYield > 0) cnt++;
  if (state.minCountyPermits1k > 0) cnt++;
  const badge = document.getElementById('filter-active-badge');
  badge.textContent = String(cnt);
  badge.classList.toggle('hidden', cnt === 0);
  const panelOpen = !document.getElementById('filters-panel').classList.contains('hidden');
  document.getElementById('btn-toggle-filters').classList.toggle('active', cnt > 0 || panelOpen);
}

function renderHeaderKPIs() {
  const { meta, benchmarks, zips } = state.summary;
  document.getElementById('subtitle').textContent = `${meta.zip_count} ZIPs · ${meta.sources.realtor_latest || meta.sources.zillow_zhvi_latest}`;

  document.getElementById('kpi-zhvi').textContent = fmtVal(benchmarks.median_zhvi, 'usd_k');
  const pk = benchmarks.median_peak_to_current_pct;
  const pkEl = document.getElementById('kpi-peak');
  pkEl.textContent = fmtVal(pk, 'pct_signed');
  pkEl.className = `tc-delta ${pk < -1 ? 'neg' : pk > 0 ? 'pos' : ''}`;

  document.getElementById('kpi-inv').textContent = fmtVal(benchmarks.total_active_listings, 'int_k');
  const i19 = benchmarks.inv_vs_2019_pct;
  const i19El = document.getElementById('kpi-inv19');
  i19El.textContent = fmtVal(i19, 'pct_signed');
  i19El.className = `tc-delta ${i19 > 15 ? 'neg' : i19 < -10 ? 'pos' : ''}`;

  const bvrList = [], ptiList = [];
  for (const d of Object.values(zips)) {
    const lv = calcLiveMetrics(d);
    if (lv.bvrUsd !== null && lv.bvrUsd !== undefined) bvrList.push(lv.bvrUsd);
    if (lv.pitiToInc !== null && lv.pitiToInc !== undefined) ptiList.push(lv.pitiToInc);
  }
  const medBvr = median(bvrList), medPti = median(ptiList);
  const bvrEl = document.getElementById('kpi-bvr');
  bvrEl.textContent = medBvr !== null ? fmtVal(medBvr, 'usd_signed') : '—';
  bvrEl.className = `tc-val ${medBvr > 400 ? 'neg' : medBvr < 0 ? 'pos' : ''}`;

  const isCustom = Math.abs(state.stressRate - state.liveRate) > 0.02 || state.stressDownPct !== 20 || Math.abs(state.stressInsPct - 1.0) > 0.01 || !state.txHomestead;
  document.getElementById('kpi-rate').textContent = `${state.stressRate.toFixed(2)}%${isCustom ? '*' : ''}`;
  document.getElementById('kpi-pti').textContent = `${fmtVal(medPti, 'pct')} inc`;

  document.getElementById('modal-freshness').textContent =
    `Data: Zillow (${meta.sources.zillow_zhvi_latest}) · Realtor (${meta.sources.realtor_latest}) · Census ACS (${meta.sources.census_acs_year}) · Permits (${meta.sources.census_permits_ytd || '—'}) · BLS (${meta.sources.bls_unemp_latest || '—'}) · Freddie 30Y (${meta.mortgage_30y_rate}%)`;
}

// ---------------------------------------------------------------------------
// Filters & Presets
// ---------------------------------------------------------------------------
function passesZipFilter(d) {
  if (!d) return false;
  if (d.dist_mi > state.maxRadius) return false;
  if (state.stateFilter !== 'ALL' && d.state !== state.stateFilter) return false;
  if (state.corridorFilter !== 'ALL' && d.corridor !== state.corridorFilter) return false;
  if (state.minInv > 0 && (d.active_listings === null || d.active_listings < state.minInv)) return false;
  if (state.maxZhvi > 0 && (d.zhvi === null || d.zhvi > state.maxZhvi)) return false;
  if (state.minZhvi > 0 && (d.zhvi === null || d.zhvi < state.minZhvi)) return false;
  if (state.maxPeak !== null && (d.peak_to_current_pct === null || d.peak_to_current_pct > state.maxPeak)) return false;
  if (state.minInv19 !== null && (d.inv_vs_2019_pct === null || d.inv_vs_2019_pct < state.minInv19)) return false;
  if (state.minCuts > 0 && (d.price_cut_pct === null || d.price_cut_pct < state.minCuts)) return false;
  if (state.minYield > 0 && (d.gross_rent_yield_pct === null || d.gross_rent_yield_pct < state.minYield)) return false;
  if (state.minCountyPermits1k > 0 && (d.county_permits_per_1k === null || d.county_permits_per_1k < state.minCountyPermits1k)) return false;
  return true;
}

function syncFilterInputsFromState() {
  document.getElementById('corridor-filter').value = state.corridorFilter;
  document.getElementById('radius-slider').value = state.maxRadius;
  document.getElementById('radius-label').textContent = `${state.maxRadius} mi`;
  document.querySelectorAll('#state-pills button').forEach(b => b.classList.toggle('active', b.dataset.st === state.stateFilter));
  document.querySelectorAll('#inv-pills button').forEach(b => b.classList.toggle('active', Number(b.dataset.inv) === state.minInv));
  document.getElementById('flt-max-zhvi').value = String(state.maxZhvi);
  document.getElementById('flt-min-zhvi').value = String(state.minZhvi);
  document.getElementById('flt-max-peak').value = state.maxPeak !== null ? String(state.maxPeak) : '';
  document.getElementById('flt-min-inv19').value = state.minInv19 !== null ? String(state.minInv19) : '';
  document.getElementById('flt-min-cuts').value = String(state.minCuts);
  document.getElementById('flt-min-yield').value = String(state.minYield);
  document.querySelectorAll('#preset-chips button').forEach(b => b.classList.toggle('active', b.dataset.preset === state.activePreset));
  updateFilterBadge();
}

function applyPreset(presetId) {
  state.activePreset = presetId;
  state.corridorFilter = 'ALL';
  state.maxRadius = 100;
  state.stateFilter = 'ALL';
  state.minInv = 10;
  state.maxZhvi = 0;
  state.minZhvi = 0;
  state.maxPeak = null;
  state.minInv19 = null;
  state.minCuts = 0;
  state.minYield = 0;
  state.minCountyPermits1k = 0;

  if (presetId === 'buyer_leverage') {
    state.maxPeak = -10; state.minInv19 = 25; state.minCuts = 15;
    state.activeZipMetric = 'peak_to_current_pct'; state.sortDir = 'asc';
  } else if (presetId === 'builder_glut') {
    state.maxPeak = -10; state.minCountyPermits1k = 10;
    state.activeZipMetric = 'peak_to_current_pct'; state.sortDir = 'asc';
  } else if (presetId === 'high_yield') {
    state.minYield = 6.5;
    state.activeZipMetric = 'gross_rent_yield_pct'; state.sortDir = 'desc';
  } else if (presetId === 'affluent_dip') {
    state.minZhvi = 500000; state.maxPeak = -5;
    state.activeZipMetric = 'peak_to_current_pct'; state.sortDir = 'asc';
  } else if (presetId === 'lakes') {
    state.corridorFilter = 'Lake Markets (Texoma / Cedar Creek / Tawakoni)';
    state.minInv = 0;
    state.activeZipMetric = 'zhvi'; state.sortDir = 'desc';
  }

  if (state.mapMode !== 'zip') setMapMode('zip');
  populateMetricDropdown();
  syncFilterInputsFromState();
  updateMapAndScreener();
}

function applyCorridorFromModal(corridorName) {
  state.activePreset = 'custom';
  state.corridorFilter = corridorName;
  state.minInv = corridorName.startsWith('Lake') ? 0 : 10;
  if (state.mapMode !== 'zip') setMapMode('zip');
  syncFilterInputsFromState();
  updateMapAndScreener();
  const bounds = Object.values(state.summary.zips).filter(d => d.corridor === corridorName && d.lat && d.lon).map(d => [d.lat, d.lon]);
  if (bounds.length) map.fitBounds(bounds, { padding: [70, 70], maxZoom: 11 });
}

// ---------------------------------------------------------------------------
// Map Layers
// ---------------------------------------------------------------------------
function getZipPolygonStyle(z) {
  const d = state.summary.zips[z];
  const metric = ZIP_METRIC_MAP[state.activeZipMetric];
  const visible = passesZipFilter(d);
  const isSel = state.selectedZip === z;
  const val = getZipValue(d, metric.id);
  const hasVal = val !== null && val !== undefined;

  if (!visible) return { fillColor: '#0f172a', fillOpacity: 0.12, color: '#1e293b', weight: 0.4, opacity: 0.3 };
  return {
    fillColor: hasVal ? getMetricColor(val, metric) : '#1e293b',
    fillOpacity: hasVal ? (isSel ? 0.88 : 0.72) : 0.25,
    color: isSel ? '#ffffff' : '#080c14',
    weight: isSel ? 2.6 : 0.7,
    opacity: isSel ? 1 : 0.75,
  };
}

function getIsdPolygonStyle(gid) {
  const isd = state.summary.isds?.[gid];
  const metric = ISD_METRIC_MAP[state.activeIsdMetric];
  const visible = state.stateFilter === 'ALL' || (isd && isd.state === state.stateFilter);
  const isSel = state.selectedIsd === gid;
  const val = getIsdValue(isd, metric.id);
  const hasVal = val !== null && val !== undefined;

  if (!visible) return { fillColor: '#0f172a', fillOpacity: 0.12, color: '#1e293b', weight: 0.5, opacity: 0.3 };
  return {
    fillColor: hasVal ? getMetricColor(val, metric) : '#1e293b',
    fillOpacity: hasVal ? (isSel ? 0.86 : 0.70) : 0.25,
    color: isSel ? '#ffffff' : '#334155',
    weight: isSel ? 2.8 : 1.1,
    opacity: 0.9,
  };
}

function getCountyPolygonStyle(fips) {
  const c = state.summary.counties?.[fips];
  const metric = COUNTY_METRIC_MAP[state.activeCountyMetric];
  const visible = state.stateFilter === 'ALL' || (c && c.state === state.stateFilter);
  const isSel = state.selectedCounty === fips;
  const val = c ? c[metric.id] : null;
  const hasVal = val !== null && val !== undefined;

  if (!visible) return { fillColor: '#0f172a', fillOpacity: 0.12, color: '#1e293b', weight: 0.5, opacity: 0.3 };
  return {
    fillColor: hasVal ? getMetricColor(val, metric) : '#1e293b',
    fillOpacity: hasVal ? (isSel ? 0.86 : 0.68) : 0.25,
    color: isSel ? '#ffffff' : '#334155',
    weight: isSel ? 2.8 : 1.2,
    opacity: 0.9,
  };
}

function buildZipTooltip(z) {
  const d = state.summary.zips[z];
  if (!d) return `<strong>${z}</strong>`;
  const m = ZIP_METRIC_MAP[state.activeZipMetric];
  const lv = calcLiveMetrics(d);
  const moTag = state.timeActive && state.timeline && m.tlKey ? ` (${state.timeline.months[state.timeIdx]})` : '';
  return `
    <div class="tip-head"><span class="tip-zip">${d.zip}</span><span class="tip-dist">${d.dist_mi} mi</span></div>
    <div class="tip-loc">${d.city}, ${d.state}${d.isd_name ? ' · ' + d.isd_name : ''}</div>
    <div class="tip-primary"><span class="tip-primary-lbl">${m.short}${moTag}</span><span class="tip-primary-val">${fmtVal(getZipValue(d, m.id), m.fmt)}</span></div>
    <div class="tip-grid">
      <div class="tip-kv"><span>ZHVI</span><span>${fmtVal(d.zhvi, 'usd_k')}</span></div>
      <div class="tip-kv"><span>Peak</span><span>${fmtVal(d.peak_to_current_pct, 'pct_signed')}</span></div>
      <div class="tip-kv"><span>PITI</span><span>${lv.piti ? fmtVal(lv.piti, 'usd_int') : '—'}</span></div>
      <div class="tip-kv"><span>Buy–Rent</span><span>${lv.bvrUsd !== null && lv.bvrUsd !== undefined ? fmtVal(lv.bvrUsd, 'usd_signed') : '—'}</span></div>
    </div>
  `;
}

function buildIsdTooltip(gid) {
  const isd = state.summary.isds?.[gid];
  if (!isd) return `<strong>${gid}</strong>`;
  const m = ISD_METRIC_MAP[state.activeIsdMetric];
  const lv = calcLiveMetrics(isd);
  return `
    <div class="tip-head"><span class="tip-zip">${isd.short_name}</span><span class="tip-dist">${isd.zip_count} ZIPs</span></div>
    <div class="tip-loc">${isd.state} · Pop ${fmtVal(isd.population, 'int')}</div>
    <div class="tip-primary"><span class="tip-primary-lbl">${m.short}</span><span class="tip-primary-val">${fmtVal(getIsdValue(isd, m.id), m.fmt)}</span></div>
    <div class="tip-grid">
      <div class="tip-kv"><span>Value</span><span>${fmtVal(isd.zhvi, 'usd_k')}</span></div>
      <div class="tip-kv"><span>Peak</span><span>${fmtVal(isd.peak_to_current_pct, 'pct_signed')}</span></div>
      <div class="tip-kv"><span>Inv</span><span>${fmtVal(isd.active_listings, 'int')}</span></div>
      <div class="tip-kv"><span>PITI</span><span>${lv.piti ? fmtVal(lv.piti, 'usd_int') : '—'}</span></div>
    </div>
  `;
}

function buildCountyTooltip(fips) {
  const c = state.summary.counties?.[fips];
  if (!c) return `<strong>${fips}</strong>`;
  const m = COUNTY_METRIC_MAP[state.activeCountyMetric];
  return `
    <div class="tip-head"><span class="tip-zip">${c.name}</span><span class="tip-dist">${c.state}</span></div>
    <div class="tip-loc">Pop ${fmtVal(c.pop_2020, 'int')}</div>
    <div class="tip-primary"><span class="tip-primary-lbl">${m.short}</span><span class="tip-primary-val">${fmtVal(c[m.id], m.fmt)}</span></div>
    <div class="tip-grid">
      <div class="tip-kv"><span>SF</span><span>${fmtVal(c.sf_permits_ytd, 'int')}</span></div>
      <div class="tip-kv"><span>MF</span><span>${fmtVal(c.mf_permits_ytd, 'int')}</span></div>
      <div class="tip-kv"><span>Unemp</span><span>${fmtVal(c.unemp_rate_pct, 'pct')}</span></div>
      <div class="tip-kv"><span>YoY</span><span>${fmtVal(c.unemp_yoy_pp, 'pp_signed')}</span></div>
    </div>
  `;
}

function renderGeoLayer() {
  layerByZip.clear();
  geoLayer = L.geoJSON(state.geojson, {
    style: feat => getZipPolygonStyle(feat.properties.zip),
    onEachFeature: (feat, layer) => {
      const z = feat.properties.zip;
      layerByZip.set(z, layer);
      layer.bindTooltip(() => buildZipTooltip(z), { sticky: true, direction: 'top', offset: [0, -10], className: 'dfw-tip' });
      layer.on({
        mouseover: e => { if (state.selectedZip !== z) e.target.setStyle({ weight: 2, color: '#e2e8f0', fillOpacity: 0.88 }); e.target.bringToFront(); },
        mouseout: e => { e.target.setStyle(getZipPolygonStyle(z)); if (state.selectedZip && layerByZip.has(state.selectedZip)) layerByZip.get(state.selectedZip).bringToFront(); },
        click: () => selectZip(z, false),
      });
    },
  }).addTo(map);
}

function renderIsdLayers() {
  layerByIsd.clear();
  isdLayer = L.geoJSON(state.isdsGeo, {
    style: feat => getIsdPolygonStyle(feat.properties.geoid),
    onEachFeature: (feat, layer) => {
      const gid = feat.properties.geoid;
      layerByIsd.set(gid, layer);
      layer.bindTooltip(() => buildIsdTooltip(gid), { sticky: true, direction: 'top', offset: [0, -10], className: 'dfw-tip' });
      layer.on({
        mouseover: e => { if (state.selectedIsd !== gid) e.target.setStyle({ weight: 2.4, color: '#e2e8f0', fillOpacity: 0.84 }); e.target.bringToFront(); },
        mouseout: e => { e.target.setStyle(getIsdPolygonStyle(gid)); if (state.selectedIsd && layerByIsd.has(state.selectedIsd)) layerByIsd.get(state.selectedIsd).bringToFront(); },
        click: () => selectIsd(gid, false),
      });
    },
  });
  isdOutlineLayer = L.geoJSON(state.isdsGeo, {
    style: { fill: false, color: '#38bdf8', weight: 1.3, opacity: 0.65, dashArray: '4 4' },
    interactive: false,
  });
}

function renderCountyLayer() {
  layerByCounty.clear();
  countyLayer = L.geoJSON(state.countiesGeo, {
    style: feat => getCountyPolygonStyle(feat.properties.fips),
    onEachFeature: (feat, layer) => {
      const fips = feat.properties.fips;
      layerByCounty.set(fips, layer);
      layer.bindTooltip(() => buildCountyTooltip(fips), { sticky: true, direction: 'top', offset: [0, -10], className: 'dfw-tip' });
      layer.on({
        mouseover: e => { if (state.selectedCounty !== fips) e.target.setStyle({ weight: 2.4, color: '#e2e8f0', fillOpacity: 0.84 }); e.target.bringToFront(); },
        mouseout: e => { e.target.setStyle(getCountyPolygonStyle(fips)); if (state.selectedCounty && layerByCounty.has(state.selectedCounty)) layerByCounty.get(state.selectedCounty).bringToFront(); },
        click: () => selectCounty(fips, false),
      });
    },
  });
}

function setMapMode(mode) {
  if (state.mapMode === mode) return;
  if (mode !== 'zip' && state.timeActive) closeTimeMachine();
  state.mapMode = mode;
  document.querySelectorAll('#mode-switch button').forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
  [geoLayer, isdLayer, countyLayer, isdOutlineLayer].forEach(l => { if (l && map.hasLayer(l)) map.removeLayer(l); });

  const isZip = mode === 'zip';
  const isIsd = mode === 'isd';
  if (isZip) {
    if (geoLayer) geoLayer.addTo(map);
    if (state.showIsdOutlines && isdOutlineLayer) isdOutlineLayer.addTo(map);
    state.sortDir = ZIP_METRIC_MAP[state.activeZipMetric].defaultSort || 'desc';
    document.getElementById('screener-title').textContent = 'ZIPs';
  } else if (isIsd) {
    if (isdLayer) isdLayer.addTo(map);
    state.sortDir = ISD_METRIC_MAP[state.activeIsdMetric].defaultSort || 'desc';
    document.getElementById('screener-title').textContent = 'ISDs';
  } else {
    if (countyLayer) countyLayer.addTo(map);
    state.sortDir = COUNTY_METRIC_MAP[state.activeCountyMetric].defaultSort || 'desc';
    document.getElementById('screener-title').textContent = 'Counties';
  }

  document.getElementById('btn-toggle-filters').classList.toggle('hidden', !isZip);
  document.getElementById('btn-toggle-isds').classList.toggle('hidden', !isZip);
  document.getElementById('presets-block').classList.toggle('hidden', !isZip);
  document.getElementById('btn-toggle-stress').classList.toggle('hidden', mode === 'county');
  document.getElementById('btn-time-toggle').classList.toggle('hidden', !isZip || state.timeActive);
  if (!isZip) document.getElementById('filters-panel').classList.add('hidden');
  if (mode === 'county') document.getElementById('stress-panel').classList.add('hidden');

  populateMetricDropdown();
  updateMapAndScreener();
}

function updateLegend() {
  const m = activeMetricObj();
  const pal = PALETTES[m.scale] || PALETTES.seq_heat;
  const moTag = state.timeActive && state.timeline && state.mapMode === 'zip' && m.tlKey ? ` · ${state.timeline.months[state.timeIdx]}` : '';
  document.getElementById('legend-title').textContent = m.short + moTag;
  document.getElementById('legend-bar').style.background = `linear-gradient(90deg, ${pal.join(', ')})`;
  const [min, max] = m.domain;
  document.getElementById('legend-min').textContent = fmtVal(min, m.fmt);
  document.getElementById('legend-max').textContent = fmtVal(max, m.fmt);
}

function updateMapAndScreener() {
  const m = activeMetricObj();
  document.getElementById('active-metric-source').textContent = m.source;
  document.getElementById('metric-desc').textContent = m.desc;

  if (state.mapMode === 'zip') {
    layerByZip.forEach((layer, z) => layer.setStyle(getZipPolygonStyle(z)));
    if (state.selectedZip && layerByZip.has(state.selectedZip)) layerByZip.get(state.selectedZip).bringToFront();
    if (state.timeActive) updateTimeMachineHint();
  } else if (state.mapMode === 'isd') {
    layerByIsd.forEach((layer, gid) => layer.setStyle(getIsdPolygonStyle(gid)));
    if (state.selectedIsd && layerByIsd.has(state.selectedIsd)) layerByIsd.get(state.selectedIsd).bringToFront();
  } else {
    layerByCounty.forEach((layer, fips) => layer.setStyle(getCountyPolygonStyle(fips)));
    if (state.selectedCounty && layerByCounty.has(state.selectedCounty)) layerByCounty.get(state.selectedCounty).bringToFront();
  }

  updateLegend();
  renderScreener();
}

function getFilteredScreenerRows() {
  const m = activeMetricObj();
  if (state.mapMode === 'zip') {
    const rows = Object.values(state.summary.zips).filter(d => {
      const v = getZipValue(d, m.id);
      return passesZipFilter(d) && v !== null && v !== undefined;
    });
    rows.sort((a, b) => {
      const va = getZipValue(a, m.id), vb = getZipValue(b, m.id);
      return state.sortDir === 'desc' ? vb - va : va - vb;
    });
    return rows;
  }
  if (state.mapMode === 'isd') {
    const rows = Object.values(state.summary.isds || {}).filter(isd => {
      if (state.stateFilter !== 'ALL' && isd.state !== state.stateFilter) return false;
      const v = getIsdValue(isd, m.id);
      return v !== null && v !== undefined;
    });
    rows.sort((a, b) => {
      const va = getIsdValue(a, m.id), vb = getIsdValue(b, m.id);
      return state.sortDir === 'desc' ? vb - va : va - vb;
    });
    return rows;
  }
  const rows = Object.values(state.summary.counties || {}).filter(c => {
    if (state.stateFilter !== 'ALL' && c.state !== state.stateFilter) return false;
    return c[m.id] !== null && c[m.id] !== undefined;
  });
  rows.sort((a, b) => state.sortDir === 'desc' ? b[m.id] - a[m.id] : a[m.id] - b[m.id]);
  return rows;
}

function renderScreener() {
  const m = activeMetricObj();
  document.getElementById('sort-desc').classList.toggle('active', state.sortDir === 'desc');
  document.getElementById('sort-asc').classList.toggle('active', state.sortDir === 'asc');
  const container = document.getElementById('screener-list');
  const rows = getFilteredScreenerRows();
  document.getElementById('screener-count').textContent = String(rows.length);

  if (state.mapMode === 'zip') {
    container.innerHTML = rows.slice(0, 150).map((d, idx) => {
      const val = getZipValue(d, m.id);
      const col = getMetricColor(val, m);
      const wPct = Math.round(getMetricNorm(val, m) * 100);
      const selCls = d.zip === state.selectedZip ? 'selected' : '';
      const pinned = isWatched(d.zip);
      return `
        <div class="screener-row ${selCls}" data-zip="${d.zip}">
          <div class="sr-bar" style="width:${wPct}%;background:${col}"></div>
          <div class="sr-left">
            <span class="sr-zip">${idx + 1}. ${d.zip} · ${d.city}</span>
            <span class="sr-city">${d.isd_name || d.county || d.state} · ${d.dist_mi} mi</span>
          </div>
          <div class="sr-right">
            <span class="sr-val" style="color:${col}">${fmtVal(val, m.fmt)}</span>
            <button class="star-btn ${pinned ? 'pinned' : ''}" data-pin="${d.zip}" title="${pinned ? 'Unpin' : 'Pin to Compare'}">${pinned ? '★' : '☆'}</button>
          </div>
        </div>
      `;
    }).join('') || '<div style="padding:18px;text-align:center;color:#64748b;font-size:12px;">No matching ZIPs.<br/><button class="mini-link-btn" style="margin-top:8px;" onclick="DFW.applyPreset(\'all\')">Reset Filters</button></div>';

    container.querySelectorAll('.star-btn').forEach(btn => {
      btn.addEventListener('click', e => { e.stopPropagation(); toggleWatchlistZip(btn.dataset.pin); });
    });
    container.querySelectorAll('.screener-row').forEach(el => {
      el.addEventListener('click', () => selectZip(el.dataset.zip, true));
    });
  } else if (state.mapMode === 'isd') {
    container.innerHTML = rows.map((isd, idx) => {
      const val = getIsdValue(isd, m.id);
      const col = getMetricColor(val, m);
      const wPct = Math.round(getMetricNorm(val, m) * 100);
      return `
        <div class="screener-row ${isd.geoid === state.selectedIsd ? 'selected' : ''}" data-isd="${isd.geoid}">
          <div class="sr-bar" style="width:${wPct}%;background:${col}"></div>
          <div class="sr-left">
            <span class="sr-zip">${idx + 1}. ${isd.short_name}</span>
            <span class="sr-city">${isd.zip_count} ZIPs · ${fmtVal(isd.active_listings, 'int')} inv</span>
          </div>
          <span class="sr-val" style="color:${col}">${fmtVal(val, m.fmt)}</span>
        </div>
      `;
    }).join('');
    container.querySelectorAll('.screener-row').forEach(el => el.addEventListener('click', () => selectIsd(el.dataset.isd, true)));
  } else {
    container.innerHTML = rows.map((c, idx) => {
      const val = c[m.id];
      const col = getMetricColor(val, m);
      const wPct = Math.round(getMetricNorm(val, m) * 100);
      return `
        <div class="screener-row ${c.fips === state.selectedCounty ? 'selected' : ''}" data-fips="${c.fips}">
          <div class="sr-bar" style="width:${wPct}%;background:${col}"></div>
          <div class="sr-left">
            <span class="sr-zip">${idx + 1}. ${c.name}</span>
            <span class="sr-city">${c.state} · Unemp ${fmtVal(c.unemp_rate_pct, 'pct')}</span>
          </div>
          <span class="sr-val" style="color:${col}">${fmtVal(val, m.fmt)}</span>
        </div>
      `;
    }).join('');
    container.querySelectorAll('.screener-row').forEach(el => el.addEventListener('click', () => selectCounty(el.dataset.fips, true)));
  }
}

// ---------------------------------------------------------------------------
// CSV Export
// ---------------------------------------------------------------------------
function csvEscape(v) {
  if (v === null || v === undefined) return '';
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function exportFilteredCsv() {
  const rows = getFilteredScreenerRows();
  if (!rows.length) return;
  let headers = [], lines = [];
  if (state.mapMode === 'zip') {
    headers = ['ZIP', 'City', 'State', 'County', 'School_District', 'Corridor', 'Dist_Mi', 'ZHVI', 'Peak_to_Curr_Pct', 'ZHVI_YoY_Pct', 'Active_Listings', 'Inv_vs_2019_Pct', 'Median_DOM', 'Price_Cut_Pct', 'Est_PITI_Mo', 'Est_Tax_Mo', 'Eff_Tax_Rate_Pct', 'Monthly_Rent', 'Buy_vs_Rent_Mo', 'Buy_vs_Rent_Pct', 'PITI_to_Income_Pct', 'Price_to_Income', 'Gross_Rent_Yield_Pct', 'Median_Income', 'Population', 'County_SF_Permits_YTD', 'County_Permits_Per_1k', 'County_BLS_Unemp_Pct'];
    lines = rows.map(d => {
      const lv = calcLiveMetrics(d);
      return [d.zip, d.city, d.state, d.county, d.isd_name, d.corridor, d.dist_mi, d.zhvi, d.peak_to_current_pct, d.zhvi_yoy_pct, d.active_listings, d.inv_vs_2019_pct, d.median_dom, d.price_cut_pct, lv.piti, lv.tax, lv.taxRate, d.monthly_rent, lv.bvrUsd, lv.bvrPct, lv.pitiToInc, d.price_to_income, d.gross_rent_yield_pct, d.median_income, d.population, d.county_sf_permits_ytd, d.county_permits_per_1k, d.county_unemp_rate_pct];
    });
  } else if (state.mapMode === 'isd') {
    headers = ['GEOID', 'School_District', 'State', 'ZIP_Count', 'Med_ZHVI', 'Peak_to_Curr_Pct', 'ZHVI_YoY_Pct', 'Active_Listings', 'Inv_vs_2019_Pct', 'Median_DOM', 'Price_Cut_Pct', 'Est_PITI_Mo', 'Buy_vs_Rent_Mo', 'Median_Income', 'Population'];
    lines = rows.map(i => { const lv = calcLiveMetrics(i); return [i.geoid, i.short_name, i.state, i.zip_count, i.zhvi, i.peak_to_current_pct, i.zhvi_yoy_pct, i.active_listings, i.inv_vs_2019_pct, i.median_dom, i.price_cut_pct, lv.piti, lv.bvrUsd, i.median_income, i.population]; });
  } else {
    headers = ['FIPS', 'County', 'State', 'Pop_2020', 'SF_Permits_YTD', 'MF_Permits_YTD', 'Total_Permits_YTD', 'SF_Permits_YoY_Pct', 'Permits_Per_1k_Pop', 'BLS_Unemp_Pct', 'BLS_Unemp_YoY_PP'];
    lines = rows.map(c => [c.fips, c.name, c.state, c.pop_2020, c.sf_permits_ytd, c.mf_permits_ytd, c.total_permits_ytd, c.sf_permits_yoy_pct, c.permits_per_1k_pop, c.unemp_rate_pct, c.unemp_yoy_pp]);
  }
  const csvText = [headers.join(','), ...lines.map(r => r.map(csvEscape).join(','))].join('\r\n');
  const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `dfw_${state.mapMode}_export.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

// ---------------------------------------------------------------------------
// Historical Map Time-Scrubber
// ---------------------------------------------------------------------------
async function toggleTimeMachine() {
  if (state.timeActive) { closeTimeMachine(); return; }
  if (state.mapMode !== 'zip') setMapMode('zip');
  if (!state.timeline) {
    const resp = await fetch('data/timeline.json');
    if (!resp.ok) return;
    state.timeline = await resp.json();
  }
  state.timeActive = true;
  const maxIdx = state.timeline.months.length - 1;
  state.timeIdx = maxIdx;
  const slider = document.getElementById('ts-slider');
  slider.max = String(maxIdx);
  slider.value = String(maxIdx);
  document.getElementById('ts-month-lbl').textContent = state.timeline.months[maxIdx];
  document.getElementById('time-scrubber').classList.remove('hidden');
  document.getElementById('btn-time-toggle').classList.add('hidden');

  if (!ZIP_METRIC_MAP[state.activeZipMetric].tlKey) {
    state.activeZipMetric = 'zhvi_yoy_pct';
    populateMetricDropdown();
  }
  updateTimeMachineHint();
  updateMapAndScreener();
}

function closeTimeMachine() {
  stopTimePlayback();
  state.timeActive = false;
  document.getElementById('time-scrubber').classList.add('hidden');
  if (state.mapMode === 'zip') document.getElementById('btn-time-toggle').classList.remove('hidden');
  updateMapAndScreener();
}

function stopTimePlayback() {
  if (state.timeTimer) { clearInterval(state.timeTimer); state.timeTimer = null; }
  const btn = document.getElementById('ts-play');
  if (btn) btn.textContent = '▶';
}

function toggleTimePlayback() {
  if (!state.timeline) return;
  if (state.timeTimer) { stopTimePlayback(); return; }
  const maxIdx = state.timeline.months.length - 1;
  if (state.timeIdx >= maxIdx) state.timeIdx = 0;
  const speedMs = Number(document.getElementById('ts-speed').value || 220);
  document.getElementById('ts-play').textContent = '⏸';
  state.timeTimer = setInterval(() => {
    state.timeIdx++;
    if (state.timeIdx > maxIdx) { state.timeIdx = maxIdx; stopTimePlayback(); return; }
    document.getElementById('ts-slider').value = String(state.timeIdx);
    document.getElementById('ts-month-lbl').textContent = state.timeline.months[state.timeIdx];
    layerByZip.forEach((layer, z) => layer.setStyle(getZipPolygonStyle(z)));
    updateLegend();
  }, speedMs);
}

function updateTimeMachineHint() {
  const m = ZIP_METRIC_MAP[state.activeZipMetric];
  document.getElementById('ts-unsupported-hint').classList.toggle('hidden', !!(m && m.tlKey));
}

// ---------------------------------------------------------------------------
// Drawers (ZIP, ISD, County)
// ---------------------------------------------------------------------------
function openRightDrawer() {
  if (window.innerWidth <= 720) {
    document.getElementById('left-rail').classList.add('collapsed');
    document.getElementById('btn-expand-rail').classList.remove('hidden');
  }
  document.getElementById('detail-drawer').classList.remove('collapsed');
  document.getElementById('map-ctrl-stack').classList.add('shifted');
}

function closeRightDrawer() {
  const prevZ = state.selectedZip, prevI = state.selectedIsd, prevC = state.selectedCounty;
  state.selectedZip = null; state.selectedIsd = null; state.selectedCounty = null;
  document.getElementById('detail-drawer').classList.add('collapsed');
  document.getElementById('map-ctrl-stack').classList.remove('shifted');
  if (prevZ && layerByZip.has(prevZ)) layerByZip.get(prevZ).setStyle(getZipPolygonStyle(prevZ));
  if (prevI && layerByIsd.has(prevI)) layerByIsd.get(prevI).setStyle(getIsdPolygonStyle(prevI));
  if (prevC && layerByCounty.has(prevC)) layerByCounty.get(prevC).setStyle(getCountyPolygonStyle(prevC));
  renderScreener();
}

async function loadZipHistory(z) {
  let hist = state.zipCache.get(z);
  if (!hist) {
    const resp = await fetch(`data/zips/${z}.json`);
    if (resp.ok) { hist = await resp.json(); state.zipCache.set(z, hist); }
  }
  return hist;
}

async function selectZip(z, flyTo = false) {
  if (state.mapMode !== 'zip') setMapMode('zip');
  const prev = state.selectedZip;
  state.selectedZip = z; state.selectedIsd = null; state.selectedCounty = null;

  if (prev && layerByZip.has(prev)) layerByZip.get(prev).setStyle(getZipPolygonStyle(prev));
  const layer = layerByZip.get(z);
  if (layer) {
    layer.setStyle(getZipPolygonStyle(z));
    layer.bringToFront();
    if (flyTo) map.fitBounds(layer.getBounds(), { maxZoom: 12, paddingTopLeft: [340, 80], paddingBottomRight: [450, 70] });
  }

  openRightDrawer();
  document.getElementById('chart-tabs').classList.remove('hidden');
  document.getElementById('chart-controls-row').classList.remove('hidden');
  document.getElementById('btn-drawer-pin').classList.remove('hidden');
  document.getElementById('btn-drawer-analyze').classList.remove('hidden');
  updateWatchlistBadge();

  renderScreener();
  renderZipDrawerSummary(z);
  state.selectedHistory = await loadZipHistory(z);
  renderZipChart();
}

function renderZipDrawerSummary(z) {
  const d = state.summary.zips[z];
  const b = state.summary.benchmarks;
  const c = state.summary.counties?.[d.county_fips] || {};
  const lv = calcLiveMetrics(d);

  document.getElementById('d-zip').textContent = d.zip;
  document.getElementById('d-dist').textContent = `${d.dist_mi} mi`;
  document.getElementById('d-location').textContent = [d.city + ', ' + d.state, d.isd_name, d.county].filter(Boolean).join(' · ');

  document.getElementById('hc-lbl-1').textContent = 'Home Value';
  document.getElementById('hc-lbl-2').textContent = 'Active Inv';
  document.getElementById('hc-lbl-3').textContent = 'DOM · Cuts';
  document.getElementById('hc-lbl-4').textContent = 'Est. PITI';

  document.getElementById('d-zhvi').textContent = fmtVal(d.zhvi, 'usd');
  const pkCls = (d.peak_to_current_pct ?? 0) < -1 ? 'neg' : 'pos';
  document.getElementById('d-zhvi-sub').innerHTML = `<span class="${pkCls}">${fmtVal(d.peak_to_current_pct, 'pct_signed')}</span> off ${d.peak_month || 'peak'}<br/>YoY ${fmtVal(d.zhvi_yoy_pct, 'pct_signed')} · 5Y ${fmtVal(d.zhvi_5y_pct, 'pct_signed')}`;

  document.getElementById('d-inv').textContent = fmtVal(d.active_listings, 'int');
  const invCls = (d.inv_vs_2019_pct ?? 0) > 15 ? 'neg' : (d.inv_vs_2019_pct ?? 0) < -10 ? 'pos' : '';
  document.getElementById('d-inv-sub').innerHTML = `<span class="${invCls}">${fmtVal(d.inv_vs_2019_pct, 'pct_signed')}</span> vs '19 (${fmtVal(d.inv_2019_base, 'int')})<br/>YoY ${fmtVal(d.inv_yoy_pct, 'pct_signed')} · New ${fmtVal(d.new_listings, 'int')}`;

  document.getElementById('d-dom').textContent = d.median_dom !== null ? `${Math.round(d.median_dom)}d` : '—';
  const cutCls = (d.price_cut_pct ?? 0) >= 25 ? 'neg' : '';
  document.getElementById('d-cuts-sub').innerHTML = `Cuts <span class="${cutCls}">${fmtVal(d.price_cut_pct, 'pct')}</span><br/>Pending ${fmtVal(d.pending_ratio_pct, 'pct')}`;

  document.getElementById('d-pti').textContent = lv.piti ? `${fmtVal(lv.piti, 'usd_int')}/mo` : '—';
  const bvrCls = (lv.bvrUsd ?? 0) > 400 ? 'neg' : (lv.bvrUsd ?? 0) < 0 ? 'pos' : '';
  const bvrLine = lv.bvrUsd !== null && lv.bvrUsd !== undefined
    ? `Buy–Rent <span class="${bvrCls}">${fmtVal(lv.bvrUsd, 'usd_signed')}</span> (${fmtVal(lv.bvrPct, 'pct_signed')})`
    : `Yield ${fmtVal(d.gross_rent_yield_pct, 'pct')}`;
  document.getElementById('d-yield-sub').innerHTML = `Tax ${fmtVal(lv.tax, 'usd_int')} · Ins ${fmtVal(lv.ins, 'usd_int')}<br/>${bvrLine}`;

  document.getElementById('dt-title').textContent = 'Metrics vs. DFW Median';
  document.getElementById('dt-cols').innerHTML = '<span>ZIP</span><span>DFW</span>';

  const groups = [
    {
      title: `PITI & Buy–Rent (${state.stressRate.toFixed(2)}% · ${state.stressDownPct}% · ${state.txHomestead ? 'HS' : 'No HS'})`,
      rows: [
        ['Est. Monthly PITI', 'Live', fmtVal(lv.piti, 'usd_int'), '—'],
        ['  └ Principal & Interest', 'Live', fmtVal(lv.pi, 'usd_int'), '—'],
        [`  └ Est. Property Tax (${fmtVal(lv.taxRate, 'pct2')})`, 'TX/OK', fmtVal(lv.tax, 'usd_int'), '—'],
        [`  └ Est. Insurance (${state.stressInsPct.toFixed(1)}%)`, 'Live', fmtVal(lv.ins, 'usd_int'), '—'],
        ['Buy–Rent Spread ($/mo)', 'Live', fmtVal(lv.bvrUsd, 'usd_signed'), '—'],
        ['Buy–Rent Premium (%)', 'Live', fmtVal(lv.bvrPct, 'pct_signed'), '—'],
        ['PITI / Income', 'Live', fmtVal(lv.pitiToInc, 'pct'), '—'],
        ['Est. Tax Rate (New)', 'TX/OK', fmtVal(lv.taxRate, 'pct2'), fmtVal(b.median_eff_tax_rate_pct, 'pct2')],
        ['Census Owner Tax Rate', 'Census', fmtVal(d.census_eff_tax_rate_pct, 'pct2'), '—'],
        ['Monthly Rent', d.rent_source === 'Zillow ZORI' ? 'ZORI' : 'ACS', fmtVal(d.monthly_rent, 'usd_int'), '—'],
        ['Gross Rent Yield', 'Derived', fmtVal(d.gross_rent_yield_pct, 'pct'), fmtVal(b.median_gross_rent_yield_pct, 'pct')],
      ],
    },
    {
      title: `ISD & County Macro (${d.county || ''})`,
      rows: [
        ['School District', 'TIGER', d.isd_name || '—', '—'],
        ['County SF Permits YTD', 'BPS', fmtVal(c.sf_permits_ytd, 'int'), '—'],
        ['County MF Permits YTD', 'BPS', fmtVal(c.mf_permits_ytd, 'int'), '—'],
        ['County Permits / 1k Pop', 'BPS', fmtVal(c.permits_per_1k_pop, 'num1'), '—'],
        ['County SF Permits YoY', 'BPS', fmtVal(c.sf_permits_yoy_pct, 'pct_signed'), '—'],
        ['County Unemp (BLS)', 'BLS', fmtVal(c.unemp_rate_pct, 'pct'), fmtVal(b.median_county_unemp_pct, 'pct')],
        ['ZIP Unemp (ACS)', 'ACS', fmtVal(d.zip_unemp_rate_pct, 'pct'), '—'],
      ],
    },
    {
      title: 'Valuation, Supply & Demographics',
      rows: [
        ['Typical Value (ZHVI)', 'Zillow', fmtVal(d.zhvi, 'usd'), fmtVal(b.median_zhvi, 'usd')],
        ['Peak-to-Current', 'Derived', fmtVal(d.peak_to_current_pct, 'pct_signed'), fmtVal(b.median_peak_to_current_pct, 'pct_signed')],
        ['Zillow 12M Forecast', 'ZHVF', fmtVal(d.zhvf_12m_pct, 'pct_signed'), '—'],
        ['Median List Price', 'Realtor', fmtVal(d.median_list_price, 'usd_k'), '—'],
        ['Listing $/SqFt', 'Realtor', fmtVal(d.list_ppsf, 'usd_int'), '—'],
        ['Closed Sale Price', 'Zillow', fmtVal(d.median_sale_price, 'usd_k'), '—'],
        ['Sale-to-List Ratio', 'Zillow', fmtVal(d.sale_to_list_pct, 'pct'), '—'],
        ['Price / Income', 'Derived', fmtVal(d.price_to_income, 'ratio'), fmtVal(b.median_price_to_income, 'ratio')],
        ['Median Income', 'ACS', fmtVal(d.median_income, 'usd_k'), '—'],
        ['Population (2024 ACS)', 'ACS', fmtVal(d.population, 'int'), '—'],
        ['Pop Growth (2020→24)', 'Census', fmtVal(d.pop_growth_pct, 'pct_signed'), '—'],
        ['Vacancy Rate', 'ACS', fmtVal(d.vacancy_rate_pct, 'pct'), '—'],
        ['Owner-Occupied Share', 'ACS', fmtVal(d.owner_occ_pct, 'pct'), '—'],
      ],
    },
  ];

  document.getElementById('detail-metrics-list').innerHTML = groups.map(g => `
    <div class="dt-group-title">${g.title}</div>
    ${g.rows.map(r => `<div class="dt-row"><span class="dt-lbl">${r[0]} <span class="dt-src">${r[1]}</span></span><span class="dt-vals"><span>${r[2]}</span><span>${r[3]}</span></span></div>`).join('')}
  `).join('');
}

function selectIsd(gid, flyTo = false) {
  if (state.mapMode !== 'isd') setMapMode('isd');
  const prev = state.selectedIsd;
  state.selectedIsd = gid; state.selectedZip = null; state.selectedCounty = null;

  if (prev && layerByIsd.has(prev)) layerByIsd.get(prev).setStyle(getIsdPolygonStyle(prev));
  const layer = layerByIsd.get(gid);
  if (layer) {
    layer.setStyle(getIsdPolygonStyle(gid));
    layer.bringToFront();
    if (flyTo) map.fitBounds(layer.getBounds(), { maxZoom: 11, paddingTopLeft: [340, 80], paddingBottomRight: [450, 70] });
  }

  openRightDrawer();
  document.getElementById('chart-tabs').classList.add('hidden');
  document.getElementById('chart-controls-row').classList.add('hidden');
  document.getElementById('btn-drawer-pin').classList.add('hidden');
  document.getElementById('btn-drawer-analyze').classList.add('hidden');
  renderScreener();
  renderIsdDrawer(gid);
}

function renderIsdDrawer(gid) {
  const isd = state.summary.isds?.[gid];
  if (!isd) return;
  const lv = calcLiveMetrics(isd);
  const izips = (isd.zips || []).map(z => state.summary.zips[z]).filter(Boolean);

  document.getElementById('d-zip').textContent = isd.short_name;
  document.getElementById('d-dist').textContent = `${isd.zip_count} ZIPs`;
  document.getElementById('d-location').textContent = `${isd.state} · Pop ${fmtVal(isd.population, 'int')} · Income ${fmtVal(isd.median_income, 'usd_k')}`;

  document.getElementById('hc-lbl-1').textContent = 'ISD Med Value';
  document.getElementById('d-zhvi').textContent = fmtVal(isd.zhvi, 'usd');
  const pkCls = (isd.peak_to_current_pct ?? 0) < -1 ? 'neg' : 'pos';
  document.getElementById('d-zhvi-sub').innerHTML = `<span class="${pkCls}">${fmtVal(isd.peak_to_current_pct, 'pct_signed')}</span> off peak<br/>YoY ${fmtVal(isd.zhvi_yoy_pct, 'pct_signed')}`;

  document.getElementById('hc-lbl-2').textContent = 'ISD Inventory';
  document.getElementById('d-inv').textContent = fmtVal(isd.active_listings, 'int');
  const iCls = (isd.inv_vs_2019_pct ?? 0) > 15 ? 'neg' : 'pos';
  document.getElementById('d-inv-sub').innerHTML = `<span class="${iCls}">${fmtVal(isd.inv_vs_2019_pct, 'pct_signed')}</span> vs '19<br/>DOM ${fmtVal(isd.median_dom, 'days')}`;

  document.getElementById('hc-lbl-3').textContent = 'Cuts · Yield';
  document.getElementById('d-dom').textContent = fmtVal(isd.price_cut_pct, 'pct');
  document.getElementById('d-cuts-sub').innerHTML = `Yield ${fmtVal(isd.gross_rent_yield_pct, 'pct')}<br/>P/Inc ${fmtVal(isd.price_to_income, 'ratio')}`;

  document.getElementById('hc-lbl-4').textContent = 'Est. ISD PITI';
  document.getElementById('d-pti').textContent = lv.piti ? `${fmtVal(lv.piti, 'usd_int')}/mo` : '—';
  const bCls = (lv.bvrUsd ?? 0) > 400 ? 'neg' : 'pos';
  document.getElementById('d-yield-sub').innerHTML = `Buy–Rent <span class="${bCls}">${fmtVal(lv.bvrUsd, 'usd_signed')}</span><br/>Rent ${fmtVal(isd.monthly_rent, 'usd_int')}`;

  const hist = isd.zhvi_history || [];
  const dfwMap = Object.fromEntries((state.summary.dfw_history?.zhvi_median || []).filter(p => p[0] >= '2017-01'));
  const labels = hist.map(p => p[0]);
  drawChart(labels, [
    { label: `${isd.short_name} ZHVI`, data: hist.map(p => p[1]), borderColor: '#38bdf8', backgroundColor: 'rgba(56,189,248,0.12)', borderWidth: 2.2, pointRadius: 0, fill: true, tension: 0.2 },
    { label: 'DFW Median', data: labels.map(m => dfwMap[m] ?? null), borderColor: '#94a3b8', borderDash: [3, 3], borderWidth: 1.3, pointRadius: 0, tension: 0.2 },
  ], {
    x: { ticks: { color: '#94a3b8', maxTicksLimit: 7, font: { size: 10 } }, grid: { display: false } },
    y: { ticks: { color: '#94a3b8', font: { size: 10 }, callback: v => `$${Math.round(v / 1000)}k` }, grid: { color: 'rgba(148,163,184,0.1)' } },
  });
  document.getElementById('chart-footnote').textContent = 'Census TIGERweb ISDs · Zillow ZHVI (2017–present)';

  izips.sort((a, b) => (a.peak_to_current_pct ?? 99) - (b.peak_to_current_pct ?? 99));
  document.getElementById('dt-title').textContent = `ZIPs in ${isd.short_name}`;
  document.getElementById('dt-cols').innerHTML = '<span>Peak %</span><span>ZHVI</span>';
  document.getElementById('detail-metrics-list').innerHTML = izips.map(z => `
    <div class="dt-row county-zip-row" data-jump-zip="${z.zip}">
      <span class="dt-lbl"><strong>${z.zip}</strong> ${z.city} <span class="dt-src">${z.active_listings ?? 0} inv</span></span>
      <span class="dt-vals"><span class="${(z.peak_to_current_pct ?? 0) < -5 ? 'neg' : ''}">${fmtVal(z.peak_to_current_pct, 'pct_signed')}</span><span>${fmtVal(z.zhvi, 'usd_k')}</span></span>
    </div>
  `).join('');
  document.querySelectorAll('.county-zip-row').forEach(el => el.addEventListener('click', () => selectZip(el.dataset.jumpZip, true)));
}

function selectCounty(fips, flyTo = false) {
  if (state.mapMode !== 'county') setMapMode('county');
  const prev = state.selectedCounty;
  state.selectedCounty = fips; state.selectedZip = null; state.selectedIsd = null;

  if (prev && layerByCounty.has(prev)) layerByCounty.get(prev).setStyle(getCountyPolygonStyle(prev));
  const layer = layerByCounty.get(fips);
  if (layer) {
    layer.setStyle(getCountyPolygonStyle(fips));
    layer.bringToFront();
    if (flyTo) map.fitBounds(layer.getBounds(), { maxZoom: 10, paddingTopLeft: [340, 80], paddingBottomRight: [450, 70] });
  }

  openRightDrawer();
  document.getElementById('chart-tabs').classList.add('hidden');
  document.getElementById('chart-controls-row').classList.add('hidden');
  document.getElementById('btn-drawer-pin').classList.add('hidden');
  document.getElementById('btn-drawer-analyze').classList.add('hidden');
  renderScreener();
  renderCountyDrawer(fips);
}

function renderCountyDrawer(fips) {
  const c = state.summary.counties[fips];
  if (!c) return;
  const countyZips = Object.values(state.summary.zips).filter(z => z.county_fips === fips);

  document.getElementById('d-zip').textContent = c.name;
  document.getElementById('d-dist').textContent = c.state;
  document.getElementById('d-location').textContent = `Pop ${fmtVal(c.pop_2020, 'int')} · ${countyZips.length} ZIPs`;

  document.getElementById('hc-lbl-1').textContent = 'SF Permits YTD';
  document.getElementById('d-zhvi').textContent = fmtVal(c.sf_permits_ytd, 'int');
  const sfCls = (c.sf_permits_yoy_pct ?? 0) > 10 ? 'neg' : (c.sf_permits_yoy_pct ?? 0) < -10 ? 'pos' : '';
  document.getElementById('d-zhvi-sub').innerHTML = `YoY <span class="${sfCls}">${fmtVal(c.sf_permits_yoy_pct, 'pct_signed')}</span><br/>Prior yr ${fmtVal(c.sf_permits_prev_ann, 'int')}`;

  document.getElementById('hc-lbl-2').textContent = 'Total Permits';
  document.getElementById('d-inv').textContent = fmtVal(c.total_permits_ytd, 'int');
  document.getElementById('d-inv-sub').innerHTML = `MF ${fmtVal(c.mf_permits_ytd, 'int')}<br/>${fmtVal(c.permits_per_1k_pop, 'num1')} / 1k pop`;

  document.getElementById('hc-lbl-3').textContent = 'BLS Unemp';
  document.getElementById('d-dom').textContent = fmtVal(c.unemp_rate_pct, 'pct');
  const uCls = (c.unemp_yoy_pp ?? 0) > 0.2 ? 'neg' : (c.unemp_yoy_pp ?? 0) < -0.2 ? 'pos' : '';
  document.getElementById('d-cuts-sub').innerHTML = `YoY <span class="${uCls}">${fmtVal(c.unemp_yoy_pp, 'pp_signed')}</span><br/>DFW med ${fmtVal(state.summary.benchmarks.median_county_unemp_pct, 'pct')}`;

  const medZhvi = median(countyZips.map(z => z.zhvi).filter(v => v !== null));
  const medPk = median(countyZips.map(z => z.peak_to_current_pct).filter(v => v !== null));
  const totInv = countyZips.reduce((s, z) => s + (z.active_listings || 0), 0);
  document.getElementById('hc-lbl-4').textContent = 'Housing Med';
  document.getElementById('d-pti').textContent = fmtVal(medZhvi, 'usd_k');
  document.getElementById('d-yield-sub').innerHTML = `Peak ${fmtVal(medPk, 'pct_signed')}<br/>${fmtVal(totInv, 'int')} active`;

  renderCountyUnempChart(c);

  countyZips.sort((a, b) => (a.peak_to_current_pct ?? 99) - (b.peak_to_current_pct ?? 99));
  document.getElementById('dt-title').textContent = `ZIPs in ${c.name}`;
  document.getElementById('dt-cols').innerHTML = '<span>Peak %</span><span>ZHVI</span>';
  document.getElementById('detail-metrics-list').innerHTML = countyZips.map(z => `
    <div class="dt-row county-zip-row" data-jump-zip="${z.zip}">
      <span class="dt-lbl"><strong>${z.zip}</strong> ${z.city} <span class="dt-src">${z.active_listings ?? 0} inv</span></span>
      <span class="dt-vals"><span class="${(z.peak_to_current_pct ?? 0) < -5 ? 'neg' : ''}">${fmtVal(z.peak_to_current_pct, 'pct_signed')}</span><span>${fmtVal(z.zhvi, 'usd_k')}</span></span>
    </div>
  `).join('');
  document.querySelectorAll('.county-zip-row').forEach(el => el.addEventListener('click', () => selectZip(el.dataset.jumpZip, true)));
}

function renderCountyUnempChart(c) {
  const hist = c.unemp_history || [];
  drawChart(hist.map(p => p[0]), [{
    label: `${c.name} Unemp %`,
    data: hist.map(p => p[1]),
    borderColor: '#fb7185',
    backgroundColor: 'rgba(251, 113, 133, 0.14)',
    borderWidth: 2.2,
    pointRadius: 1.5,
    fill: true,
    tension: 0.2,
  }], {
    x: { ticks: { color: '#94a3b8', maxTicksLimit: 7, font: { size: 10 } }, grid: { display: false } },
    y: { ticks: { color: '#94a3b8', font: { size: 10 }, callback: v => `${Number(v).toFixed(1)}%` }, grid: { color: 'rgba(148,163,184,0.1)' } },
  });
  document.getElementById('chart-footnote').textContent = `BLS LAUS Monthly Unemployment (2024–${c.unemp_month || ''}) · Census BPS`;
}

// ---------------------------------------------------------------------------
// Charts (ZIP)
// ---------------------------------------------------------------------------
function cutoffMonth(years) {
  if (!years || years <= 0) return '1999-01';
  const now = new Date();
  return `${now.getFullYear() - years}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function renderZipChart() {
  const hist = state.selectedHistory;
  const d = state.summary.zips[state.selectedZip];
  if (!d) return;

  if (state.chartTab === 'macro') {
    const c = state.summary.counties?.[d.county_fips];
    if (c) renderCountyUnempChart(c);
    return;
  }
  if (!hist) return;

  const minM = cutoffMonth(state.chartYears);
  const dfwH = state.summary.dfw_history || {};
  const monthsSet = new Set();
  const baseGrid = 'rgba(148,163,184,0.1)';
  const tickColor = '#94a3b8';
  let datasets = [], scales = {}, footnote = '';

  if (state.chartTab === 'values') {
    const zhviMap = Object.fromEntries(hist.zhvi.filter(p => p[0] >= minM));
    const listMap = Object.fromEntries(hist.realtor.filter(p => p[0] >= minM && p[2] !== null).map(p => [p[0], p[2]]));
    const saleMap = Object.fromEntries(hist.sale_price.filter(p => p[0] >= minM));
    const dfwMap = Object.fromEntries((dfwH.zhvi_median || []).filter(p => p[0] >= minM));
    [zhviMap, listMap, saleMap].forEach(mp => Object.keys(mp).forEach(k => monthsSet.add(k)));
    const labels = [...monthsSet].sort();
    datasets.push({ label: `${d.zip} ZHVI`, data: labels.map(m => zhviMap[m] ?? null), borderColor: '#38bdf8', backgroundColor: 'rgba(56,189,248,0.11)', borderWidth: 2.2, pointRadius: 0, fill: true, tension: 0.2, spanGaps: true });
    if (Object.keys(listMap).length) datasets.push({ label: 'List', data: labels.map(m => listMap[m] ?? null), borderColor: '#fbbf24', borderWidth: 1.4, pointRadius: 0, borderDash: [4, 3], tension: 0.15, spanGaps: true });
    if (Object.keys(saleMap).length) datasets.push({ label: 'Closed', data: labels.map(m => saleMap[m] ?? null), borderColor: '#34d399', borderWidth: 1.5, pointRadius: 0, tension: 0.15, spanGaps: true });
    if (state.showDfwOverlay) datasets.push({ label: 'DFW Med', data: labels.map(m => dfwMap[m] ?? null), borderColor: '#94a3b8', borderWidth: 1.2, borderDash: [2, 3], pointRadius: 0, tension: 0.2, spanGaps: true });
    scales = { x: { ticks: { color: tickColor, maxTicksLimit: 7, font: { size: 10 } }, grid: { display: false } }, y: { ticks: { color: tickColor, font: { size: 10 }, callback: v => `$${Math.round(v / 1000)}k` }, grid: { color: baseGrid } } };
    footnote = 'Zillow ZHVI (2000+) · Realtor.com List · Zillow Closed Sales';
    drawChart(labels, datasets, scales);
  } else if (state.chartTab === 'supply') {
    const rdc = hist.realtor.filter(p => p[0] >= minM);
    const labels = rdc.map(p => p[0]);
    datasets.push({ label: 'Active Inv', data: rdc.map(p => p[1]), borderColor: '#fb7185', backgroundColor: 'rgba(251,113,133,0.14)', borderWidth: 2.2, pointRadius: 0, fill: true, tension: 0.2, spanGaps: true });
    if (rdc.some(p => p[5] !== null)) datasets.push({ label: 'New / Mo', data: rdc.map(p => p[5]), borderColor: '#38bdf8', borderWidth: 1.4, pointRadius: 0, tension: 0.2, spanGaps: true });
    if (d.inv_2019_base !== null) datasets.push({ label: `2019 Base (${Math.round(d.inv_2019_base)})`, data: labels.map(() => d.inv_2019_base), borderColor: '#94a3b8', borderDash: [5, 4], borderWidth: 1.2, pointRadius: 0 });
    scales = { x: { ticks: { color: tickColor, maxTicksLimit: 7, font: { size: 10 } }, grid: { display: false } }, y: { ticks: { color: tickColor, font: { size: 10 } }, grid: { color: baseGrid }, beginAtZero: true } };
    footnote = 'Realtor.com Economic Research (Jul 2016–present)';
    drawChart(labels, datasets, scales);
  } else if (state.chartTab === 'softness') {
    const rdc = hist.realtor.filter(p => p[0] >= minM);
    const labels = rdc.map(p => p[0]);
    const dfwDom = Object.fromEntries((dfwH.dom_median || []).filter(p => p[0] >= minM));
    datasets.push({ label: 'DOM (d)', data: rdc.map(p => p[3]), borderColor: '#fbbf24', borderWidth: 2, pointRadius: 0, yAxisID: 'y', tension: 0.2, spanGaps: true });
    datasets.push({ label: 'Cuts (%)', data: rdc.map(p => p[4]), borderColor: '#fb7185', backgroundColor: 'rgba(251,113,133,0.12)', borderWidth: 1.8, pointRadius: 0, fill: true, yAxisID: 'y1', tension: 0.2, spanGaps: true });
    if (state.showDfwOverlay) datasets.push({ label: 'DFW DOM', data: labels.map(m => dfwDom[m] ?? null), borderColor: '#94a3b8', borderDash: [3, 3], borderWidth: 1.2, pointRadius: 0, yAxisID: 'y', spanGaps: true });
    scales = { x: { ticks: { color: tickColor, maxTicksLimit: 7, font: { size: 10 } }, grid: { display: false } }, y: { position: 'left', ticks: { color: '#fbbf24', font: { size: 10 }, callback: v => `${v}d` }, grid: { color: baseGrid } }, y1: { position: 'right', ticks: { color: '#fb7185', font: { size: 10 }, callback: v => `${v}%` }, grid: { drawOnChartArea: false } } };
    footnote = 'Realtor.com · Left = Median DOM · Right = % Listings Cut';
    drawChart(labels, datasets, scales);
  } else if (state.chartTab === 'rents') {
    const zoriMap = Object.fromEntries(hist.zori.filter(p => p[0] >= minM));
    const stlMap = Object.fromEntries(hist.sale_to_list.filter(p => p[0] >= minM));
    [zoriMap, stlMap].forEach(mp => Object.keys(mp).forEach(k => monthsSet.add(k)));
    const labels = [...monthsSet].sort();
    if (Object.keys(zoriMap).length) datasets.push({ label: 'Rent (ZORI)', data: labels.map(m => zoriMap[m] ?? null), borderColor: '#34d399', backgroundColor: 'rgba(52,211,153,0.12)', borderWidth: 2, pointRadius: 0, fill: true, yAxisID: 'y', tension: 0.2, spanGaps: true });
    if (Object.keys(stlMap).length) datasets.push({ label: 'Sale/List %', data: labels.map(m => stlMap[m] ?? null), borderColor: '#38bdf8', borderWidth: 1.8, pointRadius: 0, yAxisID: 'y1', tension: 0.2, spanGaps: true });
    scales = { x: { ticks: { color: tickColor, maxTicksLimit: 7, font: { size: 10 } }, grid: { display: false } }, y: { position: 'left', ticks: { color: '#34d399', font: { size: 10 }, callback: v => `$${v}` }, grid: { color: baseGrid } }, y1: { position: 'right', ticks: { color: '#38bdf8', font: { size: 10 }, callback: v => `${v}%` }, grid: { drawOnChartArea: false } } };
    footnote = datasets.length ? 'Zillow ZORI & Mean Sale-to-List Ratio' : 'No monthly ZORI/Sale-to-List series for this lower-volume ZIP.';
    drawChart(labels, datasets, scales);
  }
  document.getElementById('chart-footnote').textContent = footnote;
}

function drawChart(labels, datasets, scales) {
  const ctx = document.getElementById('zip-chart').getContext('2d');
  if (zipChart) zipChart.destroy();
  zipChart = new Chart(ctx, {
    type: 'line',
    data: { labels, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 180 },
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: true, position: 'top', labels: { color: '#cbd5e1', boxWidth: 10, boxHeight: 2, font: { size: 10 }, padding: 7 } },
        tooltip: { backgroundColor: 'rgba(11,17,28,0.95)', borderColor: '#24334b', borderWidth: 1, titleColor: '#fff', bodyColor: '#e2e8f0', padding: 8 },
      },
      scales,
    },
  });
}

// ---------------------------------------------------------------------------
// In-App Refresh & Weekly Schedule Status
// ---------------------------------------------------------------------------
async function checkRefreshStatus() {
  const btn = document.getElementById('btn-refresh-now');
  try {
    const resp = await fetch('/api/refresh-status');
    if (!resp.ok) {
      // Static cloud host (e.g., GitHub Pages) — hide local refresh trigger cleanly
      if (btn) btn.classList.add('hidden');
      return;
    }
    const st = await resp.json();
    const dot = document.getElementById('refresh-dot');
    const toast = document.getElementById('refresh-toast');

    if (st.running) {
      dot.className = 'status-dot busy';
      toast.classList.remove('hidden');
      document.getElementById('rt-title').textContent = 'Refreshing live DFW datasets...';
      document.getElementById('rt-sub').textContent = st.progress || 'Working...';
      if (!refreshPollTimer) refreshPollTimer = setInterval(pollRefreshUntilDone, 2000);
    } else {
      dot.className = st.last_run?.status === 'failed' ? 'status-dot err' : 'status-dot';
      const lastStr = st.last_run ? `Last run: ${st.last_run.finished_at} (${st.last_run.status})` : `Updated: ${st.summary_updated_at || '—'}`;
      btn.title = `${lastStr} · ${st.schedule_label} · Click to refresh now`;
    }
  } catch {
    if (btn) btn.classList.add('hidden');
  }
}

async function triggerManualRefresh() {
  try {
    const resp = await fetch('/api/refresh', { method: 'POST' });
    if (!resp.ok) throw new Error('Refresh endpoint unavailable');
    const st = await resp.json();
    document.getElementById('refresh-dot').className = 'status-dot busy';
    document.getElementById('refresh-toast').classList.remove('hidden');
    document.getElementById('rt-title').textContent = 'Refreshing live DFW datasets...';
    document.getElementById('rt-sub').textContent = st.progress || 'Starting...';
    if (!refreshPollTimer) refreshPollTimer = setInterval(pollRefreshUntilDone, 2000);
  } catch (e) {
    alert(`Could not start refresh: ${e.message}`);
  }
}

async function pollRefreshUntilDone() {
  try {
    const resp = await fetch('/api/refresh-status');
    if (!resp.ok) return;
    const st = await resp.json();
    document.getElementById('rt-sub').textContent = st.progress || 'Working...';
    if (!st.running) {
      clearInterval(refreshPollTimer);
      refreshPollTimer = null;
      document.getElementById('refresh-toast').classList.add('hidden');
      await checkRefreshStatus();
      if (!st.last_error) {
        const sumResp = await fetch('data/summary.json');
        if (sumResp.ok) {
          state.summary = await sumResp.json();
          state.zipCache.clear();
          state.timeline = null;
          state.liveRate = Number(state.summary.meta.mortgage_30y_rate || state.liveRate);
          renderHeaderKPIs();
          updateMapAndScreener();
          if (state.selectedZip) selectZip(state.selectedZip, false);
        }
      }
    }
  } catch {}
}

// ---------------------------------------------------------------------------
// Events, Toggles & Keyboard Shortcuts
// ---------------------------------------------------------------------------
function onStressChange() {
  updateStressSummaryPill();
  renderHeaderKPIs();
  updateMapAndScreener();
  if (state.selectedZip) renderZipDrawerSummary(state.selectedZip);
  if (state.selectedIsd) renderIsdDrawer(state.selectedIsd);
}

function onCustomFilterChange() {
  state.activePreset = 'custom';
  document.querySelectorAll('#preset-chips button').forEach(b => b.classList.remove('active'));
  updateFilterBadge();
  updateMapAndScreener();
}

function bindEvents() {
  // Mode switcher
  document.querySelectorAll('#mode-switch button').forEach(btn => btn.addEventListener('click', () => setMapMode(btn.dataset.mode)));

  // Left rail collapse / expand
  document.getElementById('btn-collapse-rail').addEventListener('click', () => {
    document.getElementById('left-rail').classList.add('collapsed');
    document.getElementById('btn-expand-rail').classList.remove('hidden');
  });
  document.getElementById('btn-expand-rail').addEventListener('click', () => {
    document.getElementById('left-rail').classList.remove('collapsed');
    document.getElementById('btn-expand-rail').classList.add('hidden');
  });

  // Metric select & info toggle
  document.getElementById('metric-select').addEventListener('change', e => {
    if (state.mapMode === 'zip') { state.activeZipMetric = e.target.value; state.sortDir = ZIP_METRIC_MAP[state.activeZipMetric].defaultSort || 'desc'; }
    else if (state.mapMode === 'isd') { state.activeIsdMetric = e.target.value; state.sortDir = ISD_METRIC_MAP[state.activeIsdMetric].defaultSort || 'desc'; }
    else { state.activeCountyMetric = e.target.value; state.sortDir = COUNTY_METRIC_MAP[state.activeCountyMetric].defaultSort || 'desc'; }
    updateMapAndScreener();
  });
  document.getElementById('btn-metric-info').addEventListener('click', () => {
    document.getElementById('metric-info-pop').classList.toggle('hidden');
  });

  // Compact Toggle Bar (mutually exclusive sub-drawers)
  document.getElementById('btn-toggle-stress').addEventListener('click', () => {
    const sp = document.getElementById('stress-panel');
    const willOpen = sp.classList.contains('hidden');
    document.getElementById('filters-panel').classList.add('hidden');
    sp.classList.toggle('hidden', !willOpen);
    updateStressSummaryPill();
    updateFilterBadge();
  });
  document.getElementById('btn-toggle-filters').addEventListener('click', () => {
    const fp = document.getElementById('filters-panel');
    const willOpen = fp.classList.contains('hidden');
    document.getElementById('stress-panel').classList.add('hidden');
    fp.classList.toggle('hidden', !willOpen);
    updateStressSummaryPill();
    updateFilterBadge();
  });
  document.getElementById('btn-toggle-roads').addEventListener('click', e => {
    state.showRoads = !state.showRoads;
    e.currentTarget.classList.toggle('active', state.showRoads);
    if (!roadsLayer) return;
    if (state.showRoads) roadsLayer.addTo(map);
    else map.removeLayer(roadsLayer);
  });
  document.getElementById('btn-toggle-rings').addEventListener('click', e => {
    state.showRings = !state.showRings;
    e.currentTarget.classList.toggle('active', state.showRings);
    if (state.showRings) ringLayer.addTo(map);
    else ringLayer.removeFrom(map);
  });
  document.getElementById('btn-toggle-isds').addEventListener('click', e => {
    state.showIsdOutlines = !state.showIsdOutlines;
    e.currentTarget.classList.toggle('active', state.showIsdOutlines);
    if (!isdOutlineLayer) return;
    if (state.showIsdOutlines && state.mapMode === 'zip') isdOutlineLayer.addTo(map);
    else if (map.hasLayer(isdOutlineLayer)) map.removeLayer(isdOutlineLayer);
  });

  // Stress-Test Controls
  document.getElementById('stress-rate').addEventListener('input', e => { state.stressRate = Number(e.target.value); onStressChange(); });
  document.getElementById('stress-ins').addEventListener('input', e => { state.stressInsPct = Number(e.target.value); onStressChange(); });
  document.querySelectorAll('#stress-down-pills button').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#stress-down-pills button').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.stressDownPct = Number(btn.dataset.down);
      onStressChange();
    });
  });
  document.querySelectorAll('#homestead-pills button').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#homestead-pills button').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.txHomestead = btn.dataset.hs === '1';
      onStressChange();
    });
  });
  document.getElementById('btn-reset-stress').addEventListener('click', () => {
    state.stressRate = state.liveRate; state.stressDownPct = 20; state.stressInsPct = 1.0; state.txHomestead = true;
    document.getElementById('stress-rate').value = state.liveRate;
    document.getElementById('stress-ins').value = '1.0';
    document.querySelectorAll('#stress-down-pills button').forEach(b => b.classList.toggle('active', b.dataset.down === '20'));
    document.querySelectorAll('#homestead-pills button').forEach(b => b.classList.toggle('active', b.dataset.hs === '1'));
    onStressChange();
  });

  // Presets & Multi-Filters
  document.querySelectorAll('#preset-chips button').forEach(btn => btn.addEventListener('click', () => applyPreset(btn.dataset.preset)));
  document.getElementById('btn-reset-filters').addEventListener('click', () => applyPreset('all'));
  document.getElementById('corridor-filter').addEventListener('change', e => { state.corridorFilter = e.target.value; onCustomFilterChange(); });
  document.getElementById('radius-slider').addEventListener('input', e => { state.maxRadius = Number(e.target.value); document.getElementById('radius-label').textContent = `${state.maxRadius} mi`; onCustomFilterChange(); });
  document.querySelectorAll('#state-pills button').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#state-pills button').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.stateFilter = btn.dataset.st;
      onCustomFilterChange();
    });
  });
  document.querySelectorAll('#inv-pills button').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#inv-pills button').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.minInv = Number(btn.dataset.inv);
      onCustomFilterChange();
    });
  });
  document.getElementById('flt-max-zhvi').addEventListener('change', e => { state.maxZhvi = Number(e.target.value); onCustomFilterChange(); });
  document.getElementById('flt-min-zhvi').addEventListener('change', e => { state.minZhvi = Number(e.target.value); onCustomFilterChange(); });
  document.getElementById('flt-max-peak').addEventListener('change', e => { state.maxPeak = e.target.value === '' ? null : Number(e.target.value); onCustomFilterChange(); });
  document.getElementById('flt-min-inv19').addEventListener('change', e => { state.minInv19 = e.target.value === '' ? null : Number(e.target.value); onCustomFilterChange(); });
  document.getElementById('flt-min-cuts').addEventListener('change', e => { state.minCuts = Number(e.target.value); onCustomFilterChange(); });
  document.getElementById('flt-min-yield').addEventListener('change', e => { state.minYield = Number(e.target.value); onCustomFilterChange(); });

  // Screener & Map Controls
  document.getElementById('btn-export-csv').addEventListener('click', exportFilteredCsv);
  document.getElementById('sort-desc').addEventListener('click', () => { state.sortDir = 'desc'; renderScreener(); });
  document.getElementById('sort-asc').addEventListener('click', () => { state.sortDir = 'asc'; renderScreener(); });
  document.getElementById('btn-zoom-in').addEventListener('click', () => map.zoomIn());
  document.getElementById('btn-zoom-out').addEventListener('click', () => map.zoomOut());
  document.getElementById('btn-reset-view').addEventListener('click', () => map.setView([32.82, -96.80], 9));

  // Time-Machine
  document.getElementById('btn-time-toggle').addEventListener('click', toggleTimeMachine);
  document.getElementById('ts-close').addEventListener('click', closeTimeMachine);
  document.getElementById('ts-play').addEventListener('click', toggleTimePlayback);
  document.getElementById('ts-speed').addEventListener('change', () => { if (state.timeTimer) { stopTimePlayback(); toggleTimePlayback(); } });
  document.getElementById('ts-latest').addEventListener('click', () => {
    if (!state.timeline) return;
    stopTimePlayback();
    state.timeIdx = state.timeline.months.length - 1;
    document.getElementById('ts-slider').value = String(state.timeIdx);
    document.getElementById('ts-month-lbl').textContent = state.timeline.months[state.timeIdx];
    updateMapAndScreener();
  });
  document.getElementById('ts-slider').addEventListener('input', e => {
    stopTimePlayback();
    state.timeIdx = Number(e.target.value);
    document.getElementById('ts-month-lbl').textContent = state.timeline.months[state.timeIdx];
    layerByZip.forEach((layer, z) => layer.setStyle(getZipPolygonStyle(z)));
    updateLegend();
  });
  document.getElementById('ts-switch-yoy').addEventListener('click', () => { state.activeZipMetric = 'zhvi_yoy_pct'; populateMetricDropdown(); updateMapAndScreener(); });
  document.getElementById('ts-switch-inv19').addEventListener('click', () => { state.activeZipMetric = 'inv_vs_2019_pct'; populateMetricDropdown(); updateMapAndScreener(); });

  // Drawer controls
  document.getElementById('btn-drawer-pin').addEventListener('click', () => toggleWatchlistZip(state.selectedZip));
  document.getElementById('btn-drawer-analyze').addEventListener('click', () => { if (window.DFWTools && state.selectedZip) window.DFWTools.openAnalyzerForZip(state.selectedZip); });
  document.getElementById('btn-close-drawer').addEventListener('click', closeRightDrawer);

  document.querySelectorAll('#chart-tabs button').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#chart-tabs button').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.chartTab = btn.dataset.tab;
      renderZipChart();
    });
  });
  document.querySelectorAll('#tf-pills button').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#tf-pills button').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.chartYears = Number(btn.dataset.years);
      renderZipChart();
    });
  });
  document.getElementById('btn-dfw-overlay').addEventListener('click', e => {
    state.showDfwOverlay = !state.showDfwOverlay;
    e.currentTarget.classList.toggle('active', state.showDfwOverlay);
    renderZipChart();
  });

  // Refresh & Modals
  document.getElementById('btn-refresh-now').addEventListener('click', triggerManualRefresh);
  document.getElementById('btn-methodology').addEventListener('click', () => document.getElementById('modal-backdrop').classList.remove('hidden'));
  document.querySelectorAll('[data-close-modal]').forEach(btn => btn.addEventListener('click', () => document.getElementById(btn.dataset.closeModal).classList.add('hidden')));
  document.querySelectorAll('.modal-backdrop').forEach(bd => bd.addEventListener('click', e => { if (e.target === bd) bd.classList.add('hidden'); }));

  // Search box
  const input = document.getElementById('zip-search');
  const drop = document.getElementById('search-results');
  input.addEventListener('input', () => {
    if (input.value.startsWith('/')) input.value = input.value.replace(/^\/+/, '');
    const q = input.value.trim().toLowerCase();
    if (!q || !state.summary) { drop.classList.add('hidden'); return; }

    const isdMatches = Object.values(state.summary.isds || {}).filter(i => i.short_name.toLowerCase().includes(q) || i.name.toLowerCase().includes(q)).slice(0, 3);
    const countyMatches = Object.values(state.summary.counties || {}).filter(c => c.name.toLowerCase().includes(q)).slice(0, 2);
    const m = ZIP_METRIC_MAP[state.activeZipMetric];
    const zipMatches = Object.values(state.summary.zips)
      .filter(d => d.zip.includes(q) || (d.city && d.city.toLowerCase().includes(q)) || (d.county && d.county.toLowerCase().includes(q)) || (d.isd_name && d.isd_name.toLowerCase().includes(q)))
      .sort((a, b) => (a.zip.startsWith(q) ? -1 : 1) - (b.zip.startsWith(q) ? -1 : 1) || a.dist_mi - b.dist_mi)
      .slice(0, 9);

    if (!isdMatches.length && !countyMatches.length && !zipMatches.length) {
      drop.innerHTML = '<div class="search-item"><span class="search-item-sub">No matching ZIPs, ISDs, or counties</span></div>';
    } else {
      const iHtml = isdMatches.map(i => `<div class="search-item" data-isd="${i.geoid}"><div><div class="search-item-main">${i.short_name} <span class="dt-src">ISD</span></div><div class="search-item-sub">${i.zip_count} ZIPs · ${fmtVal(i.zhvi, 'usd_k')}</div></div><span class="search-item-val">${fmtVal(i.peak_to_current_pct, 'pct_signed')}</span></div>`).join('');
      const cHtml = countyMatches.map(c => `<div class="search-item" data-fips="${c.fips}"><div><div class="search-item-main">${c.name}, ${c.state} <span class="dt-src">County</span></div><div class="search-item-sub">SF ${fmtVal(c.sf_permits_ytd, 'int')} · Unemp ${fmtVal(c.unemp_rate_pct, 'pct')}</div></div><span class="search-item-val">${fmtVal(c.permits_per_1k_pop, 'num1')}/1k</span></div>`).join('');
      const zHtml = zipMatches.map(d => `<div class="search-item" data-zip="${d.zip}"><div><div class="search-item-main">${d.zip} · ${d.city}, ${d.state}</div><div class="search-item-sub">${d.isd_name || d.county || ''} · ${d.dist_mi} mi</div></div><span class="search-item-val">${fmtVal(getZipValue(d, m.id), m.fmt)}</span></div>`).join('');
      drop.innerHTML = iHtml + cHtml + zHtml;
      drop.querySelectorAll('.search-item[data-isd]').forEach(el => el.addEventListener('click', () => { selectIsd(el.dataset.isd, true); drop.classList.add('hidden'); input.value = ''; }));
      drop.querySelectorAll('.search-item[data-fips]').forEach(el => el.addEventListener('click', () => { selectCounty(el.dataset.fips, true); drop.classList.add('hidden'); input.value = ''; }));
      drop.querySelectorAll('.search-item[data-zip]').forEach(el => el.addEventListener('click', () => { selectZip(el.dataset.zip, true); drop.classList.add('hidden'); input.value = ''; }));
    }
    drop.classList.remove('hidden');
  });

  document.addEventListener('click', e => { if (!e.target.closest('.search-wrap')) drop.classList.add('hidden'); });

  // Global Keyboard Shortcuts (/ or Ctrl+K = search, Esc = close modal/drawer)
  document.addEventListener('keydown', e => {
    const tag = (document.activeElement?.tagName || '').toLowerCase();
    const typing = tag === 'input' || tag === 'textarea' || tag === 'select';
    if ((e.key === '/' && !typing) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
      e.preventDefault();
      e.stopPropagation();
      setTimeout(() => { input.focus(); input.select(); }, 0);
      return;
    }
    if (e.key === 'Escape') {
      const openModal = [...document.querySelectorAll('.modal-backdrop')].find(m => !m.classList.contains('hidden'));
      if (openModal) { openModal.classList.add('hidden'); return; }
      if (!drop.classList.contains('hidden')) { drop.classList.add('hidden'); input.blur(); return; }
      if (!document.getElementById('detail-drawer').classList.contains('collapsed')) { closeRightDrawer(); }
    }
  });
}

window.DFW = {
  state,
  ZIP_METRICS,
  ZIP_METRIC_MAP,
  calcMonthlyPI,
  calcLiveMetrics,
  getZipValue,
  fmtVal,
  median,
  cutoffMonth,
  loadZipHistory,
  selectZip,
  selectIsd,
  selectCounty,
  applyPreset,
  applyCorridorFromModal,
  toggleWatchlistZip,
  isWatched,
  saveWatchlist,
  renderScreener,
};

init();
