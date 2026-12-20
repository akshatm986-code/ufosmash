/* SYNCED from roadfury25d/js/render/painters/ufoArt.js by tools/sync-reuse.js. DO NOT EDIT: change the source and re-sync. */
/* Extracted: hull profiles ([y, r] rings, bottom -> top, in Road Fury bike units; DY shifts the
   collar/dome group down onto the hull) and the per-saucer style table. Consumed by src/render/ufoMesh.js. */
(function () {
  const U = RR.U, TAU = Math.PI * 2;
  const BS = 1.3;      // same bike->rider scale as the hover-bikes (RR.HOVER_BS)
  /* the hull profiles are per-ride (GEO below: the 10 later saucers reshape the hull); RR.paintUfo sets
     them for the ride being painted and puts the defaults back afterwards. The collar, cockpit hole,
     seat and glass dome never change, so every rider fits every dome the same way. */
  const GEO0 = {
    R0: 160, // rim radius
    BELLY: [[20, 96], [24, 106], [36, 126], [52, 142], [68, 153], [78, 158], [82, 160]],
    RIM: [[80, 160], [84, 163], [91, 163], [95, 160]],
    DECK: [[93, 160], [106, 150], [118, 138], [130, 124], [138, 114], [142, 108]],
    SH: null, // plan shape: radius multiplier by angle round the axis (null = round)
    N: 44     // ring segments (few = a faceted hull)
  };
  let R0 = GEO0.R0, BELLY = GEO0.BELLY, RIM = GEO0.RIM, DECK = GEO0.DECK, SH = null, HN = 44;
  const COLLAR = [[139, 112], [144, 113], [149, 110], [151, 105]];
  const HOLE = { y: 150, r: 104 };   // the cockpit opening (collar top)
  /* he sits DEEP (the sheet: only head and shoulders above the collar). charSprites'
     fitDome scales the rider about the seat to fit the glass, so a low seat = a bigger rider */
  const SEAT = { y: 70, z: -6 };
  /* glass dome: a low bubble, about two thirds of the rim's width (the sheet) */
  const DOME = [[147, 107], [158, 106], [172, 101], [186, 92], [199, 78], [209, 58], [216, 32], [219, 0]];
  const DY = -44; // everything authored for the earlier, deeper hull sits this much lower now
  function styleOf(ride) {
    const C = ride.colors;
    const S = {
      deck: C.body, rim: C.dark, belly: C.trim, collar: '#2c3038', glass: C.canopy || '#8fd6f2', seat: '#2f8f96',
      glow: C.glow, lamp: C.glow, stripe: null, dash: false, plate: null, plateLit: false, rimGlow: false,
      thr: 'ring', thrHouse: '#2a2d34', thrR: 26, pods: null, podCol: '#8a9098', decor: null, extras: [], lit: true
    };
    switch (ride.id) {
      case 'ufo_classic':
        Object.assign(S, { stripe: C.hazard, dash: true, plate: '#58c08a', plateLit: true, pods: 'can', podCol: '#8c939b', thrHouse: '#30353d' });
        break;
      case 'ufo_rustbucket':
        Object.assign(S, { decor: 'rust', pods: 'junk', thr: 'core', thrHouse: C.brass, thrR: 28, extras: ['wires', 'pipes'] });
        break;
      case 'ufo_portal':
        Object.assign(S, { stripe: C.stripe, plate: C.stripe, plateLit: true, collar: C.collar, rimGlow: true, pods: 'nub', podCol: C.collar, thrR: 30, thrHouse: '#3a4246' });
        break;
      case 'ufo_galactic':
        Object.assign(S, { stripe: C.gold, plate: C.gold, collar: C.gold, collarLit: true, pods: 'nub', podCol: C.gold, thrHouse: C.gold, thrR: 29 });
        break;
      case 'ufo_military':
        Object.assign(S, { stripe: '#8a8460', dash: true, plate: C.glow, plateLit: true, rimGlow: true, pods: 'nub', podCol: '#2a2c31', thrHouse: '#17181c', collar: '#1d1f24', seat: '#2a5a60' });
        break;
      case 'ufo_neon':
        Object.assign(S, { stripe: '#5a3c9a', dash: true, plate: '#3a2c66', rimGlow: true, pods: 'nub', podCol: '#2a2150', thrHouse: '#1d1640', collar: '#1d1838', seat: '#5a2e9a', lamp: C.lamp });
        break;
      case 'ufo_scientific':
        Object.assign(S, { decor: 'lab', pods: 'canister', thr: 'core', thrHouse: C.brass, thrR: 28, lamp: C.lamp, extras: ['wires', 'chains'] });
        break;
      case 'ufo_organic':
        Object.assign(S, { decor: 'organic', thr: 'slot', collar: '#4f7030', seat: '#3a6a3a', thrHouse: '#2f4a22', extras: ['lumps'] });
        break;
      case 'ufo_cartoon':
        Object.assign(S, { decor: 'cartoon', collar: C.red, pods: 'can', podCol: '#a9b0b8', thr: 'mouth', thrHouse: '#3a3f47', extras: ['antennas'], seat: '#2f8f96' });
        break;
      /* ---- the 10 later saucers (LV 22-48): their own parts are in newDesigns() ---- */
      case 'ufo_tandem':
        Object.assign(S, { pods: 'nub', podCol: C.dark, collar: '#3a2e28', thrHouse: '#3a2e28', thrR: 27, seat: '#2f8f96' });
        break;
      case 'ufo_reef':
        Object.assign(S, { collar: '#1f6a6a', seat: '#2a7a76', thr: 'core', thrHouse: C.shell, thrR: 27, lamp: C.lamp });
        break;
      case 'ufo_halo':
        Object.assign(S, { plate: C.glow, plateLit: true, collar: C.trim, seat: '#2a4a6a', thrHouse: '#1c2638', thrR: 28 });
        break;
      case 'ufo_disco':
        Object.assign(S, { collar: '#20182a', seat: '#7a2a8a', pods: 'can', podCol: '#2c2434', thrHouse: '#1e1826', thrR: 28, noBellyLamps: true });
        break;
      case 'ufo_atomic':
        Object.assign(S, { collar: C.red, seat: '#c23a2a', thr: 'core', thrHouse: '#c9cfd6', thrR: 27, lamp: C.lamp, noBellyLamps: true });
        break;
      case 'ufo_prism':
        Object.assign(S, { collar: '#3a2a66', seat: '#5a3a9a', thrHouse: '#3a2a66', thrR: 27, hullRot: Math.PI / 12 });
        break;
      case 'ufo_comet':
        Object.assign(S, { collar: '#4a7a9a', seat: '#3a7a9a', thr: 'core', thrHouse: '#a8c8dc', thrR: 28 });
        break;
      case 'ufo_sovereign':
        Object.assign(S, { collar: C.gold, collarLit: true, seat: '#6a1a2e', thrHouse: C.gold, thrR: 28, rimGlow: true, rimGlowCol: C.gold });
        break;
      case 'ufo_wraith':
        Object.assign(S, { collar: '#15191c', seat: '#1f3a3a', thr: 'vent', thrHouse: '#171b1e', rimGlow: true, noBellyLamps: true });
        break;
      case 'ufo_mothership':
        Object.assign(S, { collar: '#2e3644', seat: '#2a4a5a', thrHouse: '#2a303a', thrR: 30, noBellyLamps: true });
        break;
    }
    return S;
  }
  /* the later saucers' hull shapes (see GEO0) */
  const ovalFront = a => 1 + 0.36 * Math.pow(Math.max(0, Math.sin(a)), 2);
  // a rounded delta, nose forward: a regular triangle's polar radius (1 at a vertex, 0.5 mid-edge) eased toward round
  const delta = a => { const m = ((a - Math.PI / 2) % (TAU / 3) + TAU / 3) % (TAU / 3); return 1.6 * (0.76 * Math.cos(Math.PI / 3) / Math.cos(m - Math.PI / 3) + 0.24 * 0.74); };
  const GEO = {
    ufo_tandem: { SH: ovalFront },
    ufo_wraith: { SH: delta, BELLY: [[30, 96], [36, 112], [48, 132], [62, 148], [74, 156], [80, 160]], N: 60 },
    ufo_prism: { N: 12 },
    // a mini mothership: wider and flatter, the deck stepped in three tiers
    ufo_mothership: {
      R0: 200,
      BELLY: [[24, 96], [30, 122], [42, 152], [56, 176], [70, 192], [80, 199], [83, 200]],
      RIM: [[80, 200], [84, 203], [91, 203], [95, 200]],
      DECK: [[93, 200], [97, 197], [99, 186], [104, 180], [108, 176], [110, 160], [115, 154], [120, 150], [123, 138], [132, 124], [138, 114], [142, 108]]
    },
    // a fat 1950s saucer: deeper belly bowl, thin rim
    ufo_atomic: { BELLY: [[14, 80], [18, 96], [28, 120], [44, 140], [62, 153], [76, 159], [82, 160]] }
  };


  RR.UfoGeo = { BS, GEO0, GEO, COLLAR, HOLE, SEAT, DOME, DY, styleOf,
    geoFor: id => Object.assign({}, GEO0, GEO[id] || {}) };
})();
