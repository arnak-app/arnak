// Puts together the skill as it is handed out, in a new, empty folder: node tools/release.mjs OUTPUT_FOLDER [--cdn URL]
// --cdn: the address, ending in /, where app/ of exactly this release is on a public file server, for example https://cdn.jsdelivr.net/npm/NAME@VERSION/app/. Then a page needs only a few files of its own.
// A list says what goes in. Everything else in this repository (project notes, history, test output, personal files) stays out. It publishes nothing.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { ROOT, PARTS, SKIP } from './arnak.mjs';
const at = process.argv.indexOf('--cdn'), cdn = at > 0 ? process.argv[at + 1] || '' : ''; if (at > 0 && !/^https:\/\/cdn\.jsdelivr\.net\/npm\/[^"<>\s]+@\d[^"<>\s/]*\/([^"<>\s]+\/)?$/.test(cdn)) { console.error('--cdn needs one fixed version: https://cdn.jsdelivr.net/npm/NAME@1.2.3/app/'); process.exit(1); }
const out = process.argv[2] && path.resolve(process.argv[2]); if (!out) { console.error('Usage: node tools/release.mjs OUTPUT_FOLDER'); process.exit(1); }
if (fs.existsSync(out) && fs.readdirSync(out).length) { console.error('The output folder must be empty: ' + out); process.exit(1); } if ((out + path.sep).startsWith(path.resolve(ROOT) + path.sep)) { console.error('Choose a folder outside the repository'); process.exit(1); }
const git = (...a) => execFileSync('git', ['-C', ROOT, ...a], { encoding: 'utf8' }).split('\n').filter(Boolean);
/* only what Git knows: a private file somebody left in a folder can't slip in */
const files = git('ls-files').filter((f) => (f === 'SKILL.md' || f === '.gitignore' || f.startsWith('.github/ISSUE_TEMPLATE/') || PARTS.some((p) => f === p || f.startsWith(p + '/'))) && !SKIP.test(f)), dirty = git('status', '--porcelain', '--untracked-files=no').length > 0;
if (!files.includes('SKILL.md')) { console.error('SKILL.md isn\'t in Git yet'); process.exit(1); }
for (const f of files) { fs.mkdirSync(path.dirname(path.join(out, f)), { recursive: true }); fs.copyFileSync(path.join(ROOT, f), path.join(out, f)); }
const commit = git('rev-parse', '--short=12', 'HEAD')[0]; fs.writeFileSync(path.join(out, 'release.json'), JSON.stringify({ build: commit + (dirty ? '+changes' : ''), ...(cdn && { cdn }) }) + '\n');
console.log(files.length + ' files → ' + out + (dirty ? '\nNot for handing out: the repository has changes that aren\'t committed.' : ''));
