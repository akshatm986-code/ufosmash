/* The UFO roster: Cosmic Detour's saucers (reuse/rides_ufo.js, RR.def('ride')), re-cast as combat
   machines. Names, stats (sum 36), palettes and hum signatures are Road Fury's; this file picks the
   arena line-up, gives each a combat ROLE and a battle livery (darker, worn paint over the same
   design), and converts the six stats into arena physics. */
const RR = globalThis.RR;

// arena line-up, in garage order (the toy-looking cartoon/organic saucers stay in Cosmic Detour)
export const ROSTER = [
  { id: 'ufo_military',   role: 'ENFORCER',   unlock: 0 },
  { id: 'ufo_classic',    role: 'ALL-ROUNDER', unlock: 0 },
  { id: 'ufo_rustbucket', role: 'BRAWLER',    unlock: 0 },
  { id: 'ufo_neon',       role: 'GUNSHIP',    unlock: 0 },
  { id: 'ufo_scientific', role: 'INTERCEPTOR', unlock: 0 },
  { id: 'ufo_wraith',     role: 'STALKER',    unlock: 0 },
  { id: 'ufo_mothership', role: 'JUGGERNAUT', unlock: 0 },
  { id: 'ufo_prism',      role: 'SKIRMISHER', unlock: 0 },
  { id: 'ufo_sovereign',  role: 'DUELIST',    unlock: 0 },
  { id: 'ufo_atomic',     role: 'BOMBER',     unlock: 0 }
].filter(r => RR.Registry.has('ride', r.id));

export function ride(id) { return RR.Registry.get('ride', id); }

/* six stats (1..10) -> arena physics */
export function physicsOf(stats) {
  const s = Object.assign({ speed: 6, accel: 6, handling: 6, armor: 6, weapon: 6, boost: 6 }, stats);
  return {
    maxSpeed: 18 + s.speed * 1.4,            // m/s   (6 -> 26.4)
    accel: 25 + s.accel * 3.8,               // m/s^2
    turnRate: 2.2 + s.handling * 0.22,       // rad/s
    grip: 2.6 + s.handling * 0.35,           // lateral slide damping (low = drifty)
    maxHp: Math.round(64 + s.armor * 5),     // 6 armour -> 94 HP, 9 -> 109
    armorMul: 1.12 - s.armor * 0.025,        // incoming damage multiplier
    dmgMul: 0.85 + s.weapon * 0.03,          // outgoing damage multiplier
    boostRegen: 0.11 + s.boost * 0.018,      // boost meter / s
    mass: 0.8 + s.armor * 0.07,              // knockback resistance
    radius: 1.7
  };
}

/* livery presets for the garage (battle paint); null = the saucer's own Road Fury colours */
export const LIVERIES = [
  { id: 'stock',     name: 'FACTORY',   body: null },
  { id: 'bubblegum', name: 'BUBBLEGUM', body: '#ff7ad8' },
  { id: 'mint',      name: 'MINT',      body: '#6affc8' },
  { id: 'grape',     name: 'GRAPE',     body: '#9a6aff' },
  { id: 'sunburst',  name: 'SUNBURST',  body: '#ffc629' },
  { id: 'sky',       name: 'SKY',       body: '#5ad8ff' },
  { id: 'lime',      name: 'LIME',      body: '#a8ff4a' },
  { id: 'tangerine', name: 'TANGERINE', body: '#ff8a3a' },
  { id: 'chrome',    name: 'CHROME',    body: '#d8dde6' },
  { id: 'stealth',   name: 'STEALTH',   body: '#3a3f46' }
];
export const GLOWS = ['#3fe0ff', '#ff4fd8', '#8cff2a', '#ffc629', '#b45cff', '#ff6a1a'];
