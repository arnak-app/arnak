// Dynamic holdings: app/holdings.js, apps-script/holdings.gs and the screens built from them. Invented securities only.
import './lib/words.mjs'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
import { build, ROOT } from './lib/build.mjs'; import { chromium, openPage } from './lib/browser.mjs'; import { makeEnv } from './lib/gasfake.mjs';
const H = createRequire(import.meta.url)(path.join(ROOT, 'app', 'core', 'holdings.js')), I = createRequire(import.meta.url)(path.join(ROOT, 'app', 'core', 'invest.js'));
let n = 0, bad = 0; const ok = (name, pass, info = '') => { console.log((pass ? 'PASS ' : 'FAIL ') + name + (pass || !info ? '' : '  — ' + info)); n++; if (!pass) bad++; };
const near = (a, b, e = 0.01) => a != null && Math.abs(a - b) <= e;
const L = (date, kind, symbol, units, price, currency = 'USD', o = {}) => ({ date, kind, symbol, units, price, currency, ils: currency === 'ILS' ? -units * price : 0, usd: currency === 'USD' ? -units * price : 0, status: 'verified', code: symbol + '1', ...o });
const day = (date, o) => ({ date, USDILS: 3.5, ...o }), live = [{ name: 'USD/ILS now', value: 3.6, currency: '' }];

/* names */
ok('symbols are read from any account text', H.symbolOf('Excellence · Lumigen (LMGN)') === 'LMGN' && H.symbolOf('Excellence · ZCBR (cyber ETF)') === 'ZCBR' && H.symbolOf('TLX S&P 500') === 'TLX' && H.symbolOf('BRK.B') === 'BRK.B' && H.symbolOf('Excellence · Cash') === '' && H.symbolOf('Cashmere (CASH)') === 'CASH');
ok('a ticker spelled like one of the app\'s own rows gets its own key', H.keyOf('CASH') === 'x-cash' && H.keyOf('BANK') === 'x-bank' && H.keyOf('BRK.B') === 'brk-b');
ok('price source: Google symbol, fund that follows another, statements only', H.source('NYSE:X', 'X', 'USD').google === 'NYSE:X' && H.source('Statement + SPY between statements', 'F', 'ILS').proxy === 'SPY' && H.source('Statement only', 'F', 'ILS').google === '' && H.source('', 'NEW', 'USD').google === 'NEW' && H.source('', 'FUND', 'ILS').google === '');

/* unknown ticker, nothing else in the sheet knows it */
let p = H.build({ ledger: [L('2026-01-05', 'buy', 'NEWCO', 10, 100)], market: [day('2026-01-05')], live }).open[0];
ok('unfamiliar ticker: appears by itself, priced at the last trade, with its date', p.key === 'newco' && p.price === 100 && p.priceFrom === 'trade' && p.priceAt === '2026-01-05' && near(p.value, 3600) && near(p.cost, 3500) && p.day === null);
p = H.build({ ledger: [L('2026-01-05', 'buy', 'NEWCO', 10, 100)], market: [day('2026-01-05', { NEWCO: 101 }), day('2026-01-06', { NEWCO: 104 })], quotes: [{ symbol: 'NEWCO', price: 109.2, at: '2026-01-07 16:00' }], live }).open[0];
ok('with a live cell: live price and today\'s change against the close before it', p.price === 109.2 && p.priceFrom === 'live' && near(p.day, 0.05, 1e-9) && near(p.value, 10 * 109.2 * 3.6));
/* partial sales */
let r = H.build({ ledger: [L('2026-01-05', 'buy', 'PART', 100, 10), L('2026-02-05', 'buy', 'PART', 100, 20), L('2026-03-05', 'sell', 'PART', -50, 30)], market: [day('2026-01-05')].concat(['2026-02-05', '2026-03-05'].map((d) => day(d))), live });
p = r.open[0]; ok('partial sale: units, average price and booked profit', r.open.length === 2 && p.units === 150 && near(p.avg, 15) && near(p.native, 2250) && near(p.realized, 750) && near(p.realizedIls, 750 * 3.5));
r = H.build({ ledger: [L('2026-03-05', 'sell', 'DAY', -10, 12), L('2026-03-05', 'buy', 'DAY', 10, 10)], market: [day('2026-03-05')], live });
ok('bought and sold on one day, listed in the wrong order: closed, not a phantom holding', r.closed.length === 1 && r.open.every((h) => h.cash) && near(r.closed[0].realized, 20), JSON.stringify(r.closed));
/* closed, reopened */
r = H.build({ ledger: [L('2026-01-05', 'buy', 'BACK', 10, 10), L('2026-01-06', 'sell', 'BACK', -10, 15), L('2026-02-05', 'buy', 'BACK', 4, 20)], market: ['2026-01-05', '2026-01-06', '2026-02-05'].map((d) => day(d)), live });
ok('sold completely, then bought again: open once, new average, old profit kept', r.closed.length === 0 && r.open[0].units === 4 && near(r.open[0].avg, 20) && near(r.open[0].realized, 50));
r = H.build({ ledger: [L('2026-01-05', 'buy', 'SOLD', 10, 10), L('2026-01-05', 'fee', 'SOLD', 0, 0, 'USD', { usd: -2 }), L('2026-01-20', 'dividend', 'SOLD', 0, 0, 'USD', { usd: 5 }), L('2026-02-05', 'sell', 'SOLD', -10, 15)], market: ['2026-01-05', '2026-01-20', '2026-02-05'].map((d) => day(d)), live, investments: [{ account: 'Excellence · Sold Co (SOLD)', value: 0, cost: 0, note: '' }, { account: 'Excellence · Cash', value: 100, cost: 100, holding: '' }] });
ok('closed: leaves the holdings even if the sheet still has its row; result = sale + dividends − fees', r.open.length === 1 && r.open[0].cash && near(r.closed[0].net, 53 * 3.5) && near(r.closed[0].net_pct, 0.53, 1e-9) && r.closed[0].last === '2026-02-05');
/* currencies */
const E = (o) => L('2026-01-05', 'buy', 'EUF', 10, 50, 'EUR', { ils: 0, usd: 0, ...o });
r = H.build({ ledger: [E(), L('2026-02-05', 'sell', 'EUF', -4, 60, 'EUR', { ils: 0, usd: 0 })], market: [day('2026-01-05', { EURILS: 4 }), day('2026-02-05', { EURILS: 4.2 })], live });
p = r.open[0]; ok('euros: own rate for cost, sale and value; never treated as shekels or dollars', p.cur === '€' && near(p.cost, 1200) && near(p.value, 6 * 60 * 4.2) && near(p.realizedIls, 4 * 60 * 4.2 - 800), JSON.stringify(p));
p = H.build({ ledger: [E()], market: [day('2026-01-05')], live }).open[0];
ok('a currency without a rate: value and ₪ cost stay unknown, not 0 and not converted at another rate', p.value === null && p.cost === null && p.pl === null && p.price === 50);
ok('the daily line gives no value on a day it would have to guess', I.valueLine([E()], {}, [['2026-01-05', 3.5]], ['2026-01-05'], {})[0][1] === null && near(I.valueLine([E()], {}, [['2026-01-05', 3.5]], ['2026-01-05'], { EUR: [['2026-01-05', 4]] })[0][1], 2000));
ok('pence are a hundredth of a pound', near(H.rates([{ date: 'x', GBPILS: 4.5 }], [], []).now.GBX, 0.045, 1e-9));
/* cost */
const st = [{ date: '2026-01-31', code: 'BRK1', symbol: 'BRK', units: 100, price: 11, currency: 'USD', cost: 3490 }];
p = H.build({ ledger: [L('2026-01-05', 'buy', 'BRK', 100, 10)], statements: st, market: [day('2026-01-05')], live, investments: [{ account: 'Excellence · BRK', value: 4000, cost: 1, note: '' }] }).open[0];
ok('cost: the broker\'s own figure wins over a stale number in the sheet', p.cost === 3490 && p.value === 4000);
p = H.build({ ledger: [L('2026-01-05', 'buy', 'BRK', 100, 10), L('2026-02-02', 'buy', 'BRK', 100, 20), L('2026-02-03', 'sell', 'BRK', -50, 25)], statements: st, market: ['2026-01-05', '2026-02-02', '2026-02-03'].map((d) => day(d)), live }).open[0];
ok('cost: moves forward with trades after the statement', near(p.cost, (3490 + 7000) * 0.75));
ok('an unknown Israeli fund keeps its statement price and date', (() => { const q = H.build({ ledger: [L('2026-01-05', 'buy', 'ILF', 100, 10, 'ILS')], statements: [{ date: '2026-01-31', code: 'ILF1', symbol: 'ILF', units: 100, price: 11, currency: 'ILS', cost: 1000 }], live }).open[0]; return q.price === 11 && q.priceFrom === 'statement' && q.value === 1100 && q.cur === '₪' && q.google === ''; })());
r = H.build({ ledger: [L('2026-01-05', 'rights', 'DUST', 0.3, 0, 'USD', { usd: 0 })], statements: [{ date: '2026-01-31', code: 'DUST1', symbol: 'DUST', units: 0.3, price: 0.05, currency: 'USD', cost: 0 }], live });
ok('a leftover worth a few agorot gets no card and is reported as a leftover', r.open.every((h) => h.cash) && r.dust.length === 1);
ok('an empty sheet gives an empty list', H.build({}).open.length === 0 && H.build({}).closed.length === 0);
ok('several transfer lines of one day read as one', H.trades([L('2026-01-05', 'transfer_in', 'T', 10, 5, 'ILS'), L('2026-01-05', 'transfer_in', 'T', 30, 5, 'ILS')], []).length === 1);
/* layout */
const pl = H.places(['a', 'b', 'c', 'd']); ok('four cards: exactly today\'s layout', JSON.stringify(pl.cards.map((c) => [c.x, c.y, c.w])) === '[[12,0,4],[8,0,4],[4,0,4],[0,0,4]]' && pl.shift === 0);
ok('any number of cards fills its rows without overlap', [1, 2, 3, 5, 6, 7, 8].every((k) => { const q = H.places([...Array(k).keys()].map(String)); const seen = new Set(); return q.cards.every((c) => { for (let x = c.x; x < c.x + c.w; x++) { const t = x + ',' + c.y; if (x < 0 || x > 15 || seen.has(t)) return false; seen.add(t); } return true; }) && seen.size === 16 * Math.ceil(k / 4); }));

/* the sheet side */
{
  const fix = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', f + '.json'), 'utf8')).tabs;
  const mk = () => { const s = structuredClone(fix('mixed')); s.Health = [['Key']]; return s; };
  const run = (s, f) => { const e = makeEnv({ sheets: s }); e.load('holdings.gs'); return e.ctx[f](e.ss); }, q = (s) => s['Market data'].slice(1).filter((x) => x[15]).map((x) => x[15]);
  const s = mk(), was = structuredClone(s); { const e = makeEnv({ sheets: s }); e.load('holdings.gs'); e.ctx.Logger = { log() {} }; e.ctx.holdingsPreview(); ok('sheet: the preview writes nothing', e.writes() === 0); }
  run(s, 'syncHoldings_');
  const inv = s.Investments.map((x) => x[0]).filter((x) => /^Excellence/.test(x));
  ok('sheet: every open holding gets one Investments row; closed ones and leftovers get none', ['ZYNQ', 'EURO1', 'LDNX', 'TLV-BANKS', 'CASH', 'NVDA', 'FRESH', 'VALO'].every((k) => inv.filter((x) => H.symbolOf(x) === k).length === 1) && !inv.some((x) => /GONE|LOSS|ZYNQW/.test(x)), inv.join(' | '));
  ok('sheet: new symbols get a live price cell, a fund priced by statements does not', q(s).includes('ZYNQ') && q(s).includes('FRESH') && q(s).includes('GBPILS') && !q(s).includes('TLV-BANKS') && new Set(q(s)).size === q(s).length, q(s).join());
  ok('sheet: new history columns go after the live cells, which stay where they were', s['Market data'][0].slice(15, 19).join() === 'Symbol,Google symbol,Price now,Last trade' && s['Market data'][0].slice(20).filter(Boolean).includes('ZYNQ') && s['Market data'][0][19] === '');
  ok('sheet: nothing that existed was changed', Object.keys(was).every((t) => was[t].every((row, i) => row.every((v, j) => v === '' || v == null || JSON.stringify(s[t][i][j]) === JSON.stringify(v)))));
  const cells = () => JSON.stringify(Object.values(s).map((t) => t.map((x) => x.filter((v) => v !== '' && v != null)).filter((x) => x.length))), once = cells(); run(s, 'syncHoldings_'); ok('sheet: a second run adds nothing', cells() === once);
  ok('sheet: an unknown price or rate leaves the value empty, never 0', s.Investments.filter((x) => /added automatically/.test(x[5])).every((x) => /IF\(AND\(ISNUMBER\(p\),ISNUMBER\(r\)\),ROUND\(u\*p\*r,2\),""\)\)\)$/.test(x[3]) && !/VALUE\(/.test(x[3])));      // VALUE("") is 0 in Google Sheets, so it must not be used
}
/* the daily price script with symbols added on the right of the live cells */
{
  const head = ['Date', 'USDILS', 'SPY', ...Array(12).fill(''), 'Symbol', 'Google symbol', 'Price now', 'Last trade', '', 'ZYNQ'], at = new Date('2025-01-06T21:00:00Z');
  const s = { 'Market data': [head, ['2025-01-03', 3.6, 500, ...Array(12).fill(''), 'SPY', 'NYSEARCA:SPY', 505, at, '', 50], [...Array(15).fill(''), 'ZYNQ', 'ZYNQ', 52, at, '', '']], Health: [['Key']] };
  const e = makeEnv({ sheets: s, now: '2025-01-07T04:40:00Z' }); e.ctx.UrlFetchApp = { fetch: () => ({ getResponseCode: () => 200, getContentText: () => 'TIME_PERIOD,OBS_VALUE\n2025-01-03,3.65\n2025-01-06,3.66' }) }; e.load('holdings.gs'); e.load('market.gs'); e.ctx.marketDaily();
  const m = s['Market data'], h = s.Health.find((x) => x[0] === 'market');
  ok('daily prices: an added symbol is stored in its own column, live cells untouched', m[2][0] === '2025-01-06' && m[2][2] === 505 && m[2][20] === 52 && m[2][15] === 'ZYNQ' && m[2][17] === 52, JSON.stringify(m[2]));
  ok('daily prices: a problem with new holdings is reported and doesn\'t stop the prices', h[5] === 'partial' && /new holdings/.test(h[6]), JSON.stringify(h));
}
/* the screens */
{
  const b = await chromium.launch(), open = async (fx, phone) => { const o = await openPage(b, build(path.join(ROOT, 'app'), fx, 'holdings'), { phone }); await o.page.evaluate(() => { document.getElementById('nav-stocks').click(); document.querySelectorAll('.ak-note,.ak-guide').forEach((x) => x.remove()); }); await o.page.waitForTimeout(900); return o; };
  for (const fx of ['multi', 'mixed', 'wide', 'sold', 'base']) for (const phone of [false, true]) {
    const { page, ctx, errors } = await open(fx, phone), tag = fx + (phone ? ' phone' : ' desktop');
    const keys = await page.evaluate(() => { const p = dash.data('portfolio').data[0]; return [...p.open, ...p.closed].map((h) => h.key); });
    const res = []; for (const k of keys) { res.push(await page.evaluate((k) => { window.mnOpen(k); const s = document.getElementById('hsheet'); return { k, t: s.innerText, empty: /לא נמצאו פרטים|לא הצלחנו/.test(s.innerText) }; }, k)); await page.waitForTimeout(20); }
    await page.evaluate(() => { window.MN_VIEW.closed = true; dash.draw('assets_rows'); });
    const txt = res.map((x) => x.t).join('\n') + await page.evaluate(() => document.getElementById('stocks').innerText);
    ok(tag + ': every holding, open and sold, opens its page without errors', !errors.length && res.every((x) => !x.empty && x.t.length > 20), errors.concat(res.filter((x) => x.empty).map((x) => x.k)).join(' | '));
    ok(tag + ': no NaN, Infinity, undefined or null on screen', !/NaN|Infinity|undefined|\bnull\b/.test(txt), (txt.match(/.{20}(NaN|Infinity|undefined|\bnull\b).{10}/) || [])[0]);
    if (!phone) {
      const g = await page.evaluate(() => { const c = [...document.querySelectorAll('.inv-gs>.grid-stack-item')].map((x) => ({ id: x.getAttribute('gs-id'), ...Object.fromEntries(['x', 'y', 'w', 'h'].map((k) => [k, +x.getAttribute('gs-' + k)])) })); return { c, over: c.some((a) => c.some((b) => a !== b && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h)), empty: [...document.querySelectorAll('.tk-slot')].filter((s) => !s.children.length).length }; });
      ok(tag + ': the grid has one filled card per holding shown, no overlap, watchlist at the top', !g.over && !g.empty && g.c.find((x) => x.id === 'watchlist').y === 0 && g.c.filter((x) => /^tk-/.test(x.id)).length === Math.min(8, await page.evaluate(() => dash.data('portfolio').data[0].open.length)), JSON.stringify(g.c));
    }
    await ctx.close();
  }
  /* a saved layout from before: LMGN-style ids kept, a sold holding's card skipped, a new one placed */
  const { page, ctx, errors } = await openPage(b, build(path.join(ROOT, 'app'), 'multi', 'holdings'), { init: () => { try { localStorage.setItem('arnak.state', JSON.stringify({ 'inv.layout.v7': [{ id: 'watchlist', x: 0, y: 0, w: 8, h: 29 }, { id: 'tk-valo', x: 20, y: 0, w: 4, h: 6 }, { id: 'tk-sold-one', x: 16, y: 0, w: 4, h: 6 }, { id: 'tk-cash', x: 12, y: 0, w: 4, h: 6 }, { id: 'portfolio', x: 8, y: 6, w: 10, h: 22 }, { id: 'worth', x: 18, y: 6, w: 6, h: 9 }, { id: 'trades', x: 18, y: 15, w: 6, h: 13 }, { id: 'assets', x: 0, y: 29, w: 24, h: 17 }] })); } catch (e) {} } });
  await page.evaluate(() => document.getElementById('nav-stocks').click()); await page.waitForTimeout(900);
  const s = await page.evaluate(() => { const at = (id) => { const e = document.querySelector('.inv-gs>[gs-id="' + id + '"]'); return e && [e.getAttribute('gs-x'), e.getAttribute('gs-y')].join(); }; return { wl: at('watchlist'), valo: at('tk-valo'), cash: at('tk-cash'), gone: at('tk-sold-one'), neu: at('tk-zynq'), kept: JSON.stringify((JSON.parse(localStorage.getItem('arnak.state')) || {})['inv.layout.v7'] || []).includes('tk-sold-one') }; });
  ok('a layout he arranged himself survives: known cards stay put, a sold one is skipped, new ones are added', !errors.length && s.wl === '0,0' && s.valo === '20,0' && s.cash === '12,0' && s.gone === null && !!s.neu && s.kept, JSON.stringify(s) + errors.join());
  await ctx.close(); await b.close();
}
console.log(bad ? bad + ' HOLDINGS TESTS FAILED (' + (n - bad) + ' passed)' : 'HOLDINGS TESTS PASSED (' + n + ')'); if (bad) process.exitCode = 1;
