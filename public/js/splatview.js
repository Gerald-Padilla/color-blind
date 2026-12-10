// Color Splat at the table: seats and characters, the splatter, pods, item tokens, the camera and
// the turn HUD. The server (splat-game.js) runs the rules; this only shows them and sends choices.
import * as THREE from 'three';
import { Character, CHARACTERS } from './characters.js';
import { TABLE } from './splatmap.js';

export const ITEM_INFO = {
  lens: { icon: '🔍', name: 'Peek Lens', desc: 'See whether the next pod is paint or a dud. Only you see it.' },
  sponge: { icon: '🧽', name: 'Sponge', desc: 'Wipe off a splat: get one clean star back.' },
  pump: { icon: '🌀', name: 'Pump', desc: 'Pop the next pod out without firing it. Everyone sees what it was.' },
  brush: { icon: '🖌️', name: 'Big Brush', desc: 'Your next paint hit wipes off 2 stars.' },
  glue: { icon: '🍯', name: 'Glue Pot', desc: 'Pick a player: they skip their next turn.' },
  swap: { icon: '🔄', name: 'Color Swap', desc: 'Flip the next pod: paint turns into a dud, a dud into paint.' },
  umbrella: { icon: '☂️', name: 'Umbrella', desc: 'Blocks the next paint pod that would hit you.' },
  spinner: { icon: '↩️', name: 'Spinner', desc: 'Reverse the turn order.' },
  magnet: { icon: '🧲', name: 'Magnet', desc: "Pull a random item out of another player's tray." },
};
const NEEDS_TARGET = new Set(['glue', 'magnet']);
const SEAT_R = 1.62;
const TOP = TABLE.h;
const PAINTS = ['#ff595e', '#ff924c', '#ffca3a', '#8ac926', '#2ec4b6', '#1982c4', '#6a4c93', '#f15bb5'];
const DUD = '#bfe9ff';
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
  g.fillStyle = '#fffaf0';
  g.beginPath();
  g.arc(64, 64, 60, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = 6;
  g.strokeStyle = '#1b1530';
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

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

// ---------------------------------------------------------------- the splatter
function makeSplatter() {
  const g = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: '#2b2d42', roughness: 0.4, metalness: 0.25 });
  const trim = new THREE.MeshStandardMaterial({ color: '#ffd60a', roughness: 0.35, metalness: 0.1 });
  const glass = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.05, transparent: true, opacity: 0.35 });
  const fill = new THREE.MeshStandardMaterial({ color: '#ff595e', roughness: 0.25 });
  const add = (geo, m, x, y, z, rx = 0) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.rotation.x = rx;
    mesh.castShadow = true;
    g.add(mesh);
    return mesh;
  };
  add(new THREE.BoxGeometry(0.17, 0.15, 0.44), dark, 0, 0, 0);
  add(new THREE.BoxGeometry(0.175, 0.04, 0.3), trim, 0, 0.02, 0.02);
  add(new THREE.BoxGeometry(0.08, 0.17, 0.09), dark, 0, -0.12, -0.1, 0.35);
  add(new THREE.CylinderGeometry(0.045, 0.06, 0.2, 14), trim, 0, 0.01, 0.31, Math.PI / 2);
  add(new THREE.TorusGeometry(0.05, 0.014, 8, 18), dark, 0, 0.01, 0.41);
  add(new THREE.SphereGeometry(0.13, 20, 14), glass, 0, 0.16, -0.06);
  const pods = add(new THREE.SphereGeometry(0.1, 16, 12), fill, 0, 0.14, -0.06);
  g.userData = { fill, pods, tip: new THREE.Vector3(0, 0.01, 0.44) };
  return g;
}

const POD_GEO = new THREE.CapsuleGeometry(0.045, 0.07, 6, 12);
const podMats = new Map();
function makePod(paint, color) {
  const key = paint ? color : 'dud';
  if (!podMats.has(key)) {
    podMats.set(key, paint
      ? new THREE.MeshStandardMaterial({ color, roughness: 0.25 })
      : new THREE.MeshStandardMaterial({ color: DUD, roughness: 0.05, transparent: true, opacity: 0.7 }));
  }
  const m = new THREE.Mesh(POD_GEO, podMats.get(key));
  m.castShadow = true;
  return m;
}

function makeUmbrella() {
  const g = new THREE.Group();
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.2, 8, 1, true), new THREE.MeshStandardMaterial({ color: '#ffd60a', roughness: 0.6, side: THREE.DoubleSide }));
  canopy.position.y = 0.48;
  const stripe = new THREE.Mesh(new THREE.ConeGeometry(0.425, 0.2, 8, 1, true, 0, Math.PI / 4), new THREE.MeshStandardMaterial({ color: '#ef476f', roughness: 0.6, side: THREE.DoubleSide }));
  stripe.position.y = 0.48;
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 8), new THREE.MeshStandardMaterial({ color: '#3b2f4a' }));
  stick.position.y = 0.25;
  g.add(canopy, stripe, stick);
  return g;
}

// ---------------------------------------------------------------- view
export class SplatView {
  constructor({ scene, camera, sfx, fx, ui, send }) {
    this.scene = scene;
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
    this.blaster = makeSplatter();
    this.blaster.position.set(0, TOP + 0.2, 0);
    this.group.add(this.blaster);
    this.blWant = { pos: new THREE.Vector3(0, TOP + 0.2, 0), quat: new THREE.Quaternion(), wobble: 0 };
    this.label = labelSprite(400, 128, 1.4);
    this.label.position.set(0, TOP + 0.85, 0);
    this.label.visible = false;
    this.group.add(this.label);
    this.raycaster = new THREE.Raycaster();
    this._dummy = new THREE.Object3D();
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
      }
      this.targeting = null;
    }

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

    this.blaster.userData.fill.color.set(s.turn ? this.charOf(s.turn).color : '#ffffff');
    this.blaster.userData.pods.visible = s.left > 0;
    this.blaster.scale.setScalar(s.brush ? 1.3 : 1);
    if (s.turn !== prevTurn) this.onTurn(s.turn);
    if (room.phase === 'results' && room.result?.winner) {
      const w = this.seats.get(room.result.winner);
      if (w && !w.cheered) {
        w.cheered = true;
        w.ch.flinch('cheer');
        this.focus = w.root.position.clone().setY(1.2);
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
    const umbrella = makeUmbrella();
    umbrella.position.y = ch.headY + 0.05;
    umbrella.visible = false;
    root.add(umbrella);
    const glue = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 10), new THREE.MeshStandardMaterial({ color: '#f4a261', roughness: 0.15, transparent: true, opacity: 0.85 }));
    glue.scale.set(1, 0.22, 0.8);
    glue.position.set(0, TOP + 0.02, 0.42);
    glue.visible = false;
    root.add(glue);
    this.group.add(root);
    return { id, char, ch, root, tag, umbrella, glue, tokens: [], tagKey: '', angle: 0 };
  }

  removeSeat(seat) {
    for (const t of seat.tokens) t.mesh.removeFromParent();
    seat.ch.dispose();
  }

  drawTag(seat, id) {
    const s = this.s;
    const info = this.info(id);
    const hp = s.hp[id] || 0;
    const icons = `${s.umbrella.includes(id) ? '☂️' : ''}${s.glued.includes(id) ? '🍯' : ''}`;
    const key = `${info?.name}|${hp}|${s.max}|${icons}|${s.turn === id}|${info?.connected}`;
    if (key === seat.tagKey) return;
    seat.tagKey = key;
    seat.tag.visible = id !== this.me;
    const cv = seat.tag.userData.cv;
    const g = cv.getContext('2d');
    g.clearRect(0, 0, cv.width, cv.height);
    const turn = s.turn === id;
    g.fillStyle = hp > 0 ? 'rgba(27,21,48,0.82)' : 'rgba(60,60,70,0.7)';
    roundRect(g, 6, 6, cv.width - 12, cv.height - 12, 24);
    g.fill();
    if (turn) {
      g.lineWidth = 8;
      g.strokeStyle = '#ffd60a';
      g.stroke();
    }
    g.textAlign = 'center';
    g.fillStyle = '#ffffff';
    g.font = 'bold 38px system-ui, sans-serif';
    g.fillText(`${(info?.name || '').slice(0, 12)}${info && !info.connected && !info.bot ? ' 💤' : ''}`, cv.width / 2, 52);
    g.font = '34px system-ui, sans-serif';
    let stars = '';
    for (let i = 0; i < s.max; i++) stars += i < hp ? '★' : '☆';
    g.fillStyle = hp > 0 ? '#ffd60a' : '#9aa0a6';
    g.fillText(hp > 0 ? stars : 'PAINTED!', cv.width / 2 - (icons ? 26 : 0), 100);
    if (icons) {
      g.font = `30px ${EMOJI_FONT}`;
      g.fillText(icons, cv.width / 2 + 84, 100);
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
      case 'splat:load': return this.showLoad(d);
      case 'splat:fire': return this.startAim(d);
      case 'splat:result': return this.showResult(d);
      case 'splat:item': return this.showItem(d);
      case 'splat:skip':
        this.ui.feed(`🍯 <b>${esc(this.name(d.id))}</b> ${d.id === this.me ? 'are' : 'is'} stuck in glue: turn skipped`);
        this.seats.get(d.id)?.ch.flinch('hit');
        return this.sfx.lock(true);
      case 'splat:timeout':
        return this.ui.feed(`⏰ Time's up! The splatter went off in <b>${esc(this.name(d.id))}</b>'s hands`);
      default:
    }
  }

  onTurn(id) {
    this.targeting = null;
    if (!id) return;
    const seat = this.seats.get(id);
    if (seat) this.blWant.quat.setFromEuler(new THREE.Euler(0, Math.atan2(seat.root.position.x, seat.root.position.z), 0));
    this.blWant.pos.set(0, TOP + 0.2, 0);
    this.focus = null;
    if (id === this.me && this.room?.phase === 'play') {
      this.sfx.beep(true);
      this.ui.banner('Your turn!', 'Use items if you like, then splat someone.', 1800);
    }
  }

  showLoad(d) {
    const pods = [];
    const n = d.paint + d.dud;
    for (let i = 0; i < n; i++) {
      const paint = i < d.paint;
      const m = makePod(paint, PAINTS[(i * 3 + this.round) % PAINTS.length]);
      const a = (i / n) * Math.PI * 2;
      m.position.set(Math.cos(a) * 0.5, TOP + 0.08, Math.sin(a) * 0.5);
      m.scale.setScalar(0.01);
      this.group.add(m);
      pods.push(m);
    }
    this.drawLabel(`🎨 ${d.paint} paint  ·  💧 ${d.dud} dud${d.dud === 1 ? '' : 's'}`);
    this.label.visible = true;
    pods.forEach((m, i) => this.tween(0.35, (k) => m.scale.setScalar(Math.max(0.01, smooth(k) * 1.4)), null, i * 0.07));
    pods.forEach((m, i) => {
      const from = m.position.clone();
      const to = new THREE.Vector3(0, TOP + 0.36, -0.06);
      this.tween(0.32, (k) => {
        m.position.lerpVectors(from, to, smooth(k));
        m.position.y += Math.sin(k * Math.PI) * 0.3;
        m.scale.setScalar(1.4 * (1 - k * 0.7));
      }, () => {
        m.removeFromParent();
        this.sfx.lock(true);
      }, 2.0 + i * 0.12);
    });
    this.tween(0.1, null, () => { this.label.visible = false; }, 2.2 + n * 0.12);
    this.ui.feed(`🎨 Loaded: <b>${d.paint}</b> paint, <b>${d.dud}</b> dud${d.dud === 1 ? '' : 's'}`);
    const mine = d.dealt?.[this.me];
    if (mine && mine.length) this.ui.toast(`You got ${mine.map((it) => `${ITEM_INFO[it].icon} ${ITEM_INFO[it].name}`).join(' and ')}`);
    this.sfx.start();
    this.busyUntil = performance.now() + 600;
  }

  drawLabel(text) {
    const cv = this.label.userData.cv;
    const g = cv.getContext('2d');
    g.clearRect(0, 0, cv.width, cv.height);
    g.fillStyle = 'rgba(255,250,240,0.95)';
    roundRect(g, 6, 14, cv.width - 12, cv.height - 28, 40);
    g.fill();
    g.lineWidth = 6;
    g.strokeStyle = '#1b1530';
    g.stroke();
    g.fillStyle = '#1b1530';
    let size = 44;
    g.font = `bold ${size}px system-ui, ${EMOJI_FONT}`;
    while (size > 20 && g.measureText(text).width > cv.width - 56) {
      size -= 2;
      g.font = `bold ${size}px system-ui, ${EMOJI_FONT}`;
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

  // The shooter picks up the splatter and aims.
  startAim(d) {
    const by = this.seats.get(d.by);
    if (!by) return;
    const self = d.by === d.at;
    const p = by.root.position;
    const inward = new THREE.Vector3(-p.x, 0, -p.z).normalize();
    const target = this.headPoint(d.at);
    if (self) this.blWant.pos.copy(p).addScaledVector(inward, 0.5).setY(by.ch.headY + 0.02);
    else this.blWant.pos.copy(p).addScaledVector(inward, 0.58).setY(1.12);
    this._dummy.position.copy(this.blWant.pos);
    this._dummy.lookAt(target);
    this.blWant.quat.copy(this._dummy.quaternion);
    this.blWant.wobble = 1;
    by.ch.setAiming(true);
    this.aim = { by: d.by, at: d.at };
    this.focus = target.clone();
    this.pending.add(d.at);
    this.sfx.tone({ f: 180, to: 520, dur: 0.9, type: 'sawtooth', vol: 0.06 });
    if (d.at === this.me && !self) this.ui.toast(`😱 ${this.name(d.by)} is aiming at you!`);
  }

  showResult(d) {
    const by = this.seats.get(d.by);
    const at = this.seats.get(d.at);
    this.blWant.wobble = 0;
    if (!by || !at) return;
    const color = d.paint ? this.charOf(d.by).color : DUD;
    const from = this.blaster.localToWorld(this.blaster.userData.tip.clone());
    const to = this.headPoint(d.at);
    const pod = makePod(d.paint, color);
    pod.position.copy(from);
    this.group.add(pod);
    this.sfx.shoot();
    this.tween(0.24, (k) => {
      pod.position.lerpVectors(from, to, k);
      pod.position.y += Math.sin(k * Math.PI) * 0.12;
    }, () => {
      pod.removeFromParent();
      this.pending.delete(d.at);
      if (d.paint && !d.blocked) {
        at.ch.splat(color, 4 + d.dmg * 3, by.root.position.clone().setY(1.2));
        at.ch.flinch('hit');
        this.fx.burst(to, color, 26, 3.2);
        this.sfx.splat(1.2);
        if (d.at === this.me) this.shake = 0.5;
        if (d.out) {
          at.ch.setOut(true);
          this.sfx.caught();
        }
      } else if (d.blocked) {
        this.fx.burst(to.clone().setY(to.y + 0.3), '#ffd60a', 20, 2.6);
        this.sfx.pop();
      } else {
        this.fx.burst(to, DUD, 14, 1.8);
        this.sfx.poof();
        if (d.self) at.ch.flinch('dud');
      }
    });
    // what happened, for the feed
    const shooter = `<b>${esc(this.name(d.by))}</b>`;
    const victim = d.self ? (d.by === this.me ? 'yourself' : 'themselves') : `<b>${esc(this.name(d.at))}</b>`;
    let msg;
    if (!d.paint) msg = d.self ? `💧 ${shooter} splatted ${victim}: a dud! ${d.by === this.me ? 'You go' : 'They go'} again` : `💧 ${shooter} splatted ${victim}: a dud`;
    else if (d.blocked) msg = `☂️ ${shooter} splatted ${victim}, but the umbrella caught it`;
    else msg = `🎨 ${shooter} splatted ${victim}${d.big ? ' with the Big Brush' : ''}${d.dmg > 1 ? ` (−${d.dmg} ★)` : ''}${d.out ? ': painted out!' : ''}`;
    setTimeout(() => this.ui.feed(msg), 260);
    // put the splatter back
    this.tween(0.1, null, () => {
      by.ch.setAiming(false);
      this.aim = null;
      this.blWant.pos.set(0, TOP + 0.2, 0);
      this.focus = null;
    }, 1.0);
    this.busyUntil = performance.now() + 1200;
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
    this.sfx.pick();
    const who = `<b>${esc(this.name(d.by))}</b>`;
    const tgt = d.target ? `<b>${esc(this.name(d.target))}</b>` : '';
    let msg = `${info.icon} ${who} used the ${info.name}`;
    switch (d.item) {
      case 'lens':
        if (d.by !== this.me) msg = `🔍 ${who} peeked at the next pod`;
        break;
      case 'sponge':
        for (let i = 0; i < 6 && seat.ch.blobs.length; i++) seat.ch.blobs.pop().removeFromParent();
        this.fx.burst(this.headPoint(d.by), '#ffffff', 16, 1.6);
        msg = `🧽 ${who} wiped off a splat (+1 ★)`;
        break;
      case 'pump': {
        msg = `🌀 ${who} pumped out a ${d.paint ? '<b>paint</b> pod 🎨' : '<b>dud</b> 💧'}`;
        const pod = makePod(d.paint, d.paint ? PAINTS[this.round % PAINTS.length] : DUD);
        const a = this.blaster.position.clone();
        pod.position.copy(a);
        this.group.add(pod);
        const end = new THREE.Vector3(a.x + (Math.random() - 0.5) * 0.6, TOP + 0.06, a.z + (Math.random() - 0.5) * 0.6);
        this.tween(0.6, (k) => {
          pod.position.lerpVectors(a, end, k);
          pod.position.y += Math.sin(k * Math.PI) * 0.5;
          pod.rotation.x = k * 6;
        }, () => {
          this.fx.burst(end, d.paint ? PAINTS[this.round % PAINTS.length] : DUD, 12, 1.4);
          this.tween(0.1, null, () => pod.removeFromParent(), 1.2);
        });
        this.blWant.wobble = 0.6;
        this.tween(0.1, null, () => { this.blWant.wobble = 0; }, 0.5);
        break;
      }
      case 'brush':
        msg = `🖌️ ${who} loaded the Big Brush: the next paint hit wipes off 2 ★`;
        break;
      case 'glue':
        msg = `🍯 ${who} glued ${tgt}: they skip their next turn`;
        break;
      case 'swap':
        msg = `🔄 ${who} swapped the next pod`;
        this.blWant.wobble = 1;
        this.tween(0.1, null, () => { this.blWant.wobble = 0; }, 0.7);
        break;
      case 'umbrella':
        msg = `☂️ ${who} put an umbrella up`;
        break;
      case 'spinner':
        msg = `↩️ ${who} reversed the turn order`;
        break;
      case 'magnet':
        msg = `🧲 ${who} pulled ${d.took ? `a ${ITEM_INFO[d.took].icon} ${ITEM_INFO[d.took].name}` : 'an item'} from ${tgt}`;
        break;
      default:
    }
    this.ui.feed(msg);
    this.busyUntil = performance.now() + 500;
  }

  // ---------------------------------------------------------------- per frame
  tween(dur, step, end, delay = 0) {
    this.tweens.push({ t: -delay, dur, step, end });
  }

  update(dt, t) {
    if (!this.active) return;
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

    // splatter: glide to where it's wanted, with a nervous wobble while charging
    const b = this.blaster;
    const kk = 1 - Math.exp(-dt * 9);
    b.position.lerp(this.blWant.pos, kk);
    b.quaternion.slerp(this.blWant.quat, kk);
    if (this.blWant.wobble) {
      b.position.y += Math.sin(t * 40) * 0.006 * this.blWant.wobble;
      b.rotateZ(Math.sin(t * 33) * 0.04 * this.blWant.wobble);
    } else if (!this.aim) b.position.y = this.blWant.pos.y + Math.sin(t * 2) * 0.015;

    // everyone looks at the action: the target being aimed at, else whoever's turn it is
    const turnSeat = this.s?.turn ? this.seats.get(this.s.turn) : null;
    const look = this.focus || (turnSeat ? turnSeat.ch.head.getWorldPosition(new THREE.Vector3()) : null);
    for (const [id, seat] of this.seats) {
      if (look && !(seat === turnSeat && !this.focus)) seat.ch.lookAt(look);
      else seat.ch.lookAhead();
      seat.ch.update(dt, t);
      if (seat.umbrella.visible) seat.umbrella.rotation.y += dt * 0.6;
      if (id === this.me) seat.tag.visible = false;
    }
    this.updateTimerHud();
  }

  // Camera: over your own shoulder if you're at the table, else a slow orbit.
  updateCamera(camera, dt, t) {
    const mine = this.seats.get(this.me);
    const want = new THREE.Vector3();
    const look = new THREE.Vector3(0, 0.5, 0);
    // 0 on wide screens, 1 on a phone held upright: pull back and widen the lens so the whole table fits
    const tall = Math.max(0, Math.min(1, (1.25 - camera.aspect) / 0.75));
    // a narrower lens at the table: less stretching of the characters near the camera
    const fov = Math.round(55 + tall * 20);
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    if (mine) {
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
    const k = this.snapCam ? 1 : 1 - Math.exp(-dt * 4);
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
    this.sendItem(tg.slot, id);
  }

  sendItem(slot, target) {
    const item = this.s.items[this.me]?.[slot];
    this.busyUntil = performance.now() + 900;
    this.send.item(slot, target, (res) => {
      if (!res || !res.ok) {
        this.busyUntil = 0;
        if (res?.error) this.ui.toast(res.error);
        return this.renderHud();
      }
      if (item === 'lens' && res.peek) {
        const paint = res.peek === 'paint';
        this.ui.banner(paint ? '🎨 Next pod: PAINT' : '💧 Next pod: DUD', 'Only you can see this.', 2600);
      }
    });
    this.renderHud();
  }

  onKey(e) {
    if (!this.active || this.room?.phase !== 'play' || e.repeat || this.ui?.menuOpen) return;
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const m = /^Digit([1-6])$/.exec(e.code);
    if (m) {
      e.preventDefault();
      this.useSlot(Number(m[1]) - 1);
    } else if (e.code === 'KeyS') this.fire(this.me);
    else if (e.code === 'Escape' && this.targeting) {
      this.targeting = null;
      this.renderHud();
    }
  }

  // ---------------------------------------------------------------- HUD
  buildHud() {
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

    // pods left
    const lp = s.loaded.paint - s.spent.paint;
    const ld = s.loaded.dud - s.spent.dud;
    const flags = [];
    if (s.swapped) flags.push('<span class="flag swap">🔄 next pod swapped</span>');
    if (s.brush) flags.push('<span class="flag brush">🖌️ Big Brush ready</span>');
    $('splatPods').innerHTML = `<span class="pl">In the splatter</span><span class="pc paint">🎨 ${Math.max(0, lp)}</span><span class="pc dud">💧 ${Math.max(0, ld)}</span><span class="dir" title="Turn order">${s.dir > 0 ? '↻' : '↺'}</span>${flags.join('')}`;

    // everyone at the table
    $('splatSeats').innerHTML = s.seats.map((id) => {
      const info = this.info(id);
      const c = this.charOf(id);
      const hp = s.hp[id] || 0;
      let stars = '';
      for (let i = 0; i < s.max; i++) stars += `<i class="${i < hp ? 'on' : ''}">★</i>`;
      const st = `${s.umbrella.includes(id) ? '☂️' : ''}${s.glued.includes(id) ? '🍯' : ''}`;
      const items = (s.items[id] || []).map((it) => ITEM_INFO[it]?.icon || '').join('');
      return `<li class="${s.turn === id ? 'turn' : ''} ${hp > 0 ? '' : 'out'} ${id === me ? 'me' : ''}" style="--c:${c.color}">
        <span class="em">${c.emoji}</span><span class="nm">${esc(info?.name || '?')}${info?.bot ? ' <small>BOT</small>' : ''}${id === me ? ' <small>YOU</small>' : ''}</span>
        <span class="st">${hp > 0 ? stars : '💥'}</span><span class="fx">${st}</span><span class="its" title="Items">${items}</span></li>`;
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
    else if (!(s.hp[me] > 0)) prompt = '💥 You are painted out this round. Watch the rest!';
    else if (s.turn === me) {
      if (this.targeting) {
        const info = ITEM_INFO[this.targeting.item];
        prompt = `${info.icon} ${info.name}: pick a player`;
        targets = others.map((id) => this.targetBtn(id, '')).join('') + '<button class="tgt cancel" data-target="cancel">Cancel<kbd>Esc</kbd></button>';
      } else {
        prompt = can ? 'Your turn: use items, then splat someone' : 'Your turn…';
        targets = `<button class="tgt self" data-target="${me}" ${can ? '' : 'disabled'}>🎯 Splat yourself<kbd>S</kbd></button>` + others.map((id) => this.targetBtn(id, can ? '' : 'disabled')).join('');
      }
    } else if (s.turn) prompt = `${this.charOf(s.turn).emoji} ${esc(this.name(s.turn))} is deciding…`;
    else prompt = '🎨 Loading the splatter…';
    $('splatPrompt').innerHTML = prompt;
    $('splatTargets').innerHTML = targets;
    $('splatBar').classList.toggle('mine', s.turn === me && play);
    $('splatBar').classList.toggle('hidden', !play);
  }

  targetBtn(id, dis) {
    const c = this.charOf(id);
    const um = this.s.umbrella.includes(id) ? ' ☂️' : '';
    return `<button class="tgt" data-target="${id}" style="--c:${c.color}" ${dis}>${c.emoji} ${esc(this.name(id))}${um}</button>`;
  }
}
