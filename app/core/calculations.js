/* ---------- calculations ---------- */
window.MNH = {
  thisMonth() { return new Intl.DateTimeFormat('en-CA', { timeZone: window.ArnakText.timeZone, year: 'numeric', month: '2-digit' }).format(new Date()).slice(0, 7); },
  shift(m, k) { const [y, mo] = m.split('-').map(Number); const d = new Date(Date.UTC(y, mo - 1 + k, 1)); return d.toISOString().slice(0, 7); },
  // the month picked on the summary page (filter "month"), else this month
  selMonth() { const p = (dash.params() || {}).month; return /^\d{4}-\d{2}$/.test(p || '') && p <= this.thisMonth() ? p : this.thisMonth(); },
  // the period picked on the year page (filter "year"): a year like "2025", else the last 12 months
  yearPick() { const p = String((dash.params() || {}).year || ''); return /^\d{4}$/.test(p) ? p : ''; },
  yearMonths() {
    const y = this.yearPick(), cur = this.thisMonth(), out = [];
    if (!y) { for (let k = -11; k <= 0; k++) out.push(this.shift(cur, k)); return out; }
    for (let m = 1; m <= 12; m++) { const k = y + '-' + String(m).padStart(2, '0'); if (k <= cur) out.push(k); }
    return out;
  },
  yearWords() { const y = this.yearPick(); return y ? $t('common.in', { x: y }) : $t('data.inTheLast12Months'); },
  monthName(m) { return $d({ month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(m + '-01T00:00:00Z')); },
};

/* the bank rows that funded an investment account */
window.mnFunded = (bank) => {
  /* bank transfers that funded an Excellence deposit (from the deposits record): moving money to investments is not spending */
  const day = (b) => String(b.date).slice(0, 10), skip = new Set();
  for (const dp of ((window.ArnakDeposits && window.ArnakDeposits.list()) || []).filter((r) => r.a > 0)) {
    const lo = new Date(Date.parse(dp.d + 'T00:00:00Z') - 7 * 864e5).toISOString().slice(0, 10);
    const c = bank.filter((b) => /^out$/i.test(b.dir) && b.amount > 0 && !skip.has(b) && day(b) >= lo && day(b) <= dp.d);
    window.ArnakInvest.matchTransfer(c, dp.a).forEach((b) => skip.add(b));
  }
  window.mnBookMoves(bank).forEach((b) => skip.add(b));
  return skip;
};
/* does a line of the Bank tab move money to an account of the owner: true, false or 'maybe' (accounts.js). The names of the accounts in the Investments and Accounts tabs help */
window.mnMoved = (() => {
  let last = null;
  return (b) => {
    const D = ['investments', 'b_accounts'].map((id) => { const d = dash.data(id); return d.status === 'ok' ? d.data : null; });
    if (!last || last.D.some((x, i) => x !== D[i])) {
      const l = D[1] && D[1].length > 1 ? window.ArnakRecords.accounts(D[1], { decimal: window.ArnakText.read.decimal, order: window.ArnakText.read.order }).rows.filter((a) => !window.ArnakImportCash.isCard(a)) : [];
      const bare = (n) => [String(n).split('·')[0], String(n)].map((x) => x.replace(/\d{3,}/g, ' ')), plain = (n) => !/^(cash|bank|savings?|checking|current|account|bank account|עו"ש|עוש|מזומן|בנק|חשבון|חיסכון)$/i.test(n.trim());
      last = { D, names: [...(D[0] || []).filter((r) => window.ArnakAccounts.kind(r, window.ARNAK_ME) !== 'main').map((r) => r.account), ...l.flatMap((a) => [a.name, a.group === 'investments' ? a.institution : ''])].flatMap(bare).filter(plain) };
    }
    return window.ArnakAccounts.moved(b.what, b.note, last.names);
  };
})();
/* payments from the bank with the broker's name that may as well be a purchase from another business: not counted, and asked about */
window.mnUnsure = (() => {
  let last = null;
  return () => {
    const d = dash.data('bank'), dep = JSON.stringify([(window.ArnakDeposits && window.ArnakDeposits.list()) || [], ...['investments', 'b_accounts'].map((id) => (dash.data(id).data || []).map((r) => [r.account, r[1]]))]); if (d.status !== 'ok') return []; if (last && last.rows === d.data && last.dep === dep) return last.r;
    const l = d.data.filter((b) => !b.book && /^out$/i.test(b.dir) && b.amount > 0 && window.mnMoved(b) === 'maybe'), skip = l.length ? window.mnFunded(d.data) : null; last = { rows: d.data, dep, r: l.filter((b) => !skip.has(b)) }; return last.r;
  };
})();
/* what counts as spending, decided once. cards = purchases (investing kept apart). direct = money that left the bank account by itself (tuition, standing orders, fees): not the card bills (accounts.js), whose purchases are already counted, not moves to the investment account, and not money that only passes through (ARNAK_ME.passThrough). Lines of an imported bank account (book) are among the purchases already.
   income(m) = what is known of the income of a month, see mnIncome */
window.mnFlows = (transactions, income, bank) => {
  const skip = window.mnFunded(bank);
  const moves = bank.filter((b) => !/^bank check$/i.test(b.source));
  const direct = moves.filter((b) => !b.book && !skip.has(b) && /^out$/i.test(b.dir) && b.amount > 0 && !window.ArnakAccounts.cardBill(b.what, window.ARNAK_ME) && !window.mnMoved(b) && !window.ArnakAccounts.passes(b.what + ' ' + b.note, window.ARNAK_ME));
  return { cards: transactions.filter((t) => t.category !== 'Investing'), direct, income: window.mnIncome(income, bank), spent: window.mnSpent(transactions, bank) };
};
/* how far the accounts reach, each by itself: one that is up to date says nothing about another. The typed Bank and Income tabs are one account, each card of the Transactions tab another. Only open ones in regular use that bring a real part of the income, or make a real part of the spending
   → (kind, m): '' when all of them reach the end of month m (or as far as the others do), else the last day of the one that is furthest behind */
window.mnReach = (() => {
  let last = null; const TABS = ['b_accounts', 'b_activity', 'transactions', 'income', 'bank', 'b_imports'];
  const work = (accounts, activity, transactions, income, bank, imports) => {
    const R = window.ArnakRecords, M = window.ArnakMoney, l = R.accounts(accounts, { decimal: window.ArnakText.read.decimal, order: window.ArnakText.read.order }).rows, open = new Set(l.filter((a) => a.open).map((a) => a.id)), by = new Map(), all = { income: 0, spending: 0 }, ago = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') - n * 864e5).toISOString().slice(0, 10), day = (r) => String(r.date).slice(0, 10);
    /* a card typed in the Transactions tab and the same card's own account are one */
    const cardOf = new Map(l.filter((a) => window.ArnakImportCash.isCard(a)).map((a) => [(/(\d{4})\D*$/.exec(a.name) || [])[1] || '', a.id]));
    const put = (id, date, kind, amount) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return; const a = by.get(id) || by.set(id, { days: [], income: [], spending: [] }).get(id); a.days.push(date); if (kind && amount) { a[kind].push([date, Math.abs(amount)]); all[kind] += Math.abs(amount); } };
    for (const r of window.mnMovements(activity, accounts, l).rows) if (R.CASH.includes(r.type) && open.has(r.account)) put(r.account, r.date, r.type === 'own_transfer' ? '' : r.type, r.amount);
    for (const r of income) if (!r.book) put('\ttyped', day(r), 'income', r.amount); for (const r of bank) if (!r.book && !/^bank check$/i.test(r.source)) put('\ttyped', day(r), /^out$/i.test(r.dir) && !window.ArnakAccounts.cardBill(r.what, window.ARNAK_ME) && !window.mnMoved(r) ? 'spending' : '', r.amount);
    for (const r of transactions) if (!r.book) put((window.ArnakAccounts.card(r.card) && cardOf.get(window.ArnakAccounts.card(r.card))) || '\tcard ' + window.ArnakAccounts.card(r.card), day(r), 'spending', r.amount);
    const out = { income: [], spending: [] }, covered = [], ends = [];
    /* the typed tabs up to the day when statements took their place: nobody types any more */
    const range = (a) => { const s = a.days.slice().sort(); return [s[0], s[s.length - 1]]; }, cards = new Set(l.filter((a) => window.ArnakImportCash.isCard(a)).map((a) => a.id));
    for (const [id, a] of [...by]) if (id[0] === '\t') { const [, end] = range(a), typed = id !== '\ttyped'; for (const [k, b] of by) if (k[0] !== '\t' && cards.has(k) === typed && (!typed || id === '\tcard ')) { const [s, e] = range(b); if (e > end && Math.abs(M.days(end, s)) <= 45) { by.delete(id); break; } } }
    /* up to which day the statements of an account go: its last line, or the last day that the statement itself says */
    const said = new Map(); if (imports.length > 1) for (const h of window.ArnakImportPlan.history({ Imports: imports, Activity: activity }, { decimal: window.ArnakText.read.decimal, order: window.ArnakText.read.order })) if (h.live && h.to && h.to <= $today() && !(said.get(h.account) >= h.to)) said.set(h.account, h.to);
    /* an instalment has the day the card is charged, weeks after the last purchase in that statement: the statement reaches the purchase, not the charge */
    const parts = new Map(); for (const r of window.mnMovements(activity, accounts, l).rows) if (cards.has(r.account) && R.CASH.includes(r.type)) { const k = r.account + '|' + r.date; parts.set(k, parts.get(k) !== false && window.ArnakRules.INSTALMENT.test(r.note)); }
    const begun = new Map(); if (imports.length > 1) for (const h of window.ArnakImportPlan.history({ Imports: imports, Activity: activity }, { decimal: window.ArnakText.read.decimal, order: window.ArnakText.read.order })) if (h.live && h.from && !(begun.get(h.account) <= h.from)) begun.set(h.account, h.from);
    for (const [id, a] of by) if (id[0] !== '\t') {
      const own = [...new Set(a.days)].filter((d) => d <= $today()).sort(); let s = own[own.length - 1] || '', t = said.get(id) || ''; const last = s, first = own[0] || '', from = begun.get(id) < first ? begun.get(id) : first;
      if (cards.has(id) && !(t > last)) { while (own.length > 1 && parts.get(id + '|' + s)) { own.pop(); s = own[own.length - 1]; } const shut = s === last ? window.mnCardClosed(id, s) : ''; if (shut) s = shut; if (s !== last && t === last) t = s; if (s !== last) a.days = a.days.filter((d) => d <= s); }
      const end = t > s ? t : s; for (const k of ['income', 'spending']) if (end && a[k].length && a[k].reduce((n, x) => n + x[1], 0) >= all[k] * 0.05) covered.push({ kind: k, end, from: begun.has(id) || first.slice(8) > '10' ? from : first.slice(0, 7) + '-01', card: cards.has(id), often: new Set(a[k].filter((x) => x[0] >= ago(end, 75)).map((x) => x[0])).size >= 2 });
    }
    for (const [id, a] of by) {
      const days = [...new Set(a.days)].sort(), end = days[days.length - 1]; ends.push(end); let gap = 0; for (let i = 1; i < days.length; i++) if (days[i] >= ago(end, 100)) gap = Math.max(gap, M.days(days[i - 1], days[i]));
      for (const k in out) if (a[k].reduce((s, x) => s + x[1], 0) >= all[k] * 0.05 && ((a.days.filter((d) => d >= ago(end, 45)).length >= 3 && a[k].some((x) => x[0] >= ago(end, 62))) || (k === 'income' && new Set(a[k].filter((x) => x[0] >= ago(end, 75)).map((x) => x[0])).size >= 2))) out[k].push({ end, gap });
      /* a statement left out between two others: quiet for much longer than it ever is */
      const quiet = days.slice(1).map((d, i) => [days[i], d, M.days(days[i], d)]).sort((x, y) => y[2] - x[2]); if (days.length >= 12 && quiet[0][2] > Math.max(21, quiet[1][2] * 2) && !(cards.has(id) && window.mnCardWhole(id, quiet[0][0], quiet[0][1]))) for (const k in out) if (a[k].reduce((s, x) => s + x[1], 0) >= all[k] * 0.05) out[k].push({ hole: quiet[0], end: '' });
    }
    return { ...out, covered, most: ends.sort().at(-1) || '' };
  };
  const read = () => {
    if (!window.ARNAK_ME.book) return null; const d = TABS.map((id) => dash.data(id)); if (d[0].status !== 'ok' || d[1].status !== 'ok' || d[1].data.length < 2) return null; const l = d.map((x) => (x.status === 'ok' ? x.data : [])), day = $today();
    if (!last || last.day !== day || last.l.some((x, i) => x !== l[i] && (x.length || l[i].length))) last = { l, day, r: work(...l) }; return last.r;
  };
  /* for a comparison of a month with the one before it: day = the last day of the month that every account with income, or with spending, reaches (null: all of it), and which of the two totals can't be compared: an account ends before the month even begins, or its records begin inside the month before */
  window.mnCovered = (m) => {
    const r = read(), out = { day: { income: null, spending: null }, income: false, spending: false }; if (!r) return out; const back = window.MNH.shift(m, -4), close = $today() < window.MNH.shift(m, 1) + '-01' ? $today() : new Date(Date.parse(window.MNH.shift(m, 1) + '-01T00:00:00Z') - 864e5).toISOString().slice(0, 10);
    const was = window.MNH.shift(m, -1); for (const x of r.covered) { if ((x.often || x.card) && x.from.slice(0, 7) === was && x.from > was + '-05') out[x.kind] = true; const e = x.end.slice(0, 7); if (e < back || x.end >= close) continue; if (e === m) { if (x.often || x.card) out.day[x.kind] = Math.min(out.day[x.kind] || 31, Number(x.end.slice(8))); } else if (x.often || (x.card && x.kind === 'spending')) out[x.kind] = true; }
    return out;
  };
  return (kind, m) => {
    if (!read()) return '';
    const back = window.MNH.shift(m, -4), close = window.MNH.shift(m, 1) + '-01', until = last.r.most < close ? last.r.most : close;
    /* one that ended long ago is one nobody uses any more. One that ends inside the month: more days are missing than it is ever quiet for */
    return last.r[kind].map((x) => (x.hole ? (x.hole[0] < close && x.hole[1] > m + '-01' && (x.hole[0] < m || window.ArnakMoney.days(x.hole[0], x.hole[1] < close ? x.hole[1] : close) > 10) && (x.hole[1] >= close || window.ArnakMoney.days(x.hole[0] > m ? x.hole[0] : m + '-01', x.hole[1]) > 10) ? { end: x.hole[0] } : { end: '' }) : x)).filter((x) => { if (!x.end || !('gap' in x)) return !!x.end; const e = x.end.slice(0, 7); return e >= back && (e < m || (e === m && window.ArnakMoney.days(x.end, until) > Math.max(10, x.gap * 1.3))); }).map((x) => x.end).sort()[0] || '';
  };
})();
/* what is known of the spending of a month. known: false = nothing at all was recorded in it or later, or nothing in it and plenty in most other months, or no spending in it and an account that is part of the spending ends before it, so its spending isn't 0, it is unknown. until: an account that is part of the spending was added only up to that day */
window.mnSpent = (transactions, bank) => {
  const n = new Map(), some = new Set(); let end = '';
  for (const r of [...transactions, ...bank.filter((b) => !/^bank check$/i.test(b.source))]) { const m = String(r.date).slice(0, 7); n.set(m, (n.get(m) || 0) + 1); if (m > end) end = m; if (r.merchant != null ? r.category !== 'Investing' : /^out$/i.test(r.dir) && !window.ArnakAccounts.cardBill(r.what, window.ARNAK_ME)) some.add(m); }
  const l = [...n.keys()].sort(), begin = l[0] || '', usual = [...n.values()].sort((a, b) => a - b)[n.size >> 1] || 0;
  return (m) => { const until = window.mnReach('spending', m); return end < m || (!n.get(m) && m > begin && usual >= 3) || (until && until < m && !some.has(m)) ? { known: false } : { known: true, ...(until ? { until } : {}) }; };
};
/* Is a month without income ₪0, or was nobody recording? A month is known when recording began by its 3rd day and something from the bank or the Income tab is dated in it or later. Before that, and after the last record, income is unknown, never ₪0.
   Imported accounts say in the file what is income, so a file without any is a real 0; but only for months the files reach. In the older tabs a bank without income rows only means that nobody wrote income down.
   Each imported account by itself: savings that reach December say nothing about a salary account that ends in November.
   from, until: recorded for a part of the month. Then what there is counts, and is marked partial */
window.mnIncome = (income, bank) => {
  const day = (r) => String(r.date).slice(0, 10), moves = bank.filter((b) => b.amount != null && !/^bank check$/i.test(b.source)), files = !income.some((r) => !r.book) && !moves.some((b) => !b.book);
  const begin = [...income, ...moves].map(day).sort()[0] || '', all = [...income, ...bank].map(day).sort(), end = all[all.length - 1] || '', heard = new Set(all.map((d) => d.slice(0, 7))), on = income.length > 0 || (files && moves.length > 0), now = window.MNH.thisMonth();
  return (m) => {
    if (!on || begin.slice(0, 7) > m || (files ? !heard.has(m) : end.slice(0, 7) < m)) return { known: false };
    const from = begin > m + '-03' ? begin : '', behind = window.mnReach('income', m), until = behind || (files && m < now && end < m + '-25' ? end : ''); if (behind && !income.some((r) => String(r.date).slice(0, 7) === m)) return { known: false }; return from || until ? { known: false, from, until } : { known: true };
  };
};
/* what is shown as left of a month. A month with spending and no recorded income is shown as a loss of all of it, and says so (the owner's decision, 24 December 2026); a month without any record stays empty, and so does one whose income or spending is all left out (mnLost).
   r: { income, expense, saving }, state: what mnIncome says of that month → { v, why: '' | 'part' (income recorded for a part of it) | 'none' (no income recorded) } */
window.mnLeft = (r, state) => (r.saving != null ? { v: r.saving, why: '' } : (r.missing_in && !r.income) || (r.missing_out && !r.expense) || (r.unspent && !r.expense) ? { v: null, why: '' } : state && (state.from || state.until) ? { v: Math.round((r.income - r.expense) * 100) / 100, why: 'part' } : r.expense > 0 ? { v: Math.round(((r.income || 0) - r.expense) * 100) / 100, why: 'none' } : { v: null, why: '' });
/* what a total shows when rows had to stay out: with none of its rows counted it is unknown, never 0. rows: those counted; lost: the list of mnLost */
window.mnTotal = (rows, lost) => (!rows.length && lost && lost.length ? null : rows.reduce((s, r) => s + r.amount, 0));
/* rows of one month added up, up to a day of it (31 = all of it) */
window.mnSumMonth = (rows, m, day = 31) => Math.round(rows.reduce((s, r) => (String(r.date).slice(0, 7) === m && Number(String(r.date).slice(8, 10)) <= day ? s + r.amount : s), 0) * 100) / 100;
/* what no total holds: purchases and income whose day has no exchange rate, and card bills whose purchases were never added (why: 'bill', core/bills.js), and rows that can't be read (why: 'unread'). kind: spending or income; amount is 1, so a sum is a count */
window.mnLost = (kind, test) => [...(window.mnCashLost ? window.mnCashLost() : []), ...(window.mnBillsLost ? window.mnBillsLost() : []), ...Object.values(window.mnUnreadIn).flat().filter((x) => x.tab !== 'Bank' || window.mnMoved(x) !== true), ...window.mnUnsure().map((b) => ({ kind: 'spending', tab: 'Bank', why: 'unread', sure: false, date: String(b.date).slice(0, 10), amount: 1, category: '', card: '', was: b.amount, currency: '', what: b.what }))].filter((x) => x.kind === kind && (!test || test(x)));
dash.calc('cash', {
  inputs: ['transactions', 'income', 'bank'],
  title: 'Money in and out per month',
  description: 'The 12 months up to the month picked on the summary page (this month unless another is picked): income from the Income tab, spending from the Transactions tab (investing kept apart) plus money that left the bank directly, without bank transfers that funded an Excellence deposit, and savings = income − spending. unspent = nothing was recorded in that month or later, so its spending is unknown, not 0; spent_until = an account that is a part of the spending was added only up to that day, so the spending is partial. known = income was being recorded in that month; when it was not, saving is null here, and the screens show the spending as a loss marked "no income recorded" (mnLeft). missing_out and missing_in (only when there are any) = purchases and income left out for lack of an exchange rate, and card bills whose purchases were never added (missing_bills, a part of missing_out), and rows that cannot be read (unread_in and unread_out, parts of them): with any, the totals of that month are partial.',
  fn: (transactions, income, bank) => {
    const cur = window.MNH.selMonth(), out = [], F = window.mnFlows(transactions, income, bank), sum = window.mnSumMonth, r2 = (v) => Math.round(v * 100) / 100, lostOut = window.mnLost('spending'), lostIn = window.mnLost('income'), bills = lostOut.filter((x) => x.why === 'bill'), unread = (l) => l.filter((x) => x.why === 'unread');
    for (let k = -11; k <= 0; k++) {
      const m = window.MNH.shift(cur, k), inc = sum(income, m), expense = r2(sum(F.cards, m) + sum(F.direct, m)), { known } = F.income(m), spent = F.spent(m);
      const label = $d({ month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(m + '-01T00:00:00Z'));
      out.push({ month: m, label, income: inc, expense, saving: known && spent.known && !(sum(lostIn, m) && !inc) && !(sum(lostOut, m) && !expense) ? r2(inc - expense) : null, known, ...(spent.known ? {} : { unspent: true }), ...(spent.until ? { spent_until: spent.until } : {}), ...(lostOut.length || lostIn.length ? { missing_out: sum(lostOut, m), missing_in: sum(lostIn, m), ...(bills.length ? { missing_bills: sum(bills, m) } : {}), ...(sum(unread(lostIn), m) ? { unread_in: sum(unread(lostIn), m) } : {}), ...(sum(unread(lostOut), m) ? { unread_out: sum(unread(lostOut), m) } : {}) } : {}) });
    }
    return out;
  },
});
dash.calc('cash_sum', {
  inputs: ['cash'],
  title: '12-month totals',
  description: 'Income and spending added up over the last 12 months, and savings over the months whose income is known (months = how many).',
  fn: (cash) => { const k = cash.filter((r) => r.known && r.saving != null); return [{ income: cash.reduce((s, r) => s + r.income, 0), expense: cash.reduce((s, r) => s + r.expense, 0), saving: k.length ? k.reduce((s, r) => s + r.saving, 0) : null, months: k.length }]; },
});
dash.calc('spend_now', {
  inputs: ['cash'],
  title: 'Spending the picked month vs last month',
  description: 'This month’s spending, last month’s, and the change between them.',
  fn: (cash) => {
    const a = cash[cash.length - 1], b = cash[cash.length - 2];
    return [{ month: a.month, spent: a.unspent ? null : a.expense, prev: b ? b.expense : null, change: b && b.expense && !a.unspent && !a.spent_until && !a.missing_out && !b.missing_out ? (a.expense - b.expense) / b.expense : null }];
  },
});
dash.calc('spend_cats', {
  inputs: ['transactions'],
  title: 'The picked month by category',
  description: 'This month’s spending split into the two biggest categories and everything else.',
  fn: (transactions) => {
    const cur = window.MNH.selMonth(), by = {};
    for (const t of transactions) if (t.date.slice(0, 7) === cur && t.category !== 'Investing') by[t.category || 'Other'] = (by[t.category || 'Other'] || 0) + t.amount;
    const he = window.ArnakText.cats;
    const all = Object.entries(by).sort((x, y) => y[1] - x[1]);
    const total = all.reduce((s, x) => s + x[1], 0);
    /* refunds can make a category larger than the whole, or less than nothing: then no share means anything */
    const part = (v) => (total > 0 && v >= 0 && !all.some((x) => x[1] > total + 0.005) ? v / total : null);
    const top = all.slice(0, 2).map(([c, v]) => ({ category: he[c] || c, amount: Math.round(v * 100) / 100, share: part(v) }));
    const rest = all.slice(2).reduce((s, x) => s + x[1], 0);
    if (rest > 0) top.push({ category: $t('common.everythingElse'), amount: Math.round(rest * 100) / 100, share: part(rest) });
    return top;
  },
});
dash.calc('earn_now', {
  inputs: ['income'],
  title: 'Income the picked month',
  description: 'All income logged this month, and how many payments.',
  fn: (income) => { const cur = window.MNH.selMonth(); const r = income.filter((t) => t.date.slice(0, 7) === cur); return [{ total: r.reduce((s, t) => s + t.amount, 0), count: r.length }]; },
});
dash.calc('income_now', {
  inputs: ['income'],
  title: 'The picked month’s payments',
  description: 'Each income row from this month.',
  fn: (income) => { const cur = window.MNH.selMonth(); return income.filter((t) => t.date.slice(0, 7) === cur).sort((a, b) => a.date.localeCompare(b.date)); },
});
dash.calc('earn_days', {
  inputs: ['income'],
  title: 'Income through the picked month',
  description: 'Income this month added up day by day.',
  fn: (income) => {
    const cur = window.MNH.selMonth(); let cum = 0; const out = [{ day: 1, cum: 0, amount: 0, from: '' }];
    for (const t of income.filter((t) => t.date.slice(0, 7) === cur).sort((a, b) => a.date.localeCompare(b.date))) { cum += t.amount; out.push({ day: Number(t.date.slice(8, 10)), cum, amount: t.amount, from: t.from }); }
    return out;
  },
});
dash.calc('bills', {
  inputs: ['subscriptions'],
  title: 'Upcoming subscription charges',
  description: 'Active subscriptions you pay for, soonest renewal first.',
  fn: (subscriptions) => subscriptions.filter((s) => s.status === 'Active').sort((a, b) => (a.next_renewal || '9').localeCompare(b.next_renewal || '9')),
});
dash.calc('due', {
  inputs: ['bills', 'upcoming'], soft: ['bills', 'upcoming'],
  title: 'Upcoming payments',
  description: 'What has to be paid, soonest first: the open payments of the Upcoming tab (money that only passes through is left out) and the active subscriptions. sub = the subscription. A subscription that is also written in Upcoming, for about the same day, is there once. When one of the two tabs could not be loaded, the other one alone.',
  fn: (bills, upcoming) => {
    const name = (s) => String(s).trim().toLowerCase(), day = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? d : ''), subs = (bills || []).map((s) => ({ what: s.service, date: day(s.next_renewal), amount: s.price, sub: s })), near = (a, b) => !a || !b || Math.abs(Date.parse(a) - Date.parse(b)) <= 3 * 864e5;
    const open = (upcoming || []).filter((u) => u.status === 'Open' && u.dir !== 'In' && !window.ArnakAccounts.passes(u.what + ' ' + u.note, window.ARNAK_ME)).sort((a, b) => !day(a.date) - !day(b.date)).map((u) => {
      /* the same payment in both: what was written for this one time counts, and the subscription fills in what isn't there */
      const p = { what: u.what, date: day(u.date), amount: u.amount == null ? null : Math.abs(u.amount), sub: null }, i = subs.findIndex((s) => name(s.what) === name(p.what) && near(s.date, p.date)); if (i < 0) return p;
      const [s] = subs.splice(i, 1); return { ...p, what: s.what, date: p.date || s.date, amount: p.amount == null && !u.lost ? s.amount : p.amount };
    }), out = open.concat(subs); if (!out.length && !(bills && upcoming)) throw new Error('not loaded');
    return out.sort((a, b) => (a.date || '9').localeCompare(b.date || '9'));
  },
});
dash.calc('recent', {
  inputs: ['transactions'],
  title: 'Latest purchases',
  description: 'The seven most recent purchases up to the end of the picked month (investing left out).',
  fn: (transactions) => { const cur = window.MNH.selMonth(); return transactions.filter((t) => t.category !== 'Investing' && t.date.slice(0, 7) <= cur).sort((a, b) => b.date.localeCompare(a.date) || b.row - a.row).slice(0, 7); },
});
dash.calc('bank_now', {
  inputs: ['bank'],
  title: 'Latest account balance',
  description: 'The most recent row of the Bank tab that has a balance.',
  fn: (bank) => { const r = window.mnInOrder(bank.filter((b) => b.balance != null), bank); const l = r[r.length - 1]; return l ? [{ balance: l.balance, at: l.date + (l.time ? ' ' + l.time : ''), note: l.note }] : []; },
});
dash.calc('bank_head', {
  inputs: ['bank_now'],
  title: 'Bank balance',
  description: 'The balance at the top of the Bank page: the account of the Bank tab, or without one all bank accounts of the Accounts tab together. A card is not one. only: the key of the one account it is. partial: an account without a balance is not in it. wait: the other accounts are still on their way.',
  fn: ([b]) => {
    if (b) return [{ ...b, name: window.MN.bankName(), accounts: 1, partial: false, own: true, only: '' }]; const H = dash.data('holdings'); if (H.status === 'loading') return [{ balance: null, at: '', note: '', name: '', accounts: 0, partial: false, own: false, only: '', wait: true }];
    const l = (H.status === 'ok' ? H.data : []).filter((h) => h.kind === 'bank' && !window.ArnakImportCash.isCard(h)), known = l.filter((h) => h.value != null); if (!known.length) return [];
    return [{ balance: Math.round(known.reduce((s, h) => s + h.value, 0) * 100) / 100, at: '', note: '', name: l.length > 1 ? $t('common.bankAccounts', { n: l.length }) : l[0].name, accounts: l.length, partial: known.length < l.length || known.some((h) => (h.gone || []).length > 0), own: false, only: l.length === 1 ? l[0].key : '' }];
  },
});
dash.calc('bank_moves', {
  inputs: ['bank'],
  title: 'Account movements',
  description: 'Rows of the Bank tab with an amount, newest first.',
  fn: (bank) => window.mnInOrder(bank.filter((b) => b.amount != null), bank).reverse(),
});
/* every security in the Excellence account, open and closed (holdings.js): one place for the desktop, the phone and the assistant */
dash.calc('portfolio', {
  inputs: ['investments', 'live_prices', 'ledger', 'registry', 'st_positions', 'quotes', 'market', 'lots'],
  title: 'The Excellence account, security by security',
  description: 'Every holding, open and sold, built from the Ledger: units, price and where it came from, value, cost, average price, profit, dividends and fees.',
  /* the maths of the ledger, rates and funds is in shekels: with another currency only what is written in the Investments tab counts */
  fn: (investments, live, ledger, registry, statements, quotes, market, lots) => { const main = investments.filter((r) => window.ArnakAccounts.kind(r, window.ARNAK_ME) === 'main'); return [!window.ArnakText.home ? window.ArnakHoldings.written(main) : window.ArnakHoldings.build({ investments: main, live, ledger, registry, statements, quotes, market, lots })]; },
});
dash.calc('holdings', {
  inputs: ['investments', 'portfolio', 'bank_now', 'book'],
  title: 'Everything you own',
  description: 'Each holding with its last price, today’s change, value, cost, profit or loss and share of the total. Includes the bank balance.',
  fn: (investments, portfolio, bank_now, book) => window.mnHoldings(investments, portfolio, bank_now, book),
});
window.mnHoldings = (investments, portfolio, bank_now, book) => {
    const ret = (note) => { const m = /([\d.]+)%\s*yearly return/i.exec(note || ''); return m ? Number(m[1]) / 100 : null; };
    const row = (h) => ({ key: h.key, name: h.name, sub: h.sub, type: h.type, price: h.price, cur: h.cur, day: h.day, value: h.value, cost: h.cost, pl: h.pl, pl_pct: h.pl_pct, yearly: null, excellence: true, kind: 'main', cash: !!h.cash, color: h.color, symbol: h.symbol || '', at: h.priceFrom && h.priceFrom !== 'live' ? h.priceAt : null });
    const out = portfolio[0].open.map(row);
    const rest = window.ArnakAccounts.describe(investments, window.ARNAK_ME).filter((r) => r.kind !== 'main'), meet = book.length ? window.mnBookMeets(rest, book[0]) : null;
    for (const r of meet ? meet.rows : rest) out.push({ key: r.key, name: r.name, sub: r.sub, type: r.type, kind: r.kind, price: null, cur: '', day: null, value: r.value, cost: r.cost, pl: r.cost != null && r.value != null ? r.value - r.cost : null, pl_pct: r.cost ? (r.value - r.cost) / r.cost : null, yearly: ret(r.note), excellence: false, ...(r.gone ? { gone: r.gone } : {}), ...(r.instead ? { instead: r.instead } : {}) });
    if (meet) out.push(...window.mnBookRows(book).filter((a) => !meet.hide.has(a.key)), ...meet.gone.map((n) => ({ key: n, name: n, sub: '', type: '', kind: (book[0].retire || []).includes(n) ? 'pension' : 'invest', price: null, cur: '', day: null, value: null, cost: null, pl: null, pl_pct: null, yearly: null, excellence: false })));
    const b = bank_now && bank_now[0];
    if (b) out.push({ key: 'bank', name: $t('common.bank2'), sub: window.MN.bankName(), type: $t('data.checkingAccount'), kind: 'bank', price: null, cur: '', day: null, value: b.balance, cost: null, pl: null, pl_pct: null, yearly: null, excellence: false });
    else if (meet && book[0].bank) out.push({ key: 'bank', name: $t('common.bank2'), sub: '', type: $t('data.checkingAccount'), kind: 'bank', price: null, cur: '', day: null, value: null, cost: null, pl: null, pl_pct: null, yearly: null, excellence: false });          // the list of accounts has the Bank tab's account, and that tab has no balance
    const total = out.reduce((s, x) => s + (x.value || 0), 0);
    for (const x of out) x.weight = total ? (x.value || 0) / total : 0;
    return out;
};
/* everything owned less what is owed, and the names of what has no value */
window.mnTally = (holdings, debts) => {
    const has = holdings.filter((x) => x.value != null);
    const missing = holdings.filter((x) => x.value == null).map((x) => x.name);
    if (!holdings.some((x) => x.kind === 'bank') && !window.ArnakFirst.on()) missing.push($t('common.bank2'));          // from the Bank tab, or a bank account of the Accounts tab
    for (const t of ['Ledger', 'Statement positions']) { const n = ((window.mnUnread || {})[t] || []).length; if (n) missing.push(t + ' · ' + $t('data.rowsNotRead', { n })); }
    for (const x of holdings) if (x.value != null) missing.push(...(x.gone || [])); for (const d of debts) if (d.base == null) missing.push(d.name); else { if (d.stale) missing.push($t('data.oldDebt', { x: d.name, date: d.date })); if (d.twice) missing.push($t('data.maybeTwice', { x: d.name })); }
    const owned = has.length ? has.reduce((s, x) => s + x.value, 0) : null, owed = debts.reduce((s, d) => s + (d.base || 0), 0);
    return { owned, owed, total: owned == null ? null : owned - owed, missing };
};
dash.calc('worth', {
  inputs: ['holdings', 'portfolio_history', 'debts'],
  title: 'Total worth',
  description: 'Everything owned added up (owned), less what is owed (debts, from the Debts tab), the Excellence account alone, and its change since the last monthly statement.',
  fn: (holdings, portfolio_history, debts) => {
    const { owned, owed, total, missing } = window.mnTally(holdings, debts);
    const exc = holdings.filter((x) => x.excellence).reduce((s, x) => s + (x.value || 0), 0), inv = holdings.filter((x) => x.excellence && x.value == null).map((x) => x.name);
    const last = portfolio_history[portfolio_history.length - 1];
    return [{ total, ...(debts.length ? { owned, debts: owed } : {}), complete: missing.length === 0, missing, missing_inv: inv, excellence: exc, last_report: last ? last.value : null, last_date: last ? last.date : null, change: (() => {
      if (!last || !last.value || inv.length || !window.ArnakText.home) return null; const today = $today(), d0 = String(last.date).slice(0, 10);
      /* money moved in or out since then isn't a gain or a loss */
      const f = ((window.ArnakDeposits && window.ArnakDeposits.list()) || []).filter((r) => r.d > d0 && r.d <= today).map((r) => ({ date: r.d, amount: r.a }));
      return f.length && today > d0 ? window.ArnakInvest.dietz(last.value, exc, f, d0, today) : (exc - last.value) / last.value;
    })() }];
  },
});
dash.calc('pf_line', {
  inputs: ['portfolio_history', 'worth', 'price_history', 'lots', 'live_prices', 'ledger', 'st_positions', 'market', 'registry'],
  title: 'Excellence account over time',
  description: 'Month-end values from the statements, filled in day by day from the daily closes (units held × price, trades as cash), each month bent to land exactly on the statement value; ends at today’s value from live prices.',
  fn: (portfolio_history, worth, price_history, lots, live_prices, ledger, st_positions, market, registry) => {
    if (!window.ArnakText.home) return [];
    const today = $today();
    const anchors = portfolio_history.map((r) => ({ date: String(r.date).slice(0, 10), value: r.value })).sort((x, y) => (x.date < y.date ? -1 : 1));
    const w = worth && worth[0];
    if (w && w.excellence && !(w.missing_inv || []).length) anchors.push({ date: today, value: w.excellence, now: true });
    const out = anchors.map((r) => ({ date: r.date, value: r.value, now: !!r.now }));
    // daily prices, forward-filled by date
    const full = ledger.length && st_positions.length && market.length >= 20, IV = window.ArnakInvest;
    const px = {}, days = new Set();
    for (const r of price_history) { const t = window.mnTicker(r, live_prices); if (t) { (px[t] ??= {})[r.date] = r.close; days.add(r.date); } }
    const dlist = full ? market.map((r) => r.date).filter((d) => d <= today).sort() : [...days].sort();
    if (dlist.length < 20 || anchors.length < 2) return out;
    /* without a Ledger: what the Lots tab says was held × its daily price. A holding without prices, or without a dollar rate, is left to the month-end values: no price and no rate is made up */
    const usd = live_prices.find((x) => /USD\/ILS/i.test(x.name)), fx = usd && usd.value > 0 ? usd.value : null, line = {};
    const ff = (t) => { let last = null; const m = {}; for (const d of dlist) { if (px[t][d] != null) last = px[t][d]; m[d] = last; } return m; };
    for (const l of full ? [] : lots) {
      const s = window.ArnakHoldings.symbolOf(l.holding) || window.ArnakHoldings.symbolOf((live_prices.find((x) => x.currency && x.name.split(' ')[0] === String(l.holding).split(' ')[0]) || {}).name); if (!s || s in line) continue;
      const h = live_prices.find((x) => x.currency && window.ArnakHoldings.symbolOf(x.name) === s), follows = h && h.currency === 'ILS' && px[h.source] ? ff(h.source) : null, end = follows && follows[dlist[dlist.length - 1]];
      line[s] = px[s] && fx ? [ff(s), fx] : follows && h.price && end ? [follows, h.price / end] : null;
    }
    // units held and cash moved by trades, by date
    const tr = (full ? [] : lots).map((l) => ({ date: String(l.date).slice(0, 10), p: window.ArnakHoldings.symbolOf(l.holding), a: String(l.action || ''), u: Number(l.units) || 0, ils: Number(l.total_ils) || 0 })).filter((t) => line[t.p]).sort((x, y) => (x.date < y.date ? -1 : 1));
    const worthOn = (d, q) => { let v = 0; for (const t of tr) { if (t.date > d) break; v += (/sell/i.test(t.a) ? -1 : 1) * t.u * (line[t.p][0][q] || 0) * line[t.p][1]; if (/buy/i.test(t.a)) v -= t.ils; else if (/sell/i.test(t.a)) v += t.ils; } return v; };
    const near = (d) => { let best = null; for (const x of dlist) { if (x <= d) best = x; else break; } return best; };
    /* for the "with deposits" view: deposits and withdrawals land on their own day as a step */
    const DEP = ((window.ArnakDeposits && window.ArnakDeposits.list()) || []).map((r) => ({ d: String(r.d).slice(0, 10), a: Number(r.a) || 0 }));
    let model = (d) => { const q = near(d); return q && tr.length ? worthOn(q, q) : null; }, first = '';
    if (full) {
      /* with a ledger: everything held on the day (sold holdings too) × that day's price × that day's dollar rate, plus cash; money moved in or out is taken off again, as above */
      const col = (s) => market.filter((r) => r[s] != null).map((r) => [r.date, r[s]]).sort((x, y) => (x[0] < y[0] ? -1 : 1)), P = {}, shape = col('SPY');
      const newest = st_positions.reduce((m, r) => (r.date > m ? r.date : m), ''), proxied = (s) => { const r = registry.find((x) => x.symbol === s); return !r || !st_positions.some((x) => x.symbol === s && x.date === newest && x.units) || !!window.ArnakHoldings.source(r.source, s, 'ILS').proxy; };
      for (const s of new Set(ledger.map((e) => e.symbol))) if (s && market.some((r) => r[s] != null)) P[s] = col(s);
      for (const s of new Set(st_positions.filter((r) => r.currency === 'ILS' && r.units && r.symbol !== 'USD').map((r) => r.symbol))) { const f = IV.fundSeries(shape, st_positions.filter((r) => r.symbol === s && r.units).map((r) => [r.date, r.price]).sort((x, y) => (x[0] < y[0] ? -1 : 1))); if (f) { const end = st_positions.reduce((m, r) => (r.symbol === s && r.units && r.date > m ? r.date : m), ''); P[s] = proxied(s) ? f : f.filter((x) => x[0] <= end).concat(f.length ? dlist.filter((d) => d > end).map((d) => [d, f.filter((x) => x[0] <= end).pop()[1]]) : []); } }      // a fund that follows nothing known stays at its last statement price
      const V = new Map(IV.valueLine(ledger, P, col('USDILS'), dlist, window.ArnakHoldings.rates(market, [], []))), F = IV.flows(ledger); first = ledger.reduce((m, e) => (e.date < m ? e.date : m), '9999');
      model = (d) => { const q = near(d); if (!q || d < first) return null; const v = V.get(q); return v == null ? null : v - F.reduce((s, r) => (r.date <= q ? s + r.amount : s), 0); };
    }
    const depIn = (a, b) => DEP.reduce((s, r) => (r.d > a && r.d <= b ? s + r.a : s), 0);
    const dayBefore = (d) => new Date(Date.parse(d + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10);
    const daily = [];
    for (let i = 0; i < anchors.length - 1; i++) {
      const A = anchors[i], B = anchors[i + 1];
      let mA = model(A.date), mB = model(B.date); const hasM = mA != null && mB != null; if (!hasM) { mA = 0; mB = 0; }
      const span = (Date.parse(B.date) - Date.parse(A.date)) || 1, gapJ = B.value - (A.value + mB - mA + depIn(A.date, B.date)), gapS = B.value - (A.value + mB - mA);
      const days = new Set(hasM ? dlist.filter((d) => d > A.date && d < B.date) : []);
      for (const r of DEP) if (r.d > A.date && r.d <= B.date) { const p = dayBefore(r.d); if (p > A.date) days.add(p); if (r.d < B.date) days.add(r.d); }
      if (!hasM && days.size === 0) continue;
      for (const d of days) {
        const m = hasM ? model(d) : 0; if (m == null) continue;
        const f = (Date.parse(d) - Date.parse(A.date)) / span;
        /* value: the usual smooth line (deposits spread over the month); vj: deposits as a jump on their day */
        daily.push({ date: d, value: A.value + (m - mA) + gapS * f, vj: A.value + (m - mA) + depIn(A.date, d) + gapJ * f, now: false, daily: hasM });
      }
    }
    return out.concat(daily).sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));
  },
});
dash.calc('unusual', {
  inputs: ['transactions'], pure: true,
  title: 'Unusual purchases',
  description: 'Purchases worth a second look: much bigger than usual for their category (3x the median and at least a smallest amount that fits the currency, ARNAK_ME.limits; trips and subscriptions are not flagged for size), the same merchant and amount twice within 3 days, or a subscription whose price moved more than 10%. A purchase whose Flag column says OK is never listed.',
  fn: (transactions) => {
    const tx = transactions.filter((t) => t.category !== 'Investing').sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    const LIMIT = window.ArnakAccounts.limits(tx.map((t) => t.amount), window.ARNAK_ME, window.ArnakText.currency);
    const out = [], seen = new Set();
    const add = (t, kind, reason) => { if (seen.has(t.row) || /^(ok|תקין)\b/i.test(String(t.flag || '').trim())) return; seen.add(t.row); out.push({ row: t.row, date: t.date, merchant: t.merchant, amount: t.amount, kind, reason }); };
    const at = tx.map((t) => Date.parse(t.date));      // each date read once: this loop looks back three days from every purchase
    const nis = (v) => window.ArnakText.sign + Math.round(v).toLocaleString('en-US');
    for (let i = 0; i < tx.length; i++) { const t = tx[i]; if (!(t.amount >= LIMIT.repeat)) continue; for (let j = i - 1; j >= 0 && Math.abs(at[j] - at[i]) <= 3 * 864e5; j--) { const u = tx[j]; if (u.merchant === t.merchant && Math.abs(u.amount - t.amount) < 0.01) { add(t, 'double', $t('data.possiblyChargedTwiceSameAmount', { x: window.ArnakText.short(u.date) })); break; } } }
    const key = (m) => String(m).toLowerCase().replace(/[^a-z\u0590-\u05ff]+/g, ' ').trim().split(' ')[0] || String(m);
    const subs = {};
    for (const t of tx) { if (t.category !== 'Subscriptions' || !(t.amount > 0)) continue; const list = (subs[key(t.merchant)] ??= []); let prev = null; for (let j = list.length - 1; j >= 0; j--) { const r = t.amount / list[j].amount; if (r >= 0.5 && r <= 2) { prev = list[j]; break; } } if (prev && Math.abs(t.amount / prev.amount - 1) > 0.1) add(t, 'price', $t('data.priceChanged', { amount: nis(prev.amount), amount2: nis(t.amount) })); list.push(t); }
    const byCat = {}; for (const t of tx) if (t.amount > 0) (byCat[t.category] ??= []).push(t.amount);
    const med = (a) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }, mid = {};      // each category's median once, not once per purchase
    for (const t of tx) { const list = byCat[t.category]; if (!list || list.length < 5 || !(t.amount > 0) || t.category === 'Travel' || t.category === 'Subscriptions') continue; const m = (mid[t.category] ??= med(list)); if (t.amount >= Math.max(LIMIT.unusual, 3 * m)) add(t, 'big', $t('data.aUsualPurchaseInThis', { x: Math.round(t.amount / m), amount: nis(m) })); }
    return out.sort((a, b) => b.date.localeCompare(a.date));
  },
});
dash.calc('alerts', {
  inputs: ['unusual', 'upcoming', 'bills', 'transactions', 'income'],
  title: 'Alerts',
  description: 'The owner\'s own dated alerts (ARNAK_ME.alerts), unusual purchases from the last 60 days, open expected payments that are overdue or due within 30 days (money that only passes through, ARNAK_ME.passThrough, is left out), and subscription renewals in the next 7 days.',
  fn: (unusual, upcoming, bills) => {
    for (const id of ['bank', 'income', 'transactions']) dash.data(id);          // read first: what they can't read is said below (mnUnread). Not an input, so that a tab that fails doesn't take the other alerts with it
    const today = $today();
    const dd = (d) => Math.round((Date.parse(d) - Date.parse(today)) / 864e5);
    const out = [];
    for (const u of upcoming) if (u.status === 'Open' && u.dir !== 'In' && !window.ArnakAccounts.passes((u.what || '') + ' ' + (u.note || ''), window.ARNAK_ME)) { const ok = /^\d{4}-\d{2}-\d{2}$/.test(u.date); if (!ok || dd(u.date) <= 30) out.push({ key: 'u' + u.row, kind: ok && dd(u.date) < 0 ? 'due' : 'info', title: u.what, sub: ok ? (dd(u.date) < 0 ? $t('data.overdue', { x: u.date }) : $t('data.due', { x: u.date })) : $t('data.noDate'), amount: u.amount, date: u.date || '9999' }); }
    for (const b of bills) if (/^\d{4}-\d{2}-\d{2}$/.test(b.next_renewal) && dd(b.next_renewal) >= 0 && dd(b.next_renewal) <= 7) out.push({ key: 's' + b.service, kind: 'info', title: $t('data.subscriptionRenews', { x: b.service }), sub: $t('data.on', { x: b.next_renewal }), amount: b.price, date: b.next_renewal });
    for (const x of unusual) if (dd(x.date) >= -60) out.push({ key: 'x' + x.row, kind: 'warn', title: x.merchant, sub: x.reason + ' · ' + x.date, amount: x.amount, date: x.date });
    /* fixed personal alerts (ARNAK_ME.alerts): each shows once its 'from' date has passed */
    for (const a of (window.ARNAK_ME.alerts || [])) if (today >= a.from) out.push(Object.assign({ amount: null }, a.alert));
    /* rows left out because their date or amount can't be read: said, never silent */
    for (const [tab, list] of Object.entries(window.mnUnread)) if (list.length) out.push({ key: 'r' + tab + list.length, kind: 'warn', title: $t('data.rowsNotRead', { n: list.length }), sub: tab + ' · ' + list.slice(0, 5).join(', ') + (list.length > 5 ? '…' : ''), amount: null, date: today });
    for (const b of window.mnUnsure()) out.push({ key: 'm' + b.row, kind: 'warn', title: $t('data.unsureTransfer'), sub: b.what + ' · ' + String(b.date).slice(0, 10), amount: b.amount, date: String(b.date).slice(0, 10) });
    for (const i of [...window.mnBookIssues(), ...window.mnBillIssues()]) out.push({ key: 'b' + (i.tab || i.why) + (i.tab2 ? i.rows[0] + i.n : i.rows.length), kind: 'warn', title: i.tab ? $t('data.rowsLeftOut', { n: i.rows.length }) : $t(i.text, { n: i.n }), sub: (i.tab || i.tab2 || 'Activity') + ' · ' + i.rows.slice(0, 5).join(', ') + (i.rows.length > 5 ? '…' : ''), amount: null, date: today, ...(i.why === 'cash_no_rate' ? { go: 'rates' } : {}) });
    const rank = { due: 0, warn: 1, info: 2 };
    return out.sort((a, b) => rank[a.kind] - rank[b.kind] || a.date.localeCompare(b.date));
  },
});
dash.calc('buy_months', {
  inputs: ['spent_rows'], pure: true,
  title: 'Months with spending',
  description: 'Every month that has purchases or money that left the bank directly, newest first, with how many and how much.',
  fn: (rows) => { const m = {}; for (const t of rows) { const k = t.date.slice(0, 7); const x = (m[k] ??= { month: k, count: 0, total: 0 }); x.count++; x.total += t.amount; } return Object.values(m).sort((a, b) => b.month.localeCompare(a.month)); },
});
dash.calc('year_months', {
  inputs: ['transactions'],
  title: 'Months in the picked period',
  description: 'The months the year page covers: the last 12, or January to December of the year picked (up to this month).',
  fn: () => window.MNH.yearMonths().map((month) => ({ month })),
});
/* everything that was spent, one row each: the purchases, and what left the bank directly (rent, a standing order), as in "Money in and out per month". A bank line has no category of its own */
dash.calc('spent_rows', {
  inputs: ['transactions', 'income', 'bank'],
  title: 'Everything spent, row by row',
  description: 'Purchases without Investing, and money that left the bank directly (direct: true; category Other). Together they are the spending of calc cash.',
  fn: (transactions, income, bank) => { const F = window.mnFlows(transactions, income, bank); return F.direct.length ? F.cards.concat(F.direct.map((b) => ({ row: -b.row, date: String(b.date).slice(0, 10), merchant: b.what || '', what: b.note || '', amount: b.amount, category: 'Other', card: '', flag: '', direct: true }))) : F.cards; },
});
dash.calc('year_cats', {
  inputs: ['year_months', 'spent_rows'],
  title: 'Spending per category in the picked period',
  description: 'The picked period (last 12 months or a calendar year), added up by category, without Investing. With what left the bank directly.',
  fn: (year_months, transactions) => {
    const months = new Set(year_months.map((r) => r.month)); const m = {};
    for (const t of transactions) if (months.has(t.date.slice(0, 7)) && t.category !== 'Investing') m[t.category || 'Other'] = (m[t.category || 'Other'] || 0) + t.amount;
    return Object.entries(m).map(([category, total]) => ({ category, total: Math.round(total * 100) / 100 })).sort((a, b) => b.total - a.total);
  },
});
dash.calc('year_summary', {
  inputs: ['year_months', 'spent_rows'],
  title: 'The picked period in numbers',
  description: 'Total spent (without Investing), Travel and Hobbies totals, and the average everyday month (without Travel and Subscriptions, leaving out the running month and months with no everyday spending).',
  fn: (year_months, transactions) => {
    const months = year_months.map((r) => r.month), set = new Set(months), cur = window.MNH.thisMonth();
    const tx = transactions.filter((t) => set.has(t.date.slice(0, 7)) && t.category !== 'Investing');
    const sum = (f) => tx.filter(f).reduce((s, t) => s + t.amount, 0);
    const total = sum(() => true), travel = sum((t) => t.category === 'Travel'), hob = sum((t) => t.category === 'Hobbies');
    const ev = months.filter((m) => m !== cur).map((m) => tx.filter((t) => t.date.slice(0, 7) === m && t.category !== 'Travel' && t.category !== 'Subscriptions').reduce((s, t) => s + t.amount, 0)).filter((v) => v > 0);
    return [{ total, travel, hobbies: hob, travel_share: total > 0 && travel >= 0 && travel <= total ? travel / total : null, avg_everyday: ev.length ? ev.reduce((a, b) => a + b, 0) / ev.length : null }];
  },
});
/* one shop under its different spellings → [key, name] */
window.mnMerchant = (m) => { const name = m.replace(/^(sq\*|wl \*|cko\*|bkg\*)/i, '').replace(/[\s*#-]*\d[\d\s]*$/, '').replace(/\s*\(.*\)$/, '').trim() || m; return [name.toLowerCase().replace(/steamgames\.com|steam purchase/, 'steam'), name]; };
dash.calc('top_merchants', {
  inputs: ['year_months', 'spent_rows'],
  title: 'Top merchants in the picked period',
  description: 'Purchases in the picked period grouped by merchant (payment prefixes and branch names removed), biggest first, with the category of each.',
  fn: (year_months, transactions) => {
    const set = new Set(year_months.map((r) => r.month)), m = {};
    for (const t of transactions) {
      if (!set.has(t.date.slice(0, 7)) || t.category === 'Investing') continue;
      const [k, name] = window.mnMerchant(t.merchant);
      const x = (m[k] ??= { merchant: k === 'steam' ? 'Steam' : name, total: 0, count: 0, category: t.category }); x.total += t.amount; x.count += 1;
    }
    return Object.values(m).sort((a, b) => b.total - a.total).slice(0, 30).map((r) => ({ ...r, total: Math.round(r.total * 100) / 100 }));
  },
});
dash.calc('subs_summary', {
  inputs: ['subscriptions'],
  title: 'Fixed subscriptions',
  description: 'Monthly cost of active subscriptions, each by how often it is paid (yearly ones divided by 12), times 12 for the year. missing (only when there are any) = how many are left out because the price, how often it is paid, or whether it is still paid (Status) isn\'t clear, and which = their names: then the total is partial, and null when none is known.',
  fn: (subscriptions) => { const act = subscriptions.filter((s) => s.status === 'Active'), known = act.filter((s) => s.per_month != null), which = subscriptions.filter((s) => (s.status === 'Active' ? s.per_month == null : window.mnPays(s.status) === 'unclear')).map((s) => s.service), missing = which.length, pm = missing && !known.length ? null : known.reduce((a, s) => a + s.per_month, 0); return [{ per_month: pm, per_year: pm == null ? null : pm * 12, active: act.length, ...(missing ? { missing, which } : {}) }]; },
});
dash.calc('ins_summary', {
  inputs: ['insurance'],
  title: 'Insurance totals',
  description: 'Monthly premiums on the Insurance tab added up, and times 12. missing (only when there are any) = policies without a price, and which = their names: then the total is partial, and null when none has one.',
  fn: (insurance) => { const known = insurance.filter((r) => r.per_month != null), which = insurance.filter((r) => r.per_month == null).map((r) => r.policy), missing = which.length, pm = missing && !known.length ? null : known.reduce((a, r) => a + r.per_month, 0); return [{ per_month: pm, per_year: pm == null ? null : pm * 12, policies: insurance.length, ...(missing ? { missing, which } : {}) }]; },
});
dash.calc('pension_rows', {
  inputs: ['investments', 'book'],
  title: 'Pension and savings funds',
  description: 'Pension, provident, study and other long-term savings, the same ones the net worth counts: those on the Investments tab (accounts.js decides), with the fee and yearly return written in the note, and the accounts of the Accounts tab under retirement. gone = what is uncertain in a value.',
  fn: (investments, book) => {
    const rest = window.ArnakAccounts.describe(investments, window.ARNAK_ME).filter((r) => r.kind !== 'main'), meet = book.length ? window.mnBookMeets(rest, book[0]) : null;
    const out = (meet ? meet.rows : rest).filter((r) => r.kind === 'pension').map((r) => {
      const fee = /Fee\s*([\d.]+)%/i.exec(r.note || ''), ret = /([\d.]+)%\s*yearly return/i.exec(r.note || '');
      return { account: r.account, key: r.key, name: r.long, type: r.written, value: r.value, updated: r.updated, fee: fee ? Number(fee[1]) / 100 : null, yearly: ret ? Number(ret[1]) / 100 : null, lower: /could be lowered|high for your salary/i.test(r.note || ''), inactive: /inactive|לא פעיל/i.test(r.written), ...(r.gone && r.gone.length ? { gone: r.gone } : {}) };
    });
    if (meet) for (const r of window.mnBookRows(book)) if (r.kind === 'pension' && !meet.hide.has(r.key)) {
      /* its date: of the typed value, or of the oldest price in it; movements alone are as new as the last one. The key never opens the page of a fund of the Investments tab that is called the same */
      const a = book[0].accounts.find((x) => x.id === r.key), at = a.holdings.map((h) => h.priceAt).filter(Boolean).sort()[0] || (a.detail === 'movements' ? a.flows.map((x) => x.date).sort().pop() : a.at) || '';
      out.push({ account: a.name, key: ['harel', 'menora', 'study'].includes(a.id) ? 'book-' + a.id : a.id, name: a.name, type: a.type, value: a.value, updated: at, fee: null, yearly: null, lower: false, inactive: false, own: true, ...(r.gone.length ? { gone: r.gone } : {}) });
    }
    if (meet) for (const n of meet.gone) if ((book[0].retire || []).includes(n)) out.push({ account: n, key: n, name: n, type: '', value: null, updated: '', fee: null, yearly: null, lower: false, inactive: false, own: true });
    return out;
  },
});
dash.calc('pension_sum', {
  inputs: ['pension_rows'],
  title: 'Pension and savings total',
  description: 'The pension and savings funds added up, and the latest update date among them. missing (only when there are any) = the names of those without a value, or with an uncertain one: then the total is partial, and null when none has a value.',
  fn: (pension_rows) => { const known = pension_rows.filter((r) => r.value != null), missing = pension_rows.flatMap((r) => (r.value == null ? [r.name] : r.gone || [])); return [{ total: pension_rows.length && !known.length ? null : known.reduce((s, r) => s + r.value, 0), updated: known.map((r) => r.updated).filter(Boolean).sort().pop() || '', ...(missing.length ? { missing } : {}) }]; },
});
dash.calc('trades_all', {
  inputs: ['ledger', 'lots', 'portfolio'],
  title: 'Every trade',
  description: 'Every buy, sale and transfer in the Excellence account, oldest first, from the Ledger (from the Lots tab when there is no Ledger).',
  fn: (ledger, lots, portfolio) => { if (!window.ArnakText.home) return []; const nm = {}; for (const h of portfolio[0].closed.concat(portfolio[0].dust, portfolio[0].open)) if (h.symbol) nm[h.code || h.symbol] = nm[h.symbol] = h; return window.ArnakHoldings.trades(ledger, lots).map((t) => { const h = nm[t.id] || nm[t.symbol]; return { ...t, key: h && h.key || null, name: h ? h.name : t.symbol }; }); },
});
dash.calc('trades', {
  inputs: ['trades_all'],
  title: 'Latest trades',
  description: 'The four most recent buys, sells and transfers in the Excellence account.',
  fn: (trades_all) => trades_all.slice().reverse().slice(0, 4),
});
