// Pictures of the test page through its own hooks, with the draw loop stopped:
//   node shot.mjs <project> <W>x<H>[x<dpr>] <name> "<js using T, returning T.snap() or a list of them>"  -> <project>/shots/<name>.jpg (or <name>-1.jpg ...)
// T: state, setLook, setDesign, setPlan, setLight, setWall, setSeason, setCurtains, goTo(view, true), VIEWS, setWalk, standAt([x, y, yaw]), stroll, jump, openPane, ev("any expression of the page") ...
import fs from 'fs'; import path from 'path'; import { serve, browser, vendor } from './lib.mjs';
const [dir, size, name, code] = process.argv.slice(2), proj = path.resolve(dir), [w, h, d] = size.split('x').map(Number); vendor(proj);
const s = await serve(proj), b = await browser(), c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: d || 1, hasTouch: w < 700, isMobile: w < 700 }), p = await c.newPage(); let bad = 0;
p.on('pageerror', (e) => { bad++; console.log('ERROR', e.message, (e.stack || '').split('\n').slice(1, 4).join(' | ')); }); p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader|GL Driver/i.test(m.text())) console.log(m.type(), m.text().slice(0, 300)); });
await p.addInitScript(() => { window.__api = new Promise((r) => { window.__test = r; }); });
await p.goto(s.url + '/test.html'); const t0 = Date.now(), api = await Promise.race([p.evaluate(async () => { window.T = await window.__api; await new Promise((r) => setTimeout(r, 300)); return true; }), new Promise((r) => setTimeout(() => r(false), 90000))]);
if (!api) { console.log('The page did not start'); process.exit(1); }
const out = await p.evaluate(async (src) => { const T = window.T, r = await (new Function('T', 'return (async () => {' + (src.includes('return') ? src : 'return ' + src) + '})()'))(T); return r; }, code || 'T.snap()');
fs.mkdirSync(path.join(proj, 'shots'), { recursive: true }); const list = Array.isArray(out) ? out : [out]; list.forEach((q, i) => { if (typeof q === 'string' && q.startsWith('data:image')) { const f = path.join(proj, 'shots', name + (list.length > 1 ? '-' + (i + 1) : '') + '.jpg'); fs.writeFileSync(f, Buffer.from(q.split(',')[1], 'base64')); console.log(f); } else console.log(typeof q === 'string' ? q : JSON.stringify(q)); });
console.log(((Date.now() - t0) / 1000).toFixed(1) + ' s' + (bad ? ', page errors: ' + bad : '')); await b.close(); s.close(); process.exit(bad ? 1 : 0);
