// One regression test (or more) for every bug found in the independent review of Stage B. Invented securities and amounts only.
import './lib/words.mjs'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
import { build, ROOT } from './lib/build.mjs'; import { chromium, openPage } from './lib/browser.mjs'; import { makeEnv } from './lib/gasfake.mjs';
const req = createRequire(import.meta.url), H = req(path.join(ROOT, 'app', 'core', 'holdings.js')), I = req(path.join(ROOT, 'app', 'core', 'invest.js'));
/* node tests/fixes.mjs            everything
   node tests/fixes.mjs logic      calculations and sheet scripts only (seconds)
   node tests/fixes.mjs screens    the real pages only */
const PART = process.argv[1].endsWith('fixes.mjs') ? process.argv[2] || '' : '';
let n = 0, bad = 0; const ok = (name, fn, info = () => '') => { let pass = false, e = ''; try { pass = !!(typeof fn === 'function' ? fn() : fn); } catch (x) { e = x.message; } console.log((pass ? 'PASS ' : 'FAIL ') + name + (pass ? '' : '  — ' + (e || info()))); n++; if (!pass) bad++; };
const near = (a, b, e = 0.01) => a != null && b != null && Math.abs(a - b) <= e;
const L = (date, kind, symbol, units, price, o = {}) => { const c = o.currency || 'USD'; return { date, kind, symbol, units, price, currency: c, ils: c === 'ILS' && kind !== 'transfer_in' ? -units * price : 0, usd: c === 'USD' && kind !== 'transfer_in' ? -units * price : 0, status: 'verified', code: symbol + '1', ...o }; };
const cash = (date, kind, symbol, usd, o = {}) => ({ date, kind, symbol, units: 0, price: null, currency: 'USD', ils: 0, usd, status: 'verified', code: '', ...o });
const fxDays = ['2026-01-05', '2026-02-05', '2026-03-05', '2026-04-05', '2026-05-05'].map((date) => ({ date, USDILS: 3.5 })), live = [{ name: 'USD/ILS now', value: 3.5, currency: '' }];
const B = (ledger, o = {}) => H.build({ ledger, market: fxDays, live, ...o });
const one = (r, s) => [...r.open, ...r.closed].filter((h) => h.symbol === s);

if (!['screens', 'wheel', 'rest1', 'rest2'].includes(PART)) {
/* ---------- 1. which security a line belongs to ---------- */
const sold = [L('2026-01-05', 'buy', 'AAA', 10, 10), L('2026-03-05', 'sell', 'AAA', -10, 15)], extra = [cash('2026-02-05', 'dividend', 'AAA', 6), cash('2026-02-05', 'dividend_tax', 'AAA', -1), cash('2026-01-05', 'fee', 'AAA', -2)];
ok('unidentified dividend, tax and fee: counted in the security\'s result (₪192.50 → here 53 × 3.5)', () => { const h = one(B(sold.concat(extra)), 'AAA'); return h.length === 1 && near(h[0].net, 53 * 3.5) && h[0].dividends === 5 && h[0].fees === -2; }, () => JSON.stringify(one(B(sold.concat(extra)), 'AAA')));
ok('the result is the same with and without the codes', () => near(one(B(sold.concat(extra)), 'AAA')[0].net, one(B(sold.concat(extra.map((e) => ({ ...e, code: 'AAA1' })))), 'AAA')[0].net));
ok('a dividend that arrives a few weeks after the sale still belongs to it', () => near(one(B(sold.concat(cash('2026-04-05', 'dividend', 'AAA', 6))), 'AAA')[0].net, 56 * 3.5));
ok('pending buy of a held security: one holding, all units, not marked as confirmed', () => { const h = one(B([L('2026-01-05', 'buy', 'AAA', 10, 10), L('2026-02-05', 'buy', 'AAA', 5, 20, { code: '', status: 'awaiting statement' })]), 'AAA'); return h.length === 1 && h[0].units === 15 && h[0].sure === false && near(h[0].native, 200); });
ok('pending sale of a held security: units go down, profit is booked', () => { const h = one(B([L('2026-01-05', 'buy', 'AAA', 10, 10), L('2026-02-05', 'sell', 'AAA', -4, 20, { code: '', status: 'awaiting statement' })]), 'AAA'); return h.length === 1 && h[0].units === 6 && near(h[0].realized, 40); });
const two = [L('2026-01-05', 'buy', 'TWIN', 10, 10, { code: 'T-US' }), L('2026-01-05', 'buy', 'TWIN', 7, 40, { code: 'T-EU', currency: 'EUR', ils: 0, usd: 0 })];
ok('two securities with one symbol: an unidentified dividend is flagged, never guessed', () => { const r = B(two.concat(cash('2026-02-05', 'dividend', 'TWIN', 9))); return r.issues.some((x) => x.type === 'line' && x.symbol === 'TWIN' && x.reason === 'ambiguous') && one(r, 'TWIN').every((h) => h.dividends === 0); });
ok('two securities with one symbol: only one was held then → that one gets it', () => { const r = B([L('2026-01-05', 'buy', 'TWIN', 10, 10, { code: 'T-1' }), L('2026-05-05', 'buy', 'TWIN', 7, 40, { code: 'T-2' }), cash('2026-02-05', 'dividend', 'TWIN', 9)]); return !r.issues.length && one(r, 'TWIN').find((h) => h.code === 'T-1').dividends === 9; });
ok('a dividend of something never held is flagged, not dropped silently', () => B(sold.concat(cash('2026-02-05', 'dividend', 'NOPE', 9))).issues.some((x) => x.symbol === 'NOPE' && x.reason === 'unknown'));
ok('a dividend from long before the first purchase is flagged', () => B([L('2026-05-05', 'buy', 'AAA', 1, 10), cash('2026-01-05', 'dividend', 'AAA', 9)]).issues.some((x) => x.reason === 'not held'));
ok('fees without any symbol (live quotes) are account costs, not an open question', () => B(sold.concat(cash('2026-02-05', 'fee', '', -9))).issues.length === 0);
ok('nothing gets lost: dividends and fees of all securities + flagged lines = the ledger', () => { const led = sold.concat(extra, two, cash('2026-02-05', 'dividend', 'TWIN', 9), cash('2026-02-05', 'fee', 'NOPE', -4)), r = B(led); const sum = [...r.open, ...r.closed].reduce((s, h) => s + (h.dividends || 0) + (h.fees || 0), 0) + r.issues.filter((x) => x.type === 'line').reduce((s, x) => s + x.usd, 0); return near(sum, 6 - 1 - 2 + 9 - 4); });
ok('trades of two securities with one symbol stay apart', () => { const t = H.trades(I.identify(two).ledger, []); return new Set(t.map((x) => x.id)).size === 2; });

/* ---------- 2. currencies ---------- */
const mixed = [L('2026-01-05', 'transfer_in', 'MIX', 10, 350, { currency: 'ILS' }), L('2026-02-05', 'buy', 'MIX', 10, 120)];
ok('shares moved in at a ₪ price, then bought in dollars: average is in dollars, ₪ cost is exact', () => { const h = one(B(mixed), 'MIX')[0]; return h.currency === 'USD' && near(h.native, 1000 + 1200) && near(h.avg, 110) && near(h.cost, 3500 + 4200) && h.converted === true; }, () => JSON.stringify(one(B(mixed), 'MIX')[0]));
ok('the same in the other order (last line in ₪) is still a dollar security', () => { const h = one(B([L('2026-01-05', 'buy', 'MIX', 10, 120), L('2026-02-05', 'transfer_in', 'MIX', 10, 350, { currency: 'ILS' })]), 'MIX')[0]; return h.currency === 'USD' && near(h.avg, 110); });
ok('no rate on the transfer day: the average is unknown, not a wrong number', () => { const h = one(B([{ ...mixed[0], date: '2025-01-05' }, mixed[1]]), 'MIX')[0]; return h.avg === null && h.native === null && near(h.cost, 7700); });
ok('sale after a mixed purchase: profit in dollars and in ₪', () => { const h = one(B(mixed.concat(L('2026-03-05', 'sell', 'MIX', -20, 130))), 'MIX')[0]; return near(h.realized, 2600 - 2200) && near(h.realizedIls, 9100 - 7700); });

/* ---------- 3. profits of closed and reopened positions ---------- */
ok('reopened and closed again: the result covers both rounds', () => { const h = one(B([...sold, L('2026-04-05', 'buy', 'AAA', 5, 20), L('2026-05-05', 'sell', 'AAA', -5, 18)]), 'AAA'); return h.length === 1 && !h[0].open && near(h[0].realized, 50 - 10) && near(h[0].realized, h[0].sellAvg * 15 - h[0].buyAvg * 15); });
ok('shares moved to another account are not a sale: no profit is booked', () => { const h = one(B([L('2026-01-05', 'buy', 'AAA', 10, 10), L('2026-02-05', 'transfer_out', 'AAA', -10, 15, { usd: 0 })]), 'AAA')[0]; return h.realized === 0 && h.sellAvg === null && h.moved === true; });
ok('more units sold than held: flagged and without a final result', () => { const r = B([L('2026-01-05', 'buy', 'AAA', 5, 10), L('2026-02-05', 'sell', 'AAA', -8, 15)]); return r.issues.some((x) => x.type === 'oversold' && x.symbol === 'AAA') && one(r, 'AAA')[0].net === null; });

/* checked in a real spreadsheet: SORT(one cell, one cell) reads the second as a column NUMBER and fails, so a fund with a single statement had no value */
{ const e = makeEnv({ sheets: { Ledger: [['Date']] } }); e.load('holdings.gs'); const f = (code) => e.ctx.hdRow({ symbol: 'ONE', name: 'ONE', type: 'fund', code, currency: 'ILS', live: false })[3];
  ok('the newest known price also works when there is only one statement', () => ['9001', ''].every((c) => /SORT\(ARRAYFORMULA\(\{/.test(f(c)) && /,1,FALSE\),1,2\)/.test(f(c))), () => f('9001')); }

/* ---------- 4. a quantity typed into the sheet by hand ---------- */
{
  const buy = L('2026-01-05', 'buy', 'TYPD', 120, 10, { code: '', status: 'awaiting statement' }), inv = [{ account: 'Excellence · TYPD (example ETF)', holding: '120 shares', type: 'US ETF', value: 4620, cost: 4300, note: '' }], lv = [...live, { name: 'Typed Example (TYPD)', units: 120, price: 11, currency: 'USD', value: 4620 }];
  const go = (led) => one(B(led, { investments: inv, live: lv }), 'TYPD');
  ok('typed 120 units: nothing changes while the ledger agrees', () => { const h = go([buy]); return h.length === 1 && h[0].units === 120 && h[0].value === 4620 && h[0].cost === 4300; });
  ok('typed 120 units, then 20 sold: 100 units, value and cost follow the ledger', () => { const h = go([buy, L('2026-02-05', 'sell', 'TYPD', -20, 12, { code: '', status: 'awaiting statement' })])[0]; return h.units === 100 && near(h.value, 100 * 11 * 3.5) && near(h.cost, 100 * 10 * 3.5); }, () => JSON.stringify(go([buy, L('2026-02-05', 'sell', 'TYPD', -20, 12, { code: '' })])));
  ok('typed 120 units, then 80 more bought: 200 units', () => { const h = go([buy, L('2026-02-05', 'buy', 'TYPD', 80, 12, { code: '', status: 'awaiting statement' })])[0]; return h.units === 200 && near(h.value, 200 * 11 * 3.5); });
  ok('the statement confirms the pending purchase: still 120 units, now under its code', () => { const h = go([{ ...buy, status: 'replaced by statement' }, L('2026-01-05', 'buy', 'TYPD', 120, 10, { code: '7777' })]); return h.length === 1 && h[0].units === 120 && h[0].code === '7777' && h[0].sure; });
  ok('the difference between sheet and ledger is reported', () => B([buy, L('2026-02-05', 'sell', 'TYPD', -20, 12, { code: '' })], { investments: inv, live: lv }).issues.some((x) => x.type === 'units' && x.symbol === 'TYPD' && x.sheet === 120 && x.ledger === 100));
}

/* ---------- 5. prices ---------- */
{
  const eu = L('2026-01-05', 'buy', 'SAMEX', 10, 200, { currency: 'EUR', ils: 0, usd: 0 }), mk = fxDays.map((d) => ({ ...d, EURILS: 4, SAMEX: 300 }));
  const h = (g) => one(H.build({ ledger: [eu], market: mk, live, quotes: [{ symbol: 'SAMEX', google: g, price: 310, at: '2026-05-06 16:00' }], registry: [{ code: 'SAMEX1', symbol: 'SAMEX', name: 'Same', type: '', currency: 'EUR', source: g === 'SAMEX' ? '' : g }] }), 'SAMEX')[0];
  ok('a European share never takes the price of the US ticker with the same name', () => { const x = h('SAMEX'); return x.price === 200 && x.priceFrom === 'trade'; }, () => JSON.stringify(h('SAMEX')));
  ok('with its exchange written down it gets the live price', () => h('FRA:SAMEX').price === 310);
  const r = () => H.build({ ledger: two, market: mk.map((d) => ({ ...d, TWIN: 11 })), live, quotes: [{ symbol: 'TWIN', google: 'NYSE:TWIN', price: 12, at: '2026-05-06 16:00' }], registry: [{ code: 'T-US', symbol: 'TWIN', currency: 'USD', source: 'NYSE:TWIN' }, { code: 'T-EU', symbol: 'TWIN', currency: 'EUR', source: '' }] });
  ok('one symbol on two exchanges: the live price goes only to the security it belongs to', () => { const q = one(r(), 'TWIN'); return q.find((x) => x.code === 'T-US').price === 12 && q.find((x) => x.code === 'T-EU').price === 40; }, () => JSON.stringify(one(r(), 'TWIN').map((x) => [x.code, x.price, x.priceFrom])));
}

/* ---------- 6. the sheet scripts ---------- */
const HEAD = { Ledger: ['Date', 'Settled', 'Event', 'Symbol', 'Name', 'Units', 'Price', 'Currency', 'Cash ₪', 'Cash $', 'Fee ₪', 'USD/ILS', 'Status', 'Source', 'Note', 'Code', 'Id'], Holdings: ['Code', 'Symbol', 'Name', 'Type', 'Currency', 'Price source', 'Units', 'Status'], 'Statement positions': ['Period end', 'Code', 'Symbol', 'Name', 'Units', 'Price', 'Currency', 'Value ₪', 'Cost ₪', 'USD/ILS', 'Id'], Investments: ['Account', 'Type', 'Holding', 'Value (₪)', 'Updated', 'Note', 'Cost (₪)'] };
const LR = (d, k, s, u, p, c = 'USD', code = s + '1', st = 'verified') => [d, '', k, s, s + ' Corp', u, p, c, '', '', '', '', st, '', '', code, d + s + u];
const mkHead = ['Date', 'USDILS', 'SPY', ...Array(12).fill(''), 'Symbol', 'Google symbol', 'Price now', 'Last trade'];
const sheets = (led, o = {}) => ({ Ledger: [HEAD.Ledger, ...led], Holdings: [HEAD.Holdings, ...(o.reg || [])], 'Statement positions': [HEAD['Statement positions'], ...(o.pos || [])], Investments: [HEAD.Investments, ...(o.inv || [])], 'Market data': [[...mkHead], ['2026-12-18', 3.5, 700, ...Array(12).fill(''), 'SPY', 'NYSEARCA:SPY', 701, '']], 'Live prices': o.lp || [['Holding']], Health: [['Key']] });
const plain = (s) => JSON.stringify(Object.entries(s).map(([k, d]) => [k, d.map((r) => r.join('\u0001').replace(/\u0001+$/, '')).join('\n').replace(/\n+$/, '')]));      // empty cells at the edges don't count
const env = (s, o = {}) => { const e = makeEnv({ sheets: s, maxCols: { 'Market data': 26 }, ...o }); e.load('holdings.gs'); return e; };
const sync = (s, o) => { const e = env(s, o); let err = ''; try { e.ctx.syncHoldings_(e.ss); } catch (x) { err = x.message; } return { e, err }; };
const accts = (s) => s.Investments.slice(1).filter((r) => r[0]).map((r) => r[0]), cols = (s) => s['Market data'][0].slice(20).filter(Boolean);
const NINE = [...'ABCDEFGHI'].map((c) => 'NEW' + c);
{
  const s = sheets(NINE.map((x) => LR('2026-12-01', 'buy', x, 10, 100))), r = sync(s);
  ok('nine new securities in a 26-column tab: all get a price column and an Investments row', () => !r.err && cols(s).length === 9 && accts(s).length === 9, () => r.err + ' ' + cols(s) + ' | ' + accts(s));
  ok('units are written so the app can read them back ("10 units", not "10. units"), checked in a real spreadsheet', () => /^=ROUND\(.*,4\)&" units"$/.test(s.Investments[1][2]), () => s.Investments[1][2]);
  const c = plain(s); sync(s, { maxCols: { 'Market data': 29 } }); ok('nine new securities: a second run adds nothing', () => plain(s) === c);
}
{
  const led = [...NINE.map((x) => LR('2026-12-01', 'buy', x, 10, 100)), LR('2026-12-01', 'buy', 'EUX', 5, 50, 'EUR')], reg = [['EUX1', 'EUX', 'Euro X', 'ETF', 'EUR', 'AMS:EUX', '', '']];
  const full = sheets(led, { reg }); sync(full); const want = JSON.stringify([cols(full).sort(), accts(full).sort(), full['Market data'].map((r) => r[15]).filter(Boolean).sort()]);
  ok('exchange rates are asked for without the word "price" (Google answers #N/A to it, checked in a real spreadsheet)', () => /^=IFERROR\(GOOGLEFINANCE\(Q\d+\),""\)$/.test(full['Market data'].find((r) => r[15] === 'EURILS')[17]));
  const w = (() => { const s = sheets(led, { reg }); const e = env(s); try { e.ctx.syncHoldings_(e.ss); } catch (x) {} return e.writes(); })(); let wrong = [];
  for (let k = 0; k < w; k++) { const s = sheets(led, { reg }), a = sync(s, { failAfterWrites: k }); const m = a.e.ss.getSheetByName('Market data').getMaxColumns(); sync(s, { maxCols: { 'Market data': m } }); if (JSON.stringify([cols(s).sort(), accts(s).sort(), s['Market data'].map((r) => r[15]).filter(Boolean).sort()]) !== want) wrong.push(k); }
  ok('interrupted after any single write: the next run completes everything, exchange-rate history included, without duplicates', () => w > 20 && !wrong.length && cols(full).includes('EURILS'), () => 'of ' + w + ' writes, wrong after: ' + wrong.join());
}
{
  const s = sheets([LR('2026-12-01', 'buy', 'AAA', 10, 100), LR('2026-12-05', 'buy', 'AAA', 5, 100, 'USD', '', 'awaiting statement')], { reg: [['AAA1', 'AAA', 'Aaa', 'US stock', 'USD', 'NYSE:AAA', '', '']] }); sync(s);
  ok('sheet: a pending purchase without a code joins its security instead of becoming a second row', () => accts(s).length === 1 && /\$P:\$P,"AAA1"/.test(s.Investments[1][3]) && /\$D:\$D,"AAA"/.test(s.Investments[1][3]), () => JSON.stringify(s.Investments));
}
{
  const s = sheets([LR('2026-12-01', 'buy', 'SAMEX', 10, 200, 'EUR')]), r = sync(s);
  ok('sheet: a foreign share without its exchange gets no price cell and asks for one', () => !s['Market data'].some((x) => x[15] === 'SAMEX') && accts(s).length === 1 && /SAMEX/.test(r.err), () => JSON.stringify([r.err, accts(s)]));
  const t = sheets([LR('2026-12-01', 'buy', 'AAA', 10, 100)]); sync(t); const f = t['Market data'].find((x) => x[15] === 'AAA');
  ok('sheet: a new price cell only accepts a price in the security\'s own currency', () => /"currency"/.test(f[17]) && /"USD"/.test(f[17]), () => JSON.stringify(f));
  const u = sheets([LR('2026-12-01', 'buy', 'TWIN', 10, 10, 'USD', 'T-US'), LR('2026-12-01', 'buy', 'TWIN', 7, 40, 'EUR', 'T-EU')], { reg: [['T-US', 'TWIN', 'Twin US', 'US stock', 'USD', 'NYSE:TWIN', '', ''], ['T-EU', 'TWIN', 'Twin EU', 'stock', 'EUR', '', '', '']] }); sync(u);
  ok('sheet: one symbol on two exchanges → two rows, each counting its own units', () => accts(u).length === 2 && new Set(accts(u)).size === 2 && u.Investments.slice(1).every((x) => (x[3].match(/\$P:\$P,"(T-US|T-EU)"/) || []).length) && u['Market data'].filter((x) => x[15] === 'TWIN').length === 1, () => JSON.stringify(u.Investments));
}
{
  const s = sheets([LR('2026-12-01', 'rights', 'NOPX', 10, 0)]); sync(s);
  ok('sheet: a holding without any known price still gets its row (empty value = "partial"), it isn\'t skipped as worthless', () => accts(s).length === 1);
  const t = sheets([LR('2026-12-01', 'rights', 'TINY', 0.3, 0)], { pos: [['2026-11-30', 'TINY1', 'TINY', 'TINY', 0.3, 0.05, 'USD', 0.05, 0, 3.5, 'x']] }); const r = sync(t);
  ok('sheet: a worthless fraction still gets no row and no warning', () => accts(t).length === 0 && !r.err, () => r.err);
}
{ /* the typed quantity in Live prices */
  const lp = () => [['Holding', 'Ticker', 'Units', 'Price at last report', 'Price now', 'Currency'], ['Typed Example (TYPD)', 'TYPD', 120, 10, 11, 'USD'], ['Settings'], ['USD/ILS now', 3.5]], led = [LR('2026-12-01', 'buy', 'TYPD', 120, 10, 'USD', '', 'awaiting statement')], reg = [['', 'TYPD', 'Typed', 'US ETF', 'USD', 'TYPD', 120, 'open, awaiting statement']];
  const s = sheets(led, { lp: lp(), reg }), e = env(s), was = plain(s);
  ok('typed quantities: the preview lists them and writes nothing', () => { const p = e.ctx.unitsPreview(); return p.length === 2 && p[0].now === 120 && p[0].ledger === 120 && plain(s) === was; });
  ok('typed quantities: become a formula that counts the ledger (by code, and pending lines by symbol)', () => { e.ctx.linkUnits(); return /^=SUMIFS\(Ledger!/.test(s['Live prices'][1][2]) && /^=/.test(s.Holdings[1][6]) && s['Live prices'][3][1] === 3.5; }, () => JSON.stringify(s['Live prices']));
  const t = sheets([...led, LR('2026-12-05', 'sell', 'TYPD', -20, 12, 'USD', '', 'awaiting statement')], { lp: lp(), reg }), e2 = env(t);
  ok('typed quantities: one that disagrees with the ledger is listed but left for a human', () => { e2.ctx.linkUnits(); return t['Live prices'][1][2] === 120 && e2.ctx.unitsPreview()[0].ledger === 100; });
}
{ /* prices when another script holds the lock */
  const mk = () => ({ 'Market data': [[...mkHead], ['2025-01-03', 3.6, 500, ...Array(12).fill(''), 'SPY', 'NYSEARCA:SPY', 505, new Date('2025-01-06T21:00:00Z')]], Health: [['Key']] });
  const boot = (s, o) => { const e = makeEnv({ sheets: s, now: '2025-01-07T04:40:00Z', ...o }); e.ctx.UrlFetchApp = { fetch: () => ({ getResponseCode: () => 200, getContentText: () => 'TIME_PERIOD,OBS_VALUE\n2025-01-03,3.65\n2025-01-06,3.66' }) }; e.load('market.gs'); return e; };
  let free = false; const s = mk(), e = boot(s, { lockFree: () => free }), h = () => s.Health.find((x) => x[0] === 'market') || [];
  e.ctx.marketDaily();
  ok('prices: another script is running → a retry is scheduled and data health shows it', () => e.triggers.filter((x) => x === 'marketRetry').length === 1 && h()[5] === 'partial' && /again/.test(h()[6]), () => JSON.stringify([e.triggers, h()]));
  free = true; try { e.ctx.marketRetry(); } catch (x) {}
  ok('prices: the retry stores the day, clears the warning and removes its timer', () => s['Market data'][2] && s['Market data'][2][0] === '2025-01-06' && s['Market data'][2][2] === 505 && h()[5] === 'ok' && !e.triggers.includes('marketRetry'), () => JSON.stringify([s['Market data'][2], h(), e.triggers]));
  const s2 = mk(), e2 = boot(s2, { lockFree: false }); let runs = 1; e2.ctx.marketDaily(); while (e2.triggers.includes('marketRetry') && runs < 20) { e2.ctx.marketRetry(); runs++; }
  ok('prices: still blocked after an hour → stops trying and reports a failure', () => runs === 7 && s2.Health.find((x) => x[0] === 'market')[5] === 'failed', () => runs + JSON.stringify(s2.Health));
}

}
/* ---------- 7. the screens ---------- */
if (PART !== 'logic') {
  const F = (name) => JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', name + '.json'), 'utf8')), APP = path.join(ROOT, 'app'), b = await chromium.launch();
  const show = async (label, data, o = {}) => { const x = await openPage(b, build(APP, 'mixed', 'fix-' + label, data), o); await x.page.evaluate(() => { document.getElementById('nav-stocks').click(); document.querySelectorAll('.ak-note,.ak-guide').forEach((q) => q.remove()); }); await x.page.waitForTimeout(900); return x; };
  /* thirty sold positions */
  const many = F('multi'); for (let i = 0; i < 30; i++) { const s = 'CL' + String.fromCharCode(65 + (i % 26)) + (i > 25 ? 'X' : ''); many.tabs.Ledger.push(['2026-06-10', '', 'buy', s, s, '10', '50', 'USD', '', '-500', '', '', 'verified', '', '', '88' + i, 'b' + i], ['2026-07-10', '', 'sell', s, s, '-10', String(45 + i), 'USD', '', String((45 + i) * 10), '', '', 'verified', '', '', '88' + i, 's' + i]); }
  const reach = async (page) => { /* only a real mouse wheel: anything it can't bring into view, a person can't see */
    await page.evaluate(() => document.getElementById('assets').scrollIntoView({ block: 'center' })); await page.waitForTimeout(200);
    const seen = new Set(), look = async () => (await page.evaluate(() => { const c = document.getElementById('assets').getBoundingClientRect(); return [...document.querySelectorAll('#assets tbody tr')].map((r, i) => [i, r.getBoundingClientRect()]).filter(([, q]) => { const y = q.top + q.height / 2; if (y < Math.max(0, c.top) || y > Math.min(innerHeight, c.bottom)) return false; const e = document.elementFromPoint(c.left + c.width / 2, y); return e && e.closest('#assets tbody tr'); }).map(([i]) => i); })).forEach((i) => seen.add(i));
    const at = await page.evaluate(() => { const t = document.querySelector('#assets .mn-tbox').getBoundingClientRect(); return [t.left + t.width / 2, Math.max(t.top + 40, Math.min(innerHeight - 60, t.top + 90))]; }); await page.mouse.move(at[0], at[1]);
    await look(); for (let k = 0; k < 70; k++) { await page.mouse.wheel(0, 60); await page.waitForTimeout(15); await look(); }      // steps smaller than the smallest visible part, so no row is jumped over
    const all = await page.evaluate(() => document.querySelectorAll('#assets tbody tr').length); for (let k = 0; k < 70 && seen.size < all; k++) { await page.mouse.wheel(0, -60); await page.waitForTimeout(30); await look(); }      // and back up: a busy computer can merge two steps into one
    return { seen: seen.size, rows: await page.evaluate(() => document.querySelectorAll('#assets tbody tr').length) }; };
  for (const [w, h] of PART.startsWith('rest') ? [] : [[1100, 800], [1440, 900], [1920, 1080]]) await Promise.all([['thirty', many, true], ['wide', F('wide'), true], ['mixed', F('mixed'), false], ['base', F('base'), false]].map(async ([name, data, open]) => {
    const { page, ctx, errors } = await show(name + w, data); await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(300);
    if (open) await page.evaluate(() => { const c = document.querySelector('.mn-clb'); if (c && c.getAttribute('aria-expanded') !== 'true') c.click(); });
    const r = await reach(page); ok(`desktop ${w}×${h}, ${name}: every row of the holdings table can be reached with the mouse wheel (${r.rows} rows)`, () => !errors.length && r.rows > 3 && r.seen === r.rows, () => JSON.stringify(r)); await ctx.close();
  }));
  if (!['wheel', 'rest2'].includes(PART)) {      // 'wheel', 'rest1' and 'rest2' are the parts of 'screens': they can run at the same time
  { const x = await openPage(b, build(APP, 'mixed', 'fix-saved', many), { init: () => { try { localStorage.setItem('arnak.state', JSON.stringify({ greetLast: '2099-01-01', 'inv.layout.v7': [{ id: 'watchlist', x: 0, y: 0, w: 8, h: 29 }, { id: 'portfolio', x: 8, y: 6, w: 10, h: 22 }, { id: 'worth', x: 18, y: 6, w: 6, h: 9 }, { id: 'trades', x: 18, y: 15, w: 6, h: 13 }, { id: 'assets', x: 0, y: 29, w: 24, h: 12 }] })); } catch (e) {} } });
    await x.page.evaluate(() => document.getElementById('nav-stocks').click()); await x.page.waitForTimeout(900); await x.page.evaluate(() => document.querySelector('.mn-clb').click()); const r = await reach(x.page);
    ok('a small card from a saved layout: every row can still be reached', () => r.seen === r.rows && r.rows > 30, () => JSON.stringify(r)); await x.ctx.close(); }
  /* colours: every figure by its own sign */
  { const { page, ctx } = await show('sign', F('base'), { phone: true });
    const q = await page.evaluate(() => { window.mnPfWin = ((f) => (d, r) => ({ ...f(d, r), gain: -447, pct: 0.008 }))(window.mnPfWin); document.querySelectorAll('#stocks .m3-pills button')[1].click(); return [...document.querySelectorAll('#stocks .m3-delta span')].map((s) => [s.className, s.textContent]); });
    ok('phone: −₪447 is red with ▼ and +0.8% beside it is green with ▲', () => { const m = q.find((x) => /447/.test(x[1])), p = q.find((x) => /0\.8/.test(x[1])); return m && p && m !== p && m[0] === 'm' && /▼/.test(m[1]) && p[0] === 'p' && /▲/.test(p[1]); }, () => JSON.stringify(q)); await ctx.close(); }
  { const { page, ctx } = await show('signd', F('base'));
    const q = await page.evaluate(() => { window.mnPfWin = ((f) => (d, r) => ({ ...f(d, r), gain: -447, pct: 0.008 }))(window.mnPfWin); dash.draw('pf_chip'); return [...document.querySelectorAll('[data-draw="pf_chip"] *')].filter((x) => !x.children.length).map((s) => [getComputedStyle(s).color, s.textContent]); });
    ok('desktop: the ₪ figure and the percentage each have their own colour', () => { const m = q.find((x) => /447/.test(x[1])), p = q.find((x) => /0\.8/.test(x[1])); return m && p && m[0] !== p[0]; }, () => JSON.stringify(q)); await ctx.close(); }
  /* estimated returns: clean figures, the note is one hover (desktop) or one tap (phone) away */
  { const { page, ctx } = await show('est', F('base'));
    const q = await page.evaluate(() => ({ text: document.body.innerText, approx: window.mnPfWin(dash.data('pf_line').data, '1y').approx, chip: (document.querySelector('[data-draw="pf_chip"] .mn-chip') || {}).title || '', rg: [...document.querySelectorAll('.pf-rg')].map((b) => b.title) }));
    ok('desktop: no ≈ anywhere, and hovering the return says it is an estimate', () => q.approx && !q.text.includes('≈') && /משוער/.test(q.chip) && q.rg.some((t) => /משוער/.test(t)), () => JSON.stringify([q.approx, q.chip, q.rg])); await ctx.close(); }
  { const { page, ctx } = await show('estp', F('base'), { phone: true });
    const before = await page.evaluate(() => document.body.innerText); await page.tap('#stocks .m3-delta'); await page.waitForTimeout(500);
    const sh = await page.evaluate(() => ({ t: (document.querySelector('.m3-sh2') || {}).innerText || '', n: [...document.querySelectorAll('.m3-sh2 *')].length }));
    ok('phone: no ≈ anywhere, and tapping the return opens its details with the estimate note', () => !before.includes('≈') && !sh.t.includes('≈') && /משוער/.test(sh.t) && /%/.test(sh.t), () => JSON.stringify(sh)); await ctx.close(); }
  /* pension: four funds in one row, whatever an older saved layout says */
  { const d = () => { const x = F('base'); x.tabs.Investments.push(['Bank Example · Example shares (EXMP)', 'Shares', 'Example', '₪288.00', '2025-12-31', '', '']); return x; };
    const old = "try{localStorage.setItem('arnak.state',JSON.stringify({greetLast:'2099-01-01','layout.pension.v1':[{id:'pen-k2',x:0,y:0,w:12,h:6},{id:'pen-k1',x:12,y:0,w:12,h:6},{id:'pen-hist',x:0,y:6,w:24,h:16}]}))}catch(e){}";
    const four = () => { const f = d(); f.tabs.Investments.push(['Provident fund · Demo', 'Kupat gemel', 'Demo track', '₪4,000', '2026-12-01', 'Fee 0.3%', '']); return f; };
    for (const [lab, width, init] of [['new', 1440, null], ['with an old saved layout', 1440, old], ['on a small laptop', 1180, old]]) {
      const { page, ctx, errors } = await openPage(b, build(APP, 'mixed', 'fix-pen' + width + (init ? 'o' : ''), four()), { init }); await page.setViewportSize({ width, height: 900 });
      await page.evaluate(() => document.getElementById('nav-pension').click()); await page.waitForTimeout(1100);
      const q = await page.evaluate(() => { const R = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); }, c = [...document.querySelectorAll('#pension .pf-slot>.mn-card')];
        return { c: c.map(R), hist: R(document.getElementById('pen-hist')), px: c.map((x) => Math.round(x.querySelector('.mn-px').getBoundingClientRect().top)), name: c.every((x) => x.querySelector('.mn-th [title]')), cut: c.filter((x) => x.scrollHeight > x.clientHeight + 1 || [...x.querySelectorAll('.mn-px,.row,.row *')].some((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline')).length, saved: window.ArnakState.get('layout.pension.v2', null) }; });
      ok('pension ' + lab + ': four equal cards in one row above the chart, nothing cut off', () => !errors.length && q.c.length === 4 && q.c.every((r) => r[1] === q.c[0][1] && Math.abs(r[2] - q.c[0][2]) <= 1 && r[3] === q.c[0][3]) && q.hist[1] > q.c[0][1] + q.c[0][3] && q.hist[1] < q.c[0][1] + q.c[0][3] + 40 && new Set(q.px).size === 1 && q.name && !q.cut, () => JSON.stringify(q));
      ok('pension ' + lab + ': opening the page saves no layout by itself', () => q.saved === null, () => JSON.stringify(q.saved)); await ctx.close(); } }
  }
  if (!['wheel', 'rest1'].includes(PART)) {
  /* unknown value: said on both screens, on the page itself */
  for (const phone of [false, true]) {
    const m = await show('part' + phone, F('mixed'), { phone }), c = await show('full' + phone, F('multi'), { phone });
    const t = (p) => p.evaluate((ph) => (document.querySelector(ph ? '#stocks .m3' : '#portfolio') || {}).innerText || '', phone), tm = await t(m.page), tc = await t(c.page), css = await m.page.evaluate(() => { const e = document.querySelector('[data-draw="pf_now"]'); return e ? getComputedStyle(e, '::after').content : ''; });
    ok((phone ? 'phone' : 'desktop') + ': a holding without a rate marks the investments total as partial and says which', () => /חסר/.test(tm) && /LDNX|London/.test(tm) && !/חסר/.test(tc), () => tm.slice(0, 200) + css);
    const line = await m.page.evaluate(() => { const d = dash.data('pf_line').data, w = dash.data('worth').data[0]; return { last: d[d.length - 1], w: w.excellence, change: w.change }; });
    ok((phone ? 'phone' : 'desktop') + ': a partial total is not drawn as a loss', () => !line.last.now && line.change === null, () => JSON.stringify(line));
    ok((phone ? 'phone' : 'desktop') + ': a partial total says up to which day the gain is measured, a full one does not', () => /עד 30\.11/.test(tm) && !/עד \d+\.\d+/.test(tc), () => tm.slice(0, 200));
    if (!phone) { const say = (p) => p.evaluate(() => window.mnInvestFacts()), a = await say(m.page), b = await say(c.page); ok('assistant: a partial total comes with the last complete day', () => /up to 2026-11-30/.test(a) && !/today is incomplete/.test(b), () => a.slice(0, 400)); }
    await m.ctx.close(); await c.ctx.close();
  }
  /* rights that expired are listed as an expiry (פקיעה), never as a sale, on both screens; the total doesn't move */
  for (const phone of [false, true]) {
    const d = F('multi'); d.tabs.Ledger.push(['2026-12-19', '2026-12-20', 'expired', 'ZYNQW', 'ZYNQW US', '-0.4', '0', 'USD', '', '', '', '', 'awaiting statement', '', '', '9012', 'x1'], ['2026-12-19', '', 'tax_due', '', 'Tax owed', '', '50', 'ILS', '', '', '', '', 'awaiting statement', '', '', '', 'x2']);
    const x = await show('exp' + phone, d, { phone }), y = await show('exp0' + phone, F('multi'), { phone }), all = (p) => p.evaluate(() => { const o = dash.data('portfolio').data[0], w = dash.data('worth').data[0]; return { open: o.open.map((h) => h.symbol), w: w.total, issues: o.issues.length, text: document.getElementById('stocks').innerText }; }), a = await all(x.page), b0 = await all(y.page);
    ok((phone ? 'phone' : 'desktop') + ': expired rights are shown as an expiry', () => !x.errors.length && /פקיעה/.test(a.text) && !a.open.includes('ZYNQW'), () => x.errors.join() + a.text.slice(-400));
    ok((phone ? 'phone' : 'desktop') + ': expired rights and tax owed change no total and raise no warning', () => near(a.w, b0.w, 1) && a.issues === b0.issues, () => JSON.stringify([a.w, b0.w, a.issues, b0.issues])); await x.ctx.close(); await y.ctx.close(); }
  /* no investments at all: nothing breaks where the label is built */
  for (const phone of [false, true]) { const { page, ctx, errors } = await show('none' + phone, F('edge-empty'), { phone }); await page.waitForTimeout(300); ok((phone ? 'phone' : 'desktop') + ': an empty sheet opens the investments page without errors', () => !errors.length, () => errors.join(' | ').slice(0, 300)); await ctx.close(); }
  /* a new holding: the app, the sheet's own Investments rows (what the phone widget adds up) and the daily snapshot must agree */
  { const d = F('multi'), t = d.tabs, was = await show('new0', d); const get = (p) => p.evaluate(() => { const w = dash.data('worth').data[0]; return [w.excellence, w.total, dash.data('portfolio').data[0].open.length]; }), before = await get(was.page); await was.ctx.close();
    const e = makeEnv({ sheets: t }); e.load('holdings.gs'); const rowsBefore = t.Investments.length; try { e.ctx.syncHoldings_(e.ss); } catch (x) {}
    /* what Google would calculate: the same formulas, worked out here (the formulas themselves were checked in a real spreadsheet) */
    const nz = (v) => Number(String(v).replace(/[^0-9.\-]/g, '')) || 0, px = { ZYNQ: 55, FRESH: 1000 }; for (const r of t['Market data']) if (/^=/.test(String(r[17]))) { r[17] = px[r[15]] ?? ''; r[18] = '2026-12-18 16:00'; }
    const units = (f) => [...f.matchAll(/SUMIFS\(Ledger!\$F:\$F,Ledger!\$([PD]):\$\1,"([^"]+)"(,Ledger!\$P:\$P,"=")?/g)].reduce((a, m) => a + t.Ledger.slice(1).filter((r) => !/^(superseded|replaced)/.test(r[12]) && r[m[1] === 'P' ? 15 : 3] === m[2] && (!m[3] || !r[15])).reduce((x, r) => x + nz(r[5]), 0), 0);
    const quote = (s) => { const r = t['Market data'].find((x) => x[15] === s); return r && nz(r[17]) || null; }, last = (c, live) => { const m = t['Market data'], col = live ? m[0].indexOf(live) : -1, a = [];      // CASH has no live quote in this data: the newest of stored close, statement and own trade counts, as in the app
      if (col > 0) for (const r of m.slice(1)) if (nz(r[col]) > 0) a.push([r[0], nz(r[col])]);
      for (const r of t['Statement positions'].slice(1)) if (r[1] === c && nz(r[5]) > 0) a.push([r[0], nz(r[5])]);
      for (const r of t.Ledger.slice(1)) if (/^(buy|sell)$/.test(r[2]) && r[15] === c && nz(r[6]) > 0) a.push([r[0], nz(r[6])]);
      return a.length ? a.sort((x, y) => (x[0] < y[0] ? 1 : -1))[0][1] : null; };
    for (const r of t.Investments) if (/^=/.test(String(r[3]))) { const f = r[3], body = f.split(',p,')[1], p = /VLOOKUP\("([^"]+)"/.exec(body.split(',r,')[0]), c = /&""="([^"]+)"/.exec(body), rt = body.split(',r,')[1], cur = /VLOOKUP\("([A-Z]{3}ILS)"/.exec(rt); const u = units(f.split(',p,')[0]), P = (p && quote(p[1])) || (/Ledger!\$G/.test(body) || !p ? last(c[1], p && p[1]) : null), R = /^1,/.test(rt) ? 1 : cur ? quote(cur[1]) : nz(t['Live prices'].find((x) => x[0] === 'USD/ILS now')[1]); r[2] = u + ' units'; r[3] = P != null && R != null ? String(Math.round(u * P * R * 100) / 100) : ''; r[4] = '2026-12-21'; }
    const x = await show('new1', d), after = await get(x.page); await x.ctx.close();
    const add = t.Investments.length - rowsBefore, sheet = t.Investments.slice(1, 40).filter((r) => /^Excellence/.test(r[0])).reduce((a, r) => a + nz(r[3]), 0);
    ok('new holdings: rows are added and the app\'s totals stay the same (nothing counted twice)', () => add >= 5 && near(before[0], after[0], 0.05) && near(before[1], after[1], 0.05) && before[2] === after[2], () => JSON.stringify([add, before, after]));
    ok('new holdings: the Investments rows the phone widget adds up equal the app\'s investments total', () => near(sheet, after[0], 0.05), () => sheet + ' vs ' + after[0]);
    const { runSnapshot } = await import('./lib/snapshot.mjs'), sn = runSnapshot(d, '2026-12-21T21:30:00Z').out.data.slice(1), T = sn.find((r) => r[2] === 'TOTAL');
    ok('new holdings: the daily snapshot has each of them and the same total worth as the app', () => near(T[4], after[1], 0.05) && ['ZYNQ', 'EURO1', 'FRESH', 'NVDA'].every((s) => sn.some((r) => r[2].includes(s))), () => T[4] + ' vs ' + after[1]); }
  /* a line that belongs to nothing known is said on screen; the assistant gets the corrected results */
  { const d = F('mixed'); d.tabs.Ledger.push(['2026-07-06', '', 'dividend', 'GONE', 'GONE US', '', '', 'USD', '', '10', '', '', 'verified', '', '', '', 'z1'], ['2026-07-06', '', 'dividend', 'NOPE', 'NOPE US', '', '', 'USD', '', '7', '', '', 'verified', '', '', '', 'z2']);
    const x = await show('assist', d), was = await show('assist0', F('mixed')); const net = (p) => p.evaluate(() => dash.data('portfolio').data[0].closed.find((h) => h.symbol === 'GONE').net), a = await net(was.page), c = await net(x.page);
    ok('app: a dividend without a code raises the sold holding\'s result', () => near(c - a, 34, 0.5), () => a + ' → ' + c);
    const txt = await x.page.evaluate(() => document.getElementById('assets').innerText); ok('app: a line that belongs to nothing known is said under the table', () => /NOPE/.test(txt) && !/GONE.*לא שויכ/.test(txt), () => txt.slice(-200));
    const brief = await x.page.evaluate(() => (window.mnInvestFacts ? window.mnInvestFacts() : '')); ok('assistant: gets the corrected result, the unmatched line and the missing value', () => brief.includes('GONE +₪' + Math.round(c)) && /NOPE/.test(brief) && /LDNX/.test(brief), () => brief.slice(0, 600));
    await x.ctx.close(); await was.ctx.close(); }
  }
  await b.close();
}
{ /* nothing personal in the assistant's code */
  const t = fs.readFileSync(path.join(ROOT, 'app', 'assistant', 'ask.js'), 'utf8'), ex = fs.readFileSync(path.join(ROOT, 'app', 'personal.example', 'settings.js'), 'utf8');
  ok('assistant: tax facts come from the private settings file, not from the code', () => !/capital-gains tax of about|₪\d,\d{3}/.test(t) && /withdrawalNote/.test(t) && /withdrawalNote/.test(ex));
}
console.log(bad ? bad + ' REVIEW TESTS FAILED (' + (n - bad) + ' passed)' : 'REVIEW TESTS PASSED (' + n + ')'); if (bad) process.exitCode = 1;
