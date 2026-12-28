/* ---------- notifications: the bell's window on a computer, the sheet under "עוד" on the phone ----------
   What an alert is gets decided only in dash.calc('alerts') (index.html). Three separate things here:
   - read: seen. It only takes the alert out of the counter; the alert stays in the list and a late payment keeps a dot on the bell;
   - hidden: the owner pressed ×. Kept under 'dismissed', as always. A payment hidden before its date comes back once when it is late: hiding it then also keeps
     its late day (key~late~date). A payment that was already late when this started (LATE_FROM) stays hidden as the owner left it;
   - resolved: nobody presses anything. The source changed (paid, date passed, Flag OK), so the alert is no longer worked out.
   "Read" belongs to what the alert said: a payment that becomes late, or whose amount changes, is new again. */
(function () {
  'use strict';
  const M = window.MN, el = M.el, ST = window.ArnakState, $ = (id) => document.getElementById(id), SEEN = 'alertsRead', subs = [];
  const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
  const sig = (a) => a.key + '~' + hash([a.kind, a.title, a.date, a.amount].join('|'));
  const data = () => { const d = dash.data('alerts'); return d.status === 'ok' ? d.data : []; };
  const set = (k) => new Set(ST.get(k, []) || []);
  const LATE_FROM = '2026-12-22';
  /* what the owner hides is this payment, purchase or renewal, not the row it stands in today and not every later renewal: its name, date and amount.
     Several that are equal are told apart by their place among them ("2 of 3"). With one fewer, nobody can say which one went: they show again, rather than hide one that wasn't hidden */
  const own = (a) => hash((/^m/.test(a.key) ? a.sub : a.title) + '|' + a.amount) + '@' + a.date;          // what is saved of a payment or a purchase holds no name and no amount
  const base = (a) => (/^u\d+$/.test(a.key) ? 'u:' + own(a) : /^[xm]\d+$/.test(a.key) ? a.key[0] + ':' + own(a) : /^s/.test(a.key) ? a.key + '@' + a.date : a.key);
  const named = (l) => { const by = {}; for (const a of l) (by[base(a)] ??= []).push(a); return new Map(l.map((a) => { const k = base(a), i = by[k].indexOf(a) + 1, out = []; for (let n = by[k].length; n >= Math.max(i, 2); n--) out.push(k + '#' + i + '/' + n); if (i === 1) out.push(k); return [a, out]; })); };
  const lateOf = (k, a) => k + '~late~' + a.date, gone = (g, a, k) => k.some((x) => g.has(x) && (a.kind !== 'due' || !/^u\d+$/.test(a.key) || a.date < LATE_FROM || g.has(lateOf(x, a))));
  /* hidden under a row number, as until 2026.12.8: given its name once, and DONE says so. The old keys stay, for an owner who goes back, but count no more: another payment may stand in that row by then */
  const DONE = '~named', old = (g) => [...g].some((k) => /^u\d+$|^x\d+$/.test(k) || (/^s/.test(k) && !/@\d{4}-\d\d-\d\d$/.test(k)));
  /* only with the payments read: a tab that couldn't be found says nothing about them, an empty one does */
  const paid = () => { const d = dash.data('upcoming'); return d.status === 'ok' && !d.absent; }, able = (g) => dash.data('alerts').status === 'ok' && (paid() || ![...g].some((k) => /^u\d+$/.test(k)));
  const hiddenNow = () => { const g = set('dismissed'); if (!g.has(DONE)) for (const [a, k] of named(data())) { if (g.has(a.key)) g.add(k[0]); if (g.has(a.key + '~late~' + a.date)) g.add(lateOf(k[0], a)); } return g; };
  const keep = (g) => { if (old(g) && able(g)) g.add(DONE); ST.set('dismissed', [...g]); };
  /* a hidden payment without a date is forgotten once it is gone, so that the next one of that name shows */
  const settleOld = () => { if (ST.ready) ST.ready.then(() => { const g = hiddenNow(), n = g.size, on = new Set([...named(data()).values()].flat()); if (!able(g)) return; if (paid()) for (const k of [...g]) if (k.startsWith('u:') && !/^u:\w+@\d{4}-\d\d-\d\d/.test(k) && !on.has(k.split('~late~')[0])) g.delete(k); if (g.size < n || (old(g) && !g.has(DONE))) keep(g); }); };
  const list = () => { const g = hiddenNow(), l = data(), k = named(l); return l.filter((a) => !gone(g, a, k.get(a))); };
  const unread = () => { const s = set(SEEN); return list().filter((a) => !s.has(sig(a))); };
  const hidden = () => data().length - list().length, late = () => list().filter((a) => a.kind === 'due').length;
  const read = (some) => { const s = set(SEEN), n = s.size; some.forEach((a) => s.add(sig(a))); if (s.size === n) return; ST.set(SEEN, [...s].slice(-200)); changed(); };
  const hide = (a) => { const g = hiddenNow(), l = data(), m = named(l), k = (m.get(a) || m.get(l.find((x) => x.key === a.key && base(x) === base(a))) || [base(a)])[0]; g.add(k); if (a.kind === 'due') g.add(lateOf(k, a)); keep(g); changed(); };
  const restore = () => { const g = hiddenNow(); for (const [a, k] of named(data())) for (const x of [...k, a.key]) { g.delete(x); g.delete(lateOf(x, a)); } keep(g); changed(); };
  const changed = () => { dash.draw('alerts'); dash.draw('alert_count'); subs.forEach((f) => f()); };
  const hap = () => { if (window.mnHaptic) window.mnHaptic(); };
  const day = (s) => String(s || '').replace(/\d{4}-\d{2}-\d{2}/g, (d) => M.dayShort(d).replace(/ /g, '\u00a0'));

  /* one list, drawn the same way in both places. Rows are kept and updated, so focus and motion survive a redraw */
  const views = new Set();
  function view() {
    const root = el('div', 'al'), head = el('div', 'al-h'), all = el('button', 'al-all', $t('alerts.markAllAsRead')), rows = el('div', 'al-l'), foot = el('button', 'al-f');
    all.type = foot.type = 'button'; rows.setAttribute('role', 'list');
    all.onclick = () => { hap(); const f = document.activeElement === all; read(list()); if (f) focusBox(root); };
    foot.onclick = () => { hap(); const f = document.activeElement === foot; restore(); if (f) focusBox(root); };
    head.append(el('h2', null, $t('common.alerts')), all); root.append(head, rows, foot);
    root.v = { all, rows, foot, map: new Map(), fresh: true }; views.add(root); paint(root); return root;
  }
  const focusBox = (root) => { const b = root.closest('[tabindex="-1"]'); if (b) b.focus({ preventScroll: true }); };
  function make(a, root) {
    const r = el('div', 'mn-al'), hit = el('button', 'hit'), x = el('button', 'rm', '×'), tx = el('span', 'tx', a.title), say = el('span', 'al-sr');
    r.setAttribute('role', 'listitem'); hit.type = x.type = 'button'; tx.append(el('small', null, day(a.sub))); x.setAttribute('aria-label', $t('alerts.hideAlert', { name: a.title }));
    hit.append(el('i', 'dot'), say, el('span', 'ic ' + a.kind, a.kind === 'due' ? '!' : a.kind === 'warn' ? '?' : 'i'), tx, el('span', 'am n', a.amount == null ? '' : M.ils(a.amount)));
    /* one that can be settled in the app opens the place where that is done */
    const to = a.go === 'rates' && window.ArnakSettingsUI && window.ArnakSettingsUI.rates;
    hit.onclick = () => { if (to) { hap(); read([a]); to(); return; } if (!r.classList.contains('new')) return; hap(); read([a]); };
    x.onclick = () => { hap(); const next = r.nextElementSibling || r.previousElementSibling, f = document.activeElement === x; hide(a); if (f) { const n = next && next.isConnected && next.querySelector('.rm'); if (n) n.focus({ preventScroll: true }); else focusBox(root); } };
    r.append(hit, x); return r;
  }
  function paint(root) {
    const v = root.v, d = dash.data('alerts'), now = list(), seen = set(SEEN), keys = new Set(now.map(sig)), move = window.mnMove, live = !v.fresh && !!root.offsetParent;
    const note = d.status === 'loading' ? $t('common.loading') : d.status === 'error' ? null : !now.length ? (hidden() ? $t('alerts.allAlertsAreHidden') : $t('alerts.allGoodNoUnusualPurchases')) : '';
    for (const [k, r] of v.map) if (!keys.has(k)) { v.map.delete(k); r.inert = true; if (live && move) move.fold(r, false, () => r.remove()); else r.remove(); }
    let at = null;
    for (const a of now) {
      const k = sig(a), is = !seen.has(k); let r = v.map.get(k); const born = !r; if (born) v.map.set(k, r = make(a, root));
      const should = at ? at.nextElementSibling : v.rows.firstElementChild; if (r !== should && (born || !follows(at, r))) { if (at) at.after(r); else v.rows.prepend(r); }
      if (born && live && move) move.fold(r, true);
      r.classList.toggle('new', is); const h = r.firstChild; h.setAttribute('aria-disabled', String(!is && !a.go)); h.querySelector('.al-sr').textContent = is ? $t('alerts.unread') : ''; at = r;
    }
    if (v.note) v.note.remove(); v.note = null;
    if (note === null) { v.note = el('div', 'al-e'); M.failed(v.note, $t('alerts.yourAlerts')); } else if (note) { v.note = el('div', 'al-e'); if (d.status !== 'loading') v.note.append(bellIcon()); v.note.append(el('p', null, note)); }
    if (v.note) v.rows.after(v.note);
    v.all.classList.toggle('off', !unread().length); v.all.disabled = !unread().length;
    const n = hidden(); v.foot.hidden = !n; v.foot.textContent = $t('alerts.showHiddenAlerts', { n }); if (d.status === 'ok') v.fresh = false;
  }
  /* rows on their way out may still stand between two rows that are already in order */
  const follows = (a, b) => { let n = a ? a.nextElementSibling : b.parentElement && b.parentElement.firstElementChild; while (n && n.inert) n = n.nextElementSibling; return n === b; };
  const bellIcon = () => { const s = document.querySelector('#bell svg'), b = el('span', 'al-bell'); if (s) b.append(s.cloneNode(true)); return b; };

  /* the window beside the bell. A class turns it on and off and CSS moves it, so it can turn around halfway */
  const bell = $('bell'), box = $('alerts'); let on = false, timer = 0, from = null;
  box.append(view()); const mine = box.lastChild;
  const gap = 12;
  function place() {
    if (box.hidden) return; const f = from && from.getClientRects().length ? from.getBoundingClientRect() : { left: innerWidth / 2, right: innerWidth / 2, bottom: gap, width: 0 };
    const w = box.offsetWidth, vw = document.documentElement.clientWidth, top = f.bottom + 10, left = Math.max(gap, Math.min(f.right - w, vw - gap - w)), p = box.offsetParent, b = p && getComputedStyle(p).position !== 'static' ? p.getBoundingClientRect() : { left: -scrollX, top: -scrollY };
    box.style.left = left - b.left + 'px'; box.style.top = top - b.top + 'px'; box.style.maxHeight = Math.max(200, Math.min(460, innerHeight - Math.max(top, 0) - gap)) + 'px';
    box.style.transformOrigin = Math.max(16, Math.min(w - 16, f.left + f.width / 2 - left)) + 'px 0px';
  }
  function open(anchor, quick, focus) {
    clearTimeout(timer); from = anchor || bell; if (on) return; on = true; from.setAttribute('aria-expanded', 'true');
    box.classList.toggle('quick', !!quick);
    if (box.hidden) { box.hidden = false; box.classList.add('pre'); paint(mine); mine.querySelector('.al-l').scrollTop = 0; place(); box.getBoundingClientRect(); box.classList.remove('pre'); } else place();
    box.classList.add('on'); if (focus) box.focus({ preventScroll: true });
  }
  function close(quick, back) {
    if (!on) return; on = false; from.setAttribute('aria-expanded', 'false'); box.classList.toggle('quick', !!quick); box.classList.remove('on');
    if (back && box.contains(document.activeElement)) from.focus({ preventScroll: true });
    clearTimeout(timer); const end = () => { if (!on) box.hidden = true; }; if (quick || matchMedia('(prefers-reduced-motion: reduce)').matches) end(); else timer = setTimeout(end, 150);
  }
  /* from the keyboard (or the assistant) it opens at once, without motion */
  const toggle = (e, a) => { const quick = !e || e.detail === 0; if (on) close(quick, true); else open(a, quick, !!e && e.isTrusted); };
  bell.addEventListener('click', (e) => toggle(e, bell));
  document.addEventListener('click', (e) => { if (!on) return; const p = e.composedPath(); if (!p.includes(box) && !p.includes(from)) close(false); }, true);
  document.addEventListener('keydown', (e) => { if (on && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true, true); } }, true);
  box.addEventListener('focusout', (e) => { const t = e.relatedTarget; if (on && t && !box.contains(t) && !from.contains(t)) close(true); });
  addEventListener('resize', place); matchMedia('(max-width:640px)').addEventListener('change', () => close(true));

  dash.draw('alerts', () => { settleOld(); for (const r of views) if (r === mine || r.isConnected) paint(r); else views.delete(r); });
  dash.draw('alert_count', (e) => { const n = unread().length, l = late(); e.textContent = n ? String(n) : ''; bell.classList.toggle('late', !n && !!l); bell.setAttribute('aria-label', $t('alerts.alerts', { n: (n ? $t('alerts.unread2', { n }) : ''), x: (l ? $t('alerts.overdue', { x: l }) : '') })); });
  ST.onChange(changed);
  window.ArnakAlerts = { list, unread, hidden, late, read, hide, restore, view, toggle, onChange: (f) => subs.push(f) };
})();
