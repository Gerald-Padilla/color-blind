// Black Roulette map: a torchlit crypt with one heavy round table in the middle.
// Seats, characters, the revolver and its rounds are added by splatview.js; this is just the room.
// Everything is drawn here (no image files): stone, iron, candles, old blood and a lot of dark.
// The room is alive too: flames lick and lean, a hazy cone of light hangs under the lamp with dust
// turning in it, mist rolls over the floor, a storm flashes through two barred windows, bats roost
// in the vault, rats creep along the walls, and a cage hangs on a long chain in one corner.
import * as THREE from 'three';
import { toTexture } from './textures.js';
import { Reflector } from '/vendor/three/examples/jsm/objects/Reflector.js';

export const TABLE = { r: 1.2, h: 0.8 }; // table radius and top height (metres)
// A mark (a camera layer, though no camera uses it) on the shadow casters big enough to matter:
// the scenery, the bodies, heads and limbs of the characters, the revolver. The costlier shadows
// draw only these, not every finger, round and candle stub: the table candles' shadow (six views,
// one per side of a cube) and, on phones, the lamp's. (See the crypt's shadow turns below.)
export const BIG_CASTERS = 1;
const H = 4.8; // wall height; the vault above is lost in the dark
const TAU = Math.PI * 2;

function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// An irregular splash of blood: a lumpy blob with a few drops around it.
function blot(g, x, y, r, rand, color) {
  const p1 = rand() * TAU;
  const p2 = rand() * TAU;
  g.fillStyle = color;
  g.beginPath();
  for (let k = 0; k <= 40; k++) {
    const a = (k / 40) * TAU;
    const rr = r * (0.8 + 0.16 * Math.sin(a * 3 + p1) + 0.09 * Math.sin(a * 7 + p2));
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.fill();
  for (let i = 0; i < 9; i++) {
    const a = rand() * TAU;
    const d = r * (1.05 + rand() * 0.9);
    g.beginPath();
    g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * (0.04 + rand() * 0.1), 0, TAU);
    g.fill();
  }
}

// A made-up rune: two to four strokes between points of a 3x3 grid.
function rune(g, x, y, s, rand) {
  const pt = () => [x + (Math.floor(rand() * 3) - 1) * s * 0.5, y + (Math.floor(rand() * 3) - 1) * s * 0.5];
  const n = 2 + Math.floor(rand() * 3);
  g.beginPath();
  let [px, py] = pt();
  g.moveTo(px, py);
  for (let i = 0; i < n; i++) {
    let [qx, qy] = pt();
    if (qx === px && qy === py) [qx, qy] = [x, y - s * 0.5];
    if (rand() < 0.3) g.moveTo(...pt());
    g.lineTo(qx, qy);
    [px, py] = [qx, qy];
  }
  g.stroke();
}

// The table top: dark oiled planks, a carved ring of runes, a revolver-cylinder sigil, old blood.
function tableTop(rand) {
  const S = 768;
  const c = S / 2;
  const el = canvas(S);
  const g = el.getContext('2d');
  const grd = g.createRadialGradient(c, c, 40, c, c, c);
  grd.addColorStop(0, '#3b2519');
  grd.addColorStop(1, '#1d110b');
  g.fillStyle = grd;
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 8; i++) {
    const y = (i / 8) * S;
    g.fillStyle = i % 2 ? 'rgba(0,0,0,0.12)' : 'rgba(255,190,140,0.025)';
    g.fillRect(0, y, S, S / 8);
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.fillRect(0, y, S, 3);
  }
  g.strokeStyle = 'rgba(0,0,0,0.2)';
  g.lineWidth = 1.5;
  for (let i = 0; i < 150; i++) {
    const y = rand() * S;
    const ph = rand() * 10;
    g.beginPath();
    g.moveTo(0, y);
    for (let x = 0; x <= S; x += 24) g.lineTo(x, y + Math.sin(x * 0.012 + ph) * 3);
    g.stroke();
  }
  // carved grooves (the glowing layer draws the runes in them)
  g.strokeStyle = '#0d0604';
  g.lineWidth = 7;
  for (const r of [c * 0.92, c * 0.74, c * 0.3]) {
    g.beginPath();
    g.arc(c, c, r, 0, TAU);
    g.stroke();
  }
  g.lineWidth = 4;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    g.beginPath();
    g.arc(c + Math.cos(a) * c * 0.18, c + Math.sin(a) * c * 0.18, c * 0.06, 0, TAU);
    g.stroke();
  }
  // knife scratches and old blood
  g.strokeStyle = 'rgba(255,220,190,0.06)';
  g.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const a = rand() * TAU;
    const l = 20 + rand() * 60;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  for (let i = 0; i < 9; i++) {
    const a = rand() * TAU;
    const d = c * (0.35 + rand() * 0.55);
    blot(g, c + Math.cos(a) * d, c + Math.sin(a) * d, 8 + rand() * 30, rand, `rgba(${60 + Math.floor(rand() * 30)},3,4,0.8)`);
  }
  return el;
}

// The runes themselves, on a transparent layer that glows a dull red above the carving.
function runeGlow(rand) {
  const S = 768;
  const c = S / 2;
  const el = canvas(S);
  const g = el.getContext('2d');
  g.strokeStyle = '#ff3b1f';
  g.shadowColor = '#ff2a10';
  g.shadowBlur = 10;
  g.lineCap = 'round';
  g.lineWidth = 3.5;
  const n = 30;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    rune(g, c + Math.cos(a) * c * 0.83, c + Math.sin(a) * c * 0.83, 26, rand);
  }
  g.lineWidth = 2.5;
  for (const r of [c * 0.92, c * 0.74]) {
    g.beginPath();
    g.arc(c, c, r, 0, TAU);
    g.stroke();
  }
  return el;
}

// A pool of blood for the floor, on a transparent texture.
function bloodPool(rand) {
  const el = canvas(256);
  const g = el.getContext('2d');
  blot(g, 128, 128, 70, rand, 'rgba(58,2,4,0.92)');
  blot(g, 118, 122, 44, rand, 'rgba(88,6,8,0.85)');
  return el;
}

// A long crimson banner with a swallowtail, bronze trim and a revolver-cylinder emblem.
function banner() {
  const W = 256;
  const Hh = 512;
  const el = canvas(W, Hh);
  const g = el.getContext('2d');
  const shape = () => {
    g.beginPath();
    g.moveTo(8, 0);
    g.lineTo(W - 8, 0);
    g.lineTo(W - 8, Hh - 8);
    g.lineTo(W / 2, Hh - 70);
    g.lineTo(8, Hh - 8);
    g.closePath();
  };
  shape();
  const grd = g.createLinearGradient(0, 0, W, 0);
  grd.addColorStop(0, '#2a0507');
  grd.addColorStop(0.2, '#55090d');
  grd.addColorStop(0.45, '#3b0609');
  grd.addColorStop(0.7, '#5a0b10');
  grd.addColorStop(1, '#260406');
  g.fillStyle = grd;
  g.fill();
  g.save();
  g.clip();
  g.strokeStyle = '#8a6a30';
  g.lineWidth = 10;
  shape();
  g.stroke();
  g.lineWidth = 2;
  g.strokeStyle = '#5c4520';
  g.strokeRect(26, 20, W - 52, 70);
  g.restore();
  g.fillStyle = '#a5823d';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = 'bold 46px Georgia, "Times New Roman", serif';
  g.fillText('BLACK', W / 2, 56);
  g.font = 'bold 30px Georgia, "Times New Roman", serif';
  g.fillText('ROULETTE', W / 2, 360);
  // emblem: a revolver cylinder seen end-on
  const cx = W / 2;
  const cy = 215;
  g.fillStyle = '#1a0d08';
  g.beginPath();
  g.arc(cx, cy, 78, 0, TAU);
  g.fill();
  g.strokeStyle = '#a5823d';
  g.lineWidth = 7;
  g.stroke();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU - Math.PI / 2;
    g.fillStyle = i === 0 ? '#b0141a' : '#000000';
    g.beginPath();
    g.arc(cx + Math.cos(a) * 46, cy + Math.sin(a) * 46, 17, 0, TAU);
    g.fill();
    g.lineWidth = 3;
    g.stroke();
  }
  g.fillStyle = '#a5823d';
  g.beginPath();
  g.arc(cx, cy, 10, 0, TAU);
  g.fill();
  return el;
}

// A corner cobweb on a transparent texture.
function cobweb(rand) {
  const el = canvas(256);
  const g = el.getContext('2d');
  g.strokeStyle = 'rgba(200,195,190,0.5)';
  g.lineWidth = 1.2;
  const spokes = 7;
  const ang = (i) => (i / (spokes - 1)) * (Math.PI / 2);
  for (let i = 0; i < spokes; i++) {
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(Math.cos(ang(i)) * 250, Math.sin(ang(i)) * 250);
    g.stroke();
  }
  for (let r = 24; r < 240; r += 18 + rand() * 12) {
    g.beginPath();
    for (let i = 0; i < spokes; i++) {
      const rr = r * (0.92 + rand() * 0.12);
      const x = Math.cos(ang(i)) * rr;
      const y = Math.sin(ang(i)) * rr;
      if (i === 0) g.moveTo(x, y);
      else g.quadraticCurveTo(Math.cos(ang(i - 0.5)) * rr * 0.86, Math.sin(ang(i - 0.5)) * rr * 0.86, x, y);
    }
    g.stroke();
  }
  return el;
}

function glowTex(inner = 'rgba(255,140,60,0.55)') {
  const el = canvas(64);
  const g = el.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, inner);
  grd.addColorStop(1, 'rgba(255,60,10,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  return el;
}

function tex(cv) {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// A height map for bumpy surfaces, from a colour texture: its brightness stretched to the full
// range (mortar, joints and cracks are darkest, so they sink in), with a little grit. It's data,
// not colour, so it stays linear.
function heightTex(cv, rand, grit = 0.12) {
  const w = cv.width;
  const h = cv.height;
  const src = cv.getContext('2d').getImageData(0, 0, w, h).data;
  const lum = new Float32Array(w * h);
  let lo = 255;
  let hi = 0;
  for (let i = 0; i < w * h; i++) {
    const l = src[i * 4] * 0.3 + src[i * 4 + 1] * 0.59 + src[i * 4 + 2] * 0.11;
    lum[i] = l;
    if (l < lo) lo = l;
    if (l > hi) hi = l;
  }
  const out = canvas(w, h);
  const g = out.getContext('2d');
  const img = g.createImageData(w, h);
  const span = Math.max(1, hi - lo);
  for (let i = 0; i < w * h; i++) {
    const v = ((lum[i] - lo) / span) * (1 - grit) + rand() * grit;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = Math.round(Math.min(1, Math.max(0, v)) * 255);
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(out);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

// A soft dark blot for the floor under things (contact shadows), shared with the table.
let aoCache = null;
export function aoTexture() {
  if (aoCache) return aoCache;
  const el = canvas(128);
  const g = el.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(0,0,0,0.85)');
  grd.addColorStop(0.45, 'rgba(0,0,0,0.5)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  aoCache = new THREE.CanvasTexture(el);
  return aoCache;
}

// ---- shaders for the living parts of the room ----
const NOISE = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 3; i++) {
      v += a * noise(p);
      p = p * 2.03 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }
`;
const OUT = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;
// A flame: a teardrop of fire that licks and leans, white-hot at the core, blue at the wick.
// The quad turns about the upright to face the camera, so the flame always stands up.
const FLAME_VERT = /* glsl */ `
  varying vec2 vUv;
  varying float vPh;
  void main() {
    vUv = uv;
    vec3 c = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    vPh = dot(c, vec3(3.1, 1.7, 2.3));
    float sx = length(modelMatrix[0].xyz);
    float sy = length(modelMatrix[1].xyz);
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    right = normalize(vec3(right.x, 0.0, right.z) + vec3(0.0001, 0.0, 0.0));
    vec3 p = c + right * position.x * sx + vec3(0.0, position.y * sy, 0.0);
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`;
const FLAME_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying float vPh;
  ${NOISE}
  void main() {
    float t = uTime + vPh;
    vec2 q = vec2(vUv.x * 2.0 - 1.0, (vUv.y - 0.12) / 0.88);
    float n1 = noise(vec2(q.x * 2.5 + vPh, q.y * 3.5 - t * 4.5));
    float n2 = noise(vec2(q.x * 6.0 + 5.0, q.y * 7.0 - t * 7.5));
    float up = max(q.y, 0.0);
    q.x += ((n1 - 0.5) * 0.6 + sin(t * 1.9) * 0.1) * up * up;
    float top = 0.8 + (n2 - 0.5) * 0.28;
    float yy = clamp(q.y / top, 0.0, 1.0);
    float w = q.y < 0.0 ? 0.42 * sqrt(max(0.0, 1.0 - (q.y / 0.13) * (q.y / 0.13))) : 0.42 * pow(1.0 - yy, 0.65);
    float d = abs(q.x) / max(w, 0.001);
    float body = (1.0 - smoothstep(0.5, 1.0, d)) * smoothstep(-0.13, -0.07, q.y) * (1.0 - smoothstep(top - 0.05, top, q.y));
    float heat = (1.0 - smoothstep(0.0, 0.85, d)) * (1.0 - yy * 0.8);
    vec3 col = mix(vec3(0.85, 0.1, 0.01), vec3(1.0, 0.5, 0.1), smoothstep(0.05, 0.4, heat));
    col = mix(col, vec3(1.0, 0.92, 0.7), smoothstep(0.45, 0.85, heat));
    col = mix(col, vec3(0.3, 0.4, 1.0), (1.0 - smoothstep(-0.1, 0.05, q.y)) * 0.5);
    float a = body * (0.5 + 0.5 * smoothstep(0.0, 0.5, heat)) * (0.8 + 0.4 * n2);
    gl_FragColor = vec4(col * (1.0 + heat * 1.8), a);
    ${OUT}
  }
`;
// A cone of hazy light: brightest where you look through the most of it, fading at the rim, at
// the lamp and towards the floor, with slow drifting haze.
const CONE_VERT = /* glsl */ `
  uniform float uL;
  varying float vK;
  varying vec3 vN;
  varying vec3 vW;
  void main() {
    vK = -position.y / uL;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const CONE_FRAG = /* glsl */ `
  uniform float uOp;
  uniform vec3 uColor;
  uniform float uTime;
  uniform vec3 uApex;
  uniform vec3 uDir;
  uniform vec3 uShape; // length, radius at the top, radius at the bottom
  varying float vK;
  varying vec3 vN;
  varying vec3 vW;
  ${NOISE}
  void main() {
    vec3 v = normalize(cameraPosition - vW);
    float soft = pow(abs(dot(normalize(vN), v)), 1.5);
    float along = smoothstep(0.0, 0.12, vK) * (1.0 - 0.7 * smoothstep(0.4, 1.0, vK));
    float haze = 0.65 + 0.35 * noise(vec2(vW.x * 2.2 + vW.z * 1.3 + uTime * 0.07, vW.y * 1.6 - uTime * 0.11));
    // seen from inside (a camera that wanders into the light) it would fill the screen: fade it
    vec3 c = cameraPosition - uApex;
    float ca = dot(c, uDir);
    float rad = mix(uShape.y, uShape.z, clamp(ca / uShape.x, 0.0, 1.0));
    float inside = step(0.0, ca) * step(ca, uShape.x + 0.4) * (1.0 - smoothstep(rad, rad + 0.7, length(c - uDir * ca)));
    vec3 col = uColor * uOp * soft * along * haze * (1.0 - 0.9 * inside);
    #ifdef TONE_MAPPING
      col *= 0.4; // (drawn straight to the screen: added after the gamma, so it reads much stronger)
    #endif
    gl_FragColor = vec4(col, 1.0);
    ${OUT}
  }
`;
// Dust turning in the air: bright where it drifts through the lamp's cone, faint elsewhere.
const DUST_VERT = /* glsl */ `
  attribute float aPh;
  uniform float uTime;
  uniform vec3 uLamp;
  uniform vec3 uAxis;
  uniform float uScale;
  varying float vB;
  void main() {
    vec3 p = position;
    p.x += sin(uTime * 0.17 + aPh) * 0.22 + sin(uTime * 0.41 + aPh * 2.1) * 0.05;
    p.z += cos(uTime * 0.13 + aPh * 1.3) * 0.22;
    p.y = 0.9 + mod(p.y - 0.9 - uTime * (0.015 + 0.03 * fract(aPh * 0.37)), 3.3);
    vec3 wp = (modelMatrix * vec4(p, 1.0)).xyz;
    vec3 d = wp - uLamp;
    float along = dot(d, uAxis);
    float r = length(d - uAxis * along);
    float rad = mix(0.12, 1.45, clamp(along / 3.7, 0.0, 1.0));
    vB = (1.0 - smoothstep(rad * 0.5, rad, r)) * step(0.0, along) * 0.9 + 0.1;
    vB *= 0.55 + 0.45 * sin(uTime * 1.1 + aPh * 5.0);
    vec4 mv = viewMatrix * vec4(wp, 1.0);
    vB *= smoothstep(0.35, 1.2, -mv.z); // (not big blurry blobs right in front of the camera)
    gl_PointSize = min(uScale * 0.016 / max(0.2, -mv.z), 7.0);
    gl_Position = projectionMatrix * mv;
  }
`;
const DUST_FRAG = /* glsl */ `
  uniform float uI;
  varying float vB;
  void main() {
    float a = smoothstep(0.5, 0.05, length(gl_PointCoord - 0.5));
    vec3 col = vec3(1.0, 0.8, 0.58) * a * vB * uI;
    #ifdef TONE_MAPPING
      col *= 0.5;
    #endif
    gl_FragColor = vec4(col, 1.0);
    ${OUT}
  }
`;
// Mist over the floor: slow rolling noise, thicker at the walls, warm under the lamp, swirling
// round the fallen (up to six bodies), lit up by the lightning.
const MIST_VERT = /* glsl */ `
  varying vec3 vW;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const MIST_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uLayer;
  uniform float uLamp;
  uniform float uFlash;
  uniform float uThick; // 1, or more in a fog
  uniform vec3 uTint; // the weather's colour in it
  uniform vec4 uBodies[6];
  varying vec3 vW;
  ${NOISE}
  void main() {
    vec2 p = vW.xz;
    float dens = 0.0;
    for (int i = 0; i < 6; i++) {
      vec4 b = uBodies[i];
      if (b.z <= 0.0) continue;
      vec2 d = p - b.xy;
      float k = b.z * (1.0 - smoothstep(0.0, 1.2, length(d)));
      float ang = k * k * (1.5 + 0.6 * sin(uTime * 0.21 + float(i) * 1.3)); // (a gentle twist, not a whirlpool)
      float cs = cos(ang);
      float sn = sin(ang);
      p = b.xy + vec2(cs * d.x - sn * d.y, sn * d.x + cs * d.y);
      dens += k * 0.3;
    }
    vec2 q = p * 0.42 + vec2(uTime * 0.035, uTime * 0.02) * (1.0 + uLayer * 0.7) + uLayer * 7.3;
    float m = fbm(q) * 0.75 + fbm(q * 2.2 - vec2(uTime * 0.05, uTime * 0.02)) * 0.45;
    m = smoothstep(0.38, 0.85, m);
    float wall = max(abs(vW.x) / 7.9, abs(vW.z) / 6.9);
    dens += m * mix(0.3, 1.0, smoothstep(0.45, 0.98, wall));
    float pool = (1.0 - smoothstep(1.0, 3.4, length(vW.xz))) * uLamp;
    vec3 col = mix(vec3(0.03, 0.032, 0.045), vec3(0.3, 0.18, 0.1), pool) + vec3(0.4, 0.46, 0.7) * uFlash + uTint;
    gl_FragColor = vec4(col, clamp(dens * uThick, 0.0, 1.0) * (0.42 - uLayer * 0.09));
    ${OUT}
  }
`;
// The night outside a barred window: dark clouds, rain streaking down, and the lightning.
const SKY_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vW;
  void main() {
    vUv = uv;
    vW = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const SKY_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uFlash;
  uniform float uKind; // 0 storm, 1 fog, 2 blood moon, 3 snow
  varying vec2 vUv;
  varying vec3 vW;
  ${NOISE}
  void main() {
    vec2 uv = vUv;
    float c = fbm(uv * vec2(2.2, 3.0) + vec2(uTime * 0.015, 0.0));
    vec3 col;
    if (uKind < 0.5) {
      col = mix(vec3(0.006, 0.008, 0.016), vec3(0.035, 0.042, 0.07), smoothstep(0.3, 0.85, c));
      float x = uv.x * 30.0 + uv.y * 4.0;
      float id = floor(x);
      float s = fract(uv.y * 1.6 + uTime * (2.4 + hash(vec2(id, 3.0))) + hash(vec2(id, 5.0)) * 9.0);
      float line = 1.0 - smoothstep(0.0, 0.12, abs(fract(x) - 0.5));
      float rain = step(0.45, hash(vec2(id, 7.0))) * line * smoothstep(0.0, 0.04, s) * (1.0 - smoothstep(0.04, 0.3, s));
      col += vec3(0.35, 0.4, 0.5) * rain * 0.16;
    } else if (uKind < 1.5) {
      // fog: a pale murk drifting past
      float f = fbm(uv * vec2(1.4, 2.0) + vec2(uTime * 0.03, uTime * 0.008));
      col = mix(vec3(0.045, 0.05, 0.055), vec3(0.13, 0.135, 0.14), smoothstep(0.2, 0.9, f));
    } else if (uKind < 2.5) {
      // a blood moon behind thin, dark cloud (it hangs in the right-hand window)
      col = mix(vec3(0.012, 0.002, 0.003), vec3(0.07, 0.012, 0.012), smoothstep(0.3, 0.85, c));
      vec2 m = vW.xy - vec2(3.55, 4.15);
      float d = length(m);
      float disk = 1.0 - smoothstep(0.19, 0.205, d);
      float shade = fbm(m * 9.0 + 4.0) * 0.4;
      float veil = 1.0 - 0.55 * smoothstep(0.5, 0.85, c);
      col += vec3(0.85, 0.1, 0.05) * disk * (0.9 - shade) * veil;
      col += vec3(0.4, 0.035, 0.02) * (1.0 - smoothstep(0.18, 0.75, d)) * 0.55 * veil;
    } else {
      // snow: big flakes tumbling past, smaller ones behind
      col = mix(vec3(0.03, 0.035, 0.05), vec3(0.085, 0.095, 0.115), smoothstep(0.3, 0.85, c));
      for (int k = 0; k < 2; k++) {
        float fk = float(k);
        vec2 g = uv * vec2(9.0 + fk * 9.0, 12.0 + fk * 12.0) + vec2(sin(uTime * 0.7 + uv.y * 5.0 + fk) * 0.35, uTime * (0.9 + fk * 0.6));
        vec2 id = floor(g);
        vec2 f = fract(g) - 0.5;
        vec2 o = (vec2(hash(id), hash(id + 3.1)) - 0.5) * 0.6;
        float flake = (1.0 - smoothstep(0.04 - fk * 0.015, 0.11 - fk * 0.04, length(f - o))) * step(0.45, hash(id + 7.7));
        col += vec3(0.5, 0.53, 0.6) * flake * (1.0 - fk * 0.45);
      }
    }
    col += vec3(0.75, 0.82, 1.0) * uFlash * (0.55 + 0.6 * c);
    gl_FragColor = vec4(col, 1.0);
    ${OUT}
  }
`;

// Gunsmoke hanging in the air over the table: every shot adds to it (it clears between rounds),
// lit warm where the lamp's light passes through it.
const HAZE_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uHaze;
  uniform float uLamp;
  uniform float uLayer;
  uniform float uFlash;
  uniform vec3 uLampPos;
  varying vec3 vW;
  ${NOISE}
  void main() {
    vec2 q = vW.xz * 0.55 + vec2(uTime * 0.02, -uTime * 0.013) * (1.0 + uLayer) + uLayer * 5.1;
    float m = fbm(q) * 0.7 + fbm(q * 2.3 + vec2(uTime * 0.04, 0.0)) * 0.45;
    m = smoothstep(0.3, 0.95, m);
    float r = length(vW.xz);
    float spread = 1.0 - smoothstep(0.9 + uHaze * 1.2, 2.6 + uHaze * 1.8, r);
    float lit = (1.0 - smoothstep(0.3, 1.9, length(vW.xz - uLampPos.xz))) * uLamp;
    vec3 col = mix(vec3(0.05, 0.048, 0.046), vec3(0.3, 0.24, 0.17), lit) + vec3(0.3, 0.34, 0.5) * uFlash;
    gl_FragColor = vec4(col, m * spread * uHaze * (0.085 - uLayer * 0.025));
    ${OUT}
  }
`;

// Light through a barred window: a soft shaft from the window down to the floor (aK: 0 at the
// window, 1 on the floor).
const SHAFT_VERT = /* glsl */ `
  attribute float aK;
  varying float vK;
  varying vec3 vN;
  varying vec3 vW;
  void main() {
    vK = aK;
    vN = normalize(mat3(modelMatrix) * normal);
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const SHAFT_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOp;
  uniform float uTime;
  varying float vK;
  varying vec3 vN;
  varying vec3 vW;
  ${NOISE}
  void main() {
    vec3 v = normalize(cameraPosition - vW);
    float soft = pow(abs(dot(normalize(vN), v)), 1.3);
    float along = smoothstep(0.0, 0.08, vK) * (1.0 - 0.75 * vK);
    float motes = 0.75 + 0.25 * noise(vec2(vW.x * 3.0 + vW.z * 2.0 + uTime * 0.05, vW.y * 2.5 - uTime * 0.08));
    float nearCam = smoothstep(0.6, 2.6, distance(cameraPosition, vW)); // (no wall of light in your face)
    vec3 col = uColor * uOp * soft * along * motes * nearCam;
    #ifdef TONE_MAPPING
      col *= 0.45;
    #endif
    gl_FragColor = vec4(col, 1.0);
    ${OUT}
  }
`;
// Puddles that mirror the room (on computers at high graphics): the reflection, masked to the
// puddles' shapes, trembling a little.
const PUDDLE_SHADER = {
  name: 'Puddles',
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    tMask: { value: null },
    uTime: { value: 0 },
    uFlash: { value: 0 },
    uRipple: { value: 1 },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUvR;
    varying vec2 vUv;
    #include <common>
    #include <logdepthbuf_pars_vertex>
    void main() {
      vUv = uv;
      vUvR = textureMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      #include <logdepthbuf_vertex>
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    uniform sampler2D tMask;
    uniform float uTime;
    uniform float uFlash;
    uniform float uRipple;
    varying vec4 vUvR;
    varying vec2 vUv;
    #include <logdepthbuf_pars_fragment>
    ${NOISE}
    void main() {
      #include <logdepthbuf_fragment>
      float m = texture2D(tMask, vUv).r;
      if (m < 0.02) discard;
      vec2 wob = vec2(noise(vUv * 170.0 + uTime * 0.7), noise(vUv * 170.0 - uTime * 0.6 + 3.7)) - 0.5;
      vec4 uvr = vUvR;
      uvr.xy += wob * 0.01 * uRipple * uvr.w;
      vec3 refl = texture2DProj(tDiffuse, uvr).rgb;
      vec3 col = refl * color + vec3(0.008, 0.008, 0.011) + vec3(0.2, 0.23, 0.3) * uFlash * 0.2;
      gl_FragColor = vec4(col, smoothstep(0.02, 0.5, m) * 0.94);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
};

function crypt(K) {
  const { W, col, lowSpec } = K;
  const rand = K.rng(K.seed * 7 + 3);
  W.bounds = 8;
  W.boundsZ = 7;
  K.sky({ bg: '#040203', exact: true, fog: [5, 19], hemiSky: 0x4a3442, hemiGround: 0x120806, hemiI: lowSpec ? 0.75 : 0.4, sunI: 0.2, sunPos: [6, 30, -8], range: 12 });
  W.sun.color.set('#8090c0'); // a little cold light from somewhere above
  W.sunShadow = false; // the lamp over the table casts the shadows here
  W.envI = 0.05; // almost no soft fill: let the dark be dark
  W.exposure = lowSpec ? 1.4 : 1.12; // phones skip the reflections and shadows, so lift them a little

  // ---- materials ----
  const Mat = lowSpec ? THREE.MeshLambertMaterial : THREE.MeshStandardMaterial;
  const mat = (o, finish = {}) => new Mat(lowSpec ? o : { roughness: 0.85, metalness: 0, ...o, ...finish });
  const grit = K.rng(K.seed * 13 + 5); // (its own stream, so phones and computers lay the room out alike)
  const tiled = (cv, tile, bump = 0) => {
    const m = mat({ map: toTexture(cv, tile) });
    m.userData.tile = tile;
    // computers: the joints, cracks and grain catch the torchlight
    if (bump && !lowSpec) {
      m.bumpMap = heightTex(cv, grit);
      m.bumpScale = bump;
    }
    return m;
  };
  const flag = tiled(K.TX.tiles(['#2c2826', '#252120', '#302b29', '#201d1c'], '#0b0908', { size: 256, n: 4, seed: 61, gap: 6 }), 2.4, 1.3);
  const stone = tiled(K.TX.bricks(['#2e2a29', '#272322', '#34302e', '#221f1e'], '#100d0c', { size: 256, rows: 6, cols: 3, seed: 62 }), 2.6, 1.8);
  const pillar = tiled(K.TX.speckle('#34302d', ['#2a2624', '#3b3633', '#262220'], { count: 500, seed: 64 }), 1.5, 1.1);
  const wood = tiled(K.TX.planks(['#2b1a11', '#24150e', '#311e14'], { seed: 63, n: 5 }), 1.2, 0.9);
  const iron = mat({ color: '#232124' }, { roughness: 0.45, metalness: 0.75 });
  const bone = mat({ color: '#b9ad94' }, { roughness: 0.7 });
  const wax = mat({ color: '#d8ccb0' }, { roughness: 0.6 });
  const darkStone = col('#1c1918');

  // ---- floor and walls ----
  K.plane(0, 0, 16, 14, flag, 0.005);
  K.wallZ(-7, -8, 8, 0, H, stone, stone, [], 0.3);
  K.wallZ(7, -8, 8, 0, H, stone, stone, [], 0.3);
  K.wallX(-8, -7, 7, 0, H, stone, stone, [], 0.3);
  K.wallX(8, -7, 7, 0, H, stone, stone, [], 0.3);
  // pillars along the walls, with a plinth and a capital
  const pillars = [[-5.2, -6.6], [-1.6, -6.6], [1.6, -6.6], [5.2, -6.6], [-5.2, 6.6], [-1.6, 6.6], [1.6, 6.6], [5.2, 6.6], [-7.6, -3.4], [-7.6, 3.4], [7.6, -3.4], [7.6, 3.4]];
  for (const [x, z] of pillars) {
    K.box(x, z, 0.8, H, 0.8, pillar);
    K.box(x, z, 1.0, 0.35, 1.0, darkStone, { collide: false });
    K.box(x, z, 1.0, 0.25, 1.0, darkStone, { y: 3.3, collide: false });
  }
  // a stone ledge all round, where the wall meets the floor
  K.box(0, -6.78, 16, 0.22, 0.45, darkStone, { collide: false });
  K.box(0, 6.78, 16, 0.22, 0.45, darkStone, { collide: false });
  K.box(-7.78, 0, 0.45, 0.22, 14, darkStone, { collide: false });
  K.box(7.78, 0, 0.45, 0.22, 14, darkStone, { collide: false });

  // ---- the table: stone pedestal, iron-banded rim, carved top with glowing runes ----
  const { r, h } = TABLE;
  K.cyl(0, 0, 0.75, 0.85, 0.12, darkStone, { seg: 32, collide: false });
  K.cyl(0, 0, 0.3, 0.55, h - 0.1, pillar, { seg: 24 });
  K.cyl(0, 0, r, r - 0.04, 0.1, wood, { y: h - 0.1, seg: 48 });
  K.cyl(0, 0, r + 0.012, r + 0.012, 0.035, iron, { y: h - 0.07, seg: 48, collide: false });
  const topCv = tableTop(rand);
  const topMat = mat({ map: tex(topCv) }, { roughness: 0.5 });
  topMat.userData.tile = (r - 0.015) * 2;
  if (!lowSpec) {
    topMat.bumpMap = heightTex(topCv, grit, 0.05); // the grain, the carved grooves, the knife scratches
    topMat.bumpScale = 0.8;
  }
  K.disc(0, 0, r - 0.015, topMat, h + 0.002);
  const glowMat = new THREE.MeshBasicMaterial({ map: tex(runeGlow(rand)), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const glow = new THREE.Mesh(new THREE.CircleGeometry(r - 0.015, 48).rotateX(-Math.PI / 2), glowMat);
  glow.position.y = h + 0.005;
  glow.userData.dynamic = true;
  K.root.add(glow);
  K.surface(-0.6, -0.6, 0.6, 0.6, h);

  // ---- light: a lamp hanging over the table throws a pool of warm light; the rest is fire ----
  const lights = [];
  const flames = [];
  const flameMat = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 } }, vertexShader: FLAME_VERT, fragmentShader: FLAME_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const flameGeo = new THREE.PlaneGeometry(1, 1).translate(0, 0.38, 0); // (its wick 12% up from the bottom)
  const haloMat = new THREE.SpriteMaterial({ map: tex(glowTex()), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.5 });
  const flame = (x, y, z, s = 1, halo = true, parent = K.root) => {
    const f = new THREE.Mesh(flameGeo, flameMat);
    f.position.set(x, y, z);
    f.userData.dynamic = true; // (kept out of the merged scenery: it turns to face you)
    f.renderOrder = 3;
    parent.add(f);
    const entry = { s: f, w: 0.21 * s, h: 0.32 * s, p: rand() * 10 };
    flames.push(entry);
    if (halo) {
      const g = new THREE.Sprite(haloMat);
      g.position.set(x, y + 0.08 * s, z);
      g.scale.setScalar(0.9 * s);
      parent.add(g);
    }
    return entry;
  };
  const light = (x, y, z, color, intensity, dist) => {
    const l = new THREE.PointLight(color, intensity, dist, 2);
    l.position.set(x, y, z);
    K.root.add(l);
    lights.push({ l, base: intensity, p: rand() * 10 });
    return l;
  };

  const rod = (a, b, rad, m, parent = null) => {
    const d = new THREE.Vector3().subVectors(b, a);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, d.length(), 6), m);
    mesh.position.copy(a).addScaledVector(d, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    if (parent) parent.add(mesh);
    else K.add(mesh, { pick: false, cast: false });
    return mesh;
  };

  // The chandelier: an iron ring of candles on three chains, high over the table, with the lamp
  // that lights the table hanging in it. It all hangs from the vault and swings (a gunshot sets it
  // going, and the shadows sway with it); a candle goes out for every death at the table.
  const CH = 3.7;
  const PIVOT = 9; // where the chain is fixed to the vault
  const swing = new THREE.Group();
  swing.position.y = PIVOT;
  K.root.add(swing); // (a group, so it stays out of the merged scenery and can move)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.03, 8, 40).rotateX(Math.PI / 2), iron);
  ring.position.y = CH - PIVOT;
  swing.add(ring);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.5;
    rod(new THREE.Vector3(Math.cos(a) * 0.62, CH - PIVOT, Math.sin(a) * 0.62), new THREE.Vector3(0, CH + 1.6 - PIVOT, 0), 0.012, iron, swing);
  }
  rod(new THREE.Vector3(0, CH + 1.6 - PIVOT, 0), new THREE.Vector3(0, 0, 0), 0.02, iron, swing);
  const waxGeo = new THREE.CylinderGeometry(0.03, 0.035, 0.14, 8);
  const chandles = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const x = Math.cos(a) * 0.62;
    const z = Math.sin(a) * 0.62;
    const c = new THREE.Mesh(waxGeo, wax);
    c.position.set(x, CH + 0.09 - PIVOT, z);
    swing.add(c);
    chandles.push({ f: flame(x, CH + 0.16 - PIVOT, z, 0.45, false, swing), lit: true });
  }

  const lamp = new THREE.SpotLight('#ffb36b', 34, 10, 0.68, 0.65, 2);
  lamp.position.set(0, 4.3 - PIVOT, 0);
  lamp.target.position.set(0, 0, 0);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(lowSpec ? 512 : 1024, lowSpec ? 512 : 1024);
  lamp.shadow.bias = -0.0006;
  lamp.shadow.normalBias = 0.02;
  lamp.shadow.camera.near = 1;
  lamp.shadow.camera.far = 7;
  swing.add(lamp); // it swings with the chandelier, but keeps pointing at the table
  K.root.add(lamp.target);
  W.keyLight = lamp;
  // the muzzle flash lights the room for a blink (the table moves it to the gun and fires it)
  const flash = new THREE.PointLight('#ffb060', 0, 7, 2);
  flash.position.set(0, 1.2, 0);
  K.root.add(flash);
  W.flash = flash;
  const LAMP = 34;
  const lampL = { l: lamp, base: LAMP, p: 3, soft: true };
  lights.push(lampL);
  const setLamp = () => {
    lampL.base = LAMP * (0.6 + (0.4 * chandles.filter((c) => c.lit).length) / chandles.length);
  };

  // the lamp's light, seen in the air: a hazy cone down to the table
  const CONE_L = 3.7;
  const coneMat = new THREE.ShaderMaterial({
    uniforms: {
      uOp: { value: 0.09 }, uColor: { value: new THREE.Color('#ffb36b') }, uTime: { value: 0 }, uL: { value: CONE_L },
      uApex: { value: new THREE.Vector3(0, 4.3, 0) }, uDir: { value: new THREE.Vector3(0, -1, 0) }, uShape: { value: new THREE.Vector3(CONE_L, 0.12, 1.45) },
    },
    vertexShader: CONE_VERT,
    fragmentShader: CONE_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 1.45, CONE_L, 40, 1, true).translate(0, -CONE_L / 2, 0), coneMat);
  cone.userData.dynamic = true;
  cone.renderOrder = 2;
  cone.frustumCulled = false;
  K.root.add(cone);
  // dust turning slowly in it
  const DN = lowSpec ? 60 : 170;
  const dPos = new Float32Array(DN * 3);
  const dPh = new Float32Array(DN);
  for (let i = 0; i < DN; i++) {
    const a = rand() * TAU;
    const rr = Math.sqrt(rand()) * 1.7;
    dPos.set([Math.cos(a) * rr, 0.9 + rand() * 3.3, Math.sin(a) * rr], i * 3);
    dPh[i] = rand() * 100;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  dustGeo.setAttribute('aPh', new THREE.BufferAttribute(dPh, 1));
  const dustMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uLamp: { value: new THREE.Vector3(0, 4.3, 0) }, uAxis: { value: new THREE.Vector3(0, -1, 0) }, uScale: { value: 400 }, uI: { value: 1 } },
    vertexShader: DUST_VERT,
    fragmentShader: DUST_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  K.root.add(dust);

  // a pale light kept for the winner of a round (off until then), with its own beam
  const halo = new THREE.SpotLight('#d6dcff', 0, 9, 0.24, 0.5, 2);
  halo.position.set(0, 4.6, 0);
  K.root.add(halo);
  K.root.add(halo.target);
  const haloMat2 = coneMat.clone();
  haloMat2.uniforms.uColor.value = new THREE.Color('#c9d4ff');
  haloMat2.uniforms.uL.value = 1;
  haloMat2.uniforms.uOp.value = 0;
  haloMat2.uniforms.uShape.value.set(1, 0.06, 0.6);
  const haloCone = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.6, 1, 32, 1, true).translate(0, -0.5, 0), haloMat2);
  haloCone.userData.dynamic = true;
  haloCone.renderOrder = 2;
  haloCone.visible = false;
  K.root.add(haloCone);
  const haloWant = { on: 0, k: 0, at: new THREE.Vector3() };

  // swinging: a pendulum (angles about x and z, and how fast they change)
  const pend = { ax: 0, az: 0, vx: 0, vz: 0 };
  const W2 = 9.8 / (PIVOT - CH); // (its natural frequency, squared)
  let gutter = 0; // seconds left of the torches guttering (a ghost's doing)
  let flashNow = 0; // the lightning's brightness this frame
  let gutterDur = 1;
  let bolt = -1; // seconds since a lightning strike (-1: none)
  let boltPow = 1;
  const mistBodies = Array.from({ length: 6 }, () => new THREE.Vector4());
  const bats = [];
  const rats = [];
  const cagePend = { ax: 0, az: 0, vx: 0, vz: 0 };
  let cageMid = null;
  const _wp = new THREE.Vector3();
  const _dir = new THREE.Vector3();
  const _down = new THREE.Vector3(0, -1, 0);
  // What the table can do to the room.
  W.crypt = {
    // Push the chandelier so its bottom swings towards (dx, dz), by `power` (1: a gunshot).
    kick(dx, dz, power = 1) {
      const l = Math.hypot(dx, dz) || 1;
      pend.vz += (dx / l) * 0.075 * power;
      pend.vx -= (dz / l) * 0.075 * power;
    },
    // Put out one candle (returns where it was, for a wisp of smoke), or null if none are lit.
    snuff() {
      const lit = chandles.filter((c) => c.lit);
      if (!lit.length) return null;
      const c = lit[Math.floor(Math.random() * lit.length)];
      c.lit = false;
      c.f.s.visible = false;
      setLamp();
      return c.f.s.getWorldPosition(_wp).clone();
    },
    lit: () => chandles.filter((c) => c.lit).length,
    // every candle burning again (a new round)
    relight() {
      for (const c of chandles) {
        c.lit = true;
        c.f.s.visible = true;
      }
      setLamp();
    },
    // every candle out (the start of a round: they're lit again one by one)
    douse() {
      for (const c of chandles) {
        c.lit = false;
        c.f.s.visible = false;
      }
      setLamp();
    },
    // light the next candle; returns where it is (or null when they're all lit)
    lightOne() {
      const c = chandles.find((x) => !x.lit);
      if (!c) return null;
      c.lit = true;
      c.f.s.visible = true;
      setLamp();
      return c.f.s.getWorldPosition(_wp).clone();
    },
    // a flash of lightning through the windows (power ~1)
    lightning(power = 1) {
      bolt = 0;
      boltPow = power;
    },
    // where the bodies lie, for the mist to swirl round: [{ x, z, k }] (k 0..1)
    bodies(list) {
      for (let i = 0; i < 6; i++) {
        const b = list[i];
        mistBodies[i].set(b ? b.x : 0, b ? b.z : 0, b ? b.k : 0, 0);
      }
    },
    // a gunshot startles the bats out of the vault: returns how many took off
    bats(n = 4) {
      let flew = 0;
      for (const b of bats) {
        if (flew >= n || b.curve) continue;
        const sx = rand() < 0.5 ? -1 : 1;
        const pts = [new THREE.Vector3(sx * (3 + rand() * 3), 5.8, (rand() - 0.5) * 9)];
        const hops = 2 + Math.floor(rand() * 2);
        for (let i = 0; i < hops; i++) pts.push(new THREE.Vector3((rand() - 0.5) * 10, 2.5 + rand() * 1.8, (rand() - 0.5) * 8.5));
        pts.push(new THREE.Vector3(-sx * (2 + rand() * 4), 6.2, (rand() - 0.5) * 9));
        b.curve = new THREE.CatmullRomCurve3(pts);
        b.t = -rand() * 0.5;
        b.dur = 3.2 + rand() * 1.6;
        flew += 1;
      }
      return flew;
    },
    // a gunshot sends the rats running for the cracks in the walls: returns how many ran
    rats() {
      let n = 0;
      for (const rt of rats) {
        if (rt.mode === 'gone') continue;
        const out = Math.atan2(rt.g.position.x, rt.g.position.z);
        rt.heading = out + (rand() - 0.5) * 1.6;
        rt.mode = 'run';
        rt.t = 0.7 + rand() * 0.5;
        n += 1;
      }
      return n;
    },
    // knock the cage: it swings and its chain rattles; returns the cage's middle
    rattle(dx, dz, power = 1) {
      const l = Math.hypot(dx, dz) || 1;
      cagePend.vz += (dx / l) * 0.22 * power;
      cagePend.vx -= (dz / l) * 0.22 * power;
      return this.cagePoint();
    },
    cagePoint: () => cageMid.getWorldPosition(new THREE.Vector3()),
    // a pale light falls on the winner (null: it fades)
    spot(p) {
      haloWant.on = p ? 1 : 0;
      if (p) haloWant.at.copy(p);
    },
    // a cold gust: every flame gutters for a moment
    flicker(sec = 1.8) {
      gutter = sec;
      gutterDur = sec;
      this.kick(Math.random() - 0.5, Math.random() - 0.5, 0.6);
    },
  };

  // wall torches: an iron bracket, a wooden haft and a live flame
  const torch = (x, z, facing) => {
    const [nx, nz] = { '+z': [0, 1], '-z': [0, -1], '+x': [1, 0], '-x': [-1, 0] }[facing];
    const y = 2.35;
    K.box(x + nx * 0.06, z + nz * 0.06, nz ? 0.18 : 0.12, 0.3, nz ? 0.12 : 0.18, iron, { y: y - 0.25, collide: false });
    rod(new THREE.Vector3(x + nx * 0.1, y - 0.2, z + nz * 0.1), new THREE.Vector3(x + nx * 0.3, y + 0.12, z + nz * 0.3), 0.035, wood);
    K.cyl(x + nx * 0.3, z + nz * 0.3, 0.07, 0.05, 0.1, iron, { y: y + 0.08, seg: 10, collide: false, cast: false });
    flame(x + nx * 0.3, y + 0.16, z + nz * 0.3, 1.1);
    light(x + nx * 0.55, y + 0.35, z + nz * 0.55, '#ff7a30', 7, 8);
    return [x + nx * 0.3, y + 0.3, z + nz * 0.3];
  };
  const torches = [torch(-3.4, -6.85, '+z'), torch(3.4, -6.85, '+z'), torch(-7.85, 0, '+x'), torch(7.85, 0, '-x'), torch(0, 6.85, '-z')];

  // two barred windows high in the back wall, onto a stormy night
  const skyMat = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 }, uFlash: { value: 0 }, uKind: { value: 0 } }, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG });
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  for (const x of [-3.4, 3.4]) {
    const z = -6.84;
    const ww = 0.8;
    const wh = 1.1;
    const y0 = 3.35;
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), skyMat);
    sky.position.set(x, y0 + wh / 2, z + 0.004);
    sky.userData.dynamic = true;
    K.root.add(sky);
    K.box(x, z + 0.07, ww + 0.36, 0.12, 0.2, darkStone, { y: y0 - 0.12, collide: false, cast: false });
    K.box(x, z + 0.07, ww + 0.36, 0.16, 0.2, darkStone, { y: y0 + wh, collide: false, cast: false });
    for (const sx of [-1, 1]) K.box(x + sx * (ww / 2 + 0.09), z + 0.07, 0.18, wh, 0.2, darkStone, { y: y0, collide: false, cast: false });
    for (let i = 0; i < 4; i++) {
      const bx = x - ww / 2 + ((i + 0.5) * ww) / 4;
      rod(V(bx, y0, z + 0.09), V(bx, y0 + wh, z + 0.09), 0.014, iron);
    }
    rod(V(x - ww / 2, y0 + wh * 0.58, z + 0.09), V(x + ww / 2, y0 + wh * 0.58, z + 0.09), 0.012, iron);
  }
  // the lightning lights the room from the windows: cold, sudden, from high at the back
  const boltLight = new THREE.DirectionalLight('#a9b8ff', 0);
  boltLight.position.set(1.2, 7.5, -11);
  boltLight.target.position.set(0, 0, 1.5);
  K.root.add(boltLight);
  K.root.add(boltLight.target);

  // ---- banners ----
  const banMat = mat({ map: tex(banner()), alphaTest: 0.5, side: THREE.DoubleSide }, { roughness: 0.95 });
  const ban = (x, y, z, w, hh, rotY) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), banMat);
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    K.add(m, { pick: false, cast: false });
    // the iron rod it hangs from
    const ax = Math.cos(rotY) * (w / 2 + 0.1);
    const az = -Math.sin(rotY) * (w / 2 + 0.1);
    rod(new THREE.Vector3(x - ax, y + hh / 2 + 0.03, z - az), new THREE.Vector3(x + ax, y + hh / 2 + 0.03, z + az), 0.025, iron);
  };
  ban(0, 2.6, -6.82, 1.5, 3.0, 0);
  ban(-7.82, 2.5, -5.2, 1.0, 2.0, Math.PI / 2);
  ban(7.82, 2.5, 5.2, 1.0, 2.0, -Math.PI / 2);
  ban(-3.4, 2.5, 6.82, 1.0, 2.0, Math.PI);
  ban(3.4, 2.5, 6.82, 1.0, 2.0, Math.PI);

  // ---- the dead and their furniture ----
  const dark = col('#050303');
  const skull = (x, y, z, rot = 0, s = 1) => {
    const g = new THREE.Group();
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), bone);
    cranium.scale.set(1, 0.92, 1.12);
    cranium.position.y = 0.1;
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.1), bone);
    jaw.position.set(0, 0.025, 0.06);
    g.add(cranium, jaw);
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), dark);
      eye.position.set(sx * 0.04, 0.1, 0.1);
      g.add(eye);
    }
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 4), dark);
    nose.position.set(0, 0.06, 0.12);
    g.add(nose);
    g.position.set(x, y, z);
    g.rotation.y = rot;
    g.scale.setScalar(s);
    g.updateMatrix();
    for (const m of [...g.children]) {
      m.applyMatrix4(g.matrix);
      K.add(m, { pick: false, cast: !lowSpec });
    }
  };
  const bones = (x, z, rot) => {
    const a = new THREE.Vector3(x - Math.cos(rot) * 0.22, 0.03, z + Math.sin(rot) * 0.22);
    const b = new THREE.Vector3(x + Math.cos(rot) * 0.22, 0.03, z - Math.sin(rot) * 0.22);
    rod(a, b, 0.022, bone);
    for (const p of [a, b]) {
      const k = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), bone);
      k.position.copy(p);
      K.add(k, { pick: false, cast: false });
    }
  };
  const skullPile = (x, z, n = 5) => {
    for (let i = 0; i < n; i++) {
      const a = rand() * TAU;
      const d = i ? 0.12 + rand() * 0.22 : 0;
      skull(x + Math.cos(a) * d, i > 2 ? 0.14 : 0, z + Math.sin(a) * d, rand() * TAU, 0.9 + rand() * 0.3);
    }
    bones(x + 0.4, z + 0.1, rand() * TAU);
  };
  // a coffin: the classic six-sided outline, extruded, with an iron band
  const coffinGeo = (() => {
    const s = new THREE.Shape([new THREE.Vector2(-0.22, 0), new THREE.Vector2(0.22, 0), new THREE.Vector2(0.36, 1.45), new THREE.Vector2(0.26, 2.0), new THREE.Vector2(-0.26, 2.0), new THREE.Vector2(-0.36, 1.45)]);
    return new THREE.ExtrudeGeometry(s, { depth: 0.42, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1 });
  })();
  const coffin = (x, z, rotY, upright) => {
    const m = new THREE.Mesh(coffinGeo, wood);
    if (upright) {
      m.position.set(x, 0, z);
      m.rotation.set(-0.08, rotY, 0);
    } else {
      m.rotation.set(-Math.PI / 2, 0, rotY); // lying down: the head end points to -z
      m.position.set(x, 0.04, z);
    }
    K.add(m, { pick: false });
  };
  coffin(-6.3, -6.3, 0.35, true);
  K.collide(-6.75, 0, -6.6, -5.85, 2.1, -5.75);
  coffin(6.4, -6.25, -0.35, true);
  K.collide(5.95, 0, -6.6, 6.85, 2.1, -5.7);
  coffin(-6.4, 4.2, 0.1, false);
  K.collide(-6.85, 0, 2.1, -5.95, 0.5, 4.3);
  // a stone sarcophagus with candles on its lid
  K.box(3.6, 5.7, 2.3, 0.85, 1.0, pillar);
  K.box(3.6, 5.7, 2.45, 0.14, 1.12, darkStone, { y: 0.85, collide: false });
  for (const [cx, cz, hh] of [[2.7, 5.55, 0.22], [2.85, 5.85, 0.3], [4.5, 5.6, 0.18], [4.3, 5.9, 0.26]]) {
    K.cyl(cx, cz, 0.04, 0.045, hh, wax, { y: 0.99, seg: 8, collide: false, cast: false });
    flame(cx, 0.99 + hh + 0.01, cz, 0.42);
  }
  // candles on the floor, in clusters
  const candles = (x, z, n) => {
    for (let i = 0; i < n; i++) {
      const a = rand() * TAU;
      const d = i ? 0.1 + rand() * 0.25 : 0;
      const cx = x + Math.cos(a) * d;
      const cz = z + Math.sin(a) * d;
      const hh = 0.12 + rand() * 0.3;
      K.cyl(cx, cz, 0.045, 0.06, hh, wax, { seg: 8, collide: false, cast: false });
      flame(cx, hh + 0.01, cz, 0.42, i === 0);
    }
  };
  candles(-6.9, -2.2, 5);
  candles(6.9, 2.2, 4);
  candles(-2.6, 6.0, 4);
  candles(6.8, -4.8, 3);
  skullPile(-6.6, -4.9, 6);
  skullPile(6.7, 4.0, 5);
  skullPile(-0.9, -5.9, 4);
  skullPile(-6.7, 6.2, 4);
  for (let i = 0; i < 6; i++) bones(-5 + rand() * 10, (rand() < 0.5 ? -1 : 1) * (5.2 + rand() * 1.2), rand() * TAU);

  // a brazier by the front wall: an iron bowl of coals
  const bx = -5.0;
  const bz = 5.4;
  K.cyl(bx, bz, 0.05, 0.08, 0.75, iron, { seg: 8 });
  K.cyl(bx, bz, 0.42, 0.22, 0.28, iron, { y: 0.72, seg: 16, collide: false });
  K.disc(bx, bz, 0.38, new THREE.MeshBasicMaterial({ color: '#ff4a12', fog: false }), 0.99);
  for (let i = 0; i < 4; i++) flame(bx + Math.cos(i * 1.7) * 0.16, 0.98, bz + Math.sin(i * 1.7) * 0.16, 0.9, i === 0);
  light(bx, 1.6, bz - 0.3, '#ff5a1e', 5, 7);
  torches.push([bx, 1.2, bz]);

  // a cage hanging in a corner on a long chain, with someone who never got out (a stray bullet
  // can set it swinging)
  const cx = 6.5;
  const cz = -4.7;
  const cy = 2.3;
  const CAGE_TOP = 8;
  const cage = new THREE.Group();
  cage.position.set(cx, CAGE_TOP, cz);
  K.root.add(cage);
  const discGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.05, 12);
  for (const y of [cy, cy + 1.1]) {
    const m = new THREE.Mesh(discGeo, iron);
    m.position.y = y + 0.025 - CAGE_TOP;
    cage.add(m);
  }
  const barGeo = new THREE.CylinderGeometry(0.012, 0.012, 1.1, 5);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    const m = new THREE.Mesh(barGeo, iron);
    m.position.set(Math.cos(a) * 0.4, cy + 0.55 - CAGE_TOP, Math.sin(a) * 0.4);
    cage.add(m);
  }
  rod(new THREE.Vector3(0, cy + 1.15 - CAGE_TOP, 0), new THREE.Vector3(0, 0, 0), 0.015, iron, cage);
  const prisoner = new THREE.Group();
  prisoner.position.y = cy + 0.05 - CAGE_TOP;
  prisoner.rotation.y = -2.2;
  cage.add(prisoner);
  const cran = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), bone);
  cran.scale.set(1, 0.92, 1.12);
  cran.position.y = 0.1;
  const cjaw = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.1), bone);
  cjaw.position.set(0, 0.025, 0.06);
  prisoner.add(cran, cjaw);
  for (const sx of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), dark);
    e.position.set(sx * 0.04, 0.1, 0.1);
    prisoner.add(e);
  }
  for (const m of [...cage.children, ...prisoner.children]) m.castShadow = !lowSpec;
  cageMid = new THREE.Object3D();
  cageMid.position.y = cy + 0.55 - CAGE_TOP;
  cage.add(cageMid);
  const W2c = 9.8 / (CAGE_TOP - cy - 0.55);

  // ---- soft contact shadows on the floor, where things stand on it ----
  const aoMat = new THREE.MeshBasicMaterial({ map: aoTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const blob = (x, z, sx, sz = sx, rot = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(sx * 2, sz * 2).rotateX(-Math.PI / 2), aoMat);
    m.position.set(x, 0.008, z);
    m.rotation.y = rot;
    K.add(m, { pick: false, cast: false });
  };
  blob(0, 0, 1.75);
  blob(0, 0, 1.1);
  for (const [x, z] of pillars) blob(x, z, 0.8);
  blob(-6.3, -6.3, 0.62, 0.42, 0.35);
  blob(6.4, -6.25, 0.62, 0.42, -0.35);
  blob(-6.4, 4.2 - 1.0, 0.52, 1.25, 0.1);
  blob(3.6, 5.7, 1.5, 0.82);
  blob(bx, bz, 0.5);
  for (const [x, z] of [[-6.6, -4.9], [6.7, 4.0], [-0.9, -5.9], [-6.7, 6.2]]) blob(x, z, 0.55);

  // old blood on the floor
  const poolMat = mat({ map: tex(bloodPool(rand)), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }, { roughness: 0.18 });
  for (const [x, z, s] of [[2.6, 1.9, 1.2], [-2.9, -1.4, 0.9], [-0.8, 3.1, 0.7], [3.4, -2.6, 0.8], [-6.2, -5.4, 1.1], [5.8, 4.6, 0.9]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s).rotateX(-Math.PI / 2), poolMat);
    m.position.set(x, 0.011, z);
    m.rotation.y = rand() * TAU;
    K.add(m, { pick: false, cast: false });
  }
  // cobwebs in the upper corners
  const webMat = new THREE.MeshBasicMaterial({ map: tex(cobweb(rand)), transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0.7 });
  for (const [x, z, ry] of [[-7.85, -6.85, 0], [7.85, -6.85, -Math.PI / 2], [7.85, 6.85, Math.PI], [-7.85, 6.85, Math.PI / 2]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6).translate(0.8, -0.8, 0), webMat);
    m.position.set(x, H - 0.3, z);
    m.rotation.set(0, ry + Math.PI / 4, 0);
    K.add(m, { pick: false, cast: false });
  }

  // embers drifting up from the fires
  const N = lowSpec ? 40 : 90;
  const pos = new Float32Array(N * 3);
  const vel = new Float32Array(N * 3);
  const life = new Float32Array(N);
  const spawn = (i) => {
    const [x, y, z] = torches[Math.floor(rand() * torches.length)];
    pos.set([x + (rand() - 0.5) * 0.1, y, z + (rand() - 0.5) * 0.1], i * 3);
    vel.set([(rand() - 0.5) * 0.15, 0.25 + rand() * 0.35, (rand() - 0.5) * 0.15], i * 3);
    life[i] = 0.8 + rand() * 2.2;
  };
  for (let i = 0; i < N; i++) {
    spawn(i);
    life[i] *= rand();
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const embers = new THREE.Points(emberGeo, new THREE.PointsMaterial({ color: '#ff8a3a', size: 0.045, map: tex(glowTex('rgba(255,220,160,1)')), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  embers.frustumCulled = false;
  K.root.add(embers);

  // mist rolling over the floor, in layers (one on phones)
  const mistMats = [];
  for (let i = 0; i < (lowSpec ? 1 : 3); i++) {
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uLayer: { value: i }, uLamp: { value: 1 }, uFlash: { value: 0 }, uThick: { value: 1 }, uTint: { value: new THREE.Vector3() }, uBodies: { value: mistBodies } },
      vertexShader: MIST_VERT,
      fragmentShader: MIST_FRAG,
      transparent: true,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(16, 14).rotateX(-Math.PI / 2), m);
    mesh.position.y = 0.05 + i * 0.13;
    mesh.userData.dynamic = true;
    mesh.renderOrder = 1;
    K.root.add(mesh);
    mistMats.push(m);
  }

  // bats roosting up in the dark of the vault
  const batMat = mat({ color: '#0d0a0b' }, { roughness: 1 });
  const wingGeo = new THREE.ShapeGeometry(new THREE.Shape([
    new THREE.Vector2(0, 0.02), new THREE.Vector2(0.07, 0.06), new THREE.Vector2(0.16, 0.05), new THREE.Vector2(0.22, 0),
    new THREE.Vector2(0.17, -0.01), new THREE.Vector2(0.13, -0.035), new THREE.Vector2(0.09, -0.012), new THREE.Vector2(0.05, -0.035), new THREE.Vector2(0, -0.02),
  ])).rotateX(Math.PI / 2);
  const batBody = new THREE.SphereGeometry(1, 8, 6);
  for (let i = 0; i < (lowSpec ? 4 : 7); i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(batBody, batMat);
    body.scale.set(0.035, 0.03, 0.06);
    const head = new THREE.Mesh(batBody, batMat);
    head.scale.setScalar(0.024);
    head.position.z = 0.062;
    g.add(body, head);
    const wings = [];
    for (const sx of [-1, 1]) {
      const w = new THREE.Mesh(wingGeo, batMat);
      w.material.side = THREE.DoubleSide;
      w.scale.x = sx;
      w.position.x = sx * 0.02;
      g.add(w);
      wings.push(w);
    }
    g.visible = false;
    K.root.add(g);
    bats.push({ g, wings, curve: null, t: 0, dur: 1, ph: rand() * 10 });
  }

  // rats creeping along the walls
  const ratMat = mat({ color: '#2b2421' }, { roughness: 0.9 });
  const ratSpots = [[-6.2, -1.3], [5.9, 1.4], [-2.4, 6.2], [2.6, -6.25], [6.1, -2.4], [-5.5, 5.7], [1.8, 6.25], [-7.1, 2.0]];
  const ratEye = new THREE.MeshBasicMaterial({ color: '#ff5030' });
  for (let i = 0; i < (lowSpec ? 2 : 3); i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(batBody, ratMat);
    body.scale.set(0.045, 0.04, 0.09);
    body.position.y = 0.04;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.08, 8).rotateX(Math.PI / 2), ratMat);
    head.position.set(0, 0.045, 0.11);
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.007, 0.18, 5).rotateX(Math.PI / 2 - 0.15), ratMat);
    tail.position.set(0, 0.02, -0.17);
    g.add(body, head, tail);
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(batBody, ratMat);
      ear.scale.set(0.014, 0.016, 0.006);
      ear.position.set(sx * 0.022, 0.075, 0.085);
      const eye = new THREE.Mesh(batBody, ratEye);
      eye.scale.setScalar(0.005);
      eye.position.set(sx * 0.016, 0.058, 0.118);
      g.add(ear, eye);
    }
    const [x, z] = ratSpots[i * 2];
    g.position.set(x, 0, z);
    g.rotation.y = rand() * TAU;
    K.root.add(g);
    rats.push({ g, mode: 'idle', t: 1 + rand() * 4, heading: g.rotation.y, speed: 0, spot: i * 2 });
  }
  // a rat runs along (or away from) the wall, keeping inside the room
  const ratStep = (rt, dist) => {
    const p = rt.g.position;
    let nx = p.x + Math.sin(rt.heading) * dist;
    let nz = p.z + Math.cos(rt.heading) * dist;
    if (Math.abs(nx) > 7.55 || Math.abs(nz) > 6.55 || Math.hypot(nx, nz) < TABLE.r + 0.9) {
      rt.heading += Math.PI * (0.5 + rand() * 0.5);
      nx = p.x;
      nz = p.z;
    }
    p.x = nx;
    p.z = nz;
    rt.g.rotation.y = rt.heading;
  };

  // ---- every frame: flames flicker, lights breathe with them, embers rise, runes pulse ----
  const flick = (t, p) => 0.8 + 0.1 * Math.sin(t * 9.3 + p) + 0.06 * Math.sin(t * 23.1 + p * 2.3) + 0.05 * Math.sin(t * 3.7 + p * 0.7);
  W.tick = (dt, t) => {
    // the chandelier swings (damped), with a slow draft that never quite stops
    pend.vx += (-W2 * pend.ax - 0.32 * pend.vx) * dt;
    pend.vz += (-W2 * pend.az - 0.32 * pend.vz) * dt;
    pend.ax = Math.max(-0.16, Math.min(0.16, pend.ax + pend.vx * dt));
    pend.az = Math.max(-0.16, Math.min(0.16, pend.az + pend.vz * dt));
    swing.rotation.set(pend.ax + Math.sin(t * 0.83) * 0.004, 0, pend.az + Math.sin(t * 0.61 + 1) * 0.004);
    // a ghost's gust: flames shrink and stutter, the light dips
    let g = 1;
    if (gutter > 0) {
      gutter = Math.max(0, gutter - dt);
      const s = Math.sin(Math.PI * (1 - gutter / gutterDur));
      g = 1 - s * (0.5 + 0.35 * Math.sin(t * 37) * Math.sin(t * 13.3));
    }
    flameMat.uniforms.uTime.value = t;
    for (const f of flames) {
      const k = (0.78 + 0.22 * flick(t, f.p)) * g;
      f.s.scale.set(f.w * (0.9 + 0.1 * k), f.h * k, 1);
    }
    for (const L of lights) L.l.intensity = L.base * (L.soft ? (0.45 + 0.55 * g) * (0.94 + 0.06 * flick(t * 0.6, L.p)) : g * flick(t, L.p));
    glowMat.opacity = 0.42 + 0.16 * Math.sin(t * 1.3);
    for (let i = 0; i < N; i++) {
      life[i] -= dt;
      if (life[i] <= 0) spawn(i);
      vel[i * 3] += Math.sin(t * 2 + i) * 0.12 * dt;
      pos[i * 3] += vel[i * 3] * dt;
      pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
      pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
    }
    emberGeo.attributes.position.needsUpdate = true;

    // the lamp's cone and the dust in it follow the swinging lamp, and dim with it
    const lk = lamp.intensity / LAMP;
    lamp.getWorldPosition(_wp);
    _dir.subVectors(lamp.target.position, _wp).normalize();
    cone.position.copy(_wp);
    cone.quaternion.setFromUnitVectors(_down, _dir);
    coneMat.uniforms.uOp.value = 0.034 * Math.min(lk, 1.2); // kept faint: from a seat the cone covers half the view
    coneMat.uniforms.uTime.value = t;
    coneMat.uniforms.uApex.value.copy(_wp);
    coneMat.uniforms.uDir.value.copy(_dir);
    const du = dustMat.uniforms;
    du.uTime.value = t;
    du.uLamp.value.copy(_wp);
    du.uAxis.value.copy(_dir);
    du.uI.value = 0.35 + 0.65 * lk;
    du.uScale.value = innerHeight * Math.min(devicePixelRatio || 1, 1.5) * 0.5;

    // lightning: two quick flashes, the second brighter, then a fading glow
    let fl = 0;
    if (bolt >= 0) {
      bolt += dt;
      fl = (bolt < 0.07 ? 1 : bolt < 0.16 ? 0.12 : bolt < 0.26 ? 1.3 : 1.3 * Math.exp(-(bolt - 0.26) * 6)) * boltPow;
      if (bolt > 1.6) bolt = -1;
    }
    flashNow = fl;
    skyMat.uniforms.uTime.value = t;
    skyMat.uniforms.uFlash.value = fl;
    boltLight.intensity = fl * 4.5;
    for (const m of mistMats) {
      m.uniforms.uTime.value = t;
      m.uniforms.uLamp.value = lk;
      m.uniforms.uFlash.value = fl * 0.3;
    }

    // the cage on its chain
    cagePend.vx += (-W2c * cagePend.ax - 0.25 * cagePend.vx) * dt;
    cagePend.vz += (-W2c * cagePend.az - 0.25 * cagePend.vz) * dt;
    cagePend.ax = Math.max(-0.22, Math.min(0.22, cagePend.ax + cagePend.vx * dt));
    cagePend.az = Math.max(-0.22, Math.min(0.22, cagePend.az + cagePend.vz * dt));
    cage.rotation.set(cagePend.ax, Math.sin(t * 0.21) * 0.05, cagePend.az);

    // bats on the wing
    for (const b of bats) {
      if (!b.curve) continue;
      b.t += dt;
      if (b.t < 0) continue;
      const k = b.t / b.dur;
      if (k >= 1) {
        b.curve = null;
        b.g.visible = false;
        continue;
      }
      b.g.visible = true;
      b.curve.getPointAt(k, b.g.position);
      b.curve.getTangentAt(k, _dir);
      _wp.copy(b.g.position).add(_dir);
      b.g.lookAt(_wp);
      const a = Math.sin(b.t * 26 + b.ph) * 0.85;
      b.wings[0].rotation.z = -a;
      b.wings[1].rotation.z = a;
    }

    // rats: sniff about, scurry a little way now and then, bolt for a crack when startled
    for (const rt of rats) {
      rt.t -= dt;
      if (rt.mode === 'gone') {
        if (rt.t <= 0) {
          rt.spot = (rt.spot + 3 + Math.floor(rand() * 3)) % ratSpots.length;
          const [x, z] = ratSpots[rt.spot];
          rt.g.position.set(x, 0, z);
          rt.heading = rand() * TAU;
          rt.g.rotation.y = rt.heading;
          rt.g.visible = true;
          rt.mode = 'idle';
          rt.t = 2 + rand() * 4;
        }
      } else if (rt.mode === 'run') {
        ratStep(rt, dt * 2.6);
        rt.g.position.y = Math.abs(Math.sin(t * 30)) * 0.012;
        if (rt.t <= 0) {
          rt.mode = 'gone';
          rt.g.visible = false;
          rt.t = 22 + rand() * 30;
        }
      } else if (rt.mode === 'scurry') {
        ratStep(rt, dt * 0.9);
        if (rt.t <= 0) {
          rt.mode = 'idle';
          rt.t = 2 + rand() * 5;
        }
      } else {
        // idle: a little sniffing turn of the head and body
        rt.g.rotation.y = rt.heading + Math.sin(t * 2.3 + rt.spot) * 0.25;
        rt.g.position.y = 0;
        if (rt.t <= 0) {
          rt.mode = 'scurry';
          rt.heading += (rand() - 0.5) * 2.5;
          rt.t = 0.3 + rand() * 0.6;
        }
      }
    }

    // the winner's light: fades in over them, and away again
    haloWant.k += (haloWant.on - haloWant.k) * (1 - Math.exp(-dt * (haloWant.on ? 1.4 : 3)));
    if (haloWant.k > 0.005) {
      const at = haloWant.at;
      halo.position.set(at.x * 0.55, 4.6, at.z * 0.55);
      halo.target.position.copy(at);
      halo.intensity = 70 * haloWant.k;
      lamp.intensity *= 1 - 0.55 * haloWant.k; // (the rest of the table dims)
      haloCone.visible = true;
      haloCone.position.copy(halo.position);
      _dir.subVectors(at, halo.position);
      const len = _dir.length();
      haloCone.scale.set(1, len, 1);
      haloCone.quaternion.setFromUnitVectors(_down, _dir.normalize());
      haloMat2.uniforms.uOp.value = 0.2 * haloWant.k;
      haloMat2.uniforms.uTime.value = t;
      haloMat2.uniforms.uApex.value.copy(halo.position);
      haloMat2.uniforms.uDir.value.copy(_dir);
      haloMat2.uniforms.uShape.value.x = len;
    } else if (haloCone.visible) {
      haloCone.visible = false;
      halo.intensity = 0;
    }
  };
  // ---------------------------------------------------------------- weather, window light, puddles
  // The light from the windows: moonlight (or the storm's lightning) down through the bars in soft
  // shafts, and the windows' barred shapes on the floor where it lands.
  const sunDir = new THREE.Vector3(-1.2, -7.5, 12.5).normalize(); // the same way the lightning comes
  const barsTex = (() => {
    const cv = document.createElement('canvas');
    cv.width = 128;
    cv.height = 256;
    const g = cv.getContext('2d');
    g.filter = 'blur(3px)';
    g.fillStyle = '#ffffff';
    g.fillRect(8, 8, 112, 240);
    g.fillStyle = '#000000';
    for (let i = 1; i < 4; i++) g.fillRect(8 + (i * 112) / 4 - 4, 0, 8, 256); // the bars
    g.fillRect(0, 8 + 240 * (1 - 0.58) - 4, 128, 8); // the cross bar
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const shaftMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color('#8ea6ff') }, uOp: { value: 0 }, uTime: { value: 0 } },
    vertexShader: SHAFT_VERT,
    fragmentShader: SHAFT_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const patchMat = new THREE.MeshBasicMaterial({ map: barsTex, color: '#8ea6ff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  for (const x0 of [-3.4, 3.4]) {
    const z = -6.82;
    const win = [V(x0 - 0.4, 3.35, z), V(x0 + 0.4, 3.35, z), V(x0 + 0.4, 4.45, z), V(x0 - 0.4, 4.45, z)];
    const floor = win.map((c) => c.clone().addScaledVector(sunDir, (c.y - 0.012) / -sunDir.y));
    // the shaft: four sides from the window to the floor
    const pos = [];
    const ks = [];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      for (const [p, k] of [[win[i], 0], [win[j], 0], [floor[j], 1], [win[i], 0], [floor[j], 1], [floor[i], 1]]) {
        pos.push(p.x, p.y, p.z);
        ks.push(k);
      }
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    sg.setAttribute('aK', new THREE.Float32BufferAttribute(ks, 1));
    sg.computeVertexNormals();
    const shaft = new THREE.Mesh(sg, shaftMat);
    shaft.userData.dynamic = true;
    shaft.renderOrder = 2;
    shaft.frustumCulled = false;
    K.root.add(shaft);
    // the patch on the floor: the window's shape, bars and all
    const pg = new THREE.BufferGeometry();
    const f = floor;
    pg.setAttribute('position', new THREE.Float32BufferAttribute([f[0].x, f[0].y, f[0].z, f[1].x, f[1].y, f[1].z, f[2].x, f[2].y, f[2].z, f[3].x, f[3].y, f[3].z], 3));
    pg.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    pg.setIndex([0, 2, 1, 0, 3, 2]);
    const patch = new THREE.Mesh(pg, patchMat);
    patch.userData.dynamic = true;
    patch.renderOrder = 1;
    K.root.add(patch);
  }

  // Puddles: dark water in the low places of the floor. On computers at high graphics they mirror
  // the room (the torches, the candles, the lightning); otherwise they're just wet and glossy.
  const PW = 16;
  const PD = 14;
  const maskTex = (() => {
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 448;
    const g = cv.getContext('2d');
    g.fillStyle = '#000';
    g.fillRect(0, 0, cv.width, cv.height);
    g.fillStyle = '#fff';
    g.filter = 'blur(2px)';
    const spots = [[-3.5, -6.0, 0.75], [3.3, -6.1, 0.6], [-5.5, 2.7, 0.55], [5.0, 3.5, 0.7], [1.0, 5.1, 0.5], [-2.3, 4.2, 0.45], [4.3, -2.7, 0.5], [-3.3, -1.7, 0.6], [2.7, 2.6, 0.38], [-1.2, -3.4, 0.35]];
    const rnd = K.rng(K.seed * 31 + 7);
    for (const [x, z, r] of spots) {
      const cx = ((x + PW / 2) / PW) * cv.width;
      const cy = ((z + PD / 2) / PD) * cv.height;
      const s = (r / PW) * cv.width;
      for (let i = 0; i < 6; i++) {
        const a = rnd() * Math.PI * 2;
        const d = rnd() * s * 0.6;
        g.beginPath();
        g.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8, s * (0.45 + rnd() * 0.45), s * (0.3 + rnd() * 0.35), rnd() * Math.PI, 0, Math.PI * 2);
        g.fill();
      }
    }
    return new THREE.CanvasTexture(cv);
  })();
  const pudGeo = new THREE.PlaneGeometry(PW, PD);
  const gloss = new THREE.Mesh(pudGeo, lowSpec
    ? new THREE.MeshPhongMaterial({ color: '#040405', specular: '#707078', shininess: 160, alphaMap: maskTex, transparent: true, depthWrite: false })
    : new THREE.MeshStandardMaterial({ color: '#050507', roughness: 0.03, metalness: 0.35, alphaMap: maskTex, transparent: true, depthWrite: false }));
  gloss.rotation.x = -Math.PI / 2;
  gloss.position.y = 0.006;
  gloss.userData.dynamic = true;
  gloss.receiveShadow = !lowSpec;
  K.root.add(gloss);
  let mirror = null;
  let mirrorTurn = true; // (whether the reflection is redrawn this frame: see the shadow turns below)
  if (!lowSpec) {
    mirror = new Reflector(pudGeo, { textureWidth: 768, textureHeight: 768, clipBias: 0.003, color: 0x7c7c86, shader: PUDDLE_SHADER, multisample: 0 });
    mirror.material.transparent = true;
    mirror.material.depthWrite = false;
    mirror.material.uniforms.tMask.value = maskTex;
    mirror.rotation.x = -Math.PI / 2;
    mirror.position.y = 0.007;
    mirror.userData.dynamic = true;
    mirror.visible = false;
    // the reflection draws the whole room again: every other frame is plenty for still water
    const reflect = mirror.onBeforeRender;
    mirror.onBeforeRender = function (...args) {
      if (mirrorTurn) reflect.apply(this, args);
    };
    K.root.add(mirror);
  }
  // high graphics: mirrored puddles and the candles' shadows (see W.quality)
  let highQ = !lowSpec;
  const setQuality = () => {
    if (mirror) mirror.visible = highQ;
    gloss.visible = !mirror || !highQ;
  };
  setQuality();
  W.quality = (high) => {
    highQ = !!high && !lowSpec;
    setQuality();
  };

  // The candles on the table throw everyone's shadows up the walls, huge and flickering.
  const tableLight = new THREE.PointLight('#ff9a52', 0, 0, 1.15);
  tableLight.position.set(0, TABLE.h + 0.32, 0);
  tableLight.shadow.mapSize.set(512, 512);
  tableLight.shadow.bias = -0.004;
  tableLight.shadow.normalBias = 0.03;
  tableLight.shadow.camera.near = 0.15;
  tableLight.shadow.camera.far = 16;
  tableLight.shadow.autoUpdate = false;
  K.root.add(tableLight);
  // Shadows are the dearest part of the picture here. Phones: the lamp's is the only one, and the
  // little casters leave it. Computers: the lamp's and the table candles' shadows are redrawn on
  // alternate frames, the candles' (drawn six times over, one for each side of a cube) without the
  // little casters, and the puddles' reflection goes with the lamp's, so every frame costs about
  // the same. The flames tremble in brightness, not place, and the lamp swings slowly.
  const muted = [];
  const muteSmall = () => {
    let top = K.root;
    while (top.parent) top = top.parent; // (the whole scene: the characters and the table's things too)
    top.traverse((o) => {
      if (o.isMesh && o.castShadow && !o.layers.isEnabled(BIG_CASTERS)) {
        o.castShadow = false;
        if (!lowSpec) muted.push(o);
      }
    });
  };
  const unmute = () => {
    for (const o of muted) o.castShadow = true;
    muted.length = 0;
  };
  let shadowN = 0;
  let muteT = 0;
  let tableWant = 0;
  let tableK = 0;

  // Snow drifting in through the bars (in the snow).
  const SN = lowSpec ? 90 : 220;
  const snowPos = new Float32Array(SN * 3);
  const snowVel = new Float32Array(SN * 3);
  const snowSeed = (i, anyHeight) => {
    const x0 = i % 2 ? 3.4 : -3.4;
    snowPos[i * 3] = x0 + (Math.random() - 0.5) * 0.75;
    snowPos[i * 3 + 1] = anyHeight ? Math.random() * 4.4 : 3.4 + Math.random() * 1.0;
    snowPos[i * 3 + 2] = anyHeight ? -6.7 + Math.random() * 4 : -6.75;
    snowVel[i * 3] = (Math.random() - 0.5) * 0.06;
    snowVel[i * 3 + 1] = -(0.16 + Math.random() * 0.14);
    snowVel[i * 3 + 2] = 0.1 + Math.random() * 0.2;
  };
  for (let i = 0; i < SN; i++) snowSeed(i, true);
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const flakeTex = (() => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 32;
    const g = cv.getContext('2d');
    const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.4, 'rgba(235,242,255,0.7)');
    gr.addColorStop(1, 'rgba(220,230,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 32, 32);
    return new THREE.CanvasTexture(cv);
  })();
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ size: 0.04, map: flakeTex, color: '#dfe7f5', transparent: true, opacity: 0.85, depthWrite: false }));
  snow.frustumCulled = false;
  snow.visible = false;
  snow.userData.dynamic = true;
  K.root.add(snow);

  // what each weather does: moonlight colour and strength, mist, rain, lightning
  const WEATHER = {
    storm: { kind: 0, moon: '#8ea6ff', shaft: 0.03, patch: 0.05, thick: 1, tint: [0, 0, 0], ripple: 1.6 },
    fog: { kind: 1, moon: '#c9d2dc', shaft: 0.075, patch: 0.05, thick: 1.9, tint: [0.012, 0.013, 0.015], ripple: 0.5 },
    bloodmoon: { kind: 2, moon: '#ff6a4e', shaft: 0.055, patch: 0.09, thick: 1.1, tint: [0.02, 0.0, 0.0], ripple: 0.5 },
    snow: { kind: 3, moon: '#cfdcff', shaft: 0.06, patch: 0.09, thick: 1.15, tint: [0.008, 0.01, 0.016], ripple: 0.4 },
  };
  let wx = WEATHER.storm;
  let wxName = 'storm';
  const setWeather = (name) => {
    wxName = WEATHER[name] ? name : 'storm';
    wx = WEATHER[wxName];
    W.crypt.weatherName = wxName;
    skyMat.uniforms.uKind.value = wx.kind;
    shaftMat.uniforms.uColor.value.set(wx.moon);
    patchMat.color.set(wx.moon);
    for (const m of mistMats) {
      m.uniforms.uThick.value = wx.thick;
      m.uniforms.uTint.value.set(...wx.tint);
    }
    if (mirror) mirror.material.uniforms.uRipple.value = wx.ripple;
    snow.visible = wxName === 'snow';
  };
  setWeather('storm');
  Object.assign(W.crypt, {
    // 'storm', 'fog', 'bloodmoon' or 'snow' (lightning only comes with the storm)
    // (weatherName: which it is now, kept up to date by setWeather)
    weather: setWeather,
    // how brightly the candles on the table burn, 0..1 (their light and the shadows it throws)
    tableGlow(k) {
      tableWant = Math.max(0, Math.min(1, k));
    },
  });

  const baseTick = W.tick;
  W.tick = (dt, t) => {
    baseTick(dt, t);
    const fl = flashNow;
    shaftMat.uniforms.uTime.value = t;
    shaftMat.uniforms.uOp.value = wx.shaft + fl * 0.15;
    patchMat.opacity = Math.min(1, wx.patch + fl * 0.85);
    if (mirror) {
      mirror.material.uniforms.uTime.value = t;
      mirror.material.uniforms.uFlash.value = fl;
    }
    // the table candles' light: it trembles with the flames
    tableK += (tableWant - tableK) * Math.min(1, dt * 3);
    const flick = 0.88 + Math.sin(t * 11.3) * 0.05 + Math.sin(t * 23.7 + 1.3) * 0.04 + Math.sin(t * 4.1) * 0.03;
    tableLight.intensity = 5.5 * tableK * flick;
    const shadowOn = highQ && tableK > 0.02;
    shadowN++;
    if (lowSpec) {
      if ((muteT -= dt) <= 0) {
        muteT = 0.5; // (new seats and items come and go)
        muteSmall();
      }
    } else {
      unmute();
      const first = shadowOn && !tableLight.castShadow;
      const candles = shadowOn && (first || shadowN % 2 === 0);
      if (candles) muteSmall();
      tableLight.shadow.needsUpdate = candles;
      lamp.shadow.autoUpdate = !shadowOn; // (on its own, the lamp's shadow is redrawn every frame)
      lamp.shadow.needsUpdate = shadowOn && (!candles || first);
      mirrorTurn = shadowOn ? !candles : shadowN % 2 === 0;
    }
    tableLight.castShadow = shadowOn;
    // the snow
    if (snow.visible) {
      for (let i = 0; i < SN; i++) {
        const j = i * 3;
        snowPos[j] += (snowVel[j] + Math.sin(t * 0.9 + i) * 0.05) * dt;
        snowPos[j + 1] += snowVel[j + 1] * dt;
        snowPos[j + 2] += snowVel[j + 2] * dt;
        if (snowPos[j + 1] < 0.02) snowSeed(i, false);
      }
      snowGeo.attributes.position.needsUpdate = true;
    }
  };

  // gunsmoke hanging over the table, in two layers
  const hazeMats = [];
  for (let i = 0; i < (lowSpec ? 1 : 2); i++) {
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uHaze: { value: 0 }, uLamp: { value: 1 }, uLayer: { value: i }, uFlash: { value: 0 }, uLampPos: { value: new THREE.Vector3() } },
      vertexShader: MIST_VERT,
      fragmentShader: HAZE_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(14, 12).rotateX(-Math.PI / 2), m);
    mesh.position.y = 2.05 + i * 0.5;
    mesh.userData.dynamic = true;
    mesh.renderOrder = 2;
    K.root.add(mesh);
    hazeMats.push(m);
  }
  let haze = 0;
  let hazeClear = false;
  Object.assign(W.crypt, {
    // a shot fills the air with a little more smoke (amount ~0.2 for a live round)
    smoke(amount) {
      haze = Math.min(1, haze + amount);
      hazeClear = false;
    },
    // a new round: the air clears
    clearSmoke() {
      hazeClear = true;
    },
  });
  const tick2 = W.tick;
  W.tick = (dt, t) => {
    tick2(dt, t);
    haze = Math.max(0, haze - dt * (hazeClear ? 0.5 : 0.01));
    lamp.getWorldPosition(_wp);
    for (const m of hazeMats) {
      m.uniforms.uTime.value = t;
      m.uniforms.uHaze.value = haze;
      m.uniforms.uLamp.value = lamp.intensity / LAMP;
      m.uniforms.uFlash.value = flashNow * 0.3;
      m.uniforms.uLampPos.value.copy(_wp);
    }
  };

  // where the air shimmers with heat: just over the torch flames and the brazier
  W.heat = torches.map(([x, y, z]) => new THREE.Vector3(x, y - 0.06, z));

  // walk-around spots for the lobby (the game itself seats everyone at the table)
  const ringSpots = (n, rad, off) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU + off;
    return [Math.cos(a) * rad, Math.sin(a) * rad, 0, a];
  });
  W.lobbySpawns = ringSpots(10, 3.6, 0.3);
  W.hiderSpawns = ringSpots(12, 4.4, 0);
  W.seekerSpawns = ringSpots(6, 3.2, 0.5);
}

export const SPLAT_MAPS = { crypt };
