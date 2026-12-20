/* Arena bots. Behaviours carried over from Cosmic Detour's rival AI (js/game/ai.js there):
   capsule hunting when unarmed, a favourite target (the player, by aggression), lining up before
   firing, sidestepping when a missile is locked on, nitro on clear runs. New for the arena:
   free 2D steering with whisker obstacle avoidance, range keeping per weapon, retreat to repair.

   aiControl(world, u, brain, dt) -> cmd { throttle, turn, fire, boost } (same shape as player input) */
import { angDiff, fwdOf } from './sim.js';
import { weapon, CANNON } from '../data/arsenal.js';
import { rampEnds } from '../data/arena_canyon.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function makeBrain(skill = 0.6, seed = 1) {
  return { skill, aggro: 0.35 + skill * 0.4, think: 0, target: null, goal: null, mode: 'roam', strafe: seed % 2 ? 1 : -1, strafeT: 0, wander: { x: 0, z: 0 }, aimJitter: 0, stuckT: 0, lastX: 0, lastZ: 0, reverseT: 0 };
}

export function aiControl(W, u, B, dt) {
  const cmd = { throttle: 0, turn: 0, fire: false, boost: false };
  if (u.dead) return cmd;
  B.think -= dt;
  if (B.think <= 0) { B.think = 0.25 + (1 - B.skill) * 0.35 + W.rand() * 0.15; plan(W, u, B); }

  // where to go
  let gx = B.wander.x, gz = B.wander.z, wantFace = null, fireOK = false;
  const t = B.target && !B.target.dead ? B.target : null;
  const w = u.weapon ? weapon(u.weapon) : CANNON;
  if (B.mode === 'fight' && t) {
    const dx = t.x - u.x, dz = t.z - u.z, d = Math.hypot(dx, dz);
    const ideal = u.bladeT > 0.5 ? 0 : w.kind === 'mine' || w.kind === 'nuke' ? 0 : w.kind === 'flame' ? 6 : w.kind === 'arc' ? 14 : w.kind === 'gun' ? 13 : w.splash ? 18 : 15;
    // circle-strafe at the ideal range
    B.strafeT -= dt; if (B.strafeT <= 0) { B.strafeT = 1.5 + W.rand() * 2.5; if (W.rand() < 0.4) B.strafe *= -1; }
    const toward = d > ideal + 4 ? 1 : d < ideal - 4 ? -0.6 : 0;
    const px = -dz / (d || 1), pz = dx / (d || 1);
    gx = u.x + dx / (d || 1) * toward * 10 + px * B.strafe * 8;
    gz = u.z + dz / (d || 1) * toward * 10 + pz * B.strafe * 8;
    // lead the target
    const lt = d / (w.speed || 60);
    wantFace = Math.atan2(t.x + t.vx * lt * 0.6 - u.x, t.z + t.vz * lt * 0.6 - u.z) + B.aimJitter;
    const off = Math.abs(angDiff(wantFace, u.yaw));
    const range = w.kind === 'arc' || w.kind === 'flame' ? w.range : w.kind === 'homing' ? w.lock : (w.speed || 60) * (w.life || 0.8) * 0.85;
    fireOK = off < (w.kind === 'homing' ? 0.9 : w.kind === 'flame' ? 0.45 : 0.22 + (1 - B.skill) * 0.12) && d < range && !W.blocked(u.x, u.z, t.x, t.z);
    if (w.kind === 'mine') fireOK = d < 9 && Math.abs(angDiff(Math.atan2(-dx, -dz), u.yaw)) < 1.2; // drop when they're behind us
    if (w.kind === 'nuke') { // drop it among enemies, then get out
      const close = W.ufos.filter(o => o !== u && !o.dead && Math.hypot(o.x - u.x, o.z - u.z) < 16).length;
      fireOK = close >= 2 || (close >= 1 && W.rand() < 0.02);
    }
  } else if (B.goal) { gx = B.goal.x; gz = B.goal.z; }

  // a ticking nuke nearby: run straight away from it (or tuck in behind cover), boosting
  let fleeing = false;
  for (const n of W.nukes) {
    const dx = u.x - n.x, dz = u.z - n.z, d = Math.hypot(dx, dz);
    if (d > n.w.splash + 3 || W.blocked(n.x, n.z, u.x, u.z, n.y + 0.5, u.y)) continue;
    gx = u.x + dx / (d || 1) * 30; gz = u.z + dz / (d || 1) * 30; wantFace = null; fleeing = true;
    if (n.owner !== u && n.t > 1.2 && B.skill > 0.5) fireOK = fireOK && true; else fireOK = false;
    break;
  }
  // a goal on higher ground: go round by the best ramp (going DOWN needs no route: just fly off the edge)
  const wp = route(W, u, gx, gz);
  if (wp) { gx = wp.x; gz = wp.z; wantFace = null; fireOK = fireOK && false; }
  // steer toward the goal (or face the target while fighting, mixing in movement)
  const gd = Math.hypot(gx - u.x, gz - u.z);
  let want = Math.atan2(gx - u.x, gz - u.z);
  if (wantFace !== null && t && Math.hypot(t.x - u.x, t.z - u.z) < 30) want = mixAng(want, wantFace, 0.65 + B.skill * 0.2);
  want = avoid(W, u, want);
  const diff = angDiff(want, u.yaw);
  cmd.turn = clamp(-diff * 2.6, -1, 1); // positive turn = right = yaw decreases
  cmd.throttle = Math.abs(diff) > 1.9 ? 0.25 : Math.abs(diff) > 1.0 ? 0.6 : (gd > 3 || wantFace !== null ? 1 : 0.3);
  cmd.fire = fireOK && W.rand() < 0.55 + B.skill * 0.45;

  // stuck on a wall: back off and turn
  const moved = Math.hypot(u.x - B.lastX, u.z - B.lastZ); B.lastX = u.x; B.lastZ = u.z;
  B.stuckT = moved < 2.5 * dt && cmd.throttle > 0.5 ? B.stuckT + dt : 0;
  if (B.stuckT > 0.7) { B.reverseT = 0.6; B.stuckT = 0; }
  if (B.reverseT > 0) { B.reverseT -= dt; cmd.throttle = -1; cmd.turn = B.strafe; }

  // boost: to close distance, to flee, or dodge an incoming missile
  const threatened = W.shots.some(s => s.target === u && Math.hypot(s.x - u.x, s.z - u.z) < 14);
  if (u.boost > 0.5 && Math.abs(diff) < 0.3 && ((B.mode === 'fight' && t && Math.hypot(t.x - u.x, t.z - u.z) > 26) || B.mode === 'flee' || (B.mode === 'pickup' && gd > 20))) cmd.boost = W.rand() < 0.04 + B.skill * 0.06;
  if (fleeing && u.boost >= 0.33 && Math.abs(diff) < 0.6) cmd.boost = true;
  if (threatened && u.boost >= 0.33 && W.rand() < B.skill * 0.15) { cmd.boost = true; cmd.turn = B.strafe; }
  return cmd;
}

function plan(W, u, B) {
  B.aimJitter = (W.rand() - 0.5) * 0.25 * (1 - B.skill);
  const enemies = W.ufos.filter(o => o !== u && !o.dead);
  const lowHp = u.hp / u.ph.maxHp < 0.32;
  const near = (pred) => {
    let best = null, bd = 1e9;
    for (const p of W.pickups) if (p.item && pred(p.item)) { const d = Math.hypot(p.x - u.x, p.z - u.z) + Math.max(0, p.y - u.y) * 8; if (d < bd) { bd = d; best = p; } }
    return best ? { p: best, d: bd } : null;
  };
  if (lowHp) { const r = near(id => id === 'repair' || id === 'armor'); if (r && r.d < 45) { B.mode = 'flee'; B.goal = r.p; B.target = null; return; } }
  // unarmed and a weapon capsule is close: grab it
  if (!u.weapon) {
    const p = near(() => true);
    if (p && p.d < 22 + (1 - B.aggro) * 20) { B.mode = 'pickup'; B.goal = p.p; return; }
  }
  // pick a fight: nearest, but the player (and whoever hit us last) are favourites
  let best = null, bs = 1e9;
  for (const o of enemies) {
    let s = Math.hypot(o.x - u.x, o.z - u.z);
    if (o.isPlayer) s *= 1 - B.aggro * 0.45;
    if (o === u.lastHitBy && W.time - u.lastHitT < 4) s *= 0.5;
    if (o.hp < o.ph.maxHp * 0.3) s *= 0.75; // finish off the wounded
    if (s < bs) { bs = s; best = o; }
  }
  if (best && bs < 60) { B.mode = 'fight'; B.target = best; return; }
  B.mode = 'roam'; B.target = null;
  const p = near(() => true);
  if (p) { B.mode = 'pickup'; B.goal = p.p; return; }
  B.wander = { x: (W.rand() - 0.5) * 60, z: (W.rand() - 0.5) * 60 };
}

const mixAng = (a, b, t) => a + angDiff(b, a) * t;

/* if (gx, gz) stands higher than we can climb, return the next waypoint: a ramp's foot, then its top */
function route(W, u, gx, gz) {
  const gh = W.ground(gx, gz);
  if (gh <= u.y + 0.8) return null;
  let best = null, bs = 1e9;
  for (const r of W.arena.ramps) {
    const e = rampEnds(r);
    if (Math.abs(W.ground(e.top.x, e.top.z) - gh) > 0.3) continue; // a ramp up to THAT level
    const c = Math.hypot(e.bottom.x - u.x, e.bottom.z - u.z) + Math.hypot(gx - e.top.x, gz - e.top.z);
    if (c < bs) { bs = c; best = e; }
  }
  if (!best) return null;
  const onRamp = W.ground(u.x, u.z) > u.y - 0.1 && W.ground(u.x, u.z) > 0.2;
  const nearFoot = Math.hypot(best.bottom.x - u.x, best.bottom.z - u.z) < 3.5;
  return onRamp || nearFoot ? best.top : best.bottom;
}

/* whiskers: if the heading runs into a solid within a few metres, swing away */
function avoid(W, u, want) {
  const look = 5 + Math.hypot(u.vx, u.vz) * 0.35;
  const free = a => { const [fx, fz] = fwdOf(a); for (let d = 2; d <= look; d += 1.5) { const x = u.x + fx * d, z = u.z + fz * d; if (W.solidAt(x, z, 1.4) || W.ground(x, z) > u.y + 0.7) return d; } return 99; };
  if (free(want) > look) return want;
  for (const step of [0.4, 0.8, 1.2, 1.6, 2.2]) {
    if (free(want + step) > look) return want + step;
    if (free(want - step) > look) return want - step;
  }
  return want + Math.PI * 0.75;
}
