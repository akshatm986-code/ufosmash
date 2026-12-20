/* Online play, transport side: peer-to-peer WebRTC data channels through PeerJS (vendor/peerjs). The free
   PeerJS cloud broker only introduces the browsers; game traffic then flows directly between them.
   Rooms: the host's peer id is 'ufosmash-<CODE>'; friends connect to it with the 5-letter code.
   Messages: guest -> host  hello {name, rideId, livery} | cmd {c}
             host -> guest  lobby {pilots} | start {cfg} | snap {...} | bye */
const PREFIX = 'ufosmash-v1-';
const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const ICE = { iceServers: [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
  { urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
  { urls: 'turn:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' }
] };
export const MAX_GUESTS = 3;
export const newCode = () => Array.from({ length: 5 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join('');

export class Net {
  constructor() { this.role = null; this.peer = null; this.conns = new Map(); this.guests = []; this.cmds = {}; this.acks = {}; this.on = {}; this.code = ''; }
  emit(type, data) { const f = this.on[type]; if (f) f(data); }
  get Peer() { const P = globalThis.peerjs && globalThis.peerjs.Peer; if (!P) throw new Error('PeerJS failed to load'); return P; }

  /* ---- host ---- */
  host(me, tries = 0) {
    this.role = 'host'; this.me = me; this.code = newCode();
    const peer = this.peer = new this.Peer(PREFIX + this.code, { config: ICE, debug: 1 });
    peer.on('open', () => this.emit('open', this.code));
    peer.on('error', e => {
      if (e.type === 'unavailable-id' && tries < 4) { peer.destroy(); this.host(me, tries + 1); return; }
      this.emit('error', e.type === 'network' || e.type === 'server-error' ? 'Cannot reach the matchmaking server. Check your connection.' : 'Connection error: ' + e.type);
    });
    peer.on('connection', conn => {
      if (this.guests.length >= MAX_GUESTS || this.locked) { conn.on('open', () => { conn.send({ t: 'full' }); setTimeout(() => conn.close(), 300); }); return; }
      conn.on('data', m => this.hostMsg(conn, m));
      conn.on('close', () => this.dropGuest(conn));
      conn.on('error', () => this.dropGuest(conn));
    });
  }
  hostMsg(conn, m) {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'hello' && !this.conns.has(conn.peer)) {
      const id = 'guest' + (this.guests.reduce((a, g) => Math.max(a, +g.id.slice(5)), 0) + 1);
      const g = { id, peer: conn.peer, name: String(m.name || 'FRIEND').toUpperCase().replace(/[^A-Z0-9 _-]/g, '').slice(0, 10) || 'FRIEND', rideId: m.rideId, livery: m.livery || {} };
      this.conns.set(conn.peer, { conn, g }); this.guests.push(g);
      this.sendLobby(); this.emit('lobby', this.pilots());
    } else if (m.t === 'cmd') {
      const c = this.conns.get(conn.peer); if (c) { this.cmds[c.g.id] = m.c || {}; this.acks[c.g.id] = m.ts; }
    }
  }
  dropGuest(conn) {
    const c = this.conns.get(conn.peer); if (!c) return;
    this.conns.delete(conn.peer); this.guests = this.guests.filter(g => g !== c.g); delete this.cmds[c.g.id];
    this.emit('left', c.g); this.sendLobby(); this.emit('lobby', this.pilots());
  }
  pilots() { return [{ id: 'player', name: this.me.name, rideId: this.me.rideId, host: true }, ...this.guests]; }
  sendLobby() { this.broadcast({ t: 'lobby', pilots: this.pilots() }); }
  broadcast(m) { for (const { conn } of this.conns.values()) if (conn.open) conn.send(m); }
  /* snapshots: a congested link skips one rather than queueing stale state (returns false if any skipped) */
  sendSnap(m) { let all = true; for (const { conn } of this.conns.values()) { if (!conn.open) continue; const dc = conn.dataChannel; if (dc && dc.bufferedAmount > 96000) { all = false; continue; } conn.send(m); } return all; }

  /* ---- guest ---- */
  join(code, me) {
    this.role = 'guest'; this.code = code.toUpperCase();
    const peer = this.peer = new this.Peer(undefined, { config: ICE, debug: 1 });
    let opened = false;
    const fail = setTimeout(() => { if (!opened) this.emit('error', 'Room ' + this.code + ' not found (or it is behind a strict firewall).'); }, 15000);
    peer.on('open', () => {
      const conn = this.conn = peer.connect(PREFIX + this.code, { reliable: true, serialization: 'json' });
      conn.on('open', () => { opened = true; clearTimeout(fail); conn.send({ t: 'hello', name: me.name, rideId: me.rideId, livery: me.livery }); this.emit('joined', this.code); });
      conn.on('data', m => {
        if (!m || typeof m !== 'object') return;
        if (m.t === 'lobby') this.emit('lobby', m.pilots);
        else if (m.t === 'start') this.emit('start', m.cfg);
        else if (m.t === 'snap') this.emit('snap', m);
        else if (m.t === 'full') this.emit('error', 'That room is full.');
        else if (m.t === 'bye') this.emit('error', 'The host closed the room.');
      });
      conn.on('close', () => this.emit('closed'));
    });
    peer.on('error', e => { clearTimeout(fail); this.emit('error', e.type === 'peer-unavailable' ? 'Room ' + this.code + ' not found. Check the code.' : 'Connection error: ' + e.type); });
  }
  sendCmd(c) { if (this.conn && this.conn.open) this.conn.send({ t: 'cmd', c: { throttle: c.throttle, turn: c.turn, fire: c.fire, boost: c.boost }, ts: Math.round(performance.now()) }); }

  close() {
    try { if (this.role === 'host') this.broadcast({ t: 'bye' }); } catch (e) { /* closing anyway */ }
    setTimeout(() => { try { this.peer && this.peer.destroy(); } catch (e) { /* already gone */ } }, 150);
    this.on = {}; this.role = null;
  }
}
