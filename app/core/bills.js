/* Arnak · card bills that were paid while the purchases behind them were never added. The bill itself is not spending, because the purchases are counted one by one (accounts.js, calculations.js).
   Without them that money would disappear without a word. So the bill stays uncounted, never guessed and never counted twice, and its months are marked partial until the card's statement is added.
   First what the statements say themselves: purchases of one card in a row, refunds taken off, that add up to the bill to the cent are its purchases. Nothing else may use them.
   Any other bill uses up the oldest purchases of its card that no earlier bill has paid, in order of date, so that no purchase answers for two bills. It is covered when they make up most of it (ENOUGH).
   Which card: its number, its name or its bank in the line, the words of the Debts tab, or the same payment on the card's own statement. A line that names no card uses the purchases of the cards no other bill names. A line with the name of a card nobody added is that card's, never another's. */
(function () {
  'use strict';
  const A = window.ArnakAccounts, M = window.ArnakMoney, R = window.ArnakRecords, C = window.ArnakImportCash, W = window.ArnakImportWords.CASH_WORDS, ANY = '', ENOUGH = 0.85, LAG = 25, RECENT = 75, NEAR = 62;
  const TABS = ['transactions', 'bank', 'b_accounts', 'b_activity', 'b_debts', 'b_rates', 'b_imports'], day = (r) => String(r.date).slice(0, 10), low = (v) => window.ArnakImportFormats.wordOf(v).replace(/_/g, ' '), isDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d);
  const book = () => !!window.ARNAK_ME.book, read = () => ({ decimal: window.ArnakText.read.decimal, order: window.ArnakText.read.order }), NONE = [], EMPTY = { open: NONE, all: NONE, cards: NONE, debts: NONE }, back = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') - n * 864e5).toISOString().slice(0, 10);
  const name = (a) => low(String(a.name).split('·')[0].replace(/\d{4,}/g, ' ')), digits = (a) => (/(\d{4})\D*$/.exec(a.name) || [])[1] || '';
  const has = (t, w) => w.length > 2 && (' ' + t.replace(/[^\p{L}\p{N}]+/gu, ' ') + ' ').includes(' ' + w.replace(/[^\p{L}\p{N}]+/gu, ' ').trim() + ' ');
  /* a card's number in a bank's line: only where it is written as one, so that a reference number is never taken for a card */
  const numbered = (t) => (/(?:[*x•]{1,}|ending(?: in)?|ends(?: in)?|מסתיים ב-?|המסתיים ב-?|ספרות)\s*(\d{4})(?!\d)/i.exec(t) || [])[1] || '';
  /* card companies in a line. NETS are on cards of every company, so they never say that a card is another one */
  const BRANDS = { isracard: /isracard|ישראכרט/, cal: /\bcal\b|(^|[^א-ת])כאל(?![א-ת])/, max: /\bmax\b|leumi ?card|(^|[^א-ת])מקס(?![א-ת])|לאומי ?קארד/, chase: /\bchase\b/, citi: /\bciti/, capital: /capital ?one/, discover: /\bdiscover\b/, barclay: /barclay/, synchrony: /synchrony/, apple: /apple ?card|gs ?bank/, wells: /wells ?fargo/, bofa: /bank of america|\bbofa\b/, usbank: /\bus ?bank\b/, amex: /\bamex\b|american express|אמריקן אקספרס|אמקס/, diners: /diners|דיינרס/, visa: /\bvisa\b|ויזה/, master: /master ?card|מאסטר ?ק[אר]/ }, NETS = ['amex', 'diners', 'visa', 'master'];
  const brands = (t) => Object.keys(BRANDS).filter((k) => BRANDS[k].test(t)), meets = (a, b) => a.some((x) => b.includes(x)), firm = (l) => l.filter((x) => !NETS.includes(x)), issuer = (l) => l.filter((x) => x !== 'visa' && x !== 'master'), other = (a, b) => firm(a).length > 0 && firm(b).length > 0 && !meets(a, b);
  /* what is left of a line without the words that every company's bill has: the name of a card */
  const { PLAIN, BILLING } = window.ArnakRules;
  const named = (t) => t.split(/[^\p{L}\p{N}]+/u).some((w) => w.length > 1 && !/\d/.test(w) && !PLAIN.test(w) && !BILLING.test(w) && !/^[ולבמהש]?(ויזה|מאסטרקארד|מסטרקארד)$/.test(w));
  const marks = (t) => t.split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 3 && !/\d/.test(w) && !PLAIN.test(w) && !BILLING.test(w) && !/^[ולבמהש]?(ויזה|מאסטרקארד|מסטרקארד)$/.test(w) && !/^(cash|cashback|money|rewards?|union|federal|first|travel|active|blue|every(day)?|plus|points?|member|national|american|express|preferred|reserve|unlimited|signature|world|elite|silver|black|green|double|direct|limited|store|shop|savings?|אשראי|כסף|מועדון)$/.test(w));
  const BACK = /revers|return|reject|refund|void|nsf|החזר|ביטול|זיכוי|חזר|בוטל/;
  let last = null;

  /* read once with every row as its own purchase. When a card has equal rows of one day, once more with them as one purchase paid in parts, and that counts only when more bills then fit to the cent */
  function work(...l) { const a = settle(false, ...l); if (!a.alike) return a; const b = settle(true, ...l); return b.fit > a.fit ? b : a; }
  function settle(inParts, transactions, bank, accounts, activity, debts, rates, imports) {
    const me = window.ARNAK_ME, sheet = window.ArnakText.currency, P = M.book(R.rates(rates, read()).rows), value = (v, c, d) => (c === sheet ? v : M.convert(P, v, c, sheet, d));
    /* cards: key (the last 4 digits, else the account's ID) → buys: [{ date, amount, currency, v: in the Sheet's currency or null, f: the part no bill has paid yet }], back: refunds, paid: payments on its own statement */
    const cards = new Map(), at = (k) => cards.get(k) || cards.set(k, { key: k, ids: [], words: [], brands: [], buys: [], back: [], paid: [], rows: [], told: new Set(), from: 0, gave: 0, sum: 0, carry: 0 }).get(k), bills = [];
    const put = (c, date, amount, currency, from) => { if (!isDay(date) || !amount) return; const v = value(Math.abs(amount), currency, date); const x = { date, amount: Math.abs(amount), currency, v, f: 1 }; (amount > 0 ? c.buys : c.back).push(x); c.rows.push({ x, date, a: amount > 0 ? x.amount : -x.amount, currency, from }); };
    /* also what isn't spending: an investment paid by card, a purchase that isn't the owner's. The bill has them */
    for (const t of [...transactions, ...(window.mnNotMine || [])]) if (!t.book) put(at(A.card(t.card) || ANY), day(t), t.amount, sheet);
    const owed = R.debts(debts, read()).rows.filter((d) => d.card && d.cards.length), byDebt = (t) => owed.find((d) => d.words.some((w) => t.toLowerCase().includes(w.toLowerCase())));
    const accs = R.accounts(accounts, read()).rows, by = new Map(accs.map((a) => [a.id, a])), key = (a) => digits(a) || a.id, isCard = new Map(accs.map((a) => [a.id, C.isCard(a)])), called = [];
    for (const a of accs) if (isCard.get(a.id)) { const c = at(key(a)), n = name(a); c.ids.push(a.id); c.words.push(...[n, low(a.institution)].filter((w) => w.length > 2 && !/^(credit |debit )?cards?$|^כרטיס( אשראי)?$/.test(w))); c.brands.push(...brands(n + ' ' + low(a.institution))); if (n.length > 2) called.push(n); }
    for (const [k, v] of Object.entries(me.cards || {})) { const c = cards.get(A.card(k)); if (c && v) c.brands.push(...brands(low([v.src, v.name].join(' ')))); }
    /* money that came back: a bill the bank returned within days was never paid */
    const came = new Map(), into = (where, date, amount, what) => { const k = where + amount.toFixed(2); (came.get(k) || came.set(k, []).get(k)).push({ date, what, used: false }); };
    const add = (b) => { if (isDay(b.date)) bills.push({ ...b, t: low(b.what), v: value(b.amount, b.currency, b.date) }); };
    /* money that arrived in another of the owner's accounts, not a card: it paid no bill */
    const moved = activity.length > 1 ? window.mnMovements(activity, accounts, accs).rows : [], landed = new Map(); for (const x of moved) if (x.type === 'own_transfer' && x.amount > 0 && !isCard.get(x.account)) { const k = x.currency + x.amount.toFixed(2); (landed.get(k) || landed.set(k, []).get(k)).push(x); }
    const inside = (x) => (landed.get(x.currency + (-x.amount).toFixed(2)) || []).some((y) => y.account !== x.account && Math.abs(M.days(x.date, y.date)) <= 5);
    const judged = new Map(), pays = (note, category) => { const k = note + '|' + category; if (!judged.has(k)) { const t = low(note); judged.set(k, /^card bill$/i.test(String(category || '').trim()) || A.cardBill(note, me) || (!W.shop.test(t) && (W.bill.test(t) || W.billMaybe.test(t))) || called.some((w) => has(t, w))); } return judged.get(k); };
    for (const x of moved) {
      const a = by.get(x.account); if (!a || !R.CASH.includes(x.type) || !x.amount) continue; const card = isCard.get(a.id);
      /* what the card owed before its first line here: a bill that pays it needs no purchases */
      if (card) { const c = at(key(a)); c.sum += x.amount; if (x.balance != null && !c.opened) { c.opened = true; c.carry = Math.max(0, c.sum - x.balance); } }
      if (card) { if (x.balance != null) at(key(a)).told.add(x.import); if (x.type === 'spending') put(at(key(a)), day(x), -x.amount, x.currency, x.import); else if (x.type === 'own_transfer' && x.amount > 0) at(key(a)).paid.push({ date: day(x), amount: x.amount, currency: x.currency }); continue; }
      if (x.amount > 0) { into(a.id, day(x), x.amount, x.note); continue; } if (x.type === 'income' || A.passes(x.note, me)) continue;
      const debt = byDebt(x.note); if (debt || (x.type === 'own_transfer' && pays(x.note, x.category) && (/^card bill$/i.test(String(x.category || '').trim()) || !inside(x)))) add({ id: 'a' + x.row, tab: 'Activity', row: x.row, where: a.id, date: day(x), amount: -x.amount, currency: x.currency, what: x.note, debt });
    }
    for (const b of bank) {
      if (b.book || !(b.amount > 0) || /^bank check$/i.test(b.source)) continue; if (/^in$/i.test(b.dir)) { into('', day(b), b.amount, b.what); continue; } if (!/^out$/i.test(b.dir) || A.passes(b.what + ' ' + b.note, me)) continue;
      const debt = byDebt(b.what + ' ' + b.note); if (debt || A.cardBill(b.what, me)) add({ id: 'b' + b.row, tab: 'Bank', row: b.row, where: '', date: day(b), amount: b.amount, currency: sheet, what: b.what, debt });
    }
    const left = bills.filter((b) => { const m = (came.get(b.where + b.amount.toFixed(2)) || []).find((r) => !r.used && r.date >= b.date && M.days(b.date, r.date) <= 10 && (BACK.test(low(r.what)) || C.payee(r.what) === C.payee(b.what) || A.cardBill(r.what, me))); if (m) m.used = true; return !m; }).sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));
/* up to which day the records of each bank account go: its last line, or the day of a balance that was typed. '' = the Bank tab */
    const ends = new Map(), seen = (id, d) => { if (isDay(d) && !(ends.get(id) >= d)) ends.set(id, d); }; for (const a of accs) if (a.open && a.group === 'bank' && !isCard.get(a.id) && a.detail === 'value') seen(a.id, a.date); for (const x of moved) { const a = by.get(x.account); if (a && a.open && a.group === 'bank' && !isCard.get(x.account)) seen(x.account, day(x)); } for (const b of bank) if (!b.book) seen('', day(b));
    const typed = accs.filter((a) => a.open && a.group === 'bank' && !isCard.get(a.id) && a.detail === 'value' && isDay(a.date)).map((a) => a.date).sort()[0]; if (typed && ends.has('')) ends.set('', typed);          // the money is the typed balance then, not what the Bank tab says
    if (!left.length) return ends.size ? { ...EMPTY, cards: [...cards.values()].filter((c) => c.key !== ANY), ends } : EMPTY;

    const near = (a, b) => Math.abs(a - b) < 0.006, known = [...cards.values()].filter((c) => c.key !== ANY), loose = cards.get(ANY), order = (l) => l.sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));
    for (const c of cards.values()) { order(c.buys); order(c.back); order(c.rows); c.months = new Set(c.buys.map((x) => x.date.slice(0, 7))); }
    /* a purchase paid in parts: the card's company lists it in every statement again, with the day it was bought. Every bill has one of them */
    let alike = false; for (const c of cards.values()) {
      const g = new Map(); for (const x of c.rows) if (x.a >= 30) { const k = x.date + x.currency + x.a.toFixed(2); (g.get(k) || g.set(k, []).get(k)).push(x); }
      const out = new Set(); c.parts = []; for (const l of g.values()) if (l.length >= (sheet === 'ILS' ? 2 : 3)) { alike = true; if (!inParts) continue; c.parts.push({ date: l[0].date, amount: l[0].a, v: l[0].x.v, currency: l[0].currency, left: l.length }); l.forEach((x) => out.add(x)); }
      if (out.size) { const w = new Set([...out].map((x) => x.x)); c.rows = c.rows.filter((x) => !out.has(x)); c.buys = c.buys.filter((x) => !w.has(x)); }
    }
    const parts = (l, b) => l.flatMap((c) => c.parts || []).filter((p) => p.left > 0 && p.date <= b.date && p.currency === b.currency), partSum = (l, b) => parts(l, b).reduce((s, p) => s + p.amount, 0);
    const start = [...transactions, ...bank].map(day).filter(isDay).reduce((a, d) => (!a || d < a ? d : a), '') || left[0].date;

    /* the card each line names, if it does */
    for (const b of left) {
      const n = numbered(b.what); b.brands = brands(b.t); b.said = true;
      /* the same company in other words: 'Halifax Clarity' and HALIFAX CREDIT CARD share the one word that isn't on every bill */
      const paid = known.filter((c) => c.paid.some((p) => p.currency === b.currency && near(p.amount, b.amount) && Math.abs(M.days(p.date, b.date)) <= 5));
      if (b.debt) b.cards = b.debt.cards.map((k) => at(A.card(k))); else if (n) b.cards = cards.has(n) ? [cards.get(n)] : known.filter((c) => !/^\d{4}$/.test(c.key)); else b.cards = known.filter((c) => has(b.t, c.key.toLowerCase()) || c.words.some((w) => has(b.t, w)) || meets(issuer(c.brands), issuer(b.brands)));
      if (!b.cards.length && !n && !b.debt) { const mark = marks(b.t); const l = known.filter((c) => !other(c.brands, b.brands) && c.words.some((w) => marks(w).some((x) => mark.includes(x)))); if (l.length === 1) b.cards = l; }
      if (paid.length && !(n && cards.has(n))) b.cards = paid; if (!b.cards.length && !n) b.said = false;
      b.cards = b.cards.map((c) => (c.months ? c : Object.assign(c, { months: new Set() })));
    }
    /* purchases in a row that add up to the bill to the cent, refunds taken off: right after the ones of the bill before, or else about a month of them */
    const lines = new Map(), rowsOf = (l) => { const k = l.map((c) => c.key).join('|'); if (!lines.has(k)) lines.set(k, order(l.flatMap((c) => c.rows))); return lines.get(k); };
    /* one statement whose purchases are the bill to the cent: they are its purchases, whatever else was bought between them. An instalment is written on the day the card is charged, after the purchases of the next statement have begun */
    const bySheet = new Map(), filesOf = (c) => { if (!bySheet.has(c)) { const by = new Map(); for (const x of rowsOf([c])) if (x.from) (by.get(x.from) || by.set(x.from, []).get(x.from)).push(x); bySheet.set(c, [...by.values()]); } return bySheet.get(c); }, cents = (r) => Math.round(r.reduce((s, x) => s + x.a, 0) * 100);
    const ready = (c, b) => filesOf(c).filter((r) => !r.some((x) => x.done || x.currency !== b.currency) && r[r.length - 1].date <= b.date && r[r.length - 1].date >= back(b.date, 62)), statement = (l, b) => {
      const goal = Math.round(b.amount * 100); if (l.length === 1) return ready(l[0], b).find((r) => cents(r) === goal) || null;
      /* one line for several cards: one whole statement of each, or of some of them, and only one way to choose them */
      const lists = l.map((c) => ready(c, b).map((r) => [r, cents(r)])), hits = []; if (lists.reduce((n, x) => n * (x.length + 1), 1) > 5000) return null;
      const pick = (k, sum, got) => { if (k === lists.length) { if (sum === goal && got.length > 1) hits.push(got); return; } pick(k + 1, sum, got); for (const [r, v] of lists[k]) pick(k + 1, sum + v, [...got, r]); }; pick(0, 0, []); return hits.length === 1 ? order(hits[0].flat()) : null;
    };
    const exact = (l, b) => { const s = statement(l, b); if (s) return s; const p = partSum(l, b); return (p && p < b.amount ? run(l, b, b.amount - p) : null) || run(l, b, b.amount); };
    const run = (l, b, sum) => {
      const rows = rowsOf(l), old = back(b.date, 125), goal = Math.round(sum * 100); let e = rows.length - 1; while (e >= 0 && rows[e].date > b.date) e--; let best = null, few = 0; for (let k = e; k >= 0 && rows[k].date >= back(b.date, 62); k--) few++;
      for (let j = e; j >= 0 && rows[j].date >= back(b.date, 62); j--) {
        if (rows[j].done) continue; let s = 0;
        for (let i = j; i >= 0 && rows[i].date >= old && !rows[i].done && rows[i].currency === b.currency; i--) {
          s += Math.round(rows[i].a * 100); if (s !== goal) continue; const next = i === 0 || rows[i - 1].done, span = M.days(rows[i].date, rows[j].date); if (!next && few > 15 && (span < 18 || span > 40)) continue;
          const after = rows[j + 1]; if (after && !after.done && after.date <= back(b.date, 31)) continue; const v = (next ? 2 : 0) + (j > i ? 1 : 0); if (!best || v > best.v) best = { v, i, j };
        }
      }
      return best && rows.slice(best.i, best.j + 1);
    };
    const sole = known.length === 1 && left.every((o) => C.payee(o.what) === C.payee(left[0].what)), links = new Map(), take = (b, l, r) => { for (const x of r) x.done = true; b.ok = b.exact = true; const before = r.filter((x) => x.date < b.date); b.last = r[r.length - 1].date; b.lines = r.length; b.run = [r[0].date, (before.length && r[0].from && r.every((x) => x.from === r[0].from) ? before[before.length - 1] : r[r.length - 1]).date, b.date]; b.cards = l; for (const p of parts(l, b)) p.left--; if (l.length > 1) for (const c of l) { const own = r.filter((x) => c.rows.includes(x)); if (own.length && own[0].from && own.every((x) => x.from === own[0].from)) { const e = own.filter((x) => x.date < b.date).pop() || own[own.length - 1], run = [own[0].date, e.date, b.date]; (c.runs ??= []).push(run); (b.runOf ??= new Map()).set(c, run); } }
      if (l.length === 1) { (l[0].runs ??= []).push(b.run); if (!b.said && r.length > 1 && named(b.t)) links.set(C.payee(b.what), l[0]); } b.said = true; };
    for (const b of left) {
      b.names = b.said; const mine = b.said ? b.cards.map((c) => [c]) : known.filter((c) => !other(c.brands, b.brands)).map((c) => [c]), sets = [...mine, ...(b.said && b.cards.length > 1 ? [b.cards] : []), ...(loose ? [...mine.map((l) => [...l, loose]), [loose]] : [])];
      /* one purchase of the same sum on a card of another name is chance */
      for (const l of sets) { const r = exact(l, b); if (r && (r.length > 1 || b.said || sole || !named(b.t))) { take(b, l.filter((c) => c !== loose || l.length === 1), r); break; } }
      /* the same money was due on another card: covered, and nobody says which of them it paid */
      if (b.exact && !b.names) { const twin = mine.map((l) => l[0]).filter((c) => !b.cards.includes(c) && (near(c.carry, b.amount) || (near(-c.sum, b.amount)) || exact([c], b))); if (twin.length) { b.cards = [...b.cards, ...twin]; b.said = false; b.pool = true; } }
    }
    /* a bill whose neighbours fit to the cent, and itself doesn't (interest, a purchase that was written a few days late): the statement closes as many days before the bill as theirs did. What was bought between the two closings has to be about the bill */
    const byCard = (c) => left.filter((b) => b.said && b.cards.length === 1 && b.cards[0] === c);
    for (const c of known) {
      if (!(c.runs && c.runs.length)) continue; const l = byCard(c), lag = c.runs.map((r) => M.days(r[1], r[2])).sort((x, y) => x - y)[c.runs.length >> 1];
      l.forEach((b, i) => {
        if (b.exact || b.debt || !c.rows.length) return; const before = i ? M.days(l[i - 1].date, b.date) : 31, a = back(b.date, lag + (before >= 20 && before <= 45 ? before : 31)), z = back(b.date, lag); if (a < c.rows[0].date) return;
        const mine = c.rows.filter((x) => !x.done && x.date > a && x.date <= z && x.currency === b.currency), sum = mine.reduce((s, x) => s + x.a, 0) + partSum([c], b); if (!mine.length || sum < b.amount * ENOUGH || sum > b.amount / ENOUGH || gone(c, b.date)) return;
        for (const x of mine) x.done = true; for (const p of parts([c], b)) p.left--; b.ok = b.exact = true;
      });
    }
    for (const c of cards.values()) { const gone = new Set(c.rows.filter((x) => x.done).map((x) => x.x)); if (gone.size) { c.buys = c.buys.filter((x) => !gone.has(x)); c.back = c.back.filter((x) => !gone.has(x)); } }
    /* a line that turned out to be one card's bill is that card's every month */
    for (const b of left) { const c = !b.said && links.get(C.payee(b.what)); if (c) { b.cards = [c]; b.said = true; } }
    const around = (b, i, n, f) => { for (let k = i; k >= 0 && M.days(left[k].date, b.date) <= n; k--) f(left[k]); for (let k = i + 1; k < left.length && M.days(b.date, left[k].date) <= n; k++) f(left[k]); };
    left.forEach((b, i) => {
      if (b.said || b.exact) return; const taken = new Set(); around(b, i, NEAR, (o) => { if (o.said && C.payee(o.what) !== C.payee(b.what)) o.cards.forEach((c) => taken.add(c)); });
      /* the name of a card that nobody added: only a card without a name of its own may be it */
      const own = named(b.t), fits = known.filter((c) => c.buys.length && !other(c.brands, b.brands) && !(own && c.words.length)); b.cards = fits.filter((c) => !taken.has(c)); if (!b.cards.length && !b.brands.length) b.cards = fits; b.pool = true;
    });
    /* more card companies in the same weeks than cards with purchases: those that fit no card worst are the ones without */
    const lately = (c, b) => { const from = back(b.date, 45); let s = 0; for (let k = c.buys.length - 1; k >= 0 && c.buys[k].date >= from; k--) if (c.buys[k].date <= b.date) s += c.buys[k].v || 0; return s; }, far = (b) => (b.far ??= b.v == null ? 1 : Math.min(...b.cards.map((c) => Math.abs(lately(c, b) - b.v) / b.v)));
    left.forEach((b, i) => {
      if (!b.pool || !b.brands.length || !b.cards.length || (loose && loose.buys.length)) return; const best = new Map(); around(b, i, 20, (o) => { if (o.pool && o.brands.length && o.cards.length) { const k = o.brands[0]; if (!best.has(k) || far(o) < best.get(k)) best.set(k, far(o)); } });
      if (best.size > b.cards.length && [...best].sort((x, y) => x[1] - y[1]).findIndex((x) => x[0] === b.brands[0]) >= b.cards.length) b.cards = [];
    });

    /* what a card owed before its first line was bought before the records begin, and is nobody's total: the card's statements begin when the other records do, or the bill came in their first days. Else those purchases are missing */
    const begun = imports.length > 1 ? window.ArnakImportPlan.history({ Imports: imports, Activity: activity }, read()).filter((h) => h.live && h.from) : [];
    const early = (c, D) => { const first = [...c.rows.map((x) => x.date), ...c.paid.map((x) => x.date), ...begun.filter((h) => c.ids.includes(h.account)).map((h) => h.from)].filter(isDay).sort()[0] || ''; return M.days(start, back(D, 10)) <= 6 || (!!first && M.days(start, first) <= Math.max(8, quiet(c, D))); };
    /* in order of date: is what the cards bought, and no bill has paid yet, enough for this bill */
    for (const b of left) {
      if (b.exact) { for (const c of b.cards) c.billed = b.date; continue; }
      const use = b.cards.length && loose && !b.debt ? [...b.cards, loose] : !b.said && loose ? [loose] : b.cards, D = b.date, old = back(D, RECENT), late = back(D, LAG);
      for (const c of use) {
        while (c.gave < c.back.length && c.back[c.gave].date <= late) { const r = c.back[c.gave++]; let m = r.amount; for (let k = c.buys.length - 1; k >= c.from && m > 0.005; k--) { const x = c.buys[k]; if (x.date > r.date || x.currency !== r.currency || !x.f) continue; const g = Math.min(m, x.amount * x.f); x.f = Math.max(0, x.f - g / x.amount); m -= g; } }
        if (!c.billed || M.days(c.billed, D) > NEAR) { const cut = c.billed && c.billed < old && M.days(c.billed, D) <= 100 ? back(c.billed, 5) : old; while (c.from < c.buys.length && c.buys[c.from].date < cut) c.from++; }          // a bill every three months pays for all three
        while (c.from < c.buys.length && (c.buys[c.from].f < 0.001 || M.days(c.buys[c.from].date, D) > 800)) c.from++;
      }
      let l = []; for (const c of use) for (let k = c.from; k < c.buys.length && c.buys[k].date <= D; k++) if (c.buys[k].f > 0.001) l.push(c.buys[k]); order(l);
      const own = l.every((x) => x.currency === b.currency), amt = own ? b.amount : b.v, val = own ? (x) => x.amount * x.f : (x) => x.v * x.f, bought = use.flatMap((c) => c.buys), first = use.flatMap((c) => c.rows).reduce((a, x) => (!a || x.date < a ? x.date : a), '');
      const since = use.reduce((a, c) => (c.billed && c.billed > a ? c.billed : a), '') || back(D, 45), month = back(D, 28), young = since < month ? since : month, fresh = bought.some((x) => x.date <= D && x.date >= young);
      /* nothing was bought since the last bill: older leftovers don't speak for this one, except one big purchase that is being paid in parts */
      if (!fresh && amt != null) l = l.filter((x) => x.date >= old || (val(x) >= amt * ENOUGH && x.f < 1 && val(x) / x.f >= amt * 2));
      if (amt == null || (!own && l.some((x) => x.v == null))) { b.ok = l.some((x) => x.date >= old); if (b.ok) for (const x of l) if (x.date <= late) x.f = 0; }
      else {
        const paidIn = own ? parts(use, b) : []; for (const p of paidIn) p.left--; const sum = l.reduce((s, x) => s + val(x), 0) + paidIn.reduce((s, p) => s + p.amount, 0); b.ok = sum >= amt * ENOUGH;
        /* a statement left out between two others: weeks without a purchase on a card in regular use, and no point where what was bought adds up to the bill */
        if (b.ok && (hole(use, D) || (use.length === 1 && gone(use[0], D)))) { let s = 0; b.ok = l.some((x) => { s += val(x); return near(s, amt); }); }
        /* the first bill after the records begin paid for a time before them */
        /* or it paid what the card owed before its first line */
        const debtOf = use.filter((c) => c.carry > 0.005 && early(c, D)); let short = b.ok ? 0 : amt - sum; if (short > 0 && own && debtOf.length && debtOf.reduce((s, c) => s + c.carry, 0) >= short - amt * (1 - ENOUGH)) { b.ok = true; for (const c of debtOf) { const g = Math.min(c.carry, short); c.carry -= g; short -= g; } }
        const begin = !b.ok && first && M.days(start, first) <= Math.max(8, ...use.map((c) => quiet(c, D))) && M.days(first, D) <= 50 && !(use.length === 1 && gone(use[0], D)); let need = b.ok ? amt : Infinity;
        for (const x of l) { if (need <= 0.005 || (!b.ok && x.date > late)) break; const g = Math.min(need, val(x)), f = val(x) / x.f; x.f = Math.max(0, x.f - g / f); need -= g; }
        if (begin) b.ok = true;
      }
      for (const c of b.cards) c.billed = D;
    }
    /* the longest a card was ever without a purchase before a day, less one time that stands out */
    function quiet(c, D) { const g = []; for (let i = 1; i < c.rows.length; i++) if (c.rows[i].date <= D || i < 12) g.push(M.days(c.rows[i - 1].date, c.rows[i].date)); g.sort((x, y) => y - x); return Math.max(g[1] || 0, 3); }
    /* times without a purchase, much longer than this card ever has, since the last bill that is certain (or since the records begin): the days before and after. The time from its last purchase to 10 days before the bill is one too (last: true) */
    function gaps(c, D) { const end = (c.runs || []).map((r) => r[1]).filter((d) => d < D).sort().pop() || '', max = Math.max(10, quiet(c, D) * 1.5), o = [], l = c.rows.filter((x) => x.date <= D); for (let i = 1; i <= l.length; i++) { const z = l[i] ? l[i].date : back(D, 10); if (l[i - 1].date >= end && z >= back(D, 80) && M.days(l[i - 1].date, z) > max) o.push({ from: l[i - 1].date, to: z, last: !l[i] }); } return o; }
    function gone(c, D) { return gaps(c, D).some((g) => !g.last); }
    function hole(use, D) {
      const from = back(D, 130), l = order(use.flatMap((c) => { const o = []; for (let k = c.buys.length - 1; k >= 0; k--) { const x = c.buys[k]; if (x.date > D) continue; if (x.date < from) break; o.push(x); } return o; }));
      for (let i = 1; i < l.length; i++) if (M.days(l[i - 1].date, l[i].date) >= 27 && M.days(l[i].date, D) <= 45) { const b4 = l.filter((x) => x.date <= l[i - 1].date && M.days(x.date, l[i - 1].date) <= 30).length, aft = l.filter((x) => x.date >= l[i].date).length; if (b4 >= 4 && aft >= 3) return true; }
      return false;
    }

    /* its months: a bill pays for purchases made between about 55 and 10 days before it. Less the months whose purchases are all in other bills. Months before the first record are nobody's total */
    const out = [], begin = start.slice(0, 7), MN = window.MNH, whole = (c, m) => { const l = order([...(c.runs || [])].map((r) => ({ date: r[0], end: r[1] }))); let a = '', z = ''; for (const r of l) { if (!a || M.days(z, r.date) > 12) a = r.date; if (!z || r.end > z) z = r.end; if (a <= m + '-05' && z >= m + '-25') return true; } return false; };
    const span = (a, z) => { const o = []; for (let m = a; m <= z; m = MN.shift(m, 1)) o.push(m); return o; }, over = (m, a, z) => { const s = m + '-01', e = back(MN.shift(m, 1) + '-01', 1); return M.days(a > s ? a : s, z < e ? z : e) + 1; }, shut = left.filter((b) => !b.ok), many = new Map();
    for (const b of shut) {
      const wide = span(back(b.date, 55).slice(0, 7), back(b.date, 10).slice(0, 7)).filter((x) => x >= begin), all = wide.filter((x) => over(x, back(b.date, 55), back(b.date, 10)) > 6 || wide.length === 1), still = b.cards.length === 1 ? quiet(b.cards[0], b.date) + 2 : 0, holes = b.cards.length === 1 ? gaps(b.cards[0], b.date) : [], inGap = all.filter((x) => holes.some((g) => over(x, g.from, g.to) > still)), rest = inGap.length ? inGap : b.said || b.cards.length === 1 ? all.filter((x) => !b.cards.length || !b.cards.every((c) => whole(c, x))) : all, months = rest.length ? rest : all.length ? all : [b.date.slice(0, 7)];
      const k = b.cards.some((c) => c.rows.some((x) => x.date > back(b.date, 30))) ? '' : b.cards.map((c) => c.key).join('|') || C.payee(b.what); if (k) (many.get(k) || many.set(k, []).get(k)).push(b);
      out.push({ id: b.id, tab: b.tab, row: b.row, date: b.date, amount: b.amount, currency: b.currency, what: b.what, card: b.said && b.cards.length === 1 && /^\d{4}$/.test(b.cards[0].key) ? b.cards[0].key : '', months });
    }
    /* a card nobody added, with a name of its own or a bill every month, or one whose purchases stop before its last bill: this month has purchases of it too */
    const now = MN.thisMonth(); for (const l of many.values()) { const b = l[l.length - 1], o = out.find((x) => x.id === b.id); if ((b.said || named(b.t) || (l.length > 1 && M.days(l[l.length - 2].date, b.date) <= NEAR)) && M.days(b.date, $today()) <= 45) for (const m of span(b.date.slice(0, 7), now)) if (!o.months.includes(m)) o.months.push(m); }
    return { alike, fit: left.filter((b) => b.exact).length, open: out, all: left, ends, cards: known, debts: owed.map((d) => d.cards.map((x) => A.card(x))) };
  }

  /* bills without their purchases: [{ id, tab, row, date, amount, currency, what, card, months }] */
  const all = () => {
    const l = TABS.map((id) => { if (/^b_/.test(id) && !book()) return NONE; const d = dash.data(id); return d.status === 'ok' ? d.data : /^b_/.test(id) ? NONE : null; }); if (!l[0] || !l[1]) return EMPTY;
    const how = [window.ARNAK_ME.book ? 1 : 0, read().decimal, read().order, window.ArnakText.currency].join(); if (last && last.how === how && last.l.every((x, i) => x === l[i])) return last.r;
    last = { l, how, r: work(...l) }; return last.r;
  };
  window.mnBillsOpen = () => all().open;
  /* are the purchases of this card's account before and after a time without any all in bills that add up to the cent? Then nothing is missing between them: a statement left out has a bill of its own */
  window.mnCardWhole = (id, from, to) => { const c = all().cards.find((x) => x.ids.includes(id)), r = (c && c.runs) || []; return r.some((x) => x[0] <= from && x[1] >= back(from, 5)) && r.some((x) => x[1] >= to); };
  /* a day that is only the one the card was charged on, with an instalment or a fee: the bank paid it then or within 3 days, and nothing was bought in the days before; the same a month earlier. The statement's purchases end before it. → their last day, or '' */
  window.mnCardClosed = (id, day) => { const k = all(), c = k.cards.find((x) => x.ids.includes(id)), b = c && k.all.find((x) => x.exact && x.last === day && x.run && x.run[1] < day && x.cards.includes(c)); if (b) return ((b.runOf && b.runOf.get(c)) || b.run)[1]; const before = c && c.rows.filter((x) => x.date < day).map((x) => x.date).pop(); const last = (d) => c.rows.some((x) => x.date === d) && !c.rows.some((x) => x.date < d && M.days(x.date, d) < 5) && k.all.some((x) => x.date >= d && M.days(d, x.date) <= 3 && x.cards.includes(c)), month = back(day.slice(0, 8) + '01', 1).slice(0, 7) + day.slice(7);
    return before && last(day) && last(month) ? before : ''; };
  /* did a line of the bank pay this card of the Debts tab: true, false, or 'maybe' when the line doesn't say which card */
  window.mnBillFor = (move, d) => {
    if (!d.card) return false; const k = all(), b = k.all.find((x) => x.id === (move.book ? 'a' + (move.row - 1e6) : 'b' + move.row)); if (!b) return false; if (b.debt) return b.debt.id === d.id; const n = numbered(b.what); if (n && d.cards.length && k.debts.some((l) => l.includes(n))) return d.cards.some((x) => A.card(x) === n);          // the line has the number of a card in the Debts tab
    const mine = brands(low(d.name)); if (!b.said || !d.cards.length) return other(mine, b.brands) || (b.said && b.cards.length && !meets(firm(mine), firm(b.brands)) && !b.cards.some((c) => c.words.some((w) => has(low(d.name), w)))) ? false : 'maybe';
    const hit = b.cards.filter((c) => d.cards.some((x) => A.card(x) === c.key)); return !hit.length ? false : hit.length === b.cards.length ? true : 'maybe';
  };
  /* a card with a balance of its own (an account of the book): what the bank paid since its last movement. → { sum: to take off the debt, unsure: a bill that may have been this card's, or more than it owed } */
  window.mnCardPaid = (a, accounts = []) => {
    const none = { sum: 0, unsure: false }; if (!(a.moved || (a.detail === 'value' && a.at)) || a.unknown || a.value == null || !C.isCard(a)) return none; const k = all(), c = k.cards.find((x) => x.ids.includes(a.id)); if (!c) return none;
    const debt = Math.max(0, -a.value), some = k.cards.filter((x) => x.ids.length); let sum = 0, unsure = false;
    /* the balance the card's company printed last already knows of every payment before its day. After it: a payment that the card's own lines don't show is taken off */
    const at = a.printed || a.moved || a.at, moved = a.moved || a.at, sum2 = (l, f) => Math.round(l.reduce((s, x) => s + f(x), 0) * 100) / 100;
    /* bills of the day of that balance that are together what it says, to the cent: paid after it */
    const only = (b) => { const l = b.said ? b.cards : some.filter((x) => !other(x.brands, b.brands)); return l.length === 1 && l[0] === c; }, today = debt > 0 && !c.paid.length ? k.all.filter((b) => b.date === at && b.v != null && only(b)) : [], split = today.length > 1 && Math.abs(sum2(today, (b) => b.v) - debt) < 0.01;
    /* one line of the bank for several cards of a company: what their statements say is owed, together, to the cent */
    const shared = (b, l) => { if (l.length < 2 || b.v == null) return false; const o = l.map((x) => accounts.filter((y) => x.ids.includes(y.id))); return o.every((y) => y.length === 1 && y[0].value != null && (y[0].printed || '9') <= b.date) && !l.some((x) => x.paid.length) && Math.abs(sum2(o, (y) => Math.max(0, -y[0].value)) - b.v) < 0.01; };
    for (const b of k.all) {
      if (b.date <= back(at, 4) || c.paid.some((p) => p.currency === b.currency && Math.abs(p.amount - b.amount) < 0.006 && Math.abs(M.days(b.date, p.date)) <= 7)) continue;
      const fits = b.said ? b.cards : some.filter((x) => !other(x.brands, b.brands)); if (!fits.includes(c)) continue; if (b.date >= at && shared(b, fits.filter((x) => accounts.some((y) => x.ids.includes(y.id) && y.value < 0)))) { sum += debt; continue; } if (split && today.includes(b)) { sum += b.v; continue; }
      if (b.date === at && a.implied && !(b.exact && b.last === at) && b.v != null && Math.abs(b.v - a.implied.owed) < 0.01 && !(Math.abs(b.v - debt) < 0.01)) continue;          // it paid the statement before: this balance is without it already
      const whole = b.v != null && Math.abs(b.v - debt) < 0.01;
      /* paid on the very day of that balance, and the balance is what it paid to the cent, its last purchase with it: the balance is from before the payment */
      if (b.date <= at && whole && b.exact && b.lines > 1 && b.last === at && fits.length === 1 && !c.paid.length) { sum += b.v; continue; }
      if (b.date <= at) { if (c.paid.length || whole || (b.date === at && b.v != null && b.v <= debt + 0.01) || (b.date === at && fits.length > 1)) unsure = true; continue; }          // in the days of the last balance: it may hold the payment or not
      if (fits.length === 1 && b.v != null && (b.said || whole) && (b.date > moved || !c.paid.length)) sum += b.v; else unsure = true;
    }
    /* a newer statement without a balance that has purchases from before the last one: whether that balance has them isn't known */
    const files = new Map(); for (const x of c.rows) if (x.from && !c.told.has(x.from) && x.date <= $today()) { const f = files.get(x.from) || files.set(x.from, {}).get(x.from); if (x.date < at) f.old = true; if (x.date > at) f.late = true; } for (const f of files.values()) if (f.old && f.late) unsure = true;
    /* the card's statements say that a bill was paid, and the bank's own records end before that: its balance still has the money */
    const mine = k.all.filter((b) => b.cards.includes(c)), from = mine.length ? mine[mine.length - 1].where : null, reach = k.ends ? (from != null && k.ends.has(from) ? k.ends.get(from) : [...k.ends.values()].sort()[0]) || '' : '', of = mine.filter((b) => b.date <= reach), I = a.implied;          // the account that paid this card before, or else the one that is furthest behind
    /* the bill of that statement: its amount, alone or together with what the statements of the other cards in that line said */
    const its = (b) => b.date >= back(I.from, 5) && (b.v == null || Math.abs(b.v - I.owed) < 0.01 || (b.cards.length > 1 && Math.abs(sum2(accounts.filter((y) => y.implied && b.cards.some((x) => x.ids.includes(y.id)) && Math.abs(M.days(y.implied.from, I.from)) <= 7), (y) => y.implied.owed) - b.v) < 0.01));
    if (reach && ((I && I.to > reach && !of.some(its)) || c.paid.some((p) => p.date > reach && !of.some((b) => Math.abs(M.days(b.date, p.date)) <= 7 && Math.abs(b.amount - p.amount) < 0.006)))) unsure = true;
    return { sum: Math.min(sum, debt), unsure: unsure || sum > debt + 0.01 };
  };
  /* the same, a line for each month it leaves partial, in the shape of mnCashLost. id: one bill in two months is one bill. The day is the 1st, so that a comparison of the first days of a month knows of it too */
  window.mnBillsLost = () => window.mnBillsOpen().flatMap((b) => b.months.map((m) => ({ kind: 'spending', why: 'bill', id: b.id, date: m + '-01', amount: 1, category: '', card: b.card, was: -b.amount, currency: b.currency, what: b.what })));
  window.mnBillIssues = () => { const l = window.mnBillsOpen(); return ['Activity', 'Bank'].flatMap((tab) => { const mine = l.filter((b) => b.tab === tab); return mine.length ? [{ why: 'card_bill', text: 'data.card_bill', rows: mine.map((b) => b.row), n: mine.length, tab2: tab }] : []; }); };
})();
