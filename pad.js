// Phone controller: reads the gyroscope and streams it to the TV.
// Two transports run in parallel and the best one wins:
//   direct  - WebRTC data channel via PeerJS (lowest latency, needs the PeerJS broker + a P2P route)
//   relay   - MQTT over secure WebSockets through public brokers (works almost anywhere)
(() => {
  const PREFIX = 'swing-tv-v1-';
  const RELAYS = window.MQTT_URLS || ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
  const RELAY_TOPIC = 'swing-tv-v1/';
  const $ = id => document.getElementById(id);
  const status = (msg, cls = '') => { $('status').textContent = msg; $('status').className = cls; };

  const codeIn = $('code');
  const fromHash = (location.hash || '').replace('#', '').toUpperCase();
  if (fromHash) codeIn.value = fromHash;
  if (/^[A-Z]{4}$/.test(fromHash)) { document.body.classList.add('known'); $('go').textContent = 'Join the game'; $('lead').textContent = 'Your phone becomes the controller. Hold on to it tight!'; }
  $('other').addEventListener('click', () => { document.body.classList.remove('known'); codeIn.value = ''; codeIn.focus(); });
  codeIn.addEventListener('keydown', e => { if (e.key === 'Enter') $('go').click(); });

  let peer = null, conn = null, timer = null, wake = null, waitTimer = null, directTimer = null;
  let code = '', via = '', sensorsOn = false, fastCh = null, joined = false, lastRx = 0, pings = false, scene = 'menu', wide = false, tries = 0;
  let mqs = [];                       // one client per relay broker
  let yaw = 0, pitch = 0, roll = 0, speed = 0, acc = 0, gotOri = false;
  const btn = { a: 0, b: 0, c: 0, v: 0 };
  // a stable id per phone tab, so the TV can tell players apart (and a reload keeps your player slot)
  let myId = ''; try { myId = sessionStorage.getItem('swing-id') || ''; } catch (_) {}
  if (!myId) { myId = Math.random().toString(36).slice(2, 10); try { sessionStorage.setItem('swing-id', myId); } catch (_) {} }
  const stick = { x: 0, y: 0 };
  const D = Math.PI / 180;

  // ---------- diagnostics ----------
  const dg = { direct: '–', relay: '–' };
  function diag(k, v) {
    dg[k] = v;
    const t = 'Direct: ' + dg.direct + ' · Relay: ' + dg.relay;
    $('diag').textContent = t; $('diag2').textContent = t;
  }

  const vib = ms => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (_) {} };

  // ---------- sensors ----------
  // W3C: R = Rz(alpha) * Rx(beta) * Ry(gamma). We want where the phone's top edge points.
  // Full orientation as a quaternion (W3C: R = Rz(alpha)·Rx(beta)·Ry(gamma), world frame x east, y north, z up).
  // A quaternion has no gimbal problems, so pointing straight up or holding the phone upright stays smooth.
  let quat = [0, 0, 0, 1];
  function onOri(e) {
    if (e.alpha == null && e.beta == null) return;
    if (!gotOri) { gotOri = true; if (via) showStatus(); }
    const x = (e.beta || 0) * D / 2, y = (e.gamma || 0) * D / 2, z = (e.alpha || 0) * D / 2;
    const cX = Math.cos(x), cY = Math.cos(y), cZ = Math.cos(z), sX = Math.sin(x), sY = Math.sin(y), sZ = Math.sin(z);
    quat = [sX * cY * cZ - cX * sY * sZ, cX * sY * cZ + sX * cY * sZ, cX * cY * sZ + sX * sY * cZ, cX * cY * cZ - sX * sY * sZ];
    sample();   // send every sensor reading as it happens
  }
  // Instant events detected here from raw sensor data, so they skip the TV's smoothing delay:
  //   'hit'   a drumstick strike: the top edge whips DOWN (in the real world, whatever way you grip it), then stops
  //   'punch' a sharp linear acceleration peak, with the acceleration turned into world axes (up / horizontal)
  let strikeV = 0, lastHit = 0, punchPeak = null, lastPunch = 0;
  // rotate a device-frame vector into the world frame (x east, y north, z up) with the current orientation
  function toWorld(v) {
    const [qx, qy, qz, qw] = quat, [x, y, z] = v;
    const ix = qw * x + qy * z - qz * y, iy = qw * y + qz * x - qx * z, iz = qw * z + qx * y - qy * x, iw = -qx * x - qy * y - qz * z;
    return [ix * qw + iw * -qx + iy * -qz - iz * -qy, iy * qw + iw * -qy + iz * -qx - ix * -qz, iz * qw + iw * -qz + ix * -qy - iy * -qx];
  }
  function detectEvents(e) {
    const now = performance.now(), r = e.rotationRate || {}, a = e.acceleration || {};
    // velocity of the top edge (deg/s): angular velocity × top-edge direction, in world axes; keep the vertical part
    const wx = r.beta || 0, wy = r.gamma || 0, wz = r.alpha || 0;
    const tipV = toWorld([-wz, 0, wx])[2];               // − = tip moving down
    if (tipV < -330) strikeV = Math.max(strikeV, -tipV);
    else if (strikeV && tipV > -110) {                    // the stick stopped: that's the moment it hits the drum
      if (now - lastHit > 70) { send({ t: 'hit', v: Math.round(strikeV) }); lastHit = now; vib(12); }
      strikeV = 0;
    }
    const ax = a.x || 0, ay = a.y || 0, az = a.z || 0, m = Math.hypot(ax, ay, az);
    if (m > 13 && now - lastPunch > 260) {
      if (!punchPeak || m > punchPeak.m) punchPeak = { m, a: [ax, ay, az], aw: toWorld([ax, ay, az]), r: [r.alpha || 0, r.beta || 0, r.gamma || 0], t: now };
    }
    if (punchPeak && (m < 7 || now - punchPeak.t > 90)) {
      const rd = v => Math.round(v * 10) / 10;
      send({ t: 'punch', m: Math.round(punchPeak.m), a: punchPeak.a.map(rd), aw: punchPeak.aw.map(rd), r: punchPeak.r.map(Math.round) });
      lastPunch = now; punchPeak = null;
    }
  }
  function onMotion(e) {
    if (via && !picking) detectEvents(e);
    const r = e.rotationRate, l = e.acceleration; if (l) acc = Math.hypot(l.x || 0, l.y || 0, l.z || 0);
    if (r) speed = Math.hypot(r.alpha || 0, r.beta || 0, r.gamma || 0); // deg/s
  }
  async function askPermission() {
    if (!window.isSecureContext) throw new Error('This page must be opened over https:// for motion sensors to work.');
    const DM = window.DeviceMotionEvent, DO = window.DeviceOrientationEvent;
    if (DM && typeof DM.requestPermission === 'function') {
      const r = await DM.requestPermission();
      if (r !== 'granted') throw new Error('Motion access was denied. In Safari: aA menu → Website Settings → Motion & Orientation → Allow, then reload.');
    }
    if (DO && typeof DO.requestPermission === 'function') {
      const r = await DO.requestPermission();
      if (r !== 'granted') throw new Error('Orientation access was denied.');
    }
    if (!sensorsOn) {
      addEventListener('deviceorientation', onOri);
      addEventListener('devicemotion', onMotion);
      sensorsOn = true;
    }
  }
  async function keepAwake() {
    try { if ('wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (_) {}
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') { release(); return; } if (joined) { keepAwake(); lastRx = Math.min(lastRx, performance.now() - 2600); check(); } });      // back from the lock screen: find out quickly whether the link survived
  addEventListener('pagehide', () => { if (joined) send({ t: 'bye' }); });

  // ---------- sending ----------
  const relayUp = () => mqs.find(c => c.connected);
  function send(obj, quick) {
    obj.id = myId; if (obj.ts == null) obj.ts = Math.round(performance.now() * 10) / 10;
    const m = JSON.stringify(obj);
    try {
      if (conn && conn.open) { if (quick && fastCh && fastCh.readyState === 'open') { if (fastCh.bufferedAmount < 4000) fastCh.send(m); return; } conn.send(m); return; }
      // publish on every broker we reach; the TV may only reach some of them, and duplicates are harmless
      const up = mqs.filter(c => c.connected);
      if (!up.length) return;
      for (const c of up) c.publish(RELAY_TOPIC + code + '/up', m, { qos: 0 });
    } catch (_) {}
  }
  function onData(d) {
    let m; try { m = JSON.parse(typeof d === 'string' ? d : d.toString()); } catch (_) { return; }
    if (m.to && m.to !== myId) return;                 // the relay is shared by every phone in the room
    lastRx = performance.now(); if (lostUp) back(); if (m.t === 'ping') { pings = true; return; }
    if (m.t === 'menu') showMenu(m);
    if (m.t === 'buzz') vib(m.ms || 30); if (m.t === 'fast') openFast(); if (m.t === 'scene') setScene(m);
    if (m.t === 'you') { const y = $('you'); y.textContent = 'Player ' + m.n; $('pyou').textContent = 'P' + m.n; document.documentElement.style.setProperty('--pc', m.color); }
    if (m.t === 'ui') buildUI(m.ui); if (m.t === 'draw') draw(m.ops); if (m.t === 'snd') sound(m.o); if (m.t === 'mod' && mod && mod.onMsg) mod.onMsg(m.data);
    if (m.t === 'report') showReport(m.text); if (m.t === 'look') showLook(m.v, m.lite);
    if (m.t === 'full') status('This TV already has 4 players.', 'err');
    if (m.t === 'hint') { $('hint').textContent = m.text || ''; if (m.pad != null) { yoke = m.pad === 'yoke'; $('yoke').style.display = yoke ? 'flex' : 'none'; $('pad').style.display = joined && !yoke ? 'flex' : 'none'; hold2(); } }
  }
  // one message per sensor reading (≤ ~120/s), stamped with the phone's clock so the TV can interpolate smoothly
  let lastSend = 0, lastRelay = 0, lastBar = 0, barH = 0;
  function sample(force) {
    if (!via) return;
    const now = performance.now();
    if (!force && now - lastSend < 7) return;
    if (picking && now - lastSend < 500) return;      // choosing from the list: just enough to show the TV we're still here
    const direct = conn && conn.open;
    if (!direct && !force && now - lastRelay < 28) return;   // ~35/s over the relay
    lastSend = now; if (!direct) lastRelay = now;
    send({ t: 's', ts: Math.round(now * 10) / 10, q: quat.map(v => Math.round(v * 1e4) / 1e4), s: Math.round(speed), g: Math.round(acc * 10) / 10, b: btn.a | (btn.b << 1) | (btn.c << 2) | (btn.v << 3), j: [+stick.x.toFixed(2), +stick.y.toFixed(2)] }, !force);
    if (now - lastBar > 60) { lastBar = now; const h = Math.min(100, speed / 9) | 0; if (h !== barH) { barH = h; $('A').style.setProperty('--sp', h + '%'); } }
  }
  function startStream() {
    clearInterval(timer);
    timer = setInterval(() => sample(true), 120);   // keep-alive when the phone is lying still (no sensor events)
    setTimeout(() => { if (!gotOri) { $('net').textContent = 'No motion sensor'; $('net').className = 'bad'; $('hint').textContent = 'No motion data. This phone may have no gyroscope, or motion access is blocked in the browser’s settings.'; } }, 2500);
  }

  // ---------- pages made by games (see padUI in js/core.js) ----------
  let cv = null, cx = null, mod = null, uiN = 0, AC = null;
  function sound(o) { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); const t = AC.currentTime, d = o.d || .1, s = AC.createOscillator(), g = AC.createGain(); s.type = o.type || 'sine'; s.frequency.setValueAtTime(o.f, t); if (o.f2) s.frequency.exponentialRampToValueAtTime(o.f2, t + d); g.gain.setValueAtTime(o.vol || .4, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(g).connect(AC.destination); s.start(t); s.stop(t + d + .02); } catch (_) {} }
  addEventListener('pointerdown', () => { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); AC.resume(); } catch (_) {} });
  function sizeCv() { if (!cv) return; const r = cv.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 2), w = Math.round(r.width * k), h = Math.round(r.height * k); if (w && (cv.width !== w || cv.height !== h)) { cv.width = w; cv.height = h; if (mod && mod.resize) mod.resize(w, h); } }
  // where a touch is inside an element, also when the page is turned (see hold2): px from its top-left corner, in the element's own axes
  let turned = 0; function inside(e, el) { const r = el.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2, w = turned ? r.height : r.width, h = turned ? r.width : r.height; const [x, y] = turned === 90 ? [-dy, dx] : turned === 270 ? [dy, -dx] : [dx, dy]; return { x: x + w / 2, y: y + h / 2, w, h }; }
  function thumb(el, knob, share) {
    let id = null; const set = e => { const p = inside(e, el), R = Math.min(p.w, p.h) * share; let x = (p.x - p.w / 2) / R, y = (p.y - p.h / 2) / R; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } stick.x = x; stick.y = -y; knob.style.transform = `translate(${x * R}px,${y * R}px)`; };
    el.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; try { el.setPointerCapture(id); } catch (_) {} el.classList.add('on'); vib(6); set(e); }); el.addEventListener('pointermove', e => { if (e.pointerId === id) set(e); });
    const end = e => { if (e.pointerId !== id) return; id = null; el.classList.remove('on'); stick.x = stick.y = 0; knob.style.transform = ''; sample(true); }; el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  }
  let uiSpec = null, yoke = false;
  function buildUI(ui) {
    const el = $('pui'), n = ++uiN; if (mod && mod.stop) try { mod.stop(); } catch (_) {} mod = null; cv = cx = null; el.textContent = ''; el.style.display = ui ? 'flex' : 'none'; uiSpec = ui; for (const k of ['a', 'b', 'c', 'v']) btn[k] = 0; hold2(); stick.x = stick.y = 0; if (!ui) return; el.className = 'page ' + (ui.layout || '');
    const mk = (tag, p, txt, st) => { const e = document.createElement(tag); if (txt != null) { const s = document.createElement('span'); s.textContent = txt; e.appendChild(s); } if (st) Object.assign(e.style, st); p.appendChild(e); return e; };
    if (ui.title) mk('h2', el, ui.title);
    if (ui.screen) {
      cv = mk('canvas', el, null, { flex: (ui.screen / Math.max(.08, 1 - ui.screen)) + ' 1 0' }); if (!ui.module) cx = cv.getContext('2d'); let id = null, lastT = 0; const C = cv, at = (e, d) => { const p = inside(e, C), k = 1000 / p.w; send({ t: 'pt', d, x: Math.round(p.x * k), y: Math.round(p.y * k) }); };
      cv.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; try { C.setPointerCapture(id); } catch (_) {} at(e, 1); }); cv.addEventListener('pointermove', e => { if (e.pointerId !== id || performance.now() - lastT < 25) return; lastT = performance.now(); at(e, 2); }); const up = e => { if (e.pointerId !== id) return; id = null; at(e, 0); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    }
    const bs = (ui.buttons || []).filter(b => b.k !== 'b'); if (bs.length || ui.stick) { const row = mk('div', el, null); row.className = 'bs'; if (ui.stick) { const s = mk('div', row, null), k = mk('b', s, null, { width: '84px', margin: '-42px 0 0 -42px' }); s.className = 'stick'; thumb(s, k, .34); } for (const b of bs) { const e = mk('button', row, b.label || b.k.toUpperCase(), { flexGrow: b.size || 1 }); e.className = 'key'; e.style.setProperty('--k', b.color || '#7ef0a4'); hold(e, b.k); } }
    const ft = mk('div', el, null); ft.className = 'ft'; const bk = mk('button', ft, 'Back'); bk.className = 'soft'; hold(bk, 'b'); if (ui.recenter !== false) { const e = mk('button', ft, ui.recenter || 'Recentre'); e.className = 'soft'; e.addEventListener('pointerdown', recentre); }
    requestAnimationFrame(sizeCv); if (ui.module) import('./js/' + ui.module + '?v=' + window.SWING_V).then(m => { if (n !== uiN) return; sizeCv(); mod = m.default({ canvas: cv, send: data => send({ t: 'mod', data }), quat: () => quat, buttons: btn, ask: ui.args }) || {}; }).catch(e => { $('net').textContent = 'This game’s phone screen couldn’t load'; $('net').className = 'bad'; });
  }
  // ---- the big Start page and the result page (sent by the TV for every game) ----
  function setScene(m) {
    const el = $('scene'), was = scene; scene = m.s; if (m.s !== 'menu') { opened(); setPicking(false); } wide = m.hold === 'wide'; if (was !== scene) release(); const show = m.s === 'intro' || m.s === 'over', first = $('you').textContent.endsWith(' 1') || $('you').textContent === 'Player';
    el.style.display = show && joined ? 'flex' : 'none'; el.classList.toggle('wide', wide); el.classList.toggle('wait', !first); el.style.setProperty('--sc', m.color || '#ffd84a'); if (show) { const over = m.s === 'over'; el.querySelector('h2').textContent = over ? 'Nice!' : m.title; el.querySelector('p').textContent = over ? (first ? 'Look at the TV for your result.' : 'Player 1 chooses what’s next.') : first ? m.text.replace(new RegExp('^' + (m.title || '').replace(/[^\w ]/g, '.') + ':\\s*'), '').replace(/^./, c => c.toUpperCase()) : 'Hold your phone like on the TV. Player 1 starts the game.'; $('sA').firstChild.textContent = over ? 'Play again' : 'Start'; $('sB').style.display = first ? '' : 'none'; } hold2();
  }
  // a button that disappears under your finger never sends its "up", so everything is let go when the page changes
  function release() { for (const k of ['a', 'b', 'c', 'v']) if (btn[k]) { btn[k] = 0; send({ t: 'btn', k, d: 0 }); } document.querySelectorAll('.on').forEach(e => e.classList.remove('on')); if (stick.x || stick.y) { stick.x = stick.y = 0; document.querySelectorAll('.stick b').forEach(b => { b.style.transform = ''; }); } }
  // During play the page is fixed to the phone (turning your wrist doesn't flip it), except for games held sideways or with their own screen.
  function hold2() {
    if (picking) { turned = 0; document.body.classList.remove('fix', 'r90', 'r270'); try { screen.orientation.unlock(); } catch (_) {} return; }      // the list can be used either way up
    const sideways = yoke || wide || uiSpec && uiSpec.layout === 'wide', fix = joined && scene === 'play' && !sideways && !(uiSpec && uiSpec.screen), a = ((screen.orientation && screen.orientation.angle != null ? screen.orientation.angle : window.orientation || 0) + 360) % 360, land = innerWidth > innerHeight; turned = fix && land ? (a === 270 ? 270 : 90) : 0;
    const c = document.body.classList; c.toggle('fix', fix); c.toggle('r90', turned === 90); c.toggle('r270', turned === 270);
    try { if (document.fullscreenElement && screen.orientation && screen.orientation.lock) screen.orientation.lock(sideways ? 'landscape' : 'portrait').catch(() => {}); } catch (_) {}
  }
  addEventListener('resize', hold2); addEventListener('orientationchange', () => setTimeout(hold2, 60));
  // ---- TV report: asked from the TV, shown here as plain text, copied by hand. Sent nowhere else. ----
  let fpsOn = false, repT = 0; const pre = () => document.querySelector('#report pre');
  function showReport(t) { clearTimeout(repT); repOn = true; $('rcopy').textContent = 'Copy'; pre().textContent = String(t || '') + '\nPhone: ' + (via || '?') + ' link'; }
  // graphics: the TV saves the choice, reloads and comes back with the same code; this phone reconnects by itself
  const looks = [...document.querySelectorAll('#looks button')], LOOK = { auto: 'Auto: the TV picks what suits it.', light: 'Light: simple cartoon look, the fastest.', full: 'Full: all the effects, for a fast screen.' }; let repOn = false;
  function showLook(v, lite) { looks.forEach(b => b.classList.toggle('on', b.dataset.v === v)); $('lookmsg').textContent = LOOK[v] + (v === 'auto' ? ' Right now: ' + (lite ? 'light' : 'full') + '.' : ''); }
  looks.forEach(b => b.addEventListener('click', () => { if (b.classList.contains('on')) return; const v = b.dataset.v; showLook(v, 0); $('lookmsg').textContent = 'Changing… the TV reloads and you reconnect by yourself.'; send({ t: 'look', v }); setTimeout(() => { $('report').style.display = 'none'; if (performance.now() - lastRx > 1200) lose(); }, 2600); }));
  const openSettings = () => { $('report').style.display = 'flex'; repOn = false; $('rcopy').textContent = 'TV report'; pre().textContent = ''; looks.forEach(b => b.classList.remove('on')); $('lookmsg').textContent = 'Changing it reloads the TV. You reconnect by yourself.'; send({ t: 'look?' }); };
  $('rep').addEventListener('click', openSettings); $('prep').addEventListener('click', openSettings);
  function askReport() { pre().textContent = 'Asking the TV… (it may pause for a second)'; send({ t: 'report?' }); clearTimeout(repT); repT = setTimeout(() => { pre().textContent = 'No answer from the TV. Reload the TV page and try again.'; }, 8000); }
  $('rclose').addEventListener('click', () => { $('report').style.display = 'none'; clearTimeout(repT); });
  $('rfps').addEventListener('click', () => { fpsOn = !fpsOn; send({ t: 'fps', on: fpsOn ? 1 : 0 }); $('rfps').textContent = fpsOn ? 'Hide FPS' : 'FPS on TV'; });
  $('rcopy').addEventListener('click', async () => { const b = $('rcopy'); if (!repOn) { askReport(); return; } try { await navigator.clipboard.writeText(pre().textContent); b.textContent = 'Copied'; } catch (_) { const r = document.createRange(); r.selectNodeContents(pre()); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); let ok = false; try { ok = document.execCommand('copy'); } catch (_) {} b.textContent = ok ? 'Copied' : 'Selected: copy it'; } setTimeout(() => { b.textContent = 'Copy'; }, 2500); });
  const recentre = () => { send({ t: 'recenter' }); vib(20); };
  addEventListener('resize', () => setTimeout(sizeCv, 120));
  function draw(ops) {
    if (!cx || !cv.width) return; const k = cv.width / 1000; cx.setTransform(k, 0, 0, k, 0, 0);
    for (const o of ops) { const [t, a, b, c, d, e, f] = o; if (t === 'clear') { cx.fillStyle = a; cx.fillRect(0, 0, 1000, cv.height / k); } else if (t === 'rect') { cx.fillStyle = e; cx.beginPath(); cx.roundRect ? cx.roundRect(a, b, c, d, f || 0) : cx.rect(a, b, c, d); cx.fill(); } else if (t === 'circle') { cx.beginPath(); cx.arc(a, b, c, 0, 7); if (e) { cx.strokeStyle = d; cx.lineWidth = e; cx.stroke(); } else { cx.fillStyle = d; cx.fill(); } } else if (t === 'line') { cx.strokeStyle = e; cx.lineWidth = f || 4; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(a, b); cx.lineTo(c, d); cx.stroke(); } else if (t === 'text') { cx.fillStyle = e || '#fff'; cx.font = '700 ' + d + 'px system-ui'; cx.textAlign = f || 'center'; cx.textBaseline = 'middle'; cx.fillText(a, b, c); } else if (t === 'poly') { cx.beginPath(); for (let i = 0; i < a.length; i += 2) i ? cx.lineTo(a[i], a[i + 1]) : cx.moveTo(a[0], a[1]); if (c) { cx.strokeStyle = b; cx.lineWidth = c; cx.stroke(); } else { cx.closePath(); cx.fillStyle = b; cx.fill(); } } }
  }

  // ---------- the game list, shown while the TV is in the menu ----------
  let picking = false, list = null, listKey = '', cat = '', listAt = 0, openT = 0, pointMode = false;
  try { pointMode = localStorage.getItem('swing-point') === '1'; } catch (_) {}
  const plist = $('plist'), pchips = $('pchips'), SHORT = { 'Wheels & wings': 'Wheels' }, ORDER = ['Party', 'Wheels & wings', 'Workshop', 'Sports', 'Magic', 'Swords', 'Aim', 'Music'];
  const node = (tag, parent, txt, cls) => { const e = document.createElement(tag); if (txt != null) e.textContent = txt; if (cls) e.className = cls; parent.appendChild(e); return e; };
  function showMenu(m) {
    if (!Array.isArray(m.games)) return; list = m; opened(); const key = JSON.stringify([m.games, m.recent]);
    if (key !== listKey) { listKey = key; buildList(); }
    $('tolist').hidden = false; setPicking(!pointMode);
  }
  function setPicking(v) {
    const was = picking; picking = v && joined; $('pick').style.display = picking ? 'flex' : 'none';
    if (picking) plist.scrollTop = listAt;
    if (picking !== was) { if (picking) release(); send({ t: 'pick', on: picking ? 1 : 0 }); if (!picking) sample(true); hold2(); }
    if (scene !== 'menu') $('tolist').hidden = true;
  }
  function buildList() {
    const G = list.games, cats = ORDER.filter(c => G.some(g => g[3] === c)).concat([...new Set(G.map(g => g[3]))].filter(c => !ORDER.includes(c))); if (!cats.includes(cat)) cat = '';
    const x = pchips.scrollLeft; pchips.textContent = '';
    for (const c of ['', ...cats]) { const b = node('button', pchips, c ? SHORT[c] || c : 'All', c === cat ? 'sel' : ''); b.addEventListener('click', () => { if (cat === c) return; cat = c; listAt = 0; for (const o of pchips.children) o.classList.toggle('sel', o === b); fillList(); plist.scrollTop = 0; }); }
    pchips.scrollLeft = x; fillList();
  }
  function fillList() {
    plist.textContent = ''; const G = list.games;
    const section = (title, games, surprise) => {
      if (!games.length) return; node('h3', plist, title); const grid = node('div', plist, null, 'grid');
      const addAny = () => { const b = node('button', grid, null, 'card'); node('i', b, '?', 'q'); node('b', b, 'Surprise me'); node('small', b, 'Let fate pick'); b.addEventListener('click', () => { const R = list.recent || [], P = G.filter(g => !R.includes(g[0])), g = (P.length ? P : G)[Math.random() * (P.length || G.length) | 0]; choose(g[0], g[1]); }); }; if (surprise) addAny();
      for (const [id, name, sub, , color] of games) { const b = node('button', grid, null, 'card'), pic = node('i', b); pic.style.background = color; const im = node('img', pic); im.loading = 'lazy'; im.alt = ''; im.onerror = () => im.remove(); im.src = 'assets/cards/s/' + id + '.jpg?v=' + window.SWING_V; node('b', b, name); node('small', b, sub); b.addEventListener('click', () => choose(id, name)); }
    };
    if (cat) { section(cat, G.filter(g => g[3] === cat)); return; }
    section('Recently played', (list.recent || []).map(id => G.find(g => g[0] === id)).filter(Boolean));
    const cats = [...pchips.children].length ? ORDER.filter(c => G.some(g => g[3] === c)) : [];
    cats.forEach((c, i) => section(c, G.filter(g => g[3] === c), i === 0));
    section('More', G.filter(g => !ORDER.includes(g[3])));
  }
  function choose(id, name) {
    if (openT) return; vib(25); $('popen').style.display = 'flex'; $('pname').textContent = 'Opening ' + name + '…'; send({ t: 'open', g: id }); openT = setTimeout(opened, 10000);
  }
  function opened() { clearTimeout(openT); openT = 0; $('popen').style.display = 'none'; }
  plist.addEventListener('scroll', () => { if (picking) listAt = plist.scrollTop; }, { passive: true });
  function setPoint(v) { pointMode = v; try { localStorage.setItem('swing-point', v ? '1' : '0'); } catch (_) {} setPicking(!v); }
  $('topoint').addEventListener('click', () => setPoint(true)); $('tolist').addEventListener('click', () => { if (list) setPoint(false); });

  // ---------- link state ----------
  let lostUp = false, lostT = 0;
  function showStatus() { const n = $('net'); if (!gotOri && joined && n.className === 'bad') return; n.textContent = 'TV ' + code + (via === 'relay' ? ' · relay' : ''); n.className = via === 'relay' ? 'relay' : ''; const pn = $('pnet'); pn.textContent = n.textContent; pn.className = n.className; status('Connected', 'ok'); }
  function back() { lostUp = false; tries = 0; $('lost').style.display = 'none'; showStatus(); }
  function linked(how) {
    if (via === 'direct' || via === how) return;
    const first = !joined; via = how; if (picking) setTimeout(() => send({ t: 'pick', on: 1 }), 0); lastRx = performance.now(); clearTimeout(waitTimer); $('setup').classList.remove('busy');
    if (first) { joined = true; $('setup').style.display = 'none'; $('pad').style.display = 'flex'; startStream(); keepAwake(); }
    back(); send({ t: 'hello', ua: navigator.userAgent.slice(0, 80) }); vib(first ? [30, 60, 30] : 20);
  }
  function reevaluate() {
    if (conn && conn.open) via = 'direct'; else if (relayUp()) via = 'relay'; else via = '';
    if (!joined) return; if (via) showStatus(); else lose();
  }
  // The TV says hello every second. When it goes quiet we keep the page as it is, show "Reconnecting" and try both routes again.
  function lose() { if (!joined || lostUp) return; lostUp = true; lostT = 0; release(); $('lost').style.display = 'flex'; retry(); }
  function retry() { if (!lostUp) return; tries++; lostT = performance.now(); if (!(conn && conn.open) || performance.now() - lastRx > 5000) { via = relayUp() ? 'relay' : ''; connectDirect(); } for (const c of mqs) if (!c.connected) try { c.reconnect(); } catch (_) {} send({ t: 'hello' }); }
  function check() { if (!joined || document.hidden) return; const q = performance.now() - lastRx; if (pings && q > 3400) lose(); if (lostUp && performance.now() - lostT > Math.min(9000, 3500 + tries * 1000)) retry(); }
  setInterval(check, 500);
  function openFast() { try { const pc = conn && conn.peerConnection; if (!pc) return; const ch = pc.createDataChannel('fast', { ordered: false, maxRetransmits: 0 }); ch.onopen = () => { fastCh = ch; }; ch.onclose = () => { if (fastCh === ch) fastCh = null; }; } catch (_) {} }

  // ---------- direct (PeerJS) ----------
  function connectDirect() {
    if (peer) { try { peer.destroy(); } catch (_) {} peer = null; }
    conn = null; fastCh = null; clearTimeout(directTimer);
    if (!window.Peer) { diag('direct', 'library failed to load'); return; }
    diag('direct', 'contacting pairing server…');
    peer = new Peer(undefined, window.PEER_OPTS || {});
    peer.on('open', () => {
      diag('direct', 'looking for TV…');
      conn = peer.connect(PREFIX + code, { serialization: 'raw', reliable: true });
      conn.on('open', () => { diag('direct', 'connected'); linked('direct'); });
      conn.on('data', onData);
      conn.on('close', () => { conn = null; diag('direct', 'closed'); reevaluate(); });
      directTimer = setTimeout(() => { if (!(conn && conn.open)) diag('direct', 'no peer-to-peer route'); }, 9000);
    });
    peer.on('error', e => {
      const why = { network: 'pairing server unreachable', 'server-error': 'pairing server error', 'peer-unavailable': 'TV not on pairing server', 'browser-incompatible': 'not supported here' }[e.type] || e.type;
      diag('direct', why);
    });
  }

  // ---------- relay (MQTT) ----------
  function connectRelays() {
    mqs.forEach(c => { try { c.end(true); } catch (_) {} });
    mqs = [];
    if (!window.mqtt) { diag('relay', 'library failed to load'); return; }
    diag('relay', 'connecting…');
    const state = RELAYS.map(() => 'connecting');
    const upd = () => {
      const ok = state.filter(s => s === 'up').length;
      diag('relay', ok ? ok + '/' + RELAYS.length + ' up' : state.includes('connecting') ? 'connecting…' : 'unreachable');
    };
    RELAYS.forEach((url, i) => {
      const c = mqtt.connect(url, { clientId: 'swpad_' + Math.random().toString(16).slice(2, 10), clean: true, reconnectPeriod: 3000, connectTimeout: 8000, keepalive: 20 });
      mqs.push(c);
      c.on('connect', () => {
        state[i] = 'up'; upd();
        c.subscribe(RELAY_TOPIC + code + '/down', { qos: 0 });
        // give the direct link a moment to win, then go via the relay
        setTimeout(() => { if (via !== 'direct' && c.connected) linked('relay'); }, joined ? 0 : 2000);
      });
      c.on('message', (t, p) => onData(p));
      c.on('offline', () => { state[i] = 'down'; upd(); reevaluate(); });
      c.on('error', () => { state[i] = 'down'; upd(); });
    });
  }

  function connect(c) {
    code = c; via = '';
    status('Connecting to TV ' + code + '…'); $('setup').classList.add('busy');
    connectDirect();
    connectRelays();
    clearTimeout(waitTimer);
    waitTimer = setTimeout(() => {
      if (!via) status('Still trying. Is the code right, and is the TV page open? Switching between Wi-Fi and mobile data can help.', 'err');
    }, 12000);
  }

  // ---------- UI ----------
  $('go').addEventListener('click', async () => {
    const c = codeIn.value.trim().toUpperCase();
    if (!/^[A-Z]{4}$/.test(c)) { status('The code is 4 letters, shown on the TV.', 'err'); return; }
    try { await askPermission(); } catch (e) { status(e.message, 'err'); return; }
    history.replaceState(null, '', '#' + c); codeIn.blur();
    try { const d = document.documentElement; if (d.requestFullscreen && matchMedia('(pointer:coarse)').matches) d.requestFullscreen({ navigationUI: 'hide' }).then(hold2).catch(() => {}); } catch (_) {}
    connect(c);
  });

  function hold(el, key) {
    const down = e => { e.preventDefault(); btn[key] = 1; el.classList.add('on'); try { el.setPointerCapture(e.pointerId); } catch (_) {} send({ t: 'btn', k: key, d: 1 }); vib(12); };
    const up = e => { e.preventDefault(); if (!btn[key]) return; btn[key] = 0; el.classList.remove('on'); send({ t: 'btn', k: key, d: 0 }); };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }
  hold($('A'), 'a');
  hold($('B'), 'b');
  hold($('yA'), 'a'); hold($('yC'), 'c'); hold($('yB'), 'b'); hold($('yV'), 'v');
  hold($('sA'), 'a'); hold($('sB'), 'b');
  $('yR').addEventListener('pointerdown', recentre); $('rc').addEventListener('pointerdown', recentre);
  thumb($('stick'), $('knob'), .33);
  $('lostgo').addEventListener('click', () => location.reload());
  for (const t of ['gesturestart', 'dblclick', 'contextmenu', 'selectstart', 'dragstart']) document.addEventListener(t, e => { if (e.target !== codeIn && !(e.target.closest && e.target.closest('#report'))) e.preventDefault(); });
  document.addEventListener('touchmove', e => {
    const t = e.target; if (t === codeIn || t.closest && t.closest('#report pre')) return;
    const s = t.closest && t.closest('#plist, #pchips'); if (s && (s.id === 'plist' ? s.scrollHeight > s.clientHeight : s.scrollWidth > s.clientWidth)) return;      // only where there's something to scroll (no pull-to-refresh)
    e.preventDefault();
  }, { passive: false });
})();
