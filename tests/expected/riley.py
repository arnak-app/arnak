"""The answer key for the investment book: Riley Bennett's holdings worked out a second time.
Python, exact fractions, from the CSV files only. It shares no code with the app and never reads the app's results.
Run: python tests/expected/riley.py        writes tests/expected/riley.json
     python tests/expected/riley.py --check   fails when the file isn't what the CSV files give"""
import csv, json, os, sys
from fractions import Fraction as F
from datetime import date, timedelta
HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(HERE, '..', '..', 'demo', 'us', 'investments')
rd = lambda n: list(csv.DictReader(open(os.path.join(D, n), encoding='utf8', newline='')))
acts, prices, accs = rd('activity.csv'), {r['date']: r for r in rd('prices.csv')}, rd('accounts.csv')
cur_of = {r['symbol']: r['currency'] for r in rd('securities.csv')}
num = lambda s: F(s) if s else F(0)

def on(day, col):
    d = date.fromisoformat(day)
    for k in range(8):
        r = prices.get((d - timedelta(k)).isoformat())
        if r and r[col]: return F(r[col])
    raise SystemExit('no figure for %s on %s' % (col, day))
def usd(cur, day): return F(1) if cur == 'USD' else on(day, cur + 'USD')
def rate(a, b, day): return usd(a, day) / usd(b, day)
ORDER = ['deposit', 'contribution', 'employer_match', 'transfer_in', 'split', 'fx', 'dividend', 'interest', 'buy', 'reinvest', 'sell', 'fee', 'tax']

def work(day, base, method):
    out = {}
    for a in accs:
        rows = sorted((r for r in acts if r['account'] == a['id'] and r['date'] <= day), key=lambda r: (r['date'], ORDER.index(r['type'])))
        cash, hold, real, inc = {}, {}, {}, {'dividends': F(0), 'fees': F(0), 'taxes': F(0), 'interest': F(0)}; put_in = F(0)
        for r in rows:
            t, s, q, amt, c = r['type'], r['symbol'], num(r['qty']), num(r['amount']), r['currency']; cash[c] = cash.get(c, F(0)) + amt; k = rate(c, base, r['date'])
            if t in ('deposit', 'contribution', 'employer_match'): put_in += amt * k
            if t in ('dividend', 'fee', 'tax', 'interest'): inc[{'dividend': 'dividends', 'fee': 'fees', 'tax': 'taxes', 'interest': 'interest'}[t]] += amt * k
            if t in ('buy', 'reinvest', 'transfer_in') and s:
                cost = q * F(r['price']) if t == 'transfer_in' else -amt
                if method == 'fifo': hold.setdefault(s, []).append([q, cost, cost * k])
                else:
                    h = hold.setdefault(s, [[F(0), F(0), F(0)]])[0]; h[0] += q; h[1] += cost; h[2] += cost * k
            if t == 'split':
                have = sum(l[0] for l in hold[s])
                for l in hold[s]: l[0] = l[0] * (have + q) / have
            if t == 'sell':
                n, own, mine = -q, F(0), F(0)
                while n > 0:
                    l = hold[s][0]; part = min(n, l[0]); share = part / l[0]; own += l[1] * share; mine += l[2] * share; l[0], l[1], l[2] = l[0] - part, l[1] * (1 - share), l[2] * (1 - share); n -= part
                    if l[0] == 0: hold[s].pop(0)
                g = real.setdefault(s, [F(0), F(0)]); g[0] += amt - own; g[1] += amt * k - mine
        o = {'holdings': {}, 'cash': {}}; total = cost_b = F(0)
        for s, ls in hold.items():
            q, co, cb = (sum(l[i] for l in ls) for i in range(3)); c = cur_of[s]; v = q * on(day, s); vb = v * rate(c, base, day); total += vb; cost_b += cb
            by_price = (v - co) * rate(c, base, day)
            o['holdings'][s] = dict(quantity=q, value=v, valueBase=vb, cost=co, costBase=cb, gain=v - co, gainBase=vb - cb, gainPrice=by_price, gainFx=vb - cb - by_price, realized=real.get(s, [F(0)] * 2)[0], realizedBase=real.get(s, [F(0)] * 2)[1])
        for c, v in cash.items():
            if abs(v) >= F(1, 200): o['cash'][c] = v; total += round(v, 2) * rate(c, base, day)
        o.update(value=total, cost=cost_b, gain=total - cost_b - sum((round(v, 2) * rate(c, base, day) for c, v in o['cash'].items()), F(0)), deposited=put_in, realized=sum((x[1] for x in real.values()), F(0)), **inc); out[a['id']] = o
    return out
plain = lambda x: {k: plain(v) for k, v in x.items()} if isinstance(x, dict) else round(float(x), 8) if isinstance(x, F) else x
got = {'%s %s %s' % (d, b, m): plain(work(d, b, m)) for d in ('2025-06-30', '2026-06-08', '2026-06-09', '2026-12-21') for b in ('USD', 'GBP', 'EUR') for m in ('average', 'fifo')}
path = os.path.join(HERE, 'riley.json')
if '--check' in sys.argv:
    same = json.load(open(path, encoding='utf8')) == got; print('PASS the answer key is what the CSV files give' if same else 'FAIL the answer key differs from the CSV files'); sys.exit(0 if same else 1)
open(path, 'w', encoding='utf8', newline='\n').write(json.dumps(got, indent=0, sort_keys=True) + '\n')
u = got['2026-12-21 USD average']
for a in u: print(a, round(u[a]['value'], 2), u[a]['cash'], round(u[a]['cost'], 2), round(u[a]['realized'], 2), 'fifo', round(got['2026-12-21 USD fifo'][a]['realized'], 2))
