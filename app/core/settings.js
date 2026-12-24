/* ---------- settings: every personal choice in one list ----------
   A setting = one line in DEFS: where it is kept, its default, and what counts as valid. Anything missing or broken falls back to the default,
   so an older saved state keeps working. Names of settings that existed before ('ui', 'privacy') are unchanged.
   Assumptions here reach the fund simulation only. Nothing in this file can write to the sheet. */
(function () {
  'use strict';
  const ST = window.ArnakState, phone = matchMedia('(max-width:640px)'), dev = () => (phone.matches ? 'phone' : 'desk'), num = (max) => (v) => typeof v === 'number' && v >= 0 && v <= max;
  const one = (...a) => (v) => a.includes(v), yes = (v) => typeof v === 'boolean', page = (v) => typeof v === 'string' && window.ArnakModules.active(v), NO = Symbol();
  const DEFS = {
    'start.desk': { def: 'summary', ok: page }, 'start.phone': { def: 'summary', ok: (v) => page(v) && window.ArnakModules.onPhone(v) },
    'privacy.desk': { key: 'privacy', def: false, ok: yes }, 'privacy.phone': { def: false, ok: yes },
    calm: { def: false, ok: yes },
    /* an older alternative look. No switch any more; a saved choice still works, and resetting the general settings clears it */
    look: { key: 'ui', def: '', ok: one('', 'sc') },
    'inv.fund': { def: 'hedged', ok: (v) => window.ArnakPerfModel.FUNDS.some((f) => f.key === v) }, 'inv.range': { def: '1y', ok: one('5d', '1m', '6m', 'ytd', '1y', 'all') }, 'inv.unit': { def: 'ils', ok: one('ils', 'pct') },
    /* the investment book: shown in ('' = the currency of the Sheet), which of the two returns, funds compared at once (null = the first of the list), and funds the owner added */
    'inv.base': { def: '', ok: (v) => typeof v === 'string' && /^([A-Z]{3})?$/.test(v) }, 'inv.measure': { def: 'inv', ok: one('inv', 'own') }, 'inv.funds': { def: null, ok: (v) => Array.isArray(v) && v.length <= 3 && v.every((x) => typeof x === 'string') },
    /* securities whose price history the owner confirmed although it doesn't fit what was paid */
    'inv.sure': { def: null, ok: (v) => Array.isArray(v) && v.length <= 200 && v.every((x) => typeof x === 'string') },
    'inv.ownFunds': { def: null, ok: (v) => Array.isArray(v) && v.length <= 20 && v.every((f) => f && /^[A-Z0-9][A-Z0-9.:_\-]{0,39}$/.test(f.symbol) && /^[A-Z]{3}$/.test(f.currency) && /^(reinvested|paid)$/.test(f.dividends)) },
    /* null = automatic: the private file first, then what the ledger shows was usually paid */
    'sim.taxRate': { def: null, ok: num(0.6) }, 'sim.fx': { def: null, ok: num(0.2) }, 'sim.trade': { def: null, ok: num(1000) }, 'sim.buy': { def: null, ok: num(0.2) }, 'sim.sell': { def: null, ok: num(0.2) },
  };
  const full = (id) => (DEFS[id] ? id : id + '.' + dev()), key = (id) => DEFS[id].key || id;
  const get = (id) => { id = full(id); const d = DEFS[id], v = ST.get(key(id), NO); return v !== NO && v !== null && d.ok(v) ? v : d.def; };
  const set = (id, v) => { id = full(id); const d = DEFS[id]; if (v !== null && !d.ok(v)) return false; ST.set(key(id), v === d.def ? (d.key ? v : null) : v); paint(); document.dispatchEvent(new CustomEvent('mn:settings', { detail: id })); return true; };
  /* what the simulation uses: the private file, with the owner's choices on top (a choice covers every fund) */
  function compare() {
    const base = JSON.parse(JSON.stringify((window.ARNAK_ME || {}).compare || {})), C = base.costs = base.costs || {}, t = get('sim.taxRate'); if (t !== null) base.taxRate = t;
    for (const k of ['fx', 'trade', 'buy', 'sell']) { const v = get('sim.' + k); if (v === null) continue; for (const f in C) if (C[f] && typeof C[f] === 'object') delete C[f][k]; C[k] = v; }
    return base;
  }
  const H = document.documentElement, paint = () => { H.classList.toggle('mn-privacy', get('privacy')); H.classList.toggle('mn-calm', get('calm')); };
  /* "less motion" answers every place that already asks the device */
  const real = window.matchMedia.bind(window); window.matchMedia = (q) => { const m = real(q); if (!/prefers-reduced-motion/.test(q)) return m; const no = /no-preference/.test(q); return { media: q, get matches() { return get('calm') ? !no : m.matches; }, addEventListener: (...a) => m.addEventListener(...a), removeEventListener: (...a) => m.removeEventListener(...a) }; };
  /* the language was changed on another device */
  if (ST.onChange) ST.onChange(() => window.ArnakText.follow());
  paint(); if (ST.onChange) ST.onChange(paint); phone.addEventListener('change', paint);
  window.ArnakSettings = { DEFS, def: (id) => DEFS[full(id)].def, get, set, compare, dev, deviceCalm: () => real('(prefers-reduced-motion: reduce)').matches };
})();
