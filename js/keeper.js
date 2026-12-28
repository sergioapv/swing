// Goalkeeper: you're in goal and your gloves go where you point the phone. Two phones: a penalty shootout.
import { THREE, view, ctx, inp, players, sfx, buzz, go, games, text, results, pop, toScreen, Particles, store, clamp, lerp, rand, pick, fx, audio, tone, plate, keycap, fit, PCOLORS } from './core.js?v=39';
import { glow, Rings } from './look.js?v=39';
import { loadModel } from './assets.js?v=39';
import { Flick } from './soccer.js?v=39';
import { V, G, stadium, pitchTex, pitch, boards, Goal, makeBall, makePlayer, ambience, roar, chant, whistle, thump } from './stadium.js?v=39';

const GW = 5.6, GH = 2.3, HZ = -.3, X0 = GW / 2 - .2;       // goal at z = 0, the pitch is towards -z
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, view.W / view.H, .05, 400);
const arena = stadium(scene, { evening: true, a: 25, b: 26.5, z: -20, home: 0xf07a1a, away: 0x2a7ae0 }); arena.sun.position.set(-19, 25, -14); arena.sun.target.position.set(0, 0, -8); arena.box(-14, 14, 15, -14);
{
  const t = pitchTex((c, w, h) => { const s = w / 64, x = v => (v / 64 + .5) * w, y = v => h - v * h / 60; for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? '#3f9a34' : '#56b244'; c.fillRect(0, y(i * 5 + 5), w, h / 12 + 1); } c.fillStyle = c.strokeStyle; c.lineWidth = .12 * s; const box = (a, b) => c.strokeRect(x(-a), y(b), 2 * a * s, b * h / 60); c.beginPath(); c.moveTo(x(-21), y(40)); c.lineTo(x(-21), y(.06)); c.lineTo(x(21), y(.06)); c.lineTo(x(21), y(40)); c.stroke(); box(5, 4); box(11, 13.5); c.beginPath(); c.arc(x(0), y(9), 8, 0, 7); c.fill(); c.beginPath(); c.ellipse(x(0), y(9), 7.5 * s, 7.5 * h / 60, 0, Math.PI + .64, -.64); c.stroke(); c.beginPath(); c.ellipse(x(0), y(34), 8 * s, 8 * h / 60, 0, 0, 7); c.stroke(); c.beginPath(); c.moveTo(x(-21), y(34)); c.lineTo(x(21), y(34)); c.stroke(); }, 1, 2048, 2048);
  pitch(scene, t, 64, 60, -30, [[0, -.5, 2.6], [0, -9, 1.5], [0, -34, 2]]); boards(scene, [[44, 0, 4.7, Math.PI], [44, 0, -43.6, 0], [46, -23, -19.5, Math.PI / 2], [46, 23, -19.5, -Math.PI / 2]]);
}
const goal = new Goal(scene, GW, GH, 1.5, .5); goal.g.rotation.y = Math.PI;
const ballM = makeBall(scene, .15), rings = new Rings(scene, 6), dust = new Particles(scene, 200, false), spark = new Particles(scene, 200, true), trail = new Particles(scene, 200, true), confetti = new Particles(scene, 300, true);
// the strikers you face, one per wave; each has favourite shots and a habit
const STRIKERS = [
  { name: 'Nuno Straight', say: 'Honest shots, no tricks', col: '#6ad0ff', kinds: ['pen', 'long'], tic: 0, mood: 0, kit: { shirt: 0x2a9ad8, sleeve: 0xf4f6fa, shorts: 0xf4f6fa, sock: 0x2a9ad8, num: 8, look: 0, skin: 0xdc9f72 } },
  { name: 'Rita Rocket', say: 'Low, hard and fast', col: '#ff9a5a', kinds: ['pen', 'long', 'low'], tic: 1, mood: 3, kit: { shirt: 0xe8482a, sleeve: 0x2a1a2a, shorts: 0x2a1a2a, sock: 0xe8482a, num: 9, look: 2, skin: 0xf0bd94 } },
  { name: 'Caro Curve', say: 'Bends it round anything', col: '#c99aff', kinds: ['long', 'curl', 'low'], tic: 3, mood: 1, kit: { shirt: 0x7a3ad0, sleeve: 0xffd84a, shorts: 0x2c1060, sock: 0xffd84a, trim: 0xffd84a, num: 7, look: 1, skin: 0x8a5634 } },
  { name: 'Big Bento', say: 'Loves a free kick', col: '#7ae0a0', kinds: ['curl', 'free', 'close'], tic: 2, mood: 2, kit: { shirt: 0x1f8a4a, sleeve: 0xf4f4f0, stripes: 0xf4f4f0, shorts: 0x10301c, sock: 0x1f8a4a, num: 4, look: 0, skin: 0x5c3620 }, big: 1.1 },
  { name: 'Tico Chip', say: 'Cheeky. Watch the chip!', col: '#ff8ac8', kinds: ['free', 'curl', 'chip', 'close'], tic: 1, mood: 1, kit: { shirt: 0xf04a9a, sleeve: 0xf04a9a, shorts: 0xf4f4f0, sock: 0xf04a9a, num: 11, look: 1, skin: 0xb97a4e }, big: .93 },
  { name: 'Captain Comet', say: 'Can do everything', col: '#ffd84a', kinds: ['free', 'curl', 'chip', 'close', 'low', 'long'], tic: 2, mood: 2, kit: { shirt: 0x18182a, sleeve: 0xf0b820, shorts: 0x18181f, sock: 0xf0b820, trim: 0xffd84a, num: 10, look: 2, skin: 0xb97a4e } }
];
STRIKERS.forEach(s => { s.m = makePlayer(scene, s.kit); if (s.big) s.m.g.scale.setScalar(s.big); s.m.g.visible = s.m.shd.visible = false; });
const blue = makePlayer(scene, { shirt: 0x2a7ae0, sleeve: 0xf4f6fa, shorts: 0xf4f6fa, sock: 0x2a7ae0, num: 9, look: 1 }), red = makePlayer(scene, { shirt: 0xe0263a, sleeve: 0xf4f6fa, shorts: 0x20243a, sock: 0xe0263a, num: 10, look: 0 }), body = [0, 1].map(i => makePlayer(scene, { shirt: i ? 0x3fa9ff : 0xf07a1a, shorts: 0x18181f, sock: i ? 0x3fa9ff : 0xf07a1a, gk: true, num: 1 })), wall = [0, 1, 2].map(i => makePlayer(scene, { shirt: 0xf4d21f, sleeve: 0x20243a, shorts: 0x20243a, sock: 0xf4d21f, num: i + 2, look: i }));
const show = (p, on) => { p.g.visible = p.shd.visible = on; };
// your gloves (tools/models/soccer.py), backs towards you
const GS = 1.42, gsrc = await loadModel('soccer/glove.glb'), gloves = [-1, 1].map(s => { const g = new THREE.Group(), m = gsrc.clone(true); m.scale.x *= -s; g.add(m); g.scale.setScalar(GS); m.traverse(o => { if (o.name === 'fing') g.f = o; if (o.isMesh) o.castShadow = false; }); g.f = g.f || new THREE.Group(); scene.add(g); return g; });
const sleeves = [0, 1].map(() => { const g = new THREE.LatheGeometry([[.082, .5], [.094, .47], [.09, .3], [.105, .1], [.118, -.1], [.125, -.5]].map(p => new THREE.Vector2(...p)), 18), n = g.attributes.position, c = new Float32Array(n.count * 3), a = new THREE.Color(0xf07a1a), b = new THREE.Color(0x1a2450); for (let i = 0; i < n.count; i++) (n.getY(i) > .45 ? b : a).toArray(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: THREE.DoubleSide })); scene.add(m); return m; });
const spot = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 40), new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, depthTest: false, side: THREE.DoubleSide })); scene.add(spot);
const KINDS = { pen: 'Penalty', long: 'Long shot', curl: 'Curler', free: 'Free kick', chip: 'Chip', close: 'Close range', low: 'Skidder' }, T3 = V(0, 0, 0), T4 = V(0, 0, 0), UP = V(0, 1, 0);
const hyp = Math.hypot, D = Math.PI / 180, ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

export const Keeper = {
  id: 'keeper', scene, camera, swingOn: 1e9,
  howto: {
    title: 'Goalkeeper', color: '#d8f43a', pose: 'remote',
    phone: 'Goalkeeper: your gloves go where you point. Press A just as the ball arrives to catch it.',
    lines: [
      'Point the phone at the TV. Your gloves go exactly where you point.',
      'Get them in the way of the ball. Turn the phone sideways and your gloves turn too.',
      'Press A just as the ball arrives to catch it cleanly for bonus points.',
      'Three saves in a row doubles your points, six triples them. Five goals against you and it’s over.',
      'Two phones connected? It’s a penalty shootout: take turns to shoot and save.'
    ]
  },
  enter() { Object.assign(this, { state: 'wait', t: 0, bp: V(0, .15, -11), bv: V(0, 0, 0), fl: [new Flick(0), new Flick(1)], hands: V(0, 1.1, HZ), cx: 0, cy: 0, lean: 0, clock: 0, mode: 0, free: false }); confetti.clear(); this.setup(); },
  begin() { audio(); ambience(true); this.setup(); },
  exit() { ambience(false); },
  onJoin(n) { if (n === 1 && this.state !== 'over') { this.setup(); pop(view.W / 2, view.H * .4, 'Player 2 joins: penalties!', PCOLORS[1], 56); } },
  onLeave(n) { if (n === 1) this.setup(); },
  setup() {
    this.duo = !!players[1].active; Object.assign(this, { score: 0, streak: 0, best: false, saves: 0, caught: 0, goals: 0, wave: 0, n: 0, marks: [[], []], turn: 0, holdT: 0, aT: -9, over: null, top: null, rep: null, inNet: false, sayT: 0 });
    wall.forEach(p => { p.jump = p.sad = 0; show(p, false); }); show(red, this.duo); show(blue, false); [...body, red, blue, ...STRIKERS.map(s => s.m)].forEach(p => { p.cheer = p.sad = p.kick = p.dive = p.ready = 0; }); body.forEach(b => show(b, false)); STRIKERS.forEach(s => show(s.m, false)); this.view();
    if (this.duo) { arena.board('PLAYER 1', '0 – 0', 'PLAYER 2', 'Penalties'); this.nextPen(); } else { this.striker(0); this.nextShot(2.3); }
  },
  // where the camera sits: behind your own gloves, or behind the penalty taker
  view() { const d = this.duo; gloves.forEach(g => { g.visible = !d; }); sleeves.forEach(g => { g.visible = !d; }); goal.net.material.opacity = d ? .6 : .05; camera.rotation.set(0, 0, 0); if (d) { camera.fov = 36; camera.position.set(1.5, 2.5, -16.6); camera.lookAt(0, 1.05, 0); } else { camera.fov = 58; camera.position.set(0, 1.45, 3.05); camera.lookAt(0, 1.1, -10); } camera.updateProjectionMatrix(); camera.updateMatrixWorld(); },
  striker(w) { if (this.st) show(this.st.m, false); this.st = STRIKERS[w % 6]; show(this.st.m, true); this.st.m.cheer = this.st.m.sad = 0; this.intro = 1; this.introT = 2.6; arena.board('WAVE ' + (w + 1), String(this.score), '', this.st.name); },
  mult() { return this.streak >= 6 ? 3 : this.streak >= 3 ? 2 : 1; },
  // ---- solo: plan the next shot ----
  nextShot(wait = .5) {
    const w = this.wave, hard = clamp(w / 7, 0, 1), k = pick(w > 5 ? STRIKERS[5].kinds : this.st.kinds), sx = rand(-1, 1), spread = lerp(.6, 1, clamp(w / 4, 0, 1));
    const from = { pen: V(0, .15, -9), long: V(sx * 8, .15, -rand(17, 22)), curl: V(sx * 8, .15, -rand(15, 19)), free: V(sx * 6, .15, -17), chip: V(sx * 5, .15, -13), close: V(sx * 5, .15, -7), low: V(sx * 8, .15, -15) }[k];
    const T = { pen: .95, long: 1.3, curl: 1.4, free: 1.45, chip: 1.6, close: .78, low: 1.1 }[k] * lerp(1, .56, hard) * lerp(1, .68, clamp((w - 7) / 8, 0, 1)), x = clamp(rand(-1, 1) * 1.15, -1, 1) * X0 * spread, y = k === 'low' ? rand(.15, .4) : k === 'chip' ? rand(1.5, 2.05) : rand(.25, lerp(1.6, 2.05, hard)), cx = k === 'curl' || k === 'free' ? pick([-1, 1]) * rand(4, 7) / T : k === 'chip' ? 0 : rand(-1.2, 1.2);
    this.S = { k, from, T, x, y, ax: cx, g: k === 'low' ? 1.2 : k === 'chip' ? 9.8 : k === 'long' ? 5 : 6.5, t: 0, gold: Math.random() < .14 && w > 0, show: lerp(.12, .5, hard), wob: k === 'long' && w > 2 ? rand(.1, .22) : 0, tic: Math.random() < .5 }; this.bp.copy(from); this.bv.set(0, 0, 0); this.free = false; this.state = 'run'; this.t = wait + .85; ballM.m.material.color.set(this.S.gold ? 0xffc83a : 0xffffff);
    const m = this.st.m; m.cheer = m.sad = m.kick = 0;
    wall.forEach((p, i) => { const on = k === 'free'; show(p, on); p.jump = 0; if (!on) return; const u = .42, d = V(x * .5, 0, 0).sub(from).setY(0), c = from.clone().addScaledVector(d, u), nrm = V(d.z, 0, -d.x).normalize(); p.g.position.copy(c).addScaledVector(nrm, (i - 1) * .55 - cx * .06).setY(0); p.g.lookAt(from.x, 0, from.z); });
  },
  launch() { const S = this.S; this.vel = V((S.x - S.from.x - .5 * S.ax * S.T * S.T) / S.T, (S.y - S.from.y + .5 * S.g * S.T * S.T) / S.T, (HZ - S.from.z) / S.T); S.t = 0; this.state = 'fly'; this.aT = -9; thump(.8); dust.spawn(S.from, 16, ['#6ab04a', '#8a6a3a'], 2.8, .05, -7, .6); rings.spawn(S.from, { color: 0xffffff, r: .6, d: .25, quat: camera.quaternion }); if (S.k === 'free') wall.forEach(p => { p.jump = 1; }); },
  // where the ball is, u seconds after the kick
  path(S, vel, u, o) { const w = (S.wob || 0) * Math.sin(u / S.T * 9) * Math.sin(u / S.T * Math.PI); return o.set(S.from.x + vel.x * u + .5 * (S.ax || 0) * u * u + w, Math.max(.15, S.from.y + vel.y * u - .5 * S.g * u * u), S.from.z + vel.z * u); },
  // ---- buttons ----
  press(k) { if (this.state === 'over') { if (this.t > .8) k === 'a' ? this.setup() : go(games.menu); return; } if (k === 'b') { go(games.menu); return; } if (k === 'a') { if (this.state === 'replay') { this.endReplay(); return; } this.aT = this.clock || 0; if (this.state === 'fly' && !this.duo) gloves.forEach(g => { g.squeeze = 1; }); } },
  pressP(n, k) { if (n === 1 && k === 'a' && this.state === 'over' && this.t > .8) this.setup(); },
  aimOf(i, flip = 1) { if (inp.touch && !i) return [clamp((inp.mx / view.W - .5) * 2.24 * X0, -X0 - .15, X0 + .15), clamp((.87 - inp.my / view.H) / .69 * GH, .12, GH - .05)]; const p = players[i], P = p.mode === 'mouse' ? p.apitch : p.apitch - p.pitch0; return [clamp(flip * p.ayaw / 24 * X0, -X0 - .15, X0 + .15), clamp(1.1 + P / 17 * 1.05, .12, GH - .05)]; },      // small, comfortable angles cover the whole goal
  update(dt, t) {
    this.clock = (this.clock || 0) + dt; this.t += this.state === 'over' ? dt : -dt; const f = [this.fl[0].update(dt), this.fl[1].update(dt)]; goal.update(dt); arena.update(dt, t); rings.update(dt); dust.update(dt); spark.update(dt); trail.update(dt); confetti.update(dt); chant(dt);
    if (this.state === 'over') this.parade(dt, t); else if (this.state === 'replay') this.replay(dt, t); else this.duo ? this.pens(dt, t, f) : this.solo(dt, t);
    ballM.place(this.bp); ballM.spin(this.bv, dt); wall.forEach(p => { if (p.g.visible) p.animate(dt, 0, t); });
  },
  idle(dt, t) { arena.update(dt, t); if (this.duo) return; this.pose(dt, t); const m = this.st.m; m.g.position.set(-.3, 0, -11.6); m.g.rotation.y = 0; m.animate(dt, 0, t); ballM.place(this.bp); },
  pose(dt, t) {
    const [x, y] = this.aimOf(0), h = this.hands; h.set(x, y, HZ); const r = -inp.sroll * D * .9, c = Math.cos(r), s = Math.sin(r), hold = this.holdT > 0 ? 1 : 0, w = lerp(.17, .125, hold);
    gloves.forEach((g, i) => { const q = i ? 1 : -1, br = Math.sin(t * 2.1 + i) * .012; g.squeeze = Math.max(0, (g.squeeze || 0) - dt * 4); g.curl = lerp(g.curl || 0, hold ? .95 : g.squeeze > 0 ? .7 : .16 + Math.sin(t * 2.6 + i * 2) * .05, 1 - Math.exp(-dt * 22)); g.f.rotation.x = -g.curl; const k = w * (1 - g.squeeze * .25); g.position.set(x + c * k * q, y + s * k * q + br, HZ + (this.push || 0) * .28 + g.squeeze * -.06); g.rotation.set(-.12 - g.squeeze * .25 + (this.push || 0) * .35, -q * (.12 + hold * .35), r - q * .1);
      T3.set(x * .55 + q * .5, .1 + y * .2, 2.05); T4.set(Math.sin(r) * .2, -Math.cos(r) * .2, .03).multiplyScalar(GS * .92).add(g.position); const m = sleeves[i]; m.position.copy(T4).lerp(T3, .5); m.scale.y = T4.distanceTo(T3); m.quaternion.setFromUnitVectors(UP, T4.sub(T3).normalize()); });
    this.push = Math.max(0, (this.push || 0) - dt * 5); this.roll = r;
    // your body follows your hands a little; the picture never moves under a finger that is aiming
    const live = !inp.touch || this.state === 'after', k = 1 - Math.exp(-dt * 5); this.lean = Math.max(0, this.lean - dt * 1.5); this.cx = lerp(this.cx, live ? x * (.1 + this.lean * .16) : 0, k); this.cy = lerp(this.cy, live ? (y - 1.1) * (.08 + this.lean * .1) : 0, k); this.introT = Math.max(0, (this.introT || 0) - dt); const z = ss(0, .5, this.introT) * ss(2.6, 2.1, this.introT) * (this.state === 'run' ? 1 : 0), p = this.st.m.g.position; camera.position.set(lerp(this.cx, p.x + 1.9, z), lerp(1.45 + this.cy, 1.15, z), lerp(3.05, p.z + 6.2, z)); camera.fov = lerp(58, 36, z); camera.updateProjectionMatrix(); camera.lookAt(lerp(this.cx * .5, p.x - .9, z), lerp(1.1, 1, z), lerp(-10, p.z, z)); camera.rotateZ(-this.cx * (.04 + this.lean * .16)); goal.net.material.opacity = .05 * (1 - z);
    gloves.forEach(g => { g.visible = z < .5; }); sleeves.forEach(g => { g.visible = z < .5; });
  },
  handDist(p) { const c = Math.cos(this.roll), s = Math.sin(this.roll), dx = p.x - this.hands.x, dy = p.y - this.hands.y - .04, u = clamp(dx * c + dy * s, -.17, .17); return hyp(dx - c * u, dy - s * u); },
  solo(dt, t) {
    const S = this.S, A = this.st.m, p = A.g; let sp = 0; spot.visible = false; this.sayT -= dt;
    if (this.state === 'run') { const d = V(S.x * .3, 0, 0).sub(S.from).setY(0).normalize(), side = V(d.z, 0, -d.x), k = clamp(this.t / .85, 0, 1); p.position.copy(S.from).addScaledVector(d, -.35 - k * 3.6).addScaledVector(side, .22 + k * .9).setY(0); p.lookAt(S.from.x + d.x * 3, 0, S.from.z + d.z * 3); sp = this.t < .85 ? 5.6 : 0;
      if (this.introT > .6 || (this.t > 1 && S.tic)) { const q = this.st.tic; if (q === 1 && A.jump <= 0) A.jump = 1; else if (q === 2) { A.cheer = .08; A.mood = 3; } else if (q === 3) { A.cheer = .08; A.mood = 1; } }
      if (this.t < .12 && !(A.kick > 0)) A.kick = 1; if (this.t <= 0) this.launch(); }
    else if (this.state === 'fly') {
      S.t += dt; const u = Math.min(S.t, S.T); this.bv.set(this.vel.x + S.ax * u, this.vel.y - S.g * u, this.vel.z); this.path(S, this.vel, u, this.bp); trail.spawn(this.bp, 2, S.gold ? ['#ffd84a', '#ff9a2a'] : ['#ffffff', this.st.col], .12, .055, 0, .32);
      const f = S.t / S.T; if (f > S.show) { spot.visible = true; spot.position.set(S.x, S.y, HZ); const k = clamp((1 - f) / (1 - S.show), 0, 1); spot.scale.setScalar(.2 + k * .75); spot.material.opacity = .35 + (1 - k) * .55; spot.material.color.set(this.handDist(T3.set(S.x, S.y, 0)) < .3 ? 0x7ef0a4 : 0xffd84a); }
      if (S.t >= S.T) { this.pose(dt, t); this.arrive(); }
    } else if (this.state === 'after') {
      if (this.holdT > 0) { this.holdT -= dt; this.bp.set(this.hands.x, this.hands.y + .1, HZ - .13); this.bv.set(0, 0, 0); if (this.holdT <= 0) this.bv.set(rand(-1, 1), 1.5, -9); } else this.fallBall(dt);
      if (this.t <= 0) { if (this.goals >= 5) { this.finish(); return; } this.n++; if (this.n % 5 === 0) { if (this.top && this.top.q > 1) { this.startReplay(); return; } this.nextWave(); } else this.nextShot(rand(.15, .5)); }
    }
    this.pose(dt, t); A.animate(dt, sp, t); if (this.state === 'run' && sp && this.t > .3) A.B.head.rotation.y += clamp(S.x * .16, -.4, .4);     // a good keeper reads the eyes
  },
  nextWave() { this.wave++; this.top = null; this.say = 'Wave ' + (this.wave + 1) + (this.wave < 7 ? ': faster!' : ''); this.sayT = 1.2; whistle(1); this.striker(this.wave); this.nextShot(2.4); },
  arrive() {
    const S = this.S, d = this.handDist(this.bp), sp = this.vel.length(), a = this.clock - this.aT, A = this.st.m; this.state = 'after'; this.t = 1.15; this.holdT = 0; const s = toScreen(this.bp, camera);
    if (d < .5) {
      const m0 = this.mult(), clean = d < .3 && a < .26, tip = d > .34, far = Math.abs(S.x) > 1.7 || S.y > 1.8, great = tip || far; this.streak++; this.saves++; const m = this.mult(), pts = (clean ? 150 : tip ? 80 : 100) * m * (S.gold ? 3 : 1); this.score += pts; this.push = 1; this.lean = great ? 1 : .5; fx.hit(clean ? .6 : .5 + sp * .02, { stop: clean ? .06 : .075, dir: [clamp(S.x / 2, -1, 1), .5] }); if (great) { fx.slow(.75, .28); this.t = 1.45; tone(70, .5, { vol: .4, f2: 38 }); } buzz(clean ? 60 : 130); thump(clean ? .4 : .9); rings.spawn(this.bp, { color: S.gold ? 0xffd84a : 0xffffff, r: great ? 1 : .7, d: .3, quat: camera.quaternion }); spark.spawn(this.bp, great ? 34 : 18, S.gold ? ['#ffd84a', '#fff'] : ['#ffffff', '#d8f43a'], great ? 4.5 : 3, .035, -4, .5); roar(clean ? .8 : .55 + Math.abs(S.x) * .16); arena.excite(great ? 1.3 : .6); A.sad = 1;
      pop(s.x, s.y - 50, clean ? 'Caught!' : tip ? 'Fingertips!' : far ? 'Super save!' : 'Saved!', clean ? '#7ef0a4' : '#ffd84a', great ? 66 : 54); pop(s.x, s.y + 20, '+' + pts, '#fff', 36); if (m > m0) { pop(view.W / 2, view.H * .3, 'x' + m + ' streak!', '#7ef0a4', 60); tone(1200, .12, { vol: .2 }); tone(1600, .15, { vol: .2, delay: .1 }); }
      if (clean) { this.caught++; this.holdT = .75; } else { const o = V(this.bp.x - this.hands.x, this.bp.y - this.hands.y, 0); this.bv.set(o.x * 12 + rand(-2, 2) + this.vel.x * .2, 2.5 + o.y * 8 + rand(0, 2), tip ? this.vel.z * .12 - 2 : -rand(5, 9)); if (tip) this.bv.y += 3; }
      const q = Math.abs(S.x) / X0 + Math.max(0, S.y - 1.2) + sp / 40 + (tip ? .2 : 0); if (!this.top || q > this.top.q) this.top = { q, S, vel: this.vel.clone(), hx: this.hands.x, hy: this.hands.y, bv: this.bv.clone(), clean }; this.inNet = false; arena.board('WAVE ' + (this.wave + 1), String(this.score), '', 'SAVED!');
    } else { this.bv.copy(this.vel).multiplyScalar(.9); this.bv.y = this.vel.y - S.g * S.T; this.goals++; this.streak = 0; this.inNet = true; this.lean = .6; roar(.3); buzz(260); fx.hit(.8, { stop: .04 }); pop(view.W / 2, view.H * .36, d < .8 ? 'So close!' : 'Goal', '#ff8c8c', 64); this.t = 1.7; A.mood = this.st.mood; A.cheer = 1.7; }
  },
  fallBall(dt) { const p = this.bp, v = this.bv; if (this.holdT > 0) return; v.y -= G * dt; p.addScaledVector(v, dt); if (p.y < .15) { p.y = .15; v.y *= -.55; v.x *= .9; v.z *= .9; } if (this.inNet) { const back = 1.5 * (1 - clamp(p.y / GH, 0, 1) * .8); if (p.z > back - .15) { if (v.z > 2) goal.hit(goal.g.worldToLocal(p.clone()), clamp(v.z / 18, .4, 1.2)); p.z = back - .15; v.z *= -.08; v.x *= .3; } p.x = clamp(p.x, -GW / 2 + .15, GW / 2 - .15); } },
  // a keeper's body in the third person, gloves reaching for (x, y); how = 0 waiting … 1 diving
  keeperAt(b, x, y, how, dt, t) {
    const L = clamp(x / X0, -1, 1) * how, w = ss(.12, .4, Math.abs(L)), up = clamp(y - 1.5, 0, .8) * how; b.ready = 1 - how; b.reach = y; b.dive = L; if (how > .4 && w < .5) { b.cheer = 0; }
    b.g.rotation.y = Math.PI; b.g.position.set(how > .02 ? x * lerp(.62, .24, w) : x, 0, HZ + .05); b.animate(dt, 0, t); b.g.updateMatrixWorld(true); b.B.handL.getWorldPosition(T3); b.B.handR.getWorldPosition(T4); T3.add(T4).multiplyScalar(.5); const ex = clamp(x - T3.x, -.9, .9) * w * how, ey = clamp(y - T3.y, -.34 * Math.abs(L) - .02, .75) * Math.max(w, up > .1 ? .6 : 0) * how; b.in_.position.x = lerp(b.in_.position.x, -ex, 1 - Math.exp(-dt * 20)); b.in_.position.y = Math.max(-.12, b.in_.position.y + ey); if (y < .8) b.in_.rotation.z += Math.sign(L) * w * (.8 - y) * .35; b.shd.position.x = b.g.position.x + ex;
  },
  // ---- the best save of the wave again, from the pitch ----
  startReplay() { const R = this.top; this.state = 'replay'; this.rep = { ...R, u: R.S.T * .42, T: 0 }; this.t = 9; const s = Math.sign(R.S.x) || 1; gloves.forEach(g => { g.visible = false; }); sleeves.forEach(g => { g.visible = false; }); spot.visible = false; wall.forEach(p => show(p, false)); show(body[0], true); body[0].dive = body[0].cheer = 0; goal.net.material.opacity = .6; ballM.m.material.color.set(R.S.gold ? 0xffc83a : 0xffffff); this.rc = V(-s * 3.3, .75, -5.6); this.bv.set(0, 0, 0); this.inNet = false; },
  replay(dt, t) {
    const R = this.rep, S = R.S, near = R.u > S.T * .72, h = dt * (near ? .3 : .6); R.u += h; if (R.u < S.T) { this.path(S, R.vel, R.u, this.bp); this.bv.set(R.vel.x + (S.ax || 0) * R.u, R.vel.y - S.g * R.u, R.vel.z); trail.spawn(this.bp, 1, ['#ffffff'], .08, .05, 0, .5); } else { if (!R.hit) { R.hit = 1; this.bv.copy(R.bv); thump(.7); roar(.7); fx.hit(.5, { stop: .06 }); rings.spawn(this.bp, { color: 0xffffff, r: .9, d: .4, quat: camera.quaternion }); spark.spawn(this.bp, 24, ['#ffffff', '#d8f43a'], 3, .035, -4, .7); } R.T += dt; if (R.clean) { body[0].B.handL.getWorldPosition(this.bp); body[0].B.handR.getWorldPosition(T4); this.bp.add(T4).multiplyScalar(.5); this.bp.z -= .1; this.bv.set(0, 0, 0); } else this.fallBall(h); if (R.T > 1.7) { this.endReplay(); return; } }
    const k = ss(S.T * .62, S.T * .98, R.u); this.keeperAt(body[0], R.hx * k, lerp(1, R.hy, k), k, dt, t); this.rc.x *= 1 - dt * .1; camera.position.copy(this.rc); camera.fov = 40; camera.updateProjectionMatrix(); camera.lookAt(R.hx * .45, .55 + R.hy * .35, 0); this.st.m.animate(dt, 0, t);
  },
  endReplay() { show(body[0], false); body[0].in_.position.x = 0; this.rep = null; this.view(); this.nextWave(); },
  finish() { this.state = 'over'; this.t = 0; whistle(3); roar(.7); this.best = this.score > store.get('keeper'); if (this.best) store.set('keeper', this.score); this.over = { title: this.saves > 40 ? 'Legend!' : this.saves > 24 ? 'World class' : this.saves > 12 ? 'Safe hands' : 'Full time', lines: [this.score.toLocaleString() + ' points', this.saves + ' saves · ' + this.caught + ' caught · reached wave ' + (this.wave + 1)] }; this.stars([body[0]], this.saves > 12); },
  // behind the result: the heroes of the day in front of the goal
  stars(l, happy) { this.hero = l; this.happy = happy; [...body, red, blue, ...wall, ...STRIKERS.map(s => s.m)].forEach(p => show(p, false)); gloves.forEach(g => { g.visible = false; }); sleeves.forEach(g => { g.visible = false; }); spot.visible = false; goal.net.material.opacity = .6; l.forEach((p, i) => { show(p, true); Object.assign(p, { dive: 0, ready: 0, kick: 0, slide: 0, sad: happy ? 0 : 1, mood: i ? 3 : 0, cheer: happy ? 99 : 0 }); p.in_.position.x = 0; p.g.position.set(l.length > 1 ? (i ? 1.5 : -1.5) : 1.9, 0, -2.4 + i * .3); p.g.rotation.y = Math.PI; }); this.bp.set(.9, .15, -3); this.bv.set(0, 0, 0); if (happy) arena.excite(2.4); },
  parade(dt, t) { this.hero.forEach(p => p.animate(dt, 0, t)); camera.position.set(Math.sin(t * .25) * 1.2, 1.25, -8.2); camera.fov = 38; camera.updateProjectionMatrix(); camera.lookAt(0, 1.15, 0); if (this.happy && Math.random() < dt * 5 && this.t < 6) confetti.spawn(T3.set(rand(-4, 4), 4.4, rand(-3, 0)), 14, ['#ff3a5a', '#ffd84a', '#5fe08a', '#5fb8ff', '#ffffff'], 2, .06, -2.2, 2.6); },
  // ---- two phones: penalties, seen from behind the shooter ----
  nextPen() {
    const k = 1 - this.turn; this.state = 'aim'; this.t = 9; this.bp.set(0, .15, -9); this.bv.set(0, 0, 0); this.inNet = false; this.K = V(0, 1, HZ); this.how = 0; ballM.m.material.color.set(0xffffff); body.forEach((b, i) => { show(b, i === k); b.sad = b.cheer = b.dive = 0; b.in_.position.x = 0; }); const [a, b] = this.turn ? [blue, red] : [red, blue]; show(a, true); show(b, false); a.cheer = a.sad = a.kick = 0; this.run = 1; this.sweep = 1; const T = this.turn; setTimeout(() => { if (!this.duo || this.state === 'over') return; players[T].send({ t: 'hint', text: 'You shoot! Flick towards the corner you want' }); players[k].send({ t: 'hint', text: 'You’re in goal! Point where you want to dive' }); }, 350); this.fl.forEach(f => { f.rest = .5; f.s = null; });
  },
  shootPen(f) {
    const q = clamp((f.peak - 330) / 620, 0, 1), m = hyp(f.dx, f.dy) || 1, r = f.dx / m, side = clamp(r * 1.6, -1, 1) + (Math.abs(r) > .93 ? Math.sign(r) * rand(0, .2) : rand(-.05, .05)), y = .25 + q * q * 2.05 + (q > .93 ? rand(-.1, .5) : 0), x = -side * (GW / 2 - .3); this.S = { x, y, T: lerp(.78, .44, q), t: 0, from: V(0, .15, -9), g: 4 }; const S = this.S; this.vel = V((S.x - S.from.x) / S.T, (S.y - .15 + .5 * S.g * S.T * S.T) / S.T, (HZ + 9) / S.T); this.state = 'wind'; this.t = .32; this.pow = q; buzz(50, this.turn);
  },
  pens(dt, t, f) {
    const s = this.turn, k = 1 - s, A = s ? blue : red, b = body[k], K = this.K, live = this.state === 'fly' || this.state === 'after', [ax, ay] = this.aimOf(k, -1), tx = live ? ax : clamp(ax, -.8, .8), ty = live ? ay : 1; let sp = 0; spot.visible = false;
    if (this.state === 'aim') { this.run = 1; if (f[s]) this.shootPen(f[s]); else if (this.t <= 0) this.shootPen({ dx: rand(-1, 1) * 100, dy: -100, peak: 500 }); }
    else if (this.state === 'wind') { this.run = clamp(this.t / .32, 0, 1); sp = 6; if (this.t < .12 && !(A.kick > 0)) A.kick = 1; if (this.t <= 0) { this.state = 'fly'; thump(.6 + this.pow * .4); fx.hit(.4 + this.pow * .4, { stop: .02 }); dust.spawn(this.S.from, 14, ['#6ab04a', '#8a6a3a'], 2.6, .05, -7, .6); } }
    else if (this.state === 'fly') { const S = this.S; S.t += dt; const u = Math.min(S.t, S.T); this.bv.set(this.vel.x, this.vel.y - S.g * u, this.vel.z); this.path(S, this.vel, u, this.bp); trail.spawn(this.bp, 2, ['#fff', PCOLORS[s]], .1, .06, 0, .3); if (S.t >= S.T) this.resolve(k, s); }
    else if (this.state === 'after') { this.fallBall(dt); if (this.t <= 0) { this.advance(); if (this.state === 'over') return; } }
    // the keeper stays near the middle until the kick, then dives as fast as a person can
    const v = (live ? 3.9 : 2.4) * dt, dx = tx - K.x, dy = ty - K.y, d = hyp(dx, dy); if (d > 0 && !(this.state === 'after' && this.t < 1.7)) { const q = Math.min(1, v / d); K.x += dx * q; K.y += dy * q; }
    this.how = lerp(this.how, live && (this.state === 'fly' || this.t > .7) ? 1 : 0, 1 - Math.exp(-dt * (live ? 16 : 7))); this.keeperAt(body[1 - this.turn], K.x, K.y, this.how, dt, t);
    A.g.position.set(.25 + this.run * .9, 0, -9.35 - this.run * 2.4); A.g.rotation.y = this.run > .02 ? -.32 : 0; A.animate(dt, sp, t);
    this.sweep = Math.max(0, this.sweep - dt * .9); this.zoom = lerp(this.zoom || 0, live ? 1 : 0, 1 - Math.exp(-dt * 3)); const q = ss(0, 1, this.sweep); camera.position.set(1.5 - q * 5 - this.zoom * .4, 2.5 - q * .9 - this.zoom * .3, -16.6 + q * 2.2 + this.zoom * 2.6); camera.fov = 36; camera.updateProjectionMatrix(); camera.lookAt(this.zoom * this.K.x * .18, 1.05, 0);
  },
  resolve(k, s) {
    const S = this.S, d = hyp(this.bp.x - this.K.x, (this.bp.y - this.K.y) * .85), out = Math.abs(S.x) > GW / 2 || S.y > GH, post = !out && (Math.abs(Math.abs(S.x) - GW / 2) < .1 || GH - S.y < .07), save = !out && !post && d < .56, A = s ? blue : red; this.last = out ? 'out' : post ? 'post' : save ? 'save' : 'goal'; this.state = 'after'; this.t = 2.4; const g = !out && !post && !save; this.marks[s].push(g); this.bv.set(this.vel.x, this.vel.y - S.g * S.T, this.vel.z); this.inNet = g; const c = [view.W / 2, view.H * .3], sc = this.marks.map(m => m.filter(Boolean).length); arena.board('PLAYER 1', sc[0] + ' – ' + sc[1], 'PLAYER 2', g ? 'GOAL!' : save ? 'SAVED!' : 'MISSED');
    if (g) { roar(1.1); arena.excite(1.5); sfx.cheer(); fx.slow(.4, .35); buzz(200, s); buzz(120, k); pop(...c, 'GOAL!', PCOLORS[s], 100); A.mood = s ? 1 : 3; A.cheer = 2.2; confetti.spawn(T3.set(0, 3.4, -1), 50, ['#ff3a5a', '#ffd84a', '#5fe08a', '#5fb8ff', '#ffffff'], 5, .06, -3, 2); }
    else { A.sad = 1; if (save) { this.bv.set((this.bp.x - this.K.x) * 9 + rand(-2, 2), rand(2, 5), -rand(4, 8)); thump(1); rings.spawn(this.bp, { color: 0xffffff, r: 1, d: .3, quat: camera.quaternion }); spark.spawn(this.bp, 34, ['#ffffff', '#d8f43a'], 4.5, .04, -4, .6); buzz(200, k); fx.slow(.8, .25); arena.excite(1.5); } else if (post) { this.bv.set(-this.vel.x * .4, 2, -this.vel.z * .5); tone(620, .5, { vol: .3, type: 'triangle' }); } fx.hit(.9, { stop: .07 }); roar(.9); pop(...c, save ? 'SAVED!' : post ? 'Off the post!' : 'Missed!', save ? PCOLORS[k] : '#fff', 90); }
  },
  advance() {
    const [a, b] = this.marks, A = a.filter(Boolean).length, B = b.filter(Boolean).length, ra = Math.max(0, 5 - a.length), rb = Math.max(0, 5 - b.length); let w = -1; if (a.length >= 5 && b.length >= 5) { if (a.length === b.length && A !== B) w = A > B ? 0 : 1; } else if (A > B + rb) w = 0; else if (B > A + ra) w = 1;
    if (w >= 0) { this.state = 'over'; this.t = 0; whistle(3); sfx.cheer(); roar(1.2); this.over = { title: 'Player ' + (w + 1) + ' wins!', lines: [A + ' – ' + B, 'on penalties'], col: PCOLORS[w] }; this.stars(w ? [body[1], blue] : [body[0], red], true); return; } this.turn = 1 - this.turn; this.nextPen();
  },
  draw2d(t) {
    const { W, H } = view, tch = inp.touch; if (this.state === 'wait') return; if (this.state === 'over') { results(this.over.title, this.over.lines, this.best, this.over.col || '#2f9a4a'); return; }
    if (this.state === 'replay') { ctx.fillStyle = '#05070f'; ctx.fillRect(0, 0, W, H * .09); ctx.fillRect(0, H * .91, W, H * .09); ctx.fillStyle = Math.sin(t * 6) > 0 ? '#ff4a4a' : 'rgba(255,74,74,.35)'; ctx.beginPath(); ctx.arc(W * .05, H * .045, H * .014, 0, 7); ctx.fill(); text('Save of the wave', W * .068, H * .047, H * .038, '#fff', 'left', 800); text(this.score.toLocaleString(), W * .95, H * .047, H * .044, '#ffd84a', 'right', 800); if (!tch) keycap('A', 'Skip', W / 2, H * .955, H * .03); else text('Tap Catch to skip', W / 2, H * .955, H * .036, '#fff', 'center', 700); return; }
    if (this.duo) {
      for (const i of [0, 1]) { const m = this.marks[i], n = Math.min(9, Math.max(5, m.length + (this.turn === i ? 1 : 0))), st = H * .044, w = Math.max(st * n + H * .04, H * .26), x = i ? W * .97 - w : W * .03, on = this.turn === i; plate(x, H * .03, w, H * .125, H * .025, on ? .85 : .6); ctx.fillStyle = PCOLORS[i]; ctx.fillRect(i ? x + w - H * .008 : x, H * .05, H * .008, H * .085); text('Player ' + (i + 1), i ? x + w - H * .025 : x + H * .025, H * .065, H * .038, '#fff', i ? 'right' : 'left', 800); for (let q = 0; q < n; q++) { const k = Math.max(0, m.length - 9) + q, cx = x + (w - st * n) / 2 + (q + .5) * st, now = on && k === m.length; ctx.fillStyle = k < m.length ? (m[k] ? '#5fe08a' : '#ff5a5a') : now ? 'rgba(255,216,74,' + (.5 + Math.sin(t * 6) * .3) + ')' : 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.arc(cx, H * .118, H * .0145, 0, 7); ctx.fill(); } }
      if (this.state === 'aim') { plate(W / 2 - H * .5, H * .82, H, H * .14, H * .03, .6); text('Player ' + (this.turn + 1) + ' shoots: flick towards a corner', W / 2, H * .866, H * .046, PCOLORS[this.turn], 'center', 800); text('harder = higher · Player ' + (2 - this.turn) + ' is in goal, point to dive', W / 2, H * .925, H * .031, '#fff', 'center', 700); if (this.t < 5) text(String(Math.ceil(this.t)), W / 2, H * .12, H * .09, '#ffd84a', 'center', 800, 8); } return;
    }
    const s = H * .001, st = this.st, m = this.mult(); plate(W / 2 - 130 * s, 22 * s, 260 * s, 84 * s, 26 * s, .72); text(this.score.toLocaleString(), W / 2, 67 * s, 66 * s, '#ffd84a', 'center', 800);
    const wx = W * .03; plate(wx, 22 * s, 330 * s, 84 * s, 22 * s, .66); ctx.fillStyle = st.col; ctx.fillRect(wx, 36 * s, 8 * s, 56 * s); text('Wave ' + (this.wave + 1), wx + 26 * s, 46 * s, 30 * s, st.col, 'left', 800); for (let i = 0; i < 5; i++) { ctx.fillStyle = i < this.n % 5 ? st.col : 'rgba(255,255,255,.22)'; ctx.beginPath(); ctx.arc(wx + (180 + i * 28) * s, 46 * s, 8 * s, 0, 7); ctx.fill(); } text(st.name, wx + 26 * s, 81 * s, 32 * s, '#fff', 'left', 800);
    if (this.streak > 1) { const w = (m > 1 ? 290 : 200) * s; plate(wx, 116 * s, w, 50 * s, 18 * s, .6); text(this.streak + ' in a row' + (m > 1 ? ' · x' + m : ''), wx + w / 2, 142 * s, 32 * s, '#7ef0a4', 'center', 800); }
    const rx = W * .97 - 280 * s; plate(rx, 22 * s, 280 * s, 84 * s, 22 * s, .66); const left = 5 - this.goals; for (let i = 0; i < 5; i++) { ctx.fillStyle = i < left ? (left === 1 ? '#ff7a6a' : '#d8f43a') : 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.arc(rx + (44 + i * 48) * s, 48 * s, 14 * s, 0, 7); ctx.fill(); } text(left === 1 ? 'last chance!' : left + ' lives left', rx + 140 * s, 83 * s, 28 * s, left === 1 ? '#ff9a8a' : '#fff', 'center', 700);
    if (this.introT > .1 && this.state === 'run') { const k = ss(2.6, 2.25, this.introT) * ss(.1, .5, this.introT), x = W * (tch ? .27 : .07) - (1 - k) * W * .1, y = H * .62; ctx.save(); ctx.globalAlpha *= k; plate(x, y, 760 * s, 190 * s, 34 * s, .85); ctx.fillStyle = st.col; ctx.fillRect(x, y + 28 * s, 12 * s, 134 * s); text('#' + st.kit.num, x + 660 * s, y + 98 * s, 110 * s, 'rgba(255,255,255,.16)', 'center', 800); text('Wave ' + (this.wave + 1), x + 44 * s, y + 44 * s, 34 * s, st.col, 'left', 800); text(st.name, x + 44 * s, y + 96 * s, 66 * s, '#fff', 'left', 800); text(st.say, x + 44 * s, y + 150 * s, 36 * s, '#dfe6ff', 'left', 700); ctx.restore(); return; }
    if (this.state === 'run') { const gold = this.S.gold, l = KINDS[this.S.k] + (gold ? ' · golden ball x3' : ''); plate(W / 2 - (gold ? 230 : 130) * s, 116 * s, (gold ? 460 : 260) * s, 50 * s, 18 * s, .6); text(l, W / 2, 142 * s, 34 * s, gold ? '#ffd84a' : '#fff', 'center', 700); }
    if (this.n < 3 && this.wave === 0) text('Gloves follow your phone · A as it arrives = catch', W / 2, H * .94, H * .038, '#fff', 'center', 800, 7);
  }
};
glow(Keeper, { strength: .16, radius: .4, threshold: 1.15, vignette: .28, sat: 1.12 });
