// Main menu: animated 3D backdrop with game cards on the HUD layer.
import { THREE, view, ctx, inp, sfx, go, games, text, rrect, pointer, store, rand, AC } from './core.js?v=14';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0e1640);
scene.fog = new THREE.Fog(0x0e1640, 8, 40);
const camera = new THREE.PerspectiveCamera(60, view.W / view.H, .1, 100);
camera.position.set(0, 0, 10);
scene.add(new THREE.HemisphereLight(0xb0c8ff, 0x1a0a40, 1));
const dl = new THREE.DirectionalLight(0xffffff, 1.2); dl.position.set(3, 5, 6); scene.add(dl);
const shapes = [];
const geos = [new THREE.IcosahedronGeometry(.8, 0), new THREE.TorusGeometry(.7, .22, 12, 32), new THREE.OctahedronGeometry(.8, 0), new THREE.BoxGeometry(1, 1, 1)];
const cols = [0xff2d78, 0x2de2ff, 0xffd84a, 0x7ef0a4, 0x9b7bff];
for (let i = 0; i < 26; i++) {
  const c = cols[i % cols.length];
  const m = new THREE.Mesh(geos[i % geos.length], new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .35, roughness: .4, metalness: .2, flatShading: true }));
  m.position.set(rand(-14, 14), rand(-8, 8), rand(-18, 2));
  m.userData = { r: new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)), f: rand(.2, .6), y: m.position.y };
  scene.add(m); shapes.push(m);
}

const GAMES = [
  { id: 'slash', name: 'Beat Slash', sub: 'Rhythm sword · co-op', c: '#ff2d78', c2: '#a8124a', how: 'Hold like a sword handle. Slash blocks to the music.' },
  { id: 'versus', name: 'Saber Versus', sub: '2 players', c: '#b8306a', c2: '#7a1a48', how: '2 phones. Split screen. Swing through the other player to score.' },
  { id: 'online', name: 'Online Versus', sub: 'vs a friend\u2019s TV', c: '#7a3ad8', c2: '#4a1a9a', how: 'Saber Versus against a friend on another TV, anywhere. Host or join with a code.' },
  { id: 'duel', name: 'Saber Duel', sub: 'Block & counter', c: '#2f7fd8', c2: '#1d4a9a', how: 'Hold like a sword handle. Block their strikes, then counter.' },
  { id: 'archery', name: 'Archery', sub: '3 ends + Rapid Fire', c: '#d8a020', c2: '#9a6a10', how: 'Point at the TV to aim. Hold A to draw, let go to shoot.' },
  { id: 'golf', name: 'Golf', sub: '3 holes', c: '#2f9a4a', c2: '#1d6a30', how: 'Phone pointing at the floor like a club. Swing right to left.' },
  { id: 'pong', name: 'Ping Pong', sub: 'First to 11', c: '#3a6ad8', c2: '#24449a', how: 'Hold it like a paddle, screen facing the TV. Swing your forearm.' },
  { id: 'fishing', name: 'Fishing', sub: '3 minutes', c: '#2fa8c8', c2: '#1d7088', how: 'Hold like a rod. Lift back and flick to cast, circle the stick to reel.' },
  { id: 'drums', name: 'Air Drums', sub: 'Rhythm or jam', c: '#e86a2a', c2: '#a8441a', how: 'Hold like a drumstick. Point at a drum and strike down. A = kick.' },
  { id: 'boxing', name: 'Boxing', sub: '3 rounds', c: '#d8302a', c2: '#9a1a14', how: 'Phone in your fist. Jab, hook, uppercut. Tilt to dodge, A to block.' },
  { id: 'whip', name: 'Whip', sub: 'Desert gallery', c: '#c88a2a', c2: '#8a5a14', how: 'Aim with the circle, then flick your wrist to crack the whip.' }
];
const BEST = {
  versus: () => 0, online: () => 0, slash: () => Math.max(store.get('slash-drive'), store.get('slash-rain'), store.get('slash-clock')), duel: () => store.get('duel'), archery: () => store.get('archery'),
  golf: () => store.get('golf') ? store.get('golf') + ' strokes' : 0, pong: () => store.get('pong'), fishing: () => store.get('fishing') ? store.get('fishing') + ' kg' : 0,
  drums: () => store.get('drums'), boxing: () => store.get('boxing'), whip: () => store.get('whip')
};

function drawIcon(id, x, y, s, t) {
  ctx.save(); ctx.translate(x, y);
  if (id === 'slash') {
    ctx.rotate(-.6 + Math.sin(t * 2) * .1);
    ctx.shadowColor = '#ff2d78'; ctx.shadowBlur = 24;
    ctx.fillStyle = '#ffe6ec'; ctx.fillRect(-s * .04, -s * 1.1, s * .08, s * 1.05);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#2a2a35'; ctx.fillRect(-s * .06, -s * .05, s * .12, s * .4);
    ctx.rotate(.6 - Math.sin(t * 2) * .1);
    ctx.fillStyle = '#fff'; ctx.fillRect(s * .25, -s * .5, s * .45, s * .45);
    ctx.fillStyle = '#ff2d78'; ctx.beginPath(); ctx.moveTo(s * .32, -s * .4); ctx.lineTo(s * .475, -s * .15); ctx.lineTo(s * .63, -s * .4); ctx.fill();
  } else if (id === 'tennis') {
    ctx.rotate(.5 + Math.sin(t * 2) * .1);
    ctx.lineWidth = s * .09; ctx.strokeStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(0, -s * .35, s * .36, s * .48, 0, 0, 7); ctx.stroke();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.6)';
    for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(i * s * .09, -s * .8); ctx.lineTo(i * s * .09, s * .1); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-s * .4, -s * .35 + i * s * .12); ctx.lineTo(s * .4, -s * .35 + i * s * .12); ctx.stroke(); }
    ctx.fillStyle = '#10243f'; ctx.fillRect(-s * .06, s * .1, s * .12, s * .5);
    ctx.rotate(-.5); ctx.fillStyle = '#e6f24a'; ctx.beginPath(); ctx.arc(s * .6, -s * .7, s * .14, 0, 7); ctx.fill();
  } else if (id === 'versus') {
    for (const [c, r, x] of [['#ff3a5a', -.55, -s * .28], ['#3fa9ff', .55, s * .28]]) {
      ctx.save(); ctx.translate(x, 0); ctx.rotate(r + Math.sin(t * 3 + r) * .08); ctx.shadowColor = c; ctx.shadowBlur = 18;
      ctx.fillStyle = '#fff'; ctx.fillRect(-s * .035, -s * 1.0, s * .07, s * .95); ctx.shadowBlur = 0;
      ctx.fillStyle = '#2a2a35'; ctx.fillRect(-s * .05, -s * .05, s * .1, s * .35); ctx.restore();
    }
    text('1 v 1', 0, s * .62, s * .26, '#fff', 'center', 800);
  } else if (id === 'online') {
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = s * .05;
    for (const r of [.35, .55, .75]) { ctx.beginPath(); ctx.arc(0, s * .1, s * r, -Math.PI * .75, -Math.PI * .25); ctx.stroke(); }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, s * .1, s * .09, 0, 7); ctx.fill();
    for (const [c, x, r] of [['#ff3a5a', -s * .55, -.4], ['#3fa9ff', s * .55, .4]]) { ctx.save(); ctx.translate(x, s * .3); ctx.rotate(r); ctx.shadowColor = c; ctx.shadowBlur = 14; ctx.fillStyle = '#fff'; ctx.fillRect(-s * .03, -s * .75, s * .06, s * .7); ctx.restore(); }
  } else if (id === 'duel') {
    for (const [c, r] of [['#3fa9ff', -.7], ['#ff3a3a', .7]]) {
      ctx.save(); ctx.rotate(r + Math.sin(t * 2) * .05); ctx.shadowColor = c; ctx.shadowBlur = 18;
      ctx.fillStyle = '#fff'; ctx.fillRect(-s * .035, -s * 1.0, s * .07, s * .95); ctx.shadowBlur = 0;
      ctx.fillStyle = '#2a2a35'; ctx.fillRect(-s * .05, -s * .05, s * .1, s * .35); ctx.restore();
    }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -s * .38, s * .06 + Math.abs(Math.sin(t * 4)) * s * .04, 0, 7); ctx.fill();
  } else if (id === 'archery') {
    for (const [i, c] of ['#ffffff', '#1a1a1a', '#2f7fd8', '#e8302a', '#ffd82a'].entries()) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, -s * .2, s * (.6 - i * .12), 0, 7); ctx.fill(); }
    ctx.strokeStyle = '#3a2412'; ctx.lineWidth = s * .05; ctx.beginPath(); ctx.moveTo(-s * .7, s * .4); ctx.lineTo(-s * .05, -s * .18); ctx.stroke();
    ctx.fillStyle = '#e8302a'; ctx.fillRect(-s * .78, s * .36, s * .14, s * .08);
  } else if (id === 'golf') {
    ctx.fillStyle = '#1d6a30'; ctx.beginPath(); ctx.ellipse(0, s * .45, s * .7, s * .18, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(s * .1, -s * .7, s * .04, s * 1.15);
    ctx.fillStyle = '#e8302a'; ctx.beginPath(); ctx.moveTo(s * .14, -s * .7); ctx.lineTo(s * .55, -s * .55 + Math.sin(t * 4) * s * .03); ctx.lineTo(s * .14, -s * .4); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-s * .35, s * .38, s * .09, 0, 7); ctx.fill();
  } else if (id === 'fishing') {
    ctx.strokeStyle = '#2a2a35'; ctx.lineWidth = s * .05; ctx.beginPath(); ctx.moveTo(-s * .6, s * .6); ctx.quadraticCurveTo(-s * .1, -s * .6, s * .5, -s * .8); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s * .5, -s * .8); ctx.lineTo(s * .5, s * .1 + Math.sin(t * 3) * s * .05); ctx.stroke();
    ctx.fillStyle = '#ffd84a'; ctx.beginPath(); ctx.ellipse(s * .5, s * .3 + Math.sin(t * 3) * s * .05, s * .3, s * .14, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(s * .78, s * .3); ctx.lineTo(s * .95, s * .18); ctx.lineTo(s * .95, s * .42); ctx.fill();
  } else if (id === 'drums') {
    ctx.fillStyle = '#8a1a2a'; ctx.fillRect(-s * .5, -s * .1, s, s * .45);
    ctx.fillStyle = '#f4efe6'; ctx.beginPath(); ctx.ellipse(0, -s * .1, s * .5, s * .14, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#e8c890'; ctx.lineWidth = s * .06; ctx.lineCap = 'round';
    const a1 = Math.sin(t * 6) * .25; ctx.beginPath(); ctx.moveTo(-s * .7, -s * .9 + a1 * s); ctx.lineTo(-s * .1, -s * .2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s * .7, -s * .9 - a1 * s); ctx.lineTo(s * .1, -s * .2); ctx.stroke();
  } else if (id === 'boxing') {
    ctx.rotate(Math.sin(t * 3) * .1);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(0, -s * .2, s * .45, s * .5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#e8302a'; ctx.beginPath(); ctx.ellipse(0, -s * .2, s * .4, s * .45, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-s * .38, -s * .05, s * .15, s * .2, -.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(-s * .32, s * .25, s * .64, s * .18);
  } else if (id === 'pong') {
    ctx.rotate(-.4 + Math.sin(t * 2.4) * .12);
    ctx.fillStyle = '#c89a5a'; ctx.fillRect(-s * .07, s * .1, s * .14, s * .45);
    ctx.fillStyle = '#d8233a'; ctx.beginPath(); ctx.ellipse(0, -s * .25, s * .4, s * .44, 0, 0, 7); ctx.fill();
    ctx.lineWidth = s * .04; ctx.strokeStyle = '#8a1424'; ctx.stroke();
    ctx.rotate(.4 - Math.sin(t * 2.4) * .12);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s * .55, -s * .75 + Math.abs(Math.sin(t * 3)) * s * .3, s * .1, 0, 7); ctx.fill();
  } else {
    ctx.lineCap = 'round'; ctx.strokeStyle = '#5a3418'; ctx.lineWidth = s * .06;
    ctx.beginPath(); ctx.moveTo(-s * .4, s * .55);
    for (let i = 0; i <= 20; i++) { const u = i / 20; ctx.lineTo(-s * .4 + u * s * 1.1, s * .55 - u * s * 1.3 + Math.sin(u * 9 + t * 4) * s * .12 * u); }
    ctx.stroke();
    ctx.fillStyle = '#3a2412'; ctx.fillRect(-s * .5, s * .45, s * .16, s * .36);
    ctx.fillStyle = '#fff'; const sx = s * .7, sy = -s * .75;
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.fillRect(sx + Math.cos(a) * s * .12 - 2, sy + Math.sin(a) * s * .12 - 2, 5, 5); }
  }
  ctx.restore();
}

export const Menu = {
  id: 'menu', scene, camera,
  enter() { this.hover = -1; this.t = 0; },
  rects() {
    const { W, H } = view, cols = 6, n = GAMES.length;
    const cw = Math.min(W * .9 / (cols + (cols - 1) * .1), H * .3), ch = cw * 1.12, gap = cw * .1;
    return GAMES.map((g, i) => {
      const row = i < cols ? 0 : 1, inRow = row ? n - cols : cols, col = row ? i - cols : i;
      const x0 = (W - (cw * inRow + gap * (inRow - 1))) / 2;
      return { x: x0 + col * (cw + gap), y: H * .27 + row * (ch + gap * 1.2), w: cw, h: ch };
    });
  },
  anim(dt, t) {
    for (const m of shapes) { m.rotation.x += m.userData.r.x * dt * .5; m.rotation.y += m.userData.r.y * dt * .5; m.position.y = m.userData.y + Math.sin(t * m.userData.f + m.position.x) * .6; }
    camera.position.x = Math.sin(t * .15) * 1.5; camera.lookAt(0, 0, -6);
  },
  idle(dt, t) { this.anim(dt, t); },
  update(dt, t) {
    this.t += dt; this.anim(dt, t);
    const rs = this.rects(); const h = rs.findIndex(r => inp.x > r.x && inp.x < r.x + r.w && inp.y > r.y && inp.y < r.y + r.h);
    if (h !== this.hover && h >= 0) sfx.blip();
    this.hover = h;
  },
  press(k) { if (k === 'a' && this.hover >= 0) go(games[GAMES[this.hover].id]); },
  draw2d(t) {
    const { W, H } = view;
    text('Swing!', W / 2, H * .11, H * .12, '#ffd84a', 'center', 800, 14);
    text('Point at a game and press A', W / 2, H * .2, H * .035, '#cfe0f5', 'center', 600, 6);
    const rs = this.rects();
    GAMES.forEach((gm, i) => {
      const r = rs[i], on = i === this.hover, s = on ? 1.06 : 1;
      ctx.save(); ctx.translate(r.x + r.w / 2, r.y + r.h / 2); ctx.scale(s, s); ctx.translate(-r.w / 2, -r.h / 2);
      ctx.fillStyle = gm.c2; rrect(0, 10, r.w, r.h, r.w * .1); ctx.fill();
      ctx.fillStyle = gm.c; rrect(0, 0, r.w, r.h, r.w * .1); ctx.fill();
      if (on) { ctx.lineWidth = 6; ctx.strokeStyle = '#fff'; rrect(0, 0, r.w, r.h, r.w * .1); ctx.stroke(); }
      drawIcon(gm.id, r.w / 2, r.h * .38, r.w * .3, this.t);
      text(gm.name, r.w / 2, r.h * .72, r.w * .14, '#fff');
      text(gm.sub, r.w / 2, r.h * .84, r.w * .075, 'rgba(255,255,255,.85)', 'center', 600);
      const b = BEST[gm.id] && BEST[gm.id](); if (b) text('Best ' + b.toLocaleString(), r.w / 2, r.h * .93, r.w * .06, 'rgba(255,255,255,.75)', 'center', 600);
      ctx.restore();
    });
    if (this.hover >= 0) text(GAMES[this.hover].how, W / 2, H * .935, H * .034, '#fff', 'center', 600, 6);
    else text(inp.mode === 'mouse' ? 'Mouse mode: move to aim, click = A, right-click = B, move fast = swing' : 'B goes back · tap Recenter on your phone if the cursor drifts', W / 2, H * .935, H * .03, '#8fb0d6', 'center', 600, 5);
    if (!AC || AC.state !== 'running') text('Click this screen once to turn on sound', W / 2, H * .975, H * .024, '#ffd84a', 'center', 600, 5);
    pointer('#ffd84a');
  }
};
