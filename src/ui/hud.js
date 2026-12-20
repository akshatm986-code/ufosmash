/* In-match HUD (DOM, edges only). Weapon icons are Cosmic Detour's painted capsules. */
import { weapon } from '../data/arsenal.js';
import { capsuleTexture } from '../render/fx.js';

const $ = (s, r = document) => r.querySelector(s);
const fmt = t => { const s = Math.max(0, Math.ceil(t)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const STREAK = { 2: 'DOUBLE SMASH', 3: 'TRIPLE SMASH', 4: 'RAMPAGE', 5: 'UNSTOPPABLE', 6: 'ARENA GOD' };

export class HUD {
  constructor(view) {
    this.view = view;
    this.el = $('#hud');
    this.hp = $('.h-hp i'); this.name = $('.h-name'); this.status = $('.h-status');
    this.timer = $('.h-timer b'); this.timerSub = $('.h-timer small'); this.net = $('.h-net');
    this.board = $('.h-board'); this.feed = $('.h-feed');
    this.boost = [...document.querySelectorAll('.h-boost i')];
    this.boost.forEach(i => (i.innerHTML = '<b></b>'));
    this.wCanvas = $('.h-weapon canvas'); this.wName = $('.hw-name'); this.wPips = $('.hw-pips');
    this.center = $('.h-center'); this.msg = $('.h-msg'); this.hit = $('.h-hit'); this.tags = $('.h-tags');
    this.vig = $('#vignette');
    this.tagEls = new Map();
    this.last = {};
  }
  netLine(t) { if (t !== this.lastNet) { this.lastNet = t; this.net.textContent = t; } }
  reset(match) {
    this.lastNet = null; if (this.net) this.net.textContent = '';
    this.match = match; this.feed.innerHTML = ''; this.tags.innerHTML = ''; this.tagEls.clear(); this.last = {};
    this.center.textContent = ''; this.msg.innerHTML = '';
  }
  bigText(t) { this.center.textContent = t; this.center.classList.remove('pop'); void this.center.offsetWidth; this.center.classList.add('pop'); clearTimeout(this.cT); this.cT = setTimeout(() => (this.center.textContent = ''), 1100); }
  feedLine(html, cls) { const d = document.createElement('div'); d.className = cls || ''; d.innerHTML = html; this.feed.prepend(d); while (this.feed.children.length > 5) this.feed.lastChild.remove(); setTimeout(() => d.remove(), 4200); }

  onEvents(events, me) {
    for (const e of events) {
      if (e.type === 'kill') {
        const k = e.killer ? e.killer.name : 'THE ARENA', wn = e.wid === 'ram' ? 'RAM' : e.wid === 'zap' ? 'PYLON' : e.wid === 'burn' ? 'FIRE' : e.wid === 'nuke' ? 'NUKE' : e.wid === 'blades' ? 'BLADES' : (weapon(e.wid === 'cannon' ? 'cannon' : e.wid).label || '');
        this.feedLine(`<span class="${e.killer === me ? 'me' : 'k'}">${k}</span> ⟶ ${wn} ⟶ <span class="${e.victim === me ? 'me' : ''}">${e.victim.name}</span>`);
        if (e.killer === me) { this.bigText(STREAK[me.streak] || 'SMASHED!'); this.hit.classList.add('kill'); this.flashHit(); }
      }
      if (e.type === 'hit' && e.src === me && e.t !== me) { this.hit.classList.remove('kill'); this.flashHit(); }
      if (e.type === 'pickup' && e.u === me) this.toast(weapon(e.id).name || weapon(e.id).label, weapon(e.id).color);
      if (e.type === 'go') this.bigText('SMASH!');
      if (e.type === 'tick') { this.center.textContent = e.s; this.center.classList.remove('pop'); void this.center.offsetWidth; this.center.classList.add('pop'); }
    }
  }
  flashHit() { this.hit.classList.remove('on'); void this.hit.offsetWidth; this.hit.classList.add('on'); }
  toast(text, color) { this.msg.innerHTML = `<span class="pick">+ ${text}</span>`; clearTimeout(this.mT); this.mT = setTimeout(() => (this.msg.innerHTML = ''), 1400); }

  update(match, me) {
    const W = match.W;
    // countdown
    if (match.state === 'countdown') { const n = Math.ceil(match.countdown - 0.2); if (n !== this.last.cd && n > 0) { this.last.cd = n; this.center.textContent = n; this.center.classList.remove('pop'); void this.center.offsetWidth; this.center.classList.add('pop'); } }
    // me
    if (this.last.name !== me.name) this.name.textContent = this.last.name = me.name;
    const hpf = Math.max(0, me.hp / me.ph.maxHp);
    this.hp.style.width = (hpf * 100).toFixed(1) + '%'; this.hp.classList.toggle('low', hpf < 0.3);
    const st = [];
    if (me.shieldT > 0) st.push(['SHIELD ' + me.shieldT.toFixed(1), '#35d6ff']);
    if (me.bladeT > 0) st.push(['BLADES ' + me.bladeT.toFixed(1), '#d8e2ec']);
    if (me.overT > 0) st.push(['OVERCHARGE ' + me.overT.toFixed(0), '#ff4b4b']);
    if (me.stunT > 0) st.push(['STUNNED', '#35d6ff']);
    if (me.invulnT > 0 && !me.dead) st.push(['SPAWN SHIELD', '#f4f1ec']);
    const sk = st.map(s => s[0]).join('|');
    if (sk !== this.last.st) { this.last.st = sk; this.status.innerHTML = st.map(([t, c]) => `<span style="color:${c}">${t}</span>`).join(''); }
    // timer
    const tt = fmt(match.timeLeft);
    if (tt !== this.last.tt) { this.last.tt = tt; this.timer.textContent = tt; this.timer.classList.toggle('hot', match.timeLeft <= 30); }
    // leaderboard
    const rows = W.standings();
    const lead = rows[0];
    const bk = rows.map(u => u.id + u.kills + (u.dead ? 'd' : '')).join();
    if (bk !== this.last.bk) {
      this.last.bk = bk;
      this.board.innerHTML = rows.map((u, i) => `<li class="${u === me ? 'me' : ''} ${u.dead ? 'dead' : ''}"><span>${i + 1}</span><span>${u.name}</span><b>${u.kills}</b></li>`).join('');
      const myPlace = rows.indexOf(me) + 1;
      this.timerSub.textContent = myPlace === 1 ? (lead.kills > 0 ? 'YOU LEAD' : '') : `${me.kills} vs ${lead.kills} KO`;
    }
    // boost meter (3 charges)
    this.boost.forEach((i, k) => { const f = Math.max(0, Math.min(1, (me.boost - k * 0.333) / 0.333)); i.firstChild.style.transform = `scaleX(${f})`; i.firstChild.style.transformOrigin = 'left'; i.firstChild.style.opacity = f >= 1 ? 1 : 0.45; });
    // weapon slot
    const wid = me.weapon || 'cannon';
    if (wid !== this.last.wid) {
      this.last.wid = wid;
      const x = this.wCanvas.getContext('2d'); x.clearRect(0, 0, 64, 83);
      const src = capsuleTexture(wid === 'cannon' ? 'laser' : wid).canvas;
      x.globalAlpha = wid === 'cannon' ? 0.45 : 1; x.drawImage(src, 0, 0, 64, 83); x.globalAlpha = 1;
      this.wName.textContent = weapon(wid).label;
      this.wName.style.color = wid === 'cannon' ? '#a9b0c1' : '';
    }
    const pk = wid + me.charges;
    if (pk !== this.last.pk) { this.last.pk = pk; this.wPips.innerHTML = me.weapon ? '<i></i>'.repeat(me.charges) : '<small>∞ PULSE</small>'; }
    // death message
    const dm = me.dead ? Math.ceil(me.respawnT) : 0;
    if (dm !== this.last.dm) {
      this.last.dm = dm;
      if (me.dead) { const k = me.lastHitBy && W.time - me.lastHitT < 6 ? me.lastHitBy.name : null; this.msg.innerHTML = `<span class="big">${k ? 'SMASHED BY ' + k : 'WRECKED'}</span>REBOOTING IN ${dm}`; }
      else if (this.msg.innerHTML.includes('REBOOTING')) this.msg.innerHTML = '';
    }
    // damage vignette
    const hurt = this.view.hurt || 0;
    this.vig.style.opacity = Math.min(1, hurt * 0.9 + (hpf < 0.3 && !me.dead ? 0.35 + 0.15 * Math.sin(performance.now() / 150) : 0));
    // enemy name tags + hp
    for (const u of W.ufos) {
      if (u === me) continue;
      let el = this.tagEls.get(u.id);
      if (!el) { el = document.createElement('div'); el.className = 'ntag'; el.innerHTML = `<span></span><i><b></b></i>`; this.tags.appendChild(el); this.tagEls.set(u.id, el); }
      const s = this.view.toScreen(u.x, u.y + 4.1, u.z), d = Math.hypot(u.x - me.x, u.z - me.z);
      const show = !u.dead && s.on && d < 55;
      el.style.display = show ? '' : 'none';
      if (!show) continue;
      el.style.left = s.x + 'px'; el.style.top = s.y + 'px';
      el.style.opacity = d > 35 ? 0.5 : 1;
      el.classList.toggle('lead', u === lead && u.kills > 0);
      const nm = (u === lead && u.kills > 0 ? '♛ ' : '') + u.name;
      if (el.firstChild.textContent !== nm) el.firstChild.textContent = nm;
      el.querySelector('b').style.width = Math.max(0, u.hp / u.ph.maxHp * 100) + '%';
    }
  }
}
