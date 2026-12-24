// Invented data with a chosen set of alerts. kinds: none | one | many | long
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'fixtures');
const HEAD = ['Date', 'What', 'Amount (₪)', 'In/Out', 'Source', 'Status', 'Note'], row = (d, w, a, s = 'Open') => [d, w, a, 'Out', 'מייל', s, ''];
export const LATE = row('2026-12-18', 'ארנונה דצמבר', '₪640');
const SETS = {
  none: [], one: [row('2026-12-30', 'חידוש ביטוח רכב', '₪2,350')], late: [LATE],
  few: [LATE, row('2026-12-30', 'חידוש ביטוח רכב', '₪2,350'), row('2026-12-24', 'חשבון חשמל', '₪412'), row('', 'החזר לחבר על המתנה', '₪180')],
  long: [row('2026-12-15', 'תשלום שני מתוך שלושה עבור טיפול שיניים אצל רופא מומחה, כולל צילום ובדיקת ביקורת', '₪12,480,300.50'), row('2026-12-28', 'Internationale-Versicherungsgesellschaft-Jahresbeitrag', '₪1,204'), row('2026-12-29', 'מס', '₪1')],
  many: [LATE, ...Array.from({ length: 13 }, (_, i) => row('2026-12-' + (22 + (i % 9)), ['חשבון מים', 'ועד בית', 'שכר לימוד', 'ביטוח דירה', 'חשבון גז', 'מנוי חדר כושר'][i % 6] + ' ' + (i + 1), '₪' + (120 + i * 35)))],
};
export function alertFix(kind, rows, from) {
  const f = from ? structuredClone(from) : JSON.parse(fs.readFileSync(path.join(DIR, 'base.json'), 'utf8')); f.tabs.Upcoming = [HEAD, ...(rows || SETS[kind])];
  if (kind === 'none' || kind === 'one' || kind === 'late') { f.tabs.Subscriptions = f.tabs.Subscriptions.map((r, i) => (i ? [...r.slice(0, 3), '', ...r.slice(4)] : r)); const t = f.tabs.Transactions, k = t[0].indexOf('Flag'); if (k >= 0) for (const r of t.slice(1)) r[k] = 'OK'; }
  return f;
}
