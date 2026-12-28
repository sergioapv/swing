// Saber Versus: two phones, two sabers, split screen. Each half is one player's view.
// Your saber copies your phone 1:1 (like Beat Slash). Swing through the other player's body to score;
// blades that meet clash and bounce. 5 hits wins a round, best of 3 rounds, each on another terrace above the clouds.
// The match (states, timers, hit tests) is separate from the show (this.mode 'cine' | 'split', wipes, poses), so the online messages never carry any of the show.
import { THREE, view, ctx, inp, players, sfx, buzz, go, games, text, rrect, pop, fx, padSound, quality, Particles, results,
  store, clamp, lerp, rand, D2R, AC, master, audio, renderer, tone, noise, PCOLORS, roomCode, tvHost, tvJoin, tvSend, setTvHandler, tvInfo, pointer } from './core.js?v=38';
import { makeSaber, segSeg, Hum, Trail, Cuts } from './saber.js?v=38';
import { makeArena, FightMusic, THEMES } from './arena.js?v=38';
import { Rings, dot } from './look.js?v=38';
import { loadModel } from './assets.js?v=38';
import { Actor, ease, damp } from './fighter.js?v=38';
import { Bar, hurt, big, pill, plate } from './fightui.js?v=38';
import { fit } from './ui.js?v=38';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const D = .85;                         // each player stands this far from the middle
const BL = 1.22;                       // blade length
const HAND0 = new THREE.Vector3(.16, 1.1, -.12);   // right hand, in the player's own frame (-z = towards the other player)
const HIT_R = .25, CLASH_D = .085, HIT_SPEED = 240;
const COL = [0xff3a5a, 0x3fa9ff], NAMES = ['Ember', 'Tide'];
const FIRST = 4.4, NEXT = 3.8, SHOW = 2.4;          // count-in of the first and the next rounds; above SHOW seconds left the camera flies around
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------- scene ----------
const scene = new THREE.Scene();
const [arena, m0, m1] = await Promise.all([makeArena(scene, { z: 0, both: true }), loadModel('versus/ember.glb'), loadModel('versus/tide.glb')]);
const sparks = new Particles(scene, 420, true), paper = new Particles(scene, 260), rings = new Rings(scene, 5), cuts = new Cuts(scene, 3);
const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot(), transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending })); flare.visible = false; scene.add(flare);
const cine = new THREE.PerspectiveCamera(42, 1, .05, 300); cine.layers.enable(1); cine.layers.enable(2);
// the scene is drawn twice: the little parts of the hilt become one mesh per material
function slim(s) {
  const h = s.children[0], by = new Map(); for (const o of [...h.children]) { o.updateMatrix(); const g = o.geometry.clone().applyMatrix4(o.matrix); (by.get(o.material) || by.set(o.material, []).get(o.material)).push(g.index ? g.toNonIndexed() : g); h.remove(o); }
  for (const [m, l] of by) { const o = new THREE.Mesh(mergeGeometries(l), m); h.add(o); } return s;
}
class Spring { constructor(k, c) { this.k = k; this.c = c; this.x = this.v = 0; } step(dt) { const h = dt / 2; for (let i = 0; i < 2; i++) { this.v += (-this.k * this.x - this.c * this.v) * h; this.x += this.v * h; } } }

// ---------- the two fighters ----------
// fighter i stands at z = +D (i=0, looks towards -z) or z = -D (i=1, looks towards +z)
function makeFighter(i, model) {
  const f = { i, rot: new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), i ? Math.PI : 0), pos: V(0, 0, i ? -D : D) };
  const a = f.actor = new Actor(model, { springs: [['scarf0', 'scarf1', 'scarf2', 'scarf3']] }); a.g.position.copy(f.pos); a.g.rotation.y = i ? 0 : Math.PI; scene.add(a.g);
  a.layer(1 + i);                      // a fighter's own body is hidden in their own view
  const saber = slim(makeSaber(COL[i], BL)); scene.add(saber);
  const light = new THREE.PointLight(COL[i], 3, 5, 1.6); scene.add(light);
  const cam = new THREE.PerspectiveCamera(70, 1, .05, 300);
  cam.layers.enable(0); cam.layers.enable(2 - i); cam.layers.disable(1 + i);
  return Object.assign(f, { saber, light, cam, trail: new Trail(scene, COL[i], 16), q: new THREE.Quaternion(), qPrev: new THREE.Quaternion(), h: V(), hPrev: V(), lunge: 0, speed: 0,
    vh: V(), vq: new THREE.Quaternion(), show: 0, ext: 1, off: V(), off2: V(.3, 1, .1), kneel: 0, S: { x: new Spring(120, 10), y: new Spring(120, 10), z: new Spring(60, 9), hx: new Spring(150, 11), kx: new Spring(210, 15), ky: new Spring(210, 15) } });
}
const F = [makeFighter(0, m0), makeFighter(1, m1)];

const _f = V(), _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _g = V(), _w = V(), _l = V(), _h = V(), A1 = V(), B1 = V(), A2 = V(), B2 = V();
const PR = V(-.6, -.8, -.4), PL = V(.6, -.8, -.4), ONE = new THREE.Quaternion(), FWD = V(0, 0, -1);
const _q = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _ndc = V();
const toWorld = (f, v, out) => out.copy(v).applyQuaternion(f.rot).add(f.pos);
function bladeAt(f, k, a, b) {
  _q.slerpQuaternions(f.qPrev, f.q, k);
  const dir = _e.set(0, 0, -1).applyQuaternion(_q);
  a.lerpVectors(f.hPrev, f.h, k).addScaledVector(dir, .1);
  b.copy(a).addScaledVector(dir, BL);
}
// screen position of a world point in one player's half
function halfScreen(i, p) {
  const cam = F[i].cam; _ndc.copy(p).project(cam);
  const w = view.W / 2;
  return { x: i * w + (_ndc.x + 1) / 2 * w, y: (1 - _ndc.y) / 2 * view.H, behind: _ndc.z > 1 };
}

// ---------- drawing: one or two views into the same picture, then glow and grading over all of it ----------
const VIEWS = [{ cam: null, x: 0, w: 1 }, { cam: null, x: .5, w: .5 }]; let nViews = 1, comp = null, sized = '';
class Views extends Pass {
  constructor() { super(); this.needsSwap = false; }
  render(r, wb, rb) {
    const w = rb.width, h = rb.height; rb.scissorTest = true;
    for (let i = 0; i < nViews; i++) { const v = VIEWS[i], x = Math.round(v.x * w), ww = Math.round(v.w * w); rb.viewport.set(x, 0, ww, h); rb.scissor.set(x, 0, ww, h); r.setRenderTarget(rb); r.render(scene, v.cam); }
    rb.viewport.set(0, 0, w, h); rb.scissor.set(0, 0, w, h); rb.scissorTest = false;
  }
}
function build() {
  comp = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })); comp.addPass(new Views());
  const bloom = comp.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .36, .5, .95); { const m = bloom.materialHighPassFilter; m.fragmentShader = m.fragmentShader.replace('texture2D( tDiffuse, vUv );', 'texture2D( tDiffuse, vUv ); if (!(texel.r + texel.g + texel.b < 1e4)) texel = vec4(0.);'); } comp.addPass(bloom); comp.addPass(new OutputPass());
  comp.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l), c, 1.12); c = (c - .5) * 1.05 + .5; vec2 d = vUv - .5; c *= 1. - .34 * smoothstep(.25, .95, length(d) * 1.35); gl_FragColor = vec4(c, 1.); }' }));
}

export const Versus = {
  id: 'versus', scene, camera: cine,
  howto: {
    title: 'Saber Versus', color: '#ff3a5a', pose: 'sword', players: 2,
    phone: 'Saber Versus: hold the phone like a sword handle, top edge pointing at the other player',
    lines: [
      'Two players, two phones. The screen splits: Player 1 on the left, Player 2 on the right.',
      'Hold your phone like a sword handle, top edge pointing forward. Your saber copies it exactly.',
      'Swing through the other fighter to score. Slow touches don\u2019t count: it has to be a real swing.',
      'When blades meet they clash and bounce. 5 hits wins a round, best of 3.'
    ]
  },
  render() {
    const { W, H } = view, split = this.mode === 'split', two = split && !this.online; nViews = two ? 2 : 1;
    for (let i = 0; i < nViews; i++) { const v = VIEWS[i], c = v.cam = two ? F[i].cam : split ? F[this.me].cam : cine; v.w = two ? .5 : 1; if (c !== cine) { c.aspect = W * v.w / H; c.updateProjectionMatrix(); } }
    if (quality.high) {
      if (!comp) build(); const pr = Math.min(window.devicePixelRatio || 1, 1.5), k = W + 'x' + H + '@' + pr;
      if (k !== sized) { sized = k; comp.setPixelRatio(pr); comp.setSize(W, H); comp.bloom.resolution.set(W / 2, H / 2); } comp.bloom.strength = split ? .17 : .36; comp.bloom.radius = split ? .35 : .5; comp.render(); return;
    }
    renderer.setScissorTest(true);
    for (let i = 0; i < nViews; i++) { const v = VIEWS[i]; renderer.setViewport(v.x * W, 0, v.w * W, H); renderer.setScissor(v.x * W, 0, v.w * W, H); renderer.render(scene, v.cam); }
    renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H);
  },
  prepare() { arena.showAll(true); flare.visible = true; try { renderer.compile(scene, cine); } catch (_) {} arena.showAll(false); flare.visible = false; },
  enter() {
    Object.assign(this, { state: 'wait', t: 0, score: [0, 0], rounds: [0, 0], round: 1, cool: [0, 0], inv: [0, 0], flash: [0, 0], shake: [0, 0], clashCool: 0, winner: -1, hits: 0, clashes: 0,
      mode: 'cine', wipe: 0, wfn: null, clock: 0, since: 0, last: '', run: [0, 0], words: null, wordT: 9, spin: rand(0, 6), first: this.first == null ? Math.random() * 5 | 0 : (this.first + 1) % 5 });
    this.bars = this.bars || [new Bar(), new Bar()]; this.bars.forEach(b => b.reset()); arena.set(this.place());
    for (const f of F) { f.actor.fresh = true; f.kneel = f.show = 0; f.ext = 1; f.trail.reset(); for (const k in f.S) f.S[k].x = f.S[k].v = 0; this.poseFighter(f, 0, true); f.vh.copy(f.h); f.vq.copy(f.q); }
    sparks.clear(); paper.clear();
  },
  place() { return (this.first + this.round - 1) % THEMES.length; },
  ready() { return players[1].active; },
  sound() { audio(); if (AC && master && !this.hums) this.hums = [new Hum(AC, master, 78), new Hum(AC, master, 96)]; if (AC && !this.music) this.music = new FightMusic(38, 100); },
  begin() { this.sound(); this.state = this.ready() ? 'count' : 'wait'; this.t = FIRST; },
  onJoin(n) { if (n === 1 && this.state === 'wait') { this.state = 'count'; this.t = FIRST; } },
  onLeave(n) { if (n === 1 && this.state !== 'over') { this.state = 'wait'; } },
  exit() { if (this.hums) { this.hums.forEach(h => h.stop()); this.hums = null; } if (this.music) { this.music.stop(); this.music = null; } },
  press(k) {
    if (this.state === 'over') { if (this.since < 1.2) return; if (k === 'a') { this.enter(); this.begin(); } else go(games.menu); return; }
    if (k === 'b') go(games.menu); else if (k === 'a' && this.state === 'count' && this.t > SHOW) this.t = SHOW;
  },
  pressP(n, k) { if (n === 1 && k === 'a' && this.state === 'over' && this.since > 1.2) { this.enter(); this.begin(); } },
  poseFighter(f, dt, snap) {
    if (this.online && f.i !== this.me) return this.poseRemote(f, dt);
    const p = players[this.online ? 0 : f.i];
    f.qPrev.copy(f.q); f.hPrev.copy(f.h);
    if (!p.active && !this.online && f.i) { f.q.copy(f.rot).multiply(_q.setFromAxisAngle(_c.set(1, 0, 0), (38 + Math.sin(this.clock * 1.6) * 5) * D2R)); toWorld(f, _a.copy(HAND0), f.h); f.speed = 0; this.dressFighter(f, dt); return; }      // nobody there yet: a relaxed guard
    // world orientation = this fighter's facing * phone orientation (raw, 1:1)
    f.q.copy(f.rot).multiply(p.q);
    const fl = _f.set(0, 0, -1).applyQuaternion(p.q);           // in the fighter's own frame
    f.speed = p.speed;
    // a fast swing steps the hand forward (a lunge) so you can reach; it settles back when you slow down
    const want = clamp((p.speed - 150) / 500, 0, 1) * .3;
    f.lunge = lerp(f.lunge, want, 1 - Math.exp(-(want > f.lunge ? 18 : 5) * dt));
    _a.set(HAND0.x + clamp(fl.x, -1, 1) * .24, HAND0.y + clamp(fl.y, -.6, 1) * .22, HAND0.z - f.lunge - Math.max(0, -fl.z) * .06);
    toWorld(f, _a, f.h);
    if (snap) { f.hPrev.copy(f.h); f.qPrev.copy(f.q); }
    this.dressFighter(f, dt);
    if (this.hums) this.hums[f.i].set(this.state === 'fight' ? p.speed : p.speed * .4);
  },
  // what everyone sees: saber, light, trail, the body that follows the hand, and this fighter's camera
  dressFighter(f, dt) {
    const S = f.S, st = this.state, a = f.actor, g = a.g, t = this.clock; for (const k in S) S[k].step(dt);
    // the show takes the saber out of your hand only between rounds: the winner lifts it, the loser's goes out
    const done = st === 'over' || (st === 'roundEnd' && this.t < 2.1), win = done && (st === 'over' ? this.winner : this.roundWinner) === f.i, lost = done && !win, opening = st === 'count' && this.t > SHOW + .1;
    f.show = damp(f.show, done || opening ? 1 : 0, done || opening ? 9 : 14, dt); f.kneel = damp(f.kneel, lost ? 1 : 0, lost ? 5 : 9, dt);
    const lit = lost ? 0 : opening ? ease.out((SHOW + (f.i ? 1.05 : 1.35) - this.t) / .3) : 1; if (opening && lit > 0 && f.ext <= .001) { noise(.4, { f: 500, f2: 2600, q: 1, vol: .3 }); tone(f.i ? 98 : 82, .5, { vol: .2, f2: 164 }); } f.ext = opening ? lit : damp(f.ext, lit, 8, dt);
    f.vh.copy(f.h); f.vq.copy(f.q);
    if (f.show > .002) {
      if (win) { _a.set(.5, 1.84 + Math.sin(t * 2.2) * .03, -.14); _b.set(.12 + Math.sin(t * 1.4) * .1, 1, .1); } else if (lost) { _a.set(.3, .62, -.3); _b.set(.25, -.9, -.35); } else { _a.set(.2, 1.12, -.34); _b.set(-.32, .9, -.3); }
      toWorld(f, _a, _c); _b.normalize().applyQuaternion(f.rot); _q3.setFromUnitVectors(FWD, _b); f.vh.lerp(_c, f.show); f.vq.slerp(_q3, f.show);
    }
    f.saber.position.copy(f.vh); f.saber.quaternion.copy(f.vq); f.saber.userData.extend(f.ext); f.saber.userData.power(1 + Math.max(0, this.shake[f.i] - .2) * 1.2);
    const dir = _e.set(0, 0, -1).applyQuaternion(f.vq); f.light.position.copy(dir).multiplyScalar(.6).add(f.vh); f.light.intensity = (this.mode === 'split' ? 1.5 : 3) * f.ext;
    _a.copy(f.vh).addScaledVector(dir, .5); _b.copy(f.vh).addScaledVector(dir, BL + .08); if (dt > 0) f.trail.push(_a, _b, f.ext > .9 ? clamp((f.speed - 130) / 500, 0, 1) * (1 - f.show) : 0);
    // the body, in the model's own axes (x its left, y up, z forward)
    g.updateMatrixWorld(); a.toLocal(f.vh, _h); _l.copy(dir).applyQuaternion(_q3.copy(g.quaternion).invert()); a.world('armR', _w); a.toLocal(_w, _w); const need = _c.subVectors(_h, _w), L = need.length(), ex = Math.max(0, L - .5) / Math.max(L, .001);
    f.off.x = damp(f.off.x, clamp(f.off.x + need.x * ex, -.2, .2), 14, dt) * Math.exp(-dt * 2); f.off.z = damp(f.off.z, clamp(f.off.z + need.z * ex, -.12, .22), 14, dt) * Math.exp(-dt * 2);
    const fast = clamp((f.speed - 200) / 600, 0, 1) * (1 - f.show), tx = clamp(_h.x + .12, -.5, .5), br = Math.sin(t * 2.1 + f.i * 2), kn = f.kneel, up = win ? f.show : 0, sway = Math.sin(t * 1.15 + f.i * 1.7) * .012;
    a.crouch = damp(a.crouch, .07 + br * .007 + fast * .08 + clamp((1.12 - _h.y) * .3, 0, .1) + kn * .36 - up * .06, 11, dt); a.offX = f.off.x + S.x.x * .1 + sway; a.offZ = f.off.z + S.z.x * .1;
    a.L.spine.set(.05 + S.y.x * .12 + fast * .16 + kn * .42 - up * .08, tx * .35 + S.x.x * .1, -tx * .1 - sway); a.L.chest.set(S.y.x * .1 + kn * .15 - br * .012 - up * .1, tx * .8 + S.x.x * .18, 0); a.L.head.set(S.hx.x * .2 + kn * .35 - up * .12 - fast * .1, -tx * .95 * (1 - kn), S.x.x * .08);
    _b.copy(_h).sub(a.P.foreR).normalize(); a.hand('R', _h.addScaledVector(_b, -.06), PR, _l);
    _b.set(lerp(.33, .26, kn) + S.x.x * .05, lerp(a.sh - .36 + br * .012 + fast * .1, .62, kn), lerp(.08 - fast * .3, .3, kn)); if (up > .3) _b.set(.34, a.sh - .5, .05); f.off2.lerp(_b, 1 - Math.exp(-dt * 9)); a.hand('L', f.off2, PL, null);
    a.stance.w = 1.55; a.stance.d = .2; a.stance.lead = 'R'; if (dt > 0) { a.stand(dt); a.update(dt, t); }
    // first-person camera just behind and above the hand side, looking at the other fighter
    const o = F[1 - f.i], sh2 = this.shake[f.i] * .012;
    toWorld(f, _a.set(S.kx.x * .05, 1.62 + S.ky.x * .05, .42), _g).add(_c.set(rand(-1, 1) * sh2, rand(-1, 1) * sh2, 0));
    f.cam.position.copy(_g); f.cam.lookAt(_d.copy(o.pos).setY(1.18)); f.cam.rotateZ(S.kx.x * .02); f.cam.updateMatrixWorld();
  },
  // ---- the show: arena, effects, flying camera, wipes. Never touches the match ----
  shot(dt, t) {
    this.clock += dt; const st = this.state; if (st !== this.last) { this.last = st; this.since = 0; } else this.since += dt; this.wordT += dt;
    arena.update(dt, t); sparks.update(dt); paper.update(dt); rings.update(dt); cuts.update(dt); this.bars.forEach((b, i) => b.update(dt, 1 - this.score[1 - i] / 5));
    if (flare.visible) { const k = flare.userData.t += dt * 5; flare.material.opacity = Math.max(0, 1 - k); flare.scale.setScalar(.5 + k * 1.7); if (k >= 1) flare.visible = false; }
    if (this.music) this.music.update({ fight: .55 + .45 * Math.max(...this.score) / 5, point: .7, count: .35, over: .15, roundEnd: .2 }[st] || .12);
    const want = st === 'fight' || st === 'point' || (st === 'count' && this.t < SHOW) || (st === 'roundEnd' && this.t > 1.75) || (st === 'wait' && !this.online && this.begun !== false) ? 'split' : 'cine';
    if (this.wfn || this.wipe > 0) { const w = this.wipe; this.wipe += dt / .62; if (this.wipe >= .5 && this.wfn) { this.wfn(); this.wfn = null; } if (this.wipe >= 1) this.wipe = 0; if (w < .5 && this.wipe >= .5) noise(.18, { f: 900, f2: 3000, q: .8, vol: .12 }); }
    else if (arena.i !== this.place() && st !== 'roundEnd' && st !== 'over') { this.wipe = .001; this.wfn = () => { arena.set(this.place()); this.mode = 'cine'; }; }
    else if (want !== this.mode) { this.wipe = .001; this.wfn = () => { this.mode = want; }; }
    this.camera = this.mode === 'split' && this.online ? F[this.me].cam : cine;
    if (this.mode === 'cine') {
      if (st === 'over' || st === 'roundEnd') { const f = F[st === 'over' ? this.winner : this.roundWinner] || F[0], s = this.since, a = (f.i ? 0 : Math.PI) + (f.i ? 1 : -1) * (.95 - Math.min(s, 9) * .035), r = st === 'over' ? 3.5 - ease.out(s / 3) * .5 : 3.3; cine.position.set(f.pos.x + Math.sin(a) * r, .75 + Math.min(s, 6) * .05, f.pos.z + Math.cos(a) * r); cine.lookAt(_w.set(0, 1.28, f.pos.z * .62)); }
      else if (st === 'count') { const k = ease.inOut(1 - (this.t - SHOW) / (FIRST - SHOW)), s = this.round % 2 ? 1 : -1; cine.position.set(s * lerp(4.4, 2.9, k), lerp(.45, 1.35, k), lerp(-1.9, .5, k)); cine.lookAt(_w.set(0, lerp(1.35, 1.1, k), 0)); }
      else { const a = this.spin + this.clock * .11; cine.position.set(Math.sin(a) * 3.7, 1.2 + Math.sin(this.clock * .23) * .35, Math.cos(a) * 3.7); cine.lookAt(_w.set(0, 1.12, 0)); }
      cine.updateMatrixWorld();
    }
    if (st === 'over' && this.since < 6 && Math.random() < dt * 9) { _a.copy(F[this.winner].pos); _a.x += rand(-1.6, 1.6); _a.z += rand(-1, 1); _a.y = rand(2.4, 3.4); paper.spawn(_a, 9, ['#ffd84a', '#ffffff', PCOLORS[this.winner], '#7ef0a4'], 1.6, .035, -1.5, 3.2); }
  },
  idle(dt, t) { this.begun = false; for (const f of F) this.poseFighter(f, dt); this.shot(dt, t); this.begun = true; },
  update(dt, t) {
    this.t -= dt;
    for (const f of F) this.poseFighter(f, dt);
    this.shot(dt, t);
    if (this.online && this.netUpdate(dt)) return;
    for (let i = 0; i < 2; i++) { this.cool[i] -= dt; this.inv[i] -= dt; this.flash[i] = Math.max(0, this.flash[i] - dt * 2.5); this.shake[i] = Math.max(0, this.shake[i] - dt * 3); }
    this.clashCool -= dt;
    if (this.state === 'count') { const n = Math.ceil(this.t / .6); if (n !== this.beepN) { this.beepN = n; if (n > 0 && n < 4) sfx.beep(); } }
    if (this.state === 'wait') return;
    if (this.online && this.role === 'guest') { if (this.state === 'fight') this.sweep(); return; }   // the host runs the match
    if (this.state === 'count') { if (this.t <= 0) { this.state = 'fight'; this.goWord(); } return; }
    if (this.state === 'point') { if (this.t <= 0) this.state = 'fight'; return; }
    if (this.state === 'roundEnd') {
      if (this.t <= 0) {
        if (Math.max(...this.rounds) >= 2) this.finish();
        else { this.round++; this.score = [0, 0]; this.run = [0, 0]; this.state = 'count'; this.t = NEXT; }
      }
      return;
    }
    if (this.state !== 'fight') return;
    this.sweep();
  },
  goWord() { sfx.beep(true); tone(196, .8, { vol: .3, f2: 98 }); this.say('Fight!', '#ffd84a'); },
  say(s, c) { this.words = [s, c]; this.wordT = 0; },
  sweep() {
    // sweep both blades through the frame in small steps
    const N = 5;
    for (let s = 1; s <= N; s++) {
      const k = s / N;
      bladeAt(F[0], k, A1, B1); bladeAt(F[1], k, A2, B2);
      // clash
      if (this.clashCool <= 0) {
        const c = segSeg(A1, B1, A2, B2);
        if (c.d < CLASH_D && Math.max(F[0].speed, F[1].speed) > 90) { this.clash(c.a.add(c.b).multiplyScalar(.5)); return; }
      }
      // hits
      for (let i = 0; i < 2; i++) {
        if (this.online && i !== this.me) continue;            // online: each TV judges its own blade
        const o = F[1 - i];
        if (this.cool[i] > 0 || this.inv[1 - i] > 0 || F[i].speed < HIT_SPEED) continue;
        const bodyA = _c.set(o.pos.x, .72, o.pos.z), bodyB = _d.set(o.pos.x, 1.74, o.pos.z);
        const r = segSeg(i ? A2 : A1, i ? B2 : B1, bodyA, bodyB);
        if (r.d < HIT_R) { this.hit(i, r.b); return; }
      }
    }
  },
  clash(at, fromNet) {
    if (this.online && !fromNet) tvSend({ t: 'clash', at: at.toArray().map(v => +v.toFixed(3)) });
    this.clashCool = .35; this.cool = [.65, .65]; this.clashes++;
    const hard = clamp((F[0].speed + F[1].speed - 300) / 900, 0, 1), both = Math.min(F[0].speed, F[1].speed) > 260;
    sfx.clang(); noise(.12, { f: 5200, type: 'highpass', vol: .5 }); tone(both ? 2640 : 2100, both ? .6 : .28, { vol: .11, f2: both ? 2600 : 1400 }); if (both) tone(1320, .7, { vol: .1 });
    for (let i = 0; i < (this.online ? 1 : 2); i++) { buzz(both ? 120 : 70, i); padSound(i, { f: 1800, f2: 600, d: .12, vol: .5, type: 'triangle' }); }
    sparks.spawn(at, quality.high ? 34 + hard * 26 | 0 : 20, both ? ['#ffffff', '#ffd84a', '#ffb03a'] : ['#ffffff', '#ffe08a', '#ff9aaa', '#9fd0ff'], 4.4 + hard * 2, .022, -7, .7);
    rings.spawn(at, { color: both ? 0xffd040 : 0xcfe4ff, r: both ? .95 : .55, d: .35 }); flare.position.copy(at); flare.material.color.set(both ? 0xffd86a : 0xdfeeff).multiplyScalar(1.4); flare.userData.t = 0; flare.visible = true; arena.pulse(.2 + hard * .4);
    if (!this.online) fx.stopT = Math.max(fx.stopT, .035 + hard * .04);          // a frame or two of freeze; never online, where time must keep running
    for (const f of F) { const s = f.i ? 1 : -1; f.S.x.v += rand(-5, 5); f.S.z.v -= 5; f.S.y.v -= 5; f.S.kx.v += rand(-9, 9); f.S.ky.v += 7; }
    for (let i = 0; i < 2; i++) { this.shake[i] = .5; const s = this.scr(i, at); if (s && !s.behind) pop(s.x, s.y - view.H * .07, both ? 'Blade lock!' : 'Clash!', both ? '#ffd84a' : '#ffffff', view.H * (both ? .07 : .055)); }
  },
  // screen position for player i's view (online: only your own view exists)
  scr(i, p) {
    if (this.mode !== 'split') return null;
    if (!this.online) return halfScreen(i, p);
    if (i !== this.me) return null;
    _ndc.copy(p).project(F[i].cam);
    return { x: (_ndc.x + 1) / 2 * view.W, y: (1 - _ndc.y) / 2 * view.H, behind: _ndc.z > 1 };
  },
  hit(i, at) {
    if (this.online && this.role === 'guest') {           // ask the host; it keeps the score
      this.cool[i] = .6; tvSend({ t: 'claim', at: at.toArray().map(v => +v.toFixed(3)) }); return;
    }
    this.hitFx(i, at);
    if (this.score[i] >= 5) {
      this.rounds[i]++; this.state = 'roundEnd'; this.t = 2.6; this.roundWinner = i;
      sfx.cheer(); if (!this.online || i === this.me) buzz(400, 0); if (!this.online) fx.slow(.7, .3);
    } else { this.state = 'point'; this.t = .5; }
    if (this.online) { tvSend({ t: 'hit', i, at: at.toArray().map(v => +v.toFixed(3)) }); this.sync(); }
  },
  hitFx(i, at) {
    const v = 1 - i, H = view.H, f = F[i], o = F[v];
    this.score[i]++; this.hits++; this.run[i]++; this.run[v] = 0;
    this.cool[i] = .6; this.inv[v] = .8; this.flash[v] = 1; this.shake[v] = 1;
    sfx.cut(); sfx.boom(); noise(.18, { f: 900, vol: .4 }); tone(150, .25, { vol: .4, f2: 55 });
    if (this.online) { buzz(i === this.me ? 40 : 280, 0); padSound(0, i === this.me ? { f: 700, f2: 1400, d: .12, vol: .5, type: 'triangle' } : { f: 200, f2: 60, d: .3, vol: .7, type: 'square' }); } else { buzz(40, i); buzz(280, v); padSound(i, { f: 700, f2: 1400, d: .12, vol: .5, type: 'triangle' }); padSound(v, { f: 200, f2: 60, d: .3, vol: .7, type: 'square' }); }
    // the cut follows the way the tip was moving
    bladeAt(f, 0, _a, _b); bladeAt(f, 1, _g, _w); const mx = _w.x - _b.x, my = _w.y - _b.y, dir = Math.hypot(mx, my) > 1e-3 ? Math.atan2(my, mx) : .6, sx = v ? 1 : -1;
    _w.copy(at); _w.z += v ? .22 : -.22; cuts.spawn(_w, dir, ONE, 0xffe0a0, 1.5, .2); rings.spawn(_w, { color: COL[i], r: .8, d: .35 }); arena.pulse(.35); o.actor.flash = .45;
    sparks.spawn(_w, quality.high ? 48 : 20, ['#ffffff', PCOLORS[i], '#ffd84a'], 4.6, .026, -5, .7);
    o.S.x.v += Math.cos(dir) * 13 * sx; o.S.y.v -= 11; o.S.z.v -= 10; o.S.hx.v -= 10; o.S.kx.v += Math.cos(dir) * 26 * sx; o.S.ky.v += Math.sin(dir) * 18 - 8; f.S.ky.v -= 5; if (!this.online) fx.stopT = Math.max(fx.stopT, .085);
    const n = this.run[i], w = this.score[i] >= 5 ? 'Finish!' : n > 1 ? ['', '', 'Double!', 'Triple!', 'On fire!'][Math.min(n, 4)] : 'Hit!', s = this.scr(i, at); if (s) pop(s.x, Math.min(s.y, H * .6) - H * .05, w, '#ffd84a', H * (.075 + Math.min(n, 4) * .006));
    if (this.mode === 'split') { if (!this.online) pop(v * view.W / 2 + view.W / 4, H * .42, 'Ouch!', '#ff9c9c', H * .065); else if (v === this.me) pop(view.W / 2, H * .42, 'Ouch!', '#ff9c9c', H * .075); }
    if (this.score[i] === 4 && this.rounds[i] === 1) this.say('Match point!', PCOLORS[i]);
  },
  finish() {
    this.state = 'over'; this.winner = this.rounds[0] > this.rounds[1] ? 0 : 1;
    store.set('versus', (store.get('versus') || 0) + 1);
    this.fanfare();
    if (this.online) { players[0].send({ t: 'hint', text: this.winner === this.me ? 'You win! A for a rematch' : 'Good fight! A for a rematch' }); this.sync(); }
    else for (let i = 0; i < 2; i++) players[i].send({ t: 'hint', text: i === this.winner ? 'You win! Player 1: A for a rematch' : 'Good fight! Player 1: A for a rematch' });
  },
  fanfare() { sfx.cheer(); [[392, 0], [523, .14], [659, .28], [784, .42], [1047, .62]].forEach(([f, d]) => setTimeout(() => { if (this.music) { tone(f, d > .6 ? 1.1 : .22, { vol: .16, type: 'triangle' }); tone(f / 2, d > .6 ? 1.1 : .22, { vol: .1, type: 'sawtooth' }); } }, d * 1000)); },
  // ---- picture over the picture ----
  bar(i, left, name, sub) {
    const { W, H } = view, w = W * .37, x = left ? W * .035 : W * .965 - w, y = H * .088; this.bars[i].draw(x, y, w, H * .034, name, PCOLORS[i], !left, { pips: 5 });
    for (let k = 0; k < 2; k++) text('★', left ? x + w - H * (.02 + k * .05) : x + H * (.02 + k * .05), y - H * .034, H * .046, k < this.rounds[i] ? '#ffd84a' : 'rgba(255,255,255,.28)', 'center', 800, H * .008);
  },
  drawMid(sub) { const { W, H } = view; ctx.fillStyle = 'rgba(10,10,28,.86)'; rrect(W / 2 - H * .1, H * .072, H * .2, H * .1, H * .03); ctx.fill(); text('Round', W / 2, H * .099, H * .028, '#cfe0f5', 'center', 700, 0); text(String(this.round), W / 2, H * .14, H * .058, '#ffd84a', 'center', 800, 0); if (sub) text(sub, W / 2, H * .195, H * .025, '#cfe0f5', 'center', 700, H * .006); },
  drawWipe() {
    if (this.wipe <= 0) return; const { W, H } = view, k = this.wipe, s = H * .5, a = k < .5 ? ease.out(k * 2) : 1 - ease.out((k - .5) * 2);      // two coloured blades close over the picture and open again
    for (const [c, e] of [['#0a0a1c', 1], [null, .82]]) { const x = (W / 2 + s) * Math.min(1, a * (c ? 1.06 : 1.06)) * (c ? 1 : e); for (const d of [0, 1]) { ctx.fillStyle = c || PCOLORS[d]; ctx.beginPath(); if (d) { ctx.moveTo(W + s, 0); ctx.lineTo(W + s - x + s * .5, 0); ctx.lineTo(W + s - x - s * .5, H); ctx.lineTo(W + s, H); } else { ctx.moveTo(-s, 0); ctx.lineTo(-s + x + s * .5, 0); ctx.lineTo(-s + x - s * .5, H); ctx.lineTo(-s, H); } ctx.fill(); } }
  },
  drawCount(x) { const n = Math.ceil(this.t / .6), f = 1 - (this.t / .6 - Math.floor(this.t / .6)); if (n < 1 || n > 3 || this.mode !== 'split') return; ctx.globalAlpha = clamp((1 - f) * 3, 0, 1); text(String(n), x, view.H * .44, view.H * .2 * (1 + Math.pow(1 - f, 4) * .5), '#ffd84a', 'center', 800, view.H * .02); ctx.globalAlpha = 1; },
  drawShow() {      // words that belong to the whole screen
    const { H } = view, s = this.since; if (this.words && this.wordT < 1.1 && this.mode === 'split') { const go = this.words[0] === 'Fight!', k = this.wordT, sc = 1 + Math.pow(1 - clamp(k / .16, 0, 1), 3) * 1.4; ctx.globalAlpha = clamp((1.1 - k) * 4, 0, 1) * clamp(k / .1, 0, 1); for (const x of this.online ? [.5] : [.25, .75]) text(this.words[0], view.W * x, H * (go ? .42 : .24), H * (go ? .16 : .085) * sc, this.words[1], 'center', 800, H * .018); ctx.globalAlpha = 1; }
    if (this.state === 'count' && this.mode === 'cine') { const T = this.t, k = (this.round > 1 ? NEXT : FIRST) - T, out = (SHOW + .1 - T) / .3; plate(this.round > 2 ? 'Final round' : 'Round ' + this.round, THEMES[this.place()].name, '#ffd84a', k / .4, out, .72); }
  },
  draw2d(t) {
    const { W, H } = view, w = W / 2, st = this.state;
    if (this.mode === 'split') {
      for (let i = 0; i < 2; i++) hurt(this.flash[i] * .62, '255,30,40', i * w, w);
      const g = ctx.createLinearGradient(w - 5, 0, w + 5, 0); g.addColorStop(0, PCOLORS[0]); g.addColorStop(.35, '#0a0a1c'); g.addColorStop(.65, '#0a0a1c'); g.addColorStop(1, PCOLORS[1]); ctx.fillStyle = g; ctx.fillRect(w - 5, 0, 10, H);
      if (st !== 'wait') { this.bar(0, true, 'Player 1'); this.bar(1, false, 'Player 2'); this.drawMid(); }
    }
    if (st === 'wait' && this.mode === 'split') {
      ctx.fillStyle = 'rgba(10,10,28,.62)'; ctx.fillRect(w + 5, 0, w, H); const x = w * 1.5; ctx.fillStyle = 'rgba(16,16,42,.95)'; rrect(w + w * .08, H * .27, w * .84, H * .44, H * .035); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = PCOLORS[1]; ctx.stroke();
      fit('Waiting for Player 2', x, H * .35, H * .056, w * .76, PCOLORS[1]); fit('Open this page\u2019s link on a second phone and enter', x, H * .43, H * .034, w * .76, '#cfe0f5', 600);
      text(window.__swingCode ? window.__swingCode() : roomCode(), x, H * .54, H * .12, '#ffd84a', 'center', 800, 0); text('B: menu', x, H * .655, H * .03, '#8fb0d6', 'center', 700, 0); pill('Swing your phone to try your saber', .93, '#ffffff', .034, w / 2);
    } else if (st === 'count') { this.drawCount(w / 2); this.drawCount(w * 1.5); }
    else if (st === 'roundEnd') {
      const r = this.roundWinner; if (this.mode === 'split') for (let i = 0; i < 2; i++) text(i === r ? 'Round won!' : 'Round lost', i * w + w / 2, H * .3, H * .08, i === r ? '#ffd84a' : '#cfe0f5', 'center', 800, H * .012);
      else plate('Player ' + (r + 1) + (this.rounds[r] > 1 ? ' takes the match' : ' takes the round'), NAMES[r] + '  \u00b7  ' + this.rounds[0] + ' \u2013 ' + this.rounds[1], PCOLORS[r], (1.6 - this.t) / .35, 0, .72);
    } else if (st === 'over') {
      const k = this.since; if (k < 3.2) big('Player ' + (this.winner + 1) + ' wins!', k - .15, PCOLORS[this.winner], .85, .13);
      else results('Player ' + (this.winner + 1) + ' wins!', [this.rounds[0] + ' \u2013 ' + this.rounds[1], this.hits + ' hits landed', this.clashes + ' blade clashes'], false, PCOLORS[this.winner]);
    }
    this.drawShow(); this.drawWipe();
  }
};

// ---------- Online Versus: two TVs in different places, one phone each ----------
// No server of our own: the guest TV connects to the host TV's room code through the same public routes the
// phones use. Each TV streams its fighter's pose; each TV judges its own blade; the host keeps the score.
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const rbuf = { buf: [], offs: [], offMin: 0, jit: 30, lastJit: 0, rt: null, rtLast: 0 };
function resetRemote() { Object.assign(rbuf, { buf: [], offs: [], offMin: 0, jit: 30, lastJit: 0, rt: null, rtLast: 0 }); }
function pushRemote(m) {
  const recv = performance.now(), off = recv - m.ts;
  rbuf.offs.push([recv, off]);
  while (rbuf.offs.length && recv - rbuf.offs[0][0] > 4000) rbuf.offs.shift();
  let mn = Infinity; for (const o of rbuf.offs) if (o[1] < mn) mn = o[1];
  rbuf.offMin = mn;
  const last = rbuf.buf[rbuf.buf.length - 1];
  if (last && m.ts <= last.ts) return;
  rbuf.buf.push({ ts: m.ts, q: new THREE.Quaternion().fromArray(m.q), h: new THREE.Vector3().fromArray(m.h), s: m.s });
  while (rbuf.buf.length > 2 && m.ts - rbuf.buf[1].ts > 1500) rbuf.buf.shift();
  if (recv - rbuf.lastJit > 300) {
    rbuf.lastJit = recv;
    const ex = rbuf.offs.map(o => o[1] - mn).sort((x, y) => x - y);
    rbuf.jit = ex[Math.floor(ex.length * .9)] || 0;
  }
}
function remoteAt(q, h) {
  const B = rbuf.buf; if (!B.length) return null;
  const delay = clamp(rbuf.jit + 12, 25, 220), now = performance.now(), target = now - rbuf.offMin - delay;
  if (rbuf.rt == null || Math.abs(target - rbuf.rt) > 300) rbuf.rt = target;
  else rbuf.rt += (now - rbuf.rtLast) * (1 + clamp((target - rbuf.rt) / 300, -.1, .1));
  rbuf.rtLast = now;
  let i = B.length - 1; while (i > 0 && B[i].ts > rbuf.rt) i--;
  const a = B[i], b = B[i + 1];
  if (b) { const k = clamp((rbuf.rt - a.ts) / (b.ts - a.ts), 0, 1); q.slerpQuaternions(a.q, b.q, k); h.lerpVectors(a.h, b.h, k); return lerp(a.s, b.s, k); }
  q.copy(a.q); h.copy(a.h); return a.s;
}

export const Online = Object.assign(Object.create(Versus), {
  id: 'online', online: true, me: 0, role: null,
  howto: {
    title: 'Online Versus', color: '#b06aff', pose: 'sword', players: 1,
    phone: 'Online Versus: hold the phone like a sword handle, top edge pointing at your TV',
    lines: [
      'Saber Versus against a friend in another place: each of you needs a TV (or laptop) with this page open, and a phone.',
      'One of you picks Host and sends the code (or the link). The other picks Join and enters it.',
      'Hold your phone like a sword handle, top edge at your TV. Swing through the other fighter to score; blades that meet clash.',
      'Best of 3 rounds, 5 hits each. The connection goes through free public services, so there\u2019s no account or server.'
    ]
  },
  pendingJoin: '',
  place() { const c = this.role === 'guest' ? this.joinCode : this.role === 'host' ? roomCode() : ''; let n = this.round - 1; for (const ch of c || 'A') n += ch.charCodeAt(0); return n % THEMES.length; },
  enter() {
    this.role = null; this.joinCode = ''; Versus.enter.call(this);
    Object.assign(this, { state: 'online', me: 0, hover: -1, typed: '', note: '', helloT: 0, sendT: 0, syncT: 0, connT: 0 });
    resetRemote();
  },
  begin() {
    this.sound();
    if (this.pendingJoin) { const c = this.pendingJoin; this.pendingJoin = ''; this.join(c); }
  },
  exit() { if (this.role) tvSend({ t: 'bye' }); setTvHandler(null); Versus.exit.call(this); this.role = null; },
  // ---- lobby ----
  buttons() {
    const { W, H } = view, w = W * .26, h = H * .26;
    return [{ id: 'host', x: W / 2 - w - W * .03, y: H * .38, w, h }, { id: 'join', x: W / 2 + W * .03, y: H * .38, w, h }];
  },
  keys() {
    const { W, H } = view, cols = 8, kw = Math.min(W * .075, H * .11), gap = kw * .14;
    const x0 = (W - (cols * kw + (cols - 1) * gap)) / 2, y0 = H * .42;
    const ks = ALPHA.split('').map((ch, i) => ({ ch, x: x0 + (i % cols) * (kw + gap), y: y0 + Math.floor(i / cols) * (kw + gap), w: kw, h: kw }));
    const yb = y0 + 3 * (kw + gap);
    ks.push({ ch: '⌫', x: x0, y: yb, w: kw * 2 + gap, h: kw * .8 }, { ch: 'Back', x: x0 + (cols - 2) * (kw + gap), y: yb, w: kw * 2 + gap, h: kw * .8 });
    return ks;
  },
  host() {
    this.role = 'host'; this.me = 0; this.state = 'hosting'; this.note = '';
    tvHost(); setTvHandler(m => this.onNet(m)); resetRemote();
  },
  join(c) {
    this.role = 'guest'; this.me = 1; this.state = 'connecting'; this.joinCode = c; this.connT = 0; this.helloT = 0; this.note = '';
    tvJoin(c); setTvHandler(m => this.onNet(m)); resetRemote();
  },
  startMatch() {
    Object.assign(this, { score: [0, 0], rounds: [0, 0], round: 1, cool: [0, 0], inv: [0, 0], winner: -1, hits: 0, clashes: 0, run: [0, 0], state: 'count', t: FIRST }); this.bars.forEach(b => b.reset());
    for (const f of F) this.poseFighter(f, 0, true);
    players[0].send({ t: 'hint', text: 'You are the ' + (this.me ? 'blue' : 'red') + ' fighter. Swing through them to score!' });
    sfx.cheer();
  },
  press(k) {
    const s = this.state;
    if (s === 'online') {
      if (k === 'b') { go(games.menu); return; }
      const b = this.buttons().find(b => inp.x > b.x && inp.x < b.x + b.w && inp.y > b.y && inp.y < b.y + b.h);
      if (b && b.id === 'host') this.host(); else if (b) { this.state = 'joining'; this.typed = ''; }
    } else if (s === 'joining') {
      if (k === 'b') { if (this.typed) this.typed = this.typed.slice(0, -1); else this.state = 'online'; return; }
      const key = this.keys().find(q => inp.x > q.x && inp.x < q.x + q.w && inp.y > q.y && inp.y < q.y + q.h);
      if (key) this.typeKey(key.ch);
    } else if (s === 'hosting' || s === 'connecting' || s === 'lost') {
      if (k === 'b') { setTvHandler(null); this.role = null; this.state = 'online'; }
      if (k === 'a' && s === 'lost') { setTvHandler(null); this.enter(); }
    } else if (s === 'over') {
      if (k === 'a') { if (this.role === 'host') this.startMatch(); else tvSend({ t: 'rematch' }); this.note = this.role === 'host' ? '' : 'Asked for a rematch…'; }
      else { setTvHandler(null); go(games.menu); }
    } else if (k === 'b') { setTvHandler(null); go(games.menu); }
  },
  pressP() {},
  onKey(k) {
    if (this.state !== 'joining') return;
    if (/^[a-z]$/.test(k) && ALPHA.includes(k.toUpperCase())) this.typeKey(k.toUpperCase());
  },
  typeKey(ch) {
    if (ch === 'Back') { this.state = 'online'; return; }
    if (ch === '⌫') { this.typed = this.typed.slice(0, -1); return; }
    if (this.typed.length < 4) { this.typed += ch; sfx.blip(); }
    if (this.typed.length === 4) {
      if (this.typed === roomCode()) { this.note = 'That\u2019s this TV\u2019s own code. Enter the other TV\u2019s code.'; this.typed = ''; return; }
      this.join(this.typed);
    }
  },
  onJoin() {}, onLeave() {},
  // ---- network ----
  onNet(m) {
    if (m.t === 'pose') { pushRemote(m); return; }
    if (m.t === 'hello' && this.role === 'host') {
      tvSend({ t: 'welcome' });
      if (this.state === 'hosting' || this.state === 'lost') this.startMatch();
      return;
    }
    if (m.t === 'welcome' && this.role === 'guest' && (this.state === 'connecting' || this.state === 'lost')) { this.startMatch(); return; }
    if (m.t === 'busy' && this.role === 'guest') { this.note = 'That TV is already playing someone.'; setTvHandler(null); this.role = null; this.state = 'online'; return; }
    if (m.t === 'bye') { this.state = 'lost'; this.note = 'Your opponent left.'; return; }
    if (m.t === 'clash') { if (this.clashCool <= 0) this.clash(new THREE.Vector3().fromArray(m.at), true); return; }
    if (m.t === 'claim' && this.role === 'host') {
      // the guest says their blade hit us: accept it if the match allows it right now
      if (this.state === 'fight' && this.inv[0] <= 0 && this.cool[1] <= 0 && this.clashCool <= -.1) Versus.hit.call(this, 1, new THREE.Vector3().fromArray(m.at));
      return;
    }
    if (m.t === 'hit' && this.role === 'guest') { this.hitFx(m.i, new THREE.Vector3().fromArray(m.at)); return; }
    if (m.t === 'sync' && this.role === 'guest') {
      const was = this.state;
      Object.assign(this, { state: m.st, t: m.tt, score: m.sc, rounds: m.rd, round: m.r, winner: m.w, roundWinner: m.rw, hits: m.h, clashes: m.c });
      if (was !== m.st) {
        if (m.st === 'fight' && was === 'count') this.goWord(); if (m.st === 'count') this.run = [0, 0];
        if (m.st === 'roundEnd') sfx.cheer(); if (m.st === 'over') this.fanfare();
        if (m.st === 'over') players[0].send({ t: 'hint', text: m.w === this.me ? 'You win! A for a rematch' : 'Good fight! A for a rematch' });
      }
      return;
    }
    if (m.t === 'rematch' && this.role === 'host' && this.state === 'over') this.startMatch();
  },
  sync() {
    if (this.role !== 'host') return;
    tvSend({ t: 'sync', st: this.state, tt: +this.t.toFixed(2), sc: this.score, rd: this.rounds, r: this.round, w: this.winner, rw: this.roundWinner, h: this.hits, c: this.clashes });
  },
  // returns true when the match logic should not run this frame
  netUpdate(dt) {
    const st = this.state, now = performance.now(), info = tvInfo();
    if (st === 'online' || st === 'joining') {
      const list = st === 'online' ? this.buttons() : this.keys();
      const h = list.findIndex(b => inp.x > b.x && inp.x < b.x + b.w && inp.y > b.y && inp.y < b.y + b.h);
      if (h !== this.hover && h >= 0) sfx.blip(); this.hover = h;
      return true;
    }
    if (st === 'connecting') {
      this.connT += dt; this.helloT -= dt;
      if (this.helloT <= 0) { this.helloT = .4; tvSend({ t: 'hello' }); }
      if (this.connT > 16) { this.note = 'Couldn\u2019t reach TV ' + this.joinCode + '. Check the code, and that it\u2019s on the Host screen.'; setTvHandler(null); this.role = null; this.state = 'online'; }
      return true;
    }
    if (st === 'hosting') return true;
    // in a match: stream my fighter, keep the guest in step, watch the link
    const f = F[this.me];
    this.sendT -= dt;
    if (this.sendT <= 0) {
      this.sendT = info.direct ? .015 : .032;
      tvSend({ t: 'pose', ts: Math.round(now * 10) / 10, q: f.q.toArray().map(v => +v.toFixed(4)), h: f.h.toArray().map(v => +v.toFixed(3)), s: Math.round(f.speed) });
    }
    if (this.role === 'host') { this.syncT -= dt; if (this.syncT <= 0) { this.syncT = .1; this.sync(); } }
    if (st !== 'lost' && now - info.last > 5000) { this.state = 'lost'; this.note = 'Lost the connection to the other TV.'; if (this.role === 'guest') { this.connT = 0; } }
    if (st === 'lost') {
      // keep knocking; the match restarts when the other side answers
      this.helloT -= dt; if (this.role === 'guest' && this.helloT <= 0) { this.helloT = .6; tvSend({ t: 'hello' }); }
      return true;
    }
    return false;
  },
  poseRemote(f, dt) {
    f.qPrev.copy(f.q); f.hPrev.copy(f.h);
    const s = remoteAt(f.q, f.h);
    if (s == null) {      // nothing yet: hold a guard pose
      f.q.copy(f.rot).multiply(_q.setFromAxisAngle(_c.set(1, 0, 0), 25 * D2R)); toWorld(f, _a.copy(HAND0), f.h);
      f.speed = 0;
    } else f.speed = s;
    this.dressFighter(f, dt);
    if (this.hums) this.hums[f.i].set(this.state === 'fight' ? f.speed : f.speed * .4);
  },
  // ---- HUD ----
  draw2d(t) {
    const { W, H } = view, st = this.state, me = this.me, op = 1 - me, lobby = st === 'online' || st === 'joining' || st === 'hosting' || st === 'connecting', T = s => text(s, W / 2, H * .12, H * .1, '#fff', 'center', 800, H * .014);
    if (lobby) {
      const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(10,8,32,.86)'); g.addColorStop(.5, st === 'online' ? 'rgba(10,8,32,.35)' : 'rgba(10,8,32,.8)'); g.addColorStop(1, 'rgba(10,8,32,.88)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); T('Online Versus');
      if (st === 'online') {
        fit('Duel a friend on another TV, anywhere', W / 2, H * .22, H * .042, W * .9, '#d8ccff', 600);
        this.buttons().forEach((b, i) => {
          const on = i === this.hover, c = PCOLORS[i], y = b.y - (on ? H * .012 : 0); ctx.fillStyle = on ? c : 'rgba(16,16,42,.92)'; rrect(b.x, y, b.w, b.h, H * .035); ctx.fill(); ctx.lineWidth = on ? 6 : 4; ctx.strokeStyle = on ? '#fff' : c; ctx.stroke();
          text(i ? 'Join' : 'Host', b.x + b.w / 2, y + b.h * .4, b.h * .34, '#fff', 'center', 800, 0); fit(i ? 'I have a code' : 'Give me a code', b.x + b.w / 2, y + b.h * .74, b.h * .16, b.w * .86, on ? '#fff' : '#cfd8f5', 600);
        });
        pill('Point and press A   \u00b7   B: menu', .78, '#cfe0ff', .032);
      } else if (st === 'joining') {
        fit('Enter the code shown on your friend\u2019s TV', W / 2, H * .215, H * .04, W * .9, '#d8ccff', 600);
        for (let i = 0; i < 4; i++) { const x = W / 2 + (i - 1.5) * H * .11; ctx.fillStyle = 'rgba(16,16,42,.95)'; rrect(x - H * .047, H * .27, H * .094, H * .11, H * .02); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = i === this.typed.length ? '#ffd84a' : 'rgba(255,255,255,.25)'; ctx.stroke(); text(this.typed[i] || '', x, H * .328, H * .078, '#ffd84a', 'center', 800, 0); }
        this.keys().forEach((k, i) => { const on = i === this.hover; ctx.fillStyle = on ? '#b06aff' : 'rgba(40,40,84,.95)'; rrect(k.x, k.y, k.w, k.h, k.h * .22); ctx.fill(); if (on) { ctx.lineWidth = 4; ctx.strokeStyle = '#fff'; ctx.stroke(); } text(k.ch, k.x + k.w / 2, k.y + k.h / 2, k.h * (k.ch.length > 1 ? .4 : .56), '#fff', 'center', 800, 0); });
        text('Point and press A, or type on a keyboard  \u00b7  B deletes', W / 2, H * .91, H * .028, '#cfe0ff', 'center', 600, 0);
      } else if (st === 'hosting') {
        fit('On the other TV open  ' + location.host + location.pathname.replace(/index\.html$/, ''), W / 2, H * .24, H * .042, W * .9, '#fff', 700); fit('pick Online Versus, then Join, and enter', W / 2, H * .31, H * .038, W * .9, '#d8ccff', 600);
        const c = roomCode(); [...c].forEach((ch, i) => { const x = W / 2 + (i - 1.5) * H * .17; ctx.fillStyle = 'rgba(16,16,42,.95)'; rrect(x - H * .075, H * .38, H * .15, H * .19, H * .03); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#ffd84a'; ctx.stroke(); text(ch, x, H * .482, H * .14, '#ffd84a', 'center', 800, 0); });
        fit('Or send this link:  ' + location.href.split('#')[0] + '#vs=' + c, W / 2, H * .655, H * .032, W * .92, '#c8b8ff', 600); text('Waiting for them' + '.'.repeat(1 + Math.floor(t * 2) % 3), W / 2, H * .77, H * .045, '#fff', 'center', 700, 0); text('B: cancel', W / 2, H * .89, H * .03, '#cfe0ff', 'center', 600, 0);
      } else { text('Connecting to TV ' + this.joinCode + '.'.repeat(1 + Math.floor(t * 2) % 3), W / 2, H * .46, H * .06, '#fff', 'center', 700, H * .01); text('B: cancel', W / 2, H * .89, H * .03, '#cfe0ff', 'center', 600, 0); }
      if (this.note) pill(this.note, .965, '#ff9c9c', .032);
      if (st === 'online' || st === 'joining') pointer('#ffd84a');
      return;
    }
    // match: you on the left, them on the right
    if (this.mode === 'split') { hurt(this.flash[me] * .62); this.bar(me, true, 'You'); this.bar(op, false, 'Them'); this.drawMid(tvInfo().direct ? '' : 'via relay'); }
    if (st === 'count') this.drawCount(W / 2);
    else if (st === 'roundEnd') { const r = this.roundWinner, won = r === me; if (this.mode === 'split') text(won ? 'Round won!' : 'Round lost', W / 2, H * .3, H * .1, won ? '#ffd84a' : '#cfe0f5', 'center', 800, H * .014); else plate(won ? 'You take the round' : 'They take the round', NAMES[r] + '  \u00b7  ' + this.rounds[me] + ' \u2013 ' + this.rounds[op], PCOLORS[r], (1.6 - this.t) / .35, 0, .72); }
    else if (st === 'over') {
      const won = this.winner === me, k = this.since; if (k < 3.2) big(won ? 'You win!' : 'They win!', k - .15, PCOLORS[this.winner], .85, .15);
      else { results(won ? 'Victory!' : 'They win!', [this.rounds[me] + ' \u2013 ' + this.rounds[op], this.hits + ' hits landed', this.clashes + ' blade clashes'], false, PCOLORS[this.winner]); if (this.note) pill(this.note, .95, '#d8ccff', .034); }
    } else if (st === 'lost') {
      ctx.fillStyle = 'rgba(10,8,32,.78)'; ctx.fillRect(0, 0, W, H); fit(this.note || 'Connection lost', W / 2, H * .42, H * .065, W * .9, '#ff9c9c'); fit(this.role === 'guest' ? 'Trying to reconnect\u2026   A: start over   B: back' : 'Waiting for them to come back\u2026   A: start over   B: back', W / 2, H * .53, H * .038, W * .9, '#cfe0f5', 600);
    }
    this.drawShow(); this.drawWipe();
  }
});
