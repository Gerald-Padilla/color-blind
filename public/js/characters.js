// Black Roulette characters: eight grim regulars of the crypt table.
// Each is built from simple shapes on the same rig (body, head, two arms, eyes, and where they have
// them, brows and a mouth), so the table can animate any of them: idle, fidget (more when the
// cylinder runs low), blink, aim, cower when a gun points at them, flinch when shot, fall off the
// stool when slain, and four emotes (taunt, pray, laugh, shrug). Their faces move: eyes widen and
// brows knit with fear, mouths open to gasp, cry, laugh or mutter. Capes, hoods, hair, plumes and
// tails sway with every move and every gust. `voice` pitches their cries.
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
export const DIE_LAND = 0.74; // when the body hits the floor (or the table)
// How a body goes down: off the stool backwards to one side, thrown straight back, toppled over
// sideways, or slumped forward face-down on the table.
export const DEATHS = ['fall', 'back', 'side', 'slump'];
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

// A part that hangs from a pivot and sways (a cape, a hood's tip, hair, a plume, a tail): the
// group is placed at the pivot; put the part in it, hanging from there.
function pivot(c, parent, [x, y, z], [rx = 0, ry = 0, rz = 0] = [], amp = 0.08) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.set(rx, ry, rz);
  parent.add(g);
  c.sway.push({ o: g, base: g.rotation.clone(), amp, a: 0, v: 0, ph: Math.random() * 10 });
  return g;
}

// Brows that knit and lift; remembers how they sit at rest.
function brows(c, list) {
  c.brows = list.map((m) => ({ m, rz: m.rotation.z, y: m.position.y }));
}

// The mouth: 'box' and 'torus' mouths stretch open, a 'jaw' drops, a stitched one strains.
function mouth(c, obj, kind) {
  c.mouth = { obj, kind, sx: obj.scale.x, sy: obj.scale.y, y: obj.position.y };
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
    const jaw = new THREE.Group();
    jaw.position.set(0, -0.13, 0.03);
    c.head.add(jaw);
    part(jaw, G.box, bone, [0, -0.03, 0.06], [0.15, 0.07, 0.13]);
    part(c.head, G.box, hole, [0, -0.13, 0.157], [0.12, 0.012, 0.01]);
    for (let i = -2; i <= 2; i++) part(jaw, G.box, hole, [i * 0.024, -0.02, 0.127], [0.005, 0.04, 0.01]);
    mouth(c, jaw, 'jaw');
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
    const capeP = pivot(c, c.body, [0, 0.62, -0.1], [0.04, 0, 0], 0.07);
    part(capeP, G.cone, cape, [0, -0.32, 0], [0.36, 0.68, 0.26]);
    for (const sx of [-1, 1]) {
      part(c.body, G.box, cape, [sx * 0.15, 0.66, -0.08], [0.2, 0.34, 0.03], [-0.25, sx * 0.55, sx * -0.3]);
      part(c.body, G.box, lining, [sx * 0.145, 0.66, -0.06], [0.18, 0.3, 0.01], [-0.25, sx * 0.55, sx * -0.3]);
    }
    part(c.head, G.sphere, skin, [0, 0, 0], [0.24, 0.27, 0.24]);
    part(c.head, G.cap, hair, [0, 0.01, -0.01], [0.255, 0.28, 0.255], [-0.5, 0, 0]);
    part(c.head, G.cone, hair, [0, 0.15, 0.205], [0.05, 0.1, 0.03], [Math.PI - 0.3, 0, 0]);
    const vb = [];
    for (const sx of [-1, 1]) {
      part(c.head, G.cone, skin, [sx * 0.235, 0.03, -0.01], [0.035, 0.12, 0.025], [0, 0, sx * -1.25]);
      vb.push(part(c.head, G.box, hair, [sx * 0.085, 0.09, 0.215], [0.08, 0.016, 0.02], [0, 0, sx * -0.3]));
      part(c.head, G.cone, mat('#f4f0e6'), [sx * 0.03, -0.125, 0.215], [0.011, 0.035, 0.011], [Math.PI, 0, 0]);
    }
    brows(c, vb);
    mouth(c, part(c.head, G.box, mat('#3a0a10'), [0, -0.1, 0.225], [0.09, 0.012, 0.01]), 'box');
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
    for (const sx of [-1, 1]) {
      const strand = pivot(c, c.head, [sx * 0.2, -0.02, -0.02], [0.1, 0, sx * 0.15], 0.1);
      part(strand, G.capsule, hair, [0, -0.12, 0], [0.05, 0.22, 0.05]);
    }
    part(c.head, G.sphere, skin, [0, 0, 0], [0.23, 0.26, 0.23]);
    part(c.head, G.cone, skin, [0, -0.03, 0.27], [0.04, 0.14, 0.04], [Math.PI / 2 + 0.5, 0, 0]);
    part(c.head, G.sphere, mat('#4a6a3a'), [0.022, -0.06, 0.3], [0.013]);
    part(c.head, G.cone, skin, [0, -0.2, 0.12], [0.06, 0.12, 0.05], [2.6, 0, 0]);
    mouth(c, part(c.head, G.box, mat('#1a0f12'), [0, -0.11, 0.215], [0.1, 0.014, 0.01], [0, 0, 0.12]), 'box');
    c.eyes = glowEyes(c.head, { x: 0.085, y: 0.05, z: 0.205, r: 0.028, sy: 0.8, color: '#e8ff5a', ei: 1.8 });
    brows(c, [-1, 1].map((sx) => part(c.head, G.box, hair, [sx * 0.085, 0.105, 0.2], [0.075, 0.016, 0.02], [0, 0, sx * -0.2])));
    const hat = new THREE.Group();
    hat.position.set(0, 0.17, -0.02);
    hat.rotation.x = -0.18;
    part(hat, G.cyl, hatM, [0, 0, 0], [0.34, 0.018, 0.34]);
    part(hat, G.cone, hatM, [0, 0.21, 0], [0.22, 0.42, 0.22]);
    const tip = pivot(c, hat, [0, 0.4, -0.02], [-0.9, 0, 0], 0.14);
    part(tip, G.cone, hatM, [0, 0.07, 0], [0.07, 0.16, 0.07]);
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
    const hoodTip = pivot(c, c.head, [0, 0.2, -0.06], [-0.7, 0, 0], 0.1);
    part(hoodTip, G.cone, robe, [0, 0.09, 0], [0.12, 0.22, 0.12]);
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
    const lips = new THREE.Group();
    lips.position.set(0, -0.11, 0.225);
    c.head.add(lips);
    part(lips, G.box, thread, [0, 0, 0], [0.15, 0.012, 0.01]);
    for (let i = -2; i <= 2; i++) part(lips, G.box, thread, [i * 0.03, 0, 0.003], [0.006, 0.045, 0.008]);
    mouth(c, lips, 'stitch');
    brows(c, [-1, 1].map((sx) => part(c.head, G.box, dark, [sx * 0.09, 0.115, 0.215], [0.08, 0.018, 0.02], [0, 0, sx * -0.12])));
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
      (c.cb ||= []).push(part(c.head, G.box, dark, [sx * 0.09, 0.11, 0.215], [0.1, 0.025, 0.03], [0, 0, sx * 0.35]));
      part(c.head, G.cone, mat('#f4f0e6'), [sx * 0.045, -0.12, 0.215], [0.012, 0.035, 0.012], [Math.PI, 0, 0]);
      const wing = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.14, 0.26), new THREE.Vector2(0.34, 0.2), new THREE.Vector2(0.27, 0.08), new THREE.Vector2(0.32, -0.04), new THREE.Vector2(0.2, -0.02), new THREE.Vector2(0.18, -0.12), new THREE.Vector2(0.05, -0.06)])), mat('#4a0d0a', { rough: 0.7 }));
      wing.material.side = THREE.DoubleSide;
      wing.position.set(sx * 0.12, 0.4, -0.17);
      wing.rotation.set(0.2, sx > 0 ? -0.5 : Math.PI + 0.5, 0);
      wing.castShadow = true;
      c.body.add(wing);
    }
    brows(c, c.cb);
    mouth(c, part(c.head, G.torus, mat('#1a0505'), [0, -0.075, 0.225], [0.09, 0.06, 0.06], [0, 0, Math.PI]), 'torus');
    c.eyes = glowEyes(c.head, { x: 0.09, y: 0.04, z: 0.21, r: 0.038, sy: 0.7, color: '#ffd200', ei: 2 });
    const tail = pivot(c, c.body, [-0.08, 0.06, -0.22], [-1.0, -0.5, 0], 0.22);
    part(tail, G.capsule, skin, [0, 0.18, 0], [0.035, 0.3, 0.035]);
    part(tail, G.cone, dark, [0, 0.4, 0], [0.07, 0.12, 0.02]);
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
    const plume = pivot(c, c.head, [0, 0.21, 0.015], [-1.0, 0, 0], 0.16);
    part(plume, G.capsule, red, [0, 0.16, 0], [0.05, 0.22, 0.05]);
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
export const EMOTES = ['taunt', 'pray', 'laugh', 'shrug'];
const EMOTE_DUR = { taunt: 2.2, pray: 2.8, laugh: 2.2, shrug: 1.8 };
// how a sound moves the mouth: [seconds, how wide, wobble (per second, 0: none)]
const TALK = { gasp: [0.35, 0.85, 0], sigh: [0.9, 0.3, 0], groan: [0.75, 0.55, 9], cry: [0.6, 1, 0], laugh: [0.75, 0.8, 14], gulp: [0.15, 0.2, 0], taunt: [0.6, 0.6, 10], pray: [1.8, 0.22, 9], shrug: [0.4, 0.2, 0] };
const ease = (x) => x * x * (3 - 2 * x);
const paintMats = new Map();
const _zf = new THREE.Vector3(0, 0, 1);
// Blood on a character dries as the round goes on: darker and duller, in steps.
const agedMats = new Map();
function agedMat(color, stage) {
  const key = `${color}|${stage}`;
  if (!agedMats.has(key)) {
    const c = new THREE.Color(color).multiply(new THREE.Color().setRGB(1 - stage * 0.19, 1 - stage * 0.12, 1 - stage * 0.12));
    agedMats.set(key, new THREE.MeshStandardMaterial({ color: c, roughness: 0.25 + stage * 0.2, metalness: 0 }));
  }
  return agedMats.get(key);
}
const _yUp = new THREE.Vector3(0, 1, 0);
// wounds (see Character.wound and .bandage)
const WOUND = {
  gash: new THREE.MeshStandardMaterial({ color: '#1e0103', roughness: 0.15 }),
  rim: new THREE.MeshStandardMaterial({ color: '#7a1014', roughness: 0.45 }),
  run: new THREE.MeshStandardMaterial({ color: '#5a0207', roughness: 0.12 }),
  crack: new THREE.MeshStandardMaterial({ color: '#100806', roughness: 0.9 }),
  cloth: new THREE.MeshStandardMaterial({ color: '#cbbf9f', roughness: 0.95 }),
  soak: new THREE.MeshStandardMaterial({ color: '#6e0a0e', roughness: 0.6 }),
};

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
    this.sway = []; // parts that swing: capes, hoods, hair, plumes, tails
    this.brows = null;
    this.mouth = null;
    this.headR = BUILDS[this.index](this);
    delete this.cb;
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
    this.emoting = null; // { kind, t, dur }: taunt, pray, laugh or shrug
    this.talking = null; // { t, dur, amt, wob }: the mouth moving with a sound they make
    this.gaze = null; // { yaw, pitch }: where a player is looking round from this seat
    this.gust = 0; // 0..1: a cold gust through the crypt (capes and hoods fly)
    this.wounds = 0; // 0..1, set by the table: how many of their candles have gone out
    this.marks = 0; // wounds drawn on them this round
    this.bandages = 0;
  }

  // A hit leaves its mark: a gash that bleeds (bone and steel crack instead), on the head or the
  // body in turn, roughly facing the shot. Cleared with the blood at the next round.
  wound(from = null) {
    const onHead = this.marks % 2 === 0;
    this.marks += 1;
    const group = onHead ? this.head : this.body;
    const skip = new Set(this.blobs);
    const meshes = [];
    group.traverse((o) => { if (o.isMesh && !skip.has(o) && !o.userData.sway) meshes.push(o); });
    const centre = onHead ? new THREE.Vector3(0, 0, 0) : new THREE.Vector3(0, 0.3, 0);
    const dir = new THREE.Vector3((Math.random() - 0.5) * 0.9, onHead ? 0.1 + Math.random() * 0.3 : Math.random() * 0.4 - 0.1, 1);
    if (from) dir.add(this.root.worldToLocal(from.clone()).setY(0).normalize().multiplyScalar(0.6));
    dir.normalize();
    group.updateWorldMatrix(true, true);
    const o = group.localToWorld(centre.clone().addScaledVector(dir, 1.2));
    const c = group.localToWorld(centre.clone());
    _ray.set(o, c.sub(o).normalize());
    const hit = _ray.intersectObjects(meshes, false)[0];
    if (!hit) return;
    const p = group.worldToLocal(hit.point.clone());
    _n.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
    _q.copy(group.getWorldQuaternion(new THREE.Quaternion())).invert();
    _n.applyQuaternion(_q).normalize();
    // a frame on the surface: t1 across, t2 roughly up
    const t1 = new THREE.Vector3().crossVectors(_yUp, _n);
    if (t1.lengthSq() < 1e-4) t1.set(1, 0, 0);
    t1.normalize();
    const t2 = new THREE.Vector3().crossVectors(_n, t1).normalize();
    const add = (m, at, sx, sy, sz, roll) => {
      const b = new THREE.Mesh(G.lowSphere, m);
      b.position.copy(at).addScaledVector(_n, 0.004);
      b.quaternion.setFromUnitVectors(_zf, _n);
      b.rotateZ(roll);
      b.scale.set(sx, sy, sz);
      group.add(b);
      this.blobs.push(b);
    };
    const tilt = (Math.random() - 0.5) * 1.2;
    const hard = this.def.kind === 'Skeleton' || this.def.kind === 'Dark Knight';
    if (hard) {
      // a crack: three dark, jagged strokes from the point of impact
      let at = p.clone();
      let a = tilt;
      for (let i = 0; i < 3; i++) {
        const len = 0.022 + Math.random() * 0.018;
        const step = t1.clone().multiplyScalar(Math.cos(a)).addScaledVector(t2, Math.sin(a));
        add(WOUND.crack, at.clone().addScaledVector(step, len * 0.5), len * 0.55, 0.0035, 0.004, a);
        at = at.addScaledVector(step, len * 0.92);
        a += (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.5);
      }
      add(WOUND.crack, p, 0.009, 0.009, 0.004, 0); // the dent it started from
    } else {
      // a gash: dark and wet in the middle, a raw rim, and a trickle running down
      const w = onHead ? 0.032 : 0.045;
      add(WOUND.rim, p, w * 1.25, w * 0.42, 0.006, tilt);
      add(WOUND.gash, p, w, w * 0.22, 0.008, tilt);
      const runs = 1 + Math.floor(Math.random() * 2);
      for (let i = 0; i < runs; i++) {
        const along = (Math.random() - 0.5) * w * 1.2;
        const len = 0.025 + Math.random() * 0.03;
        const at = p.clone().addScaledVector(t1, along * Math.cos(tilt)).addScaledVector(t2, -len * 0.7);
        add(WOUND.run, at, 0.0055, len * 0.75, 0.004, Math.PI / 2 + (Math.random() - 0.5) * 0.2 - Math.PI / 2);
      }
    }
  }

  // A relit candle (a Blood Vial): a bandage wound round an arm, one after another.
  bandage() {
    const a = this.arms[this.bandages % Math.max(1, this.arms.length)];
    if (!a || !a.children[0]) return;
    const k = Math.floor(this.bandages / Math.max(1, this.arms.length));
    this.bandages += 1;
    const cap = a.children[0];
    const r = cap.scale.x * 1.2;
    const y = -cap.scale.y * (0.3 + (k % 3) * 0.28);
    for (let i = 0; i < 2; i++) {
      const b = new THREE.Mesh(G.cyl, WOUND.cloth);
      b.position.set(0, y - i * 0.022, 0);
      b.rotation.set(0.12 * (i ? -1 : 1), 0, 0.22 * (i ? 1 : -1));
      b.scale.set(r + i * 0.002, 0.026, r + i * 0.002);
      a.add(b);
      this.blobs.push(b);
    }
    const spot = new THREE.Mesh(G.lowSphere, WOUND.soak);
    spot.position.set(0, y - 0.01, r * 0.98);
    spot.scale.set(r * 0.45, 0.016, r * 0.16);
    a.add(spot);
    this.blobs.push(spot);
  }

  // An emote: 'taunt', 'pray', 'laugh' or 'shrug' (a couple of seconds each).
  emote(kind) {
    if (!EMOTE_DUR[kind] || this.dieT >= 0 || this.outWant) return;
    this.emoting = { kind, t: 0, dur: EMOTE_DUR[kind] };
    this.fidget = null;
    this.kick(0.6);
  }

  // The mouth moves with a sound they make (see the table's voices).
  talk(kind) {
    const T = TALK[kind];
    if (T) this.talking = { t: 0, dur: T[0], amt: T[1], wob: T[2] };
  }

  // A jolt that sets the capes, hoods and tails swinging.
  kick(amount = 1) {
    for (const sw of this.sway) sw.v += amount * (0.6 + Math.random() * 0.8) * sw.amp * 14 * (Math.random() < 0.5 ? -1 : 1);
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
      // which way: backwards, away from the table, and well to one side (so it's seen from across
      // the table); straight back; over sideways (angled back, clear of the next stool); forward
      const dk = this.deathKind || 'fall';
      const a =
        dk === 'back' ? this.side * (0.12 + Math.random() * 0.18)
        : dk === 'side' ? this.side * (1.05 + Math.random() * 0.2)
        : dk === 'slump' ? Math.PI + this.side * (0.08 + Math.random() * 0.1)
        : this.side * (0.7 + Math.random() * 0.25);
      this.fallDir.set(Math.sin(a), 0, -Math.cos(a));
      this.dieT = fall ? 0 : DIE_END;
      if (!fall) this.out = 1;
    } else {
      this.outWant = 0;
      this.out = 0;
      this.dieT = -1;
      this.deathKind = null;
      this.cower = 0;
      this.cowerWant = 0;
      this.fidget = null;
      this.emoting = null;
      this.talking = null;
      this.body.quaternion.identity();
      this.body.position.set(0, SEAT_Y, 0);
      this.head.rotation.set(0, 0, 0);
    }
  }

  die(kind = 'fall') {
    this.react = null;
    this.emoting = null;
    this.body.position.x = 0;
    this.deathKind = DEATHS.includes(kind) ? kind : 'fall';
    this.setOut(true, true);
    this.kick(kind === 'back' ? 2.8 : 2);
  }

  // Where the body is now (world): the middle of the torso.
  bodyPoint(v = new THREE.Vector3()) {
    return this.body.localToWorld(v.set(0, 0.3, 0));
  }

  flinch(kind) {
    this.react = { kind, t: 0 };
    this.kick(kind === 'hit' ? 1.4 : 0.7);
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
      blob.userData.born = performance.now();
      blob.userData.color = color;
      group.add(blob);
      this.blobs.push(blob);
      // a drip running down
      if (Math.random() < 0.5) {
        const d = new THREE.Mesh(G.lowSphere, m);
        d.position.copy(blob.position).add(new THREE.Vector3(0, -r * 0.9, 0));
        d.quaternion.copy(blob.quaternion);
        d.scale.set(r * 0.3, r * 0.7, r * 0.2);
        d.userData.born = blob.userData.born;
        d.userData.color = color;
        group.add(d);
        this.blobs.push(d);
      }
    }
  }

  // the blood on them dries: a step darker and duller every ~16 s, after the first few seconds
  ageSplats(now) {
    for (const b of this.blobs) {
      const u = b.userData;
      if (!u.born) continue;
      const st = Math.max(0, Math.min(3, Math.floor((now - u.born - 8000) / 16000) + 1));
      if (st > (u.st || 0)) {
        u.st = st;
        b.material = agedMat(u.color, st);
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
    const gz = this.gaze;
    this.lookYaw += ((gz ? Math.max(-1.1, Math.min(1.1, gz.yaw)) : this.lookWant) - this.lookYaw) * (1 - Math.exp(-dt * 5));
    this.gust = Math.max(0, this.gust - dt * 0.6);
    this.updateSway(dt, t);
    this.cower += (this.cowerWant - this.cower) * (1 - Math.exp(-dt * (this.cowerWant ? 10 : 3)));
    const ph = this.phase;
    const nv = this.nerves;
    this.breath += dt * (2.1 + nv * 2.4 + this.wounds * 1.3); // breathing quickens with fear (and wounds)
    const breathe = Math.sin(this.breath);
    if (this.dieT >= 0) return this.updateDeath(dt);
    const c = this.cower;
    // an emote plays while nothing else is going on (a gun on them, aiming, or a fall cut it short)
    let em = this.emoting;
    if (em) {
      em.t += dt;
      if (em.t >= em.dur || this.aimWant || this.cowerWant || this.out > 0.3) em = this.emoting = null;
    }
    const ee = em ? ease(Math.min(1, em.t / 0.3)) * ease(Math.min(1, Math.max(0, (em.dur - em.t) / 0.4))) : 0;
    const ek = em ? em.kind : '';
    const live = 1 - this.out;
    const wd = this.wounds * live; // the worse they're hurt, the more they slump
    this.body.position.set(0, SEAT_Y + breathe * (0.008 + nv * 0.006 + wd * 0.006) - this.out * 0.06 - c * 0.03 - wd * 0.028, -c * 0.06);
    this.body.scale.set(1 + breathe * 0.012, 1 - breathe * 0.01, 1);
    this.body.rotation.set(this.out * 0.32 - c * 0.2 + wd * 0.17, 0, wd * 0.05 * this.turnAway);
    // shrinking back from a gun: chin down, face turned away; a shiver when they're scared
    const shiver = nv > 0.55 ? (nv - 0.55) / 0.45 : 0;
    this.head.rotation.set(
      this.out * 0.45 + c * 0.28 + (gz ? Math.max(-0.5, Math.min(0.5, gz.pitch)) * 0.7 * live : 0),
      this.lookYaw * live * (1 - c) + this.turnAway * 0.5 * c,
      Math.sin(t * 0.9 + ph) * 0.05 * live + Math.sin(t * 43 + ph) * 0.012 * shiver * live,
    );
    this.head.rotation.x += wd * 0.22;
    this.head.rotation.z += wd * 0.1 * this.turnAway;
    if (ee) {
      const et = em.t;
      if (ek === 'taunt') {
        this.head.rotation.x -= 0.12 * ee;
        this.head.rotation.z += 0.2 * ee;
        this.body.rotation.x += 0.06 * ee;
      } else if (ek === 'pray') {
        this.head.rotation.x += 0.38 * ee;
        this.body.rotation.x += (0.08 + Math.sin(et * 3) * 0.03) * ee;
      } else if (ek === 'laugh') {
        this.head.rotation.x -= 0.28 * ee;
        this.body.rotation.x -= (0.16 + Math.sin(et * 24) * 0.035) * ee;
        this.body.position.y += Math.abs(Math.sin(et * 12)) * 0.012 * ee;
      } else if (ek === 'shrug') {
        this.head.rotation.z += 0.24 * ee;
        this.body.position.y += 0.025 * ee;
      }
    }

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
    const free = !this.react && !em && this.aimWant === 0 && this.aiming < 0.1 && c < 0.05 && this.out < 0.05;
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
      let x = rest + (hold - rest) * this.aiming + this.out * 0.9 - cheer * 1.9 + Math.sin(t * 1.7 + ph + i) * 0.03 + wd * 0.16 * (1 - this.aiming);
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
      // emotes: point and beckon, hands together, hold the belly, hands out
      if (ee) {
        let ex = x;
        let ez = z;
        if (ek === 'taunt') {
          if (i === 1) {
            ex = -1.75 + (em.t > 0.8 ? Math.sin(em.t * 13) * 0.14 : 0);
            ez = -0.05;
          }
        } else if (ek === 'pray') {
          ex = -1.78;
          ez = -s * 0.44;
        } else if (ek === 'laugh') {
          ex = -0.55 + Math.sin(em.t * 24 + i) * 0.05;
          ez = -s * 0.32;
        } else if (ek === 'shrug') {
          ex = -0.85;
          ez = s * 0.8;
        }
        x += (ex - x) * ee;
        z += (ez - z) * ee;
      }
      a.rotation.x = x;
      a.rotation.z = z;
    });

    // the face: eyes widen and brows knit with fear; the mouth gasps, cries, laughs, mutters
    const fear = Math.max(c, Math.max(0, nv - 0.35) / 0.65 * 0.7);
    let open = c * 0.55;
    let grin = 0;
    let angry = 0;
    let lift = fear;
    let squint = 0;
    const tk = this.talking;
    if (tk) {
      tk.t += dt;
      const k = tk.t / tk.dur;
      if (k >= 1) this.talking = null;
      else open = Math.max(open, tk.amt * Math.sin(Math.PI * k) * (tk.wob ? 0.55 + 0.45 * Math.abs(Math.sin(tk.t * tk.wob)) : 1));
    }
    if (this.react?.kind === 'hit') open = Math.max(open, Math.max(0, 1 - this.react.t / 0.7));
    if (ee) {
      if (ek === 'taunt') {
        grin = ee;
        angry = ee;
        lift = 0;
      } else if (ek === 'pray') {
        open = Math.max(open, (0.12 + 0.12 * Math.abs(Math.sin(em.t * 9))) * ee);
        lift = Math.max(lift, 0.5 * ee);
        squint = ee;
      } else if (ek === 'laugh') {
        open = Math.max(open, (0.45 + 0.45 * Math.abs(Math.sin(em.t * 14))) * ee);
        grin = ee;
        squint = 0.65 * ee;
        lift = 0.3 * ee;
      } else if (ek === 'shrug') {
        lift = Math.max(lift, ee);
        open = Math.max(open, 0.15 * ee);
      }
    }
    this.face(open, grin, angry, lift, dt);
    this.blinkAt -= dt;
    if (this.blinkAt <= 0) {
      this.blinkT = 0.13;
      this.blinkAt = (2 + Math.random() * 4) * (1 - nv * 0.6);
    }
    this.blinkT = Math.max(0, this.blinkT - dt);
    const lid = this.out > 0.5 || this.blinkT > 0 || squint > 0.9 ? 0.12 : (1 - squint * 0.6) * (1 + fear * 0.3);
    const wide = 1 + fear * 0.25;
    for (const e of this.eyes) {
      e.scale.y += (lid - e.scale.y) * Math.min(1, dt * 30);
      e.scale.x += (wide - e.scale.x) * Math.min(1, dt * 12);
    }
  }

  // Brows and mouth (for the faces that have them). open 0..1, grin 0..1, angry 0..1, lift 0..1.
  face(open, grin, angry, lift, dt) {
    const k = Math.min(1, dt * 14);
    if (this.brows) {
      this.brows.forEach((b, i) => {
        const s = i === 0 ? -1 : 1;
        const rz = b.rz - s * 0.38 * lift + s * 0.32 * angry;
        b.m.rotation.z += (rz - b.m.rotation.z) * k;
        b.m.position.y += (b.y + 0.014 * lift - 0.008 * angry - b.m.position.y) * k;
      });
    }
    const m = this.mouth;
    if (!m) return;
    const o = m.obj;
    if (m.kind === 'jaw') o.rotation.x += (open * 0.42 - o.rotation.x) * k;
    else {
      const sy = m.sy * (1 + open * (m.kind === 'box' ? 5 : m.kind === 'torus' ? 1.6 : 0.7));
      const sx = m.sx * (1 + grin * 0.35 - open * 0.15);
      o.scale.y += (sy - o.scale.y) * k;
      o.scale.x += (sx - o.scale.x) * k;
      o.position.y += (m.y - open * (m.kind === 'box' ? 0.012 : 0.006) - o.position.y) * k;
    }
  }

  // Capes, hoods, hair, plumes and tails: springs that settle towards a gentle draft, swing when
  // jolted (see kick) and fly about in a gust.
  updateSway(dt, t) {
    const h = Math.min(dt, 0.05);
    for (const sw of this.sway) {
      const want = (Math.sin(t * 1.3 + sw.ph) * 0.3 + Math.sin(t * 2.9 + sw.ph * 2) * 0.12 + this.gust * Math.sin(t * 9 + sw.ph) * 2.2) * sw.amp;
      sw.v += ((want - sw.a) * 30 - sw.v * 4) * h;
      sw.a += sw.v * h;
      sw.o.rotation.x = sw.base.x + sw.a;
      sw.o.rotation.z = sw.base.z + sw.a * 0.6 * Math.sin(sw.ph);
    }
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
    const dk = this.deathKind || 'fall';
    _axis.set(d.z, 0, -d.x); // turning about this tips the body's up towards d
    this.body.scale.set(1, 1, 1);
    if (dk === 'slump') {
      // jolted back by the shot, then pitching forward, face-down on the table, arms out over it
      this.body.quaternion.setFromAxisAngle(_axis, -kick * 0.3 + fall * 0.8 - bounce * 0.5);
      this.body.position.set(d.x * 0.03 * fall, SEAT_Y - 0.05 * fall + bounce * 0.2, -0.05 * fall);
      this.head.rotation.set(-kick * 0.5 + fall * 0.12, this.side * 0.95 * fall, this.side * 0.22 * fall);
      this.arms.forEach((a, i) => {
        const s = i === 0 ? -1 : 1;
        a.rotation.x = -1.05 - kick * 0.9 + (-0.4 + kick * 0.9) * fall;
        a.rotation.z = s * (-0.18 + 0.42 * fall);
      });
    } else {
      const back = dk === 'back';
      const side = dk === 'side';
      // over sideways: a sag first, then the topple; thrown back: a harder jolt, and further
      const fl = side ? Math.pow(f, 2.6) : fall;
      const kk = kick * (back ? 1.5 : side ? 0.35 : 1);
      const far = back ? 0.85 : side ? 0.42 : 0.52;
      this.body.quaternion.setFromAxisAngle(_axis, Math.min(1.52, kk * 0.38 + fl * 1.5) - bounce * 1.4);
      this.body.position.set(d.x * far * fl, SEAT_Y + (LIE_Y - SEAT_Y) * fl + bounce, d.z * far * fl);
      // the head snaps back, then rolls limply to one side
      this.head.rotation.set(-kk * 0.55 + fl * 0.15 + (side ? f * 0.3 * (1 - fl) : 0), this.side * (side ? 0.2 : 0.55) * fl, this.side * (side ? 0.6 : 0.3) * fl);
      // arms flung up by the shot, then lying along the body (out wide, thrown back)
      this.arms.forEach((a, i) => {
        const s = i === 0 ? -1 : 1;
        a.rotation.x = -1.05 - kk * 0.9 + (0.8 + kk * 0.9) * fl + (side ? f * 0.6 * (1 - fl) : 0);
        a.rotation.z = s * (-0.18 + (back ? 0.95 : 0.55) * fl);
      });
    }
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
