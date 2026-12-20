/* The arena arsenal. Built ON TOP of Road Fury's capsule registry (reuse/weapons.js, RR.def('capsule'))
   so names, colours, glyphs, sounds and pickup weights come from Cosmic Detour; this file only adds
   the arena numbers (metres, m/s, a 100-HP scale) and the two new items the arena needs (MINES, the
   always-on PULSE CANNON).

   kind: 'shot' projectile (optional splash / freeze) | 'homing' missile | 'gun' automatic bullets
         | 'flame' short cone that sets targets alight | 'mine' dropped proximity mine | 'nuke' dropped warhead,
         fused, huge blast that line-of-sight cover blocks | 'shield' | 'repair' | 'nitro'
         | 'blades' three swords orbit the saucer for a few seconds: contact damage + knockback, they cut shots down */
const RR = globalThis.RR;

// arena-only capsules, registered into the SAME registry so the reused painter can draw them
const NEW = {
  mine:    { type: 'weapon', name: 'PROX MINES', short: 'MINES', color: '#ff5a1f', color2: '#ffd2b0', glyph: 'mine', sound: 'blast', weight: 8 },
  rocket:  { type: 'weapon', name: 'ROCKETS', short: 'ROCKETS', color: '#ff4a2a', color2: '#ffe2a0', glyph: 'rocket', sound: 'blast', weight: 11 },
  minigun: { type: 'weapon', name: 'MACHINE GUN', short: 'GUN', color: '#ffd23a', color2: '#fff4c0', glyph: 'burst', sound: 'laser', weight: 11 },
  flame:   { type: 'weapon', name: 'FLAMETHROWER', short: 'FLAME', color: '#ff7a1a', color2: '#ffe08a', glyph: 'flame', sound: 'water', weight: 8 },
  freeze:  { type: 'weapon', name: 'CRYO BOMB', short: 'FREEZE', color: '#5ad8ff', color2: '#e8fbff', glyph: 'snow', sound: 'plasma', weight: 8 },
  nuke:    { type: 'weapon', name: 'NUKE', short: 'NUKE', color: '#c8ff2a', color2: '#ffffff', glyph: 'nuke', sound: 'warn', weight: 3 },
  blades:  { type: 'extra', name: 'ORBIT BLADES', short: 'BLADES', color: '#d8e2ec', color2: '#35d6ff', glyph: 'blades', sound: 'capsule', weight: 7 }
};
for (const [id, d] of Object.entries(NEW)) if (!RR.Registry.has('capsule', id)) RR.def('capsule', id, d);

/* arena tuning per capsule id (merged over the Road Fury def). The pool is Smash Karts-shaped: a few
   clear, punchy weapons + three utilities. Hold FIRE for the machine gun and the flamethrower. */
const ARENA = {
  rocket:  { kind: 'shot',   charges: 2,  dmg: 44, cool: 0.6,  speed: 78, life: 1.0, radius: 0.9, knock: 26, splash: 6, label: 'ROCKETS' },
  homing:  { kind: 'homing', charges: 3,  dmg: 26, cool: 0.4,  speed: 64, life: 1.9, radius: 0.7, knock: 18, splash: 4, turn: 4.2, lock: 60, label: 'MISSILES', name: 'HOMING MISSILES', weight: 10 },
  minigun: { kind: 'gun',    charges: 45, dmg: 3.2, cool: 0.07, speed: 150, life: 0.4, radius: 0.45, knock: 1.4, spread: 0.05, label: 'MACHINE GUN' },
  mine:    { kind: 'mine',   charges: 3,  dmg: 36, cool: 0.45, splash: 6, knock: 26, trigger: 3.6, arm: 0.7, life: 30, label: 'MINES' },
  flame:   { kind: 'flame',  charges: 40, dmg: 1.6, cool: 0.075, range: 11, cone: 0.42, burn: 2.6, burnDps: 7, knock: 0.6, label: 'FLAMETHROWER' },
  freeze:  { kind: 'shot',   charges: 2,  dmg: 8,  cool: 0.7,  speed: 72, life: 0.85, radius: 0.9, knock: 4, splash: 6.5, freeze: 2.4, label: 'CRYO BOMB' },
  nuke:    { kind: 'nuke',   charges: 1,  dmg: 150, cool: 1, fuse: 3.2, splash: 26, knock: 40, label: 'NUKE' },
  armor:   { kind: 'shield', dur: 5, label: 'SHIELD', name: 'ENERGY SHIELD' },
  blades:  { kind: 'blades', dur: 8, radius: 3.2, spin: 6.5, dmg: 11, hitCd: 0.32, knock: 16, label: 'BLADES' },
  repair:  { kind: 'repair', pct: 0.4, label: 'REPAIR' },
  nitro:   { kind: 'nitro',  label: 'NITRO' }
};
export const PICKUP_IDS = Object.keys(ARENA);

// always-available default weapon (new; not a pickup)
export const CANNON = { id: 'cannon', kind: 'shot', name: 'PULSE CANNON', short: 'CANNON', label: 'CANNON', dmg: 6.5, cool: 0.24, speed: 110, life: 0.55, radius: 0.5, knock: 2.5, color: '#ff7a1a', color2: '#ffe0b0', sound: 'laser', glyph: 'laser' };

const cache = {};
export function weapon(id) {
  if (id === 'cannon') return CANNON;
  if (cache[id]) return cache[id];
  const base = RR.Registry.get('capsule', id);
  return (cache[id] = Object.assign({}, base, ARENA[id], { id }));
}
export const isWeapon = id => ['shot', 'burst', 'homing', 'arc', 'mine', 'gun', 'flame', 'nuke'].includes(weapon(id).kind);

/* weighted pick using the Road Fury pickup weights (repair is boosted there on the owner's request) */
export function rollPickup(rand) {
  const list = PICKUP_IDS.map(id => [id, weapon(id).weight || 1]);
  let t = rand() * list.reduce((s, [, w]) => s + w, 0);
  for (const [id, w] of list) { t -= w; if (t <= 0) return id; }
  return list[0][0];
}
