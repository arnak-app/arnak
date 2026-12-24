/* Spending in your own groups: this month beside a usual month, what is in each group, and lines through the year. Uses shared.js and look.js.
   In pages of settings.js: { id: 'my-months', name: '…', icon: '<path d="M4 11l8-7 8 7v9H4z"></path><path d="M10 20v-6h4v6"></path>', glow: '124,108,240' }
   Fits: household, vehicle, health, pets, giving, studies. The groups and "everything else" add up to the spending on the Summary. */
(function () {
  const PAGE = 'my-months';
  /* a payment belongs to the first group that fits. categories: as stored in the Sheet, in English. shops: words in a shop's name. bank: words in a payment from a bank account (rent, a loan, electricity). list: 'name' or 'category' */
  const GROUPS = [
    { name: { en: 'Fixed costs', he: 'הוצאות קבועות' }, categories: ['Subscriptions', 'Bills'], bank: /\b(rent|loan|autopay)\b/i, list: 'name', color: '#4FA3FF' },
  ];
  const REST = { name: { en: 'Changing costs', he: 'הוצאות משתנות' }, list: 'category', color: '#EE5F1E' };          // every other payment. null: not shown, for a page about one subject only
  /* lines through the year, each with its own words: a payment may be in one of these and in a group too */
  const YEAR = [{ name: { en: 'Groceries', he: 'קניות בסופר' }, shops: /market|grocer/i, color: '#EE5F1E' }];
  const ICONS = [[/rent|mortgage/i, 'home'], [/power|electric|energy|gas co/i, 'energy'], [/water/i, 'water'], [/internet|fiber|mobile|phone/i, 'net'], [/loan/i, 'loan']];          // bank lines have no category: their picture by a word
  const W = My.words({
    en: { month: (m) => 'Spending in ' + m, usual: 'Usual month', so: 'so far', none: 'No payments yet', say: 'by month, last 12 months' },
    he: { month: (m) => 'הוצאות ב' + m, usual: 'חודש טיפוסי', so: 'עד כה', none: 'אין עדיין תשלומים', say: 'לפי חודש, 12 החודשים האחרונים' },
  });
  /* card: a purchase, with a category. bank: it left a bank account. A payment of an imported bank account is both */
  const fits = (g, x) => (x.card && ((g.categories || []).includes(x.category) || !!(g.shops && g.shops.test(x.name)))) || !!(x.bank && g.bank && g.bank.test(x.name));
  function work(transactions, income, bank, now) {
    const F = window.mnFlows(transactions, income, bank), H = window.MNH;          // what counts as spending is decided there, once
    const files = new Set(bank.filter((b) => b.book).map((b) => b.row));
    const all = [...F.cards.map((t) => ({ card: true, bank: !!t.book && files.has(t.row), date: t.date, name: t.merchant, category: t.category || 'Other', amount: t.amount })), ...F.direct.map((b) => ({ card: false, bank: true, date: String(b.date), name: b.what, category: 'Bank', amount: b.amount }))];
    const lost = My.lost().map((x) => ({ card: true, bank: !x.card, date: x.date, name: x.what, category: x.category })), gone = (is, m) => lost.filter((x) => x.month === m && is(x)).length;          // without an exchange rate: in no total, so the total is marked
    for (const x of [...all, ...lost]) { x.month = x.date.slice(0, 7); const i = GROUPS.findIndex((g) => fits(g, x)); x.group = i < 0 ? REST : GROUPS[i]; }
    /* a month counts when its records are complete: after the first month of cards and of bank lines, and with purchases and bank lines in it. Another month is unknown, not 0 */
    const first = (rows) => rows.map((r) => String(r.date).slice(0, 7)).sort()[0] || '', start = [first(transactions), first(bank)].sort().pop(), moved = new Set(bank.map((r) => String(r.date).slice(0, 7))), known = (m) => m > start && all.some((x) => x.card && x.month === m) && (!bank.length || moved.has(m));
    const back = (n) => Array.from({ length: n }, (_, i) => H.shift(now, i + 1 - n)), total = (is, m) => My.sum(all.filter((x) => x.month === m && is(x)));
    const usual = (is, f) => { const v = back(7).slice(0, 6).filter((m) => known(m) && !gone(is, m)).map(f).filter((x) => x != null).sort((a, b) => a - b), k = v.length >> 1; return v.length < 3 ? null : v.length % 2 ? v[k] : My.cents((v[k - 1] + v[k]) / 2); };
    const inside = (g) => { const o = {}; for (const x of all) if (x.group === g && x.month === now) { const k = x[g.list || 'name'] || 'Other', r = (o[k] = o[k] || { name: k, category: x.category, date: x.date, bank: x.bank, count: 0, amount: 0 }); r.count++; r.amount = My.cents(r.amount + x.amount); if (x.date > r.date) r.date = x.date; } return Object.values(o).sort((a, b) => b.amount - a.amount); };
    return {
      groups: [...GROUPS, ...(REST ? [REST] : [])].map((g) => { const is = (x) => x.group === g; return { ...g, now: total(is, now), lost: gone(is, now), usual: usual(is, (m) => total(is, m)), rows: inside(g) }; }),
      years: YEAR.map((g) => { const is = (x) => fits(g, x), of = (m) => (all.some((x) => x.month === m && is(x)) ? total(is, m) : null); return { ...g, usual: usual(is, of), months: back(12).map((m) => ({ month: m, lost: gone(is, m), amount: known(m) || m === now ? of(m) : null })) }; }),          // no such payment: '—', because a bill that wasn't recorded looks the same
    };
  }
  Arnak.page(PAGE, (box, M, data) => {
    const d = ['transactions', 'income', 'bank'].map(data); if (!My.ready(...d)) return; const now = window.MNH.thisMonth(), r = work(...d.map((x) => x.data), now), name = $d({ month: 'long', timeZone: 'UTC' }).format(new Date(now + '-01T00:00:00Z'));
    const P = My.page(box), sum = (k) => (r.groups.some((g) => g[k] == null) ? null : My.cents(r.groups.reduce((s, g) => s + g[k], 0))), beside = (v) => W.usual + ' ' + M.ils(v), share = (g) => (g.usual ? g.now / g.usual : null), cat = (c) => window.ArnakText.cats[c] || c;
    const main = { label: W.month(name), value: M.ils(sum('now')), chip: My.partial(sum('lost')), note: beside(r.groups.length > 1 && r.groups.some((g) => g.usual == null) ? null : sum('usual')), mix: r.groups.map((g) => ({ value: g.now, color: g.color })) };
    P.figures([main, ...(r.groups.length > 1 ? r.groups.map((g) => ({ label: My.say(g.name), value: M.ils(g.now), chip: My.partial(g.lost), note: beside(g.usual), share: share(g), color: g.color })) : [])]);
    for (const g of r.groups) {
      const c = P.card(My.say(g.name)); if (g === r.groups[0]) { My.unread(c, 'Transactions', 'Income', 'Bank'); My.partial(sum('lost'), c); } if (!g.rows.length) My.empty(c, W.none); const top = g.rows.length ? g.rows[0].amount : 0;
      My.rows(c, g.rows.map((x) => (g.list === 'category' ? { name: cat(x.name), icon: x.name === 'Bank' ? 'loan' : x.name, bar: x.amount / top, value: M.ils(x.amount), note: g.now > 0 ? Math.round((x.amount / g.now) * 100) + '%' : '' } : { name: x.name, sub: [x.category === 'Bank' ? '' : cat(x.category), M.dayShort(x.date)], icon: (x.bank && (ICONS.find(([w]) => w.test(x.name)) || [])[1]) || (x.category === 'Bank' ? 'coin' : x.category), iconText: x.name, value: M.ils(x.amount, true) })), 5);
    }
    for (const y of r.years) { const c = P.card(My.say(y.name)); My.figure(c, { value: M.ils(y.months[11].amount), chip: My.partial(y.months[11].lost), note: [name + ' ' + W.so, beside(y.usual)] }); My.bars(c, y.months.map((m) => ({ label: M.monShort(m.month), title: M.monShort(m.month) + ' ' + m.month.slice(0, 4) + (m.lost ? ' · ' + My.partial(m.lost).text : ''), value: m.amount })), { usual: y.usual, color: y.color, say: My.say(y.name) + ' ' + W.say }); }
  });
})();
