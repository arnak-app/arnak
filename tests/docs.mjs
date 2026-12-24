// The guides for AI agents must match the code: every file, link, command, calculation and setting they name exists, and the first page stays short.  node tests/docs.mjs
import fs from 'node:fs'; import path from 'node:path'; import { ROOT } from './lib/build.mjs';
let bad = 0; const fail = (f, m) => { console.log('FAIL ' + f + ': ' + m); bad++; }, has = (p) => fs.existsSync(path.join(ROOT, p)), read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const all = (d) => fs.readdirSync(path.join(ROOT, d), { recursive: true }).map((x) => String(x).replaceAll('\\', '/')).filter((x) => /\.(js|css|html)$/.test(x)), APP = all('app'), CODE = APP.filter((x) => !/^(lib|data)\//.test(x)).map((x) => read('app/' + x)).join('\n'), CALC = read('app/core/calculations.js'), OLD = Object.keys(JSON.parse(read('tools/moved-files.json')).moved).filter((x) => x !== 'index.html');
const AGENT = ['AGENTS.md', 'CLAUDE.md', 'SKILL.md', ...fs.readdirSync(path.join(ROOT, 'docs/agent')).map((x) => 'docs/agent/' + x)], REST = ['README.md', 'PRODUCT.md', 'app/personal.example/README.md', ...fs.readdirSync(path.join(ROOT, 'docs')).filter((x) => x.endsWith('.md')).map((x) => 'docs/' + x)];
for (const f of [...AGENT, ...REST]) for (const [, to] of read(f).matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)) if (!/^(https?:|mailto:)/.test(to) && !has(path.posix.join(path.posix.dirname(f), to))) fail(f, 'the link ' + to + ' leads nowhere');
for (const f of AGENT) {
  const t = read(f);
  for (const [, w] of t.matchAll(/`([a-z0-9_./-]+\.(?:js|css|mjs|sh|json|html|md))`/g)) { const name = w.replace(/^app\//, ''); if (!APP.some((x) => x === name || x.endsWith('/' + name) || x.replace('personal.example/', 'personal/') === name) && !has(w) && !has('tests/' + w) && !['personal.js', 'text/xx.js', 'personal/CHANGES.md', 'app/personal/CHANGES.md', 'invest.js', 'arnak.json'].includes(w)) fail(f, 'no file ' + w); }
  for (const [, w] of t.matchAll(/(?:node|sh) ((?:tests|tools)\/[a-z-]+\.(?:mjs|sh))/g)) if (!has(w)) fail(f, 'no command ' + w);
}
const map = read('docs/agent/map.md').split('| Part | File |')[0]; for (const [, w] of map.matchAll(/`([a-z]+_[a-z]+|worth|cash|recent|portfolio|holdings)`/g)) if (!CALC.includes(`dash.calc('${w}'`)) fail('map.md', 'no calculation ' + w);
for (const w of ['removedPages', 'cardBills', 'passThrough', 'dateFormat', 'missing_inv', 'data-draw', 'function hero', 'function section', 'function openSheet', "'common.summary'"]) if (!CODE.includes(w)) fail('guides', 'the code has no ' + w);
for (const [, k] of read('app/personal.example/words.js').matchAll(/'([a-z]+\.[A-Za-z0-9]+)':/g)) if (!read('app/text/en.js').includes(`'${k}':`)) fail('words.js', 'the example names a label that does not exist: ' + k);
const size = read('AGENTS.md').length; if (size > 4000) fail('AGENTS.md', size + ' characters; keep it under 4000, about 1,000 tokens'); for (const f of AGENT.slice(2)) if (read(f).length > 4000) fail(f, 'longer than 4000 characters');
/* documents that describe the app as it is now must use the present paths. Records of older releases keep the old names */
for (const f of ['README.md', 'PRODUCT.md', 'docs/ARCHITECTURE.md', 'docs/owners.md', 'docs/phone-app.md', 'CHANGELOG.md']) for (const o of OLD) if (new RegExp('(?:app/|`)' + o.replaceAll('.', '\\.') + '\\b').test(read(f)) && !APP.some((x) => x === o)) fail(f, 'still names ' + o);
console.log(bad ? bad + ' failed' : 'PASS the guides match the code (' + AGENT.length + ' guides, the first page ' + size + ' characters)'); if (bad) process.exitCode = 1;
