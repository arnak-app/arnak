/* ---------- loaders: Google Sheets ranges into rows ---------- */
function mnValues(answer) {
  let a = typeof answer === 'string' ? JSON.parse(answer) : answer;
  if (Array.isArray(a) && a[0] && a[0].text) a = JSON.parse(a[0].text);
  if (a && a.error) throw new Error(a.error.message || String(a.error));
  return (a && a.values) || [];
}
window.mnValues = mnValues;
/* settings an installation may leave out */
window.ARNAK_ME = Object.assign({ passThrough: /(?!)/, cards: {}, places: { P: {}, KW: [], ONLINE: [] }, placeDefaults: {} }, window.ARNAK_ME);
window.mnNum = (s) => window.ArnakRead.number(s, window.ArnakText.read);
/* an amount of money in the currency of the Sheet. '€50' in a dollar Sheet is not 50 dollars: it is left out and said so. Checked only when the owner set a region */
window.mnMoney = (s) => (window.ArnakText.read.dates && window.ArnakMoney.contradicts(s, window.ArnakText.currency) ? null : window.mnNum(s));
/* a date of the Sheet as 2026-12-31. A time after it stays. Another way of writing is read only when the owner set a region */
window.mnDay = (s) => { const v = String(s == null ? '' : s); return /^\d{4}-\d{2}-\d{2}/.test(v) ? v : window.ArnakText.read.dates ? window.ArnakRead.date(v, window.ArnakText.read.order) : ''; };
/* rows with something written that can't be read: they are left out, and said so (mnUnread) */
window.mnUnread = {};
/* a cell with something written in it that isn't a number. A dash, and what a formula leaves when it has no answer, are empty */
function mnBroken(r, cols) { return cols.some((c) => { const s = String(r[c] == null ? '' : r[c]).trim(); return s && !/^[-\u2212\u2013\u2014]+$/.test(s) && !/^#/.test(s) && window.mnNum(s) == null; }); }
function mnRows(tab, all, good) { const kept = [], lost = []; for (const r of all) if (good(r)) kept.push(r); else if (!r.other) lost.push(r.row); window.mnUnread[tab] = lost; return kept; }

dash.loader('transactions', {
  description: 'The Transactions tab as rows: header skipped, each row numbered by its sheet row, ₪ text made numbers. Rows whose Card says "Not mine" are left out.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = window.mnMoney;
    const rows = v.slice(1).map((r, i) => ({ row: i + 2, date: window.mnDay(r[0]), other: !String(r[0] || '').trim() || String(r[6] == null ? '' : r[6]).trim().toLowerCase() === 'not mine', merchant: r[1] || '', what: r[2] || '', amount: num(r[3]), category: r[4] || '', card: String(r[6] == null ? '' : r[6]), flag: r[7] || '' }));
    const kept = mnRows('Transactions', rows, (r) => r.card.trim().toLowerCase() !== 'not mine' && /^\d{4}-\d{2}-\d{2}/.test(r.date) && r.amount != null).map(({ other, ...r }) => r);
    return { columns: ['row', 'date', 'merchant', 'what', 'amount', 'category', 'card', 'flag'], rows: kept };
  },
});
dash.loader('income', {
  description: 'The Income tab as rows: header skipped, ₪ text made numbers. Money that only passes through (ARNAK_ME.passThrough, e.g. tuition paid on behalf of someone else) is left out.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = window.mnMoney;
    const rows = v.slice(1).map((r, i) => ({ row: i + 2, date: window.mnDay(r[0]), other: !String(r[0] || '').trim(), from: r[1] || '', amount: num(r[2]), type: r[3] || '', note: r[4] || '' })), ok = mnRows('Income', rows, (r) => /^\d{4}-\d{2}-\d{2}/.test(r.date) && r.amount != null).map(({ other, ...r }) => r);
    const kept = ok.filter((r) => !window.ArnakAccounts.passes(r.note + ' ' + r.from, window.ARNAK_ME));
    return { columns: ['row', 'date', 'from', 'amount', 'type', 'note'], rows: kept };
  },
});
dash.loader('subscriptions', {
  description: 'The Subscriptions tab as rows: header skipped, ₪ text made numbers.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = window.mnNum;
    const rows = v.slice(1).filter((r) => r[0]).map((r) => ({ service: r[0], price: num(r[1]), billing: r[2] || '', next_renewal: window.mnDay(r[3]) || r[3] || '', per_month: num(r[4]), status: r[5] || '' }));
    return { columns: ['service', 'price', 'billing', 'next_renewal', 'per_month', 'status'], rows };
  },
});
dash.loader('bank', {
  description: 'The Bank tab as rows: each account movement or balance check with the balance after it.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = window.mnMoney;
    const rows = v.slice(1).map((r, i) => ({ row: i + 2, date: window.mnDay(r[0]) || r[0] || '', time: r[1] || '', what: r[2] || '', amount: num(r[3]), dir: r[4] || '', balance: num(r[5]), source: r[6] || '', note: r[7] || '' })).filter((r) => r.date);
    window.mnUnread.Bank = window.ArnakText.read.dates ? v.slice(1).flatMap((r, i) => ([r[3], r[5]].some((c) => String(c == null ? '' : c).trim() && num(c) == null) ? [i + 2] : [])) : [];
    return { columns: ['row', 'date', 'time', 'what', 'amount', 'dir', 'balance', 'source', 'note'], rows };
  },
});
dash.loader('investments', {
  description: 'The Investments tab as rows: header skipped, ₪ text made numbers, purchase cost from column G.',
  fn: ({ answer }) => ({ columns: ['account', 'type', 'holding', 'value', 'updated', 'note', 'cost'], rows: window.mnInvestments(window.mnValues(answer)) }),
});
window.mnInvestments = (v) => { const num = window.mnMoney; return v.slice(1).filter((r) => r[0]).map((r) => ({ account: r[0], type: r[1] || '', holding: r[2] || '', value: num(r[3]), updated: window.mnDay(r[4]) || r[4] || '', note: r[5] || '', cost: num(r[6]) })); };
dash.loader('live_prices', {
  description: 'The Live prices tab: each holding with units, live price and currency, then the settings rows (dollar rate, change today, 52-week range) as name and value.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = window.mnNum;
    const rows = [];
    for (const r of v.slice(1)) {
      if (!r[0]) continue;
      if (r[5] === 'USD' || r[5] === 'ILS') rows.push({ name: r[0], units: num(r[2]), price: num(r[4]), currency: r[5], value: num(r[7]), source: r[1] || '' });
      else if (r.length >= 2 && r[1] !== '' && r[0] !== 'Total' && r[0] !== 'Cash') rows.push({ name: r[0], units: null, price: null, currency: '', value: num(r[1]), text: String(r[1]) });
    }
    return { columns: ['name', 'units', 'price', 'currency', 'value', 'text'], rows };
  },
});
dash.loader('portfolio_history', {
  description: 'The Portfolio history tab as rows: one month-end snapshot of the Excellence account per row.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = window.mnNum;
    const rows = v.slice(1).filter((r) => r[0] && num(r[1]) != null).map((r) => ({ date: window.mnDay(r[0]) || r[0], value: num(r[1]) }));
    return { columns: ['date', 'value'], rows };
  },
});
dash.loader('pension_history', {
  description: 'The Pension history tab as rows: the pension\'s value and the money deposited so far, from each report.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = window.mnNum;
    const rows = v.slice(1).filter((r) => r[0] && num(r[1]) != null).map((r) => ({ date: (window.mnDay(r[0]) || String(r[0])).slice(0, 10), value: num(r[1]), deposited: num(r[2]), source: r[3] || '' }));
    return { columns: ['date', 'value', 'deposited', 'source'], rows };
  },
});
dash.loader('lots', {
  description: 'The Lots tab as rows: every buy, sell and transfer in the Excellence account.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = window.mnNum;
    const rows = v.slice(1).filter((r) => r[0] && r[1]).map((r, i) => ({ row: i + 2, date: r[0], holding: r[1], action: r[2] || '', units: num(r[3]), price: num(r[4]), currency: r[5] || '', total_ils: num(r[6]), total_usd: num(r[7]) }));
    return { columns: ['row', 'date', 'holding', 'action', 'units', 'price', 'currency', 'total_ils', 'total_usd'], rows };
  },
});

dash.loader('ledger', {
  description: 'The Ledger tab: every movement in the Excellence account (trades, deposits, fees, dividends, tax, conversions) with how sure each one is.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = window.mnNum;
    const all = v.slice(1).map((r, i) => ({ row: i + 2, r, other: !r[0] || !r[2] })), rows = mnRows('Ledger', all, (x) => !x.other && !!window.mnDay(x.r[0]) && !mnBroken(x.r, [5, 6, 8, 9, 10])).map(({ r }) => ({ date: window.mnDay(r[0]), kind: r[2], symbol: r[3] || '', units: num(r[5]) || 0, price: num(r[6]), currency: r[7] || '', ils: num(r[8]) || 0, usd: num(r[9]) || 0, fee: num(r[10]) || 0, status: r[12] || '', code: r[15] || '' }));          // an empty cell is no units and no money; one that can't be read is not 0
    return { columns: ['date', 'kind', 'symbol', 'units', 'price', 'currency', 'ils', 'usd', 'fee', 'status', 'code'], rows };
  },
});
dash.loader('earlier', {
  description: 'The Earlier history tab: money that went into the investments before July 2024, from the old bank account (reconstructed or estimated).',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = window.mnNum;
    const rows = v.slice(1).filter((r) => r[0] && num(r[1]) != null).map((r) => ({ date: String(r[0]).slice(0, 10), amount: num(r[1]), status: r[2] || 'estimated' }));
    return { columns: ['date', 'amount', 'status'], rows };
  },
});
dash.loader('st_positions', {
  description: 'The Statement positions tab: what each month-end statement showed, one row per holding.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = window.mnNum;
    const all = v.slice(1).map((r, i) => ({ row: i + 2, r, other: !/^\d{4}-/.test(r[0] || '') })), rows = mnRows('Statement positions', all, (x) => !x.other && !mnBroken(x.r, [4, 5, 7, 8])).map(({ r }) => ({ date: String(r[0]).slice(0, 10), code: r[1] || '', symbol: r[2] || '', units: num(r[4]) || 0, price: num(r[5]), currency: r[6] || '', value: num(r[7]), cost: num(r[8]) }));
    return { columns: ['date', 'code', 'symbol', 'units', 'price', 'currency', 'value', 'cost'], rows };
  },
});
dash.loader('market', {
  description: 'The Market data tab: one row per day with the dollar rate and closing prices.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = window.mnNum, head = (v[0] || []).map((h) => (/^(Symbol|Google symbol|Price now|Last trade)$/.test(h) ? '' : String(h || '')));      // P:S are live cells, not history
    const rows = v.slice(1).filter((r) => /^\d{4}-/.test(r[0] || '')).map((r) => { const o = { date: String(r[0]).slice(0, 10) }; for (let i = 1; i < head.length; i++) if (head[i]) o[head[i]] = num(r[i]); return o; });
    return { columns: ['date', ...head.slice(1).filter(Boolean)], rows };
  },
});
/* daily prices of Tel Aviv funds, in agorot, one row per trading day (apps-script/fund-prices.gs). Only prices that passed the check are used */
dash.loader('fund_prices', {
  description: 'The Fund prices tab: closing prices of Tel Aviv index funds, in shekels.',
  fn: ({ answer }) => ({ columns: ['date', 'symbol', 'price'], rows: window.mnValues(answer).slice(1).filter((r) => /^\d{4}-/.test(r[0] || '') && r[1] && window.mnNum(r[2]) > 0 && String(r[4]).trim() === 'ok').map((r) => ({ date: String(r[0]).slice(0, 10), symbol: String(r[1]), price: window.mnNum(r[2]) / 100 })) }),
});
dash.loader('quotes', {
  description: 'The live cells beside Market data: each symbol with its price now and the time of its last trade.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = window.mnNum;
    const rows = v.slice(1).filter((r) => r[0]).map((r) => ({ symbol: String(r[0]), google: r[1] || '', price: num(r[2]), at: /^\d{4}-/.test(r[3] || '') ? String(r[3]) : null }));
    return { columns: ['symbol', 'google', 'price', 'at'], rows };
  },
});
dash.loader('registry', {
  description: 'The Holdings tab: every security ever held, with its name, type, currency and where its price comes from.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer);
    const rows = v.slice(1).filter((r) => r[1]).map((r) => ({ code: String(r[0] || ''), symbol: String(r[1]), name: String(r[2] || '').replace(/\s+/g, ' ').trim(), type: r[3] || '', currency: r[4] || '', source: r[5] || '' }));
    return { columns: ['code', 'symbol', 'name', 'type', 'currency', 'source'], rows };
  },
});
/* a price series says whose it is in its heading ('Close MSFT'). Older Sheets have plain headings: the first series is then the first holding in foreign currency, the second the S&P 500 */
dash.loader('price_history', {
  description: 'The Price history tab: daily closes from Google Finance, in pairs of columns (A–B, D–E), as one row per ticker per day.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = window.mnNum, rows = [], head = v[0] || [], name = (i, plain) => (/([A-Z][A-Z0-9.]{0,11})\s*\)?$/.exec(String(head[i] || '')) || [])[1] || plain, A = name(1, ''), B = name(4, 'SPY');
    for (const r of v.slice(1)) for (const [c, ticker] of [[0, A], [3, B]]) { const d = window.mnDay(r[c]); if (d && num(r[c + 1]) != null) rows.push({ ticker, date: d.slice(0, 10), close: num(r[c + 1]) }); }
    return { columns: ['ticker', 'date', 'close'], rows };
  },
});
window.mnTicker = (r, live) => r.ticker || (() => { const h = live.find((x) => x.currency === 'USD'); return h ? window.ArnakHoldings.symbolOf(h.name) : ''; })();

dash.loader('insurance', {
  description: 'The Insurance tab as rows: header and Total row skipped, ₪ text made numbers.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = window.mnNum;
    const rows = v.slice(1).filter((r) => r[0] && r[0] !== 'Total').map((r) => ({ policy: r[0], per_month: num(r[1]), source: r[2] || '', updated: r[3] || '', note: r[4] || '' }));
    return { columns: ['policy', 'per_month', 'source', 'updated', 'note'], rows };
  },
});
dash.loader('upcoming', {
  description: 'The Upcoming tab as rows: expected payments and income, ₪ text made numbers.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = window.mnNum;
    const rows = v.slice(1).filter((r) => r[1]).map((r, i) => ({ row: i + 2, date: window.mnDay(r[0]) || r[0] || '', what: r[1], amount: num(r[2]), dir: r[3] || 'Out', source: r[4] || '', status: r[5] || 'Open', note: r[6] || '' }));
    return { columns: ['row', 'date', 'what', 'amount', 'dir', 'source', 'status', 'note'], rows };
  },
});
