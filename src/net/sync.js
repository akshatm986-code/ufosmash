/* Online play, state side. The HOST runs the real simulation; GUESTS run none: they rebuild the same Match
   (same arena, seed and pilot list, so every saucer has the same id and ride), then mirror the host's world
   from snapshots (~30 Hz) and replay its events (sparks, sounds, kill feed). Between snapshots the guest
   glides every saucer toward where the host says it is (plus its velocity), and flies shots forward.
   References between objects (a shot's owner, an event's victim, a weapon) travel as ids. */
import { weapon } from '../data/arsenal.js';

const r3 = v => Math.round(v * 1000) / 1000;
const UF = ['x', 'y', 'z', 'yaw', 'vx', 'vy', 'vz', 'hp', 'dead', 'respawnT', 'invulnT', 'shieldT', 'stunT', 'overT', 'frozenT', 'burnT',
  'boost', 'boostT', 'bladeT', 'bladeA', 'weapon', 'charges', 'kills', 'deaths', 'dmgDealt', 'turnV', 'throttleV', 'air', 'streak'];
const MOVE = new Set(['x', 'y', 'z', 'yaw']);

/* any value -> something JSON can carry (one level deep for plain objects like a mine or a nuke) */
function enc(v, depth = 0) {
  if (v === null || v === undefined) return v;
  if (typeof v === 'number') return r3(v);
  if (typeof v !== 'object') return v;
  if (v.ph && v.id) return { $u: v.id };                       // a saucer
  if (v.kind && v.id && (v.label || v.name)) return { $w: v.id }; // a weapon / capsule def
  if (Array.isArray(v) || depth > 1) return undefined;
  const o = {};
  for (const k in v) { const e = enc(v[k], depth + 1); if (e !== undefined) o[k] = e; }
  return o;
}
function dec(v, W) {
  if (!v || typeof v !== 'object') return v;
  if (v.$u) return W.byId(v.$u) || null;
  if (v.$w) return weapon(v.$w);
  const o = {};
  for (const k in v) o[k] = dec(v[k], W);
  return o;
}

export function snapshot(M, events) {
  const W = M.W;
  return {
    t: 'snap', st: M.state, cd: r3(M.countdown), tl: r3(M.timeLeft), time: r3(W.time),
    u: W.ufos.map(u => { const o = { id: u.id }; for (const k of UF) o[k] = typeof u[k] === 'number' ? r3(u[k]) : u[k]; return o; }),
    sh: W.shots.map(s => enc(s)),
    mi: W.mines.map(m => enc(m)),
    nk: W.nukes.map(n => enc(n)),
    pk: W.pickups.map(p => p.item || 0),
    ev: events.map(e => enc(e))
  };
}

/* guest: take a snapshot into the local mirror */
export function applySnapshot(M, s) {
  const W = M.W;
  M.state = s.st; M.countdown = s.cd; M.timeLeft = s.tl; W.time = s.time;
  for (const o of s.u) {
    const u = W.byId(o.id); if (!u) continue;
    const wasDead = u.dead;
    for (const k of UF) if (!MOVE.has(k)) u[k] = o[k];
    u.net = { x: o.x, y: o.y, z: o.z, yaw: o.yaw, at: performance.now() };
    if (u.net0 === undefined || wasDead !== o.dead || Math.hypot(u.x - o.x, u.z - o.z) > 10) { u.x = o.x; u.y = o.y; u.z = o.z; u.yaw = o.yaw; }
    u.net0 = true;
  }
  W.shots = s.sh.map(x => dec(x, W));
  W.mines = s.mi.map(x => dec(x, W));
  W.nukes = s.nk.map(x => dec(x, W));
  s.pk.forEach((it, i) => { if (W.pickups[i]) W.pickups[i].item = it || null; });
  for (const e of s.ev) W.events.push(dec(e, W));
}

/* guest, every frame: glide toward the latest host state, extrapolated by velocity */
export function smooth(M, dt) {
  const W = M.W, k = 1 - Math.exp(-dt * 16), now = performance.now();
  for (const u of W.ufos) {
    const n = u.net; if (!n || u.dead) continue;
    const age = Math.min(0.15, (now - n.at) / 1000);
    const tx = n.x + u.vx * age, tz = n.z + u.vz * age, ty = n.y + (u.air ? u.vy * age : 0);
    u.x += (tx - u.x) * k; u.z += (tz - u.z) * k; u.y += (ty - u.y) * k;
    let d = n.yaw - u.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); u.yaw += d * k;
  }
  for (const s of W.shots) { s.x += s.vx * dt; s.z += s.vz * dt; s.y += (s.vy || 0) * dt; }
}
