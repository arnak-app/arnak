/* Arnak · where the price of a security comes from: Google Finance, or a price the owner types. Writes only to the security's own row in Securities, and only what the owner chose.
   A missing price stays missing. A price is shown with its name, currency and day before it is used, and one in another currency is refused. */
(function () {
  'use strict';
  const M = window.ArnakMoney, B = window.ArnakRecords, A = window.ArnakData, TAB = 'Securities', HEAD = ['Symbol', 'Name', 'Type', 'Currency', 'Google symbol', 'Price now', 'Price date', 'Typed price', 'Typed date'];
  const read = () => ({ decimal: window.ArnakText.read.decimal, order: window.ArnakText.read.order }), text = (v) => String(v == null ? '' : v).trim(), wait = (ms) => new Promise((r) => setTimeout(r, ms)), problem = (id, x) => Object.assign(new Error(id), { problem: { id, ...x } });
  const letter = (i) => String.fromCharCode(65 + i), data = (id) => { const d = dash.data(id); return d.status === 'ok' ? d.data : []; }, PROBE = /^\?\|/, FUNDS = { MUTF: 'USD', MUTF_CA: 'CAD', MUTF_IN: 'INR' };

  const row = (rows, symbol) => { const at = {}; for (const h of HEAD) at[h] = B.column(rows[0] || [], h); const i = rows.findIndex((r, n) => n && text(r[at.Symbol]).toUpperCase() === symbol); return { at, n: i + 1, get: (h) => (i < 0 || at[h] < 0 ? '' : text(rows[i][at[h]])) }; };
  const col = (rows, symbol, h) => { const s = B.column(rows[0] || [], 'Symbol'), i = B.column(rows[0] || [], h), r = rows.slice(1).find((x) => text(x[s]).toUpperCase() === symbol); return r && i >= 0 ? text(r[i]) : ''; };
  /* every security held now, those without a price first. own: a price the owner's Sheet works out in its own way; it is left alone */
  function list() {
    const k = data('book')[0], rows = data('b_securities'), out = new Map(); if (!k) return [];
    for (const a of k.accounts) for (const h of a.holdings) { const o = out.get(h.symbol) || { symbol: h.symbol, name: h.name, currency: h.currency, quantity: 0, price: h.price, from: h.priceFrom, at: h.priceAt, old: h.old }; o.quantity += h.quantity; out.set(h.symbol, o); }
    const last = {}, accs = B.accounts(data('b_accounts'), read()).rows, see = (r) => { if (r.symbol && r.price > 0 && !(last[r.symbol] && last[r.symbol].date > r.date)) last[r.symbol] = { price: r.price, currency: r.currency, date: r.date }; }; B.activity(data('b_activity'), accs, read()).rows.filter((r) => /^(buy|sell|reinvest)$/.test(r.type)).forEach(see); B.positions(data('b_positions'), accs, read()).rows.forEach(see);
    return [...out.values()].map((o) => { const r = row(rows, o.symbol), now = r.get('Price now'), raw = r.get('Currency') || o.currency; return { ...o, raw, ticker: (col(rows, o.symbol, 'Ticker') || o.symbol.split('@')[0]).toUpperCase(), exchange: B.market(col(rows, o.symbol, 'Exchange')), google: r.get('Google symbol'), own: !r.get('Google symbol') && !!now && !PROBE.test(now), last: last[o.symbol] && last[o.symbol].currency === o.currency ? last[o.symbol] : null }; }).sort((a, b) => (a.price == null ? 0 : 1) - (b.price == null ? 0 : 1) || (a.symbol < b.symbol ? -1 : 1));
  }
  const missing = () => list().filter((o) => o.price == null);
  /* a first guess, never used without the owner: London and Tel Aviv have their own market name, a US fund has five letters and ends in X */
  const PLACE = { LSE: 'LON:', TASE: 'TLV:', XETRA: 'ETR:', PARIS: 'EPA:', AMSTERDAM: 'AMS:', MADRID: 'BME:', MILAN: 'BIT:', SWISS: 'SWX:', TORONTO: 'TSE:', TOKYO: 'TYO:', HONGKONG: 'HKG:', ASX: 'ASX:' };
  const guess = (o) => (o.google || (/^[A-Z0-9.\-]+$/.test(o.ticker) ? (PLACE[o.exchange] || { GBP: 'LON:', ILS: 'TLV:' }[o.currency] || (o.currency === 'USD' && /^[A-Z]{4}X$/.test(o.ticker) ? 'MUTF:' : '')) + o.ticker : ''));

  /* the row of the security, freshly read; made when the tab doesn't have it yet */
  async function find(o) {
    const get = async () => { try { return await A.read(TAB + '!A:Z'); } catch (e) { throw e.code === 'no_tab' ? problem('tab', { tab: TAB }) : problem('read'); } }; let rows = await get(), r = row(rows, o.symbol); if (!(rows[0] || []).length) throw problem('tab', { tab: TAB }); if (HEAD.some((h) => r.at[h] < 0 && !/^(Name|Type)$/.test(h))) throw problem('heading', { tab: TAB });
    if (!r.n) { const line = Array(rows[0].length).fill(''); for (const [h, v] of [['Symbol', "'" + o.symbol], ['Name', "'" + o.name], ['Currency', o.currency]]) if (r.at[h] >= 0) line[r.at[h]] = v; await A.append(TAB + '!A:' + letter(rows[0].length - 1), [line]); rows = await get(); r = row(rows, o.symbol); if (!r.n) throw problem('write'); } return r;
  }
  const cell = (r, h) => TAB + '!' + letter(r.at[h]) + r.n, put = async (r, h, v) => { try { await A.write(cell(r, h), [[v]]); } catch (e) { throw problem(e.code === 'permission' ? 'permission' : 'write'); } }, look = async (o, h) => row(await A.read(TAB + '!A:Z'), o.symbol).get(h);
  const ymd = (x) => `YEAR(${x})&"-"&MONTH(${x})&"-"&DAY(${x})`, day = (s) => `IFERROR(${ymd(`GOOGLEFINANCE(${s};"tradetime")`)};IFERROR(${ymd(`GOOGLEFINANCE(${s};"date")`)};""))`;

  /* asks Google through the security's own empty cell. → { google, price, currency, date, name }, in the currency the security is counted in */
  let open = null;
  async function probe(o, typed) {
    await cancel(); const google = text(typed).toUpperCase(); if (!/^[A-Z0-9][A-Z0-9.:_\-]{0,39}$/.test(google)) throw problem('symbol', { x: text(typed) || '—' });
    const r = await find(o), now = r.get('Price now'); if (r.get('Google symbol') || (now && !PROBE.test(now))) throw problem('own'); open = { o, r }; const s = '"' + google + '"', f = (n) => `GOOGLEFINANCE(${s};"${n}")`;
    try {
      await put(r, 'Price now', `="?|"&ROUND(1000000*${f('price')};0)&"|"&IFERROR(${f('currency')};"")&"|"&${day(s)}&"|"&IFERROR(${f('name')};"")`); let v = ''; for (let i = 0; i < 8 && !PROBE.test(v); i++) { await wait(window.ArnakPrices.pause * (i ? 1 : 0.5)); v = await look(o, 'Price now'); if (i > 2 && /^#/.test(v)) break; }
      const [, big, cur, date, name] = v.split('|'), price = Number(big) / 1e6; if (!PROBE.test(v) || !(price > 0)) throw problem('unknown', { x: google }); const said = cur || FUNDS[google.split(':')[0]] || ''; if (!said || M.code(said) !== M.code(o.raw)) throw problem('currency', { x: said || '?', y: o.currency });
      /* London is quoted in pence and Tel Aviv in agorot. k: what Google's number is divided by to be in the unit of the security's row */
      const k = M.major(1, o.raw) / M.major(1, said), got = { google, price: M.major(price, said), currency: o.currency, date: window.ArnakRead.date(date) || '', name: name || google, k }; open.got = got; return got;
    } catch (e) { await cancel().catch(() => {}); throw e.problem ? e : problem('read'); }
  }
  /* the question is taken out of the Sheet again */
  async function cancel() { if (!open) return; const { o, r } = open; open = null; if (PROBE.test(await look(o, 'Price now')) || /^#/.test(await look(o, 'Price now'))) await put(r, 'Price now', ''); }
  async function use() {
    if (!open || !open.got) return; const { o, r, got } = open, at = letter(r.at['Google symbol']) + r.n; open = null; await put(r, 'Google symbol', "'" + got.google); await put(r, 'Price now', `=GOOGLEFINANCE(${at};"price")` + (got.k === 1 ? '' : got.k > 1 ? '/' + got.k : '*' + 1 / got.k)); await put(r, 'Price date', '=' + day(at)); A.refresh('b_securities');
  }
  /* back to no source: the three cells that `use` filled are emptied */
  async function remove(o) { const r = await find(o); if (!r.get('Google symbol')) return; for (const h of ['Price now', 'Price date', 'Google symbol']) await put(r, h, ''); A.refresh('b_securities'); }
  async function type(symbol, price, date) {
    const o = list().find((x) => x.symbol === symbol); if (!o) throw problem('write'); if (!(price > 0) || !Number.isFinite(price)) throw problem('price'); if (!window.ArnakRead.date(date) || date > window.$today()) throw problem('day'); const r = await find(o); await put(r, 'Typed price', +(price / M.major(1, o.raw)).toPrecision(12)); await put(r, 'Typed date', date); A.refresh('b_securities');
  }
  window.ArnakPrices = { pause: 1500, list, missing, guess, probe, cancel, use, remove, type };
})();
