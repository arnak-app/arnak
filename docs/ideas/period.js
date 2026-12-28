/* What a period cost: a trip, a move, a wedding. Uses shared.js and look.js. Reads: purchases. Changes no total.
   In pages of settings.js: { id: 'my-trip', name: '…', icon: '<path d="M10.5 13.5L3 11l1.5-1.5 7.5 1L16.5 6a2 2 0 0 1 3 3L15 13.5l1 7.5-1.5 1.5-2.5-7.5"></path>', glow: '62,143,230' } */
(function () {
  const TRIP = { id: 'my-trip', from: '2026-10-09', to: '2026-10-18', budget: 2500, early: /airways|stayfold/i, earlyFrom: '2026-07-01', skip: ['Subscriptions', 'Bills'] };          // skip: categories of home that go on during the trip. early: shops paid before the trip, such as the flight; earlyFrom: from which day
  const W = My.words({
    en: { spent: 'Spent', left: 'Left of the budget', over: 'Over the budget', of: 'of', kinds: 'By kind', days: 'By day', day: 'A day', before: 'Before', all: 'Payments', out: 'Leave out', back: 'Bring back' },
    he: { spent: 'סך ההוצאות', left: 'נותר בתקציב', over: 'חריגה מהתקציב', of: 'מתוך', kinds: 'לפי קטגוריה', days: 'לפי יום', day: 'ממוצע ליום', before: 'שולם מראש', all: 'תשלומים', out: 'להחריג', back: 'לכלול' },
  });
  const KEY = 'my-trip-out:' + TRIP.id, out = () => window.ArnakState.get(KEY, []);
  /* the owner's choice is kept by day, shop and amount, because row numbers move. The second identical payment of a day gets its own number */
  const inside = (t, shop) => t.category !== 'Investing' && !TRIP.skip.includes(t.category) && ((t.date >= TRIP.from && t.date.slice(0, 10) <= TRIP.to) || (t.date < TRIP.from && t.date >= TRIP.earlyFrom && !!TRIP.early && TRIP.early.test(shop)));
  function pick(transactions) {
    const seen = {}; return transactions.filter((t) => inside(t, t.merchant))
      .map((t) => { const k = [t.date, t.merchant, t.amount].join('|'); seen[k] = (seen[k] || 0) + 1; return { ...t, key: k + '|' + seen[k] }; });
  }
  function work(rows, left) {
    const mine = rows.filter((r) => !left.includes(r.key)), by = (f) => { const o = {}; for (const r of mine) (o[f(r)] = o[f(r)] || []).push(r); return Object.entries(o).map(([name, r]) => ({ name, amount: My.sum(r) })); };
    return { spent: My.sum(mine), left: My.cents(TRIP.budget - My.sum(mine)), kinds: by((r) => r.category || 'Other').sort((a, b) => b.amount - a.amount), days: by((r) => (r.date < TRIP.from ? '' : r.date.slice(0, 10))).sort((a, b) => a.name.localeCompare(b.name)) };
  }
  Arnak.page(TRIP.id, (box, M, data) => {
    const t = data('transactions'); if (!My.ready(t)) return; const rows = pick(t.data), off = out(), r = work(rows, off);
    const lost = My.lost((x) => x.tab !== 'Bank' && inside(x, x.what)).length, P = My.page(box), on = r.days.filter((x) => x.name), length = Math.round((Date.parse(TRIP.to) - Date.parse(TRIP.from)) / 864e5) + 1, each = My.cents(on.reduce((s, x) => s + x.amount, 0) / length);
    P.figures([{ label: W.spent, value: M.ils(r.spent), chip: My.partial(lost), note: W.of + ' ' + M.ils(TRIP.budget), share: r.spent / TRIP.budget, color: r.left < 0 ? '#FF6B6B' : '#3E8FE6' }, { label: r.left < 0 ? W.over : W.left, value: M.ils(Math.abs(r.left)), chip: My.partial(lost), tone: r.left < 0 ? 'bad' : '' }, { label: W.day, value: M.ils(each), chip: My.partial(lost), note: M.dayShort(TRIP.from) + ' – ' + M.dayShort(TRIP.to) }]);
    const k = P.card(W.kinds); My.unread(k, 'Transactions'); My.partial(lost, k); My.rows(k, r.kinds.map((x) => ({ name: window.ArnakText.cats[x.name] || x.name, icon: x.name, bar: x.amount / r.kinds[0].amount, value: M.ils(x.amount), note: r.spent > 0 ? Math.round((x.amount / r.spent) * 100) + '%' : '' })), 6);
    const by = Object.fromEntries(r.days.map((x) => [x.name, x.amount])), all = Array.from({ length }, (_, i) => new Date(Date.parse(TRIP.from) + i * 864e5).toISOString().slice(0, 10)), c = P.card(W.days);
    My.bars(c, all.map((x) => ({ label: String(+x.slice(8)), title: M.dayShort(x), value: by[x] || 0 })), { now: -1, color: '#3E8FE6', say: W.days, every: length > 12 ? Math.ceil(length / 8) : 1 }); if (by['']) My.rows(c, [{ name: W.before, value: M.ils(by['']), small: true }]);
    My.rows(P.card(W.all, 6), rows.map((x) => { const no = off.includes(x.key); return { name: x.merchant, sub: [window.ArnakText.cats[x.category] || x.category, M.dayShort(x.date)], icon: x.category, iconText: x.merchant, value: M.ils(x.amount, true), off: no, action: { text: no ? W.back : W.out, run: () => { window.ArnakState.set(KEY, no ? out().filter((y) => y !== x.key) : [...out(), x.key]); window.dash.setParams({}); } } }; }), 12);
  });
})();
