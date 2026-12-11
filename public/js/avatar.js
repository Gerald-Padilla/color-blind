// Paintable character: one plain, seamless body (a straight-sided torso, round
// limbs with no hands, feet or visible joints) that bends with a skeleton, plus
// a round head.
// Every region maps into its own rectangle of one shared paint texture, so
// painting, the colour picker and network sync all work on one canvas.
import * as THREE from 'three';

export const HUE_COLORS = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93', '#ff924c', '#2ec4b6', '#4361ee', '#b5838d', '#f15bb5', '#00bbf9', '#9b5de5'];

export const TEX = 512;
const SCALE = 0.92; // overall body size
// A plain figure: a straight-sided body, a round head sunk onto its shoulders, and even, round
// limbs that grow out of the body with no seams, hands, feet or visible joints. Elbows and knees
// bend over a stretch of the limb (three bones each), so a bent arm curves like a noodle instead
// of folding at a hinge.
const REST_HIPS = 0.835; // hips height in the rest (bind) pose
const HIP_Y = 0.795; // the hip joints (rest)
const LEG_R = 0.07;
const LEG_X = 0.085;
const ARM_R = 0.062;
const ARM_X = 0.185;
const SHOULDER_Y = 1.25;
const ARM_LEN = 0.52;
const TORSO_W = 0.175; // half-width
const TORSO_D = 0.115; // half-depth
const NECK_Y = 1.345;
const HEAD_R = 0.165;
const HEAD_UP = 0.11; // head centre above the neck joint (it sinks a little into the shoulders)
const ARM_BEND = [0.17, 0.26, 0.35]; // the arm's three bend bones, this far below the shoulder
const LEG_BEND = [0.3, 0.37, 0.44]; // the leg's three bend bones, this far below the hip
const BASE = '#f2f2f2';

// ---------------------------------------------------------------------------
// Texture atlas: one rectangle per paintable region (3px gutters)
const REGIONS = { torso: [256, 208], legL: [112, 208], legR: [112, 208], armL: [88, 176], armR: [88, 176], head: [224, 128] };
const PART_LIST = Object.keys(REGIONS);
const RECTS = (() => {
  const out = {};
  let x = 3;
  let y = 3;
  let rowH = 0;
  for (const n of PART_LIST) {
    const [w, h] = REGIONS[n];
    if (x + w + 3 > TEX) {
      x = 3;
      y += rowH + 6;
      rowH = 0;
    }
    out[n] = { x, y, w, h };
    x += w + 6;
    rowH = Math.max(rowH, h);
  }
  return out;
})();

// Smooth lathe from an outline of [radius, height] points (bottom pole first),
// resampled evenly by arc length so the paint texture isn't stretched.
function lathe(outline, region, { sx = 1, sz = 1, radial = 18, n = 30 } = {}) {
  const curve = new THREE.SplineCurve(outline.map(([r, y]) => new THREE.Vector2(r, y)));
  const pts = curve.getSpacedPoints(n).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y));
  pts[0].x = 0;
  pts[pts.length - 1].x = 0;
  const g = new THREE.LatheGeometry(pts, radial);
  g.rotateY(Math.PI); // texture centre (u = 0.5) faces +z (the front)
  const r = RECTS[region];
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (r.x + uv.getX(i) * r.w) / TEX, 1 - (r.y + (1 - uv.getY(i)) * r.h) / TEX);
  }
  g.scale(sx, 1, sz);
  return g;
}

// Bone order (indices used by the skin weights)
const BONES = ['hips', 'spine', 'chest', 'neck',
  'shL', 'aL1', 'aL2', 'aL3', 'shR', 'aR1', 'aR2', 'aR3',
  'hipL', 'kL1', 'kL2', 'kL3', 'hipR', 'kR1', 'kR2', 'kR3'];
const B = Object.fromEntries(BONES.map((n, i) => [n, i]));
// Rest-pose bone positions relative to their parent
const CHEST_Y = 1.115;
const BONE_REST = {
  hips: [null, 0, REST_HIPS, 0], spine: ['hips', 0, 0.08, 0], chest: ['spine', 0, CHEST_Y - REST_HIPS - 0.08, 0], neck: ['chest', 0, NECK_Y - CHEST_Y, 0],
};
for (const [S, sx] of [['L', 1], ['R', -1]]) {
  BONE_REST[`sh${S}`] = ['chest', ARM_X * sx, SHOULDER_Y - CHEST_Y, 0];
  BONE_REST[`hip${S}`] = ['hips', LEG_X * sx, HIP_Y - REST_HIPS, 0];
  for (let k = 0; k < 3; k++) {
    BONE_REST[`a${S}${k + 1}`] = [k ? `a${S}${k}` : `sh${S}`, 0, -(ARM_BEND[k] - (k ? ARM_BEND[k - 1] : 0)), 0];
    BONE_REST[`k${S}${k + 1}`] = [k ? `k${S}${k}` : `hip${S}`, 0, -(LEG_BEND[k] - (k ? LEG_BEND[k - 1] : 0)), 0];
  }
}

// Weights along a vertical chain: bones top→bottom, joints [height, blend].
function chain(y, bones, joints) {
  for (let j = 0; j < joints.length; j++) {
    const [h, b] = joints[j];
    if (y > h + b) return [bones[j], 1, bones[j], 0];
    if (y >= h - b) {
      const t = (h + b - y) / (2 * b);
      const s = t * t * (3 - 2 * t);
      return [bones[j], 1 - s, bones[j + 1], s];
    }
  }
  return [bones[bones.length - 1], 1, bones[bones.length - 1], 0];
}

// Build the seamless body as one skinned geometry (shared by every player).
const BODY = (() => {
  const pieces = [];
  // the body: straight sides, a flat-ish top with rounded shoulders, a rounded seat
  pieces.push({
    region: 'torso',
    geo: lathe([[0, 0.7], [0.1, 0.706], [0.152, 0.735], [0.172, 0.79], [0.175, 0.85], [0.175, 1.2], [0.171, 1.262], [0.152, 1.31], [0.1, 1.337], [0, 1.346]], 'torso', { sz: TORSO_D / TORSO_W, radial: 24 }),
    // the back bends over two bones, so it curls round instead of hinging
    w: (p) => chain(p.y, [B.chest, B.spine, B.hips], [[CHEST_Y, 0.1], [REST_HIPS + 0.08, 0.1]]),
  });
  for (const [S, sx] of [['L', 1], ['R', -1]]) {
    // arm: an even tube with a rounded end; its rounded top sits on the shoulder joint, inside
    // the top corner of the body, so the arm turns there without a seam
    const tip = SHOULDER_Y - ARM_LEN;
    const top = SHOULDER_Y + ARM_R;
    const arm = lathe([[0, tip], [0.044, tip + 0.008], [0.06, tip + 0.03], [ARM_R, tip + 0.07], [ARM_R, SHOULDER_Y], [0.044, top - 0.018], [0, top]], `arm${S}`);
    arm.translate(ARM_X * sx, 0, 0);
    const aj = ARM_BEND.map((d) => [SHOULDER_Y - d, 0.05]);
    pieces.push({ region: `arm${S}`, geo: arm, w: (p) => chain(p.y, [B[`sh${S}`], B[`a${S}1`], B[`a${S}2`], B[`a${S}3`]], aj) });
    // leg: an even tube down to a rounded stub on the floor, its top rounded round the hip joint
    const leg = lathe([[0, 0], [0.048, 0.01], [0.065, 0.04], [LEG_R, 0.09], [LEG_R, HIP_Y], [0.05, HIP_Y + 0.05], [0, HIP_Y + LEG_R]], `leg${S}`);
    leg.translate(LEG_X * sx, 0, 0);
    const lj = LEG_BEND.map((d) => [HIP_Y - d, 0.035]);
    pieces.push({ region: `leg${S}`, geo: leg, w: (p) => chain(p.y, [B[`hip${S}`], B[`k${S}1`], B[`k${S}2`], B[`k${S}3`]], lj) });
  }
  // merge into one indexed geometry with skinning + region attributes
  let vCount = 0;
  let iCount = 0;
  for (const p of pieces) {
    vCount += p.geo.attributes.position.count;
    iCount += p.geo.index.count;
  }
  const pos = new Float32Array(vCount * 3);
  const nor = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  const si = new Uint16Array(vCount * 4);
  const sw = new Float32Array(vCount * 4);
  const reg = new Float32Array(vCount);
  const idx = new Uint32Array(iCount);
  let vo = 0;
  let io = 0;
  const v = new THREE.Vector3();
  for (const p of pieces) {
    const g = p.geo;
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array, vo * 3);
    nor.set(g.attributes.normal.array, vo * 3);
    uvs.set(g.attributes.uv.array, vo * 2);
    const ri = PART_LIST.indexOf(p.region);
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(g.attributes.position, i);
      const [a, wa, b, wb] = p.w(v);
      si.set([a, b, 0, 0], (vo + i) * 4);
      sw.set([wa, wb, 0, 0], (vo + i) * 4);
      reg[vo + i] = ri;
    }
    const gi = g.index.array;
    for (let k = 0; k < gi.length; k++) idx[io + k] = gi[k] + vo;
    vo += n;
    io += gi.length;
    g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  geo.setAttribute('region', new THREE.BufferAttribute(reg, 1));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeBoundingSphere();
  return geo;
})();

// A round head (the only separate piece)
const HEAD = lathe(Array.from({ length: 9 }, (_, i) => {
  const a = (i / 8) * Math.PI;
  return [Math.sin(a) * HEAD_R, -Math.cos(a) * HEAD_R];
}), 'head', { radial: 24, n: 26 });

// A generous fixed bounding volume (covers every pose) so the renderer and
// raycaster never need to re-measure the bent body.
const BODY_SPHERE = new THREE.Sphere(new THREE.Vector3(0, 0.75, 0), 1.3);
const _up = new THREE.Vector3();
const _qi = new THREE.Quaternion();
const _qa = new THREE.Quaternion();
const _eu = new THREE.Euler();

// ---------------------------------------------------------------------------
// Poses. Joint angles in radians, given for the left side ([x, y, z]); the
// right side mirrors them unless given explicitly (e.g. "hipR").
// x: + bends forward for spine/neck/knee-back; - swings arm/leg forward.
// el / kn are the whole bend of the elbow / knee (spread along the limb).
// speed: how fast you can move in it. still: no walking in it. lie: lying down (1 on the back,
// -1 face down). The height the hips sit at is worked out (lowest point on the floor).
export const POSES = [
  { key: 'stand', label: 'Stand', icon: '🧍', speed: 1, j: { sh: [0.02, 0, 0.13], el: [-0.12, 0, 0], hip: [0, 0, 0.02] } },
  { key: 'handsup', label: 'Hands up', icon: '🙌', speed: 0.9, j: { sh: [0, 0, 1.42], el: [0, 0, 1.6], hip: [0, 0, 0.02] } },
  { key: 'cheer', label: 'Cheer', icon: '🙆', speed: 0.9, j: { sh: [0, 0, 2.55], el: [0, 0, 0.1], hip: [0, 0, 0.02] } },
  { key: 'hoop', label: 'Hoop', icon: '⭕', speed: 0.9, j: { sh: [0, 0, 2.62], el: [0, 0, 1.15], hip: [0, 0, 0.02] } },
  { key: 'star', label: 'Star', icon: '⭐', speed: 0.8, j: { sh: [0, 0, 2.25], el: [0, 0, 0], hip: [0, 0, 0.34] } },
  { key: 'bend', label: 'Bend', icon: '🙇', speed: 0.6, j: { spine: [0.95, 0, 0], neck: [-0.5, 0, 0], sh: [-0.8, 0, 0.12], el: [-0.25, 0, 0], hip: [-0.5, 0, 0.06], kn: [0.7, 0, 0] } },
  { key: 'kneel', label: 'Kneel', icon: '🧎', speed: 0.35, still: true, j: { spine: [0.08, 0, 0], sh: [-0.45, 0, 0.1], el: [-0.75, 0, 0], hip: [-1.45, 0, 0.07], kn: [2.95, 0, 0] } },
  { key: 'curl', label: 'Curl', icon: '🥚', speed: 0.3, still: true, j: { spine: [1.45, 0, 0], neck: [0.35, 0, 0], sh: [-0.85, 0, 0.12], el: [-0.35, 0, 0], hip: [-2.55, 0, 0.1], kn: [2.95, 0, 0] } },
  { key: 'crouch', label: 'Crouch', icon: '🦆', speed: 0.6, j: { spine: [0.35, 0, 0], neck: [-0.25, 0, 0], sh: [-0.55, 0, 0.12], el: [-0.9, 0, 0], hip: [-1.25, 0, 0.14], kn: [2.05, 0, 0] } },
  { key: 'sit', label: 'Sit', icon: '🪑', speed: 0.45, j: { sh: [-0.35, 0, 0.08], el: [-0.95, 0, 0], hip: [-1.57, 0, 0.08], kn: [1.57, 0, 0] } },
  { key: 'lie', label: 'Lie', icon: '🛌', speed: 0.3, lie: 1, j: { neck: [0.45, 0, 0], sh: [0, 0, 0.14], el: [-0.1, 0, 0], hip: [0, 0, 0.05] } },
  { key: 'prone', label: 'Prone', icon: '🐊', speed: 0.35, lie: -1, j: { neck: [-0.45, 0, 0], sh: [0, 0, 0.14], hip: [0, 0, 0.05] } },
];

const JOINTS = ['spine', 'neck', 'shL', 'elL', 'shR', 'elR', 'hipL', 'knL', 'hipR', 'knR'];
const NJ = JOINTS.length;
// pose vector layout: [joint xyz * NJ, hipsY, bodyRotX, bodyY, bodyRotY]
const VLEN = NJ * 3 + 4;
const HY = NJ * 3; // index of hipsY
// lying on your back or front: how high the body sits (measured: see the end of this file)
const LIE_Y = TORSO_D * SCALE;

function poseVector(p, stuck = false) {
  const v = new Float32Array(VLEN);
  const j = p.j;
  const get = (k) => j[k] || [0, 0, 0];
  const mirror = (a) => [a[0], -a[1], -a[2]];
  const map = {
    spine: get('spine'),
    neck: get('neck'),
    shL: get('sh'),
    elL: get('el'),
    shR: j.shR || mirror(get('sh')),
    elR: j.elR || mirror(get('el')),
    hipL: get('hip'),
    knL: get('kn'),
    hipR: j.hipR || mirror(get('hip')),
    knR: j.knR || mirror(get('kn')),
  };
  JOINTS.forEach((name, i) => v.set(map[name], i * 3));
  // (the hips height is measured once the figure exists: see the end of this file)
  if (p.lie && !stuck) {
    v[HY] = 0;
    v[HY + 1] = (-Math.PI / 2) * p.lie;
    v[HY + 2] = LIE_Y;
  } else {
    v[HY] = REST_HIPS;
    // stuck flat to something: lying face down turns round to face it
    v[HY + 3] = p.lie < 0 ? Math.PI : 0;
  }
  return v;
}
for (const p of POSES) {
  p.vec = poseVector(p);
  p.svec = poseVector(p, true); // stuck flat to a wall, the ceiling or a table top
}

// Collision box: half the visible width and half the visible depth, turned
// with the player's facing. Pressing into a wall from any side sinks up to
// half the body into it, so there is never a gap when hugging walls.
let PBR = false;
// Computers use physically based materials for the world; the mannequins must match.
export function setAvatarPBR(v) {
  PBR = !!v;
}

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
  const mat = (o, finish) => (PBR ? new THREE.MeshStandardMaterial({ ...o, ...finish }) : new THREE.MeshLambertMaterial(o));
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.42), mat({ color: '#2b2d42' }, { roughness: 0.45, metalness: 0.2 }));
  const tank = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), mat({ color }, { roughness: 0.3, metalness: 0 }));
  tank.position.set(0, 0.16, -0.04);
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.2, 10), mat({ color: '#8d99ae' }, { roughness: 0.35, metalness: 0.6 }));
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
    // Same shading as the world, so a well-painted hider really does blend in.
    this.material = PBR ? new THREE.MeshStandardMaterial({ map: this.tex, roughness: 0.82, metalness: 0 }) : new THREE.MeshLambertMaterial({ map: this.tex });

    // skeleton (built in the rest pose, then bound)
    this.j = {};
    for (const n of BONES) {
      const bone = new THREE.Bone();
      const [, x, y, z] = BONE_REST[n];
      bone.position.set(x, y, z);
      this.j[n] = bone;
    }
    for (const n of BONES) {
      const parent = BONE_REST[n][0];
      if (parent) this.j[parent].add(this.j[n]);
    }
    this.skin = new THREE.SkinnedMesh(BODY, this.material);
    this.skin.add(this.j.hips);
    this.body.add(this.skin);
    this.root.updateMatrixWorld(true);
    this.skin.bind(new THREE.Skeleton(BONES.map((n) => this.j[n])));
    this.skin.boundingSphere = BODY_SPHERE.clone();
    this.skin.frustumCulled = true;
    this.head = new THREE.Mesh(HEAD, this.material);
    this.head.position.set(0, HEAD_UP, 0);
    this.j.neck.add(this.head);
    this.head.userData.region = 'head';
    this.meshes = [this.skin, this.head];
    for (const m of this.meshes) {
      m.castShadow = true;
      m.receiveShadow = true;
      m.userData.avatar = this;
    }

    this.blaster = makeBlaster(HUE_COLORS[hue % HUE_COLORS.length]);
    this.blaster.scale.setScalar(0.75);
    this.blaster.rotation.x = Math.PI / 2;
    this.blaster.position.set(0, -(ARM_LEN - ARM_BEND[2]) + 0.06, 0.02);
    this.blaster.visible = false;
    this.j.aR3.add(this.blaster);

    this.arrow = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.5, 12), new THREE.MeshBasicMaterial({ color: '#ffd60a' }));
    this.arrow.rotation.x = Math.PI;
    this.arrow.visible = false;
    this.root.add(this.arrow);

    this.pose = 0;
    this.stuck = false; // stuck flat to a wall, the ceiling or a table top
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

  get height() {
    const p = POSES[this.pose] || POSES[0];
    return this.disguise ? this.propH : this.stuck ? p.sh : p.h;
  }

  // The middle of the figure in the world (wherever it's stuck, whichever way up).
  centerPoint(out = new THREE.Vector3()) {
    this.root.updateMatrixWorld();
    return this.root.localToWorld(out.set(0, this.height / 2, 0));
  }

  // Stuck flat to a surface: lying poses lie flat against it instead of on the floor.
  setStuck(on) {
    this.stuck = !!on;
  }

  // Prop Blind: show an everyday thing instead of the mannequin (null = back to the mannequin).
  setDisguise(group, h = 1) {
    if (this.disguise) {
      this.root.remove(this.disguise);
      this.disguise.traverse((m) => { if (m.isMesh) m.geometry.dispose(); });
    }
    this.disguise = group || null;
    this.propH = group ? h : 0;
    this.body.visible = !group;
    if (!group) {
      this.meshes = [this.skin, this.head];
      return;
    }
    this.root.add(group);
    const meshes = [];
    group.traverse((m) => {
      if (!m.isMesh) return;
      m.userData.avatar = this;
      m.userData.disguise = true;
      meshes.push(m);
    });
    this.meshes = meshes;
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
      this.cur.set(this.stuck ? POSES[this.pose].svec : POSES[this.pose].vec);
      this.applyPose(0);
    }
  }

  // Write the current pose vector (plus walk swing) onto the bones. The back bends over two
  // bones and each elbow and knee over three, so they curve rather than fold.
  applyPose(walk) {
    const c = this.cur;
    const J = this.j;
    const rot = (b, i, k = 1) => b.rotation.set(c[i] * k, c[i + 1] * k, c[i + 2] * k);
    rot(J.spine, 0, 0.5);
    rot(J.chest, 0, 0.5);
    rot(J.neck, 3);
    for (const [S, o] of [['L', 6], ['R', 12]]) {
      rot(J[`sh${S}`], o);
      for (let k = 1; k <= 3; k++) rot(J[`a${S}${k}`], o + 3, 1 / 3);
    }
    for (const [S, o] of [['L', 18], ['R', 24]]) {
      rot(J[`hip${S}`], o);
      for (let k = 1; k <= 3; k++) rot(J[`k${S}${k}`], o + 3, 1 / 3);
    }
    if (walk) {
      const s = Math.sin(this.walkT) * walk;
      const lift = (v) => Math.max(0, v) * walk * (0.7 / 3);
      J.hipL.rotation.x += s * 0.55;
      J.hipR.rotation.x -= s * 0.55;
      for (let k = 1; k <= 3; k++) {
        J[`kL${k}`].rotation.x += lift(-Math.sin(this.walkT));
        J[`kR${k}`].rotation.x += lift(Math.sin(this.walkT));
      }
      J.shL.rotation.x -= s * 0.45;
      J.shR.rotation.x += s * 0.45;
    }
    if (this.kind === 'seeker') {
      // hold the blaster forward
      J.shR.rotation.set(-1.35, 0, -0.05);
      for (let k = 1; k <= 3; k++) J[`aR${k}`].rotation.set(-0.05, 0, 0);
    }
    J.hips.position.y = c[HY] + Math.abs(Math.sin(this.walkT)) * 0.03 * walk;
    this.body.rotation.set(c[HY + 1], c[HY + 3], 0);
    this.body.position.y = c[HY + 2];
  }

  update(dt, t, moving = false) {
    const P = POSES[this.pose];
    const target = this.stuck ? P.svec : P.vec;
    const k = 1 - Math.exp(-dt * 12);
    const c = this.cur;
    for (let i = 0; i < VLEN; i++) c[i] += (target[i] - c[i]) * k;
    const canWalk = !P.lie && !P.still && !this.stuck;
    const want = moving && canWalk ? 1 : 0;
    this.walkAmt += (want - this.walkAmt) * Math.min(1, dt * 10);
    if (this.walkAmt > 0.01) this.walkT += dt * 9;
    this.applyPose(this.walkAmt > 0.01 ? this.walkAmt : 0);
    const top = this.height;
    // (the name tag and the found-arrow stay upright over the figure, however it's stuck)
    const q = this.root.quaternion;
    if (Math.abs(q.x) < 1e-4 && Math.abs(q.z) < 1e-4) {
      if (this.tag) this.tag.position.set(0, top + 0.3, 0);
      if (this.arrow.visible) {
        this.arrow.position.set(0, top + 0.7 + Math.sin(t * 5) * 0.12, 0);
        this.arrow.rotation.set(Math.PI, t * 2, 0);
      }
    } else {
      this.centerPoint(_up);
      if (this.tag) this.root.worldToLocal(this.tag.position.copy(_up).setY(_up.y + 0.75));
      if (this.arrow.visible) {
        this.root.worldToLocal(this.arrow.position.copy(_up).setY(_up.y + 1.15 + Math.sin(t * 5) * 0.12));
        this.arrow.quaternion.copy(_qi.copy(q).invert()).multiply(_qa.setFromEuler(_eu.set(Math.PI, t * 2, 0)));
      }
    }
  }

  // -------------------------------------------------------------- painting
  // Which atlas rectangle a raycast hit landed in.
  rectFor(hit) {
    const m = hit.object;
    if (m.userData.region) return RECTS[m.userData.region];
    const reg = m.geometry.attributes.region;
    return reg && hit.face ? RECTS[PART_LIST[reg.getX(hit.face.a)]] : null;
  }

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
    const y = r.y + (1 - 0.56) * r.h;
    for (const du of [-0.055, 0.055]) {
      const x = r.x + (0.5 + du) * r.w;
      g.fillStyle = '#1c1c28';
      g.beginPath();
      g.ellipse(x, y, 4.5, 8.5, 0, 0, Math.PI * 2);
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
    const dark = '#22223b';
    g.fillStyle = hue;
    g.fillRect(0, 0, TEX, TEX);
    // dark gloves (end of each arm) and boots (end of each leg)
    for (const [n, f] of [['armL', 0.2], ['armR', 0.2], ['legL', 0.16], ['legR', 0.16]]) {
      const r = RECTS[n];
      g.fillStyle = dark;
      g.fillRect(r.x - 3, r.y + r.h * (1 - f), r.w + 6, r.h * f + 3);
    }
    // hazard belt round the waist
    const p = RECTS.torso;
    const by = p.y + p.h * 0.62;
    const bh = p.h * 0.1;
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
    const gy = h.y + (1 - 0.56) * h.h;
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
  // never blends in a neighbouring region (u wraps; v clamps).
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

  // Paint a dab where a raycast hit this avatar.
  dab(hit, r, color, spray = false) {
    const rect = this.rectFor(hit);
    if (!rect || !hit.uv) return;
    const g = this.ctx;
    const x = hit.uv.x * TEX;
    const y = (1 - hit.uv.y) * TEX;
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
    this.setDisguise(null);
    this.tex.dispose();
    this.material.dispose();
    this.skin.skeleton.dispose();
    if (this.tag) {
      this.tag.material.map.dispose();
      this.tag.material.dispose();
    }
  }
}

// Measure each pose once: first set the hips so its lowest point is on the floor, then its
// height (for cameras and collisions) and half-width/depth; and the same stuck flat to a surface
// (sh: length along the surface, sback: how far the root sits off the surface).
{
  const probe = new Avatar('probe', { name: '' });
  probe.j.aR3.remove(probe.blaster);
  const box = new THREE.Box3();
  const measure = (i, stuck) => {
    probe.setStuck(stuck);
    probe.setPose(i, true);
    probe.root.updateMatrixWorld(true);
    probe.skin.computeBoundingBox();
    return box.setFromObject(probe.body);
  };
  for (let i = 0; i < POSES.length; i++) {
    const p = POSES[i];
    for (const stuck of [false, true]) {
      const v = stuck ? p.svec : p.vec;
      if (stuck || !p.lie) v[HY] = REST_HIPS - measure(i, stuck).min.y / SCALE;
      else v[HY + 2] -= measure(i, false).min.y;
    }
    measure(i, false);
    p.h = Math.max(0.3, box.max.y);
    p.hx = Math.max(Math.abs(box.min.x), box.max.x);
    p.hz = Math.max(Math.abs(box.min.z), box.max.z);
    measure(i, true);
    p.sh = Math.max(0.3, box.max.y);
    p.sback = -box.min.z;
    p.sfront = box.max.z;
    p.shx = Math.max(Math.abs(box.min.x), box.max.x);
  }
  probe.dispose();
}
