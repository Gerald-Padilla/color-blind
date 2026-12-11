// Paint mode: orbit around your own character and paint it.
import * as THREE from 'three';
import { sampleHit } from './world.js';
import { POSES } from './avatar.js';

const SIZE_MIN = 3; // brush radius range (texture pixels)
const SIZE_MAX = 40;
const PALETTE = ['#ffffff', '#d9d9d9', '#8c8c8c', '#3a3a3a', '#111111', '#e63946', '#f4a261', '#ffd166', '#8ac926', '#2a9d8f', '#219ebc', '#3d5a80', '#6a4c93', '#ff99c8', '#8d5524', '#c9a27e'];

const $ = (id) => document.getElementById(id);

// ------------------------------------------------------------------ colour names
// Everyday words for any colour ("Dark olive", "Pale pink", "Bluish grey") instead of hex codes.
const HUE_NAMES = [[12, 'red'], [24, 'red-orange'], [41, 'orange'], [66, 'yellow'], [85, 'lime'], [150, 'green'], [165, 'sea green'], [188, 'teal'], [210, 'sky blue'], [245, 'blue'], [262, 'indigo'], [285, 'violet'], [300, 'purple'], [335, 'magenta'], [350, 'rose'], [361, 'red']];
const hueName = (h) => HUE_NAMES.find(([end]) => h < end)[1];

function toHSL(hex) {
  const n = parseInt(String(hex).replace('#', '').padEnd(6, '0').slice(0, 6), 16) || 0;
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  let s = 0;
  if (d > 1e-6) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  return [h, s, l, d];
}

export function colorName(hex) {
  const [h, s, l, chroma] = toHSL(hex);
  let name;
  if (chroma < 0.06 || s < 0.08) {
    // greys
    if (l < 0.09) name = 'black';
    else if (l < 0.25) name = 'charcoal';
    else if (l < 0.45) name = 'dark grey';
    else if (l < 0.68) name = 'grey';
    else if (l < 0.9) name = 'light grey';
    else name = 'white';
  } else if (chroma < 0.13 && l > 0.12 && l < 0.8) {
    // nearly grey, with a tint
    const tint = h < 20 || h >= 330 ? 'reddish' : h < 50 ? 'brownish' : h < 70 ? 'yellowish' : h < 170 ? 'greenish' : h < 260 ? 'bluish' : 'purplish';
    name = `${tint} ${l < 0.35 ? 'dark grey' : l > 0.7 ? 'light grey' : 'grey'}`;
  } else if (h >= 12 && h < 50 && l < 0.45) name = l < 0.2 ? 'dark brown' : h < 22 ? 'reddish brown' : 'brown';
  else if (h >= 12 && h < 65 && l >= 0.8) name = h < 34 ? 'peach' : 'cream';
  else if (h >= 15 && h < 50 && s < 0.55 && l >= 0.5) name = l < 0.66 ? 'tan' : 'beige';
  else if (h >= 50 && h < 85 && l < 0.36) name = l < 0.2 ? 'dark olive' : 'olive';
  else if (h >= 210 && h < 262 && l < 0.26) name = 'navy';
  else if (h >= 170 && h < 200 && l >= 0.45 && l < 0.8 && s > 0.6) name = 'cyan';
  else if ((h >= 345 || h < 12) && l < 0.28) name = 'maroon';
  else if ((h >= 315 || h < 12) && l >= 0.72) name = l > 0.88 ? 'pale pink' : 'pink';
  else if (h >= 262 && h < 315 && l >= 0.74) name = 'lavender';
  else if (h >= 85 && h < 188 && l >= 0.8) name = 'mint';
  else {
    const mods = [];
    if (l < 0.2) mods.push('very dark');
    else if (l < 0.35) mods.push('dark');
    else if (l > 0.86) mods.push('pale');
    else if (l > 0.68) mods.push('light');
    if (s < 0.3 && l <= 0.86) mods.push('muted');
    else if (s > 0.85 && l > 0.42 && l < 0.62) mods.push('bright');
    name = [...mods, hueName(h)].join(' ');
  }
  return name.charAt(0).toUpperCase() + name.slice(1);
}

export class Painter {
  constructor({ camera, world, input, sfx, others, onChange, onTurn, onClose, toast }) {
    Object.assign(this, { camera, world, input, sfx, others, onChange, onTurn, onClose, toast });
    this.active = false;
    this.avatar = null;
    this.tool = 'brush';
    this.lastPaintTool = 'brush';
    this.size = 1;
    this.color = '#e63946';
    this.recent = [];
    this.undoStack = [];
    this.orbit = { yaw: 0, pitch: 0.2, dist: 2.6 };
    this.minPitch = -0.6;
    this.pointers = new Map();
    this.press = null;
    this.pinch = null;
    this.ray = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
    this.buildUI();
  }

  buildUI() {
    const pal = $('palette');
    for (const c of PALETTE) {
      const b = document.createElement('button');
      b.className = 'swatch';
      b.style.background = c;
      b.title = colorName(c);
      b.addEventListener('click', () => this.setColor(c));
      pal.appendChild(b);
    }
    document.querySelectorAll('[data-tool]').forEach((b) => b.addEventListener('click', () => this.clickTool(b.dataset.tool)));
    $('sizeRange').addEventListener('input', (e) => this.setSize(Number(e.target.value)));
    $('colorInput').addEventListener('input', (e) => this.setColor(e.target.value));
    $('undoBtn').addEventListener('click', () => this.undo());
    $('doneBtn').addEventListener('click', () => this.onClose());
    $('turnL').addEventListener('click', () => this.onTurn(Math.PI / 8));
    $('turnR').addEventListener('click', () => this.onTurn(-Math.PI / 8));
    $('darker').addEventListener('click', () => this.shiftColor(-0.06));
    $('lighter').addEventListener('click', () => this.shiftColor(0.06));
    $('clearBtn').addEventListener('click', () => {
      if (!this.avatar) return;
      this.pushUndo();
      this.avatar.resetPaint();
      this.onChange();
    });
    this.setColor(this.color);
    this.setTool('brush');
    this.setSize(10);
  }

  // Tapping the active brush/spray again puts it down and switches to Move.
  clickTool(t) {
    if ((t === 'brush' || t === 'spray') && this.tool === t) t = 'move';
    this.setTool(t);
  }

  setTool(t) {
    this.tool = t;
    if (t === 'brush' || t === 'spray') this.lastPaintTool = t;
    document.querySelectorAll('[data-tool]').forEach((b) => b.classList.toggle('on', b.dataset.tool === t));
    const turn = this.input.isTouch ? 'two fingers' : 'right-drag';
    const hints = {
      move: 'Drag to turn the camera around you. Pick Brush or Spray to paint again.',
      brush: `Drag to paint: it lands wherever you cross your body. Use ✋ Move or ${turn} to turn the camera.`,
      spray: `Spray speckles for grass, gravel and leaves. Use ✋ Move or ${turn} to turn the camera.`,
      fill: 'Tap your body to paint it all one colour. Drag to turn the camera.',
      pick: 'Tap anything in the world to grab its exact colour.',
    };
    $('paintHint').textContent = hints[t];
  }

  // Brush size: a radius from the slider, shown as a dot that grows with it.
  setSize(r) {
    this.size = Math.min(SIZE_MAX, Math.max(SIZE_MIN, Math.round(r) || 10));
    $('sizeRange').value = String(this.size);
    const d = Math.round(4 + ((this.size - SIZE_MIN) / (SIZE_MAX - SIZE_MIN)) * 24);
    const dot = $('sizeDot');
    dot.style.width = dot.style.height = `${d}px`;
  }

  setColor(c) {
    this.color = c;
    $('curSwatch').style.background = c;
    $('colorInput').value = c;
    $('sizeDot').style.background = c;
    const name = colorName(c);
    $('colorName').textContent = name;
    $('curSwatch').title = `${name}: choose any colour`;
  }

  shiftColor(amt) {
    const c = new THREE.Color(this.color);
    const hsl = {};
    c.getHSL(hsl);
    c.setHSL(hsl.h, hsl.s, Math.min(1, Math.max(0, hsl.l + amt)));
    this.setColor(`#${c.getHexString()}`);
  }

  addRecent(c) {
    this.recent = [c, ...this.recent.filter((x) => x !== c)].slice(0, 8);
    const box = $('recent');
    box.innerHTML = '';
    for (const rc of this.recent) {
      const b = document.createElement('button');
      b.className = 'swatch';
      b.style.background = rc;
      b.title = colorName(rc);
      b.addEventListener('click', () => this.setColor(rc));
      box.appendChild(b);
    }
  }

  open(avatar, facing, view = {}) {
    this.avatar = avatar;
    this.active = true;
    this.undoStack = [];
    this.orbit.yaw = facing; // look at the front of the blob
    this.orbit.pitch = view.pitch ?? (POSES[avatar.pose]?.key === 'sit' ? 1.1 : 0.2);
    // stuck to a ceiling you need to look up at it
    this.minPitch = avatar.stuck ? -1.4 : -0.6;
    this.orbit.dist = 2.6;
    this.input.capture = this;
    $('paintPanel').classList.remove('hidden');
    document.body.classList.add('painting');
  }

  close() {
    if (!this.active) return;
    this.active = false;
    this.input.capture = null;
    this.pointers.clear();
    this.press = null;
    this.pinch = null;
    $('paintPanel').classList.add('hidden');
    document.body.classList.remove('painting');
    this.clearView();
  }

  pushUndo() {
    this.undoStack.push(this.avatar.snapshot());
    if (this.undoStack.length > 20) this.undoStack.shift();
  }

  undo() {
    const img = this.undoStack.pop();
    if (!img) return;
    this.avatar.restore(img);
    this.onChange();
  }

  setRay(x, y) {
    const r = this.input.canvas.getBoundingClientRect();
    this.ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(this.ndc, this.camera);
    this.ray.far = 100;
  }

  hitBody(x, y) {
    this.setRay(x, y);
    return this.ray.intersectObjects(this.avatar.meshes, false)[0] || null;
  }

  // Paint where (x, y) lands on the body. A stroke saves one undo step,
  // taken just before its first dab actually touches the body.
  paintAt(x, y, stroke) {
    const hit = this.hitBody(x, y);
    if (!hit || !hit.uv) return false;
    if (stroke && !stroke.painted) {
      this.pushUndo();
      stroke.painted = true;
    }
    const r = this.size;
    const spray = this.tool === 'spray';
    this.avatar.dab(hit, spray ? r * 1.6 : r, this.color, spray);
    return true;
  }

  pick(x, y) {
    this.setRay(x, y);
    this.ray.far = 80;
    const targets = this.world.pickables.concat(this.others());
    const hit = this.ray.intersectObjects(targets, false)[0];
    if (!hit) return;
    const c = sampleHit(hit);
    if (!c) return;
    this.setColor(c);
    this.addRecent(c);
    this.sfx.pick();
    this.toast(`Picked ${colorName(c).toLowerCase()}`);
    this.setTool(this.lastPaintTool);
  }

  // ----------------------------------------------------------- pointer
  down(e) {
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { this.input.canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    if (this.pointers.size === 2) {
      // Two fingers: pinch to zoom, move together to turn the camera.
      const [a, b] = [...this.pointers.values()];
      this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), dist: this.orbit.dist, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
      if (this.press && this.press.mode === 'paint' && this.press.painted) this.endStroke();
      this.press = null;
      return;
    }
    if (this.pointers.size > 2) return;
    const p = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, mode: 'orbit', painted: false };
    const orbitOnly = e.pointerType === 'mouse' && e.button !== 0; // right/middle drag always turns the camera
    if (!orbitOnly) {
      if (this.tool === 'brush' || this.tool === 'spray') {
        // Every drag paints; it only leaves marks where it crosses the body.
        p.mode = 'paint';
        if (this.paintAt(e.clientX, e.clientY, p)) this.avatar.markDirty();
      } else if (this.tool === 'fill') {
        p.mode = 'fill?';
      } else if (this.tool === 'pick') {
        p.mode = 'pick?';
      }
    }
    this.press = p;
  }

  move(e) {
    if (!this.pointers.has(e.pointerId)) return;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pinch && this.pointers.size >= 2) {
      const [a, b] = [...this.pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      this.orbit.dist = Math.min(5, Math.max(1.1, (this.pinch.dist * this.pinch.d) / Math.max(20, d)));
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      this.orbit.yaw -= (mx - this.pinch.mx) * 0.009;
      this.orbit.pitch = Math.min(1.45, Math.max(this.minPitch, this.orbit.pitch + (my - this.pinch.my) * 0.007));
      this.pinch.mx = mx;
      this.pinch.my = my;
      return;
    }
    const p = this.press;
    if (!p || p.id !== e.pointerId) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (p.mode === 'paint') {
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 3));
      let hit = false;
      for (let i = 1; i <= steps; i++) hit = this.paintAt(p.x + (dx * i) / steps, p.y + (dy * i) / steps, p) || hit;
      if (hit) this.avatar.markDirty();
    } else {
      if (p.mode !== 'orbit' && Math.hypot(e.clientX - p.x0, e.clientY - p.y0) > 8) p.mode = 'orbit';
      if (p.mode === 'orbit') {
        this.orbit.yaw -= dx * 0.009;
        this.orbit.pitch = Math.min(1.45, Math.max(this.minPitch, this.orbit.pitch + dy * 0.007));
      }
    }
    p.x = e.clientX;
    p.y = e.clientY;
  }

  up(e) {
    this.pointers.delete(e.pointerId);
    if (this.pointers.size < 2) this.pinch = null;
    const p = this.press;
    if (!p || p.id !== e.pointerId) return;
    this.press = null;
    if (p.mode === 'paint') {
      if (p.painted) this.endStroke();
    }
    else if (p.mode === 'pick?' && e.type === 'pointerup') this.pick(e.clientX, e.clientY);
    else if (p.mode === 'fill?' && e.type === 'pointerup' && this.hitBody(e.clientX, e.clientY)) {
      this.pushUndo();
      this.avatar.fill(this.color);
      this.avatar.markDirty();
      this.sfx.pick();
      this.onChange();
    }
  }

  endStroke() {
    this.avatar.markDirty();
    this.onChange();
  }

  wheel(e) {
    this.orbit.dist = Math.min(5, Math.max(1.1, this.orbit.dist * (e.deltaY > 0 ? 1.1 : 0.9)));
  }

  // ----------------------------------------------------------- camera
  update() {
    if (!this.avatar) return;
    const center = this.avatar.centerPoint();
    const o = this.orbit;
    const dir = new THREE.Vector3(Math.sin(o.yaw) * Math.cos(o.pitch), Math.sin(o.pitch), Math.cos(o.yaw) * Math.cos(o.pitch));
    let dist = o.dist;
    const hit = this.world.rayHit(center, dir, dist + 0.2); // collider boxes, not meshes: cheap
    if (hit !== null) dist = Math.max(0.7, hit - 0.12);
    this.camera.position.copy(center).addScaledVector(dir, dist);
    if (this.camera.position.y < 0.08) this.camera.position.y = 0.08;
    this.camera.lookAt(center);
    // Keep the blob in the clear space above the paint panel.
    const vw = innerWidth;
    const vh = innerHeight;
    const panel = $('paintPanel').offsetHeight || 0;
    const shift = Math.round(Math.min(panel * 0.45, vh * 0.25));
    const view = this.camera.view;
    if (!view || !view.enabled || view.offsetY !== shift || view.fullWidth !== vw || view.fullHeight !== vh) {
      this.camera.setViewOffset(vw, vh, 0, shift, vw, vh);
    }
  }

  clearView() {
    if (this.camera.view && this.camera.view.enabled) this.camera.clearViewOffset();
  }
}
