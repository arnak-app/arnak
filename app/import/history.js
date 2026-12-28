/* Arnak · the price history, set up with one press. Google Finance fills it, through one cell for each security in the owner's own Prices tab (exchange rates: Rates).
   1. ask: a cell for each one that is missing, in free columns on the right, under a heading that starts with ? so nothing counts yet
   2. hold it against the truth: the currency, and the prices the owner paid (core/price-check.js)
   3. show it. Only what the owner keeps gets its real heading; every other cell is emptied again
   A column the owner has is never changed. What Google doesn't have stays missing and is named. */
(function () {
  'use strict';
  const M = window.ArnakMoney, B = window.ArnakRecords, A = window.ArnakData, C = window.ArnakPriceCheck, T = window.ArnakText, text = (v) => String(v == null ? '' : v).trim(), wait = (ms) => new Promise((r) => setTimeout(r, ms)), problem = (id, x) => Object.assign(new Error(id), { problem: { id, ...x } });
  const letter = (i) => (i > 25 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + (i % 26)), before = (d, n) => new Date(Date.parse(d) - n * 864e5).toISOString().slice(0, 10), GOOD = /^[A-Z0-9][A-Z0-9.:_\-]{0,39}$/, NAME = /^[A-Z0-9][A-Z0-9 .:_@\-\/]{0,39}$/, FUNDS = { MUTF: 'USD', MUTF_CA: 'CAD', MUTF_IN: 'INR' };
  const read = () => ({ decimal: T.read.decimal, order: T.read.order }), S = { phase: 'idle', items: [], done: 0, error: null };

  /* everything that needs a history, with what is there. from, to: the days it is needed for: from the first movement until it was sold, or today */
  function needs() {
    const V = window.mnBookView && window.mnBookView(T.currency); if (!V) return rates([]); const today = V.day, out = [], by = new Map(), left = {}, splits = {}, ids = new Set(V.listed.filter((a) => a.detail === 'movements').map((a) => a.id)), held = new Map(window.ArnakPrices.list().map((o) => [o.symbol, o])), sec = new Map(V.securities.map((s) => [s.symbol, s]));
    for (const r of [...V.moves].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))) {
      if (!r.symbol || !r.quantity || !ids.has(r.account)) continue; const o = by.get(r.symbol) || { symbol: r.symbol, from: r.date, to: '', trades: [], cur: r.currency }, k = r.account + '|' + r.symbol, n = left[k] || 0; if (r.type === 'split' && n > 1e-6 && !(splits[r.symbol] ??= new Map()).has(r.date)) splits[r.symbol].set(r.date, (n + r.quantity) / n);
      left[k] = n + r.quantity; o.to = r.date; if (/^(buy|sell|reinvest)$/.test(r.type) && r.price > 0) o.trades.push({ row: r.row, date: r.date, price: r.price, currency: r.currency }); by.set(r.symbol, o);
    }
    let first = today; for (const o of by.values()) {
      const h = held.get(o.symbol), s = sec.get(o.symbol) || {}, currency = (h && h.currency) || s.currency || o.cur; if (o.from < first) first = o.from; const to = h ? today : o.to;
      out.push({ kind: 'security', symbol: o.symbol, name: s.name || o.symbol, currency, from: o.from, to, trades: o.trades.filter((t) => t.currency === currency), splits: [...(splits[o.symbol] || [])], google: guesses({ google: s.google, ticker: s.ticker || o.symbol.split('@')[0], exchange: s.exchange, currency, same: window.ArnakFunds.SAME[(s.ticker || o.symbol.split('@')[0]).toUpperCase() + '|' + currency] }) });
    }
    if (!by.size) return rates([]); const P = window.ArnakPortfolio, w = window.ArnakSettings.get('inv.funds'), funds = P ? P.fundList() : [];
    for (const f of w ? funds.filter((x) => w.includes(x.symbol)) : funds.slice(0, 1)) if (!by.has(f.symbol)) out.push({ kind: 'fund', symbol: f.symbol, name: f.name, currency: f.currency || '', from: before(first, 7), to: today, trades: [], splits: [], google: f.google ? [f.google] : guesses({ ticker: f.symbol, currency: f.currency }) });
    const need = [...new Set([...out.map((o) => o.currency), ...V.listed.filter((a) => ids.has(a.id)).map((a) => a.currency)])].filter((c) => c && c !== T.currency).map((c) => ({ currency: c, days: [first, today] }));
    return [...out.map((o) => { const cover = C.cover(V.prices[o.symbol] || [], o.from, o.to); return { ...o, state: cover.state, cover }; }), ...rates(need, (a, b, d) => { const x = V.rateOn(a, d), y = V.rateOn(b, d); return x != null && y != null; })];
  }
  /* the exchange rates: of what was bought (list), and of every other account, card and debt in another currency (mnForeign). A person without a single security needs them too */
  function rates(list, seen) {
    const others = window.mnForeign ? window.mnForeign() : [], known = others.known || seen, home = T.currency, today = window.$today(), by = new Map(), ask = new Map(), out = []; for (const x of [...list, ...others]) by.set(x.currency, new Set([...(by.get(x.currency) || []), ...x.days]));
    /* every missing currency is asked against the dollar, and the home currency too: two currencies meet through it (core/money.js). Google's other pairs are worse: euros to shekels stood 5% too low from 17 August to 30 September 2025. What is there already for those days isn't asked again */
    for (const [c, days] of by) { const miss = [...days].filter((d) => !known(c, home, d)); if (!miss.length) out.push({ symbol: c + '/' + home, google: [], state: 'all' }); /* a dollar rate that itself goes by way of a third currency can't be used for a further step, so that one is asked too */ for (const x of [c, home]) if (x !== 'USD') for (const d of miss) { const r = known(x, 'USD', d); if (!r || r.via) ask.set(x, (ask.get(x) || new Set()).add(d)); } }
    /* the usual way round first. All from the earliest day, because the dollar serves several currencies */
    const first = [...by.values()].reduce((m, s) => [...s].reduce((a, d) => (d < a ? d : a), m), today); for (const [x, days] of ask) { const l = [x + 'USD', 'USD' + x]; if (!/^(EUR|GBP|AUD|NZD)$/.test(x)) l.reverse(); out.push({ symbol: l[0].slice(0, 3) + '/' + l[0].slice(3), google: l.map((p) => 'CURRENCY:' + p), state: 'none', days: [...days] }); }
    return out.map((o) => ({ kind: 'rate', name: o.symbol, currency: '', from: first, to: today, trades: [], splits: [], ...o }));
  }
  /* what to ask Google, best first. Every answer is held against the currency and the prices paid, so a wrong one is refused */
  const PLACE = { LSE: ['LON:'], TASE: ['TLV:'], XETRA: ['ETR:', 'AMS:', ''], PARIS: ['EPA:'], AMSTERDAM: ['AMS:'], MADRID: ['BME:'], MILAN: ['BIT:', 'AMS:', ''], SWISS: ['SWX:'], TORONTO: ['TSE:'], HONGKONG: ['HKG:'], ASX: ['ASX:'], TOKYO: ['TYO:'], US: ['', 'NYSEARCA:', 'NASDAQ:', 'NYSE:'] }, MONEY = { GBP: ['LON:'], ILS: ['TLV:'], USD: ['', 'LON:'], EUR: ['', 'ETR:', 'AMS:', 'EPA:'], CAD: ['TSE:'], CHF: ['SWX:'], AUD: ['ASX:'], HKD: ['HKG:'] };
  function guesses(o) { const t = text(o.ticker).toUpperCase(), l = GOOD.test(t) ? (PLACE[o.exchange] || MONEY[o.currency] || ['']).map((p) => p + t) : []; if (o.currency === 'USD' && /^[A-Z]{4}X$/.test(t)) l.unshift('MUTF:' + t); if (o.same) l.push(o.same); return [...new Set([text(o.google).toUpperCase(), ...l].filter((x) => GOOD.test(x)))]; }

  const TAB = { security: 'Prices', fund: 'Prices', rate: 'Rates' }, WIDE = { Prices: 702, Rates: 26 }, date = (d) => 'DATE(' + d.split('-').map(Number).join(';') + ')';
  /* pounds, shekels and rand are also quoted in hundredths: there the heading says which one it is, so nobody has to work it out later */
  const heading = (o) => o.symbol + (o.kind !== 'rate' && /^(GBP|ILS|ZAR)$/.test(o.currency) ? ` (${o.currency})` : '');
  /* a rate is headed by the way round it was asked: USD/ILS or ILS/USD */
  const pair = (g) => g.slice(9, 12) + '/' + g.slice(12), title = (o, g) => (o.kind === 'rate' ? pair(g) : heading(o));
  /* one cell. k: what Google's number is divided by (London and Tel Aviv are quoted in hundredths). ask: the heading also says the currency and the name Google knows */
  const cell = (o, g, k, ask) => { const q = '"' + g + '"', f = (n) => `SUBSTITUTE(IFERROR(GOOGLEFINANCE(${q};"${n}");"");"'";"")`, c = k === 1 ? 'Col2' : 'Col2/' + k; return `=QUERY(GOOGLEFINANCE(${q};"price";${date(before(o.from, 10))};TODAY();"DAILY");"select Col1, ${c} label Col1 'Date', ${c} '${ask ? '?' + o.symbol : title(o, g)}${ask ? `|"&${f('currency')}&"|"&${f('name')}&"` : ''}' format Col1 'yyyy-mm-dd'";1)`; };
  const get = async (range, tab) => { try { return await A.read(range); } catch (e) { throw e.code === 'no_tab' ? problem('tab', { tab }) : problem('read'); } };
  /* writes only into the given columns of row 1. The cells before them are skipped (null), which also lets Google add columns to a narrow tab */
  async function put(tab, cells) { if (!cells.length) return; const last = Math.max(...cells.map(([c]) => c)) + 1, line = Array(last + 1).fill(null); for (const [c, v] of cells) { line[c] = v; line[c + 1] = ''; /* both cells of each, so that everything goes out in one piece: a window closed right after Cancel leaves no question behind */ } try { await A.write(`${tab}!A1:${letter(last)}1`, [line]); } catch (e) { throw problem(e.code === 'permission' ? 'permission' : 'write'); } }
  let run = 0;
  async function start() {
    if (S.phase === 'busy') return; if (S.phase === 'review') await cancel(); const me = ++run, items = needs().filter((o) => o.state === 'none' && NAME.test(o.symbol)); Object.assign(S, { phase: 'busy', items, done: 0, error: null });
    try { await ask(items, me); if (me === run) S.phase = 'review'; } catch (e) { const at = S.items; if (me === run) { await clear(at).catch(() => {}); Object.assign(S, { phase: 'idle', items: [], error: e.problem ? e : problem('read') }); } if (!e.problem) console.warn('[arnak] history', e); }
  }
  /* another symbol for one of them, typed by the owner */
  async function again(symbol, typed) { const o = S.items.find((x) => x.symbol === symbol), g = text(typed).toUpperCase(); if (!o || S.phase !== 'review') return; if (!GOOD.test(g)) throw problem('symbol', { x: text(typed) || '—' }); const me = ++run; S.phase = 'busy'; o.google = [g]; o.got = null; try { await ask([o], me); } finally { if (me === run) S.phase = 'review'; } }
  async function ask(items, me) {
    for (const tab of ['Prices', 'Rates']) {
      const l = items.filter((o) => TAB[o.kind] === tab); if (!l.length) continue; const rows = await get(`${tab}!A:${letter(WIDE[tab] - 1)}`, tab), used = rows.reduce((n, r) => { let i = r.length; while (i && !text(r[i - 1])) i--; return Math.max(n, i); }, 0); if (me !== run) return;
      let free = Math.max(used, ...S.items.filter((o) => o.col != null && TAB[o.kind] === tab).map((o) => o.col + 2)); for (const o of l) { o.try = 0; if (o.col == null) { o.col = free; free += 2; } } const no = l.filter((o) => o.col + 2 > WIDE[tab]); for (const o of no) { o.got = { why: 'room' }; o.col = null; }
      let left = l.filter((o) => o.col != null && o.google.length); for (const o of l) if (!o.google.length) { o.got = { why: 'unknown' }; o.col = null; }
      while (left.length) {
        await put(tab, left.map((o) => [o.col, cell(o, o.google[o.try], 1, true)])); if (me !== run) { await clear(left); return; } const a = Math.min(...left.map((o) => o.col)), z = Math.max(...left.map((o) => o.col)) + 1, open = new Set(left), next = [];
        for (let i = 0; i < 10 && open.size; i++) { await wait(window.ArnakHistory.pause * (i ? 1 : 0.6)); const v = await get(`${tab}!${letter(a)}:${letter(z)}`, tab); if (me !== run) { await clear(left); return; }
          for (const o of open) { const c = o.col - a, h = text((v[0] || [])[c]), q = text((v[0] || [])[c + 1]); if (q.startsWith('?' + o.symbol) && v.length > 1) { open.delete(o); weigh(o, q, v.map((r) => [r[c], r[c + 1]])); } else if (i > 2 && /^#/.test(h) && !/loading/i.test(h)) { open.delete(o); o.got = { why: 'unknown', google: o.google[o.try] }; } } }
        for (const o of open) o.got = { why: 'unknown', google: o.google[o.try] }; for (const o of left) { if (!o.got.ok || o.got.shaky) { if (!o.best || rank(o.got) > rank(o.best)) o.best = o.got; if (o.google[++o.try]) { next.push(o); continue; } o.got = o.best; } S.done++; } left = next;
      }
    }
  }
  const rank = (g) => (g.ok ? 9 - (g.odd || 0) / 1e5 : ({ unknown: 0, days: 1, currency: 1, other: 2, unit: 3, split: 4 }[g.why] || 0));
  function weigh(o, head, block) {
    const google = o.google[o.try], [, cur = '', name = ''] = head.split('|'), said = cur || FUNDS[google.split(':')[0]] || '', rate = o.kind === 'rate'; if (!rate && (!said || (o.currency && M.code(said) !== o.currency))) { o.got = { why: 'currency', google, name, said: said || '?' }; return; }
    const k = rate ? 1 : Math.round(1 / M.major(1, said)), heads = [['Date', 'X'], ...block.slice(1)], jumps = {}, raw = (B.prices(heads, read(), { securities: [], activity: [], positions: [], issues: [], odd: jumps }).X || []).map(([d, p]) => [d, p / k]), rateOdd = rate ? B.steady(raw) : null, series = rateOdd ? rateOdd.rows : raw, odd = (jumps.X || 0) + (rateOdd ? rateOdd.odd.length : 0); if (!series.length) { o.got = { why: 'unknown', google }; return; }
    /* rates that don't help with a single day that is missing: another column would change nothing */
    if (rate && !o.days.some((d) => series.some(([x]) => x <= d && x >= before(d, 7)))) { o.got = { why: 'days', google }; return; }
    const c = C.check(series, o.trades, o.splits), got = { google, name: rate ? pair(google) : name, k, odd, shaky: rate && odd > 2, currency: M.code(said), check: c, cover: C.cover(series, o.from, o.to), last: series[series.length - 1] }; o.got = c.fit === 'bad' ? { ...got, why: c.why } : { ...got, ok: true };
  }
  async function clear(items) { for (const tab of ['Prices', 'Rates']) await put(tab, items.filter((o) => o.col != null && TAB[o.kind] === tab).map((o) => [o.col, ''])); for (const o of items) o.col = null; }
  /* the questions are taken out of the Sheet again, also when the owner closes the window in the middle */
  async function cancel() { run++; const l = S.items; Object.assign(S, { phase: 'idle', items: [], error: null }); await clear(l); }
  /* keep: the symbols the owner wants. The others are emptied */
  async function save(keep) {
    const l = S.items, yes = l.filter((o) => o.got && o.got.ok && keep.includes(o.symbol)); S.phase = 'busy'; S.error = null;
    try { for (const tab of ['Prices', 'Rates']) await put(tab, l.filter((o) => o.col != null && TAB[o.kind] === tab).map((o) => [o.col, yes.includes(o) ? cell(o, o.got.google, o.got.k, false) : ''])); } catch (e) { S.phase = 'review'; S.error = e; throw e; }
    run++; Object.assign(S, { phase: 'idle', items: [] }); await wait(window.ArnakHistory.pause); A.refresh('b_prices'); A.refresh('b_rates'); return yes.length;
  }
  /* ---- the owner decides ---- */
  /* the prices don't fit what was paid, and the owner says they are right. by: a hundred times too much or too little is put right first, and then it has to fit */
  function accept(o) { if (o.got && /^(other|split)$/.test(o.got.why)) o.got = { ...o.got, ok: true, sure: true }; }
  const times = (g) => (g && g.why === 'unit' ? (g.check.off[0].ratio < 1 ? 100 : 0.01) : 1);
  /* prices the owner has: a table with a date and a closing price in each line, from a file or pasted. Nothing is guessed: a line that can't be read is counted, two prices for one day count as neither, and an adjusted close isn't a price anybody paid.
     → { rows: [[day, price]], lost: lines left out } */
  function table(raw) {
    const F = window.ArnakImportFile, R = window.ArnakRead, t = F.check(raw); if (t.error) throw problem(t.error); const l = F.parse(t.text).lines.filter((x) => !x.broken).map((x) => x.cells.map(text)), broken = F.parse(t.text).lines.length - l.length, isDate = (v) => /\d.*[-/. ].*\d/.test(v) && !!(R.date(v, 'DMY') || R.date(v, 'MDY')), at = l.findIndex((r) => r.some(isDate)); if (at < 0) throw problem('table');
    const rows = l.slice(at), head = at ? l[at - 1].map((x) => x.toLowerCase()) : [], d = rows[0].findIndex(isDate), named = (re) => head.findIndex((h, i) => i !== d && re.test(h)); let p = named(/^(close|closing price|close\/last|last price|nav|price|שער|שער סגירה|שער נעילה|מחיר|מחיר סגירה)\b|^(שער|מחיר)/); if (p < 0) { const n = rows[0].map((v, i) => i).filter((i) => i !== d && rows.some((r) => R.number(r[i]) != null)); if (n.length !== 1 || /adj|מתואם/.test(head[n[0]] || '')) throw problem('table'); p = n[0]; } if (/adj|מתואם/.test(head[p] || '')) throw problem('table');
    const how = { order: R.order(rows.map((r) => r[d])) || read().order, decimal: R.decimal(rows.map((r) => r[p] || '')) || read().decimal }, by = new Map(), twice = new Set(); let lost = broken; for (const r of rows) { const day = R.date(r[d], how.order), v = R.number(r[p], how); if (!day || day > window.$today() || !(v > 0)) { lost++; continue; } if (by.has(day) && by.get(day) !== v) twice.add(day); by.set(day, v); } for (const x of twice) { by.delete(x); lost += 2; } if (!by.size) throw problem('table'); return { rows: [...by].sort((a, b) => (a[0] < b[0] ? -1 : 1)), lost };
  }
  /* held against the prices paid, like Google's. What is already in the Sheet for a day stays as it is */
  function bring(symbol, raw, k) {
    const o = needs().find((x) => x.symbol === symbol && x.kind !== 'rate'); if (!o) throw problem('table'); const V = window.mnBookView(T.currency), was = V.prices[symbol] || [], has = new Set(was.map(([d]) => d)), t = table(raw), rows = t.rows.map(([d, p]) => [d, +(p / (k || 1)).toPrecision(12)]), add = rows.filter(([d]) => !has.has(d)); if (!add.length) throw problem('same');
    const c = C.check(rows, o.trades, o.splits), all = [...was, ...add].sort((a, b) => (a[0] < b[0] ? -1 : 1)), got = { name: o.name, currency: o.currency, k: k || 1, check: c, cover: C.cover(all, o.from, o.to), last: rows[rows.length - 1], lost: t.lost, add }; return { ...o, got: c.fit === 'bad' ? { ...got, why: c.why } : !c.seen && !k && !was.length && heading(o) !== o.symbol ? { ...got, why: 'ask' } : { ...got, ok: true } };          // nothing to tell pounds from pence: the owner says which
  }
  /* into two free columns of their own, below their real heading. The security is then taken off the list of what Google was asked */
  async function keepOwn(o) {
    const g = o.got; if (!g || !g.ok || !g.add.length) return; const asked = S.items.find((x) => x.symbol === o.symbol); if (asked) { await clear([asked]); S.items = S.items.filter((x) => x !== asked); if (!S.items.length) S.phase = 'idle'; }
    const rows = await get(`Prices!A:${letter(WIDE.Prices - 1)}`, 'Prices'), used = rows.reduce((n, r) => { let i = r.length; while (i && !text(r[i - 1])) i--; return Math.max(n, i); }, 0), c = Math.max(used, ...S.items.filter((x) => x.col != null && TAB[x.kind] === 'Prices').map((x) => x.col + 2)); if (c + 2 > WIDE.Prices) throw problem('room');
    const range = (n) => `Prices!A1:${letter(c + 1)}${n}`, line = (a, b) => [...Array(c).fill(null), a, b];
    try { await A.write(range(1), [line('Date', "'" + heading(o))]); await A.write(range(g.add.length + 1), [line(null, null), ...g.add.map(([d, p]) => line(d, p))]); } catch (e) { await A.write(range(1), [line('', '')]).catch(() => {}); throw problem(e.code === 'permission' ? 'permission' : 'write'); }
    await wait(window.ArnakHistory.pause); A.refresh('b_prices');
  }
  window.ArnakHistory = { S, pause: 1500, needs, start, again, cancel, save, accept, times, bring, keepOwn };
})();
