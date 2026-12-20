/* SYNCED from roadfury25d/js/data/weapons.js by tools/sync-reuse.js. DO NOT EDIT: change the source and re-sync. */
/* V3 CAPSULES (refs/V3_HOVER_SPEC.md sections 7-12). Melee, molotovs and the
   pistol are gone; every pickup on the road is now a 2D energy capsule.

   type:   'weapon'  -> carried in one of 4 slots, fired forward with Q / E
           'defence' -> applied the moment it is collected (ARMOR, REPAIR)
           'boost'   -> NITRO: adds a stored charge, fired with SHIFT
           'extra'   -> optional power-ups, rare (weight 2), applied on pickup
   weight: how often it is placed on the road (relative)
   color / color2: capsule shell + glow, projectile colour (distinct per weapon)
   glyph:  the symbol painted on the capsule and the HUD slot (js/game/combat.js)
   sound:  RR.Sound id played when it fires / is collected

   Weapons: charges (base, scaled by the ride's WEAPON stat), dmg (per hit,
   scaled by the WEAPON stat), cool (s between shots), range (world units
   ahead; 285 u = 1 m), speed (projectile speed relative to the shooter). */
(function () {
  const W = (id, d) => RR.def('capsule', id, Object.assign({ id, type: 'weapon' }, d));

  // --- weapons (7) ---
  W('laser', { name: 'LASER', short: 'LASER', charges: 6, dmg: 9, cool: 0.26, range: 7000, speed: 16000, color: '#ff3a22', color2: '#ffc2a0', glyph: 'laser', sound: 'laser', weight: 16, prio: 2 });
  W('laserBurst', { name: 'LASER BURST', short: 'BURST', charges: 4, dmg: 4.5, burst: 3, burstGap: 0.07, cool: 0.5, range: 3600, speed: 14000, color: '#ff8a12', color2: '#ffe0a0', glyph: 'burst', sound: 'laserBurst', weight: 9, prio: 3 });
  W('plasma', { name: 'PLASMA SHOT', short: 'PLASMA', charges: 3, dmg: 22, cool: 0.8, range: 7000, speed: 6200, color: '#a64dff', color2: '#e6c8ff', glyph: 'plasma', sound: 'plasma', weight: 8, prio: 4 });
  // WATER BLASTER: a sustained forward water jet (1.5 s per charge); soaks the target (knockback + slow + drips)
  W('waterBlaster', { name: 'WATER BLASTER', short: 'WATER', charges: 2, dps: 24, dur: 1.5, cool: 0.4, range: 4600, soak: 2.2, color: '#1fa8e8', color2: '#dff8ff', glyph: 'drop', sound: 'water', weight: 6, prio: 4, jet: true });
  W('homing', { name: 'HOMING BOLT', short: 'HOMING', charges: 3, dmg: 15, cool: 0.7, range: 8500, speed: 6500, color: '#8cff2a', color2: '#e4ffc0', glyph: 'homing', sound: 'homing', weight: 7, prio: 5, homing: true });
  W('arc', { name: 'ARC PULSE', short: 'ARC', charges: 3, dmg: 7, emp: 1.5, cool: 0.9, range: 4200, color: '#5ab8ff', color2: '#e0f2ff', glyph: 'arc', sound: 'arc', weight: 6, prio: 3, hitscan: true });
  W('blast', { name: 'ENERGY BLAST', short: 'BLAST', charges: 2, dmg: 36, radius: 0.2, cool: 1.2, range: 7000, speed: 5200, color: '#ffd92a', color2: '#fffbe0', glyph: 'blast', sound: 'blast', weight: 4, prio: 6, heavy: true });

  // --- defence / boost ---
  W('armor', { type: 'defence', name: 'ARMOR', short: 'ARMOR', dur: 5, factor: 0.45, color: '#2f7dff', color2: '#cfe2ff', glyph: 'shield', sound: 'armorOn', weight: 7 });
  W('repair', { type: 'defence', name: 'REPAIR', short: 'REPAIR', pct: 0.25, color: '#2fd060', color2: '#d4ffe0', glyph: 'cross', sound: 'repair', weight: 13 }); // was 7: the owner asked for more health capsules (~1.7x the share; plus the low-hull top-up in combat.js RR.Capsules)
  W('nitro', { type: 'boost', name: 'NITRO', short: 'NITRO', color: '#ffab12', color2: '#fff0c0', glyph: 'nitro', sound: 'capsule', weight: 10 });

  // --- optional extras (rare: they must not overwhelm the basics) ---
  W('overcharge', { type: 'extra', name: 'ENERGY OVERCHARGE', short: 'OVERCHG', dur: 8, mul: 1.35, color: '#ff2f6d', color2: '#ffd0dc', glyph: 'overcharge', sound: 'overcharge', weight: 2 });
  W('emp', { type: 'extra', name: 'EMP PULSE', short: 'EMP', dmg: 6, emp: 1.8, reach: 2400, lat: 0.7, color: '#22f0ff', color2: '#d0fcff', glyph: 'emp', sound: 'emp', weight: 2 });
  W('breaker', { type: 'extra', name: 'SHIELD BREAKER', short: 'BREAKER', dur: 10, color: '#d4203a', color2: '#ffc0c8', glyph: 'breaker', sound: 'capsule', weight: 2 });
  W('cooldown', { type: 'extra', name: 'COOLDOWN CELL', short: 'COOL', dur: 8, mul: 0.5, color: '#7ae8d8', color2: '#e0fffa', glyph: 'snow', sound: 'capsule', weight: 2 });
  W('magnet', { type: 'extra', name: 'MAGNETIC PICKUP', short: 'MAGNET', dur: 8, color: '#b8bfcc', color2: '#ffffff', glyph: 'magnet', sound: 'capsule', weight: 2 });

  RR.CAPSULE_IDS = RR.Registry.ids('capsule');
  RR.WEAPON_IDS = RR.CAPSULE_IDS.filter(id => RR.Registry.get('capsule', id).type === 'weapon');
})();
