// Tiny synthesized sound effects (no audio files needed).
export class Sfx {
  constructor() {
    this.ctx = null;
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

  out(pan = 0) {
    if (!this.ctx) return null;
    if (pan && this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      p.connect(this.master);
      return p;
    }
    return this.master;
  }

  tone({ f = 440, to = null, dur = 0.15, type = 'sine', vol = 0.3, delay = 0, pan = 0 } = {}) {
    const dest = this.out(pan);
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

  noise({ dur = 0.2, vol = 0.3, freq = 1200, q = 1, delay = 0, pan = 0, type = 'bandpass' } = {}) {
    const dest = this.out(pan);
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
  gunshot(vol = 1, pan = 0) {
    this.noise({ dur: 0.45, vol: 0.9 * vol, freq: 1100, q: 0.3, pan });
    this.noise({ dur: 0.9, vol: 0.85 * vol, freq: 220, q: 0.7, type: 'lowpass', pan });
    this.tone({ f: 120, to: 30, dur: 0.5, type: 'sine', vol: 0.6 * vol, pan });
    this.noise({ dur: 0.55, vol: 0.22 * vol, freq: 520, q: 0.4, delay: 0.17, pan: -pan });
    this.noise({ dur: 0.7, vol: 0.11 * vol, freq: 380, q: 0.4, delay: 0.36, pan });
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
  heartbeat(vol = 1) {
    this.tone({ f: 62, to: 40, dur: 0.15, type: 'sine', vol: 0.55 * vol });
    this.tone({ f: 56, to: 36, dur: 0.17, type: 'sine', vol: 0.4 * vol, delay: 0.23 });
  }
  ricochet() {
    this.noise({ dur: 0.08, vol: 0.4, freq: 2600, q: 1 });
    this.tone({ f: 3300, to: 800, dur: 0.42, type: 'triangle', vol: 0.1, delay: 0.02 });
  }
  drink() { for (let i = 0; i < 3; i++) this.tone({ f: 330 - i * 30, to: 170, dur: 0.09, type: 'sine', vol: 0.22, delay: i * 0.13 }); }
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

  sniff(level) {
    const f = level === 'hot' ? 980 : level === 'warm' ? 640 : 330;
    for (let i = 0; i < 3; i++) this.tone({ f, dur: 0.09, type: 'sine', vol: 0.2, delay: i * 0.11 });
  }
}
