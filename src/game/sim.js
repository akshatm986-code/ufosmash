/* UFO SMASH simulation. PURE game logic: no Three.js, no DOM, no audio. It runs the same in the
   browser, in Node tests and (later) on a multiplayer server.

   world.step(dt, cmds) advances everything; cmds is { [ufoId]: { throttle, turn, fire, boost } }
   (throttle/turn -1..1). Controllers (keyboard/touch, AI, future network) only produce cmds.
   Everything the renderer / audio / HUD need to react to is pushed to world.events and drained
   by the caller each frame.

   Conventions: x/z plane, forward = (sin yaw, cos yaw), right = (-cos yaw, sin yaw);
   a positive turn (right) DEcreases yaw. */
import { weapon, CANNON, rollPickup, isWeapon } from '../data/arsenal.js';
import { physicsOf } from '../data/roster.js';
import { groundAt } from '../data/arena_canyon.js';

const GRAV = 32, STEP_UP = 0.75; // m/s^2 while airborne; the highest lip a saucer can hop onto

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const fwdOf = yaw => [Math.sin(yaw), Math.cos(yaw)];

/* small seeded RNG (deterministic tests / future lockstep) */
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

export class World {
  constructor(arena, opts = {}) {
    this.arena = arena;
    this.rand = rng(opts.seed || 12345);
    this.time = 0;
    this.ufos = [];
    this.shots = [];
    this.mines = []; this.nukes = [];
    this.events = [];
    this.nextId = 1;
    this.ground = (x, z) => groundAt(arena, x, z);
    this.pickups = arena.pads.map((p, i) => ({ i, x: p.x, z: p.z, y: this.ground(p.x, p.z), item: rollPickup(this.rand), t: 0 }));
    this.cfg = Object.assign({ respawn: 3, invuln: 2, pickupRespawn: 7, maxMines: 6 }, opts.cfg);
  }

  emit(type, data) { this.events.push(Object.assign({ type, t: this.time }, data)); }

  addUfo(def) {
    const ph = physicsOf(def.stats);
    const u = Object.assign({
      id: def.id || 'u' + this.nextId++, name: def.name || 'UFO', rideId: def.rideId, isPlayer: !!def.isPlayer,
      x: 0, z: 0, y: 0, vy: 0, air: false, airT: 0, vx: 0, vz: 0, yaw: 0, turnV: 0, throttleV: 0,
      hp: ph.maxHp, ph, dead: false, respawnT: 0, invulnT: 0,
      shieldT: 0, stunT: 0, overT: 0, frozenT: 0, burnT: 0, burnTick: 0, burnBy: null, boost: 0.5, boostT: 0, boostHeld: false, padCd: 0, zapCd: 0, bladeT: 0, bladeA: 0, bladeHit: {},
      weapon: null, charges: 0, cool: 0, burstQ: [], gunSide: 1,
      kills: 0, deaths: 0, dmgDealt: 0, lastHitBy: null, lastHitT: -99, streak: 0
    }, def.extra || {});
    this.ufos.push(u);
    this.spawn(u, def.spawnIndex);
    return u;
  }
  byId(id) { return this.ufos.find(u => u.id === id); }

  spawn(u, idx) {
    const sp = this.arena.spawns;
    let best = sp[0];
    if (idx !== undefined) best = sp[idx % sp.length];
    else { // the spawn point farthest from every living enemy
      let bd = -1;
      for (const s of sp) {
        let d = 1e9;
        for (const o of this.ufos) if (o !== u && !o.dead) d = Math.min(d, Math.hypot(o.x - s.x, o.z - s.z));
        d += this.rand() * 6;
        if (d > bd) { bd = d; best = s; }
      }
    }
    Object.assign(u, { x: best.x, z: best.z, y: this.ground(best.x, best.z), vy: 0, air: false, yaw: best.yaw, vx: 0, vz: 0, hp: u.ph.maxHp, dead: false, invulnT: this.cfg.invuln,
      shieldT: 0, stunT: 0, overT: 0, frozenT: 0, burnT: 0, burnBy: null, boostT: 0, bladeT: 0, weapon: null, charges: 0, cool: 0.4, burstQ: [], boost: Math.max(u.boost, 0.5) });
    this.emit('spawn', { u });
  }

  step(dt, cmds) {
    this.time += dt;
    for (const u of this.ufos) this.stepUfo(u, dt, (cmds && cmds[u.id]) || {});
    this.collideUfos();
    this.stepBlades(dt);
    for (const u of this.ufos) if (!u.dead) { this.collideTerrain(u); this.collideStatic(u); } // a shove must not push anyone into a wall
    this.stepShots(dt);
    this.stepMines(dt);
    this.stepNukes(dt);
    this.stepPickups(dt);
  }

  /* ---------------- movement ---------------- */
  stepUfo(u, dt, c) {
    if (u.dead) {
      u.respawnT -= dt;
      if (u.respawnT <= 0) this.spawn(u);
      return;
    }
    const ph = u.ph;
    for (const k of ['invulnT', 'shieldT', 'stunT', 'overT', 'boostT', 'cool', 'padCd', 'zapCd', 'frozenT', 'bladeT']) u[k] = Math.max(0, u[k] - dt);
    // on fire: damage over time (ticks, so the event stream stays small)
    if (u.burnT > 0) {
      u.burnT -= dt; u.burnTick -= dt;
      if (u.burnTick <= 0) { u.burnTick = 0.25; this.damage(u, u.burnDps * 0.25, u.burnBy, 'burn', 0, 0, { dot: true }); if (u.dead) return; }
    }
    const frozen = u.frozenT > 0;
    const stun = u.stunT > 0 || frozen;
    let throttle = clamp(c.throttle || 0, -1, 1), turn = clamp(c.turn || 0, -1, 1);
    if (stun) { throttle *= 0.35; turn *= 0.6; }
    if (frozen) { throttle = 0; turn = 0; c = { }; } // a block of ice: no thrust, no steering, no guns; it slides
    // smoothed steering: responsive, not twitchy
    u.turnV += (turn - u.turnV) * Math.min(1, dt * 12);
    u.throttleV = throttle;
    const spd = Math.hypot(u.vx, u.vz);
    const turnScale = 1 - 0.25 * clamp(spd / ph.maxSpeed, 0, 1); // a little wider at top speed
    u.yaw -= u.turnV * ph.turnRate * turnScale * dt;
    u.yaw = ((u.yaw % TAU) + TAU) % TAU;
    const [fx, fz] = fwdOf(u.yaw), rx = -fz, rz = fx;
    // thrust (reverse at half power)
    const a = ph.accel * (throttle >= 0 ? throttle : throttle * 0.55) * (u.boostT > 0 ? 1.4 : 1) * (u.air ? 0.35 : 1);
    u.vx += fx * a * dt; u.vz += fz * a * dt;
    // lateral grip: the saucer slides a little, then bites
    const lat = u.vx * rx + u.vz * rz;
    const g = 1 - Math.exp(-(frozen ? 0.3 : ph.grip) * dt);
    u.vx -= rx * lat * g; u.vz -= rz * lat * g;
    // coast drag, stronger with no throttle
    const drag = Math.exp(-(frozen ? 0.25 : Math.abs(throttle) > 0.05 ? 0.35 : 1.4) * dt);
    u.vx *= drag; u.vz *= drag;
    // speed cap (boost raises it; over the cap we bleed off smoothly so knockback still carries)
    const cap = ph.maxSpeed * (u.boostT > 0 ? 1.6 : 1) * (stun ? 0.6 : 1);
    const s2 = Math.hypot(u.vx, u.vz);
    if (s2 > cap) { const k = Math.max(cap / s2, Math.exp(-3.5 * dt)); u.vx *= k; u.vz *= k; }
    // boost: edge triggered, costs a third of the meter
    u.boost = Math.min(1, u.boost + ph.boostRegen * dt);
    if (c.boost && !u.boostHeld && !stun && u.boost >= 0.33) {
      u.boost -= 0.33; u.boostT = 0.75;
      u.vx += fx * 13; u.vz += fz * 13;
      this.emit('boost', { u });
    }
    u.boostHeld = !!c.boost;
    // floor boost strips
    for (const p of this.arena.boostPads) {
      const dx = u.x - p.x, dz = u.z - p.z, [px, pz] = fwdOf(p.yaw);
      const along = dx * px + dz * pz, across = dx * -pz + dz * px;
      if (u.padCd <= 0 && !u.air && Math.abs(along) < p.len && Math.abs(across) < p.wid && u.y < this.ground(p.x, p.z) + 0.5) {
        u.padCd = 1; u.boostT = Math.max(u.boostT, 0.9);
        u.vx += px * 16; u.vz += pz * 16;
        this.emit('boostPad', { u, x: p.x, z: p.z });
      }
    }
    this.moveGround(u, dt);
    this.collideTerrain(u);
    this.collideStatic(u);
    // weapons
    this.stepBurst(u, dt);
    if (c.fire && !stun && u.cool <= 0) this.fire(u);
  }

  /* move over the height field: climb ramps, stop at cliff faces (slide along them), fly off edges,
     fall with gravity and land (a hard landing emits 'land') */
  moveGround(u, dt) {
    const ox = u.x, oz = u.z, G = this.ground;
    u.x += u.vx * dt; u.z += u.vz * dt;
    const lip = u.y + STEP_UP;
    if (G(u.x, u.z) > lip) {
      const okX = G(u.x, oz) <= lip, okZ = G(ox, u.z) <= lip;
      const sp = Math.hypot(u.vx, u.vz);
      if (okX && !okZ) { u.z = oz; u.vz *= -0.45; }
      else if (okZ && !okX) { u.x = ox; u.vx *= -0.45; }
      else { u.x = ox; u.z = oz; u.vx *= -0.45; u.vz *= -0.45; }
      if (sp > 6) this.emit('wall', { u, force: sp * 0.6, x: u.x, z: u.z, y: u.y, kind: 'cliff', sound: 'bump' });
    }
    const g = this.groundUnder(u.x, u.z, u.ph.radius * 0.85, lip);
    if (u.air) {
      u.vy -= GRAV * dt; u.y += u.vy * dt; u.airT += dt;
      if (u.y <= g) {
        if (u.vy < -9) this.emit('land', { u, force: -u.vy, x: u.x, z: u.z, y: g });
        u.y = g; u.vy = 0; u.air = false; u.airT = 0;
      }
    } else if (g < u.y - 0.35) { u.air = true; u.vy = 0.8; u.airT = 0; } // off the edge: a small float, then drop
    else u.y = g;
  }

  /* the saucer is a disc, not a point: push it off any platform side / ramp side that rises above what it can
     step onto. Each raised area is a rectangle (ramps are rotated); the contact is the closest point on it,
     and the height THERE decides (so the low end of a ramp, or a ramp meeting its mesa, never blocks). */
  collideTerrain(u) {
    const A = this.arena, r = u.ph.radius * 0.92, lip = u.y + STEP_UP;
    for (let pass = 0; pass < 2; pass++) {
      for (const p of A.platforms) {
        if (p.h <= lip) continue;
        const qx = clamp(u.x, p.x0, p.x1), qz = clamp(u.z, p.z0, p.z1);
        this.terrainPush(u, qx, qz, r, lip, p.h);
      }
      for (const rp of A.ramps) {
        if (Math.max(rp.h0, rp.h1) <= lip) continue;
        const fx = Math.sin(rp.yaw), fz = Math.cos(rp.yaw), dx = u.x - rp.cx, dz = u.z - rp.cz;
        const al = clamp(dx * fx + dz * fz, -rp.len, rp.len), ac = clamp(-dx * fz + dz * fx, -rp.wid, rp.wid);
        this.terrainPush(u, rp.cx + fx * al - fz * ac, rp.cz + fz * al + fx * ac, r, lip, rp.h0 + (rp.h1 - rp.h0) * (al + rp.len) / (2 * rp.len));
      }
    }
  }
  terrainPush(u, qx, qz, r, lip, h) {
    const dx = u.x - qx, dz = u.z - qz, d = Math.hypot(dx, dz);
    if (d >= r || d < 1e-6) return;            // clear, or centre inside (moveGround already reverts that)
    if (h <= lip) return;                       // the face is low enough there to ride over (height computed, not looked up: edges are exact)
    const nx = dx / d, nz = dz / d, pen = r - d;
    u.x += nx * pen; u.z += nz * pen;
    const vn = u.vx * nx + u.vz * nz;
    if (vn < 0) {
      u.vx -= nx * vn * 1.45; u.vz -= nz * vn * 1.45; // slide along, small bounce
      if (-vn > 6) this.emit('wall', { u, force: -vn, x: qx, z: qz, y: u.y, kind: 'cliff', sound: 'bump' });
    }
  }

  /* ride height: the highest steppable ground under the disc (so a saucer brushing a low ramp side rides up
     onto it instead of sinking into it) */
  groundUnder(x, z, r, lip) {
    let g = this.ground(x, z);
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, h = this.ground(x + Math.sin(a) * r, z + Math.cos(a) * r); if (h > g && h <= lip + 0.05) g = h; }
    return g;
  }

  /* push a circle out of the arena solids; returns the hit normal impulse */
  collideStatic(u) {
    const A = this.arena, r = u.ph.radius;
    // response per SURFACE (arena.surfaces: restitution, scrape slide, electrified zap)
    const bounce = (nx, nz, pen, kind) => {
      const S = (A.surfaces && A.surfaces[kind]) || { rest: 0.55, slide: 0.9 };
      u.x += nx * pen; u.z += nz * pen;
      const vn = u.vx * nx + u.vz * nz;
      if (vn < 0) {
        const tx = u.vx - nx * vn, tz = u.vz - nz * vn; // tangential part
        u.vx = tx * S.slide - nx * vn * S.rest; u.vz = tz * S.slide - nz * vn * S.rest;
        if (S.knock) { u.vx += nx * S.knock; u.vz += nz * S.knock; }
        if (S.zap && u.zapCd <= 0) { u.zapCd = 0.6; this.damage(u, S.zap, null, 'zap', 0, 0, { stun: 0.4 }); }
        if (-vn > 6 || S.zap) this.emit('wall', { u, force: -vn, x: u.x - nx * r, z: u.z - nz * r, kind, sound: S.sound });
      }
    };
    // octagon boundary
    const walls = [[1, 0, A.HALF], [-1, 0, A.HALF], [0, 1, A.HALF], [0, -1, A.HALF]];
    const d = A.DIAG / Math.SQRT2, s = Math.SQRT1_2;
    walls.push([s, s, d], [-s, s, d], [s, -s, d], [-s, -s, d]);
    for (const [nx, nz, off] of walls) {
      const dist = u.x * nx + u.z * nz + r - off;
      if (dist > 0) bounce(-nx, -nz, dist, 'wall');
    }
    for (const c of A.circles) {
      const dx = u.x - c.x, dz = u.z - c.z, dd = Math.hypot(dx, dz), m = c.r + r;
      if (dd < m && dd > 1e-6) bounce(dx / dd, dz / dd, m - dd, c.kind);
    }
    for (const b of A.boxes) {
      const hx = b.w / 2, hz = b.d / 2;
      const cx = clamp(u.x, b.x - hx, b.x + hx), cz = clamp(u.z, b.z - hz, b.z + hz);
      const dx = u.x - cx, dz = u.z - cz, dd = Math.hypot(dx, dz);
      if (dd < r) {
        if (dd > 1e-6) bounce(dx / dd, dz / dd, r - dd, b.kind);
        else { // centre inside the box: push out along the shallowest axis
          const ox = hx + r - Math.abs(u.x - b.x), oz = hz + r - Math.abs(u.z - b.z);
          if (ox < oz) bounce(Math.sign(u.x - b.x) || 1, 0, ox, b.kind); else bounce(0, Math.sign(u.z - b.z) || 1, oz, b.kind);
        }
      }
    }
  }
  /* is a point inside a solid (for shots) */
  solidAt(x, z, pad = 0) {
    const A = this.arena;
    if (Math.abs(x) > A.HALF - pad || Math.abs(z) > A.HALF - pad || Math.abs(x) + Math.abs(z) > A.DIAG - pad * 1.4) return 'wall';
    for (const c of A.circles) if (Math.hypot(x - c.x, z - c.z) < c.r + pad) return c.kind;
    for (const b of A.boxes) if (Math.abs(x - b.x) < b.w / 2 + pad && Math.abs(z - b.z) < b.d / 2 + pad) return b.kind;
    return null;
  }

  collideUfos() {
    const L = this.ufos;
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j];
      if (a.dead || b.dead || Math.abs(a.y - b.y) > 1.6) continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), m = a.ph.radius + b.ph.radius;
      if (d >= m || d < 1e-6) continue;
      const nx = dx / d, nz = dz / d, pen = m - d;
      const ia = 1 / a.ph.mass, ib = 1 / b.ph.mass, it = ia + ib;
      a.x -= nx * pen * ia / it; a.z -= nz * pen * ia / it;
      b.x += nx * pen * ib / it; b.z += nz * pen * ib / it;
      const rv = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
      if (rv >= 0) continue;
      const j2 = -(1 + 0.7) * rv / it;
      a.vx -= nx * j2 * ia; a.vz -= nz * j2 * ia;
      b.vx += nx * j2 * ib; b.vz += nz * j2 * ib;
      const force = -rv;
      this.emit('bump', { a, b, force, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });
      // ramming: the faster / boosting saucer deals contact damage
      if (force > 13) {
        const sa = Math.hypot(a.vx, a.vz), sb = Math.hypot(b.vx, b.vz);
        const dmg = (force - 13) * 0.9;
        if (a.boostT > 0 || sa >= sb * 0.75) this.damage(b, dmg * (a.boostT > 0 ? 1.6 : 1), a, 'ram', 0, 0);
        if (b.boostT > 0 || sb >= sa * 0.75) this.damage(a, dmg * (b.boostT > 0 ? 1.6 : 1), b, 'ram', 0, 0);
      }
    }
  }

  /* ---------------- combat ---------------- */
  /* aim assist: best enemy inside a forward cone (Smash-style forgiveness), with lead */
  aimTarget(u, cone, range, speed) {
    const [fx, fz] = fwdOf(u.yaw);
    let best = null, bs = 1e9;
    for (const o of this.ufos) {
      if (o === u || o.dead) continue;
      const dx = o.x - u.x, dz = o.z - u.z, d = Math.hypot(dx, dz);
      if (d > range || d < 0.1) continue;
      const ang = Math.acos(clamp((dx * fx + dz * fz) / d, -1, 1));
      if (ang > cone) continue;
      if (this.blocked(u.x, u.z, o.x, o.z, u.y, o.y)) continue;
      const score = ang * 30 + d;
      if (score < bs) { bs = score; best = o; }
    }
    if (!best) return { t: null, dir: Math.atan2(fx, fz) };
    const d = Math.hypot(best.x - u.x, best.z - u.z), tt = speed ? d / speed : 0;
    const px = best.x + best.vx * tt * 0.7, pz = best.z + best.vz * tt * 0.7;
    return { t: best, dir: Math.atan2(px - u.x, pz - u.z) };
  }
  blocked(x0, z0, x1, z1, y0 = 0, y1 = y0) {
    const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 1.5);
    for (let i = 1; i < n; i++) {
      const t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      if (this.solidAt(x, z) || this.ground(x, z) > y0 + (y1 - y0) * t + 0.6) return true;
    }
    return false;
  }

  fire(u) {
    const special = u.weapon && u.charges > 0;
    const w = special ? weapon(u.weapon) : CANNON;
    u.cool = w.cool;
    if (special) { u.charges--; if (u.charges <= 0) { const id = u.weapon; u.weapon = null; this.emit('empty', { u, id }); } }
    if (w.kind === 'burst') { for (let i = 1; i < w.burst; i++) u.burstQ.push({ t: i * w.burstGap, w }); }
    this.shoot(u, w);
  }
  stepBurst(u, dt) {
    if (!u.burstQ.length) return;
    for (const b of u.burstQ) b.t -= dt;
    while (u.burstQ.length && u.burstQ[0].t <= 0) this.shoot(u, u.burstQ.shift().w);
  }
  shoot(u, w) {
    const [fx, fz] = fwdOf(u.yaw);
    u.gunSide = -u.gunSide;
    const side = w.splash ? 0 : u.gunSide * 0.7;
    const mx = u.x + fx * 2.0 - fz * side, mz = u.z + fz * 2.0 + fx * side;
    if (w.kind === 'mine') {
      const mx2 = u.x - fx * 2.6, mz2 = u.z - fz * 2.6;
      const mine = { id: this.nextId++, owner: u, x: mx2, z: mz2, y: this.ground(mx2, mz2), arm: w.arm, life: w.life, w };
      this.mines.push(mine);
      const mine0 = this.mines.filter(m => m.owner === u);
      if (mine0.length > this.cfg.maxMines) this.detonate(mine0[0]);
      this.emit('mineDrop', { u, mine });
      return;
    }
    if (w.kind === 'nuke') {
      const nk = { id: this.nextId++, owner: u, x: u.x - fx * 2.4, z: u.z - fz * 2.4, w, t: w.fuse };
      nk.y = this.ground(nk.x, nk.z);
      this.nukes.push(nk);
      this.emit('nukeDrop', { u, nuke: nk, x: nk.x, z: nk.z, y: nk.y });
      return;
    }
    if (w.kind === 'flame') {
      // a cone in front: everyone inside (same level, not behind cover) takes a lick of fire and keeps burning
      this.emit('flame', { u, w, x: mx, z: mz, y: u.y, dir: u.yaw });
      for (const o of this.ufos) {
        if (o === u || o.dead) continue;
        const dx = o.x - u.x, dz = o.z - u.z, d = Math.hypot(dx, dz);
        if (d > w.range + o.ph.radius || Math.abs(o.y - u.y) > 2) continue;
        if (Math.abs(angDiff(Math.atan2(dx, dz), u.yaw)) > w.cone + Math.atan2(o.ph.radius, d)) continue;
        if (this.blocked(u.x, u.z, o.x, o.z, u.y, o.y)) continue;
        this.damage(o, w.dmg, u, w.id, dx / (d || 1) * w.knock, dz / (d || 1) * w.knock, { burn: w.burn, burnDps: w.burnDps });
      }
      return;
    }
    if (w.kind === 'arc') {
      const aim = this.aimTarget(u, 0.6, w.range, 0);
      const t = aim.t;
      const ex = t ? t.x : u.x + fx * w.range * 0.7, ez = t ? t.z : u.z + fz * w.range * 0.7;
      this.emit('arc', { u, w, x0: mx, z0: mz, y0: u.y, x1: ex, z1: ez, y1: t ? t.y : u.y, hit: !!t });
      if (t) { const d = Math.hypot(t.x - u.x, t.z - u.z) || 1; this.damage(t, w.dmg, u, w.id, (t.x - u.x) / d * w.knock, (t.z - u.z) / d * w.knock, { stun: w.stun }); }
      return;
    }
    const homing = w.kind === 'homing';
    const aim = this.aimTarget(u, homing ? 1.1 : 0.32, homing ? w.lock : w.speed * w.life * 0.9, w.speed);
    const dir = aim.dir + (w.spread ? (this.rand() - 0.5) * 2 * w.spread : 0);
    const sx = Math.sin(dir), sz = Math.cos(dir);
    // projectiles inherit a little of the shooter's velocity so they never fall behind at speed
    const inherit = Math.max(0, u.vx * sx + u.vz * sz) * 0.6;
    // aim up / down a level at the locked target
    let vy = 0;
    if (aim.t) { const tt = Math.max(0.05, Math.hypot(aim.t.x - u.x, aim.t.z - u.z) / w.speed); vy = clamp((aim.t.y - u.y) / tt, -12, 12); }
    this.shots.push({
      id: this.nextId++, owner: u, w, x: mx, z: mz, y: u.y, vy, px: mx, pz: mz,
      vx: sx * (w.speed + inherit), vz: sz * (w.speed + inherit), life: w.life,
      target: homing ? aim.t : null, over: u.overT > 0
    });
    this.emit('fire', { u, w, x: mx, z: mz, y: u.y, dir, target: aim.t });
  }

  stepShots(dt) {
    const keep = [];
    for (const s of this.shots) {
      s.life -= dt;
      if (s.w.kind === 'homing' && s.target && !s.target.dead) { // steer toward the lock
        const want = Math.atan2(s.target.x - s.x, s.target.z - s.z), cur = Math.atan2(s.vx, s.vz);
        const sp = Math.hypot(s.vx, s.vz) * (1 + dt * 0.6);
        const nd = cur + clamp(angDiff(want, cur), -s.w.turn * dt, s.w.turn * dt);
        s.vx = Math.sin(nd) * Math.min(sp, 95); s.vz = Math.cos(nd) * Math.min(sp, 95);
        s.vy += clamp((s.target.y - s.y) * 4 - s.vy, -30 * dt, 30 * dt) * 6;
      }
      s.px = s.x; s.pz = s.z;
      // sub-step fast shots so they never tunnel through a saucer
      const dist = Math.hypot(s.vx, s.vz) * dt, n = Math.max(1, Math.ceil(dist / 0.8));
      let dead = false;
      for (let k = 0; k < n && !dead; k++) {
        s.x += s.vx * dt / n; s.z += s.vz * dt / n; s.y += s.vy * dt / n;
        for (const o of this.ufos) {
          if (o === s.owner || o.dead) continue;
          if (Math.hypot(o.x - s.x, o.z - s.z) < o.ph.radius + s.w.radius && Math.abs(o.y - s.y) < 1.7) {
            const sp = Math.hypot(s.vx, s.vz) || 1;
            this.damage(o, s.w.dmg * (s.over ? 1.35 : 1), s.owner, s.w.id, s.vx / sp * s.w.knock, s.vz / sp * s.w.knock, { x: s.x, z: s.z, freeze: s.w.freeze });
            if (s.w.splash) this.explode(s.x, s.z, s.w, s.owner, o, s.y);
            else this.emit('impact', { x: s.x, z: s.z, y: s.y, w: s.w, target: o });
            dead = true; break;
          }
        }
        if (!dead && (this.solidAt(s.x, s.z) || this.ground(s.x, s.z) > s.y + 0.5)) {
          if (s.w.splash) this.explode(s.x, s.z, s.w, s.owner, null, s.y);
          else this.emit('impact', { x: s.x, z: s.z, y: s.y, w: s.w, solid: true });
          dead = true;
        }
      }
      if (!dead && s.life <= 0) { if (s.w.splash) this.explode(s.x, s.z, s.w, s.owner, null, s.y); else this.emit('fizzle', { x: s.x, z: s.z, y: s.y, w: s.w }); dead = true; }
      if (!dead) keep.push(s);
    }
    this.shots = keep;
  }

  /* splash damage with linear falloff (the direct-hit target already took full damage) */
  explode(x, z, w, owner, direct, y = this.ground(x, z)) {
    this.emit('explode', { x, z, y, w, r: w.splash });
    for (const o of this.ufos) {
      if (o.dead || o === direct || o === owner) continue;
      const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz, (o.y - y) * 1.5);
      if (d > w.splash + o.ph.radius) continue;
      const f = clamp(1 - d / (w.splash + o.ph.radius), 0.2, 1), nd = d || 1;
      this.damage(o, w.dmg * 0.6 * f, owner, w.id, dx / nd * w.knock * f, dz / nd * w.knock * f, { freeze: w.freeze });
    }
    // the shooter still gets shoved (rocket-jump style) but takes no damage
    if (owner && !owner.dead) {
      const dx = owner.x - x, dz = owner.z - z, d = Math.hypot(dx, dz);
      if (d < w.splash) { const f = (1 - d / w.splash) * 0.5, nd = d || 1; owner.vx += dx / nd * w.knock * f / owner.ph.mass; owner.vz += dz / nd * w.knock * f / owner.ph.mass; }
    }
  }

  stepMines(dt) {
    const keep = [];
    for (const m of this.mines) {
      m.arm -= dt; m.life -= dt;
      let boom = m.life <= 0;
      if (m.arm <= 0) for (const o of this.ufos) {
        if (o === m.owner || o.dead) continue;
        if (Math.hypot(o.x - m.x, o.z - m.z) < m.w.trigger && Math.abs(o.y - m.y) < 1.5) { boom = true; break; }
      }
      // shots detonate mines
      if (!boom) for (const s of this.shots) if (s.owner !== m.owner && Math.hypot(s.x - m.x, s.z - m.z) < 1.2) { boom = true; s.life = 0; break; }
      if (boom) { m.dead = true; this.explodeMine(m); } else keep.push(m);
    }
    this.mines = keep.filter(m => !m.dead);
  }
  /* a nuke: fused, then a huge blast. Line-of-sight cover (containers, tanks, rocks, the pylon, a mesa
     wall) shelters you completely; nobody is immune, not even whoever dropped it */
  stepNukes(dt) {
    for (const n of this.nukes) {
      const prev = n.t; n.t -= dt;
      if (Math.ceil(prev) !== Math.ceil(n.t) && n.t > 0) this.emit('nukeTick', { nuke: n, x: n.x, z: n.z, y: n.y, left: Math.ceil(n.t) });
      if (n.t > 0) continue;
      n.dead = true;
      const w = n.w;
      this.emit('nuke', { nuke: n, x: n.x, z: n.z, y: n.y, r: w.splash, w });
      for (const o of this.ufos) {
        if (o.dead) continue;
        const dx = o.x - n.x, dz = o.z - n.z, d = Math.hypot(dx, dz, (o.y - n.y) * 1.2);
        if (d > w.splash) continue;
        const nd = d || 1, f = clamp(1 - d / w.splash, 0, 1);
        if (this.blocked(n.x, n.z, o.x, o.z, n.y + 0.5, o.y)) { this.emit('sheltered', { t: o, x: o.x, z: o.z, y: o.y }); continue; }
        this.damage(o, w.dmg * (0.55 + 0.45 * f), n.owner === o ? null : n.owner, 'nuke', dx / nd * w.knock * (0.4 + f), dz / nd * w.knock * (0.4 + f));
      }
      for (const m of this.mines) if (Math.hypot(m.x - n.x, m.z - n.z) < w.splash) m.life = Math.min(m.life, 0.2 + this.rand() * 0.5);
    }
    this.nukes = this.nukes.filter(n => !n.dead);
  }
  detonate(m) { if (!m.dead) { m.dead = true; this.explodeMine(m); } }
  explodeMine(m) { this.explode(m.x, m.z, Object.assign({}, m.w, { dmg: m.w.dmg / 0.6 }), m.owner, null, m.y); }

  /* orbit blades: three swords on a ring round the saucer. Anything whose hull reaches the ring is cut
     (a short per-target cooldown so a pass hits ~3 times a second) and thrown outward; enemy shots that
     cross the ring are sliced down. */
  stepBlades(dt) {
    const w = weapon('blades');
    for (const u of this.ufos) {
      if (u.dead || !(u.bladeT > 0)) continue;
      u.bladeA = (u.bladeA + w.spin * dt) % TAU;
      for (const o of this.ufos) {
        if (o === u || o.dead || Math.abs(o.y - u.y) > 2) continue;
        const dx = o.x - u.x, dz = o.z - u.z, d = Math.hypot(dx, dz);
        if (d > w.radius + o.ph.radius * 0.8) continue;
        if (this.time < (u.bladeHit[o.id] || 0)) continue;
        u.bladeHit[o.id] = this.time + w.hitCd;
        const nx = dx / (d || 1), nz = dz / (d || 1);
        this.emit('bladeHit', { u, t: o, x: u.x + nx * Math.min(d, w.radius), z: u.z + nz * Math.min(d, w.radius), y: o.y });
        this.damage(o, w.dmg, u, 'blades', nx * w.knock, nz * w.knock, { x: u.x + nx * w.radius, z: u.z + nz * w.radius });
      }
      const before = this.shots.length;
      this.shots = this.shots.filter(s => {
        if (s.owner === u || Math.abs(s.y - u.y) > 2) return true;
        const d = Math.hypot(s.x - u.x, s.z - u.z);
        if (d > w.radius + 0.4 || d < w.radius - 1.6) return true;
        this.emit('bladeBlock', { u, x: s.x, z: s.z, y: s.y, w: s.w });
        return false;
      });
      void before;
    }
  }

  /* the single damage entry point */
  damage(t, dmg, src, wid, kx, kz, o = {}) {
    if (t.dead || t.invulnT > 0) return 0;
    const knockMul = 1 / t.ph.mass;
    if (t.shieldT > 0) {
      t.vx += kx * 0.3 * knockMul; t.vz += kz * 0.3 * knockMul;
      this.emit('shielded', { t, src, x: o.x !== undefined ? o.x : t.x, z: o.z !== undefined ? o.z : t.z });
      return 0;
    }
    const out = dmg * (src && src.ph ? src.ph.dmgMul : 1) * (src && src.overT > 0 && wid !== 'ram' ? 1.35 : 1) * t.ph.armorMul;
    t.hp -= out;
    t.vx += kx * knockMul; t.vz += kz * knockMul;
    if (o.stun) { t.stunT = Math.max(t.stunT, o.stun); this.emit('stun', { t, dur: o.stun }); }
    if (o.freeze) { if (t.frozenT <= 0) this.emit('freeze', { t, x: t.x, z: t.z, y: t.y }); t.frozenT = Math.max(t.frozenT, o.freeze); t.burnT = 0; }
    if (o.burn && t.frozenT <= 0) { if (t.burnT <= 0) this.emit('ignite', { t, x: t.x, z: t.z, y: t.y }); t.burnT = Math.max(t.burnT, o.burn); t.burnDps = o.burnDps; t.burnBy = src; }
    if (src && src !== t) { t.lastHitBy = src; t.lastHitT = this.time; src.dmgDealt += out; }
    this.emit('hit', { t, src, dmg: out, wid, dot: !!o.dot, x: o.x !== undefined ? o.x : t.x, z: o.z !== undefined ? o.z : t.z, y: t.y });
    if (t.hp <= 0) this.kill(t, src, wid);
    return out;
  }

  kill(t, src, wid) {
    t.hp = 0; t.dead = true; t.respawnT = this.cfg.respawn; t.deaths++; t.streak = 0;
    let killer = src && src !== t ? src : (t.lastHitBy && this.time - t.lastHitT < 6 ? t.lastHitBy : null);
    if (killer) { killer.kills++; killer.streak++; }
    // the wreck scatters its mines
    for (const m of this.mines) if (m.owner === t) m.life = Math.min(m.life, 0.4 + this.rand());
    this.emit('kill', { victim: t, killer, wid, x: t.x, z: t.z, y: t.y });
  }

  /* ---------------- pickups ---------------- */
  stepPickups(dt) {
    for (const p of this.pickups) {
      if (!p.item) { p.t -= dt; if (p.t <= 0) { p.item = rollPickup(this.rand); this.emit('pickupSpawn', { p }); } continue; }
      for (const u of this.ufos) {
        if (u.dead || Math.hypot(u.x - p.x, u.z - p.z) > 2.6 || Math.abs(u.y - p.y) > 1.6) continue;
        if (this.applyPickup(u, p.item)) { this.emit('pickup', { u, id: p.item, x: p.x, z: p.z }); p.item = null; p.t = this.cfg.pickupRespawn; }
        break;
      }
    }
  }
  applyPickup(u, id) {
    const w = weapon(id);
    if (isWeapon(id)) {
      if (u.weapon === id) u.charges = Math.min(u.charges + w.charges, w.charges * 2);
      else { u.weapon = id; u.charges = w.charges; }
      return true;
    }
    switch (w.kind) {
      case 'shield': u.shieldT = w.dur; break;
      case 'blades': u.bladeT = w.dur; u.bladeHit = {}; break;
      case 'repair': u.hp = Math.min(u.ph.maxHp, u.hp + u.ph.maxHp * w.pct); break;
      case 'nitro': u.boost = 1; break;
      case 'overcharge': u.overT = w.dur; break;
      case 'emp':
        this.emit('emp', { u, x: u.x, z: u.z, y: u.y, r: w.radius });
        for (const o of this.ufos) {
          if (o === u || o.dead) continue;
          const dx = o.x - u.x, dz = o.z - u.z, d = Math.hypot(dx, dz, o.y - u.y);
          if (d < w.radius) this.damage(o, w.dmg, u, 'emp', dx / (d || 1) * w.knock, dz / (d || 1) * w.knock, { stun: w.stun });
        }
        break;
    }
    return true;
  }

  /* standings: kills desc, deaths asc, damage desc */
  standings() {
    return this.ufos.slice().sort((a, b) => b.kills - a.kills || a.deaths - b.deaths || b.dmgDealt - a.dmgDealt);
  }
}
