/* ---------- the first dashboard of a new owner ----------
   Next steps, the parts of the net worth with what is still to be added, empty cards that say what fills them, and typing in a balance. Settings → Profile is for every owner: ui/settings/profile.js.
   Everything asks ArnakFirst.on() (core/first.js): for an owner who didn't go through the setup nothing here is shown. */
(function () {
  'use strict';
  const F = window.ArnakFirst, W = window.ArnakSetup, D = window.ArnakSample, IDEAS = window.ARNAK_IDEAS, M = window.MN, el = M.el, T = window.ArnakText, X = window.ARNAK_SETUP_TEXT[T.lang], t = (k, v = {}) => Object.keys(v).reduce((s, x) => s.replace('{' + x + '}', v[x]), X[k]); if (!F.on()) return;
  const A = window.ArnakData, R = window.ArnakRecords, phone = () => matchMedia('(max-width:640px)').matches, imports = () => window.ArnakImportUI.can(), url = (window.__BOOT || {}).url || '', btn = (cls, text, f) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = f; return b; }, icon = (k, s) => { const x = document.createElement('template'); x.innerHTML = W.ico(k, s); return x.content; };

  /* ---------- small windows ---------- */
  let shut = null;
  function win(label, fill) {
    if (shut) shut(); const from = document.activeElement, w = el('div', 'mn-sheet fs-win'), bg = el('div', 'mn-sheet-bg'), p = el('div', 'mn-sheet-panel'), x = btn('mn-sheet-x', '✕', () => shut()), b = el('div', 'fs-in'), h = el('h3', '', label); w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', label); x.setAttribute('aria-label', t('close')); h.tabIndex = -1;
    b.append(h); p.append(x, b); w.append(bg, p); bg.onclick = () => shut(); const host = document.querySelector('.mn'), others = [...host.children].filter((e) => !e.inert); others.forEach((e) => { e.inert = true; }); const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); shut(); } }; document.addEventListener('keydown', key);
    shut = () => { shut = null; document.removeEventListener('keydown', key); others.forEach((e) => { e.inert = false; }); w.remove(); if (from && from.isConnected) from.focus({ preventScroll: true }); }; host.append(w); fill(b); h.focus({ preventScroll: true }); return b;
  }
  const copy = (text, b, box) => { const all = () => { const r = document.createRange(); r.selectNodeContents(box); getSelection().removeAllRanges(); getSelection().addRange(r); b.textContent = t('selected'); }; try { navigator.clipboard.writeText(text).then(() => { b.textContent = t('copied'); }, all); } catch (e) { all(); } };
  const onPhone = () => win(t('phoneH'), (b) => { const q = window.ArnakQR(url), c = btn('mn-btn', t('copyLink'), () => copy(url, c, a)), a = el('p', '', url); a.dir = 'ltr'; a.style.wordBreak = 'break-all'; if (q) { const n = q.length, d = q.flatMap((r, y) => r.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : ''))).join(''), box = el('div', 'fs-qr'); box.innerHTML = `<svg viewBox="0 0 ${n} ${n}" role="img" aria-label="QR" shape-rendering="crispEdges"><path d="${d}" fill="#000"/></svg>`; b.append(box); } b.append(el('p', '', t('phoneS')), a, c); done('asked', 'phone'); });
  const done = (k, v) => F.set({ [k]: [...new Set([...(F.get()[k] || []), v])] });
  const sampleOnly = () => win(t('demoBar'), (b) => b.append(el('p', '', t('demoStop')), btn('mn-btn pri', t('own'), () => { shut(); mineNow(); })));

  /* ---------- a balance typed in: one row in Accounts (or Debts). The same name again brings its balance up to date ----------
     Only where the money isn't already kept in the older tabs Investments and Bank: there the Accounts tab would decide what counts. Lines of a statement (Activity) are in that tab's list too, and are no reason */
  const canType = () => A.can('append') && !F.rows('investments').length && !F.rows('bank').some((r) => !r.book), KEEP = { bank: ['bank', 'Checking'], savings: ['bank', 'Savings'], invest: ['investments', 'Brokerage'], pension: ['retirement', 'Pension'] }, letter = (i) => String.fromCharCode(65 + i), TYPED = 'typed-';
  const clean = (s) => String(s == null ? '' : s).replace(/^'/, '').trim(), same = (a, b) => clean(a).toLowerCase() === clean(b).toLowerCase();
  const list = (id, f) => { const d = window.dash.data(id); return d.status === 'ok' && d.data.length ? f(d.data, { decimal: T.read.decimal, order: T.read.order }).rows : []; }, accounts = () => list('b_accounts', R.accounts), loans = () => list('b_debts', R.debts);
  /* the balances of a part that were typed in, by their id: they can always be typed again, with another name too, until a statement takes their place */
  const typed = (k) => (canType() ? (k === 'loans' ? loans() : accounts().filter((a) => a.open)).filter((a) => a.id.startsWith(TYPED + k + '-')) : []), named = (k, name) => typed(k).find((a) => same(a.name, name)), wholly = (k) => { const l = D.on() ? [] : typed(k); return l.length > 0 && l.length === (k === 'loans' ? loans().length : F.count(k)); };
  async function keep(k, name, v, known) {
    const debt = k === 'loans', tab = debt ? 'Debts' : 'Accounts', rows = await A.read(tab + '!A:Z'), head = rows[0] || [], at = (n) => R.column(head, n), today = window.$today(), money = debt ? 'Balance' : 'Value', id = debt ? 'ID' : 'Account ID'; if ([id, 'Name', 'Currency', money, 'As of'].some((n) => at(n) < 0)) throw new Error('headings of ' + tab);
    const back = (r) => /^same as /i.test(clean(r[at('Note')])) && !debt && accounts().some((a) => a.open && same(a.id, r[at(id)]));          // closed, and counted again since the statement that took its place was undone
    const row = rows.findIndex((r, i) => i && (known ? same(r[at(id)], known) : clean(r[at(id)]).startsWith(TYPED + k + '-') && same(r[at('Name')], name)) && (!/closed|no|paid/i.test(r[at('Status')] || '') || back(r)));
    if (known && row < 1) throw Object.assign(new Error('the account is gone'), { gone: true }); if (row > 0) { if (!same(rows[row][at('Name')], name)) await A.write(`${tab}!${letter(at('Name'))}${row + 1}`, [["'" + name]]); await A.write(`${tab}!${letter(at(money))}${row + 1}`, [[v]]); await A.write(`${tab}!${letter(at('As of'))}${row + 1}`, [[today]]); if (back(rows[row])) { await A.write(`${tab}!${letter(at('Status'))}${row + 1}`, [['Open']]); await A.write(`${tab}!${letter(at('Note'))}${row + 1}`, [['']]); } }
    else {
      const used = new Set(rows.slice(1).map((r) => clean(r[at(id)]).toLowerCase())); let n = 1; while (used.has(TYPED + k + '-' + n)) n++; /* two devices may add one at the same moment */ const mark = TYPED + k + '-' + n + '-' + Math.random().toString(36).slice(2, 6); const out = Array(head.length).fill(''), put = (c, x) => { if (at(c) >= 0) out[at(c)] = x; };
      put(id, mark); put('Name', "'" + name); put('Currency', T.currency); put('Status', 'Open'); put(money, v); put('As of', today); if (debt) put('Type', 'loan'); else { put('Type', KEEP[k][1]); put('Group', KEEP[k][0]); put('Detail', 'value'); }
      await A.append(`${tab}!A:${letter(head.length - 1)}`, [out]);
    }
    A.refresh(debt ? 'b_debts' : 'b_accounts');
  }
  function type(k, change) {
    if (D.on()) { sampleOnly(); return; } const kinds = ['bank', 'savings', 'invest', 'pension', 'loans'], mine = kinds.filter((x) => F.track().includes(x)), opts = mine.length ? [...new Set([...mine, ...(k ? [k] : [])])] : kinds; k = opts.includes(k) ? k : opts[0];
    win(t('manH'), (b) => {
      const f = el('form', 'fs-in'), s = el('select'), n = el('input'), v = el('input'), lab = (text, e) => { const l = el('label', '', text); l.append(e); return l; }, bal = lab('', v), note = el('p'), err = el('p', 'fs-err'), go = el('button', 'mn-btn pri', t('save')); f.style.padding = 0; f.style.overflow = 'visible'; f.noValidate = true; err.setAttribute('role', 'alert'); go.type = 'submit'; for (const x of opts) s.add(new Option(t(x), x, false, x === k)); n.maxLength = 60; n.dir = 'auto'; n.autocomplete = v.autocomplete = 'off'; v.inputMode = 'decimal'; v.dir = 'ltr'; let own = false, known = null;
      /* changing one that is there: which one, if there are several, or one more */
      const first = k, l = change ? typed(k) : [], which = el('select'), some = lab(t(k), which); if (l.length) { l.forEach((a) => which.add(new Option(a.name, a.id))); which.add(new Option(t('add'), '')); } const choose = () => { known = s.value === first ? l.find((a) => a.id === which.value) || null : null; own = !!known; some.hidden = !l.length || s.value !== first; if (known) n.value = known.name; paint(); };
      const paint = () => { if (!own) n.value = X.dName[s.value]; bal.firstChild.data = t(s.value === 'loans' ? 'owed' : 'bal') + ' (' + ((is) => (is && is.currency !== T.currency ? is.currency : T.sign.trim()))(known || named(s.value, n.value)) + ')'; note.textContent = !known && named(s.value, n.value) ? t('update') : ''; note.hidden = !note.textContent; }; bal.prepend(document.createTextNode('')); s.onchange = which.onchange = choose; n.oninput = () => { own = true; paint(); }; choose();
      f.append(lab(t('kind'), s), some, lab(t('accName'), n), bal, note, err, go); b.append(f); setTimeout(() => v.focus(), 0);
      f.onsubmit = async (e) => { e.preventDefault(); if (go.disabled) return; err.textContent = ''; const name = n.value.trim(); let x = /\p{L}{2,}/u.test(v.value) ? null : window.mnMoney(v.value); const other = known && named(s.value, name); if (!name || (other && other.id !== known.id)) { err.textContent = t(name ? 'nameUsed' : 'badName'); n.focus(); return; } if (x == null || !isFinite(x)) { err.textContent = t('bad'); v.focus(); return; } if (s.value === 'loans') x = Math.abs(x); go.disabled = true; go.textContent = t('wait'); try { await keep(s.value, name, x, known && known.id); if (shut && f.isConnected) shut(); } catch (z) { console.warn('[arnak] balance', z); err.textContent = t(z.gone ? 'gone' : 'readBad'); go.disabled = false; go.textContent = t('save'); } };
    });
  }
  /* later a file brings the same account with its movements. The same money must not be counted twice, so the owner is asked once, and the typed one is closed */
  const twice = () => F.twice()[0] || null;
  function question() {
    const q = twice(); if (!q) return null; const [a, b] = q, c = el('section', 'mn-card fs-steps fs-twice'), g = el('div', 'mn-btns'); g.style.marginTop = '12px'; const err = el('p', 'fs-err'); err.setAttribute('role', 'alert');
    g.append(btn('mn-btn pri', t('same', { x: a.name + ' = ' + b.name }), async (e) => { const go = e.currentTarget; go.disabled = true; try { const rows = await A.read('Accounts!A:Z'), at = (n) => R.column(rows[0], n), i = rows.findIndex((r) => same(r[at('Account ID')], a.id)); if (i < 1) throw new Error('row'); const j = rows.findIndex((r) => same(r[at('Account ID')], b.id)), put = (r, h) => String((rows[r] || [])[at(h)] ?? ''); if (j > 0 && ['Value', 'As of'].every((h) => at(h) >= 0) && put(i, 'Value') && a.currency === b.currency && !(put(j, 'Value') && b.date && !(a.date >= b.date))) for (const h of ['As of', 'Value']) await A.write('Accounts!' + letter(at(h)) + (j + 1), [[put(i, h)]]);          // the balance that was typed goes along, unless the other one is newer; of the same day, what was typed is the correction. The day first: a second try after a failure still sees what is missing
      if (at('Note') >= 0) for (let r = 1; r < rows.length; r++) if (r !== i && same(rows[r][at('Note')], 'same as ' + b.id)) await A.write('Accounts!' + letter(at('Note')) + (r + 1), [['']]);          // an older balance of it: only the last one may come back
      if (at('Note') >= 0) await A.write('Accounts!' + letter(at('Note')) + (i + 1), [['same as ' + b.id]]); await A.write('Accounts!' + letter(at('Status')) + (i + 1), [['Closed']]); A.refresh('b_accounts'); } catch (z) { err.textContent = t('readBad'); go.disabled = false; } }), btn('mn-btn', t('other'), () => { done('other', a.id + '|' + b.id); redraw(); }));
    const h = el('div', 'mn-ct', t('sameH')); h.style.color = 'var(--fg)'; c.append(h, el('p', 'mn-sub', t('sameS')), g, err); return c;
  }

  /* ---------- next steps ---------- */
  const PURPOSE = { bank: 'bank', cards: 'bank', invest: 'investments', savings: 'bank', pension: 'retirement' };
  const add = (k) => { if (D.on()) sampleOnly(); else if (['bank', 'cards', 'invest'].includes(k) && imports()) window.ArnakImportUI.enter(PURPOSE[k]); else if (canType() && k !== 'cards') type(k); else if (PURPOSE[k] && imports()) window.ArnakImportUI.enter(PURPOSE[k]); else window.ArnakSettingsUI.open('data'); };
  const NAME = { bank: 'nBank', cards: 'nCards', invest: 'nInvest', savings: 'nSavings', pension: 'nPension', loans: 'nLoans' };
  function steps() {
    if (window.__TOUR || D.on() || F.waiting('holdings', 'transactions', 'income', 'bank', 'debts')) return []; const s = F.get(), p = new Map(F.parts().map((x) => [x.k, x])), out = [], filed = (k) => F.count(k) > (imports() ? accounts().filter((a) => a.open && a.id.startsWith(TYPED + k + '-')).length : 0), ok = { invest: () => filed('invest') || F.waits('invest'), bank: () => filed('bank') || F.waits('bank') || F.income() || F.rows('bank').length > 0, cards: () => F.buys() || F.waits('cards') }, has = (k) => (ok[k] ? ok[k]() : (p.get(k) || {}).value != null || F.waits(k));
    if (s.stepsOff) return []; if (!F.track().length) out.push({ k: 'empty', c: '#8d8596', label: t('nTrack'), go: () => window.ArnakSettingsUI.open('track') });
    for (const k of F.track()) if (NAME[k] && (k !== 'cards' || imports())) { const mine = typed(k).length > 0, ok = has(k); out.push({ k, c: W.KIND[k], label: t(NAME[k]), ok, again: ok && mine, go: () => (ok && mine ? type(k, true) : add(k)) }); }
    if (url && !phone()) out.push({ k: 'phone', c: '#8d8596', label: t('nPhone'), ok: (s.asked || []).includes('phone'), go: onPhone });
    for (const i of (s.ideas || []).filter((x) => IDEAS[x])) { const E = window.ArnakExplore, x = E.screen(i); out.push({ k: i, c: '#7b5a95', ai: !x, label: t('nIdea', { x: IDEAS[i].name[T.lang] }), ok: x ? E.on(x) : (s.asked || []).includes(i), go: () => E.open(x || i) }); } return out.every((x) => x.ok) ? [] : out;
  }
  function card() {
    const l = steps(); if (!l.length) return null; const c = el('section', 'mn-card fs-steps'), h = el('div', 'mn-ct', t('steps')), g = el('div', 'fs-tix'); c.setAttribute('aria-label', t('steps')); h.append(btn('fs-btn', t('hideSteps'), () => { F.set({ stepsOff: true }); redraw(); }));
    for (const x of l) { const b = btn('fs-tk' + (x.ai ? ' ai' : ''), '', x.go), e = el('em'); b.dataset.step = x.k; b.style.setProperty('--c', x.c); b.disabled = !!x.ok && !x.again; e.append(icon(x.ok ? 'check' : 'plus', 15)); b.append(icon(x.k, 20), e, el('span', '', x.label)); if (x.ok) b.setAttribute('aria-label', x.label + ', ' + t('done')); g.append(b); } c.append(h, g); return c;
  }

  /* ---------- the net worth and its parts ---------- */
  const sums = () => { const p = F.parts(), n = p.filter((x) => x.value != null).length; return { p, n, part: n > 0 && n < p.length }; }, title = () => (sums().part ? t('nwSo') : $t('common.netWorth')), count = () => { const s = sums(); return s.part ? t('of', { a: s.n, b: s.p.length }) : !s.n && s.p.length ? t('worth0') : ''; };
  const PAGE = { bank: 'bank', savings: 'bank', cards: 'bank', invest: 'stocks', pension: 'pension' };
  function parts(go) {
    const { p, n } = sums(), f = document.createDocumentFragment(), bar = el('div', 'fs-mix' + (n ? '' : ' ghost')), box = el('div', 'fs-parts'); bar.setAttribute('aria-hidden', 'true'); if (!p.length) return f;
    for (const x of p) { if (!n || x.value > 0) { const i = el('i'); i.style.flex = String(n ? x.value : 1); i.style.background = W.KIND[x.k]; bar.append(i); } const r = el('div', 'fs-part'), d = el('i'); d.style.background = W.KIND[x.k]; r.dataset.k = x.k; r.append(d, el('span', '', t(x.k))); if (x.value != null) { const b = el('b', 'n mn-amt', M.ils(x.value)); r.append(b); if (go && /^(bank|invest)$/.test(x.k) ? wholly(x.k) : !D.on() && typed(x.k).length) { r.classList.add('fs-tapped'); r.tabIndex = 0; r.setAttribute('role', 'button'); r.setAttribute('aria-haspopup', 'dialog'); r.onclick = () => type(x.k, true); r.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); type(x.k, true); } }; } else if (go && PAGE[x.k]) { r.classList.add('fs-tapped'); r.onclick = () => go(PAGE[x.k]); } } else if (x.got) r.append(el('b', 'n', '—')); else { const b = btn('fs-add', t('add'), () => add(x.k)); b.setAttribute('aria-label', t('add') + ': ' + t(x.k)); r.append(b); } box.append(r); }
    f.append(bar, box); return f;
  }
  window.dash.draw('s_mix', (box) => { box.replaceChildren(); if (!F.waiting('holdings', 'debts')) box.append(parts()); });
  const none = (text, k) => { const d = el('div', 'fs-none'); d.append(el('p', '', text)); if (k && imports() && !D.on()) d.append(btn('mn-btn', t(NAME[k]), () => add(k))); return d; }, $id = (x) => document.getElementById(x);
  /* after everything was drawn: what the cards of the Summary say when nothing has come yet */
  const form = () => F.off().join() + F.parts().length + F.moves(); let shape = form();
  function dress() {
    if (F.waiting('holdings', 'transactions', 'income', 'bank', 'debts')) return; const s = $id('summary'), w = $id('s-worth'); if (!s || !w) return;
    const now = form(); if (now !== shape && !window.mnPageGrid.editing()) { shape = now; window.mnPageGrid.again('summary'); }
    { const h = w.querySelector('.mn-ct'); h.textContent = title(); const c = count(); if (c) h.append(el('span', 'fs-n', c)); } { const v = w.querySelector('.sv-v .n'); if (!sums().n) v.textContent = '—'; }
    const chip = (id, text) => { const v = $id(id).querySelector('.sv-vs'); if (v) { v.children[0].textContent = text; v.children[1].textContent = ''; } }; if (!F.income()) chip('s-inc', t('noInc')); if (!F.buys() && !F.rows('bank').length) chip('s-exp', t('noExp'));
    if (!F.moves()) { $id('s-flow').querySelector('.mn-bars').replaceChildren(none(t('noFlow'))); $id('s-flow').querySelector('.sv-top').style.display = 'none'; } else $id('s-flow').querySelector('.sv-top').style.display = '';
    { const l = $id('s-rec').querySelector('.sv-list'); if (!F.buys()) l.replaceChildren(none(t('noBuy'), 'cards')); $id('s-all').style.display = F.buys() ? '' : 'none'; }
    const old = s.querySelectorAll(':scope>.fs-steps'), fresh = phone() ? [] : [question(), card()].filter(Boolean), text = (l) => l.map((e) => e.textContent + [...e.querySelectorAll('button')].map((b) => +b.disabled + (b.getAttribute('aria-label') || '')).join('')).join('|'); if (text([...old]) !== text(fresh)) { old.forEach((e) => e.remove()); s.prepend(...fresh); }
  }
  window.dash.onData(dress); const redraw = () => { window.dash.setParams({}); };
  window.ArnakFirstUI = { title, count, parts, none, steps: () => { const f = document.createDocumentFragment(); f.append(...[question(), card()].filter(Boolean)); return f; }, type, add };

  /* ---------- sample data: a line that never goes away while it is shown ---------- */
  const line = el('div', 'fs-bar'); line.setAttribute('role', 'status'); line.append(el('span', '', t('demoBar')), btn('', t('own'), () => mineNow())); if (D.on()) document.querySelector('.mn-main').prepend(line);
  D.onStop(() => { line.remove(); });
  /* from the tour the setup goes on; after the setup the owner's own Sheet takes the place of the sample */
  function mineNow() {
    if (!window.__TOUR) { D.stop(); return; } let w = null; const a = window.__TOUR;
    w = W.open({ mode: 'new', was: { ...a, step: 0 }, step: 1, tour: async () => w.close(), save: (p) => { window.__CALL('apiPrefs', { setup: p }, false).catch(() => {}); }, finish: async (x, start) => { await window.__SETUP(x, start); w.again(url); } });
  }
  { const enter = window.ArnakImportUI.enter; window.ArnakImportUI.enter = (p) => (D.on() ? sampleOnly() : enter(p)); const K = window.ArnakSettingsUI.kit.pages.imp; if (K) { const fill = K.fill; K.fill = (b, again) => { if (D.on()) b.append(el('p', 'st-info', t('demoStop'))); else fill(b, again); }; } }

  /* ---------- a name isn't needed ---------- */
  window.ArnakProfile.called();

  /* ---------- what was chosen as the way to start, once the setup has closed ---------- */
  const start = F.get().start; if (!window.__TOUR && (start === 'import' || start === 'manual' || start === 'empty')) { F.set({ start: null }); if (start !== 'empty') { const go = setInterval(() => { if (document.getElementById('arnak-setup') || F.waiting('holdings', 'b_accounts')) return; clearInterval(go); const l = F.track(), first = ['bank', 'cards', 'invest'].find((k) => l.includes(k)); if (start === 'import' && imports()) window.ArnakImportUI.enter(PURPOSE[first] || ''); else type(); }, 150); } }
})();
