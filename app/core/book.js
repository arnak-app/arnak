/* Arnak · the investment book: holdings, cash, cost, gains and debts of any number of accounts, each in its own currency. Pure functions: no page, no storage, no network.
   Input: clean rows from core/records.js, rates from core/money.js. Nothing here is written anywhere.
   · Every purchase is a lot with its own cost and day. Cost method per account: 'average' (a sale takes the same share of every lot) or 'fifo' (the oldest first).
   · Cost in the base currency uses the rate of the day of each purchase; value uses the rate of the day asked about. So a gain has two parts: price, and exchange rate.
   · What isn't known is null and named in missing; a total without it is partial. Unknown is never 0. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, M = node ? require('./money.js') : root.ArnakMoney, R = node ? require('./records.js') : root.ArnakRecords, TINY = 1e-6, CARD = /\bcards?\b|creditcard|mastercard|kreditkarte|carte de cr|tarjeta|כרטיס|אשראי/i;
  const plus = (a, b) => (a == null || b == null ? null : a + b), minus = (a, b) => (a == null || b == null ? null : a - b), sum = (list, f) => list.reduce((s, x) => plus(s, f(x)), 0);
  /* one day, one account: money and shares that arrive come before those that leave, and a split before the day's trades */
  const RANK = { cash_in_lieu: 6, deposit: 0, contribution: 0, employer_match: 0, transfer_in: 1, split: 2, fx: 3, dividend: 3, interest: 3, spending: 3, income: 3, own_transfer: 3, correction: 4, buy: 5, reinvest: 5, sell: 6, fee: 7, tax: 7, transfer_out: 8, withdrawal: 8 };
  const IN = new Set(['deposit', 'contribution', 'employer_match', 'withdrawal']);

  /* a price this many days old still counts, and the total says it isn't complete. 35: one monthly statement to the next */
  const STALE = 35;
  /* how long before its charge day a card's statement can come, in days */
  const AHEAD = 45, isCard = (a) => CARD.test(a.type) && !/debit|דביט/i.test(a.type);
  /* the lines of one holding, or of one currency, as one */
  const joined = (list) => { const m = new Map(); for (const p of list) { const k = p.symbol + '|' + p.currency, e = m.get(k); if (e) { e.quantity = plus(e.quantity, p.quantity); e.cost = plus(e.cost, p.cost); e.value = plus(e.value, p.value); e.price ??= p.price; } else m.set(k, { ...p }); } return [...m.values()]; };

  /* two statements of one bank account can share a day. Which line came first is told by the balances the bank printed: each one follows from the one before it. Where they don't tell: the statement that ends first, then the one that begins first, then the order of the rows.
     The order of the lines inside one statement never changes. Without this the balance could be the older one's, depending on which statement was added first */
  function statements(rows) {
    const ends = new Map(), byAcc = new Map(), out = rows.slice(), key = (r) => r.account + '|' + r.import;
    rows.forEach((r, i) => { if (!('balance' in r)) return; const acct = r.account + '|' + r.currency; /* an account in two currencies has a running balance in each */ const e = ends.get(key(r)); if (!e) ends.set(key(r), [r.date, r.date]); else { if (r.date < e[0]) e[0] = r.date; if (r.date > e[1]) e[1] = r.date; } const a = byAcc.get(acct) || byAcc.set(acct, new Map()).get(acct); (a.get(r.date) || a.set(r.date, []).get(r.date)).push(i); });
    const several = (at) => at.length > 1 && new Set(at.map((i) => rows[i].import)).size > 1;
    /* running: the balance after the lines so far, null when it isn't known. → [balance, whether the line fits] */
    const next = (run, r) => { const v = run == null ? null : run + (r.amount || 0); return r.balance == null ? [v, true] : [r.balance, v == null || Math.abs(v - r.balance) < 0.005]; };
    for (const days of byAcc.values()) {
      if (![...days.values()].some(several)) continue; let run = null; const list = [...days.keys()].sort();
      list.forEach((d, n) => {
        const at = days.get(d); let order = at;
        if (several(at)) {
          const e = (i) => ends.get(key(rows[i])), groups = new Map(); for (const i of at) (groups.get(rows[i].import) || groups.set(rows[i].import, []).get(rows[i].import)).push(i);
          const g = [...groups.values()].sort((p, q) => { const x = e(p[0]), y = e(q[0]); return x[1] < y[1] ? -1 : x[1] > y[1] ? 1 : x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : p[0] - q[0]; }), after = n + 1 < list.length && !several(days.get(list[n + 1])) ? days.get(list[n + 1])[0] : -1;
          let best = null, tries = 0; const pos = g.map(() => 0), path = [], go = (v, bad) => {
            if ((best && bad >= best.bad) || ++tries > 4000) return; if (path.length === at.length) { const b = bad + (after >= 0 && !next(v, rows[after])[1] ? 1 : 0); if (!best || b < best.bad) best = { bad: b, order: path.slice() }; return; }
            const from = path.length ? g.findIndex((l) => l.includes(path[path.length - 1])) : 0; for (let k = 0; k < g.length; k++) { const x = (from + k) % g.length; if (pos[x] >= g[x].length) continue; const i = g[x][pos[x]++], [w, fits] = next(v, rows[i]); path.push(i); go(w, bad + (fits ? 0 : 1)); path.pop(); pos[x]--; if (best && best.bad === 0) return; }
          };
          go(run, 0); order = best ? best.order : g.flat(); at.forEach((i, m) => { out[i] = rows[order[m]]; });
        }
        for (const i of order) run = next(run, rows[i])[0];
      });
    }
    return out;
  }

  /* what a price is a price of. A bond is usually priced for 100 of its face value, an option for one share of a hundred, so quantity × price isn't the money.
     Only what is written counts: the name or the type says that it is a bond or an option, and the money beside a price (the amount of a purchase or a sale without its fees, the value or the cost in a list) says how much one unit is. Nothing is concluded from a price alone.
     A bond or an option without such money, or a security whose money doesn't fit its price, is worth what a list prints for it, and otherwise has no value: it is named.
     → { per(symbol, price): the price of one unit, null when it can't be told, printed: rows of a list of holdings whose own value counts, unsure: symbols, issues } */
  const SHARE = /\b(stocks?|shares?|equit(y|ies)|etfs?|etns?|funds?|crypto\w*|reit|adr|common)\b|מניה|מניות|קרן|סל\b/i, DEBT = /\bbonds?\b|fixed income|\bnotes?\b|\bt-?bills?\b|treasur|\bgilts?\b|debenture|anleihe|obligation|municipal|\bmuni\b|certificate of deposit|\bcd\b|אג["״]?ח|מק["״]?מ|איגרת|אגרת/i, FUND = /\b(etf|etn|funds?|index|ishares|vanguard|spdr|invesco|wisdomtree|xtrackers|amundi|lyxor|vaneck|proshares|direxion|sicav|ucits)\b|קרן|(^|[^א-ת])סל(?![א-ת])/i;
  const COUPON = /\d(\.\d+)?\s?%.*(\b20\d\d\b|\d[/.]\d\d)|\b\d{1,2}([.,]\d+)?\s(\S+\s)?\d{1,2}[/.]\d{1,2}[/.]\d{2,4}\b|\bt-?bill\b|ממשל|שקלית|גליל/i, CALL = /\d.*\b(call|put)s?\b|\b(call|put)s?\b.*\d/i;
  /* sure: false when only a word of the name says it (Treasury Wine, CD Projekt) */
  const HARD = /\d(\.\d+)?\s?%.*(\b20\d\d\b|\d[/.]\d\d)/, CONTRACT = /^-?[A-Z]{1,6}\s*\d{6}[CP]\d{2,8}$|\b\d{1,2}\s?[A-Z]{3}\s?\d{2,4}\s+[\d.]+\s*[CP]\b|\b\d{1,2}\/\d{1,2}\/\d{2,4}\s+\$?[\d.]+\s*[CP]\b/i;
  const what = (x, s) => { const t = x.type || '', n = x.name || (/\s/.test(s) ? s : ''); if (CONTRACT.test(s) || CONTRACT.test(n) || /\boptions?\b|\bwarrants?\b|אופצי/i.test(t)) return 'option'; const fund = FUND.test(n) && !HARD.test(n); if (DEBT.test(t) && !SHARE.test(t)) return fund ? '' : 'bond'; if (t && SHARE.test(t)) return ''; if (fund) return ''; if (COUPON.test(n)) return 'bond'; return CALL.test(n) ? 'option' : DEBT.test(n) || /^\d{3}[0-9A-Z]{5}\d$/.test(s) ? 'maybe' : ''; };
  function units(positions, rows, sec) {
    const money = new Map(), by = new Map(), printed = new Map(), unsure = new Set(), issues = [], add = (s, x) => (money.get(s) || money.set(s, []).get(s)).push(x), held = [...positions, ...rows.filter((r) => r.type !== 'split')].filter((p) => p.symbol);
    for (const r of rows) if (['buy', 'sell', 'reinvest'].includes(r.type) && !r.worked && r.symbol && r.quantity && r.amount) { const fees = (r.fee || 0) + (r.tax || 0), sum = r.type === 'sell' ? r.amount + fees : -r.amount - fees; if (sum > 0) add(r.symbol, { date: r.date, price: r.price, n: Math.abs(r.quantity), sum, currency: r.currency }); }
    for (const p of positions) if (p.symbol && p.quantity && (p.value || p.cost)) add(p.symbol, { date: p.date, price: p.price, n: Math.abs(p.quantity), sum: Math.abs(p.value || p.cost), currency: p.currency, paid: !p.value });          // paid: what it cost says little of today's price, except for a bond
    /* how many units of money one unit of the price is, by the rows with both: the answer most of the money gives. A bond is priced for 1, 100, or a piece of 1,000 in hundreds, so what is near is that; an option is for a whole number of shares */
    const FEW = [0.01, 1, 10, 100];
    for (const s of new Set(held.map((p) => p.symbol))) {
      const x = sec.get(s) || {}, named = what(x, s), units = held.filter((p) => p.symbol === s && p.quantity), face = named === 'maybe' && units.length > 0 && units.every((p) => Math.abs(p.quantity) >= 1000 && !(p.price > 0 && (p.price < 20 || p.price > 160))), kind = named === 'maybe' ? (face ? 'bond' : '') : named, said = (money.get(s) || []).filter((m) => m.price > 0 && (kind === 'bond' || !m.paid)), all = said.reduce((t, m) => t + m.sum, 0), votes = new Map(); let k = null;
      for (const m of said) { const r = m.sum / (m.n * m.price), v = kind === 'option' ? [100, 50, 10, 5, 1, 0.01].find((q) => (r / q > 0.9 && r / q < 1.1) || (q >= 1 && Math.abs(m.sum - q * m.n * m.price) <= 2 * m.n + 10 && r / q > 0.5 && r / q < 2)) || r : FEW.find((q) => r / q > 0.6 && r / q < 1.6) || (r > 0.2 && r < 5 ? 1 : r); votes.set(v, (votes.get(v) || 0) + m.sum); }
      for (const [v, sum] of votes) if (sum > all / 2) k = v;
      /* the price is in agorot or pence and the money in shekels or pounds. Another price of it may be in either: the one near what one unit went for */
      if (kind !== 'bond' && k === 0.01 && said.every((m) => /^(ILS|GBP|ZAR)$/.test(m.currency))) { const m = said.filter((q) => { const r = q.sum / (q.n * q.price); return r < 0.02; }).sort((a, b) => (a.date < b.date ? 1 : -1))[0]; if (m) { by.set(s, { k, kind: 'cents', one: m.sum / m.n }); continue; } }
      if (!kind) {
        if (k == null && (money.get(s) || []).some((m) => m.paid && m.price > 0 && /^(ILS|GBP|ZAR)$/.test(m.currency) && Math.abs(Math.log(m.sum / (m.n * m.price * 0.01))) < 0.7)) { unsure.add(s); by.set(s, { k: null }); continue; }          // cost 8,000 and a price of 8,500 for 100 of them: a hundredfold rise, or agorot
        /* a share: its price is the price of one. Unless most of the money says something else by far; a price in agorot or pence in a row of shekels or pounds is no such thing, the money of the row counts there */
        const off = k != null && k !== 1 && said.some((m) => Math.abs(m.sum - m.n * m.price) > 50 && !(k === 0.01 && /^(ILS|GBP|ZAR)$/.test(m.currency))); if (!off) continue;
      } else {
        const prices = [x.live, x.typed, ...held.filter((p) => p.symbol === s).map((p) => p.price)].filter((v) => v > 0); if (!prices.length) continue; if (kind === 'bond' && k == null && prices.every((v) => v > 0.5 && v < 1.35)) k = 1;          // a bond at 0.985 is priced for one unit
        if (k != null && (kind === 'option' ? [1, 5, 10, 50, 100].includes(k) : FEW.includes(k))) { const one = said.filter((m) => Math.abs(Math.log(m.sum / (m.n * m.price * k))) < 0.5).sort((a, b) => (a.date < b.date ? 1 : -1))[0]; by.set(s, { k, kind, one: one ? one.sum / one.n : null }); continue; }
      }
      unsure.add(s); by.set(s, { k: null });
    }
    /* a bond doesn't move five times: a price that would say so is a price of something else */
    function per(s, price, own) { const e = by.get(s); if (!e || !(price > 0)) return price; if (e.k == null) return null; if (e.kind === 'cents') { if (own && (sec.get(s) || {}).hundredths) return price; const r = price / e.one; return r <= 5 ? price : r >= 25 ? price / 100 : null; }          // own: the price of the security itself, whose unit is written
      const v = price * e.k; if (e.kind !== 'bond' || !e.one || (v / e.one < 5 && v / e.one > 0.2)) return v; return price > 0.5 && price < 1.35 && price / e.one < 5 ? price : null; }
    const shown = new Set(); for (const p of positions) {
      if (!p.symbol || !p.quantity) continue; const own = p.value ? Math.abs(p.value / p.quantity) : null, one = per(p.symbol, p.price); if (own != null && (!(p.price > 0) || one == null || !(own / one < 5 && own / one > 0.2))) { printed.set(p, own); shown.add(p.symbol); continue; }
      if (one !== p.price) printed.set(p, one); if (own != null && Math.abs(own / one - 1) > 0.03 && Math.abs(own - one) * Math.abs(p.quantity) > 1) issues.push({ why: 'value_differs', account: p.account, row: p.row, what: p.symbol, about: p.symbol, partial: true });
    }
    for (const s of unsure) { if (shown.has(s) && !rows.some((r) => r.symbol === s)) continue; const mine = held.filter((q) => q.symbol === s); for (const id of new Set(mine.filter((q) => !('type' in q) || q.worked || Math.abs(mine.reduce((t, m) => ('type' in m && m.account === q.account ? t + m.quantity : t), 0)) > TINY).map((q) => q.account))) issues.push({ why: 'price_per_100', account: id, row: mine.find((q) => q.account === id).row, what: s, about: s, partial: true }); }
    return { per, printed, unsure, issues };
  }

  /* D: { accounts, activity, positions, securities, prices: { SYM: [[date, price]] }, rates (a book), base, day, today, bank: { value, date } }
     → { base, day, accounts: [...], total, issues } */
  function build(D) {
    const { accounts = [], securities = [], rates = {}, base, bank = null } = D, today = D.today || D.day, day = D.day || today, issues = [];
    const sec = new Map(securities.map((s) => [s.symbol, s])), conv = (v, c, d) => M.convert(rates, v, c, base, d), into = (v, a, b, d) => M.convert(rates, v, a, b, d);
    /* a security that changed its ticker is one security, under the name it has now. A former ticker that another security uses today belongs to that one */
    const was = new Map(); for (const s of securities) for (const f of s.former || []) if (!sec.has(f)) was.set(f, s.symbol); const named = (l) => (was.size ? l.map((r) => (was.has(r.symbol) ? { ...r, symbol: was.get(r.symbol) } : r)) : l), positions = named(D.positions || []), prices = was.size ? { ...D.prices } : D.prices || {}; for (const [f, s] of was) if (prices[f]) prices[s] = (prices[s] || []).concat(prices[f]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
    /* a card's statement comes before the day it is charged, and its last line can have that day: what it says is owed is owed already. Only for today, never for a day in the past */
    const cards = new Set(accounts.filter((a) => isCard(a)).map((a) => a.id)), ahead = new Set(), dueKey = (r) => r.account + '|' + (r.import || r.row); if (day === today) for (const r of D.activity || []) if (r.balance != null && r.date > today && M.days(today, r.date) <= AHEAD && cards.has(r.account)) ahead.add(dueKey(r)); const due = (r) => ahead.size > 0 && r.date > today && M.days(today, r.date) <= AHEAD && ahead.has(dueKey(r));
    const listed = new Set(accounts.map((a) => a.id)), done = R.settle(named(D.activity || []).filter((r) => r.date <= today || due(r))); for (const i of done.issues) if (listed.has(i.account)) issues.push(i);
    const all = statements(done.rows.filter((r) => r.date <= day || due(r))), led = new Set(accounts.filter((a) => a.detail === 'ledger').map((a) => a.id)), unit = units(positions.filter((p) => listed.has(p.account)), all.filter((r) => listed.has(r.account) && !led.has(r.account)), sec), per = unit.per; issues.push(...unit.issues);
    /* an amount that was worked out from quantity × price has the same mistake in it as the price */
    const rows = all.map((r) => { const p = r.worked ? per(r.symbol, r.price) : 0, fees = (r.fee || 0) + (r.tax || 0); if (p == null) return { ...r, amount: null }; return p && p !== r.price ? { ...r, amount: r.type === 'sell' ? -r.quantity * p - fees : -(r.quantity * p + fees) } : r; }), own = {}; for (const r of rows) if (r.symbol && r.quantity && r.type !== 'split') own[r.symbol] ??= (sec.get(r.symbol) || {}).currency || r.currency;
    const curOf = (s, back) => (sec.get(s) || {}).currency || own[s] || back;

    /* money and shares moved between the owner's own accounts: two rows with one link. They are not deposits, and shares keep their lots */
    const links = {}, pair = new Map(); for (const r of rows) if (r.link && /^transfer/.test(r.type)) (links[r.link] ??= []).push(r);
    for (const k in links) { const l = links[k], o = l.filter((r) => r.type === 'transfer_out'), i = l.filter((r) => r.type === 'transfer_in'); if (o.length === 1 && i.length === 1 && o[0].account !== i[0].account && o[0].symbol === i[0].symbol && Math.abs(o[0].quantity + i[0].quantity) < TINY) { pair.set(o[0], i[0]); pair.set(i[0], o[0]); } else issues.push({ why: 'half_transfer', account: l[0].account, row: l[0].row, what: k, partial: true }); }
    /* an exchange is money out in one currency and money in in another, on one day or by one link */
    const fx = {}; for (const r of rows) if (r.type === 'fx') (fx[r.account + '|' + (r.link || r.date)] ??= []).push(r); for (const k in fx) { const l = fx[k]; if (!(l.some((r) => r.amount > 0) && l.some((r) => r.amount < 0) && new Set(l.map((r) => r.currency)).size > 1)) issues.push({ why: 'half_exchange', account: l[0].account, row: l[0].row, what: l[0].date, partial: true }); }
    /* the same thing twice: said, not decided. Two equal purchases on one day can be real */
    const twin = new Map(); for (const r of rows) { const k = [r.account, r.date, r.type, r.symbol, r.quantity, r.amount, r.currency].join('|'); if (r.sure !== true && twin.has(k)) issues.push({ why: 'maybe_repeated', account: r.account, row: r.row, what: 'row ' + twin.get(k) }); else twin.set(k, r.row); }
    /* a reinvested dividend that the broker writes in one line: the money for it was the dividend. With a dividend of its own nearby, that one is counted */
    { const paid = new Map(); for (const r of rows) if (r.type === 'dividend') { const k = r.account + '|' + r.symbol; if (paid.has(k)) paid.get(k).push(r); else paid.set(k, [r]); } for (const r of rows.slice()) if (r.type === 'reinvest' && r.amount && !(paid.get(r.account + '|' + r.symbol) || []).some((x) => Math.abs(M.days(x.date, r.date)) <= 10) && !(paid.get(r.account + '|') || []).some((x) => Math.abs(M.days(x.date, r.date)) <= 10 && x.amount >= -r.amount - 0.005)) rows.push({ ...r, type: 'dividend', quantity: 0, price: null, amount: -r.amount, fee: 0, tax: 0 }); }
    /* one symbol priced in two currencies can be two companies (BP in London and in New York are not one price). The owner says so in Securities; until then nothing is worked out from it */
    const odd = new Set(), book = new Set(accounts.filter((a) => a.detail === 'ledger').map((a) => a.id)); for (const r of rows.concat(positions.filter((p) => p.date <= day))) if (r.symbol && r.price != null && r.quantity && r.type !== 'split' && !book.has(r.account) && listed.has(r.account)) { const c = curOf(r.symbol, r.currency), k = r.account + '|' + r.symbol; if (r.currency !== c && !((sec.get(r.symbol) || {}).also || []).includes(r.currency) && !odd.has(k)) { odd.add(k); issues.push({ why: 'two_markets', account: r.account, row: r.row, what: r.symbol, about: r.symbol, partial: true }); } }
    /* the days on which the number of shares changed by a split: the account's own, else what another account says */
    const splits = {}; for (const r of rows) if (r.type === 'split') ((splits[r.symbol] ??= {})[r.account] ??= []).push(r.date);
    const splitDays = (s, a) => { const x = splits[s]; return !x ? [] : x[a] || Object.values(x)[0]; }, crossed = (s, a, p, q) => { const lo = p < q ? p : q, hi = p < q ? q : p; return splitDays(s, a).some((d) => d > lo && d <= hi); };
    /* shares held before a split that this account never got */
    const unsplit = (s, a) => { const x = splits[s]; if (!x || x[a]) return false; const d = Object.values(x)[0].at(-1); let n = 0; for (const r of rows) if (r.account === a && r.symbol === s && r.date < d) n += r.quantity; return n > TINY; };
    for (const o of rows) if (o.type === 'transfer_out' && !pair.has(o)) { const i = rows.find((r) => r.type === 'transfer_in' && !pair.has(r) && r.account !== o.account && r.symbol === o.symbol && (o.symbol ? Math.abs(r.quantity + o.quantity) < TINY : r.currency === o.currency && Math.abs(r.amount + o.amount) < 0.005) && Math.abs(M.days(o.date, r.date)) <= 7); if (i) issues.push({ why: 'maybe_linked', account: o.account, row: o.row, what: 'row ' + i.row }); }

    const S = {}; for (const a of accounts) S[a.id] = { a, cash: {}, pos: {}, flows: [], did: 0, income: { dividends: 0, interest: 0, fees: 0, taxes: 0 }, native: {} };
    const when = (r) => { const p = pair.get(r); return p && p.date > r.date ? p.date : r.date; }, ledger = new Set(accounts.filter((a) => a.detail === 'ledger').map((a) => a.id));
    const line = rows.map((r, i) => ({ r, d: when(r), i })).sort((x, y) => (x.d < y.d ? -1 : x.d > y.d ? 1 : 0) || (ledger.has(x.r.account) && ledger.has(y.r.account) ? x.i - y.i : (pair.has(x.r) && pair.get(x.r) === y.r ? (x.r.type === 'transfer_out' ? -1 : 1) : RANK[x.r.type] - RANK[y.r.type]) || x.i - y.i));
    /* a statement can list a same-day sale above its purchase: that purchase counts first */
    { const held = {}; for (let i = 0; i < line.length; i++) { const r = line[i].r, k = r.account + '|' + r.symbol; if (ledger.has(r.account) && r.quantity < 0 && (held[k] || 0) + r.quantity < -TINY) { const j = line.findIndex((x, n) => n > i && x.d === line[i].d && x.r.account === r.account && x.r.symbol === r.symbol && x.r.quantity > 0); if (j > 0) { line.splice(i, 0, line.splice(j, 1)[0]); i--; continue; } } if (r.symbol && r.quantity) held[k] = (held[k] || 0) + r.quantity; } }
    const moving = new Map(), until = new Map(); for (const { r } of line) if (r.import && 'balance' in r) { const k = r.account + '|' + r.import; if (!(until.get(k) >= r.date)) until.set(k, r.date); }          // the last day of each statement: lines of a later one aren't in the balance of an earlier one
    for (const { r } of line) {
      const s = S[r.account]; if (!s) continue; s.did++;
      if (r.amount) s.cash[r.currency] = (s.cash[r.currency] || 0) + r.amount;
      /* a bank account or a card: the balance the bank wrote beside a movement is the balance. One that doesn't follow from the one before it: movements are missing between them. A card's statement that lists its purchases and no payment: owing less than they add up to, by no more than was owed before, is the bill that was paid. Where every line has its balance, a payment has a line of its own; rows without an import number count as one statement within 20 days */
      if ('balance' in r) {
        s.bank = true; s.moved = r.date; const own = (s.stated ??= {})[r.currency]; if (own && r.type === 'own_transfer' && r.amount > 0) own.paid = true;
        if (r.balance != null) {
          const off = r.balance - (s.cash[r.currency] || 0) - (own && isCard(s.a) && r.import && r.import !== own.from ? ((own.early || {})[r.import] || 0) : 0) + (own && isCard(s.a) ? Object.entries(s.since || {}).reduce((t, [i, v]) => (i !== r.import && until.get(r.account + '|' + i) > r.date ? t + v : t), 0) : 0), bill = own && off > 0 && off <= own.owed + 0.005 && !own.paid && !(own.lines === 0 && r.import === own.from && (r.import || Math.abs(M.days(own.at, r.date)) <= 20)) && isCard(s.a);
          if (own && Math.abs(off) > 0.005 && !bill) issues.push({ why: 'balance_gap', account: r.account, row: r.row, what: r.date });
          s.cash[r.currency] = r.balance; s.known = r.date; s.stated[r.currency] = { paid: false, owed: Math.max(0, -r.balance), lines: 0, from: r.import, at: r.date, early: s.since }; s.since = {}; if (bill && Math.abs(off) > 0.005) s.implied = { from: own.at, to: r.date, owed: own.owed };
        } else { if (own) own.lines++; if (r.import && r.amount) (s.since ??= {})[r.import] = (s.since[r.import] || 0) + r.amount; }
      }
      if (IN.has(r.type) || (/^transfer/.test(r.type) && !r.symbol && !pair.has(r))) s.flows.push({ date: r.date, type: r.type, amount: r.amount, currency: r.currency, base: conv(r.amount, r.currency, r.date) });
      const c = r.symbol ? curOf(r.symbol, r.currency) : '', p = r.symbol ? (s.pos[r.symbol] ??= { symbol: r.symbol, currency: c, lots: [], realized: 0, realizedBase: 0, realizedPrice: 0, realizedFx: 0, dividends: 0, dividendsBase: 0, fees: 0, feesBase: 0, taxes: 0, taxesBase: 0, bought: 0, sold: 0, soldUnits: 0, soldFor: 0, soldCost: 0, soldCostBase: 0, first: r.date, last: r.date, oversold: false }) : null;
      if (r.type === 'cash_in_lieu') {
        /* money for a fraction. The fraction leaves only when the account still shows it; its cost goes with it */
        const n = p.lots.reduce((t, l) => t + l.quantity, 0), q = -r.quantity, part = q > 0 && n > 0 && Math.abs(n - Math.floor(n + TINY) - q) < 1e-3 ? q / n : 0, none = part ? 0 : (s.kept ??= new Set()).add(r), got = into(r.amount, r.currency, p.currency, r.date), gotBase = conv(r.amount, r.currency, r.date), cost = part ? sum(p.lots, (l) => l.cost) : 0, base0 = part ? sum(p.lots, (l) => l.base) : 0, gain = minus(got, cost == null ? null : cost * part), gainBase = minus(gotBase, base0 == null ? null : base0 * part), byPrice = conv(gain, p.currency, r.date);
        if (part) { for (const l of p.lots) { l.quantity -= l.quantity * part; l.cost = minus(l.cost, l.cost == null ? null : l.cost * part); l.base = minus(l.base, l.base == null ? null : l.base * part); } p.sold += q; p.soldUnits += q; p.soldFor = plus(p.soldFor, got); p.soldCost = plus(p.soldCost, cost == null ? null : cost * part); p.soldCostBase = plus(p.soldCostBase, base0 == null ? null : base0 * part); } p.last = r.date; p.realized = plus(p.realized, gain); p.realizedBase = plus(p.realizedBase, gainBase); p.realizedPrice = plus(p.realizedPrice, byPrice); p.realizedFx = plus(p.realizedFx, minus(gainBase, byPrice)); continue;
      }
      const kind = { dividend: 'dividends', interest: 'interest', fee: 'fees', tax: 'taxes' }[r.type];
      if (kind) { const b = conv(r.amount, r.currency, r.date); s.income[kind] = plus(s.income[kind], b); (s.native[r.currency] ??= { dividends: 0, interest: 0, fees: 0, taxes: 0 })[kind] += r.amount; if (p && kind !== 'interest') { p[kind] = plus(p[kind], into(r.amount, r.currency, p.currency, r.date)); p[kind + 'Base'] = plus(p[kind + 'Base'], b); } continue; }
      if (!p || !r.quantity) continue; p.last = r.date;
      const held = p.lots.reduce((n, l) => n + l.quantity, 0);
      if (r.type === 'split') { if (held < TINY || held + r.quantity < TINY) { issues.push({ why: 'split_of_nothing', account: r.account, row: r.row, what: r.symbol }); continue; } const k = (held + r.quantity) / held; for (const l of p.lots) l.quantity *= k; p.soldUnits *= k; continue; }
      if (r.quantity > 0) {
        const from = pair.get(r); if (from && moving.has(from)) { p.lots.push(...moving.get(from)); moving.delete(from); p.lots.sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0)); continue; }
        /* shares moved in from elsewhere cost what they cost there, when the row says so; the rate is the one of the day they arrived */
        const paid = r.type === 'transfer_in' ? (r.price == null || per(r.symbol, r.price) == null ? null : r.quantity * per(r.symbol, r.price)) : r.amount == null && (r.type === 'correction' || r.worked) ? null : -(r.amount || 0);
        p.bought += r.quantity; p.lots.push({ date: r.date, quantity: r.quantity, cost: into(paid, r.currency, p.currency, r.date), base: conv(paid, r.currency, r.date) }); continue;
      }
      /* something leaves */
      let left = -r.quantity; if (left > held + TINY) { p.oversold = true; issues.push({ why: 'oversold', account: r.account, row: r.row, what: r.symbol, about: r.symbol, partial: true }); left = held; }
      const out = [], take = (l, q) => { const k = l.quantity > 0 ? q / l.quantity : 0, piece = { date: l.date, quantity: q, cost: l.cost == null ? null : l.cost * k, base: l.base == null ? null : l.base * k }; l.quantity -= q; l.cost = minus(l.cost, piece.cost); l.base = minus(l.base, piece.base); out.push(piece); };
      if (s.a.method === 'fifo') { let n = left; for (const l of p.lots) { if (n < TINY) break; const q = Math.min(l.quantity, n); take(l, q); n -= q; } } else for (const l of p.lots) take(l, held > 0 ? l.quantity * left / held : 0);
      p.lots = p.lots.filter((l) => l.quantity > TINY / 10); if (p.lots.reduce((n, l) => n + l.quantity, 0) < TINY) p.lots = [];
      if (r.type === 'transfer_out') { if (pair.has(r)) moving.set(r, out); continue; }
      const got = r.amount == null && r.worked ? null : r.amount || 0, cost = sum(out, (l) => l.cost), costBase = sum(out, (l) => l.base), gain = minus(into(got, r.currency, p.currency, r.date), cost), gainBase = minus(conv(got, r.currency, r.date), costBase), byPrice = conv(gain, p.currency, r.date);
      /* what was sold, for how much and what it had cost. The units count in the shares of today, as the splits since then left them */
      p.sold += left; p.soldUnits += left; p.soldFor = plus(p.soldFor, into(got, r.currency, p.currency, r.date)); p.soldCost = plus(p.soldCost, cost); p.soldCostBase = plus(p.soldCostBase, costBase); p.realized = plus(p.realized, gain); p.realizedBase = plus(p.realizedBase, gainBase); p.realizedPrice = plus(p.realizedPrice, byPrice); p.realizedFx = plus(p.realizedFx, minus(gainBase, byPrice));
    }

    /* a price from before a split belongs to other shares than the ones held after it, and is never used for them. at: the day the number of shares is from
       the price of a security on the day: live (only for today), else the newest dated one from the Prices tab, a broker's file or the owner; it says from when it is */
    const told = new Map(); for (const q of positions) if (q.symbol && (q.price > 0 || unit.printed.has(q)) && unit.printed.get(q) !== null) (told.get(q.symbol) || told.set(q.symbol, []).get(q.symbol)).push(unit.printed.has(q) ? { ...q, price: unit.printed.get(q) } : q);
    const upTo = (l, d) => { let lo = 0, hi = l.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (l[m][0] <= d) { r = m; lo = m + 1; } else hi = m - 1; } return l[r]; };
    const priceOf = (s, c, a, at, day = D.day || today) => {
      const x = sec.get(s) || {}, cand = []; if (day === today && x.live && per(s, x.live, true) != null && !crossed(s, a, x.liveDate || day, at)) return { price: per(s, x.live, true), currency: x.currency, from: 'live', at: x.liveDate || day };
      const h = upTo(prices[s] || [], day); if (h && per(s, h[1], true) != null) cand.push({ price: per(s, h[1], true), currency: curOf(s, c), from: 'history', at: h[0] }); for (const q of told.get(s) || []) if (q.date <= day) cand.push({ price: q.price, currency: q.currency, from: 'broker', at: q.date }); if (x.typed && x.typedDate && x.typedDate <= day && per(s, x.typed, true) != null) cand.push({ price: per(s, x.typed, true), currency: x.currency, from: 'typed', at: x.typedDate });
      const l = cand.filter((q) => !crossed(s, a, q.at, at)).sort((p, q) => (p.at < q.at ? 1 : p.at > q.at ? -1 : 0)); return l[0] || { price: null, currency: curOf(s, c), from: cand.length || (x.live && per(s, x.live, true) != null) ? 'split' : [x.live, x.typed].some((v) => v > 0 && per(s, v) == null) ? 'unit' : 'none', at: '' };
    };
    const holding = (a, at, symbol, currency, quantity, cost, costBase, more) => {
      let q = priceOf(symbol, currency, a, at); if (q.from === 'split') issues.push({ why: 'price_before_split', account: a, what: symbol, about: symbol, partial: true }); if (unsplit(symbol, a) && at === day) { issues.push({ why: 'split_missing', account: a, what: symbol, about: symbol, partial: true }); q = { ...q, price: null, from: 'none', at: '' }; } if (q.from === 'unit' && !issues.some((i) => i.why === 'price_per_100' && i.account === a && i.about === symbol)) issues.push({ why: 'price_per_100', account: a, what: symbol, about: symbol, partial: true }); if (odd.has(a + '|' + symbol)) q = { ...q, price: null, from: 'none', at: '' };
      const price = q.price == null ? null : q.currency === currency ? q.price : into(q.price, q.currency, currency, day), value = price == null ? null : quantity * price, valueBase = conv(value, currency, day), gain = minus(value, cost), gainBase = minus(valueBase, costBase), byPrice = conv(gain, currency, day), x = sec.get(symbol) || {};
      return { symbol, name: x.name || symbol, type: x.type || '', currency, quantity, price, priceFrom: q.from, priceAt: q.at, old: !!q.at && M.days(q.at, day) > 7, stale: !!q.at && M.days(q.at, day) > STALE, value, valueBase, cost, costBase, gain, gainBase, gainPrice: byPrice, gainFx: minus(gainBase, byPrice), ...more };
    };

    const out = accounts.map((a) => {
      const s = S[a.id], o = { id: a.id, name: a.name, institution: a.institution, type: a.type, group: a.group, currency: a.currency, tax: a.tax, detail: a.detail, method: a.method, open: a.open, holdings: [], closed: [], cash: [], missing: [], costMissing: [], stale: [], doubt: [], at: day };
      const cash = (currency, amount) => { if (Math.abs(amount) >= 0.005) o.cash.push({ currency, amount: M.cents(amount), base: conv(M.cents(amount), currency, day) }); };
      if (a.detail === 'value' || a.detail === 'bank') { const v = a.detail === 'bank' ? bank && bank.value : a.date && a.date <= day ? a.value : null; o.at = a.detail === 'bank' ? (bank && bank.date) || '' : a.date; o.own = v == null ? null : v; o.value = conv(o.own, a.currency, day); o.cost = o.gain = null; if (o.value == null) o.missing.push(a.name); return o; }
      if (a.detail === 'positions') {
        const mine = positions.filter((p) => p.account === a.id && p.date <= day); o.at = mine.length ? mine[0].date : ''; if (!mine.length) o.missing.push(a.name);
        for (const p of joined(mine)) { if (!p.symbol) { cash(p.currency, p.value); continue; } o.holdings.push(holding(a.id, p.date, p.symbol, p.currency, p.quantity, p.cost, p.currency === base ? p.cost : null, { lots: null })); }
      } else {
        if (!s.did) o.missing.push(a.name);
        for (const p of Object.values(s.pos)) {
          const n = p.lots.reduce((t, l) => t + l.quantity, 0), rest = { soldUnits: p.soldUnits, soldFor: p.soldFor, soldCost: p.soldCost, soldCostBase: p.soldCostBase, realized: p.realized, realizedBase: p.realizedBase, realizedPrice: p.realizedPrice, realizedFx: p.realizedFx, dividends: p.dividends, dividendsBase: p.dividendsBase, fees: p.fees, feesBase: p.feesBase, taxes: p.taxes, taxesBase: p.taxesBase, first: p.first, last: p.last, oversold: p.oversold };
          if (n < TINY) { if (p.bought || p.sold) o.closed.push({ symbol: p.symbol, name: (sec.get(p.symbol) || {}).name || p.symbol, currency: p.currency, ...rest }); if (p.oversold) o.missing.push(p.symbol); continue; }
          const h = holding(a.id, day, p.symbol, p.currency, n, sum(p.lots, (l) => l.cost), sum(p.lots, (l) => l.base), { ...rest, lots: p.lots.map((l) => ({ ...l })) }); if (p.oversold) { h.value = h.valueBase = null; } o.holdings.push(h);
        }
        /* no statement says what the account holds, or an older one does, and the owner typed it: that balance, and what moved after its day */
        if (s.bank && (!s.known || a.date > s.known) && a.value != null && a.date && a.date <= day) { s.cash[a.currency] = a.value; (s.stated ??= {})[a.currency] = a.date; for (const r of rows) if (r.account === a.id && r.currency === a.currency && r.date > a.date && r.amount) s.cash[r.currency] = (s.cash[r.currency] || 0) + r.amount; s.known = a.date; }
        const mine = positions.filter((p) => p.account === a.id && p.date <= day), listAt = mine.length ? mine[0].date : '';
        /* the broker's own list says how much cash there is: that, and what moved after its day */
        if (!s.bank) for (const p of joined(mine.filter((x) => !x.symbol))) {
          const later = rows.reduce((t, r) => (r.account === a.id && r.currency === p.currency && r.amount && r.date > listAt ? t + r.amount : t), 0), was = s.cash[p.currency] || 0, now = p.value + later;
          s.told = true; if (Math.abs(now - was) > 1) { s.cash[p.currency] = now; issues.push({ why: 'differs', account: a.id, what: p.currency, about: p.currency, said: p.value, worked: M.cents(was - later), partial: true }); }
        }
        /* purchases without the money that paid for them: cash below zero isn't a debt unless the records say so (interest paid for it, a margin account, money in another currency that covers it). It counts as none, and the total is partial */
        if (!s.bank && !s.told && !/margin/i.test(a.type + ' ' + a.name)) {
          const mineOf = rows.filter((r) => r.account === a.id && r.amount).sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0)), said = (c, row) => issues.push({ why: 'cash_below', account: a.id, row, what: a.name, about: c, partial: true }); let any = false;
          for (const c in s.cash) {
            const own = mineOf.filter((r) => r.currency === c), turned = own.reduce((t, r) => t + Math.max(0, -r.amount), 0);
            if (!(s.cash[c] < -1 && s.cash[c] < -0.001 * turned) || !own.some((r) => ['buy', 'reinvest'].includes(r.type)) || own.some((r) => r.type === 'interest' && r.amount < 0) || Object.entries(s.cash).reduce((t, [x, v]) => t + (conv(v, x, day) || 0), 0) >= 0) continue;
            s.cash[c] = 0; any = true; said(c, own[0].row);
          }
          /* below zero for weeks on the way, and above it since: a deposit is missing, or something else is. The total stays what the rows say, and is marked. All currencies together, each day at the rate of that day; a few days late, or a small fee, is nothing */
          if (!any && mineOf.some((r) => ['buy', 'reinvest'].includes(r.type)) && !mineOf.some((r) => r.type === 'interest' && r.amount < 0)) {
            const run = {}, floor = Math.max(1, 0.02 * mineOf.reduce((t, r) => t + Math.max(0, -(conv(r.amount, r.currency, r.date) || 0)), 0)); let since = '';
            for (let i = 0; i < mineOf.length;) { const d = mineOf[i].date; for (; i < mineOf.length && mineOf[i].date === d; i++) run[mineOf[i].currency] = (run[mineOf[i].currency] || 0) + mineOf[i].amount; const v = Object.entries(run).map(([c, x]) => conv(x, c, d)); if (v.some((x) => x == null) || v.reduce((t, x) => t + x, 0) > -floor) { if (since && M.days(since, d) > 14) { said(mineOf[0].currency, mineOf[0].row); break; } since = ''; } else since ||= d; }
          }
        }
        if (s.bank && !s.known) { o.missing.push(a.name); o.unknown = true; } else for (const c in s.cash) if (s.bank && !(s.stated || {})[c] && Math.abs(s.cash[c]) > 0.005) o.missing.push(a.name + ' · ' + c); else cash(c, s.cash[c]);          // movements without any balance don't say what the account holds
        if (s.bank) { o.moved = s.moved; o.printed = s.known || ''; if (s.implied) o.implied = s.implied; } o.deposited = sum(s.flows, (f) => f.base); o.flows = s.flows; o.income = s.income; o.native = s.native; const all = [...o.holdings, ...o.closed]; o.realized = sum(all, (h) => h.realizedBase);
        /* a broker's own list of holdings, when there is one, checks the movements up to its day. What it says counts, with what was bought and sold since: what those units cost is then unknown, and the total is partial. A holding it doesn't have stays as it was, and is said */
        { const list = joined(mine.filter((p) => p.symbol)), plain = (k) => k.replace(/[^A-Z0-9]/gi, ''), own = Object.keys(s.pos), free = (k) => !list.some((p) => p.symbol === k), digits = (n) => (String(n).split('.')[1] || '').length, near = (x, y) => Math.abs(x - y) <= Math.max(Math.abs(y) * 1e-4, digits(x) > 1 ? 0.5 * 10 ** -digits(x) : 0) + 1e-9;          // a list writes fewer decimals
          const then = (k) => rows.reduce((t, r) => (r.account === a.id && r.symbol === k && r.date <= listAt && !(r.type === 'cash_in_lieu' && s.kept && s.kept.has(r)) ? t + r.quantity : t), 0);
          for (const p of list.filter((x) => !own.includes(x.symbol))) { const same = own.filter((k) => free(k) && plain(k) === plain(p.symbol)), alike = same.length ? same : own.filter((k) => free(k) && near(then(k), p.quantity)); if (alike.length === 1) { p.shown = p.symbol; p.symbol = alike[0]; p.guess = !same.length; } }          // one security under two names is not two holdings
          for (const k of new Set([...list.map((p) => p.symbol), ...own])) {
            const x = list.find((p) => p.symbol === k), i = o.holdings.findIndex((h) => h.symbol === k), w = then(k), q = x ? x.quantity : 0; if (!list.length) break; if (!x && Math.abs(w) < TINY) continue;
            const price = (x && x.price) || (i >= 0 && o.holdings[i].price) || 0, small = near(q, w) || (Math.abs(q - w) <= 1e-3 && Math.abs(q - w) * price < 1), say = () => issues.push({ why: 'differs', account: a.id, what: x && x.shown ? x.shown + ' = ' + k : k, about: k, said: q, worked: w, partial: true }); if (small) { if (x && x.guess) say(); continue; }
            say(); if (!x) continue; let n = q, h0 = w; const since = rows.filter((r) => r.account === a.id && r.symbol === k && r.date > listAt && r.quantity); for (const r of since) { if (r.type === 'split') n = h0 > TINY ? n * (h0 + r.quantity) / h0 : n; else n += r.quantity; h0 += r.quantity; }
            if (n < TINY) { if (i >= 0) o.holdings.splice(i, 1); continue; } const cost = since.length ? null : x.cost, h = { ...(i < 0 ? {} : o.holdings[i]), ...holding(a.id, since.length ? day : listAt, k, x.currency, n, cost, x.currency === base ? cost : null, { lots: null }) }; if (i >= 0) o.holdings[i] = h; else o.holdings.push(h);
          }
        }
      }
      for (const h of o.holdings) { if (h.valueBase == null) o.missing.push(h.symbol); else if (h.stale) o.stale.push({ symbol: h.symbol, at: h.priceAt }); if (h.costBase == null) o.costMissing.push(h.symbol); } for (const c of o.cash) if (c.base == null) o.missing.push(c.currency);
      const know = o.holdings.filter((h) => h.valueBase != null), has = know.length + o.cash.filter((c) => c.base != null).length; o.value = has || !o.missing.length ? know.reduce((t, h) => t + h.valueBase, 0) + o.cash.reduce((t, c) => t + (c.base || 0), 0) : null;
      /* cost and gain only over holdings that have both, so that a missing cost never looks like a profit */
      const both = know.filter((h) => h.costBase != null); o.cost = both.length || !o.holdings.length ? both.reduce((t, h) => t + h.costBase, 0) : null; o.gain = both.length ? both.reduce((t, h) => t + h.gainBase, 0) : o.holdings.length ? null : 0; o.gainPrice = both.length ? both.reduce((t, h) => t + h.gainPrice, 0) : o.gain; o.gainFx = both.length ? both.reduce((t, h) => t + h.gainFx, 0) : o.gain;
      return o;
    });
    if (moving.size) for (const r of moving.keys()) issues.push({ why: 'half_transfer', account: r.account, row: r.row, what: r.symbol, about: r.symbol, partial: true });
    /* what makes an account's figure uncertain without a missing value: named, so that no total looks complete */
    for (const i of issues) if (i.partial) { const o = out.find((a) => a.id === i.account), n = i.about || ''; if (o && !o.missing.includes(n) && !o.doubt.includes(n)) o.doubt.push(n); }
    /* for core/returns.js, which goes through the same movements day by day */
    return { base, day, accounts: out, issues, ...(D.trace ? { trace: { settled: done.rows, line, pair, prices, priceOf, curOf, per } } : {}) };
  }

  /* what is owed today. A card with its card numbers is brought up to date from the purchases and the bill payments after its balance date: the payment lowers the bank and the debt together, so net worth doesn't move.
     Any other debt with a payment after its balance date is out of date: how much of the payment was interest isn't known, so it is counted as written and said */
  function owed(D) {
    const { debts = [], purchases = [], moves = [], sheet = '', rates = {}, base, day, cardBill = () => false, which = () => false } = D, cards = debts.filter((d) => d.card), out = [];
    for (const d of debts) {
      const o = { id: d.id, name: d.name, type: d.type, currency: d.currency, date: d.date, balance: d.balance, stale: false, added: 0, paid: 0 };
      if (d.balance != null && d.date <= day) {
        const says = (b) => d.words.some((w) => (b.what + ' ' + (b.note || '')).toLowerCase().includes(w.toLowerCase())), pays = moves.filter((b) => /^out$/i.test(b.dir) && b.amount > 0 && b.date.slice(0, 10) > d.date && b.date.slice(0, 10) <= day && (which(b, d) === true || (d.words.length ? says(b) && !(d.card && cards.some((x) => x !== d && x.balance != null && x.words.some((w) => (b.what + ' ' + (b.note || '')).toLowerCase().includes(w.toLowerCase())))) : d.card && cards.length === 1 && cardBill(b.what))));
        if (d.card && d.cards.length && d.currency === sheet) { o.added = purchases.filter((t) => t.date.slice(0, 10) > d.date && t.date.slice(0, 10) <= day && d.cards.includes(String(t.card).replace(/\D/g, '').slice(-4))).reduce((s, t) => s + t.amount, 0); o.paid = pays.reduce((s, b) => s + b.amount, 0); o.balance = M.cents(d.balance + o.added - o.paid); } else o.stale = pays.length > 0;
        if (d.card && moves.some((b) => b.date.slice(0, 10) > d.date && b.date.slice(0, 10) <= day && !pays.includes(b) && (which(b, d) === 'maybe' || (says(b) && which(b, d) !== true)))) o.stale = true;          // a card bill that may have been this card's
      } else o.balance = null;
      o.base = M.convert(rates, o.balance, d.currency, base, day); out.push(o);
    }
    return out;
  }

  /* everything together. parts = { bank, investments, retirement, debts }; missing names what isn't in the total */
  function worth(book, debts) {
    const parts = { bank: 0, investments: 0, retirement: 0, debts: 0 }, missing = []; let any = false;
    for (const a of book.accounts) { if (a.value != null) { parts[a.group] += a.value; any = true; } for (const m of a.missing) missing.push(m === a.name ? m : a.name + ' · ' + m); } for (const d of debts) { if (d.base == null) missing.push(d.name); else { parts.debts -= d.base; any = true; } }
    const loose = book.issues.some((i) => i.partial) || book.accounts.some((a) => (a.stale || []).length) || debts.some((d) => d.stale); return { total: any ? parts.bank + parts.investments + parts.retirement + parts.debts : null, parts, missing, partial: missing.length > 0 || loose };
  }

  /* the Ledger tab read as movements of one more account. Its rows are read, never changed. L = lines from invest.js (live, identified). A line with money in both its columns becomes two */
  function fromLedger(lines, account) {
    const out = [], put = (e, row, x) => out.push({ row, date: e.date, account, symbol: '', quantity: 0, price: null, fee: 0, tax: 0, link: '', note: '', sure: true, ...x });
    lines.forEach((e, i) => {
      const row = i + 2, key = e.unresolved ? (e.units ? '?' + e.symbol : '') : e.code || e.symbol || '', cur = e.currency || 'USD', col = { ILS: e.ils || 0, USD: e.usd || 0 }, rest = (skip) => { for (const c of ['ILS', 'USD']) if (c !== skip && col[c]) put(e, row, { type: 'correction', amount: col[c], currency: c }); }; if (!e.date) return;
      if (e.units) {
        const type = e.units > 0 ? (e.kind === 'buy' ? 'buy' : 'transfer_in') : e.kind === 'transfer_out' ? 'transfer_out' : 'sell', paid = col[cur] || -e.units * (e.price || 0);
        if (type === 'transfer_in' || type === 'transfer_out') { put(e, row, { type, symbol: key, quantity: e.units, price: e.price || 0, amount: 0, currency: cur }); rest(''); }
        else { put(e, row, { type, symbol: key, quantity: e.units, price: e.price, amount: paid, currency: cur }); if (!col[cur] && paid) put(e, row, { type: 'correction', amount: -paid, currency: cur }); rest(cur); } return;
      }
      if (['dividend', 'fee', 'dividend_tax'].includes(e.kind)) { const c = e.usd ? 'USD' : 'ILS'; if (col[c]) put(e, row, { type: { dividend: 'dividend', fee: 'fee', dividend_tax: 'tax' }[e.kind], symbol: key, amount: col[c], currency: c }); rest(c); return; }
      if (e.kind === 'fx' && col.ILS && col.USD) { put(e, row, { type: 'fx', amount: col.ILS, currency: 'ILS', link: 'ledger' + row }); put(e, row, { type: 'fx', amount: col.USD, currency: 'USD', link: 'ledger' + row }); return; }
      const type = e.kind === 'deposit' || e.kind === 'withdrawal' ? e.kind : /^tax/.test(e.kind) ? 'tax' : e.kind === 'interest' ? 'interest' : 'correction'; for (const c of ['ILS', 'USD']) if (col[c]) put(e, row, { type, amount: col[c], currency: c });
    });
    return out;
  }

  const API = { build, owed, worth, fromLedger };
  if (node) module.exports = API; else root.ArnakBook = API;
})(typeof window !== 'undefined' ? window : globalThis);
