#!/usr/bin/env python3
"""Works out the light of the interior and keeps it in <project>/light/<design>-<layout>/.

  python3 bake.py <project> --list                 what is missing or stale
  python3 bake.py <project> mix-family [...]       these pairs; without names: every missing or stale one
      --rays 256   rays per point (48 for a draft in a minute or two, 256 for the page)
      --limit 540  stop starting new pairs after so many seconds (a call of the shell is cut off at 10 minutes)

A pair takes 3 to 10 minutes on two cores with 256 rays. Finished pairs are kept, so call it again to go on.
"""
import sys, os, json, subprocess, time
HERE = os.path.dirname(os.path.abspath(__file__))
def run(*a, **k): return subprocess.run([str(x) for x in a], check=True, **k)
def main():
    a = sys.argv[1:]
    if not a or a[0].startswith('-'): sys.exit(__doc__)
    opt = lambda n, d: float(a[a.index(n) + 1]) if n in a else d
    proj = os.path.abspath(a[0]); vals = {a[a.index(n) + 1] for n in ('--rays', '--limit') if n in a}; names = [x for x in a[1:] if not x.startswith('-') and x not in vals]
    rays, limit, t0 = int(opt('--rays', 256)), opt('--limit', 1e9), time.time()
    exe = os.path.join('/tmp', 'flat-light-%d' % int(os.path.getmtime(os.path.join(HERE, 'bake.c'))))
    if not os.path.exists(exe): run('gcc', '-O3', '-march=native', '-ffast-math', '-fopenmp', os.path.join(HERE, 'bake.c'), '-lm', '-o', exe)
    run('python3', os.path.join(HERE, '..', 'build.py'), proj, stdout=subprocess.DEVNULL)
    pairs = json.loads(run('node', os.path.join(HERE, 'dump.mjs'), proj, capture_output=True, text=True).stdout.strip().split('\n')[-1]); todo = []
    for pid, cut, full in pairs:
        f = os.path.join(proj, 'light', pid, 'maps.json'); have = {m['name']: m['sig'] for m in json.load(open(f))} if os.path.exists(f) else {}
        ok = have.get('cut-sky') == cut and have.get('full-dusk') == full
        if '--list' in a: print(pid, 'ready' if ok else 'stale' if have else 'missing')
        if (names and pid in names) or (not names and not ok): todo.append(pid)
    if '--list' in a: return
    for pid in todo:
        if time.time() - t0 > limit: print('time is up, still to do:', ' '.join(todo[todo.index(pid):])); break
        t = time.time(); d = os.path.join(proj, 'light', pid); look, plan = pid.split('-', 1); run('node', os.path.join(HERE, 'dump.mjs'), proj, look, plan)
        run(exe, d + '/cut.bin', 'open', d + '/cut', max(32, rays // 2), stderr=subprocess.DEVNULL); run(exe, d + '/full.bin', 'open', d + '/full', rays, stderr=subprocess.DEVNULL); run(exe, d + '/full.bin', 'closed', d + '/shut', rays, stderr=subprocess.DEVNULL)
        run('python3', os.path.join(HERE, 'encode.py'), d); [os.remove(os.path.join(d, f)) for f in os.listdir(d) if f.endswith(('.raw', '.bin'))]; print(pid, 'done in %d s' % (time.time() - t), flush=True)
    run('python3', os.path.join(HERE, '..', 'build.py'), proj)
main()
