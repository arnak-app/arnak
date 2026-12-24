/* ---------- Explore: screens to add with one button, and ideas for the owner's own AI ----------
   The four screens are in screens.js: a picture here is the real screen over invented figures, marked as an example. The ideas are in ideas.js, made from docs/ideas/library.json: they aren't part of Arnak, so there is no picture of them. */
(function () {
  'use strict';
  const Y = window.ArnakKit, M = window.MN, el = M.el, T = window.ArnakText, S = window.ArnakState, N = window.ArnakModules, X = window.ArnakScreens, IDEAS = window.ARNAK_EXPLORE, t = (k, v) => $t('explore.' + k, v), phone = () => matchMedia('(max-width:640px)').matches, { button, bar } = X;
  const nav = document.getElementById('nav-explore'), side = document.querySelector('.mn-side'); if (nav && side) side.append(nav);          // the last one of the computer's menu
  const go = (id) => document.getElementById('nav-' + id).click(), on = (id) => N.state().on.includes(id), here = (id) => !!X.ALL[id] && !!N.get(id).id, screens = () => Object.keys(X.ALL).filter(here);
  let at = null, from = null, copied = '';
  const again = () => window.dash.setParams({}), top = () => { const m = document.querySelector('.mn'); if (m) m.scrollIntoView({ block: 'start' }); };
  const show = (id) => { from = id ? null : at; at = id; copied = ''; again(); top(); requestAnimationFrame(() => { const e = [...document.querySelectorAll(id ? '.xp h2[tabindex]' : `.xp [data-k="xp-${from}"]`)].find((x) => x.offsetWidth); if (e) e.focus({ preventScroll: true }); }); };

  function turn(id, want) {
    const s = N.state(), rest = s.on.filter((x) => x !== id); N.save('on', want ? [...rest, id] : rest); if (!want) { again(); return; }
    /* hidden by hand once, and added again: it shows */
    const d = N.state().desk, p = N.state().phone; if (d.hidden.includes(id)) N.save('desk', { ...d, hidden: d.hidden.filter((x) => x !== id) }); if (p.hidden.includes(id)) N.save('phone', { tabs: p.tabs, hidden: p.hidden.filter((x) => x !== id) }); at = null; go(id);
  }

  /* ---------- the picture ---------- */
  const N1 = window.ArnakSample.rate, round = (v) => { const x = v * N1(T.currency); return N1(T.currency) > 20 ? Math.round(x / 100) * 100 : Math.round(x); };
  function picture(id, big) {
    const w = phone() ? 390 : 1040, box = el('div', 'xp-pic' + (big ? ' big' : '')), scene = el('div', 'xp-scene my-open'), tag = el('span', 'xp-tag', t('example')); scene.style.width = w + 'px'; scene.inert = true; scene.setAttribute('aria-hidden', 'true'); box.append(scene, tag); box.style.setProperty('--glow', N.get(id).glow);
    const x = X.ALL[id]; x.view(Y.page(scene), M, x.sample(round), { sample: true });
    const fit = () => { if (!box.isConnected) return; if (!box.clientWidth) return; const k = big || phone() ? box.clientWidth / w : Math.max(.42, box.clientWidth / w);          // a small picture shows the start of the screen, large enough to read
    scene.style.transformOrigin = getComputedStyle(box).direction === 'rtl' ? '100% 0' : '0 0'; scene.style.transform = `scale(${k})`; if (big) box.style.height = scene.offsetHeight * k + 'px'; }; new ResizeObserver(fit).observe(box); requestAnimationFrame(fit); return box;
  }
  /* the icon of a screen is the one it has in the menu */
  const icon = (id) => { const n = document.querySelector('#nav-' + id + ' svg'); if (!n) return Y.icon(IDEAS.ideas[id].icon); const b = el('span', 'mn-lg cat'), s = n.cloneNode(true); s.setAttribute('class', 'mn-cati'); b.style.background = 'rgb(' + N.get(id).glow + ')'; b.append(s); return b; };
  const back = () => { const b = el('button', 'xp-back', t('back')); b.type = 'button'; b.dataset.k = 'xp-back'; b.onclick = () => show(null); return b; }, head = (id, text) => { const d = el('div', 'xp-hd'), h = el('h2', '', text); h.tabIndex = -1; d.append(icon(id), h); return d; };

  /* ---------- one screen ---------- */
  function screen(id) {
    const f = el('div', 'xp-one'), b = el('div', 'xp-do'), k = id.slice(2); b.append(...(on(id) ? [button(t('openIt'), () => { at = null; go(id); }, 'xp-open', true), button(t('remove'), () => turn(id, false), 'xp-off')] : [button(t('add'), () => turn(id, true), 'xp-add', true)]));
    f.append(back(), head(id, N.get(id).name), el('p', 'xp-say', t('about.' + k)), el('p', 'xp-need', t('need.' + k)), b, picture(id, true)); return f;
  }
  /* ---------- one idea ---------- */
  const message = (id) => { const i = IDEAS.ideas[id]; return { read: i.prompt[T.lang] + '\n\n' + IDEAS.frame[T.lang], ai: '\n\n' + IDEAS.for_ai + '\nArnak idea: ' + id }; };
  async function copy(text, box) {
    let ok = false; try { await navigator.clipboard.writeText(text); ok = true; } catch (e) { const a = el('textarea', 'xp-ta'); a.value = text; a.readOnly = true; a.setAttribute('aria-label', t('message')); box.after(a); a.select(); try { ok = document.execCommand('copy'); } catch (x) { /* it stays selected */ } if (ok) a.remove(); }
    copied = ok ? 'copied' : 'selected'; const s = document.querySelectorAll('.xp-told'); s.forEach((e) => { e.textContent = t(copied); });
  }
  function idea(id) {
    const i = IDEAS.ideas[id], m = message(id), f = el('div', 'xp-one'), box = el('div', 'xp-ask', m.read), told = el('p', 'xp-told', copied ? t(copied) : ''), l = el('ol', 'xp-steps'); box.dir = 'auto'; told.setAttribute('role', 'status'); for (const k of window.ArnakPlatform.versions ? ['ai1', 'ai2', 'ai3'] : ['ai1', 'ai2']) l.append(el('li', '', t(k)));
    f.append(back(), head(id, i.name[T.lang]), el('p', 'xp-say', i.shows[T.lang]), el('p', 'xp-need warn', t('needsAi')), l, el('h3', '', t('message')), box, bar(document.createDocumentFragment(), button(t('copy'), () => { copy(m.read + m.ai, box); if (window.ArnakFirst.on()) window.ArnakFirst.set({ asked: [...new Set([...(window.ArnakFirst.get().asked || []), id])] }); }, 'xp-copy', true)), told); return f;
  }
  /* ---------- the library ---------- */
  function library() {
    const f = el('div', 'xp-all'), g = el('div', 'xp-cards'), l = el('div', 'xp-ideas'); f.append(el('h2', 'xp-top', t('title')));
    for (const id of screens()) { const b = el('button', 'xp-card'), x = el('span', 'xp-tx'); b.type = 'button'; b.dataset.k = 'xp-' + id; b.onclick = () => show(id); x.append(el('b', '', N.get(id).name), el('small', '', t('about.' + id.slice(2)))); if (on(id)) x.append(el('i', 'xp-on', t('added'))); const l = el('span', 'xp-nm'); l.append(icon(id), x); b.append(picture(id), l); g.append(b); }
    f.append(g, el('h2', 'xp-more', t('aiTitle', { n: Object.keys(IDEAS.ideas).length })), el('p', 'xp-say', t('aiIntro')));
    for (const id in IDEAS.ideas) { const i = IDEAS.ideas[id], b = el('button', 'xp-idea'), x = el('span', 'xp-tx'); b.type = 'button'; b.dataset.k = 'xp-' + id; b.onclick = () => show(id); x.append(el('b', '', i.name[T.lang]), el('small', '', i.shows[T.lang])); b.append(icon(id), x); l.append(b); }
    f.append(l); return f;
  }
  window.Arnak.page('explore', (box) => {
    const old = document.activeElement, k = old && old.closest && old.closest('.xp') && old.dataset.k, f = el('div', 'xp'); f.append(at && here(at) ? screen(at) : at && IDEAS.ideas[at] ? idea(at) : library()); box.append(f);
    if (k) requestAnimationFrame(() => { const e = [...f.querySelectorAll('[data-k]')].find((x) => x.dataset.k === k); if (e && e.offsetWidth && document.activeElement === document.body) e.focus({ preventScroll: true }); });
  });
  /* the button in the menu always opens the library itself */
  if (nav) nav.addEventListener('click', (e) => { if (e.isTrusted && at) { at = null; again(); } }, true);
  window.ArnakExplore = { open: (id) => { at = here(id) || IDEAS.ideas[id] ? id : null; go('explore'); }, on, screen: (idea) => { const id = 'x-' + ({ mortgage: 'loan' }[idea] || idea); return here(id) ? id : null; }, name: (id) => (here(id) ? N.get(id).name : IDEAS.ideas[id] ? IDEAS.ideas[id].name[T.lang] : '') };
})();
