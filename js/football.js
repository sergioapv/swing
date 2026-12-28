// Football: 5-a-side with boards, so the ball never goes out. Thumbstick runs, A passes or tackles, flick the phone to shoot.
import { THREE, view, ctx, inp, players, sfx, buzz, go, games, text, rrect, results, pop, toScreen, Particles, store, clamp, lerp, rand, pick, fx, audio, tone, plate, keycap, fit, pointer, countdown, PCOLORS } from './core.js?v=35';
import { glow, Rings } from './look.js?v=35';
import { Flick } from './soccer.js?v=35';
import { V, G, BR, stadium, pitchTex, pitch, boards, Goal, makeBall, makePlayer, ambience, roar, chant, whistle, thump } from './stadium.js?v=35';

const L = 22, W = 13, GW = 5.2, GH = 2.2, HALF = 75;         // half length (x), half width (z), goal size, seconds per half
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, view.W / view.H, .3, 600);
const arena = stadium(scene, { a: L + 4.6, b: W + 3.2 }); arena.box(-25, 25, 21, -21);
{
  const X = (L + 3) * 2, Z = (W + 2.5) * 2, t = pitchTex((c, w, h) => {
    const x = v => (v / X + .5) * w, z = v => (v / Z + .5) * h, s = w / X; c.lineWidth = .12 * s; c.strokeRect(x(-L), z(-W), 2 * L * s, 2 * W * h / Z); c.beginPath(); c.moveTo(x(0), z(-W)); c.lineTo(x(0), z(W)); c.stroke();
    const arc = (a, b, r, s0, s1) => { c.beginPath(); c.ellipse(x(a), z(b), r * s, r * h / Z, 0, s0, s1); c.stroke(); }; arc(0, 0, 3.4, 0, 7); c.beginPath(); c.arc(x(0), z(0), 7, 0, 7); c.fill(); arc(-L, 0, 7, -1.571, 1.571); arc(L, 0, 7, 1.571, 4.712); for (const q of [-1, 1]) { c.beginPath(); c.arc(x(q * (L - 6)), z(0), 6, 0, 7); c.fill(); }
  }, 14); pitch(scene, t, X, Z, 0, [[-L + 1, 0, 3.4], [L - 1, 0, 3.4], [0, 0, 2.2]]);
  const B = [[2 * L + .3, 0, -W - .1, 0], [2 * L + .3, 0, W + .1, Math.PI]]; for (const s of [-1, 1]) for (const q of [-1, 1]) B.push([W - GW / 2, s * (L + .1), q * (GW / 2 + (W - GW / 2) / 2), -s * Math.PI / 2]); boards(scene, B);
}
const goals = [-1, 1].map(s => { const g = new Goal(scene, GW, GH); g.g.position.x = s * L; g.g.rotation.y = -s * Math.PI / 2; return g; });
const ballM = makeBall(scene), dust = new Particles(scene, 240, false), confetti = new Particles(scene, 400, true), rings = new Rings(scene, 5);
// a ribbon of light behind a hard shot
const TN = 22, trailG = new THREE.BufferGeometry(), trailP = new Float32Array(TN * 6), trailQ = Array.from({ length: TN }, () => V(0, -9, 0)); trailG.setAttribute('position', new THREE.BufferAttribute(trailP, 3)); trailG.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TN * 6).map((_, i) => Math.pow(1 - (i / 6 | 0) / TN, 2)), 3)); trailG.setIndex(Array.from({ length: TN - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat()); const trail = new THREE.Mesh(trailG, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .8, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); trail.frustumCulled = false; scene.add(trail);
// markers under the players you control
const marks = [0, 1].map(i => { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: PCOLORS[i], transparent: true, opacity: .95, depthWrite: false }), r = new THREE.Mesh(new THREE.RingGeometry(.5, .62, 36, 1, .5, 5.3), m), a = new THREE.Mesh(new THREE.ConeGeometry(.2, .32, 3), new THREE.MeshBasicMaterial({ color: PCOLORS[i] })); r.rotation.x = -Math.PI / 2; r.position.y = .03; a.rotation.x = Math.PI; a.position.y = 2.35; g.add(r, a); g.a = a; g.r = r; scene.add(g); return g; });
const HOME = [[-L + .7, 0], [-13, 0], [-6, -6.5], [-6, 6.5], [2, 0]];          // keeper, back, two wings, front (team 0, attacking +x)
const RIVALS = [
  { name: 'Park Rangers', col: '#3fa9ff', shirt: 0x2a7ae0, sleeve: 0xf4f6fa, shorts: 0xf4f6fa, sock: 0x1a4a9a, sp: .86, think: .6, steal: .7, gk: .5, acc: 1.35, range: 12 },
  { name: 'Harbour Town', col: '#ffb03a', shirt: 0xf09a1a, sleeve: 0x2a2018, stripes: 0x2a2018, shorts: 0x2a2018, sock: 0xf09a1a, sp: .98, think: .38, steal: 1.5, gk: .8, acc: .9, range: 14 },
  { name: 'Royal Comets', col: '#c88aff', shirt: 0x6a2ac8, sleeve: 0x3a1480, shorts: 0x2a1060, sock: 0xf4f4f4, trim: 0xffd84a, sp: 1.03, think: .3, steal: 1.8, gk: .9, acc: .6, range: 15 }
];
const RED = { shirt: 0xe0202e, sleeve: 0xf6f2ea, shorts: 0x1c2238, sock: 0xe0202e }, NUM = [1, 4, 7, 11, 9];
const team = (t, kit) => HOME.map(([x, z], k) => ({ t, k, gk: !k, s: t ? -1 : 1, x: 0, z: 0, vx: 0, vz: 0, a: 0, stun: 0, cd: 0, lunge: 0, dive: 0, think: 0, m: makePlayer(scene, k ? { ...kit, gk: false, num: NUM[k] } : { shirt: t ? 0x1f9a5a : 0xf4c81f, shorts: 0x18181f, sock: t ? 0x1f9a5a : 0xf4c81f, gk: true, num: 1 }) }));
const reds = team(0, RED), foes = RIVALS.map(R => team(1, R)); let squad = [...reds, ...foes[0]], built = 0;
const showT = (l, on) => l.forEach(p => { p.m.g.visible = p.m.shd.visible = on; }); foes.forEach((l, i) => showT(l, !i));
function build(r) { if (built === r) return; showT(foes[built], false); built = r; showT(foes[r], true); squad = [...reds, ...foes[r]]; }
const MAX = 6.6, hyp = Math.hypot;

export const Football = {
  id: 'football', scene, camera, swingOn: 1e9,
  howto: {
    title: 'Football', color: '#5fe08a', pose: 'remote',
    phone: 'Football: stick = run, A = pass or tackle, flick the phone = SHOOT.',
    lines: [
      'Hold the phone with your thumb on the round stick, top edge towards the TV. The stick runs.',
      'With the ball: A passes to the teammate you’re running towards.',
      'Flick the phone to shoot. A faster flick is a harder shot, and holding the stick up or down picks the corner.',
      'Without the ball: A slides in for a tackle. You always control the player nearest the ball.',
      'Two phones connected? Player 2 is the other team.'
    ]
  },
  enter() { build(0); this.rec = []; this.recT = 0; this.rep = null; Object.assign(this, { state: 'select', hover: -1, t: 0, rv: 0, score: [0, 0], b: { p: V(0, BR, 0), v: V(0, 0, 0), own: null, last: null, curl: 0 }, fl: [new Flick(0), new Flick(1)], ctl: [null, null], half: 1, clock: 0, cam: V(0, 13, 24), exc: 0 }); this.kickoff(0); marks.forEach(m => { m.visible = false; }); confetti.clear(); this.lineup(); },
  begin() { audio(); if (this.duo()) this.start(1); },
  exit() { ambience(false); },
  duo() { return !!players[1].active; },
  onLeave(n) { if (n === 1) pop(view.W / 2, view.H * .4, 'Player 2 left: computer takes over', '#fff', 40); },
  start(r) { build(r); Object.assign(this, { rv: r, R: RIVALS[r], score: [0, 0], half: 1, clock: 0, shots: [0, 0], saves: [0, 0], over: null }); ambience(true); this.kickoff(0); this.state = 'count'; this.t = 3; this.sweep = 1; arena.excite(.6); this.sign(); whistle(1); },
  kickoff(team) { const b = this.b; b.p.set(0, BR, 0); b.v.set(0, 0, 0); b.own = null; b.curl = 0; b.last = null; this.shot = null; squad.forEach(p => { const [x, z] = HOME[p.k]; p.x = p.s * (p.k === 4 ? (p.t === team ? -.8 : -4.2) : x); p.z = p.s * z; p.vx = p.vz = 0; p.a = p.t ? Math.PI : 0; p.m.cheer = p.m.sad = p.m.slide = p.m.kick = 0; p.stun = p.lunge = p.dive = p.cd = 0; p.hold = 0; p.rx = undefined; }); this.poss = team; this.ctl = [null, null]; },
  sq() { return squad; },
  sign() { arena.board(this.duo() ? 'PLAYER 1' : 'RED STARS', this.score[0] + ' – ' + this.score[1], this.duo() ? 'PLAYER 2' : this.R.name.toUpperCase(), this.state === 'goal' ? 'GOOOAL!' : this.half === 1 ? '1st half' : '2nd half'); },
  // both teams lined up for the picture, behind the start screen
  lineup() { squad.forEach((p, i) => { const k = p.k, q = p.t ? 1 : -1; p.x = q * (1.05 + (k ? k : 4.4) * .92); p.z = 3.6 - (k ? (k % 2) * .5 : .7); p.vx = p.vz = 0; p.a = Math.PI / 2 - q * .16; p.dive = p.stun = 0; }); this.b.p.set(0, BR, 4.7); this.b.own = null; },
  human(t) { return t === 0 || this.duo(); },
  // ---- buttons ----
  press(k) {
    if (this.state === 'replay' && k === 'a') { this.after = 0; return; }
    if (this.state === 'over') { if (this.t > .8) k === 'a' ? this.start(this.over.next) : go(games.menu); return; }
    if (k === 'b') { this.state === 'select' ? go(games.menu) : (ambience(false), this.enter()); return; } if (k !== 'a') return;
    if (this.state === 'select') { if (this.hover >= 0) this.start(this.hover); return; } this.act(0);
  },
  pressP(n, k) { if (n === 1 && k === 'a') { if (this.state === 'over') { if (this.t > .8) this.start(this.over.next); } else this.act(1); } },
  act(t) { if (this.state !== 'play') return; const b = this.b, c = this.ctl[t]; if (!c) return; if (b.own === c) this.pass(c, this.dir(t, c)); else if (b.own && b.own.t === t) return; else if (!b.own && hyp(b.p.x - c.x, b.p.z - c.z) < 1.5 && b.p.y < 1.4) { this.take(c); this.pass(c, this.dir(t, c)); } else this.tackle(c); },
  dir(t, c) { const p = players[t], m = hyp(p.jx, p.jy); return m > .3 ? [p.jx / m, -p.jy / m] : [Math.cos(c.a), Math.sin(c.a)]; },
  tackle(c) { if (c.lunge > 0 || c.stun > 0) return; const b = this.b.p, d = hyp(b.x - c.x, b.z - c.z) || 1; const k = d < 4 ? 1 : 0, dx = k ? (b.x - c.x) / d : Math.cos(c.a), dz = k ? (b.z - c.z) / d : Math.sin(c.a); c.lunge = .42; c.vx = dx * 9.5; c.vz = dz * 9.5; c.a = Math.atan2(dz, dx); c.m.slide = .7; c.won = false; },
  take(p) { const b = this.b; if (b.own === p) return; b.own = p; b.last = p; b.v.set(0, 0, 0); b.curl = 0; b.p.y = BR; this.shot = null; p.think = rand(.15, .4); if (p.gk) p.hold = .9; this.poss = p.t; if (this.human(p.t) && !p.gk) this.ctl[p.t] = p; },
  kick(p, vx, vy, vz) { const b = this.b; b.own = null; b.last = p; b.v.set(vx, vy, vz); b.curl = 0; p.cd = .35; p.m.kick = 1; p.a = Math.atan2(vz, vx); },
  pass(p, [dx, dz], ai) {
    let best = null, bs = -1e9; for (const q of squad) { if (q.t !== p.t || q === p || q.gk) continue; const ex = q.x - p.x, ez = q.z - p.z, d = hyp(ex, ez) || 1, al = (ex * dx + ez * dz) / d; let open = 9; for (const o of squad) if (o.t !== p.t) { const u = clamp(((o.x - p.x) * ex + (o.z - p.z) * ez) / (d * d), 0, 1); open = Math.min(open, hyp(o.x - p.x - ex * u, o.z - p.z - ez * u)); } const s = al * (ai ? 1.2 : 4) - Math.abs(d - 9) * .06 + Math.min(open, 2) * (ai ? 1.1 : .5) + (ai ? (ex * p.s) * .09 : 0); if (s > bs) { bs = s; best = q; } }
    if (!best) return; const d = hyp(best.x - p.x, best.z - p.z), sp = 8.5 + d * .62, T = d / sp * 1.15, x = best.x + best.vx * T * .75, z = best.z + best.vz * T * .75, e = hyp(x - this.b.p.x, z - this.b.p.z) || 1;
    this.kick(p, (x - this.b.p.x) / e * sp, d > 13 ? 3.4 : .6, (z - this.b.p.z) / e * sp); thump(.25); best.recv = 1.6; if (this.human(p.t)) { this.ctl[p.t] = best; buzz(15, p.t); }
  },
  // aim: -1 far corner … +1 near corner; pow 0…1
  shoot(p, pow, aim, err = .5) {
    const b = this.b, gx = p.s * L, d = Math.max(3, Math.abs(gx - b.p.x)), sp = 15 + pow * 14, z = clamp(aim, -1, 1) * (GW / 2 - .45) + rand(-1, 1) * err * (.25 + d * .045), y = .35 + pow * rand(.5, 1.5) + rand(0, err * .35), dz = z - b.p.z, D = hyp(gx - b.p.x, dz), T = D / sp, curl = rand(-1, 1) * 3 * pow;
    this.kick(p, (gx - b.p.x) / T, (y - b.p.y + .5 * G * T * T) / T, dz / T - curl * T * .5); b.curl = curl; this.shots[p.t]++; thump(.5 + pow * .5); fx.hit(.35 + pow * .7, { dir: [p.s, .3], stop: .03 + pow * .04 }); rings.spawn(b.p, { color: 0xffffff, r: .5 + pow * .6, d: .25, quat: camera.quaternion }); dust.spawn(b.p, 12, ['#6ab04a', '#8a6a3a'], 2.5, .05, -7, .6); this.exc = 1; roar(.25 + pow * .3); if (this.human(p.t)) buzz(40 + pow * 60, p.t);
    const gk = squad.find(q => q.gk && q.t !== p.t); this.shot = { z, y, gx, by: p, gk, t: 0, T, react: this.human(gk.t) && gk.t === 0 ? .16 : lerp(.3, .13, this.R.gk), skill: gk.t === 0 ? .72 : this.duo() ? .72 : this.R.gk, done: false };
  },
  flick(t, f) {
    if (this.state !== 'play') return; const c = this.ctl[t], b = this.b; if (!c || c.stun > 0) return; const own = players[t].touch, pow = clamp((f.peak - (own ? 170 : 330)) / 620, 0, 1), near = !b.own && hyp(b.p.x - c.x, b.p.z - c.z) < 1.9 && b.p.y < 2;
    if (b.own !== c && !near) return; const p = players[t], gk = squad.find(q => q.gk && q.t !== t), aim = Math.abs(p.jy) > .28 ? -Math.sign(p.jy) : own && Math.abs(f.dy) > Math.abs(f.dx) * .3 ? Math.sign(f.dy) * .95 : (gk.z > .15 ? -1 : gk.z < -.15 ? 1 : pick([-1, 1])) * .85; const volley = near && b.p.y > .35; if (near) b.last = c;
    this.shoot(c, clamp(pow + (volley ? .2 : 0), 0, 1), aim, .55 + (Math.abs(c.s * L - c.x) > 16 ? .4 : 0)); const s = toScreen(V(c.x, 2.4, c.z), camera); pop(s.x, s.y, volley ? 'Volley!' : pow > .75 ? 'Rocket!' : pow > .35 ? 'Shot!' : 'Placed', PCOLORS[t], 40);
  },
  // ---- simulation ----
  update(dt, t) {
    this.t += dt; this.fl[0].on = inp.touch ? 170 : 330; if (this.state !== 'select') chant(dt); const f = [this.fl[0].update(dt), this.fl[1].update(dt)];
    if (this.state === 'select') { const i = this.cards().findIndex(c => inp.x > c.x && inp.x < c.x + c.w && inp.y > c.y && inp.y < c.y + c.h); if (i !== this.hover && i >= 0) { sfx.blip(); if (i !== built) { build(i); this.lineup(); } } this.hover = i; this.draw(dt, t); return; }
    f.forEach((q, i) => q && (i === 0 || this.duo()) && this.flick(i, q));
    if (this.state === 'count') { this.t -= dt * 2; if (this.t <= 0) { this.state = 'play'; whistle(1); } }
    else if (this.state === 'play') { this.clock += dt; this.sim(dt); this.record(dt); if (this.clock >= HALF && this.state === 'play' && !(this.shot && !this.shot.done)) this.endHalf(); }
    else if (this.state === 'goal') { this.after -= dt; this.freeBall(dt); this.party(dt); this.record(dt); if (this.after <= 0) { this.startReplay(); } }
    else if (this.state === 'replay') { this.after -= dt; if (this.after <= 0) this.afterGoal(); else this.replay(dt, t); }
    else if (this.state === 'half') { this.after -= dt; if (this.after <= 0) { this.half = 2; this.clock = 0; this.kickoff(1); this.state = 'count'; this.t = 1.6; } }
    this.draw(dt, t);
  },
  idle(dt, t) { this.draw(dt, t); },
  afterGoal() { this.rep = null; this.rec.length = 0; camera.fov = 38; camera.updateProjectionMatrix(); if (this.clock >= HALF) this.endHalf(); else { this.kickoff(1 - this.scorer); this.state = 'count'; this.t = 1.3; this.sweep = 0; this.sign(); } },
  // the scorer runs to the corner and slides on his knees, the others pile in
  party(dt) { const g = this.hero, cx = (this.scorer ? -1 : 1) * (L - 5), cz = W - 7; squad.forEach(p => { if (p.t !== this.scorer) { p.m.sad = 1; this.move(p, 0, 0, dt); } else if (p.gk) { p.m.mood = 0; p.m.cheer = .3; } else if (p === g) { const d = hyp(cx - p.x, cz - p.z); if (d > .8 && !(this.knee > 0)) { this.steer(p, cx, cz, 7.4, dt, .1); p.m.mood = 1; p.m.cheer = .3; } else { this.knee = (this.knee || 0) + dt; const v = Math.max(0, 1 - this.knee * 1.1) * 5; p.vx = Math.cos(p.a) * v; p.vz = Math.sin(p.a) * v; p.m.mood = 2; p.m.cheer = .3; } } else { const a = p.k * 1.9, d = hyp(g.x - p.x, g.z - p.z); if (d > 2.1) this.steer(p, g.x + Math.cos(a) * 1.5, g.z + Math.sin(a) * 1.5, 7, dt, .3); else { this.move(p, 0, 0, dt); p.a = Math.atan2(g.z - p.z, g.x - p.x); } p.m.mood = p.k % 2 ? 0 : 3; p.m.cheer = .3; } p.x = clamp(p.x + p.vx * dt, -L + .4, L - .4); p.z = clamp(p.z + p.vz * dt, -W + .4, W - .4); }); },
  // ---- replay: the last seconds again from beside the goal ----
  record(dt) { this.recT += dt; if (this.recT < 1 / 40) return; this.recT = 0; const b = this.b.p, r = [b.x, b.y, b.z]; for (const p of squad) r.push(p.x, p.z, p.a, hyp(p.vx, p.vz), p.m.kick, p.m.slide, p.dive || 0, p.dy || 0, p.stun); this.rec.push(r); if (this.rec.length > 150) this.rec.shift(); },
  startReplay() { const g = this.goalI ?? this.rec.length - 1; this.state = 'replay'; this.rp = Math.max(0, g - 74); this.r1 = Math.min(this.rec.length - 1, g + 26); this.rg = g; this.after = 9; this.hit2 = false; const s = this.scorer ? -1 : 1, z = Math.sign(this.b.p.z || 1); this.rcam = this.score[0] + this.score[1] & 1 ? V(s * (L - 6.5), 1.15, -z * 7.2) : null; this.rback = !this.rcam; if (this.rback) { const q = this.rec[Math.max(0, g - 26)]; this.rcam = V(clamp(q[0], -L + 6, L - 6) - s * 6.2, 2.1, clamp(q[2] * 1.35 + z * .8, -W + 1, W - 1)); } squad.forEach(p => { p.m.sad = p.m.cheer = 0; }); },
  replay(dt, t) { const near = Math.abs(this.rp - this.rg) < 16; this.rp += dt * 40 * (near ? .32 : .72); if (this.rp >= this.r1 - 1) { this.after = 0; return; } const i = Math.floor(this.rp), k = this.rp - i, A = this.rec[i], B = this.rec[i + 1], q = j => lerp(A[j], B[j], k); const op = V(this.b.p.x, this.b.p.y, this.b.p.z); this.b.p.set(q(0), q(1), q(2)); this.b.v.copy(this.b.p).sub(op).divideScalar(Math.max(dt, .001)).multiplyScalar(.6); squad.forEach((p, n) => { const o = 3 + n * 9; p.x = q(o); p.z = q(o + 1); p.a = B[o + 2]; p.vx = q(o + 3); p.vz = 0; p.m.kick = B[o + 4]; p.m.slide = B[o + 5]; p.dive = q(o + 6); p.dy = q(o + 7); p.stun = B[o + 8]; }); if (!this.hit2 && this.rp >= this.rg) { this.hit2 = true; const g = goals[this.scorer ? 0 : 1]; g.hit(g.g.worldToLocal(this.b.p.clone()), .9); thump(.5); roar(.7); } },
  endHalf() { whistle(this.half === 1 ? 2 : 3); if (this.half === 1) { this.state = 'half'; this.after = 2.6; return; }
    const [a, b] = this.score, win = a > b, d = this.duo(); this.state = 'over'; this.t = 0; const pts = a * 100 - b * 40 + (win ? 200 + this.rv * 150 : a === b ? 80 : 0), best = !d && pts > store.get('football'); if (best) store.set('football', pts); if (win || d) sfx.cheer(); roar(win ? 1 : .4); arena.excite(win ? 2.4 : .5); squad.forEach(p => { const w = win ? p.t === 0 : a < b ? p.t === 1 : false; p.m.mood = p.k % 2 ? 0 : 3; p.m.cheer = w ? 30 : 0; p.m.sad = !w && a !== b ? 1 : 0; });
    this.over = { title: a === b ? 'Draw' : d ? 'Player ' + (win ? 1 : 2) + ' wins!' : win ? 'You win!' : this.R.name + ' win', lines: [a + ' – ' + b, 'Shots ' + this.shots[0] + ' – ' + this.shots[1] + ' · Saves ' + this.saves[0] + ' – ' + this.saves[1], d ? 'Rematch?' : win && this.rv < 2 ? 'Next: ' + RIVALS[this.rv + 1].name : ''].filter(Boolean), best, next: !d && win ? Math.min(2, this.rv + 1) : this.rv }; },
  steer(p, tx, tz, sp, dt, arrive = .5) { const dx = tx - p.x, dz = tz - p.z, d = hyp(dx, dz), v = sp * clamp(d / arrive, 0, 1); this.move(p, d > .05 ? dx / d * v : 0, d > .05 ? dz / d * v : 0, dt); },
  move(p, vx, vz, dt) { const k = 1 - Math.exp(-dt * 8); p.vx = lerp(p.vx, vx, k); p.vz = lerp(p.vz, vz, k); if (hyp(p.vx, p.vz) > .5) { const a = Math.atan2(p.vz, p.vx); let d = ((a - p.a + 9.42478) % 6.28319) - 3.14159; p.a += d * (1 - Math.exp(-dt * 11)); } },
  sim(dt) {
    const b = this.b, own = b.own;
    // who each human controls
    for (const t of [0, 1]) { if (!this.human(t)) { this.ctl[t] = null; continue; } let c = this.ctl[t]; if (own && own.t === t && !own.gk) c = own; else if (!(c && c.recv > 0) && !(c && c.lunge > 0)) { let bd = 1e9, n = c; const px = b.p.x + b.v.x * .35, pz = b.p.z + b.v.z * .35; for (const p of squad) if (p.t === t && !p.gk) { const d = hyp(p.x - px, p.z - pz) - (p === c ? 1.4 : 0) + (p.stun > 0 ? 5 : 0); if (d < bd) { bd = d; n = p; } } c = n; } this.ctl[t] = c; }
    for (const p of squad) { p.cd -= dt; p.stun -= dt; p.recv = (p.recv || 0) - dt; if (p.gk) this.keeper(p, dt); else if (p.lunge > 0) { p.lunge -= dt; p.vx *= 1 - dt * 1.4; p.vz *= 1 - dt * 1.4; if (b.own && b.own.t !== p.t && !b.own.gk && hyp(b.own.x - p.x, b.own.z - p.z) < 1.05) this.win(p, b.own, this.human(p.t) ? .82 : .5); if (p.lunge <= 0 && !p.won) p.stun = .45; } else if (p.stun > 0) this.move(p, 0, 0, dt); else if (this.ctl[p.t] === p) this.drive(p, dt); else this.ai(p, dt); }
    // bodies: integrate, keep apart, stay inside
    for (const p of squad) { p.x += p.vx * dt; p.z += p.vz * dt; if (!p.gk) for (const q of squad) if (q !== p && !q.gk) { const dx = p.x - q.x, dz = p.z - q.z, d = hyp(dx, dz); if (d < .7 && d > .001) { const k = (.7 - d) * .5 / d; p.x += dx * k; p.z += dz * k; } } p.x = clamp(p.x, -L + .4, L - .4); p.z = clamp(p.z, -W + .4, W - .4); }
    if (b.own) { const p = b.own, v = hyp(p.vx, p.vz); if (p.gk) { b.p.set(p.x + Math.cos(p.a) * .35, 1.05, p.z + Math.sin(p.a) * .35); } else { const r = .55 + Math.abs(Math.sin(p.m.ph)) * .28 * clamp(v / 5, 0, 1), tx = p.x + Math.cos(p.a) * r, tz = p.z + Math.sin(p.a) * r, ox = b.p.x, oz = b.p.z, k = 1 - Math.exp(-dt * 18); b.p.x = lerp(b.p.x, tx, k); b.p.z = lerp(b.p.z, tz, k); b.p.y = BR; b.sv = V((b.p.x - ox) / dt, 0, (b.p.z - oz) / dt);
        // pressure: a defender on your toes nicks it sooner or later
        if (p.cd <= 0) for (const q of squad) if (q.t !== p.t && !q.gk && q.stun <= 0 && q.lunge <= 0 && !(this.ctl[q.t] === q) && hyp(q.x - b.p.x, q.z - b.p.z) < .8 && Math.random() < dt * (this.human(q.t) ? .35 : this.R.steal)) { this.win(q, p, 1); break; } } }
    else { this.freeBall(dt); if (this.state !== 'play') return; this.pickup(); }
    this.exc = Math.max(0, this.exc - dt);
  },
  win(p, from, ch) { p.won = true; if (Math.random() > ch) return; from.cd = .7; from.stun = .35; this.take(p); p.lunge = Math.min(p.lunge, .12); p.cd = .5; thump(.35); const s = toScreen(V(p.x, 2.3, p.z), camera); pop(s.x, s.y, this.human(p.t) ? 'Won it!' : 'Tackled', p.t ? this.R.col : '#ff6a7a', 34); dust.spawn(this.b.p, 10, ['#6ab04a', '#8a6a3a'], 2, .05, -7, .5); if (this.human(p.t)) buzz(45, p.t); if (this.human(from.t)) buzz(90, from.t); },
  drive(p, dt) { const pl = players[p.t], m = hyp(pl.jx, pl.jy), b = this.b; if (p.recv > 0 && !b.own && m < .85) { this.chase(p, dt, MAX); return; } if (m < .15) { if (!b.own && b.v.length() > 1 && hyp(b.p.x - p.x, b.p.z - p.z) < 4) this.chase(p, dt, MAX * .9); else this.move(p, 0, 0, dt); return; } const s = Math.min(1, m) * MAX * (b.own === p ? .93 : 1.04) / m; this.move(p, pl.jx * s, -pl.jy * s, dt); },
  chase(p, dt, sp) { const b = this.b; let bt = 0; for (let k = 0; k < 12; k++) { const T = k * .12, x = b.p.x + b.v.x * T * .9, z = b.p.z + b.v.z * T * .9; bt = T; if (hyp(x - p.x, z - p.z) < sp * T + .4) break; } this.steer(p, b.p.x + b.v.x * bt * .9, b.p.z + b.v.z * bt * .9, sp, dt, .2); },
  ai(p, dt) {
    const b = this.b, own = b.own, sp = MAX * (this.human(p.t) ? .92 : this.R.sp), tm = squad.filter(q => q.t === p.t && !q.gk);
    if (own === p) return this.aiBall(p, dt, sp);
    const mates = tm.filter(q => q !== this.ctl[p.t] && q.lunge <= 0), rank = mates.map(q => [hyp(q.x - b.p.x, q.z - b.p.z), q]).sort((x, y) => x[0] - y[0]).findIndex(r => r[1] === p);
    if (!own && (p.recv > 0 || (rank === 0 && !(this.ctl[p.t] && this.ctl[p.t].recv > 0)))) return this.chase(p, dt, sp);
    const [hx, hz] = HOME[p.k], att = own ? own.t === p.t : this.poss === p.t;
    if (att) { const push = clamp(b.p.x * p.s * .75 + 5, -4, 15); let x = p.s * clamp(hx + push, -L + 3, L - 4), z = p.s * hz * .95 + Math.sin(this.clock * .7 + p.k * 2) * 1.6; for (const q of squad) if (q.t !== p.t) { const d = hyp(q.x - x, q.z - z); if (d < 2.4) z += (z > q.z ? 1 : -1) * (2.4 - d); } if (own && hyp(own.x - x, own.z - z) < 4) z += z > own.z ? 3 : -3; return this.steer(p, x, clamp(z, -W + 1, W - 1), sp * .86, dt, 1.6); }
    if (own && !own.gk) { // defending: one presses, one covers the way to goal, the rest mark
      if (rank === 0 && !(this.human(p.t) && hyp(own.x - p.x, own.z - p.z) > 6)) { const d = hyp(b.p.x - p.x, b.p.z - p.z); if (d < 1.7 && p.cd <= 0 && Math.random() < dt * (this.human(p.t) ? .25 : this.R.steal * 1.1)) { p.cd = 1.6; return this.tackle(p); } return this.steer(p, b.p.x + own.vx * .12, b.p.z + own.vz * .12, sp * (this.human(p.t) ? .8 : 1), dt, .2); }
      if (rank === 1) return this.steer(p, lerp(own.x, -p.s * L, .42), own.z * .5, sp * .92, dt, 1); const ma = squad.filter(q => q.t !== p.t && !q.gk && q !== own).sort((x, y) => hyp(x.x - p.x, x.z - p.z) - hyp(y.x - p.x, y.z - p.z))[0]; if (ma) return this.steer(p, lerp(ma.x, -p.s * L, .2), ma.z * .86, sp * .86, dt, 1); }
    this.steer(p, p.s * (hx + clamp(b.p.x * p.s * .5, -7, 7)), p.s * hz * .8 + b.p.z * .2, sp * .8, dt, 1.6);
  },
  aiBall(p, dt, sp) {
    const gx = p.s * L, d = hyp(gx - p.x, p.z); p.think -= dt; let near = 9, foe = null; for (const q of squad) if (q.t !== p.t && !q.gk) { const e = hyp(q.x - p.x, q.z - p.z); if (e < near) { near = e; foe = q; } }
    if (p.think <= 0) { p.think = this.R.think * rand(.7, 1.3); if (d < this.R.range && Math.random() < (d < 8.5 ? .85 : .5)) { this.shoot(p, rand(.2, .85), pick([-1, 1]) * rand(.55, 1), this.R.acc); return; } if (near < 1.9 && Math.random() < .75 || Math.random() < .16) { this.pass(p, [p.s, 0], true); return; } }
    let ax = gx - p.x, az = -p.z * .8; const n = hyp(ax, az) || 1; ax /= n; az /= n; if (foe && near < 3 && (foe.x - p.x) * ax + (foe.z - p.z) * az > -.3) { const s = (foe.z - p.z) > 0 ? -1 : 1; az += s * (3 - near) * .7; } if (Math.abs(p.z) > W - 2) az -= Math.sign(p.z) * .8; const m = hyp(ax, az); this.move(p, ax / m * sp * .95, az / m * sp * .95, dt);
  },
  keeper(p, dt) {
    const b = this.b, gx = -p.s * L, S = this.shot; if (b.own === p) { this.move(p, 0, 0, dt); let d = ((0 + (p.s < 0 ? Math.PI : 0) - p.a + 9.42478) % 6.28319) - 3.14159; p.a += d * Math.min(1, dt * 8); p.dive = lerp(p.dive, 0, dt * 6); p.dy = 0; if ((p.hold -= dt) <= 0) this.pass(p, [p.s, 0], true); return; }
    if (S && S.gk === p && !S.done) { S.t += dt; if (S.t > S.react) { const v = 4.2 + S.skill * 2.6, dz = clamp(S.z, -GW / 2, GW / 2) - p.z; p.z += clamp(dz, -v * dt, v * dt); p.dive = lerp(p.dive, clamp((S.z - p.z0) / 2, -1, 1), 1 - Math.exp(-dt * 12)); p.dy = S.y; } else p.z0 = p.z; p.vx = p.vz = 0;
      if ((b.p.x - (gx + p.s * .7)) * p.s < 0) { S.done = true; const e = hyp(b.p.z - p.z, Math.max(0, b.p.y - 1.9) * 1.2), v = b.v.length(), ch = clamp(1.25 - e * 1.05, 0, 1) * clamp(1.55 - v / 38, .5, 1) * (.62 + S.skill * .42); if (Math.abs(b.p.z) < GW / 2 + .3 && b.p.y < GH + .2 && Math.random() < ch) { this.saves[p.t]++; roar(.6); this.exc = 1; const s = toScreen(V(p.x, 2.2, p.z), camera); pop(s.x, s.y, v < 20 && e < .5 ? 'Held!' : 'What a save!', '#ffe27a', 44); thump(.5); fx.hit(.5, { stop: .05 }); if (v < 20 && e < .5) this.take(p); else { b.v.set(p.s * rand(3, 7), rand(2, 5), (b.p.z >= p.z ? 1 : -1) * rand(3, 7)); b.curl = 0; b.last = p; p.cd = .5; } } } return; }
    p.dive = lerp(p.dive, 0, 1 - Math.exp(-dt * 5)); p.dy = 0; const out = clamp(5 - Math.abs(b.p.x - gx) * .28, 0, 1.6); this.steer(p, gx + p.s * (.7 + out), clamp(b.p.z * .3, -1.7, 1.7), 4, dt, .5); p.a = Math.atan2(b.p.z - p.z, b.p.x - p.x);
    if (!b.own && p.cd <= 0 && hyp(b.p.x - p.x, b.p.z - p.z) < 1 && b.p.y < 2 && b.v.length() < 13) this.take(p); else if (b.own && b.own.t !== p.t && hyp(b.p.x - p.x, b.p.z - p.z) < .75 && Math.random() < dt * 5) this.take(p);
  },
  pickup() { const b = this.b, v = b.v.length(); let n = null, nd = 1; for (const p of squad) { if (p.gk || p.cd > 0 || p.stun > 0 || (this.shot && !this.shot.done && p.t === this.shot.by.t)) continue; const d = hyp(b.p.x - p.x, b.p.z - p.z), r = (v > 17 ? .38 : .72) + (p.recv > 0 ? .25 : 0) + (p.lunge > 0 ? .3 : 0); if (b.p.y < 1.25 && d < r && d < nd) { nd = d; n = p; } } if (!n) return; if (v > 17) { b.v.multiplyScalar(-.25); b.v.y = 2; b.v.z += rand(-4, 4); n.cd = .3; if (this.shot) this.shot.done = true; thump(.4); const s = toScreen(V(n.x, 2.2, n.z), camera); pop(s.x, s.y, 'Blocked', '#fff', 30); return; } if (n.lunge > 0) n.won = true; this.take(n); thump(.12); },
  freeBall(dt) {
    const b = this.b, p = b.p, v = b.v, n = 3, h = dt / n; for (let k = 0; k < n; k++) {
      v.y -= G * h; v.z += b.curl * h; const px = p.x; p.addScaledVector(v, h); if (p.y < BR) { p.y = BR; if (v.y < -1.2) { v.y *= -.58; if (v.y > 1) thump(.05 + v.y * .03); } else v.y = 0; } const roll = p.y < BR + .02 ? .75 : .12; v.x *= 1 - roll * h; v.z *= 1 - roll * h;
      const s = Math.sign(p.x), inG = Math.abs(p.z) < GW / 2 - BR * .5 && p.y < GH - BR * .5;
      if (this.state === 'goal') { if (Math.abs(p.x) > L + 1.1) { p.x = s * (L + 1.1); v.x *= -.1; v.z *= .3; } if (Math.abs(p.x) > L) p.z = clamp(p.z, -GW / 2 + .2, GW / 2 - .2); else if (Math.abs(p.z) > W - BR) v.z *= -.6; }
      else if (Math.abs(p.x) > L - BR * .5 && Math.abs(px) <= Math.abs(p.x)) { if (inG && Math.abs(p.x) > L + BR) { this.goal(s > 0 ? 0 : 1); return; } if (!inG) { const post = Math.abs(Math.abs(p.z) - GW / 2) < .3 && p.y < GH + .2 || Math.abs(p.y - GH) < .25 && Math.abs(p.z) < GW / 2; p.x = s * (L - BR * .5); v.x *= -.55; if (this.shot && !this.shot.done) { this.shot.done = true; } if (post) { tone(620, .5, { vol: .3, type: 'triangle' }); fx.hit(.6, { stop: .05 }); roar(.6); pop(view.W / 2, view.H * .3, 'Off the post!', '#fff', 50); } else if (Math.abs(v.x) > 3) thump(.3); } }
      if (Math.abs(p.z) > W - BR) { p.z = Math.sign(p.z) * (W - BR); v.z *= -.6; b.curl = 0; if (Math.abs(v.z) > 3) thump(.2); }
    } if (p.y > 9) v.y = Math.min(v.y, 0);
  },
  goal(t) {
    if (this.state !== 'play') return; this.score[t]++; this.scorer = t; this.state = 'goal'; this.after = 4.2; this.goalI = this.rec.length; this.knee = 0; this.hero = (this.b.last && this.b.last.t === t && !this.b.last.gk ? this.b.last : squad.find(p => p.t === t && p.k === 4)); this.sign(); if (this.shot) this.shot.done = true; const g = goals[t ? 0 : 1], b = this.b; g.hit(g.g.worldToLocal(b.p.clone()), clamp(b.v.length() / 20, .5, 1.3)); b.v.multiplyScalar(.18); const me = this.human(t);
    fx.slow(.7, .3); fx.hit(1.3, { stop: .08, dir: [t ? -1 : 1, .5] }); roar(me ? 1.3 : .7); arena.excite(me ? 1.6 : .5); if (me) { sfx.cheer(); buzz(300, t); for (let i = 0; i < 5; i++) confetti.spawn(V((t ? -1 : 1) * L + rand(-2, 2), rand(3, 5), rand(-5, 5)), 40, ['#ff3a5a', '#ffd84a', '#5fe08a', '#5fb8ff', '#ffffff'], 6, .07, -3, 2.6); } if (this.duo() && !me) buzz(120, 1 - t);
    pop(view.W / 2, view.H * .36, t === 0 || this.duo() ? 'GOOOAL!' : this.R.name + ' score', t ? (this.duo() ? PCOLORS[1] : this.R.col) : '#ffd84a', 110);
  },
  draw(dt, t) {
    const b = this.b; if (this.state !== 'play' && this.state !== 'goal') b.sv = null; ballM.place(b.p); ballM.spin(b.own ? (b.sv || V(0, 0, 0)) : b.v, dt); goals.forEach(g => g.update(dt)); arena.update(dt, t); dust.update(dt); confetti.update(dt); rings.update(dt);
    { const fast = b.own === null && b.v.length() > 13 && (this.state === 'play' || this.state === 'replay' || this.state === 'goal'); for (let i = TN - 1; i > 0; i--) trailQ[i].copy(trailQ[i - 1]); trailQ[0].copy(b.p); if (!fast) this.tw = lerp(this.tw || 0, 0, 1 - Math.exp(-dt * 9)); else this.tw = 1; for (let i = 0; i < TN; i++) { const p = trailQ[i], w = .13 * (1 - i / TN) * this.tw; trailP.set([p.x, p.y + w, p.z, p.x, p.y - w, p.z], i * 6); } trailG.attributes.position.needsUpdate = true; trail.visible = this.tw > .05; }
    for (const p of squad) { const m = p.m; m.g.position.set(p.x, 0, p.z); m.g.visible = !(this.state === 'replay' && hyp(p.x - this.rcam.x, p.z - this.rcam.z) < 3.4); m.g.rotation.y = Math.PI / 2 - p.a; m.stun = p.gk ? 0 : p.stun; m.dive = 0; m.ready = 0; m.hold = 0; if (p.gk && this.state !== 'select') { const d = p.dive || 0; if (Math.abs(d) > .03) { m.g.rotation.y = p.s > 0 ? Math.PI / 2 : -Math.PI / 2; m.dive = d * (p.s > 0 ? 1 : -1); m.reach = p.dy || 1; } else if (b.own === p) m.hold = 1; else m.ready = clamp(1.25 - Math.abs(b.p.x + p.s * L) / 17, 0, 1); } if (this.state === 'select') { m.mood = p.k === 4 ? 3 : 0; if (p.k === 4 && Math.sin(t * .9 + p.t * 2) > .4) m.cheer = .2; } m.animate(dt, hyp(p.vx, p.vz), t); }
    marks.forEach((m, i) => { const c = this.state === 'select' || this.state === 'goal' || this.state === 'replay' ? null : this.ctl[i]; m.r.rotation.z = t * 1.6; m.visible = !!c; if (c) { m.position.set(c.x, 0, c.z); m.a.position.y = 2.4 + Math.sin(t * 5) * .07; } });
    // camera follows the ball, leaning in near the goals
    const k = 1 - Math.exp(-dt * 3.2), bx = clamp(b.p.x + (b.own ? b.own.vx * .5 : b.v.x * .15), -L, L), near = ss(12, 21, Math.abs(bx)); this.camX = lerp(this.camX || 0, clamp(bx * .86, -16.5, 16.5), k); this.camZ = lerp(this.camZ || 0, b.p.z * .28, k); this.zoom = lerp(this.zoom || 0, near, k * .7);
    if (this.state === 'select') { camera.position.set(Math.sin(t * .22) * 2.2, 1.55 + Math.sin(t * .17) * .15, 12.6); camera.lookAt(0, .72, 3.4); } else if (this.state === 'replay') { camera.position.copy(this.rcam); if (this.rback) camera.lookAt((this.scorer ? -1 : 1) * L, 1.1 + this.b.p.y * .2, this.b.p.z * .5); else camera.lookAt(this.b.p.x * .8 + this.rcam.x * .2, 1 + this.b.p.y * .3, this.b.p.z * .8); camera.fov = lerp(camera.fov, this.rback ? 40 : 34, k); camera.updateProjectionMatrix(); }
    else if (this.state === 'goal' && this.after < 3.5) { const h = this.hero, q = 1 - Math.exp(-dt * 2.6); this.gc = this.gc || camera.position.clone(); this.gl = this.gl || V(b.p.x, .8, b.p.z); this.gc.lerp(V(h.x * .92 - Math.sign(h.x) * 1.5, 2.3, Math.min(h.z + 7, 12.5)), q); this.gl.lerp(V(h.x, 1.05, h.z), q * 1.4); camera.position.copy(this.gc); camera.lookAt(this.gl); }
    else { this.gc = this.gl = null; camera.position.set(this.camX, 11.4 - this.zoom * 2.4, 20.2 - this.zoom * 3.4 + this.camZ); camera.lookAt(this.camX + (b.p.x - this.camX) * .12, .4, this.camZ - .8); if (this.state === 'count' && this.sweep) { const u = ss(0, 1, clamp(this.t / 3, 0, 1)); camera.position.lerp(V(-26, 6.5, 13), u); const d = V(0, 0, -1).applyQuaternion(camera.quaternion).multiplyScalar(20).add(camera.position); camera.lookAt(lerp(d.x, 6, u), lerp(d.y, 5.5, u), lerp(d.z, -8, u)); } }
  },
  cards() { const { W, H } = view, w = W * .26, g = W * .03, x0 = (W - w * 3 - g * 2) / 2; return RIVALS.map((r, i) => ({ x: x0 + i * (w + g), y: H * .6, w, h: H * .24 })); },
  draw2d(t) {
    const { W, H } = view;
    if (this.state === 'select') {
      const g = ctx.createLinearGradient(0, H * .45, 0, H); g.addColorStop(0, 'rgba(6,12,30,0)'); g.addColorStop(1, 'rgba(6,12,30,.8)'); ctx.fillStyle = g; ctx.fillRect(0, H * .45, W, H * .55); text('Football', W / 2, H * .12, H * .12, '#fff', 'center', 800, 12); text(inp.touch ? 'Tap your rival' : 'Point at your rival and press A', W / 2, H * .215, H * .036, '#eafff0', 'center', 700, 6);
      this.cards().forEach((c, i) => { const r = RIVALS[i], on = i === this.hover, up = on ? H * .015 : 0, y = c.y - up, hh = c.h + up, x = c.x + c.w / 2; plate(c.x, y, c.w, hh, H * .035, on ? .92 : .7); ctx.save(); rrect(c.x, y, c.w, hh, H * .035); ctx.clip(); ctx.fillStyle = r.col; ctx.fillRect(c.x, y, c.w, H * .012); ctx.restore(); if (on) { ctx.lineWidth = H * .007; ctx.strokeStyle = r.col; rrect(c.x, y, c.w, hh, H * .035); ctx.stroke(); }
        fit(r.name, x, y + hh * .36, H * .05, c.w * .88, '#fff'); text(['Easy', 'Medium', 'Hard'][i], x, y + hh * .62, H * .034, r.col, 'center', 800); for (let k = 0; k < 3; k++) { ctx.fillStyle = k <= i ? r.col : 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.arc(x + (k - 1) * H * .032, y + hh * .82, H * .009, 0, 7); ctx.fill(); } }); if (!inp.touch) { text('Two phones? Player 2 is the other team', W / 2, H * .93, H * .028, '#cfe0f5', 'center', 600, 5); pointer('#5fe08a'); } return; }
    if (this.state === 'replay') { ctx.fillStyle = '#05070f'; ctx.fillRect(0, 0, W, H * .09); ctx.fillRect(0, H * .91, W, H * .09); ctx.fillStyle = Math.sin(t * 6) > 0 ? '#ff4a4a' : 'rgba(255,74,74,.35)'; ctx.beginPath(); ctx.arc(W * .05, H * .045, H * .014, 0, 7); ctx.fill(); text('Replay', W * .068, H * .047, H * .036, '#fff', 'left', 800); text(this.score[0] + ' – ' + this.score[1], W * .95, H * .047, H * .044, '#ffd84a', 'right', 800); if (!inp.touch) keycap('A', 'Skip', W / 2, H * .955, H * .03); return; }
    const d = this.duo(), n0 = d ? 'P1' : 'YOU', n1 = d ? 'P2' : this.R.name, sec = Math.max(0, Math.ceil(HALF - this.clock)), w = H * .74, x = W / 2 - w / 2, y = H * .03, h = H * .062;
    const c1 = d ? PCOLORS[1] : this.R.col, hot = this.state === 'play' && sec <= 10; plate(x, y, w, h * 1.12, h * .4, .8); ctx.save(); rrect(x, y, w, h * 1.12, h * .4); ctx.clip(); ctx.fillStyle = '#e0263a'; ctx.fillRect(x, y, h * .22, h * 1.12); ctx.fillStyle = c1; ctx.fillRect(x + w - h * .22, y, h * .22, h * 1.12); ctx.fillStyle = '#ffd84a'; ctx.fillRect(W / 2 - w * .13, y, w * .26, h * 1.12); ctx.restore(); fit(n0, x + w * .2, y + h * .6, h * .56, w * .3, '#fff'); fit(n1, x + w * .8, y + h * .6, h * .56, w * .3, '#fff'); text(this.score[0] + ' – ' + this.score[1], W / 2, y + h * .6, h * .78, '#0b0e24', 'center', 800);
    plate(W / 2 - H * .085, y + h * 1.2, H * .17, H * .042, H * .02, hot ? .9 : .6); text((this.half === 1 ? '1st' : '2nd') + '  ' + Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'), W / 2, y + h * 1.2 + H * .022, H * .029, hot ? '#ff8c7a' : '#fff', 'center', 800);
    if (this.state === 'over') { results(this.over.title, this.over.lines, this.over.best, '#1f9a4a'); return; }
    if (this.state === 'half') text('Half time', W / 2, H * .42, H * .1, '#fff', 'center', 800, 12); if (this.state === 'count' && this.t > .2) { if (this.sweep) { text(n0 + '  v  ' + n1, W / 2, H * .4, H * .085, '#fff', 'center', 800, 12); } else text('Kick-off', W / 2, H * .36, H * .08, '#fff', 'center', 800, 10); }
    if (this.state === 'play') { const c = this.ctl[0], own = this.b.own, dist = c ? Math.abs(L - c.x) : 99; let s = ''; if (own === c && dist < 13) s = 'Flick to shoot!'; else if (this.half === 1 && this.clock < 30) s = own === c ? 'A = pass · flick = shoot' : own && own.t ? 'A = tackle' : ''; if (s && !d) text(s, W / 2, H * .93, H * .04, dist < 13 && own === c ? '#ffd84a' : '#eafff0', 'center', 800, 7); }
  }
};
const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
glow(Football, { strength: .22, radius: .45, threshold: 1.1, vignette: .28, sat: 1.12 });
