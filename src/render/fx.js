/* Effects: particle pools (additive fire/sparks + alpha smoke/debris), shockwave rings, explosion
   flash lights, projectile visuals per weapon, lightning arcs, mines and pickup capsules.
   Weapon colours come from Cosmic Detour's capsule defs; pickups are drawn with its capsule painter. */
import * as THREE from 'three';
import { glowSprite } from './textures.js';

const RR = globalThis.RR;
const col = new THREE.Color();

class Particles {
  constructor(scene, max, additive) {
    this.max = max; this.n = 0;
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3); this.alpha = new Float32Array(max); this.size = new Float32Array(max);
    this.vel = new Float32Array(max * 3); this.life = new Float32Array(max); this.life0 = new Float32Array(max);
    this.s0 = new Float32Array(max); this.s1 = new Float32Array(max); this.c0 = new Float32Array(max * 3); this.c1 = new Float32Array(max * 3);
    this.drag = new Float32Array(max); this.grav = new Float32Array(max); this.a0 = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo = g;
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, vertexColors: true,
      uniforms: { uScale: { value: 400 }, uMap: { value: glowSprite() } },
      vertexShader: `attribute float alpha; attribute float size; varying float vA; varying vec3 vC; uniform float uScale;
        void main(){ vA = alpha; vC = color; vec4 mv = modelViewMatrix * vec4(position,1.); gl_PointSize = size * uScale / max(0.5, -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: additive
        ? `uniform sampler2D uMap; varying float vA; varying vec3 vC; void main(){ float a = texture2D(uMap, gl_PointCoord).a * vA; gl_FragColor = vec4(vC * a, a); }`
        : `uniform sampler2D uMap; varying float vA; varying vec3 vC; void main(){ vec2 d = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.15, length(d)) * vA; gl_FragColor = vec4(vC, a); }`
    });
    this.mat = m;
    this.points = new THREE.Points(g, m); this.points.frustumCulled = false;
    scene.add(this.points);
  }
  /* o: {x,y,z, vx,vy,vz, life, s0, s1, c0, c1 (hex), a, drag, grav} */
  add(o) {
    if (this.n >= this.max) return;
    const i = this.n++, i3 = i * 3;
    this.pos[i3] = o.x; this.pos[i3 + 1] = o.y; this.pos[i3 + 2] = o.z;
    this.vel[i3] = o.vx || 0; this.vel[i3 + 1] = o.vy || 0; this.vel[i3 + 2] = o.vz || 0;
    this.life[i] = this.life0[i] = o.life || 1;
    this.s0[i] = o.s0 || 1; this.s1[i] = o.s1 === undefined ? this.s0[i] : o.s1;
    col.set(o.c0 || '#ffffff'); this.c0[i3] = col.r; this.c0[i3 + 1] = col.g; this.c0[i3 + 2] = col.b;
    col.set(o.c1 || o.c0 || '#ffffff'); this.c1[i3] = col.r; this.c1[i3 + 1] = col.g; this.c1[i3 + 2] = col.b;
    this.a0[i] = o.a === undefined ? 1 : o.a; this.drag[i] = o.drag || 0; this.grav[i] = o.grav || 0;
  }
  update(dt) {
    let j = 0;
    for (let i = 0; i < this.n; i++) {
      const l = this.life[i] - dt;
      if (l <= 0) continue;
      const i3 = i * 3, j3 = j * 3, t = 1 - l / this.life0[i], dr = Math.exp(-this.drag[i] * dt);
      this.vel[i3] *= dr; this.vel[i3 + 1] = this.vel[i3 + 1] * dr - this.grav[i] * dt; this.vel[i3 + 2] *= dr;
      let y = this.pos[i3 + 1] + this.vel[i3 + 1] * dt;
      if (y < 0.05 && this.grav[i] > 0) { y = 0.05; this.vel[i3 + 1] *= -0.35; this.vel[i3] *= 0.6; this.vel[i3 + 2] *= 0.6; }
      this.pos[j3] = this.pos[i3] + this.vel[i3] * dt; this.pos[j3 + 1] = y; this.pos[j3 + 2] = this.pos[i3 + 2] + this.vel[i3 + 2] * dt;
      this.vel[j3] = this.vel[i3]; this.vel[j3 + 1] = this.vel[i3 + 1]; this.vel[j3 + 2] = this.vel[i3 + 2];
      for (let k = 0; k < 3; k++) { this.c0[j3 + k] = this.c0[i3 + k]; this.c1[j3 + k] = this.c1[i3 + k]; this.col[j3 + k] = this.c0[i3 + k] + (this.c1[i3 + k] - this.c0[i3 + k]) * t; }
      this.life[j] = l; this.life0[j] = this.life0[i]; this.s0[j] = this.s0[i]; this.s1[j] = this.s1[i]; this.a0[j] = this.a0[i]; this.drag[j] = this.drag[i]; this.grav[j] = this.grav[i];
      this.size[j] = this.s0[i] + (this.s1[i] - this.s0[i]) * t;
      this.alpha[j] = this.a0[i] * (t < 0.1 ? t / 0.1 : 1) * (1 - t) * (1 - t * 0.3);
      j++;
    }
    this.n = j;
    this.geo.setDrawRange(0, j);
    for (const k of ['position', 'color', 'alpha', 'size']) this.geo.attributes[k].needsUpdate = true;
  }
}

const R = (a, b) => a + Math.random() * (b - a);

export class FX {
  constructor(scene, Q) {
    this.scene = scene; this.Q = Q;
    const mul = Q.tier === 'low' ? 0.5 : 1;
    this.add = new Particles(scene, Math.floor(5000 * mul), true);
    this.alpha = new Particles(scene, Math.floor(3000 * mul), false);
    this.mul = mul;
    this.rings = []; this.flashes = []; this.arcs = [];
    this.shotViews = new Map(); this.mineViews = new Map(); this.nukeViews = new Map(); this.temps = [];
    const ringG = new THREE.RingGeometry(0.85, 1, 48);
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(ringG, new THREE.MeshBasicMaterial({ color: '#ff8a2a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m); this.rings.push({ m, t: 0, life: 0, r: 1 });
    }
    const nFlash = Q.tier === 'low' ? 1 : 3;
    for (let i = 0; i < nFlash; i++) { const l = new THREE.PointLight('#ffa040', 0, 22, 1.6); /* always 'visible' at intensity 0: toggling visibility changes the light count = every shader recompiles */ scene.add(l); this.flashes.push({ l, t: 0 }); }
    this.glowTex = glowSprite();
    this.coreGeo = new THREE.CapsuleGeometry(0.09, 1.3, 2, 6); this.coreGeo.rotateX(Math.PI / 2);
    this.orbGeo = new THREE.SphereGeometry(1, 14, 10);
    this.missileGeo = new THREE.ConeGeometry(0.16, 0.9, 8); this.missileGeo.rotateX(Math.PI / 2);
  }

  /* ---------- emitters ---------- */
  sparks(x, y, z, n, c = '#ffb040', speed = 14) {
    n = Math.ceil(n * this.mul);
    for (let i = 0; i < n; i++) { const a = R(0, 6.283), e = R(-0.2, 1.2), s = R(0.3, 1) * speed; this.add.add({ x, y, z, vx: Math.cos(a) * Math.cos(e) * s, vy: Math.sin(e) * s, vz: Math.sin(a) * Math.cos(e) * s, life: R(0.25, 0.7), s0: R(0.12, 0.25), s1: 0.02, c0: '#fff6d0', c1: c, drag: 2.5, grav: 22 }); }
  }
  smoke(x, y, z, n, size = 2, dark = 0.12, life = 2.4) {
    n = Math.ceil(n * this.mul);
    for (let i = 0; i < n; i++) { const g = dark + R(0, 0.06); const c = `rgb(${g * 255 | 0},${g * 230 | 0},${g * 210 | 0})`; this.alpha.add({ x: x + R(-0.6, 0.6), y: y + R(-0.3, 0.3), z: z + R(-0.6, 0.6), vx: R(-1, 1), vy: R(1.5, 4), vz: R(-1, 1), life: R(life * 0.6, life), s0: size * 0.5, s1: size * R(1.5, 2.6), c0: c, c1: c, a: R(0.4, 0.7), drag: 1.2 }); }
  }
  fire(x, y, z, n, size = 1.6, c = '#ff6a10') {
    n = Math.ceil(n * this.mul);
    for (let i = 0; i < n; i++) { const a = R(0, 6.283), s = R(1, 7); this.add.add({ x, y, z, vx: Math.cos(a) * s, vy: R(0, 4), vz: Math.sin(a) * s, life: R(0.3, 0.7), s0: size * R(0.8, 1.4), s1: size * 0.2, c0: '#fff0b0', c1: c, drag: 3 }); }
  }
  debris(x, y, z, n) {
    n = Math.ceil(n * this.mul);
    for (let i = 0; i < n; i++) { const a = R(0, 6.283), s = R(4, 16); this.alpha.add({ x, y, z, vx: Math.cos(a) * s, vy: R(5, 14), vz: Math.sin(a) * s, life: R(1, 2), s0: R(0.15, 0.35), c0: '#1a1614', c1: '#2a2420', a: 1, drag: 0.4, grav: 24 }); }
  }
  ring(x, z, r, c = '#ff8a2a', life = 0.45, y = 0.15) {
    const k = this.rings.find(q => q.t >= q.life) || this.rings[0];
    k.t = 0; k.life = life; k.r = r; k.m.position.set(x, y, z); k.m.material.color.set(c); k.m.visible = true;
  }
  flash(x, y, z, c = '#ffa040', power = 80) {
    const f = this.flashes.find(q => q.t <= 0) || this.flashes[0];
    if (!f) return;
    f.t = 0.22; f.p = power; f.l.color.set(c); f.l.position.set(x, y, z);
  }
  explosion(x, y, z, r, c = '#ff6a10', ringY = 0.15) {
    this.fire(x, y, z, 26 + r * 6, 1 + r * 0.35, c);
    this.sparks(x, y, z, 24 + r * 4, c, 12 + r * 2);
    this.smoke(x, y, z, 8 + r, 1.2 + r * 0.25, 0.32, 2.2);
    this.ring(x, z, r * 1.3, c, 0.45, ringY);
    this.flash(x, y + 1, z, c, 60 + r * 20);
  }
  arc(x0, y0, z0, x1, y1, z1, c = '#7ac8ff') {
    const pts = [], n = 10;
    for (let i = 0; i <= n; i++) { const t = i / n, j = i === 0 || i === n ? 0 : 0.7; pts.push(new THREE.Vector3(x0 + (x1 - x0) * t + R(-j, j), y0 + (y1 - y0) * t + R(-j, j), z0 + (z1 - z0) * t + R(-j, j))); }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: c, transparent: true, blending: THREE.AdditiveBlending }));
    this.scene.add(line); this.arcs.push({ line, t: 0.18 });
    pts.forEach((p, i) => i % 2 || this.add.add({ x: p.x, y: p.y, z: p.z, life: 0.2, s0: 0.9, s1: 0.2, c0: '#ffffff', c1: c }));
  }
  /* rising embers over the whole yard (ambient) */
  ambient(dt, cx, cz) {
    if (Math.random() < dt * 6 * this.mul) this.alpha.add({ x: cx + R(-40, 40), y: R(0.2, 1.5), z: cz + R(-40, 40), vx: R(2, 4), vy: R(0, 0.3), vz: R(-0.6, 0.6), life: R(2, 4), s0: R(0.8, 1.6), s1: R(2.5, 4), c0: this.dustColor || '#e8cfa8', c1: this.dustColor || '#e8cfa8', a: 0.12, drag: 0.1 });
  }

  /* ---------- per-frame sync of shots / mines ---------- */
  syncShots(W, hoverY, dt) {
    const seen = new Set();
    for (const s of W.shots) {
      seen.add(s.id);
      let v = this.shotViews.get(s.id);
      if (!v) { v = this.makeShot(s.w); this.shotViews.set(s.id, v); }
      v.g.position.set(s.x, s.y + hoverY + 0.05, s.z);
      v.g.rotation.y = Math.atan2(s.vx, s.vz);
      // trails
      const w = s.w, c = w.color;
      if (w.kind === 'homing' || w.id === 'rocket') { this.smoke(s.x, s.y + hoverY, s.z, 0.6, 0.5, 0.25, 0.8); this.add.add({ x: s.x, y: s.y + hoverY, z: s.z, life: 0.25, s0: 0.7, s1: 0.1, c0: '#fff0b0', c1: '#ff6010' }); }
      else if (w.splash) this.add.add({ x: s.x, y: s.y + hoverY, z: s.z, vx: R(-1, 1), vy: R(-1, 1), vz: R(-1, 1), life: 0.35, s0: w.radius * 1.6, s1: 0.1, c0: w.color2 || '#fff', c1: c });
      else if (Math.random() < 0.6) this.add.add({ x: s.x, y: s.y + hoverY, z: s.z, life: 0.12, s0: 0.45, s1: 0.05, c0: c, c1: c });
      if (v.pulse) v.pulse.scale.setScalar(w.radius * (1 + 0.15 * Math.sin(W.time * 40)));
    }
    for (const [id, v] of this.shotViews) if (!seen.has(id)) { this.scene.remove(v.g); this.shotViews.delete(id); }
    // mines: a dark disc with a blinking light (faster once armed)
    const ms = new Set();
    for (const m of W.mines) {
      ms.add(m.id);
      let v = this.mineViews.get(m.id);
      if (!v) {
        const g = new THREE.Group();
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.22, 10), new THREE.MeshStandardMaterial({ color: '#2a2624', metalness: 0.7, roughness: 0.4 }));
        const lampM = new THREE.MeshStandardMaterial({ color: '#000', emissive: m.w.color, emissiveIntensity: 3 });
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), lampM); lamp.position.y = 0.15;
        const spikes = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 4, 10), new THREE.MeshStandardMaterial({ color: '#555' })); spikes.rotation.x = Math.PI / 2;
        g.add(body, lamp, spikes); g.position.set(m.x, m.y + 0.15, m.z); this.scene.add(g);
        v = { g, lampM }; this.mineViews.set(m.id, v);
      }
      const hz = m.arm > 0 ? 3 : 7;
      v.lampM.emissiveIntensity = Math.sin(W.time * hz * 6.28) > 0 ? 4 : 0.2;
    }
    for (const [id, v] of this.mineViews) if (!ms.has(id)) { this.scene.remove(v.g); this.mineViews.delete(id); }
  }
  makeShot(w) {
    const g = new THREE.Group();
    const c = new THREE.Color(w.color);
    this.shotMat = this.shotMat || new Map();
    const M = (k, f) => { const key = w.id + k; if (!this.shotMat.has(key)) this.shotMat.set(key, f()); return this.shotMat.get(key); };
    const glow = new THREE.Sprite(M('g', () => new THREE.SpriteMaterial({ map: this.glowTex, color: c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })));
    let pulse = null;
    if (w.kind === 'homing' || w.id === 'rocket') {
      const body = new THREE.Mesh(this.missileGeo, M('b', () => new THREE.MeshStandardMaterial({ color: '#3a3634', metalness: 0.6, roughness: 0.4, emissive: c, emissiveIntensity: 0.3 })));
      g.add(body); glow.scale.set(1.4, 1.4, 1); glow.position.z = -0.5;
    } else if (w.splash) {
      pulse = new THREE.Mesh(this.orbGeo, M('p', () => new THREE.MeshBasicMaterial({ color: new THREE.Color(w.color2 || '#fff'), transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })));
      pulse.scale.setScalar(w.radius); g.add(pulse); glow.scale.set(w.radius * 5, w.radius * 5, 1);
    } else {
      const core = new THREE.Mesh(this.coreGeo, M('c', () => new THREE.MeshBasicMaterial({ color: new THREE.Color(w.color2 || '#fff') })));
      g.add(core); glow.scale.set(1.6, 1.6, 1);
      if (w.kind === 'gun') { core.scale.set(0.7, 0.7, 0.8); glow.scale.set(0.9, 0.9, 1); }
      const halo = new THREE.Mesh(this.coreGeo, M('h', () => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false })));
      halo.scale.set(2.6, 2.6, 1.1); g.add(halo);
    }
    g.add(glow);
    this.scene.add(g);
    return { g, pulse };
  }

  /* flamethrower: a roaring jet of fire from the nose */
  flame(x, y, z, dir, range, uvx = 0, uvz = 0) {
    const n = Math.ceil(7 * this.mul), fx = Math.sin(dir), fz = Math.cos(dir);
    for (let i = 0; i < n; i++) {
      const a = dir + R(-0.32, 0.32), s = range * R(1.4, 2.2);
      (i % 2 ? this.alpha : this.add).add({ x: x + fx * 1.2, y: y + R(-0.15, 0.15), z: z + fz * 1.2, vx: Math.sin(a) * s + uvx, vy: R(-0.4, 1.6), vz: Math.cos(a) * s + uvz, life: R(0.3, 0.5), s0: R(0.4, 0.7), s1: R(2.2, 3.4), c0: '#ffd860', c1: i % 3 ? '#f04a0c' : '#b01a04', a: 0.85, drag: 2.2 });
    }
    if (Math.random() < 0.3) this.smoke(x + fx * range * 0.8, y + 0.8, z + fz * range * 0.8, 1, 1.2, 0.25, 1.2);
  }
  /* cryo burst: white-blue shards, frost ring, a cold flash */
  frost(x, y, z, r) {
    const n = Math.ceil((30 + r * 6) * this.mul);
    for (let i = 0; i < n; i++) { const a = R(0, 6.283), e = R(-0.1, 1), s = R(0.3, 1) * (8 + r * 2); this.add.add({ x, y, z, vx: Math.cos(a) * Math.cos(e) * s, vy: Math.sin(e) * s, vz: Math.sin(a) * Math.cos(e) * s, life: R(0.4, 0.9), s0: R(0.25, 0.5), s1: 0.05, c0: '#ffffff', c1: '#5ad8ff', drag: 2, grav: 8 }); }
    this.smoke(x, y, z, 6, 1.6, 0.85, 1.6);
    this.ring(x, z, r * 1.2, '#8ae8ff', 0.5, y - 1.5); this.flash(x, y + 1, z, '#7ae0ff', 90);
  }
  /* a temporary animated mesh (nuke fireball, shock dome) */
  temp(mesh, life, fn) { this.scene.add(mesh); this.temps.push({ mesh, life, t: 0, fn }); }
  /* THE NUKE: white flash, an expanding fireball, a ground shockwave, a rising mushroom column */
  nuke(x, y, z, R0) {
    const ball = new THREE.Mesh(this.orbGeo, new THREE.MeshBasicMaterial({ color: '#fff4c8', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    ball.position.set(x, y, z);
    this.temp(ball, 1.1, (m, t) => { const k = 1 - (1 - t) * (1 - t); m.scale.setScalar(1 + R0 * 0.55 * k); m.material.opacity = (1 - t) * 0.9; m.material.color.setRGB(1, 0.95 - t * 0.5, 0.75 - t * 0.7); });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    dome.position.set(x, y - 1.5, z);
    this.temp(dome, 0.7, (m, t) => { m.scale.set(R0 * t * 1.1 + 0.1, R0 * t * 0.35 + 0.1, R0 * t * 1.1 + 0.1); m.material.opacity = (1 - t) * 0.5; });
    this.ring(x, z, R0 * 1.15, '#ffffff', 0.8, y - 1.5); this.ring(x, z, R0 * 0.8, '#ffb040', 0.6, y - 1.4);
    for (const f of this.flashes) { f.t = 0.5; f.p = 400; f.l.color.set('#fff0c0'); f.l.position.set(x, y + 6, z); }
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; this.explosion(x + Math.cos(a) * R0 * 0.3, y + 1, z + Math.sin(a) * R0 * 0.3, 6, '#ff7a1a', y - 1.4); }
    // mushroom: a column of fire turning to grey smoke, capped by a wide head
    const n = Math.ceil(60 * this.mul);
    for (let i = 0; i < n; i++) {
      const h = R(0, 1), a = R(0, 6.283), rr = R(0, 2.5);
      this.add.add({ x: x + Math.cos(a) * rr, y: y, z: z + Math.sin(a) * rr, vx: Math.cos(a) * R(0, 2), vy: 6 + h * 14, vz: Math.sin(a) * R(0, 2), life: R(0.8, 1.4), s0: R(2, 3.5), s1: R(4, 6), c0: '#fff0b0', c1: '#ff4a08', drag: 0.8 });
      this.alpha.add({ x: x + Math.cos(a) * rr, y: y + 2, z: z + Math.sin(a) * rr, vx: Math.cos(a) * R(0, 1.5), vy: 4 + h * 10, vz: Math.sin(a) * R(0, 1.5), life: R(3, 5), s0: R(2.5, 4), s1: R(7, 11), c0: '#6a5a52', c1: '#b8aca4', a: R(0.4, 0.7), drag: 0.5 });
    }
    for (let i = 0; i < n; i++) { const a = R(0, 6.283), s = R(8, 18); this.alpha.add({ x, y: y + 20, z, vx: Math.cos(a) * s, vy: R(-1, 2), vz: Math.sin(a) * s, life: R(3, 5), s0: R(4, 6), s1: R(9, 13), c0: '#8a7a70', c1: '#cfc4bb', a: R(0.35, 0.6), drag: 1.4 }); }
    this.debris(x, y, z, 50);
  }
  /* nuke warheads on the ground: a striped canister, a strobing beacon and a red danger zone that closes in */
  syncNukes(W, hoverY, t) {
    const seen = new Set();
    for (const n of W.nukes) {
      seen.add(n.id);
      let v = this.nukeViews.get(n.id);
      if (!v) {
        const g = new THREE.Group(); g.position.set(n.x, n.y, n.z);
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 1.3, 16), new THREE.MeshStandardMaterial({ color: '#3e4a2a', metalness: 0.6, roughness: 0.45 }));
        body.position.y = 0.75; g.add(body);
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.57, 0.57, 0.3, 16), new THREE.MeshStandardMaterial({ color: '#f2c21a', metalness: 0.3, roughness: 0.5 }));
        band.position.y = 0.9; g.add(band);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), body.material); cap.position.y = 1.4; g.add(cap);
        const beaconM = new THREE.MeshBasicMaterial({ color: '#ff2a10' });
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), beaconM); beacon.position.y = 1.95; g.add(beacon);
        const zoneM = new THREE.MeshBasicMaterial({ color: '#ff2a10', transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide });
        const zone = new THREE.Mesh(new THREE.CircleGeometry(n.w.splash, 64), zoneM); zone.rotation.x = -Math.PI / 2; zone.position.y = 0.06; g.add(zone);
        const edgeM = new THREE.MeshBasicMaterial({ color: '#ff3a10', transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide });
        const edge = new THREE.Mesh(new THREE.RingGeometry(n.w.splash - 0.5, n.w.splash, 96), edgeM); edge.rotation.x = -Math.PI / 2; edge.position.y = 0.08; g.add(edge);
        const fuse = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 96), new THREE.MeshBasicMaterial({ color: '#ffe040', transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide })); fuse.rotation.x = -Math.PI / 2; fuse.position.y = 0.1; g.add(fuse);
        this.scene.add(g); v = { g, beaconM, zoneM, edgeM, fuse }; this.nukeViews.set(n.id, v);
      }
      const k = Math.max(0, n.t / n.w.fuse), fast = n.t < 1 ? 14 : 6;
      const on = Math.sin(t * fast) > 0;
      v.beaconM.color.set(on ? '#ff3010' : '#401008');
      v.zoneM.opacity = 0.1 + (on ? 0.08 : 0);
      v.edgeM.opacity = 0.5 + (on ? 0.4 : 0);
      v.fuse.scale.setScalar(Math.max(0.5, n.w.splash * k));
    }
    for (const [id, v] of this.nukeViews) if (!seen.has(id)) { this.scene.remove(v.g); this.nukeViews.delete(id); }
  }

  update(dt) {
    this.add.update(dt); this.alpha.update(dt);
    this.temps = this.temps.filter(q => { q.t += dt; const t = Math.min(1, q.t / q.life); q.fn(q.mesh, t); if (t >= 1) { this.scene.remove(q.mesh); q.mesh.material.dispose(); return false; } return true; });
    for (const k of this.rings) if (k.t < k.life) {
      k.t += dt; const t = Math.min(1, k.t / k.life);
      k.m.scale.setScalar(0.2 + k.r * (1 - (1 - t) * (1 - t)));
      k.m.material.opacity = (1 - t) * 0.9;
      if (t >= 1) k.m.visible = false;
    }
    for (const f of this.flashes) if (f.t > 0) { f.t -= dt; f.l.intensity = Math.max(0, Math.min(1, f.t / 0.22)) * f.p; if (f.t <= 0) f.l.intensity = 0; }
    this.arcs = this.arcs.filter(a => { a.t -= dt; a.line.material.opacity = a.t / 0.18; if (a.t <= 0) { this.scene.remove(a.line); a.line.geometry.dispose(); return false; } return true; });
  }
}

/* pickup capsules: Road Fury's painted capsule as a billboard + a light column */
const capTex = {};
export function capsuleTexture(id) {
  if (capTex[id]) return capTex[id];
  const c = RR.paintCapsule(id, 96, 0.08);
  if (id === 'rocket' || id === 'flame' || id === 'nuke') drawGlyph(c, id);
  if (id === 'blades') { // three curved blades round a hub
    const x = c.getContext('2d'), cx = c.width / 2, cy = c.height / 2, s = c.width * 0.26;
    x.lineJoin = 'round';
    for (let i = 0; i < 3; i++) {
      const a = i / 3 * 6.283 - 1.2; x.save(); x.translate(cx, cy); x.rotate(a);
      x.beginPath(); x.moveTo(s * 0.25, -s * 0.12); x.quadraticCurveTo(s * 0.9, -s * 0.35, s * 1.15, s * 0.15); x.quadraticCurveTo(s * 0.7, s * 0.05, s * 0.25, s * 0.14); x.closePath();
      x.fillStyle = '#ffffff'; x.strokeStyle = '#1a2a3a'; x.lineWidth = 3; x.stroke(); x.fill(); x.restore();
    }
    x.fillStyle = '#35d6ff'; x.strokeStyle = '#1a2a3a'; x.lineWidth = 3; x.beginPath(); x.arc(cx, cy, s * 0.3, 0, 7); x.fill(); x.stroke();
  }
  if (id === 'mine') { // the arena-only MINES symbol (Road Fury's glyph set has none)
    const x = c.getContext('2d'), cx = c.width / 2, cy = c.height / 2, s = c.width * 0.22;
    x.fillStyle = '#fff'; x.strokeStyle = '#5a1a08'; x.lineWidth = 3;
    x.beginPath(); x.arc(cx, cy, s * 0.7, 0, 7); x.fill(); x.stroke();
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; x.beginPath(); x.moveTo(cx + Math.cos(a) * s * 0.7, cy + Math.sin(a) * s * 0.7); x.lineTo(cx + Math.cos(a) * s * 1.1, cy + Math.sin(a) * s * 1.1); x.lineWidth = 5; x.strokeStyle = '#5a1a08'; x.stroke(); x.lineWidth = 2.5; x.strokeStyle = '#fff'; x.stroke(); }
    x.fillStyle = '#ff3a10'; x.beginPath(); x.arc(cx, cy, s * 0.25, 0, 7); x.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return (capTex[id] = { tex: t, canvas: c });
}
export class PickupViews {
  constructor(scene, W) {
    this.items = W.pickups.map(p => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: null, transparent: true }));
      sp.scale.set(1.25, 1.62, 1); sp.position.set(p.x, p.y + 1.7, p.z); scene.add(sp);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.1, 5, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#ff8a1f', transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      beam.position.set(p.x, p.y + 2.5, p.z); scene.add(beam);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSprite(), color: '#ff8a1f', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.7 }));
      halo.scale.set(3.4, 3.4, 1); halo.position.copy(sp.position); scene.add(halo);
      return { p, sp, beam, halo, item: undefined };
    });
  }
  update(t) {
    for (const v of this.items) {
      if (v.item !== v.p.item) {
        v.item = v.p.item;
        if (v.item) { const ct = capsuleTexture(v.item); v.sp.material.map = ct.tex; v.sp.material.needsUpdate = true; const c = RR.Registry.get('capsule', v.item).color; v.beam.material.color.set(c); v.halo.material.color.set(c); }
      }
      const on = !!v.item;
      v.sp.visible = v.halo.visible = on; v.beam.material.opacity = on ? 0.09 : 0.02;
      v.sp.position.y = v.halo.position.y = v.p.y + 1.8 + Math.sin(t * 2.6 + v.p.i) * 0.25;
    }
  }
}

/* arena-only capsule symbols (Road Fury's glyph set has none for these) */
function drawGlyph(c, id) {
  const x = c.getContext('2d'), cx = c.width / 2, cy = c.height / 2, s = c.width * 0.24;
  x.save(); x.translate(cx, cy); x.lineJoin = 'round'; x.lineWidth = 3; x.strokeStyle = '#2a0e04';
  if (id === 'rocket') {
    x.rotate(-0.6);
    x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(0, -s * 1.05); x.quadraticCurveTo(s * 0.38, -s * 0.5, s * 0.3, s * 0.5); x.lineTo(-s * 0.3, s * 0.5); x.quadraticCurveTo(-s * 0.38, -s * 0.5, 0, -s * 1.05); x.fill(); x.stroke();
    x.fillStyle = '#ff3a10'; for (const k of [-1, 1]) { x.beginPath(); x.moveTo(k * s * 0.3, s * 0.15); x.lineTo(k * s * 0.62, s * 0.72); x.lineTo(k * s * 0.3, s * 0.55); x.closePath(); x.fill(); x.stroke(); }
    x.fillStyle = '#ffd040'; x.beginPath(); x.moveTo(-s * 0.2, s * 0.55); x.lineTo(0, s * 1.05); x.lineTo(s * 0.2, s * 0.55); x.fill();
  } else if (id === 'flame') {
    x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(0, -s); x.bezierCurveTo(s * 0.9, -s * 0.2, s * 0.8, s * 0.9, 0, s * 0.95); x.bezierCurveTo(-s * 0.8, s * 0.9, -s * 0.9, 0, -s * 0.3, -s * 0.4); x.quadraticCurveTo(-s * 0.1, -s * 0.1, 0, -s); x.fill(); x.stroke();
    x.fillStyle = '#ffd040'; x.beginPath(); x.moveTo(0, -s * 0.2); x.bezierCurveTo(s * 0.5, s * 0.2, s * 0.4, s * 0.8, 0, s * 0.8); x.bezierCurveTo(-s * 0.4, s * 0.8, -s * 0.45, s * 0.3, 0, -s * 0.2); x.fill();
  } else if (id === 'nuke') { // the trefoil
    x.fillStyle = '#ffe14a'; x.beginPath(); x.arc(0, 0, s * 1.02, 0, 7); x.fill(); x.stroke();
    x.fillStyle = '#1a1a10';
    for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * 2.094; x.beginPath(); x.moveTo(Math.cos(a - 0.52) * s * 0.28, Math.sin(a - 0.52) * s * 0.28); x.arc(0, 0, s * 0.9, a - 0.52, a + 0.52); x.arc(0, 0, s * 0.28, a + 0.52, a - 0.52, true); x.fill(); }
    x.beginPath(); x.arc(0, 0, s * 0.17, 0, 7); x.fill();
  }
  x.restore();
}
