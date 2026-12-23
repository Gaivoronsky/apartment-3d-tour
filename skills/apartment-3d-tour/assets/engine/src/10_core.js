  // ---------- small utilities ----------
  function rng(seed) { let v = seed; return () => { v = (v * 1664525 + 1013904223) >>> 0; return v / 4294967296; }; }
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const mix = (a, b, k) => a + (b - a) * k;
  const lin = (hex) => new THREE.Color(hex).convertSRGBToLinear();

  // ---------- textures drawn on a canvas; each one is a neutral map that the surface colour multiplies ----------
  function canvasOf(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
  function texOf(canvas, srgb) {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    if (srgb) t.encoding = THREE.sRGBEncoding;
    return t;
  }
  function normalOf(canvas, k) { // height (red channel) -> tangent-space normal map
    const w = canvas.width, h = canvas.height, src = canvas.getContext('2d').getImageData(0, 0, w, h).data;
    return canvasOf(w, h, (g) => {
      const out = g.createImageData(w, h), d = out.data, at = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const nx = (at(x - 1, y) - at(x + 1, y)) * k / 255, ny = (at(x, y + 1) - at(x, y - 1)) * k / 255, l = 1 / Math.hypot(nx, ny, 1), i = (y * w + x) * 4;
        d[i] = (nx * l * 0.5 + 0.5) * 255; d[i + 1] = (ny * l * 0.5 + 0.5) * 255; d[i + 2] = (l * 0.5 + 0.5) * 255; d[i + 3] = 255;
      }
      g.putImageData(out, 0, 0);
    });
  }
  function meanOf(canvas) { // average linear colour, used as the albedo when the light is baked
    const c = canvasOf(32, 32, (g) => g.drawImage(canvas, 0, 0, 32, 32)), d = c.getContext('2d').getImageData(0, 0, 32, 32).data, s = [0, 0, 0];
    for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) s[k] += Math.pow(d[i + k] / 255, 2.2);
    return s.map((v) => v / 1024);
  }
  const TEX = {};
  function grainLines(g, r, x0, y0, w, h, n, dark) { // long soft wood fibres along x
    for (let i = 0; i < n; i++) {
      const y = y0 + r() * h, a = 0.02 + r() * dark, amp = 1 + r() * 3, ph = r() * 6.28, f = 1 + r() * 2;
      g.strokeStyle = r() < 0.25 ? 'rgba(255,246,230,' + a.toFixed(3) + ')' : 'rgba(92,58,28,' + a.toFixed(3) + ')';
      g.lineWidth = 0.6 + r() * 1.6;
      g.beginPath();
      for (let k = 0; k <= 10; k++) { const x = x0 + w * k / 10, yy = y + Math.sin(k / 10 * 6.28 * f + ph) * amp; if (k) g.lineTo(x, yy); else g.moveTo(x, yy); }
      g.stroke();
    }
  }
  function makeTextures() {
    // oak planks: 1024 px = 2.4 m along, 8 rows of 0.15 m across
    const seams = [];
    TEX.planks = canvasOf(1024, 1024, (g, W, H) => {
      const r = rng(7), rows = 8, h = H / rows;
      for (let i = 0; i < rows; i++) {
        const off = r() * W, cut = off + W * (0.42 + r() * 0.16);
        [[off, cut], [cut, off + W]].forEach((p) => {
          const tone = r(), hue = 31 + r() * 4, col = 'hsl(' + hue.toFixed(1) + ',' + (32 + tone * 10).toFixed(1) + '%,' + (66 + tone * 9).toFixed(1) + '%)';
          [0, -W].forEach((dx) => { // drawn twice so the plank wraps round the tile edge
            const rr = rng(1000 + i * 17 + Math.round(p[0]));
            g.save(); g.beginPath(); g.rect(p[0] + dx, i * h, p[1] - p[0], h); g.clip();
            g.fillStyle = col; g.fillRect(p[0] + dx, i * h, p[1] - p[0], h);
            grainLines(g, rr, p[0] + dx, i * h, p[1] - p[0], h, 46, 0.09);
            if (tone > 0.35) { // cathedral figure in the middle of the plank
              const cx = p[0] + dx + (p[1] - p[0]) * (0.3 + rr() * 0.4), cy = (i + 0.35 + rr() * 0.3) * h;
              for (let e = 1; e < 8; e++) { g.strokeStyle = 'rgba(110,72,38,.07)'; g.lineWidth = 1.6; g.beginPath(); g.ellipse(cx, cy, e * 42, e * 5.2, 0, 0, 6.3); g.stroke(); }
            }
            if (rr() < 0.4) { const kx = p[0] + dx + rr() * (p[1] - p[0]), ky = (i + 0.2 + rr() * 0.6) * h; g.fillStyle = 'rgba(80,46,20,.30)'; g.beginPath(); g.ellipse(kx, ky, 7, 3.4, 0, 0, 6.3); g.fill(); }
            g.restore();
          });
          seams.push([p[0] % W, i * h, h]);
        });
      }
      g.fillStyle = 'rgba(66,42,22,.42)';
      for (let i = 0; i < rows; i++) g.fillRect(0, i * h, W, 1.6);
      seams.forEach((q) => g.fillRect(q[0], q[1], 1.6, q[2]));
    });
    TEX.planksN = normalOf(canvasOf(1024, 1024, (g, W, H) => {
      g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = '#777';
      for (let i = 0; i < 8; i++) g.fillRect(0, i * H / 8, W, 2.5);
      seams.forEach((q) => g.fillRect(q[0], q[1], 2.5, q[2]));
      grainLines(g, rng(9), 0, 0, W, H, 500, 0.06);
    }), 1.3);
    // veneer: neutral light grain, tinted by the surface colour
    TEX.grain = canvasOf(512, 256, (g, W, H) => {
      const r = rng(5); g.fillStyle = '#eee4d8'; g.fillRect(0, 0, W, H); grainLines(g, r, 0, 0, W, H, 170, 0.10);
      for (let e = 1; e < 9; e++) { g.strokeStyle = 'rgba(110,72,38,.09)'; g.lineWidth = 1.4; g.beginPath(); g.ellipse(230, 120, e * 34, e * 7, 0, 0, 6.3); g.stroke(); }
    });
    // woven cloth
    const weave = (contrast) => canvasOf(128, 128, (g, W, H) => {
      const r = rng(4); g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, W, H);
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const v = ((x + y) % 2 ? 1 : 0) * contrast + r() * contrast * 0.6;
        g.fillStyle = 'rgba(40,36,30,' + v.toFixed(3) + ')'; g.fillRect(x * 8, y * 8, 8, 8);
        g.fillStyle = 'rgba(255,255,255,' + (contrast * 0.8).toFixed(3) + ')'; if ((x + y) % 2) g.fillRect(x * 8 + 1, y * 8 + 2, 6, 3); else g.fillRect(x * 8 + 2, y * 8 + 1, 3, 6);
      }
    });
    TEX.weave = weave(0.13); TEX.weaveN = normalOf(weave(0.8), 1.6);
    TEX.plaster = canvasOf(256, 256, (g, W, H) => {
      const r = rng(13); g.fillStyle = '#f7f7f7'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 260; i++) { const x = r() * W, y = r() * H, q = 10 + r() * 34; [[0, 0], [W, 0], [-W, 0], [0, H], [0, -H]].forEach((o) => { const gr = g.createRadialGradient(x + o[0], y + o[1], 0, x + o[0], y + o[1], q), c = i % 2 ? '255,255,255' : '222,218,211'; gr.addColorStop(0, 'rgba(' + c + ',.07)'); gr.addColorStop(1, 'rgba(' + c + ',0)'); g.fillStyle = gr; g.fillRect(x + o[0] - q, y + o[1] - q, q * 2, q * 2); }); }
    });
    const veins = (g, r, W, H, n, rgb, a) => {
      for (let i = 0; i < n; i++) {
        let x = r() * W, y = r() * H, ang = 0.5 + r() * 0.5; g.lineWidth = 0.6 + r() * 2.2; g.strokeStyle = 'rgba(' + rgb + ',' + (a * (0.4 + r() * 0.6)).toFixed(3) + ')'; g.beginPath(); g.moveTo(x, y);
        for (let k = 0; k < 14; k++) { ang += (r() - 0.5) * 0.6; x += Math.cos(ang) * W / 14; y += Math.sin(ang) * H / 14; g.lineTo(x, y); } g.stroke();
      }
    };
    TEX.stone = canvasOf(512, 512, (g, W, H) => { const r = rng(17); g.fillStyle = '#f6f4f0'; g.fillRect(0, 0, W, H); veins(g, r, W, H, 16, '120,112,104', 0.16); veins(g, r, W, H, 5, '176,140,96', 0.22); });
    // floor tile 0.6 m, 2 x 2 per texture
    const floorTile = (grout, body) => (g, W, H) => {
      const r = rng(11), q = W / 2; g.fillStyle = body; g.fillRect(0, 0, W, H);
      for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
        g.save(); g.beginPath(); g.rect(x * q, y * q, q, q); g.clip(); g.fillStyle = 'rgba(120,108,94,' + (r() * 0.09).toFixed(3) + ')'; g.fillRect(x * q, y * q, q, q);
        for (let i = 0; i < 700; i++) { g.fillStyle = 'rgba(' + (r() < 0.55 ? '120,108,96' : '255,255,255') + ',' + (0.04 + r() * 0.10).toFixed(3) + ')'; const s = 0.8 + r() * 2.2; g.fillRect(x * q + r() * q, y * q + r() * q, s, s); }
        g.restore();
      }
      g.fillStyle = grout; [0, q].forEach((p) => { g.fillRect(p - 1.2, 0, 2.6, H); g.fillRect(0, p - 1.2, W, 2.6); }); g.fillRect(W - 1.2, 0, 2, H); g.fillRect(0, H - 1.2, W, 2);
    };
    TEX.tile = canvasOf(512, 512, floorTile('#a59f94', '#e9e4db'));
    TEX.tileN = normalOf(canvasOf(512, 512, (g, W, H) => { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = '#666'; [0, W / 2, W - 1.5].forEach((p) => { g.fillRect(p - 1.5, 0, 3, H); g.fillRect(0, p - 1.5, W, 3); }); }), 1.2);
    // glazed wall tile, vertical stack: 0.6 m = 8 columns x 3 rows
    const stack = (paint) => canvasOf(512, 512, (g, W, H) => {
      const r = rng(23), cw = W / 8, ch = H / 3; g.fillStyle = paint ? '#cfcac0' : '#444'; g.fillRect(0, 0, W, H);
      for (let y = 0; y < 3; y++) for (let x = 0; x < 8; x++) {
        const v = r(); g.fillStyle = paint ? 'hsl(40,12%,' + (88 + v * 8).toFixed(1) + '%)' : 'rgb(' + [235 + v * 20 | 0, 0, 0].join() + ')';
        g.fillRect(x * cw + 1.6, y * ch + 1.6, cw - 3.2, ch - 3.2);
        if (!paint) { const gr = g.createLinearGradient(x * cw, y * ch, (x + 1) * cw, (y + 1) * ch); gr.addColorStop(0, 'rgba(255,0,0,' + (v * 0.12).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(0,0,0,' + ((1 - v) * 0.14).toFixed(3) + ')'); g.fillStyle = gr; g.fillRect(x * cw + 1.6, y * ch + 1.6, cw - 3.2, ch - 3.2); }
      }
    });
    TEX.stack = stack(true); TEX.stackN = normalOf(stack(false), 1.4);
    // rugs
    const pile = (g, W, H, r, a) => { for (let i = 0; i < W * H / 14; i++) { g.fillStyle = r() < 0.5 ? 'rgba(60,44,30,' + a + ')' : 'rgba(255,255,255,' + a + ')'; g.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 3); } };
    TEX.rugL = canvasOf(512, 568, (g, W, H) => { // berber diamonds
      const r = rng(31); g.fillStyle = '#efe6d6'; g.fillRect(0, 0, W, H);
      const line = (o, n, col, w) => { g.strokeStyle = col; g.lineWidth = w; for (let i = -n; i < n * 2; i++) { g.beginPath(); for (let k = 0; k <= 24; k++) { const y = H * k / 24, x = i * W / n + (o > 0 ? y : H - y) * W / n * 2.2 / H * 1.2 + (r() - 0.5) * 3; if (k) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); } };
      line(1, 5, 'rgba(120,86,60,.55)', 5); line(-1, 5, 'rgba(120,86,60,.55)', 5);
      g.strokeStyle = 'rgba(190,116,84,.85)'; g.lineWidth = 7; g.strokeRect(20, 20, W - 40, H - 40); pile(g, W, H, r, 0.07);
    });
    TEX.rugB = canvasOf(512, 320, (g, W, H) => { const r = rng(32); g.fillStyle = '#dde0e2'; g.fillRect(0, 0, W, H); for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#8796a9' : '#c6cdd5'; g.fillRect(i * W / 9 + 14, 0, i % 2 ? 8 : 26, H); } pile(g, W, H, r, 0.07); });
    TEX.rugE = canvasOf(160, 480, (g, W, H) => { const r = rng(33); g.fillStyle = '#d5c9b4'; g.fillRect(0, 0, W, H); for (let i = 0; i < 12; i++) { g.fillStyle = i % 3 === 1 ? '#bd7758' : '#ede4d2'; g.fillRect(0, i * H / 12 + 12, W, i % 3 === 1 ? 6 : 12); } pile(g, W, H, r, 0.08); });
    // nursery mural: soft hills along a wall
    TEX.mural = canvasOf(1024, 512, (g, W, H) => {
      g.fillStyle = '#f3ede3'; g.fillRect(0, 0, W, H);
      const hill = (col, base, pts) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, H); g.lineTo(0, H - base); pts.forEach((p) => g.lineTo(p[0] * W, H - p[1] * H)); g.lineTo(W, H - base); g.lineTo(W, H); g.fill(); };
      hill('#d6decb', 200, [[0.10, 0.62], [0.22, 0.44], [0.36, 0.80], [0.52, 0.46], [0.66, 0.68], [0.80, 0.42], [0.92, 0.58]]);
      hill('#b7c6a8', 120, [[0.14, 0.30], [0.25, 0.52], [0.42, 0.28], [0.56, 0.50], [0.72, 0.27], [0.86, 0.45]]);
      hill('#9db08f', 70, [[0.08, 0.26], [0.30, 0.14], [0.47, 0.32], [0.64, 0.13], [0.78, 0.28], [0.95, 0.14]]);
      g.fillStyle = '#e3b56b'; g.beginPath(); g.arc(W * 0.575, H * 0.24, 34, 0, 6.3); g.fill();
      g.fillStyle = 'rgba(255,255,255,.9)'; [[0.355, 0.80, 0.045], [0.655, 0.68, 0.035]].forEach((p) => { g.beginPath(); g.moveTo(p[0] * W, H - p[1] * H); g.lineTo((p[0] - p[2]) * W, H - (p[1] - 0.11) * H); g.lineTo((p[0] - 0.01) * W, H - (p[1] - 0.075) * H); g.lineTo((p[0] + p[2]) * W, H - (p[1] - 0.11) * H); g.fill(); });
    });
    TEX.fade = canvasOf(256, 256, (g, W, H) => { const q = g.createRadialGradient(W / 2, H / 2, W * 0.20, W / 2, H / 2, W * 0.5); q.addColorStop(0, '#fff'); q.addColorStop(0.45, '#777'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(0, 0, W, H); });
    TEX.white = canvasOf(4, 4, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 4, 4); });
  }

  // ---------- surface types: everything of one type in one room is merged into one mesh ----------
  // map/nrm: texture names, tile: metres per texture, r: roughness, m: metalness, env: reflection strength, d: baked-light texels per metre
  const TYPES = {
    wall: { map: 'plaster', tile: [1.6, 1.6], r: 0.95, env: 0.2, d: 20 }, ceil: { map: 'plaster', tile: [1.6, 1.6], r: 0.95, env: 0.2, d: 14 },
    paint: { r: 0.5, env: 0.8 }, matte: { r: 0.85, env: 0.5 }, satin: { r: 0.3, env: 1 }, gloss: { r: 0.07, env: 1.2 }, screen: { r: 0.12, env: 1.2 },
    wood: { map: 'grain', tile: [1.3, 0.5], r: 0.46, env: 0.9, grain: true },
    floorWood: { map: 'planks', nrm: 'planksN', ns: 0.7, tile: [2.4, 1.2], r: 0.36, env: 1, d: 46 },
    floorTile: { map: 'tile', nrm: 'tileN', ns: 0.7, tile: [1.2, 1.2], r: 0.2, env: 1, d: 40 },
    wallTile: { map: 'stack', nrm: 'stackN', ns: 0.55, tile: [0.6, 0.6], r: 0.16, env: 1.1, d: 22 },
    stone: { map: 'stone', tile: [1.4, 1.4], r: 0.16, env: 1.1 },
    fabric: { map: 'weave', nrm: 'weaveN', ns: 0.8, tile: [0.055, 0.055], r: 0.95, env: 0.4 }, knit: { map: 'weave', nrm: 'weaveN', ns: 1.6, tile: [0.12, 0.12], r: 1, env: 0.3 },
    linen: { map: 'weave', nrm: 'weaveN', ns: 0.35, tile: [0.04, 0.04], r: 0.92, env: 0.4 },
    metal: { r: 0.32, m: 1, env: 1.3 }, chrome: { r: 0.07, m: 1, env: 1.4 }, mirror: { r: 0.02, m: 1, env: 1 },
    rugL: { map: 'rugL', r: 1, env: 0.2 }, rugB: { map: 'rugB', r: 1, env: 0.2 }, rugE: { map: 'rugE', r: 1, env: 0.2 },
    mural: { map: 'mural', r: 0.95, env: 0.2, d: 20 }, art: { map: 'art', r: 0.7, env: 0.5 },
    cord: { map: 'cord', nrm: 'cordN', ns: 1.1, tile: [0.10, 0.10], r: 0.9, env: 0.5 }, leather: { map: 'hide', nrm: 'hideN', ns: 0.7, tile: [0.5, 0.5], r: 0.42, env: 1 },
    brick: { map: 'brick', nrm: 'brickN', ns: 1.5, tile: [1.04, 0.6], r: 0.9, env: 0.4, d: 24 }, brickW: { map: 'brickW', nrm: 'brickN', ns: 1.5, tile: [1.04, 0.6], r: 0.85, env: 0.4, d: 24 },
    concrete: { map: 'concrete', tile: [2.4, 2.4], r: 0.82, env: 0.5, d: 20 }, checker: { map: 'checker', tile: [0.8, 0.8], r: 0.16, env: 1.1, d: 40 }, cane: { map: 'cane', tile: [0.036, 0.036], r: 0.7, env: 0.4, two: 0.5, cut: true, d: 20 },
    travertine: { map: 'travertine', tile: [1.2, 1.2], r: 0.4, env: 0.8, d: 30 }, rugS: { map: 'rugS', r: 1, env: 0.2 }, rugW: { map: 'rugW', r: 1, env: 0.2 }, check: { map: 'check', tile: [0.16, 0.16], r: 0.95, env: 0.3 },
    poster: { map: 'poster', r: 0.35, env: 0.7 }, print: { map: 'print', r: 0.5, env: 0.6 }, screenOn: { kind: 'lamp', map: 'screenOn' }, sign: { kind: 'lamp', map: 'sign' },
    leaf: { r: 0.5, env: 0.8, two: 0.35, d: 22 }, drape: { map: 'weave', nrm: 'weaveN', ns: 0.6, tile: [0.05, 0.05], r: 0.95, env: 0.2, two: 0.25 }, sheer: { map: 'weave', tile: [0.05, 0.05], r: 1, env: 0, two: 0.6, opacity: 0.3, d: 20 },
    ground: { r: 0.8, env: 0.3, d: 8 },
    glass: { kind: 'glass' }, cap: { kind: 'flat' }, shade: { map: 'weave', tile: [0.05, 0.05], r: 1, env: 0.1, two: 0.5, d: 40 }, spot: { kind: 'lamp' }
  };
  // name: [type, interior colour, colour in the zone scheme]
  const PAINT = {
    struct: ['wall', 0xf1ece3, 0xc9cedc], part: ['wall', 0xf1ece3, 0xa9afc2], ceiling: ['ceil', 0xf6f3ee, 0xe9ecf3], capS: ['cap', 0x45464e, 0xdfe3ec], capP: ['cap', 0x6b6c74, 0xc3c8d6],
    base: ['matte', 0x2b2c34, 0x14151e], slab: ['matte', 0xb9b2a6, 0x1c1e29], frame: ['paint', 0x35363b, 0x3a3f52], sill: ['satin', 0xf4f1eb, 0xe9ecf3], glass: ['glass', 0xffffff, 0x86bfe6],
    door: ['paint', 0xf2eee6, 0x7d6a55], doorWood: ['wood', 0xb58f66, 0x7d6a55], skirt: ['paint', 0xf5f2ec, 0xe9ecf3],
    oak: ['wood', 0xdcb98c, 0xb89b78], walnut: ['wood', 0x8f6a49, 0xb89b78], white: ['paint', 0xf3f0ea, 0xe9ecf3], whiteS: ['satin', 0xf6f4f0, 0xe9ecf3], upper: ['satin', 0xf6f4f0, 0xe9ecf3], ceramic: ['gloss', 0xf7f6f3, 0xe9ecf3],
    sofa: ['fabric', 0xcfc6b6, 0x8f96ad], sofaD: ['fabric', 0xc4baa8, 0x8f96ad], linen: ['linen', 0xf3efe7, 0xdfe3ec], blanketB: ['linen', 0x8494aa, 0x6f79b8], blanketK: ['linen', 0xa5b796, 0x5fae86],
    kitchen: ['paint', 0x9ca696, 0xe9ecf3], kitchenD: ['matte', 0x3b3d3a, 0x9aa0b4], counter: ['stone', 0xf1eee8, 0x9aa0b4], steel: ['metal', 0xc9c7c2, 0x9aa0b4], steelD: ['metal', 0x6e6f72, 0x9aa0b4], chrome: ['chrome', 0xe6e6e6, 0x9aa0b4], brass: ['metal', 0xcfa966, 0x9aa0b4],
    chairDine: ['fabric', 0x9ca794, 0x8f96ad], chairWork: ['fabric', 0x4a4c54, 0x8f96ad], chairKid: ['fabric', 0xdcb878, 0x8f96ad], head: ['fabric', 0xb3ab9c, 0xb89b78],
    dark: ['screen', 0x17181b, 0x2b2e3c], ink: ['matte', 0x34353a, 0x2b2e3c], mirror: ['mirror', 0xeef0f0, 0xe9ecf3],
    terra: ['matte', 0xc98a6c, 0xc47b5a], cream: ['matte', 0xefe7d8, 0xefe7d8], sage: ['matte', 0xa4b099, 0x9db08f], blue: ['matte', 0x7e8fa6, 0x7e8fa6], mustard: ['matte', 0xd9a95b, 0xd9a95b], pot: ['matte', 0xdcd5c8, 0xd9d2c5], soil: ['matte', 0x4a3a2c, 0x4a3a2c],
    fTerra: ['fabric', 0xcb8d70, 0xc47b5a], fCream: ['knit', 0xf1e9da, 0xefe7d8], fSage: ['fabric', 0xa3b594, 0x9db08f], fBlue: ['fabric', 0x8494aa, 0x7e8fa6], fMustard: ['knit', 0xdbb983, 0xd9a95b],
    leaf: ['leaf', 0x4f7f49, 0x5e8c5a], leaf2: ['leaf', 0x79a466, 0x7aa66e], leaf3: ['leaf', 0x98a87c, 0x7aa66e], bark: ['matte', 0x7c5f45, 0x7c5c40],
    drLiving: ['drape', 0xd6cdbb, 0xb9ad95], drBed: ['drape', 0x8494aa, 0x7e8fa6], drKid: ['drape', 0xdcbc8a, 0xd9a95b], sheer: ['sheer', 0xffffff, 0xffffff],
    fWood: ['floorWood', 0xffffff, 0], fTile: ['floorTile', 0xf4f1ec, 0], fEntry: ['floorTile', 0xcfc8bd, 0], tileW: ['wallTile', 0xf7f4ee, 0xe9ecf3], tileS: ['wallTile', 0xb3c0a8, 0xe9ecf3], tipi: ['drape', 0xf3ecdf, 0xefe7d8], tileB: ['wallTile', 0xa9b6c4, 0xe9ecf3], tileC: ['wallTile', 0xf3ebdc, 0xe9ecf3],
    rugL: ['rugL', 0xffffff, 0], rugB: ['rugB', 0xffffff, 0], rugE: ['rugE', 0xffffff, 0], mural: ['mural', 0xffffff, 0xa9afc2], art: ['art', 0xffffff, 0xe9ecf3], headWall: ['wall', 0xa3adb8, 0xc9cedc],
    ground: ['ground', 0x23252f, 0x14151e], shade: ['shade', 0xf6ead6, 0xfff1d6], spot: ['spot', 0xfff0da, 0xfff1d6],
    zCommon: ['matte', 0, 0x6b5536], zPrivate: ['matte', 0, 0x4b417a], zKid: ['matte', 0, 0x356b4b], zWork: ['matte', 0, 0x3657b0], zWet: ['matte', 0, 0x2f6676], zStorage: ['matte', 0, 0x41455c], zEntry: ['matte', 0, 0x34374a]
  };
  const SURF = {}; // LOOKS (next part) overrides these paints for each design
  function S(name) { // surface by palette name, for the look being built
    const key = name + '|' + (G.styled ? G.look : 'z');
    if (!SURF[key]) {
      const p = (G.styled && LOOKS[G.look].paint[name]) || PAINT[name], c = G.styled ? lin(p[1]) : new THREE.Color(p[2]);
      SURF[key] = { t: p[0], c: [c.r, c.g, c.b], d: TYPES[p[0]].d };
    }
    return SURF[key];
  }

  // ---------- the emitter: grid patches in plan metres (x right, y down, z up) collected into merged buckets ----------
  // Every patch also owns a rectangle ("chart") in the baked-light atlas; packing is deterministic, so the baked maps keep matching.
  let G = null; // the model being built
  const Z4 = new THREE.Matrix4(), V = new THREE.Vector3();
  function newModel(H, styled, look, plan) { return { H, styled, mute: false, plan: plan || '', look: styled ? look || 'light' : 'light', kin: styled ? (LOOKS[look] || {}).kin || look || 'light' : 'light', buckets: new Map(), charts: [], solids: [], lights: [], X: null, room: 0, layer: '', n: 0 }; }
  function bucketFor(type, layer) {
    const key = type + '|' + G.room + '|' + layer;
    let b = G.buckets.get(key);
    if (!b) { b = { type, room: G.room, layer, pos: [], nor: [], uv: [], lu: [], ch: [], col: [], idx: [] }; G.buckets.set(key, b); }
    return b;
  }
  function patch(us, vs, su, sv, P, N, s, o) {
    o = o || {};
    const T = TYPES[s.t], b = bucketFor(s.t, o.layer || G.layer), nu = us.length, nv = vs.length, base = b.pos.length / 3, d = o.d || s.d || 26;
    const chart = { w: clamp(Math.round(su * d * 1.25) + 1, 2, 1000), h: clamp(Math.round(sv * d * 1.25) + 1, 2, 1000), two: T.two || 0 }, ci = G.charts.length;
    if (T.kind) { chart.w = chart.h = 0; }
    G.charts.push(chart);
    const E = 1e-3, tile = T.tile || [1, 1], pts = [], nrs = [];
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const u = us[i], v = vs[j], p = P(u, v, i, j);
      let n = N ? N(u, v, i, j) : null;
      if (!n || o.hint) { // normal from the surface itself, turned to the side of the hint
        const a = P(Math.min(1, u + E), v, i, j), c = P(Math.max(0, u - E), v, i, j), e = P(u, Math.min(1, v + E), i, j), f = P(u, Math.max(0, v - E), i, j);
        const ax = a[0] - c[0], ay = a[1] - c[1], az = a[2] - c[2], bx = e[0] - f[0], by = e[1] - f[1], bz = e[2] - f[2];
        let q = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx]; const l = Math.hypot(q[0], q[1], q[2]) || 1; q = q.map((k) => k / l);
        const h = n || o.up || [0, 0, 1]; if (q[0] * h[0] + q[1] * h[1] + q[2] * h[2] < 0) q = q.map((k) => -k);
        n = q;
      }
      V.set(p[0], p[2], p[1]); if (G.X) V.applyMatrix4(G.X); b.pos.push(V.x, V.y, V.z); pts.push([V.x, V.y, V.z]);
      V.set(n[0], n[2], n[1]); if (G.X) V.transformDirection(G.X); b.nor.push(V.x, V.y, V.z); nrs.push([V.x, V.y, V.z]);
      const m = o.uv ? o.uv(u, v, p) : [u * su / tile[0], v * sv / tile[1]];
      b.uv.push(m[0], m[1]); b.lu.push(u, v); b.ch.push(ci); b.col.push(s.c[0], s.c[1], s.c[2]);
    }
    // winding: make the triangles face along the normals
    let sign = 0;
    for (let j = 0; j < nv - 1 && !sign; j++) for (let i = 0; i < nu - 1 && !sign; i++) {
      const A = pts[j * nu + i], B = pts[j * nu + i + 1], C = pts[(j + 1) * nu + i], D = pts[(j + 1) * nu + i + 1], n = nrs[j * nu + i];
      const e1 = [(B[0] + D[0] - A[0] - C[0]), (B[1] + D[1] - A[1] - C[1]), (B[2] + D[2] - A[2] - C[2])], e2 = [(C[0] + D[0] - A[0] - B[0]), (C[1] + D[1] - A[1] - B[1]), (C[2] + D[2] - A[2] - B[2])];
      const k = (e1[1] * e2[2] - e1[2] * e2[1]) * n[0] + (e1[2] * e2[0] - e1[0] * e2[2]) * n[1] + (e1[0] * e2[1] - e1[1] * e2[0]) * n[2];
      if (Math.abs(k) > 1e-12) sign = k;
    }
    for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) {
      const a = base + j * nu + i, e = a + 1, c = a + nu, f = c + 1;
      if (sign >= 0) b.idx.push(a, e, c, e, f, c); else b.idx.push(a, c, e, e, c, f);
    }
    G.n++;
  }
  function solid(x0, y0, x1, y1, z0, z1) { // what a walker bumps into; inside a turned frame the footprint is turned too
    if (G.X) { z0 += G.X.elements[13]; z1 += G.X.elements[13]; } if (G.mute || z0 >= 1.5 || z1 <= 0.25) return; const tall = z1 > 1.35 ? 1 : 0; if (!G.X) { G.solids.push([x0, y0, x1, y1, tall]); return; }
    const e = G.X.elements, at = (x, y) => [e[0] * x + e[8] * y + e[12], e[2] * x + e[10] * y + e[14]], put = (a, b, c, d) => { const p = [at(a, b), at(c, b), at(c, d), at(a, d)], X = p.map((q) => q[0]), Y = p.map((q) => q[1]); G.solids.push([Math.min.apply(null, X), Math.min.apply(null, Y), Math.max.apply(null, X), Math.max.apply(null, Y), tall]); };
    if (Math.abs(e[0] * e[2]) < 1e-3) { put(x0, y0, x1, y1); return; } // a slanted piece is covered with small squares
    const s = 0.14, nx = Math.max(1, Math.ceil((x1 - x0) / s)), ny = Math.max(1, Math.ceil((y1 - y0) / s)), h = 0.045; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const q = at(mix(x0, x1, (i + 0.5) / nx), mix(y0, y1, (j + 0.5) / ny)); G.solids.push([q[0] - h, q[1] - h, q[0] + h, q[1] + h, tall]); }
  }
  function foot(x0, y0, x1, y1, z0, z1) { const m = G.mute; G.mute = false; solid(x0, y0, x1, y1, z0 || 0, z1 === undefined ? 1 : z1); G.mute = m; } // the declared footprint of a piece; its details stay mute
  function place(x, y, z, deg, fn) { tilt(x, y, z, { y: deg }, fn); }
  function tilt(x, y, z, r, fn) { // run fn in a moved and turned frame; degrees, y is the turn on the floor plan (clockwise)
    const old = G.X, m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((r.x || 0) * Math.PI / 180, -(r.y || 0) * Math.PI / 180, (r.z || 0) * Math.PI / 180, 'YXZ'));
    m.setPosition(x, z, y); G.X = old ? new THREE.Matrix4().multiplyMatrices(old, m) : m; fn(); G.X = old;
  }

  // ---------- primitives ----------
  function gridLines(L, r, seg, div) { // 0..1 positions: rounded edge, middle, rounded edge
    const a = [];
    if (r > 0) { for (let k = seg; k >= 1; k--) a.push(r * (1 - Math.tan(k * Math.PI / 4 / seg))); a.push(r); } else a.push(0);
    const lo = r > 0 ? r : 0, hi = L - lo, out = a.map((v) => v / L);
    for (let k = 1; k < div; k++) out.push((lo + (hi - lo) * k / div) / L);
    a.slice().reverse().forEach((v) => out.push(1 - v / L));
    return out;
  }
  const FACES = [['t', 0, 1, 2, 1], ['b', 0, 1, 2, 0], ['n', 0, 2, 1, 0], ['s', 0, 2, 1, 1], ['w', 1, 2, 0, 0], ['e', 1, 2, 0, 1]];
  // Box with optionally rounded edges. o.r radius, o.seg edge steps, o.div inner steps, o.bend deformation, o.skip faces to leave out, o.f per-face surfaces.
  function box(x0, y0, x1, y1, z0, z1, s, o) {
    if (z1 - z0 <= 0.001) return;
    o = o || {};
    if (!o.free) solid(x0, y0, x1, y1, z0, z1);
    const a = [x0, y0, z0], b = [x1, y1, z1], L = [x1 - x0, y1 - y0, z1 - z0], r = Math.min(o.r || 0, Math.min(L[0], L[1], L[2]) / 2 - 1e-4), seg = o.seg || 1, div = o.div || [1, 1, 1];
    const skip = (o.skip || '') + (z0 <= 0.021 && !o.bend ? 'b' : ''), long = L[0] >= L[1] && L[0] >= L[2] ? 0 : L[1] >= L[2] ? 1 : 2, grain = o.grain === undefined ? long : o.grain;
    const lines = [0, 1, 2].map((k) => gridLines(L[k], r, seg, div[k])), off = ((x0 * 7.31 + y0 * 3.77 + z0 * 5.13) % 1 + 1) % 1;
    FACES.forEach((f) => {
      if (skip.indexOf(f[0]) >= 0) return;
      const ua = f[1], va = f[2], na = f[3], side = f[4], ss = (o.f && o.f[f[0]]) || s, T = TYPES[ss.t], n0 = [0, 0, 0]; n0[na] = side ? 1 : -1;
      const raw = (u, v) => {
        const q = [0, 0, 0]; q[ua] = a[ua] + u * L[ua]; q[va] = a[va] + v * L[va]; q[na] = side ? b[na] : a[na];
        if (r <= 0) return [q, n0];
        const n = [0, 1, 2].map((k) => q[k] - clamp(q[k], a[k] + r, b[k] - r)), l = Math.hypot(n[0], n[1], n[2]) || 1;
        for (let k = 0; k < 3; k++) { n[k] /= l; q[k] = clamp(q[k], a[k] + r, b[k] - r) + n[k] * r; }
        return [q, n];
      };
      const fit = o.fit, tile = T.tile, uv = fit ? (u, v) => [mix(fit[0], fit[2], u), mix(fit[1], fit[3], v)] : tile ? (T.grain ? (u, v) => { const p = a[ua] + u * L[ua], q = a[va] + v * L[va]; return va === grain ? [(q + off) / tile[0], (p + off * 3) / tile[1]] : [(p + off) / tile[0], (q + off * 3) / tile[1]]; } : (u, v) => [(a[ua] + u * L[ua]) / tile[0], (a[va] + v * L[va]) / tile[1]]) : null;
      patch(lines[ua], lines[va], L[ua], L[va], o.bend ? (u, v) => { const q = raw(u, v)[0]; return o.bend(q[0], q[1], q[2]); } : (u, v) => raw(u, v)[0], (u, v) => raw(u, v)[1], ss, { uv, d: o.d, layer: o.layer, hint: !!o.bend });
    });
  }
  const rb = (x0, y0, x1, y1, z0, z1, s, r, o) => box(x0, y0, x1, y1, z0, z1, s, Object.assign({ r: r || 0.006 }, o || {})); // rounded box
  const top = (x0, y0, x1, y1, z, s, o) => box(x0, y0, x1, y1, z - 0.01, z, s, Object.assign({ skip: 'bnswe', free: true }, o || {})); // a flat sheet facing up
  // Turned shape: sections are [r, z] runs going up the outside (and down the inside); each run is smooth, joints between runs are sharp.
  function lathe(x, y, sections, s, o) {
    o = o || {};
    const seg = o.seg || 20, sx = o.sx || 1, sy = o.sy || 1, us = []; for (let i = 0; i <= seg; i++) us.push(i / seg);
    sections.forEach((q) => {
      if (q.length > 4 && !o.raw) q = new THREE.CatmullRomCurve3(q.map((p) => new THREE.Vector3(p[0], p[1], 0)), false, 'centripetal').getPoints((q.length - 1) * 2).map((p) => [Math.max(0, p.x), p.y]);
      const acc = [0]; for (let j = 1; j < q.length; j++) acc.push(acc[j - 1] + Math.hypot(q[j][0] - q[j - 1][0], q[j][1] - q[j - 1][1]));
      const len = acc[acc.length - 1] || 1e-3, vs = acc.map((k) => k / len), rm = Math.max.apply(null, q.map((p) => p[0]));
      const nr = q.map((p, j) => { const a = q[Math.max(0, j - 1)], b = q[Math.min(q.length - 1, j + 1)], dr = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dr, dz) || 1; return [dz / l, -dr / l]; });
      patch(us, vs, 2 * Math.PI * rm, len, (u, v, i, j) => { const t = u * 2 * Math.PI, k = o.flute ? 1 + o.flute[1] * Math.cos(t * o.flute[0]) : 1; return [x + Math.cos(t) * q[j][0] * sx * k, y + Math.sin(t) * q[j][0] * sy * k, q[j][1]]; },
        (u, v, i, j) => { const t = u * 2 * Math.PI, w = o.flute ? o.flute[0] * o.flute[1] * Math.sin(o.flute[0] * t) : 0, a = (Math.cos(t) - Math.sin(t) * w) * nr[j][0] / sx, b = (Math.sin(t) + Math.cos(t) * w) * nr[j][0] / sy, c = nr[j][1], l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l]; }, s, { d: o.d, layer: o.layer });
    });
  }
  function cyl(x, y, rBottom, rTop, z0, z1, s, o) { // o.open leaves the caps out
    o = o || {};
    const run = [[[rBottom, z0], [rTop, z1]]];
    if (!o.open) { if (rTop > 0.002) run.push([[rTop, z1], [0, z1]]); if (z0 > 0.03 && rBottom > 0.002) run.push([[0, z0], [rBottom, z0]]); }
    if (!o.free && Math.max(rTop, rBottom) > 0.05) { const c = Math.max(rTop, rBottom) * 0.8; solid(x - c, y - c, x + c, y + c, z0, z1); }
    lathe(x, y, run, s, Object.assign({ seg: 16 }, o));
  }
  function ball(x, y, z, r, s, o) { o = o || {}; const q = [], n = o.n || 7; for (let k = 0; k <= n; k++) { const t = -Math.PI / 2 + Math.PI * k / n; q.push([Math.max(0, Math.cos(t) * r), z + Math.sin(t) * r * (o.sz || 1)]); } lathe(x, y, [q], s, Object.assign({ seg: 12, raw: true }, o)); }
  function tube(pts, r, s, o) { // smooth pipe through plan points [x, y, z]
    o = o || {};
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal'), n = pts.length === 2 ? 1 : (pts.length - 1) * (o.k || 4), seg = o.seg || 8;
    const q = curve.getPoints(n), len = curve.getLength(), us = [], vs = [], fr = []; let up = new THREE.Vector3(0.31, 0.17, 0.93);
    for (let i = 0; i <= seg; i++) us.push(i / seg); for (let j = 0; j <= n; j++) vs.push(j / n);
    q.forEach((p, j) => { const t = q[Math.min(n, j + 1)].clone().sub(q[Math.max(0, j - 1)]).normalize(), a = up.clone().sub(t.clone().multiplyScalar(up.dot(t))).normalize(); up = a; fr.push([a, new THREE.Vector3().crossVectors(t, a)]); });
    const dir = (u, j) => { const t = u * 2 * Math.PI; return fr[j][0].clone().multiplyScalar(Math.cos(t)).add(fr[j][1].clone().multiplyScalar(Math.sin(t))); };
    const rad = (j) => mix(r, o.r2 === undefined ? r : o.r2, j / n);
    patch(us, vs, 2 * Math.PI * r, len, (u, v, i, j) => { const d = dir(u, j); return [q[j].x + d.x * rad(j), q[j].y + d.y * rad(j), q[j].z + d.z * rad(j)]; }, (u, v, i, j) => { const d = dir(u, j); return [d.x, d.y, d.z]; }, s, { d: o.d, uv: TYPES[s.t].grain ? (u, v) => [v * len / 1.3 + pts[0][0], u * 2 * Math.PI * r / 0.5 + pts[0][1]] : null });
  }
  const steps = (n) => { const a = []; for (let i = 0; i <= n; i++) a.push(i / n); return a; };
  function pillow(w, d, h, s, o) { // soft cushion lying at the origin of the current frame
    const g = steps(8).map((t) => 0.5 - 0.5 * Math.cos(t * Math.PI)), tile = TYPES[s.t].tile || [1, 1];
    [1, -1].forEach((k) => patch(g, g, w, d, (u, v) => { const a = u * 2 - 1, b = v * 2 - 1; return [a * w / 2 * (1 - 0.07 * (1 - b * b)), b * d / 2 * (1 - 0.07 * (1 - a * a)), h / 2 + k * h / 2 * Math.pow(Math.max(0, (1 - Math.pow(a, 4)) * (1 - Math.pow(b, 4))), 0.45)]; },
      () => [0, 0, k], s, { hint: true, uv: (u, v) => [u * w / tile[0], v * d / tile[1]] }));
  }
  function leaf(x, y, z, yaw, len, wid, lift, droop, s, fine) { // arched blade: starts along `lift` (radians from the floor) and bends down by `droop`
    const c = Math.cos(yaw), q = Math.sin(yaw), k = Math.abs(droop) < 0.01 ? 0.01 : droop;
    const run = (v) => (Math.sin(lift) - Math.sin(lift - k * v)) / k * len, rise = (v) => (Math.cos(lift - k * v) - Math.cos(lift)) / k * len, w = (v) => 0.06 + 0.94 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(0.02 + v * 0.98, 0.72))), 0.8);
    patch(fine ? steps(4) : steps(2), fine ? steps(7) : steps(4), wid, len, (u, v) => { const e = (u - 0.5) * wid * w(v), p = run(v); return [x + c * p - q * e, y + q * p + c * e, z + rise(v) + Math.abs(u - 0.5) * wid * 0.32 * w(v)]; }, null, s, { up: [0, 0, 1], uv: (u, v) => [u, v] });
  }
  function leafSplit(x, y, z, yaw, len, wid, lift, droop, s) { // wide leaf with cuts along both edges
    const c = Math.cos(yaw), q = Math.sin(yaw), k = droop, n = 15, run = (v) => (Math.sin(lift) - Math.sin(lift - k * v)) / k * len, rise = (v) => (Math.cos(lift - k * v) - Math.cos(lift)) / k * len;
    const w = (v) => 0.10 + 0.90 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(0.03 + v * 0.97, 0.62))), 0.7), cut = (j) => (j > 2 && j < n - 1 && j % 3 === 0 ? 0.46 : 1);
    patch([0, 0.22, 0.5, 0.78, 1], steps(n), wid, len, (u, v, i, j) => { const f = cut(j), e = clamp((u - 0.5) * wid * w(v), -wid * 0.5 * w(v) * f, wid * 0.5 * w(v) * f), p = run(v); return [x + c * p - q * e, y + q * p + c * e, z + rise(v) + Math.abs(e) * 0.22]; }, (u, v) => { const a = lift - k * v, t = (u - 0.5) * -0.5; return [-Math.sin(a) * c - q * t, -Math.sin(a) * q + c * t, Math.cos(a)]; }, s, { uv: (u, v) => [u, v] });
  }
  function drape(axis, a, b, off, z0, z1, s, wave, amp, phase, layer) { // cloth ribbon with soft folds, `off` metres inside the wall
    if (z1 - z0 <= 0.01 || b - a <= 0.01) return;
    const folds = (b - a) / wave, us = steps(Math.ceil(folds * 8)), vs = [0, 0.12, 0.3, 0.55, 0.8, 1], tile = TYPES[s.t].tile;
    const at = (u, v) => { const w = u * folds * Math.PI * 2 + phase, f = amp * mix(1.12, 0.8, v); return off + f * (0.8 * Math.sin(w) + 0.2 * Math.sin(w * 0.5 + 1.7 + v * 1.4)); };
    patch(us, vs, (b - a) * 1.7, z1 - z0, (u, v) => { const t = mix(a, b, u), h = mix(z0, z1, v), d = at(u, v); return axis === 'x' ? [t, d, h] : [d, t, h]; }, () => (axis === 'x' ? [0, -1, 0] : [1, 0, 0]), s,
      { hint: true, layer, d: 34, uv: (u, v) => [u * (b - a) * 1.7 / tile[0], v * (z1 - z0) / tile[1]] });
  }

  // ---------- finishing: pack the light atlas, then turn buckets into meshes ----------
  const ATLAS_W = 2048;
  function packAtlas() {
    const list = G.charts.map((c, i) => [c, i]).filter((q) => q[0].w).sort((a, b) => b[0].h - a[0].h || b[0].w - a[0].w || a[1] - b[1]);
    let x = 0, y = 0, row = 0, sig = 17;
    list.forEach((q) => {
      const c = q[0], w = c.w + 2, h = c.h + 2;
      if (x + w > ATLAS_W) { x = 0; y += row; row = 0; }
      c.x = x + 1; c.y = y + 1; x += w; row = Math.max(row, h);
      sig = (Math.imul(sig, 31) + c.w * 1009 + c.h * 9176 + q[1]) >>> 0;
    });
    let sum = 0; G.buckets.forEach((b) => { for (let i = 0; i < b.pos.length; i += 3) sum += b.pos[i] + b.pos[i + 1] * 1.7 + b.pos[i + 2] * 2.3; }); // moving a piece changes the sum, so stale light is noticed
    G.atlasH = Math.ceil((y + row) / 64) * 64; G.sig = sig.toString(36) + '-' + list.length + '-' + Math.round(sum * 4);
  }
