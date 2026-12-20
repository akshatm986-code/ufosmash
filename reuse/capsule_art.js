/* SYNCED from roadfury25d/js/game/combat.js by tools/sync-reuse.js. DO NOT EDIT: change the source and re-sync. */
/* Extracted: the energy-capsule painter (chrome caps, tinted glass, floating hologram symbol)
   and the weapon glyphs. Used for arena pickups (as a texture) and HUD weapon slots. */
(function () {
  const U = RR.U, INK = '#2b2630';
  const cap = id => RR.Registry.get('capsule', id);
  const CHROME = [[0, '#4b525e'], [0.14, '#cfd6df'], [0.3, '#8d96a4'], [0.52, '#ffffff'], [0.66, '#b9c1cc'], [0.86, '#6c7480'], [1, '#3d434d']];
  function paintCapsule(id, W, spin) {
    const d = cap(id), H = Math.round(W * 1.3), c = U.canvas(W, H), x = c.getContext('2d');
    const cx = W / 2, cw = W * 0.34, top = H * 0.05, bot = H * 0.95, dome = cw * 0.42, BAND = H * 0.035;
    const g0 = top + dome + BAND, g1 = bot - dome - BAND; // the glass section (between the caps)
    const ol = Math.max(1, W * 0.016), dark = U.shade(d.color, -0.45), lite = U.mix(d.color, '#ffffff', 0.55);
    const hgrad = (stops, a) => { const g = x.createLinearGradient(cx - cw, 0, cx + cw, 0); stops.forEach(s => g.addColorStop(s[0], s[1])); return g; };
    const capPath = (yEdge, dir) => { // a chrome end: a short band + an elliptic dome (dir -1 = top)
      const yb = yEdge, yd = yEdge + dir * BAND;
      x.beginPath(); x.moveTo(cx - cw, yb); x.lineTo(cx - cw, yd);
      x.ellipse(cx, yd, cw, dome, 0, Math.PI, 0, dir > 0); x.lineTo(cx + cw, yb); x.closePath();
    };
    const body = () => { x.beginPath(); x.moveTo(cx - cw, top + dome); x.ellipse(cx, top + dome, cw, dome, 0, Math.PI, 0); x.lineTo(cx + cw, bot - dome); x.ellipse(cx, bot - dome, cw, dome, 0, 0, Math.PI); x.closePath(); };
    // soft outline / contact shadow under everything (thin, not an ink border)
    x.save(); body(); x.lineWidth = ol * 2.2; x.strokeStyle = 'rgba(30,26,40,0.55)'; x.stroke(); x.restore();
    // GLASS: tinted, darker at the sides (the cylinder's curve), a lit middle
    x.fillStyle = hgrad([[0, dark], [0.22, d.color], [0.5, U.mix(d.color, '#ffffff', 0.28)], [0.78, d.color], [1, dark]]);
    x.fillRect(cx - cw, g0, cw * 2, g1 - g0);
    // the symbol floats inside, with a soft white-hot glow behind it
    const sy = (g0 + g1) / 2, ss = cw * 0.8;
    const gl = x.createRadialGradient(cx, sy, 0, cx, sy, cw * 1.05);
    gl.addColorStop(0, 'rgba(255,255,255,0.75)'); gl.addColorStop(0.45, U.alpha(lite, 0.45)); gl.addColorStop(1, U.alpha(lite, 0));
    x.save(); x.beginPath(); x.rect(cx - cw, g0, cw * 2, g1 - g0); x.clip();
    x.fillStyle = gl; x.fillRect(cx - cw, g0, cw * 2, g1 - g0);
    // the glass seam: a faint line turning round the cylinder (shows the spin)
    const sa = spin * Math.PI * 2, sx = Math.sin(sa), sv = Math.cos(sa);
    if (sv > 0) { x.strokeStyle = U.alpha('#ffffff', 0.35 * sv); x.lineWidth = Math.max(1, W * 0.012); x.beginPath(); x.moveTo(cx + sx * cw * 0.96, g0); x.lineTo(cx + sx * cw * 0.96, g1); x.stroke(); }
    glyph(x, d.glyph, cx, sy, ss, '#ffffff', Math.max(1.2, W * 0.03), dark);
    // glass reflections: a tall soft streak on the left, a thin coloured rim light on the right
    x.fillStyle = 'rgba(255,255,255,0.5)'; x.fillRect(cx - cw * 0.78, g0 + 1, cw * 0.17, g1 - g0 - 2);
    x.fillStyle = 'rgba(255,255,255,0.22)'; x.fillRect(cx - cw * 0.52, g0 + 1, cw * 0.07, g1 - g0 - 2);
    x.fillStyle = U.alpha(lite, 0.8); x.fillRect(cx + cw * 0.8, g0, cw * 0.12, g1 - g0);
    // the glass rounds into the caps: a little shade at both ends
    const vg = x.createLinearGradient(0, g0, 0, g1);
    vg.addColorStop(0, 'rgba(20,16,40,0.32)'); vg.addColorStop(0.16, 'rgba(20,16,40,0)'); vg.addColorStop(0.84, 'rgba(20,16,40,0)'); vg.addColorStop(1, 'rgba(20,16,40,0.38)');
    x.fillStyle = vg; x.fillRect(cx - cw, g0, cw * 2, g1 - g0);
    x.restore();
    // CHROME CAPS
    [[g0, -1], [g1, 1]].forEach(([y, dir]) => {
      capPath(y, dir); x.fillStyle = hgrad(CHROME); x.fill();
      // grooves round the cap band, sliding with the spin (only the near side shows)
      x.save(); capPath(y, dir); x.clip();
      for (let k = 0; k < 6; k++) {
        const a = sa + k * Math.PI / 3, v = Math.cos(a);
        if (v <= 0.05) continue;
        const gx = cx + Math.sin(a) * cw;
        x.fillStyle = `rgba(40,44,54,${0.45 * v})`; x.fillRect(gx - W * 0.01 * v, Math.min(y, y + dir * BAND), Math.max(1, W * 0.02 * v), BAND);
      }
      // a dome glint
      x.fillStyle = 'rgba(255,255,255,0.7)'; x.beginPath(); x.ellipse(cx - cw * 0.35, y + dir * (BAND + dome * 0.45), cw * 0.16, dome * 0.22, -0.5 * dir, 0, Math.PI * 2); x.fill();
      x.restore();
      // the light ring where chrome meets glass
      x.fillStyle = hgrad([[0, U.alpha(d.color, 0.7)], [0.5, '#ffffff'], [1, U.alpha(d.color, 0.7)]]);
      x.fillRect(cx - cw, y - H * 0.008, cw * 2, H * 0.016);
    });
    // crisp thin outline over the whole silhouette
    body(); x.lineWidth = ol; x.strokeStyle = 'rgba(30,26,40,0.85)'; x.stroke();
    return c;
  }
  const iconCache = {};
  RR.capsuleIcon = function (id, size) {
    const key = id + ':' + size;
    return iconCache[key] || (iconCache[key] = paintCapsule(id, size, 0.08));
  };
  /* the symbols (distinct silhouettes so they read at a glance) */
  function glyph(x, g, cx, cy, s, col, lw, ink) {
    const K = ink || INK; // the outline colour (the capsule art passes a dark shade of the item colour)
    x.save(); x.translate(cx, cy);
    x.lineJoin = 'round'; x.lineCap = 'round';
    x.fillStyle = col; x.strokeStyle = K; x.lineWidth = lw;
    const poly = (pts, close) => { x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(p[0] * s, p[1] * s) : x.moveTo(p[0] * s, p[1] * s))); if (close !== false) x.closePath(); };
    const fs = () => { x.fill(); x.stroke(); };
    switch (g) {
      case 'laser': // a needle beam with a star tip
        poly([[-0.85, 0.12], [0.35, 0.12], [0.35, -0.12], [-0.85, -0.12]]); fs();
        poly([[0.75, 0], [0.45, 0.14], [0.38, 0.42], [0.25, 0.12], [0, 0], [0.25, -0.12], [0.38, -0.42], [0.45, -0.14]]); fs();
        break;
      case 'burst': // three dashes
        [-0.45, 0, 0.45].forEach((y, i) => { poly([[-0.8 + i * 0.12, y - 0.11], [0.5 + i * 0.12, y - 0.11], [0.7 + i * 0.12, y], [0.5 + i * 0.12, y + 0.11], [-0.8 + i * 0.12, y + 0.11]]); fs(); });
        break;
      case 'plasma': // orb with an orbit ring
        x.beginPath(); x.arc(0, 0, s * 0.45, 0, 7); fs();
        x.beginPath(); x.ellipse(0, 0, s * 0.9, s * 0.32, -0.5, 0, 7); x.lineWidth = lw * 1.6; x.strokeStyle = col; x.stroke(); x.lineWidth = lw * 0.5; x.strokeStyle = K; x.stroke();
        break;
      case 'drop': // a water droplet with a gloss highlight
        x.beginPath(); x.moveTo(0, -0.92 * s);
        x.bezierCurveTo(0.35 * s, -0.4 * s, 0.7 * s, 0.05 * s, 0.7 * s, 0.35 * s);
        x.arc(0, 0.35 * s, 0.7 * s, 0, Math.PI);
        x.bezierCurveTo(-0.7 * s, 0.05 * s, -0.35 * s, -0.4 * s, 0, -0.92 * s);
        x.closePath(); fs();
        x.fillStyle = '#ffffff'; x.beginPath(); x.ellipse(-0.28 * s, 0.25 * s, 0.13 * s, 0.24 * s, 0.4, 0, 7); x.fill();
        break;
      case 'homing': // curling arrow
        x.beginPath(); x.arc(-0.05 * s, 0.1 * s, s * 0.55, 2.4, 5.9); x.lineWidth = lw * 3.2; x.strokeStyle = K; x.stroke(); x.lineWidth = lw * 1.8; x.strokeStyle = col; x.stroke();
        x.strokeStyle = K; x.lineWidth = lw;
        poly([[0.85, -0.35], [0.35, -0.72], [0.38, -0.05]]); fs();
        break;
      case 'arc': case 'emp': // lightning bolt (EMP: inside a ring)
        if (g === 'emp') { x.beginPath(); x.arc(0, 0, s * 0.92, 0, 7); x.lineWidth = lw * 2.6; x.strokeStyle = K; x.stroke(); x.lineWidth = lw * 1.4; x.strokeStyle = col; x.stroke(); x.strokeStyle = K; x.lineWidth = lw; }
        poly([[0.15, -0.9], [-0.45, 0.1], [-0.05, 0.1], [-0.2, 0.9], [0.45, -0.15], [0.05, -0.15], [0.3, -0.9]].map(p => g === 'emp' ? [p[0] * 0.7, p[1] * 0.7] : p)); fs();
        break;
      case 'blast': // starburst
        { const pts = []; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, l = i % 2 ? 0.42 : 0.92; pts.push([Math.cos(a) * l, Math.sin(a) * l]); } poly(pts); fs(); }
        break;
      case 'shield': case 'breaker':
        poly([[0, -0.9], [0.75, -0.6], [0.65, 0.2], [0, 0.92], [-0.65, 0.2], [-0.75, -0.6]]); fs();
        if (g === 'breaker') { x.strokeStyle = col === '#ffffff' ? K : '#ffffff'; x.lineWidth = lw * 1.6; x.beginPath(); x.moveTo(0.1 * s, -0.8 * s); x.lineTo(-0.15 * s, -0.2 * s); x.lineTo(0.2 * s, 0.1 * s); x.lineTo(-0.05 * s, 0.75 * s); x.stroke(); }
        break;
      case 'cross':
        poly([[-0.28, -0.85], [0.28, -0.85], [0.28, -0.28], [0.85, -0.28], [0.85, 0.28], [0.28, 0.28], [0.28, 0.85], [-0.28, 0.85], [-0.28, 0.28], [-0.85, 0.28], [-0.85, -0.28], [-0.28, -0.28]]); fs();
        break;
      case 'nitro': // double chevron up
        [-0.05, 0.55].forEach(y => { poly([[0, y - 0.85], [0.8, y - 0.1], [0.45, y - 0.1], [0, y - 0.5], [-0.45, y - 0.1], [-0.8, y - 0.1]]); fs(); });
        break;
      case 'overcharge': // bolt + plus
        poly([[0.0, -0.9], [-0.5, 0.1], [-0.1, 0.1], [-0.25, 0.9], [0.35, -0.15], [-0.02, -0.15], [0.2, -0.9]]); fs();
        poly([[0.45, -0.75], [0.6, -0.75], [0.6, -0.6], [0.75, -0.6], [0.75, -0.45], [0.6, -0.45], [0.6, -0.3], [0.45, -0.3], [0.45, -0.45], [0.3, -0.45], [0.3, -0.6], [0.45, -0.6]]); fs();
        break;
      case 'snow':
        for (let i = 0; i < 3; i++) { x.save(); x.rotate(i * Math.PI / 3); x.lineWidth = lw * 2.6; x.strokeStyle = K; x.beginPath(); x.moveTo(0, -0.85 * s); x.lineTo(0, 0.85 * s); x.stroke(); x.lineWidth = lw * 1.3; x.strokeStyle = col; x.stroke(); x.restore(); }
        break;
      case 'magnet':
        x.beginPath(); x.arc(0, -0.05 * s, s * 0.55, Math.PI, 0, true); x.lineWidth = s * 0.34; x.strokeStyle = K; x.stroke(); x.lineWidth = s * 0.24; x.strokeStyle = '#d02a2a'; x.stroke();
        x.fillStyle = '#e8ecf2'; x.strokeStyle = K; x.lineWidth = lw;
        poly([[-0.71, -0.1], [-0.39, -0.1], [-0.39, -0.55], [-0.71, -0.55]]); fs();
        poly([[0.39, -0.1], [0.71, -0.1], [0.71, -0.55], [0.39, -0.55]]); fs();
        break;
    }
    x.restore();
  }
  RR.capsuleGlyph = glyph;
  RR.paintCapsule = paintCapsule;
})();
