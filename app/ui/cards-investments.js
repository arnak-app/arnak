/* ---------- investments tab (desktop): cards you can move and resize, saved per user ----------
   Uses GridStack (MIT), loaded only on wide screens. The phone keeps the normal layout. */
(function () {
  const MQ = matchMedia('(min-width:861px)');
  const S = () => window.ArnakState || { get: (k, d) => d, set: () => {} };
  const KEY = 'inv.layout.v7';
  /* positions on a 24-column grid as in Hebrew, counted from the left (English mirrors them, ArnakText.side); each row unit is 20px */
  const BASE = [
    { id: 'watchlist', sel: '#watchlist', x: 16, y: 0, w: 8, h: 29, minW: 5, minH: 8 },
    { id: 'portfolio', sel: '#portfolio', x: 6, y: 7, w: 10, h: 22, minW: 8, minH: 14 },
    { id: 'worth', sel: '#worth', x: 0, y: 7, w: 6, h: 9, minW: 4, minH: 8 },
    { id: 'trades', sel: '#trades', x: 0, y: 16, w: 6, h: 13, minW: 4, minH: 8 },
    { id: 'assets', sel: '#assets', x: 0, y: 29, w: 24, h: 17, minW: 8, minH: 12 },
  ];
  /* one small card per holding; with more than four, the rest of the page moves down a row at a time */
  /* the investment book (ui/pages/portfolio.js) draws its own cards into the same places, so one saved arrangement serves both */
  const book = () => { const P = window.ArnakPortfolio; return P && document.getElementById('stocks').classList.contains('pb-on') ? P : null; };
  const tickKeys = () => book() ? book().keys() : [...document.querySelectorAll('#stocks [id^="tick-"]')].map((c) => c.id.slice(5)).filter((k) => k !== 'harel');
  let KEYS = [], ITEMS = [];
  const setItems = (keys) => { const p = window.ArnakHoldings.places(keys), pf = (book() ? book().rows() : (dash.data('portfolio').data || [])[0]) || { open: [], closed: [] }, more = Math.min(40, Math.max(0, pf.open.length - 4) * 3 + (pf.closed.length ? 2 : 0)); KEYS = keys; ITEMS = [BASE[0], ...p.cards.map((c) => ({ id: 'tk-' + c.key, slot: c.key, x: c.x, y: c.y, w: c.w, h: c.h, minW: 3, minH: 5 })), ...BASE.slice(1)].map((i) => (i.slot || !p.shift ? i : i.id === 'watchlist' ? { ...i, h: i.h + p.shift } : { ...i, y: i.y + p.shift })).map((i) => (i.id === 'assets' && more ? { ...i, h: i.h + more } : i)); ITEMS.push(...window.Arnak.items('stocks')); ITEMS = window.ArnakText.side(ITEMS); };
  let grid = null, wrap = null, loading = null, tickObs = null;
  const homes = new Map();   // card -> where it lived, to put it back on a narrow screen
  const redraw = () => { clearTimeout(redraw.t); redraw.t = setTimeout(() => window.dispatchEvent(new Event('resize')), 60); };

  function lib() {
    if (window.GridStack) return Promise.resolve();
    if (loading) return loading;
    loading = new Promise((res, rej) => {
      const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'lib/gridstack.css'; document.head.append(l);
      const s = document.createElement('script'); s.src = 'lib/gridstack.js'; s.onload = res; s.onerror = rej; document.head.append(s);
    });
    return loading;
  }
  const saved = () => { const v = S().get(KEY, null); return Array.isArray(v) && v.every((n) => n && (/^tk-/.test(n.id) || BASE.some((i) => i.id === n.id) || /^my-/.test(n.id))) ? window.ArnakText.side(v.filter((n) => ITEMS.some((i) => i.id === n.id))) : null; };      // a card saved for a holding that was sold is skipped

  function build() {
    if (grid || !MQ.matches) return;
    const page = document.getElementById('stocks'); const g = page && page.querySelector('.mn-g.inv2');
    if (!g) return; const B = window.ArnakPortfolio; if (B) B.leave();
    setItems(B && B.on() ? B.keys() : tickKeys()); const lay = saved();
    wrap = document.createElement('div'); wrap.className = 'inv-gs-wrap';
    const gs = document.createElement('div'); gs.className = 'grid-stack inv-gs';
    wrap.append(gs);
    g.before(wrap); g.classList.add('inv-moved');
    for (const it of [...ITEMS].sort((a, b) => (lay ? lay.some((n) => n.id === b.id) - lay.some((n) => n.id === a.id) : 0))) {          // the arranged ones first
      let card;
      if (it.slot) { card = document.createElement('div'); card.className = 'tk-slot'; card.dataset.k = it.slot; }
      else { card = page.querySelector(it.sel); if (!card) continue; homes.set(card, { parent: card.parentNode, next: card.nextSibling }); }
      const at = lay && lay.find((n) => n.id === it.id), pos = at || it;
      const item = document.createElement('div'); item.className = 'grid-stack-item';
      item.setAttribute('gs-id', it.id);
      [['x', pos.x], ['y', pos.y], ['w', pos.w], ['h', pos.h], ['min-w', it.minW], ['min-h', it.minH]].forEach(([k, v]) => item.setAttribute('gs-' + k, v)); if (lay && !at) { item.removeAttribute('gs-x'); item.removeAttribute('gs-y'); item.setAttribute('gs-auto-position', 'true'); }
      const inner = document.createElement('div'); inner.className = 'grid-stack-item-content';
      inner.append(card); item.append(inner); gs.append(item);
    }
    grid = window.GridStack.init({ column: 24, cellHeight: 20, margin: 8, rtl: false, staticGrid: true, float: false, animate: true,
      draggable: { cancel: 'button,a,input,select,textarea,.wl-list,.mn-tbox,svg' }, resizable: { handles: 'se,sw,e,w,s' } }, gs);
    const tickBox = page.querySelector('.mn-tick');
    /* a name that doesn't fit on its line takes the kind's line too, so it can be read in full. The tile stays the same size */
    fit = new ResizeObserver((l) => { for (const { target: c } of l) { const h = c.querySelector('.mn-th'), t = c.querySelector('.mn-t1'); if (!t || !t.offsetWidth) continue; h.classList.remove('long'); h.classList.toggle('long', t.scrollWidth > t.clientWidth); } });
    const place = () => { if (!tickBox || book()) return; const ks = tickKeys(); if (tickBox.children.length && !gs.contains(document.getElementById('tick-' + ks[0])) && ks.join() !== KEYS.join()) reshape(gs, ks); [...tickBox.children].forEach((c) => { const k = (c.id || '').replace('tick-', ''); const slot = gs.querySelector('.tk-slot[data-k="' + k + '"]'); if (slot) { slot.replaceChildren(c); fit.observe(c); } }); };
    if (tickBox) { tickObs = new MutationObserver(place); tickObs.observe(tickBox, { childList: true }); place(); }
    const store = () => { const old = (saved() || []).find((n) => n.id === 'watchlist'); S().set(KEY, window.ArnakText.side(grid.save(false).map((n) => ({ id: n.id, x: n.x || 0, y: n.y, w: n.w || 1, h: n.h, ...(n.id === 'watchlist' ? { cap: cap || most(old) || Math.max(n.h, ROOM) } : {}) })))); redraw(); };
    grid.on('change', () => { if (!shaping) store(); });
    grid.on('resizestop', (e, el) => { if (el && el.getAttribute('gs-id') === 'watchlist') { const h = +el.getAttribute('gs-h'); cap = plan.F && h >= plan.F ? Math.max(h, ROOM) : h; store(); } redraw(); });
    cap = 0; plan = {}; seen = new MutationObserver(soon); ['#watchlist', '#worth', '#trades'].forEach((s) => { const c = gs.querySelector(s); if (c) seen.observe(c, { childList: true, subtree: true }); });
    wide = new ResizeObserver(soon); wide.observe(wrap); redraw(); if (B) B.paint(); soon();
  }
  let fit = null, seen = null, wide = null;
  /* ----- the watchlist is as tall as its list, and other cards take the room it leaves -----
     Nobody arranged the page: 'this month' moves under a short list, with a very short one the activity too, and the chart's height evens out the rest. A long list keeps the whole height and scrolls.
     The owner arranged it: every card stays in its place, only the watchlist never gets taller than its list (cap: the height the owner gave it). */
  const ROOM = 20, ROW = 20, GAP = 16; let cap = 0, plan = {};
  const most = (n) => (n ? n.cap || Math.max(n.h, ROOM) : 0), rows = (px) => Math.ceil((px + GAP - 2) / ROW);
  const cardOf = (id) => { const c = wrap.querySelector('[gs-id="' + id + '"]>.grid-stack-item-content'); return c && [...c.children].find((x) => x.offsetWidth); };
  const tall = (id) => {                                                                // what a card needs for everything in it, in grid rows
    const c = cardOf(id); if (!c) return 0; const top = c.getBoundingClientRect().top, pad = parseFloat(getComputedStyle(c).paddingBottom) || 0, list = c.querySelector('.wl-list');
    if (list) { const k = list.children, form = c.querySelector('.wl-add'); return Math.max(8, rows(list.getBoundingClientRect().top - top - (form ? form.offsetHeight + 12 : 0) + (k.length ? k[k.length - 1].getBoundingClientRect().bottom - k[0].getBoundingClientRect().top : 0) + 12 + pad)); }
    const box = c.querySelector(':scope>.wl-root') || c, last = [...box.children].filter((x) => x.offsetHeight && getComputedStyle(x).position !== 'absolute').pop(); return last ? Math.max(8, rows(last.getBoundingClientRect().bottom - top + c.scrollTop + pad)) : 8;
  };
  const chart = () => { const c = cardOf('portfolio'), ch = c && c.querySelector(':scope>.pb-ch'); return ch ? tall('portfolio') - Math.floor(Math.max(0, ch.offsetHeight - 180) / ROW) : 22; };          // the chart's card with the chart at its lowest. The page without the book keeps the height it had
  /* the four big cards as they came, before anyone moved them (saved by an earlier version together with a small card that was moved) */
  const untouched = (lay) => { const at = (id) => lay.find((n) => n.id === id), w = at('watchlist'), p = at('portfolio'), m = at('worth'), t = at('trades'); return !!(w && p && m && t) && !w.cap && w.y === 0 && w.h >= 28 && p.y === m.y && t.y === m.y + m.h && [w, p, m, t].every((n) => { const b = ITEMS.find((i) => i.id === n.id); return n.x === b.x && n.w === b.w && (n === w || Math.abs(n.h - b.h) <= 1); }); };
  function best(F, W, N, P, top, now) {
    let r = null; const over = (h, need) => (h > need ? (h - need) ** 2 : 0.35 * (need - h) ** 2);         // empty rows, or rows that have to be scrolled to
    for (let H = 18; H <= 26; H++) for (const way of ['side', 'month', 'both']) {
      const left = top + H - F; let c = 0.3 * (H - 22) ** 2 + (H < P ? 4 * (P - H) ** 2 : 0);
      if (way === 'side') { if (H > Math.max(22, P)) continue; c += (left > 0 ? left ** 2 : 0) + over(H - 9, N); } else if (way === 'month') { if (left < 8) continue; c += over(left, W) + over(H, N); } else { if (left - W < 8) continue; c += over(left - W, N) + 2; }
      if (now && now.way === way && now.H === H) c -= 3;                                                  // no jumping back and forth over a small difference
      if (!r || c < r.c) r = { c, way, H };
    }
    return r;
  }
  function refit() {
    if (!grid || !wrap || editing() || !wrap.offsetWidth || dash.data('watchlist').status === 'loading') return;
    const gs = wrap.querySelector('.inv-gs'), F = tall('watchlist'); if (!F) return;
    const lay = saved(), at = (it) => (lay && lay.find((n) => n.id === it.id)) || it, free = !lay || untouched(lay); let set = ITEMS.filter((it) => !lay || lay.some((n) => n.id === it.id)).map((it) => ({ ...at(it), id: it.id })); const one = (id) => set.find((n) => n.id === id), w = one('watchlist'); if (!w) return;
    let sig;
    if (free) {
      const p = one('portfolio'), m = one('worth'), t = one('trades'), under = !!plan.b && plan.b.way !== 'side', W = Math.min(tall('worth'), under ? 11 : 9), P = Math.min(24, chart()), N = tall('trades'), top = lay ? p.y : Math.max(0, ...set.filter((n) => /^tk-/.test(n.id)).map((n) => n.y + n.h)), b = best(F, W, N, P, top, plan.b), { way, H } = b, side = m.x, was = Math.max(p.y + p.h, t.y + t.h), T = top + H; plan.b = b;
      set = set.map((n) => (n.y >= was && !/^tk-/.test(n.id) && ![w, p, m, t].includes(n) ? { ...n, y: n.y + T - was } : n));
      p.y = top; p.h = H; w.y = 0; w.h = way === 'side' ? T : F;
      if (way === 'side') { m.y = top; m.h = 9; t.y = top + 9; t.h = H - 9; }
      else if (way === 'month') { Object.assign(m, { x: w.x, w: w.w, y: F, h: T - F }); Object.assign(t, { x: side, y: top, h: H }); }
      else { p.x = Math.min(p.x, side); p.w += m.w; Object.assign(m, { x: w.x, w: w.w, y: F, h: W }); Object.assign(t, { x: w.x, w: w.w, y: F + W, h: T - F - W }); }
      sig = [way, H, F, W, top, KEYS].join();
    } else { w.h = Math.min(most(w), F); sig = 'own,' + w.h + ',' + KEYS; }
    plan.F = F; const el = gs.querySelector('[gs-id="watchlist"]'); if (sig === plan.sig) return; plan.sig = sig;
    shaping = true; if (!plan.shown) grid.setAnimation(false); grid.batchUpdate(); grid.float(true); delete el.gridstackNode.maxH; puts(gs, set); grid.float(false); grid.batchUpdate(false); setTimeout(() => { shaping = false; if (grid && !plan.shown) { plan.shown = true; grid.setAnimation(true); } }, 0); redraw();
  }
  /* The columns of the page are not all equally wide: the watchlist's are as wide as its rows need, the cards beside the chart get no wider than they need either, and the chart has the rest.
     Only how it is drawn: the arrangement itself (and what is saved) stays in the 24 equal columns, so it fits every screen. While arranging, the columns are equal. */
  const SIDE = 380;
  function lanes() {
    if (!grid || !wrap || !wrap.offsetWidth) return; const gs = wrap.querySelector('.inv-gs'), W = gs.clientWidth, its = grid.engine.nodes.map((n) => ({ el: n.el, id: n.id, x: n.x || 0, y: n.y || 0, w: n.w || 1, h: n.h || 1 })).filter((n) => n.el), one = (id) => its.find((n) => n.id === id), w = one('watchlist'), p = one('portfolio'), end = (n) => n.x + n.w, apart = (a, b) => a.x >= end(b) || b.x >= end(a);
    let at = null; const need = w ? parseFloat(w.el.querySelector('.wl-root')?.style.getPropertyValue('--wl-need')) || 0 : 0;
    if (!editing() && w && p && apart(w, p)) {
      const slim = need && need < W * w.w / 24, k = slim ? need / w.w : W / 24, o = slim ? (W - need) / (24 - w.w) : W / 24, f = (c) => o * Math.min(c, w.x) + k * Math.min(w.w, Math.max(0, c - w.x)) + o * Math.max(0, c - end(w));
      at = new Map(its.map((n) => [n, [f(n.x), f(end(n))]]));
      const inside = (n) => n.y < p.y + p.h && n.y + n.h > p.y, side = its.filter((n) => (n.id === 'worth' || n.id === 'trades') && inside(n) && apart(n, w)), s = side[0];
      if (s && side.every((n) => n.x === s.x && n.w === s.w && n.y >= p.y && n.y + n.h <= p.y + p.h) && (s.x === end(p) || end(s) === p.x) && its.every((n) => n === p || side.includes(n) || !inside(n) || apart(n, p) && apart(n, s))) {
        const cut = at.get(s)[1] - at.get(s)[0] - SIDE; if (cut > 0) { const right = s.x === end(p); at.get(p)[right ? 1 : 0] += right ? cut : -cut; side.forEach((n) => { at.get(n)[right ? 0 : 1] += right ? cut : -cut; }); }
      }
    }
    let moved = false; for (const n of its) { const st = n.el.style, a = at && at.get(n), v = a ? [a[0], a[1] - a[0]].map((q) => (100 * q / W).toFixed(3) + '%') : ['', '']; if (n.el.dataset.lane === v.join()) continue; if (!a && !n.el.dataset.lane) continue; moved = true; n.el.dataset.lane = a ? v.join() : ''; if (a) { st.setProperty('left', v[0], 'important'); st.setProperty('width', v[1], 'important'); } else { st.removeProperty('left'); st.removeProperty('width'); } }
    if (moved) { redraw(); clearTimeout(lanes.t); lanes.t = setTimeout(settle, 360); }                          // the heights once more, when the cards have their new width
  }
  const settle = () => { refit(); lanes(); };
  const soon = () => { clearTimeout(soon.t); soon.t = setTimeout(settle, 60); };
  window.mnInvGrid = {
    wrap: () => (grid ? wrap : null), editing: () => editing(),
    /* parts: { portfolio, worth, trades, assets } → the card; tiles: [[key, card]] */
    show(parts, tiles) {
      const gs = wrap.querySelector('.inv-gs'), keys = tiles.map((t) => t[0]); if (keys.join() !== KEYS.join()) reshape(gs, keys);
      for (const id in parts) { const c = gs.querySelector('[gs-id="' + id + '"]>.grid-stack-item-content'); if (!c) continue; c.querySelectorAll(':scope>.pb-card').forEach((x) => x.remove()); if (parts[id]) { parts[id].classList.add('pb-card'); c.append(parts[id]); } }
      for (const [k, card] of tiles) { const s = gs.querySelector('.tk-slot[data-k="' + k + '"]'); if (s) { s.replaceChildren(card); fit.observe(card); } }
      soon();
    },
    /* back to the cards of the page without the book */
    clear() { if (!grid) return; const gs = wrap.querySelector('.inv-gs'); gs.querySelectorAll('.pb-card').forEach((x) => x.remove()); gs.querySelectorAll('.tk-slot').forEach((x) => x.replaceChildren()); if (tickKeys().join() !== KEYS.join()) reshape(gs, tickKeys()); dash.draw('tickers'); },
  };
  /* a holding was bought or sold while the page is open (or the data arrived after the grid): add and remove its card */
  let shaping = false;
  /* every card to its place: first the lowest, then once more from the top, so that none is pushed aside by one that hasn't moved yet */
  const puts = (gs, set) => { for (const p of [...set].sort((a, b) => b.y - a.y).concat([...set].sort((a, b) => a.y - b.y))) { const n = [...gs.children].find((c) => c.getAttribute('gs-id') === p.id); if (n) grid.update(n, { x: p.x, y: p.y, w: p.w, h: p.h }); } };
  function reshape(gs, keys) {
    shaping = true; setItems(keys); const lay = saved(); grid.batchUpdate(); grid.float(true);
    gs.querySelectorAll('.tk-slot').forEach((s) => { if (!keys.includes(s.dataset.k)) grid.removeWidget(s.closest('.grid-stack-item')); });
    /* the arranged cards first, each in its place; a card the arrangement doesn't have takes what is left, never the place of another */
    const own = ITEMS.filter((it) => !lay || lay.some((n) => n.id === it.id)), at = (it) => (lay && lay.find((n) => n.id === it.id)) || it, here = (it) => [...gs.children].find((c) => c.getAttribute('gs-id') === it.id);
    const make = (it, auto) => {
      if (!it.slot || here(it)) return; const item = document.createElement('div'), inner = document.createElement('div'), card = document.createElement('div'), p = at(it); item.className = 'grid-stack-item'; inner.className = 'grid-stack-item-content'; card.className = 'tk-slot'; card.dataset.k = it.slot;
      item.setAttribute('gs-id', it.id); [['w', p.w], ['h', p.h], ['min-w', it.minW], ['min-h', it.minH]].forEach(([k, v]) => item.setAttribute('gs-' + k, v));
      if (auto) item.setAttribute('gs-auto-position', 'true'); else { item.setAttribute('gs-x', p.x); item.setAttribute('gs-y', p.y); }
      inner.append(card); item.append(inner); gs.append(item); grid.makeWidget(item);
    };
    plan.sig = ''; soon(); for (const it of own) make(it); puts(gs, own.map(at)); for (const it of ITEMS) if (!own.includes(it)) make(it, true);
    grid.float(false); grid.batchUpdate(false); setTimeout(() => { shaping = false; }, 0); redraw();
  }
  function unbuild() {
    if (!grid) return;
    endEdit(); const B = window.ArnakPortfolio; if (B) B.leave(); seen.disconnect(); wide.disconnect(); clearTimeout(soon.t); clearTimeout(lanes.t);
    grid.destroy(false); grid = null;
    if (tickObs) { tickObs.disconnect(); tickObs = null; }
    for (const [card, h] of homes) h.parent.insertBefore(card, h.next && h.next.parentNode === h.parent ? h.next : null);
    homes.clear();
    const g = document.querySelector('#stocks .mn-g.inv2'); if (g) g.classList.remove('inv-moved');
    wrap.remove(); wrap = null; dash.draw('tickers'); redraw(); if (B) B.paint();
  }
  /* settings gear beside the bell: layout editing lives here, so nothing takes room above the cards */
  let gear = null, bar = null;
  const editing = () => !!(wrap && wrap.classList.contains('editing'));
  function startEdit() {
    if (!grid || !wrap) return;
    refit(); const wl = wrap.querySelector('[gs-id="watchlist"]'); if (wl && plan.F) wl.gridstackNode.maxH = Math.max(plan.F, +wl.getAttribute('gs-h'));          // no taller than its list
    wrap.classList.add('editing'); lanes(); grid.setStatic(false); bar.hidden = false; gear.classList.add('on');
  }
  function endEdit() {
    if (!wrap || !editing()) return;
    wrap.classList.remove('editing'); if (grid) grid.setStatic(true); if (bar) bar.hidden = true; if (gear) gear.classList.remove('on'); plan.sig = ''; soon();
  }
  function resetLayout() {
    if (!grid) return; S().set(KEY, null); cap = 0;
    shaping = true; grid.batchUpdate(); grid.float(true); puts(wrap.querySelector('.inv-gs'), ITEMS); grid.float(false); grid.batchUpdate(false); setTimeout(() => { shaping = false; }, 0); redraw(); const e = editing(); plan = { F: plan.F, shown: true }; wrap.classList.remove('editing'); refit(); wrap.classList.toggle('editing', e);
  }
  function setupGear() {
    const bell = document.getElementById('bell'); if (!bell || gear) return;
    const holder = document.createElement('div'); holder.className = 'mn-gear-wrap d-only';
    gear = document.createElement('button'); gear.type = 'button'; gear.className = 'mn-bell mn-gear'; gear.id = 'gear'; gear.setAttribute('aria-label', $t('common.settings')); gear.setAttribute('aria-haspopup', 'dialog');
    gear.innerHTML = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg><span class="mn-hdot off" data-draw="health_dot"></span>';
    bar = document.createElement('div'); bar.className = 'mn-edit-bar'; bar.hidden = true;
    const done = document.createElement('button'); done.type = 'button'; done.className = 'mn-btn pri'; done.textContent = $t('common.done');
    const rst = document.createElement('button'); rst.type = 'button'; rst.className = 'mn-btn'; rst.textContent = $t('common.reset');
    bar.append(rst, done);
    holder.append(gear);
    bell.after(holder); holder.after(bar);
    const PG = () => window.mnPageGrid;
    const curPage = () => { const p = document.querySelector('.mn-main > .mn-page:not([hidden])'); return p ? p.id : ''; };
    const endAll = () => { endEdit(); if (PG()) PG().end(); };
    gear.onclick = (e) => { e.stopPropagation(); if (editing() || (PG() && PG().editing())) { endAll(); return; } window.ArnakSettingsUI.open(); };
    const toStocks = () => { const st = document.getElementById('stocks'); if (st && st.hidden) { const n = document.getElementById('nav-stocks'); if (n) n.click(); } };
    const edit = () => { const pid = curPage(); if (pid !== 'stocks' && PG() && PG().has(pid)) { endEdit(); PG().edit(pid); return; } toStocks(); if (PG()) PG().end(); lib().then(() => { build(); setTimeout(startEdit, 80); }); };
    window.mnGear = { edit, resetStocks: () => lib().then(() => { build(); resetLayout(); }).catch(() => {}) };
    /* the look is applied from the saved choice, also when it arrives late from the cloud */
    const look = () => { if (window.mnSetLook) window.mnSetLook(window.ArnakSettings.get('look') === 'sc'); }; look(); window.ArnakState.onChange(look);
    done.onclick = endAll; rst.onclick = () => { if (PG() && PG().editing()) PG().reset(); else resetLayout(); };
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') endAll(); });
    document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('.mn-nav a, .mn-nav button, [id^="nav-"]') ) endAll(); }, true);
  }
  const go = () => { if (MQ.matches) lib().then(build).catch(() => {}); else unbuild(); };
  MQ.addEventListener('change', go);
  if (window.ArnakState && window.ArnakState.ready) window.ArnakState.ready.then(() => { if (grid && saved()) { /* apply the copy from the cloud if it arrived late */ const lay = saved(); grid.batchUpdate(); lay.forEach((n) => { const el = document.querySelector('.inv-gs [gs-id="' + n.id + '"]'); if (el) grid.update(el, { x: n.x, y: n.y, w: n.w, h: n.h }); }); grid.batchUpdate(false); plan.sig = ''; soon(); } });
  const init = () => { setupGear(); go(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
