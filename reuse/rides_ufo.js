/* SYNCED from roadfury25d/js/data/rides_ufo.js by tools/sync-reuse.js. DO NOT EDIT: change the source and re-sync. */
/* V3 UFO set: 19 single-seat cartoon flying saucers (tools/V3_VEHICLE_SETS.md): the first nine
   (01-09, LV 1-20) and ten later ones (10-19, locked until LV 22-48).
   Same fields as js/data/rides.js (num, name, tag, desc, stats summing to 36,
   colors, hum) plus set: 'ufo'. Painted by RR.paintUfo (js/render/painters/ufoArt.js).

   colors (refs/ufos_sheet.png): body (upper deck), trim (belly bowl), dark (rim
     edge), glow (thruster, belly lamps, rim neon), canopy (dome glass); extras
     per saucer (hazard, stripe, collar, gold, brass, lamp, patch, rust, bump, pus,
     spot, red) are read by ufoArt.js only.
   hum: re-uses the hover-bike audio signatures (sound.js SIG). */
(function () {
  const R = (id, d) => RR.def('ride', id, Object.assign({ set: 'ufo' }, d));

  R('ufo_classic', {
    num: '01', name: 'CLASSIC', tag: 'BALANCED / DEFAULT',
    desc: 'The saucer your grandma saw over the cornfield. Steady, honest, good at everything.',
    stats: { speed: 6, accel: 6, handling: 6, armor: 6, weapon: 6, boost: 6 },
    colors: { body: '#bcc1c7', trim: '#4a5059', dark: '#33373e', glow: '#3fe0ff', canopy: '#7cd2f6', hazard: '#e8b923' },
    hum: 'atlas'
  });
  R('ufo_rustbucket', {
    num: '02', name: 'RUSTBUCKET', tag: 'JUNKER / ROUGH',
    desc: 'Welded from three dead saucers. Shrugs off hits, wheezes uphill, and sometimes coughs.',
    stats: { speed: 5, accel: 5, handling: 4, armor: 9, weapon: 6, boost: 7 },
    unpredictable: true, // gameplay: the sputtering junk engines (same flag as SCRAP)
    colors: { body: '#7a6258', trim: '#3c3430', dark: '#2a2420', glow: '#3ad8ff', canopy: '#7cd2f6', patch: '#7d7f80', rust: '#a8522c', brass: '#c08a32', lamp: '#3ad8ff' },
    hum: 'scrap'
  });
  R('ufo_portal', {
    num: '03', name: 'PORTAL', tag: 'AGILE / LIGHTWEIGHT',
    desc: 'Featherweight cream skimmer with green running lights. Turns on a dime, folds like one too.',
    stats: { speed: 6, accel: 7, handling: 9, armor: 4, weapon: 5, boost: 5 },
    colors: { body: '#ece6d2', trim: '#8f989d', dark: '#4a5157', glow: '#36f0b4', canopy: '#7cd2f6', stripe: '#2fbf8a', collar: '#1f8a72' },
    hum: 'zephyr'
  });
  R('ufo_galactic', {
    num: '04', name: 'GALACTIC', tag: 'PREMIUM / LUXURY',
    desc: 'Polished cream-and-gold cruiser for the discerning abductor. Smooth and quick everywhere.',
    stats: { speed: 7, accel: 6, handling: 7, armor: 6, weapon: 5, boost: 5 },
    colors: { body: '#e6dcc0', trim: '#26231f', dark: '#2a2622', glow: '#ffbe3a', canopy: '#7cd2f6', gold: '#d9a92c' },
    hum: 'orbit'
  });
  R('ufo_military', {
    num: '05', name: 'MILITARY', tag: 'STEALTH / AGGRESSIVE',
    desc: 'Matte black armoured interceptor with red eyes. Heavy plating, slow to wind up.',
    stats: { speed: 6, accel: 4, handling: 5, armor: 9, weapon: 7, boost: 5 },
    colors: { body: '#3c3f46', trim: '#232529', dark: '#1a1b1f', glow: '#ff2b2b', canopy: '#7cd2f6' },
    hum: 'phantom'
  });
  R('ufo_neon', {
    num: '06', name: 'NEON', tag: 'CUSTOMISABLE / FIREPOWER',
    desc: 'Dark show-saucer wired with violet neon and too many guns. Hits hardest.',
    stats: { speed: 6, accel: 6, handling: 6, armor: 5, weapon: 9, boost: 4 },
    colors: { body: '#2e2a4e', trim: '#2a2164', dark: '#1a1638', glow: '#b45cff', canopy: '#b48cf0', lamp: '#c9a0ff' },
    hum: 'nebula'
  });
  R('ufo_scientific', {
    num: '07', name: 'SCIENTIFIC', tag: 'EXPERIMENTAL / FRAGILE',
    desc: 'A lab bench that learned to fly. Fastest thing out here, held together with tape.',
    stats: { speed: 10, accel: 8, handling: 6, armor: 3, weapon: 4, boost: 5 },
    colors: { body: '#dfe2e4', trim: '#9aa4ab', dark: '#5a6268', glow: '#6cff3a', canopy: '#7cd2f6', brass: '#c9973a', lamp: '#ffd23a' },
    hum: 'razor'
  });
  R('ufo_organic', {
    num: '08', name: 'ORGANIC', tag: 'NATURAL / ALIEN',
    desc: 'Grown, not built. A lumpy shell that heals its own dents and laughs at lasers.',
    stats: { speed: 5, accel: 4, handling: 4, armor: 10, weapon: 7, boost: 6 },
    colors: { body: '#6f9a46', trim: '#4f7a34', dark: '#3a5a26', glow: '#9cff3a', canopy: '#a6e07a', bump: '#8cbc52', pus: '#d8e86a', spot: '#c8742a' },
    hum: 'titan'
  });
  R('ufo_cartoon', {
    num: '09', name: 'CARTOON', tag: 'FUN / QUIRKY',
    desc: 'A wind-up toy saucer with silly engines. Wobbly, unpredictable and weirdly fast.',
    stats: { speed: 7, accel: 6, handling: 5, armor: 5, weapon: 6, boost: 7 },
    unpredictable: true, // gameplay: stats wobble every race
    colors: { body: '#efeae4', trim: '#c9ced4', dark: '#8e959c', glow: '#4ab8ff', canopy: '#7cd2f6', red: '#d8322a' },
    hum: 'vortex'
  });

  /* ---- the 10 later saucers: long-term goals, locked until LV 22-48 (js/game/progress.js RIDE_TABLES.ufo).
     Same family look; each has its own silhouette (ufoArt.js newDesigns). ---- */
  R('ufo_tandem', {
    num: '10', name: 'TANDEM', tag: 'TWIN-SEAT / STURDY',
    desc: 'A stretched two-seater with a spare bubble up front. Your co-pilot is a houseplant. It never complains.',
    stats: { speed: 6, accel: 5, handling: 5, armor: 8, weapon: 7, boost: 5 },
    colors: { body: '#f08a3a', trim: '#e9dcc0', dark: '#4a3a30', glow: '#2fe6c8', canopy: '#7cd2f6', canopy2: '#9fe8f2', stripe: '#f6ecd6' },
    hum: 'atlas'
  });
  R('ufo_reef', {
    num: '11', name: 'REEF', tag: 'LIVING / REGROWS',
    desc: 'A coral reef that decided to go places. Barnacled, unbothered, and it still smells like low tide.',
    stats: { speed: 5, accel: 6, handling: 6, armor: 8, weapon: 5, boost: 6 },
    colors: { body: '#ff8a6a', trim: '#2a8a8a', dark: '#1f5e60', glow: '#4affd8', canopy: '#8ae6e0', polyp: '#ffd0a8', star: '#ffb02a', coral: '#ff4f86', coral2: '#ffa04a', anemone: '#a066e8', shell: '#e8b48a', lamp: '#6affe0' },
    hum: 'titan'
  });
  R('ufo_halo', {
    num: '12', name: 'HALO', tag: 'GYRO / CORNERING',
    desc: 'A pod spinning inside a hoop wing. The ring keeps it level through any corner. Mind your fingers.',
    stats: { speed: 8, accel: 7, handling: 8, armor: 4, weapon: 4, boost: 5 },
    colors: { body: '#e8eef2', trim: '#263a5a', dark: '#1c2638', glow: '#c8ff3a', canopy: '#7cd2f6', hoop: '#eef2f6' },
    hum: 'zephyr'
  });
  R('ufo_disco', {
    num: '13', name: 'DISCO', tag: 'PARTY / BOOST',
    desc: 'Mirror tiles, subwoofers and a glitter ball on the roof. Nitro comes with a bass drop.',
    stats: { speed: 6, accel: 8, handling: 6, armor: 4, weapon: 5, boost: 7 },
    colors: { body: '#3a2448', trim: '#2a1e36', dark: '#1e1626', glow: '#ff3ad8', canopy: '#d6a8ff' },
    hum: 'vortex'
  });
  R('ufo_atomic', {
    num: '14', name: 'ATOMIC', tag: 'RETRO / ROCKET',
    desc: 'Straight off a drive-in movie poster: chrome, fins, a radar spike and portholes. Built when fast meant fins.',
    stats: { speed: 9, accel: 7, handling: 5, armor: 5, weapon: 4, boost: 6 },
    colors: { body: '#d6dce3', trim: '#b8c0ca', dark: '#5a626c', glow: '#ff7a3a', canopy: '#7cd2f6', red: '#d8322a', lamp: '#ffc04a' },
    hum: 'orbit'
  });
  R('ufo_prism', {
    num: '15', name: 'PRISM', tag: 'CRYSTAL / FIREPOWER',
    desc: 'Cut from one alien gemstone. Every facet focuses a laser. Every scratch costs a fortune.',
    stats: { speed: 7, accel: 5, handling: 6, armor: 4, weapon: 10, boost: 4 },
    colors: { body: '#a682e6', trim: '#5a3e9a', dark: '#3a2a66', glow: '#ff7ae0', canopy: '#c8b4ff', crystal: '#c8a8ff', edge: '#efe4ff' },
    hum: 'nebula'
  });
  R('ufo_comet', {
    num: '16', name: 'COMET', tag: 'STREAK / NITRO',
    desc: 'Chipped off a comet and still frozen solid. Brutal top end, skates through corners, and the icicles never melt.',
    stats: { speed: 9, accel: 4, handling: 5, armor: 5, weapon: 4, boost: 9 },
    colors: { body: '#d8eef8', trim: '#7ab0d0', dark: '#3e6c8a', glow: '#8ff6ff', canopy: '#a8e8ff', crack: '#6aa8cc', ice: '#bfeafc' },
    hum: 'razor'
  });
  R('ufo_sovereign', {
    num: '17', name: 'SOVEREIGN', tag: 'ROYAL / FAST',
    desc: 'The royal barge of a very small, very rich planet. Gold fins, a crown, and a ruby for every occasion.',
    stats: { speed: 8, accel: 6, handling: 7, armor: 6, weapon: 5, boost: 4 },
    colors: { body: '#9a1d34', trim: '#2a1420', dark: '#1e0e16', glow: '#ffd65a', canopy: '#7cd2f6', gold: '#e2b23a', ruby: '#ff3a5a', fin: '#8a1a30' },
    hum: 'orbit'
  });
  R('ufo_wraith', {
    num: '18', name: 'WRAITH', tag: 'STEALTH / PRECISION',
    desc: 'A matte delta wing that radar forgot. Razor steering, deadly aim, and no patience for nitro.',
    stats: { speed: 8, accel: 5, handling: 8, armor: 6, weapon: 6, boost: 3 },
    colors: { body: '#4e5a64', trim: '#2a3238', dark: '#171c20', glow: '#3affc0', canopy: '#7cd2f6' },
    hum: 'phantom'
  });
  R('ufo_mothership', {
    num: '19', name: 'MOTHERSHIP', tag: 'HEAVY / FORTRESS',
    desc: 'A whole fleet carrier shrunk to one seat, shuttles still docked. Slow to turn, almost impossible to stop.',
    stats: { speed: 4, accel: 4, handling: 4, armor: 10, weapon: 9, boost: 5 },
    colors: { body: '#5c6c82', trim: '#2e3644', dark: '#222832', glow: '#ffc23a', canopy: '#7cd2f6', shuttle: '#c8ced8' },
    hum: 'titan'
  });

  RR.UFO_IDS = ['ufo_classic', 'ufo_rustbucket', 'ufo_portal', 'ufo_galactic', 'ufo_military', 'ufo_neon', 'ufo_scientific', 'ufo_organic', 'ufo_cartoon',
    'ufo_tandem', 'ufo_reef', 'ufo_halo', 'ufo_disco', 'ufo_atomic', 'ufo_prism', 'ufo_comet', 'ufo_sovereign', 'ufo_wraith', 'ufo_mothership'];
})();
