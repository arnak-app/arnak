/* Arnak · bank accounts and cards that were imported (Activity: spending, income, own_transfer) join the older tabs, so that every page, on the computer and the phone, counts them in the same way.
   Only with ARNAK_ME.book, and only when there are such rows: otherwise the lists stay exactly what they were.
   A joined row has book: true and a row number of its own (AWAY + its row in Activity). It is never written to by that number.
   An amount in another currency is converted with the rate of its day. Without one it is left out and said, never guessed. */
(function () {
  'use strict';
  if (!window.ARNAK_ME.book) return;
  const M = window.ArnakMoney, R = window.ArnakRecords, C = window.ArnakImportCash, AWAY = 1e6, NEEDS = ['b_accounts', 'b_activity', 'b_rates'], near = (a, b) => Math.abs(a - b) < 0.006;
  const read = () => ({ decimal: window.ArnakText.read.decimal, order: window.ArnakText.read.order }), NONE = { spending: [], income: [], moves: [], issues: [], lost: [] };
  let last = null;
  function all(accounts, activity, rates) {
    if (last && last.a === accounts && last.b === activity && last.c === rates) return last.r; let r = NONE;
    const accs = R.accounts(accounts, read()).rows, rows = window.mnMovements(activity, accounts, accs).rows.filter((x) => R.CASH.includes(x.type)); if (rows.length) r = work(rows, accs, M.book(R.rates(rates, read()).rows)); last = { a: accounts, b: activity, c: rates, r }; return r;
  }
  function work(rows, accs, rates) {
    const by = new Map(accs.map((a) => [a.id, a])), sheet = window.ArnakText.currency, out = { spending: [], income: [], moves: [], issues: [], lost: [] }, norate = [], half = [], own = rows.filter((x) => x.type === 'own_transfer');
    for (const x of rows) {
      const a = by.get(x.account), v = M.cents(M.convert(rates, x.amount, x.currency, sheet, x.date)), row = AWAY + x.row, card = C.isCard(a), digits = card ? (/(\d{4})\D*$/.exec(a.name) || [])[1] || '' : '', through = window.ArnakAccounts.passes(x.note, window.ARNAK_ME);
      if (v == null) { if (x.date <= window.$today()) norate.push(x.row);          // a day to come has no rate yet: nothing to fetch, nothing to report
        if (x.type !== 'own_transfer' && !through && x.category !== 'Investing') out.lost.push({ kind: x.type, date: x.date, amount: 1, category: x.category || 'Other', card: digits, was: x.amount, currency: x.currency, what: x.note }); continue; }
      const base = { row, date: x.date, book: true };
      if (x.type === 'spending' && !through) out.spending.push({ ...base, merchant: x.note, what: '', amount: v ? -v : 0, category: x.category || 'Other', card: digits, flag: '', ...(card ? {} : { direct: true }) });          // direct: straight from a bank account, not with a card
      if (x.type === 'income' && !through) out.income.push({ ...base, from: x.note, amount: v, type: x.category || 'Other', note: a.name });
      if (!card) out.moves.push({ ...base, time: '', what: x.note, amount: Math.abs(v), dir: v < 0 ? 'Out' : 'In', balance: null, source: a.name, note: '' });
    }
    /* one side is the owner's own transfer and the only line that could be its other side counts as spending or income: said, not changed */
    const loose = new Map(); for (const x of rows) if (x.type !== 'own_transfer') { const k = x.currency + Math.abs(x.amount).toFixed(2); if (loose.has(k)) loose.get(k).push(x); else loose.set(k, [x]); }
    const fits = (x, y) => y.account !== x.account && y.currency === x.currency && near(y.amount, -x.amount) && Math.abs(M.days(x.date, y.date)) <= 5; const met = new Set(); for (const x of own) { const y = own.find((z) => !met.has(z) && fits(x, z)); if (y && !met.has(x)) { met.add(x); met.add(y); } }
    for (const x of own) if (!met.has(x)) { const l = (loose.get(x.currency + Math.abs(x.amount).toFixed(2)) || []).filter((y) => fits(x, y)); if (l.length === 1) half.push(l[0].row); }
    if (norate.length) out.issues.push({ why: 'cash_no_rate', text: 'data.cash_no_rate', rows: norate, n: norate.length }); if (half.length) out.issues.push({ why: 'cash_half', text: 'data.cash_half', rows: [...new Set(half)], n: new Set(half).size }); return out;
  }
  /* a payment that arrived in an investment account of the book, or that pays a card of the Debts tab, isn't spending: the rule of the Bank tab */
  const paid = (x) => window.mnBookMoves(x.moves.filter((m) => /^out$/i.test(m.dir)));
  /* a new list also when rows had to stay out, so that every total is worked out again and says so */
  const joined = (list, more, lost) => (more.length || lost.length ? list.concat(more) : list);
  dash.join('transactions', { inputs: [...NEEDS, 'b_debts'], fn: (list, a, b, c) => { const x = all(a, b, c); if (!x.spending.length && !x.lost.length) return list; const off = new Set([...paid(x)].map((m) => m.row)); return joined(list, x.spending.filter((t) => !off.has(t.row)), x.lost); } });
  dash.join('income', { inputs: NEEDS, fn: (list, a, b, c) => joined(list, all(a, b, c).income, all(a, b, c).lost) });
  dash.join('bank', { inputs: NEEDS, fn: (list, a, b, c) => joined(list, all(a, b, c).moves, []) });
  const now = () => { const d = NEEDS.map((id) => dash.data(id)); return d.every((x) => x.status === 'ok') ? all(...d.map((x) => x.data)) : NONE; };
  window.mnCashIssues = () => now().issues;
  window.mnCashLost = () => now().lost;
})();
