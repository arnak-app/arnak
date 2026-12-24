/* Arnak · the list of holdings, open and closed, built from the data. Pure functions, no DOM, no network.
   Nothing here names a security: a stock, ETF, Israeli fund or currency that shows up in the Ledger gets its own row.
   Where each number comes from, best first:
     value  the Investments tab's own row (the widget and the daily snapshot read the same row) → units × price × rate
     price  Live prices tab → Market data live cell → last stored close → last statement → last trade (each with its date)
     cost   the broker's cost on the last statement, rolled forward with later trades → Investments tab → Ledger
   A price or a rate that isn't known stays unknown (null). It is never 0 and never guessed. */
(function (root) {
  'use strict';
  const $t = (k, v) => (root.$t ? root.$t(k, v) : k);
  const IV = root.ArnakInvest || (typeof require !== 'undefined' ? require('./invest.js') : null);
  const SIGN = { ILS: '₪', USD: '$', EUR: '€', GBP: '£', GBX: 'p' };
  const RESERVED = new Set(['cash', 'bank', 'harel', 'menora', 'study']);           // keys the app uses for other things
  const PALETTE = ['#EE5F1E', '#F7A989', '#5B8DEF', '#3DBE9B', '#B983FF', '#F2C14E', '#E5678F', '#7CC4F8', '#9AD17B', '#C98B5B', '#8F8CF2', '#D9A6E8', '#4FB3BF', '#E0A37E', '#A3B65A', '#6E8BB5'], CASH = '#4A4B50';
  const TICK = '[A-Z0-9][A-Z0-9.\\-]{0,11}';

  /* 'Excellence · Example Inc (EXMP)' → EXMP, 'FUND (an ETF)' → FUND, 'ABC S&P 500' → ABC, 'Cash' → '' */
  function symbolOf(text) {
    const s = String(text || '').replace(/^Excellence\s*·\s*/i, '').trim(), p = new RegExp('\\((' + TICK + ')\\)').exec(s);
    if (p && /[A-Z]/.test(p[1])) return p[1];
    const f = new RegExp('^(' + TICK + ')(?=$|[\\s·(])').exec(s); return f && /[A-Z]/.test(f[1]) ? f[1] : '';
  }
  const keyOf = (symbol) => { const k = String(symbol).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); return RESERVED.has(k) ? 'x-' + k : k; };
  const typeHe = (t) => { const s = String(t || ''); return /etf|israeli fund|mutual|fund/i.test(s) ? $t('holdings.etf') : /warrant|option/i.test(s) ? $t('holdings.option') : /bond|אג/i.test(s) ? $t('holdings.bond') : /stock|share/i.test(s) ? $t('holdings.stock') : s || $t('holdings.security'); };
  /* how a holding is priced, from the Holdings tab: a Google symbol, a fund that follows another symbol, or statements only */
  function source(text, symbol, currency) {
    const s = String(text || '').trim(), px = /\+\s*(?:[A-Z]+:)?([A-Z0-9.]+)\s+between/i.exec(s);
    if (px) return { proxy: px[1], google: '' };
    if (/statement/i.test(s)) return { proxy: '', google: '' };
    return { proxy: '', google: s || (currency && currency !== 'ILS' ? symbol : '') };
  }
  const cents = (v) => Math.round(v * 100) / 100;
  const asc = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);

  /* dollar and other rates: { USD: [[date, rate]…], now: { ILS: 1, USD: 3.3, … } }. A currency without a rate is simply absent */
  function rates(market, quotes, live) {
    const out = { now: { ILS: 1 } }, cols = new Set(); for (const r of market) for (const k in r) if (/^[A-Z]{3}ILS$/.test(k)) cols.add(k);
    for (const k of cols) { const s = market.filter((r) => r[k] > 0).map((r) => [r.date, r[k]]).sort((a, b) => (a[0] < b[0] ? -1 : 1)); if (s.length) { out[k.slice(0, 3)] = s; out.now[k.slice(0, 3)] = s[s.length - 1][1]; } }
    for (const q of quotes) if (/^[A-Z]{3}ILS$/.test(q.symbol) && q.price > 0) out.now[q.symbol.slice(0, 3)] = q.price;
    for (const r of live) { const m = /^([A-Z]{3})\/ILS now$/i.exec(r.name); if (m && r.value > 0) out.now[m[1].toUpperCase()] = r.value; }
    if (out.GBP) out.GBX = out.GBP.map(([d, v]) => [d, v / 100]); if (out.now.GBP) out.now.GBX = out.now.GBP / 100;
    return out;
  }

  /* every trade, one shape, from the Ledger; without a Ledger, from the Lots tab */
  function trades(ledger, lots) {
    if (!ledger.length) return lots.map((l) => { const symbol = symbolOf(l.holding) || l.holding, a = String(l.action); return { date: String(l.date).slice(0, 10), id: symbol, key: keyOf(symbol), symbol, kind: /sell/i.test(a) ? 'sell' : /transfer/i.test(a) ? 'transfer_in' : 'buy', units: Math.abs(l.units || 0), price: l.price, currency: l.currency || 'ILS', total: l.currency === 'USD' ? l.total_usd : l.total_ils, sure: true }; }).sort(asc);
    const out = [];
    for (const e of IV.live(IV.identify(ledger).ledger)) {
      if (!e.symbol || !e.units) continue;
      const cur = e.currency || 'USD', kind = e.units < 0 ? (e.kind === 'transfer_out' || e.kind === 'expired' ? e.kind : 'sell') : e.kind, cash = Math.abs(cur === 'USD' ? e.usd : cur === 'ILS' ? e.ils : 0), u = Math.abs(e.units);
      const t = { date: e.date, id: e.code || e.symbol, key: keyOf(e.symbol), symbol: e.symbol, kind, units: u, price: kind === 'expired' ? null : e.price, currency: cur, total: cash || (e.price ? cents(u * e.price) : null), sure: e.status === 'verified' };
      /* shares moved in from another account in several lines on one day are one event */
      const same = kind === 'transfer_in' && out.find((x) => x.kind === kind && x.id === t.id && x.date === t.date && x.currency === t.currency);
      if (same) { same.total = cents((same.total || 0) + (t.total || 0)); same.units += u; same.price = same.total / same.units; } else out.push(t);
    }
    return out.sort(asc);
  }

  /* the broker's cost at the last statement, moved forward with the trades after it; null when no statement has the holding */
  function brokerCost(ledger, code, stmts, fx) {
    const s = stmts.filter((r) => r.code === code && r.units > 0 && r.cost != null).sort(asc).pop(); if (!s) return null;
    let u = s.units, c = s.cost;
    for (const e of IV.live(IV.identify(ledger).ledger).filter((x) => x.code === code && x.units && x.date > s.date).sort(asc)) {
      if (e.units > 0) { const usd = e.currency !== 'ILS', r = usd ? IV.on(fx[e.currency] || [], e.date) : 1; if (r == null) return null; c += (e.kind === 'buy' && (e.usd || e.ils) && (e.currency === 'USD' || e.currency === 'ILS') ? Math.abs(usd ? e.usd : e.ils) : e.units * (e.price || 0)) * r; u += e.units; }
      else { c -= c * Math.min(1, -e.units / u); u += e.units; }
    }
    return cents(c);
  }

  /* D: { ledger, registry, statements, quotes, market, live, investments, lots, today } → { open, closed, dust, rates } */
  function build(D) {
    const { ledger = [], registry = [], statements = [], quotes = [], market = [], live = [], investments = [], lots = [] } = D;
    const fx = rates(market, quotes, live), pos = ledger.length ? IV.positions(ledger, fx) : [], all = trades(ledger, lots), issues = ledger.length ? IV.identify(ledger).issues : [];
    /* which security a price written under a bare symbol belongs to. Two securities with one symbol: only the one whose own price source it is */
    const twins = (s) => new Set(pos.filter((p) => p.symbol === s).map((p) => p.code)).size > 1, firstOf = (s) => { const e = ledger.find((x) => x.symbol === s && x.code && x.units); return e ? e.code : ''; };
    const acct = investments.filter((r) => /^Excellence/i.test(r.account)), used = new Set(), keys = new Set(), open = [], dust = [];
    const reg = (s, code) => registry.find((r) => code && r.code === code) || registry.find((r) => r.symbol === s) || {};
    const lp = (s) => live.find((x) => x.currency && symbolOf(x.name) === s);
    const lastSt = statements.reduce((m, r) => (r.date > m ? r.date : m), '');
    const uniq = (k) => { let n = k, i = 2; while (keys.has(n)) n = k + '-' + i++; keys.add(n); return n; };
    /* 'Example change today', 'S&P 500 (SPY) change today', 'FUND change today' */
    const setDay = (...names) => { const r = live.find((x) => { const m = /^(.+) change today$/i.exec(x.name); return m && names.some((n) => n && (m[1] === n || symbolOf(m[1]) === n)); }); return r ? r.value : null; };
    const quoteDay = (s) => { const q = quotes.find((x) => x.symbol === s); if (!q || !(q.price > 0) || !q.at) return null; const p = market.filter((r) => r[s] > 0 && r.date < q.at.slice(0, 10)).sort(asc).pop(); return p && IV.days(p.date, q.at.slice(0, 10)) <= 5 ? q.price / p[s] - 1 : null; };
    const mine = (s, code, cur, g) => {
      if (twins(s) && !(g.includes(':') && registry.filter((r) => r.symbol === s && r.source === g).map((r) => r.code).join() === code)) return false;
      return cur === 'USD' || cur === 'ILS' || g.includes(':');                                   // a bare ticker is a US listing: never the price of a security in euros or pounds
    };
    const priceOf = (s, code) => {
      const p = pos.find((x) => (code ? x.code === code : x.symbol === s)), cur = (p && p.currency) || (reg(s, code).currency) || (lp(s) || {}).currency || 'USD', l = lp(s);
      if (l && l.price > 0 && (!p || (l.currency === cur && !twins(s)))) return { price: l.price, cur: l.currency, from: 'live' };
      const q0 = quotes.find((x) => x.symbol === s), ok = mine(s, code, cur, (q0 && q0.google) || reg(s, code).source || ''), q = ok && q0 && q0.price > 0 ? q0 : null;
      if (q) return { price: q.price, cur, from: 'live' };
      const cand = [], m = ok && market.filter((r) => r[s] > 0).sort(asc).pop(); if (m) cand.push({ price: m[s], cur, from: 'close', at: m.date });
      const st = statements.filter((r) => (code ? r.code === code : r.symbol === s) && r.price > 0).sort(asc).pop(); if (st) cand.push({ price: st.price, cur: st.currency || cur, from: 'statement', at: st.date });
      const t = all.filter((x) => (code ? x.id === code : x.symbol === s) && x.price > 0).pop(); if (t) cand.push({ price: t.price, cur: t.currency, from: 'trade', at: t.date });
      const cut = ledger.filter((e) => /split|פיצול/i.test(e.kind) && e.units && (code && e.code ? e.code === code : e.symbol === s)).reduce((d, e) => (e.date > d ? e.date : d), '');          // a price from before a split belongs to other shares, and is not used
      return cand.filter((c) => !(c.at < cut)).sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))[0] || { price: null, cur, from: 'none' };
    };
    const make = (s, p, inv) => {
      const r = reg(s, p && p.code), px = { ...priceOf(s, p && p.code) }, cur = (p && p.currency) || px.cur, src = source(r.source, s, cur), l = lp(s);
      if (!r.source && l && l.source) { const m = /^(?:Follows\s+)?((?:[A-Z]+:)?[A-Z0-9.]+)\b/.exec(l.source); if (m && cur === 'ILS') src.proxy = m[1].split(':').pop(); else if (m && m[1].includes(':')) src.google = m[1]; }
      if (px.price != null && px.cur !== cur) { const a = fx.now[px.cur], b = fx.now[cur]; px.price = a && b ? px.price * a / b : null; if (px.price == null) px.from = 'none'; }
      const own = all.filter((t) => (p ? t.id === p.code : t.symbol === s)), units = p ? p.units : l ? l.units : null, rate = fx.now[cur];
      const nice = r.name && r.name !== s ? r.name : l ? l.name.replace(/\s*\([^)]*\)\s*$/, '') : '', fund = cur === 'ILS';
      const stop = /stop-loss \$([\d.]+)/i.exec((inv && inv.note) || ''), ex = src.google.includes(':') ? src.google.split(':')[0] : '';
      /* the sheet's value and cost count only while they are for the number of units the Ledger has: a quantity typed by hand goes stale with the next trade */
      const said = inv && /^\s*([\d,]*\.?\d+)\s+(?:units|shares)/i.exec(inv.holding || ''), text = said ? Number(said[1].replace(/,/g, '')) : null, sheet = l && l.units != null ? l.units : text, off = (u) => p && u != null && Math.abs(u - p.units) > 1e-4;
      if (inv && off(sheet)) issues.push({ type: 'units', symbol: s, sheet, ledger: p.units });
      const value = inv && inv.value != null && !off(sheet) ? inv.value : p && px.price != null && rate ? cents(units * px.price * rate) : null;
      const known = p ? brokerCost(ledger, p.code, statements, fx) : null, cost = known != null ? known : inv && inv.cost != null && !off(text) ? inv.cost : p && p.costIls != null ? cents(p.costIls) : null;
      const native = p ? p.cost : own.filter((t) => t.kind !== 'sell' && t.kind !== 'expired').reduce((a, t) => a + (t.total || 0), 0);
      const day = px.from === 'live' ? setDay(s, nice, src.proxy) ?? quoteDay(s) ?? (src.proxy ? quoteDay(src.proxy) : null) : null;
      const type = typeHe(r.type || (inv && inv.type)), name = fund ? (l ? l.name : (nice || s).replace(/\s*\(.*\)$/, '')) : /^x-/.test(keyOf(s)) && nice ? nice : s;
      return { symbol: s, code: p ? p.code : '', name, company: nice,
        sub: stop ? $t('holdings.stop', { x: stop[1], x2: (nice && nice !== s ? ' · ' + nice : '') }) : src.proxy ? $t('holdings.tracks', { x: src.proxy }) : [nice === name ? (name === s ? '' : s) : nice, fund ? '' : ex].filter(Boolean).join(' · ') || (fund ? $t('holdings.israeliFund') : type),
        type, price: px.price, cur: SIGN[cur] || cur, currency: cur, priceFrom: px.from, priceAt: px.at || null, proxy: src.proxy, google: src.google, day, units, value, cost,
        pl: cost != null && value != null ? value - cost : null, pl_pct: cost && value != null ? (value - cost) / cost : null, native: native || null, avg: units ? (fund ? (cost != null ? cost / units : null) : native ? native / units : null) : null,
        stop: stop ? Number(stop[1]) : null, realized: p ? p.realized : 0, realizedIls: p ? p.realizedIls : 0, dividends: p ? p.dividends : 0, fees: p ? p.fees : 0, converted: !!(p && p.converted), hist: !p || mine(s, p.code, cur, (quotes.find((x) => x.symbol === s) || {}).google || r.source || ''), first: (own[0] || {}).date || (p && p.first) || null, open: true, sure: !p || p.status === 'verified' };
    };
    const held = new Set(pos.filter((p) => p.open).map((p) => p.symbol)), known = new Set(pos.map((p) => p.symbol));
    /* a row's security: by the #code in its name; without one, two securities sharing the symbol means the first one bought */
    const rowPos = (r, s) => { const c = (/#(\S+)\s*$/.exec(r.account) || [])[1] || (twins(s) ? firstOf(s) : ''); return { c, p: pos.find((p) => p.open && p.symbol === s && !used.has(p.code) && (!c || p.code === c)) }; };
    /* 1. the rows of the Investments tab, in its order */
    for (const r of acct) {
      if (/cash/i.test(r.account) && !symbolOf(r.account)) { open.push({ key: uniq('cash'), name: 'CASH', sub: r.holding, type: $t('holdings.portfolioCash'), price: null, cur: '', day: null, value: r.value, cost: r.cost, pl: r.cost != null && r.value != null ? r.value - r.cost : null, pl_pct: r.cost ? (r.value - r.cost) / r.cost : null, cash: true, open: true }); continue; }
      const s = symbolOf(r.account);
      if (!s) { open.push({ key: uniq(r.account), name: r.account.replace(/^Excellence\s*·\s*/i, ''), sub: r.holding, type: typeHe(r.type), price: null, cur: '', day: null, value: r.value, cost: r.cost, pl: r.cost != null && r.value != null ? r.value - r.cost : null, pl_pct: r.cost ? (r.value - r.cost) / r.cost : null, open: true }); continue; }
      if (known.has(s) && !held.has(s)) continue;                                    // sold: it belongs with the closed ones
      const { c, p } = rowPos(r, s); if (c && !p) continue;
      const h = make(s, p, r); if (h.code) used.add(h.code);
      open.push({ key: uniq(keyOf(s)), ...h });
    }
    /* 2. what the Ledger holds and the Investments tab doesn't have yet */
    const extra = pos.filter((p) => p.open && !used.has(p.code)).map((p) => make(p.symbol, p, null)).sort((a, b) => (b.value ?? 1e12) - (a.value ?? 1e12));
    const cashAt = open.findIndex((h) => h.cash), add = [];
    for (const h of extra) { if (h.value != null && h.value < 1) dust.push(h); else add.push({ key: uniq(keyOf(h.symbol)), ...h }); }
    open.splice(cashAt < 0 ? open.length : cashAt, 0, ...add);
    if (cashAt < 0 && ledger.length) { const c = IV.cash(ledger), v = fx.now.USD || !c.usd ? cents(c.ils + c.usd * (fx.now.USD || 0)) : null; open.push({ key: uniq('cash'), name: 'CASH', sub: $t('holdings.basedOnTheTrades'), type: $t('holdings.portfolioCash'), price: null, cur: '', day: null, value: v, cost: v, pl: v == null ? null : 0, pl_pct: v ? 0 : null, cash: true, open: true }); }
    let i = 0; for (const h of open) { h.color = h.cash ? CASH : PALETTE[i++ % PALETTE.length]; h.excellence = true; h.yearly = null; }
    /* 3. sold completely */
    const closed = pos.filter((p) => !p.open && p.bought > 0).map((p) => {
      const r = reg(p.symbol, p.code), nice = r.name && r.name !== p.symbol ? r.name : '', src = source(r.source, p.symbol, p.currency), fund = p.currency === 'ILS';
      if (p.oversold) issues.push({ type: 'oversold', symbol: p.symbol, date: p.last });
      const net = p.oversold || p.realizedIls == null || p.feesIls == null || p.dividendsIls == null ? null : p.realizedIls + p.feesIls + p.dividendsIls;
      return { key: uniq(keyOf(p.symbol)), symbol: p.symbol, code: p.code, name: fund && nice ? nice.replace(/\s*\(.*\)$/, '') : p.symbol, company: nice, sub: nice || (fund ? $t('holdings.israeliFund') : ''), type: typeHe(r.type), cur: SIGN[p.currency] || p.currency, currency: p.currency, proxy: src.proxy, google: src.google,
        units: 0, traded: p.bought, buyAvg: p.boughtFor == null ? null : p.boughtFor / p.bought, sellAvg: p.sold && p.soldFor != null ? p.soldFor / p.sold : null, moved: !p.sold && p.movedOut > 0, converted: p.converted, native: p.boughtFor, costIls: p.boughtIls, realized: p.realized, realizedIls: p.realizedIls, dividends: p.dividends, dividendsIls: p.dividendsIls, fees: p.fees, feesIls: p.feesIls,
        net, net_pct: net != null && p.boughtIls ? net / p.boughtIls : null, first: p.first, last: p.last, open: false, sure: p.status === 'verified', excellence: true };
    }).sort((a, b) => (a.last < b.last ? 1 : a.last > b.last ? -1 : 0));
    return { open, closed, dust, issues, missing: open.filter((h) => h.value == null).map((h) => h.name), rates: fx.now, statement: lastSt || null };
  }

  /* the account in a currency other than the shekel: each row as the owner wrote it, nothing worked out or converted */
  function written(rows) {
    let i = 0; const seen = {}, open = rows.map((r) => { const s = symbolOf(r.account), cash = /cash/i.test(r.account) && !s, base = cash ? 'cash' : s ? keyOf(s) : r.account, n = (seen[base] = (seen[base] || 0) + 1), pl = r.cost != null && r.value != null ? r.value - r.cost : null;
      return { key: n > 1 ? base + '-' + n : base, symbol: s || '', name: cash ? 'CASH' : s || r.account.replace(/^Excellence\s*·\s*/i, ''), sub: r.holding, type: cash ? $t('holdings.portfolioCash') : typeHe(r.type), price: null, cur: '', day: null, value: r.value, cost: r.cost, pl, pl_pct: r.cost && pl != null ? pl / r.cost : null, cash, open: true, excellence: true, yearly: null, color: cash ? CASH : PALETTE[i++ % PALETTE.length] }; });
    return { open, closed: [], dust: [], issues: [], missing: open.filter((h) => h.value == null).map((h) => h.name), rates: {}, statement: null };
  }

  /* default places on the 24-column desktop grid: up to 4 cards a row over the 16 columns left of the watchlist */
  const MAX_CARDS = 8;
  function cards(list) {                                                               // the biggest holdings, cash always last
    const cash = list.filter((h) => h.cash), rest = list.filter((h) => !h.cash), n = MAX_CARDS - cash.length;
    const big = rest.length <= n ? rest : [...rest].sort((a, b) => (b.value ?? 1e12) - (a.value ?? 1e12)).slice(0, n);
    return rest.filter((h) => big.includes(h)).concat(cash);
  }
  function places(keys) {
    const n = keys.length, rows = Math.max(1, Math.ceil(n / 4)), out = [];
    for (let r = 0, k = 0; r < rows; r++) { const c = Math.min(4, Math.ceil((n - k) / (rows - r))), w = Math.floor(16 / (c || 1)); let x = 16; for (let j = 0; j < c; j++, k++) { const ww = j === c - 1 ? x : w; x -= ww; out.push({ key: keys[k], x, y: r * 6, w: ww, h: 6 }); } }
    return { cards: out, shift: (rows - 1) * 6 };
  }
  const api = { build, written, trades, symbolOf, keyOf, source, rates, cards, places, brokerCost, SIGN, PALETTE, MAX_CARDS };
  root.ArnakHoldings = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
