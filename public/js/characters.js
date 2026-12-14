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
const _yUp = new THREE.Vector3(0, 1, 0);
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
  gash: new THREE.MeshStandardMaterial({ color: '#1e0103', roughness: 0.15 }),
  rim: new THREE.MeshStandardMaterial({ color: '#7a1014', roughness: 0.45 }),
  run: new THREE.MeshStandardMaterial({ color: '#5a0207', roughness: 0.12 }),
  crack: new THREE.MeshStandardMaterial({ color: '#100806', roughness: 0.9 }),
  cloth: new THREE.MeshStandardMaterial({ color: '#cbbf9f', roughness: 0.95 }),
  soak: new THREE.MeshStandardMaterial({ color: '#6e0a0e', roughness: 0.6 }),
};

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
    this.head.position.y = 0.78;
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
    this.bandages = 0;
  }

  // A hit leaves its mark: a gash that bleeds (bone and steel crack instead), on the chest or
  // shoulders, roughly facing the shot. Cleared with the blood at the next round.
  wound(from = null) {
    // (always on the body, left and right of the chest in turn: the head and face stay clean)
    const side = this.marks % 2 === 0 ? -1 : 1;
    this.marks += 1;
    const group = this.body;
    const meshes = this.surfaces(group);
    const centre = new THREE.Vector3(0, 0.34, 0);
    const dir = new THREE.Vector3(side * (0.15 + Math.random() * 0.45), Math.random() * 0.4 - 0.15, 1);
    if (from) dir.add(this.root.worldToLocal(from.clone()).setY(0).normalize().multiplyScalar(0.4));
    dir.normalize();
    group.updateWorldMatrix(true, true);
    const o = group.localToWorld(centre.clone().addScaledVector(dir, 1.2));
    const c = group.localToWorld(centre.clone());
    _ray.set(o, c.sub(o).normalize());
    const hit = _ray.intersectObjects(meshes, false)[0];
    if (!hit) return;
    const p = group.worldToLocal(hit.point.clone());
    if (p.y > 0.58) return; // (nothing on the neck)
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
      b.userData.blood = true;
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
        const len = 0.013 + Math.random() * 0.011;
        const step = t1.clone().multiplyScalar(Math.cos(a)).addScaledVector(t2, Math.sin(a));
        add(WOUND.crack, at.clone().addScaledVector(step, len * 0.5), len * 0.55, 0.0035, 0.004, a);
        at = at.addScaledVector(step, len * 0.92);
        a += (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.5);
      }
      add(WOUND.crack, p, 0.006, 0.006, 0.003, 0); // the dent it started from
    } else {
      // a gash: dark and wet in the middle, a raw rim, and a trickle running down
      const w = 0.026;
      add(WOUND.rim, p, w * 1.25, w * 0.42, 0.006, tilt);
      add(WOUND.gash, p, w, w * 0.22, 0.008, tilt);
      const runs = 1 + Math.floor(Math.random() * 2);
      for (let i = 0; i < runs; i++) {
        const along = (Math.random() - 0.5) * w * 1.2;
        const len = 0.016 + Math.random() * 0.02;
        const at = p.clone().addScaledVector(t1, along * Math.cos(tilt)).addScaledVector(t2, -len * 0.7);
        add(WOUND.run, at, 0.0035, len * 0.75, 0.003, Math.PI / 2 + (Math.random() - 0.5) * 0.2 - Math.PI / 2);
      }
    }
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
      this.head.rotation.set(-kick * 0.5 + fall * 0.12, this.side * 0.95 * fall, this.side * 0.22 * fall);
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
      this.head.rotation.set(-kk * 0.55 + fl * 0.15 + (side ? f * 0.3 * (1 - fl) : 0), this.side * (side ? 0.2 : 0.55) * fl, this.side * (side ? 0.6 : 0.3) * fl);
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
    for (const e of this.eyes) {
      // (eyes half-shut)
      if (e.userData.lid) e.userData.lid.rotation.x += (0.2 - e.userData.lid.rotation.x) * Math.min(1, dt * 30);
      else e.scale.y += (0.12 - e.scale.y) * Math.min(1, dt * 30);
    }
  }

  dispose() {
    this.clearSplats();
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
