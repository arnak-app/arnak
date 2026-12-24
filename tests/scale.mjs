// Owners of every size: which account is what, which cards show, and the figures on screen against totals added up while the data was invented (lib/profiles.mjs).
import './lib/words.mjs'; import path from 'node:path'; import { createRequire } from 'node:module';
import { build, ROOT } from './lib/build.mjs'; import { chromium, openPage } from './lib/browser.mjs'; import { profile, art } from './lib/profiles.mjs'; import { bench, recount } from './lib/bench.mjs';
/* node tests/scale.mjs            everything
   node tests/scale.mjs logic      the rules only (a second)
   node tests/scale.mjs screens    the real pages only
   node tests/scale.mjs time       how long 10,000, 50,000 and 100,000 purchases take, with every figure checked (not part of run.mjs). time 50000 = one size. Exit code 1 when a figure is late or wrong */
import * as PC from '../tools/profile-check.mjs';
const PART = process.argv[1].endsWith('scale.mjs') ? process.argv[2] || '' : '';
let n = 0, bad = 0; const ok = (name, v, info) => { n++; if (!v) bad++; console.log((v ? 'PASS ' : 'FAIL ') + name + (v || info == null ? '' : '  — ' + (typeof info === 'string' ? info : JSON.stringify(info)))); };
const same = (name, a, b) => ok(name, JSON.stringify(a) === JSON.stringify(b), { got: a, want: b });
const near = (a, b, e = 1) => (a == null || b == null ? a == null && b == null : Math.abs(a - b) < e);
const A = createRequire(import.meta.url)(path.join(ROOT, 'app', 'core', 'accounts.js'));

if (!PART || PART === 'logic') {
  const k = (account, type = '', me) => A.kind({ account, type }, me);
  for (const [want, rows] of Object.entries({
    main: [['Excellence · Cash', 'Cash'], ['Excellence · Fund', 'US ETF']],
    pension: [['Pension · Harel comprehensive', 'Pension fund'], ['Provident fund · Menora', 'Kupat gemel (inactive)'], ['Migdal', 'פנסיה'], ['אלטשולר', 'קופת גמל להשקעה'], ['כלל', 'קרן השתלמות'], ['הפניקס', 'ביטוח מנהלים'], ['משהו לא מוכר', '']],
    bank: [['בנק שני', 'Bank account'], ['Leumi', 'Current account'], ['חשבון משותף', 'עו״ש'], ['חשבון משותף', 'עו"ש'], ['שלושה חודשים', 'פיקדון'], ['Second bank · savings account', '']],
    invest: [['Interactive Brokers', 'Brokerage account'], ['מיטב טרייד · תיק עצמאי', 'תיק השקעות'], ['Bank · shares (DEMO)', 'Israeli stock'], ['Wallet', 'Bitcoin'], ['קרן כספית', 'קרן נאמנות']],
  })) for (const [a, t] of rows) same('account kind: ' + a + ' / ' + t, k(a, t), want);
  same('the owner\'s own decision wins over the words', k('Pension · x', 'Pension fund', { accounts: { 'Pension · x': 'invest' } }), 'invest');
  const D = A.describe([{ account: 'Pension · Harel comprehensive', type: 'Pension fund' }, { account: 'Pension · Harel supplementary', type: 'Pension fund' }, { account: 'Provident fund · Menora', type: 'Kupat gemel' }, { account: 'Study fund · career army', type: 'Keren hishtalmut' }, { account: 'Study fund · other', type: 'Keren hishtalmut' }, { account: 'Same', type: '' }, { account: 'Same', type: '' }]);
  same('two funds at one company: two keys, the second keeps its own name', [D[0].key, D[0].name, D[1].key, D[1].name], ['harel', 'הראל', 'Pension · Harel supplementary', 'Pension · Harel supplementary']);
  same('the type as written stays available', D[2].written, 'Kupat gemel');
  ok('every row has a key of its own', new Set(D.map((r) => r.key)).size === D.length); same('someone else\'s study fund isn\'t called an army fund', D[4].name, 'Study fund · other');

  const C = { cards: { '0000': { src: 'a' }, '1111': { src: 'b' }, 2222: { src: 'c' } } }, ids = (me, seen, since) => A.cards({ ...C, ...me }, seen, since).map((c) => c.id);
  same('cards: an order that names only some: the rest follow', ids({ cardOrder: ['2222'] }), ['2222', '0000', '1111'].sort((a, b) => (a === '2222' ? -1 : b === '2222' ? 1 : Object.keys(C.cards).indexOf(a) - Object.keys(C.cards).indexOf(b))));
  same('cards: an empty order shows all', ids({ cardOrder: [] }).sort(), ['0000', '1111', '2222']); same('cards: no order shows all', ids({}).sort(), ['0000', '1111', '2222']);
  same('cards: a removed card in the order is skipped', ids({ cardOrder: ['9999', '1111', '0000', '2222'] }), ['1111', '0000', '2222']);
  same('cards: numbers match text, lost zeros too', A.cards({ cardOrder: [1111, 123], cards: { 1111: {}, '0123': {} } }).map((c) => c.id), ['1111', '0123']);
  same('cards: hidden stays hidden, also when used and also as a number', ids({ hiddenCards: [1111], cardOrder: ['1111', '0000', '2222'] }, { 1111: '2026-12-01' }), ['0000', '2222']);
  same('cards: used without being in the settings: shown last, without a picture', A.cards({ ...C, cardOrder: ['0000', '1111', '2222'] }, { 3333: '2026-12-01', 4444: '2024-01-01' }, '2026-01-01').map((c) => c.id + c.src), ['0000a', '1111b', '2222c', '3333']);
  same('cards: no settings at all', A.cards(undefined, {}), []); same('card id from any cell', ['Visa 1234', 1234, 12, '0012', '', null, 'Not mine', '#1234'].map(A.card), ['1234', '1234', '0012', '0012', '', '', '', '1234']);

  for (const w of ['ישראכרט בע"מ – חיוב כרטיס', 'פרימיום אקספרס', 'מקס איט פיננסים', 'חיוב למקס', 'כאל', 'לכאל – כרטיסים', 'ויזה כאל', 'דיינרס קלאב', 'MAX IT FINANCE', 'American Express', 'VISA CAL', 'לאומי קארד', 'מאסטרקארד']) ok('card bill: ' + w, A.cardBill(w));
  /* a second account at the same broker */
  for (const [a, t, me, want] of [['Excellence 2', 'Brokerage account', { accounts: { 'Excellence 2': 'invest' } }, 'invest'], ['Excellence 2', 'Brokerage account', {}, 'invest'], ['Excellence 2', '', {}, 'invest'], ['Excellence #2 · Fund (TLX)', 'US ETF', {}, 'invest'], ['Excellence account 2 · Cash', 'Cash', {}, 'invest'], ['Excellence joint', 'Brokerage account', {}, 'invest'], ['Excellence · second account', 'Brokerage account', { accounts: { 'Excellence · second account': 'invest' } }, 'invest'], ['Excellence gemel', 'Kupat gemel', {}, 'pension'], ['Excellence 2', 'Brokerage account', { accounts: { 'Excellence 2': 'main' } }, 'main'],
    ['Excellence', 'Brokerage account', {}, 'main'], ['Excellence · Cash', 'Cash', {}, 'main'], ['Excellence · 3M (MMM)', 'US stock', {}, 'main'], ['Excellence · TLX S&P 500', 'Israeli fund', {}, 'main'], ['Excellence · Fund (TLX)', 'US ETF', { accounts: { 'Excellence · Fund (TLX)': 'invest' } }, 'main'], ['Excellence · Cash', 'Cash', { accounts: { 'Excellence · Cash': 'bank' } }, 'main'], ['Other broker', 'Brokerage account', { accounts: { 'Other broker': 'main' } }, 'invest']]) same('account at the main broker: ' + a + ' / ' + t + (me.accounts ? ', set by hand' : ''), k(a, t, me), want);
  for (const w of ['ישראכרט בע"מ – חיוב כרטיס', 'ישראכרט בע״מ', 'חיוב כרטיס ישראכרט 12/26', 'כ.א.ל.', 'כאל חיוב חודשי', 'הו"ק מקס', 'הרשאה לחיוב – מקס', 'מקס-כרטיסי אשראי בע"מ', 'מקס פיננסים', 'ויזה', 'לאומי ויזה', 'ויזה זהב 1234', 'visa 4580', 'Max', 'Express card payment', 'העברה לכאל', 'אמריקן אקספרס בע"מ', 'AMERICAN EXPRESS', 'Premium Express', 'Diners']) ok('card bill: ' + w, A.cardBill(w));
  for (const w of ['Pizza Express', 'העברה למקס כהן', 'העברה למקס', 'מקס כהן', 'הוראת קבע מקס כהן', 'Transfer to Max Cohen', 'Max Cohen', 'Express Cleaners', 'אקספרס משלוחים', 'Visa application Canada', 'אגרת ויזה לארה״ב', 'Cal Ripken', 'כאל תיירות', "Joe's Diners", 'Max Italian Food', 'מקס איטליה', 'עמלת כרטיסי אשראי', 'דמי כרטיס ישראכרט', 'ויזה כהן']) ok('money that left: ' + w, !A.cardBill(w));
  for (const w of ['העברה למיכאל לוי', 'מקסים שיפוצים', 'מקס סטוק', 'Expressive Arts', 'Maximum Fitness', 'California Dream', 'local shop', 'ועד בית', 'אליאקספרס', 'הוראת קבע ארנונה']) ok('not a card bill: ' + w, !A.cardBill(w));
  const prof = (x) => PC.assess({ ...PC.EXAMPLE, ...x }).map((r) => r[0] + ' ' + r[1]).join('\n');
  { const all = PC.EXAMPLE.pagesInUse, no = prof({ pagesInUse: all.filter((x) => x !== 'summary') }), mv = prof({ movedPages: ['summary'] });
    ok('profile check: no Summary page needs own code, and removedPages is not suggested for it', /STOP The owner has no separate Summary/.test(no) && !/would bring:[^\n]*summary/.test(no));
    ok('profile check: a removed map is still caught beside it', /would bring: globe\./.test(no));
    ok('profile check: moved content is named', /STOP Pages whose content was moved into another page: summary/.test(mv) && !/no separate Summary/.test(mv)); }
  ok('profile check: a page the owner removed stops the upgrade until it is written down', /STOP Pages.*globe/.test(prof({})) && !/Pages/.test(prof({ settings: { ...PC.EXAMPLE.settings, removedPages: ['globe'] } }))); ok('profile check: two writers on the Bank tab, an unknown card bill', /STOP More than one/.test(prof({ bankWriters: 2 })) && /STOP Card bills.*lines 2:/.test(prof({ bankLines: ['x', 'Card Co'], cardBillLines: ['Card Co'] })));
  { const E = (accounts, own = {}) => prof({ accounts, settings: { ...PC.EXAMPLE.settings, accounts: own } }), two = [{ account: 'Excellence · Cash', type: 'Cash' }, { account: 'Excellence 2', type: 'Brokerage account' }];
    ok('profile check: a second account at the main broker is named, with and without the setting', /ASK Rows that start with Excellence but[^\n]*: 2\./.test(E(two)) && /ASK Rows that start with Excellence but[^\n]*: 2\./.test(E(two, { 'Excellence 2': 'invest' })));
    ok('profile check: a main account row that names no security', /name no security: 1\./.test(E([{ account: 'Excellence', type: 'Brokerage account' }])) && !/name no security/.test(E(two))); ok('profile check: a Ledger holding moved by a setting stops', /STOP The settings key "accounts" can't move rows 1:/.test(E(two, { 'Excellence · Cash': 'invest' }))); }
  ok('profile check: prints no names or card digits', !/Second bank|Old policy|2222|1111|VISA|Rent/.test(prof({ bankLines: ['VISA CAL', 'Rent'], cardBillLines: ['Rent'] })));
  ok('a card company of the owner\'s own (cardBills)', A.cardBill('Bank Card Co', { cardBills: /card co/i })); ok('no passThrough setting: nothing passes through', !A.passes('tuition', {}) && A.passes('tuition', { passThrough: /tuition/ }));
}

const PAGES = ['summary', 'bank', 'stocks', 'year', 'subs', 'ins', 'pension'];
const go = async (page, id) => { await page.evaluate((id) => document.getElementById('nav-' + id).click(), id); await page.waitForTimeout(450); };
const one = (page, id) => page.evaluate((id) => { const d = dash.data(id); return d.data && d.data[0]; }, id);
/* long freezes, counted from the first moment */
const watch = () => { window.__long = []; new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__long.push(Math.round(e.duration)))).observe({ type: 'longtask', buffered: true }); window.__warn = []; const w = console.warn; console.warn = (...a) => { window.__warn.push(a.map((x) => (x && x.message) || String(x)).join(' ')); w(...a); }; };

async function whole(b, name, phone) {
  const T0 = name + (phone ? ' phone: ' : ' desktop: '), f = profile(name), T = f.truth, { page, ctx, errors } = await openPage(b, build(path.join(ROOT, 'app'), 'scale-' + name + (phone ? '-p' : '-d'), 'scale', f), { phone, init: watch });
  const w = await one(page, 'worth'), mc = await one(page, 'month_cmp'), P = await one(page, 'pension_sum'), y = await one(page, 'year_summary'), s = await one(page, 'subs_summary'), i = await one(page, 'ins_summary'), mix = await page.evaluate(() => dash.data('worth_mix').data.map((x) => x.value)), pf = await one(page, 'portfolio');
  ok(T0 + 'total worth', near(w.total, T.total), [w.total, T.total]); ok(T0 + 'investments, savings and bank each hold their own accounts', ['invest', 'pension', 'bank'].every((k, j) => (mix[j] === null ? k === 'invest' && T.parts[k] === 0 : near(mix[j], T.parts[k]))), [mix, T.parts]);
  ok(T0 + 'month: spending and income', near(mc.expense, T.spend) && near(mc.income, T.income), [mc, T.spend, T.income]); ok(T0 + 'year, by category too', near(y.total, T.year) && await page.evaluate((c) => dash.data('year_cats').data.every((r) => Math.abs(r.total - c[r.category]) < 1), T.byCat));
  ok(T0 + 'savings page adds up to the savings part', near(P.total, T.parts.pension) && await page.evaluate(() => dash.data('pension_rows').data.length) === T.funds); ok(T0 + 'subscriptions and insurance', near(s.per_month, T.subs) && near(i.per_month, T.premium) && i.policies === T.policies);
  ok(T0 + 'every holding is there, at today\'s dollar rate', pf.open.filter((h) => h.symbol).length === T.holdings && pf.rates.USD === 3.4);
  for (const id of PAGES) { await go(page, id); const r = await page.evaluate((id) => { const p = document.getElementById(id), t = p.innerText; return { t: t.trim().length, bad: t.match(/NaN|undefined|Infinity|Invalid Date|\bnull\b/), over: document.documentElement.scrollWidth - innerWidth, out: [...p.querySelectorAll('.m3-row,.m3-big,.m3-alloc,.m3-dots')].filter((e) => { const q = e.getBoundingClientRect(); return q.width && (q.left < -1 || q.right > innerWidth + 1) }).length }; }, id); ok(T0 + id + ' is not blank, has no broken figure and stays inside the screen', r.t > 10 && !r.bad && r.over <= 0 && !r.out, r); }
  const L = await page.evaluate(() => Math.max(0, ...window.__long)); ok(T0 + 'no freeze over 6 seconds', L < 6000, L);
  ok(T0 + 'no errors', !errors.length && !(await page.evaluate(() => window.__warn)).length, [errors.slice(0, 2), await page.evaluate(() => window.__warn.slice(0, 3))]); await ctx.close();
}

const small = (o) => ({ cards: 2, tx: 260, months: 13, holdings: 3, funds: 2, policies: 1, subs: 3, watch: 3, due: 1, salaries: 1, ...o });
const bank = async (b, label, o, tweak, opt = {}) => { const f = profile(small(o)); if (tweak) tweak(f); const r = await openPage(b, build(path.join(ROOT, 'app'), 'scale-c-' + label, 'scale', f), { phone: true, init: watch, ...opt }); await go(r.page, 'bank'); return { ...r, T: f.truth, f }; };
const tiles = (page) => page.evaluate(() => [...document.querySelectorAll('#bank .m3-card')].map((c) => ({ id: c.querySelector('.nm').textContent.slice(-4), amt: Number(c.querySelector('b').textContent.replace(/[^\d.]/g, '')), img: !!c.querySelector('img') })));
async function cards(b, k) {
  const { page, ctx, T, errors } = await bank(b, 'n' + k, { cards: k, noArt: k > 4 ? 2 : 0 }), t = await tiles(page), many = await page.locator('.m3-cards.many').count();
  same('phone, ' + k + ' cards: all of them, in the owner\'s order', t.map((x) => x.id), T.cards); ok('phone, ' + k + ' cards: every amount is right', t.every((x) => Math.abs(x.amt - T.byCard[x.id]) <= 1), [t, T.byCard]);
  ok('phone, ' + k + ' cards: ' + (k > 2 ? 'a row to swipe with a dot for each' : 'side by side, no dots'), k > 2 ? many === 1 && await page.locator('.m3-dots i').count() === k : !many && !await page.locator('.m3-dots').count()); ok('phone, ' + k + ' cards: no errors', !errors.length); await ctx.close();
}
async function broken(b) {
  const cases = [['an empty order', (f) => { f.me.cardOrder = []; }, (T) => T.cards], ['an order with some of them', (f) => { f.me.cardOrder = [f.truth.cards[2]]; }, (T) => [T.cards[2], ...T.cards.filter((c) => c !== T.cards[2])]], ['a card that was removed', (f) => { f.me.cardOrder = ['9999', ...f.truth.cards]; }, (T) => T.cards], ['numbers instead of text', (f) => { f.me.cardOrder = f.truth.cards.map(Number); for (const r of f.tabs.Transactions.slice(1)) r[6] = Number(r[6]); }, (T) => T.cards], ['a hidden card', (f) => { f.me.hiddenCards = [f.truth.cards[1]]; }, (T) => T.cards.filter((c) => c !== T.cards[1])], ['a picture that is gone', (f) => { f.me.cards[f.truth.cards[3]].src = 'gone.png'; }, (T) => T.cards]];
  await Promise.all(cases.map(async ([name, tweak, want], i) => { const { page, ctx, T, errors } = await bank(b, 'x' + i, { cards: 4 }, tweak), t = await tiles(page), w = want(T); same('cards with ' + name + ': the right ones', t.map((x) => x.id).sort(), [...w].sort()); ok('cards with ' + name + ': amounts right, nothing broke', t.every((x) => Math.abs(x.amt - T.byCard[x.id]) <= 1) && !errors.length && !(await page.evaluate(() => window.__warn)).length, [t, errors]); if (/gone/.test(name)) ok('a missing picture becomes a plain card', !t.find((x) => x.id === T.cards[3]).img); await ctx.close(); }));
}
/* a real finger: across moves the cards and not the page, up moves the page and not the cards */
async function finger(b) {
  const { page, ctx } = await bank(b, 'finger', { cards: 8 }), cdp = await ctx.newCDPSession(page), at = () => page.evaluate(() => ({ x: Math.round(document.querySelector('.m3-cards').scrollLeft), y: Math.round(scrollY), on: [...document.querySelectorAll('.m3-dots i')].findIndex((d) => d.classList.contains('on')) }));
  await page.evaluate(() => scrollTo(0, document.querySelector('.m3-cards').getBoundingClientRect().top + scrollY - 300)); await page.waitForTimeout(250);
  const box = await page.locator('.m3-cards').boundingBox(), y = box.y + 80, swipe = async (dx, dy) => { const x = dx > 0 ? 80 : 200, p = (k) => [{ x: x + dx * k, y: y + dy * k }]; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: p(0) }); for (let i = 1; i <= 12; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: p(i / 12) }); await new Promise((r) => setTimeout(r, 16)); } await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(900); };
  const a = await at(); await swipe(200, 0); const c = await at(); ok('a swipe to the right brings the next card and leaves the page still', a.on === 0 && c.on === 1 && c.x < a.x && c.y === a.y, [a, c]);
  const snap = await page.evaluate(() => { const r = document.querySelectorAll('.m3-card')[1].getBoundingClientRect(), q = document.querySelectorAll('.m3-card')[2].getBoundingClientRect(); return [innerWidth - r.right, q.right]; }); ok('it settles exactly on the card, and the next one peeks in', Math.abs(snap[0] - 16) < 2 && snap[1] > 24, snap);
  ok('the card cut by the edge is dimmed, the one in front is not', await page.evaluate(() => { const c = [...document.querySelectorAll('.m3-card')].map((x) => x.classList.contains('cut')); return !c[1] && c[0] && c[2]; }));
  await page.evaluate(() => { dash.setParams({}); }); await page.waitForTimeout(300); const r = await at(); ok('new data keeps the same card in front', r.on === 1 && Math.abs(r.x - c.x) < 3, [c, r]);
  await swipe(0, -220); const u = await at(); ok('a swipe up over the cards scrolls the page, not the cards', u.y > r.y + 100 && u.on === 1 && Math.abs(u.x - r.x) < 3, [r, u]);
  await page.evaluate(() => { const c = document.querySelector('.m3-cards'); c.style.scrollBehavior = 'auto'; c.scrollLeft = -99999; }); await page.waitForTimeout(500); ok('at the end the last dot is on', (await at()).on === 7);
  await page.locator('.m3-card').last().click(); await page.waitForTimeout(500); const id = (await tiles(page)).pop(); ok('a tap opens that card\'s purchases, with the same total', await page.evaluate((id) => { const t = document.querySelector('.m3-sheet.open').innerText; return t.includes(id.id) && t.replace(/,/g, '').includes(String(id.amt)); }, id)); await ctx.close();
}
async function desk(b) {
  const f = profile(small({ cards: 5, order: 5, banks: 2, brokers: 1, funds: 5 })); f.me.cardOrder.reverse(); f.me.hiddenCards = [f.truth.cards[0]]; const { page, ctx, errors } = await openPage(b, build(path.join(ROOT, 'app'), 'scale-desk', 'scale', f)); await go(page, 'bank');
  same('desktop: the same cards in the same order, without the hidden one', await page.evaluate(() => [...document.querySelectorAll('.cc-slot > .cc-card > .cc-face > .cc-num')].map((e) => e.textContent.slice(-4))), f.truth.cards.slice(1).reverse());
  ok('desktop: the other bank accounts stand under the balance', await page.locator('.bk-oth div').count() === 2 && await page.locator('.bk-oth').isVisible()); await go(page, 'pension'); const ks = await page.evaluate(() => [...document.querySelectorAll('#pension [data-k]')].map((e) => e.dataset.k)); ok('desktop: each fund has a place of its own', ks.length === 5 && new Set(ks).size === 5, ks); ok('desktop: no errors', !errors.length, errors); await ctx.close();
}
/* nobody's data is shown as a number, and the windows between a phone and a desktop hide nothing that matters */
async function banks(b) {
  const { page, ctx } = await openPage(b, build(path.join(ROOT, 'app'), 'scale-banks', 'scale', profile(small({ banks: 6 })))); await go(page, 'bank'); const q = () => page.evaluate(() => { const x = document.querySelector('.bk-oth'); return [x.childElementCount, x.textContent.includes('ועוד')]; }); same('six more bank accounts: three and the rest together', await q(), [4, true]); await page.locator('.bk-oth button').click(); await page.waitForTimeout(400); same('a click shows them all', await q(), [6, false]); ok('and nothing under them is cut off', await page.evaluate(() => { const c = document.querySelector('#balance'); return c.scrollHeight - c.clientHeight <= 1; })); await ctx.close();
}
/* a second account at the broker the Ledger follows: its value counts once, the main account doesn't move */
async function twin(b) {
  const R = (a, t, v) => [a, t, '', String(v), '2026-12-01', '', ''], sold = [['2025-12-04', '', 'buy', 'ZZQ', 'Old', 10, 5, 'USD', '', -50, '', '', 'verified', '', '', '9999', 'z1'], ['2025-12-05', '', 'sell', 'ZZQ', 'Old', -10, 5, 'USD', '', 50, '', '', 'verified', '', '', '9999', 'z2']];
  for (const [name, rows, accounts] of [['one line', [R('Excellence 2', 'Brokerage account', 10000)]], ['one line, set by hand', [R('Excellence 2', 'Brokerage account', 10000)], { 'Excellence 2': 'invest' }], ['the same security', [R('Excellence 2 · Fund (QAAX)', 'US ETF', 10000)]], ['a security the main account sold', [R('Excellence 2 · Old (ZZQ)', 'US stock', 10000)]], ['cash', [R('Excellence 2 · Cash', 'Cash', 10000)]], ['a setting on the main cash', [], { 'Excellence · Cash': 'invest' }]]) {
    const f = profile(small()); f.tabs.Ledger.push(...sold); f.tabs.Investments.splice(1, 0, ...rows); if (accounts) f.me.accounts = accounts;
    const { page, ctx, errors } = await openPage(b, build(path.join(ROOT, 'app'), 'scale-twin' + name.replace(/\W/g, ''), 'scale', f)), w = await one(page, 'worth'), mix = await page.evaluate(() => dash.data('worth_mix').data.map((x) => x.value)), more = rows.length ? 10000 : 0, T = f.truth;
    ok('second account, ' + name + ': total worth has it once', near(w.total, T.total + more), [w.total, T.total + more]); ok('second account, ' + name + ': the main account and its change stay as they were', near(w.excellence, T.excellence), [w.excellence, T.excellence]); ok('second account, ' + name + ': it is in investments', near(mix[0], T.parts.invest + more) && near(mix[1], T.parts.pension) && near(mix[2], T.parts.bank) && !errors.length, [mix, errors]); await ctx.close();
  }
}
/* the benchmark itself: right figures pass, a late page and a wrong figure are failures */
async function honest(b) {
  const f = profile(small({ second: true, long: true })), file = build(path.join(ROOT, 'app'), 'scale-bench', 'time', f), other = { ...f.tabs, Transactions: f.tabs.Transactions.map((r, i, a) => (i === a.length - 1 ? [...r.slice(0, 3), '₪99999', ...r.slice(4)] : r)) };
  const good = await bench(b, file, f.tabs), late = await bench(b, file, f.tabs, { limit: 1 }), wrong = await bench(b, file, other, { limit: 1500 });
  ok('benchmark: passes when every figure is right and on the screen', good.ok && good.figures > 0 && good.again > 0, good); ok('benchmark: a page that is late is reported', !late.ok && late.figures === null && /not on the screen after 1 ms/.test(late.fail.join()), late); ok('benchmark: a wrong figure is reported', !wrong.ok && /month .* recount/.test(wrong.fail.join()), wrong);
}
async function nothing(b) {
  const { page, ctx, errors } = await openPage(b, build(path.join(ROOT, 'app'), 'scale-none', 'scale', profile('minimal'))), t = (s) => page.evaluate((s) => document.querySelector(s).textContent.trim(), s);
  same('no bank data: income is unknown, not 0', [await t('[data-draw=s_inc]'), await t('[data-draw=bk_in_total]')], ['—', '—']); await go(page, 'bank'); ok('no bank data: no bank is named', !await page.locator('[data-draw=bank_name]').isVisible());
  await go(page, 'stocks'); ok('no investments: no total and no gain are shown', !/₪/.test(await t('#assets .mn-spt')) && await t('[data-draw=pf_now]') === '—', await t('#assets .mn-spt')); ok('no photo: the first letter', await page.evaluate(() => document.querySelector('.mn-av.no-ph').dataset.l.length === 1)); ok('nothing broke', !errors.length, errors); await ctx.close();
}
async function removed(b) {
  const f = profile(small({})); f.me.removedPages = ['globe', 'subs', 'summary'];
  for (const phone of [false, true]) { const T = phone ? 'phone' : 'desktop', { page, ctx, errors } = await openPage(b, build(path.join(ROOT, 'app'), 'scale-gone' + T, 'scale', f), { phone, state: { 'start.desk': 'globe', 'start.phone': 'subs', 'nav.desk': { order: ['globe', 'summary', '|', 'subs'], hidden: [] }, 'nav.phone': { tabs: ['summary', 'subs', 'bank'], hidden: [] } } });
    const seen = () => page.evaluate(() => [document.querySelector('.mn-page:not([hidden])').id, !!document.querySelector('#nav-globe,#nav-subs'), window.ArnakModules.phone().more.concat(window.ArnakModules.phone().tabs).some((x) => ['globe', 'subs'].includes(x))]); same(T + ': removed pages stay away although old choices name them; the summary cannot be removed', await seen(), ['summary', false, false]);
    await page.evaluate(() => { location.hash = '#globe'; document.dispatchEvent(new CustomEvent('mn:go', { detail: 'globe' })); }); await page.waitForTimeout(300); same(T + ': an old link does not open one', await seen(), ['summary', false, false]); await page.evaluate(() => window.ArnakSettingsUI.open('nav')); await page.waitForTimeout(500); ok(T + ': the settings do not offer it, nothing broke', !(await page.evaluate(() => document.body.innerText)).includes('מפה') && !errors.length, errors); await ctx.close(); }
}
async function between(b) {
  const file = build(path.join(ROOT, 'app'), 'scale-mid', 'scale', profile('family')), a = await openPage(b, file, { w: 1024, h: 768 }), c = await openPage(b, file, { w: 768, h: 1024 });
  await go(a.page, 'bank'); const r = await a.page.evaluate(() => { const box = document.querySelector('#purchases .mn-tbox').getBoundingClientRect(), td = document.querySelector('#purchases tbody tr:not(:empty) td:last-child').getBoundingClientRect(), q = document.querySelector('#balance'); return [td.left - box.left, q.scrollHeight - q.clientHeight]; });
  ok('1024 wide: the amount of each purchase is in view, and the balance card holds all its lines', r[0] >= -1 && r[1] <= 1, r); await c.page.locator('#gear').click({ timeout: 3000 }); await c.page.waitForTimeout(400); ok('tablet: the settings open', await c.page.locator('.st-win').first().isVisible()); await a.ctx.close(); await c.ctx.close();
}
async function long(b) {
  const { page, ctx } = await bank(b, 'long', { tx: 9000, months: 13 }); await page.evaluate(() => { const r = [...document.querySelectorAll('#bank .m3-row')].find((x) => /יצא בכרטיסים/.test(x.textContent)); r.click(); }); await page.waitForTimeout(400);
  const c = () => page.evaluate(() => document.querySelectorAll('.m3-sheet .m3-row').length), x = await c(); await page.evaluate(() => document.querySelector('.m3-sheet .mn-moreb').click()); await page.waitForTimeout(150); ok('a very long list opens in parts, and the button brings the rest', x === 500 && await c() > 600, [x, await c()]); await ctx.close();
}

if (!PART || PART === 'screens') {
  const b = await chromium.launch(), safe = (name, p) => p.catch((e) => ok(name + ' ran to the end', false, e.message.split('\n')[0]));
  await Promise.all([safe('finger', finger(b)), safe('desktop', desk(b)), safe('long lists', long(b)), safe('missing data', nothing(b)), safe('middle sizes', between(b)), safe('removed pages', removed(b)), safe('more banks', banks(b)), safe('second account', twin(b)), safe('benchmark', honest(b)), ...[1, 2, 4].map((k) => safe(k + ' cards', cards(b, k)))]); await Promise.all([safe('broken cards', broken(b)), ...[8, 15].map((k) => safe(k + ' cards', cards(b, k)))]);
  await Promise.all(['current', 'family', 'minimal'].flatMap((p) => [safe(p, whole(b, p, false)), safe(p, whole(b, p, true))])); await safe('extreme', whole(b, 'extreme', true)); await safe('extreme', whole(b, 'extreme', false)); await b.close();
}
if (PART === 'time') {
  /* one page at a time, so they don't slow each other down. Three runs each: the middle one is shown, and any failure counts */
  const sizes = (process.argv[3] || '10000,50000,100000').split(',').map(Number), app = process.argv[4] ? path.resolve(process.argv[4]) : path.join(ROOT, 'app'), b = await chromium.launch(), mid = (a) => { const s = a.filter((x) => x != null).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : '—'; };
  console.log('milliseconds: purchases | screen | page loaded | figures on screen, correct | longest freeze | new purchase on screen | its longest freeze | checked');
  for (const tx of sizes) {
    const f = profile({ ...small({ cards: 8, holdings: 26, banks: 2, brokers: 1, second: true, long: true, own: true }), tx, months: 60 }), W = recount(f.tabs, f.truth.month), file = build(app, 'scale-t' + tx, 'time', f);
    if (!near(W.total, f.truth.total) || !near(W.spend, f.truth.spend) || !near(W.year, f.truth.year)) { bad++; console.log('FAIL the recount and the generator disagree', W.total, f.truth.total, W.spend, f.truth.spend, W.year, f.truth.year); }
    for (const [label, o] of [['desktop', {}], ['phone', { phone: true }], ['phone, processor 4x slower', { phone: true, slow: 4 }]]) {
      const R = []; for (let i = 0; i < 3; i++) R.push(await bench(b, file, f.tabs, o)); const wrong = [...new Set(R.flatMap((r) => r.fail))]; if (wrong.length) bad++;
      console.log([tx, label, ...['load', 'figures', 'freeze', 'again', 'againFreeze'].map((k) => mid(R.map((r) => r[k]))), wrong.length ? 'FAIL ' + R.filter((r) => !r.ok).length + ' of 3: ' + wrong.join('; ') : 'ok'].join(' | '));
    }
  }
  await b.close(); console.log(bad ? 'BENCHMARK FAILED' : 'all figures correct'); if (bad) process.exitCode = 1;
} else { console.log(n + ' checks, ' + bad + ' failed'); if (bad) process.exitCode = 1; }
