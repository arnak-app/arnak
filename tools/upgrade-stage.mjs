// Builds the upgraded app in a new, empty folder. Reads the installed app and never changes it. Publishes nothing.
//   node tools/upgrade-stage.mjs NEW_RELEASE_APP INSTALLED_APP ORIGINAL_APP STAGING_FOLDER
// ORIGINAL_APP: the clean PUBLIC release the installation was made from. A private version with its own logos or fonts is not an original: what it has more would be lost without a word.
//  It is what tells the owner's edits from the release's.
//   personal/            copied byte for byte (an older personal.js becomes personal/settings.js), then compared again
//   files the owner added    copied
//   logos, fonts and pictures inside changed code    written as files to personal/, where the new release looks for them (upgrade-pictures.mjs)
//   pages the owner took out by hand    asked about. The answer goes to removedPages
//   stock files the owner edited    merged when the release changed other lines. Otherwise the new release's file stays and the edit is listed under BY HAND
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto'; import { execFileSync } from 'node:child_process'; import { tmpdir } from 'node:os'; import { dirname, join, resolve, sep } from 'node:path'; import { pathToFileURL } from 'node:url';
import { assess, isPrivate, scan, MOVED } from './upgrade-check.mjs'; import { pictures, write } from './upgrade-pictures.mjs';

const sum = (f) => createHash('sha256').update(readFileSync(f)).digest('hex'), lf = (f) => readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
/* three versions of one file -> the merged text, or null when both changed the same lines */
function merge(mine, base, theirs) {
  const d = mkdtempSync(join(tmpdir(), 'arnak-merge-')), f = ['mine', 'base', 'theirs'].map((n) => join(d, n));
  try { [mine, base, theirs].forEach((x, i) => writeFileSync(f[i], lf(x))); return execFileSync('git', ['merge-file', '-p', ...f], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 }); }
  catch (e) { if (typeof e.status === 'number' && e.status > 0) return null; throw e; } finally { rmSync(d, { recursive: true, force: true }); }
}
/* up to 2026.12.5 every installation carried one owner's finer maps, flags and opening view. They aren't in the release any more, so an upgrade takes them along as the owner's own */
export function oldMaps(app) {
  const read = (n) => { const f = join(app, n); return existsSync(f) ? lf(f) : ''; }, regions = read('data/regions.js') || read('regions.js'); if (!regions) return '';
  const flags = [read('data/world.js'), read('geo.js'), read('globe.js'), read('index.html')].map((t) => /(?:MN_FLAGS|FLAGS)\s*=\s*(\{[^{}]*\})/.exec(t)).find(Boolean); return '/* finer maps this installation had before the upgrade */\n' + regions.replace(/\n*$/, '\n') + (flags ? 'window.MN_FLAGS = { ...window.MN_FLAGS, ...' + flags[1] + ' };\n' : '') + 'window.MN_START = [110, 22];\n';
}
/* pages that stood in the original and that the installed app no longer has, unless the settings already say so */
const PAGE_FILES = { globe: /(^|\/)(globe\.(js|css)|regions\.js|world\.js)$/, year: /(^|\/)year\.js$/, pension: /(^|\/)pension\.js$/, bank: /(^|\/)bank\.js$/, subs: /(^|\/)subscriptions\.js$/, ins: /(^|\/)insurance\.js$/, stocks: /(^|\/)investments\.js$/ };
export const pageOf = (file) => Object.keys(PAGE_FILES).find((p) => PAGE_FILES[p].test(file)) || '';
function pagesOut(I, O, own) {
  const all = (app) => { const read = (n) => (existsSync(join(app, n)) ? lf(join(app, n)) : ''), list = read('core/modules.js') || read('modules.js'), page = read('index.html'); return { menu: [...list.matchAll(/\{ id: '([\w-]+)', icon:/g)].map((m) => m[1]), html: [...page.matchAll(/<section class="mn-page" id="([\w-]+)"/g)].map((m) => m[1]) }; }, a = all(I), b = all(O), said = [...own.matchAll(/["']?removedPages["']?\s*:\s*\[([^\]]*)\]/g)].map((m) => m[1]).join();
  return Object.keys(PAGE_FILES).filter((p) => ((b.menu.includes(p) && !a.menu.includes(p)) || (b.html.includes(p) && !a.html.includes(p))) && !new RegExp('["\']' + p + '["\']').test(said));
}
export function stage(target, installed, original, out) {
  const [T, I, O, S] = [target, installed, original, out].map((x) => resolve(x)), inside = (a, b) => (a + sep).startsWith(b + sep);
  if ([T, I, O].some((x) => inside(S, x) || inside(x, S))) throw Error('The staging folder must be apart from the others');
  if (existsSync(S) && readdirSync(S).length) throw Error('The staging folder must be empty');
  const rows = assess(T, I, O), live = scan(I), R = { personal: [], added: [], merged: [], byHand: [], decide: [] }, at = (r, n) => join(r, ...n.split('/')), put = (n, f) => { mkdirSync(dirname(at(S, n)), { recursive: true }); f(at(S, n)); };
  if (rows.some(([s]) => s === 'LOCATE PRIVATE SETTINGS')) throw Error('The personal settings of the installed app were not found');
  mkdirSync(S, { recursive: true }); cpSync(T, S, { recursive: true });
  /* the owner's files first. Nothing of the release may take their place */
  const folder = existsSync(at(S, 'personal.example/settings.js')), own = [...live.keys()].filter(isPrivate);
  for (const n of own) { const to = folder && n === 'personal.js' ? 'personal/settings.js' : n; if (to !== n && own.includes(to)) { R.byHand.push([n, 'both personal.js and personal/settings.js exist']); continue; } put(to, (f) => cpSync(at(I, n), f)); R.personal.push([n, to]); }
  if (folder && !own.includes('personal/maps.js')) { const m = oldMaps(I); if (m) { put('personal/maps.js', (f) => writeFileSync(f, m)); R.carried = 'personal/maps.js'; } }
  const mineToo = folder && !own.includes('personal/pictures.js'); if (folder) for (const n of readdirSync(at(S, 'personal.example'))) if (!existsSync(at(S, 'personal/' + n)) && n !== 'README.md') put('personal/' + n, (f) => cpSync(at(S, 'personal.example/' + n), f));      // an older installation: the parts it didn't have yet, empty
  /* a picture that came with an older release and that the owner's files still name */
  const named = own.filter((n) => /\.(js|css|html)$/i.test(n)).map((n) => lf(at(I, n))).join('\n');
  for (const n of live.keys()) if (!isPrivate(n) && /\.(png|jpe?g|svg|webp|gif|avif|woff2?)$/i.test(n) && existsSync(at(O, n)) && !existsSync(at(S, n))) { if (named.includes(n)) { put(n, (f) => cpSync(at(I, n), f)); R.added.push(n); } else R.decide.push([n, 'a picture or font of the old release that this one does not have. Other logos may be inside its code: compare with the public release too']); }
  for (const [status, name, to] of rows) {
    if (R.carried && /^(data\/)?regions\.js$/.test(name)) continue;          // taken along above
    if (status === 'LOCAL CHANGE') { if (!existsSync(at(O, name))) { put(name, (f) => cpSync(at(I, name), f)); R.added.push(name); } else { put(name, (f) => cpSync(at(I, name), f)); R.merged.push([name, name]); } }
    else if (status === 'KEEP REMOVED' && /^personal\.example(\.js$|\/)/.test(name)) continue;
    else if (status === 'KEEP REMOVED') R.decide.push([name, 'the owner had removed this file. Leave its page out with removedPages in personal/settings.js']);
    else if (status === 'CONFLICT' || status === 'MOVED, YOUR EDIT') {
      const goal = to && to.length === 1 ? to[0] : to ? null : name, text = goal && existsSync(at(O, name)) && existsSync(at(T, goal)) ? merge(at(I, name), at(O, name), at(T, goal)) : null;
      /* a stylesheet that moved to a folder: its addresses of the owner's own files start one step higher */
      const up = '../'.repeat(goal ? goal.split('/').length - name.split('/').length : 0), fit = (t) => (up && /\.css$/i.test(goal) ? t.replace(/url\((["']?)(?!data:|https?:|\/|#)([^)"']+)\1\)/g, (all, x, u) => (existsSync(at(I, u)) && !existsSync(at(O, u)) ? 'url(' + x + up + u + x + ')' : all)) : t);
      if (text !== null) { put(goal, (f) => writeFileSync(f, fit(text))); R.merged.push([name, goal]); } else R.byHand.push([name, goal || to ? 'look in: ' + (to || [name]).join(', ') : 'no longer in the release']);
    }
  }
  const root = (n) => { rmSync(at(S, n), { force: true }); R.added = R.added.filter((x) => x !== n); };          // now in personal/
  R.pages = pagesOut(I, O, named);
  /* what is inside the code of files whose edits could not be joined: it would be lost there. In a joined file it is still in its place */
  { const code = (n) => /\.(js|css|html)$/i.test(n), had = [...scan(O)].filter(([n, f]) => f && code(n)).map(([, f]) => lf(f)).join('\n'), changed = (names) => names.filter((n) => !isPrivate(n) && code(n) && existsSync(at(I, n))).map((n) => [n, lf(at(I, n))]);
    const P = pictures(changed(R.byHand.map((x) => x[0])), had), inside = pictures(changed(R.merged.map((x) => x[0])), had); R.inCode = [...new Set([...inside.files.map(([n]) => n), ...inside.loose.map((x) => x[1])])]; R.pictures = [];
    const to = (n, data) => { let f = 'personal/' + n, i = 2; while (existsSync(at(S, f))) f = 'personal/' + n.replace(/(\.\w+)$/, '-' + i++ + '$1'); put(f, (x) => writeFileSync(x, data)); R.pictures.push(f); return f.slice(9); };
    /* a font in a joined stylesheet moves out too: there the next release would touch it */
    if (mineToo) for (const [file, face] of inside.fonts) { const [, goal] = R.merged.find((x) => x[0] === file), f = at(S, goal), t = lf(f), k = t.split(/(?=@font-face)/).find((x) => x.startsWith('@font-face') && x.includes(/font-family:\s*([^;}]+)/.exec(face)[1])); if (k) { writeFileSync(f, t.replace(k.slice(0, k.indexOf('}') + 1), '')); P.fonts.push([file, face]); } }
    if (P.files.length || P.fonts.length) {
      if (!folder) R.byHand.push(['pictures in the code', 'this release has no place for them']);
      else {
        const as = new Map(P.files.map(([n, d]) => [n, to(n, d)])), name = (v) => (Array.isArray(v) ? [as.get(v[0]), v[1]] : as.get(v) || ''), re = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, name(v)])), icon = existsSync(at(I, 'app-icon.png')) && !existsSync(at(O, 'app-icon.png')) ? (root('app-icon.png'), to('app-icon.png', readFileSync(at(I, 'app-icon.png')))) : '', text = write({ logo: name(P.logo), holdings: re(P.holdings), shops: re(P.shops) }, icon);
        if (mineToo) put('personal/pictures.js', (f) => writeFileSync(f, text)); else { to('pictures-found.js', text); R.byHand.push(['pictures in the code', 'personal/pictures.js is the owner\'s own already. Join personal/pictures-found.js into it']); }
        const css = P.fonts.map(([file, face]) => face.replace(/url\((["']?)(?!data:|https?:)([^)"']+)\1\)/g, (all, x, u) => { const from = join(dirname(at(I, file)), ...u.split(/[?#]/)[0].split('/')); if (!existsSync(from)) return all; root(u.split(/[?#]/)[0]); return 'url(' + to(u.split(/[?#]/)[0].split('/').pop(), readFileSync(from)) + ')'; })).join('\n');
        if (css) { if (!own.includes('personal/style.css')) put('personal/style.css', (f) => writeFileSync(f, (existsSync(f) ? lf(f).trimEnd() + '\n' : '') + css + '\n')); else { to('fonts-found.css', css + '\n'); R.byHand.push(['fonts in the code', 'join personal/fonts-found.css into personal/style.css']); } }
      }
    }
    for (const [f, w] of P.loose) R.byHand.push([f, 'not moved by itself: ' + w]);
  }
  for (const [from, to] of R.personal) if (sum(at(I, from)) !== sum(at(S, to))) throw Error('A personal file is not the same after the copy: ' + to);
  /* an edit of a stock file that nobody wrote down */
  const log = ['personal/CHANGES.md'].map((n) => at(S, n)).filter(existsSync).map(lf).join(); R.unlisted = [...new Set([...R.merged.map((x) => x[0]), ...R.byHand.map((x) => x[0])])].filter((n) => existsSync(at(I, n)) && !log.includes(n) && !isPrivate(n));
  /* what the installed app has and the new one doesn't: publishing over it leaves these files there unless they are taken away */
  R.gone = [...live.keys()].filter((n) => !isPrivate(n) && !existsSync(at(S, n))).sort(); return R;
}
export { MOVED };
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const a = process.argv.slice(2); try {
    if (a.length !== 4) throw Error('Four folders are needed: new release, installed app, original release, empty staging folder'); const R = stage(...a);
    const list = (t, l) => { console.log(t + ': ' + l.length); for (const x of l) console.log('  ' + (Array.isArray(x) ? x.filter((v, i) => v !== x[i - 1]).join(' -> ') : x)); };
    list('PERSONAL, copied and checked', R.personal); if (R.carried) console.log('FINER MAPS of the old version, kept in ' + R.carried); list('ADDED BY THE OWNER, copied', R.added); list('EDITED BY THE OWNER, merged', R.merged); list('PICTURES AND FONTS taken out of the code', R.pictures); list('PICTURES still inside a stock file (move them to personal/pictures.js)', R.inCode); list('PAGES TAKEN OUT BY HAND. Still unwanted? Then removedPages in personal/settings.js', R.pages); list('BY HAND, the edit is not in the staged copy yet', R.byHand); list('ASK THE OWNER', R.decide); list('EDITS MISSING FROM personal/CHANGES.md', R.unlisted); list('NOT IN THE NEW VERSION: remove from the live app when the owner approves the switch, after the backup', R.gone);
    console.log('The installed app was only read. Test the staged copy, then ask the owner before replacing anything.'); if (R.byHand.length || R.decide.length || R.pages.length) process.exitCode = 2;
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
