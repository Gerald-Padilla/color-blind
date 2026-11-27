// The arena: a walled courtyard with five themed zones, built from code.
// Every surface uses world-scaled UVs so textures keep a steady pixel
// density, which makes colour-matching your body to the scenery fair.
import * as THREE from 'three';
import { TX, toTexture, sampleTexture, rng } from './textures.js';

const FACE_SPANS = (w, h, d) => [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];

function uvBox(w, h, d, tiles) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const spans = FACE_SPANS(w, h, d);
  for (let f = 0; f < 6; f++) {
    const t = Array.isArray(tiles) ? tiles[f] : tiles;
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      uv.setXY(i, (uv.getX(i) * spans[f][0]) / t, (uv.getY(i) * spans[f][1]) / t);
    }
  }
  return g;
}

function uvCylinder(rt, rb, h, tile, radial = 20) {
  const g = new THREE.CylinderGeometry(rt, rb, h, radial, 1);
  const uv = g.attributes.uv;
  const torso = (radial + 1) * 2;
  const circ = Math.PI * (rt + rb);
  const r = Math.max(rt, rb);
  for (let i = 0; i < uv.count; i++) {
    if (i < torso) uv.setXY(i, (uv.getX(i) * circ) / tile, (uv.getY(i) * h) / tile);
    else uv.setXY(i, (uv.getX(i) * 2 * r) / tile, (uv.getY(i) * 2 * r) / tile);
  }
  return g;
}

function uvSphere(r, tile, ws = 20, hs = 14) {
  const g = new THREE.SphereGeometry(r, ws, hs);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * 2 * Math.PI * r) / tile, (uv.getY(i) * Math.PI * r) / tile);
  return g;
}

function tileOf(m) {
  return (m && m.userData && m.userData.tile) || 2;
}

// ---------------------------------------------------------------------------
export function buildWorld(scene, { lowSpec = false } = {}) {
  const W = {
    colliders: [],
    solids: [],
    pickables: [],
    hiderSpawns: [],
    seekerSpawns: [],
    lobbySpawns: [],
    bounds: 29.55,
    animated: [],
  };

  // ---- lighting ----
  scene.background = new THREE.Color('#a7d8f5');
  scene.fog = new THREE.Fog('#a7d8f5', 55, 140);
  const hemi = new THREE.HemisphereLight(0xffffff, 0xb9b2a6, 2.1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff6e8, 1.55);
  sun.position.set(16, 34, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(lowSpec ? 1024 : 2048, lowSpec ? 1024 : 2048);
  const sc = sun.shadow.camera;
  sc.left = -36; sc.right = 36; sc.top = 36; sc.bottom = -36; sc.near = 1; sc.far = 90;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  W.sun = sun;

  // ---- materials ----
  const texMat = (cv, tile = 2) => {
    const m = new THREE.MeshLambertMaterial({ map: toTexture(cv, tile) });
    m.userData.tile = tile;
    return m;
  };
  const colCache = new Map();
  const col = (hex) => {
    if (!colCache.has(hex)) {
      const m = new THREE.MeshLambertMaterial({ color: hex });
      m.userData.tile = 2;
      colCache.set(hex, m);
    }
    return colCache.get(hex);
  };

  const M = {
    pavement: texMat(TX.tiles(['#bdb7ae', '#c7c1b8', '#b2aca3'], '#9d978f', { n: 4, seed: 21 }), 2),
    cobble: texMat(TX.tiles(['#a9a39a', '#b8b1a6', '#9b958c', '#c3bcb0'], '#7f7a72', { n: 6, seed: 31, gap: 4 }), 2),
    wood: texMat(TX.planks(['#c8955c', '#b98549', '#d4a46b'], { seed: 22 }), 2),
    woodDark: texMat(TX.planks(['#7a4b2a', '#6b4024', '#85552f'], { seed: 23, n: 5 }), 1.5),
    books: texMat(TX.books(24), 2),
    wallpaper: texMat(TX.dots('#5b3f8c', ['#e2b857'], { r: 7, n: 4 }), 1.5),
    velvet: texMat(TX.speckle('#a4243b', ['#8a1c30', '#b8344b'], { count: 300, seed: 41 }), 1),
    rug: texMat(TX.rug(), 3),
    brickRed: texMat(TX.bricks(['#b0523d', '#a3472f', '#bd5c45', '#9b4430'], '#d9cfc0', { seed: 51 }), 2.5),
    brickGrey: texMat(TX.bricks(['#8d949c', '#7c838b', '#9aa1a8'], '#c9c9c4', { rows: 6, cols: 3, seed: 52 }), 2.5),
    swatches: texMat(TX.swatches(25), 3),
    blueTiles: texMat(TX.tiles(['#3d7cc9', '#4a8ad6', '#3570b8', '#f2f2f2'], '#e8e8e8', { n: 4, seed: 26 }), 1.5),
    splatFloor: texMat(TX.speckle('#c9c5bd', ['#e74c3c', '#3498db', '#f1c40f', '#2ecc71', '#9b59b6', '#e67e22'], { count: 120, r: [1, 4], seed: 27 }), 2),
    metal: texMat(TX.speckle('#8f979e', ['#7d858c', '#a2a9af'], { count: 200, seed: 28 }), 1),
    grass: texMat(TX.speckle('#5fa043', ['#4f8f36', '#6fb04f', '#7cbc5a', '#4a8531'], { count: 900, r: [0.6, 1.6], seed: 29, vary: 0.06 }), 2),
    hedge: texMat(TX.leaves('#2f7a32', ['#3b8f3c', '#27692b', '#4aa34a', '#1f5a24'], { seed: 30 }), 1.5),
    fence: texMat(TX.planks(['#e8dcc4', '#ddd0b5', '#f0e6d2'], { seed: 32, vertical: true, n: 8 }), 2),
    shedGreen: texMat(TX.planks(['#5f8f6e', '#52806a', '#6a9a78'], { seed: 33, vertical: true, n: 6 }), 2),
    dirt: texMat(TX.speckle('#6b4a2f', ['#5a3d26', '#7d5a3a'], { count: 400, seed: 34 }), 1),
    flowers: texMat(TX.speckle('#3f8a3a', ['#ff6fa5', '#ffd23f', '#b48ef0', '#ffffff', '#ff8c42'], { count: 260, r: [1.5, 3], seed: 35 }), 1),
    water: texMat(TX.waves('#3a8fc7', '#7cc3ea'), 2),
    stone: texMat(TX.speckle('#a8a39b', ['#97928a', '#bab5ad', '#8d887f'], { count: 500, seed: 36 }), 1.5),
    bark: texMat(TX.bark(), 1.5),
    foliage: texMat(TX.leaves('#3c8d3a', ['#4fa24a', '#2f7430', '#5cb256', '#2a6a2c'], { seed: 37, count: 300 }), 1.5),
    rubber: texMat(TX.speckle('#3f72af', ['#e63946', '#f1faee', '#ffd166', '#2a9d8f'], { count: 500, r: [0.8, 1.8], seed: 38 }), 2),
    polka: texMat(TX.dots('#ffd166', ['#ef476f', '#118ab2', '#06d6a0', '#f78c6b'], { r: 11, n: 4, seed: 39 }), 2),
    diag: texMat(TX.diagonal(['#ffd166', '#118ab2']), 2),
    hazard: texMat(TX.diagonal(['#f39c12', '#f7f7f7']), 1),
    sand: texMat(TX.speckle('#e9d39b', ['#d8bf82', '#f3e2b5', '#c9ad6d'], { count: 700, seed: 40 }), 1.5),
    padStripe: texMat(TX.stripes(['#e63946', '#f1faee'], { size: 128 }), 1),
    slideStripe: texMat(TX.stripes(['#06d6a0', '#118ab2', '#ffd166', '#ef476f'], { size: 256, angle: Math.PI / 2 }), 2),
    rainbow: texMat(TX.stripes(['#e63946', '#f4a261', '#e9c46a', '#2a9d8f', '#457b9d', '#8e5ea2'], { size: 192, angle: Math.PI / 2 }), 3),
    zigzag: texMat(TX.zigzag(['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93']), 2.5),
    camo: texMat(TX.camo(['#7a8450', '#4f5b32', '#a39b6b', '#2f3a22', '#8c6d46']), 2.5),
    awningRed: texMat(TX.stripes(['#d62828', '#fdf6e3'], { size: 128 }), 1),
    awningBlue: texMat(TX.stripes(['#277da1', '#fdf6e3'], { size: 128 }), 1),
    oranges: texMat(TX.crateFruit(['#f77f00', '#fb8b24', '#e36414']), 0.8),
    apples: texMat(TX.crateFruit(['#c1121f', '#e63946', '#9d0208'], 128, 14), 0.8),
    limes: texMat(TX.crateFruit(['#80b918', '#55a630', '#aacc00'], 128, 15), 0.8),
    vendRed: texMat(TX.vending('#c0392b', 11), 2.2),
    vendBlue: texMat(TX.vending('#2471a3', 12), 2.2),
    cardboard: texMat(TX.speckle('#c39b6a', ['#b38a5a', '#d1aa79'], { count: 200, seed: 42 }), 1),
    crate: texMat(TX.planks(['#b07d4f', '#a0703f', '#bf8c5c'], { seed: 43, n: 4 }), 1),
    counterStripe: texMat(TX.stripes(['#264653', '#2a9d8f', '#e9c46a', '#f4a261', '#e76f51'], { size: 160 }), 2),
  };
  const signMat = (text, bg, fg) => {
    const m = new THREE.MeshLambertMaterial({ map: toTexture(TX.sign(text, bg, fg), 1) });
    m.map.wrapS = m.map.wrapT = THREE.ClampToEdgeWrapping;
    return m;
  };

  // ---- builders ----
  const add = (mesh, o = {}) => {
    mesh.castShadow = o.cast !== false && !lowSpec ? true : o.cast === true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    if (o.pick !== false) W.pickables.push(mesh);
    return mesh;
  };
  const collide = (minX, minY, minZ, maxX, maxY, maxZ, solid, mesh) => {
    W.colliders.push({ minX, minY, minZ, maxX, maxY, maxZ });
    if (solid && mesh) W.solids.push(mesh);
  };
  function box(x, z, w, h, d, mat, o = {}) {
    const y = o.y || 0;
    const tiles = Array.isArray(mat) ? mat.map(tileOf) : tileOf(mat);
    const mesh = new THREE.Mesh(uvBox(w, h, d, tiles), mat);
    mesh.position.set(x, y + h / 2, z);
    add(mesh, o);
    if (o.collide !== false) collide(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, o.solid !== false, mesh);
    return mesh;
  }
  function cyl(x, z, rt, rb, h, mat, o = {}) {
    const y = o.y || 0;
    const mesh = new THREE.Mesh(uvCylinder(rt, rb, h, tileOf(mat), o.seg || 20), mat);
    mesh.position.set(x, y + h / 2, z);
    add(mesh, o);
    const r = Math.max(rt, rb) * 0.85;
    if (o.collide !== false) collide(x - r, y, z - r, x + r, y + h, z + r, o.solid !== false && r > 0.4, mesh);
    return mesh;
  }
  function sphere(x, y, z, r, mat, o = {}) {
    const mesh = new THREE.Mesh(uvSphere(r, tileOf(mat)), mat);
    mesh.position.set(x, y, z);
    if (o.scale) mesh.scale.set(...o.scale);
    add(mesh, o);
    if (o.collide) collide(x - r * 0.8, y - r, z - r * 0.8, x + r * 0.8, y + r * 0.8, z + r * 0.8, true, mesh);
    return mesh;
  }
  function plane(x, z, w, d, mat, y = 0.01, rotY = 0) {
    const g = new THREE.PlaneGeometry(w, d);
    const uv = g.attributes.uv;
    const t = tileOf(mat);
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / t, (uv.getY(i) * d) / t);
    g.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(g, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    mesh.receiveShadow = true;
    scene.add(mesh);
    W.pickables.push(mesh);
    return mesh;
  }
  function disc(x, z, r, mat, y = 0.015) {
    const g = new THREE.CircleGeometry(r, 40);
    const uv = g.attributes.uv;
    const t = tileOf(mat);
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * 2 * r) / t, (uv.getY(i) * 2 * r) / t);
    g.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(g, mat);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    scene.add(mesh);
    W.pickables.push(mesh);
    return mesh;
  }
  // A sign / mural panel stuck on a wall face. facing: direction the sign faces.
  function wallPanel(x, y, z, w, h, mat, facing) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 }[facing];
    mesh.receiveShadow = true;
    scene.add(mesh);
    W.pickables.push(mesh);
    return mesh;
  }

  // ---- ground ----
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), new THREE.MeshLambertMaterial({ color: '#7fb069' }));
  outside.rotation.x = -Math.PI / 2;
  outside.position.y = -0.03;
  outside.receiveShadow = true;
  scene.add(outside);
  plane(0, 0, 62, 62, M.pavement, 0);
  plane(-20, -20, 20, 20, M.wood, 0.01);
  plane(20, -20, 20, 20, M.splatFloor, 0.01);
  plane(-20, 20, 20, 20, M.grass, 0.01);
  plane(20, 20, 20, 20, M.rubber, 0.01);
  disc(0, 0, 9.5, M.cobble, 0.012);

  // distant scenery so the horizon isn't empty
  const far = rng(99);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + far() * 0.2;
    const d = 55 + far() * 40;
    const h = 8 + far() * 14;
    const m = new THREE.Mesh(new THREE.ConeGeometry(3 + far() * 4, h, 7), new THREE.MeshLambertMaterial({ color: far() > 0.5 ? '#3f7d4e' : '#4f8f5a' }));
    m.position.set(Math.cos(a) * d, h / 2 - 0.5, Math.sin(a) * d);
    scene.add(m);
  }

  // ---- outer walls (each side split into three themed sections) ----
  const WH = 6;
  const L = 30;
  const wallSegs = [
    // north (z = -30)
    [-20, -L - 0.5, 20.0, 1, M.wallpaper], [0, -L - 0.5, 20, 1, M.brickRed], [20, -L - 0.5, 20.0, 1, M.swatches],
    // south (z = +30)
    [-20, L + 0.5, 20, 1, M.hedge], [0, L + 0.5, 20, 1, M.rainbow], [20, L + 0.5, 20, 1, M.polka],
  ];
  for (const [x, z, w, d, m] of wallSegs) box(x, z, w, WH, d, m);
  const sideSegs = [
    // west (x = -30)
    [-L - 0.5, -20, M.books], [-L - 0.5, 0, M.camo], [-L - 0.5, 20, M.fence],
    // east (x = +30)
    [L + 0.5, -20, M.blueTiles], [L + 0.5, 0, M.brickGrey], [L + 0.5, 20, M.diag],
  ];
  for (const [x, z, m] of sideSegs) box(x, z, 1, WH, 20, m);
  // corner posts
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(sx * (L + 0.5), sz * (L + 0.5), 1.2, WH + 0.4, 1.2, col('#5d5a73'));

  // zone signs
  wallPanel(-20, 4.6, -L + 0.02, 4, 1, signMat('BOOKS', '#2d1b4e', '#f4d58d'), '+z');
  wallPanel(20, 4.6, -L + 0.02, 4, 1, signMat('PAINT', '#ffffff', '#e63946'), '+z');
  wallPanel(-L + 0.02, 4.6, 20, 4, 1, signMat('GARDEN', '#355e3b', '#f1faee'), '+x');
  wallPanel(L - 0.02, 4.6, 20, 4, 1, signMat('PLAY', '#118ab2', '#ffd166'), '-x');

  // =========================================================================
  // NW — Library (x -30..-10, z -30..-10)
  // =========================================================================
  const shelfMat = [M.woodDark, M.woodDark, M.woodDark, M.woodDark, M.books, M.books];
  for (const [x, z] of [[-24, -24], [-15.5, -24], [-24, -16.5], [-15.5, -16.5]]) box(x, z, 6, 3, 1, shelfMat);
  plane(-19.75, -20.25, 9, 3.2, M.rug, 0.02);
  // armchairs
  const chair = (x, z, facing) => {
    box(x, z, 1.3, 0.5, 1.3, M.velvet);
    const off = 0.5;
    if (facing === '+z') box(x, z - off, 1.3, 1.25, 0.3, M.velvet, { collide: false });
    if (facing === '-x') box(x + off, z, 0.3, 1.25, 1.3, M.velvet, { collide: false });
    if (facing === '+x') box(x - off, z, 0.3, 1.25, 1.3, M.velvet, { collide: false });
  };
  chair(-12.5, -27.8, '+z');
  chair(-28, -11.8, '+x');
  // desk + book piles
  box(-20, -11.8, 3.4, 0.9, 1.3, M.woodDark);
  const pile = rng(61);
  for (let i = 0; i < 7; i++) {
    const c = ['#c0392b', '#2e86de', '#27ae60', '#f39c12', '#8e44ad', '#f5f0e1', '#2d3436'][i];
    box(-21.1 + (pile() - 0.5) * 0.1, -11.8, 0.7, 0.12, 0.5, col(c), { y: 0.9 + i * 0.12, collide: false, cast: false });
  }
  // globe + floor lamp
  cyl(-11.8, -13.5, 0.15, 0.35, 0.9, M.woodDark);
  sphere(-11.8, 1.45, -13.5, 0.55, texMat(TX.camo(['#2f80c4', '#4caf50', '#8bc34a', '#2f80c4']), 1.2), { collide: false });
  cyl(-28.3, -28.3, 0.06, 0.06, 2.2, col('#2d2d2d'), { collide: false });
  cyl(-28.3, -28.3, 0.35, 0.6, 0.6, col('#f2d398'), { y: 2.1, collide: false });
  // reading stools
  for (const [x, z] of [[-11.5, -20], [-11.5, -21.8]]) cyl(x, z, 0.4, 0.4, 0.55, M.velvet);

  // =========================================================================
  // NE — Paint shop (x 10..30, z -30..-10)
  // =========================================================================
  const canPal = ['#e63946', '#f1faee', '#a8dadc', '#457b9d', '#1d3557', '#ffb703', '#fb8500', '#8ecae6', '#219ebc', '#2a9d8f', '#e9c46a', '#f4a261', '#e76f51', '#6a4c93', '#8ac926', '#ff99c8', '#3a3a3a', '#c9ada7'];
  const cans = [];
  const shelfUnit = (cx, cz) => {
    const w = 5.2, h = 2.5, d = 1.0;
    box(cx - w / 2 + 0.05, cz, 0.1, h, d, M.metal, { collide: false });
    box(cx + w / 2 - 0.05, cz, 0.1, h, d, M.metal, { collide: false });
    box(cx, cz, w - 0.2, h - 0.1, 0.06, M.metal, { collide: false });
    for (const y of [0.1, 0.9, 1.7]) box(cx, cz, w - 0.2, 0.06, d, M.metal, { y, collide: false });
    box(cx, cz, w, 0.06, d, M.metal, { y: h, collide: false });
    collide(cx - w / 2, 0, cz - d / 2, cx + w / 2, h, cz + d / 2, true, null);
    const r = rng(Math.floor(cx * 7 + cz * 13 + 500));
    for (const y of [0.16, 0.96, 1.76]) {
      for (const side of [-1, 1]) {
        let x = cx - w / 2 + 0.35;
        while (x < cx + w / 2 - 0.3) {
          const c = canPal[Math.floor(r() * canPal.length)];
          const group = 2 + Math.floor(r() * 3);
          for (let k = 0; k < group && x < cx + w / 2 - 0.3; k++) {
            cans.push([x, y + 0.19, cz + side * 0.25, c]);
            x += 0.38;
          }
        }
      }
    }
  };
  shelfUnit(15.5, -25);
  shelfUnit(24, -25);
  shelfUnit(15.5, -18);
  shelfUnit(24, -18);
  {
    const geo = new THREE.CylinderGeometry(0.16, 0.16, 0.38, 14);
    const im = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: '#ffffff' }), cans.length);
    const m4 = new THREE.Matrix4();
    const c = new THREE.Color();
    cans.forEach(([x, y, z, hex], i) => {
      m4.makeTranslation(x, y, z);
      im.setMatrixAt(i, m4);
      im.setColorAt(i, c.set(hex));
    });
    im.castShadow = !lowSpec;
    im.receiveShadow = true;
    scene.add(im);
    W.pickables.push(im);
  }
  // counter + buckets
  box(26.5, -12.4, 5, 1.1, 1.3, [M.woodDark, M.woodDark, M.wood, M.wood, M.counterStripe, M.counterStripe]);
  const bucketCols = ['#e63946', '#ffb703', '#219ebc', '#8ac926', '#6a4c93', '#ff99c8'];
  [[12, -12], [13.1, -12], [12, -13.1], [12.55, -12.5, 0.72], [13.4, -14.3], [17.5, -11.6], [18.6, -11.6], [18.05, -11.6, 0.72]].forEach(([x, z, y = 0], i) => {
    cyl(x, z, 0.5, 0.45, 0.7, col(bucketCols[i % bucketCols.length]), { y });
  });
  // paint puddles + colour wheel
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
    const m = new THREE.MeshLambertMaterial({ map: toTexture(cv, 1) });
    m.map.wrapS = m.map.wrapT = THREE.ClampToEdgeWrapping;
    wallPanel(L - 0.02, 2.4, -20, 3.2, 3.2, m, '-x');
  }

  // =========================================================================
  // SW — Garden (x -30..-10, z 10..30)
  // =========================================================================
  box(-23.5, 14.5, 8, 1.8, 1.2, M.hedge);
  box(-15.5, 22, 1.2, 1.8, 7, M.hedge);
  box(-25, 25.5, 6, 1.8, 1.2, M.hedge);
  box(-13, 13, 3, 1.2, 1.2, M.hedge);
  const tree = (x, z, s = 1) => {
    cyl(x, z, 0.28 * s, 0.38 * s, 2.6 * s, M.bark);
    sphere(x, 3.4 * s, z, 1.7 * s, M.foliage, { collide: false });
    sphere(x + 0.9 * s, 2.9 * s, z + 0.4 * s, 1.1 * s, M.foliage, { collide: false });
    sphere(x - 0.7 * s, 3.0 * s, z - 0.6 * s, 1.0 * s, M.foliage, { collide: false });
  };
  tree(-27.5, 20);
  tree(-11.8, 27.5, 0.9);
  tree(-19, 28, 0.8);
  const bed = (x, z, w, d) => box(x, z, w, 0.45, d, [M.dirt, M.dirt, M.flowers, M.dirt, M.dirt, M.dirt]);
  bed(-12.5, 18.5, 1.6, 4);
  bed(-21, 11.3, 5, 1.3);
  // pond
  cyl(-21.5, 20, 2.3, 2.4, 0.3, M.stone);
  disc(-21.5, 20, 2.05, M.water, 0.31);
  // shed
  box(-27, 12.8, 3, 2.6, 2.6, M.shedGreen);
  box(-27, 12.8, 3.4, 0.2, 3.0, M.woodDark, { y: 2.6 });
  // bench
  box(-17.5, 16.8, 2.2, 0.5, 0.6, M.wood);
  box(-17.5, 17.05, 2.2, 0.6, 0.12, M.wood, { y: 0.5, collide: false });
  // stepping-stone path
  for (let i = 0; i < 7; i++) disc(-11 - i * 2.4, 9.8 + i * 1.3, 0.55, M.stone, 0.02);

  // =========================================================================
  // SE — Playground (x 10..30, z 10..30)
  // =========================================================================
  // ball pit
  const pc = [22, 22];
  const ps = 6.4;
  box(pc[0], pc[1] - ps / 2, ps + 0.4, 0.8, 0.4, M.padStripe);
  box(pc[0], pc[1] + ps / 2, ps + 0.4, 0.8, 0.4, M.padStripe);
  box(pc[0] - ps / 2, pc[1], 0.4, 0.8, ps - 0.4, M.padStripe);
  box(pc[0] + ps / 2, pc[1], 0.4, 0.8, ps - 0.4, M.padStripe);
  {
    const ballCols = ['#e63946', '#ffd166', '#118ab2', '#06d6a0', '#f78c6b', '#9b5de5'];
    const n = lowSpec ? 220 : 340;
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.27, 12, 9), new THREE.MeshLambertMaterial({ color: '#ffffff' }), n);
    const r = rng(81);
    const m4 = new THREE.Matrix4();
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const x = pc[0] + (r() - 0.5) * (ps - 1.0);
      const z = pc[1] + (r() - 0.5) * (ps - 1.0);
      const y = 0.27 + r() * 0.5;
      m4.makeTranslation(x, y, z);
      im.setMatrixAt(i, m4);
      im.setColorAt(i, c.set(ballCols[Math.floor(r() * ballCols.length)]));
    }
    im.receiveShadow = true;
    scene.add(im);
    W.pickables.push(im);
  }
  // slide tower
  box(13.5, 26.5, 2.6, 2.2, 2.6, M.slideStripe);
  {
    const ramp = new THREE.Mesh(uvBox(1.2, 0.12, 5, 1), M.diag);
    ramp.position.set(13.5, 1.1, 22.0);
    ramp.rotation.x = -0.46;
    add(ramp);
  }
  // toy blocks
  const blockCols = ['#e63946', '#ffd166', '#118ab2', '#06d6a0', '#9b5de5', '#f78c6b'];
  [[27.5, 12.5, 0], [26.5, 12.5, 0], [27.5, 13.5, 0], [27, 13, 1], [26.5, 13.5, 0], [28.5, 15.5, 0], [12.5, 12.5, 0], [12.5, 12.5, 1]].forEach(([x, z, lvl], i) => {
    box(x, z, 1, 1, 1, col(blockCols[i % blockCols.length]), { y: lvl });
  });
  // sandbox
  box(16, 16.5, 4, 0.35, 4, [M.wood, M.wood, M.sand, M.wood, M.wood, M.wood]);
  // rainbow arch (walk-through)
  {
    const arcCols = ['#e63946', '#f4a261', '#e9c46a', '#2a9d8f', '#457b9d', '#8e5ea2'];
    arcCols.forEach((c, i) => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(2.6 - i * 0.22, 0.11, 8, 36, Math.PI), col(c));
      m.position.set(21.5, 0, 12.6);
      add(m);
    });
  }
  // seesaw
  box(27.5, 20, 0.5, 0.5, 0.5, col('#2b2d42'));
  {
    const plank = new THREE.Mesh(uvBox(0.5, 0.12, 4, 2), M.hazard);
    plank.position.set(27.5, 0.62, 20);
    plank.rotation.x = 0.22;
    add(plank);
  }

  // =========================================================================
  // Centre plaza
  // =========================================================================
  cyl(0, 0, 3, 3.1, 0.6, M.stone, { seg: 32 });
  disc(0, 0, 2.75, M.water, 0.61);
  cyl(0, 0, 0.35, 0.45, 2.0, M.stone);
  cyl(0, 0, 1.1, 0.45, 0.45, M.stone, { y: 1.8, collide: false });
  disc(0, 0, 0.95, M.water, 2.26);
  const bench = (x, z, alongX) => {
    if (alongX) {
      box(x, z, 2.4, 0.48, 0.6, M.wood);
      box(x, z + 0.3 * Math.sign(z), 2.4, 0.55, 0.1, M.wood, { y: 0.48, collide: false });
    } else {
      box(x, z, 0.6, 0.48, 2.4, M.wood);
      box(x + 0.3 * Math.sign(x), z, 0.1, 0.55, 2.4, M.wood, { y: 0.48, collide: false });
    }
  };
  bench(0, 7, true);
  bench(0, -7, true);
  bench(7, 0, false);
  bench(-7, 0, false);
  const lamp = new THREE.MeshLambertMaterial({ color: '#fff2c4', emissive: '#ffd77a', emissiveIntensity: 0.6 });
  for (const [x, z] of [[5.2, 5.2], [-5.2, 5.2], [5.2, -5.2], [-5.2, -5.2]]) {
    cyl(x, z, 0.08, 0.12, 3.4, col('#2f4f3a'), { collide: false });
    sphere(x, 3.55, z, 0.26, lamp, { collide: false });
    collide(x - 0.15, 0, z - 0.15, x + 0.15, 3.4, z + 0.15, false, null);
  }
  // market stalls
  const stall = (x, z, awning, fruits, facing) => {
    const dz = facing;
    box(x, z, 5, 1.0, 1.2, [M.crate, M.crate, M.wood, M.wood, M.crate, M.crate]);
    fruits.forEach((m, i) => box(x - 1.6 + i * 1.6, z, 1.2, 0.25, 0.9, [M.crate, M.crate, m, M.crate, M.crate, M.crate], { y: 1.0, collide: false }));
    for (const sx of [-2.4, 2.4]) for (const sz of [-0.9, 0.9]) cyl(x + sx, z + sz - dz * 0.4, 0.06, 0.06, 2.6, col('#5c4033'), { collide: false });
    box(x, z - dz * 0.4, 5.6, 0.1, 2.8, awning, { y: 2.6, collide: false });
  };
  stall(0, -15.5, M.awningRed, [M.oranges, M.apples, M.limes], 1);
  stall(0, 15.5, M.awningBlue, [M.limes, M.oranges, M.apples], -1);
  // corridor murals
  box(-6.5, -24, 0.6, 3.2, 5, M.rainbow);
  box(6.5, -24, 0.6, 3.2, 5, M.camo);
  box(-6.5, 24, 0.6, 3.2, 5, M.zigzag);
  box(6.5, 24, 0.6, 3.2, 5, M.polka);
  box(-22, -4.5, 6, 3.2, 0.6, M.zigzag);
  box(22, 4.5, 6, 3.2, 0.6, M.camo);
  // west: vending + boxes
  box(-13.5, -2.2, 1.1, 2.2, 0.9, [M.vendRed, M.vendRed, col('#a93226'), col('#a93226'), M.vendRed, M.vendRed]);
  box(-13.5, -0.9, 1.1, 2.2, 0.9, [M.vendBlue, M.vendBlue, col('#1f618d'), col('#1f618d'), M.vendBlue, M.vendBlue]);
  [[-16, 3, 0, 1.1], [-17.1, 3, 0, 1.0], [-16.5, 3.1, 1.1, 0.9], [-19, 6.5, 0, 1.2], [-25, 3, 0, 1.0], [-26, 3.4, 0, 0.8]].forEach(([x, z, y, s]) => box(x, z, s, s, s, M.cardboard, { y }));
  // east: construction yard
  [[14, -3, 3, 1], [17.5, -3, 3, 1]].forEach(([x, z, w, h]) => box(x, z, w, h, 0.35, M.hazard));
  const barrelCols = ['#f77f00', '#277da1', '#f77f00', '#d62828'];
  [[24, -6], [25.1, -6.3], [24.5, -5], [12.8, 6.5]].forEach(([x, z], i) => cyl(x, z, 0.5, 0.5, 1.2, col(barrelCols[i])));
  box(26.5, 3, 3, 1.6, 1.8, col('#2d6a4f'));
  [[19, 8.5, 0], [20.2, 8.5, 0], [19.6, 8.5, 1]].forEach(([x, z, y]) => box(x, z, 1.1, 1, 1.1, M.crate, { y }));
  box(-4, -9.6, 1.6, 0.9, 1.0, M.crate);
  box(4.2, 9.5, 1.1, 1.1, 1.1, M.crate);

  // ---- spawn points ----
  W.hiderSpawns = [
    [-28.5, -21], [-20, -14.2], [-11.5, -25], [12, -28.6], [28.5, -21], [19.8, -14],
    [-28.6, 27.5], [-12, 22.5], [-19.5, 23.5], [28.5, 28.5], [11.5, 28.6], [18, 12.5],
    [-3, -27.5], [3, 27.5], [-27.5, -7.5], [27.5, 7.5],
  ];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    W.seekerSpawns.push([Math.cos(a) * 4.2, Math.sin(a) * 4.2, a]);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    W.lobbySpawns.push([Math.cos(a) * 8.2, Math.sin(a) * 8.2]);
  }

  // ---- queries ----
  W.overlaps = (x, y, z, hw, h) => {
    for (const c of W.colliders) {
      if (x + hw > c.minX && x - hw < c.maxX && z + hw > c.minZ && z - hw < c.maxZ && y + h > c.minY && y < c.maxY) return c;
    }
    return null;
  };
  W.findFree = (x, z, hw = 0.45, h = 1.7) => {
    if (!W.overlaps(x, 0, z, hw, h)) return [x, 0, z];
    for (let r = 0.5; r < 6; r += 0.5) {
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const nx = x + Math.cos(a) * r;
        const nz = z + Math.sin(a) * r;
        if (Math.abs(nx) < W.bounds && Math.abs(nz) < W.bounds && !W.overlaps(nx, 0, nz, hw, h)) return [nx, 0, nz];
      }
    }
    return [x, 0, z];
  };

  return W;
}

// Colour under a raycast hit, as "#rrggbb".
const _c = new THREE.Color();
export function sampleHit(hit) {
  const obj = hit.object;
  if (obj.isInstancedMesh && hit.instanceId != null && obj.instanceColor) {
    obj.getColorAt(hit.instanceId, _c);
    return `#${_c.getHexString()}`;
  }
  if (obj.userData.avatar && hit.uv) return obj.userData.avatar.sampleUV(hit.uv.x, hit.uv.y);
  let mat = obj.material;
  if (Array.isArray(mat)) mat = mat[hit.face ? hit.face.materialIndex : 0];
  if (!mat) return null;
  if (mat.map && mat.map.userData.pixels && hit.uv) {
    const rgb = sampleTexture(mat.map, hit.uv.x, hit.uv.y);
    if (rgb) return `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  }
  return mat.color ? `#${mat.color.getHexString()}` : null;
}
