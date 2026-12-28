// Investment accounts that were counted wrongly: bonds, options, missing deposits, a broker's own list, pence.  node tests/figures-book.mjs
// No browser. Every row is invented; the expected total is worked out by hand beside it. '~' = the total must be marked partial.
import { createRequire } from 'node:module'; const q = createRequire(import.meta.url), M = q('../app/core/money.js'), R = q('../app/core/records.js'), B = q('../app/core/book.js');
const T = '2026-12-21', HA = ['Account ID', 'Name', 'Institution', 'Type', 'Group', 'Currency', 'Tax', 'Detail', 'Status', 'Cost method', 'Value', 'As of', 'Note'], HM = ['Date', 'Account', 'Type', 'Symbol', 'Quantity', 'Price', 'Amount', 'Currency', 'Fee', 'Tax', 'Link', 'Fingerprint', 'Status'], HP = ['Account', 'Date', 'Symbol', 'Quantity', 'Price', 'Currency', 'Cost', 'Value', 'Import', 'Status'], HS = ['Symbol', 'Name', 'Type', 'Currency', 'Price now', 'Price date', 'Typed price', 'Typed date'];
const acc = (id, cur = 'USD', detail = 'movements') => [id, id, '', '', 'investments', cur, '', detail, 'Open', '', '', '', ''], LIST = [acc('a', 'USD', 'positions')], GBP = [acc('a', 'GBP', 'positions')];
const total = (o) => {
  const a = R.accounts([HA, ...(o.accs || [acc('a')])]).rows, act = R.activity([HM, ...(o.act || [])], a), pos = R.positions([HP, ...(o.pos || [])], a), sec = R.securities([HS, ...(o.sec || [])]);
  const w = B.worth(B.build({ accounts: a, activity: act.rows, positions: pos.rows, securities: sec.rows, prices: {}, rates: M.book((o.rates || []).map(([date, from, to, rate]) => ({ date, from, to, rate }))), base: o.base || 'USD', day: T, today: T }), []);
  return (w.total == null ? 'none' : String(+w.total.toFixed(2))) + (w.partial ? ' ~' : '');
};
let bad = 0; const ck2 = (name, got, want) => { const y = JSON.stringify(got) === JSON.stringify(want); if (!y) bad++; console.log((y ? 'PASS ' : 'FAIL ') + name + (y ? '' : '  — got ' + JSON.stringify(got))); }, is = (name, o, want) => { let got; try { got = total(o); } catch (e) { got = 'crash: ' + e.message; } if (got !== want) bad++; console.log((got === want ? 'PASS ' : 'FAIL ') + name + (got === want ? '' : '  — got ' + got + ', want ' + want)); };
const dep = (v, d = '2026-01-02') => [d, 'a', 'deposit', '', '', '', v, 'USD'], tr = (d, t, s, n, p, v, fee = '') => [d, 'a', t, s, n, p, v, 'USD', fee], at = (s, p, name = s, type = 'Stock', cur = 'USD') => [s, name, type, cur, p, T], P = (s, n, p, cost = '', value = '', d = '2026-11-30', cur = 'USD') => ['a', d, s, n, p, cur, cost, value];
const bond = (p) => at('B1', p, 'Acme Corp 4.5% 2030', 'Bond'), opt = (p) => at('OPT', p, 'AAPL Jan 15 2027 200 Call', 'Option'), X = [at('X', 120)], tenX = tr('2026-02-01', 'buy', 'X', 10, 100, -1000), B49 = tr('2026-02-01', 'buy', 'B1', 5000, 98, -4900);

/* bonds: 5,000 of face value at 98.5 is 4,925 */
is('bond, value printed', { accs: LIST, pos: [P('B1', 5000, 98.5, 4900, 4925)], sec: [bond('')] }, '4925');
is('bond, bought for 4,900, price today: 5,100 + 4,925', { act: [dep(10000), B49], sec: [bond(98.5)] }, '10025');
is('bond, a purchase without its amount: what it cost is unknown, never −480,000', { act: [dep(10000), tr('2026-02-01', 'buy', 'B1', 5000, 98, '')], sec: [bond(98.5)] }, '10000 ~');
is('bond, a newer list with a value and no price', { act: [dep(10000), B49], pos: [P('B1', 5000, '', '', 4925)], sec: [bond(98.5)] }, '10025');
is('bond, a part called at 1.00: 7,100 + 3,000 at 98.5', { act: [dep(10000), B49, tr('2026-06-01', 'sell', 'B1', 2000, 1, 2000)], sec: [bond(98.5)] }, '10055');
is('bond in pieces of 1,000 at 985: nothing to divide', { act: [dep(10000), tr('2026-02-01', 'buy', 'B1', 5, 980, -4900)], sec: [bond(985)] }, '10025');
is('a fund of bonds is a fund: 100 at 88', { accs: LIST, pos: [P('TLT', 100, 88)], sec: [at('TLT', '', 'iShares 20+ Year Treasury Bond', '')] }, '8800');
is('a certificate of deposit without a value: named, not 492,500', { accs: LIST, pos: [P('Z9', 5000, 98.5)], sec: [at('Z9', '', 'Marriott CD 5.0% 03/2027', 'Certificate of deposit')] }, 'none ~');
/* a small trade with a large fee doesn't make a share a hundred times cheaper */
is('100 shares at 0.001 with a fee of 9.95', { act: [dep(1000), tr('2026-02-01', 'buy', 'PNY', 100, 0.001, -10.05, 9.95)], sec: [at('PNY', 0.05)] }, '994.95');
is('0.02 of a share with a fee of 9.90, beside 1,000 shares', { act: [dep(10000), tr('2026-02-01', 'buy', 'X', 1000, 5, -5000), tr('2026-03-01', 'buy', 'X', 0.02, 5, -10, 9.9)], sec: [at('X', 6)] }, '10990.12');
is('a share that lost 99%', { act: [dep(10000), tr('2026-02-01', 'buy', 'X', 100, 50, -5000)], sec: [at('X', 0.4)] }, '5040');
/* options: one contract is 100 */
is('option, value printed', { accs: LIST, pos: [P('OPT', 2, 3.5, '', 700)], sec: [opt('')] }, '700');
is('option, 2 bought for 701.30, now 0.03: 298.70 + 6', { act: [dep(1000), tr('2026-02-01', 'buy', 'OPT', 2, 3.5, -701.3)], sec: [opt(0.03)] }, '304.7');
is('option, 0.40 to 9: 918.70 + 1,800', { act: [dep(1000), tr('2026-02-01', 'buy', 'OPT', 2, 0.4, -81.3)], sec: [opt(9)] }, '2718.7');
is('option without any amount: named', { accs: LIST, pos: [P('OPT', 2, 3.5)], sec: [opt('')] }, 'none ~');
/* cash below zero because the deposits were never added */
is('no deposit: 10 at 120, partial', { act: [tenX], sec: X }, '1200 ~');
is('a small deposit doesn\'t explain it', { act: [tenX, dep(10)], sec: X }, '1200 ~');
is('nor does another problem of the account', { act: [tenX, tr('2026-02-03', 'sell', 'Y', 1, 10, 10)], sec: X }, '1200 ~');
is('a fee that was really charged stays: −20', { act: [tr('2026-03-01', 'fee', '', '', '', -20)] }, '-20');
is('borrowed from the broker: 2,400 − 1,020 stays as it is', { act: [dep(1000), tr('2026-02-01', 'buy', 'X', 20, 100, -2000), tr('2026-03-01', 'interest', '', '', '', -20)], sec: X }, '1380');
/* the broker's own list of holdings */
const L = (d, n) => P('X', n, 115, '', '', d);
is('a list of today says 6, not 10', { act: [dep(1000), tenX], pos: [L(T, 6)], sec: X }, '720 ~');
is('a dividend after the list', { act: [dep(1000), tenX, tr('2026-12-05', 'dividend', 'X', '', '', 7)], pos: [L('2026-11-30', 6)], sec: X }, '727 ~');
is('one sold after the list: 5 left, and 120', { act: [dep(1000), tenX, tr('2026-12-05', 'sell', 'X', 1, 120, 120)], pos: [L('2026-11-30', 6)], sec: X }, '720 ~');
is('a split after the list: 20 at 60', { act: [dep(1000), tenX, tr('2026-12-05', 'split', 'X', 10, '', '')], pos: [L('2026-11-30', 10)], sec: [at('X', 60)] }, '1200');
is('the list\'s own cash: 720 + 480', { act: [dep(1000), tenX], pos: [L('2026-11-30', 6), P('', '', '', '', 480)], sec: X }, '1200 ~');
is('BRK.B and BRK B are one share', { act: [dep(1000), tr('2026-02-01', 'buy', 'BRK.B', 2, 500, -1000)], pos: [P('BRK B', 2, 510, '', 1020)], sec: [at('BRK.B', 510)] }, '1020');
is('a list without a price, with cash: 10,000 + 450', { accs: LIST, pos: [P('X', 10, '', '', 10000), P('', '', '', '', 450)] }, '10450');
is('option written as a broker writes it, no type: 300 + 2 × 500', { act: [dep(1000), tr('2026-02-01', 'buy', 'AAPL 01/15/2027 200.00 C', 2, 3.5, -700)], sec: [at('AAPL 01/15/2027 200.00 C', 5, '', '')] }, '1300');
is('option with its fee inside the amount: 435 + 5 × 100 × 1.2', { act: [dep(1000), tr('2026-02-01', 'buy', 'OPT', 5, 1.1, -565)], sec: [opt(1.2)] }, '1035');
/* a share isn't doubted because its price moved, or because of one word of its name */
is('a share 28 times up, a list with its cost', { accs: LIST, pos: [P('NVDA', 100, 140, 500)], sec: [at('NVDA', '')] }, '14000');
is('Treasury Wine Estates is a share', { accs: LIST, pos: [P('TWE', 100, 10)], sec: [at('TWE', '', 'Treasury Wine Estates', '')] }, '1000');
/* agorot: 100 at 8,500 agorot are 8,500 shekels. Now 9,000 agorot */
for (const [name, more] of [['typed price', { sec: [at('X', 9000, 'X', 'Stock', 'ILS')] }], ['list', { pos: [P('X', 100, 9000, '', '', '2026-11-30', 'ILS')], sec: [at('X', '', 'X', 'Stock', 'ILS')] }]]) is('a price in agorot, ' + name, { accs: [acc('a', 'ILS')], base: 'ILS', act: [['2026-01-02', 'a', 'deposit', '', '', '', 10000, 'ILS'], ['2026-02-01', 'a', 'buy', 'X', 100, 8500, -8500, 'ILS']], ...more }, '10500');
/* bought for 1,000 without a deposit, sold for 1,200 months later: what the rows say, and it is marked */
is('a missing deposit that a later sale hides', { act: [tr('2026-02-01', 'buy', 'X', 10, 100, -1000), tr('2026-06-01', 'sell', 'X', 10, 120, 1200)], sec: X }, '200 ~');
/* everything is there, in any order of rows: 1,100 paid in, 110 shares at 12 */
is('the older year below the newer one', { act: [tr('2026-05-03', 'buy', 'X', 10, 10, -100), tr('2026-09-03', 'buy', 'X', 10, 10, -100), dep(1100, '2025-02-01'), tr('2025-02-03', 'buy', 'X', 90, 10, -900)], sec: [at('X', 12)] }, '1320');
is('dividends bought back in one line, then a deposit', { act: [dep(900), tr('2026-01-05', 'buy', 'X', 90, 10, -900), tr('2026-03-01', 'reinvest', 'X', 5, 10, -50), tr('2026-06-01', 'reinvest', 'X', 5, 10, -50), dep(100, '2026-07-01'), tr('2026-07-02', 'buy', 'X', 10, 10, -100)], sec: [at('X', 12)] }, '1320');
is('a deposit written eight days late', { act: [tr('2026-02-03', 'buy', 'X', 90, 10, -900), dep(900, '2026-02-11')], sec: [at('X', 12)] }, '1080');
/* 100 bought at 500 pence for 500 pounds, now 7,000 pence: 9,500 + 7,000 */
is('pence, fourteen times up', { accs: GBP.map((a) => a.map((x) => (x === 'positions' ? 'movements' : x))), base: 'GBP', act: [['2026-01-02', 'a', 'deposit', '', '', '', 10000, 'GBP'], ['2026-02-01', 'a', 'buy', 'V', 100, 500, -500, 'GBP']], sec: [at('V', 7000, 'V', 'Stock', 'GBX')] }, '16500');
{ const N = q('../app/core/read.js').number; ck2('a point after a word, a hyphen between words, 50.–', ['Rs.500', '$12 bi-weekly', 'CHF 50.–', '50,-', '$-5'].map((w) => N(w)), [500, 12, 50, 50, -5]); }
/* pence: 1,000 at 75.3 pence is 753 pounds, whatever the value beside it is written in */
for (const [name, price, value] of [['in pence', 75.3, 75300], ['in pounds', 75.3, 753]]) is('British shares, value ' + name, { accs: GBP, base: 'GBP', pos: [P('VOD', 1000, price, '', value, '2026-11-30', 'GBX')] }, '753');
is('22. cash in pence: 5,000 pence is 50 pounds', { accs: GBP, base: 'GBP', pos: [P('VOD', 1000, 80, '', '', '2026-11-30', 'GBX'), P('', '', '', '', 5000, '2026-11-30', 'GBX')] }, '850');
/* bought three days ago with money that no deposit explains: no return, not 0% and a gain */
{ const RT = q('../app/core/returns.js'), a = R.accounts([HA, acc('a')]).rows, act = R.activity([HM, tr('2026-12-18', 'buy', 'X', 10, 100, -1000)], a), v = RT.over(RT.prepare({ accounts: a, activity: act.rows, positions: [], securities: R.securities([HS, at('X', 120)]).rows, prices: { X: [['2026-12-18', 100], [T, 120]] }, rates: {}, base: 'USD', day: T, today: T }), ['a'], {}); if (v.why !== 'cash_below_zero' || v.gain != null) bad++; console.log((v.why === 'cash_below_zero' && v.gain == null ? 'PASS ' : 'FAIL ') + 'a purchase of three days ago without a deposit has no return', v.why, v.gain); }
/* which bank lines pay a card bill, and which are money that left */
const A = q('../app/core/accounts.js'), ck = ck2;
ck('card bills', ['HSBC CREDIT CARD', 'LLOYDS BANK CREDIT CARD DD', 'BK OF AMER VISA ONLINE PMT', 'TARGET CARD SRVC BILL PAY', 'CHASE CREDIT CRD AUTOPAY', 'Payment to Chase card ending in 1234', 'CAPITAL ONE MOBILE PMT', 'Credit card payment', 'CITI PAYMENT', 'ישראכרט', 'חיוב כרטיס אשראי', 'תשלום כרטיס אשראי', 'CHASE CREDIT CRD AUTOPAY 231105 XXXXXXXX JOHN DOE', 'CITI AUTOPAY PAYMENT 230912 451234 JOHN SMITH', 'CITI CARD ONLINE DES:PAYMENT ID:4312 INDN:JOHN DOE', 'DISCOVER DES:E-PAYMENT ID:4417 INDN:DOE JOHN', 'CAPITAL ONE DES:MOBILE PMT INDN:JOHN DOE', 'WF Credit Card DES:AUTO PAY', 'Payment to Chase Sapphire', 'Chase Freedom payment', 'BILL PAYMENT VIA FASTER PAYMENT TO CREDIT CARD REFERENCE 1234', 'LLOYDS BANK CARDS', 'SANTANDER CARDS', 'MBNA LIMITED', 'TESCO BANK CC DD', 'SYNCB PAYMENT', 'Online Banking payment to CRD 4417 Confirmation# 12345', 'אמקס', 'מסטרקרד', 'חיוב לכרטיס 4417', 'חיוב כרטיס פלייקארד', 'HSBC CREDIT CARD DIRECT DEBIT', 'Citi Card 9021 Payment', 'CHASE CREDIT CRD AUTOPAY 260401 JANE ROE'].filter((w) => !A.cardBill(w, {})), []);
ck('not card bills', ['CHASE MTG AUTOPAY', 'CHEVY CHASE HOA DES:PAYMENT', 'CREDIT CARD PAYMENT TARGET', 'CC PAYMENT NETFLIX', 'NEWDAY YOGA', 'CARD 1234 PAYMENT', 'CARD ID PAYMENT', 'Pokemon cards payment', 'CREDIT CARD READER PAYMENT', 'CREDIT CARD SURCHARGE', 'PAYMENT TO CARDS DIRECT', 'CAPITAL ONE CAFE CARD', 'CHASE AUTO LOAN PAYMENT', 'CHASE HOME PAYMENT', 'CAPITAL ONE AUTO PAYMENT', 'CHASE AUTO FINANCE', 'CHASE MANOR RENT PAYMENT', 'CITI BIKE PAYMENT', 'Card payment auto parts store', 'CARD PAYMENT ONLINE BOOKSHOP', 'Greeting card payment', 'Library card payment', 'Payment for ID card', 'קניה בכרטיס אשראי שופרסל', 'משיכה בכרטיס אשראי', 'תשלום כרטיס טיסה', 'PAYMENT TO CARD FACTORY'].filter((w) => A.cardBill(w, {})), []);
/* a currency named in words is never the Sheet's own, unless it is */
ck('another currency in words', ['9 kr', '9 yen', '40 francs', '9 Kč', '9 zl', '9 pesos', '9 שח', 'NZ$9', '100 AED', '9 baht', '₴9', 'CDN$9'].filter((w) => !M.contradicts(w, 'USD')), []);
ck('the Sheet\'s own currency in words', [['99,00 kr', 'SEK'], ['99 kr', 'DKK'], ['99,00 Kč', 'CZK'], ['NZ$99', 'NZD'], ['AU$12', 'AUD'], ['1 234 Ft', 'HUF'], ['50 lei', 'RON'], ['Rs 500', 'INR'], ['RM12.50', 'MYR'], ['Rp12.000', 'IDR'], ['12,50 TL', 'TRY'], ['12.50 Fr.', 'CHF'], ['100 AED', 'AED'], ['850 yen', 'JPY'], ['9 zł', 'PLN'], ['50 ש״ח בלבד', 'ILS'], ['₪50 כולל מע״מ', 'ILS'], ['$15 incl VAT', 'USD'], ['$15 per user', 'USD'], ['ca. 50 €', 'EUR'], ['$9.99 monthly fee', 'USD'], ['£12 pcm', 'GBP']].filter(([w, c]) => M.contradicts(w, c)), []);
/* one bank account in two currencies: a balance in each. 900 dollars and 100 euros at 1.2 */
{ const H = [...HM, 'Balance'], a = R.accounts([HA, ['b', 'Bank', '', 'Bank account', 'bank', 'USD', '', 'movements', 'Open', '', '', '', '']]).rows, row = (d, v, cur, bal, imp) => [d, 'b', 'spending', '', '', '', v, cur, '', '', '', d + v + cur, '', bal], act = R.activity([H, row('2026-12-10', -100, 'USD', 900), row('2026-12-11', -20, 'EUR', 100)], a), w = B.worth(B.build({ accounts: a, activity: act.rows, positions: [], securities: [], prices: {}, rates: M.book([{ date: T, from: 'EUR', to: 'USD', rate: 1.2 }]), base: 'USD', day: T, today: T }), []); ck('a balance in each currency', [w.total, w.partial, B.build({ accounts: a, activity: act.rows, positions: [], securities: [], prices: {}, rates: {}, base: 'USD', day: T, today: T }).issues.filter((i) => i.why === 'balance_gap').length], [1020, false, 0]); }
console.log(bad ? bad + ' FAILED' : 'BOOK FIGURE TESTS PASSED'); process.exit(bad ? 1 : 0);
