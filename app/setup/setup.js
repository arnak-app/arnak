/* ---------- the first setup: "the wallet" ----------
   One question at a time; what the owner tracks slides into a wallet, which opens into the app.
   Used by apps-script/app/loader.js before the app is there (a new Sheet), and by Settings → Your setup for later changes. It saves nothing itself: the caller gives save() and finish().
   ArnakSetup.open({ mode: 'new' | 'owner' | 'edit', step, was, lock, save(progress), finish(answers, start), tour(answers), shut() }) → { leave(), again(url), close() } */
(function () {
  'use strict';
  const TEXT = window.ARNAK_SETUP_TEXT, MONEY = window.ARNAK_COUNTRIES, IDEAS = window.ARNAK_IDEAS, LAST = 4;
  const KIND = { bank: '#3DD68C', cards: '#EE5F1E', invest: '#AE3EF6', savings: '#4FB3BF', pension: '#4FA3FF', loans: '#F07F7F', subs: '#E2AA2E', ins: '#8B7BF5' }, ORDER = Object.keys(KIND);
  const I = {
    bank: '<path d="M4 10 12 5l8 5"/><path d="M6 10v7M10 10v7M14 10v7M18 10v7"/><path d="M4 20h16"/>', cards: '<rect x="3" y="5.5" width="18" height="13" rx="3"/><path d="M3 10h18M7 15h3"/>', invest: '<path d="M4.5 20v-2M9 20v-4.5M13.5 20v-6M18 20v-8"/><path d="M4.5 12 10 8l3 2 7-6"/><path d="M16.5 4h3.5v3.5"/>',
    savings: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v9M14.8 9.6c-.5-1-1.500-1.500-2.800-1.500-1.600 0-2.700.8-2.700 2 0 2.800 5.600 1.200 5.600 4 0 1.200-1.200 2-2.900 2-1.400 0-2.500-.6-3-1.700"/>', pension: '<path d="M5 10.5 12 5l7 5.500V19a1.500 1.500 0 0 1-1.500 1.500h-11A1.500 1.500 0 0 1 5 19z"/><path d="M10 20.500V15h4v5.500"/>', loans: '<path d="M7 3.500h10v17l-2.500-1.700-2.500 1.700-2.500-1.700L7 20.500z"/><path d="M10 8h4M10 12h4"/>',
    subs: '<path d="M4 9h13l-3-3M20 15H7l3 3"/>', ins: '<path d="M12 3.500 5 6v5.500c0 4.200 3 7.600 7 9 4-1.400 7-4.800 7-9V6z"/>',
    imp: '<path d="M12 4v11M7.500 10.500 12 15l4.500-4.500M5 19.500h14"/>', man: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>', demo: '<circle cx="12" cy="12" r="8.500"/><path d="m15.500 8.500-2 5-5 2 2-5z"/>', empty: '<rect x="4" y="4" width="16" height="16" rx="4" stroke-dasharray="3 3.200"/><path d="M12 9v6M9 12h6"/>', check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', plus: '<path d="M12 6v12M6 12h12"/>', phone: '<rect x="7" y="3" width="10" height="18" rx="2.500"/><path d="M11 18h2"/>',
    sheet: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M4 9.500h16M4 14.700h16M10 9.500V20"/>', key: '<rect x="5" y="10.500" width="14" height="9.500" rx="2.500"/><path d="M8.500 10.500V8a3.500 3.500 0 0 1 7 0v2.500"/>', cloud: '<path d="M4 4l16 16M7.500 18.500h9.500M9 6.800A5.500 5.500 0 0 1 17.300 11 3.800 3.800 0 0 1 20 16.500M6.300 9.500A4.600 4.600 0 0 0 7.500 18.500"/>', back: '<path d="M14.500 5.500 8 12l6.500 6.500"/>',
    household: '<path d="M4 11 12 4.500l8 6.500v8a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 19z"/><path d="M9 14.500h6"/>', 'real-estate': '<path d="M5 20.500V5.500A1.500 1.500 0 0 1 6.500 4h7A1.500 1.500 0 0 1 15 5.500v15M15 10h3a1.500 1.500 0 0 1 1.500 1.500v9M3.500 20.500h17M8.500 8h3M8.500 12h3M8.500 16h3"/>', trip: '<path d="M20.500 3.500 3.500 10.500l6.500 3 3 7z"/><path d="m10 13.500 4.500-4.500"/>', freelancing: '<rect x="3.500" y="7.500" width="17" height="12" rx="3"/><path d="M9 7.500V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.500M3.500 12.500h17"/>', work: '<circle cx="12" cy="8" r="3.500"/><path d="M5 20c.6-4 3.300-6 7-6s6.400 2 7 6"/>',
  };
  const ico = (k, s = 20) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[k]}</svg>`;
  /* the Arnak mark, as a shape */
  const MARK = 'M-364 -577H-230V-282.1A364 364 0 0 1 94 -351.7V-209.9A230 230 0 1 0 230 0V-282.1A364 364 0 1 1 -364 0Z';
  const glyph = `<svg viewBox="0 0 1648 1648" aria-hidden="true"><path transform="translate(886 904) rotate(-15)" d="${MARK}" fill="currentColor" stroke="currentColor" stroke-width="20" stroke-linejoin="round"/></svg>`;
  const mark = (s) => `<svg viewBox="0 0 1648 1648" width="${s}" height="${s}" role="img" aria-label="Arnak"><rect width="1648" height="1648" rx="372" fill="#AE3EF6"/><path transform="translate(886 904) rotate(-15)" d="${MARK}" fill="#fff" stroke="#fff" stroke-width="20" stroke-linejoin="round"/></svg>`;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), only = (a, ok) => (Array.isArray(a) ? ok.filter((x) => a.includes(x)) : []), calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

  /* ---------- what the answers mean for the menu. Both the setup and Settings use it ---------- */
  const NEEDS = { bank: ['bank', 'cards', 'savings'], stocks: ['invest'], year: ['bank', 'cards'], subs: ['subs'], ins: ['ins'], pension: ['pension'] }, pages = (track) => (track.length ? Object.keys(NEEDS).filter((p) => NEEDS[p].some((k) => track.includes(k))) : Object.keys(NEEDS));
  /* the first menu: the pages of what is tracked. The map waits in the menu settings. The phone's bar needs two pages, so the bank page stays when nothing else has one */
  function menus(track) { let on = pages(track); if (!on.length) on = ['bank']; const off = Object.keys(NEEDS).filter((p) => !on.includes(p)); return { 'nav.desk': { order: [], hidden: [...off, 'globe'] }, 'nav.phone': { tabs: ['summary', ...['stocks', 'bank', 'year', 'pension', 'subs', 'ins'].filter((p) => on.includes(p))].slice(0, 4), hidden: off } }; }

  function guess() {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || '', here = /Jerusalem|Tel_Aviv/.test(zone) ? 'IL' : (/-([A-Z]{2})\b/.exec(navigator.language) || [])[1], country = MONEY[here] ? here : 'US';
    return { country, currency: MONEY[country], language: /^(he|iw)/.test(navigator.language) || (country === 'IL' && !/^en/.test(navigator.language)) ? 'he' : 'en', timeZone: zone };
  }

  function open(o) {
    const G = guess(), was = o.was || {}, lang0 = TEXT[was.language] ? was.language : G.language;
    const fresh = (l) => ({ step: 0, name: '', language: l, country: l === 'he' ? 'IL' : G.country, currency: MONEY[l === 'he' ? 'IL' : G.country], timeZone: G.timeZone, track: ['bank', 'cards'], ideas: [], hide: false });
    let S = fresh(lang0), resume = 0, dir = 1, shown = '', deck = null, busy = false, error = '', end = '', url = '', picked = false;
    if (was.country && /^[A-Z]{2}$/.test(was.country)) { S.country = was.country; S.currency = MONEY[was.country] || S.currency; picked = true; } if (/^[A-Z]{3}$/.test(was.currency)) S.currency = was.currency; if (typeof was.name === 'string') S.name = was.name; if (was.track) S.track = only(was.track, ORDER); if (was.ideas) S.ideas = only(was.ideas, Object.keys(IDEAS)); S.hide = !!was.hide;
    if (o.step) S.step = o.step; else if (o.mode === 'new' && was.step > 0) resume = Math.min(was.step, LAST);
    const owner = o.mode === 'owner', edit = o.mode === 'edit', t = (k, v = {}) => Object.keys(v).reduce((s, x) => s.replace('{' + x + '}', v[x]), TEXT[S.language][k]);

    const host = document.createElement('div'); host.id = 'arnak-setup'; host.style.cssText = 'position:fixed;inset:0;z-index:2147483000'; const root = host.attachShadow({ mode: 'open' }), one = (s, r = root) => r.querySelector(s), before = document.activeElement;
    root.innerHTML = `<style>${window.ARNAK_SETUP_LOOK}</style><div id="b"${edit ? ' role="dialog" aria-modal="true"' : ''}><div id="flow"><div id="ask"></div><div id="wal" aria-hidden="true"><div class="lin"></div><div id="deck"></div><div class="poc"><div class="emb"><svg viewBox="-720 -640 1240 1040" width="100"><path transform="rotate(-15)" d="${MARK}" fill="currentColor"/></svg></div><div id="who"></div></div></div></div></div>`;
    document.documentElement.append(host); const hold = (on) => { if (document.body) document.body.inert = on; }; hold(true);

    /* ---------- the questions ---------- */
    const names = () => { const D = new Intl.DisplayNames([S.language], { type: 'region' }), C = new Intl.DisplayNames([S.language], { type: 'currency' }), sort = (a) => a.sort((x, y) => x[1].localeCompare(y[1], S.language)); return { land: sort([...new Set([...Object.keys(MONEY), S.country])].map((k) => [k, D.of(k)])), cur: sort([...new Set([...Object.values(MONEY), S.currency])].map((k) => [k, C.of(k)])) }; };
    const langs = () => `<div class="mn-seg" role="group" aria-label="${t('lang')}">${['en', 'he'].map((l) => [l, TEXT[l].self]).map(([l, n]) => `<button type="button" class="${S.language === l ? 'on' : ''}" aria-pressed="${S.language === l}" data-do="lang:${l}" lang="${l}">${n}</button>`).join('')}</div>`;
    const facts = (L) => `<ul class="facts">${L.map(([i, k]) => `<li>${ico(i, 18)}<span>${t(k)}</span></li>`).join('')}</ul>`, go = (d, k) => `<button type="button" class="go" data-do="${d}">${t(k)}</button>`, alt = (d, k) => `<button type="button" class="alt" data-do="${d}">${t(k)}</button>`;
    const fill = (id, lab, L, v) => `<span class="fill"><span aria-hidden="true">${esc((L.find((x) => x[0] === v) || ['', ''])[1])}</span><select id="${id}" aria-label="${lab}">${L.map(([k, n]) => `<option value="${k}"${k === v ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></span>`;
    const Q = {
      0: () => owner ? `<h1>${t('ownH')}</h1><p class="lead">${t('ownS')}</p>${facts([['check', 'o1'], ['check', 'o2'], ['check', 'o3']])}<div class="acts">${go('next', 'next')}</div>`
        : resume ? `<h1>${t('resumeH')}${S.name.trim() ? ', ' + esc(S.name.trim()) : ''}</h1><p class="lead">${t('kept')}</p><div class="acts">${go('next', 'resume')}${alt('over', 'over')}</div>`
        : `<h1>${t('welcome')}</h1><p class="lead">${t('welcomeS')}</p>${facts([['sheet', 'f1'], ['cloud', 'f2'], ['key', 'f3']])}<div class="acts">${go('next', 'start')}${o.tour ? alt('tour', 'tour') : ''}</div>`,
      1: () => { const N = names(), cur = (N.cur.find((x) => x[0] === S.currency) || [0, S.currency])[1]; return `<h1>${t('youH')}</h1><p class="say">${t('s1')} <span class="fill nm"><span aria-hidden="true" id="q-size">${esc(S.name) || t('nameP')}</span><input id="q-name" autocomplete="given-name" enterkeyhint="next" maxlength="40" aria-label="${t('name')}" placeholder="${t('nameP')}" value="${esc(S.name)}"></span>, <span class="ln">${t('s2')} ${fill('q-land', t('country'), N.land, S.country)}</span> <span class="ln">${t('s3')} ${o.lock ? `<span class="fixed">${esc(cur)}</span>` : fill('q-cur', t('cur'), N.cur, S.currency)}${t('s4')}</span></p>${o.lock ? `<p class="note">${esc(t('lockCur', { c: cur }))}</p>` : ''}${edit ? '' : langs()}`; },
      2: () => `<h1>${t('trackH')}</h1><p class="lead">${t('trackS')}</p><div class="cardz">${ORDER.map((k) => { const on = S.track.includes(k); return `<button type="button" class="cd" data-do="track:${k}" aria-pressed="${on}" style="--c:${KIND[k]}">${ico(k, 22)}<span>${t(k)}</span><em>${ico(on ? 'check' : 'plus', 16)}</em></button>`; }).join('')}</div>`,
      3: () => `<h1>${t('miyH')}</h1>${edit ? '' : `<div class="ready"><div><h2>${t('today')}</h2><p>${t('todayS')}</p></div><button type="button" class="sw" role="switch" data-do="hide" aria-checked="${S.hide}"><span>${t('hide')}</span><i></i></button></div>`}<div class="soon"><h2>${t('ai')}</h2><p>${t('aiS')}</p></div><div class="blank">${Object.keys(IDEAS).map((k) => { const on = S.ideas.includes(k); return `<button type="button" class="bl" data-do="idea:${k}" aria-pressed="${on}">${ico(k, 22)}<b>${esc(IDEAS[k].name[S.language])}</b><small>${esc(IDEAS[k].shows[S.language])}</small><em>${ico(on ? 'check' : 'plus', 15)}<span>${t(on ? 'saved' : 'saveIdea')}</span></em></button>`; }).join('')}</div>`,
      4: () => `<h1>${t('dataH')}</h1><div class="ways">${[['import', 'imp'], ['manual', 'man'], ['demo', 'demo'], ['empty', 'empty']].map(([d, k]) => `<button type="button" class="way" data-do="data:${d}"><i>${ico(k, 24)}</i><span><b>${t(k)}</b><small>${t(k + 'S')}</small></span></button>`).join('')}</div>`,
    };
    const head = () => S.step === 0 ? `<header>${mark(40)}${owner ? '' : langs()}</header>` : `<header><button type="button" class="bk" data-do="back" aria-label="${t(edit ? 'close' : 'back')}">${ico('back')}</button><div class="thr"${edit || owner ? '' : ` role="progressbar" aria-valuemin="1" aria-valuemax="${LAST}" aria-valuenow="${S.step}" aria-label="${t('stepOf', { a: S.step, b: LAST })}"`}>${edit || owner ? '' : [1, 2, 3, 4].map((n) => `<i class="${n <= S.step ? 'on' : ''}"></i>`).join('')}</div>${edit || owner ? '<span class="bk"></span>' : `<button type="button" class="skip" data-do="skip">${t('skip')}</button>`}</header>`;
    const foot = () => (edit ? go('save', 'save') : owner && S.step ? go('save', 'openA') : S.step > 0 && S.step < LAST ? go('next', 'next') : ''), note = () => (edit || owner ? '' : S.step === 2 ? 'later' : S.step === 3 ? 'noai' : '');

    /* the cards in the wallet stay the same elements, so they can slide */
    function wallet() {
      const d = one('#deck'), hero = S.step === 0 && !resume && !end, want = hero ? ['bank', 'cards', 'savings', 'pension'] : ORDER.filter((k) => S.track.includes(k)), first = !deck, room = parseFloat(getComputedStyle(one('#flow')).getPropertyValue('--pk')) / want.length, had = new Set(deck || []); deck = want;
      for (const e of [...d.children]) if (!want.includes(e.dataset.k)) { e.dataset.out = 1; e.style.setProperty('--up', '-40px'); setTimeout(() => e.dataset.out && e.remove(), 320); }
      want.forEach((k, i) => {
        let e = [...d.children].find((x) => x.dataset.k === k); const isNew = !e; if (isNew) { e = document.createElement('div'); e.className = 'wc'; e.dataset.k = k; d.append(e); }
        delete e.dataset.out; e.innerHTML = hero || room < 17 ? '' : `${ico(k, 15)}<span>${t(k)}</span>`; e.style.cssText = `--c:${KIND[k]};z-index:${i};--up:calc(min(var(--one),var(--pk)/${want.length})*${want.length - i})`;
        const b = one(`[data-do="track:${k}"]`);
        if (isNew && !first && !had.has(k) && b && !calm()) { const r = b.getBoundingClientRect(), q = e.getBoundingClientRect(); e.animate([{ transform: `translate(${r.left + r.width / 2 - q.left - q.width / 2}px,${r.top - q.top}px) scale(${r.width / q.width})`, opacity: .9 }, { transform: 'none', opacity: 1 }], { duration: 460, easing: 'cubic-bezier(.32,.72,0,1)' }); }
      });
    }
    const who = () => { one('#who').textContent = S.step === 0 && !resume && !end ? '' : S.name.trim(); };
    function draw() {
      const b = one('#b'), ask = one('#ask'), key = [S.step, S.language, resume, end].join(), active = root.activeElement, keep = active && active.dataset.do, same = key === shown;
      b.lang = S.language; b.dir = S.language === 'he' ? 'rtl' : 'ltr'; b.className = 's' + (end ? 0 : S.step) + (edit ? ' ed' : '') + (busy ? ' busy' : '') + (end === 'opening' ? ' opening' : '');
      const y = one('.body') ? one('.body').scrollTop : 0, x = one('.blank') ? one('.blank').scrollLeft : 0;
      if (end) ask.innerHTML = `<header>${mark(40)}</header><div class="body in" role="status"><div class="mid0"><h1 tabindex="-1">${t(end === 'opening' ? 'opening' : 'ownH')}</h1>${end === 'opening' ? '' : `<div class="acts"><a class="go" target="_top" href="${esc(url)}">${t('openA')}</a></div>`}</div></div>`;
      else ask.innerHTML = head() + `<div class="body${same ? '' : ' in'}"><div class="mid0">${Q[S.step]()}${foot() ? `<div class="acts">${foot()}</div>` : ''}<p class="err" role="alert">${error}</p>${note() ? `<p class="note">${t(note())}</p>` : ''}</div></div>`;
      ask.style.setProperty('--d', dir * (S.language === 'he' ? -1 : 1)); const first = !shown; shown = key;
      if (same) { one('.body').scrollTop = y; if (one('.blank')) one('.blank').scrollLeft = x; if (keep) { const f = one(`[data-do="${keep}"]`); if (f) f.focus({ preventScroll: true }); } }
      else if (!first || edit) { const h = one('h1'); h.tabIndex = -1; h.focus({ preventScroll: true }); }
      wallet(); who();
    }
    const answers = () => ({ name: S.name.trim(), country: S.country, currency: S.currency, language: S.language, timeZone: S.timeZone, track: [...S.track], ideas: [...S.ideas], hide: S.hide }), progress = () => { if (o.mode === 'new' && o.save) { const { timeZone, ...a } = answers(); o.save({ v: 1, step: S.step, ...a }); } };
    /* the last button: the answers are saved first, and only then the wallet closes. Not saved: it says so and stays */
    async function finish(start) { if (busy) return; busy = true; error = ''; draw(); try { await o.finish(answers(), start); busy = false; if (!edit && !url) { end = 'opening'; draw(); } } catch (e) { console.warn('[arnak] setup', e); busy = false; error = t('failed'); draw(); } }
    const flip = (a, k) => { const i = a.indexOf(k); if (i < 0) a.push(k); else a.splice(i, 1); };
    const move = (n) => { dir = n; error = ''; if (n > 0 && S.step === 0 && resume) { S.step = resume; resume = 0; } else S.step = Math.max(0, S.step + n); draw(); progress(); };
    const ACT = {
      next: () => move(1), back: () => (edit ? shut() : move(-1)), save: () => finish(''), skip: () => finish('empty'), data: (k) => finish(k), over() { S = fresh(S.language); resume = 0; picked = false; draw(); progress(); }, async tour() { if (busy) return; busy = true; draw(); await o.tour(answers()); busy = false; if (!host.isConnected) return; end = 'opening'; draw(); },
      track(k) { flip(S.track, k); S.track = ORDER.filter((x) => S.track.includes(x)); draw(); }, idea(k) { flip(S.ideas, k); draw(); }, hide() { S.hide = !S.hide; draw(); },
      lang(l) { S.language = l; if (!picked && o.mode === 'new') { S.country = l === 'he' ? 'IL' : G.country; S.currency = MONEY[S.country]; } draw(); },
    };
    root.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (!b || busy) return; const [a, x] = b.dataset.do.split(/:(.*)/); ACT[a](x); });
    root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && edit) shut(); if (e.key === 'Enter' && e.target.id === 'q-name') { e.preventDefault(); if (edit || owner) finish(''); else move(1); } if (edit) e.stopPropagation(); });
    root.addEventListener('input', (e) => { if (e.target.id !== 'q-name') return; S.name = e.target.value.slice(0, 40); one('#q-size').textContent = S.name || t('nameP'); who(); });
    root.addEventListener('change', (e) => { const i = e.target.id; if (i === 'q-land') { S.country = e.target.value; picked = true; if (!o.lock) S.currency = MONEY[S.country] || S.currency; } else if (i === 'q-cur') { S.currency = e.target.value; picked = true; } else return; draw(); const f = one('#' + i); if (f) f.focus({ preventScroll: true }); });
    const gone = () => { hold(false); host.remove(); window.dispatchEvent(new Event('resize')); };
    function shut() { gone(); if (before && before.isConnected) before.focus({ preventScroll: true }); if (o.shut) o.shut(); }
    draw();
    return { host, root, close: shut, hold: () => hold(true),
      /* the app is ready underneath: the cards rise out of the wallet and it opens */
      leave: () => new Promise((ok) => { if (calm()) { gone(); ok(); return; } one('#b').classList.add('leaving'); setTimeout(() => { gone(); ok(); }, 920); }),
      /* a page that can't open itself again: one button does it */
      again(u) { url = u; end = 'again'; draw(); } };
  }
  window.ArnakSetup = { open, guess, menus, pages, KIND, ORDER, ico, mark, glyph };
})();
