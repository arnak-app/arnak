/* ---------- screens an owner adds with one button ----------
   Off until someone turns them on in Explore (explore.js): then the page is in the menu like any other (core/modules.js, optional). Turned off again, what was typed stays.
   They only show: no total of Arnak changes, nothing is written to a tab. What is typed is a choice of the owner (ArnakState, 'x.…'), which never stays on the device (core/state.js).
   Each screen: model(…) works the figures out, view(P, M, model) draws them. The picture in Explore is the same view over sample(…), so a picture never shows what the screen can't. A screen never falls back on the sample.
   The parts (kit.js) are those of docs/ideas: figures, cards, lists, charts. */
(function () {
  'use strict';
  const Y = window.ArnakKit, M = window.MN, el = M.el, H = window.MNH, S = window.ArnakState, dash = window.dash, T = window.ArnakText, t = (k, v) => $t('explore.' + k, v), cents = Y.cents, sum = Y.sum, wide = () => innerWidth > 640;
  const get = (id) => S.get('x.' + id, null), put = (id, v) => { S.set('x.' + id, v); again(); }, again = () => dash.setParams({}), cat = (c) => T.cats[c] || c;
  const idx = (m) => +m.slice(0, 4) * 12 + +m.slice(5, 7) - 1, ym = (i) => Math.floor(i / 12) + '-' + String((i % 12) + 1).padStart(2, '0'), month = (m) => $d({ month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(m + '-01T00:00:00Z')), long = (m) => $d({ month: 'long', timeZone: 'UTC' }).format(new Date(m + '-01T00:00:00Z')), isMonth = (m) => /^\d{4}-(0[1-9]|1[0-2])$/.test(m || ''), isDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '');
  const button = (text, run, k, main) => { const b = el('button', 'mn-btn' + (main ? ' pri' : ''), text); b.type = 'button'; b.dataset.k = k; b.onclick = run; return b; }, bar = (box, ...b) => { const d = el('div', 'xp-btns'); d.append(...b.filter(Boolean)); box.append(d); return d; };

  /* ---------- typing: a form that keeps what is typed while the page draws itself again. check(values) gives the words of what is wrong, or nothing ---------- */
  const open = {}; let turn = 0;
  const edit = (id, v = {}) => { open[id] = { v, key: 'x' + ++turn, bad: '' }; again(); requestAnimationFrame(() => { const b = [...document.querySelectorAll('[data-k=x-save],[data-k=x-done]')].find((x) => x.offsetWidth), c = b && b.closest('.mn-card,.m3-sec'); if (c) { c.style.scrollMarginTop = '100px'; c.scrollIntoView({ block: 'start' }); } }); }, close = (id) => { delete open[id]; again(); };
  function typing(box, id, fields, { check, save, cancel }) {
    const o = open[id]; let now = {}; Y.form(box, o.key, fields(o.v), (v) => { now = v; }); const no = el('p', 'xp-bad', o.bad); no.setAttribute('role', 'alert'); box.append(no);
    bar(box, button(t('save'), () => { const w = check(now); if (w) { o.bad = no.textContent = w; return; } delete open[id]; save(now); }, 'x-save', true), cancel && button(t('cancel'), () => close(id), 'x-cancel'));
  }

  /* ================= the household: fixed and changing costs ================= */
  const FIXED = ['Subscriptions', 'Bills'], WORDS = /\b(rent|mortgage|loan|insurance|electricity|council tax|internet|autopay)\b|שכר דירה|שכירות|משכנת|הלווא|ביטוח|חברת החשמל|ארנונה|ועד ה?בית/i, plain = (s) => String(s).replace(/\d+/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
  /* which switch of the owner a payment belongs to: a line from the bank by its name, everything else by its category */
  const slot = (x) => (x.bank && (x.category === 'Bank' || x.category === 'Other' || WORDS.test(x.name)) ? 'b:' + plain(x.name) : 'c:' + x.category), usually = (k, x) => (k[0] === 'c' ? FIXED.includes(k.slice(2)) : WORDS.test(x.name));
  function house(transactions, income, bank, now, own) {
    const F = window.mnFlows(transactions, income, bank), files = new Set(bank.filter((b) => b.book).map((b) => b.row)), yes = own.yes || [], no = own.no || [];          // what counts as spending is decided in mnFlows, once
    const all = [...F.cards.map((x) => ({ card: true, bank: !!x.book && files.has(x.row), date: x.date, name: x.merchant, category: x.category || 'Other', amount: x.amount })), ...F.direct.map((b) => ({ card: false, bank: true, date: String(b.date), name: b.what, category: 'Bank', amount: b.amount }))], lost = Y.lost().map((x) => ({ bank: !x.card, date: x.date, name: x.what, category: x.category }));
    for (const x of [...all, ...lost]) { x.month = x.date.slice(0, 7); x.slot = slot(x); x.fixed = yes.includes(x.slot) || (!no.includes(x.slot) && usually(x.slot, x)); }
    /* a month counts when its records are complete: after the first month of cards and of bank lines, and with purchases and bank lines in it. Another month is unknown, not 0 */
    const first = (rows) => rows.map((r) => String(r.date).slice(0, 7)).sort()[0] || '', start = [first(transactions), first(bank)].sort().pop(), moved = new Set(bank.map((r) => String(r.date).slice(0, 7))), known = (m) => m > start && all.some((x) => x.card && x.month === m) && (!bank.length || moved.has(m));
    const back = (n) => Array.from({ length: n }, (_, i) => H.shift(now, i + 1 - n)), of = (fixed, m) => sum(all.filter((x) => x.month === m && x.fixed === fixed)), gone = (fixed, m) => lost.filter((x) => x.month === m && x.fixed === fixed).length;
    const usual = (fixed) => { const v = back(7).slice(0, 6).filter((m) => known(m) && !gone(fixed, m)).map((m) => of(fixed, m)).sort((a, b) => a - b), k = v.length >> 1; return v.length < 3 ? null : v.length % 2 ? v[k] : cents((v[k - 1] + v[k]) / 2); };
    const list = (fixed) => { const o = {}; for (const x of all) if (x.fixed === fixed && x.month === now) { const k = fixed || x.category === 'Bank' ? x.name : x.category, r = (o[k] = o[k] || { name: k, one: fixed || x.category === 'Bank', category: x.category, date: x.date, amount: 0 }); r.amount = cents(r.amount + x.amount); if (x.date > r.date) r.date = x.date; } return Object.values(o).sort((a, b) => b.amount - a.amount); };
    const slots = new Map(); for (const x of all) if (x.month >= back(6)[0]) { const s = slots.get(x.slot) || { slot: x.slot, name: x.slot[0] === 'c' ? cat(x.category) : x.name, bank: x.slot[0] === 'b', category: x.category, fixed: x.fixed, amount: 0 }; s.amount += x.amount; slots.set(x.slot, s); }
    return { now, groups: [true, false].map((f) => ({ fixed: f, now: of(f, now), usual: usual(f), lost: gone(f, now), rows: list(f) })), months: back(12).map((m) => { const k = (known(m) || m === now) && all.some((x) => x.month === m); return { month: m, values: k ? [of(true, m), of(false, m)] : [null, null], lost: gone(true, m) + gone(false, m) }; }), slots: [...slots.values()].sort((a, b) => b.fixed - a.fixed || b.amount - a.amount) };
  }
  const BLUE = '#4FA3FF', HOT = '#EE5F1E', NAMES = [/rent|mortgage|שכירות|שכר דירה|משכנת/i, 'home', /power|electric|חשמל/i, 'energy', /internet|mobile|phone|אינטרנט|סלולר/i, 'net', /loan|הלווא/i, 'loan'], pic = (x) => { for (let i = 0; i < NAMES.length; i += 2) if (NAMES[i].test(x.name)) return NAMES[i + 1]; return x.category === 'Bank' ? 'coin' : x.category; };
  function houseView(P, M, m, o = {}) {
    const [fix, rest] = m.groups, both = (k) => (fix[k] == null || rest[k] == null ? null : cents(fix[k] + rest[k])), beside = (v) => t('usual') + ' ' + M.ils(v), name = (g) => t(g.fixed ? 'fixed' : 'changing'), color = (g) => (g.fixed ? BLUE : HOT);
    P.figures([{ label: t('spentIn', { month: long(m.now) }), value: M.ils(both('now')), chip: Y.partial(both('lost')), note: beside(both('usual')), mix: both('now') > 0 ? m.groups.map((g) => ({ value: g.now, color: color(g) })) : null }, ...m.groups.map((g) => ({ label: name(g), value: M.ils(g.now), chip: Y.partial(g.lost), note: beside(g.usual), share: g.usual ? g.now / g.usual : null, color: color(g) }))]);
    if (o.top) o.top();
    { const c = P.card(t('byMonth'), 6), seen = m.months.findIndex((x) => x.values[0] != null), l = m.months.slice(Math.max(0, Math.min(seen < 0 ? 0 : seen, 6))); Y.stack(c, m.groups.map((g) => ({ name: name(g), color: color(g) })), l.map((x) => ({ label: M.monShort(x.month), title: M.monShort(x.month) + ' ' + x.month.slice(0, 4) + (x.lost ? ' · ' + $t('common.partial') : ''), values: x.values })), { now: l.length - 1, every: 1, say: t('byMonth') }); }
    for (const g of m.groups) {
      const c = P.card(name(g)); if (g.fixed && !o.sample) { Y.unread(c, 'Transactions', 'Income', 'Bank'); Y.partial(both('lost'), c); } if (!g.rows.length) Y.empty(c, t('nothingYet')); const top = g.rows.length ? g.rows[0].amount : 0;
      Y.rows(c, g.rows.map((x) => (x.one ? { name: x.name, sub: [x.category === 'Bank' ? '' : cat(x.category), M.dayShort(x.date)], icon: pic(x), iconText: x.name, value: M.ils(x.amount, true) } : { name: cat(x.name), icon: x.name, bar: top > 0 ? x.amount / top : 0, value: M.ils(x.amount), note: g.now > 0 ? Math.round((x.amount / g.now) * 100) + '%' : '' })), 5); if (g.fixed && o.foot) o.foot(c);
    }
  }
  const household = {
    draw(box, data) {
      const d = ['transactions', 'income', 'bank'].map(data); if (!Y.ready(...d)) return; const own = get('household') || {}, m = house(...d.map((x) => x.data), H.thisMonth(), own), P = Y.page(box);
      if (!d[0].data.length && !d[2].data.length) { Y.empty(P.card(t('household'), 6), t('needsSpending')); return; }
      const swap = (s) => { const off = (l) => (l || []).filter((x) => x !== s.slot), on = !s.fixed, usual = s.slot[0] === 'c' ? FIXED.includes(s.slot.slice(2)) : WORDS.test(s.name); put('household', { yes: on && !usual ? [...off(own.yes), s.slot] : off(own.yes), no: !on && usual ? [...off(own.no), s.slot] : off(own.no) }); };
      houseView(P, M, m, { top: open.household && (() => { const c = P.card(t('whatIsFixed'), 6); Y.rows(c, m.slots.map((s) => ({ name: s.name, sub: s.bank ? t('fromBank') : t('category'), icon: s.bank ? pic(s) : s.category, value: t(s.fixed ? 'isFixed' : 'isChanging'), tone: s.fixed ? '' : 'soft', action: { text: t(s.fixed ? 'toChanging' : 'toFixed'), run: () => swap(s) } })), 12); bar(c, button(t('done'), () => close('household'), 'x-done', true)); }), foot: open.household || !m.slots.length ? null : (c) => bar(c, button(t('changeFixed'), () => edit('household'), 'x-edit')) });
    },
    sample(a) {
      const now = H.thisMonth(), L = t('sampleHouse').split('|'), v = [[2950, 1180], [2950, 1310], [2965, 1090], [2965, 1240], [2965, 1420], [2980, 1150], [2980, 1060], [2980, 1530], [2990, 1210], [3010, 1170], [3010, 1260], [3010, 980]].map((x) => x.map(a)), day = (n) => now + '-' + String(n).padStart(2, '0'), one = (name, category, n, amount) => ({ one: true, name, category, date: day(n), amount: a(amount) });
      return { now, months: v.map((values, i) => ({ month: H.shift(now, i - 11), values, lost: 0 })), groups: [{ fixed: true, now: v[11][0], usual: a(2985), lost: 0, rows: [one(L[0], 'Bank', 1, 2160), one(L[1], 'Bank', 2, 412), one(L[2], 'Bills', 3, 236), one(L[3], 'Bills', 4, 118), one(L[4], 'Subscriptions', 5, 84)] }, { fixed: false, now: v[11][1], usual: a(1190), lost: 0, rows: [['Food & Drinks', 452], ['Shopping', 248], ['Transport', 156], ['Going out', 124]].map(([name, x]) => ({ name, category: name, amount: a(x) })) }] };
    },
    view: houseView,
  };

  /* ================= a goal ================= */
  /* saved: what the chosen account holds. null when it isn't there, has no value, or two accounts share its name: then nothing is guessed */
  function goal(g, holdings, today) {
    const f = holdings.filter((h) => Y.same(h.name, g.account)), typed = !g.account, saved = typed ? g.saved : f.length === 1 && f[0].value != null ? f[0].value : null, left = saved == null ? null : cents(Math.max(0, g.target - saved)), months = idx(g.by) - idx(today);
    return { ...g, saved, left, today, months, month: left == null ? null : !left ? 0 : months > 0 ? Math.ceil(left / months) : null, from: typed ? t('typedOn', { date: M.dayHe(g.at) }) : g.account };
  }
  function goalView(P, M, r, o = {}) {
    const share = r.saved == null ? null : r.saved / r.target, by = $d({ month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(r.by + '-01T00:00:00Z'));
    P.figures([{ label: r.name, value: M.ils(r.saved), note: [t('of', { x: M.ils(r.target) })], chip: share == null ? { text: t('noBalance'), tone: 'warn' } : { text: Math.floor(Math.max(0, Math.min(1, share)) * 100) + '%', tone: share >= 1 ? 'good' : '' }, share, color: '#3DD68C' }, { label: t('goalLeft'), value: M.ils(r.left), note: r.months > 0 ? t('months', { n: r.months }) : r.left ? t('datePassed') : '' }, { label: t('goalMonth'), value: M.ils(r.month), note: t('by', { date: by }) }]);
    if (o.top) o.top();
    if (r.month > 0) { const n = r.months, step = Math.max(1, Math.ceil(n / 24)), at = [...new Set([...Array.from({ length: Math.floor(n / step) + 1 }, (_, i) => i * step), n])]; const c = P.card(t('goalPath'), 4); Y.legend(c, [{ name: t('goalWith', { x: M.ils(r.month) }), color: '#3DD68C' }, { name: t('goalTarget'), color: '#C9CBCF' }]); Y.area(c, at.map((i) => ({ label: month(ym(idx(r.today) + i)), value: Math.min(r.target, r.saved + r.left * (i / n)), other: r.target })), { say: t('goalPath') }); }
    const c = P.card(t('goalWhere'), r.month > 0 ? 2 : 6); Y.rows(c, [{ name: r.from, icon: 'coin', value: M.ils(r.saved) }, { name: t('goalTarget'), icon: 'calendar', sub: by, value: M.ils(r.target) }]); if (o.foot) o.foot(c);
  }
  const screenGoal = {
    draw(box, data) {
      const h = data('holdings'); if (!Y.ready(h)) return; const g = get('goal'), P = Y.page(box), today = $today(), names = h.data.filter((x) => x.value != null && h.data.filter((y) => Y.same(y.name, x.name)).length === 1).map((x) => x.name); if (!g && !open.goal) open.goal = { v: {}, key: 'x' + ++turn, bad: '' };
      const form = () => typing(P.card(t('goalSet'), 6), 'goal', (v) => [{ id: 'name', label: t('goalName'), type: 'text', value: v.name || '' }, { id: 'target', label: t('goalTarget') + ' (' + T.sign.trim() + ')', type: 'amount', value: v.target ?? '' }, { id: 'by', label: t('goalBy'), type: 'month', value: v.by || '' }, { id: 'account', label: t('goalAccount'), type: 'choice', value: v.account ?? names[0] ?? '', options: [...names.map((x) => ({ value: x, name: x })), { value: '', name: t('goalType') }] }, { id: 'saved', label: t('goalSaved'), type: 'amount', value: v.account === '' ? v.saved ?? '' : '' }], {
        check: (v) => (!String(v.name).trim() ? t('badName') : !(v.target > 0) ? t('badAmount') : !isMonth(v.by) || v.by <= today.slice(0, 7) ? t('badMonth') : !v.account && !(v.saved >= 0 && v.saved != null) ? t('badSaved') : ''), save: (v) => put('goal', { name: String(v.name).trim().slice(0, 60), target: v.target, by: v.by, account: v.account || '', saved: v.account ? null : v.saved, at: today }), cancel: !!g });
      if (!g) { form(); return; } goalView(P, M, goal(g, h.data, today), { top: open.goal && form, foot: open.goal ? null : (c) => bar(c, button(t('change'), () => edit('goal', g), 'x-edit')) });
    },
    sample(a) { const today = $today(), m = 14; return goal({ name: t('sampleGoal'), target: a(24000), by: ym(idx(today) + m), account: t('sampleAccount') }, [{ name: t('sampleAccount'), value: a(15400) }], today); },
    view: goalView,
  };

  /* ================= one trip ================= */
  const HOME = ['Subscriptions', 'Bills', 'Investing'], day = (d) => d.slice(0, 10), before = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') - n * 864e5).toISOString().slice(0, 10);
  /* the payments of the days of the trip, and from the half year before it those for travel, which the owner adds one by one. A choice is kept by day, shop and amount, because row numbers move */
  function trip(c, transactions) {
    const seen = {}, mark = (x) => { const k = [x.date, x.merchant, x.amount].join('|'); seen[k] = (seen[k] || 0) + 1; return { ...x, key: k + '|' + seen[k] }; }, on = (d) => day(d) >= c.from && day(d) <= c.to, out = c.out || [], paid = c.paid || [], days = Math.round((Date.parse(c.to) - Date.parse(c.from)) / 864e5) + 1;
    const all = transactions.map(mark), rows = all.filter((x) => on(x.date) && !HOME.includes(x.category)).map((x) => ({ ...x, on: !out.includes(x.key) })), early = all.filter((x) => day(x.date) < c.from && day(x.date) >= before(c.from, 183) && x.category === 'Travel').map((x) => ({ ...x, early: true, on: paid.includes(x.key) })), mine = [...rows, ...early].filter((x) => x.on);
    const by = (l, f) => { const o = {}; for (const r of l) (o[f(r)] = o[f(r)] || []).push(r); return Object.entries(o).map(([name, r]) => ({ name, amount: sum(r) })); }, there = mine.filter((x) => !x.early), spent = sum(mine), each = Object.fromEntries(by(there, (r) => day(r.date)).map((x) => [x.name, x.amount])), today = $today(), gone = Math.max(0, Math.min(days, Math.round((Date.parse(today) - Date.parse(c.from)) / 864e5) + 1));
    return { ...c, spent, left: cents(c.budget - spent), before: sum(mine.filter((x) => x.early)), kinds: by(mine, (r) => r.category || 'Other').sort((a, b) => b.amount - a.amount), length: days, gone, each: gone ? cents(sum(there) / gone) : null, days: Array.from({ length: days }, (_, i) => { const d = before(c.from, -i); return { day: d, amount: d > today ? null : each[d] || 0 }; }), rows, early, lost: Y.lost((x) => x.tab !== 'Bank' && on(x.date) && !HOME.includes(x.category)).length };
  }
  function tripView(P, M, r, o = {}) {
    const part = Y.partial(r.lost), over = r.left < 0, dates = M.dayShort(r.from) + ' – ' + M.dayShort(r.to);
    P.figures([{ label: r.name, value: M.ils(r.spent), chip: part, note: t('of', { x: M.ils(r.budget) }), share: r.spent / r.budget, color: over ? '#FF6B6B' : '#3E8FE6' }, { label: t(over ? 'tripOver' : 'tripLeft'), value: M.ils(Math.abs(r.left)), chip: part, tone: over ? 'bad' : '', note: dates }, { label: t('tripDay'), value: M.ils(r.each), chip: part, note: r.before ? t('tripBefore', { x: M.ils(r.before) }) : '' }]);
    if (o.top) o.top();
    { const c = P.card(t('tripDays'), 4), n = r.days.length; Y.bars(c, r.days.map((x) => ({ label: String(+x.day.slice(8)), title: M.dayShort(x.day), value: x.amount })), { now: -1, color: '#3E8FE6', say: t('tripDays'), every: n > 12 ? Math.ceil(n / 8) : 1 }); }
    { const c = P.card(t('tripKinds'), 2); if (!o.sample) Y.unread(c, 'Transactions'); Y.partial(r.lost, c); if (!r.kinds.length) Y.empty(c, t('nothingPaid')); Y.rows(c, r.kinds.map((x) => ({ name: cat(x.name), icon: x.name, bar: r.kinds[0].amount > 0 ? x.amount / r.kinds[0].amount : 0, value: M.ils(x.amount), note: r.spent > 0 ? Math.round((x.amount / r.spent) * 100) + '%' : '' })), 6); }
    const list = (title, l, yes, no) => { if (!l.length) return; Y.rows(P.card(title, 6), l.map((x) => ({ name: x.merchant, sub: [cat(x.category), M.dayShort(x.date)], icon: x.category, iconText: x.merchant, value: M.ils(x.amount, true), off: !x.on, action: o.flip && { text: x.on ? no : yes, run: () => o.flip(x) } })), 10); };
    list(t('tripPayments'), r.rows, t('bringBack'), t('leaveOut')); list(t('tripEarly'), r.early, t('addIt'), t('leaveOut')); if (o.foot) o.foot(P.card(t('tripSet'), 6));
  }
  const screenTrip = {
    draw(box, data) {
      const d = data('transactions'); if (!Y.ready(d)) return; const c = get('trip'), P = Y.page(box); if (!c && !open.trip) open.trip = { v: {}, key: 'x' + ++turn, bad: '' };
      const form = () => typing(P.card(t('tripSet'), 6), 'trip', (v) => [{ id: 'name', label: t('tripName'), type: 'text', value: v.name || '' }, { id: 'from', label: t('tripFrom'), type: 'date', value: v.from || '' }, { id: 'to', label: t('tripTo'), type: 'date', value: v.to || '' }, { id: 'budget', label: t('tripBudget') + ' (' + T.sign.trim() + ')', type: 'amount', value: v.budget ?? '' }], {
        check: (v) => (!String(v.name).trim() ? t('badName') : !isDay(v.from) || !isDay(v.to) || v.to < v.from || Date.parse(v.to) - Date.parse(v.from) > 183 * 864e5 ? t('badDates') : !(v.budget > 0) ? t('badAmount') : ''), save: (v) => put('trip', { out: [], paid: [], ...(c || {}), name: String(v.name).trim().slice(0, 60), from: v.from, to: v.to, budget: v.budget }), cancel: !!c });
      if (!c) { form(); return; } const flip = (x) => { const k = x.early ? 'paid' : 'out', l = c[k] || []; put('trip', { ...c, [k]: l.includes(x.key) ? l.filter((y) => y !== x.key) : [...l, x.key] }); };
      tripView(P, M, trip(c, d.data), { flip, top: open.trip && form, foot: open.trip ? null : (b) => bar(b, button(t('change'), () => edit('trip', c), 'x-edit')) });
    },
    sample(a) {
      const L = t('sampleTrip').split('|'), to = before($today(), 6), from = before(to, 8), row = (n, merchant, category, x) => ({ date: before(from, -n), merchant, category, amount: a(x) }), rows = [row(-40, L[1], 'Travel', 612), row(-33, L[2], 'Travel', 540), row(0, L[3], 'Food & Drinks', 64), row(0, L[4], 'Transport', 18), row(1, L[5], 'Hobbies', 46), row(1, L[6], 'Food & Drinks', 38), row(2, L[3], 'Food & Drinks', 71), row(3, L[7], 'Shopping', 112), row(4, L[6], 'Food & Drinks', 42), row(5, L[5], 'Hobbies', 58), row(5, L[4], 'Transport', 24), row(6, L[3], 'Food & Drinks', 83), row(7, L[7], 'Shopping', 54), row(8, L[4], 'Transport', 31)];
      const r = trip({ name: L[0], from, to, budget: a(2400), paid: rows.slice(0, 2).map((x) => [x.date, x.merchant, x.amount, 1].join('|')) }, rows); return { ...r, lost: 0 };
    },
    view: tripView,
  };

  /* ================= a mortgage ================= */
  /* equal monthly payments, every month rounded to cents, the last one takes the rest. extra: { amount, at, monthly }: paid with that month's payment, the payment stays */
  function schedule(p, extra) {
    const start = idx(p.at) + 1, n = idx(p.ends) - start + 1, r = p.rate / 1200, pay = cents(r ? (p.balance * r) / (1 - Math.pow(1 + r, -n)) : p.balance / n), years = {}, left = {}; let b = p.balance, interest = 0, k = 0;
    for (; k < n && b > 0; k++) {
      const i = cents(b * r); let q = k === n - 1 ? b : Math.min(b, cents(pay - i)); if (extra && (extra.monthly ? start + k >= extra.at : start + k === extra.at)) q = Math.min(b, cents(q + extra.amount));
      const y = Math.floor((start + k) / 12), a = (years[y] = years[y] || [0, 0]); a[0] = cents(a[0] + i); a[1] = cents(a[1] + q); interest = cents(interest + i); b = cents(b - q); left[y] = b;
    }
    return { pay, months: k, start, end: ym(start + k - 1), interest, years, left };
  }
  const TYPES = ['fixed', 'variable', 'linked'], total = (l, f) => cents(l.reduce((a, x) => a + f(x), 0));
  function loan(list) { /* a part whose last payment was before this month is paid off: it is owed no more */
    const all = list.map((p, n) => ({ p, n, name: p.name || t('part') + ' ' + (n + 1), s: schedule(p) })), over = (x) => x.p.ends < $today().slice(0, 7), parts = all.filter((x) => !over(x)); return { parts, ended: all.filter(over), years: [...new Set(parts.flatMap((x) => Object.keys(x.s.years)))].sort().map((year) => { const of = (k) => total(parts, (x) => (x.s.years[year] || [0, 0])[k]); return { year, i: of(0), p: of(1) }; }) }; }
  const given = (parts) => (parts.some((x) => x.p.type === 'linked') ? t('noIndex') : parts.some((x) => x.p.type !== 'fixed') ? t('todayRates') : '');
  function loanView(P, M, r, o = {}) {
    const on = r.parts, dates = [...new Set(on.map((x) => x.p.at))], many = on.length > 1;
    const past = (r.ended || []).map(({ p, name, n }) => ({ name, icon: 'loan', sub: [t('ended', { date: month(p.ends) })], value: M.ils(0), action: o.edit && { text: t('change'), run: () => o.edit(n) } }));
    if (!on.length) { P.figures([{ label: t('loanBalance'), value: M.ils(0) }]); if (o.top) o.top(); const c = P.card(t('loanParts'), 2); Y.rows(c, past); if (o.foot) o.foot(c); return; }
    P.figures([{ label: t('loanBalance'), value: M.ils(total(on, (x) => x.p.balance)), note: dates.length === 1 ? t('asOf', { date: M.dayHe(dates[0]) }) : '', mix: many ? on.map((x) => ({ value: x.p.balance })) : null }, { label: t('loanEnd'), value: month(on.map((x) => x.s.end).sort().pop()), note: t('aMonth', { x: M.ils(total(on, (x) => x.s.pay), true) }) }, { label: t('loanInterest'), value: M.ils(total(on, (x) => x.s.interest)), note: given(on) }]);
    if (o.top) o.top();
    Y.stack(P.card(t('loanYears'), 4), [{ name: t('principal'), color: BLUE }, { name: t('interest'), color: HOT }], r.years.map((y) => ({ label: y.year, values: [y.p, y.i] })), { every: Math.max(1, Math.ceil(r.years.length / (wide() ? 8 : 5))) });
    { const c = P.card(t('loanParts'), 2); Y.rows(c, on.map(({ p, s, name, n }) => ({ name, color: many ? Y.COLORS[n % Y.COLORS.length] : '', icon: many ? '' : 'loan', sub: [p.rate.toFixed(2) + '% ' + t('type.' + p.type), t('ends', { date: month(s.end) })], value: M.ils(p.balance), note: t('aMonth', { x: M.ils(s.pay, true) }), action: o.edit && { text: t('change'), run: () => o.edit(n) } })).concat(past)); if (o.foot) o.foot(c); }
    const c = P.card(t('loanExtra'), 4); Y.form(c, o.sample ? 'x-picture' : 'x-extra' + on.length, [{ id: 'amount', label: t('amount') + ' (' + T.sign.trim() + ')', type: 'amount', value: o.sample ? (T.read.decimal === ',' ? N0(r.extra).replace(/,/g, '.') : N0(r.extra)) : '' }, ...(many ? [{ id: 'part', label: t('part'), type: 'choice', value: String(on[0].n), options: on.map((x) => ({ value: String(x.n), name: x.name })) }] : []), { id: 'from', label: t('month'), type: 'month', value: ym(Math.max(on[0].s.start, idx($today()) + 1)) }, { id: 'how', label: t('howOften'), type: 'choice', value: 'once', options: [{ value: 'once', name: t('once') }, { value: 'monthly', name: t('monthly') }] }], (v, out) => {
      const x = on.find((q) => String(q.n) === v.part) || on[0], at = isMonth(v.from) ? idx(v.from) : -1, s = v.amount > 0 && at >= x.s.start && at < x.s.start + x.s.months ? schedule(x.p, { amount: v.amount, at, monthly: v.how === 'monthly' }) : null, m = s ? x.s.months - s.months : 0; if (!s) return;
      Y.figure(out, { value: M.ils(cents(x.s.interest - s.interest)), note: t('lessInterest'), tone: 'good', chip: m ? { text: t('sooner', { n: m }), tone: 'good' } : null }); Y.legend(out, [{ name: t('withExtra'), color: '#3DD68C' }, { name: t('asItIs'), color: '#C9CBCF' }]);
      const first = Math.floor((x.s.start - 1) / 12), ys = [first, ...Object.keys(x.s.left).map(Number).filter((y) => y > first)]; Y.area(out, ys.map((y) => ({ label: String(y), value: y === first ? x.p.balance : s.left[y] ?? 0, other: y === first ? x.p.balance : x.s.left[y] })), { say: t('loanExtra') });
      Y.rows(out, [{ name: t('loanEnd'), value: month(s.end), note: t('insteadOf', { x: month(x.s.end) }), small: true }, { name: t('loanInterest'), value: M.ils(s.interest), note: [t('insteadOf', { x: M.ils(x.s.interest) }), given([x])], small: true }]);
    });
    Y.table(P.card(t('byYear'), 2), [{ name: t('year') }, { name: t('principal'), num: true }, { name: t('interest'), num: true }], r.years.map((y) => ({ cells: [Y.open(y.year), M.ils(y.p), M.ils(y.i)], row: { name: Y.open(y.year), value: M.ils(y.p), note: t('interest') + ' ' + M.ils(y.i), small: true } })), wide() ? 9 : 5);
  }
  const N0 = (v) => new Intl.NumberFormat(T.read.decimal === ',' ? 'de-DE' : 'en-US', { maximumFractionDigits: 0 }).format(v);
  const screenLoan = {
    draw(box) {
      const now = () => S.pieces((get('loan') || {}).parts), list = now(), P = Y.page(box), today = $today(); if (!list.length && !open.loan) open.loan = { v: {}, key: 'x' + ++turn, bad: '' }; const at = (open.loan || {}).v, n = at && at.id;
      const form = () => { const c = P.card(t(list.length && n == null ? 'loanAdd' : 'loanSet'), 6); typing(c, 'loan', (v) => [{ id: 'name', label: t('partName'), type: 'text', value: v.name ?? '' }, { id: 'balance', label: t('loanBalance') + ' (' + T.sign.trim() + ')', type: 'amount', value: v.balance ?? '' }, { id: 'at', label: t('balanceDate'), type: 'date', value: v.at || today }, { id: 'rate', label: t('rate'), type: 'number', most: 30, value: v.rate ?? '' }, { id: 'type', label: t('rateType'), type: 'choice', value: v.type || 'fixed', options: TYPES.map((x) => ({ value: x, name: t('type.' + x) })) }, { id: 'ends', label: t('loanEnd'), type: 'month', value: v.ends || '' }], {
        check: (v) => (!(v.balance > 0) ? t('badAmount') : !isDay(v.at) || v.at > today ? t('badDay') : v.rate == null || v.rate < 0 || v.rate > 30 ? t('badRate') : !isMonth(v.ends) || idx(v.ends) <= idx(v.at) || idx(v.ends) - idx(v.at) > 600 ? t('badMonth') : ''),
        save: (v) => { const p = { id: n || 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), name: String(v.name || '').trim().slice(0, 40), balance: v.balance, at: v.at, rate: v.rate, type: v.type, ends: v.ends }; const l = now(); put('loan', { parts: l.some((x) => x.id === n) ? l.map((x) => (x.id === n ? p : x)) : [...l, p] }); }, cancel: list.length > 0 });
        c.append(el('p', 'xp-note', t('loanMethod'))); if (n != null) bar(c, button(t('removePart'), () => { delete open.loan; put('loan', { parts: now().filter((x) => x.id !== n) }); }, 'x-drop')); };
      if (!list.length) { form(); return; } loanView(P, M, loan(list), { top: open.loan && form, edit: open.loan ? null : (i) => edit('loan', { ...list[i] }), foot: open.loan ? null : (c) => bar(c, button(t('loanAdd'), () => edit('loan'), 'x-add')) });
    },
    sample(a) { const at = before($today(), 12), y = +at.slice(0, 4), L = t('sampleLoan').split('|'); return { ...loan([{ name: L[0], balance: a(212000), at, rate: 4.8, type: 'fixed', ends: y + 20 + '-12' }, { name: L[1], balance: a(48000), at, rate: 5.6, type: 'variable', ends: y + 10 + '-12' }]), extra: a(10000) }; },
    view: loanView,
  };

  /* what is typed isn't kept on the device, so a failed save is said at once, on the screen itself */
  const unsaved = () => ['failed', 'local'].includes(S.status()) && S.waiting().some((k) => k.startsWith('x.')); let told = false; S.onStatus(() => { const u = unsaved(); if (u !== told) { told = u; again(); } });
  const ALL = { 'x-household': household, 'x-goal': screenGoal, 'x-trip': screenTrip, 'x-loan': screenLoan };
  for (const id in ALL) window.Arnak.page(id, (box, _, data) => { if (unsaved()) { const n = el('p', 'xp-bad', t('notSaved')); n.setAttribute('role', 'alert'); box.append(n); bar(box, button(t('tryAgain'), () => S.retry(), 'x-retry')); } ALL[id].draw(box, data); });
  window.ArnakScreens = { ALL, button, bar, model: { house, goal, trip, loan, schedule } };
})();
