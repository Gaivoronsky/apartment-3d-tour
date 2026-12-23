  // ---------- scenes: the flat with baked light, the zone scheme with live light, the surroundings ----------
  const sceneIn = new THREE.Scene(), sceneZone = new THREE.Scene(), sceneOut = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200), farCam = new THREE.PerspectiveCamera(72, 1, 0.5, 6000);
  const hemi = new THREE.HemisphereLight(0xe4eaff, 0x23252f, 0.82), sun = new THREE.DirectionalLight(0xffffff, 0.72);
  sun.position.set(MIDX - WIDE * 0.4, 15, MIDY - WIDE * 0.7); sun.target.position.set(MIDX, 0, MIDY); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -WIDE * 0.85, right: WIDE * 0.85, top: WIDE * 0.85, bottom: -WIDE * 0.85, near: 1, far: 50 }); sun.shadow.bias = -0.0006;
  sceneZone.add(hemi, sun, sun.target);

  // ---------- baked light ----------
  // Each model has a light atlas computed offline by a path tracer and kept next to this page in light/<design>-<layout>/: value = irradiance / pi = scale * texel^2.
  // `cut-sky` and `full-dusk` are the light of the sky alone, `full-shut` the same through closed curtains, `*-lamp` is all lamps; the page mixes them by the hour and adds the sun itself (80_sun.js). If a map does not match the geometry
  // (its signature differs), the interior falls back to live lights, so the model can still be edited without re-baking.
  const layerSet = () => ({ ka: { value: new THREE.Vector3() }, kb: { value: new THREE.Vector3() }, a: { value: null }, b: { value: null }, sun: { value: new THREE.Vector3() }, back: { value: new THREE.Vector3() }, night: { value: new THREE.Vector3() }, wet: { value: 1 }, norm: { value: 1 } }), LIGHT = { cut: layerSet(), full: layerSet() }, PAGE = { value: new THREE.Color(1, 1, 1) };
  const MAPS = {}; // design/name -> { tex, scale, sig }
  const INDEX = /*LIGHT_INDEX*/{}; // design -> [{ name, scale, sig }]; the pictures are light/<design>/<name>.webp
  const waiting = {}; let loaded = 0; const progress = (p) => { const b = document.getElementById('splash-bar'); if (b) b.style.width = (p || 6 + 11 * ++loaded) + '%'; };
  function loadMaps(look) { // fetched once per design; a picture that does not arrive leaves the design on live light
    return waiting[look] || (waiting[look] = Promise.all((INDEX[look] || []).map((m) => fetch('light/' + look + '/' + m.name + '.webp').then((r) => { if (!r.ok) throw new Error(r.status + ' ' + m.name); return r.blob(); }).then((blob) => new Promise((done, fail) => {
      progress();
      const img = new Image(), url = URL.createObjectURL(blob);
      img.onload = () => { const t = new THREE.Texture(img); t.flipY = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; MAPS[look + '/' + m.name] = { tex: t, scale: m.scale, sig: m.sig }; URL.revokeObjectURL(url); done(); };
      img.onerror = fail; img.src = url;
    })))).catch((e) => { console.warn('Baked light for "' + look + '" did not load: ' + e.message); delete waiting[look]; }));
  }
  const PAR = { value: 0 }, LIFT = { value: 0 },  SUNNY = new THREE.Vector3(-0.45, 0.75, -0.48);
  function bakedShader(kind, box, soft, two, plain) { // swaps three.js' light-map step for the two-layer mix and box-projected room reflections
    return function (shader) {
      const L = LIGHT[kind];
      Object.assign(shader.uniforms, { lmA: L.a, lmB: L.b, lmKa: L.ka, lmKb: L.kb, uPar: PAR, uLift: LIFT, uLo: { value: box[0] }, uHi: { value: box[1] }, uAt: { value: box[2] }, uDir: { value: SUNNY }, uSunC: L.sun, uSunD: SUNRAY.d, uSunM: SUNRAY.m, uSunMap: SUNRAY.map, uPlan: SUNRAY.plan, uPlanBox: SUNRAY.box, uWinA: SUNRAY.winA, uWinB: SUNRAY.winB, uFree: SUNRAY.free, uBounceC: L.back, uNight: L.night, uTwo: { value: two || 0 }, uWet: L.wet, uSkyN: L.norm, uPage: PAGE });
      shader.vertexShader = shader.vertexShader.replace('void main() {', 'varying vec3 vWP;\nvoid main() {').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'varying vec3 vWP;\nuniform sampler2D lmA, lmB; uniform vec3 lmKa, lmKb, uLo, uHi, uAt, uDir; uniform float uPar, uLift; uniform vec3 uPage;\n' + SUNPARS + 'void main() {')
        .replace('#include <lights_fragment_maps>', [
          'vec3 la = texture2D(lmA, vUv2).rgb, lb = texture2D(lmB, vUv2).rgb;',
          'vec3 gN = inverseTransformDirection(geometryNormal, viewMatrix); vec4 plan = texture2D(uPlan, (vWP.xz + gN.xz * 0.08 - uPlanBox.xy) * uPlanBox.zw);',
          'vec3 glow = la * la * lmKa + lb * lb * lmKb * (1.0 + (uWet - 1.0) * plan.g);', SUNLINES, // the windowless rooms keep a lamp on by day
          'glow *= pow(dot(glow, vec3(0.3, 0.59, 0.11)) + 0.012, -uLift);', // opens up the shadows the way a camera exposure blend does
          'glow *= clamp(1.0 + 1.1 * dot(normal - geometryNormal, normalize((viewMatrix * vec4(uDir, 0.0)).xyz)), 0.55, 1.5);',
          soft ? 'if (lmKb.r > 0.0) glow *= 2.3 / (1.0 + dot(glow, vec3(0.3, 0.59, 0.11)) * 1.15);' : '', // lamp shades keep their colour instead of burning out
          'irradiance += glow * PI;',
          'vec3 rv = reflect(-geometry.viewDir, geometry.normal);',
          'float rg = material.specularRoughness; rv = normalize(mix(rv, geometry.normal, rg * rg)); rv = inverseTransformDirection(rv, viewMatrix);',
          'vec3 far3 = max((uHi - vWP) / rv, (uLo - vWP) / rv); float hit = max(0.0, min(min(far3.x, far3.y), far3.z));',
          'rv = mix(rv, vWP + rv * hit - uAt, uPar);',
          'float lum = dot(glow, vec3(0.3, 0.59, 0.11));',
          'radiance += textureCubeUV(envMap, rv, rg).rgb * envMapIntensity * mix(1.0, clamp(lum * 5.0 + 0.12, 0.0, 1.0), 0.85);'
        ].join('\n'));
      if (plain) shader.fragmentShader = shader.fragmentShader.replace('#include <tonemapping_fragment>', '{ vec3 ga = texture2D(lmA, vUv2).rgb, gb = texture2D(lmB, vUv2).rgb; gl_FragColor.rgb = uPage * mix(0.42, 1.0, clamp(dot(ga * ga, vec3(0.33)) * uSkyN, 0.0, 1.0)) + gb * gb * lmKb * uPage * 0.35; }'); // the ground under the model is the page itself, darker close to the walls
    };
  }
  const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const ROOM_BOX = [[v3(OUTER[0] - 9, -1, OUTER[1] - 9), v3(OUTER[2] + 9, 9, OUTER[3] + 9), v3(MIDX, 1.5, MIDY)]].concat(ROOMS.map((r) => [v3(r.box[0], 0, r.box[1]), v3(r.box[2], r.ceil, r.box[3]), v3((r.main[0] + r.main[2]) / 2, 1.55, (r.main[1] + r.main[3]) / 2)])); // reflection boxes: low corner, high corner, where the reflection picture is taken (three axes: x, height, plan y)
  const texCache = {}, tex = (name, srgb) => texCache[name] || (texCache[name] = texOf(TEX[name], srgb));
  const MATS = {}, lampMats = { spot: [] };
  let blank = null, studio = null;
  function materialFor(b, kind, styled, baked) {
    const T = TYPES[b.type], room = baked ? b.room : 0, key = [b.type, room, kind, styled, baked].join('|');
    if (MATS[key]) return MATS[key];
    let m; const two = T.two ? THREE.DoubleSide : THREE.FrontSide;
    if (b.type === 'ground' && styled && !baked) { m = new THREE.MeshBasicMaterial({ alphaMap: tex('fade'), transparent: true, depthWrite: false, toneMapped: false }); m.color = PAGE.value; } // before the light is worked out the ground is the page itself
    else if (T.kind === 'glass') m = styled ? new THREE.MeshStandardMaterial({ color: 0xbfd4dc, roughness: 0.04, metalness: 0.0, transparent: true, opacity: 0.13, envMap: studio, envMapIntensity: 3, depthWrite: false }) : new THREE.MeshLambertMaterial({ color: 0x86bfe6, transparent: true, opacity: 0.26, depthWrite: false });
    else if (T.kind === 'flat') m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    else if (T.kind === 'lamp') { m = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, side: two }); if (T.map) { m.map = tex(T.map, true); m.toneMapped = false; } else if (styled) lampMats[b.type].push(m); }
    else if (!styled) m = new THREE.MeshLambertMaterial({ vertexColors: true, side: two, transparent: b.type === 'sheer', opacity: b.type === 'sheer' ? 0.42 : 1, depthWrite: b.type !== 'sheer' });
    else {
      m = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: T.r, metalness: T.m || 0, side: two, map: tex(T.map || 'white', true), envMap: studio, envMapIntensity: T.env, dithering: true });
      if (T.nrm) { m.normalMap = tex(T.nrm); m.normalScale.set(T.ns, T.ns); }
      if (b.type === 'ground') { m.transparent = true; m.alphaMap = tex('fade'); m.depthWrite = false; }
      if (T.cut) { m.alphaTest = 0.42; m.map.premultiplyAlpha = false; }
      if (T.opacity) { m.transparent = true; m.opacity = T.opacity; m.depthWrite = false; }
      if (baked) { m.lightMap = blank; const soft = b.type === 'shade', plain = b.type === 'ground'; if (plain) m.toneMapped = false; m.onBeforeCompile = bakedShader(kind, ROOM_BOX[room], soft, T.two, plain); m.customProgramCacheKey = () => (plain ? 'baked-ground' : soft ? 'baked-soft' : 'baked'); m.userData.room = room; }
    }
    return (MATS[key] = m);
  }

  // ---------- models are built once each and then only shown or hidden ----------
  const MODELS = {};
  const idOf = (look, plan) => look + '-' + plan, planId = () => idOf(state.look, state.plan), ALLROOMS = ROOMS.map((r) => r.index), MIDCUT = Math.min(2.38, FULL - 0.35); // the folder of the baked light: design-layout
  function getModel(kind, styled) { // kind: 'cut' (walls cut at 1.4 m) or 'full'
    const look = styled ? state.look : LOOKLIST[0], id = idOf(look, state.plan), key = kind + '|' + (styled ? '' : 'z-') + id;
    if (MODELS[key]) return MODELS[key];
    const g = buildModel(kind === 'cut' ? CUT : FULL, styled, look, state.plan), day = MAPS[id + '/' + (kind === 'cut' ? 'cut-sky' : 'full-dusk')], lamp = MAPS[id + '/' + kind + '-lamp'], baked = styled && !!day && !!lamp && day.sig === g.sig;
    const group = new THREE.Group(), layers = {}, caps = [];
    if (styled && !baked && day) console.warn('Baked light does not match the model (' + g.sig + '), using live light');
    g.buckets.forEach((b) => {
      const n = b.pos.length / 3, uv2 = new Float32Array(n * 2), geo = new THREE.BufferGeometry();
      for (let i = 0; i < n; i++) { const c = g.charts[b.ch[i]]; uv2[i * 2] = (c.x + 0.5 + b.lu[i * 2] * (c.w - 1)) / ATLAS_W; uv2[i * 2 + 1] = (c.y + 0.5 + b.lu[i * 2 + 1] * (c.h - 1)) / g.atlasH; }
      geo.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2)); geo.setAttribute('uv2', new THREE.BufferAttribute(uv2, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
      geo.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(b.idx, 1) : new THREE.Uint16BufferAttribute(b.idx, 1));
      const m = new THREE.Mesh(geo, materialFor(b, kind, styled, baked)); m.userData.type = b.type; m.userData.layer = b.layer; const see = TYPES[b.type].kind || b.type === 'sheer';
      m.castShadow = !baked && !see && b.layer !== 'ceil' && b.layer !== 'ground'; m.receiveShadow = !baked && !see;
      m.renderOrder = b.type === 'glass' ? 1 : b.type === 'sheer' ? 2 : 0;
      if (!TYPES[b.type].two && !TYPES[b.type].kind) { const c = new THREE.Mesh(geo, capMat); c.visible = false; m.add(c); caps.push(c); }
      group.add(m); (layers[b.layer] = layers[b.layer] || []).push(m);
    });
    return (MODELS[key] = { key, look, id, kind, styled, baked, group, layers, caps, solids: g.solids, stat: { charts: g.charts.length, atlas: g.atlasH, sig: g.sig } });
  }
  let model = null, live = false;
  const capMat = new THREE.MeshBasicMaterial({ color: lin(0x4b4d57), side: THREE.BackSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -4 }); // the inside of a cut solid, drawn flat like on a section drawing
  // ---------- cuts: a vertical section or a horizontal slice of the full-height model ----------
  const fullKind = () => walk.on || state.wall !== 'cut' || !!state.sec || !!state.fac;
  function setCut() {
    const v = !walk.on && state.sec ? VIEWS[state.sec].cut : null, flat = !walk.on && !v && !state.fac && state.wall !== 'cut';
    renderer.clippingPlanes = v ? v.map((q) => new THREE.Plane(new THREE.Vector3(q[0], 0, q[1]), q[2])) : flat ? [new THREE.Plane(new THREE.Vector3(0, -1, 0), state.wall === 'mid' ? MIDCUT : CEIL - 0.015)] : [];
    if (model) model.caps.forEach((c) => { c.visible = !!(v || flat); });
  }
  let turn = 0;
  function setLook(look, plan) { // fetch the light of a design first, then swap the model; the old one stays on screen meanwhile
    const my = ++turn, wait = document.getElementById('wait'), slow = setTimeout(() => { if (my === turn) { wait.textContent = tr('Loading the design: {0}…', LOOKS[look].title); wait.hidden = false; } }, 120);
    plan = plan || state.plan; return loadMaps(idOf(look, plan)).then(() => new Promise((go) => setTimeout(go, 20))).then(() => {
      clearTimeout(slow); if (my !== turn) return; ghost(); state.look = look; state.plan = plan; planTexts(); dropOthers(planId()); showModel(); wait.hidden = true;
      if (walk.on) { setEnv(null); if (blocked(walk.x, walk.y)) { standAt(HALLSPOT); } }
    });
  }
  function dropOthers(id) { // free the memory of designs that are not on screen
    Object.keys(MODELS).forEach((k) => { const M = MODELS[k]; if (!M.styled || M.id === id) return; if (M.group.parent) M.group.parent.remove(M.group); M.group.children.forEach((m) => m.geometry.dispose()); delete MODELS[k]; });
    Object.keys(MAPS).forEach((k) => { if (k.split('/')[0] !== id) { MAPS[k].tex.dispose(); } });
  }
  function showModel() {
    const styled = state.style === 'interior', kind = fullKind() ? 'full' : 'cut', M = getModel(kind, styled);
    if (model) model.group.parent && model.group.parent.remove(model.group);
    model = M; live = !M.baked; (live ? sceneZone : sceneIn).add(M.group);
    if (live) { // light for the scheme, or for an interior without matching baked maps
      if (!styled) { hemi.color.setHex(0xe4eaff); hemi.groundColor.setHex(0x23252f); if (walk.on) hemi.groundColor.setHex(0x7d808c); hemi.intensity = 0.82 + (walk.on ? 0.14 : 0); sun.color.setHex(0xffffff); sun.intensity = 0.72; }
      renderer.shadowMap.needsUpdate = true;
    }
    const vis = (name, on) => (M.layers[name] || []).forEach((m) => { m.visible = on; });
    vis('ceil', walk.on || !!state.sec || !!state.fac); setCut(); if (FACE.some((f) => f.o.basket)) { const b = flatBaskets(), show = !walk.on && !state.fac; if (b.parent) b.parent.remove(b); if (show) (live ? sceneZone : sceneIn).add(b); } vis('open', state.curtains === 'open'); vis('closed', state.curtains === 'closed');
    applyLight(); dirty = true;
  }

  // ---------- light for the hour: the sky, the lamps and the sun ----------
  const SKYK = [[40, 1.08, 0], [20, 1, 0], [8, 0.72, 0], [2, 0.40, 0.6], [-2, 0.14, 1], [-5, 0, 1], [-9, 0, 0.45], [-14, 0, 0.16], [-18, 0, 0.10]]; // how much of the day's and of the dusk's exposure the light of the sky gets
  function applyLight() {
    const el = NOW.el, shut = state.curtains === 'closed', q = planId() + '/', K = ramp(SKYK, el), dark = 1 - smooth(el, -6, 4), up = 1 - smooth(el, 0, 9), auto = state.lamps === 'auto', off = state.lamps === 'off';
    const lit = litRooms(NOW), any = Object.keys(lit).length > 0 && NOW.open > 0.02, ray = beamColor(el), pass = state.curtains === 'off' ? 1 : 0.62;
    const sunny = any && !live && !!MAPS[q + 'full-dusk'] && !!MAPS[q + 'full-lamp'] && castSun(); SUNRAY.d.value.copy(NOW.dir);
    { const d = NOW.dir, at = [0].concat(ROOMS.map(() => 0)); if (sunny) PANES.forEach((p) => { const c = facing(p, d); if (c <= 0.05 || (!p.street && !lit[p.r.id])) return; const free = p.street ? clearSun(el, NOW.az, p.o.outer) * (p.porch && !lit[p.r.id] ? 0 : 1) : 0.6; at[p.r.index] += p.o.w * (p.o.head - p.o.sill) * c * smooth(c, 0.05, 0.35) * free * (shut ? 0.22 : 1); }); planMap.fill(at.map((v, i) => { const r = ROOMS[i - 1]; return r ? v / (r.size * 1.2 + 1.2 * (r.box[2] - r.box[0] + r.box[3] - r.box[1]) * r.ceil) : 0; })); } // window area turned to the sun against all the surfaces of the room
    ['cut', 'full'].forEach((k) => {
      const L = LIGHT[k], E = Object.assign({}, EXPO[k], (EXPO[state.look] || EXPO[LOOKS[state.look].base] || {})[k], (LOOKS[state.look].exposure || {})[k]), a = (k === 'full' && MAPS[q + (shut ? 'full-shut' : 'full-dusk')]) || MAPS[q + (k === 'cut' ? 'cut-sky' : 'full-dusk')], b = MAPS[q + k + '-lamp']; if (!a || !b) return;
      L.a.value = a.tex; L.b.value = b.tex; const eye = off ? 1 + 3 * dark : 1;
      const c = [0, 1, 2].map((i) => (E.day[i] * K[0] + E.dusk[i] * K[1]) * eye); L.ka.value.set(c[0], c[1], c[2]).multiplyScalar(a.scale);
      const l = off ? 0 : auto ? mix(E.lampDay, E.lampEve, up) : E.lampEve; L.night.value.set(0.016, 0.021, 0.034).multiplyScalar(off && !state.fac ? dark : 0); L.kb.value.set(l, l, l).multiplyScalar(b.scale); L.wet.value = k === 'full' && !off ? Math.max(l, 0.21 * E.day[1]) / l : 1; L.norm.value = k === 'full' ? a.scale / 0.022 : a.scale / 0.80;
      const s = sunny ? pass * (E.sun || E.day[1]) : 0; L.sun.value.set(ray[0], ray[1], ray[2]).multiplyScalar(s); L.back.value.set(mix(ray[0], ray[1], 0.35) * 0.51, ray[1] * 0.46, mix(ray[2], ray[1], 0.35) * 0.39).multiplyScalar(s * (k === 'full' ? 1.3 : 0.4));
    });
    const glowing = off ? 0.25 : auto ? mix(2.2, 5, up) : 5; lampMats.spot.forEach((m) => m.color.setRGB(1, 1, 1).multiplyScalar(glowing));
    if (state.fac) { const L = LIGHT.full, d = smooth(el, -3, 6); L.ka.value.multiplyScalar(mix(0.5, 0.16, d)); L.sun.value.multiplyScalar(0.3); L.back.value.multiplyScalar(0.2); L.kb.value.multiplyScalar(mix(1, 0.5, d)); } // rooms seen from the street are darker than the street by day
    if (baskets) { const k = mix(0.30, 1, smooth(el, -8, 10)); baskets.children.forEach((o) => { o.material.color.copy(o.material.userData.base).multiplyScalar(k); }); }
    LIFT.value = fullKind() ? mix(0.16, 0.36, smooth(el, -3, 12)) : 0.08;
    if (out && (walk.on || state.fac)) dressOutside();
    if (live && state.style === 'interior') { const lamps = lampsLit(), day = smooth(el, -4, 14); hemi.color.setRGB(1, 0.95, 0.89).lerp(new THREE.Color(lamps ? 0xffc890 : 0x6a7fc0), 1 - day); hemi.groundColor.setHex(0xa89e90); hemi.intensity = mix(lamps ? 0.42 : 0.16, 0.5, day); sun.color.setHex(0xfff0dc); sun.intensity = mix(lamps ? 0.22 : 0.08, 0.8, day); } // no light worked out yet: a plain substitute
    if (!CK.moving) stale = ALLROOMS.slice(); dirty = true;
  }
  const EXPO = { // exposure of the layers; a design can override any value. `sun` is the exposure of direct sunlight, the same as `day` when not given
    walnut: { cut: { lampEve: 4.4, day: [1.25, 1.25, 1.25], dusk: [0.17, 0.20, 0.28] }, full: { lampEve: 3.0, day: [8.4, 8.6, 9.0], dusk: [0.8, 1.05, 1.6] } }, loft: { cut: { lampEve: 4.8, day: [1.3, 1.3, 1.3], dusk: [0.18, 0.21, 0.29] }, full: { lampEve: 3.6, day: [11, 11.2, 11.6], dusk: [0.9, 1.15, 1.8] } }, mix: { cut: { lampEve: 3.8, day: [1.15, 1.15, 1.15], dusk: [0.17, 0.20, 0.28] }, full: { lampEve: 2.7, day: [7.8, 8.0, 8.4], dusk: [0.7, 0.95, 1.5] } },
    cut: { day: [1.04, 1.04, 1.04], dusk: [0.10, 0.13, 0.20], lampDay: 0.25, lampEve: 1.6, sun: 3.0 },
    full: { day: [6.6, 6.8, 7.1], dusk: [0.45, 0.62, 1.0], lampDay: 0.2, lampEve: 1.75 }
  };

  // ---------- reflections: a soft studio for the model view, a snapshot of every room for the walk ----------
  let pmrem = null, roomEnv = [], stale = [];
  function makeStudio() {
    pmrem = new THREE.PMREMGenerator(renderer);
    const s = new THREE.Scene(), c = canvasOf(64, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#ffffff'); q.addColorStop(0.35, '#c9ccd4'); q.addColorStop(0.5, '#7d7f88'); q.addColorStop(1, '#2a2a30'); g.fillStyle = q; g.fillRect(0, 0, w, h); });
    s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.MeshBasicMaterial({ map: texOf(c, true), side: THREE.BackSide })));
    const lampM = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.8, 4.5) }); [[-9, 9, -6, 6, 3], [8, 11, 4, 4, 4]].forEach((p) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(p[3], p[4]), lampM); m.material.side = THREE.DoubleSide; m.position.set(p[0], p[1], p[2]); m.lookAt(0, 0, 0); s.add(m); });
    studio = pmrem.fromScene(s, 0.02, 0.1, 60).texture;
  }
  function snapRoom() { // a picture of one room for its own reflections, so a floor or a mirror shows this very room with its windows; one room per frame
    const here = walk.room + 1, i = stale.splice(Math.max(0, stale.indexOf(here)), 1)[0];
    const M = MODELS['full|' + planId()]; if (!M || !M.baked) return;
    const half = renderer.extensions.has('EXT_color_buffer_half_float') || renderer.extensions.has('EXT_color_buffer_float'), rt = new THREE.WebGLCubeRenderTarget(256, { type: half ? THREE.HalfFloatType : THREE.UnsignedByteType, format: THREE.RGBAFormat }), eye = new THREE.CubeCamera(0.05, 3000, rt), tm = renderer.toneMapping, par = PAR.value;
    renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = false; PAR.value = 0;
    setEnv(null);
    {
      eye.position.copy(ROOM_BOX[i][2]); eye.updateMatrixWorld(true);
      eye.children.forEach((c, f) => { renderer.setRenderTarget(rt, f); renderer.clear(); if (!ROOMS[i - 1].dark) outside(c); renderer.clearDepth(); renderer.render(sceneIn, c); });
      if (roomEnv[i]) roomEnv[i].dispose();
      roomEnv[i] = pmrem.fromCubemap(rt.texture);
    }
    renderer.setRenderTarget(null); rt.dispose(); renderer.toneMapping = tm; PAR.value = par;
    setEnv(roomEnv); dirty = true;
  }
  function setEnv(list) { Object.keys(MATS).forEach((k) => { const m = MATS[k], r = m.userData.room; if (m.envMap && r !== undefined) m.envMap = list && list[r] ? list[r].texture : studio; }); }

  // ---------- labels ----------
  const LABELS = ROOMS.concat((FLAT.labels || []).map((q) => ({ name: q[0], note: q[1] || '', at: [q[2], q[3]], go: q[4] ? 'r:' + q[4] : '', free: 1 }))).sort((a, b) => (b.size || 0) - (a.size || 0)).map((r) => { // the larger rooms first: where two labels would overlap, the later one hides until the model is closer
    const el = document.createElement('div'); el.className = 'lbl'; el.textContent = r.free ? r.name : roomName(r); const sub = r.note || (r.area ? tr('{0} m²', String(r.area).replace('.', tr('.'))) : '');
    if (sub) { const s = document.createElement('span'); s.textContent = sub; el.appendChild(s); }
    labelBox.appendChild(el); return { el, r, x: r.at[0], y: r.at[1], w: 0, h: 0, go: r.free ? r.go : 'r:' + r.id };
  });
  const vp = new THREE.Vector3(), nameBox = document.createElement('div'); nameBox.className = 'names'; nameBox.hidden = true; labelBox.parentNode.insertBefore(nameBox, labelBox.nextSibling);
  function placeLabels() {
    labelBox.hidden = !state.labels || walk.on || !!state.sec || !!state.fac; if (labelBox.hidden) return;
    const w = stage.clientWidth, h = stage.clientHeight, z = state.wall === 'cut' ? 1.55 : 1.2, taken = [];
    LABELS.forEach((l) => {
      vp.set(l.x, z, l.y).project(camera);
      if (!l.w) { l.el.style.visibility = ''; l.w = l.el.offsetWidth; l.h = l.el.offsetHeight; }
      const x = (vp.x + 1) / 2 * w, y = (1 - vp.y) / 2 * h, clash = taken.some((q) => Math.abs(q[0] - x) < (q[2] + l.w) / 2 + 2 && Math.abs(q[1] - y) < (q[3] + l.h) / 2 + 2);
      const visible = vp.z < 1 && x > shown.L - 4 && x < w + 8 && y > shown.T - 6 && y < h - (phone() && !panel.hidden ? shown.B : 0) && !clash; l.on = visible; l.sx = x; l.sy = y;
      l.el.style.visibility = visible ? '' : 'hidden';
      if (visible) { taken.push([x, y, l.w, l.h]); l.el.style.transform = 'translate(-50%,-50%) translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)'; }
    });
  }

  // from outside: a line round the flat's two facades and a tag, drawn over the picture
  const mark = document.getElementById('mark'), markTag = document.getElementById('mark-tag');
  const MARKS = Object.values(FACE.reduce((o, f) => { const k = f.dir + Math.round(f.plane * 5), X = f.dir === 'n' || f.dir === 's', q = o[k] || (o[k] = { f, X, lo: 1e9, hi: -1e9 }); q.lo = Math.min(q.lo, f.a - 0.35); q.hi = Math.max(q.hi, f.z + 0.35); return o; }, {})).map((q) => ({ v: q.f.v, a: q.X ? [q.lo, q.f.plane] : [q.f.plane, q.lo], b: q.X ? [q.hi, q.f.plane] : [q.f.plane, q.hi] })); // the pieces of facade the flat looks from
  function markFlat() {
    const on = !!state.fac && state.labels; mark.hidden = markTag.hidden = !on; mark.style.display = on ? '' : 'none'; if (!on) return;
    const w = stage.clientWidth, h = stage.clientHeight, c = camera.position, P = (x, y, z) => { vp.set(x, y, z).project(camera); return [(vp.x + 1) / 2 * w, (1 - vp.y) / 2 * h, vp.z]; }, y0 = -0.12, y1 = FULL + 0.28;
    const clear = (x, y, z) => !HOUSES.some((b) => { let lo = 0.001, hi = 0.985; for (const q of [[c.x, x, b[0], b[1]], [c.y, y, GROUND, b[4]], [c.z, z, b[2], b[3]]]) { const d = q[1] - q[0]; if (Math.abs(d) < 1e-6) { if (q[0] < q[2] || q[0] > q[3]) return false; continue; } let a = (q[2] - q[0]) / d, e = (q[3] - q[0]) / d; if (a > e) [a, e] = [e, a]; lo = Math.max(lo, a); hi = Math.min(hi, e); } return lo < hi; });
    const ahead = (x, z) => P(x, 1.7, z)[2] < 1, sides = MARKS.map((q) => { const cx = (q.a[0] + q.b[0]) / 2, cz = (q.a[1] + q.b[1]) / 2; return (c.x - cx) * q.v[0] + (c.z - cz) * q.v[1] > 0.5 && ahead(q.a[0], q.a[1]) && ahead(q.b[0], q.b[1]) && clear(cx + q.v[0] * 0.05, 1.7, cz + q.v[1] * 0.05) ? q : null; }).filter(Boolean);
    const pts = sides.map((q) => 'M' + [[q.a, y0], [q.b, y0], [q.b, y1], [q.a, y1]].map((p) => P(p[0][0], p[1], p[0][1]).slice(0, 2).map((v) => v.toFixed(1)).join(' ')).join('L') + 'Z').join(''); mark.firstElementChild.style.fillOpacity = cam.r > 45 ? 1 : 0; mark.setAttribute('viewBox', '0 0 ' + w + ' ' + h); mark.firstElementChild.setAttribute('d', pts);
    markTag.hidden = !pts; if (pts) { const m = sides.reduce((s, q) => [s[0] + (q.a[0] + q.b[0]) / 2 / sides.length, s[1] + (q.a[1] + q.b[1]) / 2 / sides.length], [0, 0]), q = P(m[0], y1 + 1.4, m[1]); markTag.style.transform = 'translate(-50%,-100%) translate(' + clamp(q[0], shown.L + 74, w - 74).toFixed(1) + 'px,' + clamp(q[1] - 10, shown.T + 50, h - 40).toFixed(1) + 'px)'; }
  }

  // names of the houses and places, shown from a distance; [name, note, x, z, height above the ground, from which distance]
  const HOMEH = topOf(OWN.floors) - GROUND, NAMES = [[OWN.name || tr('Your building'), tr('your apartment'), hx, hz, HOMEH + 3, null]].concat(PLAN.h.concat(PLAN.b).filter((h) => h.name).map((h) => { const m = midOf(h.p); return [h.name, h.note || '', m[0], m[1], (h.floors ? GH + (h.floors - 1) * SH : h.height || 6) + 4, null]; }), (IN.places || []).map((p) => { const c = toPlan(p.at); return [p.name, p.note || '', c[0], c[1], p.height || 6, p.winter || null]; })).map((l, i) => { const el = document.createElement('div'); el.className = i ? 'lbl' : 'lbl own'; el.textContent = l[0]; if (l[1]) { const q = document.createElement('span'); q.textContent = l[1]; el.appendChild(q); } nameBox.appendChild(el); return { el, x: l[2], z: l[3], y: l[4], w: 0, h: 0, alt: l[5] ? [l[0], l[5]] : null }; });
  function placeNames() {
    if (walk.out) { streetNames(); return; } nameBox.hidden = !state.labels || !state.fac || cam.r < 130; if (nameBox.hidden) return; const w = stage.clientWidth, h = stage.clientHeight, taken = markTag.hidden ? [] : [[markTag.getBoundingClientRect().left - stage.getBoundingClientRect().left + markTag.offsetWidth / 2, markTag.getBoundingClientRect().top - stage.getBoundingClientRect().top + markTag.offsetHeight / 2, markTag.offsetWidth, markTag.offsetHeight]];
    NAMES.forEach((l, i) => { vp.set(l.x, GROUND + l.y, l.z).project(camera); if (!l.w) { l.el.style.visibility = ''; l.w = l.el.offsetWidth; l.h = l.el.offsetHeight; }
      const x = (vp.x + 1) / 2 * w, y = (1 - vp.y) / 2 * h - l.h / 2, clash = taken.some((q) => Math.abs(q[0] - x) < (q[2] + l.w) / 2 + 3 && Math.abs(q[1] - y) < (q[3] + l.h) / 2 + 2), show = (i || markTag.hidden) && vp.z < 1 && x - l.w / 2 > shown.L - 2 && x < w - l.w / 2 && y > shown.T + 4 && y < h - (phone() && !panel.hidden ? shown.B : 8) && !clash; l.on = show; l.sx = x; l.sy = y; l.el.style.visibility = show ? '' : 'hidden'; if (show) { taken.push([x, y, l.w, l.h]); l.el.style.transform = 'translate(-50%,-50%) translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)'; } });
  }

  // ---------- camera: orbit around a target ----------
  // box: what has to fit into the free part of the screen [x0, x1, y0, y1, z0, z1]; tall: another angle for a tall phone screen; spot: where a walker stands
  const deg = (a) => a * Math.PI / 180, wideFlat = (OUTER[2] - OUTER[0]) / (OUTER[3] - OUTER[1]), ALL = spanOf(WALLS.map((w) => w.b).concat(ROOMS.map((r) => r.box))), whole = [ALL[0], ALL[2], 0, 0, ALL[1], ALL[3]];
  const VIEWS = { all: wideFlat > 1.1 ? { theta: 0.55, phi: 0.82, tall: [1.38, 0.52], box: whole } : { theta: 0.5, phi: 0.82, tall: [0.32, 0.55], box: whole }, top: { theta: 0, phi: 0.06, tall: [wideFlat > 1.1 ? Math.PI / 2 : 0, 0.06], box: whole } };
  // where a walker lands in each room: beside its door, looking at the far side; `spot` of a room sets it by hand [x, y, direction in degrees clockwise from the top of the plan]
  const spotOf = (r) => { if (r.spot) return [r.spot[0], r.spot[1], -deg(r.spot[2] || 0)]; const m = [(r.main[0] + r.main[2]) / 2, (r.main[1] + r.main[3]) / 2], d = OPEN.filter((o) => !o.glazed && o.rooms.indexOf(r) >= 0).sort((a, b) => (b.type === 'entry') - (a.type === 'entry'))[0]; if (!d) return [m[0], m[1], 0]; const i = d.rooms.indexOf(r), v = VEC[d.sides[i]], g = GLAZED.find((o) => o.rooms.indexOf(r) >= 0), x = d.cx + v[0] * (d.t / 2 + 0.75), y = d.cy + v[1] * (d.t / 2 + 0.75), to = g && Math.hypot(g.cx - x, g.cy - y) > 1.4 ? [g.cx, g.cy] : Math.hypot(m[0] - x, m[1] - y) > 0.5 ? m : [x + v[0], y + v[1]]; return [x, y, Math.atan2(x - to[0], y - to[1])]; };
  // where a room shows best: the free place and the direction with the longest open view past the tall furniture; counted once for each layout
  const SPOTS = {}; function bestSpot(r) {
    const key = r.id + '|' + state.plan; if (r.spot || !r.rects) return spotOf(r); if (SPOTS[key]) return SPOTS[key];
    const S = 0.1, B = r.box, W = Math.ceil((B[2] - B[0]) / S), H = Math.ceil((B[3] - B[1]) / S), wall = new Uint8Array(W * H).fill(1), list = getModel('full', state.style === 'interior').solids.filter((c) => c[4] && c[2] > B[0] && c[0] < B[2] && c[3] > B[1] && c[1] < B[3]), panes = GLAZED.filter((o) => o.rooms.indexOf(r) >= 0), N = 36; let best = null;
    OPEN.forEach((o) => { if (o.type !== 'door' || o.leaf) return; const v = VEC[o.swing || (o.X ? (o.rooms[0] && o.room === o.rooms[0] ? 'n' : 's') : (o.room === o.rooms[0] ? 'w' : 'e'))], h = o.hinge === 'z' ? o.z - 0.04 : o.a + 0.04, x = o.X ? h : o.cx + v[0] * o.t / 2, y = o.X ? o.cy + v[1] * o.t / 2 : h, e = [x + v[0] * o.w, y + v[1] * o.w]; list.push([Math.min(x, e[0]) - 0.06, Math.min(y, e[1]) - 0.06, Math.max(x, e[0]) + 0.06, Math.max(y, e[1]) + 0.06]); }); // an open leaf hides the room too
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = B[0] + (i + 0.5) * S, y = B[1] + (j + 0.5) * S; if (r.rects.some((q) => x > q[0] && x < q[2] && y > q[1] && y < q[3]) && !list.some((c) => x > c[0] && x < c[2] && y > c[1] && y < c[3])) wall[j * W + i] = 0; }
    for (let j = 2; j < H; j += 2) for (let i = 2; i < W; i += 2) { const x = B[0] + (i + 0.5) * S, y = B[1] + (j + 0.5) * S; if (wall[j * W + i] || blocked(x, y)) continue; const d = [];
      for (let k = 0; k < N; k++) { const a = k * 2 * Math.PI / N, u = -Math.sin(a), v = -Math.cos(a); let t = 0.1; for (; t < 7; t += 0.1) { const p = Math.floor(i + 0.5 + u * t / S), q = Math.floor(j + 0.5 + v * t / S); if (p < 0 || q < 0 || p >= W || q >= H || wall[q * W + p]) break; } d.push(t); }
      for (let k = 0; k < N; k++) { let sum = 0, shut = 0; for (let m = -5; m <= 5; m++) { const t = d[(k + m + N) % N]; sum += Math.min(t, 5) * (1 - Math.abs(m) * 0.08); shut += Math.max(0, 1.5 - t) * (1 - Math.abs(m) * 0.08); } const a = k * 2 * Math.PI / N; let win = 0; panes.forEach((o) => { const da = Math.atan2(x - o.cx, y - o.cy) - a; if (Math.cos(da) > 0.86) win = 1; }); const mark = sum / 8.6 * (win ? 1.18 : 1) - shut * 0.5; if (!best || mark > best[3]) best = [x, y, a, mark]; } }
    return (SPOTS[key] = best ? best.slice(0, 3) : spotOf(r));
  }
  ROOMS.forEach((r) => { const b = r.box, q = r.view || [], small = r.size < 7; VIEWS['r:' + r.id] = { theta: deg(q[0] === undefined ? (small ? 20 : 35) : q[0]), phi: deg(q[1] === undefined ? (small ? 29 : 46) : q[1]), box: [b[0] - 0.05, b[2] + 0.05, 0, 0, b[1] - 0.05, b[3] + 0.05], get spot() { return bestSpot(r); } }; });
  const HALLSPOT = ENTRY && ENTRY.room ? spotOf(ENTRY.room) : ROOMS.length ? spotOf(ROOMS.find((r) => r.type === 'hall') || ROOMS[0]) : [0, 0, 0];
  // sections: { name, axis: 'x' (a cut along x, at the given y) or 'y', at, look: the side the camera looks to, from, to }; each plane [x, z, d] keeps the points where x * X + z * Z + d > 0
  const CUTS = FLAT.sections || [{ name: tr('Across, looking up the plan'), axis: 'x', at: MIDY, look: 'n' }, { name: tr('Along, looking right'), axis: 'y', at: MIDX, look: 'e' }];
  CUTS.forEach((c, i) => { const v = VEC[c.look], X = c.axis === 'x', k = X ? v[1] : v[0], lo = c.from === undefined ? (X ? OUTER[0] : OUTER[1]) : c.from, hi = c.to === undefined ? (X ? OUTER[2] : OUTER[3]) : c.to, far = c.at + k * (c.depth || 3), planes = [X ? [0, k, -k * c.at] : [k, 0, -k * c.at]]; if (c.from !== undefined) planes.push(X ? [1, 0, 0.004 - c.from] : [0, 1, 0.004 - c.from]); if (c.to !== undefined) planes.push(X ? [-1, 0, c.to + 0.004] : [0, -1, c.to + 0.004]); VIEWS['sec' + i] = { theta: { n: 0, s: Math.PI, w: Math.PI / 2, e: -Math.PI / 2 }[c.look], phi: 1.46, box: X ? [lo, hi, 0, FULL, Math.min(c.at, far), Math.max(c.at, far)] : [Math.min(c.at, far), Math.max(c.at, far), 0, FULL, lo, hi], cut: planes }; });
  { // the house and the complex from outside
    const look = Math.atan2(LOOKOUT[0], LOOKOUT[1]), my = (topOf(OWN.floors) + GROUND) / 2, R = Math.hypot(hs, HOMEH), raw = spanP((IN.site || PLAN.g.site[0]).map((q) => q)), far = Math.max((raw[3] - raw[2]) / 0.6, (raw[1] - raw[0]) / 0.86, 160); Object.assign(VIEWS, { facFlat: { t: [MIDX, 1.0, MIDY], theta: look, phi: 1.42, r: Math.max(20, WIDE * 1.9), fac: 1 }, facHouse: { t: [hx, my, hz], theta: look + 0.42, phi: AROUND[sideOf(hx + LOOKOUT[0] * 999, hz + LOOKOUT[1] * 999)] === 'forest' ? 1.24 : 1.52, r: R * 1.15 + 12, fac: 1, pow: 0.62 }, facBlock: { t: [hx, GROUND + HOMEH * 0.35, hz], theta: look + 0.5, phi: 0.9, r: R * 1.7 + 40, fac: 1 }, facAll: { t: [SX, GROUND, SZ], theta: look, phi: 0.8, r: far * 0.95, fac: 1, pow: 0.72 }, facTop: { t: [SX, GROUND, SZ], theta: deg(PUT.turn), phi: 0.02, r: far * 1.12, fac: 1, pow: 0.9 } });
  }
  const PLACES = {}; NAMES.forEach((n, i) => { if (!i) return; const p = (IN.places || [])[i - 1 - PLAN.h.concat(PLAN.b).filter((h) => h.name).length], v = (p && p.view) || []; PLACES[i] = [v[0] || Math.max(70, n.y * 4.2), v[1] === undefined ? 0.5 : deg(v[1]), v[2] === undefined ? 0.95 : deg(v[2])]; }); // places one can fly to: distance, side the camera comes from, angle from above
  Object.keys(PLACES).forEach((i) => { const n = NAMES[i], p = PLACES[i]; VIEWS['p' + i] = { t: [n.x, GROUND + Math.min(16, n.y * 0.35), n.z], r: p[0], theta: p[1], phi: p[2], fac: 1 }; n.go = 'p' + i; }); NAMES[0].go = 'all';
  const target = new THREE.Vector3(), cam = { theta: 0, phi: 0.8, r: 17 }; let dirty = true, anim = null, mapMode = false;
  const FOV = 38, TAN = Math.tan(FOV * Math.PI / 360), roofTop = () => (state.wall === 'cut' ? CUT : state.wall === 'mid' ? MIDCUT : CEIL);

  // the part of the screen that menus leave free, in px from each side; the picture is centred in it
  const free = { L: 0, T: 0, R: 0, B: 0 }, shown = { L: 0, T: 0, R: 0, B: 0 }; let slide = null;
  const rail = document.getElementById('rail'), panel = document.getElementById('panel'), levels = document.getElementById('levels'), pad = document.getElementById('pad'), phone = () => stage.clientWidth <= 720;
  function measure() {
    const h = stage.clientHeight, small = phone(), open = !panel.hidden; free.L = (!small && open ? panel.offsetLeft + panel.offsetWidth : rail.offsetLeft + rail.offsetWidth) + 6; free.T = levels.offsetTop + levels.offsetHeight + 6; free.R = 6; const c = clockEl.offsetHeight + 8, bar = state.clock && !(small && open); free.B = small && open ? h - panel.offsetTop + 6 : small ? pad.offsetHeight + 12 + (bar ? c : 0) : bar ? c + 10 : 10;
    stage.style.setProperty('--L', free.L + 'px'); stage.style.setProperty('--B', (small && open ? panel.offsetHeight + 8 : small && bar ? c : 0) + 'px');
  }
  const freeW = () => Math.max(90, stage.clientWidth - free.L - free.R), freeH = () => Math.max(90, stage.clientHeight - free.T - free.B), aspectF = () => freeW() / freeH();
  function fitBox(theta, phi, b) { // distance and target at which the box just fills the free part of the screen
    const sn = Math.sin(theta), cs = Math.cos(theta), sp = Math.sin(phi), cp = Math.cos(phi), X = v3(cs, 0, -sn), Z = v3(sp * sn, cp, sp * cs), Y = v3(0, 0, 0).crossVectors(Z, X), t = v3((b[0] + b[1]) / 2, (b[2] + b[3]) / 2, (b[4] + b[5]) / 2), S = stage.clientHeight / 2 / TAN, d = v3(0, 0, 0); let r = 20;
    for (let k = 0; k < 4; k++) {
      const span = (q) => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < 8; i++) { d.set(b[i & 1], b[2 + (i >> 1 & 1)], b[4 + (i >> 2)]).sub(t); const w = S / Math.max(0.1, q - d.dot(Z)), x = d.dot(X) * w, y = d.dot(Y) * w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return [x0, x1, y0, y1]; };
      let lo = 2, hi = 160; for (let i = 0; i < 18; i++) { r = (lo + hi) / 2; const q = span(r); if (q[1] - q[0] > freeW() * 0.94 || q[3] - q[2] > freeH() * 0.92) lo = r; else hi = r; }
      const q = span(r); t.addScaledVector(X, (q[0] + q[1]) / 2 * r / S).addScaledVector(Y, (q[2] + q[3]) / 2 * r / S);
    }
    return { x: t.x, y: t.y, z: t.z, r };
  }
  const outK = (pow) => Math.max(1, Math.pow(1.35 / Math.max(aspectF(), 0.4), pow)) * Math.min(1.35, stage.clientHeight / freeH());
  function pose(name) { // where the camera stands for a view on this very screen
    const v = VIEWS[name], A = aspectF();
    if (v.fac) return { x: v.t[0], y: v.t[1], z: v.t[2], theta: v.theta, phi: v.phi - (v.phi > 1.1 ? clamp((1 - A) * 0.24, 0, 0.12) : 0), r: v.r * outK(v.pow || 0.85) };
    let theta = v.theta, phi = v.phi; if (v.tall && A < 0.85) [theta, phi] = v.tall; if (state.wall !== 'cut' && !v.cut && name !== 'top') phi = Math.min(phi, 0.55); // with full-height walls a steeper look keeps the rooms visible over the near walls
    const b = v.box.slice(); if (!v.cut) b[3] = roofTop(); const f = fitBox(theta, phi, b); return { x: f.x, y: f.y, z: f.z, theta, phi, r: f.r };
  }
  const nearOut = () => (cam.r > 400 && cam.phi < 1.15 ? cam.r * 0.15 : clamp(cam.r * 0.012, 0.8, 14)); // from high up nothing is near, and the thin layers of the ground need the depth precision
  function applyCam() {
    const fly = anim && anim.lock;
    if (state.fac) { // outside: keep the eye above the ground and out of the walls
      cam.phi = clamp(cam.phi, 0.02, 1.72); cam.r = clamp(cam.r, 14, Math.max(900, SR * 8)); target.y = clamp(target.y, GROUND + 2, 8); target.x = clamp(target.x, SX - SR * 1.25 - 40, SX + SR * 1.25 + 40); target.z = clamp(target.z, SZ - SR * 1.25 - 40, SZ + SR * 1.25 + 40);
      const low = Math.acos(clamp((GROUND + 1.7 - target.y) / cam.r, -1, 1)); cam.phi = Math.min(cam.phi, low); if (!fly) sunHere();
      { const n = nearOut(); if (Math.abs(camera.near / n - 1) > 0.15) { camera.near = n; camera.updateProjectionMatrix(); } haze(cam.r); }
    } else { cam.phi = clamp(cam.phi, 0.05, 1.48); cam.r = clamp(cam.r, 3, 110); if (!state.sec) { target.x = clamp(target.x, OUTER[0] - 3, OUTER[2] + 3); target.z = clamp(target.z, OUTER[1] - 3, OUTER[3] + 3); } }
    if (state.fac && !fly && cam.r < 420) for (let i = 0; i < 60; i++) { if (!inHouse()) break; cam.r *= 1.05; }
    const sp = Math.sin(cam.phi); camera.position.set(target.x + cam.r * sp * Math.sin(cam.theta), target.y + cam.r * Math.cos(cam.phi), target.z + cam.r * sp * Math.cos(cam.theta)); camera.lookAt(target); dirty = true; level();
  }
  function inHouse() { const q = Math.sin(cam.phi) * cam.r, x = target.x + q * Math.sin(cam.theta), y = target.y + cam.r * Math.cos(cam.phi), z = target.z + q * Math.cos(cam.theta); return HOUSES.some((b) => x > b[0] - 2 && x < b[1] + 2 && z > b[2] - 2 && z < b[3] + 2 && y < b[4] + 1.5); }
  function sunHere(p) { const q = p || { x: target.x, z: target.z, r: cam.r }, k = clamp((q.r - 330) / 500, 0, 1); if (q.r > 330) aimSun(v3(mix(q.x, SX, k), 0, mix(q.z, SZ, k)), clamp(q.r * 0.56, 185, Math.max(260, SR * 1.25))); else aimSun(v3(q.x, 0, q.z), q.r < 45 ? 34 : q.r < 110 ? 62 : q.r < 190 ? 125 : 270); }
  const press = (attr, value) => document.querySelectorAll('[data-' + attr + ']').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset[attr] === value)));
  let lastLevel = '0'; function level() { const r = cam.r / outK(0.72), l = !state.fac ? '0' : cam.phi < 0.3 && r > SR * 1.4 ? '3' : r > (VIEWS.facBlock.r + VIEWS.facAll.r) / 2 ? '2' : '1'; if (l !== lastLevel) { lastLevel = l; press('level', l); } }

  // ---------- going from view to view ----------
  const setCam = (p) => { target.set(p.x, p.y, p.z); cam.theta = p.theta; cam.phi = p.phi; cam.r = p.r; anim = null; applyCam(); };
  const still = () => reduced.matches || !!window.__test;
  const ghostEl = document.getElementById('ghost'); let ghostTimer = 0;
  function ghost() { // the last picture stays on top and melts away, so a change of scene reads as one move
    if (still() || !renderer) return; render(); const g = ghostEl.getContext('2d'), W = ghostEl.width = Math.ceil(canvas.width / 2), H = ghostEl.height = Math.ceil(canvas.height / 2); g.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--bg-out').trim(); g.fillRect(0, 0, W, H); g.drawImage(canvas, 0, 0, W, H);
    ghostEl.hidden = false; ghostEl.style.transition = 'none'; ghostEl.style.opacity = '1'; void ghostEl.offsetWidth; ghostEl.style.transition = ''; clearTimeout(ghostTimer); requestAnimationFrame(() => requestAnimationFrame(() => { ghostEl.style.opacity = '0'; })); ghostTimer = setTimeout(() => { ghostEl.hidden = true; }, 2600);
  }
  function fly(to, opt) { // the scale changes evenly to the eye; a long flight rises over the roofs on its way
    opt = opt || {}; const from = { x: target.x, y: target.y, z: target.z, theta: cam.theta, phi: cam.phi, r: cam.r }, k = Math.abs(Math.log(to.r / from.r)), far = Math.hypot(to.x - from.x, to.z - from.z), end = Object.assign({}, to); end.theta = from.theta + Math.atan2(Math.sin(to.theta - from.theta), Math.cos(to.theta - from.theta));
    const hop = state.fac ? Math.max(0, Math.min(1, (far / Math.max(to.r, from.r) - 0.7) * 0.8)) : 0;
    anim = { t: 0, last: 0, dur: opt.dur || clamp(850 + 380 * k + 500 * hop, 850, 2700), from, to: end, lock: !!state.fac, hop, arc: state.fac && Math.max(from.phi, to.phi) > 1.1 && (far > 14 || k > 0.7) ? 0.42 : 0, then: opt.then }; if (state.fac) sunHere(to); dirty = true;
  }
  function stepAnim(now) {
    if (!anim) return; const A = anim; A.t += A.last ? Math.min(90, now - A.last) : 0; A.last = now; const k = Math.min(1, A.t / A.dur), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, a = A.from, b = A.to, wave = Math.sin(Math.PI * e);
    cam.r = Math.exp(mix(Math.log(a.r), Math.log(b.r), e)); const s = Math.abs(Math.log(b.r / a.r)) > 0.5 ? (cam.r - a.r) / (b.r - a.r) : e; cam.r *= 1 + A.hop * wave;
    target.set(mix(a.x, b.x, s), mix(a.y, b.y, s), mix(a.z, b.z, s)); cam.theta = mix(a.theta, b.theta, e); cam.phi = mix(a.phi, b.phi, e) - A.arc * wave; if (k >= 1) anim = null; applyCam(); if (k >= 1 && A.then) A.then();
  }
  function enter(fac, sec) { // inside or outside, with or without a section
    if (sec !== state.sec || fac !== state.fac) { const t = !!fac !== !!state.fac; state.sec = sec; state.fac = fac; if (t) { setEnv(null); lens(); outsideUi(); } showModel(); }
    press('wall', state.sec || state.fac ? '' : state.wall);
  }
  function goTo(name, instant) {
    const v = VIEWS[name]; if (!v) return; if (v.fac && !out) { firstTime(() => goTo(name, instant)); return; }
    if (walk.on && v.spot && !instant) { if (walk.out) stroll(false, v.spot); else standAt(v.spot); return; } // on a walk a room button takes you into the room
    if (walk.out && v.fac && name[0] === 'p' && !instant) { const q = lookout(v.t[0], v.t[2]); if (q) { ghost(); jump(q[0], q[1], q[2]); return; } }
    if (walk.out) { const p = { x: walk.x, y: GROUND + 4, z: walk.y, theta: walk.yaw, phi: 1.15, r: 26 }; if (!instant && !still()) ghost(); leaveWalk(); if (!instant && !still()) { enter('facBlock', ''); setCam(p); } }
    const cut = instant || still(), fac = v.fac ? name : '', sec = v.cut ? name : '', was = walk.on ? 'walk' : state.fac ? 'out' : 'in', turn = was === 'walk' || (was === 'out') !== !!fac;
    mapMode = name === 'facTop'; state.view = name; press('view', name); if (state.fac && fac) hintFor();
    if (was === 'out' && !fac && !cut) { fly(Object.assign(pose('all'), {}), { then: () => { ghost(); enter('', sec); const p = pose('all'); if (name === 'all') setCam(p); else { if (!sec) setCam(p); else setCam(pose(name)); if (!sec) fly(pose(name)); } } }); return; } // land on the roof, and it opens
    if (turn && !cut) ghost(); const steep = cam.phi > 1.15 || !!state.sec; if (was === 'walk') leaveWalk(); enter(fac, sec); if (cut) { setCam(pose(name)); return; }
    if (was === 'walk' || (turn && steep)) setCam(pose('all')); if (sec) { ghost(); setCam(pose(name)); return; } if (turn) { applyCam(); render(); } fly(pose(name));
  }
  function refit() { if (walk.on) return; if (state.view && !(anim && anim.lock)) { if (still()) setCam(pose(state.view)); else fly(pose(state.view), { dur: 420 }); } }
  function firstTime(then) { // the house takes a moment to build: say so before the page goes quiet
    const wait = document.getElementById('wait'), go = () => { if (!out) { buildOutside(); applyLight(); } wait.hidden = true; then(); }; if (window.__test) { go(); return; }
    wait.textContent = tr('Building the whole complex…'); wait.hidden = false; setTimeout(go, 60);
  }
  function freeView() { anim = null; if (state.view) { state.view = ''; press('view', ''); } }
  function outsideUi() { fall(); stage.classList.toggle('outside', !!state.fac); hintFor(); }

  // moves by hand: buttons, fingers, wheel, keys
  const perPx = () => cam.r * TAN * 2 / stage.clientHeight;
  function shift(right, up) { const lift = state.fac && cam.phi > 1.15 && cam.r < 160, s = Math.sin(cam.theta), c = Math.cos(cam.theta); if (lift) { target.y += up; up = 0; } target.x += right * c - up * s; target.z += -right * s - up * c; }
  const pan = (dx, dy) => shift(-dx * perPx(), dy * perPx() / Math.max(0.45, Math.cos(cam.phi)));
  function turnBy(dx, dy) { cam.theta -= dx; cam.phi -= dy; if (cam.phi > 0.35) mapMode = false; }
  function zoomBy(f, x, y) { // true when the zoom went over into a flight between the flat and the street
    if (!state.fac && !state.sec && f > 1 && cam.r * f > pose('all').r * 1.45) { goTo('facBlock'); return true; }
    if (state.fac && f < 1 && cam.phi < 1.25) {
      if (x !== undefined) { vp.set(x / stage.clientWidth * 2 - 1, 1 - y / stage.clientHeight * 2, 0.5).unproject(camera).sub(camera.position).normalize(); const Y = cam.r < 330 ? -4 : GROUND + 8, d = (Y - camera.position.y) / vp.y; if (vp.y < -0.05 && d < cam.r * 3) { const k = 1 - f; target.x = mix(target.x, camera.position.x + vp.x * d, k); target.z = mix(target.z, camera.position.z + vp.z * d, k); if (cam.r < 330) target.y = mix(target.y, -4, k); } }
      if (cam.r * f < pose('all').r * 1.12 + 6 && Math.hypot(target.x - MIDX, target.z - MIDY) < 16) { goTo('all'); return true; }
    }
    freeView(); cam.r *= f; applyCam(); return false;
  }

  // ---------- walk mode: first person, 1.6 m eye height ----------
  const KM = Math.min(300 / (OUTER[2] - OUTER[0]), 216 / (OUTER[3] - OUTER[1])), OX = 164 - MIDX * KM, OY = 120 - MIDY * KM; // the little plan in the corner: 328 x 240 px
  const walk = { on: false, out: false, x: HALLSPOT[0], y: HALLSPOT[1], yaw: 0, pitch: -0.05, last: 0, room: -1, seen: {}, goal: null, flat: HALLSPOT.slice(), street: HOME.out.slice() }; let keys = {}; const joy = { x: 0, y: 0 };
  const hud = document.getElementById('hud'), hudText = document.getElementById('hud-text'), hint = document.getElementById('hint'), joyEl = document.getElementById('joy'), mini = document.getElementById('minimap').getContext('2d');
  function blocked(x, y) { return getModel('full', state.style === 'interior').solids.some((c) => { const dx = x - clamp(x, c[0], c[2]), dy = y - clamp(y, c[1], c[3]); return dx * dx + dy * dy < 0.04; }); } // body radius 0.2 m
  function walkCam() { walk.pitch = clamp(walk.pitch, -1.2, 1.2); camera.rotation.order = 'YXZ'; camera.position.set(walk.x, walk.out ? GROUND + EYE : 1.6, walk.y); camera.rotation.set(walk.pitch, walk.yaw, 0); if (walk.out) { camera.updateMatrixWorld(); moveSheet(walk.x, walk.y); fillPools(walk.x, walk.y); aimSun(v3(walk.x, 0, walk.y), 64); } dirty = true; }
  function drawMini() {
    if (walk.out) { drawAround(); return; }
    mini.clearRect(0, 0, 328, 240); mini.lineWidth = 2;
    ROOMS.forEach((r, i) => { mini.fillStyle = i === walk.room ? 'rgba(76,125,240,.6)' : walk.seen[i] ? 'rgba(76,125,240,.28)' : 'rgba(255,255,255,.07)'; mini.strokeStyle = 'rgba(230,232,239,.5)'; r.rects.forEach((q) => { mini.fillRect(OX + q[0] * KM, OY + q[1] * KM, (q[2] - q[0]) * KM, (q[3] - q[1]) * KM); mini.strokeRect(OX + q[0] * KM, OY + q[1] * KM, (q[2] - q[0]) * KM, (q[3] - q[1]) * KM); }); });
    const px = OX + walk.x * KM, py = OY + walk.y * KM; mini.strokeStyle = mini.fillStyle = '#F6F7FA'; mini.lineWidth = 3;
    mini.beginPath(); mini.moveTo(px, py); mini.lineTo(px - Math.sin(walk.yaw) * 18, py - Math.cos(walk.yaw) * 18); mini.stroke(); mini.beginPath(); mini.arc(px, py, 6, 0, Math.PI * 2); mini.fill();
  }
  function walkHud() {
    if (walk.out) { streetHud(); return; }
    const at = roomAt(walk.x, walk.y), room = at ? at.index - 1 : -1;
    if (room !== walk.room && room >= 0) {
      walk.room = room; walk.seen[room] = true; const n = Object.keys(walk.seen).length, sp = document.createElement('span');
      hudText.textContent = roomName(ROOMS[room]); sp.textContent = n === ROOMS.length ? tr('Every room visited') : tr('Rooms: {0} of {1}', n, ROOMS.length); hudText.appendChild(sp);
    }
    drawMini();
  }
  function stepTo(mx, my) {
    if (walk.out) { const n = Math.ceil(Math.hypot(mx, my) / 0.3) || 1; for (let i = 0; i < n; i++) { const q = settleOut(walk.x + mx / n, walk.y + my / n); if (!q || Math.hypot(q[0] - walk.x, q[1] - walk.y) > 0.75) { if (!q && !inside(grounds().site[0], walk.x + mx / n * 2, walk.y + my / n * 2)) edgeNote(); return; } walk.x = q[0]; walk.y = q[1]; } return; }
    if (!blocked(walk.x + mx, walk.y)) walk.x += mx; if (!blocked(walk.x, walk.y + my)) walk.y += my; // each axis on its own, so the walker slides along walls
  }
  function stepWalk(now) {
    if (!walk.on) return; const dt = Math.min(0.05, (now - walk.last) / 1000); walk.last = now;
    let f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - joy.y, st = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + joy.x; const turn = (keys.ArrowLeft || keys.KeyQ ? 1 : 0) - (keys.ArrowRight || keys.KeyE ? 1 : 0);
    if (f || st) walk.goal = null; else if (walk.goal) { const g = walk.goal, dx = g[0] - walk.x, dz = g[1] - walk.y, d = Math.hypot(dx, dz), v = Math.min(d, (walk.out ? clamp(d * 0.9, 1.6, 6) : 2) * dt); if (d < 0.12 || now > g[2]) walk.goal = null; else { const x0 = walk.x, y0 = walk.y; stepTo(dx / d * v, dz / d * v); if (Math.hypot(walk.x - x0, walk.y - y0) < v * 0.15) walk.goal = null; walkCam(); walkHud(); } }
    if (!f && !st && !turn) return; walk.yaw += turn * 1.9 * dt;
    const len = Math.hypot(f, st); if (len > 1) { f /= len; st /= len; }
    const fast = keys.ShiftLeft || keys.ShiftRight, v = (walk.out ? (joy.x || joy.y ? 1.6 + 5.4 * Math.pow(Math.min(1, len), 2.2) : fast ? 9 : 3.4) : fast ? 3.0 : 1.7) * dt, sn = Math.sin(walk.yaw), cs = Math.cos(walk.yaw), mx = (-sn * f + cs * st) * v, my = (-cs * f - sn * st) * v; stepTo(mx, my);
    walkCam(); walkHud();
  }
  const coarse = () => window.matchMedia('(pointer: coarse)').matches;
  function walkUi() {
    const on = walk.on, btn = document.getElementById('walk-toggle'); document.getElementById('walk-swap').textContent = walk.out ? tr('Go home') : tr('Go outside'); document.getElementById('walk-door').hidden = true; door = null; document.querySelectorAll('[data-stroll]').forEach((b) => b.setAttribute('aria-pressed', String(walk.out))); document.getElementById('minimap').setAttribute('aria-label', walk.out ? tr('Open the map of the complex') : tr('Plan of the apartment: tap a room')); if (walk.on) { hudText.textContent = '…'; hudText.appendChild(document.createElement('span')); } btn.setAttribute('aria-pressed', String(on)); btn.lastElementChild.textContent = on ? tr('Exit') : tr('Walk');
    stage.classList.toggle('walking', on); stage.classList.toggle('touch', coarse()); hud.hidden = !on; joyEl.hidden = !(on && coarse()); hintFor();
  }
  function leaveWalk() { keepSpot(); if (walk.out) streetOff(); walk.on = walk.out = false; walk.goal = null; keys = {}; joy.x = joy.y = 0; PAR.value = 0; camera.rotation.order = 'XYZ'; state.sec = state.fac = ''; walkUi(); setEnv(null); lens(); showModel(); }
  function setWalk(on) {
    if (walk.on === on) return; if (!on) { goTo('all', !!window.__test); return; } if (!out) { firstTime(() => setWalk(true)); return; }
    ghost(); anim = null; walk.on = true; walk.out = false; walk.goal = null; [walk.x, walk.y, walk.yaw] = walk.flat; keys = {}; joy.x = joy.y = 0; mapMode = false; const wasOut = !!state.fac; state.fac = state.sec = state.view = ''; press('view', ''); press('level', lastLevel = '0'); if (wasOut) { fall(); stage.classList.remove('outside'); }
    walkUi(); PAR.value = 1; showModel(); setCut(); setEnv(roomEnv); aimSun(v3(hx, 0, hz), 150);
    if (blocked(walk.x, walk.y)) free1(HALLSPOT); walk.last = performance.now(); walk.room = -1; lens(); walkCam(); walkHud(); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); // keys go to the walk, not to a button
  }
  function free1(s) { for (let i = 0; i < 900; i++) { const a = i * 2.4, d = 0.09 * Math.sqrt(i), x = s[0] + Math.cos(a) * d, y = s[1] + Math.sin(a) * d; if (roomAt(x, y) && !blocked(x, y)) { walk.x = x; walk.y = y; return true; } } return false; }
  function standAt(s) { // the nearest free spot to the wished one
    ghost(); if (!free1(s)) return;
    walk.yaw = s[2]; walk.pitch = -0.08; walkCam(); walkHud();
  }
  function lens() { // on a tall phone screen the vertical angle grows, so a room still fits across
    const w = stage.clientWidth, h = stage.clientHeight, small = phone(), cx = walk.on && small ? w / 2 : (shown.L + w - shown.R) / 2, cy = walk.on ? (small && !panel.hidden ? (h - shown.B) / 2 : h / 2) : (shown.T + h - shown.B) / 2;
    camera.aspect = w / h; camera.fov = walk.on ? clamp(72 * Math.pow(1.4 / Math.max(camera.aspect, 0.5), 0.35), 66, 88) : FOV; camera.near = walk.out ? 0.22 : walk.on ? 0.05 : state.fac ? nearOut() : 0.5; camera.far = walk.on && !walk.out ? 60 : state.fac ? 9000 : 220; camera.setViewOffset(w, h, w / 2 - cx, h / 2 - cy, w, h); dirty = true;
  }
  document.getElementById('walk-toggle').addEventListener('click', () => { if (phone()) openPane(''); if (walk.out) goTo('facBlock'); else if (walk.on) setWalk(false); else if (state.fac) stroll(true, 'here'); else setWalk(true); });

  // ---------- a walk in the street ----------
  function keepSpot() { if (!walk.on) return; walk[walk.out ? 'street' : 'flat'] = [walk.x, walk.y, walk.yaw]; }
  function stroll(outside, where) { // go out into the street or back into the flat; where: 'here' (under the camera), a room's spot, or nothing for the last place
    if (!out) { firstTime(() => stroll(outside, where)); return; } if (!outside) { if (walk.out) { ghost(); keepSpot(); streetOff(); walk.on = walk.out = false; state.fac = ''; stage.classList.remove('outside'); fall(); } setWalk(true); if (Array.isArray(where)) standAt(where); return; }
    if (where === 'here' && !walk.on && !still() && !(anim && anim.lock)) { const p = PLACES[state.view.slice(1)] && state.view[0] === 'p' && lookout(target.x, target.z), q = p || freeNear(target.x, target.z) || walk.street, yaw = p ? p[2] : cam.theta; fly({ x: q[0], y: GROUND + 2, z: q[1], theta: yaw, phi: 1.42, r: 15 }, { then: () => { walk.street = [q[0], q[1], yaw]; stroll(true); } }); return; }
    ghost(); anim = null; keepSpot(); if (walk.on) { PAR.value = 0; setEnv(null); } walk.on = walk.out = true; walk.goal = null; keys = {}; joy.x = joy.y = 0; mapMode = false; state.sec = state.view = ''; state.fac = 'street'; PAR.value = 0; setEnv(null); press('view', ''); press('wall', ''); press('level', lastLevel = '1'); cam.r = 60;
    const f = out.fieldMesh; if (f) f.position.y = GROUND - 1.4; showModel(); haze(0); lens(); walkUi(); outsideUi(); const s = walk.street; if (solidAt(s[0], s[1])) { const q = freeNear(s[0], s[1]); if (q) { s[0] = q[0]; s[1] = q[1]; } } walk.last = performance.now(); jump(s[0], s[1], s[2]);
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  }
  function streetOff() { fillPools(null); if (hereMesh) hereMesh.visible = false; if (out.fieldMesh) out.fieldMesh.position.y = GROUND - 0.52; nameBox.querySelectorAll('.far').forEach((e) => e.classList.remove('far')); NAMES.forEach((l) => { l.w = 0; if (l.metres) l.metres.hidden = true; }); }
  function jump(x, z, yaw) { walk.x = x; walk.y = z; if (yaw !== undefined) walk.yaw = yaw; walk.pitch = 0.04; walk.goal = null; if (POOL) POOL.at = null; walkCam(); if (hereMesh) hereMesh.visible = true; fillPools(x, z, true); walkHud(); }
  let noted = 0; function edgeNote() { const t = performance.now(); if (t - noted < 4000) return; noted = t; hint.textContent = tr('The grounds of the complex end here'); hint.classList.remove('off'); clearTimeout(hintTimer); hintTimer = setTimeout(() => hint.classList.add('off'), 2600); }

  // the map: painted once, a piece of it in the corner, all of it on a tap
  const MAPBOX = [siteBox[0] - 8, siteBox[2] - 8, siteBox[1] - siteBox[0] + 16, siteBox[3] - siteBox[2] + 16]; let chart = null, chartSeason = '';
  function chartOf() {
    if (chart && chartSeason === state.season) return chart; chartSeason = state.season; const k = clamp(1300 / Math.max(MAPBOX[2], MAPBOX[3]), 1, 6), P = grounds(), w = state.season === 'winter';
    chart = canvasOf(MAPBOX[2] * k, MAPBOX[3] * k, (g, W, H) => { g.fillStyle = '#1d1b24'; g.fillRect(0, 0, W, H); g.setTransform(k, 0, 0, k, -MAPBOX[0] * k, -MAPBOX[1] * k); const fill = (ls, c) => ls.forEach((p) => { g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath(); g.fillStyle = c; g.fill(); });
      fill(P.site, w ? '#58606e' : '#3f5140'); fill(P.plot, w ? '#667080' : '#4b5f49'); fill(P.road, '#23242c'); fill(P.stall, '#2c2d36'); fill(P.pave, '#8c8791'); ['pink', 'orange', 'navy', 'sand'].forEach((q) => fill(P[q], '#b08a5e')); fill(P.water, w ? '#a9c6da' : '#4f87a8');
      PLAN.h.forEach((h) => fill([h.p], '#d8d3de')); PLAN.b.forEach((h) => fill([h.p], '#b9b3c2')); fill([OWN.p], '#ff7452'); WAYS.forEach((w) => { if (w.arch) fill([w.strip], '#8c8791'); }); });
    chart.k = k; return chart;
  }
  const arrow = (g, x, y, s, yaw) => { g.save(); g.translate(x, y); g.rotate(-yaw); g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.72, s * 0.8); g.lineTo(0, s * 0.42); g.lineTo(-s * 0.72, s * 0.8); g.closePath(); g.fillStyle = '#ffffff'; g.strokeStyle = '#1d1b24'; g.lineWidth = s * 0.2; g.stroke(); g.fill(); g.restore(); };
  function drawAround() { const c = chartOf(), W = 328, H = 240, s = 2 / c.k; mini.setTransform(1, 0, 0, 1, 0, 0); mini.fillStyle = '#1d1b24'; mini.fillRect(0, 0, W, H); mini.drawImage(c, W / 2 - (walk.x - MAPBOX[0]) * c.k * s, H / 2 - (walk.y - MAPBOX[1]) * c.k * s, c.width * s, c.height * s); const q = c.k * s, hx = clamp(W / 2 + (HOME.x - walk.x) * q, 12, W - 12), hy = clamp(H / 2 + (HOME.z - walk.y) * q, 12, H - 12); mini.beginPath(); mini.arc(hx, hy, 8, 0, 7); mini.fillStyle = '#ff7452'; mini.fill(); mini.lineWidth = 3; mini.strokeStyle = '#ffffff'; mini.stroke(); arrow(mini, W / 2, H / 2, 15, walk.yaw); }
  const place1 = (x, z) => { let b = null, d0 = 1e9; NAMES.forEach((l, i) => { const d = Math.hypot(l.x - x, l.z - z) / (PLACES[i] ? Math.sqrt(PLACES[i][0] / 150) : 1.2); if (d < d0) { d0 = d; b = l; } }); return d0 < 120 ? b.el.firstChild.nodeValue : tr('Grounds of the complex'); };
  let door = null; function streetHud() {
    const m = Math.hypot(walk.x - HOME.x, walk.y - HOME.z), near = doorNear(walk.x, walk.y), b = document.getElementById('walk-door'); hudText.firstChild.nodeValue = place1(walk.x, walk.y); hudText.children[0].textContent = m < 8 ? tr('Your entrance') : tr('{0} m to your entrance', m < 100 ? Math.round(m) : Math.round(m / 10) * 10);
    door = near; b.hidden = !near; if (near) b.textContent = near.k ? tr('Leave the courtyard') : tr('Enter the courtyard'); drawAround();
  }
  function streetNames() { // names of places in sight, with the way to go
    nameBox.hidden = !state.labels; if (nameBox.hidden) return; const w = stage.clientWidth, h = stage.clientHeight, c = camera.position, taken = [], L = NAMES.map((l, i) => [Math.hypot(l.x - walk.x, l.z - walk.y), l, i]).sort((a, b) => a[0] - b[0]);
    const seen = (x, y, z) => !HOUSES.some((b) => { let lo = 0.001, hi = 0.97; for (const q of [[c.x, x, b[0], b[1]], [c.y, y, GROUND, b[4]], [c.z, z, b[2], b[3]]]) { const d = q[1] - q[0]; if (Math.abs(d) < 1e-6) { if (q[0] < q[2] || q[0] > q[3]) return false; continue; } let a = (q[2] - q[0]) / d, e = (q[3] - q[0]) / d; if (a > e) [a, e] = [e, a]; lo = Math.max(lo, a); hi = Math.min(hi, e); } return lo < hi; });
    L.forEach((q) => { const l = q[1], i = q[2], y = GROUND + Math.min(l.y, 7) + 3; let show = i > 0 && q[0] > 16 && q[0] < 330; if (show) { vp.set(l.x, y, l.z).project(camera); show = vp.z < 1 && Math.abs(vp.x) < 1 && Math.abs(vp.y) < 1 && seen(l.x, y, l.z); } if (show) { if (!l.metres) { l.metres = document.createElement('span'); l.el.appendChild(l.metres); } l.metres.hidden = false; l.metres.textContent = tr('{0} m', Math.round(q[0] / 10) * 10); l.el.style.visibility = ''; l.w = l.el.offsetWidth; l.h = l.el.offsetHeight; const x = (vp.x + 1) / 2 * w, yy = (1 - vp.y) / 2 * h; show = x - l.w / 2 > shown.L - 4 && x + l.w / 2 < w - 4 && yy > shown.T && !taken.some((t) => Math.abs(t[0] - x) < (t[2] + l.w) / 2 + 6 && Math.abs(t[1] - yy) < (t[3] + l.h) / 2 + 4) && taken.length < 6; if (show) { taken.push([x, yy, l.w, l.h]); l.sx = x; l.sy = yy; l.el.style.transform = 'translate(-50%,-50%) translate(' + x.toFixed(1) + 'px,' + yy.toFixed(1) + 'px)'; } } l.on = show; l.el.style.visibility = show ? '' : 'hidden'; });
  }
  const mapBox = document.getElementById('map'), mapC = document.getElementById('map-canvas'), MAPNAMES = NAMES.map((n, i) => i);
  function openMap(on) {
    mapBox.hidden = !on; if (!on) return; const c = chartOf(), W = mapC.parentElement.clientWidth, H = mapC.parentElement.clientHeight, s = Math.min(W / MAPBOX[2], H / MAPBOX[3]), D = Math.min(2, window.devicePixelRatio || 1), w = MAPBOX[2] * s, h = MAPBOX[3] * s; mapC.width = w * D; mapC.height = h * D; mapC.style.width = w + 'px'; mapC.style.height = h + 'px';
    const g = mapC.getContext('2d'), X = (x) => (x - MAPBOX[0]) * s, Y = (z) => (z - MAPBOX[1]) * s; g.setTransform(D, 0, 0, D, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, w, h); g.font = '500 13px "Golos Text",system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const taken = [[X(walk.x), Y(walk.y), 30, 30]];
    MAPNAMES.forEach((i) => { const l = NAMES[i], t = l.el.firstChild.nodeValue.replace(tr('House '), '').replace(/ House$/, ''), tw = g.measureText(t).width + 10, x = clamp(X(l.x), tw / 2 + 2, w - tw / 2 - 2), y = Y(l.z); if (taken.some((q) => Math.abs(q[0] - x) < (q[2] + tw) / 2 && Math.abs(q[1] - y) < (q[3] + 20) / 2)) return; taken.push([x, y, tw, 20]); g.fillStyle = i ? 'rgba(29,27,36,.82)' : '#ff7452'; g.beginPath(); if (g.roundRect) g.roundRect(x - tw / 2, y - 10, tw, 20, 6); else g.rect(x - tw / 2, y - 10, tw, 20); g.fill(); g.fillStyle = i ? '#f1eef4' : '#2a0f08'; g.fillText(t, x, y + 0.5); }); arrow(g, X(walk.x), Y(walk.y), 12, walk.yaw); mapC.dataset.s = s;
  }
  mapC.addEventListener('click', (e) => { const r = mapC.getBoundingClientRect(), s = +mapC.dataset.s, q = freeNear((e.clientX - r.left) / s + MAPBOX[0], (e.clientY - r.top) / s + MAPBOX[1]); openMap(false); if (q) { ghost(); jump(q[0], q[1]); } });
  document.getElementById('map-close').addEventListener('click', () => openMap(false)); mapBox.addEventListener('click', (e) => { if (e.target === mapBox) openMap(false); });
  document.getElementById('minimap').addEventListener('click', (e) => { if (walk.out) { openMap(true); return; } const r = e.currentTarget.getBoundingClientRect(), k = 328 / r.width, x = ((e.clientX - r.left) * k - OX) / KM, y = ((e.clientY - r.top) * k - OY) / KM; if (roomAt(x, y)) standAt([x, y, walk.yaw]); });
  document.getElementById('walk-swap').addEventListener('click', () => { if (walk.out) stroll(false, HALLSPOT); else { walk.street = HOME.out.slice(); stroll(true); } });
  document.getElementById('walk-door').addEventListener('click', () => { if (!door) return; const q = door.w.at[1 - door.k]; ghost(); jump(q[0] + q[2] * 0.8, q[1] + q[3] * 0.8, Math.atan2(-q[2], -q[3])); });
  document.querySelectorAll('[data-stroll]').forEach((b) => b.addEventListener('click', () => { if (phone()) openPane(''); if (walk.out) return; if (walk.on || !state.fac) { walk.street = HOME.out.slice(); stroll(true); } else stroll(true, 'here'); }));
  function tapWalk(x, y) { // a tap on the floor or the ground sends the walker there
    vp.set(x / stage.clientWidth * 2 - 1, 1 - y / stage.clientHeight * 2, 0.5).unproject(camera).sub(camera.position).normalize(); if (vp.y > -0.03) return; const d = -(walk.out ? EYE : 1.6) / vp.y, far = Math.min(d, walk.out ? 60 : 8), k = far / Math.max(1e-3, d); walk.goal = [walk.x + vp.x * d * k, walk.y + vp.z * d * k, performance.now() + 16000]; dirty = true;
  }
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const tag = e.target && e.target.tagName; if (tag === 'INPUT' && e.code !== 'Escape') return; // the hand of the clock has its own keys
    if (e.code === 'Escape') { if (!mapBox.hidden) openMap(false); else if (walk.out) goTo('facBlock'); else if (walk.on) setWalk(false); else if (!panel.hidden) openPane(''); return; }
    if (walk.on) { if (/^Arrow|^Key[WASDQE]$|^Shift/.test(e.code)) { keys[e.code] = true; if (tag !== 'BUTTON' || /^Arrow/.test(e.code)) e.preventDefault(); } return; }
    if (tag === 'BUTTON' || (anim && anim.lock)) return; let used = true;
    if (e.key === 'ArrowLeft') turnBy(0.08, 0); else if (e.key === 'ArrowRight') turnBy(-0.08, 0); else if (e.key === 'ArrowUp') turnBy(0, 0.06); else if (e.key === 'ArrowDown') turnBy(0, -0.06); else if (e.key === '+' || e.key === '=') { zoomBy(0.9); e.preventDefault(); return; } else if (e.key === '-') { zoomBy(1.1); e.preventDefault(); return; } else used = false;
    if (used) { e.preventDefault(); freeView(); applyCam(); }
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; }); window.addEventListener('blur', () => { keys = {}; });
  { // on-screen stick for touch
    let id = null; const knob = joyEl.firstElementChild;
    const set = (e) => { const r = joyEl.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } joy.x = x; joy.y = y; knob.style.transform = 'translate(' + (x * 34).toFixed(0) + 'px,' + (y * 34).toFixed(0) + 'px)'; }, end = () => { id = null; joy.x = joy.y = 0; knob.style.transform = ''; };
    joyEl.addEventListener('pointerdown', (e) => { id = e.pointerId; joyEl.setPointerCapture(id); set(e); e.preventDefault(); }); joyEl.addEventListener('pointermove', (e) => { if (e.pointerId === id) set(e); }); joyEl.addEventListener('pointerup', end); joyEl.addEventListener('pointercancel', end);
  }

  const pointers = new Map(); let pinch = 0, tap = null; const at = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function labelAt(x, y) { // a name in the picture works as a button: rooms, houses, places, the flat's own tag
    const slack = coarse() ? 8 : 3, hit = (l) => l.on && l.go && Math.abs(l.sx - x) < l.w / 2 + slack && Math.abs(l.sy - y) < l.h / 2 + slack; if (!state.labels || (walk.on && !walk.out)) return '';
    if (state.fac) { if (!markTag.hidden) { const r = markTag.getBoundingClientRect(), s = stage.getBoundingClientRect(); if (x > r.left - s.left - slack && x < r.right - s.left + slack && y > r.top - s.top - slack && y < r.bottom - s.top + slack) return 'all'; } if (nameBox.hidden) return ''; const n = NAMES.find(hit); return n ? n.go : ''; }
    if (labelBox.hidden) return ''; const n = LABELS.find(hit); return n ? n.go : '';
  }
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); tap = pointers.size === 1 && e.button === 0 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; if (pointers.size === 2) { const p = Array.from(pointers.values()); pinch = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y); } });
  canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse') canvas.style.cursor = labelAt.apply(null, at(e)) ? 'pointer' : ''; return; }
    if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 7) return; tap = null; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (walk.on) { walk.goal = null; walk.yaw += dx * 0.005; walk.pitch += dy * 0.004; walkCam(); drawMini(); return; } if (anim && anim.lock) return;
    if (pointers.size === 2) { const q = Array.from(pointers.values()), d = Math.hypot(q[0].x - q[1].x, q[0].y - q[1].y), r = canvas.getBoundingClientRect(), f = pinch > 0 ? pinch / d : 1; pinch = d; pan(dx / 2, dy / 2); zoomBy(f, (q[0].x + q[1].x) / 2 - r.left, (q[0].y + q[1].y) / 2 - r.top); return; }
    freeView(); if ((e.shiftKey || e.buttons === 2) !== mapMode) pan(dx, dy); else turnBy(dx * 0.0065, dy * 0.0055); applyCam();
  });
  const drop = (e) => { pointers.delete(e.pointerId); pinch = 0; }; canvas.addEventListener('pointerup', (e) => { if (tap && performance.now() - tap.t < 450) { const go = labelAt.apply(null, at(e)); if (go) goTo(go); else if (walk.on) { const q = at(e); tapWalk(q[0], q[1]); } } tap = null; drop(e); }); canvas.addEventListener('pointercancel', drop); canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (walk.on || (anim && anim.lock)) return; const q = at(e); zoomBy(Math.exp(clamp(e.deltaY * (e.deltaMode === 1 ? 30 : 1), -160, 160) * 0.0012), q[0], q[1]); }, { passive: false });

  // the pad: hold a button to keep moving; from the keyboard each press is one step
  let held = ''; const PADKEY = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', turnL: 'ArrowLeft', turnR: 'ArrowRight' };
  function drive(k, dt) {
    if (anim && anim.lock) return; if (k === 'plus' || k === 'minus') { if (zoomBy(Math.exp((k === 'plus' ? -1.3 : 1.3) * dt))) letGo(); return; }
    const v = cam.r * 0.42 * dt; freeView(); if (k === 'turnL') turnBy(1.15 * dt, 0); else if (k === 'turnR') turnBy(-1.15 * dt, 0); else shift(k === 'left' ? -v : k === 'right' ? v : 0, k === 'up' ? v : k === 'down' ? -v : 0); applyCam();
  }
  function letGo() { if (!held) return; const b = pad.querySelector('.held'); if (b) b.classList.remove('held'); if (PADKEY[held]) keys[PADKEY[held]] = false; held = ''; }
  const homeView = () => { if (walk.out) { ghost(); jump(HOME.out[0], HOME.out[1], HOME.out[2]); } else if (walk.on) standAt(HALLSPOT); else goTo(!state.fac ? 'all' : lastLevel === '3' ? 'facTop' : lastLevel === '2' ? 'facAll' : 'facBlock'); };
  pad.querySelectorAll('[data-pad]').forEach((b) => { const k = b.dataset.pad;
    b.addEventListener('pointerdown', (e) => { if (e.button || k === 'home') return; b.setPointerCapture(e.pointerId); letGo(); held = k; b.classList.add('held'); if (walk.on) keys[PADKEY[k]] = true; else drive(k, 0.05); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => b.addEventListener(n, letGo)); b.addEventListener('contextmenu', (e) => e.preventDefault());
    b.addEventListener('click', (e) => { if (k === 'home') homeView(); else if (e.detail === 0) { if (walk.on) { const c = PADKEY[k]; keys[c] = true; setTimeout(() => { keys[c] = false; }, 260); } else drive(k, 0.25); } }); });
  window.addEventListener('blur', letGo);

  // ---------- the menu ----------
  function openPane(name) {
    const was = panel.hidden ? '' : panel.dataset.at; if (name === was) name = ''; panel.hidden = !name; panel.dataset.at = name; state.menu = name;
    if (name) { panel.querySelectorAll('[data-pane]').forEach((p) => { p.hidden = p.dataset.pane !== name; }); panel.scrollTop = 0; } rail.querySelectorAll('[data-open]').forEach((b) => b.setAttribute('aria-expanded', String(b.dataset.open === name))); settle();
  }
  function settle(now) { // the menu took or freed some room: move the picture over
    measure(); if (now || still()) { Object.assign(shown, free); slide = null; lens(); } else slide = { t: 0, last: 0, from: Object.assign({}, shown) }; if (!now) refit(); dirty = true;
  }
  function stepSlide(now) { if (!slide) return; slide.t += slide.last ? Math.min(60, now - slide.last) : 0; slide.last = now; const k = Math.min(1, slide.t / 380), e = 1 - Math.pow(1 - k, 3); ['L', 'T', 'R', 'B'].forEach((q) => { shown[q] = mix(slide.from[q], free[q], e); }); if (k >= 1) slide = null; lens(); }
  rail.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => openPane(b.dataset.open)));
  panel.querySelectorAll('.pane > header').forEach((h) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'close'; b.setAttribute('aria-label', tr('Close the menu')); b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>'; b.addEventListener('click', () => { const back = rail.querySelector('[aria-expanded=true]'); openPane(''); if (back) back.focus({ preventScroll: true }); }); h.appendChild(b); });
  NAMES.map((n, i) => i).slice(1).forEach((i) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.view = NAMES[i].go; b.setAttribute('aria-pressed', 'false'); b.textContent = NAMES[i].el.firstChild.nodeValue; NAMES[i].chip = b; document.getElementById('places').appendChild(b); }); document.getElementById('places').parentNode.hidden = NAMES.length < 2;
  document.querySelectorAll('.looks [data-design]').forEach((b) => { const L = LOOKS[b.dataset.design], q = document.createElement('i'); (L ? L.legend.map((c) => c[1]) : ['#6B5536', '#4B417A', '#356B4B', '#3657B0', '#2F6676', '#41455C']).forEach((c) => { const s = document.createElement('b'); s.style.background = c; q.appendChild(s); }); b.appendChild(q); });
  let hintTimer = 0; function hintFor() { // a short note after each change of mode
    const t = coarse(); hint.textContent = walk.out ? (t ? tr('Circle on the right or a tap on the ground: walk. Tap the map to jump') : tr('W, A, S, D or a click on the ground: walk, Shift: run. The map in the corner takes you anywhere')) : walk.on ? (t ? tr('Circle on the right: walk. Drag the screen to look around') : tr('W, A, S, D or the arrows: walk. Look around with the mouse, Esc: leave')) : mapMode ? (t ? tr('Move the map with a finger. Tap a name to fly there') : tr('Drag the map. Click a name to fly there')) : state.fac ? tr('Drag to fly around. The name of a place or a building works as a button') : tr('Drag to rotate. Zoom out and the camera flies out to the building');
    hint.classList.remove('off'); clearTimeout(hintTimer); hintTimer = setTimeout(() => hint.classList.add('off'), 5200);
  }
  { const b = document.getElementById('full'), el = document.documentElement; if (document.fullscreenEnabled && el.requestFullscreen) { b.hidden = false; b.addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen(); else el.requestFullscreen().catch(() => { b.hidden = true; }); }); } }

  // ---------- controls in the rail ----------
  function setWall(mode, skip) { if (walk.on) goTo('all', true); state.wall = mode; press('wall', mode); if (skip) return; if (state.sec || state.fac) { goTo('all'); return; } if (!still()) ghost(); showModel(); refit(); }
  function setDesign(name) { // a design by name, or the zone scheme
    if (name === 'scheme') { turn++; document.getElementById('wait').hidden = true; setStyle('scheme'); return; }
    if (!LOOKS[name]) return; press('design', name); fillLegend(name); setLook(name).then(() => { if (state.look === name) { if (state.style !== 'interior') setStyle('interior'); press('design', name); } });
  }
  function fillLegend(name) { const ul = document.getElementById('legend-list'); ul.textContent = ''; LOOKS[name].legend.forEach((q) => { const li = document.createElement('li'), s = document.createElement('span'); s.className = 'sw'; s.style.background = q[1]; li.append(s, q[0]); ul.appendChild(li); }); }
  function setPlan(name) { // another layout: the same walls, another set of furniture
    if (name === state.plan) return; press('plan', name); walk.seen = {}; walk.room = -1; setLook(state.look, name).then(() => { press('plan', state.plan); if (walk.on) walkHud(); });
  }
  function setSeason(name, skip, byDate) { // the street and what the windows show; the date goes with it, and the sun with the date
    state.season = name === 'winter' ? 'winter' : 'summer'; press('season', state.season); if (!byDate && winterDay(state.day) !== (state.season === 'winter')) { const light = NOW.el > 0; state.day = PRESET[state.season]; if (skip) return; { const t = dayTimes(state.day); if (light && !t.all) state.hour = clamp(state.hour, t.up + 0.6, t.down - 0.8); } /* a day stays a day, though winter days are short */ readSun(); face(); sunTable(); tone(); } NAMES.forEach((l) => { if (l.alt) { l.el.firstChild.nodeValue = l.alt[state.season === 'winter' ? 1 : 0]; if (l.chip) l.chip.textContent = l.el.firstChild.nodeValue; l.w = 0; } }); SNOW.value = state.season === 'winter' ? 1 : 0; if (skip) return;
    if (!out) { goTo('facAll'); return; } if (state.fac || walk.on) ghost(); dressSeason(); applyLight(); if (walk.out) { fillPools(walk.x, walk.y, true); out.aim = null; walkCam(); walkHud(); } if (out && !walk.on && !state.fac) { dressOutside(); if (!byDate) goTo('facAll'); } else if (state.fac && !walk.out) applyCam(); fall(); dirty = true;
  }
  function planTexts() { // names that depend on the layout: labels on the model and buttons of the rooms
    if (CK.times) { sunTable(); face(); }
    LABELS.forEach((l) => { if (l.r.free) return; l.el.firstChild.nodeValue = roomName(l.r); l.w = 0; }); document.querySelectorAll('[data-room]').forEach((b) => { b.textContent = roomName(ROOMS.find((r) => r.id === b.dataset.room)); }); dirty = true;
  }
  function setStyle(mode, skip) { state.style = mode; press('design', mode === 'scheme' ? 'scheme' : state.look); document.getElementById('legend-interior').hidden = mode !== 'interior'; document.getElementById('legend-scheme').hidden = mode !== 'scheme'; document.getElementById('group-light').hidden = mode !== 'interior'; tone(); if (!skip) showModel(); }
  function setCurtains(mode, skip) { state.curtains = mode; press('curtains', mode); if (!skip) { ghost(); showModel(); stale = ALLROOMS.slice(); } }
  const BACK = [[30, '#f3f2ee', '#cfcec8'], [11, '#f3efe8', '#cfc9c0'], [5, '#ecdccb', '#b9a698'], [1.5, '#cba592', '#7d6264'], [-1, '#77606a', '#3e3341'], [-4, '#3f3949', '#1f1c28'], [-9, '#2b2939', '#131219'], [-16, '#232330', '#0f0f16']];
  function tone() { // the page is light by day and dark in the evening, like the model
    const root = document.documentElement, on = state.style === 'interior', want = state.light === 'day' && on ? 'day' : 'evening'; if (root.dataset.tone !== want) root.dataset.tone = want; stage.classList.toggle('scheme', !on); if (!on) { root.style.removeProperty('--bg-in'); root.style.removeProperty('--bg-out'); return; }
    const q = ramp(BACK, NOW.el), css = (c) => 'rgb(' + c.map((v) => Math.round(v * 255)).join(',') + ')'; root.style.setProperty('--bg-in', css(q[0])); root.style.setProperty('--bg-out', css(q[1])); PAGE.value.setRGB(q[0][0], q[0][1], q[0][2]).convertSRGBToLinear();
  }
  function setLabels(on) { state.labels = on; document.getElementById('toggle-labels').setAttribute('aria-pressed', String(on)); dirty = true; }
  canvas.addEventListener('webglcontextrestored', () => { stale = ALLROOMS.slice(); dirty = true; });
  [['view', goTo], ['wall', setWall], ['design', setDesign], ['curtains', setCurtains], ['light', setLight], ['lamps', setLamps], ['frames', setFrames], ['plan', setPlan], ['season', setSeason]].forEach((p) => document.querySelectorAll('button[data-' + p[0] + ']').forEach((b) => b.addEventListener('click', () => { const v = b.dataset[p[0]]; if (p[0] === 'view' && phone() && VIEWS[v].fac) openPane(''); p[1](v); })));
  levels.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => goTo(b.dataset.go)));
  document.getElementById('toggle-labels').addEventListener('click', () => setLabels(!state.labels));

  // ---------- size and render on demand ----------
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); settle(true); if (state.view && !walk.on && !(anim && anim.lock)) { if (anim) fly(pose(state.view), { dur: 420 }); else setCam(pose(state.view)); } dirty = true;
  }
  function render() {
    if (walk.on && !walk.out && stale.length && !CK.moving) snapRoom(); compass();
    renderer.setRenderTarget(null); renderer.autoClear = false; renderer.setClearColor(0x000000, 0); renderer.clear();
    renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping;
    if (walk.on && !walk.out) { farCam.view = camera.view; farCam.fov = camera.fov; farCam.aspect = camera.aspect; farCam.position.copy(camera.position); farCam.quaternion.copy(camera.quaternion); farCam.updateProjectionMatrix(); outside(farCam); renderer.clearDepth(); } else if (state.fac) { outside(camera); }
    if (live && state.style === 'scheme') { renderer.outputEncoding = THREE.LinearEncoding; renderer.toneMapping = THREE.NoToneMapping; }
    if (!walk.out || Math.hypot(walk.x - MIDX, walk.y - MIDY) < 170) renderer.render(live ? sceneZone : sceneIn, camera); placeLabels(); markFlat(); placeNames();
  }
  function outside(cam) { const zone = renderer.shadowMap.needsUpdate; renderer.shadowMap.needsUpdate = out.shadow; renderer.render(sceneOut, cam); out.shadow = false; renderer.shadowMap.needsUpdate = zone; }
  let before = 0, busy = 0, idle = 0, slow = 0; const FULLRES = Math.min(window.devicePixelRatio || 1, 2); let sharp = FULLRES, wish = FULLRES;
  function setSharp(q) { if (Math.abs(q - sharp) < 0.01) return; sharp = q; renderer.setPixelRatio(q); renderer.setSize(stage.clientWidth, stage.clientHeight, false); dirty = true; }
  function frame(now) {
    const dt = Math.min(0.06, (now - before) / 1000), gap = now - before; before = now; if (held && !walk.on) drive(held, dt); if (walk.on && !walk.out && stale.length && !CK.moving) dirty = true; stepClock(dt); stepSlide(now); stepAnim(now); stepWalk(now);
    if (dirty) { // on a slow phone the picture is drawn a little coarser while it moves and sharp again once it stands
      idle = 0; busy++; if (busy > 3 && gap < 400) slow = slow * 0.8 + gap * 0.2; if (busy > 8 && slow > 48 && wish > 1) { wish = Math.max(1, wish * 0.72); slow = 30; busy = 0; } if (busy > 2) setSharp(wish); dirty = false; render();
    } else if (++idle > 12) { busy = 0; if (sharp !== FULLRES) { setSharp(FULLRES); dirty = false; render(); } } requestAnimationFrame(frame);
  }

  function start(saved) {
    const splash = document.getElementById('splash'); state.clock = state.clock !== false && stage.clientHeight > 480; let menu = stage.clientWidth >= 900 && stage.clientHeight >= 560 ? 'rooms' : ''; // on a small screen the picture comes first
    if (saved && typeof saved === 'object') {
      if (saved.wall === 'full' || saved.wall === 'mid' || saved.wall === 'cut') state.wall = saved.wall; if (typeof saved.labels === 'boolean') state.labels = saved.labels; if (saved.view in VIEWS) state.view = saved.view; if (typeof saved.menu === 'string' && (!saved.menu || panel.querySelector('[data-pane="' + saved.menu + '"]'))) menu = saved.menu;
      if (saved.style === 'interior' || saved.style === 'scheme') state.style = saved.style; if (LOOKLIST.indexOf(saved.look) >= 0) state.look = saved.look; if (LAYOUTS.some((l) => l.id === saved.plan)) state.plan = saved.plan; if (saved.season === 'winter') state.season = 'winter'; if (saved.hour >= 0 && saved.hour < 24) state.hour = +saved.hour; else if (saved.light) state.light = saved.light; if (saved.day >= 1 && saved.day <= 365) state.day = Math.round(saved.day); if (saved.lamps === 'on' || saved.lamps === 'off') state.lamps = saved.lamps; if (typeof saved.clock === 'boolean') state.clock = saved.clock; if (saved.frames && FRAMESETS[saved.frames]) state.frames = saved.frames; if (saved.curtains === 'open' || saved.curtains === 'closed' || saved.curtains === 'off') state.curtains = saved.curtains;
    }
    fillLegend(state.look); press('plan', state.plan); planTexts(); setStyle(state.style, true); setCurtains(state.curtains, true); setLamps(state.lamps, true); clockUi(); startTime(); setSeason(winterDay(state.day) ? 'winter' : 'summer', true, true); setTime(state.hour, state.day, true); tone(); sunTable(); openClock(state.clock, true); setWall(state.wall, true); setLabels(state.labels);
    loadMaps(planId()).then(() => new Promise((go) => setTimeout(go, 30))).then(() => {
      progress(82); makeTextures(); makeLookTextures(); blank = tex('white', true); makeStudio();
      if (window.__bake) window.__bake({ buildModel, TYPES, TEX, meanOf, ATLAS_W, CUT, FULL, shape: () => ({ rooms: [].concat.apply([], ROOMS.filter((r) => !r.open).map((r) => r.rects)), wins: FACE.map((f) => { const b = f.o.b, k = f.dir === 'n' || f.dir === 'w' ? -1 : 1, inner = { n: b[3], s: b[1], w: b[2], e: b[0] }[f.dir]; return ['nesw'.indexOf(f.dir), inner + k * (frameAt(f.o) + 0.0375), inner, f.a, f.z, f.o.sill, f.o.head]; }), full: FULL, ids: LOOKLIST.reduce((l, k) => l.concat(LAYOUTS.map((p) => [k, p.id])), []) }) });
      showModel(); progress(100); walkUi(); if (menu) openPane(menu); resize(); goTo(state.view || 'all', true);
      if (!still() && !state.fac && state.view === 'all') { const p = pose('all'); setCam(Object.assign({}, p, { theta: p.theta - 0.55, phi: p.phi * 0.8, r: p.r * 1.32 })); fly(p, { dur: 1500 }); } splash.classList.add('off'); setTimeout(() => { splash.hidden = true; }, 700);
      if (window.ResizeObserver) new ResizeObserver(resize).observe(stage); else window.addEventListener('resize', resize);
      requestAnimationFrame(frame); { const ahead = () => { if (state.style !== 'interior' || MODELS['full|' + planId()]) return; if (anim || CK.moving || held) { setTimeout(ahead, 1500); return; } getModel('full', true); }; if (!window.__test) setTimeout(ahead, 3500); } // the rooms at full height, ready before the sun first looks in
      if (window.__test) window.__test({ setSeason, setPlan, setLook, setDesign, walk, state, setWalk, goTo, setWall, setStyle, setCurtains, setLight, setTime, setLamps, setFrames, settleClock, seeSun, sunAt, dayTimes, sunHours, SUNROOMS, PANES, PLACE, roofs, NOW, CK, walkCam, walkHud, resize, blocked, MODELS, EXPO, applyLight, cam, target, outside: () => out, sceneOut, camera, applyCam, renderer, VIEWS, pose, setCam, fly, HOUSES, audit, LAYOUTS, LOOKLIST, ROOMS, OPEN, PLAN, OWN, HOME, itemsOf, itemBox, ITEMS, inHouse, stepAnim, enter, openPane, settle, free, standAt, anim: () => anim, stroll, jump, openMap, aim: (x, z) => aimSun(v3(x, 0, z), 62), ev: (s) => eval(s), setAnim: (a) => { anim = a; }, snap: (q) => { while (walk.on && !walk.out && stale.length) snapRoom(); dirty = false; render(); const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = canvas.width; c.height = canvas.height; g.fillStyle = getComputedStyle(document.body).backgroundColor; g.fillRect(0, 0, c.width, c.height); g.drawImage(canvas, 0, 0); return c.toDataURL('image/jpeg', q || 0.92); } });
    }).catch((e) => { console.error(e); splash.hidden = true; document.getElementById('nogl').hidden = false; });
  }
  if (hot && hot.snapshot) hot.snapshot(() => ({ wall: state.wall, labels: state.labels, view: state.view || 'all', style: state.style, look: state.look, plan: state.plan, season: state.season, curtains: state.curtains, hour: +state.hour.toFixed(3), day: state.day, lamps: state.lamps, clock: state.clock, frames: state.frames, menu: panel.hidden ? '' : panel.dataset.at }));
  if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
