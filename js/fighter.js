// Animated characters for the fighting games. Models come from tools/models/blades_lib.py (one skinned mesh, one shared skeleton).
// Nothing is keyframed: every frame the game says where the hands, hips and eyes should be and the Actor works out the joints.
//   const a = new Actor(await loadModel('boxing/lou.glb')); scene.add(a.g);
//   a.L.chest.set(rx, ry, rz)  small turns relative to the parent, in the character's own axes (x its left, y up, z forward)
//   a.hand('R', pos, pole, grip)  · a.stand(dt)  · a.update(dt, t)
import { THREE, clamp, renderer, quality } from './core.js?v=43';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _n = V(), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _q = Q(), _q2 = Q(), _eu = new THREE.Euler(0, 0, 0, 'YXZ');
function basis(d, n, out) { _e.crossVectors(n, d); return out.makeBasis(d, _e, n); }            // d and n must be unit and perpendicular
function perp(v, d) { return v.addScaledVector(d, -v.dot(d)).normalize(); }

export class Actor {
  constructor(model, { springs = [] } = {}) {
    this.g = new THREE.Group(); const m = this.model = clone(model); this.g.add(m); m.updateMatrixWorld(true);
    this.B = {}; this.order = []; this.L = {}; this.T = {}; this.R = {}; this.P = {}; this.P0 = {}; this.Q0 = {}; this.par = {}; this.mats = {}; this.meshes = [];
    m.traverse(o => {
      if (o.isBone) { const n = o.name; this.order.push(n); this.B[n] = o; this.L[n] = new THREE.Euler(0, 0, 0, 'YXZ'); this.T[n] = V(); this.R[n] = Q(); this.P[n] = V(); this.P0[n] = o.getWorldPosition(V()); this.Q0[n] = o.getWorldQuaternion(Q()); this.par[n] = o.parent.isBone ? o.parent.name : null; }
      if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; o.material = o.material.clone(); this.mats[o.material.name.replace(/\.\d+$/, '')] = o.material; this.meshes.push(o); }
    });
    this.limbs = {};
    for (const s of ['L', 'R']) for (const [u, l, e, pole] of [['arm', 'fore', 'hand', V(0, 0, -1)], ['leg', 'shin', 'foot', V(0, 0, 1)]]) {
      const a = this.P0[u + s], b = this.P0[l + s], c = this.P0[e + s], d1 = V().subVectors(b, a), d2 = V().subVectors(c, b), l1 = d1.length(), l2 = d2.length(); d1.normalize(); d2.normalize();
      const n = V().crossVectors(d1, pole).normalize(), n2 = perp(n.clone(), d2);
      this.limbs[u + s] = { u: u + s, l: l + s, e: e + s, l1, l2, i1: basis(d1, n, new THREE.Matrix4()).invert(), i2: basis(d2, n2, new THREE.Matrix4()).invert(), d2, t: V(), pole: pole.clone(), on: u === 'leg', grip: null, gi: null };
      const L = this.limbs[u + s]; if (u === 'arm') { const g = perp(V(0, 0, 1), d2); L.gi = basis(d2, g, new THREE.Matrix4()).invert(); }
    }
    this.hipY = this.P0.hips.y; this.sh = this.P0.armL.y; this.h = this.P0.head.y; this.footY = this.P0.footL.y;
    this.feet = ['L', 'R'].map(s => ({ s, x: this.P0['foot' + s].x, p: V(), from: V(), to: V(), k: 1, yaw: 0, y: 0 })); this.stance = { w: 1.25, d: .14, lead: 'L' }; this.fresh = true;
    this.springs = springs.filter(c => this.B[c[0]]).map(c => c.filter(n => this.B[n]).map((n, i, l) => { const nx = l[i + 1]; const tip = nx ? V().subVectors(this.P0[nx], this.P0[n]) : V().subVectors(this.P0[n], this.P0[l[i - 1]] || this.P0.head).multiplyScalar(1); return { n, d: tip.clone().normalize(), len: tip.length(), p: V(), v: V(), set: false }; }));
    this.blink = 1 + Math.random() * 3; this.look = null; this.mood = { brow: 0, lift: 0, mouth: 0, lid: 0 }; this._m = { brow: 0, lift: 0, mouth: 0, lid: 0 };
    this.crouch = 0; this.offX = 0; this.offZ = 0; this.flash = 0;
  }
  layer(i) { this.meshes.forEach(m => m.layers.set(i)); }
  mat(name) { return this.mats[name]; }
  // where a hand should be, in the character's own space. pole: which way the elbow points. grip: direction of the thing it holds.
  hand(s, pos, pole, grip) { const L = this.limbs['arm' + s]; L.on = !!pos; if (!pos) return; L.t.copy(pos); if (pole) L.pole.copy(pole); L.grip = grip || null; }
  toLocal(v, out) { return this.g.worldToLocal(out.copy(v)); }
  world(name, out) { return out.copy(this.P[name]).applyMatrix4(this.g.matrixWorld); }
  // feet that stay planted until the body has moved too far, then take a step
  stand(dt) {
    const g = this.g, yaw = g.rotation.y, c = Math.cos(yaw), s = Math.sin(yaw); let moving = this.feet.some(f => f.k < 1);
    for (const f of this.feet) {
      const lx = f.x * this.stance.w, lz = (f.s === this.stance.lead ? 1 : -1) * this.stance.d; _a.set(g.position.x + lx * c + lz * s, 0, g.position.z - lx * s + lz * c);
      if (this.fresh) { f.p.copy(_a); f.yaw = yaw; f.k = 1; }
      if (f.k >= 1 && !moving && (f.p.distanceTo(_a) > .13 || Math.abs(f.yaw - yaw) > .5)) { f.k = 0; f.from.copy(f.p); f.y0 = f.yaw; moving = true; }
      if (f.k < 1) { f.k = Math.min(1, f.k + dt / .17); f.p.lerpVectors(f.from, _a, f.k); f.yaw = f.y0 + (yaw - f.y0) * f.k; f.y = Math.sin(f.k * Math.PI) * .07; } else f.y = 0;
      const L = this.limbs['leg' + f.s]; L.t.set(f.p.x, f.y + this.footY + g.position.y, f.p.z); g.updateMatrixWorld(); g.worldToLocal(L.t); if (g.position.y || g.rotation.x) L.t.y = f.y + this.footY; L.pole.set(f.x > 0 ? .25 : -.25, 0, 1); L.yaw = f.yaw - yaw;
    }
    this.fresh = false;
  }
  _ik(L, dt) {
    const a = this.P[L.u], t = _a.subVectors(L.t, a), max = (L.l1 + L.l2) * .998; let D = t.length(); if (D < 1e-4) return; const dir = _b.copy(t).divideScalar(D); D = clamp(D, Math.abs(L.l1 - L.l2) + .03, max);
    const ca = clamp((L.l1 * L.l1 + D * D - L.l2 * L.l2) / (2 * L.l1 * D), -1, 1), sa = Math.sqrt(1 - ca * ca), pole = perp(_c.copy(L.pole), dir);
    const d1 = _d.copy(dir).multiplyScalar(ca).addScaledVector(pole, sa).normalize(); _n.crossVectors(dir, pole).normalize();
    const elbow = this.P[L.l].copy(a).addScaledVector(d1, L.l1);
    this.R[L.u].setFromRotationMatrix(_m.copy(basis(d1, _n, _m2)).multiply(L.i1));
    const d2 = _c.copy(a).addScaledVector(dir, D).sub(elbow).normalize();
    this.R[L.l].setFromRotationMatrix(_m.copy(basis(d2, _n, _m2)).multiply(L.i2)); this.P[L.e].copy(elbow).addScaledVector(d2, L.l2);
    if (L.gi) { if (L.grip) { const g = _a.copy(L.grip).normalize(); perp(_b.copy(d2), g); this.R[L.e].setFromRotationMatrix(_m.copy(basis(_b, g, _m2)).multiply(L.gi)); } else this.R[L.e].copy(this.R[L.l]); }
    else this.R[L.e].setFromAxisAngle(_a.set(0, 1, 0), L.yaw || 0);
  }
  _bone(n) { const p = this.par[n], L = this.L[n]; if (p) { this.P[n].subVectors(this.P0[n], this.P0[p]).add(this.T[n]).applyQuaternion(this.R[p]).add(this.P[p]); this.R[n].setFromEuler(L).premultiply(this.R[p]); } else { this.P[n].copy(this.P0[n]).add(this.T[n]); this.R[n].setFromEuler(L); } }
  update(dt, t = 0) {
    const M = this.mood, m = this._m, k = 1 - Math.exp(-dt * 14); for (const i in M) m[i] += (M[i] - m[i]) * k;
    if (this.B.jaw) {
      this.blink -= dt; if (this.blink < -.14) this.blink = 1.2 + Math.random() * 3.6; const bl = this.blink < 0 ? Math.sin(-this.blink / .14 * Math.PI) : 0, lid = clamp(m.lid + bl, -.2, 1);
      for (const [s, d] of [['L', 1], ['R', -1]]) { this.L['lid' + s].x = lid * 1.25; this.L['brow' + s].z = d * m.brow * .5; this.T['brow' + s].set(-d * Math.max(0, m.brow) * .006, m.lift * .014 - Math.abs(m.brow) * .004, 0); }
      this.L.jaw.x = m.mouth * .3;
      if (this.look) { this.g.updateMatrixWorld(); this.toLocal(this.look, _a).sub(this.P.head).applyQuaternion(_q.copy(this.R.head).invert()); const y = clamp(Math.atan2(_a.x, _a.z), -.5, .5), p = clamp(-Math.atan2(_a.y - .1, Math.hypot(_a.x, _a.z)), -.35, .35); for (const s of 'LR') this.L['eye' + s].set(p, y, 0); }
    }
    this.T.hips.set(this.offX, -this.crouch, this.offZ);
    for (const n of this.order) this._bone(n);
    for (const i in this.limbs) if (this.limbs[i].on) this._ik(this.limbs[i], dt);
    if (this.springs.length) { this.g.updateMatrixWorld(); for (const c of this.springs) this._spring(c, dt); }
    for (const n of this.order) { const b = this.B[n], p = this.par[n]; _q.copy(this.R[n]).multiply(this.Q0[n]); if (p) { _q2.copy(this.R[p]).multiply(this.Q0[p]).invert(); b.quaternion.copy(_q2).multiply(_q); const mv = this.T[n]; if (mv.x || mv.y || mv.z || n === 'chest') { b.position.subVectors(this.P[n], this.P[p]).applyQuaternion(_q2); } } else { b.quaternion.copy(_q); b.position.copy(this.P[n]); } }
    if (this.flash > 0 || this._fl) { this.flash = Math.max(0, this.flash - dt * 5); this._fl = this.flash > 0; for (const i in this.mats) if (!i.startsWith('glow')) this.mats[i].emissive.setScalar(this.flash * .28); }
  }
  // hair, capes and tassels: a chain of little pendulums that wants to return to its modelled shape
  _spring(c, dt) {
    const h = Math.min(dt, 1 / 30), w = this.g.matrixWorld; if (h <= 0) return; _q2.setFromRotationMatrix(w);
    c.forEach((s, i) => {
      this._bone(s.n); const par = this.R[this.par[s.n]]; if (i) this.P[s.n].copy(c[i - 1].end);
      const at = _a.copy(this.P[s.n]).applyMatrix4(w), rest = _b.copy(s.d).applyQuaternion(par).applyQuaternion(_q2).multiplyScalar(s.len).add(at);
      if (!s.set || s.p.distanceTo(rest) > 1.2) { s.p.copy(rest); s.v.set(0, 0, 0); s.set = true; }
      s.v.addScaledVector(_c.subVectors(rest, s.p), h * 90); s.v.y -= h * 2.5; s.v.multiplyScalar(Math.exp(-h * 7)); s.p.addScaledVector(s.v, h);
      const d = _c.subVectors(s.p, at).normalize(); s.p.copy(at).addScaledVector(d, s.len);
      d.applyQuaternion(_q.copy(_q2).invert()); this.R[s.n].setFromUnitVectors(_d.copy(s.d).applyQuaternion(par), d).multiply(par); s.end = (s.end || V()).copy(this.P[s.n]).addScaledVector(d, s.len);
    });
  }
}

// Build every shader a scene needs up front, for both the plain and the glow (HDR target) path, so nothing stutters mid-game.
let rt = null;
export function warm(scene, camera) {
  rt = rt || new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  try { const old = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.compile(scene, camera); renderer.setRenderTarget(old); renderer.compile(scene, camera); } catch (_) {}
}
export const ease = { out: k => 1 - Math.pow(1 - clamp(k, 0, 1), 3), inOut: k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }, back: k => { k = clamp(k, 0, 1) - 1; return k * k * (2.7 * k + 1.7) + 1; } };
// frame-rate independent approach
export const damp = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt));

// ---------- spectators: one draw call, moved in the shader. fans.excite(0..1) makes them jump with their arms up ----------
export class Fans {
  constructor(parent, model, spots, { tint = .6, hue = null } = {}) {
    let geo = null; model.updateMatrixWorld(true); model.traverse(o => { if (o.isMesh) geo = o.geometry.clone().applyMatrix4(o.matrixWorld); });
    const m = new THREE.MeshLambertMaterial({ vertexColors: true }), U = this.u = { fe: { value: 0 }, ft: { value: 0 } };
    m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = 'uniform float fe, ft;\n' + s.vertexShader.replace('#include <color_vertex>', `
      float fh = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9, 78.2))) * 43758.5);
      #ifdef USE_COLOR_ALPHA
        vColor = vec4(1.);
      #endif
      vColor.rgb = mix(instanceColor.rgb, mix(vec3(.85, .5, .32), vec3(.2, .09, .05), fract(fh * 7.3)) * ${tint.toFixed(2)}, color.r);`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      float fo = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9, 78.2))) * 43758.5), up = clamp(fe * 1.6 - fo * .5, 0., 1.);
      float hop = abs(sin(ft * (4. + fo * 3.) + fo * 40.)); transformed.y += hop * (.02 + up * .22);
      if (color.g > .5) { float k = smoothstep(.25, .6, position.y); transformed.y -= k * (1. - up) * .42; transformed.x += k * sin(ft * (5. + fo * 3.) + fo * 20.) * .12 * up; transformed.z += k * (1. - up) * .1; }
      transformed.x += sin(ft * 1.3 + fo * 20.) * .02 * position.y;`); };
    if (quality.lite) spots = spots.filter((_, i) => i % 2 === 0);
    const N = spots.length, I = this.mesh = new THREE.InstancedMesh(geo, m, N), o = new THREE.Object3D(), c = new THREE.Color();
    spots.forEach(([x, y, z, ry], i) => { o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(.9 + Math.random() * .25); o.updateMatrix(); I.setMatrixAt(i, o.matrix); I.setColorAt(i, hue ? c.setHSL(hue[0] + Math.random() * (hue[1] - hue[0]), .35 + Math.random() * .4, .12 + Math.random() * .25).multiplyScalar(tint * 1.5) : c.setHSL(Math.random(), .3 + Math.random() * .5, .15 + Math.random() * .3).multiplyScalar(tint * 1.4)); });
    I.frustumCulled = false; parent.add(I); this.e = 0; this.base = 0;
  }
  excite(v) { this.e = Math.max(this.e, v); }
  update(dt, t) { this.e = Math.max(this.base, this.e - dt * .55); this.u.fe.value += (this.e - this.u.fe.value) * (1 - Math.exp(-dt * 8)); this.u.ft.value = t; }
}
