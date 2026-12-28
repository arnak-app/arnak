"""The answer key for returns: Riley Bennett's accounts, worked out a second time and in another way than the app.
The app multiplies the days' returns. Here the accounts are run like a fund that issues units: money in buys units at yesterday's unit price, money out sells them at today's.
The app takes the exchange-rate part from the change of the rates and calls the rest price. Here the price part is added up from each holding's price move, each trade against the close, and income.
XIRR by Newton's method on dates counted from the start. Only the CSV files are read, never the app or its results.
Run: python tests/expected/returns.py        writes tests/expected/returns.json
     python tests/expected/returns.py --check   fails when the file isn't what the CSV files give"""
import csv, json, os, sys
from datetime import date, timedelta
HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(HERE, '..', '..', 'demo', 'us', 'investments')
rd = lambda n: list(csv.DictReader(open(os.path.join(D, n), encoding='utf8', newline='')))
acts, table, accs = rd('activity.csv'), rd('prices.csv'), [a['id'] for a in rd('accounts.csv')]
prices = {r['date']: r for r in table}; cur_of = {r['symbol']: r['currency'] for r in rd('securities.csv')}; num = lambda s: float(s) if s else 0.0
PUT = ('deposit', 'contribution', 'employer_match', 'withdrawal'); INC = {'dividend': 'dividends', 'interest': 'interest', 'fee': 'fees', 'tax': 'taxes'}
def on(day, col):
    d = date.fromisoformat(day)
    for k in range(8):
        r = prices.get((d - timedelta(k)).isoformat())
        if r and r[col]: return float(r[col])
    raise SystemExit('no figure for %s on %s' % (col, day))
def usd(c, day): return 1.0 if c == 'USD' else on(day, c + 'USD')
def rate(c, base, day): return usd(c, day) / usd(base, day)
gap = lambda a, b: (date.fromisoformat(b) - date.fromisoformat(a)).days

def newton(flows, end, day):
    """flows: [(date, money put in)]; the yearly rate at which they grow into end"""
    x = 0.1
    for _ in range(200):
        f = sum(a * (1 + x) ** (gap(d, day) / 365) for d, a in flows) - end; g = sum(a * gap(d, day) / 365 * (1 + x) ** (gap(d, day) / 365 - 1) for d, a in flows); y = x - f / g
        if abs(y - x) < 1e-14: return y
        x = max(y, -0.99)
    return x

def run(ids, base, start, stop):
    rows = sorted((r for r in acts if r['account'] in ids and r['date'] <= stop), key=lambda r: r['date']); first = rows[0]['date']
    whole = start is None or start < first; begin = first if whole else max(d for d in prices if d <= start)
    days = [d for d in sorted(set(prices) | {r['date'] for r in rows}) if d <= stop and (d >= first)]
    qty, cash, units, level, price_level, prev = {}, {}, 0.0, 1.0, 1.0, None; at = {}; out = dict(dividends=0.0, interest=0.0, fees=0.0, taxes=0.0); flows = []; gain_price = put = v0 = 0.0; last = 0.0; units0 = 0.0; nav = 1.0
    for d in days:
        todays = [r for r in rows if r['date'] == d]; counting = whole or d > begin; old_q, old_v = dict(qty), last; f = won = 0.0
        for s, q in old_q.items(): won += -q * on(prev, s) * rate(cur_of[s], base, d)
        for r in todays:
            t, s, q, amt, c = r['type'], r['symbol'], num(r['qty']), num(r['amount']), r['currency']; k = rate(c, base, d); cash[c] = cash.get(c, 0.0) + amt
            if s and t != 'dividend': qty[s] = qty.get(s, 0.0) + q
            if t in PUT: f += amt * k
            elif t == 'transfer_in': f += q * on(d, s) * rate(cur_of[s], base, d); won -= q * on(d, s) * rate(cur_of[s], base, d)
            else: won += amt * k
            if t in INC and counting: out[INC[t]] += amt * k
            if t not in ('fee', 'tax') and counting: out['fees'] -= abs(num(r['fee'])) * k; out['taxes'] -= abs(num(r.get('tax'))) * k          # written beside a trade or a dividend, and already in its amount
        for s, q in qty.items(): won += q * on(d, s) * rate(cur_of[s], base, d)
        v = sum(q * on(d, s) * rate(cur_of[s], base, d) for s, q in qty.items()) + sum(m * rate(c, base, d) for c, m in cash.items())
        if counting:
            before_nav = nav
            if f > 0: units += f / nav
            capital = units * nav; nav = (v + max(-f, 0)) / units
            if f < 0: units += f / nav
            price_level *= 1 + won / capital; gain_price += won; put += f
            if f: flows.append((d, f))
        elif d == begin: v0 = v; units, nav = v, 1.0; flows = [(d, v)]
        last, prev = v, d
    n = gap(begin, days[-1]); pct = nav - 1; y = newton(flows, last, days[-1])
    out.update({'from': begin, 'to': days[-1], 'start': v0, 'end': last, 'put': put, 'gain': last - v0 - put, 'gainPrice': gain_price, 'gainFx': last - v0 - put - gain_price, 'pct': pct, 'pctPrice': price_level - 1, 'pctFx': nav / price_level - 1, 'perYear': nav ** (365 / n) - 1 if n >= 365 else None, 'owner': (1 + y) ** (n / 365) - 1, 'ownerYear': y if n >= 365 else None})
    # the same money in one fund: every deposit buys that day, every withdrawal sells
    for sym in ('ALBN', 'TMKT'):
        held = 0.0
        for d, a in flows: held += a / (on(d, sym) * rate(cur_of[sym], base, d))
        z = days[-1]; worth = held * on(z, sym) * rate(cur_of[sym], base, z); out[sym] = {'end': worth, 'diff': last - worth, 'pct': on(z, sym) * rate(cur_of[sym], base, z) / (on(begin, sym) * rate(cur_of[sym], base, begin)) - 1}
    return out
sets = {**{a: [a] for a in accs}, 'together': accs, 'retirement': ['northway-roth', 'keystone-401k']}
tidy = lambda x: {k: tidy(v) for k, v in x.items()} if isinstance(x, dict) else round(x, 9) if isinstance(x, float) else x
got = {'%s %s %s %s' % (n, b, s or 'start', e): tidy(run(ids, b, s, e)) for n, ids in sets.items() for b in ('USD', 'GBP', 'EUR') for s, e in ((None, '2026-12-18'), ('2025-12-31', '2026-12-18'), ('2026-02-10', '2026-06-09'), (None, '2025-06-30'))}
path = os.path.join(HERE, 'returns.json')
if '--check' in sys.argv:
    old = json.load(open(path, encoding='utf8')); near = lambda a, b: a.keys() == b.keys() and all(near(a[k], b[k]) for k in a) if isinstance(a, dict) else abs(a - b) <= 1e-7 if isinstance(a, float) and isinstance(b, float) else a == b
    same = near(old, got); print('PASS the answer key for returns is what the CSV files give' if same else 'FAIL the answer key for returns differs from the CSV files'); sys.exit(0 if same else 1)
open(path, 'w', encoding='utf8', newline='\n').write(json.dumps(got, indent=0, sort_keys=True) + '\n')
for b in ('USD', 'GBP', 'EUR'): k = got['together %s start 2026-12-18' % b]; print(b, {x: round(k[x], 4) for x in ('start', 'end', 'put', 'gain', 'gainPrice', 'gainFx', 'pct', 'pctPrice', 'pctFx', 'perYear', 'ownerYear')})
