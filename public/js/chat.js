// Room chat: a 💬 button, the last few messages (they fade out while the chat is closed) and a box to type in.
// Enter opens it on a computer; Enter sends, Esc closes.
import { HUE_COLORS } from './avatar.js';

const $ = (id) => document.getElementById(id);
const KEEP = 40; // messages kept in the log

const typingIn = (t) => t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);

export class Chat {
  // send(text): post a message; opened(): the box just opened (drop the mouse lock); ping(): a message came in
  constructor({ send, opened, ping }) {
    this.sendFn = send;
    this.opened = opened;
    this.ping = ping;
    this.me = null;
    this.on = false;
    this.isOpen = false;
    this.unread = 0;
    this.log = $('chatLog');
    this.input = $('chatInput');

    $('chatBtn').addEventListener('click', () => (this.isOpen ? this.close() : this.open()));
    $('chatForm').addEventListener('submit', (e) => {
      e.preventDefault();
      this.submit();
    });
    // keep typing away from the game keys (WASD, poses, Tab, the Black Roulette shortcuts…)
    this.input.addEventListener('keydown', (e) => e.stopPropagation());
    this.input.addEventListener('keyup', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') this.close();
    });
    addEventListener('keydown', (e) => {
      if (!this.on || this.isOpen || e.repeat || (e.code !== 'Enter' && e.code !== 'NumpadEnter')) return;
      const t = e.target;
      if (typingIn(t)) return;
      // a focused button in a panel or menu keeps Enter; game buttons (just clicked with the mouse) don't
      if (t && t.tagName === 'BUTTON' && !t.closest('#hud')) return;
      if (document.querySelector('.overlay:not(.hidden):not(#results):not(#final)')) return;
      e.preventDefault();
      t?.blur?.();
      this.open();
    });
  }

  // In a room or not.
  enable(on) {
    this.on = on;
    document.body.classList.toggle('chat-on', on);
    if (!on) this.clear();
  }

  open() {
    if (!this.on) return;
    this.isOpen = true;
    $('chat').classList.add('open');
    this.unread = 0;
    this.badge();
    this.opened?.();
    this.input.focus();
    this.log.scrollTop = this.log.scrollHeight;
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    $('chat').classList.remove('open');
    // what was on screen has been read: only newer messages pop up while the chat is closed
    for (const li of this.log.children) li.classList.add('old');
    this.input.blur();
  }

  submit() {
    const text = this.input.value.trim();
    if (text) this.sendFn(text);
    this.input.value = '';
    this.close();
  }

  // m: { id, name, hue, text, at, ghost? } (ghost: said by someone slain at the table: a whisper)
  add(m, old = false) {
    const li = document.createElement('li');
    if (m.id === this.me) li.className = 'me';
    if (old) li.classList.add('old');
    if (m.ghost) li.classList.add('ghost');
    const who = document.createElement('b');
    who.textContent = m.ghost ? `👻 ${m.name}` : m.name;
    who.style.color = HUE_COLORS[(m.hue || 0) % HUE_COLORS.length];
    const text = document.createElement('span');
    text.textContent = m.text;
    li.append(who, ' ', text);
    li.title = new Date(m.at || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    this.log.append(li);
    while (this.log.children.length > KEEP) this.log.firstChild.remove();
    this.log.scrollTop = this.log.scrollHeight;
    if (!old && !this.isOpen && m.id !== this.me) {
      this.unread += 1;
      this.badge();
      this.ping?.();
    }
  }

  // Everything the room said before we joined (or reconnected).
  history(list) {
    this.log.replaceChildren();
    for (const m of list || []) this.add(m, true);
  }

  clear() {
    this.close();
    this.log.replaceChildren();
    this.input.value = '';
    this.unread = 0;
    this.badge();
  }

  badge() {
    const b = $('chatBadge');
    b.textContent = this.unread > 9 ? '9+' : String(this.unread);
    b.classList.toggle('hidden', !this.unread);
  }
}
