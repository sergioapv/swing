# Swing! — Wii-style 3D motion games, phone as the controller

Sixteen 3D games on the TV (Three.js), for 1 to 4 phones. In each one the phone *is* the object (saber, bow sight, club, paddle, rod, drumstick, fist), copied 1:1 from its orientation. Every game opens with a **how to hold your phone** screen: a side-view diagram, how to play, and the same hint on the phone. Pressing A calibrates to the pose you're holding.

| Game | Hold the phone like… | Play |
|---|---|---|
| **Beat Slash** | a sword handle, screen up, top edge at the TV | Slash blocks to the music in their arrow's direction; dodge bombs. 3 synth tracks + your own audio file. **Co-op** with a second phone: player 1 cuts red, player 2 blue |
| **Saber Versus** | a sword handle | **2 players, split screen.** Swing through the other fighter to score; blades that meet clash. 5 hits a round, best of 3 |
| **Online Versus** | a sword handle | Saber Versus against a friend on **another TV, anywhere**. One TV picks Host and shows a code (or a `#vs=CODE` link); the other picks Join. Each TV streams its fighter's pose and judges its own blade; the host keeps the score |
| **Football** | a remote, thumb on the stick | 5-a-side with boards. Stick = run, A = pass / tackle, flick = shoot (harder flick = harder shot, stick up/down picks the corner). Three rivals, or **1 v 1** with a second phone |
| **Goalkeeper** | a remote | Gloves go where you point; A as the ball arrives = catch. Endless waves, five goals and you're out. With a second phone: **penalty shootout** |
| **Wizard Duel** | a wand | Hold A, draw a shape, let go: caret = Fire, V = Ice, Z = Lightning, circle = Shield, line up = Heal. Fire > Ice > Lightning > Fire. Five wizards solo, or **1 v 1** with a second phone |
| **Sky Pilot** | sideways in both hands, like a yoke | Turn = bank, lean the top away = dive, towards you = climb. Three flights: First Landing, Island Tour, Storm Landing |
| **Conductor** | a baton | Each downward beat is one beat of music; the orchestra follows your tempo, size = loudness, point + A to cue a section. Ode to Joy, Mountain King, Can-Can (all public domain) |
| **Saber Duel** | a sword handle | The enemy winds up (a red ghost arc shows the strike); put your blade across it to block, then slash their body while they're staggered. 3 rounds |
| **Archery** | a remote, pointing at the TV (it's your sight) | Hold A to draw, let go to shoot. Arrow drop and wind, an arrow cam with slow motion, 8+ streaks for x2/x3. 15 / 25 / 35 m (the last one moves), balloons, then a 25 s Rapid Fire round of pop-up targets |
| **Golf** | a club grip with both hands, top edge at the floor, screen facing the TV | Hold still to address (click), swing back to one side and through: the strike happens as the club passes the address point. Swing speed = distance, face twist = curve. 3 holes, stick to aim/change club |
| **Ping Pong** | a paddle | Wii-style: your player runs to the ball, you just swing. On time = straight, early = pulled left, late = pushed right, brush up = topspin, chop down = slice. First to 11 |
| **Fishing** | a rod handle, top edge forward and up | Tip up and flick forward to cast; flick up (or press A) on the bite; hold A to reel, or circle the stick to reel faster; keep the tension green |
| **Air Drums** | a drumstick, screen up | Point at a drum (it lights up) and strike down; A = kick. Rhythm challenge or free jam |
| **Boxing** | your fist, screen up, top edge forward | Jab / hook / uppercut (the phone tells them apart). Read the guard; tilt to lean away from punches, hold A to block. 3 rounds |
| **Whip** | a whip handle | Aim the circle (calmer than the menu pointer), flick sharply to crack bottles, cans and clay plates |
| **Darts** | a dart / remote | 1 to 4 people taking turns, 301 or High Score. Point to aim, flick (or A) to throw while the breathing circle is small. With fewer phones than people, pass Player 1's phone around |
| **Dice Dash** | a remote | 1 to 4 phones at once. Race along the track to the target number. Flick strength steers the roll: gentle = low, hard = high. Kids mode: reach or pass it. Classic: land exactly, or bounce back. Robots fill in when alone |
| **Sniper** | a remote | 1 to 4 phones at once, each with its own magnifying scope. Hold A to zoom, let go to fire a paint pellet, B lowers the scope. Robot Hunt (90 s, far robots score more) or Find the Spy (spot the pictured person in a crowd, 8 rounds) |

There's no server of your own: it's static files plus CDN libraries (Three.js, PeerJS, mqtt.js, qrcodejs).

## Files

| File | What it is |
|---|---|
| `index.html` | TV page: lobby with QR + code, WebGL canvas, HUD canvas |
| `js/core.js` | Renderer, HUD helpers, audio, phone/mouse input, networking, swing detection, main loop |
| `js/music.js` | Synth engine, the three tracks, block-map generator, beat detection for your own audio |
| `js/slash.js` `versus.js` `duel.js` `archery.js` `golf.js` `pingpong.js` `fishing.js` `drums.js` `boxing.js` `whip.js` `darts.js` `dice.js` `sniper.js` | The games |
| `js/saber.js` | Shared saber model, blade-vs-blade distance, saber hum |
| `js/menu.js` · `js/main.js` | Menu and entry point |
| `pad.html` + `pad.js` | The phone controller: orientation stream, A/B, thumbstick (move/reel), Recenter, and on-phone detection of drum strikes and punches |

## Deploy (needs HTTPS)

Phones only expose motion sensors on `https://` pages. This repo is set up for GitHub Pages (Settings → Pages → Deploy from branch `main`, `/ (root)`), and it's live at `https://sergioapv.github.io/swing/`. Netlify Drop or Cloudflare Pages work too.

For local dev, `python3 -m http.server` works for the TV side, but the phone needs HTTPS. Use a tunnel like `cloudflared tunnel --url http://localhost:8000`.

## Opening it on a TV without typing

- **Google Cast TVs** ("Play on a TV" button, Chrome on Android or a computer): register a *Custom Receiver* at https://cast.google.com/publish with the address `https://<your site>/swing/cast.html`, then put its ID in `CAST_ID` in `js/cast.js`. Until then the button stays hidden. To try an ID on one device first, open the page once with `?castid=YOURID` (an unpublished ID only works on TVs added as test devices in that console).
- **Samsung TVs from 2016**: `pip install samsungtvws`, then `python3 tools/open-on-tv.py` on a computer on the same Wi-Fi.

## Playing

1. Open the site on the TV (laptop on HDMI, a Chrome tab cast to the TV, or a smart TV browser). A GPU makes a big difference for the 3D games.
2. Scan the QR code with your phone and tap **Connect controller**. iPhone will ask for motion access: allow it.
3. Hold the phone like a Wii Remote or sword handle: screen up, top edge pointing at the TV.
4. Point and press **A**. **B** goes back (or pauses a song). If the aim drifts, point at the middle of the TV and tap **Recenter**.
5. **Click the TV page (or press a key on it) once to turn on sound.** Browsers block sound until the page itself gets a click or keypress, and phone buttons don't count. The games run without sound until then (a yellow banner reminds you), and the music joins in sync as soon as you click.

No phone? **Try with the mouse**: moving the mouse fast counts as a swing.

## Multiplayer (no backend)

Up to 4 phones can join one TV: scan the same QR (it's on the main menu, top left) or type the code. Each phone gets a colour and a "Player N" badge. Every phone talks to the TV over its own direct WebRTC link (or the public MQTT relay, where each message carries the phone's id), so there's still no server of our own. Player 1 drives the menus.

**Online** works the same way between two TVs: the guest TV connects to the host TV's room code over the direct WebRTC link or the MQTT relay. Every message carries a sequence number so duplicates from the two routes are dropped.

## How it works

- `pad.js` turns every `deviceorientation` reading into a **quaternion** (no gimbal problems when pointing up or holding the phone upright) and sends it immediately with the phone's timestamp, plus `devicemotion.rotationRate` for swing speed.
- **Smoothing:** the TV estimates the clock offset and network jitter, then plays the motion back a few tens of milliseconds in the past, interpolating between readings by timestamp. The playback clock glides rather than jumps. Measured with a simulated phone: typical wobble fell from 0.41° to 0.12° on the direct link and from 0.48° to 0.22° on the relay. The menu pointer adds a One Euro filter, so it holds still when your hand does.
- **Instant events:** drum strikes and punches are detected on the phone from its raw 60 Hz sensors and sent immediately, skipping the TV's smoothing delay.
- **Adaptive quality:** if the frame rate drops, bloom turns off and the resolution drops automatically.
- The TV turns yaw/pitch/roll into a 3D orientation. In Beat Slash that orientation *is* the saber. Hits are found by sweeping the blade between frames, so fast swings can't skip past a block, and the blade tip's velocity gives the cut direction. A contact that's roughly opposite the arrow is treated as a wind-up and ignored.
- **Ping Pong**: the ball's arrival is predicted; a swing that starts in the window before it arrives is your stroke, and the start time vs the ideal moment sets the direction.
- **Whip**: aim point plus swing timing.
- The phone and TV use two links in parallel and pick the best:
  - **Direct (WebRTC via PeerJS):** lowest latency. Pairing goes through PeerJS's free public broker.
  - **Relay (MQTT over WSS):** two free public brokers (HiveMQ and EMQX), used automatically when the direct link can't open. The phone's status line says `(via relay)`.

Tuning knobs: `SW_ON` / `SW_OFF` and `PXDEG` in `js/core.js`, plus `HIT_Z`, `REACH` and track speeds in `js/slash.js` and `js/music.js`.

## Troubleshooting

- **Beat Slash stuck on "Get ready" / no music**: fixed in v6. The game no longer waits for audio. Click the TV page once to hear the music.

Both the phone and the TV lobby show a status line (`Direct: … · Relay: …`) that tells you which link is working or why it isn't.

- **After an update, still seeing old behaviour**: GitHub Pages lets browsers cache pages for up to 10 minutes. Reload both pages. The phone page shows its version next to the title.
- **"No motion data"**: the page isn't on HTTPS, or iOS permission was denied. In Safari, go to aA → Website Settings → Motion & Orientation → Allow.
- **Shows "(via relay)" at home**: your router probably isolates Wi-Fi devices (AP/client isolation, guest network). Turning that off gives you the faster direct link, which matters most for Beat Slash.
- **Aim slowly drifts sideways**: tap Recenter.
- **Choppy 3D**: use a laptop or desktop browser with hardware acceleration on. Some smart-TV browsers are slow at WebGL.
- **Vibration on hits** works on Android only.

## Look and feel

- `js/look.js`: sky with moving clouds, baked reflections, glow + grading, crowds, trees, grass, light beams, water ripples.
- `fx` in `js/core.js`: impact freeze, camera kick and slow motion. It only slows the game's own time, never the phone tracking or the music.
- Every held object (paddle, club, rod, stick, glove, whip handle) follows the phone 1:1, like the sabers. Only the archery sight and the whip's aim circle are steadied.
- Slow TVs step down automatically: first no glow, then lower resolution with no shadows, reflections, beams or grass.

## Notes on the newer games

- `js/plane.js`: the yoke is read from gravity only (tilt of the screen + turn around it), so it can't drift and works whichever way round the phone is held. The TV sends `pad: 'yoke'` with the hint and the phone shows big Power / Slow buttons.
- `js/wizard.js`: `recognize()` resamples a stroke to 40 points and compares it with templates.
- `js/conductor.js`: a beat is the bottom of a downward stroke; tempo and phase follow it, and the music holds when beats stop.
- `js/soccer.js`: stadium, goal with a live net, ball, footballers and flick detection shared by `js/football.js` and `js/keeper.js`.

## Phone only

Open the main page on a phone and tap **Play on this phone**. `js/touch.js` reuses the mouse mode: finger = pointer, swipe = swing, plus on-screen buttons per game (the `CFG` table). Tilt steers the plane, nudges the aim (archery, darts, sniper) and dodges in boxing. The picture is always sideways and is rotated in CSS when the phone is upright. Saber Versus is hidden because it needs a controller each.

## v25

- `js/registry.js` lists every game and loads it when it's opened. `phone: true` = also shown when playing on the phone alone. `hidden: true` = planned, not built yet.
- New: Coast Rally, Woodshop, Sky Crane, Bowling, Marble Maze. Rebuilt: Boxing, Ping Pong, Archery. New menu, how-to and result screens, and phone controller pages.
- 3D models are made in Blender by `tools/models/*.py` (helpers in `tools/bl.py`) and saved in `assets/models/`.
- `tools/qa.py` is the test rig (simulated phones, fast clock) and `tools/BRIEF.md` the guide for adding a game.
- Unfinished work (orchestra and band sounds, musicians, concert hall, fighters, printer models) is on the `wip` branch.

## Asset credits
Saber arena and fighters use public-domain (CC0) material: stone, metal, wood and cloth textures and the skies from [ambientCG](https://ambientcg.com), and bodies, skins, hair and clothes from the [MakeHuman community](https://static.makehumancommunity.org/assets/assetpacks.html). Conversion scripts: `tools/models/surfaces.py`, `tools/models/humans.py`.
