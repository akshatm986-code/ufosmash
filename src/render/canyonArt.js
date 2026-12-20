/* Painted textures for Red Mesa Outpost (seeded, painted once at load, the Road Fury way) + normal maps
   derived from them, so stone and metal catch the light like real surfaces. */
import * as THREE from 'three';
import { rngOf } from './textures.js';

const U = globalThis.RR.U;
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h || w; return c; };
const cache = {};

/* height canvas (grayscale) -> tangent-space normal map */
export function normalFrom(src, strength = 2.5) {
  const w = src.width, h = src.height, sx = src.getContext('2d').getImageData(0, 0, w, h).data;
  const out = cv(w, h), ox = out.getContext('2d'), img = ox.createImageData(w, h), d = img.data;
  const L = (x, y) => { x = (x + w) % w; y = (y + h) % h; const i = (y * w + x) * 4; return (sx[i] * 0.3 + sx[i + 1] * 0.59 + sx[i + 2] * 0.11) / 255; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (L(x + 1, y) - L(x - 1, y)) * strength, dy = (L(x, y + 1) - L(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  ox.putImageData(img, 0, 0);
  return out;
}
export function texOf(c, repeat = 1, srgb = true) {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function speckle(x, w, h, r, n, a, light) {
  for (let i = 0; i < n; i++) { x.fillStyle = `rgba(${light ? '255,255,255' : '0,0,0'},${r() * a})`; const s = 1 + r() * 3; x.fillRect(r() * w, r() * h, s, s); }
}

/* the arena floor: big poured-concrete slabs, saw-cut joints, wind-blown sand, skid marks and oil
   stains from saucer thrusters. (glow kept as an all-black map for API compatibility) */
export function paving() {
  if (cache.paving) return cache.paving;
  const S = 1024, c = cv(S), x = c.getContext('2d'), hcv = cv(S), hx = hcv.getContext('2d'), r = rngOf(11);
  x.fillStyle = '#cfc5b4'; x.fillRect(0, 0, S, S);
  hx.fillStyle = '#b0b0b0'; hx.fillRect(0, 0, S, S);
  const n = 4, P = S / n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    x.fillStyle = U.mix('#d8cfbf', '#c2b6a2', r()); x.fillRect(i * P, j * P, P, P);
    // trowel swirl tone inside each slab
    for (let k = 0; k < 6; k++) { const cx = i * P + r() * P, cy = j * P + r() * P, rad = 30 + r() * 90; const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad); g.addColorStop(0, `rgba(${r() < 0.5 ? '120,110,95' : '240,232,220'},0.08)`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(cx - rad, cy - rad, rad * 2, rad * 2); }
  }
  // saw-cut joints (dark line + light chipped lip)
  for (let k = 0; k <= n; k++) {
    x.fillStyle = 'rgba(70,60,50,0.55)'; x.fillRect(k * P - 2, 0, 4, S); x.fillRect(0, k * P - 2, S, 4);
    x.fillStyle = 'rgba(255,250,240,0.25)'; x.fillRect(k * P + 2, 0, 2, S); x.fillRect(0, k * P + 2, S, 2);
    hx.fillStyle = '#000'; hx.fillRect(k * P - 3, 0, 6, S); hx.fillRect(0, k * P - 3, S, 6);
  }
  // wind-blown sand drifting in from one side
  for (let i = 0; i < 70; i++) { const cx = r() * S, cy = r() * S, rad = 40 + r() * 160; const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad); g.addColorStop(0, `rgba(214,170,110,${0.1 + r() * 0.16})`); g.addColorStop(1, 'rgba(214,170,110,0)'); x.fillStyle = g; x.fillRect(cx - rad, cy - rad, rad * 2, rad * 2); }
  // thruster skid marks: long soft dark arcs
  x.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const x0 = r() * S, y0 = r() * S, a = r() * 6.28, L = 200 + r() * 400, bend = (r() - 0.5) * 300;
    x.strokeStyle = `rgba(40,34,30,${0.06 + r() * 0.08})`; x.lineWidth = 10 + r() * 16;
    x.beginPath(); x.moveTo(x0, y0); x.quadraticCurveTo(x0 + Math.cos(a) * L / 2 + bend, y0 + Math.sin(a) * L / 2 - bend, x0 + Math.cos(a) * L, y0 + Math.sin(a) * L); x.stroke();
  }
  // oil / scorch stains
  for (let i = 0; i < 10; i++) { const cx = r() * S, cy = r() * S, rad = 12 + r() * 40; const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad); g.addColorStop(0, 'rgba(35,30,28,0.35)'); g.addColorStop(0.7, 'rgba(35,30,28,0.12)'); g.addColorStop(1, 'rgba(35,30,28,0)'); x.fillStyle = g; x.fillRect(cx - rad, cy - rad, rad * 2, rad * 2); }
  // hairline cracks
  for (let i = 0; i < 12; i++) {
    let px = r() * S, py = r() * S, a = r() * 6.28;
    x.strokeStyle = 'rgba(60,50,42,0.45)'; x.lineWidth = 1.2; hx.strokeStyle = '#333'; hx.lineWidth = 2.5;
    x.beginPath(); hx.beginPath(); x.moveTo(px, py); hx.moveTo(px, py);
    for (let k = 0; k < 8; k++) { a += (r() - 0.5) * 1.3; px += Math.cos(a) * 12; py += Math.sin(a) * 12; x.lineTo(px, py); hx.lineTo(px, py); }
    x.stroke(); hx.stroke();
  }
  // aggregate grain
  speckle(x, S, S, r, 14000, 0.12, false); speckle(x, S, S, r, 8000, 0.12, true);
  speckle(hx, S, S, r, 16000, 0.35, false); speckle(hx, S, S, r, 8000, 0.3, true);
  const glow = cv(4); glow.getContext('2d').fillRect(0, 0, 4, 4);
  return (cache.paving = { map: c, normal: normalFrom(hcv, 2.2), glow });
}

/* desert sand with wind ripples (outside the arena walls, canyon floor) */
export function sand() {
  if (cache.sand) return cache.sand;
  const S = 512, c = cv(S), x = c.getContext('2d'), hcv = cv(S), hx = hcv.getContext('2d'), r = rngOf(17);
  x.fillStyle = '#dcb07a'; x.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 2) {
    const v = Math.sin(y * 0.19 + Math.sin(y * 0.031) * 4) * 0.5 + 0.5;
    x.fillStyle = `rgba(${v > 0.5 ? '250,225,180' : '160,110,70'},${Math.abs(v - 0.5) * 0.25})`; x.fillRect(0, y, S, 2);
    hx.fillStyle = `rgb(${v * 255 | 0},${v * 255 | 0},${v * 255 | 0})`; hx.fillRect(0, y, S, 2);
  }
  for (let i = 0; i < 40; i++) { const cx = r() * S, cy = r() * S, rad = 30 + r() * 90; const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad); g.addColorStop(0, `rgba(${r() < 0.5 ? '190,120,70' : '245,215,170'},0.18)`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(cx - rad, cy - rad, rad * 2, rad * 2); }
  speckle(x, S, S, r, 9000, 0.15, false); speckle(x, S, S, r, 6000, 0.15, true);
  return (cache.sand = { map: c, normal: normalFrom(hcv, 1.2) });
}

/* canyon rock strata for mesa / ledge sides and the outer cliffs (u = along, v = up) */
export function strata(seed = 3) {
  const key = 'strata' + seed; if (cache[key]) return cache[key];
  const W = 1024, H = 512, c = cv(W, H), x = c.getContext('2d'), hcv = cv(W, H), hx = hcv.getContext('2d'), r = rngOf(seed);
  const bands = ['#bf6a3e', '#c87446', '#b9603a', '#d0814f', '#c26d42', '#d48a58', '#b45a36', '#dba06c', '#c97a4b'];
  let y = 0;
  while (y < H) {
    const h = 20 + r() * 68, col = bands[Math.floor(r() * bands.length)];
    // each band: a soft vertical gradient (hard caprock on top, softer silt below) instead of a flat stripe
    const bg = x.createLinearGradient(0, y, 0, y + h); bg.addColorStop(0, U.shade(col, 0.06)); bg.addColorStop(0.7, col); bg.addColorStop(1, U.shade(col, -0.07));
    x.fillStyle = bg; x.fillRect(0, y, W, h + 2);
    // fine laminations inside the band
    for (let k = 0; k < h; k += 3 + r() * 4) { x.fillStyle = `rgba(${r() < 0.5 ? '255,235,210' : '90,40,20'},${0.03 + r() * 0.05})`; x.fillRect(0, y + k, W, 1 + r() * 1.5); }
    hx.fillStyle = `rgb(${100 + r() * 120 | 0},0,0)`; hx.fillRect(0, y, W, h);
    // wavy band edge
    // a soft, wavy band boundary (a path, not blocks: no stair-step edges)
    x.fillStyle = 'rgba(70,30,15,0.18)'; x.beginPath(); x.moveTo(0, y + h);
    for (let i = 0; i <= W; i += 8) x.lineTo(i, y + h - 1 + Math.sin(i * 0.02 + y) * 2 + Math.sin(i * 0.07) * 1.2);
    x.lineTo(W, y + h + 3); x.lineTo(0, y + h + 3); x.closePath(); x.fill();
    y += h;
  }
  // vertical erosion streaks and pits
  for (let i = 0; i < 160; i++) { const sx = r() * W, len = 20 + r() * 120; const gg = x.createLinearGradient(sx, 0, sx, len); gg.addColorStop(0, 'rgba(70,35,20,0.28)'); gg.addColorStop(1, 'rgba(70,35,20,0)'); x.fillStyle = gg; x.fillRect(sx, r() * H * 0.5, 2 + r() * 5, len); hx.fillStyle = 'rgba(0,0,0,0.4)'; hx.fillRect(sx, 0, 2 + r() * 4, len); }
  speckle(x, W, H, r, 7000, 0.15, false); speckle(hx, W, H, r, 9000, 0.4, false); speckle(hx, W, H, r, 4000, 0.3, true);
  return (cache[key] = { map: c, normal: normalFrom(hcv, 4) });
}

/* brushed / painted sci-fi metal with panel seams and rivets (ramps, trims, crates, pads) */
export function metal(paint = '#8a93a6', seed = 5, opts = {}) {
  const key = 'metal' + paint + seed + (opts.grate ? 'g' : '') + (opts.stripe || '');
  if (cache[key]) return cache[key];
  const S = 512, c = cv(S), x = c.getContext('2d'), hcv = cv(S), hx = hcv.getContext('2d'), r = rngOf(seed);
  x.fillStyle = paint; x.fillRect(0, 0, S, S); hx.fillStyle = '#888'; hx.fillRect(0, 0, S, S);
  // brushed grain
  for (let i = 0; i < 900; i++) { const yy = r() * S; x.fillStyle = `rgba(255,255,255,${r() * 0.04})`; x.fillRect(0, yy, S, 1); hx.fillStyle = `rgba(${r() < 0.5 ? 0 : 255},${r() < 0.5 ? 0 : 255},${r() < 0.5 ? 0 : 255},0.06)`; hx.fillRect(0, yy, S, 1); }
  if (opts.grate) { // anti-slip diamond plate
    for (let a = 0; a < S; a += 24) for (let b = 0; b < S; b += 24) { x.save(); x.translate(a + ((b / 24) % 2) * 12, b); x.rotate(((a + b) / 24) % 2 ? 0.7 : -0.7); x.fillStyle = 'rgba(255,255,255,0.12)'; x.fillRect(-7, -2, 14, 4); x.restore(); hx.save(); hx.translate(a + ((b / 24) % 2) * 12, b); hx.rotate(((a + b) / 24) % 2 ? 0.7 : -0.7); hx.fillStyle = '#fff'; hx.fillRect(-7, -2, 14, 4); hx.restore(); }
  }
  // panels
  x.strokeStyle = 'rgba(0,0,0,0.45)'; x.lineWidth = 3; hx.strokeStyle = '#000'; hx.lineWidth = 4;
  for (const p of [0, S / 2]) { x.strokeRect(p + 2, 2, S / 2 - 4, S - 4); hx.strokeRect(p + 2, 2, S / 2 - 4, S - 4); }
  x.fillStyle = 'rgba(0,0,0,0.4)'; hx.fillStyle = '#fff';
  for (const p of [0, S / 2]) for (const [a, b] of [[14, 14], [S / 2 - 14, 14], [14, S - 14], [S / 2 - 14, S - 14]]) { x.beginPath(); x.arc(p + a, b, 4, 0, 7); x.fill(); hx.beginPath(); hx.arc(p + a, b, 4, 0, 7); hx.fill(); }
  if (opts.stripe) { x.fillStyle = opts.stripe; x.fillRect(0, S * 0.42, S, S * 0.16); x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(0, S * 0.58, S, 3); }
  // soft wear on edges
  for (let i = 0; i < 40; i++) { const cx = r() * S, cy = r() * S, rad = 10 + r() * 40; const gg = x.createRadialGradient(cx, cy, 0, cx, cy, rad); gg.addColorStop(0, 'rgba(20,20,30,0.12)'); gg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gg; x.fillRect(cx - rad, cy - rad, rad * 2, rad * 2); }
  return (cache[key] = { map: c, normal: normalFrom(hcv, 2) });
}

/* yellow / dark chevrons pointing "up" (ramp decks) */
export function rampArrows() {
  if (cache.arrows) return cache.arrows;
  const W = 256, H = 512, c = cv(W, H), x = c.getContext('2d');
  x.clearRect(0, 0, W, H);
  for (let j = 0; j < H; j += 128) { x.fillStyle = 'rgba(255,198,41,0.9)'; x.beginPath(); x.moveTo(40, j + 100); x.lineTo(W / 2, j + 40); x.lineTo(W - 40, j + 100); x.lineTo(W - 40, j + 70); x.lineTo(W / 2, j + 10); x.lineTo(40, j + 70); x.closePath(); x.fill(); }
  return (cache.arrows = c);
}

/* shipping-container siding: clean factory paint, crisp corrugation, light road dust at the bottom,
   a stencilled owner code (no heavy rust: the outpost is well kept) */
export function containerSide(paint, seed = 1) {
  const key = 'cont' + paint; if (cache[key]) return cache[key];
  const W = 512, H = 256, c = cv(W, H), x = c.getContext('2d'), hcv = cv(W, H), hx = hcv.getContext('2d'), r = rngOf(seed);
  x.fillStyle = paint; x.fillRect(0, 0, W, H); hx.fillStyle = '#808080'; hx.fillRect(0, 0, W, H);
  for (let i = 0; i < W; i += 24) { // trapezoid corrugation: lit face, shadowed face
    x.fillStyle = 'rgba(255,255,255,0.10)'; x.fillRect(i, 0, 8, H); x.fillStyle = 'rgba(0,0,0,0.16)'; x.fillRect(i + 12, 0, 8, H);
    hx.fillStyle = '#e0e0e0'; hx.fillRect(i + 2, 0, 16, H); hx.fillStyle = '#202020'; hx.fillRect(i + 20, 0, 4, H);
  }
  x.fillStyle = 'rgba(0,0,0,0.14)'; x.fillRect(0, 0, W, 3); x.fillRect(0, H - 3, W, 3);
  const dg = x.createLinearGradient(0, H * 0.6, 0, H); dg.addColorStop(0, 'rgba(200,160,110,0)'); dg.addColorStop(1, 'rgba(200,160,110,0.35)'); x.fillStyle = dg; x.fillRect(0, 0, W, H);
  x.font = 'bold 34px Teko, Impact, sans-serif'; x.fillStyle = 'rgba(255,255,255,0.85)';
  x.fillText('UFXU ' + (100000 + Math.floor(r() * 899999)), 26, 52);
  x.font = '20px Teko, Impact, sans-serif'; x.fillText('MAX GROSS 30,480 KG', 26, 78);
  for (let i = 0; i < 5; i++) { const sx = r() * W; const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(90,50,30,0.12)'); g.addColorStop(1, 'rgba(90,50,30,0)'); x.fillStyle = g; x.fillRect(sx, 6, 2 + r() * 3, H * (0.3 + r() * 0.4)); }
  speckle(x, W, H, r, 3000, 0.06, false);
  return (cache[key] = { map: c, normal: normalFrom(hcv, 3) });
}
