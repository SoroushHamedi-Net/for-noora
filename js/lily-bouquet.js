// ============================================================
// Pink & Sumac Dominant Multi-Lily Bouquet (WebGL Point-Lines)
// Custom Edition for Noora — Dec 3rd Finale
// Extracted verbatim from lily-bouquet-pink-sumac.html
// Lifecycle-controlled: runs animation loop ONLY when Stage 3 is active
// ============================================================

export function createLilyBouquetController(canvas) {
  let initialized = false;
  let running = false;
  let rafId = null;
  let gl = null;

  // State exposed across start/pause
  let paused = false;
  let t = 0;
  let bloomProgress = 0;
  let last = 0;
  let W = 0;
  let H = 0;
  let DPR = 1;

  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  const orbit = {
    yaw: 0,
    pitch: 0,
    tyaw: 0,
    tpitch: 0,
    zoom: 7.4,
    tzoom: 7.4,
    dragging: false,
    lx: 0,
    ly: 0,
  };
  const activePointers = new Map();
  let lastPinchDist = null;

  // WebGL resources
  let prog = null;
  let loc = {};
  let U = {};
  let B = null;

  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);

  function initEngine() {
    if (initialized || !canvas) return false;
    gl = canvas.getContext('webgl', { antialias: true, alpha: true, preserveDrawingBuffer: true });
    if (!gl) return false;

    const TAU = Math.PI * 2;
    let _s = 20261203;
    function rand() {
      _s = (_s * 1664525 + 1013904223) >>> 0;
      return _s / 4294967296;
    }
    const rnd = (a, b) => a + rand() * (b - a);
    const smooth = (a, b, x) => {
      x = clamp((x - a) / (b - a));
      return x * x * (3 - 2 * x);
    };
    const mix3 = (a, b, tVal) => [
      a[0] + (b[0] - a[0]) * tVal,
      a[1] + (b[1] - a[1]) * tVal,
      a[2] + (b[2] - a[2]) * tVal,
    ];
    const norm = v => {
      const l = Math.hypot(v[0], v[1], v[2]) || 1;
      return [v[0] / l, v[1] / l, v[2] / l];
    };
    const cross = (a, b) => [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ];
    const LIGHT = norm([-0.30, 0.58, 0.82]);

    const PTS = [];
    const HAIR = [];
    const CONN = [];
    const surfSamples = [];
    function put(arr, p, c, v, seed, flag) {
      arr.push(p[0], p[1], p[2], c[0], c[1], c[2], v[0], v[1], v[2], seed, flag);
    }

    function frame(center, axis) {
      const Z = norm(axis);
      let X = cross([0, 1, 0], Z);
      if (Math.hypot(...X) < 1e-3) X = [1, 0, 0];
      X = norm(X);
      const Y = cross(Z, X);
      return {
        pt: p => [
          center[0] + X[0] * p[0] + Y[0] * p[1] + Z[0] * p[2],
          center[1] + X[1] * p[0] + Y[1] * p[1] + Z[1] * p[2],
          center[2] + X[2] * p[0] + Y[2] * p[1] + Z[2] * p[2],
        ],
        dir: p => [
          X[0] * p[0] + Y[0] * p[1] + Z[0] * p[2],
          X[1] * p[0] + Y[1] * p[1] + Z[1] * p[2],
          X[2] * p[0] + Y[2] * p[1] + Z[2] * p[2],
        ],
      };
    }

    // Hero Palettes: Sumac (سماقی) & Vivid/Pastel Pink (صورتی) as stars + Pearl White & Soft Lavender accents
    const PALETTES = {
      // HERO 1: Rich Sumac / Deep Crimson-Wine Lily (سماقی مخملی)
      sumac: {
        mid: [0.48, 0.03, 0.14],
        outer: [0.76, 0.08, 0.24],
        edge: [0.96, 0.44, 0.58],
        vein: [0.22, 0.01, 0.07],
        nectar: [0.62, 0.14, 0.22],
        spot: [0.16, 0.01, 0.05],
        spotCount: 105,
        spotStr: 0.90,
        spotRange: [0.07, 0.62],
        backA: [0.58, 0.10, 0.24],
        backB: [0.42, 0.30, 0.24],
        hairBase: [0.92, 0.34, 0.50],
        hairTip: [1.00, 0.80, 0.88],
        antherA: [0.68, 0.24, 0.05],
        antherB: [0.96, 0.48, 0.12],
        filA: [0.86, 0.24, 0.40],
        filB: [0.98, 0.54, 0.66],
        budTip: [0.74, 0.10, 0.26],
        recurve: 1.04,
        darkCenter: true,
      },

      // HERO 2: Vivid Stargazer Pink (صورتی سرخابی درخشان)
      stargazerPink: {
        mid: [0.92, 0.12, 0.46],
        outer: [0.99, 0.44, 0.70],
        edge: [1.00, 0.93, 0.97],
        vein: [0.56, 0.03, 0.24],
        nectar: [0.84, 0.92, 0.28],
        spot: [0.44, 0.02, 0.16],
        spotCount: 115,
        spotStr: 0.90,
        spotRange: [0.08, 0.68],
        backA: [0.88, 0.42, 0.64],
        backB: [0.62, 0.70, 0.36],
        hairBase: [1.00, 0.76, 0.90],
        hairTip: [1.00, 0.96, 0.99],
        antherA: [0.78, 0.26, 0.05],
        antherB: [1.00, 0.52, 0.10],
        filA: [0.86, 0.92, 0.68],
        filB: [1.00, 0.94, 0.96],
        budTip: [0.96, 0.44, 0.68],
        recurve: 1.0,
      },

      // HERO 3: Soft Strawberry-Blush Pink (صورتی پاستلی توت‌فرنگی)
      blushPink: {
        mid: [0.98, 0.52, 0.72],
        outer: [1.00, 0.76, 0.88],
        edge: [1.00, 0.96, 0.99],
        vein: [0.84, 0.26, 0.52],
        nectar: [0.90, 0.92, 0.44],
        spot: [0.70, 0.12, 0.36],
        spotCount: 75,
        spotStr: 0.72,
        spotRange: [0.08, 0.56],
        backA: [0.94, 0.68, 0.80],
        backB: [0.70, 0.76, 0.46],
        hairBase: [1.00, 0.82, 0.92],
        hairTip: [1.00, 0.98, 1.00],
        antherA: [0.72, 0.24, 0.08],
        antherB: [0.96, 0.46, 0.18],
        filA: [0.92, 0.90, 0.78],
        filB: [1.00, 0.94, 0.96],
        budTip: [0.99, 0.66, 0.82],
        recurve: 0.96,
      },

      // ACCENT 1: Pearl White Casablanca (سفید مرواریدی برای کنتراست)
      pearlWhite: {
        mid: [0.95, 0.94, 0.99],
        outer: [0.99, 0.98, 1.00],
        edge: [1.00, 0.96, 0.99],
        vein: [0.84, 0.82, 0.88],
        nectar: [0.72, 0.86, 0.46],
        spot: [0.92, 0.76, 0.86],
        spotCount: 24,
        spotStr: 0.32,
        spotRange: [0.06, 0.36],
        backA: [0.88, 0.86, 0.92],
        backB: [0.66, 0.78, 0.50],
        hairBase: [0.94, 0.92, 1.00],
        hairTip: [1.00, 1.00, 1.00],
        antherA: [0.64, 0.18, 0.06],
        antherB: [0.90, 0.36, 0.10],
        filA: [0.68, 0.84, 0.44],
        filB: [0.94, 0.96, 0.88],
        budTip: [0.98, 0.94, 0.98],
        recurve: 1.02,
      },

      // ACCENT 2: Dreamy Chrome-Lavender (یاسی-بنفش ملایم برای هماهنگی با تم سایت)
      lavender: {
        mid: [0.66, 0.38, 0.88],
        outer: [0.84, 0.66, 0.98],
        edge: [0.97, 0.93, 1.00],
        vein: [0.42, 0.16, 0.66],
        nectar: [0.80, 0.88, 0.48],
        spot: [0.36, 0.08, 0.48],
        spotCount: 65,
        spotStr: 0.75,
        spotRange: [0.08, 0.54],
        backA: [0.72, 0.54, 0.86],
        backB: [0.58, 0.66, 0.44],
        hairBase: [0.88, 0.78, 1.00],
        hairTip: [0.98, 0.96, 1.00],
        antherA: [0.68, 0.26, 0.10],
        antherB: [0.94, 0.50, 0.22],
        filA: [0.84, 0.82, 0.94],
        filB: [0.96, 0.92, 1.00],
        budTip: [0.80, 0.58, 0.94],
        recurve: 0.98,
      },
    };

    const LEAF_C = {
      dark: [0.07, 0.23, 0.09],
      light: [0.24, 0.48, 0.18],
      vein: [0.38, 0.60, 0.25],
    };

    function petalSurface(o) {
      const N = 120;
      const R = new Float32Array(N + 1);
      const Zt = new Float32Array(N + 1);
      const PH = new Float32Array(N + 1);
      let r = 0.03 * o.L;
      let z = 0;
      for (let i = 0; i <= N; i++) {
        const u = i / N;
        const ph = o.phi0 + o.a1 * u + o.a2 * u * u * u;
        R[i] = r;
        Zt[i] = z;
        PH[i] = ph;
        r += (Math.sin(ph) * o.L) / N;
        z += (Math.cos(ph) * o.L) / N;
      }
      const ca = Math.cos(o.az);
      const sa = Math.sin(o.az);
      const width = u => o.W * Math.pow(Math.sin(Math.PI * Math.pow(clamp(u, 0, 1), 0.78)), 0.72);
      function pos(u, v) {
        const uc = clamp(u, 0, 1);
        const f = uc * N;
        const i = Math.min(N - 1, f | 0);
        const tVal = f - i;
        const rr = R[i] + (R[i + 1] - R[i]) * tVal;
        const zz = Zt[i] + (Zt[i + 1] - Zt[i]) * tVal;
        const ph = PH[i] + (PH[i + 1] - PH[i]) * tVal;
        const w = width(uc);
        const nr = -Math.cos(ph);
        const nz = Math.sin(ph);
        const tw = o.tw * uc;
        const ct = Math.cos(tw);
        const st = Math.sin(tw);
        const off =
          w *
          (-o.k * v * v +
            o.ruf * Math.sin(uc * o.fr + o.ph + v * 1.3) * v * v * smooth(0.15, 0.6, uc) +
            o.ruf * 0.5 * Math.sin(uc * o.fr * 2.3 + o.ph * 2 - v * 2.0) * Math.abs(v) * v * v * uc -
            0.10 * Math.exp(-(v * v) / 0.02));
        const sv = v * w;
        const sideAmt = sv * ct - off * st;
        const nAmt = sv * st + off * ct;
        const rad = rr + nr * nAmt;
        const zloc = zz + nz * nAmt;
        const tang = sideAmt + o.bend * uc * uc * o.L;
        return [ca * rad - sa * tang, sa * rad + ca * tang, zloc];
      }
      function inner(u) {
        const i = Math.round(clamp(u, 0, 1) * N);
        const ph = PH[i];
        return [-Math.cos(ph) * ca, -Math.cos(ph) * sa, Math.sin(ph)];
      }
      return { pos, width, inner };
    }

    function addPetal(fr, o, mode, pal, nPts, nHair) {
      const S = petalSurface(o);
      const spots = [];
      if (mode === 'lily' && pal && pal.spotCount > 0) {
        const [uMin, uMax] = pal.spotRange || [0.07, 0.65];
        for (let i = 0; i < pal.spotCount; i++) {
          spots.push([
            uMin + (uMax - uMin) * Math.pow(rand(), 1.2),
            rnd(-0.82, 0.82),
            rnd(0.0045, 0.0115) * o.L,
          ]);
        }
      }

      for (let i = 0; i < nPts; i++) {
        const u = Math.pow(rand(), 0.85);
        const v = rnd(-1, 1);
        const av = Math.abs(v);
        const P = S.pos(u, v);
        const e = 0.004;
        const Pu = S.pos(u + e, v);
        const Pv = S.pos(u, v + e);
        let nl = norm(
          cross([Pu[0] - P[0], Pu[1] - P[1], Pu[2] - P[2]], [Pv[0] - P[0], Pv[1] - P[1], Pv[2] - P[2]])
        );
        const ni = S.inner(u);
        if (nl[0] * ni[0] + nl[1] * ni[1] + nl[2] * ni[2] < 0) nl = [-nl[0], -nl[1], -nl[2]];
        let n = fr.dir(nl);
        const Wp = fr.pt(P);
        const front = n[2] > 0;
        if (!front) n = [-n[0], -n[1], -n[2]];

        let c;
        if (mode === 'leaf') {
          c = mix3(LEAF_C.dark, LEAF_C.light, 0.22 + 0.55 * rand() * u);
          if (av < 0.07) c = mix3(c, LEAF_C.vein, 0.55);
        } else if (front) {
          if (pal.darkCenter) {
            const radial = clamp(u * 0.82 + av * 0.46, 0, 1);
            c = mix3(pal.mid, pal.outer, smooth(0.18, 0.72, radial));
            c = mix3(c, pal.edge, Math.max(smooth(0.76, 1.0, av) * 0.92, smooth(0.76, 1.0, u) * 0.82));
          } else {
            c = mix3(pal.mid, pal.outer, smooth(0.24, 0.82, av));
            if (av < 0.12 && u > 0.22) c = mix3(c, pal.vein, 0.35 * (1 - av / 0.12));
            c = mix3(c, pal.edge, Math.max(smooth(0.78, 1.0, av), smooth(0.84, 1.0, u) * 0.66));
          }
          const nect = (1 - smooth(0.10, 0.45, u)) * (1 - smooth(0.08, 0.28 + 0.20 * (1 - u), av));
          c = mix3(c, pal.nectar, nect);
        } else {
          c = mix3(pal.backA, pal.backB, (1 - smooth(0.0, 0.36, av)) * 0.72);
          c = mix3(c, pal.edge, smooth(0.78, 1.0, av) * 0.65);
        }

        if (mode === 'lily' && front && spots.length > 0) {
          const w = S.width(u);
          for (let s = 0; s < spots.length; s++) {
            const sp = spots[s];
            const du = (u - sp[0]) * o.L;
            const dv = (v - sp[1]) * w;
            if (du * du * 0.55 + dv * dv < sp[2] * sp[2]) {
              c = mix3(c, pal.spot, pal.spotStr);
              break;
            }
          }
        }

        const diff = Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
        let sh = (0.40 + 0.80 * diff) * (0.58 + 0.42 * smooth(0, 0.28, u)) * (0.85 + 0.28 * rand());
        if (rand() < 0.05) sh *= 1.5; // luminous stardust shimmer
        c = [Math.min(1, c[0] * sh), Math.min(1, c[1] * sh), Math.min(1, c[2] * sh)];
        put(PTS, Wp, c, [0, 0, 0], rand(), 0);
        if (i % 16 === 0) surfSamples.push(Wp);
      }

      for (let i = 0; i < nHair; i++) {
        const u = 0.06 + 0.94 * Math.pow(rand(), 0.8);
        const v = rand() < 0.5 ? -1 : 1;
        const P = S.pos(u, v);
        const Q = S.pos(Math.min(1.02, u + 0.03 * rnd(-1, 2)), v * 1.3);
        let d = norm([Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]]);
        d = norm([d[0] + rnd(-0.45, 0.45), d[1] + rnd(-0.45, 0.45), d[2] + rnd(-0.45, 0.45)]);
        const len = o.L * rnd(0.025, 0.072) * (rand() < 0.08 ? 2.1 : 1) * (mode === 'leaf' ? 0.55 : 1);
        const Wp = fr.pt(P);
        const V = fr.dir(d).map(x => x * len);
        const base = mode === 'leaf' ? [0.40, 0.58, 0.26] : pal.hairBase;
        const tip = mode === 'leaf' ? [0.68, 0.80, 0.52] : pal.hairTip;
        const seed = rand();
        put(HAIR, Wp, base, V, seed, 0);
        put(HAIR, Wp, tip, V, seed, 1);
      }
    }

    function petalOpts(L, az, inner, recurve = 1.0) {
      return {
        L: L * rnd(0.92, 1.06),
        W: L * (inner ? rnd(0.205, 0.242) : rnd(0.158, 0.188)),
        az,
        phi0: rnd(0.68, 0.88),
        a1: rnd(0.88, 1.22) * (0.85 + 0.15 * recurve),
        a2: rnd(1.15, 2.15) * recurve,
        tw: rnd(-0.82, 0.82),
        bend: rnd(-0.14, 0.14),
        k: rnd(0.22, 0.38),
        ruf: rnd(0.15, 0.28),
        fr: rnd(16, 25),
        ph: rnd(0, TAU),
      };
    }

    function addStamens(fr, L, pal) {
      const base = rnd(0, TAU);
      for (let i = 0; i < 7; i++) {
        const pist = i === 6;
        const a = pist ? rnd(0, TAU) : base + (i * TAU) / 6 + rnd(-0.22, 0.22);
        const len = L * (pist ? 0.78 : rnd(0.56, 0.68));
        const spread = pist ? 0.11 : rnd(0.26, 0.40);
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const at = tVal => {
          const r = spread * len * tVal * tVal;
          const z = len * tVal * (1 - 0.14 * tVal);
          return [ca * r, sa * r, z];
        };

        for (let k = 0; k < 260; k++) {
          const tVal = rand();
          const p = at(tVal);
          const j = 0.007 * L;
          const c = pist ? [0.68, 0.80, 0.42] : mix3(pal.filA, pal.filB, tVal);
          const sh = rnd(0.76, 1.15);
          put(
            PTS,
            fr.pt([p[0] + rnd(-j, j), p[1] + rnd(-j, j), p[2] + rnd(-j, j)]),
            c.map(x => Math.min(1, x * sh)),
            [0, 0, 0],
            rand(),
            0
          );
        }

        const tip = at(1);
        const t0 = at(0.96);
        const ax = norm([tip[0] - t0[0], tip[1] - t0[1], tip[2] - t0[2]]);
        const side = norm(cross(ax, [ca, sa, 0.3]));
        for (let k = 0; k < (pist ? 100 : 250); k++) {
          const s = rnd(-1, 1);
          const th = rnd(0, TAU);
          const rr = (pist ? 0.022 : 0.021) * L * Math.sqrt(1 - s * s);
          const along = pist ? ax : side;
          const o2 = cross(along, pist ? side : ax);
          const hl = (pist ? 0.022 : 0.078) * L;
          const p = [0, 1, 2].map(
            q =>
              tip[q] +
              along[q] * s * hl +
              (o2[q] * Math.cos(th) + (pist ? side[q] : ax[q]) * Math.sin(th)) * rr
          );
          const c = pist ? [0.46, 0.54, 0.24] : mix3(pal.antherA, pal.antherB, rand());
          put(PTS, fr.pt(p), c, [0, 0, 0], rand(), 0);
        }
      }
    }

    function addLily(center, axis, L, paletteName, opts = {}) {
      const pal = PALETTES[paletteName] || PALETTES.stargazerPink;
      const fr = frame(center, axis);
      const base = opts.rot !== undefined ? opts.rot : rnd(0, TAU);
      const n = opts.n || 6000;
      for (let k = 0; k < 2; k++) {
        for (let i = 0; i < 3; i++) {
          const az = base + (i * TAU) / 3 + (k ? TAU / 6 : 0) + rnd(-0.10, 0.10);
          addPetal(fr, petalOpts(L, az, k === 1, pal.recurve || 1.0), 'lily', pal, k ? n : (n * 0.82) | 0, k ? 320 : 260);
        }
      }
      addStamens(fr, L, pal);
    }

    function addLeaf(origin, axis, az, L) {
      const fr = frame(origin, axis);
      addPetal(
        fr,
        {
          L,
          W: L * 0.14,
          az,
          phi0: rnd(0.85, 1.25),
          a1: rnd(0.25, 0.65),
          a2: rnd(0.05, 0.55),
          tw: rnd(-0.45, 0.45),
          bend: rnd(-0.1, 0.1),
          k: 0.48,
          ruf: 0.05,
          fr: 9,
          ph: rnd(0, TAU),
        },
        'leaf',
        null,
        2800,
        85
      );
    }

    function addBud(center, axis, L, paletteName) {
      const pal = PALETTES[paletteName] || PALETTES.stargazerPink;
      const fr = frame(center, axis);
      for (let i = 0; i < 3800; i++) {
        const s = rand();
        const th = rnd(0, TAU);
        const rib = Math.cos(3 * th);
        const rad = 0.175 * L * Math.pow(Math.sin(Math.PI * Math.pow(s, 0.72)), 0.8) * (1 + 0.1 * rib);
        const p = fr.pt([rad * Math.cos(th), rad * Math.sin(th), s * L]);
        let n = fr.dir(norm([Math.cos(th), Math.sin(th), 0.25 - s * 0.5]));
        if (n[2] < 0) n = n.map(x => -x);
        let c = mix3([0.24, 0.44, 0.14], pal.budTip, smooth(0.20, 0.85, s));
        if (rib < -0.75) c = mix3(c, [0.22, 0.34, 0.10], 0.55);
        const sh = (0.34 + 0.78 * Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2])) * rnd(0.86, 1.15);
        put(PTS, p, c.map(x => Math.min(1, x * sh)), [0, 0, 0], rand(), 0);
        if (i % 16 === 0) surfSamples.push(p);
        if (i % 28 === 0) {
          const d = fr
            .dir(norm([Math.cos(th) + rnd(-0.4, 0.4), Math.sin(th) + rnd(-0.4, 0.4), rnd(-0.3, 0.5)]))
            .map(x => x * L * rnd(0.02, 0.048));
          const seed = rand();
          put(HAIR, p, pal.hairBase, d, seed, 0);
          put(HAIR, p, pal.hairTip, d, seed, 1);
        }
      }
    }

    function addBouquetStem(start, ctrl1, waist, end, rad, count = 1500) {
      const n1 = Math.floor(count * 0.65);
      for (let i = 0; i < n1; i++) {
        const tVal = rand();
        const m = 1 - tVal;
        const th = rnd(0, TAU);
        const c = [0, 1, 2].map(q => m * m * start[q] + 2 * m * tVal * ctrl1[q] + tVal * tVal * waist[q]);
        const n = [Math.cos(th), 0, Math.sin(th)];
        const p = [c[0] + n[0] * rad, c[1], c[2] + n[2] * rad];
        const sh = (0.26 + 0.74 * Math.max(0, n[0] * LIGHT[0] + Math.abs(n[2]) * LIGHT[2])) * rnd(0.82, 1.16);
        put(PTS, p, [0.18 * sh, 0.40 * sh, 0.14 * sh], [0, 0, 0], rand(), 0);
        if (i % 35 === 0) surfSamples.push(p);
      }
      const n2 = count - n1;
      for (let i = 0; i < n2; i++) {
        const tVal = rand();
        const th = rnd(0, TAU);
        const c = [0, 1, 2].map(q => waist[q] + (end[q] - waist[q]) * tVal);
        const n = [Math.cos(th), 0, Math.sin(th)];
        const p = [c[0] + n[0] * rad, c[1], c[2] + n[2] * rad];
        const sh = (0.24 + 0.72 * Math.max(0, n[0] * LIGHT[0] + Math.abs(n[2]) * LIGHT[2])) * rnd(0.82, 1.15);
        put(PTS, p, [0.16 * sh, 0.36 * sh, 0.12 * sh], [0, 0, 0], rand(), 0);
        if (i % 35 === 0) surfSamples.push(p);
      }
    }

    // Coquette Chrome-Pink Satin Ribbon & Bow
    function addSatinRibbon(center) {
      const [cx, cy, cz] = center;
      const ribDeep = [0.74, 0.24, 0.50];
      const ribMid = [0.99, 0.66, 0.82];
      const ribSheen = [0.96, 0.94, 1.00]; // chrome-pearl highlight
      const ribHairA = [1.00, 0.74, 0.88];
      const ribHairB = [1.00, 0.96, 1.00];

      const bandR = 0.26;
      const bandH = 0.35;
      for (let i = 0; i < 6200; i++) {
        const th = rnd(0, TAU);
        const v = rnd(-0.5, 0.5);
        const fold = 0.015 * Math.sin(v * 26.0 + th * 2.0);
        const r = bandR + fold + Math.abs(v) * 0.025;
        const p = [cx + Math.cos(th) * r, cy + v * bandH, cz + Math.sin(th) * r];
        const n = norm([Math.cos(th), 0.15 * Math.sin(v * 20), Math.sin(th)]);
        const diff = Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
        const spec = Math.pow(Math.max(0, n[2] * 0.85 + n[1] * 0.35), 4.0);
        let col = mix3(ribDeep, ribMid, 0.35 + 0.65 * diff);
        col = mix3(col, ribSheen, clamp(spec * 0.82 + (Math.abs(v) > 0.44 ? 0.36 : 0), 0, 1));
        const sh = rnd(0.86, 1.14) * (rand() < 0.045 ? 1.4 : 1);
        put(PTS, p, col.map(x => Math.min(1, x * sh)), [0, 0, 0], rand(), 0);
        if (i % 24 === 0) surfSamples.push(p);
      }

      for (const side of [-1, 1]) {
        for (let i = 0; i < 4200; i++) {
          const u = rand();
          const w = rnd(-1, 1);
          const a = u * Math.PI;
          const loopW = 0.48 * Math.sin(a);
          const loopH = 0.21 * Math.sin(a * 2.0) * 0.55 + 0.12 * Math.sin(a);
          const loopZ = 0.16 * Math.sin(a) + 0.06 * Math.cos(a * 2.0);
          const ribbonHalfW = 0.098 * (0.35 + 0.65 * Math.sin(a));
          const px = cx + side * (0.04 + loopW);
          const py = cy + 0.03 + loopH + w * ribbonHalfW;
          const pz = cz + bandR + 0.02 + loopZ + Math.cos(w * 1.4) * 0.025;
          const n = norm([side * 0.35, w * 0.55 + 0.25, 0.82]);
          const diff = Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
          let col = mix3(ribDeep, ribMid, 0.3 + 0.7 * diff);
          col = mix3(col, ribSheen, smooth(0.64, 1.0, Math.abs(w)) * 0.6 + Math.sin(a) * 0.24);
          const sh = rnd(0.86, 1.15);
          put(PTS, [px, py, pz], col.map(x => Math.min(1, x * sh)), [0, 0, 0], rand(), 0);
          if (i % 18 === 0 && Math.abs(w) > 0.82) {
            const d = [side * rnd(0.01, 0.04), rnd(-0.02, 0.03), rnd(0.01, 0.04)];
            const seed = rand();
            put(HAIR, [px, py, pz], ribHairA, d, seed, 0);
            put(HAIR, [px, py, pz], ribHairB, d, seed, 1);
          }
        }
      }

      for (const side of [-1, 1]) {
        for (let i = 0; i < 3600; i++) {
          const tVal = rand();
          const w = rnd(-1, 1);
          const tailLen = side < 0 ? 1.05 : 0.90;
          const sway = side * (0.08 + 0.36 * Math.pow(tVal, 0.85) + 0.09 * Math.sin(tVal * 5.2));
          const ribW = 0.084 * (1.0 - 0.12 * tVal);
          const twist = tVal * 0.55 * side;
          const px = cx + sway + w * ribW * Math.cos(twist);
          const py = cy - 0.05 - tVal * tailLen;
          const pz = cz + bandR + 0.06 + 0.09 * Math.sin(tVal * 4.0 + side) + w * ribW * Math.sin(twist);
          if (tVal > 0.90 && Math.abs(w) < (tVal - 0.90) * 8.5) continue;
          const diff = 0.55 + 0.45 * Math.cos(tVal * 4.5 + w);
          let col = mix3(ribDeep, ribMid, clamp(diff, 0, 1));
          col = mix3(col, ribSheen, smooth(0.68, 1.0, Math.abs(w)) * 0.55);
          const sh = rnd(0.86, 1.15);
          put(PTS, [px, py, pz], col.map(x => Math.min(1, x * sh)), [0, 0, 0], rand(), 0);
          if (i % 26 === 0 && Math.abs(w) > 0.85) {
            const d = [side * rnd(0.01, 0.04), -rnd(0.01, 0.04), rnd(-0.02, 0.03)];
            const seed = rand();
            put(HAIR, [px, py, pz], ribHairA, d, seed, 0);
            put(HAIR, [px, py, pz], ribHairB, d, seed, 1);
          }
        }
      }
    }

    function buildBouquet() {
      const waist = [0.00, -1.54, -0.04];

      // 11 Lush Lilies — Pink (5) & Sumac (3) dominate front-and-center!
      const BLOOMS = [
        // Center-front focal hero: Vivid Pink Stargazer
        { c: [0.04, 0.34, 0.60], a: [0.03, 0.08, 0.99], L: 0.96, pal: 'stargazerPink' },
        // Upper-left hero: Velvet Sumac (سماقی پررنگ)
        { c: [-0.72, 0.84, 0.26], a: [-0.46, 0.44, 0.77], L: 0.94, pal: 'sumac' },
        // Upper-right hero: Soft Strawberry-Blush Pink
        { c: [0.74, 0.82, 0.24], a: [0.48, 0.42, 0.76], L: 0.92, pal: 'blushPink' },
        // Top Crown hero: Deep Velvet Sumac
        { c: [-0.04, 1.24, -0.04], a: [-0.04, 0.64, 0.77], L: 0.90, pal: 'sumac' },
        // Mid-left hero: Vivid Pink Stargazer
        { c: [-1.04, 0.04, 0.18], a: [-0.70, 0.04, 0.71], L: 0.90, pal: 'stargazerPink' },
        // Mid-right hero: Rich Velvet Sumac
        { c: [1.02, 0.04, 0.20], a: [0.68, 0.02, 0.73], L: 0.90, pal: 'sumac' },
        // Lower-left front: Soft Strawberry-Blush Pink
        { c: [-0.58, -0.48, 0.46], a: [-0.42, -0.34, 0.84], L: 0.88, pal: 'blushPink' },
        // Lower-right front: Vivid Pink Stargazer
        { c: [0.60, -0.46, 0.44], a: [0.44, -0.34, 0.83], L: 0.88, pal: 'stargazerPink' },
        // Supporting Contrast 1 (upper-back right): Luminous Pearl White
        { c: [0.50, 1.18, -0.24], a: [0.34, 0.70, 0.62], L: 0.80, pal: 'pearlWhite' },
        // Supporting Contrast 2 (upper-back left): Luminous Pearl White
        { c: [-0.54, 1.18, -0.26], a: [-0.36, 0.70, 0.62], L: 0.80, pal: 'pearlWhite' },
        // Subtle Theme Bridge (lower center accent): Dreamy Lavender
        { c: [0.00, -0.62, 0.26], a: [0.00, -0.52, 0.85], L: 0.74, pal: 'lavender' },
      ];

      // 5 Buds with Pink & Sumac tips
      const BUDS = [
        { c: [-0.32, 1.58, -0.22], a: [-0.22, 0.94, 0.25], L: 0.58, pal: 'stargazerPink' },
        { c: [0.34, 1.54, -0.20], a: [0.24, 0.94, 0.22], L: 0.56, pal: 'sumac' },
        { c: [-1.26, 0.60, -0.16], a: [-0.66, 0.70, 0.26], L: 0.54, pal: 'blushPink' },
        { c: [1.26, 0.56, -0.14], a: [0.68, 0.68, 0.26], L: 0.54, pal: 'stargazerPink' },
        { c: [0.02, 1.66, -0.36], a: [0.02, 0.98, 0.14], L: 0.52, pal: 'sumac' },
      ];

      const allHeads = [...BLOOMS, ...BUDS];
      allHeads.forEach((f, idx) => {
        const ax = norm(f.a);
        const back = [
          f.c[0] - ax[0] * 0.48,
          f.c[1] - ax[1] * 0.48 - 0.35,
          f.c[2] - ax[2] * 0.48 - 0.15,
        ];
        const ang = (idx / allHeads.length) * TAU;
        const bundleR = 0.04 + (idx % 3) * 0.042;
        const wPt = [waist[0] + Math.cos(ang) * bundleR, waist[1], waist[2] + Math.sin(ang) * bundleR];
        const endPt = [
          waist[0] - f.c[0] * 0.24 + Math.cos(ang) * 0.16,
          -2.68 + rnd(-0.10, 0.08),
          waist[2] - f.c[2] * 0.18 + Math.sin(ang) * 0.16,
        ];
        addBouquetStem(f.c, back, wPt, endPt, 0.025, 1450);
      });

      const LEAVES = [
        { o: [-0.22, -0.68, -0.14], a: [-0.75, 0.32, 0.58], az: 2.8, L: 0.96 },
        { o: [0.22, -0.68, -0.14], a: [0.75, 0.32, 0.58], az: 0.3, L: 0.96 },
        { o: [-0.45, -0.25, -0.22], a: [-0.88, 0.35, 0.32], az: 2.5, L: 1.02 },
        { o: [0.45, -0.25, -0.22], a: [0.88, 0.35, 0.32], az: 0.6, L: 1.02 },
        { o: [-0.15, -0.92, 0.12], a: [-0.55, -0.22, 0.80], az: 3.1, L: 0.82 },
        { o: [0.15, -0.92, 0.12], a: [0.55, -0.22, 0.80], az: 0.0, L: 0.82 },
        { o: [-0.52, 0.52, -0.34], a: [-0.72, 0.65, 0.22], az: 2.2, L: 0.90 },
        { o: [0.52, 0.52, -0.34], a: [0.72, 0.65, 0.22], az: 0.9, L: 0.90 },
        { o: [0.00, 0.78, -0.42], a: [0.06, 0.92, 0.18], az: 1.4, L: 0.92 },
        { o: [-0.24, -1.12, -0.18], a: [-0.82, -0.10, 0.55], az: 3.0, L: 0.78 },
        { o: [0.24, -1.12, -0.18], a: [0.82, -0.10, 0.55], az: 0.1, L: 0.78 },
      ];
      for (const lf of LEAVES) addLeaf(lf.o, lf.a, lf.az, lf.L);

      for (const b of BUDS) addBud(b.c, b.a, b.L, b.pal);
      for (const f of BLOOMS) addLily(f.c, f.a, f.L, f.pal, { n: 5600 });
      addSatinRibbon(waist);

      // Gossamer pink-pearl connecting shimmer threads
      const bins = new Map();
      const bh = 0.028;
      surfSamples.forEach((p, i) => {
        const k = Math.floor(p[1] / bh);
        if (!bins.has(k)) bins.set(k, []);
        bins.get(k).push(i);
      });
      let made = 0;
      let guard = 0;
      while (made < 6000 && guard++ < 220000) {
        const a = surfSamples[(rand() * surfSamples.length) | 0];
        const row = bins.get(Math.floor(a[1] / bh) + ((rand() * 3) | 0) - 1);
        if (!row) continue;
        const b = surfSamples[row[(rand() * row.length) | 0]];
        const dx = Math.abs(a[0] - b[0]);
        if (dx < 0.28 || dx > 1.75) continue;
        const z = Math.min(a[2], b[2]) - rnd(0.22, 0.55);
        const g = rnd(0.30, 0.86);
        const col = [g, g * 0.86, g * 0.94];
        put(CONN, [a[0], a[1], z], col, [0, 0, 0], rand(), 0);
        put(CONN, [b[0], b[1], z], col, [0, 0, 0], rand(), 0);
        made++;
      }
    }

    buildBouquet();

    const VS = `
    attribute vec3 aPos, aCol, aVec;
    attribute vec2 aSF;
    uniform mat3 uR;
    uniform float uT, uF, uAsp, uPs, uAlpha, uBias, uHair, uCamZ, uBloom;
    varying vec4 vC;

    vec3 flow(vec3 p, float t){
      return vec3(
        sin(p.y*1.7 + t*0.52) + 0.6*sin(p.z*2.9 + p.x*1.2 + t*0.35),
        sin(p.x*2.0 + t*0.44 + 1.7) + 0.6*sin(p.z*2.5 - t*0.39 + p.y*0.85),
        sin(p.x*2.6 + p.y*1.0 + t*0.41) + 0.6*sin(p.y*2.3 - t*0.49)
      );
    }

    void main(){
      float s = aSF.x, tip = aSF.y;
      vec3 p = aPos * (0.25 + 0.75 * uBloom);
      float swayMask = smoothstep(-2.8, 0.6, p.y);
      p += (0.022 + 0.028 * swayMask) * flow(p, uT);
      p += 0.011 * flow(p*3.6 + 4.0, uT*1.85);
      p += 0.0032 * vec3(sin(uT*2.3 + s*90.0), cos(uT*2.9 + s*70.0), sin(uT*1.7 + s*50.0));

      vec3 hv = aVec * uHair * (0.7 + 0.5*sin(uT*1.4 + s*40.0));
      hv += length(aVec) * 0.4 * vec3(sin(uT*2.1 + s*61.0), cos(uT*1.7 + s*47.0), sin(uT*1.3 + s*29.0));
      p += tip * hv;

      vec3 centered = vec3(p.x, p.y + 0.34, p.z);
      vec3 q = uR * centered;
      float w = uCamZ - q.z;
      gl_Position = vec4(q.x * uF / uAsp, q.y * uF, (-q.z * 0.13 - uBias) * w, w);
      gl_PointSize = uPs * (uCamZ / max(1.5, w));
      vC = vec4(aCol, uAlpha * uBloom * (1.0 - 0.45 * tip));
    }`;

    const FS = `precision mediump float; varying vec4 vC; void main(){ gl_FragColor = vC; }`;

    function compileShader(type, src) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }

    prog = gl.createProgram();
    gl.attachShader(prog, compileShader(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, compileShader(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    gl.useProgram(prog);

    loc = {};
    for (const n of ['aPos', 'aCol', 'aVec', 'aSF']) loc[n] = gl.getAttribLocation(prog, n);
    U = {};
    for (const n of ['uR', 'uT', 'uF', 'uAsp', 'uPs', 'uAlpha', 'uBias', 'uHair', 'uCamZ', 'uBloom']) {
      U[n] = gl.getUniformLocation(prog, n);
    }

    function makeBuf(arr) {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW);
      return { b, n: arr.length / 11 };
    }

    B = { pts: makeBuf(PTS), hair: makeBuf(HAIR), conn: makeBuf(CONN) };

    bindEvents();
    resize();
    initialized = true;
    return true;
  }

  function bindBuf(o) {
    gl.bindBuffer(gl.ARRAY_BUFFER, o.b);
    const S = 44;
    gl.enableVertexAttribArray(loc.aPos);
    gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, S, 0);
    gl.enableVertexAttribArray(loc.aCol);
    gl.vertexAttribPointer(loc.aCol, 3, gl.FLOAT, false, S, 12);
    gl.enableVertexAttribArray(loc.aVec);
    gl.vertexAttribPointer(loc.aVec, 3, gl.FLOAT, false, S, 24);
    gl.enableVertexAttribArray(loc.aSF);
    gl.vertexAttribPointer(loc.aSF, 2, gl.FLOAT, false, S, 36);
  }

  function resize() {
    if (!gl || !canvas) return;
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth || window.innerWidth;
    H = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.max(1, Math.floor(W * DPR));
    canvas.height = Math.max(1, Math.floor(H * DPR));
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  function bindEvents() {
    window.addEventListener('resize', () => {
      if (running) resize();
    });

    canvas.addEventListener('pointerdown', e => {
      if (!running) return;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activePointers.size === 1) {
        orbit.dragging = true;
        orbit.lx = e.clientX;
        orbit.ly = e.clientY;
        lastPinchDist = null;
      } else if (activePointers.size === 2) {
        orbit.dragging = false;
        const pts = Array.from(activePointers.values());
        lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      }
    });

    const releasePointer = e => {
      activePointers.delete(e.pointerId);
      if (activePointers.size < 2) lastPinchDist = null;
      if (activePointers.size === 1) {
        const rem = Array.from(activePointers.values())[0];
        orbit.dragging = true;
        orbit.lx = rem.x;
        orbit.ly = rem.y;
      } else {
        orbit.dragging = false;
      }
    };

    window.addEventListener('pointerup', releasePointer);
    window.addEventListener('pointercancel', releasePointer);

    window.addEventListener('pointermove', e => {
      if (!running) return;
      mouse.tx = (e.clientX / (W || 1)) * 2 - 1;
      mouse.ty = (e.clientY / (H || 1)) * 2 - 1;

      if (activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (lastPinchDist !== null) {
          orbit.tzoom = clamp(orbit.tzoom - (dist - lastPinchDist) * 0.015, 5.2, 10.5);
        }
        lastPinchDist = dist;
        return;
      }

      if (orbit.dragging) {
        orbit.tyaw += (e.clientX - orbit.lx) * 0.006;
        orbit.tpitch = clamp(orbit.tpitch + (e.clientY - orbit.ly) * 0.004, -0.48, 0.48);
        orbit.lx = e.clientX;
        orbit.ly = e.clientY;
      }
    });

    canvas.addEventListener(
      'wheel',
      e => {
        if (!running) return;
        orbit.tzoom = clamp(orbit.tzoom + e.deltaY * 0.003, 5.2, 10.5);
      },
      { passive: true }
    );

    window.addEventListener('keydown', e => {
      if (!running) return;
      if (e.key === ' ' && document.activeElement?.tagName !== 'BUTTON') {
        paused = !paused;
        e.preventDefault();
      }
      if (e.key === 'r' || e.key === 'R') {
        resetView();
      }
    });

    canvas.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      running = false;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    });
  }

  function frameLoop(now) {
    if (!running || !gl) return;

    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    if (!paused) {
      t += dt;
      bloomProgress = Math.min(1, bloomProgress + dt * 0.72);
    }

    const easedBloom = 1 - Math.pow(1 - bloomProgress, 3);

    mouse.x += (mouse.tx - mouse.x) * 0.05;
    mouse.y += (mouse.ty - mouse.y) * 0.05;
    orbit.yaw += (orbit.tyaw - orbit.yaw) * 0.08;
    orbit.pitch += (orbit.tpitch - orbit.pitch) * 0.08;
    orbit.zoom += (orbit.tzoom - orbit.zoom) * 0.08;

    const ay = Math.sin(t * 0.22) * 0.13 + mouse.x * 0.22 + orbit.yaw + (1 - easedBloom) * 0.7;
    const ax = Math.sin(t * 0.16 + 1.0) * 0.04 + mouse.y * 0.13 + orbit.pitch;
    const cy = Math.cos(ay);
    const sy = Math.sin(ay);
    const cx = Math.cos(ax);
    const sx = Math.sin(ax);
    const R = [cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy];

    const asp = canvas.width / Math.max(1, canvas.height);
    gl.depthMask(true);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);

    gl.uniformMatrix3fv(U.uR, false, R);
    gl.uniform1f(U.uT, t);
    gl.uniform1f(U.uAsp, asp);
    gl.uniform1f(U.uCamZ, orbit.zoom);
    gl.uniform1f(U.uBloom, easedBloom);
    gl.uniform1f(U.uF, Math.min(orbit.zoom / 2.55, (orbit.zoom * asp) / 2.32));
    gl.uniform1f(U.uPs, Math.max(1.5, (Math.min(canvas.height, canvas.width * 1.15) / 900) * 2.5));
    gl.uniform1f(U.uHair, 1.0 + 0.45 * Math.sin(t * 0.55));

    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.uniform1f(U.uAlpha, 1.0);
    gl.uniform1f(U.uBias, 0.0);
    bindBuf(B.pts);
    gl.drawArrays(gl.POINTS, 0, B.pts.n);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.uniform1f(U.uAlpha, 0.16);
    bindBuf(B.conn);
    gl.drawArrays(gl.LINES, 0, B.conn.n);

    gl.uniform1f(U.uAlpha, 0.75);
    gl.uniform1f(U.uBias, 0.004);
    bindBuf(B.hair);
    gl.drawArrays(gl.LINES, 0, B.hair.n);

    rafId = requestAnimationFrame(frameLoop);
  }

  function start({ resetBloom = false } = {}) {
    if (!initialized && !initEngine()) return;
    if (resetBloom) {
      bloomProgress = 0;
    }
    paused = false;
    resize();
    if (!running) {
      running = true;
      last = performance.now();
      rafId = requestAnimationFrame(frameLoop);
    }
  }

  function pause() {
    running = false;
    orbit.dragging = false;
    activePointers.clear();
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function resetView() {
    orbit.tyaw = 0;
    orbit.tpitch = 0;
    orbit.tzoom = 7.4;
  }

  return {
    start,
    pause,
    resetView,
  };
}
