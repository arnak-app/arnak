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
  const count = (k) => rows('holdings').filter((h) => h.value != null && kind(h) === k).length;
  const any = () => !track().length, has = (...k) => any() || k.some((x) => track().includes(x)), buys = () => rows('transactions').length > 0, income = () => rows('income').length > 0, moves = () => buys() || income() || rows('bank').length > 0;
  /* cards of the Summary that have nothing to say to this owner */
  function off() { const o = []; if (!has('bank', 'cards') && !moves()) o.push('s-inc', 's-exp', 's-flow', 's-rec'); else if (!has('cards') && !buys()) o.push('s-rec'); if (!track().includes('subs') && !rows('bills').length) o.push('s-bills'); return o; }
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
  window.ArnakFirst = { on, get, set, track, parts, count, has, any, buys, income, moves, off, layout, retrack, rows, waiting };
})();
