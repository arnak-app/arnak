/* Arnak · the tabs of the investment book as clean rows: Accounts, Activity, Positions, Securities, Debts, Rates, Prices. Pure functions.
   Columns are found by their heading, in any order. A row that can't be understood is left out and listed in issues with its row number: never half-read, never read as 0.
   issues = [{ tab, row, why, what }]. why: words of code (missing, unknown, unreadable, currency, repeated, …), put into the owner's language by the screen. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, M = node ? require('./money.js') : root.ArnakMoney, R = node ? require('./read.js') : root.ArnakRead;
  const PLAIN = /^-?[\d.,]*$/;          // only digits: no word and no currency to look for
  const text = (v) => { const s = String(v == null ? '' : v); return /\s/.test(s) ? s.replace(/\s+/g, ' ').trim() : s; }, low = (v) => text(v).toLowerCase(), word = (v) => low(v).replace(/[\s-]+/g, '_');
  const HEAD = { account: ['account id'], id: ['account id', 'account', 'code'], quantity: ['qty', 'units', 'shares'], type: ['kind', 'action'], symbol: ['ticker'], as_of: ['updated', 'value date', 'balance date'], google: ['google symbol', 'price source'], payment_words: ['bank words'], price_now: ['price'], fingerprint: ['id'], former_symbols: ['former symbol', 'was'] };
  function table(values, fields) {
    const h = (values[0] || []).map(low), at = {}; for (const f of fields) { const names = [f.replace(/_/g, ' '), ...(HEAD[f] || [])]; at[f] = names.map((n) => h.indexOf(n)).find((i) => i >= 0) ?? -1; }
    return { at, rows: values.slice(1).map((r, i) => ({ row: i + 2, get: (f) => (at[f] < 0 ? '' : r[at[f]] ?? '') })).filter((x) => fields.some((f) => text(x.get(f)) !== '')) };
  }
  /* two names of one account: capitals and spaces don't matter */
  const key = (v) => text(v).replace(/\s+/g, ' ').toLowerCase();
  /* where a heading of docs/book.md stands in a tab, also when the owner wrote it in one of its other names */
  /* Ticker is another word for Symbol, unless the tab has both */
  function column(head, name) { const h = (head || []).map(low), n = low(name); if (n === 'ticker') return h.includes('symbol') ? h.indexOf(n) : -1; const f = Object.keys(HEAD).find((k) => k.replace(/_/g, ' ') === n || HEAD[k].includes(n)); return [n, ...(f ? [f.replace(/_/g, ' '), ...HEAD[f]] : [])].map((x) => h.indexOf(x)).find((i) => i >= 0) ?? -1; }
  const reader = (o) => ({ num: (v) => (typeof v === 'string' && !PLAIN.test(v) && (v.match(/\p{L}{3,}/gu) || []).some((w) => M.written(w).length === 0) ? null : R.number(v, o)), day: (v) => R.date(v, o && o.order) });
  const has = (v) => text(v) !== '';

  /* group: investments, retirement, bank. detail: movements (the Activity tab), positions (holdings at a date), value (typed), investments (the row with this name in the Investments tab), ledger (the Ledger tab), bank (the Bank tab) */
  const GROUPS = ['investments', 'retirement', 'bank'], DETAIL = ['movements', 'positions', 'value', 'investments', 'ledger', 'bank'];
  function accounts(values, o) {
    const T = table(values, ['id', 'name', 'institution', 'type', 'group', 'currency', 'tax', 'detail', 'status', 'cost_method', 'value', 'as_of', 'note']), F = reader(o), issues = [], out = [], used = new Set(), bad = (x, why, what) => { issues.push({ tab: 'Accounts', row: x.row, why, what }); };
    for (const x of T.rows) {
      const id = text(x.get('id')), currency = M.code(x.get('currency')); if (!id) { bad(x, 'missing', 'id'); continue; } if (used.has(low(id))) { bad(x, 'repeated', id); continue; } if (!M.isCode(currency)) { bad(x, has(x.get('currency')) ? 'unreadable' : 'missing', 'currency'); continue; }
      const group = low(x.get('group')), detail = low(x.get('detail')) || 'movements', method = low(x.get('cost_method')) || 'average'; if (!GROUPS.includes(group)) { bad(x, has(group) ? 'unknown' : 'missing', 'group'); continue; } if (!DETAIL.includes(detail)) { bad(x, 'unknown', detail); continue; } if (!['average', 'fifo'].includes(method)) { bad(x, 'unknown', method); continue; }
      let value = null, date = ''; if (detail === 'value') { value = F.num(x.get('value')); date = F.day(x.get('as_of')); if (value != null && M.contradicts(x.get('value'), currency)) { bad(x, 'currency', text(x.get('value'))); value = null; } else if (value == null) bad(x, has(x.get('value')) ? 'unreadable' : 'missing', 'value'); if (!date) bad(x, has(x.get('as_of')) ? 'unreadable' : 'missing', 'date'); }
      else if (detail === 'movements' && group === 'bank' && has(x.get('value')) && !M.contradicts(x.get('value'), currency)) { value = F.num(x.get('value')); date = F.day(x.get('as_of')); if (!date) value = null; }          // a balance the owner typed, for an account whose statements have none
      used.add(low(id)); out.push({ id, row: x.row, name: text(x.get('name')) || id, institution: text(x.get('institution')), type: text(x.get('type')), group, currency, tax: text(x.get('tax')), detail, open: !/^(closed|no|undone)$/.test(low(x.get('status'))), method, value, date, note: text(x.get('note')) });
    }
    return { rows: out, issues };
  }

  /* Undone in Status: the app closed the account because its only import was undone (import/run.js). It is open again as soon as rows that count arrive for it, such as the corrected statement.
     A balance that was typed and closed because it is the same account (Note: same as …, ui/first-steps.js) counts again while that account is Undone. One the owner closed says Closed and stays closed. → the tab as it counts, the same list when nothing changes */
  function awake(accs, ...tabs) {
    const s = column(accs[0], 'Status'), id = column(accs[0], 'Account ID'), off = (r) => key(r[s]) === 'undone'; if (s < 0 || id < 0 || !accs.some(off)) return accs; const note = column(accs[0], 'Note'), twin = (r) => (key(r[s]) === 'closed' && note >= 0 && key((/^\s*same as (.+)$/i.exec(String(r[note] ?? '')) || [])[1])) || '';
    const live = new Set(tabs.flatMap((t) => { const h = (t || [])[0], a = column(h, 'Account'), c = column(h, 'Status'); return a < 0 ? [] : t.slice(1).filter((r) => !/^cancell?ed$/.test(key(r[c]))).map((r) => key(r[a])); }));
    const gone = new Set(accs.filter((r) => off(r) && !live.has(key(r[id]))).map((r) => key(r[id])));
    const last = new Map(); accs.forEach((r) => { if (gone.has(twin(r))) last.set(twin(r), r); });          // typed twice: the later one
    return accs.map((r) => ((off(r) && live.has(key(r[id]))) || last.get(twin(r)) === r ? r.map((x, i) => (i === s ? 'Open' : x)) : r));
  }

  /* cancel = an earlier movement taken back, whole or in part: quantity and amount are the opposite of what it did. cash_in_lieu = money for a fraction of a share that a split or a merger left over
     amount = the change in the account's cash: + in, − out, after fee and tax. quantity = the change in units. The direction of a purchase or a sale is known from its type, whatever sign the file gave it */
  const TYPES = { buy: 1, sell: -1, dividend: 0, reinvest: 1, interest: 0, fee: 0, tax: 0, deposit: 0, contribution: 0, employer_match: 0, withdrawal: 0, transfer_in: 1, transfer_out: -1, fx: 0, split: 0, correction: 0, cash_in_lieu: 0, cancel: 0, spending: 0, income: 0, own_transfer: 0 }, CASH = ['spending', 'income', 'own_transfer'];
  /* CASH: movements of a bank account or a card. The sign counts: spending above 0 is a refund. own_transfer: between the owner's own accounts, also a card's bill; neither spending nor income.
     balance = what the account held after the movement, as the bank says it; below 0 is owed */
  function activity(values, accs, o) {
    const T = table(values, ['date', 'account', 'type', 'symbol', 'quantity', 'price', 'amount', 'currency', 'fee', 'tax', 'link', 'import', 'fingerprint', 'status', 'note', 'category', 'balance']), F = reader(o), issues = [], out = [], prints = new Map(), by = new Map(accs.map((a) => [low(a.id), a]));
    for (const x of T.rows) {
      const bad = (why, what) => { issues.push({ tab: 'Activity', row: x.row, account: text(x.get('account')), why, what: text(what) }); };
      if (/^(cancelled|canceled)$/.test(low(x.get('status')))) continue;                                      // an import that was undone: its rows stay in the Sheet and count for nothing
      const a = by.get(low(x.get('account'))), date = F.day(x.get('date')), type = word(x.get('type')); if (!a) { bad(has(x.get('account')) ? 'unknown' : 'missing', x.get('account') || 'account'); continue; } if (!date) { bad(has(x.get('date')) ? 'unreadable' : 'missing', x.get('date') || 'date'); continue; } if (!(type in TYPES)) { bad(type ? 'unknown' : 'missing', x.get('type') || 'type'); continue; }
      const raw = text(x.get('currency')), currency = raw ? M.code(raw) : a.currency; if (!M.isCode(currency)) { bad('unreadable', raw); continue; }
      const v = {}, broken = ['quantity', 'price', 'amount', 'fee', 'tax', 'balance'].find((f) => { v[f] = F.num(x.get(f)); return v[f] == null && has(x.get(f)); }); if (broken) { bad('unreadable', x.get(broken)); continue; }
      const odd = ['price', 'amount', 'fee', 'tax'].find((f) => M.contradicts(x.get(f), currency)); if (odd) { bad('currency', x.get(odd)); continue; }
      const print = text(x.get('fingerprint')); if (print) { const k = low(a.id) + '|' + print; if (prints.has(k)) { bad('repeated', 'row ' + prints.get(k)); continue; } prints.set(k, x.row); }
      const symbol = text(x.get('symbol')).toUpperCase(), side = TYPES[type]; let { quantity, amount } = v; const worked = amount == null && v.price != null && ['buy', 'sell', 'reinvest'].includes(type); const pounds = amount && quantity && v.price && Math.abs(amount / (quantity * v.price)) < 0.05; for (const f of ['price', 'amount', 'fee', 'tax']) if (!pounds || f === 'price') v[f] = M.major(v[f], raw); amount = v.amount;          // a price in pence beside an amount in pounds: the two together say so
      if (['buy', 'sell', 'reinvest', 'split', 'cancel'].includes(type) && (!symbol || !quantity)) { bad('missing', symbol ? 'quantity' : 'symbol'); continue; } if (/^transfer/.test(type) && !symbol && amount == null) { bad('missing', 'amount'); continue; } if (/^transfer/.test(type) && symbol && !quantity) { bad('missing', 'quantity'); continue; }
      if (['dividend', 'interest', 'fee', 'tax', 'deposit', 'contribution', 'employer_match', 'withdrawal', 'fx', 'cash_in_lieu', ...CASH].includes(type) && amount == null) { bad('missing', 'amount'); continue; }
      if (type === 'cash_in_lieu' && !symbol) { bad('missing', 'symbol'); continue; }
      if ((type === 'buy' || type === 'reinvest') && quantity < 0) { bad('direction', x.get('quantity')); continue; }          // a purchase of minus ten could be a sale or one taken back
      if (type === 'cash_in_lieu' && quantity != null) quantity = -Math.abs(quantity); if (side && quantity != null) quantity = side * Math.abs(quantity);
      if ((type === 'buy' || type === 'reinvest') && amount == null && v.price != null) amount = -(quantity * v.price + Math.abs(v.fee || 0) + Math.abs(v.tax || 0)); else if (type === 'sell' && amount == null && v.price != null) amount = -quantity * v.price - Math.abs(v.fee || 0) - Math.abs(v.tax || 0); else if (type === 'cancel' && amount == null && v.price != null) amount = -quantity * v.price + Math.abs(v.fee || 0) + Math.abs(v.tax || 0);
      if (['buy', 'sell', 'reinvest'].includes(type) && amount == null) { bad('missing', 'amount'); continue; }
      if (type === 'buy' || type === 'reinvest' || type === 'withdrawal' || (type === 'transfer_out' && !symbol)) amount = -Math.abs(amount); else if (type === 'sell' && amount < 0 && -amount <= Math.abs(v.fee || 0) + Math.abs(v.tax || 0) + 0.005) { /* a sale worth less than its fee costs money */ } else if (type === 'cancel') amount = amount == null ? null : -Math.sign(quantity) * Math.abs(amount); else if (['sell', 'deposit', 'contribution', 'employer_match'].includes(type) || (type === 'transfer_in' && !symbol)) amount = Math.abs(amount);
      out.push({ row: x.row, date, account: a.id, type, symbol, quantity: quantity || 0, price: v.price, amount, currency, fee: Math.abs(v.fee || 0), tax: Math.abs(v.tax || 0), link: text(x.get('link')), import: text(x.get('import')), print, ...(worked ? { worked } : {}), sure: !!print, note: text(x.get('note')), ...(CASH.includes(type) ? { category: text(x.get('category')), balance: M.major(v.balance, raw) } : {}) });
    }
    return { rows: out, issues };
  }

  /* a movement that was taken back never happened: it and its cancel count for nothing. Part of it: the rest stays, at the same price.
     The one meant has the same account, security and currency, the opposite direction and the same price, on or before the day of the cancel. One that isn't found, or could be several at different prices, is said and never guessed.
     What the two don't settle between them (a fee that wasn't paid back) stays as a fee. → { rows, issues } */
  function settle(rows) {
    const undo = rows.filter((r) => r.type === 'cancel'); if (!undo.length) return { rows, issues: [] }; const cut = new Map(), extra = [], issues = [], left = (r) => Math.abs(r.quantity) - (cut.get(r) ? cut.get(r).q : 0), by = new Map(); for (const r of rows) if (r.type !== 'cancel' && r.symbol && r.quantity) { const k = r.account + '|' + r.symbol; if (by.has(k)) by.get(k).push(r); else by.set(k, [r]); }
    for (const c of [...undo].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))) {
      const q = Math.abs(c.quantity), split = (r) => r.type === 'split', share = (r) => q / Math.abs(r.quantity), rest = (r) => (c.amount == null || r.amount == null ? 0 : r.amount * share(r) + c.amount), say = (why, partial) => issues.push({ why, account: c.account, row: c.row, what: c.symbol, about: c.symbol, line: c.line, ...(partial ? { partial } : {}) });
      const fit = (by.get(c.account + '|' + c.symbol) || []).filter((r) => r.date <= c.date && left(r) >= q - 1e-6 && (split(r) ? !c.amount : r.currency === c.currency && Math.sign(r.quantity) === -Math.sign(c.quantity) && Math.abs(rest(r)) <= r.fee + r.tax + c.fee + c.tax + 0.02)), exact = fit.filter((r) => Math.abs(left(r) - q) < 1e-6), l0 = exact.length ? exact : fit, least = Math.min(...l0.map((r) => Math.abs(rest(r)))), l = l0.filter((r) => Math.abs(rest(r)) < least + 0.005), same = l.filter((r) => r.date === c.date), pick = (same.length ? same : l).at(-1);
      if (!pick) { say('cancel_alone', true); continue; } const kinds = new Set((same.length ? same : l).map((r) => [r.date, r.amount == null ? '' : (r.amount / r.quantity).toFixed(4), r.type].join('|'))); if (kinds.size > 1) say('cancel_unsure', c.amount == null);
      const k = cut.get(pick) || { q: 0, a: 0 }, res = rest(pick); k.q += q; k.a += (pick.amount || 0) * share(pick); cut.set(pick, k); if (Math.abs(res) >= 0.005) extra.push({ ...c, type: 'fee', quantity: 0, price: null, amount: res, fee: 0, tax: 0 });
    }
    const out = []; for (const r of rows) { if (r.type === 'cancel') continue; const k = cut.get(r); if (!k) { out.push(r); continue; } if (left(r) < 1e-6) continue; const s = left(r) / Math.abs(r.quantity); out.push({ ...r, quantity: r.quantity * s, amount: r.amount == null ? null : r.amount - k.a, fee: r.fee * s, tax: r.tax * s }); }
    return { rows: out.concat(extra), issues };
  }

  /* holdings at a date, for an account without its history. An empty symbol is cash. Only the newest date of each account counts */
  function positions(values, accs, o) {
    const T = table(values, ['account', 'date', 'symbol', 'quantity', 'price', 'currency', 'cost', 'value', 'import', 'status']), F = reader(o), issues = [], all = [], by = new Map(accs.map((a) => [low(a.id), a])), seen = new Map();
    for (const x of T.rows) {
      const a = by.get(low(x.get('account'))), date = F.day(x.get('date')), bad = (why, what) => { issues.push({ tab: 'Positions', row: x.row, account: text(x.get('account')), why, what: text(what), id: a ? a.id : '', date: date || '', about: text(x.get('symbol')).toUpperCase() }); }; if (/^cancell?ed$/.test(low(x.get('status')))) continue; if (!a) { bad('unknown', x.get('account') || 'account'); continue; } if (!date) { bad(has(x.get('date')) ? 'unreadable' : 'missing', x.get('date') || 'date'); continue; }
      const raw = text(x.get('currency')) || a.currency, currency = M.code(raw), v = {}, broken = ['quantity', 'price', 'cost', 'value'].find((f) => { v[f] = F.num(x.get(f)); return v[f] == null && has(x.get(f)); }), odd = ['price', 'cost', 'value'].find((f) => M.contradicts(x.get(f), currency)); if (!M.isCode(currency)) { bad('unreadable', raw); continue; } if (broken) { bad('unreadable', x.get(broken)); continue; } if (odd) { bad('currency', x.get(odd)); continue; }
      const symbol = text(x.get('symbol')).toUpperCase(); if (symbol ? v.quantity == null : v.value == null) { bad('missing', symbol ? 'quantity' : 'value'); continue; }
      const k = [low(a.id), date, symbol, currency].join('|'); const from = text(x.get('import')); if (seen.has(k) && !(o && o.parts) && (!from || seen.get(k) !== from)) { bad('repeated', symbol || 'cash'); continue; } seen.set(k, from);          // one file may list a holding in several lines: they are parts of it, and the book adds them up
      /* a row in pence: cash is pence, as written. Brokers write the price in pence and often the value and the cost in pounds: the price and the number of shares tell which. The cost is written like the value. Without them it isn't known, and is never taken for pounds */
      const minor = M.major(1, raw) !== 1; if (minor) {
        const worth = symbol && v.quantity && v.price ? Math.abs(v.quantity * M.major(v.price, raw)) : 0, tell = (n) => (n == null || !worth ? null : n / worth > 20 ? M.major(n, raw) : n / worth < 5 ? n : null); const value = symbol ? tell(v.value) : M.major(v.value, raw); v.cost = value != null && v.cost != null ? v.cost * (value / v.value) : tell(v.cost); v.value = value;
      }
      all.push({ row: x.row, account: a.id, date, symbol, quantity: v.quantity, price: M.major(v.price, raw), currency, cost: v.cost, value: v.value, import: text(x.get('import')) });
    }
    if (o && o.all) return { rows: all, issues };
    const newest = {}; for (const p of all) if (!(newest[p.account] > p.date)) newest[p.account] = p.date; return { rows: all.filter((p) => p.date === newest[p.account]), issues };
  }

  /* ---------- which security ----------
     Symbol is the security's own, lasting name in every tab. Usually its ticker. A ticker means different companies on different markets, so a second security with the same ticker gets a longer name: BP@LSE, or BP@GBP when the market isn't known.
     Optional columns say more: Ticker, Exchange, ISIN, Former symbols (FB for META), Also in (currencies the owner confirmed it is traded in as well). */
  const MARKETS = { LSE: 'XLON LSE LON LONDON', US: 'US USA NYSE XNYS NASDAQ XNAS NMS NGS NASDAQGS NASDAQGM NASDAQCM ARCA NYSEARCA ARCX PCX AMEX NYSEAMERICAN XASE BATS BZX', TASE: 'TASE XTAE TLV', XETRA: 'XETRA XETR ETR IBIS IBIS2 GER', PARIS: 'XPAR EPA SBF PARIS', MADRID: 'XMAD BME BM MADRID', AMSTERDAM: 'XAMS AMS AEB AMSTERDAM', MILAN: 'XMIL BIT BVME MILAN', SWISS: 'XSWX SIX SWX EBS VTX', TORONTO: 'XTSE TSX TOR', TOKYO: 'XTKS TYO TSEJ', HONGKONG: 'XHKG HKEX HKG SEHK', ASX: 'XASX ASX' }, MARKET = {}; for (const k in MARKETS) for (const w of MARKETS[k].split(' ')) MARKET[w] = k;
  const market = (v) => { const s = text(v).toUpperCase().replace(/[^A-Z0-9]/g, ''); return MARKET[s] || s; }, isin = (v) => { const s = text(v).toUpperCase(); return /^[A-Z]{2}[A-Z0-9]{9}\d$/.test(s) ? s : ''; }, list = (v) => text(v).toUpperCase().split(/[\s,;]+/).filter(Boolean);
  /* known: securities as below. q: { ticker, isin, exchange, currency, priced: the row says a price in that currency }
     → { key } it is this one · { same: one it may be } the owner must say · { fresh: true } nobody knows it · {} several fit and nothing tells them apart */
  function which(known, q) {
    if (q.isin) { const h = known.find((k) => k.isin === q.isin); if (h) return { key: h.symbol }; } const all = known.filter((k) => k.symbol === q.ticker || k.ticker === q.ticker || k.former.includes(q.ticker)), l = all.filter((k) => !(q.isin && k.isin)); if (!l.length) return { fresh: true };
    const money = (k) => k.currency === q.currency || k.also.includes(q.currency), apart = (k) => !!(q.exchange && k.exchange && q.exchange !== k.exchange), fit = l.filter((k) => money(k) && !apart(k)), own = l.filter((k) => k.symbol === q.ticker && q.ticker.includes('@'));
    if (own.length) return { key: own[0].symbol }; if (fit.length === 1) return { key: fit[0].symbol }; if (fit.length > 1) { const x = fit.filter((k) => q.exchange && k.exchange === q.exchange); return x.length === 1 ? { key: x[0].symbol } : {}; }
    return q.priced ? { same: l[0].symbol } : l.length === 1 ? { key: l[0].symbol } : {};
  }
  /* a name for a second security with a ticker that is taken */
  function nameFor(known, q) { const taken = (s) => known.some((k) => k.symbol === s || k.former.includes(s)), first = q.ticker.split('@')[0] + '@' + (q.exchange || q.currency); let s = known.some((k) => k.symbol === q.ticker || k.ticker === q.ticker || k.former.includes(q.ticker)) ? first : q.ticker, i = 2; while (taken(s)) s = first + '-' + i++; return s; }

  /* price now = a live cell of the Sheet; typed price = the owner's own, with its date */
  function securities(values, o) {
    const T = table(values, ['symbol', 'name', 'type', 'currency', 'google', 'price_now', 'price_date', 'typed_price', 'typed_date', 'ticker', 'exchange', 'isin', 'former_symbols', 'also_in']), F = reader(o), issues = [], out = [], used = new Set();
    for (const x of T.rows) {
      const symbol = text(x.get('symbol')).toUpperCase(), raw = text(x.get('currency')), currency = M.code(raw), bad = (why, what) => { issues.push({ tab: 'Securities', row: x.row, why, what: text(what) }); }; if (!symbol) { bad('missing', 'symbol'); continue; } if (used.has(symbol)) { bad('repeated', symbol); continue; } if (!M.isCode(currency)) { bad(raw ? 'unreadable' : 'missing', raw || symbol + ' currency'); continue; }
      used.add(symbol); const price = (f) => { const v = F.num(x.get(f)); if (v != null && M.contradicts(x.get(f), currency)) { bad('currency', x.get(f)); return null; } return v > 0 ? M.major(v, raw) : null; };
      out.push({ symbol, name: text(x.get('name')) || symbol, type: text(x.get('type')), currency, ...(M.major(1, raw) !== 1 ? { hundredths: true } : {}), google: text(x.get('google')), live: price('price_now'), liveDate: F.day(x.get('price_date')), typed: price('typed_price'), typedDate: F.day(x.get('typed_date')), ticker: (text(x.get('ticker')).toUpperCase() || symbol).split('@')[0], exchange: market(x.get('exchange')), isin: isin(x.get('isin')) || isin(symbol), former: list(x.get('former_symbols')), also: list(x.get('also_in')).map(M.code) });
    }
    return { rows: out, issues };
  }

  /* balance = what is owed, as a positive amount. A card may have a credit (a negative balance); a loan can't */
  function debts(values, o) {
    const T = table(values, ['id', 'name', 'type', 'currency', 'balance', 'as_of', 'cards', 'payment_words', 'status', 'note']), F = reader(o), issues = [], out = [], used = new Set();
    for (const x of T.rows) {
      const bad = (why, what) => { issues.push({ tab: 'Debts', row: x.row, why, what: text(what) }); }, id = text(x.get('id')) || text(x.get('name')), currency = M.code(x.get('currency')), type = word(x.get('type')); if (/^(paid|closed)$/.test(low(x.get('status')))) continue;
      if (!id) { bad('missing', 'id'); continue; } if (used.has(low(id))) { bad('repeated', id); continue; } used.add(low(id)); if (!M.isCode(currency)) { bad('missing', 'currency'); continue; }
      const card = /card/.test(type), date = F.day(x.get('as_of')); let balance = F.num(x.get('balance')); if (balance == null) bad(has(x.get('balance')) ? 'unreadable' : 'missing', x.get('balance') || 'balance'); else if (M.contradicts(x.get('balance'), currency)) { bad('currency', x.get('balance')); balance = null; } else if (balance < 0 && !card) { bad('negative', x.get('balance')); balance = null; }
      if (!date) { bad(has(x.get('as_of')) ? 'unreadable' : 'missing', x.get('as_of') || 'date'); balance = null; }
      out.push({ id, row: x.row, name: text(x.get('name')) || id, type: type || 'loan', card, currency, balance, date, cards: text(x.get('cards')).split(/[\s,;·]+/).map((c) => c.replace(/\D/g, '')).filter(Boolean).map((c) => c.padStart(4, '0').slice(-4)), words: text(x.get('payment_words')).split(/\s*[;|]\s*/).filter(Boolean) });
    }
    return { rows: out, issues };
  }

  /* a Rates tab: a Date column, then columns named by pair, 'USD/ILS' (1 dollar in shekels). Several Date columns may stand side by side: each pair belongs to the nearest one on its left */
  function rates(values, o) {
    const F = reader(o), head = (values[0] || []).map(text), cols = []; let d = -1; head.forEach((h, i) => { if (/^date$/i.test(h)) d = i; else { const m = /^([A-Z]{3})\s*\/\s*([A-Z]{3})$/i.exec(h); if (m && d >= 0) cols.push([i, d, m[1].toUpperCase(), m[2].toUpperCase()]); } });
    const rows = [], issues = []; values.slice(1).forEach((r, n) => { for (const [i, k, from, to] of cols) { if (!has(r[i])) continue; const date = F.day(r[k]), rate = F.num(r[i]); if (!date || !(rate > 0)) { if (!/^#/.test(text(r[i]))) issues.push({ tab: 'Rates', row: n + 2, why: 'unreadable', what: text(r[i]) }); continue; } rows.push({ date, from, to, rate }); } });
    const by = {}; for (const r of rows) (by[r.from + '/' + r.to] ??= []).push(r); const odd = new Set(); for (const k in by) steady(by[k].map((r) => [r.date, r.rate, r])).odd.forEach((x) => odd.add(x[2]));
    const good = {}; for (const k in by) good[k] = by[k].filter((r) => !odd.has(r)); const c = crossed(good); c.out.forEach((r) => odd.add(r));
    return { rows: rows.filter((r) => !odd.has(r)), issues, odd: odd.size, wrong: c.wrong, apart: c.apart };
  }
  /* daily rates that jump away for a day or two and come back. Google Finance has them (24 December 2026: shekels to dollars about 5% wrong on one day in seven, until September 2025). Such a day isn't used: the last good rate before it holds.
     Only between days with rates close by on both sides, and only more than 3% from both: a real fall that stays is kept, and so is a list with one rate a month. A wrong rate that lasts for weeks can't be seen here: crossed() finds it.
     Prices really do move, so for them (by: 2) only a day at less than half or more than twice the days on both sides goes (Google had Teva at a tenth of its price on 24 and 25 December 2025) */
  function steady(series, by = 1.03) {
    const s = [...series].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)), far = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5 > 6, mid = (l) => { const v = l.map((x) => x[1]).sort((a, b) => a - b), n = v.length; return n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2; }, off = (v, m) => (v > m * by ? 1 : v * by < m ? -1 : 0);
    const odd = s.filter((x, i) => { const a = s.slice(Math.max(0, i - 3), i).filter((y) => !far(y[0], x[0])), z = s.slice(i + 1, i + 4).filter((y) => !far(y[0], x[0])); if (a.length < 2 || z.length < 2) return false; return off(x[1], mid(a)) * off(x[1], mid(z)) > 0; }); return { rows: s.filter((x) => !odd.includes(x)), odd };
  }
  /* a wrong rate that lasts. Its shape alone proves nothing: the pound fell and came back in a week in September 2022, the shekel in March 2020. But euros to shekels can also be worked out through the dollar, and the two ways always agree: in ten years of Google's rates (2016 to 2026) never more than 1.3% apart, also in those weeks. From 17 August to 30 September 2025 they stood 5% apart, and Google's euro to shekel was the wrong one.
     So: where three pairs close a circle (or a pair is there both ways round) and don't agree within 3%, the pair that jumped when it began, while the others stood still, is left out for those days, and the others answer for it. If it isn't clear which one jumped, nothing is left out and the pairs are named (apart).
     by: { 'EUR/ILS': [{ date, from, to, rate }] } → { out: the rows left out, wrong: [{ pair, from, to, n }] for three days and more, apart: [names] } */
  function crossed(by) {
    const V = {}, out = [], wrong = [], apart = new Set(), names = Object.keys(by), money = [...new Set(names.flatMap((k) => k.split('/')))].sort(), size = (a, b) => Math.abs(Math.log(a / b)), gap = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5; for (const k of names) V[k] = new Map(by[k].map((r) => [r.date, r]));
    const one = (k) => ({ keys: [k], at: (d) => { const r = V[k].get(d); return r && r.rate; } }), side = (a, b) => { const keys = [a + '/' + b, b + '/' + a].filter((k) => V[k]); return keys.length && { keys, at: (d) => { for (const k of keys) { const r = V[k].get(d); if (r) return k === a + '/' + b ? r.rate : 1 / r.rate; } } }; };
    function hold(sides) {
      const small = sides.map((s) => s.keys.flatMap((k) => [...V[k].keys()])).sort((a, b) => a.length - b.length)[0], l = [...new Set(small)].sort().filter((d) => sides.every((s) => s.at(d))), off = l.map((d) => Math.abs(sides.reduce((t, s) => t + Math.log(s.at(d)), 0)) > Math.log(1.03));
      /* which one moved between two neighbouring days: at least 2%, and twice as much as any other */
      const moved = (a, b) => { if (!a || !b || gap(a, b) > 10) return null; const m = sides.map((s) => size(s.at(a), s.at(b))), top = Math.max(...m), i = m.indexOf(top); return top >= 0.02 && m.every((x, j) => j === i || x * 2 <= top) ? i : -1; };
      for (let i = 0; i < l.length; i++) {
        if (!off[i]) continue; let j = i; while (off[j + 1]) j++; const start = moved(l[i - 1], l[i]), end = moved(l[j], l[j + 1]), who = start == null ? end : end == null || end === -1 ? start : start === -1 || start === end ? end : -1, n = j - i + 1, name = (s) => s.keys[0];
        if (who == null || who < 0) { if (n >= 3) sides.forEach((s) => apart.add(name(s))); } else { let c = 0; for (const k of sides[who].keys) for (const [d, r] of [...V[k]]) if (d >= l[i] && d <= l[j]) { V[k].delete(d); out.push(r); c++; } if (n >= 3) wrong.push({ pair: name(sides[who]), from: l[i], to: l[j], n: c }); }
        i = j;
      }
    }
    for (const k of names) { const [a, b] = k.split('/'); if (a < b && V[b + '/' + a]) hold([one(k), one(b + '/' + a)]); }
    money.forEach((a, i) => money.slice(i + 1).forEach((b, j) => money.slice(i + j + 2).forEach((c) => { const l = [side(a, b), side(b, c), side(c, a)]; if (l.every(Boolean)) hold(l); })));
    return { out, wrong, apart: [...apart] };
  }
  /* a price that jumps to ten, a hundred or a thousand times itself (or to a tenth, …) and, within four months, back by the same: another unit, never a market. Any other jump there and back is kept: GameStop did ×2.3 and back within a week in January 2021. A jump of ten that stays may be a split, and is kept too */
  function units(series) {
    const p = (a, b) => { const l = Math.log10(b / a), k = Math.round(l); return k && Math.abs(l - k) < 0.07 ? k : 0; }, days = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5, jump = series.map((x, i) => (i && days(series[i - 1][0], x[0]) <= 10 ? p(series[i - 1][1], x[1]) : 0)), odd = new Set();
    for (let i = 1; i < series.length; i++) { if (!jump[i]) continue; let j = i + 1; while (j < series.length && !jump[j]) j++; if (j < series.length && jump[j] === -jump[i] && days(series[i][0], series[j][0]) <= 122) { for (let k = i; k < j; k++) odd.add(series[k]); i = j; } }
    return { rows: series.filter((x) => !odd.has(x)), odd: [...odd] };
  }
  /* a Prices tab: a Date column, then one column for each symbol, in pounds, shekels or whatever the security's own currency is. Several Date columns may stand side by side, as in Rates.
     A column may say its unit itself: 'TEVA (ILA)' is in agorot, 'TEVA (ILS)' in shekels, 'VOD (GBX)' in pence.
     k: { securities, activity, positions, issues, odd }, odd takes the number of days left out by steady(), the others are rows read by the functions above. With it, a column that doesn't say its unit, of a currency that is also quoted in hundredths, is held against the prices the owner paid or typed: they are either about the same or a hundred times apart.
     When they can't tell, a security listed in agorot or pence gets no prices from that column, and issues names it. A hundredfold is never guessed */
  const HUNDREDTHS = /^(GBP|ILS|ZAR)$/, days = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5;
  function prices(values, o, k) {
    const F = reader(o), at = [], cols = (values[0] || []).map((h, i) => { const s = text(h), m = /^(.*\S)\s*\(([A-Za-z]{3})\)$/.exec(s), mark = m && (m[2] !== M.code(m[2]) || M.isCode(m[2])) ? m[2] : ''; return { symbol: (mark ? m[1] : s).toUpperCase(), mark, rows: [] }; }); let d0 = 0; cols.forEach((c, i) => { if (i && c.symbol === 'DATE') d0 = i; at[i] = d0; });
    for (const r of values.slice(1)) { let d = '', n = -1; for (let i = 1; i < cols.length; i++) { if (!cols[i].symbol || at[i] === i || !has(r[i])) continue; if (n !== at[i]) d = F.day(r[n = at[i]]); const v = d && F.num(r[i]); if (v > 0) cols[i].rows.push([d, v]); } }
    const out = {}, sec = new Map(k ? k.securities.flatMap((s) => [s.symbol, ...(s.former || [])].map((n) => [n, s])) : []);
    for (const c of cols) { if (!c.rows.length) continue; const s = sec.get(c.symbol), by = c.mark ? (s && s.currency !== M.code(c.mark) ? null : M.major(1, c.mark)) : s && HUNDREDTHS.test(s.currency) ? hundredths(c, s, k) : 1; if (by == null) { k.issues.push({ why: 'price_unit', what: c.symbol }); continue; } const l = (out[c.symbol] ??= []); for (const [d, v] of c.rows) l.push([d, by === 1 ? v : +(v * by).toPrecision(12)]); }
    for (const s in out) { const l = steady(out[s], 2), u = units(l.rows); out[s] = u.rows; if (k && k.odd) k.odd[s] = l.odd.length + u.odd.length; if (k && u.odd.length) k.issues.push({ why: 'price_run', what: s }); } return out;
  }
  /* what the column is multiplied by: 1, 0.01, or null when nobody can say. Only the prices nearest in time are asked, and none more than 400 days away */
  function hundredths(c, s, k) {
    const mine = (r) => r.price > 0 && (r.symbol === s.symbol || (s.former || []).includes(r.symbol)) && r.currency === s.currency, told = [...k.activity.filter((r) => mine(r) && (/^(buy|sell|reinvest)$/.test(r.type) || (!s.hundredths && r.type === 'transfer_in'))), ...k.positions.filter(mine)].map((r) => [r.date, r.price]);          // shares moved in carry the price once paid, long before: enough for a doubt, not enough to divide by a hundred
    if (s.typed && s.typedDate) told.push([s.typedDate, s.typed]); if (s.live && s.liveDate) told.push([s.liveDate, s.live]);
    const l = c.rows, near = (d) => l.reduce((b, r) => (days(r[0], d) < days(b[0], d) ? r : b)), seen = told.map(([d, p]) => { const r = near(d); return { gap: days(r[0], d), x: r[1] / p }; }).filter((q) => q.gap <= 400), close = seen.filter((q) => q.gap <= 7), says = close.length ? close : seen, one = says.filter((q) => q.x > 0.25 && q.x < 4).length, hundred = says.filter((q) => q.x > 40 && q.x < 250).length;
    if (s.hundredths) return hundred && !one ? 0.01 : one && !hundred ? 1 : null; return hundred > one ? null : 1;
  }

  const API = { key, column, awake, settle, which, nameFor, market, isin, accounts, activity, positions, securities, debts, rates, steady, crossed, units, prices, TYPES: Object.keys(TYPES).filter((t) => !CASH.includes(t)), CASH };
  if (node) module.exports = API; else root.ArnakRecords = API;
})(typeof window !== 'undefined' ? window : globalThis);
