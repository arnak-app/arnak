"""An invented Israeli household: Hebrew records, shekels, and accounts in shekels, dollars, euros and pounds. Writes israel.json and its answer key key-israel.json, for tests/answers.mjs.
The key is worked out here, from the same invented figures, without any Arnak code.  Run: python3 tests/fixtures/answers/key-israel.py"""
import json, math, os
from datetime import date, timedelta
H = os.path.dirname(os.path.abspath(__file__)); D = date.fromisoformat; r2 = lambda x: round(x + 1e-9, 2); ils = lambda v: '₪{:,.2f}'.format(v); il = lambda d: '%s/%s/%s' % (d[8:], d[5:7], d[:4])
tx, bank, inc, spend = [], [], [], {}
def buy(d, who, what, amount, cat, flag='', written=None):
    tx.append([il(d), who, what, written or ils(amount), cat, 'פירוט אשראי', '1234', flag])
    if written is None: spend.setdefault(d[:7], {}).setdefault(cat, 0.0); spend[d[:7]][cat] += amount
def out(d, what, amount, counts=True):
    bank.append([d, what, amount, 'Out'])
    if counts: spend.setdefault(d[:7], {}).setdefault('bank', 0.0); spend[d[:7]]['bank'] += amount
months = ['2026-%02d' % m for m in range(1, 13)]
for i, m in enumerate(months):
    inc.append([m + '-01', 'סטודיו ארז', 14200.0, 'משכורת']); bank.append([m + '-01', 'משכורת סטודיו ארז', 14200.0, 'In'])
    out(m + '-02', 'שכר דירה', 5200.0 if i < 8 else 5450.0); out(m + '-10', 'חיוב כרטיס אשראי', 900.0, False)          # never more than what the card bought: a bill above it means that purchases are missing
    if m != '2026-12': out(m + '-15', 'העברה לתיק השקעות', 1000.0, False)
    buy(m + '-03', 'נטפליקס', 'מנוי', 54.9 if i < 10 else 69.9, 'מנויים'); buy(m + '-05', 'ספוטיפיי', 'מנוי', 19.9, 'מנויים'); buy(m + '-07', 'שופרסל', 'מצרכים', 812.35 + 11 * i, 'אוכל'); buy(m + '-12', 'סלקום', 'טלפון', 49.9, 'חשבונות')
buy('2026-03-09', 'אפליקציית גיבוי', 'מנוי שנתי', 120.0, 'מנויים')
for d, who, what, a in [('2026-12-04', 'מסעדת הכרם', 'ארוחת ערב', 286.0), ('2026-12-09', 'חומוס אליהו', 'ארוחת צהריים', 58.0), ('2026-12-17', 'סושי בר נמל', 'ארוחת ערב', 199.5), ('2026-11-13', 'מסעדת הכרם', 'ארוחת ערב', 241.0)]: buy(d, who, what, a, 'בילויים')
buy('2026-12-06', 'בית קפה גן', 'קפה ומאפה', 34.0, 'אוכל'); buy('2026-12-14', 'חנות הבית', 'כורסה', 1890.0, 'קניות')
for d, who, what, a in [('2026-09-02', 'חברת תעופה', 'טיסה לאתונה', 1240.0), ('2026-10-08', 'מלון אקרופוליס', 'שלושה לילות באתונה', 1716.4), ('2026-10-09', 'טברנה פלאקה', 'ארוחת ערב באתונה', 214.3)]: buy(d, who, what, a, 'נסיעות', 'OK - טיול לאתונה')
buy('2026-12-11', 'חנות אונליין', 'ספר מחו״ל', 0, 'קניות', written='€50.00')                       # another currency in a shekel Sheet: not 50 shekels
tx.sort(key=lambda r: (r[0][6:], r[0][3:5], r[0][:2])); bal, B = 21000.0, []
for d, w, a, way in sorted(bank, key=lambda b: b[0]): bal += a if way == 'In' else -a; B.append([il(d), '09:00', w, ils(a), way, ils(bal), 'בנק הדוגמה', ''])
# prices and rates on every weekday, made by formulas
days = [D('2025-12-29') + timedelta(k) for k in range(355)]; days = [d for d in days if d.weekday() < 5 and d <= D('2026-12-18')]
usd = {d.isoformat(): round(3.62 - 0.0009 * k + 0.04 * math.sin(k / 9), 4) for k, d in enumerate(days)}; eur = {d.isoformat(): round(3.95 + 0.0004 * k + 0.03 * math.sin(k / 7), 4) for k, d in enumerate(days)}
P = {'ORNX': {d.isoformat(): round(100 + 0.09 * k + 3 * math.sin(k / 11), 2) for k, d in enumerate(days)}, 'ALPN': {d.isoformat(): round(50 - 0.01 * k + 2 * math.sin(k / 13), 2) for k, d in enumerate(days)}, 'TLVF': {d.isoformat(): round(15 + 0.008 * k + 0.2 * math.sin(k / 8), 3) for k, d in enumerate(days)}}
last = '2026-12-18'; b0 = '2026-01-05'
acts = [[il(b0), 'us', 'deposit', '', '', '', '6000', 'USD'], [il(b0), 'us', 'buy', 'ORNX', '50', str(P['ORNX'][b0]), str(r2(50 * P['ORNX'][b0])), 'USD'], [il(b0), 'eu', 'deposit', '', '', '', '3000', 'EUR'], [il(b0), 'eu', 'buy', 'ALPN', '40', str(P['ALPN'][b0]), str(r2(40 * P['ALPN'][b0])), 'EUR'],
        [il(b0), 'tlv', 'deposit', '', '', '', '20000', 'ILS'], [il(b0), 'tlv', 'buy', 'TLVF', '1000', str(P['TLVF'][b0]), str(r2(1000 * P['TLVF'][b0])), 'ILS']]
heads = ['Account ID', 'Name', 'Institution', 'Type', 'Group', 'Currency', 'Tax', 'Detail', 'Status', 'Cost method', 'Value', 'As of', 'Note']
acc = lambda i, n, t, g, c, det, v='', at='': [i, n, 'בית השקעות לדוגמה', t, g, c, '', det, 'Open', 'average', v, at, '']
T = {'Transactions': [['תאריך', 'בית עסק', 'מה', 'סכום', 'קטגוריה', 'מקור', 'כרטיס', 'סימון']] + tx, 'Income': [['תאריך', 'ממי', 'סכום', 'סוג', 'הערה']] + [[il(d), w, ils(a), k, ''] for d, w, a, k in inc],
     'Bank': [['תאריך', 'שעה', 'מה', 'סכום', 'In/Out', 'יתרה', 'מקור', 'הערה']] + B, 'Subscriptions': [['שירות', 'מחיר', 'חיוב', 'חידוש', 'לחודש', 'מצב', 'הערה'], ['נטפליקס', '₪69.90', 'Monthly', '03/01/2027', '₪69.90', 'Active', ''], ['ספוטיפיי', '₪19.90', 'Monthly', '05/01/2027', '₪19.90', 'Active', ''], ['אפליקציית גיבוי', '₪120.00', 'Yearly', '09/03/2027', '₪10.00', 'Active', '']],
     'Insurance': [['פוליסה', 'לחודש', 'מקור', 'עודכן', 'הערה'], ['ביטוח דירה', '₪62.00', 'חברת ביטוח', '2026-11-01', ''], ['ביטוח בריאות', '', 'חברת ביטוח', '2026-11-01', '']],
     'Accounts': [heads, acc('us', 'תיק דולרי', 'Brokerage', 'investments', 'USD', 'movements'), acc('eu', 'תיק אירו', 'Brokerage', 'investments', 'EUR', 'movements'), acc('tlv', 'תיק תל אביב', 'Brokerage', 'investments', 'ILS', 'movements'), acc('uk', 'חשבון מלונדון', 'Brokerage', 'investments', 'GBP', 'value', '£1,000.00', '15/12/2026'), acc('hish', 'קרן השתלמות', 'קרן השתלמות', 'retirement', 'ILS', 'value', '₪48,200.00', '30/09/2026')],
     'Activity': [['Date', 'Account', 'Type', 'Symbol', 'Quantity', 'Price', 'Amount', 'Currency', 'Fee', 'Tax', 'Link', 'Import', 'Fingerprint', 'Status', 'Note']] + [a + [''] * 7 for a in acts],
     'Securities': [['Symbol', 'Name', 'Type', 'Currency', 'Google symbol', 'Price now', 'Price date', 'Typed price', 'Typed date'], ['ORNX', 'אורן טכנולוגיות', 'Stock', 'USD', '', '', '', '', ''], ['ALPN', 'Alpen Industrie', 'Stock', 'EUR', '', '', '', '', ''], ['TLVF', 'קרן מחקה ת״א 125', 'ETF', 'ILS', '', '', '', '', '']],
     'Rates': [['Date', 'USD/ILS', 'EUR/ILS']] + [[d, str(usd[d]), str(eur[d])] for d in usd], 'Prices': [['Date', 'ORNX', 'ALPN', 'TLVF']] + [[d, str(P['ORNX'][d]), str(P['ALPN'][d]), str(P['TLVF'][d])] for d in usd],
     'Debts': [['ID', 'Name', 'Type', 'Currency', 'Balance', 'As of', 'Cards', 'Payment words', 'Status', 'Note'], ['car', 'הלוואת רכב', 'Loan', 'ILS', '₪18,500.00', '2026-12-10', '', '', 'Open', ''], ['usl', 'הלוואה בדולרים', 'Loan', 'USD', '$1,000.00', '2026-12-10', '', '', 'Open', '']]}
json.dump(T, open(os.path.join(H, 'israel.json'), 'w', encoding='utf8', newline='\n'), ensure_ascii=False, indent=0)
v = {'תיק דולרי': (50 * P['ORNX'][last] + 6000 - r2(50 * P['ORNX'][b0])) * usd[last], 'תיק אירו': (40 * P['ALPN'][last] + 3000 - r2(40 * P['ALPN'][b0])) * eur[last], 'תיק תל אביב': 1000 * P['TLVF'][last] + 20000 - r2(1000 * P['TLVF'][b0]), 'קרן השתלמות': 48200.0}
# exchange-rate part of the gain: each day's holding and cash at yesterday's price, times the change of the rate
ds = [d for d in usd if d >= b0]; fx = lambda q, s, cash, rate: sum((q * P[s][a] + cash) * (rate[b] - rate[a]) for a, b in zip(ds, ds[1:]))
c1, c2 = 6000 - r2(50 * P['ORNX'][b0]), 3000 - r2(40 * P['ALPN'][b0]); tot = lambda m: r2(sum(spend[m].values())); year = sum(sum(x.values()) for x in spend.values())
key = {'balance': r2(bal), 'accounts': {k: r2(x) for k, x in v.items()}, 'net_worth': r2(bal + sum(v.values()) - 18500 - 1000 * usd[last]), 'missing': 'חשבון מלונדון', 'december': tot('2026-12'), 'november': tot('2026-11'), 'income': r2(14200 * 12), 'spending': r2(year), 'saved': r2(14200 * 12 - year), 'restaurants': 543.5, 'trip': 3170.7,
       'raised': ['נטפליקס', 54.9, 69.9, '2026-11-03'], 'rent': [5450.0, r2(8 * 5200 + 4 * 5450)], 'fx': {'תיק דולרי': r2(fx(50, 'ORNX', c1, usd)), 'תיק אירו': r2(fx(40, 'ALPN', c2, eur))}, 'gain': {'תיק דולרי': r2(v['תיק דולרי'] - 6000 * usd[b0]), 'תיק אירו': r2(v['תיק אירו'] - 3000 * eur[b0]), 'תיק תל אביב': r2(v['תיק תל אביב'] - 20000)}}
json.dump(key, open(os.path.join(H, 'key-israel.json'), 'w', encoding='utf8', newline='\n'), ensure_ascii=False, indent=1); print(json.dumps(key, ensure_ascii=False))
