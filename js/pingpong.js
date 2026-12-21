// Ping Pong: the paddle follows your phone 1:1 (aim = position, roll/tilt = face angle) and the ball
// bounces off it with real reflection physics plus the paddle's own velocity. First to 11, win by 2.
// Table coordinates: centre at the origin, your end at +z, the CPU's end at -z, y up.
import { THREE, view, ctx, inp, sfx, buzz, go, games, text, rrect, results, canvasTex, Particles, store, clamp, lerp, rand, pick, D2R, tone, noise } from './core.js?v=7';

const T = { hl: 1.37, hw: .7625, top: .76, netH: .1525 };
const R = .02, G = 9.8;
const ASSIST = .75;            // 0 = pure physics, 1 = every hit lands on the table
const PADDLE_Z = 1.62, CPU_Z = -1.66;

// ---------- scene ----------
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x14182e);
scene.fog = new THREE.Fog(0x14182e, 9, 26);
const camera = new THREE.PerspectiveCamera(52, view.W / view.H, .05, 100);
camera.position.set(0, 1.5, 2.85);
camera.lookAt(0, .78, -.9);
scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x2a2238, .55));
const spot = new THREE.SpotLight(0xffffff, 60, 14, .7, .45, 1.2);
spot.position.set(0, 4.2, .4); spot.target.position.set(0, .76, 0); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -.0005;
scene.add(spot, spot.target);
const fill = new THREE.DirectionalLight(0x9fb4ff, .5); fill.position.set(-3, 3, 4); scene.add(fill);

// floor + surroundings
const floorTex = canvasTex(256, 256, (c, w, h) => {
  c.fillStyle = '#8a3b2c'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#93412f' : '#7f3628'; c.fillRect(0, i * 32, w, 31); }
}, [6, 6]);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshStandardMaterial({ map: floorTex, roughness: .8 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
{
  const bm = new THREE.MeshStandardMaterial({ map: canvasTex(512, 64, (c, w, h) => { c.fillStyle = '#1b3f8a'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = '800 34px "Baloo 2", system-ui'; c.textBaseline = 'middle'; for (let x = 20; x < w; x += 250) c.fillText('SWING! PONG', x, h / 2); }) });
  for (const [x, z, ry] of [[0, -4.2, 0], [-3.4, -1, Math.PI / 2], [3.4, -1, -Math.PI / 2]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(6.5, .7, .05), bm); b.position.set(x, .35, z); b.rotation.y = ry; scene.add(b);
  }
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(30, 10), new THREE.MeshStandardMaterial({ color: 0x1c2140, roughness: 1 }));
  wall.position.set(0, 5, -7); scene.add(wall);
  // hanging lamps
  for (const x of [-2.2, 2.2]) {
    const l = new THREE.Mesh(new THREE.ConeGeometry(.35, .3, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0x222633, side: THREE.DoubleSide }));
    l.position.set(x, 3.6, -1); scene.add(l);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(.09, 12, 10), new THREE.MeshBasicMaterial({ color: 0xfff2c8 })); bulb.position.set(x, 3.5, -1); scene.add(bulb);
  }
}
// table
{
  const top = new THREE.Mesh(new THREE.BoxGeometry(T.hw * 2, .03, T.hl * 2), new THREE.MeshStandardMaterial({ color: 0x1f5fa8, roughness: .45 }));
  top.position.y = T.top - .015; top.receiveShadow = true; top.castShadow = true; scene.add(top);
  const lm = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const ln = (w, d, x, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, .002, d), lm); m.position.set(x, T.top + .001, z); scene.add(m); };
  ln(.02, T.hl * 2, -T.hw + .01, 0); ln(.02, T.hl * 2, T.hw - .01, 0); ln(T.hw * 2, .02, 0, T.hl - .01); ln(T.hw * 2, .02, 0, -T.hl + .01); ln(.006, T.hl * 2, 0, 0);
  const legM = new THREE.MeshStandardMaterial({ color: 0x222633, metalness: .6, roughness: .4 });
  for (const x of [-.6, .6]) for (const z of [-1.1, 1.1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(.06, T.top - .03, .06), legM); l.position.set(x, (T.top - .03) / 2, z); l.castShadow = true; scene.add(l); }
  const netTex = canvasTex(256, 32, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(20,20,30,.85)'; for (let x = 0; x <= w; x += 4) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y <= h; y += 4) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } });
  const net = new THREE.Mesh(new THREE.PlaneGeometry(1.83, T.netH), new THREE.MeshBasicMaterial({ map: netTex, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  net.position.set(0, T.top + T.netH / 2, 0); scene.add(net);
  const band = new THREE.Mesh(new THREE.BoxGeometry(1.83, .012, .006), lm); band.position.set(0, T.top + T.netH, 0); scene.add(band);
  for (const x of [-.915, .915]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.02, T.netH + .02, .04), legM); p.position.set(x, T.top + T.netH / 2, 0); scene.add(p); }
}
// paddles
function makePaddle(rubber) {
  const g = new THREE.Group();
  const blade = new THREE.Mesh(new THREE.CylinderGeometry(.085, .085, .012, 32), [new THREE.MeshStandardMaterial({ color: 0xc89a5a }), new THREE.MeshStandardMaterial({ color: rubber, roughness: .7 }), new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: .7 })]);
  blade.rotation.x = Math.PI / 2; blade.scale.set(1, 1, 1.12); g.add(blade);   // face normal along -z (towards the opponent)
  const handle = new THREE.Mesh(new THREE.BoxGeometry(.028, .1, .022), new THREE.MeshStandardMaterial({ color: 0x8a5a2b }));
  handle.position.y = -.13; g.add(handle);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  scene.add(g);
  return g;
}
const myPaddle = makePaddle(0xd8233a);
const cpuPaddle = makePaddle(0x111111);
cpuPaddle.rotation.y = Math.PI;
// CPU body
const cpuBody = new THREE.Group();
{
  const shirt = new THREE.MeshStandardMaterial({ color: 0x2fa35a }), skin = new THREE.MeshStandardMaterial({ color: 0xf1c08f });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(.2, .45, 6, 12), shirt); torso.position.y = 1.15; cpuBody.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.15, 18, 14), skin); head.position.y = 1.68; cpuBody.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(.155, 18, 10, 0, Math.PI * 2, 0, Math.PI * .5), new THREE.MeshStandardMaterial({ color: 0x3a2412 })); hair.position.y = 1.7; cpuBody.add(hair);
  for (const x of [-.1, .1]) { const l = new THREE.Mesh(new THREE.CapsuleGeometry(.08, .6, 4, 8), new THREE.MeshStandardMaterial({ color: 0x223 })); l.position.set(x, .45, 0); cpuBody.add(l); }
  cpuBody.traverse(o => { if (o.isMesh) o.castShadow = true; });
  cpuBody.position.z = -2.1; scene.add(cpuBody);
}
// ball
const ballM = new THREE.Mesh(new THREE.SphereGeometry(.024, 20, 14), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x444444, roughness: .4 }));
ballM.castShadow = true; scene.add(ballM);
const TRAIL = 10, trail = [];
for (let i = 0; i < TRAIL; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(.02, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff6d0, transparent: true, opacity: .4 * (1 - i / TRAIL), depthWrite: false })); m.scale.setScalar(1 - i / TRAIL * .6); scene.add(m); trail.push(m); }
const trailPts = [];
const sparks = new Particles(scene, 200, true);

const sfxP = {
  paddle(v) { tone(1100 + v * 30, .05, { vol: .35, f2: 600 }); noise(.03, { f: 3000, vol: .3 }); },
  table() { tone(1600, .04, { vol: .3, f2: 900 }); },
  net() { tone(300, .08, { type: 'triangle', vol: .2 }); }
};

// ---------- paddle from the phone ----------
const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _n = new THREE.Vector3();
function paddleTarget() {
  // turning moves the paddle sideways, tilting moves it up/down; roll and tilt angle the face
  const x = clamp(inp.ayaw / 30, -1.35, 1.35) * .8;
  const y = T.top + .2 + clamp(inp.apitch / 26, -1, 1.5) * .3;
  _e.set(-.08, -clamp(inp.ayaw, -60, 60) * D2R * .45, -inp.sroll * D2R, 'YXZ');   // slightly closed face; height comes from tilt, not face angle
  _q.setFromEuler(_e);
  return { x, y, q: _q };
}
// launch helper: velocity that lands at (tx, tz) on the table after time t, raised if needed to clear the net
function aimVel(p, tx, tz, t) {
  const v = new THREE.Vector3();
  for (let i = 0; i < 25; i++) {
    v.set((tx - p.x) / t, 0, (tz - p.z) / t);
    v.y = (T.top + R - p.y + .5 * G * t * t) / t;
    const tn = -p.z / v.z;
    if (tn <= 0 || tn >= t || p.y + v.y * tn - .5 * G * tn * tn > T.top + T.netH + R + .06) break;
    t *= 1.06;
  }
  return v;
}

export const Pong = {
  id: 'pong', scene, camera,
  enter() {
    Object.assign(this, { score: [0, 0], pointNo: 0, state: 'count', t: 3.4, msg: '', msgT: 0, rally: 0 });
    this.ball = { p: new THREE.Vector3(0, 1, PADDLE_Z), v: new THREE.Vector3(), live: false, last: '', bounceMine: 0, bounceCpu: 0 };
    this.pad = { p: new THREE.Vector3(0, 1, PADDLE_Z), v: new THREE.Vector3(), hist: [] };
    this.cpu = { x: 0, y: 1 };
    sparks.clear();
  },
  server() { return Math.floor(this.pointNo / 2) % 2 === 0 ? 'me' : 'cpu'; },
  startPoint() {
    const b = this.ball; b.live = false; b.bounceMine = b.bounceCpu = 0; this.rally = 0; b.last = '';
    if (this.server() === 'me') { this.state = 'serve'; this.t = 0; }
    else { this.state = 'cpuServe'; this.t = 1.2; }
  },
  point(winner, why) {
    if (this.state !== 'rally') return;
    this.ball.live = false;
    this.score[winner === 'me' ? 0 : 1]++; this.pointNo++;
    this.msg = why; this.msgT = 1.6;
    winner === 'me' ? (sfx.cheer(), buzz(60)) : sfx.buzzer();
    const [a, c] = this.score;
    if ((a >= 11 || c >= 11) && Math.abs(a - c) >= 2) {
      this.state = 'over'; this.won = a > c;
      this.isBest = this.won && a - c > store.get('pong'); if (this.isBest) store.set('pong', a - c);
    } else { this.state = 'between'; this.t = 1.5; }
  },
  press(k) {
    if (this.state === 'over') { if (k === 'a') this.enter(); else go(games.menu); return; }
    if (k === 'b') go(games.menu);
  },
  swingStart() {},
  // ---- per frame ----
  updatePaddle(dt) {
    const tg = paddleTarget(), P = this.pad;
    P.p.set(tg.x, tg.y, PADDLE_Z);
    myPaddle.position.copy(P.p); myPaddle.quaternion.copy(tg.q);
    // paddle velocity over the last ~70 ms, plus a forward push from how fast you're swinging
    const tn = performance.now() / 1000;
    P.hist.push({ t: tn, p: P.p.clone() });
    while (P.hist.length > 2 && tn - P.hist[1].t > .07) P.hist.shift();
    const o = P.hist[0], span = tn - o.t;
    if (span > .01) P.v.subVectors(P.p, o.p).divideScalar(span); else P.v.set(0, 0, 0);
    P.v.multiplyScalar(.45); P.v.y *= .3;
    P.v.z = -clamp((inp.speed - 60) / 110, 0, 7);
  },
  update(dt) {
    this.msgT -= dt;
    this.updatePaddle(dt);
    const b = this.ball;
    if (this.state === 'count') { const bf = Math.ceil(this.t); this.t -= dt; if (Math.ceil(this.t) !== bf) sfx.beep(this.t <= 0); if (this.t <= 0) this.startPoint(); }
    else if (this.state === 'between') { this.t -= dt; if (this.t <= 0) this.startPoint(); }
    else if (this.state === 'serve') {
      // ball floats in front of your paddle; swing to serve
      this.t += dt;
      b.p.set(this.pad.p.x, this.pad.p.y + .12 + Math.sin(this.t * 6) * .03, PADDLE_Z - .12);
      if (this.t > .4 && inp.speed > 260) {
        const tx = clamp(inp.ayaw / 30 * .5, -.55, .55);
        b.v.copy(aimVel(b.p, tx, rand(-1.15, -.6), lerp(.75, .5, clamp((inp.speed - 260) / 700, 0, 1))));
        b.live = true; b.last = 'me'; this.state = 'rally'; sfxP.paddle(4); buzz(30); this.rally = 1;
      }
    } else if (this.state === 'cpuServe') {
      this.t -= dt;
      b.p.set(this.cpu.x, T.top + .3, CPU_Z + .1);
      if (this.t <= 0) {
        b.v.copy(aimVel(b.p, rand(-.5, .5), rand(.6, 1.15), rand(.6, .75)));
        b.live = true; b.last = 'cpu'; this.state = 'rally'; sfxP.paddle(3); this.rally = 1;
      }
    }
    if (this.state === 'rally' && b.live) this.physics(dt);
    this.cpuAI(dt);
    // visuals
    ballM.visible = this.state !== 'count' && this.state !== 'over' && (b.live || this.state === 'serve' || this.state === 'cpuServe');
    ballM.position.copy(b.p);
    trailPts.unshift(b.p.clone()); if (trailPts.length > TRAIL) trailPts.pop();
    const fast = b.live && b.v.length() > 4;
    trail.forEach((m, i) => { m.visible = ballM.visible && fast && i < trailPts.length; if (m.visible) m.position.copy(trailPts[i]); });
    cpuPaddle.position.set(this.cpu.x, this.cpu.y, CPU_Z);
    cpuBody.position.x = lerp(cpuBody.position.x, this.cpu.x - .25, .2);
    sparks.update(dt);
  },
  physics(dt) {
    const b = this.ball, steps = 6, h = dt / steps;
    for (let s = 0; s < steps && b.live; s++) {
      const prev = b.p.clone();
      b.v.y -= G * h; b.v.multiplyScalar(1 - .04 * h);
      b.p.addScaledVector(b.v, h);
      // net
      if (prev.z * b.p.z < 0 && b.p.y < T.top + T.netH + R && Math.abs(b.p.x) < .915) {
        b.p.z = prev.z > 0 ? .03 : -.03; b.v.z *= -.2; b.v.x *= .3; sfxP.net();
        this.point(b.last === 'me' ? 'cpu' : 'me', 'Net'); return;
      }
      // table
      if (b.v.y < 0 && b.p.y <= T.top + R && prev.y > T.top + R - .02 && Math.abs(b.p.x) <= T.hw && Math.abs(b.p.z) <= T.hl) {
        b.p.y = T.top + R; b.v.y *= -.88; b.v.x *= .97; b.v.z *= .97; sfxP.table();
        const mine = b.p.z > 0;
        if (b.last === 'me') {
          if (mine) { this.point('cpu', 'Bounced on your side'); return; }
          if (++b.bounceCpu >= 2) { this.point('me', 'Point!'); return; }
        } else {
          if (!mine) { this.point('me', 'CPU fault'); return; }
          if (++b.bounceMine >= 2) { this.point('cpu', 'Missed it'); return; }
        }
      }
      // your paddle: swept test of the ball against the paddle face
      if (b.last === 'cpu' && b.bounceMine === 1 && b.v.z > 0) {
        _n.set(0, 0, -1).applyQuaternion(myPaddle.quaternion);
        const d0 = prev.clone().sub(this.pad.p).dot(_n), d1 = b.p.clone().sub(this.pad.p).dot(_n);
        const crossed = d0 > -.01 && d1 < .05;
        const lat = b.p.clone().sub(this.pad.p); lat.addScaledVector(_n, -lat.dot(_n));
        if (crossed && lat.length() < .16) { this.hitByMe(); continue; }
      }
      // fell off / out
      if (b.p.y < .3 || Math.abs(b.p.z) > 3.2 || Math.abs(b.p.x) > 2.5) {
        if (b.last === 'me') this.point(b.bounceCpu ? 'me' : 'cpu', b.bounceCpu ? 'Point!' : 'Out');
        else this.point(b.bounceMine ? 'cpu' : 'me', b.bounceMine ? 'Missed it' : 'Out');
        return;
      }
    }
  },
  hitByMe() {
    const b = this.ball, P = this.pad;
    // reflect relative to the moving paddle
    const vr = b.v.clone().sub(P.v), vn = vr.dot(_n);
    let out = b.v.clone();
    if (vn < 0) { out = vr.addScaledVector(_n, -(1 + .8) * vn).add(P.v); }
    else out = P.v.clone();
    if (out.z > -1.5) out.z = -1.5;                         // always at least pops back over
    const spd = clamp(out.length(), 3, 13);
    out.setLength(spd);
    // aim assist: where would this land?
    const p0 = b.p.clone(); p0.z = Math.min(p0.z, PADDLE_Z - .02);
    const y = p0.y - (T.top + R), tl = (out.y + Math.sqrt(Math.max(0, out.y * out.y + 2 * G * Math.max(0, y)))) / G;
    const lx = p0.x + out.x * tl, lz = p0.z + out.z * tl;
    // physics decides direction and pace; the assist moves the landing point onto the table,
    // unless the shot was wildly off, which still misses
    const inside = Math.abs(lx) <= T.hw - .03 && lz >= -T.hl + .03 && lz <= -.05;
    const cx = clamp(lx, -T.hw + .1, T.hw - .1), cz = clamp(lz, -T.hl + .14, -.3);
    const off = Math.hypot(lx - cx, lz - cz);
    // would it clip the net?
    const tn = out.z < 0 ? -p0.z / out.z : 9, yn = p0.y + out.y * tn - .5 * G * tn * tn;
    const netRisk = tn < tl && yn < T.top + T.netH + R + .04 && yn > T.top + T.netH - .1 * (1 + ASSIST);
    if ((inside && !netRisk) || off > 1.2 + ASSIST) b.v.copy(out);
    else {
      const tx = lerp(lx, cx, ASSIST + (1 - ASSIST) * .6), tz = lerp(lz, cz, ASSIST + (1 - ASSIST) * .6);
      const horiz = Math.hypot(out.x, out.z), dist = Math.hypot(tx - p0.x, tz - p0.z);
      b.v.copy(aimVel(p0, tx, tz, clamp(dist / Math.max(horiz, 2), .3, .9)));
    }
    b.p.copy(p0);
    b.last = 'me'; b.bounceCpu = 0; this.rally++;
    sfxP.paddle(spd); buzz(25);
    sparks.spawn(b.p, 10, ['#ffffff', '#ffd0d8'], 2.5, .02, -3, .3);
    if (spd > 9) { this.msg = 'Smash!'; this.msgT = .6; }
  },
  cpuAI(dt) {
    const b = this.ball, c = this.cpu;
    let tx = 0, ty = T.top + .25;
    if (b.live && b.last === 'me' && b.v.z < 0) {
      // predict where the ball crosses the CPU's paddle plane
      const t = (CPU_Z - b.p.z) / b.v.z;
      tx = clamp(b.p.x + b.v.x * t, -1.2, 1.2); ty = clamp(T.top + .25, .8, 1.3);
    }
    const lvl = Math.min(this.score[0] * .08, .8);
    c.x += clamp(tx - c.x, -(2.6 + lvl) * dt, (2.6 + lvl) * dt);
    c.y = lerp(c.y, ty, dt * 4);
    if (this.state === 'rally' && b.live && b.last === 'me' && b.bounceCpu === 1 && b.p.z <= CPU_Z + .15 && b.v.z < 0) {
      if (Math.abs(b.p.x - c.x) < .28 && b.p.y > T.top - .05 && b.p.y < 1.5) {
        const fast = b.v.length() > 8;
        const err = Math.random() < (fast ? .22 : .08) + this.rally * .01;
        const tx2 = err ? pick([-1.1, 1.1]) : rand(-.6, .6), tz2 = err && Math.random() < .5 ? 1.6 : rand(.35, 1.2);
        b.v.copy(aimVel(b.p, tx2, tz2, rand(.55, .75) - lvl * .12));
        b.last = 'cpu'; b.bounceMine = 0; this.rally++;
        sfxP.paddle(5);
      }
    }
  },
  draw2d() {
    const { W, H } = view;
    const sbw = H * .5, sx = (W - sbw) / 2;
    ctx.fillStyle = 'rgba(16,24,50,.88)'; rrect(sx, H * .025, sbw, H * .09, 18); ctx.fill();
    text('YOU', sx + sbw * .16, H * .07, H * .035, '#ff9ab0');
    text(this.score[0] + '  –  ' + this.score[1], W / 2, H * .07, H * .055, '#fff');
    text('CPU', sx + sbw * .84, H * .07, H * .035, '#7ef0a4');
    text((this.server() === 'me' ? 'Your serve' : 'CPU serves') + ' · first to 11', W / 2, H * .14, H * .026, '#fff', 'center', 700, 6);
    if (this.state === 'serve') text('Swing to serve', W / 2, H * .28, H * .045, '#fff', 'center', 800, 8);
    if (this.msgT > 0) text(this.msg, W / 2, H * .34, H * .07, '#ffd84a', 'center', 800, 12);
    if (this.state === 'count') {
      const t = this.t - .4; text(t > 0 ? String(Math.ceil(t)) : 'GO!', W / 2, H * .42, H * .22, '#ffd84a', 'center', 800, 14);
      text('The paddle follows your phone. Turn and tilt to move it, swing to hit, hold still to block.', W / 2, H * .62, H * .032, '#fff', 'center', 700, 8);
    }
    if (this.state === 'over') results(this.won ? 'You win!' : 'CPU wins', [this.score[0] + ' – ' + this.score[1], this.won ? 'Table tennis champion' : 'Have another go'], this.isBest, '#d8233a');
  }
};
