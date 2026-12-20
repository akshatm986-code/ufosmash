/* SYNCED from roadfury25d/js/core/registry.js by tools/sync-reuse.js. DO NOT EDIT: change the source and re-sync. */
/* Data-driven content registry. Bikes, riders, animations, weapons, vehicles,
   props and environments are all plain data registered here; the engine only
   ever looks content up by kind + id, so new content never touches core code. */
(function () {
  const store = {};
  RR.Registry = {
    register(kind, id, def) {
      (store[kind] = store[kind] || {})[id] = Object.assign({ id }, def);
      return store[kind][id];
    },
    get(kind, id) {
      const d = store[kind] && store[kind][id];
      if (!d) throw new Error(`Unknown ${kind}: ${id}`);
      return d;
    },
    has: (kind, id) => !!(store[kind] && store[kind][id]),
    all: kind => Object.values(store[kind] || {}),
    ids: kind => Object.keys(store[kind] || {})
  };
  RR.def = RR.Registry.register;
  /* an environment side can hold several layers (e.g. stone wall + hillside) */
  RR.sideList = d => (!d ? [] : Array.isArray(d) ? d : [d]).filter(s => s.type !== 'none');

  /* World constants. 1 metre ~= 285 world units (a lane is 1000 units). */
  RR.C = {
    SEG: 200,            // segment length
    ROAD_W: 2000,        // half-width of the road
    LANES: 4,
    DRAW: 280,           // segments drawn ahead
    /* Chase camera (classic Road Rash framing): ~6 m behind and ~2.8 m above
       the bike, so the player fills ~30% of screen height, sits in the lower
       third with both wheels on the road, and is scaled by exactly the same
       projection as traffic and rivals. */
    CAM_H: 800,          // camera height above road
    PLAYER_Z: 1600,      // distance of player in front of camera
    FOV: 90,
    HORIZON: 0.39,       // horizon as a fraction of screen height
    MAX_SPEED: 12000,    // world units / s  (~ 235 km/h)
    KMH: 235 / 12000
  };
})();
