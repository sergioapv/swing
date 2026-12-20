# Swing! — Wii-style motion games, phone as the controller

Three games on the TV, controlled by swinging your phone:

- **Sword · Speed Slice**: fruit drops onto a stump with an arrow. Slash in the arrow's direction. Leave bombs alone. 60 seconds, combos stack.
- **Tennis · First to 7**: you move automatically, you only swing. Hitting early or late changes the angle, and swing speed sets the power. A soft swing plays a lob.
- **Whip · Bottle Crack**: aim the circle, flick your wrist to crack. Bottles = 10, sliding cans = 20, flying clay plates = 30.

No server, no build step. It's three static files plus two CDN libraries (PeerJS for the phone↔TV link, qrcodejs for the pairing QR).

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
- Pairing goes through PeerJS's free public broker. After that, data flows over a direct WebRTC data channel (on the same Wi-Fi it stays on your LAN).

Tuning knobs are near the top of `tv.js`: `SW_ON` / `SW_OFF` (swing thresholds) and `PXDEG` (pointer sensitivity).

## Troubleshooting

- **"No motion data"**: the page isn't on HTTPS, or iOS permission was denied. In Safari, go to aA → Website Settings → Motion & Orientation → Allow, then reload.
- **Can't connect**: some corporate or guest Wi-Fi networks block WebRTC. Try a home network or a phone hotspot.
- **Cursor slowly drifts sideways**: without a compass, yaw drifts over time. Tap Recenter.
- **Vibration on hits** works on Android only. iOS Safari doesn't allow web vibration.
