// Tiny synthesized sound effects (no audio files needed).
// Where a sound takes `pan` it can be a number (-1 left .. 1 right) or a place in the world
// ({ x, y, z }): then it's heard from there, relative to the listener (see listen()). In the crypt
// the stone walls answer every sound (see room()).
const setXYZ = (node, pre, x, y, z) => {
  if (node[pre + 'X']) {
    node[pre + 'X'].value = x;
    node[pre + 'Y'].value = y;
    node[pre + 'Z'].value = z;
    return true;
  }
  return false;
};

export class Sfx {
  constructor() {
    this.ctx = null;
    this.verbIn = null; // the reverb's input while in a stone room
    this.hrtf = !(window.matchMedia && matchMedia('(pointer: coarse)').matches);
    this.places = null; // where the room's own sounds come from: { torches: [], chain: {x,y,z} }
    this.muted = false;
    try { this.muted = localStorage.getItem('hs:muted') === '1'; } catch { /* ignore */ }
  }

  unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.5;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch { /* ignore */ }
  }

  toggleMute() {
    this.muted = !this.muted;
    try { localStorage.setItem('hs:muted', this.muted ? '1' : '0'); } catch { /* ignore */ }
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  out(pan = 0, to = null) {
    if (!this.ctx) return null;
    const c = this.ctx;
    const bus = to || this.master;
    let node = null;
    if (pan && typeof pan === 'object') {
      // a place in the world: heard from where it is
      node = c.createPanner();
      node.panningModel = this.hrtf ? 'HRTF' : 'equalpower';
      node.distanceModel = 'inverse';
      node.refDistance = 3;
      node.rolloffFactor = 0.6;
      if (!setXYZ(node, 'position', pan.x, pan.y, pan.z)) node.setPosition(pan.x, pan.y, pan.z);
    } else if (pan && c.createStereoPanner) {
      node = c.createStereoPanner();
      node.pan.value = Math.max(-1, Math.min(1, pan));
    }
    // in a stone room a little of everything goes to the reverb
    if (this.verbIn) {
      if (!node) node = c.createGain();
      node.connect(this.verbIn);
    }
    if (!node) return bus;
    node.connect(bus);
    return node;
  }

  // Where the ears are: a position and the way they face (for sounds placed in the world).
  listen(p, f) {
    const L = this.ctx?.listener;
    if (!L) return;
    if (setXYZ(L, 'position', p.x, p.y, p.z)) {
      setXYZ(L, 'forward', f.x, f.y, f.z);
      setXYZ(L, 'up', 0, 1, 0);
    } else {
      L.setPosition(p.x, p.y, p.z);
      L.setOrientation(f.x, f.y, f.z, 0, 1, 0);
    }
  }

  // A stone room: every sound rings on in a dark, long reverb (on), or dies away dry (off).
  room(on) {
    if (!this.ctx) return;
    const c = this.ctx;
    if (!this.verb) {
      if (!on) return;
      const conv = c.createConvolver();
      conv.buffer = this.impulse(2.6);
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2300;
      const wet = c.createGain();
      wet.gain.value = 0;
      const send = c.createGain();
      send.gain.value = 0.6;
      send.connect(conv).connect(lp).connect(wet).connect(this.master);
      this.verb = { send, wet };
    }
    this.verb.wet.gain.setTargetAtTime(on ? 0.55 : 0, c.currentTime, 0.4);
    this.verbIn = on ? this.verb.send : null;
  }

  // The room's answer to a hand clap: a few early echoes off near walls, then a fading wash.
  impulse(sec) {
    const c = this.ctx;
    const len = Math.floor(c.sampleRate * sec);
    const buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / c.sampleRate;
        d[i] = t < 0.014 ? 0 : (Math.random() * 2 - 1) * Math.exp(-t * 3.1) * Math.min(1, (t - 0.014) / 0.03);
      }
      for (let k = 0; k < 7; k++) {
        const at = Math.floor(c.sampleRate * (0.012 + Math.random() * 0.07));
        d[at] += (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.4);
      }
    }
    return buf;
  }

  tone({ f = 440, to = null, dur = 0.15, type = 'sine', vol = 0.3, delay = 0, pan = 0, bus = null } = {}) {
    const dest = this.out(pan, bus);
    if (!dest) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  noise({ dur = 0.2, vol = 0.3, freq = 1200, q = 1, delay = 0, pan = 0, type = 'bandpass', bus = null } = {}) {
    const dest = this.out(pan, bus);
    if (!dest) return;
    const t = this.ctx.currentTime + delay;
    const len = Math.ceil(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(dest);
    src.start(t);
  }

  shoot() { this.noise({ dur: 0.12, vol: 0.5, freq: 2200, q: 0.8 }); this.tone({ f: 600, to: 200, dur: 0.1, type: 'triangle', vol: 0.15 }); }
  splat(vol = 1, pan = 0) { this.noise({ dur: 0.22, vol: 0.55 * vol, freq: 500, q: 0.7, pan }); }
  tag() { [523, 659, 784, 1046].forEach((f, i) => this.tone({ f, dur: 0.14, type: 'square', vol: 0.12, delay: i * 0.07 })); }
  caught() { [392, 330, 262].forEach((f, i) => this.tone({ f, dur: 0.22, type: 'sawtooth', vol: 0.1, delay: i * 0.12 })); }
  taunt(vol = 1, pan = 0) {
    this.tone({ f: 700, to: 1400, dur: 0.12, type: 'square', vol: 0.18 * vol, pan });
    this.tone({ f: 1400, to: 600, dur: 0.16, type: 'square', vol: 0.18 * vol, delay: 0.12, pan });
  }
  pick() { this.tone({ f: 900, to: 1300, dur: 0.08, type: 'sine', vol: 0.2 }); }
  pose() { this.tone({ f: 300, to: 520, dur: 0.08, type: 'triangle', vol: 0.15 }); }
  jump() { this.tone({ f: 260, to: 480, dur: 0.12, type: 'sine', vol: 0.12 }); }
  beep(high = false) { this.tone({ f: high ? 1046 : 660, dur: high ? 0.4 : 0.12, type: 'square', vol: 0.1 }); }
  start() { [392, 523, 659].forEach((f, i) => this.tone({ f, dur: 0.18, type: 'triangle', vol: 0.18, delay: i * 0.1 })); }
  go() { this.tone({ f: 220, to: 880, dur: 0.45, type: 'sawtooth', vol: 0.14 }); this.noise({ dur: 0.3, vol: 0.2, freq: 900 }); }
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone({ f, dur: 0.22, type: 'triangle', vol: 0.16, delay: i * 0.1 })); }
  lose() { [440, 415, 392, 349].forEach((f, i) => this.tone({ f, dur: 0.3, type: 'triangle', vol: 0.14, delay: i * 0.16 })); }
  // Prop Blind
  whistle(vol = 1, pan = 0) {
    this.tone({ f: 1500, to: 2300, dur: 0.22, type: 'sine', vol: 0.22 * vol, pan });
    this.tone({ f: 2300, to: 1200, dur: 0.3, type: 'sine', vol: 0.22 * vol, delay: 0.26, pan });
  }
  poof() { this.noise({ dur: 0.18, vol: 0.35, freq: 1800, q: 0.6 }); this.tone({ f: 500, to: 900, dur: 0.12, type: 'sine', vol: 0.12 }); }
  burst(vol = 1, pan = 0) {
    this.noise({ dur: 0.3, vol: 0.5 * vol, freq: 1400, q: 0.5, pan });
    for (let i = 0; i < 4; i++) this.tone({ f: 500 + i * 220, to: 900 + i * 300, dur: 0.12, type: 'sine', vol: 0.1 * vol, delay: 0.04 + i * 0.05, pan });
  }
  pop(vol = 1, pan = 0) { this.tone({ f: 300, to: 1200, dur: 0.1, type: 'square', vol: 0.15 * vol, pan }); this.noise({ dur: 0.15, vol: 0.4 * vol, freq: 900, pan }); }
  lock(on) { this.tone({ f: on ? 400 : 600, to: on ? 250 : 900, dur: 0.09, type: 'square', vol: 0.1 }); }
  // ---- Black Roulette ----
  // A revolver shot in a stone room: the crack, the boom, then the walls answer.
  // slow: the same shot in slow motion (lower and longer).
  gunshot(vol = 1, pan = 0, slow = false) {
    const f = slow ? 0.45 : 1;
    const d = slow ? 2.4 : 1;
    this.noise({ dur: 0.45 * d, vol: 0.9 * vol, freq: 1100 * f, q: 0.3, pan });
    this.noise({ dur: 0.9 * d, vol: 0.85 * vol, freq: 220 * f, q: 0.7, type: 'lowpass', pan });
    this.tone({ f: 120 * f, to: 30 * f, dur: 0.5 * d, type: 'sine', vol: 0.6 * vol, pan });
    this.noise({ dur: 0.55 * d, vol: 0.22 * vol, freq: 520 * f, q: 0.4, delay: 0.17 * d, pan: typeof pan === 'number' ? -pan : 0 });
    this.noise({ dur: 0.7 * d, vol: 0.11 * vol, freq: 380 * f, q: 0.4, delay: 0.36 * d, pan });
  }
  // The hellfire shotgun: a deeper, heavier blast that rolls on round the vault.
  shotgun(vol = 1, pan = 0, slow = false) {
    const f = slow ? 0.45 : 1;
    const d = slow ? 2.4 : 1;
    this.noise({ dur: 0.5 * d, vol: 1 * vol, freq: 700 * f, q: 0.3, pan });
    this.noise({ dur: 1.3 * d, vol: 1 * vol, freq: 150 * f, q: 0.6, type: 'lowpass', pan });
    this.tone({ f: 90 * f, to: 22 * f, dur: 0.8 * d, type: 'sine', vol: 0.8 * vol, pan });
    this.noise({ dur: 0.9 * d, vol: 0.3 * vol, freq: 320 * f, q: 0.4, delay: 0.2 * d, pan: typeof pan === 'number' ? -pan : 0 });
    this.noise({ dur: 1.1 * d, vol: 0.16 * vol, freq: 240 * f, q: 0.4, delay: 0.45 * d, pan });
  }
  // Hellfire takes hold of the gun: a rush of flame, a low roar.
  hellfire(on = true) {
    this.breath({ dur: on ? 0.9 : 0.6, vol: on ? 0.4 : 0.2, freq: on ? 300 : 900, to: on ? 1400 : 200, q: 0.8, attack: 0.08 });
    this.tone({ f: on ? 48 : 70, to: on ? 90 : 40, dur: on ? 0.9 : 0.5, type: 'sawtooth', vol: on ? 0.1 : 0.05 });
    for (let i = 0; i < (on ? 7 : 3); i++) this.noise({ dur: 0.03, vol: 0.16, freq: 2400 + Math.random() * 2000, q: 2, delay: 0.1 + Math.random() * 0.6 });
  }
  // The hammer falls on a blank: just a dry click.
  click(vol = 1, delay = 0) {
    this.tone({ f: 2600, to: 1700, dur: 0.025, type: 'square', vol: 0.16 * vol, delay });
    this.noise({ dur: 0.045, vol: 0.4 * vol, freq: 4200, q: 2.5, delay });
  }
  cock() {
    this.click(0.7);
    this.noise({ dur: 0.06, vol: 0.3, freq: 2200, q: 3, delay: 0.1 });
    this.click(1, 0.16);
  }
  // A round sliding into a chamber.
  chamber(delay = 0) {
    this.tone({ f: 1500, to: 950, dur: 0.05, type: 'triangle', vol: 0.12, delay });
    this.noise({ dur: 0.035, vol: 0.3, freq: 3200, q: 3, delay: delay + 0.03 });
  }
  // The cylinder spun: a ratchet that slows to a stop.
  spin(dur = 1.3) {
    let t = 0;
    let gap = 0.028;
    while (t < dur) {
      this.noise({ dur: 0.018, vol: 0.22, freq: 3800, q: 3, delay: t });
      t += gap;
      gap *= 1.11;
    }
    this.click(0.9, t);
  }
  heartbeat(vol = 1, delay = 0, bus = null, gap = 0.23) {
    this.tone({ f: 62, to: 40, dur: 0.15, type: 'sine', vol: 0.55 * vol, delay, bus });
    this.tone({ f: 56, to: 36, dur: 0.17, type: 'sine', vol: 0.4 * vol, delay: delay + gap, bus });
  }
  ricochet(pan = 0) {
    this.noise({ dur: 0.08, vol: 0.4, freq: 2600, q: 1, pan });
    this.tone({ f: 3300, to: 800, dur: 0.42, type: 'triangle', vol: 0.1, delay: 0.02, pan });
  }
  // a bullet biting into stone: a sharp crack and grit falling
  chip(pan = 0, delay = 0) {
    this.noise({ dur: 0.05, vol: 0.45, freq: 3600, q: 0.8, delay, pan });
    this.tone({ f: 1900, to: 700, dur: 0.05, type: 'square', vol: 0.06, delay, pan });
    for (let i = 0; i < 6; i++) this.noise({ dur: 0.012, vol: 0.07, freq: 5000 + Math.random() * 3000, q: 2, delay: delay + 0.06 + Math.random() * 0.4, pan });
  }
  // the hanging cage knocked: iron bars jangling, the chain groaning
  rattle(pan = 0) {
    for (let i = 0; i < 7; i++) this.noise({ dur: 0.05, vol: 0.2 * (1 - i * 0.1), freq: 2400 + (i % 3) * 800, q: 5, delay: i * 0.07 + Math.random() * 0.03, pan });
    this.tone({ f: 1250, to: 1210, dur: 0.6, type: 'triangle', vol: 0.03, pan });
    this.creak(0.7, 0, null, 0.15);
  }
  // spent shells dropped on the table: a little bright tumble on wood
  shells(n = 2, pan = 0) {
    for (let i = 0; i < n; i++) {
      let t = i * 0.09 + Math.random() * 0.05;
      let gap = 0.09;
      for (let b = 0; b < 4; b++) {
        const f = 3200 + Math.random() * 1600;
        this.tone({ f, to: f * 0.92, dur: 0.05, type: 'sine', vol: 0.07 * (1 - b * 0.22), delay: t, pan });
        t += gap;
        gap *= 0.62;
      }
    }
  }
  // dust and grit sifting down from the vault
  sift(pan = 0) {
    this.breath({ dur: 1.4, vol: 0.05, freq: 5200, to: 3000, q: 0.8, attack: 0.2, pan });
    for (let i = 0; i < 8; i++) this.noise({ dur: 0.01, vol: 0.05, freq: 6000, q: 2, delay: 0.1 + Math.random() * 1.1, pan });
  }
  // bats bursting out of the rafters: wings, then squeaks
  bats(n = 4, pan = 0) {
    for (let i = 0; i < 40; i++) this.noise({ dur: 0.025, vol: 0.09 * Math.sin((Math.PI * i) / 40), freq: 700 + Math.random() * 500, q: 0.8, delay: i * 0.045 + Math.random() * 0.02, pan });
    for (let i = 0; i < n * 2; i++) {
      const f = 6200 + Math.random() * 2600;
      this.tone({ f, to: f * 1.25, dur: 0.035, type: 'sine', vol: 0.04, delay: 0.1 + Math.random() * 1.5, pan });
    }
  }
  // a startled rat
  squeak(pan = 0) {
    for (let i = 0; i < 2 + Math.floor(Math.random() * 2); i++) {
      const f = 3400 + Math.random() * 1200;
      this.tone({ f, to: f * 1.3, dur: 0.05, type: 'sine', vol: 0.05, delay: i * 0.08, pan });
    }
    for (let i = 0; i < 6; i++) this.noise({ dur: 0.008, vol: 0.04, freq: 4500, q: 2, delay: 0.1 + i * 0.05, pan });
  }
  // a wick catching
  light(pan = 0) {
    this.breath({ dur: 0.2, vol: 0.1, freq: 500, to: 1800, q: 1.4, attack: 0.3, pan });
    this.tone({ f: 180, to: 260, dur: 0.18, type: 'sine', vol: 0.03, pan });
  }
  // a breath of air down through the room as the camera sweeps in
  whoosh() {
    this.breath({ dur: 2.2, vol: 0.22, freq: 160, to: 900, q: 0.9, attack: 0.55 });
    this.tone({ f: 55, to: 73, dur: 2.6, type: 'sine', vol: 0.16 });
  }
  // thunder outside: power 0..1 (near and sharp, or far and rolling); delay after the flash
  thunder(delay = 0, power = 1) {
    const v = 0.25 + power * 0.45;
    if (power > 0.6) this.noise({ dur: 0.6, vol: 0.35 * v, freq: 900, q: 0.4, delay });
    this.breath({ dur: 3.8, vol: 0.55 * v, freq: 95, to: 42, q: 0.7, attack: 0.07, delay: delay + 0.04 });
    for (let i = 0; i < 4; i++) this.breath({ dur: 1.2 + Math.random(), vol: 0.3 * v * (1 - i * 0.18), freq: 70 + Math.random() * 60, to: 45, q: 0.9, attack: 0.3, delay: delay + 0.4 + i * (0.4 + Math.random() * 0.4), pan: Math.random() * 0.8 - 0.4 });
  }
  drink() { for (let i = 0; i < 3; i++) this.tone({ f: 330 - i * 30, to: 170, dur: 0.09, type: 'sine', vol: 0.22, delay: i * 0.13 }); }
  // how hard the heart is thumping right now (lub, then dub), for the screen to pulse with it;
  // null if it isn't beating (or the sound is off)
  heartPulse() {
    const a = this.amb;
    if (!a || !this.ctx || !(a.bpm > 0) || !a.beats?.length) return null;
    const now = this.ctx.currentTime;
    let b = -1;
    for (const x of a.beats) if (x <= now) b = x;
    if (b < 0) return 0;
    const e = now - b;
    return Math.exp(-e * 10) + (e > a.gap ? 0.65 * Math.exp(-(e - a.gap) * 10) : 0);
  }
  // a bullet tearing through the air, in slow motion
  whizz(dur = 0.75) {
    this.noise({ dur, vol: 0.09, freq: 1700, q: 5 });
    this.tone({ f: 1250, to: 340, dur, type: 'sine', vol: 0.022 });
    this.tone({ f: 95, to: 60, dur, type: 'sine', vol: 0.12 });
  }
  // the weather outside: the rain is heard only in a storm
  weather(kind) {
    this.rainLevel = kind === 'storm' ? 1 : 0;
    if (this.rainBus && this.ctx) this.rainBus.gain.setTargetAtTime(this.rainLevel, this.ctx.currentTime, 0.8);
  }
  // item magic: the Seer's Eye opening, a Hex, the Hourglass's sand, the Thief's Hand, the Grave Hook
  seer() {
    this.tone({ f: 520, to: 1040, dur: 1.4, type: 'sine', vol: 0.06 });
    this.tone({ f: 780, to: 1560, dur: 1.2, type: 'sine', vol: 0.04, delay: 0.1 });
    this.breath({ dur: 1.6, vol: 0.08, freq: 2400, to: 900, q: 3, attack: 0.4 });
  }
  hex() {
    this.tone({ f: 110, to: 82, dur: 1.4, type: 'sawtooth', vol: 0.06 });
    this.tone({ f: 155.6, to: 116, dur: 1.4, type: 'sawtooth', vol: 0.05 });
    this.breath({ dur: 1.1, vol: 0.12, freq: 600, to: 2600, q: 2.5, attack: 0.8 });
  }
  sand() {
    this.creak?.(0.5);
    this.breath({ dur: 1.6, vol: 0.06, freq: 4200, q: 1.2, attack: 0.15, delay: 0.9 });
  }
  grab() {
    this.breath({ dur: 0.45, vol: 0.12, freq: 900, to: 2200, q: 1.5, attack: 0.5 });
    this.noise({ dur: 0.08, vol: 0.18, freq: 400, q: 1, delay: 0.42 });
    this.breath({ dur: 0.45, vol: 0.1, freq: 2000, to: 700, q: 1.5, attack: 0.3, delay: 0.5 });
  }
  hook() {
    this.noise({ dur: 0.18, vol: 0.2, freq: 3800, q: 6 });
    this.tone({ f: 1900, to: 1700, dur: 0.35, type: 'triangle', vol: 0.05 });
  }
  chains() { for (let i = 0; i < 5; i++) this.noise({ dur: 0.05, vol: 0.22, freq: 2800 + (i % 2) * 900, q: 4, delay: i * 0.06 }); }
  // A deep bell for a death at the table.
  toll(vol = 1) {
    for (const [f, v] of [[98, 0.32], [196, 0.14], [233, 0.08], [294, 0.06]]) this.tone({ f, dur: 2.6, type: 'sine', vol: v * vol });
  }
  // a body hitting the stone floor
  thud(vol = 1, pan = 0) {
    this.tone({ f: 85, to: 38, dur: 0.28, type: 'sine', vol: 0.55 * vol, pan });
    this.noise({ dur: 0.22, vol: 0.4 * vol, freq: 260, q: 0.8, type: 'lowpass', pan });
    this.noise({ dur: 0.12, vol: 0.18 * vol, freq: 900, q: 0.6, delay: 0.02, pan });
  }
  // a breath of air rising as the soul leaves
  soul(vol = 1) {
    this.noise({ dur: 1.8, vol: 0.07 * vol, freq: 1700, q: 6 });
    this.tone({ f: 330, to: 660, dur: 1.9, type: 'sine', vol: 0.035 * vol });
    this.tone({ f: 494, to: 990, dur: 1.9, type: 'sine', vol: 0.02 * vol, delay: 0.15 });
  }
  // a slow drip onto stone
  drip(vol = 1) {
    this.tone({ f: 1400 + Math.random() * 500, to: 700, dur: 0.06, type: 'sine', vol: 0.05 * vol });
  }
  // A low rumble and a choir-ish drone when a round starts.
  dread() {
    this.tone({ f: 55, dur: 2.4, type: 'sawtooth', vol: 0.05 });
    this.tone({ f: 82.4, dur: 2.4, type: 'sine', vol: 0.12 });
    this.tone({ f: 110, to: 104, dur: 2.4, type: 'triangle', vol: 0.06 });
  }

  // A breath of filtered noise with its own envelope (rising for `attack` of its length, then
  // falling) and a band that glides from freq to `to`. Gasps, sighs, whispers and gusts are made of it.
  breath({ dur = 0.4, vol = 0.2, freq = 1200, to = null, q = 2, attack = 0.2, delay = 0, pan = 0, bus = null } = {}) {
    const dest = this.out(pan, bus);
    if (!dest) return;
    const c = this.ctx;
    const t = c.currentTime + delay;
    const len = Math.ceil(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.max(0.01, dur * attack));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(dest);
    src.start(t);
  }

  // A voice: a buzz shaped by two vowel formants, its pitch gliding with a little wobble.
  voiced({ f = 140, to = null, dur = 0.4, vol = 0.5, formants = [700, 1150], attack = 0.08, delay = 0, pan = 0, vib = 0.02 } = {}) {
    const dest = this.out(pan);
    if (!dest) return;
    const c = this.ctx;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    if (vib) {
      const l = c.createOscillator();
      l.frequency.value = 5.5 + Math.random() * 2;
      const lg = c.createGain();
      lg.gain.value = f * vib;
      l.connect(lg).connect(o.frequency);
      l.start(t);
      l.stop(t + dur + 0.05);
    }
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.max(0.01, dur * attack));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(dest);
    formants.forEach((ff, i) => {
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = ff;
      bp.Q.value = 4;
      const fg = c.createGain();
      fg.gain.value = i ? 0.5 : 1;
      o.connect(bp).connect(fg).connect(g);
    });
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  // The characters' reactions. pitch: their voice (1 is middling; the imp is high, the knight low).
  voice(kind, pitch = 1, pan = 0, vol = 1) {
    const p = pitch;
    const fm = (a, b) => [a * Math.sqrt(p), b * Math.sqrt(p)];
    switch (kind) {
      case 'gasp': // a sharp breath in: a gun is pointing at them
        this.breath({ dur: 0.32, vol: 0.3 * vol, freq: 900 * p, to: 1700 * p, q: 2.5, attack: 0.85, pan });
        break;
      case 'sigh': // relief: a long breath out, with a little voice in it
        this.breath({ dur: 0.9, vol: 0.2 * vol, freq: 1100 * p, to: 500 * p, q: 1.8, attack: 0.12, pan });
        this.voiced({ f: 150 * p, to: 105 * p, dur: 0.6, vol: 0.35 * vol, formants: fm(650, 1050), attack: 0.15, delay: 0.05, pan });
        break;
      case 'groan': // hurt
        this.voiced({ f: 125 * p, to: 88 * p, dur: 0.75, vol: 0.6 * vol, formants: fm(560, 920), attack: 0.06, pan, vib: 0.04 });
        this.breath({ dur: 0.5, vol: 0.1 * vol, freq: 700 * p, q: 1.5, attack: 0.1, pan });
        break;
      case 'cry': // slain
        this.voiced({ f: 240 * p, to: 110 * p, dur: 0.5, vol: 0.65 * vol, formants: fm(780, 1250), attack: 0.04, pan, vib: 0.03 });
        this.breath({ dur: 0.35, vol: 0.14 * vol, freq: 1400 * p, to: 600 * p, q: 1.5, attack: 0.05, pan });
        break;
      case 'laugh': // a low, dry chuckle
        for (let i = 0; i < 4; i++) {
          this.voiced({ f: (170 - i * 12) * p, to: (150 - i * 12) * p, dur: 0.11, vol: 0.5 * vol * (1 - i * 0.15), formants: fm(720, 1200), attack: 0.2, delay: i * 0.15, pan, vib: 0 });
          this.breath({ dur: 0.1, vol: 0.1 * vol, freq: 1500 * p, q: 1.5, attack: 0.15, delay: i * 0.15, pan });
        }
        break;
      case 'gulp': // nerves
        this.tone({ f: 340 * p, to: 170 * p, dur: 0.07, type: 'sine', vol: 0.08 * vol, pan });
        this.noise({ dur: 0.04, vol: 0.12 * vol, freq: 900 * p, q: 3, delay: 0.08, pan });
        break;
      case 'taunt': // a mocking "ha-HAH!"
        this.voiced({ f: 190 * p, to: 210 * p, dur: 0.13, vol: 0.45 * vol, formants: fm(760, 1250), attack: 0.15, pan, vib: 0 });
        this.voiced({ f: 260 * p, to: 170 * p, dur: 0.3, vol: 0.55 * vol, formants: fm(800, 1300), attack: 0.1, delay: 0.17, pan, vib: 0.01 });
        break;
      case 'pray': // a murmured prayer: low syllables, the vowels shifting
        for (let i = 0; i < 7; i++) {
          const a = [480, 600, 380, 700][i % 4];
          this.voiced({ f: (118 + (i % 3) * 6) * p, to: (110 + (i % 2) * 8) * p, dur: 0.2 + Math.random() * 0.12, vol: 0.22 * vol, formants: fm(a, a * 1.9), attack: 0.3, delay: i * 0.27, pan, vib: 0 });
        }
        this.breath({ dur: 1.9, vol: 0.05 * vol, freq: 2400, q: 1.6, attack: 0.3, pan });
        break;
      case 'shrug': // "hmm?"
        this.voiced({ f: 140 * p, to: 205 * p, dur: 0.42, vol: 0.35 * vol, formants: fm(300, 900), attack: 0.25, pan, vib: 0 });
        break;
      default:
    }
  }

  // A ghost's cold gust through the crypt: the torches gutter.
  gust() {
    this.breath({ dur: 2.2, vol: 0.4, freq: 250, to: 900, q: 1.2, attack: 0.45, pan: -0.5 });
    this.breath({ dur: 2.0, vol: 0.3, freq: 400, to: 1400, q: 2, attack: 0.5, delay: 0.25, pan: 0.5 });
    this.tone({ f: 220, to: 196, dur: 2.2, type: 'sine', vol: 0.05, delay: 0.3 });
    this.tone({ f: 277, to: 262, dur: 2.2, type: 'sine', vol: 0.035, delay: 0.45 });
    for (let i = 0; i < 14; i++) this.noise({ dur: 0.015, vol: 0.12, freq: 3000 + Math.random() * 3000, q: 1.5, delay: 0.3 + Math.random() * 1.4, pan: Math.random() * 1.6 - 0.8 });
  }

  // A ghost whispering: a few hushed, hissing syllables.
  whisper(pan = 0) {
    let t = 0;
    const n = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const dur = 0.08 + Math.random() * 0.16;
      this.breath({ dur, vol: 0.09, freq: 2200 + Math.random() * 2600, to: 1800 + Math.random() * 3000, q: 4, attack: 0.3, delay: t, pan });
      t += dur + 0.02 + Math.random() * 0.06;
    }
  }

  // a candle going out
  snuff(pan = 0) {
    this.breath({ dur: 0.22, vol: 0.12, freq: 1300, to: 500, q: 1.2, attack: 0.1, pan });
  }

  // Time slows down: a deep swell, and the ears ringing after the shot.
  slowmo() {
    this.tone({ f: 70, to: 32, dur: 1.8, type: 'sine', vol: 0.45 });
    this.noise({ dur: 1.4, vol: 0.3, freq: 160, q: 0.8, type: 'lowpass' });
    this.tone({ f: 880, to: 860, dur: 2.4, type: 'sine', vol: 0.025, delay: 0.1 });
  }

  // A chain creaking: the slow stick-and-slip of iron on iron.
  creak(vol = 1, pan = 0, bus = null, delay = 0) {
    const dest = this.out(pan, bus);
    if (!dest) return;
    const c = this.ctx;
    const t = c.currentTime + delay;
    const dur = 0.5 + Math.random() * 0.7;
    const o = c.createOscillator();
    o.type = 'sawtooth';
    const f0 = 28 + Math.random() * 26;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.linearRampToValueAtTime(f0 * (0.6 + Math.random() * 0.9), t + dur);
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 700 + Math.random() * 900;
    bp.Q.value = 5;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.3 * vol, t + dur * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(bp).connect(g).connect(dest);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  // ---- the crypt itself, under everything else at the table ----
  // Wind moaning through the vault, a low drone, torches crackling, water dripping somewhere, now
  // and then a chain creaking, and your own heartbeat (see heart()).
  ambience(on) {
    if (!this.ctx) return;
    const c = this.ctx;
    if (on && !this.amb) {
      const t = c.currentTime;
      const bus = c.createGain();
      bus.gain.setValueAtTime(0.0001, t);
      bus.gain.exponentialRampToValueAtTime(1, t + 2.5);
      bus.connect(this.master);
      const nodes = [];
      const len = c.sampleRate * 4;
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      // wind: noise through a band that wanders slowly up and down, swelling and falling, in two places
      for (const [pan, f0, rate, v] of [[-0.55, 330, 0.061, 0.11], [0.55, 470, 0.043, 0.08]]) {
        const src = c.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const bp = c.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = f0;
        bp.Q.value = 1.6;
        const lfo = c.createOscillator();
        lfo.frequency.value = rate;
        const lfoG = c.createGain();
        lfoG.gain.value = f0 * 0.5;
        lfo.connect(lfoG).connect(bp.frequency);
        const g = c.createGain();
        g.gain.value = v;
        const swell = c.createOscillator();
        swell.frequency.value = rate * 1.9;
        const swellG = c.createGain();
        swellG.gain.value = v * 0.7;
        swell.connect(swellG).connect(g.gain);
        const p = c.createStereoPanner ? c.createStereoPanner() : c.createGain();
        if (p.pan) p.pan.value = pan;
        src.connect(bp).connect(g).connect(p).connect(bus);
        for (const n of [src, lfo, swell]) {
          n.start(t);
          nodes.push(n);
        }
      }
      // rain on the stone outside the windows: a soft, steady hiss (only in a storm)
      const rainBus = c.createGain();
      rainBus.gain.value = this.rainLevel ?? 1;
      rainBus.connect(bus);
      this.rainBus = rainBus;
      for (const [pan, v] of [[-0.35, 0.02], [0.35, 0.016]]) {
        const src = c.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        src.playbackRate.value = pan < 0 ? 1 : 0.93;
        const hp = c.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 2200;
        const lp = c.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 7500;
        const g = c.createGain();
        g.gain.value = v;
        const p = c.createStereoPanner ? c.createStereoPanner() : c.createGain();
        if (p.pan) p.pan.value = pan;
        src.connect(hp).connect(lp).connect(g).connect(p).connect(rainBus);
        src.start(t);
        nodes.push(src);
      }
      // a low drone: two deep tones a hair apart, beating slowly
      for (const [f, v] of [[55, 0.05], [55.35, 0.04], [82.6, 0.018]]) {
        const o = c.createOscillator();
        o.frequency.value = f;
        const g = c.createGain();
        g.gain.value = v;
        o.connect(g).connect(bus);
        o.start(t);
        nodes.push(o);
      }
      this.amb = { bus, nodes, crackle: t + 0.5, drip: t + 1.5, creak: t + 5 + Math.random() * 6, beat: 0, bpm: 0, beatVol: 0 };
      this.amb.timer = setInterval(() => this.ambTick(), 100);
      this.room(true);
    } else if (!on && this.amb) {
      this.room(false);
      const a = this.amb;
      this.amb = null;
      clearInterval(a.timer);
      const t = c.currentTime;
      a.bus.gain.cancelScheduledValues(t);
      a.bus.gain.setValueAtTime(Math.max(0.0001, a.bus.gain.value), t);
      a.bus.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
      for (const n of a.nodes) n.stop(t + 1.3);
      setTimeout(() => a.bus.disconnect(), 1500);
    }
  }

  // Your heart, under the crypt sounds: bpm 0 (or vol 0) stops it.
  heart(bpm, vol = 1) {
    if (!this.amb) return;
    this.amb.bpm = bpm;
    this.amb.beatVol = vol;
  }

  // Schedules the crypt's little sounds a moment ahead.
  ambTick() {
    const a = this.amb;
    if (!a || !this.ctx) return;
    const now = this.ctx.currentTime;
    const ahead = now + 0.3;
    const bus = a.bus;
    // torches crackling: little pops, now and then a quick run of them
    if (a.crackle < now) a.crackle = now;
    const pl = this.places;
    const torch = () => (pl?.torches?.length ? pl.torches[Math.floor(Math.random() * pl.torches.length)] : Math.random() * 1.4 - 0.7);
    while (a.crackle < ahead) {
      this.noise({ dur: 0.006 + Math.random() * 0.018, vol: (0.04 + Math.random() * 0.09) * (pl ? 1.6 : 1), freq: 2200 + Math.random() * 4000, q: 1.2, delay: a.crackle - now, pan: torch(), bus });
      a.crackle += Math.random() < 0.2 ? 0.015 + Math.random() * 0.05 : 0.09 + Math.random() * 0.55;
    }
    // water dripping somewhere in the dark, and its echo
    if (a.drip < ahead) {
      const f = 1300 + Math.random() * 1100;
      const pan = pl ? { x: Math.random() * 14 - 7, y: 0.3, z: Math.random() * 12 - 6 } : Math.random() * 1.6 - 0.8;
      const delay = Math.max(0, a.drip - now);
      this.tone({ f, to: f * 0.55, dur: 0.07, type: 'sine', vol: pl ? 0.09 : 0.05, delay, pan, bus });
      if (!pl) this.tone({ f, to: f * 0.55, dur: 0.07, type: 'sine', vol: 0.018, delay: delay + 0.19, pan: -pan, bus });
      a.drip = now + delay + 1.6 + Math.random() * 4.5;
    }
    // a chain creaking up in the vault
    if (a.creak < ahead) {
      const delay = Math.max(0, a.creak - now);
      const at = () => pl?.chain || Math.random() * 1.2 - 0.6;
      this.creak(pl ? 1.2 : 0.8, at(), bus, delay);
      if (Math.random() < 0.4) this.creak(pl ? 0.8 : 0.5, at(), bus, delay + 0.7);
      a.creak = now + 9 + Math.random() * 14;
    }
    // the heartbeat
    if (a.bpm > 0 && a.beatVol > 0.01) {
      if (a.beat < now) a.beat = now + 0.05;
      while (a.beat < ahead) {
        a.gap = Math.min(0.23, 18 / a.bpm);
        this.heartbeat(a.beatVol, a.beat - now, bus, a.gap);
        (a.beats ||= []).push(a.beat);
        if (a.beats.length > 4) a.beats.shift();
        a.beat += 60 / a.bpm;
      }
    } else a.beat = 0;
  }

  sniff(level) {
    const f = level === 'hot' ? 980 : level === 'warm' ? 640 : 330;
    for (let i = 0; i < 3; i++) this.tone({ f, dur: 0.09, type: 'sine', vol: 0.2, delay: i * 0.11 });
  }
}
