// Independent re-implementation of Arnak's key money rules, written from the documented definitions
// (docs/guide.md and each calculation's description), NOT by calling the app's code.
// The test compares these numbers with what the app shows; a mismatch means one of the two is wrong.
const num = (s) => { if (s == null || s === '') return null; const n = Number(String(s).replace(/[^0-9.\-]/g, '')); return Number.isFinite(n) ? n : null; };
const r2 = (v) => Math.round(v * 100) / 100;
const PASS = /tuition|PASS_THROUGH_KEYWORD/i;            // the passThrough rule in tests/fixtures/personal.test.js
const CARD_BILL = /ישראכרט|isracard|אקספרס|express|כאל|לאומי ?קארד|max/i;
const TO_INVEST = /אקסלנס|excellence|השקע/i;

export function expected(fix, month) {
  const T = fix.tabs;
  const tx = (T.Transactions || []).slice(1).map((r) => ({ date: r[0] || '', merchant: r[1] || '', amount: num(r[3]), category: r[4] || '', card: r[6] || '', flag: r[7] || '' }))
    .filter((t) => t.card.trim().toLowerCase() !== 'not mine' && /^\d{4}-\d\d-\d\d/.test(t.date) && t.amount != null);
  const inc = (T.Income || []).slice(1).map((r) => ({ date: r[0] || '', from: r[1] || '', amount: num(r[2]), note: r[4] || '' }))
    .filter((r) => /^\d{4}-\d\d-\d\d/.test(r.date) && r.amount != null && !PASS.test(r.note + ' ' + r.from));
  const bank = (T.Bank || []).slice(1).map((r) => ({ date: r[0] || '', time: r[1] || '', what: r[2] || '', amount: num(r[3]), dir: r[4] || '', balance: num(r[5]), source: r[6] || '', note: r[7] || '' })).filter((b) => b.date);
  // money that left the bank directly, without card bills, investment transfers, pass-through money and bank-check rows
  const bankOut = (m) => bank.filter((b) => b.date.slice(0, 7) === m && /^out$/i.test(b.dir) && b.amount > 0 && !CARD_BILL.test(b.what)
    && !TO_INVEST.test(b.what + ' ' + b.note) && !PASS.test(b.what + ' ' + b.note) && !/^bank check$/i.test(b.source)).reduce((s, b) => s + b.amount, 0);
  const spend = (m) => r2(tx.filter((t) => t.date.slice(0, 7) === m && t.category !== 'Investing').reduce((s, t) => s + t.amount, 0) + bankOut(m));
  const income = (m) => r2(inc.filter((t) => t.date.slice(0, 7) === m).reduce((s, t) => s + t.amount, 0));
  const prevMonth = (m) => { const [y, mo] = m.split('-').map(Number); return mo === 1 ? (y - 1) + '-12' : y + '-' + String(mo - 1).padStart(2, '0'); };
  const withBal = bank.filter((b) => b.balance != null).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const balance = withBal.length ? withBal[withBal.length - 1].balance : null;
  const inv = (T.Investments || []).slice(1).filter((r) => r[0]).map((r) => ({ account: r[0], value: num(r[3]) }));
  const invTotal = inv.reduce((s, r) => s + (r.value || 0), 0);
  const excellence = inv.filter((r) => /^Excellence/.test(r.account)).reduce((s, r) => s + (r.value || 0), 0);
  const pension = inv.filter((r) => !/^Excellence/.test(r.account)).reduce((s, r) => s + (r.value || 0), 0);
  const subs = (T.Subscriptions || []).slice(1).filter((r) => r[0] && r[5] === 'Active').reduce((s, r) => s + (r[2] === 'Yearly' ? (num(r[1]) || 0) / 12 : (num(r[1]) || 0)), 0);
  // unusual purchases: (1) same merchant + amount within 3 days, (2) subscription price moved >10%, (3) >= max(250, 3x category median)
  const ux = tx.filter((t) => t.category !== 'Investing' && !/^(ok|תקין)\b/i.test(t.flag.trim())).sort((a, b) => a.date.localeCompare(b.date));
  const all = tx.filter((t) => t.category !== 'Investing').sort((a, b) => a.date.localeCompare(b.date));
  const flagged = new Set();
  const days = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5;
  for (let i = 0; i < all.length; i++) for (let j = i - 1; j >= 0 && days(all[j].date, all[i].date) <= 3; j--)
    if (all[i].amount >= 50 && all[j].merchant === all[i].merchant && Math.abs(all[j].amount - all[i].amount) < 0.01) { flagged.add(all[i]); break; }
  const by = {}; for (const t of all) if (t.amount > 0) (by[t.category] ??= []).push(t.amount);
  const med = (a) => { const s = [...a].sort((x, y) => x - y), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
  for (const t of all) { const l = by[t.category]; if (!l || l.length < 5 || !(t.amount > 0) || t.category === 'Travel' || t.category === 'Subscriptions') continue; if (t.amount >= Math.max(250, 3 * med(l))) flagged.add(t); }
  const firstWord = (m) => String(m).toLowerCase().replace(/[^a-z\u0590-\u05ff]+/g, ' ').trim().split(' ')[0] || String(m);
  const seen = {}; for (const t of all) { if (t.category !== 'Subscriptions' || !(t.amount > 0)) continue; const l = (seen[firstWord(t.merchant)] ??= []); let p = null; for (let j = l.length - 1; j >= 0; j--) { const q = t.amount / l[j].amount; if (q >= 0.5 && q <= 2) { p = l[j]; break; } } if (p && Math.abs(t.amount / p.amount - 1) > 0.1) flagged.add(t); l.push(t); }
  const unusual = [...flagged].filter((t) => ux.includes(t)).map((t) => t.date + ' ' + t.merchant + ' ' + t.amount).sort();
  return {
    month, spend: spend(month), spendPrev: spend(prevMonth(month)), income: income(month),
    balance, total: r2(invTotal + (balance || 0)), excellence: r2(excellence), pension: r2(pension), subsPerMonth: r2(subs), unusual,
  };
}
