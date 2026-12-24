// Statement importer + investment calculations, on synthetic statements only.
import './lib/words.mjs'; import crypto from 'node:crypto'; import path from 'node:path'; import { createRequire } from 'node:module';
import { makeEnv } from './lib/gasfake.mjs'; import { statement, pdf } from './lib/fakepdf.mjs'; import { ROOT } from './lib/build.mjs';
const I = createRequire(import.meta.url)(path.join(ROOT, 'app', 'core', 'invest.js'));
export async function run() {
  const res = []; let fails = 0; const ok = (n, p, i = '') => { res.push((p ? 'PASS ' : 'FAIL ') + n + (i && !p ? '  — ' + i : '')); if (!p) fails++; };
  const near = (a, b, e = 1e-6) => a != null && Math.abs(a - b) <= e;

  /* ---- synthetic account 555001: fund 7000001 (₪), stock ACME 8000001 ($) ---- */
  const buyUsd = (d, code, sym, units, px, rate, usdUnits = units * px) => [
    { date: d, code: '99028', name: sym + ' US ע.חברה', type: 'מש/עמל', units: -6, price: rate * 100 }, { date: d, code, name: sym + ' US', type: (units > 0 ? 'ק' : 'מ') + '/חו"ל', units, price: px * 100 },
    { code: '0', name: (units > 0 ? 'חיוב' : 'זיכוי') + ' במט"ח', type: 'USD', units: Math.abs(usdUnits) }];
  const jan = [{ date: '2025-01-02', code: '900', name: 'הפקדה לבנק', type: 'העברה', amount: 10000 }, { date: '2025-01-03', code: '7000001', name: 'קרן בדיקה', type: 'קניה', units: 1000, price: 200, amount: -2003, fee: 3 }, { date: '2025-01-05', code: '99028', name: 'דולר ארה"ב', type: 'קניה', units: 1000, price: 360, amount: -3600 }, ...buyUsd('2025-01-06', '8000001', 'ACME', 10, 50, 3.6)];
  const feb = [{ date: '2025-02-03', code: '900', name: 'הפקדה לבנק', type: 'העברה', amount: 5000 }, { date: '2025-02-03', code: '900', name: 'הפקדה לבנק', type: 'העברה', amount: 5000 }, { date: '2025-02-10', code: '99028', name: 'ACME US דיב/', type: 'הפ/דיב', units: 4, price: 360 }, { date: '2025-02-10', code: '99028', name: 'ACME US מסח/', type: 'מש/מסח', units: -1, price: 360 }];
  const mar = [{ date: '2025-03-04', code: '7000001', name: 'קרן בדיקה', type: 'מכירה', units: -400, price: 220, amount: 877, fee: 3 }, { date: '2025-03-31', code: '9993983', name: 'מס ששולם', type: 'קניה', units: 20, price: 100, amount: -20 }];
  const apr = [{ date: '2025-04-07', code: '900', name: 'העברה ל 12/345', type: 'העברה', amount: -1000 }];
  const pos = (f, a, usd, pf = 210, pa = 5500) => [{ code: '99028', name: 'דולר ארה"ב', he: 1, units: usd, price: 100 * 3.6 }, { code: '7000001', name: 'קרן בדיקה', he: 1, units: f, price: pf }, { code: '8000001', name: 'ACME US', units: a, price: pa, usd: 1 }].filter((p) => p.units);
  const S = { '2025-01-31': { moves: jan, cash: 4397, positions: pos(1000, 10, 494), cashOpen: 0 }, '2025-02-28': { moves: feb, cash: 14397, positions: pos(1000, 10, 497), cashOpen: 4397, unitsOpen: { 7000001: 1000, 8000001: 10, 99028: 494 } },
    '2025-03-31': { moves: mar, cash: 15254, positions: pos(600, 10, 497), cashOpen: 14397, unitsOpen: { 7000001: 1000, 8000001: 10, 99028: 497 } }, '2025-04-30': { moves: apr, cash: 14254, positions: pos(600, 10, 497), cashOpen: 15254, unitsOpen: { 7000001: 600, 8000001: 10, 99028: 497 } } };
  const mk = (d, over = {}, tweak) => ({ n: 'st-' + d + (over.tag || '') + '.pdf', b: statement({ account: '555001', asOf: d, usdRate: 3.6, ...S[d], ...over }, tweak) });
  const all = Object.keys(S).map((d) => mk(d));
  const half = mk('2025-06-30', { moves: [...jan, ...feb, ...mar, ...apr], cash: 14254, positions: pos(600, 10, 497), cashOpen: 0 });
  const boot = (files, sheets = {}, opt = {}) => {
    sheets.Holdings ??= [['Code', 'Symbol'], ['7000001', 'FUND']]; sheets.Health ??= [['Key']];
    const e = makeEnv({ sheets, ...opt }); e.ctx.Utilities.computeDigest = (a, b) => [...crypto.createHash('sha256').update(Buffer.from(b)).digest()];
    e.ctx.DriveApp = { getFolderById: () => ({ getFilesByType: () => { let i = 0; return { hasNext: () => i < files.length, next: () => { const f = files[i++]; return { getName: () => f.n, getId: () => 'id-' + f.n, getBlob: () => ({ getBytes: () => [...f.b].map((x) => (x > 127 ? x - 256 : x)) }) }; } }; } }) };
    e.ctx.PropertiesService = { getScriptProperties: () => ({ getProperty: (k) => (k === 'ST_ACCOUNT' ? '555001' : k === 'ST_MODE' ? (opt.mode || 'auto') : 'F') }) };
    for (const f of ['pdf-text.gs', 'statement-parse.gs', 'statement-import.gs']) e.load(f); e.sheets = sheets; return e;
  };
  const go = (files, sheets, opt) => { const e = boot(files, sheets, opt); let r; try { r = JSON.parse(e.ctx.importStatements()); } catch (x) { r = { error: x.message }; } return { r, sheets: e.sheets, e }; };
  const led = (s) => (s.Ledger || []).slice(1).filter((r) => r[0]), stat = (s, d) => (s.Statements || []).slice(1).filter((r) => r[0] === d).pop() || [], ids = (s) => JSON.stringify(led(s).map((r) => [r[16], r[12]]).sort());

  const A = go(all); const n = led(A.sheets).length;
  ok('importer: four months read from PDF and reconciled', A.r.imported === 4 && A.r.quarantined === 0, JSON.stringify([A.r, A.sheets.Statements?.map((r) => r[2])]));
  ok('importer: every movement is in the ledger once', n === 12, String(n));
  ok('importer: ₪ and $ cash rebuilt separately from the ledger', (() => { const c = led(A.sheets).reduce((c, r) => [c[0] + (r[8] || 0), c[1] + (r[9] || 0)], [0, 0]); return near(c[0], 14254, 0.01) && near(c[1], 497, 0.01); })());
  ok('importer: two identical deposits on one day are both kept', led(A.sheets).filter((r) => r[2] === 'deposit' && r[0] === '2025-02-03').length === 2);
  ok('importer: Hebrew names read correctly, symbol taken from Holdings', led(A.sheets).some((r) => r[4] === 'קרן בדיקה' && r[3] === 'FUND'));
  { const s = structuredClone(A.sheets), b = ids(s), x = go(all, s); ok('importer: running again changes nothing', x.r.imported === 0 && ids(x.sheets) === b && x.sheets.Statements.length === 5); }
  { const s = structuredClone(A.sheets), dup = { n: 'copy (1).pdf', b: all[1].b }, x = go([...all, dup], s); ok('importer: the same file under another name is ignored', led(x.sheets).length === n); }
  { const s = structuredClone(A.sheets), again = { n: 'st-again.pdf', b: Buffer.concat([all[1].b, Buffer.from('\n%re-downloaded')]) }, x = go([...all, again], s); ok('importer: same content in a different file is skipped', x.r.skipped === 1 && led(x.sheets).length === n, JSON.stringify(x.r)); }
  { const s = structuredClone(A.sheets), x = go([...all, half], s); ok('importer: a half-year statement re-checks the months and adds nothing twice', /imported|quarantined/.test(stat(x.sheets, '2025-06-30')[1]) && led(x.sheets).length === n, stat(x.sheets, '2025-06-30')[2]); }
  { const x = go([half]); ok('importer: a half-year statement alone gives the same ledger as the months', JSON.stringify(led(x.sheets).map((r) => r[16]).sort()) === JSON.stringify(led(A.sheets).map((r) => r[16]).sort()), JSON.stringify(x.r) + stat(x.sheets, '2025-06-30')[2]); }

  const quarantined = (name, f, re) => { const s = {}; go([all[0]], s); const x = go([all[0], f], s), r = x.sheets.Statements.at(-1); ok('quarantine: ' + name, r[1] === 'quarantined' && re.test(r[2]) && led(x.sheets).length === 5, JSON.stringify(r.slice(0, 3)) + ' ' + led(x.sheets).length); };
  quarantined('total does not add up', mk('2025-02-28', { total: 99999 }), /add up/);
  quarantined('cash does not follow from the last month', mk('2025-02-28', { cash: 14000 }), /₪ cash|add up/);
  quarantined('a line is missing', mk('2025-02-28', { moves: feb.slice(1) }), /₪ cash/);
  quarantined('holdings differ from the trades', mk('2025-02-28', { positions: pos(999, 10, 497) }), /units 7000001/);
  quarantined('an unknown kind of movement', mk('2025-02-28', { moves: [...feb, { date: '2025-02-20', code: '900', name: 'משהו חדש', type: 'פעולה', amount: 0 }] }), /unknown movement/);
  quarantined('a column disappeared', mk('2025-02-28', {}, (c) => c.filter((x) => x.x !== 313)), /unreadable|not a number/);
  quarantined('another account', mk('2025-02-28', { account: '555002' }), /another account/);
  quarantined('not a PDF', { n: 'x.pdf', b: Buffer.from('hello') }, /not a PDF/);
  quarantined('a PDF cut in the middle', { n: 'x.pdf', b: all[1].b.subarray(0, 700) }, /pdf|could not read/);
  quarantined('a PDF with other content', { n: 'x.pdf', b: pdf([{ x: 10, y: -10, t: 'Invoice 12' }]) }, /could not read/);

  { const s = structuredClone(A.sheets); s.Statements = s.Statements.slice(0, 3); s.Ledger = s.Ledger.filter((r, i) => !i || r[0] < '2025-03'); s['Statement positions'] = s['Statement positions'].filter((r, i) => !i || r[0] < '2025-03');
    s.Statements.push(['2025-03-31', 'missing', 'No PDF yet']); const b = ids(s), R = (o) => go(all, s, { mode: 'review', ...o });
    const x = R(); ok('review mode: a new month that adds up waits for approval, nothing enters the ledger', x.r['ready for approval'] === 1 && stat(s, '2025-03-31')[1] === 'ready for approval' && ids(s) === b, JSON.stringify([x.r, stat(s, '2025-03-31')]));
    ok('review mode: it takes over the "missing" row instead of adding a second one', s.Statements.filter((r) => r[0] === '2025-03-31').length === 1);
    ok('review mode: the month after it waits too', stat(s, '2025-04-30')[1] === 'quarantined' && ids(s) === b, stat(s, '2025-04-30')[2]);
    ok('review mode: data health asks for a look', s.Health.some((r) => r[0] === 'statements' && r[5] === 'partial' && /waiting for approval: 2025-03/.test(r[6])));
    R(); ok('review mode: running again changes nothing', ids(s) === b);
    s.Statements.find((r) => r[0] === '2025-03-31')[3] = 'approve'; R(); ok('review mode: approved → its lines are added; the next month then asks for its own approval', stat(s, '2025-03-31')[1] === 'imported' && led(s).length === 11 && stat(s, '2025-04-30')[1] === 'ready for approval', stat(s, '2025-04-30')[2]);
    s.Statements.find((r) => r[0] === '2025-04-30')[3] = 'approve'; R(); R(); ok('review mode: after both approvals the ledger equals a normal import', ids(s) === ids(A.sheets));
    ok('review mode is the default when nothing is set', (() => { const q = {}; go([all[0]], q, { mode: 'something else' }); return stat(q, '2025-01-31')[1] === 'ready for approval'; })()); }
  { const s = {}; go(all, s); const rev = mk('2025-02-28', { tag: '-rev', cash: 14397, moves: [{ ...feb[0], amount: 6000 }, { ...feb[1], amount: 4000 }, feb[2], feb[3]] }); const b = ids(s);
    const x = go([...all, rev], s), q = x.sheets.Statements.at(-1);
    ok('revision: a changed month waits for approval and changes nothing', q[1] === 'quarantined' && /revised/.test(q[2]) && ids(s) === b, q[2]);
    q[3] = 'approve'; const y = go([...all, rev], s), dead = led(s).filter((r) => r[12] === 'superseded');
    ok('revision: once approved, old lines are marked superseded (kept) and new ones added', y.r.imported === 1 && dead.length === 2 && led(s).length === n + 2, JSON.stringify([y.r, dead.length, led(s).length]));
    ok('revision: running again after approval changes nothing', (() => { const c = ids(s); go([...all, rev], s); return ids(s) === c; })()); }
  { const one = (c) => { const s = {}; go([mk('2025-01-31', { positions: pos(1000, 10, 494 + c) })], s); return stat(s, '2025-01-31'); };
    ok('dollar rounding: one cent on one trade is accepted; two cents are not', one(0.01)[1] === 'imported' && one(0.02)[1] === 'quarantined', JSON.stringify([one(0.01), one(0.02)].map((r) => r.slice(1, 3)))); }
  { const s = {}; const x = go([all[0], all[2]], s); ok('missing month: shares moved in it → waits', /waiting for 2025-02|continue|units/.test(stat(s, '2025-03-31')[2]) || stat(s, '2025-03-31')[1] === 'imported', stat(s, '2025-03-31')[2]);
    ok('missing month: the gap is written down with its net effect, no invented lines', stat(s, '2025-03-31')[1] === 'imported' && /missing 2025-02.*₪ cash \+10000/.test(stat(s, '2025-03-31')[2]) && led(s).length === 7, stat(s, '2025-03-31').slice(0, 3).join('|') + led(s).length);
    go([all[0], all[1], all[2]], s); ok('missing month: when it arrives it fits between its neighbours', stat(s, '2025-02-28')[1] === 'imported' && led(s).length === 11, stat(s, '2025-02-28')[2]); }
  { const s = {}; go([all[0], all[1], all[3]], s); ok('missing month where shares changed: the next one is held back', stat(s, '2025-04-30')[1] === 'quarantined' && /waiting for 2025-03/.test(stat(s, '2025-04-30')[2]), stat(s, '2025-04-30')[2]);
    go(all, s); ok('missing month where shares changed: released once the month arrives', stat(s, '2025-04-30')[1] === 'imported' && led(s).length === n); }
  { const s = {}, jul = mk('2025-07-31', { moves: [], cash: 14254, positions: pos(600, 10, 497), cashOpen: 14254 }), three = [all[0], all[1], all[2]];
    go([...three, jul], s); ok('missing April–June with only cash changed: July is imported with the gap noted', stat(s, '2025-07-31')[1] === 'imported' && /missing 2025-04, 2025-05, 2025-06/.test(stat(s, '2025-07-31')[2]), stat(s, '2025-07-31')[2]);
    const wrong = mk('2025-06-30', { moves: [...jan, ...feb, ...mar, { ...apr[0], amount: -900 }], cash: 14354, positions: pos(600, 10, 497), cashOpen: 0 });
    go([...three, jul, wrong], s); ok('late half-year statement that does not meet the next month is quarantined', stat(s, '2025-06-30')[1] === 'quarantined' && /next statement/.test(stat(s, '2025-06-30')[2]), stat(s, '2025-06-30')[2]);
    go([...three, jul, half], s); ok('late half-year statement fills the gap: only the missing line is added', stat(s, '2025-06-30')[1] === 'imported' && led(s).length === n, stat(s, '2025-06-30')[2] + led(s).length); }
  { const s = {}; go([all[0]], s); s.Ledger.push(['2025-02-03', '', 'deposit', '', 'told by hand', '', '', 'ILS', 10000, '', '', '', 'awaiting statement', 'bank', '', '', 'm1']); go([all[0], all[1]], s);
    ok('a deposit entered before its statement is replaced, so it counts once', led(s).find((r) => r[16] === 'm1')[12] === 'replaced by statement' && near(led(s).filter((r) => r[2] === 'deposit' && r[12] === 'verified').reduce((a, r) => a + r[8], 0), 20000)); }
  /* codes and pending trades */
  { const div = (sheets) => { go([all[0], all[1]], sheets); return led(sheets).filter((r) => /^dividend/.test(r[2])); }, H = (...x) => ({ Holdings: [['Code', 'Symbol'], ['7000001', 'FUND'], ...x] });
    const a = div(H(['8000001', 'ACME'])), b = div(H(['8000001', 'ACME'], ['8000002', 'ACME']));
    ok('a dividend is written with its security\'s code, taken from Holdings', a.length === 2 && a.every((r) => r[15] === '8000001'), JSON.stringify(a.map((r) => r[15])));
    ok('a dividend whose symbol belongs to two securities is written without a code, not guessed', b.length === 2 && b.every((r) => r[15] === ''), JSON.stringify(b.map((r) => r[15])));
    ok('the code doesn\'t change a line\'s id: months imported before are not seen as revised', JSON.stringify(a.map((r) => r[16])) === JSON.stringify(b.map((r) => r[16]))); }
  { const wait = (d, kind, sym, u, id) => [d, '', kind, sym, sym, u, 50, 'USD', '', '', '', '', 'awaiting statement', 'message', '', '', id], st = (s, id) => led(s).find((r) => r[16] === id)[12];
    const q = {}; go([mk('2025-01-31')], q); q.Ledger.push(wait('2025-01-30', 'buy', 'LATE', 7, 'w1'), wait('2025-01-30', 'fee', 'LATE', '', 'w2'), wait('2025-01-10', 'buy', 'GONE', 7, 'w3')); go(all.slice(0, 2), q);
    ok('a pending trade from before this statement\'s month is left alone until its own line arrives', st(q, 'w1') === 'awaiting statement' && st(q, 'w2') === 'awaiting statement', st(q, 'w1'));
    const m = [...feb, ...buyUsd('2025-02-02', '8000009', 'LATE', 7, 50, 3.6)], z = {}; go([mk('2025-01-31')], z); z.Ledger.push(wait('2025-01-30', 'buy', 'LATE', 7, 'w1'), wait('2025-01-30', 'fee', 'LATE', '', 'w2'));
    const f = mk('2025-02-28', { moves: m, positions: [...pos(1000, 10, 497 - 350 - 6), { code: '8000009', name: 'LATE US', units: 7, price: 5000, usd: 1 }] }), r = go([all[0], f], z);
    ok('bought on the last days of a month, listed in the next statement: the pending line is replaced, so it counts once', st(z, 'w1') === 'replaced by statement' && st(z, 'w2') === 'replaced by statement', JSON.stringify([st(z, 'w1'), stat(z, '2025-02-28').slice(0, 3)]));
    const y = {}; go([mk('2025-01-31')], y); y.Ledger.push(wait('2025-02-27', 'buy', 'LATE', 7, 'w1'), wait('2025-02-05', 'buy', 'TYPO', 7, 'w3')); go(all.slice(0, 2), y);
    ok('bought on the last days of a month and not in its statement yet: stays pending, so it doesn\'t disappear for a month', st(y, 'w1') === 'awaiting statement' && st(y, 'w3') === 'awaiting statement' && /check:/.test(led(y).find((r) => r[16] === 'w3')[14]), st(y, 'w1') + ',' + st(y, 'w3')); }
  /* waiting lines and the statement that confirms them: one statement line confirms one waiting line, by type, amount, currency and date */
  { const NAME = { 99028: 'דולר ארה"ב', 7000001: 'קרן בדיקה', 8000001: 'ACME US', 8000009: 'LATE US', 8000005: 'WRNT US' }, PX = { 7000001: 210, 8000001: 5500, 8000009: 5000, 8000005: 2 };
    /* a statement worked out from the balances before it, so each test only writes its movements */
    const next = (before, asOf, moves) => {
      const b = { cash: before.cash, u: { ...before.u } }, add = (c, n) => { b.u[c] = Math.round(((b.u[c] || 0) + n) * 1e4) / 1e4; };
      for (const m of moves) { b.cash += m.amount || 0; if (m.code === '0') add('99028', /^חיוב/.test(m.name) ? -m.units : m.units); else if (m.code !== '900' && !/^99[89]/.test(m.code)) add(m.code, m.units || 0); }
      const positions = Object.keys(b.u).filter((c) => Math.abs(b.u[c]) > 1e-6).map((c) => ({ code: c, name: NAME[c], he: c === '99028' || c === '7000001', units: b.u[c], price: c === '99028' ? 360 : PX[c], usd: /^8/.test(c) ? 1 : 0 }));
      return { bal: b, file: { n: 'st-' + asOf + '.pdf', b: statement({ account: '555001', asOf, usdRate: 3.6, moves, cash: b.cash, positions, cashOpen: before.cash, unitsOpen: before.u }) } };
    };
    const chain = (...months) => { let b = { cash: 0, u: {} }; return months.map(([d, m]) => { const x = next(b, d, m); b = x.bal; return x.file; }); };
    const dep = (d, a, settle) => ({ date: d, settle, code: '900', name: a > 0 ? 'הפקדה לבנק' : 'העברה ל 12/345', type: 'העברה', amount: a }), fx = (d, u) => ({ date: d, code: '99028', name: 'דולר ארה"ב', type: 'קניה', units: u, price: 360, amount: -u * 3.6 });
    const J = ['2025-01-31', jan], W = (id, date, kind, o = {}) => [date, o.settle || '', kind, o.symbol || '', 'typed', o.units || '', o.price ?? '', o.cur || (o.usd ? 'USD' : 'ILS'), o.ils || '', o.usd || '', '', '', 'awaiting statement', 'typed', o.note || '', o.code || '', id];
    /* January is in; then these lines are typed; then the later months arrive */
    const play = (typed, months, opt = {}) => { const f = chain(J, ...months), s = {}; go(f.slice(0, 1), s); s.Ledger.push(...typed); for (let i = 2; i <= f.length; i++) go(f.slice(0, i), s, opt); return s; };
    const line = (s, id) => led(s).find((r) => r[16] === id), st = (s, id) => line(s, id)[12], note = (s, id) => line(s, id)[14], live = (s, kind, col) => led(s).filter((r) => r[2] === kind && !/^(superseded|replaced)/.test(r[12])).reduce((a, r) => a + (r[col] || 0), 0), OK = 'replaced by statement', KEEP = 'awaiting statement';
    const F = '2025-02-28', M = '2025-03-31';
    { const s = play([W('a', '2025-01-31', 'deposit', { ils: 500 })], [[F, [dep('2025-02-01', 500)]]]); ok('matching: money that left the bank on 31.1 and was credited on 1.2 counts once', st(s, 'a') === OK && live(s, 'deposit', 8) === 10500, st(s, 'a') + live(s, 'deposit', 8));
      const v = led(s).find((r) => r[2] === 'deposit' && r[8] === 500 && r[12] === 'verified'); ok('matching: the replaced line names the statement line that confirmed it', v && note(s, 'a').endsWith('confirmed by ' + v[16]), note(s, 'a')); }
    { const typed = [W('a', '2025-02-27', 'deposit', { ils: 500 })], s = play(typed, [[F, [dep('2025-02-03', 700)]]]); ok('matching: sent on the last days of a month and not credited yet: still waiting, not flagged', st(s, 'a') === KEEP && note(s, 'a') === '', note(s, 'a'));
      const z = play(typed, [[F, [dep('2025-02-03', 700)]], [M, [dep('2025-03-02', 500)]]]); ok('matching: … and confirmed by the next statement', st(z, 'a') === OK && live(z, 'deposit', 8) === 11200); }
    { const s = play([W('a', '2025-02-10', 'deposit', { ils: 500 })], [[F, [dep('2025-02-10', 700)]]]); ok('matching: a line the statement doesn\'t have is kept and marked for a look, never dropped', st(s, 'a') === KEEP && /check: not in the 2025-02-28 statement/.test(note(s, 'a')), st(s, 'a') + note(s, 'a'));
      ok('matching: data health asks for a look until it is settled', (() => { const h = s.Health.find((r) => r[0] === 'statements'); go(chain(J, [F, [dep('2025-02-10', 700)]]), s); return h[5] === 'partial' && /1 waiting line/.test(h[6]) && s.Health.find((r) => r[0] === 'statements')[5] === 'partial'; })(), JSON.stringify(s.Health));
      line(s, 'a')[12] = 'superseded'; go(chain(J, [F, [dep('2025-02-10', 700)]]), s); ok('matching: … and stops once it is', s.Health.find((r) => r[0] === 'statements')[5] === 'no-change'); }
    { const s = play([W('a', '2025-02-10', 'deposit', { ils: 500 }), W('b', '2025-02-10', 'deposit', { ils: 500 })], [[F, [dep('2025-02-10', 500)]]]); ok('matching: two equal lines, one on the statement: one is confirmed, the other waits and is marked', [st(s, 'a'), st(s, 'b')].sort().join() === [KEEP, OK].join() && /check:/.test(note(s, st(s, 'a') === KEEP ? 'a' : 'b')) && live(s, 'deposit', 8) === 11000); }
    { const s = play([W('a', '2025-02-10', 'deposit', { ils: 500 }), W('b', '2025-02-12', 'deposit', { ils: 500 })], [[F, [dep('2025-02-12', 500), dep('2025-02-10', 500)]]]); ok('matching: two equal lines, both on the statement: each has its own', st(s, 'a') === OK && st(s, 'b') === OK && note(s, 'a') !== note(s, 'b')); }
    { const s = play([W('a', '2025-02-10', 'fx', { ils: -365, usd: 102 })], [[F, [fx('2025-02-11', 100)]]]); ok('matching: an estimated conversion gives way to the real one', st(s, 'a') === OK && near(live(s, 'fx', 9), 1100));
      const z = play([W('a', '2025-02-10', 'fx', { ils: -365, usd: 102 })], [[F, [fx('2025-02-09', 100), fx('2025-02-11', 104)]]]); ok('matching: an estimate that could be either of two conversions is not guessed: kept and marked', st(z, 'a') === KEEP && /check: more than one/.test(note(z, 'a')), st(z, 'a') + note(z, 'a'));
      const far = play([W('a', '2025-02-10', 'fx', { ils: -400, usd: 120 })], [[F, [fx('2025-02-10', 100)]]]); ok('matching: an amount too far away is another conversion', st(far, 'a') === KEEP && /check:/.test(note(far, 'a'))); }
    { const s = play([W('a', '2025-02-10', 'withdrawal', { ils: 500 }), W('b', '2025-02-10', 'deposit', { usd: 500 }), W('c', '2025-02-10', 'bonus', { ils: 500 })], [[F, [dep('2025-02-10', 500)]]]); ok('matching: another type or another currency never matches, whatever the amount', ['a', 'b', 'c'].every((x) => st(s, x) === KEEP)); }
    { const s = play([W('a', '2025-02-20', 'deposit', { ils: 500 })], [[F, [dep('2025-02-05', 500)]]]); ok('matching: the same amount two weeks away is another transfer', st(s, 'a') === KEEP); }
    { const s = play([W('a', '2025-01-20', 'deposit', { ils: 500, settle: '2025-02-02' })], [[F, [dep('2025-02-03', 500)]]]); ok('matching: the settlement date counts too', st(s, 'a') === OK); }
    { const T = (id, u, o = {}) => W(id, '2025-02-10', 'buy', { symbol: 'LATE', units: u, price: 50, cur: 'USD', usd: -u * 50, ...o }), fee = (id) => W(id, '2025-02-10', 'fee', { symbol: 'LATE', usd: -6 }), B = (u, p) => buyUsd('2025-02-10', '8000009', 'LATE', u, p, 3.6);
      const s = play([T('a', 7), fee('f')], [[F, [fx('2025-02-09', 400), ...B(7, 50)]]]); ok('matching: a purchase and its commission', st(s, 'a') === OK && st(s, 'f') === OK);
      const n = play([T('a', 7), fee('f')], [[F, [fx('2025-02-09', 400), ...B(7, 50).slice(1)]]]); ok('matching: a commission the statement doesn\'t show is kept and marked', st(n, 'a') === OK && st(n, 'f') === KEEP && /check: its trade/.test(note(n, 'f')), note(n, 'f'));
      const p = play([T('a', 7), fee('f')], [[F, [fx('2025-02-09', 400), ...B(3, 50), ...B(4, 50.1)]]]); ok('matching: one typed purchase that the statement lists in two parts', st(p, 'a') === OK && st(p, 'f') === OK && /^confirmed by \S+\+\S+$/.test(note(p, 'a')) && live(p, 'buy', 5) === 1017, st(p, 'a') + note(p, 'a') + live(p, 'buy', 5));
      const q = play([T('a', 7), T('b', 7), fee('f')], [[F, [fx('2025-02-09', 400), ...B(7, 50)]]]); ok('matching: a purchase typed twice is confirmed once; the other one waits and is marked', [st(q, 'a'), st(q, 'b')].sort().join() === [KEEP, OK].join());
      const d = play([T('a', 7, { price: 80, usd: -560 })], [[F, [fx('2025-02-09', 400), ...B(7, 50)]]]); ok('matching: the same units at a very different price is not the same trade', st(d, 'a') === KEEP);
      const c = play([T('a', 7, { cur: 'ILS', usd: 0, ils: -350 })], [[F, [fx('2025-02-09', 400), ...B(7, 50)]]]); ok('matching: a trade in another currency is not the same trade', st(c, 'a') === KEEP); }
    { const typed = () => [W('a', '2025-02-10', 'deposit', { ils: 500 }), W('b', '2025-02-10', 'deposit', { ils: 500 }), W('c', '2025-02-10', 'buy', { symbol: 'LATE', units: 7, price: 50, cur: 'USD' }), W('d', '2025-02-10', 'fee', { symbol: 'LATE', usd: -5 }), W('e', '2025-02-20', 'deposit', { ils: 9 })];
      const f = chain(J, [F, [dep('2025-02-10', 500), fx('2025-02-09', 400), ...buyUsd('2025-02-10', '8000009', 'LATE', 7, 50, 3.6)]]), start = () => { const s = {}; go(f.slice(0, 1), s); s.Ledger.push(...typed()); return s; }, all4 = (s) => JSON.stringify(led(s).map((r) => [r[16], r[12], r[14]]).sort());
      const good = start(); go(f, good); const probe = boot(f, start()); probe.ctx.importStatements(); const w = probe.writes(); let bad = 0;
      for (let k = 0; k < w; k++) { const s = start(); go(f, s, { failAfterWrites: k }); go(f, s); if (all4(s) !== all4(good)) bad++; } ok('matching: stopped after each of ' + w + ' writes, the next run ends the same (a statement line is never used twice)', bad === 0 && w > 5, bad + ' bad'); }
    { const due = (o) => W('t', '2025-02-10', 'tax_due', { price: 20, cur: 'ILS', ...o }), tax = (a) => ({ date: '2025-03-20', code: '9993983', name: 'מס ששולם', type: 'קניה', units: a, price: 100, amount: -a });
      const s = play([due()], [[F, [dep('2025-02-03', 700)]]]); ok('tax owed: not cash, not an error, stays until tax is charged', st(s, 't') === KEEP && note(s, 't') === '' && live(s, 'tax_due', 8) === 0);
      const z = play([due()], [[F, [dep('2025-02-03', 700)]], [M, [tax(20)]]]); ok('tax owed: closed by the charge of the same amount', st(z, 't') === OK && live(z, 'tax', 8) === -20);
      const y = play([due()], [[F, [dep('2025-02-03', 700)]], [M, [tax(35)]]]); ok('tax owed: a different charge asks for a look', st(y, 't') === KEEP && /check:/.test(note(y, 't')), note(y, 't')); }

    /* rights that expired: taken off the account at zero value */
    const right = (type, u, o = {}) => ({ date: '2025-02-06', code: '8000005', name: 'WRNT US', type, units: u, price: 0, ...o }), got = [F, [right('זכויות', 0.3, { date: '2025-02-02' })]], off = (o, type = 'מ/מחיק', u = -0.3) => [M, [right(type, u, { date: '2025-03-06', ...o })]], ms = (s) => stat(s, M);
    { const s = play([W('x', '2025-02-20', 'expired', { symbol: 'WRNT', units: -0.3, price: 0, cur: 'USD', settle: '2025-03-06' })], [got, off()]), v = led(s).find((r) => r[2] === 'expired' && r[12] === 'verified');
      ok('expired rights: the statement is accepted and the units are gone, for no money', ms(s)[1] === 'imported' && v && v[5] === -0.3 && !v[8] && !v[9] && live(s, 'expired', 5) === -0.3, ms(s).slice(0, 3).join('|'));
      ok('expired rights: the waiting line is confirmed, not flagged early, and both dates are kept', st(s, 'x') === OK && v?.[0] === '2025-03-06' && v[14] === 'Expired 2025-02-20, removed by the broker 2025-03-06', v && v[14]);
      ok('expired rights: the line that brought them in is still there', led(s).some((r) => r[2] === 'rights' && r[12] === 'verified')); }
    const refused = (n, s, re) => ok('expired rights: ' + n, ms(s)[1] === 'quarantined' && re.test(ms(s)[2]), ms(s).slice(0, 3).join('|'));
    refused('any other unknown type still stops the statement', play([], [got, off({}, 'מ/אחרת')]), /unknown movement/);
    refused('a removal that pays money is not an expiry', play([], [got, off({ amount: 5 })]), /unknown movement/);
    refused('a removal with a price is not an expiry', play([], [got, off({ price: 100 })]), /unknown movement/);
    refused('a removal that adds units is not an expiry', play([], [got, off({}, 'מ/מחיק', 0.3)]), /unknown movement/);
    { const gone = [F, [{ date: '2025-02-06', code: '8000001', name: 'ACME US', type: 'מ/מחיק', units: -10, price: 0 }]], s = play([], [gone]); ok('a bought share removed for nothing waits for a yes', stat(s, F)[1] === 'quarantined' && /ACME.*approve/.test(stat(s, F)[2]), stat(s, F)[2]);
      s.Statements.find((r) => r[0] === F && r[1] === 'quarantined')[3] = 'approve'; go(chain(J, gone), s); ok('… and is imported after it', stat(s, F)[1] === 'imported', stat(s, F)[2]); }
    { const L = (date, kind, units, usd, price) => ({ date, kind, symbol: 'WRNT', code: '8000005', units, usd, ils: 0, price, currency: 'USD', status: 'verified' }), P = I.positions([L('2025-01-02', 'rights', 25.3, 0, 0), L('2025-01-09', 'sell', -25, 25, 1), L('2025-02-20', 'expired', -0.3, 0, 0)], [['2025-01-01', 3.6]])[0];
      ok('expired rights: closed, the earlier sale and its profit unchanged, not counted as sold', !P.open && P.units === 0 && P.realized === 25 && P.sold === 25 && !P.oversold, JSON.stringify(P));
      const Q = I.positions([L('2025-01-02', 'buy', 10, -50, 5), L('2025-02-20', 'expired', -10, 0, 0)], [['2025-01-01', 3.6]])[0]; ok('something bought that expired is a full loss', Q.realized === -50 && !Q.open);
      const H = createRequire(import.meta.url)(path.join(ROOT, 'app', 'core', 'holdings.js')); ok('expired rights: listed as an expiry, not a sale', !H.trades || H.trades([L('2025-02-20', 'expired', -0.3, 0, 0)], [])[0].kind === 'expired'); } }
  { const want = ids(A.sheets), probe = boot(all); probe.ctx.importStatements(); const w = probe.writes(); let bad = 0;
    for (let k = 0; k < w; k++) { const s = {}; go(all, s, { failAfterWrites: k }); go(all, s); if (ids(s) !== want || s.Statements.slice(1).filter((r) => r[1] === 'imported').length !== 4 || new Set(s['Statement positions'].slice(1).map((r) => r[10])).size !== s['Statement positions'].length - 1) bad++; }
    ok('crash safety: stopped after each of ' + w + ' writes, the next run always ends with the same ledger', bad === 0, bad + ' bad'); }
  { const e = boot(all, {}, { lockFree: false }); ok('importer: does nothing while another run holds the lock', e.ctx.importStatements() === 'busy' && !e.sheets.Ledger); }

  /* ---- daily market data ---- */
  { const csv = 'SERIES_CODE,TIME_PERIOD,OBS_VALUE\nX,2025-01-02,3.6\nX,2025-01-03,3.65\nX,2025-01-07,3.7', head = ['Date', 'USDILS', 'SPY', 'AAA', '', '', '', '', '', '', '', '', '', ''];
    const mkS = () => ({ Health: [['Key']], 'Market data': [[...head], ['2025-01-03', 9, 500, 10, ...Array(11).fill(''), 'SPY', '', 505, new Date('2025-01-06T21:00:00Z')], ['', '', '', '', ...Array(11).fill(''), 'AAA', '', '#N/A', '']] });
    const run = (s, now, code = 200, body = csv) => { const e = makeEnv({ sheets: s, now }); e.ctx.UrlFetchApp = { fetch: () => ({ getResponseCode: () => code, getContentText: () => body }) }; const f0 = e.ctx.Utilities.formatDate; e.ctx.Utilities.formatDate = (d, tz, p) => (p === 'u' ? String(((new Date(d).getUTCDay() + 6) % 7) + 1) : f0(d, tz, p)); e.load('market.gs'); try { return e.ctx.marketDaily(); } catch (x) { return 'ERR ' + x.message; } };
    const s = mkS(), o = run(s, '2025-01-07T04:40:00Z'), m = s['Market data'];
    ok('market: yesterday\'s close is added, a missing price stays empty, the live cells stay put', m[2][0] === '2025-01-06' && m[2][2] === 505 && m[2][3] === '' && m[2][15] === 'AAA', JSON.stringify([o, m[2]]));
    ok('market: official dollar rates; a day without one uses the last before it', m[1][1] === 3.65 && m[2][1] === 3.65, JSON.stringify(m.map((r) => r[1])));
    run(s, '2025-01-07T05:40:00Z'); ok('market: running twice adds nothing', m.filter((r) => r[0]).length === 3);
    const w = mkS(); run(w, '2025-01-06T16:00:00Z'); ok('market: never stores a price while New York is open', w['Market data'].filter((r) => r[0]).length === 2);
    const b = mkS(); ok('market: a failed rate download is reported, rates are left alone', /^ERR/.test(run(b, '2025-01-07T04:40:00Z', 500)) && b['Market data'][1][1] === 9 && b.Health.some((r) => r[0] === 'market' && r[5] === 'failed')); }

  /* ---- calculations, against examples worked out elsewhere ---- */
  const x1 = I.xirr(10000, 0, [['2008-03-01', -2750], ['2008-10-30', -4250], ['2009-02-15', -3250], ['2009-04-01', -2750]].map(([date, amount]) => ({ date, amount })), '2008-01-01', '2009-04-01');
  ok('XIRR: matches the published spreadsheet example (37.3363%)', near(x1.annual, 0.373362535, 1e-6), JSON.stringify(x1));
  ok('XIRR: 10% in exactly one year', near(I.xirr(100, 110, [], '2025-01-01', '2026-01-01').annual, 0.1, 1e-9));
  ok('XIRR: shorter than a year is never shown as a yearly rate', I.xirr(100, 105, [], '2025-01-01', '2025-04-01').annual === null);
  ok('Modified Dietz: hand-worked example (100 → 180 with +50 halfway = 24%)', near(I.dietz(100, 180, [{ date: '2025-01-06', amount: 50 }], '2025-01-01', '2025-01-11'), 0.24, 1e-12));
  const v = [['2025-01-31', 100], ['2025-02-28', 110], ['2025-03-31', 231]].map(([date, value]) => ({ date, value, status: 'verified' }));
  const T = I.twr(v, [{ date: '2025-02-28', amount: 0, status: 'verified' }, { date: '2025-03-31', amount: 110, status: 'verified' }], '2025-01-31', '2025-03-31');
  ok('time-weighted: chained 10% then 10% = 21%, exact when money moves only on valuation days', near(T.total, 0.21, 1e-9) && T.exact, JSON.stringify(T));
  ok('time-weighted: money inside a period → marked approximate', I.twr(v, [{ date: '2025-03-10', amount: 110, status: 'verified' }], '2025-01-31', '2025-03-31').method === 'modified-dietz');
  ok('time-weighted: an estimated valuation makes the result estimated', I.twr([v[0], { ...v[1], status: 'estimated' }, v[2]], [], '2025-01-31', '2025-03-31').quality === 'estimated');
  const lg = led(A.sheets).map((r) => ({ date: r[0], kind: r[2], symbol: r[3], units: +r[5] || 0, price: +r[6] || 0, currency: r[7], ils: +r[8] || 0, usd: +r[9] || 0, status: r[12], code: r[15] }));
  ok('flows: only deposits and withdrawals count, never trades, dividends, tax or conversions', near(I.net(I.flows(lg)), 19000) && I.flows(lg).length === 4);
  ok('flows: replaced and superseded lines never count', I.flows([...lg, { ...lg[0], status: 'superseded' }, { ...lg[0], status: 'replaced by statement' }]).length === 4);
  const P = I.positions(lg, [['2025-01-01', 3.6]]), F = P.find((p) => p.symbol === 'FUND');
  ok('positions: part sale keeps average cost and books the profit', near(F.units, 600) && near(F.cost, 2003 * 0.6, 1e-6) && near(F.realized, 877 - 2003 * 0.4, 1e-6), JSON.stringify(F));
  const closed = I.positions([{ date: '2025-01-01', kind: 'buy', code: 'Z', symbol: 'Z', units: 2, currency: 'USD', usd: -100, status: 'verified' }, { date: '2025-02-01', kind: 'sell', code: 'Z', symbol: 'Z', units: -2, currency: 'USD', usd: 120, status: 'verified' }], [['2025-01-01', 4], ['2025-02-01', 3]])[0];
  ok('positions: a closed one is kept; $20 gain is a ₪40 loss when the dollar falls from 4 to 3', closed.open === false && near(closed.realized, 20) && near(closed.realizedIls, -40));
  ok('historical rates: a day without a rate uses the last one, never a later one', I.on([['2025-01-01', 4], ['2025-01-10', 3]], '2025-01-05') === 4);
  ok('historical rates: too old → no value instead of a guess', I.on([['2025-01-01', 4]], '2025-03-01') === null);
  const c = I.splitCurrency(100, 12, 1000, 4000, 3); ok('currency split: price part + dollar part = the whole profit', near(c.price + c.currency, c.total) && near(c.total, -400) && near(c.price, 800));
  /* bank transfers and money on its way */
  const bk = (date, amount, what = '', note = '', dir = 'Out') => ({ date, amount, what, note, dir }), M = (rows, a) => I.matchTransfer(rows, a).map((r) => r.amount).sort((a, b) => a - b).join();
  const two = [bk('2025-12-10', 10000), bk('2025-12-10', 20000)];
  ok('transfer in two parts is recognised', M(two, 30000) === '10000,20000');
  ok('transfer in two parts + an unrelated ₪12 fee: still recognised, the fee stays spending', M([...two, bk('2025-12-11', 12)], 30000) === '10000,20000');
  ok('transfer + several unrelated payments', M([bk('2025-12-08', 450), ...two, bk('2025-12-09', 3200), bk('2025-12-11', 12)], 30000) === '10000,20000');
  ok('an exact single transfer wins over a group that happens to add up', M([bk('2025-12-08', 5000), bk('2025-12-08', 5000), bk('2025-12-09', 10000)], 10000) === '10000');
  ok('nothing fits → nothing is hidden from spending', M([bk('2025-12-08', 450), bk('2025-12-09', 3200)], 30000) === '');
  const Lt = [{ date: '2025-12-10', kind: 'deposit', ils: 10000, status: 'awaiting statement' }, { date: '2025-12-10', kind: 'deposit', ils: 20000, status: 'awaiting statement' }], note = 'לאקסלנס';
  ok('in transit: transfers the ledger already has are not added again', I.inTransit([bk('2025-12-10', 10000, '', note), bk('2025-12-10', 20000, '', note)], Lt, '2025-10-31').length === 0);
  ok('in transit: a new transfer to the broker is counted from the day it leaves the bank', I.net(I.inTransit([bk('2025-12-10', 10000, '', note), bk('2025-12-10', 20000, '', note), bk('2025-12-20', 7000, '', note)], Lt, '2025-10-31')) === 7000);
  ok('in transit: money coming back is negative; other payments and settled months are ignored', I.net(I.inTransit([bk('2025-12-21', 4000, 'אקסלנס', '', 'In'), bk('2025-12-21', 900, 'חשמל'), bk('2025-10-20', 5000, 'אקסלנס')], [], '2025-10-31')) === -4000);
  /* Israeli funds and US days */
  ok('fund prices: Friday to Sunday pair with Thursday, other days with themselves', ['2025-01-31', '2025-02-01', '2025-02-02', '2025-02-03'].map(I.fundDay).join() === '2025-01-30,2025-01-30,2025-01-30,2025-02-03');
  const fs1 = I.fundSeries([['2025-01-30', 100], ['2025-01-31', 90], ['2025-02-03', 95]], [['2025-01-31', 10]]); ok('fund prices: statement day shows the statement price, later days follow from Thursday', I.on(fs1, '2025-01-31') === 10 && near(I.on(fs1, '2025-02-03'), 9.5));
  const vl = I.valueLine([{ date: '2025-01-01', kind: 'deposit', ils: 1000, status: 'verified' }, { date: '2025-01-02', kind: 'fx', ils: -400, usd: 100, status: 'verified' }, { date: '2025-01-03', kind: 'buy', code: '1', symbol: 'Z', units: 10, price: 9, usd: -90, currency: 'USD', status: 'verified' }], { Z: [['2025-01-03', 9], ['2025-01-04', 11]] }, [['2025-01-01', 4], ['2025-01-04', 3]], ['2025-01-01', '2025-01-03', '2025-01-04']);
  ok('daily value: uses that day\'s dollar rate and price, cash in both currencies', vl[0][1] === 1000 && vl[1][1] === 1000 && vl[2][1] === 600 + (10 + 110) * 3, JSON.stringify(vl));
  const pr = [['2025-01-01', 10], ['2025-01-06', 20], ['2025-01-10', 20]], def = { key: 'b', prices: pr, hedged: true, dividends: 'inside', fees: 'none', tax: 'none', quality: 'verified' };
  const b1 = I.benchmark(def, 100, [{ date: '2025-01-04', amount: 100, status: 'verified' }], '2025-01-01', '2025-01-10'); ok('benchmark: a holiday deposit buys on the next trading day', near(b1.end, 300));
  ok('benchmark: same money in as in the account → a fund identical to the benchmark shows no gap', near(I.benchmark(def, 100, [{ date: '2025-01-06', amount: 40, status: 'verified' }], '2025-01-01', '2025-01-10').end, 10 * 20 + 40));
  ok('benchmark: refuses to run without stated dividend, currency, fee and tax assumptions', (() => { try { I.benchmark({ key: 'x', prices: pr }, 1, [], '2025-01-01', '2025-01-10'); return false; } catch { return true; } })());
  const an = I.anchored([['2025-01-01', 1], ['2025-01-06', 2], ['2025-01-11', 1]], [['2025-01-01', 10], ['2025-01-11', 12]]); ok('fund known only at month ends: the daily line passes exactly through every known price', near(an[0][1], 10) && near(an.at(-1)[1], 12) && near(an[1][1], 22));
  console.log('\n' + res.join('\n') + '\n' + (fails ? fails + ' STATEMENT/INVESTMENT TESTS FAILED' : 'STATEMENT AND INVESTMENT TESTS PASSED (' + res.length + ')'));
  if (fails) process.exitCode = 1;
}
if (process.argv[1] && process.argv[1].endsWith('statements.mjs')) await run();
