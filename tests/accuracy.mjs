// The figures and small behaviours fixed in 2026.12.4, on the real pages with invented data.
//   node tests/accuracy.mjs [app folder]     about a minute. Can run beside the other separate test files.
import fs from 'node:fs'; import path from 'node:path'; import { build, ROOT } from './lib/build.mjs'; import { chromium, openPage } from './lib/browser.mjs'; import { months } from './lib/accuracyfix.mjs'; import { alertFix } from './lib/alertfix.mjs'; import { install } from './lib/motion.mjs';
const APP = process.argv[2] && !process.argv[2].startsWith('-') ? path.resolve(process.argv[2]) : path.join(ROOT, 'app'), b = await chromium.launch();
let n = 0, bad = 0, id = 0; const ok = (name, pass, info = '') => { n++; if (!pass) { bad++; console.log('FAIL ' + name + '  — ' + (typeof info === 'string' ? info : JSON.stringify(info))); } else console.log('PASS ' + name); };
const open = async (data, o = {}) => { const { page: p, ctx: c, errors } = await openPage(b, build(APP, 'base', 'ac' + process.pid + '-' + id++, data), o); p.setDefaultTimeout(20000); return { p, c, errors }; };
const one = (p, k) => p.evaluate((x) => dash.data(x).data, k), text = (p, s) => p.evaluate((q) => ((document.querySelector(q) || {}).innerText || '').replace(/[\u2066-\u2069\u200e\u200f]/g, '').replace(/\s+/g, ' '), s), wait = (p, ms) => p.waitForTimeout(ms);
const at = async (p, iso) => { await p.clock.setFixedTime(new Date(iso)); await p.evaluate(() => dash.setParams({})); await wait(p, 300); };
const pick = async (p, m) => { await p.evaluate((x) => { const s = document.querySelector('[data-draw="month_pick"],#month-pick'); if (s) { s.value = x; s.dispatchEvent(new Event('change')); } }, m); await wait(p, 300); };
const T = {
  async months() {
    for (const phone of [false, true]) {
      const { p, c, errors } = await open(months(), { phone }), N = (phone ? 'phone' : 'desktop') + ' months: ', r = (await one(p, 'month_cmp'))[0], cash = await one(p, 'cash'), sum = (await one(p, 'cash_sum'))[0], t = await text(p, phone ? '#summary .m3' : '#summary');
      /* by hand: up to 21/11 = 100 + 200 + 1,000 rent = 1,300; December = 150 + 90 + 1,000 = 1,240; the card bill is not counted again */
      ok(N + 'a running month is compared with the same days (1,240 against 1,300)', r.expense === 1240 && r.prev_expense === 1300 && r.through_day === 21 && Math.abs(r.expense_change + 60 / 1300) < 1e-9, r); ok(N + 'income too', r.income === 6000 && r.prev_income === 5000, r);
      ok(N + 'the screen says which days', t.includes('1–21 בנובמבר'), t.slice(0, 400)); ok(N + 'the full earlier month is still whole in the chart', cash.find((x) => x.month === '2026-11').expense === 6200, cash);
      ok(N + 'months before income was recorded are unknown in the calculation', cash.filter((x) => x.month < '2026-11').every((x) => x.saving === null) && cash.find((x) => x.month === '2026-11').saving === -1200, cash.map((x) => x.saving)); ok(N + 'the total counts only known months', sum.saving === -1200 + 4760 && sum.months === 2, sum);
      if (!phone) { const bars = await p.evaluate(() => [...document.querySelectorAll('[data-draw="cash_chart"] svg g')].map((g) => g.querySelectorAll('rect').length)); ok(N + 'purchases without income: a bar; a month without any record: none', bars.length === 12 && bars.slice(0, 7).every((k) => k === 1) && bars.slice(7).every((k) => k === 2), bars); const m = await p.evaluate(() => [...document.querySelectorAll('[data-draw="cash_chart"] svg g')].map((g) => [g.querySelectorAll('.no-inc').length, (g.querySelectorAll('rect')[1] || { getAttribute() {} }).getAttribute('fill')])); ok(N + 'those three are red, with a dot, and the reason is written under the chart', m.slice(7, 10).every((k) => k[0] === 1 && k[1] === '#7A2E2E') && m.slice(10).every((k) => !k[0]) && t.includes('ההפסד הוא כל ההוצאות של החודש'), m); }
      else {
        const l = await p.evaluate(() => [...document.querySelectorAll('#summary .m3-bars i')].map((i) => [i.style.height === '3px', i.className, i.style.background])); ok(N + 'months without any record are grey stubs; purchases without income are a red bar with the reason', l.slice(0, 7).every((k) => k[0] && !k[1]) && l.slice(7, 10).every((k) => !k[0] && k[1] === 'no-inc' && /255, 107, 107/.test(k[2])) && l.slice(10).every((k) => !k[1]) && t.includes('ההפסד הוא כל ההוצאות של החודש'), l);
        await p.locator('#summary .m3-row', { hasText: 'הוצאות' }).first().click(); await wait(p, 450); const s = await text(p, '.m3-sheet.open .bd'); ok(N + 'the list behind spending adds up to the same figure, with the bank apart', s.includes('₪1,240') && s.includes('ישר מהבנק') && s.includes('שכר דירה') && !s.includes('ישראכרט'), s); await p.locator('.m3-sheet .x').click(); await wait(p, 400);
        await p.evaluate(() => document.querySelector('#nav-bank').click()); await wait(p, 400); const k = await text(p, '#bank .m3'); ok(N + '"by card" is only the cards (240), not the rent', /יצא בכרטיסים ₪240(?!\d)/.test(k), k.slice(0, 300));
        const h = await p.evaluate(() => window.m3AskHello().innerText); ok(N + 'the assistant opening line does not call bank payments "by card"', h.includes('₪1,240') && !h.includes('בכרטיסים'), h);
      }
      await at(p, '2026-12-31T10:00:00+02:00'); const e = (await one(p, 'month_cmp'))[0]; ok(N + 'on the last day the whole month before is used', e.through_day === null && e.prev_expense === 6200, e);
      await at(p, '2026-12-01T10:00:00+02:00'); const f = (await one(p, 'month_cmp'))[0]; ok(N + 'on the first day, only the first', f.through_day === 1 && f.prev_expense === 1000, f); ok(N + 'no errors', !errors.length, errors); await c.close();
    }
  },
  async unknown() {
    for (const phone of [false, true]) {
      const N = (phone ? 'phone' : 'desktop') + ' unknown: '; let x = await open(months({ noIncome: true }), { phone }), t = await text(x.p, phone ? '#summary .m3' : '#summary'); const r = (await one(x.p, 'month_cmp'))[0];
      ok(N + 'no income recorded at all: a loss of the whole spending, and it says why; the income itself stays a dash', r.net === null && r.income_change === null && t.includes('ההפסד הוא כל ההוצאות של החודש') && /הכנסות —/.test(t) && /[-−]₪1,240/.test(t) && !/null|NaN/.test(t), t.slice(0, 500)); ok(N + 'no errors', !x.errors.length, x.errors); await x.c.close();
      x = await open(months({ noBalance: true }), { phone }); t = await text(x.p, phone ? '#summary .m3' : '#summary'); ok(N + 'a missing bank balance is never ₪0', !/עו״ש ₪0/.test(t) && (!phone || /עו״ש —/.test(t)), t.slice(0, 300));
      if (phone) { ok(N + 'and the total says what is missing', t.includes('חלקי') && t.includes('עו״ש'), t.slice(0, 200)); await x.p.evaluate(() => document.querySelector('#nav-bank').click()); await wait(x.p, 400); const k = await text(x.p, '#bank .m3'); ok(N + 'the bank page still opens, with a dash', /יתרה בחשבון —/.test(k) && k.includes('יצא בכרטיסים'), k.slice(0, 200)); } await x.c.close();
      x = await open(months({ nothing: true }), { phone }); if (!phone) { const q = await x.p.evaluate(() => { const e = document.querySelector('[data-draw="cash_chart"]'); return { t: e.innerText, tick: e.querySelectorAll('svg text').length }; }); ok(N + 'an empty cash chart says so and draws no axis', q.t.includes('אין נתוני הכנסות') && !q.tick, q); } ok(N + 'an empty sheet opens without errors', !x.errors.length, x.errors); await x.c.close();
    }
  },
  async year() {
    const { p, c } = await open(months(), { phone: true }); await p.evaluate(() => document.querySelector('#nav-year').click()); await wait(p, 400); const t = await text(p, '#year .m3'), y = (await one(p, 'year_summary'))[0]; ok('year: the label says what the average leaves out', t.includes('בלי טיולים ומנויים: ₪' + Math.round(y.avg_everyday).toLocaleString('en-US')), t.slice(0, 200)); await c.close();
  },
  async status() {
    const { p, c } = await open(months(), { phone: true }), q = await p.evaluate(() => { const e = document.createElement('div'); e.className = 'ak-status err'; e.innerHTML = '<span class="ak-dot"></span><span>לא הצלחתי לקרוא את הגיליון. הנתונים מהביקור הקודם</span><button>נסה שוב</button>'; document.body.append(e); const r = e.getBoundingClientRect(); return [r.x, r.width, r.right, r.height]; });
    ok('status: on the phone the message uses the width of the screen', q[1] > 300 && q[0] >= 0 && q[2] <= 390 && q[3] < 70, q); await c.close();
  },
  async late() {
    const pay = [['2026-12-24', 'חשבון חשמל', '₪412', 'Out', 'מייל', 'Open', ''], ['2026-12-18', 'ארנונה', '₪640', 'Out', 'מייל', 'Open', '']];
    /* the old payment was hidden, and already late, before this version */
    const { p, c, errors } = await open(alertFix('one', pay), { state: { dismissed: ['u3', 's-old'], alertsRead: ['kept~1'] } }), L = () => p.evaluate(() => ({ list: ArnakAlerts.list().map((a) => a.key + a.kind), unread: ArnakAlerts.unread().map((a) => a.key), saved: ArnakState.get('dismissed'), read: ArnakState.get('alertsRead') }));
    let q = await L(); ok('late: what was hidden when already late stays hidden', q.list.join() === 'u2info', q);
    await p.evaluate(() => { const a = ArnakAlerts.list()[0]; ArnakAlerts.read([a]); ArnakAlerts.hide(a); }); q = await L(); ok('late: hidden before its date', !q.list.length, q);
    await at(p, '2026-12-24T10:00:00+02:00'); q = await L(); ok('late: still hidden on the day itself', !q.list.length, q);
    await at(p, '2026-12-25T10:00:00+02:00'); q = await L(); ok('late: comes back once it is overdue, as new', q.list.join() === 'u2due' && q.unread.join() === 'u2', q);
    await p.evaluate(() => ArnakAlerts.read(ArnakAlerts.list())); await at(p, '2026-12-26T10:00:00+02:00'); q = await L(); ok('late: read, and not new again the day after', q.list.length === 1 && !q.unread.length, q);
    await p.evaluate(() => ArnakAlerts.hide(ArnakAlerts.list()[0])); await at(p, '2026-12-30T10:00:00+02:00'); q = await L(); ok('late: hidden again, it stays hidden', !q.list.length && !q.unread.length, q);
    ok('late: older choices are kept', q.saved.includes('u3') && q.saved.includes('s-old') && q.read.includes('kept~1'), q);
    await p.evaluate(() => ArnakAlerts.restore()); q = await L(); ok('late: "show hidden" brings both back', q.list.length === 2, q); ok('late: no errors', !errors.length, errors); await c.close();
  },
  async motion() {
    const { p, c, errors } = await open(alertFix('one')), box = (s) => p.evaluate((q) => { const w = document.querySelector(q), m = getComputedStyle(w.querySelector('.mn-sheet-panel')); return { hidden: w.hidden, closing: w.classList.contains('closing'), o: Number(m.opacity) }; }, s);
    const key = await p.evaluate(() => dash.data('holdings').data[0].key);
    await install(p); let q = await p.evaluate((k) => { mnOpen(k); const m = document.querySelector('#hsheet .mn-sheet-panel'), M = window.__motion; return [M.hold(m, 0), M.hold(m, 0.3), M.finish(m)]; }, key);
    ok('windows: the details window fades in', q[0].o < 0.01 && q[1].o > 0.02 && q[1].o < 0.98 && q[2].o === 1, q);
    /* closed, then opened again on the way out: the first moment of the way back must be the same opacity and place as the last moment of the way out */
    for (const share of [0.1, 0.25, 0.4]) { q = await p.evaluate(([k, share]) => { const w = document.getElementById('hsheet'), m = w.querySelector('.mn-sheet-panel'), M = window.__motion; w.querySelector('.mn-sheet-x').click(); const out = M.hold(m, share); mnOpen(k); const back = M.hold(m, 0), on = M.hold(m, 0.5); return { out, back, on, end: M.finish(m) }; }, [key, share]);
      ok('windows: opened again ' + share * 100 + '% of the way out, it turns around from where it is', q.out.o > 0.02 && q.out.o < 0.98 && Math.abs(q.back.o - q.out.o) < 0.02 && Math.abs(q.back.y - q.out.y) < 0.2 && Math.abs(q.back.scale - q.out.scale) < 0.002 && q.on.o > q.back.o && q.end.o === 1, q); }
    await wait(p, 400); q = await box('#hsheet'); ok('windows: and the closing that was taken back does not hide it later', !q.hidden && !q.closing && q.o === 1, q);
    await p.keyboard.press('Escape'); q = await box('#hsheet'); ok('windows: Escape closes the details at once', q.hidden && !q.closing, q); ok('windows: the page can scroll again', !(await p.evaluate(() => document.documentElement.classList.contains('mn-locked'))));
    await p.evaluate((k) => mnOpen(k), key); await wait(p, 350); await p.locator('#hsheet .mn-sheet-x').click(); await wait(p, 350); q = await box('#hsheet'); ok('windows: × closes with its motion and ends hidden', q.hidden && !q.closing, q); ok('windows: no errors', !errors.length, errors); await c.close();
    const calm = await open(alertFix('one'), { state: { calm: true } }); await calm.p.evaluate((k) => mnOpen(k), key); await calm.p.evaluate(() => document.documentElement.classList.add('mn-calm')); await calm.p.locator('#hsheet .mn-sheet-x').click(); ok('windows: with less motion it closes at once', await calm.p.evaluate(() => document.getElementById('hsheet').hidden)); await calm.c.close();
    const { make } = await import('./lib/perffixture.mjs'), w = await open(make(APP, 'ahead')); await w.p.evaluate(() => document.getElementById('nav-stocks').click()); await wait(w.p, 700);
    const chip = async () => { await w.p.locator('.px-tap').first().click(); await wait(w.p, 400); }, shut = () => w.p.evaluate(() => document.querySelector('.px-win').hidden);
    await chip(); await w.p.locator('.px-win h3').first().click(); await w.p.keyboard.press('Escape'); ok('performance window: Escape closes at once, also after a click on an empty spot', await shut()); await chip(); await w.p.keyboard.press('Escape'); ok('performance window: Escape closes with the focus inside', await shut()); await chip(); await w.p.locator('.px-win .mn-sheet-x').click(); await wait(w.p, 350); ok('performance window: × closes', await shut()); ok('performance window: no errors', !w.errors.length, w.errors); await w.c.close();
    const m = await open(alertFix('one'), { phone: true }); await m.p.evaluate(() => M3KIT.more()); await wait(m.p, 450); await m.p.keyboard.press('Escape'); ok('phone sheet: Escape closes at once', await m.p.evaluate(() => getComputedStyle(document.querySelector('.m3-sheet')).visibility === 'hidden'));
    await install(m.p); const y = await m.p.evaluate(() => { M3KIT.more(); const e = document.querySelector('.m3-sheet .pn'), M = window.__motion; return [M.hold(e, 0).y, M.hold(e, 0.3).y, M.finish(e).y]; }); ok('phone sheet: and still slides in the next time', y[0] > y[1] && y[1] > 0 && y[2] === 0, String(y)); await m.c.close();
  },
  async hover() {
    /* read from the files: every :hover rule sits inside @media (hover:hover), except the two that show something (a delete button, a hidden amount) */
    const l = []; let all = 0;
    for (const f of fs.readdirSync(APP, { recursive: true }).filter((x) => x.endsWith('.css') && !/gridstack/.test(x))) { const css = fs.readFileSync(path.join(APP, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''), up = []; let sel = ''; for (const ch of css) { if (ch === '{') { if (sel.includes(':hover') && !sel.trim().startsWith('@')) { all++; if (!up.some((u) => /hover:\s*hover/.test(u))) l.push(sel.trim()); } up.push(sel); sel = ''; } else if (ch === '}') { up.pop(); sel = ''; } else if (ch === ';') sel = ''; else sel += ch; } }
    ok('hover: only two revealing rules are left without a pointer check', all > 40 && l.length === 2 && l.every((x) => /\.wl-del|\.n:hover/.test(x)), [all, l]);
    const { p, c } = await open(alertFix('one'), { phone: true }); ok('hover: a touch phone has no hover', await p.evaluate(() => !matchMedia('(hover:hover) and (pointer:fine)').matches)); await c.close();
  },
};
for (const k of Object.keys(T).filter((x) => !process.env.ONLY || process.env.ONLY === x)) { try { await T[k](); } catch (e) { ok(k + ': ran to the end', false, e.message.slice(0, 300)); } }
await b.close(); console.log(bad ? bad + ' ACCURACY TESTS FAILED (' + (n - bad) + ' passed)' : 'ACCURACY TESTS PASSED (' + n + ')'); if (bad) process.exitCode = 1;
