// Small invented months whose answers can be worked out by hand, on top of the base fixture. Today is 2026-12-21.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'fixtures'), nis = (v) => '₪' + v;
const base = () => JSON.parse(fs.readFileSync(path.join(DIR, 'base.json'), 'utf8'));
const tx = (d, m, a, c = 'Shopping', card = '0000') => [d, m, 'קנייה', nis(a), c, 'Isracard statement', card, 'OK'], out = (d, w, a) => [d, '09:00', w, String(a), 'Out', '', 'Hapoalim (bank check)', ''];
/* November: 100 + 200 by the 21st, 900 after it; rent 1,000 on the 1st and 4,000 on the 28th. December so far: 150 + 90, rent 1,000. Income: 5,000 on 10/11 and 6,000 on 10/12, first money in on 2026-11-01 */
export function months(o = {}) {
  const f = base(), T = f.tabs; T['Earlier history'] = T['Earlier history'] && T['Earlier history'].slice(0, 1);
  T.Transactions = [T.Transactions[0], tx('2026-08-04', 'Aroma', 70, 'Food & Drinks'), tx('2026-09-12', 'Zara', 260), tx('2026-10-15', 'Wolt', 80, 'Food & Drinks'), tx('2026-11-05', 'Zara', 100), tx('2026-11-21', 'Wolt', 200, 'Food & Drinks'), tx('2026-11-25', 'KSP', 900), tx('2026-12-10', 'Zara', 150), tx('2026-12-20', 'Wolt', 90, 'Food & Drinks')];
  T.Income = [T.Income[0], ...(o.noIncome ? [] : [['2026-11-10', 'Demo Ltd', nis(5000), 'Salary', ''], ['2026-12-10', 'Demo Ltd', nis(6000), 'Salary', '']])];
  T.Bank = [T.Bank[0], out('2026-11-01', 'שכר דירה', 1000), out('2026-11-28', 'ועד בית שנתי', 4000), out('2026-12-01', 'שכר דירה', 1000), out('2026-12-02', 'ישראכרט – חיוב כרטיס', 1200), ...(o.noBalance ? [] : [['2026-12-20', '11:40', 'יתרה בחשבון', '', '', '7300', 'Bank check', '']])];
  if (o.nothing) for (const k of ['Transactions', 'Income', 'Bank']) T[k] = [T[k][0]];
  return f;
}
