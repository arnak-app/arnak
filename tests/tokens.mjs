// How much an AI has to read for a usual change: the starting version against this folder.  node tests/tokens.mjs [ref]
// It is a calculation, not a recording of real sessions. Both versions get the same two rules:
//   whole    the instructions and every file the task touches, read from start to end (what an AI does when it can't find its way)
//   careful  the instructions, and of a file longer than 12,000 characters only 30 lines before and after each place that must be changed or understood
// Tokens are estimated: 3.5 Latin characters or 1.6 Hebrew letters for one. The writing of the change and the tests are the same in both, and are left out.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { ROOT } from './lib/build.mjs';
const REF = process.argv[2] || 'base', old = (f) => execFileSync('git', ['-C', ROOT, '-c', 'core.autocrlf=false', 'show', REF + ':' + f], { encoding: 'utf8', maxBuffer: 1e8 }), now = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const tokens = (s) => { const he = (s.match(/[\u0590-\u05ff]/g) || []).length; return he / 1.6 + (s.length - he) / 3.5; };
const near = (s, res) => { const L = s.split('\n'), keep = new Set(); for (const re of res) { const hits = L.map((l, i) => (re.test(l) ? i : -1)).filter((i) => i >= 0); if (!hits.length) throw new Error('nothing matches ' + re); for (const h of hits.slice(0, 3)) for (let i = h - 30; i <= h + 30; i++) if (L[i] != null) keep.add(i); } return [...keep].sort((a, b) => a - b).map((i) => L[i]).join('\n'); };
/* the old CLAUDE.md sent every reader to these; an owner's copy also to the upgrade guide */
const B0 = ['CLAUDE.md', 'README.md', 'docs/owners.md', 'docs/setup.md', 'docs/design-checklist.md', 'PRODUCT.md'], A0 = ['CLAUDE.md', 'AGENTS.md'], g = (n) => 'docs/agent/' + n + '.md', H = 'app/index.html', C = 'app/arnak.css', P = 'app/m3.js';
const T = [
  ['Rename a label', [[H, /סיכום/], ['app/modules.js', /סיכום/]], [g('personalize'), ['app/text/en.js', /'common\.summary'/], 'app/personal.example/words.js']],
  ['Change the main color', [[C, /--acc:/], ['app/m3.css', /--acc/]], [g('personalize'), 'app/personal.example/style.css']],
  ['Add an own card to the summary', [[H, /id="summary"/, /dash\.draw\('recent_rows/, /summary: \{/], [C, /\.mn-card\s*\{|\.mn-card\{/], [P, /summary/]], [g('personalize'), 'app/personal.example/extra.js']],
  ['Change the pension page', [[H, /id="pension"/, /dash\.draw\('p_total'/, /dash\.calc\('pension_rows'/], [C, /\.mn-pen/], [P, /pension_rows/]], [g('map'), g('pages'), 'app/ui/pages/pension.js', ['app/ui/phone.js', /pension_rows/], ['app/core/calculations.js', /dash\.calc\('pension_rows'/], ['app/text/en.js', /'pension\.active'/], ['app/styles/base.css', /\.mn-pen/]]],
  ['Change how a figure is worked out', [[H, /dash\.calc\('subs_summary'/, /dash\.loader\('subscriptions'/]], [g('data'), ['app/core/calculations.js', /dash\.calc\('subs_summary'/], ['app/core/loaders.js', /dash\.loader\('subscriptions'/]]],
  ['Change a phone screen', [[P, /D\('bank_now'\)|bank_now/], ['app/m3.css', /\.m3-row/]], [g('phone'), ['app/ui/phone.js', /D\('bank_now'\)|bank_now/], ['app/styles/phone.css', /\.m3-row/], ['app/text/en.js', /'phone\.updated'/]]],
  ['Change the investments chart', [[H, /dash\.draw\('pf_chart'/, /dash\.calc\('pf_line'/], [C, /pf-chart|\.pf-/], ['app/perf.js', /pf_ranges/]], [g('map'), g('investments'), ['app/ui/pages/investments.js', /dash\.draw\('pf_chart'/], ['app/core/calculations.js', /dash\.calc\('pf_line'/], ['app/styles/investments.css', /\.pf-/], ['app/ui/pages/performance.js', /pf_ranges/]]],
  ['Plan an upgrade of a customized copy', ['docs/upgrading.md', 'docs/compatibility.md', 'CHANGELOG.md'], [g('upgrade'), 'docs/upgrading.md']],
];
const sum = (read, list, careful) => Math.round(list.reduce((s, x) => { const [f, ...res] = Array.isArray(x) ? x : [x], t = read(f); return s + tokens(careful && res.length && t.length > 12000 ? near(t, res) : t); }, 0) / 100) / 10;
const k = (n) => n.toFixed(1).padStart(7) + 'k', less = (a, b) => ((b > a ? '+' : '−') + Math.abs(Math.round((1 - b / a) * 100)) + '%').padStart(6), rows = [];
console.log('Tokens an AI reads'.padEnd(40) + ' whole: before     now          careful: before     now');
for (const [name, b, a] of T) { const r = [sum(old, [...B0, ...b]), sum(now, [...A0, ...a]), sum(old, [...B0, ...b], true), sum(now, [...A0, ...a], true)]; rows.push(r); console.log(name.padEnd(40), k(r[0]), k(r[1]), less(r[0], r[1]), '      ', k(r[2]), k(r[3]), less(r[2], r[3])); }
const mid = (i) => { const s = rows.map((r) => r[i]).sort((x, y) => x - y); return (s[3] + s[4]) / 2; }; console.log('Middle'.padEnd(40), k(mid(0)), k(mid(1)), less(mid(0), mid(1)), '      ', k(mid(2)), k(mid(3)), less(mid(2), mid(3)));
console.log('Instructions alone: before ' + sum(old, B0) + 'k, now ' + sum(now, A0) + 'k');
