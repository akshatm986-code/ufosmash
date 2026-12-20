/* RED MESA OUTPOST: the first arena. A sun-baked desert relay outpost in a sandstone canyon.
   Pure data shared by the simulation and the renderer (src/render/arena.js). Metres; y is up.

   Layout (Smash Karts style): a wide open lower bowl, two HIGH MESAS (north/south, 4 m) reached by two
   ramps each, two SIDE LEDGES (east/west, 2.4 m) with one ramp each. Raised areas run into the boundary
   wall (no slots). Mesa / ledge edges are open: fly off and drop down; you can only climb by ramp (cliff
   faces block the whole saucer disc). The boundary is an octagon: |x| <= HALF, |z| <= HALF, |x| + |z| <= DIAG.

   Collision is laid out like a Decimater collision model (decimater/formats/rw_world.py ColModel,
   decimater/exporters/collision.py): bounds, then cylinder ("circles") and box primitives tagged with a
   SURFACE, plus a height field of platforms + ramps. The surface table follows Decimater's surface-pair
   physics table idea with our own values: rest restitution, slide tangential speed kept, zap damage + knock
   (the electrified power pylon in the middle). */
const T = Math.PI / 2;
const ramp = (cx, cz, yaw, len, wid, h0, h1) => ({ cx, cz, yaw, len, wid, h0, h1 });

export const ARENA = {
  id: 'redmesa',
  name: 'RED MESA OUTPOST',
  HALF: 78,
  DIAG: 130,
  HOVER_Y: 1.7,
  surfaces: {
    wall:      { rest: 0.55, slide: 0.92, sound: 'scrape' },
    cliff:     { rest: 0.45, slide: 0.9,  sound: 'bump' },
    rock:      { rest: 0.5,  slide: 0.85, sound: 'bump' },
    tank:      { rest: 0.6,  slide: 0.88, sound: 'bump' },
    dish:      { rest: 0.5,  slide: 0.85, sound: 'bump' },
    container: { rest: 0.45, slide: 0.85, sound: 'bump' },
    barrier:   { rest: 0.4,  slide: 0.88, sound: 'bump' },
    sandbag:   { rest: 0.25, slide: 0.8,  sound: 'bump' },
    reactor:   { rest: 0.9,  slide: 0.8,  sound: 'arc', zap: 6, knock: 9 }
  },
  // raised ground: axis-aligned rectangles with a flat top at height h (they meet the boundary wall)
  platforms: [
    { x0: -30, x1: 30, z0: 46, z1: 78, h: 4, kind: 'mesa' },
    { x0: -30, x1: 30, z0: -78, z1: -46, h: 4, kind: 'mesa' },
    { x0: 50, x1: 78, z0: -22, z1: 22, h: 2.4, kind: 'ledge' },
    { x0: -78, x1: -50, z0: -22, z1: 22, h: 2.4, kind: 'ledge' }
  ],
  // ramps: centre, yaw = uphill direction (forward = (sin yaw, cos yaw)), half length / half width, low -> high.
  // 11-12 m wide (a saucer is 3.4 m) and long enough that the slope is gentle
  ramps: [
    ramp(-18, 38.5, 0, 7.5, 6, 0, 4), ramp(18, 38.5, 0, 7.5, 6, 0, 4),
    ramp(-18, -38.5, Math.PI, 7.5, 6, 0, 4), ramp(18, -38.5, Math.PI, 7.5, 6, 0, 4),
    ramp(43.5, 0, T, 6.5, 5.5, 0, 2.4), ramp(-43.5, 0, -T, 6.5, 5.5, 0, 2.4)
  ],
  // solids (full height from the ground they stand on)
  circles: [
    { x: 0, z: 0, r: 3.4, h: 18, kind: 'reactor' },          // the power pylon (electrified base)
    { x: -21, z: -14, r: 2.0, h: 6, kind: 'tank' },          // fuel tanks: cover in the bowl
    { x: 21, z: 14, r: 2.0, h: 6, kind: 'tank' },
    { x: 21, z: -14, r: 2.0, h: 6, kind: 'tank' },
    { x: -21, z: 14, r: 2.0, h: 6, kind: 'tank' },
    { x: -56, z: -40, r: 2.6, h: 4, kind: 'rock' },          // sandstone boulders in the bowl corners
    { x: 56, z: 40, r: 2.6, h: 4, kind: 'rock' },
    { x: 56, z: -40, r: 2.6, h: 4, kind: 'rock' },
    { x: -56, z: 40, r: 2.6, h: 4, kind: 'rock' },
    { x: 0, z: 64, r: 1.6, h: 6, kind: 'dish' },             // radar dishes on the mesas
    { x: 0, z: -64, r: 1.6, h: 6, kind: 'dish' }
  ],
  // shipping containers (w along x, d along z)
  boxes: [
    { x: 18, z: 64, w: 6, d: 2.5, h: 2.6, kind: 'container' },
    { x: -18, z: -64, w: 6, d: 2.5, h: 2.6, kind: 'container' },
    { x: 64, z: -12, w: 2.5, d: 6, h: 2.6, kind: 'container' },
    { x: -64, z: 12, w: 2.5, d: 6, h: 2.6, kind: 'container' },
    { x: 32, z: -24, w: 2.5, d: 6, h: 5.2, kind: 'container' },     // two-high stacks: tall cover in the bowl
    { x: -32, z: 24, w: 2.5, d: 6, h: 5.2, kind: 'container' },
    { x: 44, z: 22, w: 6, d: 2.5, h: 2.6, kind: 'container' },
    { x: -44, z: -22, w: 6, d: 2.5, h: 2.6, kind: 'container' },
    { x: 46, z: -24, w: 6, d: 2.5, h: 5.2, kind: 'container' },
    { x: -46, z: 24, w: 6, d: 2.5, h: 5.2, kind: 'container' },
    // concrete jersey barriers: low cover round the pylon
    { x: 0, z: 33, w: 8, d: 1, h: 1.3, kind: 'barrier' },
    { x: 0, z: -33, w: 8, d: 1, h: 1.3, kind: 'barrier' },
    { x: 13, z: 0, w: 1, d: 7, h: 1.3, kind: 'barrier' },
    { x: -13, z: 0, w: 1, d: 7, h: 1.3, kind: 'barrier' },
    { x: -26, z: -30, w: 6, d: 1, h: 1.3, kind: 'barrier' },
    { x: 26, z: 30, w: 6, d: 1, h: 1.3, kind: 'barrier' },
    // sandbag walls: somewhere to duck on the high ground
    { x: -8, z: 52, w: 6, d: 1.1, h: 1.1, kind: 'sandbag' },
    { x: 8, z: -52, w: 6, d: 1.1, h: 1.1, kind: 'sandbag' },
    { x: 72, z: 4, w: 1.1, d: 7, h: 1.1, kind: 'sandbag' },
    { x: -72, z: -4, w: 1.1, d: 7, h: 1.1, kind: 'sandbag' }
  ],
  // capsule pads (lower bowl + one or two on every raised area)
  pads: [
    { x: 0, z: -22 }, { x: 0, z: 22 }, { x: -28, z: 0 }, { x: 28, z: 0 },
    { x: -46, z: -46 }, { x: 46, z: 46 }, { x: -46, z: 46 }, { x: 46, z: -46 },
    { x: -18, z: 60 }, { x: 18, z: -60 }, { x: 64, z: 10 }, { x: -64, z: -10 }
  ],
  // floor boost strips: a fast lap lane round the bowl (tangential, counter-clockwise)
  boostPads: [[31, 31], [-31, 31], [-31, -31], [31, -31]].map(([x, z]) => ({ x, z, yaw: Math.atan2(-z, x), len: 5, wid: 2 })),
  spawns: [[-42, -36], [42, 36], [-42, 36], [42, -36], [0, 58], [0, -58], [64, 0], [-64, 0], [-6, -26], [6, 26]]
    .map(([x, z]) => ({ x, z, yaw: Math.atan2(-x, -z) }))
};

/* ground height at a point: the highest platform / ramp under it (0 = the bowl floor) */
export function groundAt(A, x, z) {
  let g = 0;
  for (const p of A.platforms) if (x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1 && p.h > g) g = p.h;
  for (const r of A.ramps) {
    const fx = Math.sin(r.yaw), fz = Math.cos(r.yaw), dx = x - r.cx, dz = z - r.cz;
    const al = dx * fx + dz * fz, ac = -dx * fz + dz * fx;
    if (Math.abs(al) <= r.len && Math.abs(ac) <= r.wid) { const h = r.h0 + (r.h1 - r.h0) * (al + r.len) / (2 * r.len); if (h > g) g = h; }
  }
  return g;
}
/* the two ends of a ramp (for AI routing) */
export function rampEnds(r) {
  const fx = Math.sin(r.yaw), fz = Math.cos(r.yaw);
  return { bottom: { x: r.cx - fx * (r.len + 2.5), z: r.cz - fz * (r.len + 2.5), y: r.h0 }, top: { x: r.cx + fx * (r.len + 3), z: r.cz + fz * (r.len + 3), y: r.h1 } };
}
