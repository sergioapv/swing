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

  let peer = null, conn = null, timer = null, wake = null, waitTimer = null, directTimer = null;
  let code = '', via = '', relayTick = 0, sensorsOn = false;
  let mqs = [];                       // one client per relay broker
  let yaw = 0, pitch = 0, roll = 0, speed = 0, gotOri = false;
  const btn = { a: 0, b: 0 };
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
      if (now - lastHit > 70) { send({ t: 'hit', v: Math.round(strikeV) }); lastHit = now; if (navigator.vibrate) navigator.vibrate(12); }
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
  // ---------- hand position from motion ----------
  // The accelerometer (gravity removed), turned into world axes and integrated twice, gives how far the hand moved.
  // On its own that drifts within a second, so: tiny readings are ignored, the speed is zeroed whenever the phone
  // is still, the speed leaks away, the offset eases back to zero over a couple of seconds, and it's capped at
  // arm's reach. That keeps quick moves (raise to block, step the hand left, thrust) and throws away the drift.
  let handOn = true; try { handOn = localStorage.getItem('swing-hand') !== 'off'; } catch (_) {}
  const hp = { v: [0, 0, 0], p: [0, 0, 0], still: 0, t: 0 };
  function toDevice(v) {           // world → device (inverse rotation)
    const [qx, qy, qz, qw] = quat; quat = [-qx, -qy, -qz, qw];
    const r = toWorld(v); quat = [qx, qy, qz, qw]; return r;
  }
  function handTrack(e) {
    const now = e.timeStamp || performance.now();
    let dt = hp.t ? (now - hp.t) / 1000 : 0; hp.t = now;
    if (!handOn || !gotOri || dt <= 0 || dt > .1) { if (dt > .1) hp.v = [0, 0, 0]; return; }
    let a = e.acceleration;
    let lin;
    if (a && a.x != null) lin = [a.x, a.y, a.z];
    else {                                                  // some phones only give acceleration with gravity
      const g = e.accelerationIncludingGravity; if (!g || g.x == null) return;
      const gd = toDevice([0, 0, 9.81]); lin = [g.x - gd[0], g.y - gd[1], g.z - gd[2]];
    }
    const w = toWorld(lin);                                 // east, north, up (m/s²)
    const am = Math.hypot(w[0], w[1], w[2]);
    for (let k = 0; k < 3; k++) {
      const ak = Math.abs(w[k]) < .2 ? 0 : w[k] - Math.sign(w[k]) * .2;   // dead zone for sensor noise
      hp.v[k] += ak * dt;
      hp.v[k] *= Math.exp(-dt / 1);                         // leaky speed
    }
    // still? (no acceleration and almost no rotation for 60 ms) → the hand has stopped: zero the speed
    if (am < .45 && speed < 30) hp.still += dt; else hp.still = 0;
    if (hp.still > .06) hp.v = hp.v.map(x => x * .5);
    let len = 0;
    for (let k = 0; k < 3; k++) { hp.p[k] += hp.v[k] * dt; hp.p[k] *= Math.exp(-dt / (hp.still > .3 ? 3.5 : 5)); len += hp.p[k] * hp.p[k]; }
    len = Math.sqrt(len);
    if (len > .55) hp.p = hp.p.map(x => x * .55 / len);      // arm's reach
  }
  $('hm').classList.toggle('off', !handOn); $('hm').textContent = 'Hand motion: ' + (handOn ? 'on' : 'off');
  $('hm').addEventListener('click', () => {
    handOn = !handOn; hp.p = [0, 0, 0]; hp.v = [0, 0, 0];
    try { localStorage.setItem('swing-hand', handOn ? 'on' : 'off'); } catch (_) {}
    $('hm').classList.toggle('off', !handOn); $('hm').textContent = 'Hand motion: ' + (handOn ? 'on' : 'off');
  });
  function onMotion(e) {
    handTrack(e);
    if (via) detectEvents(e);
    const r = e.rotationRate;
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
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && via) keepAwake(); });

  // ---------- sending ----------
  const relayUp = () => mqs.find(c => c.connected);
  function send(obj) {
    obj.id = myId;
    const m = JSON.stringify(obj);
    try {
      if (conn && conn.open) { conn.send(m); return; }
      // publish on every broker we reach; the TV may only reach some of them, and duplicates are harmless
      const up = mqs.filter(c => c.connected);
      if (!up.length) return;
      for (const c of up) c.publish(RELAY_TOPIC + code + '/up', m, { qos: 0 });
    } catch (_) {}
  }
  function onData(d) {
    let m; try { m = JSON.parse(typeof d === 'string' ? d : d.toString()); } catch (_) { return; }
    if (m.to && m.to !== myId) return;                 // the relay is shared by every phone in the room
    if (m.t === 'buzz' && navigator.vibrate) navigator.vibrate(m.ms || 30);
    if (m.t === 'you') { const y = $('you'); y.textContent = 'Player ' + m.n; y.style.background = m.color; y.style.display = 'block'; document.documentElement.style.setProperty('--pc', m.color); }
    if (m.t === 'full') status('This TV already has 4 players.', 'err');
    if (m.t === 'hint') $('hint').textContent = m.text || '';
  }
  // one message per sensor reading (≤ ~120/s), stamped with the phone's clock so the TV can interpolate smoothly
  let lastSend = 0, lastRelay = 0;
  function sample(force) {
    if (!via) return;
    const now = performance.now();
    if (!force && now - lastSend < 7) return;
    const direct = conn && conn.open;
    if (!direct && !force && now - lastRelay < 28) return;   // ~35/s over the relay
    lastSend = now; if (!direct) lastRelay = now;
    send({ t: 's', ts: Math.round(now * 10) / 10, q: quat.map(v => Math.round(v * 1e4) / 1e4), s: Math.round(speed), b: btn.a | (btn.b << 1), j: [+stick.x.toFixed(2), +stick.y.toFixed(2)], p: handOn ? hp.p.map(x => Math.round(x * 1000)) : 0 });
    $('bar').style.width = Math.min(100, speed / 15) + '%';
  }
  function startStream() {
    clearInterval(timer);
    timer = setInterval(() => sample(true), 120);   // keep-alive when the phone is lying still (no sensor events)
    setTimeout(() => { if (!gotOri) status('Linked, but no motion data. This phone may lack a gyroscope, or motion access is blocked.', 'err'); }, 2500);
  }

  // ---------- link state ----------
  function showStatus() {
    if (via === 'direct') status('Connected to TV ' + code, 'ok');
    else if (via === 'relay') status('Connected to TV ' + code + ' (via relay)', 'ok');
  }
  function linked(how) {
    if (via === 'direct' || via === how) return;
    const first = !via;
    via = how;
    clearTimeout(waitTimer);
    showStatus();
    if (first) {
      $('setup').style.display = 'none';
      $('pad').style.display = 'flex';
      send({ t: 'hello', ua: navigator.userAgent.slice(0, 80) });
      startStream();
      keepAwake();
    }
  }
  function reevaluate() {
    if (conn && conn.open) { via = 'direct'; return showStatus(); }
    if (relayUp()) { via = 'relay'; return showStatus(); }
    if (!via) return;
    via = ''; clearInterval(timer);
    status('Lost the connection to TV ' + code + '. Tap Connect to rejoin.', 'err');
    $('pad').style.display = 'none'; $('setup').style.display = 'flex';
  }

  // ---------- direct (PeerJS) ----------
  function connectDirect() {
    if (peer) { try { peer.destroy(); } catch (_) {} peer = null; }
    conn = null; clearTimeout(directTimer);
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
        setTimeout(() => { if (via !== 'direct' && c.connected) linked('relay'); }, 2000);
      });
      c.on('message', (t, p) => onData(p));
      c.on('offline', () => { state[i] = 'down'; upd(); reevaluate(); });
      c.on('error', () => { state[i] = 'down'; upd(); });
    });
  }

  function connect(c) {
    code = c; via = '';
    status('Connecting to TV ' + code + '…');
    connectDirect();
    connectRelays();
    clearTimeout(waitTimer);
    waitTimer = setTimeout(() => {
      if (!via) status('Still connecting… See the line below for what\u2019s failing. Try switching between Wi-Fi and mobile data.', 'err');
    }, 12000);
  }

  // ---------- UI ----------
  $('go').addEventListener('click', async () => {
    const c = codeIn.value.trim().toUpperCase();
    if (!/^[A-Z]{4}$/.test(c)) { status('The code is 4 letters, shown on the TV.', 'err'); return; }
    try { await askPermission(); } catch (e) { status(e.message, 'err'); return; }
    history.replaceState(null, '', '#' + c);
    connect(c);
  });

  function hold(el, key) {
    const down = e => { e.preventDefault(); btn[key] = 1; el.classList.add('on'); send({ t: 'btn', k: key, d: 1 }); if (navigator.vibrate) navigator.vibrate(10); };
    const up = e => { e.preventDefault(); if (!btn[key]) return; btn[key] = 0; el.classList.remove('on'); send({ t: 'btn', k: key, d: 0 }); };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', up);
  }
  hold($('A'), 'a');
  hold($('B'), 'b');
  // thumbstick (moves your player in Tennis / Ping Pong)
  (() => {
    const el = $('stick'), knob = $('knob');
    let id = null;
    const set = e => {
      const r = el.getBoundingClientRect(), R = r.width / 2;
      let x = (e.clientX - r.left - R) / (R * .7), y = (e.clientY - r.top - R) / (R * .7);
      const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
      stick.x = x; stick.y = -y;                      // up = forward
      knob.style.transform = `translate(${x * R * .7}px,${y * R * .7}px)`;
    };
    el.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; el.setPointerCapture(id); set(e); });
    el.addEventListener('pointermove', e => { if (e.pointerId === id) set(e); });
    const end = e => { if (e.pointerId !== id) return; id = null; stick.x = stick.y = 0; knob.style.transform = ''; };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  })();
  $('rc').addEventListener('click', () => { hp.p = [0, 0, 0]; hp.v = [0, 0, 0]; send({ t: 'recenter' }); if (navigator.vibrate) navigator.vibrate(20); });
})();
