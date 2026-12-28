// A realistic upgrade on made-up installations: does everything the owner made their own survive?  node tests/upgrade-sim.mjs   (about half a minute; safe beside the others)
//  A  a heavily customized Arnak (own colors, words, cards, page, accounts, removed page, moved cards, own menu, English, an own picture, edited stock files) and a next release that changes the same places
//  B  an installation of 2026.12.5, with its files in the old places and one personal.js, and the release in this folder
// Each is staged with tools/upgrade-stage.mjs and opened in a browser before and after, on the computer and the phone.
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { execFileSync } from 'node:child_process';
import { build, ROOT } from './lib/build.mjs'; import { chromium, openPage } from './lib/browser.mjs'; import { stage } from '../tools/upgrade-stage.mjs'; import { oldYear } from './lib/yearbank.mjs';
let bad = 0; const ok = (n, p, i = '') => { console.log((p ? 'PASS ' : 'FAIL ') + n + (p || i === '' ? '' : '  — ' + (typeof i === 'string' ? i : JSON.stringify(i)).slice(0, 700))); if (!p) bad++; };
const APP = path.join(ROOT, 'app'), W = path.join(ROOT, 'tests', '.out', 'upgrade-sim'); fs.rmSync(W, { recursive: true, force: true }); fs.mkdirSync(W, { recursive: true });
const dir = (n) => path.join(W, n), rd = (d, f) => fs.readFileSync(path.join(dir(d), f), 'utf8'), wr = (d, f, t) => { fs.mkdirSync(path.dirname(path.join(dir(d), f)), { recursive: true }); fs.writeFileSync(path.join(dir(d), f), t); }, copy = (from, n) => fs.cpSync(from, dir(n), { recursive: true });
const swap = (d, f, a, b) => { const s = rd(d, f); if (s.split(a).length !== 2) throw new Error(`simulation: "${a}" is ${s.split(a).length - 1} times in ${f}`); wr(d, f, s.replace(a, () => b)); };
const print = (d) => createHash('sha256').update(fs.readdirSync(dir(d), { recursive: true }).map(String).sort().filter((f) => fs.statSync(path.join(dir(d), f)).isFile()).map((f) => f + createHash('sha256').update(fs.readFileSync(path.join(dir(d), f))).digest('hex')).join()).digest('hex');
const mine = (d) => Object.fromEntries((fs.existsSync(path.join(dir(d), 'personal')) ? fs.readdirSync(path.join(dir(d), 'personal')) : []).map((f) => ['personal/' + f, rd(d, 'personal/' + f)]));
const OWNER = fs.readFileSync(path.join(ROOT, 'tests/fixtures/personal.test.js'), 'utf8'), FIX = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/fixtures/mixed.json'), 'utf8')), PIC = '<svg xmlns="http://www.w3.org/2000/svg"/>';
const ME = { removedPages: ['globe'], hiddenCards: ['1111'], accounts: { 'Study fund · demo': 'bank' }, bankName: 'My Credit Union', brokerName: 'My Broker' };

copy(APP, 'original');
/* ---- the owner ---- */
copy(APP, 'installed');
wr('installed', 'personal/settings.js', OWNER + '\nObject.assign(window.ARNAK_ME, ' + JSON.stringify({ ...ME, region: { language: 'en', dateFormat: 'MDY' }, pages: [{ id: 'my-goals', name: 'Goals' }] }) + ');\n');
wr('installed', 'personal/words.js', "window.ARNAK_WORDS = { en: { 'common.summary': 'Home base' } };\n"); wr('installed', 'personal/style.css', '.mn{--acc:rgb(20,120,220);--card:rgb(30,20,40)}\n'); wr('installed', 'personal/photo.svg', PIC);
wr('installed', 'personal/extra.js', "Arnak.card({ id: 'my-coffee', page: 'summary', title: 'Coffee', w: 12, h: 8, draw(box, M, data) { const t = data('transactions'); if (t.status === 'ok') box.append(M.el('b', 'coffee', M.ils(t.data.filter((x) => /aroma/i.test(x.merchant)).reduce((s, x) => s + x.amount, 0)))); } });\nArnak.page('my-goals', (box, M) => { box.append(M.el('h2', 'goal', 'House by 2030')); });\n");
swap('installed', 'ui/pages/pension.js', "M.el('div', 'mn-px n', M.ils(r.value))", "M.el('div', 'mn-px n own-edit', M.ils(r.value))"); swap('installed', 'core/health.js', "(now - w) / 60; };   // hours", "(now - w) / 60 - 1; };   // hours, an hour later for this owner");
wr('installed', 'personal/CHANGES.md', '# Stock files changed\n\n| File | Change |\n|---|---|\n| ui/pages/pension.js | a class on the amount |\n');      // health.js was forgotten here on purpose
const STATE = { 'layout.summary.v1': [['s-worth', 0, 30, 24, 9], ['s-inc', 0, 0, 12, 9], ['s-exp', 12, 0, 12, 9], ['my-coffee', 0, 9, 10, 8]].map(([id, x, y, w, h]) => ({ id, x, y, w, h })), 'nav.desk': { order: ['bank', 'summary', 'stocks', 'year', '|', 'pension', 'subs', 'ins', 'my-goals'], hidden: ['year'] }, 'nav.phone': { tabs: ['bank', 'pension'], hidden: ['subs'] } };
/* ---- the next release: it changes the very places the owner changed ---- */
copy(APP, 'next'); swap('next', 'styles/base.css', '--acc:#EE5F1E', '--acc:#00FF00'); swap('next', 'text/en.js', "'common.summary': 'Summary'", "'common.summary': 'Overview'"); swap('next', 'core/version.js', "v: '2026.12.9', log", "v: '2099.1.1', log");
swap('next', 'ui/cards-pages.js', "{ id: 's-worth', x: 12, y: 0, w: 12, h: 9", "{ id: 's-worth', x: 0, y: 0, w: 12, h: 9"); wr('next', 'personal.example/settings.js', rd('next', 'personal.example/settings.js') + '\n// a new option of this release\n'); wr('next', 'personal.example/style.css', '.mn{--acc:#0f0}');
swap('next', 'ui/pages/pension.js', "$t('pension.active')));", "$t('pension.active'))); c.classList.add('release-edit');"); swap('next', 'core/health.js', "(now - w) / 60; };   // hours", "(now - w) / 60 + 0; };   // hours, rewritten");
const before = print('installed'), R = stage(dir('next'), dir('installed'), dir('original'), dir('staged'));
ok('A: the installed app was only read', print('installed') === before); ok('A: every personal file is the same, byte for byte', Object.entries(mine('installed')).every(([f, t]) => mine('staged')[f] === t) && R.personal.length === 6, R.personal);
ok('A: the only new files in the folder are the empty ones of the release, for the map and pictures', Object.keys(mine('staged')).filter((f) => !(f in mine('installed'))).sort().join() === 'personal/maps.js,personal/pictures.js' && mine('staged')['personal/maps.js'] === rd('next', 'personal.example/maps.js'));
ok('A: an edited stock file keeps the owner\'s edit and gets the release\'s', /own-edit/.test(rd('staged', 'ui/pages/pension.js')) && /release-edit/.test(rd('staged', 'ui/pages/pension.js'))); ok('A: when both changed the same line it is reported, not guessed', R.byHand.some((x) => x[0] === 'core/health.js') && /rewritten/.test(rd('staged', 'core/health.js')) && !/<<<<|>>>>/.test(rd('staged', 'core/health.js')), R.byHand);
ok('A: an edit that is missing from CHANGES.md is pointed out', R.unlisted.join() === 'core/health.js', R.unlisted); ok('A: the rest is the new release', /2099/.test(rd('staged', 'core/version.js')) && /00FF00/.test(rd('staged', 'styles/base.css')));
const refuses = (n, f) => { let e = ''; try { f(); } catch (x) { e = x.message; } ok(n, !!e, 'it did not refuse'); };
refuses('A: a staging folder with something in it is refused', () => stage(dir('next'), dir('installed'), dir('original'), dir('staged'))); refuses('A: staging inside the installed app is refused', () => stage(dir('next'), dir('installed'), dir('original'), path.join(dir('installed'), 'x')));
copy(APP, 'dirty'); wr('dirty', 'personal/settings.js', 'window.ARNAK_ME = {}'); refuses('A: a release that brings its own personal folder is refused', () => stage(dir('dirty'), dir('installed'), dir('original'), dir('staged2')));

/* ---- B: the old places ---- */
execFileSync('git', ['-C', ROOT, '-c', 'core.autocrlf=false', 'archive', '--output', path.join(W, 'base.tar'), 'base', 'app']); fs.mkdirSync(dir('b0')); execFileSync('tar', ['-xf', 'base.tar', '-C', 'b0'], { cwd: W }); fs.renameSync(path.join(dir('b0'), 'app'), dir('b-original')); copy(dir('b-original'), 'b-installed');
wr('b-installed', 'personal.js', OWNER + '\nObject.assign(window.ARNAK_ME, ' + JSON.stringify(ME) + ');\n'); wr('b-installed', 'mycard.svg', PIC); swap('b-installed', 'arnak.css', '--acc:#EE5F1E', '--acc:#3E8FE6');
const B = stage(APP, dir('b-installed'), dir('b-original'), dir('b-staged'));
ok('B: personal.js becomes personal/settings.js, byte for byte', rd('b-staged', 'personal/settings.js') === rd('b-installed', 'personal.js') && !fs.existsSync(path.join(dir('b-staged'), 'personal.js'))); ok('B: an own picture comes along', B.added.join() === 'mycard.svg', B.added);
{ const w = {}; new Function('window', rd('b-staged', 'personal/maps.js'))(w); ok('B: the finer maps, flags and opening view of the old version stay with the owner', B.carried === 'personal/maps.js' && w.MN_REGIONS.length === 6 && Object.keys(w.MN_FLAGS).length === 13 && w.MN_START.join() === '110,22'); }
ok('B: an edit in a file that was split says where it belongs now', B.byHand.length === 1 && B.byHand[0][0] === 'arnak.css' && /styles\/base\.css/.test(B.byHand[0][1]), B.byHand);

/* ---- before and after, in the browser ---- */
const b = await chromium.launch(), IDS = ['worth', 'cash', 'holdings', 'pension_sum', 'subs_summary', 'year_summary', 'month_cmp', 'trades_all', 'pf_line', 'cards'];
async function look(d, label, phone, state) {
  const files = mine(d); if (fs.existsSync(path.join(dir(d), 'personal.js'))) files['personal.js'] = rd(d, 'personal.js');
  const { page: p, ctx, errors } = await openPage(b, build(dir(d), 'mixed', 'up-' + label + phone, { ...FIX, files }), { phone, state }); await p.waitForTimeout(500);
  const out = await p.evaluate((ids) => { const cs = getComputedStyle(document.querySelector('.mn')), vis = (e) => !!e && !!e.offsetWidth; return {
    acc: cs.getPropertyValue('--acc').trim(), card: cs.getPropertyValue('--card').trim(), lang: document.documentElement.lang || 'he', menu: [...document.querySelectorAll('.mn-side .mn-nav:not(#nav-settings,#nav-explore)')].filter(vis).map((e) => e.id + ':' + e.innerText.trim()), map: !!document.getElementById('nav-globe'),
    coffee: [...document.querySelectorAll('.coffee')].filter(vis).map((e) => e.textContent), grid: [...document.querySelectorAll('#summary .grid-stack-item')].map((e) => { const n = e.gridstackNode; return [n.id, n.x, n.y, n.w, n.h].join(); }).sort(), figures: JSON.stringify(ids.map((id) => window.dash.data(id).data)) }; }, IDS); { const year = await oldYear(p); if (year) out.figures = out.figures.replace(/\[\{"total":[^\]]*"avg_everyday":[^\]]*\]/, year); }
  if (label.startsWith('a')) { await p.evaluate(() => document.getElementById('nav-my-goals').click()); await p.waitForTimeout(300); out.goal = await p.evaluate(() => [...document.querySelectorAll('.goal')].filter((e) => e.offsetWidth).map((e) => e.textContent).join()); }
  await ctx.close(); return { ...out, errors };
}
await Promise.all([false, true].map(async (phone) => { const T = phone ? ' phone: ' : ' computer: ', [x, y, u, v] = await Promise.all([look('installed', 'a1', phone, STATE), look('staged', 'a2', phone, STATE), look('b-installed', 'b1', phone, {}), look('b-staged', 'b2', phone, {})]);
  const same = (k) => JSON.stringify(x[k]) === JSON.stringify(y[k]);
  ok('A' + T + 'own colors stay, over the release\'s new ones', y.acc === 'rgb(20,120,220)' && y.card === 'rgb(30,20,40)', y.acc); ok('A' + T + 'own menu: order, hidden and removed pages, own page, own words', same('menu') && !y.map && !y.menu.some((m) => /Overview|Summary/.test(m)) && (phone || y.menu[1] === 'nav-summary:Home base'), [x.menu, y.menu]);
  if (!phone) ok('A' + T + 'cards stay where the owner put them, and the release\'s new order is not forced', same('grid') && y.grid.some((g) => /^s-worth,0,\d+,24,9$/.test(g)), [x.grid, y.grid]);
  ok('A' + T + 'own card and own page work', y.coffee.length === 1 && same('coffee') && y.goal === 'House by 2030', [y.coffee, y.goal]); ok('A' + T + 'the language stays', y.lang === 'en'); ok('A' + T + 'every figure is the same', same('figures') && y.figures.length > 2000); ok('A' + T + 'no errors', !y.errors.length, y.errors);
  ok('B' + T + 'the same menu, in Hebrew, without the removed page', JSON.stringify(u.menu) === JSON.stringify(v.menu) && !v.map && v.lang === 'he', [u.menu, v.menu]); ok('B' + T + 'every figure is the same', u.figures === v.figures && v.figures.length > 2000); ok('B' + T + 'no errors', !v.errors.length, v.errors);
}));
await b.close(); console.log(bad ? bad + ' failed' : 'all passed'); if (bad) process.exitCode = 1;
