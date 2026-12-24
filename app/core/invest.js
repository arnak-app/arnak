/* Arnak · investment calculations. Pure functions, no DOM, no network: the desktop, the phone, the assistant and the tests
   all use this one file. Dates are 'YYYY-MM-DD'. Money that moves between the owner's bank and the account is an external flow
   (+ in, − out); trades, dividends, fees, taxes, currency conversions and broker bonuses are not.
   Every result says how sure it is: verified (from a statement) < reconstructed (from other documents) < estimated. */
(function (root) {
  'use strict';
  const DAY = 864e5, t = (d) => Date.parse(d + 'T00:00:00Z'), days = (a, b) => Math.round((t(b) - t(a)) / DAY);
  const LEVEL = ['verified', 'reconstructed', 'estimated'];
  const worst = (...q) => LEVEL[Math.max(0, ...q.flat().filter(Boolean).map((x) => { const i = LEVEL.indexOf(x); return i < 0 ? 2 : i; }))];
  const DEAD = /^(superseded|replaced by statement)$/;
  const live = (ledger) => ledger.filter((e) => !DEAD.test(e.status));
  const quality = (s) => (s === 'verified' || s === 'reconstructed' ? s : 'estimated');

  /* ---- series: [[date, value], …] sorted by date ---- */
  function find(s, d) { let lo = 0, hi = s.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (s[m][0] <= d) { r = m; lo = m + 1; } else hi = m - 1; } return r; }
  /* last value on or before the day; null when it is older than maxAge days (never a silent guess) */
  function on(s, d, maxAge = 7) { const i = find(s, d); return i < 0 || days(s[i][0], d) > maxAge ? null : s[i][1]; }
  /* first value on or after the day: money that arrives on a holiday is invested on the next trading day */
  function next(s, d, maxAge = 7) { const i = find(s, d), j = i >= 0 && s[i][0] === d ? i : i + 1; return j >= s.length || days(d, s[j][0]) > maxAge ? null : s[j][1]; }
  /* a fund known only at month ends: daily shape from a similar series, bent to pass exactly through every known price */
  function anchored(shape, anchors) {
    const out = [];
    for (let k = 0; k < anchors.length; k++) {
      const [a, pa] = anchors[k], sa = on(shape, a), nx = anchors[k + 1]; if (sa == null) return null;
      out.push([a, pa]); const ra = pa / sa, rb = nx ? nx[1] / on(shape, nx[0]) : ra, len = nx ? days(a, nx[0]) : 1;
      for (let i = find(shape, a) + 1; i < shape.length && (!nx || shape[i][0] < nx[0]); i++) out.push([shape[i][0], shape[i][1] * (nx ? ra + (rb - ra) * days(a, shape[i][0]) / len : ra)]);
    }
    return out;
  }
  /* Israeli funds that track US stocks: a price dated Friday to Sunday still reflects Thursday's US close (Tel Aviv closes on
     Friday before New York opens), so that is the US day it must be paired with. Monday to Thursday: the same day.
     Checked on 27 statements: the month-to-month error against SPY falls from 0.81% to 0.16%. */
  function fundDay(d) { const w = new Date(t(d)).getUTCDay(), back = w === 5 ? 1 : w === 6 ? 2 : w === 0 ? 3 : 0; return new Date(t(d) - back * DAY).toISOString().slice(0, 10); }
  /* daily estimate of such a fund from statement prices + a US series; on the statement's own date it gives the statement's price */
  function fundSeries(shape, statements) {
    const a = statements.map(([d, p]) => { const i = find(shape, fundDay(d)); return i < 0 ? null : [shape[i][0], p]; }).filter(Boolean), s = a.length ? anchored(shape, a) : null;
    if (!s) return null; const m = new Map(s); statements.forEach(([d, p]) => m.set(d, p)); return [...m].sort((x, y) => (x[0] < y[0] ? -1 : 1));
  }
  const times = (a, b) => a.map(([d, v]) => { const x = on(b, d); return x == null ? null : [d, v * x]; }).filter(Boolean);

  /* ---- external money ---- */
  const flows = (ledger, from, to) => live(ledger).filter((e) => (e.kind === 'deposit' || e.kind === 'withdrawal') && (!from || e.date > from) && (!to || e.date <= to))
    .map((e) => ({ date: e.date, amount: e.ils, status: quality(e.status) })).sort((a, b) => (a.date < b.date ? -1 : 1));
  /* the same, with tax treated as money taken out: gives the return before tax */
  const taxFlows = (ledger, from, to) => live(ledger).filter((e) => (e.kind === 'tax' || e.kind === 'tax_refund') && (!from || e.date > from) && (!to || e.date <= to)).map((e) => ({ date: e.date, amount: e.ils, status: quality(e.status) }));
  const net = (f) => f.reduce((s, x) => s + x.amount, 0);

  /* ---- returns ---- */
  /* one period, money weighted by the share of the period it was inside (Modified Dietz) */
  function dietz(v0, v1, f, from, to) {
    const len = days(from, to); if (!(len > 0)) return null;
    const cap = v0 + f.reduce((s, x) => s + x.amount * days(x.date, to) / len, 0);
    return cap > 0 ? (v1 - v0 - net(f)) / cap : null;
  }
  /* time-weighted return: periods between known valuations, chained. Exact only where no money moved inside a period. */
  function twr(values, f, from, to) {
    const v = values.filter((x) => x.date >= from && x.date <= to).sort((a, b) => (a.date < b.date ? -1 : 1));
    if (v.length < 2) return null;
    let g = 1, exact = true, biggest = 0; const q = []; const line = [{ date: v[0].date, r: 0 }];
    for (let i = 1; i < v.length; i++) {
      const a = v[i - 1], b = v[i], fi = f.filter((x) => x.date > a.date && x.date <= b.date), r = dietz(a.value, b.value, fi, a.date, b.date);
      if (r == null) return null;
      if (fi.some((x) => x.date !== b.date)) exact = false; biggest = Math.max(biggest, ...fi.map((x) => Math.abs(x.amount) / a.value));
      q.push(quality(a.status), quality(b.status), ...fi.map((x) => x.status)); g *= 1 + r; line.push({ date: b.date, r: g - 1 });
    }
    const n = days(v[0].date, v[v.length - 1].date);
    return { total: g - 1, annual: n >= 365 ? Math.pow(g, 365 / n) - 1 : null, from: v[0].date, to: v[v.length - 1].date, method: exact ? 'exact' : 'modified-dietz', exact: exact && worst(q) === 'verified', biggestFlow: biggest, quality: worst(q), line };
  }
  /* money-weighted return (XIRR): the yearly rate that turns the starting value and every deposit into the end value */
  function xirr(v0, v1, f, from, to) {
    const n = days(from, to); if (!(n > 0) || !(v0 + f.filter((x) => x.amount > 0).reduce((s, x) => s + x.amount, 0) > 0)) return null;
    const npv = (r) => v0 * Math.pow(1 + r, n / 365) + f.reduce((s, x) => s + x.amount * Math.pow(1 + r, days(x.date, to) / 365), 0) - v1;
    let lo = -0.9999, hi = 1; while (npv(hi) < 0 && hi < 1e6) hi *= 4;
    if (npv(lo) > 0 || npv(hi) < 0) return null;
    for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (npv(m) < 0) lo = m; else hi = m; }
    const r = (lo + hi) / 2; return { annual: n >= 365 ? r : null, period: Math.pow(1 + r, n / 365) - 1 };
  }
  /* everything for one window. basis 'net' = after fees and the tax already paid; 'beforeTax' = tax counted as money taken out */
  function performance(ledger, values, from, to, basis = 'net') {
    const v = values.filter((x) => x.date <= to).sort((a, b) => (a.date < b.date ? -1 : 1)), a = v.filter((x) => x.date <= from).pop() || v[0], b = v[v.length - 1];
    if (!a || !b || a.date >= b.date) return null;
    const ext = flows(ledger, a.date, b.date), f = basis === 'beforeTax' ? ext.concat(taxFlows(ledger, a.date, b.date)) : ext;
    return { basis, from: a.date, to: b.date, start: a.value, end: b.value, deposited: net(ext), gain: b.value - a.value - net(f), twr: twr(v, f, a.date, b.date), xirr: xirr(a.value, b.value, f, a.date, b.date), quality: worst(quality(a.status), quality(b.status), f.map((x) => x.status)) };
  }

  /* ---- benchmark: the same money on the same days ----
     def: { key, name, prices (₪, dividends already inside), hedged, dividends, fees, tax, quality } */
  function benchmark(def, v0, f, from, to) {
    for (const k of ['prices', 'hedged', 'dividends', 'fees', 'tax']) if (def[k] == null) throw new Error('benchmark ' + def.key + ': missing ' + k);
    const p0 = on(def.prices, from), p1 = on(def.prices, to); if (p0 == null || p1 == null) return null;
    let u = v0 / p0; for (const x of f) { const p = next(def.prices, x.date) ?? on(def.prices, x.date); if (p == null) return null; u += x.amount / p; }
    if (u < 0) return null;
    return { key: def.key, end: u * p1, gain: u * p1 - v0 - net(f), twr: p1 / p0 - 1, assumptions: { hedged: def.hedged, dividends: def.dividends, fees: def.fees, tax: def.tax }, quality: worst(def.quality || 'estimated', f.map((x) => x.status)) };
  }

  /* ---- which security a line belongs to ----
     Statements print dividends, taxes and some fees with a ticker only, and trades entered before their statement have no code either.
     Such a line gets a security's code only when there is exactly one it can be. Anything else is listed in issues and never guessed:
       ambiguous   several securities have this symbol and more than one was held then (or none)
       unknown     no security with this symbol was ever traded
       not held    the one security with this symbol wasn't held around that day
       currency    a trade in another currency than the only security with this symbol
     A trade of a symbol that has no code anywhere yet (bought since the last statement) is kept under its symbol. */
  const HELD_AFTER = 120;                                                             // a dividend can be paid months after the last day of holding
  function identify(ledger) {
    const codes = {}, moves = {}, cur = {}, out = [], issues = [], put = (k, e) => { (moves[k] ??= []).push([e.date, e.units]); if (e.kind === 'buy' || e.kind === 'sell') (cur[k] ??= new Set()).add(e.currency || 'USD'); };
    for (const e of live(ledger)) if (e.code && e.symbol && e.units) { (codes[e.symbol] ??= new Set()).add(e.code); put(e.code, e); }
    const need = (e) => !e.code && e.symbol && !DEAD.test(e.status), flag = (e, reason) => { issues.push({ type: 'line', reason, date: e.date, kind: e.kind, symbol: e.symbol, units: e.units || 0, ils: e.ils || 0, usd: e.usd || 0 }); return { ...e, unresolved: reason }; };
    const got = new Map();
    for (const e of ledger) if (need(e) && e.units) {                                  // trades first: they decide what was held
      const c = [...(codes[e.symbol] || [])], k = c.length === 1 ? c[0] : '';
      if (c.length > 1) got.set(e, flag(e, 'ambiguous'));
      else if (k && (e.kind === 'buy' || e.kind === 'sell') && cur[k] && e.currency && !cur[k].has(e.currency)) got.set(e, flag(e, 'currency'));
      else { got.set(e, k ? { ...e, code: k } : e); put(k || e.symbol, e); }
    }
    const heldAt = (k, d) => { let u = 0, end = null; for (const [x, n] of [...(moves[k] || [])].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : b[1] - a[1]))) { if (x > d && days(d, x) > 7) break; u += n; end = u > 1e-6 ? null : x; if (u > 1e-6 && x > d) return true; } return u > 1e-6 || (end != null && days(end, d) <= HELD_AFTER); };
    for (const e of ledger) {
      if (!need(e) || e.units) { out.push(got.get(e) || e); continue; }
      const c = [...(codes[e.symbol] || [])], all = c.length ? c : moves[e.symbol] ? [e.symbol] : [], was = all.filter((k) => heldAt(k, e.date));
      out.push(!all.length ? flag(e, 'unknown') : was.length === 1 ? (was[0] === e.symbol && !c.length ? e : { ...e, code: was[0] }) : flag(e, all.length === 1 ? 'not held' : 'ambiguous'));
    }
    return { ledger: out, issues };
  }

  /* ---- positions, open and closed, by average cost ---- */
  /* fx: the dollar series, or one series per currency { USD: [[date, rate]…], EUR: … }. A currency without a rate gives null in ₪. */
  const rateOn = (fx, cur, d) => (cur === 'ILS' ? 1 : on((Array.isArray(fx) ? (cur === 'USD' ? fx : null) : fx && fx[cur]) || [], d));
  /* every figure in a position's own currency really is in that currency: an amount in another one (shares moved in at a ₪ price)
     is converted at that day's rate and the position is marked converted; without a rate the figure is unknown */
  function positions(ledger, fx) {
    const P = {}, ev = live(identify(ledger).ledger).filter((e) => e.date && !(e.unresolved && !e.units)).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)), add = (a, b) => (a == null || b == null ? null : a + b);
    const key = (e) => (e.unresolved ? '?' + e.symbol : e.code || e.symbol), own = {};
    for (const w of [(e) => e.kind !== 'rights', (e) => /^transfer/.test(e.kind) === false && e.kind !== 'rights']) for (const e of ev) if (e.units && w(e)) own[key(e)] = e.currency || 'USD';      // its currency = the one it was last traded in
    const at = (k, e) => (P[k] ??= { code: k, symbol: e.symbol, currency: null, units: 0, cost: 0, costIls: 0, realized: 0, realizedIls: 0, dividends: 0, dividendsIls: 0, fees: 0, feesIls: 0, bought: 0, boughtFor: 0, boughtIls: 0, sold: 0, soldFor: 0, movedOut: 0, converted: false, oversold: false, first: e.date, last: e.date, status: 'verified' });
    /* the ledger has two cash columns; an amount in any other currency is units × price */
    const paid = (e, cur) => { const c = cur === 'USD' ? e.usd : cur === 'ILS' ? e.ils : 0; return c || -e.units * (e.price || 0); };
    const into = (p, v, cur, d) => { const c = own[p.code] || cur; if (cur === c || !v) return v; const a = rateOn(fx, cur, d), b = rateOn(fx, c, d); p.converted = true; return a == null || b == null ? null : v * a / b; };
    /* a statement can list a same-day sale above its purchase: that purchase counts first, so nothing is sold that wasn't there yet */
    const held = {}; for (let i = 0; i < ev.length; i++) { const e = ev[i], k = key(e); if (e.units < 0 && (held[k] || 0) + e.units < -1e-6) { const j = ev.findIndex((x, n) => n > i && x.date === e.date && key(x) === k && x.units > 0); if (j > 0) { ev.splice(i, 0, ev.splice(j, 1)[0]); i--; continue; } } if (e.units) held[k] = (held[k] || 0) + e.units; }
    for (const e of ev) {
      const k = key(e); if (!k) continue; const cur = e.currency || 'USD', r = rateOn(fx, cur, e.date);
      if (e.kind === 'fee' || e.kind === 'dividend' || e.kind === 'dividend_tax') {
        const p = at(k, e), v = e.usd || e.ils, c = e.usd ? 'USD' : 'ILS', q = rateOn(fx, c, e.date), x = q == null ? null : v * q, y = into(p, v, c, e.date);
        if (e.kind === 'fee') { p.fees = add(p.fees, y); p.feesIls = add(p.feesIls, x); } else { p.dividends = add(p.dividends, y); p.dividendsIls = add(p.dividendsIls, x); } continue;
      }
      if (!e.units) continue; const p = at(k, e); p.last = e.date; p.status = worst(p.status, quality(e.status)); p.currency = own[k] || cur;
      if (e.units > 0) { const c0 = e.kind === 'buy' ? Math.abs(paid(e, cur)) : e.units * (e.price || 0), ils = r == null ? null : c0 * r, c = into(p, c0, cur, e.date); p.units += e.units; p.cost = add(p.cost, c); p.costIls = add(p.costIls, ils); p.bought += e.units; p.boughtFor = add(p.boughtFor, c); p.boughtIls = add(p.boughtIls, ils); }
      else {
        const got = paid(e, cur), part = p.units > 0 ? Math.min(1, -e.units / p.units) : 1; if (-e.units > p.units + 1e-6) p.oversold = true;
        if (e.kind === 'transfer_out') p.movedOut -= e.units;                             // moved to another account: it takes its cost along, nothing was earned
        else {
          const g = into(p, got, cur, e.date);
          p.realized = g == null || p.cost == null || p.realized == null ? null : p.realized + g - p.cost * part; p.realizedIls = r == null || p.costIls == null || p.realizedIls == null ? null : p.realizedIls + got * r - p.costIls * part; if (e.kind !== 'expired') { p.sold -= e.units; p.soldFor = add(p.soldFor, g); }      // expired rights leave for nothing, but weren't sold
        }
        if (p.cost != null) p.cost -= p.cost * part; if (p.costIls != null) p.costIls -= p.costIls * part; p.units += e.units;
        if (Math.abs(p.units) < 1e-6) { p.units = 0; p.cost = 0; p.costIls = 0; }
      }
    }
    return Object.values(P).filter((p) => p.currency).map((p) => ({ ...p, code: p.code.replace(/^\?/, ''), open: p.units > 0 }));
  }
  /* what the account was worth on each day, from the ledger and daily prices. prices: { SYMBOL: series in its own currency };
     a security without a daily price stays at its last trade price. Returns null for a day without a dollar rate,
     or without the rate of another currency held that day (rates: { EUR: series, … }). */
  /* shares that came for nothing (rights, a bonus) don't make the others worth nothing: the last price above zero stays. After a split each share is worth its part of it */
  const SPLIT = /split|פיצול/i;
  function valueLine(ledger, prices, fx, dates, rates) {
    const ev = live(identify(ledger).ledger).filter((e) => e.date).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)), units = {}, info = {}, seen = {}; let i = 0, ils = 0, usd = 0;
    for (const e of ev) if (e.code && e.units) (seen[e.symbol] ??= new Set()).add(e.code);      // one symbol, two securities: a price by symbol could be the other one's
    return dates.map((d) => {
      for (; i < ev.length && ev[i].date <= d; i++) { const e = ev[i], k = e.code || e.symbol; ils += e.ils || 0; usd += e.usd || 0; if (e.units) { units[k] = (units[k] || 0) + e.units; if (Math.abs(units[k]) < 1e-6) delete units[k]; const x = info[k] || {}, n = units[k], f = SPLIT.test(e.kind) && n > e.units ? (n - e.units) / n : 1; info[k] = { s: e.symbol, c: e.currency, p: e.price > 0 ? e.price : (x.p ?? 0) * f }; } }
      const r = on(fx, d); if (r == null) return [d, null]; let v = ils + usd * r;
      for (const k in units) { const x = info[k], own = prices[k] || (seen[x.s] && seen[x.s].size > 1 ? null : prices[x.s]), p = (own && on(own, d)) ?? x.p; const q = x.c === 'USD' ? r : rateOn(rates, x.c, d); if (q == null) return [d, null]; v += units[k] * p * q; }
      return [d, v];
    });
  }
  /* which bank rows make up a transfer of this size: one row of exactly that amount, else the smallest group that adds up to it.
     Fees and other payments on the same days never matter. Returns [] when nothing fits. */
  function matchTransfer(rows, amount) {
    const eq = (x) => Math.abs(x - amount) <= 1, one = rows.filter((r) => eq(r.amount)); if (one.length) return [one[one.length - 1]];
    const c = rows.filter((r) => r.amount > 0 && r.amount < amount).sort((a, b) => b.amount - a.amount).slice(0, 14);
    for (let n = 2; n <= 4; n++) { const pick = (from, left, sum) => { if (!left) return eq(sum) ? [] : null; for (let k = from; k < c.length; k++) { if (sum + c[k].amount > amount + 1) continue; const r = pick(k + 1, left - 1, sum + c[k].amount); if (r) return [c[k], ...r]; } return null; }, g = pick(0, n, 0); if (g) return g; }
    return [];
  }
  /* bank transfers to (+) or from (−) the account since the last statement that the ledger doesn't have yet: money on its way */
  function inTransit(bank, ledger, since) {
    const re = /אקסלנס|excellence/i, left = flows(ledger, since).map((f) => ({ date: f.date, amount: f.amount })), out = [];
    for (const b of bank) { const d = String(b.date).slice(0, 10); if (!(b.amount > 0) || d <= since || !re.test(b.what + ' ' + b.note)) continue; const a = /^out$/i.test(b.dir) ? b.amount : -b.amount, i = left.findIndex((f) => Math.abs(f.amount - a) <= 1 && Math.abs(days(f.date, d)) <= 10); if (i >= 0) left.splice(i, 1); else out.push({ date: d, amount: a, status: 'in transit' }); }
    return out;
  }
  const cash = (ledger, to) => live(ledger).filter((e) => !to || e.date <= to).reduce((c, e) => ({ ils: c.ils + (e.ils || 0), usd: c.usd + (e.usd || 0) }), { ils: 0, usd: 0 });
  /* a dollar holding's ₪ profit = price part (at the dollar rate paid) + dollar part (the rate change on today's value) */
  function splitCurrency(units, price, costUsd, costIls, fxNow) { const f0 = costIls / costUsd, v = units * price; return { total: v * fxNow - costIls, price: (v - costUsd) * f0, currency: v * (fxNow - f0) }; }

  /* ---- performance against an index fund (Stage C) ----
     Three questions, never mixed in one figure:
     · what happened: the portfolio as it is against the same deposits and withdrawals in the fund. The tax the owner paid is NOT taken from the fund:
       whoever just holds a fund pays tax only when selling, so the fund pays taxRate on the profit part of what is withdrawn from it, and nothing else
     · the investments alone, before tax: time-weighted return before tax against the change of the fund's price (no tax assumption at all)
     · if everything were sold today: the same rate on the profit not yet realized, on both sides (openTax). An estimate
     The portfolio's commissions and conversions are already in its value, so the fund is charged the costs it is given on each purchase and sale */
  const median = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  /* the owner's usual costs, read from the ledger: fx = margin of a dollar conversion over the official rate, trade = $ per foreign trade,
     buy / sell = share of an Israeli fund purchase / sale. null = too few examples to say */
  function costs(ledger, fx) {
    const L = live(ledger), few = (a, k) => (a.length >= k ? median(a) : null), day = {};
    const conv = L.filter((e) => e.kind === 'fx' && e.ils && e.usd).map((e) => { const r = on(fx, e.date); return r == null ? null : (Math.abs(e.ils / e.usd) / r - 1) * (e.usd > 0 ? 1 : -1); }).filter((x) => x != null);
    const foreign = new Set(L.filter((e) => (e.kind === 'buy' || e.kind === 'sell') && e.currency === 'USD').map((e) => e.date + ' ' + e.symbol));
    for (const e of L) if (e.kind === 'fee' && e.usd && foreign.has(e.date + ' ' + e.symbol)) day[e.date + ' ' + e.symbol] = (day[e.date + ' ' + e.symbol] || 0) - e.usd;
    const il = (k) => L.filter((e) => e.kind === k && e.currency === 'ILS' && e.ils).map((e) => (e.fee || 0) / Math.abs(e.ils)), c = few(conv, 3);
    return { fx: c == null ? null : Math.max(0, c), trade: few(Object.values(day), 3), buy: few(il('buy'), 1), sell: few(il('sell'), 1) };
  }
  /* the fund day by day. Money buys on the first trading day after it arrives and waits as cash until then.
     o: cost(amount, date) in ₪ for each purchase or sale, taxRate on the profit part of a withdrawal, by average cost;
     basis: what the starting money had cost (default: its value then), so profit from before the start isn't forgiven */
  function fundLine(prices, v0, f, dates, o = {}) {
    const p0 = on(prices, dates[0]); if (p0 == null) return null;
    const q = [...f].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)).map((x) => { const i = find(prices, x.date), j = i >= 0 && prices[i][0] === x.date ? i : i + 1; return { ...x, at: j < prices.length ? prices[j] : null }; });
    let u = v0 / p0, basis = o.basis ?? v0, cost = 0, tax = 0, profit = 0; const line = [], done = new Set();
    for (const d of dates) {
      let wait = 0;
      for (const x of q) {
        if (x.date > d) break; if (done.has(x)) continue;
        if (!x.at || x.at[0] > d) { wait += x.amount; continue; }
        const p = x.at[1], c = o.cost ? o.cost(x.amount, x.at[0]) : 0; done.add(x); cost += c;
        if (x.amount > 0) { u += (x.amount - c) / p; basis += x.amount - c; }
        else { const avg = u > 0 ? basis / u : p, t = (o.taxRate || 0) * Math.max(0, p - avg), n = (c - x.amount) / (p - t); tax += n * t; u -= n; basis -= n * avg; if (u < -1e-9) return null; }
      }
      const p = on(prices, d); if (p == null) return null;
      profit = u * p - basis; line.push({ date: d, value: u * p + wait });
    }
    return { line, cost, tax, profit };
  }
  /* W: { from, to, start, end, flows, dates }. o: cost, taxRate (default 25%), basis. openTax = the tax if the fund were sold on the last day */
  function compare(W, prices, o = {}) {
    if (!prices || !prices.length) return null;
    const rate = o.taxRate ?? 0.25, f = W.flows, r = fundLine(prices, W.start, f, W.dates, { cost: o.cost, taxRate: rate, basis: o.basis }); if (!r) return null;
    const end = r.line[r.line.length - 1].value;
    return { line: r.line, end, diff: W.end - end, gain: end - W.start - net(f), cost: r.cost, fundTax: r.tax, openTax: rate * Math.max(0, r.profit), flows: f, mine: xirr(W.start, W.end, f, W.from, W.to), fund: xirr(W.start, end, f, W.from, W.to) };
  }
  const annual = (r, from, to) => { const k = days(from, to); return k >= 365 && r != null ? Math.pow(1 + r, 365 / k) - 1 : null; };
  /* a hypothetical amount is shown no finer than it is known: ₪100, or ₪10 below ₪1,000 */
  const tidy = (v) => { const s = Math.abs(v) >= 1000 ? 100 : 10; return Math.round(v / s) * s || 0; };

  /* the best known price of a security on a day: that week's close; else the latest statement or trade of the last 45 days; else null.
     own: { code: series } for a security priced in another way */
  function priceBook(ledger, market, statements, own = {}) {
    const L = live(identify(ledger).ledger).filter((e) => e.symbol && e.units), codes = {}, memo = {}; for (const e of L) (codes[e.symbol] ??= new Set()).add(e.code || e.symbol);
    const asc = (a) => a.sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0));
    return (code, symbol, d) => {
      const m = (memo[code] ??= { close: own[code] || (codes[symbol] && codes[symbol].size > 1 ? [] : asc(market.filter((r) => r[symbol] > 0).map((r) => [r.date, r[symbol]]))),
        seen: asc(L.filter((e) => (e.code || e.symbol) === code && e.price > 0).map((e) => [e.date, e.price]).concat(statements.filter((r) => (r.code || r.symbol) === code && r.units && r.price > 0).map((r) => [r.date, r.price]))) });
      return on(m.close, d) ?? on(m.seen, d, 45);
    };
  }
  /* what each holding added in ₪ between two days: value change − money put in + dividends after their tax. Capital gains tax and commissions
     are listed apart; rest = cash, interest and conversions. The parts always add up to gain. A holding without a price has gain null (partial).
     o: priceAt(code, symbol, date), rateAt(currency, date), ends: { code: ₪ value on screen today } */
  function contribution(ledger, from, to, gain, o) {
    const C = {}; let tax = 0, fees = 0; const ils = (e) => (e.ils || 0) + (e.usd ? e.usd * o.rateAt('USD', e.date) : 0);
    const at = (e) => { const k = e.unresolved ? '?' + e.symbol : e.code || e.symbol; return (C[k] ??= { code: k, symbol: e.symbol, u0: 0, u1: 0, flow: 0, dividends: 0, currency: 'USD' }); };
    for (const e of live(identify(ledger).ledger).filter((x) => x.date <= to)) {
      const inside = e.date > from;
      if (e.symbol && e.units) { const c = at(e); c.currency = e.currency || 'USD'; c.u1 += e.units; if (!inside) c.u0 += e.units; else c.flow += ils(e) || -e.units * (e.price || 0) * o.rateAt(c.currency, e.date); continue; }
      if (!inside) continue;
      if (e.kind === 'dividend' || e.kind === 'dividend_tax') at(e).dividends += ils(e);
      else if (e.kind === 'tax' || e.kind === 'tax_refund') tax += ils(e);
      else if (e.kind === 'fee') fees += ils(e);
    }
    const parts = [], val = (c, u, d) => { if (Math.abs(u) < 1e-6) return 0; const p = o.priceAt(c.code, c.symbol, d), r = c.currency === 'ILS' ? 1 : o.rateAt(c.currency, d); return p == null || r == null ? null : u * p * r; };
    for (const c of Object.values(C)) {
      const closed = Math.abs(c.u1) < 1e-6, a = val(c, c.u0, from), b = !closed && o.ends[c.code] != null ? o.ends[c.code] : val(c, c.u1, to), g = a == null || b == null ? null : b - a + c.flow + c.dividends;
      if (g == null || Math.abs(g) >= 0.5) parts.push({ code: c.code, symbol: c.symbol, gain: g, dividends: c.dividends, closed });
    }
    parts.sort((x, y) => (y.gain ?? -Infinity) - (x.gain ?? -Infinity));
    return { parts, tax, fees, rest: gain - parts.reduce((s, p) => s + (p.gain || 0), 0) - tax - fees, partial: parts.some((p) => p.gain == null) };
  }

  const api = { days, on, next, anchored, fundDay, fundSeries, times, valueLine, matchTransfer, inTransit, flows, taxFlows, net, dietz, twr, xirr, performance, benchmark, costs, fundLine, compare, annual, tidy, priceBook, contribution, identify, positions, cash, splitCurrency, worst, live };
  root.ArnakInvest = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
