#!/usr/bin/env python3
"""Checks data/flat.json and data/complex.json before anything is built and draws them as plans to compare with the source pictures.

  python3 check_data.py <project>                                  report, shots/plan.png, shots/site.png
      --over plan.jpg --scale 84.5 --at 132,96                     the walls drawn over the source plan: pixels per metre and the pixel of the plan's point (0, 0)
      --over-site site.jpg --site-scale 2.4 --site-at 40,60        the same for the site plan
"""
import sys, os, json, math
from PIL import Image, ImageDraw, ImageFont
KINDS = {'living', 'kitchen', 'bed', 'kid', 'office', 'bath', 'wc', 'laundry', 'hall', 'ward', 'store', 'balcony'}; OPEN = {'window', 'balcony', 'door', 'entry', 'arch'}
GROUND = {'lawn': '#9db27a', 'road': '#7d7f84', 'paving': '#cfc9bd', 'path': '#cfc9bd', 'parking': '#6c6e74', 'play': '#d59b7c', 'sport': '#6f97b8', 'deck': '#c9a679', 'sand': '#e4d4ad', 'water': '#7fb0c8', 'dog': '#86a06a', 'highway': '#6c6e74'}
LAYERS = ['highway', 'dog', 'lawn', 'road', 'paving', 'path', 'parking', 'sport', 'play', 'deck', 'sand', 'water']  # what the engine paints first; the order in the file does not matter
problems = []
def bad(t): problems.append(t); print('  !', t)
def font(n):
    for f in ('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf'):
        if os.path.exists(f): return ImageFont.truetype(f, n)
    return ImageFont.load_default()
def arg(n, d=None): return sys.argv[sys.argv.index(n) + 1] if n in sys.argv else d
def area(p): return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1])) / 2)
def over(a, b): return max(0, min(a[2], b[2]) - max(a[0], b[0])) * max(0, min(a[3], b[3]) - max(a[1], b[1]))
def inside(p, x, y):
    c = False
    for a, b in zip(p, p[1:] + p[:1]):
        if (a[1] > y) != (b[1] > y) and x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]: c = not c
    return c
def dist(line, x, y):
    d = 1e9
    for a, b in zip(line, line[1:]):
        u, v = b[0] - a[0], b[1] - a[1]; t = max(0, min(1, ((x - a[0]) * u + (y - a[1]) * v) / ((u * u + v * v) or 1))); d = min(d, math.hypot(a[0] + u * t - x, a[1] + v * t - y))
    return d

def place_report(F, proj):
    P = F.get('place')
    if not P: print('  place is not given: the sun of Moscow is used, write "place": {"lat": ..., "lon": ..., "utc" or "tz": ...}')
    else:
        if not (-90 <= P.get('lat', 999) <= 90 and -180 <= P.get('lon', 999) <= 180): bad('place needs lat (-90..90) and lon (-180..180), has %s' % P)
        if 'utc' in P and abs(P['utc'] - P.get('lon', 0) / 15) > 3.5: bad('place: utc %s does not fit the longitude %s, are lat and lon swapped?' % (P['utc'], P.get('lon')))
    for k in ('sun',):
        if k in F: print('  "%s" is no longer read: the sun follows place, date and hour' % k)
    S = F.get('pictures') or []; names = [n for l in S.values() for n in l] if isinstance(S, dict) else S
    for n in names:
        if not os.path.exists(os.path.join(proj, 'data', 'pictures', n)): bad('picture %s is not in data/pictures' % n)

def flat_report(F):
    W, R, O = F.get('walls', []), F.get('rooms', []), F.get('openings', []); print('flat:', len(W), 'walls,', len(R), 'rooms,', len(O), 'openings, ceiling', F.get('height', 2.7))
    for w in W:
        if w[2] <= w[0] or w[3] <= w[1]: bad('wall %s is turned inside out: write [x0, y0, x1, y1]' % w)
        if min(w[2] - w[0], w[3] - w[1]) > 0.9: bad('wall %s is thicker than 0.9 m' % w[:4])
    ids = set(); total = 0
    for r in R:
        if r['id'] in ids: bad('two rooms with the id ' + r['id'])
        ids.add(r['id']); s = sum((q[2] - q[0]) * (q[3] - q[1]) for q in r['rects']); total += 0 if r.get('type') == 'balcony' else s
        if r.get('type') not in KINDS: bad('room %s has an unknown type %s' % (r['id'], r.get('type')))
        note = ''
        if r.get('area') and r.get('type') != 'balcony':
            d = s - r['area']; note = ', stated %.1f' % r['area']
            if abs(d) > max(0.35, r['area'] * 0.05): bad('%s measures %.1f m2, the document says %.1f: check the walls round it' % (r['name'], s, r['area']))
        print('  %-24s %5.1f m2%s' % (r['name'], s, note))
        for q in r['rects']:
            for w in W:
                if over(q, w) > 0.02: bad('%s runs into the wall %s by %.2f m2' % (r['name'], w[:4], over(q, w)))
    for i, a in enumerate(R):
        for b in R[i + 1:]:
            if sum(over(p, q) for p in a['rects'] for q in b['rects']) > 0.02: bad('%s and %s overlap' % (a['name'], b['name']))
    print('  rooms without balconies: %.1f m2' % total + (', stated %.1f' % F['area'] if F.get('area') else ''))
    find = lambda x, y: next((r for r in R if any(q[0] - 0.06 <= x <= q[2] + 0.06 and q[1] - 0.06 <= y <= q[3] + 0.06 for q in r['rects'])), None); link = {r['id']: set() for r in R}; start = None
    for o in O:
        a = o['at']; X = o.get('axis', 'x' if a[2] - a[0] >= a[3] - a[1] else 'y') == 'x'; t = (a[3] - a[1] if X else a[2] - a[0]) / 2 + 0.12; cx, cy = (a[0] + a[2]) / 2, (a[1] + a[3]) / 2; size = (a[2] - a[0]) * (a[3] - a[1])
        if o['type'] not in OPEN: bad('unknown opening type ' + str(o['type'])); continue
        inw = sum(over(a, w) for w in W)
        if inw < size * 0.9: bad('%s at %s is not in a wall (%.0f%% of it is)' % (o['type'], a, 100 * inw / size))
        for w in W:
            if over(a, w) > 0.001 and ((X and (a[1] > w[1] + 0.01 or a[3] < w[3] - 0.01)) or (not X and (a[0] > w[0] + 0.01 or a[2] < w[2] - 0.01))) and min(w[2] - w[0], w[3] - w[1]) < 0.9: bad('%s at %s does not go through the whole wall %s' % (o['type'], a, w[:4]))
        s1, s2 = (find(cx, cy - t), find(cx, cy + t)) if X else (find(cx - t, cy), find(cx + t, cy)); width = a[2] - a[0] if X else a[3] - a[1]
        if not s1 and not s2: bad('%s at %s has no room on either side' % (o['type'], a))
        if o['type'] in ('door', 'arch', 'balcony') and s1 and s2: link[s1['id']].add(s2['id']); link[s2['id']].add(s1['id'])
        if o['type'] == 'door' and not (s1 and s2): bad('the door at %s leads nowhere: use entry for the front door' % a)
        if o['type'] == 'door' and not 0.55 <= width <= 1.7: bad('the door at %s is %.2f m wide' % (a, width))
        if o['type'] == 'entry': start = (s1 or s2 or {}).get('id')
    if not start: bad('there is no entry (the front door)')
    else:
        seen, q = {start}, [start]
        while q: n = q.pop(); new = link[n] - seen; seen |= new; q += new
        for r in R:
            if r['id'] not in seen and not any(over([a[0] - 0.03, a[1] - 0.03, a[2] + 0.03, a[3] + 0.03], b) > 0.01 for a in r['rects'] for s in R if s['id'] in seen for b in s['rects']): bad('there is no way from the front door to ' + r['name'])
    for l in F.get('layouts', []):
        for k in (l.get('items') or []):
            if not isinstance(k, list) or len(k) < 3: bad('a line of the layout %s is not [name, x, y, turn, options]: %s' % (l['id'], k))

def plan_picture(F, out):
    W, R = F['walls'], F['rooms']; xs = [w[0] for w in W] + [w[2] for w in W] + [q[k] for r in R for q in r['rects'] for k in (0, 2)]; ys = [w[1] for w in W] + [w[3] for w in W] + [q[k] for r in R for q in r['rects'] for k in (1, 3)]
    src = arg('--over'); s = float(arg('--scale', 0)) if src else min(110, 1500 / (max(xs) - min(xs) + 2)); f = font(16); g = font(12)
    if src: im = Image.open(src).convert('RGB'); ox, oy = map(float, arg('--at').split(','))
    else: ox, oy = (1 - min(xs)) * s, (1 - min(ys)) * s; im = Image.new('RGB', (int((max(xs) - min(xs) + 2) * s), int((max(ys) - min(ys) + 2) * s)), 'white')
    ov = Image.new('RGBA', im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(ov); P = lambda x, y: (ox + x * s, oy + y * s); B = lambda b: [P(b[0], b[1]), P(b[2], b[3])]; al = 95 if src else 255
    if not src:
        for r in R:
            for q in r['rects']: d.rectangle(B(q), fill=(238, 232, 222, 255))
        for i in range(math.floor(min(xs)), math.ceil(max(xs)) + 1): d.line([P(i, min(ys) - 0.5), P(i, max(ys) + 0.5)], fill=(0, 0, 0, 26)); d.text(P(i, min(ys) - 0.9), str(i), font=g, fill=(120, 120, 120, 255))
        for i in range(math.floor(min(ys)), math.ceil(max(ys)) + 1): d.line([P(min(xs) - 0.5, i), P(max(xs) + 0.5, i)], fill=(0, 0, 0, 26)); d.text(P(min(xs) - 0.9, i), str(i), font=g, fill=(120, 120, 120, 255))
    for w in W: d.rectangle(B(w), fill=(70, 70, 82, al) if w[4:] != ['in'] else (130, 130, 145, al), outline=(200, 30, 30, 255) if src else None)
    for o in F['openings']: d.rectangle(B(o['at']), fill={'window': (90, 170, 230, 255), 'balcony': (90, 200, 200, 255), 'door': (240, 190, 110, 255), 'entry': (230, 90, 70, 255), 'arch': (240, 225, 180, 255)}.get(o['type'], (255, 0, 255, 255)))
    for r in R:
        b = max(r['rects'], key=lambda q: (q[2] - q[0]) * (q[3] - q[1])); t = '%s\n%.1f' % (r['name'], sum((q[2] - q[0]) * (q[3] - q[1]) for q in r['rects'])); d.multiline_text(P((b[0] + b[2]) / 2, (b[1] + b[3]) / 2), t, font=f, fill=(20, 20, 30, 255), anchor='mm', align='center')
    Image.alpha_composite(im.convert('RGBA'), ov).convert('RGB').save(out); print('  drawn:', out)

def site_report(C, F, out):
    H, Bl, G = C.get('houses', []), C.get('buildings', []), C.get('ground', []); print('complex:', len(H), 'houses,', len(Bl), 'small buildings,', len(G), 'pieces of ground,', len(C.get('trees', [])) or 'automatic', 'trees')
    own = [h for h in H if h.get('own')]; pl = C.get('flat', {})
    if len(own) != 1: bad('exactly one house needs own: true, there are %d' % len(own))
    for g in G:
        if g.get('kind') not in GROUND: bad('unknown kind of ground: ' + str(g.get('kind')))
        if not g.get('points') and not g.get('line'): bad('ground %s needs points or a line' % g.get('kind'))
    for h in H:
        if not h.get('floors'): bad('house %s has no floors' % h.get('name', h['points'][0]))
    if own and pl.get('at'):
        a = math.radians(pl.get('turn', 0)); put = lambda x, y: (pl['at'][0] + x * math.cos(a) - y * math.sin(a), pl['at'][1] + x * math.sin(a) + y * math.cos(a)); O = own[0]['points']; ring = O + O[:1]
        out_n = sum(not inside(O, *put((q[0] + q[2]) / 2, (q[1] + q[3]) / 2)) for r in F['rooms'] if r.get('type') != 'balcony' for q in r['rects'])
        if out_n: bad('%d room pieces of the flat fall outside the own house: check flat.at and flat.turn' % out_n)
        for o in F['openings']:
            if o['type'] not in ('window', 'balcony'): continue
            q = o['at']; c = put((q[0] + q[2]) / 2, (q[1] + q[3]) / 2); d0 = dist(ring, *c)
            if d0 > 1.6: bad('the window at %s is %.1f m away from the walls of the own house (fine for a window onto a loggia)' % (q, d0))
        if own[0]['floors'] < pl.get('floor', 1): bad('the flat is on floor %s of a house with %s floors' % (pl.get('floor'), own[0]['floors']))
    solid = [(h.get('name') or h.get('kind') or 'house %d' % i, h['points']) for i, h in enumerate(H + Bl)]
    for i, (n, p) in enumerate(solid):
        pts = [((a[0] * (1 - t) + b[0] * t), (a[1] * (1 - t) + b[1] * t)) for a, b in zip(p, p[1:] + p[:1]) for t in (0, 0.25, 0.5, 0.75)]; c = (sum(q[0] for q in p) / len(p), sum(q[1] for q in p) / len(p)); inn = [(q[0] * 0.94 + c[0] * 0.06, q[1] * 0.94 + c[1] * 0.06) for q in pts]
        for m, r in solid[i + 1:]:
            if any(inside(r, *q) for q in inn): bad('%s and %s overlap' % (n, m))
        for g in G:
            if g['kind'] in ('road', 'highway', 'water'):
                hit = any(dist(g['line'], *q) < g.get('width', 6) / 2 for q in inn) if g.get('line') else any(inside(g['points'], *q) for q in inn)
                if hit: bad('%s stands on %s' % (n, {'water': 'the water'}.get(g['kind'], 'the ' + g['kind'])))
            if g['kind'] in ('play', 'sport', 'parking') and g.get('points') and (any(inside(g['points'], *q) for q in inn) or any(inside(p, *q) for q in g['points'])): bad('%s stands on a %s area' % (n, g['kind']))
        if C.get('site') and not inside(C['site'], *c): bad(n + ' is outside the site')
    P0 = [q for h in H + Bl for q in h['points']] + (C.get('site') or []); x0, x1, y0, y1 = min(q[0] for q in P0) - 10, max(q[0] for q in P0) + 10, min(q[1] for q in P0) - 10, max(q[1] for q in P0) + 10; src = arg('--over-site')
    if src: im = Image.open(src).convert('RGB'); s = float(arg('--site-scale')); ox, oy = map(float, arg('--site-at').split(','))
    else: s = min(1400 / (x1 - x0), 1400 / (y1 - y0)); ox, oy = -x0 * s, -y0 * s; im = Image.new('RGB', (int((x1 - x0) * s), int((y1 - y0) * s)), '#e9ece2')
    ov = Image.new('RGBA', im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(ov); P = lambda q: (ox + q[0] * s, oy + q[1] * s); al = 90 if src else 255; col = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) + (al,); f = font(15)
    if C.get('site'): d.polygon([P(q) for q in C['site']], outline=(200, 60, 40, 255), fill=None if src else (214, 224, 196, 255))
    for g in sorted(G, key=lambda q: LAYERS.index(q['kind']) if q.get('kind') in LAYERS else 99):
        if g.get('line'): d.line([P(q) for q in g['line']], fill=col(GROUND.get(g['kind'], '#ff00ff')), width=max(2, int(g.get('width', 6 if g['kind'] == 'road' else 2.4) * s)), joint='curve')
        else: d.polygon([P(q) for q in g['points']], fill=col(GROUND.get(g['kind'], '#ff00ff')))
    for q in C.get('parking', []):
        a = math.radians(q[4] if len(q) > 4 else 0); d.polygon([P((q[0] + u * math.cos(a) - v * math.sin(a), q[1] + u * math.sin(a) + v * math.cos(a))) for u, v in ((-q[2] / 2, -q[3] / 2), (q[2] / 2, -q[3] / 2), (q[2] / 2, q[3] / 2), (-q[2] / 2, q[3] / 2))], fill=(108, 110, 116, al))
    for t in C.get('trees', []): r = (t[2] if len(t) > 2 else 2.2) * s; c = P(t); d.ellipse([c[0] - r, c[1] - r, c[0] + r, c[1] + r], fill=(90, 130, 70, al))
    for h in Bl + H: d.polygon([P(q) for q in h['points']], fill=(255, 116, 82, max(al, 130)) if h.get('own') else (150, 140, 160, max(al, 110)), outline=(60, 50, 70, 255)); c = (sum(q[0] for q in h['points']) / len(h['points']), sum(q[1] for q in h['points']) / len(h['points'])); d.multiline_text(P(c), (h.get('name') or h.get('kind') or '') + ('\n%s fl.' % h['floors'] if h.get('floors') else ''), font=f, fill=(20, 16, 26, 255), anchor='mm', align='center')
    for q in C.get('places', []): c = P(q['at']); d.ellipse([c[0] - 4, c[1] - 4, c[0] + 4, c[1] + 4], fill=(200, 30, 30, 255)); d.text((c[0] + 7, c[1]), q['name'], font=f, fill=(150, 20, 20, 255), anchor='lm')
    if pl.get('at'): c = P(pl['at']); a = math.radians(pl.get('turn', 0)); d.line([c, (c[0] + 9 * s * math.cos(a), c[1] + 9 * s * math.sin(a))], fill=(0, 0, 0, 255), width=3)
    Image.alpha_composite(im.convert('RGBA'), ov).convert('RGB').save(out); print('  drawn:', out)

def main():
    if len(sys.argv) < 2 or sys.argv[1].startswith('-'): sys.exit(__doc__)
    proj = os.path.abspath(sys.argv[1]); shots = os.path.join(proj, 'shots'); os.makedirs(shots, exist_ok=True); load = lambda n: json.load(open(os.path.join(proj, 'data', n), encoding='utf-8'))
    F = load('flat.json'); flat_report(F); place_report(F, proj); plan_picture(F, os.path.join(shots, 'plan.png'))
    if os.path.exists(os.path.join(proj, 'data', 'complex.json')): site_report(load('complex.json'), F, os.path.join(shots, 'site.png'))
    else: print('no complex.json: a plain house and a plain street will be drawn round the flat')
    print('%d things to fix' % len(problems) if problems else 'the data is consistent'); sys.exit(1 if problems else 0)
main()
