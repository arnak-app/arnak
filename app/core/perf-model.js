/* Arnak · performance model (Stage C). Turns the app's tables into one answer per date range for every performance screen.
   No DOM, no network, no storage and nothing about the host: the same file can serve another shell. The maths is in invest.js. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, IV = node ? require('./invest.js') : root.ArnakInvest, HD = node ? require('./holdings.js') : root.ArnakHoldings;
  /* funds to compare with. fee = yearly management fee, already inside the price. All of them reinvest dividends. Names and colours belong to the screens.
     hedged has no market column of its own: it is the owner's own shekel fund that follows a US index, priced from the statements.
     local = priced in shekels on its own exchange (D.funds): no conversion, and the costs of an Israeli fund */
  const FUNDS = [{ key: 'hedged', hedged: true, fee: 0.0023 }, { key: 'TA125', hedged: false, local: true, fee: 0.0025 }, { key: 'CSPX', hedged: false, fee: 0.0007 }, { key: 'CNDX', hedged: false, fee: 0.0030 }, { key: 'IWDA', hedged: false, fee: 0.0020 }];
  const TAX = 0.25, asc = (a) => a.sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0));

  /* Assumptions, so that nothing here is tied to one person or broker. settings (all optional):
     { taxRate, costs: { fx, trade, buy, sell, <fund key>: { the same four } } }
     fx = conversion margin (0.006 = 0.6%), trade = $ per foreign trade, buy / sell = share of an Israeli fund purchase / sale.
     Order: set for that fund, set for all funds, what the ledger shows was usually paid, unknown (null: not counted, and the screen says so) */
  const share = (x, max) => (typeof x === 'number' && x >= 0 && x <= max ? x : null);
  function assumptions(settings, usual) {
    const S = settings || {}, C = S.costs || {}, MAX = { fx: 0.2, trade: 1000, buy: 0.2, sell: 0.2 }, costs = {};
    for (const f of FUNDS) {
      const keys = f.hedged || f.local ? ['buy', 'sell'] : ['fx', 'trade'], o = costs[f.key] = { fx: null, trade: null, buy: null, sell: null, from: null }; let set = false;
      for (const k of keys) { const v = share((C[f.key] || {})[k], MAX[k]) ?? share(C[k], MAX[k]); if (v != null) set = true; o[k] = v ?? usual[k]; }
      o.from = set ? 'settings' : keys.some((k) => o[k] != null) ? 'ledger' : null;
    }
    return { taxRate: share(S.taxRate, 0.6) ?? TAX, costs };
  }

  /* D: { ledger, market, quotes, statements, registry, live, portfolio, funds, today, settings } → everything that doesn't depend on the range */
  function prepare(D) {
    const { ledger, market, quotes = [], statements = [], registry = [], live = [], funds = [], today } = D;
    const col = (s) => asc(market.filter((r) => r[s] > 0).map((r) => [r.date, r[s]]));
    const now = (s, k) => { const q = quotes.find((x) => x.symbol === k); return q && q.price > 0 && s.length && today > s[s.length - 1][0] ? s.concat([[today, q.price]]) : s; };
    const fx = col('USDILS'), n = live.find((x) => /^USD\/ILS now$/i.test(x.name)); if (n && n.value > 0 && fx.length && today > fx[fx.length - 1][0]) fx.push([today, n.value]);
    /* the hedged fund: a shekel security that follows a US ticker; the one with most statements if there are several */
    const own = {}; let best = null;
    for (const r of registry) {
      const proxy = r.currency === 'ILS' && HD.source(r.source, r.symbol, 'ILS').proxy; if (!proxy) continue;
      const st = asc(statements.filter((x) => (r.code && x.code ? x.code === r.code : x.symbol === r.symbol) && x.units && x.price > 0).map((x) => [x.date, x.price])), s = st.length ? IV.fundSeries(now(col(proxy), proxy), st) : null;
      if (s) { own[r.code || r.symbol] = s; if (!best || st.length > best.n) best = { n: st.length, s }; }
    }
    const prices = { hedged: best && best.s }; for (const f of FUNDS) if (!f.hedged) { const s = f.local ? asc(funds.filter((r) => r.symbol === f.key && r.price > 0).map((r) => [r.date, r.price])) : now(col(f.key), f.key); prices[f.key] = !s.length ? null : f.local ? s : IV.times(s, fx); }
    const rates = HD.rates(market, quotes, live), rateAt = (c, d) => (c === 'ILS' ? 1 : IV.on(c === 'USD' ? fx : rates[c] || [], d));
    const names = {}, ends = {}, held = {}; for (const h of [...((D.portfolio || {}).closed || []), ...((D.portfolio || {}).open || [])]) if (h.code || h.symbol) { names[h.code || h.symbol] = h.name; if (h.open && h.value != null) ends[h.code || h.symbol] = h.value; if (h.open && h.pl != null) held[h.code || h.symbol] = h.pl; }
    const usual = IV.costs(ledger, fx); return { usual, D, fx, prices, rates: { ...rates, USD: fx }, rateAt, names, ends, held, ...assumptions(D.settings, usual), priceAt: IV.priceBook(ledger, market, statements, own) };
  }
  const costOf = (P, f) => { const c = P.costs[f.key]; return f.hedged || f.local ? (x) => Math.abs(x) * ((x > 0 ? c.buy : c.sell) || 0) : (x, d) => Math.abs(x) * (c.fx || 0) + (c.trade || 0) * (P.rateAt('USD', d) || 0); };
  /* what the money in the account on day d had cost: the broker's cost of each holding + cash. null when a holding's cost isn't known */
  function costAt(P, d) {
    const L = P.D.ledger.filter((e) => e.date <= d), st = (P.D.statements || []).filter((s) => s.date <= d), u = {}; for (const e of IV.live(IV.identify(L).ledger)) if (e.units) u[e.code || e.symbol] = (u[e.code || e.symbol] || 0) + e.units;
    const c = IV.cash(L, d); let sum = c.ils + c.usd * (P.rateAt('USD', d) || 0); for (const k in u) if (Math.abs(u[k]) > 1e-6) { const x = HD.brokerCost(L, k, st, P.rates); if (x == null) return null; sum += x; } return sum;
  }
  /* the portfolio's tax if everything were sold today: the rate on profits minus losses, plus tax already owed. null when a holding's cost isn't known */
  function saleTax(P) {
    const open = ((P.D.portfolio || {}).open || []).filter((h) => h.code || h.symbol); if (!P.D.portfolio || open.some((h) => h.pl == null)) return null;
    return Math.max(0, P.taxRate * open.reduce((s, h) => s + h.pl, 0)) + IV.live(P.D.ledger).reduce((s, e) => s + (e.kind === 'tax_due' ? e.price || 0 : 0), 0);
  }

  /* win: { from, to, start, end, gain, pct, approx, flows: [{date, amount}], vals: [{date, value, status}], line: [{date, value}] } */
  function range(P, win) {
    const { from, to } = win, ledger = P.D.ledger; if (!(from < to) || !(win.start >= 0)) return null;
    const line = win.line.filter((r) => r.date >= from && r.date <= to), dates = line.map((r) => r.date), taxes = IV.taxFlows(ledger, from, to), flows = win.flows;
    const W = { from, to, dates, line, flows, taxes, start: win.start, end: win.end, gain: win.gain, twr: win.pct, approx: !!win.approx, startEstimated: !!win.vals.length && win.vals[0].status !== 'verified', long: IV.days(from, to) > 370, taxRate: P.taxRate, held: P.held };
    W.in = flows.reduce((s, x) => s + Math.max(0, x.amount), 0); W.out = flows.reduce((s, x) => s - Math.min(0, x.amount), 0); W.tax = -IV.net(taxes) || 0;
    W.xirr = IV.xirr(W.start, W.end, flows, from, to);
    const t = taxes.length && win.vals.length > 1 ? IV.twr(win.vals, flows.concat(taxes), win.vals[0].date, win.vals[win.vals.length - 1].date) : null; W.twrBefore = taxes.length ? t && t.total : win.pct;
    const tax = to === P.D.today ? saleTax(P) : null, basis = costAt(P, from) ?? undefined; W.sold = tax == null ? null : { tax, end: W.end - tax }; W.funds = {};
    for (const f of FUNDS) {
      const s = P.prices[f.key], c = W.funds[f.key] = dates.length > 1 && s ? IV.compare(W, s, { cost: costOf(P, f), taxRate: P.taxRate, basis }) : null; if (!c) continue;
      const a = IV.on(s, from), b = IV.on(s, to); c.perf = a && b ? b / a - 1 : null; c.costs = P.costs[f.key]; c.sold = W.sold && { mine: W.sold.end, fund: c.end - c.openTax, diff: W.sold.end - (c.end - c.openTax) };
    }
    let parts; Object.defineProperty(W, 'parts', { get: () => (parts ??= IV.contribution(ledger, from, to, W.gain, { priceAt: P.priceAt, rateAt: P.rateAt, ends: to === P.D.today ? P.ends : {} })) });
    W.name = (p) => P.names[p.code] || p.symbol; return W;
  }
  /* both sides' money-weighted return from the start of the range up to day k. The last day is exactly the figure in the table */
  function at(W, key, k) {
    const c = W.funds[key]; if (!k) return { mine: 0, fund: 0 }; const pick = (x) => (x ? x.period : null);
    if (k === W.dates.length - 1) return { mine: pick(c.mine), fund: pick(c.fund) };
    const d = W.dates[k], f = c.flows.filter((x) => x.date <= d); return { mine: pick(IV.xirr(W.start, W.line[k].value, f, W.from, d)), fund: pick(IV.xirr(W.start, c.line[k].value, f, W.from, d)) };
  }
  /* growth of ₪1 without the effect of deposits: the portfolio (before capital gains tax, ending on W.twrBefore) and the funds' own prices */
  function growth(P, W, keys) {
    const g = [1], ext = W.flows.concat(W.taxes); if (W.twrBefore == null) return null;
    for (let i = 1; i < W.line.length; i++) { const f = ext.reduce((s, x) => (x.date > W.dates[i - 1] && x.date <= W.dates[i] ? s + x.amount : s), 0), v = W.line[i - 1].value; g.push(v > 0 && W.line[i].value - f > 0 ? g[i - 1] * (W.line[i].value - f) / v : g[i - 1]); }
    const n = g.length - 1, fix = Math.log((1 + W.twrBefore) / g[n]), out = { mine: g.map((x, i) => x * Math.exp(fix * i / n) - 1) };
    for (const k of keys) { const s = P.prices[k], p0 = s && IV.on(s, W.from), v = p0 && W.dates.map((d) => { const p = IV.on(s, d); return p == null ? null : p / p0 - 1; }); if (v && !v.includes(null)) out[k] = v; }
    return out;
  }
  const api = { FUNDS, TAX, prepare, range, at, growth };
  if (node) module.exports = api; else root.ArnakPerfModel = api;
})(typeof window !== 'undefined' ? window : globalThis);
