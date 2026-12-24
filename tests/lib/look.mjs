// Pictures of every page in one language, for looking at. node tests/lib/look.mjs <out folder> <he|en> <desk|phone> [fixture] [pages] [region JSON]
import fs from 'node:fs'; import path from 'node:path'; import { build, ROOT } from './build.mjs'; import { chromium } from './browser.mjs'; import { crawl, settings, PAGES } from './crawl.mjs';
const [out, lang, view, fx = 'ledger', pages, region] = process.argv.slice(2), phone = view === 'phone'; fs.mkdirSync(out, { recursive: true });
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', fx + '.json'), 'utf8')); data.me = { region: { language: lang, ...JSON.parse(region || '{}') } };
const b = await chromium.launch(), f = build(path.join(ROOT, 'app'), fx, ['look', lang, view, process.pid].join('-'), data), list = pages && pages !== 'all' ? pages.split(',') : PAGES;
const r = await crawl(b, f, { phone, deep: false, keep: true, careful: true, pages: list.filter((p) => p !== 'settings'), extra: !pages || pages === 'all' || list.includes('settings') ? settings(phone) : null });
for (const [k, v] of Object.entries(r.out)) if (v.png) fs.writeFileSync(path.join(out, [lang, view, k.replace(/\W+/g, '-')].join('-') + '.png'), v.png);
if (r.errors.length) console.log('page errors:', r.errors); console.log(Object.keys(r.out).length + ' pictures in ' + out); await b.close();
