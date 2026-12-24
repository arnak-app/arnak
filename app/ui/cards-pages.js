/* ---------- other pages (desktop): cards you can move and resize, like the investments tab ----------
   Same GridStack setup; one saved layout per page (ArnakState 'layout.<page>.v1'). The phone keeps the normal layout. */
(function () {
  const MQ = matchMedia('(min-width:861px)');
  const S = () => window.ArnakState || { get: (k, d) => d, set: () => {} };
  /* positions on a 24-column grid as in Hebrew, counted from the left (English mirrors them, ArnakText.side); each row unit is 20px */
  const PAGES = {
    summary: { box: '.mn-g4', items: [
      { id: 's-worth', x: 12, y: 0, w: 12, h: 9, minW: 6, minH: 7 },
      { id: 's-inc', x: 6, y: 0, w: 6, h: 9, minW: 4, minH: 7 },
      { id: 's-exp', x: 0, y: 0, w: 6, h: 9, minW: 4, minH: 7 },
      { id: 's-flow', x: 0, y: 9, w: 12, h: 25, minW: 7, minH: 16 },
      { id: 's-rec', x: 12, y: 9, w: 12, h: 35, minW: 6, minH: 12 },
      { id: 's-bills', x: 0, y: 34, w: 12, h: 10, minW: 6, minH: 6 } ] },
    bank: { box: '.mn-g', items: [
      { id: 'balance', x: 16, y: 0, w: 8, h: 14, minW: 5, minH: 8 },
      { id: 'bank-cats', x: 16, y: 14, w: 8, h: 30, minW: 5, minH: 12 },
      { id: 'cards', x: 0, y: 0, w: 16, h: 16, minW: 8, minH: 10 },
      { id: 'purchases', x: 0, y: 16, w: 16, h: 28, minW: 8, minH: 12 } ] },
    year: { box: '.mn-g', items: [
      { id: 'ycats', x: 12, y: 0, w: 12, h: 27, minW: 7, minH: 14 },
      { id: 'ytop', x: 0, y: 0, w: 12, h: 27, minW: 6, minH: 12 },
      { id: 'ycattx', x: 0, y: 27, w: 24, h: 19, minW: 8, minH: 10 } ] },
    subs: { box: '.mn-g', items: [
      { id: 'subs-k1', x: 16, y: 0, w: 8, h: 6, minW: 4, minH: 5 },
      { id: 'subs-k2', x: 8, y: 0, w: 8, h: 6, minW: 4, minH: 5 },
      { id: 'subs-k3', x: 0, y: 0, w: 8, h: 6, minW: 4, minH: 5 },
      { id: 'subs-list', x: 0, y: 6, w: 24, h: 38, minW: 8, minH: 12 } ] },
    ins: { box: '.mn-g', items: [
      { id: 'ins-k1', x: 16, y: 0, w: 8, h: 6, minW: 4, minH: 5 },
      { id: 'ins-k2', x: 8, y: 0, w: 8, h: 6, minW: 4, minH: 5 },
      { id: 'ins-k3', x: 0, y: 0, w: 8, h: 6, minW: 4, minH: 5 },
      { id: 'ins-list', x: 0, y: 6, w: 24, h: 12, minW: 8, minH: 8 } ] },
    pension: { ver: 2, box: '.mn-g', items: [   // version 2: layouts saved before were stored without the fund cards
      { id: 'pen-k1', x: 12, y: 0, w: 12, h: 6, minW: 5, minH: 5 },
      { id: 'pen-k2', x: 0, y: 0, w: 12, h: 6, minW: 5, minH: 5 },
      { id: 'pen-hist', x: 0, y: 30, w: 24, h: 16, minW: 8, minH: 10 } ],
      /* one item per fund card; the cards are redrawn with the data, so each is moved into its own slot after every draw */
      dyn: { box: 'pen-cards', prefix: 'pf-', pos: (i, n) => { const per = Math.min(Math.max(n, 1), 4), w = 24 / per; return window.ArnakText.side([{ x: 24 - w * (i % per + 1), y: 6 + Math.floor(i / per) * 12, w, h: 12, minW: 5, minH: 8 }])[0]; } } },   // up to four in a row, equal widths
  };
  const KEY = (pid) => 'layout.' + pid + '.v' + ((PAGES[pid] || {}).ver || 1);
  const st = {};   // pid -> { grid, wrap, homes }
  let cur = null;  // page being edited
  const redraw = () => { clearTimeout(redraw.t); redraw.t = setTimeout(() => window.dispatchEvent(new Event('resize')), 60); };
  /* fund cards: when one name doesn't fit on a line, all the cards get the room of two (cards.css) */
  const names = () => { for (const g of document.querySelectorAll('.pg-gs')) { const t = [...g.querySelectorAll('.pf-slot .mn-t1')]; if (!t.length || !t[0].offsetWidth) continue; g.classList.remove('two'); g.classList.toggle('two', t.some((e) => e.scrollWidth > e.clientWidth)); } };
  window.addEventListener('resize', names);
  function lib() {
    if (window.GridStack) return Promise.resolve();
    return new Promise((res, rej) => {
      if (!document.querySelector('link[href="lib/gridstack.css"]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'lib/gridstack.css'; document.head.append(l); }
      const old = document.querySelector('script[src="lib/gridstack.js"]');
      if (old) { old.addEventListener('load', res); old.addEventListener('error', rej); return; }
      const s = document.createElement('script'); s.src = 'lib/gridstack.js'; s.onload = res; s.onerror = rej; document.head.append(s);
    });
  }
  const more = {};
  const items = (pid) => { const a = window.ArnakFirst.layout(pid, PAGES[pid].items.map((i) => ({ ...i }))).concat(window.Arnak.items(pid)); for (const it of a) { const n = more[pid + it.id]; if (!n) continue; const low = a.find((b) => b.x === it.x && b.w === it.w && b.y === it.y + it.h); it.h += n; if (low) { low.y += n; low.h = Math.max(low.minH, low.h - n); } } return window.ArnakText.side(a); };
  const known = (pid, id) => PAGES[pid].items.some((i) => i.id === id) || !!(PAGES[pid].dyn && String(id).startsWith(PAGES[pid].dyn.prefix));
  const saved = (pid) => { const v = S().get(KEY(pid), null); return Array.isArray(v) && v.every((n) => n && (known(pid, n.id) || /^my-/.test(n.id))) ? window.ArnakText.side(v) : null; };
  /* fund cards (pension): put each drawn card into its own grid item, adding or removing items as funds come and go */
  function placeDyn(pid) {
    const o = st[pid], dy = PAGES[pid].dyn; if (!o || !dy) return;
    const box = document.getElementById(dy.box); if (!box) return;
    const cards = [...box.children]; if (!cards.length) return;
    const lay = saved(pid) || []; const seen = new Set();
    o.grid.batchUpdate();
    cards.forEach((c, i) => {
      const id = dy.prefix + (c.dataset.k || i); seen.add(id);
      let slot = o.wrap.querySelector('[gs-id="' + id + '"] .pf-slot');
      if (!slot) {
        const d = dy.pos(i, cards.length), sv = (o.lay0 || []).find((n) => n.id === id) || lay.find((n) => n.id === id) || d;
        const w = o.grid.addWidget({ id, x: sv.x, y: sv.y, w: sv.w, h: sv.h, minW: d.minW, minH: d.minH, content: '' });
        slot = document.createElement('div'); slot.className = 'pf-slot';
        w.querySelector('.grid-stack-item-content').append(slot);
      }
      slot.replaceChildren(c);
      if (!saved(pid)) { const d = dy.pos(i, cards.length); o.grid.update(slot.closest('.grid-stack-item'), { x: d.x, y: d.y, w: d.w, h: d.h }); }      // a fund came or went: spread the row again
    });
    o.wrap.querySelectorAll('.grid-stack-item[gs-id^="' + dy.prefix + '"]').forEach((el) => { if (!seen.has(el.getAttribute('gs-id'))) o.grid.removeWidget(el); });
    o.grid.batchUpdate(false); names(); redraw();
  }
  function build(pid) {
    if (st[pid] || !MQ.matches || !window.GridStack) return;
    const cfg = PAGES[pid]; const page = document.getElementById(pid); const box = page && page.querySelector(':scope > ' + cfg.box);
    if (!box) return;
    const lay = saved(pid); const homes = new Map(), stock = items(pid);
    const wrap = document.createElement('div'); wrap.className = 'pg-gs-wrap';
    const gs = document.createElement('div'); gs.className = 'grid-stack pg-gs';
    wrap.append(gs); box.before(wrap); box.classList.add('inv-moved');
    for (const it of stock) {
      const card = document.getElementById(it.id); if (!card) continue;
      homes.set(card, { parent: card.parentNode, next: card.nextSibling });
      const pos = (lay && lay.find((n) => n.id === it.id)) || it;
      const item = document.createElement('div'); item.className = 'grid-stack-item'; item.setAttribute('gs-id', it.id);
      [['x', pos.x], ['y', pos.y], ['w', pos.w], ['h', pos.h], ['min-w', it.minW], ['min-h', it.minH]].forEach(([k, v]) => item.setAttribute('gs-' + k, v));
      const inner = document.createElement('div'); inner.className = 'grid-stack-item-content';
      inner.append(card); item.append(inner); gs.append(item);
    }
    const grid = window.GridStack.init({ column: 24, cellHeight: 20, margin: 8, rtl: false, staticGrid: true, float: false, animate: true,
      draggable: { cancel: 'button,a,input,select,textarea,.mn-tbox,.sv-list,.bk-cats,svg' }, resizable: { handles: 'se,sw,e,w,s' } }, gs);
    /* only what the owner moves is saved: the grid also reports its own changes, such as making room for a card */
    grid.on('change', () => { if (cur !== pid) { redraw(); return; } S().set(KEY(pid), window.ArnakText.side(grid.save(false).map((n) => ({ id: n.id, x: n.x || 0, y: n.y, w: n.w || 1, h: n.h })))); redraw(); });
    grid.on('resizestop', redraw);
    st[pid] = { grid, wrap, homes, box, lay0: lay };   /* lay0: the saved layout as the page opened; fund cards arrive later, after the grid may have saved without them */
    if (cfg.dyn) { const db = document.getElementById(cfg.dyn.box); if (db) { st[pid].obs = new MutationObserver(() => placeDyn(pid)); st[pid].obs.observe(db, { childList: true }); placeDyn(pid); } }
    redraw();
  }
  function unbuild(pid) {
    const o = st[pid]; if (!o) return;
    if (cur === pid) end();
    if (o.obs) o.obs.disconnect();
    const dy = PAGES[pid].dyn, db = dy && document.getElementById(dy.box);
    if (db) o.wrap.querySelectorAll('.pf-slot > *').forEach((c) => db.append(c));
    o.grid.destroy(false);
    for (const [card, h] of o.homes) h.parent.insertBefore(card, h.next && h.next.parentNode === h.parent ? h.next : null);
    o.box.classList.remove('inv-moved'); o.wrap.remove(); delete st[pid]; redraw();
  }
  const ui = () => ({ bar: document.querySelector('.mn-edit-bar'), gear: document.getElementById('gear') });
  function edit(pid) {
    if (!PAGES[pid]) return;
    lib().then(() => { build(pid); const o = st[pid]; if (!o) return; end(); cur = pid;
      o.wrap.classList.add('editing'); o.grid.setStatic(false); const u = ui(); if (u.bar) u.bar.hidden = false; if (u.gear) u.gear.classList.add('on'); });
  }
  function end() {
    if (!cur) return; const o = st[cur]; cur = null;
    if (o) { o.wrap.classList.remove('editing'); o.grid.setStatic(true); }
    const u = ui(); if (u.bar) u.bar.hidden = true; if (u.gear) u.gear.classList.remove('on');
  }
  function reset(pid) {
    pid = pid || cur; if (!PAGES[pid]) return;
    lib().then(() => { build(pid); const o = st[pid]; if (!o) return; o.lay0 = null; S().set(KEY(pid), null);
      o.grid.batchUpdate();
      for (const it of items(pid)) { const el = o.wrap.querySelector('[gs-id="' + it.id + '"]'); if (el) o.grid.update(el, { x: it.x, y: it.y, w: it.w, h: it.h }); }
      const dy = PAGES[pid].dyn;
      if (dy) o.wrap.querySelectorAll('.grid-stack-item[gs-id^="' + dy.prefix + '"]').forEach((el, i, all) => { const d = dy.pos(i, all.length); o.grid.update(el, { x: d.x, y: d.y, w: d.w, h: d.h }); });
      o.grid.batchUpdate(false); redraw(); });
  }
  /* a card that needs more lines than usual gets them from the card below it; a layout the owner arranged is left as it is */
  function room(pid, id, rows) {
    if ((more[pid + id] || 0) === rows) return; more[pid + id] = rows;
    const o = st[pid]; if (!o || saved(pid)) return;
    o.grid.batchUpdate(); for (const it of items(pid)) { const el = o.wrap.querySelector('[gs-id="' + it.id + '"]'); if (el) o.grid.update(el, { x: it.x, y: it.y, w: it.w, h: it.h }); } o.grid.batchUpdate(false); redraw();
  }
  /* other cards on a page (core/first.js): laid out again */
  const again = (pid) => { if (st[pid] && cur !== pid) { unbuild(pid); build(pid); } };
  window.mnPageGrid = { again, room, has: (pid) => !!PAGES[pid], edit, end, reset, editing: () => !!cur, current: () => cur };
  const all = () => { if (MQ.matches) lib().then(() => Object.keys(PAGES).forEach(build)).catch(() => {}); else Object.keys(PAGES).forEach(unbuild); };
  MQ.addEventListener('change', all);
  if (window.ArnakState && window.ArnakState.ready) window.ArnakState.ready.then(() => {
    /* apply the copy from the cloud if it arrived late */
    for (const pid of Object.keys(st)) { const lay = saved(pid); if (!lay) continue; const o = st[pid]; o.lay0 = lay; o.grid.batchUpdate();
      lay.forEach((n) => { const el = o.wrap.querySelector('[gs-id="' + n.id + '"]'); if (el) o.grid.update(el, { x: n.x, y: n.y, w: n.w, h: n.h }); }); o.grid.batchUpdate(false); }
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', all); else all();
})();
