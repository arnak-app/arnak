/* Arnak's own small data engine (replaces the old dashboard runtime).
   It reads each tab of the Money Tracker sheet through the platform
   (window.ArnakPlatform, see docs/platform.md), turns the answers into rows with the page's loaders, works out the
   page's calculations, and redraws whatever is on screen. */
(function () {
  const DS = {
    transactions: 'Transactions!A:H', income: 'Income!A:E', bank: 'Bank!A:H', upcoming: 'Upcoming!A:G',
    subscriptions: 'Subscriptions!A:G', insurance: 'Insurance!A:E', investments: 'Investments!A:G',
    live_prices: 'Live prices!A:I', lots: 'Lots!A:H', portfolio_history: 'Portfolio history!A:B',
    price_history: 'Price history!A:E', pension_history: 'Pension history!A:D', watchlist: 'Watchlist!A:AA', alert_cfg: `'Alert settings'!A1:B6`, health: 'Health!A:I', st_log: 'Statements!A:D', fund_prices: `'Fund prices'!A:G`,
    ledger: 'Ledger!A:Q', earlier: 'Earlier history!A:E', st_positions: 'Statement positions!A:K', market: 'Market data!A:ZZ', quotes: 'Market data!P1:S200', registry: 'Holdings!A:H',
  };
  /* the investment book: read only when the owner uses it (ARNAK_ME.book). Otherwise the tabs count as ones the owner doesn't have */
  const BOOK = { b_accounts: 'Accounts!A:M', b_activity: 'Activity!A:Z', b_positions: 'Positions!A:Z', b_securities: 'Securities!A:Z', b_rates: 'Rates!A:Z', b_prices: 'Prices!A:ZZ', b_debts: 'Debts!A:K', b_imports: 'Imports!A:Z' };
  if (window.ARNAK_ME && window.ARNAK_ME.book) Object.assign(DS, BOOK);
  const EXTRA = new Set(['registry', 'quotes', 'st_log', 'fund_prices']);
  const ANS = {}, ERR = {}, STAMP = {}, JOIN = {}, loaders = {}, calcs = {}, draws = {}, cache = {}, dataFns = [];
  const READ = {}, NONE = [], KEEP = {};                                                // what was worked out last time and from what: one tab arriving doesn't work out all the others again
  let P = {}, booted = false, queued = false;

  /* soft: inputs a calculation or a joined list can do without. One that couldn't be loaded reaches it as null, and takes nothing else down with it */
  const inputs = (o) => o.inputs.map((x) => { const r = compute(x); return (o.soft || []).includes(x) && r.status !== 'ok' && r.status !== 'loading' ? { status: 'ok', data: null } : r; });
  /* a calculation marked pure depends on its inputs alone (no date, no picked month): the same inputs give the answer it gave. pure: 'day' = on its inputs and on what day it is */
  function kept(id, ins) { if (calcs[id].pure === 'day') ins = [...ins, $today()]; const k = KEEP[id]; if (k && k.ins.every((x, i) => x === ins[i])) return k.data; const data = calcs[id].fn(...ins); KEEP[id] = { ins, data }; return data; }
  function compute(id) {
    if (id in cache) return cache[id];
    let out;
    try {
      if (calcs[id]) {
        const ins = inputs(calcs[id]);
        const bad = ins.find((x) => x.status !== 'ok');
        out = bad ? { status: bad.status === 'loading' ? 'loading' : bad.status, data: null, message: bad.message }
          : { status: 'ok', data: calcs[id].pure ? kept(id, ins.map((x) => x.data)) : calcs[id].fn(...ins.map((x) => x.data)) };
      } else if (BOOK[id] && !DS[id]) out = { status: 'ok', data: NONE, columns: [], absent: true };
      else if (loaders[id] || DS[id]) {
        if (ERR[id] === 'no_tab' && !(id in ANS)) out = { status: 'ok', data: NONE, columns: [], absent: true };                           // the owner doesn't have this tab: nothing is missing
        else if (ERR[id] && !(id in ANS) && ERR[id] !== 'no_platform' && EXTRA.has(id)) out = { status: 'ok', data: [], columns: [] };      // optional tabs: the page works without them
        else if (ERR[id] && !(id in ANS)) out = { status: 'error', data: [], message: ERR[id] };
        else if (!(id in ANS)) out = { status: 'loading', data: [] };
        else if (loaders[id]) { if (!READ[id] || READ[id].from !== ANS[id]) READ[id] = { from: ANS[id], r: loaders[id].fn({ answer: ANS[id] }) }; const r = READ[id].r; out = { status: 'ok', data: r.rows || r, columns: r.columns }; }
        else {
          const v = window.mnValues(ANS[id]), head = v[0] || [];
          out = { status: 'ok', data: v.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? null]))), columns: head };
        }
        out.refreshing = false; out.storedAt = STAMP[id] || null;
        /* rows of another tab that belong in this list too (core/cash.js) */
        if (JOIN[id] && out.status === 'ok') { const ins = inputs(JOIN[id]), bad = ins.find((x) => x.status !== 'ok'), k = [out.data, ...ins.map((x) => x.data)], was = KEEP['+' + id]; if (bad) out = { status: bad.status, data: [], message: bad.message }; else { if (!was || !k.every((x, i) => x === was.k[i])) KEEP['+' + id] = { k, data: JOIN[id].fn(...k) }; out = { ...out, data: KEEP['+' + id].data }; } }
      } else out = { status: 'missing', data: [] };
    } catch (e) {
      console.warn('[arnak] ' + id, e);
      out = { status: 'error', data: calcs[id] ? null : [], message: e.message };
    }
    cache[id] = out;
    return out;
  }

  function runDraw(name) {
    const f = draws[name];
    if (!f) return;
    document.querySelectorAll('[data-draw="' + name + '"]').forEach((el) => {
      if (el.closest('[hidden]') && name !== 'moves_empty' && !el.closest('#alerts')) return;
      try {
        if (typeof f === 'function') f(el);
        else { if (!el.__made) el.__made = f.mount(el); if (f.update) f.update(el, el.__made); }
      } catch (e) { console.warn('[arnak] draw ' + name, e); }
    });
  }
  function runAll() {
    queued = false;
    Object.keys(draws).forEach(runDraw);
    dataFns.forEach((fn) => { try { fn(); } catch (e) { console.warn('[arnak] onData', e); } });
    if (window.ArnakStatus) window.ArnakStatus.update();
  }
  function schedule() { if (!booted || queued) return; queued = true; requestAnimationFrame(runAll); }
  function invalidate() { for (const k in cache) delete cache[k]; schedule(); }

  window.dash = {
    loader: (id, o) => { loaders[id] = o; },
    calc: (id, o) => { calcs[id] = o; },
    data: (id) => compute(id),
    join: (id, o) => { JOIN[id] = o; },
    draw: (name, fn) => { if (fn === undefined) { runDraw(name); return; } draws[name] = fn; if (booted) runDraw(name); },
    onData: (fn) => { dataFns.push(fn); if (booted) fn(); },
    params: () => P,
    setParams: (o) => { P = Object.assign({}, P, o); invalidate(); },
    resetParams: () => { P = {}; invalidate(); },
    setLink: (name) => { try { if (/^[A-Za-z0-9-]+$/.test(name)) history.replaceState(null, '', '#' + name); } catch (e) {} },
    refresh: (id) => { if (window.ArnakData) window.ArnakData.refresh(id); },
    colors: ['#EE5F1E', '#4FA3FF', '#A64DFF', '#3DD68C', '#F5B14C', '#FF6B8A'],
  };

  /* ---------- live data from the sheet ---------- */
  const unsub = {};
  let sheets = null;
  const took = (id, rows, at) => { ANS[id] = { values: rows }; delete ERR[id]; if (rows.length) noted(id); STAMP[id] = at || Date.now(); invalidate(); };
  /* a tab this device has read before and now can't find was renamed or deleted: that is a failure, not 'the owner has none' */
  const SEEN = 'arnak.tabs', tab = (id) => DS[id].split('!')[0].replace(/'/g, ''), seen = () => { try { return JSON.parse(localStorage.getItem(SEEN) || '[]'); } catch (e) { return []; } };
  const noted = (id) => { try { const s = seen(); if (!s.includes(tab(id))) localStorage.setItem(SEEN, JSON.stringify([...s, tab(id)])); } catch (e) { /* private window */ } };
  const missed = (id, e) => { if (e.lost) delete ANS[id]; ERR[id] = e.code === 'no_tab' && seen().includes(tab(id)) ? 'failed' : e.code || 'failed'; invalidate(); };
  function watch(id) {
    if (unsub[id]) unsub[id]();
    unsub[id] = sheets.watch(DS[id], { data: (rows, at) => took(id, rows, at), error: (e) => missed(id, e) });
  }
  window.ArnakData = {
    sources: DS, answers: ANS, errors: ERR, stamps: STAMP,
    async start() {
      sheets = await window.ArnakPlatform.sheets().catch(() => null);
      if (!sheets) { Object.keys(DS).forEach((id) => { ERR[id] = 'no_platform'; }); invalidate(); return; }
      Object.keys(DS).forEach(watch);
    },
    /* one direct read, from a click: asks for access if needed, then live updates resume */
    async retry() {
      if (!sheets) return;
      const ids = Object.keys(DS).filter((id) => ERR[id] || !(id in ANS));
      for (const id of ids.length ? ids : Object.keys(DS)) {
        try { const r = await sheets.read(DS[id], { keep: true }); took(id, r.rows, r.at); } catch (e) { missed(id, e); if (e.lost) break; }
      }
      Object.keys(DS).forEach(watch);
    },
    /* one fresh read of any range (the watchlist's 2-year chart) */
    async read(range) { if (!sheets) throw new Error('no_platform'); return (await sheets.read(range)).rows; },
    /* one write to the sheet (watchlist add/remove), from a click */
    async write(range, values) { if (!sheets) throw new Error('no_platform'); return sheets.write(range, values); },
    /* rows added below the last one, for an import. Never changes a row that is there */
    async append(range, values) { if (!sheets) throw new Error('no_platform'); if (!sheets.append) throw new Error('unavailable'); return sheets.append(range, values); },
    /* what this home of the app can do besides reading and writing: 'append'. Known before the Sheet answers, because the toolbar and the menus are built at once */
    can: (what) => (window.ArnakPlatform.has || []).includes(what),
    refresh(id) { if (sheets) sheets.refresh(DS[id]); },
    /* rows as the page sees them, for the Ask Claude panel */
    rows: (id) => compute(id),
    boot() {
      booted = true;
      runAll();
      let t = 0;
      window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(schedule, 150); });
      document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('.mn-nav,[data-go]')) setTimeout(schedule, 0); }); document.addEventListener('mn:go', schedule);          // however a page is opened, also by a button on another one, it is drawn
      this.start();
    },
  };
})();
