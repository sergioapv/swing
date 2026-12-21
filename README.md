# Swing! — Wii-style 3D motion games, phone as the controller

Four 3D games on the TV (Three.js), controlled by swinging your phone:

- **Beat Slash** (rhythm sword): blocks fly down a neon tunnel in time with the music. The saber copies your phone's orientation 1:1, and your hand drifts toward where you point (like an arm in VR), so blocks off to the side or up high are easy to reach. A glowing frame marks the hit zone. Slash each one the way its arrow points (dots can be cut any way) and don't touch the spiky bombs. The saber follows your phone's orientation in 3D. Combos raise your multiplier (x2, x4, x8), misses drain the energy bar, and an empty bar fails the song.
  - Three original synthesized tracks: *Neon Drive* (Easy, 108 BPM), *Laser Rain* (Normal, 124 BPM), *Overclock* (Hard, 140 BPM). Blocks are generated from the same beat grid as the music, so every block lands on the beat.
  - **Your own song**: on the song screen, click *Choose an audio file…* on the TV (or drop a file on it). It detects the beats and builds a level from them.
- **Tennis** (first to 7, win by 2): a 3D stadium with real-time shadows. **Your racket arm follows your phone**, and where the racket points when you hit aims the shot. Swing upward (or softly) for a lob. You **move your player with the thumbstick** on the phone (arrow keys/WASD in mouse mode). A yellow ring marks where the ball will bounce, and a white ring shows your reach.
- **Ping Pong** (first to 11, win by 2): **the phone is your paddle**. Hold it like one (grip the bottom, screen facing the TV); that ready pose is captured at GO and whenever you tap Recenter. The paddle then copies every rotation of the phone 1:1 (forehand, backhand, open or closed face) and swings in an arc around your elbow, so a forearm swing moves it like a real stroke. Your feet move automatically (sideways and crouching) to line the ball up with your paddle, like Wii Sports Resort. Contact is real reflection physics plus the paddle's actual speed. A light aim assist (`ASSIST` in `js/pingpong.js`, 0–1) pulls near-misses onto the table and lifts shots that would just clip the net.
- **Whip** (desert gallery): a physically simulated rope whip. Aim the circle and flick to crack: bottles on the fence = 10, cans sliding on the wire = 20, flying clay plates = 30.

There's no server of your own: it's static files plus CDN libraries (Three.js, PeerJS, mqtt.js, qrcodejs).

## Files

| File | What it is |
|---|---|
| `index.html` | TV page: lobby with QR + code, WebGL canvas, HUD canvas |
| `js/core.js` | Renderer, HUD helpers, audio, phone/mouse input, networking, swing detection, main loop |
| `js/music.js` | Synth engine, the three tracks, block-map generator, beat detection for your own audio |
| `js/slash.js` · `js/tennis.js` · `js/pingpong.js` · `js/whip.js` | The four games |
| `js/menu.js` · `js/main.js` | Menu and entry point |
| `pad.html` + `pad.js` | The phone controller: gyroscope, A/B buttons, a thumbstick for moving, Recenter |

## Deploy (needs HTTPS)

Phones only expose motion sensors on `https://` pages. This repo is set up for GitHub Pages (Settings → Pages → Deploy from branch `main`, `/ (root)`), and it's live at `https://sergioapv.github.io/swing/`. Netlify Drop or Cloudflare Pages work too.

For local dev, `python3 -m http.server` works for the TV side, but the phone needs HTTPS. Use a tunnel like `cloudflared tunnel --url http://localhost:8000`.

## Playing

1. Open the site on the TV (laptop on HDMI, a Chrome tab cast to the TV, or a smart TV browser). A GPU makes a big difference for the 3D games.
2. Scan the QR code with your phone and tap **Connect controller**. iPhone will ask for motion access: allow it.
3. Hold the phone like a Wii Remote or sword handle: screen up, top edge pointing at the TV.
4. Point and press **A**. **B** goes back (or pauses a song). If the aim drifts, point at the middle of the TV and tap **Recenter**.
5. **Click the TV page (or press a key on it) once to turn on sound.** Browsers block sound until the page itself gets a click or keypress, and phone buttons don't count. The games run without sound until then (a yellow banner reminds you), and the music joins in sync as soon as you click.

No phone? **Try with the mouse**: moving the mouse fast counts as a swing.

## How it works

- `pad.js` turns every `deviceorientation` reading into a **quaternion** (no gimbal problems when pointing up or holding the phone upright) and sends it immediately with the phone's timestamp, plus `devicemotion.rotationRate` for swing speed.
- **Smoothing:** the TV estimates the clock offset and network jitter, then plays the motion back a few tens of milliseconds in the past, interpolating between readings by timestamp. The playback clock glides rather than jumps. Measured with a simulated phone: typical wobble fell from 0.41° to 0.12° on the direct link and from 0.48° to 0.22° on the relay. The menu pointer adds a One Euro filter, so it holds still when your hand does.
- **Adaptive quality:** if the frame rate drops, bloom turns off and the resolution drops automatically.
- The TV turns yaw/pitch/roll into a 3D orientation. In Beat Slash that orientation *is* the saber. Hits are found by sweeping the blade between frames, so fast swings can't skip past a block, and the blade tip's velocity gives the cut direction. A contact that's roughly opposite the arrow is treated as a wind-up and ignored.
- **Tennis**: the racket arm mirrors the phone, the swing spike times the hit, and the racket angle aims it.
- **Ping Pong**: the paddle pose comes from the phone, the paddle velocity from its recent motion plus swing speed, and contact is a swept test against the paddle face.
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
