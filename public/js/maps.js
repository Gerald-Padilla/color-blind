// The maps. Each builder receives the world toolkit K (see world.js) and
// fills in geometry, colliders, spawn points and bounds.
import { TX, rng } from './textures.js';
import * as P from './props.js';

// Shared: lawn and distant trees around the play area.
function surroundings(K, seed = 99) {
  const { THREE } = K;
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), K.col('#7fb069'));
  outside.rotation.x = -Math.PI / 2;
  outside.position.y = -0.03;
  outside.receiveShadow = true;
  K.root.add(outside);
  const far = rng(seed);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + far() * 0.2;
    const d = 55 + far() * 40;
    const h = 8 + far() * 14;
    const m = new THREE.Mesh(new THREE.ConeGeometry(3 + far() * 4, h, 7), new THREE.MeshLambertMaterial({ color: far() > 0.5 ? '#3f7d4e' : '#4f8f5a' }));
    m.position.set(Math.cos(a) * d, h / 2 - 0.5, Math.sin(a) * d);
    K.root.add(m);
  }
}

function ring(n, r, cx = 0, cz = 0, y = 0, offset = 0) {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + offset;
    return [cx + Math.cos(a) * r, cz + Math.sin(a) * r, y, a];
  });
}

// ---- ceilings ----
// Ceilings are stickable (hiders can stick themselves to them) and cast no shadow, so the rooms
// keep the daylight they had. A slab over [x0,x1]x[z0,z1] with its underside at y, finished
// with `under` (and a plain top).
function ceiling(K, x0, x1, z0, z1, y, under, t = 0.2) {
  const top = K.col('#9a968f');
  K.box((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, t, z1 - z0, [top, top, top, under, top, top], { y, cast: false });
}

// Something that gives off its own light (skylights, light panels, bulbs): unshaded.
function glow(K, color, canvas = null) {
  const m = new K.THREE.MeshBasicMaterial({ color });
  if (canvas) m.map = K.texMat(canvas, 1).map;
  return m;
}

// A flat panel facing down, just under a ceiling at y.
function downPanel(K, x, z, w, d, y, mat) {
  const g = new K.THREE.PlaneGeometry(w, d);
  g.rotateX(Math.PI / 2);
  const m = new K.THREE.Mesh(g, mat);
  m.position.set(x, y, z);
  K.root.add(m);
  return m;
}

// Skylight glass: bright sky behind a grid of glazing bars.
function skylightCanvas() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 128, 128);
  gr.addColorStop(0, '#ffffff');
  gr.addColorStop(1, '#d3e9f8');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#8d99a6';
  g.lineWidth = 4;
  for (const v of [2, 64, 126]) {
    g.beginPath();
    g.moveTo(v, 0);
    g.lineTo(v, 128);
    g.moveTo(0, v);
    g.lineTo(128, v);
    g.stroke();
  }
  return c;
}

// A brass chandelier hanging from a ceiling at `top`: a rose, a rod, four arms with candle bulbs.
function chandelier(K, x, z, top, { drop = 0.6, r = 0.42 } = {}) {
  const { box, cyl, sphere, col } = K;
  const brass = col('#b8893a');
  const wax = col('#f6f1e4');
  const bulb = glow(K, '#ffe7a8');
  const o = { collide: false, cast: false };
  cyl(x, z, 0.16, 0.2, 0.06, brass, { ...o, y: top - 0.06 });
  cyl(x, z, 0.018, 0.018, drop, brass, { ...o, y: top - drop });
  const y = top - drop;
  sphere(x, y - 0.04, z, 0.11, brass, o);
  box(x, z, r * 2, 0.035, 0.035, brass, { ...o, y: y - 0.02 });
  box(x, z, 0.035, 0.035, r * 2, brass, { ...o, y: y - 0.02 });
  for (const [dx, dz] of [[r, 0], [-r, 0], [0, r], [0, -r]]) {
    cyl(x + dx, z + dz, 0.06, 0.04, 0.05, brass, { ...o, y: y - 0.01 });
    cyl(x + dx, z + dz, 0.025, 0.025, 0.12, wax, { ...o, y: y + 0.03 });
    sphere(x + dx, y + 0.19, z + dz, 0.035, bulb, o);
  }
}

// =============================================================================
// COURTYARD — outdoor plaza with five themed zones
// =============================================================================
function courtyard(K) {
  const { M, box, cyl, sphere, plane, disc, panel, col } = K;
  const W = K.W;
  W.bounds = W.boundsZ = 30; // inner wall faces; walls stop players, this is a safety net
  K.sky({ bg: '#a7d8f5', fog: [55, 140], range: 36 });
  surroundings(K);

  plane(0, 0, 62, 62, M.pavement, 0);
  plane(-20, -20, 20, 20, M.wood, 0.01);
  plane(20, -20, 20, 20, M.splatFloor, 0.01);
  plane(-20, 20, 20, 20, M.grass, 0.01);
  plane(20, 20, 20, 20, M.rubber, 0.01);
  disc(0, 0, 9.5, M.cobble, 0.012);

  const WH = 6;
  const L = 30;
  for (const [x, z, m] of [[-20, -L - 0.5, M.wallpaper], [0, -L - 0.5, M.brickRed], [20, -L - 0.5, M.swatches], [-20, L + 0.5, M.hedge], [0, L + 0.5, M.rainbow], [20, L + 0.5, M.polka]]) box(x, z, 20, WH, 1, m);
  for (const [x, z, m] of [[-L - 0.5, -20, M.books], [-L - 0.5, 0, M.camo], [-L - 0.5, 20, M.fence], [L + 0.5, -20, M.blueTiles], [L + 0.5, 0, M.brickGrey], [L + 0.5, 20, M.diag]]) box(x, z, 1, WH, 20, m);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(sx * (L + 0.5), sz * (L + 0.5), 1.2, WH + 0.4, 1.2, col('#5d5a73'));

  panel(-20, 4.9, -L + 0.02, 4, 1, K.signMat('BOOKS', '#2d1b4e', '#f4d58d'), '+z');
  panel(20, 4.9, -L + 0.02, 4, 1, K.signMat('PAINT', '#ffffff', '#e63946'), '+z');
  panel(-L + 0.02, 4.9, 20, 4, 1, K.signMat('GARDEN', '#355e3b', '#f1faee'), '+x');
  panel(L - 0.02, 4.9, 20, 4, 1, K.signMat('PLAY', '#118ab2', '#ffd166'), '-x');

  // ---- NW: library ----
  const shelfMat = [M.woodDark, M.woodDark, M.woodDark, M.woodDark, M.books, M.books];
  for (const [x, z] of [[-24, -24], [-15.5, -24], [-24, -16.5], [-15.5, -16.5]]) box(x, z, 6, 3, 1, shelfMat);
  plane(-19.75, -20.25, 9, 3.2, M.rug, 0.02);
  P.armchair(K, -12.5, -27.6, 0);
  P.armchair(K, -28, -11.8, 1);
  P.table(K, -20, -11.8, 3.4, 1.2, 0, { h: 0.85 });
  const pile = ['#c0392b', '#2e86de', '#27ae60', '#f39c12', '#8e44ad', '#f5f0e1', '#2d3436'];
  pile.forEach((c, i) => box(-21.5, -11.8, 0.9, 0.16, 0.65, col(c), { y: 0.85 * K.PS + i * 0.16, collide: false, cast: false }));
  cyl(-11.8, -13.5, 0.15, 0.35, 0.9, M.woodDark);
  sphere(-11.8, 1.45, -13.5, 0.55, K.texMat(TX.camo(['#2f80c4', '#4caf50', '#8bc34a', '#2f80c4']), 1.2));
  P.lamp(K, -28.3, -28.3);
  for (const [x, z] of [[-11.5, -20], [-11.5, -21.8]]) cyl(x, z, 0.4, 0.4, 0.55, M.velvet);
  P.gallery(K, [-28.5, -29.99], [-11.5, -29.99], 3.4, '+z', [[1.6, 1.1], [1.0, 1.3], [1.8, 1.1], [1.2, 0.9]], 11);
  P.plant(K, -29, -14, { type: 'tall' });

  // ---- NE: paint shop ----
  const canPal = ['#e63946', '#f1faee', '#a8dadc', '#457b9d', '#1d3557', '#ffb703', '#fb8500', '#8ecae6', '#219ebc', '#2a9d8f', '#e9c46a', '#f4a261', '#e76f51', '#6a4c93', '#8ac926', '#ff99c8', '#3a3a3a', '#c9ada7'];
  const shelfUnit = (cx, cz) => {
    const w = 5.2;
    const h = 2.5;
    const d = 1.0;
    box(cx - w / 2 + 0.05, cz, 0.1, h, d, M.metal, { collide: false });
    box(cx + w / 2 - 0.05, cz, 0.1, h, d, M.metal, { collide: false });
    box(cx, cz, w - 0.2, h - 0.1, 0.06, M.metal, { collide: false });
    for (const y of [0.1, 0.9, 1.7]) box(cx, cz, w - 0.2, 0.06, d, M.metal, { y, collide: false });
    box(cx, cz, w, 0.06, d, M.metal, { y: h, collide: false });
    K.collide(cx - w / 2, 0, cz - d / 2, cx + w / 2, h, cz + d / 2);
    const r = rng(Math.floor(cx * 7 + cz * 13 + 500));
    for (const y of [0.16, 0.96, 1.76]) for (const side of [-1, 1]) {
      let x = cx - w / 2 + 0.35;
      while (x < cx + w / 2 - 0.3) {
        const c = canPal[Math.floor(r() * canPal.length)];
        const n = 2 + Math.floor(r() * 3);
        for (let k = 0; k < n && x < cx + w / 2 - 0.3; k++) {
          K.icyl(x, y + 0.19, cz + side * 0.25, 0.16, 0.38, c);
          x += 0.38;
        }
      }
    }
  };
  shelfUnit(15.5, -25);
  shelfUnit(24, -25);
  shelfUnit(15.5, -18);
  shelfUnit(24, -18);
  box(26.5, -12.4, 5, 1.1, 1.3, [M.woodDark, M.woodDark, M.wood, M.wood, M.counterStripe, M.counterStripe]);
  const bucketCols = ['#e63946', '#ffb703', '#219ebc', '#8ac926', '#6a4c93', '#ff99c8'];
  [[12, -12], [13.1, -12], [12, -13.1], [12.55, -12.5, 0.72], [13.4, -14.3], [17.5, -11.6], [18.6, -11.6], [18.05, -11.6, 0.72]].forEach(([x, z, y = 0], i) => cyl(x, z, 0.5, 0.45, 0.7, col(bucketCols[i % bucketCols.length]), { y }));
  const pud = rng(71);
  for (let i = 0; i < 9; i++) disc(12 + pud() * 16, -29 + pud() * 17, 0.4 + pud() * 0.7, col(canPal[Math.floor(pud() * canPal.length)]), 0.02 + i * 0.001);
  {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 256;
    const g = cv.getContext('2d');
    g.fillStyle = '#f7f3ea';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 12; i++) {
      g.fillStyle = `hsl(${i * 30}, 80%, 55%)`;
      g.beginPath();
      g.moveTo(128, 128);
      g.arc(128, 128, 120, (i / 12) * Math.PI * 2, ((i + 1) / 12) * Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#f7f3ea';
    g.beginPath();
    g.arc(128, 128, 36, 0, Math.PI * 2);
    g.fill();
    panel(L - 0.02, 2.4, -20, 3.2, 3.2, K.clampMat(cv), '-x');
  }
  P.easel(K, 20, -13, 0, 1);
  P.easel(K, 22.5, -13.4, 0, 2);
  P.easel(K, 28.4, -15.5, 3, 3);

  // ---- SW: garden ----
  box(-23.5, 14.5, 8, 1.8, 1.2, M.hedge);
  box(-15.5, 22, 1.2, 1.8, 7, M.hedge);
  box(-25, 25.5, 6, 1.8, 1.2, M.hedge);
  box(-13, 13, 3, 1.2, 1.2, M.hedge);
  const tree = (x, z, s = 1) => {
    cyl(x, z, 0.28 * s, 0.38 * s, 2.6 * s, M.bark);
    sphere(x, 3.4 * s, z, 1.7 * s, M.foliage);
    sphere(x + 0.9 * s, 2.9 * s, z + 0.4 * s, 1.1 * s, M.foliage);
    sphere(x - 0.7 * s, 3.0 * s, z - 0.6 * s, 1.0 * s, M.foliage);
  };
  tree(-27.5, 20);
  tree(-11.8, 27.5, 0.9);
  tree(-19, 28, 0.8);
  const bed = (x, z, w, d) => box(x, z, w, 0.45, d, [M.dirt, M.dirt, M.flowers, M.dirt, M.dirt, M.dirt]);
  bed(-12.5, 18.5, 1.6, 4);
  bed(-21, 11.3, 5, 1.3);
  cyl(-21.5, 20, 2.3, 2.4, 0.3, M.stone);
  disc(-21.5, 20, 2.05, M.water, 0.31);
  box(-27, 12.8, 3, 2.6, 2.6, M.shedGreen);
  box(-27, 12.8, 3.4, 0.2, 3.0, M.woodDark, { y: 2.6 });
  P.bench(K, -17.5, 16.8, 0, M.wood, { w: 2.2 });
  for (let i = 0; i < 7; i++) disc(-11 - i * 2.4, 9.8 + i * 1.3, 0.55, M.stone, 0.02);

  // ---- SE: playground ----
  const pc = [22, 22];
  const ps = 6.4;
  box(pc[0], pc[1] - ps / 2, ps + 0.4, 0.8, 0.4, M.padStripe);
  box(pc[0], pc[1] + ps / 2, ps + 0.4, 0.8, 0.4, M.padStripe);
  box(pc[0] - ps / 2, pc[1], 0.4, 0.8, ps - 0.4, M.padStripe);
  box(pc[0] + ps / 2, pc[1], 0.4, 0.8, ps - 0.4, M.padStripe);
  {
    const ballCols = ['#e63946', '#ffd166', '#118ab2', '#06d6a0', '#f78c6b', '#9b5de5'];
    const r = rng(81);
    for (let i = 0; i < (K.lowSpec ? 220 : 340); i++) {
      K.iball(pc[0] + (r() - 0.5) * (ps - 1.0), 0.27 + r() * 0.5, pc[1] + (r() - 0.5) * (ps - 1.0), 0.27, ballCols[Math.floor(r() * ballCols.length)]);
    }
  }
  box(13.5, 26.5, 2.6, 2.2, 2.6, M.slideStripe);
  {
    const ramp = box(13.5, 22.0, 1.2, 0.12, 5, M.diag, { collide: false });
    ramp.position.y = 1.1;
    ramp.rotation.x = -0.46;
  }
  const blockCols = ['#e63946', '#ffd166', '#118ab2', '#06d6a0', '#9b5de5', '#f78c6b'];
  [[27.5, 12.5, 0], [26.5, 12.5, 0], [27.5, 13.5, 0], [27, 13, 1], [26.5, 13.5, 0], [28.5, 15.5, 0], [12.5, 12.5, 0], [12.5, 12.5, 1]].forEach(([x, z, lvl], i) => box(x, z, 1, 1, 1, col(blockCols[i % blockCols.length]), { y: lvl }));
  box(16, 16.5, 4, 0.35, 4, [M.wood, M.wood, M.sand, M.wood, M.wood, M.wood]);
  ['#e63946', '#f4a261', '#e9c46a', '#2a9d8f', '#457b9d', '#8e5ea2'].forEach((c, i) => {
    const m = new K.THREE.Mesh(new K.THREE.TorusGeometry(2.6 - i * 0.22, 0.11, 8, 36, Math.PI), col(c));
    m.position.set(21.5, 0, 12.6);
    K.add(m);
  });
  box(27.5, 20, 0.5, 0.5, 0.5, col('#2b2d42'));
  {
    const plank = box(27.5, 20, 0.5, 0.12, 4, M.hazard, { collide: false });
    plank.position.y = 0.62;
    plank.rotation.x = 0.22;
  }

  // ---- centre plaza ----
  cyl(0, 0, 3, 3.1, 0.6, M.stone, { seg: 32 });
  disc(0, 0, 2.75, M.water, 0.61);
  cyl(0, 0, 0.35, 0.45, 2.0, M.stone);
  cyl(0, 0, 1.1, 0.45, 0.45, M.stone, { y: 1.8, collide: false });
  disc(0, 0, 0.95, M.water, 2.26);
  P.bench(K, 0, 7.2, 2, M.wood, { w: 2.4 });
  P.bench(K, 0, -7.2, 0, M.wood, { w: 2.4 });
  P.bench(K, 7.2, 0, 3, M.wood, { w: 2.4 });
  P.bench(K, -7.2, 0, 1, M.wood, { w: 2.4 });
  const lampMat = new K.THREE.MeshLambertMaterial({ color: '#fff2c4', emissive: '#ffd77a', emissiveIntensity: 0.6 });
  for (const [x, z] of [[5.2, 5.2], [-5.2, 5.2], [5.2, -5.2], [-5.2, -5.2]]) {
    cyl(x, z, 0.08, 0.12, 3.4, col('#2f4f3a'), { collide: false });
    sphere(x, 3.55, z, 0.26, lampMat);
    K.collide(x - 0.15, 0, z - 0.15, x + 0.15, 3.4, z + 0.15);
  }
  for (const [x, z] of [[2.4, 7.4], [-2.4, 7.4], [2.4, -7.4], [-2.4, -7.4]]) P.plant(K, x, z, { s: 0.9 });
  const stall = (x, z, awning, fruits, facing) => {
    box(x, z, 5, 1.0, 1.2, [M.crate, M.crate, M.wood, M.wood, M.crate, M.crate]);
    fruits.forEach((m, i) => box(x - 1.6 + i * 1.6, z, 1.2, 0.25, 0.9, [M.crate, M.crate, m, M.crate, M.crate, M.crate], { y: 1.0, collide: false }));
    for (const sx of [-2.4, 2.4]) for (const sz of [-0.9, 0.9]) cyl(x + sx, z + sz - facing * 0.4, 0.06, 0.06, 2.6, col('#5c4033'), { collide: false });
    box(x, z - facing * 0.4, 5.6, 0.1, 2.8, awning, { y: 2.6, collide: false });
  };
  stall(0, -15.5, M.awningRed, [M.oranges, M.apples, M.limes], 1);
  stall(0, 15.5, M.awningBlue, [M.limes, M.oranges, M.apples], -1);
  box(-6.5, -24, 0.6, 3.2, 5, M.rainbow);
  box(6.5, -24, 0.6, 3.2, 5, M.camo);
  box(-6.5, 24, 0.6, 3.2, 5, M.zigzag);
  box(6.5, 24, 0.6, 3.2, 5, M.polka);
  box(-22, -4.5, 6, 3.2, 0.6, M.zigzag);
  box(22, 4.5, 6, 3.2, 0.6, M.camo);
  P.painting(K, -22, 1.8, -4.2, 2.2, 1.4, '+z', 21);
  P.painting(K, 22, 1.8, 4.2, 2.2, 1.4, '-z', 22);
  box(-13.5, -2.2, 1.1, 2.2, 0.9, [M.vendRed, M.vendRed, col('#a93226'), col('#a93226'), M.vendRed, M.vendRed]);
  box(-13.5, -0.9, 1.1, 2.2, 0.9, [M.vendBlue, M.vendBlue, col('#1f618d'), col('#1f618d'), M.vendBlue, M.vendBlue]);
  [[-16, 3, 0, 1.1], [-17.1, 3, 0, 1.0], [-16.5, 3.1, 1.1, 0.9], [-19, 6.5, 0, 1.2], [-25, 3, 0, 1.0], [-26, 3.4, 0, 0.8]].forEach(([x, z, y, s]) => box(x, z, s, s, s, M.cardboard, { y }));
  [[14, -3], [17.5, -3]].forEach(([x, z]) => box(x, z, 3, 1, 0.35, M.hazard));
  const barrelCols = ['#f77f00', '#277da1', '#f77f00', '#d62828'];
  [[24, -6], [25.1, -6.3], [24.5, -5], [12.8, 6.5]].forEach(([x, z], i) => cyl(x, z, 0.5, 0.5, 1.2, col(barrelCols[i])));
  box(26.5, 3, 3, 1.6, 1.8, col('#2d6a4f'));
  P.crates(K, 19, 8.5);
  box(-4, -9.6, 1.6, 0.9, 1.0, M.crate);
  box(4.2, 9.5, 1.1, 1.1, 1.1, M.crate);

  // ---- a glass roof at the height of the walls, on steel girders and timber purlins ----
  W.wallH = WH;
  const glass = K.lowSpec
    ? new K.THREE.MeshLambertMaterial({ color: '#d4ecf7', transparent: true, opacity: 0.2, depthWrite: false })
    : new K.THREE.MeshStandardMaterial({ color: '#d4ecf7', transparent: true, opacity: 0.18, depthWrite: false, roughness: 0.08, metalness: 0 });
  box(0, 0, L * 2, 0.12, L * 2, glass, { y: WH, cast: false });
  const girder = col('#46555c');
  for (let x = -22.5; x <= 22.5; x += 7.5) box(x, 0, 0.3, 0.5, L * 2, girder, { y: WH - 0.5 });
  for (let z = -27; z <= 27; z += 3) box(0, z, L * 2, 0.16, 0.12, M.woodLight, { y: WH - 0.16, collide: false });
  for (const sd of [-1, 1]) {
    box(0, sd * (L - 0.15), L * 2, 0.3, 0.3, girder, { y: WH - 0.3, collide: false });
    box(sd * (L - 0.15), 0, 0.3, 0.3, L * 2, girder, { y: WH - 0.3, collide: false });
  }

  W.hiderSpawns = [[-28.5, -21], [-20, -14.2], [-11.5, -25], [12, -28.6], [28.5, -21], [19.8, -14], [-28.6, 27.5], [-12, 22.5], [-19.5, 23.5], [28.5, 28.5], [11.5, 28.6], [18, 12.5], [-3, -27.5], [3, 27.5], [-27.5, -7.5], [27.5, 7.5]];
  W.seekerSpawns = ring(8, 4.2, 0, 0, 0, Math.PI / 8);
  W.lobbySpawns = ring(12, 9.2);
  P.scatterGiants(K, { count: 40, sizes: [1.8, 3.6] });
  P.scatterClutter(K, { count: 35 });
}

// =============================================================================
// ART GALLERY — double-height hall with a U-shaped mezzanine (2 floors)
// =============================================================================
function gallery(K) {
  const { M, box, cyl, plane, col } = K;
  const W = K.W;
  const X = 20;
  const Z = 14;
  const F2 = 3.9; // upper floor height
  W.bounds = X;
  W.boundsZ = Z;
  K.sky({ bg: '#cfd9e3', fog: [70, 170], hemiI: 2.3, sunI: 1.3, sunPos: [10, 38, 14], range: 26 });
  surroundings(K, 7);

  plane(0, 0, X * 2, Z * 2, M.herringbone, 0);
  const wall = M.plasterWhite;
  const outside = M.plasterGrey;
  const H = 8.4;
  box(0, -Z - 0.5, X * 2 + 2, H, 1, [outside, outside, wall, wall, wall, outside]);
  box(0, Z + 0.5, X * 2 + 2, H, 1, [outside, outside, wall, wall, outside, wall]);
  box(-X - 0.5, 0, 1, H, Z * 2, [wall, outside, wall, wall, wall, wall]);
  box(X + 0.5, 0, 1, H, Z * 2, [outside, wall, wall, wall, wall, wall]);

  // Mezzanine (top at F2) — north band plus west/east wings.
  const slab = [wall, wall, M.carpetRed, wall, wall, wall];
  box(0, -11, X * 2, 0.3, 6, slab, { y: F2 - 0.3 });
  box(-17, -1, 6, 0.3, 14, slab, { y: F2 - 0.3 });
  box(17, -1, 6, 0.3, 14, slab, { y: F2 - 0.3 });
  const step = M.marble;
  K.stairs(-19, 12.5, '-z', 1.9, 13, 0.3, 0.5, step);
  K.stairs(19, 12.5, '-z', 1.9, 13, 0.3, 0.5, step);
  const rail = col('#2b2d42');
  K.railing(-14, -8, 14, -8, F2, rail);
  K.railing(-14, -8, -14, 6, F2, rail);
  K.railing(14, -8, 14, 6, F2, rail);
  K.railing(-18, 6, -14, 6, F2, rail);
  K.railing(14, 6, 18, 6, F2, rail);
  for (const [x, z] of [[-14, -8], [14, -8], [-14, 6], [14, 6], [-5, -8], [5, -8]]) cyl(x, z, 0.32, 0.36, F2 - 0.3, M.marble);

  // Ground floor exhibits
  K.wallX(-7, -3, 3, 0, 4.2, M.plasterRed, M.plasterRed, [], 0.3);
  K.wallX(7, -3, 3, 0, 4.2, M.plasterNavy, M.plasterNavy, [], 0.3);
  K.wallZ(9.5, -4, 4, 0, 4.2, M.plasterTeal, M.plasterTeal, [], 0.3);
  P.painting(K, -6.85, 2.1, 0, 1.6, 1.1, '+x', 31);
  P.painting(K, -7.15, 2.1, 0, 1.2, 1.5, '-x', 32);
  P.painting(K, 7.15, 2.1, 0, 1.6, 1.1, '+x', 33);
  P.painting(K, 6.85, 2.1, 0, 1.2, 1.5, '-x', 34);
  P.painting(K, -1.9, 2.1, 9.65, 1.3, 1.0, '+z', 35);
  P.painting(K, 1.9, 2.1, 9.65, 1.3, 1.0, '+z', 36);
  P.painting(K, 0, 2.1, 9.35, 2.6, 1.5, '-z', 37);
  P.pedestal(K, -3, -4.5, { kind: 'knot', color: '#e07a5f' });
  P.pedestal(K, 3, -4.5, { kind: 'ring', color: '#3d5a80' });
  P.pedestal(K, -11, 2, { kind: 'stack', color: '#81b29a', color2: '#f2cc8f' });
  P.pedestal(K, 11, 2, { kind: 'cone', color: '#f4a261' });
  P.pedestal(K, -11, -5, { kind: 'vase', color: '#2a9d8f' });
  P.pedestal(K, 11, -5, { kind: 'vase', color: '#e76f51' });
  P.pedestal(K, 0, 6.4, { kind: 'sphere', color: '#ffd166', h: 0.8 });
  P.stanchions(K, [[-1.3, 5.1], [1.3, 5.1], [1.3, 7.7], [-1.3, 7.7], [-1.3, 5.1]]);
  P.bench(K, -3.6, 2, 1, M.leather, { w: 2.2 });
  P.bench(K, 3.6, 2, 1, M.leather, { w: 2.2 });
  P.counter(K, 0, 12.8, 3.4, 2, { front: M.woodDark, top: M.marbleDark });
  P.painting(K, 0, 5.6, Z - 0.01, 10, 3, '-z', 38, { style: 'landscape', border: 0.15 });
  P.gallery(K, [-X + 0.01, -7], [-X + 0.01, 5], 1.75, '+x', [[1.4, 1.0], [1.8, 1.2], [1.4, 1.0]], 40);
  P.gallery(K, [X - 0.01, -7], [X - 0.01, 5], 1.75, '-x', [[1.4, 1.0], [1.8, 1.2], [1.4, 1.0]], 44);
  P.gallery(K, [-17, -Z + 0.01], [17, -Z + 0.01], 1.75, '+z', [[1.6, 1.1], [1.2, 1.5], [2.0, 1.2], [1.2, 1.5], [1.6, 1.1]], 48);
  P.painting(K, -12, 1.9, Z - 0.01, 2.4, 1.6, '-z', 54);
  P.painting(K, 12, 1.9, Z - 0.01, 2.4, 1.6, '-z', 55);
  for (const [x, z] of [[-12, 13], [12, 13], [-6, -7.2], [6, -7.2]]) P.plant(K, x, z, { type: 'tall' });
  P.plant(K, -16, 7.4, { type: 'cactus' });
  P.plant(K, 16, 7.4, { type: 'cactus' });

  // Upper floor
  P.gallery(K, [-X + 1, -Z + 0.01], [X - 1, -Z + 0.01], F2 + 1.8, '+z', [[1.8, 1.3], [1.3, 1.7], [2.4, 1.5], [1.4, 1.4], [2.4, 1.5], [1.3, 1.7], [1.8, 1.3]], 60);
  P.gallery(K, [-X + 0.01, -6], [-X + 0.01, 5], F2 + 1.8, '+x', [[1.6, 1.2], [1.6, 1.2]], 70);
  P.gallery(K, [X - 0.01, -6], [X - 0.01, 5], F2 + 1.8, '-x', [[1.6, 1.2], [1.6, 1.2]], 72);
  P.bench(K, -7, -11.4, 0, M.leather, { y: F2, w: 2.4 });
  P.bench(K, 7, -11.4, 0, M.leather, { y: F2, w: 2.4 });
  P.pedestal(K, -11, -10.6, { y: F2, kind: 'vase', color: '#6a4c93' });
  P.pedestal(K, 11, -10.6, { y: F2, kind: 'knot', color: '#2a9d8f' });
  P.pedestal(K, 0, -10.8, { y: F2, kind: 'stack', color: '#e63946', color2: '#1d3557' });
  P.bench(K, -17, -1, 1, M.leather, { y: F2, w: 2.2 });
  P.bench(K, 17, -1, 1, M.leather, { y: F2, w: 2.2 });
  P.pedestal(K, -17, 3.6, { y: F2, kind: 'cone', color: '#ffb703' });
  P.armchair(K, 17.4, 3.4, 3, M.fabricMustard, { y: F2 });
  P.plant(K, -19, -13, { y: F2, type: 'tall' });
  P.plant(K, 19, -13, { y: F2, type: 'tall' });
  P.easel(K, -3.5, -12.6, 0, 5, { y: F2 });

  // ---- ceiling: plaster coffers on a grid of beams, with a skylight over the middle ----
  W.wallH = H;
  ceiling(K, -X, X, -Z, Z, H, M.plasterWhite);
  const beam = col('#e8e1cf');
  const BD = 0.45;
  for (let z = -Z + 4; z < Z; z += 4) box(0, z, X * 2, BD, 0.3, beam, { y: H - BD, cast: false });
  for (let x = -X + 4; x < X; x += 4) box(x, 0, 0.3, BD, Z * 2, beam, { y: H - BD, cast: false });
  const sky = glow(K, '#ffffff', skylightCanvas());
  for (const x of [-2, 2]) for (const z of [0, 4]) downPanel(K, x, z, 3.7, 3.7, H - 0.02, sky);
  // a gold rosette in the middle of every other coffer
  const gold = col('#e2c77e');
  const goldDark = col('#b88f3a');
  for (let i = 0; i < X / 2; i++) {
    for (let j = 0; j < Z / 2; j++) {
      const x = -X + 2 + i * 4;
      const z = -Z + 2 + j * 4;
      if (Math.abs(x) < 4 && z > -2 && z < 6) continue; // the skylight
      if ((i + j) % 2 !== 0) continue;
      K.cyl(x, z, 0.42, 0.48, 0.05, gold, { y: H - 0.05, collide: false, cast: false });
      K.cyl(x, z, 0.18, 0.26, 0.1, goldDark, { y: H - 0.15, collide: false, cast: false, seg: 12 });
    }
  }

  W.hiderSpawns = [[-17, -4], [17, -4], [-10, 10], [10, 10], [-5, 12.6], [5, 12.6], [-9, -6.5], [9, -6.5], [-17, -12, F2], [17, -12, F2], [-8, -12.6, F2], [8, -12.6, F2], [-17, 1.5, F2], [17, 1.5, F2], [3, -12.4, F2], [-12, 8]];
  W.seekerSpawns = ring(8, 2.0);
  W.lobbySpawns = ring(10, 4.6, 0, 0, 0, 0.3);
  P.scatterGiants(K, { count: 22, levels: [0, 0, F2], sizes: [1.75, 3.5] });
  P.scatterClutter(K, { count: 18, levels: [0, 0, F2] });
}

// =============================================================================
// MANSION — ten furnished rooms on two floors around a central staircase
// =============================================================================
function mansion(K) {
  const { M, box, plane, col } = K;
  const W = K.W;
  const X = 16;
  const Z = 12;
  const F2 = 3.9;
  W.bounds = X;
  W.boundsZ = Z;
  K.sky({ bg: '#f1e4d4', fog: [60, 160], hemiSky: 0xfff4e6, hemiI: 2.2, sunI: 1.4, sunPos: [6, 40, 10], range: 22 });
  surroundings(K, 13);

  const R = {
    living: M.damaskGreen, study: M.wallStripes, hall: M.plasterWarm, kitchen: M.tileWhite, dining: M.plasterRed,
    master: M.damaskRose, kids: M.plasterSky, bath: M.tileBath, guest: M.plasterSage, landing: M.plasterWarm,
  };
  const ext = M.brickGrey;

  // floors
  plane(-10, -6, 12, 12, M.herringbone, 0.01);
  plane(-10, 6, 12, 12, M.wood, 0.01);
  plane(0.5, 0, 9, 24, M.marbleChecker, 0.01);
  plane(10.5, -6, 11, 12, M.tileKitchen, 0.01);
  plane(10.5, 6, 11, 12, M.woodDark, 0.01);
  // upper floor slab (opening over the stairs at x -1..2, z 4..11.2)
  const slab = (x, z, w, d) => box(x, z, w, 0.3, d, [M.plasterWhite, M.plasterWhite, M.wood, M.plasterWhite, M.plasterWhite, M.plasterWhite], { y: F2 - 0.3 });
  slab(0, -4, 32, 16);
  slab(-8.5, 8, 15, 8);
  slab(9, 8, 14, 8);
  slab(0.5, 11.6, 3, 0.8);
  plane(-10, -6, 12, 12, M.carpetRed, F2 + 0.012);
  plane(-10, 6, 12, 12, M.carpetKids, F2 + 0.012);
  plane(10.5, -6, 11, 12, M.tileBath, F2 + 0.012);
  plane(10.5, 6, 11, 12, M.carpetBeige, F2 + 0.012);

  // outer walls, split per room so each room has its own wall finish
  const outerZ = (z, sign, x0, x1, ground, upper) => {
    const w = x1 - x0;
    const cx = (x0 + x1) / 2;
    const inner = (m) => (sign < 0 ? [ext, ext, ext, ext, m, ext] : [ext, ext, ext, ext, ext, m]);
    box(cx, z + sign * 0.25, w, F2, 0.5, inner(ground));
    box(cx, z + sign * 0.25, w, 7.6 - F2, 0.5, inner(upper), { y: F2 });
  };
  const outerX = (x, sign, z0, z1, ground, upper) => {
    const d = z1 - z0;
    const cz = (z0 + z1) / 2;
    const inner = (m) => (sign < 0 ? [m, ext, ext, ext, ext, ext] : [ext, m, ext, ext, ext, ext]);
    box(x + sign * 0.25, cz, 0.5, F2, d, inner(ground));
    box(x + sign * 0.25, cz, 0.5, 7.6 - F2, d, inner(upper), { y: F2 });
  };
  outerZ(-Z, -1, -X - 0.5, -4, R.living, R.master);
  outerZ(-Z, -1, -4, 5, R.hall, R.landing);
  outerZ(-Z, -1, 5, X + 0.5, R.kitchen, R.bath);
  outerZ(Z, 1, -X - 0.5, -4, R.study, R.kids);
  outerZ(Z, 1, -4, 5, R.hall, R.landing);
  outerZ(Z, 1, 5, X + 0.5, R.dining, R.guest);
  outerX(-X, -1, -Z, 0, R.living, R.master);
  outerX(-X, -1, 0, Z, R.study, R.kids);
  outerX(X, 1, -Z, 0, R.kitchen, R.bath);
  outerX(X, 1, 0, Z, R.dining, R.guest);

  // interior walls — ground floor (height up to the slab)
  const GH = F2 - 0.3;
  K.wallX(-4, -Z, 0, 0, GH, R.hall, R.living, [[-4, 1.6]]);
  K.wallX(-4, 0, Z, 0, GH, R.hall, R.study, [[6.5, 1.6]]);
  K.wallX(5, -Z, 0, 0, GH, R.kitchen, R.hall, [[-6, 1.6]]);
  K.wallX(5, 0, Z, 0, GH, R.dining, R.hall, [[7, 1.6]]);
  K.wallZ(0, -X, -4, 0, GH, R.study, R.living, [[-10, 1.6]]);
  K.wallZ(0, 5, X, 0, GH, R.dining, R.kitchen, [[10, 1.6]]);
  // upper floor
  const UH = 7.4 - F2;
  K.wallX(-4, -Z, 0, F2, UH, R.landing, R.master, [[-2, 1.4]]);
  K.wallX(-4, 0, Z, F2, UH, R.landing, R.kids, [[2.5, 1.4]]);
  K.wallX(5, -Z, 0, F2, UH, R.bath, R.landing, [[-2, 1.4]]);
  K.wallX(5, 0, Z, F2, UH, R.guest, R.landing, [[2.5, 1.4]]);
  K.wallZ(0, -X, -4, F2, UH, R.kids, R.master);
  K.wallZ(0, 5, X, F2, UH, R.guest, R.bath);

  // grand staircase + railings round the opening
  K.stairs(0.5, 10.5, '-z', 2.8, 13, 0.3, 0.5, M.woodDark);
  const rail = col('#3b2a1e');
  K.railing(-1.05, 4.6, -1.05, 11.2, F2, rail);
  K.railing(2.05, 4.6, 2.05, 11.2, F2, rail);
  K.railing(-1.05, 11.25, 2.05, 11.25, F2, rail);

  // ---- Living room ----
  P.fireplace(K, -15.5, -6, 1);
  P.painting(K, -16, 3.05, -6, 1.0, 0.6, '+x', 101);
  P.sofa(K, -11.2, -6, 3, M.fabricBlue);
  P.table(K, -13.2, -6, 1.1, 0.7, 1, { h: 0.45 });
  P.armchair(K, -13, -9.6, 0, M.velvet);
  P.armchair(K, -13, -2.4, 2, M.velvet);
  P.rug(K, -12.8, -6, 4.2, 5.2, M.rug);
  P.bookshelf(K, -8, -11.8, 0, { h: 1.95 });
  P.lamp(K, -15.2, -10.9);
  P.plant(K, -5, -11, { type: 'tall' });
  P.plant(K, -15.1, -1.1);
  P.painting(K, -10, 2.0, -Z + 0.01, 1.4, 1.0, '+z', 102);
  P.tv(K, -4.6, -9, 3);

  // ---- Study ----
  P.table(K, -9, 9.8, 1.8, 0.85, 2, { h: 0.78 });
  P.chair(K, -9, 10.8, 2);
  for (const z of [2.4, 5.7, 9.0]) P.bookshelf(K, -15.8, z, 1, { w: 1.75, h: 1.95 });
  box(-7.2, 3.4, 1.6, 1.0, 1.3, col('#111111'));
  box(-7.2, 3.4, 1.4, 0.03, 0.4, M.sheetWhite, { y: 1.0, collide: false, cast: false });
  P.bench(K, -7.2, 4.5, 0, col('#111111'), { w: 1.0 });
  P.pedestal(K, -13.5, 10.8, { kind: 'sphere', color: '#2f80c4', h: 0.7, mat: M.woodDark });
  P.armchair(K, -12.6, 2.2, 0, M.leather);
  P.rug(K, -10, 6, 4, 5, M.carpetGreen);
  P.painting(K, -10, 2.0, Z - 0.01, 1.8, 1.2, '-z', 103);
  P.plant(K, -5, 11);
  P.clock(K, -4.15, 2.2, 3, '-x');

  // ---- Hall ----
  P.table(K, -3.5, -8, 1.6, 0.45, 1, { h: 0.85, top: M.marbleDark });
  P.pedestal(K, -3.5, -8, { y: 0.85 * K.PS, h: 0.01, kind: 'vase', color: '#c9a227' });
  box(4.55, -9.5, 0.6, 2.1, 0.5, M.woodDark);
  P.clock(K, 4.22, 1.6, -9.5, '-x');
  P.painting(K, -3.86, 1.9, -8, 1.5, 1.0, '+x', 104);
  P.painting(K, 4.86, 1.9, -3, 1.2, 1.6, '-x', 105);
  P.painting(K, 0.5, 2.0, -Z + 0.01, 2.6, 1.6, '+z', 106);
  P.plant(K, -3.3, 11.3, { type: 'tall' });
  P.plant(K, 4.3, 11.3, { type: 'tall' });
  box(0.5, Z - 0.02, 1.8, 2.5, 0.04, M.woodDark, { collide: false });
  P.rug(K, 0.5, -5, 3, 6, M.carpetRed);

  // ---- Kitchen ----
  P.counter(K, 8.5, -11.69, 4.2, 0, { sink: true });
  P.counter(K, 12.6, -11.69, 3.6, 0, { stove: true });
  P.fridge(K, 15.45, -11.5, 0);
  P.counter(K, 15.69, -7, 3.2, 3, { front: M.woodLight });
  box(9.5, -11.82, 7.6, 0.7, 0.36, M.woodLight, { y: 1.65 });
  P.counter(K, 10.5, -6.2, 2.6, 0, { front: col('#2f5d50') });
  for (const [x, c] of [[9.8, '#e63946'], [10.4, '#f4a261'], [11.0, '#8ac926']]) K.sphere(x, 0.93 * K.PS + 0.15, -6.2, 0.15, col(c));
  P.table(K, 12.8, -2.3, 1.2, 1.2, 0);
  P.chair(K, 11.5, -2.3, 1);
  P.chair(K, 14.1, -2.3, 3);
  P.painting(K, 15.99, 2.2, -2.6, 1.0, 0.8, '-x', 107, { style: 'flowers' });

  // ---- Dining ----
  P.table(K, 10.5, 6, 3.8, 1.2, 0, { cloth: M.sheetWhite });
  for (const x of [9.2, 10.5, 11.8]) {
    P.chair(K, x, 4.6, 0);
    P.chair(K, x, 7.4, 2);
  }
  P.chair(K, 7.3, 6, 1);
  P.chair(K, 13.7, 6, 3);
  P.dresser(K, 15.7, 6, 3, M.woodDark, { lamp: true });
  P.painting(K, 15.99, 2.3, 6, 2.0, 1.1, '-x', 108);
  P.painting(K, 10.5, 2.0, Z - 0.01, 2.4, 1.4, '-z', 109, { style: 'landscape' });
  P.plant(K, 6, 11, { type: 'tall' });
  P.plant(K, 15.2, 1, {});
  for (const [dx, dz] of [[0, 0], [0.5, 0.3], [-0.5, -0.3], [0.4, -0.4], [-0.4, 0.4]]) K.sphere(10.5 + dx, 3.15, 6 + dz, 0.12, new K.THREE.MeshLambertMaterial({ color: '#fff3c4', emissive: '#ffcf6e', emissiveIntensity: 0.5 }));

  // ---- Master bedroom (upper) ----
  P.bed(K, -14.85, -6, 1, M.sheetPink, { y: F2, blanket: col('#b5838d') });
  box(-15.6, -7.6, 0.5, 0.55, 0.5, M.woodDark, { y: F2 });
  box(-15.6, -4.4, 0.5, 0.55, 0.5, M.woodDark, { y: F2 });
  P.lamp(K, -15.6, -7.6, { y: F2 + 0.55, h: 0.4, small: true });
  P.lamp(K, -15.6, -4.4, { y: F2 + 0.55, h: 0.4, small: true });
  P.painting(K, -15.99, F2 + 2.0, -6, 1.8, 1.0, '+x', 110);
  P.wardrobe(K, -9, -11.7, 0, M.woodLight, { y: F2 });
  P.dresser(K, -4.45, -8.5, 3, M.woodLight, { y: F2 });
  P.armchair(K, -6, -1.2, 2, M.fabricMustard, { y: F2 });
  P.rug(K, -11.5, -6, 3, 4, M.rug, { y: F2 });
  P.plant(K, -5, -11.1, { y: F2, type: 'tall' });

  // ---- Kids room (upper) ----
  P.bed(K, -15, 9.5, 1, M.sheetBlue, { y: F2, w: 1.1, blanket: col('#06d6a0') });
  const toys = ['#e63946', '#ffd166', '#118ab2', '#06d6a0', '#9b5de5'];
  [[-10, 4, 0], [-9.5, 4.2, 0], [-9.8, 4.1, 0.5], [-11, 9, 0], [-7, 7.5, 0]].forEach(([x, z, y], i) => box(x, z, 0.5, 0.5, 0.5, col(toys[i]), { y: F2 + y }));
  box(-5, 10.8, 1.2, 0.6, 0.6, col('#ef476f'), { y: F2 });
  K.sphere(-8, F2 + 0.3, 10, 0.3, col('#ffd166'), { collide: true });
  K.sphere(-12.5, F2 + 0.3, 2.2, 0.5, col('#7b2cbf'), { scale: [1, 0.6, 1] });
  P.bookshelf(K, -12, 11.8, 2, { w: 1.6, h: 1.4, wood: M.woodLight });
  P.painting(K, -8, F2 + 1.8, Z - 0.01, 1.1, 1.4, '-z', 111, { style: 'pop' });
  P.painting(K, -15.99, F2 + 1.8, 5, 1.2, 0.9, '+x', 112, { style: 'triangles' });

  // ---- Bathroom (upper) ----
  P.bathtub(K, 15.2, -9, 0, { y: F2 });
  P.toilet(K, 12, -11.6, 0, { y: F2 });
  P.counter(K, 5.45, -8.5, 1.6, 1, { y: F2, sink: true, front: M.woodLight });
  K.panel(5.14, F2 + 1.7, -8.5, 1.2, 0.9, col('#cfe8ef'), '+x');
  box(9, -11.9, 0.9, 0.05, 0.1, M.steel, { y: F2 + 1.3, collide: false });
  box(9, -11.85, 0.6, 0.6, 0.04, col('#e9c46a'), { y: F2 + 0.75, collide: false });
  P.plant(K, 15.3, -1.2, { y: F2, type: 'cactus' });

  // ---- Guest room (upper) ----
  P.bed(K, 14.85, 6, 3, M.sheetWhite, { y: F2, blanket: col('#457b9d') });
  box(15.6, 4.4, 0.5, 0.55, 0.5, M.woodLight, { y: F2 });
  P.lamp(K, 15.6, 4.4, { y: F2 + 0.55, h: 0.4, small: true });
  P.wardrobe(K, 9, 11.7, 2, M.woodDark, { y: F2 });
  P.table(K, 6.4, 9.0, 1.2, 0.6, 1, { y: F2 });
  P.chair(K, 7.4, 9.0, 3, { y: F2 });
  P.painting(K, 15.99, F2 + 2.0, 6, 1.6, 1.0, '-x', 113);
  P.armchair(K, 12, 11, 2, M.fabricGrey, { y: F2 });
  P.plant(K, 6, 11, { y: F2 });

  // ---- Upper landing ----
  P.bench(K, -2.5, -11.6, 0, M.velvet, { y: F2, w: 1.6 });
  P.painting(K, 0.5, F2 + 1.9, -Z + 0.01, 2.2, 1.3, '+z', 114);
  P.painting(K, -3.86, F2 + 1.8, -7, 1.0, 1.3, '+x', 115);
  P.painting(K, 4.86, F2 + 1.8, 8, 1.0, 1.3, '-x', 116);
  P.pedestal(K, 3.6, -7, { y: F2, kind: 'vase', color: '#e76f51' });
  P.plant(K, 4.2, -11.2, { y: F2, type: 'tall' });
  P.bookshelf(K, -3.66, 8.5, 1, { y: F2, w: 1.6, h: 1.85 });
  P.rug(K, 0.5, -6, 2.4, 7, M.carpetBlue, { y: F2 });

  // ---- ceilings: plaster with a moulded edge, timber beams over the bedrooms, chandeliers ----
  const TOP = 7.4;
  W.wallH = TOP;
  ceiling(K, -X, X, -Z, Z, TOP, M.plasterWhite);
  for (let x = -14.5; x <= -5.5; x += 1.8) box(x, 0, 0.22, 0.28, Z * 2, M.woodDark, { y: TOP - 0.28, cast: false });
  const mould = col('#f4efe2');
  for (const [y, h] of [[TOP, 0.16], [F2 - 0.3, 0.12]]) {
    for (const sd of [-1, 1]) {
      box(0, sd * (Z - 0.06), X * 2, h, 0.12, mould, { y: y - h, collide: false, cast: false });
      box(sd * (X - 0.06), 0, 0.12, h, Z * 2, mould, { y: y - h, collide: false, cast: false });
    }
  }
  chandelier(K, 0.5, 7.6, TOP, { drop: 1.1, r: 0.55 }); // over the stairwell
  chandelier(K, 10.5, 6, TOP);
  chandelier(K, 10.5, -6, TOP, { drop: 0.5, r: 0.32 });
  chandelier(K, -10.4, -6, TOP, { drop: 0.5 });
  chandelier(K, -10.4, 6, TOP, { drop: 0.5 });
  chandelier(K, 0.5, -6, F2 - 0.3, { drop: 0.45 }); // hall
  chandelier(K, 10.5, 6, F2 - 0.3, { drop: 0.45 }); // dining
  chandelier(K, -10, -6, F2 - 0.3, { drop: 0.45, r: 0.34 }); // living

  W.hiderSpawns = [[-14, -10.5], [-6, -1.5], [-15, 1.2], [-6, 11], [-3.2, -11], [6.2, -1.2], [15, -4], [6.2, 11], [15, 11], [-15, -11, F2], [-5.5, -1.2, F2], [-15, 11, F2], [-5.5, 1.3, F2], [6.2, -11, F2], [15, 1, F2], [6.2, 11, F2]];
  W.seekerSpawns = ring(8, 1.5, 0.5, -5);
  W.lobbySpawns = ring(10, 2.8, 0.5, -5, 0, 0.3);
  P.scatterGiants(K, { count: 20, levels: [0, F2], margin: 0.8, sizes: [1.6, 2.95] });
  P.scatterClutter(K, { count: 26, levels: [0, F2] });
}

// =============================================================================
// SUPERMARKET — aisles of colourful products, fridges, produce and checkouts
// =============================================================================
function market(K) {
  const { M, box, plane, col } = K;
  const W = K.W;
  const X = 20;
  const Z = 15;
  W.bounds = X;
  W.boundsZ = Z;
  K.sky({ bg: '#dfe7ec', fog: [70, 170], hemiI: 2.3, sunI: 1.3, sunPos: [8, 40, 12], range: 26 });
  surroundings(K, 17);

  plane(0, 0, X * 2, Z * 2, M.tileStore, 0);
  const wall = M.plasterWhite;
  const ext = M.plasterGrey;
  const H = 5.5;
  box(0, -Z - 0.5, X * 2 + 2, H, 1, [ext, ext, wall, wall, wall, ext]);
  box(0, Z + 0.5, X * 2 + 2, H, 1, [ext, ext, wall, wall, ext, wall]);
  box(-X - 0.5, 0, 1, H, Z * 2, [wall, ext, wall, wall, wall, wall]);
  box(X + 0.5, 0, 1, H, Z * 2, [ext, wall, wall, wall, wall, wall]);
  // coloured band along the walls
  box(0, -Z + 0.02, X * 2, 0.5, 0.04, col('#e63946'), { y: 3.2, collide: false, cast: false });
  box(0, Z - 0.02, X * 2, 0.5, 0.04, col('#e63946'), { y: 3.2, collide: false, cast: false });

  const r = rng(404);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const packs = [
    ['#e63946', '#f1faee', '#ffb703', '#fb8500', '#219ebc', '#8ecae6'],
    ['#2a9d8f', '#e9c46a', '#f4a261', '#e76f51', '#264653'],
    ['#ff006e', '#8338ec', '#3a86ff', '#ffbe0b', '#fb5607'],
    ['#606c38', '#283618', '#fefae0', '#dda15e', '#bc6c25'],
  ];
  // Aisles: two-sided shelving with products on four levels
  const aisleNames = ['SNACKS', 'CEREAL', 'DRINKS', 'CANNED', 'HOUSEHOLD'];
  [-12, -6, 0, 6, 12].forEach((ax, ai) => {
    const z0 = -8;
    const z1 = 5;
    const len = z1 - z0;
    const cz = (z0 + z1) / 2;
    box(ax, cz, 0.12, 2.1, len, M.metal, { collide: false });
    for (const y of [0.05, 0.6, 1.15, 1.7]) box(ax, cz, 1.1, 0.05, len, M.metal, { y, collide: false, cast: false });
    K.collide(ax - 0.55, 0, z0, ax + 0.55, 2.1, z1);
    const pal = packs[ai % packs.length];
    for (const y of [0.1, 0.65, 1.2, 1.75]) for (const side of [-1, 1]) {
      let z = z0 + 0.15;
      while (z < z1 - 0.15) {
        const kind = r();
        const c = pick(pal);
        const n = 3 + Math.floor(r() * 4);
        for (let k = 0; k < n && z < z1 - 0.15; k++) {
          if (kind < 0.45) {
            const hh = 0.3 + r() * 0.12;
            K.ibox(ax + side * 0.32, y + hh / 2, z, 0.12, hh, 0.22, c);
            z += 0.26;
          } else if (kind < 0.75) {
            K.icyl(ax + side * 0.3, y + 0.08, z, 0.065, 0.16, c);
            K.icyl(ax + side * 0.42, y + 0.08, z, 0.065, 0.16, c);
            z += 0.15;
          } else {
            K.icyl(ax + side * 0.32, y + 0.17, z, 0.06, 0.34, c);
            z += 0.15;
          }
        }
        z += 0.06;
      }
    }
    const sign = K.signMat(aisleNames[ai], '#1d3557', '#ffffff');
    K.panel(ax, 3.4, cz + 0.01, 2.4, 0.6, sign, '+z');
    K.panel(ax, 3.4, cz - 0.01, 2.4, 0.6, sign, '-z');
    box(ax, cz, 0.04, 0.9, 0.04, col('#555'), { y: 3.7, collide: false, cast: false });
    // end-cap displays
    for (const ez of [z0 - 0.6, z1 + 0.6]) {
      box(ax, ez, 1.2, 0.5, 0.9, col(pal[0]), {});
      for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - row; i++) {
        K.icyl(ax - 0.36 + i * 0.24 + row * 0.12, 0.5 + 0.1 + row * 0.2, ez, 0.1, 0.2, pick(pal));
      }
    }
  });

  // North wall: fridges
  for (let x = -17; x <= 17; x += 2.2) {
    box(x, -Z + 0.45, 2.1, 2.4, 0.9, [M.steel, M.steel, M.steel, M.steel, M.fridgeDoor, M.steel]);
  }
  K.panel(0, 3.0, -Z + 0.02, 6, 0.7, K.signMat('COLD DRINKS', '#0077b6', '#ffffff'), '+z');

  // West wall: produce
  const fruit = [M.apples, M.oranges, M.limes, M.bananas, M.grapes];
  for (let i = 0; i < 6; i++) {
    const z = -10 + i * 3.6;
    box(-X + 0.8, z, 1.4, 0.9, 2.8, [M.crate, M.crate, fruit[i % fruit.length], M.crate, M.crate, M.crate]);
  }
  box(-15.5, -2.5, 1.4, 0.9, 1.4, [M.crate, M.crate, M.bananas, M.crate, M.crate, M.crate]);
  box(-15.5, 1.5, 1.4, 0.9, 1.4, [M.crate, M.crate, M.apples, M.crate, M.crate, M.crate]);
  K.panel(-X + 0.02, 3.0, -1, 5, 0.8, K.signMat('FRESH PRODUCE', '#2d6a4f', '#ffffff'), '+x');
  P.plant(K, -18.7, 9.8, { type: 'tall' });

  // East wall: bakery + stock
  for (const z of [-11, -7.5]) {
    box(X - 0.4, z, 0.8, 2.0, 3.2, [M.crate, M.woodDark, M.woodDark, M.woodDark, M.woodDark, M.woodDark]);
    for (let y = 0.3; y < 2.0; y += 0.55) for (let k = 0; k < 9; k++) {
      K.ibox(X - 0.95, y + 0.08, z - 1.4 + k * 0.33, 0.28, 0.16, 0.22, pick(['#c68b59', '#e0a96d', '#a0522d', '#f3d29b']));
    }
  }
  K.panel(X - 0.02, 3.0, -9, 4, 0.8, K.signMat('BAKERY', '#7f5539', '#fefae0'), '-x');
  P.crates(K, 17, -2, 3, { s: 0.9 });
  box(18.4, 2.5, 1.2, 1.2, 1.2, M.cardboard);
  box(18.4, 2.5, 1.0, 0.9, 1.0, M.cardboard, { y: 1.2 });
  box(17.2, 4.6, 1.2, 1.0, 1.2, M.cardboard);
  K.panel(X - 0.02, 2.2, 3.5, 1.6, 2.24, K.clampMat(TX.poster('SALE', '#ffbe0b', '#1d3557', '#fb5607')), '-x');
  K.panel(X - 0.02, 2.2, 7.5, 1.6, 2.24, K.clampMat(TX.poster('2 FOR 1', '#3a86ff', '#ffffff', '#ff006e')), '-x');

  // South: checkouts + entrance
  for (const cx of [-9, -4, 1]) {
    box(cx, 9.2, 0.9, 0.9, 2.8, [M.steel, M.steel, col('#222'), M.steel, M.steel, M.steel]);
    box(cx, 8.4, 0.5, 0.35, 0.5, col('#2b2d42'), { y: 0.9 });
    box(cx + 1.0, 9.6, 0.6, 1.4, 0.8, M.metal);
    for (let y = 0.35; y < 1.4; y += 0.35) for (let k = 0; k < 3; k++) K.ibox(cx + 1.32, y, 9.35 + k * 0.25, 0.04, 0.2, 0.18, pick(packs[2]));
  }
  for (let i = 0; i < 4; i++) box(10.5 + i * 0.3, 12.5, 0.8, 1.0, 1.2, col('#adb5bd'), { y: 0 });
  box(15.6, 12.6, 0.9, 0.6, 0.6, col('#d62828'));
  box(15.6, 12.6, 0.8, 0.25, 0.5, col('#d62828'), { y: 0.6 });
  P.plant(K, -18.6, 13.6, { type: 'tall' });
  P.plant(K, 18.6, 13.6, { type: 'tall' });
  K.panel(-6, 2.6, Z - 0.02, 1.6, 2.24, K.clampMat(TX.poster('FRESH', '#06d6a0', '#ffffff', '#ffd166')), '-z');
  K.panel(6, 2.6, Z - 0.02, 1.6, 2.24, K.clampMat(TX.poster('NEW!', '#ef476f', '#ffffff', '#ffd166')), '-z');
  K.panel(0, 3.6, Z - 0.02, 6, 0.9, K.signMat('THANK YOU!', '#e63946', '#ffffff'), '-z');

  // ---- ceiling: a drop ceiling of acoustic tiles, rows of light panels and air ducts ----
  W.wallH = H;
  ceiling(K, -X, X, -Z, Z, H, K.texMat(TX.tiles(['#efeeea', '#e9e8e3', '#f3f2ee'], '#b4b3ad', { n: 2, seed: 77, gap: 2 }), 1.2));
  const lightPanel = glow(K, '#f4fbff');
  for (const x of [-15, -9, -3, 3, 9, 15]) for (let z = -12; z <= 12; z += 3) box(x, z, 0.6, 0.05, 1.2, lightPanel, { y: H - 0.05, collide: false, cast: false });
  const hanger = col('#6c757d');
  for (const z of [-12.6, 10.4]) {
    box(0, z, X * 2, 0.5, 0.8, M.metal, { y: H - 0.75, cast: false });
    for (let x = -18; x <= 18; x += 4) box(x, z, 0.05, 0.25, 0.9, hanger, { y: H - 0.25, collide: false, cast: false });
  }

  W.hiderSpawns = [[-9, -7], [-3, -3], [3, 2], [9, -6], [-15, -9], [-15, 9], [15, -12.5], [9, -13.4], [-9, -13.4], [17, 9], [-3, 7.2], [3, -9.5], [-17, -13.6], [-9, 3.8], [15, 1], [9, 6.8]];
  W.seekerSpawns = ring(8, 1.6, 6, 11.8);
  W.lobbySpawns = ring(10, 3, 6, 11.8, 0, 0.3);
  P.scatterGiants(K, { count: 16, sizes: [1.75, 3.5] });
  P.scatterClutter(K, { count: 18 });
}

export const MAPS = { courtyard, gallery, mansion, market };
