/* Player input -> the same cmd the AI produces { throttle, turn, fire, boost }.
   AUTO-DRIVE (default, Smash Karts style): the saucer always flies forward and you just steer.
             S / Down (stick pulled back, LT) brakes, then reverses. Off in SETTINGS = manual (W to go).
   Keyboard: A/D or Left/Right steer, SPACE / J / left-click fire, SHIFT / K / right-click boost, ESC / P pause.
   Gamepad: left stick x steer (y back = reverse), RT/A fire, LT brake, B/LB boost.
   Touch: left half = floating joystick (sideways = steer, pull down = reverse), FIRE + BOOST buttons. */
export class Input {
  constructor() {
    this.auto = true;
    this.keys = new Set();
    this.mouse = { fire: false, boost: false };
    this.stick = { active: false, id: null, x0: 0, y0: 0, x: 0, y: 0 };
    this.btn = { fire: false, boost: false };
    this.touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    this.onPause = null;
    addEventListener('keydown', e => {
      if (e.target && e.target.tagName === 'INPUT') return;
      this.keys.add(e.code);
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if ((e.code === 'Escape' || e.code === 'KeyP') && this.onPause) this.onPause();
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
  }
  /* attach mouse + touch to the game canvas / touch layer */
  bind(canvas, touchLayer) {
    canvas.addEventListener('mousedown', e => { if (e.button === 0) this.mouse.fire = true; if (e.button === 2) this.mouse.boost = true; });
    addEventListener('mouseup', e => { if (e.button === 0) this.mouse.fire = false; if (e.button === 2) this.mouse.boost = false; });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    if (!touchLayer) return;
    const zone = touchLayer.querySelector('.stick-zone'), knob = touchLayer.querySelector('.stick-knob'), base = touchLayer.querySelector('.stick-base');
    const S = this.stick, R = 60;
    zone.addEventListener('pointerdown', e => {
      S.active = true; S.id = e.pointerId; S.x0 = e.clientX; S.y0 = e.clientY; S.x = S.y = 0;
      zone.setPointerCapture(e.pointerId);
      base.style.transform = `translate(${e.clientX - 70}px, ${e.clientY - 70}px)`; base.classList.add('on');
      knob.style.transform = 'translate(0px, 0px)';
    });
    zone.addEventListener('pointermove', e => {
      if (!S.active || e.pointerId !== S.id) return;
      let dx = e.clientX - S.x0, dy = e.clientY - S.y0; const d = Math.hypot(dx, dy);
      if (d > R) { dx *= R / d; dy *= R / d; }
      S.x = dx / R; S.y = dy / R; knob.style.transform = `translate(${dx}px, ${dy}px)`;
    });
    const end = e => { if (e.pointerId !== S.id) return; S.active = false; S.x = S.y = 0; base.classList.remove('on'); };
    zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
    for (const k of ['fire', 'boost']) {
      const b = touchLayer.querySelector('.tb-' + k);
      b.addEventListener('pointerdown', e => { e.preventDefault(); this.btn[k] = true; b.classList.add('down'); b.setPointerCapture(e.pointerId); });
      const up = () => { this.btn[k] = false; b.classList.remove('down'); };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    }
  }
  read() {
    const k = c => this.keys.has(c);
    const back = k('KeyS') || k('ArrowDown');
    let throttle = back ? -1 : (this.auto || k('KeyW') || k('ArrowUp') ? 1 : 0);
    let turn = (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0);
    let fire = k('Space') || k('KeyJ') || this.mouse.fire || this.btn.fire;
    let boost = k('ShiftLeft') || k('ShiftRight') || k('KeyK') || this.mouse.boost || this.btn.boost;
    // touch stick: push up = thrust; sideways = turn; a small dead zone; pulling back = reverse
    if (this.stick.active) {
      const { x, y } = this.stick, d = Math.hypot(x, y);
      if (d > 0.15) { turn = Math.max(-1, Math.min(1, x * 1.4)); throttle = y > 0.55 ? -Math.min(1, y) : this.auto ? 1 : y < 0.35 ? Math.min(1, 0.55 + d * 0.6) : 0; }
    }
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) {
      if (!p) continue;
      const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
      if (Math.abs(ax) > 0.15) turn = ax;
      if (ay > 0.5) throttle = -ay; else if (!this.auto && ay < -0.2) throttle = -ay;
      if (p.buttons[6] && p.buttons[6].value > 0.3) throttle = -p.buttons[6].value; // LT: brake / reverse
      fire = fire || !!(p.buttons[0] && p.buttons[0].pressed) || !!(p.buttons[5] && p.buttons[5].pressed) || !!(p.buttons[7] && p.buttons[7].value > 0.3);
      boost = boost || !!(p.buttons[1] && p.buttons[1].pressed) || !!(p.buttons[4] && p.buttons[4].pressed);
      if (p.buttons[9] && p.buttons[9].pressed && !this._startHeld && this.onPause) this.onPause();
      this._startHeld = !!(p.buttons[9] && p.buttons[9].pressed);
    }
    return { throttle, turn, fire, boost };
  }
}
