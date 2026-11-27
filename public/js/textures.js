// Procedural canvas textures. Every texture keeps its pixels so the
// colour picker can read the exact colour under the cursor.
import * as THREE from 'three';

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function shade(hex, amt) {
  const c = new THREE.Color(hex);
  const hsl = {};
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.min(1, Math.max(0, hsl.l + amt)));
  return `#${c.getHexString()}`;
}

export function toTexture(cv, tile = 2) {
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.userData.pixels = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
  tex.userData.tile = tile;
  return tex;
}

export function sampleTexture(tex, u, v) {
  const img = tex.image;
  const d = tex.userData.pixels;
  if (!d) return null;
  u -= Math.floor(u);
  v -= Math.floor(v);
  const x = Math.min(img.width - 1, Math.floor(u * img.width));
  const y = Math.min(img.height - 1, Math.floor((tex.flipY ? 1 - v : v) * img.height));
  const i = (y * img.width + x) * 4;
  return [d[i], d[i + 1], d[i + 2]];
}

// ---------------------------------------------------------------------------
export const TX = {
  stripes(colors, { size = 256, width = null, angle = 0 } = {}) {
    const cv = canvas(size);
    const g = cv.getContext('2d');
    const w = width || size / colors.length;
    g.save();
    g.translate(size / 2, size / 2);
    g.rotate(angle);
    const span = size * 1.5;
    let i = 0;
    for (let x = -span; x < span; x += w) {
      g.fillStyle = colors[i++ % colors.length];
      g.fillRect(x, -span, w + 0.5, span * 2);
    }
    g.restore();
    return cv;
  },

  diagonal(colors, size = 256) {
    // seamless 45° stripes
    const cv = canvas(size);
    const g = cv.getContext('2d');
    const n = colors.length * 2;
    const w = (size * 2) / n;
    for (let i = -n; i < n * 2; i++) {
      g.fillStyle = colors[((i % colors.length) + colors.length) % colors.length];
      g.beginPath();
      g.moveTo(i * w, 0);
      g.lineTo(i * w + w, 0);
      g.lineTo(i * w + w - size, size);
      g.lineTo(i * w - size, size);
      g.closePath();
      g.fill();
    }
    return cv;
  },

  checker(a, b, n = 4, size = 128) {
    const cv = canvas(size);
    const g = cv.getContext('2d');
    const s = size / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      g.fillStyle = (x + y) % 2 ? a : b;
      g.fillRect(x * s, y * s, s, s);
    }
    return cv;
  },

  dots(bg, colors, { size = 128, r = 10, n = 4, seed = 1, jitter = 0, offsetRows = true } = {}) {
    const cv = canvas(size);
    const g = cv.getContext('2d');
    const rand = rng(seed);
    g.fillStyle = bg;
    g.fillRect(0, 0, size, size);
    const s = size / n;
    let k = 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const ox = offsetRows && y % 2 ? s / 2 : 0;
      const cx = x * s + s / 2 + ox + (rand() - 0.5) * jitter;
      const cy = y * s + s / 2 + (rand() - 0.5) * jitter;
      g.fillStyle = colors[k++ % colors.length];
      for (const dx of [-size, 0, size]) {
        g.beginPath();
        g.arc(cx + dx, cy, r, 0, Math.PI * 2);
        g.fill();
      }
    }
    return cv;
  },

  speckle(base, colors, { size = 128, count = 600, r = [0.6, 1.8], seed = 2, vary = 0.04 } = {}) {
    const cv = canvas(size);
    const g = cv.getContext('2d');
    const rand = rng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, size, size);
    if (vary) {
      for (let i = 0; i < 40; i++) {
        g.fillStyle = shade(base, (rand() - 0.5) * vary * 2);
        g.globalAlpha = 0.35;
        const x = rand() * size;
        const y = rand() * size;
        const rr = 6 + rand() * 18;
        for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
          g.beginPath();
          g.arc(x + dx, y + dy, rr, 0, Math.PI * 2);
          g.fill();
        }
      }
      g.globalAlpha = 1;
    }
    for (let i = 0; i < count; i++) {
      g.fillStyle = colors[Math.floor(rand() * colors.length)];
      const rr = r[0] + rand() * (r[1] - r[0]);
      g.beginPath();
      g.arc(rand() * size, rand() * size, rr, 0, Math.PI * 2);
      g.fill();
    }
    return cv;
  },

  bricks(colors, mortar = '#d8d0c4', { size = 256, rows = 8, cols = 4, seed = 3 } = {}) {
    const cv = canvas(size);
    const g = cv.getContext('2d');
    const rand = rng(seed);
    g.fillStyle = mortar;
    g.fillRect(0, 0, size, size);
    const bh = size / rows;
    const bw = size / cols;
    const m = Math.max(2, size / 96);
    for (let y = 0; y < rows; y++) {
      const off = y % 2 ? bw / 2 : 0;
      for (let x = -1; x <= cols; x++) {
        g.fillStyle = colors[Math.floor(rand() * colors.length)];
        g.fillRect(x * bw + off + m / 2, y * bh + m / 2, bw - m, bh - m);
      }
    }
    return cv;
  },

  planks(colors, { size = 256, n = 6, seed = 4, vertical = false, grain = true } = {}) {
    const cv = canvas(size);
    const g = cv.getContext('2d');
    const rand = rng(seed);
    const w = size / n;
    for (let i = 0; i < n; i++) {
      const c = colors[Math.floor(rand() * colors.length)];
      g.fillStyle = c;
      if (vertical) g.fillRect(i * w, 0, w, size);
      else g.fillRect(0, i * w, size, w);
      if (grain) {
        g.strokeStyle = shade(c, -0.06);
        g.lineWidth = 1;
        for (let k = 0; k < 4; k++) {
          const o = i * w + rand() * w;
          g.beginPath();
          if (vertical) { g.moveTo(o, 0); g.lineTo(o + (rand() - 0.5) * 6, size); }
          else { g.moveTo(0, o); g.lineTo(size, o + (rand() - 0.5) * 6); }
          g.stroke();
        }
      }
      g.fillStyle = shade(c, -0.18);
      if (vertical) g.fillRect(i * w, 0, 2, size);
      else g.fillRect(0, i * w, size, 2);
    }
    return cv;
  },

  tiles(colors, grout = '#cfcfcf', { size = 128, n = 4, seed = 5, gap = 3 } = {}) {
    const cv = canvas(size);
    const g = cv.getContext('2d');
    const rand = rng(seed);
    g.fillStyle = grout;
    g.fillRect(0, 0, size, size);
    const s = size / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      g.fillStyle = colors[Math.floor(rand() * colors.length)];
      g.fillRect(x * s + gap / 2, y * s + gap / 2, s - gap, s - gap);
    }
    return cv;
  },

  leaves(base, colors, { size = 128, count = 260, seed = 6 } = {}) {
    const cv = canvas(size);
    const g = cv.getContext('2d');
    const rand = rng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, size, size);
    for (let i = 0; i < count; i++) {
      g.fillStyle = colors[Math.floor(rand() * colors.length)];
      const x = rand() * size;
      const y = rand() * size;
      const a = rand() * Math.PI;
      for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
        g.beginPath();
        g.ellipse(x + dx, y + dy, 5 + rand() * 3, 2.5, a, 0, Math.PI * 2);
        g.fill();
      }
    }
    return cv;
  },

  books(seed = 7, size = 256) {
    const cv = canvas(size);
    const g = cv.getContext('2d');
    const rand = rng(seed);
    const pal = ['#c0392b', '#2e86de', '#27ae60', '#f39c12', '#8e44ad', '#16a085', '#e84393', '#2d3436', '#fdcb6e', '#e17055', '#0984e3', '#6c5ce7', '#f5f0e1'];
    g.fillStyle = '#6b4226';
    g.fillRect(0, 0, size, size);
    const shelves = 3;
    const sh = size / shelves;
    for (let s = 0; s < shelves; s++) {
      const base = (s + 1) * sh - 8;
      let x = 0;
      while (x < size) {
        const w = 8 + Math.floor(rand() * 10);
        const h = sh * (0.6 + rand() * 0.3);
        const c = pal[Math.floor(rand() * pal.length)];
        g.fillStyle = c;
        g.fillRect(x, base - h, Math.min(w - 1, size - x), h);
        g.fillStyle = shade(c, 0.15);
        g.fillRect(x + 2, base - h + 6, Math.min(w - 5, size - x - 2), 3);
        x += w;
      }
      g.fillStyle = '#4a2c17';
      g.fillRect(0, base, size, 8);
    }
    return cv;
  },

  swatches(seed = 8, size = 256, n = 8) {
    const cv = canvas(size);
    const g = cv.getContext('2d');
    const rand = rng(seed);
    g.fillStyle = '#f7f3ea';
    g.fillRect(0, 0, size, size);
    const s = size / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const c = new THREE.Color().setHSL(rand(), 0.45 + rand() * 0.5, 0.3 + rand() * 0.5);
      g.fillStyle = `#${c.getHexString()}`;
      g.fillRect(x * s + 3, y * s + 3, s - 6, s - 6);
    }
    return cv;
  },

  zigzag(colors, { size = 256, bands = 8, teeth = 4 } = {}) {
    const cv = canvas(size);
    const g = cv.getContext('2d');
    const bh = size / bands;
    const tw = size / teeth;
    for (let b = -1; b <= bands; b++) {
      g.fillStyle = colors[((b % colors.length) + colors.length) % colors.length];
      g.beginPath();
      g.moveTo(0, b * bh);
      for (let t = 0; t <= teeth; t++) {
        g.lineTo(t * tw, b * bh);
        g.lineTo(t * tw + tw / 2, b * bh + bh / 2);
      }
      g.lineTo(size, size + bh);
      g.lineTo(0, size + bh);
      g.closePath();
      g.fill();
    }
    return cv;
  },

  camo(colors, { size = 256, seed = 9, blobs = 70 } = {}) {
    const cv = canvas(size);
    const g = cv.getContext('2d');
    const rand = rng(seed);
    g.fillStyle = colors[0];
    g.fillRect(0, 0, size, size);
    for (let i = 0; i < blobs; i++) {
      g.fillStyle = colors[1 + Math.floor(rand() * (colors.length - 1))];
      const x = rand() * size;
      const y = rand() * size;
      const pts = 7;
      const rr = 12 + rand() * 22;
      for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
        g.beginPath();
        for (let k = 0; k < pts; k++) {
          const a = (k / pts) * Math.PI * 2;
          const r = rr * (0.6 + rand() * 0.5);
          g.lineTo(x + dx + Math.cos(a) * r, y + dy + Math.sin(a) * r * 0.7);
        }
        g.closePath();
        g.fill();
      }
    }
    return cv;
  },

  waves(base, light, size = 128) {
    const cv = canvas(size);
    const g = cv.getContext('2d');
    g.fillStyle = base;
    g.fillRect(0, 0, size, size);
    g.strokeStyle = light;
    g.lineWidth = 3;
    for (let y = 8; y < size; y += 16) {
      g.beginPath();
      for (let x = 0; x <= size; x += 4) g.lineTo(x, y + Math.sin((x / size) * Math.PI * 4 + y) * 3);
      g.stroke();
    }
    return cv;
  },

  bark(size = 128) {
    const cv = canvas(size);
    const g = cv.getContext('2d');
    const rand = rng(10);
    g.fillStyle = '#7a5235';
    g.fillRect(0, 0, size, size);
    for (let i = 0; i < 40; i++) {
      g.strokeStyle = rand() > 0.5 ? '#5e3d25' : '#8d6343';
      g.lineWidth = 2 + rand() * 3;
      const x = rand() * size;
      g.beginPath();
      g.moveTo(x, 0);
      g.bezierCurveTo(x + 6, size * 0.3, x - 6, size * 0.6, x, size);
      g.stroke();
    }
    return cv;
  },

  rug(size = 256) {
    const cv = canvas(size);
    const g = cv.getContext('2d');
    g.fillStyle = '#8e2b3a';
    g.fillRect(0, 0, size, size);
    g.strokeStyle = '#e9c46a';
    g.lineWidth = 10;
    g.strokeRect(14, 14, size - 28, size - 28);
    g.strokeStyle = '#264653';
    g.lineWidth = 6;
    g.strokeRect(34, 34, size - 68, size - 68);
    g.fillStyle = '#e9c46a';
    for (let i = 0; i < 4; i++) {
      g.save();
      g.translate(size / 2, size / 2);
      g.rotate((i * Math.PI) / 2);
      g.beginPath();
      g.moveTo(0, -70);
      g.lineTo(26, -26);
      g.lineTo(0, -10);
      g.lineTo(-26, -26);
      g.closePath();
      g.fill();
      g.restore();
    }
    g.fillStyle = '#2a9d8f';
    g.beginPath();
    g.arc(size / 2, size / 2, 16, 0, Math.PI * 2);
    g.fill();
    return cv;
  },

  vending(color, seed = 11, size = 128) {
    const cv = canvas(size, size * 2);
    const g = cv.getContext('2d');
    const rand = rng(seed);
    g.fillStyle = color;
    g.fillRect(0, 0, size, size * 2);
    g.fillStyle = '#1d2b3a';
    g.fillRect(10, 14, size - 44, size * 1.3);
    const pal = ['#e74c3c', '#f1c40f', '#2ecc71', '#3498db', '#ecf0f1', '#e67e22', '#9b59b6'];
    for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) {
      g.fillStyle = pal[Math.floor(rand() * pal.length)];
      g.fillRect(14 + c * 18, 20 + r * 32, 13, 22);
    }
    g.fillStyle = '#dfe6e9';
    g.fillRect(size - 28, 30, 18, 60);
    g.fillStyle = '#111';
    g.fillRect(16, size * 1.55, size - 50, 22);
    return cv;
  },

  crateFruit(fruit, size = 128, seed = 12) {
    const cv = canvas(size);
    const g = cv.getContext('2d');
    const rand = rng(seed);
    g.fillStyle = '#5b3a1e';
    g.fillRect(0, 0, size, size);
    for (let i = 0; i < 90; i++) {
      const c = fruit[Math.floor(rand() * fruit.length)];
      g.fillStyle = c;
      const x = rand() * size;
      const y = rand() * size;
      for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
        g.beginPath();
        g.arc(x + dx, y + dy, 7 + rand() * 3, 0, Math.PI * 2);
        g.fill();
      }
    }
    return cv;
  },

  splat(size = 128, seed = 13) {
    const cv = canvas(size);
    const g = cv.getContext('2d');
    const rand = rng(seed);
    g.fillStyle = '#fff';
    const c = size / 2;
    g.beginPath();
    for (let k = 0; k <= 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const r = size * (0.26 + rand() * 0.12);
      g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r);
    }
    g.fill();
    for (let i = 0; i < 14; i++) {
      const a = rand() * Math.PI * 2;
      const d = size * (0.3 + rand() * 0.15);
      g.beginPath();
      g.arc(c + Math.cos(a) * d, c + Math.sin(a) * d, 2 + rand() * 6, 0, Math.PI * 2);
      g.fill();
    }
    return cv;
  },

  sign(text, bg, fg, w = 256, h = 64) {
    const cv = canvas(w, h);
    const g = cv.getContext('2d');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = fg;
    g.font = `bold ${Math.floor(h * 0.55)}px system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 2);
    return cv;
  },
};
