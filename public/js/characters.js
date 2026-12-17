// Black Roulette characters: eight grim regulars of the crypt table.
// Their bodies are modelled in charmodels.js, with lifelike proportions: sculpted heads with eyes
// that blink and dart about, lids, brows, noses, ears and lips; necks, shoulders, arms that bend at
// the elbow, five-fingered hands, legs folded onto the stool. This is the rig that moves them, the
// same for all eight: idle, fidget (more when the cylinder runs low), blink, aim (the hands go to
// the revolver's grip), cower when a gun points at them, flinch when shot, fall off the stool when
// slain, and four emotes (taunt, pray, laugh, shrug). Their faces move: eyes widen and brows knit
// with fear, mouths open to gasp, cry, laugh or mutter. Capes, hoods, hair, plumes and tails sway
// with every move and every gust. `voice` pitches their cries.
import * as THREE from 'three';
import { DecalGeometry } from '/vendor/three/examples/jsm/geometries/DecalGeometry.js';
import { buildCharacter, bake, plain, GEO as G, isPBR, setCharacterPBR as setModelsPBR } from './charmodels.js';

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
const LIE_Y = 0.13; // where the hips end up when the body lies on the floor
// The death fall: thrown back by the shot, off the stool, onto the floor (seconds from the shot).
export const DIE_LAND = 0.74; // when the body hits the floor (or the table)
// How a body goes down: off the stool backwards to one side, thrown straight back, toppled over
// sideways, or slumped forward face-down on the table.
export const DEATHS = ['fall', 'back', 'side', 'slump'];
const DIE_END = 4;
export function setCharacterPBR(v) {
  setModelsPBR(v);
}
const mat = (color, o) => plain(color, o);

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

function stool(root, color) {
  const g = new THREE.Group();
  const cushion = new THREE.Color(color).lerp(new THREE.Color('#120a0a'), 0.55);
  part(g, G.cyl, mat('#2a1a11', { rough: 0.7 }), [0, SEAT_Y - 0.06, 0], [0.28, 0.06, 0.28]);
  part(g, G.cyl, mat(`#${cushion.getHexString()}`, { rough: 0.95 }), [0, SEAT_Y - 0.015, 0], [0.24, 0.035, 0.24]);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    part(g, G.cyl, mat('#1c1b1d', { rough: 0.45, metal: 0.7 }), [Math.cos(a) * 0.18, (SEAT_Y - 0.08) / 2, Math.sin(a) * 0.18], [0.022, SEAT_Y - 0.08, 0.022], [Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12]);
  }
  root.add(g);
  bake(g);
}

// ---------------------------------------------------------------- blood on them
// A splash of blood, as a flat stain that follows the surface it lands on (a few shapes).
const bloodTex = [];
function bloodTexture(i) {
  if (bloodTex[i]) return bloodTex[i];
  const S = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d');
  let seed = 17 + i * 31;
  const r = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  g.fillStyle = '#ffffff';
  // a ragged middle, a few spatters round it, the odd streak flung out
  g.beginPath();
  const n = 18;
  for (let k = 0; k <= n; k++) {
    const a = (k / n) * Math.PI * 2;
    const rr = S * (0.16 + r() * 0.09);
    const x = S / 2 + Math.cos(a) * rr;
    const y = S / 2 + Math.sin(a) * rr;
    if (k) g.lineTo(x, y);
    else g.moveTo(x, y);
  }
  g.fill();
  for (let k = 0; k < 14; k++) {
    const a = r() * Math.PI * 2;
    const d = S * (0.22 + r() * 0.24);
    g.beginPath();
    g.arc(S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, 1 + r() * 4.5 * (1 - d / S), 0, Math.PI * 2);
    g.fill();
  }
  g.lineCap = 'round';
  g.strokeStyle = '#ffffff';
  for (let k = 0; k < 3; k++) {
    const a = r() * Math.PI * 2;
    g.lineWidth = 2 + r() * 3;
    g.beginPath();
    g.moveTo(S / 2 + Math.cos(a) * S * 0.18, S / 2 + Math.sin(a) * S * 0.18);
    g.lineTo(S / 2 + Math.cos(a) * S * (0.3 + r() * 0.12), S / 2 + Math.sin(a) * S * (0.3 + r() * 0.12));
    g.stroke();
  }
  const t = new THREE.CanvasTexture(cv);
  bloodTex[i] = t;
  return t;
}
// Fresh blood, then a little darker and duller as it dries, three steps: a deep red-brown,
// never black.
const DRY = new THREE.Color('#3e0d0b');
const bloodMats = new Map();
function bloodMat(color, stage, shape) {
  const key = `${color}|${stage}|${shape}|${isPBR()}`;
  if (!bloodMats.has(key)) {
    const c = new THREE.Color(color).lerp(DRY, [0, 0.3, 0.5, 0.62][stage]);
    const base = {
      color: c,
      alphaMap: bloodTexture(shape),
      transparent: true,
      opacity: [0.92, 0.88, 0.84, 0.8][stage],
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    };
    bloodMats.set(key, isPBR() ? new THREE.MeshStandardMaterial({ ...base, roughness: 0.18 + stage * 0.2, metalness: 0 }) : new THREE.MeshLambertMaterial(base));
  }
  return bloodMats.get(key);
}
const _helper = new THREE.Object3D();
const _inv = new THREE.Matrix4();
// Flat squares lying on a surface, as one geometry: each { p, n, size }.
function quads(list) {
  const pos = [];
  const nor = [];
  const uv = [];
  const idx = [];
  const t1 = new THREE.Vector3();
  const t2 = new THREE.Vector3();
  const v = new THREE.Vector3();
  list.forEach(({ p, n, size }, i) => {
    t1.set(0, 1, 0).cross(n);
    if (t1.lengthSq() < 1e-4) t1.set(1, 0, 0);
    t1.normalize();
    t2.crossVectors(n, t1);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      v.copy(p).addScaledVector(n, 0.003 + (i % 4) * 0.0004).addScaledVector(t1, (a * size) / 2).addScaledVector(t2, (b * size) / 2);
      pos.push(v.x, v.y, v.z);
      nor.push(n.x, n.y, n.z);
      uv.push((a + 1) / 2, (b + 1) / 2);
    }
    const k = i * 4;
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

// ---------------------------------------------------------------- the rig
const _ray = new THREE.Raycaster();
const _v = new THREE.Vector3();
const _n = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _axis = new THREE.Vector3();
const FIDGETS = ['drum', 'wipe', 'rub', 'shift', 'neck'];
const FIDGET_DUR = { drum: 1.6, wipe: 1.4, rub: 1.3, shift: 1.8, neck: 1.3 };
export const EMOTES = ['taunt', 'pray', 'laugh', 'shrug'];
const EMOTE_DUR = { taunt: 2.2, pray: 2.8, laugh: 2.2, shrug: 1.8 };
// how a sound moves the mouth: [seconds, how wide, wobble (per second, 0: none)]
const TALK = { gasp: [0.35, 0.85, 0], sigh: [0.9, 0.3, 0], groan: [0.75, 0.55, 9], cry: [0.6, 1, 0], laugh: [0.75, 0.8, 14], gulp: [0.15, 0.2, 0], taunt: [0.6, 0.6, 10], pray: [1.8, 0.22, 9], shrug: [0.4, 0.2, 0] };
const ease = (x) => x * x * (3 - 2 * x);
const clamp1 = (x) => Math.max(-1, Math.min(1, x));
const _zf = new THREE.Vector3(0, 0, 1);
// (for reaching: see Character.reach)
const _t = new THREE.Vector3();
const _d = new THREE.Vector3();
const _u = new THREE.Vector3();
const _p = new THREE.Vector3();
const _ua = new THREE.Vector3();
const _f = new THREE.Vector3();
const _fp = new THREE.Vector3();
const _x = new THREE.Vector3();
const _y = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _qa = new THREE.Quaternion();
const _e = new THREE.Euler();
const HIP = -Math.PI / 2; // (legs folded on the stool: thighs forward, shins down)
const KNEE = Math.PI / 2;
// wounds (see Character.wound and .bandage)
const WOUND = {
  cloth: new THREE.MeshStandardMaterial({ color: '#cbbf9f', roughness: 0.95 }),
  soak: new THREE.MeshStandardMaterial({ color: '#6e0a0e', roughness: 0.6 }),
};
// Bullet holes, painted: 'flesh' (skin and cloth: a torn, raw rim, blood soaking in round it and
// running down), 'bone' and 'steel' (chipped bright round the hole, with cracks), and the small,
// clean 'pellet' of the hellfire shotgun.
const holeMats = new Map();
function holeMat(kind) {
  if (holeMats.has(kind)) return holeMats.get(kind);
  const S = 256;
  const c = S / 2;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d');
  let seed = { flesh: 11, bone: 23, steel: 37, pellet: 53 }[kind];
  const r = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  // a ragged disc
  const blot = (rad, rough, fill, n = 26) => {
    g.fillStyle = fill;
    g.beginPath();
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const d = rad * (1 - rough / 2 + r() * rough);
      g.lineTo(c + Math.cos(a) * d, c + Math.sin(a) * d);
    }
    g.closePath();
    g.fill();
  };
  const run = (x, y, w, len, fill) => {
    g.strokeStyle = fill;
    g.lineCap = 'round';
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + (r() - 0.5) * 8, y + len * 0.5, x + (r() - 0.5) * 10, y + len);
    g.stroke();
    g.fillStyle = fill;
    g.beginPath();
    g.arc(x, y + len, w * 0.72, 0, Math.PI * 2);
    g.fill();
  };
  const hole = kind === 'pellet' ? S * 0.15 : S * 0.11;
  if (kind === 'bone' || kind === 'steel') {
    const bright = kind === 'bone' ? '#efe6cf' : '#70757f';
    g.strokeStyle = 'rgba(8,5,4,0.9)';
    g.lineJoin = 'round';
    for (let k = 0; k < 8; k++) {
      let a = (k / 8) * Math.PI * 2 + r() * 0.6;
      let x = c + Math.cos(a) * hole;
      let y = c + Math.sin(a) * hole;
      g.lineWidth = 5;
      for (let m = 0; m < 3; m++) {
        g.beginPath();
        g.moveTo(x, y);
        a += (r() - 0.5) * 1.1;
        x += Math.cos(a) * S * (0.06 + r() * 0.06);
        y += Math.sin(a) * S * (0.06 + r() * 0.06);
        g.lineTo(x, y);
        g.stroke();
        g.lineWidth *= 0.6;
      }
    }
    blot(hole * 1.65, 0.35, bright, 15);
    blot(hole * 1.25, 0.25, kind === 'bone' ? '#8d7f66' : '#34373d', 15);
    run(c - 3, c + hole * 0.8, 8, S * 0.2, 'rgba(74,3,7,0.9)');
  } else {
    // blood soaked in round it, in a ragged patch that thins outwards
    const wide = S * (kind === 'pellet' ? 0.34 : 0.27);
    for (let k = 0; k < 5; k++) blot(wide * (1.25 - k * 0.12), 0.35, `rgba(104,5,10,${0.22 + k * 0.1})`, 30);
    if (kind === 'flesh') {
      run(c - 13, c + hole * 0.7, 12, S * 0.32, 'rgba(120,6,12,0.95)');
      run(c + 12, c + hole * 0.7, 9, S * 0.22, 'rgba(120,6,12,0.95)');
      run(c + 1, c + hole * 0.8, 7, S * 0.14, 'rgba(120,6,12,0.95)');
    }
    blot(hole * 1.55, 0.26, '#9c1a1c', 40); // the raw rim
    blot(hole * 1.22, 0.2, '#320406', 40);
  }
  blot(hole, 0.16, '#000000', 40); // and the hole itself
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const base = { map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 };
  const m = new THREE.MeshLambertMaterial(base); // (no shine, or the candles light up the inside of the hole)
  holeMats.set(kind, m);
  return m;
}

// Where a head came off: a ragged, wet stump (a ring that hangs down in tatters, closed by a
// hollow), made once and shared. The broken end of the spine stands out of it.
const GORE = {
  meat: new THREE.MeshStandardMaterial({ color: '#660a0e', roughness: 0.22, side: THREE.DoubleSide }),
  bone: new THREE.MeshStandardMaterial({ color: '#d8ccb0', roughness: 0.6, side: THREE.DoubleSide }),
  dark: new THREE.MeshStandardMaterial({ color: '#1c0204', roughness: 0.3 }),
};
let stumpG = null;
function stumpGeo() {
  if (stumpG) return stumpG;
  const N = 22;
  const pos = [];
  const idx = [];
  let seed = 91;
  const r = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  // (radius 1, the cut at y = 0, the tatters hanging down to y = -1)
  const ring = (f) => {
    for (let k = 0; k < N; k++) {
      const a = (k / N) * Math.PI * 2;
      const [rad, y] = f(k);
      pos.push(Math.cos(a) * rad, y, Math.sin(a) * rad);
    }
  };
  ring(() => [1.08 + r() * 0.08, -0.22 - r() ** 2 * 1.3]);
  ring(() => [1.09, -0.12]);
  ring(() => [0.98 + r() * 0.08, 0.08 + r() * 0.3]);
  ring(() => [0.6 + r() * 0.12, -0.02 + r() * 0.16]);
  pos.push(0, -0.12, 0);
  for (let j = 0; j < 3; j++) {
    for (let k = 0; k < N; k++) {
      const a = j * N + k;
      const b = j * N + ((k + 1) % N);
      idx.push(a, a + N, b, b, a + N, b + N);
    }
  }
  for (let k = 0; k < N; k++) idx.push(3 * N + k, 4 * N, 3 * N + ((k + 1) % N));
  stumpG = new THREE.BufferGeometry();
  stumpG.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  stumpG.setIndex(idx);
  stumpG.computeVertexNormals();
  return stumpG;
}
// `bony`: the skeleton has only its spine to lose
function stump(bony) {
  const g = new THREE.Group();
  const add = (geo, m, y, sx, sy, z = 0) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(0, y, z);
    o.scale.set(sx, sy, sx);
    g.add(o);
  };
  if (!bony) {
    add(stumpGeo(), GORE.meat, 0, 0.053, 0.032);
    add(G.lowSphere, GORE.dark, 0.002, 0.011, 0.006, 0.026); // the windpipe
  }
  add(stumpGeo(), GORE.bone, bony ? 0.004 : 0.012, bony ? 0.02 : 0.0155, 0.02, bony ? 0 : -0.014);
  add(G.lowSphere, GORE.dark, bony ? 0.006 : 0.014, 0.007, 0.004, bony ? 0 : -0.014);
  return g;
}
const NECK_Y = 0.662; // how high up the body the neck is cut
const HEAD_Y = 0.78;
const FALL_G = 9.8;

// A face photo (an image framed by the camera guide, see facecam.js) made ready to wear: its
// edges fade out round the oval of the face, so it blends into the head.
export function facePhoto(img) {
  const W = 240;
  const H = 320;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  g.drawImage(img, 0, 0, W, H);
  g.globalCompositeOperation = 'destination-in';
  g.save();
  g.translate(W * 0.5, H * 0.49);
  const rx = W * 0.373;
  g.scale(1, (H * 0.46) / rx);
  const gr = g.createRadialGradient(0, 0, rx * 0.72, 0, 0, rx);
  gr.addColorStop(0, 'rgba(0,0,0,1)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(-W, -H, W * 2, H * 2);
  g.restore();
  return cv;
}

export class Character {
  // photo: a face photo (from facePhoto) worn in place of the character's own face
  constructor(index, { withStool = true, photo = null } = {}) {
    this.index = ((index % CHARACTERS.length) + CHARACTERS.length) % CHARACTERS.length;
    this.def = CHARACTERS[this.index];
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.body.position.y = SEAT_Y;
    this.head = new THREE.Group();
    this.head.position.y = HEAD_Y;
    this.body.add(this.head);
    this.root.add(this.body);
    this.eyes = [];
    this.arms = [];
    this.legs = [];
    this.sway = []; // parts that swing: capes, hoods, hair, plumes, tails
    this.brows = null;
    this.mouth = null;
    this.photo = photo;
    // (fills in the body, head, eyes, brows, mouth, arms, legs and what sways; returns the
    // geometries it made, freed with the character)
    this.geos = buildCharacter(this, this.index);
    if (withStool) stool(this.root, this.def.color);
    this.grip = null; // the revolver's grip (world), while they hold it: their hands go there
    this.gripAt = null;
    this.gripSelf = false; // held to their own head: one hand
    this.eyeYaw = 0; // the eyes dart about
    this.eyePitch = 0;
    this.eyeWant = { yaw: 0, pitch: 0 };
    this.eyeAt = 0.5;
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
    this.firstPerson = false; // seen through their own eyes: no fidgets that bring a hand up to the face
    this.gust = 0; // 0..1: a cold gust through the crypt (capes and hoods fly)
    this.wounds = 0; // 0..1, set by the table: how many of their candles have gone out
    this.marks = 0; // wounds drawn on them this round
    this.headOff = null; // blown off by a Hellfire shot: its flight and where it came to rest (see behead)
    this.bandages = 0;
  }

  // A hit leaves a bullet hole: torn, bloody cloth and skin (chipped and cracked bone or steel on
  // the Skeleton and the Dark Knight) on the chest, where a shot from `from` (world) goes in, and
  // another where it comes out at the back. The hellfire shotgun (`hell`) leaves a big one with
  // pellet holes scattered all round it. Cleared with the blood at the next round.
  wound(from = null, hell = false) {
    // (always on the body, left and right of the chest in turn: the head and face stay clean)
    const side = this.marks % 2 === 0 ? -1 : 1;
    this.marks += 1;
    const group = this.body;
    const meshes = this.surfaces(group);
    if (!meshes.length) return;
    this.root.updateMatrixWorld(true);
    const bony = this.def.kind === 'Skeleton';
    // (a hole in the skeleton's cowl is a hole in cloth)
    const kindOf = (mesh) => (this.def.kind === 'Dark Knight' ? 'steel' : bony && mesh.material.side !== THREE.DoubleSide ? 'bone' : 'flesh');
    // the way the shot came from, turned towards the front so the hole can be seen
    const toward = new THREE.Vector3(0, 0, 1);
    if (from) toward.addScaledVector(this.root.worldToLocal(from.clone()).setY(0).normalize(), 0.5);
    else toward.x = (Math.random() - 0.5) * 0.5;
    toward.normalize();
    const turn = group.getWorldQuaternion(new THREE.Quaternion()).invert();
    // what a shot along -way at this point of the torso hits first: { mesh, p, n } (in the body's space)
    const shoot = (aim, way) => {
      const o = group.localToWorld(aim.clone().addScaledVector(way, 0.9));
      _ray.set(o, group.localToWorld(aim.clone()).sub(o).normalize());
      const h = _ray.intersectObjects(meshes, false)[0];
      if (!h) return null;
      const n = h.face.normal.clone().transformDirection(h.object.matrixWorld);
      if (n.dot(_ray.ray.direction) > 0) n.negate(); // (the inside of a robe)
      const p = group.worldToLocal(h.point.clone());
      if (p.y > 0.57) return null; // (nothing on the neck)
      return { mesh: h.object, p, n: n.applyQuaternion(turn).normalize() };
    };
    // (high on the chest, above the hands; on the skeleton well to the side, where there's more than
    // a bare rib to hit, and not the inside of its back, seen through the ribs)
    let at = null;
    for (let i = 0; i < 8 && !at; i++) {
      const x = bony ? 0.1 + Math.random() * 0.05 : 0.025 + Math.random() * (hell ? 0.02 : 0.06);
      at = shoot(_v.set(side * x, 0.41 + Math.random() * 0.1, 0).clone(), toward);
      if (at && at.p.z < 0) at = null;
    }
    if (!at) return;
    const kind = kindOf(at.mesh);
    const keep = (geo, m) => {
      const o = new THREE.Mesh(geo, m);
      o.renderOrder = 3; // (over the blood)
      o.userData = { blood: true, own: true };
      group.add(o);
      this.blobs.push(o);
    };
    // the hole itself follows the folds of whatever it's in
    const size = hell ? 0.185 : 0.155;
    _helper.position.copy(group.localToWorld(at.p.clone()));
    _helper.lookAt(_v.copy(at.n).transformDirection(group.matrixWorld).add(_helper.position));
    _helper.rotateZ((Math.random() - 0.5) * 0.4);
    const geo = new DecalGeometry(at.mesh, _helper.position, _helper.rotation, new THREE.Vector3(size, size, size * 0.6));
    if (geo.attributes.position.count) keep(geo.applyMatrix4(_inv.copy(group.matrixWorld).invert()), holeMat(kind));
    else geo.dispose();
    // the little ones lie flat: the shotgun's pellets round it, and the way out at the back
    const flat = [];
    if (hell) {
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * Math.PI * 2 + Math.random() * 0.5;
        const d = 0.05 + Math.random() * 0.085;
        const h = shoot(_v.set(at.p.x * 0.6 + Math.cos(a) * d, at.p.y + Math.sin(a) * d, 0).clone(), toward);
        if (h) flat.push({ ...h, size: 0.034 + Math.random() * 0.014 });
      }
    }
    if (flat.length) keep(quads(flat), holeMat(kind === 'flesh' ? 'pellet' : kind));
    const back = shoot(_v.set(-at.p.x * 0.5, at.p.y, 0).clone(), toward.clone().negate());
    if (back) keep(quads([{ ...back, size: hell ? 0.15 : 0.1 }]), holeMat(kindOf(back.mesh)));
  }

  // A relit candle (a Blood Vial): a bandage wound round an arm, one after another.
  bandage() {
    const a = this.arms[this.bandages % Math.max(1, this.arms.length)];
    if (!a) return;
    const k = Math.floor(this.bandages / Math.max(1, this.arms.length));
    this.bandages += 1;
    const r = (a.userData.r || 0.05) * 1.05;
    const y = -(a.userData.len || 0.28) * (0.3 + (k % 3) * 0.22);
    for (let i = 0; i < 2; i++) {
      const b = new THREE.Mesh(G.cyl, WOUND.cloth);
      b.position.set(0, y - i * 0.022, 0);
      b.rotation.set(0.12 * (i ? -1 : 1), 0, 0.22 * (i ? 1 : -1));
      b.scale.set(r + i * 0.002, 0.02, r + i * 0.002);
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

  setAiming(on, self = false) {
    this.aimWant = on ? 1 : 0;
    if (on) this.gripSelf = !!self;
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
      this.mendHead();
      this.head.rotation.set(0, 0, 0);
      for (const l of this.legs) {
        l.rotation.x = HIP;
        l.userData.knee.rotation.x = KNEE;
      }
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

  // A Hellfire shot that kills takes the head clean off (call it after die, or setOut): it spins up
  // into the air, comes down at `spot` (in the root's own space: on the table in front of them),
  // bounces and comes to rest there, staring at the others. `seed` (0..1) varies it; the flight
  // depends only on the time since the shot, so every screen and the replay see the same one.
  // Returns when it lands, when it bounces again, and when it lies still (seconds after the shot).
  behead(spot, seed = 0.5) {
    if (this.headOff) return this.headOff;
    const rnd = (k) => {
      const x = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453;
      return x - Math.floor(x);
    };
    const bony = this.def.kind === 'Skeleton';
    const gore = [];
    const add = (parent, y, z, flip) => {
      const g = stump(bony);
      g.position.set(0, y, z);
      if (flip) g.rotation.x = Math.PI;
      parent.add(g);
      gore.push(g);
    };
    // the neck is cut short: whatever of it stood above the cut sinks down into the stump
    const cut = [];
    const wide = this.def.kind === 'Plague Doctor' ? 0.12 : 0.068; // (the cape of the hood round it too)
    for (const m of this.body.children) {
      if (!m.isMesh || m.userData.blood) continue;
      const from = m.geometry.attributes.position;
      let geo = null;
      for (let i = 0; i < from.count; i++) {
        const y = from.getY(i);
        if (y <= NECK_Y || m.position.lengthSq() > 1e-6 || Math.hypot(from.getX(i), from.getZ(i)) > wide) continue;
        geo ||= m.geometry.clone();
        geo.attributes.position.setY(i, NECK_Y + (y - NECK_Y) * 0.08);
      }
      if (geo) {
        cut.push({ m, whole: m.geometry });
        m.geometry = geo;
      }
    }
    this.root.updateMatrixWorld(true);
    this.root.attach(this.head);
    this.head.scale.set(1, 1, 1);
    add(this.body, NECK_Y + 0.008, 0.003, false);
    add(this.head, bony ? -0.068 : -0.1, bony ? -0.02 : -0.012, true);
    // how it ends up: upright on the stump of its neck, tipped to one side
    const s = rnd(1) < 0.5 ? -1 : 1;
    const restQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.08 - rnd(2) * 0.12, (rnd(3) - 0.5) * 0.7, s * (0.16 + rnd(4) * 0.2), 'YXZ'));
    this.head.updateMatrixWorld(true);
    let low = 0;
    _inv.copy(this.head.matrixWorld).invert();
    const lowest = (o) => {
      _m.multiplyMatrices(_inv, o.matrixWorld);
      const a = o.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) low = Math.min(low, _v.fromBufferAttribute(a, i).applyMatrix4(_m).applyQuaternion(restQ).y);
    };
    for (const o of this.head.children) if (o.isMesh) lowest(o); // (long hair and the like drape past the edge)
    gore[1].traverse((o) => { if (o.isMesh) lowest(o); });
    const rest = new THREE.Vector3(spot.x, spot.y - low - 0.004, spot.z);
    const p0 = this.head.position.clone();
    const up = 3.1 + rnd(5) * 0.4;
    const land = (up + Math.sqrt(Math.max(0, up * up + 2 * FALL_G * (p0.y - rest.y)))) / FALL_G;
    const b1 = 1.25; // (the two bounces: how fast it comes up off the table)
    const b2 = 0.5;
    const again = land + (2 * b1) / FALL_G;
    this.headOff = {
      gore, cut, p0, rest, restQ, up, b1, b2, land, again,
      q0: this.head.quaternion.clone(),
      axis: new THREE.Vector3(1, (rnd(6) - 0.5) * 0.5, (rnd(7) - 0.5) * 0.9).normalize(),
      turns: rnd(8) < 0.5 ? 2 : 3,
      still: again + (2 * b2) / FALL_G,
      side: s,
    };
    this.poseHead(this.dieT);
    return this.headOff;
  }

  // The severed head, T seconds after the shot.
  poseHead(T) {
    const F = this.headOff;
    const h = this.head;
    let k; // how far along it is, and how much of the spin is done
    let y = F.rest.y;
    if (T < F.land) {
      k = (T / F.land) * 0.8;
      y = F.p0.y + F.up * T - (FALL_G / 2) * T * T;
    } else if (T < F.again) {
      const t = T - F.land;
      k = 0.8 + (t / (F.again - F.land)) * 0.15;
      y += F.b1 * t - (FALL_G / 2) * t * t;
    } else if (T < F.still) {
      const t = T - F.again;
      k = 0.95 + (t / (F.still - F.again)) * 0.05;
      y += F.b2 * t - (FALL_G / 2) * t * t;
    } else k = 1;
    h.position.set(F.p0.x + (F.rest.x - F.p0.x) * k, Math.max(y, F.rest.y), F.p0.z + (F.rest.z - F.p0.z) * k);
    h.quaternion.copy(F.q0).slerp(F.restQ, Math.min(1, T / 0.25));
    if (k < 1) h.quaternion.premultiply(_q.setFromAxisAngle(F.axis, F.turns * Math.PI * 2 * k));
    else {
      // rocking to a standstill
      const t = T - F.still;
      h.quaternion.multiply(_q.setFromAxisAngle(_zf, F.side * 0.2 * Math.exp(-t * 5) * Math.sin(t * 15)));
    }
  }

  // ...and back on again (a new round, or the replay of the shot).
  mendHead() {
    const F = this.headOff;
    if (!F) return;
    this.headOff = null;
    for (const g of F.gore) g.removeFromParent();
    for (const { m, whole } of F.cut) {
      m.geometry.dispose();
      m.geometry = whole;
    }
    this.body.add(this.head);
    this.head.position.set(0, HEAD_Y, 0);
    this.head.scale.set(1, 1, 1);
  }

  // The stump of the neck (world), and which way it points.
  neckPoint(v, dir) {
    this.body.updateWorldMatrix(true, false);
    dir?.set(0, 1, 0).transformDirection(this.body.matrixWorld);
    return this.body.localToWorld(v.set(0, NECK_Y + 0.02, 0));
  }

  // Where the body is now (world): the middle of the torso.
  bodyPoint(v = new THREE.Vector3()) {
    return this.body.localToWorld(v.set(0, 0.3, 0));
  }

  flinch(kind) {
    this.react = { kind, t: 0 };
    this.kick(kind === 'hit' ? 1.4 : 0.7);
  }

  // What blood and wounds can land on: the skin, clothes and armour of the head or the body (not
  // the eyes, the mouth, or blood already there).
  surfaces(group) {
    const skip = new Set(this.blobs);
    return group.children.filter((o) => o.isMesh && !skip.has(o) && !o.userData.keep && !o.userData.blood);
  }

  // Blood where a shot hit: one to three small splashes lying flat on the clothes and skin of the
  // chest, belly and shoulders (never the head or face), roughly facing `from` (world).
  // n: how hard the hit was (more, up to three splashes).
  splat(color, n = 3, from = null) {
    const count = Math.max(1, Math.min(3, Math.round(n / 4)));
    const toward = from ? this.root.worldToLocal(from.clone()).setY(0).normalize() : null;
    this.root.updateWorldMatrix(true, true);
    // (only on the clothes and chest: never the head, so faces stay clean)
    const group = this.body;
    const meshes = this.surfaces(group);
    if (!meshes.length) return;
    const centre = new THREE.Vector3(0, 0.38, 0);
    for (let i = 0; i < count; i++) {
      let hit = null;
      for (let tries = 0; tries < 4 && !hit; tries++) {
        const dir = new THREE.Vector3((Math.random() - 0.5) * 1.3, Math.random() * 0.6 - 0.1, 0.7);
        if (toward) dir.addScaledVector(toward, 0.5);
        dir.normalize();
        const o = group.localToWorld(centre.clone().addScaledVector(dir, 0.8));
        const c = group.localToWorld(centre.clone());
        _ray.set(o, c.sub(o).normalize());
        const h = _ray.intersectObjects(meshes, false)[0];
        if (!h) continue;
        // (nothing above the collar)
        if (group.worldToLocal(_v.copy(h.point)).y > 0.6) continue;
        _n.copy(h.face.normal).transformDirection(h.object.matrixWorld);
        hit = h;
      }
      if (!hit) continue;
      const size = 0.05 + Math.random() * 0.045;
      _helper.position.copy(hit.point);
      _helper.lookAt(_v.copy(hit.point).add(_n));
      _helper.rotateZ(Math.random() * Math.PI * 2);
      const geo = new DecalGeometry(hit.object, hit.point, _helper.rotation, new THREE.Vector3(size, size, size * 0.7));
      if (!geo.attributes.position.count) {
        geo.dispose();
        continue;
      }
      geo.applyMatrix4(_inv.copy(group.matrixWorld).invert());
      const shape = Math.floor(Math.random() * 3);
      const d = new THREE.Mesh(geo, bloodMat(color, 0, shape));
      d.renderOrder = 2;
      d.userData = { born: performance.now(), color, shape, blood: true, own: true };
      group.add(d);
      this.blobs.push(d);
    }
  }

  // the blood on them dries: a step darker (a deep red-brown) and duller every ~16 s, after the
  // first few seconds
  ageSplats(now) {
    for (const b of this.blobs) {
      const u = b.userData;
      if (!u.born) continue;
      const st = Math.max(0, Math.min(3, Math.floor((now - u.born - 8000) / 16000) + 1));
      if (st > (u.st || 0)) {
        u.st = st;
        b.material = bloodMat(u.color, st, u.shape ?? 0);
      }
    }
  }

  clearSplats() {
    for (const b of this.blobs) {
      b.removeFromParent();
      if (b.userData.own) b.geometry.dispose();
    }
    this.blobs = [];
  }

  // Where the shoulders and elbows turn to put the palms on world point T (the revolver's grip):
  // both hands (the second just under the first), or the nearer one when it's held to their own
  // head. Two bones, elbows down and out. Per arm: { q: the shoulder's turn, el: the elbow's } or null.
  reach(T) {
    const tl = this.body.worldToLocal(_v.copy(T));
    const out = [null, null];
    let one = -1;
    if (this.gripSelf) {
      let best = Infinity;
      this.arms.forEach((a, i) => {
        const d = a.position.distanceToSquared(tl);
        if (d < best) {
          best = d;
          one = i;
        }
      });
    }
    this.arms.forEach((a, i) => {
      if (one >= 0 && i !== one) return;
      const s = i === 0 ? -1 : 1;
      const U = a.userData.len || 0.28;
      const F = (a.userData.fore || 0.25) + 0.055;
      _t.copy(tl);
      if (one < 0 && i === 1) _t.y -= 0.05;
      _d.copy(_t).sub(a.position);
      const dist = _d.length() || 1;
      _u.copy(_d).divideScalar(dist);
      const d = Math.max(Math.abs(U - F) + 0.01, Math.min(U + F - 0.004, dist));
      _p.set(s * 0.6, -1, -0.35).normalize();
      _p.addScaledVector(_u, -_p.dot(_u)).normalize();
      const al = Math.acos(clamp1((U * U + d * d - F * F) / (2 * U * d)));
      _ua.copy(_u).multiplyScalar(Math.cos(al)).addScaledVector(_p, Math.sin(al));
      _f.copy(_u).multiplyScalar(d).addScaledVector(_ua, -U).normalize();
      const bend = Math.acos(clamp1(_ua.dot(_f)));
      _fp.copy(_f).addScaledVector(_ua, -_ua.dot(_f));
      if (_fp.lengthSq() < 1e-6) _fp.copy(_p).negate();
      _fp.normalize();
      _y.copy(_ua).negate();
      _x.crossVectors(_y, _fp);
      _m.makeBasis(_x, _y, _fp);
      out[i] = { q: new THREE.Quaternion().setFromRotationMatrix(_m), el: -bend };
    });
    return out;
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
    } else if (free && !this.firstPerson) {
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
    // (the hands stay on the grip as the gun is put down, letting go as the arms come back)
    if (this.grip) (this.gripAt ||= new THREE.Vector3()).copy(this.grip);
    else if (this.aiming < 0.01) this.gripAt = null;
    const hands = this.gripAt && this.aiming > 0.01 && this.out < 0.05 ? this.reach(this.gripAt) : null;
    this.arms.forEach((a, i) => {
      const s = i === 0 ? -1 : 1;
      const rest = -1.05;
      const hold = -1.5;
      // shoulder: x swings the arm forward and up, z out to the side; el bends the elbow
      let x = rest + (hold - rest) * this.aiming + this.out * 0.9 - cheer * 1.9 + Math.sin(t * 1.7 + ph + i) * 0.03 + wd * 0.16 * (1 - this.aiming);
      let z = s * (-0.16 - this.aiming * 0.1 - cheer * 0.5);
      let el = -0.45 + 0.15 * this.aiming + this.out * 0.3 + cheer * 0.2;
      x += (-1.75 - x) * c;
      z += (-s * 0.45 - z) * c;
      el += (-1.35 - el) * c;
      if (fid) {
        const mine = fid.arm === i;
        if (fid.kind === 'drum' && mine) x -= 0.07 * Math.abs(Math.sin(fid.t * 15)) * Math.min(1, fe * 4);
        else if (fid.kind === 'wipe' && mine) {
          x += (-2.3 - x) * fe;
          z += (-s * 0.6 - z) * fe;
          el += (-1.9 - el) * fe;
        } else if (fid.kind === 'rub') {
          z += -s * 0.3 * fe;
          x += Math.sin(fid.t * 17 + i * Math.PI) * 0.06 * fe;
        }
      }
      // emotes: point and beckon, hands together, hold the belly, hands out
      if (ee) {
        let ex = x;
        let ez = z;
        let eel = el;
        if (ek === 'taunt') {
          if (i === 1) {
            ex = -1.6 + (em.t > 0.8 ? Math.sin(em.t * 13) * 0.14 : 0);
            ez = -0.05;
            eel = -0.1 - (em.t > 0.8 ? Math.abs(Math.sin(em.t * 13)) * 0.5 : 0);
          }
        } else if (ek === 'pray') {
          ex = -1.55;
          ez = -s * 0.5;
          eel = -1.05;
        } else if (ek === 'laugh') {
          ex = -0.5 + Math.sin(em.t * 24 + i) * 0.05;
          ez = -s * 0.3;
          eel = -1.25;
        } else if (ek === 'shrug') {
          ex = -0.6;
          ez = s * 0.7;
          eel = -1.3;
        }
        x += (ex - x) * ee;
        z += (ez - z) * ee;
        el += (eel - el) * ee;
      }
      const ik = hands?.[i];
      if (ik) {
        _qa.setFromEuler(_e.set(x, 0, z)).slerp(ik.q, this.aiming);
        a.quaternion.copy(_qa);
        el += (ik.el - el) * this.aiming;
      } else a.rotation.set(x, 0, z);
      if (a.userData.elbow) a.userData.elbow.rotation.x = el;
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
    const shut = this.out > 0.5 || this.blinkT > 0 || squint > 0.9;
    const lid = shut ? 0.12 : (1 - squint * 0.6) * (1 + fear * 0.3);
    const wide = 1 + fear * 0.25;
    // the eyes dart about, more often the more scared they are
    this.eyeAt -= dt * (1 + nv * 2.5);
    if (this.eyeAt <= 0) {
      this.eyeAt = 0.4 + Math.random() * 2.2;
      const far = Math.random() < 0.3;
      this.eyeWant.yaw = (Math.random() - 0.5) * (far ? 0.7 : 0.25);
      this.eyeWant.pitch = (Math.random() - 0.5) * (far ? 0.3 : 0.12);
    }
    const eyeK = Math.min(1, dt * 22);
    this.eyeYaw += (this.eyeWant.yaw * live - this.eyeYaw) * eyeK;
    this.eyePitch += (this.eyeWant.pitch * live - this.eyePitch) * eyeK;
    for (const e of this.eyes) {
      const ud = e.userData;
      if (ud.lid) {
        // an upper lid that drops to blink, lifts with fear and comes down to squint
        const want = shut ? 0.42 : ud.open - fear * 0.32 + (0.42 - ud.open) * squint * 0.55;
        ud.lid.rotation.x += (want - ud.lid.rotation.x) * Math.min(1, dt * 30);
        e.children[0].rotation.set(this.eyePitch, -Math.PI / 2 + this.eyeYaw, 0);
      } else {
        e.scale.y += (lid - e.scale.y) * Math.min(1, dt * 30);
        e.scale.x += (wide - e.scale.x) * Math.min(1, dt * 12);
      }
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
        b.m.position.y += (b.y + 0.005 * lift - 0.003 * angry - b.m.position.y) * k;
      });
    }
    const m = this.mouth;
    if (!m) return;
    const o = m.obj;
    if (m.kind === 'jaw') o.rotation.x += (open * 0.42 - o.rotation.x) * k;
    else if (m.kind === 'lips') {
      // the lower lip drops, the dark of the mouth opens behind, the corners pull back in a grin
      const lower = o.userData.lower;
      const inner = o.userData.inner;
      lower.position.y += (m.ly - open * 0.012 - lower.position.y) * k;
      inner.scale.y += (m.iy + open * 0.013 - inner.scale.y) * k;
      inner.position.y += (m.iy0 - open * 0.006 - inner.position.y) * k;
      o.scale.x += (1 + grin * 0.16 - open * 0.08 - o.scale.x) * k;
    } else {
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
      this.body.quaternion.setFromAxisAngle(_axis, -kick * 0.3 + fall * 0.9 - bounce * 0.5);
      this.body.position.set(d.x * 0.03 * fall, SEAT_Y - 0.05 * fall + bounce * 0.2, -0.05 * fall);
      if (!this.headOff) this.head.rotation.set(-kick * 0.5 + fall * 0.12, this.side * 0.95 * fall, this.side * 0.22 * fall);
      this.arms.forEach((a, i) => {
        const s = i === 0 ? -1 : 1;
        a.rotation.set(-1.05 - kick * 0.9 + (-0.4 + kick * 0.9) * fall, 0, s * (-0.18 + 0.42 * fall));
        if (a.userData.elbow) a.userData.elbow.rotation.x = -0.45 * (1 - fall) - 0.15 * fall;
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
      if (!this.headOff) this.head.rotation.set(-kk * 0.55 + fl * 0.15 + (side ? f * 0.3 * (1 - fl) : 0), this.side * (side ? 0.2 : 0.55) * fl, this.side * (side ? 0.6 : 0.3) * fl);
      // arms flung up by the shot, then lying along the body (out wide, thrown back)
      this.arms.forEach((a, i) => {
        const s = i === 0 ? -1 : 1;
        a.rotation.set(-1.05 - kk * 0.9 + (0.8 + kk * 0.9) * fl + (side ? f * 0.6 * (1 - fl) : 0), 0, s * (-0.18 + (back ? 0.95 : 0.55) * fl));
        if (a.userData.elbow) a.userData.elbow.rotation.x = -0.45 * (1 - fl) - 0.2 * fl;
      });
      // the legs come off the stool and straighten out (the knees stay a little bent)
      for (const l of this.legs) {
        l.rotation.x = HIP + (Math.PI / 2 - 0.4) * fl;
        l.userData.knee.rotation.x = KNEE - (Math.PI / 2 - 0.3) * fl;
      }
    }
    if (this.headOff) {
      this.poseHead(T);
      this.face(0.55, 0, 0, 0.4, dt); // (the jaw hanging open)
    }
    for (const e of this.eyes) {
      // (eyes half-shut)
      if (e.userData.lid) e.userData.lid.rotation.x += (0.2 - e.userData.lid.rotation.x) * Math.min(1, dt * 30);
      else e.scale.y += (0.12 - e.scale.y) * Math.min(1, dt * 30);
    }
  }

  dispose() {
    this.clearSplats();
    this.mendHead();
    this.root.removeFromParent();
    for (const g of this.geos || []) g.dispose();
    this.geos = [];
    this.photoMat?.dispose();
    this.photoTex?.dispose();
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
    cam.position.set(0.34, 1.36, 1.3);
    cam.lookAt(0, 1.21, 0);
    thumbs = CHARACTERS.map((_, i) => {
      const c = new Character(i, { withStool: false });
      c.root.rotation.y = 0.18;
      c.update(0.016, 1);
      scene.add(c.root);
      r.render(scene, cam);
      const url = canvas.toDataURL('image/png');
      c.dispose();
      return url;
    });
    r.dispose();
    r.forceContextLoss();
  } catch {
    thumbs = CHARACTERS.map(() => '');
  }
  return thumbs;
}
