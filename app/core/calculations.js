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

/* what counts as spending, decided once. cards = purchases (investing kept apart). direct = money that left the bank account by itself (tuition, standing orders, fees): not the card bills (accounts.js), whose purchases are already counted, not moves to the investment account, and not money that only passes through (ARNAK_ME.passThrough). Lines of an imported bank account (book) are among the purchases already.
   income(m) = what is known of the income of a month, see mnIncome */
window.mnFlows = (transactions, income, bank) => {
  /* bank transfers that funded an Excellence deposit (from the deposits record): moving money to investments is not spending */
  const day = (b) => String(b.date).slice(0, 10), skip = new Set();
  for (const dp of ((window.ArnakDeposits && window.ArnakDeposits.list()) || []).filter((r) => r.a > 0)) {
    const lo = new Date(Date.parse(dp.d + 'T00:00:00Z') - 7 * 864e5).toISOString().slice(0, 10);
    const c = bank.filter((b) => /^out$/i.test(b.dir) && b.amount > 0 && !skip.has(b) && day(b) >= lo && day(b) <= dp.d);
    window.ArnakInvest.matchTransfer(c, dp.a).forEach((b) => skip.add(b));
  }
  window.mnBookMoves(bank).forEach((b) => skip.add(b));
  const moves = bank.filter((b) => !/^bank check$/i.test(b.source));
  const direct = moves.filter((b) => !b.book && !skip.has(b) && /^out$/i.test(b.dir) && b.amount > 0 && !window.ArnakAccounts.cardBill(b.what, window.ARNAK_ME) && !/אקסלנס|excellence|השקע/i.test(b.what + ' ' + b.note) && !window.ArnakAccounts.passes(b.what + ' ' + b.note, window.ARNAK_ME));
  return { cards: transactions.filter((t) => t.category !== 'Investing'), direct, income: window.mnIncome(income, bank) };
};
/* Is a month without income ₪0, or was nobody recording? A month is known when recording began by its 3rd day and something from the bank or the Income tab is dated in it or later. Before that, and after the last record, income is unknown, never ₪0.
   Imported accounts say in the file what is income, so a file without any is a real 0; but only for months the files reach. In the older tabs a bank without income rows only means that nobody wrote income down.
   from, until: recorded for a part of the month. Then what there is counts, and is marked partial */
window.mnIncome = (income, bank) => {
  const day = (r) => String(r.date).slice(0, 10), moves = bank.filter((b) => b.amount != null && !/^bank check$/i.test(b.source)), files = !income.some((r) => !r.book) && !moves.some((b) => !b.book);
  const begin = [...income, ...moves].map(day).sort()[0] || '', all = [...income, ...bank].map(day).sort(), end = all[all.length - 1] || '', heard = new Set(all.map((d) => d.slice(0, 7))), on = income.length > 0 || (files && moves.length > 0), now = window.MNH.thisMonth();
  return (m) => {
    if (!on || begin.slice(0, 7) > m || (files ? !heard.has(m) : end.slice(0, 7) < m)) return { known: false };
    const from = begin > m + '-03' ? begin : '', until = files && m < now && end < m + '-25' ? end : ''; return from || until ? { known: false, from, until } : { known: true };
  };
};
/* what is shown as left of a month. A month with spending and no recorded income is shown as a loss of all of it, and says so (the owner's decision, 24 December 2026); a month without any record stays empty.
   r: { income, expense, saving }, state: what mnIncome says of that month → { v, why: '' | 'part' (income recorded for a part of it) | 'none' (no income recorded) } */
window.mnLeft = (r, state) => (r.saving != null ? { v: r.saving, why: '' } : state && (state.from || state.until) ? { v: Math.round((r.income - r.expense) * 100) / 100, why: 'part' } : r.expense > 0 ? { v: Math.round(((r.income || 0) - r.expense) * 100) / 100, why: 'none' } : { v: null, why: '' });
/* rows of one month added up, up to a day of it (31 = all of it) */
window.mnSumMonth = (rows, m, day = 31) => Math.round(rows.reduce((s, r) => (String(r.date).slice(0, 7) === m && Number(String(r.date).slice(8, 10)) <= day ? s + r.amount : s), 0) * 100) / 100;
/* purchases and income that no total holds, because their day has no exchange rate. kind: spending or income; amount is 1, so a sum is a count */
window.mnLost = (kind, test) => (window.mnCashLost ? window.mnCashLost() : []).filter((x) => x.kind === kind && (!test || test(x)));
dash.calc('cash', {
  inputs: ['transactions', 'income', 'bank'],
  title: 'Money in and out per month',
  description: 'The 12 months up to the month picked on the summary page (this month unless another is picked): income from the Income tab, spending from the Transactions tab (investing kept apart) plus money that left the bank directly, without bank transfers that funded an Excellence deposit, and savings = income − spending. known = income was being recorded in that month; when it was not, saving is null here, and the screens show the spending as a loss marked "no income recorded" (mnLeft). missing_out and missing_in (only when there are any) = purchases and income left out for lack of an exchange rate: with any, the totals of that month are partial.',
  fn: (transactions, income, bank) => {
    const cur = window.MNH.selMonth(), out = [], F = window.mnFlows(transactions, income, bank), sum = window.mnSumMonth, r2 = (v) => Math.round(v * 100) / 100, lostOut = window.mnLost('spending'), lostIn = window.mnLost('income');
    for (let k = -11; k <= 0; k++) {
      const m = window.MNH.shift(cur, k), inc = sum(income, m), expense = r2(sum(F.cards, m) + sum(F.direct, m)), { known } = F.income(m);
      const label = $d({ month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(m + '-01T00:00:00Z'));
      out.push({ month: m, label, income: inc, expense, saving: known ? r2(inc - expense) : null, known, ...(lostOut.length || lostIn.length ? { missing_out: sum(lostOut, m), missing_in: sum(lostIn, m) } : {}) });
    }
    return out;
  },
});
dash.calc('cash_sum', {
  inputs: ['cash'],
  title: '12-month totals',
  description: 'Income and spending added up over the last 12 months, and savings over the months whose income is known (months = how many).',
  fn: (cash) => { const k = cash.filter((r) => r.known); return [{ income: cash.reduce((s, r) => s + r.income, 0), expense: cash.reduce((s, r) => s + r.expense, 0), saving: k.length ? k.reduce((s, r) => s + r.saving, 0) : null, months: k.length }]; },
});
dash.calc('spend_now', {
  inputs: ['cash'],
  title: 'Spending the picked month vs last month',
  description: 'This month’s spending, last month’s, and the change between them.',
  fn: (cash) => {
    const a = cash[cash.length - 1], b = cash[cash.length - 2];
    return [{ month: a.month, spent: a.expense, prev: b ? b.expense : null, change: b && b.expense ? (a.expense - b.expense) / b.expense : null }];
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
    const top = all.slice(0, 2).map(([c, v]) => ({ category: he[c] || c, amount: Math.round(v * 100) / 100, share: total ? v / total : 0 }));
    const rest = all.slice(2).reduce((s, x) => s + x[1], 0);
    if (rest > 0) top.push({ category: $t('common.everythingElse'), amount: Math.round(rest * 100) / 100, share: total ? rest / total : 0 });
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
  fn: (bank) => { const r = bank.filter((b) => b.balance != null).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)); const l = r[r.length - 1]; return l ? [{ balance: l.balance, at: l.date + (l.time ? ' ' + l.time : ''), note: l.note }] : []; },
});
dash.calc('bank_moves', {
  inputs: ['bank'],
  title: 'Account movements',
  description: 'Rows of the Bank tab with an amount, newest first.',
  fn: (bank) => bank.filter((b) => b.amount != null).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time)),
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
    for (const r of meet ? meet.rows : rest) out.push({ key: r.key, name: r.name, sub: r.sub, type: r.type, kind: r.kind, price: null, cur: '', day: null, value: r.value, cost: r.cost, pl: r.cost != null && r.value != null ? r.value - r.cost : null, pl_pct: r.cost ? (r.value - r.cost) / r.cost : null, yearly: ret(r.note), excellence: false, ...(r.gone ? { gone: r.gone } : {}) });
    if (meet) out.push(...window.mnBookRows(book).filter((a) => !meet.hide.has(a.key)), ...meet.gone.map((n) => ({ key: n, name: n, sub: '', type: '', kind: 'invest', price: null, cur: '', day: null, value: null, cost: null, pl: null, pl_pct: null, yearly: null, excellence: false })));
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
    for (const x of holdings) if (x.value != null) missing.push(...(x.gone || [])); for (const d of debts) if (d.base == null) missing.push(d.name); else if (d.stale) missing.push($t('data.oldDebt', { x: d.name, date: d.date }));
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
    for (const i of window.mnBookIssues()) out.push({ key: 'b' + (i.tab || i.why) + (i.tab2 ? i.rows[0] + i.n : i.rows.length), kind: 'warn', title: i.tab ? $t('data.rowsLeftOut', { n: i.rows.length }) : $t(i.text, { n: i.n }), sub: (i.tab || i.tab2 || 'Activity') + ' · ' + i.rows.slice(0, 5).join(', ') + (i.rows.length > 5 ? '…' : ''), amount: null, date: today });
    const rank = { due: 0, warn: 1, info: 2 };
    return out.sort((a, b) => rank[a.kind] - rank[b.kind] || a.date.localeCompare(b.date));
  },
});
dash.calc('buy_months', {
  inputs: ['transactions'], pure: true,
  title: 'Months with purchases',
  description: 'Every month that has purchases, newest first, with how many and how much.',
  fn: (transactions) => { const m = {}; for (const t of transactions) { if (t.category === 'Investing') continue; const k = t.date.slice(0, 7); const x = (m[k] ??= { month: k, count: 0, total: 0 }); x.count++; x.total += t.amount; } return Object.values(m).sort((a, b) => b.month.localeCompare(a.month)); },
});
dash.calc('year_months', {
  inputs: ['transactions'],
  title: 'Months in the picked period',
  description: 'The months the year page covers: the last 12, or January to December of the year picked (up to this month).',
  fn: () => window.MNH.yearMonths().map((month) => ({ month })),
});
dash.calc('year_cats', {
  inputs: ['year_months', 'transactions'],
  title: 'Spending per category in the picked period',
  description: 'The picked period (last 12 months or a calendar year), added up by category, without Investing.',
  fn: (year_months, transactions) => {
    const months = new Set(year_months.map((r) => r.month)); const m = {};
    for (const t of transactions) if (months.has(t.date.slice(0, 7)) && t.category !== 'Investing') m[t.category || 'Other'] = (m[t.category || 'Other'] || 0) + t.amount;
    return Object.entries(m).map(([category, total]) => ({ category, total: Math.round(total * 100) / 100 })).sort((a, b) => b.total - a.total);
  },
});
dash.calc('year_summary', {
  inputs: ['year_months', 'transactions'],
  title: 'The picked period in numbers',
  description: 'Total spent (without Investing), Travel and Hobbies totals, and the average everyday month (without Travel and Subscriptions, leaving out the running month and months with no everyday spending).',
  fn: (year_months, transactions) => {
    const months = year_months.map((r) => r.month), set = new Set(months), cur = window.MNH.thisMonth();
    const tx = transactions.filter((t) => set.has(t.date.slice(0, 7)) && t.category !== 'Investing');
    const sum = (f) => tx.filter(f).reduce((s, t) => s + t.amount, 0);
    const total = sum(() => true), travel = sum((t) => t.category === 'Travel'), hob = sum((t) => t.category === 'Hobbies');
    const ev = months.filter((m) => m !== cur).map((m) => tx.filter((t) => t.date.slice(0, 7) === m && t.category !== 'Travel' && t.category !== 'Subscriptions').reduce((s, t) => s + t.amount, 0)).filter((v) => v > 0);
    return [{ total, travel, hobbies: hob, travel_share: total ? travel / total : 0, avg_everyday: ev.length ? ev.reduce((a, b) => a + b, 0) / ev.length : 0 }];
  },
});
/* one shop under its different spellings → [key, name] */
window.mnMerchant = (m) => { const name = m.replace(/^(sq\*|wl \*|cko\*|bkg\*)/i, '').replace(/[\s*#-]*\d[\d\s]*$/, '').replace(/\s*\(.*\)$/, '').trim() || m; return [name.toLowerCase().replace(/steamgames\.com|steam purchase/, 'steam'), name]; };
dash.calc('top_merchants', {
  inputs: ['year_months', 'transactions'],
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
  description: 'Monthly cost of active subscriptions (yearly ones divided by 12), times 12 for the year.',
  fn: (subscriptions) => { const act = subscriptions.filter((s) => s.status === 'Active'); const pm = act.reduce((a, s) => a + (s.billing === 'Yearly' ? (s.price || 0) / 12 : (s.price || 0)), 0); return [{ per_month: pm, per_year: pm * 12, active: act.length }]; },
});
dash.calc('ins_summary', {
  inputs: ['insurance'],
  title: 'Insurance totals',
  description: 'Monthly premiums on the Insurance tab added up, and times 12.',
  fn: (insurance) => { const pm = insurance.reduce((a, r) => a + (r.per_month || 0), 0); return [{ per_month: pm, per_year: pm * 12, policies: insurance.length }]; },
});
dash.calc('pension_rows', {
  inputs: ['investments'],
  title: 'Pension and savings funds',
  description: 'Pension, provident, study and other long-term savings on the Investments tab (accounts.js decides), with the fee and yearly return written in the note.',
  fn: (investments) => window.ArnakAccounts.describe(investments, window.ARNAK_ME).filter((r) => r.kind === 'pension').map((r) => {
    const fee = /Fee\s*([\d.]+)%/i.exec(r.note || ''), ret = /([\d.]+)%\s*yearly return/i.exec(r.note || '');
    return { account: r.account, key: r.key, name: r.long, type: r.written, value: r.value, updated: r.updated, fee: fee ? Number(fee[1]) / 100 : null, yearly: ret ? Number(ret[1]) / 100 : null, lower: /could be lowered|high for your salary/i.test(r.note || ''), inactive: /inactive|לא פעיל/i.test(r.written) };
  }),
});
dash.calc('pension_sum', {
  inputs: ['pension_rows'],
  title: 'Pension and savings total',
  description: 'The pension and savings funds added up, and the latest update date among them.',
  fn: (pension_rows) => [{ total: pension_rows.reduce((s, r) => s + (r.value || 0), 0), updated: pension_rows.map((r) => r.updated).filter(Boolean).sort().pop() || '' }],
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
