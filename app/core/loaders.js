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
/* the same, without a time after it */
window.mnDate = (s) => window.mnDay(s).replace(/^(\d{4}-\d{2}-\d{2})[T ].*$/, '$1');
/* the time of a day in minutes: 9:05, 14:30, 9:05 PM, or a Sheet's own part of a day. Text would put 9:05 after 14:30. null: no time */
window.mnMinutes = (v) => {
  if (typeof v === 'number') return v >= 0 && v < 1 ? v * 1440 : null; const m = /(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?\s*(am|pm)?/i.exec(String(v == null ? '' : v).replace(/([ap])\.m\./i, '$1m')); if (!m || (/^0?\.\d+$/.test(String(v).trim()))) { const n = Number(v); return v && n >= 0 && n < 1 ? n * 1440 : null; }
  let h = +m[1]; if (m[4]) h = (h % 12) + (/pm/i.test(m[4]) ? 12 : 0); return h < 24 && +m[2] < 60 ? h * 60 + +m[2] + (+m[3] || 0) / 60 : null;
};
/* rows of the Bank tab, the oldest first: by day, then by time. A row without a time belongs beside the one written before it, and many write the newest on top, some with new rows at the bottom: the days above and below in the tab (all) show the way each day runs, else the whole tab does. A date may hold a time of its own */
window.mnInOrder = (rows, all = rows) => {
  const day = (r) => String(r.date).slice(0, 10), time = (r) => window.mnMinutes(r.time) ?? window.mnMinutes(String(r.date).slice(10)), typed = all.filter((r) => !r.book).sort((a, b) => (a.row || 0) - (b.row || 0)), way = new Map(), vote = (d, n) => way.set(d, (way.get(d) || 0) + n);
  let up = 0; for (let i = 1; i < typed.length; i++) { const a = typed[i - 1], b = typed[i], x = time(a), y = time(b), s = day(a) !== day(b) ? (day(a) < day(b) ? 1 : -1) : x != null && y != null ? Math.sign(y - x) : 0; up += s; if (s) { vote(day(a), s); if (day(a) !== day(b)) vote(day(b), s); } }
  const place = (r) => (!r.book && (way.get(day(r)) || up) < 0 ? -1 : 1) * (r.row || 0), at = new Map(), last = new Map(); for (const r of [...rows].sort((a, b) => place(a) - place(b))) { const t = time(r) ?? last.get(day(r)) ?? -1; at.set(r, t); last.set(day(r), t); }
  return [...rows].sort((a, b) => (day(a) < day(b) ? -1 : day(a) > day(b) ? 1 : at.get(a) - at.get(b) || place(a) - place(b)));
};
/* rows with something written that can't be read: they are left out, and said so (mnUnread) */
window.mnUnread = {};
/* the ones of them that belong in a total, by day: that total is partial (mnLost) */
window.mnUnreadIn = {};
/* all: every row of the tab in its order. A row whose own day can't be read leaves the month of the rows around it partial, and any month between them: which one it belongs to isn't known. After the newest row it may be any month since. A sum without a name (Total) is no payment */
function mnGone(tab, rows, kind, all) {
  const day = (r) => (r && /^\d{4}-\d{2}-\d{2}/.test(r.date) ? String(r.date).slice(0, 10) : ''), near = (i, by) => { for (let k = i + by; k >= 0 && k < all.length; k += by) if (day(all[k])) return day(all[k]); return ''; }, today = window.$today(), top = all.map(day).filter((d) => d <= today).sort().pop() || '';
  window.mnUnreadIn[tab] = rows.flatMap((r) => { const own = day(r); if (own) return [[r, own]]; if (r.amount == null || !String(r.merchant || r.from || r.what || r.category || r.type || '').trim()) return []; const i = all.indexOf(r), l = [near(i, -1), near(i, 1)].filter(Boolean).map((d) => (d > today ? today : d)).sort(), now = today.slice(0, 7), z = l.length === 1 && l[0] >= top ? now : l.length ? l[l.length - 1].slice(0, 7) : now, a = l.length ? l[0].slice(0, 7) : now, m = [a]; while (m[m.length - 1] < z && m.length < 60) m.push(window.MNH.shift(m[m.length - 1], 1)); return m.map((d) => [r, d + '-01', true]); })
    .map(([r, date, about]) => ({ kind, tab, id: tab + r.row, why: 'unread', ...(about ? { about } : {}), date, amount: 1, category: r.category || '', card: r.card || '', was: '', currency: '', what: r.merchant || r.from || r.what || '', note: r.note || '' }));
}
/* a cell with something written in it that isn't a number. A dash, and what a formula leaves when it has no answer, are empty */
function mnBroken(r, cols) { return cols.some((c) => { const s = String(r[c] == null ? '' : r[c]).trim(); return s && !/^[-\u2212\u2013\u2014]+$/.test(s) && !/^#/.test(s) && window.mnNum(s) == null; }); }
function mnRows(tab, all, good) { const kept = [], lost = []; for (const r of all) if (good(r)) kept.push(r); else if (!r.other) lost.push(r.row); window.mnUnread[tab] = lost; return kept; }

dash.loader('transactions', {
  description: 'The Transactions tab as rows: header skipped, each row numbered by its sheet row, ₪ text made numbers. Rows whose Card says "Not mine" are left out.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = window.mnMoney;
    const rows = v.slice(1).map((r, i) => ({ row: i + 2, date: window.mnDay(r[0]), other: !String(r[0] || '').trim() || String(r[6] == null ? '' : r[6]).trim().toLowerCase() === 'not mine', merchant: r[1] || '', what: r[2] || '', amount: num(r[3]), category: r[4] || '', card: String(r[6] == null ? '' : r[6]), flag: r[7] || '' }));
    window.mnNotMine = rows.filter((r) => r.card.trim().toLowerCase() === 'not mine' && r.amount != null).map((r) => ({ date: r.date, amount: r.amount, category: r.category, card: '' }));          // on the bill of the card, core/bills.js
    const kept = mnRows('Transactions', rows, (r) => r.card.trim().toLowerCase() !== 'not mine' && /^\d{4}-\d{2}-\d{2}/.test(r.date) && r.amount != null).map(({ other, ...r }) => r);
    mnGone('Transactions', rows.filter((r) => window.mnUnread.Transactions.includes(r.row) && r.category !== 'Investing'), 'spending', rows);
    return { columns: ['row', 'date', 'merchant', 'what', 'amount', 'category', 'card', 'flag'], rows: kept };
  },
});
dash.loader('income', {
  description: 'The Income tab as rows: header skipped, ₪ text made numbers. Money that only passes through (ARNAK_ME.passThrough, e.g. tuition paid on behalf of someone else) is left out.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = window.mnMoney;
    const rows = v.slice(1).map((r, i) => ({ row: i + 2, date: window.mnDay(r[0]), other: !String(r[0] || '').trim(), from: r[1] || '', amount: num(r[2]), type: r[3] || '', note: r[4] || '' })), ok = mnRows('Income', rows, (r) => /^\d{4}-\d{2}-\d{2}/.test(r.date) && r.amount != null).map(({ other, ...r }) => r);
    const kept = ok.filter((r) => !window.ArnakAccounts.passes(r.note + ' ' + r.from, window.ARNAK_ME));
    mnGone('Income', rows.filter((r) => window.mnUnread.Income.includes(r.row) && !window.ArnakAccounts.passes(r.note + ' ' + r.from, window.ARNAK_ME)), 'income', rows);
    return { columns: ['row', 'date', 'from', 'amount', 'type', 'note'], rows: kept };
  },
});
/* how often a subscription is paid, from the words in its Billing cell: the number of months one payment covers. null when the words don't say it: then what it costs a month is unknown, never the price as if it were monthly. Biweekly, bimonthly and biannual are not read: each has two meanings */
(function () {
  const NUM = { half: 0.5, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, twelve: 12, חצי: 0.5, אחד: 1, אחת: 1, שני: 2, שתי: 2, שלושה: 3, שלוש: 3, ארבעה: 4, ארבע: 4, חמישה: 5, שישה: 6, שש: 6 }, N = '(\\d+(?:\\.\\d+)?|' + Object.keys(NUM).join('|') + ')';
  const fill = (re) => new RegExp(re.source.replace('(N)', N)), TIMES = fill(/^(?:(twice|פעמיים)|(N) ?(?:x|times|פעמים)) ?(?:a |per |every |each |ב)?(\S+)$/), EACH = fill(/^(?:(?:once )?(?:every|each|per|an?) |כל |מי?די |(?:פעם|אחת) [בל] ?|[בל](?=[א-ת]))?(?:(other|2nd|second) |(N) ?(?:a )?)?(\S+?)(?: אחת| אחד)?$/);
  const UNITS = [[/^(days?|יום|ימים)$/, 'd'], [/^(weeks?|wks?|weekly|שבוע|שבועות)$/, 12 / 52], [/^(fortnight|שבועיים)$/, 24 / 52], [/^(months?|mos?|monthly|חודש|חודשים)$/, 1], [/^חודשיים$/, 2], [/^(quarters?|רבעון|רבעונים)$/, 3], [/^(years?|yrs?|annum|שנה|שנים)$/, 12], [/^שנתיים$/, 24]], unit = (w) => (UNITS.find(([re]) => re.test(w)) || [])[1];
  const WORDS = [[/^(daily|יומי(ת)?)$/, 12 / 365.25], [/^(weekly|שבועי(ת)?)$/, 12 / 52], [/^fortnightly$/, 24 / 52], [/^(semi ?monthly)$/, 0.5], [/^(monthly|month to month|pm|p m|חודשי(ת)?|חודש בחודשו)$/, 1], [/^(דו חודשי(ת)?)$/, 2], [/^(quarterly|quaterly|quartely|רבעוני(ת)?|תלת חודשי(ת)?)$/, 3], [/^(semi ?annual(ly)?|semi ?yearly|half ?yearly|חצי ?שנתי(ת)?)$/, 6], [/^(yearly|yearley|annual(ly)?|annualy|anual(ly)?|pa|p a|שנתי(ת)?)$/, 12], [/^(biennial(ly)?|דו שנתי(ת)?)$/, 24]];
  const PERIOD = /payment|instal|תשלומ|day|week|fortnight|month|quarter|year|annu|\byr|\bmo\b|יום|ימים|יומי|שבוע|חודש|רבעו|שנה|שנתי|שנים/, plain = (v) => String(v == null ? '' : v).normalize('NFKC').replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069]/g, '').toLowerCase().trim();
  const months = (n, u) => (!(n > 0) || !u ? null : u !== 'd' ? n * u : n === 30 || n === 31 ? 1 : n === 90 ? 3 : n === 365 ? 12 : (n * 12) / 365.25);
  const TAIL = /(?: on the \d{1,2}\w*|[ -]auto[ -]?renew\w*)$/, HEAD = /^auto[ -]?(?=renews? )/;
  function read(text) {
    const s = text.replace(/[״"'׳!]/g, '').replace(/\.(?!\d)|(?<!\d)\./g, '').replace(/[\s\-–—־_/]+/g, ' ').trim().replace(/^(auto )?(billed|paid|charged|renews|renewed|חיוב|תשלום|מנוי) /, '').replace(/( in advance| מראש)$/, '').replace(/ (plan|billing|subscription|membership|fee|payments?)$/, '');
    for (const [re, m] of WORDS) if (re.test(s)) return m;
    const times = TIMES.exec(s); if (times) { const k = times[1] ? 2 : NUM[times[2]] || Number(times[2]), m = months(1, unit(times[3])); return m && k > 0 ? m / k : null; }
    const each = EACH.exec(s); if (!each) return null;
    return months(each[1] ? 2 : each[2] ? NUM[each[2]] || Number(each[2]) : 1, unit(each[3]));
  }
  window.mnEvery = (v) => {
    let s = plain(v); const off = (re) => { const m = re.exec(s); if (m && m.index > 0) { if (PERIOD.test(m[0])) return false; s = s.slice(0, m.index).trim(); } return true; };
    return off(/\s*\([^)]*\)?\s*$/) && off(/\s*[,;].*$|\s+[-–—]\s+.*$/) ? read(s.replace(TAIL, '').replace(HEAD, '')) : null;
  };
  const FREE = /^(free|no charge|חינם|בחינם|ללא עלות|ללא תשלום)$/;
  /* the price: what is written, 0 when it says that it is free, null when it isn't known */
  window.mnPrice = (price, billing) => window.mnMoney(price) ?? (FREE.test(plain(price)) || (!plain(price) && FREE.test(plain(billing))) ? 0 : null);
  /* what an active subscription costs a month: worked out from its price and how often it is paid. A price that was never written: what the owner wrote under Per month */
  window.mnPerMonth = (price, every, written) => (price === 0 ? 0 : price == null ? (written > 0 ? written : null) : every == null ? null : price / every);
  /* Active and Ended in the words people use. Anything else stays as written */
  window.mnStatus = (v) => { const s = plain(v).replace(/[.!]+$/, ''); return /^(active|פעיל|פעילה)(?![a-zא-ת?])(?!\s*\?)/.test(s) && !/cancel|ended|expired|stopp|paused|free|includ|family|paid by|shared|משפח|כלול|חינם|בוטל|מבוטל|הסתיי|לא פעיל|מושה/.test(s) ? 'Active' : /^(ended|closed|expired|inactive|not active|stopped|cancell?ed|הסתיים|הסתיימה|סגור|סגורה|בוטל|בוטלה|מבוטל|מבוטלת|לא פעיל|לא פעילה)(?![a-zא-ת?])/.test(s) ? 'Ended' : String(v == null ? '' : v).trim(); };
  /* 'Active, paid by family' says two things at once. Who pays: 'on' (the owner), 'free' (family, included, free), 'ended', or 'unclear' when the Status cell is empty or says something else: it is shown apart, and the total is partial */
  window.mnPays = (status) => (status === 'Active' ? 'on' : status === 'Ended' ? 'ended' : /^(active|פעיל)/i.test(status) ? 'unclear' : /family|included|free|משפח|כלול|חינם/i.test(status) ? 'free' : 'unclear');
})();
dash.loader('subscriptions', {
  description: 'The Subscriptions tab as rows: header skipped, ₪ text made numbers. per_month of an active one is worked out from the price and Billing (mnEvery), not read from the tab: null when Billing doesn\'t say how often it is paid.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = window.mnMoney;
    const rows = v.slice(1).filter((r) => r[0]).map((r) => { const size = (n) => (n == null ? n : Math.abs(n)), price = size(window.mnPrice(r[1], r[2])),          // written with a minus it is still what is paid
      every = window.mnEvery(r[2]), status = window.mnStatus(r[5]); return { service: r[0], price, billing: r[2] || '', next_renewal: window.mnDate(r[3]) || r[3] || '', per_month: status === 'Active' ? window.mnPerMonth(price, every, price == null && window.ArnakMoney.contradicts(r[1], window.ArnakText.currency) ? null : size(num(r[4]))) : size(num(r[4])), status }; });
    return { columns: ['service', 'price', 'billing', 'next_renewal', 'per_month', 'status'], rows };
  },
});
/* a direction in the owner's words: In, Out, '' when nothing is written, ? when it says nothing known */
window.mnWay = (v) => { const d = String(v == null ? '' : v).replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim(); return !d ? '' : /^(in|incoming|credit|cr|deposit|income|(money|paid) in|received|זכות|זיכוי|נכנס|כניסה|הכנסה|הפקדה)$/i.test(d) ? 'In' : /^(out|outgoing|debit|dr|withdraw(al)?|expense|(money|paid) out|spent|חובה|חיוב|יוצא|יציאה|הוצאה|משיכה)$/i.test(d) ? 'Out' : '?'; };
dash.loader('bank', {
  description: 'The Bank tab as rows: each account movement or balance check with the balance after it.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = window.mnMoney;
    const written = (raw, c) => { const s = String(raw[c] == null ? '' : raw[c]).trim(); return !!s && !/^[-\u2212\u2013\u2014]+$/.test(s); };
    const set = window.ArnakText.read.dates, all = v.slice(1).map((r, i) => ({ row: i + 2, date: window.mnDay(r[0]) || r[0] || '', time: r[1] || (/^\d{4}-/.test(r[0]) ? '' : (/\d{1,2}:\d{2}.*$/.exec(r[0]) || [''])[0]), what: r[2] || '', amount: num(r[3]), dir: r[4] || '', balance: num(r[5]), source: r[6] || '', note: r[7] || '' })).filter((r) => r.date), lost = [], rows = [];
    /* an amount with a minus is money that left. In a tab that marks what left with a minus, and never writes it without one, the others came in: there must be more of the first, because one minus among others may be a refund. A direction in other words is read, one that says nothing known is reported */
    const way = (r) => window.mnWay(r.dir), check = (r) => /^bank check$/i.test(r.source), plus = (r) => /^\s*[+\uff0b]/.test(String(v[r.row - 1][3]));
    const real = all.filter((r) => !check(r)), minus = real.filter((r) => r.amount < 0 && /^(Out)?$/.test(way(r))).length, bare = real.filter((r) => r.amount > 0 && !way(r) && !plus(r)).length, signed = minus > 0 && minus > bare && !real.some((r) => r.amount > 0 && way(r)), gone = [];
    for (const r of all) {
      const raw = v[r.row - 1], cell = (c) => String(raw[c] == null ? '' : raw[c]).trim(); if (!set) { rows.push(r); continue; }
      if (!/^\d{4}-\d{2}-\d{2}/.test(r.date)) { lost.push(r.row); if (!check(r) && way(r) !== 'In' && !plus(r) && !(signed && r.amount > 0)) gone.push(r); continue; }          // a day nobody can be sure of
      if (!check(r)) { const w = way(r); r.dir = w === '?' ? '' : w; if (r.amount < 0 && (w === '' || w === 'Out')) { r.amount = -r.amount; r.dir = 'Out'; } else if (r.amount > 0 && !w && (signed || plus(r))) r.dir = 'In'; else if (r.amount && (r.amount < 0 || !r.dir)) { lost.push(r.row); gone.push(r); r.amount = null; } else if (r.amount == null && r.dir !== 'In' && (written(raw, 3) || (r.dir === 'Out' && r.what))) { gone.push(r); if (!lost.includes(r.row)) lost.push(r.row); } }
      if ([3, 5].some((c) => written(raw, c) && num(raw[c]) == null) && !lost.includes(r.row)) lost.push(r.row); rows.push(r);
    }
    window.mnUnread.Bank = lost; mnGone('Bank', gone.filter((r) => lost.includes(r.row) && !window.ArnakAccounts.cardBill(r.what, window.ARNAK_ME) && window.ArnakAccounts.moved(r.what, r.note) !== true && !window.ArnakAccounts.passes(r.what + ' ' + r.note, window.ARNAK_ME)), 'spending', all);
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
    const v = window.mnValues(answer), num = window.mnMoney;
    const rows = v.slice(1).filter((r) => r[0] && r[0] !== 'Total').map((r) => ({ policy: r[0], per_month: num(r[1]), source: r[2] || '', updated: r[3] || '', note: r[4] || '' }));
    return { columns: ['policy', 'per_month', 'source', 'updated', 'note'], rows };
  },
});
/* an amount that is written as not sure: about 40, up to 40, 40?, כ-40, עד 40. Any other word beside it, such as per month, is no doubt */
const DOUBT = /[~≈±?]|\b(about|around|approx\w*|circa|ca|roughly|nearly|almost|est|estimated?|up to|at (least|most)|or so|max(imum)?|min(imum)?|under|over|below|above|from|more|less|between|maybe|probably|likely|tb[cd])\b|\d\s*-?ish\b|\bc\.\s*\p{Sc}?\s*\d|(^|\s)[כמ]\s*[-־–—]?\s*\p{Sc}?\s*\d|(^|[^\p{L}])(עד|בערך|בסביבות|סביב|לפחות|לכל היותר|מקסימום|מינימום|כמעט|אולי|משוער(ת|ך)?|מעל|מתחת|יותר|פחות)(?!\p{L})/iu;
window.mnUnsureAmount = (s) => typeof s === 'string' && DOUBT.test(s.replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ''));
dash.loader('upcoming', {
  description: 'The Upcoming tab as rows: expected payments and income, ₪ text made numbers.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = (s) => (window.mnUnsureAmount(s) ? null : window.mnMoney(s));          // about 40 isn't 40
    const rows = v.slice(1).filter((r) => r[1]).map((r, i) => ({ row: i + 2, date: window.mnDate(r[0]) || r[0] || '', what: r[1], amount: num(r[2]), ...(String(r[2] ?? '').trim() && num(r[2]) == null ? { lost: true } : {}), dir: ({ '': 'Out', '?': r[3] })[window.mnWay(r[3])] || window.mnWay(r[3]), source: r[4] || '', status: /^\s*(open|פתוח|פתוחה)?\s*$/i.test(r[5] || '') ? 'Open' : r[5], note: r[6] || '' }));
    return { columns: ['row', 'date', 'what', 'amount', 'dir', 'source', 'status', 'note'], rows };
  },
});
