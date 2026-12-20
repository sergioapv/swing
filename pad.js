// Phone controller: reads the gyroscope and streams it to the TV over WebRTC (PeerJS).
(() => {
  const PREFIX = 'swing-tv-v1-';
  const $ = id => document.getElementById(id);
  const status = (msg, cls = '') => { $('status').textContent = msg; $('status').className = cls; };

  const codeIn = $('code');
  const fromHash = (location.hash || '').replace('#', '').toUpperCase();
  if (fromHash) codeIn.value = fromHash;

  let peer = null, conn = null, timer = null, wake = null;
  let yaw = 0, pitch = 0, roll = 0, speed = 0, gotOri = false;
  const btn = { a: 0, b: 0 };
  const D = Math.PI / 180;

  // Orientation -> pointing direction of the phone's top edge (yaw/pitch) and roll, in degrees.
  // W3C: R = Rz(alpha) * Rx(beta) * Ry(gamma)
  function onOri(e) {
    if (e.alpha == null && e.beta == null) return;
    gotOri = true;
    const a = (e.alpha || 0) * D, b = (e.beta || 0) * D, g = (e.gamma || 0) * D;
    const sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b), sg = Math.sin(g), cg = Math.cos(g);
    // device Y axis (top edge) in world coords
    const fx = -sa * cb, fy = ca * cb, fz = sb;
    // device X axis (right edge) z component
    const xz = -sg * cb;
    yaw = Math.atan2(fx, fy) / D;
    pitch = Math.asin(Math.max(-1, Math.min(1, fz))) / D;
    roll = Math.asin(Math.max(-1, Math.min(1, -xz))) / D;
  }
  function onMotion(e) {
    const r = e.rotationRate;
    if (!r) return;
    speed = Math.hypot(r.alpha || 0, r.beta || 0, r.gamma || 0); // deg/s
  }

  async function askPermission() {
    const DM = window.DeviceMotionEvent, DO = window.DeviceOrientationEvent;
    if (DM && typeof DM.requestPermission === 'function') {
      const r = await DM.requestPermission();
      if (r !== 'granted') throw new Error('Motion access was denied. In Safari: aA menu → Website settings → Motion & orientation → Allow, then reload.');
    }
    if (DO && typeof DO.requestPermission === 'function') {
      const r = await DO.requestPermission();
      if (r !== 'granted') throw new Error('Orientation access was denied.');
    }
    if (!window.isSecureContext) throw new Error('This page must be opened over https:// for motion sensors to work.');
    addEventListener('deviceorientation', onOri);
    addEventListener('devicemotion', onMotion);
  }

  async function keepAwake() {
    try { if ('wakeLock' in navigator) wake = await navigator.wakeLock.request('screen'); } catch (_) {}
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && conn) keepAwake(); });

  const RELAY_URL = window.MQTT_URL || 'wss://broker.hivemq.com:8884/mqtt';
  const RELAY_TOPIC = 'swing-tv-v1/';
  let mq = null, via = '', code = '', relayTick = 0, waitTimer = null;

  function send(obj) {
    const m = JSON.stringify(obj);
    try {
      if (conn && conn.open) conn.send(m);
      else if (mq && mq.connected) {
        // the relay gets ~30 msgs/s; button events always go through
        if (obj.t === 's' && (relayTick++ & 1)) return;
        mq.publish(RELAY_TOPIC + code + '/up', m, { qos: 0 });
      }
    } catch (_) {}
  }
  function onData(d) {
    let m; try { m = typeof d === 'string' ? JSON.parse(d) : JSON.parse(d.toString()); } catch (_) { return; }
    if (m.t === 'buzz' && navigator.vibrate) navigator.vibrate(m.ms || 30);
  }

  function startStream() {
    clearInterval(timer);
    timer = setInterval(() => {
      send({ t: 's', o: [+yaw.toFixed(2), +pitch.toFixed(2), +roll.toFixed(2)], s: Math.round(speed), b: btn.a | (btn.b << 1) });
      $('bar').style.width = Math.min(100, speed / 15) + '%';
    }, 16);
    setTimeout(() => { if (!gotOri) status('No motion data yet. This phone may not have a gyroscope, or access was blocked.', 'err'); }, 2500);
  }

  function linked(how) {
    if (via === 'direct') return;            // already on the best link
    const first = !via;
    via = how;
    clearTimeout(waitTimer);
    status(how === 'direct' ? 'Connected to TV ' + code : 'Connected to TV ' + code + ' (via relay)', 'ok');
    if (first) {
      $('setup').style.display = 'none';
      $('pad').style.display = 'flex';
      send({ t: 'hello', ua: navigator.userAgent.slice(0, 80) });
      startStream();
      keepAwake();
    }
  }
  function unlinked() {
    if ((conn && conn.open) || (mq && mq.connected && via === 'relay')) return;
    via = ''; clearInterval(timer);
    status('Disconnected from TV. Tap Connect to rejoin.', 'err');
    $('pad').style.display = 'none'; $('setup').style.display = 'flex';
  }

  function connectDirect() {
    if (!window.Peer) return;
    if (peer) { try { peer.destroy(); } catch (_) {} }
    peer = new Peer(undefined, window.PEER_OPTS || {});
    peer.on('open', () => {
      conn = peer.connect(PREFIX + code, { serialization: 'raw', reliable: true });
      conn.on('open', () => linked('direct'));
      conn.on('data', onData);
      conn.on('close', () => { conn = null; if (via === 'direct') { via = mq && mq.connected ? 'relay' : ''; via ? status('Connected to TV ' + code + ' (via relay)', 'ok') : unlinked(); } });
    });
    peer.on('error', e => {
      if (e.type === 'peer-unavailable' && !via) status('No TV found with code ' + code + '. Check the code on the TV.', 'err');
    });
  }

  function connectRelay() {
    if (!window.mqtt) return;
    if (mq) { try { mq.end(true); } catch (_) {} }
    mq = mqtt.connect(RELAY_URL, { clientId: 'swpad_' + Math.random().toString(16).slice(2, 10), clean: true, reconnectPeriod: 2000, connectTimeout: 8000 });
    mq.on('connect', () => {
      mq.subscribe(RELAY_TOPIC + code + '/down', { qos: 0 });
      // give the direct link a moment to win; otherwise go via the relay
      setTimeout(() => { if (via !== 'direct' && mq.connected) linked('relay'); }, conn && conn.open ? 0 : 2500);
    });
    mq.on('message', (t, p) => onData(p.toString()));
    mq.on('close', () => { if (via === 'relay') unlinked(); });
  }

  function connect(c) {
    code = c; via = '';
    status('Connecting to TV ' + code + '…');
    connectDirect();
    connectRelay();
    clearTimeout(waitTimer);
    waitTimer = setTimeout(() => {
      if (!via) status('Still connecting… Check the code, and that both devices are online. Some networks block this; try your phone\u2019s Wi-Fi instead of mobile data, or the reverse.', 'err');
    }, 12000);
  }

  $('go').addEventListener('click', async () => {
    const code = codeIn.value.trim().toUpperCase();
    if (!/^[A-Z]{4}$/.test(code)) { status('The code is 4 letters, shown on the TV.', 'err'); return; }
    try { await askPermission(); } catch (e) { status(e.message, 'err'); return; }
    history.replaceState(null, '', '#' + code);
    connect(code);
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
  $('rc').addEventListener('click', () => { send({ t: 'recenter' }); if (navigator.vibrate) navigator.vibrate(20); });
})();
