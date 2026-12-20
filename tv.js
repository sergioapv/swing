// Swing! — TV side. Hosts the games and receives motion data from the phone controller.
{
const PREFIX = 'swing-tv-v1-';
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
let W = 0, H = 0, DPR = 1;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  cv.width = W * DPR; cv.height = H * DPR;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
addEventListener('resize', resize); resize();

// ---------- utils ----------
const D2R = Math.PI / 180;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[(Math.random() * a.length) | 0];
const wrap180 = d => ((d + 540) % 360) - 180;
const angDiff = (a, b) => Math.abs(((a - b + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);
const store = {
  get(k) { try { return +localStorage.getItem('swing-' + k) || 0; } catch (_) { return 0; } },
  set(k, v) { try { localStorage.setItem('swing-' + k, v); } catch (_) {} }
};
function text(s, x, y, size, color = '#fff', align = 'center', weight = 800, stroke = 0) {
  ctx.font = `${weight} ${size}px 'Baloo 2', system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  if (stroke) { ctx.lineWidth = stroke; ctx.strokeStyle = 'rgba(16,36,63,.85)'; ctx.lineJoin = 'round'; ctx.strokeText(s, x, y); }
  ctx.fillStyle = color; ctx.fillText(s, x, y);
}
function rrect(x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); return; }
  r = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// ---------- audio (all synthesized) ----------
let AC = null, noiseBuf = null;
function audio() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) { return null; } }
  if (AC.state === 'suspended') AC.resume();
  return AC;
}
addEventListener('pointerdown', audio); addEventListener('keydown', audio);
function noise(dur, o = {}) {
  const a = AC; if (!a || a.state !== 'running') return;
  if (!noiseBuf) {
    noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = a.currentTime, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  s.buffer = noiseBuf; f.type = o.type || 'bandpass'; f.Q.value = o.q || 1;
  f.frequency.setValueAtTime(o.f || 1000, t);
  if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + dur);
  g.gain.setValueAtTime(o.vol || .4, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  s.connect(f).connect(g).connect(a.destination); s.start(t, Math.random() * .5); s.stop(t + dur);
}
function tone(freq, dur, o = {}) {
  const a = AC; if (!a || a.state !== 'running') return;
  const t = a.currentTime + (o.delay || 0), s = a.createOscillator(), g = a.createGain();
  s.type = o.type || 'sine'; s.frequency.setValueAtTime(freq, t);
  if (o.f2) s.frequency.exponentialRampToValueAtTime(o.f2, t + dur);
  g.gain.setValueAtTime(o.vol || .3, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  s.connect(g).connect(a.destination); s.start(t); s.stop(t + dur);
}
const sfx = {
  swoosh() { noise(.22, { f: 500, f2: 2600, q: 1.5, vol: .35 }); },
  slice() { noise(.1, { f: 3500, type: 'highpass', vol: .6 }); tone(220, .18, { type: 'triangle', vol: .4, f2: 70 }); },
  clang() { tone(1250, .35, { type: 'square', vol: .08 }); tone(1790, .35, { vol: .15 }); },
  boom() { noise(.8, { f: 300, f2: 40, type: 'lowpass', vol: 1 }); tone(80, .5, { vol: .5, f2: 30 }); },
  fizz() { noise(.4, { f: 6000, type: 'highpass', vol: .15 }); },
  pok() { tone(760, .07, { vol: .5, f2: 260 }); noise(.04, { f: 2200, vol: .35 }); },
  bounce() { tone(320, .06, { vol: .22, f2: 140 }); },
  crack() { noise(.04, { f: 5000, type: 'highpass', vol: 1 }); noise(.18, { f: 1400, q: .7, vol: .45 }); },
  glass() { [2700, 3400, 4200, 5100].forEach((f, i) => tone(f, .2 + i * .06, { vol: .09, delay: i * .015 })); noise(.25, { f: 5500, type: 'highpass', vol: .45 }); },
  tin() { tone(900, .25, { type: 'triangle', vol: .25, f2: 600 }); tone(1500, .2, { vol: .1 }); },
  blip() { tone(900, .07, { type: 'square', vol: .06 }); },
  cheer() { noise(1.4, { f: 1100, q: .4, vol: .25 }); },
  buzzer() { tone(150, .45, { type: 'sawtooth', vol: .12 }); },
  beep(hi) { tone(hi ? 1320 : 660, .14, { type: 'square', vol: .08 }); }
};

// ---------- input ----------
const inp = { mode: null, conn: null, yaw: 0, pitch: 0, roll: 0, y0: 0, p0: 0, needCal: true,
  rx: 0, ry: 0, x: W / 2, y: H / 2, speed: 0, a: 0, b: 0, mx: 0, my: 0, lastMx: 0, lastMy: 0 };
const PXDEG = () => (W / 2) / 26; // pixels per degree of pointing
function buzz(ms) {
  const m = JSON.stringify({ t: 'buzz', ms });
  try {
    if (inp.conn && inp.conn.open) inp.conn.send(m);
    else if (relay.on) for (const c of mqs) if (c.connected) c.publish(RELAY_TOPIC + code + '/down', m, { qos: 0 });
  } catch (_) {}
}
function recenter() { inp.y0 = inp.yaw; inp.p0 = inp.pitch; }
function setBtn(k, v) {
  if (inp[k] === v) return;
  inp[k] = v;
  if (v && scene && !lobbyShown) scene.press && scene.press(k);
}
function onMsg(raw) {
  let m; try { m = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (_) { return; }
  if (m.t === 's') {
    inp.yaw = m.o[0]; inp.pitch = m.o[1]; inp.roll = m.o[2]; inp.speed = m.s;
    if (inp.needCal) { recenter(); inp.needCal = false; }
    setBtn('a', m.b & 1); setBtn('b', (m.b >> 1) & 1);
  } else if (m.t === 'btn') setBtn(m.k, m.d);
  else if (m.t === 'recenter') { recenter(); toast('Recentered'); }
}

// mouse fallback (for testing without a phone)
cv.addEventListener('pointermove', e => { inp.mx = e.clientX; inp.my = e.clientY; });
cv.addEventListener('pointerdown', e => { if (inp.mode === 'mouse') { inp.mx = e.clientX; inp.my = e.clientY; setBtn('a', e.button === 2 ? 0 : 1); if (e.button === 2) setBtn('b', 1); } });
addEventListener('pointerup', () => { if (inp.mode === 'mouse') { setBtn('a', 0); setBtn('b', 0); } });
cv.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  if (lobbyShown) return;
  if (e.key === 'Escape' || e.key === 'Backspace') { setBtn('b', 1); setBtn('b', 0); }
  if (e.key === ' ' || e.key === 'Enter') { setBtn('a', 1); setBtn('a', 0); }
});

// ---------- swing detection ----------
const SW_ON = 330, SW_OFF = 150; // deg/s
const sw = { on: false, pts: [], t0: 0, peak: 0, end: 0, committed: false };
function swingUpdate(now) {
  const s = inp.speed;
  if (!sw.on) {
    if (s > SW_ON && now - sw.end > 160) {
      sw.on = true; sw.t0 = now; sw.pts = [[inp.rx, inp.ry]]; sw.peak = s; sw.committed = false;
      scene.swingStart && scene.swingStart(s);
    }
    return;
  }
  sw.pts.push([inp.rx, inp.ry]);
  sw.peak = Math.max(sw.peak, s);
  const p0 = sw.pts[0], dx = inp.rx - p0[0], dy = inp.ry - p0[1];
  const ending = s < SW_OFF || now - sw.t0 > 700;
  if (!sw.committed && (Math.hypot(dx, dy) > Math.min(W, H) * .2 || ending)) {
    sw.committed = true;
    scene.swing && scene.swing({ dx, dy, peak: sw.peak, pts: sw.pts.slice() });
  }
  if (ending) { sw.on = false; sw.end = now; }
}

// ---------- shared effects ----------
let fx = [], pops = [], shake = 0, toastMsg = '', toastT = 0;
function toast(s) { toastMsg = s; toastT = 1.6; }
function burst(x, y, n, colors, spd = 600, size = 8, g = 1400) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2), v = rand(.2, 1) * spd;
    fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - spd * .3, life: rand(.5, 1), max: 1, c: pick(colors), s: rand(.5, 1.2) * size, g, r: rand(0, 6), vr: rand(-10, 10), sq: Math.random() < .5 });
  }
}
function pop(x, y, s, c = '#fff', size = 44) { pops.push({ x, y, s, c, life: 1, size }); }
function updateFx(dt) {
  for (const p of fx) { p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; p.r += p.vr * dt; }
  fx = fx.filter(p => p.life > 0 && p.y < H + 100);
  for (const p of pops) { p.y -= 70 * dt; p.life -= dt * .9; }
  pops = pops.filter(p => p.life > 0);
  shake = Math.max(0, shake - dt * 3);
  toastT -= dt;
}
function drawFx() {
  for (const p of fx) {
    ctx.globalAlpha = clamp(p.life * 2, 0, 1); ctx.fillStyle = p.c;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
    if (p.sq) ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); else { ctx.beginPath(); ctx.arc(0, 0, p.s / 2, 0, 7); ctx.fill(); }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  for (const p of pops) { ctx.globalAlpha = clamp(p.life * 1.5, 0, 1); text(p.s, p.x, p.y, p.size, p.c, 'center', 800, 8); }
  ctx.globalAlpha = 1;
}
function hudBox(x, y, label, value, align = 'left') {
  const s = Math.max(16, H * .03);
  text(label, x, y, s * .8, '#ffe9a8', align, 600, 6);
  text(value, x, y + s * 1.4, s * 2, '#fff', align, 800, 9);
}
function countdown(t) {
  const n = Math.ceil(t), f = t - Math.floor(t);
  const s = H * (.22 + f * .1);
  text(t > 0 ? String(n) : 'GO!', W / 2, H * .42, s, '#ffd84a', 'center', 800, 14);
}
function results(title, lines, best) {
  ctx.fillStyle = 'rgba(10,22,40,.72)'; ctx.fillRect(0, 0, W, H);
  const w = Math.min(W * .7, 760), h = H * .62, x = (W - w) / 2, y = (H - h) / 2;
  ctx.fillStyle = '#fff'; rrect(x, y, w, h, 36); ctx.fill();
  text(title, W / 2, y + h * .16, H * .085, '#10243f');
  lines.forEach((l, i) => text(l, W / 2, y + h * (.36 + i * .12), H * (i ? .04 : .07), i ? '#3b5a80' : '#e8503a'));
  if (best) text('New best!', W / 2, y + h * .68, H * .04, '#2fa35a');
  text('A · play again      B · menu', W / 2, y + h * .86, H * .036, '#10243f', 'center', 600);
}
function pointer(color = '#fff') {
  const r = Math.max(14, H * .022);
  ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(16,36,63,.8)';
  ctx.beginPath(); ctx.arc(inp.x, inp.y, r, 0, 7); ctx.stroke();
  ctx.lineWidth = 3; ctx.strokeStyle = color;
  ctx.beginPath(); ctx.arc(inp.x, inp.y, r, 0, 7); ctx.stroke();
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(inp.x, inp.y, 4, 0, 7); ctx.fill();
}

// ================= MENU =================
const GAMES = [
  { id: 'sword', name: 'Sword', sub: 'Speed Slice', c: '#e8503a', c2: '#b8321e', how: 'Slash in the arrow\u2019s direction. Leave bombs alone!' },
  { id: 'tennis', name: 'Tennis', sub: 'First to 7', c: '#2fa35a', c2: '#1d7a40', how: 'Swing when the ball reaches you. Early or late aims it.' },
  { id: 'whip', name: 'Whip', sub: 'Bottle Crack', c: '#e0901f', c2: '#a8621a', how: 'Aim, then flick your wrist to crack the whip.' }
];
const Menu = {
  enter() { this.hover = -1; this.t = 0; },
  rects() {
    const cw = Math.min(W * .27, H * .42), ch = cw * 1.22, gap = cw * .12;
    const x0 = (W - (cw * 3 + gap * 2)) / 2, y0 = H * .3;
    return GAMES.map((g, i) => ({ x: x0 + i * (cw + gap), y: y0, w: cw, h: ch }));
  },
  update(dt) {
    this.t += dt;
    const rs = this.rects(); const h = rs.findIndex(r => inp.x > r.x && inp.x < r.x + r.w && inp.y > r.y && inp.y < r.y + r.h);
    if (h !== this.hover && h >= 0) sfx.blip();
    this.hover = h;
  },
  press(k) { if (k === 'a' && this.hover >= 0) start(GAMES[this.hover].id); },
  draw() {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1d4a80'); g.addColorStop(1, '#10243f');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // floating rings
    for (let i = 0; i < 9; i++) {
      ctx.strokeStyle = 'rgba(255,255,255,.05)'; ctx.lineWidth = 30;
      ctx.beginPath(); ctx.arc(W * (i / 8), H * (.9 + Math.sin(this.t * .6 + i) * .05), H * (.2 + (i % 3) * .1), 0, 7); ctx.stroke();
    }
    text('Swing!', W / 2, H * .14, H * .13, '#ffd84a', 'center', 800, 14);
    text('Point at a game and press A', W / 2, H * .235, H * .035, '#cfe0f5', 'center', 600);
    const rs = this.rects();
    GAMES.forEach((gm, i) => {
      const r = rs[i], on = i === this.hover, s = on ? 1.06 : 1;
      ctx.save(); ctx.translate(r.x + r.w / 2, r.y + r.h / 2); ctx.scale(s, s); ctx.translate(-r.w / 2, -r.h / 2);
      ctx.fillStyle = gm.c2; rrect(0, 10, r.w, r.h, r.w * .1); ctx.fill();
      ctx.fillStyle = gm.c; rrect(0, 0, r.w, r.h, r.w * .1); ctx.fill();
      if (on) { ctx.lineWidth = 6; ctx.strokeStyle = '#fff'; rrect(0, 0, r.w, r.h, r.w * .1); ctx.stroke(); }
      drawIcon(gm.id, r.w / 2, r.h * .36, r.w * .34, this.t);
      text(gm.name, r.w / 2, r.h * .72, r.w * .17, '#fff');
      text(gm.sub, r.w / 2, r.h * .84, r.w * .075, 'rgba(255,255,255,.85)', 'center', 600);
      const b = store.get(gm.id); if (b) text('Best ' + b, r.w / 2, r.h * .93, r.w * .06, 'rgba(255,255,255,.7)', 'center', 600);
      ctx.restore();
    });
    if (this.hover >= 0) text(GAMES[this.hover].how, W / 2, H * .9, H * .035, '#fff', 'center', 600, 6);
    else text(inp.mode === 'mouse' ? 'Mouse mode: move to aim, click = A, right-click = B, move fast = swing' : 'B goes back · tap Recenter on your phone if the cursor drifts', W / 2, H * .9, H * .03, '#8fb0d6', 'center', 600);
    if (!AC || AC.state !== 'running') text('Click this screen once to turn on sound', W / 2, H * .96, H * .026, '#ffd84a', 'center', 600);
  }
};
function drawIcon(id, x, y, s, t) {
  ctx.save(); ctx.translate(x, y);
  if (id === 'sword') {
    ctx.rotate(-.7 + Math.sin(t * 2) * .08);
    ctx.fillStyle = '#eef3f8'; ctx.beginPath(); ctx.moveTo(-s * .07, -s * .2); ctx.lineTo(0, -s * 1.15); ctx.lineTo(s * .07, -s * .2); ctx.fill();
    ctx.fillStyle = '#ffd84a'; rrect(-s * .3, -s * .24, s * .6, s * .1, 6); ctx.fill();
    ctx.fillStyle = '#3a2412'; rrect(-s * .055, -s * .14, s * .11, s * .42, 5); ctx.fill();
    ctx.fillStyle = '#ffd84a'; ctx.beginPath(); ctx.arc(0, s * .32, s * .08, 0, 7); ctx.fill();
    ctx.translate(0, s * .35);
  } else if (id === 'tennis') {
    ctx.rotate(.5 + Math.sin(t * 2) * .1);
    ctx.lineWidth = s * .09; ctx.strokeStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(0, -s * .35, s * .36, s * .48, 0, 0, 7); ctx.stroke();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.6)';
    for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(i * s * .09, -s * .8); ctx.lineTo(i * s * .09, s * .1); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-s * .4, -s * .35 + i * s * .12); ctx.lineTo(s * .4, -s * .35 + i * s * .12); ctx.stroke(); }
    ctx.fillStyle = '#10243f'; rrect(-s * .06, s * .1, s * .12, s * .5, 6); ctx.fill();
    ctx.rotate(-.5); ctx.fillStyle = '#e6f24a'; ctx.beginPath(); ctx.arc(s * .6, -s * .7, s * .14, 0, 7); ctx.fill();
  } else {
    ctx.lineCap = 'round'; ctx.strokeStyle = '#5a3418';
    ctx.beginPath(); ctx.moveTo(-s * .4, s * .55);
    for (let i = 0; i <= 20; i++) { const u = i / 20; ctx.lineTo(-s * .4 + u * s * 1.1, s * .55 - u * s * 1.3 + Math.sin(u * 9 + t * 4) * s * .12 * u); ctx.lineWidth = s * .1 * (1 - u * .8); }
    ctx.lineWidth = s * .05; ctx.stroke();
    ctx.fillStyle = '#3a2412'; rrect(-s * .5, s * .45, s * .16, s * .36, 6); ctx.fill();
    ctx.fillStyle = '#fff'; const sx = s * .7, sy = -s * .75;
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.fillRect(sx + Math.cos(a) * s * .12 - 2, sy + Math.sin(a) * s * .12 - 2, 5, 5); }
  }
  ctx.restore();
}

// ================= SWORD: SPEED SLICE =================
const FRUITS = {
  melon: { c: '#3fa34d', d: '#1f6b2c', flesh: '#ff4d5e' },
  pumpkin: { c: '#f28a1d', d: '#b8591a', flesh: '#ffc06b' },
  orange: { c: '#ff9f1c', d: '#d97706', flesh: '#ffd08a' },
  apple: { c: '#e63946', d: '#a4161a', flesh: '#fff3c4' },
  log: { c: '#8b5a2b', d: '#5c3a1a', flesh: '#e9c38a' },
  bomb: { c: '#1c1c24', d: '#000', flesh: '#444' }
};
function drawFruit(k, r, t = 0) {
  const F = FRUITS[k];
  if (k === 'log') {
    ctx.fillStyle = F.c; rrect(-r * .75, -r, r * 1.5, r * 2, r * .2); ctx.fill();
    ctx.strokeStyle = F.d; ctx.lineWidth = r * .06;
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * r * .28, -r * .9); ctx.lineTo(i * r * .25, r * .9); ctx.stroke(); }
    ctx.fillStyle = F.flesh; ctx.beginPath(); ctx.ellipse(0, -r, r * .75, r * .22, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#c89a5a'; ctx.lineWidth = 2; [.5, .3].forEach(f => { ctx.beginPath(); ctx.ellipse(0, -r, r * .75 * f, r * .22 * f, 0, 0, 7); ctx.stroke(); });
    return;
  }
  ctx.fillStyle = F.c;
  if (k === 'pumpkin') {
    for (const ox of [-.45, .45, 0]) { ctx.beginPath(); ctx.ellipse(ox * r, 0, r * .62, r * .88, 0, 0, 7); ctx.fill(); ctx.strokeStyle = F.d; ctx.lineWidth = 3; ctx.stroke(); }
    ctx.fillStyle = '#4b7a26'; rrect(-r * .08, -r * 1.12, r * .16, r * .32, 4); ctx.fill();
    return;
  }
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
  if (k === 'melon') {
    ctx.strokeStyle = F.d; ctx.lineWidth = r * .12;
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.ellipse(i * r * .38, 0, r * .12, r * .95 - Math.abs(i) * r * .2, 0, 0, 7); ctx.stroke(); }
  } else if (k === 'orange') {
    ctx.fillStyle = F.d; for (let i = 0; i < 14; i++) { ctx.beginPath(); ctx.arc(Math.cos(i * 2.4) * r * .6, Math.sin(i * 2.4) * r * .6, 2, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#3f8f3a'; ctx.beginPath(); ctx.ellipse(r * .2, -r * 1.02, r * .25, r * .1, -.4, 0, 7); ctx.fill();
  } else if (k === 'apple') {
    ctx.fillStyle = '#5a3418'; rrect(-r * .04, -r * 1.25, r * .08, r * .35, 3); ctx.fill();
    ctx.fillStyle = '#3f8f3a'; ctx.beginPath(); ctx.ellipse(r * .22, -r * 1.05, r * .25, r * .1, -.5, 0, 7); ctx.fill();
  } else if (k === 'bomb') {
    ctx.fillStyle = '#3a3a48'; rrect(-r * .25, -r * 1.15, r * .5, r * .3, 5); ctx.fill();
    ctx.strokeStyle = '#c9a36b'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, -r * 1.15); ctx.quadraticCurveTo(r * .3, -r * 1.5, r * .5, -r * 1.35); ctx.stroke();
    const sp = 6 + Math.sin(t * 40) * 4; ctx.fillStyle = '#ffd84a'; ctx.beginPath(); ctx.arc(r * .5, -r * 1.35, sp, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff5a1f'; ctx.beginPath(); ctx.arc(r * .5, -r * 1.35, sp * .5, 0, 7); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.beginPath(); ctx.ellipse(-r * .35, -r * .4, r * .25, r * .15, -.6, 0, 7); ctx.fill();
}
function drawArrow(a, len, w, pulse) {
  ctx.save(); ctx.rotate(a);
  const L = len * (1 + pulse * .06);
  ctx.beginPath();
  ctx.moveTo(-L / 2, -w / 2); ctx.lineTo(L / 2 - w * 1.4, -w / 2); ctx.lineTo(L / 2 - w * 1.4, -w * 1.3);
  ctx.lineTo(L / 2, 0); ctx.lineTo(L / 2 - w * 1.4, w * 1.3); ctx.lineTo(L / 2 - w * 1.4, w / 2); ctx.lineTo(-L / 2, w / 2); ctx.closePath();
  ctx.lineJoin = 'round'; ctx.lineWidth = 8; ctx.strokeStyle = '#10243f'; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.fill();
  ctx.restore();
}
const Sword = {
  enter() {
    Object.assign(this, { score: 0, combo: 0, best: 0, time: 60, state: 'count', t: 3.4, item: null, parts: [], trail: [], spawnIn: .2, n: 0, slices: 0 });
  },
  rest() { return { x: W / 2, y: H * .52 }; },
  spawn() {
    const bomb = this.n > 3 && Math.random() < .16;
    const r = Math.min(W, H) * .1;
    const k = bomb ? 'bomb' : pick(['melon', 'pumpkin', 'orange', 'apple', 'log']);
    const dir = bomb ? null : ((Math.random() * 8) | 0) * Math.PI / 4;
    this.item = { k, x: W / 2, y: -r * 2, vy: 0, r, dir, state: 'drop', t: 0, shake: 0 };
    this.n++;
  },
  update(dt) {
    // blade trail
    const tip = this.tip();
    this.trail.unshift({ x: tip.x, y: tip.y, gx: tip.gx, gy: tip.gy, s: inp.speed });
    if (this.trail.length > 9) this.trail.pop();
    if (this.state === 'count') { const before = Math.ceil(this.t); this.t -= dt; if (Math.ceil(this.t) !== before) sfx.beep(this.t <= 0); if (this.t <= 0) this.state = 'play'; }
    else if (this.state === 'play') {
      this.time -= dt;
      if (this.time <= 0) {
        this.time = 0; this.state = 'over'; sfx.cheer();
        this.isBest = this.score > store.get('sword'); if (this.isBest) store.set('sword', this.score);
      }
    }
    const it = this.item, R = this.rest();
    if (it) {
      it.t += dt; it.shake = Math.max(0, it.shake - dt);
      if (it.state === 'drop') {
        it.vy += 4200 * dt; it.y += it.vy * dt;
        if (it.y >= R.y) { it.y = R.y; if (it.vy > 500) { it.vy *= -.28; sfx.bounce(); } else { it.vy = 0; it.state = 'ready'; it.t = 0; } }
      } else if (it.k === 'bomb' && it.t > 1.5 && this.state === 'play') {
        sfx.fizz(); pop(it.x, it.y - it.r * 1.6, 'Safe! +5', '#7ef0a4'); this.score += 5;
        burst(it.x, it.y, 14, ['#999', '#666', '#ccc'], 300, 14, -200);
        this.item = null; this.spawnIn = .2;
      }
    } else if (this.state === 'play') { this.spawnIn -= dt; if (this.spawnIn <= 0) this.spawn(); }
    for (const p of this.parts) { p.vy += 2600 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; }
    this.parts = this.parts.filter(p => p.y < H + 300);
  },
  press(k) {
    if (this.state === 'over') { if (k === 'a') this.enter(); else go(Menu); }
    else if (k === 'b') go(Menu);
  },
  swingStart() { sfx.swoosh(); },
  swing(s) {
    const it = this.item;
    if (this.state !== 'play' || !it || it.state !== 'ready') return;
    const p0 = s.pts[0], len = Math.hypot(s.dx, s.dy) || 1;
    // distance from item centre to the swing's line
    const d = Math.abs((it.x - p0[0]) * s.dy - (it.y - p0[1]) * s.dx) / len;
    if (d > it.r * 2.2) return; // swung past it
    const a = Math.atan2(s.dy, s.dx);
    if (it.k === 'bomb') {
      sfx.boom(); buzz(400); shake = 1.2;
      burst(it.x, it.y, 60, ['#ff5a1f', '#ffd84a', '#3a3a48', '#fff'], 1100, 18, 600);
      pop(it.x, it.y - it.r * 1.6, 'BOOM −20', '#ff5a1f', 60);
      this.score = Math.max(0, this.score - 20); this.combo = 0; this.item = null; this.spawnIn = .7;
      return;
    }
    if (angDiff(a, it.dir) < 42 * D2R) {
      this.combo++; this.slices++;
      const pts = 10 + Math.min(this.combo - 1, 10) * 2;
      this.score += pts; sfx.slice(); buzz(35);
      const nx = -Math.sin(it.dir), ny = Math.cos(it.dir), v = 700 + inp.speed * .3;
      for (const side of [-1, 1]) this.parts.push({ k: it.k, x: it.x, y: it.y, r: it.r, vx: nx * side * 380 + Math.cos(it.dir) * v * .4, vy: ny * side * 380 - 600, rot: 0, vr: side * rand(3, 7), cut: it.dir, side });
      const F = FRUITS[it.k];
      burst(it.x, it.y, 26, [F.flesh, F.flesh, F.c, '#fff'], 900, 12);
      pop(it.x, it.y - it.r * 1.5, '+' + pts + (this.combo > 2 ? '  x' + this.combo : ''), '#ffd84a');
      this.item = null; this.spawnIn = .12;
    } else {
      this.combo = 0; it.shake = .4; sfx.clang(); buzz(90);
      pop(it.x, it.y - it.r * 1.5, 'Wrong way!', '#ff8c8c', 40);
      burst(it.x, it.y, 6, ['#fff', '#ffd84a'], 400, 6);
    }
  },
  tip() {
    const hx = W / 2 + (inp.x - W / 2) * .25, hy = H * 1.08;
    const dx = inp.x - hx, dy = inp.y - hy, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
    const gx = hx + ux * H * .2, gy = hy + uy * H * .2;
    return { x: inp.x, y: inp.y, hx, hy, gx, gy, ux, uy, L };
  },
  drawBg() {
    const g = ctx.createLinearGradient(0, 0, 0, H * .7);
    g.addColorStop(0, '#ffb870'); g.addColorStop(1, '#f06a4f');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffe3a3'; ctx.beginPath(); ctx.arc(W * .72, H * .3, H * .13, 0, 7); ctx.fill();
    ctx.fillStyle = '#c4475a';
    ctx.beginPath(); ctx.moveTo(0, H * .62);
    for (let i = 0; i <= 12; i++) ctx.lineTo(W * i / 12, H * (.5 + ((i * 37) % 11) / 90));
    ctx.lineTo(W, H * .7); ctx.lineTo(0, H * .7); ctx.fill();
    // bamboo
    for (let i = 0; i < 7; i++) {
      const x = i < 3 ? W * (.03 + i * .06) : W * (.82 + (i - 3) * .055), w = W * .022;
      ctx.fillStyle = i % 2 ? '#2f7d4a' : '#3d9a5b'; ctx.fillRect(x, 0, w, H * .72);
      ctx.fillStyle = '#1f5c35'; for (let y = H * .08 + i * 13; y < H * .7; y += H * .14) ctx.fillRect(x - 2, y, w + 4, 5);
    }
    // floor
    const f = ctx.createLinearGradient(0, H * .68, 0, H); f.addColorStop(0, '#a86b3c'); f.addColorStop(1, '#6e4220');
    ctx.fillStyle = f; ctx.fillRect(0, H * .68, W, H * .32);
    ctx.strokeStyle = 'rgba(0,0,0,.15)'; ctx.lineWidth = 2;
    for (let i = -10; i <= 10; i++) { ctx.beginPath(); ctx.moveTo(W / 2 + i * W * .02, H * .68); ctx.lineTo(W / 2 + i * W * .12, H); ctx.stroke(); }
    // stump pedestal
    const R = this.rest(), r = Math.min(W, H) * .1;
    ctx.fillStyle = '#5c3a1a'; rrect(R.x - r * 1.1, R.y + r * .95, r * 2.2, H * .68 - R.y - r * .95 + 20, 10); ctx.fill();
    ctx.fillStyle = '#e9c38a'; ctx.beginPath(); ctx.ellipse(R.x, R.y + r * .97, r * 1.1, r * .28, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#c89a5a'; ctx.lineWidth = 2; [.7, .4].forEach(k => { ctx.beginPath(); ctx.ellipse(R.x, R.y + r * .97, r * 1.1 * k, r * .28 * k, 0, 0, 7); ctx.stroke(); });
  },
  drawSword() {
    const T = this.tip();
    // trail
    if (this.trail.length > 2 && this.trail[0].s > SW_ON * .7) {
      ctx.beginPath(); ctx.moveTo(this.trail[0].x, this.trail[0].y);
      for (const p of this.trail) ctx.lineTo(p.x, p.y);
      for (let i = this.trail.length - 1; i >= 0; i--) ctx.lineTo(lerp(this.trail[i].gx, this.trail[i].x, .45), lerp(this.trail[i].gy, this.trail[i].y, .45));
      ctx.closePath(); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fill();
    }
    const w = H * .028 * (.35 + .65 * Math.abs(Math.cos(inp.roll * D2R)));
    const nx = -T.uy, ny = T.ux;
    // blade
    ctx.beginPath();
    ctx.moveTo(T.gx + nx * w / 2, T.gy + ny * w / 2);
    ctx.lineTo(T.x - T.ux * w * 1.2 + nx * w / 2, T.y - T.uy * w * 1.2 + ny * w / 2);
    ctx.lineTo(T.x, T.y);
    ctx.lineTo(T.x - T.ux * w * 1.2 - nx * w / 2, T.y - T.uy * w * 1.2 - ny * w / 2);
    ctx.lineTo(T.gx - nx * w / 2, T.gy - ny * w / 2); ctx.closePath();
    ctx.fillStyle = '#e8eef5'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#7c8ea3'; ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(T.gx, T.gy); ctx.lineTo(T.x - T.ux * w, T.y - T.uy * w); ctx.stroke();
    // guard + handle
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#d9a520'; ctx.lineWidth = w * 1.1;
    ctx.beginPath(); ctx.moveTo(T.gx + nx * w * 2.2, T.gy + ny * w * 2.2); ctx.lineTo(T.gx - nx * w * 2.2, T.gy - ny * w * 2.2); ctx.stroke();
    ctx.strokeStyle = '#3a2412'; ctx.lineWidth = w * 1.2;
    ctx.beginPath(); ctx.moveTo(T.gx - T.ux * w, T.gy - T.uy * w); ctx.lineTo(T.hx, T.hy); ctx.stroke();
    ctx.lineCap = 'butt';
  },
  draw(now) {
    this.drawBg();
    const it = this.item;
    if (it) {
      ctx.save(); ctx.translate(it.x + Math.sin(it.t * 60) * it.shake * 30, it.y);
      drawFruit(it.k, it.r, now);
      ctx.restore();
      if (it.state === 'ready' && it.dir != null) {
        ctx.save(); ctx.translate(it.x, it.y); drawArrow(it.dir, it.r * 2.9, it.r * .32, Math.sin(it.t * 8)); ctx.restore();
      } else if (it.k === 'bomb' && it.state === 'ready') text('Don\u2019t slash!', it.x, it.y + it.r * 1.6, H * .04, '#fff', 'center', 800, 8);
    }
    for (const p of this.parts) {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.rotate(p.cut);
      ctx.beginPath(); ctx.rect(-p.r * 2, p.side > 0 ? 0 : -p.r * 2, p.r * 4, p.r * 2); ctx.clip();
      ctx.rotate(-p.cut); drawFruit(p.k, p.r);
      ctx.rotate(p.cut); ctx.fillStyle = FRUITS[p.k].flesh; ctx.fillRect(-p.r * .9, p.side > 0 ? 0 : -6, p.r * 1.8, 6);
      ctx.restore();
    }
    drawFx();
    this.drawSword();
    hudBox(W * .04, H * .06, 'Score', String(this.score));
    hudBox(W * .96, H * .06, 'Time', String(Math.ceil(this.time)), 'right');
    if (this.combo > 1) text('Combo x' + this.combo, W / 2, H * .08, H * .05, '#ffd84a', 'center', 800, 8);
    if (this.state === 'count') { countdown(this.t - .4); text('Slash the way the arrow points', W / 2, H * .62, H * .04, '#fff', 'center', 700, 8); }
    if (this.state === 'over') results('Time!', [this.score + ' points', this.slices + ' sliced'], this.isBest);
  }
};

// ================= TENNIS =================
const CT = { hw: 4.115, len: 23.77, net: 11.885, netH: .914, G: 9.8 };
const Tennis = {
  enter() {
    Object.assign(this, {
      me: { x: 0, z: -.6, swing: 0, side: 1 }, cpu: { x: 0, z: 24.3, swing: 0, side: 1 },
      ball: { x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, live: false, bounces: 0, last: '', tossing: false },
      score: [0, 0], pointNo: 0, state: 'count', t: 3.4, msg: '', msgT: 0, camX: 0, rally: 0
    });
  },
  cam() { return { x: this.camX, y: 3.1, z: -7, f: H * 1.0, hz: H * .26 }; },
  proj(x, y, z) { const c = this.cam(), d = Math.max(.5, z - c.z), s = c.f / d; return [W / 2 + (x - c.x) * s, c.hz + (c.y - y) * s, s]; },
  server() { return Math.floor(this.pointNo / 2) % 2 === 0 ? 'me' : 'cpu'; },
  startPoint() {
    const b = this.ball; b.live = false; b.bounces = 0; this.rally = 0;
    this.me.x = 1.2; this.cpu.x = -1.2;
    if (this.server() === 'me') { this.state = 'serve'; b.tossing = false; this.t = .6; }
    else { this.state = 'cpuServe'; this.t = 1.4; }
    Object.assign(b, { x: this.server() === 'me' ? this.me.x + .5 : this.cpu.x - .5, y: 1, z: this.server() === 'me' ? -.4 : 24.3, vx: 0, vy: 0, vz: 0 });
  },
  launch(fx, fy, fz, tx, tz, T, who, clear = true) {
    const b = this.ball;
    for (let i = 0; i < 25; i++) {
      b.vx = (tx - fx) / T; b.vz = (tz - fz) / T; b.vy = (-fy + .5 * CT.G * T * T) / T;
      const tn = (CT.net - fz) / b.vz;
      if (!clear || tn <= 0 || tn >= T) break;
      const yn = fy + b.vy * tn - .5 * CT.G * tn * tn;
      if (yn > CT.netH + .3) break;
      T *= 1.07;
    }
    Object.assign(b, { x: fx, y: fy, z: fz, live: true, bounces: 0, last: who, tossing: false });
    this.rally++;
  },
  point(winner, why) {
    if (this.state !== 'rally') return;
    this.ball.live = false;
    this.score[winner === 'me' ? 0 : 1]++;
    this.pointNo++;
    this.msg = why || (winner === 'me' ? 'Point!' : 'CPU point'); this.msgT = 1.8;
    winner === 'me' ? (sfx.cheer(), buzz(60)) : sfx.buzzer();
    const [a, c] = this.score;
    if ((a >= 7 || c >= 7) && Math.abs(a - c) >= 2) {
      this.state = 'over'; this.won = a > c;
      const diff = a - c;
      this.isBest = this.won && diff > store.get('tennis'); if (this.isBest) store.set('tennis', diff);
    } else { this.state = 'between'; this.t = 1.8; }
  },
  press(k) {
    if (this.state === 'over') { if (k === 'a') this.enter(); else go(Menu); return; }
    if (k === 'b') go(Menu);
    if (k === 'a' && this.state === 'serve' && !this.ball.tossing) this.toss();
  },
  toss() { const b = this.ball; b.tossing = true; b.x = this.me.x + .5; b.z = -.3; b.y = 1.1; b.vy = 5.2; b.vx = b.vz = 0; },
  swingStart(speed) {
    const me = this.me, b = this.ball;
    me.swing = .35; me.side = b.x >= me.x ? 1 : -1;
    sfx.swoosh();
    if (this.state === 'serve') {
      if (!b.tossing) { this.toss(); return; } // first swing tosses if A wasn't pressed
      if (b.y > .9) {
        sfx.pok(); buzz(40);
        const p = clamp((speed - 300) / 1100, 0, 1);
        this.state = 'rally';
        this.launch(b.x, b.y, b.z, rand(-2.5, 2.5), rand(15.5, 17.8), lerp(1.25, .72, p), 'me');
      }
      return;
    }
    if (this.state !== 'rally' || !b.live || b.last !== 'cpu') return;
    const HIT = 1.4;
    if (b.z < -1.6 || b.z > 4.8 || b.y > 3.2) return; // whiff
    const e = (b.z - HIT) / Math.max(4, -b.vz); // seconds early(+)/late(-)
    const p = clamp((speed - 300) / 1100, 0, 1);
    let tx = -e * 22 * me.side + rand(-.5, .5);
    let T = lerp(1.45, .78, p);
    if (speed < 420) T = 1.9; // soft swing → lob
    sfx.pok(); buzz(40);
    const tz = rand(17.5, 22.3);
    this.launch(b.x, Math.max(.6, b.y), b.z, tx, tz, T, 'me');
    if (Math.abs(e) < .03) { this.msg = 'Perfect!'; this.msgT = .8; }
  },
  update(dt) {
    const me = this.me, cpu = this.cpu, b = this.ball;
    me.swing = Math.max(0, me.swing - dt); cpu.swing = Math.max(0, cpu.swing - dt);
    this.msgT -= dt;
    this.camX = lerp(this.camX, me.x * .55, Math.min(1, dt * 3));
    if (this.state === 'count') { const bf = Math.ceil(this.t); this.t -= dt; if (Math.ceil(this.t) !== bf) sfx.beep(this.t <= 0); if (this.t <= 0) this.startPoint(); return; }
    if (this.state === 'between') { this.t -= dt; if (this.t <= 0) this.startPoint(); }
    if (this.state === 'over') return;
    if (this.state === 'serve') {
      if (b.tossing) {
        b.vy -= CT.G * dt; b.y += b.vy * dt;
        if (b.y < .3) { b.tossing = false; b.y = 1; }
      } else { b.x = me.x + .5; b.z = -.3; b.y = 1 + Math.sin(performance.now() / 200) * .05; }
      return;
    }
    if (this.state === 'cpuServe') {
      this.t -= dt;
      if (this.t < .5 && !b.tossing) { b.tossing = true; b.vy = 5; b.y = 1.1; }
      if (b.tossing) { b.vy -= CT.G * dt; b.y += b.vy * dt; }
      if (this.t <= 0) {
        cpu.swing = .35; sfx.pok(); this.state = 'rally';
        this.launch(b.x, Math.max(2.2, b.y), b.z, rand(-2.8, 2.8), rand(6, 9.5), rand(.95, 1.15), 'cpu');
      }
      return;
    }
    // ---- rally physics ----
    if (b.live) {
      const steps = 3, h = dt / steps;
      for (let i = 0; i < steps && b.live; i++) {
        const pz = b.z;
        b.vy -= CT.G * h; b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h;
        if ((pz - CT.net) * (b.z - CT.net) < 0 && b.y < CT.netH && Math.abs(b.x) < 5.5) {
          b.z = CT.net + (pz < CT.net ? -.1 : .1); b.vz *= -.15; b.vx *= .3; b.vy = Math.min(b.vy, 0);
          sfx.bounce(); this.point(b.last === 'me' ? 'cpu' : 'me', 'Net!'); break;
        }
        if (b.y <= .033 && b.vy < 0) {
          b.y = .033; b.vy *= -.7; b.vx *= .88; b.vz *= .88; b.bounces++; sfx.bounce();
          if (b.bounces === 1) {
            const to = b.last === 'me' ? 'cpu' : 'me';
            const inX = Math.abs(b.x) <= CT.hw + .08;
            const inZ = to === 'cpu' ? b.z >= CT.net && b.z <= CT.len + .08 : b.z <= CT.net && b.z >= -.08;
            if (!(inX && inZ)) { this.point(to, 'Out!'); break; }
          } else if (b.bounces >= 2) { this.point(b.last, b.last === 'me' ? 'Winner!' : 'Missed it!'); break; }
        }
      }
    }
    // player auto-move to intercept
    if (b.live && b.last === 'cpu' && b.vz < 0) {
      const t = (b.z - 1.4) / -b.vz, px = b.x + b.vx * t;
      const want = px - .75 * (px >= me.x ? 1 : -1);
      me.x += clamp(want - me.x, -7 * dt, 7 * dt);
    } else me.x += clamp(0 - me.x, -2 * dt, 2 * dt);
    // cpu
    const lvl = Math.min(this.score[0] * .25, 1.5);
    if (b.live && b.last === 'me' && b.vz > 0) {
      const t = (23 - b.z) / b.vz, px = clamp(b.x + b.vx * t * .9, -6, 6);
      cpu.x += clamp(px + .6 - cpu.x, -(4.4 + lvl) * dt, (4.4 + lvl) * dt);
      if (b.z >= 22.6 && b.bounces === 1 && b.y < 2.8) {
        if (Math.abs(b.x - (cpu.x - .6)) < 1.4) {
          cpu.swing = .35; sfx.pok();
          const fast = Math.hypot(b.vx, b.vz) > 24;
          const err = Math.random() < (fast ? .2 : .07) + this.rally * .015;
          const tx = err ? pick([-5.5, 5.4]) : rand(-3.3, 3.3);
          const tz = err && Math.random() < .5 ? -1.5 : rand(2.5, 8.5);
          this.launch(b.x, Math.max(.8, b.y), b.z, tx, tz, rand(1.05, 1.35) - lvl * .12, 'cpu');
        }
      }
    } else cpu.x += clamp(0 - cpu.x, -2 * dt, 2 * dt);
  },
  drawPlayer(x, z, shirt, back, swing, side) {
    const [sx, sy, s] = this.proj(x, 0, z);
    const h = 1.75 * s, w = h * .28;
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(sx, sy, w * .9, w * .25, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#f2f2f2'; rrect(sx - w * .38, sy - h * .42, w * .3, h * .42, w * .1); ctx.fill(); rrect(sx + w * .08, sy - h * .42, w * .3, h * .42, w * .1); ctx.fill();
    ctx.fillStyle = shirt; rrect(sx - w / 2, sy - h * .8, w, h * .45, w * .3); ctx.fill();
    ctx.fillStyle = '#f3c79b'; ctx.beginPath(); ctx.arc(sx, sy - h * .9, w * .42, 0, 7); ctx.fill();
    ctx.fillStyle = back ? '#3a2412' : '#3a2412'; ctx.beginPath(); ctx.arc(sx, sy - h * .93, w * .43, Math.PI * (back ? 0 : 1.05), Math.PI * (back ? 2 : 1.95)); ctx.fill();
    // racket arm
    const sw = swing > 0 ? 1 - swing / .35 : 0;
    const ang = (back ? 1 : -1) * side * (sw ? lerp(-1.6, 2.2, sw) : -.6);
    ctx.save(); ctx.translate(sx + side * w * .45, sy - h * .7); ctx.rotate(ang);
    ctx.strokeStyle = '#f3c79b'; ctx.lineWidth = w * .2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, h * .3); ctx.stroke();
    ctx.strokeStyle = '#10243f'; ctx.lineWidth = w * .12; ctx.beginPath(); ctx.moveTo(0, h * .3); ctx.lineTo(0, h * .46); ctx.stroke();
    ctx.lineWidth = w * .1; ctx.strokeStyle = '#e8503a'; ctx.beginPath(); ctx.ellipse(0, h * .6, w * .36, h * .14, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fill();
    ctx.restore(); ctx.lineCap = 'butt';
  },
  quad(pts, fill) {
    ctx.beginPath(); pts.forEach(([x, y, z], i) => { const p = this.proj(x, y, z); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
  },
  line(a, b2, w = 3) { const p = this.proj(...a), q = this.proj(...b2); ctx.lineWidth = Math.max(1.5, w * (p[2] + q[2]) / 200); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); },
  draw() {
    const c = this.cam();
    const g = ctx.createLinearGradient(0, 0, 0, c.hz); g.addColorStop(0, '#5fb4f0'); g.addColorStop(1, '#bfe3fa');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // stands with crowd
    const top = c.hz - H * .14;
    ctx.fillStyle = '#24476e'; ctx.fillRect(0, top, W, H * .16);
    const cols = ['#e8503a', '#ffd84a', '#fff', '#2fa35a', '#5fb4f0', '#f28a1d'];
    for (let y = top + 8; y < c.hz - 10; y += H * .022) for (let x = (y * 7) % 14; x < W; x += H * .02) { ctx.fillStyle = cols[((x * 3 + y * 5) | 0) % cols.length]; ctx.beginPath(); ctx.arc(x, y + Math.sin(performance.now() / 300 + x) * 1.2, H * .006, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#1d6b45'; ctx.fillRect(0, c.hz - H * .03, W, H * .035);
    // ground
    ctx.fillStyle = '#3f9a5f'; ctx.fillRect(0, c.hz, W, H);
    this.quad([[-7.5, 0, -6], [7.5, 0, -6], [7.5, 0, 30], [-7.5, 0, 30]], '#2f6fb0');
    this.quad([[-CT.hw, 0, 0], [CT.hw, 0, 0], [CT.hw, 0, CT.len], [-CT.hw, 0, CT.len]], '#3d82c7');
    ctx.strokeStyle = '#fff';
    const L = (a, b2) => this.line([a[0], 0, a[1]], [b2[0], 0, b2[1]], 6);
    L([-CT.hw, 0], [CT.hw, 0]); L([-CT.hw, CT.len], [CT.hw, CT.len]); L([-CT.hw, 0], [-CT.hw, CT.len]); L([CT.hw, 0], [CT.hw, CT.len]);
    L([-CT.hw, CT.net - 6.4], [CT.hw, CT.net - 6.4]); L([-CT.hw, CT.net + 6.4], [CT.hw, CT.net + 6.4]); L([0, CT.net - 6.4], [0, CT.net + 6.4]);
    // draw far→near: cpu, (ball if far), net, (ball if mid), me, (ball if behind me)
    const b = this.ball;
    const drawBall = () => {
      if (!b.live && this.state !== 'serve' && this.state !== 'cpuServe') return;
      const sh = this.proj(b.x, 0, b.z), p = this.proj(b.x, b.y, b.z), r = Math.max(5, .14 * p[2]);
      ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(sh[0], sh[1], r, r * .35, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#e6f24a'; ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7); ctx.fill();
      ctx.strokeStyle = '#9aa81a'; ctx.lineWidth = 1.5; ctx.stroke();
    };
    this.drawPlayer(this.cpu.x, this.cpu.z, '#e8503a', false, this.cpu.swing, -1);
    if (b.z > CT.net) drawBall();
    // net
    this.quad([[-5.3, 0, CT.net], [5.3, 0, CT.net], [5.3, 1.07, CT.net], [-5.3, 1.07, CT.net]], 'rgba(20,30,40,.55)');
    ctx.strokeStyle = 'rgba(255,255,255,.25)'; for (let x = -5.3; x <= 5.3; x += .35) this.line([x, 0, CT.net], [x, 1.07, CT.net], 1);
    ctx.strokeStyle = '#fff'; this.line([-5.3, 1.07, CT.net], [5.3, 1.07, CT.net], 8);
    ctx.strokeStyle = '#ddd'; this.line([-5.3, 0, CT.net], [-5.3, 1.07, CT.net], 10); this.line([5.3, 0, CT.net], [5.3, 1.07, CT.net], 10);
    if (b.z <= CT.net && b.z >= this.me.z) drawBall();
    this.drawPlayer(this.me.x, this.me.z, '#2f8fe0', true, this.me.swing, this.me.side);
    if (b.z < this.me.z) drawBall();
    drawFx();
    // scoreboard
    const sbw = H * .5, sx = (W - sbw) / 2;
    ctx.fillStyle = 'rgba(16,36,63,.88)'; rrect(sx, H * .025, sbw, H * .09, 18); ctx.fill();
    text('YOU', sx + sbw * .16, H * .07, H * .035, '#8fd0ff');
    text(this.score[0] + '  –  ' + this.score[1], W / 2, H * .07, H * .055, '#fff');
    text('CPU', sx + sbw * .84, H * .07, H * .035, '#ff9d8a');
    text('First to 7', W / 2, H * .14, H * .028, '#fff', 'center', 700, 6);
    if (this.state === 'serve') text(this.ball.tossing ? 'Swing!' : 'Press A (or swing) to toss the ball', W / 2, H * .3, H * .045, '#fff', 'center', 800, 8);
    if (this.msgT > 0) text(this.msg, W / 2, H * .36, H * .08, '#ffd84a', 'center', 800, 12);
    if (this.state === 'count') { countdown(this.t - .4); text('Swing as the ball reaches you. Early or late changes the angle.', W / 2, H * .62, H * .035, '#fff', 'center', 700, 8); }
    if (this.state === 'over') results(this.won ? 'You win!' : 'CPU wins', [this.score[0] + ' – ' + this.score[1], this.won ? 'Game, set, match' : 'Have another go'], this.isBest);
  }
};

// ================= WHIP: BOTTLE CRACK =================
const Whip = {
  enter() {
    const N = 26;
    Object.assign(this, { score: 0, time: 60, state: 'count', t: 3.4, cracks: 0, hits: 0, crack: null, cool: 0, targets: [], plateIn: 4, flash: null });
    this.N = N; this.rope = [];
    for (let i = 0; i < N; i++) this.rope.push({ x: W / 2, y: H + i * 5, px: W / 2, py: H + i * 5 });
    this.slots = [];
    for (let i = 0; i < 7; i++) this.slots.push({ x: W * (.16 + i * .113), y: H * .6, t: null, wait: rand(0, .6) });
    this.cans = []; this.canIn = 1.5;
  },
  seg() { return H * .05; },
  hand() { return { x: W / 2 + (inp.x - W / 2) * .35, y: H * 1.03 }; },
  press(k) {
    if (this.state === 'over') { if (k === 'a') this.enter(); else go(Menu); }
    else if (k === 'b') go(Menu);
  },
  swingStart() {
    if (this.state === 'over' || this.cool > 0) return;
    this.crack = { t: 0, x: inp.x, y: inp.y, hit: false };
    this.cool = .38; sfx.swoosh();
  },
  resolve(c) {
    const R = H * .07; let got = 0;
    sfx.crack(); buzz(30); this.cracks++;
    this.flash = { x: c.x, y: c.y, t: .18 };
    const hitAt = (x, y, r) => Math.hypot(x - c.x, y - c.y) < R + r;
    if (this.state !== 'play') return;
    for (const s of this.slots) if (s.t && hitAt(s.x, s.y - H * .05, H * .03)) {
      got++; this.score += 10; pop(s.x, s.y - H * .12, '+10');
      burst(s.x, s.y - H * .05, 22, ['#7fd18b', '#b9f0c2', '#3f8f4a', '#fff'], 700, 9); sfx.glass(); s.t = null; s.wait = rand(.8, 1.8);
    }
    for (const cn of this.cans) if (!cn.dead && hitAt(cn.x, cn.y, H * .03)) {
      got++; this.score += 20; pop(cn.x, cn.y - H * .07, '+20', '#ffd84a'); cn.dead = true; cn.vy = -900; cn.vx = rand(-300, 300); cn.vr = rand(-12, 12); sfx.tin();
    }
    for (const t of this.targets) if (!t.dead && hitAt(t.x, t.y, H * .035)) {
      got++; this.score += 30; pop(t.x, t.y - H * .07, '+30', '#ff9d8a', 52); t.dead = true;
      burst(t.x, t.y, 24, ['#f28a1d', '#ffb347', '#8b4a1a'], 800, 10); sfx.glass();
    }
    if (got) { this.hits++; if (got > 1) pop(c.x, c.y + H * .06, 'Double!', '#7ef0a4', 50); }
    else burst(c.x, c.y, 6, ['#fff', '#ffe9a8'], 250, 5, 300);
  },
  update(dt) {
    this.cool -= dt;
    if (this.state === 'count') { const bf = Math.ceil(this.t); this.t -= dt; if (Math.ceil(this.t) !== bf) sfx.beep(this.t <= 0); if (this.t <= 0) this.state = 'play'; }
    else if (this.state === 'play') {
      this.time -= dt;
      if (this.time <= 0) { this.time = 0; this.state = 'over'; sfx.cheer(); this.isBest = this.score > store.get('whip'); if (this.isBest) store.set('whip', this.score); }
      for (const s of this.slots) if (!s.t) { s.wait -= dt; if (s.wait <= 0) s.t = pick(['#3f9a4a', '#7a4a1a', '#2f7fb0']); }
      this.canIn -= dt;
      if (this.canIn <= 0) { const dir = Math.random() < .5 ? 1 : -1; this.cans.push({ x: dir > 0 ? -40 : W + 40, y: H * .352, vx: dir * rand(160, 280), vy: 0, r: 0, vr: 0, dead: false }); this.canIn = rand(1.6, 3); }
      this.plateIn -= dt;
      if (this.plateIn <= 0) { const dir = Math.random() < .5 ? 1 : -1; this.targets.push({ x: dir > 0 ? -30 : W + 30, y: H * .55, vx: dir * rand(W * .32, W * .45), vy: -rand(H * .9, H * 1.15), r: 0, dead: false }); this.plateIn = rand(2.5, 4.5); }
    }
    for (const cn of this.cans) { if (cn.dead) { cn.vy += 2600 * dt; cn.y += cn.vy * dt; cn.r += cn.vr * dt; } cn.x += cn.vx * dt; }
    this.cans = this.cans.filter(c => c.x > -80 && c.x < W + 80 && c.y < H + 80);
    for (const t of this.targets) { t.vy += H * .9 * dt; t.x += t.vx * dt; t.y += t.vy * dt; t.r += dt * 8; }
    this.targets = this.targets.filter(t => !t.dead && t.y < H + 60);
    if (this.flash) { this.flash.t -= dt; if (this.flash.t <= 0) this.flash = null; }
    // ---- rope (verlet) ----
    const rp = this.rope, N = this.N, seg = this.seg(), hd = this.hand();
    const dx = inp.x - hd.x, dy = inp.y - hd.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
    rp[0].x = hd.x; rp[0].y = hd.y; rp[1].x = hd.x + ux * seg * 1.6; rp[1].y = hd.y + uy * seg * 1.6;
    const g = 2200 * dt * dt;
    for (let i = 2; i < N; i++) {
      const p = rp[i], vx = (p.x - p.px) * .985, vy = (p.y - p.py) * .985;
      p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + g;
    }
    const c = this.crack;
    if (c) {
      c.t += dt;
      const T = .13, k = clamp(c.t / T, 0, 1);
      const ex = c.x - hd.x, ey = c.y - hd.y, nx = -ey, ny = ex, nl = Math.hypot(nx, ny) || 1;
      for (let i = 2; i < N; i++) {
        const u = i / (N - 1), reach = clamp(k * 1.25 - (1 - u) * .25, 0, 1);
        const wave = Math.sin((u - k) * 7) * (1 - k) * H * .08 * u;
        const tx = hd.x + ex * u * reach + nx / nl * wave, ty = hd.y + ey * u * reach + ny / nl * wave;
        rp[i].x = lerp(rp[i].x, tx, .55); rp[i].y = lerp(rp[i].y, ty, .55);
      }
      if (!c.hit && c.t >= T) { c.hit = true; this.resolve(c); }
      if (c.t > T + .05) this.crack = null;
    } else {
      // held loosely, drifting toward the aim
      // held loosely: rope rises toward the aim and curls over under its own weight
      const t = performance.now() / 1000, th0 = Math.atan2(uy, ux), end = ux >= 0 ? Math.PI / 2 : -1.5 * Math.PI;
      let cx = rp[1].x, cy = rp[1].y;
      for (let i = 2; i < N; i++) {
        const u = (i - 1) / (N - 2), th = th0 + (end - th0) * Math.pow(u, 1.6) * .85 + Math.sin(t * 2.2 - u * 5) * .08 * u;
        cx += Math.cos(th) * seg; cy += Math.sin(th) * seg;
        rp[i].x += (cx - rp[i].x) * .12; rp[i].y += (cy - rp[i].y) * .12;
      }
    }
    const segs = Math.max(seg, (c ? Math.hypot(c.x - hd.x, c.y - hd.y) / (N - 1) * 1.02 : seg));
    for (let it = 0; it < 10; it++) for (let i = 1; i < N - 1; i++) {
      const a = rp[i], b = rp[i + 1], ddx = b.x - a.x, ddy = b.y - a.y, d = Math.hypot(ddx, ddy) || 1, diff = (d - segs) / d;
      if (i === 1) { b.x -= ddx * diff; b.y -= ddy * diff; }
      else { a.x += ddx * diff * .5; a.y += ddy * diff * .5; b.x -= ddx * diff * .5; b.y -= ddy * diff * .5; }
    }
    for (let i = 2; i < N - 1; i++) { rp[i].x = rp[i].x * .5 + (rp[i - 1].x + rp[i + 1].x) * .25; rp[i].y = rp[i].y * .5 + (rp[i - 1].y + rp[i + 1].y) * .25; }
  },
  drawBg() {
    const g = ctx.createLinearGradient(0, 0, 0, H * .7);
    g.addColorStop(0, '#2b4a8a'); g.addColorStop(.55, '#e8705a'); g.addColorStop(1, '#ffc46b');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.arc(W * .22, H * .62, H * .12, 0, 7); ctx.fill();
    // mesas
    ctx.fillStyle = '#9c3f3a';
    ctx.beginPath(); ctx.moveTo(W * .48, H * .7); ctx.lineTo(W * .52, H * .46); ctx.lineTo(W * .7, H * .46); ctx.lineTo(W * .74, H * .7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(W * .78, H * .7); ctx.lineTo(W * .81, H * .53); ctx.lineTo(W * .9, H * .53); ctx.lineTo(W * .93, H * .7); ctx.fill();
    ctx.fillStyle = '#d98a4a'; ctx.fillRect(0, H * .66, W, H * .34);
    ctx.fillStyle = '#c4733a'; for (let i = 0; i < 30; i++) ctx.fillRect((i * 137) % W, H * (.72 + ((i * 53) % 25) / 100), 18, 4);
    // wire for cans
    ctx.strokeStyle = '#3a2412'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, H * .385); ctx.lineTo(W, H * .385); ctx.stroke();
    // fence
    ctx.fillStyle = '#7a4a22';
    for (let i = 0; i < 9; i++) rrect(W * (.1 + i * .1) - 10, H * .58, 20, H * .2, 4), ctx.fill();
    ctx.fillStyle = '#8f5a2c'; ctx.fillRect(W * .07, H * .6, W * .86, H * .035); ctx.fillRect(W * .07, H * .69, W * .86, H * .03);
  },
  draw(now) {
    this.drawBg();
    // bottles
    for (const s of this.slots) if (s.t) {
      const h = H * .1, w = h * .34, x = s.x, y = s.y;
      ctx.fillStyle = s.t; rrect(x - w / 2, y - h * .62, w, h * .62, w * .3); ctx.fill();
      rrect(x - w * .17, y - h, w * .34, h * .42, 4); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x - w * .3, y - h * .55, w * .15, h * .45);
      ctx.fillStyle = '#f2e6c8'; ctx.fillRect(x - w / 2, y - h * .45, w, h * .18);
    }
    // cans
    for (const cn of this.cans) {
      ctx.save(); ctx.translate(cn.x, cn.y); ctx.rotate(cn.r);
      const h = H * .065, w = h * .7;
      ctx.fillStyle = '#c9ced6'; rrect(-w / 2, -h / 2, w, h, 5); ctx.fill();
      ctx.fillStyle = '#e8503a'; ctx.fillRect(-w / 2, -h * .25, w, h * .5);
      ctx.fillStyle = '#fff'; ctx.fillRect(-w * .3, -h * .06, w * .6, h * .12);
      ctx.restore();
    }
    // clay plates
    for (const t of this.targets) {
      ctx.save(); ctx.translate(t.x, t.y);
      ctx.fillStyle = '#f28a1d'; ctx.beginPath(); ctx.ellipse(0, 0, H * .04, H * .04 * (.35 + .25 * Math.abs(Math.sin(t.r))), 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#8b4a1a'; ctx.lineWidth = 3; ctx.stroke();
      ctx.restore();
    }
    drawFx();
    // crack flash
    if (this.flash) {
      const f = this.flash, k = f.t / .18;
      ctx.strokeStyle = `rgba(255,255,255,${k})`; ctx.lineWidth = 4;
      for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + .3, r1 = H * .02, r2 = H * (.05 + (1 - k) * .06); ctx.beginPath(); ctx.moveTo(f.x + Math.cos(a) * r1, f.y + Math.sin(a) * r1); ctx.lineTo(f.x + Math.cos(a) * r2, f.y + Math.sin(a) * r2); ctx.stroke(); }
    }
    // rope
    const rp = this.rope, N = this.N;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = 1; i < N; i++) {
      ctx.strokeStyle = i < 3 ? '#2a170a' : '#5a3418';
      ctx.lineWidth = i < 3 ? H * .028 : lerp(H * .016, 3, i / N);
      ctx.beginPath(); ctx.moveTo(rp[i - 1].x, rp[i - 1].y); ctx.lineTo(rp[i].x, rp[i].y); ctx.stroke();
    }
    ctx.strokeStyle = '#d9b27a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(rp[N - 2].x, rp[N - 2].y); ctx.lineTo(rp[N - 1].x, rp[N - 1].y); ctx.stroke();
    ctx.lineCap = 'butt';
    // crosshair
    const R = H * .07;
    ctx.strokeStyle = 'rgba(16,36,63,.7)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(inp.x, inp.y, R, 0, 7); ctx.stroke();
    ctx.strokeStyle = this.cool > 0 ? 'rgba(255,255,255,.4)' : '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(inp.x, inp.y, R, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(inp.x - R * .4, inp.y); ctx.lineTo(inp.x + R * .4, inp.y); ctx.moveTo(inp.x, inp.y - R * .4); ctx.lineTo(inp.x, inp.y + R * .4); ctx.stroke();
    hudBox(W * .04, H * .06, 'Score', String(this.score));
    hudBox(W * .96, H * .06, 'Time', String(Math.ceil(this.time)), 'right');
    if (this.state === 'count') { countdown(this.t - .4); text('Aim with the circle, flick your wrist to crack', W / 2, H * .62, H * .04, '#fff', 'center', 700, 8); }
    if (this.state === 'over') results('Time!', [this.score + ' points', this.hits + ' of ' + this.cracks + ' cracks hit'], this.isBest);
  }
};

// ---------- scene control ----------
let scene = Menu;
function go(s) { scene = s; s.enter(); fx = []; pops = []; sfx.blip(); }
function start(id) { go({ sword: Sword, tennis: Tennis, whip: Whip }[id]); }

// ---------- lobby / networking ----------
const lobby = document.getElementById('lobby');
let lobbyShown = true;
function showLobby(v, msg = '') { lobbyShown = v; lobby.style.display = v ? 'grid' : 'none'; document.getElementById('err').textContent = msg; }
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const RELAYS = window.MQTT_URLS || ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
const RELAY_TOPIC = 'swing-tv-v1/';
let peer = null, code = '', mqs = [];
const relay = { on: false, last: 0, primary: -1, primaryLast: 0 };
const net = { direct: '–', relay: '–' };
function netDiag(k, v) {
  net[k] = v;
  const el = document.getElementById('net');
  if (el) el.textContent = 'Direct link: ' + net.direct + '  ·  Relay: ' + net.relay;
}
const linkUp = () => !!(inp.conn && inp.conn.open) || relay.on;
function phoneConnected(via) {
  if (inp.mode === 'phone') { if (via === 'direct') toast('Switched to direct connection'); return; }
  inp.mode = 'phone'; inp.needCal = true;
  showLobby(false); toast(via === 'direct' ? 'Controller connected' : 'Controller connected (via relay)');
  if (scene === Menu) Menu.enter();
}
function phoneLost() {
  if (linkUp()) return;
  inp.mode = null; setBtn('a', 0); setBtn('b', 0);
  showLobby(true, 'Controller disconnected — reconnect from the phone.');
}
// the relay has no "close" event, so silence means the phone is gone
setInterval(() => { if (relay.on && performance.now() - relay.last > 4000) { relay.on = false; relay.primary = -1; phoneLost(); } }, 1000);

function hostRelay() {
  mqs.forEach(c => { try { c.end(true); } catch (_) {} });
  mqs = [];
  if (!window.mqtt) { netDiag('relay', 'library failed to load'); return; }
  const myCode = code, state = RELAYS.map(() => 'connecting');
  const upd = () => { const ok = state.filter(x => x === 'up').length; netDiag('relay', ok ? ok + '/' + RELAYS.length + ' brokers up' : state.includes('connecting') ? 'connecting…' : 'unreachable'); };
  upd();
  RELAYS.forEach((url, i) => {
    const c = mqtt.connect(url, { clientId: 'swtv_' + Math.random().toString(16).slice(2, 10), clean: true, reconnectPeriod: 3000, connectTimeout: 8000, keepalive: 20 });
    mqs.push(c);
    c.on('connect', () => { state[i] = 'up'; upd(); c.subscribe(RELAY_TOPIC + myCode + '/up', { qos: 0 }); });
    c.on('offline', () => { state[i] = 'down'; upd(); });
    c.on('error', () => { state[i] = 'down'; upd(); });
    c.on('message', (t, payload) => {
      if (myCode !== code) return;
      if (inp.conn && inp.conn.open) return; // direct link wins
      const now = performance.now();
      // the phone publishes on every broker; take samples from one so they arrive in order,
      // and fail over to another broker if the primary goes quiet
      if (relay.primary !== i && now - relay.primaryLast < 600) {
        const m = payload.toString();
        if (m.indexOf('"t":"s"') !== -1) return;
        relay.last = now; onMsg(m); return;   // buttons/recenter from any broker
      }
      relay.primary = i; relay.primaryLast = relay.last = now;
      if (!relay.on) { relay.on = true; phoneConnected('relay'); }
      onMsg(payload.toString());
    });
  });
}
function host() {
  code = Array.from({ length: 4 }, () => pick(ALPHA.split(''))).join('');
  document.getElementById('code').textContent = code;
  const url = new URL('pad.html#' + code, location.href).href;
  document.getElementById('url').textContent = url.replace(/^https?:\/\//, '');
  const qr = document.getElementById('qr'); qr.innerHTML = '';
  if (window.QRCode) new QRCode(qr, { text: url, width: 320, height: 320, correctLevel: QRCode.CorrectLevel.M });
  else qr.textContent = 'QR unavailable — type the link';
  hostRelay();
  if (peer) { try { peer.destroy(); } catch (_) {} peer = null; }
  if (!window.Peer) { netDiag('direct', 'library failed to load'); return; }
  netDiag('direct', 'contacting pairing server…');
  peer = new Peer(PREFIX + code, window.PEER_OPTS || {});
  peer.on('open', () => netDiag('direct', 'ready'));
  peer.on('error', e => {
    if (e.type === 'unavailable-id') { host(); return; }
    netDiag('direct', { network: 'pairing server unreachable', 'server-error': 'pairing server error', 'browser-incompatible': 'not supported in this browser' }[e.type] || e.type);
  });
  peer.on('disconnected', () => { try { peer.reconnect(); } catch (_) {} });
  peer.on('connection', c => {
    c.on('open', () => {
      if (inp.conn && inp.conn !== c) try { inp.conn.close(); } catch (_) {}
      inp.conn = c; relay.on = false; relay.primary = -1;
      netDiag('direct', 'connected');
      phoneConnected('direct');
    });
    c.on('data', onMsg);
    c.on('close', () => { if (inp.conn === c) { inp.conn = null; phoneLost(); } });
  });
}
document.getElementById('mouse').addEventListener('click', () => { audio(); inp.mode = 'mouse'; showLobby(false); Menu.enter(); });
host();

// ---------- main loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (inp.mode === 'mouse') {
    const v = Math.hypot(inp.mx - inp.lastMx, inp.my - inp.lastMy) / Math.max(dt, .001);
    inp.speed = lerp(inp.speed, v * .45, .5);
    inp.lastMx = inp.mx; inp.lastMy = inp.my;
    inp.rx = inp.mx; inp.ry = inp.my;
  } else if (inp.mode === 'phone') {
    const k = PXDEG();
    inp.rx = W / 2 + wrap180(inp.yaw - inp.y0) * k;
    inp.ry = H / 2 - (inp.pitch - inp.p0) * k;
  }
  const tx = clamp(inp.rx, 10, W - 10), ty = clamp(inp.ry, 10, H - 10);
  const sm = inp.mode === 'mouse' ? 1 : Math.min(1, dt * 30);
  inp.x = lerp(inp.x, tx, sm); inp.y = lerp(inp.y, ty, sm);
  if (!lobbyShown) {
    swingUpdate(now);
    scene.update(dt, now / 1000);
    updateFx(dt);
  }
  ctx.save();
  if (shake > 0) ctx.translate(rand(-1, 1) * shake * 14, rand(-1, 1) * shake * 14);
  scene.draw(now / 1000);
  ctx.restore();
  if (scene === Menu) pointer('#ffd84a');
  if (toastT > 0) { ctx.globalAlpha = clamp(toastT, 0, 1); text(toastMsg, W / 2, H * .97, H * .03, '#7ef0a4', 'center', 700, 6); ctx.globalAlpha = 1; }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// test hook (used only for automated screenshots)
window.__swing = { inp, buzz, relay, start, go, Menu, Sword, Tennis, Whip, sw, get scene() { return scene; } };
}
