/* ---------- answers for the owner's own AI: only where Arnak runs in the owner's own Google Sheet (ArnakPlatform.ask, docs/platform.md). Off until switched on here ----------
   The answers are worked out in a second, hidden copy of the app's calculations, so that the months it goes through never move the page the owner is looking at.
   They are renewed when Arnak opens and when the records change while it is open. */
(function () {
  'use strict';
  const A = window.ArnakPlatform.ask; if (!A || (window.ArnakSample && window.ArnakSample.on())) return;
  const D = window.ArnakData, K = window.ArnakSettingsUI.kit, { el, group, fact, flip, pages } = K, { ltr, button, bar, info } = K.form, S = { on: A.on, busy: false, error: '', look: null, tried: '' };
  const CALC = /^(text|core|rules|import)\/(?!(run|prices|file|after|modules|health|settings|state|extend|first)\.js$)/, plain = (r) => r.split('!')[0].replace(/^'|'$/g, '').replace(/''/g, "'"), again = () => { if (K.at() === 'answers') K.stay(); };
  const sha = async (v) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([v, window.$today(), window.ArnakPlatform.versions.now]))))].map((b) => b.toString(16).padStart(2, '0')).join('');
  /* what the page has now. null while something is still on its way or could not be read */
  const have = () => { const o = {}; for (const k in D.sources) { if (D.errors[k] === 'no_tab') continue; if (D.errors[k] || !D.answers[k]) return null; o[k] = D.answers[k].values; } return o; };
  const fresh = async () => { const s = await window.ArnakPlatform.sheets(), o = {}; await Promise.all(Object.keys(D.sources).map(async (k) => { try { o[k] = (await s.read(D.sources[k])).rows; } catch (e) { if (e.code !== 'no_tab') throw e; } })); return Object.fromEntries(Object.keys(D.sources).filter((k) => o[k]).map((k) => [k, o[k]])); };
  function calculate(rows) {
    const f = document.createElement('iframe'); f.hidden = true; f.setAttribute('aria-hidden', 'true'); document.body.append(f);
    try {
      const w = f.contentWindow, d = f.contentDocument, run = (text) => { const s = d.createElement('script'); s.textContent = text; d.head.append(s); }, none = async () => null;
      w.ArnakPlatform = { name: 'answers', has: [], sheets: none, choices: none, record: none, assistant: none, web: none, dictation: none, desktop: none, restart() {} };
      w.ArnakFirst = { on: () => window.ArnakFirst.on(), twice: (a) => window.ArnakFirst.twice(a) };                                      // a new owner's Arnak doesn't call what was never set up missing. Neither may the answers
      run(document.getElementById('my-settings').textContent); for (const s of document.querySelectorAll('script[data-f]')) if (CALC.test(s.dataset.f)) run(s.textContent);
      const a = w.arnakAnswers_(w.JSON.parse(JSON.stringify(rows)), []), z = window.ArnakText.timeZone, at = new Intl.DateTimeFormat('sv-SE', { timeZone: z, dateStyle: 'short', timeStyle: 'short' }).format(new Date());
      return JSON.parse(JSON.stringify({ ...a.tabs, Ask: w.arnakFront_(a, at, z, 'looks when Arnak opens and when records change while it is open') }));
    } finally { f.remove(); }
  }
  async function renew(force) {
    if (S.busy || !S.on) return; const now = have(); if (!now && !force) return; S.busy = true;
    try {
      const id = now && await sha(now); if (!force && id === S.tried) return; S.tried = id; S.look = await A.call('look'); S.on = S.look.on; if (!S.on || (!force && S.look.id === id && /^CURRENT/.test(S.look.status))) return;
      S.error = ''; again(); const prints = await A.call('start', { tabs: [...new Set(Object.values(D.sources).map(plain))] }), rows = await fresh();
      S.look = await A.call('write', { tabs: calculate(rows), prints, id: await sha(rows) });
    } catch (e) { console.warn('[arnak] answers', e); S.error = $t('settings.answersFailed', { x: e.message }); } finally { S.busy = false; again(); }
  }
  let t = 0; window.dash.onData(() => { if (!S.on) return; clearTimeout(t); t = setTimeout(renew, 4000); });
  const turn = async (v) => { S.busy = true; S.error = ''; again(); try { S.look = await A.call(v ? 'on' : 'off'); S.on = S.look.on; } catch (e) { S.error = $t('settings.answersFailed', { x: e.message }); } S.busy = false; again(); if (S.on && !S.error) renew(true); };
  /* the instructions for the owner's AI (apps-script/app/ask-skill.md), with this Sheet's address in them */
  const copy = async (e) => {
    const b = e.currentTarget, say = (k) => { b.textContent = $t('settings.' + k); }; if (!S.look || !S.look.sheet) { try { S.look = await A.call('look'); } catch (x) { S.error = $t('settings.answersFailed', { x: x.message }); again(); return; } }
    const text = document.getElementById('ask-skill').textContent.trim().replace('PASTE_THE_ADDRESS_OF_YOUR_SHEET', () => S.look.sheet);
    try { await navigator.clipboard.writeText(text); say('answersCopied'); } catch (x) { let t = b.parentNode.querySelector('textarea'); if (!t) { t = el('textarea', 'mn-inp'); t.readOnly = true; t.rows = 6; t.dir = 'ltr'; t.style.width = '100%'; t.setAttribute('aria-label', $t('settings.answersCopy')); b.after(t); } t.value = text; t.focus(); t.select(); say('answersSelected'); }
  };
  const para = (k) => el('p', 'st-note', $t('settings.' + k)), part = (title, ...more) => { const g = el('section', 'st-g'); g.append(el('h4', '', $t('settings.' + title)), ...more); return g; };
  pages.answers = { read: true, name: () => $t('settings.answers'), live: () => JSON.stringify(S), fill(b) {
    if (S.error) b.append(info(S.error, true)); const asks = el('ul', 'st-asks'); asks.append(...[$t('settings.answersAsk1'), $t('settings.answersAsk2'), $t('settings.answersAsk3'), $t('settings.answersAsk4')].map((x) => el('li', '', x)));
    b.append(el('h4', 'st-title', $t('settings.answersTitle')), el('p', 'st-lead', $t('settings.answersIntro')), asks, group(null, [flip($t('settings.answersPrepare'), null, S.on, turn, S.busy)], $t('settings.answersNote')));
    const steps = el('ol', 'st-steps'), how = part('answersAsk', steps); steps.append(...[$t('settings.answersStep1'), $t('settings.answersStep2'), $t('settings.answersStep3')].map((x) => el('li', '', x))); b.append(how);
    if (S.on) {
      const l = S.look, ok = l && !S.error && /^CURRENT/.test(l.status), r = button($t('settings.answersRenew'), () => renew(true), '', 'ans-renew'), c = bar(button($t('settings.answersCopy'), copy, 'pri', 'ans-copy')); r.disabled = S.busy; c.style.marginTop = '12px';
      how.append(c);
      b.append(group(null, [fact($t('settings.answersState'), S.busy ? $t('settings.answersBusy') : !l || !l.status ? $t('settings.answersNotYet') : ok ? $t('settings.answersCurrent') : $t('settings.answersOld'), null, S.busy || ok ? 0 : 1), l && l.prepared ? fact($t('settings.answersPrepared'), ltr(l.prepared)) : null]), bar(r));
    }
    b.append(group(null, [K.link('answersmore')], $t('settings.answersReach')), para('answersAdvice'));
  } };
  pages.answersmore = { up: 'answers', read: true, name: () => $t('settings.answersMore'), fill(b) { b.append(part('answersAccess', ...['answersNoMore', 'answersReach', 'answersBlock', 'answersOne'].map(para)), part('answersRemove', para('answersGone'))); } };
  K.section('answers', '<path d="M20 11.500a7.500 7.500 0 0 1-11 6.600L4 19.500l1.400-4.600A7.500 7.500 0 1 1 20 11.500z"/><path d="M9 11.500h6"/>');
})();
