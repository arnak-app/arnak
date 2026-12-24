"""Builds the synthetic test data for Arnak. Everything here is invented: no real person, account or amount.
Run: python3 tests/fixtures/make_fixtures.py   (writes base.json and the edge-case files next to it)
The data is deterministic (fixed seed, fixed dates) so test results never depend on today's date."""
import json, random, copy, os, datetime as dt
OUT = os.path.dirname(os.path.abspath(__file__))
rnd = random.Random(20261221)
TODAY = dt.date(2026, 12, 21)          # the frozen "today" the tests run at
def ils(v): return '₪{:,.2f}'.format(v)
def d(y, m, day): return dt.date(y, m, day).isoformat()

# ---------- Transactions (A:H) ----------
POOL = {
 'Food & Drinks': [('Wolt','Food delivery',55,150,5),('Shufersal','Supermarket',70,220,4),('Aroma','Cafe',24,58,3)],
 'Shopping': [('AliExpress','Online order',25,160,2),('Zara','Clothes',150,240,0.5)],
 'Transport': [('Paz Yellow','Fuel',120,190,2),('Pango','Parking',8,38,3)],
 'Going out': [('Yes Planet','Cinema',48,96,1)],
 'Health': [('Super-Pharm','Pharmacy',28,140,1)],
 'Hobbies': [('Steam','Game purchase',20,140,1)],
 'Other': [('Bit','Transfer',50,180,1)],
}
tx = [['Date','Merchant','What','Amount (₪)','Category','Source','Card','Flag']]
def add(date, m, w, a, c, card='0000', flag='', src='Isracard statement'): tx.append([date, m, w, ils(a), c, src, card, flag])
for mo in range(1, 13):
  last = 21 if mo == 12 else (dt.date(2026, mo % 12 + 1, 1) - dt.timedelta(days=1)).day if mo < 12 else 31
  for cat, items in POOL.items():
    for (name, what, lo, hi, per) in items:
      n = int(per) + (1 if rnd.random() < per - int(per) else 0)
      for _ in range(n):
        add(d(2026, mo, rnd.randint(1, last)), name, what, round(rnd.uniform(lo, hi), 2), cat, '1111' if rnd.random() < 0.15 else '0000')
  for (name, amt, day) in [('Netflix', 54.9, 3), ('Spotify', 23.9, 8)]:
    if dt.date(2026, mo, day) <= TODAY: add(d(2026, mo, day), name, 'Monthly plan', amt, 'Subscriptions')
  add(d(2026, mo, 5), 'Partner', 'Phone bill', 89.0, 'Bills')
# deliberate cases the tests look for
add('2026-08-04', 'Hotel Plaka', '310 €', 1215.40, 'Travel')                       # travel: never flagged for size
add('2026-12-17', 'Wolt', 'Food delivery (group order)', 412.00, 'Food & Drinks')     # unusual: big for its category
add('2026-12-09', 'Steam', 'Game purchase', 64.00, 'Hobbies')                         # double charge pair...
add('2026-12-10', 'Steam', 'Game purchase', 64.00, 'Hobbies')                         # ...same merchant+amount within 3 days
add('2026-12-12', 'Zara', 'Return', -180.00, 'Shopping')                              # refund (negative)
add('2026-12-14', 'Gift for a friend', 'Bought for someone else', 300.00, 'Shopping', card='Not mine')  # hidden row
add('2026-12-15', 'Shufersal', 'Big shop (checked)', 640.00, 'Food & Drinks', flag='OK')               # confirmed: never flagged
add('2026-11-03', 'Netflix', 'Monthly plan (new price)', 64.90, 'Subscriptions')      # subscription price jump (>10%)
add('2026-10-20', 'MoonPay', 'Crypto purchase', 500.00, 'Investing')                  # investing: not spending
tx[1:] = sorted(tx[1:], key=lambda r: r[0])

inc = [['Date','From','Amount (₪)','Type','Note']]
for mo in range(1, 13):
  if dt.date(2026, mo, 10) <= TODAY: inc.append([d(2026, mo, 10), 'Demo Startup Ltd', ils(7200), 'Salary', 'משכורת'])
inc.append(['2026-09-22', 'Tax refund', ils(1180), 'Refund', 'החזר מס'])
inc.append(['2026-11-02', 'Family', ils(9000), 'Other', 'tuition money to pass on'])      # pass-through: excluded

bank = [['Date','Time','What','Amount (₪)','In/Out','Balance after (₪)','Source','Note'],
  ['2026-12-19','11:42','יתרה בחשבון','','','12480','Bank check','hapoalim ✓ · isracard ✓'],
  ['2026-12-12','10:05','יתרה בחשבון','','','9800','Bank check','hapoalim ✓ · isracard ✓'],
  ['2026-12-02','','ישראכרט – חיוב כרטיס','3912.4','Out','','Hapoalim (bank check)','card bill'],
  ['2026-12-10','','משכורת','7200','In','','Hapoalim (bank check)',''],
  ['2026-12-15','','הוראת קבע – ביטוח רכב','182','Out','','Hapoalim (bank check)','standing order'],
  ['2026-12-16','','העברה לאקסלנס','5000','Out','','Hapoalim (bank check)','funds an investment deposit'],
  ['2026-11-03','','שכר לימוד – tuition','9000','Out','','Hapoalim (bank check)','tuition'],
  ['2026-11-15','','הוראת קבע – ביטוח רכב','182','Out','','Hapoalim (bank check)','standing order']]
upcoming = [['Date','What','Amount (₪)','In/Out','Source','Status','Note'],
  ['2026-12-30','חידוש ביטוח רכב','₪2,350','Out','מייל','Open',''],
  ['2027-01-10','משכורת','₪7,200','In','יומן','Open','']]
subs = [['Service','Price (₪)','Billing','Next renewal','Per month (₪)','Status','Note'],
  ['Netflix','₪64.90','Monthly','2027-01-03','₪64.90','Active',''], ['Spotify','₪23.90','Monthly','2026-12-28','₪23.90','Active',''],
  ['Photo editor','₪420.00','Yearly','2027-05-02','₪35.00','Active',''], ['Old streaming','₪39.90','Monthly','','₪0.00','Ended',''],
  ['Cloud storage','₪12.90','Monthly','2027-01-05','₪0.00','Family plan','']]
ins = [['Policy','Per month (₪)','Source','Updated','Note'], ['Car insurance','₪182.00','Policy','2026-01-15',''], ['Health plan','₪48.00','Cover','2026-08-24','']]
fx, lmgn, tlx, wc = 3.30, 4.00, 3.40, 57.00
inv = [['Account','Type','Holding','Value (₪)','Updated','Note','Cost (₪)'],
  ['Excellence · Lumigen (LMGN)','US stock','1,000 shares', ils(1000*lmgn*fx), '2026-12-21', 'Live price · 1,000 shares · cost ₪16,000', '16000'],
  ['Excellence · TLX S&P 500','Israeli fund tracking the S&P 500','20,000 units', ils(20000*tlx), '2026-12-21', 'Estimated from SPY · 20,000 units', '60000'],
  ['Excellence · ZCBR (cyber ETF)','US ETF','30 shares', ils(30*wc*fx), '2026-12-21', 'Bought 2026-12-18 · stop-loss $54.00', '5600'],
  ['Excellence · Cash','Cash','₪2,000.00 (estimate)', ils(2000), '2026-12-21', '', '2000'],
  ['Pension · Harel comprehensive','Pension fund','Harel', ils(50000), '2026-12-01', 'Fee 0.5% of savings · 8.31% yearly return'],
  ['Provident fund · Menora','Kupat gemel (inactive)','Menora', ils(1500), '2026-09-01', 'Fee 0.23% of savings · 10.46% yearly return'],
  ['Study fund · demo','Keren hishtalmut','Demo fund', ils(9000), '2026-12-01', 'Fee 0.18% of savings · 8.67% yearly return']]
live = [['Holding','Ticker','Units','Price at last report','Price now','Currency','₪ at report','₪ now','Change'],
  ['Lumigen (LMGN)','NASDAQ:LMGN','1000','5.00',str(lmgn),'USD',ils(1000*5*fx),ils(1000*lmgn*fx),'-20.0%'],
  ['TLX S&P 500','SPY','20000','3.50',str(tlx),'ILS',ils(70000),ils(20000*tlx),'-2.9%'],
  ['Cash','₪2,000.00','','','','',ils(2000),ils(2000),'0.0%'],
  ['Total','','','','','','','',''], [], ['Settings'], ['USD/ILS now', str(fx)], ['SPY close on report date','700'],
  ['Last report date','2026-09-30'], ['Prices checked','2026-12-21 09:00'], ['Lumigen change today','0.01'],
  ['S&P 500 (SPY) change today','0.005'], ['Lumigen 52-week high','7'], ['Lumigen 52-week low','3.5'],
  ['Brightwall Cybersecurity (ZCBR)','ZCBR','30','56.5',str(wc),'USD','5600',str(30*wc*fx),'0.009'], ['ZCBR change today','0.02']]
lots = [['Date','Holding','Action','Units','Price per unit','Currency','Total (₪)','Total ($)'],
  ['2024-03-10','TLX S&P 500','Buy','12000','2.70','ILS','32400'], ['2025-02-10','TLX S&P 500','Buy','8000','3.45','ILS','27600'],
  ['2026-07-20','Lumigen (LMGN)','Buy','1000','4.85','USD','16000','4850'], ['2026-12-18','ZCBR','Buy','30','56.5','USD','5600','1695']]
ph = [['Date','Excellence account value (₪)']]; v = 0
dep = {'2024-03': 33000, '2025-02': 28000, '2026-07': 16500, '2026-12': 5000}
y, m = 2024, 1
while (y, m) <= (2026, 9):
  k = '%d-%02d' % (y, m); v = v * (1 + rnd.uniform(-0.025, 0.04)) + dep.get(k, 0)
  last = (dt.date(y + (m == 12), m % 12 + 1, 1) - dt.timedelta(days=1)).day
  ph.append(['%d-%02d-%02d' % (y, m, last), ils(v)]); m += 1
  if m == 13: y, m = y + 1, 1
pr = [['Date','Close','','Date','Close']]; a, b = 5.0, 600.0; day = dt.date(2024, 1, 2)
while day <= TODAY:
  if day.weekday() < 5:
    a = max(1.0, a * (1 + rnd.uniform(-0.03, 0.03))); b = b * (1 + rnd.uniform(-0.012, 0.013))
    pr.append([day.isoformat(), '%.2f' % a, '', day.isoformat(), '%.2f' % b])
  day += dt.timedelta(days=1)
pen = [['Date','v','d','s']]; val = 0; dd = 0
for q in ['2025-03-31','2025-06-30','2025-09-30','2025-12-31','2026-03-31','2026-06-30','2026-09-30']:
  dd += 6000; val = (val + 6000) * 1.02; pen.append([q, str(round(val)), str(dd), 'Demo'])
wl = [['List','Section','Google symbol','Label','Name','Price','Change','Change %','52w low','52w high','Volume','Market cap','Currency','Last 3 months (date:close)','SMA 150','vs SMA 150 %','ATR 14','SMA 150 (a month ago)','Prev close','Last trade','Avg volume','P/E','Open','Day high','Day low','EPS','Beta']]
for i, (lab, name, p) in enumerate([('AAA','Alpha Corp',100.0),('BBB','Beta Inc',50.0),('CCC','Gamma Ltd',20.0)]):
  hist = ','.join('2026-%02d-%02d:%.2f' % (m2, d2, p * (1 + 0.01 * ((m2 * 31 + d2) % 7 - 3))) for m2 in (10, 11, 12) for d2 in (1, 8, 15))
  wl.append(['ראשית','מניות','NASDAQ:' + lab, lab, name, str(p), '1', '1', str(p*0.7), str(p*1.3), '1000000', '', 'USD', hist, str(p*1.02), '-2', str(p*0.03), str(p*1.01), str(p*0.99), '18/12 16:40', '900000', '20', str(p), str(p*1.01), str(p*0.98), '3', '1.1'])
HEALTH_HEAD = ['Key','Name','Last attempt','Last finished','Last success','Status','Error','Expected every (hours)','Note']
health = [HEALTH_HEAD,
  ['quick_log','Quick money log','2026-12-21 09:23','2026-12-21 09:24','2026-12-21 09:24','ok','','14','3x a day'],
  ['daily_review','Daily money review','2026-12-20 23:37','2026-12-20 23:39','2026-12-20 23:39','no-change','','26','nightly'],
  ['nw_snapshot','Net worth snapshot','2026-12-20 23:30','2026-12-20 23:30','2026-12-20 23:30','ok','','26','daily']]
cfg = [['Setting','Value'], ['Near SMA %','3'], ['Stop ATR multiple','1.5'], ['Paused','FALSE'], ['Lists','all']]
BASE = {'tabs': {'Transactions': tx, 'Income': inc, 'Bank': bank, 'Upcoming': upcoming, 'Subscriptions': subs, 'Insurance': ins,
  'Investments': inv, 'Live prices': live, 'Lots': lots, 'Portfolio history': ph, 'Price history': pr, 'Pension history': pen,
  'Watchlist': wl, 'Alert settings': cfg, 'Health': health},
  'deposits': [{'a': 33000, 'd': '2024-03-08'}, {'a': 28000, 'd': '2025-02-08'}, {'a': 16500, 'd': '2026-07-18'}, {'a': 5000, 'd': '2026-12-16'}],
  'failTabs': [], 'now': '2026-12-21T10:00:00+02:00'}

def save(name, obj): json.dump(obj, open(os.path.join(OUT, name + '.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=0)
save('base', BASE)
e = copy.deepcopy(BASE)                                   # nothing at all: brand-new sheet
for k in e['tabs']: e['tabs'][k] = e['tabs'][k][:1]
e['deposits'] = []; save('edge-empty', e)
e = copy.deepcopy(BASE)                                   # bank balance exactly 0
e['tabs']['Bank'][1][5] = '0'; save('edge-zero-balance', e)
e = copy.deepcopy(BASE)                                   # an investment and a fund with no value
e['tabs']['Investments'][2][3] = ''; e['tabs']['Investments'][6][3] = ''; save('edge-missing-values', e)
e = copy.deepcopy(BASE)                                   # December has only a refund; one tab fails to load
e['tabs']['Transactions'] = [r for r in e['tabs']['Transactions'] if not r[0].startswith('2026-12')] + [['2026-12-05','Zara','Return','₪-120.00','Shopping','Isracard statement','0000','']]
save('edge-refund-month', e)
e = copy.deepcopy(BASE); e['failTabs'] = ['Transactions', 'Bank']; save('edge-sync-failure', e)
e = copy.deepcopy(BASE)                                   # every problem state at once
e['tabs']['Health'] = [HEALTH_HEAD,
  ['quick_log','Quick money log','2026-12-21 05:00','','2026-12-20 20:24','running','','14',''],          # started 5h ago, never finished
  ['daily_review','Daily money review','2026-12-20 23:37','2026-12-20 23:38','2026-12-19 23:40','failed','usage limit reached','26',''],
  ['nw_snapshot','Net worth snapshot','','','','','','26','']]                                                # never reported
e['tabs']['Bank'] = [r for r in e['tabs']['Bank'] if r[6] != 'Bank check'] + [['2026-12-05','11:42','יתרה בחשבון','','','9800','Bank check','hapoalim ✓ · isracard ✗']]
save('edge-health', e)
print('fixtures written:', sorted(f for f in os.listdir(OUT) if f.endswith('.json')))

# ---- ledger: the Excellence account rebuilt from statements (invented numbers), a two-part transfer, a bank fee on the same days,
#      and a part of the transfer that only the bank knows about yet (money on its way)
import datetime as _dt, json as _json, os as _os
_here = _os.path.dirname(_os.path.abspath(__file__))
_f = _json.load(open(_os.path.join(_here, 'base.json'))); _t = _f['tabs']
_row = lambda d, k, s='', u='', p='', c='ILS', ils='', usd='', st='verified', code='': [d, '', k, s, s, u, p, c, ils, usd, '', '', st, 'test', '', code, k + d + s + str(ils)]
_t['Ledger'] = [['Date', 'Settled', 'Event', 'Symbol', 'Name', 'Units', 'Price', 'Currency', 'Cash ₪', 'Cash $', 'Fee ₪', 'USD/ILS', 'Status', 'Source', 'Note', 'Code', 'Id'],
    _row('2026-09-01', 'deposit', ils=100000), _row('2026-09-01', 'fx', c='USD', ils=-35000, usd=10000), _row('2026-09-02', 'buy', 'ACME', 100, 100, 'USD', usd=-10000, code='8000001'),
    _row('2026-12-10', 'deposit', ils=20000, st='awaiting statement'), _row('2026-12-10', 'deposit', ils=999, st='superseded')]
_t['Earlier history'] = [['Date', 'Amount ₪', 'Confidence', 'What', 'Source'], ['2025-01-05', 50000, 'estimated', '', ''], ['2026-09-01', -50000, 'estimated', '', '']]
_t['Statement positions'] = [['Period end', 'Code', 'Symbol', 'Name', 'Units', 'Price', 'Currency', 'Value ₪', 'Cost ₪', 'USD/ILS', 'Id']] + [[d, '8000001', 'ACME', 'ACME', 100, 100, 'USD', 35000, 35000, 3.5, d] for d in ('2026-09-30', '2026-10-31', '2026-11-30')]
_d, _m = _dt.date(2026, 9, 1), [['Date', 'USDILS', 'SPY', 'ACME']]
while _d <= _dt.date(2026, 12, 18):
    if _d.weekday() < 5: _m.append([_d.isoformat(), 3.5, 500, 100 if _d < _dt.date(2026, 12, 1) else 110])
    _d += _dt.timedelta(days=1)
_t['Market data'] = _m
_t['Portfolio history'] = [['Date', 'Value'], ['2025-01-31', 50000], ['2026-08-31', 50000], ['2026-09-30', 100000], ['2026-10-31', 100000], ['2026-11-30', 100000]]
_head = _t['Investments'][0]
_t['Investments'] = [_head] + [r for r in _t['Investments'][1:] if not str(r[0]).startswith('Excellence')] + [['Excellence · ACME', 'US stock', '', 38500, '2026-12-21', '', 35000], ['Excellence · Cash', 'Cash', '', 95000, '2026-12-21', '', 95000]]
_t['Bank'] = [r for r in _t['Bank'] if 'אקסלנס' not in str(r)] + [['2026-12-10', '', 'transfer out', 20000, 'Out', '', 'Hapoalim (bank check)', ''], ['2026-12-10', '', 'transfer out', 10000, 'Out', '', 'Hapoalim (bank check)', 'לאקסלנס'], ['2026-12-11', '', 'fee', 12, 'Out', '', 'Hapoalim (bank check)', '']]
_f['deposits'] = [{'d': '2025-01-05', 'a': 50000}, {'d': '2026-09-01', 'a': 100000}, {'d': '2026-12-13', 'a': 30000}]
_json.dump(_f, open(_os.path.join(_here, 'ledger.json'), 'w'), ensure_ascii=False, indent=1)

# ---- dynamic holdings (invented securities and numbers). mixed: every kind of trouble at once; wide: 14 holdings; sold: nothing left but cash
_H = ['Date', 'Settled', 'Event', 'Symbol', 'Name', 'Units', 'Price', 'Currency', 'Cash ₪', 'Cash $', 'Fee ₪', 'USD/ILS', 'Status', 'Source', 'Note', 'Code', 'Id']
_REG = ['Code', 'Symbol', 'Name', 'Type', 'Currency', 'Price source', 'Units', 'Status']
_POS = ['Period end', 'Code', 'Symbol', 'Name', 'Units', 'Price', 'Currency', 'Value ₪', 'Cost ₪', 'USD/ILS', 'Id']
def _buy(d, s, u, p, c='USD', code='', st='verified'): return _row(d, 'buy', s, u, p, c, -u * p if c == 'ILS' else '', -u * p if c == 'USD' else '', st, code)
def _sell(d, s, u, p, c='USD', code=''): return _row(d, 'sell', s, -u, p, c, u * p if c == 'ILS' else '', u * p if c == 'USD' else '', 'verified', code)
def _days(cols, live, first=_dt.date(2026, 6, 1), last=_dt.date(2026, 12, 18), fx=None):
    """cols: {symbol: (price at start, price at end)}; live: [[symbol, google, price now, last trade]]; P:S hold the live cells, extra symbols go from U on"""
    names = list(cols); head = ['Date', 'USDILS'] + names[:12]; head += [''] * (15 - len(head)) + ['Symbol', 'Google symbol', 'Price now', 'Last trade', ''] + names[12:]
    out, n, d = [head], (last - first).days, first
    while d <= last:
        if d.weekday() < 5:
            k = (d - first).days / n; v = lambda s: round(cols[s][0] + (cols[s][1] - cols[s][0]) * k + (cols[s][0] * 0.02 if (d - first).days % 9 < 4 else 0) * (k < 0.97), 4)
            r = [d.isoformat(), 3.4] + [v(s) for s in names[:12]]; r += [''] * (20 - len(r)) + [v(s) for s in names[12:]]; out.append(r)
        d += _dt.timedelta(days=1)
    for i, q in enumerate(live): out[i + 1][15:19] = q
    return out
def _fixture(name, ledger, reg, positions, market, invest, live=(), history=((('2026-09-30'), 100000), ('2026-10-31', 101000), ('2026-11-30', 102000))):
    f = _json.load(open(_os.path.join(_here, 'base.json'))); t = f['tabs']
    t['Ledger'] = [_H] + ledger; t['Holdings'] = [_REG] + reg; t['Statement positions'] = [_POS] + positions; t['Market data'] = market
    t['Portfolio history'] = [['Date', 'Value']] + [list(x) for x in history]; t['Lots'] = t['Lots'][:1]; t['Price history'] = t['Price history'][:1]
    t['Investments'] = t['Investments'][:1] + invest + [r for r in t['Investments'][1:] if not str(r[0]).startswith('Excellence')]
    keep = [r for r in t['Live prices'] if r and r[0] in ('Holding', 'Total', 'Settings', 'USD/ILS now', 'Last report date', 'Prices checked')]; t['Live prices'] = keep[:1] + list(live) + keep[1:]
    f['deposits'] = []; _json.dump(f, open(_os.path.join(_here, name + '.json'), 'w'), ensure_ascii=False, indent=1)
_cash = lambda v: ['Excellence · Cash', 'Cash', 'Statement cash', v, '2026-12-21', '', v]
_dep = _row('2026-06-02', 'deposit', ils=400000)
_usd = _row('2026-06-02', 'fx', c='USD', ils=-306000, usd=90000)
_at = '2026-12-18 16:00'
_fixture('mixed', [_dep, _usd,
    _buy('2026-06-03', 'ZYNQ', 200, 50, code='9001'),                                   # not on any other tab: only the Ledger and the last statement know it
    _buy('2026-06-03', 'VALO', 100, 80, code='9002'), _sell('2026-09-10', 'VALO', 40, 100, code='9002'), _row('2026-09-10', 'fee', 'VALO', c='USD', usd=-6, code='9002'),   # sold in part
    _row('2026-06-10', 'buy', 'EURO1', 50, 100, 'EUR', code='9003'),                      # euros, with a rate
    _row('2026-06-10', 'buy', 'LDNX', 10, 200, 'GBP', code='9004'),                       # pounds, no rate anywhere: value must stay unknown
    _buy('2026-06-10', 'TLV-BANKS', 1000, 12, 'ILS', code='9005'),                       # Israeli fund, priced by statements only
    _buy('2026-07-01', 'CASH', 20, 60, code='9006'),                                     # a ticker spelled like the app's own cash row
    _buy('2026-06-15', 'NVDA', 30, 120, code='9007'),                                     # on the watchlist
    _buy('2026-06-05', 'GONE', 50, 40, code='9010'), _row('2026-07-05', 'dividend', 'GONE', c='USD', usd=20, code='9010'), _row('2026-07-05', 'dividend_tax', 'GONE', c='USD', usd=-5, code='9010'), _row('2026-08-03', 'fee', 'GONE', c='USD', usd=-12, code='9010'), _sell('2026-08-03', 'GONE', 50, 55, code='9010'),
    _buy('2026-06-08', 'LOSS', 10, 300, code='9011'), _sell('2026-10-01', 'LOSS', 4, 200, code='9011'), _sell('2026-10-20', 'LOSS', 6, 180, code='9011'),
    _row('2026-11-01', 'rights', 'ZYNQW', 0.4, 0, 'USD', code='9012'),                   # a leftover fraction worth a few agorot
    _buy('2026-12-15', 'FRESH', 5, 1000, code='', st='awaiting statement')],
    [['9002', 'VALO', 'Valo Robotics', 'US stock', 'USD', 'NYSE:VALO'], ['9003', 'EURO1', 'Euro Index One', 'ETF', 'EUR', 'AMS:EURO1'], ['9004', 'LDNX', 'London Example', 'UK stock', 'GBP', 'LON:LDNX'], ['9005', 'TLV-BANKS', 'TLV Banks fund', 'Israeli fund', 'ILS', 'Statement only'], ['9006', 'CASH', 'Cashmere Bancorp', 'US stock', 'USD', 'NASDAQ:CASH'], ['9010', 'GONE', 'Gone Industries', 'US stock', 'USD', '']],
    [[d, c, s, s, u, p, cur, '', cost, 3.4, d + c] for d in ('2026-10-31', '2026-11-30') for c, s, u, p, cur, cost in (('9001', 'ZYNQ', 200, 55, 'USD', 34000), ('9002', 'VALO', 60, 110, 'USD', 16320), ('9003', 'EURO1', 50, 104, 'EUR', 19000), ('9005', 'TLV-BANKS', 1000, 12.5 if d < '2026-11-30' else 13, 'ILS', 12000), ('9006', 'CASH', 20, 66, 'USD', 4080), ('9007', 'NVDA', 30, 140, 'USD', 12240), ('9012', 'ZYNQW', 0.4, 0.05, 'USD', 0))],
    _days({'SPY': (600, 700), 'VALO': (80, 112), 'EURILS': (3.8, 3.9), 'EURO1': (100, 106), 'CASH': (60, 70), 'NVDA': (120, 150)}, [['SPY', 'NYSEARCA:SPY', 701, _at], ['VALO', 'NYSE:VALO', 115, _at], ['EURILS', 'CURRENCY:EURILS', 3.9, _at], ['EURO1', 'AMS:EURO1', 107, _at], ['CASH', 'NASDAQ:CASH', '#N/A', ''], ['NVDA', 'NASDAQ:NVDA', 151, _at]]),
    [['Excellence · Valo Robotics (VALO)', 'US stock', '60 shares', 22770, '2026-12-21', 'stop-loss $95.00', 16320], _cash(40000)])
# the same without the pounds: every rate is known, so the daily line and all totals are complete
_fixture('multi', [_row('2026-06-02', 'deposit', ils=175000), _row('2026-06-02', 'fx', c='USD', ils=-112200, usd=33000), _row('2026-09-15', 'deposit', ils=15000),
    _buy('2026-06-03', 'ZYNQ', 200, 50, code='9001'),                                   # not on any other tab: only the Ledger and the last statement know it
    _buy('2026-06-03', 'VALO', 100, 80, code='9002'), _sell('2026-09-10', 'VALO', 40, 100, code='9002'), _row('2026-09-10', 'fee', 'VALO', c='USD', usd=-6, code='9002'),   # sold in part
    _row('2026-06-10', 'buy', 'EURO1', 50, 100, 'EUR', code='9003'),                      # euros, with a rate
    _buy('2026-06-10', 'TLV-BANKS', 1000, 12, 'ILS', code='9005'),                       # Israeli fund, priced by statements only
    _buy('2026-07-01', 'CASH', 20, 60, code='9006'),                                     # a ticker spelled like the app's own cash row
    _buy('2026-06-15', 'NVDA', 30, 120, code='9007'),                                     # on the watchlist
    _buy('2026-06-05', 'GONE', 50, 40, code='9010'), _row('2026-07-05', 'dividend', 'GONE', c='USD', usd=20, code='9010'), _row('2026-07-05', 'dividend_tax', 'GONE', c='USD', usd=-5, code='9010'), _row('2026-08-03', 'fee', 'GONE', c='USD', usd=-12, code='9010'), _sell('2026-08-03', 'GONE', 50, 55, code='9010'),
    _buy('2026-06-08', 'LOSS', 10, 300, code='9011'), _sell('2026-10-01', 'LOSS', 4, 200, code='9011'), _sell('2026-10-20', 'LOSS', 6, 180, code='9011'),
    _row('2026-11-01', 'rights', 'ZYNQW', 0.4, 0, 'USD', code='9012'),                   # a leftover fraction worth a few agorot
    _buy('2026-12-15', 'FRESH', 5, 1000, code='', st='awaiting statement')],
    [['9002', 'VALO', 'Valo Robotics', 'US stock', 'USD', 'NYSE:VALO'], ['9003', 'EURO1', 'Euro Index One', 'ETF', 'EUR', 'AMS:EURO1'], ['9004', 'LDNX', 'London Example', 'UK stock', 'GBP', 'LON:LDNX'], ['9005', 'TLV-BANKS', 'TLV Banks fund', 'Israeli fund', 'ILS', 'Statement only'], ['9006', 'CASH', 'Cashmere Bancorp', 'US stock', 'USD', 'NASDAQ:CASH'], ['9010', 'GONE', 'Gone Industries', 'US stock', 'USD', '']],
    [[d, c, s, s, u, p, cur, '', cost, 3.4, d + c] for d in ('2026-10-31', '2026-11-30') for c, s, u, p, cur, cost in (('9001', 'ZYNQ', 200, 55, 'USD', 34000), ('9002', 'VALO', 60, 110, 'USD', 16320), ('9003', 'EURO1', 50, 104, 'EUR', 19000), ('9005', 'TLV-BANKS', 1000, 12.5 if d < '2026-11-30' else 13, 'ILS', 12000), ('9006', 'CASH', 20, 66, 'USD', 4080), ('9007', 'NVDA', 30, 140, 'USD', 12240), ('9012', 'ZYNQW', 0.4, 0.05, 'USD', 0))],
    _days({'SPY': (600, 700), 'VALO': (80, 112), 'EURILS': (3.8, 3.9), 'EURO1': (100, 106), 'CASH': (60, 70), 'NVDA': (120, 150)}, [['SPY', 'NYSEARCA:SPY', 701, _at], ['VALO', 'NYSE:VALO', 115, _at], ['EURILS', 'CURRENCY:EURILS', 3.9, _at], ['EURO1', 'AMS:EURO1', 107, _at], ['CASH', 'NASDAQ:CASH', '#N/A', ''], ['NVDA', 'NASDAQ:NVDA', 151, _at]]),
    [['Excellence · Valo Robotics (VALO)', 'US stock', '60 shares', 22770, '2026-12-21', 'stop-loss $95.00', 16320], _cash(40000)], history=(('2026-09-30', 158200), ('2026-10-31', 163900), ('2026-11-30', 165400)))
_S = ['ALFA', 'BRVO', 'CHRL', 'DLTA', 'ECHO', 'FXTR', 'GOLF', 'HOTL', 'INDI', 'JULI', 'KILO', 'LIMA', 'MIKE']
_fixture('wide', [_dep, _usd] + [_buy('2026-06-0%d' % (3 + i % 5), s, 10 + i, 100 + 10 * i, code=str(9100 + i)) for i, s in enumerate(_S)],
    [[str(9100 + i), s, s.title() + ' Holdings', 'US ETF' if i % 3 == 0 else 'US stock', 'USD', 'NYSE:' + s] for i, s in enumerate(_S)], [],
    _days({**{'SPY': (600, 700)}, **{s: (100 + 10 * i, (100 + 10 * i) * (0.8 + 0.05 * i)) for i, s in enumerate(_S)}}, [[s, 'NYSE:' + s, round((100 + 10 * i) * (0.81 + 0.05 * i), 2), _at] for i, s in enumerate(_S)]), [_cash(94000)])
_fixture('sold', [_dep, _usd, _buy('2026-06-03', 'ONLY', 10, 100, code='9200'), _sell('2026-11-03', 'ONLY', 10, 130, code='9200')], [], [], _days({'SPY': (600, 700)}, [['SPY', 'NYSEARCA:SPY', 701, _at]]), [['Excellence · Only Corp (ONLY)', 'US stock', '0 shares', 0, '2026-12-21', '', 0], _cash(95000)])
