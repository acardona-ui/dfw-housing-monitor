/* DFW Housing Monitor — Compare, Deal Analyzer & Corridors Tools */

(function () {
  const CMP_COLORS = ['#38bdf8', '#fb7185', '#34d399', '#fbbf24', '#c084fc', '#fb923c'];
  let cmpChart = null;
  let cmpTab = 'zhvi_idx';
  let cmpYears = 5;
  let daHomestead = true;

  // =========================================================================
  // #1: Side-by-Side ZIP Comparison & Watchlist
  // =========================================================================
  async function openCompareModal() {
    document.getElementById('compare-backdrop').classList.remove('hidden');
    if (!DFW.state.watchlist.length && DFW.state.selectedZip) {
      DFW.state.watchlist = [DFW.state.selectedZip];
      DFW.saveWatchlist();
    }
    await renderCompareModal();
  }

  async function renderCompareModal() {
    const list = DFW.state.watchlist;
    const chipsEl = document.getElementById('cmp-chips');

    if (!list.length) {
      chipsEl.innerHTML = '<span style="color:#94a3b8;font-size:11.5px;">Pin ZIPs with ☆, search above, or click <strong>Sample Set</strong>.</span>';
      if (cmpChart) { cmpChart.destroy(); cmpChart = null; }
      document.getElementById('cmp-table').innerHTML = '<tbody><tr><td style="text-align:center;color:#64748b;padding:22px;">No ZIP codes pinned yet.</td></tr></tbody>';
      return;
    }

    chipsEl.innerHTML = list.map((z, i) => {
      const d = DFW.state.summary?.zips[z];
      const col = CMP_COLORS[i % CMP_COLORS.length];
      return `<span class="cmp-chip"><span class="cmp-chip-dot" style="background:${col}"></span><span>${z} · ${d ? d.city : ''}</span><button data-rm-zip="${z}" title="Remove">&times;</button></span>`;
    }).join('');
    chipsEl.querySelectorAll('[data-rm-zip]').forEach(btn => {
      btn.addEventListener('click', async () => { DFW.toggleWatchlistZip(btn.dataset.rmZip); await renderCompareModal(); });
    });

    const histories = await Promise.all(list.map(z => DFW.loadZipHistory(z)));
    renderCompareChart(list, histories);
    renderCompareTable(list);
  }

  function renderCompareChart(list, histories) {
    const minM = DFW.cutoffMonth(cmpYears);
    const monthsSet = new Set();
    const maps = [];

    list.forEach((z, idx) => {
      const h = histories[idx];
      const d = DFW.state.summary.zips[z];
      const mp = {};
      if (h) {
        if (cmpTab === 'zhvi_idx' || cmpTab === 'zhvi_raw') {
          const pts = h.zhvi.filter(p => p[0] >= minM);
          const base = pts.length ? pts[0][1] : null;
          pts.forEach(p => { mp[p[0]] = (cmpTab === 'zhvi_idx' && base) ? Math.round((p[1] / base) * 1000) / 10 : p[1]; });
        } else if (cmpTab === 'inv_idx') {
          const base19 = d?.inv_2019_base;
          h.realtor.filter(p => p[0] >= minM && p[1] !== null).forEach(p => { mp[p[0]] = base19 ? Math.round((p[1] / base19) * 1000) / 10 : p[1]; });
        } else if (cmpTab === 'dom') {
          h.realtor.filter(p => p[0] >= minM && p[3] !== null).forEach(p => { mp[p[0]] = p[3]; });
        } else if (cmpTab === 'cuts') {
          h.realtor.filter(p => p[0] >= minM && p[4] !== null).forEach(p => { mp[p[0]] = p[4]; });
        }
      }
      Object.keys(mp).forEach(k => monthsSet.add(k));
      maps.push(mp);
    });

    const labels = [...monthsSet].sort();
    const datasets = list.map((z, idx) => {
      const d = DFW.state.summary.zips[z];
      return {
        label: `${z} (${d ? d.city : ''})`,
        data: labels.map(m => maps[idx][m] ?? null),
        borderColor: CMP_COLORS[idx % CMP_COLORS.length],
        borderWidth: 2.2,
        pointRadius: 0,
        tension: 0.2,
        spanGaps: true,
      };
    });

    const yCb = v => cmpTab === 'zhvi_raw' ? `$${Math.round(v / 1000)}k` : cmpTab === 'dom' ? `${v}d` : cmpTab === 'cuts' ? `${v}%` : `${v}`;
    const ctx = document.getElementById('cmp-chart').getContext('2d');
    if (cmpChart) cmpChart.destroy();
    cmpChart = new Chart(ctx, {
      type: 'line',
      data: { labels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 180 },
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: true, position: 'top', labels: { color: '#cbd5e1', boxWidth: 10, boxHeight: 2, font: { size: 11 } } },
          tooltip: { backgroundColor: 'rgba(11,17,28,0.95)', borderColor: '#24334b', borderWidth: 1 },
        },
        scales: {
          x: { ticks: { color: '#94a3b8', maxTicksLimit: 8, font: { size: 10 } }, grid: { display: false } },
          y: { ticks: { color: '#94a3b8', font: { size: 10 }, callback: yCb }, grid: { color: 'rgba(148,163,184,0.1)' } },
        },
      },
    });
  }

  function renderCompareTable(list) {
    const zObjs = list.map(z => DFW.state.summary.zips[z]).filter(Boolean);
    const lives = zObjs.map(d => DFW.calcLiveMetrics(d));
    const rows = [
      ['City · ISD', d => `${d.city}, ${d.state} · ${d.isd_name || d.county || ''}`],
      ['Distance', d => `${d.dist_mi} mi`],
      ['Home Value (ZHVI)', d => DFW.fmtVal(d.zhvi, 'usd')],
      ['Peak-to-Current', d => DFW.fmtVal(d.peak_to_current_pct, 'pct_signed')],
      ['Value YoY', d => DFW.fmtVal(d.zhvi_yoy_pct, 'pct_signed')],
      ['Active Inv (vs 19)', d => `${DFW.fmtVal(d.active_listings, 'int')} (${DFW.fmtVal(d.inv_vs_2019_pct, 'pct_signed')})`],
      ['DOM · Price Cuts', d => `${DFW.fmtVal(d.median_dom, 'days')} · ${DFW.fmtVal(d.price_cut_pct, 'pct')}`],
      ['Est. Monthly PITI', (_, lv) => `${DFW.fmtVal(lv.piti, 'usd_int')}/mo`],
      ['Est. Tax (Rate)', (_, lv) => `${DFW.fmtVal(lv.tax, 'usd_int')} (${DFW.fmtVal(lv.taxRate, 'pct2')})`],
      ['Monthly Rent', d => DFW.fmtVal(d.monthly_rent, 'usd_int')],
      ['Buy–Rent Spread', (_, lv) => `${DFW.fmtVal(lv.bvrUsd, 'usd_signed')} (${DFW.fmtVal(lv.bvrPct, 'pct_signed')})`],
      ['PITI / Income', (_, lv) => DFW.fmtVal(lv.pitiToInc, 'pct')],
      ['Gross Rent Yield', d => DFW.fmtVal(d.gross_rent_yield_pct, 'pct')],
      ['Median Income', d => DFW.fmtVal(d.median_income, 'usd_k')],
      ['County Permits / 1k', d => DFW.fmtVal(d.county_permits_per_1k, 'num1')],
      ['County Unemp (BLS)', d => DFW.fmtVal(d.county_unemp_rate_pct, 'pct')],
    ];
    const thead = `<thead><tr><th>Metric</th>${zObjs.map((d, i) => `<th><span class="cmp-chip-dot" style="display:inline-block;background:${CMP_COLORS[i % CMP_COLORS.length]};margin-right:5px;"></span>${d.zip}</th>`).join('')}</tr></thead>`;
    const tbody = `<tbody>${rows.map(([lbl, fn]) => `<tr><td>${lbl}</td>${zObjs.map((d, i) => `<td>${fn(d, lives[i])}</td>`).join('')}</tr>`).join('')}</tbody>`;
    document.getElementById('cmp-table').innerHTML = thead + tbody;
  }

  // =========================================================================
  // #2: Fair-Offer / Listing Deal Analyzer
  // =========================================================================
  function openAnalyzerForZip(zipCode) {
    const z = zipCode || DFW.state.selectedZip || '75252';
    const d = DFW.state.summary?.zips[z] || Object.values(DFW.state.summary?.zips || {})[0];
    document.getElementById('analyzer-backdrop').classList.remove('hidden');
    if (d) populateAnalyzerDefaults(d);
    recalcDealAnalyzer();
  }

  function syncDaHomesteadPills() {
    document.querySelectorAll('#da-hs-pills button').forEach(b => b.classList.toggle('active', (b.dataset.dahs === '1') === daHomestead));
  }

  function populateAnalyzerDefaults(d) {
    document.getElementById('da-zip').value = d.zip;
    document.getElementById('da-price').value = Math.round(d.median_list_price || d.zhvi || 450000);
    document.getElementById('da-sqft').value = Math.round(d.median_sqft || 2200);
    document.getElementById('da-rent').value = Math.round(d.monthly_rent || 2400);
    document.getElementById('da-rate').value = DFW.state.stressRate.toFixed(2);
    document.getElementById('da-down').value = String(DFW.state.stressDownPct);
    document.getElementById('da-ins').value = DFW.state.stressInsPct.toFixed(1);
    daHomestead = DFW.state.txHomestead;
    syncDaHomesteadPills();
  }

  function recalcDealAnalyzer() {
    const z = document.getElementById('da-zip').value.trim();
    const d = DFW.state.summary?.zips[z];
    const metaEl = document.getElementById('da-zip-meta');
    const outEl = document.getElementById('da-outputs');

    if (!d) {
      metaEl.textContent = 'Enter a 5-digit DFW 100-mi ZIP (e.g. 75252, 75078, 74701).';
      outEl.innerHTML = '<div class="da-box" style="color:#94a3b8;">Enter a valid DFW ZIP code to analyze.</div>';
      return;
    }

    metaEl.textContent = `${d.city}, ${d.state} · ${d.isd_name || d.county || ''} · ZHVI ${DFW.fmtVal(d.zhvi, 'usd_k')}`;

    const ask = Math.max(50000, Number(document.getElementById('da-price').value) || 0);
    const sqft = Math.max(300, Number(document.getElementById('da-sqft').value) || 1);
    const hoa = Math.max(0, Number(document.getElementById('da-hoa').value) || 0);
    const rent = Math.max(0, Number(document.getElementById('da-rent').value) || 0);
    const rate = Math.max(0.5, Number(document.getElementById('da-rate').value) || 7.0);
    const downPct = Math.min(95, Math.max(0, Number(document.getElementById('da-down').value) || 20));
    const insPct = Math.max(0, Number(document.getElementById('da-ins').value) || 1.0);

    const askPpsf = ask / sqft;
    const zipPpsf = d.list_ppsf;
    const ppsfDiffPct = zipPpsf ? ((askPpsf - zipPpsf) / zipPpsf) * 100 : null;

    const stlPct = d.sale_to_list_pct ?? 97.5;
    const compAnchor = Math.round((ask * (stlPct / 100)) / 500) * 500;

    let extraDiscPct = 0;
    const drivers = [];
    if ((d.median_dom ?? 0) > 60) { const pts = Math.min(2.5, ((d.median_dom - 60) / 25)); extraDiscPct += pts; drivers.push(`DOM ${Math.round(d.median_dom)}d (-${pts.toFixed(1)}%)`); }
    if ((d.price_cut_pct ?? 0) > 18) { const pts = Math.min(2.5, ((d.price_cut_pct - 18) / 8)); extraDiscPct += pts; drivers.push(`Cuts ${d.price_cut_pct.toFixed(1)}% (-${pts.toFixed(1)}%)`); }
    if ((d.inv_vs_2019_pct ?? 0) > 25) { const pts = Math.min(2.5, ((d.inv_vs_2019_pct - 25) / 60)); extraDiscPct += pts; drivers.push(`Inv +${d.inv_vs_2019_pct.toFixed(0)}% (-${pts.toFixed(1)}%)`); }
    if ((d.peak_to_current_pct ?? 0) <= -8) { const pts = Math.min(1.5, (Math.abs(d.peak_to_current_pct) - 8) * 0.15); extraDiscPct += pts; drivers.push(`Peak ${d.peak_to_current_pct.toFixed(1)}% (-${pts.toFixed(1)}%)`); }
    extraDiscPct = Math.min(8.5, extraDiscPct);
    const totalDiscPct = (100 - stlPct) + extraDiscPct;
    const leverageOffer = Math.round((ask * (1 - totalDiscPct / 100)) / 500) * 500;

    const piMo = DFW.calcMonthlyPI(ask, rate, downPct);
    let taxMo = 0, effTaxPct = 0;
    if (d.state === 'OK') {
      effTaxPct = d.est_eff_tax_rate_pct ?? 0.85;
      taxMo = (ask * (effTaxPct / 100)) / 12;
    } else {
      const nomPct = d.est_nom_tax_rate_pct ?? 2.00;
      if (daHomestead) {
        const schoolR = Math.min(1.15, nomPct * 0.55);
        const nonSchoolR = nomPct - schoolR;
        const annTax = Math.max(0, ask - 140000) * (schoolR / 100) + ask * (nonSchoolR / 100);
        effTaxPct = (annTax / ask) * 100;
        taxMo = annTax / 12;
      } else {
        effTaxPct = nomPct;
        taxMo = (ask * (nomPct / 100)) / 12;
      }
    }
    const insMo = (ask * (insPct / 100)) / 12;
    const totalOutflow = piMo + taxMo + insMo + hoa;
    const bvrUsd = rent > 0 ? totalOutflow - rent : null;

    const opexMo = taxMo + insMo + hoa + (rent * 0.13);
    const noiAnnual = (rent - opexMo) * 12;
    const capRate = ask > 0 ? (noiAnnual / ask) * 100 : 0;
    const netCashFlowMo = rent - (piMo + opexMo);
    const cashIn = ask * (downPct / 100) + ask * 0.03;
    const cocPct = cashIn > 0 ? ((netCashFlowMo * 12) / cashIn) * 100 : 0;

    const ppsfCls = ppsfDiffPct !== null ? (ppsfDiffPct > 5 ? 'neg' : ppsfDiffPct < -5 ? 'pos' : '') : '';
    const cfCls = netCashFlowMo >= 0 ? 'pos' : 'neg';
    const bvrCls = bvrUsd !== null ? (bvrUsd > 300 ? 'neg' : bvrUsd < 0 ? 'pos' : '') : '';
    const taxTag = d.state === 'OK' ? 'OK' : (daHomestead ? 'TX HS' : 'No HS');

    outEl.innerHTML = `
      <div class="da-cards-3">
        <div class="hero-card">
          <div class="hc-label">Ask $/SqFt</div>
          <div class="hc-val">$${Math.round(askPpsf)}/sf</div>
          <div class="hc-sub">ZIP ${zipPpsf ? '$' + Math.round(zipPpsf) : '—'} ${ppsfDiffPct !== null ? `<span class="${ppsfCls}">(${DFW.fmtVal(ppsfDiffPct, 'pct_signed')})</span>` : ''}</div>
        </div>
        <div class="hero-card">
          <div class="hc-label">Offer Range</div>
          <div class="hc-val">${DFW.fmtVal(leverageOffer, 'usd_k')}–${DFW.fmtVal(compAnchor, 'usd_k')}</div>
          <div class="hc-sub">-${totalDiscPct.toFixed(1)}% to -${(100 - stlPct).toFixed(1)}%</div>
        </div>
        <div class="hero-card">
          <div class="hc-label">PITI + HOA</div>
          <div class="hc-val">${DFW.fmtVal(totalOutflow, 'usd_int')}/mo</div>
          <div class="hc-sub">${bvrUsd !== null ? `Buy–Rent <span class="${bvrCls}">${DFW.fmtVal(bvrUsd, 'usd_signed')}</span>` : 'Enter rent'}</div>
        </div>
      </div>

      <div class="da-row-2">
        <div class="da-box">
          <h4>Monthly Ownership</h4>
          <div class="da-kv"><span>P&amp;I (${rate}% · ${downPct}% dn)</span><span>${DFW.fmtVal(piMo, 'usd_int')}</span></div>
          <div class="da-kv"><span>Tax (${effTaxPct.toFixed(2)}% ${taxTag})</span><span>${DFW.fmtVal(taxMo, 'usd_int')}</span></div>
          <div class="da-kv"><span>Insurance (${insPct.toFixed(1)}%/yr)</span><span>${DFW.fmtVal(insMo, 'usd_int')}</span></div>
          <div class="da-kv"><span>HOA Dues</span><span>${DFW.fmtVal(hoa, 'usd_int')}</span></div>
          <div class="da-kv"><span style="color:#fff;font-weight:600;">Total Outflow</span><span style="color:#38bdf8;">${DFW.fmtVal(totalOutflow, 'usd_int')}</span></div>
        </div>
        <div class="da-box">
          <h4>Investor Economics</h4>
          <div class="da-kv"><span>Est. Monthly Rent</span><span>${DFW.fmtVal(rent, 'usd_int')}</span></div>
          <div class="da-kv"><span>OpEx (Tax/Ins/HOA + 13%)</span><span>${DFW.fmtVal(opexMo, 'usd_int')}</span></div>
          <div class="da-kv"><span>Cap Rate (Unlevered)</span><span>${rent > 0 ? capRate.toFixed(2) + '%' : '—'}</span></div>
          <div class="da-kv"><span>Net Cash Flow / mo</span><span class="${cfCls}">${rent > 0 ? DFW.fmtVal(netCashFlowMo, 'usd_signed') : '—'}</span></div>
          <div class="da-kv"><span>Cash-on-Cash (${DFW.fmtVal(cashIn, 'usd_k')})</span><span class="${cfCls}">${rent > 0 ? cocPct.toFixed(1) + '%' : '—'}</span></div>
        </div>
      </div>

      <div class="da-box" style="font-size:11px;color:#94a3b8;line-height:1.45;">
        <strong>Offer Drivers (${d.zip}):</strong> Comp Anchor ${DFW.fmtVal(compAnchor, 'usd')} (${stlPct.toFixed(1)}% S/L) · Leverage Offer ${DFW.fmtVal(leverageOffer, 'usd')} (${drivers.length ? drivers.join(' · ') : 'tight local market'}). <em>Informational benchmark only.</em>
      </div>
    `;
  }

  // =========================================================================
  // #6: DFW Corridors & Lake Markets Rollup
  // =========================================================================
  function openCorridorsModal() {
    document.getElementById('corridors-backdrop').classList.remove('hidden');
    renderCorridorsTable();
  }

  function renderCorridorsTable() {
    const zips = Object.values(DFW.state.summary?.zips || {});
    const buckets = {};
    for (const d of zips) (buckets[d.corridor || 'Other'] ||= []).push(d);

    const rows = Object.entries(buckets).map(([name, list]) => {
      const lives = list.map(d => DFW.calcLiveMetrics(d));
      const totInv = list.reduce((s, d) => s + (d.active_listings || 0), 0);
      const tot19 = list.reduce((s, d) => s + (d.active_listings !== null && d.inv_2019_base ? d.inv_2019_base : 0), 0);
      return {
        name,
        zips: list.length,
        zhvi: DFW.median(list.map(d => d.zhvi).filter(v => v !== null)),
        peak: DFW.median(list.map(d => d.peak_to_current_pct).filter(v => v !== null)),
        yoy: DFW.median(list.map(d => d.zhvi_yoy_pct).filter(v => v !== null)),
        inv: totInv,
        inv19: tot19 > 0 ? ((totInv - tot19) / tot19) * 100 : null,
        dom: DFW.median(list.map(d => d.median_dom).filter(v => v !== null)),
        cuts: DFW.median(list.map(d => d.price_cut_pct).filter(v => v !== null)),
        piti: DFW.median(lives.map(l => l.piti).filter(v => v !== null && v !== undefined)),
        bvr: DFW.median(lives.map(l => l.bvrUsd).filter(v => v !== null && v !== undefined)),
        yld: DFW.median(list.map(d => d.gross_rent_yield_pct).filter(v => v !== null)),
      };
    });
    rows.sort((a, b) => (a.peak ?? 99) - (b.peak ?? 99));

    const tbl = document.getElementById('corridors-table');
    tbl.innerHTML = `
      <thead><tr><th>Corridor / Submarket</th><th>ZIPs</th><th>ZHVI</th><th>Peak</th><th>YoY</th><th>Inv</th><th>vs '19</th><th>DOM</th><th>Cuts</th><th>PITI</th><th>Buy–Rent</th><th>Yield</th></tr></thead>
      <tbody>${rows.map(r => `
        <tr class="clickable-row" data-corridor="${r.name}">
          <td>${r.name}</td><td>${r.zips}</td><td>${DFW.fmtVal(r.zhvi, 'usd_k')}</td>
          <td class="${(r.peak ?? 0) < -6 ? 'neg' : ''}">${DFW.fmtVal(r.peak, 'pct_signed')}</td>
          <td>${DFW.fmtVal(r.yoy, 'pct_signed')}</td><td>${DFW.fmtVal(r.inv, 'int')}</td>
          <td class="${(r.inv19 ?? 0) > 35 ? 'neg' : (r.inv19 ?? 0) < -10 ? 'pos' : ''}">${DFW.fmtVal(r.inv19, 'pct_signed')}</td>
          <td>${DFW.fmtVal(r.dom, 'days')}</td><td>${DFW.fmtVal(r.cuts, 'pct')}</td>
          <td>${DFW.fmtVal(r.piti, 'usd_int')}</td>
          <td class="${(r.bvr ?? 0) > 600 ? 'neg' : ''}">${DFW.fmtVal(r.bvr, 'usd_signed')}</td>
          <td class="${(r.yld ?? 0) >= 6 ? 'pos' : ''}">${DFW.fmtVal(r.yld, 'pct')}</td>
        </tr>`).join('')}</tbody>`;
    tbl.querySelectorAll('tr[data-corridor]').forEach(tr => {
      tr.addEventListener('click', () => {
        document.getElementById('corridors-backdrop').classList.add('hidden');
        DFW.applyCorridorFromModal(tr.dataset.corridor);
      });
    });
  }

  // =========================================================================
  // Event Wiring
  // =========================================================================
  function initTools() {
    document.getElementById('btn-compare').addEventListener('click', openCompareModal);
    document.getElementById('btn-analyzer').addEventListener('click', () => openAnalyzerForZip(DFW.state.selectedZip || '75252'));
    document.getElementById('btn-corridors').addEventListener('click', openCorridorsModal);

    document.querySelectorAll('#cmp-chart-tabs button').forEach(btn => {
      btn.addEventListener('click', async () => {
        document.querySelectorAll('#cmp-chart-tabs button').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        cmpTab = btn.dataset.cmptab;
        await renderCompareModal();
      });
    });
    document.querySelectorAll('#cmp-tf-pills button').forEach(btn => {
      btn.addEventListener('click', async () => {
        document.querySelectorAll('#cmp-tf-pills button').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        cmpYears = Number(btn.dataset.years);
        await renderCompareModal();
      });
    });
    document.getElementById('cmp-load-sample').addEventListener('click', async () => {
      DFW.state.watchlist = ['75252', '75034', '75078', '74701'];
      DFW.saveWatchlist();
      DFW.renderScreener();
      await renderCompareModal();
    });
    document.getElementById('cmp-clear').addEventListener('click', async () => {
      DFW.state.watchlist = [];
      DFW.saveWatchlist();
      DFW.renderScreener();
      await renderCompareModal();
    });

    const addIn = document.getElementById('cmp-add-input');
    const addDrop = document.getElementById('cmp-add-drop');
    addIn.addEventListener('input', () => {
      const q = addIn.value.trim().toLowerCase();
      if (!q || !DFW.state.summary) { addDrop.classList.add('hidden'); return; }
      const matches = Object.values(DFW.state.summary.zips)
        .filter(d => d.zip.includes(q) || (d.city && d.city.toLowerCase().includes(q)))
        .slice(0, 8);
      addDrop.innerHTML = matches.map(d => `<div class="search-item" data-add-zip="${d.zip}"><div><div class="search-item-main">${d.zip} · ${d.city}, ${d.state}</div><div class="search-item-sub">${d.isd_name || d.county || ''}</div></div><span class="search-item-val">${DFW.fmtVal(d.zhvi, 'usd_k')}</span></div>`).join('') || '<div class="search-item"><span class="search-item-sub">No matching ZIPs</span></div>';
      addDrop.querySelectorAll('[data-add-zip]').forEach(el => {
        el.addEventListener('click', async () => {
          if (!DFW.isWatched(el.dataset.addZip)) DFW.toggleWatchlistZip(el.dataset.addZip);
          addIn.value = '';
          addDrop.classList.add('hidden');
          await renderCompareModal();
        });
      });
      addDrop.classList.remove('hidden');
    });

    document.getElementById('da-zip').addEventListener('input', e => {
      const d = DFW.state.summary?.zips[e.target.value.trim()];
      if (d) populateAnalyzerDefaults(d);
      recalcDealAnalyzer();
    });
    ['da-price', 'da-sqft', 'da-hoa', 'da-rent', 'da-rate', 'da-down', 'da-ins'].forEach(id => {
      document.getElementById(id).addEventListener('input', recalcDealAnalyzer);
    });
    document.querySelectorAll('#da-hs-pills button').forEach(btn => {
      btn.addEventListener('click', () => {
        daHomestead = btn.dataset.dahs === '1';
        syncDaHomesteadPills();
        recalcDealAnalyzer();
      });
    });
  }

  window.DFWTools = { openAnalyzerForZip, openCompareModal, openCorridorsModal };
  initTools();
})();
