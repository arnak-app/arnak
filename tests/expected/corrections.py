"""An answer key for trades that were taken back, split and corrected: 300 invented accounts.
Python, exact fractions. It never reads the app's code or results: it keeps its own list of what really happened, and writes the broker's lines from it, with the mistakes and their cancellations added.
Run: python tests/expected/corrections.py            writes tests/expected/corrections.json
     python tests/expected/corrections.py --check    fails when the file isn't what this script gives"""
import json, os, random, sys
from fractions import Fraction as F
from datetime import date, timedelta
HERE = os.path.dirname(os.path.abspath(__file__)); R = random.Random(231)
def one(n):
    fifo = n % 2 == 1; d = date(2025, 1, 2); lines = []; lots = []; cash = F(100000); got = F(0); price = F(R.randrange(500, 20000), 100)
    say = lambda t, q, p, a, fee=F(0): lines.append([d.isoformat(), t, str(float(q)) if q is not None else '', str(float(p)) if p is not None else '', str(float(a)) if a is not None else '', str(float(fee)) if fee else ''])
    say('deposit', None, None, cash)
    for _ in range(R.randrange(6, 16)):
        d += timedelta(R.randrange(1, 25)); price = max(F(1), price + F(R.randrange(-300, 320), 100)); held = sum(l[0] for l in lots); k = R.random()
        if k < .5 or held < 1:
            q = F(R.randrange(1, 60)); fee = F(R.choice([0, 0, 1, 5])); real = q; say('buy', q, price, -(q * price + fee), fee)
            c = R.random()
            if c < .2: say('cancel', -q, price, q * price + fee, fee); real = F(0)                       # the whole trade is taken back
            elif c < .35 and q > 1:                                                                       # part of it
                b = F(R.randrange(1, int(q))); back = b * price + fee * b / q; say('cancel', -b, price, back); real = q - b
            if c < .2 and R.random() < .5:                                                                # and booked again, corrected
                q2 = F(R.randrange(1, 60)); say('buy', q2, price, -q2 * price); lots.append([q2, q2 * price]); cash -= q2 * price
            if real: lots.append([real, (q * price + fee) * real / q]); cash -= (q * price + fee) * real / q
        elif k < .8:
            q = F(R.randrange(1, int(held) + 1)); say('sell', -q, price, q * price)
            if R.random() < .25: say('cancel', q, price, -q * price); continue
            cash += q * price; left = q; cost = F(0)
            if fifo:
                for l in lots:
                    t = min(l[0], left); 
                    if t: cost += l[1] * t / l[0]; l[1] -= l[1] * t / l[0]; l[0] -= t; left -= t
            else:
                for l in lots: cost += l[1] * q / held; l[1] -= l[1] * q / held; l[0] -= l[0] * q / held
            lots = [l for l in lots if l[0] > 0]; got += q * price - cost
        else:
            by = R.choice([F(2), F(3), F(10), F(3, 2), F(1, 10), F(1, 4)]); add = held * by - held; say('split', add, None, None)
            if R.random() < .2: say('cancel', -add, None, None); continue                                  # a split written by mistake
            price = price / by
            for l in lots: l[0] *= by
    r = lambda x: round(float(x), 6)
    return {'fifo': fifo, 'lines': lines, 'units': r(sum(l[0] for l in lots)), 'cost': r(sum(l[1] for l in lots)), 'cash': r(cash), 'realized': r(got)}
text = json.dumps([one(n) for n in range(300)], separators=(',', ':')) + '\n'; path = os.path.join(HERE, 'corrections.json')
if '--check' in sys.argv: ok = open(path, encoding='utf8').read() == text; print('the key is what the script gives' if ok else 'FAIL the key differs'); sys.exit(0 if ok else 1)
open(path, 'w', encoding='utf8', newline='\n').write(text); print('300 accounts written')
