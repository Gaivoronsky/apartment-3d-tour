#!/usr/bin/env python3
"""Reads the edges of walls off a plan picture along straight lines, instead of guessing them by eye.

  python3 edges.py plan.jpg --row 300 --row 480 --col 250         where the tone changes along the pixel rows and columns
      --scale 68.7 --at 97,141       the same in metres of the plan
      --step 28                      how big a change of tone counts (0..255)
      --crop 380,400,560,600 --zoom 4 --out part.png    a magnified piece to look at
"""
import sys
from PIL import Image
def many(n): return [sys.argv[i + 1] for i, a in enumerate(sys.argv) if a == n]
def one(n, d=None): v = many(n); return v[0] if v else d
def main():
    if len(sys.argv) < 2 or sys.argv[1].startswith('-'): sys.exit(__doc__)
    im = Image.open(sys.argv[1]).convert('RGB'); g = im.convert('L'); W, H = im.size; step = float(one('--step', 28)); k = float(one('--scale', 0)); o = [float(v) for v in one('--at', '0,0').split(',')]
    print('picture %d x %d' % (W, H))
    for name, L, axis in (('--row', W, 0), ('--col', H, 1)):
        for v in map(int, many(name)):
            px = [min(g.getpixel((i, min(H - 1, v + d)) if not axis else (min(W - 1, v + d), i)) for d in (0,)) for i in range(L)]; runs = []; a = 0
            for i in range(1, L):  # runs of one tone; a soft edge counts to the nearer side
                if abs(px[i] - px[a]) > step and (i + 1 >= L or abs(px[min(L - 1, i + 1)] - px[a]) > step): runs.append((a, i, px[(a + i) // 2])); a = i
            runs.append((a, L, px[(a + L) // 2])); runs = [r for r in runs if r[1] - r[0] > 1]; f = lambda p: '%.2f' % ((p - o[axis]) / k) if k else str(p)
            print('%s %d: ' % (name[2:], v) + '  '.join('%s..%s %s' % (f(r[0]), f(r[1]), 'white' if r[2] > 235 else 'black' if r[2] < 95 else 'grey') for r in runs))
    if one('--crop'):
        b = [int(v) for v in one('--crop').split(',')]; z = int(one('--zoom', 4)); c = im.crop(b); c.resize((c.width * z, c.height * z), Image.LANCZOS).save(one('--out', 'part.png'))
main()
