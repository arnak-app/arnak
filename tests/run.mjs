// Arnak regression tests. Usage:  node tests/run.mjs            run everything against the saved baseline
//                                 node tests/run.mjs --core     without the four files below, which can run on their own at the same time:
//                                                               statements.mjs, holdings.mjs, fixes.mjs and performance.mjs (logic | screens)
//                                 node tests/run.mjs --update   re-record the baseline (only after checking the change is right)
// Uses synthetic data only (tests/fixtures). Network is blocked and the clock is frozen at 2026-12-21 10:00 Israel time.
import fs from 'node:fs';
import path from 'node:path';
import { build, ROOT } from './lib/build.mjs';
import { chromium, openPage } from './lib/browser.mjs';
import { expected } from './lib/expected.mjs';
const UPDATE = process.argv.includes('--update');
const APP = path.join(ROOT, 'app');
const FIXTURES = ['base', 'edge-empty', 'edge-zero-balance', 'edge-missing-values', 'edge-refund-month', 'edge-sync-failure', 'edge-health', 'ledger', 'multi', 'mixed', 'wide', 'sold'];
const results = []; let fails = 0;
const ok = (name, pass, info = '') => { results.push((pass ? 'PASS ' : 'FAIL ') + name + (info ? '  — ' + info : '')); if (!pass) fails++; };
const note = (name, info) => results.push('NOTE ' + name + '  — ' + info);
const round = (o) => JSON.parse(JSON.stringify(o, (k, v) => (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v)));
/* the calculations the baseline covers, found in the code: the ones of the old index.html, and the health view */
const IDS = [...fs.readFileSync(path.join(APP, 'core', 'calculations.js'), 'utf8').matchAll(/dash\.calc\('([a-z_0-9]+)'/g)].map((m) => m[1]).concat(['health_status']);
const browser = await chromium.launch();
for (const fx of FIXTURES) {
  const file = build(APP, fx, 'current');
  const { page, ctx, errors } = await openPage(browser, file);
  const dump = await page.evaluate((IDS) => {
    const ids = IDS;
    const out = {}; for (const id of ids) { const d = window.dash.data(id); out[id] = { status: d.status, data: d.data }; }
    return { out, writes: window.__WRITES.length };
  }, IDS);
  ok(fx + ': no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  ok(fx + ': nothing written to the (fake) sheet', dump.writes === 0, dump.writes + ' writes');
  const txt = JSON.stringify(dump.out);
  ok(fx + ': no NaN or Infinity in any calculation', !/NaN|Infinity/.test(txt));
  const basePath = path.join(ROOT, 'tests', 'baseline', fx + '.json');
  const now = round(dump.out);
  if (UPDATE || !fs.existsSync(basePath)) { fs.writeFileSync(basePath, JSON.stringify(now, null, 1)); note(fx + ': baseline', UPDATE ? 'rewritten' : 'created'); }
  else {
    const was = JSON.parse(fs.readFileSync(basePath, 'utf8'));
    const changed = Object.keys({ ...was, ...now }).filter((k) => JSON.stringify(was[k]) !== JSON.stringify(now[k]));
    ok(fx + ': all ' + Object.keys(now).length + ' calculations match the baseline', changed.length === 0, changed.length ? 'changed: ' + changed.join(', ') : '');
  }
  if (fx === 'base' || fx === 'edge-refund-month' || fx === 'edge-zero-balance' || fx === 'edge-missing-values') {
    const fix = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', fx + '.json'), 'utf8'));
    const e = expected(fix, '2026-12'), o = dump.out;
    const cashDec = o.cash.data && o.cash.data.find((r) => r.month === '2026-12'), cashNov = o.cash.data && o.cash.data.find((r) => r.month === '2026-11');
    ok(fx + ': December spending (cards + money straight from the bank)', cashDec && Math.abs(cashDec.expense - e.spend) < 0.01, 'app ' + (cashDec && cashDec.expense) + ' vs expected ' + e.spend);
    ok(fx + ': November spending', cashNov && Math.abs(cashNov.expense - e.spendPrev) < 0.01, 'app ' + (cashNov && cashNov.expense) + ' vs expected ' + e.spendPrev);
    ok(fx + ': December income (pass-through money left out)', cashDec && Math.abs(cashDec.income - e.income) < 0.01, 'app ' + (cashDec && cashDec.income) + ' vs expected ' + e.income);
    ok(fx + ': bank balance = newest balance row', o.bank_now.data[0] && o.bank_now.data[0].balance === e.balance, 'app ' + (o.bank_now.data[0] && o.bank_now.data[0].balance) + ' vs expected ' + e.balance);
    ok(fx + ': total worth', Math.abs(o.worth.data[0].total - e.total) < 0.01, 'app ' + o.worth.data[0].total + ' vs expected ' + e.total);
    ok(fx + ': Excellence account total', Math.abs(o.worth.data[0].excellence - e.excellence) < 0.01, 'app ' + o.worth.data[0].excellence + ' vs expected ' + e.excellence);
    ok(fx + ': pension and savings total', Math.abs(o.pension_sum.data[0].total - e.pension) < 0.01, 'app ' + o.pension_sum.data[0].total + ' vs expected ' + e.pension);
    ok(fx + ': subscriptions per month (yearly ÷ 12, only Active)', Math.abs(o.subs_summary.data[0].per_month - e.subsPerMonth) < 0.01, 'app ' + o.subs_summary.data[0].per_month + ' vs expected ' + e.subsPerMonth);
    const appU = o.unusual.data.map((t) => t.date + ' ' + t.merchant + ' ' + t.amount).sort();
    ok(fx + ': unusual purchases (same list)', JSON.stringify(appU) === JSON.stringify(e.unusual), 'app [' + appU.join('; ') + '] vs expected [' + e.unusual.join('; ') + ']');
    if (fx === 'edge-missing-values') ok(fx + ': total worth with a missing value is marked partial, not complete', o.worth.data[0].complete === false && o.worth.data[0].missing.length === 2, JSON.stringify(o.worth.data[0].missing));
    if (fx === 'base') ok(fx + ': complete data → total worth marked complete', o.worth.data[0].complete === true);
  }
  if (fx === 'ledger') {
    const before = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'baseline', 'base.json'), 'utf8')).cash.data.find((r) => r.month === '2026-12').expense;
    const w = await page.evaluate(() => { const d = dash.data('pf_line').data, f = (k) => { const x = window.mnPfWin(d, k); return { from: x.base.t.toISOString().slice(0, 10), gain: x.gain, net: x.net, pct: x.pct, approx: x.approx }; }; const r = { m1: f('1m'), all: f('all'), lab: window.mnAllLabel(), exp: dash.data('cash').data.find((x) => x.month === '2026-12').expense, dep: window.ArnakDeposits.list().map((x) => x.d + ' ' + x.a), change: dash.data('worth').data[0].change }; window.MN_VIEW.allOld = true; r.old = f('all'); r.oldLab = window.mnAllLabel(); window.MN_VIEW.allOld = false; r.smooth = f('1m').gain; window.MN_VIEW.pfJumps = true; r.jumps = f('1m').gain; window.MN_VIEW.pfJumps = false; return r; });
    const want = 3500 / (100000 + 30000 * 11 / 21), near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
    ok('ledger: a ₪30,000 transfer in two parts is not spending, the ₪12 fee beside it is', near(w.exp - before, 12), w.exp + ' vs ' + before);
    ok('ledger: the transfer counts once, including the part only the bank knows about', w.dep.filter((x) => x.startsWith('2026-12')).sort().join() === '2026-12-10 10000,2026-12-10 20000', w.dep.join());
    ok('ledger: 1-month gain is the ₪3,500 the stock made, not the deposit', near(w.m1.gain, 3500, 0.01) && w.m1.net === 30000, JSON.stringify(w.m1));
    ok('ledger: the gain is the same whichever chart mode is on', near(w.smooth, w.jumps, 0.01));
    ok('ledger: 1-month return matches the hand calculation and is marked approximate', near(w.m1.pct, want) && w.m1.approx === true, w.m1.pct + ' vs ' + want);
    ok('ledger: change since the last statement leaves the deposit out', near(w.change, want), String(w.change));
    ok('ledger: "all" starts at the first verified statement; earlier estimates open separately', w.all.from === '2026-09-30' && w.lab === 'מ-30.9.26' && w.old.from === '2025-01-31' && /הערכה/.test(w.oldLab), JSON.stringify([w.all, w.old, w.lab, w.oldLab]));
  }
  const H = await page.evaluate(() => ({ list: window.mnHealth ? window.mnHealth.list() : 'missing', dotHidden: !!(document.querySelector('#gear .mn-hdot') && document.querySelector('#gear .mn-hdot').classList.contains('off')), dot: !!document.querySelector('#gear .mn-hdot') }));
  const st = (k) => { const s = (H.list || []).find((x) => x.key === k); return s ? s.state : null; };
  if (fx === 'base') {
    ok(fx + ': health — every source is fine', Array.isArray(H.list) && H.list.length === 4 && H.list.every((s) => s.level === 0), JSON.stringify((H.list || []).map((s) => s.key + ':' + s.state)));
    ok(fx + ': health — "ran, nothing new" counts as fine, not as a failure', st('daily_review') === 'ok' && H.list.find((s) => s.key === 'daily_review').stateText.includes('לא היה חדש'));
    ok(fx + ': health — no dot on the gear when all is fine', H.dot && H.dotHidden);
  }
  if (fx === 'edge-health') {
    ok(fx + ': started but never finished → interrupted', st('quick_log') === 'interrupted', st('quick_log'));
    ok(fx + ': failed run → failed, with its error', st('daily_review') === 'failed' && H.list.find((s) => s.key === 'daily_review').error === 'usage limit reached', st('daily_review'));
    ok(fx + ': never reported → never', st('nw_snapshot') === 'never', st('nw_snapshot'));
    ok(fx + ': bank check with one ✗ → partial', st('bank_check') === 'partial', st('bank_check'));
    ok(fx + ': red dot on the gear', H.dot && !H.dotHidden && (await page.evaluate(() => document.querySelector('#gear .mn-hdot').className)).includes('l2'));
  }
  if (fx === 'edge-empty') ok(fx + ': no automation ever reported → flagged, not shown as fine', st('bank_check') === 'never' && H.dot && !H.dotHidden, st('bank_check'));
  if (fx === 'edge-sync-failure') ok(fx + ': health unreadable (Bank tab failed) → flagged, not shown as fine', H.list === null && H.dot && !H.dotHidden);
  if (fx === 'edge-sync-failure') ok(fx + ': a tab that fails to load is reported as an error, not as empty data', dump.out.bank_now.status === 'error' && dump.out.recent.status === 'error', 'bank_now ' + dump.out.bank_now.status + ', recent ' + dump.out.recent.status);
  if (fx === 'edge-zero-balance') ok(fx + ': a real ₪0 balance stays 0 (not missing)', dump.out.bank_now.data[0] && dump.out.bank_now.data[0].balance === 0);
  if (fx === 'edge-empty') ok(fx + ': an empty sheet gives no worth rows with fake values', dump.out.worth.data[0].total === null && dump.out.bank_now.data.length === 0);
  await ctx.close();
}
{ // phone pages list their rows (insurance once showed nothing)
  const { page, ctx } = await openPage(browser, build(APP, 'base', 'phone'), { phone: true });
  const n = await page.evaluate(async () => { const o = {}; for (const id of ['subs', 'ins', 'pension']) { document.getElementById('nav-' + id).click(); await new Promise((r) => setTimeout(r, 400)); o[id] = document.querySelectorAll('#' + id + ' .m3 .m3-row, #' + id + ' .m3 [class*="m3-row"]').length; } return o; });
  ok('phone: subscriptions, insurance and pension pages show their rows', n.subs > 0 && n.ins > 0 && n.pension > 0, JSON.stringify(n));
  await ctx.close();
}
await browser.close();
console.log(results.join('\n'));
console.log('\n' + (fails ? fails + ' FAILED' : 'ALL PASSED') + ' (' + results.filter((r) => r.startsWith('PASS')).length + ' passed)');
process.exitCode = fails ? 1 : 0;

// ---------- daily net worth snapshot (apps-script/snapshot.gs), run with a fake SpreadsheetApp ----------
{
  const { runSnapshot } = await import('./lib/snapshot.mjs');
  const res = []; let f2 = 0; const ok2 = (n, p, i = '') => { res.push((p ? 'PASS ' : 'FAIL ') + n + (i ? '  — ' + i : '')); if (!p) f2++; };
  const load = (n) => JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', n + '.json'), 'utf8'));
  const base = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'baseline', 'base.json'), 'utf8'));
  // 23:30 Israel on Dec 21 = 21:30 UTC: the snapshot must be dated 2026-12-21 (Israel), not by UTC
  const r1 = runSnapshot(load('base'), '2026-12-21T21:30:00Z');
  const rows1 = r1.out.data.slice(1), total = rows1.find((r) => r[2] === 'TOTAL');
  ok2('snapshot: dated by Israel time', rows1.every((r) => r[0] === '2026-12-21'), rows1[0] && rows1[0][0]);
  ok2('snapshot: total = the app\'s total worth', total && Math.abs(total[4] - base.worth.data[0].total) < 0.01, 'snapshot ' + (total && total[4]) + ' vs app ' + base.worth.data[0].total);
  ok2('snapshot: one row per part (7 investments rows + bank) + total', rows1.length === 9, rows1.length + ' rows');
  ok2('snapshot: estimated parts are marked estimated', rows1.filter((r) => r[5] === 'estimated').map((r) => r[2]).join() === 'Excellence · TLX S&P 500,Excellence · Cash', rows1.filter((r) => r[5] === 'estimated').map((r) => r[2]).join());
  ok2('snapshot: an old fund value is marked stale', rows1.find((r) => r[2] === 'Provident fund · Menora')[5] === 'stale');
  ok2('snapshot: values stored as numbers (history survives later price changes)', rows1.every((r) => r[2] === 'TOTAL' || typeof r[4] === 'number'));
  ok2('snapshot: Health row says ok', r1.health[5] === 'ok' && r1.health[4] === '2026-12-21 23:30', r1.health.slice(2, 7).join(' | '));
  const r2 = runSnapshot(load('base'), '2026-12-21T21:55:00Z', r1.out);
  ok2('snapshot: running twice the same day adds nothing', r2.out.data.length === r1.out.data.length, r2.out.data.length + ' vs ' + r1.out.data.length);
  ok2('snapshot: second run reported as no-change, not as a failure', r2.health[5] === 'no-change', r2.health[5]);
  const day1 = JSON.stringify(r1.out.data.slice(1));
  const r3 = runSnapshot(load('base'), '2026-12-22T21:30:00Z', r1.out);
  ok2('snapshot: next day adds a new day and keeps the old one unchanged', r3.out.data.filter((r) => r[0] === '2026-12-22').length === 9 && JSON.stringify(r3.out.data.filter((r) => r[0] === '2026-12-21')) === day1);
  const rm = runSnapshot(load('edge-missing-values'), '2026-12-21T21:30:00Z');
  const mrows = rm.out.data.slice(1), mt = mrows.find((r) => r[2] === 'TOTAL');
  ok2('snapshot: missing values stay empty (never 0) and are marked missing', mrows.filter((r) => r[5] === 'missing').every((r) => r[4] === '') && mrows.filter((r) => r[5] === 'missing').length === 2);
  ok2('snapshot: total with missing parts is marked partial', mt[5] === 'partial (2 missing)' && rm.health[5] === 'partial', mt[5] + ' / ' + rm.health[5]);
  const rm2 = runSnapshot(load('edge-missing-values'), '2026-12-21T21:50:00Z', rm.out);
  ok2('snapshot: a partial day stays partial when run again the same day', rm2.health[5] === 'partial' && /partial \(2 missing\)/.test(rm2.health[6]) && rm2.out.data.length === rm.out.data.length, rm2.health[5] + ' / ' + rm2.health[6]);
  const bm = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'baseline', 'edge-missing-values.json'), 'utf8')).worth.data[0];
  ok2('snapshot vs app with missing values: same total, both marked partial with the same count', Math.abs(mt[4] - bm.total) < 0.01 && bm.complete === false && mt[5] === 'partial (' + bm.missing.length + ' missing)', 'snapshot ' + mt[4] + ' ' + mt[5] + ' / app ' + bm.total + ' missing ' + bm.missing.length);
  const re = runSnapshot(load('edge-empty'), '2026-12-21T21:30:00Z');
  const et = re.out.data.slice(1);
  ok2('snapshot: empty sheet → bank missing, total empty (not ₪0)', et.length === 2 && et[0][5] === 'missing' && et[1][4] === '' , JSON.stringify(et.map((r) => [r[2], r[4], r[5]])));
  const rz = runSnapshot(load('edge-zero-balance'), '2026-12-21T21:30:00Z');
  ok2('snapshot: a real ₪0 balance is kept as 0 and verified', rz.out.data.find((r) => r[2] === 'Bank balance')[4] === 0 && rz.out.data.find((r) => r[2] === 'Bank balance')[5] === 'verified');
  console.log('\n' + res.join('\n') + '\n' + (f2 ? f2 + ' SNAPSHOT TESTS FAILED' : 'SNAPSHOT TESTS PASSED (' + res.length + ')'));
  if (f2) process.exitCode = 1;
}

// ---------- SMS log (apps-script/sms-log.gs): made-up texts in the real formats ----------
{
  const { loadSmsLog } = await import('./lib/smslog.mjs'); const S = loadSmsLog();
  const res = []; let f3 = 0; const ok3 = (n, p, i = '') => { res.push((p ? 'PASS ' : 'FAIL ') + n + (i ? '  — ' + i : '')); if (!p) f3++; };
  const sms = (card, d, amt, cur, m, long) => 'שלום, בכרטיסך ' + (long ? 'המסתיים ב- ' + card + ',' : card) + ' אושרה עסקה ב-' + d + ' בסך ' + amt + ' ' + cur + ' ב' + m + '. למידע נוסף באפליקציה ובאתר: https://example.test/x. לשירותך, ישראכרט';
  const hist = [{ row: 10, v: ['2026-11-01', 'Falafel Demo (פלאפל דמו)', '', '30', 'Food & Drinks', 'Isracard SMS', '9999', ''] }];
  const ts = (s) => new Date(s);
  const rows = [
    { i: 2, ts: ts('2026-12-01T12:00:00'), text: sms('1234', '01/12', '45.00', 'ש"ח', 'פלאפל דמו בע"מ', true) },        // long wording, unknown merchant
    { i: 3, ts: ts('2026-12-01T12:00:05'), text: 'Apple Pay | ישראכרט ₪45.00 | Falafel Demo Ltd | Demo Card' },             // its Apple Pay twin
    { i: 4, ts: ts('2026-12-02T09:00:00'), text: 'Apple Pay ישראכרט | 61.19 | WL *STEAM PURCHASE | Demo Card' },           // old Apple Pay format
    { i: 5, ts: ts('2026-12-02T09:00:09'), text: sms('1234', '02/12', '61.19', 'ILS', 'WL *STEAM PURCHASE - UNITED STATES') }, // its SMS twin: fills the card
    { i: 6, ts: ts('2026-12-03T10:00:00'), text: sms('1234', '03/12', '7.00', 'USD', 'ANTHROPIC - UNITED STATES') },          // dollars
    { i: 7, ts: ts('2026-12-04T10:00:00'), text: sms('1234', '04/12', '20.00', 'ש"ח', 'חניון דמו') },
    { i: 8, ts: ts('2026-12-04T11:00:00'), text: sms('1234', '04/12', '20.00', 'ש"ח', 'חניון דמו') },                       // a real second charge, same amount
    { i: 9, ts: ts('2026-12-05T08:00:00'), text: 'היי, הסכום החודשי לחיוב ב- 02/01, בכרטיס שלך המסתיים ב- 1234, הוא 999.00 ש"ח.' },
    { i: 10, ts: ts('2026-12-05T08:01:00'), text: 'היי, הטבה חדשה! להסרה השיבו הסר https://f.example.test' },
    { i: 11, ts: ts('2026-12-05T08:02:00'), text: 'Apple Pay | ישראכרט | | |' },
    { i: 12, ts: ts('2026-12-05T08:03:00'), text: 'שלום, עסקה בכרטיסך בוטלה וזיכוי של 50 ש"ח יופיע בחיוב הבא' },             // unknown wording
    { i: 13, ts: ts('2026-12-06T08:00:00'), text: sms('1234', '06/12', '80.00', 'EUR', 'HOTEL DEMO - FRANCE') },               // euros: no rate
    { i: 14, ts: ts('2026-12-04T12:00:00'), text: 'Apple Pay | ישראכרט ₪20.00 | Parking Demo | Demo Card' },                  // 2 open candidates → ambiguous
  ];
  const plan = S.smsPlan_(rows, hist.map((h) => ({ row: h.row, v: h.v.slice() })), { usd: 3.5, paired: [], nextRow: 11 });
  const mk = Object.fromEntries(plan.marks.map((m) => [m.i, m.text])), W = plan.writes;
  ok3('sms: purchase SMS (long wording) is logged with date, amount and card', W[0] && W[0].values[0] === '2026-12-01' && W[0].values[3] === 45 && W[0].values[6] === "'1234", JSON.stringify(W[0] && W[0].values));
  ok3('sms: category and clean name come from your own history', W[0].values[1] === 'Falafel Demo (פלאפל דמו)' && W[0].values[4] === 'Food & Drinks', W[0].values[1] + ' / ' + W[0].values[4]);
  ok3('sms: the Apple Pay twin is a duplicate, not a second purchase', /duplicate of row 11/.test(mk[3] || ''), mk[3]);
  ok3('sms: old Apple Pay format is read; its later SMS twin fills in the card', W[1] && W[1].values[5] === 'Apple Pay' && /duplicate of row 12/.test(mk[5] || '') && plan.cards.some((c) => c.row === 12 && c.card === "'1234"));
  ok3('sms: dollars converted at the sheet rate, original amount kept and flagged', W[2] && W[2].values[3] === 24.5 && W[2].values[2] === '7.00 $' && /Check amount/.test(W[2].values[7]), JSON.stringify(W[2] && W[2].values));
  ok3('sms: two real charges with the same amount are both logged', W.filter((w) => w.values[3] === 20 && w.values[5] === 'Isracard SMS').length === 2);
  ok3('sms: card bill notice, ad and empty test are skipped with a reason', /charge-date/.test(mk[9]) && /marketing/.test(mk[10]) && /test/.test(mk[11]));
  ok3('sms: unknown wording and euros are left for the nightly review (never guessed)', !mk[12] && !mk[13]);
  ok3('sms: ambiguous duplicate (2 possible twins) is logged and flagged, never dropped', W.some((w) => w.values[5] === 'Apple Pay' && w.values[3] === 20 && /possible duplicate/.test(w.values[7])));
  ok3('sms: unknown merchant gets "Other" + Check category', W.some((w) => w.values[1] === 'חניון דמו' && w.values[4] === 'Other' && /Check category/.test(w.values[7])));
  ok3('sms: rows are written one after another from the first empty row', W.map((w) => w.row).join() === Array.from({ length: W.length }, (_, k) => 11 + k).join());
  const p2 = S.smsPlan_([{ i: 2, ts: new Date('2026-12-21T10:00:00'), text: sms('1234', '21/12', '50.00', 'ש"ח', 'מקום דמו') }],
    [{ row: 5, v: ['2026-12-21', 'Place Demo', '', '50', 'Other', 'Apple Pay + Isracard SMS', '1234', ''] }], { usd: 3.5, paired: [], nextRow: 6 });
  ok3('sms: a row already merged from both sources is never the twin of a new SMS', p2.writes.length === 1);
  const tx = [['2026-12-20', 'New', '', '10', 'Other', 'Isracard SMS', '1234', ''], ['2026-09-01', 'Old', '', '10', 'Shopping', 'Isracard SMS', '1234', ''],
    ['2026-08-01', 'Old check', '', '10', 'Shopping', 'Told Claude', '', 'Check: possible duplicate'], ['2026-12-01', 'Refund', '', '-50', 'Shopping', 'Isracard SMS', '1234', ''],
    ['2026-12-19', 'Confirmed', '', '999', 'Other', 'Isracard SMS', '1234', 'OK'], ['2026-07-01', 'No cat', '', '5', '', 'Bank', '', '']].map((v, k) => ({ row: k + 2, v }));
  const Q = S.reviewQueue_(tx, [['Timestamp', 'sms', 'Processed'], ['x', 'a done one', 'done'], ['y', 'an open one', '']], '2026-12-21');
  const names = Q.map((r) => r[3] || r[0] + ' ' + r[1]);
  ok3('review queue: recent rows, old flagged rows, refunds, missing category and unprocessed SMS are in; old normal and OK rows are out', names.join() === 'New,Old check,Refund,No cat,SMS inbox 3', names.join());
  console.log('\n' + res.join('\n') + '\n' + (f3 ? f3 + ' SMS TESTS FAILED' : 'SMS TESTS PASSED (' + res.length + ')'));
  if (f3) process.exitCode = 1;
}

// ---------- SMS log end to end with a fake Google Sheets: crashes at every step, reruns, overlapping runs ----------
{
  const { makeEnv } = await import('./lib/gasfake.mjs');
  const res = []; let f4 = 0; const ok4 = (n, p, i = '') => { res.push((p ? 'PASS ' : 'FAIL ') + n + (i ? '  — ' + i : '')); if (!p) f4++; };
  const sms = (d, amt, m) => 'שלום, בכרטיסך 1234 אושרה עסקה ב-' + d + ' בסך ' + amt + ' ש"ח ב' + m + '. למידע נוסף באפליקציה ובאתר: https://example.test/x. לשירותך, ישראכרט';
  const base = () => ({
    'SMS inbox': [['Timestamp', 'sms', 'Processed'],
      ['2026-12-01T12:00:00', sms('01/12', '45.00', 'פלאפל דמו'), ''],
      ['2026-12-01T12:00:05', 'Apple Pay | ישראכרט ₪45.00 | Falafel Demo | Demo Card', ''],
      ['2026-12-02T09:00:00', sms('02/12', '30.00', 'קפה דמו'), ''],
      ['2026-12-02T09:30:00', sms('02/12', '30.00', 'קפה דמו'), ''],                  // a second, real identical purchase
      ['2026-12-03T08:00:00', sms('03/12', '12.00', 'חניון דמו'), ''],
      ['2026-12-03T08:00:00', sms('03/12', '12.00', 'חניון דמו'), '']],                 // the same message delivered twice
    Transactions: [['Date', 'Merchant', 'What', 'Amount (₪)', 'Category', 'Source', 'Card', 'Flag', 'Month', 'Ref', 'Source id']],
    'Live prices': [['USD/ILS now', 3.5]],
    Health: [['Key'], ['quick_log', 'SMS log', '', '', '', '', '', '1', '']],
  });
  const run = (sheets, o = {}) => { const e = makeEnv({ sheets, ...o }); e.load('sms-log.gs'); try { e.ctx.smsLog(); return { ok: true, e }; } catch (err) { return { ok: false, err: String(err.message || err), e }; } };
  const tx = (s) => s.Transactions.slice(1).filter((r) => r[0]).map((r) => [r[0], r[3], r[5], r[10]].join('|')).sort();
  const clean = base(); run(clean); const want = tx(clean);
  ok4('sms e2e: clean run logs 4 rows (twin skipped, 2 real identical purchases kept, double delivery skipped)', want.length === 4 && clean.Transactions.slice(1).every((r) => /^m[0-9a-f]{12}$/.test(r[10])), want.join(' ; '));
  ok4('sms e2e: double delivery of the same message is skipped, not logged twice', /same message as inbox row 6/.test(clean['SMS inbox'][6][2]), clean['SMS inbox'][6][2]);
  const again = JSON.parse(JSON.stringify(clean)); run(again);
  ok4('sms e2e: running again changes no transaction or inbox row', JSON.stringify([again.Transactions, again['SMS inbox']]) === JSON.stringify([clean.Transactions, clean['SMS inbox']]) && again.Health[1][5] === 'no-change');
  const total = run(base(), {}).e.writes(); let worst = '';
  for (let k = 0; k < total; k++) {                                       // stop the run after every possible write, then rerun
    const s = base(); const r1 = run(s, { failAfterWrites: k }); const r2 = run(s);
    const got = tx(s);
    if (r1.ok || !r2.ok || JSON.stringify(got) !== JSON.stringify(want) || s['SMS inbox'].slice(1).some((r) => /^pending|^$/.test(String(r[2])))) { worst = 'stop after write ' + k + ': ' + got.join(' ; '); break; }
  }
  ok4('sms e2e: a run stopped at any of its ' + total + ' writes, then rerun, gives exactly the clean result (no duplicates, nothing lost)', !worst, worst);
  const busy = base(); run(busy, { lockFree: false });
  ok4('sms e2e: while another run holds the lock, a second run writes nothing', busy.Transactions.length === 1 && busy['SMS inbox'].slice(1).every((r) => r[2] === ''));
  const half = base(); run(half, { failAfterWrites: 4 }); const h2 = JSON.parse(JSON.stringify(half)); run(half); run(h2);
  ok4('sms e2e: two reruns after a crash agree with each other', JSON.stringify(tx(half)) === JSON.stringify(tx(h2)) && JSON.stringify(tx(half)) === JSON.stringify(want));
  { const e2 = makeEnv({ sheets: {} }); e2.load('sms-log.gs'); const D = (s) => s;
    const raw = [[new Date('2026-12-01'), ' Demo Cafe ', '', 30, 'food & drinks', 'Isracard SMS', 1234, '', '', 'r1', ''],
      [new Date('2026-12-02'), 'Demo Shop', '', 'abc', 'Shopping', 'Told Claude', "'1234", '', '', 'r1', ''],
      ['5/12', 'Demo', '', 12, 'Snacks', 'Told Claude', '', '', '', '', ''],
      [new Date('2026-12-03'), 'Hidden', '', 'x', 'Nope', 'Isracard SMS', 'Not mine', '', '', '', ''],
      [new Date('2026-12-04'), 'Confirmed', '', 99, 'Weird', 'Isracard SMS', '1234', 'OK', '', '', '']];
    const disp = raw.map((r) => r.map((x) => (x instanceof Date ? x.toISOString().slice(0, 10) : String(x).replace(/^'/, ''))));
    const L = e2.ctx.lintRows_(raw, disp), fx = L.fixes.map((f) => f.row + ':' + f.col + '=' + f.value).join(), is = L.issues.map((x) => x.row + ':' + x.why).join(' | ');
    ok4('data check: only plain formatting is fixed (category case, extra spaces, card digits as text)', fx === "2:5=Food & Drinks,2:2=Demo Cafe,2:7='1234", fx);
    ok4('data check: bad amount, bad date, unknown category and a repeated Ref are flagged, amount never changed', /^3:same Ref as row 2; amount is not a number \| 4:category "Snacks" not in the list; date is not a date$/.test(is), is);
    ok4('data check: "Not mine" and OK rows are left alone', !/^5:|^6:/m.test(is.replace(/ \| /g, '\n')) && !L.fixes.some((f) => f.row > 4)); }
  console.log('\n' + res.join('\n') + '\n' + (f4 ? f4 + ' SMS E2E TESTS FAILED' : 'SMS E2E TESTS PASSED (' + res.length + ')'));
  if (f4) process.exitCode = 1;
}

// ---------- backups (apps-script/backup.gs): retention 14 daily / 8 weekly / 12 monthly, only its own files ----------
{
  const { makeEnv } = await import('./lib/gasfake.mjs');
  const res = []; let f5 = 0; const ok5 = (n, p, i = '') => { res.push((p ? 'PASS ' : 'FAIL ') + n + (i ? '  — ' + i : '')); if (!p) f5++; };
  const iso = (t) => new Date(t).toISOString().slice(0, 10);
  // a year of nightly backups, retention applied each night like the real trigger
  const e = makeEnv({ sheets: {} }); e.load('backup.gs');
  let have = []; const start = Date.UTC(2026, 0, 1);
  for (let k = 0; k < 400; k++) { const d = iso(start + k * 864e5); have.push(d); const drop = e.ctx.bkExpired_(have, d); have = have.filter((x) => !drop.includes(x)); }
  const last = have.slice().sort().reverse(), today = last[0];
  const daily = last.slice(0, 14), months = new Set(last.map((d) => d.slice(0, 7)));
  ok5('backup: after a year, the last 14 days are all kept', daily.length === 14 && (Date.parse(daily[0]) - Date.parse(daily[13])) / 864e5 === 13);
  ok5('backup: one copy for each of the last 12 months is kept', months.size >= 12, months.size + ' months');
  ok5('backup: total copies stay small (≤ 34)', have.length <= 34, have.length + ' copies');
  ok5('backup: never drops today or a future date', !e.ctx.bkExpired_([today, '2099-01-01'], today).length);
  // marker rule with a fake Drive: a same-named file without the marker is never trashed
  const files = []; let props = {};
  const mk = (name, desc) => { const f = { name, desc, trashed: false, isTrashed: () => f.trashed, getMimeType: () => 'application/vnd.google-apps.spreadsheet', getName: () => f.name, getDescription: () => f.desc, setDescription: (x) => { f.desc = x; }, setTrashed: (x) => { f.trashed = x; }, getId: () => 'id-' + name,
    makeCopy: (n) => { const c = mk(n, ''); return c; } }; files.push(f); return f; };
  for (let k = 0; k < 40; k++) mk('Money Tracker backup ' + iso(Date.UTC(2026, 10, 1) + k * 864e5), 'arnak-backup v1');
  mk('Money Tracker backup 2026-11-02', 'my own copy');                      // made by the owner, same name pattern, no marker
  const folder = { getId: () => 'F', isTrashed: () => false, getFiles: () => { const l = files.filter((f) => !f.trashed); let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; } };
  const env = makeEnv({ sheets: { Health: [['Key']] }, now: '2026-12-21T01:40:00Z' });
  Object.assign(env.ctx, { MimeType: { GOOGLE_FORMS: 'application/vnd.google-apps.form' }, PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
    DriveApp: { getFolderById: () => folder, getRootFolder: () => ({ getFoldersByName: () => ({ hasNext: () => true, next: () => folder }) }), getFileById: () => ({ makeCopy: (n) => mk(n, '') }) } });
  env.ss.getName = () => 'Money Tracker'; env.load('backup.gs'); env.ctx.backupDaily();
  const mine = files.find((f) => f.desc === 'my own copy');
  ok5('backup: a file not made by the backup script is never trashed', mine && !mine.trashed);
  ok5('backup: today\'s copy is made, marked, and old ones are trashed (not deleted)', files.some((f) => /2026-12-21$/.test(f.name) && f.desc === 'arnak-backup v1' && !f.trashed) && files.some((f) => f.trashed));
  const hRow = env.ss.getSheetByName('Health').getRange(1, 1, 3, 9).getDisplayValues().find((r) => r[0] === 'backup');
  ok5('backup: reports ok to the Health tab', hRow && hRow[5] === 'ok', hRow && hRow.join('|'));
  const before = files.length; env.ctx.backupDaily();
  ok5('backup: a second run the same day makes no second copy', files.length === before && env.ss.getSheetByName('Health').getRange(1, 1, 3, 9).getDisplayValues().find((r) => r[0] === 'backup')[5] === 'no-change');
  { const e3 = makeEnv({ sheets: {} }); e3.load('backup.gs');
    const book = (cells) => ({ getSheets: () => Object.keys(cells).map((n) => sh(n, cells[n])), getSheetByName: (n) => (cells[n] ? sh(n, cells[n]) : null) });
    const sh = (n, c) => ({ getName: () => n, getDataRange: () => ({ getValues: () => c.v, getFormulas: () => c.f }) });
    const base = () => ({ Tx: { v: [['Date', 'Amount'], [new Date('2026-12-01'), 30], [new Date('2026-12-02'), 12]], f: [['', ''], ['', ''], ['', '']] },
      Live: { v: [['Price', 3.87]], f: [['', '=GOOGLEFINANCE("LMGN")']] } });
    const same = e3.ctx.bkCompare_(book(base()), book(base()));
    const live = base(); live.Live.v[0][1] = 4.12;                          // a live price moved: must not count
    const vchg = base(); vchg.Tx.v[2][1] = 13;
    const fchg = base(); fchg.Live.f[0][1] = '=GOOGLEFINANCE("SPY")';
    const miss = base(); delete miss.Live;
    const r1 = e3.ctx.bkCompare_(book(base()), book(live)), r2 = e3.ctx.bkCompare_(book(base()), book(vchg)), r3 = e3.ctx.bkCompare_(book(base()), book(fchg)), r4 = e3.ctx.bkCompare_(book(base()), book(miss));
    ok5('restore check: an identical copy passes (7 stored values + 1 formula compared)', same.diffs === 0 && same.values === 7 && same.formulas === 1, JSON.stringify(same));
    ok5('restore check: a live formula result that moved is not a difference', r1.diffs === 0);
    ok5('restore check: a changed stored value, a changed formula and a missing tab are caught', r2.diffs === 1 && /Tx R3C2/.test(r2.first) && r3.diffs === 1 && /formula/.test(r3.first) && r4.diffs === 1 && /missing/.test(r4.first)); }
  { const e6 = makeEnv({ sheets: {} }); e6.load('backup.gs'); const F = '=QUERY(GOOGLEFINANCE(A1,"price",DATE(2024,1,1),TODAY()),"select Col1")';
    const sh = (c) => ({ getName: () => 'Chart', getDataRange: () => ({ getValues: () => c.v, getFormulas: () => c.f }) }), book = (c) => ({ getSheets: () => [sh(c)], getSheetByName: () => sh(c) });
    const mk = (loaded, note) => ({ v: [['ZCBR', '', 'note'], ['d1', loaded ? 5 : '', note], [loaded ? 'd2' : '', loaded ? 6 : '', '']], f: [['', '', ''], [F, '', ''], ['', '', '']] });
    ok5('restore check: a price history still loading in one copy is not a difference', e6.ctx.bkCompare_(book(mk(true, 'x')), book(mk(false, 'x'))).diffs === 0);
    ok5('restore check: a stored value beside a price history is still compared', e6.ctx.bkCompare_(book(mk(true, 'x')), book(mk(false, 'y'))).diffs === 1); }
  { // form copies: tracked by file id in their marker, trashed only when their own backup is gone
    const e4 = makeEnv({ sheets: {} }); e4.load('backup.gs'); const P = e4.ctx.bkFormPlan_;
    const id = (n) => 'x'.repeat(20) + n, M = (n) => 'arnak-backup-form v1 of ' + id(n);
    const forms = [{ id: id('F1'), desc: M('B1') }, { id: id('F2'), desc: M('B2') }, { id: id('F3'), desc: M('T1') }, { id: id('ORIG'), desc: M('B9') },
      { id: id('F5'), desc: 'arnak-backup-form v1' }, { id: id('F6'), desc: '' }, { id: id('F7'), desc: 'Form copy of backup ' + id('B9') }];
    const plan = P(forms, [id('B2'), id('T1')], id('ORIG'));
    ok5('form copies: only the copy whose backup expired is trashed; copies of live backups and of the restore test stay', plan.length === 1 && plan[0] === id('F1'), plan.join(','));
    ok5('form copies: the original form is never trashed, even if it carried a marker', !plan.includes(id('ORIG')));
    ok5('form copies: unmarked files, the old marker without an id, and name look-alikes are never trashed', ![5, 6, 7].some((k) => plan.includes(id('F' + k))));
    ok5('form copies: if the folder listing shows no live backup, nothing is trashed', P(forms, [], id('ORIG')).length === 0);
    // a year of nightly runs on a fake Drive: each backup brings a form copy; cleanup must never trash a spreadsheet itself
    const all = []; let n = 0;
    const mkf = (name, desc, mime) => { const f = { id: id('N' + (n++)), name, desc, mime, trashed: false, isTrashed: () => f.trashed, getMimeType: () => f.mime, getName: () => f.name,
      getDescription: () => f.desc, setDescription: (x) => { f.desc = x; }, setTrashed: (x) => { f.trashed = x; }, getId: () => f.id, moveTo() {}, setName: (x) => { f.name = x; } }; all.push(f); return f; };
    const orig = mkf('Original form', '', 'application/vnd.google-apps.form');   // lives outside the folder in real life; here inside, worst case
    const fld = { getId: () => 'F', isTrashed: () => false, getFiles: () => { const l = all.slice(); let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; } };
    let day = Date.UTC(2026, 0, 1), spreadTrashedBySweep = 0, activeLost = 0;
    const e5 = makeEnv({ sheets: { Health: [['Key']] } }); e5.ss.getName = () => 'Money Tracker';
    e5.ss.getFormUrl = () => 'https://docs.google.com/forms/d/' + orig.id + '/edit';
    Object.assign(e5.ctx, { MimeType: { GOOGLE_FORMS: 'application/vnd.google-apps.form' },
      PropertiesService: { getScriptProperties: () => ({ getProperty: () => 'F', setProperty() {} }) },
      DriveApp: { getFolderById: () => fld, getFileById: (fid) => fid === 'SHEET' ? { makeCopy: (nm) => { const c = mkf(nm, '', 'application/vnd.google-apps.spreadsheet');
        c.form = mkf('Copy of Untitled form', '', 'application/vnd.google-apps.form'); return c; } } : all.find((f) => f.id === fid) } });
    e5.ss.getId = () => 'SHEET';
    e5.ctx.SpreadsheetApp.openById = (sid) => ({ getFormUrl: () => 'https://docs.google.com/forms/d/' + all.find((f) => f.id === sid).form.id + '/edit' });
    e5.load('backup.gs');
    for (let k = 0; k < 365; k++, day += 864e5) {
      e5.ctx.Utilities.formatDate = () => iso(day) + ' 03:40';
      const live = all.filter((f) => f.desc === 'arnak-backup v1' && !f.trashed).map((f) => f.id);
      const keep = new Set(e5.ctx.bkList_(fld).filter((b) => !e5.ctx.bkExpired_(e5.ctx.bkList_(fld).map((x) => x.date).concat(iso(day)), iso(day)).includes(b.date)).map((b) => b.file.id));
      const sheetsBefore = all.filter((f) => f.mime.endsWith('spreadsheet') && f.trashed).length;
      e5.ctx.bkSweepForms_(e5.ss, fld);
      spreadTrashedBySweep += all.filter((f) => f.mime.endsWith('spreadsheet') && f.trashed).length - sheetsBefore;
      e5.ctx.backupDaily();
      activeLost += [...keep].filter((i) => all.find((f) => f.id === i).trashed).length;
    }
    const liveB = new Set(all.filter((f) => f.desc === 'arnak-backup v1' && !f.trashed).map((f) => f.id));
    const liveF = all.filter((f) => f.mime.endsWith('form') && !f.trashed && f !== orig);
    ok5('form copies: after a year, every remaining form copy belongs to a live backup, and each live backup still has its form', liveF.length === liveB.size && liveF.every((f) => liveB.has(f.desc.split(' of ')[1])), liveF.length + ' forms / ' + liveB.size + ' backups');
    ok5('form copies: cleanup never trashed a spreadsheet, and no backup still within retention was ever trashed', spreadTrashedBySweep === 0 && activeLost === 0);
    ok5('form copies: the original form is still there, and old copies went to the trash (not deleted)', !orig.trashed && all.filter((f) => f.mime.endsWith('form') && f.trashed).length > 300 && all.length === n);
  }
  console.log('\n' + res.join('\n') + '\n' + (f5 ? f5 + ' BACKUP TESTS FAILED' : 'BACKUP TESTS PASSED (' + res.length + ')'));
  if (f5) process.exitCode = 1;
}

if (!process.argv.includes('--core')) {
  { const { run } = await import('./statements.mjs'); await run(); }
  await import('./holdings.mjs');
  await import('./fixes.mjs');
  await import('./performance.mjs');
  await import('./alerts.mjs');
  await import('./accuracy.mjs');
  await import('./scale.mjs');
}
