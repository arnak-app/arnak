/* Arnak · the investment book: holdings, cash, cost, gains and debts of any number of accounts, each in its own currency. Pure functions: no page, no storage, no network.
   Input: clean rows from core/records.js, rates from core/money.js. Nothing here is written anywhere.
   · Every purchase is a lot with its own cost and day. Cost method per account: 'average' (a sale takes the same share of every lot) or 'fifo' (the oldest first).
   · Cost in the base currency uses the rate of the day of each purchase; value uses the rate of the day asked about. So a gain has two parts: price, and exchange rate.
   · What isn't known is null and named in missing; a total without it is partial. Unknown is never 0. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, M = node ? require('./money.js') : root.ArnakMoney, R = node ? require('./records.js') : root.ArnakRecords, TINY = 1e-6;
  const plus = (a, b) => (a == null || b == null ? null : a + b), minus = (a, b) => (a == null || b == null ? null : a - b), sum = (list, f) => list.reduce((s, x) => plus(s, f(x)), 0);
  /* one day, one account: money and shares that arrive come before those that leave, and a split before the day's trades */
  const RANK = { cash_in_lieu: 6, deposit: 0, contribution: 0, employer_match: 0, transfer_in: 1, split: 2, fx: 3, dividend: 3, interest: 3, spending: 3, income: 3, own_transfer: 3, correction: 4, buy: 5, reinvest: 5, sell: 6, fee: 7, tax: 7, transfer_out: 8, withdrawal: 8 };
  const IN = new Set(['deposit', 'contribution', 'employer_match', 'withdrawal']);

  /* a price this many days old still counts, and the total says it isn't complete. 35: one monthly statement to the next */
  const STALE = 35;
  /* the lines of one holding, or of one currency, as one */
  const joined = (list) => { const m = new Map(); for (const p of list) { const k = p.symbol + '|' + p.currency, e = m.get(k); if (e) { e.quantity = plus(e.quantity, p.quantity); e.cost = plus(e.cost, p.cost); e.value = plus(e.value, p.value); e.price ??= p.price; } else m.set(k, { ...p }); } return [...m.values()]; };

  /* D: { accounts, activity, positions, securities, prices: { SYM: [[date, price]] }, rates (a book), base, day, today, bank: { value, date } }
     → { base, day, accounts: [...], total, issues } */
  function build(D) {
    const { accounts = [], securities = [], rates = {}, base, bank = null } = D, today = D.today || D.day, day = D.day || today, issues = [];
    const sec = new Map(securities.map((s) => [s.symbol, s])), conv = (v, c, d) => M.convert(rates, v, c, base, d), into = (v, a, b, d) => M.convert(rates, v, a, b, d);
    /* a security that changed its ticker is one security, under the name it has now. A former ticker that another security uses today belongs to that one */
    const was = new Map(); for (const s of securities) for (const f of s.former || []) if (!sec.has(f)) was.set(f, s.symbol); const named = (l) => (was.size ? l.map((r) => (was.has(r.symbol) ? { ...r, symbol: was.get(r.symbol) } : r)) : l), positions = named(D.positions || []), prices = was.size ? { ...D.prices } : D.prices || {}; for (const [f, s] of was) if (prices[f]) prices[s] = (prices[s] || []).concat(prices[f]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
    const listed = new Set(accounts.map((a) => a.id)), done = R.settle(named(D.activity || []).filter((r) => r.date <= today)); for (const i of done.issues) if (listed.has(i.account)) issues.push(i);
    const rows = done.rows.filter((r) => r.date <= day), own = {}; for (const r of rows) if (r.symbol && r.quantity && r.type !== 'split') own[r.symbol] ??= (sec.get(r.symbol) || {}).currency || r.currency;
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
    const moving = new Map();
    for (const { r } of line) {
      const s = S[r.account]; if (!s) continue; s.did++;
      if (r.amount) s.cash[r.currency] = (s.cash[r.currency] || 0) + r.amount;
      /* a bank account or a card: the balance the bank wrote beside a movement is the balance. One that doesn't follow from the one before it: movements are missing between them */
      if ('balance' in r) { s.bank = true; if (r.balance != null) { if (s.known && Math.abs((s.cash[r.currency] || 0) - r.balance) > 0.005) issues.push({ why: 'balance_gap', account: r.account, row: r.row, what: r.date }); s.cash[r.currency] = r.balance; s.known = true; } }
      if (IN.has(r.type) || (/^transfer/.test(r.type) && !r.symbol && !pair.has(r))) s.flows.push({ date: r.date, type: r.type, amount: r.amount, currency: r.currency, base: conv(r.amount, r.currency, r.date) });
      const c = r.symbol ? curOf(r.symbol, r.currency) : '', p = r.symbol ? (s.pos[r.symbol] ??= { symbol: r.symbol, currency: c, lots: [], realized: 0, realizedBase: 0, realizedPrice: 0, realizedFx: 0, dividends: 0, dividendsBase: 0, fees: 0, feesBase: 0, taxes: 0, taxesBase: 0, bought: 0, sold: 0, soldUnits: 0, soldFor: 0, soldCost: 0, soldCostBase: 0, first: r.date, last: r.date, oversold: false }) : null;
      if (r.type === 'cash_in_lieu') {
        /* money for a fraction. The fraction leaves only when the account still shows it; its cost goes with it */
        const n = p.lots.reduce((t, l) => t + l.quantity, 0), q = -r.quantity, part = q > 0 && n > 0 && Math.abs(n - Math.floor(n + TINY) - q) < 1e-3 ? q / n : 0, got = into(r.amount, r.currency, p.currency, r.date), gotBase = conv(r.amount, r.currency, r.date), cost = part ? sum(p.lots, (l) => l.cost) : 0, base0 = part ? sum(p.lots, (l) => l.base) : 0, gain = minus(got, cost == null ? null : cost * part), gainBase = minus(gotBase, base0 == null ? null : base0 * part), byPrice = conv(gain, p.currency, r.date);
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
        const paid = r.type === 'transfer_in' ? (r.price == null ? null : r.quantity * r.price) : r.type === 'correction' && r.amount == null ? null : -(r.amount || 0);
        p.bought += r.quantity; p.lots.push({ date: r.date, quantity: r.quantity, cost: into(paid, r.currency, p.currency, r.date), base: conv(paid, r.currency, r.date) }); continue;
      }
      /* something leaves */
      let left = -r.quantity; if (left > held + TINY) { p.oversold = true; issues.push({ why: 'oversold', account: r.account, row: r.row, what: r.symbol, about: r.symbol, partial: true }); left = held; }
      const out = [], take = (l, q) => { const k = l.quantity > 0 ? q / l.quantity : 0, piece = { date: l.date, quantity: q, cost: l.cost == null ? null : l.cost * k, base: l.base == null ? null : l.base * k }; l.quantity -= q; l.cost = minus(l.cost, piece.cost); l.base = minus(l.base, piece.base); out.push(piece); };
      if (s.a.method === 'fifo') { let n = left; for (const l of p.lots) { if (n < TINY) break; const q = Math.min(l.quantity, n); take(l, q); n -= q; } } else for (const l of p.lots) take(l, held > 0 ? l.quantity * left / held : 0);
      p.lots = p.lots.filter((l) => l.quantity > TINY / 10); if (p.lots.reduce((n, l) => n + l.quantity, 0) < TINY) p.lots = [];
      if (r.type === 'transfer_out') { if (pair.has(r)) moving.set(r, out); continue; }
      const got = r.amount || 0, cost = sum(out, (l) => l.cost), costBase = sum(out, (l) => l.base), gain = minus(into(got, r.currency, p.currency, r.date), cost), gainBase = minus(conv(got, r.currency, r.date), costBase), byPrice = conv(gain, p.currency, r.date);
      /* what was sold, for how much and what it had cost. The units count in the shares of today, as the splits since then left them */
      p.sold += left; p.soldUnits += left; p.soldFor = plus(p.soldFor, into(got, r.currency, p.currency, r.date)); p.soldCost = plus(p.soldCost, cost); p.soldCostBase = plus(p.soldCostBase, costBase); p.realized = plus(p.realized, gain); p.realizedBase = plus(p.realizedBase, gainBase); p.realizedPrice = plus(p.realizedPrice, byPrice); p.realizedFx = plus(p.realizedFx, minus(gainBase, byPrice));
    }

    /* a price from before a split belongs to other shares than the ones held after it, and is never used for them. at: the day the number of shares is from
       the price of a security on the day: live (only for today), else the newest dated one from the Prices tab, a broker's file or the owner; it says from when it is */
    const told = new Map(); for (const q of positions) if (q.symbol && q.price > 0) (told.get(q.symbol) || told.set(q.symbol, []).get(q.symbol)).push(q);
    const upTo = (l, d) => { let lo = 0, hi = l.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (l[m][0] <= d) { r = m; lo = m + 1; } else hi = m - 1; } return l[r]; };
    const priceOf = (s, c, a, at, day = D.day || today) => {
      const x = sec.get(s) || {}, cand = []; if (day === today && x.live && !crossed(s, a, x.liveDate || day, at)) return { price: x.live, currency: x.currency, from: 'live', at: x.liveDate || day };
      const h = upTo(prices[s] || [], day); if (h) cand.push({ price: h[1], currency: curOf(s, c), from: 'history', at: h[0] }); for (const q of told.get(s) || []) if (q.date <= day) cand.push({ price: q.price, currency: q.currency, from: 'broker', at: q.date }); if (x.typed && x.typedDate && x.typedDate <= day) cand.push({ price: x.typed, currency: x.currency, from: 'typed', at: x.typedDate });
      const l = cand.filter((q) => !crossed(s, a, q.at, at)).sort((p, q) => (p.at < q.at ? 1 : p.at > q.at ? -1 : 0)); return l[0] || { price: null, currency: curOf(s, c), from: cand.length || x.live ? 'split' : 'none', at: '' };
    };
    const holding = (a, at, symbol, currency, quantity, cost, costBase, more) => {
      let q = priceOf(symbol, currency, a, at); if (q.from === 'split') issues.push({ why: 'price_before_split', account: a, what: symbol, about: symbol, partial: true }); if (unsplit(symbol, a) && at === day) { issues.push({ why: 'split_missing', account: a, what: symbol, about: symbol, partial: true }); q = { ...q, price: null, from: 'none', at: '' }; } if (odd.has(a + '|' + symbol)) q = { ...q, price: null, from: 'none', at: '' };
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
        if (s.bank && !s.known) { o.missing.push(a.name); o.unknown = true; } else for (const c in s.cash) cash(c, s.cash[c]);          // movements without any balance don't say what the account holds
        o.deposited = sum(s.flows, (f) => f.base); o.flows = s.flows; o.income = s.income; o.native = s.native; const all = [...o.holdings, ...o.closed]; o.realized = sum(all, (h) => h.realizedBase);
        /* a broker's own list of holdings, when there is one, checks the movements */
        const said = joined(positions.filter((p) => p.account === a.id && p.date === day && p.symbol)); if (said.length) for (const k of new Set([...said.map((p) => p.symbol), ...o.holdings.map((h) => h.symbol)])) { const x = said.find((p) => p.symbol === k), y = o.holdings.find((h) => h.symbol === k); if (Math.abs((x ? x.quantity : 0) - (y ? y.quantity : 0)) > 1e-3) issues.push({ why: 'differs', account: a.id, what: k, said: x ? x.quantity : 0, worked: y ? y.quantity : 0 }); }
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
    return { base, day, accounts: out, issues, ...(D.trace ? { trace: { line, pair, prices, priceOf, curOf } } : {}) };
  }

  /* what is owed today. A card with its card numbers is brought up to date from the purchases and the bill payments after its balance date: the payment lowers the bank and the debt together, so net worth doesn't move.
     Any other debt with a payment after its balance date is out of date: how much of the payment was interest isn't known, so it is counted as written and said */
  function owed(D) {
    const { debts = [], purchases = [], moves = [], sheet = '', rates = {}, base, day, cardBill = () => false } = D, cards = debts.filter((d) => d.card), out = [];
    for (const d of debts) {
      const o = { id: d.id, name: d.name, type: d.type, currency: d.currency, date: d.date, balance: d.balance, stale: false, added: 0, paid: 0 };
      if (d.balance != null && d.date <= day) {
        const says = (b) => d.words.some((w) => (b.what + ' ' + (b.note || '')).toLowerCase().includes(w.toLowerCase())), pays = moves.filter((b) => /^out$/i.test(b.dir) && b.amount > 0 && b.date.slice(0, 10) > d.date && b.date.slice(0, 10) <= day && (d.words.length ? says(b) : d.card && cards.length === 1 && cardBill(b.what)));
        if (d.card && d.cards.length && d.currency === sheet) { o.added = purchases.filter((t) => t.date.slice(0, 10) > d.date && t.date.slice(0, 10) <= day && d.cards.includes(String(t.card).replace(/\D/g, '').slice(-4))).reduce((s, t) => s + t.amount, 0); o.paid = pays.reduce((s, b) => s + b.amount, 0); o.balance = M.cents(d.balance + o.added - o.paid); } else o.stale = pays.length > 0;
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
