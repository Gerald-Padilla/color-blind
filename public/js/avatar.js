// The "blob" character: a paintable capsule with poses.
import * as THREE from 'three';

export const HUE_COLORS = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93', '#ff924c', '#2ec4b6', '#4361ee', '#b5838d', '#f15bb5', '#00bbf9', '#9b5de5'];

const R = 0.38;
const LEN = 0.9;
const H = LEN + 2 * R; // 1.66
export const TEX = 256;

// s = scale (x, y, z) before lying down; flat = lie on back; h = collision height
export const POSES = [
  { key: 'stand', label: 'Stand', icon: '🧍', s: [1, 1, 1], flat: 0 },
  { key: 'squat', label: 'Squat', icon: '🫓', s: [1.22, 0.66, 1.22], flat: 0 },
  { key: 'ball', label: 'Ball', icon: '⚪', s: [1, 0.46, 1], flat: 0 },
  { key: 'flat', label: 'Flat', icon: '➖', s: [1.15, 1, 0.62], flat: 1 },
  { key: 'slim', label: 'Slim', icon: '▮', s: [1.3, 1.05, 0.4], flat: 0 },
  { key: 'pole', label: 'Pole', icon: '│', s: [0.6, 1.4, 0.6], flat: 0 },
];
for (const p of POSES) p.h = p.flat ? 2 * R * p.s[2] : H * p.s[1];
export const poseHalfWidth = (i) => {
  const p = POSES[i] || POSES[0];
  if (p.flat) return Math.max(R * p.s[0], (H * p.s[1]) / 2) * 0.75;
  return Math.max(R * p.s[0], R * p.s[2]) * 0.95;
};

// Capsule profile with points spaced evenly by arc length, so the paint
// texture isn't squashed along the body.
function makeGeometry() {
  const a = (Math.PI * R) / 2;
  const total = 2 * a + LEN;
  const n = 48;
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const s = (i / n) * total;
    let x;
    let y;
    if (s <= a) {
      const t = -Math.PI / 2 + s / R;
      x = R * Math.cos(t);
      y = -LEN / 2 + R * Math.sin(t);
    } else if (s <= a + LEN) {
      x = R;
      y = -LEN / 2 + (s - a);
    } else {
      const t = (s - a - LEN) / R;
      x = R * Math.cos(t);
      y = LEN / 2 + R * Math.sin(t);
    }
    pts.push(new THREE.Vector2(Math.max(0, x), y));
  }
  const g = new THREE.LatheGeometry(pts, 40);
  g.rotateY(Math.PI); // texture centre (u = 0.5) faces +z
  g.translate(0, H / 2, 0);
  g.computeBoundingSphere();
  return g;
}
const GEO = makeGeometry();

function makeBlaster(color) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.42), new THREE.MeshLambertMaterial({ color: '#2b2d42' }));
  const tank = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), new THREE.MeshLambertMaterial({ color }));
  tank.position.set(0, 0.16, -0.04);
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.2, 10), new THREE.MeshLambertMaterial({ color: '#8d99ae' }));
  nozzle.rotation.x = Math.PI / 2;
  nozzle.position.set(0, 0.02, 0.3);
  g.add(body, tank, nozzle);
  g.userData.tank = tank;
  return g;
}
export { makeBlaster };

export class Avatar {
  constructor(id, { name = '', hue = 0 } = {}) {
    this.id = id;
    this.hue = hue;
    this.root = new THREE.Group();
    this.poseGroup = new THREE.Group();
    this.root.add(this.poseGroup);

    this.canvas = document.createElement('canvas');
    this.canvas.width = this.canvas.height = TEX;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
    this.material = new THREE.MeshLambertMaterial({ map: this.tex });
    this.body = new THREE.Mesh(GEO, this.material);
    this.body.castShadow = true;
    this.body.receiveShadow = true;
    this.body.userData.avatar = this;
    this.poseGroup.add(this.body);

    this.blaster = makeBlaster(HUE_COLORS[hue % HUE_COLORS.length]);
    this.blaster.position.set(0.42, 0.85, 0.22);
    this.blaster.visible = false;
    this.root.add(this.blaster);

    this.arrow = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.55, 12), new THREE.MeshBasicMaterial({ color: '#ffd60a' }));
    this.arrow.rotation.x = Math.PI;
    this.arrow.visible = false;
    this.root.add(this.arrow);

    this.pose = 0;
    this.cur = { sx: 1, sy: 1, sz: 1, flat: 0 };
    this.kind = 'hider';
    this.avg = '#f2f2f2';
    this.paintSeq = 0;
    this.tag = null;
    this.setName(name);
    this.resetPaint();
  }

  get height() {
    return POSES[this.pose].h;
  }

  setName(name) {
    if (this.tag && this.tagText === name) return;
    this.tagText = name;
    if (this.tag) {
      this.root.remove(this.tag);
      this.tag.material.map.dispose();
      this.tag.material.dispose();
    }
    const cv = document.createElement('canvas');
    const g = cv.getContext('2d');
    const font = 'bold 36px system-ui, sans-serif';
    g.font = font;
    const w = Math.ceil(g.measureText(name).width) + 28;
    cv.width = w;
    cv.height = 52;
    g.font = font;
    g.fillStyle = 'rgba(20,16,40,0.72)';
    const r = 18;
    g.beginPath();
    g.roundRect(0, 0, w, 52, r);
    g.fill();
    g.fillStyle = HUE_COLORS[this.hue % HUE_COLORS.length];
    g.fillRect(10, 40, w - 20, 4);
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(name, w / 2, 24);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true });
    this.tag = new THREE.Sprite(mat);
    this.tag.scale.set((w / 52) * 0.32, 0.32, 1);
    this.tag.renderOrder = 10;
    this.root.add(this.tag);
  }

  setKind(kind) {
    this.kind = kind;
    this.blaster.visible = kind === 'seeker';
    if (kind === 'seeker') this.drawSeekerSkin();
  }

  setPose(i, instant = false) {
    this.pose = Math.max(0, Math.min(POSES.length - 1, i | 0));
    if (instant) {
      const p = POSES[this.pose];
      Object.assign(this.cur, { sx: p.s[0], sy: p.s[1], sz: p.s[2], flat: p.flat });
      this.applyPose();
    }
  }

  applyPose() {
    const c = this.cur;
    this.poseGroup.scale.set(c.sx, c.sy, c.sz);
    this.poseGroup.rotation.x = (-Math.PI / 2) * c.flat;
    this.poseGroup.position.set(0, c.flat * R * c.sz, (c.flat * H * c.sy) / 2);
  }

  update(dt, t) {
    const p = POSES[this.pose];
    const k = 1 - Math.exp(-dt * 14);
    const c = this.cur;
    c.sx += (p.s[0] - c.sx) * k;
    c.sy += (p.s[1] - c.sy) * k;
    c.sz += (p.s[2] - c.sz) * k;
    c.flat += (p.flat - c.flat) * k;
    this.applyPose();
    const top = c.flat > 0.5 ? p.h : H * c.sy;
    if (this.tag) this.tag.position.set(0, top + 0.32, 0);
    if (this.arrow.visible) {
      this.arrow.position.set(0, top + 0.75 + Math.sin(t * 5) * 0.12, 0);
      this.arrow.rotation.y = t * 2;
    }
  }

  // -------------------------------------------------------------- painting
  resetPaint() {
    this.paintSeq++;
    const g = this.ctx;
    g.fillStyle = '#f2f2f2';
    g.fillRect(0, 0, TEX, TEX);
    this.drawEyes();
    this.markDirty();
  }

  drawEyes() {
    const g = this.ctx;
    const y = (1 - 0.79) * TEX;
    for (const dx of [-14, 14]) {
      g.fillStyle = '#1c1c28';
      g.beginPath();
      g.ellipse(TEX / 2 + dx, y, 5.5, 10, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(TEX / 2 + dx + 1.5, y - 4, 2, 0, Math.PI * 2);
      g.fill();
    }
  }

  drawSeekerSkin() {
    this.paintSeq++;
    const g = this.ctx;
    const hue = HUE_COLORS[this.hue % HUE_COLORS.length];
    g.fillStyle = hue;
    g.fillRect(0, 0, TEX, TEX);
    // hazard belt
    const y0 = TEX * 0.58;
    g.fillStyle = '#1c1c28';
    g.fillRect(0, y0, TEX, 22);
    g.fillStyle = '#ffd60a';
    for (let x = -22; x < TEX + 22; x += 22) {
      g.beginPath();
      g.moveTo(x, y0);
      g.lineTo(x + 11, y0);
      g.lineTo(x + 22, y0 + 22);
      g.lineTo(x + 11, y0 + 22);
      g.closePath();
      g.fill();
    }
    // goggles
    const gy = (1 - 0.79) * TEX;
    g.fillStyle = '#1c1c28';
    g.fillRect(0, gy - 9, TEX, 18);
    for (const dx of [-16, 16]) {
      g.fillStyle = '#1c1c28';
      g.beginPath();
      g.arc(TEX / 2 + dx, gy, 15, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#7df9ff';
      g.beginPath();
      g.arc(TEX / 2 + dx, gy, 10, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(TEX / 2 + dx - 3, gy - 3, 3, 0, Math.PI * 2);
      g.fill();
    }
    this.markDirty();
  }

  markDirty() {
    this.tex.needsUpdate = true;
    this.avgDirty = true;
  }

  // u, v in texture space; r in pixels
  dab(u, v, r, color) {
    const g = this.ctx;
    const x = u * TEX;
    const y = (1 - v) * TEX;
    g.fillStyle = color;
    for (const ox of [-TEX, 0, TEX]) {
      if (x + ox + r < 0 || x + ox - r > TEX) continue;
      g.beginPath();
      g.arc(x + ox, y, r, 0, Math.PI * 2);
      g.fill();
    }
  }

  spray(u, v, r, color) {
    const g = this.ctx;
    const x = u * TEX;
    const y = (1 - v) * TEX;
    g.fillStyle = color;
    const n = Math.ceil(r * 0.9);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.sqrt(Math.random()) * r;
      const s = 0.7 + Math.random() * 1.1;
      const px = x + Math.cos(a) * d;
      const py = y + Math.sin(a) * d;
      for (const ox of [-TEX, 0, TEX]) {
        if (px + ox < -2 || px + ox > TEX + 2) continue;
        g.fillRect(px + ox - s / 2, py - s / 2, s, s);
      }
    }
  }

  fill(color) {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(0, 0, TEX, TEX);
  }

  snapshot() {
    return this.ctx.getImageData(0, 0, TEX, TEX);
  }

  restore(img) {
    this.ctx.putImageData(img, 0, 0);
    this.markDirty();
  }

  sampleUV(u, v) {
    u -= Math.floor(u);
    const x = Math.min(TEX - 1, Math.floor(u * TEX));
    const y = Math.min(TEX - 1, Math.max(0, Math.floor((1 - v) * TEX)));
    const d = this.ctx.getImageData(x, y, 1, 1).data;
    return `#${[d[0], d[1], d[2]].map((n) => n.toString(16).padStart(2, '0')).join('')}`;
  }

  averageColor() {
    if (!this.avgDirty) return this.avg;
    this.avgDirty = false;
    const cv = Avatar._tiny || (Avatar._tiny = Object.assign(document.createElement('canvas'), { width: 4, height: 4 }));
    const g = cv.getContext('2d', { willReadFrequently: true });
    g.clearRect(0, 0, 4, 4);
    g.drawImage(this.canvas, 0, 0, 4, 4);
    const d = g.getImageData(0, 0, 4, 4).data;
    let r = 0;
    let gg = 0;
    let b = 0;
    for (let i = 0; i < 64; i += 4) {
      r += d[i];
      gg += d[i + 1];
      b += d[i + 2];
    }
    this.avg = `rgb(${Math.round(r / 16)},${Math.round(gg / 16)},${Math.round(b / 16)})`;
    return this.avg;
  }

  toDataURL() {
    return this.canvas.toDataURL('image/png');
  }

  loadPaint(url) {
    const seq = ++this.paintSeq;
    const img = new Image();
    img.onload = () => {
      if (seq !== this.paintSeq) return;
      this.ctx.clearRect(0, 0, TEX, TEX);
      this.ctx.drawImage(img, 0, 0, TEX, TEX);
      this.markDirty();
    };
    img.src = url;
  }

  setReveal(on) {
    this.arrow.visible = !!on;
  }

  dispose() {
    this.tex.dispose();
    this.material.dispose();
    if (this.tag) {
      this.tag.material.map.dispose();
      this.tag.material.dispose();
    }
  }
}
