// Color Splat map: a bright paint studio with one big round table in the middle.
// Seats, characters, the splatter and pods are added by splatview.js; this is just the room.
import * as THREE from 'three';
import * as P from './props.js';

export const TABLE = { r: 1.2, h: 0.8 }; // table radius and top height (metres)
const H = 3.4; // wall height
const TAU = Math.PI * 2;

// Wooden tabletop with blobs of paint around the rim, like a giant palette.
function paletteTop() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 512;
  const g = cv.getContext('2d');
  const grd = g.createRadialGradient(256, 256, 40, 256, 256, 256);
  grd.addColorStop(0, '#f1d3a4');
  grd.addColorStop(1, '#d9ae74');
  g.fillStyle = grd;
  g.fillRect(0, 0, 512, 512);
  g.strokeStyle = 'rgba(120, 80, 40, 0.18)';
  g.lineWidth = 3;
  for (let r = 30; r < 256; r += 22) {
    g.beginPath();
    g.arc(256 + Math.sin(r) * 6, 256, r, 0, TAU);
    g.stroke();
  }
  const paints = ['#ff595e', '#ff924c', '#ffca3a', '#8ac926', '#2ec4b6', '#1982c4', '#6a4c93', '#f15bb5'];
  paints.forEach((c, i) => {
    const a = (i / paints.length) * TAU + 0.2;
    const x = 256 + Math.cos(a) * 205;
    const y = 256 + Math.sin(a) * 205;
    g.fillStyle = c;
    g.beginPath();
    for (let k = 0; k <= 14; k++) {
      const b = (k / 14) * TAU;
      const rr = 26 + Math.sin(b * 3 + i) * 5;
      g.lineTo(x + Math.cos(b) * rr, y + Math.sin(b) * rr);
    }
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.45)';
    g.beginPath();
    g.arc(x - 8, y - 8, 7, 0, TAU);
    g.fill();
  });
  // a ring that marks where pods are shown
  g.strokeStyle = 'rgba(80, 50, 30, 0.35)';
  g.setLineDash([10, 12]);
  g.lineWidth = 5;
  g.beginPath();
  g.arc(256, 256, 120, 0, TAU);
  g.stroke();
  return cv;
}

// A round rug with rainbow rings under the table.
function rainbowRug(K, r) {
  const colors = ['#ff595e', '#ff924c', '#ffca3a', '#8ac926', '#2ec4b6', '#1982c4', '#6a4c93'];
  colors.forEach((c, i) => K.disc(0, 0, r * (1 - i / (colors.length + 1)), K.col(c), 0.012 + i * 0.002));
}

// A string of little triangle flags between two points.
function bunting(K, a, b, y, sag = 0.5) {
  const colors = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#f15bb5', '#ff924c'];
  const n = Math.max(4, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.55));
  const tri = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.17, 0, 0), new THREE.Vector3(0.17, 0, 0), new THREE.Vector3(0, -0.34, 0)]);
  tri.computeVertexNormals();
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const m = new THREE.Mesh(tri, K.col(colors[i % colors.length]));
    m.material.side = THREE.DoubleSide;
    m.position.set(a[0] + (b[0] - a[0]) * t, y - Math.sin(t * Math.PI) * sag, a[1] + (b[1] - a[1]) * t);
    m.rotation.y = -ang;
    K.add(m, { pick: false, cast: false });
  }
}

function studio(K) {
  const { M, W, col } = K;
  W.bounds = 8;
  W.boundsZ = 7;
  K.sky({ bg: '#bde0fe', fog: [40, 120], hemiSky: 0xfff6ec, hemiGround: 0xc9b8a6, hemiI: 2.15, sunI: 1.6, sunPos: [10, 26, 14], range: 14 });

  // outside: a lawn so the open-top room isn't floating in the sky
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), col('#86c06c'));
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.y = -0.03;
  lawn.receiveShadow = true;
  K.root.add(lawn);

  // floor and walls
  K.plane(0, 0, 16, 14, M.woodLight, 0.005);
  const walls = [
    ['z', -7, -8, 8, M.plasterSky],
    ['z', 7, -8, 8, M.plasterPeach],
    ['x', -8, -7, 7, M.plasterSage],
    ['x', 8, -7, 7, M.plasterWarm],
  ];
  for (const [axis, at, from, to, inner] of walls) {
    if (axis === 'z') K.wallZ(at, from, to, 0, H, at < 0 ? inner : M.plasterWhite, at < 0 ? M.plasterWhite : inner, at > 0 ? [[0, 1.6]] : [], 0.2, 2.4);
    else K.wallX(at, from, to, 0, H, at < 0 ? inner : M.plasterWhite, at < 0 ? M.plasterWhite : inner, [], 0.2);
  }
  K.panel(0, 2.75, -6.88, 4.2, 0.75, K.signMat('COLOR SPLAT', '#1b1530', '#ffd60a'), '+z');

  // the table: a pedestal, a thick rim and a palette top
  rainbowRug(K, 2.9);
  const { r, h } = TABLE;
  K.cyl(0, 0, 0.22, 0.42, h - 0.08, col('#3b2f4a'), { seg: 24 });
  K.cyl(0, 0, r, r, 0.08, col('#7a4b2a'), { y: h - 0.08, seg: 48 });
  K.disc(0, 0, r - 0.02, K.texMat(paletteTop(), (r - 0.02) * 2), h + 0.002);
  K.surface(-0.6, -0.6, 0.6, 0.6, h);

  // around the room: easels, paintings, paint cans, plants and shelves of supplies
  P.easel(K, -6.2, -5.2, 0, 41);
  P.easel(K, 6.2, -5.2, 0, 42);
  P.easel(K, -6.4, 4.6, 2, 43);
  P.painting(K, -4, 1.9, -6.88, 2.0, 1.4, '+z', 44);
  P.painting(K, 4, 1.9, -6.88, 2.0, 1.4, '+z', 45);
  P.painting(K, -7.88, 1.9, -2, 1.6, 1.2, '+x', 46);
  P.painting(K, -7.88, 1.9, 2.2, 1.6, 1.2, '+x', 47);
  P.painting(K, 7.88, 1.9, 0, 2.4, 1.6, '-x', 48);
  P.bookshelf(K, 7.55, -4.6, 3); // quarter turns: faces -x, into the room
  P.bookshelf(K, 7.55, 4.4, 3);
  P.plant(K, -7.2, -6.2);
  P.plant(K, 7.2, 6.2);
  P.plant(K, -7.2, 6.2);
  for (const [x, z, k] of [[-5.4, 6.3, 0], [-4.8, 6.4, 3], [-5.1, 5.8, 6], [4.6, 6.3, 2], [5.2, 6.2, 8], [7.2, -1.6, 5], [7.3, 1.5, 9], [-7.3, 0.2, 4]]) K.thing(`paintCan.${k}`, x, z, (x + z) % TAU);
  K.thing('bucket.2', -3.2, 6.3, 0.4);
  K.thing('pouf.3', 3.2, -6.2, 0);
  K.thing('pouf.7', 2.4, -6.3, 0);

  // bunting around the top of the room, kept clear of the cameras around the table
  bunting(K, [-7.6, -6.4], [7.6, -6.4], 3.3, 0.45);
  bunting(K, [-7.6, 6.4], [7.6, 6.4], 3.3, 0.45);
  bunting(K, [-7.4, -6.2], [-7.4, 6.2], 3.3, 0.45);
  bunting(K, [7.4, -6.2], [7.4, 6.2], 3.3, 0.45);

  // walk-around spots for the lobby (the game itself seats everyone at the table)
  const ring = (n, rad, off) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU + off;
    return [Math.cos(a) * rad, Math.sin(a) * rad, 0, a];
  });
  W.lobbySpawns = ring(10, 3.6, 0.3);
  W.hiderSpawns = ring(12, 4.4, 0);
  W.seekerSpawns = ring(6, 3.2, 0.5);
}

export const SPLAT_MAPS = { studio };
