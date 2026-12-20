/* SYNCED from roadfury25d/js/core/util.js by tools/sync-reuse.js. DO NOT EDIT: change the source and re-sync. */
/* Core namespace, math and colour helpers. Everything hangs off window.RR so the
   game runs from file:// with plain <script> tags (no module loader needed). */
window.RR = window.RR || {};

(function () {
  const U = RR.U = {};

  U.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.invLerp = (a, b, v) => (v - a) / (b - a);
  U.smooth = t => t * t * (3 - 2 * t);
  U.easeIn = (a, b, p) => a + (b - a) * p * p;
  U.easeInOut = (a, b, p) => a + (b - a) * (-Math.cos(p * Math.PI) / 2 + 0.5);
  U.approach = (v, target, delta) => (v < target ? Math.min(v + delta, target) : Math.max(v - delta, target));
  U.sign = v => (v < 0 ? -1 : 1);
  U.wrap = (v, len) => ((v % len) + len) % len;
  /* shortest signed distance a-b on a looping track of length len */
  U.wrapDelta = (a, b, len) => {
    let d = U.wrap(a - b, len);
    if (d > len / 2) d -= len;
    return d;
  };

  U.rand = (a, b) => a + Math.random() * (b - a);
  U.randInt = (a, b) => Math.floor(U.rand(a, b + 1));
  U.pick = (arr, r) => arr[Math.floor((r ? r() : Math.random()) * arr.length)];
  U.chance = p => Math.random() < p;

  /* deterministic RNG so painted art is stable between loads */
  U.rng = function (seed) {
    let a = (seed >>> 0) || 1;
    const f = function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.range = (lo, hi) => lo + f() * (hi - lo);
    f.int = (lo, hi) => Math.floor(lo + f() * (hi - lo + 1));
    f.pick = arr => arr[Math.floor(f() * arr.length)];
    return f;
  };
  U.hash = str => {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  };

  /* Periodic 1D fractal noise: sum of integer-frequency sines, so a ridge line
     generated over [0,1) tiles seamlessly when a layer wraps. */
  U.periodicNoise = function (seed, octaves, baseFreq) {
    const r = U.rng(seed), terms = [];
    let amp = 1, freq = baseFreq || 2;
    for (let o = 0; o < octaves; o++) {
      for (let k = 0; k < 2; k++) terms.push({ f: freq + k, a: amp * r.range(0.6, 1), p: r() * Math.PI * 2 });
      amp *= 0.5; freq *= 2;
    }
    let norm = 0; terms.forEach(t => (norm += t.a));
    return u => {
      let s = 0;
      for (const t of terms) s += t.a * Math.sin(u * Math.PI * 2 * t.f + t.p);
      return s / norm; // ~[-1,1]
    };
  };

  /* ---------- colour ---------- */
  const cache = new Map();
  U.rgb = function (c) {
    if (Array.isArray(c)) return c;
    let v = cache.get(c);
    if (v) return v;
    if (c[0] === '#') {
      let h = c.slice(1);
      if (h.length === 3) h = h.split('').map(x => x + x).join('');
      v = [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    } else {
      const m = c.match(/[\d.]+/g);
      v = [+m[0], +m[1], +m[2]];
    }
    cache.set(c, v);
    return v;
  };
  U.css = (rgb, a) => (a === undefined || a >= 1
    ? `rgb(${rgb[0] | 0},${rgb[1] | 0},${rgb[2] | 0})`
    : `rgba(${rgb[0] | 0},${rgb[1] | 0},${rgb[2] | 0},${a.toFixed(3)})`);
  /* colour lerp, memoised at 1/128 resolution: it is called thousands of
     times per frame for distance fog */
  const mixCache = new Map();
  U.mix = function (c1, c2, t) {
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const q = Math.round(t * 128);
    // two-level lookup on the colour strings themselves (no key string built per call:
    // this runs thousands of times per frame on phones)
    let m2 = mixCache.get(c1);
    if (!m2) { m2 = new Map(); mixCache.set(c1, m2); }
    let arr = m2.get(c2);
    if (!arr) { arr = new Array(129); m2.set(c2, arr); }
    let v = arr[q];
    if (v) return v;
    const a = U.rgb(c1), b = U.rgb(c2), f = q / 128;
    return (arr[q] = U.css([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]));
  };
  /* amt in -1..1: negative darkens (and slightly saturates/cools), positive lightens */
  const shadeCache = new Map();
  U.shade = function (c, amt) {
    let m2 = shadeCache.get(c);
    if (!m2) { m2 = new Map(); if (shadeCache.size < 20000) shadeCache.set(c, m2); }
    let v = m2.get(amt);
    if (v) return v;
    const a = U.rgb(c);
    if (amt >= 0) v = U.css([a[0] + (255 - a[0]) * amt, a[1] + (255 - a[1]) * amt, a[2] + (255 - a[2]) * amt]);
    else {
      const k = 1 + amt;
      v = U.css([a[0] * k, a[1] * k * 0.98, a[2] * Math.min(1, k * 1.08)]);
    }
    if (m2.size < 2000) m2.set(amt, v);
    return v;
  };
  U.alpha = (c, a) => U.css(U.rgb(c), a);
  /* multiply-tint: used to bake an environment's ambient light into sprites */
  U.tint = function (c, tintColor, amt) {
    const a = U.rgb(c), t = U.rgb(tintColor);
    const m = [a[0] * t[0] / 255, a[1] * t[1] / 255, a[2] * t[2] / 255];
    return U.css([a[0] + (m[0] - a[0]) * amt, a[1] + (m[1] - a[1]) * amt, a[2] + (m[2] - a[2]) * amt]);
  };

  U.canvas = function (w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    if (RR.Paint && RR.Paint.toonActive) U.toonify(c);
    return c;
  };

  /* ---------- CARTOON style ----------
     While art is being painted in cartoon mode, every canvas made by U.canvas
     gets a 2D context whose gradients are posterised into flat cel bands: the
     same painters then produce flat-colour, hard-shadow art (thin-outline TV
     animation look) without a second copy of every drawing routine. */
  const colorAt = (stops, t) => {
    const parse = c => { const v = U.rgb(c); const m = typeof c === 'string' && c.startsWith('rgba') ? +c.match(/[\d.]+/g)[3] : 1; return [v[0], v[1], v[2], m]; };
    let i = 0;
    while (i < stops.length - 2 && stops[i + 1][0] <= t) i++;
    const [p0, c0] = stops[i], [p1, c1] = stops[Math.min(i + 1, stops.length - 1)];
    const f = p1 > p0 ? U.clamp((t - p0) / (p1 - p0), 0, 1) : 0, a = parse(c0), b = parse(c1);
    return `rgba(${a.map((v, k) => (k < 3 ? Math.round(v + (b[k] - v) * f) : (v + (b[k] - v) * f).toFixed(3))).join(',')})`;
  };
  U.toonify = function (canvas) {
    const get = canvas.getContext.bind(canvas);
    canvas.getContext = (type, opts) => {
      const x = get(type, opts);
      if (type !== '2d' || !x || x.__toon) return x;
      x.__toon = true;
      const lin = x.createLinearGradient.bind(x), rad = x.createRadialGradient.bind(x);
      const proxy = g => { const stops = []; return { __toon: true, g, stops, addColorStop(p, c) { stops.push([p, c]); } }; };
      x.createLinearGradient = (...a) => proxy(lin(...a));
      x.createRadialGradient = (...a) => proxy(rad(...a));
      const finalize = v => {
        if (!v || !v.__toon) return v;
        if (v.done) return v.g;
        v.done = true;
        const s = v.stops.sort((a, b) => a[0] - b[0]);
        if (!s.length) return v.g;
        // two hard tones: mostly the lit colour, with the shadow as a band along the
        // far edge of the form (a centre split cut bodies in half)
        const lit = colorAt(s, 0.35), dark = colorAt(s, 0.92);
        v.g.addColorStop(0, lit); v.g.addColorStop(0.76, lit); v.g.addColorStop(0.761, dark); v.g.addColorStop(1, dark);
        return v.g;
      };
      // dark outline colours become one uniform ink colour (light strokes such as
      // highlights and stitching are left alone), and ink lines are kept thin
      const ink = v => {
        if (typeof v !== 'string') return v;
        const c = U.rgb(v), lum = (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255;
        const a = v.startsWith('rgba') ? +v.match(/[\d.]+/g)[3] : 1;
        return lum < 0.32 && a > 0.5 ? '#2b2630' : v;
      };
      // flat TV look: faint white sheen / specular overlays are dropped entirely
      const flat = v => {
        if (typeof v !== 'string' || !v.startsWith('rgba')) return v;
        const m = v.match(/[\d.]+/g).map(Number);
        return m[0] > 200 && m[1] > 200 && m[2] > 200 && m[3] < 0.5 ? 'rgba(0,0,0,0)' : v;
      };
      ['fillStyle', 'strokeStyle'].forEach(prop => {
        const d = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, prop);
        Object.defineProperty(x, prop, { get() { return d.get.call(x); }, set(val) { d.set.call(x, prop === 'strokeStyle' ? ink(finalize(val)) : flat(finalize(val))); } });
      });
      const lw = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'lineWidth');
      Object.defineProperty(x, 'lineWidth', { get() { return lw.get.call(x); }, set(v) { lw.set.call(x, v >= 2 && v <= 4 ? 1.9 : v); } });
      return x;
    };
    return canvas;
  };
})();
