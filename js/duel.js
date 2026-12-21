// Saber Duel: your saber copies the phone 1:1. The enemy winds up a strike (a ghost arc shows its path):
// put your blade across that path to block. A block staggers them: then hit their body. Five hits wins the round.
import { THREE, view, ctx, inp, sfx, buzz, go, games, text, rrect, results, pop, toScreen, Particles, canvasTex,
  store, clamp, lerp, rand, pick, D2R, AC, master, audio, renderer, quality, tone, noise } from './core.js?v=15';
import { makeSaber, segSeg, Hum, newGuard, guardHand } from './saber.js?v=15';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const BLUE = 0x3fa9ff, RED = 0xff2a2a;
const HAND0 = new THREE.Vector3(.06, 1.1, -.05);
const BL = 1.22;                       // blade length
const ENEMY_Z = -1.85;

// ---------- scene ----------
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x05060d);
scene.fog = new THREE.Fog(0x05060d, 6, 22);
const camera = new THREE.PerspectiveCamera(68, view.W / view.H, .05, 100);
camera.position.set(0, 1.6, .8); camera.lookAt(0, 1.25, -3);
const camBase = camera.position.clone();
scene.add(new THREE.HemisphereLight(0x8899cc, 0x0a0a14, .5));
const key = new THREE.DirectionalLight(0xffffff, .7); key.position.set(3, 6, 4); scene.add(key);
const redL = new THREE.PointLight(RED, 4, 6, 1.6); scene.add(redL);
const blueL = new THREE.PointLight(BLUE, 3, 4, 1.6); scene.add(blueL);
// arena floor
const floorTex = canvasTex(512, 512, (c, w, h) => {
  c.fillStyle = '#0b0e1a'; c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(80,110,180,.35)'; c.lineWidth = 2;
  for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(i * w / 8, 0); c.lineTo(i * w / 8, h); c.stroke(); c.beginPath(); c.moveTo(0, i * h / 8); c.lineTo(w, i * h / 8); c.stroke(); }
}, [6, 6]);
const floor = new THREE.Mesh(new THREE.CircleGeometry(14, 64), new THREE.MeshStandardMaterial({ map: floorTex, roughness: .25, metalness: .7 }));
floor.rotation.x = -Math.PI / 2; scene.add(floor);
const ringM = new THREE.MeshBasicMaterial({ color: 0x2a4a9a });
const ring = new THREE.Mesh(new THREE.RingGeometry(3.2, 3.28, 96), ringM); ring.rotation.x = -Math.PI / 2; ring.position.set(0, .01, -1); scene.add(ring);
// pillars + hanging lights
const pm = new THREE.MeshStandardMaterial({ color: 0x141826, roughness: .5, metalness: .6 });
for (let i = 0; i < 10; i++) {
  const a = i / 10 * Math.PI * 2, r = 7.5;
  const p = new THREE.Mesh(new THREE.BoxGeometry(.7, 9, .7), pm); p.position.set(Math.cos(a) * r, 4.5, -1 + Math.sin(a) * r); scene.add(p);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(.05, 7, .05), new THREE.MeshBasicMaterial({ color: i % 2 ? 0x3fa9ff : 0xff3a3a }));
  strip.position.copy(p.position).add(new THREE.Vector3(-Math.cos(a) * .37, 0, -Math.sin(a) * .37)); scene.add(strip);
}
// bloom
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .9, .5, .2);
composer.addPass(bloom); composer.addPass(new OutputPass());

// ---------- player saber ----------
const saber = makeSaber(BLUE, BL); scene.add(saber);

// ---------- enemy ----------
const enemy = new THREE.Group(); enemy.position.set(0, 0, ENEMY_Z); scene.add(enemy);
const robe = new THREE.MeshStandardMaterial({ color: 0x15151c, roughness: .8 });
const armor = new THREE.MeshStandardMaterial({ color: 0x22222c, roughness: .3, metalness: .7 });
{
  const skirt = new THREE.Mesh(new THREE.ConeGeometry(.42, 1.0, 16, 1, true), robe); skirt.position.y = .5; enemy.add(skirt);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(.24, .45, 6, 14), robe); torso.position.y = 1.2; enemy.add(torso);
  const chest = new THREE.Mesh(new THREE.BoxGeometry(.32, .22, .1), armor); chest.position.set(0, 1.3, .2); enemy.add(chest);
  for (let i = 0; i < 3; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(.04, .03, .01), new THREE.MeshBasicMaterial({ color: [0xff3a3a, 0x3fff7a, 0x3fa9ff][i] })); l.position.set(-.08 + i * .08, 1.32, .255); enemy.add(l); }
  const helm = new THREE.Mesh(new THREE.SphereGeometry(.17, 24, 18), armor); helm.position.y = 1.72; enemy.add(helm);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(.24, .05, .05), new THREE.MeshBasicMaterial({ color: 0xff2a2a })); visor.position.set(0, 1.72, .15); enemy.add(visor);
  const cape = new THREE.Mesh(new THREE.PlaneGeometry(.7, 1.3), new THREE.MeshStandardMaterial({ color: 0x0c0c10, side: THREE.DoubleSide })); cape.position.set(0, 1.0, -.22); enemy.add(cape);
}
const eArmGeo = new THREE.CapsuleGeometry(.055, 1, 4, 8);
const eArm = new THREE.Mesh(eArmGeo, robe); scene.add(eArm);
const eSaber = makeSaber(RED, BL); scene.add(eSaber);
const SHOULDER = new THREE.Vector3(.24, 1.45, ENEMY_Z + .05);   // moved with the enemy in poseEnemy
// ghost arc showing the coming strike
const ghostMat = new THREE.MeshBasicMaterial({ color: 0xff5050, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
const ghostGeo = new THREE.BufferGeometry(); const GN = 16;
ghostGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(GN * 2 * 3), 3));
{ const idx = []; for (let i = 0; i < GN - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } ghostGeo.setIndex(idx); }
const ghost = new THREE.Mesh(ghostGeo, ghostMat); ghost.frustumCulled = false; scene.add(ghost);

const sparks = new Particles(scene, 400, true);

// attacks: hand position and blade direction at wind-up and at the end of the strike (world space).
// Directions are slerped, passing through "pointing at you", so every strike sweeps through the space in front of you.
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ATTACKS = {
  overhead: { name: 'from above', wH: V(.15, 2.0, -1.75), wD: V(0, .85, -.5), eH: V(.05, 1.15, -1.35), eD: V(0, -.75, .65) },
  left: { name: 'from your left', wH: V(-.45, 1.45, -1.6), wD: V(-1, .1, -.2), eH: V(.4, 1.3, -1.4), eD: V(1, -.1, .25) },
  right: { name: 'from your right', wH: V(.55, 1.45, -1.6), wD: V(1, .15, -.2), eH: V(-.35, 1.3, -1.4), eD: V(-1, -.1, .25) },
  diagL: { name: 'high left', wH: V(-.35, 1.85, -1.7), wD: V(-.7, .7, -.1), eH: V(.3, 1.1, -1.4), eD: V(.7, -.7, .3) },
  diagR: { name: 'high right', wH: V(.45, 1.85, -1.7), wD: V(.7, .7, -.1), eH: V(-.25, 1.1, -1.4), eD: V(-.7, -.7, .3) },
  stab: { name: 'a thrust', wH: V(.25, 1.35, -2.0), wD: V(0, .05, 1), eH: V(.05, 1.35, -1.25), eD: V(0, 0, 1) },
  low: { name: 'low', wH: V(.5, .9, -1.65), wD: V(1, -.3, -.1), eH: V(-.4, .95, -1.4), eD: V(-1, -.25, .3) }
};
for (const a of Object.values(ATTACKS)) { a.wD.normalize(); a.eD.normalize(); }
// n: how your blade must lie to stop it (across the strike); meet: where the arm takes the blade
const X = V(1, 0, 0), Y = V(0, 1, 0), D1 = V(.707, .707, 0), D2 = V(-.707, .707, 0);
Object.assign(ATTACKS.overhead, { n: X, meet: V(0, 1.72, -.72) });
Object.assign(ATTACKS.left, { n: Y, meet: V(-.3, 1.35, -.72) });
Object.assign(ATTACKS.right, { n: Y, meet: V(.3, 1.35, -.72) });
Object.assign(ATTACKS.diagL, { n: D1, meet: V(-.2, 1.55, -.72) });
Object.assign(ATTACKS.diagR, { n: D2, meet: V(.2, 1.55, -.72) });
Object.assign(ATTACKS.stab, { n: null, meet: V(.1, 1.35, -.6) });
Object.assign(ATTACKS.low, { n: Y, meet: V(.25, 1.0, -.72) });
// is the blade held across this strike? (within about 45 degrees; a thrust can be parried by any crossing blade)
const across = (a, d) => a.n ? Math.abs(d.dot(a.n)) > .68 : Math.hypot(d.x, d.y) > .7;
const GUARD = { h: V(.2, 1.25, -1.55), d: V(-.25, .95, .25).normalize() };
const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _q = new THREE.Quaternion(), FWD = V(0, 0, -1);
function dirToQuat(d, out) { return out.setFromUnitVectors(FWD, d); }
function poseAt(att, k, outH, outD) {            // k: 0 = wind-up, 1 = end of strike
  outH.lerpVectors(att.wH, att.eH, k);
  dirToQuat(att.wD, _qa); dirToQuat(att.eD, _qb); _q.slerpQuaternions(_qa, _qb, k);
  outD.copy(FWD).applyQuaternion(_q);
}

const _h = V(0, 0, 0), _d = V(0, 0, 0), _a = V(0, 0, 0), _b = V(0, 0, 0), _c = V(0, 0, 0), _e = V(0, 0, 0);

export const Duel = {
  id: 'duel', scene, camera,
  howto: {
    title: 'Saber Duel', color: '#3fa9ff', pose: 'sword',
    phone: 'Saber Duel: hold the phone like a sword handle, top edge forward',
    lines: [
      'Hold the phone like a sword handle: grip the bottom, screen up, top edge pointing at the TV. Your saber copies it exactly.',
      'Watch the enemy wind up. A red ghost arc shows where the strike will go.',
      'Block: hold your saber across that path. Flat for a strike from above, upright for one from the side. Your arm moves to meet it.',
      'A block staggers them. Then slash their body. 5 hits wins the round.'
    ]
  },
  render() { if (quality.high) composer.render(); else renderer.render(scene, camera); },
  resize() { composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5)); composer.setSize(view.W, view.H); bloom.resolution.set(view.W / 2, view.H / 2); },
  enter() {
    Object.assign(this, { state: 'wait', t: 0, hp: 5, ehp: 5, round: 1, blocks: 0, hitsTaken: 0, att: null, stagger: 0, flash: 0, shake: 0, guardBlend: 1, cool: 0, combo: 0 });
    this.qPrev = new THREE.Quaternion(); this.qCur = new THREE.Quaternion();
    this.hPrev = HAND0.clone(); this.hCur = HAND0.clone();
    this.eH = GUARD.h.clone(); this.eD = GUARD.d.clone();
    sparks.clear();
  },
  begin() { this.state = 'count'; this.t = 2.6; audio(); if (AC && master && !this.hum) this.hum = new Hum(AC, master, 82); },
  exit() { if (this.hum) { this.hum.stop(); this.hum = null; } },
  press(k) {
    if (this.state === 'over') { if (k === 'a') { this.enter(); this.begin(); } else go(games.menu); return; }
    if (k === 'b') go(games.menu);
  },
  idle(dt) { this.updateSaber(dt); this.poseEnemy(); },
  updateSaber(dt) {
    this.qPrev.copy(this.qCur); this.qCur.copy(inp.q);
    const f = _d.set(0, 0, -1).applyQuaternion(this.qCur);
    this.hPrev.copy(this.hCur);
    this.hCur.set(HAND0.x + clamp(f.x, -1, 1) * .26, HAND0.y + clamp(f.y, -.6, 1) * .22, HAND0.z - Math.max(0, -f.z) * .08);
    const A = this.att, ok = !!A && across(A.a, f);
    this.set = ok;
    guardHand(this.guard || (this.guard = newGuard()), this.hCur, f, inp.speed, dt, ok ? A.a.meet : null);
    saber.position.copy(this.hCur); saber.quaternion.copy(this.qCur);
    blueL.position.copy(f).multiplyScalar(.7).add(this.hCur);
    if (this.hum) this.hum.set(inp.speed);
  },
  bladeAt(k, a, b) {                          // your blade segment, interpolated within the frame
    _q.slerpQuaternions(this.qPrev, this.qCur, k);
    const dir = _e.set(0, 0, -1).applyQuaternion(_q);
    a.lerpVectors(this.hPrev, this.hCur, k).addScaledVector(dir, .1);
    b.copy(a).addScaledVector(dir, BL);
  },
  poseEnemy() {
    eSaber.position.copy(this.eH); dirToQuat(this.eD, eSaber.quaternion);
    // arm from shoulder to hand
    SHOULDER.z = enemy.position.z + .05;
    const sh = SHOULDER, mid = _c.addVectors(sh, this.eH).multiplyScalar(.5), len = sh.distanceTo(this.eH);
    eArm.position.copy(mid); eArm.scale.set(1, len / 1.1, 1);
    eArm.quaternion.setFromUnitVectors(V(0, 1, 0), _e.subVectors(this.eH, sh).normalize());
    redL.position.copy(this.eD).multiplyScalar(.6).add(this.eH);
  },
  nextAttack() {
    const lvl = this.round;
    const pool = lvl === 1 ? ['overhead', 'left', 'right'] : lvl === 2 ? ['overhead', 'left', 'right', 'diagL', 'diagR', 'stab'] : Object.keys(ATTACKS);
    const name = pick(pool);
    this.att = { a: ATTACKS[name], key: name, phase: 'windup', t: 0, wind: Math.max(.45, 1.0 - lvl * .14), strike: Math.max(.16, .26 - lvl * .025), blocked: false };
    // ghost arc of the strike path
    const pos = ghostGeo.attributes.position.array;
    for (let i = 0; i < GN; i++) {
      poseAt(this.att.a, i / (GN - 1), _h, _d);
      _a.copy(_h).addScaledVector(_d, .1); _b.copy(_h).addScaledVector(_d, BL + .1);
      pos.set([_a.x, _a.y, _a.z, _b.x, _b.y, _b.z], i * 6);
    }
    ghostGeo.attributes.position.needsUpdate = true; ghostGeo.computeBoundingSphere();
  },
  clash(at, msg) {
    sfx.clang(); noise(.12, { f: 5200, type: 'highpass', vol: .5 }); tone(2200, .25, { vol: .1, f2: 1400 });
    buzz(70); this.shake = .35;
    sparks.spawn(at, 40, ['#ffffff', '#ffe08a', '#9fd0ff', '#ff9a9a'], 4.5, .03, -6, .6);
    const s = toScreen(at, camera); if (msg) pop(s.x, s.y - 40, msg, '#9fd0ff', 46);
  },
  update(dt, t) {
    this.updateSaber(dt);
    sparks.update(dt, .02);
    this.flash = Math.max(0, this.flash - dt * 2.5);
    this.shake = Math.max(0, this.shake - dt * 2);
    camera.position.copy(camBase); if (this.shake > 0) camera.position.add(V(rand(-1, 1), rand(-1, 1), 0).multiplyScalar(this.shake * .04));
    ringM.color.setRGB(.16 + this.flash * .8, .29, .6 - this.flash * .4);
    if (this.state === 'count') { const bf = Math.ceil(this.t); this.t -= dt; if (Math.ceil(this.t) !== bf) sfx.beep(this.t <= 0); if (this.t <= 0) { this.state = 'fight'; this.cool = .8; } }
    if (this.state !== 'fight') { this.relax(dt); this.poseEnemy(); return; }
    // ---- enemy behaviour ----
    // a staggered enemy stumbles towards you (into reach); otherwise they keep their distance
    enemy.position.z = lerp(enemy.position.z, this.stagger > 0 ? ENEMY_Z + .45 : ENEMY_Z, Math.min(1, dt * 6));
    if (this.stagger > 0) {
      this.stagger -= dt;
      enemy.rotation.z = Math.sin(t * 18) * .04 * this.stagger;
      this.relax(dt, true);
      this.playerAttack(dt, true);
    } else if (!this.att) {
      enemy.rotation.z = 0;
      this.relax(dt);
      this.playerAttack(dt, false);
      this.cool -= dt;
      if (this.cool <= 0) this.nextAttack();
    } else {
      const A = this.att; A.t += dt;
      if (A.phase === 'windup') {
        const k = clamp(A.t / A.wind, 0, 1);
        // move from guard into the wind-up pose
        poseAt(A.a, 0, _h, _d);
        this.eH.lerp(_h, Math.min(1, dt * 8)); this.eD.lerp(_d, Math.min(1, dt * 8)).normalize();
        ghostMat.opacity = .05 + .18 * k;
        if (A.t >= A.wind) { A.phase = 'strike'; A.t = 0; noise(.25, { f: 700, f2: 2400, q: 1.2, vol: .3 }); }
      } else if (A.phase === 'strike') {
        const k0 = clamp((A.t - dt) / A.strike, 0, 1), k1 = clamp(A.t / A.strike, 0, 1);
        ghostMat.opacity = .12 * (1 - k1);
        // swept blade-vs-blade test through the frame
        for (let i = 1; i <= 6 && !A.blocked; i++) {
          const kk = lerp(k0, k1, i / 6);
          poseAt(A.a, kk, _h, _d);
          const ea = _h.clone().addScaledVector(_d, .1), eb = _h.clone().addScaledVector(_d, BL + .1);
          const pa = V(0, 0, 0), pb = V(0, 0, 0); this.bladeAt(i / 6, pa, pb);
          const r = segSeg(pa, pb, ea, eb);
          const cross = Math.abs(_e.subVectors(pb, pa).normalize().dot(_d));
          if (r.d < .1 && cross < .92 && (this.set || inp.speed > 260)) {   // held across the strike, or an active parry
            A.blocked = true; this.blocks++; this.combo++;
            this.clash(r.a.clone().lerp(r.b, .5), 'Blocked!');
            this.eH.copy(_h); this.eD.copy(_d);
            this.stagger = 1.25 + (this.round === 1 ? .3 : 0);
            this.att = null; ghostMat.opacity = 0;
            return;
          }
        }
        poseAt(A.a, k1, this.eH, this.eD);
        if (k1 >= 1) {                                  // it landed
          this.hp--; this.hitsTaken++; this.combo = 0; this.flash = 1; this.shake = .8;
          sfx.boom(); buzz(260);
          pop(view.W / 2, view.H * .55, 'Hit! (' + A.a.name + ')', '#ff6b6b', 52);
          this.att = null; ghostMat.opacity = 0; this.cool = .9;
          if (this.hp <= 0) this.finish(false);
        }
      }
    }
    this.poseEnemy();
  },
  relax(dt, staggered) {
    const h = staggered ? V(.35, 1.05, enemy.position.z + .1) : GUARD.h, d = staggered ? V(.6, -.3, .2).normalize() : GUARD.d;
    this.eH.lerp(h, Math.min(1, dt * 5)); this.eD.lerp(d, Math.min(1, dt * 5)).normalize();
  },
  // your blade against the enemy's body (open when staggered) or their guard (they parry)
  playerAttack(dt, open) {
    if (inp.speed < 260) return;
    const pa = V(0, 0, 0), pb = V(0, 0, 0); this.bladeAt(1, pa, pb);
    const ez = enemy.position.z, body1 = V(enemy.position.x, .95, ez), body2 = V(enemy.position.x, 1.75, ez);
    const r = segSeg(pa, pb, body1, body2);
    if (r.d > .36) return;
    if (open) {
      this.ehp--; this.stagger = 0; this.flash = .4; this.cool = .9;
      sfx.boom(); buzz(90);
      sparks.spawn(r.b, 50, ['#ff6b3a', '#ffd84a', '#ffffff'], 5, .035, -5, .7);
      const s = toScreen(r.b, camera); pop(s.x, s.y - 50, 'Strike!', '#ffd84a', 56);
      if (this.ehp <= 0) this.nextRound();
    } else if (this.cool > -10) {
      // they parry an unopened attack
      const ea = this.eH.clone().addScaledVector(this.eD, .1), eb = this.eH.clone().addScaledVector(this.eD, BL);
      const r2 = segSeg(pa, pb, ea, eb);
      if (r2.d < .25 && !this.parried) { this.parried = true; this.clash(r2.a.clone().lerp(r2.b, .5), 'Parried'); setTimeout(() => { this.parried = false; }, 350); }
    }
  },
  nextRound() {
    if (this.round >= 3) { this.finish(true); return; }
    this.round++; this.ehp = 5; this.hp = Math.min(5, this.hp + 2);
    this.state = 'count'; this.t = 2.6; this.att = null; ghostMat.opacity = 0;
    pop(view.W / 2, view.H * .4, 'Round ' + this.round, '#9fd0ff', 70); sfx.cheer();
  },
  finish(won) {
    this.state = 'over'; this.won = won; ghostMat.opacity = 0;
    won ? sfx.cheer() : sfx.buzzer();
    const score = won ? 1000 + this.hp * 200 + this.blocks * 20 : this.blocks * 20 + (this.round - 1) * 300;
    this.score = score;
    this.isBest = score > store.get('duel'); if (this.isBest) store.set('duel', score);
  },
  draw2d() {
    const { W, H } = view;
    if (this.flash > 0) { ctx.fillStyle = `rgba(255,40,40,${this.flash * .35})`; ctx.fillRect(0, 0, W, H); }
    // health bars
    const bw = W * .3, bh = 14;
    text('YOU', W * .05, H * .05, H * .03, '#9fd0ff', 'left', 800, 6);
    for (let i = 0; i < 5; i++) { ctx.fillStyle = i < this.hp ? '#3fa9ff' : 'rgba(255,255,255,.15)'; rrect(W * .05 + i * (bw / 5), H * .08, bw / 5 - 6, bh, 4); ctx.fill(); }
    text('ENEMY', W * .95, H * .05, H * .03, '#ff8c8c', 'right', 800, 6);
    for (let i = 0; i < 5; i++) { ctx.fillStyle = i < this.ehp ? '#ff3a3a' : 'rgba(255,255,255,.15)'; rrect(W * .95 - bw + i * (bw / 5), H * .08, bw / 5 - 6, bh, 4); ctx.fill(); }
    text('Round ' + this.round + ' / 3', W / 2, H * .06, H * .035, '#fff', 'center', 800, 6);
    if (this.att && this.att.phase === 'windup') text(this.set ? 'Guard set, hold it!' : 'Block ' + this.att.a.name + ': ' + (this.att.a.n === X ? 'hold your saber flat' : this.att.a.n === Y ? 'hold your saber upright' : this.att.a.n === D1 ? 'tilt your saber to the right' : this.att.a.n === D2 ? 'tilt your saber to the left' : 'saber across your body'), W / 2, H * .9, H * .045, this.set ? '#7ef0a4' : '#ffb0b0', 'center', 800, 8);
    if (this.stagger > 0) text('Counter now: slash their body!', W / 2, H * .9, H * .045, '#ffd84a', 'center', 800, 8);
    if (this.state === 'count') { const tt = this.t - .4; text(tt > 0 ? String(Math.ceil(tt)) : 'FIGHT!', W / 2, H * .42, H * .2, '#9fd0ff', 'center', 800, 14); }
    if (this.state === 'over') results(this.won ? 'Victory' : 'Defeated', [this.score.toLocaleString() + ' points', this.blocks + ' blocks · round ' + this.round + ' of 3'], this.isBest, '#3fa9ff');
  }
};
