// Paint mode: orbit around your own blob and paint it.
import * as THREE from 'three';
import { sampleHit } from './world.js';

const SIZES = [3, 6, 11, 18];
const PALETTE = ['#ffffff', '#d9d9d9', '#8c8c8c', '#3a3a3a', '#111111', '#e63946', '#f4a261', '#ffd166', '#8ac926', '#2a9d8f', '#219ebc', '#3d5a80', '#6a4c93', '#ff99c8', '#8d5524', '#c9a27e'];

const $ = (id) => document.getElementById(id);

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
      b.title = c;
      b.addEventListener('click', () => this.setColor(c));
      pal.appendChild(b);
    }
    document.querySelectorAll('[data-tool]').forEach((b) => b.addEventListener('click', () => this.setTool(b.dataset.tool)));
    document.querySelectorAll('[data-size]').forEach((b) => b.addEventListener('click', () => this.setSize(Number(b.dataset.size))));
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
      this.avatar.fill('#f2f2f2');
      this.avatar.drawEyes();
      this.avatar.markDirty();
      this.onChange();
    });
    this.setColor(this.color);
    this.setTool('brush');
    this.setSize(1);
  }

  setTool(t) {
    this.tool = t;
    if (t === 'brush' || t === 'spray') this.lastPaintTool = t;
    document.querySelectorAll('[data-tool]').forEach((b) => b.classList.toggle('on', b.dataset.tool === t));
    const hints = {
      brush: 'Drag on your blob to paint. Drag around it to turn the camera.',
      spray: 'Spray speckles. Good for grass, gravel and leaves.',
      fill: 'Tap your blob to paint it all one colour.',
      pick: 'Tap anything in the world to grab its exact colour.',
    };
    $('paintHint').textContent = hints[t];
  }

  setSize(i) {
    this.size = i;
    document.querySelectorAll('[data-size]').forEach((b) => b.classList.toggle('on', Number(b.dataset.size) === i));
  }

  setColor(c) {
    this.color = c;
    $('curSwatch').style.background = c;
    $('colorInput').value = c;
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
      b.title = rc;
      b.addEventListener('click', () => this.setColor(rc));
      box.appendChild(b);
    }
  }

  open(avatar, facing) {
    this.avatar = avatar;
    this.active = true;
    this.undoStack = [];
    this.orbit.yaw = facing; // look at the front of the blob
    this.orbit.pitch = avatar.pose === 3 ? 1.1 : 0.2;
    this.orbit.dist = 3.0;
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
    return this.ray.intersectObject(this.avatar.body, false)[0] || null;
  }

  paintAt(x, y) {
    const hit = this.hitBody(x, y);
    if (!hit || !hit.uv) return false;
    const r = SIZES[this.size];
    if (this.tool === 'spray') this.avatar.spray(hit.uv.x, hit.uv.y, r * 1.6, this.color);
    else this.avatar.dab(hit.uv.x, hit.uv.y, r, this.color);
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
    this.toast(`Picked ${c}`);
    this.setTool(this.lastPaintTool);
  }

  // ----------------------------------------------------------- pointer
  down(e) {
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { this.input.canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), dist: this.orbit.dist };
      if (this.press && this.press.mode === 'paint') this.endStroke();
      this.press = null;
      return;
    }
    if (this.pointers.size > 2) return;
    const p = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, mode: 'orbit' };
    const orbitOnly = e.pointerType === 'mouse' && e.button !== 0;
    if (!orbitOnly) {
      if (this.tool === 'brush' || this.tool === 'spray') {
        if (this.hitBody(e.clientX, e.clientY)) {
          this.pushUndo();
          p.mode = 'paint';
          this.paintAt(e.clientX, e.clientY);
          this.avatar.markDirty();
        }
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
      return;
    }
    const p = this.press;
    if (!p || p.id !== e.pointerId) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (p.mode === 'paint') {
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 3));
      for (let i = 1; i <= steps; i++) this.paintAt(p.x + (dx * i) / steps, p.y + (dy * i) / steps);
      this.avatar.markDirty();
    } else {
      if (p.mode !== 'orbit' && Math.hypot(e.clientX - p.x0, e.clientY - p.y0) > 8) p.mode = 'orbit';
      if (p.mode === 'orbit') {
        this.orbit.yaw -= dx * 0.009;
        this.orbit.pitch = Math.min(1.45, Math.max(-0.6, this.orbit.pitch + dy * 0.007));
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
    if (p.mode === 'paint') this.endStroke();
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
  update(_dt, solids) {
    if (!this.avatar) return;
    const root = this.avatar.root.position;
    const h = this.avatar.height;
    const center = new THREE.Vector3(root.x, root.y + h / 2, root.z);
    const o = this.orbit;
    const dir = new THREE.Vector3(Math.sin(o.yaw) * Math.cos(o.pitch), Math.sin(o.pitch), Math.cos(o.yaw) * Math.cos(o.pitch));
    let dist = o.dist;
    this.ray.set(center, dir);
    this.ray.far = dist + 0.2;
    const hit = this.ray.intersectObjects(solids, false)[0];
    if (hit) dist = Math.max(0.7, hit.distance - 0.12);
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
