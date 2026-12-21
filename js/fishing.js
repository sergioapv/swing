// Fishing: the phone is the rod. Lift back + flick forward to cast; jerk up when the bobber goes under;
// circle your thumb on the phone's stick to reel. Keep the line tension in the green.
import { THREE, view, ctx, inp, sfx, buzz, go, games, text, rrect, results, pop, toScreen, Particles, canvasTex,
  store, clamp, lerp, rand, pick, D2R, tone, noise } from './core.js?v=15';

const FISH = [
  { name: 'Perch', min: .2, max: .9, col: 0x8a9a3a, pull: .7, stam: 5 },
  { name: 'Trout', min: .6, max: 2.4, col: 0x9aa8b0, pull: 1, stam: 7 },
  { name: 'Bass', min: 1, max: 3.8, col: 0x4f7a3a, pull: 1.25, stam: 9 },
  { name: 'Pike', min: 2, max: 7, col: 0x6a7a4a, pull: 1.6, stam: 12 },
  { name: 'Golden carp', min: 3, max: 9, col: 0xe8a020, pull: 1.4, stam: 14 }
];

// ---------- scene ----------
const scene = new THREE.Scene();
scene.background = canvasTex(4, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#6a9fd8'); g.addColorStop(.55, '#f3c9a0'); g.addColorStop(1, '#f8e2c0'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
scene.fog = new THREE.Fog(0xe9d2b8, 40, 170);
const camera = new THREE.PerspectiveCamera(55, view.W / view.H, .05, 500);
const EYE = new THREE.Vector3(0, 1.75, 1.2);
camera.position.copy(EYE); camera.lookAt(0, 0, -20);
scene.add(new THREE.HemisphereLight(0xfff0dc, 0x355a3a, 1.0));
const sun = new THREE.DirectionalLight(0xffd2a0, 1.4); sun.position.set(-25, 18, -60); scene.add(sun);
// water with gentle waves
const waterGeo = new THREE.PlaneGeometry(220, 220, 70, 70); waterGeo.rotateX(-Math.PI / 2);
const water = new THREE.Mesh(waterGeo, new THREE.MeshStandardMaterial({ color: 0x2c6a8a, roughness: .15, metalness: .4, flatShading: true }));
water.position.z = -80; scene.add(water);
const wPos = waterGeo.attributes.position, wBase = Float32Array.from(wPos.array);
// shore + dock
const shore = new THREE.Mesh(new THREE.PlaneGeometry(80, 12), new THREE.MeshStandardMaterial({ color: 0x5f8a3c, roughness: 1 }));
shore.rotation.x = -Math.PI / 2; shore.position.set(0, .3, 6); scene.add(shore);
const wood = new THREE.MeshStandardMaterial({ color: 0x8a5f36, roughness: .9 });
for (let i = 0; i < 9; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(2.4, .08, .28), wood); p.position.set(0, .35, 1.6 - i * .32); scene.add(p); }
for (const x of [-1.1, 1.1]) for (const z of [1.5, -1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 1.4, 8), wood); p.position.set(x, -.2, z); scene.add(p); }
// far shore: trees + mountains
const leaf = new THREE.MeshStandardMaterial({ color: 0x2f5a34, flatShading: true });
for (let i = 0; i < 60; i++) { const x = rand(-110, 110), z = -rand(120, 150), h = rand(6, 13); const c = new THREE.Mesh(new THREE.ConeGeometry(h * .3, h, 7), leaf); c.position.set(x, h / 2 - .5, z); scene.add(c); }
for (const [x, r, h] of [[-70, 40, 45], [10, 55, 60], [90, 45, 40]]) { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), new THREE.MeshStandardMaterial({ color: 0x7a7aa0, flatShading: true })); m.position.set(x, h / 2 - 2, -190); scene.add(m); }
// reeds near the dock
const reedM = new THREE.MeshStandardMaterial({ color: 0x7a8a3a });
for (let i = 0; i < 40; i++) { const r = new THREE.Mesh(new THREE.CylinderGeometry(.015, .02, rand(.8, 1.6), 4), reedM); const side = i % 2 ? 1 : -1; r.position.set(side * rand(2, 6), .3, rand(-1, 2)); r.rotation.z = rand(-.2, .2); scene.add(r); }

// rod (follows the phone 1:1), line, bobber, fish
const HAND = new THREE.Vector3(.35, 1.15, .55);
const ROD_L = 2.4;
const rod = new THREE.Group(); scene.add(rod);
{
  const g = new THREE.CylinderGeometry(.006, .02, ROD_L, 8); g.rotateX(Math.PI / 2); g.translate(0, 0, -ROD_L / 2);
  rod.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x2a2a35, roughness: .4 })));
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(.028, .03, .35, 10), new THREE.MeshStandardMaterial({ color: 0x6a4a2a })); grip.rotation.x = Math.PI / 2; grip.position.z = .05; rod.add(grip);
  const reel = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .04, 16), new THREE.MeshStandardMaterial({ color: 0xc0c4d0, metalness: 1, roughness: .3 })); reel.rotation.z = Math.PI / 2; reel.position.set(0, -.07, -.05); rod.add(reel);
}
const LINE_N = 24;
const lineGeo = new THREE.BufferGeometry(); lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(LINE_N * 3), 3));
const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8 })); line.frustumCulled = false; scene.add(line);
const bobber = new THREE.Group(); scene.add(bobber);
{ const t = new THREE.Mesh(new THREE.SphereGeometry(.07, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe8302a })); bobber.add(t);
  const b2 = new THREE.Mesh(new THREE.SphereGeometry(.07, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffffff })); bobber.add(b2); }
const shadowFish = new THREE.Mesh(new THREE.CircleGeometry(.35, 16), new THREE.MeshBasicMaterial({ color: 0x0a1a24, transparent: true, opacity: 0, depthWrite: false }));
shadowFish.rotation.x = -Math.PI / 2; shadowFish.scale.set(.5, 1.4, 1); scene.add(shadowFish);
function makeFishMesh(col, size) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(.22, 20, 14), new THREE.MeshStandardMaterial({ color: col, roughness: .35, metalness: .3 })); body.scale.set(.5, .7, 1.6); g.add(body);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(.16, .25, 4), body.material); tail.rotation.x = -Math.PI / 2; tail.position.z = .42; tail.scale.set(.3, 1, 1); g.add(tail);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(.03, 8, 6), new THREE.MeshBasicMaterial({ color: 0x111111 })); eye.position.set(.09, .06, -.24); g.add(eye);
  g.scale.setScalar(size); return g;
}
const splash = new Particles(scene, 300, false);

const _f = new THREE.Vector3(), _tip = new THREE.Vector3();

export const Fishing = {
  id: 'fishing', scene, camera,
  howto: {
    title: 'Fishing', color: '#4fc3e8', pose: 'rod',
    phone: 'Fishing: hold like a rod. Tip up + flick forward to cast. Hold A (or circle the stick) to reel.',
    lines: [
      'Hold the phone like a fishing rod handle: grip the bottom, screen up, top edge forward and a little up.',
      'Cast: tip the rod up a little, then flick it forward. A faster flick casts further.',
      'When the bobber is pulled under (the phone buzzes), flick the rod up (or press A) to hook the fish.',
      'Reel: hold A, or circle your thumb on the stick for faster reeling. When the fish surges, point the rod the other way and ease off, or the line snaps.'
    ]
  },
  enter() {
    if (this.fishMesh) { scene.remove(this.fishMesh); this.fishMesh = null; }
    Object.assign(this, { state: 'ready', t: 0, time: 180, caught: [], kg: 0, tension: 0, msg: '', msgT: 0, backT: 0, lineLen: 0, reel0: inp.reel });
    this.lure = new THREE.Vector3(); this.lv = new THREE.Vector3();
    splash.clear();
  },
  begin() { this.reel0 = inp.reel; },
  press(k) {
    if (this.state === 'over') { if (k === 'a') this.enter(); else go(games.menu); return; }
    if (k === 'a' && this.state === 'bite') this.aHit = true;          // A also sets the hook
    if (k === 'b') go(games.menu);
  },
  tip(out) { return out.copy(HAND).addScaledVector(_f.set(0, 0, -1).applyQuaternion(inp.qs), ROD_L); },
  waterY(x, z, t) { return Math.sin(x * .3 + t * 1.3) * .06 + Math.sin(z * .25 + t * .9) * .05; },
  update(dt, t) {
    this.msgT -= dt;
    // waves
    for (let i = 0; i < wPos.count; i++) { const x = wBase[i * 3], z = wBase[i * 3 + 2] - 80; wPos.setY(i, this.waterY(x, z, t)); }
    wPos.needsUpdate = true; waterGeo.computeVertexNormals();
    rod.position.copy(HAND); rod.quaternion.copy(inp.qs);
    this.tip(_tip);
    const reelDelta = inp.reel - (this.reelLast ?? inp.reel); this.reelLast = inp.reel;
    const pitch = inp.apitch;
    if (this.state !== 'over' && this.state !== 'caught') { this.time -= dt; if (this.time <= 0) return this.finish(); }
    switch (this.state) {
      case 'ready': {
        this.lure.copy(_tip).add(new THREE.Vector3(0, -.5, 0));
        // cast: lift the rod a bit, then flick it forward/down (rod tip drops 25°+ quickly)
        const CH = this.castH || (this.castH = []), now = performance.now();
        CH.push([now, pitch]); while (CH.length > 2 && now - CH[0][0] > 550) CH.shift();
        let hi = -Infinity; for (const h of CH) hi = Math.max(hi, h[1]);
        if (hi - pitch > 25 && hi > 15 && inp.speed > 250) {
          CH.length = 0;
          const f = _f.set(0, 0, -1).applyQuaternion(inp.qs);
          const power = clamp((inp.speed - 250) / 650, .2, 1);
          this.lv.set(f.x * 6, 4 + power * 3, -(7 + power * 13));
          this.lure.copy(_tip); this.state = 'cast'; this.backT = 0;
          noise(.35, { f: 1200, f2: 3500, q: 2, vol: .25 }); buzz(20);
        }
        break;
      }
      case 'cast': {
        this.lv.y -= 9.8 * dt; this.lure.addScaledVector(this.lv, dt);
        if (this.lure.y <= 0) {
          this.lure.y = 0; this.state = 'wait'; this.t = rand(2.5, 7);
          this.dist = Math.hypot(this.lure.x - HAND.x, this.lure.z - HAND.z);
          splash.spawn(this.lure, 14, ['#cfe8f5', '#ffffff'], 1.6, .05, -9, .6); noise(.3, { f: 900, q: .7, vol: .3 });
          this.fish = this.pickFish(); this.nibbles = Math.floor(rand(1, 4));
        }
        break;
      }
      case 'wait': {
        this.t -= dt;
        const k = clamp(1 - this.t / 3, 0, 1);       // fish shadow circles in
        shadowFish.material.opacity = .45 * k;
        shadowFish.position.set(this.lure.x + Math.cos(t * 1.4) * (3 - k * 2.6), .02, this.lure.z + Math.sin(t * 1.4) * (3 - k * 2.6));
        shadowFish.rotation.z = t * 1.4;
        this.bob = Math.sin(t * 2) * .02;
        if (this.jerked(pitch, dt, 22, 260)) { this.msg = 'Too early: you scared it off'; this.msgT = 1.8; shadowFish.material.opacity = 0; this.reset(); break; }
        if (this.t <= 0) {
          if (this.nibbles > 0) { this.nibbles--; this.t = rand(.6, 1.4); this.bob = -.05; buzz(15); tone(300, .05, { vol: .1 }); }
          else { this.state = 'bite'; this.t = 1.4; buzz(180); noise(.25, { f: 600, q: .8, vol: .35 }); splash.spawn(this.lure, 10, ['#cfe8f5'], 1.2, .04, -9, .5); }
        }
        break;
      }
      case 'bite': {
        this.t -= dt; this.bob = -.12;
        if (this.jerked(pitch, dt) || this.aHit) {
          this.aHit = false;
          this.state = 'fight'; this.stam = this.fish.sp.stam; this.lineLen = this.dist; this.surge = 0; this.surgeDir = 1; this.snapT = 0;
          this.msg = 'Hooked! Reel it in'; this.msgT = 1.6; buzz(120); sfx.cheer();
          shadowFish.material.opacity = .5;
        } else if (this.t <= 0) { this.msg = 'It got away. Flick up (or press A) when it goes under'; this.msgT = 2; shadowFish.material.opacity = 0; this.reset(); }
        break;
      }
      case 'fight': {
        const F = this.fish;
        // the fish surges left or right now and then
        this.surge -= dt;
        if (this.surge <= -rand(1.5, 3)) { this.surge = rand(1, 2.2) * F.sp.pull; this.surgeDir = Math.random() < .5 ? -1 : 1; buzz(60); }
        const surging = this.surge > 0;
        // reel: circle the thumbstick, or just hold A (a steady medium reel)
        const reeling = Math.max(Math.max(0, reelDelta) / Math.max(dt, .001), inp.a ? 9 : 0);
        // pointing the rod against the fish's run eases tension
        const against = clamp(-this.surgeDir * inp.sayaw / 30, -1, 1);
        const pull = (surging ? 1 : .35) * F.sp.pull * (.6 + F.kg / 8);
        const target = clamp(pull * (surging ? .75 : .45) + Math.min(.45, reeling * .035) - against * (surging ? .25 : .05), 0, 1.3);
        this.tension = lerp(this.tension, target, Math.min(1, dt * 4));
        // reeling shortens the line; surges pull line out
        this.lineLen += (surging ? F.sp.pull * 1.6 * (1 - Math.max(0, against) * .6) : 0) * dt - reeling * .32 * (this.stam > 0 ? .75 : 1.4) * dt;   // a tired fish comes in faster
        this.lineLen = Math.max(1.2, this.lineLen);
        if (this.tension > .45 && this.tension < .95) this.stam -= dt * 1.2;      // the green zone tires the fish
        if (this.tension > 1) { this.snapT += dt; if (this.snapT > .7) { this.msg = 'Snap! The line broke'; this.msgT = 2.2; noise(.2, { f: 4000, type: 'highpass', vol: .6 }); buzz(300); shadowFish.material.opacity = 0; this.reset(); break; } }
        else this.snapT = Math.max(0, this.snapT - dt);
        // fish position follows the line length and its run
        const ang = Math.atan2(this.lure.x - HAND.x, -(this.lure.z - HAND.z)) + (surging ? this.surgeDir * dt * .25 : -Math.sign(this.lure.x) * dt * .05);
        this.lure.set(HAND.x + Math.sin(ang) * this.lineLen, 0, HAND.z - Math.cos(ang) * this.lineLen);
        shadowFish.position.set(this.lure.x, .02, this.lure.z); shadowFish.rotation.z = -ang + (surging ? this.surgeDir : 0);
        if (Math.random() < dt * 3) splash.spawn(this.lure, 3, ['#cfe8f5'], 1, .03, -9, .4);
        if (this.lineLen <= 2.2) this.land();
        break;
      }
      case 'caught': {
        this.t -= dt;
        if (this.fishMesh) { this.fishMesh.position.lerp(_tip.clone().add(new THREE.Vector3(0, -.5, 0)), Math.min(1, dt * 5)); this.fishMesh.rotation.z = Math.sin(t * 14) * .4; }
        if (this.t <= 0) { scene.remove(this.fishMesh); this.fishMesh = null; this.reset(); }
        break;
      }
    }
    // bobber + line
    const by = this.state === 'ready' || this.state === 'cast' ? this.lure.y : this.waterY(this.lure.x, this.lure.z, t) + (this.bob || 0);
    bobber.position.set(this.lure.x, by, this.lure.z); bobber.visible = this.state !== 'caught';
    const pos = lineGeo.attributes.position, tight = this.state === 'fight' ? clamp(this.tension, 0, 1) : this.state === 'cast' ? .8 : .3;
    for (let i = 0; i < LINE_N; i++) {
      const u = i / (LINE_N - 1);
      const p = _tip.clone().lerp(bobber.position, u);
      p.y -= Math.sin(u * Math.PI) * (1 - tight) * Math.min(2.5, _tip.distanceTo(bobber.position) * .12);
      pos.setXYZ(i, p.x, p.y, p.z);
    }
    pos.needsUpdate = true;
    splash.update(dt, -.1);
  },
  // a sharp upward jerk: the rod tip rose quickly within the last 0.4 s
  jerked(pitch, dt, rise = 12, spd = 150) {
    const now = performance.now(), H = this.ph || (this.ph = []);
    H.push([now, pitch, inp.speed]); while (H.length > 2 && now - H[0][0] > 400) H.shift();
    let lo = Infinity, sp = 0; for (const h of H) { lo = Math.min(lo, h[1]); sp = Math.max(sp, h[2]); }
    if (pitch - lo > rise && sp > spd) { H.length = 0; return true; }
    return false;
  },
  pickFish() {
    const far = clamp((this.dist || 10) / 25, 0, 1);
    const pool = far > .6 ? FISH : far > .3 ? FISH.slice(0, 4) : FISH.slice(0, 3);
    const sp = pick(pool), kg = +(sp.min + Math.pow(Math.random(), 1.6) * (sp.max - sp.min)).toFixed(1);
    return { sp, kg };
  },
  land() {
    const F = this.fish;
    this.caught.push(F); this.kg = +(this.kg + F.kg).toFixed(1);
    this.state = 'caught'; this.t = 2.4; this.tension = 0; shadowFish.material.opacity = 0;
    this.fishMesh = makeFishMesh(F.sp.col, .7 + F.kg * .12); this.fishMesh.position.copy(this.lure); scene.add(this.fishMesh);
    splash.spawn(this.lure, 30, ['#cfe8f5', '#ffffff'], 2.5, .05, -9, .8);
    sfx.cheer(); buzz(150);
    pop(view.W / 2, view.H * .35, F.sp.name + ' · ' + F.kg + ' kg!', '#ffd84a', 60);
  },
  reset() { this.state = 'ready'; this.tension = 0; this.bob = 0; },
  finish() {
    this.state = 'over'; sfx.cheer();
    this.isBest = this.kg > store.get('fishing'); if (this.isBest) store.set('fishing', this.kg);
  },
  draw2d() {
    const { W, H } = view;
    text(Math.ceil(Math.max(0, this.time)) + ' s', W * .96, H * .07, H * .045, '#fff', 'right', 800, 8);
    text(this.kg + ' kg · ' + this.caught.length + ' fish', W * .04, H * .07, H * .045, '#fff', 'left', 800, 8);
    const hint = {
      ready: 'Tip the rod up, then flick it forward to cast', cast: '', wait: 'Wait for a bite… don\u2019t move yet',
      bite: 'BITE! Flick the rod up (or press A)!', fight: this.surge > 0 ? 'It\u2019s running! Point the rod the other way, ease off' : 'Hold A to reel (circling the stick is faster)', caught: ''
    }[this.state];
    if (hint) text(hint, W / 2, H * .9, H * .044, this.state === 'bite' ? '#ff6b6b' : '#fff', 'center', 800, 8);
    if (this.state === 'fight') {
      const bw = W * .32, bx = (W - bw) / 2, by = H * .8;
      ctx.fillStyle = 'rgba(0,0,0,.4)'; rrect(bx - 6, by - 6, bw + 12, 30, 10); ctx.fill();
      ctx.fillStyle = '#4fc3e8'; ctx.fillRect(bx, by, bw * .45, 18);
      ctx.fillStyle = '#7ef0a4'; ctx.fillRect(bx + bw * .45, by, bw * .5, 18);
      ctx.fillStyle = '#ff5a5a'; ctx.fillRect(bx + bw * .95, by, bw * .05, 18);
      ctx.fillStyle = '#fff'; ctx.fillRect(bx + bw * clamp(this.tension / 1.05, 0, 1) - 3, by - 4, 6, 26);
      text('Tension', bx - 14, by + 9, H * .026, '#fff', 'right', 700, 5);
      text(Math.round(this.lineLen) + ' m', bx + bw + 16, by + 9, H * .026, '#fff', 'left', 700, 5);
    }
    if (this.msgT > 0) text(this.msg, W / 2, H * .25, H * .05, '#ffd84a', 'center', 800, 9);
    if (this.state === 'over') {
      const best = this.caught.reduce((a, f) => !a || f.kg > a.kg ? f : a, null);
      results('Time\u2019s up', [this.kg + ' kg total', this.caught.length + ' fish' + (best ? ' · biggest ' + best.sp.name + ' ' + best.kg + ' kg' : '')], this.isBest, '#2f7fb8');
    }
  }
};
