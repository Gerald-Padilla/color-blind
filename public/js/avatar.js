// Human-shaped, paintable mannequin with poses.
// Every body part maps into its own rectangle of one shared paint texture,
// so painting, the colour picker and network sync all work on one canvas.
import * as THREE from 'three';

export const HUE_COLORS = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93', '#ff924c', '#2ec4b6', '#4361ee', '#b5838d', '#f15bb5', '#00bbf9', '#9b5de5'];

export const TEX = 512;
const SCALE = 0.92; // overall body size
const THIGH = 0.37;
const SHIN = 0.34;
const HIP_DROP = 0.04;
const ANKLE_H = 0.085;
const BASE = '#f2f2f2';

// ---------------------------------------------------------------------------
// Geometry: capsules lathed with points spaced by arc length (even texel density)
function capsule(R, L, radial = 18, n = 22) {
  const a = (Math.PI * R) / 2;
  const total = 2 * a + L;
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const s = (i / n) * total;
    let x;
    let y;
    if (s <= a) {
      const t = -Math.PI / 2 + s / R;
      x = R * Math.cos(t);
      y = -L / 2 + R * Math.sin(t);
    } else if (s <= a + L) {
      x = R;
      y = -L / 2 + (s - a);
    } else {
      const t = (s - a - L) / R;
      x = R * Math.cos(t);
      y = L / 2 + R * Math.sin(t);
    }
    pts.push(new THREE.Vector2(Math.max(0, x), y));
  }
  const g = new THREE.LatheGeometry(pts, radial);
  g.rotateY(Math.PI); // texture centre (u = 0.5) faces +z (the front)
  return g;
}

// Part specs: radius, straight length, shape scale, atlas size in px
const SPECS = {
  torso: { R: 0.15, L: 0.16, s: [1.18, 1, 0.78], px: [224, 144] },
  pelvis: { R: 0.14, L: 0.06, s: [1.15, 1, 0.85], px: [224, 112] },
  head: { R: 0.12, L: 0.04, s: [1, 1, 1.05], px: [208, 112] },
  thigh: { R: 0.07, L: 0.24, px: [112, 112] },
  shin: { R: 0.055, L: 0.25, px: [96, 104] },
  upperArm: { R: 0.05, L: 0.17, px: [80, 80] },
  forearm: { R: 0.045, L: 0.16, px: [72, 72] },
  foot: { R: 0.045, L: 0.09, s: [1, 0.85, 1], px: [80, 64] },
  hand: { R: 0.05, L: 0.03, s: [0.8, 1, 0.55], px: [72, 48] },
};
const PART_LIST = ['torso', 'pelvis', 'head', 'thighL', 'thighR', 'shinL', 'shinR', 'upperArmL', 'upperArmR', 'forearmL', 'forearmR', 'footL', 'footR', 'handL', 'handR'];
const specOf = (name) => SPECS[name.replace(/[LR]$/, '')];

// Shelf-pack the parts into the atlas (3px gutter around each rect).
const RECTS = (() => {
  const out = {};
  const items = PART_LIST.map((n) => ({ n, w: specOf(n).px[0], h: specOf(n).px[1] }));
  let x = 3;
  let y = 3;
  let rowH = 0;
  for (const it of items) {
    if (x + it.w + 3 > TEX) {
      x = 3;
      y += rowH + 6;
      rowH = 0;
    }
    out[it.n] = { x, y, w: it.w, h: it.h };
    x += it.w + 6;
    rowH = Math.max(rowH, it.h);
  }
  return out;
})();

const GEOS = {};
function partGeometry(name) {
  if (GEOS[name]) return GEOS[name];
  const sp = specOf(name);
  const g = capsule(sp.R, sp.L);
  const r = RECTS[name];
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    uv.setXY(i, (r.x + u * r.w) / TEX, 1 - (r.y + (1 - v) * r.h) / TEX);
  }
  if (sp.s) g.scale(...sp.s);
  const total = sp.L + 2 * sp.R;
  if (/^foot/.test(name)) {
    g.rotateX(Math.PI / 2); // lie along +z (toes forward)
    g.translate(0, 0, total / 2 - sp.R);
  } else if (!/^(torso|pelvis|head)$/.test(name)) {
    g.translate(0, -total / 2 + sp.R * 0.5, 0); // hang down from the joint
  }
  g.computeBoundingSphere();
  g.computeBoundingBox();
  GEOS[name] = g;
  return g;
}

// ---------------------------------------------------------------------------
// Poses. Joint angles in radians, given for the left side ([x, y, z]); the
// right side mirrors them unless given explicitly (e.g. "hipR").
// x: + bends forward for spine/neck/knee-back; - swings arm/leg forward.
export const POSES = [
  { key: 'stand', label: 'Stand', icon: '🧍', j: { sh: [0.05, 0, 0.1], el: [-0.12, 0, 0], hip: [0, 0, 0.03] } },
  { key: 'crouch', label: 'Crouch', icon: '🦆', j: { spine: [0.35, 0, 0], neck: [-0.25, 0, 0], sh: [-0.55, 0, 0.12], el: [-0.9, 0, 0], hip: [-1.25, 0, 0.14], kn: [2.05, 0, 0] } },
  { key: 'kneel', label: 'Kneel', icon: '🧎', j: { spine: [0.05, 0, 0], sh: [-0.15, 0, 0.1], el: [-0.6, 0, 0], hip: [0, 0, 0.06], kn: [1.57, 0, 0], anL: [0.7, 0, 0], hipR: [-1.45, 0, -0.06], knR: [1.45, 0, 0] } },
  { key: 'sit', label: 'Sit', icon: '🪑', j: { sh: [-0.35, 0, 0.08], el: [-0.95, 0, 0], hip: [-1.57, 0, 0.08], kn: [1.57, 0, 0] } },
  { key: 'floor', label: 'Floor', icon: '🧘', j: { spine: [-0.1, 0, 0], sh: [0.55, 0, 0.2], el: [0, 0, 0], hip: [-1.48, 0, 0.16], kn: [0.12, 0, 0] }, minY: 0.18 },
  { key: 'ball', label: 'Ball', icon: '⚪', j: { spine: [0.8, 0, 0], neck: [0.55, 0, 0], sh: [-1.25, 0, -0.25], el: [-1.2, 0, 0], hip: [-2.3, 0, 0.12], kn: [2.6, 0, 0] }, minY: 0.18 },
  { key: 'lie', label: 'Lie', icon: '🛌', lie: 1, j: { sh: [0, 0, 0.14], el: [-0.1, 0, 0], hip: [0, 0, 0.05], an: [0.6, 0, 0] } },
  { key: 'prone', label: 'Prone', icon: '🐊', lie: -1, j: { sh: [0, 0, 0.14], hip: [0, 0, 0.05], an: [1.2, 0, 0] } },
  { key: 'star', label: 'Star', icon: '⭐', j: { sh: [0, 0, 1.5], el: [0, 0, 0], hip: [0, 0, 0.32] } },
  { key: 'reach', label: 'Reach', icon: '🙌', j: { sh: [0, 0, 2.95], el: [0, 0, 0], hip: [0, 0, 0.02], an: [0.45, 0, 0] } },
];

const JOINTS = ['spine', 'neck', 'shL', 'elL', 'wrL', 'shR', 'elR', 'wrR', 'hipL', 'knL', 'anL', 'hipR', 'knR', 'anR'];
const NJ = JOINTS.length;
// pose vector layout: [joint xyz * NJ, hipsY, bodyRotX, bodyY]
const VLEN = NJ * 3 + 3;

function poseVector(p) {
  const v = new Float32Array(VLEN);
  const j = p.j;
  const get = (k) => j[k] || [0, 0, 0];
  const mirror = (a) => [a[0], -a[1], -a[2]];
  const map = {
    spine: get('spine'),
    neck: get('neck'),
    shL: get('sh'),
    elL: get('el'),
    wrL: get('wr'),
    shR: j.shR || mirror(get('sh')),
    elR: j.elR || mirror(get('el')),
    wrR: j.wrR || mirror(get('wr')),
    hipL: get('hip'),
    knL: get('kn'),
    hipR: j.hipR || mirror(get('hip')),
    knR: j.knR || mirror(get('kn')),
  };
  // keep feet flat on the floor unless the pose says otherwise ("an" = both, "anL"/"anR" = one)
  map.anL = j.anL || j.an || [-(map.hipL[0] + map.knL[0]), 0, 0];
  map.anR = j.anR || (j.an ? mirror(j.an) : [-(map.hipR[0] + map.knR[0]), 0, 0]);
  JOINTS.forEach((name, i) => v.set(map[name], i * 3));
  const drop = (hip, kn) => (THIGH * Math.cos(hip[0]) + SHIN * Math.cos(hip[0] + kn[0])) * Math.cos(hip[2]) + ANKLE_H;
  let hipsY = Math.max(drop(map.hipL, map.knL), drop(map.hipR, map.knR)) + HIP_DROP;
  hipsY = Math.max(hipsY, p.minY || 0);
  if (p.lie) {
    v[NJ * 3] = 0;
    v[NJ * 3 + 1] = (-Math.PI / 2) * p.lie;
    v[NJ * 3 + 2] = 0.125 * SCALE;
  } else {
    v[NJ * 3] = hipsY;
    v[NJ * 3 + 1] = 0;
    v[NJ * 3 + 2] = 0;
  }
  return v;
}
for (const p of POSES) p.vec = poseVector(p);

// Collision box: half the visible width and half the visible depth, turned
// with the player's facing. Pressing into a wall from any side sinks up to
// half the body into it, so there is never a gap when hugging walls.
export function collisionExtents(i, facing) {
  const p = POSES[i] || POSES[0];
  const c = Math.abs(Math.cos(facing));
  const s = Math.abs(Math.sin(facing));
  const hx = (p.hx || 0.29) * 0.5;
  const hz = (p.hz || 0.13) * 0.5;
  return [Math.max(0.05, hx * c + hz * s), Math.max(0.05, hx * s + hz * c)];
}

// ---------------------------------------------------------------------------
export function makeBlaster(color) {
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

export class Avatar {
  constructor(id, { name = '', hue = 0 } = {}) {
    this.id = id;
    this.hue = hue;
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.body.scale.setScalar(SCALE);
    this.root.add(this.body);

    this.canvas = document.createElement('canvas');
    this.canvas.width = this.canvas.height = TEX;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.generateMipmaps = false;
    this.tex.minFilter = THREE.LinearFilter;
    this.material = new THREE.MeshLambertMaterial({ map: this.tex });

    this.meshes = [];
    this.j = {};
    this.buildSkeleton();

    this.blaster = makeBlaster(HUE_COLORS[hue % HUE_COLORS.length]);
    this.blaster.scale.setScalar(0.75);
    this.blaster.rotation.x = Math.PI / 2;
    this.blaster.position.set(0, -0.1, 0.02);
    this.blaster.visible = false;
    this.j.wrR.add(this.blaster);

    this.arrow = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.5, 12), new THREE.MeshBasicMaterial({ color: '#ffd60a' }));
    this.arrow.rotation.x = Math.PI;
    this.arrow.visible = false;
    this.root.add(this.arrow);

    this.pose = 0;
    this.cur = new Float32Array(POSES[0].vec);
    this.walkT = Math.random() * 10;
    this.walkAmt = 0;
    this.kind = 'hider';
    this.avg = BASE;
    this.paintSeq = 0;
    this.tag = null;
    this.setName(name);
    this.resetPaint();
    this.applyPose(0);
  }

  buildSkeleton() {
    const J = this.j;
    const group = (parent, name, x = 0, y = 0, z = 0) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      parent.add(g);
      J[name] = g;
      return g;
    };
    const part = (parent, name, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(partGeometry(name), this.material);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      m.userData.avatar = this;
      m.userData.rect = RECTS[name];
      parent.add(m);
      this.meshes.push(m);
      return m;
    };
    const hips = group(this.body, 'hips', 0, 0.8, 0);
    part(hips, 'pelvis');
    const spine = group(hips, 'spine', 0, 0.08, 0);
    part(spine, 'torso', 0, 0.22, 0);
    const neck = group(spine, 'neck', 0, 0.42, 0);
    part(neck, 'head', 0, 0.13, 0.01);
    for (const [S, sx] of [['L', 1], ['R', -1]]) {
      const sh = group(spine, `sh${S}`, 0.215 * sx, 0.37, 0);
      part(sh, `upperArm${S}`);
      const el = group(sh, `el${S}`, 0, -0.25, 0);
      part(el, `forearm${S}`);
      const wr = group(el, `wr${S}`, 0, -0.235, 0);
      part(wr, `hand${S}`);
      const hip = group(hips, `hip${S}`, 0.09 * sx, -HIP_DROP, 0);
      part(hip, `thigh${S}`);
      const kn = group(hip, `kn${S}`, 0, -THIGH, 0);
      part(kn, `shin${S}`);
      const an = group(kn, `an${S}`, 0, -SHIN, 0);
      part(an, `foot${S}`, 0, -0.04, 0);
    }
  }

  get height() {
    return (POSES[this.pose] || POSES[0]).h;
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
    g.beginPath();
    g.roundRect(0, 0, w, 52, 18);
    g.fill();
    g.fillStyle = HUE_COLORS[this.hue % HUE_COLORS.length];
    g.fillRect(10, 40, w - 20, 4);
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(name, w / 2, 24);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }));
    this.tag.scale.set((w / 52) * 0.3, 0.3, 1);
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
      this.cur.set(POSES[this.pose].vec);
      this.applyPose(0);
    }
  }

  // Write the current pose vector (plus walk swing) onto the joints.
  applyPose(walk) {
    const c = this.cur;
    const J = this.j;
    for (let i = 0; i < NJ; i++) J[JOINTS[i]].rotation.set(c[i * 3], c[i * 3 + 1], c[i * 3 + 2]);
    if (walk) {
      const s = Math.sin(this.walkT) * walk;
      const lift = (v) => Math.max(0, v) * walk;
      J.hipL.rotation.x += s * 0.55;
      J.hipR.rotation.x -= s * 0.55;
      J.knL.rotation.x += lift(-Math.sin(this.walkT)) * 0.7;
      J.knR.rotation.x += lift(Math.sin(this.walkT)) * 0.7;
      J.shL.rotation.x -= s * 0.45;
      J.shR.rotation.x += s * 0.45;
    }
    if (this.kind === 'seeker') {
      // hold the blaster forward
      J.shR.rotation.set(-1.35, 0, -0.05);
      J.elR.rotation.set(-0.15, 0, 0);
    }
    J.hips.position.y = c[NJ * 3] + Math.abs(Math.sin(this.walkT)) * 0.03 * walk;
    this.body.rotation.x = c[NJ * 3 + 1];
    this.body.position.y = c[NJ * 3 + 2];
  }

  update(dt, t, moving = false) {
    const target = POSES[this.pose].vec;
    const k = 1 - Math.exp(-dt * 12);
    const c = this.cur;
    for (let i = 0; i < VLEN; i++) c[i] += (target[i] - c[i]) * k;
    const canWalk = !POSES[this.pose].lie && this.pose !== 5 && this.pose !== 4;
    const want = moving && canWalk ? 1 : 0;
    this.walkAmt += (want - this.walkAmt) * Math.min(1, dt * 10);
    if (this.walkAmt > 0.01) this.walkT += dt * 9;
    this.applyPose(this.walkAmt > 0.01 ? this.walkAmt : 0);
    const top = this.height;
    if (this.tag) this.tag.position.set(0, top + 0.3, 0);
    if (this.arrow.visible) {
      this.arrow.position.set(0, top + 0.7 + Math.sin(t * 5) * 0.12, 0);
      this.arrow.rotation.y = t * 2;
    }
  }

  // -------------------------------------------------------------- painting
  eachRect(fn) {
    for (const n of PART_LIST) fn(RECTS[n], n);
  }

  resetPaint() {
    this.paintSeq++;
    this.ctx.fillStyle = BASE;
    this.ctx.fillRect(0, 0, TEX, TEX);
    this.drawEyes();
    this.markDirty();
  }

  drawEyes() {
    const g = this.ctx;
    const r = RECTS.head;
    const y = r.y + (1 - 0.6) * r.h;
    for (const du of [-0.06, 0.06]) {
      const x = r.x + (0.5 + du) * r.w;
      g.fillStyle = '#1c1c28';
      g.beginPath();
      g.ellipse(x, y, 4.5, 8, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(x + 1.2, y - 3, 1.6, 0, Math.PI * 2);
      g.fill();
    }
  }

  drawSeekerSkin() {
    this.paintSeq++;
    const g = this.ctx;
    const hue = HUE_COLORS[this.hue % HUE_COLORS.length];
    g.fillStyle = hue;
    g.fillRect(0, 0, TEX, TEX);
    const dark = '#22223b';
    for (const n of ['handL', 'handR', 'footL', 'footR']) {
      const r = RECTS[n];
      g.fillStyle = dark;
      g.fillRect(r.x - 3, r.y - 3, r.w + 6, r.h + 6);
    }
    // hazard belt on the pelvis
    const p = RECTS.pelvis;
    const by = p.y + p.h * 0.18;
    const bh = p.h * 0.28;
    g.save();
    g.beginPath();
    g.rect(p.x, by, p.w, bh);
    g.clip();
    g.fillStyle = dark;
    g.fillRect(p.x, by, p.w, bh);
    g.fillStyle = '#ffd60a';
    for (let x = p.x - bh; x < p.x + p.w + bh; x += bh) {
      g.beginPath();
      g.moveTo(x, by);
      g.lineTo(x + bh / 2, by);
      g.lineTo(x + bh, by + bh);
      g.lineTo(x + bh / 2, by + bh);
      g.closePath();
      g.fill();
    }
    g.restore();
    // goggles
    const h = RECTS.head;
    const gy = h.y + (1 - 0.6) * h.h;
    g.fillStyle = dark;
    g.fillRect(h.x, gy - 8, h.w, 16);
    for (const du of [-0.07, 0.07]) {
      const x = h.x + (0.5 + du) * h.w;
      g.fillStyle = dark;
      g.beginPath();
      g.arc(x, gy, 12, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#7df9ff';
      g.beginPath();
      g.arc(x, gy, 8, 0, Math.PI * 2);
      g.fill();
    }
    this.markDirty();
  }

  // Copy each rect's edge pixels into its gutter so texture filtering
  // never blends in a neighbouring part (u wraps; v clamps).
  bleed() {
    const g = this.ctx;
    const cv = this.canvas;
    this.eachRect((r) => {
      g.drawImage(cv, r.x + r.w - 1, r.y, 1, r.h, r.x - 3, r.y, 3, r.h);
      g.drawImage(cv, r.x, r.y, 1, r.h, r.x + r.w, r.y, 3, r.h);
      g.drawImage(cv, r.x - 3, r.y, r.w + 6, 1, r.x - 3, r.y - 3, r.w + 6, 3);
      g.drawImage(cv, r.x - 3, r.y + r.h - 1, r.w + 6, 1, r.x - 3, r.y + r.h, r.w + 6, 3);
    });
  }

  markDirty() {
    this.bleed();
    this.tex.needsUpdate = true;
    this.avgDirty = true;
  }

  // Paint a dab where a raycast hit one of this avatar's meshes.
  dab(mesh, uv, r, color, spray = false) {
    const rect = mesh.userData.rect;
    if (!rect) return;
    const g = this.ctx;
    const x = uv.x * TEX;
    const y = (1 - uv.y) * TEX;
    g.save();
    g.beginPath();
    g.rect(rect.x, rect.y, rect.w, rect.h);
    g.clip();
    g.fillStyle = color;
    for (const ox of [-rect.w, 0, rect.w]) {
      if (spray) {
        const n = Math.ceil(r * 0.9);
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2;
          const d = Math.sqrt(Math.random()) * r;
          const s = 0.8 + Math.random() * 1.4;
          g.fillRect(x + ox + Math.cos(a) * d - s / 2, y + Math.sin(a) * d - s / 2, s, s);
        }
      } else {
        g.beginPath();
        g.arc(x + ox, y, r, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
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
    const x = Math.min(TEX - 1, Math.max(0, Math.floor(u * TEX)));
    const y = Math.min(TEX - 1, Math.max(0, Math.floor((1 - v) * TEX)));
    const d = this.ctx.getImageData(x, y, 1, 1).data;
    return `#${[d[0], d[1], d[2]].map((n) => n.toString(16).padStart(2, '0')).join('')}`;
  }

  averageColor() {
    if (!this.avgDirty) return this.avg;
    this.avgDirty = false;
    const cv = Avatar._tiny || (Avatar._tiny = Object.assign(document.createElement('canvas'), { width: 4, height: 4 }));
    const g = cv.getContext('2d', { willReadFrequently: true });
    const r = RECTS.torso;
    g.clearRect(0, 0, 4, 4);
    g.drawImage(this.canvas, r.x, r.y, r.w, r.h, 0, 0, 4, 4);
    const d = g.getImageData(0, 0, 4, 4).data;
    let rr = 0;
    let gg = 0;
    let bb = 0;
    for (let i = 0; i < 64; i += 4) {
      rr += d[i];
      gg += d[i + 1];
      bb += d[i + 2];
    }
    this.avg = `rgb(${Math.round(rr / 16)},${Math.round(gg / 16)},${Math.round(bb / 16)})`;
    return this.avg;
  }

  toDataURL() {
    const webp = this.canvas.toDataURL('image/webp', 0.9);
    return webp.startsWith('data:image/webp') ? webp : this.canvas.toDataURL('image/jpeg', 0.9);
  }

  loadPaint(url) {
    const seq = ++this.paintSeq;
    const img = new Image();
    img.onload = () => {
      if (seq !== this.paintSeq) return;
      this.ctx.drawImage(img, 0, 0, TEX, TEX);
      this.tex.needsUpdate = true;
      this.avgDirty = true;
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

// Measure each pose once (height for cameras/collisions, half-width).
{
  const probe = new Avatar('probe', { name: '' });
  probe.j.wrR.remove(probe.blaster);
  const box = new THREE.Box3();
  for (let i = 0; i < POSES.length; i++) {
    probe.setPose(i, true);
    probe.root.updateMatrixWorld(true);
    box.setFromObject(probe.body);
    const p = POSES[i];
    p.h = Math.max(0.3, box.max.y);
    p.hx = Math.max(Math.abs(box.min.x), box.max.x);
    p.hz = Math.max(Math.abs(box.min.z), box.max.z);
  }
  probe.dispose();
}
