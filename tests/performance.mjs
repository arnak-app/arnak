// Performance (Stage C): returns, comparison with index funds, contribution by holding. Invented numbers only.
//   node tests/performance.mjs logic     the calculations (seconds)
//   node tests/performance.mjs screens   the real pages; add desk or phone for one of them
//   node tests/performance.mjs           both
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import { createRequire } from 'node:module';
import { ROOT } from './lib/build.mjs';
const I = createRequire(import.meta.url)(path.join(ROOT, 'app', 'core', 'invest.js'));
const APP = path.join(ROOT, 'app');
let n = 0, bad = 0; const ok = (name, f) => { let pass = false, info = ''; try { const r = typeof f === 'function' ? f() : f; pass = r === true; if (!pass) info = JSON.stringify(r); } catch (e) { info = e.message; } console.log((pass ? 'PASS ' : 'FAIL ') + name + (pass ? '' : '  — ' + info)); n++; if (!pass) bad++; };
const near = (a, b, e = 0.01) => (a != null && Math.abs(a - b) <= e) || [a, b];
const all = (...x) => x.find((v) => v !== true) ?? true;

function logic() {
  const D = (k) => new Date(Date.UTC(2025, 0, 1 + k)).toISOString().slice(0, 10), days = Array.from({ length: 400 }, (_, i) => D(i));
  const px = days.map((d, i) => [d, 100 * 1.0004 ** i * (1 + 0.03 * Math.sin(i / 9))]), at = (i) => px[i][1];
  const F = (k, amount) => ({ date: D(k), amount, status: 'verified' }), fl = [F(60, 5000), F(200, -2000)];
  const W = (o) => ({ from: D(0), to: D(399), start: 10000, end: 14000, flows: fl, taxes: [], dates: days, ...o });
  const last = (r) => r.line[r.line.length - 1].value;

  /* the same money in the fund, day by day */
  ok('fund: starts at the same value; units bought and sold on the days money moved', () => { const r = I.fundLine(px, 10000, fl, days); return all(near(r.line[0].value, 10000), near(last(r), (10000 / at(0) + 5000 / at(60) - 2000 / at(200)) * at(399))); });
  ok('fund: ends at the same figure as the existing benchmark calculation', () => near(last(I.fundLine(px, 10000, fl, days)), I.benchmark({ key: 'x', prices: px, hedged: false, dividends: 'inside', fees: 'in price', tax: 'none' }, 10000, fl, D(0), D(399)).end));
  ok('fund: money arriving on a holiday waits as cash and buys on the next trading day', () => { const p = [['2025-01-01', 10], ['2025-01-06', 20], ['2025-01-07', 40]], r = I.fundLine(p, 100, [{ date: '2025-01-04', amount: 100 }], ['2025-01-01', '2025-01-04', '2025-01-06', '2025-01-07']); return all(near(r.line[1].value, 200), near(r.line[2].value, 300), near(last(r), 600)); });
  ok('fund: no price at the start gives no figure instead of a guess', () => I.fundLine(px, 1, [], ['2024-01-01', D(9)]) === null);
  ok('fund: more taken out than there was gives no figure', () => I.fundLine(px, 1000, [F(5, -9000)], days) === null);
  ok('fund: commission and conversion are taken from every purchase and every sale', () => { const r = I.fundLine(px, 10000, fl, days, { cost: (x) => Math.abs(x) * 0.006 + 20 }); return all(near(last(r), (10000 / at(0) + (5000 - 50) / at(60) - (2000 + 32) / at(200)) * at(399)), near(r.cost, 82)); });
  ok('fund: tax on the profit part of a withdrawal, by average cost, so that the same money reaches the bank', () => { const p = [['2025-01-01', 100], ['2025-01-02', 200], ['2025-01-03', 200]], r = I.fundLine(p, 1000, [{ date: '2025-01-02', amount: -700 }], p.map((x) => x[0]), { taxRate: 0.25 }); /* 10 units at 100; each sold unit leaves 200 − 25 = 175 → 4 units */ return all(near(last(r), 1200), near(r.tax, 100)); });
  ok('fund: selling at a loss pays no tax', () => { const p = [['2025-01-01', 100], ['2025-01-02', 50]], r = I.fundLine(p, 1000, [{ date: '2025-01-02', amount: -100 }], p.map((x) => x[0]), { taxRate: 0.25 }); return all(near(last(r), 400), near(r.tax, 0)); });

  /* a fair comparison */
  ok('compare: a portfolio that is the fund shows no difference', () => { const c = I.compare(W({ end: last(I.fundLine(px, 10000, fl, days, { taxRate: 0.25 })) }), px); return all(near(c.diff, 0), near(c.mine.period, c.fund.period, 1e-9)); });
  ok('compare: tax the portfolio paid is never taken from the fund', () => { const a = I.compare(W(), px, { taxRate: 0 }), b = I.compare(W({ taxes: [F(150, -600)] }), px, { taxRate: 0 }); return all(near(a.end, b.end), near(b.end, last(I.fundLine(px, 10000, fl, days)))); });
  ok('compare: the fund pays tax only on the profit part of what is withdrawn', () => { const c = I.compare(W({ taxes: [F(150, -600)] }), px), plain = last(I.fundLine(px, 10000, fl, days, { taxRate: 0.25 })); return all(near(c.end, plain), near(c.diff, 14000 - plain), c.fundTax > 0 || c.fundTax, near(c.mine.period, I.xirr(10000, 14000, fl, D(0), D(399)).period, 1e-9)); });
  ok('compare: shekels and percent always point the same way', () => { for (const k of [0.7, 0.97, 1.03, 1.3]) { const w = W({ taxes: [F(150, -600)] }), end = I.compare(w, px).end * k, c = I.compare({ ...w, end }, px); if (Math.sign(c.diff) !== Math.sign(c.mine.period - c.fund.period)) return k; } return true; });
  ok('compare: tax if the fund were sold, by the cost the money had at the start', () => { const p = [['2025-01-01', 100], ['2025-01-02', 150]], w = { from: '2025-01-01', to: '2025-01-02', start: 1000, end: 1400, flows: [], taxes: [], dates: ['2025-01-01', '2025-01-02'] }; return all(near(I.compare(w, p).openTax, 125), near(I.compare(w, p, { basis: 800 }).openTax, 175), near(I.compare(w, p, { basis: 1600 }).openTax, 0)); });
  ok('compare: costs lower the fund, never the portfolio', () => { const a = I.compare(W(), px), b = I.compare(W(), px, { cost: (x) => Math.abs(x) * 0.006 }); return all(b.end < a.end, near(a.mine.period, b.mine.period, 1e-12)); });
  ok('compare: no prices → nothing', () => I.compare(W(), null) === null);
  ok('per year is not the cumulative figure, and is absent below a year', () => all(near(I.annual(0.21, '2024-01-01', '2026-01-01'), 0.1, 0.001), I.annual(0.1, D(0), D(200)) === null));
  ok('a hypothetical amount is rounded to what it can support, zero stays zero', () => JSON.stringify([123456, 1234, 987, -44, -1250.4, 3, 0].map(I.tidy)) === JSON.stringify([123500, 1200, 990, -40, -1300, 0, 0]) || [123456, 1234, 987, -44, -1250.4, 3, 0].map(I.tidy));

  /* what the account really pays */
  const E = (date, kind, o) => ({ date, kind, symbol: '', units: 0, price: 0, currency: 'USD', ils: 0, usd: 0, fee: 0, status: 'verified', code: o && o.symbol ? o.symbol + '1' : '', ...o });
  const fx = [['2025-01-01', 4], ['2025-03-01', 4]].concat([['2025-02-01', 4]]).sort();
  const paid = [E('2025-01-02', 'fx', { ils: -4020, usd: 1000 }), E('2025-01-03', 'fx', { ils: -4040, usd: 1000 }), E('2025-02-02', 'fx', { ils: 3960, usd: -1000 }), E('2025-02-03', 'fx', { ils: -9000, usd: 1000, status: 'superseded' }),
    ...['2025-01-02', '2025-01-03', '2025-01-04'].flatMap((d) => [E(d, 'buy', { symbol: 'A', units: 1, price: 50, usd: -50 }), E(d, 'fee', { symbol: 'A', usd: -6 }), E(d, 'fee', { symbol: 'A', usd: -0.02 })]),
    E('2025-01-05', 'buy', { symbol: 'IL', units: 10, price: 100, currency: 'ILS', ils: -1000 }), E('2025-01-06', 'sell', { symbol: 'IL', units: -10, price: 100, currency: 'ILS', ils: 999.3, fee: 0.7 })];
  ok('costs: conversion margin against the official rate, commission per trade, and fund sale fee come from the ledger', () => { const c = I.costs(paid, fx); return all(near(c.fx, 0.01, 1e-9), near(c.trade, 6.02), near(c.buy, 0), near(c.sell, 0.0007, 1e-5)); });
  ok('costs: with too few examples the figure is unknown, not zero', () => { const c = I.costs(paid.slice(0, 2), fx); return c.fx === null && c.trade === null && c.sell === null || c; });

  /* where the profit came from */
  const L = [E('2025-01-01', 'deposit', { ils: 10000 }), E('2025-01-02', 'fx', { ils: -8000, usd: 2000 }), E('2025-01-02', 'buy', { symbol: 'A', units: 10, price: 100, usd: -1000 }), E('2025-01-02', 'fee', { symbol: 'A', usd: -6 }), E('2025-01-03', 'buy', { symbol: 'B', units: 10, price: 50, usd: -500 }),
    E('2025-01-20', 'sell', { symbol: 'B', units: -10, price: 40, usd: 400 }), E('2025-01-22', 'dividend', { symbol: 'A', usd: 20 }), E('2025-01-22', 'dividend_tax', { symbol: 'A', usd: -5 }), E('2025-01-25', 'tax', { currency: 'ILS', ils: -100 })];
  const O = { priceAt: (c, s, d) => ({ A1: 120, B1: 40 }[c]), rateAt: () => 4, ends: {} }, C = (l, from, to, gain, o) => I.contribution(l, from, to, gain, { ...O, ...o });
  ok('contribution: price change, sale, dividend after its tax; capital gains tax and commissions apart', () => { const c = C(L, '2025-01-01', '2025-01-31', 336), g = Object.fromEntries(c.parts.map((p) => [p.symbol, p])); return all(near(g.A.gain, 800 + 60), near(g.A.dividends, 60), near(g.B.gain, -400), g.B.closed === true, near(c.tax, -100), near(c.fees, -24), near(c.rest, 0)); });
  ok('contribution: the parts always add up to the total', () => { const c = C(L, '2025-01-01', '2025-01-31', 777); return near(c.parts.reduce((s, p) => s + p.gain, 0) + c.tax + c.fees + c.rest, 777); });
  ok('contribution: only what happened inside the range counts', () => { const c = C(L, '2025-01-10', '2025-01-15', 0); return all(c.parts.length === 0, near(c.tax, 0), near(c.fees, 0)); });
  ok('contribution: the value on screen is used for the last day', () => near(C(L, '2025-01-01', '2025-01-31', 0, { ends: { A1: 5000 } }).parts.find((p) => p.symbol === 'A').gain, 1060));
  ok('contribution: a holding without a price is listed as missing and never guessed or counted as 0', () => { const c = C(L, '2025-01-10', '2025-01-31', 0, { priceAt: (k) => (k === 'B1' ? null : 120) }), b = c.parts.find((p) => p.symbol === 'B'); return (b && b.gain === null && c.partial === true) || c; });
  ok('contribution: two securities with one ticker stay apart', () => { const two = [E('2025-01-02', 'buy', { symbol: 'X', code: '1', units: 1, price: 10, usd: -10 }), E('2025-01-02', 'buy', { symbol: 'X', code: '2', units: 1, price: 10, usd: -10 })]; return C(two, '2025-01-01', '2025-01-31', 0, { priceAt: (c) => (c === '1' ? 20 : 5) }).parts.map((p) => p.gain).join() === '40,-20'; });
  ok('contribution: shares moved in from another account count from the day they arrived', () => near(C([E('2025-01-05', 'transfer_in', { symbol: 'M', units: 10, price: 100, currency: 'ILS' })], '2025-01-01', '2025-01-31', 0, { priceAt: () => 110, rateAt: (c) => (c === 'ILS' ? 1 : 4) }).parts[0].gain, 100));
  ok('price book: daily close first, then statement, then the last trade; nothing older than its limit', () => {
    const at = I.priceBook([E('2025-01-02', 'buy', { symbol: 'S', units: 1, price: 7 }), E('2025-01-02', 'buy', { symbol: 'A', units: 1, price: 9 })], [{ date: '2025-01-10', A: 11 }], [{ date: '2025-01-31', code: 'S1', symbol: 'S', units: 1, price: 8 }]);
    return at('A1', 'A', '2025-01-12') === 11 && at('S1', 'S', '2025-01-20') === 7 && at('S1', 'S', '2025-02-05') === 8 && at('S1', 'S', '2025-06-01') === null && at('Z1', 'Z', '2025-01-12') === null; });

  /* the model by itself: three files in an empty engine, with no page, no storage and no Claude */
  const box = { console }; vm.createContext(box); for (const f of ['invest.js', 'holdings.js', 'perf-model.js']) vm.runInContext(fs.readFileSync(path.join(APP, 'core', f), 'utf8'), box);
  const PM = box.ArnakPerfModel, day = (k) => new Date(Date.UTC(2025, 0, 1) + k * 864e5).toISOString().slice(0, 10), mk = Array.from({ length: 101 }, (x, k) => ({ date: day(k), USDILS: 4, CSPX: 100 + k, A: 50 + k / 2 }));
  const Lm = [E(day(0), 'deposit', { ils: 40000 }), E(day(0), 'fx', { ils: -40000, usd: 10000 }), E(day(0), 'buy', { symbol: 'A', code: '7', currency: 'USD', units: 200, price: 50, usd: -10000 }), E(day(50), 'deposit', { ils: 8000 }), E(day(60), 'tax', { currency: 'ILS', ils: -500 })];
  const data = { ledger: Lm, market: mk, statements: [{ date: day(0), code: '7', symbol: 'A', units: 200, price: 50, cost: 40000, currency: 'USD' }], portfolio: { open: [{ open: true, code: '7', symbol: 'A', name: 'A', value: 80000, cost: 40000, pl: 40000 }], closed: [] }, today: day(100) };
  const line = Array.from({ length: 101 }, (x, k) => ({ date: day(k), value: 200 * (50 + k / 2) * 4 + (k >= 50 ? 8000 : 0) - (k >= 60 ? 500 : 0) })), win = { from: day(0), to: day(100), start: 40000, end: 87500, gain: 39500, pct: 0.9, flows: [{ date: day(50), amount: 8000 }], vals: [], line }, run = (settings) => PM.range(PM.prepare({ ...data, settings }), win);
  ok('model: works with no page, storage or Claude around it', () => { const w = run(); return all(w.end === 87500, w.funds.CSPX.end > 0, w.parts.parts.length === 1); });
  ok('model: none of the calculation files mentions the page, storage, the network or Claude', () => { for (const f of ['invest.js', 'holdings.js', 'perf-model.js']) { const m = /\b(document|localStorage|sessionStorage|fetch|XMLHttpRequest|claude|dash|navigator|ARNAK_ME)\b/.exec(fs.readFileSync(path.join(APP, 'core', f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')); if (m) return [f, m[0]]; } return true; });
  ok('model: the fund is never charged the tax the portfolio paid', () => { const w = run({ costs: { fx: 0, trade: 0 } }); return near(w.funds.CSPX.end, 40000 * 2 + 8000 / 150 * 200) || w.funds.CSPX.end; });
  ok('settings: costs and tax rate set by hand win over the usual ones, for all funds or for one', () => { const a = run({ costs: { fx: 0.01, trade: 5 } }).funds.CSPX, b = run({ costs: { fx: 0.01, trade: 5, CSPX: { fx: 0, trade: 1 } } }).funds.CSPX, c = run({ taxRate: 0.3 }).funds.CSPX, d = run({ taxRate: 0.25 }).funds.CSPX; return all(near(a.cost, 80 + 20), near(b.cost, 4), a.costs.from === 'settings', near(c.openTax / d.openTax, 1.2)); });
  ok('settings: nonsense values are ignored; with nothing known the cost is unknown, not zero', () => { const w = run({ taxRate: 7, costs: { fx: -1, trade: 'x' } }).funds.CSPX, d = run().funds.CSPX; return all(w.costs.fx === null, w.costs.trade === null, w.costs.from === null, near(w.openTax, d.openTax)); });
  const agr = mk.map((r, k) => ({ date: r.date, symbol: 'TA125', price: 200 + 4 * k })), ta = (o, s) => PM.range(PM.prepare({ ...data, funds: agr, settings: s, ...o }), win).funds.TA125;
  ok('Tel Aviv fund: priced in shekels, the dollar rate changes nothing', () => { const a = ta(), c = ta({ market: mk.map((r, k) => ({ ...r, USDILS: 4 + k / 50 })) }); return all(near(a.end, 40000 * 3 + 8000 / 400 * 600), near(c.end, a.end), near(a.perf, 2)); });
  ok('Tel Aviv fund: pays the costs of an Israeli fund, never conversion or a dollar commission', () => { const a = ta({}, { costs: { fx: 0.05, trade: 50 } }), c = ta({}, { costs: { buy: 0.01 } }); return all(near(a.end, 132000), near(c.end, 40000 * 3 + 8000 * 0.99 / 400 * 600)); });
  ok('Tel Aviv fund: a missing day uses the last good price; without prices there is no figure, and the others are not affected', () => { const a = ta({ funds: agr.filter((r) => r.date !== day(100)) }), w = PM.range(PM.prepare(data), win); return all(near(a.perf, 1.98), w.funds.TA125 === null || w.funds.TA125 === undefined, near(w.funds.CSPX.end, PM.range(PM.prepare({ ...data, funds: agr }), win).funds.CSPX.end)); });
  ok('sold today: both sides pay the same rate on their own profit; the money paid in before keeps its cost', () => { const w = run({ costs: { fx: 0, trade: 0 } }), c = w.funds.CSPX; return all(near(w.sold.tax, 10000), near(c.sold.mine, 77500), near(c.sold.fund, c.end - 0.25 * (c.end - 48000)), near(c.sold.diff, c.sold.mine - c.sold.fund)); });
  ok('sold today: unknown cost of a holding gives no figure', () => { const w = PM.range(PM.prepare({ ...data, portfolio: { open: [{ ...data.portfolio.open[0], cost: null, pl: null }], closed: [] } }), win); return w.sold === null && w.funds.CSPX.sold === null; });
  ok('performance before tax: the fund side is the change of its price alone', () => near(run().funds.CSPX.perf, 1));

  /* returns by hand */
  ok('money-weighted and time-weighted differ when a big deposit comes before a fall', () => { const v = [['2025-01-01', 1000], ['2025-07-01', 12000], ['2026-01-01', 10800]].map(([date, value]) => ({ date, value, status: 'verified' })), f = [{ date: '2025-07-01', amount: 10000, status: 'verified' }], t = I.twr(v, f, '2025-01-01', '2026-01-01'), x = I.xirr(1000, 10800, f, '2025-01-01', '2026-01-01'); return all(near(t.total, 2 * 0.9 - 1, 1e-9), x.period < 0 || x); });
}

const what = process.argv[2] || 'all';
if (what !== 'screens') logic();
if (what !== 'logic') { const s = await import('./lib/perfscreens.mjs').catch((e) => { if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e; return null; }); if (s) await s.run(ok, process.argv[3]); else ok('screens: test file present', false); }
console.log('\n' + (bad ? bad + ' PERFORMANCE TESTS FAILED' : 'PERFORMANCE TESTS PASSED (' + n + ')')); if (bad) process.exitCode = 1;
