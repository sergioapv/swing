// Saber Duel: your saber copies the phone 1:1. The rival winds up a strike (a red ghost arc shows its path):
// put your blade across that path to block, then slash their body while they stagger. Meet a strike with a swing for a perfect parry.
// Five rivals, each on their own terrace above the clouds.
import { THREE, view, ctx, inp, sfx, buzz, go, games, text, rrect, pop, toScreen, Particles, pointer, fx, padSound,
  store, clamp, lerp, rand, pick, AC, master, audio, tone, noise, quality } from './core.js?v=36';
import { makeSaber, segSeg, Hum, Trail } from './saber.js?v=36';
import { makeArena, FightMusic } from './arena.js?v=36';
import { glow, Rings, dot } from './look.js?v=36';
import { loadModel } from './assets.js?v=36';
import { surface } from './surface.js?v=36';
import { Actor, warm, ease, damp } from './fighter.js?v=36';
import { Bar, hurt, plate, big, pill, roster, over, drawRoster, verdict } from './fightui.js?v=36';

const BLUE = 0x3fb4ff, RED = 0xff2a2a;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const HAND0 = V(.06, 1.1, -.05);
const WHITE = new THREE.Color(0xffffff);
const BL = 1.22;                       // blade length
const ENEMY_Z = -1.85;
// wind: seconds of warning · strike: seconds the blow takes · chain: most strikes in one go · feint: chance to switch side · two: both hands on the hilt
const FOES = [
  { id: 'rusty', name: 'Rusty', sub: 'Practice robot', col: '#ff9a3a', blade: 0xff8a2a, hp: 4, wind: 1.25, strike: .3, gap: [.9, 1.4], chain: 1, pool: ['overhead', 'left', 'right'], stagger: 1.7, two: true, word: 'BZZT. TRAINING PROGRAM: GENTLE.', bye: 'PROGRAM COMPLETE. NICE MOVES.' },
  { id: 'mira', name: 'Mira', sub: 'Never stands still', col: '#2ad0b8', blade: 0x2affc8, hp: 6, wind: .84, strike: .2, gap: [.7, 1.2], chain: 2, pool: ['left', 'right', 'stab', 'diagL', 'diagR'], stagger: 1.35, dance: 1, word: 'Two at a time. Keep up!', bye: 'You kept up! Again tomorrow?' },
  { id: 'brumble', name: 'Brumble', sub: 'Gentle giant', col: '#8ad048', blade: 0x8aff3a, hp: 6, wind: 1.12, strike: .2, gap: [.8, 1.3], chain: 2, pool: ['overhead', 'diagL', 'diagR', 'low'], stagger: 1.3, two: true, heavy: 2, word: 'My strikes hurt twice as much. Sorry!', bye: 'Well fought! Have a flower.' },
  { id: 'saffron', name: 'Saffron', sub: 'Sky captain', col: '#ffb02a', blade: 0xffc02a, hp: 7, wind: .82, strike: .18, gap: [.6, 1.1], chain: 3, pool: ['overhead', 'left', 'right', 'diagL', 'diagR', 'stab', 'low'], stagger: 1.2, feint: .38, dance: .6, word: 'Watch closely. I change my mind.', bye: 'The sky is yours, champion.' },
  { id: 'regent', name: 'The Moon Regent', sub: 'Has never lost', col: '#b48aff', blade: 0xa86aff, hp: 9, wind: .78, strike: .17, gap: [.5, .95], chain: 3, pool: ['overhead', 'left', 'right', 'diagL', 'diagR', 'stab', 'low'], stagger: 1.15, feint: .22, two: true, boss: true, word: 'The night does not hurry.', bye: 'Then the moon is yours.' }
];

// ---------- scene ----------
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(63, view.W / view.H, .05, 300);
const CAM = V(0, 1.6, .8), LOOK = V(0, 1.22, -3); camera.position.copy(CAM); camera.lookAt(LOOK);
const [arena, first] = await Promise.all([makeArena(scene, { z: -1.2 }), loadModel('duel/rusty.glb')]);
const foeL = new THREE.PointLight(RED, 4, 6, 1.6), meL = new THREE.PointLight(BLUE, 3, 4, 1.6); scene.add(foeL, meL);
const saber = makeSaber(BLUE, BL), eSaber = makeSaber(RED, BL), helper = makeSaber(0x9fe0ff, BL, { ghost: true }); helper.visible = false; scene.add(saber, eSaber, helper);
const trail = new Trail(scene, BLUE, 16), eTrail = new Trail(scene, RED, 16);
const sparks = new Particles(scene, 420, true), rings = new Rings(scene, 6);
const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot(), transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending })); flare.visible = false; scene.add(flare);
// the cut: a bright line that opens and closes along your swing
const cutM = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { k: { value: 0 }, c: { value: new THREE.Color(0xffe0a0) } }, vertexShader: 'varying vec2 u; void main(){ u = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float k; uniform vec3 c; varying vec2 u; void main(){ float w = max(1. - u.x * u.x, 0.) * (1. - k), d = abs(u.y) / max(w * .9, .001); float a = max(1. - d, 0.) * step(u.x * .5 + .5, k * 5.); gl_FragColor = vec4(mix(c, vec3(1.), a) * 1.6, a * (1. - k)); }' })); cutM.visible = false; cutM.renderOrder = 6; scene.add(cutM);
// ghost arc showing the coming strike: a sweep of light runs along it, faster as the blow gets close
const GN = 22, ghostGeo = new THREE.BufferGeometry(); ghostGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(GN * 6), 3));
{ const idx = [], u = new Float32Array(GN * 4); for (let i = 0; i < GN; i++) { u.set([i / (GN - 1), 0, i / (GN - 1), 1], i * 4); if (i < GN - 1) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } ghostGeo.setIndex(idx); ghostGeo.setAttribute('uv', new THREE.BufferAttribute(u, 2)); }
const gU = { k: { value: 0 }, o: { value: 0 }, c: { value: new THREE.Color(1, .16, .12) } };
const ghost = new THREE.Mesh(ghostGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: gU, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: 'uniform float k, o; uniform vec3 c; varying vec2 u; void main(){ float edge = smoothstep(.86, 1., u.y) + smoothstep(.1, 0., u.y) * .6, f = fract(k * 2.2), run = smoothstep(.22, 0., abs(u.x - f * 1.3)), ch = smoothstep(.35, .5, abs(fract(u.x * 7. - u.y * .35 - k * 3.) - .5)); gl_FragColor = vec4(mix(c, vec3(1., .75, .6), run * .5), o * (.28 + edge * .9 + run * .5 + ch * .25)); }' })); ghost.frustumCulled = false; scene.add(ghost);

// attacks: hand position and blade direction at wind-up and at the end of the strike (world space).
// Directions are slerped, passing through "pointing at you", so every strike sweeps through the space in front of you.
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
const GUARD = { h: V(.2, 1.25, -1.55), d: V(-.25, .95, .25).normalize() };
const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _q = new THREE.Quaternion(), FWD = V(0, 0, -1);
const dirToQuat = (d, out) => out.setFromUnitVectors(FWD, d);
function poseAt(att, k, outH, outD) {            // k: 0 = wind-up, 1 = end of strike
  outH.lerpVectors(att.wH, att.eH, k); dirToQuat(att.wD, _qa); dirToQuat(att.eD, _qb); _q.slerpQuaternions(_qa, _qb, k); outD.copy(FWD).applyQuaternion(_q);
}
const handFor = (f, out) => out.set(HAND0.x + clamp(f.x, -1, 1) * .26, HAND0.y + clamp(f.y, -.6, 1) * .22, HAND0.z - Math.max(0, -f.z) * .08);     // your hand drifts towards where you point
// the direction that puts your blade across a strike (shown as a pale blade in the first lessons): the middle of all directions that would block it
const ANSWERS = {};
for (const key in ATTACKS) {
  const Y = 19, P = 13, hit = [], h = V(), d = V(), f = V(), hand = V(), a = V(), b = V(), ea = V(), eb = V(); const dir = (i, j) => { const y = (-72 + i * 8) * Math.PI / 180, p = (-24 + j * 8) * Math.PI / 180; return f.set(Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)); };
  for (let i = 0; i < Y; i++) for (let j = 0; j < P; j++) { dir(i, j); handFor(f, hand); a.copy(hand).addScaledVector(f, .1); b.copy(a).addScaledVector(f, BL); let v = 0; for (let k = 0; k <= 12 && !v; k++) { poseAt(ATTACKS[key], k / 12, h, d); ea.copy(h).addScaledVector(d, .1); eb.copy(h).addScaledVector(d, BL + .1); const c = Math.abs(f.dot(d)); if (c < .85 && segSeg(a, b, ea, eb).d < .12) v = 1.15 - c * .7; } hit.push(v); }
  let best = -1, at = [9, 4]; for (let i = 1; i < Y - 1; i++) for (let j = 1; j < P - 1; j++) { let n = 0; for (const u of [-1, 0, 1]) for (const w of [-1, 0, 1]) n += hit[(i + u) * P + j + w]; n *= 1 - Math.abs(i - 9) * .012; if (n > best) { best = n; at = [i, j]; } }
  ANSWERS[key] = dir(...at).clone();
}
export const answerFor = (key, out) => out.copy(ANSWERS[key]);

// ---------- rivals ----------
const actors = {}, busy = {}, SPR = { rusty: [], mira: [['tail0', 'tail1', 'tail2', 'tail3']], brumble: [], saffron: [['plume0', 'plume1', 'plume2', 'plume3']], regent: [['cape0', 'cape1', 'cape2', 'cape3', 'cape4']] };
function make(id, m) { const a = actors[id] = new Actor(m, { springs: SPR[id] }); a.g.visible = false; scene.add(a.g); if (quality.high && id === 'rusty') { const b = a.meshes[0].geometry; b.computeBoundingBox(); const k = 1.72 / b.boundingBox.max.y; surface(a.mat('metal'), 'metal', { s: 1.6, bump: .5, k: .75, size: k }); surface(a.mat('gloss'), 'metal', { s: 1.2, bump: .35, k: .5, size: k }); surface(a.mat('matte'), 'brass', { s: 2, bump: .5, k: .6, size: k }); } return a; }
function actor(id) { if (actors[id]) return actors[id]; if (id === 'rusty') return make(id, first); if (!busy[id]) busy[id] = loadModel('duel/' + id + '.glb').then(m => { const a = make(id, m); a.g.visible = true; warm(scene, camera); a.g.visible = false; }).catch(() => { busy[id] = null; }); return null; }
class Spring { constructor(k, c) { this.k = k; this.c = c; this.x = this.v = 0; } kick(v) { this.v += v; } step(dt) { const h = dt / 2; for (let i = 0; i < 2; i++) { this.v += (-this.k * this.x - this.c * this.v) * h; this.x += this.v * h; } } }
const S = { x: new Spring(120, 10), y: new Spring(120, 10), z: new Spring(60, 9), hx: new Spring(150, 11), hy: new Spring(150, 11) };

const _h = V(), _d = V(), _a = V(), _b = V(), _c = V(), _e = V(), _pa = V(), _pb = V(), _ea = V(), _eb = V(), _w = V(), _l = V(), _p1 = V(.6, -.8, -.4), _p2 = V(-.6, -.8, -.4), _off = V();
const STAG_H = V(), STAG_D = V(.6, -.3, .2).normalize(), LOW_D = V(.35, -.92, .18).normalize();

export const Duel = {
  id: 'duel', scene, camera,
  howto: {
    title: 'Saber Duel', color: '#3fa9ff', pose: 'sword',
    phone: 'Saber Duel: hold the phone like a sword handle, top edge forward',
    lines: [
      'Hold the phone like a sword handle: grip the bottom, screen up, top edge at the TV. Your saber copies it.',
      'A red arc shows where the strike will go. Put your blade across it to block.',
      'A block makes them stumble. Now slash their body!',
      'Meet a strike with a swing for a perfect parry: you get two hits.',
      'Five rivals to beat. The last one has never lost.'
    ]
  },
  enter() {
    this.foe = this.foe || 0; this.qPrev = new THREE.Quaternion(); this.qCur = new THREE.Quaternion(); this.hPrev = HAND0.clone(); this.hCur = HAND0.clone(); this.eH = GUARD.h.clone(); this.eD = GUARD.d.clone();
    this.barMe = this.barMe || new Bar(); this.barFoe = this.barFoe || new Bar(); this.toSelect();
    if (!this.warmed) { this.warmed = true; actor('rusty').g.visible = true; for (const o of [flare, cutM, helper]) o.visible = true; arena.showAll(true); warm(scene, camera); arena.showAll(false); for (const o of [flare, cutM, helper]) o.visible = false; }
    this.show(this.sel);
  },
  exit() { if (this.hum) { this.hum.stop(); this.hum = null; } if (this.music) { this.music.stop(); this.music = null; } },
  begin() { audio(); if (AC && master && !this.hum) this.hum = new Hum(AC, master, 82); if (AC && !this.music) this.music = new FightMusic(38, 92); this.toSelect(); },
  toSelect() {
    Object.assign(this, { state: 'select', t: 0, hp: 5, ehp: 5, att: null, chain: 0, stagger: 0, open: 0, flash: 0, cool: 1, fall: 0, blocks: 0, combo: 0, camK: 0, extend: 1, hitT: 0, over: 0, parryT: 0, sel: Math.min(this.foe || 0, this.unlocked()) });
    for (const k in S) S[k].x = S[k].v = 0; ghost.visible = helper.visible = false; sparks.clear(); trail.reset(); eTrail.reset(); this.show(this.sel);
  },
  unlocked() { let n = 0; while (n < FOES.length - 1 && store.get('duel-' + FOES[n].id)) n++; return n; },
  list() { const u = this.unlocked(); return roster(FOES.map((f, i) => ({ name: f.name, sub: f.sub, col: f.col, locked: i > u, done: store.get('duel-' + f.id) }))); },
  show(i) { this.sel = i; const f = FOES[i]; arena.set(i); for (const q of FOES) { const a = actor(q.id); if (a) { a.g.visible = q === f; a.fresh = true; } } eSaber.userData.color(f.blade); eTrail.color(f.blade); foeL.color.set(f.blade).lerp(WHITE, .3); this.hop = 0; },
  start(i) {
    this.foe = i; const F = this.F = FOES[i]; if (!actor(F.id)) return; this.show(i); this.A = actor(F.id);
    Object.assign(this, { state: 'intro', t: 0, hp: 5, ehp: F.hp, max: F.hp, att: null, chain: 0, stagger: 0, open: 0, flash: 0, cool: 1, fall: 0, blocks: 0, perfects: 0, hitsTaken: 0, combo: 0, bestCombo: 0, cuts: 0, parryT: 0, phase: 1, extend: 0, clock: 0, lessons: i ? 0 : 3, hitT: 0 });
    this.barMe.reset(); this.barFoe.reset(); this.A.g.position.set(0, 0, -6.2); this.A.fresh = true; tone(110, 1.2, { vol: .3, f2: 55 }); noise(.8, { f: 300, vol: .25 });
  },
  press(k) {
    const s = this.state;
    if (s === 'select') { if (k === 'b') { go(games.menu); return; } if (k !== 'a') return; const cs = this.list(), i = over(cs), j = i < 0 ? this.sel : i; if (cs[j].locked) { sfx.bad(); return; } this.start(j); return; }
    if (s === 'over') { if (this.t < 1) return; if (k === 'a' && this.won) this.foe = Math.min(FOES.length - 1, this.foe + 1); if (k === 'a' && !this.won) this.start(this.foe); else this.toSelect(); return; }
    if (k === 'b') { this.toSelect(); return; } if (k === 'a' && s === 'intro' && this.t > .4) this.t = Math.max(this.t, 3.1);
  },
  idle(dt, t) { this.updateSaber(dt); this.world(dt, t); if (this.state === 'select') this.selecting(dt, t, true); },
  updateSaber(dt) {
    this.qPrev.copy(this.qCur); this.qCur.copy(inp.q); const f = _d.set(0, 0, -1).applyQuaternion(this.qCur); this.hPrev.copy(this.hCur); handFor(f, this.hCur);
    saber.position.copy(this.hCur); saber.quaternion.copy(this.qCur); meL.position.copy(f).multiplyScalar(.7).add(this.hCur); if (this.hum) this.hum.set(inp.speed);
    _a.copy(this.hCur).addScaledVector(f, .55); _b.copy(this.hCur).addScaledVector(f, BL + .08); trail.push(_a, _b, clamp((inp.speed - 130) / 500, 0, 1));
  },
  bladeAt(k, a, b) {                          // your blade segment, interpolated within the frame
    _q.slerpQuaternions(this.qPrev, this.qCur, k); const dir = _e.set(0, 0, -1).applyQuaternion(_q); a.lerpVectors(this.hPrev, this.hCur, k).addScaledVector(dir, .1); b.copy(a).addScaledVector(dir, BL);
  },
  world(dt, t) {
    arena.update(dt, t); sparks.update(dt, .02); rings.update(dt); this.flash = Math.max(0, this.flash - dt * 1.9); this.parryT = Math.max(0, this.parryT - dt * 3.5); for (const k in S) S[k].step(dt);
    saber.userData.power(1 + this.parryT * 1.5); eSaber.userData.power(1 + this.parryT); if (this.music) this.music.update({ select: .15, intro: .3, fight: .55 + .45 * (1 - this.ehp / (this.max || 5)), ko: .1, over: .1 }[this.state] || .2);
    if (flare.visible) { const k = flare.userData.t = (flare.userData.t || 0) + dt * 5; flare.material.opacity = Math.max(0, 1 - k); flare.scale.setScalar(.5 + k * 1.6); if (k >= 1) flare.visible = false; }
    if (cutM.visible) { const u = cutM.material.uniforms.k; u.value += dt * 3.4; if (u.value >= 1) cutM.visible = false; }
  },
  // ---- the rival's body: hands follow the blade, the rest of the body follows the hands ----
  poseFoe(dt, t, a = this.A, F = this.F) {
    if (!a) return; const g = a.g, st = this.stagger > 0 && this.state === 'fight', ko = this.fall; g.updateMatrixWorld();
    eSaber.position.copy(this.eH); dirToQuat(this.eD, eSaber.quaternion); eSaber.userData.extend(this.extend); foeL.position.copy(this.eD).multiplyScalar(.6).add(this.eH); foeL.intensity = 1.7 * this.extend + this.parryT * 6;
    const A = this.att, wind = A && A.phase === 'windup' ? clamp(A.t / A.wind, 0, 1) : 0, hit = A && A.phase === 'strike';
    const bob = Math.sin(t * (F.dance ? 5.2 : 2.2)), tx = clamp(this.eH.x - g.position.x, -.6, .6);
    a.world('armL', _w); const need = _c.subVectors(this.eH, _w), L = need.length(), ex = Math.max(0, L - .5) / Math.max(L, .001); _off.x = damp(_off.x, clamp(_off.x + need.x * ex, -.3, .3), 14, dt); _off.z = damp(_off.z, clamp(_off.z + need.z * ex, -.2, .34), 14, dt); _off.x *= Math.exp(-dt * 2); _off.z *= Math.exp(-dt * 2);
    a.crouch = damp(a.crouch, .06 + (F.dance || 0) * .02 * bob + wind * .06 + (hit ? .1 : 0) + clamp((1.15 - this.eH.y) * .3, 0, .12) + ko * .42, 12, dt); a.offX = _off.x + S.x.x * .1; a.offZ = _off.z + S.z.x * .1;
    const s = st ? 1 : 0, wob = s * Math.sin(t * 13) * .05;
    a.L.spine.set(.06 + S.y.x * .12 + (hit ? .22 : -wind * .12) + s * .28 + ko * .5, tx * .35 + S.x.x * .1, wob - tx * .1); a.L.chest.set(S.y.x * .1 + ko * .1, tx * .75 + S.x.x * .18, wob); a.L.head.set(S.hx.x * .2 - s * .1 + ko * .25 - (hit ? .2 : 0), -tx * .7 + S.hy.x * .25, wob * 2 + Math.sin(t * 1.3) * .03);
    // main hand on the hilt; the wrist sits a little behind the grip
    _a.copy(this.eH); a.toLocal(_a, _h); _l.copy(this.eD).applyQuaternion(_qa.copy(g.quaternion).invert()); _b.copy(_h).sub(a.P.foreL).normalize(); const real = F.id !== 'rusty'; if (real) _h.addScaledVector(_e.crossVectors(_l, _b), .022); a.hand('L', _h.addScaledVector(_b, real ? -.092 : -.06), _p1, _l);
    if (F.two && ko < .1) { _b.copy(_h).addScaledVector(_l, -.13); _b.x -= .03; a.hand('R', _b, _p2, _l); } else { const k = F.id === 'mira' ? .28 : .16; this.off2 = this.off2 || V(-.35, 1.1, .1); this.off2.lerp(_b.set(-.3 - k * wind, ko ? .75 : a.sh - .32 + wind * .3 + bob * .02, ko ? .3 : -.05 - wind * .16), 1 - Math.exp(-dt * 9)); a.hand('R', this.off2, _p2, null); }
    a.look = camera.position; const m = a.mood; m.brow = st ? -.6 : hit || wind ? .9 : .35; m.lift = st ? .8 : .1; m.mouth = st ? .8 : hit ? .6 : .05; m.lid = st ? -.1 : .12; a.stance.w = 1.5; a.stance.d = .2; a.stand(dt); a.update(dt, t);
  },
  selecting(dt, t, idle) {
    if (!idle) { const i = over(this.list()); if (i >= 0 && i !== this.sel) { sfx.blip(); this.show(i); } } this.hop += dt;
    camera.position.set(Math.sin(t * .2) * .5 + .15, 1.45, .55); camera.lookAt(0, 1.18, -1.7); const f = FOES[this.sel], a = actor(f.id); this.extend = ease.out((this.hop - .15) / .4); if (!a) { eSaber.visible = false; return; } eSaber.visible = true; if (!a.g.visible) this.show(this.sel);
    a.g.position.set(.05, 0, ENEMY_Z + .1 - (1 - ease.out(this.hop / .4)) * .9); a.g.rotation.y = Math.sin(t * .5) * .16 + .12; const k = Math.sin(t * .8) * .5 + .5, z = a.g.position.z;
    if (f.dance) { _h.set(.32, 1.2 + k * .1, z + .42); _d.set(-.5 + k * .4, .9, .2).normalize(); } else { _h.set(.12, 1.12 + k * .05, z + .4); _d.set(-.12 + k * .2, 1, .1).normalize(); } this.eH.lerp(_h, 1 - Math.exp(-dt * 9)); this.eD.lerp(_d, 1 - Math.exp(-dt * 9)).normalize(); this.poseFoe(dt, t, a, f);
  },
  nextAttack(first) {
    const F = this.F, hard = this.phase > 1 ? .8 : 1, pool = this.lessons > 0 ? [['overhead', 'left', 'right'][3 - this.lessons]] : F.pool.filter(k => k !== this.lastKey), key = this.lastKey = pick(pool);
    this.att = { a: ATTACKS[key], key, phase: 'windup', t: 0, wind: (this.lessons > 0 ? 1.9 : F.wind) * hard * (first ? 1 : .68), strike: F.strike, blocked: false, feint: first && F.feint && this.lessons <= 0 && Math.random() < F.feint, first }; this.arc(); tone(150, this.att.wind, { type: 'sawtooth', vol: .05, f2: 420 });
  },
  arc() {                                     // ghost arc of the strike path
    const pos = ghostGeo.attributes.position.array; for (let i = 0; i < GN; i++) { poseAt(this.att.a, i / (GN - 1), _h, _d); _a.copy(_h).addScaledVector(_d, .1); _b.copy(_h).addScaledVector(_d, BL + .1); pos.set([_a.x, _a.y, _a.z, _b.x, _b.y, _b.z], i * 6); } ghostGeo.attributes.position.needsUpdate = true; ghost.visible = true;
  },
  clash(at, msg, perfect) {
    sfx.clang(); noise(.12, { f: 5200, type: 'highpass', vol: .5 }); tone(perfect ? 2640 : 2200, perfect ? .7 : .25, { vol: .12, f2: perfect ? 2600 : 1400 }); if (perfect) tone(1320, .8, { vol: .14 }); buzz(perfect ? 120 : 70); padSound(0, { f: 1800, f2: 600, d: .12, vol: .5, type: 'triangle' });
    fx.hit(perfect ? 1.3 : .8, { dir: [Math.sign(at.x) * .6, .3], stop: perfect ? .1 : .05 }); this.parryT = 1; arena.pulse(perfect ? 1 : .5); flare.position.copy(at); flare.material.color.set(perfect ? 0xffd86a : 0xcfe8ff).multiplyScalar(1.4); flare.userData.t = 0; flare.visible = true;
    sparks.spawn(at, quality.high ? 46 : 20, perfect ? ['#ffffff', '#ffd84a', '#ffb03a'] : ['#ffffff', '#ffe08a', '#9fd0ff', this.F.col], perfect ? 6 : 4.5, .022, -7, .7); rings.spawn(at, { color: perfect ? 0xffd040 : 0x9fd8ff, r: perfect ? 1 : .55, d: .35, quat: camera.quaternion }); const s = toScreen(at, camera); if (msg) pop(s.x, s.y - view.H * .07, msg, perfect ? '#ffd84a' : '#bfe4ff', view.H * (perfect ? .085 : .06));
  },
  update(dt, t) {
    this.updateSaber(dt); this.world(dt, t); this.t += dt; const s = this.state; if (s === 'select') { this.selecting(dt, t); return; } this.barMe.update(dt, this.hp / 5); this.barFoe.update(dt, this.ehp / this.max); const a = this.A, g = a.g, F = this.F; eSaber.visible = true; helper.visible = false;
    if (s === 'intro') {
      const T = this.t, k = clamp(T / 2.2, 0, 1), c = ease.inOut((T - .9) / 1.9); g.position.set(0, 0, lerp(-6.2, ENEMY_Z, ease.inOut(k))); g.rotation.y = 0; if (T > 1.7 && this.extend === 0) { sfx.clang(); noise(.4, { f: 600, f2: 2400, q: 1, vol: .3 }); } this.extend = ease.out((T - 1.7) / .35); camera.position.set(lerp(2.3, CAM.x, c), lerp(.7, CAM.y, c), lerp(-1.6, CAM.z, c)); _w.set(0, lerp(1.5, LOOK.y, c), lerp(g.position.z, LOOK.z, c * c)); camera.lookAt(_w);
      _h.set(.24, 1.0, g.position.z + .3); _d.copy(LOW_D); if (T > 1.7) { _h.copy(GUARD.h); _d.copy(GUARD.d); } this.eH.lerp(_h, 1 - Math.exp(-dt * 9)); this.eD.lerp(_d, 1 - Math.exp(-dt * 9)).normalize(); this.poseFoe(dt, t); if (T >= 3.2) { this.state = 'fight'; this.t = 0; this.cool = .7; g.position.z = ENEMY_Z; sfx.beep(true); tone(196, .8, { vol: .3, f2: 98 }); } return;
    }
    camera.position.copy(CAM); camera.position.x += Math.sin(t * .7) * .012; camera.position.y += Math.sin(t * 1.1) * .008 - this.flash * .05; _w.copy(LOOK); _w.x += clamp(this.eH.x, -.5, .5) * .08; camera.lookAt(_w);
    if (s === 'ko') { this.fall = ease.out((this.t - .25) / .7); this.extend = 1 - ease.out((this.t - .1) / .4); _h.set(.22, .6, g.position.z + .34); _d.copy(LOW_D); this.eH.lerp(_h, 1 - Math.exp(-dt * 6)); this.eD.lerp(_d, 1 - Math.exp(-dt * 6)).normalize(); this.poseFoe(dt, t); if (this.t > 2.6) this.finish(true); return; }
    if (s === 'over') { this.relax(dt); this.poseFoe(dt, t); return; }
    // ---- fight ----
    this.clock += dt; this.hitT -= dt; const dance = F.dance && !this.att && this.stagger <= 0 ? Math.sin(t * 1.7) * .14 * F.dance : 0; g.position.z = damp(g.position.z, this.stagger > 0 ? ENEMY_Z + .45 : ENEMY_Z, 7, dt); g.position.x = damp(g.position.x, dance, 5, dt);
    if (this.stagger > 0) { this.stagger -= dt; ghost.visible = false; this.relax(dt, true); this.playerAttack(true); if (this.stagger <= 0) { this.open = 0; this.cool = rand(...F.gap) * .7; } }
    else if (!this.att) { this.relax(dt); this.playerAttack(false); this.cool -= dt; if (this.cool <= 0) { if (!this.chain) this.chain = 1 + (this.lessons > 0 ? 0 : Math.random() * (F.chain + (this.phase > 1 ? 1 : 0)) | 0); this.nextAttack(!this.again); } }
    else this.strike(dt, t);
    if (this.state === 'fight') this.poseFoe(dt, t);
  },
  strike(dt, t) {
    const A = this.att, F = this.F; A.t += dt;
    if (A.phase === 'windup') {
      const k = clamp(A.t / A.wind, 0, 1); if (A.feint && k > .55) { A.feint = false; const o = F.pool.filter(q => q !== A.key); A.key = this.lastKey = pick(o); A.a = ATTACKS[A.key]; A.t = A.wind * .22; this.arc(); noise(.12, { f: 1600, vol: .25 }); pop(view.W / 2, view.H * .3, 'Feint!', '#ffb03a', view.H * .055); return; }
      poseAt(A.a, 0, _h, _d); const r = 1 - Math.exp(-dt * 9); this.eH.lerp(_h, r); this.eD.lerp(_d, r); if (this.eD.lengthSq() < .01) this.eD.copy(_d); this.eD.normalize(); gU.k.value = k * k * 1.4 + k * .4; gU.o.value = .12 + .4 * k; gU.c.value.setRGB(1, .3 - k * .2, .14 - k * .06);
      if (this.lessons > 0) { answerFor(A.key, _w); helper.visible = true; handFor(_w, _a); helper.position.copy(_a); dirToQuat(_w, helper.quaternion); helper.userData.power(1.1 + Math.sin(t * 9) * .4); }
      if (A.t >= A.wind) { A.phase = 'strike'; A.t = 0; noise(.25, { f: 700, f2: 2400, q: 1.2, vol: .3 }); }
      return;
    }
    const k0 = clamp((A.t - dt) / A.strike, 0, 1), k1 = clamp(A.t / A.strike, 0, 1); gU.o.value = .45 * (1 - k1);
    for (let i = 1; i <= 6; i++) {               // swept blade-against-blade test through the frame
      poseAt(A.a, lerp(k0, k1, i / 6), _h, _d); _ea.copy(_h).addScaledVector(_d, .1); _eb.copy(_h).addScaledVector(_d, BL + .1); this.bladeAt(i / 6, _pa, _pb); const r = segSeg(_pa, _pb, _ea, _eb), cross = Math.abs(_e.subVectors(_pb, _pa).normalize().dot(_d));
      if (r.d < .1 && cross < .92) { this.blocked(r.a.lerp(r.b, .5)); return; }
    }
    poseAt(A.a, k1, this.eH, this.eD); _a.copy(this.eH).addScaledVector(this.eD, .5); _b.copy(this.eH).addScaledVector(this.eD, BL + .08); eTrail.push(_a, _b, 1);
    if (k1 >= 1) {                                  // it landed
      this.hp = Math.max(0, this.hp - (F.heavy || 1)); this.hitsTaken++; this.combo = 0; this.flash = 1; sfx.boom(); buzz(260); fx.hit(1.7, { dir: [A.key === 'left' || A.key === 'diagL' ? 1 : A.key === 'overhead' ? 0 : -1, .7], stop: .08 }); pop(view.W / 2, view.H * .55, 'Ouch! ' + A.a.name[0].toUpperCase() + A.a.name.slice(1), '#ff7a7a', view.H * .06); this.att = null; this.chain = 0; this.again = false; ghost.visible = false; this.cool = rand(...F.gap) + .4; if (this.hp <= 0) this.finish(false);
    }
  },
  blocked(at) {
    const F = this.F, perfect = inp.speed > 250; this.blocks++; this.combo++; this.bestCombo = Math.max(this.bestCombo, this.combo); if (perfect) this.perfects++; if (this.lessons > 0) this.lessons--; this.eH.copy(_h); this.eD.copy(_d); this.att = null; ghost.visible = false; this.chain = Math.max(0, this.chain - 1);
    if (this.chain > 0 && !perfect) { this.clash(at, 'Blocked!'); this.again = true; this.cool = .1; S.x.kick(at.x * -8); return; }
    this.clash(at, perfect ? 'Perfect parry!' : 'Blocked!', perfect); this.chain = 0; this.again = false; this.open = perfect ? 2 : 1; this.stagger = F.stagger * (this.phase > 1 ? .9 : 1) + (perfect ? .7 : 0); S.y.kick(-9); S.z.kick(3); if (perfect) fx.slow(.35, .35);
  },
  relax(dt, st) {
    const z = this.A.g.position.z; if (st) STAG_H.set(.42, 1.0, z + .25); const h = st ? STAG_H : GUARD.h, d = st ? STAG_D : GUARD.d, r = 1 - Math.exp(-dt * 6); this.eH.lerp(h, r); this.eD.lerp(d, r); if (this.eD.lengthSq() < .01) this.eD.copy(d); this.eD.normalize(); _a.copy(this.eH).addScaledVector(this.eD, .5); _b.copy(this.eH).addScaledVector(this.eD, BL + .08); eTrail.push(_a, _b, 0); gU.o.value = Math.max(0, gU.o.value - dt * 2);
  },
  // your blade against their body (open while they stumble) or their guard (they parry)
  playerAttack(open) {
    if (inp.speed < 260 || this.hitT > 0) return; this.bladeAt(1, _pa, _pb); const g = this.A.g.position; _ea.set(g.x, .95, g.z); _eb.set(g.x, 1.75, g.z); const r = segSeg(_pa, _pb, _ea, _eb); if (r.d > .36) return; this.bladeAt(0, _a, _b); const mx = _pb.x - _b.x, my = _pb.y - _b.y;
    if (open && this.open > 0) {
      this.ehp--; this.open--; this.cuts++; this.hitT = .24; if (!this.open) { this.stagger = Math.min(this.stagger, .28); this.cool = rand(...this.F.gap); } const at = _w.copy(r.b); at.z += .2; const dir = Math.hypot(mx, my) > 1e-3 ? Math.atan2(my, mx) : 0; cutM.position.copy(at); cutM.quaternion.copy(camera.quaternion).multiply(_q.setFromAxisAngle(_e.set(0, 0, 1), dir)); cutM.scale.set(1.5, .2, 1); cutM.material.uniforms.k.value = 0; cutM.visible = true;
      sfx.cut(); sfx.boom(); tone(150, .25, { vol: .5, f2: 50 }); buzz(90); fx.hit(1.2, { dir: [Math.cos(dir), Math.sin(dir)], stop: .09 }); S.x.kick(Math.cos(dir) * 13); S.y.kick(-10); S.z.kick(-9); S.hx.kick(-9); S.hy.kick(Math.cos(dir) * 12); this.A.flash = .6; arena.pulse(.8); this.combo++; this.bestCombo = Math.max(this.bestCombo, this.combo);
      sparks.spawn(at, quality.high ? 44 : 18, ['#fff4c0', '#ffd84a', this.F.col], 5, .026, -5, .7); rings.spawn(at, { color: 0xffe0a0, r: .7, d: .3, quat: camera.quaternion }); const s = toScreen(at, camera); pop(s.x, s.y - view.H * .1, this.ehp <= 0 ? 'Finish!' : this.open ? 'Again!' : 'Strike!', '#ffd84a', view.H * .075);
      if (this.ehp <= 0) { this.state = 'ko'; this.t = 0; this.stagger = 0; ghost.visible = false; fx.slow(1.1, .25); sfx.cheer(); return; }
      if (this.F.boss && this.phase === 1 && this.ehp <= 4) { this.phase = 2; this.stagger = 0; this.open = 0; this.cool = 1.5; arena.anger(1); arena.pulse(1); noise(1.2, { f: 200, vol: .5 }); tone(60, 1.4, { vol: .5, f2: 34 }); fx.slow(.8, .3); this.bigT = 0; this.bigS = 'Eclipse!'; }
    } else if (!open) {                                                    // they parry a hasty attack
      this.eH.set(clamp(r.a.x * .6, -.3, .4), clamp(r.a.y, 1.0, 1.7) - .25, g.z + .42); this.eD.set(-my, Math.abs(mx) + .4, .25).normalize(); this.hitT = .4; this.clash(_w.copy(this.eH).addScaledVector(this.eD, .5), 'Parried'); this.combo = 0;
    }
  },
  finish(won) {
    this.state = 'over'; this.t = 0; this.won = won; ghost.visible = false; this.att = null; this.stagger = 0; won ? sfx.cheer() : sfx.buzzer(); this.stars = won ? 1 + (this.hitsTaken <= 2 ? 1 : 0) + (this.hitsTaken === 0 ? 1 : 0) : 0; const k = 'duel-' + this.F.id; if (this.stars > store.get(k)) store.set(k, this.stars);
    this.score = this.blocks * 20 + this.perfects * 80 + this.cuts * 60 + this.bestCombo * 15 + (won ? 1000 + this.foe * 400 + this.hp * 200 + Math.max(0, Math.round((90 - this.clock) * 5)) : 0); this.isBest = this.score > store.get('duel'); if (this.isBest) store.set('duel', this.score);
  },
  draw2d(t) {
    const { W, H } = view, s = this.state;
    if (s === 'select') { const cs = this.list(), f = FOES[this.sel]; plate(f.name, arena.theme.name, f.col, this.hop / .3, 0, .09); drawRoster(cs, this.sel, t); pill('Point at a rival and press A', .965, '#cfe0ff', .026); pointer('#ffffff'); return; }
    const F = this.F; hurt(this.flash * .9); if (s === 'intro') { const k = this.t; plate(F.name, F.sub + '  ·  ' + arena.theme.name, F.col, k / .4, (k - 2.4) / .4, .64); if (k > .7 && k < 2.6) pill('“' + F.word + '”', .9, '#ffffff', .036); return; }
    if (s !== 'over') { this.barMe.draw(W * .04, H * .085, W * .3, H * .032, 'You', '#4ab8ff', false, { pips: 5 }); this.barFoe.draw(W * .66, H * .085, W * .3, H * .032, F.name, F.col, true, { pips: this.max }); if (this.combo > 1) { text('×' + this.combo, W / 2, H * .075, H * .06, '#ffd84a', 'center', 800, H * .012); text('flow', W / 2, H * .125, H * .026, '#ffe9b0', 'center', 700, H * .006); } }
    if (s === 'fight') {
      if (this.t < .9) big('Fight!', this.t, '#ffd84a', .4, .16); if (this.bigS && (this.bigT += 1 / 60) < 1.6) big(this.bigS, this.bigT, '#ff8a8a', .4, .16); else this.bigS = '';
      if (this.stagger > 0 && this.open) pill(this.open > 1 ? 'Slash them twice!' : 'Slash them now!', .9, '#ffd84a', .046); else if (this.att && this.att.phase === 'windup' && (this.lessons > 0 || this.foe < 2)) pill(this.lessons > 0 ? 'Put your blade here: ' + this.att.a.name : 'Block ' + this.att.a.name, .9, '#ffc0b8', .042);
    }
    if (s === 'ko' && this.t > .7) { big('Victory!', this.t - .7, '#ffd84a', .3, .15); if (this.t > 1.2) pill('“' + F.bye + '”', .9, '#ffffff', .036); }
    if (s === 'over') verdict(this.won ? this.foe === FOES.length - 1 ? 'Champion!' : 'Victory' : 'Defeated', this.won ? this.stars : null, [['Score', this.score], ['Blocks', this.blocks], ['Perfect parries', this.perfects], ['Longest flow', this.bestCombo]], this.isBest, this.won ? F.col : '#8fb0d6', this.t, this.won ? this.foe < FOES.length - 1 ? 'A · next rival      B · back' : 'A · continue      B · back' : 'A · try again      B · back');
  }
};
glow(Duel, { strength: .32, radius: .5, threshold: .96, vignette: .4, sat: 1.12, contrast: 1.05 });
