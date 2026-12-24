// Synthetic investments for the performance tests: make(appDir, 'ahead' | 'behind' | 'loss'). Every price, unit, date and amount here is invented by a seeded random generator.
import fs from 'node:fs'; import vm from 'node:vm';
export function loadInvest(app) { const g = { console, Date, Math }; g.window = g; g.globalThis = g; vm.createContext(g); vm.runInContext(fs.readFileSync(app + '/core/invest.js', 'utf8'), g); return g; }
const rng = (s) => () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const iso = (t) => new Date(t).toISOString().slice(0, 10);
export function make(app, kind) {
  const g = loadInvest(app), IV = g.ArnakInvest || g.window.ArnakInvest, r = rng(41), n = () => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(2 * Math.PI * r());
  const D = []; for (let t = Date.UTC(2024, 5, 28); t <= Date.UTC(2026, 11, 18); t += 864e5) { const w = new Date(t).getUTCDay(); if (w && w < 6) D.push(iso(t)); }
  const N = D.length, bridge = (vol, end) => { const z = [0]; for (let i = 1; i < N; i++) z.push(z[i - 1] + n() * vol); return z.map((x, i) => x - (z[N - 1] * i) / (N - 1) + (Math.log(end) * i) / (N - 1)); };
  const base = JSON.parse(fs.readFileSync(app + '/../tests/fixtures/wide.json', 'utf8'));
  const mk = bridge(0.0085, kind === 'loss' ? 0.93 : 1.31), nq = bridge(0.005, 1.07), wd = bridge(0.003, 0.97), fxz = bridge(0.004, 0.90);
  const own = { ahead: [4.6, 1.42, 1.5], behind: [1.12, 0.98, 1.04], loss: [0.58, 0.86, 0.97] }[kind], nv = bridge(0.022, own[0] / 1.2), qb = bridge(0.024, own[1]), dv = bridge(0.007, own[2] / 1.1);
  const px = D.map((d, i) => { const y = i / 252, m = Math.exp(mk[i]); return { d, fx: 3.7 * Math.exp(fxz[i]), SPY: 500 * m, CSPX: 540 * m * Math.exp(0.0105 * y), CNDX: 1050 * Math.exp(1.15 * mk[i] + nq[i]), IWDA: 100 * Math.exp(0.85 * mk[i] + wd[i]) * Math.exp(0.012 * y), HF: 280 * m * Math.exp(0.002 * y), NOVA: 60 * Math.exp(0.6 * mk[i] + nv[i]), QBIT: 24 * Math.exp(qb[i]), DIVX: 90 * Math.exp(0.4 * mk[i] + dv[i]) }; });
  const by = new Map(px.map((x) => [x.d, x])), last = (d) => { let o = null; for (const x of px) { if (x.d <= d) o = x; else break; } return o; }, nxt = (d) => px.find((x) => x.d >= d);
  const fund = (d) => +(last(IV.fundDay(d)).HF / 100).toFixed(4);
  const L = [], CODE = { IDXH: '8100001', NOVA: '8100002', QBIT: '8100003', DIVX: '8100004' }, c2 = (x) => Math.round(x * 100) / 100;
  const add = (date, kind2, sym, units, price, cur, ils, usd, note) => L.push([date, '', kind2, sym, sym, units || '', price || '', cur, ils ? c2(ils) : '', usd ? c2(usd) : '', '', '', 'verified', 'demo', note || '', sym ? CODE[sym] : '', 'demo' + L.length]);
  const dep = (d, a) => add(d, a > 0 ? 'deposit' : 'withdrawal', '', '', '', 'ILS', a), fx = (d, a) => add(d, 'fx', '', '', '', 'USD', -a, a / (nxt(d).fx * 1.006));
  const buy = (d, s, units) => { const x = nxt(d); if (s === 'IDXH') { const p = fund(x.d); add(x.d, 'buy', s, units, p, 'ILS', -units * p); } else { const p = c2(x[s]); add(x.d, 'buy', s, units, p, 'USD', 0, -units * p); add(x.d, 'fee', s, '', '', 'USD', 0, -6); } };
  const sell = (d, s, units) => { const x = nxt(d); if (s === 'IDXH') { const p = fund(x.d); add(x.d, 'sell', s, -units, p, 'ILS', units * p); } else { const p = c2(x[s]); add(x.d, 'sell', s, -units, p, 'USD', 0, units * p); add(x.d, 'fee', s, '', '', 'USD', 0, -6); } };
  dep('2024-07-08', 120000); buy('2024-07-09', 'IDXH', 21000); fx('2024-07-09', 55000); buy('2024-07-10', 'NOVA', 130); buy('2024-07-11', 'QBIT', 260);
  dep('2025-01-14', 40000); buy('2025-01-15', 'IDXH', 9000); fx('2025-01-15', 13000); buy('2025-01-16', 'DIVX', 30);
  dep('2025-06-10', 30000); buy('2025-06-11', 'IDXH', 7500); buy('2025-06-11', 'NOVA', 8);
  sell('2025-09-17', 'QBIT', 260); add('2025-09-18', 'tax', '', '', '', 'ILS', kind === 'ahead' ? -2180 : -320);
  sell('2025-11-10', 'IDXH', 7400); dep('2025-11-12', -25000);
  dep('2026-03-05', 45000); buy('2026-03-06', 'IDXH', 9500); fx('2026-03-06', 14000); buy('2026-03-09', 'DIVX', 38);
  dep('2026-09-10', 35000); buy('2026-09-11', 'IDXH', 9200);
  for (const d of ['2025-03-20', '2025-06-20', '2025-09-19', '2025-12-19', '2026-03-20', '2026-06-19', '2026-09-18', '2026-12-17']) { const u = L.filter((e) => e[3] === 'DIVX' && e[5] && e[0] < d).reduce((s, e) => s + e[5], 0); add(d, 'dividend', 'DIVX', '', '', 'USD', 0, u * 0.62); }
  L.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const held = (s, d) => L.filter((e) => e[3] === s && e[5] && e[0] <= d).reduce((t, e) => t + e[5], 0), cash = (d) => L.filter((e) => e[0] <= d).reduce((t, e) => t + (e[8] || 0) + (e[9] || 0) * last(d).fx, 0);
  const ends = []; for (let y = 2024, m = 7; y * 12 + m <= 2026 * 12 + 11; m++) { if (m > 12) { m = 1; y++; } ends.push(iso(Date.UTC(y, m, 0))); }
  const st = [], hist = [];
  for (const d of ends) { let tot = cash(d); for (const s of Object.keys(CODE)) { const u = held(s, d); if (!u) continue; const p = s === 'IDXH' ? fund(d) : c2(last(d)[s]), v = u * p * (s === 'IDXH' ? 1 : last(d).fx); tot += v; const paid = L.filter((e) => e[3] === s && e[2] === 'buy' && e[0] <= d).reduce((t, e) => [t[0] + e[5], t[1] + e[5] * e[6] * (s === 'IDXH' ? 1 : last(e[0]).fx)], [0, 0]); st.push([d, CODE[s], s, s, u, p, s === 'IDXH' ? 'ILS' : 'USD', c2(v), c2(paid[1] / paid[0] * u), +last(d).fx.toFixed(3), d + CODE[s]]); } hist.push([d, c2(tot)]); }
  const T = base.tabs, q = px[N - 1], cur = c2(cash('2026-12-21'));
  T.Ledger = [T.Ledger[0], ...L]; T['Statement positions'] = [T['Statement positions'][0], ...st]; T['Portfolio history'] = [['Date', 'Value'], ...hist];
  T['Earlier history'] = [['Date', 'Amount ₪', 'Confidence', 'What', 'Source']]; T['Price history'] = T['Price history'].slice(0, 1); T.Lots = T.Lots.slice(0, 1);
  T.Holdings = [T.Holdings[0], ['8100001', 'IDXH', 'קרן S&P 500 מגודרת', 'Israeli fund', 'ILS', 'Statement price + NYSEARCA:SPY between statements'], ['8100002', 'NOVA', 'Nova Systems', 'US stock', 'USD', 'NASDAQ:NOVA'], ['8100003', 'QBIT', 'Qbit Labs', 'US stock', 'USD', ''], ['8100004', 'DIVX', 'Dividend Index ETF', 'US ETF', 'USD', 'NYSE:DIVX']];
  const cols = ['SPY', 'CSPX', 'CNDX', 'IWDA', 'NOVA', 'QBIT', 'DIVX'], pad = Array(5).fill('');
  T['Market data'] = [['Date', 'USDILS', ...cols, ...pad, '', 'Symbol', 'Google symbol', 'Price now', 'Last trade'], ...px.map((x, i) => [x.d, +x.fx.toFixed(4), ...cols.map((c) => c2(x[c])), ...pad, '', ...(cols[i] && cols[i] !== 'QBIT' ? [cols[i], ({ SPY: 'NYSEARCA:', CSPX: 'LON:', CNDX: 'LON:', IWDA: 'LON:', NOVA: 'NASDAQ:', DIVX: 'NYSE:' }[cols[i]]) + cols[i], c2(q[cols[i]] * 1.004), '2026-12-21 10:00'] : ['', '', '', ''])])];
  const lastSt = '2026-11-30', hu = held('IDXH', '2026-12-21'), hp = +(fund(lastSt) * (c2(q.SPY * 1.004) / c2(last(IV.fundDay(lastSt)).SPY))).toFixed(4);
  T['Live prices'] = [T['Live prices'][0], ['IDXH S&P 500', 'SPY', String(hu), String(fund(lastSt)), String(hp), 'ILS', String(c2(hu * fund(lastSt))), String(c2(hu * hp)), ''], ['Total'], ['Settings'], ['USD/ILS now', String(+q.fx.toFixed(3))], ['Last report date', '2026-11-30'], ['Prices checked', '2026-12-21 09:00']];
  T.Investments = [T.Investments[0], ['Excellence · Cash', 'Cash', 'Statement cash', cur, '2026-12-21', '', cur], ...T.Investments.slice(2)];
  { const ta = bridge(0.0095, 1.62), a = px.map((x, i) => Math.round(2100 * Math.exp(ta[i] + 0.25 * mk[i])) * 10);
    T['Fund prices'] = [['Date', 'Symbol', 'Price (agorot)', 'Index', 'Status', 'Source', 'Note'], ...px.map((x, i) => (i === N - 1 ? [x.d, 'TA125', String(Math.round(a[i] / 100)), String(a[i] / 7), 'rejected', 'demo', 'נמוך ב-99% מהמדד'] : [x.d, 'TA125', String(a[i]), String(a[i] / 7), 'ok', 'demo', '']))]; }
  T.Health.push(['fund_prices', 'Fund prices', '2026-12-20 23:10', '2026-12-20 23:11', '2026-12-17 23:11', 'partial', 'המחיר של 18.12 נדחה: נמוך ב-99% מהמדד. בשימוש: 17.12', '26', ''], ['backup', 'Daily backup', '2026-12-21 02:30', '2026-12-21 02:31', '2026-12-21 02:31', 'ok', '', '26', '']);
  T.Statements = [['Period end', 'Status', 'Reason', 'Action'], ['2026-10-31', 'imported', '', ''], ['2026-11-30', 'ready for approval', '', '']];
  base.deposits = []; return base;
}
