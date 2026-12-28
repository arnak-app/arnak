/* ---------- Settings → Profile, and the ways there ----------
   For every owner: the name, the country and the currency. Whoever went through the first setup (ArnakFirst.on()) has one more page, in Menu and layout: what they track, and the next steps.
   Everything is changed right on the page. The setup's own screens never open from here.
   An installation without a region (ARNAK_ME.region) only shows the name: its country and currency are not chosen in the app.
   Not in the tour before the setup. */
(function () {
  'use strict';
  const F = window.ArnakFirst, W = window.ArnakSetup, D = window.ArnakSample, MONEY = window.ARNAK_COUNTRIES, el = window.MN.el, T = window.ArnakText, X = window.ARNAK_SETUP_TEXT[T.lang], t = (k) => X[k], ST = window.ArnakState, R = window.ArnakRecords, UI = window.ArnakSettingsUI, K = UI.kit, ME = window.ARNAK_ME, REGION = !!ME.region;
  const called = () => { const me = window.ARNAK_ME; document.querySelectorAll('[data-me]').forEach((e) => { e.textContent = me[e.dataset.me] || ''; }); const h = document.querySelector('.mn-hd h1'); if (h && h.firstChild) h.firstChild.data = $t('menu.welcomeBack2').replace(me.firstName ? /$^/ : /[,\s]+$/, '') + ' '; document.documentElement.classList.toggle('fs-noname', !me.name); document.querySelectorAll('.mn-av.no-ph').forEach((e) => { e.dataset.l = (me.firstName || '').slice(0, 1); }); };
  window.ArnakProfile = { called }; if (window.__TOUR) return;

  /* once the Sheet holds amounts, the currency stays: they would mean something else in another one */
  const book = (id, f) => { const d = window.dash.data(id); return d.status === 'ok' && d.data.length > 0 && f(d.data, { decimal: T.read.decimal, order: T.read.order }).rows.length > 0; };
  const amounts = () => D.on() || ['goal', 'trip', 'loan'].some((id) => { const x = ST.get('x.' + id, null); return x && Object.keys(x).length && !(Array.isArray(x.parts) && !x.parts.length); }) || F.waiting('transactions', 'income', 'bank', 'investments') || ['transactions', 'income', 'bank', 'investments', 'subscriptions', 'insurance'].some((id) => F.rows(id).length) || book('b_accounts', R.accounts) || book('b_debts', R.debts);
  const kept = async () => { for (let i = 0; i < 60 && !ST.saved(); i++) { await new Promise((r) => setTimeout(r, 150)); if (ST.status() === 'failed') throw new Error('not saved'); } if (!ST.saved()) throw new Error('not saved'); };
  const redraw = () => window.dash.setParams({}), stay = () => { if (K.at() === 'setup' || K.at() === 'track') K.stay(); };
  /* a field that saves when it is left, inside a settings page (.st-num: nothing is drawn again while someone types) */
  function nameRow() {
    const f = el('label', 'st-num st-name'), i = el('input'); i.type = 'text'; i.dir = 'auto'; i.maxLength = 40; i.autocomplete = 'given-name'; i.enterKeyHint = 'done'; i.dataset.k = 'setup-name'; i.setAttribute('aria-label', t('nameP')); i.value = ME.name || ''; i.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); i.blur(); } };
    i.onchange = () => { const v = i.value.trim(); i.value = v; if (v === (ME.name || '')) return; ST.set('me', { ...(ST.get('me') || {}), name: v }); ME.name = v; ME.firstName = ME.nameEn = v.split(/\s+/)[0]; called(); redraw(); };
    f.append(i); return K.line(t('nameP'), null, f);
  }
  /* the country and the currency are read once, when Arnak opens. So the choice is saved first, and then it opens again */
  let busy = false, failed = '';
  async function move(k, v) {
    if (busy || v === T[k]) return; busy = true; failed = ''; const was = ST.get('me') || null, order = T.read.order; stay();
    try { ST.set('me', { ...(was || {}), country: T.country, currency: T.currency, [k]: v, order: amounts() ? (order === 'MDY' ? 'MDY' : 'DMY') : null }); await kept(); window.ArnakPlatform.restart(); }
    catch (e) { console.warn('[arnak] profile', e); ST.set('me', was); failed = t('failed'); busy = false; stay(); }
  }
  const pick = (k, label, type, codes) => { const N = new Intl.DisplayNames([T.lang], { type }), s = el('select', 'st-sel'); s.dataset.k = 'setup-' + k; s.disabled = busy; s.setAttribute('aria-label', label); s.append(...[...new Set([...codes, T[k]])].map((c) => [c, N.of(c)]).sort((x, y) => x[1].localeCompare(y[1], T.lang)).map(([c, n]) => { const o = el('option', '', n); o.value = c; return o; })); s.value = T[k]; s.onchange = () => move(k, s.value); return K.line(label, null, s); };
  /* what the owner tracks. Nothing chosen means everything, so the last one can't be turned off */
  const tracks = () => {
    const now = F.track().length ? F.track() : W.ORDER; return K.group(null, W.ORDER.map((k) => K.flip(t(k), null, now.includes(k), (v) => { F.retrack(W.ORDER.filter((x) => (x === k ? v : now.includes(x)))); redraw(); stay(); }, now.length === 1 && now[0] === k)), t('trackS'));
  };
  /* one row in Menu and layout, not a second list: its own list only shows and hides pages on this device */
  if (F.on()) {
    K.pages.track = { up: 'nav', name: () => t('tracked'), live: () => JSON.stringify(F.get()), fill(b) { b.append(tracks(), K.group(null, [K.flip(t('steps'), null, !F.get().stepsOff, (v) => { F.set({ stepsOff: !v }); redraw(); })])); } };
    const nav = K.pages.nav, fill = nav.fill; nav.fill = (b, again) => { b.append(K.group(null, [K.link('track')])); fill(b, again); };
  }
  K.pages.setup = { name: () => t('setH'), live: () => JSON.stringify([ME.name, amounts()]), fill(b) {
    const locked = REGION && amounts(), currency = () => { if (!locked) return pick('currency', t('cur'), 'currency', Object.values(MONEY)); const r = K.fact(t('cur'), new Intl.DisplayNames([T.lang], { type: 'currency' }).of(T.currency), t('lockCur')); r.dataset.k = 'setup-currency'; return r; };
    if (failed) { const e = el('p', 'st-info', failed); e.setAttribute('role', 'alert'); b.append(e); }
    b.append(K.group(null, [nameRow(), REGION && pick('country', t('country'), 'region', Object.keys(MONEY)), REGION && currency()], REGION ? t(locked ? 'reopenLand' : 'reopen') : null)); } };
  K.section('setup', '<circle cx="12" cy="8" r="4"/><path d="M4.500 20.500c0-4 3.400-6.500 7.500-6.500s7.500 2.500 7.500 6.500"/>', true);

  /* the way there: the name at the top (on the phone: the name in More, phone.js) */
  const who = document.querySelector('.mn-hd .mn-who');
  if (who) { who.classList.add('fs-who'); who.tabIndex = 0; who.setAttribute('role', 'button'); who.setAttribute('aria-haspopup', 'dialog'); who.setAttribute('aria-label', t('setH')); who.onclick = () => UI.open('setup'); who.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); UI.open('setup'); } }; }
})();
