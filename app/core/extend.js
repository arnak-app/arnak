/* ---------- Arnak.card / Arnak.page: the owner's own cards and pages ----------
   Called from personal/extra.js only. An own card can be moved and resized like the others and shows on the phone too.
   Its id starts with 'my-', so an upgrade never meets a stock card with the same name. A mistake in one of them never stops the app. */
(function () {
  'use strict';
  const CARDS = {}, PAGES = {}, safe = (what, f) => { try { return f(); } catch (e) { console.warn('[arnak personal] ' + what, e); return null; } };
  const paint = (c, box) => safe(c.id, () => { const at = box.querySelector('.my-body'); at.replaceChildren(); c.draw(at, window.MN, (id) => window.dash.data(id)); });
  function make(c) {
    const el = window.MN.el, box = el('section', 'mn-card my-card'); if (c.title) { const t = el('div', 'mn-ct', c.title); t.style.color = 'var(--fg)'; box.append(t); }
    box.append(el('div', 'my-body')); return box;
  }
  window.Arnak = {
    /* { id: 'my-…', page, title, draw(box, M, data), w, h }  w: of 24 columns, h: rows of 20px */
    card(c) {
      if (!/^my-[a-z0-9-]+$/.test(c.id || '') || typeof c.draw !== 'function') { console.warn('[arnak personal] a card needs an id that starts with my- and a draw function', c); return; }
      const page = document.getElementById(c.page || 'summary'), home = page && page.querySelector('.mn-g4,.inv-main,.mn-g'); if (!home || document.getElementById(c.id)) return;
      const box = make(c); box.id = c.id; box.classList.add('c6'); home.append(box);
      (CARDS[page.id] = CARDS[page.id] || []).push({ ...c, page: page.id, item: { id: c.id, sel: '#' + c.id, x: 0, y: 200, w: c.w || 12, h: c.h || 10, minW: 4, minH: 5 } });
      window.dash.onData(() => { if (box.offsetWidth) paint(c, box); }); document.addEventListener('mn:go', () => paint(c, box));
    },
    /* what fills a page listed in settings.js (pages: [{ id: 'my-…', name, icon }]): draw(box, M, data) */
    page(id, draw) { const p = document.getElementById(id); if (!p || !/^(my-|x-|explore$)/.test(id)) return; const box = p.querySelector('.my-page'); PAGES[id] = draw; const go = () => { if (!p.hidden) safe(id, () => { box.replaceChildren(); draw(box, window.MN, (x) => window.dash.data(x)); }); }; window.dash.onData(go); document.addEventListener('mn:go', go); },
    items: (page) => (CARDS[page] || []).map((c) => ({ ...c.item })),
    /* the phone: a page of the owner's own, or own cards under a stock page */
    phone(id) {
      const f = document.createDocumentFragment(); if (PAGES[id]) { const b = window.MN.el('div', 'my-page'); safe(id, () => PAGES[id](b, window.MN, (x) => window.dash.data(x))); f.append(b); return f; }
      for (const c of CARDS[id] || []) { const b = make(c); paint(c, b); f.append(b); } return f;
    },
    own: (id) => id in PAGES,
  };
})();

/* ---------- hidden amounts on the owner's own pages ----------
   The eye hides amounts everywhere. On stock screens each amount is marked by hand; code an owner's AI wrote can't be trusted to do that. So everything of the owner's own
   (a page, a card, or any element whose id or class starts with 'my-', wherever and whenever it is added) is watched, and each text with a digit in it gets data-amount: cards.css blurs it.
   An observer is told before the screen is painted, so nothing shows for a moment. Too much hidden is fine, too little isn't. Class my-open: this is never an amount, such as a date on an axis. */
(function () {
  'use strict';
  const OWN = '.my-page,.my-card,[id^="my-"],[class^="my-"],[class*=" my-"]', H = document.documentElement, on = () => H.classList.contains('mn-privacy'), digit = /\p{Nd}/u;
  /* a heading may name a year or a small number: "last 12 months", "2027" */
  const plain = (t) => !/[%\p{Sc}]/u.test(t) && !(t.match(/[\p{Nd}.,]*\p{Nd}/gu) || []).some((n) => !/^(\d{1,2}|(19|20)\d\d)$/.test(n));
  const amount = (e) => { const t = [...e.childNodes].map((n) => (n.nodeType === 3 ? n.data : '')).join(' '); return digit.test(t) && !e.closest('.my-open') && !(e.closest('.mn-ct,h1,h2,h3,h4,h5,h6') && plain(t)); };
  const mark = (e) => { if (amount(e) !== e.hasAttribute('data-amount')) e.toggleAttribute('data-amount'); };
  /* the browser's own tooltips can't be blurred: their text is put away while amounts are hidden */
  const kept = new Map(), isTip = (e) => e.localName === 'title' && !!e.ownerSVGElement;
  function tip(e) {
    if (!on()) return;
    if (isTip(e)) { if (digit.test(e.textContent)) { kept.set(e, e.textContent); e.textContent = ''; } } else if (digit.test(e.getAttribute('title') || '')) { kept.set(e, e.getAttribute('title')); e.removeAttribute('title'); }
  }
  function back() { for (const [e, t] of kept) { if (isTip(e)) { if (!e.textContent) e.textContent = t; } else if (!e.hasAttribute('title')) e.setAttribute('title', t); } kept.clear(); }
  const look = (e) => { mark(e); tip(e); }, all = (e) => { look(e); e.querySelectorAll('*').forEach(look); };
  function added(e) { if (e.closest(OWN)) all(e); else if (e.firstElementChild) e.querySelectorAll(OWN).forEach(all); }
  new MutationObserver((list) => {
    for (const m of list) {
      const e = m.target.nodeType === 3 ? m.target.parentElement : m.target; if (!e || !e.isConnected) continue;
      if (e.closest(OWN)) look(e); for (const n of m.addedNodes) if (n.nodeType === 1 && n.isConnected) added(n);
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['title'] });
  new MutationObserver(() => { if (on()) document.querySelectorAll(OWN).forEach(all); else back(); }).observe(H, { attributes: true, attributeFilter: ['class'] });
  added(document.body);
})();
