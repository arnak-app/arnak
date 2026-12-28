/* ---------- Arnak phone app (≤640px): dedicated phone screens built from the app's own data ----------
   Each page gets a .m3 block (hero · chart · sections of grouped rows). Desktop sections stay hidden on the phone.
   Rebuilt on every data change (dash.onData) and page change (mn:go).
   Everything is tappable: rows open the app's details window (holdings, watchlist) or a bottom sheet (purchases,
   categories, cards, merchants, subscriptions, funds). The investments chart can be scrubbed with a finger.
   Photo + bell live in the "More" sheet; there is no header on the phone. */
(function () {
  const phone = matchMedia('(max-width:640px)');
  const M = window.MN, el = M.el;
  const NAV = window.ArnakModules, extra = () => NAV.phone().more;
  const HE = window.ArnakText.cats;
  const D = (id) => { try { const r = dash.data(id); return r && r.status === 'ok' ? r.data : null; } catch (e) { return null; } };
  const one = (id) => { const d = D(id); return Array.isArray(d) ? d[0] : d; };
  const cur = () => { const p = document.querySelector('.mn-main > .mn-page:not([hidden])'); return p ? p.id : 'summary'; };
  const ils = (v, d) => M.ils(v, d);
  const pct = (x) => '\u2066' + (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x * 100).toFixed(1) + '%\u2069';
  const monthLong = (m) => $d({ month: 'long', timeZone: 'UTC' }).format(new Date(m + '-01T00:00:00Z'));
  const monthYear = (m) => $d({ month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(m + '-01T00:00:00Z'));
  const go = (id) => { const b = document.getElementById('nav-' + id); if (b) b.click(); };
  const amt = (t) => (t.amount < 0 ? '+' + ils(-t.amount, 1) : ils(t.amount, 1));
  const S = () => window.ArnakState || { get: (k, d) => d, set: () => {} };

  /* haptics: Android vibrates; on iPhone a hidden switch gives a tick where Safari still allows it (iOS 17.4–26.4) */
  const hap = (() => {
    let lab = null;
    return () => {
      try {
        if (navigator.vibrate) { navigator.vibrate(8); return; }
        if (!lab) { lab = document.createElement('label'); lab.setAttribute('aria-hidden', 'true'); lab.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;pointer-events:none'; const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); i.tabIndex = -1; lab.append(i); document.body.append(lab); }
        lab.click();
      } catch (e) {}
    };
  })();
  window.mnHaptic = hap;

  /* building blocks */
  function hero(label, value, delta) {
    const h = el('div', 'm3-hero'); const big = el('div', 'm3-big n', value); h.append(el('div', 'm3-lbl', label), big);
    const d = el('div', 'm3-delta'); if (delta) d.append(...delta); h.append(d);
    h.big = big; h.delta = d; if (window.ArnakSettingsUI) h.firstChild.append(window.ArnakSettingsUI.eye('m3-eye')); return h;
  }
  const span = (cls, t) => el('span', cls, t);
  function section(title, more, body) {
    const s = el('section', 'm3-sec'); const sh = el('div', 'm3-sh'); sh.append(el('h2', '', title));
    if (more) { const b = el('button', '', $t('phone.seeAll')); b.type = 'button'; b.onclick = () => { hap(); more(); }; sh.append(b); }
    s.append(sh, body); return s;
  }
  function row(o) {
    const r = el('div', 'm3-row' + (o.tap ? ' m3-tap' : '') + (o.sm ? ' sm' : ''));
    if (o.logo) r.append(o.logo); else if (o.dot) { const d = el('span', 'dot'); d.style.background = o.dot; r.append(d); }
    const tx = el('div', 'tx'); tx.append(el('div', 'nm', o.name)); if (o.sub) tx.append(el('div', 'sb', o.sub));
    if (o.bar != null) { const t = el('div', 'trk'); const i = el('i'); i.style.width = Math.max(2, o.bar * 100) + '%'; i.style.background = o.barColor || 'var(--acc)'; t.append(i); tx.append(t); }
    r.append(tx);
    if (o.spark) r.append(o.spark);
    const vl = el('div', 'vl n'); const b = el('b', o.vcls || '', o.value); vl.append(b); if (o.vsub) vl.append(el('small', o.vsubcls || '', o.vsub));
    r.append(vl);
    if (o.tap) { r.tabIndex = 0; r.setAttribute('role', 'button'); r.onclick = () => { hap(); o.tap(); }; r.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); o.tap(); } }; const ch = el('span', 'chev'); ch.setAttribute('aria-hidden', 'true'); r.append(ch); }
    return r;
  }
  const grp = (...rows) => { const g = el('div', 'm3-grp'); g.append(...rows); return g; };
  const empty = (t) => grp(el('div', 'm3-empty', t));
  const purchaseRow = (t, withDate, open) => row({ logo: M.brand(t.merchant, t.category), name: t.merchant, sub: (HE[t.category] || t.category) + (withDate ? ' · ' + M.dayShort(t.date) : ''), value: amt(t), vcls: t.amount < 0 ? 'p' : '', tap: () => (open || purchaseSheet)(t) });
  function dayGroups(list, byMonth) {
    const g = el('div', 'm3-grp'); let key = null;
    M.parts(list, (t) => { const k = byMonth ? String(t.date).slice(0, 7) : t.date; if (k !== key) { key = k; g.append(el('div', 'm3-day', byMonth ? monthYear(k) : M.dayShort(t.date))); } g.append(purchaseRow(t, byMonth)); }, (b) => { g.append(b); });
    return g;
  }
  const txs = () => (D('transactions') || []).filter((t) => t && t.date);

  /* what a total leaves out, for lack of an exchange rate or of a card's purchases: a word beside it, and the reason in the sheet behind it */
  const lostIn = (kind, m, test) => window.mnLost(kind, (t) => t.date.slice(0, 7) === m && (!test || test(t))), partial = (n) => ((Array.isArray(n) ? n.length : n) ? { vsub: $t('common.partial'), vsubcls: 'm3-part' } : {});
  /* the income of a month: unknown is a dash, a real 0 is said in words, and a part of a month says which part */
  const incomeRow = (name, mc, sub) => row({ name, value: mc.income == null ? '—' : mc.income ? '+' + ils(mc.income) : ils(0), vcls: mc.income ? 'p' : '', vsub: M.span(mc) || (mc.income == null ? $t(M.netOf(mc).why === 'none' ? 'common.noIncomeRecorded' : 'common.noIncomeData') : mc.income ? sub : $t('phone.noIncome')), vsubcls: M.span(mc) ? 'm3-part' : '', ...partial(mc.missing_in), sm: true, tap: () => incomeSheet(mc.month) });

  /* ---------- bottom sheet ---------- */
  const sheet = el('div', 'm3-sheet m3-sh2'); sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true');
  sheet.innerHTML = '<div class="bg"></div><div class="pn"><div class="gr"></div><button class="x" type="button" aria-label="' + $t('common.close') + '"></button><div class="bd"></div></div>';
  const pnl = sheet.querySelector('.pn'), body = sheet.querySelector('.bd');
  let sheetOnClose = null;
  function openSheet(title, build, onClose, cls) {
    sheet.classList.toggle('st-on', cls === 'st-on'); body.replaceChildren(); if (title) { const h = el('div', 'm3-sht', title); body.append(h); sheet.setAttribute('aria-label', title); }
    sheetOnClose = onClose || null; sheet.classList.remove('quick'); sheet.classList.add('open'); document.documentElement.classList.add('m3-lock');
    build(body); pnl.scrollTop = 0;
  }
  function closeSheet(quick) { if (!sheet.classList.contains('open')) return; sheet.classList.toggle('quick', quick === true); sheet.classList.remove('open'); document.documentElement.classList.remove('m3-lock'); const f = sheetOnClose; sheetOnClose = null; if (f) f(); }
  sheet.querySelector('.bg').addEventListener('click', closeSheet);
  sheet.querySelector('.x').addEventListener('click', () => { hap(); closeSheet(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(true); });
  { let y0 = null; pnl.addEventListener('touchstart', (e) => { y0 = (e.target.closest('.st-body') || pnl).scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
    pnl.addEventListener('touchend', (e) => { if (y0 != null && e.changedTouches[0].clientY - y0 > 80) closeSheet(); y0 = null; }); }

  function sheetHero(b, label, value, sub, logo, lost) {
    const h = el('div', 'm3-hero m3-shhero'); if (logo) { logo.classList.add('m3-shlogo'); h.append(logo); }
    h.append(el('div', 'm3-lbl', label), el('div', 'm3-big n', value)); if (sub) { const d = el('div', 'm3-delta'); d.append(span('t', sub)); h.append(d); } if (lost && lost.length) h.append(el('div', 'm3-part', M.lostWords(lost)));
    b.append(h);
  }
  const kv = (pairs) => grp(...pairs.filter((p) => p[1] != null && p[1] !== '').map(([k, v]) => { const r = el('div', 'm3-row sm m3-kv'); r.append(el('div', 'tx', k)); r.append(el('div', 'vl', v)); return r; }));

  /* what perf.js builds its phone sheets from */
  window.M3KIT = { more: () => moreSheet(), close: () => closeSheet(), purchase: purchaseBody, settle, row, grp, section, openSheet, sheetHero, hap, render: () => renderCur() };
  const purchaseSheet = (t) => openSheet('', (b) => purchaseBody(b, t, purchaseSheet));
  function purchaseBody(b, t, open) {
      sheetHero(b, t.merchant, amt(t), (HE[t.category] || t.category) + ' · ' + M.dayHe(t.date), M.brand(t.merchant, t.category));
      const what = String(t.what || '').split(' | ')[0];
      b.append(kv([[$t('phone.what'), what], [$t('common.date'), M.dayHe(t.date)], [$t('common.category'), HE[t.category] || t.category], [$t('common.card'), t.card ? '•••• ' + t.card : ''], [$t('common.type'), t.amount < 0 ? $t('common.refund') : $t('phone.purchase')]]));
      const more = txs().filter((x) => x.merchant === t.merchant && x !== t).sort((a, c) => String(c.date).localeCompare(String(a.date)));
      if (more.length) { const s = section($t('phone.moreAt', { name: t.merchant }), null, grp(...more.slice(0, 8).map((x) => purchaseRow(x, true, open)))); b.append(s); }
  }
  function listSheet(title, label, list, opts) {
    openSheet('', (b) => {
      const direct = (opts && opts.direct) || [], lost = (opts && opts.lost) || [], tot = window.mnTotal(list.concat(direct), lost);
      sheetHero(b, label, ils(tot), $t('phone.text', { n: list.length, x: (opts && opts.sub ? ' · ' + opts.sub : '') }), opts && opts.logo, lost);
      if (opts && opts.img) { const im = el('img', 'm3-shimg'); im.src = opts.img; im.alt = ''; im.onerror = () => im.remove(); b.insertBefore(im, b.firstChild); }
      const sorted = list.slice().sort((a, c) => String(c.date).localeCompare(String(a.date)));
      b.append(section(title, null, sorted.length ? dayGroups(sorted, opts && opts.byMonth) : empty(lost.length ? M.lostWords(lost) : $t('phone.noPurchases'))));
      if (direct.length) b.append(section($t('phone.straightFromTheBank'), null, grp(...direct.map((t) => row({ logo: M.brand('', 'Bills'), name: t.what || $t('common.bank'), sub: M.dayShort(String(t.date).slice(0, 10)), value: ils(t.amount) })))));
    });
  }

  /* ---------- line chart with finger scrubbing ---------- */
  function lineChart(pts, up, onScrub) {
    const W = 400, H = 190, pad = 14;
    const vs = pts.map((p) => p.v), lo = Math.min(...vs), hi = Math.max(...vs), rg = hi - lo || 1;
    const X = (i) => 8 + (i / Math.max(1, pts.length - 1)) * (W - 16), Y = (v) => pad + (1 - (v - lo) / rg) * (H - pad * 2);
    const d = pts.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p.v).toFixed(1)).join('');
    const c = up ? '#3DD68C' : '#FF6B6B', id = 'g' + Math.random().toString(36).slice(2, 7);
    const box = el('div', 'm3-chart');
    box.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c + '" stop-opacity=".22"/><stop offset="1" stop-color="' + c + '" stop-opacity="0"/></linearGradient></defs>'
      + '<path d="' + d + 'L' + W + ' ' + H + 'L0 ' + H + 'Z" fill="url(#' + id + ')"/><path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="2.2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>';
    const dot = el('span', 'm3-dot'); dot.style.setProperty('--c', c); const line = el('span', 'm3-vl');
    box.append(line, dot);
    const place = (i) => { const x = X(i) / W * 100, y = Y(pts[i].v); dot.style.left = 'calc(' + x + '% - 5px)'; dot.style.top = (y - 5) + 'px'; line.style.left = x + '%'; return x; };
    place(pts.length - 1);
    let on = false, lastI = -1;
    const at = (e) => { const r = box.getBoundingClientRect(); const f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); return Math.round(f * (pts.length - 1)); };
    const move = (e) => {
      const i = at(e); if (i === lastI) return; lastI = i;
      const x = place(i); box.classList.add('scrub');
      if (onScrub) onScrub(i);
    };
    box.addEventListener('pointerdown', (e) => { on = true; lastI = -1; hap(); move(e); });
    box.addEventListener('pointermove', (e) => { if (on || e.pointerType === 'mouse') move(e); });
    const end = () => { if (!on && !box.classList.contains('scrub')) return; on = false; lastI = -1; box.classList.remove('scrub'); place(pts.length - 1); if (onScrub) onScrub(null); };
    box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end); box.addEventListener('pointerleave', end);
    return box;
  }
  function spark(hist, up) {
    if (!hist || hist.length < 2) return null;
    const lo = Math.min(...hist), hi = Math.max(...hist), rg = hi - lo || 1, W = 56, H = 24;
    const d = hist.map((v, i) => (i ? 'L' : 'M') + (i / (hist.length - 1) * W).toFixed(1) + ' ' + (2 + (1 - (v - lo) / rg) * (H - 4)).toFixed(1)).join('');
    const s = el('span', 'm3-spark'); s.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true"><path d="' + d + '" fill="none" stroke="' + (up ? '#3DD68C' : '#FF6B6B') + '" stroke-width="1.5" stroke-linejoin="round"/></svg>';
    return s;
  }

  /* ---------- pages ---------- */
  const R = {};
  R.summary = () => {
    const w = one('worth'), mix = D('worth_mix') || [], mc = one('month_cmp'), cash = D('cash') || [], rec = D('recent') || [], due = D('due') || [], dueRow = (p) => (p.sub ? subRow(p.sub) : row({ logo: M.brand(p.what, 'Bills'), name: p.what, sub: M.dueDay(p), value: ils(p.amount, 1) }));
    const f = document.createDocumentFragment(), F1 = window.ArnakFirst.on() && window.ArnakFirstUI; if (!w) return f;          // F1: a new owner's first dashboard (ui/first-steps.js)
    { const h = hero(F1 ? F1.title() : $t('common.netWorth'), w.total == null ? '—' : ils(w.total)); if (w.missing && w.missing.length) h.delta.append(el('span', 'm3-part', $t('phone.partialMissing', { x: w.missing.join(', ') }))); if (F1) h.delta.append(el('span', 't', F1.count())); f.append(h); }
    const COL = ['#AE3EF6', '#4FA3FF', '#3DD68C', '#FF6B6B']; const tot = mix.reduce((s, x) => s + Math.max(0, x.value), 0) || 1, kinds = new Set((D('holdings') || []).map((h) => h.kind)), gone = (x) => x.value == null || (!x.value && ((w.missing || []).includes(x.part) || (x === mix[1] && !kinds.has('pension'))));          // no pension account at all: a dash, not 0
    if (F1) f.append(F1.parts(go), F1.steps()); else {
    const bar = el('div', 'm3-mix'); mix.forEach((x, i) => { const s = el('i'); s.style.flex = Math.max(0, x.value) + ' 1 0'; s.style.background = COL[i]; bar.append(s); }); f.append(bar);
    f.append(grp(...mix.map((x, i) => row({ dot: COL[i], name: x.part, value: gone(x) ? '—' : ils(x.value), vsub: gone(x) || x.value < 0 ? '' : Math.round(x.value / tot * 100) + '%', sm: true, tap: i > 2 ? null : () => go(i === 0 ? 'stocks' : i === 1 ? 'pension' : 'bank') }))));
    }
    const off = F1 ? window.ArnakFirst.off() : [];
    if (mc && !off.includes('s-inc')) {
      const BAR = 72, bars = el('div', 'm3-bars'), lab = el('div', 'm3-barl'); const left = new Map(cash.map((c) => [c.month, M.leftOf(c)])), val = (c) => left.get(c.month).v, none = (c) => left.get(c.month).why === 'none', net = M.netOf(mc), hi = Math.max(...cash.map((c) => val(c) || 0), 0), lo = Math.min(...cash.map((c) => val(c) || 0), 0), all = hi - lo || 1, diff = (v, r = mc) => (v == null ? '' : r.covered && window.mnSpan(r) ? $t('phone.vsSame', { pct: pct(v), a: window.mnSpan(r) + M.monShort(r.month), b: M.monShort(r.prev_month) }) : $t('phone.vs', { pct: pct(v), x: window.mnSpan(r), month: monthLong(mc.prev_month) }));
      cash.forEach((c) => { const i = el('i'), v = val(c); i.style.height = v == null ? '3px' : Math.max(4, Math.abs(v) / all * 100) + '%'; i.style.background = v == null ? '#3A3B40' : v >= 0 ? '#3DD68C' : '#FF6B6B'; if (lo < 0) { i.style.marginBottom = Math.max(0, v < 0 ? -lo / all * BAR - Math.max(4, -v / all * BAR) : -lo / all * BAR) + 'px'; if (v < 0) i.style.borderRadius = '2px 2px 4px 4px'; } if (none(c)) { i.className = 'no-inc'; if (c.month !== mc.month) i.style.background = 'rgba(255,107,107,.45)'; } else if (c.month !== mc.month) i.style.opacity = '.45'; bars.append(i); lab.append(span(none(c) ? 'no-inc' : '', M.monShort(c.month).slice(0, 1))); });
      const g = grp(incomeRow($t('common.income'), mc, diff(mc.income_change, window.mnIncomeCmp(mc))),
        row({ name: $t('common.spending'), value: ils(mc.expense), vsub: mc.expense == null ? $t(mc.unspent && txs().length ? 'common.noStatementYet' : 'common.noSpendingData') : diff(mc.expense_change), ...partial(mc.missing_out || (mc.expense != null && mc.spent_until ? 1 : 0)), sm: true, tap: () => spentSheet(mc.month) }),
        row({ name: $t('phone.leftOver'), value: net.v == null ? '—' : (net.v > 0 ? '+' : '') + ils(net.v), vcls: !net.v ? '' : net.v > 0 ? 'p' : 'm', vsub: net.v == null ? $t(mc.unspent && txs().length ? 'common.noStatementYet' : mc.expense == null && mc.income != null ? 'common.noSpendingData' : 'common.noIncomeData') : net.why === 'none' ? $t('common.noIncomeRecorded') : M.span(mc) ? $t('common.partial') : '', vsubcls: net.why === 'none' || M.span(mc) ? 'm3-part' : '', ...partial(net.why === 'none' || net.v == null ? 0 : (mc.missing_in || 0) + (mc.missing_out || 0) || (mc.spent_until ? 1 : 0)), sm: true }));
      if (!F1 || window.ArnakFirst.moves()) { const ch = el('div', 'm3-flow'); ch.append(el('div', 'cap', $t('phone.last12MonthsWhatWas')), bars, lab); ch.append(M.flowNote(cash)); if (lo < 0) { bars.classList.add('low'); bars.style.setProperty('--zero', (-lo / all * BAR) + 'px'); } g.append(ch); }          // a month that ended below zero hangs under the line, as on the computer
      f.append(section(monthLong(mc.month), () => go('bank'), g));
    }
    if (!off.includes('s-rec')) f.append(section($t('common.recentPurchases'), () => go('bank'), F1 && !window.ArnakFirst.buys() ? grp(F1.none(window.ARNAK_SETUP_TEXT[window.ArnakText.lang].noBuy)) : rec.length ? grp(...rec.slice(0, 4).map((t) => purchaseRow(t, true))) : empty($t('phone.noPurchasesThisMonth'))));
    if (due.length) f.append(section($t('common.upcomingPayments'), due.every((p) => p.sub) ? () => go('subs') : due.length > 3 ? () => openSheet($t('common.upcomingPayments'), (b) => b.append(grp(...due.map(dueRow)))) : null, grp(...due.slice(0, 3).map(dueRow))));
    return f;
  };
  /* everything the month's spending is made of: the purchases, and what the bank paid by itself */
  function spentSheet(m) {
    const F = window.mnFlows(D('transactions') || [], D('income') || [], D('bank') || []), of = (l) => l.filter((r) => String(r.date).slice(0, 7) === m).sort((a, c) => String(c.date).localeCompare(String(a.date))), direct = of(F.direct);
    listSheet($t('phone.purchases'), $t('phone.spendingIn', { month: monthLong(m) }), of(F.cards), { direct, lost: lostIn('spending', m) });
  }
  function incomeSheet(m) {
    const inc = (D('income') || []).filter((r) => String(r.date).slice(0, 7) === m), gone = lostIn('income', m);
    openSheet('', (b) => {
      sheetHero(b, $t('common.incomeIn', { month: monthLong(m) }), inc.length || !gone.length ? '+' + ils(inc.reduce((s, r) => s + r.amount, 0)) : '—', $t('phone.text2', { n: inc.length }), null, gone);
      b.append(section($t('phone.whereFrom'), null, inc.length ? grp(...inc.map((r) => row({ logo: M.brand(r.from, 'Other'), name: String(r.note || r.from).split('·')[0].trim() || r.from, sub: M.dayHe(r.date), value: '+' + ils(r.amount), vcls: 'p' }))) : empty(gone.length ? M.lostWords(gone) : $t(M.incomeOf(m).known ? 'phone.noIncome' : 'common.noIncomeData'))));
    });
  }

  let RANGE = (window.MN_VIEW && window.MN_VIEW.range) || '1y';
  const RANGES = [['5d', $t('common.5d')], ['1m', $t('common.1m')], ['6m', $t('common.6m')], ['ytd', $t('common.ytd')], ['1y', $t('common.1y')], ['all', $t('common.all')]];
  const RLAB = { '5d': $t('common.past5Days'), '1m': $t('common.pastMonth'), '6m': $t('common.past6Months'), ytd: $t('common.yearToDate'), '1y': $t('common.pastYear'), all: $t('phone.sinceTheStart') };
  const rlab = () => (RANGE === 'all' && window.mnFirstVerified() ? window.mnAllLabel() : RLAB[RANGE]);
  /* the money and the return each follow their own sign; when both agree they stay one figure */
  const deltaSpans = (dv, pc, label) => (pc == null ? [span(dv >= 0 ? 'p' : 'm', (dv >= 0 ? '▲ +' : '▼ −') + window.ArnakText.sign + Math.round(Math.abs(dv)).toLocaleString('en-US')), span('t', label)] : Math.round(dv) && Math.abs(pc) >= 0.0005 && dv > 0 !== pc > 0 ? [span(dv > 0 ? 'p' : 'm', (dv > 0 ? '▲ +' : '▼ −') + window.ArnakText.sign + Math.round(Math.abs(dv)).toLocaleString('en-US')), span(pc > 0 ? 'p' : 'm', (pc > 0 ? '▲ ' : '▼ ') + pct(pc)), span('t', label)] : [span(dv >= 0 ? 'p' : 'm', (dv >= 0 ? '▲ +' : '▼ −') + window.ArnakText.sign + Math.round(Math.abs(dv)).toLocaleString('en-US') + ' (' + pct(pc) + ')'), span('t', label)]);
  R.stocks = () => {
    const w = one('worth'), line = D('pf_line') || [], hs = (D('holdings') || []).filter((h) => h.excellence), tr = D('trades') || [], cl = ((D('portfolio') || [])[0] || {}).closed || [];
    const f = document.createDocumentFragment(), book = window.ArnakPortfolio && window.ArnakPortfolio.phone({ row, grp, section, hap, watch: (to) => { watch(); to.append(f); } }); if (book) { stocksUp = window.ArnakPortfolio.phone.up; return book; } if (!w || !D('pf_line')) return f;
    const other = (D('holdings') || []).filter((h) => h.kind === 'invest'), more = () => { if (other.length) f.append(section($t(hs.length ? 'phone.otherAccounts' : 'phone.accounts'), null, grp(...other.map((h) => row({ logo: M.brand(h.name), name: h.name.split(' · ')[0], sub: h.name.split(' · ').slice(1).join(' · ') || h.sub || h.type, value: ils(h.value), vsub: h.pl == null ? '' : (h.pl >= 0 ? '+' : '−') + ils(Math.abs(h.pl)) + ' · ' + pct(h.pl_pct), vsubcls: h.pl == null ? '' : h.pl >= 0 ? 'p' : 'm' }))))); };
    /* nothing at the main broker, but other investment accounts: their known total under a plain title. One without a value is named, never counted as 0 */
    if (!hs.length && other.length) { const ok = other.filter((h) => h.value != null), no = other.filter((h) => h.value == null); f.append(hero($t('common.investments'), ok.length ? ils(ok.reduce((n, h) => n + h.value, 0)) : '—', no.length ? [el('span', 'm3-part', $t('phone.partialMissing', { x: no.map((h) => h.name).join(', ') }))] : [])); more(); watch(); return f; }
    if (line.length < 2) { f.append(hero($t('phone.portfolio', { broker: M.brokerName() }), hs.length ? ils(w.excellence) : '—', (w.missing_inv || []).length ? [el('span', 'm3-part', $t('phone.partialMissing', { x: w.missing_inv.join(', ') }))] : [])); if (hs.length) f.append(section($t('phone.myHoldings'), null, held())); more(); watch(); if (!f.querySelector('.m3-sec')) f.append(empty($t('phone.noInvestments'))); return f; }
    /* same numbers as the computer: the app's own range math (deposits don't count as profit) */
    const win = window.mnPfWin(line, RANGE), pts = win.pts; stocksUp = win.gain >= 0;
    const now = () => [...((w.missing_inv || []).length ? [el('span', 'm3-part', $t('phone.partialMissing', { x: w.missing_inv.join(', ') }))] : []), ...deltaSpans(win.gain, win.pct, rlab() + window.mnUpto(win))];
    const h = hero($t('phone.portfolio', { broker: M.brokerName() }), ils(w.excellence), now());
    /* tapping the return opens its details, with how exact it is */
    if (win.pct != null) { h.delta.setAttribute('role', 'button'); h.delta.tabIndex = 0;
      const open = () => { hap(); openSheet('', (b) => { sheetHero(b, $t('phone.portfolio', { broker: M.brokerName() }), pct(win.pct), rlab() + window.mnUpto(win)); b.append(kv([[$t('common.profit'), (win.gain >= 0 ? '+' : '−') + ils(Math.abs(win.gain)).replace('−', '')], [$t('phone.method'), $t('phone.timeWeightedReturn')], [$t('common.accuracy'), win.approx ? $t('phone.estimated') : $t('phone.exact')]])); if (win.approx) b.append(el('div', 'm3-iss', window.mnRetNote(win))); }); };
      h.delta.onclick = open; h.delta.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } }; }
    f.append(h);
    f.append(lineChart(pts, win.gain >= 0, (i) => {
      if (i == null) { h.big.textContent = ils(w.excellence); h.delta.replaceChildren(...now()); return; }
      const p = pts[i], g = p.v - win.base.v; h.big.textContent = ils(p.v);
      h.delta.replaceChildren(...deltaSpans(g, win.base.v ? g / win.base.v : 0, $d({ day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(p.t)));
    }));
    const pills = el('div', 'm3-pills'); RANGES.forEach(([key, lab]) => { const b = el('button', key === RANGE ? 'on' : '', key === 'all' ? window.mnAllLabel(true) : lab); b.type = 'button'; b.onclick = () => { hap(); (window.MN_VIEW = window.MN_VIEW || {}).allOld = key === 'all' && RANGE === 'all' ? !window.MN_VIEW.allOld : false; RANGE = key; window.MN_VIEW = window.MN_VIEW || {}; window.MN_VIEW.range = key; render('stocks'); }; pills.append(b); }); f.append(pills);
    if (window.ArnakPerf) window.ArnakPerf.phone(f, h, RANGE);
    const tot = hs.reduce((s, x) => s + (x.value || 0), 0), alloc = el('div', 'm3-alloc'); alloc.setAttribute('role', 'img'); alloc.setAttribute('aria-label', $t('phone.portfolioMix', { name: hs.map((x) => x.name + ' ' + Math.round((x.value || 0) / (tot || 1) * 100) + '%').join(', ') }));
    const wide = hs.filter((x) => x.value > 0).sort((a, b) => b.value - a.value), rest = wide.splice(12); if (rest.length) wide.push({ value: rest.reduce((s, x) => s + x.value, 0), color: '#5A5C61' });
    (rest.length ? wide : hs.filter((x) => x.value > 0)).forEach((x) => { const i = el('i'); i.style.flex = String(x.value); i.style.background = x.color; alloc.append(i); });
    function held() { const big = hs.length > 12, one = (x) => row({
      logo: M.hlogo(x), name: x.name,
      sub: x.at && x.day == null ? $t('phone.priceFrom', { date: M.dayHe(x.at) }) : x.day != null ? $t('phone.today', { pct: pct(x.day) }) : ($t('phone.pctOfPortfolio', { x: Math.round(x.weight * 100) })),
      value: ils(x.value), vsub: x.pl != null ? (x.pl >= 0 ? '+' : '−') + ils(Math.abs(x.pl)).replace('−', '') + ' · ' + pct(x.pl_pct) : '', vsubcls: x.pl == null ? '' : x.pl >= 0 ? 'p' : 'm',
      tap: () => { closeSheet(); if (window.mnOpen) window.mnOpen(x.key); } }), l = big ? hs.slice().sort((a, b) => (b.value || 0) - (a.value || 0)) : hs; held.all = big ? () => openSheet($t('phone.myHoldings'), (b) => b.append(grp(...l.map(one)))) : null; return grp(...(big ? l.slice(0, 8) : l).map(one)); }
    const own = held(), mine = section($t('phone.myHoldings'), held.all, own); if (tot && hs.length > 1) own.before(alloc); f.append(mine); for (const t of window.mnIssues ? window.mnIssues() : []) mine.append(el('div', 'm3-iss', t));
    more(); watch();
    function watch() { const wl = wlData(); if (!WA()) return;
      f.append(section($t('phone.watchlist', { n: (wl.names.length > 1 ? ' · ' + W().shown(wl.cur) : '') }), () => watchSheet(), wl.items.length ? grp(...wl.items.slice(0, 5).map(wlRow)) : empty($t('phone.thisListIsEmpty'))));
    }
    if (tr.length) f.append(section($t('phone.recentActivity'), null, grp(...tr.slice(0, 3).map((t) => row({ logo: M.hlogo(t), name: t.name, sub: $t('phone.units', { date: M.dayHe(t.date), x: Number(t.units).toLocaleString('en-US', { maximumFractionDigits: 4 }) }), value: t.total == null ? '—' : t.currency === 'ILS' ? ils(t.total) : M.curTxt(Math.round(t.total), t.currency, 0), vsub: t.kind === 'buy' ? $t('common.buy') : t.kind === 'sell' ? $t('common.sell') : t.kind === 'rights' ? $t('common.bonus') : t.kind === 'expired' ? $t('common.expired') : /transfer/.test(t.kind) ? $t('common.transfer') : $t('common.change'), vsubcls: t.kind === 'sell' || t.kind === 'expired' ? 'm' : 'p', tap: t.key ? () => window.mnOpen && window.mnOpen(t.key) : null })))));
    if (cl.length) {
      const one = (x) => row({ logo: M.hlogo(x), name: x.name, sub: (x.moved ? $t('common.moved') : $t('common.sold')) + M.dayHe(x.last), value: x.net == null ? '—' : (x.net >= 0 ? '+' : '−') + ils(Math.abs(x.net)), vsub: x.net_pct == null ? '' : pct(x.net_pct), vsubcls: x.net == null ? '' : x.net >= 0 ? 'p' : 'm', tap: () => { closeSheet(); if (window.mnOpen) window.mnOpen(x.key); } });
      f.append(section($t('phone.closedPositions'), cl.length > 3 ? () => openSheet($t('phone.closedPositions'), (b) => b.append(grp(...cl.map(one)))) : null, grp(...cl.slice(0, 3).map(one))));
    }
    return f;
  };

  /* watchlist: the desktop list's own rows, logos and editing (window.mnWatch.api) */
  const W = () => window.mnWatch, WA = () => window.mnWatch && window.mnWatch.api;
  function wlData() {
    const A = WA(); if (!A) return { names: [], cur: '', items: [] };
    const R = A.rows(); const names = A.listNames(R.list || []); const cur = A.curList(names);
    const ord = A.order(cur); const mine = (R.list || []).filter((r) => r.list === cur);
    const rank = (r, i) => { const k = ord.indexOf(r.label); return k < 0 ? 1e6 + i : k; };
    const items = mine.map((r, i) => [r, rank(r, i)]).sort((x, y) => x[1] - y[1]).map((x) => x[0]);
    return { names, cur, items, status: R.status };
  }
  const pxTxt = (r) => { const w = W(); if (r.price == null) return r.pending ? '…' : '—'; try { return w.fx(r.price, w.dec(r)); } catch (e) { return String(r.price); } };
  function wlLogo(r) { const w = W(); const lg = w ? w.logo(r.label) : el('span', 'wl-lg', r.label[0]); lg.classList.add('m3-wlg'); return lg; }
  function wlRow(r) {
    const up = (r.pct || 0) >= 0;
    const ch = r.pct == null ? '—' : (up ? '+' : '−') + Math.abs(r.pct).toFixed(2) + '%';
    const x = row({ logo: wlLogo(r), name: r.label, sub: r.name || (r.pending ? $t('phone.adding') : ''), value: pxTxt(r), vsub: ch, vsubcls: r.pct == null ? '' : up ? 'p' : 'm', tap: () => { closeSheet(); if (window.mnOpen) window.mnOpen('wl:' + r.label); } });
    x.classList.add('m3-wl'); return x;
  }
  let watchRedraw = null, wlDrag = false;
  function watchSheet(startEdit) {
    let edit = !!startEdit, confirm = null, moving = null, newList = false;
    const draw = (b) => {
      const A = WA(); const D0 = wlData(); b.replaceChildren();
      const top = el('div', 'm3-wlhead'); top.append(el('div', 'm3-sht', $t('common.watchlist')));
      const eb = el('button', 'm3-txtbtn', edit ? $t('common.done') : $t('common.edit')); eb.type = 'button'; eb.onclick = () => { hap(); edit = !edit; confirm = null; moving = null; if (A) A.clearErr(); draw(b); };
      top.append(eb); b.append(top);
      /* list pills (+ new list while editing) */
      const p = el('div', 'm3-pills m3-lists');
      D0.names.forEach((n) => { const btn = el('button', n === D0.cur ? 'on' : '', W().shown(n)); btn.type = 'button'; btn.onclick = () => { hap(); A.setList(n); confirm = null; moving = null; draw(b); }; p.append(btn); });
      if (edit && !newList) { const nb = el('button', 'm3-addl', $t('phone.newList')); nb.type = 'button'; nb.onclick = () => { hap(); newList = true; draw(b); }; p.append(nb); }
      b.append(p);
      if (edit && newList) {
        const f = el('form', 'm3-form'); const inp = el('input', 'm3-in'); inp.placeholder = $t('common.listName'); inp.maxLength = 20; const ok = el('button', 'm3-pri', $t('phone.create')); ok.type = 'submit';
        f.append(inp, ok); f.onsubmit = (e) => { e.preventDefault(); if (A.newList(inp.value)) { hap(); newList = false; draw(b); } }; b.append(f); setTimeout(() => inp.focus(), 50);
      }
      if (edit) {
        const f = el('form', 'm3-form'); const inp = el('input', 'm3-in'); inp.placeholder = $t('phone.addASymbolEG'); inp.dir = 'ltr'; inp.autocomplete = 'off'; inp.autocapitalize = 'characters'; inp.spellcheck = false;
        const ok = el('button', 'm3-pri', $t('phone.add')); ok.type = 'submit';
        f.append(inp, ok); f.onsubmit = async (e) => { e.preventDefault(); const v = inp.value; if (!v.trim()) return; hap(); ok.disabled = true; await A.addSymbol(D0.cur, v); ok.disabled = false; draw(b); };
        b.append(f);
        const er = A.err(); if (er) b.append(el('p', 'm3-err', er));
      }
      if (D0.status && D0.status !== 'ok') { b.append(empty(D0.status === 'loading' ? $t('common.loadingPrices') : $t('phone.couldntLoadTheWatchlist'))); return; }
      if (!D0.items.length) { b.append(empty(edit ? $t('phone.thisListIsEmptyAdd') : $t('phone.thisListIsEmptyTap'))); return; }
      const secs = []; D0.items.forEach((r) => { if (!secs.includes(r.section)) secs.push(r.section); });
      secs.forEach((s) => {
        const g = el('div', 'm3-grp');
        D0.items.filter((r) => r.section === s).forEach((r) => {
          if (!edit) { g.append(wlRow(r)); return; }
          const rw = el('div', 'm3-row m3-erow'); rw.dataset.label = r.label;
          const del = el('button', 'm3-del'); del.type = 'button'; del.setAttribute('aria-label', $t('phone.remove', { name: r.label }));
          del.onclick = () => { hap(); confirm = confirm === r.label ? null : r.label; moving = null; draw(b); };
          const tx = el('div', 'tx'); tx.append(el('div', 'nm', r.label), el('div', 'sb', r.name || ''));
          tx.onclick = () => { hap(); moving = moving === r.label ? null : r.label; confirm = null; draw(b); };
          rw.append(del, wlLogo(r), tx);
          if (confirm === r.label) { const rm = el('button', 'm3-rm', $t('common.remove')); rm.type = 'button'; rm.onclick = async () => { hap(); confirm = null; await A.removeRow(r); draw(b); }; rw.append(rm); }
          else { const hd = el('span', 'm3-handle'); hd.setAttribute('aria-label', $t('phone.dragToReorder')); hd.setAttribute('role', 'button'); rw.append(hd); dragify(hd, rw, g, b, D0); }
          g.append(rw);
          if (moving === r.label && W().moveUI) { const mv = W().moveUI(r); mv.classList.add('m3-move'); g.append(mv); }
        });
        b.append(section(W().shown(s), null, g));
      });
      if (edit) b.append(el('p', 'm3-note', $t('phone.dragToReorderTapA')));
    };
    /* drag a row by its handle to a new place in its section; the order is saved like on the computer (wl.order) */
    function dragify(hd, rw, g, b, D0) {
      hd.addEventListener('pointerdown', (e) => {
        e.preventDefault(); hap(); wlDrag = true;
        const rows = () => [...g.querySelectorAll('.m3-erow')]; const y0 = e.clientY; rw.classList.add('drag');
        const mv = (ev) => {
          const dy = ev.clientY - y0; rw.style.transform = 'translateY(' + dy + 'px)';
          const mid = rw.getBoundingClientRect().top + rw.offsetHeight / 2;
          for (const o of rows()) { if (o === rw) continue; const r = o.getBoundingClientRect();
            if (mid < r.top + r.height / 2 && o.compareDocumentPosition(rw) & Node.DOCUMENT_POSITION_FOLLOWING) { g.insertBefore(rw, o); rw.style.transform = ''; return; }
            if (mid > r.top + r.height / 2 && o.compareDocumentPosition(rw) & Node.DOCUMENT_POSITION_PRECEDING) { g.insertBefore(rw, o.nextSibling); rw.style.transform = ''; return; } }
        };
        const up = () => {
          window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
          rw.classList.remove('drag'); rw.style.transform = ''; wlDrag = false; hap();
          const inSec = rows().map((o) => o.dataset.label); const all = D0.items.map((r) => r.label);
          const secOf = {}; D0.items.forEach((r) => { secOf[r.label] = r.section; }); const s = secOf[inSec[0]];
          let k = 0; const next = all.map((l) => (secOf[l] === s ? inSec[k++] : l));
          WA().setOrder(D0.cur, next); draw(b);
        };
        window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
      });
    }
    openSheet('', (b) => { watchRedraw = () => { if (!wlDrag) draw(b); }; draw(b); }, () => { watchRedraw = null; render('stocks'); });
  }

  /* the owner's cards. One or two stand side by side; more become a row to swipe: the finger scrolls it (the browser's own momentum),
     it settles on a card, the next one always shows at the edge, and the dots say where you are. Which cards, and in what order: accounts.js */
  let cardAt = null;                                                        // the card in front, kept when new data redraws the page
  function cardsRow(f, mt, m, unknown) {
    const A = window.ArnakAccounts, sum = {}, seen = {}; mt.forEach((t) => { const c = A.card(t.card); if (c) sum[c] = (sum[c] || 0) + t.amount; });
    txs().forEach((t) => { const c = A.card(t.card); if (c && !(seen[c] > t.date)) seen[c] = t.date; }); window.mnLost('spending', (t) => t.why !== 'bill').forEach((t) => { const c = A.card(t.card); if (c && !(seen[c] > t.date)) seen[c] = t.date; });
    const list = A.cards(window.ARNAK_ME, seen, window.MNH.shift(m, -12) + '-01'); if (!list.length) return;
    const many = list.length > 2, cw = el('div', 'm3-cards' + (many ? ' many' : '')), sec = section($t('common.myCards'), null, cw);
    const face = (c) => { const plain = () => { const p = el('span', 'm3-plain'); p.setAttribute('aria-hidden', 'true'); return p; }; if (!c.src) return plain(); const im = el('img'); im.src = c.src; im.alt = ''; im.draggable = false; im.onerror = () => im.replaceWith(plain()); return im; };
    const tiles = list.map((c) => {
      const b = el('button', 'm3-card m3-tap'); b.type = 'button';
      const lost = lostIn('spending', m, (t) => A.card(t.card) === c.id); b.append(face(c), el('div', 'nm', (many && c.name ? c.name + ' ' : '') + '•••• ' + c.id), el('b', 'n', txs().length && !unknown && (c.id in sum || !lost.length) ? ils(sum[c.id] || 0) : '—')); if (lost.length) b.append(el('small', 'm3-part', $t('common.partial')));
      b.onclick = () => { hap(); listSheet($t('phone.purchases'), $t('phone.card', { x: c.id, month: monthLong(m) }), mt.filter((t) => A.card(t.card) === c.id), { img: c.src, lost }); };
      cw.append(b); return b;
    });
    f.append(sec); if (!many) return;
    cw.setAttribute('role', 'group'); cw.setAttribute('aria-label', $t('phone.myCards', { n: list.length }));
    const dots = el('div', 'm3-dots'); dots.setAttribute('aria-hidden', 'true'); list.forEach(() => dots.append(el('i'))); sec.append(dots);
    let on = -1; const mark = (i) => { if (i === on) return; if (on >= 0) dots.children[on].classList.remove('on'); on = i; dots.children[i].classList.add('on'); };
    const step = () => (tiles[1].getBoundingClientRect().left - tiles[0].getBoundingClientRect().left) || 1;      // negative: the row runs from right to left
    /* half an amount can be read as another amount: a card that isn't fully in view is dimmed */
    const cut = () => { const r = tiles.map((t) => t.getBoundingClientRect()), w = cw.getBoundingClientRect(); tiles.forEach((t, i) => t.classList.toggle('cut', r[i].left < w.left - 24 || r[i].right > w.right + 24)); };
    let raf = 0; cw.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (!cw.isConnected || !cw.clientWidth) return; const end = Math.abs(cw.scrollLeft) >= cw.scrollWidth - cw.clientWidth - 2, i = end ? list.length - 1 : Math.max(0, Math.min(list.length - 1, Math.round(cw.scrollLeft / step()))); mark(i); cardAt = list[i].id; cut(); }); }, { passive: true });
    const start = Math.max(0, list.findIndex((c) => c.id === cardAt)); mark(start); cw.__ready = () => { if (start) cw.scrollLeft = start * step(); cut(); };
  }

  R.bank = () => {
    const bn = one('bank_now'), top = one('bank_head'), mc = one('month_cmp');
    const f = document.createDocumentFragment(); if (!bn && !(D('bank') && D('transactions'))) return f;
    f.append(hero($t('common.accountBalance'), top ? ils(top.balance) : '—', [span('t', bn ? $t('phone.updated', { bank: M.bankName(), date: M.dayShort(bn.at) }) : top ? top.name : (window.ARNAK_ME || {}).bankName || ''), ...(top && top.partial ? [el('span', 'm3-part', $t('common.partial'))] : [])]));
    const other = (D('holdings') || []).filter((h) => h.kind === 'bank' && M.besides(h)); if (other.length) f.append(section($t(bn || (top && top.only) ? 'phone.otherAccounts' : 'phone.accounts'), null, grp(...other.map((h) => row({ name: h.name, sub: h.sub || '', value: ils(h.value), sm: true })))));
    const m = mc ? mc.month : new Date().toISOString().slice(0, 7);
    const mt = (D('spent_rows') || []).filter((t) => String(t.date).slice(0, 7) === m);          // purchases, and what left the bank directly
    const S = M.spentOf(m), onCards = mt.filter((t) => !t.direct), noneYet = S.unspent && txs().length > 0, cardsLost = lostIn('spending', m, (t) => t.tab !== 'Bank');          // rent that left the bank is on no card
    if (mc) f.append(section(monthLong(m), null, grp(incomeRow($t('phone.moneyIn'), mc, ''), row({ name: $t('phone.spentOnCards'), value: txs().length && !noneYet ? ils(window.mnTotal(onCards, cardsLost)) : '—', vsub: noneYet ? $t('common.noStatementYet') : txs().length ? '' : $t('common.noSpendingData'), ...partial(noneYet ? 0 : cardsLost.length || (S.spent_until ? 1 : 0)), sm: true, tap: () => listSheet($t('phone.purchases'), $t('phone.spentOnCardsIn', { month: monthLong(m) }), onCards, { lost: cardsLost }) }))));
    if (window.ArnakImportUI) f.append(window.ArnakImportUI.phone('bank'));          // here and not at the end: a month of purchases follows
    const by = {}; mt.forEach((t) => { by[t.category || 'Other'] = (by[t.category || 'Other'] || 0) + t.amount; });
    const cats = Object.entries(by).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]); const ct = Object.values(by).reduce((s, x) => s + x, 0);
    if (cats.length) f.append(section($t('common.whereTheMoneyWent'), null, grp(...cats.map(([c, v]) => row({ logo: M.brand('', c), name: HE[c] || c, bar: v / cats[0][1], barColor: M.catColor(c), value: ils(v), vsub: M.part(v, ct, cats[0][1]), tap: () => listSheet($t('phone.purchases'), (HE[c] || c) + ' · ' + monthLong(m), mt.filter((t) => (t.category || 'Other') === c), { logo: M.brand('', c) }) })))));
    cardsRow(f, mt, m, noneYet);
    const list = mt.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
    f.append(section($t('phone.purchasesIn', { month: monthLong(m) }), null, list.length ? dayGroups(list) : empty(lostIn('spending', m).length ? M.lostWords(lostIn('spending', m)) : $t(noneYet ? 'common.noStatementYet' : 'phone.noPurchasesThisMonth'))));
    return f;
  };

  R.year = () => {
    const ys = one('year_summary'), yc = D('year_cats') || [], tm = D('top_merchants') || [], ym = D('year_months') || [];
    const f = document.createDocumentFragment(); if (!ys) return f;
    const months = new Set(ym.map((r) => r.month)); const inYear = (D('spent_rows') || []).filter((t) => months.has(String(t.date).slice(0, 7))), some = txs().length || inYear.length, late = M.spentIn(ym.map((r) => r.month));
    const n = window.mnLost('spending', (t) => months.has(t.date.slice(0, 7)));
    f.append(hero($t('phone.spendingLast12Months'), some && (inYear.length || !n.length) ? ils(ys.total) : '—', [span('t', some ? (ys.avg_everyday == null ? '' : $t('phone.withoutTripsAndSubscriptionsA', { amount: ils(ys.avg_everyday) })) : n.length ? '' : $t('common.noSpendingData'))])); { const why = [n.length ? M.lostWords(n) : '', late].filter(Boolean).join(' · '); if (why) f.append(el('div', 'm3-part', why)); }
    const bar = el('div', 'm3-mix'); yc.forEach((c) => { const s = el('i'); s.style.flex = c.total + ' 1 0'; s.style.background = M.catColor(c.category); bar.append(s); }); f.append(bar);
    f.append(section($t('phone.byCategory'), null, grp(...yc.map((c) => row({ logo: M.brand('', c.category), name: HE[c.category] || c.category, bar: c.total / (yc[0].total || 1), barColor: M.catColor(c.category), value: ils(c.total), vsub: M.part(c.total, ys.total, yc[0].total),
      tap: () => listSheet($t('phone.purchases'), HE[c.category] || c.category, inYear.filter((t) => (t.category || 'Other') === c.category), { logo: M.brand('', c.category), byMonth: true, sub: $t('phone.12Months') }) })))));
    f.append(section($t('common.whereYouSpentTheMost'), null, grp(...tm.slice(0, 6).map((t) => row({ logo: M.brand(t.merchant, t.category), name: t.merchant, sub: $t('phone.text3', { category: (HE[t.category] || t.category), n: t.count }), value: ils(t.total),
      tap: () => listSheet($t('phone.purchases'), t.merchant, inYear.filter((x) => window.mnMerchant(x.merchant)[0] === window.mnMerchant(t.merchant)[0]), { logo: M.brand(t.merchant, t.category), byMonth: true }) })))));
    return f;
  };

  function subRow(b) {
    return row({ logo: M.brand(b.service, 'Subscriptions'), name: b.service.replace(/\s*\(.*\)/, ''), sub: M.isDay(b.next_renewal) ? $t('common.renews', { date: M.dayHe(b.next_renewal) }) : $t('common.renews2'), value: ils(b.price, 1), vsub: M.every(b), tap: () => subSheet(b) });
  }
  function subSheet(b) {
    const raw = (D('subscriptions') || []).find((r) => r.Service === b.service) || {};
    openSheet('', (bd) => {
      sheetHero(bd, b.service.replace(/\s*\(.*\)/, ''), ils(b.price, 1), b.price == null ? '' : window.mnEvery(b.billing) === 12 ? $t('common.perYear') : window.mnEvery(b.billing) === 1 ? $t('phone.perMonth') : M.every(b), M.brand(b.service, 'Subscriptions'));
      bd.append(kv([[$t('phone.nextRenewal'), M.dayHe(b.next_renewal)], [$t('phone.billing'), M.every(b)], [$t('phone.aMonth'), ils(b.per_month, 1)], [$t('phone.status'), b.status === 'Active' ? $t('phone.active') : b.status]]));
      if (raw.Note) { const n = el('p', 'm3-note', String(raw.Note)); bd.append(n); }
    });
  }
  R.subs = () => {
    const s = one('subs_summary'), bills = D('bills') || []; const f = document.createDocumentFragment(); if (!s) return f;
    f.append(hero($t('common.subscriptionsPerMonth'), ils(s.per_month, 1), [span('t', $t('phone.aYearActive', { amount: ils(s.per_year), x: s.active }))])); if (s.missing) f.append(el('div', 'm3-part', M.unknown(s)));
    f.append(section($t('common.youPay'), null, bills.length ? grp(...bills.map(subRow)) : empty($t('phone.noSubscriptions'))));
    const all = D('subscriptions') || [], ST = { 'Family plan': $t('common.familyPlan'), Included: $t('common.includedInIcloud'), Free: $t('common.free'), Ended: $t('common.ended') };
    const doubt = all.filter((s) => window.mnPays(s.status) === 'unclear'), what = (b) => row({ logo: M.brand(b.service, 'Subscriptions'), name: b.service.replace(/\s*\(.*\)/, ''), sub: b.status || '—', value: ils(b.price, 1), vsub: M.every(b), tap: () => subSheet(b) }); if (doubt.length) f.append(section($t('common.statusUnclear'), null, grp(...doubt.map(what))));
    const free = (b) => row({ logo: M.brand(b.service, 'Subscriptions'), name: b.service.replace(/\s*\(.*\)/, ''), sub: ST[b.status] || b.status, value: '—', vsub: $t('common.notPaidByYou'), tap: () => subSheet(b) });
    const fam = all.filter((s) => window.mnPays(s.status) === 'free'), ended = all.filter((s) => window.mnPays(s.status) === 'ended');
    if (fam.length) f.append(section($t('common.familyIncludedOrFree'), null, grp(...fam.map(free))));
    if (ended.length) f.append(section($t('common.ended2'), null, grp(...ended.map(free))));
    return f;
  };
  R.ins = () => {
    const s = one('ins_summary'), rows = (D('insurance') || []).filter((r) => r.policy && r.policy !== 'Total'); const f = document.createDocumentFragment(); if (!s) return f;
    f.append(hero($t('common.insurancePerMonth'), ils(s.per_month), [span('t', $t('phone.aYear', { amount: ils(s.per_year), x: s.policies }))])); if (s.missing) f.append(el('div', 'm3-part', M.unknown(s)));
    const nm = (r) => (String(r.policy).match(/\(([^)]+)\)/) || [])[1] || r.policy;
    if (!rows.length) f.append(empty($t('phone.noInsurance'))); else f.append(section($t('phone.policies'), null, grp(...rows.map((r) => row({ logo: M.brand('', 'Health'), name: nm(r), sub: M.isDay(r.updated) ? $t('phone.updated2', { date: M.dayHe(r.updated) }) : '', value: ils(r.per_month), vsub: $t('common.perMonth'),
      tap: () => openSheet('', (b) => { sheetHero(b, nm(r), ils(r.per_month), $t('common.perMonth'), M.brand('', 'Health')); b.append(kv([[$t('phone.source'), r.source], [$t('common.updated'), M.dayHe(String(r.updated))]])); if (r.note) b.append(el('p', 'm3-note', String(r.note))); }) })))));
    return f;
  };
  R.pension = () => {
    const s = one('pension_sum'), rows = D('pension_rows') || []; const f = document.createDocumentFragment(); if (!s) return f;
    f.append(hero($t('common.pensionAndLongTermSavings'), rows.length ? ils(s.total) : '—', M.isDay(s.updated) ? [span('t', $t('phone.updated2', { date: M.dayHe(s.updated) }))] : [])); if (s.missing) f.append(el('div', 'm3-part', $t('phone.partialMissing', { x: s.missing.join(', ') })));
    const NM = (r) => (r.key === 'study' ? $t('phone.studyFund') : r.name);
    const ph = (D('pension_history') || []).filter((p) => p.value != null);
    if (ph.length >= 2) {
      const lastP = ph[ph.length - 1], gain = (p) => p.value - (p.deposited || 0);
      const cap = el('div', 'm3-delta'), fmtM = $d({ month: 'long', year: 'numeric', timeZone: 'UTC' });
      const say = (p) => { const g = gain(p); cap.replaceChildren(span(g >= 0 ? 'p' : 'm', (g >= 0 ? '+' : '−') + ils(Math.abs(g))), span('t', (p === lastP ? $t('phone.aboveWhatWasPaidIn') : ' · ' + fmtM.format(new Date(p.date + 'T00:00:00Z')) + ' · ' + ils(p.value)))); };
      say(lastP);
      const wrap = el('div'); wrap.append(cap, lineChart(ph.map((p) => ({ v: p.value })), gain(lastP) >= 0, (i) => say(i == null ? lastP : ph[i])));
      f.append(section(rows.some((r) => r.key === 'harel') ? $t('common.harelPensionOverTime') : $t('phone.pensionOverTime'), null, wrap));
    }
    if (!rows.length) f.append(empty($t('phone.noPensionOrSavings'))); else f.append(section($t('phone.accounts'), null, grp(...rows.map((r) => row({ logo: M.brand(r.account), name: NM(r), sub: r.yearly != null ? $t('phone.returnPct', { num: (r.yearly * 100).toFixed(1), num2: (r.fee == null ? '' : $t('phone.feePct', { num: (r.fee * 100).toFixed(2) })) }) : (r.inactive ? $t('phone.inactive') : $t('phone.active')), value: ils(r.value), vsub: r.inactive ? $t('phone.inactive') : '',
      tap: () => { if (r.key === 'harel' && window.mnOpen) { window.mnOpen(r.key); return; }
        openSheet('', (b) => { sheetHero(b, NM(r), ils(r.value), r.own ? M.typeName(r.type) : r.inactive ? $t('phone.inactiveNoContributions') : $t('phone.active'), M.brand(r.account)); b.append(kv([[$t('common.yearlyReturn'), r.yearly != null ? (r.yearly * 100).toFixed(2) + '%' : '—'], [$t('common.feeOnBalance'), r.fee != null ? (r.fee * 100).toFixed(2) + '%' : '—'], [$t('common.updated'), M.dayHe(r.updated)]])); }); } })))));
    return f;
  };

  /* ---------- Ask Arnak on the phone: small round button in the page corner (option B) ---------- */
  function addAskBtn(b) {
    const api = window.akApi; if (!api || !api.ready()) return;
    const src = document.querySelector('.ak-fab .ak-ico'); const btn = el('button', 'm3-askbtn'); btn.type = 'button'; btn.setAttribute('aria-label', $t('common.askArnak'));
    if (src) btn.append(src.cloneNode(true)); btn.onclick = () => { hap(); api.open(); }; b.prepend(btn);
  }
  { const fab = document.querySelector('.ak-fab'); if (fab) new MutationObserver(() => renderCur()).observe(fab, { attributes: true, attributeFilter: ['hidden'] }); }
  /* opening line built from his own numbers (research: Cleo, Gemini) */
  window.m3AskHello = () => {
    if (!phone.matches) return null;
    const mc = one('month_cmp'), due = (D('due') || []).find((p) => p.date >= $today());
    const h = el('div', 'ak-hello'); h.append(el('div', 'hi', $t('phone.hi', { name: window.ARNAK_ME.firstName })));
    if (!mc || mc.expense == null) return h;
    const mt = txs().filter((t) => String(t.date).slice(0, 7) === mc.month && t.category !== 'Investing');
    const by = {}; mt.forEach((t) => { by[t.category || 'Other'] = (by[t.category || 'Other'] || 0) + t.amount; });
    const top = Object.entries(by).sort((a, b) => b[1] - a[1])[0];
    const ins = el('div', 'ins'); const B = (t) => el('b', '', t);
    ins.append(document.createTextNode($t('phone.inYouSpent', { month: monthLong(mc.month) })), B(ils(mc.expense))); if (mc.missing_out) ins.append(document.createTextNode(' (' + $t('common.partial') + ')'));
    if (mc.expense_change != null && !mc.covered && isFinite(mc.expense_change)) { const down = mc.expense_change < 0; ins.append(document.createTextNode(', '), el('span', down ? 'g' : 'r', Math.round(Math.abs(mc.expense_change) * 100) + '% ' + (down ? $t('phone.less') : $t('phone.more'))), document.createTextNode(mc.through_day ? $t('phone.thanByTheSameDay', { month: monthLong(mc.prev_month) }) : $t('phone.thanIn', { month: monthLong(mc.prev_month) }))); }
    ins.append(document.createTextNode('.'));
    if (top) ins.append(document.createTextNode($t('phone.mostOfItWentOn')), B(HE[top[0]] || top[0]), document.createTextNode(' (' + ils(top[1]) + ').'));
    if (due) ins.append(document.createTextNode($t('phone.nextPayment')), B(due.what.replace(/\s*\(.*\)/, '')), document.createTextNode($t('phone.on', { date: M.dayShort(due.date) })));
    h.append(ins); return h;
  };
  /* short questions that fit the page he is on (research: Otter, Origin) */
  const topHeld = (qs) => { const h = (D('holdings') || []).filter((x) => x.excellence && !x.cash && x.value > 0).sort((a, b) => b.value - a.value).map((x) => x.symbol || x.name); return qs.map((q, i) => (q && h.length ? q.replace('%s', h[Math.min(i, h.length - 1)]) : null)).filter(Boolean); };
  window.m3AskSugs = () => {
    if (!phone.matches) return null;
    const P = {
      summary: [$t('phone.whyDidMySpendingDrop'), $t('phone.whatShouldIExpectNext'), $t('phone.sumUpMyWeek'), $t('phone.howCanISave500')],
      stocks: [$t('phone.howAmIDoingAgainst'), ...topHeld([$t('phone.howIsPctSDoing')]), $t('phone.howMuchHaveIMade'), ...topHeld([null, $t('phone.whatsNewWithPctS')])],
      bank: [$t('phone.whereDidTheMoneyGo'), $t('phone.whatPaymentsAreComingUp'), $t('phone.whereDidMyIncomeCome'), $t('phone.doAnyChargesLookOdd')],
      year: [$t('phone.howDoICutMy'), $t('phone.whichMonthCostTheMost'), $t('phone.whatDoISpendIn'), $t('phone.whatAmIWastingMoney')],
      subs: [$t('phone.whichSubscriptionsCouldICancel'), $t('phone.whenIsTheNextCharge'), $t('phone.whatDoMySubscriptionsCost')],
      ins: [$t('phone.amIPayingTooMuch'), $t('phone.whatDoesMyInsuranceCover')],
      pension: [$t('phone.areMyFundFeesHigh'), $t('phone.howMuchPensionWillI'), $t('phone.whatShouldIDoWith')],
    };
    return P[cur()] || P.summary;
  };
  /* swipe the sheet's top down to close it */
  { let y0 = null; const tp = document.querySelector('.ak-top'), x = document.querySelector('.ak-x');
    if (tp && x) { tp.addEventListener('touchstart', (e) => { y0 = e.touches[0].clientY; }, { passive: true }); tp.addEventListener('touchend', (e) => { if (phone.matches && y0 != null && e.changedTouches[0].clientY - y0 > 60) x.click(); y0 = null; }); } }

  /* mount + render */
  const boxes = {};
  let stocksUp = true;
  function render(id) {
    if (!phone.matches || (!R[id] && !window.Arnak.own(id))) return;
    const page = document.getElementById(id); if (!page) return;
    let b = boxes[id]; if (!b) { b = boxes[id] = el('div', 'm3'); page.prepend(b); }
    try { const frag = R[id] ? R[id]() : document.createDocumentFragment(); frag.append(window.ArnakImportUI && id !== 'bank' ? window.ArnakImportUI.phone(id) : '', window.Arnak.phone(id)); b.replaceChildren(frag); { const c = b.querySelector('.m3-cards.many'); if (c && c.__ready) c.__ready(); } addAskBtn(b); b.style.setProperty('--glow', id === 'stocks' ? (stocksUp ? '61,214,140' : '255,107,107') : (NAV.get(id).glow || NAV.GLOW)); } catch (e) { console.warn('[arnak phone] ' + id, e); }
  }
  const renderCur = () => render(cur());

  /* More tab: profile, alerts, and the other pages */
  const side = document.querySelector('.mn-side');
  const more = el('button', 'mn-nav m3-more'); more.type = 'button'; more.setAttribute('aria-haspopup', 'dialog');
  more.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="5.5" cy="12" r="1"></circle><circle cx="12" cy="12" r="1"></circle><circle cx="18.5" cy="12" r="1"></circle></svg>' + $t('common.more') + '<i class="m3-badge" hidden></i>';
  if (side) side.append(more);
  document.querySelector('.mn').append(sheet);
  const AL = window.ArnakAlerts, alertCount = () => AL.unread().length;
  const paintBadge = () => { const n = alertCount(), l = !n && AL.late() > 0, bd = more.querySelector('.m3-badge'); bd.hidden = !n && !l; bd.classList.toggle('late', l); bd.textContent = n > 9 ? '9+' : String(n || ''); };
  AL.onChange(paintBadge);
  /* alerts in their own bottom sheet: the same list as the computer's (alerts.js) */
  const alertsSheet = () => openSheet($t('common.alerts'), (b) => b.replaceChildren(AL.view()), settle);
  /* closed without going anywhere: the bar marks the current page again */
  function settle() { if (phone.matches) document.dispatchEvent(new CustomEvent('mn:go', { detail: cur() })); }
  function moreSheet() {
    openSheet('', (b) => {
      const me = el('div', 'm3-me'); const av = document.querySelector('.mn-who .mn-av'); if (av) me.append(av.cloneNode(true));
      const t = el('div', 'tx'); t.append(el('div', 'nm', window.ARNAK_ME.name), el('div', 'sb', window.ARNAK_ME.email)); me.append(t); if (window.ArnakSettingsUI.kit.pages.setup) { t.append(el('div', 'ed', window.ARNAK_SETUP_TEXT[window.ArnakText.lang].editMe)); me.append(el('i', 'st-go')); me.setAttribute('role', 'button'); me.tabIndex = 0; me.onclick = () => { hap(); window.ArnakSettingsUI.phone('setup', true); }; me.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); me.click(); } }; } b.append(me);
      const n = alertCount(); const bellIc = el('span', 'ic'); const bs = document.querySelector('#bell svg'); if (bs) bellIc.append(bs.cloneNode(true));
      const ar = row({ logo: bellIc, name: $t('common.alerts'), value: n ? String(n) : '', vcls: n ? 'm3-cnt' : '', tap: () => alertsSheet() });
      const rows = extra().map((id) => {
        const ic = el('span', 'ic'); const sv = document.querySelector('#nav-' + id + ' svg'); if (sv) ic.append(sv.cloneNode(true));
        const val = NAV.get(id).value, v = val ? val(one, ils) : '';
        return row({ logo: ic, name: NAV.get(id).name, value: v, vcls: 'mut', tap: () => { closeSheet(); go(id); } });
      });
      const hn = window.mnHealth ? window.mnHealth.count() : 0, hl = window.mnHealth ? window.mnHealth.level() : 0;
      const hic = el('span', 'ic'); const gs = document.querySelector('#gear svg'); if (gs) hic.append(gs.cloneNode(true));
      const hr = row({ logo: hic, name: $t('common.settings'), value: hn ? $t('phone.toReview', { x: hn }) : '', vcls: hn ? 'm3-hst l' + hl : 'mut', tap: () => window.ArnakSettingsUI.phone() });
      const ed = el('button', 'm3-edit', $t('phone.editTabBar')); ed.type = 'button'; ed.onclick = () => { hap(); window.ArnakSettingsUI.phone('nav', true); }; const im = window.ArnakImportUI.can() ? row({ logo: Object.assign(el('span', 'ic'), { innerHTML: window.ArnakImportUI.icon }), name: window.ArnakImportUI.title(), value: '', tap: () => window.ArnakImportUI.enter() }) : null, xi = el('span', 'ic'), xs = document.querySelector('#nav-explore svg'); if (xs) xi.append(xs.cloneNode(true)); const xr = row({ logo: xi, name: $t('explore.menu'), value: '', tap: () => { closeSheet(); go('explore'); } }); b.append(grp(...[ar, im, xr, hr].filter(Boolean)), ...(rows.length ? [grp(...rows)] : []), ed);
    }, settle);
  }
  more.addEventListener('click', moreSheet);
  if (side) side.addEventListener('click', (e) => { if (phone.matches && e.target.closest('.mn-nav')) hap(); }, true);

  window.addEventListener('mn:go', (e) => {
    const id = e.detail;
    const inMore = id === 'explore' || extra().includes(id); more.classList.toggle('on', inMore); more.setAttribute('aria-current', inMore ? 'page' : 'false');
    if (!NAV.onPhone(id) && phone.matches) { setTimeout(() => go('summary'), 0); return; }
    closeSheet();
    setTimeout(() => render(id), 0);
  }, true);
  if (!NAV.onPhone(cur()) && phone.matches) go('summary');
  dash.onData(() => { paintBadge(); if (phone.matches) { renderCur(); if (watchRedraw) watchRedraw(); } });
  phone.addEventListener('change', renderCur);
  document.addEventListener('mn:settings', (e) => { if (e.detail === 'inv.range') RANGE = window.ArnakSettings.get('inv.range'); if (/^(inv|sim)/.test(e.detail)) renderCur(); });
  paintBadge();
})();
