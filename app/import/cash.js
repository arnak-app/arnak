/* Arnak · import: the lines of a bank account or a credit card → movements. Called by plan.js, which does everything around it (lines, questions, what the Sheet has, writing). Pure functions.
   Three kinds: spending (above 0: a refund), income, own_transfer (between the owner's own accounts, also a card's bill: neither spending nor income).
   Whether money came in or went out is taken from the file's own columns, its words and its running balance. When they don't settle it, and for transfers that don't say whose the other account is, the owner is asked. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, R = node ? require('../core/read.js') : root.ArnakRead, M = node ? require('../core/money.js') : root.ArnakMoney, D = node ? require('./formats.js') : root.ArnakImportFormats, { CASH_WORDS: W, CASH_CATS } = node ? require('../rules/import-words.js') : root.ArnakImportWords;
  const isCard = (a) => /\bcard\b|kreditkarte|carte de cr|tarjeta|כרטיס/i.test(a.type || ''), low = (v) => D.wordOf(v).replace(/_/g, ' '), near = (a, b) => Math.abs(a - b) < 0.006;
  /* one payee under its different reference numbers */
  const payee = (s) => low(s).split(' ').filter((w) => !/\d/.test(w)).join(' ').replace(/[^\p{L}\p{N}&' ]+/gu, ' ').replace(/\s+/g, ' ').trim() || low(s);
  const category = (v) => { const s = low(v); const hit = s && CASH_CATS.find(([c, re]) => c.toLowerCase() === s || re.test(s)); return hit ? hit[0] : ''; };

  /* a bank account or a credit card? From the name of the file, the headings and the lines. '' when nothing says it, or when they disagree. A bank writes a running balance and salaries, a card thanks for the payment */
  function which(map, lines, name) {
    const heads = map.header.map(low).join(' | '), text = lines.map((l) => low(l.cells.join(' '))), col = (map.columns.balance || []).map((h) => map.header.indexOf(h)), CARD = /(^|[^\p{L}])(credit ?card|card ?(member|holder|no|number)|kreditkarte|carte de cr\S*|tarjeta|visa|mastercard|amex|american express|isracard|כרטיס(י)? אשראי|ישראכרט|מספר כרטיס|כרטיס)($|[^\p{L}])/iu;
    const card = CARD.test(low(name)) || CARD.test(heads) || text.some((t) => /payment.{0,14}thank you|thank you.{0,14}payment|zahlung erhalten/.test(t)), bank = lines.filter((l) => col.some((i) => l.cells[i])).length > 1 || /(^|\W)iban(\W|$)/.test(heads) || /(^|[^\p{L}])(checking|current account|girokonto|עו"?ש|עובר ושב)($|[^\p{L}])/iu.test(low(name)) || text.some((t) => W.salary.test(t)); return card === bank ? '' : card ? 'card' : 'bank';
  }

  /* which way the words of a line say the money went: 1 in, -1 out, 0 they don't say. column: only the columns that are there to say it */
  function hint(x, card, column) {
    const c = [x.get('flow'), x.get('type')].filter(Boolean).map(low), t = low([x.get('type'), x.get('name'), x.get('memo')].join(' '));
    for (const w of c) { const i = W.in.test(w) || (card && /^payment$/.test(w)), o = W.out.test(w); if (i !== o) return i ? 1 : -1; } if (column) return 0;
    if (card) return W.fee.test(t) ? -1 : /thank you|payment received|zahlung erhalten/.test(t) || W.refund.test(t) ? 1 : 0;
    return W.salary.test(t) ? 1 : W.shop.test(t) && !W.refund.test(t) ? -1 : 0;
  }

  /* balances of one account, in the order of the file: how many follow from the line beside them. order 1: oldest first. k: the balance moves with the amount (1) or against it (-1) */
  function chain(list, amount) {
    let best = { ok: 0, order: 0, k: 1, broken: [] }; const all = [], n = list.length - 1; for (const k of [1, -1]) for (const order of [1, -1]) { const broken = []; for (let i = 1; i <= n; i++) { const [p, q] = order > 0 ? [list[i - 1], list[i]] : [list[i], list[i - 1]]; if (!near(p.bal + k * amount(q), q.bal)) broken.push(q.x.l.line); } const c = { ok: n - broken.length, order, k, broken }; all.push(c); if (c.ok > best.ok) best = c; }
    const rest = (f) => Math.max(0, ...all.filter((c) => !f(c)).map((c) => c.ok));          // equal amounts can fit both ways: then the balance is no witness
    return { ...best, n, sure: best.ok > 0 && best.ok >= n / 2, knowsSign: best.ok > rest((c) => c.k === best.k), knowsOrder: best.ok > rest((c) => c.k !== best.k || c.order === best.order) };
  }

  /* o: { parsed: [{ x, v, why, what }], map, units, put, skip, target(x), account(id), accs, activity: the Sheet's movements, seen: { payee: category }, bill(text) }
     → { rows: [{ x, r }] oldest first, ask, warn, words, closing: { account: { value, row } }, open: accounts without a balance } */
  function read(o) {
    const { map, put, units } = o, ask = [], warn = [], words = {}, L = [], day = (x) => D.day(x.get('date'));
    for (const { x, v, why, what } of o.parsed) {
      const to = o.target(x); if (to === 'none') { o.skip(x, 'account'); continue; } if (why) { put(x, why, what); continue; } const A = o.account(to), date = R.date(day(x), map.order); if (!date) { put(x, day(x) ? 'unreadable' : 'missing', day(x) || 'date'); continue; }
      const cells = ['amount', 'in', 'out', 'balance'].flatMap((f) => x.all(f)), raw = x.get('currency') || (cells.map((c) => M.written(c)).find((w) => w.length === 1) || [])[0] || units.amount || units.in || units.out || A.currency, currency = M.code(raw);
      if (!M.isCode(currency)) { put(x, 'unreadable', raw); continue; } if (currency !== M.code(A.currency)) { put(x, 'currency', currency); continue; } const odd = cells.find((c) => M.contradicts(c, currency)); if (odd) { put(x, 'currency', odd); continue; }
      const big = (n, f) => M.major(n, units[f] && M.code(units[f]) === currency ? units[f] : raw), two = v.in != null || v.out != null; if (!two && v.amount == null) { put(x, 'missing', 'amount'); continue; } if (v.in && v.out) { put(x, 'direction'); continue; }
      L.push({ x, date, currency, A, card: isCard(A), two, amt: two ? big(Math.abs(v.in || 0) - Math.abs(v.out || 0), 'in') : big(v.amount, 'amount'), bal: v.balance == null ? null : big(v.balance, 'balance') });
    }
    const groups = new Map(); for (const l of L) { if (!groups.has(l.A.id)) groups.set(l.A.id, []); groups.get(l.A.id).push(l); }

    /* ---------- one column of amounts: does a minus mean out? ---------- */
    const one = L.filter((l) => !l.two && l.amt); if (one.length) {
      const minus = one.some((l) => l.amt < 0), plus = one.some((l) => l.amt > 0), col = one.map((l) => hint(l.x, l.card, true));
      if (!(minus && plus) && col.includes(1) && col.includes(-1)) { one.forEach((l, i) => { if (!col[i]) l.lost = true; else l.amt = col[i] * Math.abs(l.amt); }); map.amountIs = ''; }          // amounts without signs: each line says it in a word
      else {
        let yes = 0, no = 0; for (const l of one) { const h = hint(l.x, l.card); if (h) { if (h > 0 === l.amt > 0) yes++; else no++; } }
        for (const g of groups.values()) if (g[0] && !g[0].card) { const b = g.filter((l) => !l.two && l.bal != null), c = b.length > 1 && chain(b, (l) => l.amt); if (c && c.sure && c.knowsSign) { if (c.k > 0) { yes += 1; no = 0; } else { no += 1; yes = 0; } break; } }          // a bank's own balance is the best witness
        if (yes && !no) map.amountIs = 'minus_out'; else if (no && !yes) map.amountIs = 'plus_out'; else if (!yes && !no && minus && !one.some((l) => l.card)) map.amountIs = 'minus_out';          // a bank writes money that left with a minus
        if (!['minus_out', 'plus_out'].includes(map.amountIs)) { const s = one.find((l) => !hint(l.x, l.card)) || one[0]; ask.push({ id: 'sign', sample: s.x.get('amount'), name: s.x.get('name') || s.x.get('memo') }); return { rows: [], ask, warn, words, closing: {}, open: [] }; } if (map.amountIs === 'plus_out') for (const l of one) l.amt = -l.amt;
      }
    }
    const rows0 = L.filter((l) => { if (l.lost) put(l.x, 'direction'); return !l.lost; });

    /* ---------- the running balance, and which line is the newest ---------- */
    const closing = {}, open = []; for (const [id, all] of groups) {
      const g = all.filter((l) => !l.lost), b = g.filter((l) => l.bal != null); if (!g.length) continue; let order = g[0].date > g.at(-1).date ? -1 : 1, has = false, only = false;          // only: the balances don't follow from each other, so just the newest one is used
      if (b.length) {
        const c = chain(b, (l) => l.amt), single = b.length === 1 && !g[0].card; if (c.sure && (c.k > 0 || g[0].card)) { has = true; if (c.knowsOrder) order = c.order; if (c.k < 0) for (const l of b) l.bal = -l.bal; if (c.broken.length) warn.push({ id: 'balance', n: c.broken.length, lines: c.broken }); } else if (single) has = true; else if (!g[0].card) { has = only = true; warn.push({ id: 'balance', n: c.broken.length, lines: c.broken }); } else { warn.push({ id: 'balance', n: b.length, lines: b.map((l) => l.x.l.line) }); for (const l of b) l.bal = null; }
      }
      const time = order > 0 ? g.slice() : g.slice().reverse(); time.forEach((l, i) => { l.seq = i; }); const flat = time.every((l, i) => !i || time[i - 1].date <= l.date), last = time.slice().sort((p, q) => (p.date < q.date ? -1 : p.date > q.date ? 1 : p.seq - q.seq)).at(-1);
      const end = has ? time.filter((l) => l.bal != null).at(-1) : null, typed = String((map.closing || {})[id] || '').trim();
      /* listed by another day than the balances follow: only the last balance is certain */
      if (end && (!flat || only)) { const v = end.bal; for (const l of g) l.bal = null; last.bal = v; }
      if (end) closing[id] = { value: end.bal ?? last.bal, line: (flat && !only ? end : last).x.l.line };
      else if (typed) { const n = R.number(typed, o.how); if (n == null || M.contradicts(typed, g[0].currency)) ask.push({ id: 'closing', account: id }); else { last.bal = g[0].card ? -n : n; closing[id] = { value: last.bal, line: last.x.l.line }; } }
      if (!end) open.push({ id, name: g[0].A.name, card: g[0].card, date: last.date, known: o.activity.some((r) => r.account === id && r.balance != null) });
    }

    /* ---------- spending, income or the owner's own money ---------- */
    const says = (t, a, own) => [a.institution, String(a.name).split('·')[0]].map((n) => low(n)).filter((n) => n.length > 2 && n !== low(own.institution) && !low(own.name).includes(n)).some((n) => new RegExp('(^|[^\\p{L}])' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^\\p{L}])', 'u').test(t));
    const bought = new Set(rows0.filter((l) => l.amt < 0).map((l) => payee(l.x.get('name') || l.x.get('memo')))), waiting = o.activity.filter((r) => r.type === 'own_transfer').map((r) => ({ account: r.account, date: r.date, amount: r.amount, currency: r.currency })), paired = (l) => { const c = waiting.filter((r) => r.account !== l.A.id && r.currency === l.currency && near(r.amount, -l.amt) && Math.abs(M.days(r.date, l.date)) <= 5); return c.length === 1; };
    const bills = [], rows = []; for (const l of rows0) {
      const { x, card } = l, name = x.get('name') || x.get('memo'), t = low([x.get('type'), x.get('name'), x.get('memo')].join(' ')), p = payee(name || x.get('type')), inn = l.amt >= 0, key = (inn ? '+ ' : '− ') + p, said = (map.types || {})[key] || (map.types || {})[D.code(key)] || ''; let type = '', cat = '';
      if (card) type = !inn ? (/balance transfer/.test(t) ? '' : 'spending') : !l.amt ? 'spending' : W.refund.test(t) && !/payment/.test(t) ? 'spending' : W.paid.test(t) ? 'own_transfer' : bought.has(p) || p in o.seen ? 'spending' : '';
      else {
        const move = W.transfer.test(t), others = o.accs.filter((a) => a.open && a.id !== l.A.id), bill = !inn && !W.shop.test(t) && ((o.bill && o.bill(name)) || W.bill.test(t));
        if (bill) { type = 'own_transfer'; bills.push(x.l.line); } else if (!inn && !W.shop.test(t) && W.billMaybe.test(t)) type = ''; else if (W.own.test(t) || others.some((a) => (a.group !== 'bank' || move) && says(t, a, l.A)) || (move && paired(l))) type = 'own_transfer'; else if (W.salary.test(t) && inn) type = 'income'; else if (move) type = ''; else if (!inn) type = 'spending'; else type = W.refund.test(t) && !W.tax.test(t) ? 'spending' : 'income';
      }
      if (said || !type) { (words[key] ??= { n: 0, type: said, label: name || x.get('type') }).n++; type = said; } if (type === 'none') { o.skip(x, 'type'); continue; }
      if (type === 'spending') cat = category(x.get('category')) || o.seen[p] || (W.fee.test(t) ? 'Bills' : ''); else if (type === 'income') cat = W.salary.test(t) ? 'Salary' : W.refund.test(t) ? 'Refund' : 'Other';
      rows.push({ x, seq: l.seq, r: { date: l.date, account: l.A.id, type, amount: +l.amt.toFixed(8), currency: l.currency, name, category: cat, balance: l.bal } });
    }
    const left = Object.keys(words).filter((k) => !words[k].type); if (left.length) ask.push({ id: 'types', words: left });
    if (bills.length && !o.accs.concat(rows.map((q) => o.account(q.r.account))).some((a) => a.open && isCard(a)) && !o.purchases) warn.push({ id: 'bill', n: bills.length, lines: bills });
    return { rows: rows.sort((a, b) => (a.r.date < b.r.date ? -1 : a.r.date > b.r.date ? 1 : a.seq - b.seq)), ask, warn, words, closing, open };
  }

  /* the owner's own records of the same movements in the older tabs. Each of them answers for one line only → Map(line → { row, tab }) */
  function elsewhere(items, tabs, o) {
    const num = (v) => R.number(v, o.read), date = (v) => R.date(v, o.read && o.read.order), rows = (t, f) => ((tabs || {})[t] || []).slice(1).map((r, i) => ({ row: i + 2, tab: t, ...f(r) })).filter((r) => r.date && r.amount != null), out = new Map();
    const buys = rows('Transactions', (r) => ({ date: date(r[0]), amount: /^not mine$/i.test(String(r[6] || '').trim()) ? null : num(r[3]), card: String(r[6] == null ? '' : r[6]).replace(/\D/g, '').slice(-4) })), bank = rows('Bank', (r) => ({ date: date(r[0]), amount: num(r[3]), out: /^out$/i.test(String(r[4] || '').trim()) })), got = rows('Income', (r) => ({ date: date(r[0]), amount: num(r[2]) })), by = (l) => { const m = new Map(); for (const r of l) { const k = Math.abs(r.amount).toFixed(2); if (m.has(k)) m.get(k).push(r); else m.set(k, [r]); } return m; }, B1 = by(buys), B2 = by(bank), B3 = by(got), used = new Set();
    const take = (m, r, ok) => { const l = (m.get(Math.abs(r.amount).toFixed(2)) || []).filter((e) => !used.has(e) && Math.abs(M.days(e.date, r.date)) <= 3 && ok(e)).sort((a, b) => Math.abs(M.days(a.date, r.date)) - Math.abs(M.days(b.date, r.date))); if (l[0]) used.add(l[0]); return l[0]; };
    for (const r of items) { const a = o.account(r.account); if (!r.amount || r.currency !== o.base) continue; const digits = (/(\d{4})\D*$/.exec(a.name) || [])[1] || '', e = (!isCard(a) && take(B2, r, (q) => q.out === r.amount < 0)) || (r.type === 'spending' && take(B1, r, (q) => near(q.amount, -r.amount) && !(digits && q.card && q.card !== digits))) || (r.type === 'income' && take(B3, r, (q) => q.amount > 0)); if (e) out.set(r.line, { row: e.row, tab: e.tab }); }
    return out;
  }
  const API = { read, which, elsewhere, isCard, payee, category };
  if (node) module.exports = API; else root.ArnakImportCash = API;
})(typeof window !== 'undefined' ? window : globalThis);
