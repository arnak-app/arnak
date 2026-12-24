// Builds a self-contained test copy of the app for one fixture: app files + synthetic personal settings + the sealed runtime.
// Usage (from code): build(appDir, fixtureName) -> path of the test page. Output goes to tests/.out/ (not committed).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, '..', '..');
const CDN = '<script src="https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js"></script>';
export function findD3() {
  for (const p of [path.join(ROOT, 'tests', 'node_modules', 'd3', 'dist', 'd3.min.js'), '/opt/npm-tools/node_modules/d3/dist/d3.min.js'])
    if (fs.existsSync(p)) return p;
  throw new Error('d3 not found: run "npm install" in tests/');
}
/* data: a fixture made by the test itself instead of a file */
export function build(appDir, fixture, label, data = null, platform = '') {
  const out = path.join(ROOT, 'tests', '.out', label + '-' + fixture);
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  fs.cpSync(appDir, out, { recursive: true, filter: (f) => !/personal(\.example)?\.js$/.test(f) && path.relative(appDir, f) !== 'personal' });
  /* the made-up owner. The newer layout keeps everything personal in one folder; an older version has one file */
  const folder = fs.existsSync(path.join(appDir, 'personal.example')), mine = path.join(out, folder ? 'personal/settings.js' : 'personal.js');
  if (folder) fs.cpSync(path.join(appDir, 'personal.example'), path.join(out, 'personal'), { recursive: true });
  fs.copyFileSync(path.join(ROOT, 'tests', 'fixtures', 'personal.test.js'), mine);
  if (data && data.me) fs.appendFileSync(mine, '\n' + 'Object.assign(window.ARNAK_ME, ' + JSON.stringify(data.me) + ');\n');      // settings of an invented owner
  for (const [f, text] of Object.entries((data && data.files) || {})) fs.writeFileSync(path.join(out, f), text);          // files of an invented owner, e.g. personal/extra.js
  if (platform) fs.copyFileSync(path.join(HERE, platform + '-platform.js'), path.join(out, 'platform', 'claude', 'connector.js'));          // the same app on another platform
  fs.copyFileSync(findD3(), path.join(out, 'd3.min.js'));
  const fix = data ? JSON.stringify(data) : fs.readFileSync(path.join(process.env.ARNAK_FIXTURES || path.join(ROOT, 'tests', 'fixtures'), fixture + '.json'), 'utf8');
  const rt = fs.readFileSync(path.join(HERE, 'runtime.js'), 'utf8');
  let html = fs.readFileSync(path.join(appDir, 'index.html'), 'utf8');
  if (!html.includes(CDN)) throw new Error('index.html: d3 script tag not found');
  html = html.replace(CDN, '<script src="d3.min.js"></script>\n<script>window.__FIX=' + fix.replace(/</g, '\\u003c') + ';</script>\n<script>' + rt + '</script>');
  fs.writeFileSync(path.join(out, 'test.html'), html);
  return path.join(out, 'test.html');
}
