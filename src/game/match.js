/* A match: the world, its pilots (player + bots), the timer and the end condition.
   Free-for-all deathmatch ("SMASH"): most KOs when the clock runs out wins. Pure logic. */
import { World } from './sim.js';
import { aiControl, makeBrain } from './ai.js';
import { ROSTER, ride } from '../data/roster.js';

export const BOT_NAMES = ['GRINDER', 'SLAGJAW', 'KILN', 'RIVET', 'HAVOC', 'CINDER', 'TORQUE', 'BLITZ', 'CROWBAR', 'FURNACE'];

export class Match {
  constructor({ arena, player, guests = [], bots = 5, duration = 180, seed = Date.now() & 0xffff, skill = 0.6, attract = false }) {
    this.W = new World(arena, { seed });
    this.duration = duration;
    this.timeLeft = duration;
    this.state = attract ? 'live' : 'countdown';
    this.countdown = attract ? 0 : 3.2;
    this.attract = attract;
    this.brains = {};
    const R = this.W.rand;
    if (player) {
      const rd = ride(player.rideId);
      this.player = this.W.addUfo({ id: 'player', name: player.name || 'YOU', rideId: player.rideId, stats: rd.stats, isPlayer: true, spawnIndex: 0, extra: { livery: player.livery } });
    }
    // online friends: driven by commands from the network (Match.step's extra), spread over the spawns
    guests.forEach((g, i) => { const rd = globalThis.RR.Registry.has('ride', g.rideId) ? g.rideId : ROSTER[0].id; this.W.addUfo({ id: g.id, name: g.name, rideId: rd, stats: ride(rd).stats, spawnIndex: 5 + i * 2, extra: { livery: g.livery, remote: true } }); });
    const pool = ROSTER.map(r => r.id).filter(id => !player || id !== player.rideId);
    for (let i = 0; i < bots; i++) {
      const rideId = pool[(i + Math.floor(R() * pool.length)) % pool.length];
      const u = this.W.addUfo({ id: 'bot' + i, name: BOT_NAMES[i % BOT_NAMES.length], rideId, stats: ride(rideId).stats, spawnIndex: (i + 1) * 2 % 10 + (i >= 5 ? 1 : 0) });
      // a spread of skills so every match has someone to beat and someone to fear
      this.brains[u.id] = makeBrain(Math.max(0.2, Math.min(0.95, skill + (i % 3 - 1) * 0.18 + (R() - 0.5) * 0.1)), i + 1);
    }
  }

  /* playerCmd: the local player's command; extra: other externally-driven ufos (future network) */
  step(dt, playerCmd, extra) {
    if (this.state === 'over') return;
    if (this.state === 'countdown') {
      this.countdown -= dt;
      if (this.countdown <= 0) { this.state = 'live'; this.W.emit('go', {}); }
      return; // nobody moves on the grid
    }
    const cmds = Object.assign({}, extra);
    for (const u of this.W.ufos) {
      if (u.isPlayer) cmds[u.id] = playerCmd || {};
      else if (this.brains[u.id]) cmds[u.id] = aiControl(this.W, u, this.brains[u.id], dt);
    }
    this.W.step(dt, cmds);
    if (this.attract) return;
    this.timeLeft -= dt;
    if (this.timeLeft <= 10 && Math.ceil(this.timeLeft) !== Math.ceil(this.timeLeft + dt)) this.W.emit('tick', { s: Math.ceil(this.timeLeft) });
    if (this.timeLeft <= 0) { this.timeLeft = 0; this.state = 'over'; this.W.emit('over', {}); }
  }

  results() {
    return this.W.standings().map((u, i) => ({ place: i + 1, id: u.id, name: u.name, rideId: u.rideId, kills: u.kills, deaths: u.deaths, dmg: Math.round(u.dmgDealt), isPlayer: u.isPlayer }));
  }
}
