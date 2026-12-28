/* Arnak · summary tiles, bank "where the money went", wealth "invested this month" */
dash.calc('month_cmp', {
  inputs: ['cash', 'transactions', 'income', 'bank'],
  title: 'Picked month vs the month before',
  description: 'Income (null when it was not recorded; 0 = recorded, and there was none), spending (without investing; null when the Sheet has no purchase and no bank line at all) and what was left (income − spending, null when income was not recorded; with from or until it was recorded only from or until that day, and both are partial) for the month picked on the summary page, next to the month before it. While the picked month is still running, the month before is counted only up to the same day (through_day). covered: the statements of an account with spending end before that; then the change compares the two months only up to the last day that every such account reaches. covered_in, and through_in when it is another day: the same for income. behind_in, behind_out: an account has no statement of this month at all, or its records begin inside the month before. A change is null when either month is partial or an account is behind (missing_out, missing_in: rows without an exchange rate, and card bills without their purchases, missing_bills, and rows that cannot be read, unread_in and unread_out).',
  fn: (cash, transactions, income, bank) => {
    const a = cash[cash.length - 1], b = cash[cash.length - 2] || null, now = $today(), d = Number(now.slice(8));
    const end = new Date(Date.UTC(Number(a.month.slice(0, 4)), Number(a.month.slice(5)), 0)).getUTCDate(), cover = window.mnCovered(a.month), run = a.month === now.slice(0, 7) && d < end ? d : null, cut = (d) => (d && d < (run || end) ? d : null), short = cut(cover.day.spending), shortIn = cut(cover.day.income), day = short || run, dayIn = shortIn || run;
    const F = window.mnFlows(transactions, income, bank), upto = (rows, d = day) => window.mnSumMonth(rows, b.month, d), ch = (x, y) => (y > 0 ? (x - y) / y : null), mine = (rows, d) => window.mnSumMonth(rows, a.month, d), own = { income: shortIn ? mine(income, dayIn) : a.income, expense: short ? Math.round((mine(F.cards, day) + mine(F.direct, day)) * 100) / 100 : a.expense };
    const pi = !b ? null : dayIn ? upto(income, dayIn) : b.income, pe = !b ? null : day ? Math.round((upto(F.cards) + upto(F.direct)) * 100) / 100 : b.expense;
    const lost = (kind) => (!b ? 0 : (kind === 'income' ? dayIn : day) ? upto(window.mnLost(kind), kind === 'income' ? dayIn : day) : b[kind === 'income' ? 'missing_in' : 'missing_out'] || 0), inNow = a.missing_in || 0, outNow = a.missing_out || 0, { from, until } = F.income(a.month), part = !!(from || until), some = transactions.length + bank.length + outNow > 0 && !a.unspent, late = a.spent_until || (b && b.spent_until), noIn = inNow + lost('income'), noOut = outNow + lost('spending');
    const none = (rows) => !rows.some((r) => String(r.date).slice(0, 7) === a.month), noExp = outNow > 0 && none(F.cards) && none(F.direct), noInc = inNow > 0 && none(income);          // everything of the month had to stay out: unknown, never 0
    return [{ month: a.month, prev_month: b ? b.month : null, through_day: day, ...(short ? { covered: true } : {}), ...(dayIn !== day ? { through_in: dayIn } : {}), ...(shortIn ? { covered_in: true } : {}), income: !noInc && (a.known || part || a.income) ? a.income : null, prev_income: pi, income_change: a.known && b && b.known && !noIn && !cover.income ? ch(own.income, pi) : null,
      expense: some && !noExp ? a.expense : null, prev_expense: pe, expense_change: noOut || late || a.unspent || cover.spending ? null : ch(own.expense, pe), net: !some || noExp || noInc ? null : part ? Math.round((a.income - a.expense) * 100) / 100 : a.saving, ...(part ? { from, until } : {}), ...(b && cover.income ? { behind_in: true } : {}), ...(b && cover.spending ? { behind_out: true } : {}), ...(a.unspent ? { unspent: true } : {}), ...(a.spent_until ? { spent_until: a.spent_until } : {}), ...(noIn || noOut ? { missing_in: inNow, missing_out: outNow, unlike_in: !!noIn, unlike_out: !!noOut, ...(a.missing_bills ? { missing_bills: a.missing_bills } : {}), ...(a.unread_in ? { unread_in: a.unread_in } : {}), ...(a.unread_out ? { unread_out: a.unread_out } : {}) } : {}) }];
  },
});
dash.calc('worth_mix', {
  inputs: ['holdings', 'debts', 'portfolio'],
  title: 'What the total worth is made of',
  description: 'Holdings grouped into investments (the Excellence account and accounts at other brokers), pension and savings funds, and bank accounts, and what is owed as a negative amount. Investments are null when nothing is known about them: no account, or none with a value. The other two are null when there are accounts and none has a value. 0 only when everything was sold or an account is really empty.',
  fn: (holdings, debts, portfolio) => {
    const g = { [$t('summary.investments')]: 0, [$t('summary.pensionSavings')]: 0, [$t('common.bank2')]: 0 };
    for (const h of holdings) {
      const v = h.value || 0;
      g[{ pension: $t('summary.pensionSavings'), bank: $t('common.bank2') }[h.kind] || $t('summary.investments')] += v;
    }
    const owed = debts.reduce((s, d) => s + (d.base || 0), 0); if (owed) g[$t('summary.debts')] = -owed;
    const inv = $t('summary.investments'), known = holdings.some((h) => h.kind !== 'pension' && h.kind !== 'bank' && h.value != null) || ((portfolio[0] || {}).closed || []).length > 0;
    const kinds = { [$t('summary.pensionSavings')]: 'pension', [$t('common.bank2')]: 'bank' }, unknown = (part) => { const l = holdings.filter((h) => h.kind === kinds[part]); return l.length > 0 && l.every((h) => h.value == null); };          // accounts without a single value: unknown, never 0
    return Object.entries(g).map(([part, value]) => ({ part, value: (part === inv && !known) || unknown(part) ? null : Math.round(value) }));
  },
});
dash.calc('invested_now', {
  inputs: ['transactions'],
  title: 'Invested this month',
  description: 'Card purchases in the Investing category (for example Bitcoin through MoonPay) during the current month.',
  fn: (transactions) => {
    const cur = window.MNH.thisMonth();
    const rows = transactions.filter((t) => t.category === 'Investing' && t.date.slice(0, 7) === cur).sort((a, b) => b.date.localeCompare(a.date));
    return [{ month: cur, total: Math.round(rows.reduce((s, t) => s + t.amount, 0) * 100) / 100, count: rows.length, items: rows.slice(0, 3).map((t) => ({ date: t.date, what: t.what || t.merchant, amount: t.amount })) }];
  },
});

(function () {
  const M = window.MN, H = window.MNH;
  const HE_CAT = window.ArnakText.cats;
  const CAT_COL = { 'Food & Drinks': '#EE5F1E', Hobbies: '#F6A04D', Travel: '#4FA3FF', Shopping: '#B983FF', Subscriptions: '#3DD68C', Health: '#FF6B9A', Transport: '#FFD166', Bills: '#8BD3DD', 'Going out': '#F28482', Studies: '#9AD1A8', Other: '#7A7C82' };
  const one = (id) => { const d = dash.data(id); return d.status === 'ok' && d.data[0] ? d.data[0] : null; };
  const val = (e, id, f, fmt) => { const d = dash.data(id); if (d.status === 'loading') return; e.classList.remove('dash-skeleton'); const r = one(id); e.textContent = r && r[f] != null ? fmt(r[f]) : '—'; };
  const monShortName = (m) => (m ? $d({ month: 'long', timeZone: 'UTC' }).format(new Date(m + '-01T00:00:00Z')) : '');

  /* ---- summary tiles ---- */
  dash.draw('s_worth', (e) => { val(e, 'worth', 'total', (v) => M.ils(v)); const r = one('worth'), p = !!(r && r.missing && r.missing.length);
    e.classList.toggle('mn-part', p); if (p) e.title = $t('summary.partialMissing', { x: r.missing.join(', ') }); else e.removeAttribute('title'); });
  dash.draw('s_mix', (box) => {
    const d = dash.data('worth_mix'); box.replaceChildren(); if (d.status !== 'ok') return;
    const cols = ['#AE3EF6', '#4FA3FF', '#3DD68C', '#FF6B6B'], rows = d.data.filter((r) => r.value);
    const bar = M.el('div', 'sv-mix'); bar.setAttribute('aria-hidden', 'true');
    const lg = M.el('div', 'sv-mixl' + (rows.length > 3 ? ' sv-four' : ''));
    d.data.forEach((r, i) => {
      if (!r.value) return;                                                      // an overdraft has no width in the bar, but it is written
      if (r.value > 0) { const seg = M.el('i'); seg.style.flex = String(r.value); seg.style.background = cols[i]; bar.append(seg); }
      const it = M.el('span'); const sw = M.el('span', 'sv-sw'); sw.style.background = cols[i];
      const b = M.el('b', 'n', M.ils(r.value)); b.dataset.source = 'worth_mix'; b.dataset.field = 'value'; b.dataset.where = 'part=' + encodeURIComponent(r.part);
      it.append(sw, document.createTextNode(r.part + ' '), b); lg.append(it);
    });
    if (rows.length) box.append(bar, lg);
  });
  /* a large amount in a narrow card gets smaller, never cut */
  const FIT = new Map(), sizes = window.ResizeObserver ? new ResizeObserver((l) => l.forEach((x) => { const e = FIT.get(x.target); if (e) fit(e); })) : null;
  const fit = (e) => { const b = e.closest('.sv-v'); if (!b) return; if (sizes && !FIT.has(b.parentElement)) { FIT.set(b.parentElement, e); sizes.observe(b.parentElement); } b.style.fontSize = ''; b.classList.remove('wrap', 'under');
    /* its mark goes under it first. An amount that is still too wide at 12 px goes on to a second line */
    for (let i = 0; i < 5; i++) { const w = e.getBoundingClientRect().width, room = b.clientWidth, now = parseFloat(getComputedStyle(b).fontSize); if (!room || w <= room) return; if (e.classList.contains('mn-part') && !b.classList.contains('under')) { b.classList.add('under'); continue; } if (now <= 12) { b.classList.add('wrap'); return; } b.style.fontSize = Math.max(12, Math.floor(now * room / w * 10) / 10 - 0.3) + 'px'; } };
  dash.draw('s_inc', (e) => { val(e, 'month_cmp', 'income', (v) => M.ils(v, true)); const r = one('month_cmp'); M.lost(e, r ? r.missing_in : 0, M.span(r), 0, r ? r.unread_in : 0); fit(e); });
  dash.draw('s_exp', (e) => { val(e, 'month_cmp', 'expense', (v) => M.ils(v, true)); const r = one('month_cmp') || {}; M.lost(e, r.missing_out, r.expense == null ? '' : M.spentSpan(r), r.missing_bills, r.unread_out); fit(e); });
  /* a running month is compared with the same days: '1–21 ב' before the month's name */
  /* never beyond the last day of that month: on 30 March February has its whole month */
  window.mnSpan = (r) => { const p = r.prev_month, end = p ? new Date(Date.UTC(+p.slice(0, 4), +p.slice(5), 0)).getUTCDate() : 31, d = r.through_day; return d && d < end ? $t('summary.text2', { x: (d > 1 ? '1–' : ''), x2: d }) : ''; };
  /* a row of month_cmp as its income is compared */
  window.mnIncomeCmp = (r) => (r ? { ...r, through_day: 'through_in' in r ? r.through_in : r.through_day, covered: !!r.covered_in } : r);
  /* the longest of these that fits: "1–13 Dec vs. 1–13 Nov", "1–13 Dec vs. Nov", "vs. 1–13 Nov", "1–13 Nov" */
  const vsText = (e, r) => {
    const w = r && r.prev_month ? window.mnSpan(r) : '', prev = w && M.monShort(r.prev_month);
    const texts = !r || !r.prev_month ? ['—'] : [...(w && r.covered ? [w + prev, prev].map((b) => $t('summary.vsSame', { a: w + M.monShort(r.month), b })) : [$t('summary.vs', { x: w, month: monShortName(r.prev_month) })]), ...(w ? [$t('summary.vs2') + w + prev, w + prev] : [])];
    for (const t of texts) { e.textContent = t; if (e.scrollWidth <= e.clientWidth) break; }
  };
  dash.draw('s_vs1', (e) => vsText(e, window.mnIncomeCmp(one('month_cmp'))));
  dash.draw('s_vs2', (e) => vsText(e, one('month_cmp')));
  dash.draw('s_inc_chip', (e) => {
    e.replaceChildren(); const r = one('month_cmp'); if (!r) return;
    if (r.income_change == null) { e.append(M.el('span', 'mn-chip flat', $t(r.income == null && r.missing_in ? 'summary.cantCompare' : r.income == null ? (M.netOf(r).why === 'none' ? 'common.noIncomeRecorded' : 'common.noIncomeData') : r.income === 0 ? 'phone.noIncome' : r.unlike_in || r.behind_in || r.from || r.until ? 'summary.cantCompare' : 'summary.noEarlierData'))); return; }
    const c = M.chip(r.income_change); if (c) e.append(c);
  });
  dash.draw('s_exp_chip', (e) => {
    e.replaceChildren(); const r = one('month_cmp'); if (!r) return;
    if (r.expense_change == null) { e.append(M.el('span', 'mn-chip flat', $t(r.unspent && dash.data('transactions').data.length ? 'common.noStatementYet' : r.expense == null && !r.missing_out ? 'common.noSpendingData' : r.unlike_out || r.behind_out || r.spent_until ? 'summary.cantCompare' : 'summary.noEarlierData'))); return; }
    const c = M.chip(r.expense_change, true); if (c) e.append(c);
  });
  dash.draw('s_net', (e) => {
    const r = one('month_cmp'), v = r ? M.netOf(r).v : null; M.lost(e, r ? r.missing_in + r.missing_out : 0, [M.span(r), v == null ? '' : M.spentSpan(r)].filter(Boolean).join(' · '), r && r.missing_bills, r && (r.unread_in || 0) + (r.unread_out || 0)); e.classList.remove('sv-pos', 'sv-neg'); if (v == null) { e.textContent = '—'; return; }
    e.textContent = (v > 0 ? '+' : v < 0 ? '−' : '') + M.ils(Math.abs(v));
    e.classList.toggle('sv-pos', v > 0); e.classList.toggle('sv-neg', v < 0);
  });
  dash.draw('s_flow_cap', (e) => {
    const r = one('month_cmp'); if (!r) { e.textContent = '—'; return; }
    const none = M.netOf(r).why === 'none'; e.classList.toggle('no-inc', none); if (none || M.span(r)) { e.textContent = none ? $t('common.noIncomeRecorded') : M.span(r); return; }
    if (r.net == null && ((r.expense == null && r.missing_out) || (r.income == null && r.missing_in))) { e.textContent = M.lostWords(r.missing_in + r.missing_out, r.missing_bills, (r.unread_in || 0) + (r.unread_out || 0)); return; }
    e.textContent = $t('summary.12MonthsTo2', { month: (r.net == null ? $t(r.expense == null && r.income != null ? 'summary.noSpendingDataFor' : 'summary.noIncomeDataFor') : r.net >= 0 ? $t('summary.leftOverIn') : $t('summary.shortIn')) + monShortName(r.month), month2: H.monthName(r.month) });
  });
  dash.draw('s_recent', (box) => {
    const d = dash.data('recent'); if (d.status === 'loading') return;
    box.replaceChildren();
    if (d.status === 'error') { M.failed(box, $t('summary.yourPurchases')); return; }
    if (d.status !== 'ok' || !d.data.length) { box.append(M.el('div', 'mn-empty', $t('summary.noPurchases'))); return; }
    for (const r of d.data) {
      const row = M.el('div', 'mn-bill'); row.dataset.source = 'recent'; row.dataset.where = 'row=' + r.row;
      const t = M.el('div', 'mn-bt', r.merchant.replace(/\s*\(.*?\)\s*/g, ' ').trim());
      t.append(M.el('small', null, (HE_CAT[r.category] || r.category) + ' · ' + M.dayShort(r.date)));
      const a = M.el('div', 'mn-ba n', M.ils(-r.amount, true)); a.dataset.field = 'amount';
      if (r.what) { const w = M.el('small', null, String(r.what).slice(0, 26)); w.style.direction = 'rtl'; a.append(w); }
      row.append(M.brand(r.merchant, r.category), t, a); box.append(row);
    }
  });

  /* ---- bank: income and categories for the month picked above the purchases ---- */
  const bankMonth = () => {
    if (window.MN_VIEW && window.MN_VIEW.buyMonth) return window.MN_VIEW.buyMonth;
    const d = dash.data('buy_months'); return d.status === 'ok' && d.data.length ? window.mnLatest(d.data) : H.thisMonth();
  };
  const incRows = () => { const d = dash.data('income'); return d.status === 'ok' ? d.data.filter((t) => t.date.slice(0, 7) === bankMonth()).sort((a, b) => a.date.localeCompare(b.date)) : null; };
  dash.draw('bank_month_pick', (sel) => {
    const d = dash.data('buy_months'); if (d.status !== 'ok' || !d.data.length) return;
    sel.replaceChildren(...d.data.map((r) => new Option(H.monthName(r.month), r.month)));
    sel.value = bankMonth();
    sel.onchange = () => { window.MN_VIEW.buyMonth = sel.value; window.MN_VIEW.bankCat = null; ['bank_cards', 'buy_month', 'buy_rows', 'buy_count', 'buy_filter', 'bank_cats', 'bk_cat_total', 'bk_in_month', 'bk_in_total', 'bk_in_list'].forEach((n) => dash.draw(n)); };
  });
  dash.draw('bk_in_month', (e) => { e.textContent = $t('common.incomeIn', { month: H.monthName(bankMonth()) }); });
  dash.draw('bk_cat_month', (e) => { e.textContent = H.monthName(bankMonth()); });
  dash.draw('bk_cat_total', (e) => {
    const d = dash.data('spent_rows'); if (d.status !== 'ok') { e.textContent = '—'; return; }
    const m = bankMonth(), gone = window.mnLost('spending', (t) => t.date.slice(0, 7) === m && window.mnCardOk(t)); const S = M.spentOf(m); e.textContent = !d.data.length || S.unspent ? '—' : M.ils(window.mnTotal(d.data.filter((t) => t.date.slice(0, 7) === m && t.category !== 'Investing' && window.mnCardOk(t)), gone)); M.lost(e, gone, S.words);
  });
  dash.draw('bk_in_total', (e) => { const r = incRows(), c = M.incomeOf(bankMonth()), gone = window.mnLost('income', (t) => t.date.slice(0, 7) === bankMonth()); e.textContent = r && (r.length || c.known || c.from || c.until) ? M.ils(window.mnTotal(r, gone), true) : '—'; M.lost(e, r ? gone : 0, r ? M.span(c) : ''); });
  { const tog = document.querySelector('.bk-in-tog'), lst = document.getElementById('bk-in-list');
    if (tog && lst) tog.onclick = () => { const o = tog.getAttribute('aria-expanded') !== 'true'; tog.setAttribute('aria-expanded', String(o)); if (o) { window.mnMove.stop(lst); lst.hidden = false; dash.draw('bk_in_list'); window.mnMove.fold(lst, true); } else window.mnMove.fold(lst, false, () => { lst.hidden = true; }); }; }
  dash.draw('bk_in_list', (box) => {
    const r = incRows(); box.replaceChildren(); if (!r) return;
    if (!r.length) { box.append(M.el('div', 'mn-empty', $t(M.incomeOf(bankMonth()).known ? 'summary.noIncomeRecordedThisMonth2' : 'summary.noIncomeData'))); return; }
    for (const t of r) {
      const row = M.el('div', 'mn-bill'); row.dataset.source = 'income'; row.dataset.where = 'row=' + t.row;
      const lg = M.el('span', 'mn-lg'); lg.style.background = '#12301F'; lg.style.color = '#3DD68C'; lg.textContent = '+';
      const he = /reserve/i.test(t.from) ? $t('common.reserveDutyPay') : t.from;
      const tt = M.el('div', 'mn-bt', he); tt.append(M.el('small', null, M.dayShort(t.date)));
      const a = M.el('div', 'mn-ba n up', '+' + M.ils(t.amount, true)); a.dataset.field = 'amount'; a.style.color = 'var(--ok)';
      row.append(lg, tt, a); box.append(row);
    }
  });
  const redrawBank = () => ['bank_cards', 'bank_cats', 'bk_cat_total', 'buy_rows', 'buy_count', 'buy_filter'].forEach((n) => dash.draw(n));
  /* his cards as a 3D carousel: "all cards" first, then each card as it really looks; the card in the middle is the one the bank page shows */
  const CARD_IMG = {}; for (const c of window.ArnakAccounts.cards(window.ARNAK_ME)) if (c.src || c.name) CARD_IMG[c.id] = c;
  const otherBank = () => ['bank_cats', 'bk_cat_total', 'buy_rows', 'buy_count', 'buy_filter'].forEach((n) => dash.draw(n));
  const cardFace = (c) => {
    const info = CARD_IMG[c], face = M.el('div', 'cc-face' + (info && info.src ? '' : ' plain'));
    if (info && info.src) { const img = document.createElement('img'); img.src = info.src; img.alt = ''; img.decoding = 'async'; img.draggable = false; img.onerror = () => { img.remove(); face.classList.add('plain'); }; face.append(img); }
    const num = M.el('span', 'cc-num', '•••• ' + c); num.dir = 'ltr'; face.append(num);
    return face;
  };
  dash.draw('bank_cards', (box) => {
    const d = dash.data('transactions'); if (d.status === 'loading') return;
    if (box._ccStop) box._ccStop();
    box.replaceChildren();
    if (d.status !== 'ok') { if (d.status === 'error') M.failed(box, $t('summary.yourCards')); return; }
    const m = bankMonth(), V = window.MN_VIEW, cards = {}, all = { n: 0, sum: 0 };
    for (const t of d.data) {
      if (t.date.slice(0, 7) === m && t.category !== 'Investing' && !t.direct) { all.n++; all.sum += t.amount; }          // all cards: rent that left the bank is on none of them
      const c = window.mnCardOf(t); if (c.length !== 4) continue;
      const k = cards[c] || (cards[c] = { n: 0, sum: 0, last: '' });
      if (t.date > k.last) k.last = t.date;
      if (t.date.slice(0, 7) === m && t.category !== 'Investing') { k.n++; k.sum += t.amount; }
    }
    for (const t of window.mnLost('spending')) { const c = window.mnCardOf(t); if (c.length === 4 && t.why !== 'bill') { const k = cards[c] || (cards[c] = { n: 0, sum: 0, last: '' }); if (t.date > k.last) k.last = t.date; } }          // a card whose purchases all wait for a rate is still a card
    /* one or two cards: as they were used. More: the owner's order */
    const known = window.ArnakAccounts.cards(window.ARNAK_ME, Object.fromEntries(Object.entries(cards).map(([c, k]) => [c, k.last]))).map((c) => c.id); for (const c of known) cards[c] = cards[c] || { n: 0, sum: 0, last: '' };
    const list = known.length > 2 ? known : known.sort((a, b) => (CARD_IMG[b] ? 1 : 0) - (CARD_IMG[a] ? 1 : 0) || cards[b].last.localeCompare(cards[a].last));
    if (!list.length) { box.append(M.el('div', 'mn-empty', $t('summary.noCardsInTheData'))); return; }
    if (V.card && !list.includes(V.card)) V.card = null;
    const items = [{ key: null, name: $t('summary.allCards'), k: all }].concat(list.map((c) => ({ key: c, name: (CARD_IMG[c] && CARD_IMG[c].name) || $t('summary.card', { x: c }), k: cards[c] })));
    let active = Math.max(0, items.findIndex((it) => it.key === V.card)), pos = active, raf = 0;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const stage = M.el('div', 'cc-stage'); stage.tabIndex = 0;
    stage.setAttribute('role', 'region'); stage.setAttribute('aria-roledescription', 'carousel'); stage.setAttribute('aria-label', $t('common.myCards'));
    const els = items.map((it, i) => {
      const slot = M.el('div', 'cc-slot');
      const b = M.el('button', 'cc-card'); b.type = 'button'; b.setAttribute('aria-label', it.key ? $t('summary.endingIn', { name: it.name, x: it.key }) : it.name);
      if (it.key) b.append(cardFace(it.key));
      else { const f = M.el('div', 'cc-face cc-all'); list.slice(0, 3).forEach((c, j) => { const mini = cardFace(c); mini.classList.add('cc-mini'); mini.style.setProperty('--j', j); f.append(mini); }); f.append(M.el('span', 'cc-alln', $t('summary.allCards'))); b.append(f); }
      b.addEventListener('click', () => { const n = items.length; let d = ((i - active) % n + n) % n; if (d > n / 2) d -= n; go(active + d); });
      slot.append(b); stage.append(slot); return { slot, b };
    });
    const nm = M.el('div', 'cc-name'), amt = M.el('div', 'cc-amt n'), sub = M.el('small', 'cc-sub');
    const prev = M.el('button', 'cc-arr'), next = M.el('button', 'cc-arr'), count = M.el('p', 'cc-count n'); count.setAttribute('aria-live', 'polite');
    prev.type = next.type = 'button'; prev.setAttribute('aria-label', $t('summary.previousCard')); next.setAttribute('aria-label', $t('summary.nextCard'));
    const chev = (d) => { const v = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); v.setAttribute('viewBox', '0 0 24 24'); v.setAttribute('width', '16'); v.setAttribute('height', '16'); v.setAttribute('aria-hidden', 'true'); v.setAttribute('fill', 'none'); v.setAttribute('stroke', 'currentColor'); v.setAttribute('stroke-width', '2'); v.setAttribute('stroke-linecap', 'round'); v.setAttribute('stroke-linejoin', 'round'); const pth = document.createElementNS('http://www.w3.org/2000/svg', 'path'); pth.setAttribute('d', d); v.append(pth); return v; };
    const RTL = window.ArnakText.rtl, fwd = RTL ? 1 : -1, R = chev('m9 6 6 6-6 6'), L = chev('m15 6-6 6 6 6'); prev.append(RTL ? R : L); next.append(RTL ? L : R);
    const info = M.el('div', 'cc-info'); const txt = M.el('div'); txt.append(nm, sub);
    const nav = M.el('div', 'cc-nav'); nav.append(prev, count, next);
    info.append(txt, amt, nav);
    const paint = () => {
      const w = Math.min(250, stage.clientWidth * 0.58 || 250);
      els.forEach((e, i) => {
        const n = els.length; let dd = i - pos; if (n > 2) dd = ((dd % n) + n * 1.5) % n - n / 2; const a = Math.min(Math.abs(dd), 3);
        e.slot.style.transform = `translate3d(${-dd * fwd * w * 0.62}px,0,${-a * 120}px) rotateY(${fwd * Math.max(-1, Math.min(1, dd)) * Math.min(a, 1.4) * 34}deg) scale(${1 - a * 0.05})`;
        e.slot.style.opacity = a > 2.2 ? String(Math.max(0, 3 - a) / 0.8) : '1';
        e.slot.style.filter = `brightness(${1 - Math.min(a, 1.5) * 0.3})`;
        e.slot.style.zIndex = String(100 - Math.round(a * 10));
      });
    };
    const loop = () => { pos += (active - pos) * (reduce ? 1 : 0.14); if (Math.abs(active - pos) < 0.002) pos = active; paint(); raf = pos === active ? 0 : requestAnimationFrame(loop); };
    const N = items.length, wrapI = (x) => ((x % N) + N) % N;
    const go = (t) => {
      if (N <= 2) t = Math.max(0, Math.min(N - 1, t));
      const changed = wrapI(t) !== wrapI(active); active = t; const i = wrapI(t);
      const it = items[i]; els.forEach((e, j) => { e.b.setAttribute('aria-current', String(j === i)); e.b.tabIndex = j === i ? 0 : -1; });
      nm.textContent = it.name; const gone = window.mnLost('spending', (t) => t.date.slice(0, 7) === m && t.tab !== 'Bank' && (!it.key || window.mnCardOf(t) === it.key)); const S = M.spentOf(m); amt.textContent = d.data.length && !S.unspent && (it.k.n || !gone.length) ? M.ils(it.k.sum) : '—'; M.lost(amt, gone, it.key ? '' : S.words); sub.textContent = it.k.n + (it.k.n === 1 ? $t('summary.purchaseIn') : $t('summary.purchasesIn')) + H.monthName(m);
      count.textContent = (i + 1) + ' / ' + items.length; prev.disabled = N <= 2 && i === 0; next.disabled = N <= 2 && i === N - 1;
      if (!raf) raf = requestAnimationFrame(loop);
      if (changed) { V.card = it.key; otherBank(); }
    };
    prev.addEventListener('click', () => go(active - 1)); next.addEventListener('click', () => go(active + 1));
    stage.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') { e.preventDefault(); go(active + fwd); } if (e.key === 'ArrowRight') { e.preventDefault(); go(active - fwd); } });
    let sx = null;
    stage.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') sx = e.clientX; });
    stage.addEventListener('pointercancel', () => { sx = null; });
    stage.addEventListener('pointerup', (e) => { if (sx == null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 40) go(active + (dx > 0 ? fwd : -fwd)); });
    const ro = new ResizeObserver(() => paint()); ro.observe(stage);
    box._ccStop = () => { ro.disconnect(); if (raf) cancelAnimationFrame(raf); };
    box.append(stage, info);
    go(active); paint();
  });
  dash.draw('bank_cats', (box) => {
    const d = dash.data('spent_rows'); if (d.status === 'loading') return;
    box.replaceChildren();
    if (d.status !== 'ok') { if (d.status === 'error') M.failed(box, $t('common.yourCategories')); return; }
    const m = bankMonth(), by = {};
    for (const t of d.data) if (t.date.slice(0, 7) === m && t.category !== 'Investing' && window.mnCardOk(t)) by[t.category || 'Other'] = (by[t.category || 'Other'] || 0) + t.amount;
    const all = Object.entries(by).sort((a, b) => b[1] - a[1]);
    if (!all.length) { const gone = window.mnLost('spending', (t) => t.date.slice(0, 7) === m && window.mnCardOk(t)); box.append(M.el('div', 'mn-empty', gone.length ? M.lostWords(gone) : $t(M.spentOf(m).unspent && d.data.length ? 'common.noStatementYet' : 'summary.noPurchasesThisMonth'))); return; }
    const total = all.reduce((s, x) => s + x[1], 0), top = all[0][1];
    for (const [c, v] of all) {
      const b = M.el('button', 'bk-cat' + (window.MN_VIEW.bankCat === c ? ' on' : '')); b.type = 'button';
      b.setAttribute('aria-pressed', String(window.MN_VIEW.bankCat === c));
      const r = M.el('div', 'r'); const sw = M.el('span', 'sv-sw'); sw.style.background = CAT_COL[c] || M.catColor(c);
      r.append(sw, M.el('span', null, HE_CAT[c] || c), M.el('span', 'n', M.ils(v)), M.el('small', 'n', M.part(v, total, top)));
      const trk = M.el('div', 'bk-trk'); const fill = M.el('b'); fill.style.width = Math.max(3, (v / top) * 100) + '%'; fill.style.background = CAT_COL[c] || M.catColor(c); trk.append(fill);
      b.append(r, trk);
      b.addEventListener('click', () => { window.MN_VIEW.bankCat = window.MN_VIEW.bankCat === c ? null : c; redrawBank(); });
      box.append(b);
    }
  });
  dash.draw('buy_filter', (e) => {
    e.replaceChildren();
    const cd = window.MN_VIEW && window.MN_VIEW.card;
    if (cd) { const f = M.el('button', 'bk-f'); f.type = 'button'; const t = M.el('span', null, '•••• ' + cd); t.dir = 'ltr'; f.append(t, document.createTextNode(' ✕')); f.setAttribute('aria-label', $t('summary.showAllCards')); f.addEventListener('click', () => { window.MN_VIEW.card = null; redrawBank(); }); e.append(f); }
    const c = window.MN_VIEW && window.MN_VIEW.bankCat; if (!c) return;
    const b = M.el('button', 'bk-f'); b.type = 'button'; b.append(document.createTextNode((HE_CAT[c] || c) + ' ✕')); b.setAttribute('aria-label', $t('summary.removeFilter', { category: (HE_CAT[c] || c) }));
    b.addEventListener('click', () => { window.MN_VIEW.bankCat = null; redrawBank(); });
    e.append(b);
  });

  /* ---- wealth: invested this month ---- */
  dash.draw('inv_month', (e) => { e.textContent = $t('summary.investedIn', { month: H.monthName(H.thisMonth()) }); });
  dash.draw('inv_total', (e) => { const r = one('invested_now'); if (r && !r.count && !window.ArnakText.home) { e.classList.remove('dash-skeleton'); e.textContent = '—'; return; } /* the broker's own movements can't be read in this currency yet: not known, so not 0 */ val(e, 'invested_now', 'total', (v) => M.ils(v, true)); });
  dash.draw('inv_sub', (e) => {
    const r = one('invested_now'); if (!r || (!r.count && !window.ArnakText.home)) { e.textContent = '—'; return; }
    e.textContent = r.count ? r.count + (r.count === 1 ? $t('summary.investmentThisMonth') : $t('summary.investmentsThisMonth')) + ' · ' + r.items.map((x) => M.dayShort(x.date) + ' ' + M.ils(x.amount)).join(' · ') : $t('summary.nothingInvestedThisMonthYet');
  });
})();

