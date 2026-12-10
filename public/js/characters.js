// Black Roulette characters: eight grim regulars of the crypt table.
// Each is built from simple shapes on the same rig (body, head, two arms, eyes), so the table can
// animate any of them: idle, fidget (more when the cylinder runs low), blink, aim, cower when a gun
// points at them, flinch when shot, and fall off the stool when slain. `voice` pitches their cries.
import * as THREE from 'three';

export const CHARACTERS = [
  { name: 'Mortis', voice: 0.95, kind: 'Skeleton', emoji: '💀', color: '#cfc6b0', blurb: 'Nothing left to lose but bones' },
  { name: 'Vesper', voice: 0.85, kind: 'Vampire', emoji: '🧛', color: '#9b1422', blurb: 'Old money, older thirst' },
  { name: 'Morrow', voice: 0.8, kind: 'Plague Doctor', emoji: '⚗️', color: '#8a6440', blurb: 'Prescribes lead, by the round' },
  { name: 'Agatha', voice: 1.3, kind: 'Witch', emoji: '🧙', color: '#5f8a46', blurb: 'Reads the cylinder like tea leaves' },
  { name: 'Grim', voice: 0.68, kind: 'Hooded One', emoji: '🌑', color: '#5a2f73', blurb: 'Nobody has seen the face. Nobody.' },
  { name: 'Gristle', voice: 0.74, kind: 'Ghoul', emoji: '🧟', color: '#7d8f4a', blurb: "Died once already. Didn't take." },
  { name: 'Cinder', voice: 1.55, kind: 'Imp', emoji: '😈', color: '#d0391f', blurb: 'Small, horned and hungry for chaos' },
  { name: 'Sable', voice: 0.72, kind: 'Dark Knight', emoji: '⚔️', color: '#6c7384', blurb: 'Sworn to the table. Forever.' },
];

const SEAT_Y = 0.5; // stool height
const LIE_Y = 0.3; // where the body ends up when it lies on the floor
// The death fall: thrown back by the shot, off the stool, onto the floor (seconds from the shot).
export const DIE_LAND = 0.74; // when the body hits the floor
const DIE_END = 4;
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
  ring: new THREE.TorusGeometry(1, 0.18, 8, 28),
  cap: new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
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

// Glowing eyes (no whites): returns the eye groups, like eyes() does.
function glowEyes(head, { x = 0.09, y = 0.03, z = 0.22, r = 0.03, sy = 1, color = '#ff3020', ei = 2.4 } = {}) {
  const out = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group();
    e.position.set(s * x, y, z);
    part(e, G.lowSphere, mat(color, { emissive: color, ei }), [0, 0, 0], [r, r * sy, r * 0.6]);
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
  const cushion = new THREE.Color(color).lerp(new THREE.Color('#120a0a'), 0.55);
  part(root, G.cyl, mat('#2a1a11', { rough: 0.7 }), [0, SEAT_Y - 0.06, 0], [0.28, 0.06, 0.28]);
  part(root, G.cyl, mat(`#${cushion.getHexString()}`, { rough: 0.95 }), [0, SEAT_Y - 0.015, 0], [0.24, 0.035, 0.24]);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    part(root, G.cyl, mat('#1c1b1d', { rough: 0.45, metal: 0.7 }), [Math.cos(a) * 0.18, (SEAT_Y - 0.08) / 2, Math.sin(a) * 0.18], [0.022, SEAT_Y - 0.08, 0.022], [Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12]);
  }
}

// ---------------------------------------------------------------- the eight builds
// Each fills: body (torso group), head (head group), arms, eyes, and returns the head radius.
const BUILDS = [
  // Mortis the skeleton: a skull in a tattered cowl, ribs showing through the robe
  (c) => {
    const bone = mat('#d9d0b8', { rough: 0.7 });
    const robe = mat('#2a2326', { rough: 0.95 });
    const hole = mat('#0a0606', { rough: 0.9 });
    part(c.body, G.sphere, robe, [0, 0.27, 0], [0.29, 0.31, 0.25]);
    part(c.body, G.capsule, bone, [0, 0.33, 0.215], [0.018, 0.15, 0.018]);
    for (let i = 0; i < 3; i++) {
      const r = 0.16 - i * 0.012;
      part(c.body, G.torus, bone, [0, 0.43 - i * 0.075, 0.07], [r, r, 0.09], [Math.PI / 2, 0, 0]);
    }
    part(c.head, G.sphere, robe, [0, 0.03, -0.07], [0.3, 0.31, 0.27]);
    part(c.head, G.sphere, bone, [0, 0.03, 0.03], [0.23, 0.24, 0.22]);
    part(c.head, G.box, bone, [0, -0.16, 0.09], [0.15, 0.07, 0.13]);
    part(c.head, G.box, hole, [0, -0.13, 0.157], [0.12, 0.012, 0.01]);
    for (let i = -2; i <= 2; i++) part(c.head, G.box, hole, [i * 0.024, -0.15, 0.157], [0.005, 0.04, 0.01]);
    for (const sx of [-1, 1]) part(c.head, G.sphere, hole, [sx * 0.08, 0.04, 0.215], [0.06, 0.065, 0.03]);
    part(c.head, G.sphere, hole, [0, -0.05, 0.235], [0.022, 0.032, 0.015]);
    c.eyes = glowEyes(c.head, { x: 0.08, y: 0.04, z: 0.236, r: 0.018, color: '#ff3a20' });
    c.arms = [arm(c.body, -1, '#2a2326', { r: 0.066, hand: '#d9d0b8' }), arm(c.body, 1, '#2a2326', { r: 0.066, hand: '#d9d0b8' })];
    return 0.26;
  },
  // Vesper the vampire: pale, slicked hair with a widow's peak, high-collared cape lined in red
  (c) => {
    const skin = mat('#c9c3cf', { rough: 0.5 });
    const suit = mat('#1a161b', { rough: 0.8 });
    const cape = mat('#121014', { rough: 0.8 });
    const lining = mat('#7a0a14', { rough: 0.6 });
    const hair = mat('#0d0b0e', { rough: 0.45 });
    part(c.body, G.sphere, suit, [0, 0.28, 0], [0.28, 0.3, 0.25]);
    part(c.body, G.box, mat('#e8e2d8'), [0, 0.37, 0.2], [0.09, 0.15, 0.04], [0.28, 0, 0]);
    part(c.body, G.sphere, mat('#b0141f', { rough: 0.2, emissive: '#5a0008', ei: 0.6 }), [0, 0.46, 0.225], [0.035, 0.03, 0.02]);
    part(c.body, G.cone, cape, [0, 0.3, -0.1], [0.36, 0.68, 0.26]);
    for (const sx of [-1, 1]) {
      part(c.body, G.box, cape, [sx * 0.15, 0.66, -0.08], [0.2, 0.34, 0.03], [-0.25, sx * 0.55, sx * -0.3]);
      part(c.body, G.box, lining, [sx * 0.145, 0.66, -0.06], [0.18, 0.3, 0.01], [-0.25, sx * 0.55, sx * -0.3]);
    }
    part(c.head, G.sphere, skin, [0, 0, 0], [0.24, 0.27, 0.24]);
    part(c.head, G.cap, hair, [0, 0.01, -0.01], [0.255, 0.28, 0.255], [-0.5, 0, 0]);
    part(c.head, G.cone, hair, [0, 0.15, 0.205], [0.05, 0.1, 0.03], [Math.PI - 0.3, 0, 0]);
    for (const sx of [-1, 1]) {
      part(c.head, G.cone, skin, [sx * 0.235, 0.03, -0.01], [0.035, 0.12, 0.025], [0, 0, sx * -1.25]);
      part(c.head, G.box, hair, [sx * 0.085, 0.09, 0.215], [0.08, 0.016, 0.02], [0, 0, sx * -0.3]);
      part(c.head, G.cone, mat('#f4f0e6'), [sx * 0.03, -0.125, 0.215], [0.011, 0.035, 0.011], [Math.PI, 0, 0]);
    }
    part(c.head, G.box, mat('#3a0a10'), [0, -0.1, 0.225], [0.09, 0.012, 0.01]);
    c.eyes = glowEyes(c.head, { x: 0.085, y: 0.03, z: 0.21, r: 0.03, sy: 0.55, color: '#e0102a' });
    c.arms = [arm(c.body, -1, '#1a161b', { hand: '#c9c3cf' }), arm(c.body, 1, '#1a161b', { hand: '#c9c3cf' })];
    return 0.26;
  },
  // Morrow the plague doctor: beaked leather mask, round goggles, wide-brimmed hat
  (c) => {
    const coat = mat('#1c1a17', { rough: 0.9 });
    const leather = mat('#6b4a2e', { rough: 0.6 });
    const glass = mat('#0f1c1c', { rough: 0.05, metal: 0.5 });
    const brass = mat('#8a6a30', { rough: 0.35, metal: 0.8 });
    part(c.body, G.sphere, coat, [0, 0.27, 0], [0.3, 0.31, 0.26]);
    part(c.body, G.cyl, leather, [0, 0.2, 0], [0.296, 0.045, 0.26]);
    part(c.body, G.box, brass, [0, 0.2, 0.26], [0.05, 0.036, 0.012]);
    for (let i = 0; i < 3; i++) part(c.body, G.sphere, brass, [0, 0.44 - i * 0.08, 0.235], [0.014]);
    part(c.head, G.sphere, leather, [0, 0, 0], [0.25, 0.25, 0.24]);
    part(c.head, G.cone, leather, [0, -0.07, 0.36], [0.08, 0.36, 0.066], [Math.PI / 2 + 0.35, 0, 0]);
    part(c.head, G.box, mat('#3a2716'), [0, -0.02, 0.36], [0.006, 0.006, 0.3], [0.35, 0, 0]);
    for (const sx of [-1, 1]) {
      part(c.head, G.cyl, brass, [sx * 0.09, 0.05, 0.21], [0.058, 0.04, 0.058], [Math.PI / 2, 0, 0]);
      part(c.head, G.cyl, glass, [sx * 0.09, 0.05, 0.232], [0.046, 0.008, 0.046], [Math.PI / 2, 0, 0]);
    }
    c.eyes = glowEyes(c.head, { x: 0.09, y: 0.05, z: 0.238, r: 0.016, color: '#9fe8d0', ei: 1.4 });
    part(c.head, G.cyl, coat, [0, 0.2, -0.01], [0.31, 0.02, 0.31]);
    part(c.head, G.cyl, coat, [0, 0.29, -0.01], [0.18, 0.18, 0.18]);
    part(c.head, G.cyl, leather, [0, 0.23, -0.01], [0.185, 0.04, 0.185]);
    c.arms = [arm(c.body, -1, '#1c1a17', { hand: '#3a2a1c' }), arm(c.body, 1, '#1c1a17', { hand: '#3a2a1c' })];
    return 0.25;
  },
  // Agatha the witch: green-grey skin, hooked nose, stringy hair, a crooked pointed hat
  (c) => {
    const skin = mat('#8fae7c', { rough: 0.7 });
    const robe = mat('#2a1838', { rough: 0.9 });
    const hatM = mat('#17111c', { rough: 0.85 });
    const hair = mat('#55555c', { rough: 0.95 });
    part(c.body, G.sphere, robe, [0, 0.27, 0], [0.29, 0.31, 0.25]);
    part(c.body, G.sphere, mat('#7fff6a', { emissive: '#3aff40', ei: 1.4 }), [0, 0.42, 0.225], [0.03]);
    part(c.head, G.sphere, hair, [0, -0.03, -0.07], [0.26, 0.3, 0.2]);
    for (const sx of [-1, 1]) part(c.head, G.capsule, hair, [sx * 0.2, -0.14, -0.02], [0.05, 0.22, 0.05], [0.1, 0, sx * 0.15]);
    part(c.head, G.sphere, skin, [0, 0, 0], [0.23, 0.26, 0.23]);
    part(c.head, G.cone, skin, [0, -0.03, 0.27], [0.04, 0.14, 0.04], [Math.PI / 2 + 0.5, 0, 0]);
    part(c.head, G.sphere, mat('#4a6a3a'), [0.022, -0.06, 0.3], [0.013]);
    part(c.head, G.cone, skin, [0, -0.2, 0.12], [0.06, 0.12, 0.05], [2.6, 0, 0]);
    part(c.head, G.box, mat('#1a0f12'), [0, -0.11, 0.215], [0.1, 0.014, 0.01], [0, 0, 0.12]);
    c.eyes = glowEyes(c.head, { x: 0.085, y: 0.05, z: 0.205, r: 0.028, sy: 0.8, color: '#e8ff5a', ei: 1.8 });
    const hat = new THREE.Group();
    hat.position.set(0, 0.17, -0.02);
    hat.rotation.x = -0.18;
    part(hat, G.cyl, hatM, [0, 0, 0], [0.34, 0.018, 0.34]);
    part(hat, G.cone, hatM, [0, 0.21, 0], [0.22, 0.42, 0.22]);
    part(hat, G.cone, hatM, [0, 0.45, -0.06], [0.07, 0.16, 0.07], [-0.9, 0, 0]);
    part(hat, G.cyl, mat('#4a1f63', { rough: 0.8 }), [0, 0.035, 0], [0.214, 0.05, 0.214]);
    part(hat, G.box, mat('#8a6a30', { rough: 0.35, metal: 0.8 }), [0, 0.035, 0.212], [0.06, 0.045, 0.012]);
    c.head.add(hat);
    c.arms = [arm(c.body, -1, '#2a1838', { hand: '#8fae7c' }), arm(c.body, 1, '#2a1838', { hand: '#8fae7c' })];
    return 0.26;
  },
  // Grim the hooded one: a deep hood with nothing inside but two embers for eyes
  (c) => {
    const robe = mat('#2b1736', { rough: 0.95 });
    const trim = mat('#6e5428', { rough: 0.5, metal: 0.6 });
    const voidM = mat('#020102', { rough: 1 });
    part(c.body, G.cone, robe, [0, 0.2, 0], [0.36, 0.46, 0.32]);
    part(c.body, G.sphere, robe, [0, 0.3, 0], [0.29, 0.3, 0.25]);
    part(c.body, G.cyl, trim, [0, 0.2, 0], [0.3, 0.025, 0.27]);
    part(c.body, G.ring, trim, [0, 0.43, 0.235], [0.04, 0.04, 0.04]);
    part(c.head, G.sphere, robe, [0, 0.03, -0.03], [0.3, 0.31, 0.31]);
    part(c.head, G.cone, robe, [0, 0.26, -0.13], [0.12, 0.22, 0.12], [-0.7, 0, 0]);
    part(c.head, G.ring, robe, [0, -0.01, 0.245], [0.18, 0.21, 0.3]);
    part(c.head, G.sphere, voidM, [0, -0.01, 0.16], [0.18, 0.2, 0.1]);
    c.eyes = glowEyes(c.head, { x: 0.065, y: 0.01, z: 0.255, r: 0.028, sy: 0.6, color: '#ffae1a' });
    c.arms = [arm(c.body, -1, '#2b1736', { r: 0.08, hand: '#cfc6b0' }), arm(c.body, 1, '#2b1736', { r: 0.08, hand: '#cfc6b0' })];
    return 0.29;
  },
  // Gristle the ghoul: rotting skin, a stitched mouth and a stitched scalp, a torn shirt
  (c) => {
    const skin = mat('#7d8f5a', { rough: 0.8 });
    const dark = mat('#34411f', { rough: 0.9 });
    const thread = mat('#1a120c');
    part(c.body, G.sphere, mat('#4a3f35', { rough: 1 }), [0, 0.27, 0], [0.3, 0.3, 0.26]);
    part(c.body, G.sphere, skin, [0.08, 0.3, 0.17], [0.13, 0.15, 0.09]);
    for (let i = 0; i < 4; i++) part(c.body, G.box, thread, [0.08 + (i - 1.5) * 0.035, 0.3, 0.258], [0.006, 0.05, 0.006]);
    part(c.body, G.box, thread, [0.08, 0.3, 0.258], [0.13, 0.006, 0.006]);
    part(c.head, G.sphere, skin, [0, -0.01, 0], [0.27, 0.25, 0.25], [0, 0, 0.12]);
    for (const sx of [-1, 1]) part(c.head, G.sphere, dark, [sx * 0.09, 0.04, 0.19], [0.075, 0.07, 0.05]);
    c.eyes = eyes(c.head, { x: 0.09, y: 0.04, z: 0.205, r: 0.058, pupil: 0.016, iris: '#c8c040' });
    part(c.head, G.box, thread, [0, -0.11, 0.225], [0.15, 0.012, 0.01]);
    for (let i = -2; i <= 2; i++) part(c.head, G.box, thread, [i * 0.03, -0.11, 0.228], [0.006, 0.045, 0.008]);
    part(c.head, G.box, thread, [0.04, 0.2, 0.1], [0.012, 0.012, 0.22], [-0.6, 0.2, 0]);
    for (let i = 0; i < 4; i++) part(c.head, G.box, thread, [0.04 - 0.013 + (i % 2) * 0.026, 0.2 - i * 0.03, 0.04 + i * 0.045], [0.03, 0.006, 0.006], [-0.6, 0.2, 0]);
    for (const [x, z, r] of [[-0.12, -0.02, 0.5], [-0.05, -0.08, -0.2], [0.13, -0.05, -0.6]]) part(c.head, G.cone, dark, [x, 0.22, z], [0.03, 0.1, 0.03], [r * 0.4, 0, r]);
    c.arms = [arm(c.body, -1, '#4a3f35', { len: 0.24, hand: '#7d8f5a' }), arm(c.body, 1, '#4a3f35', { len: 0.24, hand: '#7d8f5a' })];
    return 0.27;
  },
  // Cinder the imp: red skin, curling horns, yellow eyes, bat wings and a spaded tail
  (c) => {
    const skin = mat('#b3261e', { rough: 0.6 });
    const dark = mat('#6e140f', { rough: 0.7 });
    const horn = mat('#2a2220', { rough: 0.4 });
    part(c.body, G.sphere, skin, [0, 0.27, 0], [0.27, 0.3, 0.24]);
    part(c.body, G.sphere, dark, [0, 0.24, 0.12], [0.17, 0.2, 0.13]);
    part(c.head, G.sphere, skin, [0, 0, 0], [0.27, 0.25, 0.25]);
    for (const sx of [-1, 1]) {
      part(c.head, G.cone, horn, [sx * 0.15, 0.24, -0.02], [0.055, 0.2, 0.055], [-0.3, 0, sx * -0.5]);
      part(c.head, G.cone, horn, [sx * 0.235, 0.36, -0.08], [0.032, 0.13, 0.032], [-0.6, 0, sx * -1.1]);
      part(c.head, G.cone, skin, [sx * 0.25, 0.04, -0.02], [0.04, 0.14, 0.03], [0, 0, sx * -1.2]);
      part(c.head, G.box, dark, [sx * 0.09, 0.11, 0.215], [0.1, 0.025, 0.03], [0, 0, sx * 0.35]);
      part(c.head, G.cone, mat('#f4f0e6'), [sx * 0.045, -0.12, 0.215], [0.012, 0.035, 0.012], [Math.PI, 0, 0]);
      const wing = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.14, 0.26), new THREE.Vector2(0.34, 0.2), new THREE.Vector2(0.27, 0.08), new THREE.Vector2(0.32, -0.04), new THREE.Vector2(0.2, -0.02), new THREE.Vector2(0.18, -0.12), new THREE.Vector2(0.05, -0.06)])), mat('#4a0d0a', { rough: 0.7 }));
      wing.material.side = THREE.DoubleSide;
      wing.position.set(sx * 0.12, 0.4, -0.17);
      wing.rotation.set(0.2, sx > 0 ? -0.5 : Math.PI + 0.5, 0);
      wing.castShadow = true;
      c.body.add(wing);
    }
    part(c.head, G.torus, mat('#1a0505'), [0, -0.075, 0.225], [0.09, 0.06, 0.06], [0, 0, Math.PI]);
    c.eyes = glowEyes(c.head, { x: 0.09, y: 0.04, z: 0.21, r: 0.038, sy: 0.7, color: '#ffd200', ei: 2 });
    const tail = new THREE.Group();
    tail.position.set(-0.08, 0.06, -0.22);
    tail.rotation.set(-1.0, -0.5, 0);
    part(tail, G.capsule, skin, [0, 0.18, 0], [0.035, 0.3, 0.035]);
    part(tail, G.cone, dark, [0, 0.4, 0], [0.07, 0.12, 0.02]);
    c.body.add(tail);
    c.arms = [arm(c.body, -1, '#b3261e', { hand: '#6e140f' }), arm(c.body, 1, '#b3261e', { hand: '#6e140f' })];
    return 0.26;
  },
  // Sable the dark knight: blackened plate, a T-visor with red light behind it, a crimson plume
  (c) => {
    const plate = mat('#3a3d44', { rough: 0.35, metal: 0.85 });
    const darkPlate = mat('#1d1f24', { rough: 0.4, metal: 0.8 });
    const gold = mat('#8a6a30', { rough: 0.35, metal: 0.85 });
    const red = mat('#7a0a14', { rough: 0.9 });
    const slit = mat('#050404');
    part(c.body, G.sphere, plate, [0, 0.27, 0], [0.3, 0.31, 0.26]);
    part(c.body, G.box, darkPlate, [0, 0.31, 0.235], [0.04, 0.24, 0.04], [0.1, 0, 0]);
    part(c.body, G.box, red, [0, 0.1, 0.235], [0.17, 0.18, 0.02]);
    for (const sx of [-1, 1]) {
      part(c.body, G.sphere, darkPlate, [sx * 0.26, 0.48, 0], [0.13, 0.1, 0.14]);
      part(c.body, G.torus, gold, [sx * 0.26, 0.49, 0], [0.13, 0.13, 0.06], [Math.PI / 2, 0, 0]);
    }
    part(c.head, G.sphere, plate, [0, 0, 0], [0.26, 0.28, 0.26]);
    part(c.head, G.cyl, gold, [0, -0.12, 0], [0.262, 0.03, 0.262]);
    part(c.head, G.box, slit, [0, 0.03, 0.235], [0.3, 0.035, 0.06]);
    part(c.head, G.box, slit, [0, -0.06, 0.245], [0.032, 0.14, 0.04]);
    part(c.head, G.box, gold, [0, 0.2, 0.02], [0.025, 0.1, 0.36]);
    part(c.head, G.capsule, red, [0, 0.3, -0.12], [0.05, 0.22, 0.05], [-1.0, 0, 0]);
    c.eyes = glowEyes(c.head, { x: 0.075, y: 0.03, z: 0.258, r: 0.022, sy: 0.5, color: '#ff2a1a' });
    c.arms = [arm(c.body, -1, '#3a3d44', { r: 0.08, hand: '#1d1f24' }), arm(c.body, 1, '#3a3d44', { r: 0.08, hand: '#1d1f24' })];
    for (const a of c.arms) a.children[0].material = plate;
    return 0.28;
  },
];

// ---------------------------------------------------------------- the rig
const _ray = new THREE.Raycaster();
const _v = new THREE.Vector3();
const _n = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _up = new THREE.Vector3(0, 0, 1);
const _axis = new THREE.Vector3();
const FIDGETS = ['drum', 'wipe', 'rub', 'shift', 'neck'];
const FIDGET_DUR = { drum: 1.6, wipe: 1.4, rub: 1.3, shift: 1.8, neck: 1.3 };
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
    this.aiming = 0; // 0..1 arms raised to hold the revolver
    this.aimWant = 0;
    this.out = 0;
    this.outWant = 0;
    this.lookYaw = 0;
    this.lookWant = 0;
    this.blobs = [];
    this.dieT = -1; // seconds into the death fall (-1: alive)
    this.fallDir = new THREE.Vector3(0, 0, -1); // which way the body falls (local, away from the table)
    this.side = 1;
    this.nerves = 0; // 0..1, set by the table: how scared they are right now
    this.breath = Math.random() * 10;
    this.fidget = null; // { kind, t, dur, arm }
    this.fidgetAt = 2 + Math.random() * 5;
    this.onFidget = null; // (kind) => {}: lets the table play a sound
    this.cower = 0; // 0..1 shrinking back from a gun pointed at them
    this.cowerWant = 0;
    this.turnAway = Math.random() < 0.5 ? -1 : 1;
  }

  // A gun is pointing at them (or not any more).
  setCower(on) {
    this.cowerWant = on ? 1 : 0;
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

  // Slain (or back at the start of a round). `fall`: play the death fall; otherwise someone who
  // is already dead (say, when you join mid-round) is simply lying on the floor.
  setOut(on, fall = false) {
    if (on) {
      if (this.outWant === 1) return;
      this.outWant = 1;
      this.side = Math.random() < 0.5 ? -1 : 1;
      // backwards, away from the table, and well to one side (so it's seen from across the table)
      const a = this.side * (0.7 + Math.random() * 0.25);
      this.fallDir.set(Math.sin(a), 0, -Math.cos(a));
      this.dieT = fall ? 0 : DIE_END;
      if (!fall) this.out = 1;
    } else {
      this.outWant = 0;
      this.out = 0;
      this.dieT = -1;
      this.cower = 0;
      this.cowerWant = 0;
      this.fidget = null;
      this.body.quaternion.identity();
      this.body.position.set(0, SEAT_Y, 0);
      this.head.rotation.set(0, 0, 0);
    }
  }

  die() {
    this.react = null;
    this.body.position.x = 0;
    this.setOut(true, true);
  }

  // Where the body is now (world): the middle of the torso.
  bodyPoint(v = new THREE.Vector3()) {
    return this.body.localToWorld(v.set(0, 0.3, 0));
  }

  flinch(kind) {
    this.react = { kind, t: 0 };
  }

  // Blood (or paint) where a shot hit: n blobs on the head and body, facing roughly `from` (world).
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
    this.cower += (this.cowerWant - this.cower) * (1 - Math.exp(-dt * (this.cowerWant ? 10 : 3)));
    const ph = this.phase;
    const nv = this.nerves;
    this.breath += dt * (2.1 + nv * 2.4); // breathing quickens with fear
    const breathe = Math.sin(this.breath);
    if (this.dieT >= 0) return this.updateDeath(dt);
    const c = this.cower;
    const live = 1 - this.out;
    this.body.position.set(0, SEAT_Y + breathe * (0.008 + nv * 0.006) - this.out * 0.06 - c * 0.03, -c * 0.06);
    this.body.scale.set(1 + breathe * 0.012, 1 - breathe * 0.01, 1);
    this.body.rotation.set(this.out * 0.32 - c * 0.2, 0, 0);
    // shrinking back from a gun: chin down, face turned away; a shiver when they're scared
    const shiver = nv > 0.55 ? (nv - 0.55) / 0.45 : 0;
    this.head.rotation.set(
      this.out * 0.45 + c * 0.28,
      this.lookYaw * live * (1 - c) + this.turnAway * 0.5 * c,
      Math.sin(t * 0.9 + ph) * 0.05 * live + Math.sin(t * 43 + ph) * 0.012 * shiver * live,
    );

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

    // fidgeting while they wait, more often the more scared they are: drumming fingers, wiping
    // the brow, wringing hands, shifting on the stool, rolling the neck
    let fid = this.fidget;
    const free = !this.react && this.aimWant === 0 && this.aiming < 0.1 && c < 0.05 && this.out < 0.05;
    if (fid) {
      fid.t += dt;
      if (fid.t >= fid.dur || !free) fid = this.fidget = null;
    } else if (free) {
      this.fidgetAt -= dt * (0.5 + nv * 1.8);
      if (this.fidgetAt <= 0) {
        this.fidgetAt = 3 + Math.random() * 6;
        const kind = FIDGETS[Math.floor(Math.random() * FIDGETS.length)];
        fid = this.fidget = { kind, t: 0, dur: FIDGET_DUR[kind], arm: Math.random() < 0.5 ? 0 : 1 };
        this.onFidget?.(kind);
      }
    }
    const fk = fid ? Math.min(1, fid.t / fid.dur) : 0;
    const fe = fid ? Math.sin(Math.PI * fk) : 0;
    if (fid?.kind === 'shift') {
      this.body.position.x += Math.sin(fk * Math.PI * 2) * 0.03;
      this.body.rotation.z += Math.sin(fk * Math.PI * 2) * 0.06;
    } else if (fid?.kind === 'neck') {
      this.head.rotation.z += Math.sin(fk * Math.PI * 2) * 0.28 * fe;
      this.head.rotation.x += 0.12 * fe;
    } else if (fid?.kind === 'wipe') this.head.rotation.x += 0.18 * fe;

    // arms: rest on the table, come up to hold the revolver, up in front of the face when a gun
    // points at them, flop when slain
    const cheer = this.react && this.react.kind === 'cheer' ? 1 : 0;
    this.arms.forEach((a, i) => {
      const s = i === 0 ? -1 : 1;
      const rest = -1.05;
      const hold = -1.45;
      let x = rest + (hold - rest) * this.aiming + this.out * 0.9 - cheer * 1.9 + Math.sin(t * 1.7 + ph + i) * 0.03;
      let z = s * (-0.18 + this.aiming * 0.22 - cheer * 0.5);
      x += (-2.2 - x) * c;
      z += (-s * 0.5 - z) * c;
      if (fid) {
        const mine = fid.arm === i;
        if (fid.kind === 'drum' && mine) x -= 0.07 * Math.abs(Math.sin(fid.t * 15)) * Math.min(1, fe * 4);
        else if (fid.kind === 'wipe' && mine) {
          x += (-2.6 - x) * fe;
          z += (-s * 0.75 - z) * fe;
        } else if (fid.kind === 'rub') {
          z += -s * 0.3 * fe;
          x += Math.sin(fid.t * 17 + i * Math.PI) * 0.06 * fe;
        }
      }
      a.rotation.x = x;
      a.rotation.z = z;
    });

    // blink (closed while painted out); the scared blink more
    this.blinkAt -= dt;
    if (this.blinkAt <= 0) {
      this.blinkT = 0.13;
      this.blinkAt = (2 + Math.random() * 4) * (1 - nv * 0.6);
    }
    this.blinkT = Math.max(0, this.blinkT - dt);
    const open = this.out > 0.5 ? 0.12 : this.blinkT > 0 ? 0.12 : 1;
    for (const e of this.eyes) e.scale.y += (open - e.scale.y) * Math.min(1, dt * 30);
  }

  // Slain: the shot throws the head and shoulders back, the body topples off the stool (faster
  // and faster, like a real fall), hits the floor with a small bounce and lies still, limp.
  updateDeath(dt) {
    this.dieT = Math.min(DIE_END, this.dieT + dt);
    const T = this.dieT;
    const kick = T < 0.14 ? Math.sin((T / 0.14) * (Math.PI / 2)) : Math.max(0, 1 - (T - 0.14) / 0.35);
    const f = Math.min(1, Math.max(0, (T - 0.08) / (DIE_LAND - 0.08)));
    const fall = f * f;
    const after = T - DIE_LAND;
    const bounce = after > 0 && after < 0.35 ? Math.sin((after / 0.35) * Math.PI) * 0.045 : 0;
    const d = this.fallDir;
    _axis.set(d.z, 0, -d.x); // turning about this tips the body's up towards d
    this.body.quaternion.setFromAxisAngle(_axis, Math.min(1.52, kick * 0.38 + fall * 1.5) - bounce * 1.4);
    this.body.position.set(d.x * 0.52 * fall, SEAT_Y + (LIE_Y - SEAT_Y) * fall + bounce, d.z * 0.52 * fall);
    this.body.scale.set(1, 1, 1);
    // the head snaps back, then rolls limply to one side
    this.head.rotation.set(-kick * 0.55 + fall * 0.15, this.side * 0.55 * fall, this.side * 0.3 * fall);
    // arms flung up by the shot, then lying along the body
    this.arms.forEach((a, i) => {
      const s = i === 0 ? -1 : 1;
      a.rotation.x = -1.05 - kick * 0.9 + (0.8 + kick * 0.9) * fall;
      a.rotation.z = s * (-0.18 + 0.55 * fall);
    });
    for (const e of this.eyes) e.scale.y += (0.12 - e.scale.y) * Math.min(1, dt * 30);
  }

  dispose() {
    this.clearSplats();
    this.root.removeFromParent();
  }
}

// A character's shape as one merged geometry (no stool, arms hanging loose), for drawing the
// slain as ghosts: one draw call each, however many parts the character has.
const ghostGeos = new Map();
export function ghostGeometry(index) {
  if (ghostGeos.has(index)) return ghostGeos.get(index);
  const c = new Character(index, { withStool: false });
  c.arms.forEach((a, i) => a.rotation.set(-0.45, 0, (i === 0 ? -1 : 1) * 0.3));
  c.head.rotation.set(0.1, 0, 0);
  c.root.updateMatrixWorld(true);
  const pos = [];
  const nor = [];
  c.root.traverse((o) => {
    if (!o.isMesh || !o.geometry.attributes.normal) return;
    const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld);
    pos.push(g.attributes.position.array);
    nor.push(g.attributes.normal.array);
    g.dispose();
  });
  const join = (parts) => {
    const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
    let o = 0;
    for (const p of parts) {
      out.set(p, o);
      o += p.length;
    }
    return out;
  };
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(join(pos), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(join(nor), 3));
  geo.computeBoundingSphere();
  ghostGeos.set(index, geo);
  return geo;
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
    scene.add(new THREE.HemisphereLight(0xfff0e0, 0x3a2a2a, 2.4));
    const sun = new THREE.DirectionalLight(0xffe0c0, 2.4);
    sun.position.set(1.5, 3, 3);
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0xff4a2a, 2.6); // a red rim from behind, like the torches
    rim.position.set(-2, 1.5, -2.5);
    scene.add(rim);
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
