/* ---------- navigation (listener only: sets hidden and class) ---------- */
(function () {
  for (const m of [...window.ArnakModules.LIST, { id: 'explore', name: $t('explore.menu'), own: true }]) if (m.own) { const p = document.createElement('section'), b = document.createElement('div'); p.className = 'mn-page'; p.id = m.id; p.hidden = true; p.setAttribute('aria-label', m.name); b.className = 'my-page'; p.append(b); document.querySelector('.mn-main').append(p); }
  function go(id) {
    if (!window.ArnakModules.active(id)) id = 'summary';
    document.querySelectorAll('.mn-page').forEach((s) => { s.hidden = s.id !== id; });
    document.querySelectorAll('#sum-pick').forEach((p) => { p.hidden = id !== 'summary'; });
    document.querySelectorAll('.mn-nav').forEach((b) => { b.classList.toggle('on', b.dataset.go === id); b.setAttribute('aria-current', b.dataset.go === id ? 'page' : 'false'); });
    try { dash.setLink(id); } catch (e) {}
    if (window.innerWidth <= 640) { const m = document.querySelector('.mn'); if (m) m.scrollIntoView({ block: 'start' }); }
    document.dispatchEvent(new CustomEvent('mn:go', { detail: id }));
  }
  document.querySelectorAll('.mn-nav').forEach((b) => b.addEventListener('click', () => go(b.dataset.go)));
  document.querySelectorAll('#s-all').forEach((b) => b.addEventListener('click', () => go('bank')));
  /* phone tab bar: liquid glass lens (spring slide, lifts while pressed, drag across tabs to switch) */
  (() => {
    const bar = document.querySelector('.mn-side'); if (!bar) return;
    const phone = matchMedia('(max-width:640px)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
    const lens = document.createElement('div'); lens.className = 'mn-lens'; lens.setAttribute('aria-hidden', 'true'); bar.prepend(lens);
    const tabs = () => [...bar.querySelectorAll('.mn-nav')].filter((t) => t.offsetWidth > 0);
    const P = { x: 0, vx: 0, tx: 0, lift: 0, vl: 0, tl: 0, w: 0, drag: false, ready: false };
    let raf = 0, last = 0;
    const centers = () => { const b = bar.getBoundingClientRect(); return tabs().map((t) => { const r = t.getBoundingClientRect(); return r.left - b.left + r.width / 2; }); };
    const slotW = () => { const t = tabs()[0]; return t ? t.getBoundingClientRect().width : 0; };
    const paint = () => {
      const k = Math.max(0, Math.min(1, P.lift)), sp = calm.matches ? 0 : Math.min(1, Math.abs(P.vx) / 1150);
      const sx = (1 + 0.18 * k) * (1 + sp * 0.28 * k), sy = (1 + 0.16 * k) * (1 - sp * 0.12 * k);
      lens.style.width = P.w + 'px';
      lens.style.transform = 'translate3d(' + (P.x - P.w / 2).toFixed(2) + 'px,0,0) scale(' + sx.toFixed(3) + ',' + sy.toFixed(3) + ')';
      lens.style.setProperty('--lift', k.toFixed(3));
    };
    const loop = (now) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - (last || now)) / 1000)); last = now;
      const ks = P.drag ? 540 : 280, kd = P.drag ? 31 : 20.5;
      P.vx += ((P.tx - P.x) * ks - P.vx * kd) * dt; P.x += P.vx * dt;
      const ls = P.tl > P.lift ? 420 : 280, ld = P.tl > P.lift ? 23 : 22;
      P.vl += ((P.tl - P.lift) * ls - P.vl * ld) * dt; P.lift = Math.max(0, P.lift + P.vl * dt);
      paint();
      if (!P.drag && Math.abs(P.tx - P.x) < 0.06 && Math.abs(P.vx) < 0.35 && Math.abs(P.tl - P.lift) < 0.002 && Math.abs(P.vl) < 0.015) { P.x = P.tx; P.vx = 0; P.lift = P.tl; P.vl = 0; paint(); raf = 0; return; }
      raf = requestAnimationFrame(loop);
    };
    const kick = () => { if (calm.matches) { P.x = P.tx; P.lift = P.drag ? 0 : P.tl; P.vx = 0; paint(); return; } if (!raf) { last = 0; raf = requestAnimationFrame(loop); } };
    const toActive = (instant) => {
      if (!phone.matches) return;
      const i = tabs().findIndex((t) => t.classList.contains('on')); const c = centers()[i]; if (c == null) return;
      P.w = slotW(); P.tx = c;
      if (instant || !P.ready) { P.x = c; P.vx = 0; P.ready = true; paint(); } else kick();
    };
    const nearest = (x) => { const cs = centers(); let best = 0; cs.forEach((c, i) => { if (Math.abs(c - x) < Math.abs(cs[best] - x)) best = i; }); return best; };
    let g = null, lifted = 0;
    bar.addEventListener('pointerdown', (e) => {
      if (!phone.matches) return;
      const b = bar.getBoundingClientRect(), cs = centers(), i = nearest(e.clientX - b.left);
      g = { x0: e.clientX, start: cs[i], moved: false, id: e.pointerId };
      P.drag = true; P.tl = calm.matches ? 0 : 1; P.tx = cs[i]; clearTimeout(lifted); kick();
    });
    bar.addEventListener('pointermove', (e) => {
      if (!g || e.pointerId !== g.id) return;
      const dx = e.clientX - g.x0; if (!g.moved && Math.abs(dx) <= 3) return;
      if (!g.moved) { g.moved = true; try { bar.setPointerCapture(e.pointerId); } catch (err) {} }
      const cs = centers(), lo = Math.min(...cs), hi = Math.max(...cs); let x = g.start + dx;
      if (x < lo) x = lo - 14 * (1 - Math.exp(-(lo - x) / 42)); else if (x > hi) x = hi + 14 * (1 - Math.exp(-(x - hi) / 42));
      P.tx = x; kick();
    });
    const up = (e) => {
      if (!g) return; const moved = g.moved; g = null; P.drag = false;
      if (moved) { const i = nearest(P.tx + P.vx * 0.03); const t = tabs()[i]; P.tl = 0; if (t) t.click(); toActive(); }
      else { lifted = setTimeout(() => { P.tl = 0; kick(); }, 210); }
      kick();
    };
    bar.addEventListener('pointerup', up); bar.addEventListener('pointercancel', up);
    document.addEventListener('mn:go', () => toActive());
    window.addEventListener('resize', () => toActive(true));
    if (phone.addEventListener) phone.addEventListener('change', () => { P.ready = false; toActive(true); });
    requestAnimationFrame(() => toActive(true));
  })();

  // desktop: size the app to the window so the page itself never scrolls (listener only sets class and style)
  const mnEl = document.querySelector('.mn');
  const fit = () => {
    if (!mnEl) return;
    const on = window.innerWidth > 860;
    mnEl.classList.toggle('fit', on);
    mnEl.style.height = on ? Math.max(560, window.innerHeight - (mnEl.getBoundingClientRect().top + window.scrollY)) + 'px' : '';
  };
  window.addEventListener('resize', fit); fit();
  const h = (location.hash || '').replace('#', '');
  if (window.ArnakModules.active(h)) go(h);
  window.MN_VIEW = { cash: 'saving', buyMonth: null, card: null, trips: true, cat: null, bankCat: null, range: window.ArnakSettings.get('inv.range'), split: 'value', af: matchMedia('(max-width:860px)').matches ? 'all' : 'port' };
  matchMedia('(max-width:860px)').addEventListener('change', (q) => { window.MN_VIEW.af = q.matches ? (document.querySelector('[data-af].on') || {}).getAttribute?.('data-af') || 'all' : 'port'; dash.draw('assets_rows'); });
  const seg = (attr, key, draws) => document.querySelectorAll('[' + attr + ']').forEach((b) => b.addEventListener('click', () => {
    window.MN_VIEW[key] = b.getAttribute(attr);
    document.querySelectorAll('[' + attr + ']').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', String(x === b)); });
    draws.forEach((n) => dash.draw(n));
  }));
  seg('data-split', 'split', ['split']); seg('data-af', 'af', ['assets_rows']);
  const fl = document.getElementById('full-list');
  if (fl) fl.addEventListener('click', () => { const a = document.getElementById('assets'); if (a) a.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  const pl = document.querySelector('#portfolio .mn-pl');
  if (pl && window.ResizeObserver) { let lw = 0, lh = 0; new ResizeObserver((es) => { const r = es[0].contentRect; if (Math.abs(r.width - lw) > 2 || Math.abs(r.height - lh) > 2) { lw = r.width; lh = r.height; dash.draw('pf_chart'); } }).observe(pl); }
  const ph = document.querySelector('#pen-hist .ph-chart');
  if (ph && window.ResizeObserver) { let pw = 0, phh = 0; new ResizeObserver((es) => { const r = es[0].contentRect; if (Math.abs(r.width - pw) > 2 || Math.abs(r.height - phh) > 2) { pw = r.width; phh = r.height; dash.draw('ph_chart'); } }).observe(ph); }
  /* motion helpers: reveal/conceal with transform+opacity (or height for lists), interruptible */
  window.mnMove = (() => {
    const EASE = 'cubic-bezier(0.23, 1, 0.32, 1)';
    const calm = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const stop = (el) => { if (el._mv) { el._mv.onfinish = null; el._mv.cancel(); el._mv = null; } };
    const run = (el, frames, ms, done) => {
      stop(el); if (!el.animate) { done && done(); return; }
      const a = el.animate(frames, { duration: ms, easing: EASE }); el._mv = a;
      a.onfinish = () => { el._mv = null; done && done(); };
    };
    const drop = (el, show, done) => run(el, calm() ? [{ opacity: show ? 0 : 1 }, { opacity: show ? 1 : 0 }]
      : show ? [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }] : [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-6px)' }], show ? 200 : 150, done);
    const fold = (el, show, done) => {
      const cs = getComputedStyle(el), px = (v) => parseFloat(v) || 0;
      const pt = px(cs.paddingTop), pb = px(cs.paddingBottom), mb = px(cs.marginBottom), mh = px(cs.maxHeight) || Infinity;
      const box = el.getBoundingClientRect().height, inner = cs.boxSizing === 'border-box' ? box : box - pt - pb - px(cs.borderTopWidth) - px(cs.borderBottomWidth);
      const h = Math.min(inner, mh), ov = el.style.overflow; el.style.overflow = 'hidden';
      const end = () => { el.style.overflow = ov; done && done(); };
      if (calm()) return run(el, [{ opacity: show ? 0 : 1 }, { opacity: show ? 1 : 0 }], 150, end);
      const shut = { height: '0px', paddingTop: '0px', paddingBottom: '0px', marginBottom: '0px', opacity: 0 };
      const open = { height: h + 'px', paddingTop: pt + 'px', paddingBottom: pb + 'px', marginBottom: mb + 'px', opacity: 1 };
      run(el, show ? [shut, open] : [open, shut], show ? 220 : 160, end);
    };
    return { drop, fold, stop };
  })();
  const yt = document.getElementById('y-trips');
  if (yt) yt.addEventListener('click', () => { window.MN_VIEW.trips = !window.MN_VIEW.trips; window.MN_VIEW.cat = null; yt.setAttribute('aria-pressed', String(window.MN_VIEW.trips)); dash.draw('y_pie'); dash.draw('y_top'); dash.draw('y_trip_label'); dash.draw('y_cat_title'); dash.draw('y_cat_sum'); dash.draw('y_cat_rows'); });
  document.querySelectorAll('[data-cash]').forEach((b) => b.addEventListener('click', () => {
    window.MN_VIEW.cash = b.dataset.cash;
    document.querySelectorAll('[data-cash]').forEach((x) => x.classList.toggle('on', x === b));
    dash.draw('cash_chart'); dash.draw('cash_total'); dash.draw('cash_caption'); dash.draw('cash_hint');
  }));
  const sh = document.getElementById('hsheet'); let lastFocus = null;
  const lock = (on) => { document.documentElement.classList.toggle('mn-locked', on); document.body.classList.toggle('mn-locked', on); };
  /* the windows on top of the page (details, performance). CSS moves them, so opening again halfway turns the same movement around. quick = from the keyboard: gone at once */
  window.mnSheet = {
    show(w) { clearTimeout(w._shut); w.classList.remove('closing'); w.hidden = false; },
    hide(w, quick) {
      const end = () => { clearTimeout(w._shut); w.hidden = true; w.classList.remove('closing'); };
      if (quick || matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('mn-calm')) { end(); return; }
      w.classList.add('closing'); w._shut = setTimeout(end, innerWidth < 700 ? 250 : 210);
    },
  };
  window.mnOpen = (key) => {
    lastFocus = document.activeElement; window.MN_VIEW.sheet = key; window.MN_VIEW.hsRange = window.MN_VIEW.hsRange || {};
    window.mnSheet.show(sh); lock(true); dash.draw('hsheet');
    const sc = document.getElementById('hs-scroll'); if (sc) sc.scrollTop = 0;
    const x = sh.querySelector('.mn-sheet-x'); if (x) x.focus();
  };
  const close = (quick) => {
    if (sh.hidden || (sh.classList.contains('closing') && !quick)) return; if (sh.classList.contains('closing')) { window.mnSheet.hide(sh, true); return; }
    lock(false); window.MN_VIEW.sheet = null; if (lastFocus && lastFocus.focus) lastFocus.focus();
    window.mnSheet.hide(sh, quick);
  };
  sh.querySelectorAll('[data-close]').forEach((c) => c.addEventListener('click', () => close(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(true); });
  const rb = document.getElementById('refresh-prices');
  if (rb) rb.addEventListener('click', () => { dash.refresh('live_prices'); dash.refresh('investments'); });
})();
