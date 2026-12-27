// Goalkeeper: you're in goal and your gloves go where you point the phone. Two phones: a penalty shootout.
import { THREE, view, ctx, inp, players, sfx, buzz, go, games, text, rrect, results, pop, toScreen, Particles, store, clamp, lerp, rand, pick, fx, audio, tone, PCOLORS } from './core.js?v=29';
import { glow, Rings } from './look.js?v=29';
import { V, G, BR, stadium, pitchTex, stand, Goal, makeBall, makePlayer, ambience, roar, whistle, thump, Flick } from './soccer.js?v=29';

const GW = 5.6, GH = 2.3, HZ = -.3, X0 = GW / 2 - .2;       // goal at z = 0, the pitch is towards -z
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, view.W / view.H, .05, 400);
stadium(scene, { evening: true });
{
  const t = pitchTex((c, w, h) => { const s = w / 64, x = v => (v / 64 + .5) * w, y = v => h - v * h / 60; c.lineWidth = .12 * s; const box = (a, b) => c.strokeRect(x(-a), y(b), 2 * a * s, b * h / 60); c.beginPath(); c.moveTo(0, y(.06)); c.lineTo(w, y(.06)); c.stroke(); box(5, 4); box(11, 13.5); c.beginPath(); c.arc(x(0), y(9), 8, 0, 7); c.fill(); c.beginPath(); c.ellipse(x(0), y(9), 7.5 * s, 7.5 * h / 60, 0, Math.PI + .64, -.64); c.stroke(); c.beginPath(); c.ellipse(x(0), y(52), 9 * s, 9 * h / 60, 0, 0, 7); c.stroke(); c.beginPath(); c.moveTo(0, y(52)); c.lineTo(w, y(52)); c.stroke(); }, 1, 2048, 2048);
  t.anisotropy = 16; const p = new THREE.Mesh(new THREE.PlaneGeometry(64, 60), new THREE.MeshLambertMaterial({ map: t })); p.rotation.x = -Math.PI / 2; p.position.z = -30; scene.add(p);
  for (let i = 0; i < 6; i++) { const q = new THREE.Mesh(new THREE.PlaneGeometry(64, 5), new THREE.MeshBasicMaterial({ color: 0x0a3010, transparent: true, opacity: .16, depthWrite: false })); q.rotation.x = -Math.PI / 2; q.position.set(0, .006, -7.5 - i * 10); scene.add(q); }
  const o = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), new THREE.MeshLambertMaterial({ color: 0x357a35 })); o.rotation.x = -Math.PI / 2; o.position.y = -.03; scene.add(o);
}
const crowds = [stand(scene, 0, -46, 0, 74), stand(scene, 0, 8, Math.PI, 34)]; for (const x of [-33, 33]) crowds.push(stand(scene, x, -22, -Math.sign(x) * Math.PI / 2, 44, { rows: 5 }));
const goal = new Goal(scene, GW, GH, 1.5, .5); goal.g.rotation.y = Math.PI;
const ballM = makeBall(scene, .15), rings = new Rings(scene, 6), dust = new Particles(scene, 200, false), spark = new Particles(scene, 200, true), trail = new Particles(scene, 200, true);
const shooter = makePlayer(scene, { shirt: 0x2a7ae0, shorts: 0xffffff, sock: 0x2a7ae0 }), red = makePlayer(scene, { shirt: 0xe0263a, shorts: 0x20243a, sock: 0xe0263a }), body = [0, 1].map(i => makePlayer(scene, { shirt: i ? 0x3fa9ff : 0xff5a6a, shorts: 0x18181f, gk: true })), wall = [0, 1, 2].map(() => makePlayer(scene, { shirt: 0xf4d21f, shorts: 0x20243a, sock: 0xf4d21f }));
// gloves, palms towards the pitch
function makeGlove(s) { const g = new THREE.Group(), a = new THREE.MeshStandardMaterial({ color: 0xd8f43a, roughness: .55 }), w = new THREE.MeshStandardMaterial({ color: 0x1c2030, roughness: .6 }), add = (geo, m, x, y, z, rz = 0, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.z = rz; o.scale.set(sx, sy, sz); g.add(o); };
  const S = new THREE.SphereGeometry(.1, 20, 14), C = new THREE.CapsuleGeometry(.03, .1, 6, 12); add(S, a, 0, 0, 0, 0, 1, 1.05, .5); add(S, w, 0, -.005, .018, 0, .8, .85, .42); for (let i = 0; i < 4; i++) add(C, a, -.072 + i * .048, .135 + (i === 1 || i === 2 ? .018 : 0), 0, (1.5 - i) * .09); add(C, a, s * -.105, .035, 0, s * .8, 1.1, .8); const cf = new THREE.CylinderGeometry(.062, .07, .1, 18); add(cf, w, 0, -.125, 0); scene.add(g); return g; }
const gloves = [-1, 1].map(makeGlove), sleeves = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.06, .095, 1, 14), new THREE.MeshLambertMaterial({ color: 0xff7a1a })); scene.add(m); return m; });
const spot = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 40), new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, depthTest: false, side: THREE.DoubleSide })); scene.add(spot);
const KINDS = { pen: 'Penalty', long: 'Long shot', curl: 'Curler', free: 'Free kick', chip: 'Chip', close: 'Close range', low: 'Skidder' };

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
  enter() { Object.assign(this, { state: 'wait', t: 0, bp: V(0, .15, -11), bv: V(0, 0, 0), fl: [new Flick(0), new Flick(1)], hands: V(0, 1.1, HZ), trailT: 0, mode: 0, free: false }); this.setup(); },
  begin() { audio(); ambience(true); this.setup(); },
  exit() { ambience(false); },
  onJoin(n) { if (n === 1 && this.state !== 'over') { this.setup(); pop(view.W / 2, view.H * .4, 'Player 2 joins: penalties!', PCOLORS[1], 56); } },
  onLeave(n) { if (n === 1) this.setup(); },
  setup() {
    this.duo = !!players[1].active; Object.assign(this, { score: 0, streak: 0, best: false, saves: 0, caught: 0, goals: 0, wave: 0, n: 0, marks: [[], []], turn: 0, holdT: 0, aT: -9, over: null });
    wall.forEach(p => { p.g.position.set(0, -20, 0); p.shd.visible = false; }); red.g.visible = red.shd.visible = this.duo; body.forEach(b => { b.g.visible = b.shd.visible = false; }); gloves.forEach(g => { g.visible = !this.duo; }); sleeves.forEach(g => { g.visible = !this.duo; });
    crowds.forEach((c, i) => { c.g.visible = this.duo === (i === 1); });       // only the stands the camera can see
    goal.net.material.opacity = this.duo ? .6 : .16; if (this.duo) { camera.fov = 36; camera.position.set(1.5, 2.5, -16.6); camera.lookAt(0, 1.05, 0); } else { camera.fov = 58; camera.position.set(0, 1.45, 3.05); camera.lookAt(0, 1.1, -10); } camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    if (this.duo) this.nextPen(); else this.nextShot(1.6);
  },
  mult() { return this.streak >= 6 ? 3 : this.streak >= 3 ? 2 : 1; },
  // ---- solo: plan the next shot ----
  nextShot(wait = .5) {
    const w = this.wave, hard = clamp(w / 7, 0, 1), kinds = [['pen', 'long'], ['pen', 'long', 'low'], ['long', 'curl', 'low'], ['curl', 'free', 'close'], ['free', 'curl', 'chip', 'close'], ['free', 'curl', 'chip', 'close', 'low', 'long']][Math.min(5, w)], k = pick(kinds), sx = rand(-1, 1), spread = lerp(.6, 1, clamp(w / 4, 0, 1));
    const from = { pen: V(0, .15, -9), long: V(sx * 8, .15, -rand(17, 22)), curl: V(sx * 8, .15, -rand(15, 19)), free: V(sx * 6, .15, -17), chip: V(sx * 5, .15, -13), close: V(sx * 5, .15, -7), low: V(sx * 8, .15, -15) }[k];
    const T = { pen: .95, long: 1.3, curl: 1.4, free: 1.45, chip: 1.6, close: .78, low: 1.1 }[k] * lerp(1, .56, hard) * lerp(1, .68, clamp((w - 7) / 8, 0, 1)), x = clamp(rand(-1, 1) * 1.15, -1, 1) * X0 * spread, y = k === 'low' ? rand(.15, .4) : k === 'chip' ? rand(1.5, 2.05) : rand(.25, lerp(1.6, 2.05, hard)), cx = k === 'curl' || k === 'free' ? pick([-1, 1]) * rand(4, 7) / T : k === 'chip' ? 0 : rand(-1.2, 1.2);
    this.S = { k, from, T, x, y, ax: cx, g: k === 'low' ? 1.2 : k === 'chip' ? 9.8 : k === 'long' ? 5 : 6.5, t: 0, gold: Math.random() < .14 && w > 0, show: lerp(.12, .5, hard), wob: k === 'long' && w > 2 ? rand(.1, .22) : 0 }; this.bp.copy(from); this.bv.set(0, 0, 0); this.free = false; this.state = 'run'; this.t = wait + .85; ballM.m.material.color.set(this.S.gold ? 0xffc83a : 0xffffff);
    wall.forEach((p, i) => { const on = k === 'free'; p.shd.visible = on; if (!on) { p.g.position.y = -20; return; } const u = .42, d = V(x * .5, 0, 0).sub(from).setY(0), c = from.clone().addScaledVector(d, u), nrm = V(d.z, 0, -d.x).normalize(); p.g.position.copy(c).addScaledVector(nrm, (i - 1) * .55 - cx * .06).setY(0); p.g.lookAt(from.x, 0, from.z); });
  },
  launch() { const S = this.S; this.vel = V((S.x - S.from.x - .5 * S.ax * S.T * S.T) / S.T, (S.y - S.from.y + .5 * S.g * S.T * S.T) / S.T, (HZ - S.from.z) / S.T); S.t = 0; this.state = 'fly'; this.aT = -9; shooter.kick = .65; thump(.8); dust.spawn(S.from, 14, ['#6ab04a', '#8a6a3a'], 2.6, .05, -7, .6); if (S.k === 'free') wall.forEach(p => { p.jump = 1; }); },
  // ---- buttons ----
  press(k) { if (this.state === 'over') { if (this.t > .8) k === 'a' ? this.setup() : go(games.menu); return; } if (k === 'b') { go(games.menu); return; } if (k === 'a') { this.aT = this.clock || 0; if (this.state === 'fly' && !this.duo) gloves.forEach(g => { g.squeeze = 1; }); } },
  pressP(n, k) { if (n === 1 && k === 'a' && this.state === 'over' && this.t > .8) this.setup(); },
  aimOf(i, flip = 1) { if (inp.touch && !i) return [clamp((inp.mx / view.W - .5) * 2.24 * X0, -X0 - .15, X0 + .15), clamp((.87 - inp.my / view.H) / .69 * GH, .12, GH - .05)]; const p = players[i], P = p.mode === 'mouse' ? p.apitch : p.apitch - p.pitch0; return [clamp(flip * p.ayaw / 24 * X0, -X0 - .15, X0 + .15), clamp(1.1 + P / 17 * 1.05, .12, GH - .05)]; },      // small, comfortable angles cover the whole goal
  update(dt, t) {
    this.clock = (this.clock || 0) + dt; this.t += this.state === 'over' ? dt : -dt; const f = [this.fl[0].update(dt), this.fl[1].update(dt)]; goal.update(dt); crowds.forEach(c => c.update(dt, t)); rings.update(dt); dust.update(dt); spark.update(dt); trail.update(dt);
    this.duo ? this.pens(dt, t, f) : this.solo(dt, t); ballM.place(this.bp); ballM.spin(this.bv.lengthSq() ? this.bv : V(0, 0, 0), dt); wall.forEach(p => { p.animate(dt, 0, t); if (p.jump > 0) { p.jump -= dt * 1.7; p.in_.position.y = Math.sin(clamp(p.jump, 0, 1) * Math.PI) * .45; } });
  },
  idle(dt, t) { if (this.duo) return; this.pose(dt, t); shooter.g.position.set(0, 0, -11); shooter.animate(dt, 0, t); ballM.place(this.bp); crowds.forEach(c => c.update(dt, t)); },
  pose(dt, t) {
    const [x, y] = this.aimOf(0), h = this.hands, ox = h.x, oy = h.y; h.set(x, y, HZ); this.hv = hyp(x - ox, y - oy) / Math.max(dt, .001); const r = -inp.sroll * D * .9, c = Math.cos(r), s = Math.sin(r), w = .15;
    gloves.forEach((g, i) => { const q = i ? 1 : -1; g.squeeze = Math.max(0, (g.squeeze || 0) - dt * 4); const k = w * (1 - g.squeeze * .35); g.position.set(x + c * k * q, y + s * k * q, HZ + (this.push || 0) * .25); g.rotation.set(-.12 - g.squeeze * .3, 0, r - q * .12); const e = V(x * .55 + q * .42, .25 + y * .25, 1.9), b = g.position.clone().add(V(Math.sin(r) * .16, -Math.cos(r) * .16, .02)), m = sleeves[i]; m.position.copy(b).lerp(e, .5); m.scale.y = b.distanceTo(e); m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(e).normalize()); }); this.push = Math.max(0, (this.push || 0) - dt * 5); this.roll = r;
  },
  handDist(p) { const c = Math.cos(this.roll), s = Math.sin(this.roll), dx = p.x - this.hands.x, dy = p.y - this.hands.y - .04, u = clamp(dx * c + dy * s, -.17, .17); return hyp(dx - c * u, dy - s * u); },
  solo(dt, t) {
    this.pose(dt, t); const S = this.S, p = shooter.g; let sp = 0; spot.visible = false;
    if (this.state === 'run') { const d = V(S.x * .3, 0, 0).sub(S.from).setY(0).normalize(), side = V(d.z, 0, -d.x), k = clamp(this.t / .85, 0, 1); p.position.copy(S.from).addScaledVector(d, -.35 - k * 3.6).addScaledVector(side, .22 + k * .9).setY(0); p.lookAt(S.from.x + d.x * 3, 0, S.from.z + d.z * 3); sp = this.t < .85 ? 5.6 : 0; if (this.t <= 0) this.launch(); }
    else if (this.state === 'fly') {
      S.t += dt; const u = Math.min(S.t, S.T), w = S.wob * Math.sin(u / S.T * 9) * Math.sin(u / S.T * Math.PI); this.bv.set(this.vel.x + S.ax * u, this.vel.y - S.g * u, this.vel.z); this.bp.set(S.from.x + this.vel.x * u + .5 * S.ax * u * u + w, Math.max(.15, S.from.y + this.vel.y * u - .5 * S.g * u * u), S.from.z + this.vel.z * u); trail.spawn(this.bp, 1, [S.gold ? '#ffd84a' : '#ffffff'], .1, .06, 0, .28);
      const f = S.t / S.T; if (f > S.show) { spot.visible = true; spot.position.set(S.x, S.y, HZ); const k = clamp((1 - f) / (1 - S.show), 0, 1); spot.scale.setScalar(.17 + k * .75); spot.material.opacity = .35 + (1 - k) * .55; spot.material.color.set(this.handDist(V(S.x, S.y, 0)) < .3 ? 0x7ef0a4 : 0xffd84a); }
      if (S.t >= S.T) this.arrive();
    } else if (this.state === 'after') { this.fallBall(dt); if (this.holdT > 0) { this.holdT -= dt; this.bp.set(this.hands.x, this.hands.y + .03, HZ - .12); this.bv.set(0, 0, 0); } if (this.t <= 0) { if (this.goals >= 5) { this.finish(); return; } this.n++; if (this.n % 5 === 0) { this.wave++; this.say = 'Wave ' + (this.wave + 1) + (this.wave < 7 ? ': faster!' : ''); this.sayT = 1.4; whistle(1); } this.nextShot(this.n % 5 === 0 ? 1.3 : rand(.15, .5)); } }
    this.sayT = (this.sayT || 0) - dt; shooter.animate(dt, sp, t);
  },
  arrive() {
    const S = this.S, d = this.handDist(this.bp), sp = this.vel.length(), a = this.clock - this.aT; this.state = 'after'; this.t = 1.15; this.holdT = 0; const s = toScreen(this.bp, camera);
    if (d < .5) {
      const m0 = this.mult(), clean = d < .3 && a < .26, tip = d > .34; this.streak++; this.saves++; const m = this.mult(), pts = (clean ? 150 : tip ? 80 : 100) * m * (S.gold ? 3 : 1); this.score += pts; this.push = 1; fx.hit(clean ? .6 : .5 + sp * .02, { stop: clean ? .06 : .075, dir: [clamp(S.x / 2, -1, 1), .5] }); buzz(clean ? 60 : 130); thump(clean ? .4 : .9); rings.spawn(this.bp, { color: S.gold ? 0xffd84a : 0xffffff, r: .7, d: .3, quat: camera.quaternion }); spark.spawn(this.bp, 18, S.gold ? ['#ffd84a', '#fff'] : ['#ffffff', '#d8f43a'], 3, .035, -4, .5); roar(clean ? .8 : .55 + Math.abs(S.x) * .12); crowds.forEach(c => c.excite(.5));
      pop(s.x, s.y - 50, clean ? 'Caught!' : tip ? 'Fingertips!' : Math.abs(S.x) > 1.7 || S.y > 1.8 ? 'Super save!' : 'Saved!', clean ? '#7ef0a4' : '#ffd84a', 54); pop(s.x, s.y + 20, '+' + pts, '#fff', 36); if (m > m0) { pop(view.W / 2, view.H * .3, 'x' + m + ' streak!', '#7ef0a4', 60); tone(1200, .12, { vol: .2 }); tone(1600, .15, { vol: .2, delay: .1 }); }
      if (clean) { this.caught++; this.holdT = .7; } else { const o = V(this.bp.x - this.hands.x, this.bp.y - this.hands.y, 0); this.bv.set(o.x * 12 + rand(-2, 2) + this.vel.x * .2, 2.5 + o.y * 8 + rand(0, 2), tip ? this.vel.z * .12 - 2 : -rand(5, 9)); if (tip) this.bv.y += 3; }
    } else { this.bv.copy(this.vel).multiplyScalar(.9); this.bv.y = this.vel.y - S.g * S.T; this.goals++; this.streak = 0; this.netT = 0; this.inNet = true; roar(.3); buzz(260); fx.hit(.8, { stop: .04 }); pop(view.W / 2, view.H * .36, d < .8 ? 'So close!' : 'Goal', '#ff8c8c', 64); this.t = 1.5; return; }
    this.inNet = false;
  },
  fallBall(dt) { const p = this.bp, v = this.bv; if (this.holdT > 0) return; v.y -= G * dt; p.addScaledVector(v, dt); if (p.y < .15) { p.y = .15; v.y *= -.55; v.x *= .9; v.z *= .9; } if (this.inNet) { const back = 1.5 * (1 - clamp(p.y / GH, 0, 1) * .8); if (p.z > back - .15) { if (v.z > 2) goal.hit(goal.g.worldToLocal(p.clone()), clamp(v.z / 18, .4, 1.2)); p.z = back - .15; v.z *= -.08; v.x *= .3; } p.x = clamp(p.x, -GW / 2 + .15, GW / 2 - .15); } },
  finish() { this.state = 'over'; this.t = 0; whistle(3); roar(.7); this.best = this.score > store.get('keeper'); if (this.best) store.set('keeper', this.score); this.over = { title: this.saves > 40 ? 'Legend!' : this.saves > 24 ? 'World class' : this.saves > 12 ? 'Safe hands' : 'Full time', lines: [this.score.toLocaleString() + ' points', this.saves + ' saves · ' + this.caught + ' caught · reached wave ' + (this.wave + 1)] }; },
  // ---- two phones: penalties, seen from behind the shooter ----
  nextPen() {
    const k = 1 - this.turn; this.state = 'aim'; this.t = 9; this.bp.set(0, .15, -9); this.bv.set(0, 0, 0); this.inNet = false; this.K = V(0, 1, HZ); this.KD = 0; ballM.m.material.color.set(0xffffff); body.forEach((b, i) => { b.g.visible = b.shd.visible = i === k; }); const [a, b] = this.turn ? [shooter, red] : [red, shooter]; a.g.visible = a.shd.visible = true; b.g.visible = b.shd.visible = false; this.run = 1; const T = this.turn; setTimeout(() => { if (!this.duo || this.state === 'over') return; players[T].send({ t: 'hint', text: 'You shoot! Flick towards the corner you want' }); players[k].send({ t: 'hint', text: 'You’re in goal! Point where you want to dive' }); }, 350); this.fl.forEach(f => { f.rest = .5; f.s = null; });
  },
  shootPen(f) {
    const q = clamp((f.peak - 330) / 620, 0, 1), m = hyp(f.dx, f.dy) || 1, r = f.dx / m, side = clamp(r * 1.6, -1, 1) + (Math.abs(r) > .93 ? Math.sign(r) * rand(0, .2) : rand(-.05, .05)), y = .25 + q * q * 2.05 + (q > .93 ? rand(-.1, .5) : 0), x = -side * (GW / 2 - .3); this.S = { x, y, T: lerp(.78, .44, q), t: 0, from: V(0, .15, -9), g: 4 }; const S = this.S; this.vel = V((S.x - S.from.x) / S.T, (S.y - .15 + .5 * S.g * S.T * S.T) / S.T, (HZ + 9) / S.T); this.state = 'wind'; this.t = .32; this.pow = q; buzz(50, this.turn);
  },
  pens(dt, t, f) {
    const s = this.turn, k = 1 - s, A = s ? shooter : red, b = body[k], K = this.K, live = this.state === 'fly' || this.state === 'after', [ax, ay] = this.aimOf(k, -1), tx = live ? ax : clamp(ax, -.8, .8), ty = live ? ay : 1; let sp = 0; spot.visible = false; gloves.forEach(g => { g.visible = false; });
    if (this.state === 'aim') { this.run = 1; if (f[s]) this.shootPen(f[s]); else if (this.t <= 0) this.shootPen({ dx: rand(-1, 1) * 100, dy: -100, peak: 500 }); }
    else if (this.state === 'wind') { this.run = clamp(this.t / .32, 0, 1); sp = 6; if (this.t <= 0) { this.state = 'fly'; A.kick = .65; thump(.6 + this.pow * .4); fx.hit(.4 + this.pow * .4, { stop: .02 }); dust.spawn(this.S.from, 14, ['#6ab04a', '#8a6a3a'], 2.6, .05, -7, .6); } }
    else if (this.state === 'fly') { const S = this.S; S.t += dt; const u = Math.min(S.t, S.T); this.bv.set(this.vel.x, this.vel.y - S.g * u, this.vel.z); this.bp.set(this.vel.x * u, Math.max(.15, .15 + this.vel.y * u - .5 * S.g * u * u), -9 + this.vel.z * u); trail.spawn(this.bp, 1, ['#fff'], .1, .06, 0, .3); if (S.t >= S.T) this.resolve(k, s); }
    else if (this.state === 'after') { this.fallBall(dt); if (this.t <= 0) this.advance(); }
    // the keeper stays near the middle until the kick, then dives as fast as a person can
    const v = (live ? 3.9 : 2.4) * dt, dx = tx - K.x, dy = ty - K.y, d = hyp(dx, dy); if (d > 0 && this.state !== 'over') { const q = Math.min(1, v / d); K.x += dx * q; K.y += dy * q; }
    b.g.position.set(K.x * .62, 0, HZ + .05); b.g.rotation.y = Math.PI; b.animate(dt, 0, t); const L = clamp(K.x / X0, -1, 1), up = live ? clamp((K.y - 1) / 1.2, -.6, 1) : 0; b.in_.rotation.z = L * 1.2 * (live ? 1 : .15); b.in_.position.y = Math.abs(L) * (live ? .3 : 0) + Math.max(0, up) * .45 - (live ? 0 : .04 + Math.abs(Math.sin(t * 6)) * .02); b.arms.forEach((a, i) => { a.rotation.set(live ? 0 : -.4, 0, (i ? 1 : -1) * (live ? lerp(.9, 2.95, clamp(Math.abs(L) * 1.5 + Math.max(0, up), 0, 1)) : .8)); }); b.shd.position.x = b.g.position.x;
    A.g.position.set(.25 + this.run * .9, 0, -9.35 - this.run * 2.4); A.g.rotation.y = this.run > .02 ? -.32 : 0; A.animate(dt, sp, t);
  },
  resolve(k, s) {
    const S = this.S, d = hyp(this.bp.x - this.K.x, (this.bp.y - this.K.y) * .85), out = Math.abs(S.x) > GW / 2 || S.y > GH, post = !out && (Math.abs(Math.abs(S.x) - GW / 2) < .1 || GH - S.y < .07), save = !out && !post && d < .56; this.last = out ? 'out' : post ? 'post' : save ? 'save' : 'goal'; this.state = 'after'; this.t = 2.2; const g = !out && !post && !save; this.marks[s].push(g); this.bv.set(this.vel.x, this.vel.y - S.g * S.T, this.vel.z); this.inNet = g; const c = [view.W / 2, view.H * .3];
    if (g) { roar(1.1); crowds.forEach(q => q.excite(1)); sfx.cheer(); fx.slow(.4, .35); buzz(200, s); buzz(120, k); pop(...c, 'GOAL!', PCOLORS[s], 100); (s ? shooter : red).cheer = 1.6; }
    else { if (save) { this.bv.set((this.bp.x - this.K.x) * 9 + rand(-2, 2), rand(2, 5), -rand(4, 8)); thump(1); rings.spawn(this.bp, { color: 0xffffff, r: .8, d: .3, quat: camera.quaternion }); buzz(200, k); body[k].cheer = 0; } else if (post) { this.bv.set(-this.vel.x * .4, 2, -this.vel.z * .5); tone(620, .5, { vol: .3, type: 'triangle' }); } fx.hit(.9, { stop: .07 }); roar(.8); pop(...c, save ? 'SAVED!' : post ? 'Off the post!' : 'Missed!', save ? PCOLORS[k] : '#fff', 90); }
  },
  advance() {
    const [a, b] = this.marks, A = a.filter(Boolean).length, B = b.filter(Boolean).length, ra = Math.max(0, 5 - a.length), rb = Math.max(0, 5 - b.length); let w = -1; if (a.length >= 5 && b.length >= 5) { if (a.length === b.length && A !== B) w = A > B ? 0 : 1; } else if (A > B + rb) w = 0; else if (B > A + ra) w = 1;
    if (w >= 0) { this.state = 'over'; this.t = 0; whistle(3); sfx.cheer(); roar(1.2); this.over = { title: 'Player ' + (w + 1) + ' wins!', lines: [A + ' – ' + B, 'on penalties'], col: PCOLORS[w] }; return; } this.turn = 1 - this.turn; this.nextPen();
  },
  draw2d(t) {
    const { W, H } = view; if (this.state === 'wait') return; if (this.state === 'over') { results(this.over.title, this.over.lines, this.best, this.over.col || '#2f9a4a'); return; }
    if (this.duo) {
      for (const i of [0, 1]) { const x = i ? W * .97 : W * .03, m = this.marks[i], n = Math.max(5, m.length + (this.turn === i ? 1 : 0)), st = H * .042; ctx.fillStyle = 'rgba(8,14,34,.8)'; const w = Math.max(st * n + 20, W * .16); rrect(i ? x - w : x, H * .03, w, H * .115, 12); ctx.fill(); text('Player ' + (i + 1), i ? x - 12 : x + 12, H * .06, H * .034, PCOLORS[i], i ? 'right' : 'left', 800); for (let q = 0; q < Math.min(n, 9); q++) { const k = Math.max(0, m.length - 9) + q, cx = i ? x - w + 14 + (q + .5) * st : x + 14 + q * st + st * .3; ctx.fillStyle = k < m.length ? (m[k] ? '#5fe08a' : '#ff5a5a') : 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.arc(cx, H * .112, H * .013, 0, 7); ctx.fill(); } }
      if (this.state === 'aim') { text('Player ' + (this.turn + 1) + ' shoots: flick towards a corner', W / 2, H * .87, H * .045, PCOLORS[this.turn], 'center', 800, 8); text('harder = higher · Player ' + (2 - this.turn) + ' is in goal, point to dive', W / 2, H * .93, H * .03, '#fff', 'center', 700, 6); if (this.t < 5) text(String(Math.ceil(this.t)), W / 2, H * .12, H * .07, '#ffd84a', 'center', 800, 8); } return;
    }
    text(this.score.toLocaleString(), W / 2, H * .065, H * .062, '#ffd84a', 'center', 800, 8); text('Wave ' + (this.wave + 1), W * .04, H * .06, H * .036, '#fff', 'left', 800, 6); if (this.streak > 1) text(this.streak + ' in a row' + (this.mult() > 1 ? ' · x' + this.mult() : ''), W * .04, H * .11, H * .032, '#7ef0a4', 'left', 800, 6);
    for (let i = 0; i < 5; i++) { ctx.fillStyle = i < 5 - this.goals ? '#d8f43a' : 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.arc(W * .96 - i * H * .042, H * .06, H * .015, 0, 7); ctx.fill(); } text('goals left', W * .97, H * .1, H * .024, '#fff', 'right', 600, 5);
    if (this.state === 'run') { text(KINDS[this.S.k] + (this.S.gold ? ' · golden ball x3' : ''), W / 2, H * .135, H * .036, this.S.gold ? '#ffd84a' : '#fff', 'center', 700, 6); } if (this.sayT > 0) text(this.say, W / 2, H * .36, H * .085, '#fff', 'center', 800, 10); else if (this.n < 3 && this.wave === 0) text('Gloves follow your phone · A as it arrives = catch', W / 2, H * .94, H * .034, '#fff', 'center', 700, 6);
  }
};
const hyp = Math.hypot, D = Math.PI / 180;
glow(Keeper, { strength: .1, radius: .35, threshold: 1.2, vignette: .3, sat: 1.12 });
