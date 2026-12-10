// Color Splat characters: eight chunky, colourful critters that sit at the table.
// Each is built from simple shapes on the same rig (body, head, two arms, eyes), so the table
// can animate any of them: idle, blink, aim, flinch when splatted, slump when painted out.
import * as THREE from 'three';

export const CHARACTERS = [
  { name: 'Tango', kind: 'Fox', emoji: '🦊', color: '#ff8c42', blurb: 'Sly, speedy and very orange' },
  { name: 'Bloop', kind: 'Slime', emoji: '🫧', color: '#2ec4b6', blurb: 'Wobbly, bubbly, always sticky' },
  { name: 'Rosie', kind: 'Bunny', emoji: '🐰', color: '#f15bb5', blurb: 'Big ears, bigger nerve' },
  { name: 'Sprocket', kind: 'Robot', emoji: '🤖', color: '#ffca3a', blurb: 'Calculates every splat' },
  { name: 'Moss', kind: 'Frog', emoji: '🐸', color: '#8ac926', blurb: 'Calm as a lily pad' },
  { name: 'Inky', kind: 'Octopus', emoji: '🐙', color: '#9b5de5', blurb: 'Eight arms, zero fear' },
  { name: 'Cobalt', kind: 'Bear', emoji: '🐻', color: '#4361ee', blurb: 'Cosy beanie, cool head' },
  { name: 'Ember', kind: 'Dragon', emoji: '🐲', color: '#ff595e', blurb: 'Hot-headed and proud of it' },
];

const SEAT_Y = 0.5; // stool height
let PBR = false;
export function setCharacterPBR(v) {
  PBR = !!v;
}

const matCache = new Map();
function mat(color, o = {}) {
  const key = `${color}|${o.rough ?? ''}|${o.metal ?? ''}|${o.emissive ?? ''}|${o.opacity ?? ''}|${PBR}`;
  if (matCache.has(key)) return matCache.get(key);
  const base = { color };
  if (o.emissive) Object.assign(base, { emissive: o.emissive, emissiveIntensity: o.ei ?? 1 });
  if (o.opacity) Object.assign(base, { transparent: true, opacity: o.opacity });
  const m = PBR
    ? new THREE.MeshStandardMaterial({ ...base, roughness: o.rough ?? 0.55, metalness: o.metal ?? 0 })
    : new THREE.MeshLambertMaterial(base);
  matCache.set(key, m);
  return m;
}

const G = {
  sphere: new THREE.SphereGeometry(1, 24, 18),
  lowSphere: new THREE.SphereGeometry(1, 12, 9),
  cone: new THREE.ConeGeometry(1, 1, 16),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 16),
  box: new THREE.BoxGeometry(1, 1, 1),
  capsule: new THREE.CapsuleGeometry(1, 1, 6, 12),
  torus: new THREE.TorusGeometry(1, 0.22, 10, 24, Math.PI),
};

// One shape: geometry at unit size, scaled, placed and rotated.
function part(parent, geo, material, [x = 0, y = 0, z = 0] = [], [sx = 1, sy = sx, sz = sx] = [], [rx = 0, ry = 0, rz = 0] = []) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

// White eyes with dark pupils; returns the eye groups (scaled flat to blink).
function eyes(head, { x = 0.1, y = 0.04, z = 0.22, r = 0.075, pupil = 0.042, iris = null } = {}) {
  const out = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group();
    e.position.set(s * x, y, z);
    part(e, G.sphere, mat('#ffffff', { rough: 0.25 }), [0, 0, 0], [r, r, r * 0.8]);
    if (iris) part(e, G.sphere, mat(iris, { rough: 0.3 }), [0, 0, r * 0.62], [pupil * 1.35, pupil * 1.35, pupil * 0.5]);
    part(e, G.sphere, mat('#1b1530', { rough: 0.2 }), [0, 0, r * 0.7], [pupil, pupil, pupil * 0.6]);
    part(e, G.sphere, mat('#ffffff', { rough: 0.2 }), [pupil * 0.35, pupil * 0.4, r * 0.85], [pupil * 0.32]);
    head.add(e);
    out.push(e);
  }
  return out;
}

function arm(body, side, color, { len = 0.2, r = 0.072, hand = null } = {}) {
  const g = new THREE.Group();
  g.position.set(side * 0.27, 0.42, 0.04);
  part(g, G.capsule, mat(color), [0, -len / 2 - r * 0.3, 0], [r, len, r]);
  part(g, G.sphere, mat(hand || color), [0, -len - r * 0.6, 0], [r * 1.25]);
  g.rotation.set(-1.05, 0, side * -0.18); // resting forward, towards the table
  body.add(g);
  return g;
}

function stool(root, color) {
  part(root, G.cyl, mat(color, { rough: 0.5 }), [0, SEAT_Y - 0.04, 0], [0.27, 0.08, 0.27]);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    part(root, G.cyl, mat('#3b2f4a'), [Math.cos(a) * 0.17, (SEAT_Y - 0.08) / 2, Math.sin(a) * 0.17], [0.025, SEAT_Y - 0.08, 0.025], [Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12]);
  }
}

// ---------------------------------------------------------------- the eight builds
// Each fills: body (torso group), head (head group), arms, eyes, and returns the head radius.
const BUILDS = [
  // Tango the fox
  (c) => {
    const fur = '#ff8c42';
    const white = '#fff3e0';
    part(c.body, G.sphere, mat(fur), [0, 0.28, 0], [0.28, 0.3, 0.25]);
    part(c.body, G.sphere, mat(white), [0, 0.25, 0.12], [0.18, 0.22, 0.14]);
    part(c.head, G.sphere, mat(fur), [0, 0, 0], [0.27, 0.25, 0.26]);
    part(c.head, G.sphere, mat(white), [0, -0.08, 0.17], [0.15, 0.11, 0.15]);
    part(c.head, G.sphere, mat('#1b1530', { rough: 0.2 }), [0, -0.04, 0.32], [0.04, 0.033, 0.035]);
    for (const s of [-1, 1]) {
      part(c.head, G.cone, mat(fur), [s * 0.15, 0.27, -0.02], [0.1, 0.24, 0.07], [0, 0, s * -0.32]);
      part(c.head, G.cone, mat(white), [s * 0.145, 0.25, 0.015], [0.055, 0.15, 0.03], [0, 0, s * -0.32]);
      part(c.head, G.sphere, mat(white), [s * 0.2, -0.1, 0.12], [0.1, 0.07, 0.08]);
    }
    const tail = new THREE.Group();
    tail.position.set(0.12, 0.12, -0.22);
    tail.rotation.set(-0.7, 0.4, 0.3);
    part(tail, G.capsule, mat(fur), [0, 0.2, 0], [0.11, 0.3, 0.11]);
    part(tail, G.sphere, mat(white), [0, 0.42, 0], [0.11, 0.13, 0.11]);
    c.body.add(tail);
    c.eyes = eyes(c.head, { x: 0.1, y: 0.05, z: 0.2, iris: '#7b3f00' });
    c.arms = [arm(c.body, -1, fur, { hand: '#5c3317' }), arm(c.body, 1, fur, { hand: '#5c3317' })];
    return 0.27;
  },
  // Bloop the slime
  (c) => {
    const goo = mat('#2ec4b6', { rough: 0.12, opacity: 0.9 });
    part(c.body, G.sphere, goo, [0, 0.26, 0], [0.34, 0.3, 0.3]);
    part(c.head, G.sphere, goo, [0, -0.02, 0], [0.28, 0.27, 0.27]);
    part(c.head, G.cone, goo, [0.03, 0.29, -0.02], [0.08, 0.16, 0.08], [0, 0, -0.5]);
    for (const [x, y, z, r] of [[-0.12, 0.18, 0.2, 0.03], [0.2, 0.1, 0.15, 0.022], [-0.2, -0.05, 0.12, 0.018], [0.1, 0.3, 0.18, 0.02]]) {
      part(c.body, G.lowSphere, mat('#e6fffb', { rough: 0.1, opacity: 0.7 }), [x, y + 0.1, z], [r]);
    }
    part(c.head, G.sphere, mat('#14524a'), [0, -0.13, 0.23], [0.07, 0.035, 0.04]);
    c.eyes = eyes(c.head, { x: 0, y: 0.04, z: 0.2, r: 0.12, pupil: 0.065 });
    c.arms = [arm(c.body, -1, '#2ec4b6', { len: 0.14, r: 0.08 }), arm(c.body, 1, '#2ec4b6', { len: 0.14, r: 0.08 })];
    for (const a of c.arms) a.traverse((o) => { if (o.isMesh) o.material = goo; });
    return 0.27;
  },
  // Rosie the bunny
  (c) => {
    const fur = '#ff9ad5';
    const pale = '#ffe3f2';
    part(c.body, G.sphere, mat(fur), [0, 0.28, 0], [0.28, 0.3, 0.25]);
    part(c.body, G.sphere, mat(pale), [0, 0.25, 0.12], [0.18, 0.21, 0.14]);
    part(c.body, G.sphere, mat('#ffffff'), [0, 0.1, -0.26], [0.1]);
    part(c.head, G.sphere, mat(fur), [0, 0, 0], [0.27, 0.26, 0.25]);
    for (const s of [-1, 1]) {
      const ear = new THREE.Group();
      ear.position.set(s * 0.1, 0.2, -0.02);
      ear.rotation.set(-0.15, 0, s * -0.22);
      part(ear, G.capsule, mat(fur), [0, 0.2, 0], [0.065, 0.3, 0.05]);
      part(ear, G.capsule, mat('#f15bb5'), [0, 0.2, 0.03], [0.035, 0.24, 0.025]);
      c.head.add(ear);
      part(c.head, G.sphere, mat('#ff6fb5', { rough: 0.7 }), [s * 0.17, -0.08, 0.17], [0.06, 0.035, 0.03]);
    }
    part(c.head, G.sphere, mat(pale), [0, -0.09, 0.19], [0.11, 0.08, 0.08]);
    part(c.head, G.sphere, mat('#d63384'), [0, -0.05, 0.26], [0.035, 0.026, 0.025]);
    part(c.head, G.box, mat('#ffffff', { rough: 0.3 }), [0, -0.15, 0.24], [0.06, 0.05, 0.015]);
    c.eyes = eyes(c.head, { x: 0.1, y: 0.05, z: 0.2, iris: '#7c3aed' });
    c.arms = [arm(c.body, -1, fur, { hand: pale }), arm(c.body, 1, fur, { hand: pale })];
    return 0.26;
  },
  // Sprocket the robot
  (c) => {
    const shell = mat('#ffca3a', { rough: 0.35, metal: 0.25 });
    const steel = mat('#8d99ae', { rough: 0.35, metal: 0.6 });
    const glow = mat('#00f5d4', { emissive: '#00f5d4', ei: 1.2 });
    part(c.body, G.box, shell, [0, 0.27, 0], [0.46, 0.44, 0.36]);
    part(c.body, G.box, mat('#1b1530'), [0, 0.3, 0.181], [0.24, 0.16, 0.01]);
    for (let i = 0; i < 3; i++) part(c.body, G.sphere, mat(['#ff595e', '#00f5d4', '#ffca3a'][i], { emissive: ['#ff595e', '#00f5d4', '#ffca3a'][i], ei: 0.8 }), [-0.07 + i * 0.07, 0.3, 0.19], [0.022]);
    part(c.head, G.box, shell, [0, 0, 0], [0.5, 0.42, 0.42]);
    part(c.head, G.box, mat('#1b1530', { rough: 0.15 }), [0, 0, 0.212], [0.4, 0.28, 0.01]);
    c.eyes = [];
    for (const s of [-1, 1]) {
      const e = new THREE.Group();
      e.position.set(s * 0.09, 0.03, 0.22);
      part(e, G.box, glow, [0, 0, 0], [0.08, 0.1, 0.01]);
      c.head.add(e);
      c.eyes.push(e);
      part(c.head, G.cyl, steel, [s * 0.27, 0, 0], [0.07, 0.05, 0.07], [0, 0, Math.PI / 2]);
    }
    part(c.head, G.box, glow, [0, -0.08, 0.22], [0.14, 0.025, 0.01]);
    part(c.head, G.cyl, steel, [0, 0.27, 0], [0.015, 0.14, 0.015]);
    part(c.head, G.sphere, mat('#ff595e', { emissive: '#ff595e', ei: 0.9 }), [0, 0.36, 0], [0.045]);
    c.arms = [arm(c.body, -1, '#8d99ae', { r: 0.06, hand: '#ffca3a' }), arm(c.body, 1, '#8d99ae', { r: 0.06, hand: '#ffca3a' })];
    for (const a of c.arms) a.children[0].material = steel;
    return 0.3;
  },
  // Moss the frog
  (c) => {
    const skin = '#8ac926';
    const belly = '#e9f5c9';
    part(c.body, G.sphere, mat(skin), [0, 0.27, 0], [0.3, 0.29, 0.26]);
    part(c.body, G.sphere, mat(belly), [0, 0.24, 0.12], [0.2, 0.21, 0.15]);
    part(c.head, G.sphere, mat(skin), [0, -0.03, 0], [0.32, 0.21, 0.27]);
    for (const s of [-1, 1]) {
      part(c.head, G.sphere, mat(skin), [s * 0.14, 0.13, 0.06], [0.11]);
      part(c.head, G.sphere, mat('#ff8fa3', { rough: 0.7 }), [s * 0.2, -0.07, 0.19], [0.05, 0.03, 0.02]);
    }
    part(c.head, G.torus, mat('#2b5d0f'), [0, -0.06, 0.235], [0.12, 0.1, 0.1], [0, 0, Math.PI]);
    c.eyes = eyes(c.head, { x: 0.14, y: 0.15, z: 0.13, r: 0.085, pupil: 0.045 });
    c.arms = [arm(c.body, -1, skin), arm(c.body, 1, skin)];
    return 0.27;
  },
  // Inky the octopus
  (c) => {
    const ink = '#9b5de5';
    const spot = '#c8a2ff';
    part(c.body, G.sphere, mat(ink), [0, 0.22, 0], [0.27, 0.24, 0.25]);
    part(c.head, G.sphere, mat(ink), [0, 0.06, -0.02], [0.28, 0.34, 0.28]);
    for (const [x, y, z, r] of [[-0.14, 0.28, 0.17, 0.035], [0.1, 0.32, 0.18, 0.028], [0.2, 0.16, 0.16, 0.03], [-0.04, 0.37, 0.12, 0.025], [-0.22, 0.12, 0.13, 0.026]]) {
      part(c.head, G.lowSphere, mat(spot), [x, y, z], [r, r, r * 0.4]);
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const t = new THREE.Group();
      t.position.set(Math.cos(a) * 0.2, 0.04, Math.sin(a) * 0.18);
      t.rotation.set(Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2);
      part(t, G.capsule, mat(ink), [0, -0.12, 0], [0.055, 0.2, 0.055]);
      c.body.add(t);
    }
    part(c.head, G.sphere, mat('#3c096c'), [0, -0.12, 0.24], [0.05, 0.03, 0.03]);
    c.eyes = eyes(c.head, { x: 0.11, y: -0.01, z: 0.22, r: 0.085, pupil: 0.048 });
    c.arms = [arm(c.body, -1, ink, { len: 0.26, r: 0.06, hand: spot }), arm(c.body, 1, ink, { len: 0.26, r: 0.06, hand: spot })];
    return 0.29;
  },
  // Cobalt the bear
  (c) => {
    const fur = '#4361ee';
    const pale = '#c8d4ff';
    part(c.body, G.sphere, mat(fur), [0, 0.28, 0], [0.31, 0.31, 0.27]);
    part(c.body, G.sphere, mat(pale), [0, 0.25, 0.13], [0.19, 0.21, 0.14]);
    part(c.head, G.sphere, mat(fur), [0, 0, 0], [0.28, 0.26, 0.26]);
    for (const s of [-1, 1]) {
      part(c.head, G.sphere, mat(fur), [s * 0.21, 0.13, -0.02], [0.085, 0.085, 0.06]);
      part(c.head, G.sphere, mat(pale), [s * 0.21, 0.13, 0.02], [0.05, 0.05, 0.03]);
    }
    part(c.head, G.sphere, mat(pale), [0, -0.09, 0.19], [0.12, 0.09, 0.09]);
    part(c.head, G.sphere, mat('#1b1530', { rough: 0.2 }), [0, -0.05, 0.27], [0.045, 0.032, 0.03]);
    // beanie
    const hat = new THREE.Group();
    hat.position.set(0, 0.1, -0.01);
    hat.rotation.x = -0.12;
    part(hat, new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat('#ffd166', { rough: 0.9 }), [0, 0.02, 0], [0.285, 0.24, 0.275]);
    part(hat, G.cyl, mat('#ef476f', { rough: 0.9 }), [0, 0.03, 0], [0.29, 0.06, 0.28]);
    part(hat, G.sphere, mat('#ef476f', { rough: 0.95 }), [0, 0.28, 0], [0.065]);
    c.head.add(hat);
    c.eyes = eyes(c.head, { x: 0.1, y: 0.03, z: 0.21, r: 0.065, pupil: 0.04 });
    c.arms = [arm(c.body, -1, fur, { r: 0.08 }), arm(c.body, 1, fur, { r: 0.08 })];
    return 0.27;
  },
  // Ember the dragon
  (c) => {
    const scale = '#ff595e';
    const gold = '#ffd166';
    const horn = '#fff3c4';
    part(c.body, G.sphere, mat(scale), [0, 0.28, 0], [0.28, 0.3, 0.25]);
    part(c.body, G.sphere, mat(gold), [0, 0.25, 0.12], [0.17, 0.22, 0.14]);
    for (let i = 0; i < 3; i++) part(c.body, G.box, mat('#f4a261'), [0, 0.15 + i * 0.1, 0.255], [0.16 - i * 0.02, 0.012, 0.02]);
    part(c.head, G.sphere, mat(scale), [0, 0, 0], [0.26, 0.25, 0.25]);
    part(c.head, G.sphere, mat(scale), [0, -0.07, 0.17], [0.16, 0.11, 0.15]);
    for (const s of [-1, 1]) {
      part(c.head, G.sphere, mat('#7a1a1f'), [s * 0.05, -0.05, 0.31], [0.018]);
      part(c.head, G.cone, mat(horn, { rough: 0.4 }), [s * 0.13, 0.24, -0.06], [0.045, 0.16, 0.045], [-0.5, 0, s * -0.35]);
      const wing = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.32, 0.22), new THREE.Vector2(0.26, -0.02), new THREE.Vector2(0.3, -0.12), new THREE.Vector2(0.06, -0.08)])), mat('#ff924c', { rough: 0.6 }));
      wing.material.side = THREE.DoubleSide;
      wing.position.set(s * 0.12, 0.38, -0.18);
      wing.rotation.set(0.2, s > 0 ? -0.5 : Math.PI + 0.5, 0);
      wing.castShadow = true;
      c.body.add(wing);
    }
    for (let i = 0; i < 4; i++) part(c.head, G.cone, mat(gold, { rough: 0.5 }), [0, 0.26 - i * 0.07, -0.1 - i * 0.06], [0.035, 0.09, 0.035], [-0.6 - i * 0.35, 0, 0]);
    const tail = new THREE.Group();
    tail.position.set(-0.1, 0.08, -0.24);
    tail.rotation.set(-1.0, -0.5, 0);
    part(tail, G.capsule, mat(scale), [0, 0.18, 0], [0.08, 0.28, 0.08]);
    part(tail, G.cone, mat(gold), [0, 0.4, 0], [0.07, 0.12, 0.04]);
    c.body.add(tail);
    c.eyes = eyes(c.head, { x: 0.1, y: 0.06, z: 0.19, r: 0.07, iris: '#f77f00' });
    c.arms = [arm(c.body, -1, scale, { hand: gold }), arm(c.body, 1, scale, { hand: gold })];
    return 0.26;
  },
];

// ---------------------------------------------------------------- the rig
const _ray = new THREE.Raycaster();
const _v = new THREE.Vector3();
const _n = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _up = new THREE.Vector3(0, 0, 1);
const paintMats = new Map();

export class Character {
  constructor(index, { withStool = true } = {}) {
    this.index = ((index % CHARACTERS.length) + CHARACTERS.length) % CHARACTERS.length;
    this.def = CHARACTERS[this.index];
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.body.position.y = SEAT_Y;
    this.head = new THREE.Group();
    this.head.position.y = 0.78;
    this.body.add(this.head);
    this.root.add(this.body);
    this.eyes = [];
    this.arms = [];
    this.headR = BUILDS[this.index](this);
    if (withStool) stool(this.root, this.def.color);
    this.phase = Math.random() * 10;
    this.blinkAt = 1 + Math.random() * 3;
    this.blinkT = 0;
    this.react = null; // { kind, t }
    this.aiming = 0; // 0..1 arms raised to hold the splatter
    this.aimWant = 0;
    this.out = 0;
    this.outWant = 0;
    this.lookYaw = 0;
    this.lookWant = 0;
    this.blobs = [];
  }

  // Head height above the root (for name tags and aiming).
  get headY() {
    return SEAT_Y + 0.78;
  }

  // Turn the head towards a world point (yaw only, limited).
  lookAt(p) {
    _v.copy(p);
    this.root.worldToLocal(_v);
    this.lookWant = Math.max(-1.1, Math.min(1.1, Math.atan2(_v.x, _v.z)));
  }

  lookAhead() {
    this.lookWant = 0;
  }

  setAiming(on) {
    this.aimWant = on ? 1 : 0;
  }

  setOut(on) {
    this.outWant = on ? 1 : 0;
  }

  flinch(kind) {
    this.react = { kind, t: 0 };
  }

  // Paint blobs where a pod hit: n blobs on the head and body, facing roughly `from` (world).
  splat(color, n = 5, from = null) {
    if (!paintMats.has(color)) paintMats.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0 }));
    const m = paintMats.get(color);
    const targets = [];
    this.head.traverse((o) => { if (o.isMesh) targets.push(o); });
    const bodyMeshes = [];
    this.body.children.forEach((o) => { if (o.isMesh) bodyMeshes.push(o); });
    let toward = null;
    if (from) {
      toward = this.root.worldToLocal(from.clone()).setY(0).normalize();
    }
    for (let i = 0; i < n; i++) {
      const onHead = i % 3 !== 2;
      const group = onHead ? this.head : this.body;
      const meshes = onHead ? targets : bodyMeshes;
      const centre = onHead ? new THREE.Vector3(0, 0, 0) : new THREE.Vector3(0, 0.28, 0);
      const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.9 - 0.2, Math.random() * 0.8 + 0.2);
      if (toward) dir.add(toward.clone().multiplyScalar(0.9));
      dir.normalize();
      group.updateWorldMatrix(true, true);
      const o = group.localToWorld(centre.clone().addScaledVector(dir, 1.2));
      const c = group.localToWorld(centre.clone());
      _ray.set(o, c.sub(o).normalize());
      const hit = _ray.intersectObjects(meshes, false)[0];
      if (!hit) continue;
      const p = group.worldToLocal(hit.point.clone());
      _n.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
      _q.copy(group.getWorldQuaternion(new THREE.Quaternion())).invert();
      _n.applyQuaternion(_q).normalize();
      const r = 0.045 + Math.random() * 0.05;
      const blob = new THREE.Mesh(G.lowSphere, m);
      blob.position.copy(p).addScaledVector(_n, 0.004);
      blob.quaternion.setFromUnitVectors(_up, _n);
      blob.scale.set(r, r * (0.8 + Math.random() * 0.4), r * 0.28);
      blob.castShadow = false;
      group.add(blob);
      this.blobs.push(blob);
      // a drip running down
      if (Math.random() < 0.5) {
        const d = new THREE.Mesh(G.lowSphere, m);
        d.position.copy(blob.position).add(new THREE.Vector3(0, -r * 0.9, 0));
        d.quaternion.copy(blob.quaternion);
        d.scale.set(r * 0.3, r * 0.7, r * 0.2);
        group.add(d);
        this.blobs.push(d);
      }
    }
  }

  clearSplats() {
    for (const b of this.blobs) b.removeFromParent();
    this.blobs = [];
  }

  update(dt, t) {
    const k = 1 - Math.exp(-dt * 8);
    this.aiming += (this.aimWant - this.aiming) * k;
    this.out += (this.outWant - this.out) * (1 - Math.exp(-dt * 4));
    this.lookYaw += (this.lookWant - this.lookYaw) * (1 - Math.exp(-dt * 5));
    const ph = this.phase;
    const breathe = Math.sin(t * 2.1 + ph);
    this.body.position.y = SEAT_Y + breathe * 0.008 - this.out * 0.06;
    this.body.scale.set(1 + breathe * 0.012, 1 - breathe * 0.01, 1);
    this.body.rotation.x = this.out * 0.32;
    this.head.rotation.set(this.out * 0.45, this.lookYaw * (1 - this.out), Math.sin(t * 0.9 + ph) * 0.05 * (1 - this.out));

    // reactions
    let hop = 0;
    if (this.react) {
      const r = this.react;
      r.t += dt;
      const e = Math.max(0, 1 - r.t / 0.9);
      if (r.kind === 'hit') {
        this.head.rotation.x -= Math.sin(r.t * 18) * 0.35 * e;
        this.body.position.x = Math.sin(r.t * 40) * 0.025 * e;
      } else if (r.kind === 'dud') {
        hop = Math.sin(Math.min(1, r.t / 0.5) * Math.PI) * 0.06;
      } else if (r.kind === 'cheer') {
        hop = Math.abs(Math.sin(r.t * 7)) * 0.1 * Math.max(0, 1 - r.t / 2.4);
      }
      if (r.t > (r.kind === 'cheer' ? 2.4 : 1)) {
        this.react = null;
        this.body.position.x = 0;
      }
    }
    this.body.position.y += hop;

    // arms: rest on the table, come up to hold the splatter, flop when out
    const cheer = this.react && this.react.kind === 'cheer' ? 1 : 0;
    this.arms.forEach((a, i) => {
      const s = i === 0 ? -1 : 1;
      const rest = -1.05;
      const hold = -1.45;
      a.rotation.x = rest + (hold - rest) * this.aiming + this.out * 0.9 - cheer * 1.9 + Math.sin(t * 1.7 + ph + i) * 0.03;
      a.rotation.z = s * (-0.18 + this.aiming * 0.22 - cheer * 0.5);
    });

    // blink (closed while painted out)
    this.blinkAt -= dt;
    if (this.blinkAt <= 0) {
      this.blinkT = 0.13;
      this.blinkAt = 2 + Math.random() * 4;
    }
    this.blinkT = Math.max(0, this.blinkT - dt);
    const open = this.out > 0.5 ? 0.12 : this.blinkT > 0 ? 0.12 : 1;
    for (const e of this.eyes) e.scale.y += (open - e.scale.y) * Math.min(1, dt * 30);
  }

  dispose() {
    this.clearSplats();
    this.root.removeFromParent();
  }
}

// Portraits of every character for the lobby picker, as data URLs. Uses its own small
// renderer (once), so it never disturbs the game view.
let thumbs = null;
export function characterThumbs(size = 168) {
  if (thumbs) return thumbs;
  try {
    const canvas = document.createElement('canvas');
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setPixelRatio(1);
    r.setSize(size, size, false);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NeutralToneMapping;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x9f8f8f, 2.6));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(1.5, 3, 3);
    scene.add(sun);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
    cam.position.set(0.55, 1.42, 2.05);
    cam.lookAt(0, 1.06, 0);
    thumbs = CHARACTERS.map((_, i) => {
      const c = new Character(i, { withStool: false });
      c.root.rotation.y = 0.18;
      c.update(0.016, 1);
      scene.add(c.root);
      r.render(scene, cam);
      const url = canvas.toDataURL('image/png');
      scene.remove(c.root);
      return url;
    });
    r.dispose();
    r.forceContextLoss();
  } catch {
    thumbs = CHARACTERS.map(() => '');
  }
  return thumbs;
}
