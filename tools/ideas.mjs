// "Make It Yours": ideas an owner can build with their own AI. docs/ideas/library.json is the only place they are written.
//   node tools/ideas.mjs            the list
//   node tools/ideas.mjs ID         what an AI needs to build one idea, in a few lines
//   node tools/ideas.mjs add ID     puts its starting point and the shared parts in app/personal/extra.js, so nothing is read or copied by hand
//   node tools/ideas.mjs try FOLDER [en|he]   your own pages over an invented household, to look at before anything real is touched
//   node tools/ideas.mjs --write    makes docs/ideas.md, docs/ideas.he.md and what the app itself needs of them (app/explore/kit.js, ideas.js) again after a change here
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const DOCS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs');
export const LANGS = ['en', 'he'], load = () => JSON.parse(fs.readFileSync(path.join(DOCS, 'ideas', 'library.json'), 'utf8'));
const W = {
  en: { title: 'Make It Yours', other: '[עברית](ideas.he.md)', small: 'Small', build: 'Build', intro: 'Ideas for growing your own Arnak with your own AI. **None of them is part of Arnak**: your AI builds the one you choose, in your copy only, and an upgrade leaves it alone.', how: 'Open your Arnak folder with your AI, open "Full prompt to copy" under an idea, copy it and send it.', key: '**Small**: a card or page from data you already have. **Build**: also a new tab in your Google Sheet.', untried: 'These prompts haven\'t been tried yet by an AI that never saw Arnak. Look at the result before you rely on it.', head: ['Idea', 'What it could show', 'Label', 'Ready in Arnak now', 'What your AI builds'], prompts: 'Prompts to copy', copy: 'Full prompt to copy', own: 'Your own idea' },
  he: { title: 'ארנק בהתאמה אישית', other: '[English](ideas.md)', small: 'התאמה פשוטה', build: 'הרחבה מתקדמת', intro: 'רעיונות להרחבת הארנק שלך בעזרת כלי ה-AI המועדף עליך. **הרעיונות אינם חלק מהאפליקציה**: ה-AI בונה רק את מה שבחרת, בעותק האישי שלך, והתוספות נשמרות גם אחרי שדרוג גרסה.', how: 'איך מתחילים? פותחים את תיקיית הארנק בכלי ה-AI, פותחים את "ההנחיה המלאה להעתקה" שמתחת לרעיון, מעתיקים ושולחים.', key: '**התאמה פשוטה**: כרטיס או עמוד שמבוססים על נתונים קיימים. **הרחבה מתקדמת**: דורשת גם לשונית חדשה ב-Google Sheets.', untried: 'ההנחיות עדיין לא נבדקו עם כלי AI שאינו מכיר כלל את ארנק. חשוב לבדוק את התוצאה לפני שמסתמכים עליה.', head: ['רעיון', 'מה אפשר לראות', 'סוג', 'מה כבר קיים בארנק', 'מה ה-AI יבנה'], prompts: 'הנחיות מוכנות להעתקה', copy: 'ההנחיה המלאה להעתקה', own: 'רעיון משלך' },
};
/* a prompt as it is copied: the request, the name an AI can look up, and the rules */
export const shown = (L, x, l) => x.prompt[l] + '\n\n' + L.frame[l], prompt = (L, x, l) => shown(L, x, l) + '\n\n' + L.for_ai + '\nArnak idea: ' + x.id;          // shown: what a person reads. prompt: what is copied, with two lines for the AI
export function page(L, l) {
  const w = W[l], row = (c) => '| ' + c.join(' | ') + ' |', quote = (t) => t.split('\n').map((s) => ('> ' + s).trim()).join('\n'), copy = (t) => '<details><summary>' + w.copy + '</summary>\n\n```text\n' + t + '\n```\n\n</details>', out = ['<!-- Made by tools/ideas.mjs from docs/ideas/library.json. Change it there. -->', ...(l === 'he' ? ['<div dir="rtl">', ''] : []), '# ' + w.title, '', w.other, '', w.intro, '', w.how, '', w.key, ''];
  if (L.ideas.some((x) => !x.tried)) out.push(w.untried, '');
  out.push(row(w.head), row(w.head.map(() => '---')), ...L.ideas.map((x) => row(['**' + x.name[l] + '**', x.shows[l], w[x.label], x.ready ? x.ready[l] : '—', x.builds[l]])), '', '## ' + w.prompts, '');
  for (const x of L.ideas) out.push('### ' + x.name[l], '', quote(x.prompt[l]), '', copy(prompt(L, x, l)), ''); out.push('### ' + w.own, '', quote(L.own[l]), '', copy(L.own[l] + '\n\n' + L.frame[l] + '\n\n' + L.for_ai), '');
  if (l === 'he') out.push('</div>', ''); return out.join('\n');
}
page.file = (l) => (l === 'en' ? 'ideas.md' : 'ideas.' + l + '.md');
export function brief(L, id) {
  const x = L.ideas.find((i) => i.id === id); if (!x) return null;
  return [x.name.en + ' (' + x.label + '): ' + x.shows.en, 'Start: node tools/ideas.mjs add ' + x.id + (x.start ? '   (docs/ideas/' + x.start + '.js)' : '   No page of this kind is ready: build it from the parts in docs/agent/ideas-design.md'), ...(x.tab ? ['Tab: "' + x.tab.name + '", first row: ' + x.tab.columns.map((c) => c.split(': ')[0]).join(' | '), 'Read it with: My.tab(\'' + x.tab.name + '\', { ' + x.tab.columns.map((c) => { const [n, k] = c.split(': '); return (/^\w+$/.test(n) ? n : '\'' + n + '\'') + ': \'' + k + '\''; }).join(', ') + ' })'] : []), 'Take care: ' + x.check].join('\n');
}
/* what the app's own page Explore needs: the shared parts under another name, so that an owner's older copy of them never meets them, and the ideas that aren't a screen of Arnak */
export const inApp = (L) => ({
  'kit.js': '/* The parts of docs/ideas (shared.js and look.js) for the screens of Arnak itself. Made by tools/ideas.mjs --write: change them there. */\n' + ['shared', 'look'].map((f) => idea(f).replaceAll('window.My', 'window.ArnakKit')).join('\n'),
  'ideas.js': '/* Ideas for the owner\'s own AI. Made by tools/ideas.mjs --write from docs/ideas/library.json: change them there. */\nwindow.ARNAK_EXPLORE = ' + JSON.stringify({ frame: L.frame, for_ai: L.for_ai, ideas: Object.fromEntries(L.ideas.filter((x) => !x.screen).map((x) => [x.id, { icon: x.icon, name: x.name, shows: x.shows, prompt: x.prompt }])) }, null, 1) + ';\n',
});
const idea = (f) => fs.readFileSync(path.join(DOCS, 'ideas', f + '.js'), 'utf8').trim() + '\n', first = (f) => idea(f).split('\n')[0];
/* the starting point of an idea goes above what the owner already has. A part that is there is never put in twice, and never replaced */
export function add(L, id, root = path.join(DOCS, '..')) {
  const x = L.ideas.find((i) => i.id === id), file = path.join(root, 'app/personal/extra.js'), out = []; if (!x) throw new Error('No idea called ' + id + '. The list: node tools/ideas.mjs');
  if (!fs.existsSync(file)) throw new Error('There is no app/personal/extra.js. Copy app/personal.example/ to app/personal/ first');
  let now = fs.readFileSync(file, 'utf8'); const has = (f) => now.includes(first(f)), parts = ['shared', 'look'].filter((f) => !has(f));
  if (parts.length === 1) throw new Error('extra.js has only one of the two shared parts. Put docs/ideas/' + parts[0] + '.js in by hand: shared.js first, then look.js');
  if (parts.length) { now = parts.map(idea).join('\n') + '\n' + now; out.push('Added the shared parts'); }
  if (x.start && has(x.start)) out.push('Its starting point is already there. For a second page, copy that block and give it another id');
  else if (x.start) {          // under the shared parts, above everything else
    const end = '\n})());\n', at = now.indexOf(end, now.indexOf(first('look'))) + end.length; now = now.slice(0, at) + '\n' + idea(x.start) + now.slice(at); out.push('Added docs/ideas/' + x.start + '.js');
    const page = /In pages of settings\.js: (.+)/.exec(idea(x.start)); if (page) out.push('Add to pages in app/personal/settings.js: ' + page[1].replace(/ \*\/$/, ''));
  }
  fs.writeFileSync(file, now); if (x.start) out.push('Its settings: app/personal/extra.js, from line ' + (now.split('\n').indexOf(first(x.start)) + 1) + ' to "function work"'); return out.join('\n');
}
/* the owner's pages over invented data. Of the owner's own settings only the pages and the language are used */
export async function tryOut(folder, lang = '', root = path.join(DOCS, '..')) {
  const { pack } = await import(pathToFileURL(path.join(root, 'demo/build.mjs')).href), vm = await import('node:vm'), out = path.resolve(folder), mine = path.join(root, 'app/personal'), html = pack('us', out), box = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(mine, 'settings.js'), 'utf8'), box); const me = box.window.ARNAK_ME || {};
  for (const f of ['extra.js', 'style.css', 'words.js']) if (fs.existsSync(path.join(mine, f))) fs.copyFileSync(path.join(mine, f), path.join(out, 'personal', f));
  fs.appendFileSync(path.join(out, 'personal/settings.js'), '\nwindow.ARNAK_ME.pages = ' + JSON.stringify(me.pages || []) + '; window.ARNAK_ME.region.language = ' + JSON.stringify(lang || (me.region || {}).language || 'en') + ';\n');
  const f = path.join(out, 'demo-data.js'), D = JSON.parse(fs.readFileSync(f, 'utf8').replace(/^window\.ARNAK_DEMO=/, '').replace(/;\s*$/, '')); Object.assign(D.tabs, JSON.parse(fs.readFileSync(path.join(DOCS, 'ideas/sample.json'), 'utf8'))); fs.writeFileSync(f, 'window.ARNAK_DEMO=' + JSON.stringify(D) + ';\n'); return html;
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const L = load(), a = process.argv[2];
  if (a === '--write') { for (const l of LANGS) fs.writeFileSync(path.join(DOCS, page.file(l)), page(L, l)); const made = inApp(L); for (const f in made) fs.writeFileSync(path.join(DOCS, '../app/explore', f), made[f]); }
  else if (a === 'add' || a === 'try') try { if (a === 'add') console.log(add(L, process.argv[3])); else if (!process.argv[3]) throw new Error('Usage: node tools/ideas.mjs try EMPTY_FOLDER [en|he]'); else console.log('Open ' + await tryOut(process.argv[3], process.argv[4])); } catch (e) { console.error(e.message); process.exitCode = 1; }
  else if (!a) console.log(L.ideas.map((x) => x.id.padEnd(22) + x.label.padEnd(7) + x.shows.en).join('\n'));
  else { const t = brief(L, a); if (!t) { console.error('No idea called ' + a + '. The list: node tools/ideas.mjs'); process.exitCode = 1; } else console.log(t); }
}
