/* ---------- the menu editors: ArnakNav.desk(box) and ArnakNav.phone(box) fill any container ---------- */
(function () {
  'use strict';
  const N = window.ArnakModules, el = window.MN.el, name = (id) => N.get(id).name, hap = () => { if (window.M3KIT) window.M3KIT.hap(); };
  const icon = (id) => { const i = el('span', 'ic'); i.append(document.querySelector('#nav-' + id + ' svg').cloneNode(true)); return i; };
  const live = el('div', 'nv-live'); live.setAttribute('aria-live', 'polite'); document.querySelector('.mn').append(live); const say = (t) => { live.textContent = t; };
  const leave = (id) => { const p = document.getElementById(id); if (p && !p.hidden) document.getElementById('nav-' + N.HOME).click(); };
  const btn = (c, label, fn, k) => { const b = el('button', c); b.type = 'button'; b.setAttribute('aria-label', label); if (k) b.dataset.k = k; b.onclick = fn; return b; };
  const handle = (id) => btn('nv-h', $t('menu.moveUseTheUpAnd', { name: name(id) }), null, 'h-' + id);
  const toggle = (id, on, fn) => { const b = btn('nv-sw' + (on ? ' on' : ''), $t('menu.show', { name: name(id) }), fn, 'sw-' + id); b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(on)); return b; };
  const resetRow = (label, fn) => { const b = el('button', 'nv-reset', label); b.type = 'button'; b.dataset.k = 'reset'; b.onclick = fn; return b; };
  /* after a reset, in the same place: what happened, and the way back */
  const undoRow = (text, fn) => { const w = el('div', 'nv-done'), b = el('button', 'nv-undo', $t('menu.cancel')); w.setAttribute('role', 'status'); b.type = 'button'; b.dataset.k = 'reset'; b.onclick = fn; w.append(el('span', '', text), b); return w; };
  /* the menu as it began: for someone who chose what to track, the pages of that. The others stay hidden */
  const saved = (k) => window.ArnakState.get('nav.' + k, null), first = (k) => { const F = window.ArnakFirst; if (window.__TOUR || !F || !F.on() || !F.track().length) return null; return window.ArnakSetup.menus(F.track())['nav.' + k]; }, changed = (k) => { const v = saved(k), f = first(k), flat = (x) => JSON.stringify(N.resolve(N.LIST, { [k]: x, on: window.ArnakState.get('nav.on') })[k]); return !!v && (!f || flat(v) !== flat(f)); };
  /* repaint without losing the focused control or the place in the list */
  const keep = (box, paint) => { const a = document.activeElement, k = a && box.contains(a) && a.dataset.k, s = box.closest('.st-body'), y = s && s.scrollTop; paint(); if (s) s.scrollTop = y; const n = k && box.querySelector('[data-k="' + k + '"]'); if (n) n.focus({ preventScroll: true }); };
  const mid = (x) => { const q = x.getBoundingClientRect(); return q.top + q.height / 2; };

  /* one dragged row: follows the pointer, and the list scrolls along near its edges. move(y) → how much the row's own place shifted */
  function track(hd, rw, { start, move, drop }) {
    hd.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });      // a drag down is not the sheet's swipe to close
    hd.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); let y0 = e.clientY, last = null, raf = 0; const box = rw.closest('.st-body'); rw.classList.add('drag'); if (start) start();
      const put = () => { rw.style.transform = 'translateY(' + (last.clientY - y0) + 'px)'; };
      const glide = () => { raf = 0; if (!last || !box) return; const r = box.getBoundingClientRect(), d = last.clientY < r.top + 36 ? -7 : last.clientY > r.bottom - 36 ? 7 : 0, was = box.scrollTop; if (!d) return; box.scrollTop += d; if (box.scrollTop !== was) { y0 -= box.scrollTop - was; mv(last); } };
      const mv = (ev) => { last = ev; if (!raf) raf = requestAnimationFrame(glide); put(); for (let d; (d = move(mid(rw)));) { y0 += d; put(); } };
      const up = (ev) => { last = null; cancelAnimationFrame(raf); removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); const at = mid(rw); rw.classList.remove('drag'); rw.style.transform = ''; drop(at, ev.type === 'pointercancel'); };
      addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up); });
  }
  /* rows that change places inside one list. out(y) = the row was carried out of the list */
  function sortable(list, done, out) {
    const rows = () => [...list.children].filter((x) => x.dataset.id), end = () => done(rows().map((x) => x.dataset.id));
    list.querySelectorAll('.nv-h').forEach((hd) => { const rw = hd.closest('[data-id]'); let was = 0;
      hd.addEventListener('keydown', (e) => { const r = rows(), i = r.indexOf(rw), j = e.key === 'ArrowUp' ? i - 1 : e.key === 'ArrowDown' ? i + 1 : -1; if (j < 0 || j >= r.length) return; e.preventDefault(); if (j < i) list.insertBefore(rw, r[j]); else r[j].after(rw); hd.focus(); say($t('menu.position', { name: name(rw.dataset.id), x: (j + 1) })); end(); });
      track(hd, rw, { start: () => { was = rows().indexOf(rw); }, move: (y) => { if (out) out(rw.dataset.id, y, false); const p = rw.previousElementSibling, n = rw.nextElementSibling, a = rw.offsetTop; if (p && p.dataset.id && y < mid(p)) list.insertBefore(rw, p); else if (n && n.dataset.id && y > mid(n)) n.after(rw); else return 0; return rw.offsetTop - a; },
        drop: (y, off) => { if (!off && out && out(rw.dataset.id, y, true)) return; if (rows().indexOf(rw) !== was) end(); } }); });
  }

  /* computer: one list, a switch per page */
  function desk(box) {
    let was = null;
    const paint = () => { const s = N.state(), l = el('div', 'nv-list');
      for (const id of s.desk.order) { const r = el('div', 'nv-row'); r.dataset.id = id; l.append(r); if (id === '|') { r.classList.add('sep'); r.append($t('menu.recurring')); continue; }
        const off = s.desk.hidden.includes(id); r.classList.toggle('off', off); r.append(handle(id), icon(id), el('span', 'nm', name(id)));
        if (id !== N.HOME) r.append(toggle(id, !off, () => { was = null; const q = N.state().desk; if (!off) leave(id); N.save('desk', { order: q.order, hidden: off ? q.hidden.filter((x) => x !== id) : q.hidden.concat(id) }); keep(box, paint); })); }
      const end = el('div'), tail = () => end.replaceChildren(was ? undoRow($t('menu.theMenuWasReset'), () => { const w = was; was = null; N.save('desk', w); keep(box, paint); }) : changed('desk') ? resetRow($t('menu.resetMenu'), () => { was = saved('desk'); N.save('desk', first('desk')); keep(box, paint); }) : '');
      tail(); box.replaceChildren(l, end); sortable(l, (o) => { was = null; N.save('desk', { order: o, hidden: N.state().desk.hidden }); tail(); }); };
    paint();
  }

  /* phone: favorites = the bar at the bottom; everything else waits in "עוד" */
  function phone(box) {
    let pick = null, fresh = null, was = null;
    const save = (tabs, hidden) => { hap(); was = null; const q = N.state().phone; N.save('phone', { tabs: tabs || q.tabs, hidden: (hidden || q.hidden).filter((x) => !(tabs || q.tabs).includes(x)) }); };
    const swap = (old, id) => { fresh = id; pick = null; save(N.state().phone.tabs.map((x) => (x === old ? id : x))); say($t('menu.replaced', { name: name(id), name2: name(old) })); paint(); };
    const add = (id, at) => { const T = N.state().phone.tabs; if (T.length >= N.MAX) { pick = id; hap(); paint(); const p = box.closest('.st-body'); if (p) p.scrollTo({ top: 0 }); const b = box.querySelector('.nv-prow.pick'); if (b) b.focus({ preventScroll: true }); return; } const t = T.slice(); t.splice(at ?? t.length, 0, id); fresh = id; save(t); say($t('menu.addedToFavorites', { name: name(id) })); paint(); };
    const drop = (id) => { const T = N.state().phone.tabs; if (T.length <= N.MIN) return; save(T.filter((x) => x !== id)); say($t('menu.removedFromFavorites', { name: name(id) })); paint(); };
    const head = (t, sub) => { const h = el('div', 'nv-ph'); h.append(el('h3', '', t)); if (sub) h.append(sub); return h; };
    function paint() {
      const s = N.state().phone, T = s.tabs, rest = s.more.concat(s.hidden), fav = el('div', 'm3-grp nv-fav'), more = el('div', 'm3-grp nv-rest');
      const row = (id, tag) => { const r = el(tag || 'div', 'nv-prow' + (id === fresh ? ' fresh' : '')); r.dataset.id = id; return r; };
      box.style.minHeight = '';
      if (pick) {
        const tall = box.offsetHeight; box.style.minHeight = tall + 'px';
        const x = el('button', 'nv-cancel', $t('menu.cancel')); x.type = 'button'; x.onclick = () => { pick = null; hap(); paint(); };
        for (const id of T) { const r = row(id, 'button'); r.type = 'button'; r.classList.add('pick'); r.setAttribute('aria-label', $t('menu.replaceWith', { name: name(id), name2: name(pick) })); r.append(icon(id), el('span', 'nm', name(id)), el('span', 'nv-swap', $t('menu.swap'))); r.onclick = () => swap(id, pick); fav.append(r); }
        const w = el('div', 'nv-ask'); w.append(icon(pick), el('span', 'nm', $t('menu.replaceWhichOneWith', { name: name(pick) })), x); box.replaceChildren(head($t('menu.favorites')), w, fav); return;
      }
      for (const id of T) { const r = row(id), m = btn('nv-pm', $t('menu.removeFromFavorites', { name: name(id) }), () => drop(id)); m.disabled = T.length <= N.MIN; r.append(m, icon(id), el('span', 'nm', name(id)), handle(id)); fav.append(r); }
      if (T.length < N.MAX) fav.append(el('div', 'nv-free', $t('menu.emptySlot')));
      for (const id of rest) { const off = s.hidden.includes(id), r = row(id), e = btn('nv-eye' + (off ? ' off' : ''), $t('menu.showUnderMore', { name: name(id) }), () => { hap(); save(null, off ? s.hidden.filter((x) => x !== id) : s.hidden.concat(id)); keep(box, paint); }, 'eye-' + id); e.setAttribute('role', 'switch'); e.setAttribute('aria-checked', String(!off)); e.innerHTML = N.EYE; r.classList.toggle('off', off); r.append(btn('nv-pm add', $t('menu.addToFavorites', { name: name(id) }), () => add(id)), icon(id), el('span', 'nm', name(id)), e, handle(id)); more.append(r); }
      box.replaceChildren(head($t('menu.favorites'), el('span', 'nv-n', $t('menu.of', { n: T.length, n2: N.MAX }))), fav, ...(rest.length ? [head($t('menu.morePages')), more] : []), was ? undoRow($t('menu.theTabBarAndPages'), () => { const w = was; was = null; N.save('phone', w); hap(); keep(box, paint); }) : changed('phone') ? resetRow($t('menu.resetTabBarAndPages'), () => { was = saved('phone'); N.save('phone', first('phone')); hap(); fresh = null; keep(box, paint); }) : ''); fresh = null;
      const over = (y) => y > more.getBoundingClientRect().top && rest.length > 0;
      sortable(fav, (o) => { hap(); save(o); }, (id, y, end) => { const o = over(y) && T.length > N.MIN; more.classList.toggle('into', o && !end); if (end && o) drop(id); return end && o; });
      /* a page carried up: onto a favorite = takes its place when the bar is full, otherwise joins there */
      more.querySelectorAll('.nv-h').forEach((hd) => { const rw = hd.closest('[data-id]'), id = rw.dataset.id, F = () => [...fav.children].filter((x) => x.dataset.id), hit = (y) => { const r = fav.getBoundingClientRect(); return y < r.top - 30 || y > r.bottom ? null : F().reduce((a, x) => (!a || Math.abs(mid(x) - y) < Math.abs(mid(a) - y) ? x : a), null); };
        hd.onkeydown = (e) => { if (e.key === 'ArrowUp') { e.preventDefault(); add(id); } };
        track(hd, rw, { move: (y) => { const h = hit(y), full = T.length >= N.MAX; F().forEach((x) => x.classList.toggle('into', full && x === h)); fav.classList.toggle('into', !full && !!h); return 0; },
          drop: (y, off) => { const h = off ? null : hit(y); if (h && T.length >= N.MAX) swap(h.dataset.id, id); else if (h) add(id, F().indexOf(h) + (y > mid(h) ? 1 : 0)); else { F().forEach((x) => x.classList.remove('into')); fav.classList.remove('into'); } } }); });
    }
    paint();
  }
  window.ArnakNav = { desk, phone, resetRow, undoRow };
})();
