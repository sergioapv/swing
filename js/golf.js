// Golf: the phone is the club. Address the ball (phone pointing at the floor, hold still), then swing across your
// body from right to left while facing the TV. Clubhead speed = distance, path = direction, face twist = curve.
import { THREE, view, ctx, inp, sfx, buzz, go, games, text, rrect, results, pop, toScreen, Particles, canvasTex,
  store, clamp, lerp, rand, pick, D2R, tone, noise, fx } from './core.js?v=18';
import { glow, reflections, sky, grass, trees, motes, rippleNormals, Rings, dot } from './look.js?v=18';

const CLUBS = [
  { name: 'Driver', loft: 13, k: 4.3, max: 66 },
  { name: 'Iron', loft: 24, k: 3.6, max: 48 },
  { name: 'Wedge', loft: 46, k: 2.5, max: 28 },
  { name: 'Putter', loft: 0, k: .9, max: 10 }
];
// holes in "hole space": tee at the origin, playing towards −z
const HOLES = [
  { par: 3, pin: [6, -118], green: 13, fair: [], bunkers: [[-7, -110, 5], [16, -124, 4]], water: [[2, -58, 11]] },
  { par: 4, pin: [-22, -238], green: 15, fair: [[0, -30], [-4, -120], [-18, -215]], bunkers: [[12, -150, 6], [-32, -226, 5]], water: [[22, -95, 10]] },
  { par: 4, pin: [24, -212], green: 14, fair: [[0, -30], [6, -110], [20, -190]], bunkers: [[8, -198, 5], [34, -205, 4]], water: [[-22, -150, 16]] }
];
const FAIR_W = 15;
function segDist(px, pz, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(px - (a[0] + dx * t), pz - (a[1] + dz * t));
}
function surface(h, x, z) {
  for (const w of h.water) if (Math.hypot(x - w[0], z - w[1]) < w[2]) return 'water';
  if (Math.hypot(x - h.pin[0], z - h.pin[1]) < h.green) return 'green';
  for (const b of h.bunkers) if (Math.hypot(x - b[0], z - b[1]) < b[2]) return 'sand';
  for (let i = 0; i < h.fair.length - 1; i++) if (segDist(x, z, h.fair[i], h.fair[i + 1]) < FAIR_W) return 'fairway';
  if (Math.hypot(x, z) < 5) return 'fairway';
  return 'rough';
}
const SURF = {
  fairway: { e: .32, keep: .68, roll: 2.4, name: 'Fairway' }, rough: { e: .2, keep: .45, roll: 5.5, name: 'Rough' },
  green: { e: .22, keep: .62, roll: 1.05, name: 'Green' }, sand: { e: .05, keep: .2, roll: 10, name: 'Bunker' }
};

// ---------- scene ----------
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xbcd8ea, 90, 430);
sky(scene, { top: 0x2467b8, mid: 0x79b4e4, low: 0xdcebf0, sunDir: [-.45, .55, -.7], clouds: .52 });
reflections(scene, { top: 0x4f94d8, mid: 0xcfe4f0, ground: 0x4a7a34, lampPower: 3, intensity: .45 });
const camera = new THREE.PerspectiveCamera(55, view.W / view.H, .05, 1000);
scene.add(new THREE.HemisphereLight(0xffffff, 0x4a7a3a, .6));
const sun = new THREE.DirectionalLight(0xffe9c4, 2.1); sun.position.set(-30, 50, 20); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 150 }); sun.shadow.bias = -.0005;
scene.add(sun, sun.target);
const world = new THREE.Group(); scene.add(world);     // the hole (rebuilt per hole)
const ballM = new THREE.Mesh(new THREE.SphereGeometry(.07, 16, 12), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .35 }));
ballM.castShadow = true; scene.add(ballM);
const ballShadow = new THREE.Mesh(new THREE.CircleGeometry(.08, 16), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .3, depthWrite: false }));
ballShadow.rotation.x = -Math.PI / 2; scene.add(ballShadow);
// golfer + club
const golfer = new THREE.Group(); scene.add(golfer);
const skin = new THREE.MeshStandardMaterial({ color: 0xf1c08f }), shirtM = new THREE.MeshStandardMaterial({ color: 0xe8503a }), pantsM = new THREE.MeshStandardMaterial({ color: 0x24476e });
{
  for (const z of [-.13, .13]) { const l = new THREE.Mesh(new THREE.CapsuleGeometry(.08, .7, 4, 8), pantsM); l.position.set(0, .45, z); l.castShadow = true; golfer.add(l); }
  const t = new THREE.Mesh(new THREE.CapsuleGeometry(.2, .42, 6, 12), shirtM); t.position.set(.05, 1.15, 0); t.rotation.z = -.35; t.castShadow = true; golfer.add(t);
  const hd = new THREE.Mesh(new THREE.SphereGeometry(.14, 16, 12), skin); hd.position.set(.22, 1.58, 0); golfer.add(hd);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(.145, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffffff })); cap.position.set(.22, 1.62, 0); golfer.add(cap);
}
const armL = new THREE.Mesh(new THREE.CapsuleGeometry(.045, .5, 4, 8), shirtM), armR = armL.clone(); scene.add(armL, armR);
const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, 1, 8), new THREE.MeshStandardMaterial({ color: 0xc0c4d0, metalness: 1, roughness: .2 })); scene.add(shaft);
const head = new THREE.Mesh(new THREE.BoxGeometry(.1, .05, .06), new THREE.MeshStandardMaterial({ color: 0x2a2a35, metalness: .8, roughness: .3 })); scene.add(head);
const aimLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]), new THREE.LineDashedMaterial({ color: 0xffffff, dashSize: .4, gapSize: .3, transparent: true, opacity: .8 }));
scene.add(aimLine);
const dust = new Particles(scene, 300, false);
const rings = new Rings(scene, 5);
motes(scene, 60, [-6, 6, .3, 3, -10, 4], { size: .03, opacity: .5, color: 0xfff6d8 });
// glowing tracer behind the ball
const TR_N = 260, tracer = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ map: dot(), color: 0xffe890, size: .34, transparent: true, opacity: .75, depthWrite: false, blending: THREE.AdditiveBlending }));
tracer.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TR_N * 3), 3)); tracer.frustumCulled = false; tracer.geometry.setDrawRange(0, 0); scene.add(tracer);
let trN = 0; const trLast = new THREE.Vector3();
function trace(p, reset) {
  if (reset) { trN = 0; trLast.copy(p); }
  const d = trLast.distanceTo(p); if (d < .35 && !reset) return;
  const k = Math.min(12, Math.ceil(d / .5));
  for (let i = 1; i <= k && trN < TR_N; i++) tracer.geometry.attributes.position.setXYZ(trN++, lerp(trLast.x, p.x, i / k), lerp(trLast.y, p.y, i / k) + .07, lerp(trLast.z, p.z, i / k));
  trLast.copy(p); tracer.geometry.attributes.position.needsUpdate = true; tracer.geometry.setDrawRange(0, trN);
}

function paintHole(h) {
  while (world.children.length) world.remove(world.children[0]);
  const X0 = -90, X1 = 90, Z0 = -280, Z1 = 30, PX = 3;          // 3 px per metre
  const tex = canvasTex((X1 - X0) * PX, (Z1 - Z0) * PX, (c, w, hh) => {
    const toX = x => (x - X0) * PX, toY = z => (z - Z0) * PX;
    c.fillStyle = '#4f8a35'; c.fillRect(0, 0, w, hh);
    for (let i = 0; i < 4000; i++) { c.fillStyle = Math.random() < .5 ? 'rgba(40,90,30,.25)' : 'rgba(120,170,80,.2)'; c.fillRect(Math.random() * w, Math.random() * hh, 2, 2); }
    c.lineCap = 'round'; c.lineJoin = 'round';
    const fair = h.fair.length ? h.fair : [[0, -5], [0, -6]];
    for (const [col, wd] of [['#6db347', FAIR_W * 2 * PX]]) { c.strokeStyle = col; c.lineWidth = wd; c.beginPath(); fair.forEach((p, i) => i ? c.lineTo(toX(p[0]), toY(p[1])) : c.moveTo(toX(p[0]), toY(p[1]))); c.stroke(); }
    c.fillStyle = '#6db347'; c.beginPath(); c.arc(toX(0), toY(0), 6 * PX, 0, 7); c.fill();
    c.fillStyle = '#7cc653'; c.beginPath(); c.arc(toX(h.pin[0]), toY(h.pin[1]), h.green * PX, 0, 7); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.08)'; c.lineWidth = 6;
    for (let z = 0; z > -280; z -= 8) { c.beginPath(); c.moveTo(0, toY(z)); c.lineTo(w, toY(z)); c.stroke(); }
    for (const b of h.bunkers) { c.fillStyle = '#e8d6a0'; c.beginPath(); c.arc(toX(b[0]), toY(b[1]), b[2] * PX, 0, 7); c.fill(); }
    for (const wv of h.water) { c.fillStyle = '#2f7fd8'; c.beginPath(); c.arc(toX(wv[0]), toY(wv[1]), wv[2] * PX, 0, 7); c.fill(); c.strokeStyle = '#e8d6a0'; c.lineWidth = 4; c.stroke(); }
  });
  tex.anisotropy = 16;
  const g = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0), new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }));
  g.rotation.x = -Math.PI / 2; g.position.set((X0 + X1) / 2, 0, (Z0 + Z1) / 2); g.receiveShadow = true; world.add(g);
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.MeshStandardMaterial({ color: 0x4a8232, roughness: 1 }));
  outer.rotation.x = -Math.PI / 2; outer.position.set(0, -.02, -120); world.add(outer);
  for (const wv of h.water) { const m = new THREE.Mesh(new THREE.CircleGeometry(wv[2], 40), new THREE.MeshStandardMaterial({ color: 0x1f5f96, roughness: .08, metalness: .55, normalMap: rippleNormals(), normalScale: new THREE.Vector2(.35, .35), envMapIntensity: 2 })); m.rotation.x = -Math.PI / 2; m.position.set(wv[0], .02, wv[1]); world.add(m); }
  // flag
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 2.3, 8), new THREE.MeshStandardMaterial({ color: 0xffffff })); pole.position.set(h.pin[0], 1.15, h.pin[1]); pole.castShadow = true; world.add(pole);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(.6, .4), new THREE.MeshStandardMaterial({ color: 0xe8302a, side: THREE.DoubleSide })); flag.position.set(h.pin[0] + .3, 2.08, h.pin[1]); world.add(flag);
  const cup = new THREE.Mesh(new THREE.CircleGeometry(.11, 20), new THREE.MeshBasicMaterial({ color: 0x111111 })); cup.rotation.x = -Math.PI / 2; cup.position.set(h.pin[0], .012, h.pin[1]); world.add(cup);
  // trees along the sides, grass in the rough and a short cut around the tee
  const spots = [];
  for (let i = 0; i < 90; i++) { const z = -rand(0, 270), x = (i % 2 ? 1 : -1) * rand(30, 80); if (surface(h, x, z) === 'rough') spots.push([x, z, rand(.9, 1.7)]); }
  trees(world, spots);
  grass(world, 2600, () => { const x = rand(-24, 24), z = rand(-45, 7), s = surface(h, x, z); return s === 'rough' ? [x, z] : null; }, { h: .32, a: 0x3a7228, b: 0x86b84a });
  grass(world, 1500, () => { const x = rand(-9, 9), z = rand(-14, 6); return Math.hypot(x, z) < 1.2 || surface(h, x, z) !== 'fairway' ? null : [x, z]; }, { h: .07, a: 0x5aa03a, b: 0x8fd05a });
}

const UP = new THREE.Vector3(0, 1, 0);
const R_MAP = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), 26.6 * D2R)
  .multiply(new THREE.Quaternion().setFromAxisAngle(UP, -Math.PI / 2));   // your left → towards the target, tilted to the ball
const refInv = new THREE.Quaternion(), qRel = new THREE.Quaternion(), qAim = new THREE.Quaternion();
const _v = new THREE.Vector3(), _w = new THREE.Vector3();
const L = 1.0;

export const Golf = {
  id: 'golf', scene, camera,
  howto: {
    title: 'Golf', color: '#7cc653', pose: 'club',
    phone: 'Golf: phone pointing at the floor, both hands, screen facing the TV. Hold still, then swing.',
    lines: [
      'Hold the phone with both hands like a club grip, top edge pointing at the floor, screen facing the TV.',
      'Hold still for a moment: that sets your address (you hear a click). Swing back to one side, then through.',
      'The ball is struck as the club passes the address point. Faster swing = further. Twisting the face curves it.',
      'Thumbstick: left/right to aim, up/down to change club. Putting is the same swing, just gentle.'
    ]
  },
  enter() {
    Object.assign(this, { hole: 0, strokes: [0, 0, 0], total: 0, state: 'address', msg: '', msgT: 0, still: 0, ready: false, club: 0, aim: 0, jyPrev: 0 });
    this.ball = { p: new THREE.Vector3(), v: new THREE.Vector3(), spin: 0, last: new THREE.Vector3() };
    this.hist = [];
    this.loadHole(0);
  },
  loadHole(i) {
    this.hole = i; this.H = HOLES[i]; paintHole(this.H);
    this.ball.p.set(0, 0, 0); this.ball.last.set(0, 0, 0);
    this.setupShot();
    this.msg = 'Hole ' + (i + 1) + ' · Par ' + this.H.par; this.msgT = 2.5;
  },
  pinDist() { return Math.hypot(this.H.pin[0] - this.ball.p.x, this.H.pin[1] - this.ball.p.z); },
  setupShot() {
    const d = this.pinDist(), surf = surface(this.H, this.ball.p.x, this.ball.p.z);
    this.club = surf === 'green' ? 3 : d > 150 ? 0 : d > 70 ? 1 : d > 8 ? 2 : 3;
    this.aim = Math.atan2(this.H.pin[0] - this.ball.p.x, -(this.H.pin[1] - this.ball.p.z));
    this.state = 'address'; this.ready = false; this.still = 0;
  },
  press(k) {
    if (this.state === 'over') { if (k === 'a') this.enter(); else go(games.menu); return; }
    if (k === 'b') go(games.menu);
    if (k === 'a' && inp.mode === 'mouse' && this.state === 'address') { this.mouseCharge = 0; this.charging = true; }
  },
  release(k) {
    if (k === 'a' && this.charging) {            // mouse fallback: hold to charge, release to hit straight
      this.charging = false;
      const c = CLUBS[this.club];
      this.launch(clamp(this.mouseCharge, .05, 1) * c.max, 0, 0);
    }
  },
  setTh0() { const d = _w.set(0, 0, -1).applyQuaternion(inp.q); this.th0 = Math.atan2(d.x, -d.y) / D2R; this.relPrev = 0; this.backSide = 0; this.backMax = 0; },
  // clubhead position for the current phone orientation
  clubAt(q, out) {
    qRel.copy(q).multiply(refInv);
    _v.set(0, -L, 0).applyQuaternion(qRel).applyQuaternion(R_MAP).applyQuaternion(qAim);
    return out.copy(this.pivot).add(_v);
  },
  update(dt) {
    this.msgT -= dt;
    const b = this.ball, c = CLUBS[this.club];
    qAim.setFromAxisAngle(UP, -this.aim);
    this.swT = Math.max(0, (this.swT || 0) - dt);
    this.pivot = (this.swT > 0 ? b.last : b.p).clone().add(new THREE.Vector3(-.45, .9, 0).applyQuaternion(qAim));
    if (this.state === 'address') {
      // aim + club with the thumbstick
      this.aim += inp.jx * .7 * dt;
      if (inp.jy > .6 && this.jyPrev <= .6) this.club = Math.max(0, this.club - 1);
      if (inp.jy < -.6 && this.jyPrev >= -.6) this.club = Math.min(3, this.club + 1);
      this.jyPrev = inp.jy;
      if (this.charging) this.mouseCharge = Math.min(1, this.mouseCharge + dt / 1.2);
      // address: pointing down and still → capture the pose
      const down = _w.set(0, 0, -1).applyQuaternion(inp.qRaw).y < -.7;
      if (down && inp.speed < 45) this.still += dt; else if (!this.ready) this.still = 0;
      if (!this.ready && this.still > .45) { refInv.copy(inp.qsRaw).invert(); this.setTh0(); this.ready = true; this.hist = []; tone(990, .08, { type: 'square', vol: .06 }); }
      if (this.ready && down && inp.speed < 30 && this.still > 1.4 && !this.backSide) { refInv.copy(inp.qsRaw).invert(); this.setTh0(); this.still = .5; }   // re-address if you settle again
      if (this.ready) {
        const ch = this.clubAt(inp.qRaw, new THREE.Vector3());      // the club is the phone, 1:1
        // the swing is a pendulum in front of you: track the club's angle from straight down (left/right of you).
        // Back-swing to one side, then come back through the address point: that's the strike.
        const dir = _w.set(0, 0, -1).applyQuaternion(inp.q);
        const th = Math.atan2(dir.x, -dir.y) / D2R, rel = th - this.th0;
        const now = performance.now() / 1000;
        this.hist.push({ t: now, s: inp.speed }); while (this.hist.length > 2 && now - this.hist[0].t > .3) this.hist.shift();
        const putt = this.club === 3, need = putt ? 7 : 28;
        if (Math.abs(rel) > need && (!this.backSide || Math.sign(rel) === this.backSide)) { this.backSide = Math.sign(rel); this.backMax = Math.max(this.backMax || 0, Math.abs(rel)); }
        if (this.backSide && Math.abs(rel) < 4 && inp.speed < 25) { this.backSide = 0; this.backMax = 0; }   // came back slowly: no shot
        if (this.backSide && Math.sign(rel) === -this.backSide && Math.sign(this.relPrev) !== -this.backSide) {
          const peak = Math.max(...this.hist.map(h => h.s));
          const minP = putt ? 25 : 140, span = putt ? 420 : 950;
          if (peak > minP) {
            const pw = clamp((peak - minP) / span, 0, 1) * clamp(this.backMax / (putt ? 30 : 80), .45, 1.1);
            const speed = c.max * (putt ? clamp(pw, .04, 1) : .22 + .78 * clamp(pw, 0, 1));
            const face = new THREE.Vector3(0, 1, 0).applyQuaternion(qRel);   // screen normal relative to address
            const twist = Math.atan2(face.x, -face.z) * this.backSide;
            this.backSide = 0; this.backMax = 0;
            this.launch(speed, clamp(twist * .25, -.12, .12), clamp(twist / (30 * D2R), -1, 1));
          } else { this.backSide = 0; this.backMax = 0; }
        }
        this.relPrev = rel;
        this.drawClub(ch);
      } else this.drawClub(this.pivot.clone().add(new THREE.Vector3(.45, -.9, 0).applyQuaternion(qAim)));
    } else this.drawClub(inp.mode === 'mouse' ? this.pivot.clone().add(new THREE.Vector3(.35, .55, -.75).multiplyScalar(1 - this.swT * .6).applyQuaternion(qAim)) : this.clubAt(inp.qRaw, new THREE.Vector3()));   // follow-through
    if (this.state === 'flight' || this.state === 'roll') { this.simulate(dt); if (this.state === 'flight') trace(b.p); }
    tracer.material.opacity = this.state === 'address' ? 0 : .75; rings.update(dt);
    if (this.state === 'rest') { this.t -= dt; if (this.t <= 0) this.afterShot(); }
    // visuals
    ballM.position.copy(b.p).add(new THREE.Vector3(0, .07, 0));
    ballShadow.position.set(b.p.x, .015, b.p.z); ballShadow.visible = b.p.y > .05;
    golfer.position.copy(this.swT > 0 ? b.last : b.p).add(new THREE.Vector3(-.75, 0, 0).applyQuaternion(qAim)); golfer.quaternion.copy(qAim);
    golfer.visible = this.state === 'address' || this.swT > 0;
    dust.update(dt, .02);
    // aim line on putts and short shots
    aimLine.visible = this.state === 'address';
    if (aimLine.visible) {
      const len = this.club === 3 ? Math.min(this.pinDist() + 2, 30) : 25;
      const p0 = b.p.clone().add(new THREE.Vector3(0, .03, 0)), p1 = p0.clone().add(new THREE.Vector3(0, 0, -len).applyQuaternion(qAim));
      aimLine.geometry.setFromPoints([p0, p1]); aimLine.computeLineDistances();
    }
    this.updateCamera(dt);
  },
  drawClub(ch) {
    const p = this.pivot;
    const mid = p.clone().add(ch).multiplyScalar(.5);
    shaft.position.copy(mid); shaft.scale.y = p.distanceTo(ch); shaft.quaternion.setFromUnitVectors(UP, ch.clone().sub(p).normalize());
    head.position.copy(ch); head.quaternion.copy(shaft.quaternion);
    shaft.visible = head.visible = armL.visible = armR.visible = this.state === 'address' || this.swT > 0;
    const sh = (this.swT > 0 ? this.ball.last : this.ball.p).clone().add(new THREE.Vector3(-.62, 1.35, 0).applyQuaternion(qAim));
    for (const [arm, off] of [[armL, .1], [armR, -.1]]) {
      const s = sh.clone().add(new THREE.Vector3(0, 0, off).applyQuaternion(qAim));
      arm.position.copy(s).add(p).multiplyScalar(.5); arm.scale.y = s.distanceTo(p) / .6;
      arm.quaternion.setFromUnitVectors(UP, p.clone().sub(s).normalize());
    }
  },
  launch(speed, pathAng, curve) {
    const c = CLUBS[this.club], b = this.ball;
    this.strokes[this.hole]++;
    b.last.copy(b.p); this.swT = this.club === 3 ? .35 : .6; trace(b.p, true);
    const dir = new THREE.Vector3(Math.sin(pathAng), 0, -Math.cos(pathAng)).applyQuaternion(qAim);
    if (this.club === 3) { b.v.copy(dir).multiplyScalar(speed); this.state = 'roll'; b.spin = 0; }
    else {
      const el = c.loft * D2R;
      b.v.copy(dir).multiplyScalar(speed * Math.cos(el)); b.v.y = speed * Math.sin(el);
      b.spin = curve * (this.club === 0 ? 9 : 6); this.state = 'flight';
    }
    const strength = speed / c.max;
    tone(this.club === 3 ? 900 : 380, .06, { vol: .5, f2: 200 }); noise(.05, { f: 3000, vol: .4 }); buzz(30 + strength * 40);
    if (this.club !== 3) { fx.hit(.35 + strength * .75, { dir: [.3, .4], stop: .045 + strength * .04 }); tone(1500, .05, { vol: .25 * strength, f2: 700 }); noise(.3, { f: 500, f2: 2200, q: 1, vol: .3 * strength });
      rings.spawn(b.p.clone().setY(.1), { color: 0xfff0b0, r: .5 + strength * .6, d: .3, flat: true }); dust.spawn(b.p, 10 + strength * 18, ['#5f9a3a', '#86b84e', '#6a4a2a'], 2.2 + strength * 2, .035, -9, .8); }
    this.shotStart = b.p.clone();
    this.msg = speed < 1 ? '' : (strength > .92 ? 'Crushed it!' : strength > .7 ? 'Nice strike' : this.club === 3 ? '' : 'Soft one'); this.msgT = 1.2;
  },
  simulate(dt) {
    const b = this.ball, steps = 8, h = dt / steps;
    for (let s = 0; s < steps; s++) {
      if (this.state === 'flight') {
        const sp = b.v.length();
        b.v.addScaledVector(b.v, -.0032 * sp * h);       // drag
        b.v.y -= 9.8 * h;
        const side = new THREE.Vector3(-b.v.z, 0, b.v.x).normalize();   // right of travel
        b.v.addScaledVector(side, b.spin * h); b.spin *= 1 - .25 * h;
        b.p.addScaledVector(b.v, h);
        if (b.p.y <= 0) {
          b.p.y = 0;
          const sf = surface(this.H, b.p.x, b.p.z);
          if (sf === 'water') { this.water(); return; }
          const S = SURF[sf];
          dust.spawn(b.p.clone().add(new THREE.Vector3(0, .05, 0)), sf === 'sand' ? 18 : 6, sf === 'sand' ? ['#e8d6a0'] : ['#6db347', '#4f8a35'], 1.5, .05, -9, .6);
          b.v.y = -b.v.y * S.e; b.v.x *= S.keep; b.v.z *= S.keep;
          if (b.v.y < 1.2) { b.v.y = 0; this.state = 'roll'; }
          else tone(500, .04, { vol: .15 });
        }
      } else if (this.state === 'roll') {
        const sf = surface(this.H, b.p.x, b.p.z);
        if (sf === 'water') { this.water(); return; }
        const sp = Math.hypot(b.v.x, b.v.z), dec = SURF[sf].roll * h;
        if (sp <= dec) { b.v.set(0, 0, 0); this.rest(); return; }
        b.v.multiplyScalar((sp - dec) / sp);
        b.p.addScaledVector(b.v, h); b.p.y = 0;
        // the cup
        const dx = b.p.x - this.H.pin[0], dz = b.p.z - this.H.pin[1];
        if (Math.hypot(dx, dz) < .11 && sp < 2.4) { this.holed(); return; }
        if (Math.abs(b.p.x) > 85 || b.p.z < -275 || b.p.z > 25) { b.v.set(0, 0, 0); b.p.x = clamp(b.p.x, -85, 85); b.p.z = clamp(b.p.z, -275, 25); this.rest(); return; }
      }
    }
  },
  water() {
    this.strokes[this.hole]++; this.ball.p.copy(this.ball.last); this.ball.v.set(0, 0, 0);
    noise(.6, { f: 800, q: .5, vol: .4 }); this.msg = 'Splash! +1 penalty'; this.msgT = 2;
    this.state = 'rest'; this.t = 1.6;
  },
  rest() {
    const carry = this.shotStart ? Math.round(this.ball.p.distanceTo(this.shotStart)) : 0;
    if (carry > 2 && this.club !== 3) { this.msg = carry + ' m · ' + SURF[surface(this.H, this.ball.p.x, this.ball.p.z)].name; this.msgT = 2; }
    this.state = 'rest'; this.t = 1.4;
  },
  holed() {
    const n = this.strokes[this.hole], d = n - this.H.par;
    const names = { '-3': 'Albatross!', '-2': 'Eagle!', '-1': 'Birdie!', '0': 'Par', '1': 'Bogey', '2': 'Double bogey' };
    this.msg = (n === 1 ? 'Hole in one!' : names[d] || ('+' + d)); this.msgT = 3;
    sfx.cheer(); buzz(200); tone(1400, .15, { vol: .2 }); tone(1800, .2, { vol: .2, delay: .12 });
    this.ball.p.set(this.H.pin[0], -.06, this.H.pin[1]);
    this.state = 'rest'; this.t = 3; this.holedFlag = true;
  },
  afterShot() {
    if (this.holedFlag) {
      this.holedFlag = false;
      if (this.hole >= 2) {
        this.state = 'over'; const tot = this.strokes.reduce((a, b) => a + b, 0), par = HOLES.reduce((a, h) => a + h.par, 0);
        this.total = tot; this.toPar = tot - par;
        const prev = store.get('golf'); this.isBest = !prev || tot < prev; if (this.isBest) store.set('golf', tot);
        return;
      }
      this.loadHole(this.hole + 1); return;
    }
    if (this.strokes[this.hole] >= 10) { this.msg = 'Picked up (10 strokes)'; this.msgT = 2; this.holedFlag = true; this.state = 'rest'; this.t = 1.5; return; }
    this.setupShot();
  },
  updateCamera(dt) {
    const b = this.ball;
    let pos, look;
    if (this.swT > .15 && this.state !== 'address') {          // stay and watch the strike, then chase the ball
      pos = b.last.clone().add(new THREE.Vector3(.5, this.club === 3 ? 1.3 : 1.75, this.club === 3 ? 2.6 : 4.3).applyQuaternion(qAim)); look = b.p.clone();
    } else if (this.state === 'address' || this.state === 'over') {
      const putt = this.club === 3;
      pos = b.p.clone().add(new THREE.Vector3(.2, putt ? 1.3 : 1.75, putt ? 2.6 : 4.3).applyQuaternion(qAim));
      look = b.p.clone().add(new THREE.Vector3(0, putt ? 0 : .6, putt ? -6 : -14).applyQuaternion(qAim));
      this.camK = 1;
    } else {
      const v = new THREE.Vector3(b.v.x, 0, b.v.z); if (v.lengthSq() < .01) v.set(0, 0, -1).applyQuaternion(qAim);
      v.normalize();
      pos = b.p.clone().addScaledVector(v, -7).add(new THREE.Vector3(0, 3 + b.p.y * .3, 0));
      look = b.p.clone().addScaledVector(v, 6);
      this.camK = .04;
    }
    camera.position.lerp(pos, this.state === 'address' ? Math.min(1, dt * 5) : Math.min(1, dt * 3));
    this.look = this.look ? this.look.lerp(look, Math.min(1, dt * 5)) : look.clone();
    camera.lookAt(this.look);
    sun.position.copy(b.p).add(new THREE.Vector3(-30, 50, 20)); sun.target.position.copy(b.p);
  },
  draw2d() {
    const { W, H } = view, c = CLUBS[this.club];
    ctx.fillStyle = 'rgba(16,36,30,.82)'; rrect(W * .03, H * .03, W * .26, H * .17, 16); ctx.fill();
    text('Hole ' + (this.hole + 1) + ' / 3 · Par ' + this.H.par, W * .05, H * .07, H * .035, '#fff', 'left', 800);
    text('Strokes ' + this.strokes[this.hole] + '   ·   ' + Math.round(this.pinDist()) + ' m to pin', W * .05, H * .115, H * .028, '#cfeccb', 'left', 600);
    text(c.name + '  ·  ' + SURF[surface(this.H, this.ball.p.x, this.ball.p.z)]?.name, W * .05, H * .16, H * .028, '#ffd84a', 'left', 700);
    if (this.state === 'address') {
      const m = inp.mode === 'mouse'
        ? (this.charging ? 'Power ' + Math.round(this.mouseCharge * 100) + '%: let go to hit' : 'Mouse: hold the button to charge, release to hit')
        : this.ready ? 'Swing! Right to left, through the ball' : 'Point the phone at the floor and hold still…';
      text(m, W / 2, H * .9, H * .042, this.ready ? '#7ef0a4' : '#fff', 'center', 800, 8);
      text('Stick: ← → aim · ↑ ↓ club', W / 2, H * .955, H * .026, '#e8f4d8', 'center', 600, 5);
    }
    if (this.msgT > 0 && this.msg) text(this.msg, W / 2, H * .3, H * .065, '#ffd84a', 'center', 800, 10);
    if (this.state === 'over') {
      const tp = this.toPar === 0 ? 'Even par' : (this.toPar > 0 ? '+' : '') + this.toPar + ' to par';
      results('Round complete', [this.total + ' strokes', tp + ' · ' + this.strokes.join(' · ') + ' by hole'], this.isBest, '#2f8a35');
    }
  }
};
glow(Golf, { strength: 0.08, radius: .35, threshold: 1.4, vignette: 0.25, sat: 1.14 });
