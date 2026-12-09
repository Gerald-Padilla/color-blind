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

  noise({ dur = 0.2, vol = 0.3, freq = 1200, q = 1, delay = 0, pan = 0 } = {}) {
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
    f.type = 'bandpass';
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
  sniff(level) {
    const f = level === 'hot' ? 980 : level === 'warm' ? 640 : 330;
    for (let i = 0; i < 3; i++) this.tone({ f, dur: 0.09, type: 'sine', vol: 0.2, delay: i * 0.11 });
  }
}
