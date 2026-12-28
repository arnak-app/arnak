/* ---------- year ---------- */
(function () {
  const M = window.MN;
  const HE_CAT = window.ArnakText.cats;
  const CAT_COL = { 'Food & Drinks': '#EE5F1E', Hobbies: '#F6A04D', Travel: '#4FA3FF', Shopping: '#B983FF', Subscriptions: '#3DD68C', Health: '#FF6B9A', Transport: '#FFD166', Bills: '#8BD3DD', 'Going out': '#F28482', Studies: '#9AD1A8', Other: '#7A7C82' };
  const col = (c) => CAT_COL[c] || M.catColor(c);
  const skel = (e) => e.classList.remove('dash-skeleton');
  const num1 = (e, id, f, fmt) => { const d = dash.data(id); if (d.status === 'loading') return; skel(e); e.textContent = d.status === 'ok' && d.data[0] ? fmt(d.data[0][f]) : '—'; };

  const lostYear = (test) => { const m = dash.data('year_months'), set = new Set(m.status === 'ok' ? m.data.map((r) => r.month) : []); return window.mnLost('spending', (t) => set.has(t.date.slice(0, 7)) && test(t)); };
  /* a total of the year. With nothing of it counted and something left out it is unknown, not 0 */
  const sum = (e, f, test = () => true) => { const n = lostYear(test); num1(e, 'year_summary', f, (v) => (!v && n.length ? '—' : M.ils(v))); M.lost(e, n, lateYear()); };
  /* a month of the period whose spending is known only up to a day */
  const lateYear = () => { const m = dash.data('year_months'); return m.status === 'ok' ? M.spentIn(m.data.map((r) => r.month)) : ''; };
  dash.draw('y_total', (e) => sum(e, 'total'));
  dash.draw('y_avg', (e) => sum(e, 'avg_everyday'));
  dash.draw('y_travel', (e) => sum(e, 'travel', (t) => t.why === 'bill' || t.category === 'Travel'));
  dash.draw('y_hob', (e) => sum(e, 'hobbies', (t) => t.why === 'bill' || t.category === 'Hobbies'));
  dash.draw('y_travel_sh', (e) => { const d = dash.data('year_summary'); e.textContent = d.status === 'ok' && d.data[0] ? (d.data[0].travel_share == null ? '' : $t('year.pctOfAllSpending', { x: Math.round(d.data[0].travel_share * 100) })) : '—'; });
  dash.draw('y_pie', (box) => {
    const d = dash.data('year_cats'); if (d.status === 'loading') return;
    box.replaceChildren();
    if (d.status === 'error') { M.failed(box, $t('common.yourCategories')); return; }
    if (d.status !== 'ok') return;
    const V = window.MN_VIEW;
    const cr = d.data.filter((r) => V.trips || r.category !== 'Travel');
    if (!cr.length) { const n = lostYear((t) => V.trips || t.category !== 'Travel'); box.append(M.el('div', 'mn-empty', n.length ? M.lostWords(n) : $t('year.noSpendingInThisPeriod'))); return; }
    const total = cr.reduce((a, r) => a + r.total, 0), most = Math.max(...cr.map((r) => r.total));
    const S = 220, Rr = S / 2;
    const svg = d3.select(box).append('svg').attr('width', S).attr('height', S).attr('viewBox', `0 0 ${S} ${S}`).attr('role', 'img').attr('aria-label', $t('year.spendingByCategoryOverThe'));
    const g = svg.append('g').attr('transform', `translate(${Rr},${Rr})`);
    const arcs = d3.pie().value((r) => Math.max(0, r.total)).sort(null).padAngle(0.02)(cr);
    const arc = d3.arc().innerRadius(Rr * 0.6).outerRadius(Rr - 6).cornerRadius(5);
    const arcOn = d3.arc().innerRadius(Rr * 0.6).outerRadius(Rr).cornerRadius(5);
    const pick = (c) => { V.cat = V.cat === c ? null : c; dash.draw('y_pie'); dash.draw('y_cat_title'); dash.draw('y_cat_sum'); dash.draw('y_cat_rows'); if (V.cat) requestAnimationFrame(() => { const box = document.getElementById('ycattx'); if (box) box.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }); };
    g.selectAll('path').data(arcs).join('path').attr('d', (a) => (a.data.category === V.cat ? arcOn(a) : arc(a))).attr('fill', (a) => col(a.data.category)).attr('opacity', (a) => (!V.cat || a.data.category === V.cat ? 1 : 0.3)).style('cursor', 'pointer').on('click', (e, a) => pick(a.data.category));
    const sel = V.cat ? cr.find((r) => r.category === V.cat) : null;
    const center = M.el('div'); center.style.cssText = 'position:absolute;inset:0;display:grid;place-items:center;text-align:center;pointer-events:none';
    const inner = M.el('div'); inner.append(M.el('div', 'n', M.ils(sel ? sel.total : total))); inner.firstChild.style.cssText = 'font-size:22px;font-weight:600';
    inner.append(M.el('div', 'mn-sub', sel ? (HE_CAT[sel.category] || sel.category) + ((p) => (p ? ' · ' + p : ''))(M.part(sel.total, total, most)) : $t('year.total', { x: (V.trips ? '' : $t('year.withoutTrips')) })));
    { const n = lostYear((t) => (sel ? t.why === 'bill' || t.category === sel.category : V.trips || t.category !== 'Travel')); const late = lateYear(); if (n.length || late) { const p = M.el('div'); M.lost(p, n, late); inner.append(p); } }
    center.append(inner);
    const wrap = M.el('div'); wrap.style.cssText = 'position:relative;width:' + S + 'px;height:' + S + 'px;flex:none';
    wrap.append(svg.node(), center); box.append(wrap);
    const leg = M.el('div', 'mn-legend');
    for (const r of cr) {
      const b = M.el('button', 'mn-leg'); b.type = 'button'; b.setAttribute('aria-pressed', String(r.category === V.cat));
      const sw = M.el('span', 'mn-sw'); sw.style.background = col(r.category);
      const p = M.part(r.total, total, most);
      b.append(sw, M.el('span', null, HE_CAT[r.category] || r.category), M.el('span', 'n', M.ils(r.total)), M.el('span', 'pc', p === '0%' && r.total > 0 ? $t('year.under1Pct') : p));
      b.addEventListener('click', () => pick(r.category));
      leg.append(b);
    }
    box.append(leg);
  });
  dash.draw('y_trip_label', () => {});
  const catRows = () => {
    const c = window.MN_VIEW.cat; if (!c) return null;
    const t = dash.data('spent_rows'), ca = dash.data('year_months'); if (t.status !== 'ok' || ca.status !== 'ok') return null;
    const months = new Set(ca.data.map((r) => r.month));
    return t.data.filter((x) => months.has(x.date.slice(0, 7)) && (x.category || 'Other') === c).sort((a, b) => b.date.localeCompare(a.date) || b.row - a.row);
  };
  dash.draw('y_cat_title', (e) => { const c = window.MN_VIEW.cat; const box = document.getElementById('ycattx'); if (box) box.classList.toggle('empty', !c); e.textContent = c ? $t('year.purchasesIn', { category: (HE_CAT[c] || c) }) : $t('year.purchasesByCategory'); });
  dash.draw('y_cat_sum', (e) => { const r = catRows(); e.textContent = r ? $t('year.totalClickTheCategoryAgain', { n: r.length, period: window.MNH.yearWords(), amount: M.ils(r.reduce((s, t) => s + t.amount, 0), true) }) : $t('year.clickACategoryInThe'); M.lost(e, r ? lostYear((t) => t.why === 'bill' || t.category === window.MN_VIEW.cat) : 0); });
  dash.draw('y_cat_rows', (tb) => {
    tb.replaceChildren();
    M.parts(catRows() || [], (r) => {
      const tr = M.el('tr'); tr.dataset.key = String(r.row);
      const a = M.el('span', 'mn-act'); const nm = M.el('span', null, r.merchant); const sm = M.el('small', 'mn-dt-m', M.dayHe(r.date)); nm.append(sm);
      a.append(M.brand(r.merchant, r.category), nm); const td = M.el('td'); td.append(a);
      tr.append(td, M.el('td', null, M.dayHe(r.date)), M.el('td', 'mn-sub', r.what || ''), M.el('td', 'n', M.ils(-r.amount, true)));
      tb.append(tr);
    }, (b) => { const tr = M.el('tr'), td = M.el('td'); td.colSpan = 4; td.append(b); tr.append(td); tb.append(tr); return tr; });
  });
  dash.draw('y_top', (tb) => {
    const d = dash.data('top_merchants'); if (d.status === 'loading') return;
    tb.replaceChildren();
    if (d.status !== 'ok') return;
    const rows = d.data.filter((r) => window.MN_VIEW.trips || r.category !== 'Travel').slice(0, 8);
    for (const r of rows) {
      const tr = M.el('tr'); tr.dataset.key = r.merchant;
      const a = M.el('span', 'mn-act'); const nm = M.el('span', null, r.merchant); const sm = M.el('small', null, HE_CAT[r.category] || r.category); nm.append(sm);
      a.append(M.brand(r.merchant, r.category), nm); const td = M.el('td'); td.append(a);
      tr.append(td, M.el('td', 'n', String(r.count)), M.el('td', 'n', M.ils(r.total)));
      tb.append(tr);
    }
  });
})();
