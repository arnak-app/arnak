/* ---------- the first dashboard of a new owner ----------
   Next steps, the parts of the net worth with what is still to be added, empty cards that say what fills them, typing in a balance, and Settings → Your setup.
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
  const prompt = (i) => win(t('promptH'), (b) => { const box = el('div', 'fs-ask', IDEAS[i].prompt[T.lang]), c = btn('mn-btn pri', t('copy'), () => { copy(IDEAS[i].prompt[T.lang] + '\n\n' + window.ARNAK_IDEAS_AI + '\nArnak idea: ' + i, c, box); done('asked', i); }); box.dir = 'auto'; b.append(el('p', '', IDEAS[i].name[T.lang] + ' · ' + t('notYet')), box, el('p', '', t('promptS')), c); });
  const onPhone = () => win(t('phoneH'), (b) => { const q = window.ArnakQR(url), c = btn('mn-btn', t('copyLink'), () => copy(url, c, a)), a = el('p', '', url); a.dir = 'ltr'; a.style.wordBreak = 'break-all'; if (q) { const n = q.length, d = q.flatMap((r, y) => r.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : ''))).join(''), box = el('div', 'fs-qr'); box.innerHTML = `<svg viewBox="0 0 ${n} ${n}" role="img" aria-label="QR" shape-rendering="crispEdges"><path d="${d}" fill="#000"/></svg>`; b.append(box); } b.append(el('p', '', t('phoneS')), a, c); done('asked', 'phone'); });
  const done = (k, v) => F.set({ [k]: [...new Set([...(F.get()[k] || []), v])] });
  const sampleOnly = () => win(t('demoBar'), (b) => b.append(el('p', '', t('demoStop')), btn('mn-btn pri', t('own'), () => { shut(); mineNow(); })));

  /* ---------- a balance typed in: one row in Accounts (or Debts). The same name again brings its balance up to date ----------
     Only where the money isn't already kept in the older tabs Investments and Bank: there the Accounts tab would decide what counts */
  const canType = () => A.can('append') && !F.rows('investments').length && !F.rows('bank').length, KEEP = { bank: ['bank', 'Checking'], savings: ['bank', 'Savings'], invest: ['investments', 'Brokerage'], pension: ['retirement', 'Pension'] }, letter = (i) => String.fromCharCode(65 + i), TYPED = 'typed-';
  const clean = (s) => String(s == null ? '' : s).replace(/^'/, '').trim(), same = (a, b) => clean(a).toLowerCase() === clean(b).toLowerCase();
  const list = (id, f) => { const d = window.dash.data(id); return d.status === 'ok' && d.data.length ? f(d.data, { decimal: T.read.decimal, order: T.read.order }).rows : []; }, accounts = () => list('b_accounts', R.accounts), loans = () => list('b_debts', R.debts);
  const named = (k, name) => (k === 'loans' ? loans() : accounts().filter((a) => a.open)).find((a) => a.id.startsWith(TYPED) && same(a.name, name));
  async function keep(k, name, v) {
    const debt = k === 'loans', tab = debt ? 'Debts' : 'Accounts', rows = await A.read(tab + '!A:Z'), head = rows[0] || [], at = (n) => R.column(head, n), today = window.$today(), money = debt ? 'Balance' : 'Value', id = debt ? 'ID' : 'Account ID'; if ([id, 'Name', 'Currency', money, 'As of'].some((n) => at(n) < 0)) throw new Error('headings of ' + tab);
    const row = rows.findIndex((r, i) => i && clean(r[at(id)]).startsWith(TYPED) && same(r[at('Name')], name) && !/closed|no|paid/i.test(r[at('Status')] || ''));
    if (row > 0) { await A.write(`${tab}!${letter(at(money))}${row + 1}`, [[v]]); await A.write(`${tab}!${letter(at('As of'))}${row + 1}`, [[today]]); }
    else {
      const used = new Set(rows.slice(1).map((r) => clean(r[at(id)]).toLowerCase())); let n = 1; while (used.has(TYPED + k + '-' + n)) n++; const out = Array(head.length).fill(''), put = (c, x) => { if (at(c) >= 0) out[at(c)] = x; };
      put(id, TYPED + k + '-' + n); put('Name', "'" + name); put('Currency', T.currency); put('Status', 'Open'); put(money, v); put('As of', today); if (debt) put('Type', 'loan'); else { put('Type', KEEP[k][1]); put('Group', KEEP[k][0]); put('Detail', 'value'); }
      await A.append(`${tab}!A:${letter(head.length - 1)}`, [out]);
    }
    A.refresh(debt ? 'b_debts' : 'b_accounts');
  }
  function type(k) {
    if (D.on()) { sampleOnly(); return; } const kinds = ['bank', 'savings', 'invest', 'pension', 'loans'], mine = kinds.filter((x) => F.track().includes(x)), opts = mine.length ? [...new Set([...mine, ...(k ? [k] : [])])] : kinds; k = opts.includes(k) ? k : opts[0];
    win(t('manH'), (b) => {
      const f = el('form', 'fs-in'), s = el('select'), n = el('input'), v = el('input'), lab = (text, e) => { const l = el('label', '', text); l.append(e); return l; }, bal = lab('', v), note = el('p'), err = el('p', 'fs-err'), go = el('button', 'mn-btn pri', t('save')); f.style.padding = 0; f.style.overflow = 'visible'; f.noValidate = true; err.setAttribute('role', 'alert'); go.type = 'submit'; for (const x of opts) s.add(new Option(t(x), x, false, x === k)); n.maxLength = 60; n.dir = 'auto'; n.autocomplete = v.autocomplete = 'off'; v.inputMode = 'decimal'; v.dir = 'ltr'; let own = false;
      const paint = () => { if (!own) n.value = X.dName[s.value]; bal.firstChild.data = t(s.value === 'loans' ? 'owed' : 'bal') + ' (' + T.sign.trim() + ')'; note.textContent = named(s.value, n.value) ? t('update') : ''; note.hidden = !note.textContent; }; bal.prepend(document.createTextNode('')); s.onchange = paint; n.oninput = () => { own = true; paint(); }; paint();
      f.append(lab(t('kind'), s), lab(t('accName'), n), bal, note, err, go); b.append(f); setTimeout(() => v.focus(), 0);
      f.onsubmit = async (e) => { e.preventDefault(); if (go.disabled) return; err.textContent = ''; const name = n.value.trim(); let x = /\p{L}{2,}/u.test(v.value) ? null : window.mnMoney(v.value); if (!name) { err.textContent = t('badName'); n.focus(); return; } if (x == null || !isFinite(x)) { err.textContent = t('bad'); v.focus(); return; } if (s.value === 'loans') x = Math.abs(x); go.disabled = true; go.textContent = t('wait'); try { await keep(s.value, name, x); if (shut && f.isConnected) shut(); } catch (z) { console.warn('[arnak] balance', z); err.textContent = t('readBad'); go.disabled = false; go.textContent = t('save'); } };
    });
  }
  /* later a file brings the same account with its movements. The same money must not be counted twice, so the owner is asked once, and the typed one is closed */
  const twice = () => { if (D.on()) return null; const l = accounts().filter((a) => a.open), told = F.get().other || []; for (const a of l) if (a.id.startsWith(TYPED)) for (const b of l) if (!b.id.startsWith(TYPED) && b.group === a.group && !/card/i.test(b.type) && !told.includes(a.id + '|' + b.id)) return [a, b]; return null; };
  function question() {
    const q = twice(); if (!q) return null; const [a, b] = q, c = el('section', 'mn-card fs-steps fs-twice'), g = el('div', 'mn-btns'); g.style.marginTop = '12px'; const err = el('p', 'fs-err'); err.setAttribute('role', 'alert');
    g.append(btn('mn-btn pri', t('same', { x: a.name + ' = ' + b.name }), async (e) => { const go = e.currentTarget; go.disabled = true; try { const rows = await A.read('Accounts!A:Z'), at = (n) => R.column(rows[0], n), i = rows.findIndex((r) => same(r[at('Account ID')], a.id)); if (i < 1) throw new Error('row'); await A.write('Accounts!' + letter(at('Status')) + (i + 1), [['Closed']]); A.refresh('b_accounts'); } catch (z) { err.textContent = t('readBad'); go.disabled = false; } }), btn('mn-btn', t('other'), () => { done('other', a.id + '|' + b.id); redraw(); }));
    const h = el('div', 'mn-ct', t('sameH')); h.style.color = 'var(--fg)'; c.append(h, el('p', 'mn-sub', t('sameS')), g, err); return c;
  }

  /* ---------- next steps ---------- */
  const PURPOSE = { bank: 'bank', cards: 'bank', invest: 'investments', savings: 'bank', pension: 'retirement' };
  const add = (k) => { if (D.on()) sampleOnly(); else if (['bank', 'cards', 'invest'].includes(k) && imports()) window.ArnakImportUI.enter(PURPOSE[k]); else if (canType() && k !== 'cards') type(k); else if (PURPOSE[k] && imports()) window.ArnakImportUI.enter(PURPOSE[k]); else window.ArnakSettingsUI.open('data'); };
  const NAME = { bank: 'nBank', cards: 'nCards', invest: 'nInvest', savings: 'nSavings', pension: 'nPension', loans: 'nLoans' };
  function steps() {
    if (window.__TOUR || D.on() || F.waiting('holdings', 'transactions', 'income', 'bank', 'debts')) return []; const s = F.get(), p = new Map(F.parts().map((x) => [x.k, x])), out = [], filed = (k) => F.count(k) > (imports() ? accounts().filter((a) => a.open && a.id.startsWith(TYPED + k + '-')).length : 0), ok = { invest: () => filed('invest'), bank: () => filed('bank') || F.income() || F.rows('bank').length > 0, cards: () => F.buys() }, has = (k) => (ok[k] ? ok[k]() : (p.get(k) || {}).value != null);
    if (s.stepsOff) return []; if (!F.track().length) out.push({ k: 'empty', c: '#8d8596', label: t('nTrack'), go: () => edit(2) });
    for (const k of F.track()) if (NAME[k] && (k !== 'cards' || imports())) out.push({ k, c: W.KIND[k], label: t(NAME[k]), ok: has(k), go: () => add(k) });
    if (url && !phone()) out.push({ k: 'phone', c: '#8d8596', label: t('nPhone'), ok: (s.asked || []).includes('phone'), go: onPhone });
    for (const i of (s.ideas || []).filter((x) => IDEAS[x])) out.push({ k: i, c: '#7b5a95', ai: true, label: t('nIdea', { x: IDEAS[i].name[T.lang] }), ok: (s.asked || []).includes(i), go: () => prompt(i) }); return out.every((x) => x.ok) ? [] : out;
  }
  function card() {
    const l = steps(); if (!l.length) return null; const c = el('section', 'mn-card fs-steps'), h = el('div', 'mn-ct', t('steps')), g = el('div', 'fs-tix'); c.setAttribute('aria-label', t('steps')); h.append(btn('fs-btn', t('hideSteps'), () => { F.set({ stepsOff: true }); redraw(); }));
    for (const x of l) { const b = btn('fs-tk' + (x.ai ? ' ai' : ''), '', x.go), e = el('em'); b.dataset.step = x.k; b.style.setProperty('--c', x.c); b.disabled = !!x.ok; e.append(icon(x.ok ? 'check' : 'plus', 15)); b.append(icon(x.k, 20), e, el('span', '', x.label)); if (x.ok) b.setAttribute('aria-label', x.label + ', ' + t('done')); g.append(b); } c.append(h, g); return c;
  }

  /* ---------- the net worth and its parts ---------- */
  const sums = () => { const p = F.parts(), n = p.filter((x) => x.value != null).length; return { p, n, part: n > 0 && n < p.length }; }, title = () => (sums().part ? t('nwSo') : $t('common.netWorth')), count = () => { const s = sums(); return s.part ? t('of', { a: s.n, b: s.p.length }) : !s.n && s.p.length ? t('worth0') : ''; };
  const PAGE = { bank: 'bank', savings: 'bank', cards: 'bank', invest: 'stocks', pension: 'pension' };
  function parts(go) {
    const { p, n } = sums(), f = document.createDocumentFragment(), bar = el('div', 'fs-mix' + (n ? '' : ' ghost')), box = el('div', 'fs-parts'); bar.setAttribute('aria-hidden', 'true'); if (!p.length) return f;
    for (const x of p) { if (!n || x.value > 0) { const i = el('i'); i.style.flex = String(n ? x.value : 1); i.style.background = W.KIND[x.k]; bar.append(i); } const r = el('div', 'fs-part'), d = el('i'); d.style.background = W.KIND[x.k]; r.dataset.k = x.k; r.append(d, el('span', '', t(x.k))); if (x.value != null) { const b = el('b', 'n mn-amt', M.ils(x.value)); r.append(b); if (go && PAGE[x.k]) { r.classList.add('fs-tapped'); r.onclick = () => go(PAGE[x.k]); } } else if (x.got) r.append(el('b', 'n', '—')); else { const b = btn('fs-add', t('add'), () => add(x.k)); b.setAttribute('aria-label', t('add') + ': ' + t(x.k)); r.append(b); } box.append(r); }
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
    const old = s.querySelectorAll(':scope>.fs-steps'), fresh = phone() ? [] : [question(), card()].filter(Boolean), text = (l) => l.map((e) => e.textContent + [...e.querySelectorAll('button')].map((b) => +b.disabled).join('')).join('|'); if (text([...old]) !== text(fresh)) { old.forEach((e) => e.remove()); s.prepend(...fresh); }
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
  const called = () => { const me = window.ARNAK_ME; document.querySelectorAll('[data-me]').forEach((e) => { e.textContent = me[e.dataset.me] || ''; }); const h = document.querySelector('.mn-hd h1'); if (h && h.firstChild) h.firstChild.data = $t('menu.welcomeBack2').replace(me.firstName ? /$^/ : /[,\s]+$/, '') + ' '; document.documentElement.classList.toggle('fs-noname', !me.name); document.querySelectorAll('.mn-av.no-ph').forEach((e) => { e.dataset.l = (me.firstName || '').slice(0, 1); }); };
  called();

  /* ---------- Settings → Your setup: every answer, changeable ---------- */
  const amounts = () => D.on() || F.waiting('transactions', 'income', 'bank', 'investments') || ['transactions', 'income', 'bank', 'investments', 'subscriptions', 'insurance'].some((id) => F.rows(id).length) || A.answers.b_accounts && accounts().length > 0 || loans().length > 0;
  const kept = async () => { const ST = window.ArnakState; for (let i = 0; i < 60 && !ST.saved(); i++) { await new Promise((r) => setTimeout(r, 150)); if (ST.status() === 'failed') throw new Error('not saved'); } if (!ST.saved()) throw new Error('not saved'); };
  function edit(step) {
    const me = window.ARNAK_ME, s = F.get(), order = T.read.order; let w = null; w = W.open({ mode: 'edit', step, lock: step === 1 && amounts(), was: { name: me.name, country: T.country, currency: T.currency, language: T.lang, track: s.track, ideas: s.ideas }, shut: () => stay(),
      finish: async (a) => {
        if (step === 2) F.retrack(a.track); else if (step === 3) F.set({ ideas: a.ideas }); else { const old = { country: T.country, currency: T.currency }, ST = window.ArnakState; ST.set('me', { ...(ST.get('me') || {}), name: a.name, country: a.country, currency: a.currency, order: amounts() ? (order === 'MDY' ? 'MDY' : 'DMY') : null }); if (a.country !== old.country || a.currency !== old.currency) { await kept(); w.close(); window.ArnakPlatform.restart(); return; } me.name = a.name; me.firstName = me.nameEn = a.name.split(/\s+/)[0]; called(); }
        w.close(); redraw(); } });
  }
  const K = window.ArnakSettingsUI.kit, stay = () => { if (K.at() === 'setup') K.stay(); };
  if (!window.__TOUR) {
    const names = (l) => l.join(', ') || t('none'), row = (k, label, value, f) => { const b = btn('st-row st-link', '', f), x = el('span', 'st-t', label); b.dataset.k = 'setup-' + k; x.append(el('small', '', value)); b.append(x, el('i', 'st-go')); return b; };
    K.pages.setup = { up: 'general', name: () => t('setH'), live: () => JSON.stringify(F.get()), fill(b) {
      const s = F.get(), land = new Intl.DisplayNames([T.lang], { type: 'region' }), cur = new Intl.DisplayNames([T.lang], { type: 'currency' });
      b.append(K.group(null, [row('name', t('nameP'), window.ARNAK_ME.name || '—', () => edit(1)), row('basics', t('basics'), land.of(T.country) + ', ' + cur.of(T.currency), () => edit(1)), row('track', t('tracked'), names(F.track().map((k) => t(k))), () => edit(2)), row('ideas', t('ideas'), names((s.ideas || []).filter((i) => IDEAS[i]).map((i) => IDEAS[i].name[T.lang])), () => edit(3))]), K.group(null, [K.flip(t('steps'), null, !s.stepsOff, (v) => { F.set({ stepsOff: !v }); redraw(); })])); } };
    const G = K.pages.general, fill = G.fill; G.fill = (b, again) => { fill(b, again); b.lastElementChild.before(K.group(null, [K.link('setup')])); };
  }

  /* ---------- what was chosen as the way to start, once the setup has closed ---------- */
  const start = F.get().start; if (!window.__TOUR && (start === 'import' || start === 'manual' || start === 'empty')) { F.set({ start: null }); if (start !== 'empty') { const go = setInterval(() => { if (document.getElementById('arnak-setup') || F.waiting('holdings', 'b_accounts')) return; clearInterval(go); const l = F.track(), first = ['bank', 'cards', 'invest'].find((k) => l.includes(k)); if (start === 'import' && imports()) window.ArnakImportUI.enter(PURPOSE[first] || ''); else type(); }, 150); } }
})();
