// Black Roulette at the table: seats and characters, the revolver and its rounds, item tokens,
// gunshots and blood, the camera and the turn HUD. The server (splat-game.js) runs the rules; this
// only shows them and sends choices. (Messages still say "splat", "paint" and "dud": a live round is
// a "paint" pod and a blank a "dud", from when this mode was Color Splat.)
import * as THREE from 'three';
import { Character, CHARACTERS, DIE_LAND, EMOTES, ghostGeometry } from './characters.js';
import { TABLE, aoTexture } from './splatmap.js';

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
// ghost: a whisper from the dead (pale, see-through, in italics).
function drawBubble(cv, text, ghost = false) {
  const g = cv.getContext('2d');
  const W = cv.width;
  const H = cv.height;
  g.clearRect(0, 0, W, H);
  g.font = `${ghost ? 'italic ' : ''}600 30px ${ghost ? SERIF : 'system-ui'}, ${EMOJI_FONT}`;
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
  g.fillStyle = ghost ? 'rgba(18,30,58,0.62)' : '#1c1411';
  g.strokeStyle = ghost ? 'rgba(160,196,255,0.75)' : '#8a6a30';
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
  g.fillStyle = ghost ? '#dbe8ff' : '#efe3c8';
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
// ---------------------------------------------------------------- cartridges, drawn
// A revolver cartridge standing up, its base at (x, y), h tall. A live round is a brass case with
// a copper bullet and a red seal at the mouth; a blank is a longer nickel case crimped shut.
function metal(g, l, r, cols) {
  const grd = g.createLinearGradient(l, 0, r, 0);
  cols.forEach((c, i) => grd.addColorStop(i / (cols.length - 1), c));
  return grd;
}
function drawCartridge(g, x, y, h, live) {
  const w = h * 0.36;
  const l = x - w / 2;
  const r = x + w / 2;
  const rimH = h * 0.065;
  const caseH = live ? h * 0.56 : h * 0.78;
  const top = y - rimH - caseH;
  const shell = live ? ['#6b480f', '#f6d983', '#c8952f', '#563a0b'] : ['#4e5156', '#f1f3f5', '#a9adb4', '#3d4044'];
  g.save();
  g.lineWidth = Math.max(1, h * 0.025);
  g.strokeStyle = 'rgba(0,0,0,0.6)';
  // the bullet (live) or the crimp (blank)
  g.beginPath();
  if (live) {
    g.moveTo(l + w * 0.05, top + 1);
    g.quadraticCurveTo(l + w * 0.02, y - h + h * 0.13, x, y - h);
    g.quadraticCurveTo(r - w * 0.02, y - h + h * 0.13, r - w * 0.05, top + 1);
    g.fillStyle = metal(g, l, r, ['#4d1c06', '#f0a06a', '#b9592a', '#3f1504']);
  } else {
    const ch = h * 0.13;
    g.moveTo(l, top + 1);
    for (let i = 0; i <= 6; i++) {
      const px = l + (w * i) / 6;
      g.lineTo(px, top - (i % 2 ? ch : ch * 0.55) * Math.sin((i / 6) * Math.PI) - (i % 2 ? 0 : ch * 0.2));
    }
    g.lineTo(r, top + 1);
    g.fillStyle = metal(g, l, r, ['#3d4044', '#d9dce0', '#8c9097', '#2f3235']);
  }
  g.closePath();
  g.fill();
  g.stroke();
  // the case and its rim
  g.fillStyle = metal(g, l, r, shell);
  g.fillRect(l, top, w, caseH + 1);
  g.strokeRect(l, top, w, caseH + 1);
  g.fillStyle = metal(g, l - w * 0.08, r + w * 0.08, shell);
  g.fillRect(l - w * 0.08, y - rimH, w * 1.16, rimH);
  g.strokeRect(l - w * 0.08, y - rimH, w * 1.16, rimH);
  if (live) {
    g.fillStyle = '#b3121a';
    g.fillRect(l + 1, top + h * 0.015, w - 2, h * 0.04);
  } else {
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(l + 1, top + h * 0.05, w - 2, h * 0.015);
  }
  g.restore();
}
function cartridgeURL(live) {
  const cv = document.createElement('canvas');
  cv.width = 32;
  cv.height = 80;
  drawCartridge(cv.getContext('2d'), 16, 78, 75, live);
  return cv.toDataURL();
}
const BULLET = { live: cartridgeURL(true), blank: cartridgeURL(false) };
const bulletImg = (live, cls = 'bul') => `<img class="${cls}" src="${live ? BULLET.live : BULLET.blank}" alt="${live ? 'live round' : 'blank'}">`;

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
const SOUL_TEX = spriteTex(radial([[0, 'rgba(225,238,255,0.95)'], [0.3, 'rgba(160,190,240,0.5)'], [1, 'rgba(70,90,150,0)']]), 64);
const WARD_TEX = spriteTex(radial([[0, 'rgba(200,240,255,0.9)'], [0.5, 'rgba(110,200,255,0.35)'], [1, 'rgba(60,140,255,0)']]), 64);
const POOL_TEX = spriteTex((g, w) => {
  blot(g, w / 2, w / 2, w * 0.3, 'rgba(70,2,6,0.95)');
  blot(g, w / 2 - 6, w / 2 - 4, w * 0.18, 'rgba(105,6,12,0.9)');
}, 256);
const DROP_GEO = new THREE.SphereGeometry(1, 6, 4);
const DROP_MAT = new THREE.MeshBasicMaterial({ color: '#6a0309' });
const STAIN_MAX = 1500; // blood stains kept on the table and floor this round (oldest go first)
const DROP_MAX = 800; // drops of blood in the air at once
const _m4 = new THREE.Matrix4();
const _p = new THREE.Vector3();
const _p2 = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _s = new THREE.Vector3();
const _qq = new THREE.Quaternion();
const _yAxis = new THREE.Vector3(0, 1, 0);
const _zAxis = new THREE.Vector3(0, 0, 1);
const STAIN_GEO = new THREE.CircleGeometry(1, 10).rotateX(-Math.PI / 2);
const STAIN_MAT = new THREE.MeshStandardMaterial({ color: BLOOD, roughness: 0.2, metalness: 0, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
const POOL_GEO = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const POOL_MAT = new THREE.MeshStandardMaterial({ map: POOL_TEX, transparent: true, depthWrite: false, roughness: 0.15, metalness: 0, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
const BEAM_GEO = new THREE.CylinderGeometry(0.005, 0.005, 1, 6).translate(0, 0.5, 0).rotateX(Math.PI / 2);
// ---- the scars a round leaves: bullet holes in the stone, blood on the walls, spent shells ----
const HOLE_MAX = 48;
const HOLE_TEX = spriteTex((g, w) => {
  const c = w / 2;
  const grd = g.createRadialGradient(c, c, 0, c, c, c);
  grd.addColorStop(0, 'rgba(0,0,0,1)');
  grd.addColorStop(0.1, 'rgba(6,4,3,1)');
  grd.addColorStop(0.15, 'rgba(120,108,96,0.55)'); // stone knocked pale round the hole
  grd.addColorStop(0.24, 'rgba(36,26,20,0.7)'); // then the scorch
  grd.addColorStop(0.6, 'rgba(18,12,8,0.28)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, w, w);
  g.strokeStyle = 'rgba(0,0,0,0.75)';
  g.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    let a = (i / 7) * TAU + Math.random() * 0.6;
    let x = c + Math.cos(a) * c * 0.1;
    let y = c + Math.sin(a) * c * 0.1;
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(x, y);
    const len = c * (0.3 + Math.random() * 0.45);
    for (let k = 0; k < 4; k++) {
      a += (Math.random() - 0.5) * 0.7;
      x += (Math.cos(a) * len) / 4;
      y += (Math.sin(a) * len) / 4;
      g.lineTo(x, y);
      g.lineWidth *= 0.7;
    }
    g.stroke();
  }
}, 128);
const DECAL_GEO = new THREE.PlaneGeometry(1, 1);
const HOLE_MAT = new THREE.MeshStandardMaterial({ map: HOLE_TEX, transparent: true, depthWrite: false, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
const SPLASH_MAT = new THREE.MeshStandardMaterial({ map: POOL_TEX, transparent: true, depthWrite: false, roughness: 0.12, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
const SHELL_MAX = 60;
const SHELL_SCALE = 1.9;
const SHELL_R = 0.011 * SHELL_SCALE;
const SHELL_COL = { live: new THREE.Color('#c09848'), blank: new THREE.Color('#8d8a84') };
const BAT_GAP = 20000; // ms: the bats need a while to settle again
// the scratched steel of the revolver: fine scratches for the light to catch (roughness and bumps)
function scratchTex() {
  const el = document.createElement('canvas');
  el.width = el.height = 256;
  const g = el.getContext('2d');
  g.fillStyle = '#6e6e6e';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1400; i++) {
    const v = 90 + Math.floor(Math.random() * 90);
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(Math.random() * 256, Math.random() * 256, 1, 1);
  }
  g.lineCap = 'round';
  for (let i = 0; i < 160; i++) {
    const v = Math.random() < 0.5 ? 30 + Math.floor(Math.random() * 40) : 170 + Math.floor(Math.random() * 70);
    g.strokeStyle = `rgba(${v},${v},${v},${0.3 + Math.random() * 0.5})`;
    g.lineWidth = Math.random() < 0.85 ? 0.6 : 1.4;
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const a = (Math.random() < 0.7 ? 0 : Math.PI / 2) + (Math.random() - 0.5) * 0.5;
    const l = 8 + Math.random() * 60;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(el);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// Ghosts: the slain drift round the table as pale, glowing outlines, fading out below the waist.
const GHOST_AT = DIE_LAND + 1.3; // seconds after the shot (with the soul rising out of the body)
const GHOST_HEAD = 1.28; // head height in a ghost's own space
const GHOST_R = SEAT_R + 0.62; // how far from the middle they drift
const GHOST_VERT = `
varying vec3 vN;
varying vec3 vV;
varying float vY;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vY = wp.y;
  vec4 mv = viewMatrix * wp;
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const GHOST_FRAG = `
uniform vec3 uColor;
uniform float uOp;
uniform float uBase;
varying vec3 vN;
varying vec3 vV;
varying float vY;
void main() {
  float rim = 1.0 - abs(dot(normalize(vN), normalize(vV)));
  float a = (0.16 + 0.84 * pow(rim, 1.7)) * uOp * smoothstep(uBase, uBase + 0.55, vY);
  gl_FragColor = vec4(uColor * (0.7 + 0.8 * rim), a);
}`;
const clamp01 = (k) => Math.max(0, Math.min(1, k));
const EMOTE_ICON = { taunt: '😈', pray: '🙏', laugh: '😂', shrug: '🤷' };
const EMOTE_KEY = { Digit7: 'taunt', Digit8: 'pray', Digit9: 'laugh', Digit0: 'shrug' };
const INTRO = 3.4; // seconds the camera takes to sweep in at the start of a round
const lerp = (a, b, k) => a + (b - a) * k;
// Final-shot replay timeline (seconds of real time from its start).
const RP_FIRE = 0.75;
const RP_END = 4.4;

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
  constructor({ scene, camera, sfx, fx, ui, send, world, post }) {
    this.scene = scene;
    this.post = post || null; // the glow, grain and focus over the picture (computers)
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
    const shellMat = mat('shell', { color: '#ffffff', roughness: 0.32, metalness: 0.85 });
    for (const m of Object.values(mats)) {
      if (m.metalness < 0.5) continue;
      if (scene.environment) {
        m.envMap = scene.environment;
        m.envMapIntensity = 0.55;
      } else m.metalness = 0.35;
      m.needsUpdate = true;
    }
    if (scene.environment) {
      // computers: worn, scratched steel; and fresh blood that shines wet
      const st = mats.steel;
      const sc = scratchTex();
      st.roughnessMap = sc;
      st.bumpMap = sc;
      st.bumpScale = 0.35;
      st.roughness = 0.55;
      for (const m of [STAIN_MAT, POOL_MAT, SPLASH_MAT]) {
        m.envMap = scene.environment;
        m.envMapIntensity = 0.7;
        m.roughness = 0.1;
        m.needsUpdate = true;
      }
    }
    this.blWant = { pos: new THREE.Vector3(0, REST_Y, 0), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2, 'YXZ')), wobble: 0 };
    this.gunPos = this.blWant.pos.clone(); // where the gun is (before the hand shake and recoil)
    this.gunQuat = this.blWant.quat.clone();
    this.recoil = 0;
    this.hammerWant = 0;
    this.hellfire = false;
    this.flashT = 0;
    this.parts = []; // smoke, flashes and sparks
    // Blood: drops in flight and the stains they leave, each drawn as one instanced mesh, so a
    // table soaked in it still draws fast. Pools are a few big flat shapes.
    this.drops = [];
    this.dropMesh = new THREE.InstancedMesh(DROP_GEO, DROP_MAT, DROP_MAX);
    this.stainMesh = new THREE.InstancedMesh(STAIN_GEO, STAIN_MAT, STAIN_MAX);
    for (const m of [this.dropMesh, this.stainMesh]) {
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      m.count = 0; // drawn (as nothing) from the start, so their shaders are ready before the first shot
      this.group.add(m);
    }
    this.stainN = 0;
    // bullet holes, blood on the walls and spent shells: they stay until the round ends
    this.holeMesh = new THREE.InstancedMesh(DECAL_GEO, HOLE_MAT, HOLE_MAX);
    this.splashMesh = new THREE.InstancedMesh(DECAL_GEO, SPLASH_MAT, 24);
    this.shellMesh = new THREE.InstancedMesh(ROUND_GEO.casing, shellMat, SHELL_MAX);
    this.shellMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(SHELL_MAX * 3), 3);
    this.shellMesh.castShadow = true;
    for (const m of [this.holeMesh, this.splashMesh, this.shellMesh]) {
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      m.count = 0;
      this.group.add(m);
    }
    this.splashMesh.renderOrder = 1;
    this.holeMesh.renderOrder = 2; // the hole shows through the blood sprayed round it
    this.holeN = 0;
    this.splashN = 0;
    this.shellN = 0;
    this.shells = []; // shells in the air
    this.spent = []; // rounds fired since the last reload ('live' / 'blank'): their shells come out next reload
    this.batsAt = 0;
    this.stormT = 8 + Math.random() * 12; // seconds to the next lightning
    this.intro = null; // { t }: the start of a round: the candles lit one by one, the camera sweeping in
    this.look = { yaw: 0, pitch: 0, idle: 9, cy: 0, cp: 0, sy: 0, sp: 0, sent: 0 }; // looking round from your seat
    this.pools = [];
    this.bleeders = []; // the wounded keep bleeding for a while
    this.deathCam = null; // you were just slain: the camera rises over your body
    this.aim = null; // { by, at }: someone is aiming
    this.aimCam = null; // you're aiming: the camera comes in over your shoulder
    this.timeScale = 1; // below 1 in slow motion
    this.clock = 0; // the table's own time (slows down with it)
    this.slow = null; // { t }: slow motion for the last round in the cylinder
    this.replay = null; // the shot that ended the round, played again
    this.podHold = null; // the cylinder as it was before the shot now being aimed (shown until it goes off)
    this.snuffWant = 0; // chandelier candles that should be out (one per death)
    this.snuffHold = 0;
    this.ambOn = false;
    this.touch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
    this.label = labelSprite(400, 128, 1.4);
    this.label.position.set(0, TOP + 0.85, 0);
    this.label.visible = false;
    this.group.add(this.label);
    this.raycaster = new THREE.Raycaster();
    this._dummy = new THREE.Object3D();
    this.aoMat = new THREE.MeshBasicMaterial({ map: aoTexture(), transparent: true, depthWrite: false, opacity: 0.85, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    this.aoGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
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
    // the room's own sounds come from where they are: the torches, the lamp's chain
    const W = this.world();
    if (W?.heat) this.sfx.places = { torches: W.heat, chain: { x: 0, y: 6.5, z: 0 } };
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
    this.deathCam = null;
    this.showDead(false);
    document.body.classList.remove('dead-view');
    this.endMoments();
    this.sfx.heart?.(0);
    this.sfx.ambience?.(false);
    this.sfx.places = null;
    this.ambOn = false;
    if (this.intro) this.world()?.crypt?.relight();
    this.intro = null;
    this.world()?.crypt?.spot(null);
    this.world()?.crypt?.bodies([]);
    this.look.yaw = this.look.pitch = this.look.cy = this.look.cp = 0;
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
        this.dropGhost(seat);
      }
      this.clearStains();
      this.deathCam = null;
      this.showDead(false);
      this.endMoments();
      this.targeting = null;
      this.spent = [];
      const crypt = this.world()?.crypt;
      crypt?.spot(null);
      // the very start of a round (not joining one half-played): the crypt goes dark, the camera
      // sweeps down out of the vault and the candles are lit one by one
      if (room.phase === 'play' && !s.turn && !s.out.length && crypt) {
        crypt.douse();
        this.intro = { t: 0, next: 0.55 };
        this.sfx.whoosh?.();
      } else {
        this.intro = null;
        crypt?.relight();
      }
    }
    this.snuffWant = s.out.length;
    if (this.replay && room.phase !== 'play') this.finishReplay(); // the results are in: stop the replay
    // the shot being aimed hasn't gone off yet: keep showing the cylinder as it was (see startAim)
    if (this.podHold && !this.aim && !s.busy) this.podHold = null;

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

    const P = this.podHold || s;
    this.gun.userData.tips.forEach((m, i) => { m.visible = i < P.left; });
    this.hellfire = !!P.brush;
    if (s.turn !== prevTurn) this.onTurn(s.turn);
    if (room.phase === 'results' && room.result?.winner) {
      const w = this.seats.get(room.result.winner);
      if (w && !w.cheered) {
        w.cheered = true;
        w.ch.flinch('cheer');
        this.voice(room.result.winner, 'laugh', 0.9);
        this.focus = w.root.position.clone().setY(1.2);
        // a pale light falls on the one who's left, while the ghosts fade away
        this.world()?.crypt?.spot(w.root.position.clone().setY(0.9));
        this.sfx.toll?.(0.5);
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
    const blob = new THREE.Mesh(this.aoGeo, this.aoMat);
    blob.scale.set(0.95, 1, 0.95);
    blob.renderOrder = -1;
    this.group.add(blob);
    const seat = { id, char, ch, root, tag, umbrella, glue, blob, tokens: [], tagKey: '', angle: 0, glanceAt: 2 + Math.random() * 6, glanceT: 0, ghost: null, hauntT: 0, gazeWant: null };
    // a nervous swallow, now and then, when they wipe their brow
    ch.onFidget = (kind) => {
      if (kind === 'wipe' && ch.nerves > 0.5 && Math.random() < 0.6) this.voice(id, 'gulp', 0.7);
    };
    return seat;
  }

  removeSeat(seat) {
    this.dropGhost(seat);
    seat.blob.removeFromParent();
    seat.emoji?.removeFromParent();
    if (seat.bubble) seat.bubble.material.map.dispose();
    for (const t of seat.tokens) t.mesh.removeFromParent();
    seat.ch.dispose();
  }

  // A chat line from someone at the table pops up over their character for a few seconds.
  // Not over your own: it would sit right in front of your camera (you see it in the chat anyway).
  // The dead talk as ghosts: their lines are whispers, over the ghost drifting round the table.
  say(id, text) {
    const seat = this.active && id !== this.me && this.seats.get(id);
    if (!seat) return;
    if (!seat.bubble) {
      seat.bubble = labelSprite(512, 192, 1);
      // same size on screen however far across the table they sit, with the tail's tip just over their head
      seat.bubble.material.sizeAttenuation = false;
      seat.bubble.center.set(0.5, 0.02);
    }
    const ghost = this.isGhost(id) && seat.ghost ? seat.ghost : null;
    const holder = ghost || seat.root;
    if (seat.bubble.parent !== holder) holder.add(seat.bubble);
    seat.bubble.position.y = ghost ? GHOST_HEAD + 0.22 : seat.ch.headY + 0.42;
    drawBubble(seat.bubble.userData.cv, text, !!ghost);
    if (ghost) this.sfx.whisper?.(this.panOf(ghost.position));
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
      case 'splat:load':
        this.podHold = null;
        return this.showLoad(d);
      case 'splat:fire': return this.startAim(d);
      case 'splat:result': return this.showResult(d);
      case 'splat:item': return this.showItem(d);
      case 'splat:haunt': return this.showHaunt(d);
      case 'splat:emote': return this.showEmote(d);
      case 'splat:look': {
        // someone looking round from their seat: their head turns with them
        const seat = d.id !== this.me && this.seats.get(d.id);
        if (seat) seat.gazeWant = Math.abs(d.y) < 0.04 && Math.abs(d.p) < 0.04 ? null : { yaw: d.y, pitch: d.p };
        return;
      }
      case 'splat:skip':
        this.ui.feed(`⛓️ <b>${esc(this.name(d.id))}</b> ${d.id === this.me ? 'are' : 'is'} in shackles: turn lost`);
        this.seats.get(d.id)?.ch.flinch('hit');
        return this.sfx.chains();
      case 'splat:timeout':
        return this.ui.feed(d.id === this.me ? "⌛ Time's up! The revolver went off in <b>your</b> hand" : `⌛ Time's up! The revolver went off in <b>${esc(this.name(d.id))}</b>'s hand`);
      default:
    }
  }

  onTurn(id) {
    this.targeting = null;
    if (!id) return;
    this.restGun(id);
    this.focus = null;
    if (id === this.me && this.room?.phase === 'play') {
      this.buzz([40, 70, 40]);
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
    this.ejectShells();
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
    this.drawLoadLabel(d.paint, d.dud);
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
    this.ui.feed(`🕯️ The revolver is loaded: <b>${d.paint}</b> ${bulletImg(true, 'bul-i')} live, <b>${d.dud}</b> ${bulletImg(false, 'bul-i')} blank${d.dud === 1 ? '' : 's'}`);
    const mine = d.dealt?.[this.me];
    if (mine && mine.length) this.ui.toast(`You got ${mine.map((it) => `${ITEM_INFO[it].icon} ${ITEM_INFO[it].name}`).join(' and ')}`);
    this.sfx.dread();
    this.busyUntil = performance.now() + 600;
  }

  // Over the table while loading: the rounds lined up as cartridges, and how many of each.
  drawLoadLabel(paint, dud) {
    const cv = this.label.userData.cv;
    const g = cv.getContext('2d');
    g.clearRect(0, 0, cv.width, cv.height);
    g.fillStyle = 'rgba(14,8,7,0.92)';
    roundRect(g, 6, 6, cv.width - 12, cv.height - 12, 18);
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = '#8a6a30';
    g.stroke();
    const step = 30;
    const gap = 22;
    const total = (paint + dud) * step + (paint && dud ? gap : 0);
    let x = cv.width / 2 - total / 2 + step / 2;
    for (let i = 0; i < paint + dud; i++) {
      if (i === paint && paint) x += gap;
      drawCartridge(g, x, 78, 62, i < paint);
      x += step;
    }
    g.fillStyle = '#ead9b3';
    g.font = `bold 26px ${SERIF}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(`${paint} live  ·  ${dud} blank${dud === 1 ? '' : 's'}`, cv.width / 2, 100);
    this.label.material.map.needsUpdate = true;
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

  // The shooter picks up the revolver, aims and thumbs the hammer back. The one it points at
  // shrinks back and gasps. If it's you aiming, the camera comes in over your shoulder.
  startAim(d) {
    const by = this.seats.get(d.by);
    if (!by) return;
    // the cylinder strip and the gun keep showing the rounds as they were until the shot goes off
    const s = this.s;
    this.podHold = { loaded: { ...s.loaded }, spent: { ...s.spent }, swapped: s.swapped, brush: s.brush, left: s.left };
    const target = this.aimGun(by, d.at);
    by.ch.setAiming(true);
    this.aim = { by: d.by, at: d.at };
    this.focus = target.clone();
    this.pending.add(d.at);
    this.tween(0.01, null, () => {
      this.hammerWant = 1;
      this.spinCyl(TAU / 6, 0.14);
      this.sfx.cock();
    }, 0.35);
    if (d.by !== d.at) {
      this.seats.get(d.at)?.ch.setCower(true);
      this.tween(0.01, null, () => this.voice(d.at, 'gasp', 0.9), 0.15);
    }
    if (d.by === this.me) this.aimCam = { self: d.by === d.at, at: d.at };
    if (d.at === this.me) {
      this.buzz(30);
      if (d.by !== d.at) this.ui.toast(`🔫 ${this.name(d.by)} is aiming at you!`);
    }
  }

  // Where the revolver goes to point at `atId`: to the temple if you're shooting yourself (on the
  // side your own camera sits), else held out over the table. Returns the target's head.
  aimGun(by, atId) {
    const p = by.root.position;
    const inward = new THREE.Vector3(-p.x, 0, -p.z).normalize();
    const target = this.headPoint(atId);
    if (by.id === atId) {
      const side = new THREE.Vector3(inward.z, 0, -inward.x);
      this.blWant.pos.copy(target).addScaledVector(side, 0.3 + 0.315 * GUN_SCALE).addScaledVector(inward, 0.06).setY(target.y + 0.06);
    } else this.blWant.pos.copy(p).addScaledVector(inward, 0.58).setY(1.12);
    this._dummy.position.copy(this.blWant.pos);
    this._dummy.lookAt(target);
    this.blWant.quat.copy(this._dummy.quaternion);
    this.blWant.wobble = 1;
    return target;
  }

  showResult(d) {
    const by = this.seats.get(d.by);
    const at = this.seats.get(d.at);
    this.blWant.wobble = 0;
    this.hammerWant = 0;
    this.pending.delete(d.at);
    // the shot goes off: now the cylinder strip loses its round (its shell comes out at the reload)
    this.podHold = null;
    this.spent.push(d.paint ? 'live' : 'blank');
    if (this.s) this.gun.userData.tips.forEach((m, i) => { m.visible = i < this.s.left; });
    this.renderHud();
    if (!by || !at) return;
    // the last round in the cylinder, and it's live: everything slows right down for a moment
    const last = !!d.paint && !d.blocked && this.s?.left === 0;
    if (last) this.slowMo();
    this.shotFx(d, last);
    if (d.paint && !d.blocked) {
      if (d.out) this.snuffHold = performance.now() + 1800; // a candle goes out as the soul rises
      if (d.at === this.me) {
        this.hurtFlash();
        this.bloodScreen(d.out || d.dmg > 1);
        this.buzz(d.out ? [200, 70, 320] : [90, 40, 150]);
        if (d.out) {
          this.deathCam = { t: 0, dur: 4.8 }; // (table time, so it keeps pace with the fall)
          this.tween(0.01, null, () => this.showDead(true), 0.75);
        }
      } else this.buzz(35);
    } else if (!d.paint && d.at === this.me) this.buzz(12);
    // what happened, for the feed
    const shooter = `<b>${esc(this.name(d.by))}</b>`;
    const victim = d.self ? (d.by === this.me ? 'yourself' : 'themselves') : `<b>${esc(this.name(d.at))}</b>`;
    let msg;
    if (!d.paint) msg = d.self ? `💨 ${shooter} shot ${victim}: <i>click</i>, a blank! ${d.by === this.me ? 'You go' : 'They go'} again` : `💨 ${shooter} shot ${victim}: <i>click</i>, a blank`;
    else if (d.blocked) msg = `🛡️ ${shooter} shot ${victim}, but the Ward turned the bullet`;
    else msg = `🩸 ${shooter} shot ${victim}${d.big ? ' with a Hellfire Round' : ''}${d.dmg > 1 ? ` (−${d.dmg} 🕯️)` : ''}${d.out ? ': ☠️ slain!' : ''}`;
    setTimeout(() => this.ui.feed(msg), 200);
    // put the revolver back down (and watch someone who was slain fall)
    if (d.out && !d.blocked && d.paint) this.focus = at.root.position.clone().setY(0.7);
    this.tween(0.1, null, () => {
      by.ch.setAiming(false);
      this.aim = null;
      this.restGun(this.s?.turn);
    }, 1.1);
    this.tween(0.1, null, () => {
      this.focus = null;
      this.aimCam = null;
    }, d.out ? 2.4 : 1.1);
    this.busyUntil = performance.now() + 1200;
    // the shot that ends the round is shown again, slowly, once everyone has seen the fall
    if (d.final) {
      clearTimeout(this.replayTimer);
      this.replayTimer = setTimeout(() => this.startReplay(d), 2900);
    }
  }

  // The shot itself: the bang (or the click), the flash and smoke, the chandelier set swinging, the
  // blood, the cries, and a fall if it kills. Shared by the real shot and its replay (`slow`).
  shotFx(d, slow = false, replay = false) {
    const by = this.seats.get(d.by);
    const at = this.seats.get(d.at);
    if (!by || !at) return;
    this.gun.updateMatrixWorld(true);
    const tip = this.gun.localToWorld(this.gun.userData.tip.clone());
    const to = this.headPoint(d.at);
    const dir = to.clone().sub(tip).normalize();
    at.ch.setCower(false);
    if (d.paint) {
      this.sfx.gunshot(1, this.panOf(tip), slow);
      this.muzzle(tip, dir);
      this.beam(tip, to);
      this.recoil = 1;
      this.shake = Math.max(this.shake, d.at === this.me ? 0.9 : 0.4);
      this.post?.kick(d.at === this.me ? 1.4 : 1);
      this.world()?.crypt?.kick(dir.x, dir.z, 1);
      this.tween(0.01, null, () => this.sfx.creak?.(0.6, 0, null, 0), 0.5);
      for (const seat of this.seats.values()) seat.ch.kick(0.5); // capes and hoods jump at the bang
      if (!replay) this.startle();
      if (d.blocked) {
        this.wardFlash(to);
        this.ricochet(to, dir);
        this.tween(0.01, null, () => this.voice(d.at, 'sigh', 0.8), 0.4);
      } else {
        this.bleed(to, dir, at, d.dmg, d.out);
        if (!replay) this.passThrough(to, dir);
        at.ch.flinch('hit');
        this.tween(0.01, null, () => this.voice(d.at, d.out ? 'cry' : 'groan', 0.95), 0.08);
        if (d.out) {
          at.ch.die();
          this.tween(0.01, null, () => this.sfx.toll(), 0.4);
          this.tween(0.01, null, () => this.landed(at), DIE_LAND);
        }
      }
    } else {
      this.sfx.click(1.2);
      this.puff(tip, dir, 2, 0.45);
      if (d.self) at.ch.flinch('dud');
      // relief: a breath out (a nervous laugh, sometimes, from someone who just shot themselves)
      this.tween(0.01, null, () => this.voice(d.at, d.self && Math.random() < 0.35 ? 'laugh' : 'sigh', 0.75), 0.35);
    }
    if (replay && d.paint) this.buzz(60);
  }

  // A character's voice, from where they sit (pitched to suit them); their mouth moves with it.
  voice(id, kind, vol = 1) {
    const seat = this.seats.get(id);
    if (!seat || !this.sfx.voice) return;
    seat.ch.talk(kind);
    this.sfx.voice(kind, this.charOf(id).voice || 1, this.panOf(seat.ch.head.getWorldPosition(_p2)), vol);
  }

  // ---------------------------------------------------------------- the crypt reacts
  // A live shot: dust sifts down from the vault, the rats bolt, and sometimes the bats take off.
  startle() {
    const crypt = this.world()?.crypt;
    if (!crypt) return;
    this.tween(0.01, null, () => this.ceilingDust(), 0.25);
    if (crypt.rats() > 0) this.tween(0.01, null, () => this.sfx.squeak?.({ x: (Math.random() - 0.5) * 12, y: 0.1, z: (Math.random() - 0.5) * 10 }), 0.2);
    const now = performance.now();
    if (now > this.batsAt && Math.random() < 0.45) {
      const n = crypt.bats(3 + Math.floor(Math.random() * 3));
      if (n) {
        this.batsAt = now + BAT_GAP;
        this.tween(0.01, null, () => this.sfx.bats?.(n, { x: 0, y: 5, z: 0 }), 0.15);
      }
    }
  }

  // dust and grit sifting down out of the dark above the table, through the lamp's light
  ceilingDust() {
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * TAU;
      const r = Math.random() * 1.6;
      const from = new THREE.Vector3(Math.cos(a) * r, 4.4 + Math.random() * 0.8, Math.sin(a) * r);
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: SMOKE_TEX, color: '#6e665c', depthWrite: false, transparent: true, opacity: 0, rotation: Math.random() * TAU }));
      const size = 0.07 + Math.random() * 0.08;
      const fall = 0.3 + Math.random() * 0.3;
      const delay = Math.random() * 0.5;
      this.part(s, 3.2 + Math.random() * 1.2, (k, dt) => {
        if (k * 4 < delay) return;
        from.y -= fall * dt;
        from.x += Math.sin(k * 9 + i) * dt * 0.05;
        s.position.copy(from);
        s.scale.setScalar(size * (1 + k * 1.8));
        s.material.opacity = 0.18 * Math.min(1, k * 5) * (1 - k) * this.nearFade(from);
      }, true);
    }
    const grit = new THREE.MeshBasicMaterial({ color: '#4a443d' });
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(DROP_GEO, grit);
      const p = new THREE.Vector3((Math.random() - 0.5) * 3.5, 4.8 + Math.random() * 0.5, (Math.random() - 0.5) * 3.5);
      const v = new THREE.Vector3(0, -Math.random() * 0.5, 0);
      const r = 0.004 + Math.random() * 0.004;
      m.scale.setScalar(r);
      m.position.copy(p);
      this.part(m, 1.6, (k, dt) => {
        v.y -= 9.8 * dt;
        m.position.addScaledVector(v, dt);
        if (m.position.y < (Math.hypot(m.position.x, m.position.z) < TABLE.r ? TOP : 0)) return false;
      });
    }
    this.tween(1.7, null, () => grit.dispose());
    this.sfx.sift?.({ x: 0, y: 3.5, z: 0 });
  }

  // Where a ray from o along d (a unit vector) first meets the room: its walls, pillars and
  // furniture, or the floor. { p, n } (the point and the face's outward normal), or null.
  hitRoom(o, d, far = 25) {
    let best = far;
    const n = new THREE.Vector3();
    let hit = false;
    if (d.y < -1e-4) {
      const t = -o.y / d.y;
      if (t > 0 && t < best) {
        best = t;
        n.set(0, 1, 0);
        hit = true;
      }
    }
    const lo = [0, 0, 0];
    const hi = [0, 0, 0];
    const oo = [o.x, o.y, o.z];
    const dd = [d.x, d.y, d.z];
    for (const b of this.world()?.colliders || []) {
      lo[0] = b.minX; lo[1] = b.minY; lo[2] = b.minZ;
      hi[0] = b.maxX; hi[1] = b.maxY; hi[2] = b.maxZ;
      let tmin = 0;
      let tmax = best;
      let axis = -1;
      let sign = 0;
      let miss = false;
      for (let k = 0; k < 3; k++) {
        if (Math.abs(dd[k]) < 1e-8) {
          if (oo[k] < lo[k] || oo[k] > hi[k]) {
            miss = true;
            break;
          }
          continue;
        }
        let t1 = (lo[k] - oo[k]) / dd[k];
        let t2 = (hi[k] - oo[k]) / dd[k];
        let sg = -1;
        if (t1 > t2) {
          const tt = t1;
          t1 = t2;
          t2 = tt;
          sg = 1;
        }
        if (t1 > tmin) {
          tmin = t1;
          axis = k;
          sign = sg;
        }
        if (t2 < tmax) tmax = t2;
        if (tmin > tmax) {
          miss = true;
          break;
        }
      }
      if (miss || axis < 0 || tmin >= best) continue;
      best = tmin;
      n.set(0, 0, 0).setComponent(axis, sign);
      hit = true;
    }
    return hit ? { p: o.clone().addScaledVector(d, best), n } : null;
  }

  // a decal flat on a surface (a bullet hole, or blood): in the mesh's next slot, the oldest go first
  decal(mesh, key, max, p, n, size) {
    const i = this[key] % max;
    this[key] += 1;
    _qq.setFromUnitVectors(_zAxis, n);
    _p.copy(p).addScaledVector(n, 0.004 + (i % 7) * 0.0004);
    const q2 = new THREE.Quaternion().setFromAxisAngle(_zAxis, Math.random() * TAU);
    _m4.compose(_p, _qq.multiply(q2), _s.set(size, size, 1));
    mesh.setMatrixAt(i, _m4);
    mesh.count = Math.min(this[key], max);
    mesh.instanceMatrix.needsUpdate = true;
  }

  // A bullet biting into stone: a hole with a scorch round it, sparks and a puff of grit.
  chip(p, n, blood = false) {
    this.decal(this.holeMesh, 'holeN', HOLE_MAX, p, n, 0.16 + Math.random() * 0.06);
    if (blood) this.decal(this.splashMesh, 'splashN', 24, p, n, 0.5 + Math.random() * 0.35);
    this.sparks(p.clone().addScaledVector(n, 0.02), '#ffc27a', 9, 1.1);
    this.puff(p.clone().addScaledVector(n, 0.03), n.clone(), 4, 0.6);
    this.sfx.chip?.(this.panOf(p));
  }

  // The bullet went through them: on into the wall (or the floor) behind, with some of their blood.
  passThrough(from, dir) {
    const h = this.hitRoom(from.clone().addScaledVector(dir, 0.2), dir, 20);
    if (h) this.tween(0.01, null, () => this.chip(h.p, h.n, h.p.distanceTo(from) < 6), Math.min(0.15, h.p.distanceTo(from) / 300));
  }

  // The Ward turned the bullet: it whines off somewhere into the room (now and then it rings off
  // the hanging cage and sets it swinging).
  ricochet(at, dir) {
    const crypt = this.world()?.crypt;
    let r;
    let cage = null;
    if (crypt?.cagePoint && Math.random() < 0.3) {
      cage = crypt.cagePoint();
      r = cage.clone().sub(at).normalize();
    } else {
      const nrm = dir.clone().negate().add(new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).multiplyScalar(0.9)).normalize();
      r = dir.clone().addScaledVector(nrm, -2 * dir.dot(nrm)).normalize();
    }
    this.sfx.ricochet(this.panOf(at));
    this.post?.kick(0.5);
    if (cage) {
      this.beam(at, cage);
      this.tween(0.01, null, () => {
        crypt.rattle(r.x, r.z, 1.2);
        this.sparks(cage, '#ffd08a', 12, 1.2);
        this.sfx.rattle?.(this.panOf(cage));
      }, 0.1);
      return;
    }
    const h = this.hitRoom(at.clone().addScaledVector(r, 0.1), r, 20);
    if (!h) return;
    this.beam(at, h.p);
    this.tween(0.01, null, () => this.chip(h.p, h.n), 0.06);
  }

  // Reloading: the shells of the rounds fired since the last load tumble out onto the table.
  ejectShells() {
    const n = this.spent.length;
    if (!n) return;
    this.gun.updateMatrixWorld(true);
    const from = this.gun.position.clone().setY(Math.max(this.gun.position.y, TOP + 0.12));
    for (const kind of this.spent) {
      const i = this.shellN % SHELL_MAX;
      this.shellN += 1;
      this.shellMesh.setColorAt(i, SHELL_COL[kind]);
      const a = Math.random() * TAU;
      const sp = 0.4 + Math.random() * 0.7;
      this.shells.push({
        i,
        p: from.clone().add(_p.set((Math.random() - 0.5) * 0.06, Math.random() * 0.05, (Math.random() - 0.5) * 0.06)),
        v: new THREE.Vector3(Math.cos(a) * sp, 0.9 + Math.random() * 0.8, Math.sin(a) * sp),
        e: new THREE.Euler(Math.random() * TAU, Math.random() * TAU, Math.random() * TAU),
        w: new THREE.Vector3((Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30),
        yaw: Math.random() * TAU,
        bounces: 0,
        live: true,
      });
    }
    this.shellMesh.count = Math.min(this.shellN, SHELL_MAX);
    this.shellMesh.instanceColor.needsUpdate = true;
    this.sfx.shells?.(n, this.panOf(from));
    this.spent = [];
  }

  updateShells(dt) {
    if (!this.shells.length) return;
    const m = this.shellMesh;
    this.shells = this.shells.filter((sh) => {
      sh.v.y -= 9.8 * dt;
      sh.p.addScaledVector(sh.v, dt);
      const d = Math.hypot(sh.p.x, sh.p.z);
      const lim = TABLE.r - 0.1;
      if (d > lim) {
        sh.p.x *= lim / d;
        sh.p.z *= lim / d;
        sh.v.x *= -0.4;
        sh.v.z *= -0.4;
      }
      let done = false;
      if (sh.p.y <= TOP + SHELL_R) {
        sh.p.y = TOP + SHELL_R;
        if (sh.bounces < 3 && Math.abs(sh.v.y) > 0.5) {
          sh.v.y *= -0.32;
          sh.v.x *= 0.55;
          sh.v.z *= 0.55;
          sh.w.multiplyScalar(0.5);
          sh.bounces += 1;
        } else done = true;
      }
      if (done) {
        // lying on its side, where it came to rest
        _qq.setFromEuler(new THREE.Euler(0, sh.yaw, Math.PI / 2, 'YXZ'));
        _m4.compose(_p.set(sh.p.x, TOP + SHELL_R, sh.p.z).addScaledVector(_dir.set(Math.cos(sh.yaw), 0, -Math.sin(sh.yaw)), 0.021 * SHELL_SCALE), _qq, _s.setScalar(SHELL_SCALE));
      } else {
        sh.e.x += sh.w.x * dt;
        sh.e.y += sh.w.y * dt;
        sh.e.z += sh.w.z * dt;
        _qq.setFromEuler(sh.e);
        _m4.compose(sh.p, _qq, _s.setScalar(SHELL_SCALE));
      }
      m.setMatrixAt(sh.i, _m4);
      return !done;
    });
    m.instanceMatrix.needsUpdate = true;
  }

  // Phones buzz with the gunfire (harder when it's you).
  buzz(pattern) {
    if (!this.touch || !navigator.vibrate) return;
    try {
      navigator.vibrate(pattern);
    } catch { /* not allowed yet */ }
  }

  // ---------------------------------------------------------------- big moments
  // The last live round: time slows to a crawl for a moment, then catches up.
  slowMo() {
    this.slow = { start: performance.now() };
    this.sfx.slowmo?.();
    document.body.classList.add('slowmo');
  }

  // Back to normal: no slow motion, no replay, no letterbox.
  endMoments() {
    clearTimeout(this.replayTimer);
    if (this.replay) this.pending.delete(this.replay.d.at);
    this.replay = null;
    this.slow = null;
    this.timeScale = 1;
    this.aimCam = null;
    this.podHold = null;
    this.cinema(false);
    document.body.classList.remove('slowmo', 'replay');
  }

  // How fast the table's time runs this frame. (Slow motion and the replay keep to the wall clock,
  // so a slow device still gets them done in time for the results.)
  updateTimeScale() {
    if (this.replay) return this.updateReplay();
    if (this.slow) {
      const k = (performance.now() - this.slow.start) / 1000;
      this.timeScale = k < 0.75 ? 0.22 : lerp(0.22, 1, smooth(clamp01((k - 0.75) / 0.6)));
      if (k > 1.35) {
        this.slow = null;
        this.timeScale = 1;
        document.body.classList.remove('slowmo');
      }
    } else this.timeScale = 1;
  }

  // The final shot, again: black bars, the shooter aiming once more, the bang in slow motion from
  // low beside the table, the fall, then back to black before the results.
  startReplay(d) {
    if (!this.active || this.room?.phase !== 'play') return;
    const by = this.seats.get(d.by);
    const at = this.seats.get(d.at);
    if (!by || !at) return;
    this.slow = null;
    document.body.classList.remove('slowmo');
    this.showDead(false);
    this.replay = { d, t: 0, start: performance.now(), fired: false, closing: false };
    this.cinema(true);
    this.cineFade(true, true);
    this.tween(0.01, null, () => this.cineFade(false), 0); // (next frame: the scene is set by then)
    // set the scene back as it was a moment before the shot
    this.pending.add(d.at);
    at.ch.setOut(false);
    at.ch.clearSplats();
    if (at.ghost) at.ghostOp = 0;
    const target = this.aimGun(by, d.at);
    by.ch.setAiming(true);
    by.ch.aiming = 1;
    if (d.by !== d.at) at.ch.setCower(true);
    this.gunPos.copy(this.blWant.pos);
    this.gunQuat.copy(this.blWant.quat);
    this.hammerWant = 1;
    this.gun.userData.hammer.rotation.x = -0.62;
    this.aim = { by: d.by, at: d.at };
    this.focus = target.clone();
    this.replay.head = target.clone();
    this.replay.gun = this.blWant.pos.clone();
    this.snapCam = true;
    this.sfx.heartbeat?.(0.9, 0.1);
  }

  updateReplay() {
    const r = this.replay;
    r.t = (performance.now() - r.start) / 1000;
    const t = r.t;
    // slow before the shot, slowest just after it, then catching up while they fall
    if (t < RP_FIRE) this.timeScale = 0.35;
    else if (t < RP_FIRE + 0.8) this.timeScale = 0.12;
    else if (t < RP_FIRE + 1.9) this.timeScale = lerp(0.12, 0.55, (t - RP_FIRE - 0.8) / 1.1);
    else this.timeScale = lerp(0.55, 1, clamp01((t - RP_FIRE - 1.9) / 0.7));
    if (!r.fired && t >= RP_FIRE) {
      r.fired = true;
      this.blWant.wobble = 0;
      this.hammerWant = 0;
      this.shotFx(r.d, true, true);
      this.tween(0.1, null, () => {
        this.seats.get(r.d.by)?.ch.setAiming(false);
        this.aim = null;
        this.restGun(null);
      }, 1.1);
    }
    if (!r.closing && t >= RP_END - 0.35) {
      r.closing = true;
      this.cineFade(true);
    }
    if (t >= RP_END) this.finishReplay();
  }

  finishReplay() {
    const r = this.replay;
    if (!r) return;
    const at = this.seats.get(r.d.at);
    this.pending.delete(r.d.at);
    this.replay = null;
    this.timeScale = 1;
    this.focus = null;
    this.aim = null;
    if (at && at.ch.dieT < 0) at.ch.setOut(true); // (if it was cut short before the shot, they lie where they fell)
    this.snapCam = true;
    this.cinema(false);
    this.cineFade(false);
  }

  // Letterbox bars and a caption for the replay.
  cinema(on) {
    this.cineEl?.classList.toggle('on', !!on);
    document.body.classList.toggle('replay', !!on);
  }

  // Fade the picture to black (instant: cut to it).
  cineFade(black, instant = false) {
    const el = this.cineEl?.querySelector('.fade');
    if (!el) return;
    if (instant) {
      el.style.transition = 'none';
      el.style.opacity = black ? '1' : '0';
      void el.offsetWidth;
      el.style.transition = '';
    } else el.style.opacity = black ? '1' : '0';
  }

  // ---------------------------------------------------------------- ghosts
  isGhost(id) {
    return !!this.s && this.s.seats.includes(id) && !(this.s.hp[id] > 0);
  }

  makeGhost(seat) {
    const m = new THREE.Mesh(ghostGeometry(seat.char), new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color('#a9c4f2') }, uOp: { value: 0 }, uBase: { value: 0 } },
      vertexShader: GHOST_VERT,
      fragmentShader: GHOST_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    m.renderOrder = 5;
    m.visible = false;
    seat.ghost = m;
    seat.ghostAng = seat.angle;
    seat.ghostOp = 0;
    seat.ghostPh = Math.random() * 10;
    seat.ghostDir = Math.random() < 0.5 ? -1 : 1;
    this.group.add(m);
  }

  dropGhost(seat) {
    if (!seat.ghost) return;
    if (seat.bubble?.parent === seat.ghost) {
      seat.root.add(seat.bubble);
      seat.bubble.visible = false;
    }
    seat.ghost.removeFromParent();
    seat.ghost.material.dispose();
    seat.ghost = null;
    seat.hauntT = 0;
  }

  // A ghost drifts slowly round the table, bobbing, facing in; it fades in as the soul leaves the
  // body, flares when it haunts, and fades when the camera comes close (so it never blocks the view).
  updateGhost(seat, dead, dt, t) {
    const g = seat.ghost;
    const over = this.room?.phase !== 'play'; // the round is decided: they fade away, slowly
    seat.ghostOp = dead && !over ? Math.min(1, seat.ghostOp + dt / 1.6) : Math.max(0, seat.ghostOp - dt / (over ? 3 : 0.5));
    seat.ghostAng += dt * 0.045 * seat.ghostDir;
    seat.hauntT = Math.max(0, seat.hauntT - dt);
    const y = 0.32 + Math.sin(t * 0.9 + seat.ghostPh) * 0.07;
    g.position.set(Math.cos(seat.ghostAng) * GHOST_R, y, Math.sin(seat.ghostAng) * GHOST_R);
    g.rotation.set(0, Math.atan2(-g.position.x, -g.position.z), Math.sin(t * 0.7 + seat.ghostPh) * 0.05);
    const haunt = seat.hauntT > 0 ? Math.sin((seat.hauntT / 2.2) * Math.PI) : 0;
    g.scale.setScalar(1 + haunt * 0.08);
    const near = clamp01((this.camera.position.distanceTo(_p.copy(g.position).setY(y + GHOST_HEAD - 0.3)) - 1.3) / 1.5);
    const u = g.material.uniforms;
    u.uOp.value = smooth(seat.ghostOp) * (0.48 + haunt * 1.1) * near;
    u.uBase.value = y + 0.45;
    g.visible = seat.ghostOp > 0.001 && seat.id !== this.me;
  }

  // The slain can make the torches gutter, once a round.
  haunt() {
    if (!this.isGhost(this.me) || this.room?.phase !== 'play' || this.s.haunted?.includes(this.me)) return;
    this.send.haunt?.();
  }

  showHaunt(d) {
    const seat = this.seats.get(d.id);
    this.world()?.crypt?.flicker(2.2);
    this.sfx.gust?.();
    if (seat) seat.hauntT = 2.2;
    for (const s of this.seats.values()) {
      s.ch.gust = 1;
      if (s.id !== d.id && this.s.hp[s.id] > 0) s.ch.flinch('dud');
    }
    const who = d.id === this.me ? 'Your ghost' : `<b>${esc(this.name(d.id))}</b>'s ghost`;
    this.ui.feed(`👻 A cold wind… ${who} made every flame in the crypt gutter`);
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
        msg = `🪝 ${who} hooked out a ${d.paint ? '<b>live</b> round' : '<b>blank</b>'} ${bulletImg(!!d.paint, 'bul-i')}`;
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

  // Where a sound at p is heard from: in the crypt, from the very spot (the sound engine places it
  // round the camera); elsewhere, panned left or right.
  panOf(p) {
    if (this.sfx.places) return { x: p.x, y: p.y, z: p.z };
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
        s.material.opacity = 0.55 * k * Math.min(1, t * 12) * (1 - t) * this.nearFade(s.position);
      }, true);
    }
  }

  // Smoke and dust fade out as they drift up to the camera (a big blur right in front of it would
  // veil the whole picture).
  nearFade(p) {
    return clamp01((this.camera.position.distanceTo(p) - 0.6) / 1.2);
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

  // A hit: a burst of red mist, blood on the character, a spray of drops that land on the table
  // and the floor (fast ones smear into streaks), a pool spreading on the table in front of them,
  // and they keep bleeding for a while.
  bleed(at, dir, seat, dmg, out) {
    seat.ch.splat(BLOOD, 6 + dmg * 3, this.gun.position.clone());
    for (let i = 0; i < 5; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: MIST_TEX, depthWrite: false, transparent: true, rotation: Math.random() * TAU }));
      s.position.copy(at).addScaledVector(dir, 0.08 + i * 0.08).add(_p.set((Math.random() - 0.5) * 0.1, (Math.random() - 0.5) * 0.1, (Math.random() - 0.5) * 0.1));
      const size = 0.24 + i * 0.12 + (out ? 0.1 : 0);
      this.part(s, 0.45 + i * 0.13, (k, dt) => {
        s.position.y -= dt * 0.12;
        s.scale.setScalar(size * (0.5 + k * 1.4));
        s.material.opacity = 0.92 * (1 - k);
      }, true);
    }
    const n = (out ? 130 : 80) + dmg * 24;
    for (let i = 0; i < n; i++) {
      const back = Math.random() < 0.22; // most go on past the head, some spray back
      const v = dir.clone().multiplyScalar((back ? -0.7 : 1) * (1.2 + Math.random() * 2.8))
        .add(_p.set((Math.random() - 0.5) * 1.8, Math.random() * 1.5 + 0.3, (Math.random() - 0.5) * 1.8));
      const r = 0.006 + Math.random() ** 2 * 0.024;
      this.drop(at.clone().addScaledVector(dir, back ? -0.15 : 0.12), v, r);
    }
    // a few heavy gouts that land close by
    for (let i = 0; i < 10 + dmg * 4; i++) {
      const v = dir.clone().multiplyScalar(0.4 + Math.random() * 0.9).add(_p.set((Math.random() - 0.5) * 0.7, Math.random() * 0.6, (Math.random() - 0.5) * 0.7));
      this.drop(at.clone().addScaledVector(dir, 0.05), v, 0.018 + Math.random() * 0.016);
    }
    this.pool(seat, out ? 0.8 : 0.45, out ? 2.8 : 1.6);
    const now = performance.now();
    this.bleeders.push({ seat, until: now + (out ? 0 : 5500), edgeAt: now + 1000, edgeUntil: now + (out ? 12000 : 8000), next: 0, nextEdge: 0 });
  }

  // A drop of blood in flight (it leaves a stain where it lands).
  drop(p, v, r) {
    if (this.drops.length >= DROP_MAX) return;
    this.drops.push({ p: p.clone(), v: v.clone(), r, t: 0 });
  }

  updateDrops(dt) {
    const m = this.dropMesh;
    let n = 0;
    this.drops = this.drops.filter((d) => {
      d.t += dt;
      d.v.y -= 9.8 * dt;
      d.p.addScaledVector(d.v, dt);
      const onTable = Math.hypot(d.p.x, d.p.z) < TABLE.r - 0.01 && d.p.y > TOP - 0.06;
      const floor = onTable ? TOP : 0;
      if (d.p.y <= floor + 0.004) {
        this.stain(d.p.x, floor, d.p.z, d.r * (2.2 + Math.random() * 2.6), d.v);
        return false;
      }
      if (d.t > 3) return false;
      // stretched along its path, like a falling drop
      const sp = d.v.length();
      _qq.setFromUnitVectors(_yAxis, _dir.copy(d.v).divideScalar(sp || 1));
      _m4.compose(d.p, _qq, _s.set(d.r, d.r * (1 + Math.min(2.2, sp * 0.28)), d.r));
      m.setMatrixAt(n++, _m4);
      return true;
    });
    m.count = n;
    if (n) m.instanceMatrix.needsUpdate = true;
  }

  // A stain where a drop landed: round if it fell slowly, a streak if it was flying fast.
  stain(x, y, z, r, v = null) {
    const i = this.stainN % STAIN_MAX;
    this.stainN += 1;
    const sp = v ? Math.hypot(v.x, v.z) : 0;
    const yaw = sp > 0.05 ? Math.atan2(v.x, v.z) : Math.random() * TAU;
    _qq.setFromAxisAngle(_yAxis, yaw);
    _m4.compose(_p.set(x, y + 0.003 + (i % 9) * 0.00012, z), _qq, _s.set(r * (0.7 + Math.random() * 0.35), 1, r * (1 + Math.min(2.4, sp * 0.6))));
    const m = this.stainMesh;
    m.setMatrixAt(i, _m4);
    m.count = Math.min(this.stainN, STAIN_MAX);
    m.instanceMatrix.needsUpdate = true;
  }

  // A pool spreading on the table in front of someone who was hit.
  pool(seat, size, dur) {
    const r = TABLE.r - 0.36;
    this.spread(_p.set(Math.cos(seat.angle) * r, TOP + 0.004, Math.sin(seat.angle) * r), size, dur, 0.25);
  }

  spread(at, size, dur, delay = 0) {
    const m = new THREE.Mesh(POOL_GEO, POOL_MAT);
    m.position.copy(at);
    m.rotation.y = Math.random() * TAU;
    m.scale.setScalar(0.01);
    this.group.add(m);
    this.pools.push(m);
    this.tween(dur, (k) => m.scale.setScalar(Math.max(0.01, size * Math.sqrt(k))), null, delay);
  }

  clearStains() {
    for (const m of this.pools) m.removeFromParent();
    this.pools = [];
    this.drops = [];
    this.bleeders = [];
    this.stainN = 0;
    this.dropMesh.count = 0;
    this.stainMesh.count = 0;
    this.holeN = this.splashN = this.shellN = 0;
    this.holeMesh.count = this.splashMesh.count = this.shellMesh.count = 0;
    this.shells = [];
  }

  // The wounded drip onto the table for a while, and the blood on the table runs over the edge
  // and drips onto the floor.
  updateBleeding(dt) {
    const now = performance.now();
    this.bleeders = this.bleeders.filter((b) => {
      const { seat } = b;
      const inward = _dir.set(-seat.root.position.x, 0, -seat.root.position.z).normalize();
      if (now < b.until && seat.ch.dieT < 0) {
        b.next -= dt;
        if (b.next <= 0) {
          b.next = 0.06 + Math.random() * 0.14;
          const h = seat.ch.head.getWorldPosition(_p2).addScaledVector(inward, 0.16);
          h.y -= 0.12 + Math.random() * 0.08;
          h.x += (Math.random() - 0.5) * 0.12;
          h.z += (Math.random() - 0.5) * 0.12;
          this.drop(h, inward.clone().multiplyScalar(0.4 + Math.random() * 0.6).setY(0.1), 0.006 + Math.random() * 0.008);
        }
      }
      if (now > b.edgeAt && now < b.edgeUntil) {
        b.nextEdge -= dt;
        if (b.nextEdge <= 0) {
          b.nextEdge = 0.18 + Math.random() * 0.4;
          const a = seat.angle + (Math.random() - 0.5) * 0.25;
          const R = TABLE.r + 0.006;
          this.drop(_p2.set(Math.cos(a) * R, TOP - 0.03, Math.sin(a) * R), _p.set(0, -0.05, 0), 0.007 + Math.random() * 0.007);
          if (Math.random() < 0.3) this.sfx.drip?.(0.7);
        }
      }
      return now < Math.max(b.until, b.edgeUntil);
    });
  }

  // A slain body hits the floor: a thud, dust, splashes, a pool spreading out from under it, and
  // the soul drifting up out of it.
  landed(seat) {
    if (!this.active || seat.ch.dieT < 0) return;
    const p = seat.ch.bodyPoint(new THREE.Vector3());
    this.sfx.thud(1, this.panOf(p));
    this.shake = Math.max(this.shake, 0.25);
    this.puff(p.clone().setY(0.06), _dir.set(0, 0.15, 0), 6, 0.8);
    for (let i = 0; i < 26; i++) {
      this.drop(p.clone().setY(0.22), _p.set((Math.random() - 0.5) * 2.4, 0.6 + Math.random() * 1.3, (Math.random() - 0.5) * 2.4), 0.007 + Math.random() * 0.014);
    }
    const head = seat.ch.head.getWorldPosition(new THREE.Vector3());
    this.spread(head.lerp(p, 0.45).setY(0.004), 1.35, 4.5);
    this.soul(p);
  }

  soul(p) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: SOUL_TEX, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false }));
    const from = p.clone();
    this.part(s, 3.4, (k) => {
      s.position.set(from.x + Math.sin(k * 7) * 0.07, from.y + 0.1 + smooth(k) * 2.4, from.z + Math.cos(k * 5) * 0.05);
      s.scale.set(0.32 + k * 0.3, 0.62 + k * 0.6, 1);
      s.material.opacity = Math.min(1, k * 5) * (1 - k) * 0.7;
    }, true);
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: SOUL_TEX, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false }));
      const o = new THREE.Vector3((Math.random() - 0.5) * 0.5, Math.random() * 0.3, (Math.random() - 0.5) * 0.5);
      const rise = 1.2 + Math.random() * 1.6;
      const size = 0.04 + Math.random() * 0.05;
      const delay = Math.random() * 0.4;
      this.part(m, 2.6 + Math.random(), (k) => {
        const kk = Math.max(0, k - delay);
        m.position.copy(from).add(o).setY(from.y + o.y + kk * rise);
        m.scale.setScalar(size);
        m.material.opacity = kk > 0 ? Math.min(1, kk * 8) * (1 - k) : 0;
      }, true);
    }
    this.sfx.soul?.();
  }

  // Blood on your screen when you're hit: splatters near the edges that run down and fade.
  bloodScreen(heavy) {
    const cv = this.bloodCv;
    if (!cv) return;
    const W = Math.max(64, Math.round(innerWidth / 2));
    const H = Math.max(64, Math.round(innerHeight / 2));
    if (cv.width !== W || cv.height !== H) {
      cv.width = W;
      cv.height = H;
    }
    const g = cv.getContext('2d');
    g.clearRect(0, 0, W, H);
    const m = Math.min(W, H);
    const n = heavy ? 16 : 8;
    for (let i = 0; i < n; i++) {
      let x = Math.random() * W;
      let y = Math.random() * H;
      const edge = i % 4;
      if (edge === 0) y = Math.random() * m * 0.2;
      else if (edge === 1) y = H - Math.random() * m * 0.15;
      else if (edge === 2) x = Math.random() * m * 0.2;
      else x = W - Math.random() * m * 0.2;
      const r = m * (0.025 + Math.random() * (heavy ? 0.08 : 0.05));
      const col = Math.random() < 0.5 ? 'rgba(120,0,8,0.93)' : 'rgba(82,0,5,0.9)';
      blot(g, x, y, r, col);
      if (Math.random() < 0.75) {
        // a run down the glass
        const len = r * (1.5 + Math.random() * 4.5);
        g.fillStyle = col;
        g.fillRect(x - r * 0.11, y, r * 0.22, len);
        g.beginPath();
        g.arc(x, y + len, r * 0.18, 0, TAU);
        g.fill();
      }
    }
    cv.classList.remove('on');
    void cv.offsetWidth;
    cv.classList.add('on');
  }

  // "You are dead": big for a few seconds when you're slain.
  showDead(on) {
    const el = this.deadEl;
    if (!el || (on && this.replay)) return; // (not over the replay)
    clearTimeout(this.deadT);
    el.classList.toggle('show', !!on);
    if (on) {
      this.sfx.dread?.();
      this.deadT = setTimeout(() => el.classList.remove('show'), 4200);
    }
  }

  // The Seer's Eye shows you the next round (only you).
  reveal(live) {
    const el = this.seerEl;
    if (!el) return;
    el.innerHTML = `${bulletImg(live, 'bul-big')}<div><b>Next round: ${live ? 'LIVE' : 'BLANK'}</b><span>Only you can see this.</span></div>`;
    el.classList.toggle('live', live);
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(this.seerT);
    this.seerT = setTimeout(() => el.classList.remove('show'), 2800);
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

  update(rdt, rt) {
    if (!this.active) return;
    if (!this.ambOn && this.sfx.ctx) {
      this.ambOn = true; // the crypt's own sounds, while you're at the table
      this.sfx.ambience?.(true);
    }
    // slow motion: the table runs on its own clock (rt is real time, for nothing that slows)
    this.updateTimeScale();
    const dt = rdt * this.timeScale;
    this.sdt = dt;
    this.clock += dt;
    const t = this.clock;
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
    this.updateDrops(dt);
    this.updateBleeding(dt);
    this.updateShells(dt);

    this.updateIntro(rdt);
    this.updateCandles();
    this.updateNerves(rdt);
    this.updateLook(rdt);
    this.updateStorm(rdt);

    // everyone looks at the action: the target being aimed at, else whoever's turn it is; and now
    // and then the ones waiting steal a look at the revolver
    const turnSeat = this.s?.turn ? this.seats.get(this.s.turn) : null;
    const look = this.focus || (turnSeat ? turnSeat.ch.head.getWorldPosition(new THREE.Vector3()) : null);
    for (const [id, seat] of this.seats) {
      if (look && !(seat === turnSeat && !this.focus)) seat.ch.lookAt(look);
      else seat.ch.lookAhead();
      if (!this.focus && seat !== turnSeat && this.s?.hp[id] > 0) {
        if (seat.glanceT > 0) {
          seat.glanceT -= dt;
          seat.ch.lookAt(this.gun.position);
        } else if ((seat.glanceAt -= dt * (0.6 + seat.ch.nerves)) <= 0) {
          seat.glanceT = 0.6 + Math.random() * 0.7;
          seat.glanceAt = 3 + Math.random() * 7;
        }
      }
      // someone else looking round from their seat: their head turns, smoothly
      if (id !== this.me) {
        const gw = seat.gazeWant;
        const g = seat.ch.gaze || (gw ? { yaw: 0, pitch: 0 } : null);
        if (g) {
          const k = 1 - Math.exp(-dt * 8);
          g.yaw += ((gw ? gw.yaw : 0) - g.yaw) * k;
          g.pitch += ((gw ? gw.pitch : 0) - g.pitch) * k;
          seat.ch.gaze = gw || Math.abs(g.yaw) > 0.02 || Math.abs(g.pitch) > 0.02 ? g : null;
        }
      }
      seat.ch.update(dt, t);
      if (seat.umbrella.visible) seat.umbrella.rotation.y += dt * 0.6;
      // the soft shadow under the stool (or under the body, once they've fallen)
      const lying = seat.ch.dieT >= DIE_LAND * 0.6;
      if (lying) {
        seat.ch.bodyPoint(_p);
        seat.blob.position.set(_p.x, 0.006, _p.z);
        seat.blob.scale.set(1.3, 1, 1.3);
      } else {
        seat.blob.position.set(seat.root.position.x, 0.006, seat.root.position.z);
        seat.blob.scale.set(0.95, 1, 0.95);
      }
      // a chat bubble takes the name tag's place for a moment (the seat list still shows names and stars)
      seat.tag.visible = id !== this.me && !seat.bubble?.visible;
      // the slain rise as ghosts once their soul has left the body
      const dead = this.isGhost(id) && !this.pending.has(id) && seat.ch.dieT >= GHOST_AT;
      if (dead && !seat.ghost) this.makeGhost(seat);
      if (seat.ghost) this.updateGhost(seat, dead, dt, t);
    }
    // the mist curls round the bodies on the floor
    const crypt = this.world()?.crypt;
    if (crypt?.bodies) {
      const list = [];
      for (const seat of this.seats.values()) {
        if (seat.ch.dieT < DIE_LAND * 0.6) continue;
        seat.ch.bodyPoint(_p);
        list.push({ x: _p.x, z: _p.z, k: clamp01((seat.ch.dieT - DIE_LAND * 0.6) / 3) });
      }
      crypt.bodies(list);
    }
    this.updateTimerHud();
  }

  // The start of a round: the candles of the chandelier are lit one by one as the camera sweeps
  // down out of the vault.
  updateIntro(rdt) {
    const it = this.intro;
    if (!it) return;
    it.t += rdt;
    const crypt = this.world()?.crypt;
    if (!crypt) {
      this.intro = null;
      return;
    }
    while (it.t >= it.next) {
      const p = crypt.lightOne();
      if (!p) {
        it.next = Infinity;
        break;
      }
      this.sfx.light?.(this.panOf(p));
      this.sparks(p, '#ffcf7a', 4, 0.35);
      it.next += 0.3;
    }
    if (it.t >= INTRO) {
      crypt.relight();
      this.intro = null;
    }
  }

  // Now and then lightning flickers through the barred windows, and the thunder follows.
  updateStorm(rdt) {
    const crypt = this.world()?.crypt;
    if (!crypt?.lightning || this.replay) return;
    this.stormT -= rdt;
    if (this.stormT > 0) return;
    this.stormT = 25 + Math.random() * 30;
    const power = 0.35 + Math.random() * 0.65;
    crypt.lightning(power);
    this.sfx.thunder?.(0.35 + (1 - power) * 2.2, power);
    // a near strike makes the nervous jump
    if (power > 0.85) {
      for (const [id, seat] of this.seats) if (this.s?.hp[id] > 0 && seat.ch.nerves > 0.35) this.tween(0.01, null, () => seat.ch.flinch('dud'), 0.1 + Math.random() * 0.2);
    }
  }

  // How scared everyone is: more as the cylinder empties and the odds of a live round grow, more on
  // their own turn, a lot with a gun pointed at them. It drives their fidgeting and your heartbeat.
  updateNerves(rdt) {
    const s = this.s;
    if (!s) return;
    const P = this.podHold || s;
    const lp = Math.max(0, P.loaded.paint - P.spent.paint);
    const ld = Math.max(0, P.loaded.dud - P.spent.dud);
    const n = lp + ld;
    let pl = n ? lp / n : 0;
    if (P.swapped) pl = 1 - pl;
    const play = this.room?.phase === 'play';
    const base = !play || !n ? 0.1 : 0.12 + pl * 0.4 + (n <= 2 ? 0.2 : 0);
    const k = 1 - Math.exp(-rdt * 2.5);
    for (const [id, seat] of this.seats) {
      const hp = s.hp[id] || 0;
      const aimed = this.aim?.at === id ? (this.aim.by === id ? 0.45 : 0.6) : 0;
      const want = hp > 0 ? clamp01(base + (s.turn === id ? 0.22 : 0) + aimed + (hp === 1 ? 0.12 : 0)) : 0;
      seat.ch.nerves += (want - seat.ch.nerves) * k;
    }
    // your heart, under the crypt sounds: faster as the cylinder empties, pounding when a gun is on you
    const mine = this.seats.get(this.me);
    if (mine && s.hp[this.me] > 0 && play) {
      const nv = mine.ch.nerves;
      this.sfx.heart?.(58 + nv * 80, 0.18 + nv * 0.62);
    } else this.sfx.heart?.(0);
  }

  // A chandelier candle goes out for every death at the table (a moment after it, as the soul leaves).
  updateCandles() {
    const crypt = this.world()?.crypt;
    if (!crypt) return;
    const now = performance.now();
    if (now < this.snuffHold || crypt.lit() <= 8 - Math.min(8, this.snuffWant)) return;
    const p = crypt.snuff();
    if (p) {
      this.puff(p, _dir.set(0, 0.3, 0), 3, 0.5);
      this.smokeTrail(p, 2.6);
      this.sfx.snuff?.(this.panOf(p));
    }
    this.snuffHold = now + 400;
  }

  // A thin thread of smoke rising and curling from a wick that just went out.
  smokeTrail(at, dur) {
    const from = at.clone();
    let next = 0;
    this.tween(dur, (k) => {
      const t = k * dur;
      while (next <= t) {
        next += 0.07;
        const age = next;
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: SMOKE_TEX, color: '#9a948c', depthWrite: false, transparent: true, opacity: 0, rotation: Math.random() * TAU }));
        const ph = Math.random() * TAU;
        const fade = 1 - age / dur;
        this.part(s, 2.2, (kk) => {
          const h = kk * 0.9;
          s.position.set(from.x + Math.sin(h * 7 + ph) * 0.03 * (1 + h * 3), from.y + 0.02 + h, from.z + Math.cos(h * 5 + ph) * 0.03 * (1 + h * 3));
          s.scale.set(0.03 + kk * 0.14, 0.06 + kk * 0.2, 1);
          s.material.opacity = 0.32 * fade * Math.min(1, kk * 8) * (1 - kk) * this.nearFade(s.position);
        }, true);
      }
    });
  }

  // Looking round from your seat: drag (or move the locked mouse) to turn your view; it drifts
  // back after a moment. Your character's head turns with it, and the others see that.
  lookAround(dx, dy) {
    if (!this.active) return;
    const L = this.look;
    if (!dx && !dy) return;
    const free = !this.replay && !this.deathCam && !this.aimCam && !this.intro && !this.targeting;
    if (!free) return;
    L.yaw = Math.max(-1.1, Math.min(1.1, L.yaw - dx));
    L.pitch = Math.max(-0.45, Math.min(0.5, L.pitch - dy));
    L.idle = 0;
  }

  updateLook(dt) {
    const L = this.look;
    L.idle += dt;
    const locked = this.replay || this.deathCam || this.aimCam || this.intro;
    if (locked || L.idle > 2.2) {
      const k = 1 - Math.exp(-dt * (locked ? 6 : 1.6));
      L.yaw -= L.yaw * k;
      L.pitch -= L.pitch * k;
    }
    const k = 1 - Math.exp(-dt * 10);
    L.cy += (L.yaw - L.cy) * k;
    L.cp += (L.pitch - L.cp) * k;
    // my own head turns with my view; the others hear about it now and then
    const mine = this.seats.get(this.me);
    const alive = mine && this.s?.hp[this.me] > 0;
    const on = Math.abs(L.cy) > 0.04 || Math.abs(L.cp) > 0.04;
    if (mine) mine.ch.gaze = alive && on ? { yaw: L.cy * 1.1, pitch: -L.cp } : null;
    const now = performance.now();
    if (alive && now - L.sent > 150 && (Math.abs(L.cy - L.sy) > 0.03 || Math.abs(L.cp - L.sp) > 0.03 || (!on && (L.sy || L.sp)))) {
      L.sent = now;
      L.sy = on ? Math.round(L.cy * 1.1 * 100) / 100 : 0;
      L.sp = on ? Math.round(-L.cp * 100) / 100 : 0;
      this.send.look?.(L.sy, L.sp);
    }
  }

  // ---------------------------------------------------------------- emotes
  emote(kind) {
    if (!EMOTES.includes(kind) || !this.seated(this.me) || !(this.s?.hp[this.me] > 0)) return;
    const now = performance.now();
    if (now < (this.emoteAt || 0)) return;
    this.emoteAt = now + 2500;
    this.send.emote?.(kind);
  }

  showEmote(d) {
    const seat = this.seats.get(d.id);
    if (!seat || seat.ch.dieT >= 0) return;
    seat.ch.emote(d.kind);
    this.voice(d.id, d.kind, 0.9);
    // the emote's sign floats up over their head and fades
    const icon = EMOTE_ICON[d.kind];
    if (!icon) return;
    seat.emoji?.removeFromParent();
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTex(icon), transparent: true, depthWrite: false, depthTest: false, opacity: 0 }));
    sp.renderOrder = 6;
    seat.emoji = sp;
    const head = seat.ch.head;
    this.part(sp, 2.2, (k) => {
      head.getWorldPosition(sp.position);
      sp.position.y += 0.42 + k * 0.28;
      sp.scale.setScalar(0.24 * (0.8 + Math.min(1, k * 6) * 0.2));
      sp.material.opacity = Math.min(1, k * 8) * (1 - smooth(clamp01((k - 0.7) / 0.3)));
    }, true);
  }

  // Camera: over your own shoulder if you're at the table (in close while you aim, over your body
  // when you're slain, drifting with your ghost after), else a slow orbit; the replay has its own.
  updateCamera(camera, dt, t) {
    const mine = this.seats.get(this.me);
    const want = new THREE.Vector3();
    const look = new THREE.Vector3(0, 0.5, 0);
    // 0 on wide screens, 1 on a phone held upright: pull back and widen the lens so the whole table fits
    const tall = Math.max(0, Math.min(1, (1.25 - camera.aspect) / 0.75));
    // a narrower lens at the table: less stretching of the characters near the camera
    const fov = Math.round(55 + tall * 20) - (this.replay ? 8 : 0);
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    let speed = 4;
    const dc = this.deathCam;
    if (dc && (dc.t += this.sdt ?? dt) > dc.dur) this.deathCam = null;
    const ghost = mine?.ghost && !(this.s?.hp[this.me] > 0) ? mine.ghost : null;
    const it = this.intro;
    if (this.replay) {
      this.replayCam(want, look, tall);
      speed = 5;
    } else if (it && it.t < INTRO) {
      // down out of the dark of the vault, turning, onto the table
      const k = smooth(clamp01(it.t / INTRO));
      const base = mine ? Math.atan2(mine.root.position.z, mine.root.position.x) : 0.8;
      const a = base + (1 - k) * 2.2;
      const r = lerp(1.2, 3.1 + tall * 1.2, k);
      want.set(Math.cos(a) * r, lerp(6.6, 2.9 + tall * 0.6, k), Math.sin(a) * r);
      look.set(0, TOP, 0);
      speed = it.t < 0.1 ? 60 : 6;
    } else if (mine && this.deathCam) {
      // you were just slain: the camera floats up over your own body on the floor
      const body = mine.ch.bodyPoint(new THREE.Vector3());
      const k = Math.min(1, dc.t / dc.dur);
      const inward = new THREE.Vector3(-body.x, 0, -body.z).normalize();
      want.copy(body).addScaledVector(inward, 1.6 - k * 0.3).setY(2.1 + k * 1.1);
      look.copy(body).lerp(new THREE.Vector3(0, TOP, 0), 0.18);
    } else if (ghost) {
      // a ghost yourself: the view drifts slowly round the table with you, high over everyone
      const a = mine.ghostAng;
      const r = 3.3 + tall * 1.3;
      want.set(Math.cos(a) * r, 2.8 + tall * 0.7 + (ghost.position.y - 0.32), Math.sin(a) * r);
      look.set(0, TOP + 0.05, 0);
      if (this.focus) look.lerp(this.focus, 0.4);
      speed = 2;
    } else if (mine && this.aimCam) {
      this.aimView(mine, want, look, tall);
      speed = 5;
    } else if (mine) {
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
    const k = this.snapCam ? 1 : 1 - Math.exp(-dt * speed);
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
    // looking round from your seat
    const L = this.look;
    if (Math.abs(L.cy) > 0.001 || Math.abs(L.cp) > 0.001) {
      camera.rotateOnWorldAxis(_yAxis, L.cy);
      camera.rotateX(L.cp);
    }
    // in close (aiming, the replay): the background falls out of focus
    if (this.post && (this.aimCam || this.replay)) this.post.focus(camera.position.distanceTo(this.camLook), 0.5);
    // the ears are where the camera is
    camera.getWorldDirection(_dir);
    this.sfx.listen?.(camera.position, _dir);
  }

  // You're pulling the trigger: in close over your shoulder, down the barrel at them (or, with the
  // gun to your own head, round in front of your face).
  aimView(mine, want, look, tall) {
    const ac = this.aimCam;
    const head = mine.ch.head.getWorldPosition(new THREE.Vector3());
    const p = mine.root.position;
    const inward = new THREE.Vector3(-p.x, 0, -p.z).normalize();
    const side = new THREE.Vector3(inward.z, 0, -inward.x);
    if (ac.self) {
      want.copy(head).addScaledVector(inward, 0.95 + tall * 0.5).addScaledVector(side, 0.7).setY(head.y + 0.08);
      look.copy(head).addScaledVector(side, 0.18);
    } else {
      want.copy(head).addScaledVector(inward, -0.62 - tall * 0.5).addScaledVector(side, 0.42).setY(head.y + 0.2 + tall * 0.2);
      look.copy(this.headPoint(ac.at)).lerp(this.gun.position, 0.15);
    }
  }

  // The replay: low beside the table, side-on to the shot, drifting along it towards the one hit
  // and following them down (shooting yourself: in front of your face).
  replayCam(want, look, tall) {
    const r = this.replay;
    const k = smooth(clamp01(r.t / RP_END));
    const fall = smooth(clamp01((r.t - RP_FIRE) / 2.2));
    const at = this.seats.get(r.d.at);
    const body = at ? at.ch.bodyPoint(new THREE.Vector3()) : r.head.clone();
    if (r.d.by !== r.d.at) {
      const line = new THREE.Vector3().subVectors(r.head, r.gun).setY(0).normalize();
      const side = new THREE.Vector3(-line.z, 0, line.x);
      const mid = r.gun.clone().lerp(r.head, 0.5);
      want.copy(mid).addScaledVector(side, 1.3 + tall * 0.9 - 0.2 * k).addScaledVector(line, -0.45 + 0.9 * k).setY(TOP + 0.34 + 0.5 * fall + tall * 0.2);
      look.copy(r.gun).lerp(r.head, 0.35 + 0.35 * clamp01(r.t / RP_FIRE)).lerp(body, fall * 0.8);
    } else {
      const p = at ? at.root.position : r.head;
      const inward = new THREE.Vector3(-p.x, 0, -p.z).normalize();
      const side = new THREE.Vector3(inward.z, 0, -inward.x);
      want.copy(r.head).addScaledVector(inward, 1.0 + tall * 0.6 - 0.15 * k).addScaledVector(side, 0.4).setY(r.head.y - 0.12 + 0.6 * fall);
      look.copy(r.head).lerp(body, fall * 0.8);
    }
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
      if (item === 'lens' && res.peek) this.reveal(res.peek === 'paint');
    });
    this.renderHud();
  }

  onKey(e) {
    if (!this.active || e.repeat || this.ui?.menuOpen) return;
    if (this.room?.phase !== 'play') {
      // (the winner can still gloat while the results are up)
      const tag = (e.target && e.target.tagName) || '';
      if (this.room?.phase === 'results' && EMOTE_KEY[e.code] && tag !== 'INPUT' && tag !== 'TEXTAREA') this.emote(EMOTE_KEY[e.code]);
      return;
    }
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const m = /^Digit([1-6])$/.exec(e.code);
    if (m) {
      e.preventDefault();
      this.useSlot(Number(m[1]) - 1);
    } else if (EMOTE_KEY[e.code]) {
      e.preventDefault();
      this.emote(EMOTE_KEY[e.code]);
    } else if (e.code === 'KeyS') this.fire(this.me);
    else if (e.code === 'KeyH') this.haunt();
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
    this.bloodCv = document.createElement('canvas');
    this.bloodCv.id = 'splatBlood';
    $('splatHud').prepend(this.bloodCv); // over the table, under the HUD
    this.seerEl = document.createElement('div');
    this.seerEl.id = 'seerCard';
    $('splatHud').appendChild(this.seerEl);
    this.deadEl = document.createElement('div');
    this.deadEl.id = 'deadTag';
    this.deadEl.innerHTML = '<div class="dt-skull">☠</div><div class="dt-title">You are dead</div><div class="dt-sub">Your last candle has gone out. Watch the rest of the round.</div>';
    document.body.appendChild(this.deadEl);
    this.cineEl = document.createElement('div');
    this.cineEl.id = 'cinema';
    this.cineEl.innerHTML = '<div class="fade"></div><div class="cap">⟲ The final shot</div>';
    document.body.appendChild(this.cineEl);
    this.veilEl = document.createElement('div');
    this.veilEl.id = 'slowVeil';
    document.body.appendChild(this.veilEl);
    this.emoteEl = document.createElement('div');
    this.emoteEl.id = 'splatEmotes';
    this.emoteEl.innerHTML = Object.entries(EMOTE_KEY).map(([code, kind]) => `<button data-emote="${kind}" title="${kind[0].toUpperCase() + kind.slice(1)} (${code.slice(5)})"><i>${EMOTE_ICON[kind]}</i><kbd>${code.slice(5)}</kbd></button>`).join('');
    this.emoteEl.addEventListener('click', (e) => {
      const b = e.target.closest('[data-emote]');
      if (b) this.emote(b.dataset.emote);
    });
    $('splatHud').appendChild(this.emoteEl);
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
      if (b.dataset.target === 'haunt') return this.haunt();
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

    // rounds left (as they were before the shot being aimed, until it goes off)
    const P = this.podHold || s;
    const lp = P.loaded.paint - P.spent.paint;
    const ld = P.loaded.dud - P.spent.dud;
    const flags = [];
    if (P.swapped) flags.push('<span class="flag swap">🔮 next round hexed</span>');
    if (P.brush) flags.push('<span class="flag brush">🔥 Hellfire loaded</span>');
    const nl = Math.max(0, lp);
    const nd = Math.max(0, ld);
    const rounds = nl + nd
      ? `<span class="rounds">${nl ? `<span class="pc paint" title="${nl} live round${nl === 1 ? '' : 's'}">${bulletImg(true).repeat(nl)}</span>` : ''}${nd ? `<span class="pc dud" title="${nd} blank${nd === 1 ? '' : 's'}">${bulletImg(false).repeat(nd)}</span>` : ''}</span>`
      : '<span class="pc empty">empty</span>';
    $('splatPods').innerHTML = `<span class="pl">In the cylinder</span>${rounds}<span class="dir" title="Turn order">${s.dir > 0 ? '↻' : '↺'}</span>${flags.join('')}`;
    const deadNow = play && seated && !(s.hp[me] > 0);
    document.body.classList.toggle('dead-view', deadNow);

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
    else if (!(s.hp[me] > 0)) {
      const can = !s.haunted?.includes(me);
      prompt = '<span class="dead-pill">☠ You are dead</span> You drift round the table as a ghost. Your chat is a whisper.';
      if (can) targets = '<button class="tgt haunt" data-target="haunt">👻 Make the torches gutter<kbd>H</kbd></button>';
    }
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
    this.emoteEl?.classList.toggle('on', seated && s.hp[me] > 0 && (play || this.room?.phase === 'results'));
  }

  targetBtn(id, dis) {
    const c = this.charOf(id);
    const um = this.s.umbrella.includes(id) ? ' 🛡️' : '';
    return `<button class="tgt" data-target="${id}" style="--c:${c.color}" ${dis}>🔫 ${esc(this.name(id))}${um}</button>`;
  }
}
