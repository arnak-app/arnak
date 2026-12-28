/* ---------- the settings screens ----------
   One list of pages (PAGES) and one place the owner is at (`at`). The computer shows it in a window whose sidebar stays; the phone in one sheet with "back" and "close" always in the same corners.
   A page inside another names its parent in `up`. Coming back restores the scroll and the focus. Everything saves by itself; the line at the bottom says how the saving went. */
(function () {
  'use strict';
  const C = window.ArnakSettings, N = window.ArnakModules, NU = window.ArnakNav, M = window.MN, el = M.el, PM = window.ArnakPerfModel, ST = window.ArnakState, G = () => window.mnGear || {}, isPhone = () => C.dev() === 'phone', ltr = (t) => '\u2066' + t + '\u2069';
  const svg = (d) => '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const IC = { imp: svg('<path d="M12 4v11M7.500 10.500L12 15l4.500-4.500M5 19.500h14"/>'), general: svg('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'), nav: svg('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M' + (window.ArnakText.rtl ? 15 : 9) + ' 4v16"/>'), inv: svg('<path d="M4 16l5-5 4 3 7-8M15 6h5v5"/>'), alerts: svg('<path d="M6 9.500a6 6 0 0 1 12 0c0 5 2 6.500 2 6.500H4s2-1.500 2-6.500M10 19.500a2.200 2.200 0 0 0 4 0"/>'), data: svg('<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.700 3.100 3 7 3s7-1.300 7-3V6M5 12c0 1.700 3.100 3 7 3s7-1.300 7-3"/>') };

  /* ---------- rows ---------- */
  let n = 0;
  const line = (label, sub, ...tail) => { const r = el('div', 'st-row'), t = el('div', 'st-t'); t.append(el('span', '', label)); if (sub) t.append(typeof sub === 'string' ? el('small', '', sub) : sub); r.append(t, ...tail); return r; };
  const group = (title, rows, note) => { const g = el('section', 'st-g'); if (title) g.append(el('h4', '', title)); const b = el('div', 'st-b'); b.append(...rows.filter(Boolean)); g.append(b); if (note) g.append(el('p', 'st-note', note)); return g; };
  const choice = (id, label, opts) => { const s = el('select', 'st-sel'); s.setAttribute('aria-label', label); s.dataset.k = id; if (!opts.length) { opts = [['', $t('settings.noData')]]; s.disabled = true; } for (const [v, t] of opts) { const o = el('option', '', t); o.value = v; s.append(o); } if (!s.disabled) s.value = C.get(id); s.onchange = () => C.set(id, s.value); return line(label, null, s); };
  /* two or three short options side by side */
  const seg = (id, label, opts, get, set) => { const g = el('div', 'st-seg'); g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', label); const paint = () => [...g.children].forEach((b) => { const on = b.dataset.v === get(); b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; });
    for (const [v, t] of opts) { const b = el('button', '', t); b.type = 'button'; b.dataset.v = v; b.dataset.k = id + v; b.setAttribute('role', 'radio'); b.onclick = () => { set(v); paint(); }; g.append(b); } g.onkeydown = (e) => { const x = window.ArnakText.rtl ? 1 : -1, d = { ArrowLeft: x, ArrowDown: 1, ArrowRight: -x, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const l = [...g.children], b = l[(l.indexOf(document.activeElement) + d + l.length) % l.length]; b.click(); b.focus(); }; paint(); return line(label, null, g); }, pick = (id, label, opts) => seg(id, label, opts, () => C.get(id), (v) => C.set(id, v));
  /* the language: choosing another one restarts the app, once the choice is kept */
  const language = () => { const T = window.ArnakText, r = seg('lang', $t('settings.language'), T.languages, () => T.lang, T.choose); r.querySelectorAll('button').forEach((b) => { b.lang = b.dataset.v; }); return r; };
  /* the whole row answers a tap, not only the switch */
  const flip = (label, sub, on, fn, off) => { const b = el('button', 'nv-sw' + (on ? ' on' : '')); b.type = 'button'; b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(on)); b.setAttribute('aria-label', label); b.dataset.k = 'sw' + label; b.disabled = !!off; b.onclick = () => { const v = b.getAttribute('aria-checked') !== 'true'; b.classList.toggle('on', v); b.setAttribute('aria-checked', String(v)); if (window.M3KIT && isPhone()) window.M3KIT.hap(); fn(v); }; const r = line(label, sub, b); r.classList.add('st-tap'); r.onclick = (e) => { if (e.target !== b && !b.disabled) b.click(); }; return r; };
  const link = (id, value, lv) => { const b = el('button', 'st-row st-link'); b.type = 'button'; b.dataset.k = 'go-' + id; b.append(el('span', 'st-t', PAGES[id].name()), el('span', 'st-v' + (lv ? ' l' + lv : ''), value || ''), el('i', 'st-go')); b.onclick = () => { if (isPhone()) window.M3KIT.hap(); go(id); }; return b; };
  const fact = (label, value, sub, lv) => line(label, sub, el('span', 'st-v' + (lv ? ' l' + lv : ''), value));
  /* a number that saves when the field is left. under(box, bad) writes the small line below the label */
  function number({ label, unit, k = 1, max, get, set, under, key }) {
    const show = (v) => (v == null ? '' : String(+(v * k).toFixed(2))), f = el('label', 'st-num'), i = el('input'), sub = el('div', 'st-s'); i.type = 'text'; i.inputMode = 'decimal'; i.enterKeyHint = 'done'; i.autocomplete = 'off'; i.dir = 'ltr'; i.id = 'st-n' + ++n; i.dataset.k = key; i.setAttribute('aria-label', label + ' (' + unit + ')'); sub.id = i.id + 's'; i.setAttribute('aria-describedby', sub.id);
    f.append(i, el('span', '', unit)); const r = line(label, sub, f), paint = (bad) => { if (!bad) i.value = show(get()); i.classList.toggle('bad', !!bad); i.setAttribute('aria-invalid', String(!!bad)); sub.classList.toggle('bad', !!bad); sub.replaceChildren(); if (bad) sub.append($t('settings.enterANumberUpTo', { x: ltr(unit === '$' ? '$' + max : max + unit) })); else if (under) under(sub, paint, i); };
    i.onfocus = () => i.select(); i.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); i.blur(); } };
    i.onchange = () => { const t = i.value.trim(), n = window.mnNum(t), v = t === '' ? null : n == null ? NaN : n / k; paint(!set(v)); }; paint(); return r;
  }
  /* an assumption of the simulation: worked out on its own until the owner types one, and then marked as theirs */
  const amount = (id, label, unit, auto) => { const k = unit === '%' ? 100 : 1, txt = auto.v == null ? '' : ltr(unit === '$' ? '$' + +auto.v.toFixed(2) : +(auto.v * 100).toFixed(2) + '%'), max = { 'sim.taxRate': 60, 'sim.trade': 1000 }[id] || 20;
    return number({ label, unit, k, max, key: id, get: () => C.get(id) ?? auto.v, set: (v) => C.set(id, v), under: (s, paint, i) => { const own = C.get(id) !== null; i.classList.toggle('auto', !own); s.append(el('em', own ? 'own' : '', own ? $t('settings.manual') : $t('settings.automatic'))); if (!own) { s.append(auto.t); return; } const x = el('button', 'st-x', auto.v == null ? $t('settings.backToAutomatic') : $t('settings.backToAutomatic2', { x: txt })); x.type = 'button'; x.setAttribute('aria-label', $t('settings.backToTheAutomaticValue', { name: label })); x.onclick = (e) => { e.preventDefault(); C.set(id, null); paint(); if (!isPhone()) i.focus(); }; s.append(x); } }); };

  /* ---------- putting a page back to its defaults: at once, with a way to undo ---------- */
  let undo = null, slot = null;
  const resetter = (label, done, changed, run) => { const w = el('div'), paint = () => { w.replaceChildren(undo ? NU.undoRow(done, () => { const u = undo; undo = null; u(); show('stay'); }) : changed() ? NU.resetRow(label, () => { undo = run(); show('stay'); const b = root().querySelector('.nv-undo'); if (b) b.focus({ preventScroll: true }); }) : ''); }; slot = paint; paint(); return w; };
  const back = (label, done, ids) => resetter(label, done, () => ids.some((x) => C.get(x) !== C.def(x)), () => { const was = ids.map((x) => [x, C.get(x)]); ids.forEach((x) => C.set(x, C.def(x))); return () => was.forEach(([x, v]) => C.set(x, v)); });

  /* ---------- Telegram alerts: kept in the sheet, where the script that sends them reads. One cell is written per choice, only after the sheet was read ---------- */
  const A = { own: {}, wait: new Set(), busy: false, bad: false }, CELL = { near: 2, atr: 3, paused: 4, lists: 5 }, FIRST = { near: 3, atr: 1.5, lists: 'all' }, J = JSON.stringify;
  const lists = () => { const w = dash.data('watchlist'), o = []; if (w.status === 'ok') w.data.forEach((r) => { if (r && r.List && r['Google symbol'] && !o.includes(String(r.List))) o.push(String(r.List)); }); return o; };
  const alertCfg = () => { const c = window.mnWatch.cfg(); for (const k in A.own) if (!A.wait.has(k) && J(c[k]) === J(A.own[k])) delete A.own[k]; return { ...c, ...A.own }; };
  /* can anything send them? The script says so itself, in the Health tab. An Arnak from before the first setup may have a script that doesn't report, so nothing changes there. null = not known yet */
  const sends = () => { if (!window.ArnakFirst.on()) return true; const h = health(); return h === null || (!h.length && dash.data('health_status').status === 'loading') ? null : h.some((x) => x.key === 'alerts' && x.success); };
  const cell = (k, v) => (k === 'paused' ? (v ? 'TRUE' : 'FALSE') : k === 'lists' ? (v === 'all' ? 'all' : v.join('|') || 'none') : v);
  function setAlert(k, v) { A.own[k] = v; A.wait.add(k); sendAlerts(); if (slot) slot(); }
  async function sendAlerts() {
    if (A.busy) return; A.busy = true; A.bad = false; tell();
    while (A.wait.size) { const k = [...A.wait][0], v = A.own[k]; try { await window.ArnakData.write("'Alert settings'!B" + CELL[k], [[cell(k, v)]]); if (A.own[k] === v) A.wait.delete(k); } catch (e) { A.bad = true; break; } }
    A.busy = false; if (!A.bad) { window.ArnakData.refresh('alert_cfg'); } tell();
  }

  /* ---------- pages ---------- */
  const CARDS = ['summary', 'bank', 'stocks', 'year', 'subs', 'ins', 'pension'], layKey = (p) => (p === 'stocks' ? 'inv.layout.v7' : 'layout.' + p + (p === 'pension' ? '.v2' : '.v1'));
  const curPage = () => { const p = document.querySelector('.mn-main > .mn-page:not([hidden])'); return p ? p.id : N.HOME; };
  const starts = () => { const s = N.state(); return isPhone() ? s.phone.tabs.concat(s.phone.more) : s.desk.order.filter((x) => x !== '|' && !s.desk.hidden.includes(x)); };
  const health = () => window.mnHealth.list(), sick = () => window.mnHealth.count(), dot = (lv) => { const d = el('span', 'st-dot l' + lv); d.setAttribute('aria-hidden', 'true'); return d; };
  const empty = (t, retry) => { const p = el('div', 'st-empty', t); if (retry) { const b = el('button', 'mn-btn', $t('settings.tryAgain')); b.type = 'button'; b.onclick = () => window.ArnakData.retry(); p.append(b); } return p; };
  const issue = (x) => String(x.flag).replace(/^check:?\s*/i, ''); let tx = null;
  const PAGES = {
    general: { name: () => $t('settings.general'), fill(b) {
      const list = starts(), start = C.get('start');
      b.append(group(isPhone() ? $t('settings.phoneOnly') : $t('settings.computerOnly'), [choice('start.' + C.dev(), $t('settings.startPage'), (list.includes(start) ? list : [start, ...list]).map((x) => [x, N.get(x).name])), flip($t('settings.hideAmounts'), null, C.get('privacy'), (v) => C.set('privacy', v))], $t('settings.blursTheAmountsOnScreen')),
        group($t('settings.onAllDevices'), [language(), flip($t('settings.reduceMotion'), C.deviceCalm() ? $t('settings.turnedOnInThisDevices') : null, C.get('calm') || C.deviceCalm(), (v) => C.set('calm', v), C.deviceCalm())]),
        /* hidden amounts are left as they are: a reset must not show them */
        back($t('settings.resetGeneralSettings'), $t('settings.generalSettingsWereReset'), ['start.' + C.dev(), 'calm', 'look'])); } },
    nav: { name: () => (isPhone() ? $t('settings.tabBarAndPages') : $t('settings.menuAndLayout')), fill(b, again) {
      const x = el('div'); if (isPhone()) { b.append(x); NU.phone(x); return; }
      const g = el('section', 'st-g'); g.append(el('h4', '', $t('settings.menuOnTheComputer')), x); b.append(g); NU.desk(x);
      const p = curPage(), act = (t, fn, label) => { const z = el('button', 'mn-btn st-act', t); z.type = 'button'; z.setAttribute('aria-label', label); z.onclick = fn; return z; }, moved = CARDS.filter((c) => ST.get(layKey(c), null));
      const rows = [CARDS.includes(p) ? line($t('settings.arrangeCardsOn', { n: N.get(p).name }), null, act($t('common.edit'), () => { close(); G().edit(); }, $t('settings.editTheLayoutOf', { n: N.get(p).name }))) : null, ...moved.map((c) => line(N.get(c).name, $t('settings.cardsRearranged'), act($t('common.reset'), () => { if (c === 'stocks') G().resetStocks(); else window.mnPageGrid.reset(c); ST.set(layKey(c), null); again(); }, $t('settings.resetTheLayoutOf', { n: N.get(c).name }))))];
      if (rows.some(Boolean)) b.append(group($t('settings.cardsOnEachPage'), rows)); } },
    inv: { name: () => $t('common.investments'), fill(b) {
      const own = SIM.filter((x) => C.get(x) !== null).length;
      const P = window.ArnakPortfolio, H = window.ArnakHistory; if (P && P.on()) { const l = P.fundList(), w = C.get('inv.funds'), miss = H && PAGES.hist ? H.needs().filter((o) => o.state === 'none').length : 0; b.append(group(null, [choice('inv.range', $t('settings.defaultTimeRange'), window.MN_RANGES.map(([k, t]) => [k, t.charAt(0).toUpperCase() + t.slice(1)])), PAGES.funds ? link('funds', (w ? l.filter((f) => w.includes(f.symbol)) : l.slice(0, 1)).map((f) => f.symbol).join(', ')) : null, PAGES.hist ? window.ArnakSettingsUI.kit.history(miss ? $t('price.nMissing', { n: miss }) : '', miss ? 1 : 0) : null, window.ArnakSettingsUI.kit.prices ? window.ArnakSettingsUI.kit.prices('inv') : null].filter(Boolean)), back($t('settings.resetComparisonPreferences'), $t('settings.comparisonPreferencesWereReset'), ['inv.range', 'inv.base', 'inv.measure', 'inv.funds'])); return; }
      b.append(group($t('settings.portfolioComparison'), [choice('inv.fund', $t('settings.preferredIndex'), window.ArnakPerf.funds()), choice('inv.range', $t('settings.defaultTimeRange'), window.MN_RANGES.map(([k, t]) => [k, t.charAt(0).toUpperCase() + t.slice(1)])), isPhone() ? null : pick('inv.unit', $t('settings.showTheComparisonIn'), [['ils', $t('settings.amounts')], ['pct', $t('common.percent')]])]),
        group(null, [link('sim', own ? (own === 1 ? $t('settings.1ManualValue') : $t('settings.manualValues', { x: own })) : $t('settings.automatic')), window.ArnakSettingsUI.kit.prices ? window.ArnakSettingsUI.kit.prices('inv') : null]),
        back($t('settings.resetComparisonPreferences'), $t('settings.comparisonPreferencesWereReset'), ['inv.fund', 'inv.range', 'inv.unit'])); } },
    sim: { up: 'inv', name: () => $t('settings.advancedSimulationSettings'), fill(b) {
      const P = window.ArnakPerf.base(), u = (P && P.usual) || {}, base = (window.ARNAK_ME || {}).compare || {}, bc = base.costs || {}, au = (k) => (bc[k] != null ? { v: bc[k], t: $t('settings.setAtInstallation') } : u[k] != null ? { v: u[k], t: $t('settings.basedOnYourTrades') } : { v: null, t: $t('settings.notEnoughDataLeftOut') });
      const w = el('p', 'st-info', $t('settings.theseValuesAreUsedOnly'));
      b.append(w, group($t('common.tax'), [amount('sim.taxRate', $t('settings.capitalGainsTax'), '%', base.taxRate != null ? { v: base.taxRate, t: $t('settings.setAtInstallation') } : { v: PM.TAX, t: $t('settings.theStandardRate') })]),
        group($t('settings.foreignIndices'), [amount('sim.fx', $t('settings.currencyConversionCost'), '%', au('fx')), amount('sim.trade', $t('settings.feePerTrade'), '$', au('trade'))]),
        group($t('settings.israeliFunds'), [amount('sim.buy', $t('settings.buyingFee'), '%', au('buy')), amount('sim.sell', $t('settings.sellingFee'), '%', au('sell'))]),
        back($t('settings.backToAutomaticValues'), $t('settings.allValuesAreAutomaticAgain'), SIM)); } },
    alerts: { name: () => $t('settings.telegramAlerts'), live: () => dash.data('alert_cfg').status + lists() + sends(), fill(b, again) {
      const s = sends(); if (!s) { b.append(s === null ? empty(health() ? $t('common.loading') : $t('settings.couldntReadTheDataStatus'), !health()) : group(null, [fact($t('settings.telegramAlerts'), $t('settings.notConnected'))], $t('settings.alertsNeedAScript'))); return; }
      const st = dash.data('alert_cfg').status; if (st !== 'ok') { b.append(empty(st === 'loading' ? $t('common.loading') : $t('settings.couldntReadTheAlertSettings'), st !== 'loading')); return; }
      const c = alertCfg(), names = lists(), on = !c.paused, has = (x) => c.lists === 'all' || c.lists.includes(x), hint = (t) => (s) => s.append(t);
      b.append(group(null, [flip($t('settings.sendAlerts'), null, on, (v) => { setAlert('paused', !v); again(); })], $t('settings.youGetAMessageWhen')));
      if (!on) return;
      if (names.length) b.append(group($t('settings.watchlists'), names.map((x) => flip(window.mnWatch.shown(x), null, has(x), (v) => { const now = alertCfg().lists, l = names.filter((y) => (y === x ? v : now === 'all' || now.includes(y))); setAlert('lists', l.length === names.length ? 'all' : l); }))));
      const num = (k, max) => (v) => { if (!(v > 0 && v <= max)) return false; if (v !== alertCfg()[k]) setAlert(k, v); return true; };
      b.append(group($t('settings.whenToAlert'), [number({ label: $t('settings.distanceFromTheAverage'), unit: '%', max: 20, key: 'near', get: () => alertCfg().near, set: num('near', 20), under: hint($t('settings.howFarBelowTheAverage')) }), number({ label: $t('settings.stopPriceDistance'), unit: '×', max: 5, key: 'atr', get: () => alertCfg().atr, set: num('atr', 5), under: hint($t('settings.howManyTypicalDailyMoves')) })]),
        resetter($t('settings.resetAlertSettings'), $t('settings.alertSettingsWereReset'), () => { const q = alertCfg(); return Object.keys(FIRST).some((k) => J(q[k]) !== J(FIRST[k])); }, () => { const was = alertCfg(), ch = Object.keys(FIRST).filter((k) => J(was[k]) !== J(FIRST[k])); ch.forEach((k) => setAlert(k, FIRST[k])); return () => ch.forEach((k) => setAlert(k, was[k])); })); } },
    data: { name: () => $t('settings.dataAndMaintenance'), read: true, note: () => sick(), live: () => J(health()) + sick() + (window.mnForeign ? J(window.mnForeign()) : ''), fill(b) {
      const h = health() || [], of = (k) => h.find((x) => x.key === k), last = (k) => (of(k) ? of(k).lastOk : $t('settings.noReport')), lv = (k) => (of(k) && of(k).level) || 0, c = sick(), w = dash.data('st_log'), wait = w.status === 'ok' ? w.data.filter((r) => r.Status === 'ready for approval').length : 0;
      /* a new owner sees only what reports in their Sheet; a line that was never set up isn't a missing report */
      const has = (k) => !window.ArnakFirst.on() || of(k), upd = [has('quick_log') && fact($t('settings.purchases'), last('quick_log'), null, lv('quick_log')), has('bank_check') && fact($t('settings.bankAndCards'), last('bank_check'), null, lv('bank_check')), (wait || has('statements')) && fact($t('settings.investmentStatements'), wait === 1 ? $t('settings.1WaitingForApproval') : wait ? $t('settings.waitingForApproval', { x: wait }) : last('statements'), wait ? $t('settings.approveThemInTheSheets') : null, wait ? 1 : lv('statements')), has('backup') && fact($t('settings.backup'), last('backup'), null, lv('backup'))].filter(Boolean);
      const fx = window.ArnakSettingsUI.kit.rates ? window.ArnakSettingsUI.kit.rates() : null;
      b.append(group(null, [link('health', c ? $t('settings.toReview', { x: c }) : $t('settings.allGood'), c ? window.mnHealth.level() : 0), fx].filter(Boolean)), ...(upd.length ? [group($t('common.lastUpdated'), upd)] : []),
        group($t('settings.aboutArnak'), [link('news', $t('settings.version', { x: ltr(window.ARNAK_VERSION.v) })), window.ArnakSettingsUI.kit.update ? window.ArnakSettingsUI.kit.update() : null])); } },
    health: { up: 'data', read: true, name: () => $t('settings.dataStatus'), live: () => J(health()) + dash.data('health_status').status + sick(), fill(b) {
      const list = health(), iss = window.mnHealth.issues(); const none = list && !list.length && dash.data('health_status').status === 'ok'; if (!list || (!list.length && !none)) { b.append(empty(list ? $t('common.loading') : $t('settings.couldntReadTheDataStatus'), !list)); return; }
      if (iss.length) b.append(group($t('settings.needsAttention'), [link('issues', String(iss.length), 1)]));
      if (none) { b.append(empty($t('settings.nothingRunsByItself'))); return; }
      b.append(group($t('settings.automaticUpdates'), list.slice().sort((a, z) => z.level - a.level).map((s) => { const t = el('div', 'st-s', s.level ? $t('settings.lastSuccess', { x: s.lastOk }) : $t('settings.updated', { x: s.lastOk })); if (s.level && s.lastTry !== s.lastOk) t.append($t('settings.lastAttempt', { x: s.lastTry })); if (s.error && s.level > 0) t.append(el('div', 'er', String(s.error).slice(0, 140))); const r = line(s.label, t, el('span', 'st-v l' + s.level, s.stateText)); r.prepend(dot(s.level)); r.classList.add('st-hl'); return r; }))); } },
    issues: { up: 'health', read: true, name: () => $t('settings.transactionsToReview'), live: () => String(sick()), fill(b) {
      const iss = window.mnHealth.issues(), K = window.M3KIT; if (!iss.length) { b.append(empty($t('settings.noTransactionsToReview'))); return; }
      b.append(group(null, iss.map((x, i) => { const v = el('span', 'st-v n', M.ils(x.amount)), sub = M.dayHe(x.date) + ' · ' + issue(x); if (!isPhone()) return line(x.merchant || '—', sub, v); const r = el('button', 'st-row st-link'), t = el('span', 'st-t', x.merchant || '—'); r.type = 'button'; r.dataset.k = 'tx' + i; t.append(el('small', '', sub)); r.append(t, v, el('i', 'st-go')); r.onclick = () => { K.hap(); tx = x; go('tx', 'tx' + i); }; return r; }))); } },
    tx: { up: 'issues', phone: true, read: true, name: () => $t('settings.transactionDetails'), fill(b) { window.M3KIT.purchase(b, tx, (x) => { tx = x; show('fwd'); }); } },
    news: { up: 'data', read: true, name: () => $t('settings.whatsNew'), fill(b) { for (const r of window.ARNAK_VERSION.log) { const g = el('section', 'st-g st-ver'), h = el('h4'), l = el('ul'); h.append(el('b', '', r.v), el('small', '', M.dayHe(r.d))); for (const t of r.t) l.append(el('li', '', t)); g.append(h, l); b.append(g); } } },
    /* the first screen on the phone; on the computer the sidebar does this */
    home: { up: 'more', phone: true, name: () => $t('common.settings'), live: () => String(sick()), fill(b) { b.append(group(null, TOP.map((id) => { const c = PAGES[id].note ? PAGES[id].note() : 0, r = link(id, c ? $t('settings.toReview', { x: c }) : '', c ? window.mnHealth.level() : 0), i = el('span', 'st-ic'); i.innerHTML = IC[id]; r.prepend(i); return r; }))); } },
  };
  const SIM = ['sim.taxRate', 'sim.fx', 'sim.trade', 'sim.buy', 'sim.sell'], TOP = ['general', 'nav', 'inv', ...(window.ArnakImport.can() ? ['imp'] : []), 'alerts', 'data'], top = (id) => { while (PAGES[id].up && PAGES[id].up !== 'more') id = PAGES[id].up; return id; };

  /* ---------- where the owner is, and moving around ---------- */
  let at = 'general', where = null, direct = null, win = null, sig = ''; const memo = {};       // where: null (closed) | desk | phone
  const root = () => (where === 'phone' ? document.querySelector('.m3-sheet') : win), scroller = () => root().querySelector('.st-body');
  const parent = () => (where === 'phone' ? (direct === at ? 'more' : PAGES[at].up || 'home') : PAGES[at].up);
  const settle = () => { const a = document.activeElement; if (a && a.closest('.st-num')) a.blur(); };      // a number still being typed is saved first
  const shut = () => { if (PAGES[at] && PAGES[at].leave) PAGES[at].leave(); };
  const leave = () => { settle(); undo = null; memo[at] = { y: scroller().scrollTop, k: '' }; shut(); };
  function go(id, k = 'go-' + id) { leave(); memo[at].k = k; at = id; show('fwd'); }
  function goBack() { const p = parent(); leave(); if (isPhone()) window.M3KIT.hap(); if (p === 'more') { where = null; window.M3KIT.more(); return; } at = p; show('back'); }
  /* read: a page with nothing to choose, so the line about saving stays empty
     dir: fwd | back | tab (another section) | stay (same page, fresh content) */
  function show(dir) {
    const S = root(), P = PAGES[at], box = scroller(), y = box.scrollTop, a = document.activeElement, k = dir === 'stay' && box.contains(a) ? a.dataset.k : '', up = parent(), h = S.querySelector('.st-h'), bk = S.querySelector('.st-back'), v = el('div', 'st-view' + (dir === 'fwd' || dir === 'back' ? ' ' + dir : ''));
    slot = null; sig = P.live ? P.live() : ''; h.textContent = P.name(); bk.hidden = !up; if (up) bk.setAttribute('aria-label', $t('settings.backTo', { name: (up === 'more' ? $t('settings.more') : PAGES[up].name()) })); S.setAttribute('aria-label', at === 'home' ? $t('common.settings') : $t('settings.settings', { name: P.name() }));
    S.classList.toggle('imp', top(at) === 'imp'); P.fill(v, () => show('stay')); box.replaceChildren(v); box.scrollTop = dir === 'stay' ? y : dir === 'back' ? (memo[at] || {}).y || 0 : 0;
    if (where === 'desk') side(); tell();
    const f = (q) => q && box.querySelector('[data-k="' + CSS.escape(q) + '"]'), t = dir === 'stay' ? f(k) : dir === 'back' ? f((memo[at] || {}).k) || h : dir === 'tab' ? null : h; if (t) t.focus({ preventScroll: true });
  }
  /* new data, or a choice made on another device, while the page is open. Never under the owner's fingers */
  const fresh = (force) => { if (!where || root().querySelector('.drag') || (document.activeElement && document.activeElement.closest('.st-num'))) return; const P = PAGES[at]; if (force || (P.live && P.live() !== sig)) show('stay'); };

  /* ---------- how the saving went ---------- */
  /* only a choice made here is told. What was on its way before the settings opened, and what the greeting and the alerts keep by themselves, is saved without a word */
  let timer = 0, last = 'idle', before = []; const OWN = ['greetLast', 'greetSeen', 'dismissed'], opened = () => { last = 'idle'; before = ST.waiting ? ST.waiting() : []; }, quiet = () => { if (!ST.waiting) return false; const l = ST.waiting(); before = before.filter((k) => l.includes(k)); return l.every((k) => before.includes(k) || OWN.includes(k)); };
  function tell() {
    if (!where) return; const st = ST.status(), s = A.bad ? 'sheet' : A.busy ? 'saving' : st === 'saving' && quiet() ? 'saved' : st, box = root().querySelector('.st-stat'); clearTimeout(timer);
    const put = (c, t, retry) => { last = c; if (box.dataset.s === c) return; box.dataset.s = c; box.replaceChildren(el('span', '', t)); if (retry) { const b = el('button', '', $t('settings.tryAgain')); b.type = 'button'; b.onclick = retry; box.append(b); } }, idle = () => put(PAGES[at].read ? 'none' : 'idle', PAGES[at].read ? '' : $t('settings.changesSaveAutomatically'));
    if (s === 'sheet') put('sheet', $t('settings.alertSettingsWerentSaved'), sendAlerts); else if (s === 'failed') put('failed', $t('settings.savedOnThisDeviceOnly'), () => ST.retry());
    else if (s === 'local') put('local', $t('settings.savedOnThisDevice')); else if (s === 'saving') { if (last === 'idle' || last === 'none' || last === 'saved') last = 'wait'; timer = setTimeout(() => put('saving', $t('settings.saving')), 350); }
    else if (last === 'idle' || last === 'none') idle(); else { put('saved', $t('settings.saved')); timer = setTimeout(idle, 2200); }
  }
  if (ST.onStatus) ST.onStatus(tell);

  /* ---------- computer: the window ---------- */
  const head = (box) => { const b = el('button', 'st-back'), h = el('h3', 'st-h'); b.type = 'button'; b.hidden = true; b.onclick = goBack; h.tabIndex = -1; box.append(b, h); return box; }, foot = () => { const s = el('div', 'st-stat'); s.setAttribute('role', 'status'); return s; };
  function side() { const nav = win.querySelector('.st-side nav'), on = top(at); if (!nav.children.length) nav.append(...TOP.map((id) => { const b = el('button', 'st-tab'); b.type = 'button'; b.dataset.s = id; const i = el('span'); i.innerHTML = IC[id]; b.append(i, el('span', 'nm', PAGES[id].name()), el('em')); b.onclick = () => { leave(); at = id; show('tab'); }; return b; }));
    for (const b of nav.children) { const id = b.dataset.s, c = PAGES[id].note ? PAGES[id].note() : 0, e = b.querySelector('em'); b.classList.toggle('on', id === on); if (id === on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); e.hidden = !c; e.textContent = c || ''; } }
  function close(quiet) { if (where !== 'desk') return; settle(); shut(); undo = null; where = null; win.hidden = true; if (!quiet) (from && from.isConnected && from.offsetWidth ? from : document.getElementById('gear')).focus(); from = null; }
  let from = null;          // the button that opened the window: closing gives the focus back to it
  function desk() {
    { const a = document.activeElement; if (a && a.tagName === 'BUTTON' && !(win && win.contains(a))) from = a; }
    if (!win) {
      win = el('div', 'mn-sheet st-win'); win.setAttribute('role', 'dialog'); win.setAttribute('aria-modal', 'true'); const bg = el('div', 'mn-sheet-bg'), p = el('div', 'mn-sheet-panel'), x = el('button', 'mn-sheet-x', '✕'), w = el('div', 'st-wrap'), sd = el('div', 'st-side'), nv = el('nav'), m = el('div', 'st-main'); x.type = 'button'; x.setAttribute('aria-label', $t('common.close2')); nv.setAttribute('aria-label', $t('settings.settingsSections')); x.onclick = bg.onclick = () => close();
      sd.append(el('h3', '', $t('common.settings')), nv, foot()); m.append(head(el('div', 'st-bar')), el('div', 'st-body')); w.append(sd, m); p.append(x, w); win.append(bg, p); document.querySelector('.mn').append(win);
      document.addEventListener('keydown', (e) => { if (where !== 'desk') return; if (e.key === 'Escape') { e.preventDefault(); close(); } if (e.key !== 'Tab') return; const f = [...win.querySelectorAll('button:not(:disabled),select:not(:disabled),input,textarea')].filter((q) => q.offsetWidth && q.tabIndex >= 0), i = f.indexOf(document.activeElement); if ((i < 0 && !win.contains(document.activeElement)) || (e.shiftKey ? i === 0 : i === f.length - 1)) { e.preventDefault(); f[i >= 0 && e.shiftKey ? f.length - 1 : 0].focus(); } });
    }
    if (PAGES[at].phone) at = at === 'tx' ? 'issues' : 'general'; where = 'desk'; opened(); win.hidden = false; show('tab'); win.querySelector('.st-tab.on').focus();
  }

  /* ---------- phone: the sheet ---------- */
  function sheet() {
    const K = window.M3KIT; K.openSheet('', (b) => { where = 'phone'; opened(); b.append(head(el('div', 'st-bar')), el('div', 'st-body'), foot()); show('fwd'); }, () => { shut(); where = null; undo = null; K.settle(); }, 'st-on');
  }
  /* the keyboard covers the bottom of the screen without telling the page layout: the sheet gets shorter, and the field stays in sight */
  { const V = window.visualViewport, H = document.documentElement; if (V) { const fit = () => { const k = where === 'phone' ? Math.max(0, Math.round(innerHeight - V.height - V.offsetTop)) : 0; H.style.setProperty('--kb', (k > 80 ? k : 0) + 'px'); const a = document.activeElement; if (k > 80 && a && a.closest('.st-body')) a.scrollIntoView({ block: 'center' }); }; V.addEventListener('resize', fit); V.addEventListener('scroll', fit); } }

  function open(id) { if (id) at = id; else if (!isPhone()) at = top(at); if (isPhone()) phone(id); else desk(); }
  /* straight = opened from a button outside the settings, so "back" goes there */
  function phone(id, straight) { at = id || 'home'; direct = straight ? id : null; sheet(); }
  /* the window was resized or turned across the phone width while the settings are open: same page, other frame */
  matchMedia('(max-width:640px)').addEventListener('change', (e) => { if (!where) return; const id = at; if (e.matches) { close(true); at = id; direct = null; sheet(); } else { window.M3KIT.close(); at = id; desk(); } });

  /* ---------- the quick eye: hides amounts without opening settings ---------- */
  const eyes = new Set(); function eye(c) { const b = el('button', c); b.type = 'button'; b.innerHTML = N.EYE; b.setAttribute('aria-label', $t('settings.hideAmounts')); b.onclick = (e) => { e.stopPropagation(); if (window.M3KIT) window.M3KIT.hap(); C.set('privacy', !C.get('privacy')); }; eyes.add(b); mark(); return b; }
  function mark() { for (const b of eyes) { const on = C.get('privacy'); b.classList.toggle('off', on); b.setAttribute('aria-pressed', String(on)); if (!b.isConnected && b.dataset.seen) eyes.delete(b); if (b.isConnected) b.dataset.seen = 1; } }
  { const bell = document.getElementById('bell'); if (bell) bell.before(eye('mn-bell mn-eye d-only')); }
  document.addEventListener('mn:settings', (e) => { mark(); if (slot && where) slot(); if (e.detail === 'inv.range') { window.MN_VIEW.range = C.get('inv.range'); ['pf_chart', 'pf_chip', 'pf_ranges'].forEach((x) => dash.draw(x)); } if (/^(inv|sim)\./.test(e.detail) && window.ArnakPerf) window.ArnakPerf.settings(e.detail); });
  if (ST.onChange) ST.onChange(() => { mark(); fresh(true); }); dash.onData(() => fresh());
  /* the page Arnak opens on; a link to a page wins. Choices that arrive from the cloud a moment later count too, unless the app is already in use */
  let used = !!location.hash.slice(1); for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => { used = true; }, { capture: true, once: true });
  const first = () => { if (used) return; const s = C.get('start'); if (s !== N.HOME && curPage() === N.HOME) document.getElementById('nav-' + s).click(); }; setTimeout(first, 0);
  const V = ['inv.range', 'inv.fund', 'inv.unit'], seen = V.map((k) => C.get(k)); ST.ready.then(() => { mark(); if (used) return; first(); V.forEach((k, i) => { if (C.get(k) !== seen[i]) document.dispatchEvent(new CustomEvent('mn:settings', { detail: k })); }); });
  window.ArnakSettingsUI = { open, phone, eye,
    /* for pages kept in a file of their own (import.js) */
    kit: { /* another section of the settings, with its own place in the side list and on the phone: first, or before Data */
      section(id, icon, first) { if (TOP.includes(id)) return; IC[id] = svg(icon); if (first) { TOP.unshift(id); if (!where && at === 'general') at = id; } else TOP.splice(TOP.indexOf('data'), 0, id); }, el, line, group, link, fact, seg, flip, empty, icon: IC, svg, pages: PAGES, go, back: goBack, at: () => (where ? at : ''), stay: () => { if (where) show('stay'); } } };
})();
