// Reusable furniture, decorations and giant toys. Each prop takes the world
// toolkit (K) and a position; "rot" is quarter turns (the prop's front faces
// +z at rot 0). Everything is built K.PS times bigger than real life so rooms
// fill up with cover; giant toys are bigger still.
import { TX, PAINTING_STYLES, rng } from './textures.js';

const FACE_DIR = { '+z': [0, 1], '-z': [0, -1], '+x': [1, 0], '-x': [-1, 0] };
// Placement frame at prop scale. "back" (distance from centre to the prop's
// back face at real size) keeps wall furniture flush: the back face stays
// where the map put it and the extra size grows out into the room.
const at = (K, x, z, rot = 0, y = 0, k = 1, back = 0) => {
  const kt = K.PS * k;
  if (back) {
    const th = (rot * Math.PI) / 2;
    const shift = back * (kt - 1);
    x += Math.round(Math.sin(th)) * shift;
    z += Math.round(Math.cos(th)) * shift;
  }
  return K.at(x, z, rot, y, kt);
};

// Framed painting hung on a wall. (x, y, z) is the point on the wall surface.
export function painting(K, x, y, z, w, h, facing, seed = 1, o = {}) {
  w *= K.PS;
  h *= K.PS;
  const [nx, nz] = FACE_DIR[facing];
  const style = o.style || PAINTING_STYLES[seed % PAINTING_STYLES.length];
  const px = Math.round(220 * Math.min(1.6, Math.max(0.6, w / h)));
  const art = K.clampMat(TX.painting(style, seed, px, 220));
  const frame = K.col(o.frame || ['#b8860b', '#3b2a1e', '#1c1c1c', '#f2efe9', '#8b5a2b'][seed % 5]);
  const fw = (o.border ?? 0.09) * K.PS;
  const d = 0.06;
  const alongX = facing === '+z' || facing === '-z';
  K.box(x + nx * (d / 2), z + nz * (d / 2), alongX ? w + fw * 2 : d, h + fw * 2, alongX ? d : w + fw * 2, frame, { y: y - h / 2 - fw, collide: false, cast: false });
  K.panel(x + nx * (d + 0.004), y, z + nz * (d + 0.004), w, h, art, facing);
}

// Several paintings evenly spaced along a wall.
export function gallery(K, from, to, y, facing, sizes, seed) {
  const [x0, z0] = from;
  const [x1, z1] = to;
  const n = sizes.length;
  sizes.forEach(([w, h], i) => {
    const t = (i + 0.5) / n;
    painting(K, x0 + (x1 - x0) * t, y, z0 + (z1 - z0) * t, w, h, facing, seed + i * 3);
  });
}

export function plant(K, x, z, o = {}) {
  const P = at(K, x, z, 0, o.y || 0, o.s || 1);
  const pot = K.col(o.pot || ['#c1693c', '#e9e4da', '#2f3e46', '#7f5539'][Math.abs(Math.round(x * 3 + z * 7)) % 4]);
  P.cyl(0, 0, 0.24, 0.18, 0.42, pot);
  if (o.type === 'tall') {
    P.cyl(0, 0, 0.03, 0.04, 1.1, K.M.bark, { y: 0.4, collide: false });
    P.sphere(0, 1.55, 0, 0.42, K.M.foliage, { scale: [1, 1.2, 1] });
    P.sphere(0.2, 1.25, 0, 0.3, K.M.foliage);
  } else if (o.type === 'cactus') {
    P.cyl(0, 0, 0.12, 0.14, 0.75, K.col('#4c956c'), { y: 0.4, collide: false });
    P.sphere(0, 1.15, 0, 0.12, K.col('#4c956c'));
  } else {
    P.sphere(0, 0.62, 0, 0.36, K.M.foliage, { scale: [1, 0.85, 1] });
    P.sphere(0.15, 0.82, -0.1, 0.22, K.M.hedge);
  }
}

export function sofa(K, x, z, rot = 0, mat = K.M.fabricGrey, o = {}) {
  const P = at(K, x, z, rot, o.y || 0);
  const w = o.w || 2.1;
  P.box(0, 0.05, w, 0.42, 0.85, mat);
  P.box(0, -0.33, w, 0.5, 0.2, mat, { y: 0.42 });
  P.box(-w / 2 + 0.1, 0.05, 0.2, 0.22, 0.85, mat, { y: 0.42, collide: false });
  P.box(w / 2 - 0.1, 0.05, 0.2, 0.22, 0.85, mat, { y: 0.42, collide: false });
  P.box(-w / 4, 0.12, w / 2 - 0.3, 0.12, 0.6, mat, { y: 0.42, collide: false, cast: false });
  P.box(w / 4, 0.12, w / 2 - 0.3, 0.12, 0.6, mat, { y: 0.42, collide: false, cast: false });
}

export function armchair(K, x, z, rot = 0, mat = K.M.velvet, o = {}) {
  sofa(K, x, z, rot, mat, { ...o, w: 1.0 });
}

export function table(K, x, z, w, d, rot = 0, o = {}) {
  const P = at(K, x, z, rot, o.y || 0);
  const h = o.h || 0.76;
  const top = o.top || K.M.woodDark;
  const leg = o.leg || K.col('#3b2a1e');
  P.box(0, 0, w, 0.06, d, top, { y: h - 0.06 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.box(sx * (w / 2 - 0.07), sz * (d / 2 - 0.07), 0.06, h - 0.06, 0.06, leg, { collide: false });
  if (o.cloth) P.box(0, 0, w + 0.06, 0.02, d + 0.06, o.cloth, { y: h, collide: false, cast: false });
}

export function chair(K, x, z, rot = 0, o = {}) {
  const P = at(K, x, z, rot, o.y || 0);
  const m = o.mat || K.M.woodDark;
  P.box(0, 0, 0.46, 0.05, 0.46, m, { y: 0.44 });
  P.box(0, -0.2, 0.46, 0.55, 0.05, m, { y: 0.49, collide: false });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.box(sx * 0.19, sz * 0.19, 0.04, 0.44, 0.04, m, { collide: false });
}

export function bed(K, x, z, rot = 0, sheet = K.M.sheetBlue, o = {}) {
  const P = at(K, x, z, rot, o.y || 0, 1, 1.12);
  const w = o.w || 1.6;
  const frame = o.frame || K.M.woodDark;
  P.box(0, 0, w, 0.32, 2.1, frame);
  P.box(0, 0.02, w - 0.1, 0.2, 2.0, sheet, { y: 0.32 });
  P.box(0, -0.82, w - 0.3, 0.12, 0.35, K.M.sheetWhite, { y: 0.52, collide: false });
  P.box(0, -1.08, w, 1.0, 0.08, frame);
  P.box(0, 0.35, w - 0.08, 0.04, 1.2, o.blanket || K.col('#e9c46a'), { y: 0.52, collide: false, cast: false });
}

export function wardrobe(K, x, z, rot = 0, mat = K.M.woodLight, o = {}) {
  const P = at(K, x, z, rot, o.y || 0, 1, 0.3);
  const w = o.w || 1.3;
  P.box(0, 0, w, 2.05, 0.6, mat);
  P.box(0, 0.305, 0.02, 1.8, 0.01, K.col('#3b2a1e'), { y: 0.12, collide: false, cast: false });
  for (const sx of [-0.08, 0.08]) P.box(sx, 0.32, 0.03, 0.25, 0.03, K.col('#c9a227'), { y: 1.0, collide: false, cast: false });
}

export function dresser(K, x, z, rot = 0, mat = K.M.woodDark, o = {}) {
  const P = at(K, x, z, rot, o.y || 0, 1, 0.25);
  P.box(0, 0, 1.2, 0.85, 0.5, mat);
  for (let i = 0; i < 3; i++) P.box(0, 0.255, 1.05, 0.02, 0.01, K.col('#2b1d12'), { y: 0.25 + i * 0.25, collide: false, cast: false });
  if (o.lamp) lamp(K, x, z, { y: (o.y || 0) + 0.85 * K.PS, h: 0.45, small: true });
}

export function bookshelf(K, x, z, rot = 0, o = {}) {
  const P = at(K, x, z, rot, o.y || 0, 1, 0.2);
  const w = o.w || 1.8;
  const h = o.h || 2.2;
  const wood = o.wood || K.M.woodDark;
  P.box(0, 0, w, h, 0.4, [wood, wood, wood, wood, K.M.books, wood]);
}

export function lamp(K, x, z, o = {}) {
  const P = at(K, x, z, 0, o.y || 0);
  const h = o.h || 1.65;
  const shade = K.col(o.shade || '#f2d398');
  if (o.small) {
    P.cyl(0, 0, 0.08, 0.1, 0.06, K.col('#3b2a1e'), { collide: false });
    P.cyl(0, 0, 0.025, 0.025, h * 0.6, K.col('#3b2a1e'), { collide: false });
    P.cyl(0, 0, 0.12, 0.2, 0.22, shade, { y: h * 0.55, collide: false });
  } else {
    P.cyl(0, 0, 0.18, 0.2, 0.05, K.col('#2d2d2d'), { collide: false });
    P.cyl(0, 0, 0.03, 0.03, h, K.col('#2d2d2d'));
    P.cyl(0, 0, 0.22, 0.36, 0.38, shade, { y: h - 0.1, collide: false });
  }
}

export function rug(K, x, z, w, d, mat, o = {}) {
  K.plane(x, z, w * K.PS, d * K.PS, mat, (o.y || 0) + 0.015, o.rotY || 0);
}

export function fireplace(K, x, z, rot = 0, o = {}) {
  const P = at(K, x, z, rot, o.y || 0, 1, 0.25);
  P.box(0, 0, 2.2, 1.3, 0.5, K.M.brickFire);
  P.box(0, 0.26, 1.0, 0.75, 0.02, K.col('#1b1210'), { y: 0.05, collide: false, cast: false });
  P.box(0, 0.05, 2.5, 0.12, 0.65, K.M.marbleDark, { y: 1.3 });
  for (let i = 0; i < 3; i++) P.box(-0.25 + i * 0.25, 0.1, 0.12, 0.12, 0.4, K.col('#6b4226'), { y: 0.06, collide: false, cast: false });
  P.sphere(0, 0.32, 0.12, 0.16, K.col('#ff9f1c'), { scale: [1.6, 1, 0.6] });
}

export function tv(K, x, z, rot = 0, o = {}) {
  const P = at(K, x, z, rot, o.y || 0, 1, 0.225);
  P.box(0, 0, 1.6, 0.5, 0.45, K.M.woodDark);
  P.box(0, -0.05, 1.3, 0.75, 0.06, K.col('#111111'), { y: 0.6 });
  P.panel(0, 0.975, -0.015, 1.2, 0.65, K.clampMat(TX.painting('sea', 99, 256, 144)), '+z');
  P.box(0, -0.05, 0.2, 0.1, 0.1, K.col('#111111'), { y: 0.5, collide: false });
}

export function counter(K, x, z, w, rot = 0, o = {}) {
  const P = at(K, x, z, rot, o.y || 0, 1, o.free ? 0 : 0.31);
  const front = o.front || K.M.woodLight;
  P.box(0, 0, w, 0.88, 0.62, front);
  P.box(0, 0.02, w + 0.04, 0.05, 0.66, o.top || K.M.marble, { y: 0.88, collide: false });
  if (o.sink) {
    P.box(0, 0.05, 0.6, 0.02, 0.4, K.col('#9aa5ad'), { y: 0.935, collide: false, cast: false });
    P.cyl(0, -0.22, 0.02, 0.02, 0.3, K.col('#c0c6cc'), { y: 0.93, collide: false });
  }
  if (o.stove) {
    P.box(0, 0.02, 0.7, 0.02, 0.5, K.col('#1c1c1c'), { y: 0.935, collide: false, cast: false });
    for (const [a, b] of [[-0.17, -0.1], [0.17, -0.1], [-0.17, 0.14], [0.17, 0.14]]) P.cyl(a, b, 0.08, 0.08, 0.012, K.col('#3d3d3d'), { y: 0.955, collide: false });
  }
}

export function fridge(K, x, z, rot = 0, o = {}) {
  const P = at(K, x, z, rot, o.y || 0, 1, 0.36);
  P.box(0, 0, 0.85, 1.95, 0.72, o.mat || K.col('#e8ecef'));
  P.box(0.36, 0.37, 0.04, 0.6, 0.04, K.col('#9aa5ad'), { y: 1.1, collide: false });
  P.box(0, 0.362, 0.83, 0.01, 0.005, K.col('#9aa5ad'), { y: 1.3, collide: false, cast: false });
}

export function bench(K, x, z, rot = 0, mat = K.M.wood, o = {}) {
  const P = at(K, x, z, rot, o.y || 0);
  P.box(0, 0, o.w || 2.0, 0.46, 0.55, mat);
}

export function pedestal(K, x, z, o = {}) {
  const P = at(K, x, z, 0, o.y || 0);
  const h = o.h || 1.0;
  P.box(0, 0, 0.62, h, 0.62, o.mat || K.M.marble);
  const c = K.col(o.color || '#e07a5f');
  const { THREE } = K;
  switch (o.kind || 'sphere') {
    case 'stack':
      P.box(0, 0, 0.4, 0.3, 0.4, c, { y: h, collide: false });
      P.box(0, 0, 0.28, 0.28, 0.28, K.col(o.color2 || '#3d405b'), { y: h + 0.3, collide: false });
      P.sphere(0, h + 0.72, 0, 0.13, K.col('#f2cc8f'));
      break;
    case 'cone':
      P.cyl(0, 0, 0.0, 0.25, 0.8, c, { y: h, collide: false });
      break;
    case 'ring':
      P.mesh(new THREE.TorusGeometry(0.28, 0.08, 12, 32), c, 0, h + 0.38, 0, { ry: 0.6 });
      break;
    case 'knot':
      P.mesh(new THREE.TorusKnotGeometry(0.2, 0.06, 80, 10), c, 0, h + 0.36, 0);
      break;
    case 'vase':
      P.cyl(0, 0, 0.1, 0.16, 0.45, c, { y: h, collide: false });
      P.cyl(0, 0, 0.14, 0.1, 0.12, c, { y: h + 0.45, collide: false });
      break;
    default:
      P.sphere(0, h + 0.3, 0, 0.3, c);
  }
}

export function stanchions(K, pts, y = 0) {
  const post = K.col('#c9a227');
  const rope = K.col('#8e1b2e');
  pts.forEach(([x, z], i) => {
    K.cyl(x, z, 0.05, 0.12, 0.95, post, { y, collide: false });
    const n = pts[i + 1];
    if (!n) return;
    const len = Math.hypot(n[0] - x, n[1] - z);
    const alongX = Math.abs(n[0] - x) > Math.abs(n[1] - z);
    K.box((x + n[0]) / 2, (z + n[1]) / 2, alongX ? len : 0.05, 0.05, alongX ? 0.05 : len, rope, { y: y + 0.8, collide: false, cast: false });
    K.collide(Math.min(x, n[0]) - 0.05, y, Math.min(z, n[1]) - 0.05, Math.max(x, n[0]) + 0.05, y + 0.95, Math.max(z, n[1]) + 0.05);
  });
}

export function clock(K, x, y, z, facing) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  g.fillStyle = '#fdfbf6';
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#2b2d42';
  g.lineWidth = 8;
  g.beginPath();
  g.arc(64, 64, 58, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = 5;
  g.beginPath(); g.moveTo(64, 64); g.lineTo(64, 24); g.stroke();
  g.beginPath(); g.moveTo(64, 64); g.lineTo(92, 74); g.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.fillStyle = '#2b2d42';
    g.fillRect(64 + Math.cos(a) * 48 - 2, 64 + Math.sin(a) * 48 - 2, 4, 4);
  }
  const [nx, nz] = FACE_DIR[facing];
  const s = 0.5 * K.PS;
  K.panel(x + nx * 0.02, y, z + nz * 0.02, s, s, K.clampMat(cv), facing);
}

export function easel(K, x, z, rot = 0, seed = 1, o = {}) {
  const y = o.y || 0;
  const P = at(K, x, z, rot, y);
  const wood = K.col('#9c6644');
  P.box(-0.3, 0, 0.05, 1.7, 0.05, wood, { collide: false });
  P.box(0.3, 0, 0.05, 1.7, 0.05, wood, { collide: false });
  P.box(0, -0.35, 0.05, 1.6, 0.05, wood, { collide: false });
  P.box(0, 0.05, 0.8, 0.05, 0.08, wood, { y: 0.7, collide: false });
  P.panel(0, 1.12, 0.06, 0.75, 0.6, K.clampMat(TX.painting(['landscape', 'flowers', 'circles', 'sea'][seed % 4], seed + 40, 256, 200)), '+z');
  P.collide(-0.4, 0, -0.4, 0.4, 1.7, 0.1);
}

export function crates(K, x, z, n = 3, o = {}) {
  const P = at(K, x, z, 0, o.y || 0, o.s || 1);
  P.box(0, 0, 1, 1, 1, K.M.crate);
  if (n > 1) P.box(1.05, 0, 1, 1, 1, K.M.crate);
  if (n > 2) P.box(0.52, 0, 1, 1, 1, K.M.crate, { y: 1 });
}

export function toilet(K, x, z, rot = 0, o = {}) {
  const P = at(K, x, z, rot, o.y || 0, 1, 0.34);
  const w = K.col('#f8f9fa');
  P.cyl(0, 0.05, 0.2, 0.17, 0.42, w);
  P.box(0, -0.25, 0.42, 0.45, 0.18, w, { y: 0.4 });
}

export function bathtub(K, x, z, rot = 0, o = {}) {
  const P = at(K, x, z, rot, o.y || 0);
  const w = K.col('#f8f9fa');
  P.box(0, 0, 0.85, 0.55, 1.8, w);
  P.box(0, 0, 0.65, 0.02, 1.6, K.M.water, { y: 0.5, collide: false, cast: false });
}

// =============================================================================
// Giant toys: built at unit size, scaled by s. Each returns nothing; colliders
// are added so players can hide behind them or climb on top.
// =============================================================================
const pick = (r, a) => a[Math.floor(r() * a.length)];
const nocol = { collide: false };

function duck(K, P, r) {
  const body = K.col(pick(r, ['#ffd60a', '#ffd60a', '#ff8fab', '#7bdff2', '#c77dff']));
  P.sphere(0, 0.42, -0.05, 0.5, body, { scale: [1.25, 0.82, 1.05] });
  P.sphere(0, 0.62, -0.55, 0.16, body, { scale: [1, 1.4, 0.8] });
  P.sphere(0, 0.98, 0.25, 0.3, body);
  P.sphere(0, 0.93, 0.56, 0.13, K.col('#fb8500'), { scale: [1.4, 0.45, 1.2] });
  for (const ex of [-0.12, 0.12]) P.sphere(ex, 1.05, 0.5, 0.045, K.col('#111111'));
  P.collide(-0.62, 0, -0.6, 0.62, 0.82, 0.55);
  P.collide(-0.3, 0.82, -0.05, 0.3, 1.28, 0.55);
}

function robot(K, P, r) {
  const body = K.col(pick(r, ['#adb5bd', '#8ecae6', '#e5e5e5', '#ffd166']));
  const accent = K.col(pick(r, ['#e63946', '#ffb703', '#2a9d8f', '#6a4c93']));
  P.box(-0.2, 0, 0.26, 0.7, 0.3, accent);
  P.box(0.2, 0, 0.26, 0.7, 0.3, accent);
  P.box(0, 0, 0.85, 0.75, 0.5, body, { y: 0.7 });
  P.box(0, 0.26, 0.4, 0.25, 0.02, K.col('#1d3557'), { y: 0.95, collide: false, cast: false });
  P.sphere(-0.08, 1.07, 0.28, 0.035, K.col('#06d6a0'));
  P.sphere(0.08, 1.07, 0.28, 0.035, K.col('#ef476f'));
  P.box(-0.55, 0, 0.18, 0.65, 0.22, accent, { y: 0.75 });
  P.box(0.55, 0, 0.18, 0.65, 0.22, accent, { y: 0.75 });
  P.cyl(0, 0, 0.08, 0.08, 0.12, body, { y: 1.45, ...nocol });
  P.box(0, 0, 0.6, 0.45, 0.45, body, { y: 1.55 });
  P.sphere(-0.13, 1.8, 0.23, 0.07, K.col('#7df9ff'));
  P.sphere(0.13, 1.8, 0.23, 0.07, K.col('#7df9ff'));
  P.box(0, 0.226, 0.25, 0.05, 0.01, K.col('#1d3557'), { y: 1.62, collide: false, cast: false });
  P.cyl(0, 0, 0.02, 0.02, 0.3, body, { y: 2.0, ...nocol });
  P.sphere(0, 2.33, 0, 0.07, accent);
}

function donut(K, P, r) {
  const { THREE } = K;
  const icing = K.col(pick(r, ['#ff8fab', '#8338ec', '#6f4518', '#ffffff', '#4cc9f0']));
  P.mesh(new THREE.TorusGeometry(0.6, 0.3, 14, 28), K.col('#e0a96d'), 0, 0.3, 0, { rx: Math.PI / 2 });
  P.mesh(new THREE.TorusGeometry(0.6, 0.28, 12, 28), icing, 0, 0.4, 0, { rx: Math.PI / 2 });
  const sprinkle = ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#ffffff'];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + r();
    P.box(Math.cos(a) * 0.6, Math.sin(a) * 0.6, 0.12, 0.04, 0.04, K.col(pick(r, sprinkle)), { y: 0.66, collide: false, cast: false });
  }
  P.collide(-0.9, 0, -0.9, 0.9, 0.62, 0.9);
}

function beachBall(K, P) {
  P.sphere(0, 0.6, 0, 0.6, K.M.beachBall);
  P.collide(-0.5, 0, -0.5, 0.5, 1.15, 0.5);
}

function blocks(K, P, r) {
  const cols = ['#e63946', '#ffd166', '#118ab2', '#06d6a0', '#9b5de5', '#f78c6b'];
  const spots = [[-0.32, 0, 0], [0.32, 0.05, 0], [0, -0.05, 0.6], [0.02, 0.02, 1.2], [-0.62, 0.5, 0]];
  const n = 3 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const [bx, bz, by] = spots[i];
    P.box(bx, bz, 0.6, 0.6, 0.6, K.col(pick(r, cols)), { y: by });
  }
}

function cone(K, P) {
  P.box(0, 0, 0.8, 0.08, 0.8, K.col('#222222'));
  P.cyl(0, 0, 0.06, 0.36, 1.1, K.col('#ff6d00'), { y: 0.08 });
  P.cyl(0, 0, 0.17, 0.24, 0.16, K.col('#ffffff'), { y: 0.55, ...nocol });
}

function mushroom(K, P) {
  P.cyl(0, 0, 0.2, 0.26, 0.72, K.col('#f1e3c8'));
  P.sphere(0, 0.72, 0, 0.6, K.M.mushroomCap, { scale: [1, 0.62, 1] });
  P.collide(-0.52, 0.55, -0.52, 0.52, 1.1, 0.52);
}

function teacup(K, P, r) {
  const { THREE } = K;
  const cup = K.col(pick(r, ['#ffffff', '#a2d2ff', '#ffc8dd', '#caffbf']));
  P.cyl(0, 0, 0.85, 0.8, 0.06, K.col('#ffffff'));
  P.cyl(0, 0, 0.52, 0.36, 0.65, cup, { y: 0.06 });
  P.cyl(0, 0, 0.47, 0.47, 0.02, K.col('#8d5524'), { y: 0.62, ...nocol });
  P.mesh(new THREE.TorusGeometry(0.18, 0.05, 8, 16), cup, 0.55, 0.38, 0);
}

function pencil(K, P, r) {
  const { THREE } = K;
  const body = K.col(pick(r, ['#ffd60a', '#ef476f', '#118ab2', '#06d6a0']));
  P.mesh(new THREE.CylinderGeometry(0.13, 0.13, 2.0, 6), body, 0, 0.13, 0, { rz: Math.PI / 2 });
  P.mesh(new THREE.CylinderGeometry(0.0, 0.13, 0.35, 6), K.col('#e9c46a'), 1.17, 0.13, 0, { rz: -Math.PI / 2 });
  P.mesh(new THREE.CylinderGeometry(0.0, 0.04, 0.1, 6), K.col('#333333'), 1.33, 0.13, 0, { rz: -Math.PI / 2 });
  P.mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.12, 12), K.col('#adb5bd'), -1.06, 0.13, 0, { rz: Math.PI / 2 });
  P.mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.2, 12), K.col('#ff8fab'), -1.22, 0.13, 0, { rz: Math.PI / 2 });
  P.collide(-1.32, 0, -0.14, 1.38, 0.27, 0.14);
}

function dice(K, P, r, s) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  g.fillStyle = pick(r, ['#ffffff', '#ef476f', '#ffd166']);
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#1b1530';
  for (const [px, py] of [[32, 32], [96, 32], [64, 64], [32, 96], [96, 96]]) {
    g.beginPath();
    g.arc(px, py, 11, 0, Math.PI * 2);
    g.fill();
  }
  P.box(0, 0, 0.8, 0.8, 0.8, K.texMat(cv, 0.8 * s)); // one pip pattern per face
}

function gift(K, P, r) {
  const wrap = K.col(pick(r, ['#e63946', '#118ab2', '#06d6a0', '#9b5de5', '#ffd166']));
  const ribbon = K.col(pick(r, ['#ffffff', '#ffd60a', '#ef476f']));
  P.box(0, 0, 0.9, 0.85, 0.9, wrap);
  P.box(0, 0, 0.94, 0.86, 0.14, ribbon, nocol);
  P.box(0, 0, 0.14, 0.86, 0.94, ribbon, nocol);
  P.sphere(-0.12, 0.95, 0, 0.14, ribbon, { scale: [1.3, 0.8, 0.7] });
  P.sphere(0.12, 0.95, 0, 0.14, ribbon, { scale: [1.3, 0.8, 0.7] });
}

function apple(K, P, r) {
  P.sphere(0, 0.55, 0, 0.55, K.col(pick(r, ['#d62828', '#d62828', '#80b918'])), { scale: [1, 0.95, 1] });
  P.cyl(0, 0, 0.03, 0.04, 0.25, K.col('#6b4226'), { y: 1.0, ...nocol });
  P.sphere(0.12, 1.12, 0, 0.12, K.col('#55a630'), { scale: [1.6, 0.3, 0.8] });
  P.collide(-0.47, 0, -0.47, 0.47, 1.05, 0.47);
}

function sodaCan(K, P, r) {
  P.cyl(0, 0, 0.34, 0.34, 0.95, pick(r, [K.M.canRed, K.M.canBlue, K.M.canGreen]));
  P.cyl(0, 0, 0.3, 0.34, 0.05, K.col('#ced4da'), { y: 0.95, ...nocol });
  P.box(0, 0.12, 0.12, 0.02, 0.2, K.col('#adb5bd'), { y: 1.0, collide: false, cast: false });
}

function books(K, P, r) {
  const cols = ['#c0392b', '#2e86de', '#27ae60', '#f39c12', '#8e44ad', '#2d3436'];
  const n = 2 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    P.box((r() - 0.5) * 0.15, (r() - 0.5) * 0.15, 1.3, 0.28, 0.95, K.col(pick(r, cols)), { y: i * 0.28 });
    P.box(0.04, 0, 1.24, 0.24, 0.9, K.col('#f5f0e1'), { y: i * 0.28 + 0.02, collide: false, cast: false });
  }
}

function teddy(K, P, r) {
  const fur = K.col(pick(r, ['#9c6644', '#b08968', '#f4a261', '#e9c46a']));
  const tan = K.col('#e6ccb2');
  P.sphere(0, 0.55, 0, 0.42, fur, { scale: [1, 1.15, 0.9] });
  P.sphere(0, 1.15, 0.05, 0.3, fur);
  for (const ex of [-0.2, 0.2]) P.sphere(ex, 1.4, 0, 0.1, fur);
  P.sphere(0, 1.1, 0.3, 0.12, tan, { scale: [1, 0.8, 0.8] });
  P.sphere(0, 1.14, 0.4, 0.04, K.col('#111111'));
  for (const ex of [-0.1, 0.1]) P.sphere(ex, 1.22, 0.3, 0.035, K.col('#111111'));
  for (const ex of [-0.42, 0.42]) P.sphere(ex, 0.7, 0.1, 0.15, fur, { scale: [1, 1.5, 1] });
  for (const ex of [-0.22, 0.22]) P.sphere(ex, 0.18, 0.25, 0.17, fur);
  P.collide(-0.45, 0, -0.4, 0.45, 0.95, 0.45);
  P.collide(-0.3, 0.95, -0.25, 0.3, 1.45, 0.35);
}

// foot = footprint radius, h = height (unit size)
export const GIANTS = [
  { name: 'duck', foot: 0.7, h: 1.3, build: duck },
  { name: 'robot', foot: 0.65, h: 2.4, build: robot },
  { name: 'donut', foot: 0.92, h: 0.7, build: donut },
  { name: 'beach ball', foot: 0.6, h: 1.2, build: beachBall },
  { name: 'blocks', foot: 0.95, h: 1.8, build: blocks },
  { name: 'cone', foot: 0.45, h: 1.2, build: cone },
  { name: 'mushroom', foot: 0.6, h: 1.1, build: mushroom },
  { name: 'teacup', foot: 0.85, h: 0.7, build: teacup },
  { name: 'pencil', foot: 1.35, h: 0.3, build: pencil },
  { name: 'dice', foot: 0.5, h: 0.8, build: dice },
  { name: 'gift', foot: 0.55, h: 1.1, build: gift },
  { name: 'apple', foot: 0.55, h: 1.2, build: apple },
  { name: 'can', foot: 0.4, h: 1.05, build: sodaCan },
  { name: 'books', foot: 0.8, h: 1.1, build: books },
  { name: 'teddy', foot: 0.6, h: 1.5, build: teddy },
];

function headroom(W, x, z, y, foot) {
  let room = 99;
  for (const c of W.colliders) {
    if (c.minY >= y + 0.3 && x + foot > c.minX && x - foot < c.maxX && z + foot > c.minZ && z - foot < c.maxZ) room = Math.min(room, c.minY - y);
  }
  return room;
}

function hasFloor(W, x, z, y, foot) {
  for (const [dx, dz] of [[0, 0], [foot, foot], [-foot, foot], [foot, -foot], [-foot, -foot]]) {
    if (!W.overlaps(x + dx, y - 0.2, z + dz, 0.05, 0.15)) return false;
  }
  return true;
}

// ---- everyday clutter (medium-sized, at prop scale) ----
function boxStack(K, P, r) {
  const n = 1 + Math.floor(r() * 3);
  P.box(0, 0, 0.6, 0.6, 0.6, K.M.cardboard);
  if (n > 1) P.box(0.62, 0.05, 0.55, 0.5, 0.55, K.M.cardboard);
  if (n > 2) P.box(0.2, 0, 0.5, 0.45, 0.5, K.M.cardboard, { y: 0.6 });
}
function beanbag(K, P, r) {
  P.sphere(0, 0.27, 0, 0.45, K.col(pick(r, ['#e63946', '#118ab2', '#ffb703', '#8338ec', '#2a9d8f'])), { scale: [1, 0.6, 1] });
  P.collide(-0.4, 0, -0.4, 0.4, 0.5, 0.4);
}
function sideLamp(K, P, r) {
  P.cyl(0, 0, 0.3, 0.3, 0.05, K.M.woodDark, { y: 0.5 });
  P.cyl(0, 0, 0.04, 0.04, 0.5, K.M.woodDark, nocol);
  P.cyl(0, 0, 0.22, 0.25, 0.04, K.M.woodDark, nocol);
  P.cyl(0, 0, 0.12, 0.2, 0.26, K.col(pick(r, ['#f2d398', '#ffffff', '#ffc8dd'])), { y: 0.8, ...nocol });
  P.cyl(0, 0, 0.02, 0.02, 0.25, K.col('#333333'), { y: 0.55, ...nocol });
  P.collide(-0.3, 0, -0.3, 0.3, 0.55, 0.3);
}
function stool(K, P, r) {
  const c = K.col(pick(r, ['#e63946', '#2a9d8f', '#3a3a3a', '#ffb703']));
  P.cyl(0, 0, 0.22, 0.22, 0.07, c, { y: 0.6 });
  for (const [a, b] of [[0.13, 0.13], [-0.13, 0.13], [0.13, -0.13], [-0.13, -0.13]]) P.cyl(a, b, 0.025, 0.025, 0.6, K.col('#555555'), nocol);
  P.collide(-0.22, 0, -0.22, 0.22, 0.67, 0.22);
}
function basket(K, P, r) {
  P.cyl(0, 0, 0.3, 0.25, 0.45, K.col('#c9a36b'));
  P.sphere(-0.05, 0.47, 0.02, 0.18, K.col(pick(r, ['#ffffff', '#a2d2ff', '#ffafcc'])), { scale: [1.3, 0.6, 1] });
  P.sphere(0.1, 0.5, -0.05, 0.13, K.col(pick(r, ['#ef476f', '#06d6a0', '#ffd166'])), { scale: [1.2, 0.6, 1] });
}
function barrel(K, P, r) {
  P.cyl(0, 0, 0.33, 0.36, 0.9, K.col(pick(r, ['#f77f00', '#277da1', '#d62828', '#2d6a4f'])));
  P.cyl(0, 0, 0.37, 0.37, 0.05, K.col('#444444'), { y: 0.25, ...nocol });
  P.cyl(0, 0, 0.37, 0.37, 0.05, K.col('#444444'), { y: 0.65, ...nocol });
}
function trashCan(K, P) {
  P.cyl(0, 0, 0.26, 0.22, 0.65, K.col('#8d99ae'));
  P.cyl(0, 0, 0.28, 0.28, 0.05, K.col('#5c677d'), { y: 0.65, ...nocol });
}
function cushions(K, P, r) {
  const cols = ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#9b5de5', '#f4a261'];
  for (let i = 0; i < 3; i++) P.box((r() - 0.5) * 0.1, (r() - 0.5) * 0.1, 0.6, 0.15, 0.6, K.col(pick(r, cols)), { y: i * 0.15 });
}
function tallPlant(K, P) {
  P.cyl(0, 0, 0.26, 0.2, 0.45, K.col('#c1693c'));
  P.cyl(0, 0, 0.03, 0.04, 1.1, K.M.bark, { y: 0.4, ...nocol });
  P.sphere(0, 1.55, 0, 0.42, K.M.foliage, { scale: [1, 1.2, 1] });
  P.sphere(0.2, 1.2, 0, 0.3, K.M.foliage);
  P.collide(-0.35, 1.0, -0.35, 0.35, 2.0, 0.35);
}
function bucketMop(K, P, r) {
  P.cyl(0, 0, 0.22, 0.18, 0.35, K.col(pick(r, ['#ffd60a', '#118ab2', '#e63946'])));
  P.cyl(0.05, 0, 0.02, 0.02, 1.3, K.col('#b08968'), { y: 0.1, ...nocol });
}
function toyCar(K, P, r) {
  const c = K.col(pick(r, ['#e63946', '#118ab2', '#ffd166', '#06d6a0', '#ff8fab']));
  P.box(0, 0, 0.5, 0.22, 0.9, c, { y: 0.1 });
  P.box(0, -0.05, 0.42, 0.18, 0.45, c, { y: 0.32 });
  P.box(0, 0.15, 0.4, 0.14, 0.02, K.col('#a2d2ff'), { y: 0.34, collide: false, cast: false });
  for (const [a, b] of [[0.27, 0.28], [-0.27, 0.28], [0.27, -0.28], [-0.27, -0.28]]) P.mesh(new K.THREE.CylinderGeometry(0.11, 0.11, 0.08, 12), K.col('#222222'), a, 0.11, b, { rz: Math.PI / 2 });
}

export const CLUTTER = [
  { name: 'boxes', foot: 0.6, h: 1.05, build: boxStack },
  { name: 'beanbag', foot: 0.45, h: 0.55, build: beanbag },
  { name: 'side lamp', foot: 0.32, h: 1.1, build: sideLamp },
  { name: 'stool', foot: 0.25, h: 0.7, build: stool },
  { name: 'basket', foot: 0.32, h: 0.6, build: basket },
  { name: 'barrel', foot: 0.38, h: 0.95, build: barrel },
  { name: 'trash can', foot: 0.28, h: 0.7, build: trashCan },
  { name: 'cushions', foot: 0.35, h: 0.45, build: cushions },
  { name: 'tall plant', foot: 0.35, h: 2.0, build: tallPlant },
  { name: 'bucket', foot: 0.25, h: 1.4, build: bucketMop },
  { name: 'toy car', foot: 0.5, h: 0.45, build: toyCar },
];

// Drop random giant toys around the map, keeping walls, doorways, stairs and
// spawn points clear. The layout changes with K.seed (new every round).
export function scatterGiants(K, opts = {}) {
  return scatter(K, GIANTS, 7919, 'giants', { count: 12, levels: [0], margin: 0.9, sizes: [1.4, 2.8], ...opts });
}

// Everyday clutter, at furniture scale, shuffled every round too.
export function scatterClutter(K, opts = {}) {
  const ps = K.PS;
  return scatter(K, CLUTTER, 104729, 'clutter', { count: 20, levels: [0], margin: 0.6, sizes: [ps * 0.85, ps * 1.2], ...opts });
}

function scatter(K, list, salt, key, { count, levels, margin, sizes }) {
  const W = K.W;
  const r = rng(((K.seed >>> 0) % 2147483647) + salt);
  const spawns = [...W.hiderSpawns, ...W.seekerSpawns, ...W.lobbySpawns].map(([x, z, y = 0]) => [x, z, y]);
  let placed = 0;
  for (let t = 0; t < count * 80 && placed < count; t++) {
    const g = list[Math.floor(r() * list.length)];
    const y = levels[Math.floor(r() * levels.length)];
    let s = sizes[0] + r() * (sizes[1] - sizes[0]);
    const foot = g.foot * s;
    const x = (r() * 2 - 1) * (W.bounds - foot - 0.5);
    const z = (r() * 2 - 1) * (W.boundsZ - foot - 0.5);
    if (y > 0 && !hasFloor(W, x, z, y, foot)) continue;
    const head = headroom(W, x, z, y, foot + margin);
    if (g.h * s > head - 0.2) s = (head - 0.2) / g.h;
    if (s < 1.1) continue;
    if (W.overlaps(x, y + 0.05, z, g.foot * s + margin, g.h * s)) continue;
    if (spawns.some(([sx, sz, sy]) => Math.abs(sy - y) < 1.5 && Math.hypot(sx - x, sz - z) < g.foot * s + 1.8)) continue;
    g.build(K, K.at(x, z, Math.floor(r() * 4), y, s), r, s);
    placed++;
  }
  W[key] = (W[key] || 0) + placed;
  return placed;
}
