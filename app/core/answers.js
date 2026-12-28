/* Arnak · the figures of the app as short tables an AI can read a part of. Every figure comes from the app's own calculations (dash, mnFlows, mnReturns); here they are only laid out.
   Returns { tabs: { name: rows }, counted: {...} }. An unknown figure is the word "unknown", never 0 and never empty. */
function arnakAnswers_(answers, absent) {
  var A = window.ArnakData, k, D = function (id) { var d = dash.data(id); if (d.status !== 'ok') throw new Error(id + ': ' + d.status + ' ' + (d.message || '')); return d.data; };
  for (k in A.sources) { if (answers[k]) A.answers[k] = { values: answers[k] }; else A.errors[k] = 'no_tab'; }
  window.MN = Object.assign(window.MN || {}, { bankName: function () { return window.ARNAK_ME.bankName || 'Bank'; }, dayHe: function (d) { return d; } });
  dash.setParams({});
  var U = 'unknown', r2 = function (v) { return v == null || !isFinite(v) ? U : Math.round(v * 100) / 100; }, pc = function (v) { return v == null || !isFinite(v) ? U : Math.round(v * 1e4) / 100 + '%'; };
  var today = $today(), cur = window.ArnakText.currency, tx = D('transactions'), inc = D('income'), bank = D('bank'), F = window.mnFlows(tx, inc, bank), worth = D('worth')[0], holds = D('holdings'), bk = D('book')[0] || null;
  var age = function (d) { return d ? Math.round((Date.parse(today) - Date.parse(String(d).slice(0, 10))) / 864e5) : null; }, newest = function (l) { return l.reduce(function (m, r) { var d = String(r.date).slice(0, 10); return d > m && d <= today ? d : m; }, ''); };

  /* rows that can't be read (an amount in another currency, a broken date): never counted as 0, and said wherever they would have counted */
  var lost = []; [['Transactions', 'transactions', 'out'], ['Bank', 'bank', 'out'], ['Income', 'income', 'in']].forEach(function (x) { ((window.mnUnread || {})[x[0]] || []).forEach(function (n) { var r = (answers[x[1]] || [])[n - 1] || [], d = String(window.mnDay(r[0]) || '').slice(0, 10); lost.push({ tab: x[0], row: n, way: x[2], date: d, text: r.filter(function (c) { return c !== '' && c != null; }).slice(0, 4).join(' ') }); }); });
  var short = function (way, p) { var n = lost.filter(function (l) { return (!way || l.way === way) && !l.date; }).length + window.mnLost('spending').concat(window.mnLost('income')).filter(function (x) { return x.why === 'unread' && !x.about && (!way || (way === 'in') === (x.kind === 'income')) && x.date.slice(0, p.length) === p; }).length; return n ? 'PARTIAL, without ' + n + (n === 1 ? ' row' : ' rows') + ' that can\'t be read or are unclear; ' : ''; };

  /* payments whose day has no exchange rate, and paid card bills whose purchases were never added: in no total */
  var out = window.mnLost('spending').concat(window.mnLost('income')).filter(function (x) { return x.why !== 'unread'; }), open = window.mnBillsOpen(), many = function (n, one, more) { return n + (n === 1 ? one : more); };
  var gone = function (way, p) { var l = out.filter(function (x) { return (!way || (way === 'in') === (x.kind === 'income')) && x.date.slice(0, p.length) === p; }), n = l.filter(function (x) { return x.why !== 'bill'; }).length, b = l.filter(function (x) { return x.why === 'bill'; }).map(function (x) { return x.id; }).filter(function (x, i, a) { return a.indexOf(x) === i; }).length; return (n ? 'PARTIAL, without ' + many(n, ' payment', ' payments') + ' without an exchange rate; ' : '') + (b ? 'PARTIAL, ' + many(b, ' card bill was', ' card bills were') + ' paid but the purchases of that card were never added; ' : ''); };
  var said = short; short = function (way, p) { return said(way, p) + gone(way, p); };

  /* every line that counts as spending, in order of date */
  var lines = F.cards.map(function (t) { return [t.date.slice(0, 10), t.merchant, t.what, t.amount, t.category || 'Other', t.card ? 'card ' + t.card : '', t.flag]; })
    .concat(F.direct.map(function (b) { return [String(b.date).slice(0, 10), b.what, b.note, b.amount, 'Straight from the bank', 'bank', '']; })).sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; });
  var P = [['Date', 'Paid to', 'What', 'Amount', 'Category', 'Paid by', 'Note']].concat(lines), at = {};
  lines.forEach(function (l, i) { var m = l[0].slice(0, 7); (at[m] = at[m] || [i + 2, 0])[1] = i + 2; });

  /* months: the app's own monthly figures, a year at a time */
  var months = Object.keys(at).concat(inc.map(function (r) { return r.date.slice(0, 7); })).filter(function (m, i, l) { return l.indexOf(m) === i && m <= today.slice(0, 7); }).sort(), cash = {}, last = months[months.length - 1];
  for (var m = last; m && months.length && m >= months[0]; m = window.MNH.shift(m, -12)) { dash.setParams({ month: m }); D('cash').forEach(function (r) { cash[r.month] = r; }); }
  dash.setParams({});
  var cats = lines.reduce(function (s, l) { s[l[4]] = (s[l[4]] || 0) + l[3]; return s; }, {}), names = Object.keys(cats).sort(function (a, b) { return cats[b] - cats[a]; });
  var M = [['Month', 'Income', 'Spending', 'Saved', 'Whole month?', 'Its lines'].concat(names)].concat(months.slice().reverse().map(function (m) {
    var c = cash[m], by = {}; lines.forEach(function (l) { if (l[0].slice(0, 7) === m) by[l[4]] = (by[l[4]] || 0) + l[3]; });
    var left = window.mnLeft(c, F.income(m)); return [m, c.income || left.why !== 'none' ? r2(c.missing_in && !c.income ? null : c.income) : U, r2((c.missing_out || c.unspent) && !c.expense ? null : c.expense), r2(left.v), short('', m) + (c.unspent ? 'NOTHING RECORDED YET; ' : c.spent_until ? 'PARTIAL, an account was added only up to ' + c.spent_until + '; ' : '') + (left.why === 'none' ? 'NO INCOME RECORDED: saved is only the spending, as a loss; ' : left.why === 'part' ? 'PARTIAL, income recorded for a part of the month; ' : '') + (m === today.slice(0, 7) ? 'no, up to ' + today : 'yes'), at[m] ? 'AskLines!A' + at[m][0] + ':G' + at[m][1] : 'none'].concat(names.map(function (n) { return r2(by[n] || 0); }));
  }));

  /* who was paid, over all months */
  var who = {}; lines.forEach(function (l) { var k = l[1] + '|' + l[4], o = who[k] = who[k] || { name: l[1], n: 0, sum: 0, first: l[0], cat: l[4], list: [] }; o.n++; o.sum += l[3]; o.last = l[0]; o.list.push([l[0], l[3]]); });
  var W = Object.keys(who).map(function (k) { return who[k]; }).sort(function (a, b) { return b.sum - a.sum; }), year = today.slice(0, 4);
  var S = [['Paid to', 'Category', 'Times', 'Total', 'This year', 'First', 'Last']].concat(W.map(function (o) { return [o.name, o.cat, o.n, r2(o.sum), r2(o.list.reduce(function (s, x) { return s + (x[0].slice(0, 4) === year ? x[1] : 0); }, 0)), o.first, o.last]; }));

  /* trips: only what the owner put under Travel or marked as a trip. Meals and fares of those days may be missing here: they are in the month's lines */
  var T = [['Date', 'Paid to', 'What', 'Amount', 'Category', 'Paid by', 'Note']].concat(lines.filter(function (l) { return l[4] === 'Travel' || /\btrip\b|טיול|נסיעה/i.test(l[6]); }));

  /* what repeats: the owner's list of subscriptions, and payments made once a month in at least three of the last four months */
  var same = function (a, b) { return String(a).trim().toLowerCase() === String(b).trim().toLowerCase(); }, subs = D('subscriptions'), R = [['What', 'Kind', 'A month', 'A year', 'Status', 'Next or last date', 'Price before', 'Price now', 'Price changed']], four = [0, -1, -2, -3].map(function (k) { return window.MNH.shift(today.slice(0, 7), k); }), reg = [];
  subs.forEach(function (s) {
    var mine = W.filter(function (w) { return same(w.name, s.service); }), o = mine.filter(function (w) { return w.list[w.n - 1][1] === s.price; })[0] || mine.sort(function (a, b) { return b.n - a.n; })[0], ch = ['', '', 'no purchases found'];
    if (o) { var i = o.list.length - 1; while (i > 0 && o.list[i - 1][1] === o.list[i][1]) i--; ch = i > 0 ? [o.list[i - 1][1], o.list[i][1], (o.list[i][1] > o.list[i - 1][1] ? 'up on ' : 'down on ') + o.list[i][0]] : ['', o.list[0][1], 'no']; }
    reg.push([s.service, 'subscription', r2(s.per_month), s.per_month == null ? U : r2(s.per_month * 12), s.status || U, s.next_renewal || (o ? o.last : '')].concat(ch));
  });
  W.forEach(function (o) {
    if (subs.some(function (s) { return same(o.name, s.service); })) return;                       // a day pass at a gym that is a subscription isn't a second payment
    var by = {}; o.list.forEach(function (x) { var m = x[0].slice(0, 7); if (four.indexOf(m) >= 0) (by[m] = by[m] || []).push(x[1]); });
    var ms = Object.keys(by), v = ms.map(function (m) { return by[m][0]; }); if (ms.length < 3 || ms.some(function (m) { return by[m].length > 1; }) || Math.max.apply(null, v) > 2.5 * Math.min.apply(null, v)) return;
    var from = window.MNH.shift(today.slice(0, 7), -12), y = o.list.filter(function (x) { return x[0].slice(0, 7) > from; }), sum = y.reduce(function (s, x) { return s + x[1]; }, 0), i = o.list.length - 1; while (i > 0 && o.list[i - 1][1] === o.list[i][1]) i--; var steady = v.every(function (x) { return x === v[0]; });
    reg.push([o.name, o.cat === 'Straight from the bank' ? 'bank payment' : 'monthly purchase', r2(steady ? o.list[o.list.length - 1][1] : sum / y.length), r2(sum), 'paid ' + y.length + ' times in 12 months', o.last].concat(steady ? (i > 0 ? [o.list[i - 1][1], o.list[i][1], (o.list[i][1] > o.list[i - 1][1] ? 'up on ' : 'down on ') + o.list[i][0]] : ['', o.list[i][1], 'no']) : ['', o.list[o.list.length - 1][1], 'varies']));
  });
  reg.sort(function (a, b) { return (a[4] === 'Ended') - (b[4] === 'Ended') || (b[3] === U ? 0 : b[3]) - (a[3] === U ? 0 : a[3]); }); R = R.concat(reg); D('insurance').forEach(function (r) { R.push([r.policy, 'insurance policy (may be inside a payment above)', r2(r.per_month), r.per_month == null ? U : r2(r.per_month * 12), 'updated ' + (r.updated || U), '', '', '', '']); });

  /* investments: what is held, and returns split into price and exchange rate */
  var I = [['HELD NOW, in ' + cur], ['Account', 'Holding', 'Kind', 'Currency', 'Value', 'Share of investments', 'Price of', 'Gain', 'Of it exchange rate']], own = bk ? bk.accounts.filter(function (a) { return a.group !== 'bank'; }) : [], all = own.reduce(function (s, a) { return s + (a.value || 0); }, 0), by = { kind: {}, currency: {} }, add = function (g, k, v) { by[g][k] = (by[g][k] || 0) + v; }, dates = [];
  own.forEach(function (a) {
    if (!a.holdings.length && !a.cash.length) { I.push([a.name, 'whole account', a.type || U, a.currency, r2(a.value), a.value == null ? U : pc(a.value / all), a.at || U, U, U]); if (a.value != null) { add('kind', 'Not broken down (' + a.name + ')', a.value); add('currency', a.currency, a.value); } }
    a.holdings.forEach(function (h) { I.push([a.name, h.symbol + ' · ' + h.name, h.type || U, h.currency, r2(h.valueBase), h.valueBase == null ? U : pc(h.valueBase / all), h.priceAt || U, r2(h.gainBase), r2(h.gainFx)]); if (h.valueBase != null) { add('kind', h.type || U, h.valueBase); add('currency', h.currency, h.valueBase); } if (h.priceAt) dates.push(h.priceAt); });
    a.cash.forEach(function (c) { I.push([a.name, 'cash', 'Cash', c.currency, r2(c.base), c.base == null ? U : pc(c.base / all), '', '', '']); if (c.base != null) { add('kind', 'Cash', c.base); add('currency', c.currency, c.base); } });
  });
  var noValue = own.filter(function (a) { return a.missing.length || a.doubt.length; }).map(function (a) { return a.name; });
  I.push(['TOTAL', noValue.length ? 'without: ' + noValue.join(', ') : 'complete', '', cur, r2(own.some(function (a) { return a.value != null; }) ? all : null), '', '', '', '']);
  [['kind', 'BY KIND'], ['currency', 'BY CURRENCY']].forEach(function (g) { I.push([g[1]]); Object.keys(by[g[0]]).sort(function (a, b) { return by[g[0]][b] - by[g[0]][a]; }).forEach(function (k) { I.push([k, '', '', '', r2(by[g[0]][k]), pc(by[g[0]][k] / all)]); }); });
  var held = I.length; I.push(['RETURNS, in ' + cur + '. Return = what the investments did, without the effect of money put in'], ['Account', 'From', 'To', 'Return', 'Of it prices', 'Of it exchange rates', 'Gain', 'Of it prices', 'Of it exchange rates', 'Put in', 'Remark']);
  var day = function (n) { return new Date(Date.parse(today) - n * 864e5).toISOString().slice(0, 10); };
  [['This year', (Number(year) - 1) + '-12-31'], ['Last 12 months', day(365)], ['Last 3 months', day(91)], ['Since the first record', '']].forEach(function (p) {
    var x = window.mnReturns && window.mnReturns({ from: p[1] }); if (!x) return; I.push([p[0].toUpperCase()]);
    [['All that can be followed', x.total]].concat(x.accounts.map(function (a) { return [a.name, a]; })).forEach(function (l) {
      var o = l[1], late = p[1] && o.from && o.from > p[1] && age(p[1]) - age(o.from) > 7, note = [o.why ? 'no figure: ' + o.why + ' ' + (o.what || '') : '', late ? 'SHORTER than the period: starts ' + o.from : '', o.partial ? 'partial, without ' + x.without.map(function (w) { return w.name; }).join(', ') : '', o.exact === false && !o.why ? 'approximate' : ''].filter(Boolean).join('; ');
      I.push([l[0], o.from || U, o.to || U, pc(o.pct), pc(o.pctPrice), pc(o.pctFx), r2(o.gain), r2(o.gainPrice), r2(o.gainFx), r2(o.put), note]);
    });
    (x.funds || []).filter(function (f) { return f.pct != null; }).forEach(function (f) { I.push(['For comparison: ' + f.name, x.total.from, x.total.to, pc(f.pct), '', '', '', '', '', '', 'the same money in it: ' + r2(f.end)]); });
  });

  /* what is missing or old */
  var G = [], gap = function (what, state, since, effect) { G.push([what, state, since || U, effect]); }, src = [['Purchases', newest(tx), 7], ['Bank', newest(bank), 7], ['Income', newest(inc), 35], ['Security prices', dates.sort()[dates.length - 1] || '', 7]];
  /* the last day with an exchange rate, when something is in another currency */
  var abroad = bk && own.concat(bk.accounts).some(function (a) { return a.currency !== cur || a.holdings.some(function (h) { return h.currency !== cur; }); }), rates = (answers.b_rates || []).slice(1).reduce(function (m, r) { var d = String(window.mnDay(r[0]) || '').slice(0, 10); return d > m && d <= today && r.slice(1).some(function (c) { return window.mnNum(c) > 0; }) ? d : m; }, ''); if (abroad) src.push(['Exchange rates', rates, 7]);
  var written = {}, A0 = (answers.b_accounts || [])[0] || [], col = function (h) { return A0.map(function (x) { return String(x).trim().toLowerCase(); }).indexOf(h); }; (answers.b_accounts || []).slice(1).forEach(function (r) { written[r[col('name')]] = [r[col('value')], r[col('currency')]]; });
  worth.missing.forEach(function (n) { var w = written[n]; gap(n, 'MISSING', '', (w && w[0] ? 'written as ' + w[0] + ' (' + w[1] + ') but can\'t be turned into ' + cur + ', check its exchange rate and date' : 'no value') + ': net worth is partial'); });
  src.forEach(function (s) { if (!s[1]) gap(s[0], 'MISSING', '', 'nothing recorded'); else if (age(s[1]) > s[2]) gap(s[0], 'OLD', s[1], age(s[1]) + ' days without anything new'); });
  if (bk) { bk.accounts.forEach(function (a) { if (!a.holdings.length && a.value != null && a.detail === 'value' && age(a.at) > 35) gap(a.name, 'OLD', a.at, 'its value is ' + age(a.at) + ' days old, and is counted'); a.holdings.forEach(function (h) { if (h.old) gap(h.symbol, 'OLD', h.priceAt, 'price ' + age(h.priceAt) + ' days old'); if (h.costBase == null) gap(h.symbol, 'MISSING', '', 'no cost: gain unknown'); }); }); var odd = bk.issues.concat(bk.left.filter(function (l) { return !(l.tab === 'Accounts' && l.why === 'missing'); })); if (odd.length) gap('Investment records', 'UNCLEAR', '', odd.length + ' rows could not be used with certainty'); }
  var inBook = bk ? bk.accounts.map(function (a) { return a.name.toLowerCase(); }) : []; D('investments').forEach(function (r) { var n = r.account; if (inBook.indexOf(n.toLowerCase()) < 0 && r.value != null && age(r.updated) > 35) gap(n, 'OLD', r.updated, 'its value is counted'); });
  D('insurance').forEach(function (r) { if (r.per_month == null) gap(r.policy, 'MISSING', '', 'no price'); else if (age(r.updated) > 182) gap(r.policy, 'OLD', r.updated, 'price not checked for ' + age(r.updated) + ' days'); });
  subs.forEach(function (s) { if (s.price == null) gap(s.service, 'MISSING', '', 'no price'); else if (s.per_month == null && s.status === 'Active') gap(s.service, 'UNCLEAR', '', 'how often it is paid isn\'t clear' + (s.billing ? ' (' + s.billing + ')' : '') + ': its cost a month is unknown'); else if (window.mnPays(s.status) === 'unclear') gap(s.service, 'UNCLEAR', '', 'its status isn\'t clear' + (s.status ? ' (' + s.status + ')' : '') + ': not counted as a payment'); });
  lost.slice(0, 10).forEach(function (l) { gap(l.tab + ', row ' + l.row, 'UNCLEAR', l.date, 'can\'t be read and isn\'t counted: ' + l.text); }); if (lost.length > 10) gap('Other rows', 'UNCLEAR', '', (lost.length - 10) + ' more rows can\'t be read');
  Object.keys(window.mnUnread || {}).forEach(function (t) { var n = window.mnUnread[t].length; if (n && !/^(Transactions|Bank|Income)$/.test(t)) gap(t + ' tab', 'UNCLEAR', '', n + ' rows can\'t be read and aren\'t counted'); });
  open.slice(0, 10).forEach(function (b) { gap(b.what + ', ' + b.date, 'MISSING', b.date, 'a card bill of ' + b.amount + ' ' + b.currency + ' was paid, but the purchases behind it were never added: spending is too low'); }); if (open.length > 10) gap('Card bills', 'MISSING', '', (open.length - 10) + ' more paid card bills without their purchases');
  var rateless = out.filter(function (x) { return x.why !== 'bill'; }); if (rateless.length) gap('Payments in another currency', 'MISSING', '', many(rateless.length, ' payment', ' payments') + ' without an exchange rate: not counted');
  if (!D('debts').length) gap('Loans and other debts', 'NOT RECORDED', '', 'if there are any, net worth is too high');

  var now = cash[today.slice(0, 7)], yr = months.filter(function (m) { return m.slice(0, 4) === year; }).map(function (m) { return cash[m]; }), left = yr.map(function (r) { return window.mnLeft(r, F.income(r.month)); }), unsure = left.filter(function (l) { return l.why; }).length, sum = function (f) { return r2(yr.reduce(function (s, r) { return s + r[f]; }, 0)); };
  /* months of this year, from the first one with a record, in which nothing was recorded: a total of the year without them isn't whole */
  var till = function (r) { return r && r.spent_until ? 'PARTIAL, an account was added only up to ' + r.spent_until + '; ' : ''; }, half = now ? F.income(now.month) : {}, behind = yr.filter(function (r) { return r.spent_until; })[0], spent = window.mnSpent(D('transactions'), D('bank')), whole = [], lack = function (test) { var n = whole.filter(test).length; return n ? 'PARTIAL, nothing was recorded in ' + n + (n === 1 ? ' month; ' : ' months; ') : ''; };
  for (var w = yr.length ? months.filter(function (m) { return m.slice(0, 4) === year; })[0] : '9'; w <= today.slice(0, 7); w = window.MNH.shift(w, 1)) whole.push(w);
  var noOut = lack(function (m) { return !spent(m).known; }), noIn = inc.length ? lack(function (m) { return !F.income(m).known; }).replace('nothing was recorded', 'income isn\'t fully recorded') : '';
  var H = [['Net worth', r2(worth.total), cur, worth.complete ? 'complete' : 'PARTIAL, without: ' + worth.missing.join(', ')]].concat(holds.map(function (h) { return ['  ' + h.name, r2(h.value), cur, h.kind]; }), D('debts').map(function (d) { return ['  owed: ' + d.name, r2(d.base == null ? null : -d.base), cur, 'debt']; }),
    [['Income this month', now && window.mnLeft(now, F.income(now.month)).why !== 'none' ? r2(now.income) : U, cur, short('in', today.slice(0, 7)) + (half.from || half.until ? 'PARTIAL, income recorded only ' + (half.from ? 'from ' + half.from : 'up to ' + half.until) + '; ' : '') + 'up to ' + today], ['Spending this month', now ? r2((now.missing_out || now.unspent) && !now.expense ? null : now.expense) : U, cur, short('out', today.slice(0, 7)) + till(now) + 'up to ' + today], ['Income this year', sum('income'), cur, short('in', year) + noIn + year], ['Spending this year', sum('expense'), cur, short('out', year) + till(behind) + noOut + year], ['Saved this year', r2(left.reduce(function (s, l) { return s + (l.v || 0); }, 0)), cur, short('', year) + noOut + (unsure ? 'PARTIAL, income isn\'t fully recorded in ' + unsure + (unsure === 1 ? ' month' : ' months') + ', whose spending counts as a loss; ' : '') + 'income less spending, ' + year]]);
  return { today: today, sources: src, tabs: { AskMonths: M, AskLines: P, AskPaidTo: S, AskTrips: T, AskRegular: R, AskInvestments: I }, head: H, gaps: G, held: held };
}

/* the tab an AI reads first: status, what is recorded up to when, main figures, what is missing, and where the rest is. The status stays NOT CURRENT until everything is written */
function arnakFront_(a, stamp, tz, looks) {
  var T = a.tabs, col = function (n) { var s = ''; while (n) { s = String.fromCharCode(65 + (n - 1) % 26) + s; n = Math.floor((n - 1) / 26); } return s; };
  var index = [['AskMonths', 'income, spending, saved and every category, a month a row (newest first); column F = where that month\'s lines are'], ['AskLines', 'every purchase and bank payment that counts as spending, by date. Read ONLY the rows of a month'], ['AskPaidTo', 'everyone who was paid: times, total, this year'], ['AskTrips', 'what is marked as travel or trip'], ['AskRegular', 'subscriptions with price changes, monthly payments, insurance'], ['AskInvestments', 'holdings and allocation, rows 1 to ' + a.held + '; returns with exchange rates, rows ' + (a.held + 1) + ' to ' + T.AskInvestments.length]]
    .map(function (x) { var r = T[x[0]]; return [x[0], x[0] + '!A1:' + col(Math.max.apply(null, r.map(function (y) { return y.length; }))) + r.length, r.length + ' rows', x[1]]; }), gap = ['', '', '', ''];
  return [['ARNAK ANSWERS', 'Read this tab first, and only read. If B2 does not start with CURRENT, say so before any figure. unknown is not zero, and PARTIAL is only the known part', '', ''], ['Status', 'NOT CURRENT: new answers are being prepared', '', ''], ['Prepared', stamp, tz, 'figures are for ' + a.today], ['Last looked for changes', stamp, tz, looks], gap, ['RECORDED UP TO', 'Newest date', '', '']]
    .concat(a.sources.map(function (s) { return [s[0], s[1] || 'unknown', '', '']; }), [gap, ['MAIN FIGURES', 'Amount', 'Currency', 'Remark']], a.head, [gap, ['MISSING OR OLD', 'State', 'Since', 'What it means']], a.gaps.length ? a.gaps : [['nothing', '', '', '']], [gap, ['WHERE THE REST IS', 'Range', 'Size', 'What it has']], index);
}
