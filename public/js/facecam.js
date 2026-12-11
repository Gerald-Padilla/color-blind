// Your face, for your Black Roulette character: the camera (or a picture you pick), shown behind
// a guide with marks for the eyes and the mouth, then cropped to a small JPEG. Drag to move the
// picture, scroll (or the slider) to zoom. The camera's view is shown mirrored, like a mirror;
// the photo is kept the right way round, as everyone else sees you.

// Where the guide's marks are, as fractions of the 3:4 frame (the characters' faces are made
// to match: see photoFace in charmodels.js).
export const FACE_GUIDE = { eyeY: 0.43, eyeX: 0.165, mouthY: 0.735, cx: 0.5, cy: 0.49, rx: 0.373, ry: 0.46 };
const OUT_W = 240;
const OUT_H = 320;

const $ = (id) => document.getElementById(id);

export class FaceCam {
  constructor({ onUse, notice }) {
    this.onUse = onUse;
    this.notice = notice || (() => {});
    this.stage = $('faceStage');
    this.g = this.stage.getContext('2d');
    this.video = document.createElement('video');
    this.video.muted = true;
    this.video.playsInline = true;
    this.stream = null;
    this.src = null; // what's shown: the live video, or a still
    this.flip = false; // (a camera picture is shown mirrored)
    this.zoom = 1;
    this.pan = { x: 0, y: 0 };
    this.raf = 0;
    this.drawGuide();
    $('faceShoot').addEventListener('click', () => this.shoot());
    $('faceRetake').addEventListener('click', () => this.retake());
    $('faceUse').addEventListener('click', () => this.use());
    $('faceCancel').addEventListener('click', () => this.close());
    $('faceFile').addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (f) this.loadFile(f);
    });
    $('faceZoom').addEventListener('input', (e) => {
      this.zoom = Number(e.target.value) || 1;
      this.draw();
    });
    $('faceCam').addEventListener('click', (e) => {
      if (e.target.id === 'faceCam') this.close();
    });
    // drag to move the picture, the wheel (or two fingers) to zoom
    let drag = null;
    this.stage.addEventListener('pointerdown', (e) => {
      if (!this.src) return;
      drag = { x: e.clientX, y: e.clientY, px: this.pan.x, py: this.pan.y };
      this.stage.setPointerCapture(e.pointerId);
    });
    this.stage.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const k = this.stage.width / this.stage.getBoundingClientRect().width;
      this.pan.x = drag.px + (e.clientX - drag.x) * k * (this.flip ? -1 : 1);
      this.pan.y = drag.py + (e.clientY - drag.y) * k;
      this.draw();
    });
    const end = () => { drag = null; };
    this.stage.addEventListener('pointerup', end);
    this.stage.addEventListener('pointercancel', end);
    this.stage.addEventListener('wheel', (e) => {
      if (!this.src) return;
      e.preventDefault();
      this.setZoom(this.zoom * Math.exp(-e.deltaY * 0.0015));
    }, { passive: false });
  }

  get isOpen() {
    return !$('faceCam').classList.contains('hidden');
  }

  setZoom(z) {
    this.zoom = Math.max(1, Math.min(4, z));
    $('faceZoom').value = String(this.zoom);
    this.draw();
  }

  async open() {
    $('faceCam').classList.remove('hidden');
    this.reset();
    this.mode('live');
    await this.startCamera();
  }

  reset() {
    this.zoom = 1;
    this.pan = { x: 0, y: 0 };
    $('faceZoom').value = '1';
  }

  mode(m) {
    this.state = m;
    $('faceShoot').classList.toggle('hidden', m !== 'live' || !this.stream);
    $('faceRetake').classList.toggle('hidden', m !== 'still' || !this.stream);
    $('faceUse').classList.toggle('hidden', m !== 'still');
  }

  hint(text) {
    $('faceHint').textContent = text;
  }

  async startCamera() {
    this.stopCamera();
    if (!navigator.mediaDevices?.getUserMedia) {
      this.hint('No camera here: upload a photo of your face instead.');
      this.draw();
      return;
    }
    this.hint('Starting the camera…');
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 } }, audio: false });
      if (!this.isOpen) return this.stopCamera();
      this.video.srcObject = this.stream;
      await this.video.play();
      this.src = this.video;
      this.flip = true;
      this.hint('Line your eyes up with the two marks and your mouth with the line, then take the photo.');
      this.mode('live');
      this.loop();
    } catch {
      this.stream = null;
      this.src = null;
      this.hint('The camera isn’t available (or was not allowed): upload a photo of your face instead.');
      this.mode('live');
      this.draw();
    }
  }

  stopCamera() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    if (this.stream) for (const t of this.stream.getTracks()) t.stop();
    this.stream = null;
    this.video.srcObject = null;
  }

  loop() {
    cancelAnimationFrame(this.raf);
    const step = () => {
      if (this.state !== 'live' || this.src !== this.video) return;
      this.draw();
      this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }

  // the picture's size and place on a frame w x h: covering it, then zoomed and moved
  fit(w, h) {
    const s = this.src;
    const sw = s.videoWidth || s.naturalWidth || s.width;
    const sh = s.videoHeight || s.naturalHeight || s.height;
    if (!sw || !sh) return null;
    const k = w / this.stage.width;
    const scale = Math.max(w / sw, h / sh) * this.zoom;
    const dw = sw * scale;
    const dh = sh * scale;
    return { dx: (w - dw) / 2 + this.pan.x * k, dy: (h - dh) / 2 + this.pan.y * k, dw, dh };
  }

  draw() {
    const g = this.g;
    const { width: w, height: h } = this.stage;
    g.fillStyle = '#120c0c';
    g.fillRect(0, 0, w, h);
    if (!this.src) return;
    const f = this.fit(w, h);
    if (!f) return;
    g.save();
    if (this.flip) {
      g.translate(w, 0);
      g.scale(-1, 1);
    }
    g.drawImage(this.src, f.dx, f.dy, f.dw, f.dh);
    g.restore();
  }

  drawGuide() {
    const svg = $('faceGuide');
    if (!svg) return;
    const G = FACE_GUIDE;
    const W = 300;
    const H = 400;
    const eye = (x) => `<circle cx="${x * W}" cy="${G.eyeY * H}" r="11" />`;
    svg.innerHTML = `<defs><mask id="faceHole"><rect width="${W}" height="${H}" fill="#fff"/><ellipse cx="${G.cx * W}" cy="${G.cy * H}" rx="${G.rx * W}" ry="${G.ry * H}" fill="#000"/></mask></defs>`
      + `<rect width="${W}" height="${H}" fill="rgba(8,4,4,0.55)" mask="url(#faceHole)"/>`
      + `<ellipse class="oval" cx="${G.cx * W}" cy="${G.cy * H}" rx="${G.rx * W}" ry="${G.ry * H}"/>`
      + `<g class="marks">${eye(0.5 - G.eyeX)}${eye(0.5 + G.eyeX)}<line x1="${(0.5 - 0.075) * W}" x2="${(0.5 + 0.075) * W}" y1="${G.mouthY * H}" y2="${G.mouthY * H}"/></g>`;
  }

  shoot() {
    if (this.src !== this.video || !this.video.videoWidth) return;
    // keep this frame (as the camera saw it: the mirror is only for showing it)
    const c = document.createElement('canvas');
    c.width = this.video.videoWidth;
    c.height = this.video.videoHeight;
    c.getContext('2d').drawImage(this.video, 0, 0);
    this.src = c;
    this.mode('still');
    this.hint('Drag or zoom to line it up, then use it.');
    this.draw();
    // (the camera stays on for a retake)
  }

  retake() {
    if (this.stream) {
      this.src = this.video;
      this.flip = true;
      this.mode('live');
      this.hint('Line your eyes up with the two marks and your mouth with the line, then take the photo.');
      this.loop();
    } else this.startCamera();
  }

  loadFile(file) {
    if (!/^image\//.test(file.type)) return this.notice('That isn’t a picture.');
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      this.src = img;
      this.flip = false;
      this.reset();
      this.mode('still');
      this.hint('Drag or zoom so your eyes sit on the marks and your mouth on the line, then use it.');
      this.draw();
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      this.notice('That picture couldn’t be opened.');
    };
    img.src = url;
  }

  // the photo: the frame as lined up (the right way round), small, as a JPEG
  export() {
    const c = document.createElement('canvas');
    c.width = OUT_W;
    c.height = OUT_H;
    const g = c.getContext('2d');
    const f = this.fit(OUT_W, OUT_H);
    if (!f) return null;
    // what's on the stage, the right way round (a mirrored stage, flipped back, is just the
    // picture drawn plainly; the guide is the same either way round)
    g.drawImage(this.src, f.dx, f.dy, f.dw, f.dh);
    for (const q of [0.82, 0.7, 0.58, 0.45]) {
      const url = c.toDataURL('image/jpeg', q);
      if (url.length < 85000) return url;
    }
    return null;
  }

  use() {
    const url = this.export();
    if (!url) return this.notice('That photo couldn’t be used: try another.');
    this.onUse(url);
    this.close();
  }

  close() {
    this.stopCamera();
    this.src = null;
    this.state = null;
    $('faceCam').classList.add('hidden');
  }
}
