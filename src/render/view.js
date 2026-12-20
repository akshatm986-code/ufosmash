/* The 3D view: renderer + quality tier, bloom, the arena scene, UFO meshes synced to the sim,
   the chase camera, effects from sim events, and the garage turntable / menu attract cameras. */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildArena, disposeArena } from './arena.js';
import { groundAt } from '../data/arena_canyon.js';
import { buildUfo, shieldMaterial, setUfoEnv, bladeRing } from './ufoMesh.js';
import { FX, PickupViews } from './fx.js';
import { fwdOf } from '../game/sim.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerpAng = (a, b, t) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * t; };

export function qualityTier(force) {
  const touch = matchMedia('(pointer: coarse)').matches;
  const tier = force || (touch || Math.min(screen.width, screen.height) < 600 ? 'low' : 'high');
  return tier === 'low'
    ? { tier, pixelRatio: Math.min(devicePixelRatio, 1.5), shadows: false, shadowSize: 1024, bloom: false, aniso: 2, antialias: false }
    : { tier, pixelRatio: Math.min(devicePixelRatio, 1.25), shadows: true, shadowSize: 2048, bloom: true, aniso: 4, antialias: false };
}

export class View {
  constructor(canvas, arena, Q) {
    this.Q = Q; this.arena = arena;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: Q.antialias, powerPreference: 'high-performance' });
    r.setPixelRatio(Q.pixelRatio);
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = Q.shadows; r.shadowMap.type = THREE.PCFShadowMap; r.info.autoReset = false;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.1, 900);
    // image-based reflections (metal paint, chrome, glass, crystals)
    const pm = new THREE.PMREMGenerator(r);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; setUfoEnv(this.scene.environment);
    this.env = buildArena(this.scene, arena, Q);
    this.scene.environmentIntensity = this.env.envI;
    this.fx = new FX(this.scene, Q);
    this.fx.dustColor = this.env.dust;
    if (Q.bloom) {
      this.composer = new EffectComposer(r);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.35, 0.4, 0.92);
      this.composer.addPass(this.bloom);
      this.composer.addPass(new OutputPass());
    }
    this.ufoViews = new Map();
    this.cam = { yaw: 0, shake: 0, pos: new THREE.Vector3(0, 30, -60), look: new THREE.Vector3(), fov: 62, mode: 'chase', orbit: 0 };
    this.time = 0;
    this.showcase = null;
    this.resize();
    addEventListener('resize', () => this.resize());
  }
  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    if (this.composer) { this.composer.setSize(w, h); this.composer.setPixelRatio(this.Q.pixelRatio); }
    this.camera.aspect = w / h;
    // portrait phones: widen the view so the arena still reads
    this.camera.fov = this.cam.fov = w < h ? 78 : 62;
    this.camera.updateProjectionMatrix();
    this.fx.add.mat.uniforms.uScale.value = this.fx.alpha.mat.uniforms.uScale.value = h * 0.6;
  }

  /* ---------- match binding ---------- */
  bindMatch(match) {
    this.clearMatch();
    this.match = match;
    for (const u of match.W.ufos) this.addUfoView(u);
    this.pickups = new PickupViews(this.scene, match.W);
  }
  clearMatch() {
    for (const v of this.ufoViews.values()) this.scene.remove(v.root);
    this.ufoViews.clear();
    if (this.pickups) for (const it of this.pickups.items) this.scene.remove(it.sp, it.beam, it.halo);
    this.pickups = null;
    if (this.match) { this.match.W.shots = []; this.match.W.mines = []; this.fx.syncShots(this.match.W, 0, 0); }
    this.match = null;
  }
  addUfoView(u) {
    const mesh = buildUfo(u.rideId, u.livery || {}, this.Q.tier);
    const tilt = new THREE.Group(); tilt.add(mesh);
    const root = new THREE.Group(); root.add(tilt);
    this.scene.add(root);
    const v = { root, tilt, mesh, u, phase: Math.random() * 6, wasDead: false, smokeT: 0 };
    this.ufoViews.set(u.id, v);
    return v;
  }

  /* ---------- events from the sim -> effects + camera kick ---------- */
  onEvents(events, focus, audio) {
    const Y0 = this.arena.HOVER_Y, near = (x, z, d) => focus && Math.hypot(focus.x - x, focus.z - z) < d;
    for (const e of events) {
      const Y = Y0 + (e.y !== undefined ? e.y : e.u ? e.u.y : e.t ? e.t.y : e.mine ? e.mine.y : 0);
      switch (e.type) {
        case 'fire': {
          const [fx, fz] = fwdOf(e.u.yaw);
          this.fx.add.add({ x: e.x + fx * 0.6, y: Y, z: e.z + fz * 0.6, life: 0.07, s0: e.w.splash ? 2.4 : 1.4, s1: 0.4, c0: '#ffffff', c1: e.w.color });
          audio.at(e.w.sound || 'laser', e.x, e.z, { vol: e.u === focus ? 0.8 : 0.6 });
          if (e.u === focus && e.w.splash) this.kick(0.15);
          break;
        }
        case 'impact': this.fx.sparks(e.x, Y, e.z, 10, e.w.color, 9); if (e.target) audio.at('hitEnergy', e.x, e.z, { vol: 0.8 }); break;
        case 'fizzle': this.fx.sparks(e.x, Y, e.z, 4, e.w.color, 4); break;
        case 'explode':
          if (e.w.freeze) { this.fx.frost(e.x, Y, e.z, e.r); audio.at('emp', e.x, e.z, { vol: 0.9, rate: 1.4 }); }
          else { this.fx.explosion(e.x, Y, e.z, e.r, e.w.color, Y - Y0 + 0.15); audio.at('blast', e.x, e.z, { vol: 1 }); }
          if (near(e.x, e.z, 25)) this.kick(0.5 * (1 - Math.hypot(focus.x - e.x, focus.z - e.z) / 25) + 0.1);
          break;
        case 'hit':
          if (e.dot) { if (e.t === focus) this.hurt = Math.min(1, (this.hurt || 0) + 0.08); break; }
          if (e.wid !== 'zap') this.fx.sparks(e.x, Y, e.z, 8, '#ffcf6a', 8);
          if (e.t === focus) { this.kick(0.22 + Math.min(0.4, e.dmg / 60)); this.hurt = Math.min(1, (this.hurt || 0) + 0.25 + e.dmg / 50); }
          if (e.wid === 'ram') audio.at('crash', e.x, e.z, { vol: 0.7 });
          break;
        case 'bladeHit': this.fx.sparks(e.x, Y, e.z, 14, '#e8f6ff', 11); this.fx.sparks(e.x, Y, e.z, 6, '#35d6ff', 7); audio.at('hitEnergy', e.x, e.z, { vol: 0.9, rate: 1.7 }); if (e.t === focus) this.kick(0.25); break;
        case 'bladeBlock': this.fx.sparks(e.x, Y, e.z, 8, '#e8f6ff', 8); audio.at('hitEnergy', e.x, e.z, { vol: 0.5, rate: 2 }); break;
        case 'shielded': this.fx.sparks(e.x, Y, e.z, 10, '#6ab8ff', 6); { const v = this.ufoViews.get(e.t.id); if (v) v.shieldHit = 1; } audio.at('hitEnergy', e.x, e.z, { vol: 0.5, rate: 1.4 }); break;
        case 'arc':
          this.fx.arc(e.x0, Y0 + e.y0, e.z0, e.x1, Y0 + e.y1, e.z1, e.w.color);
          audio.at('arc', e.x0, e.z0);
          break;
        case 'stun': audio.at('emp', e.t.x, e.t.z, { vol: 0.5 }); break;
        case 'emp': this.fx.ring(e.x, e.z, e.r, '#22f0ff', 0.6, Y - 1); this.fx.ring(e.x, e.z, e.r * 0.6, '#ffffff', 0.4, Y - 1); this.fx.flash(e.x, Y + 1, e.z, '#22f0ff', 120); audio.at('emp', e.x, e.z); break;
        case 'bump':
          this.fx.sparks(e.x, Y - 0.2, e.z, Math.min(30, e.force), '#ffb040', e.force * 0.6);
          audio.at(e.force > 14 ? 'crash' : 'bump', e.x, e.z, { vol: clamp(e.force / 20, 0.3, 1) });
          if (e.a === focus || e.b === focus) this.kick(clamp(e.force / 40, 0.1, 0.5));
          break;
        case 'wall':
          this.fx.sparks(e.x, Y - 0.3, e.z, Math.min(24, e.force * 1.2), e.kind === 'reactor' ? '#ff6a10' : '#ffb040', e.force * 0.5);
          if (e.kind === 'reactor') this.fx.arc(e.x, Y, e.z, e.x * 0.6, 5, e.z * 0.6, '#ff8a3a');
          audio.at(e.sound || 'bump', e.x, e.z, { vol: clamp(e.force / 22, 0.25, 0.9) });
          if (e.u === focus) this.kick(clamp(e.force / 50, 0.05, 0.35));
          break;
        case 'kill':
          this.fx.explosion(e.x, Y, e.z, 5, '#ff5a10', Y - Y0 + 0.15);
          this.fx.debris(e.x, Y, e.z, 26);
          this.fx.smoke(e.x, Y, e.z, 14, 2.2, 0.08, 3.5);
          audio.at('crash', e.x, e.z, { vol: 1 }); audio.at('blast', e.x, e.z, { vol: 0.8, rate: 0.8 });
          if (near(e.x, e.z, 30)) this.kick(0.6);
          break;
        case 'spawn': {
          const v = this.ufoViews.get(e.u.id);
          if (v) { const g = v.mesh.userData.glowM.emissive.getHexString(); this.fx.ring(e.u.x, e.u.z, 5, '#' + g, 0.6, e.u.y + 0.2); this.fx.sparks(e.u.x, e.u.y + 1, e.u.z, 20, '#' + g, 8); }
          if (e.u === focus) audio.play('reboot', { vol: 0.7 });
          break;
        }
        case 'boost': {
          const [fx, fz] = fwdOf(e.u.yaw);
          this.fx.fire(e.u.x - fx * 1.8, Y, e.u.z - fz * 1.8, 14, 1.2, '#ff7a1a');
          audio.at('nitro', e.u.x, e.u.z, { vol: e.u === focus ? 0.8 : 0.5 });
          break;
        }
        case 'boostPad': audio.at('nitro', e.x, e.z, { vol: 0.6, rate: 1.2 }); break;
        case 'pickup': {
          this.fx.sparks(e.x, Y, e.z, 18, RRcol(e.id), 7); this.fx.ring(e.x, e.z, 3, RRcol(e.id), 0.35, Y - Y0 + 0.3);
          const id = e.id, snd = id === 'armor' ? 'armorOn' : id === 'repair' ? 'repair' : id === 'nitro' ? 'nitro' : id === 'overcharge' ? 'overcharge' : 'capsule';
          if (e.u === focus) audio.play(snd, { vol: 0.9 }); else audio.at(snd, e.x, e.z, { vol: 0.5 });
          break;
        }
        case 'land': this.fx.ring(e.x, e.z, 3.5, '#ffffff', 0.35, e.y + 0.15); this.fx.smoke(e.x, e.y + 0.3, e.z, 5, 1.2, 0.55, 1.2); audio.at('bump', e.x, e.z, { vol: Math.min(1, e.force / 16) }); if (e.u === focus) this.kick(Math.min(0.45, e.force / 40)); break;
        case 'flame': { const fv = this.ufoViews.get(e.u.id); if (fv) fv.flameT = 0.14; }
          this.fx.flame(e.x, Y, e.z, e.dir, e.w.range, e.u.vx, e.u.vz); if (Math.random() < 0.35) audio.at('water', e.x, e.z, { vol: e.u === focus ? 0.5 : 0.35, rate: 0.6 }); break;
        case 'ignite': this.fx.fire(e.x, Y, e.z, 14, 1.4, '#ff5a10'); break;
        case 'freeze': this.fx.sparks(e.x, Y, e.z, 16, '#9aeaff', 6); audio.at('hitEnergy', e.x, e.z, { vol: 0.8, rate: 0.6 }); break;
        case 'nukeDrop': audio.at('warn', e.x, e.z, { vol: 1 }); audio.at('lock', e.x, e.z, { vol: 0.8, rate: 0.7 }); break;
        case 'nukeTick': audio.at('beep', e.x, e.z, { vol: 1, rate: e.left <= 1 ? 1.5 : 1.1 }); break;
        case 'nuke':
          this.fx.nuke(e.x, Y, e.z, e.r);
          audio.at('crash', e.x, e.z, { vol: 1, rate: 0.6 }); audio.at('blast', e.x, e.z, { vol: 1, rate: 0.55 }); audio.at('emp', e.x, e.z, { vol: 1, rate: 0.7 });
          if (focus) this.kick(Math.max(0.35, 1.2 * (1 - Math.hypot(focus.x - e.x, focus.z - e.z) / 80)));
          break;
        case 'sheltered': this.fx.sparks(e.x, Y + 0.5, e.z, 6, '#ffffff', 4); break;
        case 'mineDrop': audio.at('beep', e.mine.x, e.mine.z, { vol: 0.5 }); break;
      }
    }
  }
  camBlocked(W, x, z, y) {
    const A = this.arena, H = A.HALF;
    if (Math.abs(x) > H + 4 || Math.abs(z) > H + 4 || Math.abs(x) + Math.abs(z) > A.DIAG + 5.6) return true;
    for (const c of A.circles) if (Math.hypot(x - c.x, z - c.z) < c.r + 0.6 && y < W.ground(c.x, c.z) + c.h + 0.4) return true;
    for (const b of A.boxes) if (Math.abs(x - b.x) < b.w / 2 + 0.6 && Math.abs(z - b.z) < b.d / 2 + 0.6 && y < W.ground(b.x, b.z) + b.h + 0.4) return true;
    return W.ground(x, z) > y - 0.8;
  }
  kick(a) { this.cam.shake = Math.min(1.2, this.cam.shake + a); }

  /* ---------- per frame ---------- */
  frame(dt, focus, opts = {}) {
    this.time += dt;
    const t = this.time, Y = this.arena.HOVER_Y;
    for (const f of this.env.animated) f(t);
    if (this.env.boostTex) this.env.boostTex.offset.y -= dt * 1.6;
    if (this.env.sky) this.env.sky.material.uniforms.uTime.value = t;
    if (shieldMaterial()) shieldMaterial().uniforms.uTime.value = t;
    // smoke vents
    for (const s of this.env.smokeVents) if (Math.random() < dt * s.rate * this.fx.mul) {
      if (s.spore) this.fx.add.add({ x: s.x + (Math.random() - 0.5) * 4, y: s.y, z: s.z + (Math.random() - 0.5) * 4, vx: (Math.random() - 0.5) * 2, vy: 2 + Math.random() * 3, vz: (Math.random() - 0.5) * 2, life: 2.5, s0: 0.5, s1: 0.1, c0: '#ffffff', c1: s.spore, drag: 0.5 });
      else this.fx.smoke(s.x, s.y, s.z, 1, s.far ? 7 : 3.4, s.far ? 0.08 : 0.12, s.far ? 7 : 4);
    }
    for (const p of this.env.pads) p.ringM.color.setRGB(0.3, 0.85, 1).multiplyScalar(0.75 + 0.35 * Math.sin(t * 3 + p.x * 0.1));
    this.fx.ambient(dt, focus ? focus.x : 0, focus ? focus.z : 0);
    if (this.match) {
      const W = this.match.W;
      for (const v of this.ufoViews.values()) this.syncUfo(v, dt, t, Y);
      this.fx.syncShots(W, Y, dt);
      this.fx.syncNukes(W, Y, t);
      if (this.pickups) this.pickups.update(t);
    }
    this.fx.update(dt);
    this.updateCamera(dt, focus, opts);
    this.hurt = Math.max(0, (this.hurt || 0) - dt * 1.6);
    this.renderer.info.reset();
    if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.camera);
    this.adapt(dt);
  }

  /* dynamic resolution: if frames run slow for ~1.5 s, render fewer pixels (then drop bloom); recover when fast */
  adapt(dt) {
    const A = this.ad || (this.ad = { avg: 1 / 60, t: 0, scale: 1 });
    A.avg += (Math.min(dt, 0.1) - A.avg) * 0.05; A.t += dt;
    if (A.t < 1.5) return;
    const base = this.Q.pixelRatio;
    if (A.avg > 1 / 48 && A.scale > 0.55) { A.scale = Math.max(0.55, A.scale - 0.15); A.t = 0; }
    else if (A.avg > 1 / 48 && this.bloom && this.bloom.enabled) { this.bloom.enabled = false; A.t = 0; }
    else if (A.avg < 1 / 58 && A.scale < 1 && A.t > 4) { A.scale = Math.min(1, A.scale + 0.1); A.t = 0; }
    else return;
    const pr = Math.max(0.5, base * A.scale);
    this.renderer.setPixelRatio(pr); if (this.composer) this.composer.setPixelRatio(pr);
  }

  syncUfo(v, dt, t, Y) {
    const u = v.u;
    if (u.dead) { v.root.visible = false; v.wasDead = true; return; }
    v.root.visible = u.invulnT > 0 ? Math.sin(t * 40) > -0.4 : true;
    const uy = u.y + Y;
    v.root.position.set(u.x, uy + (u.air ? 0 : Math.sin(t * 2.2 + v.phase) * 0.12), u.z);
    v.root.rotation.y = u.yaw;
    const sp = Math.hypot(u.vx, u.vz), sf = clamp(sp / u.ph.maxSpeed, 0, 1.5);
    const roll = u.turnV * sf * 0.42, pitch = u.air ? Math.max(-0.35, Math.min(0.35, -u.vy * 0.03)) : -u.throttleV * 0.09 * (1 - sf * 0.5);
    v.tilt.rotation.z += (roll - v.tilt.rotation.z) * Math.min(1, dt * 8);
    v.tilt.rotation.x += (pitch - v.tilt.rotation.x) * Math.min(1, dt * 5);
    // stunned: wobble
    if (u.stunT > 0) { v.tilt.rotation.z += Math.sin(t * 30) * 0.08; if (Math.random() < dt * 20) this.fx.sparks(u.x, uy + 0.5, u.z, 2, '#7ac8ff', 5); }
    // flamethrower: a roaring cone of fire out of the nose while the trigger is held
    v.flameT = Math.max(0, (v.flameT || 0) - dt);
    if (v.flameT > 0 && !v.jet) v.jet = flameJet(u.ph ? 11 : 11);
    if (v.jet) {
      if (!v.jet.parent) v.root.add(v.jet);
      v.jet.visible = v.flameT > 0;
      v.jetK = clamp((v.jetK || 0) + (v.flameT > 0 ? dt * 10 : -dt * 8), 0, 1);
      v.jet.scale.set(0.6 + 0.4 * v.jetK, 1, 0.35 + 0.65 * v.jetK);
      v.jet.material.uniforms.uT.value = t;
    }
    // on fire: flames licking off the hull; frozen: encased in a block of ice
    if (u.burnT > 0 && Math.random() < dt * 30 * this.fx.mul) this.fx.add.add({ x: u.x + (Math.random() - 0.5) * 2.4, y: uy + Math.random() * 0.6, z: u.z + (Math.random() - 0.5) * 2.4, vx: -u.vx * 0.3, vy: 2 + Math.random() * 3, vz: -u.vz * 0.3, life: 0.45, s0: 1.1, s1: 0.2, c0: '#fff0b0', c1: '#ff4a08', drag: 1.5 });
    if (u.frozenT > 0 && !v.ice) {
      const ig = new THREE.IcosahedronGeometry(2.25, 5), ip = ig.attributes.position;
      for (let i = 0; i < ip.count; i++) { const x = ip.getX(i), y = ip.getY(i), z = ip.getZ(i), n = 1 + 0.06 * Math.sin(x * 3.1) * Math.sin(y * 4.3 + z * 2.2) + 0.03 * Math.sin(z * 9 + x * 5); ip.setXYZ(i, x * n, y * n, z * n); }
      ig.computeVertexNormals();
      v.ice = new THREE.Mesh(ig, new THREE.MeshPhysicalMaterial({ color: '#d4f4ff', emissive: '#3aa8d8', emissiveIntensity: 0.18, transparent: true, opacity: 0.55, roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, ior: 1.31, depthWrite: false }));
      v.ice.scale.set(1, 0.62, 1); v.ice.position.y = 0.15; v.root.add(v.ice);
    }
    if (v.ice) { v.ice.visible = u.frozenT > 0; if (v.ice.visible) v.ice.material.opacity = 0.35 + 0.25 * Math.min(1, u.frozenT * 2); }
    if (u.frozenT > 0) { v.tilt.rotation.z *= 0.9; v.tilt.rotation.x *= 0.9; }
    const ud = v.mesh.userData;
    // orbit blades
    if (u.bladeT > 0 && !v.blades) { v.blades = bladeRing(3.2); v.blades.position.y = 0.3; v.root.add(v.blades); }
    if (v.blades) {
      v.blades.visible = u.bladeT > 0 && !u.dead && (u.bladeT > 1.2 || Math.sin(t * 28) > 0);
      if (v.blades.visible) { v.blades.rotation.y = -u.bladeA; v.blades.userData.ring.material.opacity = 0.24 + 0.1 * Math.sin(t * 12); }
    }
    // shield
    ud.shield.visible = u.shieldT > 0 && (u.shieldT > 1 || Math.sin(t * 30) > 0);
    v.shieldHit = Math.max(0, (v.shieldHit || 0) - dt * 3);
    if (shieldMaterial()) shieldMaterial().uniforms.uHit.value = v.shieldHit;
    // glow: overcharge pulses red-hot, boost brightens
    const gi = 2.2 + (u.boostT > 0 ? 2 : 0) + (u.overT > 0 ? 1.5 + Math.sin(t * 14) : 0);
    for (const m of ud.glowMats) m.emissiveIntensity = gi;
    ud.halo.material.opacity = 0.6 + 0.3 * Math.sin(t * 20 + v.phase);
    // thruster wash + boost flame
    const [fx, fz] = fwdOf(u.yaw);
    if (Math.random() < dt * 10 * this.fx.mul) this.fx.add.add({ x: u.x, y: uy - 0.6, z: u.z, vx: (Math.random() - 0.5) * 2, vy: -2.5, vz: (Math.random() - 0.5) * 2, life: 0.35, s0: 0.9, s1: 0.1, c0: '#' + ud.glowM.emissive.getHexString(), a: 0.5 });
    if (u.boostT > 0) for (let i = 0; i < 2; i++) this.fx.add.add({ x: u.x - fx * 1.9, y: uy, z: u.z - fz * 1.9, vx: -fx * 12 + (Math.random() - 0.5) * 2, vy: (Math.random() - 0.5) * 1.5, vz: -fz * 12 + (Math.random() - 0.5) * 2, life: 0.3, s0: 1.3, s1: 0.2, c0: '#fff0c0', c1: '#ff5a10', drag: 3 });
    // damaged: trailing smoke + sparks
    const hpf = u.hp / u.ph.maxHp;
    if (hpf < 0.45) {
      v.smokeT -= dt;
      if (v.smokeT <= 0) { v.smokeT = 0.05 + hpf * 0.2; this.fx.smoke(u.x, uy + 0.6, u.z, 1, 0.9, hpf < 0.2 ? 0.05 : 0.15, 1.4); if (hpf < 0.25 && Math.random() < 0.4) this.fx.sparks(u.x, uy + 0.4, u.z, 3, '#ff8a2a', 6); }
    }
  }

  updateCamera(dt, focus, opts) {
    const C = this.cam, cam = this.camera;
    let pos, look;
    if (opts.mode === 'showcase' && this.showcase) {
      C.orbit += dt * 0.35;
      const s = this.showcase.root.position;
      pos = new THREE.Vector3(s.x + Math.sin(C.orbit) * 6.5, s.y + 2.4, s.z + Math.cos(C.orbit) * 6.5);
      look = new THREE.Vector3(s.x, s.y + 0.4, s.z);
      C.pos.lerp(pos, Math.min(1, dt * 4)); C.look.lerp(look, Math.min(1, dt * 6));
    } else if (opts.mode === 'attract' || !focus) {
      C.orbit += dt * 0.07;
      pos = new THREE.Vector3(Math.sin(C.orbit) * 60, 17 + Math.sin(C.orbit * 2.3) * 4, Math.cos(C.orbit) * 60);
      look = new THREE.Vector3(Math.sin(C.orbit + 0.9) * 8, 4, Math.cos(C.orbit + 0.9) * 8);
      C.pos.lerp(pos, Math.min(1, dt * 2)); C.look.lerp(look, Math.min(1, dt * 2));
    } else {
      // chase: behind and above, following a smoothed heading; pulls back with speed and on boost
      const sp = Math.hypot(focus.vx, focus.vz), sf = clamp(sp / focus.ph.maxSpeed, 0, 1.6);
      C.yaw = lerpAng(C.yaw, focus.yaw, Math.min(1, dt * (focus.dead ? 1 : 4.5)));
      const [fx, fz] = fwdOf(C.yaw);
      let back = 9 + sf * 2.2, up = 5.2 + sf * 0.8;
      const fy = focus.y;
      // keep the camera out of tall things (tanks, container stacks, the pylon, cliffs): slide it in along the
      // same line, so the angle never changes. Low cover (sandbags, barriers) is below the camera: ignored.
      const W = this.match && this.match.W;
      if (W) for (let k = 2; k <= 12; k++) {
        const d = back * k / 12, px = focus.x - fx * d, pz = focus.z - fz * d, py = fy + 1.2 + (up - 1.2) * k / 12;
        if (this.camBlocked(W, px, pz, py)) { const keep = Math.max(3.5, d - 1.2); up *= keep / back; back = keep; break; }
      }
      pos = new THREE.Vector3(focus.x - fx * back, up + fy, focus.z - fz * back);
      look = new THREE.Vector3(focus.x + fx * 6, 1.2 + fy, focus.z + fz * 6);
      C.pos.lerp(pos, Math.min(1, dt * 7)); C.look.lerp(look, Math.min(1, dt * 9));
      const fov = this.cam.fov + (focus.boostT > 0 ? 9 : 0) + sf * 3;
      cam.fov += (fov - cam.fov) * Math.min(1, dt * 5); cam.updateProjectionMatrix();
    }
    C.shake = Math.max(0, C.shake - dt * 2.4);
    const s = C.shake * C.shake * 0.8;
    cam.position.set(C.pos.x + (Math.random() - 0.5) * s, C.pos.y + (Math.random() - 0.5) * s, C.pos.z + (Math.random() - 0.5) * s);
    cam.lookAt(C.look);
  }

  /* swap the arena in place (map picker): tear down the old one, build the new one */
  setArena(arena) {
    if (arena === this.arena) return;
    disposeArena(this.scene, this.env);
    this.arena = arena;
    this.env = buildArena(this.scene, arena, this.Q);
    this.scene.environmentIntensity = this.env.envI;
    this.fx.dustColor = this.env.dust;
    if (this.showcase) { const sc = this.showSpot(); this.showcase.root.position.set(sc.x, sc.y, sc.z); this.aimShowLight(); }
  }
  showSpot() { const sc = this.arena.showcase || { x: -26, z: 0 }; return { x: sc.x, z: sc.z, y: groundAt(this.arena, sc.x, sc.z) + 2.2 }; }
  aimShowLight() { const sc = this.showSpot(); this.showLight.position.set(sc.x - 3, sc.y + 7, sc.z - 6); this.showLight.target.position.set(sc.x, sc.y - 0.2, sc.z); }

  /* ---------- garage turntable ---------- */
  setShowcase(rideId, livery) {
    if (this.showcase) this.scene.remove(this.showcase.root);
    const mesh = buildUfo(rideId, livery, this.Q.tier);
    const root = new THREE.Group(); root.add(mesh);
    const sc = this.showSpot(); root.position.set(sc.x, sc.y, sc.z);
    if (!this.showLight) { this.showLight = new THREE.SpotLight('#fff0e0', 60, 22, 0.6, 0.5, 1.2); this.scene.add(this.showLight, this.showLight.target); }
    this.aimShowLight(); this.showLight.intensity = 60;
    this.showLight.visible = true;
    this.scene.add(root);
    this.showcase = { root, mesh };
  }
  spinShowcase(dt) {
    if (!this.showcase) return;
    this.showcase.root.rotation.y += dt * 0.25;
    this.showcase.root.position.y = this.showSpot().y + Math.sin(this.time * 2) * 0.12;
  }
  clearShowcase() { if (this.showLight) this.showLight.intensity = 0; if (this.showcase) { this.scene.remove(this.showcase.root); this.showcase = null; } }

  /* screen position of a world point (HUD tags) */
  toScreen(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, on: v.z < 1 && v.z > -1 };
  }
}

function RRcol(id) { try { return globalThis.RR.Registry.get('capsule', id).color; } catch (e) { return '#ffffff'; } }

/* the flamethrower jet: an open cone from the nose, a scrolling fire shader (normal blending, so it reads on
   bright ground too), white-hot at the nozzle -> orange -> deep red smoke at the tip */
function flameJet(range) {
  const len = range * 0.95;
  const geo = new THREE.ConeGeometry(1.5, len, 32, 12, true);
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uLen: { value: len } },
    vertexShader: `varying float vT; varying vec2 vA; varying vec3 vN; varying vec3 vV; uniform float uLen;
      void main(){ vT = 0.5 - position.y / uLen; vA = vec2(atan(position.z, position.x), vT);
        vec4 w = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-w.xyz); gl_Position = projectionMatrix*w; }`,
    fragmentShader: `varying float vT; varying vec2 vA; varying vec3 vN; varying vec3 vV; uniform float uT;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      void main(){
        vec2 q = vec2(vA.x*2.5, vT*6. - uT*9.);
        float turb = n(q) * 0.6 + n(q*2.3 + 7.) * 0.4;
        float t = clamp(vT + (turb - 0.5) * 0.25, 0., 1.);
        vec3 c = mix(vec3(1.6,1.5,1.1), vec3(1.5,0.75,0.15), smoothstep(0.0, 0.25, t));
        c = mix(c, vec3(1.2,0.25,0.05), smoothstep(0.25, 0.6, t));
        c = mix(c, vec3(0.25,0.08,0.05), smoothstep(0.65, 1.0, t));
        float rim = pow(abs(dot(vN, vV)), 0.7);
        float a = (1. - smoothstep(0.6, 1.0, t)) * smoothstep(0.0, 0.03, vT) * (0.6 + 0.4*turb) * mix(0.65, 1.0, rim);
        gl_FragColor = vec4(c * 1.4, clamp(a * 1.6, 0., 0.97)); }`
  }));
  m.rotation.x = -Math.PI / 2;          // tip (+y) -> back toward the nose, the wide end flies forward
  m.position.set(0, 0.05, 1.9 + len / 2);
  m.renderOrder = 4;
  // white-hot inner core (additive)
  const core = new THREE.Mesh(new THREE.ConeGeometry(0.55, len * 0.55, 20, 4, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.25, 0.6), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  core.position.y = len * 0.225; m.add(core);
  return m;
}
