/* ---------- investments tab (desktop): cards you can move and resize, saved per user ----------
   Uses GridStack (MIT), loaded only on wide screens. The phone keeps the normal layout. */
(function () {
  const MQ = matchMedia('(min-width:861px)');
  const S = () => window.ArnakState || { get: (k, d) => d, set: () => {} };
  const KEY = 'inv.layout.v7';
  /* positions on a 24-column grid as in Hebrew, counted from the left (English mirrors them, ArnakText.side); each row unit is 20px */
  const BASE = [
    { id: 'watchlist', sel: '#watchlist', x: 16, y: 0, w: 8, h: 29, minW: 5, minH: 20 },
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
    grid.on('change', () => { if (shaping) return; S().set(KEY, window.ArnakText.side(grid.save(false).map((n) => ({ id: n.id, x: n.x || 0, y: n.y, w: n.w || 1, h: n.h })))); redraw(); });
    grid.on('resizestop', redraw);
    redraw(); if (B) B.paint();
  }
  let fit = null;
  window.mnInvGrid = {
    wrap: () => (grid ? wrap : null), editing: () => editing(),
    /* parts: { portfolio, worth, trades, assets } → the card; tiles: [[key, card]] */
    show(parts, tiles) {
      const gs = wrap.querySelector('.inv-gs'), keys = tiles.map((t) => t[0]); if (keys.join() !== KEYS.join()) reshape(gs, keys);
      for (const id in parts) { const c = gs.querySelector('[gs-id="' + id + '"]>.grid-stack-item-content'); if (!c) continue; c.querySelectorAll(':scope>.pb-card').forEach((x) => x.remove()); if (parts[id]) { parts[id].classList.add('pb-card'); c.append(parts[id]); } }
      for (const [k, card] of tiles) { const s = gs.querySelector('.tk-slot[data-k="' + k + '"]'); if (s) { s.replaceChildren(card); fit.observe(card); } }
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
    for (const it of own) make(it); puts(gs, own.map(at)); for (const it of ITEMS) if (!own.includes(it)) make(it, true);
    grid.float(false); grid.batchUpdate(false); setTimeout(() => { shaping = false; }, 0); redraw();
  }
  function unbuild() {
    if (!grid) return;
    endEdit(); const B = window.ArnakPortfolio; if (B) B.leave();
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
    wrap.classList.add('editing'); grid.setStatic(false); bar.hidden = false; gear.classList.add('on');
  }
  function endEdit() {
    if (!wrap || !editing()) return;
    wrap.classList.remove('editing'); if (grid) grid.setStatic(true); if (bar) bar.hidden = true; if (gear) gear.classList.remove('on');
  }
  function resetLayout() {
    if (!grid) return; S().set(KEY, null);
    shaping = true; grid.batchUpdate(); grid.float(true); puts(wrap.querySelector('.inv-gs'), ITEMS); grid.float(false); grid.batchUpdate(false); setTimeout(() => { shaping = false; }, 0); redraw();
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
  if (window.ArnakState && window.ArnakState.ready) window.ArnakState.ready.then(() => { if (grid && saved()) { /* apply the copy from the cloud if it arrived late */ const lay = saved(); grid.batchUpdate(); lay.forEach((n) => { const el = document.querySelector('.inv-gs [gs-id="' + n.id + '"]'); if (el) grid.update(el, { x: n.x, y: n.y, w: n.w, h: n.h }); }); grid.batchUpdate(false); } });
  const init = () => { setupGear(); go(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
