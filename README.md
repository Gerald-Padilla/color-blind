# Color Blind

A 3D paint-to-hide party game that runs in the browser. One person hosts, everyone else scans a QR code or opens a link, and they're in. Works on phones and computers.

**Hiders** get a head start (2 minutes by default) to find a spot and disguise themselves.
**Seekers** are blindfolded until the hide timer runs out, then hunt the hiders by splatting anything suspicious.

### Game modes

The host picks the mode in the lobby:

- **Color Blind**: paint your mannequin to blend into the scenery and strike a pose. Move slowly during the hunt, because you leave paint drips.
- **Prop Blind**: turn into the everyday things around you (a chair, a lamp, a laundry basket, a fire extinguisher…) and hide in plain sight. Props run much faster than Color Blind hiders but noticeably slower than seekers (6.4 vs 7.6 m/s), so you can break away, change into something else and hide again. Inspired by Call of Duty's Prop Hunt, with its lock, decoy and whistle rules plus a burst into copies (see [Prop Blind](#prop-blind) below).
- **Black Roulette**: a dark, turn-based revolver showdown for 2–6 players around a table in a candle-lit crypt, with bots to fill empty seats. Pick one of eight gothic characters, then take turns pulling the trigger (on someone else or on yourself) and use cursed items to tip the odds. Last one alive wins the round. The turn and loading loop is inspired by Buckshot Roulette; the items, characters, crypt and look are this game's own (see [Black Roulette](#black-roulette) below).

### Color Blind maps

| Map | Floors | What's there |
|---|---|---|
| **Courtyard** | 1 | Plaza with a library, paint shop, garden, playground and market stalls, under a glass roof on steel girders and timber beams |
| **Art Gallery** | 2 | Double-height hall with a U-shaped mezzanine, two staircases, dozens of paintings and sculptures, and a coffered ceiling with gold rosettes and a skylight |
| **Mansion** | 2 | Ten furnished rooms (living room, study, kitchen, dining, bedrooms, bathroom…) around a grand staircase, with moulded ceilings, timber beams over the bedrooms and brass chandeliers |
| **Supermarket** | 1 | Aisles of colourful products, fridges, produce, bakery and checkouts, under a tiled drop ceiling with light panels and air ducts |

Every map has a ceiling at the height of its walls, and you can stick yourself to it.

The host taps a map card in the lobby (or **Random** for a different map each round); everyone else sees the host's pick. Maps are built "big world" style: furniture and props are oversized next to the players, so you can hide under tables, behind sofas and on top of counters. Every map is also scattered with giant toys (rubber ducks, robots, donuts, beach balls, toy blocks, traffic cones, mushrooms, teacups, pencils, dice, gift boxes, apples, soda cans, book stacks and teddy bears), plus everyday clutter (cardboard boxes, beanbags, barrels, stools, laundry baskets, toy cars, cushions, lamps, buckets and plants). **All of it moves to new random spots every round**, so seekers can't memorise the hiding places.

### Prop Blind maps

Real-life places at real-life size, filled with about 70 kinds of everyday things. Every thing you see can be copied.

| Map | What's there |
|---|---|
| **Family House** | Kitchen and dining room, living room, main bedroom, kids' room, bathroom, laundry, a garage with a car, and a fenced yard |
| **Office** | Open-plan desk pods, meeting room, manager's office, break room with vending machines, copy room and reception |
| **Roadside Diner** | Booths, counter and stools, jukebox, a kitchen and store room, restroom, car park, back alley with dumpsters, and a picnic area |

The loose things (boxes, bins, plants, toys, tools, cushions…) are re-shuffled every round.

### Black Roulette map

| Map | What's there |
|---|---|
| **The Crypt** | A dark stone vault lit by wall torches, a brazier and a swinging candle chandelier, with coffins, a sarcophagus, skull piles, cobwebs and drifting embers. A storm rages outside two barred windows high in the back wall, mist rolls over the floor, bats roost in the vault, rats creep along the walls, and a cage with a skull in it hangs on a long chain in one corner. In the middle stands a round table carved with glowing runes. Walk around it in the lobby; the game seats everyone at the table |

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

**Painting tools:** Brush, Spray (speckles for grass/gravel), Fill, and **Pick**, which grabs the exact colour of anything you tap in the world. Drag the size slider to set how big the brush is. Colours are shown by name ("Dark olive", "Pale pink", "Bluish grey") rather than as codes. Use ◐− / ◐+ to darken or lighten a colour, and ⟲ ⟳ to turn yourself. Your character is a plain figure: a straight body, a round head and smooth limbs that bend in curves, with no hands, feet or visible joints. You can paint anywhere on it. With the Brush or Spray selected every drag paints; use **✋ Move**, right-drag or two fingers to turn the camera.

**Poses (12):** Stand, Hands up, Cheer (arms up in a V), Hoop (arms curved over your head), Star, Bend (over, hands on knees), Kneel, Curl (curled up), Crouch, Sit, Lie (on your back) and Prone (face down).

**Stick anywhere:** press **📌 Stick** (C), aim at a wall, the ceiling, a shelf or a table top, and press it again (or click) to stick yourself flat against it, like a sticker. A see-through copy shows where you'll go: green if you fit, red if not (too far, out of sight, nothing flat enough, or higher than the walls). Nothing goes above the top of the walls; on a wall you slide down until you fit. While stuck you can change pose, turn (Z / X) and paint. Moving, jumping or **Let go** drops you off. You can stick yourself in the lobby and while hiding.

**Hiding spots:** press against a wall and up to half your body sinks into it, so there's no tell-tale gap. If a pose or turn doesn't fit where you are (standing up under a table, lying across a narrow gap), you're nudged a little or it's refused, rather than popped somewhere else. Jump (about 2 m) to climb onto counters, crates, stalls and furniture, and take the stairs to the upper floors of the Gallery and Mansion.

**Scoring:** Seekers get 100 per splat and +50 each if every hider is found. Hiders get 1 point per second survived during the hunt, +100 for surviving the round, and +15 per taunt.

**Host settings:** game mode, map, hide time (default 2 minutes), hunt time, number of seekers (auto = 1 per 4 players), rounds, and an option where splatted hiders join the seekers. Seeker duty rotates so everyone gets a turn. In Black Roulette the hide, hunt and seeker settings are hidden and a **Bots** setting appears instead.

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

### Black Roulette

Up to 6 seats around the table. Humans sit first; the host's **Bots** setting (0–5, default 1) fills the rest, so you can play alone against bots. Bots don't gang up on anyone: when a bot turns the revolver on someone else, it picks one of the living players at random, humans and bots alike (passing over anyone behind a Ward). Anyone who joins after the round starts watches until the next one.

**Characters:** pick one in the lobby. Each character can belong to only one player; bots take the free ones and are named after them.

**Wear your own face:** under the character picker, **📷 Wear your own face** opens the camera (or lets you upload a picture if there's no camera). Line your face up with the oval guide, with your eyes in the circles and your mouth on the line; drag to move the picture and use the slider or the mouse wheel to zoom. **Use photo** puts it on your character's face, blended in at the edges, for everyone at the table to see. The Skeleton keeps their bony crown round it, it glows out of the Hooded One's hood, and it shows through the Dark Knight's open visor. **Remove photo** takes it off again. The photo is a small picture kept in the server's memory only while you're in the room. It goes only to the other players in your room, it is never saved to disk, and it is forgotten when you leave.

| Character | | |
|---|---|---|
| 💀 **Mortis** the Skeleton | 🧛 **Vesper** the Vampire | ⚗️ **Morrow** the Plague Doctor |
| 🧙 **Agatha** the Witch | 🌑 **Grim** the Hooded One | 🧟 **Gristle** the Ghoul |
| 😈 **Cinder** the Imp | ⚔️ **Sable** the Dark Knight | |

The characters have life-like proportions: a full skeleton of joints (shoulders, elbows, wrists, hips and knees), five-fingered hands with fingernails, and skin, cloth, leather, bone and steel that each catch the light their own way. Their heads are sculpted: cheekbones, hollow cheeks, a jaw angle and the folds from nose to mouth, eyelids with a crease, shaped brows, noses with nostrils, ears with a rim and a lobe, lips with a cupid's bow, and a neck with its cords (and an Adam's apple on some). The skin is painted with shadow and light where a real face has it, and each character has their own touches: the Vampire's veins, the Witch's age spots and lines, the Ghoul's sunken cheeks. They are built in code (no downloaded models). Whoever holds the revolver grips it in both hands to aim across the table, and in one hand to put it to their own head.

**A round:**

1. Everyone starts with the same number of **candles** (lives): 2–4, random each round. They burn in a row on the table in front of each player.
2. The **revolver** is loaded with 2–6 rounds, some **live** and some **blanks** (always at least one of each). Everyone sees how many of each go in, but not the order: the rounds stand on the table, go into the cylinder one by one, and the cylinder is spun. The **In the cylinder** strip at the top shows what's left as cartridges: brass with a copper bullet for each live round, a crimped nickel case for each blank. A round leaves the strip when the shot goes off, not when the trigger is pulled.
3. On your turn, use as many items as you like, then shoot anyone, yourself included. A live round snuffs out one of their candles. A blank only clicks.
4. Shoot yourself with a blank and you **go again**. Anything else passes the turn.
5. When the revolver is empty it's loaded again. Items come from the **draft** (see below): one each as the round opens, and one more every time play has gone all the way round the table, up to 6 held.
6. Lose your last candle and you're slain: you fall off your stool, and your ghost drifts round the table for the rest of the round. The last one alive wins the round.

You have 30 seconds per turn. After that, the revolver goes off at a random opponent by itself.

**Items:**

| Item | What it does |
|---|---|
| 👁️ Seer's Eye | See whether the next round is live or a blank (it shows you the cartridge). Only you see it |
| 🩸 Blood Vial | Relight one of your candles (one life back) |
| 🪝 Grave Hook | Pull the next round out without firing it. Everyone sees what it was |
| 🔥 Hellfire Round | The revolver bursts into flame and becomes a sawn-off hellfire shotgun for your next shot: a live hit snuffs out 2 candles, and a kill takes their head off |
| ⛓️ Shackles | Pick a player: they lose their next turn |
| 🔮 Hex | Curse the next round: live becomes a blank, a blank becomes live |
| 🛡️ Ward | Stops the next live round that would hit you. It lasts one trip round the table: if nothing hits you, it fades when your next turn begins |
| ⏳ Hourglass | Reverse the turn order (only with 3 or more players alive) |
| ✋ Thief's Hand | Steal a random item from another player's tray |

After you use an item, your buttons come back about a second later, so you can use another or shoot.

**The item draft:** as the round opens, and again every time play has gone all the way round the table (everyone still in has had a turn), one card per player is laid out in a ring over the table, all different (3 players, 3 cards). Everyone grabs at the same time, against one 8-second clock, and the first to take a card gets it: grab with **1–8** or tap a card. The numbers stay with the cards, so a key never lands on a different one. Whoever is still empty-handed when time runs out is given one of the cards left. Each card flies to its new owner's seat. With a full tray (6 items) you sit the draft out, and there's one card fewer.

**Scoring:** +25 for every candle you snuff out on someone else, +10 each time you bravely shoot yourself with a blank, and +100 for winning the round. Scores add up over the rounds.

**Look and sound:** the crypt is kept as dark as it can be while staying playable, lit mostly by torches, candles and one lamp hanging in the chandelier over the table. The hammer cocks before every shot. A live round gives a muzzle flash, smoke, recoil and a screen shake, and sets the chandelier swinging, so the shadows sway. A Ward makes the shot ricochet instead.

**At the table:** the characters get nervous as the cylinder empties and the odds of a live round grow. They breathe faster, drum their fingers, wipe their brow, wring their hands, shift on their stools and steal looks at the revolver. Whoever the gun points at shrinks back with their hands up and gasps. They groan when hit, cry out when slain, sigh with relief at a blank, and the winner gives a low laugh; each character has their own voice pitch.

**Your shot:** when you pull the trigger at someone you look straight at them down the barrel, with your own hands and the revolver held out towards them. With the gun to your own head, the camera cuts round in front of your face. If it's the last round in the cylinder and it's live, time slows to a crawl for a moment. On a phone, the gunfire buzzes (harder when it's you), and so does the start of your turn.

**The final shot:** the shot that ends a round is replayed in slow motion from low beside the table, between black bars, before the results. If someone else fired it, the camera rides the bullet out of the barrel and across the table, with time all but stopped, until it hits.

**Blood:** whoever is hit bleeds: a burst of red mist, a few splashes of blood on their clothes and chest (never on the face), and a spray of drops that land on the table and floor (fast ones smear into streaks). A pool spreads on the table in front of them, they keep dripping for a few seconds, and the blood runs over the table's edge onto the floor. It all stays until the round ends. When you're the one shot, your screen flashes red and blood splatters across the edges of it and runs down. A blast from the hellfire shotgun is far bloodier: a much bigger spray and pool, and whoever it hits coughs up blood for a few seconds. Every hit also leaves a bullet hole (see **Candles and wounds**).

**Death:** a slain player goes down in one of four ways: off the stool backwards to one side, thrown straight back (always, by the hellfire shotgun), toppled over sideways, or slumped forward face-down on the table. A hellfire kill also takes their head clean off: it tumbles through the air, lands on the table in front of their seat and stays there for the rest of the round, while blood pumps from the neck. Every screen sees the same fall, and so does the replay. A pool of blood spreads out from under them, their soul drifts up, and one of the chandelier's eight candles goes out (the room gets a little darker with every death). The game waits a moment longer after a death so everyone sees it. If it's you, the camera floats up over your body, **YOU ARE DEAD** fills the screen, the crypt loses its colour for the rest of the round, and a "You are dead" tag stays on your bar while you watch.

**Start and end of a round:** each round opens in the dark: the camera sweeps down out of the vault while the chandelier's candles are lit one by one. When a round is decided, a pale light falls on the one left alive, the rest of the table dims, and the ghosts fade away.

**The crypt reacts:** every live shot shakes dust and grit down from the vault through the lamp's light, sends the rats running for the cracks in the walls, and sometimes startles the bats out of the rafters. A bullet that goes through someone carries on into the stone behind them and leaves a cracked, scorched bullet hole (with some of their blood); the hellfire shotgun peppers the stone with a dozen smaller ones too. A bullet turned by a Ward whines off into the room: it chips the stone where it lands, or now and then rings off the hanging cage and sets it swinging. Every so often lightning flickers through the windows, lighting the room cold and blue, and the thunder follows (a near strike makes the nervous jump).

**Candles and wounds:** a hit snuffs one of the candles in front of you (a Hellfire hit two) with a thread of smoke, and a Blood Vial lights one again. The candles light the table, so it dims as the round goes on. You can see it on the characters too: every hit leaves a bullet hole in the chest, never in the face (chipped bone on the Skeleton, punched steel on the Dark Knight), and a hellfire hit scatters pellet holes round it; the holes stay until the round ends. Healing wraps a bandage round an arm, and the more candles they've lost, the more they slump, droop their head and breathe hard.

**Item magic:** each item has its own effect. The Seer's Eye opens over the revolver, looks about and stares down into the cylinder. Runes rise round the table and spiral into the gun for a Hex, which then glows violet. A ghostly hand reaches across to snatch the stolen item for the Thief's Hand. The Hourglass turns over, runs its sand and swings round to show the new turn order. A Grave Hook comes down, hooks the round and yanks it out. A Hellfire Round sets the revolver alight and it turns into a sawn-off double-barrelled shotgun, burning with runes and shedding embers, until the shot is fired; then it burns back down into the revolver. The Ward and Shackles have their own looks too.

**Weather:** the weather outside the windows changes every round (the same for everyone in the room): a storm with rain and lightning, a thick fog that creeps in over the floor, a blood moon hanging red in one window, or snow that drifts in through the bars. Moonlight falls through the windows in soft shafts and lays the bars' shadows on the floor, flaring bright with each lightning flash. Water stands in puddles on the floor: on computers at High graphics they mirror the room (flames, candles and lightning), otherwise they shine wet.

**Smoke, breath and drying blood:** gunsmoke builds up under the lamp with every shot and clears between rounds. Everyone alive breathes little clouds into the cold air, faster when they're scared and thicker in the snow (not the Skeleton, who has nothing to breathe with). Blood dries as the round goes on, from wet red to a dull, deep red-brown.

**Scars:** the bullet holes, the blood on the walls and the spent shells stay until the round ends. At each reload the shells of the rounds already fired tumble out onto the table: brass for live rounds, dull nickel for blanks.

**Faces and cloth:** the characters blink and glance about; their eyes widen and their brows knit as the danger grows; their mouths open when they gasp, cry out, laugh or mutter a prayer. Capes, hoods, hats, hair, plumes and tails sway as they move, jump at the bang of a shot, and fly about in a ghost's gust.

**First person:** at the table you start out seeing through your own character's eyes, on computers and phones alike: across the table at the others, with your candles in front of you and your neighbours' hands at the edges. The view turns to the action: to whoever you aim at, to whoever aims at you, and on a phone held upright (where less of the table fits) to whoever's turn it is. Name tags close to you are drawn smaller, and the one you're aiming at fades. The start of a round, your death, your ghost, the gun to your own head and the replay of the final shot keep their own camera shots.

**Looking round:** drag the screen (or move the mouse with the pointer locked) to look round from your seat, far enough to see the players beside you; the view drifts back after a few seconds. Your character turns their head with you, and the others see it.

**Zoom:** zoom in and out with the **+** and **−** buttons at the left (or **Z** and **X**), the mouse wheel, or a two-finger pinch. From your seat, zoomed all the way in is first person, through your own eyes. Zooming out lifts the camera up over your own head, so you see your hands and the table below, and then back to a high view behind you over the whole table. The buttons move a step at a time; the wheel and pinch slide smoothly in between. **+** greys out once you're seeing through your own eyes, and **−** once you're all the way out. Your zoom is kept from round to round. As a ghost or while watching, the same controls move the camera in over the table or back out.

**On a phone:** the list of players at the top left folds down to a slim column of faces and candles, so it doesn't cover the table. Tap it to see names and items; it folds back after a few seconds. On a phone held sideways, the zoom and emote buttons sit in the bottom corners.

**Emotes:** taunt 😈, pray 🙏, laugh 😂 or shrug 🤷 with **7**, **8**, **9** and **0**, or tap the buttons on the right. Your character acts it out with a voice to match, and its sign floats up over their head. Living players can emote during the round and on the results; bots gloat over a hit, laugh off a blank at their own head and sometimes pray on their last candle.

**Your heartbeat on screen:** when the gun points at you, or you're down to your last candle, the edges of the screen darken and pulse with your heartbeat.

**Shadows:** on computers at High graphics, the candles on the table throw everyone's shadows, huge and flickering, up the walls of the crypt. (They come from the table's candles rather than the wall torches: the torches are too far from the table to throw a shadow you'd see.)

**Picture:** on computers (with the Graphics setting on High) the table gets a glow on the flames, the muzzle flash, the runes and the glowing eyes, a dark vignette, a little film grain, a split-colour fringe on each gunshot, heat shimmer over the torches, and a focus blur that softens the background while you aim and during the replay. The lamp's light hangs in the air as a hazy cone with dust turning in it, the flames are living, licking flames, and the stone, wood and steel are bumpy and scratched where the light catches them; fresh blood shines wet. Things standing on the floor have soft contact shadows. Phones get the same room with lighter effects.

**Ghosts:** the slain rise as pale, glowing ghosts that drift slowly round the table (they fade when they float close to your camera). If you're dead, your view drifts high round the table with your ghost. A ghost's chat is a whisper: it shows in italics with a 👻 in the chat and over the ghost, with a hushed whisper sound. Once a round, each ghost can make every flame in the crypt gutter in a cold gust (**H**, or tap **Make the torches gutter**). It changes nothing in the game; slain bots sometimes do it too.

Every sound is made in code: the gunshot, the dry click of a blank, the cylinder spinning, rounds being chambered, shells tumbling on the table, bullets chipping stone, a body hitting the floor, blood dripping, a bell when someone dies, thunder, bats and rats, and the characters' voices. Under it all the crypt has its own sounds: wind moaning through the vault, rain outside (in a storm), a low drone, torches crackling, water dripping somewhere and chains creaking. Your heartbeat sits under that too, faster as the cylinder empties and pounding when a gun points at you. At the table every sound rings on in the stone room's long, dark echo, and comes from where it happens: the torches crackle from the walls, the voices from each character's seat, the chandelier's chain creaks overhead (best with headphones).

The turn-and-load loop follows Buckshot Roulette's rules as described in these guides: [casino.org](https://www.casino.org/blog/how-to-play-buckshot-roulette-rules-items-strategy/), [Wikipedia](https://en.wikipedia.org/wiki/Buckshot_Roulette), [Dot Esports](https://dotesports.com/indies/news/all-items-in-buckshot-roulette-listed), [Destructoid](https://www.destructoid.com/all-items-and-uses-in-buckshot-roulette/). Black Roulette swaps the shotgun for a six-chamber revolver, the health charges for candles and the items for its own, and seats up to 6 players instead of 2. The dark gothic look (crypt, characters, items, HUD) is original to this game.

### Chat

Everyone in the room can chat: in the lobby, during rounds and on the results screens. Press **Enter** (or tap 💬) to type, **Enter** to send and **Esc** to close. New messages pop up at the bottom left for a few seconds, and the 💬 button counts the ones you haven't seen. At the Black Roulette table, other players' messages also appear as speech bubbles over their characters (as whispers over their ghost once they're slain). In the hide-and-seek modes there are no bubbles, so chatting never gives away a hiding spot.

Players who join late see the last 40 messages. Messages are plain text, up to 120 characters. Each player can send 5 in a row, then about one every 1.5 seconds, so nobody can flood the room.

### Controls

On a computer, every button shows its keyboard shortcut.

| Action | Keyboard / mouse | Touch |
|---|---|---|
| Move | WASD / arrows | Left joystick |
| Look | Click to lock the mouse, then move it (or drag) | Drag the screen |
| Jump | Space | ⤒ button |
| Poses | 1–9, 0, -, = | Pose bar |
| Stick to a wall or ceiling (Color Blind) | C to aim, C or click to stick, Esc to cancel | 📌 button, then ✔ (or tap the spot) |
| Paint | E | 🎨 button |
| Turn around | Z / X | ⟲ ⟳ in the paint panel |
| Splat (seeker) | Click | Tap the spot, or 💥 for the crosshair |
| Sniff (seeker) | Q | 👃 button |
| Taunt (hider) | T | ♪ button |
| Become a thing (Prop Blind) | Aim at it, then E or click | Tap the thing, or aim the dot and tap 🎭 |
| Lock in place (Prop Blind) | R | 🔒 button |
| Decoy (Prop Blind) | G | 👥 button |
| Burst into copies (Prop Blind) | V | ✨ button |
| Use an item (Black Roulette) | 1–6 | Tap it in your tray |
| Grab an item in the draft (Black Roulette) | 1–8 | Tap its card |
| Shoot someone (Black Roulette) | Click their 🔫 button | Tap their 🔫 button |
| Shoot yourself (Black Roulette) | S | Tap **Shoot yourself** |
| Cancel picking a target (Black Roulette) | Esc | Tap **Cancel** |
| Make the torches gutter, as a ghost (Black Roulette) | H | Tap **Make the torches gutter** |
| Emote: taunt / pray / laugh / shrug (Black Roulette) | 7 / 8 / 9 / 0 | Tap 😈 🙏 😂 🤷 |
| Look round from your seat (Black Roulette) | Drag (or move the locked mouse) | Drag the screen |
| Zoom in / out (Black Roulette; all the way in is first person) | Z / X, or the mouse wheel | + / − buttons, or pinch |
| Zoom in or out at the table (Black Roulette) | Mouse wheel | Pinch |
| Chat | Enter, type, Enter to send (Esc closes) | 💬 button |
| Scores | Hold Tab | Menu |

Slow device? The game lowers its resolution automatically when frames get slow (and only sharpens it again after a stretch of smooth frames, so it doesn't keep flickering between the two), and switches to low graphics if that isn't enough. You can also set **Graphics** to low in the menu (☰).

On computers the game uses physically based materials (a soft sheen on tiles and polished floors), soft shadows, gentle tone mapping and a gradient sky. Phones keep the lighter shading. Characters always use the same shading as the world, so a well-painted hider still blends in.

The seeker's camera keeps 0.3 m away from walls and props, so you can't see through them, and turning on the spot never pushes you around. The third-person camera stays clear of walls and rises over low furniture instead of ending up inside it.

## Project layout

```
server.js            rooms, round flow, scoring, chat, join links, QR codes and players' face photos (Express + Socket.IO)
splat-game.js        Black Roulette rules: seats, rounds in the revolver, the item draft, turns, items, haunting, emotes, bots
public/index.html    page layout: home, lobby, HUD, paint panel, overlays
public/style.css     styling (desktop + phone)
public/js/main.js    game loop, networking, movement, camera, splatting
public/js/world.js   building toolkit: lighting, materials, colliders, stairs, walls, map switching
public/js/maps.js    the four Color Blind maps
public/js/propmaps.js the three Prop Blind maps (house, office, diner)
public/js/things.js  the everyday things players can turn into (Prop Blind)
public/js/splatmap.js the Black Roulette crypt: its lighting (the swinging chandelier and its light cone, the table candles' shadows), flames, mist, gunsmoke, the weather and the moonlight through the windows, puddles, bats, rats, the hanging cage and the table
public/js/charmodels.js the eight Black Roulette characters' bodies, built in code: heads, faces, hands, limbs, clothes and their skin, cloth and bone surfaces
public/js/characters.js how the Black Roulette characters move: their arms holding the revolver, faces, nerves, blood, bullet holes and bandages, reactions, emotes and ways of dying (and losing their head), and their ghosts
public/js/splatview.js the Black Roulette table: seats, the revolver and rounds, the item draft, the life candles, item effects, gunshots, blood (and its drying) and deaths, breath, bullet holes and shells, ghosts, slow motion and the replay (with its bullet cam), the round's opening and close, looking round, camera, HUD and controls
public/js/facecam.js the "Wear your own face" camera: the live preview, the face guide, moving and zooming the picture, upload, and the small photo it sends
public/js/post.js    the picture's finish at the Black Roulette table: glow, vignette, grain, gunshot fringe, heat shimmer and focus blur
public/js/chat.js    room chat: the 💬 button, the message log and the typing box
public/js/props.js   furniture and decorations, including framed procedural paintings
public/js/avatar.js  the paintable figure, its poses (standing and stuck flat), disguises and collision size
public/js/painter.js paint mode: tools, colour picker, undo
public/js/input.js   keyboard, mouse, joystick and touch look
public/js/fx.js      splats, drips, bursts, taunt notes
public/js/audio.js   synthesized sound effects, voices, the crypt's ambience, its echo and sounds placed in 3D
```

No image or audio files are needed: every texture and sound is generated in code.
