  'use strict';
  const canvas = document.getElementById('view'), stage = canvas.parentElement, labelBox = document.getElementById('labels');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  // ---------- data of this flat and this complex, put in by scripts/build.py ----------
  const FLAT = /*FLAT_DATA*/{}, SITE = /*SITE_DATA*/null, FRAMES = /*FRAMES*/[];
  const WORDS = /*WORDS*/{}, tr = (s, ...v) => (WORDS[s] || s).replace(/\{(\d)\}/g, (m, i) => v[i]); // the page is written in English; assets/engine/lang/<language>.json turns it into another language

  // ---------- state (kept across a republish of the page) ----------
  const hot = window.claude && window.claude.hot;
  const state = Object.assign({ sec: '', fac: '', wall: 'cut', labels: true, view: 'all', style: 'interior', curtains: 'open', light: 'evening', hour: -1, day: 0, lamps: 'auto', clock: true, look: 'mix', plan: '', season: 'summer' }, FLAT.start || {}); // hour and day are worked out at the start when flat.json does not give them

  let renderer;
  try {
    if (!window.THREE) throw new Error('three.js did not load');
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) {
    document.getElementById('nogl').hidden = false; document.getElementById('splash').hidden = true;
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
