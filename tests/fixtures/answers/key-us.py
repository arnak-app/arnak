"""The answer key for the ten questions, worked out from the invented records alone: no Arnak code and none of its results.
Returns and exchange rates come from the project's separate key (tests/expected/returns.json, made by returns.py).
Run: python tests/fixtures/answers/key-us.py    writes key-us.json, for tests/answers.mjs"""
import csv, json, os, re
from collections import defaultdict
H = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(H, '..', '..', '..'); US = os.path.join(R, 'demo', 'us')
T = json.load(open(os.path.join(US, 'sheet.json'), encoding='utf8'))['tabs']; RET = json.load(open(os.path.join(R, 'tests/expected/returns.json'), encoding='utf8'))
num = lambda s: float(re.sub(r'[$,]', '', str(s))); rows = lambda n: [dict(zip(T[n][0], r)) for r in T[n][1:]]; r2 = lambda x: round(x + 1e-9, 2)
tx, bank, inc = rows('Transactions'), rows('Bank'), rows('Income')
# out of the bank and not a card bill or money moved to the owner's own accounts
direct = [b for b in bank if b['In/Out'] == 'Out' and not re.search(r'Cardinal Card payment|^Transfer to', b['What'])]
def spend(p):
    by = defaultdict(float)
    for t in tx:
        if t['Date'].startswith(p): by[t['Category']] += num(t['Amount'])
    for b in direct:
        if b['Date'].startswith(p): by['Straight from the bank'] += num(b['Amount'])
    return {k: r2(v) for k, v in by.items()}
earned = lambda p: r2(sum(num(i['Amount']) for i in inc if i['Date'].startswith(p)))
dec, nov, year = spend('2026-12'), spend('2026-11'), spend('2026')
eat = [[t['Date'], t['Merchant'], num(t['Amount'])] for t in tx if t['Date'].startswith('2026-12') and re.search(r'\b(lunch|dinner)\b', t['What'], re.I)]
japan = [[t['Date'], t['Merchant'], num(t['Amount'])] for t in tx if '2026-08-01' <= t['Date'] <= '2026-09-30' and 'trip' in t['Flag']]
# holdings: units added up from the movements, at the price and rate of the last day
rd = lambda n: list(csv.DictReader(open(os.path.join(US, 'investments', n), encoding='utf8', newline='')))
px = rd('prices.csv')[-1]; cur = {s['symbol']: s['currency'] for s in rd('securities.csv')}; kind = {s['symbol']: s['type'] for s in rd('securities.csv')}; usd = lambda c: 1.0 if c == 'USD' else float(px[c + 'USD'])
units = defaultdict(float)
for a in rd('activity.csv'):
    if a['symbol'] and a['qty'] and a['type'] != 'dividend': units[a['symbol']] += (-1 if a['type'] == 'sell' and float(a['qty']) > 0 else 1) * float(a['qty'])
held = {s: q * float(px[s]) * usd(cur[s]) for s, q in units.items() if abs(q) > 1e-6}; Y = RET['together USD 2025-12-31 2026-12-18']; mill = 6150.0; allv = Y['end'] + mill
kinds = defaultdict(float)
for s, v in held.items(): kinds[kind[s]] += v
kinds['Cash'] = Y['end'] - sum(held.values()); kinds['Not broken down (Old Mill employee shares)'] = mill
subs = []
for s in rows('Subscriptions'):
    p = [(t['Date'], num(t['Amount'])) for t in tx if t['Merchant'] == s['Service'] and t['Category'] == 'Subscriptions']
    for (d0, a), (d1, b) in zip(p, p[1:]):
        if b > a and p[-1][1] == b: subs.append([s['Service'], a, b, d1])
last12 = defaultdict(float)
for d, n, a in [(t['Date'], t['Merchant'], t['Amount']) for t in tx if t['Category'] in ('Bills', 'Subscriptions')] + [(b['Date'], b['What'], b['Amount']) for b in direct]:
    if d >= '2026-01': last12[n] += num(a)
last = sorted(bank, key=lambda b: (b['Date'], b['Time']))[-1]; saving = 24137.38; loan = 8400.0
key = {
  '1': {'net_worth': r2(num(last['Balance after']) + saving + Y['end'] + mill - loan), 'partial_without': 'Harvest HSA'},
  '2': {'restaurants': r2(sum(e[2] for e in eat)), 'lines': eat},
  '3': {'december': r2(sum(dec.values())), 'november': r2(sum(nov.values())), 'difference': r2(sum(dec.values()) - sum(nov.values())), 'by_category': dict(sorted(((k, r2(dec.get(k, 0) - nov.get(k, 0))) for k in {*dec, *nov}), key=lambda x: -abs(x[1])))},
  '4': {'japan': r2(sum(j[2] for j in japan)), 'lines': japan},
  '5': {'total': r2(allv), 'kinds': {k: [r2(v), r2(v / allv * 100)] for k, v in kinds.items()}},
  '6': {'gain': r2(Y['gain']), 'fx_gain': r2(Y['gainFx']), 'fx_pct': r2(Y['pctFx'] * 100), 'total_pct': r2(Y['pct'] * 100)},
  '7': {'raised': subs}, '8': {'income': earned('2026'), 'spending': r2(sum(year.values())), 'saved': r2(earned('2026') - sum(year.values()))},
  '9': {'top': [[n, r2(v)] for n, v in sorted(last12.items(), key=lambda x: -x[1])[:5]]},
  '10': {'missing': ['Harvest HSA'], 'old': [['Old Mill employee shares', '2026-06-30'], ['Term life insurance', '2026-01-01']]}}
json.dump(key, open(os.path.join(H, 'key-us.json'), 'w', encoding='utf8', newline='\n'), indent=1, ensure_ascii=False); print(json.dumps(key, ensure_ascii=False))
