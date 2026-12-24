// Archery: the phone is your sight. Hold A to draw, aim by pointing, release A to shoot.
// Arrows fly with gravity and wind. 3 ends × 5 arrows at 15, 25 and 35 m (the last one moves), plus balloons.
import { THREE, view, ctx, inp, sfx, buzz, go, games, text, rrect, results, pop, toScreen, Particles, canvasTex,
  store, clamp, lerp, rand, pick, D2R, tone, noise, fx } from './core.js?v=20';
import { glow, reflections, sky, grass, trees, motes, Rings } from './look.js?v=20';

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xe6d2b4, 45, 175);
sky(scene, { top: 0x2f6fb4, mid: 0x9cc4dc, low: 0xf6dcae, sun: 0xffdf9a, sunDir: [-.5, .28, -.8], clouds: .5, cloudCol: 0xfff2e2, sunSize: 1.6 });
reflections(scene, { top: 0x5a94c8, mid: 0xf0dcb8, ground: 0x4a6a2a, lamp: 0xffe2b0, lampPower: 3, intensity: .45 });
const camera = new THREE.PerspectiveCamera(50, view.W / view.H, .05, 400);
const EYE = new THREE.Vector3(0, 1.6, 0);
camera.position.copy(EYE); camera.lookAt(0, 1.4, -30);
const CAM_Q = camera.quaternion.clone();
scene.add(new THREE.HemisphereLight(0xfff2dc, 0x4a6a2a, .6));
const sun = new THREE.DirectionalLight(0xffdca8, 2.3); sun.position.set(-20, 30, 10); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 10, bottom: -50, near: 1, far: 100 });
sun.target.position.set(0, 0, -25); scene.add(sun, sun.target);

const turf = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#5f9a3c'; c.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { c.fillStyle = Math.random() < .5 ? 'rgba(40,90,30,.35)' : 'rgba(150,200,90,.3)'; c.fillRect(Math.random() * w, Math.random() * h, 1.5, 3); } }, [60, 60]);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshStandardMaterial({ map: turf, roughness: 1 }));
ground.rotation.x = -Math.PI / 2; ground.position.z = -60; ground.receiveShadow = true; scene.add(ground);
// shooting line + lane markers
const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
{ const l = new THREE.Mesh(new THREE.BoxGeometry(6, .01, .08), white); l.position.set(0, .01, -.6); scene.add(l); }
for (const d of [15, 25, 35]) {
  const sign = canvasTex(128, 64, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#24476e'; c.font = '800 40px "Baloo 2", system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(d + ' m', w / 2, h / 2 + 2); });
  const s = new THREE.Mesh(new THREE.PlaneGeometry(.8, .4), new THREE.MeshBasicMaterial({ map: sign })); s.position.set(-3.2, .5, -d); scene.add(s);
}
// trees + hills
{
  const spots = [];
  for (let i = 0; i < 54; i++) spots.push([(i % 2 ? 1 : -1) * rand(7.5, 32), -rand(6, 100), rand(.8, 1.7)]);
  trees(scene, spots, { leaf: [0x4a7a2c, 0xc88a34] });
  const inLane = (x, z) => Math.abs(x) < 2.2 && z < 0;
  grass(scene, 4200, () => { const x = rand(-16, 16), z = rand(-44, -1); return inLane(x, z) ? null : [x, z]; }, { h: .34, a: 0x4a7a2a, b: 0xb8b850 });
  motes(scene, 120, [-6, 6, .3, 4, -18, -1], { size: .03, opacity: .6, color: 0xffeebb });
}
const hill = new THREE.MeshStandardMaterial({ color: 0x6f9a5a, roughness: 1, flatShading: true });
for (const [x, z, r] of [[-40, -150, 40], [30, -170, 55], [90, -140, 40], [-100, -130, 45]]) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), hill); m.position.set(x, -r * .35, z); scene.add(m); }
// wind flags
const flags = [];
for (const z of [-8, -20, -32]) {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 4, 8), new THREE.MeshStandardMaterial({ color: 0xdddddd })); pole.position.set(3.6, 2, z); scene.add(pole);
  const f = new THREE.Mesh(new THREE.PlaneGeometry(1, .5, 8, 1), new THREE.MeshStandardMaterial({ color: 0xe8503a, side: THREE.DoubleSide })); f.geometry.translate(.5, 0, 0);
  f.position.set(3.6, 3.7, z); scene.add(f); flags.push(f);
}

// target face texture (WA colours)
const faceTex = canvasTex(512, 512, (c, w, h) => {
  const cols = ['#ffffff', '#ffffff', '#1a1a1a', '#1a1a1a', '#2f7fd8', '#2f7fd8', '#e8302a', '#e8302a', '#ffd82a', '#ffd82a'];
  c.fillStyle = '#f2e6c8'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 10; i++) {
    c.beginPath(); c.arc(w / 2, h / 2, w / 2 * (1 - i / 10), 0, 7); c.fillStyle = cols[i]; c.fill();
    c.lineWidth = 2; c.strokeStyle = i === 2 || i === 3 ? '#ffffff' : '#1a1a1a'; c.stroke();
  }
  c.beginPath(); c.arc(w / 2, h / 2, 6, 0, 7); c.fillStyle = '#1a1a1a'; c.fill();
});
const TR = .61;   // target radius (122 cm face)
function makeTarget() {
  const g = new THREE.Group();
  const bale = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.5, .5), new THREE.MeshStandardMaterial({ color: 0xd8b25a, roughness: 1 }));
  bale.castShadow = true; g.add(bale);
  const face = new THREE.Mesh(new THREE.CircleGeometry(TR, 48), new THREE.MeshStandardMaterial({ map: faceTex, roughness: .8 }));
  face.position.z = .255; g.add(face);
  const legM = new THREE.MeshStandardMaterial({ color: 0x6a4a2a });
  for (const x of [-.6, .6]) { const l = new THREE.Mesh(new THREE.BoxGeometry(.08, 1.5, .08), legM); l.position.set(x, -1, -.1); g.add(l); }
  scene.add(g); return g;
}
const target = makeTarget();
// small pop-up targets for the Rapid Fire bonus round
const popFace = new THREE.CircleGeometry(.4, 32), popMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: .8 });
const popBack = new THREE.CylinderGeometry(.42, .42, .06, 32); popBack.rotateX(Math.PI / 2);
const popBackMat = new THREE.MeshStandardMaterial({ color: 0xd8b25a, roughness: 1 });
function makePop() { const g = new THREE.Group(); const b = new THREE.Mesh(popBack, popBackMat); b.position.z = -.03; g.add(b); g.add(new THREE.Mesh(popFace, popMat)); const post = new THREE.Mesh(new THREE.BoxGeometry(.05, 3, .05), popBackMat); post.position.set(0, -1.55, -.05); g.add(post); scene.add(g); return g; }

// bow, held in front of you and following your aim
const bow = new THREE.Group(); scene.add(bow);
// limbs curve forward (−z) from the tips to the grip; the string runs between the tips
const limbCurve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, .58, .03), new THREE.Vector3(0, 0, -.2), new THREE.Vector3(0, -.58, .03));
const limb = new THREE.Mesh(new THREE.TubeGeometry(limbCurve, 32, .016, 8), new THREE.MeshStandardMaterial({ color: 0x3a2412, roughness: .5 })); bow.add(limb);
const grip = new THREE.Mesh(new THREE.CylinderGeometry(.024, .024, .15, 10), new THREE.MeshStandardMaterial({ color: 0x1a1a1a })); grip.position.z = -.085; bow.add(grip);
const stringGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]);
const bowString = new THREE.Line(stringGeo, new THREE.LineBasicMaterial({ color: 0xffffff })); bow.add(bowString);
function makeArrow() {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, .75, 6), new THREE.MeshStandardMaterial({ color: 0x2a2a35 })); shaft.rotation.x = Math.PI / 2; g.add(shaft);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(.012, .05, 8), new THREE.MeshStandardMaterial({ color: 0xc0c4d0, metalness: 1 })); tip.rotation.x = -Math.PI / 2; tip.position.z = -.4; g.add(tip);
  for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(.1, .03), new THREE.MeshBasicMaterial({ color: i ? 0xffffff : 0xe8302a, side: THREE.DoubleSide })); f.rotation.set(0, Math.PI / 2, i * Math.PI * 2 / 3); f.position.z = .33; g.add(f); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
const nocked = makeArrow(); bow.add(nocked);
const rings = new Rings(scene, 5), straw = new Particles(scene, 200, false);
// balloons
const balloonGeo = new THREE.SphereGeometry(.22, 16, 12); balloonGeo.scale(1, 1.2, 1);

const _f = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _q = new THREE.Quaternion();
const DIST = [15, 25, 35];

export const Archery = {
  id: 'archery', scene, camera,
  howto: {
    title: 'Archery', color: '#ffd82a', pose: 'bow',
    phone: 'Archery: point at the TV to aim. Hold A to draw, let go to shoot.',
    lines: [
      'Hold the phone like a remote, screen up, top edge pointing at the TV. Where it points is where you aim.',
      'Press and hold A to draw the bow. Let go to shoot. A fuller draw shoots faster and flatter.',
      'Arrows drop with distance and drift with the wind. Watch the flags and aim a little into it.',
      '3 ends of 5 arrows at 15, 25 and 35 m. Shots of 8+ in a row build a x2, then x3 streak.',
      'Then Rapid Fire: 25 seconds, quick draws, targets popping up everywhere.'
    ]
  },
  enter() {
    for (const a of this.arrows || []) scene.remove(a.obj);
    for (const b of this.balloons || []) scene.remove(b.obj);
    this.aimQ.copy(inp.qAim);
    for (const q of this.pops || []) scene.remove(q.obj);
    Object.assign(this, { end: 0, shot: 0, score: 0, ends: [[], [], []], arrows: [], balloons: [], pops: [], drawing: false, draw: 0, state: 'aim', t: 0, msg: '', msgT: 0,
      streak: 0, bonus: false, bonusT: 0, bonusScore: 0, popIn: 0, chase: null, slow: false, best: 0 });
    target.visible = true; camera.position.copy(EYE); camera.quaternion.copy(CAM_Q);
    this.newEnd();
  },
  begin() { this.aimQ.copy(inp.qAim); },
  newEnd() {
    const d = DIST[this.end];
    target.position.set(0, 1.3, -d); this.tx = 0;
    this.wind = rand(-1, 1) * (1 + this.end * .8);       // m/s² sideways
    for (const b of this.balloons) scene.remove(b.obj);
    this.balloons = [];
    for (let i = 0; i < 3; i++) {
      const obj = new THREE.Mesh(balloonGeo, new THREE.MeshStandardMaterial({ color: pick([0xe8302a, 0x2f7fd8, 0xffd82a, 0x7ef0a4, 0xff7ad8]), roughness: .3 }));
      obj.position.set(rand(-4, 4), rand(2.4, 4.2), -d + rand(-2, 3)); scene.add(obj);
      this.balloons.push({ obj, ph: rand(0, 6), y0: obj.position.y });
    }
  },
  press(k) {
    if (this.state === 'over') { if (k === 'a') this.enter(); else go(games.menu); return; }
    if (k === 'b') { go(games.menu); return; }
    if (k === 'a' && this.state === 'aim') { this.drawing = true; this.draw = 0; noise(.5, { f: 300, f2: 900, q: 2, vol: .12 }); }
  },
  release(k) {
    if (k !== 'a' || !this.drawing) return;
    this.drawing = false;
    if (this.draw < .2 || this.state !== 'aim') { this.draw = 0; return; }
    this.shoot();
  },
  // the sight: recentred so your recentre pose aims at the middle, and extra-steady (steadier still at full draw)
  aimQ: new THREE.Quaternion(),
  updateAim(dt) {
    const fc = (this.drawing ? 1.4 : 2.6) + inp.angSpeed * .012, a = 1 / (1 + 1 / (2 * Math.PI * fc * Math.max(dt, 1 / 240)));
    this.aimQ.slerp(inp.qAim, inp.mode === 'mouse' ? 1 : a);
  },
  aimDir(out) { return out.set(0, 0, -1).applyQuaternion(this.aimQ); },
  mult() { return this.streak >= 4 ? 3 : this.streak >= 2 ? 2 : 1; },
  scored(sc) {            // streak bookkeeping; returns the points after the multiplier
    const m = this.mult(), pts = sc * m;
    if (sc >= 8) { this.streak++; if (this.mult() > m) { this.msg = 'Streak x' + this.mult() + '!'; this.msgT = 1.3; tone(1200, .12, { vol: .2 }); tone(1600, .15, { vol: .2, delay: .1 }); } }
    else { if (this.streak >= 2) { this.msg = 'Streak lost'; this.msgT = 1; } this.streak = 0; }
    return pts;
  },
  shoot() {
    const dir = this.aimDir(new THREE.Vector3());
    const speed = 28 + 42 * this.draw;
    if (!this.bonus) this.chase = { k: 0 };
    const obj = makeArrow(); scene.add(obj);
    const p = EYE.clone().addScaledVector(dir, .6).add(new THREE.Vector3(0, -.08, 0));
    this.arrows.push({ obj, p, v: dir.multiplyScalar(speed), live: true, t: 0 });
    this.shot++; this.draw = 0;
    fx.hit(.4, { dir: [0, .5], stop: 0 }); noise(.25, { f: 900, f2: 3200, q: 2, vol: .22 }); tone(180, .12, { type: 'triangle', vol: .3, f2: 90 }); noise(.08, { f: 2500, vol: .3 }); buzz(25);
    this.state = this.bonus ? 'aim' : 'flying';
  },
  ringScore(local) {
    const r = Math.hypot(local.x, local.y) / TR;
    return r > 1 ? 0 : Math.max(1, 10 - Math.floor(r * 10));
  },
  update(dt, t) {
    this.msgT -= dt;
    straw.update(dt, .02);
    // draw the bow
    if (this.drawing) this.draw = Math.min(1, this.draw + dt / (this.bonus ? .45 : .9));
    camera.fov = lerp(camera.fov, 50 - this.draw * 12, Math.min(1, dt * 6)); camera.updateProjectionMatrix();
    // bow follows the aim, slightly below and left of the eye
    this.updateAim(dt);
    const AQ = this.aimQ;
    _f.set(0, 0, -1).applyQuaternion(AQ); _r.set(1, 0, 0).applyQuaternion(AQ); _u.set(0, 1, 0).applyQuaternion(AQ);
    rings.update(dt);
    bow.position.copy(EYE).addScaledVector(_f, .62).addScaledVector(_r, -.26).addScaledVector(_u, -.2);
    bow.quaternion.copy(AQ); bow.rotateZ(.35); bow.scale.setScalar(.7);   // canted, off to the left like a real bow hold
    const pull = .03 + this.draw * .36;
    stringGeo.attributes.position.setXYZ(0, 0, .58, .03); stringGeo.attributes.position.setXYZ(1, 0, 0, pull);
    stringGeo.attributes.position.setXYZ(2, 0, -.58, .03); stringGeo.attributes.position.needsUpdate = true;
    nocked.visible = this.state === 'aim'; nocked.position.set(.02, 0, pull - .375);
    // flags show the wind
    flags.forEach((f, i) => { f.rotation.y = this.wind >= 0 ? Math.sin(t * 6 + i) * .15 : Math.PI + Math.sin(t * 6 + i) * .15; f.scale.x = .4 + Math.min(1, Math.abs(this.wind) / 2.5) * .6; });
    // moving target on the last end
    if (this.end === 2) { this.tx = Math.sin(t * .8) * 2.2; target.position.x = this.tx; }
    for (const b of this.balloons) { b.ph += dt; b.obj.position.y = b.y0 + Math.sin(b.ph * 1.3) * .25; b.obj.position.x += Math.sin(b.ph * .7) * dt * .3; }
    // arrows in flight
    const adt = this.slow ? dt * .3 : dt;
    this.slow = false;
    for (const a of this.arrows) {
      if (!a.live) continue;
      const steps = 4, h = adt / steps;
      for (let s = 0; s < steps && a.live; s++) {
        const prev = a.p.clone();
        a.v.y -= 9.8 * h; a.v.x += this.wind * h;
        a.p.addScaledVector(a.v, h); a.t += h;
        // target face plane
        const fz = target.position.z + .255;
        if (!this.bonus && prev.z > fz && a.p.z <= fz) {
          const k = (prev.z - fz) / (prev.z - a.p.z), hit = prev.clone().lerp(a.p, k);
          const local = hit.clone().sub(target.position);
          if (Math.abs(local.x) < .75 && Math.abs(local.y) < .75) {
            const sc = this.ringScore(local);
            a.p.copy(hit); a.live = false; a.stuck = true; a.local = local;
            const pts = this.scored(sc);
            this.score += pts; this.ends[this.end].push(sc);
            if (this.chase) { this.chase.hit = hit.clone(); this.chase.k = 0; }
            fx.hit(sc >= 9 ? .9 : .45, { stop: sc >= 9 ? .08 : .04, dir: [0, .3] }); rings.spawn(hit.clone().setZ(hit.z + .03), { color: sc >= 9 ? 0xffd82a : 0xffffff, r: sc >= 9 ? .7 : .35, d: .4 });
            straw.spawn(hit, sc >= 9 ? 26 : 12, ['#e8c870', '#d8b25a', '#fff0b0'], 1.8, .02, -6, .7);
            tone(140, .1, { vol: .5, f2: 70 }); noise(.06, { f: 900, vol: .4 }); tone(70, .16, { vol: .5, f2: 45 }); buzz(sc >= 9 ? 120 : 40);
            const s2 = toScreen(hit, camera);
            pop(s2.x, s2.y - 40, (sc ? (sc === 10 ? '10! Bullseye' : String(sc)) : 'Miss') + (pts > sc ? '  ×' + pts / sc : ''), sc >= 9 ? '#ffd82a' : '#ffffff', sc === 10 ? 56 : 46);
            if (sc === 10) sfx.cheer();
            this.after();
          }
        }
        // pop-up targets (Rapid Fire)
        for (const q of this.pops) {
          if (q.dead || !(prev.z > q.obj.position.z && a.p.z <= q.obj.position.z)) continue;
          const k = (prev.z - q.obj.position.z) / (prev.z - a.p.z), hit = prev.clone().lerp(a.p, k);
          const r = Math.hypot(hit.x - q.obj.position.x, hit.y - q.obj.position.y) / .4;
          if (r <= 1) {
            const sc = r < .2 ? 10 : 5, pts = this.scored(sc + 3) / (sc + 3) * sc;   // any hit keeps the streak going
            q.dead = true; q.fall = 0; a.live = false; a.stuck = true; a.p.copy(hit); a.local = null; a.pop = q; a.popOff = hit.clone().sub(q.obj.position);
            this.score += pts; this.bonusScore += pts;
            tone(sc === 10 ? 1300 : 900, .08, { vol: .35 }); noise(.05, { f: 1500, vol: .4 }); buzz(sc === 10 ? 90 : 35);
            const s5 = toScreen(hit, camera); pop(s5.x, s5.y - 30, '+' + pts, sc === 10 ? '#ffd82a' : '#ffffff', 44);
          }
        }
        // balloons
        for (const b of this.balloons) if (!b.popped && a.p.distanceTo(b.obj.position) < .3) {
          b.popped = true; scene.remove(b.obj); this.score += 5;
          noise(.15, { f: 3000, type: 'highpass', vol: .7 }); buzz(50);
          const s3 = toScreen(b.obj.position, camera); pop(s3.x, s3.y, '+5 pop!', '#ff7ad8', 48);
        }
        if (a.live && (a.p.y < .02 || a.p.z < -80 || a.t > 4)) {
          a.live = false; a.p.y = Math.max(a.p.y, .05);
          if (!this.bonus) { this.ends[this.end].push(0); this.scored(0); const s4 = toScreen(a.p, camera); if (!s4.behind) pop(s4.x, s4.y - 30, 'Miss', '#ffb0b0', 40); }
          if (this.chase) this.chase.k = .6;      // nothing to look at: come back quickly
          this.after();
        }
      }
      a.obj.position.copy(a.p);
      if (a.live) a.obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), a.v.clone().normalize());
      else if (a.stuck && a.pop) a.obj.position.copy(a.pop.obj.position).add(a.popOff);
      else if (a.stuck && a.local) a.obj.position.copy(target.position).add(a.local);
      // slow motion for the last few metres when it's heading for the middle
      if (a.live && this.chase && !this.bonus) {
        const fz = target.position.z + .255, tl = (a.p.z - fz) / Math.max(1, -a.v.z);
        if (tl > 0 && tl < .14) {
          const px = a.p.x + a.v.x * tl - target.position.x, py = a.p.y + a.v.y * tl - 4.9 * tl * tl - target.position.y;
          if (Math.hypot(px, py) < TR * .45) this.slow = true;
        }
      }
    }
    this.updateCam(dt);
    if (this.bonus) this.updateBonus(dt);
    if (this.state === 'next') { this.t -= dt; if (this.t <= 0) this.advance(); }
  },
  // arrow cam: chase the arrow, then look at where it landed, then back to your eyes
  updateCam(dt) {
    const c = this.chase, live = this.arrows.find(a => a.live);
    if (c && live) {
      _f.copy(live.v).normalize();
      const want = _r.copy(live.p).addScaledVector(_f, -1.3).add(_u.set(.12, .22, 0));
      const k = 1 - Math.exp(-dt * (c.k < .15 ? 6 : 14)); c.k += dt;
      camera.position.lerp(want, k);
      const m = new THREE.Matrix4().lookAt(camera.position, live.p.clone().addScaledVector(_f, 4), _u.set(0, 1, 0));
      camera.quaternion.slerp(_q.setFromRotationMatrix(m), k);
    } else if (c && c.hit) {
      const want = _r.copy(c.hit).add(_u.set(.5, .25, 2.2));
      const k = 1 - Math.exp(-dt * 5);
      camera.position.lerp(want, k);
      const m = new THREE.Matrix4().lookAt(camera.position, c.hit, _u.set(0, 1, 0));
      camera.quaternion.slerp(_q.setFromRotationMatrix(m), k);
    } else {
      const k = this.state === 'aim' ? 1 - Math.exp(-dt * 9) : 1 - Math.exp(-dt * 4);
      camera.position.lerp(EYE, k); camera.quaternion.slerp(CAM_Q, k);
    }
  },
  startBonus() {
    this.bonus = true; this.bonusT = 25; this.popIn = .6; this.state = 'aim'; this.chase = null;
    for (const a of this.arrows) scene.remove(a.obj); this.arrows = [];
    for (const b of this.balloons) scene.remove(b.obj); this.balloons = [];
    target.visible = false; this.wind = rand(-.4, .4);
    this.msg = 'Rapid Fire! Quick draws, hit what pops up'; this.msgT = 2.4; sfx.cheer();
  },
  updateBonus(dt) {
    this.bonusT -= dt;
    this.popIn -= dt;
    if (this.popIn <= 0 && this.bonusT > 1) {
      this.popIn = rand(.55, 1.1) * (this.bonusT < 10 ? .7 : 1);
      const obj = makePop(), z = -rand(10, 18);
      obj.position.set(rand(-4.5, 4.5) * (-z / 18), rand(1.1, 2.9), z); obj.scale.setScalar(.01);
      this.pops.push({ obj, life: rand(2.2, 3), age: 0, dead: false });
      tone(500, .05, { vol: .12 });
    }
    for (let i = this.pops.length - 1; i >= 0; i--) {
      const q = this.pops[i]; q.age += dt;
      if (q.dead) { q.fall += dt; q.obj.rotation.x = -Math.min(1.5, q.fall * 6); if (q.fall > .6) { scene.remove(q.obj); this.pops.splice(i, 1); this.arrows = this.arrows.filter(a => { if (a.pop === q) { scene.remove(a.obj); return false; } return true; }); } continue; }
      const up = clamp(q.age * 6, 0, 1) * clamp((q.life - q.age) * 6, 0, 1);
      q.obj.scale.setScalar(Math.max(.01, up));
      if (q.age > q.life) { scene.remove(q.obj); this.pops.splice(i, 1); }
    }
    // tidy up stray arrows
    if (this.arrows.length > 14) { const a = this.arrows.find(x => !x.live && !x.pop); if (a) { scene.remove(a.obj); this.arrows.splice(this.arrows.indexOf(a), 1); } }
    if (this.bonusT <= 0) {
      this.bonus = false; this.drawing = false;
      for (const q of this.pops) scene.remove(q.obj); this.pops = [];
      this.state = 'over'; sfx.cheer(); this.isBest = this.score > store.get('archery'); if (this.isBest) store.set('archery', this.score);
    }
  },
  after() {
    if (this.state !== 'flying') return;
    this.state = 'next'; this.t = this.chase && this.chase.hit ? 1.5 : .9;
  },
  advance() {
    this.chase = null;
    if (this.shot >= 5) {
      this.end++; this.shot = 0;
      if (this.end >= 3) { this.startBonus(); return; }
      for (const a of this.arrows) scene.remove(a.obj); this.arrows = [];
      this.newEnd(); this.msg = 'Next end: ' + DIST[this.end] + ' m' + (this.end === 2 ? ', moving target!' : ''); this.msgT = 2.2;
    }
    this.state = 'aim';
  },
  draw2d() {
    const { W, H } = view;
    // sight: where the phone points, 40 m out
    const pt = EYE.clone().addScaledVector(this.aimDir(new THREE.Vector3()), 40), s = toScreen(pt, camera);
    if (this.state === 'aim' && !this.chase) {
      const r = 18 + (1 - this.draw) * 20;
      ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, 7); ctx.stroke();
      ctx.strokeStyle = this.draw > .95 ? '#7ef0a4' : '#ffffff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, 7); ctx.stroke();
      ctx.fillStyle = '#e8302a'; ctx.beginPath(); ctx.arc(s.x, s.y, 3.5, 0, 7); ctx.fill();
    }
    // HUD
    text('Score ' + this.score, W * .04, H * .07, H * .05, '#fff', 'left', 800, 8);
    if (this.bonus) text('Rapid Fire · ' + Math.ceil(this.bonusT) + ' s', W * .04, H * .13, H * .036, this.bonusT < 6 ? '#ff8c8c' : '#ffd82a', 'left', 800, 6);
    else text('End ' + Math.min(3, this.end + 1) + ' / 3 · ' + DIST[Math.min(2, this.end)] + ' m · arrow ' + Math.min(5, this.shot + 1) + ' / 5', W * .04, H * .13, H * .03, '#fff', 'left', 700, 6);
    if (this.mult() > 1) text('Streak x' + this.mult(), W * .04, H * .19, H * .04, '#7ef0a4', 'left', 800, 6);
    const wtxt = 'Wind ' + (Math.abs(this.wind) < .3 ? 'calm' : (this.wind > 0 ? '→ ' : '← ') + Math.abs(this.wind).toFixed(1));
    text(wtxt, W * .96, H * .07, H * .035, '#fff', 'right', 700, 6);
    // the end's arrows
    const sc = this.bonus ? [] : this.ends[Math.min(2, this.end)] || [];
    sc.forEach((v, i) => { ctx.fillStyle = v >= 9 ? '#ffd82a' : v >= 7 ? '#e8302a' : v >= 5 ? '#2f7fd8' : v >= 3 ? '#1a1a1a' : '#ffffff'; ctx.beginPath(); ctx.arc(W * .96 - (4 - i) * 38, H * .14, 15, 0, 7); ctx.fill(); text(String(v), W * .96 - (4 - i) * 38, H * .142, 16, v >= 3 && v < 5 ? '#fff' : '#10243f', 'center', 800); });
    // draw meter
    if (this.state === 'aim') {
      const bw = W * .2, bx = (W - bw) / 2, by = H * .9;
      ctx.fillStyle = 'rgba(0,0,0,.35)'; rrect(bx, by, bw, 12, 6); ctx.fill();
      ctx.fillStyle = this.draw > .95 ? '#7ef0a4' : '#ffd82a'; rrect(bx, by, bw * this.draw, 12, 6); ctx.fill();
      text(this.drawing ? (this.draw > .95 ? 'Full draw: let go to shoot' : 'Drawing…') : 'Hold A to draw', W / 2, by - 20, H * .03, '#fff', 'center', 700, 6);
    }
    if (this.msgT > 0) text(this.msg, W / 2, H * .3, H * .055, '#ffd82a', 'center', 800, 10);
    if (this.state === 'over') results('Range complete', [this.score + ' points', this.ends.map(e => e.reduce((a, b) => a + b, 0)).join(' · ') + ' by end · Rapid Fire ' + this.bonusScore], this.isBest, '#e8302a');
  }
};
glow(Archery, { strength: 0.12, radius: .35, threshold: 1.25, vignette: 0.32, sat: 1.14 });
