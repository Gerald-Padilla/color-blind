'use strict';
/*
 * Black Roulette: a turn-based showdown with a revolver around a table in a crypt.
 *
 * The revolver is loaded with live rounds and blanks. Everyone sees how many of each go in, but
 * not the order. On your turn you may use items from your tray, then shoot anyone at the table,
 * yourself included. A live round takes a life (a candle) from whoever it hits; a blank does
 * nothing, and a blank on yourself keeps your turn. The last one alive wins the round.
 *
 * (Internally a live round is still a "paint" pod and a blank a "dud": the messages between
 * server and client kept their names from when this mode was Color Splat.)
 */
const crypto = require('crypto');

const SEATS = 6;
const CHARACTERS = ['Mortis', 'Vesper', 'Morrow', 'Agatha', 'Grim', 'Gristle', 'Cinder', 'Sable'];
const TRAY = 6; // items a player can hold
const TURN_MS = 30000; // then the revolver goes off at a random opponent by itself
const AWAY_MS = 6000; // the same for a player who dropped out
const FIRE_MS = 1100; // aim and cock the hammer before the shot
const AFTER_MS = 1400; // pause to see what happened
const DEATH_MS = 1700; // and a little longer when someone is slain, to see them fall
const REPLAY_MS = 5200; // the shot that ends a round is replayed in slow motion before the results
const LOAD_MS = 3800; // rounds are shown on the table, loaded and the cylinder spun
const SKIP_MS = 1600;
const ITEM_MS = 950;
const PICK_MS = 12000; // to take an item in the draft, then the best one left is taken for you
const PICK_AWAY_MS = 2500; // the same for a player who dropped out
const PICK_GAP = 750; // after each pick, to see the item go to its new owner
const ITEMS = ['lens', 'sponge', 'pump', 'brush', 'glue', 'swap', 'umbrella', 'spinner', 'magnet'];
const EMOTES = ['taunt', 'pray', 'laugh', 'shrug'];
const EMOTE_MS = 2500; // one emote at a time each
const NEEDS_TARGET = new Set(['glue', 'magnet']);
const HIT_POINTS = 25; // per life you take from someone else
const BRAVE_POINTS = 10; // shooting yourself with a blank
const WIN_POINTS = 100;

const rand = (n) => crypto.randomInt(n);
const pick = (a) => a[rand(a.length)];
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

module.exports = function createSplat({ io, broadcast, setPhase }) {
  const now = () => Date.now();
  const emit = (room, ev, data) => io.to(room.code).emit(ev, data);

  // Run fn after ms, unless the game it belongs to has ended. Ticked by the server loop.
  function later(room, ms, fn) {
    const s = room.splat;
    if (s) s.queue.push({ at: now() + ms, fn, game: s.game });
  }

  const seated = (room, id) => room.players.get(id) || room.bots.find((b) => b.id === id) || null;
  const alive = (s, id) => s.hp[id] > 0;
  const aliveSeats = (s) => s.seats.filter((id) => alive(s, id));

  // ---------------------------------------------------------------- bots
  function makeBots(room, count) {
    room.bots = [];
    const taken = new Set([...room.players.values()].filter((p) => p.connected).map((p) => p.char));
    for (let i = 0; i < count; i++) {
      let c = CHARACTERS.findIndex((_, k) => !taken.has(k));
      if (c < 0) c = rand(CHARACTERS.length);
      taken.add(c);
      room.bots.push({
        id: `bot${i + 1}`, name: CHARACTERS[c], hue: (c * 3) % 12, char: c, bot: true,
        role: 'none', alive: true, score: 0, connected: true,
      });
    }
  }

  // Give every seated player a character, keeping them unique where possible.
  function assignCharacters(room, ids) {
    const taken = new Set();
    for (const id of ids) {
      const p = seated(room, id);
      if (p.char >= 0 && p.char < CHARACTERS.length && !taken.has(p.char)) taken.add(p.char);
      else p.char = -1;
    }
    for (const id of ids) {
      const p = seated(room, id);
      if (p.char >= 0) continue;
      const free = CHARACTERS.map((_, k) => k).filter((k) => !taken.has(k));
      p.char = free.length ? pick(free) : rand(CHARACTERS.length);
      taken.add(p.char);
      if (p.bot) p.name = CHARACTERS[p.char];
    }
  }

  // ---------------------------------------------------------------- round
  function startRound(room) {
    const humans = [...room.players.values()].filter((p) => p.connected);
    const sitting = [...humans.slice(0, SEATS), ...room.bots].slice(0, SEATS);
    if (sitting.length < 2) return false;
    const seats = shuffle(sitting.map((p) => p.id));
    for (const p of room.players.values()) {
      const on = seats.includes(p.id);
      p.role = on ? 'player' : 'spectator';
      p.alive = on;
    }
    for (const b of room.bots) {
      b.role = seats.includes(b.id) ? 'player' : 'spectator';
      b.alive = b.role === 'player';
    }
    assignCharacters(room, seats);
    // names and characters as they sat down, so a seat still reads right if its player leaves
    const who = {};
    for (const p of [...room.players.values(), ...room.bots]) {
      if (seats.includes(p.id)) who[p.id] = { id: p.id, name: p.name, char: p.char, bot: !!p.bot, connected: false };
    }
    const max = 2 + rand(3); // 2–4 candles (lives) each
    const game = ((room.splat && room.splat.game) || 0) + 1;
    room.splat = {
      game, seats, max, who,
      hp: Object.fromEntries(seats.map((id) => [id, max])),
      items: Object.fromEntries(seats.map((id) => [id, []])),
      out: [],
      pods: [],
      loaded: { paint: 0, dud: 0 },
      spent: { paint: 0, dud: 0 }, // counted as loaded, so a swapped pod doesn't throw the tally off
      swapped: false, // the next pod was flipped by a Color Swap
      turn: null, dir: 1, turnEnd: 0, brush: false,
      glued: {}, umbrella: {},
      haunted: {}, // the slain who have already made the torches gutter this round (once each)
      emoted: {}, // when each player may emote again
      prayed: {}, // bots: the shot they last prayed before
      busy: 0, loadNo: 0, shotNo: 0, stepNo: 0,
      draft: null, // the item draft after each reload
      known: {}, // bots: what they found out about the next pod
      queue: [],
    };
    room.result = null;
    setPhase(room, 'play', 0);
    broadcast(room);
    later(room, 900, () => reload(room, () => beginTurn(room, pick(seats))));
    return true;
  }

  function load(room) {
    const s = room.splat;
    const n = 2 + rand(5); // 2–6 rounds: one per chamber of the revolver
    let paint = Math.round(n / 2) + (n >= 4 ? rand(3) - 1 : 0);
    paint = Math.max(1, Math.min(n - 1, paint));
    s.pods = shuffle([...Array(paint).fill(true), ...Array(n - paint).fill(false)]);
    s.loaded = { paint, dud: n - paint };
    s.spent = { paint: 0, dud: 0 };
    s.swapped = false;
    s.known = {};
    s.loadNo += 1;
    s.busy = now() + LOAD_MS;
    emit(room, 'splat:load', { paint, dud: n - paint, no: s.loadNo });
    broadcast(room);
  }

  // Load the revolver, then draft the new items; `then` carries on (with a turn) once all have picked.
  function reload(room, then) {
    load(room);
    later(room, LOAD_MS, () => startDraft(room, then));
  }

  // ---------------------------------------------------------------- the item draft
  // The new items are laid out on the table and players take them one at a time: fewest candles
  // first (then the lowest score). With two each, the order turns back for the second pick, so
  // whoever picked last picks again first.
  function startDraft(room, then) {
    const s = room.splat;
    if (!s || room.phase !== 'play' || checkEnd(room)) return;
    const per = room.round <= 1 ? 1 : 2;
    const score = (id) => (seated(room, id) || {}).score || 0;
    const first = shuffle(aliveSeats(s).filter((id) => s.items[id].length < TRAY))
      .sort((a, b) => s.hp[a] - s.hp[b] || score(a) - score(b));
    let order = [];
    for (let k = 0; k < per; k++) order = order.concat(k % 2 ? first.slice().reverse() : first);
    if (!order.length) return then();
    // a couple more than are taken, so even the last pick is a choice (at most two of a kind)
    const kinds = ITEMS.filter((it) => it !== 'spinner' || aliveSeats(s).length >= 3);
    const pool = [];
    while (pool.length < Math.min(14, order.length + 2)) {
      const it = pick(kinds);
      if (pool.filter((x) => x === it).length < 2) pool.push(it);
    }
    s.draft = { pool, order, i: -1, end: 0, wait: false, pickNo: 0, then };
    s.busy = now() + 3600000; // nobody shoots during the draft
    s.turnEnd = 0;
    emit(room, 'splat:draft', { start: true, pool });
    nextPick(room);
  }

  function nextPick(room) {
    const s = room.splat;
    const d = s && s.draft;
    if (!d || room.phase !== 'play') return;
    d.i += 1;
    d.wait = false;
    // skip anyone whose tray is full, or who has left the table
    while (d.i < d.order.length && (!alive(s, d.order[d.i]) || s.items[d.order[d.i]].length >= TRAY)) d.i += 1;
    if (d.i >= d.order.length || !d.pool.length) return endDraft(room);
    const id = d.order[d.i];
    const p = seated(room, id);
    d.end = now() + (p && (p.bot || p.connected) ? PICK_MS : PICK_AWAY_MS);
    d.pickNo += 1;
    broadcast(room);
    const no = d.pickNo;
    if (p && p.bot) later(room, 900 + rand(1100), () => { if (d.pickNo === no) draftPick(room, id, botPick(room, id)); });
  }

  // Returns whether the pick was taken. `item` is the one the player meant, if the pool moved.
  function draftPick(room, id, idx, item = null) {
    const s = room.splat;
    const d = s && s.draft;
    if (!d || room.phase !== 'play' || d.wait || d.order[d.i] !== id) return false;
    if (item && d.pool[idx] !== item) idx = d.pool.indexOf(item);
    if (!(idx >= 0 && idx < d.pool.length)) return false;
    const [it] = d.pool.splice(idx, 1);
    s.items[id].push(it);
    d.wait = true;
    d.end = 0;
    emit(room, 'splat:draft', { id, item: it, idx });
    later(room, PICK_GAP, () => nextPick(room));
    return true;
  }

  function endDraft(room) {
    const s = room.splat;
    const d = s.draft;
    s.draft = null;
    emit(room, 'splat:draft', { end: true });
    broadcast(room);
    later(room, 450, () => d.then());
  }

  // What a bot (or someone whose time ran out) takes: whatever helps most right now.
  function botPick(room, id) {
    const s = room.splat;
    const d = s.draft;
    const tray = s.items[id];
    const others = aliveSeats(s).length - 1;
    const base = {
      lens: 6, sponge: s.hp[id] < s.max ? 9 : 4, pump: 4, brush: 5.5, glue: others >= 2 ? 5 : 6,
      swap: 5, umbrella: s.hp[id] <= 2 ? 8 : 5, spinner: 2.5, magnet: 4.5,
    };
    const worth = d.pool.map((it) => (base[it] || 1) - tray.filter((x) => x === it).length * 2.2 + Math.random() * 2.5);
    return worth.indexOf(Math.max(...worth));
  }

  function nextSeat(s, from) {
    const i = s.seats.indexOf(from);
    const n = s.seats.length;
    for (let k = 1; k <= n; k++) {
      const id = s.seats[(((i + s.dir * k) % n) + n) % n];
      if (alive(s, id)) return id;
    }
    return null;
  }

  // Next player's turn (or the same player again), reloading first if the revolver is empty.
  function nextTurn(room, from, again) {
    const s = room.splat;
    if (!s || room.phase !== 'play' || checkEnd(room)) return;
    const id = again && alive(s, from) ? from : nextSeat(s, from);
    if (!id) return;
    if (!s.pods.length) reload(room, () => beginTurn(room, id));
    else beginTurn(room, id);
  }

  function beginTurn(room, id, keepBrush = false) {
    const s = room.splat;
    if (!s || room.phase !== 'play' || checkEnd(room)) return;
    if (!alive(s, id)) return nextTurn(room, id, false);
    s.turn = id;
    if (s.glued[id]) {
      delete s.glued[id];
      s.busy = now() + SKIP_MS;
      s.turnEnd = 0;
      emit(room, 'splat:skip', { id });
      broadcast(room);
      later(room, SKIP_MS, () => nextTurn(room, id, false));
      return;
    }
    if (!keepBrush) s.brush = false;
    const p = seated(room, id);
    s.busy = 0;
    s.turnEnd = now() + (p && (p.connected || p.bot) ? TURN_MS : AWAY_MS);
    s.stepNo += 1;
    broadcast(room);
    const no = s.stepNo;
    if (p && p.bot) later(room, 1300 + rand(900), () => botStep(room, id, no));
  }

  function checkEnd(room) {
    const s = room.splat;
    const left = aliveSeats(s);
    if (left.length > 1) return false;
    const winner = left[0] || null;
    if (winner) seated(room, winner).score += WIN_POINTS;
    s.draft = null;
    s.turn = null;
    s.turnEnd = 0;
    room.result = { game: 'splat', winner, out: s.out.slice() };
    setPhase(room, 'results', 11);
    broadcast(room);
    return true;
  }

  // ---------------------------------------------------------------- actions
  function canAct(room, id) {
    const s = room.splat;
    return !!s && room.phase === 'play' && s.turn === id && now() >= s.busy && alive(s, id) && s.pods.length > 0;
  }

  function fire(room, id, target) {
    const s = room.splat;
    if (!canAct(room, id) || !s.seats.includes(target) || !alive(s, target)) return false;
    const pod = s.pods.shift();
    s.spent[s.swapped ? (pod ? 'dud' : 'paint') : pod ? 'paint' : 'dud'] += 1;
    s.swapped = false;
    s.known = {};
    const self = target === id;
    const big = s.brush;
    s.brush = false;
    s.shotNo += 1;
    s.turnEnd = 0;
    s.busy = now() + FIRE_MS + AFTER_MS + 400;
    emit(room, 'splat:fire', { by: id, at: target, no: s.shotNo, big });
    broadcast(room);
    later(room, FIRE_MS, () => {
      let dmg = 0;
      let blocked = false;
      if (pod) {
        if (s.umbrella[target]) {
          delete s.umbrella[target];
          blocked = true;
        } else {
          dmg = Math.min(s.hp[target], big ? 2 : 1);
          s.hp[target] -= dmg;
        }
      }
      const shooter = seated(room, id);
      if (shooter && dmg && !self) shooter.score += HIT_POINTS * dmg;
      if (shooter && self && !pod) shooter.score += BRAVE_POINTS;
      const out = s.hp[target] <= 0;
      if (out) {
        s.out.push(target);
        const t = seated(room, target);
        if (t) t.alive = false;
        delete s.glued[target];
        delete s.umbrella[target];
      }
      const final = out && aliveSeats(s).length <= 1; // this shot ends the round
      const wait = AFTER_MS + (out ? DEATH_MS : 0) + (final ? REPLAY_MS : 0);
      s.busy = now() + wait + 400;
      emit(room, 'splat:result', { by: id, at: target, paint: pod, dmg, blocked, out, big, self, final, no: s.shotNo });
      broadcast(room);
      // bots gloat over a hit, and laugh off a blank at their own head
      if (shooter && shooter.bot && dmg && !self && !final && rand(100) < 45) later(room, 700 + rand(500), () => emote(room, id, 'taunt'));
      if (shooter && shooter.bot && self && !pod && rand(100) < 40) later(room, 500, () => emote(room, id, 'laugh'));
      // a slain bot's ghost sometimes makes the torches gutter, a while later
      const t = seated(room, target);
      if (out && !final && t && t.bot && rand(100) < 55) later(room, 6000 + rand(14000), () => haunt(room, target));
      later(room, wait, () => nextTurn(room, id, self && !pod));
    });
    return true;
  }

  // Returns { ok, error?, peek? }.
  // `want` is the item the player meant: if their tray changed under them, use that one.
  function useItem(room, id, slot, target, want = null) {
    const s = room.splat;
    if (!canAct(room, id)) return { ok: false, error: 'Wait for your turn' };
    const tray = s.items[id];
    if (want && tray[slot] !== want) slot = tray.indexOf(want);
    const it = tray[slot];
    if (!it) return { ok: false, error: 'That item is gone' };
    if (NEEDS_TARGET.has(it)) {
      if (!s.seats.includes(target) || target === id || !alive(s, target)) return { ok: false, error: 'Pick another player' };
      if (it === 'glue' && s.glued[target]) return { ok: false, error: 'They are already in shackles' };
      if (it === 'magnet' && !s.items[target].length) return { ok: false, error: 'They have nothing to take' };
    }
    if (it === 'sponge' && s.hp[id] >= s.max) return { ok: false, error: 'All your candles are already lit' };
    if (it === 'umbrella' && s.umbrella[id]) return { ok: false, error: 'Your Ward is already up' };
    if (it === 'brush' && s.brush) return { ok: false, error: 'A Hellfire Round is already loaded' };
    if (it === 'spinner' && aliveSeats(s).length < 3) return { ok: false, error: 'The Hourglass only matters with 3 or more players alive' };
    tray.splice(slot, 1);
    const ev = { by: id, item: it };
    const res = { ok: true };
    switch (it) {
      case 'lens':
        res.peek = s.pods[0] ? 'paint' : 'dud';
        s.known[id] = res.peek;
        break;
      case 'sponge':
        s.hp[id] += 1;
        break;
      case 'pump': {
        const pod = s.pods.shift();
        s.spent[s.swapped ? (pod ? 'dud' : 'paint') : pod ? 'paint' : 'dud'] += 1;
        s.swapped = false;
        s.known = {};
        ev.paint = pod;
        break;
      }
      case 'brush':
        s.brush = true;
        break;
      case 'glue':
        s.glued[target] = true;
        ev.target = target;
        break;
      case 'swap':
        s.pods[0] = !s.pods[0];
        s.swapped = !s.swapped;
        for (const k of Object.keys(s.known)) s.known[k] = s.known[k] === 'paint' ? 'dud' : 'paint';
        break;
      case 'umbrella':
        s.umbrella[id] = true;
        break;
      case 'spinner':
        s.dir *= -1;
        break;
      case 'magnet': {
        const from = s.items[target];
        const k = rand(from.length);
        const [took] = from.splice(k, 1);
        tray.push(took);
        ev.target = target;
        ev.took = took;
        break;
      }
      default:
    }
    s.busy = now() + ITEM_MS;
    if (s.turnEnd) s.turnEnd += ITEM_MS;
    emit(room, 'splat:item', ev);
    broadcast(room);
    // Tell everyone when the item's moment is over, or the player's buttons stay greyed out
    // (nothing else is sent until the turn timer runs out).
    later(room, ITEM_MS + 20, () => broadcast(room));
    // Pumped the last pod out: reload, then carry on with the same turn.
    if (it === 'pump' && !s.pods.length) {
      later(room, ITEM_MS, () => {
        if (!room.splat || room.phase !== 'play') return;
        reload(room, () => beginTurn(room, id, true));
      });
    }
    return res;
  }

  // The slain haunt the table: once a round each, a cold gust makes every flame in the crypt gutter.
  // (It changes nothing in the game.)
  // A seated, living player taunts, prays, laughs or shrugs (everyone at the table sees it).
  function emote(room, id, kind) {
    const s = room.splat;
    if (!s || (room.phase !== 'play' && room.phase !== 'results') || !EMOTES.includes(kind)) return false;
    if (!s.seats.includes(id) || !alive(s, id)) return false;
    const t = now();
    if ((s.emoted[id] || 0) > t) return false;
    s.emoted[id] = t + EMOTE_MS;
    emit(room, 'splat:emote', { id, kind });
    return true;
  }

  function haunt(room, id) {
    const s = room.splat;
    if (!s || room.phase !== 'play' || !s.seats.includes(id) || alive(s, id) || s.haunted[id]) return false;
    s.haunted[id] = true;
    emit(room, 'splat:haunt', { id });
    broadcast(room);
    return true;
  }

  // ---------------------------------------------------------------- bot brains
  function botStep(room, id, no) {
    const s = room.splat;
    if (!s || room.phase !== 'play' || s.turn !== id || no !== s.stepNo) return;
    if (now() < s.busy || !s.pods.length) return later(room, Math.min(2000, Math.max(300, s.busy - now() + 300)), () => botStep(room, id, no));
    // down to their last candle, a bot sometimes says a quick prayer before it acts
    if (s.hp[id] === 1 && s.prayed[id] !== s.shotNo && rand(100) < 30) {
      s.prayed[id] = s.shotNo;
      if (emote(room, id, 'pray')) return later(room, 1900, () => botStep(room, id, no));
    }
    const c = botChoose(room, id);
    if (c.slot !== undefined) {
      const r = useItem(room, id, c.slot, c.target);
      if (r.ok) return later(room, ITEM_MS + 450 + rand(600), () => botStep(room, id, no));
    }
    fire(room, id, c.target);
  }

  function botChoose(room, id) {
    const s = room.splat;
    const tray = s.items[id];
    const has = (it) => tray.indexOf(it);
    const others = aliveSeats(s).filter((q) => q !== id);
    const lp = s.loaded.paint - s.spent.paint;
    const ld = s.loaded.dud - s.spent.dud;
    let pPaint = lp + ld ? lp / (lp + ld) : 0.5;
    if (s.swapped) pPaint = 1 - pPaint;
    const known = s.known[id] || (pPaint >= 0.999 ? 'paint' : pPaint <= 0.001 ? 'dud' : null);
    const weakest = others.slice().sort((a, b) => s.hp[a] - s.hp[b] || rand(3) - 1)[0];
    const use = (it, target) => ({ slot: has(it), target });

    if (has('sponge') >= 0 && s.hp[id] < s.max) return use('sponge');
    if (!known && has('lens') >= 0) return use('lens');
    if (known === 'dud' && has('swap') >= 0) return use('swap');
    if (has('umbrella') >= 0 && !s.umbrella[id] && s.hp[id] <= 2) return use('umbrella');
    if ((known === 'paint' || pPaint >= 0.6) && !s.brush && has('brush') >= 0 && s.hp[weakest] >= 2 && !s.umbrella[weakest]) return use('brush');
    const next = nextSeat(s, id);
    if (has('glue') >= 0 && next && next !== id && !s.glued[next] && others.length >= 1) return use('glue', next);
    const rich = others.filter((q) => s.items[q].length).sort((a, b) => s.items[b].length - s.items[a].length)[0];
    if (has('magnet') >= 0 && rich && tray.length < TRAY) return use('magnet', rich);
    if (!known && has('pump') >= 0 && pPaint > 0.35 && pPaint < 0.65) return use('pump');
    if (has('spinner') >= 0 && others.length >= 2 && rand(4) === 0) return use('spinner');

    // Fire: at an opponent when paint is likely (the weakest one without an umbrella up), at
    // yourself when a dud is.
    const atOther = known === 'paint' || (known !== 'dud' && pPaint >= 0.5);
    if (!atOther) return { target: id };
    const open = others.filter((q) => !s.umbrella[q]);
    const pool = open.length ? open : others;
    return { target: pool.includes(weakest) ? weakest : pick(pool) };
  }

  // ---------------------------------------------------------------- loop + lifecycle
  function tick(room) {
    const s = room.splat;
    if (!s) return;
    const t = now();
    if (s.queue.length) {
      const due = s.queue.filter((q) => q.at <= t);
      s.queue = s.queue.filter((q) => q.at > t);
      for (const q of due) if (room.splat && room.splat.game === q.game) q.fn();
    }
    if (room.phase !== 'play' || !room.splat) return;
    const d = s.draft;
    if (d && !d.wait && d.end && t > d.end) {
      const id = d.order[d.i];
      d.end = 0;
      if (alive(s, id)) draftPick(room, id, botPick(room, id));
      else nextPick(room);
    }
    // Out of time: the revolver goes off at a random opponent.
    if (s.turn && s.turnEnd && t > s.turnEnd && t >= s.busy) {
      const others = aliveSeats(s).filter((q) => q !== s.turn);
      if (others.length) {
        emit(room, 'splat:timeout', { id: s.turn });
        fire(room, s.turn, pick(others));
      }
    }
  }

  // A player left the room for good: they're out of this round.
  function leave(room, id) {
    const s = room.splat;
    if (!s || room.phase !== 'play' || !s.seats.includes(id) || !alive(s, id)) return;
    s.hp[id] = 0;
    s.out.push(id);
    s.items[id] = [];
    if (s.turn === id && now() >= s.busy) nextTurn(room, id, false);
    else checkEnd(room);
  }

  function reset(room) {
    room.splat = null;
    room.bots = [];
  }

  function view(room) {
    const s = room.splat;
    if (!s) return null;
    return {
      seats: s.seats, hp: s.hp, max: s.max, items: s.items, out: s.out,
      loaded: s.loaded, spent: s.spent, left: s.pods.length, swapped: s.swapped,
      turn: s.turn, dir: s.dir, turnEnd: s.turnEnd, brush: s.brush,
      glued: Object.keys(s.glued), umbrella: Object.keys(s.umbrella),
      busy: s.busy > now(), loadNo: s.loadNo, who: s.who, haunted: Object.keys(s.haunted),
      draft: s.draft ? { pool: s.draft.pool, order: s.draft.order, i: s.draft.i, end: s.draft.end, wait: s.draft.wait } : null,
    };
  }

  return { SEATS, CHARACTERS, ITEMS, EMOTES, makeBots, startRound, fire, useItem, draftPick, haunt, emote, tick, leave, reset, view };
};
