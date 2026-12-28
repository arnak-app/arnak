/* Arnak · the tabs of the investment book, for the page. Only with ARNAK_ME.book: without it none of them is read and every figure is what it was.
   Reading: core/records.js. Rates: core/money.js. The maths: core/book.js, core/returns.js. */
(function () {
  'use strict';
  const M = window.ArnakMoney, R = window.ArnakRecords, B = window.ArnakBook, read = () => ({ decimal: window.ArnakText.read.decimal, order: window.ArnakText.read.order });
  const raw = (id, description) => dash.loader(id, { description, fn: ({ answer }) => ({ columns: [], rows: window.mnValues(answer) }) });
  raw('b_accounts', 'The Accounts tab: one row for each account, with its own currency.'); raw('b_activity', 'The Activity tab: every purchase, sale, dividend, fee and transfer.'); raw('b_positions', 'The Positions tab: holdings at a date, for accounts without a history.');
  raw('b_securities', 'The Securities tab: name, currency and price of each security.'); raw('b_rates', 'The Rates tab: exchange rates by day.'); raw('b_prices', 'The Prices tab: closing prices by day.'); raw('b_imports', 'The Imports tab: one row for each file that was imported.'); raw('b_debts', 'The Debts tab: loans, mortgages and card balances.');
  dash.join('b_accounts', { inputs: ['b_activity', 'b_positions'], soft: ['b_activity', 'b_positions'], fn: R.awake });
  const rates = (rows) => M.book(R.rates(rows, read()).rows);

  /* tabs → their rows, read. as: how the cells are written, when that isn't how the Sheet is */
  /* Activity as rows, kept as long as the two tabs are the same answers: the book and the bank's list of moves both need it */
  let last = null; const movements = (values, accs, l) => { const o = read(), how = o.decimal + o.order; if (!last || last.values !== values || last.accs !== accs || last.how !== how) last = { values, accs, how, r: R.activity(values, l, o) }; return last.r; };
  window.mnMovements = movements;
  const NAMES = ['Accounts', 'Activity', 'Positions', 'Securities', 'Rates', 'Prices'], same = (a, b) => R.key(a) === R.key(b), parse = (t, as, accs) => { const o = as || read(), a = R.accounts(t.Accounts || [], o), l = accs || a.rows; const x = as || accs ? R.activity(t.Activity || [], l, o) : movements(t.Activity || [], t.Accounts, l), p = R.positions(t.Positions || [], l, o), s = R.securities(t.Securities || [], o), units = [], r = R.rates(t.Rates || [], o); for (const w of r.wrong) units.push({ why: 'rate_run', what: w.pair }); for (const w of r.apart) units.push({ why: 'rate_apart', what: w }); return { a, x, p, s, r, prices: R.prices(t.Prices || [], o, { securities: s.rows, activity: x.rows, positions: p.rows, issues: units }), units }; };
  /* half: accounts whose file came in only partly */
  const input = (q, base = window.ArnakText.currency) => ({ accounts: q.a.rows.filter((k) => k.open && !['ledger', 'bank', 'investments'].includes(k.detail)), activity: q.x.rows, positions: q.p.rows, securities: q.s.rows, prices: q.prices, rates: M.book(q.r.rows), base, day: $today(), today: $today() });
  /* a row left out of an account's newest list: its total is without that holding, and says so, here and on the Investments page */
  const left = (q, out) => { for (const i of q.p.issues) { const o = i.id && out.accounts.find((k) => k.id === i.id && k.detail === 'positions'); if (!o || (i.date && q.p.rows.some((p) => p.account === i.id && p.date > i.date))) continue; const n = i.about || o.name; if (!o.missing.includes(n) && !o.doubt.includes(n)) o.doubt.push(n); } return out; };
  function book(q, half) {
    const a = q.a.rows, D = input(q), own = D.accounts;          // the Ledger's account, the bank account and the rows of Investments are worked out from their own tabs, as always
    const out = B.build(D);
    if (q.units.length) out.issues.push(...q.units);
    left(q, out);
    return { ...out, bank: a.some((k) => k.open && k.detail === 'bank'), list: !a.length || a.some((k) => k.open), names: a.flatMap((k) => [k.id, k.name]), follow: a.filter((k) => k.open && k.detail === 'investments').map((k) => k.name), ...(a.some((k) => k.open && k.detail === 'investments' && k.group === 'retirement') ? { retire: a.filter((k) => k.open && k.detail === 'investments' && k.group === 'retirement').map((k) => k.name) } : {}), half: own.filter((k) => half.has(k.id)).map((k) => k.id), left: ['a', 'x', 'p', 's', 'r'].flatMap((k) => q[k].issues) };
  }
  const halves = (t) => new Set(window.ArnakImportPlan.history(t, read()).filter((h) => h.state === 'part').flatMap((h) => h.account.split(', ')));

  dash.calc('book', {
    inputs: ['b_accounts', 'b_activity', 'b_positions', 'b_securities', 'b_rates', 'b_prices', 'b_imports'], pure: 'day',
    title: 'The investment book',
    description: 'Every account of the Accounts tab with its holdings, cash, cost and gains, worked out from the Activity and Positions tabs in the currency of the Sheet, and the rows that could not be counted. Empty when there is no Accounts tab.',
    fn: (Accounts, Activity, Positions, Securities, Rates, Prices, Imports) => {
      if (![Accounts, Activity, Positions].some((t) => t.length > 1)) return [];          // no tabs yet, or only their headings before the first import
      return [book(parse({ Accounts, Activity, Positions, Securities, Rates, Prices }), halves({ Imports, Activity, Positions }))];
    },
  });
  /* returns per account and together, in any base currency and for any period, beside the funds of the owner's country (ARNAK_ME.compareFunds: the owner's own list). o: { base, from, to }
     An account whose figures come from another tab isn't in the total: it is named in without */
  const returns = (t, o = {}) => {
    const q = parse(t), D = { ...input(q, o.base), half: [...halves(t)] }, T = window.ArnakReturns, { P, ...r } = T.all(D, o), else_ = q.a.rows.filter((k) => k.open && k.group !== 'bank' && ['ledger', 'investments'].includes(k.detail)).map((k) => ({ id: k.id, name: k.name, why: 'elsewhere' }));
    const lost = q.x.issues.length + q.a.issues.length, me = window.ARNAK_ME, rate = (me.compare || {}).taxRate, tax = typeof rate === 'number' ? rate : window.ArnakText.country === 'IL' ? window.ArnakPerfModel.TAX : null;
    return { ...r, without: [...r.without, ...else_], total: { ...r.total, partial: r.total.partial || !!else_.length || lost > 0 }, funds: window.ArnakFunds.forOwner(window.ArnakText.country, window.ArnakText.currency, me.compareFunds).map((f) => T.against(P, r.total, f, tax)) };
  };
  const TABS = ['b_accounts', 'b_activity', 'b_positions', 'b_securities', 'b_rates', 'b_prices', 'b_imports'], tabs = ([Accounts, Activity, Positions, Securities, Rates, Prices, Imports]) => ({ Accounts, Activity, Positions, Securities, Rates, Prices, Imports });
  dash.calc('returns', {
    inputs: TABS, pure: 'day',
    title: 'Returns of the investment book',
    description: 'For each account with movements and for all of them together, since the first movement: what the investments returned (pct, also per year, and split into price and exchange rate), what the owner\'s own money earned (owner), the gain in money, and the same money in the comparison funds of the country. why says what is missing.',
    fn: (...t) => (t[1].length > 1 ? [returns(tabs(t))] : []),
  });
  window.mnReturns = (o) => { const d = TABS.map((id) => dash.data(id)); return d.every((x) => x.status === 'ok') && d[1].data.length > 1 ? returns(tabs(d.map((x) => x.data)), o) : null; };
  /* everything the investment screens draw, in one base currency: the book of today, the returns of each time range and the funds. Worked out once, until the data, the day or the currency changes */
  let seen = null; const back = (day, n) => { const [y, m, d] = day.split('-').map(Number), k = y * 12 + m - 1 - n, last = new Date(Date.UTC(Math.floor(k / 12), k % 12 + 1, 0)).getUTCDate(); return new Date(Date.UTC(Math.floor(k / 12), k % 12, Math.min(d, last))).toISOString().slice(0, 10); };
  /* five days of trading back: the sixth price day from the end. Where prices are rare (one a month), a week, and the return itself says if it isn't covered */
  const five = (prices, day) => { const ago = (n) => new Date(Date.parse(day + 'T00:00:00Z') - n * 864e5).toISOString().slice(0, 10), l = [...new Set(Object.values(prices).flatMap((p) => p.slice(-20).map((x) => x[0])))].filter((d) => d <= day).sort(), d = l[l.length - 6]; return d && d >= ago(14) ? d : ago(7); };
  window.mnBookView = (base = window.ArnakText.currency) => {
    if (!window.ARNAK_ME.book) return null; const d = TABS.map((id) => dash.data(id)); if (d.some((x) => x.status !== 'ok') || (d[1].data.length < 2 && d[2].data.length < 2)) return null; const l = d.map((x) => x.data), day = $today(), S = seen && seen.day === day && l.every((x, i) => x === seen.l[i]) ? seen : (seen = { l, day, by: {} }); if (S.by[base]) return S.by[base];
    const T = window.ArnakReturns, t = tabs(l), q = parse(t), STARTS = { '5d': five(q.prices, day), '1m': back(day, 1), '6m': back(day, 6), ytd: +day.slice(0, 4) - 1 + '-12-31', '1y': back(day, 12), all: '' }, P = T.prepare({ ...input(q, base), half: [...halves(t)], marks: Object.values(STARTS) }), memo = {}, me = window.ARNAK_ME, rate = (me.compare || {}).taxRate, tax = typeof rate === 'number' ? rate : window.ArnakText.country === 'IL' ? window.ArnakPerfModel.TAX : null, keep = (k, f) => (k in memo ? memo[k] : (memo[k] = f()));
    const range = (k) => keep(k, () => T.sum(P, { from: STARTS[k] })), one = (k, id) => (id ? range(k).accounts.find((a) => a.id === id) || null : range(k).total);
    return (S.by[base] = { base, day, STARTS, book: left(q, P.book), moves: P.book.trace.settled, prices: P.book.trace.prices, onOneScale: P.onOneScale, securities: q.s.rows, listed: q.a.rows, rate: (c) => P.rate(c, day), rateOn: (c, d) => P.rate(c, d), range, one, personal: (k, id) => keep('own' + k + id, () => T.personal(one(k, id))), fund: (k, id, f) => keep(['f', k, id, f.symbol, f.currency, f.dividends].join('|'), () => T.against(P, one(k, id), f, tax)) });
  };
  /* every currency of the accounts, their rows and the debts that isn't the Sheet's own, and the days a rate is needed for: each day with a movement, and today where something is still held or owed. Also without investments: a foreign card or bank account needs a rate too.
     .known(a, b, day): the rate between the two for that day, or null */
  let abroad = null;
  window.mnForeign = () => {
    if (!window.ARNAK_ME.book) return []; const all = [...TABS.map((id) => dash.data(id)), dash.data('b_debts')], home = window.ArnakText.currency, day = $today(), mark = [...all.map((x) => x.data), ...all.map((x) => x.status), home, day]; if (abroad && abroad.mark.every((x, i) => x === mark[i])) return abroad.out; const debt = all.pop(); if (all.some((x) => x.status !== 'ok')) return [];
    const q = parse(tabs(all.map((x) => x.data))), rates = M.book(q.r.rows), by = new Map(), need = (c, on) => { const k = M.code(c); if (M.isCode(k) && k !== home) { if (!by.has(k)) by.set(k, new Set()); by.get(k).add(on && on < day ? on : day); } }, there = new Map(q.a.rows.filter((a) => !['ledger', 'bank', 'investments'].includes(a.detail)).map((a) => [a.id, a.open]));
    for (const a of q.a.rows) if (a.open && a.detail === 'value') need(a.currency); for (const p of q.p.rows) if (there.get(p.account)) need(p.currency); for (const r of q.x.rows) if (there.has(r.account) && r.type !== 'cancel') { need(r.currency, r.date); if (there.get(r.account)) need(r.currency); } if (debt.status === 'ok') for (const x of R.debts(debt.data, read()).rows) if (x.open !== false) need(x.currency);
    const known = (a, b, d) => M.rate(rates, a, b, d), out = [...by].map(([currency, set]) => { const days = [...set].sort(); return { currency, days, ready: days.every((d) => known(currency, home, d)) }; }); out.known = known; abroad = { mark, out }; return out;
  };
  dash.calc('debts', {
    inputs: ['b_debts', 'b_rates', 'transactions', 'bank', 'book'],
    title: 'What is owed',
    description: 'Loans, mortgages and card balances of the Debts tab, in the currency of the Sheet. A card with its card numbers is brought up to date from the purchases and bill payments since its balance date. stale: there was a payment that can\'t be taken off with certainty. A card that is also an account of the Accounts tab, by its last 4 digits, is owed once: the account counts, because its statements do. twice: the two have the same name and no number says that they are one card.',
    fn: (rows, rts, transactions, bank, book) => { const d = R.debts(rows, read()), own = ((book[0] || {}).accounts || []).filter((a) => window.ArnakImportCash.isCard(a) && a.value != null), last4 = (a) => (/(\d{4})\D*$/.exec(a.name) || [])[1] || '', plain = (s) => String(s).replace(/\d{4}\D*$/, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().toLowerCase(), has = (n) => own.some((a) => last4(a) === n), mine = d.rows.filter((x) => !(x.card && x.cards.length && x.cards.every(has))), twice = new Set(mine.filter((x) => x.card && (x.cards.some(has) || own.some((a) => plain(a.name) === plain(x.name) && !(last4(a) && x.cards.length)))).map((x) => x.id)); return B.owed({ debts: mine, purchases: transactions, moves: bank, sheet: window.ArnakText.currency, rates: rates(rts), base: window.ArnakText.currency, day: $today(), cardBill: (w) => window.ArnakAccounts.cardBill(w, window.ARNAK_ME), which: window.mnBillFor }).map((x) => (twice.has(x.id) ? { ...x, twice: true } : x)); },
  });

  /* which figure counts for an account of the Investments tab: its own row there, or the account of the book that took its place.
     The one with movements takes over only when it can be valued completely. Until then the balance the owner had stays, with its date, and the total is marked partial: an account is never half, never gone and never twice.
     → { rows: the rows of Investments that count, hide: accounts of the book that don't count yet, gone: names nobody has a value for } */
  window.mnBookMeets = (rows, k) => {
    const out = [], hide = new Set(), told = new Set(), has = (l, n) => l.some((x) => same(x, n)), empty = (r) => ({ ...r, value: null, cost: null });
    for (const r of rows) {
      if (!has(k.follow, r.account)) { if (!has(k.names, r.account)) out.push(k.list ? empty(r) : r); continue; }      // the Accounts tab is the list: a row it doesn't have is said to be missing, never added a second time
      const a = k.accounts.find((x) => same(x.name, r.account)); if (!a) { out.push(r); continue; } if (a.value != null && !a.missing.length && !k.half.includes(a.id)) continue;
      hide.add(a.id); out.push({ ...r, instead: a.id, gone: told.has(a.id) || r.value == null ? [] : [$t('data.oldDebt', { x: a.name, date: window.MN.dayHe(r.updated) })] }); told.add(a.id);
    }
    return { rows: out, hide, gone: k.follow.filter((n) => !rows.some((r) => same(r.account, n)) && !k.accounts.some((x) => same(x.name, n))) };
  };

  /* what an import will do to the net worth, before it is confirmed: the same calculation as the Summary's, over the Sheet with the new rows in it.
     → { before, after: { total, complete, missing }, accounts: [{ name, before, after }] }, or null while something couldn't be read */
  window.mnBookImpact = (plan, tabs) => {
    const got = (id) => { const d = dash.data(id); return d.status === 'ok' ? d.data : null; }, [now, was, pf, bank, debts, Rates, Prices] = ['worth', 'holdings', 'portfolio', 'bank_now', 'debts', 'b_rates', 'b_prices'].map(got); if (![now, was, pf, bank, debts].every(Boolean)) return null;
    const plain = { decimal: '.', order: 'YMD' }, add = {}; for (const t of NAMES) if (plan.write[t]) add[t] = [window.ArnakImportPlan.heads(t, plan.kind), ...plan.write[t].map((r) => r.map((c) => String(c == null ? '' : c).replace(/^'/, '')))];
    const all = [tabs, add].map((t, i) => R.accounts(t.Accounts || [], i ? plain : read()).rows).flat(), a = parse({ ...tabs, Rates: Rates || [], Prices: Prices || [] }, null, all), b = parse(add, plain, all), q = Object.fromEntries(['a', 'x', 'p', 's', 'r'].map((k) => [k, { rows: a[k].rows.concat(b[k].rows), issues: [] }]));
    if (plan.kind === 'positions') { const last = {}; for (const p of q.p.rows) if (!(last[p.account] >= p.date)) last[p.account] = p.date; q.p.rows = q.p.rows.filter((p) => p.date === last[p.account]); }
    const half = halves(tabs); for (const x of plan.accounts) half.delete(x.id); const next = window.mnHoldings(window.mnInvestments(tabs.Investments || []), pf, bank, [book({ ...q, prices: a.prices, units: a.units }, half)]), t = window.mnTally(next, debts);
    const written = new Map(window.ArnakAccounts.describe(window.mnInvestments(tabs.Investments || []), window.ARNAK_ME).map((r) => [r.name, r.account])), called = (x) => written.get(x.name) || x.name;          // some funds are shown under a nicer name
    const names = [], list = (l, n) => { const m = l.filter((x) => x.kind !== 'main' && x.key !== 'bank' && same(called(x), n)); return m.length && m.some((x) => x.value != null) ? m.reduce((s, x) => s + (x.value || 0), 0) : null; }; for (const x of [...next, ...was]) if (x.kind !== 'main' && x.key !== 'bank' && !names.some((n) => same(n, called(x)))) names.push(called(x));
    return { before: { total: now[0].total, complete: now[0].complete }, after: { total: t.total, complete: !t.missing.length, missing: t.missing }, accounts: names.map((n) => ({ name: n, before: list(was, n), after: list(next, n) })) };
  };

  /* the accounts as rows of the holdings list */
  /* a card's debt is the one of its last statement. A bill paid from the bank since then is taken off (mnCardPaid), so that the same money doesn't leave twice */
  window.mnBookRows = (book) => { const same = new Set(book.length ? window.ArnakFirst.twice(book[0].accounts).map(([a]) => a.id) : []), owed = book.length ? R.debts(((x) => (x.status === 'ok' ? x.data : []))(dash.data('b_debts')), read()).rows : [], newer = (a, sum) => { const n = (/(\d{4})\D*$/.exec(a.name) || [])[1], at = a.moved || a.at; return !!n && a.value != null && window.ArnakImportCash.isCard(a) && owed.some((d) => d.card && d.balance != null && d.cards.length === 1 && d.cards[0] === n && d.date > at && Math.abs(d.balance + a.value) > 0.005 && Math.abs(d.balance + a.value + sum) > 0.005); }; return book.length ? book[0].accounts.map((a) => [a, window.mnCardPaid(a, book[0].accounts)]).map(([a, paid]) => ({ key: a.id, name: a.name, sub: a.institution, type: a.type, kind: { bank: 'bank', retirement: 'pension' }[a.group] || 'invest', price: null, cur: '', day: null, value: paid.sum ? M.cents(a.value + paid.sum) : a.value, cost: a.costMissing.length ? null : a.cost, pl: a.costMissing.length || a.value == null ? null : a.gain, pl_pct: !a.costMissing.length && a.cost ? a.gain / a.cost : null, yearly: null, excellence: false, gone: [...a.missing.filter((m) => m !== a.name).map((m) => a.name + ' · ' + m), ...a.doubt.map((m) => a.name + (m ? ' · ' + m : '')), ...a.stale.map((m) => $t('data.oldPrice', { x: a.name + ' · ' + m.symbol, date: window.MN.dayHe(m.at) })), ...(paid.unsure || newer(a, paid.sum) ? [$t('data.oldDebt', { x: a.name, date: window.MN.dayHe(a.moved > $today() ? $today() : a.moved) })] : []), ...(same.has(a.id) ? [$t('data.maybeTwice', { x: a.name })] : [])] })) : []; };
  /* bank rows that are not spending: money moved into the owner's accounts, and payments of a card whose purchases are counted one by one */
  window.mnBookMoves = (bank) => {
    const out = new Set(); if (!window.ARNAK_ME.book) return out; const D = (id) => { const d = dash.data(id); return d.status === 'ok' ? d.data : []; }, day = (b) => String(b.date).slice(0, 10), gone = bank.filter((b) => /^out$/i.test(b.dir) && b.amount > 0);
    for (const c of R.debts(D('b_debts'), read()).rows) if (c.card && c.cards.length) for (const b of gone) if (c.words.some((w) => (b.what + ' ' + b.note).toLowerCase().includes(w.toLowerCase()))) out.add(b);
    /* by what the owner wrote in the link, never by an amount that happens to be equal: the bank line must also name the account or its institution */
    const tab = D('b_accounts'), list = R.accounts(tab, read()).rows, by = new Map(list.map((a) => [a.id, a])), sheet = window.ArnakText.currency;
    for (const f of movements(D('b_activity'), tab, list).rows) {
      if (f.type !== 'deposit' || f.currency !== sheet) continue; const a = by.get(f.account), names = [a.institution, a.name.split('·')[0], a.id].map((n) => n.trim().toLowerCase()).filter((n) => n.length > 2);
      const c = gone.filter((b) => !out.has(b) && Math.abs(b.amount - f.amount) < 0.005 && Math.abs(M.days(day(b), f.date)) <= 7 && names.some((n) => (b.what + ' ' + b.note).toLowerCase().includes(n))); if (c.length) out.add(c[0]);
    }
    return out;
  };
  const WORDS = { half_transfer: 'data.book_half_transfer', half_exchange: 'data.book_half_exchange', oversold: 'data.book_oversold', split_of_nothing: 'data.book_split_of_nothing', cancel_alone: 'data.book_cancel_alone', cancel_unsure: 'data.book_cancel_unsure', two_markets: 'data.book_two_markets', price_before_split: 'data.book_price_before_split', split_missing: 'data.book_split_missing', maybe_repeated: 'data.book_maybe_repeated', balance_gap: 'data.book_balance_gap', maybe_linked: 'data.book_maybe_linked', differs: 'data.book_differs', price_unit: 'data.book_price_unit', price_run: 'data.book_price_run', rate_run: 'data.book_rate_run', rate_apart: 'data.book_rate_apart', value_differs: 'data.book_value_differs', cash_below: 'data.book_cash_below', price_per_100: 'data.book_price_per_100' };
  /* what the owner should look at: rows left out, and things that don't fit */
  window.mnBookIssues = () => {
    if (!window.ARNAK_ME.book) return []; const d = dash.data('book'), k = d.status === 'ok' && d.data[0], q = dash.data('b_debts'), left = [...(k ? k.left : []), ...(q.status === 'ok' ? R.debts(q.data, read()).issues : [])], out = [], tabs = {};
    for (const i of left) (tabs[i.tab] ??= []).push(i.row); for (const t in tabs) out.push({ tab: t, rows: tabs[t] }); if (k) for (const why in WORDS) { const l = k.issues.filter((i) => i.why === why); if (l.length) out.push({ why, text: WORDS[why], rows: l.map((i) => i.row || i.what), n: l.length }); }
    out.push(...window.mnCashIssues());
    /* an import that stopped halfway, and rows of a file that never came in. Reading the same file again without a gap settles it */
    const rows = (id) => { const x = dash.data(id); return x.status === 'ok' ? x.data : []; }, list = rows('b_imports').length ? window.ArnakImportPlan.history({ Imports: rows('b_imports'), Activity: rows('b_activity'), Positions: rows('b_positions') }, read()) : [];
    /* the same document: by its signature, or, when one of the two has none or they were made in two ways, by name, kind and account, with periods that overlap. One shared day is not enough: a line of the 5th can end one statement and begin the next. Another document never settles it, also not next month's file with the same name */
    const drive = (x) => /^drive:/.test(x.signature), apart = (a, b) => !!(a.to && b.from && (a.to < b.from || (a.to === b.from && a.from !== a.to && b.from !== b.to))), same = (x, h) => (x.signature && h.signature && drive(x) === drive(h) ? x.signature === h.signature && (!drive(h) || x.account === h.account) : !!h.file && h.file !== '—' && x.file === h.file && x.kind === h.kind && x.account === h.account && !apart(x, h) && !apart(h, x));
    list.forEach((h, i) => { if (h.state === 'part') out.push({ why: 'import_part', text: 'data.import_part', rows: [h.file], n: h.rows - h.live - h.cancelled, tab2: 'Imports' }); else if (h.state === 'done' && h.left && !list.slice(0, i).some((x) => same(x, h) && x.state === 'done' && !x.left)) out.push({ why: 'import_left', text: 'data.import_left', rows: [h.file], n: h.left, tab2: 'Imports' }); });
    return out;
  };
})();
