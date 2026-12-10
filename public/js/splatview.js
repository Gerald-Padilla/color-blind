// Black Roulette at the table: seats and characters, the revolver and its rounds, item tokens,
// gunshots and blood, the camera and the turn HUD. The server (splat-game.js) runs the rules; this
// only shows them and sends choices. (Messages still say "splat", "paint" and "dud": a live round is
// a "paint" pod and a blank a "dud", from when this mode was Color Splat.)
import * as THREE from 'three';
import { Character, CHARACTERS } from './characters.js';
import { TABLE } from './splatmap.js';

export const ITEM_INFO = {
  lens: { icon: '👁️', name: "Seer's Eye", desc: 'See whether the next round is live or a blank. Only you see it.' },
  sponge: { icon: '🩸', name: 'Blood Vial', desc: 'Drink it to relight one of your candles (one life back).' },
  pump: { icon: '🪝', name: 'Grave Hook', desc: 'Pull the next round out without firing it. Everyone sees what it was.' },
  brush: { icon: '🔥', name: 'Hellfire Round', desc: 'Your next live hit snuffs out 2 candles.' },
  glue: { icon: '⛓️', name: 'Shackles', desc: 'Pick a player: they lose their next turn.' },
  swap: { icon: '🔮', name: 'Hex', desc: 'Curse the next round: live becomes a blank, a blank becomes live.' },
  umbrella: { icon: '🛡️', name: 'Ward', desc: 'Stops the next live round that would hit you.' },
  spinner: { icon: '⏳', name: 'Hourglass', desc: 'Reverse the turn order (needs 3 or more alive).' },
  magnet: { icon: '✋', name: "Thief's Hand", desc: "Steal a random item from another player's tray." },
};
const NEEDS_TARGET = new Set(['glue', 'magnet']);
const SEAT_R = 1.62;
const TOP = TABLE.h;
const TAU = Math.PI * 2;
const BLOOD = '#5e0206';
const GUN_SCALE = 1.45; // a little bigger than life, so it reads from across the table
const REST_Y = TOP + 0.05 * GUN_SCALE; // lying on its side on the table
const ROUND_SCALE = 2.3; // rounds are shown a little bigger than life, so they read across the table
const SERIF = 'Georgia, "Times New Roman", serif';
const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (id) => document.getElementById(id);
const smooth = (k) => k * k * (3 - 2 * k);

// ---------------------------------------------------------------- little textures
const texCache = new Map();
function emojiTex(icon) {
  if (texCache.has(icon)) return texCache.get(icon);
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  g.fillStyle = '#1a110e';
  g.beginPath();
  g.arc(64, 64, 60, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = 6;
  g.strokeStyle = '#a5823d';
  g.stroke();
  g.font = `72px ${EMOJI_FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(icon, 64, 70);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(icon, t);
  return t;
}

function labelSprite(w = 320, h = 128, scale = 1) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sp.renderOrder = 10;
  sp.scale.set((w / h) * 0.34 * scale, 0.34 * scale, 1);
  sp.userData.cv = cv;
  return sp;
}

// A chat line as a speech bubble: up to three wrapped lines, the last one cut short with … if needed.
function drawBubble(cv, text) {
  const g = cv.getContext('2d');
  const W = cv.width;
  const H = cv.height;
  g.clearRect(0, 0, W, H);
  g.font = `600 30px system-ui, ${EMOJI_FONT}`;
  const maxW = W - 56;
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (g.measureText(next).width <= maxW) line = next;
    else {
      if (line) lines.push(line);
      line = word;
      // a single word wider than the bubble: break it by characters
      while (g.measureText(line).width > maxW) {
        const chars = Array.from(line);
        let n = chars.length - 1;
        while (n > 1 && g.measureText(chars.slice(0, n).join('')).width > maxW) n -= 1;
        lines.push(chars.slice(0, n).join(''));
        line = chars.slice(n).join('');
      }
    }
  }
  if (line) lines.push(line);
  if (lines.length > 3) {
    lines.length = 3;
    let last = Array.from(lines[2]);
    while (last.length && g.measureText(`${last.join('')}…`).width > maxW) last.pop();
    lines[2] = `${last.join('')}…`;
  }
  const lh = 36;
  const w = Math.min(W - 8, Math.max(...lines.map((l) => g.measureText(l).width)) + 40);
  const h = lines.length * lh + 22;
  const x = (W - w) / 2;
  const y = H - 22 - h;
  g.fillStyle = '#1c1411';
  g.strokeStyle = '#8a6a30';
  g.lineWidth = 5;
  roundRect(g, x, y, w, h, 22);
  g.fill();
  g.stroke();
  // the tail, pointing down at the speaker
  g.beginPath();
  g.moveTo(W / 2 - 14, y + h - 2);
  g.lineTo(W / 2, H - 4);
  g.lineTo(W / 2 + 14, y + h - 2);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillRect(W / 2 - 12, y + h - 6, 24, 6);
  g.fillStyle = '#efe3c8';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  lines.forEach((l, i) => g.fillText(l, W / 2, y + 11 + lh * (i + 0.5)));
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

// Lives as candles on a name tag: lit ones burn, spent ones are smoking stubs.
function drawCandles(g, cx, y, max, hp) {
  const step = 30;
  const x0 = cx - ((max - 1) * step) / 2;
  for (let i = 0; i < max; i++) {
    const x = x0 + i * step;
    if (i < hp) {
      g.fillStyle = '#e8dcc0';
      g.fillRect(x - 7, y - 12, 14, 28);
      g.fillStyle = '#c9b996';
      g.fillRect(x - 7, y - 12, 4, 28);
      const grd = g.createRadialGradient(x, y - 22, 0, x, y - 22, 13);
      grd.addColorStop(0, 'rgba(255,244,200,1)');
      grd.addColorStop(0.45, 'rgba(255,160,50,0.95)');
      grd.addColorStop(1, 'rgba(255,80,0,0)');
      g.fillStyle = grd;
      g.beginPath();
      g.ellipse(x, y - 22, 7, 12, 0, 0, TAU);
      g.fill();
    } else {
      g.fillStyle = '#4d433c';
      g.fillRect(x - 7, y + 4, 14, 12);
      g.strokeStyle = 'rgba(170,160,150,0.55)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x, y + 2);
      g.quadraticCurveTo(x + 8, y - 6, x - 2, y - 14);
      g.quadraticCurveTo(x - 8, y - 20, x + 2, y - 28);
      g.stroke();
    }
  }
}

function spriteTex(draw, w = 128, h = w) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function radial(stops) {
  return (g, w) => {
    const c = w / 2;
    const grd = g.createRadialGradient(c, c, 0, c, c, c);
    for (const [k, col] of stops) grd.addColorStop(k, col);
    g.fillStyle = grd;
    g.fillRect(0, 0, w, w);
  };
}
function blot(g, x, y, r, color) {
  const p1 = Math.random() * TAU;
  const p2 = Math.random() * TAU;
  g.fillStyle = color;
  g.beginPath();
  for (let k = 0; k <= 40; k++) {
    const a = (k / 40) * TAU;
    const rr = r * (0.8 + 0.16 * Math.sin(a * 3 + p1) + 0.09 * Math.sin(a * 7 + p2));
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.fill();
  for (let i = 0; i < 10; i++) {
    const a = Math.random() * TAU;
    const d = r * (1.05 + Math.random() * 0.8);
    g.beginPath();
    g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * (0.04 + Math.random() * 0.09), 0, TAU);
    g.fill();
  }
}
// a ragged star of fire for the muzzle flash
const FLASH_TEX = spriteTex((g, w) => {
  const c = w / 2;
  const grd = g.createRadialGradient(c, c, 0, c, c, c);
  grd.addColorStop(0, 'rgba(255,255,235,1)');
  grd.addColorStop(0.22, 'rgba(255,214,120,0.95)');
  grd.addColorStop(0.55, 'rgba(255,110,25,0.5)');
  grd.addColorStop(1, 'rgba(255,50,0,0)');
  g.fillStyle = grd;
  g.beginPath();
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU;
    const r = i % 2 ? c * 0.3 : c * (0.7 + Math.random() * 0.3);
    g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r);
  }
  g.fill();
});
const SMOKE_TEX = spriteTex(radial([[0, 'rgba(170,162,150,0.6)'], [0.6, 'rgba(120,112,104,0.25)'], [1, 'rgba(90,85,80,0)']]), 64);
const MIST_TEX = spriteTex(radial([[0, 'rgba(140,4,10,0.95)'], [0.5, 'rgba(110,2,8,0.55)'], [1, 'rgba(70,0,4,0)']]), 64);
const WARD_TEX = spriteTex(radial([[0, 'rgba(200,240,255,0.9)'], [0.5, 'rgba(110,200,255,0.35)'], [1, 'rgba(60,140,255,0)']]), 64);
const POOL_TEX = spriteTex((g, w) => {
  blot(g, w / 2, w / 2, w * 0.3, 'rgba(70,2,6,0.95)');
  blot(g, w / 2 - 6, w / 2 - 4, w * 0.18, 'rgba(105,6,12,0.9)');
}, 256);
const DROP_GEO = new THREE.SphereGeometry(1, 6, 4);
const DROP_MAT = new THREE.MeshBasicMaterial({ color: '#6a0309' });
const STAIN_GEO = new THREE.CircleGeometry(1, 10).rotateX(-Math.PI / 2);
const STAIN_MAT = new THREE.MeshStandardMaterial({ color: BLOOD, roughness: 0.2, metalness: 0, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
const POOL_GEO = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const POOL_MAT = new THREE.MeshStandardMaterial({ map: POOL_TEX, transparent: true, depthWrite: false, roughness: 0.15, metalness: 0, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
const BEAM_GEO = new THREE.CylinderGeometry(0.005, 0.005, 1, 6).translate(0, 0.5, 0).rotateX(Math.PI / 2);

// ---------------------------------------------------------------- the revolver
// A six-shooter from simple shapes: blued steel, a wooden grip, brass fittings. Forward (the
// barrel) is +z, up is +y. The cylinder turns, the hammer cocks, chambers show the rounds in them.
const mats = {};
function mat(key, o) {
  if (!mats[key]) mats[key] = new THREE.MeshStandardMaterial(o);
  return mats[key];
}
function makeRevolver() {
  const g = new THREE.Group();
  const steel = mat('steel', { color: '#3a3d43', roughness: 0.3, metalness: 0.8 });
  const dark = mat('bore', { color: '#070707', roughness: 0.7, metalness: 0.3 });
  const wood = mat('grip', { color: '#3b1f12', roughness: 0.55 });
  const brass = mat('fittings', { color: '#9a7634', roughness: 0.3, metalness: 0.9 });
  const add = (parent, geo, m, [x, y, z], [rx = 0, ry = 0, rz = 0] = [], shadow = true) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = shadow;
    parent.add(mesh);
    return mesh;
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const tube = (r1, r2, len, seg = 14) => new THREE.CylinderGeometry(r1, r2, len, seg).rotateX(Math.PI / 2); // along z
  // frame, top strap, barrel, ejector rod, sight and the bore
  add(g, box(0.044, 0.07, 0.13), steel, [0, 0, 0]);
  add(g, box(0.03, 0.014, 0.12), steel, [0, 0.062, 0.005]);
  add(g, tube(0.017, 0.019, 0.26), steel, [0, 0.036, 0.18]);
  add(g, box(0.012, 0.014, 0.26), steel, [0, 0.056, 0.18]);
  add(g, tube(0.009, 0.009, 0.15, 10), steel, [0, 0.008, 0.125]);
  add(g, box(0.006, 0.02, 0.02), steel, [0, 0.064, 0.302]);
  add(g, new THREE.CircleGeometry(0.0095, 12), dark, [0, 0.036, 0.3105], [], false);
  // the cylinder: six chambers, and a brass band that glows while a Hellfire Round waits
  const cyl = new THREE.Group();
  cyl.position.set(0, 0.012, 0.005);
  g.add(cyl);
  add(cyl, tube(0.048, 0.048, 0.085, 18), steel, [0, 0, 0]);
  const glow = mat('band', { color: '#9a7634', roughness: 0.3, metalness: 0.9, emissive: '#ff2a08', emissiveIntensity: 0 });
  add(cyl, new THREE.TorusGeometry(0.048, 0.005, 6, 28), glow, [0, 0, 0.03]);
  const tipMat = mat('lead', { color: '#8a4528', roughness: 0.35, metalness: 0.75 });
  const tips = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const x = Math.cos(a) * 0.028;
    const y = Math.sin(a) * 0.028;
    add(cyl, new THREE.CircleGeometry(0.011, 12), dark, [x, y, 0.0428], [], false);
    const tip = add(cyl, new THREE.SphereGeometry(0.0092, 10, 6), tipMat, [x, y, 0.039], [], false);
    tip.scale.z = 0.7;
    tips.push(tip);
    const fa = a + Math.PI / 6;
    add(cyl, box(0.008, 0.008, 0.062), dark, [Math.cos(fa) * 0.046, Math.sin(fa) * 0.046, 0], [0, 0, fa], false);
  }
  // hammer (cocks back), trigger and guard
  const hammer = new THREE.Group();
  hammer.position.set(0, 0.05, -0.062);
  g.add(hammer);
  add(hammer, box(0.014, 0.05, 0.02), steel, [0, 0.018, -0.008], [-0.35, 0, 0]);
  add(hammer, box(0.022, 0.01, 0.026), steel, [0, 0.043, -0.02], [-0.35, 0, 0]);
  add(g, new THREE.TorusGeometry(0.026, 0.005, 6, 16, Math.PI), steel, [0, -0.036, 0.005], [0, Math.PI / 2, Math.PI]);
  add(g, box(0.006, 0.03, 0.008), steel, [0, -0.045, 0.008], [0.3, 0, 0]);
  // the grip: dark wood, brass medallions and a brass butt cap
  const grip = new THREE.Group();
  grip.position.set(0, -0.028, -0.068);
  grip.rotation.x = 0.42;
  g.add(grip);
  add(grip, box(0.04, 0.14, 0.055), wood, [0, -0.065, 0]);
  add(grip, box(0.043, 0.016, 0.06), brass, [0, -0.138, 0]);
  for (const sx of [-1, 1]) add(grip, new THREE.CylinderGeometry(0.008, 0.008, 0.004, 10), brass, [sx * 0.0215, -0.05, 0], [0, 0, Math.PI / 2], false);
  g.scale.setScalar(GUN_SCALE);
  g.userData = { cyl, hammer, tips, glow, tip: new THREE.Vector3(0, 0.036, 0.315) };
  return g;
}

// A cartridge, standing on its base. Live: brass case and a copper-lead bullet. Blank: a dull
// nickel case with a crimped, wax-sealed end (no bullet).
const ROUND_GEO = {
  casing: new THREE.CylinderGeometry(0.011, 0.011, 0.042, 12).translate(0, 0.021, 0),
  rim: new THREE.CylinderGeometry(0.0128, 0.0128, 0.004, 12).translate(0, 0.002, 0),
  bullet: new THREE.SphereGeometry(0.0106, 12, 8, 0, TAU, 0, Math.PI / 2).scale(1, 1.9, 1).translate(0, 0.042, 0),
  crimp: new THREE.ConeGeometry(0.011, 0.014, 12).translate(0, 0.049, 0),
};
function makeRound(live) {
  const g = new THREE.Group();
  const casing = live ? mat('brass', { color: '#b08a3e', roughness: 0.28, metalness: 0.9 }) : mat('nickel', { color: '#7a766f', roughness: 0.45, metalness: 0.7 });
  const top = live ? [ROUND_GEO.bullet, mat('lead', { color: '#8a4528', roughness: 0.35, metalness: 0.75 })] : [ROUND_GEO.crimp, mat('wax', { color: '#d9cfb8', roughness: 0.6, metalness: 0.1 })];
  for (const [geo, m] of [[ROUND_GEO.casing, casing], [ROUND_GEO.rim, casing], top]) {
    const mesh = new THREE.Mesh(geo, m);
    mesh.castShadow = true;
    g.add(mesh);
  }
  return g;
}

// A Ward: a pale dome of light over the head, with sparks running round its rim.
function makeWard() {
  const g = new THREE.Group();
  const add = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.46, 24, 12, 0, TAU, 0, Math.PI * 0.62), new THREE.MeshBasicMaterial({ color: '#4aa8e8', opacity: 0.16, side: THREE.DoubleSide, ...add }));
  const ringY = 0.46 * Math.cos(Math.PI * 0.62);
  const ringR = 0.46 * Math.sin(Math.PI * 0.62);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(ringR, 0.009, 6, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#a8e4ff', opacity: 0.85, ...add }));
  ring.position.y = ringY;
  g.add(shell, ring);
  for (let i = 0; i < 4; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: WARD_TEX, ...add }));
    const a = (i / 4) * TAU;
    sp.position.set(Math.cos(a) * ringR, ringY, Math.sin(a) * ringR);
    sp.scale.setScalar(0.12);
    g.add(sp);
  }
  return g;
}

// Shackles on the table in front of a player who loses their next turn.
function makeShackles() {
  const g = new THREE.Group();
  const iron = mat('iron', { color: '#2a2829', roughness: 0.5, metalness: 0.8 });
  const cuff = new THREE.TorusGeometry(0.055, 0.013, 8, 20);
  const link = new THREE.TorusGeometry(0.022, 0.007, 6, 12);
  for (const sx of [-1, 1]) {
    const c = new THREE.Mesh(cuff, iron);
    c.rotation.x = Math.PI / 2;
    c.position.set(sx * 0.12, 0.013, 0);
    g.add(c);
  }
  for (let i = 0; i < 4; i++) {
    const l = new THREE.Mesh(link, iron);
    l.scale.set(1.3, 1, 1);
    l.position.set(-0.06 + i * 0.04, 0.012, 0);
    if (i % 2) l.rotation.x = Math.PI / 2;
    g.add(l);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

// ---------------------------------------------------------------- view
export class SplatView {
  constructor({ scene, camera, sfx, fx, ui, send, world }) {
    this.scene = scene;
    this.world = world || (() => null); // the current map (it holds the light the muzzle flash uses)
    this.camera = camera;
    this.sfx = sfx;
    this.fx = fx;
    this.ui = ui;
    this.send = send;
    this.group = new THREE.Group();
    this.group.name = 'splat';
    this.active = false;
    this.seats = new Map(); // id -> seat
    this.room = null;
    this.s = null;
    this.me = null;
    this.round = -1;
    this.turn = null;
    this.tweens = [];
    this.targeting = null; // { slot, item }
    this.busyUntil = 0; // local: don't send while an animation plays
    this.pending = new Set(); // ids about to be hit (their slump waits for the impact)
    this.shake = 0;
    this.camLook = new THREE.Vector3(0, 0.95, 0);
    this.camPos = new THREE.Vector3(0, 3, 4);
    this.focus = null; // world point the table is looking at
    this.gun = makeRevolver();
    this.group.add(this.gun);
    makeRound(true);
    makeRound(false); // (builds the cartridge materials now, so they get the shine below)
    // Metal needs something to reflect, and the crypt is nearly black: give the gun and the
    // brass their own soft reflections (computers), or make them less metallic (phones).
    for (const m of Object.values(mats)) {
      if (m.metalness < 0.5) continue;
      if (scene.environment) {
        m.envMap = scene.environment;
        m.envMapIntensity = 0.55;
      } else m.metalness = 0.35;
      m.needsUpdate = true;
    }
    this.blWant = { pos: new THREE.Vector3(0, REST_Y, 0), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2, 'YXZ')), wobble: 0 };
    this.gunPos = this.blWant.pos.clone(); // where the gun is (before the hand shake and recoil)
    this.gunQuat = this.blWant.quat.clone();
    this.recoil = 0;
    this.hammerWant = 0;
    this.hellfire = false;
    this.flashT = 0;
    this.parts = []; // smoke, flashes, sparks and drops of blood in flight
    this.stains = []; // blood left on the table and the floor this round
    this.label = labelSprite(400, 128, 1.4);
    this.label.position.set(0, TOP + 0.85, 0);
    this.label.visible = false;
    this.group.add(this.label);
    this.raycaster = new THREE.Raycaster();
    this._dummy = new THREE.Object3D();
    this.buildHud();
    window.addEventListener('keydown', (e) => this.onKey(e));
  }

  // ---------------------------------------------------------------- lifecycle
  activate() {
    if (this.active) return;
    this.active = true;
    this.snapCam = true; // jump straight to the seat view the first frame
    this.scene.add(this.group);
    $('splatHud').classList.remove('hidden');
    document.body.classList.add('at-table');
  }

  deactivate() {
    if (!this.active) return;
    this.active = false;
    document.body.classList.remove('at-table');
    this.scene.remove(this.group);
    for (const seat of this.seats.values()) this.removeSeat(seat);
    this.seats.clear();
    for (const t of this.tweens) t.cleanup?.();
    this.tweens = [];
    for (const p of this.parts) this.endPart(p);
    this.parts = [];
    this.clearStains();
    this.recoil = 0;
    const flash = this.world()?.flash;
    if (flash) flash.intensity = 0;
    this.targeting = null;
    this.turn = null;
    this.round = -1;
    this.s = null;
    this.label.visible = false;
    $('splatHud').classList.add('hidden');
    if (this.camera.fov !== 70) {
      this.camera.fov = 70;
      this.camera.updateProjectionMatrix();
    }
  }

  get myTurn() {
    return !!this.s && this.room?.phase === 'play' && this.s.turn === this.me && !this.s.busy && performance.now() >= this.busyUntil;
  }

  seated(id) {
    return !!this.s && this.s.seats.includes(id);
  }

  // A seated player; someone who left mid-round keeps the name and character they sat down with.
  info(id) {
    return this.room?.players.find((p) => p.id === id) || this.s?.who?.[id] || null;
  }

  name(id) {
    return id === this.me ? 'You' : this.info(id)?.name || 'Someone';
  }

  charOf(id) {
    const c = this.info(id)?.char;
    return CHARACTERS[c >= 0 ? c % CHARACTERS.length : 0];
  }

  // ---------------------------------------------------------------- state
  sync(room, me) {
    const s = room.splat;
    const on = room.settings?.game === 'splat' && s && (room.phase === 'play' || room.phase === 'results' || room.phase === 'final');
    if (!on) return this.deactivate();
    this.activate();
    const prevTurn = this.s?.turn;
    this.room = room;
    this.me = me;
    this.s = s;
    if (room.round !== this.round) {
      this.round = room.round;
      for (const seat of this.seats.values()) {
        seat.ch.clearSplats();
        seat.ch.setOut(false);
      }
      this.clearStains();
      this.targeting = null;
    }

    // seats, laid out evenly around the table
    const n = s.seats.length;
    for (const [id, seat] of this.seats) {
      if (!s.seats.includes(id)) {
        this.removeSeat(seat);
        this.seats.delete(id);
      }
    }
    s.seats.forEach((id, i) => {
      const info = this.info(id);
      const char = info && info.char >= 0 ? info.char : i;
      let seat = this.seats.get(id);
      if (seat && seat.char !== char) {
        this.removeSeat(seat);
        seat = null;
      }
      if (!seat) {
        seat = this.addSeat(id, char);
        this.seats.set(id, seat);
      }
      const a = Math.PI / 2 + (i / n) * Math.PI * 2;
      seat.angle = a;
      seat.root.position.set(Math.cos(a) * SEAT_R, 0, Math.sin(a) * SEAT_R);
      seat.root.rotation.y = Math.atan2(-seat.root.position.x, -seat.root.position.z);
      const out = !(s.hp[id] > 0);
      if (!this.pending.has(id)) seat.ch.setOut(out);
      seat.umbrella.visible = s.umbrella.includes(id) && !out && id !== me; // yours would block your view
      seat.glue.visible = s.glued.includes(id) && !out;
      this.drawTag(seat, id);
      this.syncTokens(seat, s.items[id] || []);
    });
    if (this.targeting && (s.items[me] || [])[this.targeting.slot] !== this.targeting.item) {
      const k = (s.items[me] || []).indexOf(this.targeting.item);
      this.targeting = k >= 0 ? { slot: k, item: this.targeting.item } : null;
    }

    this.gun.userData.tips.forEach((m, i) => { m.visible = i < s.left; });
    this.hellfire = !!s.brush;
    if (s.turn !== prevTurn) this.onTurn(s.turn);
    if (room.phase === 'results' && room.result?.winner) {
      const w = this.seats.get(room.result.winner);
      if (w && !w.cheered) {
        w.cheered = true;
        w.ch.flinch('cheer');
        this.focus = w.root.position.clone().setY(1.2);
      }
    } else for (const seat of this.seats.values()) seat.cheered = false;
    this.renderHud();
  }

  addSeat(id, char) {
    const ch = new Character(char);
    const root = ch.root;
    root.userData.seatId = id;
    root.traverse((o) => { o.userData.seatId = id; });
    const tag = labelSprite(320, 128, 0.8);
    tag.position.y = ch.headY + 0.55;
    root.add(tag);
    const umbrella = makeWard(); // (a Ward: the server still calls it an umbrella)
    umbrella.position.y = ch.headY;
    umbrella.visible = false;
    root.add(umbrella);
    const glue = makeShackles(); // (Shackles: the server still calls them glue)
    glue.position.set(0, TOP, 0.44);
    glue.visible = false;
    root.add(glue);
    this.group.add(root);
    return { id, char, ch, root, tag, umbrella, glue, tokens: [], tagKey: '', angle: 0 };
  }

  removeSeat(seat) {
    if (seat.bubble) seat.bubble.material.map.dispose();
    for (const t of seat.tokens) t.mesh.removeFromParent();
    seat.ch.dispose();
  }

  // A chat line from someone at the table pops up over their character for a few seconds.
  // Not over your own: it would sit right in front of your camera (you see it in the chat anyway).
  say(id, text) {
    const seat = this.active && id !== this.me && this.seats.get(id);
    if (!seat) return;
    if (!seat.bubble) {
      seat.bubble = labelSprite(512, 192, 1);
      // same size on screen however far across the table they sit, with the tail's tip just over their head
      seat.bubble.material.sizeAttenuation = false;
      seat.bubble.center.set(0.5, 0.02);
      seat.bubble.position.y = seat.ch.headY + 0.42;
      seat.root.add(seat.bubble);
    }
    drawBubble(seat.bubble.userData.cv, text);
    seat.bubble.material.map.needsUpdate = true;
    seat.bubble.material.opacity = 1;
    seat.bubble.visible = true;
    seat.bubbleUntil = performance.now() + 4500 + Math.min(4000, Array.from(text).length * 50);
  }

  drawTag(seat, id) {
    const s = this.s;
    const info = this.info(id);
    const hp = s.hp[id] || 0;
    const icons = `${s.umbrella.includes(id) ? '🛡️' : ''}${s.glued.includes(id) ? '⛓️' : ''}`;
    const key = `${info?.name}|${hp}|${s.max}|${icons}|${s.turn === id}|${info?.connected}`;
    if (key === seat.tagKey) return;
    seat.tagKey = key;
    seat.tag.visible = id !== this.me;
    const cv = seat.tag.userData.cv;
    const g = cv.getContext('2d');
    g.clearRect(0, 0, cv.width, cv.height);
    const turn = s.turn === id;
    g.fillStyle = hp > 0 ? 'rgba(14,8,7,0.86)' : 'rgba(34,8,8,0.78)';
    roundRect(g, 6, 6, cv.width - 12, cv.height - 12, 16);
    g.fill();
    g.lineWidth = turn ? 7 : 3;
    g.strokeStyle = turn ? '#d2352a' : 'rgba(165,130,61,0.85)';
    g.stroke();
    g.textAlign = 'center';
    g.fillStyle = '#ead9b3';
    g.font = `bold 36px ${SERIF}`;
    g.fillText(`${(info?.name || '').slice(0, 12)}${info && !info.connected && !info.bot ? ' 💤' : ''}`, cv.width / 2, 50);
    const cx = cv.width / 2 - (icons ? 26 : 0);
    if (hp > 0) drawCandles(g, cx, 96, s.max, hp);
    else {
      g.fillStyle = '#c0392b';
      g.font = `bold 32px ${SERIF}`;
      g.fillText('☠ SLAIN', cx, 104);
    }
    if (icons) {
      g.font = `30px ${EMOJI_FONT}`;
      g.fillText(icons, cv.width / 2 + 90, 104);
    }
    seat.tag.material.map.needsUpdate = true;
  }

  // Item tokens stand at the table edge in front of their owner.
  syncTokens(seat, items) {
    const same = seat.tokens.length === items.length && seat.tokens.every((t, i) => t.item === items[i]);
    if (!same) {
      const old = seat.tokens;
      seat.tokens = items.map((item) => {
        const k = old.findIndex((t) => t.item === item);
        if (k >= 0) return old.splice(k, 1)[0];
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.15), new THREE.MeshBasicMaterial({ map: emojiTex(ITEM_INFO[item]?.icon || '?'), transparent: true, side: THREE.DoubleSide }));
        mesh.scale.setScalar(0.01);
        this.group.add(mesh);
        const t = { item, mesh, born: true };
        return t;
      });
      for (const t of old) t.mesh.removeFromParent();
    }
    const n = seat.tokens.length;
    seat.tokens.forEach((t, i) => {
      const a = seat.angle + (i - (n - 1) / 2) * 0.16;
      const r = TABLE.r - 0.16;
      t.mesh.position.set(Math.cos(a) * r, TOP + 0.09, Math.sin(a) * r);
      t.mesh.rotation.set(0, Math.atan2(Math.cos(a), Math.sin(a)), 0);
      t.mesh.rotateX(-0.45);
      if (t.born) {
        t.born = false;
        this.tween(0.45 + i * 0.05, (k) => t.mesh.scale.setScalar(Math.max(0.01, smooth(k) * (1 + Math.sin(k * Math.PI) * 0.3))));
      }
    });
  }

  // ---------------------------------------------------------------- events from the server
  on(ev, d) {
    if (!this.active || !this.s) return;
    switch (ev) {
      case 'splat:load': return this.showLoad(d);
      case 'splat:fire': return this.startAim(d);
      case 'splat:result': return this.showResult(d);
      case 'splat:item': return this.showItem(d);
      case 'splat:skip':
        this.ui.feed(`⛓️ <b>${esc(this.name(d.id))}</b> ${d.id === this.me ? 'are' : 'is'} in shackles: turn lost`);
        this.seats.get(d.id)?.ch.flinch('hit');
        return this.sfx.chains();
      case 'splat:timeout':
        return this.ui.feed(`⌛ Time's up! The revolver went off in <b>${esc(this.name(d.id))}</b>'s hand`);
      default:
    }
  }

  onTurn(id) {
    this.targeting = null;
    if (!id) return;
    this.restGun(id);
    this.focus = null;
    if (id === this.me && this.room?.phase === 'play') {
      this.sfx.heartbeat(0.9);
      this.ui.banner('Your turn', 'Use items if you like, then pull the trigger.', 1800);
    }
  }

  // The revolver lies on its side in the middle of the table, its grip towards whoever's turn it is.
  restGun(id) {
    const seat = id && this.seats.get(id);
    const yaw = seat ? Math.atan2(-seat.root.position.x, -seat.root.position.z) : 0;
    this.blWant.quat.setFromEuler(new THREE.Euler(0, yaw, Math.PI / 2, 'YXZ'));
    this.blWant.pos.set(0, REST_Y, 0);
    this.blWant.wobble = 0;
    this.hammerWant = 0;
  }

  // Turn the cylinder by `angle`, easing out (one chamber, or a long spin after loading).
  spinCyl(angle, dur) {
    const cyl = this.gun.userData.cyl;
    let from = null;
    this.tween(dur, (k) => {
      if (from === null) from = cyl.rotation.z;
      cyl.rotation.z = from + angle * (1 - (1 - k) ** 3);
    });
  }

  // Loading: the rounds stand on the table for everyone to count, then go into the cylinder one by
  // one, and the cylinder is spun.
  showLoad(d) {
    const rounds = [];
    const n = d.paint + d.dud;
    for (let i = 0; i < n; i++) {
      const m = makeRound(i < d.paint);
      const a = (i / n) * TAU + Math.PI / 2;
      m.position.set(Math.cos(a) * 0.5, TOP + 0.002, Math.sin(a) * 0.5);
      m.scale.setScalar(0.01);
      this.group.add(m);
      rounds.push(m);
    }
    this.drawLabel(`🔴 ${d.paint} live  ·  ⚪ ${d.dud} blank${d.dud === 1 ? '' : 's'}`);
    this.label.visible = true;
    this.restGun(this.s?.turn);
    rounds.forEach((m, i) => this.tween(0.35, (k) => {
      m.scale.setScalar(Math.max(0.01, smooth(k) * ROUND_SCALE));
      m.position.y = TOP + 0.002 + Math.sin(k * Math.PI) * 0.08;
    }, () => this.sfx.click(0.3), i * 0.09));
    rounds.forEach((m, i) => {
      let from = null;
      this.tween(0.34, (k) => {
        if (!from) from = m.position.clone();
        const to = this.gun.localToWorld(new THREE.Vector3(0, 0.012, -0.03));
        m.position.lerpVectors(from, to, smooth(k));
        m.position.y += Math.sin(k * Math.PI) * 0.28;
        m.rotation.x = smooth(k) * 1.4;
        m.scale.setScalar(ROUND_SCALE * (1 - k * 0.6));
      }, () => {
        m.removeFromParent();
        this.sfx.chamber();
        this.spinCyl(TAU / 6, 0.12);
      }, 1.7 + i * 0.16);
    });
    const loaded = 1.7 + n * 0.16 + 0.4;
    this.tween(0.01, null, () => {
      this.sfx.spin(1.0);
      this.spinCyl(TAU * (2 + Math.floor(Math.random() * 6) / 6), 1.05);
    }, loaded);
    this.tween(0.1, null, () => { this.label.visible = false; }, loaded + 0.5);
    this.ui.feed(`🕯️ The revolver is loaded: <b>${d.paint}</b> live, <b>${d.dud}</b> blank${d.dud === 1 ? '' : 's'}`);
    const mine = d.dealt?.[this.me];
    if (mine && mine.length) this.ui.toast(`You got ${mine.map((it) => `${ITEM_INFO[it].icon} ${ITEM_INFO[it].name}`).join(' and ')}`);
    this.sfx.dread();
    this.busyUntil = performance.now() + 600;
  }

  drawLabel(text) {
    const cv = this.label.userData.cv;
    const g = cv.getContext('2d');
    g.clearRect(0, 0, cv.width, cv.height);
    g.fillStyle = 'rgba(14,8,7,0.92)';
    roundRect(g, 6, 14, cv.width - 12, cv.height - 28, 18);
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = '#8a6a30';
    g.stroke();
    g.fillStyle = '#ead9b3';
    let size = 44;
    g.font = `bold ${size}px ${SERIF}, ${EMOJI_FONT}`;
    while (size > 20 && g.measureText(text).width > cv.width - 56) {
      size -= 2;
      g.font = `bold ${size}px ${SERIF}, ${EMOJI_FONT}`;
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, cv.width / 2, cv.height / 2 + 2);
    this.label.material.map.needsUpdate = true;
  }

  headPoint(id) {
    const seat = this.seats.get(id);
    if (!seat) return new THREE.Vector3(0, 1.2, 0);
    return seat.ch.head.getWorldPosition(new THREE.Vector3());
  }

  // The shooter picks up the revolver, aims and thumbs the hammer back.
  startAim(d) {
    const by = this.seats.get(d.by);
    if (!by) return;
    const self = d.by === d.at;
    const p = by.root.position;
    const inward = new THREE.Vector3(-p.x, 0, -p.z).normalize();
    const target = this.headPoint(d.at);
    if (self) {
      // to the temple, on the side your own camera sits
      const side = new THREE.Vector3(inward.z, 0, -inward.x);
      this.blWant.pos.copy(target).addScaledVector(side, 0.3 + 0.315 * GUN_SCALE).addScaledVector(inward, 0.06).setY(target.y + 0.06);
    } else this.blWant.pos.copy(p).addScaledVector(inward, 0.58).setY(1.12);
    this._dummy.position.copy(this.blWant.pos);
    this._dummy.lookAt(target);
    this.blWant.quat.copy(this._dummy.quaternion);
    this.blWant.wobble = 1;
    by.ch.setAiming(true);
    this.aim = { by: d.by, at: d.at };
    this.focus = target.clone();
    this.pending.add(d.at);
    this.tween(0.01, null, () => {
      this.hammerWant = 1;
      this.spinCyl(TAU / 6, 0.14);
      this.sfx.cock();
    }, 0.35);
    if (d.at === this.me) {
      this.sfx.heartbeat(1);
      this.tween(0.01, null, () => this.sfx.heartbeat(1.15), 0.6);
      if (!self) this.ui.toast(`🔫 ${this.name(d.by)} is aiming at you!`);
    }
  }

  showResult(d) {
    const by = this.seats.get(d.by);
    const at = this.seats.get(d.at);
    this.blWant.wobble = 0;
    this.hammerWant = 0;
    this.pending.delete(d.at);
    if (!by || !at) return;
    this.gun.updateMatrixWorld(true);
    const tip = this.gun.localToWorld(this.gun.userData.tip.clone());
    const to = this.headPoint(d.at);
    const dir = to.clone().sub(tip).normalize();
    if (d.paint) {
      this.sfx.gunshot(1, this.panOf(tip));
      this.muzzle(tip, dir);
      this.beam(tip, to);
      this.recoil = 1;
      this.shake = Math.max(this.shake, d.at === this.me ? 0.9 : 0.4);
      if (d.blocked) {
        this.wardFlash(to);
        this.sfx.ricochet();
      } else {
        this.bleed(to, dir, at, d.dmg, d.out);
        at.ch.flinch('hit');
        if (d.at === this.me) this.hurtFlash();
        if (d.out) {
          at.ch.setOut(true);
          this.tween(0.01, null, () => this.sfx.toll(), 0.4);
        }
      }
    } else {
      this.sfx.click(1.2);
      this.puff(tip, dir, 2, 0.45);
      if (d.self) at.ch.flinch('dud');
    }
    // what happened, for the feed
    const shooter = `<b>${esc(this.name(d.by))}</b>`;
    const victim = d.self ? (d.by === this.me ? 'yourself' : 'themselves') : `<b>${esc(this.name(d.at))}</b>`;
    let msg;
    if (!d.paint) msg = d.self ? `💨 ${shooter} shot ${victim}: <i>click</i>, a blank! ${d.by === this.me ? 'You go' : 'They go'} again` : `💨 ${shooter} shot ${victim}: <i>click</i>, a blank`;
    else if (d.blocked) msg = `🛡️ ${shooter} shot ${victim}, but the Ward turned the bullet`;
    else msg = `🩸 ${shooter} shot ${victim}${d.big ? ' with a Hellfire Round' : ''}${d.dmg > 1 ? ` (−${d.dmg} 🕯️)` : ''}${d.out ? ': ☠️ slain!' : ''}`;
    setTimeout(() => this.ui.feed(msg), 200);
    // put the revolver back down
    this.tween(0.1, null, () => {
      by.ch.setAiming(false);
      this.aim = null;
      this.restGun(this.s?.turn);
      this.focus = null;
    }, 1.1);
    this.busyUntil = performance.now() + 1200;
  }

  showItem(d) {
    const info = ITEM_INFO[d.item];
    const seat = this.seats.get(d.by);
    if (!info || !seat) return;
    // the used token floats up and fades over its owner
    const ghost = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTex(info.icon), transparent: true, depthTest: false }));
    ghost.renderOrder = 11;
    const start = seat.root.position.clone().multiplyScalar(0.62).setY(TOP + 0.2);
    ghost.position.copy(start);
    ghost.scale.setScalar(0.2);
    this.group.add(ghost);
    this.tween(1.2, (k) => {
      ghost.position.copy(start).setY(TOP + 0.2 + smooth(k) * 0.9);
      ghost.scale.setScalar(0.2 + Math.sin(Math.min(1, k * 2) * Math.PI / 2) * 0.22);
      ghost.material.opacity = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
    }, () => {
      ghost.removeFromParent();
      ghost.material.dispose();
    });
    const who = `<b>${esc(this.name(d.by))}</b>`;
    const tgt = d.target ? `<b>${esc(this.name(d.target))}</b>` : '';
    const gunAt = this.gun.position.clone().setY(TOP + 0.12);
    let msg = `${info.icon} ${who} used the ${info.name}`;
    let sound = 'pick';
    switch (d.item) {
      case 'lens':
        msg = `👁️ ${who} looked into the Seer's Eye`;
        this.sparks(this.headPoint(d.by), '#c8a0ff', 12, 0.8);
        break;
      case 'sponge':
        for (let i = 0; i < 6 && seat.ch.blobs.length; i++) seat.ch.blobs.pop().removeFromParent();
        this.sparks(this.headPoint(d.by), '#ff3048', 16, 1.0);
        msg = `🩸 ${who} drank a Blood Vial: a candle burns again (+1 🕯️)`;
        sound = 'drink';
        break;
      case 'pump': {
        msg = `🪝 ${who} hooked out a ${d.paint ? '<b>live</b> round 🔴' : '<b>blank</b> ⚪'}`;
        const r = makeRound(d.paint);
        const a = this.gun.position.clone();
        r.position.copy(a);
        r.scale.setScalar(ROUND_SCALE);
        this.group.add(r);
        const ang = Math.random() * TAU;
        const end = new THREE.Vector3(Math.cos(ang) * 0.45, TOP + 0.0125 * ROUND_SCALE, Math.sin(ang) * 0.45);
        this.tween(0.6, (k) => {
          r.position.lerpVectors(a, end, k);
          r.position.y += Math.sin(k * Math.PI) * 0.45;
          r.rotation.set(k * Math.PI * 3.5, ang, 0);
        }, () => {
          this.sfx.click(0.5);
          this.tween(0.1, null, () => r.removeFromParent(), 1.6);
        });
        this.spinCyl(TAU / 6, 0.14);
        sound = 'chamber';
        break;
      }
      case 'brush':
        msg = `🔥 ${who} loaded a Hellfire Round: the next live hit snuffs out 2 🕯️`;
        this.sparks(gunAt, '#ff5a1e', 22, 1.3);
        sound = 'chamber';
        break;
      case 'glue':
        msg = `⛓️ ${who} shackled ${tgt}: they lose their next turn`;
        sound = 'chains';
        break;
      case 'swap':
        msg = `🔮 ${who} hexed the next round`;
        this.sparks(gunAt, '#a050ff', 24, 1.2);
        this.blWant.wobble = 1;
        this.tween(0.1, null, () => { this.blWant.wobble = 0; }, 0.7);
        break;
      case 'umbrella':
        msg = `🛡️ ${who} raised a Ward`;
        this.sparks(this.headPoint(d.by), '#9fdcff', 18, 1.0);
        break;
      case 'spinner':
        msg = `⏳ ${who} turned the Hourglass: the order is reversed`;
        break;
      case 'magnet':
        msg = `✋ ${who} stole ${d.took ? `a ${ITEM_INFO[d.took].icon} ${ITEM_INFO[d.took].name}` : 'an item'} from ${tgt}`;
        break;
      default:
    }
    this.sfx[sound]?.();
    this.ui.feed(msg);
    this.busyUntil = performance.now() + 500;
  }

  // ---------------------------------------------------------------- gunfire and blood
  // A short-lived effect object: step(k, dt) runs every frame (k goes 0 → 1 over `life` seconds);
  // returning false ends it early. `own`: its material (and geometry) belong to it alone.
  part(obj, life, step, own = false) {
    this.group.add(obj);
    this.parts.push({ obj, life, t: 0, step, own });
  }

  endPart(p) {
    p.obj.removeFromParent();
    if (p.own) {
      p.obj.material.dispose();
      if (p.own === 'geo') p.obj.geometry.dispose();
    }
  }

  panOf(p) {
    const v = p.clone().applyMatrix4(this.camera.matrixWorldInverse);
    return Math.max(-0.8, Math.min(0.8, v.x / 3));
  }

  muzzle(tip, dir) {
    for (const [size, life] of [[0.6, 0.09], [0.32, 0.06]]) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: FLASH_TEX, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, rotation: Math.random() * TAU }));
      s.position.copy(tip).addScaledVector(dir, 0.07);
      this.part(s, life, (k) => {
        s.material.opacity = 1 - k;
        s.scale.setScalar(size * (0.7 + k * 0.6));
      }, true);
    }
    const flash = this.world()?.flash;
    if (flash) {
      flash.position.copy(tip).addScaledVector(dir, 0.1);
      this.flashT = 0.12;
    }
    this.puff(tip, dir, 7, 1);
  }

  // Gun smoke drifting off the muzzle (or a little puff of dust from a blank).
  puff(at, dir, n, k) {
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: SMOKE_TEX, depthWrite: false, transparent: true, opacity: 0, rotation: Math.random() * TAU }));
      const v = dir.clone().multiplyScalar(0.2 + Math.random() * 0.6 * k).add(new THREE.Vector3((Math.random() - 0.5) * 0.15, 0.1 + Math.random() * 0.15, (Math.random() - 0.5) * 0.15));
      s.position.copy(at);
      const size = (0.07 + Math.random() * 0.09) * (0.6 + k * 0.4);
      s.scale.setScalar(size);
      this.part(s, 1.1 + Math.random() * 0.7, (t, dt) => {
        s.position.addScaledVector(v, dt);
        v.multiplyScalar(Math.max(0, 1 - dt * 1.8));
        v.y += dt * 0.12;
        s.scale.setScalar(size * (1 + t * 3.2));
        s.material.opacity = 0.55 * k * Math.min(1, t * 12) * (1 - t);
      }, true);
    }
  }

  // The bullet's path, lit for a blink.
  beam(from, to) {
    const m = new THREE.Mesh(BEAM_GEO, new THREE.MeshBasicMaterial({ color: '#ffd9a0', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    m.position.copy(from);
    m.lookAt(to);
    m.scale.set(1, 1, from.distanceTo(to));
    this.part(m, 0.07, (k) => { m.material.opacity = 1 - k; }, true);
  }

  sparks(p, color, n = 16, speed = 1.2) {
    const m0 = new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(DROP_GEO, m0);
      m.position.copy(p);
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8 + 0.3, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.4 + Math.random()));
      const r = 0.008 + Math.random() * 0.012;
      this.part(m, 0.6 + Math.random() * 0.5, (k, dt) => {
        v.y -= 2.5 * dt;
        m.position.addScaledVector(v, dt);
        m.scale.setScalar(r * (1 - k));
      });
    }
    this.tween(1.3, null, () => m0.dispose());
  }

  // A hit: red mist, blood on the character, a spray of drops that land on the table and the
  // floor, and a pool spreading in front of them.
  bleed(at, dir, seat, dmg, out) {
    seat.ch.splat(BLOOD, 3 + dmg * 3, this.gun.position.clone());
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: MIST_TEX, depthWrite: false, transparent: true, rotation: Math.random() * TAU }));
      s.position.copy(at).addScaledVector(dir, 0.1 + i * 0.09);
      const size = 0.22 + i * 0.12;
      this.part(s, 0.4 + i * 0.12, (k) => {
        s.scale.setScalar(size * (0.5 + k * 1.3));
        s.material.opacity = 0.9 * (1 - k);
      }, true);
    }
    const n = (out ? 44 : 28) + dmg * 8;
    for (let i = 0; i < n; i++) {
      const back = Math.random() < 0.25; // most go on past the head, some spray back
      const v = dir.clone().multiplyScalar((back ? -0.7 : 1) * (1.1 + Math.random() * 2.4))
        .add(new THREE.Vector3((Math.random() - 0.5) * 1.6, Math.random() * 1.4 + 0.3, (Math.random() - 0.5) * 1.6));
      this.drop(at.clone().addScaledVector(dir, back ? -0.15 : 0.12), v, 0.007 + Math.random() * 0.016);
    }
    this.pool(seat, out ? 0.62 : 0.34, out ? 2.4 : 1.3);
  }

  drop(p, v, r) {
    const m = new THREE.Mesh(DROP_GEO, DROP_MAT);
    m.position.copy(p);
    m.scale.setScalar(r);
    this.part(m, 3, (k, dt) => {
      v.y -= 9.8 * dt;
      m.position.addScaledVector(v, dt);
      const onTable = Math.hypot(m.position.x, m.position.z) < TABLE.r - 0.01 && m.position.y > TOP - 0.06;
      const floor = onTable ? TOP : 0;
      if (m.position.y <= floor + 0.004) {
        this.stain(m.position.x, floor, m.position.z, r * (2.2 + Math.random() * 2.6));
        return false;
      }
      return true;
    });
  }

  stain(x, y, z, r) {
    const m = new THREE.Mesh(STAIN_GEO, STAIN_MAT);
    m.position.set(x, y + 0.003 + Math.random() * 0.001, z);
    m.scale.set(r, 1, r * (0.7 + Math.random() * 0.6));
    m.rotation.y = Math.random() * TAU;
    this.group.add(m);
    this.stains.push(m);
    if (this.stains.length > 320) this.stains.shift().removeFromParent();
  }

  pool(seat, size, dur) {
    const r = TABLE.r - 0.36;
    const m = new THREE.Mesh(POOL_GEO, POOL_MAT);
    m.position.set(Math.cos(seat.angle) * r, TOP + 0.004, Math.sin(seat.angle) * r);
    m.rotation.y = Math.random() * TAU;
    m.scale.setScalar(0.01);
    this.group.add(m);
    this.stains.push(m);
    this.tween(dur, (k) => m.scale.setScalar(Math.max(0.01, size * Math.sqrt(k))), null, 0.25);
  }

  clearStains() {
    for (const m of this.stains) m.removeFromParent();
    this.stains = [];
  }

  // A Ward stopping a bullet: a flash of pale light and sparks.
  wardFlash(p) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: WARD_TEX, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    s.position.copy(p);
    this.part(s, 0.45, (k) => {
      s.scale.setScalar(0.3 + k * 1.1);
      s.material.opacity = 1 - k;
    }, true);
    this.sparks(p, '#a8e4ff', 22, 1.6);
  }

  // Your screen goes red at the edges when you're hit.
  hurtFlash() {
    const el = this.flashEl;
    if (!el) return;
    el.classList.remove('on');
    void el.offsetWidth;
    el.classList.add('on');
  }

  // ---------------------------------------------------------------- per frame
  tween(dur, step, end, delay = 0) {
    this.tweens.push({ t: -delay, dur, step, end });
  }

  update(dt, t) {
    if (!this.active) return;
    this.tweens = this.tweens.filter((tw) => {
      tw.t += dt;
      if (tw.t < 0) return true;
      const k = Math.min(1, tw.t / tw.dur);
      if (tw.step) tw.step(k);
      if (k >= 1) {
        tw.end?.();
        return false;
      }
      return true;
    });

    // chat bubbles fade out when their time is up
    const nowMs = performance.now();
    const lens = Math.tan((this.camera.fov * Math.PI) / 360) / Math.tan((55 * Math.PI) / 360);
    for (const seat of this.seats.values()) {
      if (!seat.bubble?.visible) continue;
      seat.bubble.scale.set(0.4 * lens, 0.15 * lens, 1);
      const left = seat.bubbleUntil - nowMs;
      seat.bubble.material.opacity = Math.max(0, Math.min(1, left / 400));
      if (left <= 0) seat.bubble.visible = false;
    }

    // the revolver: glides to where it's wanted, shakes a little in a nervous hand, kicks when fired
    const b = this.gun;
    const ud = b.userData;
    const kk = 1 - Math.exp(-dt * 9);
    this.gunPos.lerp(this.blWant.pos, kk);
    this.gunQuat.slerp(this.blWant.quat, kk);
    b.position.copy(this.gunPos);
    b.quaternion.copy(this.gunQuat);
    if (this.blWant.wobble) {
      b.position.y += Math.sin(t * 31) * 0.003 * this.blWant.wobble;
      b.rotateZ(Math.sin(t * 23) * 0.02 * this.blWant.wobble);
    }
    if (this.recoil > 0.002) {
      this.recoil *= Math.exp(-dt * 8);
      b.rotateX(-this.recoil * 0.6);
      b.translateZ(-this.recoil * 0.07);
    }
    const hw = this.hammerWant ? -0.62 : 0;
    ud.hammer.rotation.x += (hw - ud.hammer.rotation.x) * Math.min(1, dt * (this.hammerWant ? 12 : 40));
    ud.glow.emissiveIntensity = this.hellfire ? 1.8 + Math.sin(t * 6) * 0.7 : 0;
    const flash = this.world()?.flash;
    if (flash && (this.flashT > 0 || flash.intensity)) {
      this.flashT = Math.max(0, this.flashT - dt);
      flash.intensity = (this.flashT / 0.12) * 70;
    }
    this.parts = this.parts.filter((p) => {
      p.t += dt;
      const k = Math.min(1, p.t / p.life);
      const keep = p.step ? p.step(k, dt) !== false : true;
      if (k >= 1 || !keep) {
        this.endPart(p);
        return false;
      }
      return true;
    });

    // everyone looks at the action: the target being aimed at, else whoever's turn it is
    const turnSeat = this.s?.turn ? this.seats.get(this.s.turn) : null;
    const look = this.focus || (turnSeat ? turnSeat.ch.head.getWorldPosition(new THREE.Vector3()) : null);
    for (const [id, seat] of this.seats) {
      if (look && !(seat === turnSeat && !this.focus)) seat.ch.lookAt(look);
      else seat.ch.lookAhead();
      seat.ch.update(dt, t);
      if (seat.umbrella.visible) seat.umbrella.rotation.y += dt * 0.6;
      // a chat bubble takes the name tag's place for a moment (the seat list still shows names and stars)
      seat.tag.visible = id !== this.me && !seat.bubble?.visible;
    }
    this.updateTimerHud();
  }

  // Camera: over your own shoulder if you're at the table, else a slow orbit.
  updateCamera(camera, dt, t) {
    const mine = this.seats.get(this.me);
    const want = new THREE.Vector3();
    const look = new THREE.Vector3(0, 0.5, 0);
    // 0 on wide screens, 1 on a phone held upright: pull back and widen the lens so the whole table fits
    const tall = Math.max(0, Math.min(1, (1.25 - camera.aspect) / 0.75));
    // a narrower lens at the table: less stretching of the characters near the camera
    const fov = Math.round(55 + tall * 20);
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    if (mine) {
      const p = mine.root.position;
      const out = new THREE.Vector3(p.x, 0, p.z).normalize();
      // high behind your own character and off to the side, so they don't hide the table
      want.copy(p).addScaledVector(out, 1.3 + tall * 0.9).add(new THREE.Vector3(-out.z, 0, out.x).multiplyScalar(0.75 - tall * 0.45)).setY(2.85 + tall * 0.6);
      if (this.focus) look.lerp(this.focus, 0.3);
    } else {
      const a = t * 0.07;
      const r = 4.4 + tall * 1.5;
      want.set(Math.cos(a) * r, 3.3 + tall * 0.8, Math.sin(a) * r);
      if (this.focus) look.lerp(this.focus, 0.3);
    }
    const k = this.snapCam ? 1 : 1 - Math.exp(-dt * 4);
    this.snapCam = false;
    this.camPos.lerp(want, k);
    this.camLook.lerp(look, k);
    camera.position.copy(this.camPos);
    camera.position.y += Math.sin(t * 0.6) * 0.012;
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt);
      camera.position.x += (Math.random() - 0.5) * this.shake * 0.12;
      camera.position.y += (Math.random() - 0.5) * this.shake * 0.12;
    }
    camera.lookAt(this.camLook);
  }

  // Which seat is under the pointer (for picking a target for an item).
  pickSeat(x, y) {
    const r = this.camera.isPerspectiveCamera ? this.raycaster : null;
    if (!r) return null;
    const ndc = new THREE.Vector2((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
    r.setFromCamera(ndc, this.camera);
    const roots = [...this.seats.values()].map((s) => s.ch.root);
    const hit = r.intersectObjects(roots, true)[0];
    return hit ? hit.object.userData.seatId || null : null;
  }

  tap(x, y) {
    if (!this.targeting) return false;
    const id = this.pickSeat(x, y);
    if (id) this.chooseTarget(id);
    return true;
  }

  // ---------------------------------------------------------------- actions
  fire(target) {
    if (!this.myTurn) return;
    if (!(this.s.hp[target] > 0)) return;
    this.targeting = null;
    this.busyUntil = performance.now() + 1500;
    this.send.fire(target);
    this.renderHud();
  }

  useSlot(slot) {
    if (!this.myTurn) return;
    const item = this.s.items[this.me]?.[slot];
    if (!item) return;
    if (item === 'spinner' && this.s.seats.filter((id) => this.s.hp[id] > 0).length < 3) {
      this.ui.toast('The Hourglass only matters with 3 or more players alive');
      return;
    }
    if (NEEDS_TARGET.has(item)) {
      this.targeting = this.targeting && this.targeting.slot === slot ? null : { slot, item };
      return this.renderHud();
    }
    this.sendItem(slot, null);
  }

  chooseTarget(id) {
    const tg = this.targeting;
    if (!tg || id === this.me || !(this.s.hp[id] > 0)) return;
    this.targeting = null;
    this.sendItem(tg.slot, id, tg.item);
  }

  // The item name goes along with the slot, so the server uses the one you meant even if your
  // tray changed in the meantime (a Thief's Hand, say).
  sendItem(slot, target, want = null) {
    const item = want || this.s.items[this.me]?.[slot];
    if (!item) return;
    this.targeting = null;
    this.busyUntil = performance.now() + 900;
    this.send.item(slot, target, item, (res) => {
      if (!res || !res.ok) {
        this.busyUntil = 0;
        if (res?.error) this.ui.toast(res.error);
        return this.renderHud();
      }
      if (item === 'lens' && res.peek) {
        const live = res.peek === 'paint';
        this.ui.banner(live ? '🔴 Next round: LIVE' : '⚪ Next round: BLANK', 'Only you can see this.', 2600);
      }
    });
    this.renderHud();
  }

  onKey(e) {
    if (!this.active || this.room?.phase !== 'play' || e.repeat || this.ui?.menuOpen) return;
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const m = /^Digit([1-6])$/.exec(e.code);
    if (m) {
      e.preventDefault();
      this.useSlot(Number(m[1]) - 1);
    } else if (e.code === 'KeyS') this.fire(this.me);
    else if (e.code === 'Escape' && this.targeting) {
      this.targeting = null;
      this.renderHud();
    }
  }

  // ---------------------------------------------------------------- HUD
  buildHud() {
    this.flashEl = document.createElement('div');
    this.flashEl.id = 'splatFlash';
    document.body.appendChild(this.flashEl);
    $('splatTray').addEventListener('click', (e) => {
      const b = e.target.closest('[data-slot]');
      if (b) this.useSlot(Number(b.dataset.slot));
    });
    $('splatTargets').addEventListener('click', (e) => {
      const b = e.target.closest('[data-target]');
      if (!b) return;
      if (b.dataset.target === 'cancel') {
        this.targeting = null;
        return this.renderHud();
      }
      if (this.targeting) this.chooseTarget(b.dataset.target);
      else this.fire(b.dataset.target);
    });
  }

  turnLabel() {
    const s = this.s;
    if (!s || this.room?.phase !== 'play') return '';
    if (!s.turn) return 'LOADING';
    if (s.turn === this.me) return 'YOUR TURN';
    return `${(this.name(s.turn) || '').toUpperCase()}'S TURN`;
  }

  turnSeconds(offset) {
    const s = this.s;
    if (!s || !s.turnEnd || this.room?.phase !== 'play') return null;
    return Math.max(0, Math.ceil((s.turnEnd - (Date.now() + offset)) / 1000));
  }

  updateTimerHud() {
    const can = this.myTurn;
    const key = `${can}|${this.targeting?.slot ?? ''}`;
    if (key !== this.lastCanKey) {
      this.lastCanKey = key;
      this.renderHud();
    }
  }

  renderHud() {
    const s = this.s;
    if (!s) return;
    const me = this.me;
    const play = this.room?.phase === 'play';
    const seated = s.seats.includes(me);
    const can = this.myTurn;

    // pods left
    const lp = s.loaded.paint - s.spent.paint;
    const ld = s.loaded.dud - s.spent.dud;
    const flags = [];
    if (s.swapped) flags.push('<span class="flag swap">🔮 next round hexed</span>');
    if (s.brush) flags.push('<span class="flag brush">🔥 Hellfire loaded</span>');
    $('splatPods').innerHTML = `<span class="pl">In the cylinder</span><span class="pc paint" title="Live rounds">🔴 ${Math.max(0, lp)}</span><span class="pc dud" title="Blanks">⚪ ${Math.max(0, ld)}</span><span class="dir" title="Turn order">${s.dir > 0 ? '↻' : '↺'}</span>${flags.join('')}`;

    // everyone at the table
    $('splatSeats').innerHTML = s.seats.map((id) => {
      const info = this.info(id);
      const c = this.charOf(id);
      const hp = s.hp[id] || 0;
      let stars = '';
      for (let i = 0; i < s.max; i++) stars += `<i class="${i < hp ? 'on' : ''}"></i>`;
      const st = `${s.umbrella.includes(id) ? '🛡️' : ''}${s.glued.includes(id) ? '⛓️' : ''}`;
      const items = (s.items[id] || []).map((it) => ITEM_INFO[it]?.icon || '').join('');
      return `<li class="${s.turn === id ? 'turn' : ''} ${hp > 0 ? '' : 'out'} ${id === me ? 'me' : ''}" style="--c:${c.color}">
        <span class="em">${c.emoji}</span><span class="nm">${esc(info?.name || '?')}${info?.bot ? ' <small>BOT</small>' : ''}${id === me ? ' <small>YOU</small>' : ''}</span>
        <span class="st">${hp > 0 ? stars : '☠️'}</span><span class="fx">${st}</span><span class="its" title="Items">${items}</span></li>`;
    }).join('');

    // my tray
    const tray = seated ? s.items[me] || [] : [];
    $('splatTray').innerHTML = tray.map((it, i) => {
      const info = ITEM_INFO[it];
      const on = this.targeting?.slot === i;
      return `<button class="item ${on ? 'on' : ''}" data-slot="${i}" ${can ? '' : 'disabled'} title="${esc(info.name)}: ${esc(info.desc)}"><i>${info.icon}</i><span>${info.name}</span><kbd>${i + 1}</kbd></button>`;
    }).join('') || (seated && play ? '<span class="empty">No items yet: you get some with every reload.</span>' : '');

    // targets / prompt
    let prompt = '';
    let targets = '';
    const others = s.seats.filter((id) => id !== me && s.hp[id] > 0);
    if (!play) prompt = '';
    else if (!seated) prompt = '👀 Watching the table';
    else if (!(s.hp[me] > 0)) prompt = '☠️ You are dead this round. Watch the rest…';
    else if (s.turn === me) {
      if (this.targeting) {
        const info = ITEM_INFO[this.targeting.item];
        prompt = `${info.icon} ${info.name}: pick a player`;
        targets = others.map((id) => this.targetBtn(id, '')).join('') + '<button class="tgt cancel" data-target="cancel">Cancel<kbd>Esc</kbd></button>';
      } else {
        prompt = can ? 'Your turn: use items, then pull the trigger' : 'Your turn…';
        targets = `<button class="tgt self" data-target="${me}" ${can ? '' : 'disabled'}>💀 Shoot yourself<kbd>S</kbd></button>` + others.map((id) => this.targetBtn(id, can ? '' : 'disabled')).join('');
      }
    } else if (s.turn) prompt = `${this.charOf(s.turn).emoji} ${esc(this.name(s.turn))} is deciding…`;
    else prompt = '🕯️ Loading the revolver…';
    $('splatPrompt').innerHTML = prompt;
    $('splatTargets').innerHTML = targets;
    $('splatBar').classList.toggle('mine', s.turn === me && play);
    $('splatBar').classList.toggle('hidden', !play);
  }

  targetBtn(id, dis) {
    const c = this.charOf(id);
    const um = this.s.umbrella.includes(id) ? ' 🛡️' : '';
    return `<button class="tgt" data-target="${id}" style="--c:${c.color}" ${dis}>🔫 ${esc(this.name(id))}${um}</button>`;
  }
}
