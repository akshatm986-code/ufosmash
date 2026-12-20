/* UFO SMASH.io: boot + the game loop + screens.
   Flow: LOADING -> MENU (a live bot match plays behind it) -> [GARAGE] -> MATCH -> RESULTS -> ...
   URL flags: ?q=low|high (graphics), ?autoplay=1 (the player is driven by the AI: soak tests),
   ?seconds=N (match length), ?screen=garage|settings (open a screen directly). */
import { View, qualityTier } from './render/view.js';
import { HUD } from './ui/hud.js';
import { Input } from './core/input.js';
import { Audio } from './core/audio.js';
import { Match } from './game/match.js';
import { aiControl, makeBrain } from './game/ai.js';
import { arenaById, ARENAS } from './data/arenas.js';
import { ROSTER, ride, LIVERIES, GLOWS } from './data/roster.js';
import { Net, MAX_GUESTS } from './net/net.js';
import { snapshot, applySnapshot, smooth, predictSelf } from './net/sync.js';

const RR = globalThis.RR;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const Q_ = new URLSearchParams(location.search);
const errBox = $('#err');
const report = m => { errBox.textContent += m + '\n'; (window.__errors = window.__errors || []).push(m); };
addEventListener('error', e => report('ERR ' + (e.message || e)));
addEventListener('unhandledrejection', e => report('REJ ' + (e.reason && e.reason.message || e.reason)));

/* ---------- profile (garage choices + settings), saved locally ---------- */
const DEF = { rideId: ROSTER[0].id, livery: 'stock', glow: null, name: 'ACE', bots: 5, skill: 0.6, duration: 180, quality: 'auto', map: 'redmesa', autoDrive: 1 };
const profile = Object.assign({}, DEF, (() => { try { return JSON.parse(localStorage.getItem('ufosmash.profile') || '{}'); } catch (e) { return {}; } })());
if (!RR.Registry.has('ride', profile.rideId)) profile.rideId = DEF.rideId;
const save = () => { try { localStorage.setItem('ufosmash.profile', JSON.stringify(profile)); } catch (e) { /* private mode */ } };
const liveryOf = p => ({ body: (LIVERIES.find(l => l.id === p.livery) || LIVERIES[0]).body, glow: p.glow });

/* ---------- boot ---------- */
const loadBar = $('.load-bar i');
const setLoad = f => (loadBar.style.width = Math.round(f * 100) + '%');
const Q = qualityTier(Q_.get('q') || (profile.quality !== 'auto' ? profile.quality : null));
const touch = new Input().touch;
if (touch) document.body.classList.add('touch');
await document.fonts.ready.catch(() => {});
setLoad(0.3);
await new Promise(r => setTimeout(r, 30));
let ARENA = arenaById(Q_.get('map') || profile.map);
const view = new View($('#gl'), ARENA, Q);
setLoad(0.8);
const input = new Input();
input.bind($('#gl'), $('#touch'));
input.auto = !!profile.autoDrive;
const hud = new HUD(view);

/* ---------- state ---------- */
const S = { screen: 'loading', match: null, attract: null, paused: false, autoplay: Q_.has('autoplay'), autoBrain: makeBrain(0.7, 3), net: null, netEv: [], netT: 0 };
function show(id) {
  $$('.screen').forEach(e => e.classList.toggle('on', e.id === id || (id === 'pause' && e.id === 'hud')));
  S.screen = id;
}

/* menu backdrop: a live bot brawl */
function startAttract() {
  if (S.attract) return;
  view.clearShowcase();
  S.attract = new Match({ arena: ARENA, bots: 6, attract: true, skill: 0.6 });
  view.bindMatch(S.attract);
}
function stopAttract() { if (S.attract) { view.clearMatch(); S.attract = null; } }

function toMenu() {
  if (S.match) { view.clearMatch(); S.match = null; }
  startAttract();
  const r = ride(profile.rideId), ro = ROSTER.find(x => x.id === profile.rideId);
  $('.mr-name').textContent = r.name; $('.mr-role').textContent = (ro ? ro.role : '') + ' · ' + profile.name;
  Audio.music('menu');
  show('menu');
}

/* ---------- garage ---------- */
const STATS = [['speed', 'SPEED'], ['accel', 'ACCEL'], ['handling', 'HANDLING'], ['armor', 'ARMOUR'], ['weapon', 'FIREPOWER'], ['boost', 'BOOST']];
function garage() {
  stopAttract();
  if (S.match) { view.clearMatch(); S.match = null; }
  show('garage');
  renderGarage();
}
function renderGarage() {
  const i = ROSTER.findIndex(r => r.id === profile.rideId), ro = ROSTER[i], r = ride(ro.id);
  $('.g-num').textContent = `${String(i + 1).padStart(2, '0')} / ${String(ROSTER.length).padStart(2, '0')}`;
  $('.g-name').textContent = r.name; $('.g-role').textContent = ro.role; $('.g-desc').textContent = r.desc;
  $('.g-stats').innerHTML = STATS.map(([k, l]) => `<div class="st"><span>${l}</span><i><b style="width:${r.stats[k] * 10}%"></b></i><em>${r.stats[k]}</em></div>`).join('');
  $('.g-liv').innerHTML = LIVERIES.map(l => `<button class="sw2 ${profile.livery === l.id ? 'sel' : ''}" data-liv="${l.id}" title="${l.name}" style="background:${l.body || r.colors.body}"><small>${l.name}</small></button>`).join('');
  $('.g-glow').innerHTML = [null, ...GLOWS].map(g => `<button class="sw2 ${profile.glow === g ? 'sel' : ''}" data-glow="${g || ''}" title="${g ? g : 'FACTORY'}" style="background:${g || r.colors.glow};${g ? '' : 'outline:2px dashed #fff8;outline-offset:-6px'}"></button>`).join('');
  $('.g-callsign').value = profile.name;
  view.setShowcase(ro.id, liveryOf(profile));
}
$('.g-prev').onclick = () => cycle(-1);
$('.g-next').onclick = () => cycle(1);
function cycle(d) { const i = ROSTER.findIndex(r => r.id === profile.rideId); profile.rideId = ROSTER[(i + d + ROSTER.length) % ROSTER.length].id; save(); Audio.play('ui'); renderGarage(); }
$('.g-liv').addEventListener('click', e => { const b = e.target.closest('[data-liv]'); if (b) { profile.livery = b.dataset.liv; save(); renderGarage(); } });
$('.g-glow').addEventListener('click', e => { const b = e.target.closest('[data-glow]'); if (b) { profile.glow = b.dataset.glow || null; save(); renderGarage(); } });
$('.g-callsign').addEventListener('input', e => { profile.name = (e.target.value.toUpperCase().replace(/[^A-Z0-9 _-]/g, '') || 'ACE').slice(0, 10); save(); });
$('.g-callsign').addEventListener('keydown', e => e.stopPropagation());

/* ---------- map picker (main menu): rebuilds the arena in place, the bot brawl restarts on it ---------- */
function renderMap() {
  const i = ARENAS.indexOf(ARENA);
  $('.mm-name').textContent = ARENA.name; $('.mm-sub').textContent = (ARENA.sub || 'DESERT OUTPOST · SUNSET');
  $('.mm-num').textContent = String(i + 1).padStart(2, '0') + ' / ' + String(ARENAS.length).padStart(2, '0');
}
function cycleMap(d) {
  const i = ARENAS.indexOf(ARENA), next = ARENAS[(i + d + ARENAS.length) % ARENAS.length];
  profile.map = next.id; save(); Audio.play('ui');
  ARENA = next; renderMap();
  const wasAttract = !!S.attract; stopAttract();
  view.setArena(ARENA);
  if (wasAttract || S.screen === 'menu') startAttract();
}
$('.mm-prev').addEventListener('click', e => { e.stopPropagation(); cycleMap(-1); });
$('.mm-next').addEventListener('click', e => { e.stopPropagation(); cycleMap(1); });
renderMap();

/* ---------- settings ---------- */
let settingsFrom = 'menu';
function settings() { settingsFrom = S.screen; show('settings'); syncSeg(); }
function syncSeg() { $$('.seg').forEach(s => $$('button', s).forEach(b => b.classList.toggle('sel', String(profile[s.dataset.opt]) === b.dataset.v))); }
$$('.seg').forEach(s => s.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const k = s.dataset.opt; profile[k] = k === 'quality' || k === 'map' ? b.dataset.v : +b.dataset.v; save(); syncSeg(); Audio.play('ui');
  if (k === 'quality') report('graphics change applies after a reload');
  if (k === 'autoDrive') input.auto = !!profile.autoDrive;
}));

/* ---------- match ---------- */
function play() {
  stopAttract(); view.clearShowcase();
  if (S.match) view.clearMatch();
  const dur = +(Q_.get('seconds') || profile.duration);
  S.match = new Match({ arena: ARENA, player: { rideId: profile.rideId, name: profile.name, livery: liveryOf(profile) }, bots: profile.bots, duration: dur, skill: profile.skill });
  view.bindMatch(S.match);
  view.cam.yaw = S.match.player.yaw;
  hud.reset(S.match);
  S.paused = false; S.resultsShown = false;
  Audio.music('race'); Audio.play('beep');
  show('hud');
}
function pause(on) {
  if (!S.match || S.match.state === 'over') return;
  S.paused = on; Audio.paused = on;
  show(on ? 'pause' : 'hud');
}
input.onPause = () => { if (S.screen === 'hud' || S.screen === 'pause') pause(!S.paused); };
document.addEventListener('visibilitychange', () => { if (document.hidden && S.screen === 'hud' && !S.net) pause(true); });

function results() {
  const res = S.match.results(), me = res.find(r => r.isPlayer);
  const suf = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
  $('.r-place').innerHTML = (me.place === 1 ? 'VICTORY!' : suf(me.place) + ' PLACE') + `<small>${me.kills} KO · ${me.deaths} DOWN · ${me.dmg} DAMAGE</small>`;
  $('.r-table tbody').innerHTML = res.map(r => `<tr class="${r.isPlayer ? 'me' : ''}"><td>${r.place}</td><td>${r.name}</td><td>${ride(r.rideId).name}</td><td>${r.kills}</td><td>${r.deaths}</td><td>${r.dmg}</td></tr>`).join('');
  const guest = S.net && S.net.role === 'guest';
  $('.r-again').hidden = guest; $('.r-wait').textContent = guest ? 'Waiting for the host to start a rematch…' : S.net ? 'Rematch starts a new round for everyone in the room.' : '';
  Audio.play(me.place === 1 ? 'go' : 'warn');
  show('results');
  window.__lastResults = res;
}

/* ---------- online: rooms over WebRTC (src/net) ---------- */
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const me = () => ({ name: profile.name, rideId: profile.rideId, livery: liveryOf(profile) });
const roomUrl = code => location.origin + location.pathname + '?room=' + code;
function netStatus(t, err) { $$('.o-status').forEach(e => { e.textContent = t || ''; e.classList.toggle('err', !!err); }); }
function leaveNet() { if (S.net) { S.net.close(); S.net = null; } S.netEv = []; }
function online(code) {
  leaveNet();
  $('.o-choose').hidden = false; $('.o-lobby').hidden = true; $('.o-start').hidden = true; netStatus('');
  show('online');
  if (code) { $('.o-code').value = code; joinRoom(); }
}
function lobbyUI(pilots) {
  $('.o-choose').hidden = true; $('.o-lobby').hidden = false;
  const rows = pilots.map(p => `<li class="${p.host ? 'host' : ''}">${esc(p.name)}<small>${p.host ? 'HOST · ' : ''}${esc((RR.Registry.has('ride', p.rideId) ? ride(p.rideId).name : 'SAUCER'))}</small></li>`);
  for (let i = pilots.length; i <= MAX_GUESTS; i++) rows.push('<li class="empty">Open seat · a bot plays here</li>');
  $('.o-list').innerHTML = rows.join('');
}
function hostRoom() {
  leaveNet(); const n = S.net = new Net();
  netStatus('Creating room…');
  n.on.open = code => { $('.o-roomcode').textContent = code; $('.o-url').value = roomUrl(code); $('.o-start').hidden = false; lobbyUI(n.pilots()); netStatus('Send the link (or the code) to your friends, then start the match.'); };
  n.on.lobby = p => { lobbyUI(p); if (S.screen === 'online') netStatus(p.length > 1 ? p[p.length - 1].name + ' joined. Start when everyone is in.' : 'Waiting for friends…'); };
  n.on.left = g => { netStatus(g.name + ' left the room.'); if (S.match && S.match.W.byId(g.id)) { S.match.brains[g.id] = makeBrain(0.6, 9); hud.feedLine('<span class="k">' + esc(g.name) + '</span> left · a bot takes over'); } };
  n.on.error = m => netStatus(m, true);
  n.host(me());
}
function joinRoom() {
  const code = $('.o-code').value.trim().toUpperCase();
  if (!/^[A-Z0-9]{5}$/.test(code)) { netStatus('Enter the 5-letter room code.', true); return; }
  leaveNet(); const n = S.net = new Net();
  netStatus('Joining room ' + code + '…');
  n.on.joined = c => { $('.o-roomcode').textContent = c; $('.o-url').value = roomUrl(c); netStatus('You are in. Waiting for the host to start…'); };
  n.on.lobby = p => lobbyUI(p);
  n.on.start = cfg => startNetMatch(cfg);
  n.on.snap = s => { if (S.match && S.match.net) applySnapshot(S.match, s); };
  const lost = m => { leaveNet(); if (S.match) { view.clearMatch(); S.match = null; startAttract(); } $('.o-choose').hidden = false; $('.o-lobby').hidden = true; show('online'); netStatus(m, true); };
  n.on.error = lost;
  n.on.closed = () => lost('Disconnected from the host.');
  n.join(code, me());
}
function startHosted() {
  const n = S.net; if (!n || n.role !== 'host') return;
  const cfg = { map: ARENA.id, seed: 1 + Math.floor(Math.random() * 65000), bots: Math.max(1, profile.bots - n.guests.length), duration: profile.duration, skill: profile.skill,
    host: me(), guests: n.guests.map(g => ({ id: g.id, name: g.name, rideId: g.rideId, livery: g.livery })) };
  for (const { conn, g } of n.conns.values()) if (conn.open) conn.send({ t: 'start', cfg: Object.assign({ you: g.id }, cfg) });
  startNetMatch(cfg);
}
/* both sides build the same match from the same config; the guest then only mirrors the host */
function startNetMatch(cfg) {
  if (cfg.map !== ARENA.id) { ARENA = arenaById(cfg.map); view.setArena(ARENA); }
  stopAttract(); view.clearShowcase();
  if (S.match) view.clearMatch();
  const M = new Match({ arena: ARENA, player: cfg.host, guests: cfg.guests, bots: cfg.bots, duration: cfg.duration, seed: cfg.seed, skill: cfg.skill });
  if (cfg.you) { M.net = true; M.brains = {}; M.player.isPlayer = false; M.player = M.W.byId(cfg.you); M.player.isPlayer = true; }
  S.match = M; S.netEv = []; S.netT = 0;
  view.bindMatch(M); view.cam.yaw = M.player.yaw;
  hud.reset(M);
  S.paused = false; S.resultsShown = false;
  Audio.music('race'); Audio.play('beep');
  show('hud');
}

/* ---------- buttons ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  RR.Sound && RR.Sound.init && RR.Sound.init();
  const a = b.dataset.act;
  if (a !== 'play') Audio.play('ui');
  if (a === 'play') { if (S.net) { if (S.net.role === 'host') startHosted(); } else play(); }
  else if (a === 'online') online();
  else if (a === 'host') hostRoom();
  else if (a === 'join') joinRoom();
  else if (a === 'start') startHosted();
  else if (a === 'copy') { const u = $('.o-url'); u.select(); (navigator.clipboard ? navigator.clipboard.writeText(u.value) : Promise.reject()).then(() => netStatus('Link copied. Send it to your friends.'), () => { document.execCommand('copy'); netStatus('Link copied.'); }); }
  else if (a === 'leave') { leaveNet(); toMenu(); }
  else if (a === 'garage') garage();
  else if (a === 'settings') settings();
  else if (a === 'back') { if (S.screen === 'settings' && settingsFrom === 'garage') garage(); else toMenu(); }
  else if (a === 'menu') { leaveNet(); toMenu(); }
  else if (a === 'pause') pause(true);
  else if (a === 'resume') pause(false);
  else if (a === 'quit') { S.paused = false; Audio.paused = false; leaveNet(); toMenu(); }
});

/* ---------- loop: fixed 60 Hz simulation, render every frame ---------- */
const STEP = 1 / 60;
let acc = 0, last = performance.now(), fpsN = 0, fpsT = 0;
window.__fps = 0;
/* the simulation half of a frame (also run by the background ticker when an online host's tab is hidden) */
function simulate(dt) {
  const M = S.match || S.attract;
  if (!M) { acc = 0; return null; }
  if (S.match && S.match.net) { // online guest: predict our own saucer, mirror everyone else
    acc += dt; let n = 0;
    while (acc >= STEP && n < 6) {
      const cmd = input.read(); Audio.throttle = cmd.throttle || 0;
      predictSelf(S.match, STEP, cmd);
      S.net.sendCmd(cmd);
      acc -= STEP; n++;
    }
    if (n >= 6) acc = 0;
    smooth(S.match, dt);
  } else if (!(S.match && S.paused && !S.net)) {
    acc += dt; let n = 0;
    while (acc >= STEP && n < 6) {
      let cmd = input.read();
      if (S.autoplay && S.match) cmd = aiControl(S.match.W, S.match.player, S.autoBrain, STEP);
      Audio.throttle = cmd.throttle || 0;
      M.step(STEP, cmd, S.net && S.match ? S.net.cmds : undefined);
      acc -= STEP; n++;
    }
    if (n >= 6) acc = 0;
  } else { acc = 0; return null; }
  const ev = M.W.events; M.W.events = [];
  if (S.net && S.net.role === 'host' && S.match) { // online host: stream the world ~30 times a second
    S.netEv.push(...ev); S.netT += dt;
    if (S.netT >= 1 / 30) { S.netT = 0; S.net.sendSnap(snapshot(S.match, S.netEv, S.net.acks)); S.netEv = []; }
  }
  return ev;
}
/* a hidden tab gets ~1 animation frame a second; an online host must keep the match running, so a worker
   timer (not throttled like page timers) drives simulate() whenever animation frames stop arriving */
let lastFrame = performance.now(), lastTick = performance.now();
const ticker = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 1000 / 60);'], { type: 'text/javascript' })));
ticker.onmessage = () => {
  const now = performance.now(), dt = Math.min(0.1, (now - lastTick) / 1000); lastTick = now;
  if (S.net && S.net.role === 'host' && S.match && now - lastFrame > 120) simulate(dt);
};

function loop(now) {
  requestAnimationFrame(loop);
  let dt = Math.min(0.1, (now - last) / 1000); last = now; lastFrame = performance.now(); lastTick = lastFrame;
  fpsN++; fpsT += dt; if (fpsT >= 1) { window.__fps = fpsN / fpsT; fpsN = 0; fpsT = 0; }
  const focus = S.match ? S.match.player : null;
  const ev = simulate(dt);
  if (ev) {
    view.onEvents(ev, focus, S.match ? Audio : { at() {}, play() {} });
    if (S.match) hud.onEvents(ev, focus);
  }
  if (S.screen === 'garage') view.spinShowcase(dt);
  const C = view.camera;
  Audio.listener.x = C.position.x; Audio.listener.z = C.position.z; Audio.listener.yaw = view.cam.yaw;
  if (S.match) { Audio.listener.x = focus.x; Audio.listener.z = focus.z; }
  view.frame(dt, focus, { mode: S.screen === 'garage' ? 'showcase' : S.match ? 'chase' : 'attract' });
  if (S.match) {
    hud.update(S.match, focus);
    if (S.net) hud.netLine(S.net.role === 'host' ? 'HOST · ' + S.net.guests.length + (S.net.guests.length === 1 ? ' FRIEND' : ' FRIENDS') : 'PING ' + Math.round(S.match.rtt || 0) + ' MS');
    Audio.update(dt, S.match, focus, false);
    if (S.match.state === 'over' && !S.resultsShown) { S.resultsShown = true; setTimeout(results, 1600); hud.bigText('TIME!'); }
  } else Audio.update(dt, null, null, true);
}

/* test hooks (tools/playtest.js) */
window.__ufo = { S, view, profile, input, play, garage, toMenu, settings, results, Q, online, hostRoom, joinRoom, startHosted };

setLoad(1);
await new Promise(r => setTimeout(r, 150));
toMenu();
const scr = Q_.get('screen');
if (Q_.get('room')) online(Q_.get('room').toUpperCase().slice(0, 5)); else if (scr === 'garage') garage(); else if (scr === 'settings') settings(); else if (Q_.has('autoplay')) play();
requestAnimationFrame(t => { last = t; loop(t); });
