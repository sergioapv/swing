// Saber Duel: your saber copies the phone 1:1. Nobody takes turns: the rival guards against your real blade, strikes when they see an opening,
// ripostes, circles and steps in and out. Any swing that gets past their blade counts, also in the middle of their own attack.
// Five rivals, each on their own terrace above the clouds.
import { THREE, view, ctx, inp, sfx, buzz, go, games, text, rrect, pop, toScreen, Particles, pointer, fx, padSound,
  store, clamp, lerp, rand, pick, AC, master, audio, tone, noise, quality } from './core.js?v=43';
import { makeSaber, segSeg, Hum, Trail } from './saber.js?v=43';
import { makeArena, FightMusic } from './arena.js?v=43';
import { glow, Rings, dot } from './look.js?v=43';
import { loadModel } from './assets.js?v=43';
import { surface } from './surface.js?v=43';
import { Actor, warm, ease, damp } from './fighter.js?v=43';
import { Bar, hurt, plate, big, pill, roster, over, drawRoster, verdict } from './fightui.js?v=43';

const BLUE = 0x3fb4ff, RED = 0xff2a2a;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const HAND0 = V(.06, 1.1, -.05);
const WHITE = new THREE.Color(0xffffff);
const HP = 8;                           // your strength
const BL = 1.22;                       // blade length
const ENEMY_Z = -1.85;
// read: how often they see your swing coming · track: how fast the guard moves · aggr: eagerness (attacks per second, roughly) · press: how much each block costs you · rip: chance to strike straight back after a parry
// combo: chance to keep attacking · smart: chance to aim where your blade is not · wind: seconds of warning · strike: seconds the blow takes · open: seconds they stand open after a perfect parry
const FOES = [
  { id: 'rusty', name: 'Rusty', sub: 'Practice robot', col: '#ff9a3a', blade: 0xff8a2a, hp: 9, read: 0.36, track: 6, press: 0.1, aggr: 0.5, rip: .12, combo: .12, smart: 0, wind: 1.0, strike: .28, open: 1.5, pool: ['overhead', 'left', 'right'], two: true, word: 'BZZT. TRAINING PROGRAM: GENTLE.', bye: 'PROGRAM COMPLETE. NICE MOVES.' },
  { id: 'mira', name: 'Mira', sub: 'Never stands still', col: '#2ad0b8', blade: 0x2affc8, hp: 12, read: 0.58, track: 10, press: 0.2, aggr: 1.0, rip: .3, combo: .45, smart: .25, wind: .62, strike: .2, open: 1.15, pool: ['left', 'right', 'stab', 'diagL', 'diagR'], dance: 1, word: 'Two at a time. Keep up!', bye: 'You kept up! Again tomorrow?' },
  { id: 'brumble', name: 'Brumble', sub: 'Gentle giant', col: '#8ad048', blade: 0x8aff3a, hp: 13, read: 0.55, track: 7, press: 0.3, aggr: 0.85, rip: .25, combo: .35, smart: .25, wind: .82, strike: .2, open: 1.2, pool: ['overhead', 'diagL', 'diagR', 'low'], two: true, heavy: 2, word: 'My strikes hurt twice as much. Sorry!', bye: 'Well fought! Have a flower.' },
  { id: 'saffron', name: 'Saffron', sub: 'Sky captain', col: '#ffb02a', blade: 0xffc02a, hp: 15, read: 0.66, track: 11, press: 0.24, aggr: 1.1, rip: .4, combo: .5, smart: .45, wind: .6, strike: .18, open: 1.05, pool: ['overhead', 'left', 'right', 'diagL', 'diagR', 'stab', 'low'], feint: .35, dance: .6, word: 'Watch closely. I change my mind.', bye: 'The sky is yours, champion.' },
  { id: 'regent', name: 'The Moon Regent', sub: 'Has never lost', col: '#b48aff', blade: 0xa86aff, hp: 13, read: 0.68, track: 13, press: 0.24, aggr: 1.1, rip: .45, combo: .55, smart: .65, wind: .54, strike: .17, open: 1, pool: ['overhead', 'left', 'right', 'diagL', 'diagR', 'stab', 'low'], feint: .2, two: true, boss: true, word: 'The night does not hurry.', bye: 'Then the moon is yours.' }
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
      'There are no turns. Swing at them whenever you see a gap, from any side.',
      'They guard against your blade. Change direction or push until their guard breaks. Wild flailing only grazes them.',
      'A red arc is a strike coming: put your blade across it, or hit them first.',
      'Only blocking wears your guard down (the thin bar). Strike back, or meet a strike with a swing for a perfect parry.'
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
    Object.assign(this, { state: 'select', t: 0, hp: HP, ehp: 5, att: null, stagger: 0, flash: 0, fall: 0, blocks: 0, combo: 0, lunge: 0, ang: 0, angT: 0, tz: 0, extend: 1, hitT: 0, parryT: 0, sel: Math.min(this.foe || 0, this.unlocked()) });
    for (const k in S) S[k].x = S[k].v = 0; ghost.visible = helper.visible = false; arena.turn(0, 0); sparks.clear(); trail.reset(); eTrail.reset(); this.show(this.sel);
  },
  unlocked() { let n = 0; while (n < FOES.length - 1 && store.get('duel-' + FOES[n].id)) n++; return n; },
  list() { const u = this.unlocked(); return roster(FOES.map((f, i) => ({ name: f.name, sub: f.sub, col: f.col, locked: i > u, done: store.get('duel-' + f.id) }))); },
  show(i) { this.sel = i; const f = FOES[i]; arena.turn(0, 0); arena.set(i); for (const q of FOES) { const a = actor(q.id); if (a) { a.g.visible = q === f; a.fresh = true; } } eSaber.userData.color(f.blade); eTrail.color(f.blade); foeL.color.set(f.blade).lerp(WHITE, .3); this.hop = 0; },
  start(i) {
    this.foe = i; const F = this.F = FOES[i]; if (!actor(F.id)) return; this.show(i); this.A = actor(F.id);
    Object.assign(this, { state: 'intro', t: 0, hp: HP, ehp: F.hp, max: F.hp, att: null, stagger: 0, flash: 0, fall: 0, urge: 0, tired: 0, soft: 0, rec: 0, hurtT: 0, mis: 0, parrying: 0, dead: 0, clashT: 0, away: 0, swinging: false, run: 0, spam: 0, wary: 0, lastS: 0, soon: 0, hist: [], mine: 0, lunge: 0, ang: 0, angT: 0, angV: 0, angN: 1.5, tz: 0, push: 0, breaks: 0, blocks: 0, perfects: 0, hitsTaken: 0, combo: 0, bestCombo: 0, cuts: 0, parryT: 0, phase: 1, extend: 0, clock: 0, lessons: i ? 0 : 3, hitT: 0 });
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
    this.qPrev.copy(this.qCur); this.qCur.copy(inp.q); const f = _d.set(0, 0, -1).applyQuaternion(this.qCur); this.hPrev.copy(this.hCur); handFor(f, this.hCur); this.hCur.z -= this.lunge * .2;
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
  // ---------- the duel: everything below runs at the same time for both of you ----------
  fight(dt, t) {
    const F = this.F, g = this.A.g, hot = this.phase > 1 ? 1.25 : 1; for (const k of ['stagger', 'soft', 'rec', 'hurtT', 'mis', 'parrying', 'dead', 'clashT', 'away', 'hitT']) this[k] = Math.max(0, this[k] - dt);
    this.clock += dt; this.tired = Math.max(0, this.tired - dt * .16); this.spam = Math.max(0, this.spam - dt * .9); this.mine = Math.max(0, this.mine - dt * .13); this.wary = Math.max(0, this.wary - dt * .45);
    this.sense(dt); this.travel(dt, t);
    const A = this.att, open = this.stagger > 0;
    // distance: in to fight, out to breathe
    const R_ = open ? -1.5 : this.away > 0 ? -2.35 : A ? (A.phase === 'strike' ? -1.62 : -1.8) : -1.66 - (.5 + .5 * Math.sin(t * (F.dance ? 1.9 : 1.1))) * .2, side = A || open ? 0 : Math.sin(t * .9 + Math.sin(t * .37) * 2) * (F.dance ? .26 : .13);
    g.position.z = damp(g.position.z, R_, A && A.phase === 'strike' || this.away > 0 ? 12 : 6, dt); g.position.x = damp(g.position.x, side, 4, dt); this.lunge = damp(this.lunge, inp.speed > 260 && !open ? 1 : inp.speed > 260 ? .7 : 0, inp.speed > 260 ? 16 : 5, dt);
    if (A && this.spam > 1.2) this.parrying = 0;              // flailing doesn't scare them off
    if (A) this.strike(dt, t);
    else {
      ghost.visible = false;
      if (open) this.relax(dt, true); else this.guard(dt, t);
      if (!open && !this.hurtT && !this.rec) {              // looking for an opening
        this.soon = Math.max(0, this.soon - dt); const f = _d.set(0, 0, -1).applyQuaternion(this.qCur), wide = clamp((Math.abs(f.x) - .45) * 2, 0, 1) + clamp((-f.y - .25) * 2, 0, 1);
        if (!this.away) this.urge += dt * F.aggr * hot * (this.lessons > 0 ? 1.1 : 1 + wide * .7) * (1 + Math.max(0, this.spam - 1) * .5) * rand(.5, 1.5); if (this.urge > 1 || this.soon && this.soon < .03) this.attack(this.soon > 0);
      }
    }
    if (this.state === 'fight') this.myBlade();
  },
  // read your blade: when a new swing starts, do they see it coming?
  sense(dt) {
    this.bladeAt(0, _pa, _pb); _a.copy(_pb); this.bladeAt(1, _pa, _pb); const vx = _pb.x - _a.x, vy = _pb.y - _a.y, l = Math.hypot(vx, vy) || 1, sp = inp.speed, F = this.F; this.vx = vx / l; this.vy = vy / l;
    const H = this.hist; H.push([this.clock, _pa.x, _pa.y, _pa.z, _pb.x, _pb.y, _pb.z]); while (H.length > 2 && H[1][0] < this.clock - .13) H.shift();
    const turn = this.swinging && this.vx * this.sx + this.vy * this.sy < -.3; if (sp < 170) this.swinging = false;
    if (sp > 240 && (!this.swinging || turn)) {
      const same = this.lx !== undefined && this.vx * this.lx + this.vy * this.ly > .6; this.swinging = true; this.spam = Math.min(3, this.spam + (this.clock - this.lastS < .45 ? 1 : 0)); this.lastS = this.clock; this.sx = this.lx = this.vx; this.sy = this.ly = this.vy; if (this.stagger > 0 || (this.att && this.att.phase === 'strike')) return;
      const p = F.read * (this.phase > 1 ? 1.1 : 1) + (same ? .2 : -.06) + this.wary + Math.max(0, this.spam - .5) * .24 - this.tired * .3 - (this.spam > 1.2 ? 0 : (this.soft > 0 ? .35 : 0) + (this.att ? .22 : 0) + (this.hurtT > 0 ? .2 : 0));
      if (Math.random() < p) { this.parrying = .32; this.mis = 0; } else { this.mis = .3; this.parrying = 0; }
    }
  },
  // their blade follows yours; a swing they read is met, a swing they misread finds a gap
  guard(dt, t) {
    const F = this.F, z = this.A.g.position.z, H = this.hist[0]; let r = F.track * (1 - this.tired * .35); _pa.set(H[1], H[2], H[3]); _pb.set(H[4], H[5], H[6]); const f = _e.subVectors(_pb, _pa).normalize();
    if (this.parrying > 0) {
      this.bladeAt(1, _pa, _pb); _e.subVectors(_pb, _pa).normalize(); _w.copy(_pa).lerp(_pb, .78); _w.x += this.vx * .1; _w.y += this.vy * .1; _w.x = clamp(_w.x, -.7, .7); _w.y = clamp(_w.y, .7, 2); _w.z = lerp(_w.z, z + .3, .35);       // where the blades should meet
      _d.set(-_e.y, _e.x, 0); if (_d.lengthSq() < .02) _d.set(-this.vy, this.vx, 0); if (_d.y < 0) _d.negate(); _d.normalize(); _d.z = .15; _d.normalize(); _h.copy(_w).addScaledVector(_d, -.62); _h.set(clamp(_h.x, -.5, .5), clamp(_h.y, .8, 1.7), clamp(_h.z, z + .24, z + .5)); r = 26;
    } else if (this.mis > 0) { _h.set(clamp(-this.sx * .4, -.42, .42), 1.05 + (this.sy < 0 ? -.12 : .1), z + .36); _d.set(-this.sx * .9, this.sy < 0 ? -.1 : .5, .35).normalize(); r = 13; }
    else { const k = Math.sin(t * (F.dance ? 3.1 : 1.8)); _h.set(.16 + clamp(f.x, -.7, .7) * .34, 1.16 + clamp(f.y, -.4, .8) * .2 + k * .03, z + .36); _d.set(-.12 + f.x * .35 + k * .1, .92, .3).normalize(); }
    if (this.rec > 0) r = 5; const q = 1 - Math.exp(-dt * r); this.eH.lerp(_h, q); this.eD.lerp(_d, q); if (this.eD.lengthSq() < .01) this.eD.copy(_d); this.eD.normalize(); _a.copy(this.eH).addScaledVector(this.eD, .5); _b.copy(this.eH).addScaledVector(this.eD, BL + .08); eTrail.push(_a, _b, this.parrying > 0 ? .5 : 0);
  },
  // the two of you circle and drive each other across the terrace: the terrace moves, so your blade stays exactly where your hand is
  travel(dt, t) {
    this.angN -= dt; if (this.angN < 0) { this.angN = rand(1.4, 3.2); this.angT = clamp(this.angT + rand(-.5, .5) * (this.F.dance ? 1.3 : 1), -.62, .62); }
    const a0 = this.ang, z0 = this.tz; this.angV = damp(this.angV, clamp((this.angT - this.ang) * 1.4, -.45, .45), 3, dt); this.ang += this.angV * dt; this.push *= Math.exp(-dt * 4); this.tz = clamp(this.tz + this.push * dt - this.tz * dt * .12, -1.1, 1.3); arena.turn(this.ang, this.tz);
    const c = Math.cos(this.ang - a0), s_ = Math.sin(this.ang - a0), cz = -1.2 + z0; for (const f of this.A.feet) for (const p of [f.p, f.from]) { const x = p.x, z = p.z - cz; p.x = x * c + z * s_; p.z = -x * s_ + z * c + cz + this.tz - z0; }       // planted feet stay on their stone
  },
  // your blade against theirs and against their body
  myBlade() {
    const g = this.A.g.position, A = this.att, sp = inp.speed, up = this.stagger <= 0; if (sp < 150) return;
    for (let i = 1; i <= 5; i++) {
      this.bladeAt(i / 5, _pa, _pb);
      if (up && !this.mis && this.clashT <= 0 && !(A && A.phase === 'strike')) { _ea.copy(this.eH).addScaledVector(this.eD, .1); _eb.copy(this.eH).addScaledVector(this.eD, BL + .1); const r = segSeg(_pa, _pb, _ea, _eb); if (r.d < .1) { this.parried(r.a.lerp(r.b, .5)); return; } }
      if (sp > 260 && this.hitT <= 0 && this.dead <= 0) { _ea.set(g.x, .9, g.z); _eb.set(g.x, 1.76, g.z); const r = segSeg(_pa, _pb, _ea, _eb); if (r.d < .36) { this.land(r.b); return; } }
    }
  },
  parried(at) {                               // blade on blade: they hold, but every blow tires the guard
    const F = this.F, hard = clamp((inp.speed - 200) / 700, 0, 1); this.clashT = .17; this.dead = .2; this.run = 0; this.tired += (.16 + hard * .2) / (1 + this.spam * .6); this.clash(_w.copy(at), hard > .55 ? 'Clash!' : '', false, .5 + hard * .5); S.x.kick(this.vx * 6 * (1 + hard)); this.eH.x += this.vx * .1 * (1 + hard); this.eH.y += this.vy * .07; this.eD.x += this.vx * .35 * (1 + hard); this.eD.normalize(); this.parrying = 0; this.push += .5 + hard;
    if (this.tired >= 1) { this.tired = 0; this.breaks++; this.att = null; ghost.visible = false; this.stagger = F.open; this.urge = 0; S.y.kick(-10); S.z.kick(-6); fx.slow(.3, .4); this.clash(at, 'Guard broken!', true); }
    else if (!this.att && this.lessons <= 0 && Math.random() < F.rip * (1 + this.spam * .35)) this.soon = .16;
  },
  land(p) {                                   // a clean hit, any time
    const F = this.F, A = this.att, wildS = this.spam > 1.2, counter = !!A && !wildS, at = _w.copy(p), n = Math.min(this.ehp, wildS ? .5 : counter ? 2 : 1); at.z += .2; this.ehp -= n; this.cuts++; this.run++; if (!wildS) this.mine = Math.max(0, this.mine - .2); this.hitT = this.stagger > 0 ? .3 : .42; this.hurtT = .26; this.wary = Math.min(.75, this.wary + F.read * .8); this.combo++; this.bestCombo = Math.max(this.bestCombo, this.combo); this.urge = Math.min(this.urge, .35); this.push += 2.2; if (this.stagger > 0) this.stagger = Math.max(.12, this.stagger - .3);
    if (A && !wildS && !(A.phase === 'strike' && A.t > A.strike * .5)) { this.att = null; ghost.visible = false; } if (this.stagger < .2 && (this.run >= (this.foe ? 2 : 3) || Math.random() < F.read * .7)) { this.away = .75; this.run = 0; this.urge = Math.max(this.urge, F.rip + .3); }
    const dir = Math.atan2(this.vy, this.vx); cutM.position.copy(at); cutM.quaternion.copy(camera.quaternion).multiply(_q.setFromAxisAngle(_e.set(0, 0, 1), dir)); cutM.scale.set(1.5, .2, 1); cutM.material.uniforms.k.value = 0; cutM.visible = true;
    sfx.cut(); sfx.boom(); tone(150, .25, { vol: .5, f2: 50 }); buzz(90); fx.hit(counter ? 1.4 : 1, { dir: [this.vx, this.vy], stop: counter ? .1 : .06 }); S.x.kick(this.vx * 13); S.y.kick(-10); S.z.kick(-9); S.hx.kick(-9); S.hy.kick(this.vx * 12); this.A.flash = .6; arena.pulse(.8);
    sparks.spawn(at, quality.high ? 44 : 18, ['#fff4c0', '#ffd84a', F.col], 5, .026, -5, .7); rings.spawn(at, { color: 0xffe0a0, r: .7, d: .3, quat: camera.quaternion }); const q = toScreen(at, camera); pop(q.x, q.y - view.H * .1, this.ehp <= 0 ? 'Finish!' : wildS ? 'Graze' : counter ? 'Counter!' : ['Hit!', 'Hit!', 'Double!', 'Triple!'][Math.min(this.run || 3, 3)], '#ffd84a', view.H * (counter ? .085 : wildS ? .045 : .07));
    if (this.ehp <= 0) { this.state = 'ko'; this.t = 0; this.stagger = 0; this.att = null; ghost.visible = false; fx.slow(1.1, .25); sfx.cheer(); return; }
    if (F.boss && this.phase === 1 && this.ehp <= F.hp / 2) { this.phase = 2; this.stagger = 0; this.away = 1.4; this.att = null; ghost.visible = false; arena.anger(1); arena.pulse(1); noise(1.2, { f: 200, vol: .5 }); tone(60, 1.4, { vol: .5, f2: 34 }); fx.slow(.8, .3); this.bigT = 0; this.bigS = 'Eclipse!'; }
  },
  attack(fast) {
    const F = this.F, learn = this.lessons > 0, pool = learn ? [['overhead', 'left', 'right'][3 - this.lessons]] : F.pool.filter(k => k !== this.lastKey); let key = pick(pool);
    if (!learn && Math.random() < F.smart) { const f = _w.set(0, 0, -1).applyQuaternion(this.qCur); let b = 9; for (const k of pool) { const d = f.dot(ANSWERS[k]) + rand(0, .25); if (d < b) { b = d; key = k; } } }      // where your blade is not
    this.lastKey = key; this.urge = rand(-.25, .15); this.soon = 0; this.mis = 0;
    this.att = { a: ATTACKS[key], key, phase: 'windup', t: 0, wind: learn ? 1.6 : F.wind * (this.phase > 1 ? .88 : 1) * (fast ? .72 : rand(.9, 1.15)), strike: F.strike, feint: !fast && !learn && Math.random() < (F.feint || 0), oH: V(), oD: V() }; this.arc(); tone(150, this.att.wind, { type: 'sawtooth', vol: .05, f2: 420 });
  },
  arc() {                                     // ghost arc of the strike path
    const pos = ghostGeo.attributes.position.array; for (let i = 0; i < GN; i++) { poseAt(this.att.a, i / (GN - 1), _h, _d); _a.copy(_h).addScaledVector(_d, .1); _b.copy(_h).addScaledVector(_d, BL + .1); pos.set([_a.x, _a.y, _a.z, _b.x, _b.y, _b.z], i * 6); } ghostGeo.attributes.position.needsUpdate = true; ghost.visible = true;
  },
  clash(at, msg, perfect, k = 1) {
    sfx.clang(); noise(.12, { f: 5200, type: 'highpass', vol: .5 * k }); tone(perfect ? 2640 : 2200, perfect ? .7 : .25, { vol: .12, f2: perfect ? 2600 : 1400 }); if (perfect) tone(1320, .8, { vol: .14 }); buzz(perfect ? 120 : 70); padSound(0, { f: 1800, f2: 600, d: .12, vol: .5, type: 'triangle' });
    fx.hit(perfect ? 1.3 : .8 * k, { dir: [Math.sign(at.x) * .6, .3], stop: perfect ? .1 : .03 * k }); this.parryT = perfect ? 1 : .6 * k; arena.pulse(perfect ? 1 : .5); flare.position.copy(at); flare.material.color.set(perfect ? 0xffd86a : 0xcfe8ff).multiplyScalar(1.4); flare.userData.t = 0; flare.visible = true;
    sparks.spawn(at, (quality.high ? 46 : 20) * k | 0, perfect ? ['#ffffff', '#ffd84a', '#ffb03a'] : ['#ffffff', '#ffe08a', '#9fd0ff', this.F.col], perfect ? 6 : 4.5, .022, -7, .7); rings.spawn(at, { color: perfect ? 0xffd040 : 0x9fd8ff, r: perfect ? 1 : .55, d: .35, quat: camera.quaternion }); const s = toScreen(at, camera); if (msg) pop(s.x, s.y - view.H * .07, msg, perfect ? '#ffd84a' : '#bfe4ff', view.H * (perfect ? .085 : .06));
  },
  update(dt, t) {
    this.updateSaber(dt); this.world(dt, t); this.t += dt; const s = this.state; if (s === 'select') { this.selecting(dt, t); return; } this.barMe.update(dt, this.hp / HP); this.barFoe.update(dt, this.ehp / this.max); const a = this.A, g = a.g, F = this.F; eSaber.visible = true; helper.visible = false;
    if (s === 'intro') {
      const T = this.t, k = clamp(T / 2.2, 0, 1), c = ease.inOut((T - .9) / 1.9); g.position.set(0, 0, lerp(-6.2, ENEMY_Z, ease.inOut(k))); g.rotation.y = 0; if (T > 1.7 && this.extend === 0) { sfx.clang(); noise(.4, { f: 600, f2: 2400, q: 1, vol: .3 }); } this.extend = ease.out((T - 1.7) / .35); camera.position.set(lerp(2.3, CAM.x, c), lerp(.7, CAM.y, c), lerp(-1.6, CAM.z, c)); _w.set(0, lerp(1.5, LOOK.y, c), lerp(g.position.z, LOOK.z, c * c)); camera.lookAt(_w);
      _h.set(.24, 1.0, g.position.z + .3); _d.copy(LOW_D); if (T > 1.7) { _h.copy(GUARD.h); _d.copy(GUARD.d); } this.eH.lerp(_h, 1 - Math.exp(-dt * 9)); this.eD.lerp(_d, 1 - Math.exp(-dt * 9)).normalize(); this.poseFoe(dt, t); if (T >= 3.2) { this.state = 'fight'; this.t = 0; g.position.z = ENEMY_Z; sfx.beep(true); tone(196, .8, { vol: .3, f2: 98 }); } return;
    }
    camera.position.copy(CAM); camera.position.x += Math.sin(t * .7) * .012; camera.position.y += Math.sin(t * 1.1) * .008 - this.flash * .05 - Math.abs(Math.sin(this.tz * 5 + this.ang * 6)) * .02; camera.position.z -= this.lunge * .2; _w.copy(LOOK); _w.x += clamp(this.eH.x, -.5, .5) * .08 + g.position.x * .3; camera.lookAt(_w); camera.rotateZ(clamp(this.angV, -1, 1) * .035);
    if (s === 'ko') { this.fall = ease.out((this.t - .25) / .7); this.extend = 1 - ease.out((this.t - .1) / .4); _h.set(.22, .6, g.position.z + .34); _d.copy(LOW_D); this.eH.lerp(_h, 1 - Math.exp(-dt * 6)); this.eD.lerp(_d, 1 - Math.exp(-dt * 6)).normalize(); this.poseFoe(dt, t); if (this.t > 2.6) this.finish(true); return; }
    if (s === 'over') { this.relax(dt); this.poseFoe(dt, t); return; }
    this.fight(dt, t);
    if (this.state === 'fight') this.poseFoe(dt, t);
  },
  strike(dt, t) {
    const A = this.att, F = this.F; A.t += dt;
    if (A.phase === 'windup') {
      const k = clamp(A.t / A.wind, 0, 1); if (A.feint && k > .5) { A.feint = false; const o = F.pool.filter(q => q !== A.key); A.key = this.lastKey = pick(o); A.a = ATTACKS[A.key]; A.t = A.wind * .3; this.arc(); noise(.12, { f: 1600, vol: .25 }); pop(view.W / 2, view.H * .3, 'Feint!', '#ffb03a', view.H * .055); return; }
      if (this.parrying > 0) { this.guard(dt, t); A.t -= dt * .5; return; }                  // they break off to save themselves
      poseAt(A.a, 0, _h, _d); const r = 1 - Math.exp(-dt * Math.max(9, 5.5 / A.wind)); this.eH.lerp(_h, r); this.eD.lerp(_d, r); if (this.eD.lengthSq() < .01) this.eD.copy(_d); this.eD.normalize(); gU.k.value = k * k * 1.4 + k * .4; gU.o.value = (.12 + .4 * k) * (this.lessons > 0 ? 1.2 : [1, .8, .8, .6, .5][this.foe]); gU.c.value.setRGB(1, .3 - k * .2, .14 - k * .06);
      if (this.lessons > 0) { answerFor(A.key, _w); helper.visible = true; handFor(_w, _a); helper.position.copy(_a); dirToQuat(_w, helper.quaternion); helper.userData.power(1.1 + Math.sin(t * 9) * .4); }
      if (A.t >= A.wind) { A.phase = 'strike'; A.t = 0; A.oH.subVectors(this.eH, _h); A.oD.subVectors(this.eD, _d); noise(.25, { f: 700, f2: 2400, q: 1.2, vol: .3 }); }
      return;
    }
    const k0 = clamp((A.t - dt) / A.strike, 0, 1), k1 = clamp(A.t / A.strike, 0, 1); gU.o.value = .45 * (1 - k1);
    for (let i = 1; i <= 6; i++) {               // swept blade-against-blade test through the frame
      const kk = lerp(k0, k1, i / 6); poseAt(A.a, kk, _h, _d); _h.addScaledVector(A.oH, 1 - kk); _d.addScaledVector(A.oD, 1 - kk).normalize(); _ea.copy(_h).addScaledVector(_d, .1); _eb.copy(_h).addScaledVector(_d, BL + .1); this.bladeAt(i / 6, _pa, _pb); const r = segSeg(_pa, _pb, _ea, _eb), cross = Math.abs(_e.subVectors(_pb, _pa).normalize().dot(_d));
      if (r.d < .1 && cross < .92) { this.blocked(r.a.lerp(r.b, .5)); return; }
    }
    poseAt(A.a, k1, this.eH, this.eD); this.eH.addScaledVector(A.oH, 1 - k1); this.eD.addScaledVector(A.oD, 1 - k1).normalize(); _a.copy(this.eH).addScaledVector(this.eD, .5); _b.copy(this.eH).addScaledVector(this.eD, BL + .08); eTrail.push(_a, _b, 1);
    if (k1 >= 1) {                                  // it landed
      this.hp = Math.max(0, this.hp - (F.heavy || 1)); this.hitsTaken++; this.combo = 0; this.flash = 1; sfx.boom(); buzz(260); fx.hit(1.7, { dir: [A.key === 'left' || A.key === 'diagL' ? 1 : A.key === 'overhead' ? 0 : -1, .7], stop: .08 }); pop(view.W / 2, view.H * .55, 'Ouch! ' + A.a.name[0].toUpperCase() + A.a.name.slice(1), '#ff7a7a', view.H * .06); this.att = null; ghost.visible = false; this.push -= 2.4; this.run = 0; if (this.hp <= 0) this.finish(false); else if (this.lessons <= 0 && Math.random() < F.combo * .6) this.soon = .3;
    }
  },
  blocked(at) {
    const F = this.F, perfect = inp.speed > 250 && this.spam < 1.3; this.blocks++; this.combo++; this.bestCombo = Math.max(this.bestCombo, this.combo); if (perfect) this.perfects++; if (this.lessons > 0) this.lessons--; this.eH.copy(_h); this.eD.copy(_d); this.att = null; ghost.visible = false; this.clashT = .2; this.dead = perfect ? .1 : .16; this.clash(at, perfect ? 'Perfect parry!' : 'Blocked!', perfect);
    if (perfect) { this.stagger = F.open; this.tired = this.mine = 0; this.push += 1.6; S.y.kick(-9); S.z.kick(3); fx.slow(.3, .4); return; }
    this.rec = .26; this.soft = .6; this.tired += .08; this.mine += F.press;
    if (this.mine >= 1) { this.mine = 0; this.hp = Math.max(0, this.hp - (F.heavy || 1)); this.hitsTaken++; this.combo = 0; this.flash = 1; this.push -= 2; sfx.boom(); buzz(260); fx.hit(1.5, { dir: [0, .8], stop: .08 }); pop(view.W / 2, view.H * .55, 'Your guard broke!', '#ff7a7a', view.H * .06); if (this.hp <= 0) { this.finish(false); return; } } S.x.kick(at.x * -8); this.eD.z -= .5; this.eD.normalize(); this.eH.z -= .12; if (this.lessons <= 0 && Math.random() < F.combo) this.soon = .34;       // they may simply keep coming
  },
  relax(dt, st) {
    const z = this.A.g.position.z; if (st) STAG_H.set(.42, 1.0, z + .25); const h = st ? STAG_H : GUARD.h, d = st ? STAG_D : GUARD.d, r = 1 - Math.exp(-dt * 6); this.eH.lerp(h, r); this.eD.lerp(d, r); if (this.eD.lengthSq() < .01) this.eD.copy(d); this.eD.normalize(); _a.copy(this.eH).addScaledVector(this.eD, .5); _b.copy(this.eH).addScaledVector(this.eD, BL + .08); eTrail.push(_a, _b, 0); gU.o.value = Math.max(0, gU.o.value - dt * 2);
  },
  finish(won) {
    this.state = 'over'; this.t = 0; this.won = won; ghost.visible = false; this.att = null; this.stagger = 0; this.lunge = 0; won ? sfx.cheer() : sfx.buzzer(); this.stars = won ? 1 + (this.hitsTaken <= 3 ? 1 : 0) + (this.hitsTaken <= 1 ? 1 : 0) : 0; const k = 'duel-' + this.F.id; if (this.stars > store.get(k)) store.set(k, this.stars);
    this.score = this.blocks * 20 + this.perfects * 80 + this.cuts * 60 + this.bestCombo * 15 + (won ? 1000 + this.foe * 400 + this.hp * 200 + Math.max(0, Math.round((90 - this.clock) * 5)) : 0); this.isBest = this.score > store.get('duel'); if (this.isBest) store.set('duel', this.score);
  },
  draw2d(t) {
    const { W, H } = view, s = this.state;
    if (s === 'select') { const cs = this.list(), f = FOES[this.sel]; plate(f.name, arena.theme.name, f.col, this.hop / .3, 0, .09); drawRoster(cs, this.sel, t); pill('Point at a rival and press A', .965, '#cfe0ff', .026); pointer('#ffffff'); return; }
    const F = this.F; hurt(this.flash * .9); if (s === 'intro') { const k = this.t; plate(F.name, F.sub + '  ·  ' + arena.theme.name, F.col, k / .4, (k - 2.4) / .4, .64); if (k > .7 && k < 2.6) pill('“' + F.word + '”', .9, '#ffffff', .036); return; }
    if (s !== 'over') { this.barMe.draw(W * .04, H * .085, W * .3, H * .032, 'You', '#4ab8ff', false, { pips: HP }); this.barFoe.draw(W * .66, H * .085, W * .3, H * .032, F.name, F.col, true, { pips: this.max }); if (this.combo > 1) { text('×' + this.combo, W / 2, H * .075, H * .06, '#ffd84a', 'center', 800, H * .012); text('flow', W / 2, H * .125, H * .026, '#ffe9b0', 'center', 700, H * .006); } }
    if (s === 'fight') {
      if (this.t < .9) big('Fight!', this.t, '#ffd84a', .4, .16); if (this.bigS && (this.bigT += Math.min(.1, Math.max(0, t - (this.bigAt || t))), this.bigAt = t, this.bigT) < 1.6) big(this.bigS, this.bigT, '#ff8a8a', .4, .16); else this.bigS = '';
      const { W: w_, H: h_ } = view, x = w_ * .66, y = h_ * .118; { const m = clamp(1 - this.mine, 0, 1); ctx.fillStyle = 'rgba(10,12,30,.6)'; rrect(w_ * .04, y, w_ * .3, h_ * .012, h_ * .006); ctx.fill(); ctx.fillStyle = m < .35 ? '#ff7a6a' : '#dfe8ff'; if (m > .02) { rrect(w_ * .04, y, w_ * .3 * m, h_ * .012, h_ * .006); ctx.fill(); } } ctx.fillStyle = 'rgba(10,12,30,.6)'; rrect(x, y, w_ * .3, h_ * .012, h_ * .006); ctx.fill(); ctx.fillStyle = this.stagger > 0 ? '#ffd84a' : '#dfe8ff'; const gk = this.stagger > 0 ? 1 : clamp(1 - this.tired, 0, 1); if (gk > .02) { rrect(x + w_ * .3 * (1 - gk), y, w_ * .3 * gk, h_ * .012, h_ * .006); ctx.fill(); }       // their guard
      if (this.stagger > 0) pill('Wide open!', .9, '#ffd84a', .046); else if (this.att && this.att.phase === 'windup' && this.lessons > 0) pill('Put your blade here: ' + this.att.a.name, .9, '#ffc0b8', .042); else if (this.foe === 0 && this.clock > 2 && !this.cuts && !this.att) pill('Swing at them! You don’t have to wait', .9, '#ffd84a', .04);
    }
    if (s === 'ko' && this.t > .7) { big('Victory!', this.t - .7, '#ffd84a', .3, .15); if (this.t > 1.2) pill('“' + F.bye + '”', .9, '#ffffff', .036); }
    if (s === 'over') verdict(this.won ? this.foe === FOES.length - 1 ? 'Champion!' : 'Victory' : 'Defeated', this.won ? this.stars : null, [['Score', this.score], ['Blocks', this.blocks], ['Perfect parries', this.perfects], ['Longest flow', this.bestCombo]], this.isBest, this.won ? F.col : '#8fb0d6', this.t, this.won ? this.foe < FOES.length - 1 ? 'A · next rival      B · back' : 'A · continue      B · back' : 'A · try again      B · back');
  }
};
glow(Duel, { strength: .32, radius: .5, threshold: .96, vignette: .4, sat: 1.12, contrast: 1.05 });
