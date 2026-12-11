'use strict';
/*
 * Color Blind — room server.
 * Serves the game, hands out join links + QR codes, and runs the rounds
 * (roles, timers, tags, scores). Movement is relayed between players.
 */
const express = require('express');
const http = require('http');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const QRCode = require('qrcode');
const { Server } = require('socket.io');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_URL = (process.env.PUBLIC_URL || '').trim().replace(/\/+$/, '');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 1e6, pingInterval: 10000, pingTimeout: 15000 });

app.disable('x-powered-by');
app.set('trust proxy', 1); // Render and most hosts sit behind one proxy
app.get('/healthz', (_req, res) => res.json({ ok: true, rooms: rooms.size }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/vendor/three', express.static(path.join(__dirname, 'node_modules', 'three')));

// ---------------------------------------------------------------------------
// Join links
// ---------------------------------------------------------------------------
function lanAddresses() {
  const virtual = /vethernet|virtualbox|vmware|wsl|hyper-v|docker|loopback|bluetooth|tailscale|zerotier|vpn|default switch|utun|tap|tun\d/i;
  const out = [];
  for (const [name, infos] of Object.entries(os.networkInterfaces())) {
    for (const info of infos || []) {
      const v4 = info.family === 'IPv4' || info.family === 4;
      if (!v4 || info.internal || info.address.startsWith('169.254.')) continue;
      let score = 0;
      if (virtual.test(name)) score -= 10;
      if (/wi-?fi|wlan|wireless|^en\d|^eth|ethernet/i.test(name)) score += 3;
      if (info.address.startsWith('192.168.')) score += 2;
      else if (info.address.startsWith('10.')) score += 1;
      out.push({ name, address: info.address, score });
    }
  }
  return out.sort((a, b) => b.score - a.score);
}

function isLocalHost(host) {
  return /^(localhost|127\.\d+\.\d+\.\d+|\[::1\])(:\d+)?$/i.test(host || '');
}

// A LAN address like 192.168.1.20:3000 (as opposed to a public domain).
function isPrivateHost(host) {
  const h = String(host || '').replace(/:\d+$/, '');
  return /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h) || h.endsWith('.local');
}

app.get('/api/info', (req, res) => {
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  const proto = req.protocol || 'http';
  const current = `${proto}://${host}`;
  let base = current;
  let options = [];
  if (PUBLIC_URL) {
    base = PUBLIC_URL;
  } else if (isLocalHost(host) || isPrivateHost(host)) {
    // Running on someone's computer: offer its Wi-Fi/Ethernet addresses.
    const lan = lanAddresses().map((a) => ({ label: `${a.address} (${a.name})`, url: `http://${a.address}:${PORT}` }));
    if (isLocalHost(host)) {
      base = lan.length ? lan[0].url : current;
      options = lan;
    } else {
      options = lan.filter((o) => o.url !== current);
      if (options.length) options.unshift({ label: `${host} (current)`, url: current });
    }
  }
  // On a public domain (e.g. Render) the current address is the join link.
  const lanCount = isLocalHost(host) ? options.length : 1;
  res.json({ base, options, localOnly: !PUBLIC_URL && lanCount === 0 });
});

app.get('/api/qr', async (req, res) => {
  const text = String(req.query.text || '');
  if (!text || text.length > 400) return res.status(400).end();
  try {
    const svg = await QRCode.toString(text, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#1b1530', light: '#ffffff' } });
    res.type('image/svg+xml').set('Cache-Control', 'no-store').send(svg);
  } catch {
    res.status(500).end();
  }
});

// ---------------------------------------------------------------------------
// Rooms
// ---------------------------------------------------------------------------
const rooms = new Map();
const links = new Map(); // socket.id -> { code, pid }
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const MAX_PLAYERS = 12;
const HUES = 12;
// Three game modes, each with its own maps.
// color: paint your mannequin to blend in. prop: turn into everyday things (prop hunt).
// splat: Black Roulette, a turn-based revolver showdown around a table (see splat-game.js).
const GAMES = {
  color: ['courtyard', 'gallery', 'mansion', 'market'],
  prop: ['house', 'office', 'diner'],
  splat: ['crypt'],
};
const DEFAULT_SETTINGS = { game: 'color', hideTime: 120, seekTime: 150, seekers: 0, rounds: 3, infect: false, map: 'courtyard', bots: 1 };
const LIMITS = { hideTime: [20, 240], seekTime: [30, 600], seekers: [0, 5], rounds: [1, 20], bots: [0, 5] };
const SHOT_RANGE = 72; // maps are scaled up, so seekers can shoot further
const SHOT_HIT_MS = 250; // seeker reload after a hit
const SHOT_MISS_MS = 750; // ...and after a miss or a decoy
const SHOT_GRACE = 100; // allowance for network jitter, so a shot fired right on time isn't dropped
const POSE_COUNT = 12;
// Prop Blind abilities (per hider, per round) and the whistle every hider gives off during the hunt.
const DECOYS = 3;
const BURSTS = 2; // bursts into copies
const BURST_COPIES = 4; // copies per burst
const BURST_RANGE = 7; // how far from the hider a copy may land
const WHISTLE_MS = 30000;
const PROP_KEY = /^[a-z][a-zA-Z]{1,23}(\.\d{1,2})?$/;
const mapsFor = (room) => GAMES[room.settings.game] || GAMES.color;

// The map a lobby shows / the next round uses.
function lobbyMap(room) {
  const maps = mapsFor(room);
  if (room.settings.map !== 'random') return room.settings.map;
  return maps.includes(room.mapId) ? room.mapId : maps[0];
}
function roundMap(room) {
  if (room.settings.map !== 'random') return room.settings.map;
  const maps = mapsFor(room);
  const others = maps.filter((m) => m !== room.mapId);
  return others.length ? others[crypto.randomInt(others.length)] : maps[0];
}

function makeCode() {
  let code;
  do {
    code = Array.from({ length: 4 }, () => CODE_CHARS[crypto.randomInt(CODE_CHARS.length)]).join('');
  } while (rooms.has(code));
  return code;
}

function cleanName(name, room) {
  let n = String(name || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16);
  if (!n) n = `Player${100 + crypto.randomInt(900)}`;
  if (room) {
    const taken = new Set([...room.players.values()].map((p) => p.name.toLowerCase()));
    let base = n.slice(0, 13);
    let i = 2;
    while (taken.has(n.toLowerCase())) n = `${base}${i++}`;
  }
  return n;
}

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function num(v, lo, hi, dflt = 0) {
  const n = Number(v);
  if (!Number.isFinite(n)) return dflt;
  return Math.min(hi, Math.max(lo, n));
}

function createRoom() {
  const room = {
    chat: [], // the last CHAT_KEEP messages, sent to anyone who joins
    code: makeCode(),
    hostId: null,
    phase: 'lobby',
    phaseEnd: 0,
    round: 0,
    settings: { ...DEFAULT_SETTINGS },
    mapId: DEFAULT_SETTINGS.map,
    mapSeed: crypto.randomInt(1, 2 ** 31 - 1), // decides where the giant toys go
    players: new Map(),
    decoys: [],
    bots: [], // Black Roulette computer players (only while a game runs)
    splat: null, // Black Roulette table state
    nextWhistle: 0,
    result: null,
    caught: [],
    lastScoreTick: 0,
    createdAt: Date.now(),
  };
  rooms.set(room.code, room);
  return room;
}

function nextHue(room) {
  const used = new Set([...room.players.values()].map((p) => p.hue));
  for (let i = 0; i < HUES; i++) if (!used.has(i)) return i;
  return crypto.randomInt(HUES);
}

function addPlayer(room, socket, name, clientId) {
  const p = {
    id: crypto.randomBytes(4).toString('hex'),
    clientId: String(clientId || '').slice(0, 64),
    socketId: socket.id,
    name: cleanName(name, room),
    hue: nextHue(room),
    role: 'none',
    startRole: 'none',
    alive: true,
    score: 0,
    connected: true,
    spawn: 0,
    timesSeeker: 0,
    pos: [0, 0, 0],
    yaw: 0,
    pose: 0,
    mv: 0,
    paint: null,
    prop: '',
    decoys: 0,
    bursts: 0,
    nextShot: 0,
    nextSniff: 0,
    nextTaunt: 0,
    lastPaint: 0,
    char: -1, // Black Roulette character (-1: pick one for me)
    dropTimer: null,
  };
  if (room.phase === 'hide' || room.phase === 'seek' || room.phase === 'play') {
    p.role = 'spectator';
    p.alive = false;
  }
  room.players.set(p.id, p);
  return p;
}

function publicState(room) {
  return {
    code: room.code,
    hostId: room.hostId,
    phase: room.phase,
    phaseEnd: room.phaseEnd,
    now: Date.now(),
    round: room.round,
    settings: room.settings,
    mapId: room.mapId,
    mapSeed: room.mapSeed,
    decoys: room.decoys,
    result: room.result,
    splat: splat.view(room),
    players: [...room.players.values(), ...room.bots].map((p) => ({
      id: p.id,
      name: p.name,
      hue: p.hue,
      role: p.role,
      alive: p.alive,
      score: p.score,
      connected: p.connected,
      spawn: p.spawn || 0,
      decoys: p.decoys || 0,
      bursts: p.bursts || 0,
      char: p.char,
      face: p.faceV || 0, // (the photo itself is sent once, on its own: see 'face')
      bot: !!p.bot,
    })),
  };
}

const splat = require('./splat-game')({ io, broadcast, setPhase });

function broadcast(room) {
  io.to(room.code).emit('room:state', publicState(room));
}

function connectedPlayers(room) {
  return [...room.players.values()].filter((p) => p.connected);
}

function ensureHost(room) {
  const host = room.players.get(room.hostId);
  if (host && host.connected) return;
  const next = connectedPlayers(room)[0] || [...room.players.values()][0];
  room.hostId = next ? next.id : null;
}

function removePlayer(room, pid) {
  const p = room.players.get(pid);
  if (!p) return;
  clearTimeout(p.dropTimer);
  room.players.delete(pid);
  if (p.socketId) links.delete(p.socketId);
  if (!room.players.size) {
    rooms.delete(room.code);
    return;
  }
  ensureHost(room);
  checkRoundEnd(room);
  splat.leave(room, pid);
  io.to(room.code).emit('player:left', { id: pid });
  broadcast(room);
}

// ---------------------------------------------------------------------------
// Round flow
// ---------------------------------------------------------------------------
function setPhase(room, phase, seconds) {
  room.phase = phase;
  room.phaseEnd = seconds ? Date.now() + seconds * 1000 : 0;
}

function toLobby(room, notice) {
  setPhase(room, 'lobby', 0);
  room.mapId = lobbyMap(room);
  room.decoys = [];
  splat.reset(room);
  for (const p of room.players.values()) {
    p.role = 'none';
    p.alive = true;
    p.decoys = 0;
    p.bursts = 0;
  }
  broadcast(room);
  if (notice) io.to(room.code).emit('notice', notice);
}

function startGame(room) {
  for (const p of room.players.values()) {
    p.score = 0;
    p.timesSeeker = 0;
  }
  room.round = 0;
  if (room.settings.game === 'splat') splat.makeBots(room, room.settings.bots);
  startRound(room);
}

// Humans plus bots at a Black Roulette table.
function splatSeats(room) {
  return Math.min(splat.SEATS, connectedPlayers(room).length + (room.settings.bots || 0));
}

function startRound(room) {
  if (room.settings.game === 'splat') {
    room.round += 1;
    room.mapId = roundMap(room);
    if (!splat.startRound(room)) {
      room.round -= 1;
      toLobby(room, 'Black Roulette needs 2 players: add a bot or invite a friend.');
    }
    return;
  }
  const active = connectedPlayers(room);
  if (active.length < 2) return toLobby(room, 'Need at least 2 players to play.');
  room.round += 1;
  room.mapId = roundMap(room);
  room.mapSeed = crypto.randomInt(1, 2 ** 31 - 1); // fresh giant-toy layout every round
  const auto = Math.max(1, Math.round(active.length / 4));
  const want = room.settings.seekers || auto;
  const nSeek = Math.min(Math.max(1, want), active.length - 1);
  shuffle(active).sort((a, b) => a.timesSeeker - b.timesSeeker);
  const seekers = new Set(active.slice(0, nSeek).map((p) => p.id));
  const hiderSpawns = shuffle([...Array(16).keys()]);
  let h = 0;
  let s = 0;
  const props = room.settings.game === 'prop';
  room.decoys = [];
  for (const p of room.players.values()) {
    p.paint = null;
    p.prop = '';
    p.decoys = props ? DECOYS : 0;
    p.bursts = props ? BURSTS : 0;
    p.nextShot = 0;
    p.nextSniff = 0;
    p.nextTaunt = 0;
    if (!p.connected) {
      p.role = 'spectator';
      p.alive = false;
    } else if (seekers.has(p.id)) {
      p.role = 'seeker';
      p.alive = true;
      p.timesSeeker += 1;
      p.spawn = s++;
    } else {
      p.role = 'hider';
      p.alive = true;
      p.spawn = hiderSpawns[h++ % hiderSpawns.length];
    }
    p.startRole = p.role;
  }
  room.result = null;
  room.caught = [];
  setPhase(room, 'hide', room.settings.hideTime);
  broadcast(room);
}

function aliveHiders(room) {
  return [...room.players.values()].filter((p) => p.role === 'hider' && p.alive);
}

function endRound(room, winner) {
  if (room.phase !== 'hide' && room.phase !== 'seek') return;
  const survivors = aliveHiders(room).map((p) => p.id);
  for (const id of survivors) room.players.get(id).score += 100;
  if (winner === 'seekers') {
    for (const p of room.players.values()) if (p.startRole === 'seeker') p.score += 50;
  }
  room.result = { winner, survivors, caught: room.caught.slice() };
  setPhase(room, 'results', 12);
  broadcast(room);
}

function checkRoundEnd(room) {
  if (room.phase !== 'hide' && room.phase !== 'seek') return;
  const hiders = aliveHiders(room);
  const seekers = [...room.players.values()].filter((p) => p.role === 'seeker' && p.connected);
  if (!hiders.length) endRound(room, 'seekers');
  else if (!seekers.length) endRound(room, 'hiders');
}

function advance(room) {
  switch (room.phase) {
    case 'hide':
      setPhase(room, 'seek', room.settings.seekTime);
      room.lastScoreTick = Date.now();
      room.nextWhistle = Date.now() + WHISTLE_MS;
      broadcast(room);
      break;
    case 'seek':
      endRound(room, 'hiders');
      break;
    case 'results':
      if (room.round < room.settings.rounds) startRound(room);
      else {
        setPhase(room, 'final', 20);
        broadcast(room);
      }
      break;
    case 'final':
      toLobby(room);
      break;
    default:
      room.phaseEnd = 0;
  }
}

setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    if (room.phase === 'seek' && now - room.lastScoreTick >= 1000) {
      const ticks = Math.floor((now - room.lastScoreTick) / 1000);
      room.lastScoreTick += ticks * 1000;
      for (const p of aliveHiders(room)) p.score += ticks;
    }
    // Prop Blind: every hider whistles every 30 s during the hunt, so nobody can hide forever.
    if (room.phase === 'seek' && room.settings.game === 'prop' && room.nextWhistle && now >= room.nextWhistle) {
      room.nextWhistle += WHISTLE_MS;
      for (const p of aliveHiders(room)) io.to(room.code).emit('fx', { type: 'whistle', id: p.id, point: p.pos.map(r2) });
    }
    if (room.phaseEnd && now >= room.phaseEnd) advance(room);
  }
}, 250);

// Black Roulette: scheduled moves, bots and turn timers.
setInterval(() => {
  for (const room of rooms.values()) if (room.splat) splat.tick(room);
}, 100);

// Position snapshots, ~20 Hz
const r2 = (n) => Math.round(n * 100) / 100;
setInterval(() => {
  for (const room of rooms.values()) {
    const ps = {};
    let any = false;
    for (const p of room.players.values()) {
      ps[p.id] = [r2(p.pos[0]), r2(p.pos[1]), r2(p.pos[2]), r2(p.yaw), p.pose, p.mv, p.prop, p.st || 0, p.q || 0];
      any = true;
    }
    if (any) io.to(room.code).volatile.emit('snap', ps);
  }
}, 50);

// ---------------------------------------------------------------------------
// Sockets
// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// Chat
// ---------------------------------------------------------------------------
const CHAT_MAX = 120; // characters per message
const CHAT_KEEP = 40; // messages a room remembers
const CHAT_BURST = 5; // messages in a row before the limit kicks in
const CHAT_REFILL = 1500; // ms to earn one more message

// One line of plain text: no control or direction-changing characters, no runs of spaces.
function cleanChat(t) {
  const s = String(t ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b\u200c\u200e\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, ' ').replace(/\s+/g, ' ').trim();
  return Array.from(s).slice(0, CHAT_MAX).join('');
}

function ctxOf(socket) {
  const link = links.get(socket.id);
  if (!link) return {};
  const room = rooms.get(link.code);
  const p = room && room.players.get(link.pid);
  return p ? { room, p } : {};
}

function leave(socket) {
  const { room, p } = ctxOf(socket);
  links.delete(socket.id);
  if (room) {
    socket.leave(room.code);
    if (p) removePlayer(room, p.id);
  }
}

function attach(socket, room, p) {
  links.set(socket.id, { code: room.code, pid: p.id });
  p.socketId = socket.id;
  socket.join(room.code);
  for (const q of room.players.values()) {
    if (q.paint && q.id !== p.id) socket.emit('paint', { id: q.id, img: q.paint });
    if (q.face) socket.emit('face', { id: q.id, v: q.faceV, img: q.face });
  }
  socket.emit('chat:history', room.chat);
}

io.on('connection', (socket) => {
  socket.on('room:create', (d, ack) => {
    if (typeof ack !== 'function') return;
    leave(socket);
    const room = createRoom();
    const p = addPlayer(room, socket, d && d.name, d && d.clientId);
    room.hostId = p.id;
    attach(socket, room, p);
    ack({ ok: true, code: room.code, you: p.id });
    broadcast(room);
  });

  socket.on('room:join', (d, ack) => {
    if (typeof ack !== 'function') return;
    const code = String((d && d.code) || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
    const room = rooms.get(code);
    if (!room) return ack({ ok: false, error: `Room ${code || '????'} not found. Check the code or ask the host for a new link.` });
    const clientId = String((d && d.clientId) || '').slice(0, 64);
    let p = clientId ? [...room.players.values()].find((q) => q.clientId === clientId) : null;
    const current = links.get(socket.id);
    if (current && !(p && current.pid === p.id)) leave(socket);
    if (p) {
      if (p.socketId && p.socketId !== socket.id) {
        const old = io.sockets.sockets.get(p.socketId);
        links.delete(p.socketId);
        if (old) {
          old.emit('kicked', 'You joined this room from another tab.');
          old.leave(room.code);
        }
      }
      clearTimeout(p.dropTimer);
      p.connected = true;
      if (d && d.name && cleanName(d.name) !== p.name) {
        room.players.delete(p.id);
        p.name = cleanName(d.name, room);
        room.players.set(p.id, p);
      }
    } else {
      if (room.players.size >= MAX_PLAYERS) return ack({ ok: false, error: 'That room is full (12 players).' });
      p = addPlayer(room, socket, d && d.name, clientId);
    }
    attach(socket, room, p);
    ensureHost(room);
    ack({ ok: true, code: room.code, you: p.id, paint: p.paint });
    broadcast(room);
  });

  socket.on('room:leave', () => leave(socket));

  socket.on('room:settings', (d) => {
    const { room, p } = ctxOf(socket);
    if (!room || room.hostId !== p.id || room.phase !== 'lobby' || !d) return;
    const s = room.settings;
    if (d.hideTime !== undefined) s.hideTime = Math.round(num(d.hideTime, ...LIMITS.hideTime, s.hideTime));
    if (d.seekTime !== undefined) s.seekTime = Math.round(num(d.seekTime, ...LIMITS.seekTime, s.seekTime));
    if (d.seekers !== undefined) s.seekers = Math.round(num(d.seekers, ...LIMITS.seekers, s.seekers));
    if (d.rounds !== undefined) s.rounds = Math.round(num(d.rounds, ...LIMITS.rounds, s.rounds));
    if (d.bots !== undefined) s.bots = Math.round(num(d.bots, ...LIMITS.bots, s.bots));
    if (d.infect !== undefined) s.infect = !!d.infect;
    if (d.game !== undefined && GAMES[d.game] && d.game !== s.game) {
      s.game = d.game;
      s.map = GAMES[d.game][0];
      room.mapId = lobbyMap(room);
    }
    if (d.map !== undefined && (mapsFor(room).includes(d.map) || d.map === 'random')) {
      s.map = d.map;
      room.mapId = lobbyMap(room);
    }
    broadcast(room);
  });

  socket.on('room:kick', (id) => {
    const { room, p } = ctxOf(socket);
    if (!room || room.hostId !== p.id || id === p.id) return;
    const target = room.players.get(id);
    if (!target) return;
    const s = target.socketId && io.sockets.sockets.get(target.socketId);
    if (s) {
      s.emit('kicked', 'The host removed you from the room.');
      s.leave(room.code);
    }
    removePlayer(room, id);
  });

  socket.on('game:start', () => {
    const { room, p } = ctxOf(socket);
    if (!room || room.hostId !== p.id) return;
    if (room.phase !== 'lobby' && room.phase !== 'final') return;
    if (room.settings.game === 'splat') {
      if (splatSeats(room) < 2) return socket.emit('notice', 'Black Roulette needs 2 players: add a bot or invite a friend.');
    } else if (connectedPlayers(room).length < 2) return socket.emit('notice', 'Need at least 2 players to start.');
    startGame(room);
  });

  // Black Roulette: pick a character (in the lobby; each one can only be taken once).
  socket.on('room:char', (c) => {
    const { room, p } = ctxOf(socket);
    if (!room || (room.phase !== 'lobby' && room.phase !== 'final')) return;
    const i = Number(c);
    if (!Number.isInteger(i) || i < -1 || i >= splat.CHARACTERS.length) return;
    const owner = [...room.players.values()].find((q) => q.id !== p.id && q.connected && q.char === i);
    if (i >= 0 && owner) return socket.emit('notice', `${owner.name} already picked ${splat.CHARACTERS[i]}.`);
    p.char = i;
    broadcast(room);
  });

  // Black Roulette: shoot someone (or yourself) on your turn.
  socket.on('splat:fire', (d) => {
    const { room, p } = ctxOf(socket);
    if (!room || !room.splat || !d) return;
    splat.fire(room, p.id, String(d.target || ''));
  });

  // Black Roulette: use an item from your tray. The answer carries a Seer's Eye result (only for you).
  socket.on('splat:item', (d, ack) => {
    const { room, p } = ctxOf(socket);
    const reply = typeof ack === 'function' ? ack : () => {};
    if (!room || !room.splat || !d) return reply({ ok: false });
    const want = splat.ITEMS.includes(d.item) ? d.item : null;
    reply(splat.useItem(room, p.id, Math.round(num(d.slot, 0, 9, -1)), d.target ? String(d.target) : null, want));
  });

  // Black Roulette: grab a card in the item draft (everyone at once; first come, first served).
  socket.on('splat:pick', (d) => {
    const { room, p } = ctxOf(socket);
    if (!room || !room.splat || !d) return;
    const item = splat.ITEMS.includes(d.item) ? d.item : null;
    splat.draftPick(room, p.id, Math.round(num(d.idx, 0, 20, -1)), item);
  });

  // Black Roulette: the slain make the torches gutter (once a round).
  socket.on('splat:haunt', () => {
    const { room, p } = ctxOf(socket);
    if (!room || !room.splat) return;
    splat.haunt(room, p.id);
  });

  socket.on('splat:emote', (d) => {
    const { room, p } = ctxOf(socket);
    if (!room || !room.splat || !d || typeof d.kind !== 'string') return;
    splat.emote(room, p.id, d.kind);
  });

  // Where a seated player is looking round from their seat: passed on to the others (their
  // character's head turns), at most ~10 times a second.
  socket.on('splat:look', (d) => {
    const { room, p } = ctxOf(socket);
    if (!room || !room.splat || !room.splat.seats.includes(p.id) || !d) return;
    const y = Number(d.y);
    const pp = Number(d.p);
    if (!Number.isFinite(y) || !Number.isFinite(pp)) return;
    const t = Date.now();
    if (t - (socket.data.lookAt || 0) < 90) return;
    socket.data.lookAt = t;
    const clamp = (v, a) => Math.max(-a, Math.min(a, v));
    socket.to(room.code).emit('splat:look', { id: p.id, y: Math.round(clamp(y, 1.3) * 100) / 100, p: Math.round(clamp(pp, 0.7) * 100) / 100 });
  });

  socket.on('game:lobby', () => {
    const { room, p } = ctxOf(socket);
    if (!room || room.hostId !== p.id) return;
    toLobby(room, 'The host ended the game.');
  });

  socket.on('state', (d) => {
    const { p } = ctxOf(socket);
    if (!p || !d || !Array.isArray(d.p)) return;
    const x = num(d.p[0], -100, 100, p.pos[0]);
    const y = num(d.p[1], -5, 60, p.pos[1]);
    const z = num(d.p[2], -100, 100, p.pos[2]);
    p.pos = [x, y, z];
    p.yaw = num(d.r, -100, 100, p.yaw);
    p.pose = Math.round(num(d.pose, 0, POSE_COUNT - 1, 0));
    p.mv = d.mv ? 1 : 0;
    p.prop = typeof d.pr === 'string' && PROP_KEY.test(d.pr) ? d.pr : '';
    // stuck flat to a wall or the ceiling (Color Blind): which way the figure is turned
    p.q = Array.isArray(d.q) && d.q.length === 4 && d.q.every((v) => Number.isFinite(v) && Math.abs(v) <= 1) ? d.q.map((v) => Math.round(v * 1000) / 1000) : 0;
    // The sender's own clock: lets everyone else replay this player's motion at an even pace.
    p.st = Number.isFinite(d.t) && d.t >= 0 ? Math.round(d.t) : 0;
  });

  // Prop Blind: leave a copy of the thing you are where you stand.
  socket.on('decoy', (d) => {
    const { room, p } = ctxOf(socket);
    if (!room || room.settings.game !== 'prop' || !d) return;
    if (!(room.phase === 'hide' || room.phase === 'seek') || p.role !== 'hider' || !p.alive || p.decoys <= 0) return;
    if (typeof d.prop !== 'string' || !PROP_KEY.test(d.prop)) return;
    p.decoys -= 1;
    room.decoys.push({ id: crypto.randomBytes(3).toString('hex'), by: p.id, prop: d.prop, p: p.pos.map(r2), r: r2(num(d.r, -100, 100, p.yaw)) });
    broadcast(room);
  });

  // Prop Blind: burst into copies of the thing you are, flung out around you. The client picks
  // the landing spots (it knows the walls); the server checks they're close by.
  socket.on('burst', (d) => {
    const { room, p } = ctxOf(socket);
    if (!room || room.settings.game !== 'prop' || room.phase !== 'seek' || !d) return;
    if (p.role !== 'hider' || !p.alive || p.bursts <= 0) return;
    if (typeof d.prop !== 'string' || !PROP_KEY.test(d.prop) || !Array.isArray(d.spots)) return;
    const spots = d.spots.slice(0, BURST_COPIES).filter((q) => Array.isArray(q) && q.length === 4 && q.every(Number.isFinite)
      && Math.hypot(q[0] - p.pos[0], q[2] - p.pos[2]) <= BURST_RANGE && Math.abs(q[1] - p.pos[1]) <= 3);
    if (!spots.length) return;
    p.bursts -= 1;
    const from = p.pos.map(r2);
    const ids = [];
    for (const q of spots) {
      const id = crypto.randomBytes(3).toString('hex');
      ids.push(id);
      room.decoys.push({ id, by: p.id, prop: d.prop, p: q.slice(0, 3).map(r2), r: r2(q[3]), from });
    }
    io.to(room.code).emit('fx', { type: 'burst', id: p.id, point: from, ids });
    broadcast(room);
  });

  socket.on('paint', (img) => {
    const { room, p } = ctxOf(socket);
    if (!room || typeof img !== 'string' || img.length > 700000) return;
    if (!/^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(img)) return;
    const inRound = room.phase === 'hide' || room.phase === 'seek';
    if (inRound && (p.role !== 'hider' || room.phase !== 'hide')) return;
    const now = Date.now();
    if (now - p.lastPaint < 120) return;
    p.lastPaint = now;
    p.paint = img;
    socket.to(room.code).emit('paint', { id: p.id, img });
  });

  // Black Roulette: a photo of your face, worn by your character (null takes it off). Kept in
  // memory only, for this room, and gone when you leave it.
  socket.on('face', (img) => {
    const { room, p } = ctxOf(socket);
    if (!room) return;
    if (img !== null && (typeof img !== 'string' || img.length > 90000 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(img))) return;
    const now = Date.now();
    if (now - (p.lastFace || 0) < 1500) return socket.emit('notice', 'One moment…');
    p.lastFace = now;
    p.face = img;
    p.faceV = (p.faceV || 0) + 1;
    io.to(room.code).emit('face', { id: p.id, v: p.faceV, img });
    broadcast(room);
  });

  socket.on('shoot', (d) => {
    const { room, p } = ctxOf(socket);
    if (!room || room.phase !== 'seek' || p.role !== 'seeker' || !d) return;
    const now = Date.now();
    if (now < p.nextShot) return;
    const vec = (a) => (Array.isArray(a) && a.length === 3 && a.every(Number.isFinite) ? a.map(r2) : null);
    const point = vec(d.point);
    const normal = vec(d.normal) || [0, 1, 0];
    const target = d.target ? room.players.get(String(d.target)) : null;
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const di = d.decoy ? room.decoys.findIndex((x) => x.id === String(d.decoy)) : -1;
    if (di >= 0 && dist(p.pos, room.decoys[di].p) <= SHOT_RANGE) {
      // Fooled by a decoy: it pops, and it costs a full reload like any miss.
      const [dec] = room.decoys.splice(di, 1);
      p.nextShot = now + SHOT_MISS_MS - SHOT_GRACE;
      io.to(room.code).emit('fx', { type: 'pop', by: p.id, decoy: dec.id, point: point || dec.p, hue: p.hue });
      broadcast(room);
      return;
    }
    if (target && target.role === 'hider' && target.alive && dist(p.pos, target.pos) <= SHOT_RANGE) {
      p.nextShot = now + SHOT_HIT_MS - SHOT_GRACE;
      p.score += 100;
      room.caught.push({ id: target.id, by: p.id });
      if (room.settings.infect) {
        target.role = 'seeker';
        target.alive = true;
      } else {
        target.alive = false;
      }
      io.to(room.code).emit('fx', { type: 'tag', by: p.id, target: target.id, point: point || target.pos, hue: p.hue });
      broadcast(room);
      checkRoundEnd(room);
    } else {
      p.nextShot = now + SHOT_MISS_MS - SHOT_GRACE;
      if (point) io.to(room.code).emit('fx', { type: 'splat', by: p.id, point, normal, hue: p.hue });
    }
  });

  socket.on('sniff', (_d, ack) => {
    if (typeof ack !== 'function') return;
    const { room, p } = ctxOf(socket);
    if (!room || room.phase !== 'seek' || p.role !== 'seeker') return ack({ ok: false });
    const now = Date.now();
    if (now < p.nextSniff) return ack({ ok: false, wait: p.nextSniff - now });
    p.nextSniff = now + 12000;
    let best = Infinity;
    for (const h of aliveHiders(room)) {
      best = Math.min(best, Math.hypot(h.pos[0] - p.pos[0], (h.pos[1] - p.pos[1]) * 1.5, h.pos[2] - p.pos[2]));
    }
    const level = best < 10 ? 'hot' : best < 22 ? 'warm' : 'cold';
    ack({ ok: true, level, cooldown: 12000 });
  });

  socket.on('taunt', () => {
    const { room, p } = ctxOf(socket);
    if (!room) return;
    const now = Date.now();
    if (now < p.nextTaunt) return;
    const scoring = room.phase === 'seek' && p.role === 'hider' && p.alive;
    if ((room.phase === 'seek' || room.phase === 'hide') && !scoring) return;
    p.nextTaunt = now + (scoring ? 8000 : 2500);
    if (scoring) p.score += 15;
    io.to(room.code).emit('fx', { type: 'taunt', id: p.id, point: p.pos.map(r2) });
  });

  socket.on('chat', (text) => {
    const { room, p } = ctxOf(socket);
    if (!room || typeof text !== 'string') return;
    const now = Date.now();
    // a small bucket of messages that refills over time, so nobody can flood the room
    p.chatLeft = Math.min(CHAT_BURST, (p.chatLeft ?? CHAT_BURST) + (now - (p.chatAt || now)) / CHAT_REFILL);
    p.chatAt = now;
    const t = cleanChat(text);
    if (!t) return;
    if (p.chatLeft < 1) return socket.emit('notice', 'Slow down a little: too many messages.');
    p.chatLeft -= 1;
    const msg = { id: p.id, name: p.name, hue: p.hue, text: t, at: now };
    room.chat.push(msg);
    if (room.chat.length > CHAT_KEEP) room.chat.shift();
    io.to(room.code).emit('chat', msg);
  });

  socket.on('disconnect', () => {
    const { room, p } = ctxOf(socket);
    links.delete(socket.id);
    if (!room || p.socketId !== socket.id) return;
    p.connected = false;
    p.socketId = null;
    ensureHost(room);
    // Black Roulette: don't keep the table waiting on someone who dropped out.
    if (room.splat && room.splat.turn === p.id && room.splat.turnEnd) room.splat.turnEnd = Math.min(room.splat.turnEnd, Date.now() + 6000);
    const grace = room.phase === 'lobby' ? 30000 : 90000;
    clearTimeout(p.dropTimer);
    p.dropTimer = setTimeout(() => removePlayer(room, p.id), grace);
    checkRoundEnd(room);
    broadcast(room);
  });
});

// Clean up rooms nobody is connected to.
setInterval(() => {
  for (const room of rooms.values()) {
    if (!connectedPlayers(room).length && Date.now() - room.createdAt > 60000) {
      for (const p of room.players.values()) clearTimeout(p.dropTimer);
      rooms.delete(room.code);
    }
  }
}, 60000);

server.listen(PORT, () => {
  const lan = lanAddresses();
  console.log('\n  Color Blind is running!');
  console.log(`  On this computer:   http://localhost:${PORT}`);
  if (PUBLIC_URL) console.log(`  Public link:        ${PUBLIC_URL}`);
  for (const a of lan) console.log(`  On your network:    http://${a.address}:${PORT}   (${a.name})`);
  console.log('\n  Open it, press "Host a game", and let friends scan the QR code.\n');
});
