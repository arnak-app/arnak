/* ---------- words, dates and money in the owner's language and region ----------
   $t('area.key', { n })   a text from text/he.js or text/en.js. {n} is filled in; {n|day|days} picks one or many
   $d({ month: 'long' }).format(date)   a date in words       $today()   'YYYY-MM-DD' where the owner lives
   ArnakText: lang, dir, rtl, cats (category → its name), sign ('₪'), currency, short(iso, year), choose(lang)
   The language: chosen in Settings → ARNAK_ME.region.language → Hebrew. It is read once, before anything is drawn; choosing another restarts the app.
   Words the app looks for in the owner's data (bank names, card bills, funds) are not texts: they are in rules/israel.js and never change with the language. */
(function () {
  'use strict';
  const SET = !!(window.ARNAK_ME || {}).region;
  const R = Object.assign({ language: 'he', currency: 'ILS', country: 'IL', timeZone: 'Asia/Jerusalem', dateFormat: '' }, (window.ARNAK_ME || {}).region), ALL = window.ARNAK_TEXT, OWN = window.ARNAK_WORDS || {};
  const kept = () => { try { return (JSON.parse(localStorage.getItem('arnak.state') || '{}') || {}).language; } catch (e) { return null; } }, known = (l) => (ALL[l] ? l : null);
  const lang = known(kept()) || known(R.language) || 'he', words = ALL[lang], own = OWN[lang] || {}, rtl = lang === 'he';
  const valid = (f, back) => { try { f(); return true; } catch (e) { console.warn('[arnak] region setting not understood: ' + back); return false; } };
  if (!valid(() => new Intl.NumberFormat('en', { style: 'currency', currency: R.currency }), 'currency')) R.currency = 'ILS'; if (!valid(() => new Intl.DateTimeFormat('en', { timeZone: R.timeZone }), 'timeZone')) R.timeZone = 'Asia/Jerusalem';
  const mark = new Intl.NumberFormat('en', { style: 'currency', currency: R.currency, currencyDisplay: 'narrowSymbol' }).formatToParts(1).find((p) => p.type === 'currency').value, sign = /^[A-Z]{2,}$/.test(mark) ? mark + '\u00a0' : mark;
  const missing = new Set();
  /* where pension details come from (ARNAK_ME.pensionSource, e.g. 'Cover'). Without one, the texts that name it have a plain form */
  const SOURCE = (window.ARNAK_ME || {}).pensionSource || '';
  function $t(key, v) {
    if (SOURCE) v = { source: SOURCE, ...v }; else if (words[key + '.plain'] != null) key += '.plain';
    let s = own[key] != null ? own[key] : words[key]; if (s == null) { if (!missing.has(key)) { missing.add(key); console.warn('[arnak] no text for ' + key + ' (' + lang + ')'); } s = ALL.he[key]; if (s == null) return key; }
    if (sign !== '₪' && s.includes('₪')) s = s.split('₪').join(sign);
    return v ? s.replace(/\{(\w+)(?:\|([^|}]*)\|([^}]*))?\}/g, (all, k, one, many) => (!(k in v) ? all : one === undefined ? String(v[k]) : String(v[k]).replace(/[\u2066-\u2069]/g, '') === '1' ? one : many)) : s;
  }
  /* month before day in English only where people write it so */
  const monthFirst = R.dateFormat ? R.dateFormat === 'MDY' : R.country === 'US', EN = {};
  function $d(o) {
    if (lang === 'he') return new Intl.DateTimeFormat('he', o);
    const k = JSON.stringify(o); if (EN[k]) return EN[k]; const f = new Intl.DateTimeFormat('en-US', o); if (!o.day || !/short|long/.test(o.month) || monthFirst) return (EN[k] = f);
    return (EN[k] = { format: (x) => { const p = {}; for (const q of f.formatToParts(x)) if (q.type !== 'literal') p[q.type] = q.value; return [p.day, p.month, p.year].filter(Boolean).join(' '); } });
  }
  const TODAY = new Intl.DateTimeFormat('en-CA', { timeZone: R.timeZone }), $today = () => TODAY.format(new Date());
  /* a short date: 21.12 as always in Hebrew, in words in English, or in the format the owner set */
  function short(iso, year) {
    const [y, m, d] = String(iso).slice(0, 10).split('-'), n = (s) => String(Number(s));
    if (R.dateFormat === 'YMD') return (year ? y + '-' : '') + m + '-' + d; if (R.dateFormat) return (monthFirst ? [n(m), n(d)] : [n(d), n(m)]).concat(year ? y.slice(2) : []).join('/');
    return lang === 'he' ? n(d) + '.' + n(m) + (year ? '.' + y.slice(2) : '') : $d({ day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}), timeZone: 'UTC' }).format(new Date(y + '-' + m + '-' + d + 'T00:00:00Z'));
  }
  const cats = {}; for (const k in ALL.he) if (k.startsWith('cat.')) cats[k.slice(4)] = $t(k);
  /* the bank and the broker followed in detail. Without a name in the settings: the example owner's, and only in their country */
  const bank = () => (window.ARNAK_ME || {}).bankName || $t(R.country === 'IL' ? 'common.bankHapoalim' : 'common.myBank'), broker = () => (window.ARNAK_ME || {}).brokerName || (R.country === 'IL' ? 'Excellence' : $t('import.nameBroker'));
  /* the page's own markup: {{area.key}} in texts and attributes */
  function fill(root) {
    const put = (s) => s.replace(/\{\{([\w.-]+)\}\}/g, (all, k) => $t(k, { broker: broker() })), w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) { if (n.nodeType === 3) { if (n.data.includes('{{')) n.data = put(n.data); } else if (n.nodeName === 'SCRIPT') continue; else for (const a of n.attributes) if (a.value.includes('{{')) a.value = put(a.value); }
  }
  document.documentElement.style.setProperty('--partial', JSON.stringify($t('common.partial'))); document.documentElement.lang = lang; document.documentElement.dataset.lang = lang;
  /* places on the 24-column card grid are kept as in Hebrew, where the first card is on the right. In English they are mirrored on the way in and out, so one saved layout serves both */
  const side = (list) => (rtl || !list ? list : list.map((n) => (n.x == null ? n : { ...n, x: 24 - n.x - n.w })));
  window.$t = $t; window.$d = $d; window.$today = $today;
  window.ArnakText = { lang, rtl, dir: rtl ? 'rtl' : 'ltr', cats, sign, currency: R.currency, home: R.currency === 'ILS', timeZone: R.timeZone, country: R.country,
    /* how amounts and dates are written in the Sheet. An installation without a region keeps reading dates as 2026-12-31 only */
    read: { decimal: R.decimal || '', order: R.dateFormat || (R.country === 'US' ? 'MDY' : ''), dates: SET }, short, side, fill, bank, broker, missing, languages: [['he', 'עברית'], ['en', 'English']],
    follow() { const l = known(kept()); if (l && l !== lang) window.ArnakPlatform.restart(); },
    choose(l) { if (l === lang || !known(l)) return; window.ArnakState.set('language', l); const go = () => { if (kept() === l) window.ArnakPlatform.restart(); }; const t0 = Date.now(), wait = () => (window.ArnakState.status() === 'saving' && Date.now() - t0 < 4000 ? setTimeout(wait, 80) : go()); wait(); } };
})();
