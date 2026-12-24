/* Arnak · what kind of account a row is, which cards to show, which bank lines are card bills. Decided once, here, for the computer and the phone.
   Pure functions: no page, no storage, no network. `me` is the owner's settings (window.ARNAK_ME); every setting is optional. */
(function (root) {
  const { PENSION, BANK, INVEST, ACCOUNT, SURE, SHORT, MAX, MOVED, FEE, BILLING } = typeof module !== 'undefined' && module.exports ? require('../rules/israel.js') : root.ArnakRules;      // the words: rules/israel.js
  const $t = (k, v) => (root.$t ? root.$t(k, v) : k);
  const str = (v) => String(v == null ? '' : v);

  /* ---- accounts of the Investments tab ----
     main = the account the Ledger follows ("Excellence · …"), invest = another broker or shares held elsewhere, bank = another bank account or deposit,
     pension = pension, provident, study and other long-term savings (also anything not recognised). ARNAK_ME.accounts = { 'account as written': 'bank' } decides by hand */
  const word = (t) => (PENSION.test(t) ? 'pension' : BANK.test(t) ? 'bank' : INVEST.test(t) ? 'invest' : null);
  /* a row the Ledger already explains: 'Excellence · Name (SYMBOL)' or 'Excellence · Cash'. No setting moves it: the Ledger would bring the same holding back, and it would count twice */
  const holding = (r) => { const m = /^Excellence\s*·\s*(.*)$/i.exec(str(r.account).trim()); return !!m && !ACCOUNT.test(str(r.type)) && (/cash/i.test(m[1]) || /\((?=[^)]*[A-Z])[A-Z0-9][A-Z0-9.\-]{0,11}\)/.test(m[1]) || /^(?=\S*[A-Z])[A-Z0-9][A-Z0-9.\-]{0,11}(?=$|[\s·(])/.test(m[1])); };
  function kind(r, me) {
    const a = str(r.account).trim(), t = str(r.type), own = ((me && me.accounts) || {})[a], m = /^Excellence\s*(.*)$/i.exec(a);
    if (holding(r)) return 'main';
    if (['bank', 'pension', 'invest'].includes(own) || (own === 'main' && m)) return own;
    if (m) {
      if (PENSION.test(t)) return 'pension';
      /* 'Excellence 2', 'Excellence account 2 · …', or another name before the dot with the type of an account: a second account at the same broker. It has a value of its own and is no part of the Ledger's account */
      if (/^(?:account|acct|no|חשבון|תיק)?[\s.#·-]*\d+(?![\w&])/i.test(m[1]) || (m[1] && m[1][0] !== '·' && ACCOUNT.test(t))) return 'invest';
      return 'main';
    }
    return word(t) || word(a) || 'pension';
  }
  /* rows → the same rows in the same order with kind, key, name, sub, type. Three funds have a details window of their own (harel, menora, study): the first of each;
     a second one keeps its own name and never opens the first one's details */
  function describe(rows, me) {
    const used = new Set(), uniq = (k) => { let q = k, n = 2; while (used.has(q)) q = k + ' #' + n++; used.add(q); return q; };
    return rows.map((r) => {
      const k = kind(r, me), a = str(r.account), t = str(r.type) + ' ' + a, o = { ...r, kind: k, name: a, long: a, sub: r.holding, type: r.type, written: r.type };      // written: the type exactly as in the sheet
      let key = a;
      if (k === 'pension') {
        if (/Harel/i.test(a) && /pension/i.test(t) && !used.has('harel')) { key = 'harel'; Object.assign(o, { name: $t('funds.harel'), long: $t('funds.harelLong'), sub: $t('funds.fullPension'), type: $t('funds.pension') }); }
        else if (/Menora/i.test(a) && /gemel|provident/i.test(t) && !used.has('menora')) { key = 'menora'; Object.assign(o, { name: $t('funds.menora'), long: $t('funds.menoraLong'), sub: $t('funds.provident'), type: $t('funds.provident') }); }
        else if (/^Study fund/i.test(a) && /army/i.test(a) && !used.has('study')) { key = 'study'; Object.assign(o, { name: $t('funds.study'), long: $t('funds.studyLong'), sub: $t('funds.army'), type: $t('funds.study') }); }
      }
      o.key = uniq(key); return o;
    });
  }

  /* ---- cards ----
     a card is its last 4 digits, as text. A sheet cell or a setting may hold a number that lost its leading zeros */
  const card = (v) => { const s = str(v).trim(), d = s.replace(/\D/g, ''); return d.length >= 4 ? d.slice(-4) : /^\d+$/.test(s) ? d.padStart(4, '0') : ''; };
  /* which cards to show, in order: the owner's order, then the other cards in the settings, then cards seen in the purchases of the last year (newest first).
     seen = { '1234': 'last date used' }. A card in hiddenCards is never shown; a reference to a card nobody knows is skipped */
  function cards(me, seen, since) {
    const conf = {}, hidden = new Set(((me && me.hiddenCards) || []).map(card)), out = []; seen = seen || {};
    for (const [k, v] of Object.entries((me && me.cards) || {})) { const c = card(k); if (c) conf[c] = v || {}; }
    const add = (c) => { if (c && !hidden.has(c) && (conf[c] || c in seen) && !out.some((x) => x.id === c)) out.push({ id: c, src: (conf[c] && conf[c].src) || '', name: (conf[c] && conf[c].name) || '', last: seen[c] || '' }); };
    ((me && me.cardOrder) || []).map(card).forEach(add); Object.keys(conf).forEach(add);
    Object.keys(seen).filter((c) => !since || seen[c] >= since).sort((a, b) => (seen[a] < seen[b] ? 1 : -1)).forEach(add);
    return out;
  }

  /* ---- bank lines that pay a card bill ----
     their purchases are already counted one by one.
     SURE: a card company's full name. SHORT: a word that is also a person, a shop or a visa (מקס, כאל, ויזה, express…): it counts only when every other word of the line is billing language.
     So 'חיוב למקס' is a bill; 'העברה למקס כהן' and 'Pizza Express' are money that left. A fee is never a bill */
  function cardBill(what, me) {
    const s = str(what).replace(/["'״׳]/g, '').replace(/([א-ת])\.(?=[א-ת](?:[.\s]|$))/g, '$1').replace(/[\s\-–—_/]+/g, ' ').trim();
    if (me && me.cardBills && new RegExp(me.cardBills.source, me.cardBills.flags.replace(/[gy]/g, '')).test(str(what))) return true;
    if (FEE.test(s)) return false;
    if (SURE.test(s)) return true;
    const w = s.split(/[^0-9a-zא-ת]+/i).filter(Boolean), short = w.filter((x) => SHORT.test(x)), rest = w.filter((x) => !SHORT.test(x)), moved = rest.some((x) => MOVED.test(x));
    return short.length > 0 && !(moved && short.some((x) => MAX.test(x))) && rest.every((x) => BILLING.test(x) || MOVED.test(x));
  }

  /* money that only passes through the owner (ARNAK_ME.passThrough); without the setting nothing does */
  const passes = (text, me) => !!(me && me.passThrough && me.passThrough.test(text));

  /* the smallest amount worth a second look: unusual = a big purchase, repeat = the same amount twice. The owner's (ARNAK_ME.limits), else a round amount for a currency we know,
     else taken from the owner's own purchases: an amount in another currency is never converted by guessing */
  const KNOWN = { ILS: [250, 50], USD: [75, 15], EUR: [75, 15], GBP: [60, 12], CHF: [75, 15], CAD: [100, 20], AUD: [100, 20], NZD: [100, 20] };
  function limits(amounts, me, currency) {
    const own = (me && me.limits) || {}, k = KNOWN[currency], a = k ? [] : amounts.filter((v) => v > 0).sort((x, y) => x - y), mid = a.length ? a[a.length >> 1] : 0, pick = (v, back) => (typeof v === 'number' && v >= 0 ? v : back);
    return { unusual: pick(own.unusual, k ? k[0] : mid * 3), repeat: pick(own.repeat, k ? k[1] : mid / 2) };
  }

  const API = { limits, kind, holding, describe, card, cards, cardBill, passes };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.ArnakAccounts = API;
})(typeof window !== 'undefined' ? window : globalThis);
