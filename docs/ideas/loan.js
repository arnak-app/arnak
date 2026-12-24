/* A loan or a mortgage: balance, end, interest against principal, the bank's own schedule beside it, and what an extra payment would change. Uses shared.js and look.js and two tabs of your own.
   In pages of settings.js: { id: 'my-loan', name: '…', icon: '<path d="M4 11l8-7 8 7v9H4z"></path><path d="M9.5 16h5M12 13.5v5"></path>', glow: '79,163,255' }
   Changes no total: the balance in net worth stays the one of the Debts tab. Only equal monthly payments are calculated; a part with anything missing or another method is named and left out. */
(function () {
  const LOAN = { id: 'my-loan', tab: 'My mortgage', bank: 'My bank schedule', debt: '' };          // debt: the ID of this loan in the Debts tab, to compare its balance. '' = don't compare
  const W = My.words({
    en: { type: (t) => t, balance: 'Still to pay', end: 'Last payment', month: 'a month', interest: 'Interest', principal: 'Principal', left: 'Interest to the end', today: 'at today’s rates', years: 'Principal and interest by year', parts: 'Parts of the loan', extra: 'If you pay extra', amount: 'Amount', part: 'Part', from: 'Month', how: 'How often', once: 'Once', monthly: 'Monthly', ends: 'Ends', was: 'was', earlier: (n) => n + (n === 1 ? ' month sooner' : ' months sooner'), less: 'Less interest', now: 'As it is', withx: 'With the extra payment', check: 'Beside the bank’s schedule', same: 'Matches', diff: 'Differs', nobank: 'No schedule from the bank', missing: 'missing', unread: 'can’t be read', method: 'method not calculated', bankSays: 'bank', debts: 'Balance in the Debts tab', partial: 'Partial', none: (t) => 'No tab named ' + t, columns: 'Columns missing', year: 'Year', byYear: 'Year by year' },
    he: { type: (t) => ({ fixed: 'קבועה', variable: 'משתנה', linked: 'צמודה', 'index-linked': 'צמודה', prime: 'פריים' }[t.toLowerCase()] || t), balance: 'יתרה לסילוק', end: 'מועד התשלום האחרון', month: 'לחודש', interest: 'ריבית', principal: 'קרן', left: 'ריבית שנותרה לתשלום', today: 'לפי הריבית הנוכחית', years: 'קרן וריבית לפי שנה', parts: 'מסלולים', extra: 'פירעון מוקדם חלקי', amount: 'סכום', part: 'מסלול', from: 'חודש', how: 'תדירות', once: 'חד־פעמי', monthly: 'כל חודש', ends: 'סיום', was: 'במקום', earlier: (n) => (n === 1 ? 'חודש אחד מוקדם יותר' : n + ' חודשים מוקדם יותר'), less: 'חיסכון בריבית', now: 'ללא שינוי', withx: 'עם הפירעון המוקדם', check: 'השוואה ללוח הסילוקין של הבנק', same: 'תואם', diff: 'לא תואם', nobank: 'אין לוח סילוקין מהבנק', missing: 'חסר', unread: 'לא ניתן לקרוא', method: 'שיטת החזר שאינה מחושבת כאן', bankSays: 'בבנק', debts: 'היתרה הרשומה בארנק', partial: 'חלקי', none: () => 'עדיין לא נוספו נתונים', field: { Balance: 'יתרה', 'As of': 'נכון ליום', Rate: 'ריבית', Ends: 'מועד סיום', Method: 'שיטת החזר' }, columns: 'חסרות עמודות', year: 'שנה', byYear: 'לפי שנה' },
  });
  const tab = My.tab(LOAN.tab, { Part: 'text', Balance: 'amount', 'As of': 'date', Rate: 'number', Type: 'text', 'Linked to': 'text', Ends: 'date', Method: 'text' }), bank = My.tab(LOAN.bank, { Year: 'number', Part: 'text', Interest: 'amount', Principal: 'amount' });
  const cents = My.cents, idx = (m) => +m.slice(0, 4) * 12 + +m.slice(5, 7) - 1, ym = (i) => Math.floor(i / 12) + '-' + String((i % 12) + 1).padStart(2, '0'), total = (l, f) => cents(l.reduce((a, x) => a + f(x), 0)), fixed = (p) => /^fixed$/i.test(p.Type || '');
  /* equal monthly payments, every month rounded to cents, the last one takes the rest. extra: { amount, at, monthly }: paid with that month's payment, the payment stays */
  function schedule(p, extra) {
    const start = idx(p['As of']) + 1, n = idx(p.Ends) - start + 1, r = p.Rate / 1200, pay = cents(r ? (p.Balance * r) / (1 - Math.pow(1 + r, -n)) : p.Balance / n), years = {}, left = {}; let b = p.Balance, interest = 0, k = 0;
    for (; k < n && b > 0; k++) {
      const t = cents(b * r); let q = k === n - 1 ? b : Math.min(b, cents(pay - t)); if (extra && (extra.monthly ? start + k >= extra.at : start + k === extra.at)) q = Math.min(b, cents(q + extra.amount));
      const y = Math.floor((start + k) / 12), a = (years[y] = years[y] || [0, 0]); a[0] = cents(a[0] + t); a[1] = cents(a[1] + q); interest = cents(interest + t); b = cents(b - q); left[y] = b;
    }
    return { pay, months: k, start, end: ym(start + k - 1), interest, years, left };
  }
  /* what stops a part from having a schedule */
  function gaps(p) {
    const g = ['Balance', 'As of', 'Rate', 'Ends', 'Method'].filter((c) => p[c] == null).map((c) => ((W.field || {})[c] || c) + ' ' + (p.bad.includes(c) ? W.unread : W.missing)); if (p.Method != null && !/^equal (monthly )?payments?$/i.test(p.Method)) g.push(W.method);
    if (!g.length && (p.Balance <= 0 || p.Rate < 0 || idx(p.Ends) <= idx(p['As of']))) g.push(W.unread); return g;
  }
  /* the bank's years beside ours, for the calendar years our schedule covers from January. A dollar of rounding is the same */
  function compare(p, s, rows) {
    const l = rows.filter((x) => My.same(x.Part || '', p.Part || '') && x.Year * 12 >= s.start); if (!l.length || l.some((x) => x.Interest == null || x.Principal == null)) return null;
    const v = l.map((x) => ({ i: x.Interest, p: x.Principal, our: s.years[x.Year] || [0, 0] })); return { same: v.every((x) => Math.abs(x.i - x.our[0]) < 1 && Math.abs(x.p - x.our[1]) < 1), bank: total(v, (x) => x.i), our: total(v, (x) => x.our[0]) };
  }
  Arnak.page(LOAN.id, (box, M, data) => {
    const t = tab(), bk = bank(); if (t.status === 'loading' || bk.status === 'loading') return; const P = My.page(box);
    if (t.status !== 'ok') { My.empty(P.card(W.parts, 6), t.missing.length ? W.columns + ': ' + t.missing.join(', ') : t.status === 'none' ? W.none(LOAN.tab) : W.unread); return; }
    const month = (m) => $d({ month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(m + '-01T00:00:00Z')), parts = t.rows.map((p, n) => { const g = gaps(p), s = g.length ? null : schedule(p); return { p, g, s, name: p.Part || W.part + ' ' + (n + 1), c: s && compare(p, s, bk.rows) }; });
    const on = parts.filter((x) => x.s), partial = on.length < parts.length && { text: W.partial, tone: 'warn' }, known = parts.filter((x) => x.p.Balance != null), balance = known.length ? total(known, (x) => x.p.Balance) : null, last = on.length ? on.map((x) => x.s.end).sort().pop() : null, dates = [...new Set(known.map((x) => x.p['As of']))];
    const years = [...new Set(on.flatMap((x) => Object.keys(x.s.years)))].sort().map((year) => { const of = (k) => total(on, (x) => (x.s.years[year] || [0, 0])[k]); return { year, i: of(0), p: of(1) }; });
    P.figures([{ label: W.balance, value: M.ils(balance), note: dates.length === 1 && dates[0] ? M.dayHe(dates[0]) : '', chip: known.length < parts.length && partial, mix: known.length > 1 ? known.map((x) => ({ value: x.p.Balance })) : null },
      { label: W.end, value: last ? month(last) : '—', note: on.length ? M.ils(total(on, (x) => x.s.pay), true) + ' ' + W.month : '', chip: partial }, { label: W.left, value: M.ils(on.length ? total(on, (x) => x.s.interest) : null), note: on.every((x) => fixed(x.p)) ? '' : W.today, chip: partial }]);

    if (on.length) {
            My.stack(P.card(W.years, 4), [{ name: W.principal, color: '#4FA3FF' }, { name: W.interest, color: '#EE5F1E' }], years.map((y) => ({ label: y.year, values: [y.p, y.i] })), { every: innerWidth > 640 ? 3 : 5 });
    }
    const side = P.column(on.length ? 2 : 6); My.rows(side.card(W.parts), parts.map(({ p, g, s, name }, i) => ({ name, color: known.length > 1 ? My.COLORS[known.findIndex((x) => x.p === p)] || '#5A5D63' : '', icon: known.length > 1 ? '' : 'loan', sub: s ? [p.Rate.toFixed(2) + '% ' + W.type(p.Type || ''), W.ends + ' ' + month(p.Ends.slice(0, 7))] : g, value: M.ils(p.Balance), note: s ? M.ils(s.pay, true) + ' ' + W.month : W.partial, noteTone: s ? '' : 'warn' })));

    const debt = LOAN.debt && data('debts'), has = debt && debt.status === 'ok' ? debt.data.find((x) => x.id === LOAN.debt) : null, off = debt && debt.status === 'ok' && (!has || has.balance == null || Math.abs(has.balance - balance) >= 0.01);
    My.rows(side.card(W.check), [...on.map(({ c, name }) => ({ name, icon: c && c.same ? 'check' : 'warn', sub: c ? [W.interest + ' ' + M.ils(c.our), W.bankSays + ' ' + M.ils(c.bank)] : W.nobank, value: !c ? '—' : c.same ? W.same : W.diff, tone: !c ? 'soft' : c.same ? 'good' : 'warn', note: c && !c.same ? M.ils(Math.abs(cents(c.our - c.bank))) : '' })), ...(off ? [{ name: W.debts, icon: 'warn', value: M.ils(has && has.balance), tone: 'warn' }] : [])]);
    if (on.length) {
      const c = P.card(W.extra, 4); My.form(c, LOAN.id, [{ id: 'amount', label: W.amount, type: 'amount', value: '10,000' }, ...(on.length > 1 ? [{ id: 'part', label: W.part, type: 'choice', value: on[0].name, options: on.map((x) => ({ value: x.name, name: x.name })) }] : []), { id: 'from', label: W.from, type: 'month', value: ym(on[0].s.start) }, { id: 'how', label: W.how, type: 'choice', value: 'once', options: [{ value: 'once', name: W.once }, { value: 'monthly', name: W.monthly }] }], (v, out) => {
        const x = on.find((q) => q.name === v.part) || on[0], at = /^\d{4}-\d{2}$/.test(v.from) ? idx(v.from) : -1, s = v.amount > 0 && at >= x.s.start && at < x.s.start + x.s.months ? schedule(x.p, { amount: v.amount, at, monthly: v.how === 'monthly' }) : null, m = s ? x.s.months - s.months : 0;
        My.figure(out, { value: s ? M.ils(cents(x.s.interest - s.interest)) : '—', note: W.less, tone: s ? 'good' : '', chip: m ? { text: W.earlier(m), tone: 'good' } : null });
        My.legend(out, [{ name: W.withx, color: '#3DD68C' }, { name: W.now, color: '#C9CBCF' }]); const first = Math.floor((x.s.start - 1) / 12), ys = [first, ...Object.keys(x.s.left).map(Number).filter((y) => y > first)];
        My.area(out, ys.map((y) => ({ label: String(y), value: s ? (y === first ? x.p.Balance : s.left[y] ?? 0) : null, other: y === first ? x.p.Balance : x.s.left[y] })));
        My.rows(out, [{ name: W.end, value: s ? month(s.end) : '—', note: W.was + ' ' + month(x.s.end), small: true }, { name: W.left, value: M.ils(s && s.interest), note: [W.was + ' ' + M.ils(x.s.interest), fixed(x.p) ? '' : W.today], small: true }]);
      });
      My.table(P.card(W.byYear, 2), [{ name: W.year }, { name: W.principal, num: true }, { name: W.interest, num: true }], years.map((y) => ({ cells: [My.open(y.year), M.ils(y.p), M.ils(y.i)], row: { name: My.open(y.year), value: M.ils(y.p), note: W.interest + ' ' + M.ils(y.i), small: true } })), innerWidth > 640 ? 11 : 5);
    }
  });
})();
