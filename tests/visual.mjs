// Visual regression: screenshots every page (desktop and phone) of two versions of the app, both on the same
// synthetic data, and reports which pages differ. Usage:  node tests/visual.mjs [git-ref]   (default ref: HEAD)
// Compares the committed version at git-ref with the working copy in app/. Images go to tests/.out/visual/ (not committed).
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { build, ROOT } from './lib/build.mjs';
import { chromium, openPage } from './lib/browser.mjs';
const ref = process.argv[2] || 'HEAD';
const refDir = path.join(ROOT, 'tests', '.out', 'ref-app');
fs.rmSync(refDir, { recursive: true, force: true }); fs.mkdirSync(refDir, { recursive: true });
execSync(`git -C "${ROOT}" archive ${ref} app | tar -x -C "${refDir}" --strip-components=1`);
const OUT = path.join(ROOT, 'tests', '.out', 'visual'); fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const PAGES = ['summary', 'bank', 'stocks', 'year', 'subs', 'ins', 'pension'];
const shots = async (file, phone) => {
  const b = await chromium.launch(); const res = {};
  for (const id of PAGES) {
    const { page, ctx } = await openPage(b, file, { phone });
    await page.evaluate((id) => { const n = document.getElementById('nav-' + id); if (n) n.click(); document.querySelectorAll('.ak-note,.ak-guide').forEach((x) => x.remove()); }, id);
    await page.waitForTimeout(700);
    res[id] = await page.screenshot({ fullPage: true, animations: 'disabled' });
    await ctx.close();
  }
  await b.close(); return res;
};
const shot1 = async (file, phone, id) => {
  const br = await chromium.launch(); const { page, ctx } = await openPage(br, file, { phone });
  await page.evaluate((id) => { const n = document.getElementById('nav-' + id); if (n) n.click(); document.querySelectorAll('.ak-note,.ak-guide').forEach((x) => x.remove()); }, id);
  await page.waitForTimeout(700); const s = await page.screenshot({ fullPage: true, animations: 'disabled' }); await ctx.close(); await br.close(); return s;
};
const a = build(refDir, 'base', 'ref'), b = build(path.join(ROOT, 'app'), 'base', 'current');
let diffs = 0;
for (const phone of [false, true]) {
  const A = await shots(a, phone), B = await shots(b, phone);
  for (const id of PAGES) {
    // the browser sometimes anti-aliases an icon a hair differently from run to run: a page only counts as
    // different if it still differs after re-shooting both versions twice
    let same = Buffer.compare(A[id], B[id]) === 0;
    for (let k = 0; !same && k < 2; k++) { const a2 = await shot1(a, phone, id), b2 = await shot1(b, phone, id); same = Buffer.compare(a2, b2) === 0; if (same) { A[id] = a2; B[id] = b2; } }
    const tag = (phone ? 'phone-' : 'desktop-') + id;
    if (!same) { diffs++; fs.writeFileSync(path.join(OUT, tag + '-before.png'), A[id]); fs.writeFileSync(path.join(OUT, tag + '-after.png'), B[id]); }
    console.log((same ? 'SAME ' : 'DIFF ') + tag);
  }
}
console.log(diffs ? `\n${diffs} page(s) differ — see tests/.out/visual/` : '\nAll pages identical');
