/* ---------- a look around with an invented household ----------
   Takes the place of the Sheet until the owner begins with their own: rows made here, up to today, in the owner's language and currency. Nothing is written anywhere, and what is hidden or read meanwhile isn't kept.
   On when the setup ended with "sample data" (the choice setup.start), or before any answer (window.__TOUR, apps-script/app/loader.js). */
(function () {
  'use strict';
  const ST = window.ArnakState, P = window.ArnakPlatform, real = P.sheets, from = P.from; let on = !!window.__TOUR || (ST.get('setup') || {}).start === 'demo'; const heard = [];
  /* what is only true of the sample stays out of the saved choices */
  const HOLD = ['dismissed', 'greetSeen', 'greetLast'], mine = {}, get = ST.get, set = ST.set; ST.get = (k, d) => (on && HOLD.includes(k) ? mine[k] ?? d : get(k, d)); ST.set = (k, v) => { if (on && HOLD.includes(k)) mine[k] = v; else set(k, v); };

  /* invented amounts are written in dollars; about how much more of the owner's currency makes them look natural */
  const rate = (cur) => ({ USD: 1, ILS: 3.6, GBP: 0.8, EUR: 0.9, JPY: 150, INR: 85, SEK: 10, NOK: 10, DKK: 7, PLN: 4, CZK: 23, HUF: 360, KRW: 1350, TWD: 32, THB: 34, TRY: 35, UAH: 41, RUB: 90, PHP: 57, VND: 25000, IDR: 16000, MXN: 18, ZAR: 18, BRL: 5, ARS: 1000, CLP: 950, COP: 4200, EGP: 49, KES: 129, NGN: 1550 }[cur] || 1);
  function make() {
    const T = window.ArnakText, S = window.ARNAK_SETUP_TEXT[T.lang].sample, cur = T.currency, FX = rate(cur);
    const a = (v) => (v * FX).toFixed(2).replace('.', T.read.decimal === ',' ? ',' : '.'), today = window.$today(), base = Date.parse(today + 'T00:00:00Z'), day = (back) => new Date(base - back * 864e5).toISOString().slice(0, 10), Y = +today.slice(0, 4), M = +today.slice(5, 7), D = +today.slice(8);
    const at = (ago, d) => { const x = new Date(Date.UTC(Y, M - 1 - ago, d)).toISOString().slice(0, 10); return x <= today ? x : ''; }, w = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };          // w: always the same "chance"
    const SHOPS = [[S[0], 'Food & Drinks', 62, 4], [S[1], 'Food & Drinks', 6, 5], [S[2], 'Transport', 41, 2], [S[3], 'Shopping', 24, 1], [S[4], 'Going out', 48, 2], [S[5], 'Health', 19, 1], [S[6], 'Hobbies', 57, 1], [S[7], 'Bills', 94, 1]], SUBS = [[S[8], 8, 6], [S[9], 11, 12], [S[10], 3, 18]];
    const tx = [], inc = [], bank = []; for (let m = 11; m >= 0; m--) {
      let n = m * 40; for (const [who, cat, v, times] of SHOPS) for (let i = 0; i < times; i++) { n++; const d = at(m, 1 + Math.floor((i + w(n) * 0.9) * 28 / times)); if (d) tx.push([d, who, '', a(v * (0.75 + w(n + 0.5) * 0.6)), cat, 'Card', '4021', '']); }
      for (const [who, v, d] of SUBS) if (at(m, d)) tx.push([at(m, d), who, '', a(v), 'Subscriptions', 'Card', '4021', '']); if (at(m, 1)) { inc.push([at(m, 1), S[11], a(4850 + (m < 5 ? 250 : 0)), 'Salary', '']); if (m % 3 === 0) inc.push([at(m, 1), S[12], a(420), 'Other', '']); bank.push([at(m, 1), '08:30', S[13], a(1450), 'Out', '', 'Bank', '']); }
    }
    tx.sort((x, y) => (x[0] < y[0] ? -1 : 1)); bank.push([today, '07:00', S[14], '', '', a(11218), 'Bank', '']);
    const SEC = [['NWIX', S[15], 'ETF', 118], ['GLFD', S[16], 'Stock', 64], ['HBRL', S[17], 'Stock', 37]], price = (i, back) => SEC[i][3] * (1 - back / 366 * [0.14, 0.21, -0.04][i]) * (1 + (w(Math.round(back / 7) + i * 31) - 0.5) * 0.035), px = [['Date', ...SEC.map((q) => q[0])]]; for (let b = 371; b >= 0; b -= 7) px.push([day(b), ...SEC.map((s, i) => a(price(i, b)))]);
    const act = []; for (let m = 11; m >= 0; m--) { const back = 14 + m * 30, i = m % 3, q = [28, 30, 40][i], cost = +(q * price(i, back)).toFixed(2); act.push([day(back + 1), 'demo-broker', 'deposit', '', '', '', a(cost + 12), cur, '', ''], [day(back), 'demo-broker', 'buy', SEC[i][0], String(q), a(price(i, back)), a(-cost), cur, '', '']); }
    const name = window.ARNAK_ME.bankName || S[18], soon = (d) => { const x = new Date(Date.UTC(Y, M - 1 + (d < D ? 1 : 0), d)).toISOString().slice(0, 10); return x; };
    return {
      Transactions: [['Date', 'Merchant', 'What', 'Amount', 'Category', 'Source', 'Card', 'Flag'], ...tx], Income: [['Date', 'From', 'Amount', 'Type', 'Note'], ...inc], Bank: [['Date', 'Time', 'What', 'Amount', 'In/Out', 'Balance after', 'Source', 'Note'], ...bank],
      Subscriptions: [['Service', 'Price', 'Billing', 'Next renewal', 'Per month', 'Status', 'Note'], ...SUBS.map(([n, v, d]) => [n, a(v), 'Monthly', soon(d), a(v), 'Active', ''])], Insurance: [['Policy', 'Per month', 'Source', 'Updated', 'Note'], [S[19], a(31), '', day(20), ''], [S[20], a(78), '', day(20), '']],
      Accounts: [['Account ID', 'Name', 'Institution', 'Type', 'Group', 'Currency', 'Tax', 'Detail', 'Status', 'Cost method', 'Value', 'As of', 'Note'], ['demo-bank', name, '', 'Checking', 'bank', cur, '', 'bank', 'Open', '', '', '', ''], ['demo-save', S[21], '', 'Savings', 'bank', cur, '', 'value', 'Open', '', a(24137), today, ''], ['demo-broker', S[22], 'Northway', 'Brokerage', 'investments', cur, '', 'movements', 'Open', 'average', '', '', ''], ['demo-pension', S[23], '', 'Pension', 'retirement', cur, '', 'value', 'Open', '', a(86731), today, '']],
      Activity: [['Date', 'Account', 'Type', 'Symbol', 'Quantity', 'Price', 'Amount', 'Currency', 'Fee', 'Tax'], ...act], Securities: [['Symbol', 'Name', 'Type', 'Currency'], ...SEC.map((q) => [q[0], q[1], q[2], cur])], Prices: px, Debts: [['ID', 'Name', 'Type', 'Currency', 'Balance', 'As of', 'Cards', 'Payment words', 'Status', 'Note'], ['demo-loan', S[24], 'loan', cur, a(8400), today, '', '', 'Open', '']],
    };
  }
  let tabs = null; const rows = (range) => { tabs = tabs || make(); const m = /^'?([^'!]+)'?!([A-Z]+)/.exec(range); return JSON.parse(JSON.stringify((m && m[2] === 'A' && tabs[m[1]]) || [])); }, no = async () => { throw Object.assign(new Error('sample'), { code: 'sample' }); };
  const sample = { watch(range, w) { let go = true; Promise.resolve().then(() => { if (go && on) w.data(rows(range), Date.now()); }); return () => { go = false; }; }, read: async (range) => ({ rows: rows(range), at: Date.now() }), refresh() {}, write: no, append: no };
  if (on) { P.sheets = async (...x) => (on ? sample : real.apply(P, x)); if (from) P.from = () => (on ? 0 : from()); }
  window.ArnakSample = { on: () => on, rate, rows, onStop: (f) => heard.push(f),
    /* back to the owner's own Sheet, in place: every tab is read again */
    stop() { if (!on) return; on = false; const A = window.ArnakData; for (const id in A.answers) delete A.answers[id]; try { localStorage.removeItem('arnak.tabs'); } catch (e) { /* nothing kept */ } if (!window.__TOUR) window.ArnakFirst.set({ start: null }); window.dash.setParams({}); A.start(); heard.forEach((f) => f()); } };
})();
