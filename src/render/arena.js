/* Renders an arena from its data file. One structure language on every map:
     structure  warm-white panels + dark slate trim
     accents    ORANGE (edges, stripes, chevrons) and CYAN (energy, lights, pads) - nothing else glows
   and a per-map THEME (arena.theme, see src/data/maps.js) for the world around it: sky gradient, sun + sky
   light, fog, rock / terrain colours, and which scenery to build beyond the wall (hills, water + skyline,
   a cloud sea, lava, pines, domes, a launch rocket...). RED MESA's theme is the default below.
   No dirt decals, no noisy photo textures: clean panels with fine seams, detailed faceted rock.
   Layout, heights and collision come from the arena data; every solid sits exactly on its primitive. */
import * as THREE from 'three';
import { rngOf, glowSprite, chevrons, tex } from './textures.js';
import { rampArrows, texOf, normalFrom, containerSide } from './canyonArt.js';
import { groundAt } from '../data/arena_canyon.js';

/* ---------------- the structure palette (shared by every map) ---------------- */
export const PAL = {
  white: '#efebe6', panel: '#d6d0cb', panelAlt: '#cbc5c1', seam: '#a29aa3',
  slate: '#2f3443', slateLite: '#4a5163',
  orange: '#ff7a2e', cyan: '#35d6ff'
};
/* RED MESA: sunset desert under a violet sky (the default theme) */
const DEFAULT_THEME = {
  sky: { hor: '#f6b8a0', mid: '#b07fb4', zen: '#2c2a6a', sun: '#ffd8aa', stars: 0.9, clouds: 0.5 },
  sunDir: [-0.55, 0.3, -0.78], sunColor: '#ffd8aa', sunI: 2.9, hemi: ['#9a8ce0', '#b96c5c', 0.95], fog: ['#eeb2a2', 0.0032],
  ground: '#d99478', rock: ['#c56c55', '#e6a88a', '#8e4d4a'], dust: '#f0c2ad', envI: 0.3,
  terrain: { kind: 'hills', near: 48, far: 135, low: '#d99478', mid: '#c56c55', steep: '#8e4d4a', high: '#e6a88a' },
  planet: { pos: [150, 150, 360], r: 62, bands: ['#f4d6c6', '#e9ad9c', '#c9a0d0', '#f2c4a8', '#b896d2', '#efe0d6'], ring: true },
  extras: ['domes', 'spires']
};
const themeOf = A => {
  const t = Object.assign({}, DEFAULT_THEME, A.theme || {});
  t.sky = Object.assign({}, DEFAULT_THEME.sky, (A.theme || {}).sky);
  if (A.theme && !('planet' in A.theme)) t.planet = null;
  return t;
};

const PBR = o => new THREE.MeshStandardMaterial(o);
const shadowed = m => { m.castShadow = m.receiveShadow = true; return m; };
const UP = new THREE.Vector3(0, 1, 0);
function beam(a, b, t, mat) {
  const d = b.clone().sub(a), m = new THREE.Mesh(new THREE.BoxGeometry(t, d.length(), t), mat);
  m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(UP, d.normalize());
  return shadowed(m);
}
/* world-scaled UVs for a box, so panel skins keep a constant panel size on any block */
function boxGeo(w, h, d, s = 6) {
  const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (ax > 0.5) uv.setXY(i, z / s, y / s); else if (ay > 0.5) uv.setXY(i, x / s, z / s); else uv.setXY(i, x / s, y / s);
  }
  return g;
}

/* clean panel skin: a grid of panels in two near tones, fine seams, corner fasteners (map + normal) */
const panelCache = {};
function panels(base, alt, seam, n = 4, key = '') {
  const k = base + alt + seam + n + key; if (panelCache[k]) return panelCache[k];
  const S = 512, c = document.createElement('canvas'), h = document.createElement('canvas'); c.width = c.height = h.width = h.height = S;
  const x = c.getContext('2d'), hx = h.getContext('2d'), P = S / n;
  hx.fillStyle = '#909090'; hx.fillRect(0, 0, S, S);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    x.fillStyle = (i + j) % 2 ? base : alt; x.fillRect(i * P, j * P, P, P);
    const g = x.createLinearGradient(i * P, j * P, i * P + P, j * P + P); g.addColorStop(0, 'rgba(255,255,255,0.05)'); g.addColorStop(1, 'rgba(0,0,0,0.035)');
    x.fillStyle = g; x.fillRect(i * P, j * P, P, P);
    for (const [a, b] of [[8, 8], [P - 12, 8], [8, P - 12], [P - 12, P - 12]]) {
      x.globalAlpha = 0.45; x.fillStyle = seam; x.fillRect(i * P + a, j * P + b, 4, 4); x.globalAlpha = 1;
      hx.fillStyle = '#d8d8d8'; hx.fillRect(i * P + a, j * P + b, 4, 4);
    }
  }
  x.fillStyle = seam; hx.fillStyle = '#000';
  for (let k2 = 0; k2 <= n; k2++) { x.fillRect(k2 * P - 1.5, 0, 3, S); x.fillRect(0, k2 * P - 1.5, S, 3); hx.fillRect(k2 * P - 2, 0, 4, S); hx.fillRect(0, k2 * P - 2, S, 4); }
  return (panelCache[k] = { map: c, normal: normalFrom(h, 1.6) });
}
const matCache = new Map();
function skin(art, o = {}) {
  const key = (art.id || (art.id = 'a' + matCache.size + Math.random())) + JSON.stringify(o);
  if (matCache.has(key)) return matCache.get(key);
  const mat = PBR(Object.assign({ map: texOf(art.map, 1), normalMap: texOf(art.normal, 1, false), normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.6, metalness: 0.05 }, o));
  matCache.set(key, mat); return mat;
}

/* the shared material set */
let M = null;
function mats() {
  if (M) return M;
  M = {
    white: PBR({ color: PAL.white, roughness: 0.45, metalness: 0.05 }),
    slate: PBR({ color: PAL.slate, roughness: 0.5, metalness: 0.35 }),
    slateLite: PBR({ color: PAL.slateLite, roughness: 0.5, metalness: 0.3 }),
    orange: PBR({ color: PAL.orange, roughness: 0.42, metalness: 0.1 }),
    cyanLight: new THREE.MeshStandardMaterial({ color: '#000', emissive: PAL.cyan, emissiveIntensity: 2.2 }),
    warmLamp: new THREE.MeshStandardMaterial({ color: '#000', emissive: '#fff1d6', emissiveIntensity: 2.2 }),
    rock: new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, metalness: 0 }),
    rockFine: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }),
    bark: PBR({ color: '#5e4636', roughness: 0.9 })
  };
  M.wallSkin = skin(panels(PAL.white, '#e9e4df', '#b8b0b5', 2, 'w'), { roughness: 0.5 });
  return M;
}

/* ---------------- noise ---------------- */
function noise2(seed) {
  const r = rngOf(seed), P = new Float32Array(512); for (let i = 0; i < 512; i++) P[i] = r();
  const h = (i, j) => P[(((i * 73856093) ^ (j * 19349663)) >>> 0) & 511];
  const n = (x, y) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
  return (x, y, oct = 4) => { let a = 0.5, s = 0, f = 1, t = 0; for (let k = 0; k < oct; k++) { s += a * n(x * f, y * f); t += a; f *= 2.03; a *= 0.5; } return s / t; };
}
function noise3(seed) {
  const r = rngOf(seed), P = new Float32Array(1024); for (let i = 0; i < 1024; i++) P[i] = r();
  const h = (i, j, k) => P[(((i * 73856093) ^ (j * 19349663) ^ (k * 83492791)) >>> 0) & 1023];
  const s = t => t * t * (3 - 2 * t);
  const n = (x, y, z) => {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = s(x - i), v = s(y - j), w = s(z - k);
    const l = (a, b, t) => a + (b - a) * t;
    return l(l(l(h(i, j, k), h(i + 1, j, k), u), l(h(i, j + 1, k), h(i + 1, j + 1, k), u), v),
             l(l(h(i, j, k + 1), h(i + 1, j, k + 1), u), l(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), u), v), w);
  };
  return (x, y, z, oct = 4) => { let a = 0.5, sum = 0, f = 1, t = 0; for (let o = 0; o < oct; o++) { sum += a * n(x * f, y * f, z * f); t += a; f *= 2.1; a *= 0.5; } return sum / t; };
}

/* detailed rock. The SHAPE is chiselled: the sphere is cut by a dozen random planes (a convex polytope, the
   way real boulders fracture into big flat faces with sharp edges), slightly rounded; then the SURFACE gets
   fine detail - thin ridged cracks, small chips and grit - on a finely subdivided mesh. Coloured per face:
   lit tops lighter, undersides and cracks darker, a little mottling.
   detail is the icosphere subdivision: 20 -> ~8.8k faces (arena boulders), 4-7 for small / far rocks. */
function rockGeo(seed, detail, pal, o = {}) {
  const N = noise3(seed), r = rngOf(seed + 1);
  const geo = new THREE.IcosahedronGeometry(1, detail), p = geo.attributes.position;
  const crag = o.crag ?? 0.05, grit = o.grit ?? 0.012, strata = o.strata ?? 0, cuts = o.cuts ?? 12, lump = o.lump ?? 0.25;
  const planes = [];
  for (let k = 0; k < cuts; k++) {
    const n = new THREE.Vector3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize();
    planes.push({ n, d: 0.72 + r() * (0.2 + lump * 0.4) });
  }
  const ox = r() * 50, oy = r() * 50, oz = r() * 50, v = new THREE.Vector3(), disp = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    // distance to the polytope along v (smooth-min over the planes for slightly rounded edges)
    let acc = 0;
    for (const pl of planes) { const dp = v.dot(pl.n); if (dp > 0.05) acc += Math.pow(dp / pl.d, 14); }
    let rad = Math.min(1.15, Math.pow(Math.max(acc, 1e-6), -1 / 14));
    const ridge = 1 - Math.abs(N(v.x * 4 + oy, v.y * 4 + oz, v.z * 4 + ox, 3) * 2 - 1);
    const chips = N(v.x * 2.2 + ox, v.y * 2.2 + oy, v.z * 2.2 + oz, 2) - 0.5;
    const fine = N(v.x * 14 + oz, v.y * 14 + ox, v.z * 14 + oy, 2) - 0.5;
    let d = rad * (1 + chips * 0.06 - Math.pow(ridge, 8) * crag + fine * grit * 2);
    if (strata) d += Math.sin(v.y * strata) * 0.012;
    disp[i] = d / rad; v.multiplyScalar(d);
    if (v.y < -0.4) v.y = -0.4 + (v.y + 0.4) * 0.2;   // sit flat on the ground
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  const a = new THREE.Color(pal[0]), b = new THREE.Color(pal[1]), dk = new THREE.Color(pal[2]), c = new THREE.Color();
  const col = new Float32Array(p.count * 3), nrm = geo.attributes.normal;
  for (let f = 0; f < p.count; f += 3) {
    const up = (nrm.getY(f) + nrm.getY(f + 1) + nrm.getY(f + 2)) / 3, cre = Math.max(0, Math.min(1, (1 - (disp[f] + disp[f + 1] + disp[f + 2]) / 3) * 18));
    const mx = (p.getX(f) + p.getX(f + 1)) * 0.5, my = (p.getY(f) + p.getY(f + 1)) * 0.5, mz = (p.getZ(f) + p.getZ(f + 1)) * 0.5;
    c.copy(a).lerp(b, Math.max(0, up) * 0.6).lerp(dk, Math.min(1, cre * 0.8 + Math.max(0, -up) * 0.4));
    c.offsetHSL(0, 0, (N(mx * 2.5 + 7, my * 2.5, mz * 2.5, 2) - 0.5) * 0.1);
    for (let k = 0; k < 3; k++) { col[(f + k) * 3] = c.r; col[(f + k) * 3 + 1] = c.g; col[(f + k) * 3 + 2] = c.b; }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/* a canvas window texture for skyline towers (emissive) */
function windowTex(seed) {
  const W = 128, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), r = rngOf(seed);
  x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
  for (let i = 6; i < W - 6; i += 16) for (let j = 6; j < H - 6; j += 20) {
    if (r() > 0.3) continue;
    x.fillStyle = r() < 0.6 ? `rgba(255,${200 + r() * 40 | 0},${150 + r() * 50 | 0},1)` : r() < 0.5 ? 'rgba(120,230,255,1)' : 'rgba(255,150,90,1)';
    x.fillRect(i, j, 9, 11);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/* animated surfaces beyond the wall: water / lava / cloud sea. Unlit shaders that fade into the fog. */
function surfaceMat(kind, TH) {
  const fogC = new THREE.Color(TH.fog[0]);
  const uni = { uT: { value: 0 }, uFog: { value: fogC }, uDen: { value: TH.fog[1] }, uSun: { value: new THREE.Vector3(...TH.sunDir).normalize() },
    uA: { value: new THREE.Color(kind === 'lava' ? '#2a0f0a' : kind === 'clouds' ? '#f6f9fd' : (TH.terrain.water || '#22305a')) },
    uB: { value: new THREE.Color(kind === 'lava' ? (TH.terrain.lava || '#ff5a1a') : kind === 'clouds' ? '#b9cfe8' : TH.sky.hor) },
    uS: { value: new THREE.Color(TH.sky.sun) } };
  const head = `uniform float uT, uDen; uniform vec3 uFog, uA, uB, uS, uSun; varying vec3 vW;
    float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
    float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
    float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*n2(p); p*=2.03; a*=.5; } return s; }
    vec3 fogit(vec3 c){ float d = length(vW - cameraPosition); float f = 1. - exp(-pow(d*uDen, 2.)); return mix(c, uFog, clamp(f, 0., 1.)); }`;
  const body = {
    water: `vec2 p = vW.xz * 0.06; float w = fbm(p + vec2(uT*0.05, uT*0.03)) + fbm(p*2.7 - vec2(uT*0.07, 0.));
      vec3 V = normalize(cameraPosition - vW); float fr = pow(1. - max(V.y, 0.), 3.);
      vec3 c = mix(uA, uB, fr * 0.75 + w * 0.08);
      vec2 sd = normalize(uSun.xz + 1e-4); float along = dot(normalize(vW.xz - cameraPosition.xz), sd);
      c += uS * smoothstep(0.92, 1., along) * smoothstep(0.62, 0.9, w) * 0.9;
      gl_FragColor = vec4(fogit(c), 1.);`,
    lava: `vec2 p = vW.xz * 0.035; float f = fbm(p + vec2(uT*0.02, -uT*0.015)); float cr = smoothstep(0.42, 0.7, fbm(p*3. + f*2. - uT*0.04));
      vec3 c = mix(uA, uB * 1.6, cr) + uB * pow(f, 3.) * 0.6;
      gl_FragColor = vec4(fogit(c), 1.);`,
    clouds: `vec2 p = vW.xz * 0.012 + vec2(uT*0.004, uT*0.002); float f = fbm(p) * 0.7 + fbm(p*3.1) * 0.3;
      vec3 c = mix(uB, uA, smoothstep(0.35, 0.7, f)); c += uS * smoothstep(0.6, 0.85, f) * 0.12;
      gl_FragColor = vec4(fogit(c), 1.);`
  }[kind];
  return new THREE.ShaderMaterial({ uniforms: uni, fog: false,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: head + 'void main(){' + body + '}' });
}

export function buildArena(scene, A, Q) {
  const TH = themeOf(A);
  const out = { animated: [], pads: [], boostTex: null, lights: [], smokeVents: [], dust: TH.dust, envI: TH.envI };
  const before = new Set(scene.children);
  const r = rngOf(77), G = (x, z) => groundAt(A, x, z), K = mats();
  const H = A.HALF, D = A.DIAG;
  const sunDir = new THREE.Vector3(...TH.sunDir).normalize();
  const tk = TH.terrain.kind;

  // ---- sky: horizon -> mid -> zenith gradient, a soft sun, optional stars and cloud streaks ----
  const col = c => new THREE.Color(c);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(480, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTime: { value: 0 }, uSun: { value: sunDir }, uHor: { value: col(TH.sky.hor) }, uMid: { value: col(TH.sky.mid) }, uZen: { value: col(TH.sky.zen) }, uSunC: { value: col(TH.sky.sun) },
      uStars: { value: TH.sky.stars }, uClouds: { value: TH.sky.clouds }, uLow: { value: tk === 'clouds' ? 1 : 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 vP; uniform float uTime, uStars, uClouds, uLow; uniform vec3 uSun, uHor, uMid, uZen, uSunC;
      float h3(vec3 p){ p = fract(p*0.3183099+.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
      float stars(vec3 d, float sc){ vec3 p = d*sc; vec3 i = floor(p); float h = h3(i); vec3 f = fract(p)-0.5; return smoothstep(0.97, 1., h) * smoothstep(0.45, 0.0, length(f)*3.); }
      void main(){ vec3 d = normalize(vP); float h = clamp(d.y, -0.2, 1.0);
        if (uLow > 0.5) h = clamp(d.y * 0.7 + 0.1, -0.2, 1.0);   // above the clouds: the horizon sits below us
        vec3 c = mix(uHor, uMid, smoothstep(0.0, 0.3, h)); c = mix(c, uZen, smoothstep(0.3, 0.92, h));
        float sd = max(dot(d, uSun), 0.);
        c = mix(c, uSunC, pow(sd, 6.) * 0.5 * (1. - smoothstep(0.1, 0.5, h)));
        c += uSunC * (pow(sd, 1200.) * 5. + pow(sd, 90.) * 0.35);
        c += vec3(1.) * stars(d, 210.) * smoothstep(0.35, 0.75, h) * uStars;
        vec2 q = vec2(atan(d.z, d.x) * 3., h * 26.) + vec2(uTime * 0.01, 0.);
        float cl = smoothstep(0.55, 0.85, n2(q * vec2(1., 0.5)) * 0.65 + n2(q * 2.3) * 0.35) * smoothstep(0.03, 0.12, h) * (1. - smoothstep(0.2, 0.42, h));
        c = mix(c, mix(vec3(1.0,0.93,0.9), uSunC, sd), cl * 0.5 * uClouds);
        gl_FragColor = vec4(c, 1.); }`
  }));
  scene.add(sky); out.sky = sky;
  if (TH.planet) planet(scene, TH.planet, out);

  // ---- the stadium floor: clean panels inside the octagon ----
  const oct = [[D - H, H], [H, D - H], [H, -(D - H)], [D - H, -H], [-(D - H), -H], [-H, -(D - H)], [-H, D - H], [-(D - H), H]];
  if (tk === 'hills') {
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), PBR({ color: TH.ground, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.04; ground.receiveShadow = true; scene.add(ground);
  } else slab(scene, oct, tk === 'clouds' ? 10 : 3.2, tk);
  const floorGeo = new THREE.ShapeGeometry(new THREE.Shape(oct.map(([x, z]) => new THREE.Vector2(x * 1.02, z * 1.02))));
  floorGeo.rotateX(-Math.PI / 2);
  const fuv = floorGeo.attributes.uv, fp = floorGeo.attributes.position;
  for (let i = 0; i < fuv.count; i++) fuv.setXY(i, fp.getX(i) / 24, fp.getZ(i) / 24);
  const fl = TH.floor || [PAL.panel, PAL.panelAlt];
  const floor = new THREE.Mesh(floorGeo, skin(panels(fl[0], fl[1], PAL.seam, 4, 'f'), { roughness: 0.62 }));
  floor.receiveShadow = true; scene.add(floor);
  scene.add(markings(A));

  // ---- raised decks: white panel blocks, slate plinth, orange edge, a cyan light line on open faces ----
  const deckSkin = skin(panels('#e6e1dc', '#dfdad5', PAL.seam, 4, 'd'), { roughness: 0.6 });
  for (const p of A.platforms) {
    const w = p.x1 - p.x0, d = p.z1 - p.z0, h = p.h, cx = (p.x0 + p.x1) / 2, cz = (p.z0 + p.z1) / 2;
    const body = shadowed(new THREE.Mesh(boxGeo(w, h - 0.14, d), K.wallSkin)); body.position.set(cx, 0.14 + (h - 0.14) / 2, cz); scene.add(body);
    const plinth = shadowed(new THREE.Mesh(new THREE.BoxGeometry(w - 0.06, 0.14, d - 0.06), K.slateLite)); plinth.position.set(cx, 0.07, cz); scene.add(plinth);
    const topGeo = new THREE.PlaneGeometry(w, d); topGeo.rotateX(-Math.PI / 2);
    const tuv = topGeo.attributes.uv, tp = topGeo.attributes.position;
    for (let i = 0; i < tuv.count; i++) tuv.setXY(i, (tp.getX(i) + cx) / 24, (tp.getZ(i) + cz) / 24);
    const top = new THREE.Mesh(topGeo, deckSkin); top.position.set(cx, h + 0.005 + h * 0.001, cz); top.receiveShadow = true; scene.add(top);
    for (const [ex, ez, lw, ld, open, nx, nz] of [[cx, p.z0, w, 0, Math.abs(p.z0) < H - 1, 0, -1], [cx, p.z1, w, 0, Math.abs(p.z1) < H - 1, 0, 1], [p.x0, cz, 0, d, Math.abs(p.x0) < H - 1, -1, 0], [p.x1, cz, 0, d, Math.abs(p.x1) < H - 1, 1, 0]]) {
      if (!open) continue;
      const edge = shadowed(new THREE.Mesh(new THREE.BoxGeometry(lw + 0.3, 0.22, ld + 0.3), K.orange)); edge.position.set(ex, h + 0.04, ez); scene.add(edge);
      const line = new THREE.Mesh(new THREE.BoxGeometry(lw ? lw - 0.4 : 0.08, 0.1, ld ? ld - 0.4 : 0.08), K.cyanLight); line.position.set(ex + nx * 0.03, h - 0.55, ez + nz * 0.03); scene.add(line);
    }
    // light masts along the wall side of decks that reach the boundary
    const atWall = [p.z1 >= H - 1 && 'n', p.z0 <= -H + 1 && 's', p.x1 >= H - 1 && 'e', p.x0 <= -H + 1 && 'w'].filter(Boolean);
    if (atWall.length === 1) {
      const sd = atWall[0], along = sd === 'n' || sd === 's' ? w : d, n = Math.max(2, Math.round(along / 26));
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        const fx = sd === 'n' || sd === 's' ? p.x0 + w * t : sd === 'e' ? p.x1 - 3 : p.x0 + 3;
        const fz = sd === 'e' || sd === 'w' ? p.z0 + d * t : sd === 'n' ? p.z1 - 3 : p.z0 + 3;
        lightMast(scene, fx, h, fz, Math.atan2(-fx, -fz));
      }
    }
  }

  // ---- ramps: slate decks with orange chevrons, white side skirts, orange rails ----
  const rampDeck = skin(panels(PAL.slateLite, '#454c5d', '#2a2e3a', 2, 'r'), { roughness: 0.55, metalness: 0.3 });
  const arrowT = texOf(rampArrows(), 1); arrowT.repeat.set(1, 1.5);
  const arrowM = new THREE.MeshStandardMaterial({ map: arrowT, color: '#ff9050', transparent: true, roughness: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, emissive: PAL.orange, emissiveMap: arrowT, emissiveIntensity: 0.3 });
  for (const rp of A.ramps) {
    scene.add(rampMesh(rp, rampDeck, K.white));
    const fx = Math.sin(rp.yaw), fz = Math.cos(rp.yaw), sx = -fz, sz = fx;
    const ang = Math.atan2(rp.h1 - rp.h0, rp.len * 2);
    const ar = new THREE.Mesh(new THREE.PlaneGeometry(rp.wid * 1.1, rp.len * 2 / Math.cos(ang) * 0.9), arrowM);
    ar.position.set(rp.cx, (rp.h0 + rp.h1) / 2 + 0.03, rp.cz); ar.quaternion.setFromEuler(new THREE.Euler(-Math.PI / 2 + ang, rp.yaw + Math.PI, 0, 'YXZ'));
    scene.add(ar);
    for (const s of [-1, 1]) {
      const P = (t, y) => new THREE.Vector3(rp.cx + fx * rp.len * t + sx * (rp.wid + 0.1) * s, y, rp.cz + fz * rp.len * t + sz * (rp.wid + 0.1) * s);
      const hy = t => rp.h0 + (rp.h1 - rp.h0) * (t + 1) / 2;
      // only rail a side that drops away (a ramp flush against a platform side needs none)
      const off = (rp.wid + 0.9) * s, gx = rp.cx + sx * off, gz = rp.cz + sz * off;
      if (G(gx, gz) >= rp.h1 - 0.1) continue;
      scene.add(beam(P(-0.75, hy(-0.75) + 1.0), P(1, hy(1) + 1.0), 0.09, K.orange));
      for (let k = 0; k <= 4; k++) { const t = -0.75 + 1.75 * k / 4; scene.add(beam(P(t, hy(t)), P(t, hy(t) + 1.05), 0.07, K.slateLite)); }
    }
  }

  // ---- boundary: a white panel wall, orange cap, cyan light line ----
  for (let i = 0; i < 8; i++) {
    const [x0, z0] = oct[i], [x1, z1] = oct[(i + 1) % 8];
    const len = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(x1 - x0, z1 - z0);
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, nx = cx / Math.hypot(cx, cz), nz = cz / Math.hypot(cx, cz);
    const segs = Math.ceil(len / 6);
    for (let k = 0; k < segs; k++) {
      const tm = (k + 0.5) / segs, px = x0 + (x1 - x0) * tm, pz = z0 + (z1 - z0) * tm, sl = len / segs;
      const gy = G(px - nx * 1.5, pz - nz * 1.5), bh = gy + 1.6;
      const bar = shadowed(new THREE.Mesh(boxGeo(1.0, bh, sl + 0.02, 4), K.wallSkin)); bar.position.set(px + nx * 0.5, bh / 2, pz + nz * 0.5); bar.rotation.y = ang; scene.add(bar);
      const cap = shadowed(new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.2, sl + 0.02), K.orange)); cap.position.set(px + nx * 0.5, bh + 0.1, pz + nz * 0.5); cap.rotation.y = ang; scene.add(cap);
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, sl - 0.3), K.cyanLight); line.position.set(px - nx * 0.02, bh - 0.45, pz - nz * 0.02); line.rotation.y = ang; scene.add(line);
    }
  }

  // ---- solids ----
  let ti = 0, di = 0;
  for (const c of A.circles) {
    const gy = G(c.x, c.z);
    if (c.kind === 'reactor') pylon(scene, c, gy, out);
    else if (c.kind === 'tank') tank(scene, c, gy, ti++);
    else if (c.kind === 'dish') dish(scene, c, gy, out, di++);
    else if (c.kind === 'pillar') pillar(scene, c, gy);
    else if (c.kind === 'tree') tree(scene, c.x, gy, c.z, c.h, TH, r);
    else if (c.kind === 'leg') { /* drawn by its feature (the gantry) */ }
    else boulder(scene, c, gy, r, TH);
  }
  let bi = 0;
  for (const b of A.boxes) {
    const gy = G(b.x, b.z);
    if (b.kind === 'barrier') barrier(scene, b, gy);
    else if (b.kind === 'sandbag') coverBlock(scene, b, gy);
    else if (b.kind === 'block') block(scene, b, gy);
    else if (b.h > 3.5) { const hb = Object.assign({}, b, { h: b.h / 2 }); container(scene, hb, gy, bi++); container(scene, hb, gy + b.h / 2, bi++); }
    else container(scene, b, gy, bi++);
  }
  for (const f of A.features || []) if (f.type === 'gantry') gantry(scene, f);

  // ---- capsule pads: slate hex plinths with a cyan ring ----
  for (const p of A.pads) {
    const gy = G(p.x, p.z);
    const base = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.15, 0.22, 6), K.slate)); base.position.set(p.x, gy + 0.11, p.z); scene.add(base);
    const ringM = new THREE.MeshBasicMaterial({ color: PAL.cyan });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.06, 6, 6), ringM);
    ring.userData.dynamic = true; ring.rotation.x = Math.PI / 2; ring.rotation.z = Math.PI / 6; ring.position.set(p.x, gy + 0.23, p.z); scene.add(ring);
    out.pads.push({ ring, ringM, x: p.x, z: p.z });
  }

  // ---- boost strips: slate channel, running orange chevrons ----
  const chev = tex(chevrons(), { srgb: false }); chev.repeat.set(1, 2.5); out.boostTex = chev;
  const chevM = new THREE.MeshBasicMaterial({ map: chev, color: PAL.orange, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  for (const p of A.boostPads) {
    const gy = G(p.x, p.z);
    const frame = new THREE.Mesh(new THREE.PlaneGeometry(p.wid * 2 + 0.2, p.len * 2 + 0.2), K.slate);
    frame.rotation.x = -Math.PI / 2; frame.rotation.z = p.yaw; frame.position.set(p.x, gy + 0.02, p.z); frame.receiveShadow = true; scene.add(frame);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(p.wid * 2, p.len * 2), chevM);
    m.userData.dynamic = true; m.rotation.x = -Math.PI / 2; m.rotation.z = p.yaw; m.position.set(p.x, gy + 0.04, p.z); scene.add(m);
  }

  // ---- the world beyond the wall ----
  const ex = new Set(TH.extras || []);
  let heightFn = () => 0;
  if (tk === 'hills') heightFn = landscape(scene, A, r, Q, TH, out);
  if (tk === 'water') waterfront(scene, r, Q, TH, out);
  if (tk === 'clouds') cloudSea(scene, r, Q, TH, out);
  if (ex.has('domes')) domes(scene, heightFn, r);
  if (ex.has('pines')) pines(scene, A, heightFn, r, Q, TH);
  if (ex.has('rocket')) rocket(scene, heightFn, out);

  // ---- light: the theme's sun + sky fill ----
  scene.add(new THREE.HemisphereLight(TH.hemi[0], TH.hemi[1], TH.hemi[2]));
  const sun = new THREE.DirectionalLight(TH.sunColor, TH.sunI);
  sun.position.copy(sunDir).multiplyScalar(150); sun.target.position.set(0, 0, 0);
  if (Q.shadows) {
    sun.castShadow = true; sun.shadow.mapSize.set(Q.shadowSize, Q.shadowSize);
    const s = sun.shadow.camera; s.left = -105; s.right = 105; s.top = 105; s.bottom = -105; s.near = 20; s.far = 340;
    sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.06;
  }
  scene.add(sun, sun.target);
  scene.fog = new THREE.FogExp2(TH.fog[0], TH.fog[1]);

  out.batched = batchStatic(scene, before);
  out.objects = scene.children.filter(o => !before.has(o));
  return out;
}

/* remove an arena built by buildArena (for switching maps without a reload). Shared materials stay cached. */
export function disposeArena(scene, env) {
  for (const o of env.objects || []) {
    scene.remove(o);
    o.traverse(n => { if (n.geometry) n.geometry.dispose(); });
  }
  scene.fog = null;
}

/* merge static meshes that share a material (and shadow flags) into one draw each */
function batchStatic(scene, before) {
  scene.updateMatrixWorld(true);
  const groups = new Map();
  for (const root of scene.children) {
    if (before.has(root)) continue;
    root.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material)) return;
      for (let p = o; p; p = p.parent) if (p.userData.dynamic) return;
      const key = o.material.uuid + '|' + o.castShadow + '|' + o.receiveShadow + '|' + !!o.geometry.attributes.color;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(o);
    });
  }
  let merged = 0;
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    let n = 0;
    const geos = list.map(o => { const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(o.matrixWorld); n += g.attributes.position.count; return g; });
    const hasCol = !!geos[0].attributes.color;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), colr = hasCol ? new Float32Array(n * 3) : null;
    let k = 0;
    for (const g of geos) {
      const c = g.attributes.position.count;
      pos.set(g.attributes.position.array.subarray(0, c * 3), k * 3);
      if (g.attributes.normal) nor.set(g.attributes.normal.array.subarray(0, c * 3), k * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array.subarray(0, c * 2), k * 2);
      if (colr && g.attributes.color) colr.set(g.attributes.color.array.subarray(0, c * 3), k * 3);
      k += c; g.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (colr) geo.setAttribute('color', new THREE.BufferAttribute(colr, 3));
    geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, list[0].material); m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow;
    scene.add(m); merged += list.length;
    for (const o of list) o.parent.remove(o);
  }
  return merged;
}

function rampMesh(rp, deckM, sideM) {
  const fx = Math.sin(rp.yaw), fz = Math.cos(rp.yaw), sx = -fz, sz = fx;
  const P = (al, ac, h) => new THREE.Vector3(rp.cx + fx * al + sx * ac, h, rp.cz + fz * al + sz * ac);
  const a = P(-rp.len, -rp.wid, rp.h0), b = P(-rp.len, rp.wid, rp.h0), c = P(rp.len, -rp.wid, rp.h1), d = P(rp.len, rp.wid, rp.h1);
  const a0 = P(-rp.len, -rp.wid, 0), b0 = P(-rp.len, rp.wid, 0), c0 = P(rp.len, -rp.wid, 0), d0 = P(rp.len, rp.wid, 0);
  const g = new THREE.Group();
  const deck = new THREE.BufferGeometry().setFromPoints([a, c, b, b, c, d]);
  const L = rp.len * 2 / 6, W = rp.wid * 2 / 6;
  deck.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, L, W, 0, W, 0, 0, L, W, L], 2));
  deck.computeVertexNormals();
  // side skirts down to the ground (a ramp that starts on a terrace has a skirt under its low end too)
  const pts = [a0, c0, c, a0, c, a, b0, d, d0, b0, b, d, c0, d0, d, c0, d, c];
  if (rp.h0 > 0.05) pts.push(a0, a, b, a0, b, b0);
  const sides = new THREE.BufferGeometry().setFromPoints(pts);
  sides.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(pts.length * 2).fill(0), 2));
  sides.computeVertexNormals();
  deckM.side = THREE.DoubleSide;
  const sm = sideM.userData.ds || (sideM.userData.ds = Object.assign(sideM.clone(), { side: THREE.DoubleSide }));
  g.add(shadowed(new THREE.Mesh(deck, deckM)), shadowed(new THREE.Mesh(sides, sm)));
  return g;
}

/* a pastel planet / moon hanging in the sky (bands from the theme, optional ring) */
function planet(scene, P, out) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'), rr = rngOf(9);
  let y = 0; while (y < 256) { const hh = 8 + rr() * 30; x.fillStyle = P.bands[Math.floor(rr() * P.bands.length)]; x.fillRect(0, y, 512, hh + 1); y += hh; }
  x.filter = 'blur(3px)'; x.drawImage(c, 0, 0); x.filter = 'none';
  const pt = new THREE.CanvasTexture(c); pt.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group(); g.userData.dynamic = true;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(P.r, 64, 32), new THREE.MeshStandardMaterial({ map: pt, roughness: 1, fog: false, emissive: P.pale ? '#ffffff' : '#4a3466', emissiveIntensity: P.pale ? 0.25 : 0.3, transparent: !!P.pale, opacity: P.pale ? 0.7 : 1 }));
  g.add(ball);
  if (P.ring) {
    const rc = document.createElement('canvas'); rc.width = 256; rc.height = 4; const rx = rc.getContext('2d');
    const rg = rx.createLinearGradient(0, 0, 256, 0); rg.addColorStop(0, 'rgba(255,230,215,0)'); rg.addColorStop(0.15, 'rgba(255,230,215,0.7)'); rg.addColorStop(0.45, 'rgba(230,190,220,0.3)'); rg.addColorStop(0.55, 'rgba(255,230,215,0.7)'); rg.addColorStop(1, 'rgba(255,230,215,0)');
    rx.fillStyle = rg; rx.fillRect(0, 0, 256, 4);
    const rt = new THREE.CanvasTexture(rc); rt.colorSpace = THREE.SRGBColorSpace;
    const r0 = P.r * 1.32, r1 = P.r * 2.13, ringGeo = new THREE.RingGeometry(r0, r1, 128, 1), rp = ringGeo.attributes.position, ruv = ringGeo.attributes.uv;
    for (let i = 0; i < rp.count; i++) ruv.setXY(i, (Math.hypot(rp.getX(i), rp.getY(i)) - r0) / (r1 - r0), 0.5);
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ map: rt, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false }));
    ring.rotation.x = Math.PI / 2 - 0.35; g.add(ring);
  }
  g.position.set(...P.pos); g.rotation.z = 0.25; scene.add(g);
  out.animated.push(t => { ball.rotation.y = t * 0.01; });
}

/* the arena as a raised slab (over water: a concrete quay; in the sky: a floating deck with thrusters) */
function slab(scene, oct, depth, kind) {
  const K = mats();
  const sh = new THREE.Shape(oct.map(([x, z]) => new THREE.Vector2(x * 1.06, -z * 1.06)));
  const geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false });
  geo.rotateX(Math.PI / 2);   // extrude downward from y = 0
  const m = shadowed(new THREE.Mesh(geo, kind === 'clouds' ? K.white : K.slateLite)); m.position.y = -0.06; scene.add(m);
  const band = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(oct.map(([x, z]) => new THREE.Vector2(x * 1.065, -z * 1.065))), { depth: 0.5, bevelEnabled: false }), K.orange);
  band.geometry.rotateX(Math.PI / 2); band.position.y = -0.6; scene.add(band);
  if (kind === 'clouds') {   // the underside: a slate keel with cyan thruster rings
    const keel = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(70, 26, 26, 8, 1), K.slate)); keel.rotation.y = Math.PI / 8; keel.position.y = -10 - 13; scene.add(keel);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2 + Math.PI / 8, x = Math.cos(a) * 60, z = Math.sin(a) * 60;
      const pod = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(4, 5, 6, 24), K.white)); pod.position.set(x, -13, z); scene.add(pod);
      const glow = new THREE.Mesh(new THREE.CircleGeometry(3.6, 24), K.cyanLight); glow.rotation.x = Math.PI / 2; glow.position.set(x, -16.05, z); scene.add(glow);
    }
  }
}

/* the centre pylon: a slate lattice tower with white braces and orange bands over an electrified cyan core */
function pylon(scene, c, gy, out) {
  const K = mats();
  const st = new THREE.Group(); st.position.set(c.x, gy, c.z);
  const dyn = new THREE.Group(); dyn.position.set(c.x, gy, c.z); dyn.userData.dynamic = true;
  const foot = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(c.r + 0.5, c.r + 1.0, 0.8, 8), K.white)); foot.position.y = 0.4; st.add(foot);
  const footEdge = new THREE.Mesh(new THREE.CylinderGeometry(c.r + 0.97, c.r + 1.03, 0.14, 8, 1, true), K.orange); footEdge.position.y = 0.07; st.add(footEdge);
  const Ht = c.h, r0 = c.r * 0.82, r1 = 0.75, bands = 6;
  const leg = (i, y) => { const a = Math.PI / 4 + i * Math.PI / 2, rr = r0 + (r1 - r0) * (y / Ht); return new THREE.Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr); };
  for (let b = 0; b < bands; b++) {
    const y0 = 0.8 + b * (Ht - 0.8) / bands, y1 = 0.8 + (b + 1) * (Ht - 0.8) / bands;
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      st.add(beam(leg(i, y0), leg(i, y1), 0.28, K.slate));
      st.add(beam(leg(i, y1), leg(j, y1), 0.16, b === 2 || b === 5 ? K.orange : K.white));
      if (b > 0) { st.add(beam(leg(i, y0), leg(j, y1), 0.08, K.slateLite)); st.add(beam(leg(j, y0), leg(i, y1), 0.08, K.slateLite)); }
    }
  }
  const deck = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.22, 16), K.white)); deck.position.y = Ht; st.add(deck);
  const deckEdge = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.06, 6, 24), K.orange); deckEdge.rotation.x = Math.PI / 2; deckEdge.position.y = Ht + 0.11; st.add(deckEdge);
  st.add(beam(new THREE.Vector3(0, Ht, 0), new THREE.Vector3(0, Ht + 4.5, 0), 0.14, K.slate));
  for (const [a, y] of [[0.4, Ht + 2.2], [2.5, Ht + 3]]) {
    const dsh = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.05, 0.35, 20, 1, true), K.white));
    dsh.position.set(Math.cos(a) * 0.5, y, Math.sin(a) * 0.5); dsh.rotation.set(0, -a, Math.PI / 2); st.add(dsh);
  }
  const coreM = new THREE.MeshStandardMaterial({ color: '#e6fbff', emissive: PAL.cyan, emissiveIntensity: 1.6, roughness: 0.2 });
  const core = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 4.0, 24), coreM); core.position.y = 3.0; dyn.add(core);
  for (const y of [1.6, 2.6, 3.6, 4.4]) { const coil = shadowed(new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.12, 8, 32), K.slate)); coil.rotation.x = Math.PI / 2; coil.position.y = y; st.add(coil); }
  for (const y of [0.95, 5.1]) { const cap = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 0.3, 20), K.white)); cap.position.y = y; st.add(cap); }
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSprite(), color: PAL.cyan, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.3 }));
  halo.scale.set(7, 8, 1); halo.position.y = 3; dyn.add(halo);
  const light = new THREE.PointLight(PAL.cyan, 22, 26, 1.6); light.position.y = 3.2; dyn.add(light);
  const beaconM = new THREE.MeshStandardMaterial({ color: '#000', emissive: PAL.orange, emissiveIntensity: 3 });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 10), beaconM); beacon.position.y = Ht + 4.7; dyn.add(beacon);
  scene.add(st, dyn);
  out.animated.push(t => {
    const p = 0.75 + 0.25 * Math.sin(t * 3.1) + 0.06 * Math.sin(t * 17);
    coreM.emissiveIntensity = 1.1 + 0.9 * p; light.intensity = 14 + 12 * p; halo.material.opacity = 0.16 + 0.16 * p;
    beaconM.emissiveIntensity = (t % 1.4) < 0.2 ? 4 : 0.4;
  });
}

/* a storage tank: white shell, orange band, slate ribs, ladder and base, a cyan status light */
function tank(scene, c, gy, i) {
  const K = mats();
  const g = new THREE.Group(); g.position.set(c.x, gy, c.z); g.rotation.y = i * 1.7;
  const bh = c.h - c.r * 0.45 - 0.5;
  const base = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(c.r + 0.25, c.r + 0.35, 0.5, 32), K.slate)); base.position.y = 0.25; g.add(base);
  const body = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(c.r, c.r, bh, 40), K.white)); body.position.y = 0.5 + bh / 2; g.add(body);
  const band = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(c.r + 0.02, c.r + 0.02, bh * 0.16, 40), K.orange)); band.position.y = 0.5 + bh * 0.62; g.add(band);
  const dome = shadowed(new THREE.Mesh(new THREE.SphereGeometry(c.r, 40, 12, 0, Math.PI * 2, 0, Math.PI / 2), K.white)); dome.scale.y = 0.45; dome.position.y = 0.5 + bh; g.add(dome);
  for (const y of [0.9, 0.5 + bh - 0.15]) { const rib = new THREE.Mesh(new THREE.TorusGeometry(c.r + 0.03, 0.06, 8, 40), K.slate); rib.rotation.x = Math.PI / 2; rib.position.y = y; g.add(rib); }
  const lr = c.r + 0.2, top = 0.5 + bh + 0.5;
  for (const s of [-0.24, 0.24]) g.add(beam(new THREE.Vector3(lr, 0.5, s), new THREE.Vector3(lr, top, s), 0.06, K.slate));
  for (let y = 0.9; y < top; y += 0.45) g.add(beam(new THREE.Vector3(lr, y, -0.24), new THREE.Vector3(lr, y, 0.24), 0.04, K.slate));
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.3, 0.3), K.cyanLight); lamp.position.set(-c.r - 0.02, 1.6, 0); g.add(lamp);
  scene.add(g);
}

/* a radar dish: white dish on a slate yoke, slowly sweeping */
function dish(scene, c, gy, out, i) {
  const K = mats();
  const st = new THREE.Group(); st.position.set(c.x, gy, c.z);
  const block = shadowed(new THREE.Mesh(new THREE.BoxGeometry(c.r * 2, 0.7, c.r * 2), K.white)); block.position.y = 0.35; st.add(block);
  const blockEdge = new THREE.Mesh(new THREE.BoxGeometry(c.r * 2 + 0.04, 0.08, c.r * 2 + 0.04), K.orange); blockEdge.position.y = 0.62; st.add(blockEdge);
  const post = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.42, c.h - 2.2, 16), K.slate)); post.position.y = 0.7 + (c.h - 2.2) / 2; st.add(post);
  scene.add(st);
  const head = new THREE.Group(); head.position.set(c.x, gy + c.h - 1.4, c.z); head.userData.dynamic = true;
  head.add(shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.8, 1.3), K.slate)));
  const prof = []; for (let k = 0; k <= 14; k++) { const rr = k / 14 * 2.3; prof.push(new THREE.Vector2(rr, rr * rr * 0.16)); }
  const dm = shadowed(new THREE.Mesh(new THREE.LatheGeometry(prof, 48), Object.assign(K.white.clone(), { side: THREE.DoubleSide })));
  dm.rotation.x = -Math.PI / 2 + 0.55; dm.position.set(0, 0.6, 0.35); head.add(dm);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.05, 6, 48), K.orange); rim.position.copy(dm.position); rim.rotation.copy(dm.rotation); rim.translateZ(0.85); head.add(rim);
  const feed = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), K.cyanLight); feed.position.set(0, 0.6 + Math.cos(0.55) * 1.6, 0.35 + Math.sin(0.55) * 1.6); head.add(feed);
  scene.add(head);
  out.animated.push(t => { head.rotation.y = t * 0.22 + i * 2; });
}

/* a column: white hexagonal shaft on a slate foot, orange band, cyan cap light */
function pillar(scene, c, gy) {
  const K = mats();
  const foot = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(c.r + 0.25, c.r + 0.35, 0.6, 6), K.slate)); foot.position.set(c.x, gy + 0.3, c.z); scene.add(foot);
  const shaft = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(c.r * 0.92, c.r, c.h - 0.9, 6), K.white)); shaft.position.set(c.x, gy + 0.6 + (c.h - 0.9) / 2, c.z); scene.add(shaft);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(c.r * 0.97, c.r * 0.98, 0.4, 6), K.orange); band.position.set(c.x, gy + c.h * 0.6, c.z); scene.add(band);
  const cap = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(c.r + 0.1, c.r * 0.92, 0.3, 6), K.slate)); cap.position.set(c.x, gy + c.h - 0.15, c.z); scene.add(cap);
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(c.r * 0.5, c.r * 0.5, 0.12, 6), K.cyanLight); lamp.position.set(c.x, gy + c.h + 0.06, c.z); scene.add(lamp);
}

/* procedural trees: one vertex-coloured geometry per tree (trunk + foliage), a few cached variants per
   theme. Pines: 6-7 jagged, drooping tiers, darker inside and underneath, sunlit tips; snow on frosty
   themes. Broadleaf: a bent trunk with a crown of lumpy, noise-shaded clumps. */
const treeMat = () => treeMat.m || (treeMat.m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.88, metalness: 0, side: THREE.DoubleSide }));
const treeVariants = new Map();
function paint(g, fn) {
  const p = g.attributes.position, c = new Float32Array(p.count * 3), col = new THREE.Color();
  for (let i = 0; i < p.count; i++) { fn(col, p.getX(i), p.getY(i), p.getZ(i), i); c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
function mergeGeos(list) {
  const geos = list.map(g => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); n.deleteAttribute('normal'); return n; });
  let count = 0; for (const g of geos) count += g.attributes.position.count;
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3); let o = 0;
  for (const g of geos) { pos.set(g.attributes.position.array, o * 3); col.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeVertexNormals(); out.computeBoundingSphere(); return out;
}
function trunkGeo(r, h, bend, bark, rng) {
  const g = new THREE.CylinderGeometry(r * 0.45, r, h, 8, 5, true), p = g.attributes.position, base = new THREE.Color(bark), dark = base.clone().multiplyScalar(0.55);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) + h / 2, t = y / h, x = p.getX(i), z = p.getZ(i), flare = 1 + Math.max(0, 0.35 - t) * 2.2;
    p.setXYZ(i, x * flare + bend * t * t * h * 0.12, y, z * flare + (rng() - 0.5) * 0.02 * h);
  }
  return paint(g, (c, x, y) => c.copy(dark).lerp(base, Math.min(1, y / (h * 0.5)) * (0.8 + rng() * 0.2)));
}
function pineGeo(rng, fol, snow) {
  const h = 1, parts = [], dark = new THREE.Color(fol[2]), mid = new THREE.Color(fol[0]), lite = new THREE.Color(fol[1]), white = new THREE.Color('#f4f8fc');
  parts.push(trunkGeo(0.045, 0.5, rng() - 0.5, '#5a4232', rng));
  const tiers = 6 + Math.floor(rng() * 2);
  for (let k = 0; k < tiers; k++) {
    const t = k / (tiers - 1), y0 = 0.16 + t * 0.66, rad = 0.36 * (1 - t * 0.78) * (0.92 + rng() * 0.16), ht = 0.3 * (1 - t * 0.45);
    const seg = 11 + Math.floor(rng() * 3), g = new THREE.ConeGeometry(rad, ht, seg, 2, true), p = g.attributes.position, rot = rng() * 6.28;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const rr = Math.hypot(x, z), a = Math.atan2(z, x) + rot;
      if (y < -ht * 0.45) {                       // the skirt: spiky outline that droops at the tips
        const spike = (Math.round((a / 6.2832) * seg) % 2 === 0) ? 1.18 : 0.86, s = spike * (0.9 + rng() * 0.2);
        x = Math.cos(a) * rr * s; z = Math.sin(a) * rr * s; y -= rr * (spike > 1 ? 0.28 : 0.1) + rng() * 0.012;
      } else if (rr > 1e-4) { const s = 0.94 + rng() * 0.12; x = Math.cos(a) * rr * s; z = Math.sin(a) * rr * s; }
      p.setXYZ(i, x, y + y0 + ht / 2, z);
    }
    g.deleteAttribute('uv');
    const g2 = g.toNonIndexed(), q = g2.attributes.position;
    parts.push(paint(g2, (c, x, y, z) => {
      const rr = Math.hypot(x, z) / Math.max(rad, 1e-3), up = (y - y0) / ht, sun = 0.5 + 0.5 * Math.max(0, (-x * 0.6 - z * 0.75) / Math.max(Math.hypot(x, z), 1e-3));
      c.copy(dark).multiplyScalar(0.55 + 0.45 * Math.min(1, rr * 1.4)).lerp(mid, Math.max(0, rr - 0.3) * 1.2).lerp(lite, Math.max(0, rr - 0.55) * sun * 1.4 + t * 0.15);
      c.multiplyScalar(0.9 + rng() * 0.18);
      if (snow && (up > 0.35 || rng() < 0.18)) c.lerp(white, 0.55 + up * 0.4);
    }));
  }
  const tip = new THREE.ConeGeometry(0.035, 0.12, 6, 1, true); tip.translate(0, 0.86 + 0.06, 0);
  parts.push(paint(tip, c => (snow ? c.copy(white) : c.copy(lite))));
  return mergeGeos(parts);
}
function broadleafGeo(rng, fol) {
  const parts = [], dark = new THREE.Color(fol[2]), mid = new THREE.Color(fol[0]), lite = new THREE.Color(fol[1]);
  const bend = rng() - 0.5; parts.push(trunkGeo(0.055, 0.56, bend, '#5e4636', rng));
  const n = 9 + Math.floor(rng() * 3), cx = bend * 0.06;
  for (let k = 0; k < n; k++) {
    const tier = k === 0 ? 0 : k < 6 ? 1 : 2, a = (k / n) * 12.57 + rng(), d = tier === 0 ? 0 : tier === 1 ? 0.17 + rng() * 0.07 : 0.08 + rng() * 0.06;
    const rad = tier === 0 ? 0.24 : tier === 1 ? 0.15 + rng() * 0.05 : 0.13 + rng() * 0.04;
    const ox = cx + Math.cos(a) * d, oy = tier === 0 ? 0.64 : tier === 1 ? 0.5 + rng() * 0.12 : 0.8 + rng() * 0.08, oz = Math.sin(a) * d;
    const g = new THREE.IcosahedronGeometry(rad, 2), p = g.attributes.position, seed = rng() * 9;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), l = Math.hypot(x, y, z) || 1;
      const s = 1 + 0.16 * Math.sin(x * 23 + seed) * Math.sin(y * 19 - seed) * Math.sin(z * 21 + seed * 2) + (rng() - 0.5) * 0.08;
      p.setXYZ(i, ox + x * s, oy + y * s * 0.92, oz + z * s);
    }
    g.deleteAttribute('uv');
    parts.push(paint(g.toNonIndexed(), (c, x, y, z) => {
      const ny = (y - oy) / rad, sun = Math.max(0, (-(x - ox) * 0.6 - (z - oz) * 0.75) / rad);
      c.copy(dark).lerp(mid, 0.5 + ny * 0.5).lerp(lite, Math.max(0, ny) * 0.5 + sun * 0.35).multiplyScalar(0.9 + rng() * 0.16);
    }));
  }
  return mergeGeos(parts);
}
function treeGeo(TH, kind, v) {
  const fol = TH.foliage || ['#3f6a4a', '#5a8a5a', '#2c4a36'], key = fol.join() + kind + v + !!TH.treeSnow;
  if (!treeVariants.has(key)) { const rng = rngOf(9000 + v * 131 + (kind === 'leaf' ? 7 : 0)); treeVariants.set(key, kind === 'leaf' ? broadleafGeo(rng, fol) : pineGeo(rng, fol, !!TH.treeSnow)); }
  return treeVariants.get(key);
}
function tree(scene, x, gy, z, h, TH, r, small = false) {
  const leaf = r() < (TH.broadleaf || 0), m = new THREE.Mesh(treeGeo(TH, leaf ? 'leaf' : 'pine', Math.floor(r() * 4)), treeMat());
  const w = leaf ? h * (0.9 + r() * 0.25) : h * (0.85 + r() * 0.25);
  m.scale.set(w, leaf ? h * 0.85 : h, w); m.position.set(x, gy - 0.1, z); m.rotation.y = r() * 6.28;
  if (!small) shadowed(m); else { m.castShadow = false; m.receiveShadow = false; }
  scene.add(m);
}

/* a faceted, finely detailed rock inside the arena; its waist covers the collision circle */
function boulder(scene, c, gy, r, TH) {
  const K = mats(), pal = TH.rock, big = c.r >= 4;
  const m = shadowed(new THREE.Mesh(rockGeo(Math.floor(r() * 1e4), big ? 20 : 15, pal, { lump: 0.3, crag: 0.08, strata: TH.terrain.terrace ? 14 : 0 }), K.rockFine));
  m.scale.set(c.r * 1.22, c.h * 0.78, c.r * 1.18); m.position.set(c.x, gy + c.h * 0.3, c.z); m.rotation.y = r() * 6; scene.add(m);
  for (let k = 0; k < 3; k++) {
    const a = r() * 6.28, d = c.r + 0.6 + r() * 0.6, s = 0.35 + r() * 0.45;
    const sm = shadowed(new THREE.Mesh(rockGeo(Math.floor(r() * 1e4), 7, pal, { lump: 0.3 }), K.rockFine));
    sm.scale.set(s, s * 0.8, s); sm.position.set(c.x + Math.cos(a) * d, gy + s * 0.3, c.z + Math.sin(a) * d); sm.rotation.y = r() * 6; scene.add(sm);
  }
}

/* a cargo container in the palette: orange, slate, white or teal; a slim frame in a darker shade of its paint */
const CONT = [PAL.orange, '#3e4558', '#e9e5e0', '#2fb6c9'];
const frameMats = new Map();
const frameMat = paint => { if (!frameMats.has(paint)) frameMats.set(paint, new THREE.MeshStandardMaterial({ color: new THREE.Color(paint).multiplyScalar(0.62), roughness: 0.4, metalness: 0.5 })); return frameMats.get(paint); };
function container(scene, b, gy, i) {
  const K = mats(), paint = CONT[i % CONT.length], art = containerSide(paint, 40 + i);
  const alongX = b.w >= b.d, L = Math.max(b.w, b.d), Wd = Math.min(b.w, b.d);
  const g = new THREE.Group(); g.position.set(b.x, gy, b.z); if (!alongX) g.rotation.y = Math.PI / 2;
  const box = shadowed(new THREE.Mesh(new THREE.BoxGeometry(L - 0.06, b.h - 0.06, Wd - 0.06), skin(art, { roughness: 0.45, metalness: 0.25 }))); box.position.y = b.h / 2; g.add(box);
  const fm = frameMat(paint);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(beam(new THREE.Vector3(sx * (L / 2 - 0.035), 0, sz * (Wd / 2 - 0.035)), new THREE.Vector3(sx * (L / 2 - 0.035), b.h, sz * (Wd / 2 - 0.035)), 0.07, fm));
  for (const y of [0.035, b.h - 0.035]) for (const sz of [-1, 1]) g.add(beam(new THREE.Vector3(-L / 2, y, sz * (Wd / 2 - 0.035)), new THREE.Vector3(L / 2, y, sz * (Wd / 2 - 0.035)), 0.06, fm));
  scene.add(g);
}

/* a panel block (cover, or a hangar when tall): white panels, slate plinth, orange top edge, cyan line */
function block(scene, b, gy) {
  const K = mats();
  const body = shadowed(new THREE.Mesh(boxGeo(b.w, b.h - 0.14, b.d, 4), K.wallSkin)); body.position.set(b.x, gy + 0.14 + (b.h - 0.14) / 2, b.z); scene.add(body);
  const plinth = shadowed(new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.04, 0.14, b.d + 0.04), K.slateLite)); plinth.position.set(b.x, gy + 0.07, b.z); scene.add(plinth);
  const edge = shadowed(new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.2, 0.18, b.d + 0.2), K.orange)); edge.position.set(b.x, gy + b.h + 0.02, b.z); scene.add(edge);
  if (b.h < 6) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.04, 0.08, b.d + 0.04), K.cyanLight); line.position.set(b.x, gy + b.h - 0.45, b.z); scene.add(line);
    return;
  }
  // hangar: a curved roof, slate doors on the faces that look into the arena, a cyan sign strip
  const roof = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(b.d / 2, b.d / 2, b.w, 24, 1, false, Math.PI, Math.PI), K.white));
  roof.rotation.z = -Math.PI / 2; roof.scale.set(0.35, 1, 1); roof.position.set(b.x, gy + b.h, b.z); scene.add(roof);
  const sx = -Math.sign(b.x) || 1, sz = -Math.sign(b.z) || 1;
  const doorX = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.1, b.h * 0.7, b.d * 0.7), K.slate)); doorX.position.set(b.x + sx * (b.w / 2 + 0.04), gy + 0.4 + b.h * 0.35, b.z); scene.add(doorX);
  const doorZ = shadowed(new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.7, b.h * 0.7, 0.1), K.slate)); doorZ.position.set(b.x, gy + 0.4 + b.h * 0.35, b.z + sz * (b.d / 2 + 0.04)); scene.add(doorZ);
  for (const [w, d, x, z] of [[0.12, b.d * 0.7, b.x + sx * (b.w / 2 + 0.06), b.z], [b.w * 0.7, 0.12, b.x, b.z + sz * (b.d / 2 + 0.06)]]) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d), K.orange); st.position.set(x, gy + 0.4 + b.h * 0.72, z); scene.add(st);
    const sg = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, d * 0.6 + w * 0.6), K.cyanLight); sg.position.set(x, gy + b.h - 0.6, z); scene.add(sg);
  }
}

/* a barrier: white tapered profile with an orange band */
function barrier(scene, b, gy) {
  const K = mats(), alongX = b.w >= b.d, L = Math.max(b.w, b.d), T = Math.min(b.w, b.d);
  const sh = new THREE.Shape();
  sh.moveTo(-T / 2, 0); sh.lineTo(T / 2, 0); sh.lineTo(T / 2 - 0.08, 0.3); sh.lineTo(T * 0.2, b.h * 0.55); sh.lineTo(T * 0.18, b.h);
  sh.lineTo(-T * 0.18, b.h); sh.lineTo(-T * 0.2, b.h * 0.55); sh.lineTo(-T / 2 + 0.08, 0.3); sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false }); geo.translate(0, 0, -L / 2);
  const m = shadowed(new THREE.Mesh(geo, K.white)); m.position.set(b.x, gy, b.z); if (alongX) m.rotation.y = Math.PI / 2; scene.add(m);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(T * 0.42, 0.14, L - 0.3), K.orange);
  strip.position.set(b.x, gy + b.h - 0.32, b.z); if (alongX) strip.rotation.y = Math.PI / 2; scene.add(strip);
}

/* low cover on the high ground: a white panel block on a slim slate base, orange top edge */
function coverBlock(scene, b, gy) {
  const K = mats();
  const m = shadowed(new THREE.Mesh(boxGeo(b.w, b.h - 0.27, b.d, 4), K.wallSkin)); m.position.set(b.x, gy + 0.12 + (b.h - 0.27) / 2, b.z); scene.add(m);
  const base = new THREE.Mesh(new THREE.BoxGeometry(b.w - 0.04, 0.12, b.d - 0.04), K.slateLite); base.position.set(b.x, gy + 0.06, b.z); scene.add(base);
  const t = shadowed(new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.06, 0.15, b.d + 0.06), K.white)); t.position.set(b.x, gy + b.h - 0.075, b.z); scene.add(t);
  const e = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.08, 0.06, b.d + 0.08), K.orange); e.position.set(b.x, gy + b.h - 0.17, b.z); scene.add(e);
}

/* a ship-to-shore gantry crane straddling the middle lane: slate legs (the 'leg' circles), white girders,
   an orange trolley with a hanging spreader */
function gantry(scene, f) {
  const K = mats(), { x, z, sx, sz, h } = f;
  for (const i of [-1, 1]) for (const k of [-1, 1]) {
    const lg = shadowed(new THREE.Mesh(new THREE.BoxGeometry(1.5, h, 1.5), K.slate)); lg.position.set(x + i * sx, h / 2, z + k * sz); scene.add(lg);
    const foot = shadowed(new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.8, 2.2), K.white)); foot.position.set(x + i * sx, 0.4, z + k * sz); scene.add(foot);
    const bandM = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.5, 1.56), K.orange); bandM.position.set(x + i * sx, h * 0.45, z + k * sz); scene.add(bandM);
  }
  for (const k of [-1, 1]) {
    const gird = shadowed(new THREE.Mesh(boxGeo(sx * 2 + 8, 1.6, 1.4, 4), K.wallSkin)); gird.position.set(x, h + 0.8, z + k * sz); scene.add(gird);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(sx * 2 + 8.1, 0.16, 1.5), K.orange); cap.position.set(x, h + 1.68, z + k * sz); scene.add(cap);
    for (const i of [-1, 1]) scene.add(beam(new THREE.Vector3(x + i * sx, h * 0.55, z + k * sz), new THREE.Vector3(x + i * (sx - 4), h, z + k * sz), 0.3, K.slate));
  }
  for (const i of [-1, 1]) { const tie = shadowed(new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, sz * 2), K.white)); tie.position.set(x + i * (sx + 3), h + 0.8, z); scene.add(tie); }
  const trolley = shadowed(new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.4, sz * 2 + 1.6), K.orange)); trolley.position.set(x + 2, h + 2.2, z); scene.add(trolley);
  for (const k of [-0.8, 0.8]) scene.add(beam(new THREE.Vector3(x + 2, h + 1.5, z + k), new THREE.Vector3(x + 2, h - 4, z + k), 0.05, K.slate));
  const spread = shadowed(new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 6.4), K.slate)); spread.position.set(x + 2, h - 4.2, z); scene.add(spread);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, sz * 2 + 1), K.cyanLight); lamp.position.set(x + 2, h + 1.45, z); scene.add(lamp);
}

/* a light mast: slate pole, a bank of warm lamps aimed into the arena */
function lightMast(scene, x, y, z, yaw) {
  const K = mats();
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = yaw;
  g.add(beam(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 9, 0), 0.22, K.slate));
  g.add(beam(new THREE.Vector3(-1.2, 9, 0), new THREE.Vector3(1.2, 9, 0), 0.14, K.slate));
  for (const s of [-0.8, 0, 0.8]) {
    const housing = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.45, 0.3), K.white)); housing.position.set(s, 9.35, 0.1); housing.rotation.x = 0.5; g.add(housing);
    const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.35), K.warmLamp); lens.position.set(s, 9.28, 0.27); lens.rotation.x = 0.5; g.add(lens);
  }
  const base = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.4, 0.8), K.white)); base.position.y = 0.2; g.add(base);
  scene.add(g);
}

/* floor markings: orange centre ring, white dashed lanes, the arena name */
function markings(A) {
  const S = 2048, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d'), k = S / (A.HALF * 2 + 4), P = v => (v + A.HALF + 2) * k;
  const ring = (rad, col, w, dash) => { x.strokeStyle = col; x.lineWidth = w * k; x.setLineDash(dash ? [dash[0] * k, dash[1] * k] : []); x.beginPath(); x.arc(P(0), P(0), rad * k, 0, 7); x.stroke(); };
  const centreFree = !A.platforms.some(p => p.x0 < 0 && p.x1 > 0 && p.z0 < 0 && p.z1 > 0);
  if (centreFree) ring(8, PAL.orange, 0.5);
  ring(centreFree ? 26 : 38, 'rgba(255,255,255,0.8)', 0.3, [3, 2]); ring(centreFree ? 42 : 48, 'rgba(255,122,46,0.6)', 0.25, [1.2, 1.8]);
  x.setLineDash([]);
  const name = A.name.split(' ');
  x.font = `bold ${4.4 * k}px Teko, Impact, sans-serif`; x.textAlign = 'center'; x.fillStyle = 'rgba(255,255,255,0.7)';
  const ty = centreFree ? 16 : 34;
  [[name.slice(0, Math.ceil(name.length / 2)).join(' '), 0, ty, Math.PI], [name.slice(Math.ceil(name.length / 2)).join(' ') || name[0], 0, -ty, 0]]
    .forEach(([t, px, pz, a]) => { if (Math.abs(groundAt(A, px, pz)) > 0.01) return; x.save(); x.translate(P(px), P(pz)); x.rotate(a); x.fillText(t, 0, 0); x.restore(); });
  const t = tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(A.HALF * 2 + 4, A.HALF * 2 + 4), new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.01; m.receiveShadow = true;
  return m;
}

/* the land beyond the wall: a low-poly height-field ring (near hills -> far ranges), flat shaded, coloured by
   height and slope (optional terraces for a quarry, snow-white peaks, lava in the low ground), plus detailed
   rock clusters and spires on the flats. Returns the height function for the scenery placed on it. */
function landscape(scene, A, r, Q, TH, out) {
  const K = mats(), N = noise2(5), T = TH.terrain;
  const inner = 96, outer = 470, seg = Q.tier === 'low' ? 96 : 180, rings = Q.tier === 'low' ? 36 : 70;
  const step = T.terrace || 0;
  const height = (x, z) => {
    const d = Math.hypot(x, z), t = (d - inner) / (outer - inner);
    const near = Math.pow(N(x * 0.022, z * 0.022, 4), 1.8) * T.near * Math.min(1, Math.max(0, (d - 122) / 34));
    const far = Math.pow(N(x * 0.007 + 9, z * 0.007, 4), 1.5) * T.far * Math.max(0, Math.min(1, (t - 0.25) / 0.4));
    let h = Math.max(near, far);
    if (step) h = Math.floor(h / step) * step + Math.max(0, (h % step) - step * 0.8) * 5;   // benches with short steep risers
    return Math.max(0, h + (N(x * 0.12, z * 0.12, 2) - 0.5) * 1.6);
  };
  const geo = new THREE.RingGeometry(inner, outer, seg, rings);
  geo.rotateX(-Math.PI / 2);
  const p0 = geo.attributes.position;
  for (let i = 0; i < p0.count; i++) p0.setY(i, height(p0.getX(i), p0.getZ(i)));
  const flat = geo.toNonIndexed(), p = flat.attributes.position;
  const cLow = new THREE.Color(T.low), cMid = new THREE.Color(T.mid), cHigh = new THREE.Color(T.high), cSteep = new THREE.Color(T.steep), c = new THREE.Color();
  const cols = new Float32Array(p.count * 3), v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), e1 = new THREE.Vector3(), n = new THREE.Vector3();
  for (let f = 0; f < p.count; f += 3) {
    v0.fromBufferAttribute(p, f); v1.fromBufferAttribute(p, f + 1); v2.fromBufferAttribute(p, f + 2);
    n.subVectors(v2, v1).cross(e1.subVectors(v0, v1)).normalize();
    const y = (v0.y + v1.y + v2.y) / 3, steep = 1 - Math.abs(n.y);
    c.copy(cLow).lerp(cMid, Math.min(1, y / 8)).lerp(cSteep, Math.min(1, steep * 1.6) * 0.55).lerp(cHigh, Math.max(0, Math.min(1, (y - 40) / 110)) * (1 - steep * 0.8));
    c.offsetHSL(0, 0, (r() - 0.5) * 0.04);
    for (let k = 0; k < 3; k++) cols.set([c.r, c.g, c.b], (f + k) * 3);
  }
  flat.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  flat.computeVertexNormals();
  const land = new THREE.Mesh(flat, K.rock); land.receiveShadow = true; land.userData.dynamic = true; scene.add(land);
  if (T.lava) {   // molten rivers fill the low ground between the wall and the hills
    const lava = new THREE.Mesh(new THREE.RingGeometry(92, outer, 96, 8), surfaceMat('lava', TH));
    lava.rotation.x = -Math.PI / 2; lava.position.y = 0.7; lava.userData.dynamic = true; scene.add(lava);
    out.animated.push(t => { lava.material.uniforms.uT.value = t; });
  }
  const many = Q.tier === 'low' ? 0.5 : 1, pal = TH.rock, ex = new Set(TH.extras || []);
  for (let i = 0; i < Math.round(40 * many); i++) {
    const a = r() * 6.28, d = 88 + r() * 36, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (Math.abs(x) < A.HALF + 4 && Math.abs(z) < A.HALF + 4 && Math.abs(x) + Math.abs(z) < A.DIAG + 5) continue;
    const s = 1.2 + Math.pow(r(), 2) * 5, m = shadowed(new THREE.Mesh(rockGeo(Math.floor(r() * 1e4), 4, pal, { lump: 0.3, crag: 0.1 }), K.rock));
    m.scale.set(s, s * (0.6 + r() * 0.5), s); m.position.set(x, s * 0.2 + height(x, z) * 0.9 + (T.lava ? 0.4 : 0), z); m.rotation.y = r() * 6; scene.add(m);
  }
  if (ex.has('spires')) {
    const spires = Math.round(9 * many);
    for (let i = 0; i < spires; i++) {
      const a = i / spires * 6.28 + r() * 0.4, d = 110 + r() * 40, x = Math.cos(a) * d, z = Math.sin(a) * d;
      const hgt = 14 + r() * 18, m = shadowed(new THREE.Mesh(rockGeo(Math.floor(r() * 1e4), 5, pal, { lump: 0.18, crag: 0.08, strata: 9 }), K.rock));
      m.scale.set(3 + r() * 3, hgt, 3 + r() * 3); m.position.set(x, hgt * 0.4 + height(x, z) * 0.8, z); m.rotation.y = r() * 6; scene.add(m);
    }
  }
  return height;
}

/* habitat domes on the hills: white domes with a cyan band */
function domes(scene, height, r) {
  const K = mats();
  for (const [a, d] of [[0.6, 140], [2.4, 150], [4.1, 136]]) {
    const cx = Math.cos(a) * d, cz = Math.sin(a) * d;
    for (let k = 0; k < 3; k++) {
      const rr = k ? 4 + r() * 3 : 8, ox = cx + (k ? (r() - 0.5) * 22 : 0), oz = cz + (k ? (r() - 0.5) * 22 : 0), oy = height(ox, oz) - 0.5;
      const dm = shadowed(new THREE.Mesh(new THREE.SphereGeometry(rr, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), K.white)); dm.position.set(ox, oy, oz); scene.add(dm);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(rr * 0.94, rr * 0.985, rr * 0.12, 32, 1, true), K.cyanLight); band.position.set(ox, oy + rr * 0.3, oz); scene.add(band);
    }
  }
}

/* forest on the hills beyond the wall */
function pines(scene, A, height, r, Q, TH) {
  const n = Q.tier === 'low' ? 90 : 200;
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, d = 100 + Math.pow(r(), 0.7) * 120, x = Math.cos(a) * d, z = Math.sin(a) * d, y = height(x, z);
    if (y > 60) continue;
    tree(scene, x, y - 0.3, z, 7 + r() * 9, TH, r, true);
  }
}

/* the harbour: open water to the horizon, a far city skyline with lit windows, a breakwater and buoys */
function waterfront(scene, r, Q, TH, out) {
  const K = mats();
  const water = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400, 1, 1), surfaceMat('water', TH));
  water.rotation.x = -Math.PI / 2; water.position.y = -1.4; water.userData.dynamic = true; scene.add(water);
  out.animated.push(t => { water.material.uniforms.uT.value = t; });
  const towerM = PBR({ color: '#3a3f58', roughness: 0.6, metalness: 0.3 });
  // one shared lit-window material; world-scaled UVs keep the window size the same on every tower (1 draw)
  const winT = windowTex(5);
  const cityM = new THREE.MeshStandardMaterial({ color: '#2a2e46', roughness: 0.8, emissive: '#ffffff', emissiveMap: winT, emissiveIntensity: 0.95 });
  const n = Q.tier === 'low' ? 40 : 80;
  for (let i = 0; i < n; i++) {
    const a = -0.4 + (i / n) * (Math.PI + 0.8) + r() * 0.05, d = 290 + r() * 120;   // a crescent of city across the bay
    const x = Math.cos(a) * d, z = Math.sin(a) * d, w = 10 + r() * 16, h = 18 + Math.pow(r(), 1.7) * 90;
    const m = new THREE.Mesh(boxGeo(w, h, w * (0.6 + r() * 0.6), 34), cityM);
    m.position.set(x, h / 2 - 1.4, z); m.rotation.y = -a; scene.add(m);
    if (r() < 0.25) { const tip = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6, 0.6), towerM); tip.position.set(x, h + 1.6, z); scene.add(tip);
      const bl = new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 6), K.cyanLight); bl.position.set(x, h + 4.8, z); scene.add(bl); }
  }
  // breakwater rocks and navigation buoys around the quay
  for (let i = 0; i < (Q.tier === 'low' ? 30 : 60); i++) {
    const a = r() * 6.28, d = 104 + r() * 16, s = 1.5 + r() * 3;
    const m = new THREE.Mesh(rockGeo(Math.floor(r() * 1e4), 3, TH.rock, { lump: 0.3 }), K.rock); m.scale.set(s, s * 0.7, s);
    m.position.set(Math.cos(a) * d, -1.2 + s * 0.2, Math.sin(a) * d); scene.add(m);
  }
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * 6.28 + 0.2, d = 150 + (i % 2) * 30, x = Math.cos(a) * d, z = Math.sin(a) * d;
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.2, 3, 12), i % 2 ? K.orange : K.white); b.position.set(x, 0, z); scene.add(b);
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), i % 2 ? K.cyanLight : K.warmLamp); l.position.set(x, 1.8, z); scene.add(l);
  }
}

/* the sky platform: a cloud sea far below, big soft cloud banks around, floating islands in the distance */
function cloudSea(scene, r, Q, TH, out) {
  const K = mats();
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), surfaceMat('clouds', TH));
  sea.rotation.x = -Math.PI / 2; sea.position.y = -70; sea.userData.dynamic = true; scene.add(sea);
  out.animated.push(t => { sea.material.uniforms.uT.value = t; });
  const puffM = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true, emissive: '#c8d8ee', emissiveIntensity: 0.25 });
  for (let i = 0; i < (Q.tier === 'low' ? 10 : 18); i++) {
    const a = r() * 6.28, d = 150 + r() * 220, x = Math.cos(a) * d, z = Math.sin(a) * d, y = -40 + r() * 50;
    for (let k = 0; k < 6; k++) {
      const s = 10 + r() * 18, m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), puffM);
      m.scale.set(s * 1.4, s * 0.6, s); m.position.set(x + (r() - 0.5) * 50, y + r() * 8, z + (r() - 0.5) * 40); scene.add(m);
    }
  }
  for (let i = 0; i < 5; i++) {   // floating islands: rock underside, a grassy top, a little white outpost
    const a = i / 5 * 6.28 + 0.5, d = 170 + r() * 90, x = Math.cos(a) * d, z = Math.sin(a) * d, y = -10 + r() * 40, s = 12 + r() * 14;
    const under = new THREE.Mesh(rockGeo(Math.floor(r() * 1e4), 6, TH.rock, { lump: 0.25 }), K.rockFine); under.scale.set(s, s * 1.6, s); under.position.set(x, y - s * 0.9, z); under.rotation.x = Math.PI; scene.add(under);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.98, s * 0.9, 1.2, 24), PBR({ color: '#7fae6a', roughness: 1 })); top.position.set(x, y + 0.2, z); scene.add(top);
    const hut = shadowed(new THREE.Mesh(new THREE.SphereGeometry(s * 0.25, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), K.white)); hut.position.set(x, y + 0.8, z); scene.add(hut);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.235, s * 0.245, s * 0.04, 24, 1, true), K.cyanLight); band.position.set(x, y + 0.8 + s * 0.08, z); scene.add(band);
  }
}

/* a launch rocket on its pad beyond the wall, with a service tower */
function rocket(scene, height, out) {
  const K = mats(), x = 120, z = -150, gy = Math.max(0, height(x, z));
  const pad = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(22, 24, 3, 8), K.slateLite)); pad.position.set(x, gy + 1.5, z); scene.add(pad);
  const g = new THREE.Group(); g.position.set(x, gy + 3, z);
  const body = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 46, 40), K.white)); body.position.y = 23 + 4; g.add(body);
  const nose = shadowed(new THREE.Mesh(new THREE.ConeGeometry(4, 12, 40), K.white)); nose.position.y = 50 + 6; g.add(nose);
  for (const y of [14, 38]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(4.04, 4.04, 2.4, 40), K.orange); b.position.y = y; g.add(b); }
  const inter = new THREE.Mesh(new THREE.CylinderGeometry(4.05, 4.05, 1, 40), K.slate); inter.position.y = 28; g.add(inter);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2, fin = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.5, 9, 4), K.slate));
    fin.position.set(Math.cos(a) * 5.6, 8, Math.sin(a) * 5.6); fin.rotation.y = -a; g.add(fin);
    const booster = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 22, 24), K.white)); booster.position.set(Math.cos(a + 0.78) * 5.8, 13, Math.sin(a + 0.78) * 5.8); g.add(booster);
    const bcap = shadowed(new THREE.Mesh(new THREE.ConeGeometry(1.6, 4, 24), K.orange)); bcap.position.set(Math.cos(a + 0.78) * 5.8, 26, Math.sin(a + 0.78) * 5.8); g.add(bcap);
  }
  const eng = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.6, 4, 24), K.slate); eng.position.y = 2; g.add(eng);
  scene.add(g);
  // service tower
  for (let k = 0; k < 4; k++) {
    const px = x - 14 + (k % 2) * 6, pz = z - 3 + (k >> 1) * 6;
    scene.add(beam(new THREE.Vector3(px, gy + 3, pz), new THREE.Vector3(px, gy + 64, pz), 0.6, K.slate));
  }
  for (let y = 8; y < 64; y += 8) {
    const fl = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.4, 6.6), y % 16 ? K.slateLite : K.orange); fl.position.set(x - 11, gy + 3 + y, z); scene.add(fl);
  }
  const arm = new THREE.Mesh(new THREE.BoxGeometry(8, 1.2, 1.6), K.white); arm.position.set(x - 4.5, gy + 50, z); scene.add(arm);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 8), K.cyanLight); beacon.position.set(x - 11, gy + 67, z); scene.add(beacon);
}
