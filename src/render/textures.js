/* Procedural battle-worn textures, painted once at load into canvases (the Road Fury way: no image
   files, seeded so they never change between loads). Uses Road Fury's colour helpers (RR.U). */
import * as THREE from 'three';

const U = globalThis.RR.U;
const cache = {};

export function rngOf(seed) { return U.rng(seed); }
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
export function tex(c, { repeat = 1, srgb = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = aniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* scratches, rust blooms, grime and scorch on any context */
export function weather(x, w, h, r, o = {}) {
  const { rust = 0.5, scratches = 1, grime = 0.5, scorch = 0.4 } = o;
  // grime: soft dark blotches
  for (let i = 0; i < 40 * grime; i++) {
    const cx = r() * w, cy = r() * h, rad = (0.04 + r() * 0.14) * w;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
    g.addColorStop(0, `rgba(10,8,6,${0.18 + r() * 0.2})`); g.addColorStop(1, 'rgba(10,8,6,0)');
    x.fillStyle = g; x.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  }
  // rust: orange-brown blooms with dark cores
  for (let i = 0; i < 26 * rust; i++) {
    const cx = r() * w, cy = r() * h, rad = (0.01 + r() * 0.05) * w;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
    g.addColorStop(0, `rgba(70,30,12,${0.5 + r() * 0.3})`); g.addColorStop(0.5, `rgba(140,64,24,${0.3 + r() * 0.2})`); g.addColorStop(1, 'rgba(140,64,24,0)');
    x.fillStyle = g; x.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  }
  // scorch: big sooty burns
  for (let i = 0; i < 6 * scorch; i++) {
    const cx = r() * w, cy = r() * h, rad = (0.06 + r() * 0.12) * w;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
    g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(0.6, 'rgba(15,10,8,0.25)'); g.addColorStop(1, 'rgba(15,10,8,0)');
    x.fillStyle = g; x.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  }
  // scratches: bright thin lines (bare metal) with a dark lip
  x.lineCap = 'round';
  for (let i = 0; i < 90 * scratches; i++) {
    const x0 = r() * w, y0 = r() * h, a = r() * Math.PI, l = (0.01 + r() * 0.06) * w;
    x.strokeStyle = `rgba(230,225,215,${0.08 + r() * 0.22})`; x.lineWidth = 0.6 + r();
    x.beginPath(); x.moveTo(x0, y0); x.lineTo(x0 + Math.cos(a) * l, y0 + Math.sin(a) * l); x.stroke();
  }
}

/* steel floor plates: a 4x4 grid of plates per tile, seams, rivets, tread pattern on some */
export function floorPlates(seed = 3) {
  if (cache.floor) return cache.floor;
  const S = 1024, c = canvas(S, S), x = c.getContext('2d'), r = rngOf(seed), N = 4, P = S / N;
  x.fillStyle = '#3a3633'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const v = r(), base = U.mix('#47423d', '#2c2926', v * 0.8);
    const g = x.createLinearGradient(i * P, j * P, i * P + P, j * P + P);
    g.addColorStop(0, U.shade(base, 0.08)); g.addColorStop(1, U.shade(base, -0.1));
    x.fillStyle = g; x.fillRect(i * P + 3, j * P + 3, P - 6, P - 6);
    if (r() < 0.35) { // diamond tread plate
      x.fillStyle = 'rgba(255,255,255,0.05)';
      for (let a = 0; a < P; a += 16) for (let b = 0; b < P; b += 16) {
        x.save(); x.translate(i * P + a + ((b / 16) % 2) * 8, j * P + b); x.rotate(((a + b) / 16) % 2 ? 0.6 : -0.6); x.fillRect(-5, -1.5, 10, 3); x.restore();
      }
    }
    // rivets
    x.fillStyle = 'rgba(0,0,0,0.5)';
    for (const [a, b] of [[10, 10], [P - 10, 10], [10, P - 10], [P - 10, P - 10], [P / 2, 10], [P / 2, P - 10]]) { x.beginPath(); x.arc(i * P + a, j * P + b + 1, 3.5, 0, 7); x.fill(); }
    x.fillStyle = 'rgba(200,190,175,0.35)';
    for (const [a, b] of [[10, 10], [P - 10, 10], [10, P - 10], [P - 10, P - 10], [P / 2, 10], [P / 2, P - 10]]) { x.beginPath(); x.arc(i * P + a - 0.7, j * P + b - 0.7, 2.2, 0, 7); x.fill(); }
  }
  // seams
  x.strokeStyle = 'rgba(0,0,0,0.75)'; x.lineWidth = 5;
  for (let i = 0; i <= N; i++) { x.beginPath(); x.moveTo(i * P, 0); x.lineTo(i * P, S); x.stroke(); x.beginPath(); x.moveTo(0, i * P); x.lineTo(S, i * P); x.stroke(); }
  weather(x, S, S, r, { rust: 0.9, scratches: 2.2, grime: 1, scorch: 0.6 });
  return (cache.floor = c);
}

/* yellow/black hazard stripes, chipped */
export function hazard(w = 512, h = 64, seed = 5, colA = '#d9a21b', colB = '#151312') {
  const c = canvas(w, h), x = c.getContext('2d'), r = rngOf(seed);
  x.fillStyle = colB; x.fillRect(0, 0, w, h);
  x.fillStyle = colA;
  for (let i = -h; i < w + h; i += h) { x.beginPath(); x.moveTo(i, h); x.lineTo(i + h / 2, h); x.lineTo(i + h, 0); x.lineTo(i + h / 2, 0); x.closePath(); x.fill(); }
  // chipped paint
  for (let i = 0; i < w / 6; i++) { x.fillStyle = `rgba(40,36,32,${0.4 + r() * 0.5})`; x.beginPath(); x.ellipse(r() * w, r() * h, 1 + r() * 6, 1 + r() * 3, r() * 3, 0, 7); x.fill(); }
  weather(x, w, h, r, { rust: 0.3, scratches: 0.6, grime: 0.6, scorch: 0.2 });
  return c;
}

/* wall panel: dark steel with vertical ribs, a hazard band near the top and stencil numbers */
export function wallPanel(seed = 9) {
  if (cache.wall) return cache.wall;
  const W = 512, H = 256, c = canvas(W, H), x = c.getContext('2d'), r = rngOf(seed);
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#3d3835'); g.addColorStop(1, '#221f1d');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (let i = 0; i < W; i += 64) { x.fillStyle = 'rgba(0,0,0,0.45)'; x.fillRect(i, 0, 6, H); x.fillStyle = 'rgba(255,255,255,0.06)'; x.fillRect(i + 6, 0, 3, H); }
  x.drawImage(hazard(W, 36, seed + 1), 0, 14);
  x.fillStyle = 'rgba(0,0,0,0.6)'; x.fillRect(0, 50, W, 4);
  x.font = 'bold 42px Teko, Impact, sans-serif'; x.fillStyle = 'rgba(214,200,170,0.32)';
  x.fillText('F-' + (10 + Math.floor(r() * 80)), 30 + r() * 300, 150 + r() * 60);
  weather(x, W, H, r, { rust: 1.2, scratches: 1.4, grime: 1.2, scorch: 0.5 });
  return (cache.wall = c);
}

/* shipping-container siding (corrugated) in a given paint */
export function container(paint = '#7a2a1a', seed = 11, label = 'UFS') {
  const W = 256, H = 256, c = canvas(W, H), x = c.getContext('2d'), r = rngOf(seed);
  x.fillStyle = paint; x.fillRect(0, 0, W, H);
  for (let i = 0; i < W; i += 16) { x.fillStyle = 'rgba(0,0,0,0.28)'; x.fillRect(i, 0, 7, H); x.fillStyle = 'rgba(255,255,255,0.08)'; x.fillRect(i + 8, 0, 2, H); }
  x.strokeStyle = 'rgba(0,0,0,0.6)'; x.lineWidth = 8; x.strokeRect(4, 4, W - 8, H - 8);
  x.font = 'bold 40px Teko, Impact, sans-serif'; x.fillStyle = 'rgba(235,225,200,0.55)';
  x.fillText(label + '-' + (100 + Math.floor(r() * 899)), 26, 70);
  weather(x, W, H, r, { rust: 1.4, scratches: 1.2, grime: 1, scorch: 0.4 });
  return c;
}

/* skyline windows: dark facade with sparse lit windows (emissive map) */
export function windows(seed = 13, lit = 0.12) {
  const W = 256, H = 512, c = canvas(W, H), x = c.getContext('2d'), r = rngOf(seed);
  x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
  for (let i = 8; i < W - 8; i += 20) for (let j = 8; j < H - 8; j += 26) {
    if (r() > lit) continue;
    x.fillStyle = r() < 0.7 ? `rgba(255,${120 + r() * 60 | 0},40,${0.5 + r() * 0.5})` : 'rgba(255,220,170,0.8)';
    x.fillRect(i, j, 12, 14);
  }
  return c;
}

/* the UFO deck livery: u = round the hull (0 = nose), v = along the profile.
   Base paint + panel lines + the design's stripes/plate + battle wear */
export function deckLivery(style, body, seed) {
  const key = 'deck:' + body + ':' + (style.stripe || '') + ':' + (style.plate || '') + ':' + seed;
  if (cache[key]) return cache[key];
  const W = 1024, H = 128, c = canvas(W, H), x = c.getContext('2d'), r = rngOf(seed);
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, U.shade(body, -0.18)); g.addColorStop(1, U.shade(body, 0.12));
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // armour panel lines round the hull, with rivet rows
  for (let i = 0; i < 16; i++) {
    const u = (i / 16) * W;
    x.fillStyle = 'rgba(0,0,0,0.5)'; x.fillRect(u - 2, 0, 4, H);
    x.fillStyle = 'rgba(255,255,255,0.12)'; x.fillRect(u + 2, 0, 1.5, H);
    x.fillStyle = 'rgba(0,0,0,0.45)'; for (let v = 14; v < H; v += 28) { x.beginPath(); x.arc(u + 10, v, 2.2, 0, 7); x.fill(); x.beginPath(); x.arc(u - 10, v, 2.2, 0, 7); x.fill(); }
  }
  x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(0, H * 0.5, W, 3);
  // the Cosmic Detour design's stripes, as twin war stripes down the nose
  if (style.stripe) {
    x.fillStyle = style.stripe;
    for (const u0 of [0.04, 0.93]) { x.save(); x.translate(u0 * W, 0); x.transform(1, 0, 0.5, 1, 0, 0); x.fillRect(0, 0, 0.025 * W, H); x.fillRect(0.035 * W, 0, 0.012 * W, H); x.restore(); }
  }
  if (style.plate) { x.fillStyle = style.plate; x.fillRect(W * 0.485, H * 0.28, W * 0.03, H * 0.44); x.strokeStyle = 'rgba(0,0,0,0.6)'; x.lineWidth = 3; x.strokeRect(W * 0.485, H * 0.28, W * 0.03, H * 0.44); }
  // kill-tally hash marks + a unit number at the tail (u = 0.5)
  x.font = 'bold 54px Teko, Impact, sans-serif'; x.fillStyle = 'rgba(240,230,210,0.5)';
  x.fillText(String(10 + Math.floor(r() * 89)), W * 0.62, H * 0.8);
  x.fillStyle = 'rgba(240,230,210,0.45)';
  for (let i = 0; i < 4 + r() * 4; i++) x.fillRect(W * 0.3 + i * 9, H * 0.25, 4, H * 0.3);
  weather(x, W, H, r, { rust: 0.1, scratches: 0.5, grime: 0.2, scorch: 0.1 });
  return (cache[key] = c);
}

/* dark weathered metal for UFO bellies, armour plates and gun housings */
export function gunmetal(seed = 21, base = '#3a3a3e') {
  const key = 'gm:' + base + seed;
  if (cache[key]) return cache[key];
  const S = 256, c = canvas(S, S), x = c.getContext('2d'), r = rngOf(seed);
  x.fillStyle = base; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.05})`; x.fillRect(r() * S, r() * S, r() * 80, r() * 80); }
  weather(x, S, S, r, { rust: 0.1, scratches: 0.6, grime: 0.2, scorch: 0.05 });
  return (cache[key] = c);
}

/* soft round sprite (glows, particles) */
export function glowSprite() {
  if (cache.glow) return cache.glow;
  const S = 128, c = canvas(S, S), x = c.getContext('2d');
  const g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.65)'); g.addColorStop(0.6, 'rgba(255,255,255,0.15)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  return (cache.glow = tex(c, { srgb: false }));
}

/* floor boost chevrons (scrolled at runtime) */
export function chevrons() {
  const W = 128, H = 256, c = canvas(W, H), x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#fff';
  for (let j = 0; j < H; j += 64) { x.beginPath(); x.moveTo(10, j + 50); x.lineTo(W / 2, j + 14); x.lineTo(W - 10, j + 50); x.lineTo(W - 10, j + 30); x.lineTo(W / 2, j - 6); x.lineTo(10, j + 30); x.closePath(); x.fill(); }
  return c;
}
