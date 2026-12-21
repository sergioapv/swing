# Swing! — Wii-style 3D motion games, phone as the controller

Three 3D games on the TV (Three.js), controlled by swinging your phone:

- **Beat Slash** (rhythm sword): blocks fly down a neon tunnel in time with the music. Slash each one the way its arrow points (dots can be cut any way) and don't touch the spiky bombs. The saber follows your phone's orientation in 3D. Combos raise your multiplier (x2, x4, x8), misses drain the energy bar, and an empty bar fails the song.
  - Three original synthesized tracks: *Neon Drive* (Easy, 108 BPM), *Laser Rain* (Normal, 124 BPM), *Overclock* (Hard, 140 BPM). Blocks are generated from the same beat grid as the music, so every block lands on the beat.
  - **Your own song**: on the song screen, click *Choose an audio file…* on the TV (or drop a file on it). It detects the beats and builds a level from them.
- **Tennis** (first to 7, win by 2): a 3D stadium. Your player moves automatically, so you only swing. Hitting early or late changes the angle, and swing speed sets the power. A soft swing plays a lob.
- **Whip** (desert gallery): a physically simulated rope whip. Aim the circle and flick to crack: bottles on the fence = 10, cans sliding on the wire = 20, flying clay plates = 30.

There's no server of your own: it's static files plus CDN libraries (Three.js, PeerJS, mqtt.js, qrcodejs).

## Files

| File | What it is |
|---|---|
| `index.html` | TV page: lobby with QR + code, WebGL canvas, HUD canvas |
| `js/core.js` | Renderer, HUD helpers, audio, phone/mouse input, networking, swing detection, main loop |
| `js/music.js` | Synth engine, the three tracks, block-map generator, beat detection for your own audio |
| `js/slash.js` · `js/tennis.js` · `js/whip.js` | The three games |
| `js/menu.js` · `js/main.js` | Menu and entry point |
| `pad.html` + `pad.js` | The phone controller: reads the gyroscope and streams it ~60×/s |

## Deploy (needs HTTPS)

Phones only expose motion sensors on `https://` pages. This repo is set up for GitHub Pages (Settings → Pages → Deploy from branch `main`, `/ (root)`), and it's live at `https://sergioapv.github.io/swing/`. Netlify Drop or Cloudflare Pages work too.

For local dev, `python3 -m http.server` works for the TV side, but the phone needs HTTPS. Use a tunnel like `cloudflared tunnel --url http://localhost:8000`.

## Playing

1. Open the site on the TV (laptop on HDMI, a Chrome tab cast to the TV, or a smart TV browser). A GPU makes a big difference for the 3D games.
2. Scan the QR code with your phone and tap **Connect controller**. iPhone will ask for motion access: allow it.
3. Hold the phone like a Wii Remote or sword handle: screen up, top edge pointing at the TV.
4. Point and press **A**. **B** goes back (or pauses a song). If the aim drifts, point at the middle of the TV and tap **Recenter**.
5. Click the TV page once to turn on sound.

No phone? **Try with the mouse**: moving the mouse fast counts as a swing.

## How it works

- `pad.js` turns `deviceorientation` into where the phone's top edge points (yaw, pitch) plus roll, and reads `devicemotion.rotationRate` for swing speed.
- The TV turns yaw/pitch/roll into a 3D orientation. In Beat Slash that orientation *is* the saber. Hits are found by sweeping the blade between frames, so fast swings can't skip past a block, and the blade tip's velocity gives the cut direction. A contact that's roughly opposite the arrow is treated as a wind-up and ignored.
- Tennis and Whip use swing timing and the aim point.
- The phone and TV use two links in parallel and pick the best:
  - **Direct (WebRTC via PeerJS):** lowest latency. Pairing goes through PeerJS's free public broker.
  - **Relay (MQTT over WSS):** two free public brokers (HiveMQ and EMQX), used automatically when the direct link can't open. The phone's status line says `(via relay)`.

Tuning knobs: `SW_ON` / `SW_OFF` and `PXDEG` in `js/core.js`, plus `HIT_Z`, `REACH` and track speeds in `js/slash.js` and `js/music.js`.

## Troubleshooting

Both the phone and the TV lobby show a status line (`Direct: … · Relay: …`) that tells you which link is working or why it isn't.

- **After an update, still seeing old behaviour**: GitHub Pages lets browsers cache pages for up to 10 minutes. Reload both pages. The phone page shows its version next to the title.
- **"No motion data"**: the page isn't on HTTPS, or iOS permission was denied. In Safari, go to aA → Website Settings → Motion & Orientation → Allow.
- **Shows "(via relay)" at home**: your router probably isolates Wi-Fi devices (AP/client isolation, guest network). Turning that off gives you the faster direct link, which matters most for Beat Slash.
- **Aim slowly drifts sideways**: tap Recenter.
- **Choppy 3D**: use a laptop or desktop browser with hardware acceleration on. Some smart-TV browsers are slow at WebGL.
- **Vibration on hits** works on Android only.
