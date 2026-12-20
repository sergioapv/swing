# Swing! — Wii-style motion games, phone as the controller

Three games on the TV, controlled by swinging your phone:

- **Sword · Speed Slice**: fruit drops onto a stump with an arrow. Slash in the arrow's direction. Leave bombs alone. 60 seconds, combos stack.
- **Tennis · First to 7**: you move automatically, you only swing. Hitting early or late changes the angle, and swing speed sets the power. A soft swing plays a lob.
- **Whip · Bottle Crack**: aim the circle, flick your wrist to crack. Bottles = 10, sliding cans = 20, flying clay plates = 30.

No server, no build step. It's three static files plus CDN libraries: PeerJS (direct phone↔TV link), mqtt.js (relay fallback) and qrcodejs (pairing QR).

## Files

| File | What it is |
|---|---|
| `index.html` + `tv.js` | The TV screen: lobby with QR + code, menu, the three games |
| `pad.html` + `pad.js` | The phone controller: reads the gyroscope and streams it ~60×/s |

## Deploy (needs HTTPS)

Phones only expose motion sensors on `https://` pages, so host it somewhere with HTTPS. The easiest is GitHub Pages:

1. Create a repo, push these files to `main`.
2. Repo → Settings → Pages → Source: *Deploy from a branch*, branch `main`, folder `/`.
3. Open `https://<you>.github.io/<repo>/` on the TV.

Netlify Drop or Cloudflare Pages work too: just drag the folder in.

For local dev, `python3 -m http.server` works for the TV side, but the phone needs HTTPS. Use a tunnel like `cloudflared tunnel --url http://localhost:8000` or `ngrok http 8000`.

## Playing

1. On the TV (laptop on HDMI, a Chrome tab cast to the TV, or a smart TV browser), open the site.
2. Scan the QR with your phone (or open `/pad.html` and type the 4-letter code), then tap **Connect controller**. iPhone will ask for motion access: allow it.
3. Hold the phone like a Wii Remote: screen up, top edge pointing at the TV.
4. Point at a game and press **A**. **B** goes back. If the cursor drifts, point at the middle of the TV and tap **Recenter**.
5. Click the TV page once to turn on sound (browsers block audio until you interact with the page).

No phone handy? Hit **Try with the mouse** on the TV: moving the mouse fast counts as a swing.

## How it works

- `pad.js` turns `deviceorientation` (alpha/beta/gamma) into where the phone's top edge points (yaw, pitch) plus roll, and reads `devicemotion.rotationRate` for swing speed in °/s.
- The TV maps yaw/pitch to a screen cursor (26° from the centre to the screen edge) and detects a swing when angular speed goes over 330°/s. The cursor's path during the swing gives its direction, which the sword uses.
- The phone tries two links at once and uses the best one:
  - **Direct (WebRTC via PeerJS):** pairing goes through PeerJS's free public broker, then data flows phone→TV directly. This is the lowest latency, and on the same Wi-Fi it stays on your LAN.
  - **Relay (MQTT over WSS):** if the direct link doesn't open within ~2 s, data goes through two free public brokers (HiveMQ and EMQX) at ~30 updates/s instead. The phone publishes on every broker it reaches and the TV listens on both, so it works even if each device can only reach one of them. It's slightly laggier but works on networks that block peer-to-peer. If the direct link opens later, the phone switches to it.
  - The phone's status line says `(via relay)` when it's on the fallback.

Tuning knobs are near the top of `tv.js`: `SW_ON` / `SW_OFF` (swing thresholds) and `PXDEG` (pointer sensitivity).

## Troubleshooting

Both the phone and the TV lobby show a status line (`Direct: … · Relay: …`) that tells you which link is working or why it isn't.

- **After an update, still seeing old behaviour**: GitHub Pages lets browsers cache pages for up to 10 minutes. Reload both pages. The phone page shows its version next to the title.

- **"No motion data"**: the page isn't on HTTPS, or iOS permission was denied. In Safari, go to aA → Website Settings → Motion & Orientation → Allow, then reload.
- **Can't connect**: the relay fallback should cover most cases. If even that fails, the network may block WebSockets to outside hosts (strict corporate Wi-Fi). Try a phone hotspot.
- **Shows "(via relay)" at home**: your router probably isolates Wi-Fi devices from each other (often called AP/client isolation, or a guest network). Turning that off gives you the lower-latency direct link.
- **Cursor slowly drifts sideways**: without a compass, yaw drifts over time. Tap Recenter.
- **Vibration on hits** works on Android only. iOS Safari doesn't allow web vibration.
