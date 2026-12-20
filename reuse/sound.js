/* SYNCED from roadfury25d/js/audio/sound.js by tools/sync-reuse.js. DO NOT EDIT: change the source and re-sync. */
/* Audio (V3 hover-bikes): WebAudio mixer over REAL recordings (Kenney Sci-Fi /
   Digital Audio packs + Freesound CC0, see CREDITS.md). Nothing here is an
   oscillator voice except the old traffic horn; recordings are only layered,
   pitched, filtered and gated.
   - one-shots: S.play(id, {vol, rate, pan}) / S.at(id, race, dist, x, opts);
     public ids are built from bundled source buffers by SFX below. Unknown ids
     are ignored (counted in S.unknown).
   - hover hum: S.update(race, dt). Per-ride signature (SIG, keyed by ride.hum),
     rises with speed, surges with boostT, spins down when disabled and back up
     on reboot, SCRAP buzzes and sputters. Rivals: a quieter hum of the nearest.
   - S.beam(on): sustained WATER BLASTER jet loop (spray-start burst on). 'water' =
     the spray-start one-shot, 'splash' = water hitting a target.
   Starts on the first user gesture (browser rule). M toggles mute. */
(function () {
  const U = RR.U;
  const S = RR.Sound = {
    ctx: null, buffers: {}, ready: false, muted: false, unknown: {},
    vol: { master: 0.9, sfx: 0.8, music: 0.28, engine: 0.75 }
  };

  /* ---------- public one-shot ids -> layers of source recordings ----------
     b: bundled source id, vol, rate, delay (s). Random variation per layer. */
  const SFX = {
    laser: [{ b: 'laserSmall', vol: 0.75 }, { b: 'heavyBlaster', vol: 0.12, rate: 1.6 }],    // clean zap + a little body
    laserBurst: [{ b: 'laserRetro', vol: 0.5, rate: 1.3 }],                                   // short, bright, rapid
    plasma: [{ b: 'heavyBlaster', vol: 0.5, rate: 1.12 }, { b: 'laserLarge', vol: 0.35, rate: 0.72 }, { b: 'forceField', vol: 0.25, rate: 1.25 }], // heavy, wobbly
    homing: [{ b: 'phaserUp', vol: 0.65, rate: 1.1 }, { b: 'laserSmall', vol: 0.3, rate: 0.75 }],    // rising seek tone
    arc: [{ b: 'zap', vol: 0.8 }, { b: 'spaceTrash', vol: 0.3, rate: 1.4 }],                   // electric crackle
    blast: [{ b: 'heavyBlaster', vol: 0.7, rate: 0.8 }, { b: 'lowBoom', vol: 0.5, rate: 1.15 }], // big and low
    hitEnergy: [{ b: 'energyHit', vol: 0.55, rate: 1.15 }, { b: 'punch', vol: 0.35 }, { b: 'spaceTrash', vol: 0.18, rate: 1.4 }], // zap impact + a body thud
    water: [{ b: 'water_start', vol: 1 }],                                                    // WATER BLASTER fire: spray burst
    splash: [{ b: 'splash', vol: 0.9 }],                                                      // water hits a target
    bump: [{ b: 'hitPlate', vol: 0.7 }, { b: 'hitMetalHeavy', vol: 0.35, rate: 0.9 }],       // real panel + metal knocks
    crash: [{ b: 'carCrash', vol: 0.8 }, { b: 'lowBoom', vol: 0.35, rate: 0.9 }, { b: 'debris', vol: 0.28, delay: 0.06 }], // real crash, glass, settling debris
    capsule: [{ b: 'pickup', vol: 0.8 }],
    coin: [{ b: 'coinTing', vol: 0.4, rate: 1.1 }, { b: 'coinPling', vol: 0.14, delay: 0.01 }],  // track coins: a small bright bell ting (a streak of 5 rises in pitch, see combat.js)
    armorOn: [{ b: 'forceField', vol: 0.9, rate: 0.9 }, { b: 'phaserUpHi', vol: 0.25, rate: 0.8, delay: 0.05 }],
    repair: [{ b: 'powerUp8', vol: 0.8 }, { b: 'forceField', vol: 0.3, rate: 1.5 }],
    nitro: [{ b: 'nitro_burst', vol: 1 }, { b: 'phaserUpHi', vol: 0.3, rate: 0.7 }],
    emp: [{ b: 'lowBoom', vol: 0.8, rate: 1.3 }, { b: 'zapDown', vol: 0.75 }],
    overcharge: [{ b: 'zapUp', vol: 0.7 }, { b: 'forceField', vol: 0.4, rate: 1.7 }],
    shutdown: [{ b: 'power_down', vol: 0.9 }, { b: 'shutdown_hover', vol: 0.8, delay: 0.05 }],
    reboot: [{ b: 'reboot_hover', vol: 0.85 }],
    warn: [{ b: 'lowThreeTone', vol: 0.6 }],
    lock: [{ b: 'highUp', vol: 0.45, rate: 1.3 }],
    beep: [{ b: 'beep' }], go: [{ b: 'go' }], ui: [{ b: 'ui', vol: 0.7 }],
    // legacy ids still called by older code paths -> nearest V3 sound
    pickup: [{ b: 'pickup', vol: 0.8 }],
    scrape: [{ b: 'scrapeMetal', vol: 0.55 }],                                                // rail scrape: real metal scrapes
    crashPlate: [{ b: 'carCrash', vol: 0.5, rate: 1.15 }]
  };
  // min seconds between repeats of the same id (alerts must not machine-gun)
  const LIMIT = { warn: 1.2, lock: 0.25, bump: 0.06, hitEnergy: 0.05, scrape: 0.12, splash: 0.09, crash: 0.15 };
  // at most this many of one id at once (the oldest is faded out): rapid fire never piles up
  const CAP = { coin: 3, laser: 3, laserBurst: 4, hitEnergy: 3, bump: 3, scrape: 2, splash: 3, crash: 2, plasma: 2, blast: 2, homing: 2, arc: 2 };
  // tail length cap (s): rapid-fire shots and hits stop ringing under the next one
  const TAIL = { coin: 0.28, laser: 0.32, laserBurst: 0.2, hitEnergy: 0.45, bump: 0.45, plasma: 0.75 };
  S.SFX = SFX;
  S.ids = () => Object.keys(SFX);

  /* ---------- hover hum signatures, keyed by ride.hum (js/data/rides.js) ----------
     base: low anti-grav drone loop; layer: turbine/energy loop that carries the
     speed rise; [min,max] ranges are interpolated by speed (0 = idle, 1 = top).
     lp: low-pass cutoff (Hz), vol: overall level, trem: pulsing (neon),
     buzz: irregular electrical buzz + sputters (scrap). */
  const SIG = {
    atlas: { base: 'hum_core', bRate: [0.9, 1.3], layer: 'whine_circ1', lRate: [0.75, 1.45], lMix: [0.06, 0.32], lp: [900, 3200], vol: 1 },       // clean stable low hum
    vortex: { base: 'hum_small2', bRate: [1.0, 1.45], layer: 'whine_circ3', lRate: [0.95, 1.9], lMix: [0.18, 0.6], lp: [1800, 6500], vol: 0.95 }, // higher aggressive energy whine
    zephyr: { base: 'hum_soft', bRate: [1.15, 1.6], layer: 'air_thrust', lRate: [1.1, 1.7], lMix: [0.06, 0.4], lp: [1400, 5000], vol: 0.7 },     // light quiet aerodynamic hum
    orbit: { base: 'hum_core', bRate: [0.85, 1.2], layer: 'tone_field', lRate: [0.85, 1.2], lMix: [0.12, 0.34], lp: [1000, 3000], vol: 0.9 },   // smooth premium electronic tone
    phantom: { base: 'hum_low3', bRate: [0.72, 1.05], layer: 'whine_circ1', lRate: [0.5, 0.85], lMix: [0.03, 0.14], lp: [450, 1300], vol: 0.85 }, // deep subdued stealth hum
    nebula: { base: 'hum_core', bRate: [0.95, 1.35], layer: 'tone_pulse', lRate: [0.95, 1.5], lMix: [0.3, 0.6], lp: [1300, 4200], vol: 0.95, trem: { hz: [3, 7.5], depth: 0.45 } }, // neon pulse
    razor: { base: 'hum_small3', bRate: [1.05, 1.55], layer: 'whine_circ4', lRate: [1.0, 2.2], lMix: [0.22, 0.7], lp: [2500, 8000], vol: 0.9 }, // sharp racing whine
    titan: { base: 'hum_large0', bRate: [0.6, 0.92], layer: 'hum_low3', lRate: [0.55, 0.8], lMix: [0.3, 0.5], lp: [380, 1100], vol: 1.05 },      // deep heavy low-frequency hover
    scrap: { base: 'hum_damaged', bRate: [0.85, 1.28], layer: 'whine_circ1', lRate: [0.6, 1.3], lMix: [0.1, 0.35], lp: [900, 3600], vol: 1, buzz: 'buzz_ac' } // irregular buzzing
  };
  S.SIG = SIG;
  const LOOPS = ['hum_core', 'hum_soft', 'hum_small2', 'hum_small3', 'hum_low3', 'hum_large0', 'hum_damaged','whine_circ1', 'whine_circ3', 'whine_circ4', 'tone_field', 'tone_pulse', 'air_thrust', 'buzz_ac', 'water_jet'];

  function b64ToBuf(uri) {
    const b = atob(uri.slice(uri.indexOf(',') + 1));
    const a = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
    return a.buffer;
  }

  /* the variations of one source sound out at one loudness (the loudest 50 ms of each,
     matched to their average, at most +-4 dB), so a random pick never jumps out */
  S.norm = new WeakMap();
  function matchLevels(id) {
    const l = (S.buffers[id] || []).filter(Boolean);
    if (l.length < 2 || LOOPS.includes(id)) return;
    const lv = l.map(buf => {
      const d = buf.getChannelData(0), W = Math.max(64, Math.floor(buf.sampleRate * 0.05));
      let best = 0;
      for (let i = 0; i + W <= d.length; i += W >> 1) { let s = 0; for (let k = i; k < i + W; k += 2) s += d[k] * d[k]; best = Math.max(best, s / (W >> 1)); }
      return 10 * Math.log10(best + 1e-9);
    });
    const avg = lv.reduce((a, b) => a + b, 0) / lv.length;
    l.forEach((buf, i) => S.norm.set(buf, Math.pow(10, U.clamp(avg - lv[i], -4, 4) / 20)));
  }

  S.init = function () {
    if (S.ctx || !window.AudioContext || !RR.AudioData) return;
    const ctx = S.ctx = new AudioContext();
    S.master = ctx.createGain(); S.master.gain.value = S.muted ? 0 : S.vol.master; S.master.connect(ctx.destination);
    // light compression keeps crashes + music from clipping
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    comp.connect(S.master);
    S.sfx = ctx.createGain(); S.sfx.gain.value = S.vol.sfx; S.sfx.connect(comp);
    S.musicBus = ctx.createGain(); S.musicBus.gain.value = S.vol.music; S.musicBus.connect(comp);
    S.engineBus = ctx.createGain(); S.engineBus.gain.value = S.vol.engine; S.engineBus.connect(comp); // the HOVER bus
    // decode off the main thread: fetch() turns each data URI into bytes natively,
    // decodeAudioData runs on the audio thread; big music files go last
    const toBuf = uri => fetch(uri).then(r => r.arrayBuffer()).catch(() => b64ToBuf(uri));
    const ids = Object.keys(RR.AudioData);
    const load = id => Promise.all(RR.AudioData[id].map((uri, i) => toBuf(uri).then(ab => ctx.decodeAudioData(ab)).then(buf => (S.buffers[id][i] = buf)).catch(() => {}))).then(() => matchLevels(id));
    ids.forEach(id => (S.buffers[id] = []));
    (async () => {
      // hover loops first (so the bike is audible immediately), then one-shots (music streams separately, see S.Music)
      await Promise.all(ids.filter(i => LOOPS.includes(i)).map(load));
      S.ready = true; S.startLoops();
      await Promise.all(ids.filter(i => !LOOPS.includes(i)).map(load));
    })();
  };
  const unlock = () => { S.init(); if (S.ctx && S.ctx.state === 'suspended') S.ctx.resume(); };
  addEventListener('keydown', unlock); addEventListener('pointerdown', unlock); addEventListener('touchstart', unlock);
  addEventListener('keydown', e => { if (e.code === 'KeyM') S.setMuted(!S.muted); });
  S.setMuted = function (m) {
    S.muted = m;
    if (S.master) S.master.gain.setTargetAtTime(m ? 0 : S.vol.master, S.ctx.currentTime, 0.05);
    save(); syncUI();
  };

  /* ---------- player volume settings ----------
     Each bus has a mixed default (S.base); the player's slider is a multiplier
     on it, 0-200 % (100 % = the designed mix), saved in localStorage.
     The 'engine' key is kept for saved settings; it drives the hover hum. */
  S.base = Object.assign({}, S.vol);
  S.levels = { master: 1, engine: 1, music: 1, sfx: 1 };
  const LABELS = { master: 'MASTER', engine: 'ENGINE', music: 'MUSIC', sfx: 'EFFECTS' };
  const save = () => {
    const mu = S.Music || {}; // music style + own-music mode (set up in the MUSIC section below)
    try { localStorage.setItem('rf.sound', JSON.stringify({ levels: S.levels, muted: S.muted, style: mu.style || 'mix', own: !!mu.own })); } catch (e) {}
  };
  try {
    const st = JSON.parse(localStorage.getItem('rf.sound') || 'null');
    if (st) { Object.keys(S.levels).forEach(k => { if (typeof st.levels[k] === 'number') S.levels[k] = U.clamp(st.levels[k], 0, 2); }); S.muted = !!st.muted; }
  } catch (e) {}
  const bus = k => ({ master: S.master, engine: S.engineBus, music: S.musicBus, sfx: S.sfx })[k];
  const apply = k => {
    S.vol[k] = S.base[k] * S.levels[k];
    const b = bus(k);
    if (b) b.gain.setTargetAtTime(k === 'master' && S.muted ? 0 : S.vol[k], S.ctx.currentTime, 0.03);
  };
  Object.keys(S.levels).forEach(k => (S.vol[k] = S.base[k] * S.levels[k]));
  S.setLevel = function (k, v) { S.levels[k] = U.clamp(v, 0, 2); apply(k); save(); syncUI(); };

  // one panel per [data-snd] slot (menu + pause card), all kept in sync
  const panels = [];
  function syncUI() {
    panels.forEach(pn => {
      Object.keys(S.levels).forEach(k => {
        const v = Math.round(S.levels[k] * 100);
        if (+pn.inputs[k].value !== v) pn.inputs[k].value = v;
        pn.vals[k].textContent = v + '%';
      });
      pn.mute.textContent = S.muted ? 'SOUND OFF' : 'SOUND ON';
      pn.mute.classList.toggle('off', S.muted);
    });
  }
  function buildUI() {
    document.querySelectorAll('[data-snd]').forEach(el => {
      const pn = { inputs: {}, vals: {} };
      el.innerHTML = '';
      Object.keys(S.levels).forEach(k => {
        const row = document.createElement('label'); row.className = 'snd-row';
        row.innerHTML = `<span>${LABELS[k]}</span><input type="range" min="0" max="200" step="5"><em></em>`;
        const inp = row.querySelector('input');
        inp.addEventListener('input', () => { S.init(); S.setLevel(k, inp.value / 100); });
        inp.addEventListener('keydown', e => e.stopPropagation()); // arrows adjust the slider, not steer
        pn.inputs[k] = inp; pn.vals[k] = row.querySelector('em');
        el.appendChild(row);
      });
      const m = pn.mute = document.createElement('button'); m.className = 'snd-mute';
      m.addEventListener('click', () => { S.init(); S.setMuted(!S.muted); });
      const rs = document.createElement('button'); rs.className = 'snd-mute'; rs.textContent = 'RESET';
      rs.addEventListener('click', () => Object.keys(S.levels).forEach(k => S.setLevel(k, 1)));
      const btns = document.createElement('div'); btns.className = 'snd-btns'; btns.append(m, rs);
      el.appendChild(btns);
      panels.push(pn);
    });
    syncUI();
  }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', buildUI); else buildUI();

  /* ---------- one-shots ---------- */
  const pick = id => { const l = S.buffers[id]; if (!l || !l.length) return null; const ok = l.filter(Boolean); return ok.length ? ok[Math.floor(Math.random() * ok.length)] : null; };
  let voices = 0;
  const lastAt = {};
  /* one-shot: opts {vol, rate, pan}. id = a public SFX id (or a raw source id). */
  S.play = function (id, o) {
    if (!S.ready) return false;
    const layers = SFX[id] || (S.buffers[id] ? [{ b: id }] : null);
    if (!layers) { S.unknown[id] = (S.unknown[id] || 0) + 1; return false; }
    const ctx = S.ctx, now = ctx.currentTime;
    if (LIMIT[id] && now - (lastAt[id] || -9) < LIMIT[id]) return false;
    if (voices > 40) return false; // projectile spam guard
    lastAt[id] = now;
    o = o || {};
    // voice cap per id: fade out the oldest instance (20 ms) instead of stacking
    const live = playing[id] || (playing[id] = []);
    while (live.length >= (CAP[id] || 5)) { const old = live.shift(); old.out.gain.cancelScheduledValues(now); old.out.gain.setTargetAtTime(0, now, 0.02); }
    const out = ctx.createGain(); out.gain.value = 1;
    const p = ctx.createStereoPanner(); p.pan.value = U.clamp(o.pan || 0, -1, 1);
    out.connect(p);
    if (o.lp && o.lp < 16000) { // distance: far sounds lose their top end (air absorption)
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; f.Q.value = 0.5; p.connect(f); f.connect(S.sfx);
    } else p.connect(S.sfx);
    const inst = { out, n: 0 };
    let any = false, end = 0;
    for (const L of layers) {
      const buf = pick(L.b);
      if (!buf) continue;
      const src = ctx.createBufferSource(); src.buffer = buf;
      src.playbackRate.value = (o.rate || 1) * (L.rate || 1) * U.rand(0.95, 1.05);
      const g = ctx.createGain();
      g.gain.value = (o.vol === undefined ? 1 : o.vol) * (L.vol === undefined ? 1 : L.vol) * (S.norm.get(buf) || 1) * U.rand(0.9, 1.05);
      src.connect(g); g.connect(out);
      voices++; inst.n++;
      src.onended = () => { voices--; g.disconnect(); if (--inst.n <= 0) { out.disconnect(); const i = live.indexOf(inst); if (i >= 0) live.splice(i, 1); } };
      const t0 = now + (L.delay || 0);
      src.start(t0);
      if (TAIL[id]) try { src.stop(t0 + TAIL[id] + 0.12); } catch (e) { /* ended */ }
      end = Math.max(end, t0);
      any = true;
    }
    if (TAIL[id] && any) { out.gain.setValueAtTime(1, end + TAIL[id] - 0.06); out.gain.linearRampToValueAtTime(0, end + TAIL[id] + 0.1); }
    if (any) live.push(inst); else { out.disconnect(); p.disconnect(); }
    return any;
  };
  const playing = {};
  S.voiceCount = id => (playing[id] || []).length; // (tests / debugging)
  /* spatialised by track distance / lateral offset from the player: quieter, panned and
     duller (low-pass) with distance */
  S.at = function (id, race, dist, x, o) {
    if (!race || !race.player || race.attract) return false;
    const p = race.player, dz = Math.abs(dist - p.dist);
    const fall = U.clamp(1 - dz / 5000, 0, 1);
    if (fall <= 0.02) return false;
    return S.play(id, Object.assign({}, o, { vol: ((o && o.vol) || 1) * fall * fall, pan: U.clamp((x - p.x) * 1.2, -0.9, 0.9), lp: 1400 + 16000 * fall * fall * fall }));
  };

  /* legacy hooks from the motorcycle build: melee swings are gone (silent),
     the pistol became a laser. Kept so stale callers never throw. */
  S.whoosh = function () {};
  S.gunshot = function (race, dist, x) { S.at('laser', race, dist, x, { vol: 0.9 }); };
  /* two-tone car horn (traffic cars, unchanged from V2) */
  S.horn = function (vol, pan) {
    if (!S.ready) return;
    const ctx = S.ctx, t = ctx.currentTime, g = ctx.createGain(), p = ctx.createStereoPanner();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * 0.18, t + 0.02); g.gain.setValueAtTime(vol * 0.18, t + 0.38); g.gain.linearRampToValueAtTime(0, t + 0.45);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
    p.pan.value = pan || 0;
    [415, 523].forEach(fq => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fq; o.connect(lp); o.start(t); o.stop(t + 0.46); });
    lp.connect(g); g.connect(p); p.connect(S.sfx);
  };

  /* ---------- sustained WATER BLASTER jet (API name kept from the pulse beam) ----------
     beam(true): a recorded spray burst ('water', unless the fire call just played it)
     then the seamless hose-jet loop; beam(false): the jet cuts off with a short tail. */
  S.beam = function (on) {
    if (!S.ready || !S.buffers.water_jet || !S.buffers.water_jet[0]) return;
    const ctx = S.ctx, t = ctx.currentTime;
    if (on) {
      if (S.beamV) return; // already running
      if (t - (lastAt.water || -9) > 0.2) S.play('water', { vol: 0.9 });
      const s = ctx.createBufferSource(); s.buffer = S.buffers.water_jet[0]; s.loop = true; s.playbackRate.value = 1.1;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 180; // keep it a jet, not a rumble
      const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1.5, t + 0.12);
      s.connect(hp); hp.connect(g); g.connect(S.sfx); s.start(t, Math.random() * s.buffer.duration);
      s.playbackRate.setTargetAtTime(1, t, 0.25); // pressure settles after the burst
      S.beamV = { s, g };
    } else if (S.beamV) {
      const v = S.beamV; S.beamV = null;
      v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(v.g.gain.value, t); v.g.gain.setTargetAtTime(0, t, 0.07);
      v.s.playbackRate.setTargetAtTime(0.85, t, 0.1); // pressure drops as it shuts off
      try { v.s.stop(t + 0.5); } catch (e) { /* already stopped */ }
    }
  };

  /* ---------- hover voices ---------- */
  function loopSrc(id, dest, rate) {
    const buf = S.buffers[id] && S.buffers[id][0];
    if (!buf) return null;
    const s = S.ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate || 1;
    s.connect(dest); s.start(S.ctx.currentTime, Math.random() * buf.duration); // random phase: layers never lock
    return s;
  }
  // full voice (player) or a lighter one (rival: base layer only)
  function makeVoice(hum, dest, light) {
    const ctx = S.ctx, sig = SIG[hum] || SIG.atlas;
    const v = { hum: SIG[hum] ? hum : 'atlas', sig, srcs: [], oscs: [] };
    v.out = ctx.createGain(); v.out.gain.value = 0; v.out.connect(dest);
    v.trem = ctx.createGain(); v.trem.gain.value = 1; v.trem.connect(v.out);
    v.lp = ctx.createBiquadFilter(); v.lp.type = 'lowpass'; v.lp.Q.value = 0.7; v.lp.frequency.value = sig.lp[0]; v.lp.connect(v.trem);
    v.gB = ctx.createGain(); v.gB.gain.value = 1; v.gB.connect(v.lp);
    v.base = loopSrc(sig.base, v.gB, sig.bRate[0]); v.srcs.push(v.base);
    if (!light) {
      v.gL = ctx.createGain(); v.gL.gain.value = sig.lMix[0]; v.gL.connect(v.lp);
      v.layer = loopSrc(sig.layer, v.gL, sig.lRate[0]); v.srcs.push(v.layer);
      if (sig.trem) { // neon pulse: an LFO on the gain of the recorded hum
        v.trem.gain.value = 1 - sig.trem.depth / 2;
        const o = v.lfo = ctx.createOscillator(); o.frequency.value = sig.trem.hz[0];
        const og = ctx.createGain(); og.gain.value = sig.trem.depth / 2; o.connect(og); og.connect(v.trem.gain); o.start(); v.oscs.push(o);
      }
      if (sig.buzz) { // scrap: electrical buzz, bypasses the low-pass, gated irregularly
        const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 90; hp.connect(v.out);
        v.gZ = ctx.createGain(); v.gZ.gain.value = 0; v.gZ.connect(hp);
        v.buzz = loopSrc(sig.buzz, v.gZ, 1); v.srcs.push(v.buzz);
      }
    }
    v.stop = () => {
      const t = ctx.currentTime;
      v.out.gain.cancelScheduledValues(t); v.out.gain.setTargetAtTime(0, t, 0.12);
      v.srcs.concat(v.oscs).forEach(s => { try { s && s.stop(t + 0.8); } catch (e) { /* already stopped */ } });
      setTimeout(() => { try { v.out.disconnect(); } catch (e) { /* gone */ } }, 1200);
    };
    return v;
  }
  S.startLoops = function () {
    const ctx = S.ctx;
    // boost surge: a recorded thruster rush on the hover bus, faded in by boostT
    S.boostG = ctx.createGain(); S.boostG.gain.value = 0;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 350; hp.connect(S.boostG); S.boostG.connect(S.engineBus);
    S.boostSrc = loopSrc('air_thrust', hp, 1.3);
    S.rivalPan = ctx.createStereoPanner(); S.rivalPan.connect(S.engineBus);
    // wind: looping noise through a band-pass whose level follows speed (unchanged from V2)
    const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) { last = last * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = last * 6; }
    const w = ctx.createBufferSource(); w.buffer = b; w.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 0.6;
    const g = ctx.createGain(); g.gain.value = 0;
    w.connect(f); f.connect(g); g.connect(S.sfx); w.start();
    S.wind = { g, f };
    S.loops = true;
  };

  const humOf = r => (r && r.ride && r.ride.hum) || 'atlas';
  const lerp = (a, t) => a[0] + (a[1] - a[0]) * t;

  /* per-frame update from the race: speed / boost / disabled -> hover hum */
  S.update = function (race, dt) {
    if (!S.ready || !S.loops) return;
    // ~30 Hz is plenty; each call replaces (not appends) the pending automation,
    // otherwise the event list grows every frame and chokes the audio thread
    S.acc = (S.acc || 0) + dt;
    if (S.acc < 1 / 30) return;
    const tick = S.acc; S.acc = 0;
    const t = S.ctx.currentTime, set = (param, v, tc) => { param.cancelScheduledValues(t); param.setTargetAtTime(v, t, tc || 0.05); };
    const active = race && !race.attract && race.state !== 'finished';
    const menu = race && race.attract;
    if (!race || (!active && !menu) || !race.player) {
      if (S.pv) set(S.pv.out.gain, 0, 0.2);
      if (S.rv) set(S.rv.out.gain, 0, 0.2);
      set(S.boostG.gain, 0, 0.2); set(S.wind.g.gain, 0, 0.3);
      if (S.beamV) S.beam(false);
      S.hum = null;
      return;
    }
    const p = race.player;
    // player voice follows the chosen ride (rebuilt when it changes)
    const hum = humOf(p);
    if (!S.pv || S.pv.hum !== (SIG[hum] ? hum : 'atlas')) { if (S.pv) S.pv.stop(); S.pv = makeVoice(hum, S.engineBus, false); }
    const v = S.pv, sig = v.sig;
    if (race !== S.lastRace) { S.lastRace = race; S.sput = 0; }
    const top = p.maxSpeed || RR.C.MAX_SPEED;
    let sp = U.clamp(p.speed / top, 0, 1.25);
    const boost = (p.boostT || 0) > 0;
    const dis = p.state === 'disabled' || p.state === 'crashed';
    const throttle = !!(RR.Input && RR.Input.down('accel')) || menu;
    if (race.state === 'countdown') sp = throttle ? 0.25 : 0; // grid: idle, rev blips on throttle
    const s1 = Math.min(sp, 1);
    let bRate = lerp(sig.bRate, s1) * (1 + Math.max(0, sp - 1) * 0.3) * (boost ? 1.08 : 1);
    let lRate = lerp(sig.lRate, s1) * (boost ? 1.12 : 1);
    let lMix = lerp(sig.lMix, s1) + (throttle ? 0.05 : 0) + (boost ? 0.2 : 0);
    let lp = lerp(sig.lp, s1) * (boost ? 1.5 : 1);
    // subtle at base: ~0.3 idle, ~0.6 flat out, boost surges on top
    let gain = sig.vol * (0.3 + 0.3 * s1 + (throttle ? 0.06 : 0) + (boost ? 0.22 : 0));
    if (menu) gain *= 0.4;
    let tc = 0.05;
    if (dis) { // hover shut down: the recorded hum winds down in pitch and fades (the shutdown one-shot comes from racer.js)
      gain = 0; bRate *= 0.5; lRate *= 0.45; lp *= 0.4; tc = 0.45;
    } else {
      if (S.wasDis) S.spinUp = 1.2; // reboot: the hum spins back up over ~1 s
      if (S.spinUp > 0) { S.spinUp -= tick; tc = 0.35; }
    }
    S.wasDis = dis && !menu;
    // SCRAP: irregular buzz gating, jittery pitch and sputters (also on the gameplay sputter, p.sputT)
    let buzz = 0;
    const nominal = gain, nomRate = bRate;
    if (sig.buzz && !dis) {
      S.sput = Math.max(0, (S.sput || 0) - tick);
      if (!S.sput && Math.random() < 0.012) S.sput = U.rand(0.08, 0.3);
      const sputter = S.sput > 0 || (p.sputT || 0) > 0;
      bRate *= 1 + (Math.random() - 0.5) * 0.07;
      buzz = Math.random() < 0.4 ? U.rand(0.15, 0.55) : U.rand(0, 0.06);
      if (sputter) { gain *= Math.random() < 0.5 ? 0.08 : 0.35; buzz = U.rand(0.4, 0.9); bRate *= 0.85; }
      set(v.gZ.gain, buzz * gain * 0.6, 0.012);
      tc = sputter ? 0.015 : tc;
    } else if (v.gZ) set(v.gZ.gain, 0, 0.1);
    set(v.out.gain, gain, tc);
    if (v.base) set(v.base.playbackRate, bRate, tc === 0.05 ? 0.04 : tc);
    if (v.layer) set(v.layer.playbackRate, lRate, tc === 0.05 ? 0.04 : tc);
    if (v.gL) set(v.gL.gain, lMix, 0.08);
    set(v.lp.frequency, lp, 0.08);
    if (v.lfo) set(v.lfo.frequency, lerp(sig.trem.hz, s1) * (boost ? 1.4 : 1), 0.1);
    set(S.boostG.gain, boost && !dis && !menu ? 0.35 : 0, boost ? 0.08 : 0.3);
    if (S.boostSrc) set(S.boostSrc.playbackRate, 1.1 + s1 * 0.5, 0.1);
    S.hum = { ride: v.hum, speed: +sp.toFixed(3), gain: +gain.toFixed(3), nominal: +nominal.toFixed(3), rate: +bRate.toFixed(3), nomRate: +nomRate.toFixed(3), layerRate: +lRate.toFixed(3), lp: Math.round(lp), boost, disabled: dis, buzz: +buzz.toFixed(2) };

    // nearest rival: a quieter hum in that rival's own signature (base layer only)
    let near = null, nd = 1e9;
    for (const r of race.racers) { if (r === p || r.state === 'disabled' || r.state === 'crashed') continue; const d = Math.abs(r.dist - p.dist); if (d < nd) { nd = d; near = r; } }
    const rv = near ? U.clamp(1 - nd / 3000, 0, 1) : 0;
    if (near) {
      const rh = humOf(near);
      if (!S.rv || S.rv.hum !== (SIG[rh] ? rh : 'atlas')) { if (S.rv) S.rv.stop(); S.rv = makeVoice(rh, S.rivalPan, true); }
      const rs = S.rv.sig, rsp = U.clamp(near.speed / (near.maxSpeed || RR.C.MAX_SPEED), 0, 1.2);
      set(S.rv.out.gain, (menu ? 0 : 1) * rv * rv * 0.32 * rs.vol, 0.1);
      if (S.rv.base) set(S.rv.base.playbackRate, lerp(rs.bRate, Math.min(rsp, 1)) * ((near.boostT || 0) > 0 ? 1.08 : 1) * (near.dist < p.dist ? 0.95 : 1.04), 0.1); // behind = lower (doppler hint)
      set(S.rv.lp.frequency, 500 + rv * 2200, 0.1);
      set(S.rivalPan.pan, U.clamp((near.x - p.x) * 1.5, -0.9, 0.9), 0.1);
    } else if (S.rv) set(S.rv.out.gain, 0, 0.2);
    set(S.wind.g.gain, menu ? 0 : s1 * s1 * 0.45, 0.1);
    set(S.wind.f.frequency, 500 + s1 * 1400, 0.1);
  };

  /* ---------- MUSIC (instrumental, see CREDITS.md) ----------
     Streamed from assets/music/ with HTMLAudioElements (not bundled: they would add
     tens of MB to audio.js). No createMediaElementSource (silent under file://), so the
     volume is set on the element: music slider x master x mute x fade.
     Two playlists: UPBEAT (races) and LO-FI (menus). MUSIC STYLE (Settings) picks which
     plays where: MIX (upbeat in races, lo-fi in menus), UPBEAT ONLY, LO-FI ONLY, OFF.
     Each playlist is a shuffled queue with no immediate repeats; a new race moves on to
     the next track, the next one crossfades in near the end, and switching menu <-> race
     (or the style) crossfades over FADE seconds. Paused game / hidden page -> paused track.
     OWN MUSIC mode (Settings, for Spotify etc.): the game plays no music at all and never
     creates an <audio> element (on Android a playing media element takes audio focus and
     pauses the player's music app); engine + effects stay on WebAudio, which does not.
     Fallback: if an element errors (no media support), fetch + decode the file into the
     WebAudio music bus instead. */
  // CC BY 3.0 (ccMixter) and CC BY 4.0 (Kevin MacLeod, incompetech.com); full credits in CREDITS.md
  const TRACKS = {
    drive: { file: 'drive.mp3', title: 'Drive', artist: 'Alex Beroza', kind: 'upbeat' },                        // drum'n'bass rock
    rampage: { file: 'rampage.mp3', title: 'Rampage', artist: 'cdk', kind: 'upbeat' },                         // electro-rock / dubstep
    chiptronical: { file: 'chiptronical.mp3', title: 'Chiptronical', artist: 'Patrick de Arteaga', kind: 'upbeat' }, // chiptune electro
    eighties: { file: 'eighties_action.mp3', title: 'Eighties Action', artist: 'Kevin MacLeod', kind: 'upbeat' },   // 80s synth action
    exhilarate: { file: 'exhilarate.mp3', title: 'Exhilarate', artist: 'Kevin MacLeod', kind: 'upbeat' },         // electro-rock
    funkorama: { file: 'funkorama.mp3', title: 'Funkorama', artist: 'Kevin MacLeod', kind: 'upbeat' },           // funk
    bazooka: { file: 'space_bazooka.mp3', title: 'Space Bazooka', artist: 'Kirkoid', kind: 'lofi' },             // lo-fi downtempo
    shiro: { file: 'shiro.mp3', title: 'Shiro (Kirkoid Mix)', artist: 'Kirkoid', kind: 'lofi' },                  // lo-fi downtempo
    h2o: { file: 'drops_of_h2o.mp3', title: 'Drops of H2O', artist: 'J.Lang', kind: 'lofi' }                     // lo-fi hip-hop
  };
  RR.MusicTracks = RR.MusicTracks || {
    upbeat: Object.values(TRACKS).filter(t => t.kind === 'upbeat'),
    lofi: Object.values(TRACKS).filter(t => t.kind === 'lofi')
  };
  // the attribution lines the CC BY licences ask for (shown under SETTINGS > MUSIC CREDITS)
  const CREDITS = [
    '"Drive" by Alex Beroza feat. cdk & Darryl J (ccmixter.org/files/AlexBeroza/43098), CC BY 3.0',
    '"Rampage (Original RumbleStep Mix)" by cdk (ccmixter.org/files/cdk/47578), CC BY 3.0',
    '"Chiptronical" by Patrick de Arteaga (ccmixter.org/files/PatrickdeArteaga/59795), CC BY 3.0',
    '"Eighties Action", "Exhilarate", "Funkorama" by Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0 License, creativecommons.org/licenses/by/4.0/',
    '"Space Bazooka" by Kirkoid (ccmixter.org/files/Kirkoid/43005), uses "Space Bouzouki" by doxent, CC BY 3.0',
    '"Shiro (Kirkoid Mix)" by Kirkoid (ccmixter.org/files/Kirkoid/43938), uses "Shiro" by Hans Atom, CC BY 3.0',
    '"Drops of H2O (The Filtered Water Treatment)" by J.Lang (djlang59) feat. Airtone (ccmixter.org/files/djlang59/37792), CC BY 3.0',
    'CC BY 3.0: creativecommons.org/licenses/by/3.0/'
  ];
  S.musicCredits = CREDITS;
  const STYLES = ['mix', 'upbeat', 'lofi', 'off'];
  const M = S.Music = {
    dir: 'assets/music/',
    tracks: RR.MusicTracks,
    GAIN: 1.6, FADE: 2.5, decks: [], mode: null, list: null, queue: {}, last: {}, paused: false, now: null,
    style: 'mix', own: false, created: 0
  };
  try { // saved choices (the volume levels are read above)
    const st = JSON.parse(localStorage.getItem('rf.sound') || 'null');
    if (st && STYLES.includes(st.style)) M.style = st.style;
    if (st) M.own = !!st.own;
  } catch (e) { /* defaults */ }
  // which playlist plays in a mode ('race' | 'menu'), or null for silence
  M.listFor = function (mode) {
    if (!mode || M.own || M.style === 'off') return null;
    if (M.style === 'upbeat' || M.style === 'lofi') return M.style;
    return mode === 'race' ? 'upbeat' : 'lofi'; // (menus and FREE RIDE: lo-fi)
  };
  M.target = () => (S.muted ? 0 : U.clamp(S.vol.music * M.GAIN * S.vol.master, 0, 1));
  M.nextTrack = function (list) {
    const all = M.tracks[list] || [];
    if (!all.length) return null;
    let q = M.queue[list] || (M.queue[list] = []);
    if (!q.length) { // reshuffle; never repeat the track that just played
      q = M.queue[list] = all.slice().sort(() => Math.random() - 0.5);
      if (q.length > 1 && q[0] === M.last[list]) q.push(q.shift());
    }
    return (M.last[list] = q.shift());
  };
  function toast(t) {
    try {
      let el = document.getElementById('rf-song');
      if (!el) {
        el = document.createElement('div'); el.id = 'rf-song';
        el.style.cssText = 'position:fixed;left:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:50;pointer-events:none;' +
          'font:600 12px/1.3 system-ui,sans-serif;color:#fff;background:rgba(20,16,28,.72);padding:6px 10px;border-radius:8px;' +
          'max-width:70vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:0;transition:opacity .5s';
        document.body.appendChild(el);
      }
      el.textContent = '♪ ' + t.title + ' – ' + t.artist;
      el.style.opacity = '1';
      clearTimeout(toast.t); toast.t = setTimeout(() => (el.style.opacity = '0'), 4000);
    } catch (e) { /* no DOM */ }
  }
  // a deck hands over to the next track of its own playlist while that playlist is still wanted
  const handOver = d => { if (!d.handed && M.list === d.list && !M.own) { d.handed = true; M.start(d.list, M.nextTrack(d.list)); } };
  // one playing track: an <audio> element, or the WebAudio fallback
  function makeDeck(track, list) {
    const d = { track, list, fade: 0, fadeTo: 1, dead: false };
    const a = d.el = new Audio(); M.created++;
    a.preload = 'auto'; a.src = M.dir + track.file; a.volume = 0;
    a.addEventListener('timeupdate', () => { // crossfade into the next track near the end
      if (!d.dead && a.duration && a.duration - a.currentTime < M.FADE + 0.2) handOver(d);
    });
    a.addEventListener('ended', () => { handOver(d); kill(d); });
    a.addEventListener('error', () => { if (!d.dead && !d.fb) fallback(d); });
    return d;
  }
  function fallback(d) { // WebAudio path: decode the file into a buffer on the music bus
    d.fb = true; M.fallbacks = (M.fallbacks || 0) + 1;
    if (!S.ctx) return;
    fetch(M.dir + d.track.file).then(r => r.arrayBuffer()).then(ab => S.ctx.decodeAudioData(ab)).then(buf => {
      if (d.dead) return;
      const s = S.ctx.createBufferSource(); s.buffer = buf;
      const g = S.ctx.createGain(); g.gain.value = 0; s.connect(g); g.connect(S.musicBus); s.start();
      s.onended = () => { handOver(d); kill(d); };
      d.wa = { s, g };
    }).catch(() => { M.failed = (M.failed || 0) + 1; });
  }
  function kill(d) {
    d.dead = true;
    try { d.el.pause(); d.el.removeAttribute('src'); d.el.load(); } catch (e) { /* gone */ }
    if (d.wa) try { d.wa.s.stop(); } catch (e) { /* stopped */ }
    M.decks = M.decks.filter(x => x !== d);
  }
  function tryPlay(d) {
    if (d.fb || M.paused || M.own) return;
    const pr = d.el.play();
    if (pr && pr.catch) pr.catch(e => {
      M.lastErr = e && e.name;
      if (e && e.name === 'NotAllowedError') M.blocked = true; // no user gesture yet: retried on the first one
      else if (e && e.name === 'AbortError') { /* superseded by pause()/src change: harmless */ } else if (!d.fb) fallback(d);
    });
  }
  M.start = function (list, track) {
    M.decks.forEach(d => (d.fadeTo = 0)); // everything else fades out (crossfade)
    M.list = list;
    if (!track || M.own) { M.now = null; return; }
    const d = makeDeck(track, list);
    M.decks.push(d); M.now = d;
    tryPlay(d);
    toast(track);
  };
  // fade + volume loop (20 Hz); also the pause / visibility gate
  // a deck is live once its audio really runs (not still loading / buffering)
  const live = d => !!(d && (d.wa || (d.el && !d.el.paused && d.el.readyState >= 3 && d.el.currentTime > 0)));
  M.tick = function () {
    const tgt = M.target(), step = 0.05 / M.FADE;
    const hold = M.paused || document.hidden;
    // crossfade waits for the incoming track to start (at most 4 s), so there is no gap or jump
    const wait = M.now && !M.now.dead && !live(M.now) && !M.now.fb && (M.now.wait = (M.now.wait || 0) + 0.05) < 4;
    for (const d of M.decks.slice()) {
      if (M.own) { kill(d); continue; } // own music: no media element may keep playing
      if (!hold && !(wait && (d === M.now || d.fadeTo === 0))) d.fade += U.clamp(d.fadeTo - d.fade, -step * 1.6, step);
      const v = U.clamp(d.fade, 0, 1) * tgt;
      if (d.wa) d.wa.g.gain.value = U.clamp(d.fade, 0, 1) * M.GAIN; // music bus + master already carry slider and mute
      else d.el.volume = v;
      if (d.fadeTo === 0 && d.fade <= 0.001) kill(d);
      else if (!d.fb && !d.dead) {
        if (hold && !d.el.paused) d.el.pause();
        else if (!hold && d.el.paused && !d.el.ended && !M.blocked) tryPlay(d);
      }
    }
    M.vol = +tgt.toFixed(3);
  };
  setInterval(M.tick, 50);
  // a blocked autoplay (no gesture yet) starts on the first gesture
  const unblock = () => { if (M.blocked) { M.blocked = false; M.decks.forEach(tryPlay); } };
  addEventListener('keydown', unblock); addEventListener('pointerdown', unblock); addEventListener('touchstart', unblock);

  /* music: 'race' | 'menu' | null. A new race moves on to the next track of its playlist;
     repeated calls for the same race do nothing; the menu track keeps playing between
     menu screens. */
  /* 'free' (FREE RIDE): the calm one, LO-FI under MIX (M.listFor), a set style is honoured; each ride
     starts a fresh track like a race does */
  S.music = function (which) {
    const key = (which === 'race' || which === 'free') && RR.Game ? RR.Game.race : which;
    if (M.mode === which && M.key === key) return;
    const sameMode = M.mode === which;
    M.mode = which; M.key = key;
    const list = M.listFor(which);
    const playing = M.now && !M.now.dead && M.now.fadeTo > 0 && M.now.list === list;
    if (playing && (which === 'menu' || (sameMode && !list))) return;
    M.start(list, list ? M.nextTrack(list) : null);
  };
  // skip to the next track of the current playlist (FREE RIDE pause card); the now-playing toast follows
  S.nextTrack = function () {
    const list = M.listFor(M.mode);
    if (!list || M.own) return false;
    M.start(list, M.nextTrack(list));
    return true;
  };
  // re-apply after a Settings change: keep the track if its playlist is still the one wanted
  function remix() {
    const list = M.listFor(M.mode);
    if (M.now && !M.now.dead && M.now.fadeTo > 0 && M.now.list === list) return;
    M.start(list, list ? M.nextTrack(list) : null);
  }
  S.setMusicStyle = function (style) {
    if (!STYLES.includes(style)) return;
    M.style = style; save(); remix(); syncMus();
  };
  S.setOwnMusic = function (on) {
    M.own = !!on; save();
    if (M.own) { // stop at once: no media element may hold audio focus
      M.decks.slice().forEach(kill);
      const t = document.getElementById('rf-song'); if (t) t.style.opacity = '0';
    }
    remix(); syncMus();
  };

  /* OPEN SPOTIFY (own-music mode). The Android app (Capacitor) hands any non-app URL to
     Android as an ACTION_VIEW intent, so 'spotify:' opens the Spotify app; when nothing
     handles it (not installed) the game is still in front after a moment, so we go on to
     its Play Store page (market:, then the web store page). Android Chrome: an intent URL
     with the store as the browser fallback. Elsewhere: the Spotify web player in a new tab. */
  const SPOTIFY_STORE = 'https://play.google.com/store/apps/details?id=com.spotify.music';
  S.openSpotify = function () {
    const ua = navigator.userAgent || '';
    const native = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
    const go = url => { try { location.href = url; } catch (e) { /* blocked */ } };
    // the next URL in the chain, only if the previous one did not take us out of the game
    const thenIfStill = (ms, url) => new Promise(res => {
      let left = false;
      const v = () => { if (document.hidden) left = true; };
      document.addEventListener('visibilitychange', v);
      addEventListener('blur', v);
      setTimeout(() => { document.removeEventListener('visibilitychange', v); removeEventListener('blur', v); if (!left && !document.hidden) { go(url); res(true); } else res(false); }, ms);
    });
    S.spotifyTried = [];
    if (native && /Android/i.test(ua)) {
      go('spotify:'); S.spotifyTried.push('spotify:');
      thenIfStill(1500, 'market://details?id=com.spotify.music').then(ok => ok && (S.spotifyTried.push('market'), thenIfStill(1500, SPOTIFY_STORE)));
    } else if (/Android/i.test(ua)) {
      go('intent://#Intent;scheme=spotify;package=com.spotify.music;S.browser_fallback_url=' + encodeURIComponent(SPOTIFY_STORE) + ';end'); S.spotifyTried.push('intent');
    } else if (native || /iPhone|iPad|iPod/i.test(ua)) {
      go('spotify:'); S.spotifyTried.push('spotify:');
      thenIfStill(1500, 'https://apps.apple.com/app/spotify-music-and-podcasts/id324684580');
    } else {
      S.spotifyTried.push('web');
      try { window.open('https://open.spotify.com/', '_blank', 'noopener'); } catch (e) { /* popup blocked */ }
    }
  };

  /* OPEN YOUTUBE MUSIC (own-music mode). It has no public custom scheme on Android, but the
     app claims music.youtube.com links (verified app links): in the APK, Capacitor hands the
     external https URL to Android as ACTION_VIEW, so the YouTube Music app opens if installed,
     else the browser does. Android Chrome: an intent URL pinned to the app's package with the
     web player as fallback. iOS: youtubemusic: then the App Store. Desktop: the web player. */
  const YTM_WEB = 'https://music.youtube.com/', YTM_PKG = 'com.google.android.apps.youtube.music';
  S.openYouTubeMusic = function () {
    const ua = navigator.userAgent || '';
    const native = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
    const go = url => { try { location.href = url; } catch (e) { /* blocked */ } };
    S.ytmTried = [];
    if (native && /Android/i.test(ua)) { go(YTM_WEB); S.ytmTried.push('applink'); }
    else if (/Android/i.test(ua)) { go('intent://music.youtube.com/#Intent;scheme=https;package=' + YTM_PKG + ';S.browser_fallback_url=' + encodeURIComponent(YTM_WEB) + ';end'); S.ytmTried.push('intent'); }
    else if (native || /iPhone|iPad|iPod/i.test(ua)) {
      go('youtubemusic://'); S.ytmTried.push('youtubemusic:');
      setTimeout(() => { if (!document.hidden) go('https://apps.apple.com/app/youtube-music/id1017492454'); }, 1500);
    } else { S.ytmTried.push('web'); try { window.open(YTM_WEB, '_blank', 'noopener'); } catch (e) { /* popup blocked */ } }
  };

  /* ---------- MUSIC settings panel: one per [data-mus] slot (the SETTINGS page) ---------- */
  const mpanels = [];
  const STYLE_UI = [['mix', 'MIX', 'BEATS IN RACE · LO-FI IN MENUS'], ['upbeat', 'UPBEAT', 'ALWAYS'], ['lofi', 'LO-FI', 'ALWAYS'], ['off', 'OFF', 'NO MUSIC']];
  function syncMus() {
    mpanels.forEach(pn => {
      pn.seg.querySelectorAll('button').forEach(b => {
        const on = b.dataset.st === M.style;
        b.classList.toggle('sel', on); b.setAttribute('aria-pressed', on); b.disabled = M.own;
      });
      pn.seg.classList.toggle('dim', M.own);
      pn.sw.classList.toggle('on', M.own); pn.sw.setAttribute('aria-checked', M.own);
      pn.own.classList.toggle('on', M.own);
      pn.spot.hidden = !M.own;
      pn.note.textContent = M.own ? 'GAME MUSIC OFF · ENGINE + EFFECTS STAY ON · YOUR APP KEEPS PLAYING' : 'TIP: SWITCH ON OWN MUSIC TO RIDE TO YOUR SPOTIFY OR YOUTUBE MUSIC';
      pn.own.classList.toggle('hint', !ownHintSeen());
    });
    // a small badge on the start page's SETTINGS button points players at it until they've tried it
    const sb = document.getElementById('f-sound');
    if (sb) {
      let bd = sb.querySelector('.own-badge');
      if (!ownHintSeen() && !bd) { bd = document.createElement('span'); bd.className = 'own-badge'; bd.textContent = '♪ OWN MUSIC'; sb.appendChild(bd); }
      if (ownHintSeen() && bd) bd.remove();
    }
  }
  // "point players at OWN MUSIC" until they have switched it on once
  const ownHintSeen = () => { try { return localStorage.getItem('rf.ownHint') === '1'; } catch (e) { return true; } };
  const markOwnHint = () => { try { localStorage.setItem('rf.ownHint', '1'); } catch (e) { /* session only */ } };
  function buildMus() {
    document.querySelectorAll('[data-mus]').forEach(el => {
      el.innerHTML =
        '<div class="mus-seg" role="group" aria-label="music style">' + STYLE_UI.map(([v, l]) => `<button class="mus-b" data-st="${v}">${l}</button>`).join('') + '</div>' +
        '<div class="mus-own"><button class="sw" role="switch" aria-label="own music"><i></i></button><span><b>OWN MUSIC</b> <small>(SPOTIFY · YT MUSIC)</small></span><em class="own-try">TRY IT</em>' +
        '<span class="mus-apps" hidden><button class="pill mus-spot">SPOTIFY</button><button class="pill mus-ytm">YT MUSIC</button></span></div><p class="c-note mus-note"></p>' +
        '<button class="mus-cbtn" aria-expanded="false">MUSIC CREDITS ▸</button><div class="mus-cred" hidden>' + CREDITS.map(c => '<p>' + c.replace(/&/g, '&amp;') + '</p>').join('') + '</div>';
      const pn = { seg: el.querySelector('.mus-seg'), sw: el.querySelector('.sw'), own: el.querySelector('.mus-own'), spot: el.querySelector('.mus-apps'), note: el.querySelector('.mus-note') };
      el.querySelector('.mus-ytm').onclick = () => S.openYouTubeMusic();
      const cb = el.querySelector('.mus-cbtn'), cr = el.querySelector('.mus-cred');
      cb.onclick = () => { cr.hidden = !cr.hidden; cb.setAttribute('aria-expanded', !cr.hidden); cb.textContent = 'MUSIC CREDITS ' + (cr.hidden ? '▸' : '▾'); };
      pn.seg.querySelectorAll('button').forEach(b => (b.onclick = () => { S.init(); S.setMusicStyle(b.dataset.st); if (RR.Touch && RR.Touch.buzz) RR.Touch.buzz(10); }));
      pn.sw.onclick = () => { S.init(); S.setOwnMusic(!M.own); if (M.own) { markOwnHint(); syncMus(); } if (RR.Touch && RR.Touch.buzz) RR.Touch.buzz(10); };
      el.querySelector('.mus-spot').onclick = () => S.openSpotify();
      mpanels.push(pn);
    });
    syncMus();
  }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', buildMus); else buildMus();

  // pause with the game (S.update runs every frame, race = null while paused)
  const upd = S.update;
  S.update = function (race, dt) {
    M.paused = !!(RR.Game && RR.Game.paused);
    return upd.call(this, race, dt);
  };
})();
