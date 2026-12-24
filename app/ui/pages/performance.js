/* Arnak · performance screens (Stage C). The numbers come ready from perf-model.js; this file only draws them.
   Desktop and phone share the pieces at the top and nothing else: each has its own layout and its own amount of detail.
   Computer: "השוואה" in the investments chart + the "פירוט" window. Phone: the gain line opens the profit sheet, the "מול …" row opens the comparison. */
(function () {
  'use strict';
  const M = window.MN, el = M.el, IV = window.ArnakInvest, PM = window.ArnakPerfModel, MINE = '#EE5F1E';
  const LOOK = {
    hedged: { name: $t('performance.sP500Hedged'), full: $t('performance.sP500IndexFund'), color: '#C9CBCF' },
    CSPX: { name: 'S&P 500', full: $t('performance.sP500InDollars'), color: '#5B8DEF' },
    CNDX: { name: $t('performance.nasdaq100'), full: $t('performance.nasdaq100InDollarsUnhedged'), color: '#4FC3D9' },
    IWDA: { name: 'MSCI World', full: $t('performance.stocksFromTheWholeDeveloped'), color: '#F2C14E' },
    TA125: { name: $t('performance.ta125'), full: $t('performance.ta125IndexFundIn'), color: '#B08CF2' },
  }, SHORT = { hedged: $t('performance.sPHedged'), TA125: $t('performance.ta125'), CSPX: 'S&P 500', CNDX: $t('performance.nasdaq'), IWDA: $t('performance.world') }, FUNDS = PM.FUNDS.map((f) => ({ ...f, ...LOOK[f.key] }));
  /* a Tel Aviv fund is offered only when the sheet has prices for it */
  const shown = () => FUNDS.filter((f) => !f.local || (prep && prep.prices[f.key]));
  const phone = matchMedia('(max-width:640px)'), still = matchMedia('(prefers-reduced-motion:reduce)');
  const S = { fund: window.ArnakSettings.get('inv.fund'), unit: window.ArnakSettings.get('inv.unit'), multi: new Set(FUNDS.map((f) => f.key)), yearly: false, open: {} };
  const data = (id) => { const d = dash.data(id); return d.status === 'ok' ? d.data : null; };
  const iso = (t) => t.toISOString().slice(0, 10), T = (d) => new Date(d + 'T00:00:00Z');
  const ils = (v) => window.ArnakText.sign + Math.round(Math.abs(v)).toLocaleString('en-US'), wrap = (s) => '\u2066' + s + '\u2069';
  const sg = (v) => (Math.round(v) > 0 ? '+' : Math.round(v) < 0 ? '−' : ''), sIls = (v) => wrap(sg(v) + ils(v));
  const pct = (v, d = 1) => (v == null ? '—' : wrap((v >= 0.0005 ? '+' : v <= -0.0005 ? '−' : '') + Math.abs(v * 100).toFixed(d) + '%'));
  const cls = (v) => (v > 0 ? 'px-up' : v < 0 ? 'px-dn' : '');
  const dayHe = (d) => $d({ day: 'numeric', month: 'short', year: '2-digit', timeZone: 'UTC' }).format(T(d));
  const fundOf = (k) => FUNDS.find((f) => f.key === k), tidy = IV.tidy;
  const btn = (c, t, f) => { const b = el('button', c, t); b.type = 'button'; b.onclick = f; return b; };
  const mine = () => window.MN_VIEW || (window.MN_VIEW = {}), range = () => mine().range || '1y';
  const rgName = (k) => (k === 'all' ? window.mnAllLabel() : (window.MN_RANGES.find((r) => r[0] === k) || [])[1]);

  /* ---------- the model for one range; worked out again only when the data changed ---------- */
  const IDS = ['pf_line', 'ledger', 'market', 'st_positions', 'live_prices']; let prep = null, seen = [], memo = {};
  function model(rg) {
    const d = IDS.map(data), extra = ['quotes', 'registry', 'portfolio', 'fund_prices'].map(data); if (d.some((x) => !x) || d[0].length < 2 || !d[1].length || !d[2].length || !d[3].length) return null;
    const all = d.concat(extra); if (all.some((x, i) => x !== seen[i])) { seen = all; memo = {}; prep = PM.prepare({ ledger: d[1], market: d[2], statements: d[3], live: d[4], quotes: extra[0] || [], registry: extra[1] || [], portfolio: (extra[2] || [])[0], funds: extra[3] || [], settings: window.ArnakSettings.compare(), today: $today() }); if (!shown().some((f) => f.key === S.fund)) S.fund = 'hedged'; }
    const key = rg + (mine().allOld ? '-old' : ''); if (key in memo) return memo[key];
    const w = window.mnPfWin(d[0], rg), by = new Map(d[0].map((r) => [String(r.date).slice(0, 10), { date: String(r.date).slice(0, 10), value: r.vj != null ? r.vj : r.value }]));      // each deposit on its own day; one value per day
    return (memo[key] = PM.range(prep, { from: iso(w.base.t), to: iso(w.last.t), start: w.base.v, end: w.last.v, gain: w.gain, pct: w.pct, approx: w.approx, vals: w.vals, flows: w.dep.map((x) => ({ date: iso(x.t), amount: x.a, status: 'verified' })), line: [...by.values()].sort((a, b) => (a.date < b.date ? -1 : 1)) }));
  }
  const ret = (W, x) => (x == null ? null : S.yearly && W.long ? IV.annual(x, W.from, W.to) : x);
  const of = (W, k) => W.funds[k];

  /* ---------- small movements: the selection slides, a changed figure settles in. Off when the device asks for less motion ---------- */
  const was = {};
  function seg(key, label, items, cur, pick) {
    const s = el('div', 'mn-seg px-seg'); s.setAttribute('role', 'group'); s.setAttribute('aria-label', label); let on = null;
    for (const [v, t, name] of items) { const b = btn(v === cur ? 'on' : '', t, () => { if (v !== cur) pick(v); }); b.setAttribute('aria-pressed', String(v === cur)); if (name) b.setAttribute('aria-label', name); if (v === cur) on = b; s.append(b); }
    const old = was[key]; requestAnimationFrame(() => { if (!s.isConnected || !on.offsetWidth) return; was[key] = { cur, x: on.offsetLeft, w: on.offsetWidth }; if (old && old.cur !== cur && !still.matches && on.animate) try { on.animate([{ transform: 'translateX(' + (old.x - on.offsetLeft) + 'px)', width: old.w + 'px' }, { transform: 'none', width: on.offsetWidth + 'px' }], { duration: 200, easing: 'cubic-bezier(.23,1,.32,1)', pseudoElement: '::before' }); } catch (e) {} });
    return s;
  }
  function settle(node, key) { const t = node.textContent, old = was[key]; was[key] = t; if (old != null && old !== t && !still.matches && node.animate) node.animate([{ opacity: 0.35, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 180, easing: 'cubic-bezier(.23,1,.32,1)' }); return node; }

  /* ---------- words ---------- */
  const EXPLAIN = {
    gain: () => $t('performance.todaysValueLessWhatWas'),
    mine: () => $t('performance.thePaceYourMoneyGrew'),
    perf: () => $t('performance.howMuchTheInvestmentsThemselves'),
    sold: (W, c) => $t('performance.whatYouWouldHaveLeft', { x: W.taxRate * 100, amount: ils(tidy(W.sold.tax)), amount2: ils(tidy(c.openTax)) }),
    twr: (W) => $t('performance.howMuchTheInvestmentsThemselves2', { x: (W.approx ? $t('performance.theReturnIsEstimatedThe') : '') }),
  };
  function rules(W, key) {
    const f = fundOf(key), c = of(W, key), C = c.costs, q = (x) => +(x * 100).toFixed(2) + '%', known = f.hedged || f.local ? C.sell != null : C.fx != null || C.trade != null;
    const usual = f.hedged || f.local ? $t('performance.sell', { x: q(C.sell || 0), x2: (C.buy ? $t('performance.buy', { x: q(C.buy) }) : $t('performance.buyingIsFree')) }) : [C.fx != null ? $t('performance.conversionPct', { num: (C.fx * 100).toFixed(1) }) : '', C.trade != null ? $t('performance.perTrade', { num: +C.trade.toFixed(1) }) : ''].filter(Boolean).join($t('common.and'));
    return [
      [$t('performance.depositsAndWithdrawals'), $t('performance.theSameAmountsOnBoth')],
      [$t('common.tax'), $t('performance.portfolioYourTaxIsntCharged', { amount: (W.tax > 0.5 ? $t('performance.actuallyPaid', { amount: ils(W.tax) }) : $t('performance.noTaxPaid')), x: W.taxRate * 100, amount2: (tidy(c.fundTax) ? ', ' + ils(tidy(c.fundTax)) : '') })],
      [$t('performance.futureTax'), $t('performance.profitNotYetRealizedTax', { x: (c.sold ? $t('performance.itsEffectIsShownUnder') : '') })],
      [$t('performance.feesAndConversion'), $t('performance.portfolioAlreadyInItsValue', { amount: (known ? $t('performance.fundBasedOn', { x: (C.from === 'settings' ? $t('performance.yourSettings') : $t('performance.whatYouUsuallyPay')), x2: usual, amount: (tidy(c.cost) ? $t('performance.overThePeriod', { amount: ils(tidy(c.cost)) }) : '') }) : $t('performance.fundNotCountedThereArent')) })],
      [$t('common.fee'), $t('performance.aYearAlreadyInThe', { x: q(f.fee) })],
      [$t('common.dividends'), $t('performance.theFundReinvestsThemThe')],
      [$t('performance.currency'), f.local ? $t('performance.israeliStocksInShekelsNo') : f.hedged ? $t('performance.hedgedMovesInTheDollar') : $t('performance.exposedToTheDollarAt')],
      [$t('performance.prices'), f.local ? $t('performance.dailyCloseOnTheTel') : f.hedged ? $t('performance.exactInEachMonthlyStatement') : $t('performance.dailyCloseInLondonOver')],
      [$t('common.accuracy'), $t('performance.fundAmountsAreRoundedBecause')],
    ];
  }

  /* ---------- shared pieces ---------- */
  function metric(W, key, name, value, c, sub, arg) {
    const box = el('div', 'px-met'), b = btn('px-met-b', null, () => { S.open[key] = !S.open[key]; sync(); if (phone.matches && K()) K().hap(); }), sync = () => { b.setAttribute('aria-expanded', String(!!S.open[key])); box.classList.toggle('open', !!S.open[key]); };
    const v = el('span', 'px-met-v'); v.append(el('b', 'n ' + (c || ''), value)); if (sub) v.append(el('small', '', sub)); b.append(el('span', 'px-met-n', name), v, el('i', 'px-car')); const x = el('div', 'px-exp'); x.append(el('p', '', EXPLAIN[key](W, arg))); box.append(b, x); sync(); return box;
  }
  function metrics(W, keys) {
    const g = el('div', 'px-mets'), x = W.xirr && W.xirr.period, A = { gain: () => metric(W, 'gain', $t('common.profit'), sIls(W.gain), cls(W.gain)), mine: () => metric(W, 'mine', $t('performance.yourReturn'), pct(ret(W, x)), cls(x)), twr: () => metric(W, 'twr', $t('performance.investmentPerformance'), pct(ret(W, W.twr)), cls(W.twr)) };
    for (const k of keys) g.append(A[k]()); return g;
  }
  const yearSeg = (W, redraw) => (W.long ? seg('year', $t('performance.return'), [[false, $t('performance.total')], [true, $t('performance.perYear')]], S.yearly, (v) => { S.yearly = v; redraw(); }) : null);
  /* the other two questions about the same fund: the investments alone before tax, and what would be left after selling everything */
  function views(W) {
    const c = of(W, S.fund), g = el('div', 'px-mets px-views'); if (!c) return g;
    if (c.perf != null && W.twrBefore != null) g.append(metric(W, 'perf', $t('performance.performanceBeforeTax'), pct(ret(W, W.twrBefore)), cls(W.twrBefore), $t('performance.vs', { pct: pct(ret(W, c.perf)) })));
    if (c.sold) g.append(metric(W, 'sold', $t('performance.ifEverythingIsSoldToday'), sIls(tidy(c.sold.diff)), cls(tidy(c.sold.diff)), null, c));
    return g;
  }
  function bridge(W) {
    const put = Math.max(0, W.start + W.in - W.out), top = Math.max(put, W.end) || 1, g = el('div', 'px-br');
    const bar = (name, v, parts) => { const r = el('div', 'px-br-r'), t = el('div', 'px-br-t'); t.append(el('span', '', name), el('b', 'n', ils(v))); const tr = el('div', 'px-br-b'); for (const [x, c] of parts) { const i = el('i', c); i.style.width = Math.max(0, x) / top * 100 + '%'; tr.append(i); } r.append(t, tr); return r; };
    g.append(bar($t('performance.moneyInvested'), put, [[W.start, 'a'], [W.in - W.out, 'b']]), bar($t('performance.valueToday'), W.end, W.gain >= 0 ? [[Math.min(put, W.end), 'a b2'], [W.gain, 'up']] : [[W.end, 'a b2'], [-W.gain, 'dn']]));
    const l = el('div', 'px-br-l'), it = (t, v) => { const s = el('span'); s.append(t + ' ', el('b', 'n', v)); l.append(s); };
    it($t('performance.atTheStart'), ils(W.start)); if (W.in) it($t('performance.deposits'), sIls(W.in)); if (W.out) it($t('performance.withdrawals'), sIls(-W.out)); it(W.gain >= 0 ? $t('common.profit') : $t('performance.loss'), sIls(W.gain)); g.append(l); return g;
  }
  const whence = (W) => $t('performance.whereTheCameFrom', { x: (W.gain < 0 ? $t('performance.loss2') : $t('performance.profit')) });
  function parts(W, max) {
    const g = el('div', 'px-parts'), C = W.parts, rows = C.parts.map((p) => ({ n: W.name(p), v: p.gain, s: [p.closed ? $t('performance.sold') : '', p.dividends >= 0.5 ? $t('performance.inclDividends', { amount: ils(p.dividends) }) : '', p.gain == null ? $t('performance.noPriceForThisPeriod') : ''].filter(Boolean).join(' · ') }));
    if (Math.abs(C.tax) >= 0.5) rows.push({ n: $t('performance.taxPaid'), v: C.tax }); if (Math.abs(C.fees) >= 0.5) rows.push({ n: $t('common.fees'), v: C.fees }); if (Math.abs(C.rest) >= 0.5) rows.push({ n: C.partial ? $t('performance.cashConversionsAndGaps') : W.startEstimated ? $t('performance.cashConversionsAndEstimateDifferences') : $t('performance.cashAndConversions'), v: C.rest });
    if (!rows.length) g.append(el('p', 'px-none', $t('performance.noChangeInThisPeriod'))); g.total = rows.length; const m = Math.max(...rows.map((r) => Math.abs(r.v || 0)), 1);
    const top = max ? [...rows].sort((x, y) => Math.abs(y.v || 0) - Math.abs(x.v || 0)).slice(0, max) : rows; /* the biggest effects, whichever way they went */
    for (const r of rows.filter((x) => top.includes(x))) { const d = el('div', 'px-part'), h = el('div', 'px-part-h'), t = el('div', 'px-part-n'); t.append(el('span', '', r.n)); if (r.s) t.append(el('small', '', r.s)); h.append(t, el('b', 'n ' + cls(r.v), r.v == null ? '—' : sIls(r.v))); d.append(h); if (r.v != null) { const b = el('div', 'px-part-b'), i = el('i', r.v >= 0 ? 'up' : 'dn'); i.style.width = Math.max(0.6, Math.abs(r.v) / m * 50) + '%'; b.append(i); d.append(b); } g.append(d); }
    return g;
  }
  /* why a holding's profit here isn't the one in the holdings table; the example is the holding with the biggest gap */
  function partsWhy(W) {
    const d = el('details', 'px-rules'); d.open = !!S.open.why; d.ontoggle = () => { S.open.why = d.open; }; d.append(el('summary', '', $t('performance.whyThisDiffersFromThe')));
    const x = W.parts.parts.filter((p) => p.gain != null && W.held[p.code] != null).sort((a, b) => Math.abs(b.gain - W.held[b.code]) - Math.abs(a.gain - W.held[a.code]))[0], g = el('dl');
    for (const [a, b] of [[$t('performance.here'), $t('performance.whatEachSecurityAddedTo')], [$t('performance.inTheHoldingsTable'), $t('performance.profitSinceYouBoughtOnly')],
      ...(x && Math.abs(x.gain - W.held[x.code]) >= 1 ? [[$t('performance.example'), $t('performance.hereInTheTable', { name: W.name(x), amount: sIls(x.gain), amount2: sIls(W.held[x.code]) })]] : [])]) g.append(el('dt', '', a), el('dd', '', b)); d.append(g); return d;
  }
  function rulesBox(W, key) {
    const d = el('details', 'px-rules'); d.open = !!S.open.rules; d.ontoggle = () => { S.open.rules = d.open; }; d.append(el('summary', '', $t('performance.howThisIsCalculated')));
    const g = el('dl'); for (const [a, b] of rules(W, key)) g.append(el('dt', '', a), el('dd', '', b)); d.append(g); return d;
  }
  /* the portfolio and every fund, highest first; choosing a fund changes the explanation under it */
  function table(W, pick) {
    const t = el('div', 'px-tab'), head = el('div', 'px-tr px-th'); head.append(el('span'), el('span', '', $t('performance.valueToday')), el('span', '', $t('performance.vsPortfolio')), el('span', '', S.yearly && W.long ? $t('performance.returnPerYear') : $t('performance.return'))); t.append(head);
    const F = W.funds, rows = shown().filter((f) => F[f.key]).map((f) => ({ key: f.key, name: f.name, full: f.full, color: f.color, end: F[f.key].end, diff: -F[f.key].diff, x: F[f.key].fund })), any = rows[0] && F[rows[0].key].mine;
    rows.push({ me: true, name: $t('common.myPortfolio'), color: MINE, end: W.end, x: any || W.xirr }); rows.sort((a, b) => b.end - a.end);
    for (const r of rows) {
      const e = r.me ? el('div', 'px-tr me') : btn('px-tr' + (r.key === S.fund ? ' on' : ''), null, () => { S.fund = r.key; pick(); }); if (!r.me) { e.title = r.full; e.setAttribute('aria-pressed', String(r.key === S.fund)); }
      const n = el('span', 'px-nm'), i = el('i'); i.style.background = r.color; n.append(i, el('span', '', r.name)); e.append(n, el('b', 'n', ils(r.me ? r.end : tidy(r.end))), el('span', 'n', r.me ? '' : sIls(tidy(r.diff))), el('span', 'n ' + cls(r.x && r.x.period), pct(ret(W, r.x && r.x.period)))); t.append(e);
    }
    return t;
  }

  /* ---------- the comparison chart (both layouts use it, with different settings) ---------- */
  let clipNo = 0;
  function draw(box, W, o) {
    const w = box.clientWidth || 360, h = box.clientHeight || 220, padL = o.axes ? 46 : 8, padB = o.axes ? 22 : 8, padR = 6, off = o.unit === 'pct', f = fundOf(o.fund); let series;
    if (off) { const g = PM.growth(prep, W, shown().filter((x) => o.multi.has(x.key)).map((x) => x.key)); if (!g) return; series = [{ me: true, name: $t('common.myPortfolio'), color: MINE, pts: g.mine }]; for (const x of shown()) if (g[x.key]) series.push({ name: x.name, color: x.color, pts: g[x.key] }); }
    else series = [{ me: true, name: $t('common.myPortfolio'), color: MINE, pts: W.line.map((p) => p.value) }, { name: f.name, color: f.color, pts: of(W, o.fund).line.map((p) => p.value) }];
    const X = d3.scaleUtc([T(W.from), T(W.to)], [padL, w - padR]), e = d3.extent(series.flatMap((s) => s.pts)), pad = (e[1] - e[0]) * 0.08 || Math.abs(e[1]) * 0.02 || 1, n = W.dates.length, at = W.dates.map((d) => X(T(d)));
    const Y = d3.scaleLinear([off ? Math.min(0, e[0] - pad) : e[0] - pad, off ? Math.max(0, e[1] + pad) : e[1] + pad], [h - padB, 8]);
    const svg = d3.select(box).append('svg').attr('width', w).attr('height', h).attr('role', 'img').attr('aria-label', $t('performance.myPortfolioAgainst', { name: series.slice(1).map((s) => s.name).join(', ') }));
    if (o.axes) {
      const yt = Y.ticks(4); svg.append('g').selectAll('line').data(yt).join('line').attr('x1', padL).attr('x2', w).attr('y1', Y).attr('y2', Y).attr('stroke', (v) => (off && v === 0 ? '#4A4C52' : '#26272B'));
      svg.append('g').selectAll('text').data(yt).join('text').attr('x', padL - 6).attr('y', (v) => Y(v) + 4).attr('text-anchor', 'end').attr('font-size', 11).attr('fill', '#8C8F94').attr('class', off ? '' : 'mn-amt').text((v) => (off ? Math.round(v * 1000) / 10 + '%' : Math.round(v / 100) / 10 + 'K'));
      const span = IV.days(W.from, W.to); svg.append('g').selectAll('text').data(X.ticks(Math.max(2, Math.floor(w / 120)))).join('text').attr('x', X).attr('y', h - 4).attr('text-anchor', 'middle').attr('font-size', 11).attr('fill', '#8C8F94').text((t) => $d(span < 100 ? { day: 'numeric', month: 'short', timeZone: 'UTC' } : { month: 'short', year: '2-digit', timeZone: 'UTC' }).format(t));
    }
    const L = d3.line().x((v, i) => at[i]).y((v) => Y(v));
    if (!off) { const a = series[0].pts, b = series[1].pts, id = 'pxc' + ++clipNo, clip = (k, y) => svg.append('clipPath').attr('id', id + k).append('path').attr('d', d3.area().x((v, i) => at[i]).y0(y).y1((v) => Y(v))(b));
      clip('u', 0); clip('d', h); for (const [k, c] of [['u', '#3DD68C'], ['d', '#FF6B6B']]) svg.append('path').attr('clip-path', 'url(#' + id + k + ')').attr('d', d3.area().x((v, i) => at[i]).y0((v, i) => Y(b[i])).y1((v) => Y(v))(a)).attr('fill', c).attr('fill-opacity', 0.16); }
    for (const s of [...series].reverse()) svg.append('path').attr('d', L(s.pts)).attr('fill', 'none').attr('stroke', s.color).attr('stroke-width', s.me ? 2.4 : 1.6).attr('stroke-linejoin', 'round');
    const mark = svg.append('g'), tip = el('div', 'px-tip'); tip.hidden = true; box.append(tip);
    const show = (i) => {
      mark.selectAll('*').remove(); const k = i == null ? n - 1 : i; if (i != null) mark.append('line').attr('x1', at[k]).attr('x2', at[k]).attr('y1', 6).attr('y2', h - padB).attr('stroke', '#5E6168').attr('stroke-dasharray', '3 3');
      for (const s of series) mark.append('circle').attr('cx', at[k]).attr('cy', Y(s.pts[k])).attr('r', s.me ? 4.5 : 3.8).attr('fill', s.color).attr('stroke', '#17181B').attr('stroke-width', 2);
      if (o.onScrub) { o.onScrub(i == null ? null : { k, d: W.dates[k], diff: series[0].pts[k] - series[1].pts[k] }); return; }
      if (i == null) { tip.hidden = true; return; } const fresh = tip.hidden; tip.hidden = false; tip.replaceChildren(el('div', 'd', dayHe(W.dates[k])));
      const both = off ? null : PM.at(W, o.fund, k); tip.classList.toggle('two', !off);
      for (const s of off ? [...series].sort((a, b) => b.pts[k] - a.pts[k]) : series) { const r = el('div', 'r'), c = el('i'); c.style.background = s.color; r.append(c, el('span', '', s.name), el('b', 'n', off ? pct(s.pts[k]) : ils(s.me ? s.pts[k] : tidy(s.pts[k])))); if (both) r.append(el('b', 'n pc', pct(s.me ? both.mine : both.fund))); tip.append(r); }
      if (!off) { const v = tidy(series[0].pts[k] - series[1].pts[k]), r = el('div', 'r tot'); r.append(el('i'), el('span', '', $t('performance.difference')), el('b', 'n ' + cls(v), sIls(v))); tip.append(r); }
      const tw = tip.offsetWidth; let x = at[k] + 12; if (x + tw > w - 2) x = at[k] - 12 - tw; tip.style.transition = fresh ? 'none' : ''; tip.style.transform = 'translateX(' + Math.max(2, x) + 'px)';
    };
    const near = (ev) => { const x = d3.pointer(ev, svg.node())[0]; let b = 0; for (let i = 1; i < n; i++) if (Math.abs(at[i] - x) < Math.abs(at[b] - x)) b = i; return b; };
    /* a finger is followed from touch to lift. Its pressure says nothing: many phones always report 0. The marks are redrawn on every step, so they never hold the finger themselves */
    let held = false; svg.selectAll('*').style('pointer-events', 'none'); mark.style('pointer-events', 'none');
    svg.style('touch-action', 'pan-y').on('pointerdown', (ev) => { held = true; show(near(ev)); }).on('pointermove', (ev) => { if (held || ev.pointerType === 'mouse') show(near(ev)); }).on('pointerleave pointerup pointercancel', (ev) => { held = false; if (ev.type === 'pointerleave' || ev.pointerType !== 'mouse') show(null); });
    show(null);
  }

  /* ================= DESKTOP ================= */
  const card = document.getElementById('portfolio'), modeRow = card.querySelector('.pf-mode'), q1 = (s) => card.querySelector(s);
  const repaint = () => { dash.draw('pf_chart'); dash.draw('pf_ranges'); };
  function chips(W) {
    const g = el('div', 'px-chips'), many = S.unit === 'pct'; g.setAttribute('role', 'group'); g.setAttribute('aria-label', $t('performance.fundToCompareWith'));
    for (const f of shown()) { const on = many ? S.multi.has(f.key) : S.fund === f.key, b = btn('px-chip' + (on ? ' on' : ''), null, () => { if (!many) S.fund = f.key; else if (S.multi.has(f.key)) S.multi.delete(f.key); else S.multi.add(f.key); repaint(); }), i = el('i'); b.setAttribute('aria-pressed', String(on)); b.title = f.full; i.style.background = f.color; b.setAttribute('aria-label', f.name); b.append(i, SHORT[f.key]); if (!of(W, f.key)) { b.disabled = true; b.title = $t('performance.noPriceForThisPeriod2'); } g.append(b); }
    return g;
  }
  /* the "השוואה" view of the investments chart */
  let watch = null;
  function chart(box) {
    if (watch) { watch.disconnect(); watch = null; }
    const W = model(range()), used = [...modeRow.children].reduce((n, b) => n + b.offsetWidth, 0), narrow = box.clientWidth - used <= 160, inn = el('div', 'px-in ' + (narrow ? 'narrow' : 'up')); box.append(inn); if (!W) { inn.append(el('p', 'px-none', $t('performance.notEnoughDataToCompare'))); return; }
    const c = of(W, S.fund), top = el('div', 'px-top'), say = el('div', 'px-say'), cv = el('div', 'px-cv'), off = S.unit === 'pct';
    if (off) say.append(settle(el('b', 'n ' + cls(W.twrBefore), pct(W.twrBefore)), 'say'), el('span', '', W.taxes.length ? $t('performance.investmentPerformanceBeforeTax') : $t('performance.investmentPerformance')));
    else if (c) say.append(settle(el('b', 'n ' + cls(tidy(c.diff)), sIls(tidy(c.diff))), 'say'), el('span', '', $t('performance.vs2', { name: fundOf(S.fund).name })));
    const tools = el('div', 'px-tools'); tools.append(seg('unit', $t('performance.unit'), [['ils', window.ArnakText.sign.trim(), $t('performance.showAmounts')], ['pct', '%', $t('performance.showPercentages')]], S.unit, (v) => { S.unit = v; repaint(); })); /* one line above the chart: the funds, then the figure (wide card) or only the ₪/% switch (narrow card) */
    const val = say.querySelector('b'), row = chips(W); say.replaceChildren(...(val && !narrow ? [val] : [])); top.append(row, say, tools); inn.append(top, cv);
    requestAnimationFrame(() => { const o = row.querySelector('.on'); if (!o || row.scrollWidth <= row.clientWidth) return; const q = o.getBoundingClientRect(), r = row.getBoundingClientRect(); if (q.left < r.left) row.scrollLeft -= r.left - q.left; else if (q.right > r.right) row.scrollLeft += q.right - r.right; });
    if (!off && !c) { cv.append(el('p', 'px-none', $t('performance.noPricesForThisPeriod'))); return; }
    let size = ''; const go = () => { const k = cv.clientWidth + 'x' + cv.clientHeight; if (k === size || !cv.clientHeight) return; size = k; cv.replaceChildren(); draw(cv, W, { axes: true, unit: S.unit, fund: S.fund, multi: S.multi }); }; go(); watch = new ResizeObserver(go); watch.observe(cv);
  }
  /* while comparing in ₪, the range buttons show the difference of each range */
  function ranges(e) {
    markChip(); placeMore(); if (mine().pfMode !== 'cmp' || S.unit !== 'ils') return;
    [...e.children].forEach((b, i) => { const v = b.querySelector('b'); if (!v) return; const W = model(window.MN_RANGES[i][0]), c = W && of(W, S.fund), d = c ? tidy(c.diff) : 0; b.title = ''; v.className = !d ? 'flat' : d > 0 ? 'good' : 'bad'; v.textContent = !c ? '—' : Math.abs(d) >= 1000 ? wrap(sg(d) + window.ArnakText.sign + (Math.abs(d) / 1000).toFixed(e.clientWidth < 260 || (e.clientWidth < 380 && Math.abs(d) >= 1e4) ? 0 : 1) + 'K') : sIls(d); });
  }
  const ready = () => !!model(range());
  function markChip() {
    const chip = q1('[data-draw="pf_chip"] .mn-chip'); if (!chip || chip.classList.contains('px-tap') || !ready()) return;
    chip.classList.add('px-tap'); chip.tabIndex = 0; chip.setAttribute('role', 'button'); chip.setAttribute('aria-label', $t('performance.profitBreakdown', { x: chip.textContent })); chip.onclick = openWindow; chip.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openWindow(); } };
  }
  new MutationObserver(markChip).observe(q1('[data-draw="pf_chip"]'), { childList: true });
  /* "פירוט" is always there: beside the gain when that row has room, in the row of views when it doesn't */
  const cmp = modeRow.querySelector('[data-m="cmp"]'), more = btn('px-more px-det', $t('common.details'), () => openWindow()); more.hidden = true; card.append(more);
  function placeMore() {
    const on = !phone.matches && ready(); if (cmp) cmp.hidden = !on; more.hidden = !on; if (!on) return;
    card.classList.remove('px-tight'); if (modeRow.offsetWidth > card.clientWidth - 2 * parseFloat(getComputedStyle(card).paddingLeft)) card.classList.add('px-tight');
    /* a narrow comparison card gives up its title for the chart, unless the button would then cover the gain: the title comes back and the button stands beside it */
    card.classList.remove('px-title'); const box = (s) => q1(s).getBoundingClientRect(), GAIN = '[data-draw="pf_chip"] .mn-chip', c = card.getBoundingClientRect(), left = parseFloat(getComputedStyle(card).paddingLeft), md = modeRow.getBoundingClientRect(); if (!md.height || !q1(GAIN)) return;
    const RTL = window.ArnakText.rtl, covers = () => (RTL ? box(GAIN).left < c.left + left + more.offsetWidth + 2 : box(GAIN).right > c.right - left - more.offsetWidth - 2); if (covers() && !q1('.pf-hd .mn-ct').offsetHeight) card.classList.add('px-title');
    const chip = box(GAIN), t = box('.pf-hd .mn-ct'), mid = chip.top + chip.height / 2, beside = card.classList.contains('px-title'), free = beside || mid - 16 >= t.bottom - 2, m2 = modeRow.getBoundingClientRect();
    card.classList.toggle('px-detlow', !free); more.style.top = (beside ? t.top + t.height / 2 : free ? mid : m2.top + m2.height / 2) - c.top - 16 + 'px'; more.style[RTL ? 'left' : 'right'] = left + 'px';
  }
  new ResizeObserver(placeMore).observe(card);

  let win = null, wrg = null, back = null;
  const block = (title, tools, ...kids) => { const s = el('section', 'px-block'), h = el('div', 'px-bh'); h.append(el('h4', '', title), ...tools.filter(Boolean)); s.append(h, ...kids); return s; };
  function drawWindow() {
    const sc = win.querySelector('.mn-sheet-scroll'), y = sc.scrollTop, had = document.activeElement && win.contains(document.activeElement) ? [...win.querySelectorAll('button,summary')].indexOf(document.activeElement) : -1, W = model(wrg); if (!W) return;
    const h = el('div', 'px-wh'), t = el('h3', '', $t('performance.performance')), p = el('div', 'px-pills'); t.id = 'px-title'; p.setAttribute('role', 'group'); p.setAttribute('aria-label', $t('common.range')); for (const [k] of window.MN_RANGES) { const b = btn(k === wrg ? 'on' : '', rgName(k), () => { wrg = k; drawWindow(); }); b.setAttribute('aria-pressed', String(k === wrg)); p.append(b); } h.append(t, p);
    const a = el('div'), b = el('div'), cols = el('div', 'px-cols');
    a.append(block($t('performance.yourProfit'), [yearSeg(W, drawWindow)], metrics(W, ['gain', 'mine', 'twr'])), block(whence(W), [], partsWhy(W), parts(W)));
    b.append(block($t('performance.theSameMoneyInAn'), [], table(W, drawWindow), ...(of(W, S.fund) ? [views(W), rulesBox(W, S.fund)] : [])), block($t('performance.moneyInValueNow'), [], bridge(W)));
    cols.append(a, b); sc.replaceChildren(h, cols); sc.scrollTop = y; const f = had >= 0 && win.querySelectorAll('button,summary')[had]; if (f) f.focus({ preventScroll: true });
  }
  function openWindow() {
    if (!ready()) return; wrg = range(); back = document.activeElement;
    if (!win) {
      win = el('div', 'mn-sheet px-win'); win.setAttribute('role', 'dialog'); win.setAttribute('aria-modal', 'true'); win.setAttribute('aria-labelledby', 'px-title'); const bg = el('div', 'mn-sheet-bg'), p = el('div', 'mn-sheet-panel'), x = btn('mn-sheet-x', '✕', () => closeWindow()); x.setAttribute('aria-label', $t('common.close2')); bg.onclick = () => closeWindow(); p.append(x, el('div', 'mn-sheet-scroll')); win.append(bg, p); document.querySelector('.mn').append(win);
      /* on the page and not on the window: after a click on an empty spot nothing in the window has the focus, and Escape must still close it. The assistant keeps its own Escape */
      document.addEventListener('keydown', (e) => { if (e.key !== 'Escape' || win.hidden || e.defaultPrevented || (document.activeElement && document.activeElement.closest('.ak-panel'))) return; e.stopPropagation(); closeWindow(true); }, true);
      win.addEventListener('keydown', (e) => { if (e.key !== 'Tab') return; const f = [...win.querySelectorAll('button:not([disabled]),summary')].filter((n) => n.offsetParent), i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } });
    }
    window.mnSheet.show(win); drawWindow(); win.querySelector('.mn-sheet-scroll').scrollTop = 0; win.querySelector('.mn-sheet-x').focus();
  }
  function closeWindow(quick) {
    if (!win || win.hidden || (win.classList.contains('closing') && !quick)) return; window.mnSheet.hide(win, quick); if (back && back.isConnected) back.focus();
  }

  /* ================= PHONE ================= */
  const K = () => window.M3KIT, RL = { '5d': $t('common.5d'), '1m': $t('common.1m'), '6m': $t('common.6m'), ytd: $t('common.ytd'), '1y': $t('common.1y') };
  function pills(cur, pick) { const p = el('div', 'm3-pills'); for (const [k] of window.MN_RANGES) { const b = btn(k === cur ? 'on' : '', k === 'all' ? window.mnAllLabel(true) : RL[k], () => { K().hap(); pick(k); }); b.setAttribute('aria-pressed', String(k === cur)); p.append(b); } return p; }
  const sec = (title, tools, body) => { const s = K().section(title, null, body), h = s.querySelector('.m3-sh'); for (const t of tools) if (t) h.append(t); return s; };
  function profitSheet(b, rg) {
    const W = model(rg), again = (k) => { const t = b.closest('.pn'), y = t ? t.scrollTop : 0; b.replaceChildren(); profitSheet(b, k || rg); if (t) t.scrollTop = y; }; if (!W) return;
    K().sheetHero(b, (W.gain >= 0 ? $t('common.profit') : $t('performance.loss')) + ' · ' + rgName(rg), sIls(W.gain)); const big = b.querySelector('.m3-big'); if (cls(W.gain)) big.classList.add(cls(W.gain)); settle(big, 'profit');
    const p = parts(W, S.open.parts ? 0 : 3), rest = p.total > p.children.length;
    b.append(pills(rg, again), sec($t('performance.return'), [yearSeg(W, again.bind(null, rg))], K().grp(metrics(W, ['mine', 'twr']))), K().section(whence(W), rest ? () => { S.open.parts = true; again(rg); } : null, K().grp(p)), K().grp(partsWhy(W)), K().section($t('performance.moneyInValueNow'), null, K().grp(bridge(W))));
  }
  function compareSheet(b, rg) {
    const W = model(rg), again = (k) => { const t = b.closest('.pn'), y = t ? t.scrollTop : 0, l = (b.querySelector('.px-fp') || {}).scrollLeft || 0; b.replaceChildren(); compareSheet(b, k || rg); if (t) t.scrollTop = y; const n = b.querySelector('.px-fp'); if (n) n.scrollLeft = l; }, same = again.bind(null, rg); if (!W) return;
    const f = fundOf(S.fund), c = of(W, S.fund), h = el('div', 'm3-hero m3-shhero'), big = el('div', 'm3-big n'), sub = el('div', 'm3-delta'), cv = el('div', 'px-mcv');
    h.append(el('div', 'm3-lbl', $t('performance.portfolioVs', { name: f.name })), big, sub);
    const side = (col, z) => { const e = el('span', 'px-at'), i = el('i'); i.style.background = col; e.append(i, el('b', 'n', pct(z))); return e; };
    const set = (q) => { const v = c ? tidy(q ? q.diff : c.diff) : 0; big.className = 'm3-big n ' + cls(v); big.textContent = c ? sIls(v) : '—'; if (!q) { sub.replaceChildren(el('span', 't', rgName(rg))); return; } const x = PM.at(W, S.fund, q.k); sub.replaceChildren(el('span', 't', dayHe(q.d)), side(MINE, x.mine), side(f.color, x.fund)); };
    set(null); settle(big, 'cmp'); b.append(h, cv, pills(rg, again));
    const fp = el('div', 'm3-pills m3-lists px-fp'); for (const x of shown()) { const t = btn(x.key === S.fund ? 'on' : '', SHORT[x.key], () => { K().hap(); S.fund = x.key; same(); K().render(); }); t.setAttribute('aria-label', x.name); t.setAttribute('aria-pressed', String(x.key === S.fund)); t.disabled = !of(W, x.key); fp.append(t); } b.append(fp);
    if (!c) { cv.append(el('p', 'px-none', $t('performance.noPricesForThisPeriod'))); return; }
    const dot = (col) => { const s = el('span', 'dot'); s.style.background = col; return s; }, row = (n, col, v, x) => K().row({ logo: dot(col), name: n, value: ils(v), vsub: pct(ret(W, x && x.period)), vsubcls: x && x.period < 0 ? 'm' : 'p' });
    const v = sec($t('performance.valueToday'), [yearSeg(W, same)], K().grp(row($t('common.myPortfolio'), MINE, W.end, c.mine), row(f.name, f.color, tidy(c.end), c.fund)));
    b.append(v, K().grp(views(W)), K().grp(rulesBox(W, S.fund))); const paint = () => { if (cv.isConnected) draw(cv, W, { axes: false, unit: 'ils', fund: S.fund, multi: S.multi, onScrub: set }); }; if (cv.clientWidth) paint(); else requestAnimationFrame(paint);
  }
  /* called by m3.js while it builds the investments screen; false = no performance data, and that screen keeps its own simple sheet */
  function onPhone(f, h, rg) {
    const W = model(rg); if (!W) return false; const c = of(W, S.fund), fu = fundOf(S.fund), open = () => { K().hap(); S.open.parts = false; K().openSheet('', (b) => profitSheet(b, rg)); };
    h.delta.onclick = open; h.delta.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } }; h.delta.setAttribute('role', 'button'); h.delta.tabIndex = 0; h.delta.setAttribute('aria-label', $t('performance.profitBreakdown', { x: h.delta.textContent }));
    const any = c || shown().some((x) => of(W, x.key)); if (any) { const v = c ? tidy(c.diff) : 0, g = K().grp(K().row({ name: $t('performance.vs2', { name: fu.name }), value: c ? sIls(v) : '—', vcls: v > 0 ? 'p' : v < 0 ? 'm' : '', tap: () => K().openSheet('', (b) => compareSheet(b, rg)) })); g.classList.add('px-mrow'); f.append(g); }
    return true;
  }

  dash.onData(() => { placeMore(); markChip(); if (win && !win.hidden && !win.classList.contains('closing')) drawWindow(); });
  /* settings: base() = the model for the current range with the costs it uses; settings(id) = a choice changed */
  window.ArnakPerf = { base: () => { model(range()); return prep; }, funds: () => { model(range()); return shown().map((f) => [f.key, f.name]); }, settings: (id) => { if (id === 'inv.fund') S.fund = window.ArnakSettings.get(id); if (id === 'inv.unit') S.unit = window.ArnakSettings.get(id); if (/^sim/.test(id)) seen = []; if (!phone.matches) repaint(); }, chart, ranges, phone: onPhone, model, S };
})();
