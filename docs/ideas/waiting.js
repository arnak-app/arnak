/* Money that is waiting: invoices, health claims, a deposit, what a brother or sister owes. Uses shared.js and look.js and a tab of your own.
   In pages of settings.js: { id: 'my-waiting', name: '…', icon: '<path d="M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 0 0 0-17z"></path><path d="M12 7.5V12l3 2"></path>', glow: '224,169,46' }
   Changes no total: money that has arrived is already in the Income or Bank tab. */
(function () {
  const PAGE = 'my-waiting', TAB = 'My invoices', C = { who: 'Client', amount: 'Amount', currency: 'Currency', due: 'Due', done: 'Paid' };          // headings of the tab. Paid is the day it was paid, or empty
  const W = My.words({
    en: { count: (n) => n + ' open', late: 'Late', open: 'Waiting', done: 'Paid this year', list: 'Still open', due: 'Due', undated: 'No due date', partial: 'Rows that can’t be read', row: 'Row', none: 'No tab named ' + TAB, columns: 'Columns missing', fine: 'Nothing is open' },
    he: { count: (n) => n + ' פתוחים', late: 'באיחור', open: 'ממתין לתשלום', done: 'שולם השנה', list: 'תשלומים פתוחים', due: 'לתשלום עד', undated: 'ללא מועד', partial: 'שורות שלא נקראו', row: 'שורה', none: 'עדיין לא נוספו נתונים', columns: 'חסרות עמודות', fine: 'אין תשלומים פתוחים' },
  });
  const tab = My.tab(TAB, { [C.who]: 'text', [C.amount]: 'number', [C.currency]: 'text', [C.due]: 'date', [C.done]: 'date' });
  /* totals per currency: amounts in different currencies are never added up. A row that can't be read in full is named, and the totals say they are partial */
  function work(rows, today, home) {
    const all = rows.map((r) => { const cur = (r[C.currency] || home).toUpperCase(), done = r[C.done], ok = !r.bad.length && r[C.amount] != null && /^[A-Z]{3}$/.test(cur) && !window.ArnakMoney.contradicts(r.text[C.amount], cur) && !(done && done > today); return { row: r.row, who: r[C.who], amount: r[C.amount], cur, due: r[C.due], done, ok, state: done ? 'done' : r[C.due] && r[C.due] < today ? 'late' : 'open' }; });
    const good = all.filter((r) => r.ok), add = (l) => { const o = {}; for (const r of l) o[r.cur] = My.cents((o[r.cur] || 0) + r.amount); return o; }, is = (s) => good.filter((r) => r.state === s);
    return { late: add(is('late')), open: add(is('open')), done: add(is('done').filter((r) => r.done.slice(0, 4) === today.slice(0, 4))), list: good.filter((r) => r.state !== 'done').sort((a, b) => (a.due || '9').localeCompare(b.due || '9')), partial: all.filter((r) => !r.ok).map((r) => r.row) };
  }
  Arnak.page(PAGE, (box, M) => {
    const t = tab(), home = window.ArnakText.currency, money = (v, c) => (c === home ? M.ils(v, true) : M.curTxt(v, c)), show = (o) => { const l = Object.entries(o).map(([c, v]) => money(v, c)); return l.length ? l : '—'; }; if (t.status === 'loading') return; const P = My.page(box);
    if (t.status !== 'ok') { My.empty(P.card(W.list, 6), t.missing.length ? W.columns + ': ' + t.missing.join(', ') : t.status === 'none' ? W.none : '—'); return; }
    const r = work(t.rows, $today(), home), count = (s) => r.list.filter((x) => x.state === s).length;
    P.figures([{ label: W.open, value: show(r.open), note: count('open') ? W.count(count('open')) : '' }, { label: W.late, value: show(r.late), note: count('late') ? W.count(count('late')) : '', tone: count('late') ? 'bad' : '' }, { label: W.done, value: show(r.done), tone: Object.keys(r.done).length ? 'good' : '' }]);
    const l = P.card(W.list, r.partial.length ? 4 : 6); if (!r.list.length) My.empty(l, W.fine); My.rows(l, r.list.map((x) => ({ name: x.who || '—', icon: 'doc', sub: x.due ? W.due + ' ' + M.dayShort(x.due) : W.undated, value: money(x.amount, x.cur), note: x.state === 'late' ? W.late : '', noteTone: 'bad' })), 12);
    if (r.partial.length) My.rows(P.card(W.partial, 2), r.partial.map((n) => ({ name: W.row + ' ' + n, icon: 'warn', value: '—' })));
  });
})();
