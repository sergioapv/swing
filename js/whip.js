// Whip: 3D desert shooting gallery. Aim with the circle, flick to crack. 60 seconds.
import { THREE, view, ctx, inp, sfx, buzz, go, games, text, hudBox, results, toScreen, pop, Particles, canvasTex, store, clamp, lerp, rand, pick, tone, noise, fx } from './core.js?v=23';
import { glow, reflections, sky, motes, Rings } from './look.js?v=23';

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xf09a68, 35, 210);
sky(scene, { top: 0x23306e, mid: 0xd0607a, low: 0xffb264, sun: 0xffc070, sunDir: [-.18, .1, -.98], clouds: .5, cloudCol: 0xffa58c, sunSize: 7 });
reflections(scene, { top: 0x4a4a8c, mid: 0xffa070, ground: 0xb8683a, lamp: 0xffd0a0, lampPower: 3, intensity: .5 });
const camera = new THREE.PerspectiveCamera(55, view.W / view.H, .05, 500);
camera.position.set(0, 1.6, 1.2);
camera.lookAt(0, 1.35, -8);
scene.add(new THREE.HemisphereLight(0xffd6b0, 0x7a4022, .7));
const sunL = new THREE.DirectionalLight(0xffb070, 1.8); sunL.position.set(-25, 14, -30); scene.add(sunL);
const fill = new THREE.DirectionalLight(0x8fa8ff, .5); fill.position.set(10, 8, 10); scene.add(fill);

// ground
const sandTex = canvasTex(256, 256, (c, w, h) => {
  c.fillStyle = '#d6955c'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 2500; i++) { c.fillStyle = Math.random() < .5 ? 'rgba(160,95,50,.25)' : 'rgba(255,220,170,.25)'; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
}, [40, 40]);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ map: sandTex, roughness: 1 }));
ground.rotation.x = -Math.PI / 2; ground.position.z = -100; scene.add(ground);
// sun + mesas
const mesaMat = new THREE.MeshStandardMaterial({ color: 0xa8483a, roughness: 1, flatShading: true });
for (const [x, z, r, h] of [[30, -110, 16, 22], [55, -140, 12, 30], [-60, -150, 20, 18], [-20, -170, 10, 26], [90, -120, 9, 14], [-95, -110, 14, 20]]) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r * .8, r * 1.15, h, 7), mesaMat); m.position.set(x, h / 2, z); scene.add(m);
}
// cacti
const cactusMat = new THREE.MeshStandardMaterial({ color: 0x3f7f3a, roughness: .8 });
function cactus(x, z, s) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CapsuleGeometry(.25, 2, 4, 10), cactusMat); trunk.position.y = 1.25; g.add(trunk);
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(.15, .6, 4, 8), cactusMat); arm.position.set(side * .45, 1.4 + side * .2, 0); g.add(arm);
    const link = new THREE.Mesh(new THREE.CapsuleGeometry(.14, .3, 4, 8), cactusMat); link.rotation.z = Math.PI / 2; link.position.set(side * .3, 1.1 + side * .2, 0); g.add(link);
  }
  g.position.set(x, 0, z); g.scale.setScalar(s); scene.add(g);
}
cactus(-7, -14, 1.2); cactus(8, -18, 1.4); cactus(-14, -26, 1.6); cactus(16, -30, 1.3); cactus(4, -40, 1.8);
// fence
const wood = new THREE.MeshStandardMaterial({ color: 0x7a4a22, roughness: .9 });
const FENCE_Z = -7, RAIL_Y = 1.05;
for (let x = -5; x <= 5.01; x += 1.25) { const p = new THREE.Mesh(new THREE.BoxGeometry(.16, 1.3, .16), wood); p.position.set(x, .65, FENCE_Z); scene.add(p); }
for (const [y, h] of [[RAIL_Y - .05, .1], [.55, .09]]) { const r = new THREE.Mesh(new THREE.BoxGeometry(10.4, h, .12), wood); r.position.set(0, y, FENCE_Z); scene.add(r); }
// wire for cans
const WIRE_Y = 2.6, WIRE_Z = -10;
{
  const wm = new THREE.MeshStandardMaterial({ color: 0x2a1a10 });
  const w = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, 20, 6), wm); w.rotation.z = Math.PI / 2; w.position.set(0, WIRE_Y, WIRE_Z); scene.add(w);
  for (const x of [-9, 9]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.2, WIRE_Y + .2, .2), wood); p.position.set(x, (WIRE_Y + .2) / 2, WIRE_Z); scene.add(p); }
}

// ---------- targets ----------
const bottleGeo = new THREE.LatheGeometry([[0, 0], [.07, 0], [.075, .02], [.075, .17], [.06, .21], [.028, .25], [.026, .33], [.032, .34], [0, .34]].map(p => new THREE.Vector2(p[0], p[1])), 20);
const bottleMats = [0x2f9a46, 0x8a4a12, 0x2f7fb8].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .12, metalness: .1, transparent: true, opacity: .82, emissive: c, emissiveIntensity: .15 }));
const canTex = canvasTex(128, 64, (c, w, h) => { c.fillStyle = '#c9ced6'; c.fillRect(0, 0, w, h); c.fillStyle = '#e8503a'; c.fillRect(0, 14, w, 36); c.fillStyle = '#fff'; c.fillRect(20, 28, w - 40, 8); });
const canGeo = new THREE.CylinderGeometry(.075, .075, .2, 18);
const canMat = new THREE.MeshStandardMaterial({ map: canTex, metalness: .6, roughness: .35 });
const plateGeo = new THREE.CylinderGeometry(.16, .12, .04, 20);
const plateMat = new THREE.MeshStandardMaterial({ color: 0xf28a1d, roughness: .6 });
const stringMat = new THREE.LineBasicMaterial({ color: 0x2a1a10 });

const shards = new Particles(scene, 600, false);
const sparks = new Particles(scene, 200, true), rings = new Rings(scene, 6);
motes(scene, 140, [-8, 8, .1, 3.5, -14, 0], { size: .03, opacity: .5, color: 0xffd8a0 });
// tumbleweed: a rolling ball of twigs, worth 50
const weedMat = new THREE.MeshStandardMaterial({ color: 0xb98a4a, roughness: 1 });
function makeWeed() { const g = new THREE.Group(); for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(new THREE.TorusGeometry(rand(.22, .36), .009, 4, 14, rand(3, 5.5)), weedMat); m.rotation.set(rand(0, 6), rand(0, 6), rand(0, 6)); g.add(m); } scene.add(g); return g; }

// ---------- whip ----------
const N = 30, SEG = .28;
const HAND = new THREE.Vector3(.38, 1.02, .35);
const handle = new THREE.Mesh(new THREE.CylinderGeometry(.03, .035, .34, 10), new THREE.MeshStandardMaterial({ color: 0x2a170a, roughness: .7 }));
handle.geometry.translate(0, .17, 0); scene.add(handle);
const ropeMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 7), new THREE.MeshStandardMaterial({ color: 0x6a3c1a, roughness: .8 }), N - 1);
ropeMesh.frustumCulled = false; scene.add(ropeMesh);
const rope = Array.from({ length: N }, (_, i) => { const p = new THREE.Vector3(HAND.x, .02, HAND.z - i * SEG); return { p, o: p.clone() }; });
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _mid = new THREE.Vector3(), _dir = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();

function aimPoint(out, x = Whip.ax, y = Whip.ay) {
  ndc.set(x / view.W * 2 - 1, -(y / view.H * 2 - 1));
  ray.setFromCamera(ndc, camera);
  const d = ray.ray.direction, o = ray.ray.origin;
  let t = d.z < -1e-3 ? (FENCE_Z - .2 - o.z) / d.z : 8;
  if (o.y + d.y * t < .05 && d.y < 0) t = (.05 - o.y) / d.y;
  return out.copy(o).addScaledVector(d, clamp(t, 2, 14));
}

export const Whip = {
  id: 'whip', scene, camera, swingOn: 520, ax: 0, ay: 0, aimHist: [],
  // calmer aim than the menu pointer: 40° to the edge of the screen, extra smoothing, and the crack lands where you
  // were aiming just before the flick (the flick itself throws the phone around)
  updateAim(dt) {
    const k = (view.W / 2) / 40;
    const tx = inp.mode === 'mouse' ? inp.x : view.W / 2 + inp.sayaw * k;
    const ty = inp.mode === 'mouse' ? inp.y : view.H / 2 - (inp.sapitch - inp.pitch0) * k;
    const still = clamp(1 - inp.angSpeed / 300, 0, 1);
    const a = 1 - Math.exp(-dt * lerp(24, 12, still));
    this.ax = clamp(lerp(this.ax || view.W / 2, tx, a), 10, view.W - 10);
    this.ay = clamp(lerp(this.ay || view.H / 2, ty, a), 10, view.H - 10);
    const now = performance.now();
    this.aimHist.push([now, this.ax, this.ay]);
    while (this.aimHist.length > 2 && now - this.aimHist[0][0] > 400) this.aimHist.shift();
  },
  aimBefore(ms) { const now = performance.now(); for (let i = this.aimHist.length - 1; i >= 0; i--) if (now - this.aimHist[i][0] >= ms) return this.aimHist[i]; return this.aimHist[0] || [0, this.ax, this.ay]; },
  howto: {
    title: 'Whip', color: '#e0901f', pose: 'remote',
    phone: 'Whip: hold like a whip handle, top edge at the TV. Aim the circle, flick to crack.',
    lines: [
      'Hold the phone like a whip handle: grip the bottom, screen up, top edge pointing at the TV.',
      'The circle shows where you’re aiming. Point it at a bottle, can or flying plate.',
      'Flick your wrist sharply to crack the whip at the circle.',
      '60 seconds. Bottles 10, cans 20, plates 30, tumbleweeds 50. Hit 4 in a row for x2, 8 for x3.'
    ]
  },
  enter() {
    for (const s of this.slots || []) if (s.mesh) scene.remove(s.mesh);
    for (const c of this.cans || []) scene.remove(c.mesh);
    for (const p of this.plates || []) scene.remove(p.mesh);
    for (const w of this.weeds || []) scene.remove(w.mesh);
    Object.assign(this, { score: 0, time: 60, state: 'count', t: 3.4, cracks: 0, hits: 0, crack: null, cool: 0, cans: [], plates: [], weeds: [], weedIn: 8, streak: 0, best: 0, canIn: 1.5, plateIn: 4, flash: null });
    this.slots = [];
    for (let i = 0; i < 7; i++) this.slots.push({ x: -3.6 + i * 1.2, mesh: null, wait: rand(0, .5) });
    shards.clear(); sparks.clear();
  },
  press(k) {
    if (this.state === 'over') { if (k === 'a') this.enter(); else go(games.menu); }
    else if (k === 'b') go(games.menu);
  },
  swingStart() {
    if (this.state === 'over' || this.cool > 0) return;
    const [, sx, sy] = this.aimBefore(130);
    this.crack = { t: 0, sx, sy, at: aimPoint(new THREE.Vector3(), sx, sy), hit: false };
    this.cool = .38; sfx.swoosh();
  },
  mult() { return this.streak >= 8 ? 3 : this.streak >= 4 ? 2 : 1; },
  targets() {
    const list = [];
    for (const s of this.slots) if (s.mesh) list.push({ kind: 'bottle', ref: s, pos: s.mesh.position.clone().setY(RAIL_Y + .3) });
    for (const c of this.cans) if (!c.dead) list.push({ kind: 'can', ref: c, pos: c.mesh.position.clone() });
    for (const p of this.plates) if (!p.dead) list.push({ kind: 'plate', ref: p, pos: p.mesh.position.clone() });
    for (const w of this.weeds) if (!w.dead) list.push({ kind: 'weed', ref: w, pos: w.mesh.position.clone() });
    return list;
  },
  resolve(c) {
    sfx.crack(); buzz(30); this.cracks++;
    this.flash = { x: c.sx, y: c.sy, t: .18 };
    sparks.spawn(c.at, 10, ['#fff6d0', '#ffd08a'], 2.5, .03, 0, .3);
    if (this.state !== 'play') return;
    rings.spawn(c.at, { color: 0xfff0c0, r: .9, d: .22, quat: camera.quaternion });
    const mult = this.mult(), R = view.H * .075; let got = 0; const say = (n, s, col, sz) => { this.score += n * mult; pop(s.x, s.y - 50, '+' + n * mult, col, sz); };
    for (const tg of this.targets()) {
      const s = toScreen(tg.pos, camera);
      const r = R + (tg.kind === 'plate' ? 10 : 0);
      if (s.behind || Math.hypot(s.x - c.sx, s.y - c.sy) > r) continue;
      got++;
      if (tg.kind === 'bottle') {
        say(10, s);
        shards.spawn(tg.pos, 28, ['#7fd18b', '#b9f0c2', '#3f8f4a', '#ffffff'], 3.5, .04, -9.8, 1.4); sfx.glass();
        scene.remove(tg.ref.mesh); tg.ref.mesh = null; tg.ref.wait = rand(.8, 1.8);
      } else if (tg.kind === 'can') {
        say(20, s, '#ffd84a');
        tg.ref.dead = true; tg.ref.v = new THREE.Vector3(rand(-2, 2), 4.5, -rand(1, 3)); tg.ref.w = rand(-14, 14); sfx.tin();
        scene.remove(tg.ref.line);
      } else if (tg.kind === 'weed') {
        say(50, s, '#ffe27a', 58); tg.ref.dead = true; scene.remove(tg.ref.mesh); shards.spawn(tg.pos, 40, ['#b98a4a', '#8a6230', '#e0b878'], 4, .035, -5, 1.2); noise(.3, { f: 1800, q: .6, vol: .5 });
      } else {
        say(30, s, '#ff9d8a', 52);
        tg.ref.dead = true; scene.remove(tg.ref.mesh);
        shards.spawn(tg.pos, 30, ['#f28a1d', '#ffb347', '#8b4a1a'], 4, .05, -9.8, 1.4); sfx.glass();
      }
    }
    if (got) { const before = this.mult(); this.hits++; this.streak++; this.best = Math.max(this.best, this.streak); if (this.mult() > before) { pop(view.W / 2, view.H * .3, 'x' + this.mult() + ' streak!', '#7ef0a4', 64); tone(1200, .12, { vol: .2 }); tone(1600, .15, { vol: .2, delay: .1 }); }
      fx.hit(.6 + got * .2, { dir: [clamp((c.sx - view.W / 2) / view.W * 2, -1, 1), .4], stop: .055 }); buzz(60); if (got > 1) pop(c.sx, c.sy + 60, 'Double!', '#7ef0a4', 50); }
    else { this.streak = 0; fx.hit(.2, { stop: 0 }); }
  },
  update(dt) {
    this.updateAim(dt);
    this.cool -= dt;
    if (this.state === 'count') { const bf = Math.ceil(this.t); this.t -= dt; if (Math.ceil(this.t) !== bf) sfx.beep(this.t <= 0); if (this.t <= 0) this.state = 'play'; }
    else if (this.state === 'play') {
      this.time -= dt;
      if (this.time <= 0) { this.time = 0; this.state = 'over'; sfx.cheer(); this.isBest = this.score > store.get('whip'); if (this.isBest) store.set('whip', this.score); }
      for (const s of this.slots) if (!s.mesh) {
        s.wait -= dt;
        if (s.wait <= 0) { s.mesh = new THREE.Mesh(bottleGeo, pick(bottleMats)); s.mesh.position.set(s.x, RAIL_Y, FENCE_Z); s.mesh.scale.setScalar(1.8); scene.add(s.mesh); }
      }
      this.canIn -= dt;
      if (this.canIn <= 0) {
        const dir = Math.random() < .5 ? 1 : -1;
        const mesh = new THREE.Mesh(canGeo, canMat); mesh.position.set(-dir * 9.5, WIRE_Y - .45, WIRE_Z); mesh.scale.setScalar(2);
        const lg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, .1, 0), new THREE.Vector3(0, .45 / 2, 0)]);
        const line = new THREE.Line(lg, stringMat); mesh.add(line);
        scene.add(mesh);
        this.cans.push({ mesh, line, vx: dir * rand(1.4, 2.4), dead: false });
        this.canIn = rand(1.6, 3);
      }
      this.plateIn -= dt;
      if (this.plateIn <= 0) {
        const dir = Math.random() < .5 ? 1 : -1, z = rand(-12, -9);
        const mesh = new THREE.Mesh(plateGeo, plateMat); mesh.position.set(-dir * 12, 1, z); mesh.scale.setScalar(1.5); scene.add(mesh);
        this.plates.push({ mesh, v: new THREE.Vector3(dir * rand(6, 8), rand(7.5, 9), 0), dead: false });
        this.plateIn = rand(2.5, 4.5);
      }
    }
    for (let i = this.cans.length - 1; i >= 0; i--) {
      const c = this.cans[i];
      if (c.dead) { c.v.y -= 9.8 * dt; c.mesh.position.addScaledVector(c.v, dt); c.mesh.rotation.z += c.w * dt; c.mesh.rotation.x += c.w * .5 * dt; }
      else c.mesh.position.x += c.vx * dt;
      if (Math.abs(c.mesh.position.x) > 10 || c.mesh.position.y < -1) { scene.remove(c.mesh); this.cans.splice(i, 1); }
    }
    for (let i = this.plates.length - 1; i >= 0; i--) {
      const p = this.plates[i];
      p.v.y -= 9.8 * dt; p.mesh.position.addScaledVector(p.v, dt); p.mesh.rotation.y += 12 * dt; p.mesh.rotation.z = .25;
      if (p.dead || p.mesh.position.y < -.5) { scene.remove(p.mesh); this.plates.splice(i, 1); }
    }
    if (this.state === 'play' && (this.weedIn -= dt) <= 0) { this.weedIn = rand(7, 12); const dir = Math.random() < .5 ? 1 : -1, mesh = makeWeed(); mesh.position.set(-dir * 9, .35, rand(-6, -4.5)); this.weeds.push({ mesh, vx: dir * rand(2.6, 3.8), t: 0 }); }
    for (let i = this.weeds.length - 1; i >= 0; i--) { const w = this.weeds[i]; w.t += dt; w.mesh.position.x += w.vx * dt; w.mesh.position.y = .35 + Math.abs(Math.sin(w.t * 3.2)) * .35; w.mesh.rotation.z -= w.vx * dt * 2.6; if (w.dead || Math.abs(w.mesh.position.x) > 9.5) { scene.remove(w.mesh); this.weeds.splice(i, 1); } }
    rings.update(dt); shards.update(dt, .02); sparks.update(dt);
    if (this.flash) { this.flash.t -= dt; if (this.flash.t <= 0) this.flash = null; }
    this.ropeStep(dt);
  },
  idle(dt) { this.updateAim(dt); this.ropeStep(dt); },
  ropeStep(dt) {
    const aim = aimPoint(new THREE.Vector3());
    _dir.subVectors(aim, HAND).normalize();
    // handle points along the aim, tilted up a little
    // the handle is the phone: same orientation (its top edge is the whip's direction)
    const hd = new THREE.Vector3(0, 0, -1).applyQuaternion(inp.q);
    handle.position.copy(HAND); handle.quaternion.setFromUnitVectors(UP, hd);
    const tipH = HAND.clone().addScaledVector(hd, .34);
    rope[0].p.copy(tipH); rope[0].o.copy(tipH);
    const g = 9.8 * dt * dt;
    for (let i = 1; i < N; i++) {
      const r = rope[i], v = r.p.clone().sub(r.o).multiplyScalar(.98);
      r.o.copy(r.p); r.p.add(v); r.p.y -= g;
    }
    const c = this.crack;
    let seg = SEG;
    if (c) {
      c.t += dt;
      const T = .14, k = clamp(c.t / T, 0, 1);
      const span = c.at.clone().sub(tipH), dist = span.length();
      seg = Math.max(SEG, dist / (N - 1) * 1.03);
      const side = new THREE.Vector3().crossVectors(span, UP).normalize();
      for (let i = 1; i < N; i++) {
        const u = i / (N - 1), reach = clamp(k * 1.25 - (1 - u) * .25, 0, 1);
        const wave = Math.sin((u - k) * 7) * (1 - k) * .9 * u;
        const tgt = tipH.clone().addScaledVector(span, u * reach).addScaledVector(UP, wave * .7).addScaledVector(side, wave * .4);
        if (reach < .05) tgt.y = Math.max(tgt.y, rope[i].p.y);
        rope[i].p.lerp(tgt, .55);
      }
      if (!c.hit && c.t >= T) { c.hit = true; this.resolve(c); }
      if (c.t > T + .06) this.crack = null;
    }
    for (let it = 0; it < 12; it++) {
      for (let i = 0; i < N - 1; i++) {
        const a = rope[i].p, b = rope[i + 1].p;
        _dir.subVectors(b, a); const d = _dir.length() || 1e-6, diff = (d - seg) / d;
        if (i === 0) b.addScaledVector(_dir, -diff);
        else { a.addScaledVector(_dir, diff * .5); b.addScaledVector(_dir, -diff * .5); }
      }
      for (let i = 1; i < N; i++) if (rope[i].p.y < .02) rope[i].p.y = .02;
    }
    for (let i = 0; i < N - 1; i++) {
      const a = rope[i].p, b = rope[i + 1].p;
      _mid.addVectors(a, b).multiplyScalar(.5); _dir.subVectors(b, a);
      const len = _dir.length(); _q.setFromUnitVectors(UP, _dir.normalize());
      const r = lerp(.022, .005, i / (N - 2));
      _s.set(r, len * 1.04, r); _m.compose(_mid, _q, _s); ropeMesh.setMatrixAt(i, _m);
    }
    ropeMesh.instanceMatrix.needsUpdate = true;
  },
  draw2d() {
    const { W, H } = view;
    if (this.flash) {
      const f = this.flash, k = f.t / .18;
      ctx.strokeStyle = `rgba(255,255,255,${k})`; ctx.lineWidth = 4;
      for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + .3, r1 = H * .02, r2 = H * (.05 + (1 - k) * .06); ctx.beginPath(); ctx.moveTo(f.x + Math.cos(a) * r1, f.y + Math.sin(a) * r1); ctx.lineTo(f.x + Math.cos(a) * r2, f.y + Math.sin(a) * r2); ctx.stroke(); }
    }
    const R = H * .075;
    ctx.strokeStyle = 'rgba(16,36,63,.7)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(this.ax, this.ay, R, 0, 7); ctx.stroke();
    ctx.strokeStyle = this.cool > 0 ? 'rgba(255,255,255,.4)' : '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(this.ax, this.ay, R, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(this.ax - R * .4, this.ay); ctx.lineTo(this.ax + R * .4, this.ay); ctx.moveTo(this.ax, this.ay - R * .4); ctx.lineTo(this.ax, this.ay + R * .4); ctx.stroke();
    hudBox(W * .04, H * .06, 'Score', String(this.score));
    hudBox(W * .96, H * .06, 'Time', String(Math.ceil(this.time)), 'right');
    if (this.streak > 1) text(this.streak + ' in a row' + (this.mult() > 1 ? ' · x' + this.mult() : ''), W / 2, H * .08, H * .04, '#7ef0a4', 'center', 800, 8);
    if (this.state === 'count') {
      const t = this.t - .4; text(t > 0 ? String(Math.ceil(t)) : 'GO!', W / 2, H * .42, H * .22, '#ffd84a', 'center', 800, 14);
      text('Aim with the circle, flick your wrist to crack', W / 2, H * .62, H * .04, '#fff', 'center', 700, 8);
    }
    if (this.state === 'over') results('Time!', [this.score + ' points', this.hits + ' of ' + this.cracks + ' cracks hit · best streak ' + this.best], this.isBest, '#e0901f');
  }
};
glow(Whip, { strength: 0.16, radius: .35, threshold: 1.2, vignette: 0.32, sat: 1.14 });
