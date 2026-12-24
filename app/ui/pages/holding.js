/* ---------- holding details sheet ---------- */
(function () {
  const M = window.MN, el = M.el;
  const USD0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  const USD2 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const sg = (v, f) => (v > 0 ? '+' : v < 0 ? '−' : '') + f(Math.abs(v));
  const toD = (s) => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null; };
  function heldFor(d0) {
    const t = new Date(); let y = t.getFullYear() - d0.getUTCFullYear(), m = t.getMonth() - d0.getUTCMonth(), d = t.getDate() - d0.getUTCDate();
    if (d < 0) { m -= 1; d += 30; } if (m < 0) { y -= 1; m += 12; }
    const Y = y === 0 ? '' : y === 1 ? $t('holding.1Year') : y === 2 ? $t('holding.2Years') : $t('holding.years', { x: y });
    const Mo = m === 0 ? '' : m === 1 ? $t('holding.1Month') : m === 2 ? $t('holding.2Months') : $t('holding.months', { x: m });
    const Dd = d === 0 ? '' : d === 1 ? $t('common.1d') : d === 2 ? $t('holding.2Days') : $t('holding.days', { x: d });
    const p = (y > 0 ? [Y, Mo] : [Mo, Dd]).filter(Boolean);
    return p.length ? p.join($t('common.and')) : $t('common.today');
  }
  const UP = '#3DD68C', DN = '#FF6B6B';
  function head(box, key, name, sub) {
    const h = el('div', 'hs-head'); const t = el('div'); const h3 = el('h3', null, name); h3.id = 'hs-title';
    t.append(h3, el('p', null, sub)); h.append(M.logo(key, name), t); box.append(h);
  }
  function stockChart(box, pts, key, fmtP) {
    const V = window.MN_VIEW; V.hsRange = V.hsRange || {};
    const RANGES = [['1w', $t('holding.1w')], ['1m', $t('common.1m')], ['3m', $t('common.3m')], ['1y', $t('common.1y')], ['all', $t('holding.all')]];
    const cur = V.hsRange[key] || '3m';
    const end = pts[pts.length - 1].t;
    const f0 = new Date(end);
    if (cur === '1w') f0.setUTCDate(f0.getUTCDate() - 7); else if (cur === '1m') f0.setUTCMonth(f0.getUTCMonth() - 1); else if (cur === '3m') f0.setUTCMonth(f0.getUTCMonth() - 3); else if (cur === '1y') f0.setUTCFullYear(f0.getUTCFullYear() - 1); else f0.setTime(0);
    let si = 0; for (let k = 0; k < pts.length; k++) if (pts[k].t <= f0) si = k;
    const P = pts.slice(si);
    const RL = { '1w': $t('holding.overThePastWeek'), '1m': $t('holding.overThePastMonth'), '3m': $t('holding.overThePast3Months'), '1y': $t('holding.overThePastYear'), all: $t('holding.overThePastTwoYears') };
    const base = P[0].v, last = P[P.length - 1], c = last.v >= base ? UP : DN;
    const hd = el('div'), hv = el('div', 'rh-v n'), hc = el('div', 'rh-c n'), hdd = el('div', 'rh-d');
    hd.append(hv, hc, hdd); box.append(hd);
    const setHead = (d) => {
      const ch = d.v - base, pc = base ? ch / base : 0;
      hv.textContent = fmtP(d.v);
      hc.textContent = (ch >= 0 ? '▲ ' : '▼ ') + fmtP(Math.abs(ch)) + ' (' + Math.abs(pc * 100).toFixed(1) + '%)';
      hc.style.color = ch >= 0 ? UP : DN;
      hdd.textContent = d === last ? (d.live ? $t('holding.priceNow') : '') + RL[cur] : M.dayHe(d.date);
    };
    setHead(last);
    const w = Math.max(260, box.clientWidth || 500), h = window.innerWidth >= 960 ? 250 : 170, padY = 10;
    const lo = d3.min(P, (d) => d.v), hi = d3.max(P, (d) => d.v), span = hi - lo || hi * 0.05;
    const yS = d3.scaleLinear().domain([lo - span * 0.08, hi + span * 0.08]).range([h - padY, padY]);
    const xS = d3.scaleLinear().domain([0, P.length - 1]).range([4, w - 4]);
    const wrap = el('div', 'rh-plot'); box.append(wrap);
    const svg = d3.select(wrap).append('svg').attr('viewBox', `0 0 ${w} ${h}`).attr('height', h).attr('role', 'img').attr('aria-label', $t('holding.priceTo', { x: RL[cur], amount: fmtP(base), amount2: fmtP(last.v) })).style('touch-action', 'pan-y');
    svg.append('line').attr('x1', 0).attr('x2', w).attr('y1', yS(base)).attr('y2', yS(base)).attr('stroke', '#8C8F94').attr('stroke-opacity', .5).attr('stroke-dasharray', '1 4').attr('stroke-linecap', 'round');
    const area = d3.area().x((d, i) => xS(i)).y0(h).y1((d) => yS(d.v));
    const gid = 'hsg-' + key; const defs = svg.append('defs'); const g = defs.append('linearGradient').attr('id', gid).attr('x1', 0).attr('x2', 0).attr('y1', 0).attr('y2', 1);
    g.append('stop').attr('offset', '0%').attr('stop-color', c).attr('stop-opacity', .22); g.append('stop').attr('offset', '100%').attr('stop-color', c).attr('stop-opacity', 0);
    svg.append('path').datum(P).attr('fill', `url(#${gid})`).attr('d', area);
    svg.append('path').datum(P).attr('fill', 'none').attr('stroke', c).attr('stroke-width', 2).attr('stroke-linejoin', 'round').attr('stroke-linecap', 'round').attr('d', d3.line().x((d, i) => xS(i)).y((d) => yS(d.v)));
    const cursor = svg.append('line').attr('y1', 0).attr('y2', h).attr('stroke', '#8C8F94').attr('stroke-opacity', .6).attr('opacity', 0);
    const dot = svg.append('circle').attr('r', 4.5).attr('fill', c).attr('stroke', '#1A1B1E').attr('stroke-width', 2).attr('cx', xS(P.length - 1)).attr('cy', yS(last.v));
    const move = (e) => { const r = svg.node().getBoundingClientRect(); const mx = ((e.clientX - r.left) / r.width) * w; const i = Math.max(0, Math.min(P.length - 1, Math.round(xS.invert(mx)))); const d = P[i]; cursor.attr('x1', xS(i)).attr('x2', xS(i)).attr('opacity', 1); dot.attr('cx', xS(i)).attr('cy', yS(d.v)); setHead(d); };
    const leave = () => { cursor.attr('opacity', 0); dot.attr('cx', xS(P.length - 1)).attr('cy', yS(last.v)); setHead(last); };
    svg.on('pointermove', move).on('pointerdown', move).on('pointerleave', leave).on('pointercancel', leave);
    const bar = el('div', 'rh-ranges'); bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', $t('holding.timeRange'));
    for (const [k, t] of RANGES) { const b = el('button', null, t); b.type = 'button'; b.setAttribute('aria-pressed', String(k === cur)); b.style.setProperty('--rh', c); b.addEventListener('click', () => { V.hsRange[key] = k; dash.draw('hsheet'); }); bar.append(b); }
    box.append(bar);
  }
  /* year-over-year: each calendar year's price return since its first trading day, one line per year (same look as the portfolio's "שנים" view) */
  function seasonal(sec, pts) {
    const doy = (t) => (t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5;
    const COLY = ['#5B8CFF', '#3DD68C', '#F5B454', '#E5577F', '#B57BFF', '#4FC3D9'];
    const ys = [...new Set(pts.map((p) => p.t.getUTCFullYear()))].sort();
    const yMax = ys[ys.length - 1];
    const series = ys.map((Y) => { const ps = pts.filter((p) => p.t.getUTCFullYear() === Y); if (ps.length < 3) return null; const b0 = ps[0].v; return { Y, c: COLY[(yMax - Y) % COLY.length], pts: ps.map((p) => ({ x: doy(p.t), v: p.v / b0 - 1 })) }; }).filter(Boolean);
    if (!series.length) return false;
    const V = window.MN_VIEW;
    const hdr = el('div', 'hs-sea-h'); hdr.append(el('h4', null, $t('holding.compareYears')));
    const avgB = el('button', 'sea-avg' + (V.seaAvg ? ' on' : '')); avgB.type = 'button'; avgB.setAttribute('aria-pressed', String(!!V.seaAvg));
    avgB.innerHTML = '<svg width="18" height="10" viewBox="0 0 18 10" aria-hidden="true"><path d="M1 8 L5 4 L9 6 L13 2 L17 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2 2" stroke-linecap="round"/></svg>';
    avgB.append(el('span', null, $t('common.average')));
    if (series.length > 1) hdr.append(avgB);
    const cv = el('div', 'hs-sea'); sec.append(hdr, cv);
    const fmtP = (v) => '⁦' + (v < 0 ? '−' : '') + Math.abs(v * 100).toFixed(2) + '%⁩';
    const paint = () => {
      cv.replaceChildren();
      let avg = null;
      if (V.seaAvg && series.length > 1) {
        const at = (s2, x) => { const p = s2.pts; if (x < p[0].x || x > p[p.length - 1].x) return null; let i = p.findIndex((q) => q.x >= x); if (i <= 0) return p[0].v; const A = p[i - 1], B = p[i]; return A.v + (B.v - A.v) * ((x - A.x) / (B.x - A.x || 1)); };
        avg = { Y: $t('common.average'), c: '#E8E9EB', avg: true, pts: [] };
        for (let x = 0; x <= 365; x += 2) { const vs = series.map((s2) => at(s2, x)).filter((v) => v != null); if (vs.length > 1) avg.pts.push({ x, v: vs.reduce((a, v) => a + v, 0) / vs.length }); }
        if (avg.pts.length < 2) avg = null;
      }
      const w = Math.max(260, cv.clientWidth || 460), h = cv.clientHeight || 250, padB = 44, padL = 44;
      const xS = d3.scaleLinear([0, 365], [padL, w - 6]);
      const ext = d3.extent([...series, ...(avg ? [avg] : [])].flatMap((s2) => s2.pts.map((p) => p.v)));
      const yS = d3.scaleLinear([Math.min(ext[0], 0) * 1.1, Math.max(ext[1], 0) * 1.1], [h - padB - 8, 10]).nice();
      const svg = d3.select(cv).append('svg').attr('width', w).attr('height', h).attr('viewBox', `0 0 ${w} ${h}`).attr('role', 'img').attr('aria-label', $t('holding.theStocksReturnInEach'));
      const yt = yS.ticks(4);
      svg.append('g').selectAll('line').data(yt).join('line').attr('x1', padL).attr('x2', w).attr('y1', yS).attr('y2', yS).attr('stroke', (v) => (v === 0 ? '#4A4C52' : '#26272B'));
      svg.append('g').selectAll('text').data(yt).join('text').attr('x', padL - 6).attr('y', (v) => yS(v) + 4).attr('text-anchor', 'end').attr('font-size', 11).attr('fill', '#8C8F94').text((v) => Math.round(v * 100) + '%');
      const mon = [0, 3, 6, 9].map((m) => ({ m, x: doy(new Date(Date.UTC(2001, m, 1))) }));
      svg.append('g').selectAll('text').data(mon).join('text').attr('x', (o) => xS(o.x)).attr('y', h - padB + 16).attr('text-anchor', 'middle').attr('font-size', 11).attr('fill', '#8C8F94').text((o) => $d({ month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2001, o.m, 1))));
      const L = d3.line().x((p) => xS(p.x)).y((p) => yS(p.v));
      series.forEach((s2) => { const cur = s2.Y === yMax; svg.append('path').attr('d', L(s2.pts)).attr('fill', 'none').attr('stroke', s2.c).attr('stroke-width', cur ? 2.2 : 1.3).attr('stroke-opacity', cur ? 1 : 0.85).attr('stroke-linejoin', 'round');
        if (cur) { const e2 = s2.pts[s2.pts.length - 1]; svg.append('circle').attr('cx', xS(e2.x)).attr('cy', yS(e2.v)).attr('r', 4).attr('fill', s2.c).attr('stroke', '#17181B').attr('stroke-width', 2); } });
      if (avg) svg.append('path').attr('d', L(avg.pts)).attr('fill', 'none').attr('stroke', avg.c).attr('stroke-width', 2).attr('stroke-dasharray', '1.5 4').attr('stroke-linecap', 'round');
      const rows = [...series].reverse(); if (avg) rows.push(avg);
      const tipB = el('div', 'sea-tip'); tipB.hidden = true; const dateB = el('div', 'sea-date'); dateB.hidden = true; const lg = el('div', 'sea-lg');
      for (const s2 of rows) { const it = el('span', 'it' + (s2.avg ? ' av' : '')); const dot = el('i'); dot.style.background = s2.c; it.append(dot, el('span', s2.avg ? null : 'n', String(s2.Y))); lg.append(it); }
      cv.append(tipB, dateB, lg);
      const mark = svg.append('g');
      const read = (xd) => {
        mark.selectAll('*').remove();
        if (xd == null) { tipB.hidden = true; dateB.hidden = true; return; }
        const X = xS(xd); mark.append('line').attr('x1', X).attr('x2', X).attr('y1', 8).attr('y2', h - padB).attr('stroke', '#5E6168').attr('stroke-dasharray', '3 3');
        tipB.replaceChildren();
        for (const s2 of rows) { const p = s2.pts.reduce((a2, b2) => (Math.abs(b2.x - xd) < Math.abs(a2.x - xd) ? b2 : a2)); const ok = Math.abs(p.x - xd) <= 6;
          const row = el('div', 'r' + (s2.avg ? ' av' : '')); const dot = el('i'); dot.style.background = s2.c; row.append(dot, el('span', 'y' + (s2.avg ? '' : ' n'), String(s2.Y)), el('b', 'n', ok ? fmtP(p.v) : '—')); tipB.append(row);
          if (ok) mark.append('circle').attr('cx', xS(p.x)).attr('cy', yS(p.v)).attr('r', s2.avg ? 3.5 : 4).attr('fill', s2.c).attr('stroke', '#17181B').attr('stroke-width', 2); }
        tipB.hidden = false; dateB.hidden = false;
        dateB.textContent = $d({ day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2001, 0, 1) + xd * 864e5));
        const tw = tipB.offsetWidth || 130; let Lx = X + 12; if (Lx + tw > w - 4) Lx = X - 12 - tw;
        tipB.style.left = Lx + 'px'; tipB.style.top = '6px'; dateB.style.left = Math.min(Math.max(X, 30), w - 30) + 'px'; dateB.style.top = (h - padB + 2) + 'px';
      };
      svg.append('rect').attr('x', padL).attr('width', w - padL).attr('height', h).attr('fill', 'transparent').style('touch-action', 'pan-y')
        .on('pointermove', (ev) => read(Math.max(0, Math.min(365, xS.invert(d3.pointer(ev)[0]))))).on('pointerdown', (ev) => read(Math.max(0, Math.min(365, xS.invert(d3.pointer(ev)[0]))))).on('pointerleave', (ev) => { if (ev.pointerType === 'mouse') read(null); });
    };
    avgB.addEventListener('click', () => { V.seaAvg = !V.seaAvg; avgB.classList.toggle('on', V.seaAvg); avgB.setAttribute('aria-pressed', String(V.seaAvg)); paint(); });
    requestAnimationFrame(paint);
    return true;
  }
  function stats() { const st = el('div', 'rh-stats'); st.add = (k, v, cls, sub) => { const d = el('div', 'rh-stat'); d.append(el('span', 'k', k), el('span', 'v n' + (cls ? ' ' + cls : ''), v)); if (sub) d.append(el('span', 'h', sub)); st.append(d); }; return st; }
  const gc = (x) => (x == null ? '' : x >= 0 ? 'up' : 'dn');

  /* a watchlist symbol (opened from the watchlist): same window as the holdings, with the market data from the Watchlist tab */
  function wlSheet(box, label) {
    const W = window.mnWatch; const r = W && W.find(label);
    if (!r) { box.append(el('div', 'mn-empty', $t('holding.noDetailsFound'))); return; }
    const wrap = el('div', 'hs hs-wl'); box.append(wrap);
    const h = el('div', 'hs-head'); const t = el('div'); const h3 = el('h3', null, r.label); h3.id = 'hs-title';
    t.append(h3, el('p', null, [r.name, r.sym.includes(':') ? r.sym.split(':')[0] : ''].filter(Boolean).join(' · ')));
    const gl = el('a', 'hs-gf', 'Google Finance'); gl.href = W.gfUrl(r); gl.target = '_blank'; gl.rel = 'noopener noreferrer';
    h.append(W.logo(r.label, 'big'), t, gl); wrap.append(h);
    const d = W.dec(r), pre = r.cur === 'USD' ? '$' : '';
    const fmtP = (v) => pre + v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
    const C1 = el('div', 'hs-cols'), A1 = el('div'), B1 = el('div'); C1.append(A1, B1); wrap.append(C1);
    const C2 = el('div', 'hs-cols even'), A2 = el('div'), B2 = el('div'); C2.append(A2, B2);
    const long = W.long(r);
    const src = long && long.length > 10 ? long : r.hist.map((v, i) => ({ date: r.dates[i] || '', v })).filter((p) => p.date);
    const pts = src.map((p) => ({ date: p.date, t: new Date(p.date + 'T00:00:00Z'), v: p.v }));
    if (pts.length && r.price != null) {
      const tKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
      const L = pts[pts.length - 1];
      if (L.date < tKey && r.price !== L.v) pts.push({ date: tKey, t: new Date(tKey + 'T00:00:00Z'), v: r.price, live: true }); else if (L.date === tKey) { L.v = r.price; L.live = true; }
    }
    const chartBox = el('div'); A1.append(chartBox);
    if (pts.length > 1) stockChart(chartBox, pts, 'wl-' + r.label, fmtP); else chartBox.append(el('div', 'mn-empty', $t('holding.noPriceHistory')));
    if (!long) A1.append(el('p', 'hs-note', $t('holding.loadingTwoYearsOfHistory')));
    const sec = el('div', 'hs-sec'); sec.append(el('h4', null, $t('holding.keyFigures'))); const st = stats();
    if (r.ch != null) st.add($t('common.today'), sg(r.ch, fmtP), gc(r.ch), (r.pct >= 0 ? '+' : '−') + Math.abs(r.pct || 0).toFixed(2) + '%');
    if (r.open) st.add($t('holding.open'), fmtP(r.open));
    if (r.dlo != null && r.dhi) st.add($t('holding.dayRange'), fmtP(r.dlo) + ' – ' + fmtP(r.dhi));
    if (r.lo != null && r.hi) st.add($t('holding.52WeekRange'), fmtP(r.lo) + ' – ' + fmtP(r.hi));
    if (r.cap) st.add($t('holding.marketCap'), pre + W.big(r.cap));
    if (r.pe) st.add($t('holding.pERatio'), r.pe.toFixed(2));
    if (r.eps) st.add($t('holding.earningsPerShareEps'), fmtP(r.eps));
    if (r.beta) st.add($t('holding.beta'), r.beta.toFixed(2), '', $t('holding.volatilityVsTheMarket'));
    if (r.sma) st.add($t('holding.150DayAverage'), fmtP(r.sma), r.dist >= 0 ? 'up' : 'dn', (r.dist >= 0 ? '+' : '−') + Math.abs(r.dist).toFixed(1) + '% ' + (r.dist >= 0 ? $t('holding.aboveIt') : $t('holding.belowIt')));
    if (r.atr) st.add($t('holding.averageDailyMoveAtr'), fmtP(r.atr), '', r.price ? $t('holding.pctADay', { num: (r.atr / r.price * 100).toFixed(1) }) : '');
    if (r.sma && r.atr) { const k = W.cfg().atr, stop = r.sma - k * r.atr; st.add($t('holding.byYourRule'), $t('holding.entry', { amount: fmtP(r.sma) }), '', $t('holding.stopPctAtr', { amount: fmtP(stop), num: ((stop / r.sma - 1) * 100).toFixed(1), x: k })); }
    if (r.tt) st.add($t('common.lastUpdated'), '⁦' + r.tt + '⁩');
    sec.append(st); B1.append(sec, W.moveUI(r));
    if (long && pts.length > 40) { const s2 = el('div', 'hs-sec'); if (seasonal(s2, pts)) { A2.append(s2); wrap.append(C2); } }
  }
  /* daily closes of a symbol: the Price history tab where it has them (longer), else Market data */
  function closes(symbol, ph) {
    const a = ph.filter((r) => r.ticker === symbol); if (a.length > 1) return a.map((r) => ({ date: r.date, close: r.close }));
    const d = dash.data('market'); return (d.status === 'ok' ? d.data : []).filter((r) => r[symbol] > 0).map((r) => ({ date: r.date, close: r[symbol] }));
  }
  /* one page for any security, open or sold */
  function holdingSheet(box, wrap, H, X) {
    const W = window.mnWatch, c = H.currency, ils = c === 'ILS', d = ils ? 3 : 2, unit = ils ? $t('holding.units') : $t('holding.shares'), fmtP = (v) => M.curTxt(v, c, d), big = (v) => M.curTxt(v, c, 0);
    const CN = { USD: $t('holding.inUsd'), EUR: $t('holding.inEur'), GBP: $t('holding.inGbp') }[c] || $t('common.in', { x: c }), num = (v) => v.toLocaleString('en-US', { maximumFractionDigits: 4 });
    const tr = (dash.data('trades_all').data || []).filter((t) => t.key ? t.key === H.key : t.symbol === H.symbol);
    const pos = el('div', 'hs-sec'); pos.append(el('h4', null, H.open ? $t('holding.yourPosition') : $t('holding.positionClosed'))); const st = stats(); pos.append(st);
    if (H.open) {
      st.add($t('common.value'), M.ils(H.value), '', X.total && H.value != null ? $t('holding.pctOfAllInvestments', { x: Math.round((H.value / X.total) * 100) }) : '');
      st.add(unit, H.units != null ? num(H.units) : '—');
      if (H.priceAt && H.price != null) st.add($t('common.lastPrice'), fmtP(H.price), '', $t('holding.from', { date: M.dayHe(H.priceAt) }));
      st.add($t('holding.averageCost'), H.avg ? fmtP(H.avg) : '—', '', H.avg && H.price ? $t('holding.priceIsPct', { num: Math.abs((H.price / H.avg - 1) * 100).toFixed(1), x: (H.price >= H.avg ? $t('holding.aboveIt2') : $t('holding.belowIt2')) }) : '');
      if (H.day != null && H.value != null) { const dv = H.value - H.value / (1 + H.day); st.add($t('common.today'), sg(dv, (x) => M.ils(x)), gc(dv), M.P1(H.day)); }
      if (!ils && H.native && H.units != null && H.price != null) { const g = H.units * H.price - H.native; st.add($t('holding.profit', { x: CN }), sg(g, big), gc(g), M.P1(g / H.native)); }
      if (H.pl != null) st.add(window.ArnakText.home ? $t('holding.profitInShekels') : $t('common.profit'), sg(H.pl, (x) => M.ils(x)), gc(H.pl), M.P1(H.pl_pct));
      if (ils && H.pl != null && X.fx.USD) st.add($t('holding.inUsd2'), sg(H.pl / X.fx.USD, (x) => USD0.format(x)), gc(H.pl), $t('holding.atTodaysRate'));
      if (!ils && X.fx[c] && H.native && H.cost) { const f = H.cost / H.native; st.add(c === 'USD' ? $t('holding.dollarRate') : $t('holding.rate', { x: c }), f.toFixed(2) + ' → ' + X.fx[c].toFixed(2), '', $t('holding.effectOnProfit', { pct: M.P1(X.fx[c] / f - 1) })); }
      if (H.stop) st.add($t('holding.stopLoss'), fmtP(H.stop), H.price != null && H.price <= H.stop ? 'dn' : '', H.price ? (H.price > H.stop ? $t('holding.pctBelowThePrice', { num: ((1 - H.stop / H.price) * 100).toFixed(1) }) : $t('holding.thePriceIsBelowThe')) + (H.units && H.native ? (H.units * H.stop >= H.native ? $t('holding.profitIfTriggered') : $t('holding.lossIfTriggered')) + big(Math.abs(H.native - H.units * H.stop)) : '') : '');
      if (H.realizedIls && tr.some((t) => t.kind === 'sell')) st.add($t('holding.alreadyRealized'), sg(H.realizedIls, (x) => M.ils(x)), gc(H.realizedIls), $t('holding.fromSalesBeforeTax'));
      if (H.first) { const d0 = toD(H.first), t0 = tr[0]; st.add($t('holding.heldFor'), d0 ? heldFor(d0) : '—', '', (t0 && /transfer/.test(t0.kind) ? $t('holding.inTheAccountSince') : $t('holding.since')) + M.dayHe(H.first)); }
    } else {
      st.add($t('holding.finalProfit'), H.net == null ? '—' : sg(H.net, (x) => M.ils(x)), gc(H.net), H.net_pct == null ? '' : $t('holding.beforeTax', { pct: M.P1(H.net_pct) }));
      if (!ils) st.add($t('holding.profit', { x: CN }), sg(H.realized, big), gc(H.realized), H.native ? M.P1(H.realized / H.native) : '');
      st.add($t('holding.averageBuy'), fmtP(H.buyAvg)); st.add($t('holding.averageSell'), fmtP(H.sellAvg), '', H.buyAvg && H.sellAvg ? M.P1(H.sellAvg / H.buyAvg - 1) : '');
      st.add($t('holding.bought', { x: unit }), num(H.traded)); st.add($t('holding.closed'), M.dayHe(H.last), '', $t('holding.opened', { date: M.dayHe(H.first) }));
    }
    if (H.dividends) st.add($t('common.dividends'), M.curTxt(H.dividends, ils ? 'ILS' : 'USD'), 'up', $t('holding.afterTax'));
    if (H.fees) st.add($t('common.fees'), M.curTxt(Math.abs(H.fees), ils ? 'ILS' : 'USD'));
    let hist = null;
    if (tr.length) {
      hist = el('div', 'hs-sec'); hist.append(el('h4', null, $t('holding.buysAndSells')));
      for (const r of tr.slice().reverse()) {
        const row = el('div', 'hs-lot'), dt = toD(r.date), dd = el('div', 'd'); dd.append(el('b', null, dt ? String(dt.getUTCDate()) : '?'), el('small', null, dt ? $d({ month: 'short', year: '2-digit', timeZone: 'UTC' }).format(dt) : ''));
        const buy = r.kind === 'buy', sell = r.kind === 'sell', t = el('div', 't'); t.append(num(r.units) + ' ' + unit.toLowerCase());
        t.append(el('span', 'hs-tag ' + (buy ? 'buy' : sell ? 'sell' : 'in'), buy ? $t('common.buy') : sell ? $t('common.sell') : r.kind === 'rights' ? $t('common.bonus') : r.kind === 'expired' ? $t('common.expired') : /transfer/.test(r.kind) ? $t('common.transfer') : $t('common.change')));
        t.append(el('small', null, $t('holding.at', { amount: (r.price != null ? M.curTxt(r.price, r.currency, d) : '—'), x: (dt ? $t('holding.ago', { x: heldFor(dt) }) : ''), x2: (/transfer/.test(r.kind) ? $t('holding.movedFromAnotherAccount') : '') })));
        const a = el('div', 'a n'); a.append(r.total == null ? '—' : M.curTxt(r.total, r.currency, 0));
        if (!sell && r.price && H.open && H.price != null) { const ch = H.price / r.price - 1; a.append(el('small', gc(ch), $t('holding.since2', { pct: M.P1(ch) }))); } else if (sell) a.append(el('small', null, $t('holding.youReceived')));
        row.append(dd, t, a); hist.append(row);
      }
    }
    /* on the watchlist and without a price history of its own: the watchlist page (52 weeks, 150-day average, ATR…) plus the position */
    const own = X.ph.filter((r) => r.ticker === (H.proxy || H.symbol)).length > 1, wr = !own && !H.proxy && H.hist !== false && W && W.find(H.symbol);
    window.MN_VIEW.sheetSym = null;
    if (wr) {
      wrap.remove(); window.MN_VIEW.sheetSym = wr.sym; wlSheet(box, H.symbol);
      const page = box.querySelector('.hs-wl') || box, mine = el('div', 'hs-cols even'), mA = el('div'), mB = el('div'); mine.append(mA, mB); mA.append(pos); if (hist) mB.append(hist);
      const he = page.querySelector('.hs-head'); if (he) he.after(mine); else page.prepend(mine); return;
    }
    const hd = el('div', 'hs-head'), ht = el('div'), h3 = el('h3', null, H.name); h3.id = 'hs-title';
    ht.append(h3, el('p', null, [H.company && H.company !== H.name ? H.company : '', H.type, H.proxy ? $t('holding.chartBasedOn', { x: H.proxy }) : (H.google || '').includes(':') ? H.google.split(':')[0] : ''].filter(Boolean).join(' · '))); hd.append(M.hlogo(H), ht); wrap.append(hd);
    const C1 = el('div', 'hs-cols'), A1 = el('div'), B1 = el('div'), C2 = el('div', 'hs-cols even'), A2 = el('div'), B2 = el('div'); C1.append(A1, B1); C2.append(A2, B2); wrap.append(C1, C2);
    const chartBox = el('div'); A1.append(chartBox); B1.append(pos); if (hist) A2.append(hist);
    let raw = H.hist === false ? [] : closes(H.proxy || H.symbol, X.ph), wait = X.loading, k = 1;
    if (H.proxy) { if (H.price != null && raw.length) k = H.price / raw[raw.length - 1].close; else raw = []; }
    if (raw.length < 30 && !H.proxy && H.hist !== false && H.google && W && W.long) {                       // a symbol the sheet doesn't follow yet: ask Google Finance for two years
      const pseudo = { sym: H.google, label: H.symbol }; window.MN_VIEW.sheetSym = H.google; const l = W.long(pseudo); if (l && l.length > raw.length) raw = l.map((p) => ({ date: p.date, close: p.v })); else if (!l && W.loading(pseudo)) wait = true;
    }
    if (raw.length < 2) { const s = dash.data('st_positions'), q = (s.status === 'ok' ? s.data : []).filter((r) => (H.code && r.code ? r.code === H.code : r.symbol === H.symbol) && r.price > 0).map((r) => ({ date: r.date, close: r.price })); if (q.length > 1) { raw = q; k = 1; } }
    if (raw.length > 1 && (H.price != null || !H.open)) {
      const pts = raw.map((r) => ({ date: r.date, t: new Date(r.date + 'T00:00:00Z'), v: r.close * k }));
      if (H.open && !H.priceAt) { const now = $today(), L = pts[pts.length - 1]; if (L.date !== now) pts.push({ date: now, t: new Date(now + 'T00:00:00Z'), v: H.price, live: true }); else { L.v = H.price; L.live = true; } }
      stockChart(chartBox, pts, H.key, fmtP); const sec = el('div', 'hs-sec'); if (seasonal(sec, pts)) B2.append(sec);
    } else chartBox.append(el('div', 'mn-empty', wait ? $t('holding.loadingTheChart') : $t('holding.noPriceHistory')));
  }
  dash.draw('hsheet', (box) => {
    const key = window.MN_VIEW && window.MN_VIEW.sheet;
    box.replaceChildren();
    if (!key) return;
    if (String(key).startsWith('wl:')) { wlSheet(box, key.slice(3)); return; }
    const hd = dash.data('holdings'), ph = dash.data('price_history'), inv = dash.data('investments');
    if (hd.status !== 'ok') { box.append(el('div', 'mn-empty', hd.status === 'loading' ? $t('holding.loadingTheDetails') : $t('holding.couldntLoadTheDetails'))); return; }
    const PF = (dash.data('portfolio').data || [])[0] || { open: [], closed: [] };
    const H = [...PF.open, ...PF.closed].find((x) => x.key === key && x.symbol) || hd.data.find((x) => x.key === key); if (!H) { box.append(el('div', 'mn-empty', $t('holding.noDetailsFound'))); return; }
    const wrap = el('div', 'hs'); box.append(wrap);
    const total = hd.data.reduce((s2, x) => s2 + (x.value || 0), 0);

    if (H.symbol) { holdingSheet(box, wrap, H, { total, fx: PF.rates || {}, ph: ph.status === 'ok' ? ph.data.map((r) => (r.ticker ? r : { ...r, ticker: window.mnTicker(r, dash.data('live_prices').data || []) })) : [], loading: ph.status === 'loading' }); return; }
    // pension / savings / cash / bank
    const acct = inv.status === 'ok' ? window.ArnakAccounts.describe(inv.data, window.ARNAK_ME).find((r) => (key === 'cash' ? r.kind === 'main' && /cash/i.test(r.account) : r.kind !== 'main' && r.key === key)) : null;
    head(wrap, key, H.name, H.type + (H.sub ? ' · ' + H.sub : ''));
    const PC = el('div', 'hs-cols even'), PA = el('div'), PB = el('div'); PC.append(PA, PB); wrap.append(PC);
    const top = el('div'); top.append(el('div', 'rh-d', $t('common.value')), el('div', 'hs-big n', M.ils(H.value, key === 'cash'))); PA.append(top);
    const st = stats();
    st.add($t('holding.ofAllInvestments'), total ? (H.value / total * 100 < 0.1 ? $t('common.under01Pct') : (H.value / total * 100).toFixed(1) + '%') : '—');
    if (H.yearly != null) st.add($t('common.yearlyReturn'), M.P1(H.yearly), gc(H.yearly));
    const fee = acct && /Fee ([\d.]+)%/.exec(acct.note || ''); if (fee) st.add($t('common.fee'), fee[1] + '%', '', $t('holding.ofTheBalancePerYear'));
    if (H.cost != null) st.add($t('common.cost'), M.ils(H.cost, true)); if (H.pl != null) st.add($t('common.profit'), sg(H.pl, (x) => M.ils(x, true)), gc(H.pl), M.P1(H.pl_pct));
    if (acct && acct.updated) st.add($t('common.updated'), M.dayHe(acct.updated), '', key === 'cash' ? $t('holding.todaysPrices') : $t('common.fromCover'));
    if (key === 'bank') st.add($t('common.bank'), M.bankName().replace(/^בנק\s+/, ''));
    PA.append(st);
    if (key === 'harel' && fee && Number(fee[1]) >= 0.5) { const c = el('div', 'hs-call'); const fn = (window.ARNAK_ME || {}).harelFeeNote; if (fn) c.append(el('b', null, $t('holding.fees')), document.createTextNode(fn)); else c.append(el('b', null, $t('holding.worthCheckingTheFee')), document.createTextNode($t('holding.youPayPctOfThe', { x: fee[1] }))); PB.append(c); }
    if (key === 'bank') PB.append(el('p', 'hs-note', $t('holding.theBalanceComesFromThe')));
  });
})();
