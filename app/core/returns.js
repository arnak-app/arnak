/* Arnak · returns of the investment book, per account and together, in any base currency. Pure functions: no page, no storage, no network.
   It goes through the movements of core/book.js day by day; core/book.js stays the one place that decides what counts and what a price is.
   Three figures, never mixed:
   · pct: what the investments did, whatever was paid in or out (time-weighted: the returns of the single days, multiplied)
   · owner: what the owner's own money earned, with its days (XIRR)
   · gain: money. value at the end − value at the start − money put in
   Rules
   · Put in: deposits, contributions, employer money, less withdrawals; also shares that came from elsewhere, at that day's market value. A move between two accounts counts in each of them and not in the two together.
   · Money that comes in is there from the start of its day, money that goes out until the end of it.
   · Price and exchange rate: the day's result in each currency at that day's rate is price; the change of the rate on what was held is exchange rate. (1 + pct) = (1 + pctPrice) × (1 + pctFx).
   · A day counts as valued only when every holding has a price and a rate of the last 7 days. Money that moved between two such days up to 35 days apart is weighted by its days (Modified Dietz, exact: false). Further apart: no pct, and why.
   · A period is covered from its first day to its last, or it has no return (why: 'short'). Its start may be valued with a price of the 7 days before it, never with a later one; its end may be up to 7 days old, and then says so (old). from and to are always the days the figures are really of; asked: the days that were wanted.
   · Fees and tax taken from the account are in the result. A return per year only from 365 days. Unknown is null with a reason, never 0. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, M = node ? require('./money.js') : root.ArnakMoney, B = node ? require('./book.js') : root.ArnakBook, I = node ? require('./invest.js') : root.ArnakInvest;
  const FRESH = 7, FAR = 35, TINY = 1e-6, PUT = new Set(['deposit', 'contribution', 'employer_match', 'withdrawal']), KINDS = { dividend: 'dividends', interest: 'interest', fee: 'fees', tax: 'taxes' }, days = M.days, before = (d) => new Date(Date.parse(d + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10);

  /* A price history from Google has old prices rewritten after a split; one written down day by day hasn't. The price around the split tells which: it fell with the split, or it didn't.
     → what a price of that day must be multiplied by, or null when it can't be told */
  function rewritten(series, splits) {
    const L = splits.map(([d, k]) => { const i = series.findIndex(([x]) => x >= d), p = series[i - 1], q = series[i]; if (!p || !q || days(p[0], q[0]) > FRESH || !(k > 0)) return [d, p ? null : 1]; const move = Math.log(q[1] / p[1]), full = Math.log(k), as = Math.abs(move + full), un = Math.abs(move); return [d, Math.min(as, un) > Math.abs(full) / 3 ? null : as < un ? 1 : k]; });
    return (day) => L.reduce((f, [d, k]) => (d <= day || f == null ? f : k == null ? null : f * k), 1);
  }

  /* D: as for ArnakBook.build; marks: days that will be asked for, so that each has a value of its own. → the value of every account on every day with a figure, and the money put in */
  function prepare(D) {
    const book = B.build({ ...D, trace: true }), { line, pair, prices, priceOf, curOf, per } = book.trace, today = D.today || D.day, end = book.day, base = D.base, rates = D.rates || {}, memo = new Map();
    const rate = (c, d) => { if (c === base) return 1; const k = c + d; let r = memo.get(k); if (r === undefined) memo.set(k, r = (M.rate(rates, c, base, d) || { rate: null }).rate); return r; };
    const list = book.accounts.filter((a) => a.detail === 'movements' || a.detail === 'ledger'), S = new Map(list.map((a) => [a.id, { a, cash: {}, qty: new Map(), rows: [], days: [], first: '', bad: null }]));
    const splits = {}, marks = new Set([end]), held = {}, used = new Set(), cut = new Set();
    for (const { r, d } of line) {
      const s = S.get(r.account); if (!s) continue; s.first ||= d; s.rows.push({ r, d }); marks.add(d); if (!r.symbol) continue; used.add(r.symbol); const k = r.account + '|' + r.symbol, n = held[k] || 0;
      if (r.type === 'split') cut.add(r.symbol); if (r.type === 'split' && n > TINY) (splits[r.symbol] ??= new Map()).set(d, (n + r.quantity) / n); held[k] = n + (r.type === 'cash_in_lieu' ? 0 : r.quantity || 0);
    }
    /* what isn't certain in the book has no return */
    for (const a of list) { const s = S.get(a.id), i = book.issues.find((x) => x.account === a.id && x.partial && x.why !== 'cash_below'), below = book.issues.find((x) => x.account === a.id && x.why === 'cash_below'); if (!s.first) s.bad = { why: 'empty', what: a.name }; else if ((D.half || []).includes(a.id)) s.bad = { why: 'doubt', what: a.name, issue: 'import_part' }; else if (i) s.bad = { why: 'doubt', what: String(i.about || i.what || ''), issue: i.why }; else if (below) s.bad = { why: 'cash_below_zero', what: below.about }; }
    const first = [...S.values()].map((s) => s.first).filter(Boolean).sort()[0] || end;
    for (const s of used) for (const [d] of prices[s] || []) if (d >= first && d <= end) marks.add(d); for (const q of D.positions || []) if (used.has(q.symbol) && q.price > 0 && q.date >= first && q.date <= end) marks.add(q.date); if (!used.size) for (const a in rates) for (const b in rates[a]) for (const [d] of rates[a][b]) if (d >= first && d <= end) marks.add(d);
    for (const d of D.marks || []) if (d && d >= first && d <= end) marks.add(d);
    const grid = [...marks].sort(), fix = {}; for (const s of used) fix[s] = splits[s] && prices[s] ? rewritten(prices[s], [...splits[s]].sort((x, y) => (x[0] < y[0] ? -1 : 1))) : () => 1;
    const old = new Map(grid.map((d) => [d, new Date(Date.parse(d + 'T00:00:00Z') - FRESH * 864e5).toISOString().slice(0, 10)])), seen = {}, quote = (s, a, d) => { const at = (seen[cut.has(s) ? a + '|' + s : s] ??= new Map()); let o = at.get(d); if (o !== undefined) return o; const q = priceOf(s, '', a, d, d), f = q.from === 'history' ? fix[s](q.at) : 1, fresh = q.price == null || f == null || q.at < old.get(d) ? null : { price: q.price * f, currency: q.currency }; at.set(d, o = fresh); return o; };
    /* what shares that came from elsewhere were worth that day; when it has no price, on the first day within a week that has */
    const worthOn = (s, a, d) => { const q = quote(s, a, d); if (q) return q; for (const [x, p] of prices[s] || []) if (x > d && days(d, x) <= FRESH) { const f = fix[s](x); return f == null ? null : { price: per(s, p) * f, currency: curOf(s, '') }; } return null; };

    for (const s of S.values()) {
      let i = 0, low = ''; s.flows = []; s.sums = [];
      for (const d of grid) {
        if (d < s.first) continue;
        for (; i < s.rows.length && s.rows[i].d <= d; i++) {
          const { r, d: on } = s.rows[i], p = pair.get(r), put = (amount, currency) => { const k = rate(currency, on); s.flows.push({ date: on, currency, own: amount, amount: amount == null || k == null ? null : amount * k, with: p && S.has(p.account) ? p.account : '', what: r.symbol || r.currency }); };
          if (r.amount) s.cash[r.currency] = (s.cash[r.currency] || 0) + r.amount;
          if (KINDS[r.type]) { const k = rate(r.currency, on); s.sums.push([on, KINDS[r.type], k == null ? null : r.amount * k]); }
          /* a fee or tax in its own column, beside a purchase, a sale or a dividend. The amount already has it in it, so here it is only named */
          if (r.type !== 'fee' && r.type !== 'tax' && r.amount) for (const [v, kind] of [[r.fee, 'fees'], [r.tax, 'taxes']]) if (v) { const k = rate(r.currency, on); s.sums.push([on, kind, k == null ? null : -Math.abs(v) * k]); }
          if (PUT.has(r.type) || (/^transfer/.test(r.type) && !r.symbol)) put(r.amount, r.currency);
          if (!r.symbol || !r.quantity) continue; const n = s.qty.get(r.symbol) || 0;
          if (r.type === 'cash_in_lieu') { const q = -r.quantity; if (q > 0 && Math.abs(n - Math.floor(n + TINY) - q) < 1e-3) s.qty.set(r.symbol, n - q); continue; }
          s.qty.set(r.symbol, n + r.quantity);
          if (/^transfer/.test(r.type) || (r.type === 'correction' && !r.amount)) { const q = worthOn(r.symbol, r.account, on); put(q ? q.price * r.quantity : null, q ? q.currency : base); }
        }
        const by = {}, none = []; let gross = 0; for (const [k, n] of s.qty) { if (Math.abs(n) < TINY) continue; const q = quote(k, s.a.id, d); if (!q) { none.push(k); continue; } by[q.currency] = (by[q.currency] || 0) + n * q.price; gross += Math.abs(n * q.price * (rate(q.currency, d) || 0)); }
        let cash = 0, value = 0; for (const c in s.cash) if (Math.abs(s.cash[c]) >= 0.005) { by[c] = (by[c] || 0) + s.cash[c]; cash += s.cash[c] * (rate(c, d) || 0); }
        for (const c in by) { const k = rate(c, d); if (k == null) none.push(c); else value += by[c] * k; }
        /* purchases without the money that paid for them: the file starts too late, or has no deposits. A few days are the bank being slower than the trade */
        if (cash < -1 && cash < -0.01 * gross) { low ||= d; if (days(low, d) > FRESH) s.bad ||= { why: 'cash_below_zero', what: low }; } else low = '';
        s.days.push({ date: d, value: none.length ? null : value, by, none });
      }
    }
    /* a price list for a drawing: every price in shares as they are now. Days whose place before or after a split can't be told are left out */
    const onOneScale = (s) => (prices[s] || []).map(([d, p]) => { const f = fix[s] ? fix[s](d) : 1, q = per(s, p); return f == null || q == null ? null : [d, q * f / [...(splits[s] || [])].reduce((k, [at, n]) => (at > d ? k * n : k), 1)]; }).filter(Boolean);
    return { D, base, end, today, book, onOneScale, accounts: S, grid, rate, without: book.accounts.filter((a) => !S.has(a.id)).map((a) => ({ id: a.id, name: a.name, why: 'no_history' })) };
  }

  /* one account or several as one. o: { from, to } */
  function over(P, ids, o = {}) {
    const set = new Set(ids), list = ids.map((id) => P.accounts.get(id)).filter(Boolean), out = { from: '', to: '', start: null, end: null, put: null, gain: null, gainPrice: null, gainFx: null, pct: null, pctPrice: null, pctFx: null, perYear: null, exact: true, owner: null, why: '', what: '', began: '', asked: { from: o.from || '', to: o.to && o.to < P.end ? o.to : P.end }, line: [], flows: [] };
    const no = (why, what) => ({ ...out, why, what }), bad = list.find((s) => s.bad); if (!list.length) return no('empty', ''); if (bad) return no(bad.bad.why, bad.bad.what);
    const first = list.map((s) => s.first).sort()[0], end = o.to && o.to < P.end ? o.to : P.end, at = list.map((s) => new Map(s.days.map((x) => [x.date, x]))), good = [], gaps = []; let miss = null;
    for (const d of P.grid) {
      if (d < first || d > end) continue; const day = { date: d, value: 0, by: {} }; let ok = true;
      list.forEach((s, i) => { const x = at[i].get(d); if (!x) return; if (x.value == null) { ok = false; gaps.push(miss = { date: d, what: x.none[0] }); } else { day.value += x.value; for (const c in x.by) day.by[c] = (day.by[c] || 0) + x.by[c]; } }); if (ok) good.push(day);
    }
    if (!good.length) return no('no_price', miss ? miss.what : '');
    const zero = { date: before(first), value: 0, by: {} }, asked = o.from || ''; let a = zero, k = 0; if (asked && asked < first) out.began = first;
    if (asked && asked >= first) { let i = good.length - 1; while (i >= 0 && good[i].date > asked) i--; if (i < 0 || days(good[i].date, asked) > FRESH) i++; if (i >= good.length) return no('no_price', miss ? miss.what : ''); a = good[i]; k = i + 1; }
    const b = good[good.length - 1]; if (b.date < a.date || (b === a)) return no('too_short', '');
    /* the prices begin after the first day that was asked for, or stop before the last: a shorter period is another figure, not this one */
    const late = a !== zero && a.date > asked, stops = days(b.date, end) > FRESH; if (late || stops) { const g = late ? gaps.filter((x) => x.date < a.date).pop() || miss : gaps.find((x) => x.date > b.date); return { ...no('short', g ? g.what : ''), from: a === zero ? first : a.date, to: b.date, old: stops }; }
    const f = list.flatMap((s) => s.flows.filter((x) => x.date > a.date && x.date <= b.date && !(x.with && set.has(x.with)))).sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0)); const lost = f.find((x) => x.amount == null); if (lost) return no('no_price', lost.what);
    const from = a === zero ? first : a.date, sum = (l, g) => l.reduce((t, x) => t + g(x), 0), n = days(from, b.date);
    out.from = from; out.to = b.date; out.start = a.value; out.end = b.value; out.put = sum(f, (x) => x.amount); out.flows = f.map((x) => ({ date: x.date, amount: x.amount })); out.gain = b.value - a.value - out.put; out.owner = I.xirr(a.value, b.value, out.flows, from, b.date);
    for (const kind of Object.values(KINDS)) { const l = list.flatMap((s) => s.sums.filter((x) => x[1] === kind && x[0] > a.date && x[0] <= b.date)); out[kind] = l.some((x) => x[2] == null) ? null : sum(l, (x) => x[2]); }
    if (miss && miss.date > b.date) { out.what = miss.what; out.old = true; }          // the figures end on the last day that everything had a price

    let p = a, i = 0, g = 1, gp = 1, peak = a.value, fx = 0, stop = null; out.line.push({ date: from === a.date ? a.date : before(first), value: a.value, put: 0, r: 0 }); let put = 0;
    for (; k < good.length; k++) {
      const q = good[k], len = days(p.date, q.date), near = len <= 5, inside = []; while (i < f.length && f[i].date <= q.date) inside.push(f[i++]);
      const net = sum(inside, (x) => x.amount), won = q.value - p.value - net; let rateWon = sum(inside, (x) => { const k = P.rate(x.currency, q.date); return k == null ? 0 : x.own * k - x.amount; });
      for (const c in p.by) { const k = P.rate(c, q.date); if (k != null) rateWon += p.by[c] * (k - P.rate(c, p.date)); } fx += rateWon; put += net;
      if (inside.length && len > FAR) stop ||= { why: 'no_price', what: miss ? miss.what : '' };
      if (inside.length && !near) out.exact = false;
      const cap = p.value + (near ? Math.max(0, net) : sum(inside, (x) => x.amount * (days(x.date, q.date) + (x.amount > 0 ? 1 : 0)) / len)); peak = Math.max(peak, cap);
      /* an account that is as good as empty has no return worth the name: a late dividend of 5 on a cent isn't 50,000% */
      if (cap > 0 && cap >= peak * 0.005) { g *= 1 + won / cap; gp *= 1 + (won - rateWon) / cap; } else if (Math.abs(won) >= 0.005) out.exact = false;
      out.line.push({ date: q.date, value: q.value, put, r: g - 1 }); p = q;
    }
    out.gainFx = fx; out.gainPrice = out.gain - fx;
    if (stop || !(g > 0) || !(gp > 0)) { if (stop) { out.why = stop.why; out.what = stop.what; } else out.why = 'too_low'; out.exact = false; out.line = out.line.map(({ r, ...x }) => x); return out; }
    out.pct = g - 1; out.pctPrice = gp - 1; out.pctFx = g / gp - 1; out.perYear = n >= 365 ? Math.pow(g, 365 / n) - 1 : null; return out;
  }

  /* everything: { base, accounts: [{ id, name, group, … }], total, without }. total leaves out accounts it can't follow and names them; it is then partial. Bank accounts aren't investments */
  const all = (D, o = {}) => { const P = prepare({ ...D, marks: [...(D.marks || []), o.from, o.to] }); return { ...sum(P, o), P }; };
  function sum(P, o = {}) {
    const bank = new Set(P.book.accounts.filter((a) => a.group === 'bank').map((a) => a.id)), accounts = [...P.accounts.values()].filter((s) => !bank.has(s.a.id)).map((s) => ({ id: s.a.id, name: s.a.name, group: s.a.group, currency: s.a.currency, ...over(P, [s.a.id], o) })), away = [...P.without.filter((a) => !bank.has(a.id)), ...accounts.filter((a) => a.gain == null && a.why !== 'too_short').map((a) => ({ id: a.id, name: a.name, why: a.why, what: a.what }))];
    const ids = accounts.filter((a) => !away.some((x) => x.id === a.id)).map((a) => a.id); return { base: P.base, accounts, total: { ...over(P, ids, o), ids, partial: away.length > 0 }, without: away };
  }

  /* The same money on the same days in one fund: { symbol, name, currency, dividends }. prices: of the Prices tab. '<symbol> DIVIDEND' there: what one share paid, on the day it left the price; it buys more of the fund.
     taxRate: on the profit part of money taken out; without one no tax is counted. → pct of the fund itself, and end / diff in money. why: what is missing */
  function against(P, R, fund, taxRate = null) {
    const out = { ...fund, pct: null, perYear: null, end: null, diff: null, owner: null, dividendsIn: fund.dividends === 'reinvested', taxRate, why: '' }, no = (why) => ({ ...out, why }), raw = (P.D.prices || {})[fund.symbol] || []; if (R.gain == null) return no('no_result'); if (!raw.length) return no('no_prices'); if (!M.isCode(M.code(fund.currency))) return no('no_currency');
    const paid = fund.dividends === 'reinvested' ? [] : (P.D.prices || {})[fund.symbol + ' DIVIDEND'] || [], s = []; if (paid.length) out.dividendsIn = true; let units = 1, j = 0, was = null; while (j < paid.length && paid[j][0] < raw[0][0]) j++;
    for (const [d, p] of raw) {
      if (was && d >= R.from && d <= R.to && days(was[0], d) <= FRESH && (p / was[1] < 0.7 || p / was[1] > 1.45)) return no('jump');          // a broad fund doesn't do that in a day: a split, or another unit
      while (j < paid.length && paid[j][0] <= d) units *= 1 + paid[j++][1] / p; was = [d, p]; if (d < before(R.from) && days(d, R.from) > FRESH) continue; const k = P.rate(M.code(fund.currency), d); if (k != null) s.push([d, p * units * k]);
    }
    const p0 = I.on(s, R.from), p1 = I.on(s, R.to); if (p0 == null || p1 == null) return no('no_prices');
    out.pct = p1 / p0 - 1; const n = days(R.from, R.to); out.perYear = n >= 365 ? Math.pow(p1 / p0, 365 / n) - 1 : null;
    const dates = R.line.map((x) => x.date).filter((d) => d >= R.from), c = I.compare({ from: R.from, to: R.to, start: R.start, end: R.end, flows: R.flows, dates }, s, { taxRate: taxRate || 0 }); if (!c) return { ...out, why: 'no_line' };
    out.path = [[R.from, 0], ...s.filter(([d]) => d > R.from && d <= R.to).map(([d, v]) => [d, v / p0 - 1])];
    return { ...out, end: c.end, diff: c.diff, owner: c.fund, tax: taxRate == null ? null : c.fundTax, line: c.line };
  }

  /* the owner's own return from the first day to each of up to n days: the last one is owner.period. → [[day, return]] */
  function personal(R, n = 120) {
    const l = R.line.filter((x) => x.date > R.from), step = Math.max(1, Math.ceil(l.length / n)), out = [[R.from, 0]];
    l.forEach((x, i) => { if ((l.length - 1 - i) % step) return; const r = I.xirr(R.start, x.value, R.flows.filter((f) => f.date <= x.date), R.from, x.date); if (r) out.push([x.date, r.period]); }); return out;
  }

  const API = { prepare, over, all, sum, against, personal };
  if (node) module.exports = API; else root.ArnakReturns = API;
})(typeof window !== 'undefined' ? window : globalThis);
