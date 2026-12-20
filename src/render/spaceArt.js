/* Space art for the outpost on an alien moon: weathered cratered rock surfaces, lumpy rock geometry,
   a banded gas giant, solar panels. Painted at load (seeded), like the rest of the arena art. */
import * as THREE from 'three';
import { rngOf } from './textures.js';
import { normalFrom } from './canyonArt.js';

const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h || w; return c; };

/* ---------- painted surfaces ---------- */
const rockCache = {};
/* weathered rock surface: mottled, pitted, small craters. base = the rock colour (map + normal) */
export function rockSurface(base = '#6e665e', seed = 91) {
  const key = base + seed; if (rockCache[key]) return rockCache[key];
  let rockArt;
  const S = 512, c = cv(S), x = c.getContext('2d'), h = cv(S), hx = h.getContext('2d'), r = rngOf(seed);
  x.fillStyle = base; x.fillRect(0, 0, S, S); hx.fillStyle = '#808080'; hx.fillRect(0, 0, S, S);
  for (let i = 0; i < 160; i++) { const cx = r() * S, cy = r() * S, rad = 8 + r() * 60; const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad); g.addColorStop(0, `rgba(${r() < 0.5 ? '40,34,30' : '150,140,128'},${0.1 + r() * 0.15})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(cx - rad, cy - rad, rad * 2, rad * 2); }
  for (let i = 0; i < 70; i++) { // craters: dark bowl, bright rim (lit from one side)
    const cx = r() * S, cy = r() * S, rad = 3 + Math.pow(r(), 2) * 34;
    x.fillStyle = 'rgba(30,26,24,0.35)'; x.beginPath(); x.arc(cx, cy, rad, 0, 7); x.fill();
    x.strokeStyle = 'rgba(190,182,170,0.35)'; x.lineWidth = Math.max(1, rad * 0.18); x.beginPath(); x.arc(cx, cy, rad, 3.6, 5.8); x.stroke();
    const g = hx.createRadialGradient(cx, cy, 0, cx, cy, rad * 1.25); g.addColorStop(0, '#202020'); g.addColorStop(0.8, '#606060'); g.addColorStop(0.92, '#d0d0d0'); g.addColorStop(1, 'rgba(128,128,128,0)');
    hx.fillStyle = g; hx.fillRect(cx - rad * 1.3, cy - rad * 1.3, rad * 2.6, rad * 2.6);
  }
  for (let i = 0; i < 14000; i++) { const v = r(); x.fillStyle = `rgba(${v < 0.5 ? '0,0,0' : '255,250,240'},${r() * 0.12})`; const s = 1 + r() * 2; x.fillRect(r() * S, r() * S, s, s); hx.fillStyle = `rgba(${v < 0.5 ? '0,0,0' : '255,255,255'},${r() * 0.3})`; hx.fillRect(r() * S, r() * S, s, s); }
  return (rockCache[key] = { map: c, normal: normalFrom(h, 3) });
}
let solarArt = null;
export function solarCells() {
  if (solarArt) return solarArt;
  const W = 256, H = 512, c = cv(W, H), x = c.getContext('2d'), h = cv(W, H), hx = h.getContext('2d');
  x.fillStyle = '#c8ccd4'; x.fillRect(0, 0, W, H); hx.fillStyle = '#fff'; hx.fillRect(0, 0, W, H);
  for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) {
    const g = x.createLinearGradient(0, j * 64, 0, j * 64 + 60); g.addColorStop(0, '#1d3a78'); g.addColorStop(1, '#0e1f48');
    x.fillStyle = g; x.fillRect(i * 64 + 3, j * 64 + 3, 58, 58); hx.fillStyle = '#707070'; hx.fillRect(i * 64 + 3, j * 64 + 3, 58, 58);
    x.strokeStyle = 'rgba(160,190,240,0.25)'; x.lineWidth = 1; for (let k = 1; k < 4; k++) { x.beginPath(); x.moveTo(i * 64 + 3 + k * 14.5, j * 64 + 3); x.lineTo(i * 64 + 3 + k * 14.5, j * 64 + 61); x.stroke(); }
  }
  return (solarArt = { map: c, normal: normalFrom(h, 1.5) });
}
export function gasGiant() {
  const W = 1024, H = 512, c = cv(W, H), x = c.getContext('2d'), r = rngOf(5);
  const cols = ['#d9b98c', '#c9905e', '#e8d2aa', '#b97a4c', '#f0e0c0', '#a8653e', '#d8a878', '#c48a62'];
  let y = 0; while (y < H) { const hh = 6 + r() * 34; x.fillStyle = cols[Math.floor(r() * cols.length)]; x.fillRect(0, y, W, hh + 1); y += hh; }
  // turbulent band edges: smear horizontally with offset copies
  for (let i = 0; i < 40; i++) { const sy = r() * H, sh = 4 + r() * 20; x.globalAlpha = 0.35; x.drawImage(c, 0, sy, W, sh, (r() - 0.5) * 60, sy + (r() - 0.5) * 6, W, sh); }
  x.globalAlpha = 1;
  for (let i = 0; i < 30; i++) { const cx = r() * W, cy = r() * H, rw = 10 + r() * 50; x.fillStyle = `rgba(${r() < 0.5 ? '255,240,220' : '120,60,30'},0.18)`; x.beginPath(); x.ellipse(cx, cy, rw, rw * 0.3, 0, 0, 7); x.fill(); }
  x.fillStyle = 'rgba(180,80,40,0.7)'; x.beginPath(); x.ellipse(W * 0.62, H * 0.62, 60, 24, 0, 0, 7); x.fill(); // the storm
  x.fillStyle = 'rgba(240,200,160,0.5)'; x.beginPath(); x.ellipse(W * 0.62, H * 0.62, 38, 13, 0, 0, 7); x.fill();
  return c;
}

/* ---------- building blocks ---------- */
/* an asteroid: icosphere with layered noise + a few dents (craters); radius >= minR everywhere on the plane */
export function asteroidGeo(seed, detail = 3, lumpy = 0.22) {
  const geo = new THREE.IcosahedronGeometry(1, detail), p = geo.attributes.position, r = rngOf(seed);
  const dents = []; for (let i = 0; i < 5; i++) { const v = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(); dents.push({ v, s: 0.2 + r() * 0.35, d: 0.05 + r() * 0.08 }); }
  const s1 = r() * 10, s2 = r() * 10;
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)).normalize();
    let n = 1 + lumpy * (0.6 * Math.sin(v.x * 2.1 + s1) * Math.sin(v.y * 2.7 + s2) + 0.3 * Math.sin(v.z * 4.7 + v.x * 3 + s1) + 0.15 * Math.sin(v.y * 9 + v.z * 7 + s2));
    for (const d of dents) { const a = v.angleTo(d.v); if (a < d.s) n -= d.d * Math.cos(a / d.s * Math.PI / 2); }
    v.multiplyScalar(n); p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}
