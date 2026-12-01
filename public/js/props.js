// Reusable furniture and decorations. Each prop takes the world toolkit (K)
// and a position; "rot" is quarter turns (the prop's front faces +z at rot 0).
import { TX, PAINTING_STYLES } from './textures.js';

const FACE_DIR = { '+z': [0, 1], '-z': [0, -1], '+x': [1, 0], '-x': [-1, 0] };

// Framed painting hung on a wall. (x, y, z) is the point on the wall surface.
export function painting(K, x, y, z, w, h, facing, seed = 1, o = {}) {
  const [nx, nz] = FACE_DIR[facing];
  const style = o.style || PAINTING_STYLES[seed % PAINTING_STYLES.length];
  const px = Math.round(220 * Math.min(1.6, Math.max(0.6, w / h)));
  const art = K.clampMat(TX.painting(style, seed, px, 220));
  const frame = K.col(o.frame || ['#b8860b', '#3b2a1e', '#1c1c1c', '#f2efe9', '#8b5a2b'][seed % 5]);
  const fw = o.border ?? 0.09;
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
  const y = o.y || 0;
  const s = o.s || 1;
  const pot = K.col(o.pot || ['#c1693c', '#e9e4da', '#2f3e46', '#7f5539'][Math.abs(Math.round(x * 3 + z * 7)) % 4]);
  K.cyl(x, z, 0.24 * s, 0.18 * s, 0.42 * s, pot, { y });
  if (o.type === 'tall') {
    K.cyl(x, z, 0.03 * s, 0.04 * s, 1.1 * s, K.M.bark, { y: y + 0.4 * s, collide: false });
    K.sphere(x, y + 1.55 * s, z, 0.42 * s, K.M.foliage, { scale: [1, 1.2, 1] });
    K.sphere(x + 0.2 * s, y + 1.25 * s, z, 0.3 * s, K.M.foliage);
  } else if (o.type === 'cactus') {
    K.cyl(x, z, 0.12 * s, 0.14 * s, 0.75 * s, K.col('#4c956c'), { y: y + 0.4 * s, collide: false });
    K.sphere(x, y + 1.15 * s, z, 0.12 * s, K.col('#4c956c'));
  } else {
    K.sphere(x, y + 0.62 * s, z, 0.36 * s, K.M.foliage, { scale: [1, 0.85, 1] });
    K.sphere(x + 0.15 * s, y + 0.82 * s, z - 0.1 * s, 0.22 * s, K.M.hedge);
  }
}

export function sofa(K, x, z, rot = 0, mat = K.M.fabricGrey, o = {}) {
  const P = K.at(x, z, rot, o.y || 0);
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
  const P = K.at(x, z, rot, o.y || 0);
  const h = o.h || 0.76;
  const top = o.top || K.M.woodDark;
  const leg = o.leg || K.col('#3b2a1e');
  P.box(0, 0, w, 0.06, d, top, { y: h - 0.06 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.box(sx * (w / 2 - 0.07), sz * (d / 2 - 0.07), 0.06, h - 0.06, 0.06, leg, { collide: false });
  if (o.cloth) P.box(0, 0, w + 0.06, 0.02, d + 0.06, o.cloth, { y: h, collide: false, cast: false });
}

export function chair(K, x, z, rot = 0, o = {}) {
  const P = K.at(x, z, rot, o.y || 0);
  const m = o.mat || K.M.woodDark;
  P.box(0, 0, 0.46, 0.05, 0.46, m, { y: 0.44 });
  P.box(0, -0.2, 0.46, 0.55, 0.05, m, { y: 0.49, collide: false });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.box(sx * 0.19, sz * 0.19, 0.04, 0.44, 0.04, m, { collide: false });
}

export function bed(K, x, z, rot = 0, sheet = K.M.sheetBlue, o = {}) {
  const P = K.at(x, z, rot, o.y || 0);
  const w = o.w || 1.6;
  const frame = o.frame || K.M.woodDark;
  P.box(0, 0, w, 0.32, 2.1, frame);
  P.box(0, 0.02, w - 0.1, 0.2, 2.0, sheet, { y: 0.32 });
  P.box(0, -0.82, w - 0.3, 0.12, 0.35, K.M.sheetWhite, { y: 0.52, collide: false });
  P.box(0, -1.08, w, 1.0, 0.08, frame);
  P.box(0, 0.35, w - 0.08, 0.04, 1.2, o.blanket || K.col('#e9c46a'), { y: 0.52, collide: false, cast: false });
}

export function wardrobe(K, x, z, rot = 0, mat = K.M.woodLight, o = {}) {
  const P = K.at(x, z, rot, o.y || 0);
  const w = o.w || 1.3;
  P.box(0, 0, w, 2.05, 0.6, mat);
  P.box(0, 0.305, 0.02, 1.8, 0.01, K.col('#3b2a1e'), { y: 0.12, collide: false, cast: false });
  for (const sx of [-0.08, 0.08]) P.box(sx, 0.32, 0.03, 0.25, 0.03, K.col('#c9a227'), { y: 1.0, collide: false, cast: false });
}

export function dresser(K, x, z, rot = 0, mat = K.M.woodDark, o = {}) {
  const P = K.at(x, z, rot, o.y || 0);
  P.box(0, 0, 1.2, 0.85, 0.5, mat);
  for (let i = 0; i < 3; i++) P.box(0, 0.255, 1.05, 0.02, 0.01, K.col('#2b1d12'), { y: 0.25 + i * 0.25, collide: false, cast: false });
  if (o.lamp) lamp(K, x, z, { y: (o.y || 0) + 0.85, h: 0.45, small: true });
}

export function bookshelf(K, x, z, rot = 0, o = {}) {
  const P = K.at(x, z, rot, o.y || 0);
  const w = o.w || 1.8;
  const h = o.h || 2.2;
  const wood = o.wood || K.M.woodDark;
  P.box(0, 0, w, h, 0.4, [wood, wood, wood, wood, K.M.books, wood]);
}

export function lamp(K, x, z, o = {}) {
  const y = o.y || 0;
  const h = o.h || 1.65;
  const shade = K.col(o.shade || '#f2d398');
  if (o.small) {
    K.cyl(x, z, 0.08, 0.1, 0.06, K.col('#3b2a1e'), { y, collide: false });
    K.cyl(x, z, 0.025, 0.025, h * 0.6, K.col('#3b2a1e'), { y, collide: false });
    K.cyl(x, z, 0.12, 0.2, 0.22, shade, { y: y + h * 0.55, collide: false });
  } else {
    K.cyl(x, z, 0.18, 0.2, 0.05, K.col('#2d2d2d'), { y, collide: false });
    K.cyl(x, z, 0.03, 0.03, h, K.col('#2d2d2d'), { y });
    K.cyl(x, z, 0.22, 0.36, 0.38, shade, { y: y + h - 0.1, collide: false });
  }
}

export function rug(K, x, z, w, d, mat, o = {}) {
  K.plane(x, z, w, d, mat, (o.y || 0) + 0.015, o.rotY || 0);
}

export function fireplace(K, x, z, rot = 0, o = {}) {
  const P = K.at(x, z, rot, o.y || 0);
  P.box(0, 0, 2.2, 1.3, 0.5, K.M.brickFire);
  P.box(0, 0.26, 1.0, 0.75, 0.02, K.col('#1b1210'), { y: 0.05, collide: false, cast: false });
  P.box(0, 0.05, 2.5, 0.12, 0.65, K.M.marbleDark, { y: 1.3 });
  for (let i = 0; i < 3; i++) P.box(-0.25 + i * 0.25, 0.1, 0.12, 0.12, 0.4, K.col('#6b4226'), { y: 0.06, collide: false, cast: false });
  P.sphere(0, 0.32, 0.12, 0.16, K.col('#ff9f1c'), { scale: [1.6, 1, 0.6] });
}

export function tv(K, x, z, rot = 0, o = {}) {
  const P = K.at(x, z, rot, o.y || 0);
  P.box(0, 0, 1.6, 0.5, 0.45, K.M.woodDark);
  P.box(0, -0.05, 1.3, 0.75, 0.06, K.col('#111111'), { y: 0.6 });
  P.panel(0, 0.975, -0.015, 1.2, 0.65, K.clampMat(TX.painting('sea', 99, 256, 144)), '+z');
  P.box(0, -0.05, 0.2, 0.1, 0.1, K.col('#111111'), { y: 0.5, collide: false });
}

export function counter(K, x, z, w, rot = 0, o = {}) {
  const P = K.at(x, z, rot, o.y || 0);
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
  const P = K.at(x, z, rot, o.y || 0);
  P.box(0, 0, 0.85, 1.95, 0.72, o.mat || K.col('#e8ecef'));
  P.box(0.36, 0.37, 0.04, 0.6, 0.04, K.col('#9aa5ad'), { y: 1.1, collide: false });
  P.box(0, 0.362, 0.83, 0.01, 0.005, K.col('#9aa5ad'), { y: 1.3, collide: false, cast: false });
}

export function bench(K, x, z, rot = 0, mat = K.M.wood, o = {}) {
  const P = K.at(x, z, rot, o.y || 0);
  const w = o.w || 2.0;
  P.box(0, 0, w, 0.46, 0.55, mat);
}

export function pedestal(K, x, z, o = {}) {
  const y = o.y || 0;
  const h = o.h || 1.0;
  K.box(x, z, 0.62, h, 0.62, o.mat || K.M.marble, { y });
  const c = K.col(o.color || '#e07a5f');
  const top = y + h;
  switch (o.kind || 'sphere') {
    case 'stack':
      K.box(x, z, 0.4, 0.3, 0.4, c, { y: top, collide: false });
      K.box(x, z, 0.28, 0.28, 0.28, K.col(o.color2 || '#3d405b'), { y: top + 0.3, collide: false, rot: 0 });
      K.sphere(x, top + 0.72, z, 0.13, K.col('#f2cc8f'));
      break;
    case 'cone':
      K.cyl(x, z, 0.0, 0.25, 0.8, c, { y: top, collide: false });
      break;
    case 'ring': {
      const m = new K.THREE.Mesh(new K.THREE.TorusGeometry(0.28, 0.08, 12, 32), c);
      m.position.set(x, top + 0.38, z);
      m.rotation.y = 0.6;
      K.add(m);
      break;
    }
    case 'knot': {
      const m = new K.THREE.Mesh(new K.THREE.TorusKnotGeometry(0.2, 0.06, 80, 10), c);
      m.position.set(x, top + 0.36, z);
      K.add(m);
      break;
    }
    case 'vase':
      K.cyl(x, z, 0.1, 0.16, 0.45, c, { y: top, collide: false });
      K.cyl(x, z, 0.14, 0.1, 0.12, c, { y: top + 0.45, collide: false });
      break;
    default:
      K.sphere(x, top + 0.3, z, 0.3, c);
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
  K.panel(x + nx * 0.02, y, z + nz * 0.02, 0.5, 0.5, K.clampMat(cv), facing);
}

export function easel(K, x, z, rot = 0, seed = 1, o = {}) {
  const y = o.y || 0;
  const P = K.at(x, z, rot, y);
  const wood = K.col('#9c6644');
  P.box(-0.3, 0, 0.05, 1.7, 0.05, wood, { collide: false });
  P.box(0.3, 0, 0.05, 1.7, 0.05, wood, { collide: false });
  P.box(0, -0.35, 0.05, 1.6, 0.05, wood, { collide: false });
  P.box(0, 0.05, 0.8, 0.05, 0.08, wood, { y: 0.7, collide: false });
  P.panel(0, 1.12, 0.06, 0.75, 0.6, K.clampMat(TX.painting(['landscape', 'flowers', 'circles', 'sea'][seed % 4], seed + 40, 256, 200)), '+z');
  const [ax, az] = P.point(-0.4, -0.4);
  const [bx, bz] = P.point(0.4, 0.1);
  K.collide(Math.min(ax, bx), y, Math.min(az, bz), Math.max(ax, bx), y + 1.7, Math.max(az, bz));
}

export function crates(K, x, z, n = 3, o = {}) {
  const y = o.y || 0;
  const s = o.s || 1;
  K.box(x, z, s, s, s, K.M.crate, { y });
  if (n > 1) K.box(x + s * 1.05, z, s, s, s, K.M.crate, { y });
  if (n > 2) K.box(x + s * 0.52, z, s, s, s, K.M.crate, { y: y + s });
}

export function toilet(K, x, z, rot = 0, o = {}) {
  const P = K.at(x, z, rot, o.y || 0);
  const w = K.col('#f8f9fa');
  P.cyl(0, 0.05, 0.2, 0.17, 0.42, w);
  P.box(0, -0.25, 0.42, 0.45, 0.18, w, { y: 0.4 });
}

export function bathtub(K, x, z, rot = 0, o = {}) {
  const P = K.at(x, z, rot, o.y || 0);
  const w = K.col('#f8f9fa');
  P.box(0, 0, 0.85, 0.55, 1.8, w);
  P.box(0, 0, 0.65, 0.02, 1.6, K.M.water, { y: 0.5, collide: false, cast: false });
}
