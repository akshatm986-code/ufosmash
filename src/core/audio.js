/* Audio: Cosmic Detour's mixer (reuse/sound.js, RR.Sound) for one-shots, music and the volume panel, unchanged.
   One-shots use the same public ids (laser, plasma, blast, hitEnergy, bump, crash, capsule, armorOn, repair,
   nitro, emp, ...), spatialised here by distance / side from the listener.

   The HOVER ENGINE is our own soft synth (the recorded race hums were too loud and droney for an arena):
     sub      a low sine an octave under the engine note (weight, felt more than heard)
     turbine  two slightly detuned saws through a low-pass that opens with speed, with a slow hover wobble
     air      filtered noise (thrust / air rush) that rises with speed and boost
     whine    a faint high sine (the reactor spinning)
   Each saucer type has its own base pitch (keyed by ride.hum). The player's voice is quiet; the nearest rival
   is quieter still and panned. It plays on the mixer's ENGINE bus, so the ENGINE slider still controls it. */
const RR = globalThis.RR;
const S = RR.Sound;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

const PITCH = { atlas: 62, vortex: 78, zephyr: 86, orbit: 66, phantom: 50, nebula: 70, razor: 90, titan: 44, scrap: 57 };
const PLAYER_VOL = 0.055, RIVAL_VOL = 0.022;

let noiseBuf = null;
function noise(ctx) {
  if (noiseBuf) return noiseBuf;
  const n = ctx.sampleRate * 2, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; last = (last + 0.04 * w) / 1.04; d[i] = last * 3.2; }   // soft brown-ish noise
  return (noiseBuf = b);
}

class HoverVoice {
  constructor(ctx, dest, hum) {
    this.ctx = ctx; this.hum = hum; this.base = PITCH[hum] || 62;
    const g = (v = 0) => { const n = ctx.createGain(); n.gain.value = v; return n; };
    this.out = g(0); this.pan = ctx.createStereoPanner(); this.out.connect(this.pan); this.pan.connect(dest);
    // turbine
    this.s1 = ctx.createOscillator(); this.s1.type = 'sawtooth';
    this.s2 = ctx.createOscillator(); this.s2.type = 'sawtooth'; this.s2.detune.value = 9;
    this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = 0.7; this.lp.frequency.value = 300;
    this.gT = g(0.22); this.s1.connect(this.lp); this.s2.connect(this.lp); this.lp.connect(this.gT); this.gT.connect(this.out);
    // sub
    this.sub = ctx.createOscillator(); this.sub.type = 'sine'; this.gS = g(0.55); this.sub.connect(this.gS); this.gS.connect(this.out);
    // whine
    this.wh = ctx.createOscillator(); this.wh.type = 'sine'; this.gW = g(0.02); this.wh.connect(this.gW); this.gW.connect(this.out);
    // air
    this.nz = ctx.createBufferSource(); this.nz.buffer = noise(ctx); this.nz.loop = true;
    this.bp = ctx.createBiquadFilter(); this.bp.type = 'bandpass'; this.bp.Q.value = 0.8; this.bp.frequency.value = 600;
    this.gN = g(0.1); this.nz.connect(this.bp); this.bp.connect(this.gN); this.gN.connect(this.out);
    // hover wobble: a slow LFO on the turbine pitch
    this.lfo = ctx.createOscillator(); this.lfo.frequency.value = 0.55 + Math.random() * 0.3;
    this.lfoG = g(this.base * 0.012); this.lfo.connect(this.lfoG); this.lfoG.connect(this.s1.frequency); this.lfoG.connect(this.s2.frequency);
    for (const o of [this.s1, this.s2, this.sub, this.wh, this.lfo]) o.frequency.value = o === this.lfo ? o.frequency.value : this.base;
    for (const o of [this.s1, this.s2, this.sub, this.wh, this.nz, this.lfo]) o.start();
  }
  /* s = speed 0..1, boost / dis flags, vol = output level, pan -1..1 */
  set(s, boost, dis, vol, pan) {
    const t = this.ctx.currentTime, k = (p, v, tc = 0.08) => p.setTargetAtTime(v, t, tc);
    const f = this.base * (0.78 + 0.62 * s + (boost ? 0.18 : 0));
    k(this.s1.frequency, f); k(this.s2.frequency, f); k(this.sub.frequency, f / 2); k(this.wh.frequency, f * 7.5, 0.2);
    k(this.lp.frequency, 260 + 1300 * s + (boost ? 900 : 0));
    k(this.bp.frequency, 420 + 1600 * s + (boost ? 1200 : 0));
    k(this.gN.gain, 0.07 + 0.32 * s + (boost ? 0.35 : 0));
    k(this.gT.gain, 0.16 + 0.12 * s);
    k(this.gW.gain, 0.008 + 0.025 * s);
    k(this.out.gain, dis ? 0 : vol, dis ? 0.25 : 0.12);
    k(this.pan.pan, pan, 0.1);
  }
  stop() {
    const t = this.ctx.currentTime;
    this.out.gain.setTargetAtTime(0, t, 0.08);
    setTimeout(() => { for (const o of [this.s1, this.s2, this.sub, this.wh, this.nz, this.lfo]) try { o.stop(); } catch (e) { /* done */ } this.pan.disconnect(); }, 600);
  }
}

export const Audio = {
  listener: { x: 0, z: 0, yaw: 0 },
  throttle: 0,
  pv: null, rv: null, acc: 0,
  play(id, o) { return S && S.play(id, o); },
  /* spatial one-shot at an arena point: quieter, panned and duller with distance */
  at(id, x, z, o = {}) {
    if (!S) return false;
    const L = this.listener, dx = x - L.x, dz = z - L.z, d = Math.hypot(dx, dz);
    const fall = clamp(1 - d / 70, 0, 1);
    if (fall < 0.03) return false;
    const rx = -Math.cos(L.yaw), rz = Math.sin(L.yaw); // camera right
    const pan = d > 0.5 ? clamp(((dx * rx + dz * rz) / d) * 0.85, -0.9, 0.9) : 0;
    return S.play(id, Object.assign({}, o, { vol: (o.vol || 1) * (0.25 + 0.75 * fall * fall), pan, lp: 1600 + 16000 * fall * fall * fall }));
  },
  humOf(u) { try { return RR.Registry.get('ride', u.rideId).hum || 'atlas'; } catch (e) { return 'atlas'; } },
  silence() { if (this.pv) { this.pv.stop(); this.pv = null; } if (this.rv) { this.rv.stop(); this.rv = null; } },
  /* drive the hover engines: the player's voice + the nearest rival */
  update(dt, match, focus, menu) {
    if (!S) return;
    RR.Game.paused = !!this.paused;
    S.update(null, dt);                 // keep the recorded race hums of the old mixer silent
    if (!S.ready || !S.ctx || !S.engineBus) return;
    if (!match || !focus || this.paused) { this.silence(); return; }
    this.acc += dt; if (this.acc < 1 / 30) return; this.acc = 0;
    const ctx = S.ctx, L = this.listener, rx = -Math.cos(L.yaw), rz = Math.sin(L.yaw);
    const sp = u => clamp(Math.hypot(u.vx, u.vz) / (u.ph.maxSpeed || 20), 0, 1.2);
    const ph = this.humOf(focus);
    if (!this.pv || this.pv.hum !== ph) { if (this.pv) this.pv.stop(); this.pv = new HoverVoice(ctx, S.engineBus, ph); }
    this.pv.set(sp(focus), focus.boostT > 0, focus.dead || focus.stunT > 0.4, PLAYER_VOL, 0);
    // nearest live rival within 45 m
    let near = null, nd = 45;
    for (const u of match.W.ufos) { if (u === focus || u.dead) continue; const d = Math.hypot(u.x - L.x, u.z - L.z); if (d < nd) { nd = d; near = u; } }
    if (!near) { if (this.rv) { this.rv.stop(); this.rv = null; } return; }
    const rh = this.humOf(near);
    if (!this.rv || this.rv.hum !== rh) { if (this.rv) this.rv.stop(); this.rv = new HoverVoice(ctx, S.engineBus, rh); }
    const fall = 1 - nd / 45, pan = clamp(((near.x - L.x) * rx + (near.z - L.z) * rz) / Math.max(nd, 1) * 0.8, -0.85, 0.85);
    this.rv.set(sp(near), near.boostT > 0, false, RIVAL_VOL * fall * fall, pan);
  },
  music(which) { try { S && S.music(which); } catch (e) { /* no media */ } }
};

// sound.js reads these from the Road Fury game object
RR.Game = RR.Game || { paused: false, race: 'arena' };
RR.Input = RR.Input || { down: k => k === 'accel' && Audio.throttle > 0.1 };
