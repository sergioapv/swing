// Tennis: 3D court, you swing, your player moves automatically. First to 7 (win by 2).
// Physics uses court coordinates: x across, y up, z from your baseline (0) to the far baseline (23.77).
// In Three.js the far side is -z, so a court point (x, y, z) sits at (x, y, -z).
import { THREE, view, ctx, inp, sfx, buzz, go, games, text, rrect, results, canvasTex, Particles, store, clamp, lerp, rand, pick, D2R } from './core.js?v=8';

const CT = { hw: 4.115, len: 23.77, net: 11.885, netH: .914, G: 9.8 };
const P = (x, y, z) => new THREE.Vector3(x, y, -z);

// ---------- scene ----------
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8fd0f7);
scene.fog = new THREE.Fog(0xa9dcf7, 45, 140);
const camera = new THREE.PerspectiveCamera(48, view.W / view.H, .1, 400);
scene.add(new THREE.HemisphereLight(0xffffff, 0x3f7a4a, 1.1));
const sunL = new THREE.DirectionalLight(0xfff4e0, 1.7); sunL.position.set(-10, 22, 4); scene.add(sunL);
sunL.castShadow = true; sunL.shadow.mapSize.set(2048, 2048);
Object.assign(sunL.shadow.camera, { left: -16, right: 16, top: 20, bottom: -20, near: 1, far: 70 });
sunL.shadow.bias = -.0006;
sunL.target.position.set(0, 0, -CT.net); scene.add(sunL.target);

const flat = c => new THREE.MeshStandardMaterial({ color: c, roughness: .9 });
function plane(w, d, mat, x, y, z) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); return m; }
plane(260, 260, flat(0x4f9a5c), 0, 0, -12);
plane(19, 42, flat(0x2f6fb0), 0, .002, -CT.net);
plane(CT.hw * 2, CT.len, flat(0x3d86cc), 0, .004, -CT.net);
// lines
const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
function line(x1, z1, x2, z2) {
  const len = Math.hypot(x2 - x1, z2 - z1), m = new THREE.Mesh(new THREE.BoxGeometry(x1 === x2 ? .06 : len, .006, x1 === x2 ? len : .06), lineMat);
  m.position.set((x1 + x2) / 2, .006, -(z1 + z2) / 2); scene.add(m);
}
line(-CT.hw, 0, CT.hw, 0); line(-CT.hw, CT.len, CT.hw, CT.len);
line(-CT.hw, 0, -CT.hw, CT.len); line(CT.hw, 0, CT.hw, CT.len);
line(-CT.hw, CT.net - 6.4, CT.hw, CT.net - 6.4); line(-CT.hw, CT.net + 6.4, CT.hw, CT.net + 6.4);
line(0, CT.net - 6.4, 0, CT.net + 6.4);
line(-5.49, 0, -5.49, CT.len); line(5.49, 0, 5.49, CT.len);   // doubles alleys, for looks
line(-5.49, 0, -CT.hw, 0); line(CT.hw, 0, 5.49, 0); line(-5.49, CT.len, -CT.hw, CT.len); line(CT.hw, CT.len, 5.49, CT.len);
// net
{
  const tex = canvasTex(256, 64, (c, w, h) => {
    c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(20,20,20,.9)'; c.lineWidth = 2;
    for (let x = 0; x <= w; x += 8) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (let y = 0; y <= h; y += 8) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
  }, [6, 1.2]);
  const net = new THREE.Mesh(new THREE.PlaneGeometry(11.2, 1.0), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  net.position.set(0, .5, -CT.net); scene.add(net);
  const band = new THREE.Mesh(new THREE.BoxGeometry(11.2, .06, .03), lineMat); band.position.set(0, 1.0, -CT.net); scene.add(band);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x1d3b2a, metalness: .6, roughness: .4 });
  for (const x of [-5.6, 5.6]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 1.07, 12), postMat); p.position.set(x, .535, -CT.net); scene.add(p); }
}
// back boards + stands with crowd
{
  const board = canvasTex(1024, 64, (c, w, h) => {
    c.fillStyle = '#16553a'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff'; c.font = '800 40px "Baloo 2", system-ui'; c.textBaseline = 'middle';
    for (let x = 30; x < w; x += 340) c.fillText('SWING! OPEN', x, h / 2 + 2);
  });
  const bm = new THREE.MeshStandardMaterial({ map: board, roughness: .8 });
  for (const [x, z, w, ry] of [[0, CT.len + 6.5, 26, 0], [0, -6.5, 26, Math.PI], [-12, CT.net, 44, Math.PI / 2], [12, CT.net, 44, -Math.PI / 2]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1.1, .2), bm); m.position.set(x, .55, -z); m.rotation.y = ry; scene.add(m);
  }
  const crowd = canvasTex(512, 256, (c, w, h) => {
    c.fillStyle = '#2a3e6a'; c.fillRect(0, 0, w, h);
    const cols = ['#e8503a', '#ffd84a', '#ffffff', '#2fa35a', '#5fb4f0', '#f28a1d', '#c86bff', '#f3c79b'];
    for (let y = 8; y < h; y += 16) for (let x = (y % 32) / 2; x < w; x += 16) {
      c.fillStyle = cols[(Math.random() * cols.length) | 0]; c.beginPath(); c.arc(x + 4, y, 5, 0, 7); c.fill();
      c.fillStyle = '#f3c79b'; c.beginPath(); c.arc(x + 4, y - 6, 3, 0, 7); c.fill();
    }
  }, [4, 1]);
  const cm = new THREE.MeshStandardMaterial({ map: crowd, roughness: 1 });
  const concrete = flat(0x8a93a6);
  const stand = (x, z, w, ry) => {
    for (let t = 0; t < 4; t++) {
      const g = new THREE.Group(); g.position.set(x, 0, -z); g.rotation.y = ry; scene.add(g);
      const step = new THREE.Mesh(new THREE.BoxGeometry(w, 1.2 + t * 1.2, 1.6), [concrete, concrete, concrete, concrete, cm, concrete]);
      step.position.set(0, (1.2 + t * 1.2) / 2, -(t * 1.6) - 1); g.add(step);
    }
  };
  stand(0, CT.len + 7, 34, 0); stand(-13.5, CT.net, 50, Math.PI / 2); stand(13.5, CT.net, 50, -Math.PI / 2);
  // floodlight towers
  const tm = new THREE.MeshStandardMaterial({ color: 0xdfe6ef, metalness: .5, roughness: .4 });
  for (const [x, z] of [[-16, -4], [16, -4], [-16, CT.len + 9], [16, CT.len + 9]]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.15, .2, 16, 8), tm); pole.position.set(x, 8, -z); scene.add(pole);
    const head = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.2, .3), new THREE.MeshBasicMaterial({ color: 0xfffbe0 })); head.position.set(x, 16.5, -z); head.lookAt(0, 0, -CT.net); scene.add(head);
  }
}
// clouds
{
  const cm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0x8899aa, emissiveIntensity: .3 });
  for (let i = 0; i < 10; i++) {
    const g = new THREE.Group();
    for (let k = 0; k < 4; k++) { const s = new THREE.Mesh(new THREE.SphereGeometry(rand(2, 4), 12, 10), cm); s.position.set(k * 3 - 4, rand(-1, 1), rand(-1, 1)); s.scale.y = .6; g.add(s); }
    g.position.set(rand(-90, 90), rand(28, 45), -rand(40, 140)); scene.add(g);
  }
}

// ---------- characters ----------
function makePlayer(shirt, hairC) {
  const g = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: 0xf1c08f, roughness: .7 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf6f6f6, roughness: .6 });
  const shirtM = new THREE.MeshStandardMaterial({ color: shirt, roughness: .6 });
  for (const x of [-.11, .11]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(.075, .5, 4, 10), skin); leg.position.set(x, .36, 0); g.add(leg);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(.13, .08, .24), white); shoe.position.set(x, .04, .04); g.add(shoe);
  }
  const shorts = new THREE.Mesh(new THREE.CylinderGeometry(.2, .23, .26, 16), white); shorts.position.y = .76; g.add(shorts);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(.2, .3, 6, 14), shirtM); torso.position.y = 1.1; g.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.17, 20, 16), skin); head.position.y = 1.56; g.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(.178, 20, 12, 0, Math.PI * 2, 0, Math.PI * .55), new THREE.MeshStandardMaterial({ color: hairC, roughness: .8 }));
  hair.position.y = 1.58; hair.rotation.x = -.25; g.add(hair);
  const eye = new THREE.MeshBasicMaterial({ color: 0x1a1a1a });
  for (const x of [-.06, .06]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.022, 8, 8), eye); e.position.set(x, 1.58, .155); g.add(e); }
  const band = new THREE.Mesh(new THREE.TorusGeometry(.172, .02, 8, 24), shirtM); band.position.y = 1.64; band.rotation.x = Math.PI / 2; g.add(band);
  // off arm
  const off = new THREE.Mesh(new THREE.CapsuleGeometry(.055, .42, 4, 8), skin); off.position.set(-.27, 1.08, .02); off.rotation.z = -.2; g.add(off);
  // racket arm on a shoulder pivot
  const pivot = new THREE.Group(); pivot.position.set(.26, 1.3, 0); g.add(pivot);
  const arm = new THREE.Mesh(new THREE.CapsuleGeometry(.055, .42, 4, 8), skin); arm.position.y = -.25; pivot.add(arm);
  const racket = new THREE.Group(); racket.position.y = -.5; pivot.add(racket);
  const rh = new THREE.Mesh(new THREE.CylinderGeometry(.018, .02, .3, 8), new THREE.MeshStandardMaterial({ color: 0x10243f })); rh.position.y = -.15; racket.add(rh);
  const frame = new THREE.Mesh(new THREE.TorusGeometry(.13, .014, 8, 28), new THREE.MeshStandardMaterial({ color: 0xe8503a, metalness: .3, roughness: .4 }));
  frame.scale.y = 1.3; frame.position.y = -.47; racket.add(frame);
  const strings = new THREE.Mesh(new THREE.CircleGeometry(.125, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .35, side: THREE.DoubleSide }));
  strings.scale.y = 1.3; strings.position.y = -.47; racket.add(strings);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(.45, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .28, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = .012; g.add(shadow);
  g.traverse(o => { if (o.isMesh && o !== shadow && o !== strings) o.castShadow = true; });
  pivot.rotation.order = 'YXZ';
  scene.add(g);
  return { g, pivot, frame };
}
const meM = makePlayer(0x2f8fe0, 0x3a2412);
const cpuM = makePlayer(0xe8503a, 0x1a1a1a);
meM.g.rotation.y = Math.PI;   // faces the far court

const ball = new THREE.Mesh(new THREE.SphereGeometry(.075, 20, 16), new THREE.MeshStandardMaterial({ color: 0xe6f24a, emissive: 0x4a5200, roughness: .6 }));
ball.castShadow = true; scene.add(ball);
const ballShadow = new THREE.Mesh(new THREE.CircleGeometry(.09, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .35, depthWrite: false }));
ballShadow.rotation.x = -Math.PI / 2; scene.add(ballShadow);
// umpire chair
{
  const m = new THREE.MeshStandardMaterial({ color: 0x1d6b45, roughness: .6 });
  const legs = new THREE.Mesh(new THREE.BoxGeometry(.9, 2.2, .9), m); legs.position.set(-6.6, 1.1, -CT.net); legs.castShadow = true; scene.add(legs);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1, .12, 1), new THREE.MeshStandardMaterial({ color: 0xffffff })); seat.position.set(-6.6, 2.26, -CT.net); scene.add(seat);
  const ump = new THREE.Mesh(new THREE.CapsuleGeometry(.2, .45, 4, 10), new THREE.MeshStandardMaterial({ color: 0x24476e })); ump.position.set(-6.6, 2.7, -CT.net); ump.castShadow = true; scene.add(ump);
  const uh = new THREE.Mesh(new THREE.SphereGeometry(.15, 16, 12), new THREE.MeshStandardMaterial({ color: 0xf1c08f })); uh.position.set(-6.6, 3.1, -CT.net); scene.add(uh);
}
// ball trail
const TRAIL = 12, trailBalls = [];
for (let i = 0; i < TRAIL; i++) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(.06, 10, 8), new THREE.MeshBasicMaterial({ color: 0xf4ff8a, transparent: true, opacity: .35 * (1 - i / TRAIL), depthWrite: false }));
  m.scale.setScalar(1 - i / TRAIL * .7); scene.add(m); trailBalls.push(m);
}
const trailPts = [];
// landing marker + reach ring
const marker = new THREE.Mesh(new THREE.RingGeometry(.22, .3, 32), new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, opacity: .9, depthWrite: false }));
marker.rotation.x = -Math.PI / 2; scene.add(marker);
const reach = new THREE.Mesh(new THREE.RingGeometry(1.72, 1.8, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .25, depthWrite: false }));
reach.rotation.x = -Math.PI / 2; scene.add(reach);
const sparks = new Particles(scene, 200, true);
const REACH = 1.8;

// the racket arm mirrors the phone: pointing it at the TV holds the racket forward,
// turning it sweeps the racket across, tilting it raises or lowers it
const ARM_FIX = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2); // arm (-y) → phone top edge (-z)
const _gi = new THREE.Quaternion();
function poseFromPhone(m) {
  // 1:1: the arm and racket take the phone's exact orientation (in the player's frame)
  _gi.copy(m.g.quaternion).invert();
  m.pivot.quaternion.copy(_gi).multiply(inp.q).multiply(ARM_FIX);
}
function poseArm(m, swing, side, ready) {
  // swing: 0 idle → 1 follow-through (time-based)
  const s = swing > 0 ? 1 - swing / .35 : 0;
  if (s > 0) { m.pivot.rotation.set(-.2, side * lerp(-1.9, 2.3, s), side * 1.25); }
  else m.pivot.rotation.set(ready ? -.5 : -.25, side * -.5, side * .5);
}

export const Tennis = {
  id: 'tennis', scene, camera,
  enter() {
    Object.assign(this, {
      me: { x: 0, z: -.6, swing: 0, side: 1 }, cpu: { x: 0, z: 24.3, swing: 0, side: 1 },
      ball: { x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, live: false, bounces: 0, last: '', tossing: false },
      score: [0, 0], pointNo: 0, state: 'count', t: 3.4, msg: '', msgT: 0, camX: 0, rally: 0
    });
  },
  server() { return Math.floor(this.pointNo / 2) % 2 === 0 ? 'me' : 'cpu'; },
  startPoint() {
    const b = this.ball; b.live = false; b.bounces = 0; this.rally = 0;
    this.me.x = 1.2; this.me.z = -.6; this.cpu.x = -1.2;
    if (this.server() === 'me') { this.state = 'serve'; b.tossing = false; }
    else { this.state = 'cpuServe'; this.t = 1.4; }
    Object.assign(b, { x: this.server() === 'me' ? this.me.x + .5 : this.cpu.x - .5, y: 1, z: this.server() === 'me' ? -.4 : 24.3, vx: 0, vy: 0, vz: 0 });
  },
  launch(fx, fy, fz, tx, tz, T, who) {
    const b = this.ball;
    for (let i = 0; i < 25; i++) {
      b.vx = (tx - fx) / T; b.vz = (tz - fz) / T; b.vy = (-fy + .5 * CT.G * T * T) / T;
      const tn = (CT.net - fz) / b.vz;
      if (tn <= 0 || tn >= T) break;
      if (fy + b.vy * tn - .5 * CT.G * tn * tn > CT.netH + .3) break;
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
      this.isBest = this.won && a - c > store.get('tennis'); if (this.isBest) store.set('tennis', a - c);
    } else { this.state = 'between'; this.t = 1.8; }
  },
  press(k) {
    if (this.state === 'over') { if (k === 'a') this.enter(); else go(games.menu); return; }
    if (k === 'b') go(games.menu);
    if (k === 'a' && this.state === 'serve' && !this.ball.tossing) this.toss();
  },
  toss() { const b = this.ball; b.tossing = true; b.x = this.me.x + .5; b.z = this.me.z + .3; b.y = 1.1; b.vy = 5.2; b.vx = b.vz = 0; },
  swingStart(speed) {
    const me = this.me, b = this.ball;
    sfx.swoosh();
    if (this.state === 'serve') {
      if (!b.tossing) { this.toss(); return; }
      if (b.y > .9) {
        sfx.pok(); buzz(40);
        const p = clamp((speed - 300) / 1100, 0, 1);
        this.state = 'rally';
        this.launch(b.x, b.y, b.z, clamp(this.aimX(), -3.8, 3.8), rand(15.5, 17.8), lerp(1.25, .72, p), 'me');
        this.hitFx(b);
      }
      return;
    }
    if (this.state !== 'rally' || !b.live || b.last !== 'cpu') return;
    const dz = b.z - me.z, dx = b.x - me.x;
    if (Math.abs(dx) > REACH || dz < -1 || dz > 4.4 || b.y > 3.2) return; // out of reach: whiff
    const e = (dz - 1.6) / Math.max(4, -b.vz);          // seconds early (+) / late (-)
    const p = clamp((speed - 300) / 1100, 0, 1);
    // the racket's angle aims the shot; timing nudges it a little
    const tx = this.aimX() - e * 6 + rand(-.3, .3);
    let T = lerp(1.45, .78, p), tz = rand(17.5, 22.3);
    if (inp.apitch > 22 || speed < 420) { T = 1.9; tz = rand(19, 22.5); this.msg = 'Lob'; this.msgT = .6; }
    else if (inp.apitch < -15) T *= .85;
    sfx.pok(); buzz(40);
    this.launch(b.x, Math.max(.6, b.y), b.z, tx, tz, T, 'me');
    this.hitFx(b);
    if (Math.abs(e) < .03 && Math.abs(tx) < CT.hw) { this.msg = 'Perfect!'; this.msgT = .8; }
  },
  aimX() { return clamp(inp.ayaw * .14, -5.5, 5.5); },   // where the racket points → where the ball goes
  hitFx(b) { sparks.spawn(new THREE.Vector3(b.x, b.y, -b.z), 16, ['#ffffff', '#f4ff8a', '#ffd84a'], 3, .035, -4, .35); },
  // predicted bounce point of the ball (first time it reaches the ground)
  landing() {
    const b = this.ball, g = CT.G, y = b.y - .075;
    const t = (b.vy + Math.sqrt(b.vy * b.vy + 2 * g * Math.max(0, y))) / g;
    return { x: b.x + b.vx * t, z: b.z + b.vz * t };
  },
  update(dt) {
    const me = this.me, cpu = this.cpu, b = this.ball;
    cpu.swing = Math.max(0, cpu.swing - dt);
    this.msgT -= dt;
    // you move yourself with the thumbstick (arrow keys / WASD with the mouse)
    if (this.state !== 'count' && this.state !== 'over') {
      me.x = clamp(me.x + inp.jx * 6.5 * dt, -7, 7);
      me.z = clamp(me.z + inp.jy * 5 * dt, -3.5, 10);
    }
    this.sim(dt);
    this.camX = lerp(this.camX, me.x * .7, Math.min(1, dt * 4));
    this.camZ = lerp(this.camZ ?? me.z, me.z, Math.min(1, dt * 3));
    // sync meshes
    meM.g.position.set(me.x, 0, -me.z); cpuM.g.position.set(cpu.x, 0, -cpu.z);
    poseFromPhone(meM);
    poseArm(cpuM, cpu.swing, -1, false);
    const show = b.live || this.state === 'serve' || this.state === 'cpuServe';
    ball.visible = ballShadow.visible = show;
    ball.position.set(b.x, b.y, -b.z); ballShadow.position.set(b.x, .015, -b.z);
    ballShadow.scale.setScalar(1 + b.y * .25);
    // trail
    trailPts.unshift(ball.position.clone()); if (trailPts.length > TRAIL) trailPts.pop();
    const moving = b.live && Math.hypot(b.vx, b.vz) > 8;
    trailBalls.forEach((m, i) => { m.visible = show && moving && i < trailPts.length; if (m.visible) m.position.copy(trailPts[i]); });
    // landing marker for balls coming your way
    marker.visible = b.live && b.last === 'cpu' && b.bounces === 0;
    if (marker.visible) { const L = this.landing(); marker.position.set(L.x, .02, -L.z); marker.scale.setScalar(1 + Math.sin(performance.now() / 120) * .08); }
    reach.position.set(me.x, .018, -me.z - 1.2);
    reach.visible = this.state === 'rally' || this.state === 'serve';
    sparks.update(dt);
    camera.position.set(this.camX, 3.4, -this.camZ + 8.6);
    camera.lookAt(this.camX * .6, .4, -this.camZ - 10);
  },
  idle() { this.update(0); },
  sim(dt) {
    const me = this.me, cpu = this.cpu, b = this.ball;
    if (this.state === 'count') { const bf = Math.ceil(this.t); this.t -= dt; if (Math.ceil(this.t) !== bf) sfx.beep(this.t <= 0); if (this.t <= 0) this.startPoint(); return; }
    if (this.state === 'between') { this.t -= dt; if (this.t <= 0) this.startPoint(); }
    if (this.state === 'over') return;
    if (this.state === 'serve') {
      if (b.tossing) { b.vy -= CT.G * dt; b.y += b.vy * dt; if (b.y < .3) { b.tossing = false; b.y = 1; } }
      else { b.x = me.x + .5; b.z = me.z + .3; b.y = 1 + Math.sin(performance.now() / 200) * .05; }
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
    if (b.live) {
      const steps = 3, h = dt / steps;
      for (let i = 0; i < steps && b.live; i++) {
        const pz = b.z;
        b.vy -= CT.G * h; b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h;
        if ((pz - CT.net) * (b.z - CT.net) < 0 && b.y < CT.netH && Math.abs(b.x) < 5.5) {
          b.z = CT.net + (pz < CT.net ? -.1 : .1); b.vz *= -.15; b.vx *= .3; b.vy = Math.min(b.vy, 0);
          sfx.bounce(); this.point(b.last === 'me' ? 'cpu' : 'me', 'Net!'); break;
        }
        if (b.y <= .075 && b.vy < 0) {
          b.y = .075; b.vy *= -.7; b.vx *= .88; b.vz *= .88; b.bounces++; sfx.bounce();
          if (b.bounces === 1) {
            const to = b.last === 'me' ? 'cpu' : 'me';
            const inX = Math.abs(b.x) <= CT.hw + .08;
            const inZ = to === 'cpu' ? b.z >= CT.net && b.z <= CT.len + .08 : b.z <= CT.net && b.z >= -.08;
            if (!(inX && inZ)) { this.point(to, 'Out!'); break; }
          } else if (b.bounces >= 2) { this.point(b.last, b.last === 'me' ? 'Winner!' : 'Missed it!'); break; }
        }
      }
    }
    const lvl = Math.min(this.score[0] * .25, 1.5);
    if (b.live && b.last === 'me' && b.vz > 0) {
      const t = (23 - b.z) / b.vz, px = clamp(b.x + b.vx * t * .9, -6, 6);
      cpu.x += clamp(px + .6 - cpu.x, -(4.4 + lvl) * dt, (4.4 + lvl) * dt);
      if (b.z >= 22.6 && b.bounces === 1 && b.y < 2.8 && Math.abs(b.x - (cpu.x - .6)) < 1.4) {
        cpu.swing = .35; sfx.pok();
        const fast = Math.hypot(b.vx, b.vz) > 24;
        const err = Math.random() < (fast ? .2 : .07) + this.rally * .015;
        const tx = err ? pick([-5.5, 5.4]) : rand(-3.3, 3.3);
        const tz = err && Math.random() < .5 ? -1.5 : rand(2.5, 8.5);
        this.launch(b.x, Math.max(.8, b.y), b.z, tx, tz, rand(1.05, 1.35) - lvl * .12, 'cpu');
      }
    } else cpu.x += clamp(0 - cpu.x, -2 * dt, 2 * dt);
  },
  draw2d() {
    const { W, H } = view;
    const sbw = H * .5, sx = (W - sbw) / 2;
    ctx.fillStyle = 'rgba(16,36,63,.88)'; rrect(sx, H * .025, sbw, H * .09, 18); ctx.fill();
    text('YOU', sx + sbw * .16, H * .07, H * .035, '#8fd0ff');
    text(this.score[0] + '  –  ' + this.score[1], W / 2, H * .07, H * .055, '#fff');
    text('CPU', sx + sbw * .84, H * .07, H * .035, '#ff9d8a');
    text('First to 7', W / 2, H * .14, H * .028, '#fff', 'center', 700, 6);
    if (this.state === 'serve') text(this.ball.tossing ? 'Swing!' : 'Press A (or swing) to toss · point the racket where you want it to go', W / 2, H * .3, H * .04, '#fff', 'center', 800, 8);
    if (this.state === 'rally' && this.ball.last === 'cpu' && this.ball.bounces === 0 && this.ball.z < 14) text('Get to the yellow ring', W / 2, H * .93, H * .03, '#ffd84a', 'center', 700, 6);
    if (this.msgT > 0) text(this.msg, W / 2, H * .36, H * .08, '#ffd84a', 'center', 800, 12);
    if (this.state === 'count') {
      const t = this.t - .4, n = Math.ceil(t);
      text(t > 0 ? String(n) : 'GO!', W / 2, H * .42, H * .22, '#ffd84a', 'center', 800, 14);
      text('Move with the thumbstick on your phone. Your racket follows your hand: point it where you want the ball to go.', W / 2, H * .62, H * .032, '#fff', 'center', 700, 8);
    }
    if (this.state === 'over') results(this.won ? 'You win!' : 'CPU wins', [this.score[0] + ' – ' + this.score[1], this.won ? 'Game, set, match' : 'Have another go'], this.isBest, '#2f8fe0');
  }
};
