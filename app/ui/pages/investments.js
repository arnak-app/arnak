/* ---------- drawings: stocks ---------- */
(function () {
  const M = window.MN;
  const CUR = { '$': 'USD', '₪': 'ILS', '€': 'EUR', '£': 'GBP', p: 'GBX' };
  const priceTxt = (h) => (h.price == null ? '—' : M.curTxt(h.price, CUR[h.cur] || h.cur));
  const atTxt = (d, y) => $t('investments.from', { x: window.ArnakText.short(d, y || d.slice(0, 4) !== String(new Date().getFullYear())) });      // an older price says from when
  dash.draw('tickers', (box) => {
    const d = dash.data('holdings'); if (d.status === 'loading') return;
    box.replaceChildren();
    if (d.status === 'error') { M.failed(box, $t('investments.thePrices')); return; }
    if (d.status !== 'ok') return;
    const pick = window.ArnakHoldings.cards(d.data.filter((h) => h.excellence)).concat(d.data.filter((h) => h.key === 'harel'));
    for (const h of pick) {
      const c = M.el('section', 'mn-card'); c.id = 'tick-' + h.key;
      const th = M.el('div', 'mn-th'); const nm = M.el('div'); nm.append(M.el('div', 'mn-t1', h.name), M.el('div', 'mn-t2', h.sub));
      th.append(M.hlogo(h), nm);
      const big = h.price != null ? priceTxt(h) : M.ils(h.value);
      const vs = M.el('div', 'mn-vs');
      let lab = $t('investments.today'), val = h.day;
      if (h.day == null && h.yearly != null) { lab = $t('investments.aYear'); val = h.yearly; }
      if (h.day == null && h.yearly == null && h.pl_pct != null) { lab = $t('investments.vsCost'); val = h.pl_pct; }
      if (h.at && h.day == null) { lab = atTxt(h.at); val = null; }
      const v = M.el('span', 'n ' + (val == null ? '' : val >= 0 ? 'up' : 'dn'), val == null ? (h.at ? '' : '—') : (val >= 0 ? '▲ ' : '▼ ') + M.P1(val));
      v.title = lab; const lb = M.el('small', null, lab);
      const px = M.el('div', 'mn-pxr'); px.append(M.el('span', 'mn-px n', big), v, lb);
      c.append(th, px); window.mnClickable(c, h.key, h.name);
      box.append(c);
    }
  });
  dash.draw('split', (box) => {
    const d = dash.data('holdings'); if (d.status === 'loading') return;
    box.replaceChildren();
    if (d.status !== 'ok') return;
    const port = d.data.filter((h) => h.excellence);
    const sum = port.reduce((s, h) => s + (h.value || 0), 0), tot = sum || 1;
    const bar = M.el('div', 'mn-split'), wide = box.clientWidth, fits = (v) => v / tot > 0.05 && (!wide || (v / tot) * wide > 50);
    port.forEach((h) => { const s = M.el('i'); s.style.flex = String(h.value || 0); s.style.background = h.color || '#5A5C61'; s.title = h.name + ' ' + Math.round(((h.value || 0) / tot) * 100) + '%'; bar.append(s); });
    const ch = M.el('div', 'mn-spch'); const lab = M.el('div', 'mn-splab');
    port.forEach((h) => {
      const c = M.el('span', 'n'); c.style.flex = String(h.value || 0); c.style.minWidth = '0';
      if (h.pl_pct != null && fits(h.value)) { c.textContent = (h.pl_pct >= 0 ? '▲ ' : '▼ ') + M.P1(h.pl_pct); c.style.color = h.pl_pct >= 0 ? 'var(--ok)' : '#FF6B6B'; }
      ch.append(c);
      if (fits(h.value)) lab.append(M.el('span', null, h.name + ' ' + Math.round((h.value / tot) * 1000) / 10 + '%'));
    });
    box.prepend(ch); box.append(bar, lab);
    const pctMode = window.MN_VIEW && window.MN_VIEW.split === 'pct';
    const lst = M.el('div', 'mn-spl'); box.append(lst);
    for (const h of port) {
      const li = M.el('div', 'mn-li2'); window.mnClickable(li, h.key, h.name);
      const share = Math.round((h.value / tot) * 1000) / 10 + '%';
      const nm = M.el('div', 'nm'); const tx = M.el('div', null, h.name); tx.append(M.el('small', null, pctMode ? (h.cost != null ? $t('investments.cost', { amount: M.ils(h.cost) }) : '') : $t('investments.ofPortfolio', { x: share })));
      nm.append(M.hlogo(h), tx);
      const vl = M.el('div', 'vl');
      if (pctMode) vl.append(M.el('b', 'n', share), M.el('small', 'n ' + (h.pl_pct == null ? '' : h.pl_pct >= 0 ? 'up' : 'dn'), h.pl_pct != null ? (h.pl_pct >= 0 ? '▲ ' : '▼ ') + M.P1(h.pl_pct) : ''));
      else vl.append(M.el('b', 'n', M.ils(h.value, true)), M.el('small', 'n', h.cost != null ? $t('investments.cost', { amount: M.ils(h.cost) }) : ''));
      li.append(nm, vl); lst.append(li);
    }
    const both = port.filter((h) => h.cost != null && h.value != null), cost = both.reduce((s2, h) => s2 + h.cost, 0), gain = both.reduce((s2, h) => s2 + h.value, 0) - cost;
    const ft = M.el('div', 'mn-spt'); const gl = both.length ? M.el('span', 'n ' + (gain >= 0 ? 'up' : 'dn'), (gain >= 0 ? '+' : '−') + M.ils(Math.abs(gain)) + ' · ' + M.P1(cost ? gain / cost : 0)) : M.el('span', 'n', '—');
    const lft = M.el('div'); lft.append(M.el('div', null, $t('investments.totalProfit')), gl); lft.style.textAlign = 'left';
    const rt = M.el('div'); rt.append(M.el('div', null, $t('investments.portfolioTotal')), M.el('b', 'n' + (port.some((h) => h.value == null) ? ' mn-part' : ''), port.length ? M.ils(sum) : '—'));
    ft.append(rt, lft); box.append(ft);
  });
  dash.draw('pf_now', (e) => {
    const d = dash.data('worth'); if (d.status === 'loading') return;
    e.classList.remove('dash-skeleton'); e.textContent = d.status === 'ok' && d.data[0] && (dash.data('holdings').data || []).some((h) => h.excellence) ? M.ils(d.data[0].excellence, true) : '—';
    e.classList.toggle('mn-part', d.status === 'ok' && !!d.data[0] && d.data[0].missing_inv.length > 0);
  });
  /* a range of the Excellence line: the points to draw and the point to measure from (like TradingView) */
  /* the "with deposits" view swaps in the line where each deposit is a jump */
  window.mnPfData = (data) => (window.MN_VIEW && window.MN_VIEW.pfJumps ? data.map((r) => (r.vj == null ? r : Object.assign({}, r, { value: r.vj }))) : data);
  /* "all" starts at the first verified statement; choosing it again goes back to 2022, where the values are estimates */
  window.mnFirstVerified = () => { const d = dash.data('st_positions'); return d.status === 'ok' && d.data.length ? d.data.reduce((m, r) => (r.date < m ? r.date : m), '9999') : null; };
  window.mnAllLabel = (short) => { const f = window.mnFirstVerified(); if (!f) return short ? $t('common.all') : $t('common.all'); if (window.MN_VIEW && window.MN_VIEW.allOld) return short ? $t('investments.since2022') : $t('investments.since2022Estimated'); return short ? $t('common.all') : $t('investments.since', { x: window.ArnakText.short(f, true) }); };
  window.mnPfWin = (data, rg) => {
    const T = (d) => new Date(String(d).slice(0, 10) + 'T00:00:00Z'), iso = (x) => x.toISOString().slice(0, 10);
    const real = data.map((r) => ({ t: T(r.date), v: r.vj != null ? r.vj : r.value, daily: r.daily, now: r.now }));      // each deposit on its own day: the only line gains may be measured on
    data = window.mnPfData(data);
    const pts = data.map((r) => ({ t: T(r.date), v: r.value, now: r.now, daily: r.daily }));
    const n = pts.length, end = pts[n - 1].t, ver = rg === 'all' && !(window.MN_VIEW && window.MN_VIEW.allOld) ? window.mnFirstVerified() : null; let from;
    if (rg === '1d' || rg === '5d') { const dl = pts.filter((p) => p.daily || p.now); const k = rg === '1d' ? 1 : 5; from = dl.length > k ? dl[dl.length - 1 - k].t : pts[0].t; }
    else if (rg === 'ytd') from = new Date(Date.UTC(end.getUTCFullYear(), 0, 1));
    else if (rg === 'all') from = ver ? T(ver) : pts[0].t;
    else { from = new Date(end); from.setUTCMonth(from.getUTCMonth() - ({ '1m': 1, '3m': 3, '6m': 6, '1y': 12 }[rg] || 12)); }
    let bi = 0; for (let i = 0; i < n; i++) { if (pts[i].t <= from) bi = i; else break; }
    const win = pts.slice(bi), base = real[bi], last = real[n - 1];
    /* money he moved in or out after the starting point is not profit */
    const dep = ((window.ArnakDeposits && window.ArnakDeposits.list()) || []).map((r) => ({ t: T(r.d), a: r.a })).filter((r) => r.t > base.t && r.t <= last.t);
    const net = dep.reduce((s, r) => s + r.a, 0), gain = last.v - base.v - net;
    /* return: month by month between known values (Modified Dietz), chained; approximate whenever money moved in between */
    const s0 = real.slice(bi).findIndex((p) => p.v > 0), b0 = s0 < 0 ? null : real[bi + s0];
    const vals = b0 ? [b0, ...real.slice(bi + s0 + 1, n - 1).filter((p) => !p.daily), last].map((p) => ({ date: iso(p.t), value: p.v, status: p.daily || p.now ? 'estimated' : 'verified' })) : [];
    const r = vals.length > 1 && vals[0].date < vals[vals.length - 1].date ? window.ArnakInvest.twr(vals.filter((x, i) => !i || x.date > vals[i - 1].date), dep.map((x) => ({ date: iso(x.t), amount: x.a, status: 'verified' })), vals[0].date, vals[vals.length - 1].date) : null;
    return { pts: win.length >= 2 ? win : pts.slice(-2), base, last, dep, net, gain, vals, pct: r ? r.total : null, approx: !r || !r.exact };
  };
  /* today's total isn't known in full: the gain is measured up to the last day that is */
  window.mnUpto = (w) => (w.last.now ? '' : $t('investments.to', { x: window.ArnakText.short(w.last.t.toISOString()) }));
  /* how exact a return is: shown on hover (desktop) or in the return's details (phone), not beside the figure */
  window.mnRetNote = (w) => (w && w.pct != null && w.approx ? $t('investments.estimatedReturnThePortfoliosValue') : '');
  window.MN_RANGES = [['5d', $t('common.past5Days')], ['1m', $t('common.pastMonth')], ['6m', $t('common.past6Months')], ['ytd', $t('common.yearToDate')], ['1y', $t('common.pastYear')], ['all', $t('common.all')]];
  dash.draw('pf_chip', (e) => {
    const d = dash.data('pf_line'), miss = ((dash.data('worth').data || [])[0] || {}).missing_inv || []; e.replaceChildren();
    if (miss.length) e.append(M.el('span', 'mn-miss', $t('investments.missing', { x: miss.join(', ') })));
    if (d.status !== 'ok' || d.data.length < 2) return;
    const rg = (window.MN_VIEW && window.MN_VIEW.range) || '1y';
    const w = window.mnPfWin(d.data, rg); if (w.pct == null) return;
    const diff = w.gain, c = M.chip(w.pct);
    const lab = (rg === 'all' ? window.mnAllLabel() : (window.MN_RANGES.find((r) => r[0] === rg) || [, ''])[1]) + window.mnUpto(w);
    const money = (diff >= 0 ? '+' : '−') + window.ArnakText.sign + Math.round(Math.abs(diff)).toLocaleString('en-US'), part = '(' + c.textContent.replace(/\s*[↑↓]$/, '') + ')';
    /* the money and the return can point different ways when deposits came in: then each gets its own colour */
    if (Math.round(diff) && Math.abs(w.pct) >= 0.0005 && diff > 0 !== w.pct > 0) { c.className = 'mn-chip flat'; c.append(M.el('span', diff > 0 ? 'up' : 'dn', '\u2066' + money + '\u2069'), ' ', M.el('span', w.pct > 0 ? 'up' : 'dn', '\u2066' + part + '\u2069'), M.el('span', null, ' · ' + lab)); c.firstChild.remove(); }
    else c.textContent = '\u2066' + money + ' ' + part + '\u2069 · ' + lab;
    c.title = window.mnRetNote(w); e.append(c);
  });
  dash.draw('pf_ranges', (e) => {
    const d = dash.data('pf_line'); e.replaceChildren();
    if (d.status !== 'ok' || d.data.length < 2) return;
    const cur = (window.MN_VIEW && window.MN_VIEW.range) || '1y';
    for (const [k, lab] of window.MN_RANGES) {
      const w = window.mnPfWin(d.data, k), ch = w.pct;
      const b = M.el('button', 'pf-rg' + (k === cur ? ' on' : '')); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(k === cur)); b.title = window.mnRetNote(w);
      const pc = M.el('b', ch == null ? 'flat' : Math.abs(ch) < 0.0005 ? 'flat' : ch > 0 ? 'good' : 'bad');
      if (ch == null) pc.textContent = '—';
      else { const sg = (ch > 0 ? '+' : ch < 0 ? '−' : ''); pc.append(M.el('span', 'l', '\u2066' + sg + Math.abs(ch * 100).toFixed(2) + '%\u2069'), M.el('span', 's', '\u2066' + sg + Math.abs(ch * 100).toFixed(1) + '%\u2069')); }
      const SH = { '1d': $t('common.1d'), '5d': $t('common.5d'), '1m': $t('investments.1m'), '3m': $t('common.3m'), '6m': $t('common.6m'), ytd: $t('investments.ytd'), '1y': $t('common.1y'), all: $t('common.all') };
      b.append(M.el('span', 'l', k === 'all' ? window.mnAllLabel(true) : lab), M.el('span', 's', k === 'all' ? window.mnAllLabel(true) : SH[k]), pc);
      b.addEventListener('click', () => { window.MN_VIEW.allOld = k === 'all' && window.MN_VIEW.range === 'all' ? !window.MN_VIEW.allOld : false; window.MN_VIEW.range = k; dash.draw('pf_chart'); dash.draw('pf_chip'); dash.draw('pf_ranges'); });
      e.append(b);
    }
    if (window.ArnakPerf) window.ArnakPerf.ranges(e);
  });
  document.querySelectorAll('.pf-mode button').forEach((b) => b.addEventListener('click', () => {
    window.MN_VIEW.pfJumps = b.dataset.m === 'jumps';
    window.MN_VIEW.pfMode = b.dataset.m && b.dataset.m !== 'jumps' ? b.dataset.m : null;
    dash.draw('pf_chip');
    document.querySelectorAll('.pf-mode button').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', String(x === b)); });
    dash.draw('pf_chart'); if (window.ArnakPerf) dash.draw('pf_ranges');
  }));
  dash.draw('worth_total', (e) => {
    const d = dash.data('worth'); if (d.status === 'loading') return;
    e.classList.remove('dash-skeleton'); e.textContent = d.status === 'ok' && d.data[0] ? M.ils(d.data[0].owned ?? d.data[0].total) : '—';
  });
  dash.draw('checked', (e) => {
    const d = dash.data('live_prices'); if (d.status === 'loading') return;
    const r = d.status === 'ok' ? d.data.find((x) => x.name === 'Prices checked') : null;
    const t = r && r.text ? String(r.text) : '';
    const today = $today();
    e.textContent = $t('investments.portfolioSavingsAndBank', { date: (t ? $t('investments.checked', { date: (t.slice(0, 10) === today ? $t('investments.today2') : M.dayHe(t.slice(0, 10)) + ' '), x: t.slice(11, 16) }) : $t('investments.pricesNotCheckedYet')) });
  });
  /* the value over time, with a dot for each deposit. pts: { t, v, daily, now }; moves: { t, a }; o: money (how an amount is written), name, put (the line of what was paid in) */
  window.mnValueChart = (box, pts, moves, short, o = {}) => {
    const w = box.clientWidth || 500, h = box.clientHeight || 300, padB = 22, padL = 46, all = o.put ? [...pts, ...o.put] : pts;
    const x = d3.scaleUtc(d3.extent(pts, (p) => p.t), [padL, w - 6]);
    const y = d3.scaleLinear([d3.min(all, (p) => p.v) * 0.92, d3.max(all, (p) => p.v) * 1.04], [h - padB, 8]).nice();
    const svg = d3.select(box).append('svg').attr('width', w).attr('height', h).attr('viewBox', `0 0 ${w} ${h}`).attr('role', 'img').attr('aria-label', o.name || $t('investments.excellencePortfolioValueOverTime', { broker: M.brokerName() }));
    const yt = y.ticks(4), small = yt.length > 1 && yt[1] - yt[0] < 1000;
    svg.append('g').selectAll('line').data(yt).join('line').attr('x1', padL).attr('x2', w).attr('y1', y).attr('y2', y).attr('stroke', '#26272B');
    svg.append('g').selectAll('text').data(yt).join('text').attr('x', padL - 6).attr('y', (v) => y(v) + 4).attr('text-anchor', 'end').attr('font-size', 11).attr('fill', '#8C8F94').attr('class','mn-amt').text((v) => (small ? Math.round(v).toLocaleString('en-US') : Math.round(v / 1000) + 'K'));
    /* long views: one tick and divider per year; shorter views: the usual ticks, each with a divider */
    const spanDays = (x.domain()[1] - x.domain()[0]) / 864e5, yearly = spanDays > 730;
    const xt = yearly ? x.ticks(d3.utcYear.every(1)).filter((t) => x(t) > padL + 1) : x.ticks(Math.max(2, Math.min(Math.floor(w / 110), pts.length < 5 ? pts.length : 99)));
    svg.append('g').selectAll('line').data(xt).join('line').attr('x1', x).attr('x2', x).attr('y1', 8).attr('y2', h - padB).attr('stroke', '#2E3036').attr('stroke-width', 1);
    svg.append('g').selectAll('text').data(xt).join('text').attr('x', x).attr('y', h - 4).attr('text-anchor', 'middle').attr('font-size', 11).attr('fill', '#8C8F94').text((t) => (yearly ? String(t.getUTCFullYear()) : (short ? $d({ day: 'numeric', month: 'short', timeZone: 'UTC' }) : $d({ month: 'short', year: '2-digit', timeZone: 'UTC' })).format(t)));
    svg.append('path').attr('d', d3.line().x((p) => x(p.t)).y((p) => y(p.v))(pts)).attr('fill', 'none').attr('stroke', '#EE5F1E').attr('stroke-width', 2).attr('stroke-linejoin', 'round');
    if (o.put) svg.append('path').attr('d', d3.line().x((p) => x(p.t)).y((p) => y(p.v)).curve(d3.curveStepAfter)(o.put)).attr('fill', 'none').attr('stroke', '#8F929A').attr('stroke-width', 1.5).attr('stroke-dasharray', '5 4');
    const peak = pts.reduce((a, b) => (b.v > a.v ? b : a));
    /* deposit points: on the line at the deposit date */
    const vAt = (t) => { let i = pts.findIndex((p) => p.t >= t); if (i <= 0) return pts[Math.max(i, 0)].v; if (i < 0) return pts[pts.length - 1].v; const a = pts[i - 1], b = pts[i]; return a.v + (b.v - a.v) * ((t - a.t) / (b.t - a.t || 1)); };
    const t0 = pts[0].t;
    const deps = moves.map((r) => ({ ...r })).filter((r) => r.t >= t0 && r.t <= pts[pts.length - 1].t).map((r) => Object.assign(r, { v: vAt(r.t) }));
    const kfmt = (a) => (a >= 0 ? '+' : '−') + (Math.abs(a) >= 1000 ? (Math.round(Math.abs(a) / 100) / 10).toString().replace(/\.0$/, '') + 'K' : Math.round(Math.abs(a)));
    const dg = svg.append('g');
    for (const r of deps) {
      const cx = x(r.t), cy = y(r.v), inn = r.a >= 0;
      dg.append('circle').attr('cx', cx).attr('cy', cy).attr('r', 4.5).attr('fill', inn ? '#30A46C' : '#1A1B1E').attr('stroke', inn ? '#1A1B1E' : '#8C8F94').attr('stroke-width', inn ? 1.5 : 2);
    }
    const mark = svg.append('g');
    const tip = M.el('div', 'mn-tip'); tip.hidden = true; box.append(tip);
    const show = (p, label) => {
      mark.selectAll('*').remove();
      mark.append('line').attr('x1', x(p.t)).attr('x2', x(p.t)).attr('y1', 6).attr('y2', h - padB).attr('stroke', '#E5484D').attr('stroke-width', 1.5);
      mark.append('rect').attr('x', x(p.t) - 5).attr('y', y(p.v) - 5).attr('width', 10).attr('height', 10).attr('transform', `rotate(45 ${x(p.t)} ${y(p.v)})`).attr('fill', '#E5484D').attr('stroke', '#1A1B1E').attr('stroke-width', 2);
      const dl = p.now ? $t('common.today') : p.daily ? $d({ day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(p.t) : $d({ month: 'long', year: 'numeric', timeZone: 'UTC' }).format(p.t);
      tip.replaceChildren(document.createTextNode(dl + (label ? ' · ' + label : '')), Object.assign(M.el('b'), { textContent: o.money ? o.money(p.v) : M.ils(p.v) }));
      tip.hidden = false;
      tip.style.left = Math.min(Math.max(x(p.t), 80), w - 80) + 'px'; tip.style.transform = 'translateX(-50%)'; tip.style.top = Math.max(y(p.v) - 58, -8) + 'px';
    };
    const hov = (ev) => {
      const [mx] = d3.pointer(ev); const t = x.invert(mx);
      const dn = deps.reduce((a, b) => (!a || Math.abs(x(b.t) - mx) < Math.abs(x(a.t) - mx) ? b : a), null);
      if (dn && Math.abs(x(dn.t) - mx) < (ev.pointerType === 'mouse' ? 10 : 16)) { show({ t: dn.t, v: dn.v, daily: true }, (dn.a >= 0 ? $t('investments.deposit') : $t('investments.withdrawal')) + (o.money ? o.money(Math.abs(dn.a)) : window.ArnakText.sign + Math.round(Math.abs(dn.a)).toLocaleString('en-US'))); return; }
      const p = pts.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a)); show(p, p === peak ? $t('investments.high') : '');
    };
    svg.append('rect').attr('x', padL).attr('width', w - padL).attr('height', h).attr('fill', 'transparent').on('pointermove', hov).on('pointerdown', hov).on('pointerleave', (ev) => { if (ev.pointerType === 'mouse') show(peak, $t('investments.high')); });
    show(peak, $t('investments.high'));
  };
  /* each year as its own line. allS: { Y, pts: { x: day of the year, v: return, t } } */
  window.mnSeasons = (box, allS) => {
      const COLY = ['#5B8CFF', '#3DD68C', '#F5B454', '#E5577F', '#B57BFF', '#4FC3D9'], doy = (t) => (t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5;
      if (!allS.length) return;
      const yMax = allS[allS.length - 1].Y, yMin = allS[0].Y;
      allS.forEach((s2) => { s2.c = COLY[(yMax - s2.Y) % COLY.length]; });
      const V = window.MN_VIEW;
      if (!(V.seaFrom >= yMin && V.seaFrom <= yMax)) V.seaFrom = yMin;
      if (!(V.seaTo >= yMin && V.seaTo <= yMax) || V.seaTo < V.seaFrom) V.seaTo = yMax;
      /* top bar: year-range slider and the Average switch */
      const bar = M.el('div', 'sea-bar');
      const avgB = M.el('button', 'sea-avg' + (V.seaAvg ? ' on' : '')); avgB.type = 'button'; avgB.setAttribute('aria-pressed', String(!!V.seaAvg));
      avgB.innerHTML = '<svg width="18" height="10" viewBox="0 0 18 10" aria-hidden="true"><path d="M1 8 L5 4 L9 6 L13 2 L17 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2 2" stroke-linecap="round"/></svg>';
      avgB.append(M.el('span', '', $t('common.average')));
      const rgW = M.el('div', 'sea-rg'); const many = yMax > yMin;
      if (many) {
        /* pointer-driven: the thumb follows the finger freely, the years update as it crosses each midpoint, and on release it eases onto the nearest year */
        const span = yMax - yMin, fr = (Y) => (Y - yMin) / span;
        const lo = M.el('span', 'n e'), hi = M.el('span', 'n e');
        const tr = M.el('div', 'tr'); const fill = M.el('i', 'fill'); tr.append(fill);
        for (let Y = yMin; Y <= yMax; Y++) { const tk = M.el('b', 'tk'); tk.style.left = (fr(Y) * 100) + '%'; tr.append(tk); }
        const mkT = (lab) => { const wr = M.el('span', 'tw'); const k = M.el('span', 'th'); k.tabIndex = 0; k.setAttribute('role', 'slider'); k.setAttribute('aria-label', lab); k.setAttribute('aria-valuemin', yMin); k.setAttribute('aria-valuemax', yMax); wr.append(k); tr.append(wr); return { wr, k, f: 0 }; };
        const A = mkT($t('investments.fromYear')), B = mkT($t('investments.toYear'));
        A.f = fr(V.seaFrom); B.f = fr(V.seaTo);
        const place = () => {
          A.wr.style.transform = `translateX(${A.f * 100}%)`; B.wr.style.transform = `translateX(${B.f * 100}%)`;
          fill.style.transform = `translateX(${A.f * 100}%) scaleX(${Math.max(B.f - A.f, 0.0001)})`;
          lo.textContent = String(V.seaFrom); hi.textContent = String(V.seaTo);
          A.k.setAttribute('aria-valuenow', V.seaFrom); B.k.setAttribute('aria-valuenow', V.seaTo);
        };
        const setY = (T, Y) => { const key = T === A ? 'seaFrom' : 'seaTo'; if (V[key] !== Y) { V[key] = Y; place(); paint(); } };
        let drag = null;
        const move = (ev) => {
          if (!drag) return; const r = tr.getBoundingClientRect();
          let f = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width));
          if (drag === A) f = Math.min(f, B.f); else f = Math.max(f, A.f);
          drag.f = f; setY(drag, yMin + Math.round(f * span)); place();
        };
        const end = () => { if (!drag) return; const T = drag; drag = null; tr.classList.remove('drag'); T.k.classList.remove('on'); T.f = fr(T === A ? V.seaFrom : V.seaTo); place(); };
        tr.addEventListener('pointerdown', (ev) => {
          if (ev.button > 0) return;
          const r = tr.getBoundingClientRect(), f = (ev.clientX - r.left) / r.width;
          drag = ev.target === A.k ? A : ev.target === B.k ? B : (Math.abs(f - A.f) < Math.abs(f - B.f) || (A.f === B.f && f < A.f) ? A : B);
          tr.classList.add('drag'); drag.k.classList.add('on'); tr.setPointerCapture(ev.pointerId); drag.k.focus({ preventScroll: true }); move(ev); ev.preventDefault();
        });
        tr.addEventListener('pointermove', move); tr.addEventListener('pointerup', end); tr.addEventListener('pointercancel', end); tr.addEventListener('lostpointercapture', end);
        for (const T of [A, B]) T.k.addEventListener('keydown', (ev) => {
          const d = ev.key === 'ArrowRight' || ev.key === 'ArrowUp' ? 1 : ev.key === 'ArrowLeft' || ev.key === 'ArrowDown' ? -1 : 0; if (!d) return; ev.preventDefault();
          const cur = T === A ? V.seaFrom : V.seaTo; let Y = Math.min(yMax, Math.max(yMin, cur + d));
          if (T === A) Y = Math.min(Y, V.seaTo); else Y = Math.max(Y, V.seaFrom);
          setY(T, Y); T.f = fr(Y); place();
        });
        place();
        rgW.append(lo, tr, hi);
      }
      bar.append(avgB);
      const cv = M.el('div', 'sea-cv' + (many ? ' has-rg' : ''));
      const bot = M.el('div', 'sea-bot'); bot.append(rgW);
      box.append(bar, cv); if (many) box.append(bot);
      avgB.addEventListener('click', () => { V.seaAvg = !V.seaAvg; avgB.classList.toggle('on', V.seaAvg); avgB.setAttribute('aria-pressed', String(V.seaAvg)); paint(); });
      const fmtP = (v) => '⁦' + (v < 0 ? '−' : '') + Math.abs(v * 100).toFixed(2) + '%⁩';
      function paint() {
        cv.replaceChildren();
        const series = allS.filter((s2) => s2.Y >= V.seaFrom && s2.Y <= V.seaTo);
        /* the average: at each day, the mean of the shown years that have data on that day (needs two or more) */
        let avg = null;
        if (V.seaAvg && series.length > 1) {
          const at = (s2, x) => { const p = s2.pts; if (x < p[0].x || x > p[p.length - 1].x) return null; let i = p.findIndex((q) => q.x >= x); if (i <= 0) return p[0].v; const A = p[i - 1], B = p[i]; return A.v + (B.v - A.v) * ((x - A.x) / (B.x - A.x || 1)); };
          avg = { Y: $t('common.average'), c: '#E8E9EB', avg: true, pts: [] };
          for (let x = 0; x <= 365; x += 2) { const vs = series.map((s2) => at(s2, x)).filter((v) => v != null); if (vs.length > 1) avg.pts.push({ x, v: vs.reduce((a, v) => a + v, 0) / vs.length }); }
          if (avg.pts.length < 2) avg = null;
        }
        const w = cv.clientWidth || box.clientWidth || 500, h = cv.clientHeight || 260, padB = 44, padL = 46;
        const xS = d3.scaleLinear([0, 365], [padL, w - 6]);
        const ext = d3.extent([...series, ...(avg ? [avg] : [])].flatMap((s2) => s2.pts.map((p) => p.v)));
        const yS = d3.scaleLinear([Math.min(ext[0] || 0, 0) * 1.1, Math.max(ext[1] || 0, 0) * 1.1], [h - padB - 8, 10]).nice();
        const svg = d3.select(cv).append('svg').attr('width', w).attr('height', h).attr('viewBox', `0 0 ${w} ${h}`).attr('role', 'img').attr('aria-label', $t('investments.portfolioReturnInEachYear'));
        const yt = yS.ticks(4);
        svg.append('g').selectAll('line').data(yt).join('line').attr('x1', padL).attr('x2', w).attr('y1', yS).attr('y2', yS).attr('stroke', (v) => (v === 0 ? '#4A4C52' : '#26272B'));
        svg.append('g').selectAll('text').data(yt).join('text').attr('x', padL - 6).attr('y', (v) => yS(v) + 4).attr('text-anchor', 'end').attr('font-size', 11).attr('fill', '#8C8F94').text((v) => Math.round(v * 100) + '%');
        const mon = [0, 2, 4, 6, 8, 10].map((m) => ({ m, x: doy(new Date(Date.UTC(2001, m, 1))) }));
        svg.append('g').selectAll('text').data(mon).join('text').attr('x', (o) => xS(o.x)).attr('y', h - padB + 16).attr('text-anchor', 'middle').attr('font-size', 11).attr('fill', '#8C8F94').text((o) => $d({ month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2001, o.m, 1))));
        const L = d3.line().x((p) => xS(p.x)).y((p) => yS(p.v));
        const top = series.length ? series[series.length - 1] : null;
        series.forEach((s2) => { const cur = s2 === top && s2.Y === yMax; svg.append('path').attr('d', L(s2.pts)).attr('fill', 'none').attr('stroke', s2.c).attr('stroke-width', cur ? 2.4 : 1.4).attr('stroke-opacity', cur ? 1 : 0.85).attr('stroke-linejoin', 'round');
          const e2 = s2.pts[s2.pts.length - 1]; if (cur) svg.append('circle').attr('cx', xS(e2.x)).attr('cy', yS(e2.v)).attr('r', 4.5).attr('fill', s2.c).attr('stroke', '#17181B').attr('stroke-width', 2); });
        if (avg) svg.append('path').attr('d', L(avg.pts)).attr('fill', 'none').attr('stroke', avg.c).attr('stroke-width', 2).attr('stroke-dasharray', '1.5 4').attr('stroke-linecap', 'round');
        /* TradingView-style readout: a floating box by the hover line (years with dots and %), the date on the axis, a legend underneath */
        const tipB = M.el('div', 'sea-tip'); tipB.hidden = true; const dateB = M.el('div', 'sea-date'); dateB.hidden = true;
        const lg = M.el('div', 'sea-lg');
        const rows = [...series].reverse(); if (avg) rows.push(avg);
        for (const s2 of rows) { const it = M.el('span', 'it' + (s2.avg ? ' av' : '')); const dot = M.el('i'); dot.style.background = s2.c; it.append(dot, M.el('span', s2.avg ? '' : 'n', String(s2.Y))); lg.append(it); }
        cv.append(tipB, dateB, lg);
        const mark = svg.append('g');
        const read = (xd) => {
          mark.selectAll('*').remove();
          if (xd == null) { tipB.hidden = true; dateB.hidden = true; return; }
          const X = xS(xd);
          mark.append('line').attr('x1', X).attr('x2', X).attr('y1', 8).attr('y2', h - padB).attr('stroke', '#5E6168').attr('stroke-dasharray', '3 3');
          tipB.replaceChildren();
          for (const s2 of rows) {
            const p = s2.pts.reduce((a2, b2) => (Math.abs(b2.x - xd) < Math.abs(a2.x - xd) ? b2 : a2)); const ok = Math.abs(p.x - xd) <= 6;
            const row = M.el('div', 'r' + (s2.avg ? ' av' : '')); const dot = M.el('i'); dot.style.background = s2.c;
            row.append(dot, M.el('span', 'y' + (s2.avg ? '' : ' n'), String(s2.Y)), M.el('b', 'n', ok ? fmtP(p.v) : '—')); tipB.append(row);
            if (ok) mark.append('circle').attr('cx', xS(p.x)).attr('cy', yS(p.v)).attr('r', s2.avg ? 3.5 : 4.5).attr('fill', s2.c).attr('stroke', '#17181B').attr('stroke-width', 2);
          }
          tipB.hidden = false; dateB.hidden = false;
          dateB.textContent = $d({ day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2001, 0, 1) + xd * 864e5));
          const tw = tipB.offsetWidth || 130; let Lx = X + 12; if (Lx + tw > w - 4) Lx = X - 12 - tw;
          tipB.style.left = Lx + 'px'; tipB.style.top = '6px';
          dateB.style.left = Math.min(Math.max(X, 30), w - 30) + 'px'; dateB.style.top = (h - padB + 2) + 'px';
        };
        svg.append('rect').attr('x', padL).attr('width', w - padL).attr('height', h).attr('fill', 'transparent')
          .on('pointermove', (ev) => read(Math.max(0, Math.min(365, xS.invert(d3.pointer(ev)[0]))))).on('pointerdown', (ev) => read(Math.max(0, Math.min(365, xS.invert(d3.pointer(ev)[0]))))).on('pointerleave', (ev) => { if (ev.pointerType === 'mouse') read(null); });
        read(null);
      }
      paint();
  };
  dash.draw('pf_chart', (box) => {
    const d = dash.data('pf_line'); if (d.status === 'loading') return;
    box.replaceChildren();
    if (d.status === 'error') { M.failed(box, $t('investments.yourPortfolioHistory')); return; }
    if (d.status === 'ok' && !window.ArnakText.home) { box.append(M.el('div', 'pf-none', $t(d.data.length || ((dash.data('holdings').data || []).some((h) => h.kind === 'invest' && h.value != null)) ? 'investments.notInThisCurrency' : 'investments.addFirst'))); return; }
    if (d.status !== 'ok' || d.data.length < 2) return;
    const mode = window.MN_VIEW && window.MN_VIEW.pfMode, rg0 = mode || (window.MN_VIEW && window.MN_VIEW.range) || '1y', rg = rg0;
    if (rg0 === 'cmp' && window.ArnakPerf) { window.ArnakPerf.chart(box); return; }
    if (rg0 === 'seas') {
      /* each calendar year as its own line: return since Jan 1 (or since the first day there is data), deposits and withdrawals taken out */
      /* uses the line where each deposit is a jump on its own day, so taking the deposit out leaves a clean return */
      const all = d.data.map((r) => ({ t: new Date(r.date + 'T00:00:00Z'), v: r.vj != null ? r.vj : r.value })).sort((a, b) => a.t - b.t);
      const dep = ((window.ArnakDeposits && window.ArnakDeposits.list()) || []).map((r) => ({ t: new Date(r.d + 'T00:00:00Z'), a: +r.a || 0 }));
      const doy = (t) => (t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5;
      const allS = [...new Set(all.map((p) => p.t.getUTCFullYear()))].sort().map((Y) => {
        /* start from last year's closing value when there is one; skip days before any money was in */
        const prev = all.filter((p) => p.t.getUTCFullYear() < Y).pop();
        const ps = all.filter((p) => p.t.getUTCFullYear() === Y && p.v > 0); if (!ps.length) return null;
        const b0 = prev && prev.v > 0 ? prev : ps[0]; const out = [];
        if (b0 === prev) out.push({ x: 0, v: 0, t: new Date(Date.UTC(Y, 0, 1)) });
        for (const p of ps) { if (p === b0) { out.push({ x: doy(p.t), v: 0, t: p.t }); continue; } const ds = dep.filter((x) => x.t > b0.t && x.t <= p.t), nd = ds.reduce((a, x) => a + x.a, 0);
          /* money added mid-year counts only for the part of the year it was invested (Modified Dietz) */
          const span = (p.t - b0.t) || 1, cap = b0.v + ds.reduce((a, x) => a + x.a * ((p.t - x.t) / span), 0);
          out.push({ x: doy(p.t), v: cap > 0 ? (p.v - b0.v - nd) / cap : 0, t: p.t }); }
        if (out.length < 2) return null;
        return { Y, pts: out };
      }).filter(Boolean);
      window.mnSeasons(box, allS);
      return;
    }
    const win = window.mnPfWin(d.data, rg === '1d' ? '5d' : rg); let pts = win.pts;
    const short = ['1d', '5d', '1m', '3m'].includes(rg);
    window.mnValueChart(box, pts, ((window.ArnakDeposits && window.ArnakDeposits.list()) || []).map((r) => ({ t: new Date(r.d + 'T00:00:00Z'), a: r.a })), short);
  });
  dash.draw('trades', (box) => {
    const d = dash.data('trades'); if (d.status === 'loading') return;
    box.replaceChildren();
    if (d.status === 'error') { M.failed(box, $t('investments.yourActivity')); return; }
    if (d.status !== 'ok' || !d.data.length) { box.append(M.el('div', 'mn-empty', $t('investments.noActivity'))); return; }
    for (const r of d.data) {
      const row = M.el('div', 'mn-tr');
      window.mnClickable(row, r.key, r.name);
      const nm = M.el('div', 'w', r.name);
      const u = r.units != null ? $t('investments.units', { x: r.units.toLocaleString('en-US', { maximumFractionDigits: 4 }) }) : '';
      const pr = r.price != null ? M.curTxt(r.price, r.currency) : '';
      nm.append(M.el('small', null, M.dayShort(r.date) + (u ? ' · ' + u : '') + (pr ? ' · ' + pr : '')));
      const amt = r.total == null ? '—' : r.currency === 'ILS' ? M.ils(r.total) : M.curTxt(Math.round(r.total), r.currency, 0);
      const buy = r.kind !== 'sell' && r.kind !== 'transfer_out' && r.kind !== 'expired';
      const pill = M.el('span', 'mn-pill ' + (buy ? 'buy' : 'sell'), r.kind === 'buy' ? $t('common.buy') : r.kind === 'sell' ? $t('common.sell') : r.kind === 'rights' ? $t('common.bonus') : r.kind === 'expired' ? $t('common.expired') : /transfer/.test(r.kind) ? $t('common.transfer') : $t('common.change'));
      const rr = M.el('div', 'r'); rr.append(M.el('span', 'n', amt), pill);
      row.append(M.hlogo(r), nm, rr);
      box.append(row);
    }
  });
  /* what the Ledger leaves open, in words: shown under the table and on the phone, and told to the assistant */
  const KIND = { dividend: $t('investments.dividend'), dividend_tax: $t('investments.dividendTax'), fee: $t('investments.fee'), buy: $t('common.buy'), sell: $t('common.sell'), rights: $t('common.bonus'), expired: $t('common.expired'), transfer_in: $t('common.transfer'), transfer_out: $t('common.transfer') };
  window.mnIssues = () => {
    const p = (dash.data('portfolio').data || [])[0], a = (p && p.issues) || [], out = [], L = a.filter((x) => x.type === 'line');
    if (L.length) out.push((L.length === 1 ? $t('investments.oneRowWasntMatchedTo') : $t('investments.rowsWerentMatchedToA', { n: L.length })) + L.slice(0, 4).map((x) => (KIND[x.kind] || x.kind) + ' ' + x.symbol + ' ' + atTxt(x.date, true).slice(2)).join(', ') + (L.length > 4 ? $t('investments.andMore') : ''));
    for (const x of a) { if (x.type === 'units') out.push($t('investments.theSheetSaysUnitsThe', { symbol: x.symbol, x: x.sheet, x2: x.ledger })); if (x.type === 'oversold') out.push($t('investments.moreUnitsSoldThanBought', { symbol: x.symbol })); }
    return out;
  };
  dash.draw('inv_issues', (e) => { e.replaceChildren(...window.mnIssues().map((t) => M.el('div', null, t))); e.hidden = !e.childNodes.length; });
  dash.draw('assets_rows', (tb) => {
    const d = dash.data('holdings'); if (d.status === 'loading') return;
    tb.replaceChildren();
    if (d.status === 'error') { const tr = M.el('tr'); const td = M.el('td', 'mn-err', $t('investments.couldntLoadYourAssets')); td.colSpan = 8; tr.append(td); tb.append(tr); return; }
    if (d.status !== 'ok') return;
    const af = (window.MN_VIEW && window.MN_VIEW.af) || 'all';
    for (const h of d.data.filter((x) => af === 'all' || (af === 'port') === ['main', 'invest'].includes(x.kind))) {
      const tr = M.el('tr'); tr.dataset.key = h.key; window.mnClickable(tr, h.key, h.name);
      const a = M.el('span', 'mn-act'); const nm = M.el('span', null, h.name); nm.append(M.el('small', null, h.sub));
      a.append(M.hlogo(h), nm);
      const td1 = M.el('td'); td1.append(a);
      const day = h.day == null ? (h.at ? atTxt(h.at) : '—') : (h.day >= 0 ? '▲ ' : '▼ ') + M.P1(h.day);
      let pl = '—', plc = 'n';
      if (h.pl != null) { pl = (h.pl >= 0 ? '+' : '−') + M.ils(Math.abs(h.pl)) + ' · ' + M.P1(h.pl_pct); plc = 'n ' + (h.pl >= 0 ? 'up' : 'dn'); }
      else if (h.yearly != null) { pl = $t('investments.aYear2', { pct: M.P1(h.yearly) }); plc = 'n up'; }
      const wt = h.weight < 0.001 ? $t('common.under01Pct') : (h.weight * 100).toFixed(1) + '%';
      tr.append(td1, M.el('td', null, h.type), M.el('td', 'n', h.price == null ? '—' : priceTxt(h)), M.el('td', 'n ' + (h.day == null ? '' : h.day >= 0 ? 'up' : 'dn'), day), M.el('td', 'n', M.ils(h.value)), M.el('td', 'n', h.cost == null ? '—' : M.ils(h.cost)), M.el('td', plc, pl), M.el('td', h.weight < 0.001 ? '' : 'n', wt));
      tb.append(tr);
    }
    /* sold holdings: folded under one row */
    const cl = ((dash.data('portfolio').data || [])[0] || {}).closed || []; if (!cl.length || af === 'save') return;
    const V = window.MN_VIEW, sum = cl.every((h) => h.net != null) ? cl.reduce((s, h) => s + h.net, 0) : null;
    const tr = M.el('tr', 'mn-clh'), td = M.el('td'), b = M.el('button', 'mn-clb'); td.colSpan = 8; b.type = 'button'; b.setAttribute('aria-expanded', String(!!V.closed));
    b.append(M.el('span', null, $t('investments.closedPositions', { n: cl.length }))); if (sum != null) b.append(M.el('span', 'n ' + (sum >= 0 ? 'up' : 'dn'), (sum >= 0 ? '+' : '−') + M.ils(Math.abs(sum))));
    b.addEventListener('click', () => { V.closed = !V.closed; dash.draw('assets_rows'); const n = document.querySelector('.mn-clb'); if (n) n.focus({ preventScroll: true }); });
    td.append(b); tr.append(td); tb.append(tr); if (!V.closed) return;
    for (const h of cl) {
      const r = M.el('tr', 'mn-cl'); r.dataset.key = h.key; window.mnClickable(r, h.key, h.name);
      const a = M.el('span', 'mn-act'), nm = M.el('span', null, h.name); nm.append(M.el('small', null, h.sub)); a.append(M.hlogo(h), nm); const t1 = M.el('td'); t1.append(a);
      r.append(t1, M.el('td', null, h.type), M.el('td', 'n', M.curTxt(h.sellAvg, h.currency)), M.el('td', null, '—'), M.el('td', null, (h.moved ? $t('common.moved') : $t('common.sold')) + atTxt(h.last, true).slice(2)), M.el('td', 'n', h.costIls == null ? '—' : M.ils(h.costIls)),
        M.el('td', 'n ' + (h.net == null ? '' : h.net >= 0 ? 'up' : 'dn'), h.net == null ? '—' : (h.net >= 0 ? '+' : '−') + M.ils(Math.abs(h.net)) + ' · ' + M.P1(h.net_pct)), M.el('td', null, '—'));
      tb.append(r);
    }
  });
})();

/* portfolio bar (desktop "התיק שלי"): hovering a part shows its name, share, value and profit */
(function () {
  const M = window.MN;
  let tip = null;
  const hide = () => { if (tip) tip.hidden = true; };
  document.addEventListener('pointermove', (e) => {
    const seg = e.target.closest && e.target.closest('#assets .pf-bar .mn-split i');
    if (!seg) { hide(); return; }
    const bar = seg.parentNode, box = seg.closest('.pf-bar'); const i = [...bar.children].indexOf(seg);
    const d = dash.data('holdings'); if (d.status !== 'ok') return;
    const port = d.data.filter((h) => h.excellence); const h = port[i]; if (!h) return;
    const tot = port.reduce((s, x) => s + (x.value || 0), 0) || 1;
    const card = box.closest('#assets');
    if (!tip || !card.contains(tip)) { tip = M.el('div', 'pf-tip'); card.append(tip); }
    const pl = h.pl == null ? null : M.el('span', 'n ' + (h.pl >= 0 ? 'up' : 'dn'), (h.pl >= 0 ? '+' : '−') + M.ils(Math.abs(h.pl)) + ' · ' + M.P1(h.pl_pct));
    tip.replaceChildren(M.el('b', null, h.name), M.el('span', 'n', $t('investments.pctOfPortfolio', { num: (h.value / tot * 100).toFixed(1) })), M.el('span', 'n', M.ils(h.value)));
    if (pl) tip.append(pl);
    tip.hidden = false;
    const cr = card.getBoundingClientRect(), sr = bar.getBoundingClientRect(), tw = tip.offsetWidth;
    let x = e.clientX - cr.left - tw / 2; x = Math.max(12, Math.min(cr.width - tw - 12, x));
    tip.style.left = x + 'px'; tip.style.top = (sr.bottom - cr.top + 8) + 'px';
  });
})();
