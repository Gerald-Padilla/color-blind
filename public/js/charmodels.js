// Black Roulette characters, modelled: lifelike proportions and faces, built in code.
// Every character is sculpted from a few smooth shapes: a head pressed into shape (jaw, chin,
// cheekbones, brow, eye sockets) with a nose, ears, lips, eyes with lids that blink, and brows; a
// torso, neck, arms with elbows and five-fingered hands, and legs folded onto the stool. Skin has
// pores and a soft sheen, cloth is woven, leather is grained, steel is scratched. Small parts are
// merged per material afterwards, so a character costs about as much to draw as a few shapes.
// The rig (characters.js) animates what this fills in: body, head, eyes, brows, mouth, arms (with
// their elbows), legs (with their knees) and everything that sways.
import * as THREE from 'three';
import { mergeGeometries } from '/vendor/three/examples/jsm/utils/BufferGeometryUtils.js';
import { BIG_CASTERS } from './splatmap.js';

let PBR = false;
export function setCharacterPBR(v) {
  PBR = !!v;
}
export const isPBR = () => PBR;

// ---------------------------------------------------------------- textures (made once, in code)
const texCache = new Map();
function canvasTex(key, w, h, draw, { repeat = null, color = false } = {}) {
  if (texCache.has(key)) return texCache.get(key);
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const g = cv.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(cv);
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  texCache.set(key, t);
  return t;
}
function rnd(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const TEX = {
  // a face's colouring, painted for the head's wrapping (the face in the middle, the crown at the
  // top): warmer cheeks, shadowed eye sockets, a paler brow catching the light, darker under the jaw
  face: (base, o) => canvasTex(`face${base}${JSON.stringify(o)}`, 512, 256, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    const spot = (x, y, r, color, a) => {
      const gr = g.createRadialGradient(x * w, y * h, 0, x * w, y * h, r * w);
      gr.addColorStop(0, `rgba(${color},${a})`);
      gr.addColorStop(1, `rgba(${color},0)`);
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    };
    // (nx, ny): a direction across the face (as for the head's shape) to a point on the picture
    const at = (nx, ny) => [0.5 + Math.atan2(nx, Math.sqrt(Math.max(0.0001, 1 - nx * nx - ny * ny))) / (Math.PI * 2), Math.acos(Math.max(-1, Math.min(1, ny))) / Math.PI];
    const dab = (nx, ny, r, color, a) => {
      const [x, y] = at(nx, ny);
      spot(x, y, r, color, a);
    };
    const blush = o.blush ?? '190,70,70';
    const bA = o.blushA ?? 0.22;
    for (const s of [-1, 1]) {
      spot(0.5 + s * 0.078, 0.58, 0.055, blush, bA);
      spot(0.5 + s * 0.062, 0.47, 0.034, o.socket ?? '70,35,45', o.socketA ?? 0.34);
      dab(s * 0.38, 0.24, 0.016, o.socket ?? '70,35,45', (o.socketA ?? 0.34) * 0.6); // the crease over the lid
      dab(s * 0.36, -0.05, 0.018, o.socket ?? '70,35,45', (o.socketA ?? 0.34) * 0.45); // under the eye
      dab(s * 0.95, -0.02, 0.035, blush, bA * 1.1); // the ears, where the light comes through
      // the fold from the nose's wing down past the corner of the mouth, light on the cheek beside it
      for (let i = 0; i < 6; i++) {
        const t = i / 5;
        dab(s * (0.17 + t * 0.15), -0.22 - t * 0.38, 0.011, '60,30,30', 0.16 + (o.lines ?? 0) * 0.14);
        dab(s * (0.27 + t * 0.15), -0.2 - t * 0.36, 0.014, '255,245,235', 0.06);
      }
      dab(s * 0.6, 0.0, 0.03, '255,248,240', 0.08); // the cheekbone catching the light
      dab(s * 0.55, -0.42, 0.035, '40,20,20', 0.1 + (o.hollow ?? 0)); // the hollow under it
      dab(s * 0.035, -0.38, 0.007, '70,35,35', 0.18); // the ridges of the philtrum
    }
    spot(0.5, 0.36, 0.08, '255,250,240', 0.1);
    spot(0.5, 0.7, 0.045, blush, bA * 0.5); // round the mouth
    dab(0, -0.22, 0.028, o.nose ?? '200,80,70', o.noseA ?? 0.2); // the end of the nose
    dab(0, -0.12, 0.012, '255,250,240', 0.12); // the bridge, catching the light
    dab(0, -0.62, 0.02, '50,25,25', 0.2); // the fold under the lower lip
    dab(0, -0.82, 0.03, '255,245,235', 0.07); // the chin
    // thin veins at the temples, liver spots, stubble: as asked
    const r = rnd(base.length * 7 + 3);
    if (o.veins) {
      g.lineCap = 'round';
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
        let [x, y] = at(s * (0.72 + r() * 0.12), 0.25 + r() * 0.3);
        g.strokeStyle = `rgba(${o.veins},0.22)`;
        g.lineWidth = 0.9;
        g.beginPath();
        g.moveTo(x * w, y * h);
        for (let k = 0; k < 5; k++) {
          x += s * (0.002 + r() * 0.004);
          y += (r() - 0.35) * 0.03;
          g.lineTo(x * w, y * h);
        }
        g.stroke();
      }
    }
    if (o.spots) {
      for (let i = 0; i < o.spots; i++) {
        const [x, y] = at((r() - 0.5) * 1.6, 0.1 + r() * 0.75);
        spot(x, y, 0.004 + r() * 0.006, '110,80,40', 0.35 + r() * 0.3);
      }
    }
    if (o.stubble) {
      for (let i = 0; i < 2600; i++) {
        const nx = (r() - 0.5) * 1.5;
        const ny = -0.35 - r() * 0.6;
        if (Math.abs(nx) < 0.15 && ny > -0.5) continue; // (not on the lips)
        const [x, y] = at(nx, ny);
        g.fillStyle = `rgba(${o.stubble},${0.1 + r() * 0.16})`;
        g.fillRect(x * w, y * h, 1, 1);
      }
    }
    const gr = g.createLinearGradient(0, h * 0.76, 0, h);
    gr.addColorStop(0, 'rgba(30,15,15,0)');
    gr.addColorStop(1, 'rgba(30,15,15,0.4)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  }, { color: true }),
  // skin: fine pores and the odd blemish
  pores: () => canvasTex('pores', 256, 256, (g, w, h) => {
    const r = rnd(7);
    g.fillStyle = '#808080';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i++) {
      const v = 95 + r() * 70;
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.beginPath();
      g.arc(r() * w, r() * h, 0.5 + r() * 1.1, 0, Math.PI * 2);
      g.fill();
    }
  }, { repeat: [5, 3] }),
  // an old or rotten face: pores, plus lines on the brow, round the eyes and down the cheeks
  // (drawn for the head's own wrapping: the face is the middle of the picture, the crown its top)
  wrinkles: (deep) => canvasTex(`wrinkles${deep}`, 512, 256, (g, w, h) => {
    const r = rnd(11 + deep * 3);
    g.fillStyle = '#808080';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {
      const v = 100 + r() * 56;
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(r() * w, r() * h, 1.4, 1.4);
    }
    g.lineCap = 'round';
    const line = (pts, width, dark) => {
      g.strokeStyle = `rgba(30,30,30,${dark})`;
      g.lineWidth = width;
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x * w, y * h) : g.moveTo(x * w, y * h)));
      g.stroke();
    };
    // forehead
    for (let i = 0; i < 3 + deep; i++) {
      const y = 0.28 + i * 0.03;
      line([[0.43, y + 0.006], [0.47, y], [0.5, y - 0.004], [0.53, y], [0.57, y + 0.006]], 1.6 + deep * 0.5, 0.55);
    }
    // round the eyes, and the bridge of the nose
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) line([[0.5 + s * 0.075, 0.45 + i * 0.012], [0.5 + s * 0.098, 0.44 + i * 0.022]], 1.2, 0.5);
      line([[0.5 + s * 0.02, 0.5], [0.5 + s * 0.055, 0.52], [0.5 + s * 0.07, 0.6]], 1.6 + deep * 0.6, 0.55); // under the eye
      line([[0.5 + s * 0.035, 0.6], [0.5 + s * 0.05, 0.66], [0.5 + s * 0.045, 0.72]], 2 + deep, 0.6); // nose to mouth
      if (deep) line([[0.5 + s * 0.07, 0.62], [0.5 + s * 0.085, 0.7]], 1.6, 0.5); // hollow cheeks
    }
    line([[0.494, 0.42], [0.494, 0.46]], 1.4, 0.5);
    line([[0.506, 0.42], [0.506, 0.46]], 1.4, 0.5);
  }),
  // cloth: a tight weave
  weave: () => canvasTex('weave', 128, 128, (g, w, h) => {
    g.fillStyle = '#7a7a7a';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) {
      for (let x = 0; x < w; x += 4) {
        const v = ((x + y) / 4) % 2 ? 150 : 95;
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.fillRect(x, y, 3, 3);
      }
    }
  }, { repeat: [9, 9] }),
  // leather: grain and creases
  leather: () => canvasTex('leather', 256, 256, (g, w, h) => {
    const r = rnd(23);
    g.fillStyle = '#808080';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      const v = 90 + r() * 80;
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.beginPath();
      g.ellipse(r() * w, r() * h, 1 + r() * 2.5, 0.8 + r() * 1.6, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = 'rgba(40,40,40,0.6)';
    for (let i = 0; i < 40; i++) {
      g.lineWidth = 0.6 + r();
      g.beginPath();
      const x = r() * w;
      const y = r() * h;
      g.moveTo(x, y);
      g.quadraticCurveTo(x + (r() - 0.5) * 40, y + (r() - 0.5) * 40, x + (r() - 0.5) * 70, y + (r() - 0.5) * 70);
      g.stroke();
    }
  }, { repeat: [3, 3] }),
  // steel: fine scratches and dents
  scratches: () => canvasTex('scratch', 256, 256, (g, w, h) => {
    const r = rnd(31);
    g.fillStyle = '#808080';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const v = r() < 0.5 ? 60 : 170;
      g.strokeStyle = `rgba(${v},${v},${v},0.7)`;
      g.lineWidth = 0.5 + r() * 0.8;
      g.beginPath();
      const x = r() * w;
      const y = r() * h;
      const a = r() * Math.PI;
      const l = 6 + r() * 40;
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
    }
    for (let i = 0; i < 40; i++) {
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 6);
      gr.addColorStop(0, 'rgba(40,40,40,0.6)');
      gr.addColorStop(1, 'rgba(128,128,128,0)');
      g.save();
      g.translate(r() * w, r() * h);
      g.fillStyle = gr;
      g.fillRect(-6, -6, 12, 12);
      g.restore();
    }
  }, { repeat: [2, 2] }),
  // bone: porous, pitted, stained
  bone: () => canvasTex('bone', 256, 256, (g, w, h) => {
    const r = rnd(41);
    g.fillStyle = '#8a8a8a';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 3800; i++) {
      const v = 80 + r() * 90;
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
    }
    for (let i = 0; i < 70; i++) {
      g.fillStyle = 'rgba(30,30,30,0.6)';
      g.beginPath();
      g.arc(r() * w, r() * h, 0.8 + r() * 1.8, 0, Math.PI * 2);
      g.fill();
    }
  }, { repeat: [2, 2] }),
  // the colour of old bone: yellowed, darker in the hollows
  boneColor: () => canvasTex('boneC', 256, 256, (g, w, h) => {
    const r = rnd(43);
    g.fillStyle = '#d8ceb4';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) {
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 10 + r() * 26);
      const c = r() < 0.5 ? '120,100,70' : '235,228,205';
      gr.addColorStop(0, `rgba(${c},0.35)`);
      gr.addColorStop(1, `rgba(${c},0)`);
      g.save();
      g.translate(r() * w, r() * h);
      g.fillStyle = gr;
      g.fillRect(-40, -40, 80, 80);
      g.restore();
    }
  }, { repeat: [2, 2], color: true }),
  // hair: strands combed back
  strands: () => canvasTex('strands', 256, 256, (g, w, h) => {
    const r = rnd(53);
    g.fillStyle = '#808080';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const v = r() < 0.5 ? 50 : 175;
      g.strokeStyle = `rgba(${v},${v},${v},0.55)`;
      g.lineWidth = 0.5 + r() * 0.9;
      const x = r() * w;
      g.beginPath();
      g.moveTo(x, 0);
      g.bezierCurveTo(x + (r() - 0.5) * 14, h * 0.33, x + (r() - 0.5) * 14, h * 0.66, x + (r() - 0.5) * 10, h);
      g.stroke();
    }
  }, { repeat: [6, 1] }),
  // rotting skin: mottled patches (colour)
  rot: (base) => canvasTex(`rot${base}`, 256, 256, (g, w, h) => {
    const r = rnd(61);
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 220; i++) {
      const c = ['72,84,48', '96,74,62', '140,150,110', '60,52,58'][Math.floor(r() * 4)];
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 6 + r() * 22);
      gr.addColorStop(0, `rgba(${c},0.45)`);
      gr.addColorStop(1, `rgba(${c},0)`);
      g.save();
      g.translate(r() * w, r() * h);
      g.fillStyle = gr;
      g.fillRect(-30, -30, 60, 60);
      g.restore();
    }
    g.strokeStyle = 'rgba(70,40,60,0.35)';
    for (let i = 0; i < 30; i++) {
      g.lineWidth = 0.6;
      g.beginPath();
      let x = r() * w;
      let y = r() * h;
      g.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        x += (r() - 0.5) * 24;
        y += (r() - 0.5) * 24;
        g.lineTo(x, y);
      }
      g.stroke();
    }
  }, { repeat: [2, 2], color: true }),
  // an eye: white, a coloured iris with darker rim and lighter flecks, a black pupil (slit for
  // the cat-eyed), wrapped so the iris looks straight ahead
  eye: (iris, sclera = '#ece6dc', slit = false) => canvasTex(`eye${iris}${sclera}${slit}`, 256, 128, (g, w, h) => {
    g.fillStyle = sclera;
    g.fillRect(0, 0, w, h);
    const r = rnd(71);
    g.strokeStyle = 'rgba(170,40,40,0.35)'; // little veins
    for (let i = 0; i < 24; i++) {
      g.lineWidth = 0.6;
      g.beginPath();
      let x = r() < 0.5 ? r() * w * 0.3 : w * 0.7 + r() * w * 0.3;
      let y = h * (0.3 + r() * 0.4);
      g.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        x += (w / 2 - x) * 0.15 + (r() - 0.5) * 6;
        y += (r() - 0.5) * 6;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    const cx = w / 2;
    const cy = h / 2;
    const R = 19;
    const gr = g.createRadialGradient(cx, cy, 2, cx, cy, R);
    const c = new THREE.Color(iris);
    const dark = c.clone().multiplyScalar(0.45);
    const light = c.clone().lerp(new THREE.Color('#ffffff'), 0.25);
    gr.addColorStop(0, `#${light.getHexString()}`);
    gr.addColorStop(0.7, `#${c.getHexString()}`);
    gr.addColorStop(1, `#${dark.getHexString()}`);
    g.fillStyle = gr;
    g.beginPath();
    g.arc(cx, cy, R, 0, Math.PI * 2);
    g.fill();
    // fibres running out from the pupil, a darker ring at the iris's edge
    const rf = rnd(19);
    for (let i = 0; i < 70; i++) {
      const a = (i / 70) * Math.PI * 2 + rf() * 0.05;
      const r0 = 7 + rf() * 3;
      const r1 = R * (0.75 + rf() * 0.22);
      g.strokeStyle = rf() < 0.5 ? `rgba(255,255,255,${0.1 + rf() * 0.14})` : `rgba(0,0,0,${0.12 + rf() * 0.16})`;
      g.lineWidth = 0.7 + rf() * 0.6;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      g.stroke();
    }
    g.strokeStyle = 'rgba(10,6,6,0.55)';
    g.lineWidth = 2.6;
    g.beginPath();
    g.arc(cx, cy, R - 1.2, 0, Math.PI * 2);
    g.stroke();
    const vg = g.createRadialGradient(cx, cy, R * 1.6, cx, cy, w * 0.32);
    vg.addColorStop(0, 'rgba(90,40,30,0)');
    vg.addColorStop(1, 'rgba(90,40,30,0.38)');
    g.fillStyle = vg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#080506';
    g.beginPath();
    if (slit) g.ellipse(cx, cy, 2.2, R * 0.85, 0, 0, Math.PI * 2);
    else g.arc(cx, cy, 7, 0, Math.PI * 2);
    g.fill();
  }, { color: true }),
  // fabric that's seen better days: worn patches and frayed holes (as transparency)
  tatter: () => canvasTex('tatter', 256, 256, (g, w, h) => {
    const r = rnd(83);
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#000000';
    // ragged hem along the bottom of the picture
    g.beginPath();
    g.moveTo(0, h);
    for (let x = 0; x <= w; x += 8) g.lineTo(x, h - 4 - r() * 26);
    g.lineTo(w, h);
    g.fill();
    for (let i = 0; i < 8; i++) {
      g.beginPath();
      g.ellipse(r() * w, h * (0.3 + r() * 0.5), 3 + r() * 8, 3 + r() * 10, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
  }),
};

// ---------------------------------------------------------------- materials
const matCache = new Map();
function cached(key, make) {
  const k = `${key}|${PBR}`;
  if (!matCache.has(k)) matCache.set(k, make());
  return matCache.get(k);
}
// plain: colour, roughness, metalness, glow (phones: Lambert)
export function plain(color, o = {}) {
  return cached(`p|${color}|${o.rough ?? ''}|${o.metal ?? ''}|${o.emissive ?? ''}|${o.ei ?? ''}|${o.side ?? ''}`, () => {
    const base = { color };
    if (o.emissive) Object.assign(base, { emissive: o.emissive, emissiveIntensity: o.ei ?? 1 });
    if (o.side) base.side = o.side;
    return PBR ? new THREE.MeshStandardMaterial({ ...base, roughness: o.rough ?? 0.6, metalness: o.metal ?? 0 }) : new THREE.MeshLambertMaterial(base);
  });
}
// skin: pores, a soft reddish sheen where light grazes it, a little shine
function skin(color, o = {}) {
  return cached(`s|${color}|${o.bump ?? ''}|${o.rough ?? ''}|${o.map ?? ''}|${o.sheen ?? ''}|${o.face ? JSON.stringify(o.face) : ''}`, () => {
    // (o.face: the head itself, with its colouring painted on; o.map: mottled, rotting skin)
    const map = o.map ? TEX.rot(o.map) : o.face ? TEX.face(color, o.face) : null;
    if (!PBR) return new THREE.MeshLambertMaterial({ color: map ? '#ffffff' : color, map });
    const bump = o.bump === 'old' ? TEX.wrinkles(0) : o.bump === 'rot' ? TEX.wrinkles(1) : TEX.pores();
    return new THREE.MeshPhysicalMaterial({
      color: map ? '#ffffff' : color,
      map,
      roughness: o.rough ?? 0.5,
      sheen: 0.45,
      sheenRoughness: 0.5,
      sheenColor: new THREE.Color(o.sheen ?? '#ff8a76'),
      bumpMap: bump,
      bumpScale: o.bump ? 2.2 : 0.9,
      specularIntensity: 0.6,
    });
  });
}
function cloth(color, o = {}) {
  return cached(`c|${color}|${o.side ?? ''}|${o.rough ?? ''}|${o.tatter ?? ''}`, () => {
    const base = { color };
    if (o.side) base.side = o.side;
    if (o.tatter) Object.assign(base, { alphaMap: TEX.tatter(), alphaTest: 0.5 });
    if (!PBR) return new THREE.MeshLambertMaterial(base);
    return new THREE.MeshPhysicalMaterial({
      ...base,
      roughness: o.rough ?? 0.88,
      sheen: 0.7,
      sheenRoughness: 0.6,
      sheenColor: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.25),
      bumpMap: TEX.weave(),
      bumpScale: 0.8,
    });
  });
}
function leather(color, o = {}) {
  return cached(`l|${color}|${o.side ?? ''}`, () => {
    const base = { color };
    if (o.side) base.side = o.side;
    if (!PBR) return new THREE.MeshLambertMaterial(base);
    return new THREE.MeshPhysicalMaterial({ ...base, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.5, bumpMap: TEX.leather(), bumpScale: 1.6 });
  });
}
function metal(color, o = {}) {
  return cached(`m|${color}|${o.rough ?? ''}`, () => {
    if (!PBR) return new THREE.MeshLambertMaterial({ color });
    return new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.38, metalness: 0.9, bumpMap: TEX.scratches(), bumpScale: 0.9 });
  });
}
function bone() {
  return cached('bone', () => {
    if (!PBR) return new THREE.MeshLambertMaterial({ color: '#d4cab0' });
    return new THREE.MeshStandardMaterial({ map: TEX.boneColor(), roughness: 0.78, bumpMap: TEX.bone(), bumpScale: 1.4 });
  });
}
function hairMat(color, o = {}) {
  return cached(`h|${color}|${o.side ?? ''}`, () => {
    const base = { color };
    if (o.side) base.side = o.side;
    if (!PBR) return new THREE.MeshLambertMaterial(base);
    return new THREE.MeshPhysicalMaterial({ ...base, roughness: 0.42, sheen: 1, sheenRoughness: 0.35, sheenColor: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.45), bumpMap: TEX.strands(), bumpScale: 1.8 });
  });
}
function eyeMat(iris, sclera, slit, glow) {
  return cached(`e|${iris}|${sclera}|${slit}|${glow ?? ''}`, () => {
    const map = TEX.eye(iris, sclera, slit);
    const base = { map };
    if (glow) Object.assign(base, { emissive: '#ffffff', emissiveMap: map, emissiveIntensity: glow });
    if (!PBR) return new THREE.MeshLambertMaterial(base);
    return new THREE.MeshPhysicalMaterial({ ...base, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05 });
  });
}
function glowMat(color, ei = 2.2) {
  return plain(color, { emissive: color, ei });
}

// ---------------------------------------------------------------- geometry
let made = null; // geometries made for the character being built (freed with it)
function own(geo) {
  made?.push(geo);
  return geo;
}
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const gauss = (a, b, w) => Math.exp(-(a * a + b * b) / (w * w));
const pos = (a) => Math.max(0, a);

// Move every vertex with fn(v) (v: a Vector3, changed in place); normals are worked out again.
function sculpt(geo, fn) {
  const p = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    fn(v);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

// A smooth shape lofted up the y axis through elliptical rings { y, w, d, x, z } (half width and
// depth, and where the ring's middle is), bottom to top; Catmull-Rom between the rings. `arc`
// (radians each side of the back) leaves it open at the front, for capes and hoods. `sq` squares
// the rings off a little (0..0.6).
function loft(rings, { radial = 24, sub = 3, arc = 0, sq = 0 } = {}) {
  const n = rings.length;
  const get = (i) => rings[Math.max(0, Math.min(n - 1, i))];
  const keys = ['y', 'w', 'd', 'x', 'z'];
  const pts = [];
  const cr = (p0, p1, p2, p3, t) => {
    const o = {};
    for (const k of keys) {
      const a = p0[k] ?? 0;
      const b = p1[k] ?? 0;
      const c = p2[k] ?? 0;
      const d = p3[k] ?? 0;
      o[k] = 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
    }
    o.w = Math.max(0, o.w);
    o.d = Math.max(0, o.d);
    return o;
  };
  for (let i = 0; i < n - 1; i++) for (let s = 0; s < sub; s++) pts.push(cr(get(i - 1), get(i), get(i + 1), get(i + 2), s / sub));
  pts.push({ x: 0, z: 0, ...rings[n - 1] });
  const R = radial;
  const position = [];
  const uv = [];
  const index = [];
  const a0 = arc ? -arc : 0;
  const a1 = arc ? arc : Math.PI * 2;
  pts.forEach((p, j) => {
    for (let k = 0; k <= R; k++) {
      const a = a0 + ((a1 - a0) * k) / R;
      let cx = Math.sin(a);
      let cz = -Math.cos(a);
      if (sq) {
        cx = Math.sign(cx) * Math.abs(cx) ** (1 - sq);
        cz = Math.sign(cz) * Math.abs(cz) ** (1 - sq);
      }
      position.push((p.x ?? 0) + cx * p.w, p.y, (p.z ?? 0) + cz * p.d);
      uv.push(k / R, j / (pts.length - 1));
    }
  });
  for (let j = 0; j < pts.length - 1; j++) {
    for (let k = 0; k < R; k++) {
      const a = j * (R + 1) + k;
      const b = a + R + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return own(geo);
}

// A limb segment hanging down from its joint: from y=0 to y=-len, radius r0 at the joint and r1
// at the far end (rounded at both ends), a little swelling `bulge` along it.
function limb(len, r0, r1, { bulge = 0.12, flat = 1, flare = 0, radial = PBR ? 13 : 9, sub = PBR ? 2 : 1 } = {}) {
  return loft([
    { y: -len - r1 * 0.55, w: 0, d: 0 },
    { y: -len - r1 * 0.45, w: r1 * 0.55, d: r1 * 0.55 * flat },
    { y: -len, w: r1 + flare, d: (r1 + flare) * flat },
    { y: -len * 0.62, w: (r0 + r1) / 2 * (1 + bulge), d: (r0 + r1) / 2 * (1 + bulge) * flat },
    { y: -len * 0.2, w: r0 * (1 + bulge * 0.6), d: r0 * (1 + bulge * 0.6) * flat },
    { y: 0, w: r0, d: r0 * flat },
    { y: r0 * 0.5, w: r0 * 0.6, d: r0 * 0.6 * flat },
    { y: r0 * 0.62, w: 0, d: 0 },
  ], { radial, sub });
}
const FINGER = { radial: 8, sub: 1 };

const G = {
  sphere: new THREE.SphereGeometry(1, 20, 14),
  lowSphere: new THREE.SphereGeometry(1, 10, 8),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 18),
  cone: new THREE.ConeGeometry(1, 1, 18),
  box: new THREE.BoxGeometry(1, 1, 1),
  capsule: new THREE.CapsuleGeometry(1, 1, 4, 10),
  torusArc: new THREE.TorusGeometry(1, 0.1, 8, 20, Math.PI),
  ring: new THREE.TorusGeometry(1, 0.12, 8, 28),
};
export const GEO = G;

// One shape: geometry, material, placed, scaled and turned.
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
const keep = (m, shadow = false) => {
  m.userData.keep = true;
  m.castShadow = shadow;
  return m;
};

// A part that hangs from a pivot and sways (capes, hoods, hair, plumes, tails, wings).
function pivot(c, parent, [x, y, z], [rx = 0, ry = 0, rz = 0] = [], amp = 0.08) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.set(rx, ry, rz);
  parent.add(g);
  c.sway.push({ o: g, base: g.rotation.clone(), amp, a: 0, v: 0, ph: Math.random() * 10 });
  return g;
}

// ---------------------------------------------------------------- the head
// The head's shape, as a function from a direction (a point on a unit sphere; +z is the face, +y
// up) to a point on the head, in metres from its middle.
// Besides its size: how much the jaw narrows, the chin, the cheeks, the brow ridge and the eye
// sockets stand out (or sink), the back of the skull, the cheekbones (`bone`), the hollows under
// them, the angle of the jaw and the folds from the nose to the mouth.
function headShape(o) {
  const H = { w: 0.074, h: 0.114, d: 0.096, jaw: 0.32, chin: 0.1, cheek: 0.05, brow: 0.05, socket: 0.07, crown: 0.07, nose: 1, bone: 0.06, hollow: 0.02, angle: 0.05, fold: 0.014, ...o };
  return (v) => {
    const { x, y, z } = v;
    let X = x;
    const Y = y;
    let Z = z;
    const low = pos(-y);
    const front = pos(z);
    // the lower face narrows into the jaw and the chin; the back of the skull is fuller
    X *= 1 - H.jaw * low * low * (0.2 + 0.8 * front);
    if (z < 0) Z *= 1 + H.crown * -z * (1 - low);
    Z -= 0.22 * low * low * pos(-z); // tucked in under the skull, towards the neck
    X *= 1 + 0.06 * pos(y) * pos(0.9 - y) * pos(-z + 0.4); // broadest above and behind the ears
    // the face is flatter than a sphere
    if (z > 0) Z *= 1 - 0.1 * pos(1 - Math.abs(x) * 1.6) * (1 - low * 0.5);
    Z += H.chin * gauss(x * 1.2, y + 0.86, 0.25) * front;
    Z += H.brow * gauss(x * 0.55, y - 0.3, 0.15) * front;
    Z -= 0.02 * gauss(x * 1.4, y - 0.17, 0.08) * front; // the dip at the top of the nose
    Z += 0.045 * gauss(x * 0.8, y + 0.5, 0.3) * front; // the mouth, over the teeth
    Z += 0.03 * gauss(x * 2, y - 0.05, 0.15) * front; // the bridge of the nose
    Z -= 0.03 * gauss(x * 0.9, (y + 0.67) * 1.6, 0.13) * front; // the fold between the lip and the chin
    Z += 0.012 * gauss(x * 0.7, y - 0.6, 0.3) * front; // the swell of the forehead
    for (const s of [-1, 1]) {
      Z -= H.socket * gauss(x - s * 0.38, y - 0.1, H.socketW ?? 0.17) * front;
      const k = H.cheek * gauss(x - s * 0.6, y + 0.1, 0.22) * pos(z + 0.3);
      X += s * k * 0.7;
      Z += k * 0.4;
      X -= s * 0.04 * gauss(x - s * 0.86, y - 0.25, 0.22); // the temples
      // cheekbones, high and out to the side, and the hollow under them
      const b = H.bone * gauss(x - s * 0.64, (y + 0.02) * 1.5, 0.2) * pos(z + 0.4);
      X += s * b * 0.6;
      Z += b * 0.45;
      const hl = H.hollow * gauss(x - s * 0.56, y + 0.42, 0.2) * pos(z + 0.2);
      X -= s * hl * 0.7;
      Z -= hl * 0.4;
      // the angle of the jaw, under the ear
      X += s * H.angle * gauss(x - s * 0.78, y + 0.6, 0.2) * (1 - front * 0.6);
      // the fold from the nose's wing past the corner of the mouth, the cheek full beside it
      for (let i = 0; i < 4; i++) {
        const t = i / 3;
        const fx = s * (0.17 + t * 0.14);
        const fy = -0.22 - t * 0.36;
        Z -= H.fold * gauss(x - fx, y - fy, 0.075) * front;
        Z += H.fold * 0.7 * gauss(x - fx - s * 0.1, y - fy, 0.09) * front;
      }
      Z += 0.012 * gauss(x - s * 0.38, (y + 0.08) * 1.6, 0.1) * front; // a soft bag under the eye
    }
    v.set(X * H.w, Y * H.h, Z * H.d);
  };
}
// The point on the head in direction (nx, ny) across the face (nx, ny: -1..1, front-facing). The
// head as built is a little coarser than its shape (a socket comes out shallower), so the point is
// moved onto the built surface: eyes, brows, nose and lips sit on it, not in it or off it.
let surf = null; // the head being built
const _rc = new THREE.Raycaster();
const _o = new THREE.Vector3();
const _back = new THREE.Vector3(0, 0, -1);
function onHead(shape, nx, ny, out = 0) {
  const v = new THREE.Vector3(nx, ny, Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)));
  const n = v.clone();
  shape(v);
  if (surf && Math.abs(nx) < 0.8) {
    _rc.set(_o.set(v.x, v.y, v.z + 0.2), _back);
    const h = _rc.intersectObject(surf, false)[0];
    if (h) v.z = h.point.z;
  }
  if (out) v.addScaledVector(n, out);
  return v;
}
function headGeo(shape, seg = PBR ? 64 : 30) {
  const geo = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7)).rotateY(-Math.PI / 2); // (the seam at the back)
  own(sculpt(geo, shape));
  surf = new THREE.Mesh(geo);
  return geo;
}
// Hair: the head's shape blown out a little where `mask` says hair grows (0..1); elsewhere it
// sinks just under the skin, so the hairline is soft.
function hairGeo(shape, mask, { puff = 0.07, seg = PBR ? 56 : 32, top = 0 } = {}) {
  const geo = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7)).rotateY(-Math.PI / 2);
  const n = new THREE.Vector3();
  const grows = [];
  sculpt(geo, (v) => {
    n.copy(v);
    const m = mask(n);
    grows.push(m);
    shape(v);
    v.multiplyScalar(0.975 + m * puff + m * top * pos(n.y));
  });
  // (only where hair grows: the rest of the shell is inside the head, never seen)
  const idx = geo.index.array;
  const kept = [];
  for (let i = 0; i < idx.length; i += 3) {
    if (grows[idx[i]] > 0.02 || grows[idx[i + 1]] > 0.02 || grows[idx[i + 2]] > 0.02) kept.push(idx[i], idx[i + 1], idx[i + 2]);
  }
  geo.setIndex(kept);
  return own(geo);
}
function noseGeo({ h = 0.026, w = 0.0105, l = 0.021, hook = 0, droop = 0, flat = 0 } = {}) {
  const geo = new THREE.SphereGeometry(1, 24, 18);
  return own(sculpt(geo, (v) => {
    const t = (1 - v.y) / 2; // 0 at the bridge, 1 at the tip
    const bulb = gauss(t - 0.8, 0, 0.16); // the rounded end
    const wide = w * (0.34 + 0.6 * t ** 1.4 + 0.22 * bulb) * (1 + flat * t);
    const fwd = l * (0.3 + 0.62 * t ** 1.3 + 0.14 * bulb) * (1 - flat * 0.4);
    let Z = v.z > 0 ? v.z * fwd : v.z * w * 0.7;
    Z += hook * Math.sin(Math.PI * Math.min(1, t * 1.25)) * pos(v.z);
    // nostrils: the underside flares out to the sides
    const X = v.x * wide * (1 + 0.35 * pos(-v.y) * pos(-v.y));
    const Y = v.y * h - droop * t ** 3 * pos(v.z);
    v.set(X, Y, Z);
  }));
}
function earGeo({ h = 0.03, w = 0.018, point = 0 } = {}) {
  const geo = new THREE.SphereGeometry(1, 22, 16);
  return own(sculpt(geo, (v) => {
    const r = Math.hypot(v.y, v.z); // 0 in the middle of the ear's face, 1 round its edge
    let Y = v.y * h;
    let Z = v.z * w * (0.84 + 0.22 * pos(v.y)); // (broader at the top than at the lobe)
    if (point) {
      Y += point * pos(v.y) ** 3;
      Z -= point * 0.6 * pos(v.y) ** 3;
    }
    let X;
    if (v.x > 0) {
      // the rim rolls outward (all but the lobe), the bowl in the middle sinks
      const rim = Math.exp(-(((r - 0.84) / 0.13) ** 2)) * (1 - smooth(-0.4, -0.72, v.y));
      const bowl = 0.8 * gauss(v.y + 0.1, v.z, 0.46);
      X = 0.0075 * (v.x * (1 - bowl) + rim * 0.75);
    } else X = v.x * 0.0068;
    X += 0.0018 * smooth(-0.55, -0.9, v.y) * Math.sign(v.x); // the lobe: soft and full
    v.set(X, Y, Z);
  }));
}
// A brow: a tapered strip of hair, thickest by the nose, arched, the tail dropping (side: which).
function browGeo(side, { len = 0.037, thick = 0.0056, arch = 0.0032 } = {}) {
  const geo = new THREE.CapsuleGeometry(1, 2, 4, 12).rotateZ(Math.PI / 2); // (x: -2..2)
  return own(sculpt(geo, (v) => {
    const t = v.x / 2;
    const k = (side * t + 1) / 2; // 0 by the nose .. 1 at the tail
    const taper = 1.15 - 0.8 * k * k;
    const lift = arch * Math.max(0, 1 - ((k - 0.6) / 0.62) ** 2) - 0.003 * k ** 3;
    v.set(t * len * 0.5 + side * 0.002, v.y * thick * 0.5 * taper + lift, v.z * 0.0013 * taper - t * t * 0.0022);
  }));
}
// Lips that follow the curve of the face: a flattened, tapered sausage across the mouth.
function lipGeo(width, r, curve, bow = 0) {
  const geo = new THREE.CapsuleGeometry(1, 1, 4, 16).rotateZ(Math.PI / 2);
  return own(sculpt(geo, (v) => {
    const x = v.x / 1.5; // -1..1 along the lip
    const taper = 0.4 + 0.6 * (1 - x * x);
    let Y = v.y * r * taper;
    // a cupid's bow: the top edge rises in two peaks either side of a dip in the middle
    if (bow) Y += bow * pos(v.y) * (Math.exp(-(((Math.abs(x) - 0.27) / 0.17) ** 2)) - 0.8 * Math.exp(-((x / 0.09) ** 2)));
    v.set(x * width * 0.5, Y, v.z * r * 0.75 * taper - curve * x * x);
  }));
}

// Everything on a face. o: shape options plus skin, lips, iris, sclera, brows, ears, nose, glow.
function face(c, shape, o) {
  const head = c.head;
  const sk = o.skin;
  // eyes: an eyeball with a wet shine, an upper lid that blinks and lifts with fear, a lower lid
  c.eyes = [];
  const eyeR = o.eyeR ?? 0.0118;
  // (wearing a photo: its own eyes, brows, nose and mouth take the place of these)
  for (const s of c.photo ? [] : [-1, 1]) {
    const at = onHead(shape, s * 0.38, 0.1);
    const g = new THREE.Group();
    g.position.set(at.x * 0.97, at.y, at.z - eyeR + (o.eyeOut ?? 0.0042));
    g.rotation.y = s * 0.06;
    head.add(g);
    // (the iris is painted half-way round the texture: turned to look ahead)
    keep(part(g, G.sphere, eyeMat(o.iris ?? '#5a4632', o.sclera ?? '#ece6dc', o.slit, o.irisGlow), [0, 0, 0], [eyeR], [0, -Math.PI / 2, 0]));
    const lidGeo = own(new THREE.SphereGeometry(eyeR * 1.09, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2));
    const upper = keep(part(g, lidGeo, sk, [0, 0, 0]));
    upper.rotation.x = o.lidOpen ?? -0.44;
    // the lash line along the lid's edge: dark, it gives the eye its shape
    keep(part(upper, own(new THREE.TorusGeometry(eyeR * 1.1, eyeR * 0.12, 4, 18, Math.PI)), plain(o.lash ?? '#160f0d', { rough: 0.8 }), [0, 0, 0], [1], [Math.PI / 2, 0, 0]));
    part(g, own(new THREE.SphereGeometry(eyeR * 1.07, 16, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)), sk, [0, 0, 0], [1], [0.42, 0, 0]);
    // the fold of skin over the lid, and the pink of the tear duct in the inner corner
    keep(part(g, own(new THREE.TorusGeometry(eyeR * 1.2, eyeR * 0.13, 5, 16, Math.PI)), sk, [0, eyeR * 0.1, -eyeR * 0.12], [1, 0.92, 0.9], [0.12, 0, 0]));
    keep(part(g, G.lowSphere, plain(o.duct ?? '#b87070', { rough: 0.3 }), [-s * eyeR * 0.93, -eyeR * 0.12, eyeR * 0.3], [eyeR * 0.2, eyeR * 0.15, eyeR * 0.2]));
    g.userData.lid = upper;
    g.userData.open = o.lidOpen ?? -0.44; // (radians the upper lid is turned back when open)
    c.eyes.push(g);
  }
  // brows
  if (o.brows !== false && !c.photo) {
    const bm = o.browMat;
    const list = [];
    for (const s of [-1, 1]) {
      const at = onHead(shape, s * 0.38, 0.33, 0.0012);
      const b = keep(part(head, browGeo(s, o.brow), bm, [at.x, at.y, at.z], [1], [0, s * 0.35, s * (o.browTilt ?? 0.1)]));
      list.push(b);
    }
    c.brows = list.map((m) => ({ m, rz: m.rotation.z, y: m.position.y }));
  }
  // nose
  if (o.nose !== false && !c.photo) {
    const at = onHead(shape, 0, -0.13);
    const no = o.nose || {};
    const np = [0, at.y + 0.002, at.z - 0.009];
    part(head, noseGeo(no), sk, np);
    // the wings either side of the end of the nose, the nostrils tucked under them
    const nh = no.h ?? 0.026;
    const nw = no.w ?? 0.0105;
    const nl = no.l ?? 0.021;
    const fl = no.flat ?? 0;
    for (const s of [-1, 1]) {
      part(head, G.sphere, sk, [s * nw * (0.62 + fl * 0.35), np[1] - nh * 0.76, np[2] + nl * 0.14], [nw * 0.36 * (1 + fl * 0.5), nw * 0.32, nw * 0.5], [0, s * 0.5, 0]);
      part(head, G.lowSphere, plain(o.nostril ?? '#2a1210', { rough: 0.9 }), [s * nw * 0.36, np[1] - nh * 0.93, np[2] + nl * 0.3], [nw * 0.2, nw * 0.09, nw * 0.3], [-0.5, 0, 0]);
    }
  }
  // ears
  if (o.ears !== false) {
    const eg = earGeo(o.ears || {});
    for (const s of [-1, 1]) {
      const at = onHead(shape, s * 0.97, -0.02);
      const m = part(head, eg, sk, [at.x + s * 0.002, at.y, -0.008], [1], [0, -0.35, s * -0.12]);
      if (s < 0) m.rotation.y = Math.PI + 0.35; // (turned round rather than mirrored, so it keeps its outside out)
    }
  }
  // lips, and the dark of the mouth behind them, with a row of teeth
  if (o.lips !== false && !c.photo) {
    const at = onHead(shape, 0, -0.47);
    const m = new THREE.Group();
    m.position.set(0, at.y, at.z - 0.002);
    head.add(m);
    const lw = o.mouthW ?? 0.046;
    const lm = o.lipMat ?? sk;
    const inner = keep(part(m, G.box, plain('#1a0608', { rough: 0.9 }), [0, -0.002, -0.004], [lw * 0.86, 0.0025, 0.008]));
    if (o.teeth !== false) keep(part(m, G.box, plain(o.teethColor ?? '#e8e0cc', { rough: 0.3 }), [0, 0.0004, -0.0036], [lw * 0.6, 0.004, 0.004]));
    keep(part(m, lipGeo(lw, o.lipR ?? 0.0048, 0.006, (o.lipR ?? 0.0048) * 0.55), lm, [0, 0.0028, 0]));
    const lower = new THREE.Group();
    lower.position.set(0, -0.0042, 0);
    m.add(lower);
    keep(part(lower, lipGeo(lw * 0.92, (o.lipR ?? 0.0048) * 1.15, 0.0055), lm, [0, 0, 0.0004]));
    if (o.fangs) for (const s of [-1, 1]) keep(part(m, G.cone, plain('#f2ecdc', { rough: 0.3 }), [s * 0.008, -0.0028, -0.0012], [0.0022, 0.009, 0.0022], [Math.PI, 0, 0]));
    m.userData.lower = lower;
    m.userData.inner = inner;
    c.mouth = { obj: m, kind: 'lips', ly: lower.position.y, iy: inner.scale.y, iy0: inner.position.y };
  }
  photoFace(c, shape);
}

// A player's photo worn as a face (c.photo, from facePhoto in characters.js): a patch of the head's
// own shape over the front of it, a hair's breadth out, with the photo laid on so its eyes land
// in the head's eye sockets and its mouth where the mouth goes (the camera guide frames it so:
// eyes at FACE_GUIDE.eyeX either side of the middle, at eyeY down; the mouth at mouthY). at: the
// head's middle; out: how far out from it; glow: lit from within (in the dark of a hood).
const FACE_GUIDE = { eyeY: 0.43, eyeX: 0.165, mouthY: 0.735 };
function photoFace(c, shape, { at = [0, 0, 0], out = 0.0012, glow = 0 } = {}) {
  if (!c.photo) return;
  const tex = new THREE.CanvasTexture(c.photo);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const base = { map: tex, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  if (glow) Object.assign(base, { emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: glow });
  const mat = PBR ? new THREE.MeshStandardMaterial({ ...base, roughness: 0.6 }) : new THREE.MeshLambertMaterial(base);
  c.photoTex = tex;
  c.photoMat = mat;
  const ku = FACE_GUIDE.eyeX / 0.38; // (the eyes sit at 0.38 either side, 0.1 up)
  const kv = (FACE_GUIDE.mouthY - FACE_GUIDE.eyeY) / 0.57; // (and the mouth at 0.47 down)
  const NX = PBR ? 34 : 20;
  const NY = PBR ? 40 : 24;
  const position = [];
  const uv = [];
  const index = [];
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let j = 0; j <= NY; j++) {
    for (let i = 0; i <= NX; i++) {
      const nx = -0.86 + (1.72 * i) / NX;
      const ny = 0.93 - (1.92 * j) / NY;
      n.set(nx, ny, Math.sqrt(Math.max(0.03, 1 - nx * nx - ny * ny))).normalize();
      v.copy(n);
      shape(v);
      v.addScaledVector(n, out);
      position.push(v.x + at[0], v.y + at[1], v.z + at[2]);
      uv.push(0.5 + nx * ku, 1 - (FACE_GUIDE.eyeY + (0.1 - ny) * kv));
    }
  }
  for (let j = 0; j < NY; j++) {
    for (let i = 0; i < NX; i++) {
      const a = j * (NX + 1) + i;
      const b = a + NX + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = own(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const m = keep(part(c.head, geo, mat));
  m.receiveShadow = true;
  m.renderOrder = 1;
}

// Glowing eyes, deep in a socket, a visor or a hood (no lids: they narrow to blink).
function emberEyes(c, parent, at, { r = 0.009, sy = 1, color = '#ff3020', ei = 2.6, gap = 0.031 } = {}) {
  c.eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group();
    e.position.set(at[0] + s * gap, at[1], at[2]);
    keep(part(e, G.lowSphere, glowMat(color, ei), [0, 0, 0], [r, r * sy, r * 0.6]));
    parent.add(e);
    c.eyes.push(e);
  }
}

// ---------------------------------------------------------------- the body
// A torso from hips (on the seat, y=0) to shoulders: half widths at the hips, waist, chest and
// shoulders, how deep it is, a belly, and how high the shoulders are.
function torsoGeo({ hip = 0.16, waist = 0.14, chest = 0.165, shoulder = 0.19, depth = 1, belly = 0, top = 0.62, pecs = 0, sq = 0.08 } = {}) {
  const D = (v) => v * 0.7 * depth;
  const geo = loft([
    { y: -0.01, w: 0, d: 0 },
    { y: 0.0, w: hip * 0.72, d: D(hip) * 0.72 },
    { y: 0.06, w: hip, d: D(hip), z: 0.012 },
    { y: 0.2, w: waist, d: D(waist) + belly, z: 0.014 + belly * 0.6 },
    { y: 0.36, w: chest, d: D(chest) * 1.06 + pecs * 0.5, z: 0.016 + pecs },
    { y: 0.46, w: shoulder, d: D(chest) * 0.98, z: 0.008 },
    { y: 0.52, w: shoulder * 0.92, d: D(chest) * 0.85, z: 0.002 },
    { y: 0.575, w: shoulder * 0.55, d: D(chest) * 0.62 },
    { y: top, w: shoulder * 0.3, d: D(chest) * 0.42 },
    { y: top + 0.008, w: 0, d: 0 },
  ], { radial: PBR ? 28 : 20, sub: PBR ? 3 : 2, sq });
  return geo;
}

// An arm: shoulder (this group, turned by the rig), upper arm, elbow, forearm, hand. o: sleeve
// and hand materials, thicknesses, a sleeve that flares, claws, bony fingers.
function arm(c, side, o) {
  const U = o.upper ?? 0.28;
  const F = o.fore ?? 0.25;
  const r = o.r ?? 0.047;
  const g = new THREE.Group();
  g.position.set(side * (o.sx ?? 0.178), o.sy ?? 0.5, o.sz ?? 0);
  c.body.add(g);
  const up = part(g, limb(U, r * 1.08, r * 0.84, { bulge: 0.08 }), o.sleeve);
  up.userData.keep = false;
  const elbow = new THREE.Group();
  elbow.position.y = -U;
  g.add(elbow);
  part(elbow, limb(F, r * 0.86, r * 0.62, { flare: o.flare ?? 0, bulge: 0.12 }), o.foreMat ?? o.sleeve);
  if (o.cuff) part(elbow, G.cyl, o.cuff, [0, -F + 0.02, 0], [r * 0.78 + (o.flare ?? 0), 0.03, r * 0.78 + (o.flare ?? 0)]);
  const wrist = new THREE.Group();
  wrist.position.y = -F - 0.008;
  elbow.add(wrist);
  hand(wrist, side, o);
  g.userData = { elbow, wrist, r: r * 1.1, len: U, fore: F };
  g.rotation.set(-1.05, 0, side * -0.12);
  return g;
}
// A hand, palm towards -z (down, when the forearm points forward), fingers a little curled.
function hand(wrist, side, o) {
  const m = o.hand;
  const s = o.handScale ?? 1;
  if (o.bony) {
    // bones: four long ones through the palm, then the finger bones
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.017 * s;
      part(wrist, G.capsule, m, [x, -0.045 * s, 0], [0.004 * s, 0.05 * s, 0.004 * s]);
      const f = new THREE.Group();
      f.position.set(x, -0.085 * s, 0);
      f.rotation.x = 0.45;
      wrist.add(f);
      part(f, G.capsule, m, [0, -0.032 * s, 0], [0.0036 * s, 0.05 * s, 0.0036 * s]);
    }
    part(wrist, G.sphere, m, [0, -0.008, 0], [0.022 * s, 0.014 * s, 0.012 * s]);
    const t = new THREE.Group();
    t.position.set(-side * 0.026 * s, -0.03 * s, -0.004);
    t.rotation.set(0.4, 0, -side * 0.6);
    wrist.add(t);
    part(t, G.capsule, m, [0, -0.025 * s, 0], [0.004 * s, 0.04 * s, 0.004 * s]);
    flatten(wrist);
    return;
  }
  const palm = loft([
    { y: -0.088, w: 0, d: 0 },
    { y: -0.085, w: 0.034, d: 0.009 },
    { y: -0.05, w: 0.039, d: 0.0135 },
    { y: -0.012, w: 0.031, d: 0.0135 },
    { y: 0.004, w: 0.024, d: 0.012 },
    { y: 0.01, w: 0, d: 0 },
  ], { radial: 16, sub: 2, sq: 0.25 });
  part(wrist, palm, m, [0, 0, 0], [s]);
  const lens = [0.064, 0.072, 0.067, 0.053];
  const long = o.claws ? 1.15 : 1;
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Group();
    f.position.set((i - 1.5) * 0.0185 * s * side, -0.084 * s, 0);
    f.rotation.set(0.42 + i * 0.06, 0, (i - 1.5) * 0.03 * side);
    wrist.add(f);
    const L = lens[i] * s * long;
    const fr = (0.0085 - i * 0.0006) * s * (o.thin ?? 1);
    part(f, limb(L * 0.5, fr, fr * 0.9, { bulge: 0.05, ...FINGER }), m);
    const tip = new THREE.Group();
    tip.position.y = -L * 0.5;
    tip.rotation.x = 0.5;
    f.add(tip);
    part(tip, limb(L * 0.45, fr * 0.9, fr * 0.75, { bulge: 0.02, ...FINGER }), m);
    if (!o.claws) part(tip, G.sphere, nailMat(m), [0, -L * 0.32, fr * 0.6], [fr * 0.6, L * 0.15, fr * 0.3]);
    if (o.claws) part(tip, G.cone, plain(o.claws, { rough: 0.35 }), [0, -L * 0.45 - 0.006, 0.002], [fr * 0.8, 0.018 * s, fr * 0.6], [Math.PI + 0.25, 0, 0]);
  }
  const t = new THREE.Group();
  t.position.set(-side * 0.03 * s, -0.022 * s, -0.008 * s);
  t.rotation.set(0.5, side * 0.3, -side * 0.75);
  wrist.add(t);
  part(t, limb(0.032 * s, 0.0115 * s, 0.0095 * s, FINGER), m);
  const tt = new THREE.Group();
  tt.position.y = -0.032 * s;
  tt.rotation.x = 0.3;
  t.add(tt);
  part(tt, limb(0.03 * s * (o.claws ? 1.15 : 1), 0.0095 * s, 0.008 * s, FINGER), m);
  if (!o.claws) part(tt, G.sphere, nailMat(m), [0, -0.021 * s, 0.0055 * s], [0.0062 * s, 0.0075 * s, 0.0028 * s]);
  flatten(wrist);
}
// Fingernails: paler and glossier than the hand.
function nailMat(m) {
  const c = m.color ? m.color.clone().lerp(new THREE.Color('#fff0ea'), 0.3) : new THREE.Color('#d8b8b0');
  return plain(`#${c.getHexString()}`, { rough: 0.22 });
}
// Bake a group's nested parts into it where they are now, so they can be merged (the fingers).
function flatten(group) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const list = [];
  group.traverse((o) => {
    if (o.isMesh && o.parent !== group) list.push(o);
  });
  for (const m of list) {
    const geo = own(m.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)));
    const nm = new THREE.Mesh(geo, m.material);
    nm.castShadow = m.castShadow;
    nm.receiveShadow = m.receiveShadow;
    group.add(nm);
  }
  for (const ch of [...group.children]) if (!ch.isMesh) group.remove(ch);
}
// A leg folded on the stool: hip (this group) points the thigh forward, the knee drops the shin
// to the floor, a boot (or a bare foot, or a robe's hem).
function leg(c, side, o) {
  const T = 0.42;
  const S = 0.52;
  const hip = new THREE.Group();
  hip.position.set(side * (o.hx ?? 0.088), 0.07, 0.02);
  hip.rotation.x = -Math.PI / 2;
  c.body.add(hip);
  const r = o.r ?? 0.068;
  part(hip, limb(T, r, r * 0.74, { bulge: 0.08 }), o.thigh);
  const knee = new THREE.Group();
  knee.position.y = -T;
  knee.rotation.x = Math.PI / 2;
  hip.add(knee);
  part(knee, limb(S, r * 0.74, r * 0.52, { bulge: 0.16, flare: o.hem ?? 0 }), o.shin ?? o.thigh);
  if (o.boot) {
    const boot = loft([
      { y: -0.035, w: 0, d: 0 },
      { y: -0.03, w: 0.042, d: 0.06, z: 0.06 },
      { y: 0.0, w: 0.046, d: 0.075, z: 0.065 },
      { y: 0.03, w: 0.044, d: 0.06, z: 0.04 },
      { y: 0.07, w: 0.04, d: 0.045, z: 0.01 },
      { y: 0.1, w: 0, d: 0 },
    ], { radial: 18, sub: 2, sq: 0.2 });
    part(knee, boot, o.boot, [0, -S - 0.005, 0]);
  }
  hip.userData = { knee };
  return hip;
}
function neck(c, o) {
  const nw = (o.nw ?? 0.056) * 1.05;
  const geo = loft([
    { y: 0.52, w: nw * 1.04, d: nw * 0.95, z: -0.005 },
    { y: 0.63, w: nw * 0.9, d: nw * 0.9, z: 0.0 },
    { y: 0.73, w: nw * 0.88, d: nw * 0.9, z: 0.008 },
  ], { radial: PBR ? 28 : 18, sub: 3 });
  sculpt(geo, (v) => {
    const t = Math.max(0, Math.min(1, (v.y - 0.52) / 0.21)); // 0 at the shoulders .. 1 under the head
    const a = Math.atan2(v.x, v.z - 0.004); // 0 at the front
    const r = Math.hypot(v.x, v.z - 0.004);
    let push = 0;
    for (const s of [-1, 1]) {
      const d = a - s * (0.32 + 1.05 * t); // a cord: by the windpipe low down, round under the ear up top
      push += 0.0042 * Math.exp(-(d * d) / 0.07) * (0.5 + 0.5 * Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.1)));
    }
    push -= 0.002 * Math.exp(-(a * a) / 0.08) * pos(0.35 - t) * 3; // the hollow at the base of the throat
    if (o.apple) push += o.apple * Math.exp(-(a * a) / 0.05) * Math.exp(-(((t - 0.58) / 0.14) ** 2));
    const k = (r + push) / Math.max(1e-6, r);
    v.x *= k;
    v.z = 0.004 + (v.z - 0.004) * k;
  });
  part(c.body, geo, o.skin);
}

// The person everyone but the skeleton is built on: torso, neck, arms, hands, legs, boots.
function person(c, o) {
  part(c.body, torsoGeo(o.torso), o.coat);
  neck(c, o);
  c.arms = [-1, 1].map((s) => arm(c, s, { sleeve: o.sleeve ?? o.coat, foreMat: o.foreMat, hand: o.hand ?? o.skin, ...o.arm }));
  c.legs = [-1, 1].map((s) => leg(c, s, { thigh: o.trousers ?? o.coat, boot: o.boot, ...o.leg }));
}

// ---------------------------------------------------------------- the eight
const BUILDS = [
  // Mortis the skeleton: a bare skull and ribcage in a rotting, tattered cowl; embers in the sockets
  (c) => {
    const bn = bone();
    const robe = cloth('#26201f', { tatter: true, side: THREE.DoubleSide });
    const robeIn = cloth('#26201f');
    const hole = plain('#070404', { rough: 1 });
    // the robe over the hips and legs, the cowl over the shoulders, open down the front
    part(c.body, loft([
      { y: 0.0, w: 0, d: 0 },
      { y: 0.01, w: 0.12, d: 0.09 },
      { y: 0.08, w: 0.155, d: 0.12, z: 0.01 },
      { y: 0.2, w: 0.12, d: 0.09 },
    ], { radial: 24 }), robeIn);
    part(c.body, loft([
      { y: 0.16, w: 0.2, d: 0.15 },
      { y: 0.35, w: 0.195, d: 0.14 },
      { y: 0.5, w: 0.2, d: 0.13 },
      { y: 0.58, w: 0.15, d: 0.11 },
      { y: 0.66, w: 0.08, d: 0.08 },
    ], { radial: 28, arc: 2.45 }), robe);
    // spine, ribs, breastbone, collarbones
    part(c.body, G.capsule, bn, [0, 0.33, -0.06], [0.014, 0.3, 0.014]);
    for (let i = 0; i < 6; i++) {
      const y = 0.46 - i * 0.045;
      const w = 0.1 + Math.sin((i / 5) * Math.PI) * 0.025;
      part(c.body, G.torusArc, bn, [0, y, -0.02], [w, w * 0.82, 0.14], [Math.PI / 2 + 0.25, 0, Math.PI]);
    }
    part(c.body, G.capsule, bn, [0, 0.38, 0.083], [0.011, 0.11, 0.006]);
    for (const s of [-1, 1]) part(c.body, G.capsule, bn, [s * 0.075, 0.52, 0.045], [0.009, 0.09, 0.009], [0, s * -0.35, Math.PI / 2]);
    part(c.body, G.capsule, bn, [0, 0.64, -0.005], [0.016, 0.1, 0.016]); // the neck's bones
    // the skull: a cranium, deep sockets, a hole for the nose, cheekbones, teeth, a jaw that drops
    const shape = headShape({ w: 0.07, h: 0.105, d: 0.095, jaw: 0.42, chin: 0.06, cheek: 0.1, brow: 0.1, socket: 0.3, socketW: 0.25, crown: 0.1, fold: 0, hollow: 0.06, bone: 0.08 });
    const skull = headGeo(shape);
    sculpt(skull, (v) => {
      // the cranium ends at the upper teeth: the lower face belongs to the jaw
      if (v.y < -0.052) {
        v.y = -0.052 + (v.y + 0.052) * 0.2;
        v.x *= 0.92;
      }
    });
    part(c.head, skull, bn, [0, 0.01, 0]);
    if (!c.photo) {
      for (const s of [-1, 1]) {
        const at = onHead(shape, s * 0.38, 0.1);
        part(c.head, G.sphere, hole, [at.x, at.y + 0.01, at.z - 0.002], [0.021, 0.019, 0.014]);
      }
      const na = onHead(shape, 0, -0.2);
      part(c.head, G.sphere, hole, [0, na.y + 0.008, na.z - 0.006], [0.009, 0.014, 0.008]);
      const ta = onHead(shape, 0, -0.42);
      for (let i = -4; i <= 4; i++) {
        const x = i * 0.0062;
        part(c.head, G.box, bn, [x, -0.047, ta.z - 0.006 - x * x * 2.5], [0.0055, 0.012, 0.005]);
      }
    }
    photoFace(c, shape, { at: [0, 0.01, 0], out: 0.0016 });
    const jaw = new THREE.Group();
    jaw.position.set(0, -0.035, -0.01);
    c.head.add(jaw);
    // (lofted open at the front, then turned round: a U of bone, chin forward, open at the back)
    const jawGeo = loft([
      { y: -0.05, w: 0.0, d: 0.0, z: -0.058 },
      { y: -0.047, w: 0.02, d: 0.03, z: -0.058 },
      { y: -0.036, w: 0.04, d: 0.058, z: -0.034 },
      { y: -0.018, w: 0.052, d: 0.07, z: -0.02 },
      { y: -0.004, w: 0.054, d: 0.07, z: -0.02 },
      { y: 0.0, w: 0.04, d: 0.05, z: -0.02 },
    ], { radial: 22, arc: 1.9, sq: 0.2 });
    jawGeo.rotateY(Math.PI);
    keep(part(jaw, jawGeo, bn), true);
    for (let i = -4; i <= 4; i++) {
      const x = i * 0.0062;
      keep(part(jaw, G.box, bn, [x, 0.002, 0.084 - x * x * 2.5], [0.0055, 0.011, 0.005]));
    }
    c.mouth = { obj: jaw, kind: 'jaw' };
    const sa = onHead(shape, 0.38, 0.1);
    if (!c.photo) emberEyes(c, c.head, [0, sa.y + 0.01, sa.z + 0.011], { r: 0.005, color: '#ff3a20', gap: sa.x });
    // the cowl over the skull
    const cowl = pivot(c, c.head, [0, 0.0, -0.01], [0, 0, 0], 0.03);
    part(cowl, loft([
      { y: -0.1, w: 0.1, d: 0.1, z: -0.01 },
      { y: -0.02, w: 0.096, d: 0.12, z: -0.005 },
      { y: 0.06, w: 0.092, d: 0.115, z: -0.01 },
      { y: 0.12, w: 0.06, d: 0.08, z: -0.03 },
      { y: 0.15, w: 0, d: 0, z: -0.04 },
    ], { radial: 28, arc: 2.3 }), robe);
    // arms: bones in ragged sleeves
    c.arms = [-1, 1].map((s) => {
      const a = arm(c, s, { sleeve: robe, foreMat: bn, hand: bn, bony: true, r: 0.05, flare: 0 });
      a.userData.elbow.children[0].scale.set(0.42, 1, 0.42); // (the forearm is just bone)
      return a;
    });
    c.legs = [-1, 1].map((s) => leg(c, s, { thigh: robeIn, r: 0.08, hem: 0.03 }));
    return 0.11;
  },
  // Vesper the vampire: a gaunt, pale aristocrat with slicked-back hair and a widow's peak, red
  // eyes and fangs, in a tailcoat and a high-collared cape lined with red silk
  (c) => {
    const sk = skin('#d8d0d4', { sheen: '#c8a0b0', rough: 0.45 });
    const faceSk = skin('#d8d0d4', { sheen: '#c8a0b0', rough: 0.45, face: { blush: '150,90,120', blushA: 0.16, socket: '80,50,85', socketA: 0.4, veins: '70,90,160', hollow: 0.08, nose: '170,110,140', noseA: 0.12 } });
    const coat = cloth('#16131a');
    const shirt = cloth('#e6e0d4');
    const silk = cloth('#6e0912', { rough: 0.45 });
    const capeM = cloth('#0f0d12', { side: THREE.DoubleSide });
    const hair = hairMat('#0c0a0d');
    person(c, {
      skin: sk, coat, apple: 0.004, torso: { hip: 0.15, waist: 0.128, chest: 0.155, shoulder: 0.182 },
      hand: sk, boot: leather('#0c0b0d'), trousers: cloth('#141117'), arm: { r: 0.043, cuff: shirt },
    });
    // shirt front, cravat with a ruby, lapels
    part(c.body, loft([{ y: 0.3, w: 0.05, d: 0.02, z: 0.1 }, { y: 0.45, w: 0.06, d: 0.02, z: 0.105 }, { y: 0.56, w: 0.04, d: 0.02, z: 0.075 }], { radial: 12 }), shirt);
    part(c.body, G.sphere, silk, [0, 0.53, 0.088], [0.024, 0.03, 0.016]);
    part(c.body, G.sphere, plain('#b0101c', { rough: 0.15, metal: 0.2, emissive: '#500008', ei: 0.6 }), [0, 0.52, 0.104], [0.009]);
    for (const s of [-1, 1]) part(c.body, G.box, coat, [s * 0.06, 0.42, 0.105], [0.05, 0.2, 0.012], [0.08, s * 0.35, s * 0.25]);
    // the cape: a stiff high collar, then a long fall down the back to the floor
    for (const s of [-1, 1]) {
      part(c.body, loft([{ y: 0, w: 0.05, d: 0.005 }, { y: 0.1, w: 0.062, d: 0.005 }, { y: 0.17, w: 0.05, d: 0.005 }], { radial: 10 }), capeM, [s * 0.058, 0.56, -0.062], [1], [-0.28, s * 0.62, s * -0.12]);
      part(c.body, loft([{ y: 0.005, w: 0.046, d: 0.0025 }, { y: 0.1, w: 0.058, d: 0.0025 }, { y: 0.16, w: 0.046, d: 0.0025 }], { radial: 10 }), silk, [s * 0.056, 0.56, -0.056], [1], [-0.28, s * 0.62, s * -0.12]);
    }
    const cape = pivot(c, c.body, [0, 0.58, -0.05], [0.05, 0, 0], 0.06);
    part(cape, loft([
      { y: -0.98, w: 0.33, d: 0.2, z: -0.05 },
      { y: -0.6, w: 0.27, d: 0.17, z: -0.02 },
      { y: -0.25, w: 0.23, d: 0.14 },
      { y: 0.0, w: 0.2, d: 0.12, z: 0.02 },
    ], { radial: 30, arc: 1.75 }), capeM);
    // the head
    const shape = headShape({ w: 0.071, h: 0.116, d: 0.095, jaw: 0.36, chin: 0.12, cheek: 0.11, brow: 0.06, socket: 0.1, bone: 0.11, hollow: 0.05, fold: 0.01, angle: 0.06 });
    part(c.head, headGeo(shape), faceSk);
    face(c, shape, {
      skin: sk, iris: '#b3101e', irisGlow: 0.35, sclera: '#e8dcd8', browMat: hair, browTilt: 0.28,
      nose: { h: 0.027, w: 0.0098, l: 0.022, hook: 0.003 }, ears: { point: 0.016, h: 0.029 },
      lipMat: skin('#9a6670', { rough: 0.35 }), fangs: true, mouthW: 0.043,
    });
    // slicked-back hair, with a widow's peak
    part(c.head, hairGeo(shape, (n) => {
      const line = 0.7 - 0.2 * Math.exp(-(n.x * n.x) / 0.02);
      return smooth(line - 0.02, line + 0.03, n.y + pos(-n.z) * 0.9 + 0.55 * n.x * n.x) * (1 - smooth(-0.45, -0.75, n.y));
    }, { puff: 0.075 }), hair);
    return 0.11;
  },
  // Morrow the plague doctor: a long waxed-leather coat, gloves, a stitched leather hood with a
  // long beaked mask, round glass goggles in brass, and a wide-brimmed hat
  (c) => {
    const lea = leather('#2a2118');
    const mask = leather('#6a4a2c');
    const brass = metal('#8a6a32', { rough: 0.32 });
    const glass = PBR ? new THREE.MeshPhysicalMaterial({ color: '#0a1414', roughness: 0.02, metalness: 0.2, clearcoat: 1 }) : plain('#0a1414');
    const glove = leather('#17120d');
    person(c, {
      skin: lea, coat: lea, torso: { hip: 0.17, waist: 0.155, chest: 0.17, shoulder: 0.19 },
      hand: glove, boot: leather('#120e0a'), arm: { r: 0.05, flare: 0.012 }, leg: { r: 0.074, hem: 0.02 },
    });
    // belt and buckle, buttons down the coat
    part(c.body, loft([{ y: 0.17, w: 0.152, d: 0.112, z: 0.014 }, { y: 0.21, w: 0.152, d: 0.112, z: 0.014 }], { radial: 28, sub: 1 }), leather('#3a2a1a'));
    part(c.body, G.box, brass, [0, 0.19, 0.128], [0.03, 0.026, 0.006]);
    for (let i = 0; i < 4; i++) part(c.body, G.sphere, brass, [0.03, 0.27 + i * 0.07, 0.118 - i * 0.004], [0.007]);
    // the hood and mask
    const shape = headShape({ w: 0.08, h: 0.12, d: 0.1, jaw: 0.2, chin: 0.02, cheek: 0.02, brow: 0.02, socket: 0.02 });
    part(c.head, headGeo(shape), mask);
    const beak = loft([
      { y: 0.0, w: 0.042, d: 0.036 },
      { y: 0.06, w: 0.034, d: 0.03 },
      { y: 0.14, w: 0.022, d: 0.02 },
      { y: 0.21, w: 0.011, d: 0.011 },
      { y: 0.25, w: 0.002, d: 0.002 },
    ], { radial: 18, sub: 3 });
    sculpt(beak, (v) => {
      const t = v.y / 0.25;
      v.z += 0.05 * t * t; // (turned below, this curves it down towards the tip)
    });
    beak.rotateX(Math.PI / 2 + 0.12);
    if (c.photo) {
      beak.dispose();
      photoFace(c, shape); // (the mask off: a face under the hat)
    } else {
      const ba = onHead(shape, 0, -0.18);
      part(c.head, beak, mask, [0, ba.y, ba.z - 0.03]);
      for (const s of [-1, 1]) {
        const at = onHead(shape, s * 0.4, 0.12, 0.004);
        part(c.head, G.ring, brass, [at.x, at.y, at.z], [0.021, 0.021, 0.03], [0, s * 0.3, 0]);
        part(c.head, G.cyl, glass, [at.x, at.y, at.z - 0.002], [0.019, 0.006, 0.019], [Math.PI / 2, 0, s * 0.3]);
      }
      const ga = onHead(shape, 0.4, 0.12);
      emberEyes(c, c.head, [0, ga.y, ga.z - 0.008], { r: 0.004, color: '#9fe8d0', ei: 1.2, gap: ga.x });
    }
    // the hat
    part(c.head, G.cyl, lea, [0, 0.088, -0.005], [0.17, 0.008, 0.16]);
    part(c.head, loft([{ y: 0.088, w: 0.088, d: 0.098 }, { y: 0.15, w: 0.085, d: 0.094 }, { y: 0.18, w: 0.08, d: 0.088 }, { y: 0.185, w: 0, d: 0 }], { radial: 26, sub: 2 }), lea, [0, 0, -0.005]);
    part(c.head, loft([{ y: 0.095, w: 0.09, d: 0.1 }, { y: 0.111, w: 0.089, d: 0.099 }], { radial: 26, sub: 1 }), leather('#3a2a1a'), [0, 0, -0.005]);
    // the hood's cape over the shoulders
    part(c.body, loft([{ y: 0.46, w: 0.2, d: 0.14 }, { y: 0.56, w: 0.17, d: 0.12 }, { y: 0.66, w: 0.1, d: 0.1 }, { y: 0.72, w: 0.08, d: 0.09 }], { radial: 28 }), lea);
    return 0.12;
  },
  // Agatha the witch: an old woman with sallow, wrinkled skin, a long hooked nose with a wart, a
  // jutting chin, long grey hair, a shawl, and a crooked pointed hat
  (c) => {
    const sk = skin('#b6b48e', { bump: 'old', sheen: '#c9b48a', rough: 0.62 });
    const faceSk = skin('#b6b48e', { bump: 'old', sheen: '#c9b48a', rough: 0.62, face: { blush: '160,100,70', blushA: 0.2, socket: '70,60,40', socketA: 0.4, spots: 26, lines: 1, hollow: 0.06, nose: '170,90,60', noseA: 0.22 } });
    const robe = cloth('#24162e');
    const shawl = cloth('#3b2a3e', { tatter: true, side: THREE.DoubleSide });
    const hatM = cloth('#141017');
    const hair = hairMat('#8a8a90', { side: THREE.DoubleSide });
    person(c, {
      skin: sk, coat: robe, torso: { hip: 0.155, waist: 0.14, chest: 0.15, shoulder: 0.168, belly: 0.01 },
      hand: sk, arm: { r: 0.042, flare: 0.03, thin: 0.85, claws: '#c8bf9a' }, leg: { r: 0.072, hem: 0.035 },
    });
    // the shawl round her shoulders, a glowing amulet
    part(c.body, loft([{ y: 0.38, w: 0.2, d: 0.14 }, { y: 0.48, w: 0.2, d: 0.13 }, { y: 0.56, w: 0.15, d: 0.11 }, { y: 0.62, w: 0.07, d: 0.07 }], { radial: 28 }), shawl);
    part(c.body, G.sphere, plain('#7fff6a', { emissive: '#3aff40', ei: 1.6 }), [0, 0.45, 0.115], [0.012]);
    part(c.body, G.ring, metal('#8a6a32'), [0, 0.45, 0.112], [0.015, 0.015, 0.03]);
    // the head
    const shape = headShape({ w: 0.068, h: 0.112, d: 0.094, jaw: 0.42, chin: 0.2, cheek: -0.02, brow: 0.07, socket: 0.13, bone: 0.05, hollow: 0.045, fold: 0.032 });
    part(c.head, headGeo(shape), faceSk);
    face(c, shape, {
      skin: sk, iris: '#a6b83c', irisGlow: 0.25, sclera: '#ddd8b8', browMat: hair, browTilt: -0.05,
      nose: { h: 0.029, w: 0.01, l: 0.032, hook: 0.008, droop: 0.008 }, ears: { h: 0.034 },
      lipMat: skin('#8a7a6a', { rough: 0.6 }), lipR: 0.0036, mouthW: 0.042, teethColor: '#b8a878',
    });
    const wa = onHead(shape, 0.12, -0.32);
    if (!c.photo) part(c.head, G.sphere, skin('#8a8460', { rough: 0.7 }), [wa.x + 0.01, wa.y + 0.004, wa.z + 0.03], [0.004]);
    // grey hair, and long strands down her back and shoulders
    part(c.head, hairGeo(shape, (n) => smooth(0.6, 0.65, n.y + pos(-n.z) * 1.2 + 0.55 * n.x * n.x) * (1 - smooth(-0.5, -0.8, n.y)), { puff: 0.06 }), hair);
    const fall = pivot(c, c.head, [0, 0.03, -0.012], [0.06, 0, 0], 0.05);
    part(fall, loft([
      { y: -0.27, w: 0.1, d: 0.07, z: -0.04 },
      { y: -0.15, w: 0.092, d: 0.08, z: -0.022 },
      { y: -0.05, w: 0.082, d: 0.092, z: -0.006 },
      { y: 0.03, w: 0.074, d: 0.094 },
      { y: 0.07, w: 0.06, d: 0.08 },
    ], { radial: 26, arc: 1.5 }), hair);
    // the hat: a wide brim and a tall, crooked crown with a buckled band
    const hat = new THREE.Group();
    hat.position.set(0, 0.085, -0.008);
    hat.rotation.set(-0.16, 0, 0.06);
    c.head.add(hat);
    part(hat, G.cyl, hatM, [0, 0, 0], [0.2, 0.006, 0.2]);
    const crown = loft([
      { y: 0.0, w: 0.088, d: 0.096 },
      { y: 0.08, w: 0.07, d: 0.074 },
      { y: 0.18, w: 0.045, d: 0.048 },
      { y: 0.26, w: 0.022, d: 0.024 },
      { y: 0.3, w: 0.006, d: 0.006 },
    ], { radial: 22, sub: 3 });
    sculpt(crown, (v) => {
      const t = Math.max(0, v.y - 0.14) / 0.16;
      v.z -= 0.09 * t * t;
      v.y -= 0.03 * t * t;
    });
    part(hat, crown, hatM);
    part(hat, loft([{ y: 0.006, w: 0.089, d: 0.097 }, { y: 0.03, w: 0.084, d: 0.09 }], { radial: 24, sub: 1 }), cloth('#4a1f5c'));
    part(hat, G.box, metal('#8a6a32'), [0, 0.018, 0.092], [0.024, 0.02, 0.004]);
    return 0.11;
  },
  // Grim the hooded one: a heavy robe and a deep hood with nothing inside it but dark and two
  // embers; long grey hands
  (c) => {
    const robe = cloth('#24132e', { side: THREE.DoubleSide });
    const robeS = cloth('#24132e');
    const trim = metal('#6e5428', { rough: 0.4 });
    const voidM = plain('#010001', { rough: 1 });
    const hands = skin('#8e8a86', { rough: 0.6, sheen: '#9a9aa0' });
    person(c, {
      skin: voidM, coat: robeS, torso: { hip: 0.18, waist: 0.17, chest: 0.18, shoulder: 0.2 },
      hand: hands, arm: { r: 0.055, flare: 0.04, thin: 0.8, claws: '#2a2626' }, leg: { r: 0.08, hem: 0.045 },
    });
    part(c.body, loft([{ y: 0.18, w: 0.172, d: 0.13, z: 0.012 }, { y: 0.21, w: 0.172, d: 0.13, z: 0.012 }], { radial: 28, sub: 1 }), cloth('#3a2a16'));
    part(c.body, G.ring, trim, [0, 0.5, 0.118], [0.022, 0.022, 0.03]);
    part(c.body, G.ring, trim, [0, 0.47, 0.12], [0.014, 0.014, 0.03]);
    // the hood: deep, falling in folds onto the shoulders; inside, nothing
    const shape = headShape({ w: 0.072, h: 0.11, d: 0.092 });
    part(c.head, G.sphere, voidM, [0, -0.005, -0.012], [0.072, 0.1, 0.075]);
    part(c.head, loft([
      { y: -0.16, w: 0.16, d: 0.13, z: -0.03 },
      { y: -0.08, w: 0.11, d: 0.125, z: 0.0 },
      { y: 0.02, w: 0.1, d: 0.13, z: 0.01 },
      { y: 0.11, w: 0.085, d: 0.11, z: -0.01 },
      { y: 0.16, w: 0.04, d: 0.06, z: -0.04 },
      { y: 0.17, w: 0, d: 0, z: -0.05 },
    ], { radial: 32, arc: 2.55 }), robe);
    const tip = pivot(c, c.head, [0, 0.13, -0.07], [-0.9, 0, 0], 0.1);
    part(tip, loft([{ y: -0.02, w: 0.03, d: 0.03 }, { y: 0.05, w: 0.018, d: 0.018 }, { y: 0.1, w: 0, d: 0 }], { radial: 12 }), robeS);
    if (c.photo) photoFace(c, headShape({ w: 0.068, h: 0.096, d: 0.082, chin: 0.05, cheek: 0, brow: 0.02, socket: 0.04, bone: 0.02, hollow: 0, angle: 0, fold: 0 }), { at: [0, -0.005, -0.012], out: 0.004, glow: 0.55 });
    else emberEyes(c, c.head, [0, 0.008, 0.066], { r: 0.0075, sy: 0.6, color: '#ffae1a', gap: 0.026 });
    void shape;
    return 0.12;
  },
  // Gristle the ghoul: grey-green, rotting skin over bone, sunken eyes, a mouth stitched shut, a
  // stitched scalp with a few tufts of hair left, a torn shirt over a starved chest
  (c) => {
    const sk = skin('#ffffff', { bump: 'rot', map: '#8e9a6e', rough: 0.7, sheen: '#a0b080' });
    const shirt = cloth('#5a4c3e', { tatter: true, side: THREE.DoubleSide });
    const thread = plain('#1a120c', { rough: 0.9 });
    const hair = hairMat('#2a261c');
    person(c, {
      skin: sk, coat: sk, apple: 0.004, torso: { hip: 0.145, waist: 0.118, chest: 0.148, shoulder: 0.172, depth: 0.9 },
      hand: sk, sleeve: shirt, foreMat: sk, trousers: cloth('#3a3228'), boot: leather('#1e1812'),
      arm: { r: 0.038, thin: 0.8, claws: '#3a3220' },
    });
    // ribs showing through the skin, a shirt hanging in rags off the shoulders
    for (let i = 0; i < 4; i++) part(c.body, G.torusArc, sk, [0, 0.42 - i * 0.04, 0.01], [0.11 - i * 0.004, 0.1, 0.06], [Math.PI / 2 + 0.3, 0, Math.PI]);
    part(c.body, loft([{ y: 0.16, w: 0.16, d: 0.12, z: 0.012 }, { y: 0.4, w: 0.165, d: 0.12, z: 0.01 }, { y: 0.52, w: 0.18, d: 0.11 }, { y: 0.58, w: 0.12, d: 0.08 }], { radial: 28, arc: 2.2 }), shirt);
    // a stitched wound across the chest
    part(c.body, G.box, thread, [0.05, 0.36, 0.12], [0.07, 0.003, 0.003], [0, 0.4, 0.3]);
    for (let i = 0; i < 5; i++) part(c.body, G.box, thread, [0.02 + i * 0.014, 0.352 + i * 0.004, 0.122 - i * 0.004], [0.002, 0.014, 0.002], [0, 0.4, 0.3]);
    // the head
    const shape = headShape({ w: 0.069, h: 0.112, d: 0.094, jaw: 0.3, chin: 0.08, cheek: -0.08, brow: 0.09, socket: 0.2, bone: 0.1, hollow: 0.07, fold: 0.016 });
    part(c.head, headGeo(shape), sk);
    face(c, shape, {
      skin: sk, iris: '#c8b030', irisGlow: 0.3, sclera: '#c8c09a', browMat: hair, brows: true, browTilt: -0.15, eyeOut: 0.002,
      nose: { h: 0.024, w: 0.011, l: 0.014, flat: 0.4 }, ears: { h: 0.028 }, lipMat: skin('#5a5a48'), teethColor: '#a89868', mouthW: 0.042,
    });
    // the mouth sewn shut
    const ma = onHead(shape, 0, -0.47);
    if (!c.photo) {
      part(c.head, G.box, thread, [0, ma.y, ma.z + 0.003], [0.038, 0.0016, 0.002]);
      for (let i = -3; i <= 3; i++) part(c.head, G.box, thread, [i * 0.0055, ma.y, ma.z + 0.0035 - i * i * 0.0004], [0.0013, 0.012, 0.0016]);
    }
    // a stitched scalp, and what's left of the hair
    part(c.head, G.box, thread, [0.02, 0.1, 0.0], [0.003, 0.003, 0.1], [-0.5, 0.25, 0]);
    for (let i = 0; i < 6; i++) part(c.head, G.box, thread, [0.02 + (i % 2 ? 0.006 : -0.006), 0.11 - i * 0.009, 0.04 - i * 0.017], [0.014, 0.0016, 0.0016], [-0.5, 0.25, 0]);
    part(c.head, hairGeo(shape, (n) => {
      const patch = Math.sin(n.x * 9 + 1) * Math.sin(n.z * 7 + 2) + Math.sin(n.y * 11);
      return smooth(0.3, 0.5, n.y + pos(-n.z) * 0.8) * smooth(0.2, 0.9, patch);
    }, { puff: 0.04 }), hair);
    return 0.11;
  },
  // Cinder the imp: small and wiry, red-skinned and bare-chested, with ridged horns curling back,
  // pointed ears, yellow cat's eyes, sharp teeth, bat wings and a spaded tail
  (c) => {
    const sk = skin('#a8301f', { sheen: '#ff6a40', rough: 0.48 });
    const faceSk = skin('#a8301f', { sheen: '#ff6a40', rough: 0.48, face: { blush: '120,20,10', blushA: 0.25, socket: '50,0,0', socketA: 0.45 } });
    const dark = skin('#5e1410', { rough: 0.55 });
    const horn = PBR ? new THREE.MeshStandardMaterial({ color: '#2a201c', roughness: 0.35, bumpMap: TEX.bone(), bumpScale: 2 }) : plain('#2a201c');
    const membrane = skin('#4a0d0a', { rough: 0.6 });
    membrane.side = THREE.DoubleSide;
    person(c, {
      skin: sk, coat: sk, apple: 0.003, torso: { hip: 0.14, waist: 0.12, chest: 0.16, shoulder: 0.185, pecs: 0.012 },
      hand: sk, trousers: cloth('#2a1414'), arm: { r: 0.045, claws: '#1a1210' }, leg: { r: 0.066 },
    });
    // muscles: chest, stomach
    for (const s of [-1, 1]) part(c.body, G.sphere, sk, [s * 0.055, 0.4, 0.09], [0.06, 0.045, 0.035]);
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) part(c.body, G.sphere, sk, [s * 0.025, 0.31 - i * 0.045, 0.098], [0.022, 0.02, 0.014]);
    part(c.body, loft([{ y: 0.0, w: 0.15, d: 0.11, z: 0.012 }, { y: 0.1, w: 0.145, d: 0.108, z: 0.012 }], { radial: 26, sub: 1 }), cloth('#2a1414'));
    // the head
    const shape = headShape({ w: 0.07, h: 0.108, d: 0.092, jaw: 0.4, chin: 0.16, cheek: 0.12, brow: 0.12, socket: 0.12, bone: 0.1, angle: 0.07, hollow: 0.03 });
    part(c.head, headGeo(shape), faceSk);
    face(c, shape, {
      skin: sk, iris: '#ffc21a', irisGlow: 1.4, sclera: '#f0d070', slit: true, browMat: dark, browTilt: -0.35,
      nose: { h: 0.022, w: 0.011, l: 0.016, flat: 0.25 }, ears: { point: 0.03, h: 0.03 },
      lipMat: dark, fangs: true, mouthW: 0.05,
    });
    // horns: ridged, curling up and back
    for (const s of [-1, 1]) {
      const h = loft(Array.from({ length: 8 }, (_, i) => ({ y: i * 0.022, w: 0.016 * (1 - i / 7.5) + 0.0015, d: 0.016 * (1 - i / 7.5) + 0.0015 })), { radial: 12, sub: 2 });
      sculpt(h, (v) => {
        const t = v.y / 0.154;
        const a = t * 1.6;
        const r = 0.05;
        const y = Math.sin(a) * r;
        const z = -(1 - Math.cos(a)) * r;
        v.set(v.x * (1 + 0.15 * Math.sin(t * 40)), y + v.y * 0.35, z + v.z);
      });
      const at = onHead(shape, s * 0.42, 0.62);
      part(c.head, h, horn, [at.x, at.y - 0.004, at.z - 0.01], [1], [0.2, 0, s * -0.45]);
    }
    // wings, folded at the back: a frame of long finger bones with membrane between
    for (const s of [-1, 1]) {
      const w = pivot(c, c.body, [s * 0.06, 0.5, -0.09], [0.25, s * 0.5, 0], 0.05);
      const shp = new THREE.Shape([
        new THREE.Vector2(0, 0), new THREE.Vector2(0.12 * s, 0.24), new THREE.Vector2(0.32 * s, 0.3), new THREE.Vector2(0.27 * s, 0.17),
        new THREE.Vector2(0.33 * s, 0.06), new THREE.Vector2(0.22 * s, 0.04), new THREE.Vector2(0.24 * s, -0.1), new THREE.Vector2(0.08 * s, -0.08),
      ]);
      const wg = own(new THREE.ShapeGeometry(shp));
      if (s < 0) wg.scale(1, 1, -1); // (keep its winding: it's two-sided anyway)
      part(w, wg, membrane, [0, 0, 0], [1], [0, s < 0 ? 0 : 0, 0]);
      for (const [x, y] of [[0.12, 0.24], [0.32, 0.3], [0.33, 0.06], [0.24, -0.1]]) {
        const L = Math.hypot(x, y);
        part(w, G.capsule, dark, [(x * s) / 2, y / 2, 0], [0.006, L * 0.9, 0.006], [0, 0, Math.atan2(-x * s, y)]);
      }
    }
    // the tail
    const tail = pivot(c, c.body, [0, 0.04, -0.1], [-1.1, 0.3, 0], 0.2);
    const tg = loft([{ y: 0, w: 0.022, d: 0.022 }, { y: 0.2, w: 0.016, d: 0.016 }, { y: 0.38, w: 0.01, d: 0.01 }, { y: 0.42, w: 0.008, d: 0.008 }], { radial: 10 });
    sculpt(tg, (v) => {
      v.z += Math.sin((v.y / 0.42) * 2.4) * 0.05;
    });
    part(tail, tg, sk);
    part(tail, G.cone, dark, [0, 0.45, 0.03], [0.03, 0.07, 0.008]);
    return 0.11;
  },
  // Sable the dark knight: blackened plate armour, a great helm with a narrow sight and breaths
  // pierced in it, red light inside, a crimson plume and tabard
  (c) => {
    const plate = metal('#34373d', { rough: 0.34 });
    const dark = metal('#1b1d22', { rough: 0.42 });
    const gold = metal('#8a6a30', { rough: 0.3 });
    const red = cloth('#6a0a12');
    const mail = PBR ? new THREE.MeshStandardMaterial({ color: '#4a4c52', roughness: 0.5, metalness: 0.85, bumpMap: TEX.weave(), bumpScale: 2.5 }) : plain('#4a4c52');
    person(c, {
      skin: mail, coat: mail, torso: { hip: 0.17, waist: 0.16, chest: 0.18, shoulder: 0.2 },
      sleeve: mail, hand: dark, boot: dark, trousers: mail, arm: { r: 0.052 }, leg: { r: 0.074 },
    });
    // breastplate with a ridge, a skirt of plates, a tabard in front
    part(c.body, loft([
      { y: 0.2, w: 0.155, d: 0.12, z: 0.018 },
      { y: 0.32, w: 0.17, d: 0.135, z: 0.022 },
      { y: 0.44, w: 0.18, d: 0.125, z: 0.012 },
      { y: 0.53, w: 0.165, d: 0.1 },
      { y: 0.58, w: 0.1, d: 0.075 },
    ], { radial: 30, sq: 0.1 }), plate);
    part(c.body, G.box, dark, [0, 0.38, 0.152], [0.012, 0.2, 0.01], [0.12, 0, 0]);
    for (let i = 0; i < 3; i++) part(c.body, loft([{ y: 0.06 + i * 0.045, w: 0.17 + i * 0.002, d: 0.125, z: 0.014 }, { y: 0.11 + i * 0.045, w: 0.162, d: 0.12, z: 0.014 }], { radial: 28, sub: 1 }), i % 2 ? dark : plate);
    part(c.body, G.box, red, [0, 0.16, 0.14], [0.12, 0.2, 0.008], [0.05, 0, 0]);
    // pauldrons, layered, edged in gold; a gorget at the throat
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) part(c.body, G.sphere, i % 2 ? dark : plate, [s * (0.2 + i * 0.008), 0.53 - i * 0.03, 0], [0.085 - i * 0.008, 0.06, 0.085], [0, 0, s * (-0.35 - i * 0.15)]);
      part(c.body, G.ring, gold, [s * 0.205, 0.53, 0], [0.083, 0.083, 0.08], [Math.PI / 2, 0, s * -0.35]);
    }
    part(c.body, loft([{ y: 0.56, w: 0.075, d: 0.07 }, { y: 0.64, w: 0.06, d: 0.06 }, { y: 0.7, w: 0.058, d: 0.058 }], { radial: 22 }), plate);
    // vambraces and couters over the arms
    for (const a of c.arms) {
      part(a.userData.elbow, limb(0.2, 0.05, 0.042), plate, [0, -0.04, 0]);
      part(a.userData.elbow, G.sphere, dark, [0, 0.0, 0.0], [0.05, 0.05, 0.055]);
      part(a, limb(0.24, 0.058, 0.05), plate, [0, -0.02, 0]);
    }
    for (const l of c.legs) {
      part(l, limb(0.38, 0.075, 0.058), plate, [0, -0.02, 0]);
      part(l.userData.knee, G.sphere, dark, [0, 0, 0.0], [0.058, 0.058, 0.06]);
      part(l.userData.knee, limb(0.4, 0.056, 0.044), plate, [0, -0.03, 0]);
    }
    // the great helm
    const helm = loft([
      { y: -0.12, w: 0.082, d: 0.092, z: 0.005 },
      { y: -0.04, w: 0.084, d: 0.1, z: 0.008 },
      { y: 0.05, w: 0.083, d: 0.098, z: 0.004 },
      { y: 0.1, w: 0.076, d: 0.09 },
      { y: 0.125, w: 0.05, d: 0.06 },
      { y: 0.13, w: 0, d: 0 },
    ], { radial: 30, sq: 0.18 });
    part(c.head, helm, plate);
    if (c.photo) {
      // (the visor up: a face where the sight was)
      photoFace(c, headShape({ w: 0.09, h: 0.118, d: 0.108, jaw: 0.06, chin: 0, cheek: 0, brow: 0, socket: 0, crown: 0, bone: 0, hollow: 0, angle: 0, fold: 0 }), { at: [0, -0.012, 0.008], out: 0.01 });
    } else {
      part(c.head, G.box, dark, [0, 0.0, 0.0], [0.004, 0.23, 0.2]); // (the ridge, front to back)
      part(c.head, G.box, plain('#050404', { rough: 1 }), [0, 0.024, 0.1], [0.13, 0.011, 0.02]); // the sight
      for (let i = 0; i < 5; i++) for (const s of [-1, 1]) part(c.head, G.cyl, plain('#050404', { rough: 1 }), [s * 0.03, -0.035 - i * 0.014, 0.1 - i * 0.002], [0.003, 0.01, 0.003], [Math.PI / 2, 0, 0]);
      part(c.head, loft([{ y: -0.005, w: 0.0855, d: 0.1015, z: 0.008 }, { y: 0.008, w: 0.0855, d: 0.1015, z: 0.008 }], { radial: 30, sub: 1, sq: 0.18 }), gold);
      emberEyes(c, c.head, [0, 0.024, 0.085], { r: 0.006, sy: 0.5, color: '#ff2a1a', gap: 0.027 });
    }
    const plume = pivot(c, c.head, [0, 0.125, -0.01], [-0.9, 0, 0], 0.15);
    part(plume, loft([{ y: 0, w: 0.012, d: 0.012 }, { y: 0.08, w: 0.035, d: 0.03 }, { y: 0.2, w: 0.03, d: 0.025 }, { y: 0.26, w: 0.008, d: 0.008 }], { radial: 14 }), red);
    return 0.12;
  },
];

// ---------------------------------------------------------------- building and merging
// Small parts that never move against each other are merged, per material, in every group.
export function bake(root) {
  const groups = [];
  root.traverse((o) => {
    if (!o.isMesh) groups.push(o);
  });
  for (const g of groups) {
    const byMat = new Map();
    for (const ch of g.children) {
      if (!ch.isMesh || ch.userData.keep || ch.children.length) continue;
      if (!byMat.has(ch.material)) byMat.set(ch.material, []);
      byMat.get(ch.material).push(ch);
    }
    for (const [m, list] of byMat) {
      if (list.length < 2) continue;
      const geos = list.map((ch) => {
        ch.updateMatrix();
        const geo = ch.geometry.clone().applyMatrix4(ch.matrix);
        for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') geo.deleteAttribute(k);
        if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
        if (!geo.attributes.normal) geo.computeVertexNormals();
        if (!geo.index) geo.setIndex([...Array(geo.attributes.position.count).keys()]);
        return geo;
      });
      const merged = mergeGeometries(geos, false);
      geos.forEach((x) => x.dispose());
      if (!merged) continue;
      for (const ch of list) g.remove(ch);
      const mesh = new THREE.Mesh(merged, m);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      g.add(mesh);
      own(merged);
    }
  }
}

// Fill in character c (its body and head groups made already): returns the geometries it owns.
export function buildCharacter(c, index) {
  made = [];
  surf = null;
  c.arms = [];
  c.legs = [];
  c.eyes = [];
  c.headR = BUILDS[index](c);
  surf = null;
  bake(c.root);
  // (little parts needn't throw shadows, and only the big ones go into the cheaper shadows)
  c.root.traverse((o) => {
    if (o.isMesh && o.geometry.boundingSphere === null) o.geometry.computeBoundingSphere();
    const r = o.isMesh && o.geometry.boundingSphere ? o.geometry.boundingSphere.radius * Math.max(o.scale.x, o.scale.y, o.scale.z) : 0;
    if (o.isMesh && o.geometry.boundingSphere && r < 0.035) o.castShadow = false;
    if (o.isMesh && o.castShadow && r >= 0.09) o.layers.enable(BIG_CASTERS);
  });
  const out = made;
  made = null;
  return out;
}
