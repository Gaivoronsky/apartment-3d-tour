// Exports the geometry of one design and layout from the test page for the light calculator: node dump.mjs <project> <design> <layout>
// With no design it prints every pair and the signatures of its geometry, so stale light can be found.
import fs from 'fs'; import path from 'path'; import { serve, browser, vendor } from '../lib.mjs';
const [dir, look, plan] = process.argv.slice(2), proj = path.resolve(dir); vendor(proj); const s = await serve(proj), b = await browser(), p = await b.newPage({ viewport: { width: 400, height: 300 } });
p.on('pageerror', (e) => console.log('ERROR', e.message)); await p.addInitScript(() => { window.__api = new Promise((r) => { window.__bake = r; }); window.requestAnimationFrame = () => 0; }); await p.goto(s.url + '/test.html');
if (!look) { const r = await p.evaluate(async () => { const A = await window.__api; return A.shape().ids.map((q) => [q[0] + '-' + q[1], A.buildModel(A.CUT, true, q[0], q[1]).sig, A.buildModel(A.FULL, true, q[0], q[1]).sig]); }); console.log(JSON.stringify(r)); await b.close(); s.close(); process.exit(0); }
const id = look + '-' + plan, out = path.join(proj, 'light', id); fs.mkdirSync(out, { recursive: true });
for (const kind of ['cut', 'full']) {
  const o = await p.evaluate(async ([kind, look, plan]) => {
    const A = await window.__api, g = A.buildModel(kind === 'cut' ? A.CUT : A.FULL, true, look, plan), mean = {}, v = [], t = [], c = [], sh = A.shape(); let base = 0;
    g.charts.forEach((q) => c.push(q.w ? q.x : -1, q.w ? q.y : -1, q.w, q.h, q.two));
    g.buckets.forEach((b) => { const T = A.TYPES[b.type], m = T.map ? (mean[T.map] = mean[T.map] || A.meanOf(A.TEX[T.map])) : [1, 1, 1], n = b.pos.length / 3; // kind: 0 opaque, 1 sheer, 2 not in the way of light (glass, lamp shades), plus 4 = open curtains, 8 = closed curtains
      let f = b.type === 'sheer' || b.type === 'cane' ? 1 : (T.kind === 'glass' || T.kind === 'lamp' || b.type === 'shade') ? 2 : 0; if (b.layer === 'open') f += 4; if (b.layer === 'closed') f += 8;
      for (let i = 0; i < n; i++) v.push(b.pos[i * 3], b.pos[i * 3 + 1], b.pos[i * 3 + 2], b.nor[i * 3], b.nor[i * 3 + 1], b.nor[i * 3 + 2], b.lu[i * 2], b.lu[i * 2 + 1]);
      for (let i = 0; i < b.idx.length; i += 3) { const a = b.idx[i], k = T.m ? 0.6 : 1; t.push(b.idx[i] + base, b.idx[i + 1] + base, b.idx[i + 2] + base, b.ch[a], f, b.col[a * 3] * m[0] * k, b.col[a * 3 + 1] * m[1] * k, b.col[a * 3 + 2] * m[2] * k); } base += n; });
    const enc = (arr) => { const u = new Uint8Array(new Float32Array(arr).buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
    return { sig: g.sig, n: [A.ATLAS_W, g.atlasH, v.length / 8, t.length / 8, c.length / 5, g.lights.length, sh.rooms.length, sh.wins.length], d: [enc(v), enc(t), enc(c), enc(g.lights.flat()), enc(sh.rooms.flat()), enc(sh.wins.flat()), enc([sh.full])] };
  }, [kind, look, plan]);
  const head = Buffer.alloc(32); o.n.forEach((x, i) => head.writeInt32LE(x, i * 4)); fs.writeFileSync(path.join(out, kind + '.bin'), Buffer.concat([head, ...o.d.map((q) => Buffer.from(q, 'base64'))])); fs.writeFileSync(path.join(out, kind + '.sig'), o.sig);
  console.log(id, kind, o.sig, 'atlas ' + o.n[0] + 'x' + o.n[1], 'triangles ' + o.n[3], 'lamps ' + o.n[5]);
}
await b.close(); s.close();
