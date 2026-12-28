// Invented financial lives of different sizes, for the compatibility tests and the preview. No node code here: it also runs in a browser.
// profile(name or options) → { tabs, me, prefs, truth }. truth is added up while the rows are made, never read back from the app. Today is 2026-12-21.
const TODAY = '2026-12-21', DAY = 864e5, iso = (t) => new Date(t).toISOString().slice(0, 10), T0 = Date.parse(TODAY + 'T00:00:00Z');
const r2 = (v) => Math.round(v * 100) / 100, nis = (v) => (v < 0 ? '-' : '') + '₪' + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const rng = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
const shift = (m, k) => { const [y, mo] = m.split('-').map(Number); return new Date(Date.UTC(y, mo - 1 + k, 1)).toISOString().slice(0, 7); };
const lastDay = (m) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).getUTCDate();

const SHOPS = [['Shufersal', 'Food & Drinks', 180], ['Wolt', 'Food & Drinks', 90], ['Aroma', 'Food & Drinks', 45], ['Rami Levy', 'Food & Drinks', 240], ['Paz Yellow', 'Transport', 190], ['Pango', 'Transport', 22], ['Super-Pharm', 'Health', 110], ['Zara', 'Shopping', 230], ['KSP', 'Shopping', 420], ['AliExpress', 'Shopping', 60], ['Yes Planet', 'Going out', 95], ['Steam', 'Hobbies', 70], ['Partner', 'Bills', 89], ['Electric company', 'Bills', 310], ['Booking.com', 'Travel', 900], ['El Al', 'Travel', 1400]];
const LONG = [['המרכז הישראלי לאספקת ציוד גינון, השקיה ותאורת חוץ בע״מ', 'Shopping', 380], ['The Extraordinarily Long International Trading and Hospitality Company', 'Going out', 260]];
const OWN = [['משחקיית הנכדים', 'נכדים', 140], ['עמותת לב פתוח', 'תרומות', 200], ['וטרינר השכונה', 'חיות מחמד', 170]];
const ISSUERS = ['ישראכרט בע״מ – חיוב כרטיס', 'מקס איט פיננסים', 'כאל – כרטיסי אשראי לישראל', 'אמריקן אקספרס', 'דיינרס קלאב', 'לאומי קארד', 'ויזה כאל', 'MAX IT FINANCE'];
const ART = [['#0B1B3A', '#2D5BD0', '#8FB4FF'], ['#1A1A1C', '#46464C', '#D8B45A'], ['#3A0F2B', '#A3266B', '#FFA9D0'], ['#06281F', '#12785A', '#8FF0CC'], ['#2B1507', '#B4561A', '#FFD0A0'], ['#20124A', '#6A3BD8', '#CDB8FF'], ['#0C2430', '#1C7A96', '#A8E8FA'], ['#3B1010', '#A82A2A', '#FFB6AE']];
export const art = (i) => { const [a, b, c] = ART[i % ART.length]; return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 428 270"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="428" height="270" fill="url(#g)"/><circle cx="${330 + (i % 3) * 20}" cy="${60 + (i % 4) * 20}" r="150" fill="${c}" opacity=".10"/><circle cx="${370 - (i % 3) * 20}" cy="20" r="110" fill="${c}" opacity=".10"/><rect x="34" y="92" width="52" height="40" rx="8" fill="#E3C27A"/><path d="M34 112h52M52 92v40M68 92v40" stroke="#8D713A" stroke-width="2" fill="none"/><circle cx="352" cy="222" r="22" fill="${c}" opacity=".85"/><circle cx="380" cy="222" r="22" fill="#fff" opacity=".45"/></svg>`); };

export const PROFILES = {
  current: { cards: 2, tx: 1100, months: 26, holdings: 3, funds: 3, policies: 2, subs: 7, watch: 12, due: 2, salaries: 1, oldShares: true },
  family: { cards: 8, tx: 6000, months: 36, holdings: 26, funds: 7, policies: 9, subs: 18, watch: 40, due: 9, salaries: 4, scale: 4, banks: 3, brokers: 2, second: true, long: true, own: true, noArt: 2, order: 5, bankName: 'בנק לדוגמה' },
  extreme: { cards: 15, tx: 50000, months: 60, holdings: 110, funds: 14, policies: 25, subs: 60, watch: 130, due: 60, salaries: 8, scale: 60, banks: 6, brokers: 5, second: true, long: true, own: true, noArt: 5, order: 0, overdraft: true, bankName: 'בנק לדוגמה' },
  minimal: { cards: 0, tx: 9, months: 1, holdings: 0, funds: 0, policies: 1, subs: 2, watch: 0, due: 0, salaries: 0, missing: true },
};

export function profile(name) {
  const o = { scale: 1, ...(typeof name === 'string' ? PROFILES[name] : name) }, R = rng(o.seed || 7), truth = {}, tabs = {}, month = TODAY.slice(0, 7);
  /* cards. The first two use the pictures that come with the app */
  const cards = Array.from({ length: o.cards }, (_, i) => (i === 0 ? '0000' : i === 1 ? '1111' : String(2000 + i * 137).slice(0, 4)));
  const conf = {}; cards.forEach((c, i) => { if (i < o.cards - (o.noArt || 0)) conf[c] = { src: art(i), name: ['כרטיס ראשי', 'כרטיס משני', 'כרטיס משפחתי', 'כרטיס עסקי', 'כרטיס נסיעות', 'כרטיס דלק', 'Premium Travel Rewards', 'כרטיס סטודנט'][i % 8] }; });

  /* purchases, oldest first */
  const shops = SHOPS.concat(o.long ? LONG : [], o.own ? OWN : []), tx = [], perMonth = Math.max(1, Math.floor(o.tx / o.months)), spent = {}, byCard = {}, byCat = {}, year = {};
  const y0 = shift(month, -11);
  for (let k = o.months - 1; k >= 0; k--) {
    const m = shift(month, -k), end = k ? lastDay(m) : 21, n = k ? perMonth : o.tx - perMonth * (o.months - 1);
    for (let i = 0; i < n; i++) {
      const s = shops[Math.floor(R() * shops.length)], d = m + '-' + String(1 + Math.floor((i / n) * end)).padStart(2, '0'), back = R() < 0.01, a = r2((back ? -1 : 1) * s[2] * (0.6 + R() * 0.9) * o.scale), c = cards.length ? cards[Math.floor(R() * R() * cards.length)] : '';
      tx.push([d, s[0], s[1] === 'Food & Drinks' ? 'אוכל' : 'קנייה', nis(a), s[1], 'Statement', c, 'OK']);
      spent[m] = (spent[m] || 0) + a; if (m === month) byCard[c] = (byCard[c] || 0) + a; if (m >= y0) { byCat[s[1]] = (byCat[s[1]] || 0) + a; year.total = (year.total || 0) + a; }
    }
  }
  tabs.Transactions = [['Date', 'Merchant', 'What', 'Amount (₪)', 'Category', 'Source', 'Card', 'Flag'], ...tx];

  /* income, and the bank account the Bank tab follows: card bills of several issuers (already counted as purchases) and payments that really left */
  const WHO = ['Demo Startup Ltd', 'חברת הדוגמה', 'שכר דירה מהדירה בחיפה', 'קצבת ביטוח לאומי', 'Consulting Partners International', 'דיבידנד', 'פנסיה', 'החזר מס'], income = [], bank = [], earned = {}, direct = {};
  for (let k = Math.min(o.months, 24) - 1; k >= 0; k--) {
    const m = shift(month, -k);
    for (let i = 0; i < o.salaries; i++) { const a = r2((7200 + i * 1350) * o.scale); income.push([m + '-0' + (1 + i % 9), WHO[i % WHO.length], nis(a), i ? 'Other' : 'Salary', 'הכנסה לדוגמה']); earned[m] = (earned[m] || 0) + a; }
    if (o.missing) continue;
    for (let i = 0; i < Math.min(o.cards, ISSUERS.length); i++) bank.push([m + '-02', '', ISSUERS[i], String(900 * o.scale), 'Out', '', 'Hapoalim (bank check)', 'חיוב חודשי']);
    for (const [w, a] of [['ועד בית', 320], ['העברה למיכאל לוי', 450], ...(o.long ? [['Pizza Express', 95], ['העברה למקס כהן', 610]] : [])]) { bank.push([m + '-05', '', w, String(a), 'Out', '', 'Hapoalim (bank check)', '']); direct[m] = (direct[m] || 0) + a; }
  }
  const balance = o.missing ? null : o.overdraft ? -48250.75 : r2(12480 * o.scale);
  if (balance != null) bank.push(['2026-12-13', '10:05', 'יתרה בחשבון', '', '', '9800', 'Bank check', 'hapoalim ✓'], ['2026-12-20', '11:42', 'יתרה בחשבון', '', '', String(balance), 'Bank check', 'hapoalim ✓']);
  tabs.Income = [['Date', 'From', 'Amount (₪)', 'Type', 'Note'], ...income];
  tabs.Bank = [['Date', 'Time', 'What', 'Amount (₪)', 'In/Out', 'Balance after (₪)', 'Source', 'Note'], ...bank];

  /* investments in the main account: a full ledger, prices and month-end statements */
  const FX = 3.4, syms = Array.from({ length: o.holdings }, (_, i) => 'Q' + String.fromCharCode(65 + Math.floor(i / 26), 65 + i % 26) + 'X'), days = []; for (let t = Date.parse('2025-12-01T00:00:00Z'); t <= Date.parse('2026-12-18T00:00:00Z'); t += DAY) if (![0, 6].includes(new Date(t).getUTCDay())) days.push(iso(t));
  const px = (i, d) => r2((40 + (i * 37) % 260) * (1 + 0.16 * Math.sin(d / 41 + i) + d * 0.0005 * ((i % 5) - 1))), units = (i) => (5 + (i * 13) % 60) * Math.ceil(o.scale / 2), nm = (i) => (o.long && i % 9 === 4 ? 'Consolidated International Semiconductor and Infrastructure Holdings ' : 'Demo Holdings ') + (i + 1);
  const L = [], start = '2025-12-02', cost = syms.map((_, i) => r2(units(i) * px(i, 2))), usd = r2(cost.reduce((a, b) => a + b, 0)), led = (d, kind, s, i, u, p, cur, a, b) => L.push([d, '', kind, s, s && nm(i), u, p, cur, a, b, '', '', 'verified', 'test', '', s ? String(9000 + i) : '', d + kind + s]);
  const cashIls = 5000 * o.scale, posAt = [], hist = []; let exc = 0;
  if (o.holdings) {
    led(start, 'deposit', '', 0, '', '', 'ILS', r2(usd * FX + cashIls), ''); led(start, 'fx', '', 0, '', '', 'USD', -r2(usd * FX), usd);
    syms.forEach((s, i) => led('2025-12-03', 'buy', s, i, units(i), px(i, 2), 'USD', '', -cost[i]));
    for (let k = 12; k >= 1; k--) { const m = shift(month, -k), d = m + '-' + lastDay(m), q = days.filter((x) => x <= d).length - 1; if (d < '2025-12-04') continue; let v = cashIls; syms.forEach((s, i) => { const val = r2(units(i) * px(i, q) * FX); v += val; posAt.push([d, String(9000 + i), s, nm(i), units(i), px(i, q), 'USD', val, r2(cost[i] * FX), FX, d]); }); hist.push([d, r2(v)]); }
    exc = r2(cashIls + syms.reduce((a, s, i) => a + r2(units(i) * px(i, days.length - 1) * FX), 0));
  }
  const head = ['Date', 'USDILS', 'SPY', ...syms.slice(0, 11)]; while (head.length < 14) head.push(''); head.push('', 'Symbol', 'Google symbol', 'Price now', 'Last trade'); head.splice(14, 1); head.push('', ...syms.slice(11));
  const market = days.map((d, q) => { const r = [d, FX, r2(600 + q * 0.4), ...syms.slice(0, 11).map((_, i) => px(i, q))]; while (r.length < 14) r.push(''); r.push(...['', '', '', '']); r.push('', ...syms.slice(11).map((_, i) => px(i + 11, q))); return r; });
  /* the live cells sit in P:S (columns 16–19) */
  const fixCols = (r, live) => { const a = r.slice(0, 14), b = r.slice(19); return [...a, '', ...live, '', ...b]; };
  tabs['Market data'] = [fixCols(head, ['Symbol', 'Google symbol', 'Price now', 'Last trade']), ...market.map((r, q) => fixCols(r, q < syms.length ? [syms[q], 'NASDAQ:' + syms[q], px(q, days.length - 1), '2026-12-18 16:00'] : ['', '', '', '']))];
  tabs.Ledger = [['Date', 'Settled', 'Event', 'Symbol', 'Name', 'Units', 'Price', 'Currency', 'Cash ₪', 'Cash $', 'Fee ₪', 'USD/ILS', 'Status', 'Source', 'Note', 'Code', 'Id'], ...L];
  tabs.Holdings = [['Code', 'Symbol', 'Name', 'Type', 'Currency', 'Price source', 'Units', 'Status'], ...syms.map((s, i) => [String(9000 + i), s, nm(i), i % 3 ? 'US stock' : 'US ETF', 'USD', 'NASDAQ:' + s])];
  tabs['Statement positions'] = [['Period end', 'Code', 'Symbol', 'Name', 'Units', 'Price', 'Currency', 'Value ₪', 'Cost ₪', 'USD/ILS', 'Id'], ...posAt];
  tabs['Portfolio history'] = [['Date', 'Value'], ...hist]; tabs['Earlier history'] = [['Date', 'Amount ₪', 'Confidence', 'What', 'Source']]; tabs.Lots = [['Date', 'Holding', 'Action', 'Units', 'Price per unit', 'Currency', 'Total (₪)', 'Total ($)']]; tabs['Price history'] = [['Date', 'Close', '', 'Date', 'Close']];
  /* the hand-kept price list: every holding first, then the settings rows */
  tabs['Live prices'] = [['Holding', 'Ticker', 'Units', 'Price at last report', 'Price now', 'Currency', '₪ at report', '₪ now', 'Change'], ...syms.map((s, i) => [nm(i) + ' (' + s + ')', 'NASDAQ:' + s, String(units(i)), '', String(px(i, days.length - 1)), 'USD', '', '', '']), ['Total', '', '', '', '', '', '', '', ''], [], ['Settings'], ['USD/ILS now', String(FX)], ['Last report date', '2026-11-30'], ['Prices checked', '2026-12-21 09:00'], ...syms.map((s, i) => [s + ' change today', String(r2(((i % 7) - 3)) / 100)])];

  /* accounts kept as one line each: funds, other banks, other brokers */
  const acct = [], part = { invest: exc, pension: 0, bank: balance || 0 }, funds = [], add = (g, account, type, holding, v, note, c) => { acct.push([account, type, holding, v == null ? '' : nis(v), '2026-12-01', note || '', c == null ? '' : String(c)]); part[g] += v || 0; if (g === 'pension') funds.push(v); };
  if (o.holdings) { acct.push(['Excellence · Cash', 'Cash', 'Statement cash', cashIls, TODAY, '', cashIls]); }
  const F = [['Pension · Harel comprehensive', 'Pension fund', 'Harel', 50000, 'Fee 0.5% of savings · 8.31% yearly return'], ['Provident fund · Menora', 'Kupat gemel (inactive)', 'Menora', 1500, 'Fee 0.23% of savings · 10.46% yearly return'], ['Study fund · demo', 'Keren hishtalmut', 'Demo fund', 9000, 'Fee 0.18% of savings · 8.67% yearly return'], ['Migdal · פנסיה משלימה', 'Pension fund', 'Migdal', 212000, ''], ['Pension · Harel supplementary', 'Pension fund', 'Harel', 88000, 'Fee 0.22% of savings · 7.1% yearly return'], ['אלטשולר שחם · קופת גמל להשקעה', 'קופת גמל להשקעה', 'Altshuler', 143500, ''], ['Study fund · כלל', 'קרן השתלמות', 'Clal', 260000, 'Fee 0.6% of savings · 9.3% yearly return'], ['הפניקס · ביטוח מנהלים', 'ביטוח מנהלים', 'Phoenix', 410000, '']];
  for (let i = 0; i < o.funds; i++) { const f = F[i % F.length], n = Math.floor(i / F.length); add('pension', f[0] + (n ? ' ' + (n + 1) : ''), f[1], f[2], r2(f[3] * (i < 3 ? 1 : o.scale / 4)), f[4]); }
  if (o.oldShares) add('invest', 'Bank Hapoalim · Demo shares (DEMO)', 'Israeli stock', '4 shares', 288, '');
  for (let i = 0; i < (o.banks || 0); i++) add('bank', ['בנק שני · עו״ש משותף', 'Bank Leumi · current account', 'פיקדון · שלושה חודשים', 'Foreign account · EUR', 'בנק דיגיטלי · עו״ש', 'חשבון עסק · עו״ש'][i % 6], ['Bank account', 'Current account', 'Deposit', 'Bank account', 'חשבון עו״ש', 'חשבון עו״ש'][i % 6], '', r2((o.overdraft && i === 1 ? -3100 : 23111 + i * 5400) * o.scale / 4));
  for (let i = 0; i < (o.brokers || 0); i++) add('invest', ['Interactive Brokers · portfolio', 'מיטב טרייד · תיק עצמאי', 'Excel Trade · second account', 'IBI · managed portfolio', 'eToro · portfolio'][i % 5], ['Brokerage account', 'תיק השקעות', 'Brokerage account', 'Managed portfolio', 'Brokerage account'][i % 5], '', r2((61000 + i * 17000) * o.scale / 4), '', r2((52000 + i * 17000) * o.scale / 4));
  if (o.second) { add('invest', 'Excellence 2', 'Brokerage account', '', r2(37500 * o.scale / 4), ''); add('invest', 'Excellence 2 · Old (QAAX)', 'US ETF', '', r2(8200 * o.scale / 4), ''); add('invest', 'Excellence 2 · Cash', 'Cash', '', r2(1900 * o.scale / 4), ''); }
  tabs.Investments = [['Account', 'Type', 'Holding', 'Value (₪)', 'Updated', 'Note', 'Cost (₪)'], ...acct];
  tabs['Pension history'] = [['Date', 'v', 'd', 's'], ...(o.funds ? [['2025-06-30', '12362', '12000', 'Demo'], ['2025-12-31', '24730', '24000', 'Demo'], ['2026-06-30', '38000', '36000', 'Demo'], ['2026-12-01', '50000', '45000', 'Demo']] : [])];

  /* fixed payments and notifications */
  let perMonthSubs = 0; const SV = ['Netflix', 'Spotify', 'iCloud+', 'YouTube Premium', 'ChatGPT Plus', 'Disney+', 'Amazon Prime'], subs = [];
  for (let i = 0; i < o.subs; i++) { const yearly = i % 6 === 5, ended = o.subs > 6 && i % 10 === 9, p = 19.9 + (i * 7) % 60 + (yearly ? 300 : 0), pm = yearly ? p / 12 : p; subs.push([i < SV.length ? SV[i] : (o.long && i % 8 === 0 ? 'מינוי שנתי למגזין הבינלאומי לצילום, אמנות ועיצוב ' : 'Service ') + (i + 1), nis(p), yearly ? 'Yearly' : 'Monthly', o.missing ? '' : iso(T0 + (2 + (i * 5) % 90) * DAY), nis(r2(pm)), ended ? 'Ended' : 'Active', '']); if (!ended) perMonthSubs += r2(p) / (yearly ? 12 : 1); }
  tabs.Subscriptions = [['Service', 'Price (₪)', 'Billing', 'Next renewal', 'Per month (₪)', 'Status', 'Note'], ...subs];
  const PL = ['Car insurance', 'Health plan', 'ביטוח דירה ותכולה', 'ביטוח חיים', 'ביטוח משכנתה', 'Travel insurance (ביטוח נסיעות לחו״ל לכל המשפחה)', 'ביטוח שיניים', 'אובדן כושר עבודה', 'ביטוח סיעודי']; let premium = 0;
  tabs.Insurance = [['Policy', 'Per month (₪)', 'Source', 'Updated', 'Note'], ...Array.from({ length: o.policies }, (_, i) => { const p = 48 + (i * 57) % 400; premium += p; return [PL[i % PL.length] + (i >= PL.length ? ' ' + (i + 1) : ''), nis(p), 'Policy', o.missing ? '' : '2026-01-15', '']; })];
  tabs.Upcoming = [['Date', 'What', 'Amount (₪)', 'In/Out', 'Source', 'Status', 'Note'], ...Array.from({ length: o.due }, (_, i) => [iso(T0 + ((i % 30) - 3) * DAY), (o.long && i % 7 === 2 ? 'תשלום אחרון עבור שיפוץ המטבח, המרפסת וחדר האמבטיה בדירה שבחיפה ' : 'תשלום לדוגמה ') + (i + 1), nis((200 + i * 35) * o.scale), 'Out', 'מייל', 'Open', ''])];
  tabs.Watchlist = [['List', 'Section', 'Google symbol', 'Label', 'Name', 'Price', 'Change', 'Change %', '52w low', '52w high', 'Volume', 'Market cap', 'Currency', 'Last 3 months (date:close)', 'SMA 150', 'vs SMA 150 %', 'ATR 14', 'SMA 150 (a month ago)', 'Prev close', 'Last trade', 'Avg volume', 'P/E', 'Open', 'Day high', 'Day low', 'EPS', 'Beta'],
    ...Array.from({ length: o.watch }, (_, i) => { const p = 20 + (i * 17) % 400, s = 'W' + String.fromCharCode(65 + Math.floor(i / 26), 65 + i % 26); return ['ראשית', i % 4 ? 'מניות' : 'קרנות', 'NASDAQ:' + s, s, 'Watch Demo ' + (i + 1), String(p), String(((i % 7) - 3) * p / 100), String((i % 7) - 3), String(p * 0.7), String(p * 1.3), '1000000', '', 'USD', '2026-10-01:' + p + ',2026-11-02:' + p * 1.03 + ',2026-12-15:' + p * 0.99, String(p * 1.02), '-2', '3.0', String(p), String(p * 0.99), '18/12 16:40', '900000', '20', String(p), String(p * 1.01), String(p * 0.98), '3', '1.1']; })];
  tabs['Alert settings'] = [['Setting', 'Value'], ['Near SMA %', '3'], ['Stop ATR multiple', '1.5']];
  tabs.Health = [['Key', 'Name', 'Last attempt', 'Last finished', 'Last success', 'Status', 'Error', 'Expected every (hours)', 'Note'], ['quick_log', 'Quick money log', '2026-12-21 09:23', '2026-12-21 09:24', '2026-12-21 09:24', 'ok', '', '14', '']];

  const prev = shift(month, -1), at = (x, m) => r2(x[m] || 0);
  const left = Object.entries(direct).reduce((s, [m, v]) => s + (m >= y0 && m <= month ? v : 0), 0);          // what left the bank directly is a part of the year too
  Object.assign(truth, { month, spend: r2(at(spent, month) + at(direct, month)), spendPrev: r2(at(spent, prev) + at(direct, prev)), purchases: at(spent, month), income: Object.keys(earned).length ? at(earned, month) : null, byCard: Object.fromEntries(cards.map((c) => [c, r2(byCard[c] || 0)])), cards, byCat: Object.fromEntries(Object.entries(left ? { ...byCat, Other: (byCat.Other || 0) + left } : byCat).map(([k, v]) => [k, r2(v)])), year: r2((year.total || 0) + left),
    parts: { invest: r2(part.invest), pension: r2(part.pension), bank: r2(part.bank) }, total: o.missing ? null : r2(part.invest + part.pension + part.bank), excellence: exc, balance, funds: funds.length, subs: r2(perMonthSubs), premium, policies: o.policies, holdings: o.holdings, due: o.due });
  return { tabs, truth, me: { cards: conf, cardOrder: cards.slice(0, o.order == null ? o.cards : o.order), ...(o.bankName ? { bankName: o.bankName } : {}), ...(o.me || {}) } };
}
