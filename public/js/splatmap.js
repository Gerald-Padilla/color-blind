// Black Roulette map: a torchlit crypt with one heavy round table in the middle.
// Seats, characters, the revolver and its rounds are added by splatview.js; this is just the room.
// Everything is drawn here (no image files): stone, iron, candles, old blood and a lot of dark.
import * as THREE from 'three';
import { toTexture } from './textures.js';

export const TABLE = { r: 1.2, h: 0.8 }; // table radius and top height (metres)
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

// A torch flame: a soft teardrop of fire (drawn on sprites, so it always faces the camera).
function flameTex() {
  const el = canvas(64, 128);
  const g = el.getContext('2d');
  g.translate(32, 84);
  g.scale(1, 1.6);
  const grd = g.createRadialGradient(0, 4, 0, 0, 0, 28);
  grd.addColorStop(0, 'rgba(255,248,215,1)');
  grd.addColorStop(0.25, 'rgba(255,196,90,0.95)');
  grd.addColorStop(0.6, 'rgba(255,92,20,0.55)');
  grd.addColorStop(1, 'rgba(140,16,0,0)');
  g.fillStyle = grd;
  g.beginPath();
  g.arc(0, 0, 28, 0, TAU);
  g.fill();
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
  const tiled = (cv, tile) => {
    const m = mat({ map: toTexture(cv, tile) });
    m.userData.tile = tile;
    return m;
  };
  const flag = tiled(K.TX.tiles(['#2c2826', '#252120', '#302b29', '#201d1c'], '#0b0908', { size: 256, n: 4, seed: 61, gap: 6 }), 2.4);
  const stone = tiled(K.TX.bricks(['#2e2a29', '#272322', '#34302e', '#221f1e'], '#100d0c', { size: 256, rows: 6, cols: 3, seed: 62 }), 2.6);
  const pillar = tiled(K.TX.speckle('#34302d', ['#2a2624', '#3b3633', '#262220'], { count: 500, seed: 64 }), 1.5);
  const wood = tiled(K.TX.planks(['#2b1a11', '#24150e', '#311e14'], { seed: 63, n: 5 }), 1.2);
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
  const topMat = mat({ map: tex(tableTop(rand)) }, { roughness: 0.5 });
  topMat.userData.tile = (r - 0.015) * 2;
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
  const flameMat = new THREE.SpriteMaterial({ map: tex(flameTex()), blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const haloMat = new THREE.SpriteMaterial({ map: tex(glowTex()), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.5 });
  const flame = (x, y, z, s = 1, halo = true, parent = K.root) => {
    const f = new THREE.Sprite(flameMat);
    f.center.set(0.5, 0.12);
    f.position.set(x, y, z);
    parent.add(f);
    const entry = { s: f, w: 0.16 * s, h: 0.32 * s, p: rand() * 10 };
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

  // swinging: a pendulum (angles about x and z, and how fast they change)
  const pend = { ax: 0, az: 0, vx: 0, vz: 0 };
  const W2 = 9.8 / (PIVOT - CH); // (its natural frequency, squared)
  let gutter = 0; // seconds left of the torches guttering (a ghost's doing)
  let gutterDur = 1;
  const _wp = new THREE.Vector3();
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
      lampL.base = LAMP * (0.6 + 0.4 * (lit.length - 1) / chandles.length);
      return c.f.s.getWorldPosition(_wp).clone();
    },
    lit: () => chandles.filter((c) => c.lit).length,
    // every candle burning again (a new round)
    relight() {
      for (const c of chandles) {
        c.lit = true;
        c.f.s.visible = true;
      }
      lampL.base = LAMP;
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

  // a cage hanging in a corner, with someone who never got out
  const cx = 6.5;
  const cz = -4.7;
  const cy = 2.3;
  K.cyl(cx, cz, 0.42, 0.42, 0.05, iron, { y: cy, seg: 12, collide: false, cast: false });
  K.cyl(cx, cz, 0.42, 0.42, 0.05, iron, { y: cy + 1.1, seg: 12, collide: false, cast: false });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    K.cyl(cx + Math.cos(a) * 0.4, cz + Math.sin(a) * 0.4, 0.012, 0.012, 1.1, iron, { y: cy, seg: 5, collide: false, cast: false });
  }
  rod(new THREE.Vector3(cx, cy + 1.15, cz), new THREE.Vector3(cx, 8, cz), 0.015, iron);
  skull(cx, cy + 0.05, cz, -2.2, 1);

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
    for (const f of flames) {
      const k = flick(t, f.p) * g;
      f.s.scale.set(f.w * (0.85 + 0.15 * k), f.h * k, 1);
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
  };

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
