  // ---------- small parts and single pieces of furniture, each drawn in the frame of the caller: the piece looks along local -y ----------
  function legs(x0, y0, x1, y1, h, r, s, splay) {
    const k = splay || 0;
    [[x0, y0, -1, -1], [x1, y0, 1, -1], [x0, y1, -1, 1], [x1, y1, 1, 1]].forEach((p) => tube([[p[0], p[1], h], [p[0] + p[2] * k, p[1] + p[3] * k, 0]], r, s, { r2: r * 0.65, d: 20 }));
  }
  function chairDine(x, y, deg) { // the sitter looks along -y of the local frame
    foot(x - 0.21, y - 0.21, x + 0.21, y + 0.21, 0, 0.9);
    place(x, y, 0, deg, () => {
      legs(-0.16, -0.15, 0.16, 0.16, 0.43, 0.017, S('oak'), 0.045);
      box(-0.23, -0.21, 0.23, 0.21, 0.42, 0.49, S('chairDine'), { r: 0.028, seg: 2, div: [3, 3, 1], bend: (a, b, c) => [a, b, c + 0.22 * a * a * (c > 0.45 ? 1 : 0.4)] });
      box(-0.23, 0.17, 0.23, 0.215, 0.53, 0.84, S('chairDine'), { r: 0.02, seg: 2, div: [6, 1, 2], bend: (a, b, c) => [a * (1 - 0.12 * (c - 0.53)), b - 1.5 * a * a + 0.16 * (c - 0.5), c] });
      [-0.13, 0.13].forEach((q) => tube([[q, 0.13, 0.44], [q, 0.185, 0.60]], 0.011, S('oak')));
    });
  }
  function chairOffice(x, y, deg, fab) {
    foot(x - 0.21, y - 0.21, x + 0.21, y + 0.21, 0, 0.9);
    place(x, y, 0, deg, () => {
      for (let i = 0; i < 5; i++) { const a = i * Math.PI * 0.4 + 0.3, c = Math.cos(a), q = Math.sin(a); tube([[0, 0, 0.10], [c * 0.27, q * 0.27, 0.065]], 0.018, S('steelD'), { r2: 0.012 }); ball(c * 0.27, q * 0.27, 0.03, 0.028, S('ink'), { n: 5, seg: 8 }); }
      cyl(0, 0, 0.022, 0.022, 0.08, 0.42, S('steelD'), { open: true, seg: 10 });
      box(-0.24, -0.23, 0.24, 0.22, 0.42, 0.51, S(fab), { r: 0.04, seg: 2, div: [3, 3, 1], bend: (a, b, c) => [a, b, c + (c > 0.46 ? 0.25 * a * a : 0)] });
      box(-0.22, 0.20, 0.22, 0.265, 0.56, 1.02, S(fab), { r: 0.03, seg: 2, div: [6, 1, 4], bend: (a, b, c) => [a * (1 - 0.5 * Math.pow(Math.max(0, c - 0.8), 2) * 4), b - 0.9 * a * a + 0.10 * (c - 0.56) - 0.35 * Math.pow(c - 0.74, 2), c] });
      tube([[0, 0.12, 0.42], [0, 0.27, 0.46], [0, 0.265, 0.66]], 0.016, S('steelD'));
      [-0.27, 0.27].forEach((q) => { tube([[q * 0.8, 0.05, 0.44], [q, 0.06, 0.50], [q, 0.03, 0.64]], 0.011, S('steelD')); rb(q - 0.03, -0.12, q + 0.03, 0.12, 0.635, 0.66, S('ink'), 0.01); });
    });
  }
  function fronts(x0, y0, x1, y1, z0, z1, side, n, s, handle) {
    const alongX = side === 'n' || side === 's', a0 = alongX ? x0 : y0, a1 = alongX ? x1 : y1, w = (a1 - a0) / n, g = 0.0018, t = 0.02;
    const at = side === 'n' ? y0 : side === 's' ? y1 : side === 'w' ? x0 : x1, out = side === 'n' || side === 'w' ? -1 : 1;
    for (let i = 0; i < n; i++) {
      const p = a0 + i * w + g, q = a0 + (i + 1) * w - g, d0 = Math.min(at, at + out * t), d1 = Math.max(at, at + out * t);
      if (alongX) rb(p, d0, q, d1, z0 + g, z1 - g, s, 0.003, { free: true }); else rb(d0, p, d1, q, z0 + g, z1 - g, s, 0.003, { free: true });
      if (!handle) continue;
      const o = at + out * (t + 0.022), v = handle === 'v', hx = i % 2 ? p + 0.035 : q - 0.035, mid = (p + q) / 2, hl = Math.min(0.11, w * 0.3), zc = handle === 'v' ? clamp((z0 + z1) / 2, z0 + 0.12, 1.05) : z1 - 0.05;
      const pt = (e, k) => (alongX ? [e, o, k] : [o, e, k]), ends = v ? [pt(hx, zc - 0.09), pt(hx, zc + 0.09)] : [pt(mid - hl, zc), pt(mid + hl, zc)];
      tube(ends, 0.0055, S('brass'), { seg: 6 });
      ends.forEach((e, k) => { const f = v ? (k ? -0.012 : 0.012) : 0, h = v ? 0 : (k ? -0.012 : 0.012), b = alongX ? [e[0] + h, at + out * t, e[2] + f] : [at + out * t, e[1] + h, e[2] + f], c = alongX ? [e[0] + h, e[1], e[2] + f] : [e[0], e[1] + h, e[2] + f]; tube([b, c], 0.004, S('brass'), { seg: 6 }); });
    }
  }
  function cabinet(x0, y0, x1, y1, z0, z1, side, n, s, handle, body, inner) { // inner: lower carcass top, to leave room for a basin // carcass plus doors that stay inside the given footprint
    const t = 0.02, b = [x0, y0, x1, y1]; if (side === 'n') b[1] += t; if (side === 's') b[3] -= t; if (side === 'w') b[0] += t; if (side === 'e') b[2] -= t;
    foot(x0, y0, x1, y1, z0, z1);
    box(b[0], b[1], b[2], b[3], z0, inner || z1, S(body || 'white'), z1 >= G.H - 0.001 ? { f: { t: S('capP') } } : {});
    fronts(b[0], b[1], b[2], b[3], z0 + (z0 < 0.02 ? 0.06 : 0), z1, side, n, s, handle);
  }
  function pot(x, y, s, name) { lathe(x, y, [[[0.09 * s, 0], [0.105 * s, 0.02 * s], [0.135 * s, 0.24 * s], [0.14 * s, 0.26 * s]], [[0.14 * s, 0.26 * s], [0.125 * s, 0.26 * s]], [[0.125 * s, 0.26 * s], [0.12 * s, 0.22 * s]], [[0.12 * s, 0.22 * s], [0, 0.23 * s]]], S(name || 'pot')); lathe(x, y, [[[0.121 * s, 0.232 * s], [0, 0.237 * s]]], S('soil')); }
  const reach = (x, y) => { let p = [x, y]; if (G.X) { V.set(x, 0, y).applyMatrix4(G.X); p = [V.x, V.z]; } const r = ROOMS[G.room - 1]; return !r || r.rects.some((q) => p[0] > q[0] + 0.01 && p[0] < q[2] - 0.01 && p[1] > q[1] + 0.01 && p[1] < q[3] - 0.01); }; // is this point of the current frame still inside the room
  function plant(x, y, z, s, kind, seed) { // leaves that would grow through a wall are left out
    const r = rng(seed || Math.round(x * 97 + y * 31)); if (z < 0.01) foot(x - 0.1 * s, y - 0.1 * s, x + 0.1 * s, y + 0.1 * s, 0, 0.6);
    place(x, y, z, 0, () => {
      pot(0, 0, s, kind === 'tall' ? 'cream' : kind === 'small' ? 'terra' : 'pot');
      const z0 = 0.22 * s;
      if (kind === 'tall') for (let i = 0; i < 15; i++) { const a = r() * 6.28, q = Math.sqrt(r()) * 0.07 * s; leaf(Math.cos(a) * q, Math.sin(a) * q, z0, a, (0.45 + r() * 0.42) * s, 0.055 * s, 1.52 - q * 1.6 - r() * 0.12, 0.12 - r() * 0.2, S(i % 3 ? 'leaf' : 'leaf2')); }
      else if (kind === 'monstera') for (let i = 0; i < 26; i++) {
        const a = i * 2.4 + r() * 0.5, up = 0.34 + r() * 0.62, q = 0.10 + (1.05 - up) * 0.34, e = [Math.cos(a) * q * s, Math.sin(a) * q * s, z0 + up * 0.84 * s], n = 0.24 * s; if (!reach(e[0] + Math.cos(a) * n, e[1] + Math.sin(a) * n)) continue;
        tube([[Math.cos(a) * 0.03 * s, Math.sin(a) * 0.03 * s, z0], [e[0] * 0.45, e[1] * 0.45, z0 + (e[2] - z0) * 0.65], e], 0.006 * s, S('leaf2'), { seg: 5, k: 3, d: 10 }); leafSplit(e[0], e[1], e[2], a, (0.25 + r() * 0.08) * s, (0.24 + r() * 0.06) * s, 0.35, 1.3, S(i % 4 ? 'leaf' : 'leaf2'));
      } else if (kind === 'bird') for (let i = 0; i < 15; i++) { // tall paddles on upright stems
        const a = i * 2.4, up = 0.62 + r() * 0.62, q = 0.05 + r() * 0.12, e = [Math.cos(a) * q * s, Math.sin(a) * q * s, z0 + up * s], n = 0.26 * s; if (!reach(e[0] + Math.cos(a) * n, e[1] + Math.sin(a) * n)) continue;
        tube([[Math.cos(a) * 0.03 * s, Math.sin(a) * 0.03 * s, z0], [e[0] * 0.5, e[1] * 0.5, z0 + (e[2] - z0) * 0.6], e], 0.009 * s, S('leaf2'), { seg: 6, k: 3, d: 10 }); leaf(e[0], e[1], e[2], a, (0.46 + r() * 0.16) * s, (0.17 + r() * 0.05) * s, 1.25, 1.15 + r() * 0.5, S(i % 4 ? 'leaf' : 'leaf2'), true);
      } else if (kind === 'big') for (let i = 0; i < 26; i++) { // split-leaf look: long stems, wide blades
        const a = i * 2.4 + r() * 0.5, up = 0.5 + r() * 0.42, q = 0.10 + (1 - up) * 0.34, e = [Math.cos(a) * q * s, Math.sin(a) * q * s, z0 + up * 0.92 * s];
        if (!reach(e[0] + Math.cos(a) * 0.27 * s, e[1] + Math.sin(a) * 0.27 * s)) continue;
        tube([[Math.cos(a) * 0.03 * s, Math.sin(a) * 0.03 * s, z0], [e[0] * 0.45, e[1] * 0.45, z0 + (e[2] - z0) * 0.65], e], 0.006 * s, S('leaf2'), { seg: 5, k: 3, d: 10 });
        leaf(e[0], e[1], e[2], a, (0.26 + r() * 0.1) * s, (0.20 + r() * 0.06) * s, 0.25, 1.1, S(i % 3 ? 'leaf' : 'leaf2'), true);
      } else { // small tree or bushy herb
        const small = kind === 'small', h = small ? 0.12 * s : 0.52 * s, tips = [];
        if (!small) { tube([[0, 0, z0], [0.02 * s, -0.01 * s, z0 + h * 0.5], [-0.01 * s, 0.01 * s, z0 + h]], 0.013 * s, S('bark'), { r2: 0.009 * s }); for (let i = 0; i < 7; i++) { const a = i * 2.4, q = (0.12 + r() * 0.1) * s, e = [Math.cos(a) * q, Math.sin(a) * q, z0 + h * (0.75 + r() * 0.85)]; tube([[0, 0, z0 + h * (0.6 + r() * 0.35)], [e[0] * 0.6, e[1] * 0.6, e[2] - 0.05 * s], e], 0.005 * s, S('bark'), { seg: 5, k: 2, d: 10 }); tips.push(e); } tips.push([0, 0, z0 + h * 1.55]); } else tips.push([0, 0, z0 + 0.02 * s]);
        tips.forEach((e) => { const n = small ? 22 : 13; for (let k = 0; k < n; k++) { const a = r() * 6.28, q = r() * (small ? 0.05 : 0.09) * s; leaf(e[0] + Math.cos(a) * q, e[1] + Math.sin(a) * q, e[2] + (r() - 0.35) * 0.14 * s, a, (small ? 0.20 : 0.13) * s * (0.8 + r() * 0.5), (small ? 0.055 : 0.052) * s, 0.9 - r() * 0.9, 1.2, S(k % 4 === 0 ? 'leaf2' : 'leaf')); } });
      }
    });
  }
  function books(a, b, fixed, z, seed, o) { // a row of standing books from a to b along x; `fixed` is the wall-side y
    const r = rng(seed), names = ['terra', 'blue', 'cream', 'sage', 'ink', 'mustard', 'cream', 'whiteS']; let x = a; o = o || {};
    while (x < b - 0.03) { const w = 0.016 + r() * 0.028, h = (0.17 + r() * 0.09) * (o.k || 1); if (z + h > G.H) return; if (r() > (o.gap === undefined ? 0.06 : o.gap)) box(x, fixed, x + w, fixed + 0.13 + r() * 0.05, z, z + h, S(names[Math.floor(r() * 8)]), { skip: o.skip || 'n', d: 14 }); x += w + 0.002; }
  }
  function duvet(W, L, z, drop, s, seed, both) { // cloth over a mattress: width along local x, foot at y = 0
    const half = W / 2, r = 0.05, arc = r * Math.PI / 2, total = W - 2 * r + 2 * arc + 2 * drop, ph = seed || 0, tile = TYPES[s.t].tile;
    patch(steps(38), steps(18), total, L, (u, v) => {
      const t = (u - 0.5) * total, m = Math.abs(t), sg = t < 0 ? -1 : 1, y = v * L; let x, h, side = 0;
      if (m <= half - r) { x = m; h = z; } else if (m <= half - r + arc) { const a = (m - half + r) / r; x = half - r + r * Math.sin(a); h = z - r + r * Math.cos(a); } else { side = m - half + r - arc; x = half; h = z - r - side; }
      const e = Math.min(1, y / 0.04, both ? (L - y) / 0.03 : 1), soft = 0.007 * Math.sin(y * 9 + t * 3 + ph) * Math.sin(t * 7 + 1 + ph) + 0.003 * Math.sin(y * 21 + ph * 2 + t * 5);
      return [sg * (x + (side > 0 ? 0.012 + 0.016 * Math.sin(y * 16 + ph) * Math.min(1, side * 8) : 0)), y, h + (side > 0 ? 0 : soft) - 0.05 * (1 - e) * (1 - e)];
    }, (u) => { const t = (u - 0.5) * total; return Math.abs(t) > half - r + arc ? [t < 0 ? -1 : 1, 0, 0.05] : [0, 0, 1]; }, s, { hint: true, uv: (u, v) => [u * total / tile[0], v * L / tile[1]] });
  }
  function basin(x0, y0, x1, y1, z, depth, s, p) { // smooth hollow of a sink or a tub
    const g = steps(12).map((t) => 0.5 - 0.5 * Math.cos(t * Math.PI));
    patch(g, g, x1 - x0, y1 - y0, (u, v) => { const a = u * 2 - 1, b = v * 2 - 1; return [mix(x0, x1, u), mix(y0, y1, v), z - depth * Math.pow(Math.max(0, (1 - Math.pow(a, 6)) * (1 - Math.pow(b, 6))), p || 0.5)]; }, () => [0, 0, 1], s, { hint: true, d: 40 });
  }
  function rim(x0, y0, x1, y1, i0, j0, i1, j1, z0, z1, s) { // slab with a rectangular hole
    box(x0, y0, x1, j0, z0, z1, s, { free: true }); box(x0, j1, x1, y1, z0, z1, s, { free: true }); box(x0, j0, i0, j1, z0, z1, s, { free: true }); box(i1, j0, x1, j1, z0, z1, s, { free: true });
  }
  function faucet(x, y, z, dx, dy, k, s) { k = k || 1; tube([[x, y, z], [x, y, z + 0.17 * k], [x + dx * 0.05 * k, y + dy * 0.05 * k, z + 0.245 * k], [x + dx * 0.13 * k, y + dy * 0.13 * k, z + 0.235 * k], [x + dx * 0.15 * k, y + dy * 0.15 * k, z + 0.17 * k]], 0.011, S(s || 'chrome'), { k: 6, d: 30 }); cyl(x, y, 0.022, 0.022, z, z + 0.02, S(s || 'chrome'), { free: true }); tube([[x + 0.02, y, z + 0.06], [x + 0.075, y, z + 0.075]], 0.006, S(s || 'chrome')); }
  function toilet(x, y, deg) { // back to the wall at local +y
    place(x, y, 0, deg, () => {
      box(-0.18, -0.30, 0.18, 0.16, 0.10, 0.40, S('ceramic'), { r: 0.10, seg: 4, div: [2, 2, 1], bend: (a, b, c) => { const k = 0.62 + 0.38 * clamp((c - 0.10) / 0.2, 0, 1); return [a * k, b * (b < 0 ? mix(0.75, 1, k) : 1), c]; } });
      box(-0.185, -0.31, 0.185, 0.14, 0.40, 0.44, S('ceramic'), { r: 0.018, seg: 2, div: [6, 6, 1], bend: (a, b, c) => { const k = b < 0 ? Math.sqrt(Math.max(0.05, 1 - Math.pow(b / 0.335, 4))) : 1; return [a * k, b, c]; } });
      box(-0.20, 0.16, 0.20, 0.27, 0, 0.98, S('tileS'), {}); rb(-0.20, 0.155, 0.20, 0.27, 0.98, 1.0, S('oak'), 0.004); rb(-0.10, 0.148, 0.10, 0.162, 0.80, 0.93, S('whiteS'), 0.004);
    });
  }
  function towel(x, y, z, w, deg, s) { place(x, y, z, deg, () => { tube([[-w / 2 - 0.05, 0, 0], [w / 2 + 0.05, 0, 0]], 0.008, S('brass')); box(-w / 2, -0.022, w / 2, 0.022, -0.52, 0.014, S(s), { r: 0.013, seg: 2, div: [4, 1, 5], bend: (a, b, c) => [a, b + 0.006 * Math.sin(a * 40 + c * 6), c] }); }); }
  function garments(a, b, y0, y1, z1, seed) { // clothes on a rail
    const r = rng(seed), n = ['blue', 'cream', 'fSage', 'ink', 'terra', 'whiteS', 'mustard', 'head']; let x = a;
    while (x < b - 0.05) { const w = 0.035 + r() * 0.025, z0 = z1 - 0.62 - r() * 0.35, s = S(n[Math.floor(r() * 8)]), i = r() * 0.05; const yc = (y0 + i + y1 - 0.03) / 2; if (z0 + 0.1 < G.H) box(x, y0 + i, x + w, y1 - 0.03, z0, Math.min(z1, G.H), s, { r: 0.014, seg: 2, div: [1, 6, 5], free: true, d: 14, bend: (a, b, c) => [a + 0.007 * Math.sin(b * 23 + c * 4 + x * 40) * Math.min(1, (z1 - c) * 3), yc + (b - yc) * (0.34 + 0.66 * Math.sqrt(clamp((z1 - c) / 0.13, 0, 1))), c] }); if (z1 <= G.H) tube([[x + w / 2, yc, z1 - 0.02], [x + w / 2, yc, z1 + 0.05]], 0.003, S('steelD'), { seg: 5 }); x += w + 0.012; }
  }
  function lampMushroom(x, y, z, k, power, base, glow) { // glass cap on a cone
    lathe(x, y, [[[0.075 * k, z], [0.07 * k, z + 0.01], [0.045 * k, z + 0.10 * k], [0.028 * k, z + 0.19 * k]]], S(base || 'ink'));
    lathe(x, y, [[[0.03 * k, z + 0.185 * k], [0.125 * k, z + 0.19 * k], [0.142 * k, z + 0.205 * k], [0.125 * k, z + 0.265 * k], [0.07 * k, z + 0.305 * k], [0, z + 0.315 * k]]], S(glow || 'shade'), { seg: 28 });
    light(x, y, z + 0.235 * k, 0.035 * k, power, 2);
  }
  function lampGlobe(x, y, z, r, power, glow, tint) { ball(x, y, z, r, S(glow || 'shade'), { n: 12, seg: 24 }); light(x, y, z, r * 0.6, power, 2, tint); }
  function lampPaper(x, y, r, z0, z1, power) { // tall ribbed paper lantern
    const q = [], n = 22; for (let i = 0; i <= n * 2; i++) q.push([r * (i % 2 ? 1.035 : 0.985) * (i === 0 || i === n * 2 ? 0.92 : 1), mix(z0, z1, i / n / 2)]);
    lathe(x, y, [q], S('shade'), { raw: true, seg: 28 }); lathe(x, y, [[[r * 0.92, z1], [r * 0.3, z1 + 0.004]]], S('shade')); [0.5, 2.6, 4.7].forEach((a) => tube([[x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8, 0], [x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8, z0 + 0.02]], 0.008, S('ink'), { seg: 6 }));
    foot(x - r, y - r, x + r, y + r, 0, 1); [0.2, 0.5, 0.8].forEach((k) => light(x, y, mix(z0, z1, k), r * 0.5, power / 3, 2));
  }
  function lampPleat(x, y, z, power) { lathe(x, y, [[[0.05, z], [0.055, z + 0.01], [0.055, z + 0.15], [0.045, z + 0.165], [0.012, z + 0.17], [0.012, z + 0.2]]], S('cream'), { flute: [18, 0.035], seg: 54, raw: true }); lathe(x, y, [[[0.115, z + 0.165], [0.06, z + 0.30]]], S('shade'), { flute: [26, 0.04], seg: 104 }); light(x, y, z + 0.235, 0.03, power); }
  function lampDome(x, y, h, r, s, power, k) { // metal dome on a thin pole: floor or table size
    k = k || 0; cyl(x, y, r * 0.62, r * 0.6, k, k + 0.018, S(s), { free: true, seg: 28 }); tube([[x, y, k + 0.01], [x, y, k + h - r * 0.4]], r > 0.15 ? 0.011 : 0.007, S(s), { seg: 8 });
    lathe(x, y, [[[r, k + h - r * 0.62], [r * 0.97, k + h - r * 0.42], [r * 0.72, k + h - r * 0.14], [r * 0.32, k + h - r * 0.01], [0, k + h]]], S(s), { seg: 32 }); lathe(x, y, [[[0, k + h - 0.012], [r * 0.32, k + h - r * 0.04], [r * 0.69, k + h - r * 0.18], [r * 0.94, k + h - r * 0.44], [r * 0.985, k + h - r * 0.62]]], S('shade'), { seg: 32 }); light(x, y, k + h - r * 0.45, r * 0.14, power, 1); if (!k) foot(x - 0.1, y - 0.1, x + 0.1, y + 0.1, 0, 1);
  }
  function chairCane(x, y, deg) { // bent walnut frame with cane seat and back; the sitter looks along local -y
    foot(x - 0.2, y - 0.2, x + 0.2, y + 0.2, 0, 0.9);
    place(x, y, 0, deg, () => {
      const w = S('walnut'), bk = (a) => 0.235 - 0.9 * a * a; [-1, 1].forEach((k) => { tube([[k * 0.20, -0.20, 0], [k * 0.20, -0.19, 0.44]], 0.015, w); tube([[k * 0.19, 0.23, 0], [k * 0.20, 0.19, 0.44], [k * 0.215, bk(0.215), 0.66], [k * 0.205, bk(0.205) + 0.02, 0.80]], 0.015, w); });
      rim(-0.23, -0.225, 0.23, 0.22, -0.185, -0.18, 0.185, 0.175, 0.43, 0.462, w); patch([0, 1], [0, 1], 0.37, 0.355, (u, v) => [mix(-0.185, 0.185, u), mix(-0.18, 0.175, v), 0.452], () => [0, 0, 1], S('cane'), { uv: (u, v) => [u * 0.37 / 0.036, v * 0.355 / 0.036] });
      const arc = (z, dy) => steps(8).map((t) => { const a = mix(-0.205, 0.205, t); return [a, bk(a) + dy, z]; }); tube(arc(0.81, 0.02), 0.017, w, { k: 1 }); tube(arc(0.545, 0), 0.012, w, { k: 1 });
      patch(steps(8), steps(3), 0.41, 0.26, (u, v) => { const a = mix(-0.2, 0.2, u); return [a, bk(a) + 0.02 * v, mix(0.55, 0.805, v)]; }, () => [0, -1, 0], S('cane'), { hint: true, uv: (u, v) => [u * 0.4 / 0.036, v * 0.26 / 0.036] });
    });
  }
  function chairShell(x, y, deg, s) { // moulded seat on thin black legs
    foot(x - 0.2, y - 0.2, x + 0.2, y + 0.2, 0, 0.9);
    place(x, y, 0, deg, () => { legs(-0.13, -0.13, 0.13, 0.13, 0.42, 0.011, S('ink'), 0.07); const line = (v) => (v < 0.45 ? [mix(-0.22, 0.13, v / 0.45), 0.44 - 0.02 * Math.sin(v / 0.45 * Math.PI)] : v < 0.6 ? [0.13 + 0.10 * Math.sin((v - 0.45) / 0.15 * Math.PI / 2), 0.44 + 0.10 * (1 - Math.cos((v - 0.45) / 0.15 * Math.PI / 2))] : [0.23 + 0.05 * (v - 0.6) / 0.4, 0.54 + 0.29 * (v - 0.6) / 0.4]);
      [[0, 1], [0.014, -1]].forEach((q) => patch(steps(10), steps(16), 0.46, 0.8, (u, v) => { const p = line(v), a = (u - 0.5) * 2, w = 0.23 * (v > 0.85 ? Math.sqrt(1 - Math.pow((v - 0.85) / 0.15, 2) * 0.55) : v < 0.1 ? 0.9 + v : 1); return [a * w, p[0] + (v > 0.5 ? -0.05 * a * a : 0) + (v > 0.5 ? q[0] : 0), p[1] + 0.045 * a * a * (v < 0.6 ? 1 : 0.2) - (v < 0.5 ? q[0] : 0)]; }, (u, v) => (v > 0.52 ? [0, -q[1], 0.1] : [0, -0.05 * q[1], q[1]]), s, { hint: true })); });
  }
  function loungeLeather(x, y, deg, s) { // low armchair on a thin steel frame
    foot(x - 0.3, y - 0.3, x + 0.3, y + 0.3, 0, 0.8);
    place(x, y, 0, deg, () => {
      box(-0.30, -0.34, 0.30, 0.24, 0.30, 0.43, s, { r: 0.05, seg: 3, div: [4, 4, 1], bend: (a, b, c) => [a, b, c - 0.10 * (b + 0.34) * 0.5 + (c > 0.38 ? 0.02 * (1 - 9 * a * a) : 0)] });
      tilt(0, 0.24, 0.34, { x: 17 }, () => box(-0.30, -0.07, 0.30, 0.05, 0, 0.46, s, { r: 0.05, seg: 3, div: [4, 1, 3], bend: (a, b, c) => [a, b - (b < 0 ? 0.02 * (1 - 9 * a * a) : 0) - 0.5 * a * a, c] }));
      [-1, 1].forEach((k) => { tube([[k * 0.33, -0.34, 0], [k * 0.32, -0.30, 0.30], [k * 0.32, 0.20, 0.245], [k * 0.33, 0.38, 0]], 0.009, S('ink'), { k: 6 }); tube([[k * 0.32, 0.16, 0.25], [k * 0.325, 0.33, 0.52], [k * 0.31, 0.42, 0.78]], 0.009, S('ink')); }); tube([[-0.32, -0.30, 0.295], [0.32, -0.30, 0.295]], 0.008, S('ink')); tube([[-0.31, 0.42, 0.78], [0.31, 0.42, 0.78]], 0.008, S('ink'));
    });
  }
  function loungeTufted(x, y, deg, s, rocker) { // deep buttoned bucket chair on rockers or on a swivel star
    foot(x - 0.3, y - 0.3, x + 0.3, y + 0.3, 0, 0.9);
    place(x, y, 0, deg, () => {
      const dim = (a, b, pts) => pts.reduce((q, p) => q + Math.exp(-((a - p[0]) * (a - p[0]) + (b - p[1]) * (b - p[1])) / 0.0022), 0), A = [[-0.17, -0.13], [0, -0.13], [0.17, -0.13], [-0.17, 0.07], [0, 0.07], [0.17, 0.07]], B = [[-0.17, 0.16], [0, 0.16], [0.17, 0.16], [-0.12, 0.36], [0.12, 0.36]];
      box(-0.34, -0.34, 0.34, 0.26, 0.29, 0.45, s, { r: 0.07, seg: 3, div: [14, 12, 1], bend: (a, b, c) => [a * (1 - 0.10 * Math.pow(Math.abs(b) / 0.34, 3)), b, c + 0.55 * a * a - 0.12 * (b + 0.3) * 0.6 - (c > 0.4 ? 0.035 * dim(a, b, A) : 0)] });
      tilt(0, 0.24, 0.36, { x: 24 }, () => box(-0.33, -0.09, 0.33, 0.06, 0, 0.56, s, { r: 0.07, seg: 3, div: [14, 1, 12], bend: (a, b, c) => [a * (1 - 0.22 * Math.pow(c / 0.56, 3)), b - 0.75 * a * a + (b < -0.03 ? 0.04 * dim(a, c, B) : 0), c] }));
      if (rocker) { [-1, 1].forEach((k) => { tube([[k * 0.25, -0.42, 0.075], [k * 0.25, -0.2, 0.02], [k * 0.25, 0.08, 0.012], [k * 0.25, 0.36, 0.05], [k * 0.25, 0.52, 0.11]], 0.013, S('walnut'), { k: 5 }); [[-0.24, 0.025], [0.26, 0.04]].forEach((q) => tube([[k * 0.25, q[0], q[1]], [k * 0.16, q[0] * 0.55, 0.32]], 0.007, S('ink'))); tube([[k * 0.25, -0.24, 0.025], [k * 0.12, 0.14, 0.32]], 0.006, S('ink')); }); }
      else { cyl(0, 0, 0.025, 0.025, 0.05, 0.32, S('chrome'), { open: true }); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.6; tube([[0, 0, 0.10], [Math.cos(a) * 0.18, Math.sin(a) * 0.18, 0.055], [Math.cos(a) * 0.33, Math.sin(a) * 0.33, 0.012]], 0.014, S('chrome'), { r2: 0.009 }); } }
    });
  }
  function tableRound(x, y, r, h, s, base) { // base: 'drum' for a low table, 'legs' for the dining one
    foot(x - r * 0.72, y - r * 0.72, x + r * 0.72, y + r * 0.72, 0, h); lathe(x, y, [[[0, h - 0.034], [r - 0.02, h - 0.034], [r - 0.004, h - 0.022], [r, h - 0.012], [r - 0.006, h - 0.002], [r - 0.014, h]]], S(s), { seg: 56, raw: true });
    patch(steps(24), steps(24), r * 2, r * 2, (u, v) => { const a = u * 2 - 1, b = v * 2 - 1, k = (r - 0.013), p = a * Math.sqrt(1 - b * b / 2) * k, q = b * Math.sqrt(1 - a * a / 2) * k; return [x + p, y + q, h]; }, () => [0, 0, 1], S(s), { uv: (u, v, p) => [p[0] / 1.3, p[1] / 0.5], d: 40 }); // flat top with straight grain
    if (base === 'drum') { rb(x - r * 0.62, y - 0.045, x + r * 0.62, y + 0.045, 0, h - 0.03, S(s), 0.006, { free: true }); rb(x - 0.045, y - r * 0.62, x + 0.045, y + r * 0.62, 0, h - 0.03, S(s), 0.006, { free: true }); }
    else { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; tube([[x + Math.cos(a) * r * 0.42, y + Math.sin(a) * r * 0.42, h - 0.03], [x + Math.cos(a) * r * 0.56, y + Math.sin(a) * r * 0.56, 0]], 0.034, S(s), { r2: 0.022, seg: 12 }); } }
  }
  function drumTable(x, y, r, h, s) { const q = [[r * 0.96, 0]], n = 5; for (let i = 0; i < n; i++) { const a = h * i / n, b = h * (i + 1) / n; q.push([r, a + 0.006], [r, b - 0.008], [r * 0.975, b - 0.003]); } lathe(x, y, [q, [[r * 0.975, h - 0.003], [0, h]]], S(s), { raw: true, seg: 40 }); foot(x - r * 0.8, y - r * 0.8, x + r * 0.8, y + r * 0.8, 0, h); }
  function mirrorBlob(cx, cz, a, b, at) { // organic mirror on a wall that looks north
    if (cz + b > G.H) return; const R = (t) => 1 + 0.09 * Math.cos(2 * t + 0.7) + 0.06 * Math.cos(3 * t + 1.2), pt = (t, k) => [cx + Math.cos(t) * a * R(t) * k, cz + Math.sin(t) * b * R(t) * k], us = steps(56), U = (u) => u * 2 * Math.PI;
    patch(us, [0, 1], 2.4, 0.4, (u, v) => { const p = pt(U(u), v); return [p[0], at - 0.022, p[1]]; }, () => [0, -1, 0], S('mirror'), { d: 14 });
    patch(us, [0, 1], 2.6, 0.03, (u, v) => { const p = pt(U(u), 1 + 0.035 * v); return [p[0], at - 0.028, p[1]]; }, () => [0, -1, 0], S('ink'), { d: 14 });
    patch(us, [0, 1], 2.6, 0.03, (u, v) => { const p = pt(U(u), 1.035); return [p[0], at - 0.028 * (1 - v), p[1]]; }, (u) => [Math.cos(U(u)), 0, Math.sin(U(u))], S('ink'), { d: 14 });
  }
  function bookStack(x, y, z, deg, list) { let h = z; list.forEach((q, i) => { tilt(x, y, h, { y: deg + (i % 2 ? 6 : -4) }, () => { rb(-q[1] / 2, -q[1] * 0.37, q[1] / 2, q[1] * 0.37, 0, q[2], S(q[0]), 0.003); }); h += q[2]; }); return h; }
  function bowl(x, y, z, r, s) { lathe(x, y, [[[r * 0.45, z], [r * 0.9, z + r * 0.28], [r, z + r * 0.5]], [[r, z + r * 0.5], [r * 0.93, z + r * 0.5], [r * 0.8, z + r * 0.28], [0, z + r * 0.12]]], S(s), { seg: 28 }); }
  function sprig(x, y, z, seed) { const r = rng(seed); for (let i = 0; i < 5; i++) { const a = i * 1.25 + 0.3, e = [x + Math.cos(a) * (0.09 + r() * 0.07), y + Math.sin(a) * (0.09 + r() * 0.07), z + 0.22 + r() * 0.10]; tube([[x, y, z], [mix(x, e[0], 0.35), mix(y, e[1], 0.35), z + 0.12], e], 0.0025, S('bark'), { seg: 5, k: 3 }); for (let k = 0; k < 6; k++) { const q = 0.4 + k * 0.11; leaf(mix(x, e[0], q), mix(y, e[1], q), mix(z + 0.04, e[2], q), a + (k % 2 ? 1.1 : -1.1), 0.075, 0.034, 0.6, 0.8, S(k % 3 ? 'leaf3' : 'leaf2')); } } }
  function lampDomeHang(x, y, z, r, s, power) { lathe(x, y, [[[r, z - r * 0.5], [r * 0.96, z - r * 0.32], [r * 0.72, z], [r * 0.3, z + r * 0.16], [0.02, z + r * 0.2], [0.018, z + r * 0.5], [0, z + r * 0.52]]], S(s), { seg: 36 }); lathe(x, y, [[[0, z + r * 0.10], [r * 0.3, z + r * 0.09], [r * 0.69, z - 0.02], [r * 0.93, z - r * 0.33], [r * 0.985, z - r * 0.5]]], S('shade'), { seg: 36 }); ball(x, y, z - r * 0.16, 0.035, S('spot'), { n: 6, seg: 10 }); light(x, y, z - r * 0.26, 0.04, power, 1); }
  function laptop(x, y, z, deg) { // the user looks along local -y
    place(x, y, z, deg, () => { rb(-0.16, -0.11, 0.16, 0.11, 0, 0.013, S('steel'), 0.005, { free: true }); box(-0.142, -0.075, 0.142, 0.02, 0.013, 0.0142, S('ink'), { free: true, skip: 'b' }); tilt(0, -0.112, 0.012, { x: -16 }, () => { rb(-0.16, -0.004, 0.16, 0.004, 0, 0.215, S('steel'), 0.003, { free: true }); box(-0.152, 0.004, 0.152, 0.0052, 0.008, 0.207, S('dark'), { free: true, skip: 'n' }); }); });
  }
  function keyboard(x, y, z, deg) { place(x, y, z, deg, () => { rb(-0.18, -0.065, 0.18, 0.065, 0, 0.016, S('whiteS'), 0.004, { free: true }); for (let r = 0; r < 4; r++) for (let c = 0; c < 12; c++) box(-0.172 + c * 0.0288, -0.057 + r * 0.029, -0.172 + c * 0.0288 + 0.025, -0.057 + r * 0.029 + 0.025, 0.016, 0.0185, S('cream'), { free: true, skip: 'nswe', d: 1 }); box(0.235, -0.05, 0.297, 0.055, 0, 0.03, S('ink'), { r: 0.014, seg: 3, free: true }); }); }
  function acOutdoor(x, y) { // looks to -y
    rb(x - 0.45, y - 0.17, x + 0.45, y + 0.17, 0.06, 0.76, S('whiteS'), 0.02, { seg: 2, free: true }); [-0.36, 0.36].forEach((k) => box(x + k - 0.03, y - 0.19, x + k + 0.03, y + 0.19, 0, 0.06, S('ink'), { free: true, d: 12 }));
    tilt(x - 0.12, y - 0.17, 0.41, { x: -90 }, () => { lathe(0, 0, [[[0.285, 0], [0.285, 0.014], [0.262, 0.016], [0.255, 0.004]]], S('steelD'), { seg: 36 }); lathe(0, 0, [[[0.256, 0.004], [0, 0.004]]], S('ink'), { seg: 36 }); [0.07, 0.13, 0.19, 0.24].forEach((r) => lathe(0, 0, [[[r, 0.012], [r + 0.006, 0.014], [r + 0.012, 0.012]]], S('steel'), { seg: 36 })); });
    tube([[x + 0.45, y + 0.08, 0.30], [x + 0.55, y + 0.10, 0.28], [x + 0.62, y + 0.20, 0.42], [x + 0.62, y + 0.27, 0.60]], 0.022, S('whiteS'));
  }
  function coat(y, x1, z1, len, w, s, k) { // hangs on a hook by the wall that looks to -x
    const zt = Math.min(z1, G.H), z0 = z1 - len, o = { r: 0.03, seg: 2, div: [2, 7, 8], free: true, d: 18, f: zt < z1 ? { t: S('capP') } : null };
    box(x1 - 0.115, y - w / 2, x1, y + w / 2, z0, zt, s, Object.assign(o, { bend: (a, b, c) => { const t = clamp((z1 - c) / 0.17, 0, 1), q = 0.22 + 0.78 * Math.sqrt(t), low = clamp((z1 - c) / len, 0, 1), d = (x1 - a) / 0.115; return [x1 - d * 0.115 * (0.55 + 0.45 * t + 0.12 * low) - d * 0.012 * Math.sin((b - y) * 46 + k + c * 3) * low, y + (b - y) * q, c]; } }));
    if (z1 <= G.H) { [-1, 1].forEach((e) => tube([[x1 - 0.06, y + e * w * 0.30, z1 - 0.07], [x1 - 0.085, y + e * w * 0.47, z1 - 0.20], [x1 - 0.095, y + e * w * 0.50, z1 - 0.42], [x1 - 0.10, y + e * w * 0.47, z1 - 0.62]], 0.042, s, { seg: 10, r2: 0.034, k: 5 })); tube([[x1 - 0.03, y, z1 - 0.03], [x1 - 0.045, y, z1 + 0.025]], 0.004, S('ink'), { seg: 5 }); }
  }
  function upperRow(x0, y0, x1, y1, side, n, s, body) { // closed cabinets between the line and the ceiling
    if (G.H < FULL) return; const k = 0.02; cabinet(x0, y0, x1, y1, LINE + 0.004, CEIL, side, n, S(s), null, body || s);
    filler(x0 + (side === 'w' ? k : 0), y0 + (side === 'n' ? k : 0), x1 - (side === 'e' ? k : 0), y1 - (side === 's' ? k : 0), body || s);
  }
  function filler(x0, y0, x1, y1, s) { if (G.H >= FULL) box(x0, y0, x1, y1, CEIL, FULL, S(s), { free: true, d: 10, skip: 'tb' }); }
  function bins(a, b, fix0, fix1, z, h, names, axis) { // a row of storage boxes along x (or y)
    const n = names.length, w = (b - a) / n; names.forEach((c, i) => { const p = a + i * w + 0.012, q = a + (i + 1) * w - 0.012; if (axis === 'y') rb(fix0, p, fix1, q, z, z + h * (i % 2 ? 0.88 : 1), S(c), 0.016, { seg: 2, free: true, d: 14 }); else rb(p, fix0, q, fix1, z, z + h * (i % 2 ? 0.88 : 1), S(c), 0.016, { seg: 2, free: true, d: 14 }); });
  }
  function ladder(x, w, y0, y1, zt, s) { // library ladder hanging on a rail, parked upright; climbs along the wall that looks to -y
    foot(x - w / 2, Math.min(y0, y1) - 0.02, x + w / 2, Math.max(y0, y1) + 0.02, 0, 2); [-1, 1].forEach((k) => { tube([[x + k * w / 2, y0, 0.03], [x + k * w / 2, y1, zt]], 0.016, S(s), { seg: 8 }); tube([[x + k * w / 2, y1, zt - 0.01], [x + k * w / 2, y1 + 0.03, zt + 0.015], [x + k * w / 2, y1 + 0.05, zt - 0.02]], 0.007, S('brass')); ball(x + k * w / 2, y0, 0.03, 0.026, S('ink'), { n: 6, seg: 10 }); });
    for (let z = 0.27; z < zt - 0.1; z += 0.27) { const t = z / zt, y = mix(y0, y1, t); rb(x - w / 2, y - 0.035, x + w / 2, y + 0.035, z, z + 0.022, S(s), 0.004, { free: true, grain: 0 }); }
  }
  function clock(side, c, at, z, s) { if (z + 0.13 > G.H) return; const o = side === 'n' ? -1 : 1; if (side === 'n') { rb(c - 0.12, at - 0.035, c + 0.12, at, z - 0.12, z + 0.12, S(s), 0.03, { seg: 3, free: true }); [[0, 0.075], [0.055, 0.02]].forEach((q) => tube([[c, at - 0.038, z], [c + q[0], at - 0.038, z + q[1]]], 0.003, S('cream'), { seg: 5 })); } else { rb(at, c - 0.13, at + 0.035, c + 0.13, z - 0.11, z + 0.11, S(s), 0.035, { seg: 3, free: true }); tilt(at + 0.034, c, z, { z: -90 }, () => { lathe(0, 0, [[[0.075, 0.002], [0, 0.003]]], S('cream'), { seg: 28 }); }); [[0, 0.055], [0.04, 0.015]].forEach((q) => tube([[at + 0.04, c, z], [at + 0.04, c + q[0], z + q[1]]], 0.003, S('ink'), { seg: 5 })); } void o; }
  const NOP = () => {};
  function monitor(cx, z, w, y) { // on a stand at the back of a desk; the picture looks along local -y
    const h = w * 0.59; y = y === undefined ? -0.17 : y; rb(cx - w / 2, y - 0.015, cx + w / 2, y + 0.015, z + 0.13, z + 0.13 + h, S('ink'), 0.008, { seg: 2, free: true }); box(cx - w / 2 + 0.01, y - 0.0165, cx + w / 2 - 0.01, y - 0.0150, z + 0.142, z + 0.12 + h, S('dark'), { free: true, skip: 's' });
    rb(cx - 0.09, y - 0.08, cx + 0.09, y + 0.10, z, z + 0.008, S('steelD'), 0.003, { free: true }); tube([[cx, y + 0.05, z + 0.005], [cx, y + 0.04, z + 0.25], [cx, y + 0.015, z + 0.31]], 0.014, S('steelD'));
  }
  function acIndoor(z) { if (z + 0.3 > G.H) return; const w = 0.42; rb(-w, -0.20, w, 0, z, z + 0.29, S('whiteS'), 0.035, { seg: 3, free: true }); box(-w + 0.05, -0.203, w - 0.05, -0.165, z + 0.028, z + 0.042, S('ink'), { free: true, d: 12 }); }
  function framed(cx, zc, w, i) { // a 3:4 sheet in a frame on the wall behind (local y = 0)
    const h = w / 0.75, z0 = zc - h / 2, z1 = zc + h / 2; if (z1 + 0.02 > G.H) return; const wood = kitOf('frame') === 'wood' || G.kin === 'light', f = wood ? 0.018 : 0.014, q = printCell(i % 16), fr = S(G.kin === 'light' ? 'oak' : wood ? 'walnut' : 'ink');
    rb(cx - w / 2 - f, -0.022, cx + w / 2 + f, 0, z0 - f, z1 + f, fr, 0.003, { free: true }); box(cx - w / 2, -0.024, cx + w / 2, -0.0225, z0, z1, fr, { f: { n: S(wood ? 'print' : 'poster') }, fit: [q[2], q[1], q[0], q[3]], free: true });
  }
  function bedside(x, y, z, power) { // bedside and desk lamp of the design
    const k = kitOf('bedside'); if (k === 'globe') { cyl(x, y, 0.055, 0.05, z, z + 0.03, S('chrome'), { free: true }); lampGlobe(x, y, z + 0.125, 0.095, power * 0.75); }
    else if (k === 'mushroom') lampMushroom(x, y, z, 0.97, power * 0.8, G.kin === 'walnut' ? 'ink' : 'red');
    else { lathe(x, y, [[[0.055, z], [0.06, z + 0.006], [0.05, z + 0.02], [0.016, z + 0.035], [0.012, z + 0.06], [0.045, z + 0.10], [0.05, z + 0.125], [0.03, z + 0.165], [0.008, z + 0.18], [0.008, z + 0.21]]], S('terra')); lathe(x, y, [[[0.105, z + 0.19], [0.075, z + 0.35]]], S('shade'), { seg: 24 }); light(x, y, z + 0.27, 0.03, power); }
  }
  function seat(x, y, deg, i, style) { const k = style || kitOf('chair'); if (k === 'shell') chairShell(x, y, deg, S(['terra', 'mustard', 'sage', 'blue'][(i || 0) % 4])); else if (k === 'cane') chairCane(x, y, deg); else chairDine(x, y, deg); }
  function spotLamp(x, y, zc, power) { if (G.H >= FULL) { cyl(x, y, 0.045, 0.045, zc - 0.012, zc, S('ink'), { free: true, open: true }); lathe(x, y, [[[0, zc - 0.011], [0.042, zc - 0.011]]], S('spot')); } light(x, y, zc - 0.03, 0.03, power, 1); }
  function ceilingSpots(r, H) { // an even grid of downlights; the lamp-lit designs keep them low in the rooms with windows
    const k = (r.dark ? 1.35 : LOOKS[G.look].kit.ceiling) * (r.power || 1); r.rects.forEach((q) => { const w = q[2] - q[0], d = q[3] - q[1]; if (w * d < 0.5) return; const nx = Math.max(1, Math.round(w / 1.7)), ny = Math.max(1, Math.round(d / 1.7)), one = k * clamp(w * d / (nx * ny) / 2.4, 0.45, 1.25); for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) spotLamp(q[0] + w * (i + 0.5) / nx, q[1] + d * (j + 0.5) / ny, r.ceil, one); });
  }
  const flat2 = (x0, y0, x1, y1, z, s, fit, d) => box(x0, y0, x1, y1, 0, z, S('cream'), { free: true, f: { t: S(s) }, fit: fit || [0, 0, 1, 1], d: d || 40 });
  function loftBed(H) { // nursery: the bed goes up, a reading den appears under it, the steps are drawers
    const T = S('oak'), st = G.styled, x0 = 0.03, x1 = 2.09, y0 = 2.66, y1 = 3.63, zb = 1.80; // the bed is drawn whole even when the walls are cut
    [[x0, y0], [x1 - 0.07, y0], [x0, y1 - 0.07], [x1 - 0.07, y1 - 0.07]].forEach((p) => { box(p[0], p[1], p[0] + 0.07, p[1] + 0.07, 0, zb + 0.62, T, { free: true, grain: 2, r: 0.006 }); foot(p[0], p[1], p[0] + 0.07, p[1] + 0.07, 0, 2); });
    foot(x0, 2.80, 1.90, y1, 0, 0.3); [[x0 + 0.07, y0 + 0.015, x1 - 0.07, y0 + 0.05], [x0 + 0.07, y1 - 0.05, x1 - 0.07, y1 - 0.015], [x0 + 0.015, y0 + 0.07, x0 + 0.05, y1 - 0.07], [x1 - 0.05, y0 + 0.07, x1 - 0.015, y1 - 0.07]].forEach((q) => rb(q[0], q[1], q[2], q[3], zb - 0.02, zb + 0.16, T, 0.004, { free: true }));
    box(x0 + 0.05, y0 + 0.05, x1 - 0.05, y1 - 0.05, zb, zb + 0.02, S('white'), { free: true });
    // guard rails: long side, window end, and the closed half of the stair end
    [0.36, 0.58].forEach((dz) => { rb(x0 + 0.07, y0 + 0.02, x1 - 0.07, y0 + 0.045, zb + dz - 0.06, zb + dz, T, 0.004, { free: true }); rb(x0 + 0.02, y0 + 0.07, x0 + 0.045, y1 - 0.07, zb + dz - 0.06, zb + dz, T, 0.004, { free: true }); rb(x1 - 0.045, y0 + 0.07, x1 - 0.02, 3.17, zb + dz - 0.06, zb + dz, T, 0.004, { free: true }); }); rb(x1 - 0.05, 3.15, x1 - 0.015, 3.19, zb + 0.1, zb + 0.58, T, 0.004, { free: true });
    box(x0 + 0.07, y0 + 0.06, x1 - 0.06, y1 - 0.055, zb + 0.02, zb + 0.18, S('linen'), { r: 0.045, seg: 3, free: true });
    place(x1 - 0.08, (y0 + y1) / 2, 0, 90, () => duvet(0.86, 1.30, zb + 0.20, 0.06, S('blanketK'), 1)); tilt(0.36, (y0 + y1) / 2, zb + 0.26, { z: -14 }, () => pillow(0.42, 0.62, 0.14, S('linen')));
    // steps with drawers
    const n = 4, w = 0.215, ys = 3.21; for (let i = 0; i < n; i++) { const a = x1 + (n - 1 - i) * w + 0.004, b = a + w, z = (i + 1) * 0.36, t = Math.min(z, H); box(a, ys + 0.02, b, y1, 0, t - (t < z ? 0 : 0.022), S('white'), { free: true, f: t < z ? { t: S('capP') } : null }); if (t >= z) rb(a - 0.006, ys, b + 0.012, y1, z - 0.022, z, T, 0.004, { free: true, grain: 1 }); for (let k = 0; k <= i; k++) { const z0 = k * 0.36 + 0.01, z1 = Math.min((k + 1) * 0.36 - 0.026, H); if (z1 - z0 > 0.1) fronts(a, ys + 0.02, b, y1, z0, z1, 'n', 1, S((i + k) % 3 === 1 && st ? 'sage' : 'white')); } }
    foot(x1, ys, x1 + n * w, y1, 0, 1); { const a = [x1 + n * w - 0.02, ys + 0.014, 1.12], b = [x1 + 0.02, ys + 0.014, 2.30]; tube([[a[0], a[1], 0.36], a], 0.012, S('brass')); tube([a, b], 0.012, S('brass')); ball(a[0], a[1], a[2], 0.0125, S('brass'), { n: 6, seg: 10 }); tube([[x1 + 1.5 * w, a[1], 1.08], [x1 + 1.5 * w, a[1], mix(b[2], a[2], (1.5 * w - 0.02) / (n * w - 0.04))]], 0.009, S('brass')); }
    // the den
    box(0.10, 2.84, 1.88, 3.60, 0, 0.16, S('fSage'), { r: 0.05, seg: 3, free: true }); if (!st) return;
    tilt(0.30, 3.42, 0.36, { x: -52, y: 30 }, () => pillow(0.46, 0.42, 0.15, S('fMustard'))); tilt(0.78, 3.50, 0.36, { x: -58 }, () => pillow(0.44, 0.40, 0.14, S('fCream'))); tilt(1.26, 3.50, 0.36, { x: -58 }, () => pillow(0.44, 0.40, 0.14, S('fTerra')));
    place(1.62, 3.38, 0.15, 20, () => { const m = S('fMustard'); ball(0, 0, 0.09, 0.09, m, { n: 9 }); ball(0, -0.01, 0.23, 0.066, m, { n: 9 }); ball(0, -0.065, 0.215, 0.027, S('cream')); [-1, 1].forEach((k) => { ball(k * 0.05, 0.005, 0.285, 0.024, m); ball(k * 0.095, -0.03, 0.12, 0.033, m); ball(k * 0.06, -0.09, 0.045, 0.038, m); ball(k * 0.024, -0.064, 0.245, 0.007, S('ink'), { n: 4, seg: 6 }); }); });
    for (let i = 0; i < 12; i++) ball(0.18 + i * 0.158, y0 + 0.055, zb - 0.045 - 0.03 * Math.sin(i / 11 * Math.PI * 3) * (i % 2 ? 1 : 0.4), 0.014, S('spot'), { n: 4, seg: 6 }); light(0.6, 2.95, 1.62, 0.05, 0.16, 2); light(1.5, 2.95, 1.62, 0.05, 0.16, 2);
    if (H > 1.5) { rb(0.10, 3.44, 1.96, 3.645, 1.16, 1.18, T, 0.003, { free: true, grain: 0 }); books(0.14, 0.90, 3.47, 1.18, 71, { skip: 's', k: 0.95 }); books(1.12, 1.92, 3.47, 1.18, 72, { skip: 's', k: 0.95 }); ball(1.01, 3.55, 1.25, 0.07, S('terra')); }
    // a curtain gathered at the window end of the den
    drape('x', x0 + 0.08, x0 + 0.40, y0 + 0.02, 0.02, zb - 0.03, S('drKid'), 0.075, 0.022, 3);
  }
