// Color Blind — client entry point.
import * as THREE from 'three';
import { buildWorld, mapName } from './world.js';
import { Avatar, POSES, HUE_COLORS, collisionExtents, makeBlaster, setAvatarPBR } from './avatar.js';
import { RoomEnvironment } from '/vendor/three/examples/jsm/environments/RoomEnvironment.js';
import { Input } from './input.js';
import { Painter } from './painter.js';
import { FX } from './fx.js';
import { Sfx } from './audio.js';
import { UI } from './ui.js';
import { thingDef, thingName } from './things.js';
import { setCharacterPBR, characterThumbs } from './characters.js';
import { SplatView } from './splatview.js';
import { Chat } from './chat.js';
import { FaceCam } from './facecam.js';
import { Post } from './post.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r2 = (n) => Math.round(n * 100) / 100;
const normAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const lerpAngle = (a, b, k) => a + normAngle(b - a) * k;
const safe = (fn, fallback = null) => { try { return fn(); } catch { return fallback; } };

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------
const canvas = $('scene');
const input = new Input(canvas);
const isTouch = input.isTouch;
if (isTouch) document.body.classList.add('touch');
const lowSpec = isTouch;

const DPR = window.devicePixelRatio || 1;
// Antialiasing is skipped on phones and high-DPI screens, where it costs a lot and shows little.
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowSpec && DPR < 1.5, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(DPR, 1.5));
renderer.setSize(innerWidth, innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.outputColorSpace = THREE.SRGBColorSpace;
// Gentle tone mapping that keeps colours true (hiders match paint to the scenery).
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.05;
// Computers get physically based materials, soft shadows and soft environment light; phones keep
// the cheaper shading.
const pbr = !lowSpec;
setAvatarPBR(pbr);
setCharacterPBR(pbr);
renderer.shadowMap.type = pbr ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;

const scene = new THREE.Scene();
if (pbr) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;
  pmrem.dispose();
}
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 400);
// Bloom, focus blur, vignette and grain at the Black Roulette table (computers on high graphics).
const post = pbr ? new Post(renderer) : null;
let postOn = false;
scene.add(camera);
let world = buildWorld(scene, 'courtyard', { lowSpec });
const fx = new FX(scene);
const sfx = new Sfx();

const viewBlaster = makeBlaster('#ffffff');
// Held close to the eye and scaled down to match (it looks the same), so it never pokes into a wall
// or a prop when the seeker stands right next to one.
const VIEW_K = 0.3;
viewBlaster.position.set(0.36, -0.34, -0.8).multiplyScalar(VIEW_K);
viewBlaster.rotation.set(0.06, Math.PI + 0.12, 0);
viewBlaster.scale.setScalar(0.7 * VIEW_K);
viewBlaster.visible = false;
camera.add(viewBlaster);

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
});

const store = {
  get: (k) => safe(() => localStorage.getItem(k)),
  set: (k, v) => safe(() => localStorage.setItem(k, v)),
  sget: (k) => safe(() => sessionStorage.getItem(k)),
  sset: (k, v) => safe(() => sessionStorage.setItem(k, v)),
  sdel: (k) => safe(() => sessionStorage.removeItem(k)),
};

// Graphics quality: "high" (shadows, sharp) or "low" (no shadows, lower resolution).
// Slow devices drop to low automatically unless the player picked a setting.
const gfxChoice = new URLSearchParams(location.search).get('gfx') || store.get('hs:gfx');
let gfx = gfxChoice === 'low' ? 'low' : 'high';
const perf = { acc: 0, n: 0, warm: 0, auto: !gfxChoice, slow: 0, res: 1, fast: 0, hold: 0, back: 8, raisedAt: -99 };
// Resolution ceiling per quality; "perf.res" scales it down automatically when frames are slow.
const maxRes = () => (gfx === 'low' ? Math.min(DPR, 1) * 0.8 : Math.min(DPR, lowSpec ? 1.25 : 1.5));
// Changing the resolution reallocates the canvas (a visible hitch), so it's only done when the
// pixel ratio really changes, and once (setPixelRatio resizes the canvas itself).
let resNow = 0;
function applyRes() {
  const pr = Math.round(Math.max(0.5, maxRes() * perf.res) * 100) / 100;
  if (pr === resNow) return;
  resNow = pr;
  renderer.setPixelRatio(pr);
}
function applyGfx() {
  const low = gfx === 'low';
  world.sun.castShadow = !low && world.sunShadow !== false;
  if (world.keyLight) world.keyLight.castShadow = !low;
  world.quality?.(!low); // (the crypt: mirrored puddles and the table candles' shadows)
  // dark maps (the crypt) turn the soft room light almost off
  if (scene.environment) scene.environmentIntensity = world.envI ?? 0.5;
  renderer.toneMappingExposure = world.exposure ?? 1.05;
  applyRes();
  const b = $('mGfx');
  if (b) b.textContent = `Graphics: ${low ? 'low (faster)' : 'high'}`;
}
// Dynamic resolution: drop sharpness when frames take longer than ~26 ms, raise it again when
// there's headroom for a while. A device on the edge would otherwise flip up and down every
// second or two (a hitch each time), so after a drop it waits before trying again, and longer
// each time a raise had to be taken straight back. If that isn't enough, switch to low.
function watchPerf(frameSecs) {
  perf.warm += frameSecs;
  if (perf.warm < 3 || document.hidden) return; // ignore shader warm-up and background tabs
  perf.acc += Math.min(frameSecs, 0.25);
  perf.n++;
  if (perf.acc < 1.5) return;
  const avg = perf.acc / perf.n;
  perf.acc = 0;
  perf.n = 0;
  if (avg > 0.026 && perf.res > 0.6) {
    perf.res = Math.max(0.6, perf.res - 0.15);
    applyRes();
    if (perf.warm - perf.raisedAt < 10) perf.back = Math.min(60, perf.back * 2);
    perf.hold = perf.warm + perf.back;
    perf.fast = 0;
  } else if (avg < 0.017 && perf.res < 1) {
    if (++perf.fast >= 2 && perf.warm >= perf.hold) {
      perf.res = Math.min(1, perf.res + 0.1);
      applyRes();
      perf.fast = 0;
      perf.raisedAt = perf.warm;
    }
  } else perf.fast = 0;
  perf.slow = avg > 0.034 && perf.res <= 0.6 ? perf.slow + 1 : 0;
  if (perf.slow >= 3 && perf.auto && gfx !== 'low') {
    gfx = 'low';
    perf.res = 1;
    applyGfx();
    toastLater('Switched to low graphics for smoother play (change it in the menu).');
  }
}
let toastLater = () => {};
applyGfx();
warmShaders();
let clientId = store.get('hs:cid');
if (!clientId) {
  clientId = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
  store.set('hs:cid', clientId);
}

// stand, crouch, kneel, sit, floor, ball, lie, prone, star, reach
const JUMP_SPEED = 10.5; // ~2.3 m high: enough to hop onto counters, stalls and crates
// Prop Blind
const PROP_SPEED = 6.4; // slower than seekers (7.6) so they can be caught, far quicker than Color Blind hiders
const BURST_COPIES = 4; // copies a hider bursts into
const SHOT_HIT_MS = 250; // seeker reload after a hit
const SHOT_MISS_MS = 750; // ...and after a miss or a decoy
const INTERP_MS = 130; // other players are drawn this far in the past, so they move at an even pace
const CHANGE_MS = 5000; // during the hunt, how often a hider can turn into something else
const REACH = 4.5; // how far from the hider a thing can be copied
const PROP_CLIP = 0.75; // the solid part of a thing (the rest may sink into walls and furniture)

const S = {
  me: null,
  code: null,
  room: null,
  invite: null,
  players: new Map(), // id -> { info, av, tgt, dripT }
  pendingPaint: new Map(),
  mode: 'none', // walk | blind | paint | spectate
  pos: new THREE.Vector3(),
  vel: new THREE.Vector3(),
  yaw: 0,
  pitch: 0.28,
  fpPitch: 0,
  facing: 0,
  camDist: 4.4,
  camCur: 4.4,
  pose: 0,
  onGround: true,
  moving: false,
  jumpQueued: false,
  specPos: new THREE.Vector3(0, 12, 18),
  nextShot: 0,
  shotDur: 1,
  nextSniff: 0,
  nextTaunt: 0,
  lastSend: 0,
  lastBeep: -1,
  dripT: 0,
  paintDirty: false,
  paintTimer: null,
  // Prop Blind
  shape: null, // key of the thing I am (null = mannequin)
  lock: false,
  nextChange: 0,
  flyIn: new Set(), // decoy ids that should fly out of a hider (a burst)
  camY: null,
  camT: new THREE.Vector3(),
  camTSet: false,
  target: null,
  decoys: new Map(), // id -> { group, world }
  cling: null, // stuck flat to a surface: { point, n, up, spin, q, center }
  aiming: false, // choosing where to stick
  aimSpin: 0,
  aimFit: null,
  camSide: 0, // over-the-shoulder offset while aiming
};

const meInfo = () => (S.room ? S.room.players.find((p) => p.id === S.me) : null);
const myRole = () => meInfo()?.role || 'none';
const inRound = () => !!S.room && (S.room.phase === 'hide' || S.room.phase === 'seek');
const amSeeker = () => inRound() && myRole() === 'seeker' && !!meInfo()?.alive;
const amHiderAlive = () => inRound() && myRole() === 'hider' && !!meInfo()?.alive;
const firstPerson = () => amSeeker() && S.mode !== 'spectate' && S.mode !== 'paint';
const remaining = () => (S.room && S.room.phaseEnd ? Math.max(0, (S.room.phaseEnd - (Date.now() + S.offset)) / 1000) : 0);
const myAvatar = () => S.players.get(S.me)?.av;
const nameOf = (id) => S.room?.players.find((p) => p.id === id)?.name || 'Someone';
const propGame = () => S.room?.settings?.game === 'prop';
const splatGame = () => S.room?.settings?.game === 'splat';
// Black Roulette: the table takes over the camera, controls and HUD while a game is on.
const atTable = () => splatGame() && !!S.room?.splat && ['play', 'results', 'final'].includes(S.room.phase);
const amPropHider = () => propGame() && amHiderAlive();

// Seekers (first person) use a fixed square box, 0.6 m across: it doesn't swing into walls as they
// look around, and keeps the eye far enough from walls and props that you can't see through them.
const SEEKER_HALF = 0.3;

// Collision box and height for the mannequin in a pose, or for a thing (Prop Blind).
function extentsFor(pose, facing, shape) {
  if (firstPerson()) return [SEEKER_HALF, SEEKER_HALF];
  const def = shape && thingDef(shape);
  if (!def) return collisionExtents(pose, facing);
  const c = Math.abs(Math.cos(facing));
  const s = Math.abs(Math.sin(facing));
  const hx = (def.size[0] / 2) * PROP_CLIP;
  const hz = (def.size[1] / 2) * PROP_CLIP;
  return [Math.max(0.04, hx * c + hz * s), Math.max(0.04, hx * s + hz * c)];
}
function heightFor(pose, shape) {
  const def = shape && thingDef(shape);
  return def ? def.size[2] : POSES[pose].h;
}

// ---------------------------------------------------------------------------
// UI + networking
// ---------------------------------------------------------------------------
const socket = io({ transports: ['websocket', 'polling'] });

const ui = new UI({
  create: (name) => request('room:create', { name, clientId }),
  join: (code, name) => {
    code = String(code || '').toUpperCase().replace(/[^A-Z]/g, '');
    if (code.length !== 4) return ui.error('Enter the 4-letter room code.');
    request('room:join', { code, name, clientId });
  },
  settings: (s) => socket.emit('room:settings', s),
  start: () => socket.emit('game:start'),
  toLobby: () => socket.emit('game:lobby'),
  kick: (id) => socket.emit('room:kick', id),
  leave: () => leaveRoom(),
  addr: (base) => setInviteBase(base),
  mute: () => sfx.toggleMute(),
  gfx: () => {
    gfx = gfx === 'low' ? 'high' : 'low';
    perf.auto = false;
    store.set('hs:gfx', gfx);
    applyGfx();
  },
  menuOpened: () => input.exitLock(),
  char: (i) => socket.emit('room:char', i),
  faceOpen: () => faceCam.open(),
  face: (img) => socket.emit('face', img),
  thumbs: () => characterThumbs(),
});
const splatView = new SplatView({
  scene, camera, sfx, fx, ui, post,
  world: () => world,
  send: {
    fire: (target) => socket.emit('splat:fire', { target }),
    item: (slot, target, item, cb) => socket.emit('splat:item', { slot, target, item }, cb),
    haunt: () => socket.emit('splat:haunt'),
    look: (y, p) => socket.emit('splat:look', { y, p }),
    emote: (kind) => socket.emit('splat:emote', { kind }),
    pick: (idx, item) => socket.emit('splat:pick', { idx, item }),
  },
});
for (const ev of ['splat:load', 'splat:fire', 'splat:result', 'splat:item', 'splat:ward', 'splat:skip', 'splat:timeout', 'splat:haunt', 'splat:look', 'splat:emote', 'splat:draft']) socket.on(ev, (d) => splatView.on(ev, d));

const chat = new Chat({
  send: (text) => socket.emit('chat', text),
  opened: () => input.exitLock(),
  ping: () => sfx.pick(),
});
socket.on('chat:history', (list) => chat.history(list));
socket.on('chat', (m) => {
  if (!m || typeof m.text !== 'string') return;
  // the slain at the Black Roulette table speak as ghosts
  chat.add(atTable() && splatView.isGhost(m.id) ? { ...m, ghost: true } : m);
  // at the Black Roulette table everyone's seat is known, so the line also pops up over their character
  if (atTable()) splatView.say(m.id, m.text);
});
ui.setMuted(sfx.muted);
toastLater = (m) => ui.toast(m);
applyGfx();

let requestTimer = null;
function request(event, data) {
  sfx.unlock();
  ui.busy(true);
  ui.error('');
  clearTimeout(requestTimer);
  requestTimer = setTimeout(() => {
    ui.busy(false);
    ui.error("Can't reach the game server. Check your connection and try again.");
  }, 9000);
  socket.emit(event, data, onJoined);
}

function onJoined(res) {
  clearTimeout(requestTimer);
  ui.busy(false);
  if (!res || !res.ok) {
    ui.error((res && res.error) || 'Could not join that room.');
    return;
  }
  const fresh = S.code !== res.code || S.me !== res.you;
  S.me = res.you;
  S.code = res.code;
  chat.me = res.you;
  chat.enable(true);
  store.sset('hs:room', res.code);
  history.replaceState(null, '', `/?room=${res.code}`);
  ui.showGame();
  if (fresh) {
    ui.setLobbyOpen(true);
    loadInvite();
  }
  if (res.paint) {
    const av = myAvatar();
    if (!av) S.pendingPaint.set(S.me, res.paint);
  }
}

async function loadInvite() {
  try {
    const info = await (await fetch('/api/info')).json();
    S.invite = info;
    setInviteBase(info.base);
  } catch {
    S.invite = { base: location.origin, options: [] };
    setInviteBase(location.origin);
  }
}

function setInviteBase(base) {
  if (!S.code) return;
  ui.setInvite(`${base}/?room=${S.code}`, S.invite?.options || [], S.invite?.localOnly);
}

function resetLocal() {
  document.body.classList.remove('roulette');
  ui.setFace(null);
  splatView.clearFaces();
  closePaint(true);
  input.exitLock();
  for (const P of S.players.values()) {
    scene.remove(P.av.root);
    P.av.dispose();
  }
  S.players.clear();
  S.pendingPaint.clear();
  S.room = null;
  S.me = null;
  S.code = null;
  S.mode = 'none';
  S.shape = null;
  S.lock = false;
  S.cling = null;
  stopAim();
  syncDecoys([]);
  fx.clear();
  viewBlaster.visible = false;
  ui.setLobbyOpen(false);
  ui.scoreboard(false);
  ui.hideResults();
  ui.blind(false, 0);
  chat.enable(false);
}

function leaveRoom(msg) {
  socket.emit('room:leave');
  resetLocal();
  store.sdel('hs:room');
  history.replaceState(null, '', '/');
  ui.showHome(null);
  if (msg) ui.error(msg);
}

socket.on('connect', () => {
  if (S.code) socket.emit('room:join', { code: S.code, name: nameOf(S.me), clientId }, (res) => {
    if (!res || !res.ok) leaveRoom('That room has closed.');
    else onJoined(res);
  });
});
socket.on('disconnect', () => {
  if (S.code) ui.toast('Connection lost. Reconnecting…');
});
socket.on('kicked', (msg) => {
  resetLocal();
  store.sdel('hs:room');
  history.replaceState(null, '', '/');
  ui.showHome(null);
  ui.error(msg);
});
socket.on('notice', (msg) => ui.toast(msg));
// Black Roulette: someone's face photo for their character (yours comes back to you too)
const faceCam = new FaceCam({ onUse: (img) => socket.emit('face', img), notice: (m) => ui.toast(m) });
socket.on('face', ({ id, v, img } = {}) => {
  if (typeof id !== 'string') return;
  splatView.setFace(id, Number(v) || 0, typeof img === 'string' ? img : null);
  if (id === S.me) ui.setFace(typeof img === 'string' ? img : null);
});
socket.on('room:state', onState);
socket.on('snap', onSnap);
socket.on('paint', ({ id, img }) => {
  const P = S.players.get(id);
  if (P) {
    if (P.av.kind !== 'seeker') P.av.loadPaint(img);
  } else S.pendingPaint.set(id, img);
});
socket.on('fx', onFx);

// ---------------------------------------------------------------------------
// Room state
// ---------------------------------------------------------------------------
function kindFor(info, phase) {
  return info.role === 'seeker' && (phase === 'hide' || phase === 'seek' || phase === 'results') ? 'seeker' : 'hider';
}

function onState(s) {
  const prev = S.room;
  S.room = s;
  S.offset = s.now - Date.now();

  const ids = new Set(s.players.map((p) => p.id));
  for (const [id, P] of S.players) {
    if (!ids.has(id)) {
      scene.remove(P.av.root);
      P.av.dispose();
      S.players.delete(id);
    }
  }
  for (const info of s.players) {
    let P = S.players.get(info.id);
    if (!P) {
      const av = new Avatar(info.id, { name: info.name, hue: info.hue });
      av.root.visible = false;
      scene.add(av.root);
      P = { info, av, tgt: null, dripT: Math.random() * 0.2 };
      S.players.set(info.id, P);
      if (S.pendingPaint.has(info.id)) {
        av.loadPaint(S.pendingPaint.get(info.id));
        S.pendingPaint.delete(info.id);
      }
    }
    P.info = info;
    P.av.setName(info.name);
    const kind = kindFor(info, s.phase);
    if (P.av.kind !== kind) {
      P.av.setKind(kind);
      if (kind === 'hider') P.av.resetPaint();
    }
  }

  const rebuilt = ensureMap(s.mapId, s.mapSeed);
  if (!propGame() && S.shape) {
    S.shape = null;
    S.lock = false;
  }
  syncDecoys(propGame() ? s.decoys : []);
  splatView.sync(s, S.me);
  const changed = !prev || prev.phase !== s.phase || prev.round !== s.round;
  if (changed) enterPhase(s.phase, prev);
  else {
    const before = prev.players.find((p) => p.id === S.me);
    const now = meInfo();
    if (before && now && (before.role !== now.role || before.alive !== now.alive)) onMyRoleChange(before, now);
    // Host switched maps in the lobby: move everyone into the new map.
    if (rebuilt) {
      if (inRound()) roundSpawn();
      else if (S.mode !== 'spectate') spawnLobby();
    }
  }
  if (S.mode === 'none') spawnLobby();

  const me = meInfo();
  if (me) viewBlaster.userData.tank.material.color.set(HUE_COLORS[me.hue % HUE_COLORS.length]);
  refreshVisibility();
  ui.blindText(propGame());
  ui.renderLobby(s, S.me);
  if (!$('scoreboard').classList.contains('hidden')) ui.scoreboard(true, s, S.me);
}

// Swap the arena when the room's map changes. Returns true if it rebuilt.
function ensureMap(mapId, mapSeed) {
  const id = mapId || 'courtyard';
  const seed = mapSeed || 1;
  if (world.id === id && world.seed === seed) return false;
  closePaint(true);
  fx.clear();
  world.dispose();
  world = buildWorld(scene, id, { lowSpec, seed });
  painter.world = world;
  applyGfx();
  warmShaders();
  return true;
}

// Compile every material of the new map in the background, so the first look at a room doesn't
// stall while its shaders build.
function warmShaders() {
  if (renderer.extensions.has('KHR_parallel_shader_compile')) renderer.compileAsync(scene, camera).catch(() => {});
  else renderer.compile(scene, camera); // no background compiling here: do it now, while the map loads
}

// Spawn entries are [x, z, y?, angle?]; ring spawns carry the angle from the ring centre.
function spawnLobby() {
  S.shape = null;
  S.lock = false;
  const i = Math.floor(Math.random() * world.lobbySpawns.length);
  const [x, z, y = 0, a] = world.lobbySpawns[i];
  placeMe(x, z, a === undefined ? Math.atan2(-x, -z) : Math.atan2(-Math.cos(a), -Math.sin(a)), y);
  S.mode = 'walk';
}

function placeMe(x, z, facing, y = 0) {
  unstick(false);
  stopAim();
  const [fx_, fy, fz] = world.findFree(x, z, y, 0.3, 1.5);
  S.pos.set(fx_, fy, fz);
  S.vel.set(0, 0, 0);
  S.facing = facing;
  S.yaw = facing + Math.PI;
  S.pitch = 0.28;
  S.fpPitch = 0;
  S.pose = 0;
  const av = myAvatar();
  if (av) {
    av.root.position.copy(S.pos);
    av.root.rotation.set(0, facing, 0);
    av.setPose(0, true);
  }
}

function startSpectating() {
  unstick(false);
  stopAim();
  S.mode = 'spectate';
  S.specPos.copy(camera.position);
  if (S.specPos.y < 4) S.specPos.y = 6;
  S.fpPitch = -0.35;
}

function roundSpawn() {
  const me = meInfo();
  if (!me) return;
  S.shape = null;
  S.lock = false;
  S.nextChange = 0;
  if (me.role === 'hider' && me.alive) {
    const [x, z, y = 0] = world.hiderSpawns[me.spawn % world.hiderSpawns.length];
    placeMe(x, z, Math.atan2(-x, -z), y);
    S.mode = 'walk';
    if (propGame()) startAsThing();
  } else if (me.role === 'seeker' && me.alive) {
    const [x, z, y = 0, a = 0] = world.seekerSpawns[me.spawn % world.seekerSpawns.length];
    placeMe(x, z, Math.atan2(Math.cos(a), Math.sin(a)), y); // face outwards
    S.mode = S.room.phase === 'hide' ? 'blind' : 'walk';
  } else {
    // (under the ceiling, looking in)
    if (world.wallH) camera.position.set(0, world.wallH - 0.8, world.boundsZ * 0.7);
    else camera.position.set(0, 14, 22);
    startSpectating();
    S.yaw = 0;
  }
}

function enterPhase(phase, prev) {
  const me = meInfo();
  ui.hideResults();
  for (const P of S.players.values()) P.av.setReveal(false);
  switch (phase) {
    case 'lobby':
      closePaint(true);
      fx.clear();
      if (!prev || S.mode !== 'walk' || prev.phase !== 'lobby') spawnLobby();
      ui.setLobbyOpen(true);
      break;
    case 'hide':
      closePaint(true);
      fx.clear();
      // A fresh join mid-round keeps the paint the server just sent us.
      if (prev) {
        S.pendingPaint.clear();
        for (const P of S.players.values()) {
          if (P.info.role === 'seeker') P.av.setKind('seeker');
          else {
            P.av.setKind('hider');
            P.av.resetPaint();
          }
        }
      }
      roundSpawn();
      ui.setLobbyOpen(false);
      sfx.start();
      if (me?.role === 'hider' && propGame()) ui.banner(`Round ${S.room.round}: you're a ${thingName(S.shape).toLowerCase()}!`, `${mapName(world.id)} · aim at any thing and press ${isTouch ? '🎭' : 'E'} to become it, then find a spot.`, 4200);
      else if (me?.role === 'hider') ui.banner(`Round ${S.room.round}: you're hiding!`, `${mapName(world.id)} · find a spot, then press Paint to blend in.`, 3800);
      else if (me?.role === 'spectator') ui.banner('Round in progress', "You'll join next round. Fly around and watch.", 3500);
      break;
    case 'seek':
      if (!prev || prev.phase !== 'hide') roundSpawn();
      closePaint();
      if (amSeeker()) {
        S.mode = 'walk';
        S.fpPitch = 0;
        ui.banner('GO!', isTouch ? 'Tap suspicious spots to splat them.' : 'Click to aim, click again to splat.', 2600);
        sfx.go();
      } else if (amHiderAlive()) {
        if (S.mode !== 'walk') S.mode = 'walk';
        if (propGame()) ui.banner('Seekers released!', `You whistle every 30 s. ${isTouch ? '🔒 Lock, 👥 decoy, ✨ burst' : 'R lock · G decoy · V burst'} to stay alive.`, 3200);
        else ui.banner('Seekers released!', 'Freeze! Moving leaves paint drips.', 2600);
        sfx.go();
      } else if (S.mode !== 'spectate') startSpectating();
      break;
    case 'play':
      // Black Roulette: everyone sits down at the table.
      warmShaders();
      closePaint(true);
      fx.clear();
      input.exitLock();
      ui.setLobbyOpen(false);
      sfx.toll(0.7);
      if (me?.role === 'player') ui.banner(`Black Roulette · round ${S.room.round}`, `${S.room.splat?.max || 3} candles each. Last one alive wins.`, 3200);
      else ui.banner('Round in progress', 'The table is full or the round started. Watch and join the next game.', 3200);
      break;
    case 'results': {
      closePaint(true);
      if (S.mode === 'blind') S.mode = 'walk';
      input.exitLock();
      const r = S.room.result;
      if (r && r.survivors) for (const id of r.survivors) S.players.get(id)?.av.setReveal(true);
      ui.showResults(S.room, S.me);
      const won = r && (r.game === 'splat' ? r.winner === S.me : (r.winner === 'hiders' && r.survivors.includes(S.me)) || (r.winner === 'seekers' && me?.role === 'seeker'));
      if (won) sfx.win();
      else sfx.lose();
      break;
    }
    case 'final':
      closePaint(true);
      input.exitLock();
      ui.showFinal(S.room, S.me);
      sfx.win();
      break;
    default:
  }
}

function onMyRoleChange(before, now) {
  if (now.role === 'seeker' && before.role === 'hider') {
    closePaint(true);
    stopAim();
    unstick(true); // drop off whatever you were stuck to
    S.shape = null;
    S.lock = false;
    S.mode = 'walk';
    S.fpPitch = 0;
    S.yaw = S.facing + Math.PI;
    ui.banner('Splatted!', "You're a seeker now. Help find the rest!", 3000);
    sfx.caught();
  } else if (now.role === 'hider' && !now.alive && before.alive) {
    closePaint(true);
    ui.banner('Splatted!', `Spectating now. Fly around and watch.`, 3000);
    startSpectating();
  }
}

function refreshVisibility() {
  if (!S.room) return;
  if (atTable()) {
    for (const P of S.players.values()) P.av.root.visible = false;
    viewBlaster.visible = false;
    return;
  }
  const viewerSeeker = amSeeker();
  const round = inRound();
  const fp = firstPerson();
  for (const [id, P] of S.players) {
    const i = P.info;
    let vis = true;
    if (round && (i.role === 'spectator' || (i.role === 'hider' && !i.alive))) vis = false;
    if (!round && !i.connected) vis = false;
    if (id !== S.me && !P.tgt) vis = false;
    if (id === S.me && (fp || S.mode === 'spectate')) vis = false;
    P.av.root.visible = vis;
    if (P.av.tag) P.av.tag.visible = id !== S.me && !(round && viewerSeeker && i.role === 'hider');
  }
  viewBlaster.visible = fp && S.mode !== 'blind';
}

function onSnap(ps) {
  for (const id in ps) {
    if (id === S.me) continue;
    const P = S.players.get(id);
    if (!P) continue;
    const [x, y, z, yaw, pose, mv, prop = '', st = 0, q = 0] = ps[id];
    if (!P.tgt) {
      P.tgt = { x, y, z, yaw, pose, mv, prop, q };
      P.av.root.position.set(x, y, z);
      P.av.root.rotation.set(0, yaw, 0);
      if (q) {
        P.av.setStuck(true);
        P.av.root.quaternion.set(q[0], q[1], q[2], q[3]).normalize();
      }
      P.av.setPose(pose, true);
      refreshVisibility();
    } else Object.assign(P.tgt, { x, y, z, yaw, pose, mv, prop, q });
    addSample(P, st, x, y, z, yaw);
  }
}

// Other players are replayed from a short buffer of their recent positions, timed by the sender's
// own clock, so they glide at an even pace instead of lurching towards each new update.
function addSample(P, st, x, y, z, yaw) {
  const now = performance.now();
  const b = P.buf || (P.buf = []);
  let t = now;
  if (st) {
    if (st === P.lastSt) return; // the server re-sent the same update
    if (st < (P.lastSt || 0)) {
      b.length = 0; // they reloaded the page: their clock restarted
      P.lat = undefined;
    }
    P.lastSt = st;
    const lat = now - st;
    if (P.lat === undefined || lat < P.lat) P.lat = lat;
    else P.lat += (lat - P.lat) * 0.02;
    t = st + P.lat;
  }
  const last = b[b.length - 1];
  if (last) {
    if (Math.hypot(x - last.x, z - last.z) > 8 || Math.abs(y - last.y) > 4) b.length = 0; // respawn: jump there
    else if (t <= last.t) t = last.t + 1;
  }
  b.push({ t, x, y, z, yaw });
  if (b.length > 30) b.shift();
}

// ---------------------------------------------------------------------------
// Effects from the server
// ---------------------------------------------------------------------------
const _right = new THREE.Vector3();
function spatial(p) {
  const rel = p.clone().sub(camera.position);
  const d = rel.length();
  const vol = clamp(1 - d / 45, 0.12, 1);
  _right.set(1, 0, 0).applyQuaternion(camera.quaternion);
  const pan = d > 0.5 ? rel.normalize().dot(_right) * 0.8 : 0;
  return [vol, pan];
}

function onFx(e) {
  if (!S.room) return;
  const color = HUE_COLORS[(e.hue || 0) % HUE_COLORS.length];
  if (e.type === 'splat') {
    const p = new THREE.Vector3(...e.point);
    const n = new THREE.Vector3(...e.normal);
    const mine = e.by === S.me;
    if (!mine) {
      const shooter = S.players.get(e.by);
      if (shooter) fx.dart(shooter.av.root.position.clone().add(new THREE.Vector3(0, 1.0, 0)), p, color);
    }
    setTimeout(() => {
      fx.splat(p, n, color);
      const [v, pan] = spatial(p);
      sfx.splat(v, pan);
    }, mine ? 0 : 140);
  } else if (e.type === 'tag') {
    const P = S.players.get(e.target);
    const pos = P ? P.av.root.position.clone().add(new THREE.Vector3(0, 0.7, 0)) : new THREE.Vector3(...e.point);
    fx.burst(pos, color, 30, 5);
    if (P) fx.burst(pos, P.av.averageColor(), 18, 3);
    fx.splat(new THREE.Vector3(pos.x, 0.02, pos.z), new THREE.Vector3(0, 1, 0), color, 1.7);
    sfx.tag();
    ui.feed(`<b>${esc(nameOf(e.by))}</b> splatted <b>${esc(nameOf(e.target))}</b>!`);
  } else if (e.type === 'whistle') {
    const P = S.players.get(e.id);
    const pos = P ? P.av.root.position.clone() : new THREE.Vector3(...e.point);
    const top = pos.clone();
    top.y += (P ? P.av.height : 1) + 0.4;
    fx.note(top);
    const [v, pan] = spatial(pos);
    sfx.whistle(v, pan);
  } else if (e.type === 'burst') {
    const P = S.players.get(e.id);
    const pos = P ? P.av.root.position.clone() : new THREE.Vector3(...e.point);
    pos.y += 0.4;
    fx.burst(pos, '#ffffff', 36, 6);
    fx.burst(pos, '#ffd60a', 18, 4);
    const [v, pan] = spatial(pos);
    sfx.burst(v, pan);
    for (const id of e.ids || []) S.flyIn.add(id);
    ui.feed(`✨ <b>${esc(nameOf(e.id))}</b> burst into ${(e.ids || []).length} copies!`);
  } else if (e.type === 'pop') {
    const D = S.decoys.get(e.decoy);
    const pos = D ? D.group.position.clone().add(new THREE.Vector3(0, 0.3, 0)) : new THREE.Vector3(...e.point);
    fx.burst(pos, color, 22, 3);
    fx.burst(pos, '#ffffff', 12, 2);
    const [v, pan] = spatial(pos);
    sfx.pop(v, pan);
    if (D) {
      scene.remove(D.group);
      D.group.traverse((m) => { if (m.isMesh) m.geometry.dispose(); });
      S.decoys.delete(e.decoy);
    }
    ui.feed(`👥 <b>${esc(nameOf(e.by))}</b> splatted a decoy!`);
  } else if (e.type === 'taunt') {
    const P = S.players.get(e.id);
    const pos = P ? P.av.root.position.clone() : new THREE.Vector3(...e.point);
    const top = pos.clone();
    top.y += (P ? P.av.height : 1.6) + 0.5;
    fx.note(top);
    const [v, pan] = spatial(pos);
    sfx.taunt(v, pan);
  }
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------
const painter = new Painter({
  camera,
  world,
  input,
  sfx,
  others: () => [...S.players.values()].filter((P) => P.info.id !== S.me && P.av.root.visible).flatMap((P) => P.av.meshes),
  onChange: schedulePaint,
  onTurn: (d) => (S.cling ? reCling(S.pose, S.cling.spin + d) : turnTo(S.facing + d, true)),
  onClose: () => closePaint(),
  toast: (m) => ui.toast(m),
});

function canPaint() {
  const ph = S.room?.phase;
  if (!ph || (S.mode !== 'walk' && S.mode !== 'paint')) return false;
  if (ph === 'lobby') return true;
  return ph === 'hide' && myRole() === 'hider';
}

function openPaint() {
  if (S.mode === 'paint') return closePaint();
  if (!canPaint()) {
    ui.toast(S.room?.phase === 'seek' ? 'Too late to paint. Stay still!' : 'Only hiders can paint right now.');
    return;
  }
  input.exitLock();
  stopAim();
  S.mode = 'paint';
  S.vel.x = S.vel.z = 0;
  // stuck to something: look at the figure from out in front of the surface
  const n = S.cling?.n;
  if (!n) painter.open(myAvatar(), S.facing);
  else if (Math.abs(n.y) < 0.7) painter.open(myAvatar(), Math.atan2(n.x, n.z), { pitch: 0.15 });
  else painter.open(myAvatar(), S.yaw, { pitch: n.y > 0 ? 1.25 : -1.2 });
}

function closePaint(force) {
  if (S.mode !== 'paint') return;
  painter.close();
  S.mode = 'walk';
  S.yaw = painter.orbit.yaw;
  S.pitch = clamp(painter.orbit.pitch, S.cling ? -1.1 : -0.25, 1.2);
  sendPaintNow();
  if (force) S.mode = 'walk';
}

function schedulePaint() {
  S.paintDirty = true;
  clearTimeout(S.paintTimer);
  S.paintTimer = setTimeout(sendPaintNow, 350);
}

function sendPaintNow() {
  clearTimeout(S.paintTimer);
  if (!S.paintDirty) return;
  const av = myAvatar();
  if (!av) return;
  S.paintDirty = false;
  socket.emit('paint', av.toDataURL());
}

function setPose(i) {
  if (amSeeker() || S.mode === 'spectate' || S.mode === 'blind' || !S.room) return;
  if (S.shape) return ui.toast('Things don\'t pose. Press Z/X to turn instead.');
  if (S.pose === i) return;
  if (S.cling) {
    if (reCling(i, S.cling.spin)) sfx.pose();
    return;
  }
  if (!tryFit(i, S.facing)) {
    ui.toast('Not enough room for that pose here');
    return;
  }
  sfx.pose();
}

// ------------------------------------------------------- stick anywhere (Color Blind)
// Aim at a wall, the ceiling, a shelf or a table top and stick yourself flat to it, like a
// sticker, never higher than the walls. Moving or jumping drops you off again.
const CLING_REACH = 12; // how far from you the spot can be (metres)
const _fa = new THREE.Vector3();
const _fb = new THREE.Vector3();
const _fn = new THREE.Vector3();
const _fu = new THREE.Vector3();
const _fx = new THREE.Vector3();
const _fm = new THREE.Matrix4();
const _aa = new THREE.Vector3();
const _an = new THREE.Vector3();
const _ao = new THREE.Vector3();
const NO_GRIP = 'Needs something flat to stick to';

// A see-through copy of you that shows where you'd stick (green) or why not (red).
const ghost = new Avatar('ghost', { name: '' });
const ghostMat = new THREE.MeshBasicMaterial({ color: '#59f0a0', transparent: true, opacity: 0.5, depthWrite: false });
ghost.skin.material = ghostMat;
ghost.head.material = ghostMat;
ghost.root.traverse((o) => {
  o.castShadow = false;
  o.receiveShadow = false;
});
ghost.setStuck(true);
ghost.root.visible = false;
scene.add(ghost.root);

function canCling() {
  if (!S.room || propGame() || splatGame() || S.mode !== 'walk' || firstPerson() || S.shape) return false;
  const ph = S.room.phase;
  return ph === 'lobby' || (ph === 'hide' && amHiderAlive());
}

// How the figure sits stuck flat (back to the surface) at `point` on a surface facing `n`:
// fills out { pos, q, center, up, ok, why }. "Up" runs up a wall; on a floor, table top or ceiling
// it points away from the camera (unless `up` is given). `spin` turns it round the normal.
function clingFit(point, n, spin, pose, out, up = null) {
  const P = POSES[pose];
  if (up) _fu.copy(up);
  else {
    if (Math.abs(n.y) < 0.7) _fu.set(0, 1, 0);
    else camera.getWorldDirection(_fu);
    _fu.addScaledVector(n, -_fu.dot(n));
    if (_fu.lengthSq() < 1e-6) _fu.set(-Math.sin(S.yaw), 0, -Math.cos(S.yaw));
    _fu.normalize();
  }
  (out.up ||= new THREE.Vector3()).copy(_fu);
  if (spin) _fu.applyAxisAngle(n, spin);
  _fx.crossVectors(_fu, n);
  _fm.makeBasis(_fx, _fu, n);
  const q = (out.q ||= new THREE.Quaternion()).setFromRotationMatrix(_fm);
  const pos = (out.pos ||= new THREE.Vector3()).copy(point).addScaledVector(n, P.sback + 0.012).addScaledVector(_fu, -P.sh / 2);
  // how far the figure reaches below and above its root, turned this way
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < 8; i++) {
    _fa.set(i & 1 ? P.shx : -P.shx, i & 2 ? P.sh : 0, i & 4 ? P.sfront : -P.sback).applyQuaternion(q);
    lo = Math.min(lo, _fa.y);
    hi = Math.max(hi, _fa.y);
  }
  out.ok = true;
  out.why = '';
  // Between the floor and the top of the walls: on a wall, slide down (or up) to fit.
  const top = world.wallH || 6;
  let shift = 0;
  if (pos.y + hi > top + 0.02) shift = top - (pos.y + hi);
  else if (pos.y + lo < -0.02) shift = -(pos.y + lo);
  if (shift) {
    if (Math.abs(n.y) < 0.7) pos.y += shift;
    else {
      out.ok = false;
      out.why = shift < 0 ? 'Too high: no higher than the walls' : 'No room there';
    }
  }
  out.center = (out.center ||= new THREE.Vector3()).set(0, P.sh / 2, 0).applyQuaternion(q).add(pos);
  // It needs something to stick to all along it: check its middle and both ends.
  _fb.copy(n).negate();
  for (const f of [0.12, 0.5, 0.88]) {
    if (!out.ok) break;
    _fa.set(0, P.sh * f, 0.3 - P.sback).applyQuaternion(q).add(pos);
    const t = world.surfaceHit(_fa, _fb, 0.6, _fn);
    if (t === null || t > 0.45) {
      out.ok = false;
      out.why = NO_GRIP;
    }
  }
  return out;
}

// Where you'd stick, aiming through the middle of the screen (or a tapped point).
function clingAim(x, y) {
  if (x == null) ndc.set(0, 0);
  else {
    const r = canvas.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
  }
  raycaster.setFromCamera(ndc, camera);
  const o = _ao.copy(raycaster.ray.origin);
  const d = raycaster.ray.direction;
  const fit = (S.aimFit ||= {});
  let point = null;
  // The side of a beam or a shelf edge is too small to stick to: look past it, to the ceiling
  // or wall behind.
  for (let tries = 0; tries < 3; tries++) {
    const t = world.surfaceHit(o, d, 40, _an);
    if (t === null) break;
    point = _aa.copy(o).addScaledVector(d, t);
    (fit.point ||= new THREE.Vector3()).copy(point);
    (fit.n ||= new THREE.Vector3()).copy(_an);
    clingFit(point, _an, S.aimSpin, S.pose, fit);
    // (looking past an edge can land on a bit of ceiling hidden inside a beam)
    _fa.copy(point).addScaledVector(_an, 0.03);
    if (fit.ok && world.overlaps(_fa.x, _fa.y - 0.005, _fa.z, 0.005, 0.01)) {
      fit.ok = false;
      fit.why = NO_GRIP;
    }
    if (fit.ok || fit.why !== NO_GRIP) break;
    o.copy(point).addScaledVector(d, 0.01); // (a ray starting inside a box passes through it)
  }
  if (!point) return null;
  fit.spin = S.aimSpin;
  if (fit.ok) {
    // within reach, and not through a wall
    const eye = _fb.set(S.pos.x, S.pos.y + 1.2, S.pos.z);
    const dist = eye.distanceTo(point);
    _fa.copy(point).sub(eye).divideScalar(Math.max(dist, 1e-6));
    const wall = world.rayHit(eye, _fa, dist);
    if (dist > CLING_REACH) {
      fit.ok = false;
      fit.why = 'Too far away: get closer';
    } else if (wall !== null && wall < dist - 0.2) {
      fit.ok = false;
      fit.why = 'You can\'t reach that from here';
    }
  }
  return fit;
}

function stopAim() {
  S.aiming = false;
  ghost.root.visible = false;
  if (!S.cling) S.pitch = Math.max(S.pitch, -0.25);
}

// Each frame while aiming: move the see-through copy to where you'd stick.
function updateAim() {
  if (!S.aiming) return;
  if (!canCling()) return stopAim();
  const fit = clingAim();
  if (!fit) {
    ghost.root.visible = false;
    return;
  }
  ghost.root.visible = true;
  ghost.root.position.copy(fit.pos);
  ghost.root.quaternion.copy(fit.q);
  ghost.setPose(S.pose, true);
  ghostMat.color.set(fit.ok ? '#59f0a0' : '#ff5a5a');
}

function clingAction() {
  if (S.cling) return unstick(true);
  if (!canCling()) {
    if (!S.room || S.mode !== 'walk' || propGame() || splatGame() || firstPerson() || S.shape) return;
    return ui.toast(S.room.phase === 'seek' ? 'Too late to move now. Stay still!' : 'You can stick yourself to things while hiding');
  }
  if (!S.aiming) {
    S.aiming = true;
    S.aimSpin = 0;
    sfx.pick();
    return;
  }
  placeCling(clingAim());
}

function placeCling(fit) {
  if (!fit || !fit.ok) {
    ui.toast(fit?.why || 'Aim at a wall, the ceiling or a table top');
    return false;
  }
  S.cling = { point: fit.point.clone(), n: fit.n.clone(), up: fit.up.clone(), spin: fit.spin || 0, q: fit.q.clone(), center: fit.center.clone() };
  S.pos.copy(fit.pos);
  S.vel.set(0, 0, 0);
  S.moving = false;
  stopAim();
  const av = myAvatar();
  if (av) {
    av.setStuck(true);
    av.root.position.copy(S.pos);
    av.root.quaternion.copy(S.cling.q);
    av.setPose(S.pose, true);
  }
  sfx.poof();
  fx.burst(S.cling.center.clone().addScaledVector(S.cling.n, 0.2), '#ffffff', 10, 1.5);
  sendState(0, true);
  return true;
}

// Re-fit where you're stuck in another pose, or turned round.
function reCling(pose, spin) {
  const c = S.cling;
  const fit = clingFit(c.point, c.n, spin, pose, {}, c.up);
  if (!fit.ok) {
    ui.toast(fit.why === NO_GRIP ? 'Not enough room for that here' : fit.why);
    return false;
  }
  c.spin = spin;
  c.q.copy(fit.q);
  c.center.copy(fit.center);
  S.pos.copy(fit.pos);
  S.pose = pose;
  const av = myAvatar();
  if (av) {
    av.root.position.copy(S.pos);
    av.root.quaternion.copy(c.q);
  }
  sendState(0, true);
  return true;
}

// Let go: step off a wall (or drop from the ceiling) and fall to the floor.
function unstick(drop = true) {
  const c = S.cling;
  if (!c) return;
  S.cling = null;
  const av = myAvatar();
  if (av) {
    av.setStuck(false);
    av.root.quaternion.identity();
  }
  S.pitch = Math.max(S.pitch, -0.25);
  if (!drop) return;
  const h = POSES[S.pose].h;
  let x = c.center.x;
  let z = c.center.z;
  let y;
  if (c.n.y > 0.7) y = c.point.y + 0.05;
  else if (c.n.y < -0.7) y = c.point.y - h - 0.2;
  else {
    x += c.n.x * 0.45;
    z += c.n.z * 0.45;
    y = c.center.y - h / 2;
    S.facing = Math.atan2(c.n.x, c.n.z);
  }
  y = clamp(y, 0, Math.max(0, (world.wallH || 6) - h - 0.1));
  const [fx_, fy, fz] = world.findFree(x, z, y, 0.3, h);
  S.pos.set(fx_, fy, fz);
  S.vel.set(c.n.x * 1.5, 0, c.n.z * 1.5);
  S.onGround = false;
  S.camTSet = false;
  if (av) {
    av.root.position.copy(S.pos);
    av.root.rotation.set(0, S.facing, 0);
  }
  sfx.jump();
  sendState(0, true);
}

// ---------------------------------------------------------------- Prop Blind
function canBecome() {
  if (!propGame() || !S.room || S.mode !== 'walk') return false;
  if (S.room.phase === 'lobby') return true;
  return amHiderAlive();
}

// The thing under the crosshair (or under a tap), if it's close enough and not behind a wall.
function findTarget(x, y) {
  if (x == null) ndc.set(0, 0);
  else {
    const r = canvas.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
  }
  raycaster.setFromCamera(ndc, camera);
  const o = raycaster.ray.origin;
  const d = raycaster.ray.direction;
  const hit = world.thingHit(o, d, 30);
  if (!hit) return null;
  const c = hit.thing;
  const py = S.pos.y + 0.5;
  const gap = Math.hypot(clamp(S.pos.x, c.minX, c.maxX) - S.pos.x, clamp(py, c.minY, c.maxY) - py, clamp(S.pos.z, c.minZ, c.maxZ) - S.pos.z);
  if (gap > REACH) return null;
  const wall = world.rayHit(o, d, hit.t);
  if (wall !== null && wall < hit.t - 0.05) return null;
  return c;
}

function become(t) {
  if (!canBecome()) return;
  if (!t) {
    if (S.room.phase === 'lobby' && S.shape) {
      if (tryFit(S.pose, S.facing, null)) {
        sfx.poof();
        sendState(0, true);
      } else ui.toast('Not enough room to stand up here');
      return;
    }
    ui.toast(isTouch ? 'Tap a thing near you, or aim the dot at it and tap 🎭' : 'Aim the crosshair at a thing near you, then press E or click');
    return;
  }
  const name = thingName(t.key).toLowerCase();
  if (t.key === S.shape) return ui.toast(`You're already a ${name}`);
  const now = performance.now();
  if (S.room.phase === 'seek' && now < S.nextChange) return ui.toast(`You can change again in ${Math.ceil((S.nextChange - now) / 1000)}s`);
  // Copy how the thing is turned too, so a hider can slot into a row of chairs.
  const turns = [t.ry ?? S.facing, S.facing, S.facing + Math.PI / 2];
  if (!turns.some((f) => tryFit(S.pose, normAngle(f), t.key))) return ui.toast(`Not enough room to be a ${name} here`);
  S.nextChange = now + (S.room.phase === 'seek' ? CHANGE_MS : 300);
  sfx.poof();
  fx.burst(S.pos.clone().add(new THREE.Vector3(0, 0.3, 0)), '#ffffff', 14, 2);
  sendState(0, true);
}

// A hider starts each Prop Blind round as a random small thing from the map.
function startAsThing() {
  const opts = world.things.filter((t) => {
    const d = thingDef(t.key);
    return d && d.start !== false && d.size[2] <= 1.3;
  });
  for (let i = 0; i < 12 && opts.length; i++) {
    const t = opts[Math.floor(Math.random() * opts.length)];
    if (tryFit(0, S.facing, t.key)) return;
  }
}

function toggleLock() {
  if (!canBecome()) return;
  if (!S.shape) return ui.toast('Become a thing first, then lock it in place');
  S.lock = !S.lock;
  S.vel.x = S.vel.z = 0;
  sfx.lock(S.lock);
  if (S.lock) ui.toast(isTouch ? 'Locked: look around freely. Tap 🔓 to move.' : 'Locked: look around freely. R to move again.');
}

function dropDecoy() {
  if (!amPropHider() || S.mode !== 'walk') return;
  if (!S.shape) return ui.toast('Become a thing first');
  if ((meInfo()?.decoys || 0) <= 0) return ui.toast('No decoys left this round');
  sendState(0, true);
  socket.emit('decoy', { prop: S.shape, r: r2(normAngle(S.facing)) });
  sfx.pose();
}

// Burst into copies of the thing you are, flung out around you, to confuse the seekers.
function burstClones() {
  if (!amPropHider() || S.mode !== 'walk') return;
  if (S.room.phase !== 'seek') return ui.toast('Save the burst for the hunt');
  if (!S.shape) return ui.toast('Become a thing first');
  if ((meInfo()?.bursts || 0) <= 0) return ui.toast('No bursts left this round');
  const spots = burstSpots();
  if (spots.length < 2) return ui.toast('Not enough room to burst here');
  sendState(0, true);
  socket.emit('burst', { prop: S.shape, spots });
}

// Landing spots for the copies: around the hider, on the floor (or furniture), never through a wall.
const _bo = new THREE.Vector3();
const _bd = new THREE.Vector3();
function burstSpots() {
  const def = thingDef(S.shape);
  if (!def) return [];
  const h = def.size[2];
  const spots = [];
  const base = Math.random() * Math.PI * 2;
  for (let i = 0; i < BURST_COPIES * 4 && spots.length < BURST_COPIES; i++) {
    const a = base + ((i % BURST_COPIES) / BURST_COPIES) * Math.PI * 2 + (Math.random() - 0.5) * 1.2;
    const r = 2 + Math.random() * 3;
    const x = S.pos.x + Math.sin(a) * r;
    const z = S.pos.z + Math.cos(a) * r;
    const f = normAngle(S.facing + (Math.random() - 0.5) * 1.6);
    const [ex, ez] = extentsFor(0, f, S.shape);
    if (Math.abs(x) > world.bounds - ex || Math.abs(z) > world.boundsZ - ez) continue;
    _bo.set(S.pos.x, S.pos.y + 1.2, S.pos.z);
    _bd.set(x - S.pos.x, 0, z - S.pos.z);
    const len = _bd.length();
    _bd.divideScalar(len);
    if (world.rayHit(_bo, _bd, len + Math.max(ex, ez)) !== null) continue;
    const y = groundBelow(x, z, ex, ez, S.pos.y + 0.6);
    if (world.colliders.some((c) => overlapsBox(c, x, y, z, ex, ez, h))) continue;
    if (spots.some((q) => Math.abs(q[0] - x) < ex * 2 + 0.2 && Math.abs(q[2] - z) < ez * 2 + 0.2)) continue;
    spots.push([r2(x), r2(y), r2(z), r2(f)]);
  }
  return spots;
}

function groundBelow(x, z, ex, ez, maxY) {
  let y = 0;
  for (const c of world.colliders) {
    if (c.maxY > y && c.maxY <= maxY && x + ex > c.minX && x - ex < c.maxX && z + ez > c.minZ && z - ez < c.maxZ) y = c.maxY;
  }
  return y;
}

// Copies from a burst fly out of the hider in an arc, spinning and growing to full size.
function updateDecoys(dt) {
  for (const D of S.decoys.values()) {
    const f = D.fly;
    if (!f) continue;
    f.t += dt;
    const u = Math.min(1, f.t / f.dur);
    const e = 1 - (1 - u) * (1 - u);
    const g = D.group;
    g.position.lerpVectors(f.from, f.to, e);
    g.position.y += Math.sin(u * Math.PI) * f.lift;
    g.rotation.y = f.r + f.spin * (1 - e);
    g.scale.setScalar(0.3 + 0.7 * e);
    if (u >= 1) {
      D.fly = null;
      g.position.copy(f.to);
      g.rotation.y = f.r;
      g.scale.setScalar(1);
      fx.burst(f.to.clone().setY(f.to.y + 0.2), '#ffffff', 8, 1.5);
    }
  }
}

// Show remote decoys (copies of things left behind by hiders).
function syncDecoys(list = []) {
  const ids = new Set(list.map((d) => d.id));
  for (const [id, D] of S.decoys) {
    if (ids.has(id) && D.world === world) continue;
    scene.remove(D.group);
    D.group.traverse((m) => { if (m.isMesh) m.geometry.dispose(); });
    S.decoys.delete(id);
  }
  for (const d of list) {
    if (S.decoys.has(d.id)) continue;
    const g = world.makeThing(d.prop);
    if (!g) continue;
    g.position.set(d.p[0], d.p[1], d.p[2]);
    g.rotation.y = d.r;
    g.traverse((m) => { if (m.isMesh) m.userData.decoy = d.id; });
    scene.add(g);
    const D = { group: g, world };
    if (S.flyIn.delete(d.id) && Array.isArray(d.from)) {
      D.fly = { from: new THREE.Vector3(...d.from), to: g.position.clone(), r: d.r, t: 0, dur: 0.4 + Math.random() * 0.2, spin: (Math.random() < 0.5 ? -1 : 1) * (3 + Math.random() * 4), lift: 0.8 + Math.random() * 0.8 };
      g.position.copy(D.fly.from);
      g.scale.setScalar(0.3);
    }
    S.decoys.set(d.id, D);
  }
}

// Make a player's model match the thing they are (or the mannequin).
function setLook(P, key) {
  const want = key && propGame() && P.info.role !== 'seeker' && thingDef(key) ? key : '';
  if ((P.look || '') === want && P.lookWorld === world) return;
  P.look = want;
  P.lookWorld = world;
  P.av.setDisguise(want ? world.makeThing(want) : null, want ? thingDef(want).size[2] : 0);
}

const targetBox = new THREE.Box3Helper(new THREE.Box3(), 0xffd60a);
targetBox.visible = false;
scene.add(targetBox);
function updateTarget() {
  S.target = canBecome() && (input.locked || isTouch || input.lockUnavailable) ? findTarget() : null;
  const t = S.target;
  targetBox.visible = !!t;
  if (t) {
    targetBox.box.min.set(t.minX - 0.03, t.minY - 0.01, t.minZ - 0.03);
    targetBox.box.max.set(t.maxX + 0.03, t.maxY + 0.03, t.maxZ + 0.03);
  }
}

// Turn in place, unless the new direction doesn't fit here (e.g. lying down in a narrow gap).
function turnTo(f, tell = false) {
  if (tryFit(S.pose, normAngle(f))) return;
  if (tell) ui.toast('Not enough room to turn here');
}

function taunt() {
  const ph = S.room?.phase;
  const ok = (ph === 'seek' && amHiderAlive()) || ph === 'lobby';
  if (!ok) return;
  const now = performance.now();
  if (now < S.nextTaunt) return ui.toast('Taunt is recharging…');
  S.nextTaunt = now + (ph === 'seek' ? 8000 : 2500);
  socket.emit('taunt');
}

function sniff() {
  if (!(S.room?.phase === 'seek' && amSeeker())) return;
  const now = performance.now();
  if (now < S.nextSniff) return ui.toast(`Sniff ready in ${Math.ceil((S.nextSniff - now) / 1000)}s`);
  S.nextSniff = now + 12000;
  socket.emit('sniff', null, (res) => {
    if (res && res.ok) {
      ui.sniff(res.level);
      sfx.sniff(res.level);
    } else if (res && res.wait) S.nextSniff = performance.now() + res.wait;
  });
}

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function tryShoot(x, y) {
  if (!(S.room?.phase === 'seek' && amSeeker() && S.mode === 'walk')) return;
  const now = performance.now();
  if (now < S.nextShot) return;
  if (x == null) ndc.set(0, 0);
  else {
    const r = canvas.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
  }
  raycaster.setFromCamera(ndc, camera);
  const RANGE = 70;
  raycaster.far = RANGE;
  const targets = world.pickables.slice();
  for (const P of S.players.values()) {
    if (P.info.id !== S.me && P.info.role === 'hider' && P.info.alive && P.av.root.visible) targets.push(...P.av.meshes);
  }
  for (const D of S.decoys.values()) D.group.traverse((m) => { if (m.isMesh) targets.push(m); });
  const hit = raycaster.intersectObjects(targets, false)[0];
  const from = viewBlaster.localToWorld(new THREE.Vector3(0, 0.02, 0.4));
  const to = hit ? hit.point.clone() : raycaster.ray.at(RANGE, new THREE.Vector3());
  const color = HUE_COLORS[(meInfo()?.hue || 0) % HUE_COLORS.length];
  fx.dart(from, to, color);
  sfx.shoot();
  const av = hit && hit.object.userData.avatar;
  const decoy = hit && hit.object.userData.decoy;
  S.shotDur = av ? SHOT_HIT_MS : SHOT_MISS_MS;
  S.nextShot = now + S.shotDur;
  if (!hit) {
    socket.emit('shoot', { target: null, point: null });
    return;
  }
  const n = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : new THREE.Vector3(0, 1, 0);
  socket.emit('shoot', { target: av ? av.id : null, decoy: decoy || null, point: hit.point.toArray().map(r2), normal: n.toArray().map(r2) });
}

input.on('gesture', () => sfx.unlock());
input.on('tap', ({ x, y, mouse }) => {
  if (!S.room || S.mode === 'paint' || ui.menuOpen) return;
  if (atTable()) return void splatView.tap(x, y);
  const shooting = S.room.phase === 'seek' && amSeeker();
  if (S.aiming && (!mouse || input.lockUnavailable)) return void placeCling(clingAim(x, y));
  if (mouse && !input.lockUnavailable) {
    input.requestLock();
    return;
  }
  if (shooting) tryShoot(x, y);
  else if (canBecome()) {
    const t = findTarget(x, y);
    if (t) become(t);
  }
});
input.on('fire-locked', () => {
  if (atTable()) return;
  if (S.aiming) return void placeCling(clingAim());
  if (canBecome()) become(S.target);
  else tryShoot();
});
input.on('wheel', (dy) => {
  if (atTable()) return void splatView.zoomBy(Math.exp(dy * 0.0011));
  S.camDist = clamp(S.camDist * (dy > 0 ? 1.1 : 0.9), 2, 8);
});
input.on('pinch', (f) => {
  if (atTable()) return void splatView.zoomBy(f);
  S.camDist = clamp(S.camDist * f, 2, 8);
});
input.on('scores', (on) => { if (S.room) ui.scoreboard(on, S.room, S.me); });
input.on('action', (a) => {
  if (!S.room) return;
  if (atTable() && a !== 'menu' && a !== 'escape') return; // the table has its own keys
  if (a.startsWith('pose:')) return setPose(Number(a.slice(5)));
  switch (a) {
    case 'jump':
      S.jumpQueued = true;
      break;
    case 'paint':
      if (propGame()) become(S.target);
      else openPaint();
      break;
    case 'become':
      become(S.target);
      break;
    case 'lock':
      toggleLock();
      break;
    case 'decoy':
      dropDecoy();
      break;
    case 'burst':
      burstClones();
      break;
    case 'cling':
      clingAction();
      break;
    case 'taunt':
      taunt();
      break;
    case 'sniff':
      sniff();
      break;
    case 'fire':
      if (canBecome()) become(S.target);
      else tryShoot();
      break;
    case 'turnL':
    case 'turnR':
      if (S.cling) return void reCling(S.pose, S.cling.spin + (a === 'turnL' ? 1 : -1) * (Math.PI / 8));
      if (S.aiming) S.aimSpin += (a === 'turnL' ? 1 : -1) * (Math.PI / 8);
      if (S.lock) return ui.toast('Unlock first to turn');
      if (!firstPerson()) turnTo(S.facing + (a === 'turnL' ? 1 : -1) * (Math.PI / 8), true);
      break;
    case 'menu':
      ui.setMenu(!ui.menuOpen);
      break;
    case 'escape':
      if (S.aiming) stopAim();
      else if (S.mode === 'paint') closePaint();
      else if (ui.menuOpen) ui.setMenu(false);
      break;
    default:
  }
});

// ---------------------------------------------------------------------------
// Movement + collisions
// ---------------------------------------------------------------------------
function overlapsBox(c, x, y, z, ex, ez, h) {
  return x + ex > c.minX && x - ex < c.maxX && z + ez > c.minZ && z - ez < c.maxZ && y + h > c.minY + 0.001 && y < c.maxY - 0.001;
}

const STEP = 0.55; // scaled-up stair steps are up to ~0.48 m
const MAX_PUSH = 0.6; // never shove the player further than this to get them out of something

function boxBlocked(x, y, z, ex, ez, h, skip) {
  for (const c of world.colliders) if (c !== skip && overlapsBox(c, x, y, z, ex, ez, h)) return true;
  return false;
}

// Shortest sideways way out of collider c, preferring an exit that isn't blocked by something else.
// Returns [dx, dz], or null when the way out is too far (then the player is left to walk out on their own).
function escapeFrom(c, ex, ez, h) {
  const { x, y, z } = S.pos;
  // Never out through the far side: if the player's centre is on one side of a wall, they leave on
  // that side (a bigger collision box, e.g. after turning seeker, could otherwise pop them through).
  const cx = (c.minX + c.maxX) / 2;
  const cz = (c.minZ + c.maxZ) / 2;
  const outX = x < c.minX || x > c.maxX;
  const outZ = z < c.minZ || z > c.maxZ;
  const crosses = (o) => (o[0] !== 0 && outX && Math.sign(x + o[0] - cx) !== Math.sign(x - cx))
    || (o[1] !== 0 && outZ && Math.sign(z + o[1] - cz) !== Math.sign(z - cz));
  const opts = [
    [c.minX - ex - 0.002 - x, 0],
    [c.maxX + ex + 0.002 - x, 0],
    [0, c.minZ - ez - 0.002 - z],
    [0, c.maxZ + ez + 0.002 - z],
  ].filter((o) => !crosses(o)).sort((a, b) => Math.abs(a[0] + a[1]) - Math.abs(b[0] + b[1]));
  if (!opts.length || Math.abs(opts[0][0] + opts[0][1]) > MAX_PUSH) return null;
  for (const o of opts) {
    if (Math.abs(o[0] + o[1]) > MAX_PUSH) break;
    if (!boxBlocked(x + o[0], y, z + o[1], ex, ez, h, c)) return o;
  }
  return opts[0];
}

// Nearby spots to try when a new pose or direction doesn't fit where the player stands, closest first.
const NUDGES = [[0, 0]];
for (let r = 0.05; r <= MAX_PUSH + 1e-6; r += 0.05) {
  for (let k = 0; k < 16; k++) NUDGES.push([Math.cos((k / 16) * Math.PI * 2) * r, Math.sin((k / 16) * Math.PI * 2) * r]);
}

// Offset that makes room for `pose` facing `facing` (at most MAX_PUSH away), or null if there's none.
// Things the player is already partly inside, and low things they can step onto, don't count.
function fitOffset(pose, facing, shape = S.shape) {
  const [ex, ez] = extentsFor(pose, facing, shape);
  const h = heightFor(pose, shape);
  const [ox, oz] = extentsFor(S.pose, S.facing, S.shape);
  const oh = heightFor(S.pose, S.shape);
  const { x, y, z } = S.pos;
  const near = world.colliders.filter((c) => c.maxY - y > STEP && overlapsBox(c, x, y, z, ex + MAX_PUSH, ez + MAX_PUSH, h) && !overlapsBox(c, x, y, z, ox, oz, oh));
  if (!near.length) return NUDGES[0];
  const bx = world.bounds - ex;
  const bz = world.boundsZ - ez;
  for (const o of NUDGES) {
    const nx = x + o[0];
    const nz = z + o[1];
    if (Math.abs(nx) > bx || Math.abs(nz) > bz) continue;
    if (!near.some((c) => overlapsBox(c, nx, y, nz, ex, ez, h))) return o;
  }
  return null;
}

// Switch to a pose/direction, nudging the player a little if needed. False if it doesn't fit here.
function tryFit(pose, facing, shape = S.shape) {
  if (pose === S.pose && facing === S.facing && shape === S.shape) return true;
  const o = fitOffset(pose, facing, shape);
  if (!o) return false;
  S.pos.x += o[0];
  S.pos.z += o[1];
  S.pose = pose;
  S.facing = facing;
  S.shape = shape;
  return true;
}

function canStepOnto(c, ex, ez, h) {
  return S.onGround && c.maxY - S.pos.y <= STEP && !world.overlaps(S.pos.x, c.maxY + 0.002, S.pos.z, Math.max(ex, ez), h);
}

const depthX = (c, x, ex) => Math.min(x + ex - c.minX, c.maxX - (x - ex));
const depthZ = (c, z, ez) => Math.min(z + ez - c.minZ, c.maxZ - (z - ez));

// prev is the player's x (or z) before this sub-step's move along `axis`.
function resolveAxis(axis, ex, ez, h, prev) {
  for (const c of world.colliders) {
    if (!overlapsBox(c, S.pos.x, S.pos.y, S.pos.z, ex, ez, h)) continue;
    if (canStepOnto(c, ex, ez, h)) {
      S.pos.y = c.maxY;
      continue;
    }
    const x = axis === 'x' ? prev : S.pos.x;
    const z = axis === 'z' ? prev : S.pos.z;
    if (!overlapsBox(c, x, S.pos.y, z, ex, ez, h)) {
      // This step walked into it: stop at the face we hit.
      if (axis === 'x') {
        S.pos.x = S.pos.x > prev ? c.minX - ex - 0.001 : c.maxX + ex + 0.001;
        S.vel.x = 0;
      } else {
        S.pos.z = S.pos.z > prev ? c.minZ - ez - 0.001 : c.maxZ + ez + 0.001;
        S.vel.z = 0;
      }
      continue;
    }
    // Already partly inside it: never let this step go deeper (that's how you'd end up through a
    // wall), then take the shortest way out instead of being pushed along the axis to the far end
    // of a long wall or table.
    if (axis === 'x' ? depthX(c, S.pos.x, ex) > depthX(c, prev, ex) : depthZ(c, S.pos.z, ez) > depthZ(c, prev, ez)) {
      if (axis === 'x') { S.pos.x = prev; S.vel.x = 0; } else { S.pos.z = prev; S.vel.z = 0; }
    }
    const o = escapeFrom(c, ex, ez, h);
    if (o) {
      S.pos.x += o[0];
      S.pos.z += o[1];
    }
  }
}

function moveAndCollide(dt) {
  const [ex, ez] = extentsFor(S.pose, S.facing, S.shape);
  const h = heightFor(S.pose, S.shape);
  // Sub-steps keep the slim collision box from tunnelling through thin walls.
  const vx = S.vel.x;
  const vz = S.vel.z;
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(vx), Math.abs(vz)) * dt / 0.06));
  for (let i = 0; i < steps; i++) {
    let prev = S.pos.x;
    S.pos.x += (vx * dt) / steps;
    resolveAxis('x', ex, ez, h, prev);
    prev = S.pos.z;
    S.pos.z += (vz * dt) / steps;
    resolveAxis('z', ex, ez, h, prev);
  }
  const prevY = S.pos.y;
  S.pos.y += S.vel.y * dt;
  const wasGround = S.onGround;
  S.onGround = false;
  for (const c of world.colliders) {
    if (!overlapsBox(c, S.pos.x, S.pos.y, S.pos.z, ex, ez, h)) continue;
    // Land only on tops we came down onto, bump only on undersides we rose into. Anything else is
    // something we're already partly inside, and snapping onto its top is what teleported players.
    if (S.vel.y <= 0 && prevY >= c.maxY - 0.02) {
      S.pos.y = c.maxY;
      S.onGround = true;
      S.vel.y = 0;
    } else if (S.vel.y > 0 && prevY + h <= c.minY + 0.02) {
      S.pos.y = c.minY - h;
      S.vel.y = 0;
    }
  }
  if (S.pos.y <= 0) {
    S.pos.y = 0;
    S.vel.y = 0;
    S.onGround = true;
  }
  // stay glued when walking off small ledges downward (onto the highest surface just below)
  if (!S.onGround && wasGround && S.vel.y <= 0) {
    let top = -1;
    for (const c of world.colliders) {
      if (c.maxY > top && c.maxY <= S.pos.y + 0.001 && S.pos.y - c.maxY < STEP && overlapsBox(c, S.pos.x, S.pos.y - STEP, S.pos.z, ex, ez, STEP)) top = c.maxY;
    }
    if (top >= 0) {
      S.pos.y = top;
      S.onGround = true;
      S.vel.y = 0;
    }
  }
  const bx = world.bounds - ex;
  const bz = world.boundsZ - ez;
  S.pos.x = clamp(S.pos.x, -bx, bx);
  S.pos.z = clamp(S.pos.z, -bz, bz);
}

function updateLocal(dt) {
  const P = S.players.get(S.me);
  if (!P) return;
  const look = input.consumeLook();
  if (S.mode === 'paint') {
    painter.update(dt);
    placeRoot(P.av);
    P.av.setPose(S.pose);
    return;
  }
  if (!ui.menuOpen) {
    S.yaw -= look.x;
    if (firstPerson() || S.mode === 'spectate') S.fpPitch = clamp(S.fpPitch - look.y, -1.35, 1.35);
    else S.pitch = clamp(S.pitch + look.y, S.cling || S.aiming ? -1.1 : -0.25, 1.2); // (look up at ceilings to stick to them)
  }
  if (S.mode === 'spectate') {
    flyCam(dt);
    return;
  }
  const frozen = S.mode === 'blind' || ui.menuOpen || S.mode === 'none' || S.lock;
  if (S.cling) {
    // Stuck: no gravity, no walking. Moving or jumping lets go.
    const m = frozen ? null : input.moveVector();
    const go = !frozen && (S.jumpQueued || Math.hypot(m.x, m.y) > 0.3);
    S.jumpQueued = false;
    if (go && S.mode === 'walk') unstick(true);
    else {
      S.vel.set(0, 0, 0);
      S.moving = false;
      placeRoot(P.av);
      P.av.setPose(S.pose);
      setLook(P, S.shape);
      return;
    }
  }
  // A little faster than before: the maps are bigger now.
  let speed = 6.6;
  if (inRound() && myRole() === 'seeker') speed = 7.6;
  else if (propGame()) speed = S.shape ? PROP_SPEED : 6.6;
  else if (inRound() && S.room.phase === 'seek') speed = 2.5;
  if (!S.shape) speed *= POSES[S.pose]?.speed || 1;
  const mv = frozen ? { x: 0, y: 0 } : input.moveVector();
  const sy = Math.sin(S.yaw);
  const cy = Math.cos(S.yaw);
  const wx = -sy * mv.y + cy * mv.x;
  const wz = -cy * mv.y - sy * mv.x;
  // Small, even physics steps: the same feel at any frame rate, and no falling through floors on
  // slow devices.
  const n = Math.max(1, Math.ceil(dt / 0.034));
  const step = dt / n;
  for (let i = 0; i < n; i++) {
    const k = Math.min(1, (S.onGround ? 12 : 6) * step);
    S.vel.x += (wx * speed - S.vel.x) * k;
    S.vel.z += (wz * speed - S.vel.z) * k;
    if (S.jumpQueued) {
      if (S.onGround && !frozen) {
        S.vel.y = JUMP_SPEED;
        S.onGround = false;
        sfx.jump();
      }
      S.jumpQueued = false;
    }
    S.vel.y -= 24 * step;
    moveAndCollide(step);
  }
  S.moving = Math.hypot(S.vel.x, S.vel.z) > 0.6;
  if (firstPerson()) S.facing = S.yaw + Math.PI;
  else if (Math.hypot(wx, wz) > 0.1) turnTo(lerpAngle(S.facing, Math.atan2(wx, wz), Math.min(1, dt * 12)));
  placeRoot(P.av);
  P.av.setPose(S.pose);
  setLook(P, S.shape);
  if (S.room.phase === 'seek' && amHiderAlive() && S.moving && !propGame()) {
    S.dripT -= dt;
    if (S.dripT <= 0) {
      fx.drip(S.pos, P.av.averageColor());
      S.dripT = 0.22;
    }
  }
}

// Put my figure where I am: upright and turned to face my way, or stuck flat to something.
function placeRoot(av) {
  av.root.position.copy(S.pos);
  if (S.cling) av.root.quaternion.copy(S.cling.q);
  else av.root.rotation.set(0, S.facing, 0);
}

const _f = new THREE.Vector3();
const _e = new THREE.Euler();
function flyCam(dt) {
  const mv = ui.menuOpen ? { x: 0, y: 0 } : input.moveVector();
  _f.set(0, 0, -1).applyEuler(_e.set(S.fpPitch, S.yaw, 0, 'YXZ'));
  const rx = Math.cos(S.yaw);
  const rz = -Math.sin(S.yaw);
  const sp = 13 * dt;
  S.specPos.addScaledVector(_f, mv.y * sp);
  S.specPos.x += rx * mv.x * sp;
  S.specPos.z += rz * mv.x * sp;
  if (input.up) S.specPos.y += 9 * dt;
  if (input.down) S.specPos.y -= 9 * dt;
  const lim = Math.max(world.bounds, world.boundsZ) + 15;
  S.specPos.x = clamp(S.specPos.x, -lim, lim);
  S.specPos.z = clamp(S.specPos.z, -lim, lim);
  S.specPos.y = clamp(S.specPos.y, 0.6, world.wallH ? world.wallH - 0.4 : 60); // stay under the ceiling
}

const _t = new THREE.Vector3();
const _d = new THREE.Vector3();
function updateCamera(dt) {
  if (S.mode === 'paint') return;
  if (S.mode === 'spectate') {
    camera.position.copy(S.specPos);
    camera.rotation.set(S.fpPitch, S.yaw, 0, 'YXZ');
    return;
  }
  if (firstPerson()) {
    // Eye level of the bigger round head; eased over steps and landings so the view doesn't jolt.
    const ey = S.pos.y + 1.4;
    S.camY = S.camY === null || Math.abs(ey - S.camY) > 3 ? ey : S.camY + (ey - S.camY) * (1 - Math.exp(-dt * 18));
    camera.position.set(S.pos.x, S.camY, S.pos.z);
    camera.rotation.set(S.fpPitch, S.yaw, 0, 'YXZ');
    S.camTSet = false;
    return;
  }
  const h = heightFor(S.pose, S.shape);
  let tx = S.pos.x;
  let ty = S.pos.y + Math.min(h, 1.5) * 0.8 + 0.3;
  let tz = S.pos.z;
  if (S.cling) {
    // stuck to something: look at it from a little way out in front
    const { center: c, n } = S.cling;
    tx = c.x + n.x * 0.7;
    ty = c.y + n.y * 0.7 + (n.y > 0.7 ? 0.4 : 0);
    tz = c.z + n.z * 0.7;
  }
  // Aiming where to stick: look over the shoulder, so the crosshair isn't on your own figure.
  S.camSide += ((S.aiming ? 0.85 : 0) - S.camSide) * Math.min(1, dt * 8);
  if (Math.abs(S.camSide) > 0.01) {
    tx += Math.cos(S.yaw) * S.camSide;
    tz -= Math.sin(S.yaw) * S.camSide;
  }
  // Follow a smoothed point: soaks up the small nudges from bumping into things, and glides over
  // steps, landings and pose changes instead of jolting.
  const T = S.camT;
  if (!S.camTSet || Math.hypot(T.x - tx, T.y - ty, T.z - tz) > 3) {
    T.set(tx, ty, tz);
    S.camTSet = true;
  } else {
    const kh = 1 - Math.exp(-dt * 25);
    T.x += (tx - T.x) * kh;
    T.z += (tz - T.z) * kh;
    T.y += (ty - T.y) * (1 - Math.exp(-dt * 12));
  }
  S.camY = T.y;
  _t.copy(T);
  _d.set(Math.sin(S.yaw) * Math.cos(S.pitch), Math.sin(S.pitch), Math.cos(S.yaw) * Math.cos(S.pitch));
  let dist = S.camDist;
  // Walls, tall things and anything overhead stop the camera; it may pass over chairs, bins and
  // other low clutter, so it doesn't keep zooming in and out as you walk through a room.
  const hit = world.rayHit(_t, _d, dist + 0.3, 1.2);
  if (hit !== null) dist = Math.max(0.5, hit - 0.25);
  // Looking up (to aim at a ceiling): come in close rather than sink into the floor.
  if (S.pitch < 0) dist = Math.min(dist, Math.max(0.6, (_t.y - 0.25) / -Math.sin(S.pitch)));
  // Pull in at once (never look through walls) but ease back out, so brushing past a prop
  // doesn't make the camera jump back and forth.
  S.camCur = dist < S.camCur ? dist : S.camCur + (dist - S.camCur) * Math.min(1, dt * 6);
  camera.position.copy(_t).addScaledVector(_d, S.camCur);
  keepCameraClear(camera.position);
  if (camera.position.y < 0.15) camera.position.y = 0.15;
  camera.lookAt(_t);
}

const _rp = new THREE.Vector3();
// Keep the third-person camera a little away from walls (so it can't peek through them at a
// glancing angle) and above any low furniture it would otherwise end up inside.
const CAM_PAD = 0.22;
function keepCameraClear(p) {
  for (const c of world.colliders) {
    if (c.minY < 0.5 && c.maxY - c.minY < 1.2) {
      if (p.y < c.maxY + 0.15 && p.x > c.minX - 0.1 && p.x < c.maxX + 0.1 && p.z > c.minZ - 0.1 && p.z < c.maxZ + 0.1) p.y = c.maxY + 0.15;
      continue;
    }
    const dx = p.x - clamp(p.x, c.minX, c.maxX);
    const dy = p.y - clamp(p.y, c.minY, c.maxY);
    const dz = p.z - clamp(p.z, c.minZ, c.maxZ);
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 >= CAM_PAD * CAM_PAD || d2 < 1e-10) continue;
    const d = Math.sqrt(d2);
    const k = (CAM_PAD - d) / d;
    p.x += dx * k;
    p.y += dy * k;
    p.z += dz * k;
  }
}

const _rq = new THREE.Quaternion();
function updateRemotes(dt) {
  const rt = performance.now() - INTERP_MS;
  const k = 1 - Math.exp(-dt * 30); // a light touch, only to hide small corrections
  const phase = S.room.phase;
  for (const [id, P] of S.players) {
    if (id === S.me || !P.tgt) continue;
    const r = P.av.root;
    const t = P.tgt;
    const b = P.buf;
    if (b && b.length) {
      while (b.length > 2 && b[1].t <= rt) b.shift();
      const a = b[0];
      const c = b[1];
      let yaw;
      if (!c || rt <= a.t) {
        _rp.set(a.x, a.y, a.z);
        yaw = a.yaw;
      } else if (rt < c.t) {
        const u = (rt - a.t) / (c.t - a.t);
        _rp.set(a.x + (c.x - a.x) * u, a.y + (c.y - a.y) * u, a.z + (c.z - a.z) * u);
        yaw = lerpAngle(a.yaw, c.yaw, u);
      } else {
        // An update is late: keep going the same way for a moment.
        const ahead = Math.min(rt - c.t, 60) / Math.max(16, c.t - a.t);
        _rp.set(c.x + (c.x - a.x) * ahead, c.y, c.z + (c.z - a.z) * ahead);
        yaw = c.yaw;
      }
      if (r.position.distanceToSquared(_rp) > 9) r.position.copy(_rp);
      else r.position.lerp(_rp, k);
      if (t.q) {
        // stuck flat to something
        _rq.set(t.q[0], t.q[1], t.q[2], t.q[3]).normalize();
        if (!P.av.stuck) r.quaternion.copy(_rq);
        else r.quaternion.slerp(_rq, k);
      } else if (P.av.stuck) r.rotation.set(0, yaw, 0);
      else r.rotation.y = lerpAngle(r.rotation.y, yaw, k);
      P.av.setStuck(!!t.q);
    }
    P.av.setPose(t.pose);
    setLook(P, t.prop);
    if (phase === 'seek' && P.info.role === 'hider' && P.info.alive && t.mv && r.visible && !propGame()) {
      P.dripT -= dt;
      if (P.dripT <= 0) {
        fx.drip(r.position, P.av.averageColor());
        P.dripT = 0.22;
      }
    }
  }
}

function sendState(now, force = false) {
  if (S.mode === 'spectate' || !socket.connected || !S.me) return;
  if (!force && now - S.lastSend < 50) return;
  if (!force) S.lastSend = now;
  const msg = { p: [r2(S.pos.x), r2(S.pos.y), r2(S.pos.z)], r: r2(normAngle(S.facing)), pose: S.pose, mv: S.moving ? 1 : 0, pr: propGame() ? S.shape || '' : '', t: Math.round(performance.now()) };
  if (S.cling) {
    const q = S.cling.q;
    msg.q = [q.x, q.y, q.z, q.w].map((v) => Math.round(v * 1000) / 1000);
  }
  if (force) socket.emit('state', msg);
  else socket.volatile.emit('state', msg);
}

// ---------------------------------------------------------------------------
// HUD
// ---------------------------------------------------------------------------
const PHASE_NAMES = { lobby: 'LOBBY', hide: 'HIDE', seek: 'HUNT', play: 'ROULETTE', results: 'ROUND OVER', final: 'FINAL' };
const fmt = (n) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;

function updateHud(now) {
  const s = S.room;
  const me = meInfo();
  if (!s || !me) return;
  const rem = remaining();
  const secs = Math.ceil(rem);
  if (atTable()) return updateTableHud(s, me, secs);
  const round = inRound();
  ui.phase(PHASE_NAMES[s.phase] || '', s.phaseEnd ? fmt(secs) : '', round && secs <= 10);
  if (round && secs <= 5 && secs > 0 && secs !== S.lastBeep) {
    S.lastBeep = secs;
    sfx.beep();
  }
  if (!round || secs > 5) S.lastBeep = -1;
  if (s.phase === 'hide' && rem < 1.5 && S.paintDirty) sendPaintNow();

  ui.hiders(round ? s.players.filter((p) => p.role === 'hider').map((p) => p.alive) : []);
  const prop = propGame();
  if (round) {
    if (me.role === 'seeker') ui.role('🎯 SEEKER', 'seeker');
    else if (me.role === 'hider') ui.role(me.alive ? (prop ? `📦 ${thingName(S.shape).toUpperCase()}` : '🎨 HIDER') : '💥 SPLATTED', 'hider');
    else ui.role('👀 SPECTATING', '');
  } else ui.role('', '');
  ui.blind(S.mode === 'blind', secs);

  const seekNow = s.phase === 'seek';
  const shooting = seekNow && amSeeker() && S.mode === 'walk';
  const becoming = canBecome();
  const propHider = prop && round && amHiderAlive() && S.mode === 'walk';
  const clingOk = (canCling() || !!S.cling) && S.mode === 'walk';
  ui.actions({
    cling: clingOk,
    paint: canPaint() && !prop,
    become: becoming,
    lock: becoming && !!S.shape,
    decoy: propHider,
    burst: propHider && seekNow,
    taunt: (seekNow && amHiderAlive()) || s.phase === 'lobby',
    sniff: shooting,
    fire: shooting && isTouch,
    jump: isTouch && S.mode !== 'blind' && S.mode !== 'paint',
    pose: !firstPerson() && S.mode === 'walk' && !(round && myRole() === 'spectator') && !S.shape,
  });
  ui.pose(S.pose);
  if (clingOk) ui.cling(S.cling ? 'stuck' : S.aiming ? 'aim' : 'idle');
  if (prop) ui.abilities(me.decoys || 0, me.bursts || 0, S.lock);
  const changeLeft = seekNow ? Math.max(0, S.nextChange - now) : 0;
  if (becoming) ui.crosshair(input.locked || isTouch, changeLeft / CHANGE_MS);
  else if (S.aiming) ui.crosshair(true, 0);
  else ui.crosshair(shooting && (input.locked || isTouch), Math.max(0, (S.nextShot - now) / S.shotDur));
  ui.cooldown('becomeBtn', changeLeft);
  ui.cooldown('sniffBtn', Math.max(0, S.nextSniff - now));
  ui.cooldown('tauntBtn', Math.max(0, S.nextTaunt - now));
  if (isTouch) ui.cooldown('fireBtn', Math.max(0, S.nextShot - now));

  let hint = '';
  if (S.mode === 'spectate') hint = isTouch ? 'Spectating: move with the stick, drag to look' : 'Spectating: WASD to fly, Space/C for up/down';
  else if (S.mode === 'paint' || S.mode === 'blind') hint = '';
  else if (S.aiming) {
    const why = S.aimFit && !S.aimFit.ok && ghost.root.visible ? `${S.aimFit.why} · ` : '';
    hint = why + (isTouch ? 'Aim the dot at a wall, the ceiling or a table, then tap ✔ (or tap the spot)' : 'Aim at a wall, the ceiling or a table · C or click to stick · Z/X turn · Esc cancels');
  } else if (S.cling) hint = isTouch ? 'Stuck! Pose and paint here · move or jump to let go' : 'Stuck! 1–0, -, = to pose · Z/X turn · E paint · move or jump to let go';
  else if (shooting) {
    if (isTouch) hint = 'Tap anything suspicious to splat it';
    else if (!input.locked && !input.lockUnavailable) hint = 'Click to aim with the mouse';
    else if (input.lockUnavailable) hint = 'Click anything suspicious to splat it · drag to look';
    else hint = 'Click to splat · Q to sniff · Esc frees the mouse';
  } else if (prop && becoming) {
    const t = S.target ? `${thingName(S.target.key)}: ${isTouch ? 'tap 🎭' : 'E or click'} to become it` : '';
    if (S.lock) hint = isTouch ? 'Locked in place · tap 🔓 to move' : 'Locked in place · R to move';
    else if (t) hint = t;
    else if (!isTouch && !input.locked && !input.lockUnavailable) hint = 'Click to aim, then point at a thing to copy it';
    else if (s.phase === 'hide') hint = isTouch ? 'Aim the dot at a thing (or tap it) to become it' : 'Aim at a thing, E to become it · Z/X turn · R lock';
    else if (seekNow) hint = isTouch ? 'You whistle every 30 s · 🔒 lock · 👥 decoy · ✨ burst' : 'You whistle every 30 s · R lock · G decoy · V burst · T taunt';
    else hint = isTouch ? 'Practise: aim at a thing and tap 🎭' : 'Practise: click, aim at any thing, press E to become it';
  } else if (s.phase === 'hide' && myRole() === 'hider') hint = isTouch ? 'Find a spot (📌 sticks you to walls), then tap 🎨 Paint' : 'Find a spot, E to paint · 1–0, -, = to pose · C sticks you to a wall or the ceiling';
  else if (seekNow && amHiderAlive()) hint = 'Stay still! Moving leaves drips · Taunt for points';
  else if (s.phase === 'lobby') hint = isTouch ? 'Practise: tap 🎨 Paint to try camouflage, 📌 to stick to a wall' : 'Click to look around · WASD move · Space jump · E paint · C stick · 1–0 poses · Enter chat';
  ui.hint(hint);
}

// Black Roulette: whose turn it is and their clock; the table view draws the rest.
function updateTableHud(s, me, secs) {
  if (s.phase === 'play') {
    const left = splatView.turnSeconds(S.offset);
    const mine = splatView.clockMine;
    ui.phase(splatView.turnLabel() || 'ROULETTE', left !== null ? fmt(left) : '', mine && left !== null && left <= 5);
    if (mine && left !== null && left <= 5 && left > 0 && left !== S.lastBeep) {
      S.lastBeep = left;
      sfx.beep();
    }
    if (!mine || left === null || left > 5) S.lastBeep = -1;
  } else ui.phase(PHASE_NAMES[s.phase] || '', s.phaseEnd ? fmt(secs) : '', false);
  ui.hiders([]);
  ui.role(me.role === 'player' ? (me.alive ? '🕯️ AT THE TABLE' : '☠️ YOU ARE DEAD') : '👀 WATCHING', me.role === 'player' && me.alive ? 'hider' : '');
  ui.blind(false, 0);
  ui.actions({ taunt: false, pose: false });
  ui.crosshair(false, 0);
  ui.hint('');
}

// ---------------------------------------------------------------------------
// Main loop
// ---------------------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const frameSecs = (now - last) / 1000;
  const dt = Math.min(0.1, frameSecs);
  last = now;
  const t = now / 1000;
  const table = S.room && S.me && atTable();
  if (table) {
    // dragging at the table looks around from your seat
    const look = input.consumeLook();
    splatView.lookAround(look.x, look.y);
    splatView.update(dt, t);
    splatView.updateCamera(camera, dt, t);
    updateHud(now);
  } else if (S.room && S.me) {
    updateLocal(dt);
    updateRemotes(dt);
    updateDecoys(dt);
    refreshVisibilityCheap();
    updateCamera(dt);
    updateAim();
    updateTarget();
    sendState(now);
    updateHud(now);
  } else {
    const a = t * 0.05;
    camera.position.set(Math.cos(a) * 24, 10, Math.sin(a) * 24);
    camera.lookAt(0, 1.5, 0);
  }
  if (world.tick) world.tick(dt, t);
  fx.update(dt);
  for (const [id, P] of S.players) P.av.update(dt, t, id === S.me ? S.moving && S.onGround : !!(P.tgt && P.tgt.mv));
  const usePost = !!(table && post && gfx !== 'low');
  if (usePost !== postOn) {
    postOn = usePost;
    document.body.classList.toggle('postfx', usePost);
  }
  if (usePost) {
    post.heat = world.heat || [];
    post.render(scene, camera, dt, t);
  } else renderer.render(scene, camera);
  watchPerf(frameSecs);
  requestAnimationFrame(frame);
}

let lastVisKey = '';
function refreshVisibilityCheap() {
  const key = `${S.mode}|${firstPerson()}`;
  if (key !== lastVisKey) {
    lastVisKey = key;
    refreshVisibility();
  }
}

requestAnimationFrame(frame);

// ---------------------------------------------------------------------------
// Boot: join straight from a shared link
// ---------------------------------------------------------------------------
const urlRoom = (new URLSearchParams(location.search).get('room') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
if (urlRoom && store.sget('hs:room') === urlRoom) {
  ui.showHome(urlRoom);
  request('room:join', { code: urlRoom, name: ui.name(), clientId });
} else {
  ui.showHome(urlRoom.length === 4 ? urlRoom : null);
}

// Debug handle for the browser console (world is a getter because maps rebuild it).
window.__hs = { S, camera, scene, renderer, painter, input, sfx, fx, splatView, chat, post, get world() { return world; } };
