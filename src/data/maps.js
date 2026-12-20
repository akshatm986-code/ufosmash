/* Seven more arenas, same rules as RED MESA (src/data/arena_canyon.js): pure data shared by the sim and the
   renderer. Octagon boundary |x|,|z| <= HALF, |x|+|z| <= DIAG; platforms are flat-topped rectangles that you can
   only climb by ramp; ramps are oriented wedges (yaw = uphill direction, forward = (sin yaw, cos yaw));
   circles / boxes are solids standing on whatever ground is under them.

   `theme` is read only by the renderer (src/render/arena.js): sky, light, fog, rock + terrain colours and which
   scenery to build beyond the wall. Every map keeps the same structure language - warm-white panels, slate trim,
   orange + cyan accents - so the game reads as one product; the world around it changes. */
const T = Math.PI / 2;
const ramp = (cx, cz, yaw, len, wid, h0, h1) => ({ cx, cz, yaw, len, wid, h0, h1 });
const spawnsOf = pts => pts.map(([x, z]) => ({ x, z, yaw: Math.atan2(-x, -z) }));
const lane = pts => pts.map(([x, z]) => ({ x, z, yaw: Math.atan2(-z, x), len: 5, wid: 2 }));   // tangential boost strips
const pads = pts => pts.map(([x, z]) => ({ x, z }));
const C = (x, z, r, h, kind) => ({ x, z, r, h, kind });
const B = (x, z, w, d, h, kind) => ({ x, z, w, d, h, kind });

export const SURFACES = {
  wall:      { rest: 0.55, slide: 0.92, sound: 'scrape' },
  cliff:     { rest: 0.45, slide: 0.9,  sound: 'bump' },
  rock:      { rest: 0.5,  slide: 0.85, sound: 'bump' },
  tank:      { rest: 0.6,  slide: 0.88, sound: 'bump' },
  dish:      { rest: 0.5,  slide: 0.85, sound: 'bump' },
  pillar:    { rest: 0.55, slide: 0.88, sound: 'bump' },
  leg:       { rest: 0.55, slide: 0.88, sound: 'bump' },
  tree:      { rest: 0.35, slide: 0.8,  sound: 'bump' },
  container: { rest: 0.45, slide: 0.85, sound: 'bump' },
  block:     { rest: 0.45, slide: 0.88, sound: 'bump' },
  barrier:   { rest: 0.4,  slide: 0.88, sound: 'bump' },
  sandbag:   { rest: 0.25, slide: 0.8,  sound: 'bump' },
  reactor:   { rest: 0.9,  slide: 0.8,  sound: 'arc', zap: 6, knock: 9 }
};
const base = (o) => Object.assign({ HALF: 78, DIAG: 130, HOVER_Y: 1.7, surfaces: SURFACES, features: [], showcase: { x: -26, z: 0 } }, o);

/* ---------------- FROSTBITE STATION: a polar relay on a glacier, bright cold daylight ----------------
   A raised central deck (3 m, four ramps) with the station dish on top; ice ledges east and west. */
export const FROST = base({
  id: 'frost', name: 'FROSTBITE STATION', sub: 'POLAR RELAY · DAY',
  platforms: [
    { x0: -14, x1: 14, z0: -14, z1: 14, h: 3, kind: 'deck' },
    { x0: 56, x1: 78, z0: -26, z1: 26, h: 2.4, kind: 'ledge' },
    { x0: -78, x1: -56, z0: -26, z1: 26, h: 2.4, kind: 'ledge' }
  ],
  ramps: [
    ramp(0, 21, Math.PI, 7, 4.5, 0, 3), ramp(0, -21, 0, 7, 4.5, 0, 3), ramp(21, 0, -T, 7, 4.5, 0, 3), ramp(-21, 0, T, 7, 4.5, 0, 3),
    ramp(49.5, 0, T, 6.5, 5.5, 0, 2.4), ramp(-49.5, 0, -T, 6.5, 5.5, 0, 2.4)
  ],
  circles: [
    C(0, 0, 1.6, 6, 'dish'),
    C(30, -30, 2, 6, 'tank'), C(-30, 30, 2, 6, 'tank'),
    C(-40, -50, 2.6, 4, 'rock'), C(40, 50, 2.6, 4, 'rock'), C(-60, 40, 2.6, 4, 'rock'), C(60, -40, 2.6, 4, 'rock'),
    C(24, 52, 1.2, 5, 'pillar'), C(-24, -52, 1.2, 5, 'pillar')
  ],
  boxes: [
    B(30, 30, 6, 2.5, 2.6, 'container'), B(-30, -30, 6, 2.5, 2.6, 'container'),
    B(50, 42, 2.5, 6, 5.2, 'container'), B(-50, -42, 2.5, 6, 5.2, 'container'),
    B(0, 34, 8, 1, 1.3, 'barrier'), B(0, -34, 8, 1, 1.3, 'barrier'), B(36, 0, 1, 8, 1.3, 'barrier'), B(-36, 0, 1, 8, 1.3, 'barrier'),
    B(68, 12, 1.1, 6, 1.1, 'sandbag'), B(-68, -12, 1.1, 6, 1.1, 'sandbag'), B(68, -14, 1.1, 6, 1.1, 'sandbag'), B(-68, 14, 1.1, 6, 1.1, 'sandbag')
  ],
  pads: pads([[20, 20], [-20, -20], [20, -20], [-20, 20], [7, -7], [-7, 7], [64, 0], [-64, 0], [0, 50], [0, -50]]),
  boostPads: lane([[42, 42], [-42, 42], [-42, -42], [42, -42]]),
  spawns: spawnsOf([[-40, -15], [40, 15], [15, -40], [-15, 40], [62, -2], [-62, 2], [10, -50], [-10, 50], [-7, -7], [7, 7]]),
  showcase: { x: -26, z: 10 },
  theme: {
    sky: { hor: '#e4f1fb', mid: '#9ccaef', zen: '#2f63b4', sun: '#fff4e6', stars: 0, clouds: 0.8 },
    sunDir: [-0.5, 0.42, -0.75], sunColor: '#fff3e2', sunI: 2.6, hemi: ['#bcd8f8', '#8aa2bc', 1.1], fog: ['#dceaf5', 0.0026],
    ground: '#e9f1f7', rock: ['#c9d8e6', '#f4f8fc', '#8ea6bf'], dust: '#eef5fb', envI: 0.35, treeSnow: 1, foliage: ['#2f5a48', '#4a7a5e', '#1f3a30'],
    terrain: { kind: 'hills', near: 40, far: 170, low: '#e9f1f7', mid: '#d6e3ee', steep: '#8ea6bf', high: '#ffffff' },
    extras: ['domes', 'pines', 'spires']
  }
});

/* ---------------- NEON HARBOR: a container port at dusk, city lights across the water ----------------
   Two raised quays north and south, a container maze in between, a gantry crane straddling the middle lane. */
export const HARBOR = base({
  id: 'harbor', name: 'NEON HARBOR', sub: 'CONTAINER PORT · DUSK',
  platforms: [
    { x0: -44, x1: 44, z0: 52, z1: 78, h: 3, kind: 'quay' },
    { x0: -44, x1: 44, z0: -78, z1: -52, h: 3, kind: 'quay' }
  ],
  ramps: [
    ramp(-24, 44.5, 0, 7.5, 5.5, 0, 3), ramp(24, 44.5, 0, 7.5, 5.5, 0, 3),
    ramp(-24, -44.5, Math.PI, 7.5, 5.5, 0, 3), ramp(24, -44.5, Math.PI, 7.5, 5.5, 0, 3)
  ],
  circles: [C(10, 6, 1, 14, 'leg'), C(-10, 6, 1, 14, 'leg'), C(10, -6, 1, 14, 'leg'), C(-10, -6, 1, 14, 'leg'), C(0, 70, 1.6, 6, 'dish'), C(0, -70, 1.6, 6, 'dish')],
  boxes: [
    B(-36, 0, 2.5, 6, 5.2, 'container'), B(36, 0, 2.5, 6, 5.2, 'container'),
    B(-20, -24, 6, 2.5, 2.6, 'container'), B(20, 24, 6, 2.5, 2.6, 'container'),
    B(-20, 24, 6, 2.5, 5.2, 'container'), B(20, -24, 6, 2.5, 5.2, 'container'),
    B(-50, -30, 2.5, 6, 2.6, 'container'), B(50, 30, 2.5, 6, 2.6, 'container'),
    B(-56, 24, 6, 2.5, 2.6, 'container'), B(56, -24, 6, 2.5, 2.6, 'container'),
    B(30, 68, 6, 2.5, 2.6, 'container'), B(-30, -68, 6, 2.5, 2.6, 'container'),
    B(-30, 64, 6, 2.5, 5.2, 'container'), B(30, -64, 6, 2.5, 5.2, 'container'),
    B(66, 52, 1, 8, 1.3, 'barrier'), B(-66, -52, 1, 8, 1.3, 'barrier')
  ],
  features: [{ type: 'gantry', x: 0, z: 0, sx: 10, sz: 6, h: 14 }],
  showcase: { x: -24, z: 8 },
  pads: pads([[0, 0], [0, 30], [0, -30], [44, 44], [-44, -44], [44, -44], [-44, 44], [12, 64], [-12, -64], [64, 0]]),
  boostPads: lane([[62, 10], [-62, -10], [0, 40], [0, -40]]),
  spawns: spawnsOf([[-44, -12], [44, 12], [-12, 40], [12, -40], [14, 60], [-14, -60], [-62, 8], [62, -8], [-10, -16], [10, 16]]),
  theme: {
    sky: { hor: '#ff9c7c', mid: '#6a4f98', zen: '#121a40', sun: '#ffb58c', stars: 0.8, clouds: 0.5 },
    sunDir: [0.62, 0.16, -0.77], sunColor: '#ffb48e', sunI: 2.2, hemi: ['#7d78c8', '#3a2f4c', 1.15], fog: ['#7c5f96', 0.0032],
    ground: '#1d2b4a', rock: ['#5a5e78', '#8a8ea8', '#34364a'], dust: '#c8b6d8', envI: 0.4,
    floor: ['#cfccd2', '#c4c1c9'],
    terrain: { kind: 'water', water: '#22305a' },
    planet: { pos: [-170, 120, 330], r: 34, bands: ['#f3efe8', '#e2dcd2', '#d6cfc6'], ring: false },
    extras: ['skyline']
  }
});

/* ---------------- VERDANT RIDGE: a stepped hill-top plateau in golden-hour forest ----------------
   A two-tier central plateau (2.4 m + 4.8 m) with the power pylon on the summit; trees and rocks in the bowl. */
export const VERDANT = base({
  id: 'verdant', name: 'VERDANT RIDGE', sub: 'HILLTOP RELAY · GOLDEN HOUR',
  platforms: [
    { x0: -26, x1: 26, z0: -26, z1: 26, h: 2.4, kind: 'terrace' },
    { x0: -10, x1: 10, z0: -10, z1: 10, h: 4.8, kind: 'summit' }
  ],
  ramps: [
    ramp(0, 32.5, Math.PI, 6.5, 5, 0, 2.4), ramp(0, -32.5, 0, 6.5, 5, 0, 2.4),
    ramp(32.5, 0, -T, 6.5, 5, 0, 2.4), ramp(-32.5, 0, T, 6.5, 5, 0, 2.4),
    ramp(15.5, 0, -T, 5.5, 4.5, 2.4, 4.8), ramp(-15.5, 0, T, 5.5, 4.5, 2.4, 4.8)
  ],
  circles: [
    C(0, 0, 3.4, 14, 'reactor'),
    C(40, 20, 1.1, 9, 'tree'), C(-40, -20, 1.1, 9, 'tree'), C(20, -42, 1.1, 9, 'tree'), C(-20, 42, 1.1, 9, 'tree'),
    C(58, -30, 1.1, 9, 'tree'), C(-58, 30, 1.1, 9, 'tree'), C(30, 62, 1.1, 9, 'tree'), C(-30, -62, 1.1, 9, 'tree'),
    C(46, -6, 1.1, 9, 'tree'), C(-46, 6, 1.1, 9, 'tree'),
    C(60, 30, 2.6, 4, 'rock'), C(-60, -30, 2.6, 4, 'rock'), C(-24, 58, 2.6, 4, 'rock'), C(24, -58, 2.6, 4, 'rock')
  ],
  boxes: [
    B(52, -48, 6, 2.5, 2.6, 'container'), B(-52, 48, 6, 2.5, 2.6, 'container'),
    B(48, 14, 1.1, 6, 1.1, 'sandbag'), B(-48, -14, 1.1, 6, 1.1, 'sandbag'), B(14, -48, 6, 1.1, 1.1, 'sandbag'), B(-14, 48, 6, 1.1, 1.1, 'sandbag'),
    B(18, 18, 1.1, 5, 1.1, 'sandbag'), B(-18, -18, 1.1, 5, 1.1, 'sandbag')
  ],
  pads: pads([[-6, 7], [6, -7], [18, -16], [-18, 16], [0, 52], [0, -52], [52, 0], [-52, 0], [60, 60], [-60, -60]]),
  boostPads: lane([[50, 50], [-50, -50], [-50, 50], [50, -50]]),
  spawns: spawnsOf([[0, 44], [0, -44], [40, 0], [-40, 0], [36, 36], [-36, -36], [36, -36], [-36, 36], [-6, -7], [6, 7]]),
  theme: {
    sky: { hor: '#ffd59c', mid: '#a6cbe4', zen: '#3b74b8', sun: '#ffd08a', stars: 0, clouds: 0.7 },
    sunDir: [-0.6, 0.26, -0.75], sunColor: '#ffd29a', sunI: 2.8, hemi: ['#a9c8f4', '#5e7a40', 1.05], fog: ['#ead7b0', 0.0026],
    ground: '#6c9746', rock: ['#8d887a', '#b9b3a3', '#5c584e'], dust: '#e6dcc0', envI: 0.3, foliage: ['#3f7a3a', '#6aa84e', '#24482a'], broadleaf: 0.4,
    terrain: { kind: 'hills', near: 46, far: 150, low: '#6c9746', mid: '#5a8a3c', steep: '#7a7266', high: '#8fa070' },
    extras: ['pines']
  }
});

/* ---------------- MAGMA FORGE: a smelting works on a volcanic plain, lava rivers beyond the wall ----------------
   Two long causeways (3 m) cross the arena east-west either side of the smelter; high decks north and south. */
export const FORGE = base({
  id: 'forge', name: 'MAGMA FORGE', sub: 'SMELTING WORKS · VOLCANIC',
  platforms: [
    { x0: -46, x1: 46, z0: 14, z1: 24, h: 3, kind: 'causeway' },
    { x0: -46, x1: 46, z0: -24, z1: -14, h: 3, kind: 'causeway' },
    { x0: -30, x1: 30, z0: 56, z1: 78, h: 4, kind: 'deck' },
    { x0: -30, x1: 30, z0: -78, z1: -56, h: 4, kind: 'deck' }
  ],
  ramps: [
    ramp(53, 19, -T, 7, 5, 0, 3), ramp(-53, 19, T, 7, 5, 0, 3), ramp(53, -19, -T, 7, 5, 0, 3), ramp(-53, -19, T, 7, 5, 0, 3),
    ramp(-18, 48.5, 0, 7.5, 6, 0, 4), ramp(18, 48.5, 0, 7.5, 6, 0, 4), ramp(-18, -48.5, Math.PI, 7.5, 6, 0, 4), ramp(18, -48.5, Math.PI, 7.5, 6, 0, 4)
  ],
  circles: [
    C(0, 0, 3.4, 18, 'reactor'),
    C(30, 0, 2, 6, 'tank'), C(-30, 0, 2, 6, 'tank'),
    C(64, 40, 2.6, 4, 'rock'), C(-64, -40, 2.6, 4, 'rock'), C(-64, 40, 2.6, 4, 'rock'), C(64, -40, 2.6, 4, 'rock'),
    C(0, 72, 1.6, 6, 'dish'), C(0, -72, 1.6, 6, 'dish')
  ],
  boxes: [
    B(68, 0, 2.5, 6, 5.2, 'container'), B(-68, 0, 2.5, 6, 5.2, 'container'),
    B(12, 64, 6, 1.1, 1.1, 'sandbag'), B(-12, -64, 6, 1.1, 1.1, 'sandbag'),
    B(40, 40, 6, 2.5, 2.6, 'container'), B(-40, -40, 6, 2.5, 2.6, 'container')
  ],
  pads: pads([[0, 19], [0, -19], [30, 40], [-30, -40], [-30, 40], [30, -40], [20, 66], [-20, -66], [42, 0], [-42, 0]]),
  boostPads: lane([[0, 8], [0, -8]]),
  showcase: { x: -15, z: 0 },
  spawns: spawnsOf([[40, -6], [-40, 6], [0, 40], [0, -40], [56, 30], [-56, -30], [-56, 30], [56, -30], [-6, 66], [6, -66]]),
  theme: {
    sky: { hor: '#ff9a62', mid: '#8a4560', zen: '#24142e', sun: '#ffb27c', stars: 0.5, clouds: 0.6 },
    sunDir: [-0.55, 0.22, -0.8], sunColor: '#ffb684', sunI: 2.5, hemi: ['#d0909a', '#4a2a2a', 1.05], fog: ['#b86a5c', 0.0032],
    ground: '#3a3236', rock: ['#4a4046', '#6e6268', '#2a2428'], dust: '#a88a84', envI: 0.35,
    terrain: { kind: 'hills', near: 50, far: 190, low: '#3a3236', mid: '#463c42', steep: '#2a2428', high: '#5e5056', lava: '#ff5a1a' },
    planet: { pos: [180, 110, 340], r: 40, bands: ['#ffb08a', '#f08a6a', '#e07a5a', '#ffc6a0'], ring: false },
    extras: ['spires']
  }
});

/* ---------------- SKYDECK: a floating platform above the cloud sea, bright midday ----------------
   Raised wings east and west (2.4 m) with upper decks (4.8 m) against the wall; the pylon in the middle. */
export const SKYDECK = base({
  id: 'skydeck', name: 'SKYDECK', sub: 'CLOUD PLATFORM · MIDDAY',
  platforms: [
    { x0: 40, x1: 78, z0: -40, z1: 40, h: 2.4, kind: 'wing' },
    { x0: -78, x1: -40, z0: -40, z1: 40, h: 2.4, kind: 'wing' },
    { x0: 58, x1: 78, z0: -20, z1: 20, h: 4.8, kind: 'deck' },
    { x0: -78, x1: -58, z0: -20, z1: 20, h: 4.8, kind: 'deck' }
  ],
  ramps: [
    ramp(33.5, 24, T, 6.5, 5.5, 0, 2.4), ramp(33.5, -24, T, 6.5, 5.5, 0, 2.4), ramp(-33.5, 24, -T, 6.5, 5.5, 0, 2.4), ramp(-33.5, -24, -T, 6.5, 5.5, 0, 2.4),
    ramp(52.5, 0, T, 5.5, 4.5, 2.4, 4.8), ramp(-52.5, 0, -T, 5.5, 4.5, 2.4, 4.8)
  ],
  circles: [C(0, 0, 3.4, 18, 'reactor'), C(70, 0, 1.6, 6, 'dish'), C(-70, 0, 1.6, 6, 'dish')],
  boxes: [
    B(20, 0, 2, 6, 2.6, 'block'), B(-20, 0, 2, 6, 2.6, 'block'),
    B(0, 50, 8, 2, 2.6, 'block'), B(0, -50, 8, 2, 2.6, 'block'),
    B(26, 56, 4, 4, 5, 'block'), B(-26, -56, 4, 4, 5, 'block'), B(-26, 56, 4, 4, 5, 'block'), B(26, -56, 4, 4, 5, 'block'),
    B(0, 18, 8, 1, 1.3, 'barrier'), B(0, -18, 8, 1, 1.3, 'barrier'),
    B(48, 34, 6, 1.1, 1.1, 'sandbag'), B(-48, -34, 6, 1.1, 1.1, 'sandbag')
  ],
  pads: pads([[64, 10], [-64, -10], [48, -30], [-48, 30], [0, 40], [0, -40], [30, 0], [-30, 0], [20, -62], [-20, 62]]),
  boostPads: lane([[0, 62], [0, -62]]),
  showcase: { x: 0, z: 32 },
  spawns: spawnsOf([[30, 14], [-30, -14], [-30, 14], [30, -14], [0, 28], [0, -28], [66, -26], [-66, 26], [14, -44], [-14, 44]]),
  theme: {
    sky: { hor: '#eef6ff', mid: '#94c8f2', zen: '#2a66cc', sun: '#ffffff', stars: 0, clouds: 1 },
    sunDir: [-0.45, 0.5, -0.74], sunColor: '#fff4e4', sunI: 2.6, hemi: ['#9cc0ec', '#8a98ae', 0.9], fog: ['#dce9f6', 0.0016],
    ground: '#ffffff', rock: ['#9aa6b6', '#c8d0da', '#6a7686'], dust: '#f4f8fc', envI: 0.3, floor: ['#c9ced8', '#bfc5d0'],
    terrain: { kind: 'clouds' },
    extras: ['islands']
  }
});

/* ---------------- QUARRY NINE: a terraced open-pit mine in the afternoon dust ----------------
   Two-step terraces north and south (2.4 m then 4.8 m), ledges east and west, a big boulder mid-pit. */
export const QUARRY = base({
  id: 'quarry', name: 'QUARRY NINE', sub: 'OPEN-PIT MINE · AFTERNOON',
  platforms: [
    { x0: -40, x1: 40, z0: 50, z1: 78, h: 2.4, kind: 'bench' },
    { x0: -24, x1: 24, z0: 64, z1: 78, h: 4.8, kind: 'bench' },
    { x0: -40, x1: 40, z0: -78, z1: -50, h: 2.4, kind: 'bench' },
    { x0: -24, x1: 24, z0: -78, z1: -64, h: 4.8, kind: 'bench' },
    { x0: 56, x1: 78, z0: -24, z1: 24, h: 2.4, kind: 'ledge' },
    { x0: -78, x1: -56, z0: -24, z1: 24, h: 2.4, kind: 'ledge' }
  ],
  ramps: [
    ramp(-30, 43.5, 0, 6.5, 5.5, 0, 2.4), ramp(30, 43.5, 0, 6.5, 5.5, 0, 2.4), ramp(0, 59.5, 0, 4.5, 5, 2.4, 4.8),
    ramp(-30, -43.5, Math.PI, 6.5, 5.5, 0, 2.4), ramp(30, -43.5, Math.PI, 6.5, 5.5, 0, 2.4), ramp(0, -59.5, Math.PI, 4.5, 5, 2.4, 4.8),
    ramp(49.5, 0, T, 6.5, 5.5, 0, 2.4), ramp(-49.5, 0, -T, 6.5, 5.5, 0, 2.4)
  ],
  circles: [
    C(0, 0, 5, 7, 'rock'),
    C(40, -32, 2.6, 4, 'rock'), C(-40, 32, 2.6, 4, 'rock'), C(64, 46, 2.6, 4, 'rock'), C(-64, -46, 2.6, 4, 'rock'),
    C(24, 14, 2.2, 8, 'tank'), C(-24, -14, 2.2, 8, 'tank')
  ],
  boxes: [
    B(24, -20, 6, 2.5, 2.6, 'container'), B(-24, 20, 6, 2.5, 2.6, 'container'),
    B(56, 40, 2.5, 6, 5.2, 'container'), B(-56, -40, 2.5, 6, 5.2, 'container'),
    B(0, 28, 8, 1, 1.3, 'barrier'), B(0, -28, 8, 1, 1.3, 'barrier'),
    B(14, 56, 6, 1.1, 1.1, 'sandbag'), B(-14, -56, 6, 1.1, 1.1, 'sandbag')
  ],
  pads: pads([[0, 16], [0, -16], [40, 12], [-40, -12], [66, 0], [-66, 0], [-30, 62], [30, -62], [14, 71], [-14, -71]]),
  boostPads: lane([[34, 30], [-34, -30], [-34, 30], [34, -30]]),
  spawns: spawnsOf([[-46, -20], [46, 20], [20, -40], [-20, 40], [66, -14], [-66, 14], [0, 70], [0, -70], [0, 36], [0, -36]]),
  showcase: { x: -40, z: -24 },
  theme: {
    sky: { hor: '#f4d9aa', mid: '#a9c6db', zen: '#4878a8', sun: '#ffe2b2', stars: 0, clouds: 0.6 },
    sunDir: [-0.5, 0.36, -0.79], sunColor: '#ffe0b0', sunI: 2.8, hemi: ['#b2cae8', '#a08262', 1.05], fog: ['#e8d2aa', 0.0027],
    ground: '#c9a978', rock: ['#b89a6e', '#dcc498', '#7a6248'], dust: '#ecd8b2', envI: 0.3,
    terrain: { kind: 'hills', near: 44, far: 120, low: '#c9a978', mid: '#b89a6e', steep: '#8a7052', high: '#dcc498', terrace: 7 },
    extras: ['spires']
  }
});

/* ---------------- STARPORT: a launch facility on a high desert morning, the rocket on its pad ----------------
   A raised landing deck (2.4 m, four ramps) with the launch beacon; hangars in the corners, fuel tanks. */
export const STARPORT = base({
  id: 'starport', name: 'STARPORT', sub: 'LAUNCH FACILITY · MORNING',
  platforms: [{ x0: -18, x1: 18, z0: -30, z1: 30, h: 2.4, kind: 'deck' }],
  ramps: [
    ramp(0, 36.5, Math.PI, 6.5, 6, 0, 2.4), ramp(0, -36.5, 0, 6.5, 6, 0, 2.4),
    ramp(24.5, 0, -T, 6.5, 5.5, 0, 2.4), ramp(-24.5, 0, T, 6.5, 5.5, 0, 2.4)
  ],
  circles: [
    C(0, 0, 3.4, 16, 'reactor'),
    C(40, 20, 2, 6, 'tank'), C(-40, -20, 2, 6, 'tank'), C(40, -20, 2, 6, 'tank'), C(-40, 20, 2, 6, 'tank'),
    C(66, 0, 1.6, 6, 'dish'), C(-66, 0, 1.6, 6, 'dish')
  ],
  boxes: [
    B(56, 50, 12, 10, 7, 'block'), B(-56, -50, 12, 10, 7, 'block'), B(-56, 50, 12, 10, 7, 'block'), B(56, -50, 12, 10, 7, 'block'),
    B(30, 48, 6, 2.5, 2.6, 'container'), B(-30, -48, 6, 2.5, 2.6, 'container'), B(30, -48, 6, 2.5, 5.2, 'container'), B(-30, 48, 6, 2.5, 5.2, 'container'),
    B(12, 46, 6, 1, 1.3, 'barrier'), B(-12, -46, 6, 1, 1.3, 'barrier'), B(46, 10, 1, 6, 1.3, 'barrier'), B(-46, -10, 1, 6, 1.3, 'barrier')
  ],
  pads: pads([[0, 18], [0, -18], [30, 30], [-30, -30], [30, -30], [-30, 30], [58, -20], [-58, 20], [0, 62], [0, -62]]),
  boostPads: lane([[0, 56], [0, -56], [52, 0], [-52, 0]]),
  spawns: spawnsOf([[44, 0], [-44, 0], [0, 50], [0, -50], [20, 60], [-20, -60], [-20, 60], [20, -60], [6, -10], [-6, 10]]),
  showcase: { x: -30, z: 12 },
  theme: {
    sky: { hor: '#fbeedd', mid: '#b4d4ee', zen: '#4c86cc', sun: '#fff2dc', stars: 0, clouds: 0.5 },
    sunDir: [0.55, 0.4, -0.73], sunColor: '#fff0da', sunI: 3.0, hemi: ['#b6d2f2', '#b09a86', 1.0], fog: ['#e9e4dc', 0.0022],
    ground: '#d8c3a6', rock: ['#b7a089', '#d8c6b0', '#86705c'], dust: '#efe4d4', envI: 0.35,
    terrain: { kind: 'hills', near: 26, far: 110, low: '#d8c3a6', mid: '#c4ab8c', steep: '#9a8068', high: '#b6a4c0' },
    planet: { pos: [-140, 170, 380], r: 26, bands: ['#f6f2ec', '#ece6de'], ring: false, pale: true },
    extras: ['rocket', 'domes']
  }
});

export const MORE_ARENAS = [FROST, HARBOR, VERDANT, FORGE, SKYDECK, QUARRY, STARPORT];
