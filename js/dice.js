// Dice Dash: everyone gets the same target number and rolls at the same time. First to land on it wins the round.
// The skill: a gentle flick rolls small numbers, a hard flick rolls big ones.
import { THREE, view, ctx, inp, players, sfx, buzz, go, games, text, rrect, results, pop, toScreen, pointer, Particles, canvasTex, store, clamp, lerp, rand, fx, audio, tone, noise, PCOLORS } from './core.js?v=30';
import { glow, reflections, sky, motes, Rings, face, trees } from './look.js?v=30';
import { Flick } from './soccer.js?v=30';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), TW = .56, X0 = -5.6;      // tile spacing, x of the start tile
const LZ = [[0], [-.95, .95], [-1.7, 0, 1.7], [-2.4, -.8, .8, 2.4]];                          // lane z for 1..4 racers
const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xbfe2f4, 30, 90); const camera = new THREE.PerspectiveCamera(34, view.W / view.H, .1, 200);
sky(scene, { top: 0x3a8ee0, mid: 0x8ecbf2, low: 0xe6f6fb, sunDir: [-.4, .6, -.6], clouds: .55 }); reflections(scene, { top: 0x7ab8f0, mid: 0xe0f0fa, ground: 0x7ac05a, lampPower: 4, intensity: .5 });
scene.add(new THREE.HemisphereLight(0xffffff, 0x4a8a3a, .8)); const sun = new THREE.DirectionalLight(0xfff0d0, 1.9); sun.position.set(-5, 12, 7); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 6, bottom: -6, near: 1, far: 30 }); scene.add(sun);
{ const g = new THREE.Mesh(new THREE.CircleGeometry(80, 48), new THREE.MeshLambertMaterial({ color: 0xffffff, map: canvasTex(512, 512, c => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#4f9f3c' : '#5cae45'; c.fillRect(i * 64, 0, 64, 512); } for (let i = 0; i < 9000; i++) { c.fillStyle = Math.random() < .5 ? 'rgba(20,70,20,.16)' : 'rgba(210,255,140,.13)'; c.fillRect(rand(0, 512), rand(0, 512), 2, 5); } }, [16, 16]) })); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; scene.add(g); trees(scene, Array.from({ length: 34 }, (_, i) => [(i - 17) * 2.3 + rand(-.6, .6), -rand(9, 20), rand(.6, 1.1)]), { leaf: [0x3a9a4a, 0x9ad04a] }); motes(scene, 60, [-7, 7, .3, 4, -6, 4], { size: .04, opacity: .6 }); }
const rings = new Rings(scene, 8), dust = new Particles(scene, 200, false), conf = new Particles(scene, 300, true);

// dice: faces +x -x +y -y +z -z carry 3 4 1 6 2 5 (opposite faces add up to 7)
const FACE = [3, 4, 1, 6, 2, 5], NRM = { 3: V(1, 0, 0), 4: V(-1, 0, 0), 1: V(0, 1, 0), 6: V(0, -1, 0), 2: V(0, 0, 1), 5: V(0, 0, -1) };
function makeDie(col) {
  const mats = FACE.map(n => new THREE.MeshStandardMaterial({ roughness: .3, map: canvasTex(128, 128, c => { c.fillStyle = col; c.fillRect(0, 0, 128, 128); c.fillStyle = 'rgba(255,255,255,.12)'; c.beginPath(); c.roundRect ? c.roundRect(8, 8, 112, 112, 22) : c.rect(8, 8, 112, 112); c.fill(); c.fillStyle = '#fff'; const P = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]] }[n]; for (const [x, y] of P) { c.beginPath(); c.arc(32 + x * 32, 32 + y * 32, n === 1 ? 19 : 13, 0, 7); c.fill(); } }) }));
  const m = new THREE.Mesh(new THREE.BoxGeometry(.62, .62, .62), mats); m.castShadow = true; scene.add(m); return m;
}
function makePawn(col, robot) {
  const g = new THREE.Group(), b = new THREE.Group(); g.add(b); scene.add(g); const m = new THREE.MeshPhysicalMaterial({ color: robot ? 0xb8c0cc : col, roughness: .35, clearcoat: .6 }), c = new THREE.MeshStandardMaterial({ color: col, roughness: .5 }), add = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1, rz = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.z = rz; o.castShadow = true; b.add(o); return o; }, S = new THREE.SphereGeometry(1, 22, 16);
  add(S, m, 0, .27, 0, .24, .27, .22); const h = new THREE.Group(); h.position.y = .62; b.add(h); const hd = new THREE.Mesh(robot ? new THREE.BoxGeometry(.4, .34, .36) : new THREE.SphereGeometry(.21, 24, 18), m); hd.castShadow = true; h.add(hd); face(h, robot ? .2 : .21, { eye: 0x1a2a4a }); add(S, c, -.24, .32, .05, .07, .11, .07, -.5); add(S, c, .24, .32, .05, .07, .11, .07, .5); add(S, c, -.1, .04, .06, .1, .06, .13); add(S, c, .1, .04, .06, .1, .06, .13);
  if (robot) { add(new THREE.CylinderGeometry(.012, .012, .16, 8), c, 0, .86, 0); add(S, c, 0, .96, 0, .045, .045, .045); } else for (const s of [-1, 1]) add(S, m, s * .14, .84, -.02, .05, .13, .04, s * -.2); return { g, b };
}
const KIT = PCOLORS.map(c => ({ die: makeDie(c), pawn: makePawn(new THREE.Color(c).getHex(), false), bot: makePawn(new THREE.Color(c).getHex(), true) }));
// numbered tiles, drawn once per number and shared by the lanes
const tileG = new THREE.BoxGeometry(TW * .92, .12, .86), numTex = n => canvasTex(96, 144, c => { c.fillStyle = '#fff'; c.fillRect(0, 0, 96, 144); c.fillStyle = '#5a6a8a'; c.font = '800 46px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, 48, 112); }), TEX = {};
const MODES = [{ id: 'kids', name: 'Kids', sub: 'Reach or pass the target', col: '#5fd08a', lo: 14, hi: 20 }, { id: 'classic', name: 'Classic', sub: 'Land exactly on the target', col: '#ffb03a', lo: 16, hi: 22 }], WINS = 3;
// strength 0..1 → a die roll that leans towards 1 (gentle) or 6 (hard)
export function rollFor(q) { const c = 1 + 5 * clamp(q, 0, 1), w = [1, 2, 3, 4, 5, 6].map(n => Math.exp(-((n - c) ** 2) / 1.7)); let r = Math.random() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < 6; i++) if ((r -= w[i]) <= 0) return i + 1; return 6; }

export const Dice = {
  id: 'dice', scene, camera, swingOn: 1e9,
  howto: {
    title: 'Dice Dash', color: '#ffb03a', pose: 'remote', phone: 'Dice Dash: flick to roll. Gentle = small number, hard = big number!',
    lines: ['Everyone gets the same target number and rolls at the same time.', 'Flick the phone to roll your dice. Roll again as soon as you stop moving.', 'A gentle flick rolls small numbers. A hard flick rolls big ones.', 'First to land on the target wins a star. 3 stars wins the game.', 'Up to 4 phones. Playing alone? Robots join in.']
  },
  enter() { Object.assign(this, { state: 'setup', hover: -1, t: 0, R: [], tiles: this.tiles || [] }); this.fl = players.map((_, i) => new Flick(i, 125, .32)); this.wipe(); KIT.forEach(k => { k.die.visible = k.pawn.g.visible = k.bot.g.visible = false; }); this.look(1, 14, true); },
  begin() { audio(); },
  wipe() { (this.tiles || []).forEach(m => { scene.remove(m); m.material.dispose(); }); this.tiles = []; if (this.flag) { scene.remove(this.flag); this.flag.traverse(o => { if (o.isMesh) { o.geometry.dispose(); if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); } this.flag = null; },
  racers() { const h = [0, 1, 2, 3].filter(i => players[i].active); if (h.length > 1) return h.map(i => ({ i, bot: false })); const a = h.length ? h[0] : 0; return [{ i: a, bot: false }, ...[0, 1, 2, 3].filter(i => i !== a).slice(0, 2).map(i => ({ i, bot: true }))]; },
  start(m) { this.mode = MODES[m]; this.R = this.racers().map(r => ({ ...r, stars: 0 })); this.rnd = 0; this.round(); },
  onJoin(n) { if (this.state === 'setup' || this.state === 'over') return; const r = this.R.find(q => q.i === n); if (r) { r.bot = false; this.show(r); } else if (this.R.length < 4) this.late = true; pop(view.W / 2, view.H * .4, r ? 'Player ' + (n + 1) + ' takes over!' : 'Player ' + (n + 1) + ' joins next round', PCOLORS[n], 48); },
  onLeave(n) { const r = this.R.find(q => q.i === n); if (r && this.state !== 'over') { r.bot = true; r.wait = 2; this.show(r); } },
  show(r) { const k = KIT[r.i]; k.pawn.g.visible = !r.bot; k.bot.g.visible = r.bot; r.p = r.bot ? k.bot : k.pawn; k.die.visible = true; r.die = k.die; },
  round() {
    if (this.late) { this.late = false; for (const p of players) if (p.active && !this.R.some(r => r.i === p.n)) this.R.push({ i: p.n, bot: false, stars: 0 }); this.R.sort((a, b) => a.i - b.i); }
    this.rnd++; let T; do T = Math.round(rand(this.mode.lo, this.mode.hi)); while (T === this.T); this.T = T; this.wipe(); const L = LZ[this.R.length - 1]; KIT.forEach(k => { k.die.visible = k.pawn.g.visible = k.bot.g.visible = false; });
    this.R.forEach((r, l) => { Object.assign(r, { z: L[l], pos: 0, shown: 0, path: [], roll: null, last: 0, rolls: 0, wait: rand(.6, 1.4), hop: 0, ch: 0, mood: 0 }); this.show(r); this.rest(r); const col = new THREE.Color(PCOLORS[r.i]); for (let n = 0; n <= T; n++) { TEX[n] = TEX[n] || numTex(n || 'GO'); const end = n === T, m = new THREE.Mesh(tileG, new THREE.MeshLambertMaterial({ map: TEX[n], color: end ? 0xffd84a : col.clone().lerp(new THREE.Color(0xffffff), n % 2 ? .22 : .5) })); m.position.set(this.x(n), end ? .1 : .06, r.z); m.receiveShadow = true; scene.add(m); this.tiles.push(m); } });
    const f = this.flag = new THREE.Group(), wd = L.length > 1 ? L[L.length - 1] - L[0] + 1.1 : 1.1; for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 2, 10), new THREE.MeshStandardMaterial({ color: 0xffffff })); p.position.set(0, 1, s * wd / 2); f.add(p); } const b = new THREE.Mesh(new THREE.PlaneGeometry(wd, .55), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: canvasTex(512, 96, (c, w, h) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 3; j++) { c.fillStyle = (i + j) % 2 ? '#fff' : '#20243a'; c.fillRect(i * 32, j * 32, 32, 32); } }) })); b.rotation.y = -Math.PI / 2; b.position.y = 1.85; f.add(b); f.position.x = this.x(T) + TW * .75; scene.add(f);
    this.look(this.R.length, T); this.state = 'show'; this.t = 2.9; this.fl.forEach(q => { q.s = null; q.rest = .4; }); this.R.forEach(r => !r.bot && players[r.i].send({ t: 'hint', text: 'Target ' + T + '! Flick to roll. Gentle = small, hard = big' }));
  },
  x(n) { return X0 + n * TW; },
  rest(r) { r.die.position.set(X0 - 1.15, .31, r.z); if (!r.last) r.die.quaternion.setFromUnitVectors(NRM[6], UP); },
  look(n, T, snap) { const x0 = X0 - 1.7, x1 = this.x(T) + 1.1, c = (x0 + x1) / 2, half = (x1 - x0) / 2, tan = Math.tan(17 * Math.PI / 180), d = Math.max(half / (tan * camera.aspect) * (1.03 + n * .035), 10.5 + n * .6); this.cv = [V(c, d * .5, d * .87), V(c, .3, -.15)]; if (snap || !this.cp) { this.cp = this.cv[0].clone(); this.cl = this.cv[1].clone(); } },
  // ---- rolling ----
  press(k) {
    if (this.state === 'over') { if (this.t > .9) k === 'a' ? this.start(MODES.indexOf(this.mode)) : go(games.menu); return; } if (k === 'b') { this.state === 'setup' ? go(games.menu) : this.enter(); return; } if (k !== 'a') return;
    if (this.state === 'setup') { if (this.hover >= 0) this.start(this.hover); return; } this.charge(0, true);
  },
  release(k) { if (k === 'a') this.charge(0, false); },
  pressP(n, k) { if (k === 'a') this.charge(n, true); }, releaseP(n, k) { if (k === 'a') this.charge(n, false); },
  charge(n, on) { const r = this.R.find(q => q.i === n && !q.bot); if (!r) return; if (on) { r.hold = this.free(r) ? .001 : 0; } else if (r.hold) { const q = this.meter(r); r.hold = 0; this.roll(r, q); } },      // holding A swings the strength meter back and forth
  meter(r) { return .5 - .5 * Math.cos(r.hold * 2.6); },
  swipe(q) { const r = this.R.find(r => r.i === 0 && !r.bot); if (r) this.roll(r, q); },                       // phone only: strength measured from the finger
  free(r) { return this.state === 'race' && !r.roll && !r.path.length; },
  roll(r, q) { if (!this.free(r)) return; const n = rollFor(q), d = r.die; r.q = q; r.roll = { n, t: 0, T: .72 + q * .22, from: V(X0 - 2.6, .9 + q * .7, r.z + rand(-.1, .1)), spin: V(rand(-1, 1), rand(-.4, .4), -1.4).normalize(), turns: 9 + q * 12, end: new THREE.Quaternion().setFromAxisAngle(UP, rand(-.35, .35)).multiply(new THREE.Quaternion().setFromUnitVectors(NRM[n], UP)) }; r.rolls++; noise(.12, { f: 1800, vol: .12 + q * .15 }); if (!r.bot) buzz(18 + q * 40, r.i); },
  settle(r) {
    const n = r.roll.n, need = this.T - r.pos; r.roll = null; r.last = n; r.lastT = .9; const kids = this.mode.id === 'kids', to = r.pos + n; r.path = []; for (let i = 1; i <= n; i++) { const v = r.pos + i; r.path.push(v <= this.T ? v : kids ? this.T : 2 * this.T - v); } if (kids && to > this.T) r.path = r.path.slice(0, need); r.over = !kids && to > this.T; r.pos = r.path[r.path.length - 1]; r.hop = 0; r.fromN = r.shown; tone(300 + n * 70, .1, { vol: .18, type: 'triangle' }); if (!r.bot) buzz(25, r.i);
  },
  win(r) { r.stars++; this.state = 'won'; this.t = 2.8; this.w = r; r.mood = 1; sfx.cheer(); fx.hit(.8, { stop: .06 }); if (!r.bot) buzz(350, r.i); const x = this.x(this.T); for (let i = 0; i < 4; i++) conf.spawn(V(x + rand(-.4, .4), 1.6, r.z + rand(-.4, .4)), 45, [PCOLORS[r.i], '#ffd84a', '#ffffff', '#5fd08a'], 3.6, .05, -3, 2); rings.spawn(V(x, .2, r.z), { color: 0xffd84a, r: 1.6, d: .6, flat: true }); },
  update(dt, t) {
    this.t += this.state === 'over' ? dt : -dt; const f = this.fl.map(q => q.update(dt)); rings.update(dt); dust.update(dt); conf.update(dt); const k = 1 - Math.exp(-dt * 3); this.cp.lerp(this.cv[0], k); this.cl.lerp(this.cv[1], k); camera.position.copy(this.cp); camera.lookAt(this.cl);
    if (this.state === 'setup') { const i = this.cards().findIndex(c => inp.x > c.x && inp.x < c.x + c.w && inp.y > c.y && inp.y < c.y + c.h); if (i !== this.hover && i >= 0) sfx.blip(); this.hover = i; return; }
    if (this.state === 'show') { const c = Math.ceil(this.t); if (c !== this.tick && this.t < 1.6 && c > 0) tone(520, .1, { vol: .2 }); this.tick = c; if (this.t <= 0) { this.state = 'race'; tone(1040, .3, { vol: .25 }); } }
    for (const r of this.R) {
      if (r.hold) r.hold += dt; r.lastT = (r.lastT || 0) - dt;
      if (this.state === 'race') { if (!r.bot && f[r.i] && !(inp.touch && !r.i)) this.roll(r, clamp((f[r.i].peak - 170) / 600, 0, 1)); if (r.bot && this.free(r) && (r.wait -= dt) <= 0) { const nd = this.T - r.pos, slow = this.mode.id === 'kids' ? 1.5 : 1; this.roll(r, clamp((clamp(nd, 1, 6) - 1) / 5 + rand(-.28, .28), 0, 1)); r.wait = rand(.55, 1.5) * slow; } }
      const d = r.die, q = r.roll; if (q) { q.t += dt / q.T; const u = Math.min(1, q.t), e = 1 - Math.pow(1 - u, 2.2), b = Math.abs(Math.cos(Math.pow(u, .8) * Math.PI * 2.5)) * Math.pow(1 - u, 1.4); d.position.set(lerp(q.from.x, X0 - 1.15, e), .31 + b * q.from.y * 1.3, lerp(q.from.z, r.z, e)); const h = Math.floor(Math.pow(u, .8) * 2.5 + .5); if (h !== q.h) { q.h = h; if (h) { noise(.04, { f: 900, vol: .22 * (1 - u) + .06 }); dust.spawn(V(d.position.x, .1, d.position.z), 3, ['#ffffff'], .8, .03, -2, .3); } } d.quaternion.setFromAxisAngle(q.spin, (1 - e) * q.turns).multiply(q.end); if (u >= 1) this.settle(r); }
      const P = r.p; if (r.path.length) { r.hop += dt / .13; const n = r.path[0], u = Math.min(1, r.hop); r.shown = lerp(r.fromN, n, u); P.b.position.y = Math.sin(u * Math.PI) * .34; P.b.scale.set(1 - Math.sin(u * Math.PI) * .08, 1 + Math.sin(u * Math.PI) * .14, 1); if (u >= 1) { r.path.shift(); r.fromN = r.shown = n; r.hop = 0; tone(420 + n * 26, .06, { vol: .13, type: 'triangle' }); if (!r.path.length) { P.b.position.y = 0; P.b.scale.set(1, 1, 1); if (r.pos === this.T && this.state === 'race') this.win(r); else if (r.over) { r.over = false; const s = toScreen(V(this.x(r.pos), 1.2, r.z), camera); pop(s.x, s.y, 'Too far! Back you go', '#ffb0a0', 32); if (!r.bot) buzz(90, r.i); tone(220, .2, { vol: .2, f2: 130 }); } } } }
      else if (this.state === 'won' || this.state === 'over') P.b.position.y = r === this.w ? Math.abs(Math.sin(t * 7)) * .5 : 0; else P.b.position.y = Math.abs(Math.sin(t * 3 + r.i)) * .02; P.g.position.set(this.x(r.shown), .12, r.z); P.g.rotation.y = r === this.w && this.state === 'won' ? t * 6 : .35;
    }
    if (this.state === 'won' && this.t <= 0) { if (this.w.stars >= WINS) { this.state = 'over'; this.t = 0; sfx.cheer(); const w = this.w, hu = this.R.filter(r => !r.bot).length === 1, me = this.R.find(r => !r.bot), won = !w.bot; if (hu && won) store.set('dice', store.get('dice') + 1); this.over = { title: hu ? (won ? 'You win!' : 'The robot wins!') : 'Player ' + (w.i + 1) + ' wins!', lines: [...this.R].sort((a, b) => b.stars - a.stars).map(r => this.name(r) + '  ' + '★'.repeat(r.stars) + '☆'.repeat(WINS - r.stars)), col: PCOLORS[w.i] }; } else this.round(); }
  },
  name(r) { return r.bot ? 'Robot ' + (r.i + 1) : this.R.filter(q => !q.bot).length === 1 ? 'You' : 'Player ' + (r.i + 1); },
  cards() { const { W, H } = view, w = W * .32, g = W * .04; return MODES.map((_, i) => ({ x: W / 2 - w - g / 2 + i * (w + g), y: H * .38, w, h: H * .3 })); },
  draw2d(t) {
    const { W, H } = view;
    if (this.state === 'setup') {
      ctx.fillStyle = 'rgba(20,50,90,.5)'; ctx.fillRect(0, 0, W, H); text('Dice Dash', W / 2, H * .15, H * .12, '#ffd84a', 'center', 800, 13); text('Point and press A', W / 2, H * .28, H * .04, '#fff', 'center', 700, 6); this.cards().forEach((c, i) => { const m = MODES[i], on = i === this.hover; ctx.fillStyle = on ? 'rgba(24,60,110,.97)' : 'rgba(18,44,84,.88)'; rrect(c.x, c.y, c.w, c.h, 24); ctx.fill(); ctx.lineWidth = on ? 7 : 3; ctx.strokeStyle = m.col; rrect(c.x, c.y, c.w, c.h, 24); ctx.stroke(); text(m.name, c.x + c.w / 2, c.y + c.h * .42, c.h * .32, '#fff', 'center', 800); text(m.sub, c.x + c.w / 2, c.y + c.h * .76, c.h * .125, m.col, 'center', 700); });
      const n = players.filter(p => p.active).length; text(n > 1 ? n + ' players ready' : 'Playing alone: two robots will race you. More phones can join with the code on the main menu', W / 2, H * .8, H * .032, '#fff', 'center', 700, 6); const act = this.racers(); act.forEach((r, i) => { ctx.fillStyle = PCOLORS[r.i]; ctx.beginPath(); ctx.arc(W / 2 + (i - (act.length - 1) / 2) * H * .07, H * .88, H * .022, 0, 7); ctx.fill(); }); pointer('#ffd84a'); return;
    }
    if (this.state === 'over') { results(this.over.title, this.over.lines, false, this.over.col); return; }
    // the target, always on show
    ctx.fillStyle = 'rgba(14,36,72,.88)'; rrect(W / 2 - H * .17, H * .02, H * .34, H * .13, 18); ctx.fill(); text('Target', W / 2 - H * .075, H * .086, H * .036, '#cfe4ff', 'center', 700); text(String(this.T), W / 2 + H * .075, H * .088, H * .1, '#ffd84a', 'center', 800);
    // one card per racer
    const n = this.R.length, w = Math.min(W * (inp.touch ? .205 : .235), W * .94 / n - W * .01), h = H * .165, y = H * .815; this.R.forEach((r, i) => {
      const x = W / 2 + (i - (n - 1) / 2) * (w + W * .01) - w / 2, c = PCOLORS[r.i], need = this.T - r.pos, idle = this.free(r); ctx.fillStyle = 'rgba(14,30,62,.88)'; rrect(x, y, w, h, 16); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = c; rrect(x, y, w, h, 16); ctx.stroke(); text(this.name(r), x + w * .05, y + h * .19, h * .19, c, 'left', 800); for (let s = 0; s < WINS; s++) text(s < r.stars ? '★' : '☆', x + w * .95 - (WINS - 1 - s) * h * .2, y + h * .2, h * .2, '#ffd84a', 'center', 800);
      text(String(r.pos), x + w * .05, y + h * .55, h * .42, '#fff', 'left', 800); text(need ? need + ' to go' : 'Done!', x + w * .95, y + h * .55, h * .23, need <= 6 ? '#ffd84a' : '#cfe4ff', 'right', 800);
      // strength meter: soft … hard, with the last roll (or the swinging charge) marked
      const mx = x + w * .05, mw = w * .9, my = y + h * .78, g = ctx.createLinearGradient(mx, 0, mx + mw, 0); g.addColorStop(0, '#5fd08a'); g.addColorStop(.5, '#ffd84a'); g.addColorStop(1, '#ff5a4a'); ctx.fillStyle = g; rrect(mx, my, mw, h * .14, 6); ctx.fill(); for (let q = 1; q <= 6; q++) text(String(q), mx + mw * (.06 + (q - 1) / 5 * .88), my + h * .075, h * .12, 'rgba(20,30,50,.85)', 'center', 800); const v = r.hold ? this.meter(r) : r.q; if (v != null && (r.hold || r.roll || r.lastT > 0)) { ctx.fillStyle = '#fff'; ctx.strokeStyle = '#10243f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(mx + mw * (.06 + v * .88), my + h * .07, h * .1, 0, 7); ctx.fill(); ctx.stroke(); }
      if (this.state === 'race' && !r.bot && idle && r.rolls < 3) { const s = toScreen(V(X0 - 1.15, 1.25, r.z), camera); text('Flick!', Math.max(s.x, W * .035), s.y + Math.sin(t * 8) * 5, H * .036, '#fff', 'center', 800, 7); }
      if (r.lastT > 0 && r.last && !r.roll) { const s = toScreen(V(this.x(r.shown), 1.35, r.z), camera); text('+' + r.last, s.x, s.y, H * .055, '#fff', 'center', 800, 9); }
    });
    if (this.state === 'show') { text(this.t > 1.6 ? 'Get to' : 'Get to ' + this.T, W / 2, H * .32, H * .07, '#fff', 'center', 800, 10); if (this.t > 1.6) { const s = 1 + Math.max(0, this.t - 2.5) * 2; text(String(this.T), W / 2, H * .5, H * .26 * s, '#ffd84a', 'center', 800, 20); } else text(String(Math.ceil(this.t / .55)), W / 2, H * .5, H * .2, '#ffd84a', 'center', 800, 16); }
    if (this.state === 'race' && this.rnd === 1) text('Gentle flick = small number · Hard flick = big number', W / 2, H * .2, H * .036, '#fff', 'center', 800, 7);
    if (this.state === 'won') { const w = this.w; text(this.name(w) + ' got it!', W / 2, H * .34, H * .11, PCOLORS[w.i], 'center', 800, 14); text('★', W / 2, H * .5, H * .14, '#ffd84a', 'center', 800, 12); }
  }
};
glow(Dice, { strength: .06, radius: .3, threshold: 1.4, vignette: .2, sat: 1.12 });
