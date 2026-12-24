// Read only. Compare exported app directories, never load or execute their code.
import { lstatSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { join, basename, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

/* what belongs to the owner: the folder personal/, and personal.js of older versions. Its contents are never opened */
export const isPrivate = (name) => /^personal\//i.test(name) || basename(name).toLowerCase() === 'personal.js';
/* where files went since 2026.12.5: old path -> new paths */
export const MOVED = JSON.parse(readFileSync(new URL('./moved-files.json', import.meta.url), 'utf8')).moved;

export function scan(root) {
  const files = new Map();
  function walk(dir, prefix) {
    if (lstatSync(dir).isSymbolicLink()) throw Error('Link');
    for (const entry of readdirSync(dir, {withFileTypes:true})) {
      const name = prefix + entry.name;
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path, name + '/');
      else if (!entry.isFile()) throw Error('Unsupported entry');
      else if (isPrivate(name)) files.set(name, null);
      else files.set(name, path);
    }
  }
  walk(root, '');
  if (!files.has('index.html')) throw Error('Incomplete export');
  return files;
}

export function assess(target, installed, original) {
  const roots = [target, installed, original].filter(Boolean);
  if (new Set(roots.map(p => realpathSync(p))).size !== roots.length) throw Error('Repeated directory');
  const [next, live, base] = roots.map(scan);
  const rows = [];
  const folder = next.has('personal.example/settings.js');      // the newer layout: everything of the owner in one folder
  if ([...next.keys()].some(isPrivate) || !(folder || next.has('personal.example.js'))) throw Error('Unclean target');
  /* an installation from before the files moved: the new places are not "new files", and an edit in an old file has a new home */
  const old = folder && live && !live.has('core/engine.js') && live.has('shim.js') ? MOVED : {}, homes = new Set(Object.values(old).flat());
  for (const name of [...new Set([next, live, base].filter(Boolean).flatMap(files => [...files.keys()]))].sort()) {
    if (isPrivate(name)) {
      if (live?.has(name)) rows.push(['KEEP PRIVATE', name]);
      continue;
    }
    if (!live) continue;
    const equal = (a,b) => a.has(name) && b.has(name)
      ? readFileSync(a.get(name)).equals(readFileSync(b.get(name)))
      : a.has(name) === b.has(name);
    if (name in old && base?.has(name) && !live.has(name)) { rows.push(['KEEP REMOVED', name, old[name]]); continue; }      // also when the new release has no file of that name: its new place would bring it back
    if (equal(next,live)) continue;
    if (name in old && !(name === 'index.html' && !base)) { if (!base) rows.push(['UNKNOWN HISTORY', name, old[name]]); else rows.push([equal(base,live) ? 'MOVED' : 'MOVED, YOUR EDIT', name, old[name]]); continue; }
    if (homes.has(name) && !live.has(name)) continue;
    const label = !live.has(name) && base?.has(name) ? 'KEEP REMOVED'
      : !live.has(name) && !base ? 'VERIFY ABSENCE'
      : !base ? 'UNKNOWN HISTORY'
      : equal(base,live) ? (next.has(name) ? 'UPSTREAM' : 'UPSTREAM REMOVAL')
      : equal(base,next) ? 'LOCAL CHANGE' : 'CONFLICT';
    rows.push([label, name]);
  }
  const mine = folder ? 'personal/settings.js' : 'personal.js'; if (!live?.has(mine) && !live?.has('personal.js')) rows.push([live ? 'LOCATE PRIVATE SETTINGS' : 'CREATE PRIVATE SETTINGS', mine]);
  return rows;
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    const args = process.argv.slice(2);
    if (args.length < 1 || args.length > 3 || args.some(p => !p)) throw Error();
    const rows = assess(...args);
    console.log('Private inventory only. Check completeness, data, scripts and settings separately.');
    for (const [status,name,to] of rows) console.log(status, JSON.stringify(name) + (to ? ' -> ' + to.join(', ') : ''));
    if (args.length > 1) {
      console.log('REVIEW REQUIRED: preserve removals, hidden features, moved tabs and startup defaults.');
      console.log('Check Map and Summary on desktop and phone. File comparison cannot see saved navigation.');
      console.log('Follow docs/upgrading.md before merging. Exit 2 indicates review, not a read error.');
      process.exitCode = 2;
    }
    console.log(rows.length, 'items. No files changed. This does not authorize deployment.');
  } catch {
    console.error('Usage: node tools/upgrade-check.mjs TARGET_APP [CURRENT_APP [ORIGINAL_APP]]');
    console.error('Use distinct readable app directories with index.html, no links, and a clean target (personal.example, no personal files).');
    process.exitCode = 1;
  }
}
