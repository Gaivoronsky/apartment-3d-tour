  // ---------- the flat as data: walls, openings, rooms; everything else in the engine reads these lists ----------
  // Plan metres: x to the right, y down the plan, heights from the floor. FLAT comes from data/flat.json (format: references/flat-data.md).
  const FULL = FLAT.height || 2.7, CUT = FLAT.cut || 1.4, DOOR = Math.min(FLAT.door || 2.1, FULL - 0.05), CEIL = FULL - 0.09;
  const LINE = FLAT.line || (FULL > 2.95 ? 2.5 : FULL > 2.6 ? 2.3 : CEIL); // tops of the everyday cabinets; rarely used ones stand above this line
  const KIND = { // what a room of each type gets by default: floor, colour in the zone scheme, cloth of the curtains
    living: ['fWood', 'zCommon', 'drLiving'], kitchen: ['fTile', 'zCommon', 'drLiving'], bed: ['fWood', 'zPrivate', 'drBed'], kid: ['fWood', 'zKid', 'drKid'], office: ['fWood', 'zWork', 'drKid'],
    bath: ['fTile', 'zWet', 'drLiving'], wc: ['fTile', 'zWet', 'drLiving'], laundry: ['fTile', 'zWet', 'drLiving'], hall: ['fEntry', 'zEntry', 'drLiving'], ward: ['fWood', 'zStorage', 'drBed'], store: ['fTile', 'zStorage', 'drLiving'], balcony: ['fEntry', 'zEntry', 'drLiving']
  }, WET = { bath: 1, wc: 1, laundry: 1 };
  const ROOMS = (FLAT.rooms || []).map((r, i) => Object.assign({ index: i + 1, type: 'living', name: r.id, area: 0 }, r)); // the engine's number of a room is index; 0 is "outside every room"
  ROOMS.forEach((r) => { r.size = r.rects.reduce((s, q) => s + (q[2] - q[0]) * (q[3] - q[1]), 0); r.box = [Math.min.apply(null, r.rects.map((q) => q[0])), Math.min.apply(null, r.rects.map((q) => q[1])), Math.max.apply(null, r.rects.map((q) => q[2])), Math.max.apply(null, r.rects.map((q) => q[3]))]; const b = r.rects.slice().sort((a, c) => (c[2] - c[0]) * (c[3] - c[1]) - (a[2] - a[0]) * (a[3] - a[1]))[0]; r.main = b; r.at = r.label || [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; r.ceil = Math.min(r.ceiling || FULL, FULL); });
  const roomAt = (x, y, grow) => ROOMS.find((r) => r.rects.some((q) => x >= q[0] - (grow || 0) && x <= q[2] + (grow || 0) && y >= q[1] - (grow || 0) && y <= q[3] + (grow || 0))) || null;
  const WALLS = (FLAT.walls || []).map((w) => ({ b: w.slice(0, 4), out: w[4] !== 'in' }));
  const spanOf = (list) => [Math.min.apply(null, list.map((q) => q[0])), Math.min.apply(null, list.map((q) => q[1])), Math.max.apply(null, list.map((q) => q[2])), Math.max.apply(null, list.map((q) => q[3]))];
  const OUTER = spanOf(WALLS.map((w) => w.b)), MIDX = (OUTER[0] + OUTER[2]) / 2, MIDY = (OUTER[1] + OUTER[3]) / 2, WIDE = Math.max(OUTER[2] - OUTER[0], OUTER[3] - OUTER[1]);
  // Openings: `at` is the hole in the wall [x0, y0, x1, y1] over the whole thickness. Each gets a frame of its own: the origin in the middle of the hole
  // on the wall face that looks into the room, local x along the wall, local y out of the room.
  const DEG = { n: 0, e: 90, s: 180, w: 270 }, VEC = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
  const OPEN = (FLAT.openings || []).map((o, i) => {
    const b = o.at, wx = b[2] - b[0], wy = b[3] - b[1], X = o.axis ? o.axis === 'x' : wx >= wy, cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, w = X ? wx : wy, t = X ? wy : wx, probe = t / 2 + 0.12;
    const p = X ? ['n', 's'] : ['w', 'e'], R = p.map((d) => roomAt(cx + VEC[d][0] * probe, cy + VEC[d][1] * probe, 0.06)), q = { type: 'door', i, X, w, t, cx, cy, b, sides: p, rooms: R };
    Object.assign(q, o); q.a = X ? b[0] : b[1]; q.z = X ? b[2] : b[3];
    const glazed = q.type === 'window' || q.type === 'balcony'; if (glazed) { q.sill = q.sill === undefined ? (q.type === 'balcony' ? 0.03 : 0.85) : q.sill; q.head = Math.min(q.head || q.sill + (q.type === 'balcony' ? 2.15 : 1.5), FULL - 0.04); }
    else q.head = q.type === 'arch' && !q.head ? FULL : Math.min(q.head || DOOR, FULL);
    q.sill = q.sill || 0; const inner = q.into || (!R[0] ? p[1] : !R[1] ? p[0] : R[0].type === 'balcony' ? p[1] : p[0]); q.into = inner; q.room = R[p.indexOf(inner)] || R[0] || R[1]; q.outer = p[1 - p.indexOf(inner)]; q.street = glazed && !R[p.indexOf(q.outer)]; q.glazed = glazed;
    const v = VEC[inner]; q.ox = cx + v[0] * t / 2; q.oy = cy + v[1] * t / 2; q.deg = DEG[inner]; if (glazed && !q.mullions) q.mullions = w > 2.1 ? [1 / 3, 2 / 3] : w > 1.05 ? [0.5] : []; return q;
  });
  const GLAZED = OPEN.filter((o) => o.glazed), ENTRY = OPEN.find((o) => o.type === 'entry') || null;
  ROOMS.forEach((r) => { r.dark = !GLAZED.some((o) => o.rooms.indexOf(r) >= 0) && r.daylight !== true; }); // rooms without windows are lit by their lamps at noon too
  const LAYOUTS = (FLAT.layouts && FLAT.layouts.length ? FLAT.layouts : [{ id: 'base', name: tr('Layout'), items: [] }]); if (!LAYOUTS.some((l) => l.id === state.plan)) state.plan = LAYOUTS[0].id;
  const layoutOf = (id) => LAYOUTS.find((l) => l.id === id) || LAYOUTS[0], itemsOf = (id) => (FLAT.items || []).concat(layoutOf(id).items || []);
  const roomName = (r) => ((layoutOf(state.plan).rooms || {})[r.id] || {}).name || r.name, roomType = (r, plan) => ((layoutOf(plan || state.plan).rooms || {})[r.id] || {}).type || r.type;

  // straight pieces of a room's outline that have a wall behind them, without its openings: [axis, from, to, line, direction into the room]
  const cutOut = (list, a, b) => { const r = []; list.forEach((s) => { if (b <= s[0] || a >= s[1]) { r.push(s); return; } if (a > s[0]) r.push([s[0], a]); if (b < s[1]) r.push([b, s[1]]); }); return r; };
  function outline(r, skips) { // skips(o): true when the opening o breaks the line
    const res = [];
    r.rects.forEach((q) => [['x', q[0], q[2], q[1], 1], ['x', q[0], q[2], q[3], -1], ['y', q[1], q[3], q[0], 1], ['y', q[1], q[3], q[2], -1]].forEach((e) => {
      const X = e[0] === 'x', line = e[3], back = line - e[4] * 0.03, on = []; let free = [[e[1], e[2]]];
      WALLS.forEach((w) => { const b = w.b, lo = X ? b[1] : b[0], hi = X ? b[3] : b[2]; if (back > lo - 0.012 && back < hi + 0.012) on.push(X ? [b[0], b[2]] : [b[1], b[3]]); });
      on.forEach((s) => { free = cutOut(free, s[0] - 0.005, s[1] + 0.005); }); let keep = [[e[1], e[2]]]; free.forEach((s) => { keep = cutOut(keep, s[0], s[1]); });
      OPEN.forEach((o) => { if (o.X !== X || !skips(o)) return; const lo = X ? o.b[1] : o.b[0], hi = X ? o.b[3] : o.b[2]; if (back > lo - 0.05 && back < hi + 0.05) keep = cutOut(keep, o.a, o.z); });
      keep.forEach((s) => { if (s[1] - s[0] > 0.03) res.push([e[0], s[0], s[1], line, e[4]]); });
    }));
    return res;
  }
