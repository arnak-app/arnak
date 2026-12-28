#!/usr/bin/env node
// Sets up, checks and upgrades one owner's Arnak in a folder of its own. Works offline, needs only Node.js, and copies files as they are: no AI writes the app again.
// It never opens a Google account, never publishes, and never writes into a folder it didn't make. What is still to do is kept in FOLDER/arnak.json, so it can stop anywhere and go on.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import vm from 'node:vm'; import { createHash, randomBytes } from 'node:crypto'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { workbook, compare, about, STARTER, CHECK_NUMBER } from './lib/sheet.mjs'; import { pack, inside as withApp, script } from './lib/google.mjs'; import { stage, pageOf } from './upgrade-stage.mjs';

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PARTS = ['app', 'docs', 'tools', 'starter', 'apps-script', 'bank-extension', 'demo', 'tests', 'AGENTS.md', 'CLAUDE.md', 'README.md', 'PRODUCT.md', 'CHANGELOG.md', 'LICENSE', 'THIRD_PARTY_NOTICES.md'];
/* never copied: what a person or a test run left in a working copy */
export const SKIP = /(^|\/)(node_modules|\.out|\.git|\.DS_Store)(\/|$)|^app\/personal(\/|$)|^app\/personal\.js$|\.log$/;
const PAGES = ['globe', 'subs', 'ins', 'pension', 'year', 'stocks', 'bank'];
const CURRENCY = { US: 'USD', CA: 'CAD', GB: 'GBP', IL: 'ILS', AU: 'AUD', NZ: 'NZD', CH: 'CHF', LI: 'CHF', SE: 'SEK', NO: 'NOK', DK: 'DKK', IS: 'ISK', PL: 'PLN', CZ: 'CZK', HU: 'HUF', RO: 'RON', TR: 'TRY', UA: 'UAH', JP: 'JPY', CN: 'CNY', HK: 'HKD', TW: 'TWD', KR: 'KRW', SG: 'SGD', IN: 'INR', TH: 'THB', MY: 'MYR', ID: 'IDR', PH: 'PHP', VN: 'VND', AE: 'AED', SA: 'SAR', QA: 'QAR', EG: 'EGP', ZA: 'ZAR', KE: 'KES', NG: 'NGN', BR: 'BRL', MX: 'MXN', AR: 'ARS', CL: 'CLP', CO: 'COP', PE: 'PEN', ...Object.fromEntries('AT BE CY DE EE ES FI FR GR HR IE IT LT LU LV MT NL PT SI SK'.split(' ').map((c) => [c, 'EUR'])) };

/* the name people know, where several places keep the same time */
const BIG = ['New_York', 'Chicago', 'Denver', 'Phoenix', 'Los_Angeles', 'Anchorage', 'Toronto', 'Winnipeg', 'Edmonton', 'Vancouver', 'Halifax', 'Sao_Paulo', 'Mexico_City'].map((c) => 'America/' + c).concat('Australia/Sydney', 'Australia/Brisbane', 'Australia/Perth', 'Australia/Adelaide', 'Europe/Madrid', 'Europe/Lisbon', 'Pacific/Auckland', 'Pacific/Honolulu', 'Asia/Jakarta');
const clock = (t) => [0, 6].map((m) => new Date(Date.UTC(2026, m, 15)).toLocaleString('en-GB', { timeZone: t })).join();

const STOP = (text, code = 1) => Object.assign(new Error(text), { code });
const sum = (f) => createHash('sha256').update(fs.readFileSync(f)).digest('hex').slice(0, 16);
const walk = (dir, pre = '') => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name), pre + e.name + '/') : [pre + e.name])).sort();
const prints = (dir) => Object.fromEntries(walk(dir).map((n) => [n, sum(path.join(dir, n))]));
const versionOf = (app) => { for (const n of ['core/version.js', 'version.js']) { const f = path.join(app, n), m = fs.existsSync(f) && /\bv:\s*'([^']+)'/.exec(fs.readFileSync(f, 'utf8')); if (m) return m[1]; } return 'unknown'; };
const build = (root) => { try { return JSON.parse(fs.readFileSync(path.join(root, 'release.json'), 'utf8')).build || ''; } catch { return ''; } };
const now = () => new Date().toISOString();
const inside = (a, b) => (path.resolve(a) + path.sep).startsWith(path.resolve(b) + path.sep);

/* ---------- the record: FOLDER/arnak.json. Private, never published ---------- */
const recordFile = (folder) => path.join(folder, 'arnak.json');
export function read(folder) { const f = recordFile(folder); if (!fs.existsSync(f)) throw STOP('No arnak.json in ' + folder + '. Run status first.'); try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { throw STOP(f + ' can\'t be read. Nothing was changed.'); } }
function save(folder, r) { const f = recordFile(folder); fs.writeFileSync(f + '.new', JSON.stringify(r, null, 1) + '\n'); fs.renameSync(f + '.new', f); }
/* where this computer's installations are, so that the next conversation finds them. Only folder names */
const HOME = () => path.join(process.env.ARNAK_HOME || path.join(os.homedir(), '.arnak'), 'folders.json');
const known = () => { try { return JSON.parse(fs.readFileSync(HOME(), 'utf8')).filter((f) => fs.existsSync(recordFile(f))); } catch { return []; } };
const remember = (folder) => { try { const l = known(); if (!l.includes(folder)) { fs.mkdirSync(path.dirname(HOME()), { recursive: true }); fs.writeFileSync(HOME(), JSON.stringify([...l, folder], null, 1) + '\n'); } } catch { /* a home folder that can't be written: status then needs the folder's name */ } };

/* ---------- what is left to do ---------- */
const SHEET_NAME = 'Arnak';
export function begin(folder, what) { const r = read(folder); if (!['sheet', 'page'].includes(what)) throw STOP('begin FOLDER sheet, or begin FOLDER page'); if (what === 'sheet' ? settings(folder).sheetId : r.links.artifact || r.links.page) throw STOP('There is one already. Nothing to make.', 3); if (r.begun?.[what]) throw STOP('Begun before, at ' + r.begun[what] + '. Look whether it exists: status "' + folder + '"', 3); r.begun = { ...r.begun, [what]: now() }; save(folder, r); }
export function left(folder, r = read(folder)) {
  const s = settings(folder), out = [];
  /* something was begun and never noted: it may exist already. Look before making a second one */
  const begun = r.begun || {};
  if (!s.sheetId) out.push(r.existing ? 'SHEET  Ask for the link of the Sheet they already use, then: connect FOLDER --sheet LINK'
    : (begun.sheet ? `SHEET  An upload was begun at ${begun.sheet}. Look for it first: a Google Sheet called "${SHEET_NAME}" in their Drive, whose cell B6 of the tab Arnak is ${r.setup}. Found: connect it. Only if there is none: ` : 'SHEET  begin FOLDER sheet, then ') + `upload "Arnak Sheet.xlsx" as a Google Sheet called "${SHEET_NAME}". Then: connect FOLDER --sheet LINK --number "what cell B4 of the tab Arnak shows"`);
  if (!r.links.artifact && !r.links.page) out.push((begun.page ? `PAGE   Publishing was begun at ${begun.page}. Look for a page called "Arnak" among their own first, and connect it if it is there. Only if there is none, after their yes: ` : 'PAGE   In the Sheet: Extensions, Apps Script, paste "Arnak script.txt", Deploy as a web app for only themselves (docs/agent/install-files.md). Then: connect FOLDER --page LINK. Or inside Claude, after their yes: begin FOLDER page, ') + 'page FOLDER, publish privately, and: connect FOLDER --artifact LINK');
  return out;
}

/* ---------- settings ---------- */
const settingsFile = (folder) => ['personal/settings.js', 'personal.js'].map((n) => path.join(folder, 'app', ...n.split('/'))).find((f) => fs.existsSync(f));
function settings(folder) {
  const f = settingsFile(folder); if (!f) throw STOP('The personal settings are missing: app/personal/settings.js'); const box = { window: {} };
  try { vm.runInNewContext(fs.readFileSync(f, 'utf8'), box, { timeout: 2000 }); } catch (e) { throw STOP('personal/settings.js has a mistake in it: ' + e.message); }
  const me = box.window.ARNAK_ME; if (!me) throw STOP('personal/settings.js sets no ARNAK_ME'); return { ...me, sheetId: /^YOUR_/.test(me.sheetId || '') ? '' : me.sheetId || '' };
}
const q = (s) => "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/[\r\n\u2028\u2029]+/g, ' ') + "'";
export function region(o) {
  const country = String(o.country || '').toUpperCase(); if (!/^[A-Z]{2}$/.test(country)) throw STOP('Which country? --country US (two letters)');
  const language = o.language || (country === 'IL' ? 'he' : 'en'); if (!['en', 'he'].includes(language)) throw STOP('The app speaks English (en) and Hebrew (he). Choose one with --language');
  const currency = (o.currency || CURRENCY[country] || '').toUpperCase(); if (!/^[A-Z]{3}$/.test(currency)) throw STOP('Which currency will the Sheet be kept in? --currency USD');
  let zone = o.timezone, many = []; if (!zone) { const l = new Intl.Locale('und-' + country), z = (l.getTimeZones ? l.getTimeZones() : l.timeZones) || [], here = Intl.DateTimeFormat().resolvedOptions().timeZone; many = z; zone = z.includes(here) ? here : z.length && z.every((t) => clock(t) === clock(z[0])) ? z[0] : ''; }
  if (!zone) throw STOP(country + ' has more than one time zone. Which one? --timezone' + (many.length ? ', one of: ' + [...new Map([...many].sort((a, b) => BIG.includes(a) - BIG.includes(b)).map((t) => [clock(t), t])).values()].join(', ') : ' America/New_York')); try { new Intl.DateTimeFormat('en', { timeZone: zone }); } catch { throw STOP('Not a time zone: ' + zone); }
  return { language, currency, country, timeZone: zone };
}
/* the bank and the broker on the screens, until the owner names theirs. As in a copied Sheet (apps-script/app/Code.gs) */
const NAMES = (language) => (language === 'he' ? ['הבנק שלי', 'הברוקר שלי'] : ['My bank', 'My broker']), OURS = "/* Arnak · this owner's settings.";
function writeSettings(o) {
  const name = String(o.name || '').trim(); if (!name) throw STOP('What should the app call them? --name "Dana"'); const r = region(o);
  const without = String(o.without || '').split(',').map((x) => x.trim()).filter(Boolean), odd = without.filter((x) => !PAGES.includes(x)); if (odd.length) throw STOP('No page called ' + odd.join(', ') + '. Pages that can be left out: ' + PAGES.join(', '));
  return `${OURS} Only this folder (app/personal/) is theirs: an upgrade never changes it. Every other setting, with examples: ../personal.example/settings.js */
window.ARNAK_ME = {
  name: ${q(name)}, firstName: ${q(name.split(/\s+/)[0])}, nameEn: ${q(name.split(/\s+/)[0])}, email: ${q(o.email || '')}, photo: '',
  sheetId: 'YOUR_GOOGLE_SHEET_ID',
  region: { ${Object.entries(r).map(([k, v]) => `${k}: ${q(v)}`).join(', ')} },
  book: true,                    // accounts in several currencies, debts and file imports: docs/book.md${without.length ? `\n  removedPages: [${without.map(q).join(', ')}],` : ''}
  bankName: ${q(o.bank || NAMES(r.language)[0])}, brokerName: ${q(o.broker || NAMES(r.language)[1])},          // names on the screens
  cardOrder: [], cards: {}, alerts: [],
  ai: { owner: "the owner's" },
};
`;
}

/* ---------- copying ---------- */
function copyRelease(from, to) {
  for (const part of PARTS) { const f = path.join(from, part); if (!fs.existsSync(f)) { if (part === 'app' || part === 'tools' || part === 'starter') throw STOP('This copy of the skill is not complete: ' + part + ' is missing. Install the skill again.'); continue; }
    fs.cpSync(f, path.join(to, part), { recursive: true, filter: (x) => !SKIP.test(path.relative(from, x).replaceAll('\\', '/')) }); }
  if (fs.existsSync(path.join(from, 'release.json'))) fs.copyFileSync(path.join(from, 'release.json'), path.join(to, 'release.json'));
}
const IGNORE = '# this folder holds one person\'s own Arnak: nothing of it belongs in a public place\napp/personal/\narnak.json\nrelease.json\n*.xlsx\nArnak script.txt\nArnak app.txt\npreview/\npage/\nbackups/\nupgrade/\n.original/\nnode_modules/\n';
function target(folder) {
  const f = path.resolve(folder || ''); if (!folder) throw STOP('Which folder? For example: new "' + path.join(os.homedir(), 'Arnak') + '" --name Dana --country US');
  if (inside(f, ROOT) || inside(ROOT, f)) throw STOP('Choose a folder outside the skill\'s own: an update of the skill replaces everything in it.');
  if (fs.existsSync(recordFile(f))) throw STOP('There is an Arnak in this folder already. Nothing was changed. Go on with: status "' + f + '"', 3);
  if (fs.existsSync(f) && fs.readdirSync(f).length) throw STOP(['app/index.html', 'index.html'].some((n) => fs.existsSync(path.join(f, n))) ? 'This folder holds an Arnak made in another way. Nothing was changed. Keep it, and use adopt with a new, empty folder.' : 'This folder isn\'t empty. Nothing was changed. Choose a new one.', 3);
  return f;
}
/* everything is made beside the folder and moved there at the end: a stop in the middle leaves no half installation */
function make(f, fill) {
  const part = f + '.part'; fs.rmSync(part, { recursive: true, force: true }); fs.mkdirSync(part, { recursive: true });
  try { copyRelease(ROOT, part); fs.writeFileSync(path.join(part, '.gitignore'), IGNORE); save(part, fill(part)); if (fs.existsSync(f)) fs.rmdirSync(f); fs.renameSync(part, f); } catch (e) { fs.rmSync(part, { recursive: true, force: true }); throw e; }
  remember(f);
}

/* the owner's Arnak as files for Google: the script to paste, the app to install, and with `setup` a Sheet with every tab and the app already in it */
export function google(folder, { version = versionOf(path.join(folder, 'app')), setup = '', currency = '', settings: mine = true } = {}) {
  const k = pack({ app: path.join(folder, 'app'), version, tabs: [...STARTER.tabs, about(currency, setup)], settings: mine, currency }), put = (n, x) => fs.writeFileSync(path.join(folder, n), x);
  put('Arnak script.txt', script()); put('Arnak app.txt', k.file); if (setup) put('Arnak Sheet.xlsx', workbook({ currency, setup, more: withApp(k) })); return k;
}
/* the ready-made Sheet that people copy: every tab, the app, nobody's settings, and the steps in its first tab. Made from the clean release only. It publishes nothing */
/* the steps in the ready-made Sheet: one tab for each language, a picture for each step (starter/steps.json, tools/step-pictures.mjs) */
function steps() {
  return Object.entries(JSON.parse(fs.readFileSync(path.join(ROOT, 'starter', 'steps.json'), 'utf8'))).map(([lang, t]) => {
    const right = lang === 'he', as = (n) => n + (right ? 'Right' : ''), rows = [], heights = [], pictures = [], add = (h, v, look) => { heights.push(h); rows.push(['', v ? { v, as: as(look) } : '']); };
    add(48, t.title, 'title'); add(36, t.intro, 'note'); add(72, t.terms, 'note');
    t.steps.forEach(([what, note], i) => { add(14); add(30, `${i + 1}. ${what}`, 'step'); add(36, note, 'note'); pictures.push({ row: rows.length, column: 1, file: path.join(ROOT, 'starter', 'steps', lang, (i + 1) + '.png'), w: 620, h: 230, says: what }); add(178); });
    for (const [what, note] of t.after) { add(14); add(30, what, 'step'); add(note.length > 180 ? 54 : 36, note, 'note'); }
    return { name: t.tab, bare: true, plain: true, right, columns: [{ h: '', w: 3 }, { h: '', w: 90 }], rows, heights, pictures };
  });
}
export function template(out) {
  const f = path.resolve(out || ''); if (!out || inside(f, ROOT) || (fs.existsSync(f) && fs.readdirSync(f).length)) throw STOP('Give a new, empty folder outside the skill\'s own.');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'arnak-template-')); try {
    fs.cpSync(path.join(ROOT, 'app'), path.join(tmp, 'app'), { recursive: true, filter: (x) => !SKIP.test(path.relative(ROOT, x).replaceAll('\\', '/')) }); const k = pack({ app: path.join(tmp, 'app'), version: versionOf(path.join(tmp, 'app')), tabs: [...STARTER.tabs, about('', '')], settings: false });
    fs.mkdirSync(f, { recursive: true }); fs.writeFileSync(path.join(f, 'Arnak template.xlsx'), workbook({ before: steps(), more: withApp(k) }));
    fs.writeFileSync(path.join(f, 'Arnak script.txt'), script()); fs.writeFileSync(path.join(f, 'Arnak app.txt'), k.file); fs.copyFileSync(path.join(ROOT, 'apps-script', 'app', 'appsscript.json'), path.join(f, 'appsscript.json')); return k.version;
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
export function create(folder, o = {}) {
  const f = target(folder), text = writeSettings(o), r = region(o), setup = randomBytes(4).toString('hex');
  make(f, (p) => {
    const mine = path.join(p, 'app', 'personal'); fs.cpSync(path.join(p, 'app', 'personal.example'), mine, { recursive: true, filter: (x) => !/README\.md$/.test(x) }); fs.writeFileSync(path.join(mine, 'settings.js'), text);
    google(p, { setup, currency: r.currency, version: versionOf(path.join(ROOT, 'app')) });
    return { arnak: 1, version: versionOf(path.join(ROOT, 'app')), build: build(ROOT), setup, created: now(), existing: false, links: { sheet: '', artifact: '', driveFolder: '', archive: '', scripts: [], automations: [] }, published: {} };
  });
  fs.cpSync(path.join(ROOT, 'app'), path.join(f, '.original', 'app'), { recursive: true, filter: (x) => !SKIP.test(path.relative(ROOT, x).replaceAll('\\', '/')) }); return f;
}
/* an Arnak that already runs, from before this tool or from another computer: its app comes in exactly as it is, and its Sheet, folder and automations are written down, not made again */
export function adopt(folder, o = {}) {
  const f = target(folder), app = path.resolve(o.app || ''); if (!o.app || !fs.existsSync(path.join(app, 'index.html'))) throw STOP('Give a copy of the app they use now: --app FOLDER (the one with index.html)');
  if (inside(f, app) || inside(app, f)) throw STOP('The new folder and the copy of the app must be apart.'); if (o.original && !fs.existsSync(path.join(o.original, 'index.html'))) throw STOP('--original has no index.html');
  make(f, (p) => {
    fs.rmSync(path.join(p, 'app'), { recursive: true }); fs.cpSync(app, path.join(p, 'app'), { recursive: true }); if (o.original) fs.cpSync(path.resolve(o.original), path.join(p, '.original', 'app'), { recursive: true });
    const id = settings(p).sheetId; return { arnak: 1, version: versionOf(app), build: '', created: now(), existing: true, links: { sheet: id, artifact: '', driveFolder: '', archive: '', scripts: [], automations: [] }, published: prints(path.join(p, 'app')) };
  }); return f;
}

/* ---------- links ---------- */
const sheetId = (s) => { const m = /\/spreadsheets\/d\/([A-Za-z0-9_-]{20,})/.exec(s) || /^([A-Za-z0-9_-]{20,})$/.exec(String(s).trim()); if (!m) throw STOP('That isn\'t the link of a Google Sheet.'); return m[1]; };
export function connect(folder, o = {}) {
  const r = read(folder), said = [];
  if (o.sheet) {
    const id = sheetId(o.sheet), have = settings(folder).sheetId, f = settingsFile(folder); if (have && have !== id && !o.replace) throw STOP('Another Sheet is connected. Nothing was changed. Only if the owner wants to change it: add --replace', 3);
    const s = fs.readFileSync(f, 'utf8'), n = s.replace(/(\bsheetId:\s*)(['"])[^'"\n]*\2/, (all, a) => a + q(id)); if (have !== id && n === s) throw STOP('personal/settings.js has no sheetId line to fill in. Add: sheetId: ' + q(id)); fs.writeFileSync(f, n); r.links.sheet = id; said.push('Sheet connected');
  }
  if (o.number) {
    const m = /^\D*1(?:[.,'’\s\u00a0\u202f]?)234([.,])50?\D*$/.exec(o.number); if (!m) throw STOP('Cell B4 of the tab Arnak should show ' + CHECK_NUMBER + ' in some form, not "' + o.number + '". Is it the right Sheet?');
    const f = settingsFile(folder), s = fs.readFileSync(f, 'utf8'), had = /\bdecimal:\s*'[.,]'/; const n = had.test(s) ? s.replace(had, 'decimal: ' + q(m[1])) : s.replace(/(\bregion:\s*\{[^}\n]*?)\s*\}/, (all, a) => a + ', decimal: ' + q(m[1]) + ' }'); if (!had.test(n)) throw STOP('personal/settings.js has no region line. Add decimal: ' + q(m[1]) + ' to region.'); fs.writeFileSync(f, n); said.push('Amounts are written with "' + m[1] + '"');
  }
  if (o.artifact) { r.links.artifact = String(o.artifact); r.published = Object.fromEntries(Object.entries(served(folder)).map(([n, f]) => [n, sum(f)])); said.push('Page noted'); }
  if (o.page) { if (!/^https:\/\/script\.google\.com\/(a\/macros\/[^/]+|macros)\/s\/[\w-]+\/exec\b/.test(o.page)) throw STOP('That isn\'t the web app\'s address. It starts with https://script.google.com/macros/s/ and ends with /exec'); r.links.page = String(o.page); said.push('Page noted'); }
  if (o['drive-folder']) { r.links.driveFolder = String(o['drive-folder']); said.push('Drive folder noted'); } if (o.archive) { r.links.archive = String(o.archive); said.push('Statement archive noted'); }
  for (const [k, at] of [['script', 'scripts'], ['automation', 'automations']]) if (o[k]) { for (const v of [o[k]].flat()) if (!r.links[at].includes(v)) r.links[at].push(v); said.push(k + ' noted'); }
  if (!said.length) throw STOP('Nothing to connect. Use --sheet, --number, --page, --artifact, --drive-folder, --archive, --script or --automation'); save(folder, r); settings(folder); return said;
}

/* ---------- checks and the page ---------- */
export function check(folder) {
  const r = read(folder), app = path.join(folder, 'app'), bad = [], s = settings(folder), html = fs.readFileSync(path.join(app, 'index.html'), 'utf8');
  for (const [, n] of html.matchAll(/(?:src|href)="(?!https?:|data:|#|\/)([^"{]+\.(?:js|css))"/g)) if (!fs.existsSync(path.join(app, n))) bad.push('Missing file: app/' + n);
  if (!s.region && !r.existing) bad.push('personal/settings.js has no region'); if (r.links.sheet && s.sheetId !== r.links.sheet) bad.push('The Sheet in personal/settings.js is not the one in arnak.json');
  const O = path.join(folder, '.original', 'app'), changed = []; if (fs.existsSync(O)) { const a = prints(O), b = prints(app); for (const n of Object.keys(a)) if (!n.startsWith('personal') && a[n] !== b[n]) (b[n] ? changed : bad).push(b[n] ? n : 'Missing file: app/' + n); }
  return { bad, changed, left: left(folder, r), version: r.version };
}
/* what the page may use. Only what the basic app needs; more can be added later */
export const NEEDS = { db: {}, user: {}, sample: { images: true }, mcp: { servers: [{ server: 'Google Sheets', tools: ['get_values', 'update_values', 'append_values'] }] } };
/* Where the page takes the stock files from. A release that also exists on a public file server (cdn in release.json) needs only a few files of its own: index.html, the personal folder and what the owner changed.
   Everything else is loaded from that one version, and the browser refuses a file that isn't the same to the byte (integrity). Claude reads every file before it publishes it, so this decides what a setup costs: about 1.4 MB or about 30 KB */
function served(folder) {
  const app = path.resolve(folder, 'app'), mine = prints(app), all = Object.keys(mine).filter((n) => !n.startsWith('personal.example/') && !n.endsWith('.md')), local = Object.fromEntries(all.map((n) => [n, path.join(app, ...n.split('/'))]));
  let cdn = ''; try { cdn = JSON.parse(fs.readFileSync(path.join(folder, 'release.json'), 'utf8')).cdn || ''; } catch { /* a copy without one */ } const O = path.join(folder, '.original', 'app'); if (!/^https:\/\/[^"<>\s]+\/$/.test(cdn) || !fs.existsSync(O)) return local;
  const was = prints(O), stock = new Set(all.filter((n) => was[n] === mine[n] && n !== 'index.html')), sri = (n) => 'sha384-' + createHash('sha384').update(fs.readFileSync(local[n])).digest('base64'), from = (n) => `"${cdn}${n}" integrity="${sri(n)}" crossorigin="anonymous"`;
  let html = fs.readFileSync(local['index.html'], 'utf8').replace(/(<link rel="stylesheet" href=|<script src=)"([^":]+)"/g, (tag, start, n) => (stock.has(n) ? start + from(n) : tag));
  /* the one library the app fetches by itself, by a path that only exists beside the page */
  if (stock.has('lib/gridstack.js') && stock.has('lib/gridstack.css')) html = html.replace('</head>', `<link rel="stylesheet" href=${from('lib/gridstack.css')}>\n<script src=${from('lib/gridstack.js')}></script>\n</head>`);
  const out = path.join(folder, 'page'); fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'index.html'), html);
  return { 'index.html': path.resolve(out, 'index.html'), ...Object.fromEntries(all.filter((n) => n !== 'index.html' && !stock.has(n)).map((n) => [n, local[n]])) };
}
export function page(folder) {
  const r = read(folder), c = check(folder); if (c.bad.length) throw STOP(c.bad.join('\n')); if (!settings(folder).sheetId) throw STOP('Connect the Sheet first.');
  const now = served(folder), was = r.published || {}, files = Object.keys(now).filter((n) => sum(now[n]) !== was[n]).map((n) => ({ as: n, path: now[n] }));
  return { files, bytes: files.reduce((t, f) => t + fs.statSync(f.path).size, 0), remove: Object.keys(was).filter((n) => !now[n] && !n.startsWith('personal.example/') && !n.endsWith('.md')), first: !r.links.artifact, capabilities: NEEDS };
}
/* the owner's own app with a few invented rows, opened from the disk: no account needed */
export function preview(folder, day = new Date()) {
  read(folder); const out = path.join(folder, 'preview'), app = path.join(folder, 'app'); fs.rmSync(out, { recursive: true, force: true }); fs.cpSync(app, out, { recursive: true, filter: (x) => !/^personal\.example/.test(path.relative(app, x)) });
  const d = day.toISOString().slice(0, 10), tabs = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(ROOT, 'starter', 'sheet.json'), 'utf8')).tabs.map((t) => [t.name, [t.columns.map((c) => c.h), ...(t.rows || []).map((x) => x.map(String))]]));
  tabs.Transactions.push([d, 'Example bookshop', 'Two books', '40.00', 'Shopping', 'Example', '0000', ''], [d, 'Example shoes', 'Running shoes', '60.00', 'Shopping', 'Example', '0000', '']); tabs.Income.push([d, 'Example employer', '1000.00', 'Salary', '']); tabs.Bank.push([d, '09:00', 'Example employer', '1000.00', 'In', '1500.00', 'Example bank', '']);
  fs.writeFileSync(path.join(out, 'demo-data.js'), 'window.ARNAK_DEMO=' + JSON.stringify({ tabs, now: day.toISOString() }).replace(/</g, '\\u003c') + ';\n'); fs.copyFileSync(path.join(ROOT, 'demo', 'connector.js'), path.join(out, 'demo-connector.js'));
  const f = path.join(out, 'index.html'), tag = '<script src="platform/claude/connector.js"></script>', s = fs.readFileSync(f, 'utf8'); if (s.split(tag).length !== 2) throw STOP('A preview isn\'t possible for this older version. Upgrade first.'); fs.writeFileSync(f, s.replace(tag, '<script src="demo-data.js"></script>\n<script src="demo-connector.js"></script>')); return f;
}

/* ---------- a newer version ---------- */
const LIST = (folder) => path.join(folder, 'upgrade', 'left.json');
export function upgrade(folder) {
  const r = read(folder), O = path.join(folder, '.original', 'app'), S = path.join(folder, 'upgrade', 'app'); if (inside(ROOT, folder)) throw STOP('Run this from the new skill, not from the owner\'s folder.');
  if (!fs.existsSync(O)) throw STOP('It isn\'t known which release this copy was made from. Nothing was changed. Find the public release and give it with adopt --original, or follow docs/upgrading.md by hand.', 3);
  /* the skill may be a working copy with somebody's own settings in it: they must not come along */
  const clean = fs.mkdtempSync(path.join(os.tmpdir(), 'arnak-release-')); try { fs.cpSync(path.join(ROOT, 'app'), path.join(clean, 'app'), { recursive: true, filter: (x) => !SKIP.test(path.relative(ROOT, x).replaceAll('\\', '/')) });
    if (JSON.stringify(prints(path.join(clean, 'app'))) === JSON.stringify(prints(O))) return { same: true, version: r.version };
    fs.rmSync(path.join(folder, 'upgrade'), { recursive: true, force: true }); const R = stage(path.join(clean, 'app'), path.join(folder, 'app'), O, S); const named = nameThem(folder, S), open = [...R.byHand.map(([n, w]) => `EDIT BY HAND ${n}: ${w}`), ...R.decide.filter(([n]) => !R.pages.includes(pageOf(n))).map(([n, w]) => `ASK THE OWNER ${n}: ${w}`)];
    fs.writeFileSync(LIST(folder), JSON.stringify({ from: r.version, to: versionOf(S), release: prints(path.join(clean, 'app')), open, pages: R.pages }, null, 1) + '\n'); return { named, from: r.version, to: versionOf(S), kept: R.personal.length + R.added.length, merged: R.merged.map((x) => x[1]), open, pages: R.pages, pictures: R.pictures.length, inCode: R.inCode, gone: R.gone };
  } finally { fs.rmSync(clean, { recursive: true, force: true }); }
}
/* settings that new() wrote for an owner in Israel had no names of a bank and a broker until 2026.12.9, and the screens showed the example owner's. An Arnak made in another way keeps what it shows */
function nameThem(folder, S) {
  const f = path.join(S, 'personal', 'settings.js'); if (!fs.existsSync(f) || !fs.readFileSync(f, 'utf8').startsWith(OURS)) return; const me = settings(path.join(folder, 'upgrade')), k = ['bankName', 'brokerName'], l = NAMES((me.region || {}).language), add = k.map((n, i) => (me[n] ? '' : `window.ARNAK_ME.${n} = ${q(l[i])};`)).filter(Boolean);
  if (add.length) fs.appendFileSync(f, '\n/* names on the screens */\n' + add.join(' ') + '\n'); return add.length > 0;
}
/* the owner's answer about pages they had taken out of the code: without = still unwanted, keep = welcome back. Written in the prepared copy only */
export function pages(folder, { without = '', keep = '' }) {
  if (!fs.existsSync(LIST(folder))) throw STOP('No prepared version. Run upgrade first.'); const L = JSON.parse(fs.readFileSync(LIST(folder), 'utf8')), split = (x) => [x].flat().join().split(',').map((s) => s.trim()).filter(Boolean), out = split(without), all = [...out, ...split(keep)], odd = all.filter((p) => !(L.pages || []).includes(p)); if (odd.length) throw STOP('Not a question of this upgrade: ' + odd.join(', '));
  if (out.length) { const f = path.join(folder, 'upgrade', 'app', 'personal', 'settings.js'); fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/\s*$/, '\n') + `/* pages the owner had taken out, confirmed at the upgrade to ${L.to} */\nwindow.ARNAK_ME.removedPages = [...new Set([...(window.ARNAK_ME.removedPages || []), ${out.map(q).join(', ')}])];\n`); }
  L.pages = L.pages.filter((p) => !all.includes(p)); fs.writeFileSync(LIST(folder), JSON.stringify(L, null, 1) + '\n'); return L.pages;
}
export function apply(folder, o = {}) {
  const r = read(folder), S = path.join(folder, 'upgrade', 'app'); if (!fs.existsSync(LIST(folder)) || !fs.existsSync(S)) throw STOP('No prepared version. Run upgrade first.'); const L = JSON.parse(fs.readFileSync(LIST(folder), 'utf8'));
  if ((L.pages || []).length) throw STOP('Ask the owner first. They had taken out: ' + L.pages.join(', ') + '. Still unwanted: upgrade FOLDER --without PAGE. Welcome back: --keep PAGE', 3);
  if (L.open.length && !o.resolved) throw STOP('Still open:\n' + L.open.join('\n') + '\nWhen each is done in upgrade/app, add --resolved', 3);
  const now16 = prints(path.join(ROOT, 'app')); if (Object.entries(L.release).some(([n, h]) => now16[n] !== h)) throw STOP('The skill has changed since the upgrade was prepared. Run upgrade again.', 3);
  const stamp = now().slice(0, 19).replace(/\D/g, ''), B = path.join(folder, 'backups', stamp), parts = PARTS.filter((p) => p !== 'app'); fs.mkdirSync(B, { recursive: true }); fs.copyFileSync(recordFile(folder), path.join(B, 'arnak.json'));
  /* the new parts are copied first, so that the switch itself is only renaming */
  const fresh = path.join(folder, 'upgrade', 'rest'); fs.rmSync(fresh, { recursive: true, force: true }); copyRelease(ROOT, fresh); fs.mkdirSync(path.join(folder, '.original'), { recursive: true });
  for (const p of ['app', '.original/app', ...parts]) if (fs.existsSync(path.join(folder, p))) { fs.mkdirSync(path.dirname(path.join(B, p)), { recursive: true }); fs.renameSync(path.join(folder, p), path.join(B, p)); }
  fs.renameSync(S, path.join(folder, 'app')); fs.renameSync(path.join(fresh, 'app'), path.join(folder, '.original', 'app')); for (const p of parts) if (fs.existsSync(path.join(fresh, p))) fs.renameSync(path.join(fresh, p), path.join(folder, p));
  fs.rmSync(path.join(folder, 'upgrade'), { recursive: true }); r.version = L.to; r.build = build(ROOT); r.upgraded = now(); r.backup = stamp; save(folder, r); return { version: r.version, backup: B };
}
export function back(folder) {
  const r = read(folder), B = path.join(folder, 'backups', r.backup || '-'); if (!r.backup || !fs.existsSync(path.join(B, 'app', 'index.html'))) throw STOP('There is no earlier version to go back to.');
  const U = B + '-undone', all = ['app', '.original/app', ...PARTS.filter((p) => p !== 'app')]; fs.mkdirSync(U, { recursive: true });
  for (const p of all) { const here = path.join(folder, p), old = path.join(B, p); if (!fs.existsSync(old)) continue; if (fs.existsSync(here)) { fs.mkdirSync(path.dirname(path.join(U, p)), { recursive: true }); fs.renameSync(here, path.join(U, p)); } fs.renameSync(old, here); }
  const old = JSON.parse(fs.readFileSync(path.join(B, 'arnak.json'), 'utf8')); save(folder, { ...old, links: r.links, published: r.published }); return { version: old.version, kept: U };
}

/* ---------- the command line ---------- */
const HELP = `node tools/arnak.mjs COMMAND FOLDER
  status [FOLDER]     what is there and what comes next. Without a folder: the installations this computer knows
  new FOLDER          --name Dana --country US [--currency USD --language en --timezone America/New_York --bank NAME --broker NAME --without pension,ins]
  adopt FOLDER        an Arnak they already use: --app COPY_OF_THEIR_APP [--original CLEAN_RELEASE_APP]
  preview FOLDER      their app with invented rows, to open from the disk
  begin FOLDER sheet  notes that a Sheet (or page) is about to be made, so that a stop doesn't lead to two
  connect FOLDER      --sheet LINK [--number "1,234.50"] · --page LINK · --artifact LINK · --drive-folder LINK · --archive LINK · --script TEXT · --automation TEXT
  sheet FOLDER FILE   compares an existing Sheet with the starter. FILE: { "Tab": ["first", "row"], ... }
  google FOLDER       their app as "Arnak app.txt", to install or update in their Google Sheet, and the script for a Sheet that has none
  template FOLDER     for a release: the ready-made Sheet that people copy, with nobody's settings
  page FOLDER         for a page inside Claude: the files to publish, and what the page needs
  check FOLDER        is everything in place
  upgrade FOLDER      prepares this version beside theirs. --without PAGE or --keep PAGE after asking. --apply [--resolved] after their yes; --back to return`;
export function run(argv) {
  const [cmd, ...rest] = argv, o = {}, a = []; for (let i = 0; i < rest.length; i++) { if (!rest[i].startsWith('--')) { a.push(rest[i]); continue; } const [k, ...v] = rest[i].slice(2).split('='), val = v.length ? v.join('=') : ['apply', 'back', 'resolved', 'replace'].includes(k) ? true : rest[++i]; if (val === undefined) throw STOP('--' + k + ' needs a value'); o[k] = o[k] === undefined || typeof o[k] === 'boolean' ? val : [o[k], val].flat(); }
  const folder = a[0] && path.resolve(a[0]), say = (...x) => console.log(...x), next = () => { const l = left(folder); say(l.length ? 'Next:\n  ' + l.join('\n  ') : 'Setup is complete.'); };
  if (!cmd || cmd === 'help' || cmd === '--help') return say(HELP); if (!['status', 'new', 'adopt'].includes(cmd) && !folder) throw STOP('Which folder?\n' + HELP);
  if (cmd === 'status') {
    const list = folder ? [folder] : known(); if (!list.length) return say('No Arnak is known on this computer. That doesn\'t prove there is none: ask.');
    for (const f of list) { if (!fs.existsSync(recordFile(f))) { say(f + ': ' + (!fs.existsSync(f) || !fs.readdirSync(f).length ? 'empty' : fs.existsSync(path.join(f, 'app', 'index.html')) || fs.existsSync(path.join(f, 'index.html')) ? 'an Arnak made in another way. Use adopt' : 'not an Arnak')); continue; } const r = read(f), l = left(f, r); say(`${f}: version ${r.version}${r.existing ? ', taken over' : ''}. ${l.length ? 'Next:\n  ' + l.join('\n  ') : 'Complete.'}`); } return;
  }
  if (cmd === 'new') { const f = create(a[0], o); say('Ready in ' + f); say('Next:\n  LOOK   preview FOLDER (invented rows, no account needed)\n  ' + left(f).join('\n  ')); return; }
  if (cmd === 'adopt') { const f = adopt(a[0], o); say('Taken over unchanged in ' + f + (settings(f).sheetId ? ', with the Sheet it already uses' : '')); if (!o.original) say('The release it came from isn\'t known, so it can\'t be upgraded by itself yet.'); const l = left(f); if (l.length) say('Next:\n  ' + l.join('\n  ')); return; }
  if (cmd === 'preview') return say('Open ' + preview(folder) + '\nIt shows 100.00 spent on shopping, 1,000.00 income and 1,500.00 in the bank.');
  if (cmd === 'begin') { begin(folder, a[1]); return say('Noted. Make it now, then connect it.'); }
  if (cmd === 'connect') { say(connect(folder, o).join('. ') + '.'); return next(); }
  if (cmd === 'sheet') { let f; try { f = JSON.parse(fs.readFileSync(a[1], 'utf8')); } catch { throw STOP('Give a JSON file: { "Tab name": ["first", "row", "of", "headings"], ... }'); } const c = compare(f); for (const n of c.missing) say('ADD TAB     ' + n); for (const [t, l, at] of c.columns) say('ADD HEADING ' + t + (at ? ' ' + at : '') + ': ' + l.join(' · ')); for (const [t, at, has, want] of c.differs) say(`ASK         ${t} ${at}: "${has}" stands where Arnak reads "${want}"`); if (c.extra.length) say('THEIR OWN   ' + c.extra.length + ' other tabs stay as they are'); if (c.missing.length || c.columns.length || c.differs.length) process.exitCode = 2; else say('The Sheet fits.'); return; }
  if (cmd === 'template') return say('Version ' + template(folder) + ' is in ' + folder + '. How to put it together: docs/platform.md');
  if (cmd === 'google') { const c = check(folder); if (c.bad.length) throw STOP(c.bad.join('\n')); const k = google(folder); say('Version ' + k.version + ' is in "' + path.join(folder, 'Arnak app.txt') + '"\nUpdate: in Arnak on their page, Settings, Data & upkeep, Update Arnak, choose that file.\nA Sheet without the script: paste "Arnak script.txt" first (docs/agent/install-files.md).'); return; }
  if (cmd === 'page') { const p = page(folder); return say(JSON.stringify(p)); }
  if (cmd === 'check') { const c = check(folder); c.bad.forEach((x) => say('FAIL ' + x)); if (c.changed.length) say('Changed stock files: ' + c.changed.join(', ')); say(c.bad.length ? c.bad.length + ' problems' : 'Files and settings are in order, version ' + c.version); if (c.bad.length) process.exitCode = 2; return next(); }
  if (cmd === 'upgrade') {
    if (o.back) { const b = back(folder); return say('Back on version ' + b.version + '. The page itself changes only with its next update.'); }
    if (o.without || o.keep) { const l = pages(folder, o); return say(l.length ? 'Noted. Still to ask: ' + l.join(', ') : 'Noted in the prepared copy.'); }
    if (o.apply) { const b = apply(folder, o); return say('Now version ' + b.version + '. The one before is in ' + b.backup + '. The page itself changes only with its next update: google FOLDER, or inside Claude page FOLDER'); }
    const u = upgrade(folder); if (u.same) return say('Already this version: ' + u.version); say(`Prepared in upgrade/app: ${u.from} to ${u.to}. Nothing of theirs has changed yet.\n  their own files kept: ${u.kept}\n  their edits carried over: ${u.merged.join(', ') || 'none'}`); if (u.named) say('  added to app/personal/settings.js: names for the bank and the broker on the screens (bankName, brokerName). Until now they showed the example owner\'s. Ask the owner how theirs are called'); if (u.pictures) say('  their logos, pictures and fonts, moved from the code to app/personal: ' + u.pictures); if (u.inCode.length) say('  still inside a stock file, better in personal/pictures.js: ' + u.inCode.join(', ')); u.pages.forEach((p) => say(`  ASK THE OWNER they had taken out the page ${p}. Still unwanted? upgrade FOLDER --without ${p}. Welcome back? --keep ${p}`)); u.open.forEach((x) => say('  ' + x)); if (u.open.length || u.pages.length) process.exitCode = 2; return say('After testing and their yes: upgrade FOLDER --apply' + (u.open.length ? ' --resolved' : ''));
  }
  throw STOP('No command ' + cmd + '\n' + HELP);
}
if (process.argv[1] && pathToFileURL(fs.realpathSync(process.argv[1])).href === import.meta.url) try { run(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = typeof e.code === 'number' ? e.code : 1; }
