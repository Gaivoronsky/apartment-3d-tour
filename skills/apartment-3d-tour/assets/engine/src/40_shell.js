  // ---------- the shell of the flat: slab, walls with their openings, windows, doors, floors, tiles, curtains ----------
  const inRoom = (r, fn) => { const old = G.room; G.room = r ? r.index : 0; fn(); G.room = old; };
  const inLayer = (name, fn) => { const old = G.layer; G.layer = name; fn(); G.layer = old; };
  const WARM = [1, 0.77, 0.54], darkRoom = () => { const r = ROOMS[G.room - 1]; return !!r && r.dark; };
  const light = (x, y, z, r, power, kind, tint) => { // kind: 0 shaded lamp, 1 spot shining down, 2 bare globe; +10 in the rooms without windows, lit by day too
    const c = tint || LOOKS[G.look].warm || WARM, k = darkRoom(); if (k) power *= LOOKS[G.look].back || 1; let p = [x, y, z]; if (G.X) { V.set(x, z, y).applyMatrix4(G.X); p = [V.x, V.z, V.y]; }
    G.lights.push([p[0], p[1], p[2], r, c[0] * power, c[1] * power, c[2] * power, (kind || 0) + (k ? 10 : 0)]);
  };
  const tallTo = (h) => Math.min(h, G.H), capOf = (name) => (G.H < FULL ? { t: S(name) } : null);

  function shell(H) {
    const W = S('struct'), Q = S('part');
    [].concat(WALLS.filter((w) => w.out).map((w) => w.b), ROOMS.reduce((l, r) => l.concat(r.rects), [])).forEach((b) => box(b[0], b[1], b[2], b[3], -0.2, -0.004, S('base'), { skip: 't', free: true }));
    WALLS.forEach((w) => { // each wall is cut where an opening crosses it
      const b = w.b, s = w.out ? W : Q, cap = w.out ? 'capS' : 'capP', piece = (x0, y0, x1, y1, z0, z1) => { const t = Math.min(z1, H); if (t - z0 > 0.002) box(x0, y0, x1, y1, z0, t, s, t >= H - 1e-4 && H < FULL ? { f: { t: S(cap) } } : t >= z1 && z1 < FULL ? {} : { f: { t: S(cap) } }); };
      const cuts = OPEN.filter((o) => Math.min(b[2], o.b[2]) - Math.max(b[0], o.b[0]) > 0.01 && Math.min(b[3], o.b[3]) - Math.max(b[1], o.b[1]) > 0.01).sort((p, q) => p.a - q.a); if (!cuts.length) { piece(b[0], b[1], b[2], b[3], 0, FULL); return; }
      const X = cuts[0].X, lo = X ? b[0] : b[1], hi = X ? b[2] : b[3], put = (a, z, z0, z1) => (X ? piece(a, b[1], z, b[3], z0, z1) : piece(b[0], a, b[2], z, z0, z1)); let c = lo;
      cuts.forEach((o) => { const a = Math.max(lo, o.a), z = Math.min(hi, o.z); if (a > c + 1e-3) put(c, a, 0, FULL); if (o.sill > 0.05) put(a, z, 0, o.sill); if (o.head < FULL - 0.01) put(a, z, o.head, FULL); c = Math.max(c, z); }); if (c < hi - 1e-3) put(c, hi, 0, FULL);
    });
    floors(); OPEN.forEach((o) => place(o.ox, o.oy, 0, o.deg, () => (o.glazed ? inRoom(o.room, () => windowAt3(o, H)) : doorAt(o, H))));
    ROOMS.forEach((r) => { if (r.type === 'balcony' && r.open) inRoom(r, () => railings(r)); });
    ROOMS.forEach((r) => inRoom(r, () => { if (WET[r.type] && G.styled) tiles(r, H); else skirting(r); }));
    inLayer('ceil', () => { if (H >= FULL) ROOMS.forEach((r) => inRoom(r, () => r.rects.forEach((q) => { box(q[0] - 0.02, q[1] - 0.02, q[2] + 0.02, q[3] + 0.02, FULL, FULL + 0.06, S('ceiling'), { free: true }); if (r.ceil < FULL - 0.01) box(q[0], q[1], q[2], q[3], r.ceil, FULL - 0.002, S('ceiling'), { free: true, skip: 't' }); }))); });
  }
  const bareEdges = (r) => { const res = []; r.rects.forEach((q) => [['x', q[0], q[2], q[1], 1], ['x', q[0], q[2], q[3], -1], ['y', q[1], q[3], q[0], 1], ['y', q[1], q[3], q[2], -1]].forEach((e) => { const X = e[0] === 'x', back = e[3] - e[4] * 0.03; let free = [[e[1], e[2]]]; WALLS.forEach((w) => { const b = w.b, lo = X ? b[1] : b[0], hi = X ? b[3] : b[2]; if (back > lo - 0.06 && back < hi + 0.06) free = cutOut(free, (X ? b[0] : b[1]) - 0.01, (X ? b[2] : b[3]) + 0.01); }); free.forEach((s) => { if (s[1] - s[0] > 0.15) res.push([e[0], s[0], s[1], e[3], e[4]]); }); })); return res; }; // edges of a room with no wall behind: where an open balcony needs a railing
  function railings(r) {
    bareEdges(r).forEach((k) => { const d0 = k[3] + (k[4] > 0 ? 0.02 : -0.07), d1 = d0 + 0.05, q = (a, b, e0, e1, z0, z1, s, o) => (k[0] === 'x' ? box(a, e0, b, e1, z0, z1, S(s), o) : box(e0, a, e1, b, z0, z1, S(s), o)); foot.apply(null, k[0] === 'x' ? [k[1], d0, k[2], d1, 0, 1.1] : [d0, k[1], d1, k[2], 0, 1.1]); q(k[1], k[2], d0, d1, 1.05, 1.10, 'frame', { free: true, r: 0.006 }); q(k[1], k[2], (d0 + d1) / 2 - 0.006, (d0 + d1) / 2 + 0.006, 0.06, 1.05, 'glass', { free: true }); const n = Math.max(1, Math.round((k[2] - k[1]) / 1.1)); for (let i = 0; i <= n; i++) { const u = clamp(mix(k[1], k[2], i / n), k[1] + 0.02, k[2] - 0.02); q(u - 0.02, u + 0.02, d0, d1, 0, 1.05, 'frame', { free: true, d: 10 }); } });
  }
  function floors() {
    const sheet = (r, q) => inRoom(r, () => top(q[0], q[1], q[2], q[3], 0, S(G.styled ? r.floor || KIND[roomType(r, G.plan)][0] : KIND[roomType(r, G.plan)][1])));
    ROOMS.forEach((r) => r.rects.forEach((q) => sheet(r, q)));
    OPEN.forEach((o) => { if (o.glazed && o.type !== 'balcony') return; const r = o.rooms.filter(Boolean).sort((a, b) => (WET[a.type] ? 1 : 0) - (WET[b.type] ? 1 : 0) || b.size - a.size)[0]; if (r) sheet(r, o.b); }); // the strip under a door belongs to the larger dry room
  }
  function skirting(r) {
    outline(r, (o) => o.sill < 0.1).forEach((k) => { const a = Math.min(k[3], k[3] + k[4] * 0.013), b = Math.max(k[3], k[3] + k[4] * 0.013), o = { free: true, d: 16 }; if (k[0] === 'x') box(k[1], a, k[2], b, 0, 0.08, S('skirt'), o); else box(a, k[1], b, k[2], 0, 0.08, S('skirt'), o); });
  }
  function tiles(r, H) { // wall tile up to the ceiling of a wet room; the longest side takes the accent tile
    const h = Math.min(H, r.ceil, r.tile || 9), t = 0.012, L = outline(r, (o) => true), most = L.slice().sort((a, b) => (b[2] - b[1]) - (a[2] - a[1]))[0], cap = { t: S('capP') };
    const put = (k, z0, z1, s) => { const a = Math.min(k[3], k[3] + k[4] * t), b = Math.max(k[3], k[3] + k[4] * t); if (z1 - z0 < 0.02) return; if (k[0] === 'x') box(k[1], a, k[2], b, z0, z1, S(s), { free: true, f: cap }); else box(a, k[1], b, k[2], z0, z1, S(s), { free: true, f: cap }); };
    L.forEach((k) => put(k, 0, h, k === most ? (r.type === 'bath' ? 'tileS' : 'tileB') : 'tileW'));
    OPEN.filter((o) => o.rooms.indexOf(r) >= 0).forEach((o) => { const line = o.X ? (o.cy < (r.main[1] + r.main[3]) / 2 ? o.b[3] : o.b[1]) : (o.cx < (r.main[0] + r.main[2]) / 2 ? o.b[2] : o.b[0]), k = [o.X ? 'x' : 'y', o.a, o.z, line, (o.X ? o.cy : o.cx) < line ? 1 : -1]; if (o.head < h) put(k, o.head + 0.06, h, 'tileW'); if (o.sill > 0.1) put(k, 0, Math.min(h, o.sill), 'tileW'); });
  }

  // a window or a balcony door seen from the room: local x along the wall, y = 0 the inner face, y = t the street
  const frameAt = (o) => clamp(o.t * 0.52, 0.05, 0.27); // where the glazing stands in the depth of the wall
  function windowAt3(o, H) {
    const w = o.w / 2, y0 = frameAt(o), y1 = y0 + 0.075, s = o.sill, h = o.head, t = Math.min(H, h), fr = S('frame'), cut = H < h ? { t: S('capS') } : null, bar = (a, b, z0, z1) => { if (Math.min(z1, H) - z0 > 0.004) box(a, y0, b, y1, z0, Math.min(z1, H), fr, { free: true, r: 0.004, d: 12, f: z1 > H ? cut : null }); };
    const M = o.mullions.map((k) => (k <= 1 ? -w + k * o.w : k)), all = [-w + 0.03].concat(M, [w - 0.03]), trans = o.transom === undefined ? (o.type === 'window' && h - s > 1.7 ? s + 0.5 : 0) : o.transom;
    solid(-w, y0 - 0.02, o.type === 'balcony' ? (M.length ? M[M.length - 1] : -w + 0.02) : w, y1 + 0.02, 0, 1.4); /* the last leaf of a balcony door lets a walker through */ all.forEach((m) => bar(m - 0.03, m + 0.03, s, h)); bar(-w, w, s, s + 0.06); if (H > h) bar(-w, w, h - 0.06, h); if (trans && H > trans) bar(-w, w, trans, trans + 0.06);
    if (o.type === 'balcony' && M.length) { const m = M[M.length - 1]; box(m + 0.03, y0 + 0.02, w - 0.06, y1 - 0.02, s + 0.06, Math.min(H, s + 0.42), S('whiteS'), { free: true }); }
    box(-w + 0.02, (y0 + y1) / 2 - 0.005, w - 0.02, (y0 + y1) / 2 + 0.005, s + 0.04, t, S('glass'), { free: true, skip: 'tb' });
    if (s > 0.1) { box(-w, y1, w, o.t + 0.03, s, s + 0.008, S('frame'), { free: true }); if (o.board !== false) box(-w - 0.03, -0.035, w + 0.03, y0, s, s + 0.028, S('sill'), { free: true, r: 0.008, seg: 2 }); }
    if (H > h) { const c = M.length ? M[M.length - 1] : w - 0.09; rb(c + 0.045, y0 - 0.022, c + 0.066, y0 - 0.002, s + Math.min(0.85, (h - s) * 0.5), s + Math.min(0.85, (h - s) * 0.5) + 0.13, S('steel'), 0.006, { free: true }); if (o.lock) { rb(c - 0.026, y0 - 0.034, c + 0.026, y0, s + 0.55, s + 0.63, S('whiteS'), 0.008, { seg: 2, free: true }); rb(c - 0.008, y0 - 0.045, c + 0.008, y0 - 0.034, s + 0.58, s + 0.6, S('red'), 0.003, { free: true }); } } // lock: a key lock for windows by desks and in nurseries
    if (o.heat !== false && s > 0.42 && G.styled) { const a = Math.min(w - 0.08, 0.75), z1 = Math.min(s - 0.10, 0.66); rb(-a, -0.095, a, -0.025, 0.10, z1, S('whiteS'), 0.012, { seg: 2, free: true }); for (let i = 0; i < Math.round(a * 2 / 0.05); i++) box(-a + 0.02 + i * 0.05, -0.0985, -a + 0.05 + i * 0.05, -0.095, 0.14, z1 - 0.04, S('white'), { free: true, skip: 'sbtwe', d: 10 }); }
  }
  function curtains(H) { // all states live in the model; the page shows one layer at a time
    GLAZED.forEach((o, i) => {
      const kind = o.curtain || (o.street && o.room && !WET[o.room.type] && o.room.type !== 'balcony' ? 'drape' : 'none'); if (kind === 'none' || !o.room) return;
      const f = S(o.cloth || KIND[roomType(o.room, G.plan)][2]), w = o.w / 2, t = Math.min(H, FULL - 0.08), side = Math.min(0.46, Math.max(0.28, o.w * 0.15)), over = Math.min(0.16, o.reach === undefined ? 0.16 : o.reach);
      inRoom(o.room, () => place(o.ox, o.oy, 0, o.deg, () => {
        if (kind === 'blind') { const y = frameAt(o), p = [-w].concat(o.mullions.map((k) => (k <= 1 ? -w + k * o.w : k)), [w]); for (let k = 0; k < p.length - 1; k++) { const a = p[k] + 0.006, b = p[k + 1] - 0.006; romanBlind(a, b, y - 0.030, o.sill + 0.034, Math.min(H, o.head - 0.03), f, 0.27, 0.020, 'closed'); if (H > o.head) { romanBlind(a, b, y - 0.018, o.head - 0.34, o.head - 0.03, f, 0.062, 0.045, 'open'); box(a, y - 0.05, b, y - 0.014, o.head - 0.03, o.head - 0.002, S('frame'), { free: true }); } } return; }
        const A = -w - over, B = w + over, z0 = o.heat !== false && o.sill > 0.42 && o.drop ? o.drop : 0.015, dn = (a, b, y, s, wave, amp, ph, lay) => drape('x', a, b, y, z0, t, s, wave, amp, ph, lay);
        dn(A, 0.05, -0.150, f, 0.17, 0.034, i, 'closed'); dn(-0.05, B, -0.162, f, 0.17, 0.034, i + 2, 'closed'); dn(A + 0.03, B - 0.03, -0.115, S('sheer'), 0.115, 0.010, i, 'open'); dn(A, A + side, -0.162, f, 0.078, 0.030, i, 'open'); dn(B - side, B, -0.162, f, 0.078, 0.030, i + 2, 'open');
        if (H >= FULL) box(A - 0.05, -0.20, B + 0.05, -0.10, FULL - 0.075, FULL - 0.045, S('frame'), { free: true });
      }));
    });
  }
  function romanBlind(a, b, off, z0, z1, s, fold, amp, layer) { // soft horizontal folds inside the window reveal
    if (z1 - z0 <= 0.02) return; const n = Math.max(1, Math.round((z1 - z0) / fold)), vs = steps(n * 6), tile = TYPES[s.t].tile;
    patch([0, 1], vs, b - a, (z1 - z0) * 1.1, (u, v) => { const f = v >= 1 ? 1 : (v * n) % 1; return [mix(a, b, u), off - amp * Math.sin(Math.PI * Math.pow(f, 0.55)), mix(z0, z1, v)]; }, () => [0, -1, 0.01], s, { hint: true, layer, d: 34, uv: (u, v) => [u * (b - a) / tile[0], v * (z1 - z0) / tile[1]] });
  }

  // Doors. `hinge`: 'a' (the end with the smaller coordinate) or 'z'; `swing`: the side n, e, s, w the leaf opens to; `open`: degrees, 90 by default; `leaf`: 'slide' or 'none'
  function doorAt(o, H) {
    const w = o.w / 2, t = o.t, h = o.head, r = o.rooms.filter(Boolean).sort((a, b) => a.size - b.size)[0];
    inRoom(o.room, () => {
      if (o.type === 'arch') return; const D = S(o.type === 'entry' ? 'ink' : 'door'), q = (a, b, z0, z1) => { if (Math.min(z1, H) - z0 > 0.004) box(a, -0.012, b, t + 0.012, z0, Math.min(z1, H), D, { r: 0.003, free: true, d: 14, f: z1 >= H ? { t: S('capP') } : null }); };
      q(-w - 0.06, -w + 0.012, 0, h); q(w - 0.012, w + 0.06, 0, h); if (H > h) q(-w - 0.06, w + 0.06, h - 0.012, h + 0.06);
      if (o.type !== 'entry') return; solid(-w, t * 0.3, w, t * 0.7, 0, 2); rb(-w + 0.012, t * 0.5 - 0.035, w - 0.012, t * 0.5 + 0.035, 0, tallTo(h - 0.01), S('doorWood'), 0.004, { free: true, grain: 2, f: H < 2 ? { t: S('capS') } : null });
      const k = o.hinge === 'z' ? -1 : 1, y = t * 0.5 - 0.035, x = -k * (w - 0.12); tube([[x, y, 1.0], [x, y - 0.05, 1.0], [x + k * 0.12, y - 0.05, 1.0]], 0.010, S('steelD')); rb(x - 0.03, y - 0.008, x + 0.03, y + 0.002, 0.92, 1.12, S('steelD'), 0.004, { free: true });
    });
    if (o.type !== 'door' || o.leaf === 'none') return; const X = G.X; G.X = null; // the leaf is set in plan coordinates
    const side = o.swing || (o.X ? (o.rooms[0] && r === o.rooms[0] ? 'n' : 's') : (r === o.rooms[0] ? 'w' : 'e')), v = VEC[side], room = roomAt(o.cx + v[0] * (t / 2 + 0.2), o.cy + v[1] * (t / 2 + 0.2), 0.06) || o.room, hz = o.hinge === 'z', L = o.w - 0.02, z1 = tallTo(h - 0.02), cap = H < 2 ? { t: S('capP') } : null;
    const fx = o.X ? (hz ? o.z : o.a) : (v[0] > 0 ? o.b[2] : o.b[0]), fy = o.X ? (v[1] > 0 ? o.b[3] : o.b[1]) : (hz ? o.z : o.a), along = o.X ? [hz ? -1 : 1, 0] : [0, hz ? -1 : 1];
    inRoom(room, () => {
      if (o.leaf === 'slide') { const back = [-along[0], -along[1]], sx = fx + v[0] * 0.035, sy = fy + v[1] * 0.035, a = Math.atan2(back[1], back[0]) * 180 / Math.PI; place(sx, sy, 0, a, () => { foot(0, -0.02, L + 0.04, 0.02, 0, 2); rb(0.0, -0.018, L + 0.04, 0.018, 0.008, z1, S(G.kin === 'light' ? 'white' : 'walnut'), 0.004, { free: true, grain: 2, f: cap }); [-1, 1].forEach((k) => tube([[0.07, k * 0.04, 0.88], [0.07, k * 0.04, 1.14]], 0.007, S('brass'))); if (H > h + 0.1) box(-L, -0.03, L + 0.04, 0.03, h + 0.07, h + 0.12, S('ink'), { free: true, d: 12 }); }); return; }
      const a = (o.open === undefined ? 90 : o.open) * Math.PI / 180, dx = along[0] * Math.cos(a) + v[0] * Math.sin(a), dy = along[1] * Math.cos(a) + v[1] * Math.sin(a), sgn = along[0] * v[1] - along[1] * v[0] > 0 ? 1 : -1;
      place(fx + along[0] * 0.012, fy + along[1] * 0.012, 0, Math.atan2(dy, dx) * 180 / Math.PI, () => { const y0 = sgn > 0 ? -0.04 : 0, y1 = y0 + 0.04; foot(0, y0, L, y1, 0, 2); rb(0, y0, L, y1, 0.008, z1, S('door'), 0.003, { free: true, f: cap }); [[y0, -1], [y1, 1]].forEach((k) => { if (H < 1.05) return; tube([[L - 0.06, k[0], 1.0], [L - 0.06, k[0] + k[1] * 0.045, 1.0]], 0.009, S('brass')); tube([[L - 0.06, k[0] + k[1] * 0.045, 1.0], [L - 0.17, k[0] + k[1] * 0.045, 1.0]], 0.008, S('brass')); }); });
    });
    G.X = X;
  }

  // ---------- the whole model for one wall height, design and layout ----------
  function buildModel(H, styled, look, plan) {
    G = newModel(H, styled, look, plan); shell(H); G.mute = true;
    const items = itemsOf(G.plan), lit = {}; items.forEach((q) => { const r = drawItem(q, H); if (r && LAMPS[q[0]]) lit[r.id] = 1; });
    ROOMS.forEach((r) => { if (r.spots !== false && !(r.spots === undefined && lit[r.id] && !r.dark)) inRoom(r, () => ceilingSpots(r, H)); });
    curtains(H); G.mute = false;
    if (styled && H < FULL) patch(steps(1), steps(1), WIDE * 2.4, WIDE * 2, (u, v) => [mix(MIDX - WIDE * 1.2, MIDX + WIDE * 1.2, u), mix(MIDY - WIDE, MIDY + WIDE, v), -0.205], () => [0, 0, 1], S('ground'), { d: 9, layer: 'ground', uv: (u, v) => [u, v] });
    packAtlas(); return G;
  }
