// Keyboard, mouse (with pointer lock), and touch controls.
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.look = { x: 0, y: 0 };
    this.stick = { x: 0, y: 0, id: null };
    this.isTouch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches;
    this.locked = false;
    this.lockUnavailable = !('requestPointerLock' in canvas);
    this.capture = null; // painter takes over canvas pointer events
    this.listeners = {};
    this.drag = null;
    this.touches = new Map(); // fingers on the canvas (two: a pinch)
    this.pinch = null; // how far apart the two fingers were
    this.jumpHeld = false;
    this.bind();
  }

  touchGap() {
    const [a, b] = [...this.touches.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  on(name, fn) {
    (this.listeners[name] ||= []).push(fn);
  }

  emit(name, arg) {
    for (const fn of this.listeners[name] || []) fn(arg);
  }

  moveVector() {
    let x = 0;
    let y = 0;
    const k = this.keys;
    if (k.has('KeyW') || k.has('ArrowUp')) y += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) y -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    x += this.stick.x;
    y += this.stick.y;
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  consumeLook() {
    const l = { x: this.look.x, y: this.look.y };
    this.look.x = this.look.y = 0;
    return l;
  }

  get up() {
    return this.keys.has('Space') || this.jumpHeld;
  }

  get down() {
    return this.keys.has('KeyC') || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  requestLock() {
    if (this.lockUnavailable || this.isTouch || this.locked) return;
    try {
      const p = this.canvas.requestPointerLock();
      if (p && p.catch) p.catch(() => { this.lockUnavailable = true; });
    } catch {
      this.lockUnavailable = true;
    }
  }

  exitLock() {
    if (document.pointerLockElement) document.exitPointerLock();
  }

  bind() {
    const typing = (e) => {
      const t = e.target;
      return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
    };
    addEventListener('keydown', (e) => {
      if (typing(e)) return;
      if (e.code === 'Tab') {
        e.preventDefault();
        this.emit('scores', true);
        return;
      }
      if (e.repeat) {
        this.keys.add(e.code);
        return;
      }
      this.keys.add(e.code);
      const map = {
        Space: 'jump', KeyE: 'paint', KeyT: 'taunt', KeyQ: 'sniff', KeyF: 'fire', KeyZ: 'turnL', KeyX: 'turnR', KeyM: 'menu', KeyP: 'paint',
        KeyR: 'lock', KeyG: 'decoy', KeyV: 'burst', KeyC: 'cling',
      };
      if (map[e.code]) {
        if (e.code === 'Space') e.preventDefault();
        this.emit('action', map[e.code]);
      }
      const m = /^Digit([0-9])$/.exec(e.code);
      if (m) this.emit('action', `pose:${m[1] === '0' ? 9 : Number(m[1]) - 1}`);
      else if (e.code === 'Minus') this.emit('action', 'pose:10');
      else if (e.code === 'Equal') this.emit('action', 'pose:11');
    });
    addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.code === 'Tab') this.emit('scores', false);
      if (e.code === 'Escape' && !this.locked) this.emit('action', 'escape');
    });
    addEventListener('blur', () => {
      this.keys.clear();
      this.stick.x = this.stick.y = 0;
    });

    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.canvas;
      this.emit('lock', this.locked);
    });
    document.addEventListener('pointerlockerror', () => {
      this.lockUnavailable = true;
    });
    document.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      this.look.x += e.movementX * 0.0022;
      this.look.y += e.movementY * 0.0022;
    });

    const c = this.canvas;
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('pointerdown', (e) => {
      this.emit('gesture');
      if (this.capture) {
        this.capture.down(e);
        return;
      }
      if (this.locked && e.pointerType === 'mouse') {
        if (e.button === 0) this.emit('fire-locked');
        return;
      }
      if (e.pointerType === 'touch') {
        this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (this.touches.size === 2) {
          // two fingers: a pinch to zoom (the first finger stops looking round)
          this.pinch = this.touchGap();
          this.drag = null;
          try { c.setPointerCapture(e.pointerId); } catch { /* ignore */ }
          return;
        }
      }
      if (this.drag) return;
      this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: 0, t: performance.now(), mouse: e.pointerType === 'mouse' };
      try { c.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    });
    c.addEventListener('pointermove', (e) => {
      if (this.capture) {
        this.capture.move(e);
        return;
      }
      if (this.touches.has(e.pointerId)) {
        this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (this.pinch && this.touches.size >= 2) {
          const g = this.touchGap();
          if (g > 1) this.emit('pinch', this.pinch / g);
          this.pinch = g;
          return;
        }
      }
      const d = this.drag;
      if (!d || d.id !== e.pointerId) return;
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      d.x = e.clientX;
      d.y = e.clientY;
      d.moved += Math.abs(dx) + Math.abs(dy);
      const s = d.mouse ? 0.0045 : 0.0065;
      this.look.x += dx * s;
      this.look.y += dy * s;
    });
    const end = (e) => {
      if (this.capture) {
        this.capture.up(e);
        return;
      }
      this.touches.delete(e.pointerId);
      if (this.pinch) {
        if (this.touches.size < 2) this.pinch = null;
        return;
      }
      const d = this.drag;
      if (!d || d.id !== e.pointerId) return;
      this.drag = null;
      if (d.moved < 10 && performance.now() - d.t < 450 && e.type === 'pointerup') {
        this.emit('tap', { x: e.clientX, y: e.clientY, mouse: d.mouse, button: e.button });
      }
    };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (this.capture) this.capture.wheel(e);
      else {
        // (in pixels, whether the wheel counts lines or pages)
        const dy = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
        this.emit('wheel', Math.max(-300, Math.min(300, dy)));
      }
    }, { passive: false });

    // virtual joystick
    const stick = document.getElementById('stick');
    const knob = document.getElementById('knob');
    if (stick) {
      const R = 52;
      let cx = 0;
      let cy = 0;
      const set = (e) => {
        let dx = e.clientX - cx;
        let dy = e.clientY - cy;
        const len = Math.hypot(dx, dy);
        if (len > R) {
          dx = (dx / len) * R;
          dy = (dy / len) * R;
        }
        this.stick.x = dx / R;
        this.stick.y = -dy / R;
        knob.style.transform = `translate(${dx}px, ${dy}px)`;
      };
      stick.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.emit('gesture');
        const r = stick.getBoundingClientRect();
        cx = r.left + r.width / 2;
        cy = r.top + r.height / 2;
        this.stick.id = e.pointerId;
        try { stick.setPointerCapture(e.pointerId); } catch { /* ignore */ }
        set(e);
      });
      stick.addEventListener('pointermove', (e) => {
        if (e.pointerId === this.stick.id) set(e);
      });
      const release = (e) => {
        if (e.pointerId !== this.stick.id) return;
        this.stick.id = null;
        this.stick.x = this.stick.y = 0;
        knob.style.transform = '';
      };
      stick.addEventListener('pointerup', release);
      stick.addEventListener('pointercancel', release);
    }

    // on-screen action buttons
    document.querySelectorAll('[data-action]').forEach((btn) => {
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.emit('gesture');
        const a = btn.dataset.action;
        if (a === 'jump') this.jumpHeld = true;
        this.emit('action', a);
      });
      const up = () => {
        if (btn.dataset.action === 'jump') this.jumpHeld = false;
      };
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
      btn.addEventListener('pointerleave', up);
      btn.addEventListener('click', (e) => e.preventDefault());
    });
  }
}
