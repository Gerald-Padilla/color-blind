# Color Blind

A 3D paint-to-hide party game that runs in the browser. One person hosts, everyone else scans a QR code or opens a link, and they're in. Works on phones and computers.

**Hiders** get a head start (2 minutes by default) to find a spot, then paint their mannequin to blend into the scenery and strike a pose.
**Seekers** are blindfolded until the hide timer runs out, then hunt the hiders by splatting anything suspicious.

### Maps

| Map | Floors | What's there |
|---|---|---|
| **Courtyard** | 1 | Outdoor plaza with a library, paint shop, garden, playground and market stalls |
| **Art Gallery** | 2 | Double-height hall with a U-shaped mezzanine, two staircases, dozens of paintings and sculptures |
| **Mansion** | 2 | Ten furnished rooms (living room, study, kitchen, dining, bedrooms, bathroom…) around a grand staircase |
| **Supermarket** | 1 | Aisles of colourful products, fridges, produce, bakery and checkouts |

The host taps a map card in the lobby (or **Random** for a different map each round); everyone else sees the host's pick. Maps are built "big world" style: furniture and props are oversized next to the players, so you can hide under tables, behind sofas and on top of counters. Every map is also scattered with giant toys (rubber ducks, robots, donuts, beach balls, toy blocks, traffic cones, mushrooms, teacups, pencils, dice, gift boxes, apples, soda cans, book stacks and teddy bears), plus everyday clutter (cardboard boxes, beanbags, barrels, stools, laundry baskets, toy cars, cushions, lamps, buckets and plants). **All of it moves to new random spots every round**, so seekers can't memorise the hiding places.

## Run it

You need [Node.js](https://nodejs.org) 18 or newer.

```powershell
npm install
```

```powershell
npm start
```

The server prints the addresses it is reachable on, for example:

```
  Color Blind is running!
  On this computer:   http://localhost:3000
  On your network:    http://192.168.1.23:3000   (Wi-Fi)
```

1. Open `http://localhost:3000` on the host computer, type a name, and press **Host a game**.
2. The lobby shows a **room code**, a **QR code**, and a **join link**. Players scan the QR code with their phone camera or open the link, enter a name, and tap **Join game**.
3. When everyone is in, the host presses **Start game**.

The first time you run it, Windows may ask whether Node.js can use the network. Allow it on **private networks**, or phones won't be able to connect.

### If phones can't connect

- Everyone must be on the **same Wi-Fi** as the host computer.
- If the computer has several network adapters, open **Phones can't connect?** in the lobby and pick the address that belongs to your Wi-Fi.
- Guest and office Wi-Fi networks often block devices from talking to each other. Use a phone hotspot or home Wi-Fi instead, or host it online (below).

### Playing over the internet (Render)

1. Push this folder to a GitHub repository.
2. On [Render](https://render.com), choose **New → Blueprint**, connect the repository, and apply. The included [`render.yaml`](render.yaml) creates a free web service (`npm ci`, then `npm start`, health check at `/healthz`).
   To set it up by hand instead: **New → Web Service**, runtime **Node**, build command `npm ci`, start command `npm start`.
3. Open your `https://<name>.onrender.com` address and host a game. The join link and QR code use that public address automatically, so players can join from any network.

Good to know:

- **Free instances sleep** after about 15 minutes without visitors. The first visit after that can take up to a minute while it wakes up. Open the site a minute before you play.
- **Rooms live in memory.** A redeploy or restart ends any game in progress. Keep it at **one instance**: rooms aren't shared between instances.
- If the join link ever shows the wrong address, set the `PUBLIC_URL` environment variable (for example `https://color-blind.onrender.com`).

The same steps work on other Node.js hosts that support WebSockets (Railway, Fly.io, a VPS). The port comes from the `PORT` environment variable.

## How to play

| | Hiders | Seekers |
|---|---|---|
| Hide phase | Find a spot, press **Paint**, colour your mannequin, pick a pose | Blindfolded at the start point |
| Hunt phase | Move slowly (you leave paint drips!). **Taunt** for bonus points | Splat suspicious spots. Misses cost a 1.5 s reload. **Sniff** says if a hider is hot, warm or cold |

**Painting tools:** Brush, Spray (speckles for grass/gravel), Fill, and **Pick**, which grabs the exact colour of anything you tap in the world. Use ◐− / ◐+ to darken or lighten a colour, and ⟲ ⟳ to turn yourself. Your character is one smooth figure (only the head is a separate piece), and you can paint anywhere on it. With the Brush or Spray selected every drag paints; use **✋ Move**, right-drag or two fingers to turn the camera.

**Poses:** Stand, Crouch, Kneel, Sit, Floor sit, Ball, Lie (on your back), Prone (face down), Star and Reach (arms up).

**Hiding spots:** press against a wall and up to half your body sinks into it, so there's no tell-tale gap. If a pose or turn doesn't fit where you are (standing up under a table, lying across a narrow gap), you're nudged a little or it's refused, rather than popped somewhere else. Jump (about 2 m) to climb onto counters, crates, stalls and furniture, and take the stairs to the upper floors of the Gallery and Mansion.

**Scoring:** Seekers get 100 per splat and +50 each if every hider is found. Hiders get 1 point per second survived during the hunt, +100 for surviving the round, and +15 per taunt.

**Host settings:** map, hide time (default 2 minutes), hunt time, number of seekers (auto = 1 per 4 players), rounds, and an option where splatted hiders join the seekers. Seeker duty rotates so everyone gets a turn.

### Controls

| Action | Keyboard / mouse | Touch |
|---|---|---|
| Move | WASD / arrows | Left joystick |
| Look | Click to lock the mouse, then move it (or drag) | Drag the screen |
| Jump | Space | ⤒ button |
| Poses | 1–9, 0 | Pose bar |
| Paint | E | 🎨 button |
| Turn around | Z / X | ⟲ ⟳ in the paint panel |
| Splat (seeker) | Click | Tap the spot, or 💥 for the crosshair |
| Sniff (seeker) | Q | 👃 button |
| Taunt (hider) | T | ♪ button |
| Scores | Hold Tab | Menu |

Slow device? The game lowers its resolution automatically when frames get slow, and switches to low graphics if that isn't enough. You can also set **Graphics** to low in the menu (☰).

## Project layout

```
server.js            rooms, round flow, scoring, join links and QR codes (Express + Socket.IO)
public/index.html    page layout: home, lobby, HUD, paint panel, overlays
public/style.css     styling (desktop + phone)
public/js/main.js    game loop, networking, movement, camera, splatting
public/js/world.js   building toolkit: lighting, materials, colliders, stairs, walls, map switching
public/js/maps.js    the four maps
public/js/props.js   furniture and decorations, including framed procedural paintings
public/js/avatar.js  the paintable human mannequin, its poses and collision size
public/js/painter.js paint mode: tools, colour picker, undo
public/js/input.js   keyboard, mouse, joystick and touch look
public/js/fx.js      splats, drips, bursts, taunt notes
public/js/audio.js   synthesized sound effects
```

No image or audio files are needed: every texture and sound is generated in code.
