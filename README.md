# Color Blind

A 3D paint-to-hide party game that runs in the browser. One person hosts, everyone else scans a QR code or opens a link, and they're in. Works on phones and computers.

**Hiders** get a head start (2 minutes by default) to find a spot and disguise themselves.
**Seekers** are blindfolded until the hide timer runs out, then hunt the hiders by splatting anything suspicious.

### Game modes

The host picks the mode in the lobby:

- **Color Blind**: paint your mannequin to blend into the scenery and strike a pose. Move slowly during the hunt, because you leave paint drips.
- **Prop Blind**: turn into the everyday things around you (a chair, a lamp, a laundry basket, a fire extinguisher…) and hide in plain sight. Props run much faster than Color Blind hiders but noticeably slower than seekers (6.4 vs 7.6 m/s), so you can break away, change into something else and hide again. Inspired by Call of Duty's Prop Hunt, with its lock, decoy and whistle rules plus a burst into copies (see [Prop Blind](#prop-blind) below).
- **Color Splat**: a turn-based paint showdown for 2–6 players around a round table, with bots to fill empty seats. Pick one of eight colourful characters, then take turns firing the Splatter (at someone else or at yourself) and use items to tip the odds. Last one with clean stars wins the round. The turn and loading loop is inspired by Buckshot Roulette; the items, characters, room and look are Color Blind's own (see [Color Splat](#color-splat) below).

### Color Blind maps

| Map | Floors | What's there |
|---|---|---|
| **Courtyard** | 1 | Outdoor plaza with a library, paint shop, garden, playground and market stalls |
| **Art Gallery** | 2 | Double-height hall with a U-shaped mezzanine, two staircases, dozens of paintings and sculptures |
| **Mansion** | 2 | Ten furnished rooms (living room, study, kitchen, dining, bedrooms, bathroom…) around a grand staircase |
| **Supermarket** | 1 | Aisles of colourful products, fridges, produce, bakery and checkouts |

The host taps a map card in the lobby (or **Random** for a different map each round); everyone else sees the host's pick. Maps are built "big world" style: furniture and props are oversized next to the players, so you can hide under tables, behind sofas and on top of counters. Every map is also scattered with giant toys (rubber ducks, robots, donuts, beach balls, toy blocks, traffic cones, mushrooms, teacups, pencils, dice, gift boxes, apples, soda cans, book stacks and teddy bears), plus everyday clutter (cardboard boxes, beanbags, barrels, stools, laundry baskets, toy cars, cushions, lamps, buckets and plants). **All of it moves to new random spots every round**, so seekers can't memorise the hiding places.

### Prop Blind maps

Real-life places at real-life size, filled with about 70 kinds of everyday things. Every thing you see can be copied.

| Map | What's there |
|---|---|
| **Family House** | Kitchen and dining room, living room, main bedroom, kids' room, bathroom, laundry, a garage with a car, and a fenced yard |
| **Office** | Open-plan desk pods, meeting room, manager's office, break room with vending machines, copy room and reception |
| **Roadside Diner** | Booths, counter and stools, jukebox, a kitchen and store room, restroom, car park, back alley with dumpsters, and a picnic area |

The loose things (boxes, bins, plants, toys, tools, cushions…) are re-shuffled every round.

### Color Splat map

| Map | What's there |
|---|---|
| **Paint Studio** | A bright art studio with a palette-topped round table on a rainbow rug, easels, paintings, bookshelves, paint cans and bunting. Walk around it in the lobby; the game seats everyone at the table |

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
| Hunt phase | Move slowly (you leave paint drips!). **Taunt** for bonus points | Splat suspicious spots. A hit costs a 0.25 s reload, a miss 0.75 s. **Sniff** says if a hider is hot, warm or cold |

**Painting tools:** Brush, Spray (speckles for grass/gravel), Fill, and **Pick**, which grabs the exact colour of anything you tap in the world. Use ◐− / ◐+ to darken or lighten a colour, and ⟲ ⟳ to turn yourself. Your character is one smooth figure (only the head is a separate piece), and you can paint anywhere on it. With the Brush or Spray selected every drag paints; use **✋ Move**, right-drag or two fingers to turn the camera.

**Poses:** Stand, Crouch, Kneel, Sit, Floor sit, Ball, Lie (on your back), Prone (face down), Star and Reach (arms up).

**Hiding spots:** press against a wall and up to half your body sinks into it, so there's no tell-tale gap. If a pose or turn doesn't fit where you are (standing up under a table, lying across a narrow gap), you're nudged a little or it's refused, rather than popped somewhere else. Jump (about 2 m) to climb onto counters, crates, stalls and furniture, and take the stairs to the upper floors of the Gallery and Mansion.

**Scoring:** Seekers get 100 per splat and +50 each if every hider is found. Hiders get 1 point per second survived during the hunt, +100 for surviving the round, and +15 per taunt.

**Host settings:** game mode, map, hide time (default 2 minutes), hunt time, number of seekers (auto = 1 per 4 players), rounds, and an option where splatted hiders join the seekers. Seeker duty rotates so everyone gets a turn. In Color Splat the hide, hunt and seeker settings are hidden and a **Bots** setting appears instead.

### Prop Blind

The rounds, timers, roles and scoring are the same as Color Blind. What changes:

| | Props (hiders) | Seekers |
|---|---|---|
| Hide phase | You start as a random small thing. Aim at any thing near you and press **Become** to turn into an exact copy of it (it also copies which way it faces). Change as often as you like | Blindfolded at the start point |
| Hunt phase | Run (props are slower than seekers: 6.4 vs 7.6 m/s), change into something else every 5 s, **Lock** in place, drop **Decoys**, **Burst** into copies, **Taunt**. You **whistle every 30 s**, so don't get too comfy | Splat things that look wrong: doubles, things that move, things in odd places. Misses (and decoys) cost a 0.75 s reload |

- **Lock** holds you perfectly still while you look around. Unlock to move or turn.
- **Decoy** (3 per round) leaves a copy of your current thing where you stand. Seekers who splat one waste a shot.
- **Burst** (2 per round) blows you apart into 4 copies of your current thing that fly out 2–5 m around you. You stay where you were, so slip away while the seekers guess which one is real. Each copy pops when splatted, like a decoy.
- **Whistle**: every 30 s during the hunt, every prop still in play whistles. Seekers hear where it comes from.
- Things don't pose: use **Z / X** to turn instead.

The abilities follow Call of Duty's Prop Hunt ([Black Ops 6 guide](https://www.destructoid.com/black-ops-6-prop-hunt-guide-how-to-play-and-all-available-maps/), [Cold War mode guide](https://callofduty.com/blog/2020/12/black-ops-cold-war-prop-hunt-mode-spotlight-guide)), with a burst into copies instead of a stun.

### Color Splat

Up to 6 seats around the table. Humans sit first; the host's **Bots** setting (0–5, default 1) fills the rest, so you can play alone against bots. Anyone who joins after the round starts watches until the next one.

**Characters:** pick one in the lobby. Each character can belong to only one player; bots take the free ones and are named after them.

| Character | | |
|---|---|---|
| 🦊 **Tango** the Fox | 🫧 **Bloop** the Slime | 🐰 **Rosie** the Bunny |
| 🤖 **Sprocket** the Robot | 🐸 **Moss** the Frog | 🐙 **Inky** the Octopus |
| 🐻 **Cobalt** the Bear | 🐲 **Ember** the Dragon | |

**A round:**

1. Everyone starts with the same number of **clean stars** (2–4, random each round).
2. The **Splatter** is loaded with 2–8 pods, some **paint** and some **duds** (always at least one of each). Everyone sees how many of each go in, but not the order.
3. On your turn, use as many items as you like, then fire at anyone, yourself included. Paint wipes off one of their stars. A dud does nothing.
4. Fire a dud at yourself and you **go again**. Anything else passes the turn.
5. When the Splatter is empty it's loaded again, and everyone gets new items: 1 each in round 1 and 2 each after that, up to 6 held.
6. Lose all your stars and you're painted out. The last one with clean stars wins the round.

You have 30 seconds per turn. After that, the Splatter fires at a random opponent by itself.

**Items:**

| Item | What it does |
|---|---|
| 🔍 Peek Lens | See whether the next pod is paint or a dud. Only you see it |
| 🧽 Sponge | Get one clean star back |
| 🌀 Pump | Pop the next pod out without firing it. Everyone sees what it was |
| 🖌️ Big Brush | Your next paint hit wipes off 2 stars |
| 🍯 Glue Pot | Pick a player: they skip their next turn |
| 🔄 Color Swap | Flip the next pod: paint becomes a dud, a dud becomes paint |
| ☂️ Umbrella | Blocks the next paint pod that would hit you |
| ↩️ Spinner | Reverse the turn order |
| 🧲 Magnet | Pull a random item out of another player's tray |

**Scoring:** +25 for every star you wipe off someone else, +10 each time you bravely fire a dud at yourself, and +100 for winning the round. Scores add up over the rounds.

The turn-and-load loop follows Buckshot Roulette's rules as described in these guides: [casino.org](https://www.casino.org/blog/how-to-play-buckshot-roulette-rules-items-strategy/), [Wikipedia](https://en.wikipedia.org/wiki/Buckshot_Roulette), [Dot Esports](https://dotesports.com/indies/news/all-items-in-buckshot-roulette-listed), [Destructoid](https://www.destructoid.com/all-items-and-uses-in-buckshot-roulette/). Color Splat swaps the shotgun for a paint Splatter, the health charges for clean stars and the items for paint-themed ones, and seats up to 6 players instead of 2.

### Controls

On a computer, every button shows its keyboard shortcut.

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
| Become a thing (Prop Blind) | Aim at it, then E or click | Tap the thing, or aim the dot and tap 🎭 |
| Lock in place (Prop Blind) | R | 🔒 button |
| Decoy (Prop Blind) | G | 👥 button |
| Burst into copies (Prop Blind) | V | ✨ button |
| Use an item (Color Splat) | 1–6 | Tap it in your tray |
| Splat someone (Color Splat) | Click their button | Tap their button |
| Splat yourself (Color Splat) | S | Tap **Splat yourself** |
| Cancel picking a target (Color Splat) | Esc | Tap **Cancel** |
| Scores | Hold Tab | Menu |

Slow device? The game lowers its resolution automatically when frames get slow, and switches to low graphics if that isn't enough. You can also set **Graphics** to low in the menu (☰).

On computers the game uses physically based materials (a soft sheen on tiles and polished floors), soft shadows, gentle tone mapping and a gradient sky. Phones keep the lighter shading. Characters always use the same shading as the world, so a well-painted hider still blends in.

The seeker's camera keeps 0.3 m away from walls and props, so you can't see through them, and turning on the spot never pushes you around. The third-person camera stays clear of walls and rises over low furniture instead of ending up inside it.

## Project layout

```
server.js            rooms, round flow, scoring, join links and QR codes (Express + Socket.IO)
splat-game.js        Color Splat rules: seats, pods, turns, items, bots
public/index.html    page layout: home, lobby, HUD, paint panel, overlays
public/style.css     styling (desktop + phone)
public/js/main.js    game loop, networking, movement, camera, splatting
public/js/world.js   building toolkit: lighting, materials, colliders, stairs, walls, map switching
public/js/maps.js    the four Color Blind maps
public/js/propmaps.js the three Prop Blind maps (house, office, diner)
public/js/things.js  the everyday things players can turn into (Prop Blind)
public/js/splatmap.js the Color Splat paint studio and its table
public/js/characters.js the eight Color Splat characters and their reactions
public/js/splatview.js the Color Splat table: seats, the Splatter, camera, HUD and controls
public/js/props.js   furniture and decorations, including framed procedural paintings
public/js/avatar.js  the paintable human mannequin, its poses, disguises and collision size
public/js/painter.js paint mode: tools, colour picker, undo
public/js/input.js   keyboard, mouse, joystick and touch look
public/js/fx.js      splats, drips, bursts, taunt notes
public/js/audio.js   synthesized sound effects
```

No image or audio files are needed: every texture and sound is generated in code.
