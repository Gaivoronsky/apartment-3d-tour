#!/usr/bin/env python3
"""Puts the page together: engine + data + baked light -> <project>/pub/index.html (to publish) and <project>/test.html (for the checks).

  python3 build.py <project> [--no-light] [--engine <folder>]

<project>/data/flat.json is required; data/complex.json, data/pictures/* and src/custom.js are optional.
The page speaks the language of "lang" in flat.json: "en" (the default) or any <lang>.json in assets/engine/lang or in <project>/data, where every English phrase has its translation.
A folder <project>/engine, when present, is used instead of the engine of the skill (copy it there before changing the engine for one project).
"""
import sys, os, json, re, html, shutil
HERE = os.path.dirname(os.path.abspath(__file__))

def load(path):
    with open(path, encoding='utf-8') as f: return json.load(f)

def words_of(lang, engine, proj):  # English phrase -> phrase of the page's language
    out = {}
    for f in (os.path.join(engine, 'lang', lang + '.json'), os.path.join(proj, 'data', lang + '.json')):
        if os.path.exists(f): out.update(load(f))
    return out

def picture_sheet(names, folder, out):  # up to 16 pictures, each cropped to 3:4 and put into its cell of a 4 x 4 sheet
    from PIL import Image, ImageOps
    sheet = Image.new('RGB', (2048, 2048), '#efe6d4')
    for i, n in enumerate(names[:16]):
        im = ImageOps.exif_transpose(Image.open(os.path.join(folder, n))).convert('RGB')
        im = ImageOps.fit(im, (384, 512), Image.LANCZOS).resize((512, 512), Image.LANCZOS)
        sheet.paste(im, ((i % 4) * 512, (i // 4) * 512))
    sheet.save(out, quality=86, method=5)

def main():
    args = [a for a in sys.argv[1:]]
    if not args or args[0].startswith('-'): sys.exit(__doc__)
    proj = os.path.abspath(args[0]); nolight = '--no-light' in args
    engine = args[args.index('--engine') + 1] if '--engine' in args else os.path.join(proj, 'engine')
    if not os.path.isdir(engine): engine = os.path.join(HERE, '..', 'assets', 'engine')
    flat = load(os.path.join(proj, 'data', 'flat.json')); cpath = os.path.join(proj, 'data', 'complex.json')
    site = load(cpath) if os.path.exists(cpath) else None
    lang = flat.get('lang') or ('ru' if re.search('[\u0400-\u04ff]', ' '.join(r.get('name', '') for r in flat.get('rooms', []))) else 'en')
    words = {} if lang == 'en' else words_of(lang, engine, proj); say = lambda t: words.get(t, t)
    pub = os.path.join(proj, 'pub'); os.makedirs(os.path.join(pub, 'light'), exist_ok=True)
    frames, sets = [], flat.get('pictures') or {}  # one list of pictures, or several named lists to switch between
    for i, (name, files) in enumerate((sets if isinstance(sets, dict) else {say('Own pictures'): sets}).items()):
        if not files: continue
        f = 'frames-%d.webp' % (i + 1); picture_sheet(files, os.path.join(proj, 'data', 'pictures'), os.path.join(pub, f)); shutil.copyfile(os.path.join(pub, f), os.path.join(proj, f))  # the second copy is for test.html
        frames.append(dict(id='s%d' % (i + 1), name=name, file=f, n=min(16, len(files))))
    files = sorted(f for f in os.listdir(os.path.join(engine, 'src')) if f.endswith('.js'))
    parts = []
    for f in files:
        parts.append(open(os.path.join(engine, 'src', f), encoding='utf-8').read().rstrip('\n'))
        custom = os.path.join(proj, 'src', 'custom.js')
        if f.startswith('51_') and os.path.exists(custom): parts.append('  // ---------- pieces drawn for this project ----------\n' + open(custom, encoding='utf-8').read().rstrip('\n'))
    for f in os.listdir(pub):
        if f.startswith('frames') and f not in [q['file'] for q in frames]: os.remove(os.path.join(pub, f))
    index = {}; ldir = os.path.join(proj, 'light')  # the baked light that exists, <design>-<layout>
    for d in sorted(os.listdir(ldir)) if os.path.isdir(ldir) and not nolight else []:
        m = os.path.join(ldir, d, 'maps.json')
        if not os.path.exists(m): continue
        index[d] = [dict(name=q['name'], scale=round(q['scale'], 5), sig=q['sig']) for q in load(m)]
        os.makedirs(os.path.join(pub, 'light', d), exist_ok=True)
        for q in index[d]: shutil.copyfile(os.path.join(ldir, d, q['name'] + '.webp'), os.path.join(pub, 'light', d, q['name'] + '.webp'))
    for d in os.listdir(os.path.join(pub, 'light')):
        if d not in index: shutil.rmtree(os.path.join(pub, 'light', d), ignore_errors=True)
    dump = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    code = '\n'.join(parts).replace('/*FLAT_DATA*/{}', dump(flat), 1).replace('/*SITE_DATA*/null', dump(site), 1).replace('/*FRAMES*/[]', dump(frames), 1).replace('/*LIGHT_INDEX*/{}', dump(index), 1)
    head = open(os.path.join(engine, 'page.html'), encoding='utf-8').read()
    if lang != 'en':
        asked = set(re.findall(r'\{\{(.+?)\}\}', head)) - {'lang'} | {t.replace("\\'", "'") for t in re.findall(r"\btr\('((?:[^'\\]|\\.)*)'", code)}
        missing = sorted(t for t in asked if t not in words)
        if missing: print('no %s translation for %d phrases, they stay in English: %s' % (lang, len(missing), '; '.join(missing[:12]) + ('; ...' if len(missing) > 12 else '')))
    code = code.replace('/*WORDS*/{}', dump(words), 1); head = head.replace('{{lang}}', lang); head = re.sub(r'\{\{(.+?)\}\}', lambda m: html.escape(say(m.group(1)), quote=True), head)
    title = flat.get('title') or say('3D model of the apartment'); desc = flat.get('description') or say('Interactive 3D model: {0}. A walk through the apartment and the grounds, several designs, a clock with the real sun outside the window.').replace('{0}', title + (', ' + site['name'] if site and site.get('name') else ''))
    head = head.replace('<!--TITLE-->', html.escape(title)).replace('<!--DESCRIPTION-->', html.escape(desc, quote=True))
    page = lambda three: head + '<script src="%s"></script>\n<script>\nfunction main() {\n%s\n}\nmain();\n</script>\n</body>\n</html>\n' % (three, code)
    open(os.path.join(pub, 'index.html'), 'w', encoding='utf-8').write(page('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'))
    test = re.sub(r'<link rel="stylesheet"[^>]+>', '', page('vendor/three.min.js'))
    open(os.path.join(proj, 'test.html'), 'w', encoding='utf-8').write(test)
    open(os.path.join(proj, '.page.js'), 'w', encoding='utf-8').write('function main() {\n' + code + '\n}\n')
    print('page %d KB in "%s"; light: %s' % (len(test) // 1024, lang, ', '.join(index) or 'none yet, the interior is lit live'))

main()
