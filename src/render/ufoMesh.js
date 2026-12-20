/* 3D combat saucers from Cosmic Detour's UFO designs.
   The hull is Road Fury's own geometry (reuse/ufo_geo.js, extracted from ufoArt.js): the BELLY, RIM,
   DECK, COLLAR and DOME ring profiles ([y, r], solids of revolution), the per-saucer plan shapes
   (oval / delta / 12-sided prism) and the per-saucer style table (stripes, plate, collar, thruster,
   pods, rim glow, lamps). Here they become lathed meshes instead of painted rear-view sprites.
   New for UFO SMASH (the "combat kit"): segmented armour plates round the rim, twin nose cannons,
   side missile pods, a pilot silhouette in the dome, battle-worn paint (src/render/textures.js). */
import * as THREE from 'three';
import { gunmetal, tex, glowSprite } from './textures.js';
import { normalFrom } from './canyonArt.js';

const RR = globalThis.RR;
const G = RR.UfoGeo;
const U = RR.U;

/* a lathed solid from [y, r] rings; plan(a) reshapes it round the axis (a = atan2(z, x)) */
let SMOOTH = true;
function lathe(prof, S, y0, N, plan, rot = 0) {
  let pts = prof.map(([y, r]) => new THREE.Vector2(Math.max(0.0001, r * S), (y - y0) * S));
  // smooth the profile: a centripetal Catmull-Rom through every ring (no overshoot), 3 samples per segment
  if (SMOOTH && pts.length > 2) {
    const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p.x, p.y, 0)), false, 'centripetal');
    pts = c.getPoints((pts.length - 1) * 3).map(p => new THREE.Vector2(Math.max(0.0001, p.x), p.y));
  }
  const geo = new THREE.LatheGeometry(pts, N, rot, Math.PI * 2);
  if (plan) {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), k = plan(a);
      p.setX(i, x * k); p.setZ(i, z * k);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/* a machined deck skin in lathe UV space (u = around, 0 = the nose; v = along the profile): factory paint,
   16 radial panel seams, two concentric seams, rivet rows, twin pinstripes down the fore-aft axis and four
   intake grilles at +-45 / +-135 degrees. Everything is mirror-symmetric about the nose line. */
const deckCache = {};
function machineDeck(body, accent) {
  const key = body + accent; if (deckCache[key]) return deckCache[key];
  const W = 1024, H = 256, cv = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  const c = cv(), x = c.getContext('2d'), h = cv(), hx = h.getContext('2d'), e = cv(), ex = e.getContext('2d');
  ex.fillStyle = '#000'; ex.fillRect(0, 0, W, H);
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, U.shade(body, -0.06)); g.addColorStop(0.5, body); g.addColorStop(1, U.shade(body, 0.1));
  x.fillStyle = g; x.fillRect(0, 0, W, H); hx.fillStyle = '#909090'; hx.fillRect(0, 0, W, H);
  // twin pinstripes, centred on the nose (u = 0, wrapping) and on the tail (u = 0.5)
  for (const cu of [0, 0.5, 1]) for (const o of [-0.022, 0.022]) { const px = (cu + o) * W; x.fillStyle = U.mix(accent, '#ffffff', 0.35); x.fillRect(px - 5, 0, 10, H); ex.fillStyle = accent; ex.fillRect(px - 4, 0, 8, H); hx.fillStyle = '#c0c0c0'; hx.fillRect(px - 5, 0, 10, H); x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(px - 6, 0, 1.5, H); x.fillRect(px + 5, 0, 1.5, H); }
  // panel seams: radial (vertical here) + concentric (horizontal)
  const seam = (x0, y0, x1, y1) => { x.strokeStyle = 'rgba(0,0,0,0.45)'; x.lineWidth = 2; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); x.strokeStyle = 'rgba(255,255,255,0.12)'; x.lineWidth = 1; x.beginPath(); x.moveTo(x0 + 1.5, y0 + 1.5); x.lineTo(x1 + 1.5, y1 + 1.5); x.stroke(); hx.strokeStyle = '#000'; hx.lineWidth = 3; hx.beginPath(); hx.moveTo(x0, y0); hx.lineTo(x1, y1); hx.stroke(); };
  for (let k = 0; k < 16; k++) { const px = (k + 0.5) / 16 * W; seam(px, 0, px, H); }
  for (const v of [0.34, 0.68]) seam(0, v * H, W, v * H);
  // rivets along every seam
  x.fillStyle = 'rgba(255,255,255,0.35)'; hx.fillStyle = '#fff';
  for (let k = 0; k < 16; k++) { const px = (k + 0.5) / 16 * W; for (let y = 8; y < H; y += 14) { x.fillRect(px + 5, y, 2, 2); x.fillRect(px - 7, y, 2, 2); hx.fillRect(px + 5, y, 2, 2); hx.fillRect(px - 7, y, 2, 2); } }
  for (const v of [0.34, 0.68]) for (let px = 6; px < W; px += 16) { x.fillRect(px, v * H + 5, 2, 2); hx.fillRect(px, v * H + 5, 2, 2); }
  // four intake grilles, mirror pairs
  for (const cu of [0.125, 0.375, 0.625, 0.875]) {
    const cx = cu * W, gw = 70, gy = H * 0.4, gh = H * 0.22;
    x.fillStyle = 'rgba(15,15,20,0.85)'; x.fillRect(cx - gw / 2, gy, gw, gh); hx.fillStyle = '#202020'; hx.fillRect(cx - gw / 2, gy, gw, gh);
    for (let k = 0; k < 6; k++) { const yy = gy + 4 + k * (gh - 8) / 5; x.fillStyle = 'rgba(160,160,170,0.6)'; x.fillRect(cx - gw / 2 + 4, yy, gw - 8, 2); hx.fillStyle = '#e0e0e0'; hx.fillRect(cx - gw / 2 + 4, yy, gw - 8, 2); }
    x.strokeStyle = 'rgba(255,255,255,0.2)'; x.lineWidth = 2; x.strokeRect(cx - gw / 2, gy, gw, gh);
  }
  // fine brushed grain, a touch of wear at the rim edge
  for (let i = 0; i < 2500; i++) { x.fillStyle = `rgba(255,255,255,${Math.random() * 0.04})`; x.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 30, 1); }
  const wg = x.createLinearGradient(0, 0, 0, 30); wg.addColorStop(0, 'rgba(20,20,25,0.25)'); wg.addColorStop(1, 'rgba(20,20,25,0)'); x.fillStyle = wg; x.fillRect(0, 0, W, 30);
  return (deckCache[key] = { map: c, normal: normalFrom(h, 2.2), glow: e });
}
/* y of a [y, r] profile at radius rr (for seating parts on the deck) */
function profY(prof, rr) {
  for (let i = 0; i < prof.length - 1; i++) { const [y0, r0] = prof[i], [y1, r1] = prof[i + 1]; if ((rr - r0) * (rr - r1) <= 0 && r0 !== r1) return y0 + (y1 - y0) * (rr - r0) / (r1 - r0); }
  return prof[prof.length - 1][0];
}

/* the saucers get the studio environment as their own envMap, so their reflections can be stronger than the
   arena's (scene.environmentIntensity is kept low for the white panels) */
let ENV = null;
export function setUfoEnv(t) { ENV = t; for (const k in mats) shine(mats[k], mats[k].userData.env || 0.8); }
function shine(m, k) { m.userData.env = k; if (ENV) { m.envMap = ENV; m.envMapIntensity = k; m.needsUpdate = true; } return m; }
const mats = {};
function std(key, o) { return mats[key] || (mats[key] = shine(new THREE.MeshStandardMaterial(o), o.emissive ? 0 : 0.8)); }

/* rideId + livery {body, glow} -> THREE.Group. Front = local +z. userData: glowMats, thrusterMat, shield */
export function buildUfo(rideId, livery = {}, quality = 'high') {
  const ride = RR.Registry.get('ride', rideId);
  const geo = G.geoFor(rideId);
  const style = G.styleOf(ride);
  const body = livery.body || ride.colors.body; // the Cosmic Detour paint (or a garage livery)
  const glow = livery.glow || style.glow;
  const rimR = Math.max(...geo.RIM.map(p => p[1]));
  const S = 1.75 / rimR;          // every saucer fits the same collision radius
  const Y0 = 70;                  // profile y that sits at the hover centre
  // faceted designs (few segments on purpose) keep their facets; round hulls get a smooth 96+ segment lathe
  const N = quality === 'low' ? Math.min(geo.N, 28) : geo.N <= 16 ? geo.N : Math.max(geo.N, 96);
  SMOOTH = quality !== 'low' && geo.N > 16;
  const plan = geo.SH ? (a => geo.SH(a)) : null;
  const rot = style.hullRot || 0;
  const g = new THREE.Group();
  g.userData = { rideId, glowMats: [], S, Y0 };
  const seed = rideId.length * 31 + (livery.seed || 0);

  // materials
  const accent = U.mix(glow, '#ffffff', 0.15);
  const dk = machineDeck(body, accent);
  const deckTex = tex(dk.map, { repeat: 1 }), deckN = tex(dk.normal, { repeat: 1, srgb: false });
  const deckM = shine(new THREE.MeshPhysicalMaterial({ map: deckTex, normalMap: deckN, metalness: 0.6, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08,
    emissive: '#ffffff', emissiveMap: tex(dk.glow, { repeat: 1 }), emissiveIntensity: 1.8 }), 0.7);
  const bellyM = shine(new THREE.MeshStandardMaterial({ map: tex(gunmetal(seed + 1, U.mix(style.belly, '#202022', 0.15))), metalness: 0.75, roughness: 0.42 }), 0.8);
  const rimM = shine(new THREE.MeshPhysicalMaterial({ color: U.mix(style.rim, '#111', 0.3), metalness: 0.8, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.15 }), 1.0);
  const collarM = shine(new THREE.MeshPhysicalMaterial({ color: style.collar, metalness: 0.7, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1 }), 1.0);
  const glowM = new THREE.MeshStandardMaterial({ color: '#000', emissive: glow, emissiveIntensity: 2.6 });
  g.userData.glowMats.push(glowM);
  g.userData.glowM = glowM;
  const add = (geom, mat, cast = true) => { const m = new THREE.Mesh(geom, mat); m.castShadow = cast; m.receiveShadow = true; g.add(m); return m; };

  // hull: belly bowl (closed at the bottom), rim, deck
  const bellyProf = [[geo.BELLY[0][0], 0.001], ...geo.BELLY];
  add(lathe(bellyProf, S, Y0, N, plan, rot), bellyM);
  add(lathe(geo.RIM, S, Y0, N, plan, rot), rimM);
  add(lathe(geo.DECK, S, Y0, N, plan, rot), deckM);
  add(lathe(G.COLLAR, S, Y0, Math.min(N, 40), null), collarM);
  // collar cap (the cockpit floor)
  const cap = new THREE.Mesh(new THREE.CircleGeometry(G.COLLAR[G.COLLAR.length - 1][1] * S, 32), rimM);
  cap.rotation.x = -Math.PI / 2; cap.position.y = (G.COLLAR[G.COLLAR.length - 1][0] - Y0) * S; g.add(cap);

  // pilot silhouette (helmet with a glowing visor, shoulders), seen through the glass
  const domeBase = (G.DOME[0][0] - Y0) * S;
  const suit = std('suit', { color: '#1b1a1c', metalness: 0.3, roughness: 0.6 });
  const sh = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), suit);
  sh.scale.set(1.25, 0.7, 0.9); sh.position.set(0, domeBase + 0.02, -0.08); g.add(sh);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 16), suit);
  head.position.set(0, domeBase + 0.42, -0.05); g.add(head);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.245, 16, 8, -0.9, 1.8, 1.1, 0.6), glowM);
  visor.position.copy(head.position); g.add(visor);

  // glass dome (tinted, see-through)
  const glass = new THREE.MeshPhysicalMaterial({ color: U.mix(style.glass, '#ff9a5a', 0.15), metalness: 0, roughness: 0.08, transmission: 0, transparent: true, opacity: 0.38, clearcoat: 1, depthWrite: false });
  const dome = add(lathe(G.DOME, S, Y0, 40, null), glass, false);
  dome.renderOrder = 2;
  // dome frame: 4 ribs
  for (let i = 0; i < 4; i++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(G.DOME[0][1] * S * 0.98, 0.025, 4, 24, Math.PI), rimM);
    rib.position.y = domeBase; rib.rotation.y = i * Math.PI / 4; rib.scale.y = (G.DOME[G.DOME.length - 1][0] - G.DOME[0][0]) / G.DOME[0][1];
    g.add(rib);
  }

  // rim neon (when the design has it) and belly lamps
  const rimY = ((geo.RIM[1][0] + geo.RIM[2][0]) / 2 - Y0) * S;
  if (style.rimGlow) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rimR * S * 1.005, 0.035, 8, 128), new THREE.MeshStandardMaterial({ color: '#000', emissive: style.rimGlowCol || glow, emissiveIntensity: 2.2 }));
    ring.rotation.x = Math.PI / 2; ring.position.y = rimY; if (plan) ring.visible = false; g.add(ring);
    g.userData.glowMats.push(ring.material);
  }
  if (!style.noBellyLamps) {
    const lampY = 46, lampR = U.lerp(geo.BELLY[0][1], rimR, 0.6);
    const lg = new THREE.SphereGeometry(0.07, 8, 6);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8, k = plan ? plan(Math.atan2(Math.cos(a), Math.sin(a))) : 1;
      const m = new THREE.Mesh(lg, glowM);
      m.position.set(Math.sin(a) * lampR * S * k, (lampY - Y0) * S, Math.cos(a) * lampR * S * k); g.add(m);
    }
  }
  // the big belly thruster: a glowing disc + a soft down-beam
  const thr = new THREE.Mesh(new THREE.CylinderGeometry(style.thrR * S * 1.6, style.thrR * S * 1.9, 0.08, 24), glowM);
  thr.position.y = (geo.BELLY[0][0] - Y0) * S - 0.02; g.add(thr);
  const house = new THREE.Mesh(new THREE.TorusGeometry(style.thrR * S * 1.9, 0.06, 6, 24), shine(new THREE.MeshStandardMaterial({ color: style.thrHouse, metalness: 0.8, roughness: 0.3 }), 0.9));
  house.rotation.x = Math.PI / 2; house.position.y = thr.position.y; g.add(house);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSprite(), color: glow, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9 }));
  halo.scale.set(1.6, 1.6, 1); halo.position.y = thr.position.y - 0.25; g.add(halo);
  g.userData.halo = halo;

  // ---- combat kit ----
  const plateM = shine(new THREE.MeshStandardMaterial({ map: tex(gunmetal(seed + 7, U.mix(body, '#3a3640', 0.55))), metalness: 0.8, roughness: 0.36 }), 0.9);
  const nPl = 10;
  const plateG = new THREE.BoxGeometry(0.62, 0.2, 0.14);
  for (let i = 0; i < nPl; i++) {
    const a = (i / nPl) * Math.PI * 2 + Math.PI / nPl;
    if (Math.abs(Math.sin(a)) < 0.35 && Math.cos(a) > 0) continue; // leave the nose clear for the guns
    const k = plan ? plan(Math.atan2(Math.cos(a), Math.sin(a))) : 1;
    const m = new THREE.Mesh(plateG, plateM);
    m.position.set(Math.sin(a) * rimR * S * k * 1.02, rimY, Math.cos(a) * rimR * S * k * 1.02);
    m.rotation.y = a; m.castShadow = true; g.add(m);
  }
  // twin nose cannons (housing + barrels + muzzle glow)
  const gunM = std('gun', { color: '#26262a', metalness: 0.8, roughness: 0.3 });
  const noseZ = rimR * S * (plan ? plan(Math.PI / 2) : 1);
  for (const sx of [-1, 1]) {
    const hz = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.55), plateM);
    hz.position.set(sx * 0.46, rimY - 0.05, noseZ - 0.1); hz.castShadow = true; g.add(hz);
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.75, 10), gunM);
    br.rotation.x = Math.PI / 2; br.position.set(sx * 0.46, rimY - 0.05, noseZ + 0.4); g.add(br);
    const mz = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 10), glowM);
    mz.rotation.x = Math.PI / 2; mz.position.set(sx * 0.46, rimY - 0.05, noseZ + 0.78); g.add(mz);
  }
  g.userData.muzzleZ = noseZ + 0.8;
  // side pods -> missile racks
  if (style.pods) {
    for (const sx of [-1, 1]) {
      const pod = new THREE.Group();
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.9), plateM); box.castShadow = true; pod.add(box);
      const tubeM = std('tube', { color: '#0c0c0e', metalness: 0.2, roughness: 0.9 });
      for (let i = 0; i < 4; i++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 8), tubeM); t.rotation.x = Math.PI / 2; t.position.set((i % 2 - 0.5) * 0.2, (Math.floor(i / 2) - 0.5) * 0.16, 0.46); pod.add(t); }
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.025, 0.8), glowM);
      tip.position.y = 0.18; pod.add(tip);
      pod.position.set(sx * rimR * S * 0.78, (geo.DECK[1][0] - Y0) * S + 0.12, -0.1);
      g.add(pod);
    }
  }
  // extras from the design: antennas -> a sensor mast
  if ((style.extras || []).includes('antennas') || rideId === 'ufo_military') {
    for (const sx of [-1, 1]) {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.035, 0.8, 8), gunM);
      mast.position.set(sx * 0.42, domeBase + 0.25, -0.8); g.add(mast);
      const tipL = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), std('tipRed', { color: '#000', emissive: '#ff2020', emissiveIntensity: 3 }));
      tipL.position.set(sx * 0.42, domeBase + 0.66, -0.8); g.add(tipL);
    }
  }

  // ---- machine detail: everything mirrored about the nose line ----
  const trimM = std('trim', { color: '#4a4e58', metalness: 0.9, roughness: 0.25 });
  const darkM = std('darkTrim', { color: '#18191d', metalness: 0.7, roughness: 0.45 });
  const kOf = a => (plan ? plan(Math.atan2(Math.cos(a), Math.sin(a))) : 1);
  // machined edge rings top and bottom of the rim (round hulls)
  if (!plan) for (const dy of [0.1, -0.1]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(rimR * S * 0.995, 0.028, 8, 128), trimM); ring.rotation.x = Math.PI / 2; ring.position.y = rimY + dy; g.add(ring); }
  // raised intake housings over the four painted grilles (+-45 / +-135 deg)
  const collarR = G.COLLAR[0][1], ventR = U.lerp(collarR, rimR, 0.52);
  for (const a of [Math.PI / 4, 3 * Math.PI / 4, -Math.PI / 4, -3 * Math.PI / 4]) {
    const k = kOf(a), vy = (profY(geo.DECK, ventR) - Y0) * S;
    const lip = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.07, 0.06), trimM);
    lip.position.set(Math.sin(a) * ventR * S * k, vy + 0.05, Math.cos(a) * ventR * S * k); lip.rotation.y = a + Math.PI / 2; lip.castShadow = true; g.add(lip);
  }
  // twin rear engine nacelles with glowing nozzles
  const tailZ = -rimR * S * kOf(-Math.PI / 2) * 0.78;
  for (const sx of [-1, 1]) {
    const nac = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.95, 20), trimM); nac.rotation.x = Math.PI / 2; nac.position.set(sx * 0.62, rimY + 0.16, tailZ); nac.castShadow = true; g.add(nac);
    const cowl = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.035, 8, 24), darkM); cowl.position.set(sx * 0.62, rimY + 0.16, tailZ + 0.48); g.add(cowl);
    const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.15, 0.18, 20, 1, true), darkM); noz.rotation.x = Math.PI / 2; noz.position.set(sx * 0.62, rimY + 0.16, tailZ - 0.55); g.add(noz);
    const fire = new THREE.Mesh(new THREE.CircleGeometry(0.15, 20), glowM); fire.rotation.y = Math.PI; fire.position.set(sx * 0.62, rimY + 0.16, tailZ - 0.6); g.add(fire);
    for (const zz of [-0.2, 0.2]) { const band = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.02, 6, 24), darkM); band.position.set(sx * 0.62, rimY + 0.16, tailZ + zz); g.add(band); }
  }
  // navigation lights: port red, starboard green (on the rim at 90 deg), a white tail strobe
  const navY = rimY + 0.02;
  for (const [sx, col] of [[-1, '#ff2a20'], [1, '#2aff60']]) {
    const k = kOf(sx * Math.PI / 2), m = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), std('nav' + col, { color: '#000', emissive: col, emissiveIntensity: 3 }));
    m.position.set(sx * rimR * S * k * 1.03, navY, 0); g.add(m);
  }
  const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), std('strobe', { color: '#000', emissive: '#ffffff', emissiveIntensity: 3 }));
  strobe.position.set(0, navY + 0.05, -rimR * S * kOf(-Math.PI / 2) * 1.02); g.add(strobe);
  g.userData.strobe = strobe;
  // a ring of small running lights round the cockpit collar
  const cTop = G.COLLAR[G.COLLAR.length - 1], cR = G.COLLAR[0][1] * S * 1.02, cY = (G.COLLAR[0][0] - Y0) * S + 0.04;
  const rl = new THREE.SphereGeometry(0.035, 8, 6);
  for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * Math.PI * 2, m = new THREE.Mesh(rl, glowM); m.position.set(Math.sin(a) * cR, cY, Math.cos(a) * cR); g.add(m); }
  void cTop;

  // ~70 small parts -> one draw per material (6 saucers were ~430 draws, the arena itself ~90)
  mergeParts(g, new Set([g.userData.halo, g.userData.strobe]));

  // shield bubble (hidden until a SHIELD capsule)
  g.userData.shield = shieldBubble('#4aa8ff');
  g.userData.shield.visible = false;
  g.add(g.userData.shield);
  return g;
}

/* merge every static mesh under the saucer root into one mesh per (material, shadow flags), in the root's
   local space. Materials are kept (so glow / livery animation still works); `keep` parts stay separate. */
function mergeParts(root, keep) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), groups = new Map(), rel = new THREE.Matrix4();
  root.traverse(o => {
    if (!o.isMesh || keep.has(o) || Array.isArray(o.material)) return;
    const k = o.material.uuid + '|' + o.castShadow + '|' + o.receiveShadow;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(o);
  });
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    let n = 0;
    const geos = list.map(o => {
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      g.applyMatrix4(rel.multiplyMatrices(inv, o.matrixWorld)); n += g.attributes.position.count; return g;
    });
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    let k = 0;
    for (const g of geos) {
      const c = g.attributes.position.count;
      pos.set(g.attributes.position.array.subarray(0, c * 3), k * 3);
      if (g.attributes.normal) nor.set(g.attributes.normal.array.subarray(0, c * 3), k * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array.subarray(0, c * 2), k * 2);
      k += c; g.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, list[0].material); m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow;
    m.renderOrder = list[0].renderOrder;
    for (const o of list) o.parent.remove(o);
    root.add(m);
  }
  // drop groups left empty
  const empty = []; root.traverse(o => { if (o !== root && o.isGroup && o.children.length === 0) empty.push(o); });
  for (const o of empty) o.parent && o.parent.remove(o);
}

/* fresnel energy bubble with a hex grid (additive) */
let shieldMat = null;
export function shieldBubble(color) {
  if (!shieldMat) {
    shieldMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(color) }, uHit: { value: 0 } },
      vertexShader: `varying vec3 vN; varying vec3 vV; varying vec2 vUv;
        void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `uniform float uTime; uniform vec3 uColor; uniform float uHit; varying vec3 vN; varying vec3 vV; varying vec2 vUv;
        float hex(vec2 p){ p.x *= 1.1547; p.y += mod(floor(p.x),2.)*0.5; p = abs(fract(p)-0.5); return abs(max(p.x*1.5+p.y, p.y*2.) - 1.); }
        void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.2);
          float h = smoothstep(0.0, 0.08, hex(vUv*vec2(24.,12.) + vec2(0., uTime*0.3)));
          float a = f*1.1 + (1.0-h)*0.35 + uHit*0.6;
          a *= 0.75 + 0.25*sin(uTime*8.0 + vUv.y*30.);
          gl_FragColor = vec4(uColor * a, a); }`
    });
  }
  const m = new THREE.Mesh(new THREE.SphereGeometry(2.35, 48, 32), shieldMat);
  m.scale.y = 0.72;
  m.renderOrder = 3;
  return m;
}
export const shieldMaterial = () => shieldMat;

/* orbit blades: three curved chrome swords (bevelled, a glowing cutting edge, a dark guard and an energy
   pommel) on a ring of radius R, plus a faint danger ring. Spin the returned group's rotation.y. */
let bladeGeo = null, edgeGeo = null, guardGeo = null;
export function bladeRing(R = 3.2, color = '#35d6ff') {
  if (!bladeGeo) {
    const s = new THREE.Shape();
    s.moveTo(-1.05, -0.07); s.quadraticCurveTo(0.1, -0.22, 1.2, 0.02);   // cutting edge, sweeping to the tip
    s.quadraticCurveTo(0.25, 0.12, -1.0, 0.11); s.lineTo(-1.05, 0.1); s.closePath();
    bladeGeo = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.03, bevelSegments: 2, curveSegments: 16 });
    bladeGeo.translate(0, 0, -0.025); bladeGeo.rotateX(-Math.PI / 2);
    const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-1.0, 0, 0.08), new THREE.Vector3(0.1, 0, 0.235), new THREE.Vector3(1.2, 0, -0.02));
    edgeGeo = new THREE.TubeGeometry(c, 24, 0.04, 6, false);
    guardGeo = new THREE.BoxGeometry(0.1, 0.09, 0.56);
  }
  const steel = std('bladeSteel', { color: '#8d98a6', metalness: 1, roughness: 0.2 });
  const dark = std('darkTrim', { color: '#18191d', metalness: 0.7, roughness: 0.45 });
  const edge = new THREE.MeshBasicMaterial({ color, toneMapped: false });
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const arm = new THREE.Group(); arm.rotation.y = i * Math.PI * 2 / 3;
    const b = new THREE.Group(); b.position.set(R, 0, 0); b.rotation.set(0, Math.PI / 2, 0.12); b.scale.setScalar(1.35); // leading tip along the spin
    const blade = new THREE.Mesh(bladeGeo, steel); blade.castShadow = true; b.add(blade);
    b.add(new THREE.Mesh(edgeGeo, edge));
    const guard = new THREE.Mesh(guardGeo, dark); guard.position.x = -1.08; b.add(guard);
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), edge); pommel.position.x = -1.3; b.add(pommel);
    arm.add(b); g.add(arm);
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R, 0.03, 6, 96), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false }));
  ring.rotation.x = Math.PI / 2; g.add(ring);
  g.userData.ring = ring;
  return g;
}
