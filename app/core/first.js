/* ---------- a new owner: what they said they track, and what of it is there already ----------
   Only for someone who went through the setup (the choice "setup", saved by app/setup/setup.js). For everybody else on() is false and nothing in the app changes.
   A thing that was never set up isn't missing data: no warning, no zero, no empty card. It is a next step. */
(function () {
  'use strict';
  const ST = window.ArnakState, W = window.ArnakSetup, NW = ['bank', 'invest', 'savings', 'pension', 'loans'];
  const get = () => ST.get('setup') || {}, on = () => !!(window.__TOUR || get().done), track = () => (window.__TOUR ? W.ORDER.slice() : W.ORDER.filter((k) => (get().track || []).includes(k))), set = (o) => ST.set('setup', { ...get(), ...o });
  const rows = (id) => { const d = window.dash.data(id); return d.status === 'ok' && Array.isArray(d.data) ? d.data : []; }, waiting = (...ids) => ids.some((id) => window.dash.data(id).status === 'loading');
  /* a savings account and a checking account are both 'bank' in the book: the account's own type tells them apart */
  const kind = (h) => (h.kind === 'pension' ? 'pension' : h.kind !== 'bank' ? 'invest' : /card|אשראי/i.test(h.type) ? 'cards' : /sav|deposit|חיס|פיקד/i.test(h.type) ? 'savings' : 'bank');
  /* the parts of the net worth: everything tracked, and whatever else the Sheet holds. value null = nothing added yet, or an account without a balance */
  function parts() {
    const m = new Map(track().filter((k) => NW.includes(k)).map((k) => [k, { k, value: null, got: false }])), put = (k, v) => { const p = m.get(k) || { k, value: null, got: false }; p.got = true; if (v != null) p.value = (p.value || 0) + v; m.set(k, p); };
    for (const h of rows('holdings')) put(kind(h), h.value); for (const d of rows('debts')) put(d.card ? 'cards' : 'loans', d.base == null ? null : -d.base); return W.ORDER.filter((k) => m.has(k)).map((k) => m.get(k));
  }
  /* a balance that was typed, and an account whose statements came later: they may be the same money, so the owner is asked (ui/first-steps.js), and until then the total says that it may be counted twice (core/book-data.js).
     Savings and a checking account are two accounts, when the type or the name says so. 'Bank account' says neither, and every imported file of a bank has that type. Balances that are the same to the cent are always asked about. One that was said to be a typed balance of another part already isn't asked about again. → [[the typed one, the other]] */
  const words = (a) => a.type + ' ' + a.name, what = (a) => (/sav|deposit|חיס|חסכ|פיקד/i.test(words(a)) ? 'savings' : /check|current|everyday|chequ|giro|עו["״]?ש|עובר ושב/i.test(words(a)) ? 'checking' : ''), alike = (a, b) => !what(a) || !what(b) || what(a) === what(b) || (a.value != null && a.currency === b.currency && b.now != null && Math.abs(a.value - b.now) < 0.005);
  function twice(book) {
    if (!on() || (window.ArnakSample && window.ArnakSample.on())) return []; const taken = new Set(), part = (a) => a.id.split('-')[1], T = window.ArnakText.read, l = window.ArnakRecords.accounts(rows('b_accounts'), { decimal: T.decimal, order: T.order }).rows.filter((a) => { const m = !a.open && /^same as (.+)$/i.exec(a.note); if (m) taken.add(m[1] + '|' + part(a)); return a.open; }), told = get().other || [], typed = l.filter((a) => a.id.startsWith('typed-')); if (!typed.length) return [];
    const k = book || (rows('book')[0] || {}).accounts || [], now = (b) => { const x = k.find((y) => y.id === b.id); return x && x.cash.length === 1 ? x.cash[0].amount : null; };
    return typed.flatMap((a) => l.filter((b) => !b.id.startsWith('typed-') && b.group === a.group && !(/card|אשראי|כרטיס/i.test(b.type) && !/debit|דביט/i.test(b.type)) && (a.group !== 'bank' || alike(a, { ...b, now: now(b) })) && !told.includes(a.id + '|' + b.id) && ![...taken].some((x) => x.startsWith(b.id + '|') && x !== b.id + '|' + part(a))).map((b) => [a, b]));
  }
  const count = (k) => rows('holdings').filter((h) => h.value != null && kind(h) === k).length;
  /* an account whose rows are in, and only the exchange rate is missing: its statement isn't asked for again */
  const waits = (k) => { const w = new Set((window.mnForeign ? window.mnForeign() : []).filter((x) => !x.ready).map((x) => x.currency)); if (rows('debts').some((d) => d.base == null && w.has(d.currency) && (d.card ? 'cards' : 'loans') === k)) return true; return w.size > 0 && (((window.dash.data('book').data || [])[0] || {}).accounts || []).some((a) => w.has(a.currency) && (a.holdings.length || a.cash.length || a.own != null) && kind({ kind: { bank: 'bank', retirement: 'pension' }[a.group] || 'invest', type: a.type }) === k); };
  const any = () => !track().length, has = (...k) => any() || k.some((x) => track().includes(x)), buys = () => rows('transactions').length > 0, income = () => rows('income').length > 0, moves = () => buys() || income() || rows('bank').length > 0;
  /* cards of the Summary that have nothing to say to this owner */
  function off() { const o = []; if (!has('bank', 'cards') && !moves()) o.push('s-inc', 's-exp', 's-flow', 's-rec'); else if (!has('cards') && !buys()) o.push('s-rec'); if (!track().includes('subs') && !rows('due').length) o.push('s-bills'); return o; }
  /* the Summary on the computer: the net worth gets a line for each part, and what isn't there leaves no hole. Places as in cards-pages.js */
  function layout(page, items) {
    if (page !== 'summary' || !on()) return items; const no = off(), a = items.filter((i) => !no.includes(i.id)), at = (id, o) => { const i = a.find((x) => x.id === id); if (i) Object.assign(i, o); }, n = Math.max(1, parts().length), h = Math.max(9, 8 + 2 * n), money = !no.includes('s-inc'), rec = !no.includes('s-rec'), r = moves() ? 24 : 15, b = h + r;
    at('s-worth', { h }); at('s-rec', { y: h, h: r }); at('s-flow', { h: rec ? b - 9 : 18 }); at('s-bills', money ? (rec ? { x: 0, y: b, w: 12 } : { x: 12, y: h, w: 12 }) : { x: 0, y: 0, w: 12, h }); return a;
  }
  /* other things to track, later: only the pages that this changes are shown or hidden. A page the owner arranged by hand stays */
  function retrack(next) {
    const N = window.ArnakModules, was = W.pages(track()), now = W.pages(next), more = now.filter((p) => !was.includes(p)), less = was.filter((p) => !now.includes(p)), s = N.state(), hide = (l) => [...new Set([...l.filter((p) => !more.includes(p)), ...less])];
    set({ track: next }); if (!more.length && !less.length) return; const tabs = s.phone.tabs.filter((p) => !less.includes(p)); for (const p of more) if (tabs.length < N.MAX && N.onPhone(p)) tabs.push(p); if (tabs.length < N.MIN) tabs.push('bank');
    N.save('desk', { ...s.desk, hidden: hide(s.desk.hidden) }); N.save('phone', { tabs, hidden: hide(s.phone.hidden).filter((p) => !tabs.includes(p)) });
  }
  /* the answers of the first setup are in the owner's settings by now. A copy that stayed among the choices, because the connection was lost, goes too */
  if (ST.ready && !window.__TOUR) ST.ready.then(() => { const g = get(), l = ['step', 'name', 'country', 'currency', 'language', 'hide'].filter((k) => g[k] != null); if (g.done && l.length) set(Object.fromEntries(l.map((k) => [k, null]))); });
  window.ArnakFirst = { on, get, set, track, parts, count, waits, has, any, buys, income, moves, off, layout, retrack, rows, waiting, twice };
})();
