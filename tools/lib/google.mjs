// Packs the app for the owner's own Google Sheet: one page with every file in it, and the text file that the script in the Sheet installs. No libraries, no network.
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import zlib from 'node:zlib'; import { createHash } from 'node:crypto'; import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), HERE = path.join(ROOT, 'apps-script', 'app'), own = (n) => fs.readFileSync(path.join(HERE, n), 'utf8');
const D3 = '<script src="https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js"></script>', TYPE = { svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', woff2: 'font/woff2', woff: 'font/woff' };
const esc = (s) => s.replace(/<\/script/gi, '<\\/script'), once = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('index.html isn\'t as expected: ' + a); return s.split(a).join(b); };

/* an app file without the explanations that stand on lines of their own: they are for people who read the source, and Google's stores hold 1000 KB. Licenses stay, and so does every word of the owner's own files */
const lean = (s) => s.replace(/^[ \t]*\/\*(?!!)(?:(?!\*\/)[\s\S])*\*\/[ \t]*\n/gm, (c) => (/licen[sc]e|copyright|\bMIT\b/i.test(c) ? c : ''));
function files(app) {
  const mine = fs.existsSync(path.join(app, 'personal')) ? 'personal' : 'personal.example', at = (f) => path.join(app, ...f.replace(/^personal\//, mine + '/').split('/'));
  /* the owner's pictures and fonts travel inside the file that names them. A card's picture may also lie beside index.html, as in older versions */
  const pictures = (s) => s.replace(/(["'(])(?:\.\/)?(?:personal\/)?([\w-]+\.(svg|png|jpe?g|webp|gif|woff2?))(?=["')])/g, (all, q, f, e) => { const from = [at('personal/' + f), path.join(app, f)].find((x) => fs.existsSync(x)); return from ? q + 'data:' + TYPE[e] + ';base64,' + fs.readFileSync(from).toString('base64') : all; });
  return { mine, read: (f) => { const s = fs.readFileSync(at(f), 'utf8'); return f.startsWith('personal/') ? pictures(s) : lean(s); } };
}
export function page(app) {
  const { read } = files(app); let h = once(read('index.html'), D3, '\u0002');
  h = h.replace(/<link rel="stylesheet" href="([\w./-]+\.css)">/g, (m, f) => '<style>' + read(f) + '</style>');
  h = h.replace(/<script src="([\w./-]+\.js)"><\/script>/g, (m, f) => { if (f === 'personal/settings.js') return '<script id="my-settings"></script>'; const s = f === 'platform/claude/connector.js' ? own('connector.js') : read(f).replaceAll("s.src = 'lib/gridstack.js'", "s.src = window.ARNAK_FILE('gridstack.js', 'text/javascript')").replaceAll("l.href = 'lib/gridstack.css'", "l.href = window.ARNAK_FILE('gridstack.css', 'text/css')"); return '<script data-f="' + f + '">' + esc(s) + '</script>'; });
  h = h.replace('\u0002', () => '<script>' + esc(own('d3.min.js')) + `</script><script>window.ARNAK_FILE=(n,t)=>URL.createObjectURL(new Blob([document.getElementById('file-'+n).textContent.replace(/<\\\\\\/script/g,'</scr'+'ipt')],{type:t}));</script>`);
  h = h.replace('<body>', () => '<body>' + ['js', 'css'].map((e) => `<script type="text/plain" id="file-gridstack.${e}">${esc(read('lib/gridstack.' + e))}</script>`).join('') + `<script type="text/plain" id="ask-skill">${esc(own('ask-skill.md'))}</script>`);
  const left = h.match(/<(?:script|link)[^>]*(?:src|href)="(?!https?:|data:|#)[^"]*\.(?:js|css)"/g); if (left) throw new Error('Not packed: ' + left.join(', ')); return h;
}
/* what the Summary is worked out from is asked for first, the rest after it. A tab missing from this list only comes a moment later */
const SUMMARY = 'Investments|Live prices|Ledger|Holdings|Statement positions|Market data|Lots|Bank|Accounts|Activity|Positions|Securities|Rates|Prices|Imports|Portfolio history|Transactions|Debts|Income|Health|Subscriptions'.split('|');
export function groups(app) {
  const s = fs.readFileSync(path.join(app, 'core', 'engine.js'), 'utf8'), pick = (n) => { const m = new RegExp('const ' + n + ' = (\\{[\\s\\S]*?\\});').exec(s); if (!m) throw new Error('core/engine.js has no list ' + n); return Object.values(vm.runInNewContext('(' + m[1] + ')')); };
  const all = [...pick('DS'), ...pick('BOOK')], first = (r) => SUMMARY.includes(r.split('!')[0].replace(/^'|'$/g, '')); return [all.filter(first), all.filter((r) => !first(r))];
}
/* the hidden tab Index: for each tab, how many cells hold something below the headings, and the headings. A tab with only headings then needn't be opened */
export const index = (names) => names.map((n, i) => { const q = (a) => `INDIRECT("'"&A${i + 1}&"'!${a}")`; return [n, `=COUNTA(OFFSET(${q('A1')},0,0,ROWS(${q('A:A')}),COLUMNS(${q('1:1')})))-COUNTA(${q('1:1')})`, `=TEXTJOIN(CHAR(9),FALSE,${q('1:1')})`]; });
export const script = () => own('Code.gs');
/* the first setup, sent ahead of the app to a Sheet that has no owner yet */
const SETUP = ['text/setup.js', 'text/ideas.js', 'setup/look.js', 'setup/setup.js'];
/* settings: the owner's own, or '' for an app that asks its owner at the first opening. tabs: those a Sheet should have */
export function pack({ app, version, tabs, settings = true, currency = '' }) {
  const html = page(app), sha = createHash('sha256').update(html).digest('hex'), G = groups(app), names = [...new Set([...G.flat().map((r) => r.split('!')[0].replace(/^'|'$/g, '')), ...tabs.map((t) => t.name)])].filter((n) => n !== 'Arnak');
  const v = version + '-' + sha.slice(0, 8), { read } = files(app), text = settings ? read('personal/settings.js') : '', p = { html, groups: G, setup: SETUP.map((f) => read(f)).join('\n'), shell: own('opening.css').replace(/\/\*[\s\S]*?\*\/\n?/g, '').trim(), loader: esc(own('loader.js')), index: index(names), tabs, settings: text, currency };
  const b64 = zlib.gzipSync(Buffer.from(JSON.stringify(p)), { level: 9 }).toString('base64');
  return { version: v, sha, b64, p, file: ['ARNAK APP 1', v, sha, b64, ''].join('\n') };
}
/* the same, already in place in a new Sheet: its hidden tabs, as the script would write them */
export function inside(k) {
  const cut = (t) => t.match(/[\s\S]{1,30000}/g).map((x) => 'x' + x), row = (key, v) => [key, ...cut(JSON.stringify(v))], text = (rows) => rows.map((r) => r.map((v) => ({ v, as: 'text' }))), parts = cut(k.b64), wide = (rows) => Array.from({ length: Math.max(...rows.map((r) => r.length)) }, () => ({ h: '', as: 'text' }));
  const boot = { version: k.version, previous: '', sha: k.sha, groups: k.p.groups, setup: k.p.setup, shell: k.p.shell, loader: k.p.loader }, data = [row('boot', boot), ...(k.p.settings ? [row('settings', k.p.settings)] : [])], code = [[k.version, k.sha, String(parts.length), ...parts]];
  return [{ name: 'Index', hidden: true, bare: true, columns: [{ h: '' }, { h: '' }, { h: '' }], rows: k.p.index.map(([n, ...f]) => [n, ...f.map((x) => ({ f: x.slice(1) }))]) }, { name: 'App data', hidden: true, bare: true, columns: wide(data), rows: text(data) }, { name: 'App code', hidden: true, bare: true, columns: wide(code), rows: text(code) }];
}
