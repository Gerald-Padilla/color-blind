// World toolkit: lighting, materials, colliders and building helpers that
// every map uses. Maps themselves live in maps.js.
// All surfaces use world-scaled UVs so textures keep a steady pixel density,
// which keeps colour-matching your body to the scenery fair.
import * as THREE from 'three';
import { TX, toTexture, sampleTexture, rng } from './textures.js';
import { MAPS as COLOR_MAPS } from './maps.js';
import { PROP_MAPS } from './propmaps.js';
import { SPLAT_MAPS, BIG_CASTERS } from './splatmap.js';
import { THINGS, buildThing, parseKey, turnedBox } from './things.js';

const MAPS = { ...COLOR_MAPS, ...PROP_MAPS, ...SPLAT_MAPS };

// game: which mode the map belongs to (Color Blind or Prop Blind).
// Ray vs box (slab test): entry distance, or -1 for a miss within `far`.
function slab(o, d, c, far) {
  let t0 = 0;
  let t1 = far;
  if (Math.abs(d.x) < 1e-9) {
    if (o.x < c.minX || o.x > c.maxX) return -1;
  } else {
    let a = (c.minX - o.x) / d.x;
    let b = (c.maxX - o.x) / d.x;
    if (a > b) { const s = a; a = b; b = s; }
    if (a > t0) t0 = a;
    if (b < t1) t1 = b;
    if (t0 > t1) return -1;
  }
  if (Math.abs(d.y) < 1e-9) {
    if (o.y < c.minY || o.y > c.maxY) return -1;
  } else {
    let a = (c.minY - o.y) / d.y;
    let b = (c.maxY - o.y) / d.y;
    if (a > b) { const s = a; a = b; b = s; }
    if (a > t0) t0 = a;
    if (b < t1) t1 = b;
    if (t0 > t1) return -1;
  }
  if (Math.abs(d.z) < 1e-9) {
    if (o.z < c.minZ || o.z > c.maxZ) return -1;
  } else {
    let a = (c.minZ - o.z) / d.z;
    let b = (c.maxZ - o.z) / d.z;
    if (a > b) { const s = a; a = b; b = s; }
    if (a > t0) t0 = a;
    if (b < t1) t1 = b;
    if (t0 > t1) return -1;
  }
  return t0;
}

export const MAP_LIST = [
  { id: 'courtyard', name: 'Courtyard', game: 'color' },
  { id: 'gallery', name: 'Art Gallery', floors: 2, game: 'color' },
  { id: 'mansion', name: 'Mansion', floors: 2, game: 'color' },
  { id: 'market', name: 'Supermarket', game: 'color' },
  { id: 'house', name: 'Family House', game: 'prop' },
  { id: 'office', name: 'Office', game: 'prop' },
  { id: 'diner', name: 'Roadside Diner', game: 'prop' },
  { id: 'crypt', name: 'The Crypt', game: 'splat' },
];
export const mapName = (id) => (MAP_LIST.find((m) => m.id === id) || MAP_LIST[0]).name;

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

const tileOf = (m) => (m && m.userData && m.userData.tile) || 2;
const FACING_ROT = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 };
const FACING_ORDER = ['+z', '+x', '-z', '-x'];

// Maps are built at real-world size, then scaled up so furniture and props
// feel oversized next to the players (a "big world" look, not realistic).
// Prop Blind maps stay at real-life size: players turn into the things in them.
const MAP_SCALE = { courtyard: 1.0, gallery: 1.2, mansion: 1.3, market: 1.2, house: 1, office: 1, diner: 1, crypt: 1 };
// Extra size for furniture and props on top of the map scale, so rooms feel
// cramped with cover (bigger than the room scale = less open floor).
const PROP_SCALE = { courtyard: 1.8, gallery: 1.75, mansion: 1.72, market: 1.75, house: 1, office: 1, diner: 1, crypt: 1 };

// Merge every static mesh into one mesh per material (and shadow setting):
// hundreds of draw calls become a few dozen. Multi-material boxes are split
// by face group first. Instanced meshes and anything flagged dynamic stay.
function mergeStatic(group) {
  const buckets = new Map();
  const remove = [];
  group.updateMatrix();
  for (const m of group.children) {
    if (!m.isMesh || m.isInstancedMesh || m.userData.dynamic) continue;
    m.updateMatrix();
    const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrix);
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    const groups = Array.isArray(m.material) && g.groups.length ? g.groups : [{ start: 0, count: g.attributes.position.count, materialIndex: 0 }];
    for (const grp of groups) {
      const mat = mats[grp.materialIndex];
      if (!mat) continue;
      const key = `${mat.uuid}|${m.castShadow ? 1 : 0}`;
      if (!buckets.has(key)) buckets.set(key, { mat, cast: m.castShadow, parts: [] });
      buckets.get(key).parts.push({ g, start: grp.start, count: grp.count });
    }
    remove.push(m);
  }
  for (const m of remove) {
    group.remove(m);
    m.geometry.dispose();
  }
  const merged = [];
  for (const { mat, cast, parts } of buckets.values()) {
    let n = 0;
    for (const p of parts) n += p.count;
    const pos = new Float32Array(n * 3);
    const nor = new Float32Array(n * 3);
    const uv = new Float32Array(n * 2);
    let o = 0;
    for (const { g, start, count } of parts) {
      pos.set(g.attributes.position.array.subarray(start * 3, (start + count) * 3), o * 3);
      nor.set(g.attributes.normal.array.subarray(start * 3, (start + count) * 3), o * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array.subarray(start * 2, (start + count) * 2), o * 2);
      o += count;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
    merged.push(mesh);
  }
  for (const p of new Set([...buckets.values()].flatMap((b) => b.parts.map((x) => x.g)))) p.dispose();
  return merged;
}

// ---------------------------------------------------------------------------
export function buildWorld(scene, mapId = 'courtyard', { lowSpec = false, seed = 1 } = {}) {
  const map = MAPS[mapId] ? mapId : 'courtyard';
  const S = MAP_SCALE[map] || 1;
  const root = new THREE.Group(); // lights (unscaled)
  const geo = new THREE.Group(); // map content (scaled up)
  geo.scale.setScalar(S);
  root.add(geo);
  scene.add(root);
  const W = {
    id: map,
    seed,
    scale: S,
    root,
    colliders: [],
    solids: [],
    pickables: [],
    hiderSpawns: [],
    seekerSpawns: [],
    lobbySpawns: [],
    things: [], // Prop Blind: every thing a hider can turn into, with its box
    surfaces: [], // table and counter tops that small things can be scattered on
    bounds: 29.55,
    boundsZ: 29.55,
    wallH: 0, // how high the walls (and ceiling) are; set by the map, 0 = not set
  };

  // Computers: physically based materials lit by a soft environment (set up in main.js), with
  // finishes per surface. Phones keep the cheaper Lambert shading.
  const pbr = !lowSpec;

  // ---- lighting ----
  const hemi = new THREE.HemisphereLight(0xffffff, 0xb9b2a6, 2.1);
  root.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff6e8, 1.55);
  sun.position.set(16, 34, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(lowSpec ? 1024 : 2048, lowSpec ? 1024 : 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  root.add(sun);
  W.sun = sun;
  W.hemi = hemi;
  // Sky: a gradient dome (deeper blue overhead, hazy at the horizon) that the fog fades into.
  const skyMat = new THREE.ShaderMaterial({
    uniforms: { top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, bottom: { value: new THREE.Color() } },
    vertexShader: `varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position.z = gl_Position.w;
      }`,
    fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 bottom; varying vec3 vDir;
      void main() {
        float h = vDir.y;
        vec3 c = h > 0.0 ? mix(horizon, top, pow(min(h * 1.5, 1.0), 0.7)) : mix(horizon, bottom, min(-h * 5.0, 1.0));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), skyMat);
  skyDome.frustumCulled = false;
  skyDome.renderOrder = -1;
  skyDome.matrixAutoUpdate = false;
  skyDome.onBeforeRender = (_r, _s, cam) => skyDome.matrixWorld.setPosition(cam.position); // always around the viewer
  root.add(skyDome);
  // exact: use bg as it is for the horizon and fog (normally it's lightened into a hazy horizon).
  const sky = ({ bg = '#a7d8f5', exact = false, fog = [55, 140], hemiSky = 0xffffff, hemiGround = 0xb9b2a6, hemiI = 2.1, sunI = 1.55, sunPos = [16, 34, 10], range = 36 } = {}) => {
    const base = new THREE.Color(bg);
    const horizon = exact ? base.clone() : base.clone().lerp(new THREE.Color('#ffffff'), 0.3);
    skyMat.uniforms.horizon.value.copy(horizon);
    skyMat.uniforms.top.value.copy(base).offsetHSL(0, 0.08, -0.14);
    skyMat.uniforms.bottom.value.copy(horizon).lerp(new THREE.Color(hemiGround), 0.3);
    scene.background = horizon;
    scene.fog = fog ? new THREE.Fog(horizon, fog[0] * S, fog[1] * S) : null;
    hemi.color.set(hemiSky);
    hemi.groundColor.set(hemiGround);
    hemi.intensity = hemiI * (pbr ? 0.62 : 1); // the environment light makes up the rest
    sun.intensity = sunI;
    sun.position.set(...sunPos.map((v) => v * S));
    const sc = sun.shadow.camera;
    const r = range * S;
    sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.near = 1; sc.far = 110 * S;
    sc.updateProjectionMatrix();
  };
  sky();

  // ---- materials (created lazily, so each map only builds what it uses) ----
  const Mat = pbr ? THREE.MeshStandardMaterial : THREE.MeshLambertMaterial;
  const finish = (o = {}) => (pbr ? { roughness: 0.82, metalness: 0, ...o } : {});
  const texMat = (cv, tile = 2) => {
    const m = new Mat({ map: toTexture(cv, tile), ...finish() });
    m.userData.tile = tile;
    return m;
  };
  const colCache = new Map();
  const col = (hex) => {
    if (!colCache.has(hex)) {
      const m = new Mat({ color: hex, ...finish() });
      m.userData.tile = 2;
      colCache.set(hex, m);
    }
    return colCache.get(hex);
  };
  const clampMat = (cv) => {
    const m = new Mat({ map: toTexture(cv, 1), ...finish() });
    m.map.wrapS = m.map.wrapT = THREE.ClampToEdgeWrapping;
    m.userData.tile = 1;
    return m;
  };
  const signMat = (text, bg, fg) => clampMat(TX.sign(text, bg, fg));

  const LIB = {
    pavement: () => texMat(TX.tiles(['#bdb7ae', '#c7c1b8', '#b2aca3'], '#9d978f', { n: 4, seed: 21 }), 2),
    cobble: () => texMat(TX.tiles(['#a9a39a', '#b8b1a6', '#9b958c', '#c3bcb0'], '#7f7a72', { n: 6, seed: 31, gap: 4 }), 2),
    wood: () => texMat(TX.planks(['#c8955c', '#b98549', '#d4a46b'], { seed: 22 }), 2),
    woodDark: () => texMat(TX.planks(['#7a4b2a', '#6b4024', '#85552f'], { seed: 23, n: 5 }), 1.5),
    woodLight: () => texMat(TX.planks(['#e2c79f', '#d8bb8f', '#ead3b0'], { seed: 24, n: 6 }), 2),
    books: () => texMat(TX.books(24), 2),
    wallpaper: () => texMat(TX.dots('#5b3f8c', ['#e2b857'], { r: 7, n: 4 }), 1.5),
    velvet: () => texMat(TX.speckle('#a4243b', ['#8a1c30', '#b8344b'], { count: 300, seed: 41 }), 1),
    rug: () => texMat(TX.rug(), 3),
    brickRed: () => texMat(TX.bricks(['#b0523d', '#a3472f', '#bd5c45', '#9b4430'], '#d9cfc0', { seed: 51 }), 2.5),
    brickGrey: () => texMat(TX.bricks(['#8d949c', '#7c838b', '#9aa1a8'], '#c9c9c4', { rows: 6, cols: 3, seed: 52 }), 2.5),
    brickFire: () => texMat(TX.bricks(['#8c3b2a', '#7a3122', '#9b4733'], '#3a2a22', { rows: 10, cols: 5, seed: 55 }), 1.2),
    swatches: () => texMat(TX.swatches(25), 3),
    blueTiles: () => texMat(TX.tiles(['#3d7cc9', '#4a8ad6', '#3570b8', '#f2f2f2'], '#e8e8e8', { n: 4, seed: 26 }), 1.5),
    splatFloor: () => texMat(TX.speckle('#c9c5bd', ['#e74c3c', '#3498db', '#f1c40f', '#2ecc71', '#9b59b6', '#e67e22'], { count: 120, r: [1, 4], seed: 27 }), 2),
    metal: () => texMat(TX.speckle('#8f979e', ['#7d858c', '#a2a9af'], { count: 200, seed: 28 }), 1),
    grass: () => texMat(TX.speckle('#5fa043', ['#4f8f36', '#6fb04f', '#7cbc5a', '#4a8531'], { count: 900, r: [0.6, 1.6], seed: 29, vary: 0.06 }), 2),
    hedge: () => texMat(TX.leaves('#2f7a32', ['#3b8f3c', '#27692b', '#4aa34a', '#1f5a24'], { seed: 30 }), 1.5),
    fence: () => texMat(TX.planks(['#e8dcc4', '#ddd0b5', '#f0e6d2'], { seed: 32, vertical: true, n: 8 }), 2),
    shedGreen: () => texMat(TX.planks(['#5f8f6e', '#52806a', '#6a9a78'], { seed: 33, vertical: true, n: 6 }), 2),
    dirt: () => texMat(TX.speckle('#6b4a2f', ['#5a3d26', '#7d5a3a'], { count: 400, seed: 34 }), 1),
    flowers: () => texMat(TX.speckle('#3f8a3a', ['#ff6fa5', '#ffd23f', '#b48ef0', '#ffffff', '#ff8c42'], { count: 260, r: [1.5, 3], seed: 35 }), 1),
    water: () => texMat(TX.waves('#3a8fc7', '#7cc3ea'), 2),
    stone: () => texMat(TX.speckle('#a8a39b', ['#97928a', '#bab5ad', '#8d887f'], { count: 500, seed: 36 }), 1.5),
    bark: () => texMat(TX.bark(), 1.5),
    foliage: () => texMat(TX.leaves('#3c8d3a', ['#4fa24a', '#2f7430', '#5cb256', '#2a6a2c'], { seed: 37, count: 300 }), 1.5),
    rubber: () => texMat(TX.speckle('#3f72af', ['#e63946', '#f1faee', '#ffd166', '#2a9d8f'], { count: 500, r: [0.8, 1.8], seed: 38 }), 2),
    polka: () => texMat(TX.dots('#ffd166', ['#ef476f', '#118ab2', '#06d6a0', '#f78c6b'], { r: 11, n: 4, seed: 39 }), 2),
    diag: () => texMat(TX.diagonal(['#ffd166', '#118ab2']), 2),
    hazard: () => texMat(TX.diagonal(['#f39c12', '#f7f7f7']), 1),
    sand: () => texMat(TX.speckle('#e9d39b', ['#d8bf82', '#f3e2b5', '#c9ad6d'], { count: 700, seed: 40 }), 1.5),
    padStripe: () => texMat(TX.stripes(['#e63946', '#f1faee'], { size: 128 }), 1),
    slideStripe: () => texMat(TX.stripes(['#06d6a0', '#118ab2', '#ffd166', '#ef476f'], { size: 256, angle: Math.PI / 2 }), 2),
    rainbow: () => texMat(TX.stripes(['#e63946', '#f4a261', '#e9c46a', '#2a9d8f', '#457b9d', '#8e5ea2'], { size: 192, angle: Math.PI / 2 }), 3),
    zigzag: () => texMat(TX.zigzag(['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93']), 2.5),
    camo: () => texMat(TX.camo(['#7a8450', '#4f5b32', '#a39b6b', '#2f3a22', '#8c6d46']), 2.5),
    awningRed: () => texMat(TX.stripes(['#d62828', '#fdf6e3'], { size: 128 }), 1),
    awningBlue: () => texMat(TX.stripes(['#277da1', '#fdf6e3'], { size: 128 }), 1),
    awningGreen: () => texMat(TX.stripes(['#2d6a4f', '#fdf6e3'], { size: 128 }), 1),
    oranges: () => texMat(TX.crateFruit(['#f77f00', '#fb8b24', '#e36414']), 0.8),
    apples: () => texMat(TX.crateFruit(['#c1121f', '#e63946', '#9d0208'], 128, 14), 0.8),
    limes: () => texMat(TX.crateFruit(['#80b918', '#55a630', '#aacc00'], 128, 15), 0.8),
    bananas: () => texMat(TX.crateFruit(['#ffd60a', '#ffc300', '#f6e05e'], 128, 16), 0.8),
    grapes: () => texMat(TX.crateFruit(['#6a4c93', '#7b2cbf', '#5a189a'], 128, 17), 0.8),
    vendRed: () => texMat(TX.vending('#c0392b', 11), 2.2),
    vendBlue: () => texMat(TX.vending('#2471a3', 12), 2.2),
    cardboard: () => texMat(TX.speckle('#c39b6a', ['#b38a5a', '#d1aa79'], { count: 200, seed: 42 }), 1),
    crate: () => texMat(TX.planks(['#b07d4f', '#a0703f', '#bf8c5c'], { seed: 43, n: 4 }), 1),
    counterStripe: () => texMat(TX.stripes(['#264653', '#2a9d8f', '#e9c46a', '#f4a261', '#e76f51'], { size: 160 }), 2),
    // indoor finishes
    plasterWhite: () => texMat(TX.plaster('#f3efe6', 60), 1.5),
    plasterWarm: () => texMat(TX.plaster('#e9dcc6', 61), 1.5),
    plasterRed: () => texMat(TX.plaster('#8e2c3a', 62), 1.5),
    plasterNavy: () => texMat(TX.plaster('#243b63', 63), 1.5),
    plasterTeal: () => texMat(TX.plaster('#2a7f7a', 64), 1.5),
    plasterSage: () => texMat(TX.plaster('#a3b18a', 65), 1.5),
    plasterPeach: () => texMat(TX.plaster('#f4c7a1', 66), 1.5),
    plasterSky: () => texMat(TX.plaster('#a9d6e5', 67), 1.5),
    plasterGrey: () => texMat(TX.plaster('#c9cbcf', 68), 1.5),
    marble: () => texMat(TX.marble(), 2),
    marbleDark: () => texMat(TX.marble('#3b3d42', '#8a8d93', 56), 2),
    marbleChecker: () => texMat(TX.checker('#ece9e2', '#2f3136', 4, 128), 2),
    herringbone: () => texMat(TX.herringbone(['#b07a45', '#a06a38', '#c08a55']), 1.6),
    carpetRed: () => texMat(TX.carpet('#8a2432', '#b33a4a', 70), 1),
    carpetBlue: () => texMat(TX.carpet('#2f4b7c', null, 71), 1),
    carpetGreen: () => texMat(TX.carpet('#4f7a4a', null, 72), 1),
    carpetBeige: () => texMat(TX.carpet('#cdbb9c', null, 73), 1),
    carpetKids: () => texMat(TX.dots('#7ec4cf', ['#ffd166', '#ef476f', '#06d6a0', '#ffffff'], { r: 9, n: 4, seed: 74 }), 1.5),
    tileWhite: () => texMat(TX.tiles(['#f4f4f2', '#ececea'], '#cfcfcb', { n: 4, seed: 75 }), 1.2),
    tileKitchen: () => texMat(TX.checker('#f2efe6', '#c94f3d', 4, 128), 1.2),
    tileBath: () => texMat(TX.tiles(['#9fd3e0', '#b8e0ea', '#8cc7d6'], '#eef6f8', { n: 6, seed: 76 }), 1),
    tileStore: () => texMat(TX.checker('#eeeeec', '#d9dad7', 2, 128), 2),
    wallStripes: () => texMat(TX.wallpaperStripes('#e8d8c3', '#cdb79a'), 1.2),
    damaskGreen: () => texMat(TX.damask('#2f5d50', '#3f7565'), 1),
    damaskRose: () => texMat(TX.damask('#e8b4b8', '#f3cfd2'), 1),
    leather: () => texMat(TX.speckle('#5a3825', ['#4a2e1e', '#6b4530'], { count: 300, seed: 77 }), 1),
    fabricGrey: () => texMat(TX.speckle('#8d8f94', ['#7c7e83', '#9ea0a5'], { count: 500, seed: 78 }), 1),
    fabricBlue: () => texMat(TX.speckle('#36558f', ['#2e4a7d', '#4163a3'], { count: 500, seed: 79 }), 1),
    fabricMustard: () => texMat(TX.speckle('#d4a72c', ['#c39622', '#e0b843'], { count: 500, seed: 80 }), 1),
    sheetBlue: () => texMat(TX.stripes(['#dfe9f5', '#b9cde5'], { size: 128 }), 0.8),
    sheetPink: () => texMat(TX.dots('#f9dce3', ['#f08aa3'], { r: 5, n: 4, seed: 81 }), 0.8),
    sheetWhite: () => texMat(TX.speckle('#f5f5f0', ['#ebebe5'], { count: 200, seed: 82 }), 1),
    fridgeDoor: () => texMat(TX.fridgeDoor(), 1.9),
    // giant props
    beachBall: () => texMat(TX.stripes(['#ef476f', '#ffffff', '#ffd166', '#ffffff', '#118ab2', '#ffffff'], { size: 192 }), 4),
    mushroomCap: () => texMat(TX.dots('#d62828', ['#fdf6e3'], { r: 14, n: 3, seed: 90 }), 1.6),
    canRed: () => texMat(TX.stripes(['#d62828', '#d62828', '#ffffff'], { size: 96, angle: Math.PI / 2 }), 1.2),
    canBlue: () => texMat(TX.stripes(['#1d4ed8', '#1d4ed8', '#e0f2fe'], { size: 96, angle: Math.PI / 2 }), 1.2),
    canGreen: () => texMat(TX.stripes(['#2d6a4f', '#2d6a4f', '#ffd166'], { size: 96, angle: Math.PI / 2 }), 1.2),
    steel: () => texMat(TX.speckle('#c8ccd0', ['#b9bec3', '#d6d9dc'], { count: 300, seed: 83 }), 1),
    // real-life finishes for the Prop Blind maps
    asphalt: () => texMat(TX.speckle('#45474c', ['#3b3d42', '#505258', '#34363a'], { count: 900, seed: 120 }), 2),
    concrete: () => texMat(TX.speckle('#bcb8b0', ['#aeaaa2', '#c8c5bd', '#a39f97'], { count: 600, seed: 121 }), 2),
    laminate: () => texMat(TX.planks(['#b48a5e', '#a97f53', '#bf956a'], { seed: 122, n: 8 }), 1.6),
    oak: () => texMat(TX.planks(['#d2a873', '#c69a64', '#dcb582'], { seed: 123, n: 6 }), 1.8),
    carpetOffice: () => texMat(TX.carpet('#5c6773', null, 124), 1),
    tileDiner: () => texMat(TX.checker('#f4f1ea', '#26282c', 4, 128), 1.2),
    tileGrey: () => texMat(TX.tiles(['#d9d9d6', '#cfcfcc', '#d3d3d0'], '#b5b5b1', { n: 4, seed: 125 }), 1.2),
    siding: () => texMat(TX.planks(['#e8e2d4', '#ded7c7', '#f0eadd'], { seed: 126, n: 10 }), 2.5),
    sidingBlue: () => texMat(TX.planks(['#9fb8cc', '#95aec2', '#a8c0d3'], { seed: 127, n: 10 }), 2.5),
    vinylRed: () => texMat(TX.speckle('#b3202e', ['#a11c29', '#c22a38'], { count: 300, seed: 128 }), 1),
    vinylTeal: () => texMat(TX.speckle('#2a9d8f', ['#23897c', '#33ab9c'], { count: 300, seed: 129 }), 1),
    ceilingTile: () => texMat(TX.tiles(['#f2f2ef', '#ededea'], '#c9c9c4', { n: 2, seed: 130, gap: 2 }), 1.2),
    roofTiles: () => texMat(TX.bricks(['#7a3b2e', '#6e3428', '#874434'], '#5a2a20', { rows: 10, cols: 4, seed: 131 }), 2),
  };
  // Surface finishes (computers only): polished floors and tiles catch a soft sheen, metal shines.
  const FINISHES = [
    [/metal|steel|chrome|silver|alu|tin/i, 0.4, 0.15], // low metalness so a hider painted to match still blends in
    [/glass|window|mirror|screen/i, 0.12, 0],
    [/tile|laminate|vinyl|marble|ceramic|porcelain|lino|terrazzo|counter/i, 0.42, 0],
    [/wood|oak|plank|parquet|floor/i, 0.62, 0],
    [/grass|hedge|carpet|rug|velvet|fabric|cobble|asphalt|concrete|pavement/i, 0.95, 0],
  ];
  const tune = (k, m) => {
    if (!pbr || !m.isMeshStandardMaterial) return m;
    const f = FINISHES.find(([re]) => re.test(k));
    if (f) {
      m.roughness = f[1];
      m.metalness = f[2];
    }
    return m;
  };
  const matCache = new Map();
  const M = new Proxy({}, {
    get(_, k) {
      if (typeof k !== 'string') return undefined;
      if (!matCache.has(k)) {
        if (!LIB[k]) throw new Error(`Unknown material ${k}`);
        matCache.set(k, tune(k, LIB[k]()));
      }
      return matCache.get(k);
    },
  });

  // ---- builders ----
  const add = (mesh, o = {}) => {
    mesh.castShadow = o.cast === false ? false : !lowSpec || o.cast === true;
    mesh.receiveShadow = true;
    geo.add(mesh);
    if (o.pick !== false) W.pickables.push(mesh);
    return mesh;
  };
  const collide = (minX, minY, minZ, maxX, maxY, maxZ, solidMesh = null) => {
    W.colliders.push({ minX, minY, minZ, maxX, maxY, maxZ });
    if (solidMesh) W.solids.push(solidMesh);
  };
  function box(x, z, w, h, d, mat, o = {}) {
    const y = o.y || 0;
    const tiles = Array.isArray(mat) ? mat.map(tileOf) : tileOf(mat);
    const mesh = new THREE.Mesh(uvBox(w, h, d, tiles), mat);
    mesh.position.set(x, y + h / 2, z);
    const rot = o.rot || 0;
    if (rot) mesh.rotation.y = (rot * Math.PI) / 2;
    add(mesh, o);
    const odd = rot % 2 !== 0;
    const cw = odd ? d : w;
    const cd = odd ? w : d;
    if (o.collide !== false) collide(x - cw / 2, y, z - cd / 2, x + cw / 2, y + h, z + cd / 2, o.solid === false ? null : mesh);
    return mesh;
  }
  function cyl(x, z, rt, rb, h, mat, o = {}) {
    const y = o.y || 0;
    const mesh = new THREE.Mesh(uvCylinder(rt, rb, h, tileOf(mat), o.seg || 20), mat);
    mesh.position.set(x, y + h / 2, z);
    add(mesh, o);
    const r = Math.max(rt, rb) * 0.85;
    if (o.collide !== false) collide(x - r, y, z - r, x + r, y + h, z + r, o.solid !== false && r > 0.4 ? mesh : null);
    return mesh;
  }
  function sphere(x, y, z, r, mat, o = {}) {
    const mesh = new THREE.Mesh(uvSphere(r, tileOf(mat)), mat);
    mesh.position.set(x, y, z);
    if (o.scale) mesh.scale.set(...o.scale);
    add(mesh, o);
    if (o.collide) collide(x - r * 0.8, y - r, z - r * 0.8, x + r * 0.8, y + r * 0.8, z + r * 0.8, mesh);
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
    geo.add(mesh);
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
    geo.add(mesh);
    W.pickables.push(mesh);
    return mesh;
  }
  // A flat panel (sign, mural, painting canvas) facing a direction.
  function panel(x, y, z, w, h, mat, facing = '+z') {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = FACING_ROT[facing];
    mesh.receiveShadow = true;
    geo.add(mesh);
    W.pickables.push(mesh);
    return mesh;
  }
  // Local placement frame for props: rot = quarter turns (front = +z when rot = 0),
  // k = size multiplier applied to every offset and dimension.
  function at(x0, z0, rot = 0, y0 = 0, k = 1) {
    const th = (rot * Math.PI) / 2;
    const c = Math.round(Math.cos(th));
    const s = Math.round(Math.sin(th));
    const tx = (lx, lz) => [x0 + (lx * c + lz * s) * k, z0 + (-lx * s + lz * c) * k];
    const turn = (f) => FACING_ORDER[(FACING_ORDER.indexOf(f) + (((rot % 4) + 4) % 4)) % 4];
    return {
      rot,
      y: y0,
      k,
      point: tx,
      box: (lx, lz, w, h, d, mat, o = {}) => { const [x, z] = tx(lx, lz); return box(x, z, w * k, h * k, d * k, mat, { ...o, y: y0 + (o.y || 0) * k, rot: rot + (o.rot || 0) }); },
      cyl: (lx, lz, rt, rb, h, mat, o = {}) => { const [x, z] = tx(lx, lz); return cyl(x, z, rt * k, rb * k, h * k, mat, { ...o, y: y0 + (o.y || 0) * k }); },
      sphere: (lx, ly, lz, r, mat, o) => { const [x, z] = tx(lx, lz); return sphere(x, y0 + ly * k, z, r * k, mat, o); },
      panel: (lx, ly, lz, w, h, mat, facing = '+z') => { const [x, z] = tx(lx, lz); return panel(x, y0 + ly * k, z, w * k, h * k, mat, turn(facing)); },
      plane: (lx, lz, w, d, mat, y = 0.012) => { const [x, z] = tx(lx, lz); return plane(x, z, w * k, d * k, mat, y0 + y, th); },
      // Any geometry (torus, cone…) built at unit size; o.rx/ry/rz rotate it.
      mesh: (geom, mat, lx, ly, lz, o = {}) => {
        const [x, z] = tx(lx, lz);
        const m = new THREE.Mesh(geom, mat);
        m.position.set(x, y0 + ly * k, z);
        m.rotation.set(o.rx || 0, th + (o.ry || 0), o.rz || 0);
        m.scale.setScalar(k);
        return add(m, o);
      },
      // Collider from local corner (ax, ay, az) to (bx, by, bz).
      collide: (ax, ay, az, bx, by, bz) => {
        const [x1, z1] = tx(ax, az);
        const [x2, z2] = tx(bx, bz);
        collide(Math.min(x1, x2), y0 + ay * k, Math.min(z1, z2), Math.max(x1, x2), y0 + by * k, Math.max(z1, z2));
      },
    };
  }
  // Staircase: (x, z) is the middle of the bottom edge; dir is the way up.
  function stairs(x, z, dir, width, steps, rise, run, mat, o = {}) {
    const y0 = o.y || 0;
    for (let i = 0; i < steps; i++) {
      const h = rise * (i + 1);
      const along = (i + 0.5) * run;
      let cx = x;
      let cz = z;
      let w = width;
      let d = run;
      if (dir === '+z') cz = z + along;
      else if (dir === '-z') cz = z - along;
      else {
        w = run;
        d = width;
        cx = dir === '+x' ? x + along : x - along;
      }
      box(cx, cz, w, h, d, mat, { y: y0, cast: false });
    }
  }
  // Railing along an axis-aligned line (posts + rails), blocking players.
  function railing(x0, z0, x1, z1, y, mat) {
    const alongX = Math.abs(x1 - x0) >= Math.abs(z1 - z0);
    const len = alongX ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    for (const [ry, rh] of [[0.98, 0.07], [0.5, 0.04]]) {
      box(cx, cz, alongX ? len : 0.07, rh, alongX ? 0.07 : len, mat, { y: y + ry, collide: false, cast: false });
    }
    const n = Math.max(1, Math.round(len / 0.9));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const px = alongX ? Math.min(x0, x1) + t * len : x0;
      const pz = alongX ? z0 : Math.min(z0, z1) + t * len;
      box(px, pz, 0.06, 1, 0.06, mat, { y, collide: false, cast: false });
    }
    const hx = alongX ? len / 2 : 0.08;
    const hz = alongX ? 0.08 : len / 2;
    collide(cx - hx, y, cz - hz, cx + hx, y + 1.05, cz + hz);
  }
  // Wall across x = const (spanning z0..z1) with doorways [[zCentre, width], ...].
  // matPos faces +x, matNeg faces -x.
  function wallX(x, z0, z1, y, h, matPos, matNeg, doors = [], t = 0.25, doorH = 2.3) {
    const mats = [matPos, matNeg, matPos, matPos, matPos, matNeg];
    const cuts = doors.map(([c, w]) => [c - w / 2, c + w / 2]).sort((a, b) => a[0] - b[0]);
    let start = Math.min(z0, z1);
    const end = Math.max(z0, z1);
    for (const [a, b] of [...cuts, [end, end]]) {
      if (a - start > 0.01) box(x, (start + a) / 2, t, h, a - start, mats, { y });
      if (b > a) box(x, (a + b) / 2, t, h - doorH, b - a, mats, { y: y + doorH });
      start = Math.max(start, b);
    }
  }
  // Wall across z = const (spanning x0..x1). matPos faces +z, matNeg faces -z.
  function wallZ(z, x0, x1, y, h, matPos, matNeg, doors = [], t = 0.25, doorH = 2.3) {
    const mats = [matPos, matNeg, matPos, matPos, matPos, matNeg];
    const cuts = doors.map(([c, w]) => [c - w / 2, c + w / 2]).sort((a, b) => a[0] - b[0]);
    let start = Math.min(x0, x1);
    const end = Math.max(x0, x1);
    for (const [a, b] of [...cuts, [end, end]]) {
      if (a - start > 0.01) box((start + a) / 2, z, a - start, h, t, mats, { y });
      if (b > a) box((a + b) / 2, z, b - a, h - doorH, t, mats, { y: y + doorH });
      start = Math.max(start, b);
    }
  }

  // Instanced small items (products, cans, balls): one draw call per kind.
  // (cans and bottles, the thin cylinders, are drawn without shadows: thousands of them on the
  // market's shelves, each hardly bigger than the shadow map's pixels)
  const inst = { box: [], cyl: [], can: [], ball: [] };
  const ibox = (x, y, z, w, h, d, color, rotY = 0) => inst.box.push([x, y, z, w, h, d, color, rotY]);
  const icyl = (x, y, z, r, h, color) => inst[r < 0.08 ? 'can' : 'cyl'].push([x, y, z, r, h, r, color, 0]);
  const iball = (x, y, z, r, color) => inst.ball.push([x, y, z, r, r, r, color, 0]);
  function flushInstances() {
    const geos = {
      box: () => new THREE.BoxGeometry(1, 1, 1),
      cyl: () => new THREE.CylinderGeometry(1, 1, 1, 14),
      can: () => new THREE.CylinderGeometry(1, 1, 1, 10), // (small: ten sides read as round)
      ball: () => new THREE.SphereGeometry(1, 12, 9),
    };
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    const c = new THREE.Color();
    const up = new THREE.Vector3(0, 1, 0);
    for (const kind of Object.keys(inst)) {
      const list = inst[kind];
      if (!list.length) continue;
      const im = new THREE.InstancedMesh(geos[kind](), new Mat({ color: '#ffffff', ...finish({ roughness: 0.6 }) }), list.length);
      list.forEach(([x, y, z, w, h, d, color, rotY], i) => {
        q.setFromAxisAngle(up, rotY);
        m4.compose(p.set(x, y, z), q, s.set(w, h, d));
        im.setMatrixAt(i, m4);
        im.setColorAt(i, c.set(color));
      });
      im.castShadow = !lowSpec && kind !== 'ball' && kind !== 'can';
      im.receiveShadow = true;
      im.computeBoundingSphere();
      geo.add(im);
      W.pickables.push(im);
    }
  }

  // ---- Prop Blind things ----
  // The same kit builds a thing into the map (merged with the scenery) and on
  // its own (a hider's disguise or a decoy), so the copy matches exactly.
  const labels = new Map();
  const label = (t, bg, fg) => {
    const k = `${t}|${bg}|${fg}`;
    if (!labels.has(k)) labels.set(k, signMat(t, bg, fg));
    return labels.get(k);
  };
  const kit = { THREE, col, M, label, uvBox, uvCylinder, uvSphere };
  function thing(key, x, z, ry = 0, o = {}) {
    const def = THINGS[parseKey(key)[0]];
    if (!def) throw new Error(`Unknown thing ${key}`);
    const g = buildThing(kit, key);
    const y = o.y || 0;
    g.position.set(x, y, z);
    g.rotation.y = ry;
    g.updateMatrix();
    for (const m of [...g.children]) {
      m.updateMatrix();
      m.matrix.premultiply(g.matrix);
      m.matrix.decompose(m.position, m.quaternion, m.scale);
      add(m, { cast: o.cast });
    }
    const [w, d, h] = def.size;
    if (o.collide !== false) {
      for (const b of def.cols || [[-w / 2, 0, -d / 2, w / 2, h, d / 2]]) {
        const [x0, z0, x1, z1] = turnedBox(b[0], b[2], b[3], b[5], ry);
        collide(x + x0, y + b[1], z + z0, x + x1, y + b[4], z + z1);
      }
    }
    const [x0, z0, x1, z1] = turnedBox(-w / 2, -d / 2, w / 2, d / 2, ry);
    const entry = { key, ry, minX: x + x0, minY: y, minZ: z + z0, maxX: x + x1, maxY: y + h, maxZ: z + z1 };
    if (o.target !== false) W.things.push(entry);
    return entry;
  }
  // A flat top (table, counter, desk) that small things may be scattered on.
  const surface = (x0, z0, x1, z1, y) => W.surfaces.push({ minX: Math.min(x0, x1), minZ: Math.min(z0, z1), maxX: Math.max(x0, x1), maxZ: Math.max(z0, z1), y });
  // A free-standing copy of a thing (for disguises and decoys), or null for an unknown key.
  W.makeThing = (key) => {
    const g = buildThing(kit, key);
    if (!g) return null;
    g.traverse((m) => {
      if (!m.isMesh) return;
      m.castShadow = !lowSpec;
      m.receiveShadow = true;
    });
    return g;
  };

  // Box overlap test against colliders (also used while placing random props).
  W.overlaps = (x, y, z, hw, h) => {
    for (const c of W.colliders) {
      if (x + hw > c.minX && x - hw < c.maxX && z + hw > c.minZ && z - hw < c.maxZ && y + h > c.minY + 0.001 && y < c.maxY - 0.001) return c;
    }
    return null;
  };

  // PS: furniture/decor is built bigger than real life so rooms feel full of cover.
  const K = { THREE, W, M, TX, rng, lowSpec, seed, PS: PROP_SCALE[map] || 1.6, root: geo, sky, texMat, clampMat, col, signMat, add, collide, box, cyl, sphere, plane, disc, panel, at, stairs, railing, wallX, wallZ, ibox, icyl, iball, thing, surface };
  MAPS[map](K);
  flushInstances();

  // ---- performance: merge static meshes, then apply the map scale ----
  const merged = mergeStatic(geo);
  W.pickables = [...merged, ...W.pickables.filter((m) => m.isInstancedMesh)];
  W.solids = [];
  for (const c of [...W.colliders, ...W.things]) {
    c.minX *= S; c.minY *= S; c.minZ *= S;
    c.maxX *= S; c.maxY *= S; c.maxZ *= S;
  }
  const sc = ([x, z, y = 0, a]) => (a === undefined ? [x * S, z * S, y * S] : [x * S, z * S, y * S, a]);
  W.hiderSpawns = W.hiderSpawns.map(sc);
  W.seekerSpawns = W.seekerSpawns.map(sc);
  W.lobbySpawns = W.lobbySpawns.map(sc);
  W.bounds *= S;
  W.boundsZ *= S;
  W.wallH *= S;
  root.updateMatrixWorld(true);

  // ---- queries (colliders are now in world units) ----
  // Distance along a ray to the first collider box (slab test), or null.
  // Used for camera collision: far cheaper than raycasting the meshes.
  // Distance along a ray to the first collider box (null if none within `far`). With minH, low
  // floor-standing boxes (shorter than minH) are ignored. No allocations: this runs every frame.
  W.rayHit = (o, d, far, minH = 0) => {
    let best = far;
    for (const c of W.colliders) {
      if (minH && c.minY < 0.5 && c.maxY - c.minY < minH) continue;
      const t0 = slab(o, d, c, best);
      if (t0 > 1e-4 && t0 < best) best = t0; // origin inside a box doesn't count
    }
    return best < far ? best : null;
  };
  // The first flat surface along a ray (a collider box's face, or the ground): its distance, with
  // the face's outward normal written to n. null if nothing within `far`.
  W.surfaceHit = (o, d, far, n) => {
    let best = far;
    let hit = null;
    for (const c of W.colliders) {
      const t0 = slab(o, d, c, best);
      if (t0 > 1e-4 && t0 < best) {
        best = t0;
        hit = c;
      }
    }
    if (d.y < -1e-6 && o.y > 0) {
      const t0 = -o.y / d.y;
      if (t0 < best) {
        n.set(0, 1, 0);
        return t0;
      }
    }
    if (!hit) return null;
    // the face the ray went in through: the one the hit point is nearest
    const px = o.x + d.x * best;
    const py = o.y + d.y * best;
    const pz = o.z + d.z * best;
    const gaps = [px - hit.minX, hit.maxX - px, py - hit.minY, hit.maxY - py, pz - hit.minZ, hit.maxZ - pz];
    let k = 0;
    for (let i = 1; i < 6; i++) if (gaps[i] < gaps[k]) k = i;
    n.set(0, 0, 0).setComponent(k >> 1, k & 1 ? 1 : -1);
    return best;
  };
  // First thing hit by a ray (slab test on each thing's box): { thing, t } or null.
  W.thingHit = (o, d, far) => {
    let best = null;
    let bestT = far;
    for (const c of W.things) {
      const t0 = slab(o, d, c, bestT);
      if (t0 > 1e-4 && t0 < bestT) {
        bestT = t0;
        best = c;
      }
    }
    return best ? { thing: best, t: bestT } : null;
  };
  W.findFree = (x, z, y = 0, hw = 0.3, h = 1.5) => {
    if (!W.overlaps(x, y, z, hw, h)) return [x, y, z];
    for (let r = 0.4; r < 6; r += 0.4) {
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const nx = x + Math.cos(a) * r;
        const nz = z + Math.sin(a) * r;
        if (Math.abs(nx) < W.bounds && Math.abs(nz) < W.boundsZ && !W.overlaps(nx, y, nz, hw, h)) return [nx, y, nz];
      }
    }
    return [x, y, z];
  };
  W.dispose = () => {
    scene.remove(root);
    const geos = new Set();
    const mats = new Set();
    root.traverse((o) => {
      if (o.isLight && o.shadow && o.shadow.map && o !== sun) o.shadow.map.dispose();
      if (o.geometry) geos.add(o.geometry);
      const m = o.material;
      for (const mm of Array.isArray(m) ? m : m ? [m] : []) mats.add(mm);
    });
    for (const g of geos) g.dispose();
    for (const m of mats) {
      if (m.map) m.map.dispose();
      if (m.bumpMap) m.bumpMap.dispose();
      m.dispose();
    }
    if (sun.shadow.map) sun.shadow.map.dispose();
  };
  // everything in the map that throws a shadow is big enough for the cheaper shadows too
  root.traverse((o) => { if (o.isMesh && o.castShadow) o.layers.enable(BIG_CASTERS); });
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
  if (obj.userData.avatar && !obj.userData.disguise && hit.uv) return obj.userData.avatar.sampleUV(hit.uv.x, hit.uv.y);
  let mat = obj.material;
  if (Array.isArray(mat)) mat = mat[hit.face ? hit.face.materialIndex : 0];
  if (!mat) return null;
  if (mat.map && mat.map.userData.pixels && hit.uv) {
    const rgb = sampleTexture(mat.map, hit.uv.x, hit.uv.y);
    if (rgb) return `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  }
  return mat.color ? `#${mat.color.getHexString()}` : null;
}
