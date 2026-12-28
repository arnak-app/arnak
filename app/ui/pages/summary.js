/* ---------- drawings: summary ---------- */
(function () {
  const M = window.MN;
  const bad = (st) => st === 'error';
  const unskel = (e) => e.classList.remove('dash-skeleton');

  ['month_label', 'month_label2', 'month_label3'].forEach((n) => dash.draw(n, (e) => {
    const c = dash.data('cash');
    e.textContent = c.status === 'ok' && c.data.length ? c.data[c.data.length - 1].label : '—';
  }));

  dash.draw('earn_total', (e) => {
    const d = dash.data('earn_now');
    if (d.status === 'loading') return;
    unskel(e); e.textContent = d.status === 'ok' && d.data[0] ? M.ils(d.data[0].total, true) : '—';
  });
  dash.draw('earn_chip', (e) => {
    const d = dash.data('earn_now'); e.replaceChildren();
    if (d.status === 'ok' && d.data[0]) { const c = M.el('span', 'mn-chip good', $t('summary.text', { n: d.data[0].count })); if (d.data[0].count === 1) c.textContent = $t('summary.1Payment'); if (d.data[0].count === 0) c.className = 'mn-chip flat', c.textContent = $t('summary.noneYet'); e.append(c); }
  });
  dash.draw('earn_chart', (box) => {
    const d = dash.data('earn_days');
    if (d.status === 'loading') return;
    box.replaceChildren();
    if (bad(d.status)) { M.failed(box, $t('common.yourIncome')); return; }
    if (d.status !== 'ok') return;
    const pts = d.data;
    const w = box.clientWidth || 500, h = box.clientHeight || 120;
    const today = Number(new Intl.DateTimeFormat('en-CA', { timeZone: window.ArnakText.timeZone, day: '2-digit' }).format(new Date()));
    const series = pts.concat([{ day: Math.max(today, pts[pts.length - 1].day), cum: pts[pts.length - 1].cum }]);
    const max = d3.max(series, (p) => p.cum) || 1;
    const x = d3.scaleLinear([1, 31], [0, w]), y = d3.scaleLinear([0, max * 1.12], [h, 4]);
    const svg = d3.select(box).append('svg').attr('width', w).attr('height', h).attr('viewBox', `0 0 ${w} ${h}`).attr('role', 'img').attr('aria-label', $t('summary.incomeBuildingUpThroughThe'));
    const g = svg.append('defs').append('linearGradient').attr('id', 'mnEarnFill').attr('x1', 0).attr('x2', 0).attr('y1', 0).attr('y2', 1);
    g.append('stop').attr('offset', 0).attr('stop-color', '#EE5F1E').attr('stop-opacity', 0.22);
    g.append('stop').attr('offset', 1).attr('stop-color', '#EE5F1E').attr('stop-opacity', 0);
    const area = d3.area().x((p) => x(p.day)).y0(h).y1((p) => y(p.cum)).curve(d3.curveStepAfter);
    const line = d3.line().x((p) => x(p.day)).y((p) => y(p.cum)).curve(d3.curveStepAfter);
    svg.append('path').attr('d', area(series)).attr('fill', 'url(#mnEarnFill)');
    svg.append('path').attr('d', line(series)).attr('fill', 'none').attr('stroke', '#EE5F1E').attr('stroke-width', 2.5);
    const pays = pts.filter((p) => p.amount > 0);
    const tip = M.el('div', 'mn-tip'); tip.hidden = true; box.append(tip);
    const show = (p) => {
      tip.replaceChildren(document.createTextNode($t('summary.day', { x: p.day, x2: (/reserve/i.test(p.from) ? $t('common.reserveDuty') : (p.from || $t('summary.payment'))) })), Object.assign(M.el('b'), { textContent: '+' + M.ils(p.amount) }));
      tip.hidden = false;
      const left = Math.min(Math.max(x(p.day), 70), w - 70);
      tip.style.left = left + 'px'; tip.style.top = Math.max(y(p.cum) - 52, -6) + 'px'; tip.style.transform = 'translateX(-50%)';
    };
    svg.selectAll('circle.p').data(pays).join('circle').attr('class', 'p').attr('cx', (p) => x(p.day)).attr('cy', (p) => y(p.cum)).attr('r', 5).attr('fill', '#EE5F1E').attr('stroke', '#1A1B1E').attr('stroke-width', 3);
    svg.append('rect').attr('width', w).attr('height', h).attr('fill', 'transparent').on('pointermove', (ev) => {
      const [mx] = d3.pointer(ev); if (!pays.length) return;
      show(pays.reduce((a, b) => (Math.abs(x(b.day) - mx) < Math.abs(x(a.day) - mx) ? b : a)));
    }).on('pointerleave', () => { if (pays.length) show(pays[pays.length - 1]); });
    if (pays.length) show(pays[pays.length - 1]);
    else { const m = M.el('div', 'mn-empty', $t('summary.noIncomeRecordedThisMonth')); m.style.position = 'absolute'; m.style.inset = '0'; m.style.direction = 'rtl'; box.append(m); }
  });

  dash.draw('spend_total', (e) => {
    const d = dash.data('spend_now'); if (d.status === 'loading') return;
    unskel(e); e.textContent = d.status === 'ok' && d.data[0] ? M.ils(d.data[0].spent, true) : '—';
  });
  dash.draw('spend_chip', (e) => {
    const d = dash.data('spend_now'); e.replaceChildren();
    if (d.status === 'ok' && d.data[0]) { const c = M.chip(d.data[0].change, true); if (c) { c.title = $t('summary.vsLastMonth'); e.append(c); } }
  });
  // same colors as the categories on the year page's pie
  const N0 = window.ArnakText.cats, HE_COL = { [N0['Food & Drinks']]: '#EE5F1E', [N0.Hobbies]: '#F6A04D', [N0.Travel]: '#4FA3FF', [N0.Shopping]: '#B983FF', [N0.Subscriptions]: '#3DD68C', [N0.Health]: '#FF6B9A', [N0.Transport]: '#FFD166', [N0.Bills]: '#8BD3DD', [N0['Going out']]: '#F28482', [N0.Studies]: '#9AD1A8', [N0.Other]: '#7A7C82', [$t('common.everythingElse')]: '#3A3B40' };
  const catCol = (c) => HE_COL[c] || '#7A7C82';
  dash.draw('spend_legend', (box) => {
    const d = dash.data('spend_cats'); if (d.status === 'loading') return;
    box.replaceChildren();
    if (bad(d.status)) { M.failed(box, $t('common.yourCategories')); return; }
    if (d.status !== 'ok' || !d.data.length) { box.append(M.el('div', 'mn-empty', $t('summary.noSpendingThisMonth'))); return; }
    d.data.forEach((r, i) => {
      const it = M.el('div'); const b = M.el('b'); const sw = M.el('span', 'mn-sw'); sw.style.background = catCol(r.category);
      b.append(sw, document.createTextNode(r.category));
      const v = M.el('span', 'n', M.ils(r.amount));
      it.append(b, v); box.append(it);
    });
  });
  dash.draw('spend_bar', (box) => {
    const d = dash.data('spend_cats'); box.replaceChildren();
    if (d.status !== 'ok') return;
    d.data.forEach((r, i) => { const s = M.el('i'); s.style.flex = String(Math.max(0, r.amount)); s.style.background = catCol(r.category); s.title = r.category + (r.share == null ? '' : ' ' + Math.round(r.share * 100) + '%'); box.append(s); });
  });

  const CASH_NAME = { income: $t('common.income'), expense: $t('common.spending'), saving: $t('common.savings') };
  dash.draw('cash_total', (e) => {
    const d = dash.data('cash_sum'); if (d.status === 'loading') return;
    unskel(e); const k = (window.MN_VIEW || {}).cash || 'expense'; e.dataset.field = k;
    e.textContent = d.status === 'ok' && d.data[0] && d.data[0][k] != null ? M.ils(d.data[0][k]) : '—';
  });
  dash.draw('cash_hint', (e) => {
    const k = (window.MN_VIEW || {}).cash || 'expense';
    e.textContent = k === 'saving' ? $t('summary.greenAboveTheLineMoney') : $t('summary.eachBarIsAMonth');
  });
  dash.draw('cash_caption', (e) => {
    const k = (window.MN_VIEW || {}).cash || 'expense';
    const end = window.MNH.monthName(window.MNH.selMonth());
    e.textContent = $t('summary.12MonthsTo', { name: CASH_NAME[k], x: end });
  });
  // savings can go below zero: draw from a zero line, green up for saved, red down for overspent
  function divergingBars(box, rows, k) {
    const W = box.clientWidth || 600, H = Math.max(150, box.clientHeight || 190), padB = 24, padR = 40, padT = 8;
    const L = new Map(rows.map((r) => [r.month, M.leftOf(r)])), none = (r) => L.get(r.month).why === 'none', part = (r) => (none(r) ? $t('common.noIncomeRecorded') : M.span(M.incomeOf(r.month))), val = (r) => L.get(r.month).v, has = rows.filter((r) => val(r) != null), lo = Math.min(0, d3.min(has, val)), hi = Math.max(0, d3.max(has, val));
    const y = d3.scaleLinear().domain([lo, hi]).nice(4).range([H - padB, padT]);
    const x = d3.scaleBand().domain(rows.map((r) => r.month)).range([0, W - padR]).padding(0.28);
    const sign = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + (Math.abs(v) >= 1000 ? (Math.abs(v) / 1000).toFixed(Math.abs(v) % 1000 === 0 ? 0 : 1) + 'K' : Math.abs(v));
    box.setAttribute('role', 'img'); box.setAttribute('aria-label', $t('summary.savingsByMonthAboveThe'));
    const svg = d3.select(box).append('svg').attr('width', W).attr('height', H).style('display', 'block').style('overflow', 'visible');
    for (const t of y.ticks(4)) {
      svg.append('line').attr('x1', 0).attr('x2', W - padR).attr('y1', y(t)).attr('y2', y(t)).attr('stroke', t === 0 ? '#5A5C62' : '#26272B').attr('stroke-width', t === 0 ? 1.5 : 1).attr('stroke-dasharray', t === 0 ? null : '3 4');
      svg.append('text').attr('x', W - padR + 8).attr('y', y(t) + 4).attr('fill', '#8C8F94').attr('font-size', 11).attr('text-anchor', 'start').attr('direction', 'ltr').attr('class','mn-amt').text(t === 0 ? '0' : sign(t));
    }
    const tip = M.el('div', 'mn-tip'); tip.hidden = true; box.append(tip);
    const last = rows.length - 1;
    const show = (r, i) => {
      const v = val(r), cx = x(r.month) + x.bandwidth() / 2, at = (top) => { tip.hidden = false; tip.style.left = Math.min(Math.max(cx, 70), W - 110) + 'px'; tip.style.transform = 'translateX(-50%)'; tip.style.top = Math.max(top - 58, -10) + 'px'; };
      if (v == null) { tip.replaceChildren(document.createTextNode(r.label), Object.assign(M.el('b'), { textContent: r.missing_in || r.missing_out ? $t('common.partial') : $t('common.noIncomeData') })); at(y(0)); return; }
      tip.replaceChildren(document.createTextNode(r.label + (v >= 0 ? $t('summary.leftOver') : $t('summary.moreWentOutThanCame'))), Object.assign(M.el('b'), { textContent: (v > 0 ? '+' : v < 0 ? '−' : '') + M.ils(Math.abs(v)) })); if (r.missing_in || r.missing_out || part(r)) tip.append(M.el('div', null, part(r) || $t('common.partial')));
      tip.querySelector('b').style.color = v >= 0 ? 'var(--ok)' : 'var(--bad)';
      at(v >= 0 ? y(v) : y(0));
    };
    rows.forEach((r, i) => {
      const v = val(r), y0 = y(0), y1 = y(v), on = i === last;
      const g = svg.append('g').style('cursor', 'default');
      g.append('rect').attr('x', x(r.month) - 4).attr('width', x.bandwidth() + 8).attr('y', 0).attr('height', H).attr('fill', 'transparent');
      if (v != null) g.append('rect').attr('x', x(r.month)).attr('width', x.bandwidth()).attr('y', Math.min(y0, y1)).attr('height', Math.max(1.5, Math.abs(y1 - y0))).attr('rx', 4)
        .attr('fill', v >= 0 ? (on ? '#3DD68C' : '#1F6B48') : (on ? '#FF6B6B' : '#7A2E2E'));
      if (none(r)) g.append('circle').attr('class', 'no-inc').attr('cx', x(r.month) + x.bandwidth() / 2).attr('cy', y0 - 8).attr('r', 3).attr('fill', '#F5B83D');
      if (on || x.bandwidth() >= 22 || (rows.length - 1 - i) % 2 === 0) g.append('text')  // narrow screen: every other month
        .attr('x', x(r.month) + x.bandwidth() / 2).attr('y', H - 6).attr('text-anchor', 'middle').attr('font-size', 11).attr('fill', on ? '#F2F2F3' : '#8C8F94').attr('font-weight', on ? 600 : 400).text(M.monShort(r.month));
      g.on('pointerenter', () => show(r, i));
    });
    svg.on('pointerleave', () => { tip.hidden = true; });
  }

  dash.draw('cash_since', (box) => { const d = dash.data('cash'); M.flowNote(d.status === 'ok' && (window.MN_VIEW || {}).cash === 'saving' ? d.data : [], box); });
  dash.draw('cash_chart', (box) => {
    const d = dash.data('cash'); if (d.status === 'loading') return;
    box.replaceChildren();
    if (bad(d.status)) { M.failed(box, $t('summary.yourCashFlow')); return; }
    if (d.status !== 'ok') return;
    const k = (window.MN_VIEW || {}).cash || 'expense';
    const vals = d.data.map((r) => r[k]);
    if (k === 'saving') { if (d.data.some((r) => M.leftOf(r).v != null && (r.income || r.expense))) divergingBars(box, d.data, k); else { const n = window.mnLost('spending').concat(window.mnLost('income')); box.append(M.el('div', 'mn-empty', n.length && d.data.some((r) => r.income || r.expense) ? M.lostWords(n) : $t('summary.noIncomeData'))); } return; }
    const maxAbs = Math.max(1, ...vals.map((v) => Math.abs(v)));
    const ysc = d3.scaleLinear().domain([0, maxAbs]).nice(3);
    const ticks = ysc.ticks(3);
    const top = Math.max(ysc.domain()[1], maxAbs);
    const short = (v) => (v >= 1000 ? (v / 1000).toFixed(v % 1000 === 0 ? 0 : 1) + 'K' : String(v));
    box.setAttribute('role', 'img'); box.setAttribute('aria-label', $t('summary.byMonthLast12Months', { name: CASH_NAME[k] }));
    for (const t of ticks) { const gl = M.el('div', 'mn-gl'); gl.style.bottom = `calc(26px + ${(t / top) * 100}% * (1 - 26/190))`; gl.style.bottom = 26 + (t / top) * (box.clientHeight - 26 || 164) + 'px'; gl.append(M.el('span', 'n', short(t))); box.append(gl); }
    const cols = M.el('div', 'mn-cols'); box.append(cols);
    const tip = M.el('div', 'mn-tip'); tip.hidden = true; box.append(tip);
    const n = d.data.length;
    const showTip = (r, col, i) => {
      tip.replaceChildren(document.createTextNode(r.label), Object.assign(M.el('b'), { textContent: M.ils(r[k]) }));
      tip.hidden = false;
      const bw = (box.clientWidth - 40) / n; const cx = bw * i + bw / 2;
      tip.style.left = Math.min(Math.max(cx, 60), box.clientWidth - 100) + 'px'; tip.style.transform = 'translateX(-50%)';
      const bh = (Math.abs(r[k]) / top) * (box.clientHeight - 26);
      tip.style.top = Math.max(box.clientHeight - 26 - bh - 58, -10) + 'px';
    };
    d.data.forEach((r, i) => {
      const col = M.el('div', 'mn-col' + (i === n - 1 ? ' on' : ''));
      const b = M.el('div', 'mn-b'); b.style.height = (Math.abs(r[k]) / top) * 100 + '%';
      if (r[k] < 0) b.style.background = 'linear-gradient(#7A2E2E,#3A1717)';
      col.append(b, M.el('span', 'mn-ml', M.monShort(r.month)));
      col.addEventListener('pointerenter', () => { cols.querySelectorAll('.mn-col').forEach((c) => c.classList.toggle('hov', c === col)); showTip(r, col, i); });
      cols.append(col);
    });
    cols.addEventListener('pointerleave', () => { cols.querySelectorAll('.mn-col').forEach((c) => c.classList.remove('hov')); showTip(d.data[n - 1], null, n - 1); });
    showTip(d.data[n - 1], null, n - 1);
  });

  dash.draw('bills', (box) => {
    const d = dash.data('due'); if (d.status === 'loading') return;
    box.replaceChildren();
    if (bad(d.status)) { M.failed(box, $t('common.upcomingPayments')); return; }
    if (d.status !== 'ok' || !d.data.length) { box.append(M.el('div', 'mn-empty', $t('summary.noUpcomingCharges'))); return; }
    for (const s of d.data) {
      const row = M.el('div', 'mn-bill');
      const t = M.el('div', 'mn-bt', s.sub ? s.what.replace(/\s*\(.*?\)\s*/g, ' ').trim() : s.what);
      t.append(M.el('small', null, M.dueDay(s)));
      const a = M.el('div', 'mn-ba n', M.ils(s.amount, true)); if (s.sub) a.append(M.el('small', null, M.every(s.sub)));
      row.append(M.brand(s.what, s.sub ? 'Subscriptions' : 'Bills'), t, a); box.append(row);
    }
  });

  const HE_CAT = window.ArnakText.cats;
  dash.draw('recent_rows', (tb) => {
    const d = dash.data('recent'); if (d.status === 'loading') return;
    tb.replaceChildren();
    if (bad(d.status)) { const tr = M.el('tr'); const td = M.el('td', 'mn-err', $t('common.couldntLoadYourPurchases')); td.colSpan = 5; tr.append(td); tb.append(tr); return; }
    if (d.status !== 'ok') return;
    for (const r of d.data) {
      const tr = M.el('tr'); tr.dataset.key = String(r.row);
      const a = M.el('span', 'mn-act'); const nm = M.el('span', null, r.merchant.replace(/\s*\(.*?\)\s*/g, ' ').trim()); nm.append(M.el('small', null, HE_CAT[r.category] || r.category));
      a.append(M.brand(r.merchant, r.category), nm);
      const td1 = M.el('td'); td1.append(a);
      const ok = M.el('span', 'mn-ok'); ok.append(M.el('i', null, '✓'), document.createTextNode($t('summary.paid')));
      const td4 = M.el('td'); td4.append(ok);
      tr.append(td1, M.el('td', null, M.dayHe(r.date)), M.el('td', 'mn-sub', r.what || ''), M.el('td', 'n', M.ils(-r.amount, true)), td4);
      tb.append(tr);
    }
  });
})();
