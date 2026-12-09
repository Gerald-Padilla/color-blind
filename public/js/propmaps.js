// Prop Blind maps: real-life places at real-life size, full of everyday things
// (see things.js) that hiders can turn into. The fixed furniture stays put; the
// loose things (boxes, mugs, toys, buckets…) are shuffled every round from K.seed.
import { rng } from './textures.js';
import * as P from './props.js';
import { THINGS, thingKey, turnedBox } from './things.js';

const H = 2.7; // wall height
const DOOR = 2.1; // doorway height
const TAU = Math.PI * 2;

// ----------------------------------------------------------------------------
// Shared scenery
// ----------------------------------------------------------------------------
function outdoors(K, ground = '#7fb069', seed = 5) {
  const { THREE } = K;
  const g = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), new THREE.MeshLambertMaterial({ color: ground }));
  g.rotation.x = -Math.PI / 2;
  g.position.y = -0.03;
  g.receiveShadow = true;
  K.root.add(g);
  const far = rng(seed);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU + far() * 0.2;
    const d = 48 + far() * 36;
    const h = 7 + far() * 10;
    const m = new THREE.Mesh(new THREE.ConeGeometry(2.5 + far() * 3, h, 7), new THREE.MeshLambertMaterial({ color: far() > 0.5 ? '#3f7d4e' : '#4f8f5a' }));
    m.position.set(Math.cos(a) * d, h / 2 - 0.5, Math.sin(a) * d);
    K.root.add(m);
  }
}

const walls = (K) => ({
  // Wall along x = const from z0 to z1 (pos faces +x, neg faces -x); doors = [[centre, width], ...]
  x: (x, z0, z1, pos, neg, doors = [], t = 0.15, h = H, dh = DOOR) => K.wallX(x, z0, z1, 0, h, pos, neg, doors, t, dh),
  // Wall along z = const from x0 to x1 (pos faces +z, neg faces -z)
  z: (z, x0, x1, pos, neg, doors = [], t = 0.15, h = H, dh = DOOR) => K.wallZ(z, x0, x1, 0, h, pos, neg, doors, t, dh),
});

// A window drawn on both faces of a wall. axis 'z': wall at z = at; along = x centre.
function windowOn(K, axis, at, along, { y = 1.5, w = 1.2, h = 1.0, t = 0.15 } = {}) {
  const glass = K.col('#bcdcec');
  const frame = K.col('#f7f5f0');
  for (const s of [-1, 1]) {
    const off = s * (t / 2 + 0.004);
    const facing = axis === 'z' ? (s > 0 ? '+z' : '-z') : (s > 0 ? '+x' : '-x');
    const [x, z] = axis === 'z' ? [along, at + off] : [at + off, along];
    const [x2, z2] = axis === 'z' ? [along, at + off * 1.6] : [at + off * 1.6, along];
    K.panel(x, y, z, w + 0.14, h + 0.14, frame, facing);
    K.panel(x2, y, z2, w, h, glass, facing);
  }
}

// Counter or cabinet run over a rectangle, with a top that things can be put on.
function counter(K, x0, z0, x1, z1, { h = 0.92, body = '#f1ece2', top = '#5b5f66', topMat = null } = {}) {
  const w = x1 - x0;
  const d = z1 - z0;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  K.box(cx, cz, w, h - 0.04, d, K.col(body), { collide: false });
  K.box(cx, cz, w + 0.03, 0.04, d + 0.03, topMat || K.col(top), { y: h - 0.04, collide: false });
  K.collide(x0, 0, z0, x1, h, z1);
  K.surface(x0 + 0.06, z0 + 0.06, x1 - 0.06, z1 - 0.06, h);
}

// Table: only the top blocks, so small things (and small hiders) fit underneath.
function table(K, x, z, w, d, h, top, leg, { round = false } = {}) {
  if (round) {
    K.cyl(x, z, w / 2, w / 2, 0.04, top, { y: h - 0.04, collide: false, seg: 28 });
    K.cyl(x, z, 0.05, 0.05, h - 0.04, leg, { collide: false });
    K.cyl(x, z, 0.28, 0.3, 0.03, leg, { collide: false });
  } else {
    K.box(x, z, w, 0.04, d, top, { y: h - 0.04, collide: false });
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) K.box(x + sx * (w / 2 - 0.06), z + sz * (d / 2 - 0.06), 0.05, h - 0.04, 0.05, leg, { collide: false });
  }
  K.collide(x - w / 2, h - 0.05, z - d / 2, x + w / 2, h, z + d / 2);
  K.surface(x - w / 2 + 0.06, z - d / 2 + 0.06, x + w / 2 - 0.06, z + d / 2 - 0.06, h);
}

// Metal or wooden shelving (axis-aligned). Each shelf is a surface for small things.
function shelving(K, x, z, w, d, h, levels, mat, alongZ = false) {
  const [sx, sz] = alongZ ? [d, w] : [w, d];
  for (const [ex, ez] of alongZ ? [[0, -w / 2 + 0.03], [0, w / 2 - 0.03]] : [[-w / 2 + 0.03, 0], [w / 2 - 0.03, 0]]) {
    K.box(x + ex, z + ez, alongZ ? d : 0.05, h, alongZ ? 0.05 : d, mat, { collide: false });
  }
  for (let i = 0; i < levels; i++) {
    const y = 0.1 + (i * (h - 0.15)) / (levels - 1);
    K.box(x, z, sx, 0.03, sz, mat, { y, collide: false, cast: false });
    K.collide(x - sx / 2, y, z - sz / 2, x + sx / 2, y + 0.03, z + sz / 2);
    K.surface(x - sx / 2 + 0.05, z - sz / 2 + 0.05, x + sx / 2 - 0.05, z + sz / 2 - 0.05, y + 0.03);
  }
}

// Bed with a headboard at the `head` side ('+z', '-z', '+x', '-x').
function bed(K, x, z, w, l, head, sheet, blanket) {
  const alongZ = head === '+z' || head === '-z';
  const [sx, sz] = alongZ ? [w, l] : [l, w];
  const dir = head[0] === '+' ? 1 : -1;
  const wood = K.M.woodDark;
  K.box(x, z, sx, 0.32, sz, wood, { collide: false });
  K.box(x, z, sx - 0.06, 0.22, sz - 0.06, sheet, { y: 0.32, collide: false });
  // blanket over the foot two thirds
  const bl = l * 0.66;
  const [bx, bz] = alongZ ? [x, z - dir * (l / 2 - bl / 2)] : [x - dir * (l / 2 - bl / 2), z];
  K.box(bx, bz, alongZ ? sx : bl, 0.05, alongZ ? bl : sz, blanket, { y: 0.54, collide: false });
  K.collide(x - sx / 2, 0, z - sz / 2, x + sx / 2, 0.58, z + sz / 2);
  const [hx, hz] = alongZ ? [x, z + dir * (l / 2 + 0.04)] : [x + dir * (l / 2 + 0.04), z];
  K.box(hx, hz, alongZ ? sx + 0.08 : 0.08, 1.05, alongZ ? 0.08 : sz + 0.08, wood);
}

function car(K, x, z, alongX, color) {
  const body = K.col(color);
  const glass = K.col('#2f3e4d');
  const [L, Wd] = [4.3, 1.8];
  const [sx, sz] = alongX ? [L, Wd] : [Wd, L];
  K.box(x, z, sx, 0.75, sz, body, { y: 0.3, collide: false });
  K.box(x, z, alongX ? 2.3 : Wd - 0.15, 0.55, alongX ? Wd - 0.15 : 2.3, glass, { y: 1.05, collide: false });
  K.box(x, z, alongX ? 2.1 : Wd - 0.2, 0.05, alongX ? Wd - 0.2 : 2.1, body, { y: 1.6, collide: false });
  const tyre = K.col('#1b1b1e');
  for (const a of [-1.35, 1.35]) for (const b of [-0.82, 0.82]) {
    const [wx, wz] = alongX ? [x + a, z + b] : [x + b, z + a];
    K.at(wx, wz).mesh(new K.THREE.CylinderGeometry(0.33, 0.33, 0.24, 16), tyre, 0, 0.33, 0, alongX ? { rx: Math.PI / 2 } : { rz: Math.PI / 2 });
  }
  K.collide(x - sx / 2, 0, z - sz / 2, x + sx / 2, 1.05, z + sz / 2);
  const [cx, cz] = alongX ? [1.15, Wd / 2 - 0.08] : [Wd / 2 - 0.08, 1.15];
  K.collide(x - cx, 1.05, z - cz, x + cx, 1.65, z + cz);
}

function tree(K, x, z, s = 1) {
  K.cyl(x, z, 0.14 * s, 0.2 * s, 2.2 * s, K.M.bark);
  K.sphere(x, 2.9 * s, z, 1.25 * s, K.M.foliage, { collide: true });
  K.sphere(x + 0.5 * s, 2.4 * s, z + 0.3 * s, 0.8 * s, K.M.foliage);
}

// Picket fence along an axis-aligned line, blocking players.
function fence(K, x0, z0, x1, z1, color = '#f4f1ea', h = 1.1) {
  const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
  const len = alongX ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const c = K.col(color);
  for (const y of [0.25, 0.8]) K.box(cx, cz, alongX ? len : 0.04, 0.08, alongX ? 0.04 : len, c, { y, collide: false, cast: false });
  const n = Math.round(len / 0.16);
  for (let i = 0; i <= n; i += 1) {
    const t = i / n - 0.5;
    K.box(alongX ? cx + t * len : cx, alongX ? cz : cz + t * len, 0.09, h, 0.02, c, { collide: false, cast: false, rot: alongX ? 0 : 1 });
  }
  K.collide(cx - (alongX ? len / 2 : 0.08), 0, cz - (alongX ? 0.08 : len / 2), cx + (alongX ? len / 2 : 0.08), h + 0.6, cz + (alongX ? 0.08 : len / 2));
}

function lightPole(K, x, z) {
  K.cyl(x, z, 0.07, 0.09, 5.5, K.col('#4a4e55'), { seg: 10 });
  K.box(x, z, 0.5, 0.15, 0.3, K.col('#4a4e55'), { y: 5.5, collide: false });
  K.box(x, z, 0.4, 0.03, 0.22, K.col('#fff6d5'), { y: 5.48, collide: false, cast: false });
}

// ----------------------------------------------------------------------------
// Random loose things, different every round
// ----------------------------------------------------------------------------
function spawnsOf(W) {
  return [...W.hiderSpawns, ...W.seekerSpawns, ...W.lobbySpawns].map(([x, z, y = 0]) => [x, z, y]);
}

// Drop `count` random things from `kinds` on the floor inside rects [[x0, z0, x1, z1], ...],
// away from walls, furniture, doorways (clear: [[x, z, r], ...]) and spawn points.
function scatterFloor(K, r, rects, kinds, count, clear = [], o = {}) {
  const W = K.W;
  const spawns = spawnsOf(W);
  let placed = 0;
  for (let t = 0; t < count * 60 && placed < count; t++) {
    const [x0, z0, x1, z1] = rects[Math.floor(r() * rects.length)];
    const kind = kinds[Math.floor(r() * kinds.length)];
    const def = THINGS[kind];
    const ry = o.square ? Math.floor(r() * 4) * (Math.PI / 2) + (r() - 0.5) * 0.3 : r() * TAU;
    const [bx0, bz0, bx1, bz1] = turnedBox(-def.size[0] / 2, -def.size[1] / 2, def.size[0] / 2, def.size[1] / 2, ry);
    const hx = Math.max(-bx0, bx1);
    const hz = Math.max(-bz0, bz1);
    if (x1 - x0 < hx * 2 + 0.1 || z1 - z0 < hz * 2 + 0.1) continue;
    const x = x0 + hx + 0.05 + r() * (x1 - x0 - hx * 2 - 0.1);
    const z = z0 + hz + 0.05 + r() * (z1 - z0 - hz * 2 - 0.1);
    const hw = Math.max(hx, hz);
    if (W.overlaps(x, 0.02, z, hw + 0.08, def.size[2])) continue;
    if (spawns.some(([sx, sz, sy]) => sy < 1 && Math.hypot(sx - x, sz - z) < hw + 0.9)) continue;
    if (clear.some(([cx, cz, cr]) => Math.hypot(cx - x, cz - z) < cr + hw)) continue;
    K.thing(thingKey(kind, Math.floor(r() * 12)), x, z, ry);
    placed++;
  }
  return placed;
}

// Put small things on table, counter, desk and shelf tops.
function scatterTops(K, r, kinds, count, area = null) {
  const W = K.W;
  const tops = area ? W.surfaces.filter((s) => s.minX >= area[0] && s.maxX <= area[2] && s.minZ >= area[1] && s.maxZ <= area[3]) : W.surfaces;
  if (!tops.length) return 0;
  let placed = 0;
  for (let t = 0; t < count * 40 && placed < count; t++) {
    const s = tops[Math.floor(r() * tops.length)];
    const kind = kinds[Math.floor(r() * kinds.length)];
    const def = THINGS[kind];
    const ry = r() * TAU;
    const [bx0, bz0, bx1, bz1] = turnedBox(-def.size[0] / 2, -def.size[1] / 2, def.size[0] / 2, def.size[1] / 2, ry);
    const hx = Math.max(-bx0, bx1);
    const hz = Math.max(-bz0, bz1);
    if (s.maxX - s.minX < hx * 2 || s.maxZ - s.minZ < hz * 2) continue;
    const x = s.minX + hx + r() * (s.maxX - s.minX - hx * 2);
    const z = s.minZ + hz + r() * (s.maxZ - s.minZ - hz * 2);
    if (W.overlaps(x, s.y + 0.01, z, Math.max(hx, hz) + 0.03, def.size[2])) continue;
    K.thing(thingKey(kind, Math.floor(r() * 12)), x, z, ry, { y: s.y });
    placed++;
  }
  return placed;
}

function ring(n, rad, cx = 0, cz = 0, y = 0, offset = 0) {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU + offset;
    return [cx + Math.cos(a) * rad, cz + Math.sin(a) * rad, y, a];
  });
}

const roundRng = (K, salt) => rng((((K.seed >>> 0) % 2147483647) + salt) || 1);

// =============================================================================
// FAMILY HOUSE — kitchen, living room, two bedrooms, bathroom, laundry, garage and yards
// =============================================================================
function house(K) {
  const { M, box, plane, col, thing } = K;
  const W = K.W;
  const w = walls(K);
  W.bounds = 15;
  W.boundsZ = 11;
  K.sky({ bg: '#bfe3f7', fog: [45, 130], hemiSky: 0xffffff, hemiGround: 0xb5ab98, hemiI: 2.1, sunI: 1.6, sunPos: [10, 30, 14], range: 20 });
  outdoors(K, '#79a85a', 31);

  // ---- ground and floors ----
  plane(0, 0, 30, 22, M.grass, 0);
  plane(11, 6.5, 5, 9, M.concrete, 0.01);
  plane(6.2, 8.5, 1.3, 5, M.concrete, 0.012);
  plane(6, -9.5, 6, 3, M.concrete, 0.01);
  plane(-7, -3.5, 10, 9, M.tileGrey, 0.015);
  plane(3, -3.5, 10, 9, M.oak, 0.015);
  plane(-2, 1.8, 20, 1.6, M.oak, 0.016);
  plane(-8.5, 4.3, 7, 3.4, M.carpetBeige, 0.015);
  plane(-3.25, 4.3, 3.5, 3.4, M.tileBath, 0.015);
  plane(1.5, 4.3, 6, 3.4, M.carpetBlue, 0.015);
  plane(6.25, 4.3, 3.5, 3.4, M.tileWhite, 0.015);
  plane(11, -3, 6, 10, M.concrete, 0.015);
  plane(2, -4, 3.4, 2.4, M.rug, 0.02);

  // ---- walls ----
  const ext = M.siding;
  const kit = M.plasterWarm;
  const liv = M.plasterSage;
  const hall = M.plasterWhite;
  const bedA = M.plasterPeach;
  const kids = M.plasterSky;
  const bath = M.tileBath;
  const laun = M.plasterGrey;
  const gar = M.brickGrey;
  w.z(-8, -12, -2, kit, ext, [[-7, 1.0]], 0.2);
  w.z(-8, -2, 8, liv, ext, [[6.2, 1.8]], 0.2);
  w.z(-8, 8, 14, gar, ext, [], 0.2);
  w.z(6, -12, -5, ext, bedA, [], 0.2);
  w.z(6, -5, -1.5, ext, bath, [], 0.2);
  w.z(6, -1.5, 4.5, ext, kids, [], 0.2);
  w.z(6, 4.5, 8, ext, laun, [[6.2, 1.0]], 0.2);
  w.x(-12, -8, 1, kit, ext, [], 0.2);
  w.x(-12, 1, 2.6, hall, ext, [], 0.2);
  w.x(-12, 2.6, 6, bedA, ext, [], 0.2);
  w.x(8, -8, 2, gar, liv, [[-3, 1.0]], 0.2);
  w.x(8, 2, 6, ext, laun, [], 0.2);
  w.x(14, -8, 2, ext, gar, [], 0.2);
  w.z(2, 8, 14, ext, gar, [[11, 4.2]], 0.2, H, 2.4);
  w.x(-2, -8, 1, liv, kit, [[-2.5, 1.2]]);
  w.z(1, -12, -2, hall, kit, [[-6, 1.0]]);
  w.z(2.6, -12, -5, bedA, hall, [[-7, 0.9]]);
  w.z(2.6, -5, -1.5, bath, hall, [[-3.3, 0.8]]);
  w.z(2.6, -1.5, 4.5, kids, hall, [[0.2, 0.9]]);
  w.z(2.6, 4.5, 8, laun, hall, [[6.2, 1.4]]);
  w.x(-5, 2.6, 6, bath, bedA);
  w.x(-1.5, 2.6, 6, kids, bath);
  w.x(4.5, 2.6, 6, laun, kids);
  // windows
  for (const x of [-10.2, -4.6]) windowOn(K, 'z', -8, x, { y: 1.75, w: 1.1, h: 0.8, t: 0.2 });
  for (const x of [0.2, 3.6]) windowOn(K, 'z', -8, x, { t: 0.2 });
  for (const x of [-10.6, -6.4]) windowOn(K, 'z', 6, x, { t: 0.2 });
  windowOn(K, 'z', 6, -3.2, { y: 1.8, w: 0.7, h: 0.6, t: 0.2 });
  windowOn(K, 'z', 6, 1.5, { w: 1.6, t: 0.2 });
  windowOn(K, 'x', -12, -1.5, { t: 0.2 });
  windowOn(K, 'x', -12, 4.3, { t: 0.2 });
  windowOn(K, 'x', 14, -4, { w: 1.6, t: 0.2 });

  // ---- kitchen + dining ----
  counter(K, -11.9, -7.9, -9.88, -7.28);
  counter(K, -9.12, -7.9, -7.55, -7.28);
  counter(K, -6.45, -7.9, -3.0, -7.28);
  counter(K, -11.9, -7.28, -11.28, -3.4);
  thing('stove', -9.5, -7.57, 0, { target: true });
  thing('fridge', -2.5, -7.53, 0);
  box(-5, -7.6, 0.62, 0.012, 0.42, M.steel, { y: 0.92, collide: false, cast: false });
  for (const [x0, x1] of [[-11.9, -10.9], [-9.5, -7.7], [-6.3, -5.3], [-3.9, -3.0]]) box((x0 + x1) / 2, -7.73, x1 - x0, 0.72, 0.34, col('#f1ece2'), { y: 1.55 });
  box(-11.73, -5.3, 0.34, 0.72, 3.4, col('#f1ece2'), { y: 1.55 });
  thing('microwave', -11.55, -4.2, Math.PI / 2, { y: 0.92 });
  table(K, -6.5, -3, 1.8, 0.95, 0.76, M.woodLight, M.woodDark);
  for (const x of [-7.1, -5.9]) {
    thing('chair.1', x, -3.82, 0);
    thing('chair.1', x, -2.18, Math.PI);
  }
  thing('chair.1', -7.75, -3, Math.PI / 2);
  thing('chair.1', -5.25, -3, -Math.PI / 2);
  thing('kitchenBin', -3.0, -6.8, 0);
  P.painting(K, -11.9, 1.6, -1.2, 0.8, 0.6, '+x', 201);

  // ---- living room ----
  thing('tvStand', 2, -7.65, 0);
  thing('tv', 2, -7.7, 0, { y: 0.5 });
  thing('sofa.0', 2, -1.4, Math.PI);
  thing('coffeeTable.0', 2, -4, 0);
  thing('armchair.1', -0.6, -4.1, Math.PI / 2);
  thing('armchair.1', 4.6, -4.1, -Math.PI / 2);
  thing('sideTable.0', 0.5, -1.2, Math.PI);
  thing('sideTable.0', 3.5, -1.2, Math.PI);
  thing('tableLamp.1', 0.5, -1.2, 0.4, { y: 0.56 });
  thing('tableLamp.1', 3.5, -1.2, -0.3, { y: 0.56 });
  thing('bookcase.0', -1.74, -6.3, Math.PI / 2);
  thing('bookcase.0', -1.74, -5.35, Math.PI / 2);
  thing('floorLamp.0', -1.45, -7.4, 0);
  thing('floorLamp.0', 7.5, -1.0, 0);
  thing('pottedPlant.0', 7.4, -7.4, 0);
  thing('pottedPlant.2', -1.45, 0.4, 1);
  P.painting(K, 7.9, 1.6, -4.5, 1.2, 0.8, '-x', 202);
  P.painting(K, -1.9, 1.7, -0.9, 0.6, 0.8, '+x', 203);

  // ---- hall ----
  thing('pottedPlant.1', -11.5, 1.8, 0);
  thing('coatRack', 7.55, 2.15, 0);

  // ---- main bedroom ----
  bed(K, -8.5, 4.85, 1.6, 2.0, '+z', M.sheetWhite, col('#6d597a'));
  thing('pillow.1', -8.95, 5.45, 0.1, { y: 0.54 });
  thing('pillow.1', -8.05, 5.45, -0.1, { y: 0.54 });
  thing('sideTable.1', -9.65, 5.6, Math.PI);
  thing('sideTable.1', -7.35, 5.6, Math.PI);
  thing('tableLamp.0', -9.65, 5.6, 0, { y: 0.56 });
  thing('tableLamp.0', -7.35, 5.6, 0, { y: 0.56 });
  thing('dresser.1', -11.65, 3.8, Math.PI / 2);
  thing('floorLamp.2', -5.45, 5.55, 0);
  thing('chair.3', -5.7, 4.6, -2.4);
  P.painting(K, -8.5, 1.85, 5.9, 1.0, 0.5, '-z', 204);

  // ---- bathroom ----
  box(-3.9, 5.48, 1.9, 0.58, 0.76, col('#f7f7f5'));
  box(-3.9, 5.48, 1.7, 0.02, 0.56, col('#bfe0ea'), { y: 0.56, collide: false, cast: false });
  thing('toilet', -2.2, 5.5, Math.PI);
  counter(K, -2.2, 3.0, -1.58, 4.1, { h: 0.86, body: '#ffffff', top: '#e9e4da' });
  K.panel(-1.58, 1.55, 3.55, 0.6, 0.8, col('#d6ecf3'), '-x');

  // ---- kids' room ----
  bed(K, 3.42, 5.38, 1.0, 1.95, '+x', M.sheetPink, col('#ffb703'));
  thing('pillow.2', 4.05, 5.38, 1.5, { y: 0.54 });
  thing('desk.1', -0.2, 5.55, Math.PI);
  thing('chair.3', -0.2, 4.95, 0);
  thing('bookcase.1', -1.25, 3.55, Math.PI / 2);
  thing('teddy.0', 2.85, 5.45, 0.3, { y: 0.58 });

  // ---- laundry + front door ----
  thing('washer', 7.6, 3.35, -Math.PI / 2);
  thing('washer', 7.6, 4.0, -Math.PI / 2);
  thing('laundryBasket.0', 7.5, 4.85, -1.4);
  counter(K, 4.65, 3.0, 5.3, 4.4, { h: 0.9, body: '#e9e4da', top: '#b9bec3' });

  // ---- garage ----
  car(K, 10.7, -3.4, false, '#2a6f97');
  shelving(K, 10.8, -7.62, 3.6, 0.5, 1.9, 4, M.metal);
  counter(K, 13.25, -7.8, 13.9, -4.6, { h: 0.9, body: '#8a5f38', top: '#6e4c2d' });
  thing('toolbox.0', 13.55, -5.6, 1.4, { y: 0.9 });
  thing('wheelieBin.0', 13.45, 1.35, Math.PI);
  thing('wheelieBin.1', 12.7, 1.35, Math.PI);
  thing('bicycle', 8.5, -0.4, 0);
  thing('tire', 13.6, -2.4, Math.PI / 2);
  thing('tire', 13.6, -1.7, Math.PI / 2);

  // ---- yards ----
  fence(K, -15, -11, 15, -11);
  fence(K, -15, 11, 8.3, 11);
  fence(K, -15, -11, -15, 11);
  fence(K, 15, -11, 15, 11);
  for (const [x, z, s] of [[-10, 9.2, 1.1], [-1, 10.2, 0.9], [-13.3, -9.6, 1.0], [12.8, -9.6, 1.2], [-13.6, 3.5, 0.8]]) tree(K, x, z, s);
  thing('bench', 6.2, -10.35, 0);
  thing('chair.2', 4.6, -9.2, 0.5);
  thing('chair.2', 7.8, -9.2, -0.4);
  thing('barrel.0', -11.5, -8.6, 0);
  thing('propane', 8.6, -8.55, 0);
  thing('hydrant.0', 14.2, 10.2, -0.6);

  // ---- spawns ----
  W.hiderSpawns = [[-9, -5.5], [-4.2, -5.6], [0.4, -6.6], [5.6, -6.6], [6.4, -0.2], [-9.5, 1.8], [2.6, 1.8], [-6.2, 3.4], [-11.1, 3.1], [-3.6, 3.4], [-0.6, 4.4], [1.8, 3.3], [5.6, 3.4], [9.1, -7.0], [12.9, -1.2], [-6, -9.6]];
  W.seekerSpawns = ring(8, 1.2, 1.5, 8.8);
  W.lobbySpawns = ring(10, 2.0, -5, 8.6, 0, 0.3);

  // ---- loose things, shuffled every round ----
  const r = roundRng(K, 4111);
  const doors = [[-7, -8, 1.2], [6.2, -8, 1.5], [-2, -2.5, 1.2], [-6, 1, 1.1], [-7, 2.6, 1.0], [-3.3, 2.6, 0.9], [0.2, 2.6, 1.0], [6.2, 2.6, 1.2], [6.2, 6, 1.1], [8, -3, 1.1], [11, 2, 2.6]];
  // keep the hall walkable
  doors.push(...[-10, -6, -2, 2, 6].map((x) => [x, 1.8, 0.75]));
  scatterFloor(K, r, [[-11.2, -6.9, -3.2, -0.2]], ['kitchenBin', 'bucket', 'mop', 'cardboardBox', 'stool', 'ball', 'paperBin'], 6, doors);
  scatterFloor(K, r, [[-1.2, -7.2, 7.4, 0.6]], ['pouf', 'floorLamp', 'pottedPlant', 'smallPlant', 'pillow', 'ball', 'books', 'guitar', 'laundryBasket', 'floorFan', 'teddy', 'vacuum', 'paperBin'], 9, doors);
  scatterFloor(K, r, [[-11.6, 3.0, -5.4, 5.6]], ['laundryBasket', 'pillow', 'books', 'pouf', 'floorFan', 'smallPlant', 'cardboardBox', 'guitar'], 4, doors);
  scatterFloor(K, r, [[-4.8, 3.0, -2.3, 4.9]], ['bucket', 'paperBin', 'laundryBasket', 'mop', 'wetSign'], 2, doors);
  scatterFloor(K, r, [[-1.2, 2.9, 4.3, 4.7]], ['teddy', 'ball', 'pouf', 'cardboardBox', 'bigBox', 'books', 'pillow', 'laundryBasket', 'guitar'], 6, doors);
  scatterFloor(K, r, [[4.7, 4.5, 7.2, 5.7]], ['bucket', 'mop', 'laundryBasket', 'kitchenBin', 'vacuum', 'extinguisher'], 2, doors);
  scatterFloor(K, r, [[8.3, -7.1, 13.7, 1.5]], ['tire', 'toolbox', 'paintCan', 'bigBox', 'cardboardBox', 'crate', 'barrel', 'propane', 'bucket', 'trafficCone', 'milkCrate', 'extinguisher'], 11, doors);
  scatterFloor(K, r, [[-14.4, -10.5, 14.4, -8.6], [-14.5, 6.6, 7.9, 10.5], [14.1, -7.5, 14.6, 10]], ['ball', 'bucket', 'wheelieBin', 'trashCan', 'trafficCone', 'chair', 'pottedPlant', 'crate', 'barrel', 'teddy', 'tire', 'milkCrate'], 12, doors);
  scatterTops(K, r, ['mug', 'kettle', 'toaster', 'coffeeMachine', 'books', 'smallPlant', 'sauceBottle'], 9, [-12, -8, -2, 1]);
  scatterTops(K, r, ['mug', 'books', 'smallPlant', 'tableLamp', 'teddy', 'paintCan', 'toolbox', 'ball'], 10);
}

// =============================================================================
// OFFICE — open-plan desks, meeting room, manager's office, break room, copy room, reception
// =============================================================================
function office(K) {
  const { M, box, plane, col, thing } = K;
  const W = K.W;
  const w = walls(K);
  W.bounds = 15;
  W.boundsZ = 10;
  K.sky({ bg: '#cfe0ea', fog: [45, 130], hemiSky: 0xffffff, hemiGround: 0xa9aeb4, hemiI: 2.2, sunI: 1.4, sunPos: [-8, 30, 12], range: 20 });
  outdoors(K, '#8aa37a', 47);
  plane(0, 0, 40, 30, M.concrete, -0.01);

  // floors
  plane(-5.5, 3.5, 19, 13, M.carpetOffice, 0.012);
  plane(9.5, 3.5, 11, 13, M.marble, 0.012);
  plane(-10.5, -6.5, 9, 7, M.carpetBlue, 0.012);
  plane(-3, -6.5, 6, 7, M.carpetBeige, 0.012);
  plane(4, -6.5, 8, 7, M.tileGrey, 0.012);
  plane(11.5, -6.5, 7, 7, M.tileWhite, 0.012);

  // outer walls (glass-fronted at the north, solid elsewhere)
  const ext = M.brickGrey;
  const wall = M.plasterWhite;
  w.z(10, -15, 15, ext, wall, [], 0.3, 3.2);
  w.z(-10, -15, 15, wall, ext, [], 0.3, 3.2);
  w.x(-15, -10, 10, wall, ext, [], 0.3, 3.2);
  w.x(15, -10, 10, ext, wall, [], 0.3, 3.2);
  for (const x of [-12.5, -8.5, -4.5, -0.5, 3.5, 7.5, 11.5]) windowOn(K, 'z', 10, x, { y: 1.65, w: 2.6, h: 1.6, t: 0.3 });
  for (const z of [-7, -2, 3, 8]) windowOn(K, 'x', -15, z, { y: 1.65, w: 2.2, h: 1.5, t: 0.3 });
  // back rooms
  w.z(-3, -15, -6, M.plasterGrey, M.plasterNavy, [[-8.2, 1.2]]);
  w.z(-3, -6, 0, M.plasterGrey, M.plasterWarm, [[-1.6, 1.0]]);
  w.z(-3, 0, 8, M.plasterGrey, M.plasterSage, [[4, 1.6]]);
  w.z(-3, 8, 15, M.plasterGrey, wall, [[10.2, 1.1]]);
  w.x(-6, -10, -3, M.plasterWarm, M.plasterNavy);
  w.x(0, -10, -3, M.plasterSage, M.plasterWarm);
  w.x(8, -10, -3, wall, M.plasterSage);
  // reception partition with a wide opening
  w.x(4, -3, 10, M.plasterTeal, M.plasterGrey, [[0.2, 3.0], [7.2, 1.4]]);

  // ---- open plan: four desk pods ----
  const pod = (cx, cz) => {
    for (const dx of [-0.72, 0.72]) {
      thing('desk.0', cx + dx, cz - 0.36, Math.PI);
      thing('desk.0', cx + dx, cz + 0.36, 0);
      thing('monitor', cx + dx, cz - 0.24, Math.PI, { y: 0.75 });
      thing('monitor', cx + dx, cz + 0.24, 0, { y: 0.75 });
    }
    box(cx, cz, 2.88, 0.36, 0.03, col('#7a8a99'), { y: 0.75, collide: false });
    K.collide(cx - 1.44, 0.75, cz - 0.02, cx + 1.44, 1.11, cz + 0.02);
  };
  const pods = [[-11, 0.7], [-5.4, 0.7], [-11, 6.6], [-5.4, 6.6], [0.4, 6.6]];
  for (const [cx, cz] of pods) pod(cx, cz);
  const r0 = rng(77);
  for (const [cx, cz] of pods) {
    for (const dx of [-0.72, 0.72]) {
      thing(thingKey('officeChair', Math.floor(r0() * 3)), cx + dx + (r0() - 0.5) * 0.2, cz - 1.05, (r0() - 0.5) * 0.6);
      thing(thingKey('officeChair', Math.floor(r0() * 3)), cx + dx + (r0() - 0.5) * 0.2, cz + 1.05, Math.PI + (r0() - 0.5) * 0.6);
    }
  }
  for (const z of [-2.2, -1.65, -1.1]) thing('filingCabinet.0', -14.53, z, Math.PI / 2);
  thing('waterCooler', -14.6, 9.55, Math.PI / 2);
  thing('copier', 2.4, 9.5, Math.PI);
  counter(K, 0.0, 9.55, 1.6, 9.85, { h: 0.75, body: '#c9ccd0', top: '#9aa0a6' });
  thing('printer', 0.8, 9.62, Math.PI, { y: 0.75 });
  thing('whiteboard', -14.65, 3.7, Math.PI / 2);
  thing('pottedPlant.2', 3.5, -2.5, 0);
  thing('pottedPlant.0', -14.5, -2.6, 0);
  thing('pottedPlant.1', -8.6, 9.55, 0);

  // ---- meeting room ----
  table(K, -10.5, -6.5, 4.0, 1.4, 0.76, M.woodDark, col('#2b2d33'));
  for (const x of [-12, -11, -10, -9]) {
    thing('officeChair.0', x, -7.6, 0);
    thing('officeChair.0', x, -5.4, Math.PI);
  }
  thing('officeChair.0', -12.95, -6.5, Math.PI / 2);
  thing('whiteboard', -14.6, -6.5, Math.PI / 2);
  thing('tv', -10.5, -9.75, 0, { y: 1.1, collide: false });
  box(-10.5, -9.8, 1.0, 0.05, 0.1, col('#222'), { y: 1.05, collide: false });
  thing('pottedPlant.1', -6.5, -9.5, 0);

  // ---- manager's office ----
  thing('desk.1', -3, -7.4, Math.PI);
  thing('officeChair.2', -3, -8.4, 0);
  thing('monitor', -3.2, -7.25, Math.PI, { y: 0.75 });
  thing('bookcase.1', -5.0, -9.73, 0);
  thing('bookcase.1', -4.05, -9.73, 0);
  thing('filingCabinet.1', -0.4, -9.55, -Math.PI / 2);
  thing('armchair.0', -1.0, -4.0, Math.PI + 0.5);
  thing('pottedPlant.0', -5.5, -3.6, 0);
  P.painting(K, -0.08, 1.7, -6.5, 1.0, 0.7, '-x', 211);

  // ---- break room ----
  counter(K, 0.2, -9.85, 5.6, -9.23);
  box(2.2, -9.55, 0.6, 0.012, 0.4, M.steel, { y: 0.92, collide: false, cast: false });
  box(2.9, -9.72, 5.4, 0.7, 0.34, col('#e9e4da'), { y: 1.55 });
  thing('fridge.1', 6.3, -9.55, 0);
  thing('coffeeMachine', 4.6, -9.6, 0, { y: 0.92 });
  thing('microwave.1', 1.0, -9.6, 0, { y: 0.92 });
  thing('vending.0', 7.5, -6.4, -Math.PI / 2);
  thing('vending.1', 7.5, -5.3, -Math.PI / 2);
  table(K, 3, -5.6, 1.2, 1.2, 0.75, col('#f1ece2'), M.steel, { round: true });
  thing('chair.2', 3, -6.45, 0);
  thing('chair.2', 3, -4.75, Math.PI);
  thing('chair.2', 2.15, -5.6, Math.PI / 2);
  thing('kitchenBin.1', 0.45, -8.6, 0);

  // ---- copy / store room ----
  thing('copier', 11, -9.6, 0);
  shelving(K, 14.52, -6.5, 4.6, 0.6, 2.0, 4, M.metal, true);
  shelving(K, 9.2, -9.58, 1.8, 0.5, 2.0, 4, M.metal);

  // ---- reception ----
  counter(K, 8.5, 6.0, 11.5, 6.7, { h: 1.05, body: '#2a7f7a', top: '#e9e4da' });
  counter(K, 11.5, 6.0, 12.2, 8.3, { h: 1.05, body: '#2a7f7a', top: '#e9e4da' });
  thing('officeChair.1', 10, 7.3, Math.PI);
  thing('monitor', 10, 6.35, 0, { y: 1.05 });
  thing('sofa.1', 12.4, -1.0, -Math.PI / 2);
  thing('armchair.2', 9.4, -1.9, Math.PI / 2 - 0.3);
  thing('armchair.2', 9.4, -0.1, Math.PI / 2 + 0.3);
  thing('coffeeTable.1', 10.8, -1.0, Math.PI / 2);
  thing('pottedPlant.0', 14.5, -2.5, 0);
  thing('pottedPlant.2', 14.5, 9.5, 0);
  thing('pottedPlant.1', 4.6, 9.5, 0);
  thing('waterCooler', 4.5, 3.0, Math.PI / 2);
  thing('coatRack', 7.6, 9.5, 0);
  K.panel(14.84, 1.15, 2.4, 1.2, 2.3, col('#9aa0a6'), '-x');
  K.panel(14.84, 1.15, 5.4, 1.2, 2.3, col('#9aa0a6'), '-x');
  K.panel(14.83, 2.5, 3.9, 0.9, 0.3, K.signMat('LIFTS', '#2b2d33', '#ffffff'), '-x');
  P.painting(K, 4.09, 1.7, 5, 1.4, 0.9, '+x', 212);

  W.hiderSpawns = [[-13.5, 3.6], [-8.2, 3.6], [-2.5, 3.6], [1.8, 1.5], [-8.2, 8.8], [-13, -1.6], [-12.5, -4.2], [-8, -8.8], [-4.5, -4.6], [-1.5, -8.6], [1.2, -4.2], [6, -7.8], [9.8, -5], [13.2, -4.2], [7, 3.2], [13.5, 8.5]];
  W.seekerSpawns = ring(8, 1.2, 12, 3.6);
  W.lobbySpawns = ring(10, 2.2, 7.8, 3.0, 0, 0.3);

  const r = roundRng(K, 5233);
  const doors = [[-8.2, -3, 1.2], [-1.6, -3, 1.1], [4, -3, 1.4], [10.2, -3, 1.1], [4, 0.2, 1.8], [4, 7.2, 1.1]];
  scatterFloor(K, r, [[-14.4, -2.6, 3.6, 9.6]], ['paperBin', 'cardboardBox', 'pottedPlant', 'smallPlant', 'bigBox', 'floorFan', 'printer', 'coatRack', 'mug', 'books', 'wetSign', 'officeChair', 'extinguisher'], 12, doors);
  scatterFloor(K, r, [[-14.4, -9.5, -6.5, -3.5], [-5.5, -9.0, -0.5, -3.5]], ['paperBin', 'pottedPlant', 'cardboardBox', 'floorLamp', 'books', 'floorFan'], 5, doors);
  scatterFloor(K, r, [[0.5, -8.6, 7.0, -3.5]], ['kitchenBin', 'paperBin', 'mop', 'bucket', 'wetSign', 'chair', 'cardboardBox'], 4, doors);
  scatterFloor(K, r, [[8.5, -9.0, 14.0, -3.5]], ['cardboardBox', 'bigBox', 'paperBin', 'filingCabinet', 'mop', 'bucket', 'vacuum', 'wetSign', 'crate', 'printer'], 7, doors);
  scatterFloor(K, r, [[4.6, -2.6, 14.4, 9.6]], ['pottedPlant', 'paperBin', 'bigBox', 'cardboardBox', 'wetSign', 'floorLamp', 'trashCan', 'smallPlant'], 6, doors);
  scatterTops(K, r, ['mug', 'books', 'smallPlant', 'tableLamp', 'kettle', 'paperBin', 'coffeeMachine', 'mug', 'sauceBottle'], 26);
  scatterTops(K, r, ['cardboardBox', 'books', 'paintCan', 'toolbox', 'mug', 'printer', 'smallPlant'], 10, [8, -10, 15, -3]);
}

// =============================================================================
// ROADSIDE DINER — booths and counter, kitchen, store room, restroom, car park and back alley
// =============================================================================
function diner(K) {
  const { M, box, plane, col, thing } = K;
  const W = K.W;
  const w = walls(K);
  W.bounds = 16;
  W.boundsZ = 12;
  K.sky({ bg: '#f6d6ad', fog: [45, 130], hemiSky: 0xfff1dc, hemiGround: 0xa8957d, hemiI: 2.0, sunI: 1.7, sunPos: [-14, 22, 18], range: 22 });
  outdoors(K, '#a3a86b', 59);

  // ground
  plane(0, 6.5, 32, 11, M.asphalt, 0);
  plane(0, 2.0, 22, 2.0, M.concrete, 0.012);
  plane(0, -5.5, 32, 13, M.concrete, 0);
  plane(-13.5, -4.5, 5, 15, M.grass, 0.008);
  // parking lines
  for (let i = 0; i < 9; i++) box(-12 + i * 3, 6.2, 0.1, 0.004, 4.6, col('#f4f1ea'), { y: 0.005, collide: false, cast: false });
  box(0, 8.6, 24, 0.004, 0.1, col('#f4f1ea'), { y: 0.005, collide: false, cast: false });

  // floors inside
  plane(-2.5, -2, 17, 6, M.tileDiner, 0.015);
  plane(-2.5, -5.1, 17, 1.6, M.tileGrey, 0.016);
  plane(-2.5, -8, 17, 4, M.tileGrey, 0.015);
  plane(7.5, -7, 3, 6, M.concrete, 0.016);
  plane(7.5, -1.5, 3, 5, M.tileBath, 0.016);

  // walls
  const ext = M.sidingBlue;
  const din = M.plasterPeach;
  const kit = M.tileWhite;
  w.z(1, -11, 9, ext, din, [[4.5, 1.3]], 0.2, 3.0, 2.2);
  w.z(-10, -11, 9, kit, ext, [[0, 1.0]], 0.2, 3.0);
  w.x(-11, -10, 1, din, ext, [], 0.2, 3.0);
  w.x(9, -10, 1, ext, M.plasterGrey, [], 0.2, 3.0);
  w.z(-6, -11, 6, din, kit, [[-6.5, 1.0], [3.6, 1.0]], 0.15, 3.0);
  w.x(6, -10, -4, M.concrete, kit, [[-8, 1.0]], 0.15, 3.0);
  w.x(6, -4, 1, M.tileBath, din, [[-1.6, 0.9]], 0.15, 3.0);
  w.z(-4, 6, 9, M.tileBath, M.concrete, [[7.5, 0.9]], 0.15, 3.0);
  for (const x of [-9.8, -7.4, -5.0, -2.6, -0.2, 2.2]) windowOn(K, 'z', 1, x, { y: 1.6, w: 1.7, h: 1.2, t: 0.2 });
  windowOn(K, 'x', -11, -2, { y: 1.6, w: 2.2, h: 1.2, t: 0.2 });
  K.panel(-1, 2.6, 1.11, 4.4, 0.7, K.signMat('DINER', '#b3202e', '#fff6d5'), '+z');
  K.panel(4.5, 2.45, 1.11, 1.6, 0.4, K.signMat('OPEN', '#2a9d8f', '#ffffff'), '+z');

  // ---- dining room: booths along the windows ----
  const vinyl = M.vinylRed;
  for (const bx of [-9.8, -7.4, -5.0, -2.6, -0.2, 2.2]) {
    table(K, bx, 0.3, 0.72, 1.15, 0.76, col('#e9e4da'), M.steel);
    for (const s of [-1, 1]) {
      const sx = bx + s * 0.68;
      box(sx, 0.25, 0.5, 0.45, 1.3, vinyl, { collide: false });
      box(sx + s * 0.2, 0.25, 0.14, 0.65, 1.3, vinyl, { y: 0.45, collide: false });
      K.collide(sx - 0.25, 0, -0.4, sx + 0.25, 0.45, 0.9);
      K.collide(sx + s * 0.2 - 0.07, 0, -0.4, sx + s * 0.2 + 0.07, 1.1, 0.9);
    }
  }
  // two-tops in the middle
  for (const x of [-8.6, -4.4, -0.2, 3.6]) {
    table(K, x, -1.9, 0.7, 0.7, 0.76, col('#e9e4da'), M.steel, { round: true });
    thing('chair.0', x - 0.55, -1.9, Math.PI / 2);
    thing('chair.0', x + 0.55, -1.9, -Math.PI / 2);
  }
  // counter with stools
  counter(K, -9.0, -4.75, 3.6, -4.15, { h: 1.05, body: '#b3202e', top: '#e9e4da' });
  for (let x = -8.4; x <= 3.1; x += 0.9) thing('stool.0', x, -3.7, 0);
  thing('cashRegister', 3.0, -4.45, Math.PI, { y: 1.05 });
  counter(K, -10.85, -5.92, -7.1, -5.35, { h: 0.95, body: '#e9e4da', top: '#5b5f66' });
  counter(K, -5.9, -5.92, 2.2, -5.35, { h: 0.95, body: '#e9e4da', top: '#5b5f66' });
  thing('coffeeMachine', -3.0, -5.65, Math.PI, { y: 0.95 });
  thing('coffeeMachine', -2.5, -5.65, Math.PI, { y: 0.95 });
  thing('jukebox', -10.6, -2.6, Math.PI / 2);
  thing('gumball', 5.55, 0.45, Math.PI);
  thing('pottedPlant.0', 5.5, -3.5, 0);
  thing('wetSign', 4.8, -2.8, 0.6);
  P.painting(K, -10.9, 1.9, -0.5, 0.9, 0.6, '+x', 221);
  K.panel(-3.5, 2.25, -5.99, 3.2, 0.7, K.signMat('BURGERS · SHAKES · PIE', '#1d3557', '#ffd166'), '+z');

  // ---- kitchen ----
  counter(K, -10.85, -9.9, -7.2, -9.3, { topMat: M.steel, body: '#c9ccd0' });
  thing('stove', -6.8, -9.57, 0);
  thing('stove', -6.0, -9.57, 0);
  counter(K, -5.6, -9.9, -0.6, -9.3, { topMat: M.steel, body: '#c9ccd0' });
  counter(K, 0.6, -9.9, 2.6, -9.3, { topMat: M.steel, body: '#c9ccd0' });
  thing('fridge.1', 3.2, -9.55, 0);
  thing('fridge.1', 4.0, -9.55, 0);
  table(K, -3.5, -7.6, 2.4, 0.9, 0.92, M.steel, M.steel);
  shelving(K, -10.65, -7.6, 2.2, 0.5, 1.9, 4, M.metal, true);
  thing('extinguisher', 5.6, -6.4, 0);
  thing('kitchenBin.1', 1.8, -6.5, 0);

  // ---- store room + restroom ----
  shelving(K, 8.65, -7.2, 3.2, 0.5, 2.0, 4, M.metal, true);
  thing('toilet', 8.4, -0.4, -Math.PI / 2);
  thing('toilet', 8.4, 0.4 - 1.3, -Math.PI / 2);
  counter(K, 6.1, -3.9, 6.7, -2.6, { h: 0.86, body: '#ffffff', top: '#e9e4da' });

  // ---- car park and outside ----
  car(K, -10.5, 6.6, false, '#c0392b');
  car(K, -1.5, 6.6, false, '#f1f1ee');
  car(K, 7.5, 6.6, false, '#2a6f97');
  car(K, 12.5, 10.2, true, '#f2c80f');
  for (const x of [-13.5, 0, 9]) lightPole(K, x, 10.8);
  thing('hydrant.0', -12.6, 2.4, 0.5);
  thing('newsBox.0', 6.2, 1.75, 0);
  thing('newsBox.1', 6.8, 1.75, 0.1);
  thing('bench', -5, 2.25, 0);
  thing('bench', 1.4, 2.25, 0);
  thing('trashCan.0', -2.0, 2.3, 0);
  thing('trashCan.0', 3.4, 2.3, 0);
  thing('dumpster', -5.5, -11.15, 0);
  thing('dumpster', -3.4, -11.15, 0);
  thing('wheelieBin.0', 1.2, -11.2, 0);
  thing('pallet', 10.6, -11.3, 0.1);
  for (const [x, z] of [[-14.6, -10.2], [-13.8, 0.4], [14.5, -2.5]]) tree(K, x, z, 1.1);
  // picnic tables on the grass
  for (const z of [-7.2, -3.0]) {
    table(K, -13.6, z, 0.8, 1.8, 0.76, M.wood, M.wood);
    for (const s of [-1, 1]) {
      box(-13.6 + s * 0.65, z, 0.3, 0.45, 1.8, M.wood, { collide: false });
      K.collide(-13.6 + s * 0.65 - 0.15, 0, z - 0.9, -13.6 + s * 0.65 + 0.15, 0.45, z + 0.9);
    }
  }
  fence(K, -16, -12, 16, -12, '#9a8c7a', 1.6);
  fence(K, -16, -12, -16, 12, '#9a8c7a', 1.6);
  fence(K, 16, -12, 16, 12, '#9a8c7a', 1.6);
  fence(K, -16, 12, 16, 12, '#9a8c7a', 1.0);

  W.hiderSpawns = [[-8.5, -0.9], [-3.2, -0.9], [1.6, -0.9], [-6.5, -3.0], [0.6, -3.0], [-9.0, -8.0], [-1.0, -8.4], [2.5, -7.6], [7.4, -8.6], [7.4, -2.6], [-13.5, -5.2], [-13.5, -10.5], [12.5, -8], [12.5, -1.5], [-14, 4.5], [13.5, -11]];
  W.seekerSpawns = ring(8, 1.2, 3, 9.6);
  W.lobbySpawns = ring(10, 2.0, -5, 9.0, 0, 0.3);

  const r = roundRng(K, 6427);
  const doors = [[4.5, 1, 1.2], [0, -10, 1.1], [-6.5, -6, 1.1], [3.6, -6, 1.1], [6, -8, 1.1], [6, -1.6, 1.0], [7.5, -4, 1.0]];
  // the aisles between booths, two-tops and stools stay walkable
  doors.push(...[-9.6, -6.5, -2.3, 1.7].map((x) => [x, -1.9, 0.7]));
  scatterFloor(K, r, [[-10.6, -3.3, 5.6, -1.0]], ['wetSign', 'paperBin', 'pottedPlant', 'trashCan', 'stool', 'mop'], 3, doors);
  scatterFloor(K, r, [[-10.5, -8.9, 5.6, -6.5]], ['bucket', 'mop', 'milkCrate', 'crate', 'cardboardBox', 'kitchenBin', 'propane', 'wetSign', 'barrel', 'extinguisher'], 7, doors);
  scatterFloor(K, r, [[6.4, -9.6, 8.3, -4.6]], ['cardboardBox', 'bigBox', 'crate', 'milkCrate', 'bucket', 'mop', 'barrel', 'propane'], 4, doors);
  scatterFloor(K, r, [[6.4, -3.6, 8.6, 0.6]], ['bucket', 'paperBin', 'wetSign', 'mop'], 2, doors);
  scatterFloor(K, r, [[-15.4, -11.5, 15.4, -10.5], [9.4, -11.5, 15.4, 0.8]], ['crate', 'pallet', 'milkCrate', 'barrel', 'tire', 'propane', 'wheelieBin', 'trashCan', 'cardboardBox', 'bigBox', 'trafficCone', 'bucket'], 16, doors);
  scatterFloor(K, r, [[-15.4, 3.2, 15.4, 11.4]], ['trafficCone', 'trashCan', 'newsBox', 'tire', 'bench', 'bicycle', 'wheelieBin', 'cardboardBox', 'hydrant', 'barrel'], 12, doors, { square: true });
  scatterFloor(K, r, [[-15.4, -9.6, -11.6, 0.6]], ['trashCan', 'ball', 'pottedPlant', 'trafficCone', 'chair', 'bucket'], 4, doors);
  scatterTops(K, r, ['sauceBottle', 'napkins', 'mug', 'sauceBottle'], 22, [-11, -1, 9, 1]);
  scatterTops(K, r, ['mug', 'napkins', 'sauceBottle', 'kettle', 'toaster', 'microwave', 'coffeeMachine', 'bucket', 'milkCrate', 'cardboardBox', 'paintCan'], 20);
}

export const PROP_MAPS = { house, office, diner };
