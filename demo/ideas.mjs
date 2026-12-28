// The invented household with three own pages of Make It Yours, as the owner approved them: node demo/ideas.mjs OUTPUT_FOLDER [en|he] [--plain]   (--plain: without the note that says it is a demo)
// Pages: my-months (household), my-loan (mortgage), my-work (salary). Open index.html, also for pictures.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { pack } from './build.mjs';
const IDEAS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'ideas'), rd = (f) => fs.readFileSync(path.join(IDEAS, f), 'utf8'), [to, lang = 'en'] = process.argv.slice(2).filter((x) => x !== '--plain');
if (!to || !['en', 'he'].includes(lang)) { console.error('Usage: node demo/ideas.mjs EMPTY_FOLDER [en|he] [--plain]'); process.exit(1); }
const swap = (s, a, b) => { if (!s.includes(a)) throw new Error('months.js changed, not found: ' + a); return s.replace(a, b); };
let months = swap(rd('months.js'), '/\\b(rent|loan|autopay)\\b/i', '/aspen court|student loan|rocky peak power/i'); months = swap(months, "/market|grocer/i, color: '#EE5F1E' }]", "/greenleaf market|corner pantry|prairie foods co-op/i, color: '#EE5F1E' }, { name: { en: 'Energy', he: 'חשמל וגז' }, bank: /rocky peak power/i, color: '#E0A92E' }]");
const name = { months: { en: 'Household', he: 'הוצאות משק הבית' }, loan: { en: 'Mortgage', he: 'משכנתה' }, payslips: { en: 'Job and salary', he: 'עבודה ושכר' } }, line = (f) => /In pages of settings\.js: (.+?\})/.exec(rd(f + '.js'))[1].replace("'…'", "'" + name[f][lang] + "'");
const out = path.resolve(to), html = pack('us', out), data = path.join(out, 'demo-data.js'), D = JSON.parse(fs.readFileSync(data, 'utf8').replace(/^window\.ARNAK_DEMO=/, '').replace(/;\s*$/, '')); if (process.argv.includes('--plain')) D.plain = true;
fs.writeFileSync(path.join(out, 'personal/extra.js'), [rd('shared.js'), rd('look.js'), months, rd('loan.js'), rd('payslips.js')].join('\n'));
fs.appendFileSync(path.join(out, 'personal/settings.js'), `\nwindow.ARNAK_ME.region.language = '${lang}'; window.ARNAK_ME.pages = [${Object.keys(name).map(line).join(', ')}];\n`);
Object.assign(D.tabs, JSON.parse(lang === 'he' ? rd('sample.json').replaceAll('"Part A"', '"מסלול א׳"').replaceAll('"Part B"', '"מסלול ב׳"') : rd('sample.json'))); fs.writeFileSync(data, 'window.ARNAK_DEMO=' + JSON.stringify(D) + ';\n'); console.log('Open ' + html);
