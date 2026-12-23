// Ping Pong, Wii-style: your player reaches the ball on their own. You just swing, and timing does the rest:
// on time = straight and fast, early = pulled cross-court, late = pushed the other way. Swing speed = pace,
// brushing up = topspin (dips), chopping down = slice (floats). First to 11, win by 2.
// Table coordinates: centre at the origin, your end at +z, the CPU's end at -z, y up.
import { THREE, view, ctx, inp, sfx, buzz, go, games, text, rrect, results, canvasTex, Particles, store, clamp, lerp, rand, pick, D2R, tone, noise, setRecenterHook, toast, fx } from './core.js?v=19';
import { glow, reflections, crowd as makeCrowd, beam, face, motes, Rings } from './look.js?v=19';

const T = { hl: 1.37, hw: .7625, top: .76, netH: .1525 };
const R = .02, G = 9.8;
const PADDLE_Z = 1.62, CPU_Z = -1.66;
const CONTACT_Z = 1.5;          // where you meet the ball
const IDEAL = .11;              // a swing that starts this long before contact is perfectly on time
const WIN_EARLY = .42, WIN_LATE = .09;   // swing-start window around that (s)

// ---------- scene ----------
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x070a18);
scene.fog = new THREE.Fog(0x070a18, 9, 24);
const camera = new THREE.PerspectiveCamera(52, view.W / view.H, .05, 100);
camera.position.set(0, 1.5, 2.85);
camera.lookAt(0, .78, -.9);
scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x2a2238, .55));
const spot = new THREE.SpotLight(0xffffff, 48, 14, .7, .45, 1.2);
spot.position.set(0, 4.2, .4); spot.target.position.set(0, .76, 0); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -.0005;
scene.add(spot, spot.target);
const fill = new THREE.DirectionalLight(0x9fb4ff, .5); fill.position.set(-3, 3, 4); scene.add(fill);

// floor + surroundings
const floorTex = canvasTex(256, 256, (c, w, h) => {
  c.fillStyle = '#7a1f2c'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { c.fillStyle = Math.random() < .5 ? 'rgba(0,0,0,.05)' : 'rgba(255,160,150,.05)'; c.fillRect(rand(0, w), rand(0, h), 3, 3); }
}, [6, 6]);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshStandardMaterial({ map: floorTex, roughness: .42 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
{
  const bm = new THREE.MeshStandardMaterial({ map: canvasTex(512, 64, (c, w, h) => { c.fillStyle = '#1b3f8a'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = '800 34px "Baloo 2", system-ui'; c.textBaseline = 'middle'; for (let x = 20; x < w; x += 250) c.fillText('SWING! PONG', x, h / 2); }) });
  for (const [x, z, ry] of [[0, -4.2, 0], [-3.4, -1, Math.PI / 2], [3.4, -1, -Math.PI / 2]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(6.5, .7, .05), bm); b.position.set(x, .35, z); b.rotation.y = ry; scene.add(b);
  }
  // hanging lamps
  for (const x of [-2.2, 2.2]) {
    const l = new THREE.Mesh(new THREE.ConeGeometry(.35, .3, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0x222633, side: THREE.DoubleSide }));
    l.position.set(x, 3.6, -1); scene.add(l);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(.09, 12, 10), new THREE.MeshBasicMaterial({ color: 0xfff2c8 })); bulb.position.set(x, 3.5, -1); scene.add(bulb);
  }
}
const crowdM = makeCrowd(scene, { rows: 7, per: 38, z: -5.4, width: 17, y: .35, rise: .5, tint: .42 });
reflections(scene, { top: 0x2a3560, mid: 0x141a34, ground: 0x5a1c26, lampPower: 10, intensity: .55 });
beam(scene, [-3.2, 5.5, -3], [-.2, .7, -.4], 0x7fb0ff, 1.2, .07); beam(scene, [3.2, 5.5, -3], [.2, .7, -.4], 0xff9fc0, 1.2, .07);
motes(scene, 140, [-3, 3, .4, 3, -4, 2], { size: .012, opacity: .3 });
// table
{
  const top = new THREE.Mesh(new THREE.BoxGeometry(T.hw * 2, .03, T.hl * 2), new THREE.MeshStandardMaterial({ color: 0x155a9e, roughness: .28 }));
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
  const head = new THREE.Mesh(new THREE.SphereGeometry(.15, 24, 18), skin); head.position.y = 1.68; cpuBody.add(head); face(head, .15);
  const sleeve = new THREE.SphereGeometry(.1, 14, 10); for (const x of [-.22, .22]) { const o = new THREE.Mesh(sleeve, shirt); o.position.set(x, 1.36, 0); cpuBody.add(o); }
  const bandM = new THREE.Mesh(new THREE.TorusGeometry(.147, .018, 8, 28), new THREE.MeshStandardMaterial({ color: 0xffffff })); bandM.rotation.x = Math.PI / 2; bandM.position.y = 1.735; cpuBody.add(bandM);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(.155, 18, 10, 0, Math.PI * 2, 0, Math.PI * .5), new THREE.MeshStandardMaterial({ color: 0x3a2412 })); hair.position.y = 1.7; cpuBody.add(hair);
  for (const x of [-.1, .1]) { const l = new THREE.Mesh(new THREE.CapsuleGeometry(.08, .6, 4, 8), new THREE.MeshStandardMaterial({ color: 0x223 })); l.position.set(x, .45, 0); cpuBody.add(l); }
  cpuBody.traverse(o => { if (o.isMesh) o.castShadow = true; });
  cpuBody.position.z = -2.1; scene.add(cpuBody);
}
// ball
const ballM = new THREE.Mesh(new THREE.SphereGeometry(.024, 20, 14), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x777777, roughness: .4 }));
ballM.castShadow = true; scene.add(ballM);
const TRAIL = 10, trail = [];
for (let i = 0; i < TRAIL; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(.02, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff6d0, transparent: true, opacity: .4 * (1 - i / TRAIL), depthWrite: false })); m.scale.setScalar(1 - i / TRAIL * .6); scene.add(m); trail.push(m); }
const trailPts = [];
// timing cue: a ring that closes in on the spot where you'll meet the ball. Swing as it turns green.
const cue = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 48), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, side: THREE.DoubleSide, depthTest: false })), cueIn = cue.clone();
cueIn.material = cue.material.clone(); cueIn.scale.setScalar(.075); scene.add(cue, cueIn);
const rings = new Rings(scene, 6);
function updateCue(P) {
  const c = P.contact, on = c && c.t < .75 && !P.sw;
  if (!on) { cue.material.opacity = cueIn.material.opacity = 0; return; }
  const early = c.t - IDEAL, good = Math.abs(early) < .07;
  for (const m of [cue, cueIn]) { m.position.copy(c.p); m.quaternion.copy(camera.quaternion); m.material.color.set(good ? 0x7ef0a4 : 0xffffff); }
  cue.scale.setScalar(.075 + Math.max(0, early) * .55); cue.material.opacity = clamp((.75 - c.t) * 4, 0, .9); cueIn.material.opacity = good ? .9 : .35;
}
const sparks = new Particles(scene, 200, true);

const sfxP = {
  paddle(v) { tone(1100 + v * 30, .05, { vol: .35, f2: 600 }); noise(.03, { f: 3000, vol: .3 }); },
  table() { tone(1600, .04, { vol: .3, f2: 900 }); },
  net() { tone(300, .08, { type: 'triangle', vol: .2 }); }
};

// ---------- paddle from the phone ----------
// Hold the phone like a paddle (grip the bottom, screen facing the TV). That "ready pose" is captured at GO and on
// Recenter. From then on the paddle copies every rotation of the phone, and swings in an arc around your elbow, so
// a forearm swing moves it like a real stroke. Your feet (left/right, crouch) move automatically to meet the ball.
const refQ = new THREE.Quaternion(), refInv = new THREE.Quaternion(), qRel = new THREE.Quaternion();
const PAD_REST = new THREE.Quaternion().setFromEuler(new THREE.Euler(-.12, 0, 0));   // ready pose: face to the opponent, a touch closed
const ARM_REST = new THREE.Vector3(.17, -.06, -.36);    // elbow → hand at the ready pose
const HEAD = new THREE.Vector3(0, .11, 0);              // hand → paddle centre (along the handle)
const _hand = new THREE.Vector3(), _head = new THREE.Vector3();
// forearm + hand, so you can see what's holding the paddle
const skinM = new THREE.MeshStandardMaterial({ color: 0xf1c08f, roughness: .7 });
const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(.027, .28, 4, 10), skinM); forearm.castShadow = true; scene.add(forearm);
const fist = new THREE.Mesh(new THREE.SphereGeometry(.045, 14, 10), skinM); scene.add(fist);
const _up = new THREE.Vector3(0, 1, 0), _n = new THREE.Vector3(), _pa = new THREE.Vector3(), _pb = new THREE.Vector3(), _t1 = new THREE.Vector3(), _t2 = new THREE.Vector3(), _qn = new THREE.Quaternion();
// launch helper: velocity that lands at (tx, tz) on the table after time t, raised if needed to clear the net
function aimVel(p, tx, tz, t, g = G) {
  const v = new THREE.Vector3();
  for (let i = 0; i < 25; i++) {
    v.set((tx - p.x) / t, 0, (tz - p.z) / t);
    v.y = (T.top + R - p.y + .5 * g * t * t) / t;
    const tn = -p.z / v.z;
    if (tn <= 0 || tn >= t || p.y + v.y * tn - .5 * g * tn * tn > T.top + T.netH + R + .06) break;
    t *= 1.06;
  }
  return v;
}
// where and when the ball reaches z = zc (bouncing off the table on the way)
const _sp = new THREE.Vector3(), _sv = new THREE.Vector3();
function predict(b, zc) {
  _sp.copy(b.p); _sv.copy(b.v);
  if (_sv.z <= 0) return null;
  const h = 1 / 240;
  for (let t = 0; t < 2; t += h) {
    if (_sp.z >= zc) return { t, p: _sp.clone() };
    _sv.y -= (G + (b.spin || 0) * SPIN_G) * h; _sv.multiplyScalar(1 - .04 * h);
    _sp.addScaledVector(_sv, h);
    if (_sv.y < 0 && _sp.y <= T.top + R && Math.abs(_sp.x) <= T.hw && Math.abs(_sp.z) <= T.hl) { _sp.y = T.top + R; _sv.y *= -.88; _sv.x *= .97; _sv.z *= .97; }
  }
  return null;
}
const SPIN_G = 5;               // extra (topspin) or less (slice) downward pull per unit of spin

export const Pong = {
  id: 'pong', scene, camera, swingOn: 210,
  howto: {
    title: 'Ping Pong', color: '#3a6ad8', pose: 'paddle',
    phone: 'Ping Pong: hold it like a paddle. Just swing when the ball reaches you.',
    lines: [
      'Hold the phone like a paddle: grip the bottom, screen facing the TV. Your player runs to the ball by themselves.',
      'Just swing when the ball comes to you. On time = straight and fast. Early = pulled left. Late = pushed right.',
      'Swing harder for pace. Brush upwards for topspin, chop downwards for a floaty slice.',
      'Serve: swing while the ball is up in the air.'
    ]
  },
  begin() { this.captureReady(); },
  enter() {
    Object.assign(this, { score: [0, 0], pointNo: 0, state: 'count', t: 3.4, msg: '', msgT: 0, rally: 0 });
    this.ball = { p: new THREE.Vector3(0, 1, PADDLE_Z), v: new THREE.Vector3(), live: false, last: '', bounceMine: 0, bounceCpu: 0, spin: 0 };
    this.sw = null; this.contact = null; this.reach = new THREE.Vector3(); this.perfects = 0;
    this.pad = { p: new THREE.Vector3(.3, 1, PADDLE_Z), v: new THREE.Vector3(), hist: [], q: new THREE.Quaternion(), off: new THREE.Vector3(.3, .2, 0) };
    this.body = { x: 0, y: 0 };
    this.cpu = { x: 0, y: 1 };
    this.captureReady();
    setRecenterHook(() => { this.captureReady(); toast('Paddle ready pose set'); });
    sparks.clear();
  },
  exit() { setRecenterHook(null); },
  captureReady() { refQ.copy(inp.qsRaw); refInv.copy(refQ).invert(); },
  server() { return Math.floor(this.pointNo / 2) % 2 === 0 ? 'me' : 'cpu'; },
  startPoint() {
    const b = this.ball; b.live = false; b.bounceMine = b.bounceCpu = 0; this.rally = 0; b.last = ''; b.spin = 0; this.sw = null; this.contact = null;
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
  // a swing starts: if the ball is on its way to you, this is your stroke
  swingStart(s) {
    const b = this.ball;
    if (this.state !== 'rally' || !b.live || b.last !== 'cpu' || this.sw) return;
    const c = this.contact;
    if (!c) return;
    const lead = c.t;                                   // time until the ball reaches you
    if (lead > IDEAL + WIN_EARLY) { this.whiff('Too early'); return; }
    this.sw = { e: lead - IDEAL, peak: s, vy: 0, t: 0 };
  },
  whiff(why) { this.msg = why; this.msgT = .7; this.whiffT = .5; noise(.08, { f: 700, vol: .15 }); },
  // ---- per frame ----
  updatePaddle(dt) {
    const P = this.pad, B = this.body, b = this.ball;
    // the paddle is the phone: same rotation, 1:1, no damping
    qRel.copy(inp.qRaw).multiply(refInv);
    _qn.copy(qRel);
    P.q.copy(_qn).multiply(PAD_REST);
    // where will the ball meet you?
    this.contact = (this.state === 'rally' && b.live && b.last === 'cpu') ? predict(b, CONTACT_Z) : null;
    // footwork: your player moves to line up with the ball (forehand side unless it's far to your left)
    let tx = 0, ty = 0;
    const c = this.contact;
    if (c) {
      const back = c.p.x < B.x - .15;
      tx = c.p.x - (back ? -.12 : .3);
      ty = clamp(c.p.y - 1.15, -.3, .25);
    }
    B.vx = B.vx || 0;
    const want = clamp((tx - B.x) * 6, -3.4, 3.4);
    B.vx += clamp(want - B.vx, -16 * dt, 16 * dt);
    B.x = clamp(B.x + B.vx * dt, -1.3, 1.3);
    B.y = lerp(B.y, ty, Math.min(1, dt * 6));
    // forearm: elbow on the body, hand swings around it with the phone's rotation
    const elbow = _hand.set(B.x + .17, 1.06 + B.y, PADDLE_Z + .4);
    const handPos = ARM_REST.clone().applyQuaternion(_qn).add(elbow);
    _head.copy(HEAD).applyQuaternion(P.q).add(handPos);
    // the arm reaches for the ball as it arrives, so the paddle meets it
    const rk = c ? clamp(1 - c.t / .45, 0, 1) : 0;
    const rt = c ? _t1.copy(c.p).sub(_head) : _t1.set(0, 0, 0);
    rt.x = clamp(rt.x, -.5, .5); rt.y = clamp(rt.y, -.35, .35); rt.z = clamp(rt.z, -.3, .3);
    this.reach.lerp(rt.multiplyScalar(rk), 1 - Math.exp(-dt * (rk > 0 ? 14 : 5)));
    handPos.add(this.reach); _head.add(this.reach);
    P.p.copy(_head);
    myPaddle.position.copy(P.p); myPaddle.quaternion.copy(P.q);
    fist.position.copy(handPos);
    forearm.position.copy(elbow).add(handPos).multiplyScalar(.5);
    forearm.quaternion.setFromUnitVectors(_up, handPos.clone().sub(elbow).normalize());
    P.off.x = lerp(P.off.x, P.p.x - B.x, Math.min(1, dt));
    // paddle head velocity (for brush up/down = spin)
    const tn = performance.now() / 1000;
    P.hist.push({ t: tn, p: P.p.clone().sub(this.reach) });
    while (P.hist.length > 2 && tn - P.hist[1].t > .06) P.hist.shift();
    const o = P.hist[0], span = tn - o.t;
    if (span > .01) P.v.subVectors(_t2.copy(P.p).sub(this.reach), o.p).divideScalar(span); else P.v.set(0, 0, 0);
    // track the stroke in progress
    if (this.sw) { this.sw.t += dt; this.sw.peak = Math.max(this.sw.peak, inp.speed); this.sw.vy += P.v.y * dt; }
  },
  update(dt) {
    this.msgT -= dt;
    const b = this.ball;
    if (this.state === 'count') {
      const bf = Math.ceil(this.t); this.t -= dt; if (Math.ceil(this.t) !== bf) sfx.beep(this.t <= 0);
      if (this.t <= .4) this.captureReady();                      // the pose you hold at GO is your ready pose
      if (this.t <= 0) this.startPoint();
    }
    else if (this.state === 'between') { this.t -= dt; if (this.t <= 0) this.startPoint(); }
    this.updatePaddle(dt);
    updateCue(this); rings.update(dt); crowdM.update(dt, performance.now() / 1000);
    if (this.lateT > 0) { this.lateT -= dt; if (this.lateT <= 0 && this.state === 'rally' && this.ball.last === 'cpu') this.point('cpu', this.sw ? 'Too late' : 'Swing as it reaches you!'); }
    if (this.sw && this.sw.t > .7) this.sw = null;
    if (this.state === 'serve') {
      // ball tossed up in front of you; hit it with a swing
      this.t += dt;
      const ph = (this.t % 1.4) / 1.4, h = Math.sin(ph * Math.PI) * .32;
      b.p.set(this.body.x + this.pad.off.x, T.top + .2 + h, PADDLE_Z - .2);
      if (this.t > .5 && inp.speed > 210 && h > .05) {
        _head.set(0, 0, -1).applyQuaternion(this.pad.q);
        const tx = clamp(b.p.x + _head.x * 1.4, -.6, .6);
        b.v.copy(aimVel(b.p, tx, rand(-1.15, -.6), lerp(.75, .5, clamp((inp.speed - 240) / 700, 0, 1))));
        b.live = true; b.last = 'me'; this.state = 'rally'; sfxP.paddle(4); buzz(30); this.rally = 1;
      }
    } else if (this.state === 'cpuServe') {
      this.t -= dt;
      b.p.set(this.cpu.x, T.top + .3, CPU_Z + .1);
      if (this.t <= 0) {
        b.spin = 0; b.v.copy(aimVel(b.p, rand(-.5, .5), rand(.6, 1.15), rand(.6, .75)));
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
    // the camera follows your footwork gently
    this.camX = lerp(this.camX ?? 0, this.body.x * .55, Math.min(1, dt * 3));
    this.camY = lerp(this.camY ?? 0, this.body.y * .4, Math.min(1, dt * 3));
    camera.position.set(this.camX, 1.52 + this.camY, 2.95);
    camera.lookAt(this.camX * .55, .8, -.9);
  },
  physics(dt) {
    const b = this.ball, steps = 6, h = dt / steps;
    for (let s = 0; s < steps && b.live; s++) {
      const prev = b.p.clone();
      b.v.y -= (G + b.spin * SPIN_G) * h; b.v.multiplyScalar(1 - .04 * h);
      b.p.addScaledVector(b.v, h);
      if (prev.z * b.p.z < 0 && b.p.y < T.top + T.netH + R && Math.abs(b.p.x) < .915) {
        b.p.z = prev.z > 0 ? .03 : -.03; b.v.z *= -.2; b.v.x *= .3; sfxP.net();
        this.point(b.last === 'me' ? 'cpu' : 'me', 'Net'); return;
      }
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
      // the ball reaches you: if you're mid-swing, that's the hit
      if (b.last === 'cpu' && b.p.z >= CONTACT_Z && prev.z < CONTACT_Z) {
        if (this.sw && b.bounceMine === 1) { this.hitByMe(); continue; }
        if (!this.sw) { this.lateT = .25; }               // a swing in the next moment still counts (late)
      }
      if (b.last === 'cpu' && this.lateT > 0 && this.sw && b.bounceMine === 1) { this.hitByMe(); continue; }
      if (b.p.y < .3 || Math.abs(b.p.z) > 3.2 || Math.abs(b.p.x) > 2.5) {
        if (b.last === 'me') this.point(b.bounceCpu ? 'me' : 'cpu', b.bounceCpu ? 'Point!' : 'Out');
        else this.point(b.bounceMine ? 'cpu' : 'me', b.bounceMine ? 'Missed it' : 'Out');
        return;
      }
    }
  },
  hitByMe() {
    const b = this.ball, sw = this.sw;
    // timing: e > 0 early (pulled to your left), e < 0 late (pushed right). Lateness also counts the ball's travel past you.
    const late = this.lateT > 0 ? (.25 - this.lateT) : 0;
    const e = clamp(sw.e - late, -.4, .5);
    const power = clamp((sw.peak - 210) / 650, 0, 1);
    const brush = clamp(sw.vy / .12, -1, 1);           // net vertical movement of the paddle head during the stroke
    const spin = Math.abs(brush) < .25 ? 0 : brush;
    const perfect = Math.abs(e) < .05;
    // landing spot
    let tx = clamp(-e * 2.6, -.66, .66) + rand(-.05, .05);
    if (perfect) tx *= .3;
    const tz = -lerp(.55, 1.18, power) - (perfect ? .05 : 0);
    const flight = lerp(.82, .4, power) * (perfect ? .9 : 1) * (spin > 0 ? .92 : spin < 0 ? 1.15 : 1);
    const p0 = b.p.clone(); p0.z = Math.min(p0.z, CONTACT_Z + .05);
    b.spin = spin * .9;
    b.v.copy(aimVel(p0, tx, tz, flight, G + b.spin * SPIN_G));
    b.p.copy(p0);
    b.last = 'me'; b.bounceCpu = 0; this.rally++; this.sw = null; this.lateT = 0;
    const spd = b.v.length();
    sfxP.paddle(spd); buzz(perfect ? 45 : 25);
    sparks.spawn(b.p, perfect ? 22 : 10, perfect ? ['#ffd84a', '#ffffff'] : ['#ffffff', '#ffd0d8'], 2.5, .02, -3, .3);
    if (perfect) this.perfects++;
    fx.hit(.25 + power * .5 + (perfect ? .3 : 0), { dir: [clamp(tx, -1, 1), .3], stop: perfect ? .06 : .035 });
    rings.spawn(b.p, { color: perfect ? 0xffd84a : 0xffffff, r: perfect ? .22 : .12, d: .25, quat: camera.quaternion }); if (perfect || power > .7) crowdM.excite(.4);
    noise(.05, { f: 900, vol: .3 * (.5 + power) });
    this.msg = power > .8 && perfect ? 'Smash!' : perfect ? 'Perfect!' : e > .14 ? 'Early' : e < -.06 ? 'Late' : 'Good';
    if (spin > 0) this.msg += ' · topspin'; else if (spin < 0) this.msg += ' · slice';
    this.msgT = .8;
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
        b.spin = 0; b.v.copy(aimVel(b.p, tx2, tz2, rand(.55, .75) - lvl * .12));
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
    if (this.state === 'serve') text('Swing to serve while the ball is up', W / 2, H * .28, H * .045, '#fff', 'center', 800, 8);
    if (this.msgT > 0) text(this.msg, W / 2, H * .34, H * .07, '#ffd84a', 'center', 800, 12);
    if (this.state === 'count') {
      const t = this.t - .4; text(t > 0 ? String(Math.ceil(t)) : 'GO!', W / 2, H * .42, H * .22, '#ffd84a', 'center', 800, 14);
      text('Your player runs to the ball. You just swing as it reaches you.', W / 2, H * .6, H * .032, '#fff', 'center', 700, 8);
      text('On time = straight · early = left · late = right · brush up = topspin · chop down = slice', W / 2, H * .66, H * .028, '#e8dcff', 'center', 600, 6);
    }
    if (this.state === 'over') results(this.won ? 'You win!' : 'CPU wins', [this.score[0] + ' – ' + this.score[1], this.won ? 'Table tennis champion' : 'Have another go'], this.isBest, '#d8233a');
  }
};
glow(Pong, { strength: 0.18, radius: .35, threshold: 1.1, vignette: 0.4, sat: 1.14 });
