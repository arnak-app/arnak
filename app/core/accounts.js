/* Arnak · what kind of account a row is, which cards to show, which bank lines are card bills. Decided once, here, for the computer and the phone.
   Pure functions: no page, no storage, no network. `me` is the owner's settings (window.ARNAK_ME); every setting is optional. */
(function (root) {
  const { PENSION, BANK, INVEST, ACCOUNT, SURE, SHORT, MAX, MOVED, FEE, BILLING, CARD_PAID, CARD, PLAIN, HE_CARD, HE_PAID, COMPANY, PAYING, NOT_CARD, AUTO, CREDIT, PAY, PRODUCT, OTHER, ISSUER, SENT, BROKER, PAID, LINE, SHOP, BOUGHT, NOT, BRANCH, SAVE, SHARES, AGENT, MY, OWN, TO, EXTRA, HOUSES, TWO_WORDS, FIRM, CODE } = typeof module !== 'undefined' && module.exports ? require('../rules/israel.js') : root.ArnakRules;      // the words: rules/israel.js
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
    /* only words that are on every bill, or the name of a card company */
    const words = (t) => t.split(/[^0-9a-zא-ת]+/i).filter(Boolean), auto = (t) => t.replace(/\bauto ?(pay|pmt)\b/gi, ' autopay ').replace(/\be ?(pay|payment|pmt)\b/gi, ' epay '), plain = (t) => words(auto(t).replace(COMPANY, ' ')).every((x) => PLAIN.test(x) || BILLING.test(x) || SHORT.test(x));
    if (!NOT_CARD.test(s)) {
      const a = auto(s), c = CARD.exec(a), h = HE_PAID.exec(s), before = c && words(c[1]).pop();
      if ((ISSUER.test(s) && !OTHER.test(a)) || (CREDIT.test(s) && !OTHER.test(a) && (AUTO.test(a) || /\bcrd x*\d{4}/i.test(s))) || (COMPANY.test(s) && !OTHER.test(a) && (AUTO.test(a) || (PAY.test(a) && plain(s.replace(PRODUCT, ' '))))) || CARD_PAID.test(s) || HE_CARD.test(s) || (h && plain(h[1])) || (c && plain(c[3]) && (/credit/i.test(c[2]) || PAYING.test(c[3]) || (/\b(pmt|payment|autopay|epay|bill)\b/i.test(c[1]) && !/^for$/i.test(before)))) || (COMPANY.test(s) && plain(s) && (PAYING.test(auto(s).replace(COMPANY, ' x ')) || !words(s.replace(COMPANY, ' ')).some((x) => !/^[\dx]+$/i.test(x))))) return true;
    }
    const w = s.split(/[^0-9a-zא-ת]+/i).filter(Boolean), short = w.filter((x) => SHORT.test(x)), rest = w.filter((x) => !SHORT.test(x)), moved = rest.some((x) => MOVED.test(x));
    return short.length > 0 && !(moved && short.some((x) => MAX.test(x))) && rest.every((x) => BILLING.test(x) || MOVED.test(x));
  }

  /* a bank line that moves money to the owner's investments: true, false, or 'maybe'. The word itself, or the name of the broker with a word that only a broker has, with a word for a transfer, or with nothing but words of a payment. A word of another business says that it isn't: 'Excellence Spa'. In Hebrew the name beside a word nobody knows is a question, in English another business */
  const invested = (text, note) => {
    if (note !== undefined) {
      const a = invested(text), said = str(note).toLowerCase().split(/[^0-9a-zא-ת]+/), no = said.findIndex((x) => NOT.test(x)), b = invested(note); if (a === true) return true; if ((a || b) && (said.some((x) => BOUGHT.test(x)) || no >= 0)) return false;
      return b === true || (a ? said.some((x) => BROKER.test(x) || SENT.test(x)) || a : b);
    }
    const w = str(text).toLowerCase().replace(/["'״׳]/g, '').replace(/direct debit/g, 'dd').replace(BRANCH, (_, x, name) => ' ' + (name || '')).split(/[^0-9a-zא-ת]+/).filter(Boolean), has = (re) => w.some((x) => re.test(x)); if (has(/^[ולבמהש]?השקע(ה|ות|ותיו|ותיי)?$/)) return true;
    const he = has(/^[ולבמהש]?אקסלנס$/), rest = w.filter((x) => !/^([ולבמהש]?אקסלנס|excellence|x*\d+)$/.test(x)); if ((!he && !has(/^excellence$/)) || has(SHOP)) return false;
    return has(BROKER) || has(SENT) || !rest.length || (has(PAID) && rest.every((x) => PAID.test(x) || LINE.test(x))) || (he && 'maybe');
  };

  /* a bank line that moves money to an account of the owner: true, false or 'maybe'. invested() first. Then a transfer to savings, to a broker or to an account in the Sheet (names), and nothing else in the line that says whose it is.
     With a word nobody knows it is a question ('Transfer to Levi brokers' may be a fee), and the Note answers it, as for invested(). One word of a name proves nothing: with an account called Max, 'Transfer to Max Cohen' is a payment to a person. The account that the money left ('from checking') says nothing either.
     A name that is there in full is enough, also when it is a goal: 'Transfer to House fund'. A company behind the word ('May Trading Ltd') is a question, unless the Sheet has the account by a name of two words */
  const moved = (text, note, names) => {
    const a = invested(text, note); if (a) return a; const say = (v) => str(v).toLowerCase().replace(/["'״׳]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), n = say(note), said = n.split(' '); let t = say(text).replace(CODE, '$1').replace(TWO_WORDS, ' ').replace(/ +/g, ' ').trim();
    if (said.some((x) => BOUGHT.test(x) || NOT.test(x))) return false;
    const plain = (x) => SAVE.test(x) || SHARES.test(x) || SENT.test(x) || PAID.test(x) || LINE.test(x) || MY.test(x) || EXTRA.test(x) || /^(\d+|(?=(\D*\d){4})[a-z\d]+)$/.test(x), firm = t.split(' ').some((x) => FIRM.test(x)) && !t.split(' ').some((x) => SAVE.test(x)), all = (v) => v.split(' ').filter(Boolean).every(plain), sure = said.some((x) => SAVE.test(x) || SHARES.test(x)); let maybe = false;
    if (OWN.test(t)) return all(t.replace(OWN, ' ')) || sure || 'maybe';
    t = t.replace(/(^| )from .*?(?= to |$)/, ' ').trim(); const l = t.split(' ').filter(Boolean), kept = l.some((x) => SAVE.test(x) || SHARES.test(x)), sent = /^to /.test(t) || l.some((x) => SENT.test(x) || MY.test(x)) || l.some((x) => (' ' + x).search(TO) === 0 && (SAVE.test(x) || SHARES.test(x))); if (!sent) return false;
    for (const x of (names || []).map(say)) {
      if (x.length < 3 || /^\d+$/.test(x)) continue; const row = ' ' + t + ' ', bare = row.replace(TO, ' '), at = bare.includes(' ' + x + ' ') ? bare : row; if (!at.includes(' ' + x + ' ')) continue;
      if (all(at.replace(' ' + x + ' ', ' '))) { if (!firm || x.includes(' ')) return true; maybe = true; } if (x.includes(' ')) maybe = true;
    }
    if (AGENT.test(t) || l.some((x) => SHOP.test(x)) || (!maybe && !kept)) return false; if (!firm && l.every((x) => plain(x) || HOUSES.test(x))) return true;
    return AGENT.test(n) ? false : sure || 'maybe';
  };

  /* money that only passes through the owner (ARNAK_ME.passThrough); without the setting nothing does */
  const passes = (text, me) => !!(me && me.passThrough && me.passThrough.test(text));

  /* the smallest amount worth a second look: unusual = a big purchase, repeat = the same amount twice. The owner's (ARNAK_ME.limits), else a round amount for a currency we know,
     else taken from the owner's own purchases: an amount in another currency is never converted by guessing */
  const KNOWN = { ILS: [250, 50], USD: [75, 15], EUR: [75, 15], GBP: [60, 12], CHF: [75, 15], CAD: [100, 20], AUD: [100, 20], NZD: [100, 20] };
  function limits(amounts, me, currency) {
    const own = (me && me.limits) || {}, k = KNOWN[currency], a = k ? [] : amounts.filter((v) => v > 0).sort((x, y) => x - y), mid = a.length ? a[a.length >> 1] : 0, pick = (v, back) => (typeof v === 'number' && v >= 0 ? v : back);
    return { unusual: pick(own.unusual, k ? k[0] : mid * 3), repeat: pick(own.repeat, k ? k[1] : mid / 2) };
  }

  const API = { invested, moved, limits, kind, holding, describe, card, cards, cardBill, passes };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.ArnakAccounts = API;
})(typeof window !== 'undefined' ? window : globalThis);
