// How long a purchase history of a given size takes, on the real page. Nothing is swallowed: a figure that is late or wrong is a failure with its name.
import { NOW } from './browser.mjs';
const num = (s) => { const n = Number(String(s == null ? '' : s).replace(/[^0-9.\-]/g, '')); return s == null || s === '' || !Number.isFinite(n) ? 0 : n; }, r2 = (v) => Math.round(v * 100) / 100;

/* the figures added up again from the rows of the invented sheet, as text: no code of the app and none of the totals kept while the data was made.
   LEFT = the bank lines that are really spending, written out by hand */
const LEFT = ['ועד בית', 'העברה למיכאל לוי', 'Pizza Express', 'העברה למקס כהן'];
export function recount(T, month) {
  const tx = T.Transactions.slice(1), y0 = (Number(month.slice(0, 4)) - (month.slice(5) === '12' ? 0 : 1)) + '-' + String(Number(month.slice(5)) % 12 + 1).padStart(2, '0');
  let spend = 0, year = 0; const cats = {}, cards = {};
  for (const r of tx) { const m = r[0].slice(0, 7), a = num(r[3]); if (m === month) { spend += a; cards[r[6]] = (cards[r[6]] || 0) + a; } if (m >= y0 && m <= month) { year += a; cats[r[4]] = (cats[r[4]] || 0) + a; } }
  for (const r of T.Bank.slice(1)) { const m = r[0].slice(0, 7), a = num(r[3]); if (r[4] !== 'Out' || !LEFT.includes(r[2])) continue; if (m === month) spend += a; if (m >= y0 && m <= month) { year += a; cats.Other = (cats.Other || 0) + a; } }
  const units = {}; for (const r of T.Ledger.slice(1)) if (r[3]) units[r[3]] = (units[r[3]] || 0) + num(r[5]);
  const quote = {}; for (const r of T['Market data'].slice(1)) if (r[15]) quote[r[15]] = num(r[17]);
  const usd = num(T['Live prices'].find((r) => r[0] === 'USD/ILS now')[1]), held = Object.entries(units).reduce((s, [k, u]) => s + r2(u * quote[k] * usd), 0);
  const rows = T.Investments.slice(1).reduce((s, r) => s + num(r[3]), 0), bal = T.Bank.slice(1).filter((r) => r[5] !== '').sort((a, b) => ((a[0] + a[1]) < (b[0] + b[1]) ? 1 : -1))[0];
  return { total: r2(held + rows + num(bal[5])), spend: r2(spend), year: r2(year), cats, cards };
}

/* runs before the page's own code. The clock on the page is frozen for the figures, so times are taken from the browser's own timer */
const watch = ([want, box]) => {
  const now = performance.now.bind(performance), entries = performance.getEntriesByType.bind(performance), later = window.setTimeout.bind(window), B = window.__B = { long: [], now, entries, seen: null };
  new PerformanceObserver((l) => l.getEntries().forEach((e) => B.long.push([e.startTime, e.duration]))).observe({ type: 'longtask', buffered: true });
  /* an amount as it is written on the screen, with or without agorot */
  const forms = (v) => [Math.round(v).toLocaleString('en-US'), v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })];
  B.shows = (vals) => { const e = document.querySelector(box), t = e ? e.textContent.replace(/[\u2066-\u2069\u200e\u200f]/g, '') : ''; return vals.every((v) => forms(v).some((f) => new RegExp('(^|[^\\d,.])' + f.replace(/\./g, '\\.') + '(?![\\d,]|\\.\\d)').test(t))); };
  B.wait = (vals, done) => { const look = () => (B.shows(vals) ? done(now()) : later(look, 15)); look(); };
  B.wait(want, (t) => { B.seen = t; });
};
const near = (a, b) => a != null && b != null && Math.abs(a - b) < 1;

/* → { ok, fail: [what], load, figures, freeze, again, againFreeze, slow } in milliseconds. slow: how many times slower the processor is made */
export async function bench(browser, file, tabs, { phone = false, slow = 1, limit = 60000, month = NOW.slice(0, 7) } = {}) {
  const W = recount(tabs, month), out = { ok: false, fail: [], load: null, figures: null, freeze: null, again: null, againFreeze: null }, miss = (t) => out.fail.push(t);
  const ctx = await browser.newContext({ ...(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } }), timezoneId: 'Asia/Jerusalem', locale: 'he-IL' });
  try {
    await ctx.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
    await ctx.addInitScript(() => { try { localStorage.setItem('arnak.state', JSON.stringify({ greetLast: '2099-01-01' })); } catch (e) {} }); await ctx.addInitScript(watch, [[W.total, W.spend], phone ? '#summary .m3' : '#summary']);
    const page = await ctx.newPage(); await page.clock.setFixedTime(new Date(NOW)); page.on('pageerror', (e) => miss('page error: ' + e.message)); page.on('console', (m) => { if (m.type() === 'warning' && /\[arnak\]/.test(m.text())) miss('calculation error: ' + m.text().slice(0, 160)); });
    if (slow > 1) await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: slow });
    const t0 = performance.now(); await page.goto('file://' + file, { timeout: limit + 30000 });
    const seen = await page.waitForFunction(() => window.__B.seen != null, null, { timeout: limit, polling: 100 }).then(() => true, () => false), wall = performance.now() - t0;
    const r = await page.evaluate(() => { const d = (id) => window.dash.data(id), first = (id) => { const x = d(id); return x.status === 'ok' && x.data ? x.data[0] : null; }, w = first('worth'), m = first('month_cmp'), y = first('year_summary'), nav = window.__B.entries('navigation')[0], fcp = window.__B.entries('paint').find((e) => e.name === 'first-contentful-paint');
      const cards = {}; if (d('transactions').status === 'ok') for (const t of d('transactions').data) if (m && t.date.slice(0, 7) === m.month) cards[t.card] = (cards[t.card] || 0) + t.amount;
      return { states: ['worth', 'month_cmp', 'year_summary', 'year_cats', 'alerts'].map((k) => [k, d(k).status]), total: w && w.total, whole: w && w.complete, spend: m && m.expense, year: y && y.total, cats: d('year_cats').data, cards, rows: (d('transactions').data || []).length, load: Math.max(nav.domContentLoadedEventEnd, fcp ? fcp.startTime : 0), seen: window.__B.seen, long: window.__B.long }; });
    out.load = Math.round(r.load); out.freeze = Math.round(Math.max(0, ...r.long.map((x) => x[1])));
    if (!seen) miss('the figures were not on the screen after ' + limit + ' ms'); else { out.figures = Math.round(r.seen); if (r.seen > wall + 50) miss('the timer in the page disagrees with the clock outside it'); }
    for (const [k, s] of r.states) if (s !== 'ok') miss('incomplete: ' + k + ' is ' + s);
    if (r.rows !== tabs.Transactions.length - 1) miss('purchases read: ' + r.rows + ' of ' + (tabs.Transactions.length - 1));
    if (!near(r.total, W.total) || !r.whole) miss('total worth ' + r.total + ', recount ' + W.total); if (!near(r.spend, W.spend)) miss('month ' + r.spend + ', recount ' + W.spend); if (!near(r.year, W.year)) miss('year ' + r.year + ', recount ' + W.year);
    if (!r.cats || r.cats.length !== Object.keys(W.cats).length || !r.cats.every((c) => near(c.total, W.cats[c.category]))) miss('year by category'); if (!Object.keys(W.cards).every((c) => near(r.cards[c], W.cards[c]))) miss('month by card');
    if (seen) {
      /* one new purchase arrives: from the moment the sheet is asked until the new month total is on the screen */
      const add = 1234.56, n = await page.evaluate(([v, add, limit]) => new Promise((res) => { const B = window.__B, t = B.now(); window.__SHEET.keep = true; window.__FIX.tabs.Transactions.push(['2026-12-21', 'New shop', '', '₪' + add, 'Shopping', '', '0000', 'OK']); let over = false; B.wait([v], (at) => { if (!over) setTimeout(() => res({ ms: at - t, long: B.long.filter((x) => x[0] >= t - 1).map((x) => x[1]) }), 60); }); setTimeout(() => { over = true; res(null); }, limit); window.ArnakData.refresh('transactions'); }), [r2(W.spend + add), add, limit]);
      if (!n) miss('a new purchase was not on the screen after ' + limit + ' ms'); else { out.again = Math.round(n.ms); out.againFreeze = Math.round(Math.max(0, ...n.long)); const s = await page.evaluate(() => [dash.data('month_cmp').data[0].expense, dash.data('year_summary').data[0].total]); if (!near(s[0], W.spend + add) || !near(s[1], W.year + add)) miss('figures after a new purchase: ' + s); }
    }
  } catch (e) { miss('stopped: ' + e.message.split('\n')[0]); } finally { await ctx.close(); }
  out.fail = [...new Set(out.fail)]; out.ok = !out.fail.length; return out;
}
