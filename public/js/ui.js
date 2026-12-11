// DOM side of the game: home screen, lobby, HUD and overlays.
import { HUE_COLORS } from './avatar.js';
import { CHARACTERS } from './characters.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
};

// Map cards in the lobby (ids match the server's map list).
const MAP_CARDS = [
  { id: 'courtyard', game: 'color', name: 'Courtyard', icon: '⛲', meta: 'Outdoor plaza · 5 zones', bg: 'linear-gradient(135deg, #48bfe3, #80b918)' },
  { id: 'gallery', game: 'color', name: 'Art Gallery', icon: '🖼️', meta: '2 floors · paintings', bg: 'linear-gradient(135deg, #e9c46a, #ae2012)' },
  { id: 'mansion', game: 'color', name: 'Mansion', icon: '🏰', meta: '2 floors · 10 rooms', bg: 'linear-gradient(135deg, #2f5d50, #b5838d)' },
  { id: 'market', game: 'color', name: 'Supermarket', icon: '🛒', meta: 'Aisles · fridges · produce', bg: 'linear-gradient(135deg, #ef476f, #ffb703)' },
  { id: 'house', game: 'prop', name: 'Family House', icon: '🏡', meta: 'Kitchen · bedrooms · garage · yard', bg: 'linear-gradient(135deg, #79a85a, #c1693c)' },
  { id: 'office', game: 'prop', name: 'Office', icon: '🏢', meta: 'Desks · meeting room · break room', bg: 'linear-gradient(135deg, #5c6773, #2a7f7a)' },
  { id: 'diner', game: 'prop', name: 'Roadside Diner', icon: '🍔', meta: 'Booths · kitchen · car park', bg: 'linear-gradient(135deg, #b3202e, #f6a03c)' },
  { id: 'crypt', game: 'splat', name: 'The Crypt', icon: '🕯️', meta: 'One table · six chairs · no way out', bg: 'radial-gradient(circle at 50% 35%, #6b1015, #1a0405 60%, #050102)' },
  { id: 'random', game: '*', name: 'Random', icon: '🎲', meta: 'A different map each round', bg: 'linear-gradient(135deg, #6a4c93, #1982c4)' },
];
const mapLabel = (id) => (MAP_CARDS.find((m) => m.id === id) || MAP_CARDS[0]).name;

export class UI {
  constructor(h) {
    this.h = h;
    this.lobbyOpen = true;
    this.cache = {};
    this.urlCode = null;

    const name = $('nameInput');
    name.value = store.get('hs:name') || '';
    name.addEventListener('input', () => store.set('hs:name', name.value.trim()));
    name.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      if (!$('joinBox').classList.contains('hidden')) $('joinLinkBtn').click();
      else if ($('codeInput').value.trim().length === 4) $('joinBtn').click();
      else $('createBtn').click();
    });
    $('createBtn').addEventListener('click', () => this.h.create(this.name()));
    $('joinBtn').addEventListener('click', () => this.h.join($('codeInput').value, this.name()));
    $('codeInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('joinBtn').click(); });
    $('codeInput').addEventListener('input', (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, ''); });
    $('joinLinkBtn').addEventListener('click', () => this.h.join(this.urlCode, this.name()));
    $('notThisRoom').addEventListener('click', () => {
      this.urlCode = null;
      $('joinBox').classList.add('hidden');
      $('homeActions').classList.remove('hidden');
      history.replaceState(null, '', '/');
    });

    // lobby panel
    $('lobbyClose').addEventListener('click', () => this.setLobbyOpen(false));
    $('inviteBtn').addEventListener('click', () => this.setLobbyOpen(!this.lobbyOpen));
    $('copyLink').addEventListener('click', async () => {
      const v = $('joinLink').value;
      try {
        await navigator.clipboard.writeText(v);
      } catch {
        $('joinLink').select();
        document.execCommand('copy');
      }
      this.toast('Link copied!');
    });
    if (navigator.share) {
      $('shareLink').classList.remove('hidden');
      $('shareLink').addEventListener('click', () => navigator.share({ title: 'Color Blind', text: 'Join my Color Blind game!', url: $('joinLink').value }).catch(() => {}));
    }
    $('addrSelect').addEventListener('change', (e) => this.h.addr(e.target.value));
    const settings = () => this.h.settings({
      hideTime: Number($('setHide').value),
      seekTime: Number($('setSeek').value),
      seekers: Number($('setSeekers').value),
      rounds: Number($('setRounds').value),
      infect: $('setInfect').checked,
      bots: Number($('setBots').value),
    });
    for (const id of ['setHide', 'setSeek', 'setSeekers', 'setRounds', 'setInfect', 'setBots']) $(id).addEventListener('change', settings);
    // Black Roulette character picker (portraits are rendered the first time it's shown)
    $('charCards').innerHTML = CHARACTERS.map((c, i) => `<button class="char-card" data-char="${i}" role="radio" aria-checked="false" style="--c:${c.color}" title="${c.name} the ${c.kind}: ${c.blurb}"><span class="who hidden"></span><span class="em" aria-hidden="true">${c.emoji}</span><b>${c.name}</b><small>${c.kind}</small></button>`).join('');
    $('charCards').addEventListener('click', (e) => {
      const b = e.target.closest('[data-char]');
      if (b && !b.disabled) this.h.char(Number(b.dataset.char));
    });
    $('faceBtn').addEventListener('click', () => this.h.faceOpen());
    $('faceOff').addEventListener('click', () => this.h.face(null));
    $('mapCards').innerHTML = MAP_CARDS.map((m) => `<button class="map-card" data-map="${m.id}" role="radio" aria-checked="false" style="--bg:${m.bg}"><span class="ic" aria-hidden="true">${m.icon}</span><span class="txt"><b>${m.name}</b><small>${m.meta}</small></span></button>`).join('');
    $('gameModes').addEventListener('click', (e) => {
      const b = e.target.closest('[data-game]');
      if (b && !b.disabled) this.h.settings({ game: b.dataset.game });
    });
    $('mapCards').addEventListener('click', (e) => {
      const card = e.target.closest('[data-map]');
      if (card && !card.disabled) this.h.settings({ map: card.dataset.map });
    });
    $('startBtn').addEventListener('click', () => this.h.start());
    $('playerList').addEventListener('click', (e) => {
      const b = e.target.closest('[data-kick]');
      if (b && confirm(`Remove ${b.dataset.name} from the room?`)) this.h.kick(b.dataset.kick);
    });

    // menu
    $('menuBtn').addEventListener('click', () => this.setMenu(true));
    $('mResume').addEventListener('click', () => this.setMenu(false));
    $('mInvite').addEventListener('click', () => { this.setMenu(false); this.setLobbyOpen(true); });
    $('mMute').addEventListener('click', () => { this.setMuted(this.h.mute()); });
    $('mGfx').addEventListener('click', () => this.h.gfx());
    $('mLobby').addEventListener('click', () => { this.setMenu(false); this.h.toLobby(); });
    $('mLeave').addEventListener('click', () => { if (confirm('Leave this room?')) { this.setMenu(false); this.h.leave(); } });
    $('menu').addEventListener('click', (e) => { if (e.target.id === 'menu') this.setMenu(false); });

    // results / final
    $('resultHide').addEventListener('click', () => $('results').classList.add('hidden'));
    $('againBtn').addEventListener('click', () => this.h.start());
    $('finalLobbyBtn').addEventListener('click', () => this.h.toLobby());
  }

  name() {
    return $('nameInput').value.trim();
  }

  // your face photo (null: none), shown by the button that takes one
  setFace(img) {
    $('faceThumb').classList.toggle('hidden', !img);
    if (img) $('faceThumb').src = img;
    else $('faceThumb').removeAttribute('src');
    $('faceOff').classList.toggle('hidden', !img);
    $('faceBtn').textContent = img ? '📷 New photo' : '📷 Wear your own face';
  }

  // ---------------------------------------------------------------- screens
  showHome(code) {
    $('home').classList.remove('hidden');
    $('hud').classList.add('hidden');
    $('lobby').classList.add('hidden');
    for (const id of ['results', 'final', 'menu', 'blind', 'scoreboard', 'paintPanel']) $(id).classList.add('hidden');
    this.urlCode = code || null;
    $('joinBox').classList.toggle('hidden', !code);
    $('homeActions').classList.toggle('hidden', !!code);
    if (code) $('joinCodeLabel').textContent = code;
    if (!this.name()) setTimeout(() => $('nameInput').focus(), 50);
  }

  showGame() {
    $('home').classList.add('hidden');
    $('hud').classList.remove('hidden');
    this.error('');
  }

  busy(on) {
    for (const id of ['createBtn', 'joinBtn', 'joinLinkBtn']) $(id).disabled = on;
  }

  error(msg) {
    $('homeError').textContent = msg || '';
  }

  setMuted(m) {
    $('mMute').textContent = `Sound: ${m ? 'off' : 'on'}`;
  }

  setMenu(open) {
    $('menu').classList.toggle('hidden', !open);
    if (open) this.h.menuOpened();
  }

  get menuOpen() {
    return !$('menu').classList.contains('hidden');
  }

  setLobbyOpen(open) {
    this.lobbyOpen = open;
    $('lobby').classList.toggle('hidden', !open);
    document.body.classList.toggle('lobby-open', open);
  }

  // ---------------------------------------------------------------- lobby
  setInvite(link, options, localOnly) {
    $('joinLink').value = link;
    $('qr').src = `/api/qr?text=${encodeURIComponent(link)}`;
    const sel = $('addrSelect');
    sel.innerHTML = '';
    for (const o of options || []) {
      const opt = document.createElement('option');
      opt.value = o.url;
      opt.textContent = o.label;
      if (link.startsWith(o.url)) opt.selected = true;
      sel.appendChild(opt);
    }
    $('addrPick').classList.toggle('hidden', !options || options.length < 2);
    $('localWarn').classList.toggle('hidden', !localOnly);
  }

  renderLobby(s, me) {
    const isHost = s.hostId === me;
    const inLobby = s.phase === 'lobby';
    const inRound = s.phase === 'hide' || s.phase === 'seek';
    const atTable = s.phase === 'play';
    $('lobbyCode').textContent = s.code;
    const online = s.players.filter((p) => p.connected && !p.bot).length;
    $('playerCount').textContent = `${online}/12`;
    const players = [...s.players].sort((a, b) => (b.id === s.hostId) - (a.id === s.hostId) || a.bot - b.bot);
    $('playerList').innerHTML = players.map((p) => {
      const badges = [];
      if (p.id === s.hostId) badges.push('<span class="badge host">HOST</span>');
      if (p.bot) badges.push('<span class="badge">BOT</span>');
      if (inRound && p.role === 'seeker') badges.push('<span class="badge">seeker</span>');
      if (inRound && p.role === 'hider') badges.push(`<span class="badge">${p.alive ? 'hiding' : 'splatted'}</span>`);
      if (atTable && p.role === 'player') badges.push(`<span class="badge">${p.alive ? 'at the table' : 'slain'}</span>`);
      if (p.role === 'spectator') badges.push(`<span class="badge">${atTable ? 'watching' : 'next round'}</span>`);
      if (!p.connected) badges.push('<span class="badge">offline</span>');
      const kick = isHost && p.id !== me && !p.bot ? `<button class="kick" data-kick="${p.id}" data-name="${esc(p.name)}" title="Remove">✕</button>` : '';
      return `<li class="${p.connected ? '' : 'off'}"><span class="blob" style="background:${HUE_COLORS[p.hue % HUE_COLORS.length]}"></span><span class="name">${esc(p.name)}${p.id === me ? ' <span class="muted">(you)</span>' : ''}</span>${badges.join('')}${kick}</li>`;
    }).join('');
    const st = s.settings;
    const setSel = (id, v) => {
      const el = $(id);
      if (![...el.options].some((o) => Number(o.value) === v)) {
        const o = document.createElement('option');
        o.value = v;
        o.textContent = String(v);
        el.appendChild(o);
      }
      el.value = String(v);
      el.disabled = !isHost || !inLobby;
    };
    setSel('setHide', st.hideTime);
    setSel('setSeek', st.seekTime);
    setSel('setSeekers', st.seekers);
    setSel('setRounds', st.rounds);
    setSel('setBots', st.bots ?? 1);
    const game = st.game || 'color';
    const splat = game === 'splat';
    document.body.classList.toggle('roulette', splat); // Black Roulette dresses the whole UI in black
    $('settingsBox').classList.toggle('splat', splat);
    $('charBox').classList.toggle('hidden', !splat);
    if (splat) this.renderChars(s, me);
    $('gameModes').querySelectorAll('[data-game]').forEach((b) => {
      const on = b.dataset.game === game;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', String(on));
      b.disabled = !isHost || !inLobby;
    });
    const chosen = st.map || 'courtyard';
    $('mapCards').querySelectorAll('[data-map]').forEach((card) => {
      const on = card.dataset.map === chosen;
      const def = MAP_CARDS.find((m) => m.id === card.dataset.map);
      card.classList.toggle('off', def.game === '*' ? splat : def.game !== game);
      card.classList.toggle('on', on);
      card.setAttribute('aria-checked', String(on));
      card.disabled = !isHost || !inLobby;
    });
    $('practise').innerHTML = splat
      ? 'Pick a character above. Add bots to play with fewer friends.'
      : game === 'prop'
        ? 'While you wait, aim at any thing and press <b>Become</b> (E) to practise.'
        : 'While you wait, walk around and press <b>Paint</b> to practise.';
    let note = !inLobby ? `Now playing: ${mapLabel(s.mapId)}` : isHost ? 'Tap a card to choose' : 'Chosen by the host';
    if (inLobby && chosen === 'random') note += ` · exploring ${mapLabel(s.mapId)}`;
    $('mapNote').textContent = note;
    $('setInfect').checked = !!st.infect;
    $('setInfect').disabled = !isHost || !inLobby;
    $('settingsBox').classList.toggle('hidden', !inLobby);
    $('startBtn').classList.toggle('hidden', !(isHost && inLobby));
    if (splat) {
      const bots = Math.max(0, Math.min(st.bots ?? 0, 6 - Math.min(online, 6)));
      const seats = Math.min(6, online) + bots;
      $('startBtn').disabled = seats < 2;
      $('startBtn').textContent = seats < 2 ? 'Add a bot or invite a friend' : `Start game (${Math.min(6, online)} player${online === 1 ? '' : 's'}${bots ? ` + ${bots} bot${bots === 1 ? '' : 's'}` : ''})`;
    } else {
      $('startBtn').disabled = online < 2;
      $('startBtn').textContent = online < 2 ? 'Waiting for players…' : `Start game (${online} players)`;
    }
    $('waitHost').classList.toggle('hidden', isHost || !inLobby);
    document.body.classList.toggle('is-host', isHost);
    $('mLobby').classList.toggle('hidden', !isHost || inLobby);
  }

  // Black Roulette: which characters are taken, and by whom.
  renderChars(s, me) {
    if (!this.thumbsDone) {
      const urls = this.h.thumbs();
      this.thumbsDone = true;
      $('charCards').querySelectorAll('[data-char]').forEach((b, i) => {
        if (!urls[i]) return;
        const img = document.createElement('img');
        img.src = urls[i];
        img.alt = '';
        b.querySelector('.em').replaceWith(img);
      });
    }
    const canPick = s.phase === 'lobby' || s.phase === 'final';
    const mine = s.players.find((p) => p.id === me)?.char ?? -1;
    $('charCards').querySelectorAll('[data-char]').forEach((b) => {
      const i = Number(b.dataset.char);
      const owner = s.players.find((p) => p.char === i && p.connected && !p.bot && p.id !== me);
      const on = mine === i;
      b.classList.toggle('on', on);
      b.classList.toggle('taken', !!owner);
      b.setAttribute('aria-checked', String(on));
      b.disabled = !canPick || !!owner;
      const who = b.querySelector('.who');
      who.textContent = on ? 'You' : owner ? owner.name : '';
      who.classList.toggle('hidden', !on && !owner);
    });
    $('charNote').textContent = mine >= 0 ? `${CHARACTERS[mine].name} the ${CHARACTERS[mine].kind}` : 'Tap one (or get a random one)';
  }

  // ---------------------------------------------------------------- HUD
  set(id, key, value, fn) {
    if (this.cache[key] === value) return;
    this.cache[key] = value;
    fn($(id), value);
  }

  phase(name, time, urgent) {
    this.set('phaseName', 'phase', name, (el, v) => { el.textContent = v; });
    this.set('timer', 'timer', time, (el, v) => { el.textContent = v; });
    this.set('timer', 'urgent', !!urgent, (el, v) => el.classList.toggle('urgent', v));
  }

  hiders(list) {
    const key = list.map((h) => (h ? 1 : 0)).join('');
    this.set('hidersLeft', 'hiders', key, (el) => {
      el.innerHTML = list.length ? list.map((a) => `<span class="dot${a ? '' : ' out'}"></span>`).join('') : '';
    });
  }

  role(text, cls) {
    this.set('roleBadge', 'role', `${text}|${cls}`, (el) => {
      el.textContent = text;
      el.className = cls || '';
      el.classList.toggle('hidden', !text);
    });
  }

  hint(text) {
    this.set('hint', 'hint', text || '', (el, v) => { el.textContent = v; });
  }

  actions(a) {
    const key = JSON.stringify(a);
    this.set('actions', 'actions', key, () => {
      $('clingBtn').classList.toggle('hidden', !a.cling);
      $('paintBtn').classList.toggle('hidden', !a.paint);
      $('becomeBtn').classList.toggle('hidden', !a.become);
      $('lockBtn').classList.toggle('hidden', !a.lock);
      $('decoyBtn').classList.toggle('hidden', !a.decoy);
      $('burstBtn').classList.toggle('hidden', !a.burst);
      $('tauntBtn').classList.toggle('hidden', !a.taunt);
      $('sniffBtn').classList.toggle('hidden', !a.sniff);
      $('fireBtn').classList.toggle('hidden', !a.fire);
      $('jumpBtn').classList.toggle('hidden', !a.jump);
      $('poseBar').classList.toggle('hidden', !a.pose);
    });
  }

  // Stick-anywhere button: Stick, then Place while aiming, then Let go while stuck.
  cling(state) {
    this.set('clingBtn', 'cling', state, (el, v) => {
      const [icon, label] = v === 'stuck' ? ['⤓', 'Let go'] : v === 'aim' ? ['✔', 'Place'] : ['📌', 'Stick'];
      el.firstChild.textContent = icon;
      el.querySelector('span').textContent = label;
      el.classList.toggle('on', v !== 'idle');
    });
  }

  // Prop Blind: ability counts and the lock toggle.
  abilities(decoys, bursts, locked) {
    this.set('decoyN', 'decoyN', decoys, (el, v) => { el.textContent = v; el.parentElement.classList.toggle('empty', v <= 0); });
    this.set('burstN', 'burstN', bursts, (el, v) => { el.textContent = v; el.parentElement.classList.toggle('empty', v <= 0); });
    this.set('lockBtn', 'lockOn', !!locked, (el, v) => {
      el.classList.toggle('on', v);
      el.firstChild.textContent = v ? '🔒' : '🔓';
    });
  }

  blindText(prop) {
    this.set('blindText', 'blindMode', prop, (el, v) => {
      el.textContent = v ? 'The hiders are turning into everyday things. No peeking!' : 'The hiders are painting themselves. No peeking!';
      $('blindTip').textContent = v ? 'Tip: look for things that move, doubles, and things in odd places. Listen for whistles.' : 'Tip: look for odd shapes, shadows, and paint drips.';
    });
  }

  pose(i) {
    this.set('poseBar', 'pose', i, (el) => {
      el.querySelectorAll('button').forEach((b, k) => b.classList.toggle('on', k === i));
    });
  }

  cooldown(id, frac) {
    const v = frac > 0.001;
    this.set(id, `cd-${id}`, v, (el) => el.classList.toggle('cooling', v));
  }

  crosshair(show, frac) {
    this.set('crosshair', 'xh', show, (el, v) => el.classList.toggle('hidden', !v));
    if (show) {
      const off = Math.round(88 * Math.max(0, Math.min(1, frac)));
      this.set('reloadRing', 'xhr', off, (el, v) => el.setAttribute('stroke-dashoffset', String(v)));
    }
  }

  blind(show, secs) {
    this.set('blind', 'blind', show, (el, v) => el.classList.toggle('hidden', !v));
    if (show) this.set('blindTimer', 'blindT', secs, (el, v) => { el.textContent = v; });
  }

  banner(title, sub, ms = 2600) {
    const b = $('banner');
    $('bannerTitle').textContent = title;
    $('bannerSub').textContent = sub || '';
    $('bannerSub').classList.toggle('hidden', !sub);
    b.classList.remove('hidden');
    b.style.animation = 'none';
    void b.offsetWidth;
    b.style.animation = '';
    clearTimeout(this.bannerT);
    this.bannerT = setTimeout(() => b.classList.add('hidden'), ms);
  }

  toast(msg) {
    const t = document.createElement('div');
    t.className = 't';
    t.textContent = msg;
    $('toast').appendChild(t);
    setTimeout(() => t.remove(), 3200);
    while ($('toast').children.length > 3) $('toast').firstChild.remove();
  }

  feed(html) {
    const el = document.createElement('div');
    el.className = 'item';
    el.innerHTML = html;
    $('feed').prepend(el);
    setTimeout(() => el.remove(), 5800);
    while ($('feed').children.length > 5) $('feed').lastChild.remove();
  }

  sniff(level) {
    const el = $('sniffResult');
    const label = { hot: '🔥 HOT', warm: '🌤 WARM', cold: '🧊 COLD' }[level];
    el.textContent = label;
    el.className = level;
    clearTimeout(this.sniffT);
    this.sniffT = setTimeout(() => el.classList.add('hidden'), 2500);
  }

  // ---------------------------------------------------------------- overlays
  scoreRows(s, me) {
    return [...s.players].sort((a, b) => b.score - a.score)
      .map((p) => `<li class="${p.id === me ? 'me' : ''}"><span><span style="color:${HUE_COLORS[p.hue % HUE_COLORS.length]}">●</span> ${esc(p.name)}</span><span>${p.score}</span></li>`).join('');
  }

  showResults(s, me) {
    const r = s.result || { winner: 'hiders', survivors: [], caught: [] };
    const byId = new Map(s.players.map((p) => [p.id, p]));
    const nm = (id) => esc(byId.get(id)?.name || 'someone');
    if (r.game === 'splat') {
      const w = r.winner;
      const em = (id) => CHARACTERS[byId.get(id)?.char]?.emoji || '💀';
      $('resultTitle').textContent = !w ? '🕯️ Round over' : w === me ? '🏆 You are the last one standing!' : `🏆 ${byId.get(w)?.name || 'Someone'} is the last one standing!`;
      $('resultSub').textContent = w === me ? 'Last one alive. +100 points!' : 'Last one alive takes the round.';
      const outs = r.out.slice().reverse().map((id) => `<div>${em(id)} ${nm(id)}${id === me ? ' <span class="muted">(you)</span>' : ''}</div>`).join('') || '<div class="muted">nobody</div>';
      $('resultLists').innerHTML = `<div class="col"><h4>Still alive</h4>${w ? `<div>${em(w)} ${nm(w)} 🏆</div>` : '<div class="muted">nobody</div>'}</div><div class="col"><h4>Slain</h4>${outs}</div>`;
      $('resultScores').innerHTML = this.scoreRows(s, me);
      $('resultNext').textContent = s.round < s.settings.rounds ? `Round ${s.round + 1} of ${s.settings.rounds} starts soon. The candles are lit again.` : 'Final scores coming up…';
      $('results').classList.remove('hidden');
      return;
    }
    const meP = byId.get(me);
    const iWon = meP && ((r.winner === 'hiders' && r.survivors.includes(me)) || (r.winner === 'seekers' && meP.role === 'seeker'));
    const prop = s.settings && s.settings.game === 'prop';
    $('resultTitle').textContent = r.winner === 'hiders' ? (prop ? '📦 Props win!' : '🎨 Hiders win!') : '💥 Seekers win!';
    $('resultSub').textContent = r.winner === 'hiders'
      ? `${r.survivors.length} hider${r.survivors.length === 1 ? '' : 's'} stayed hidden. ${iWon ? 'Nice work!' : ''}`
      : `Every hider was found. ${iWon ? 'Great hunting!' : ''}`;
    const hidden = r.survivors.map((id) => `<div>🫥 ${nm(id)}</div>`).join('') || '<div class="muted">nobody</div>';
    const found = r.caught.map((c) => `<div>💥 ${nm(c.id)} <span class="muted">by ${nm(c.by)}</span></div>`).join('') || '<div class="muted">nobody</div>';
    $('resultLists').innerHTML = `<div class="col"><h4>Stayed hidden</h4>${hidden}</div><div class="col"><h4>Splatted</h4>${found}</div>`;
    $('resultScores').innerHTML = this.scoreRows(s, me);
    $('resultNext').textContent = s.round < s.settings.rounds ? `Round ${s.round + 1} of ${s.settings.rounds} starts soon. Survivors are marked with arrows.` : 'Final scores coming up…';
    $('results').classList.remove('hidden');
  }

  hideResults() {
    $('results').classList.add('hidden');
    $('final').classList.add('hidden');
  }

  showFinal(s, me) {
    const sorted = [...s.players].sort((a, b) => b.score - a.score);
    const order = [1, 0, 2];
    const heights = ['96px', '128px', '76px'];
    const medals = ['🥇', '🥈', '🥉'];
    $('podium').innerHTML = order.map((i, k) => {
      const p = sorted[i];
      if (!p) return '';
      return `<div class="step" style="height:${heights[k]};background:${HUE_COLORS[p.hue % HUE_COLORS.length]};color:#1b1530"><span class="medal">${medals[i]}</span><span class="nm">${esc(p.name)}</span><span>${p.score}</span></div>`;
    }).join('');
    $('finalScores').innerHTML = this.scoreRows(s, me);
    const isHost = s.hostId === me;
    $('againBtn').classList.toggle('hidden', !isHost);
    $('finalLobbyBtn').classList.toggle('hidden', !isHost);
    $('finalWait').textContent = isHost ? '' : 'Waiting for the host…';
    $('results').classList.add('hidden');
    $('final').classList.remove('hidden');
  }

  scoreboard(show, s, me) {
    $('scoreboard').classList.toggle('hidden', !show);
    if (show && s) $('scoreList').innerHTML = this.scoreRows(s, me);
  }
}
