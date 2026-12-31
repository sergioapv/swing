// Shared by the stage and pub games (conductor, drums, darts, dice): sample banks, posable instanced people, a lively crowd.
import { THREE, AC, master, clamp, lerp, rand, quality } from './core.js?v=42';
import { loadModel } from './assets.js?v=42';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ---------- instruments made in a worker (stage-dsp.js), played with next to no delay ----------
const banks = new Map();
export class Bank {
  static get(set) { if (!banks.has(set)) banks.set(set, new Bank(set)); return banks.get(set); }
  constructor(set) { this.set = set; this.s = new Map(); this.left = 99; this.done = false; this.load(); }
  load() {
    const fs = AC ? AC.sampleRate : 48000, add = ({ name, midi, rate, loop, ch, left }) => {
      let b; try { b = new AudioBuffer({ numberOfChannels: ch.length, length: ch[0].length, sampleRate: rate }); } catch (_) { return; } ch.forEach((c, i) => b.copyToChannel(c, i)); if (!this.s.has(name)) this.s.set(name, []); this.s.get(name).push({ midi, b, loop }); this.left = left; if (!left) { this.done = true; this.w && this.w.terminate(); }
    };
    const plain = async () => { const { SETS } = await import('./stage-dsp.js?v=42'), J = SETS[this.set](fs); for (let i = 0; i < J.length; i++) { const [name, midi, rate, loop, f] = J[i]; add({ name, midi, rate, loop, ch: f(), left: J.length - 1 - i }); await new Promise(r => setTimeout(r, 4)); } };
    try { this.w = new Worker(new URL('./stage-dsp.js?v=42', import.meta.url), { type: 'module' }); this.w.onmessage = e => add(e.data); this.w.onerror = () => { if (!this.s.size) { this.w = null; plain(); } }; this.w.postMessage({ set: this.set, fs }); } catch (_) { plain(); }
  }
  has(n) { return this.s.has(n); }
  pick(name, midi) { const L = this.s.get(name); if (!L) return null; let b = L[0], d = 1e9; for (const q of L) { const k = Math.abs(q.midi - midi); if (k < d) { d = k; b = q; } } return b; }
  // one hit, right now (or at `at`). → the source, for stopping it early
  hit(name, { v = 1, rate = 1, at = 0, out = master, lp = 0, rr = false, pan = 0 } = {}) {
    if (!AC || AC.state !== 'running') return null; const L = this.s.get(name); if (!L) return null; const q = rr ? L[Math.random() * L.length | 0] : L[0], s = AC.createBufferSource(), g = AC.createGain(); s.buffer = q.b; s.playbackRate.value = rate; s.loop = q.loop; g.gain.value = v; let o = g; s.connect(g);
    if (lp) { const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; f.Q.value = .4; o.connect(f); o = f; } if (pan && AC.createStereoPanner) { const p = AC.createStereoPanner(); p.pan.value = pan; o.connect(p); o = p; } o.connect(out); s.start(at || 0); s.g = g; return s;
  }
  // a pitched note. dur 0 = sounds until stop() is called
  note(name, midi, { v = 1, at = 0, dur = 0, a = .02, r = .15, lp = 0, lp0 = 0, out = master, off = 0 } = {}) {
    if (!AC || AC.state !== 'running') return null; const q = this.pick(name, midi); if (!q) return null; const t = Math.max(AC.currentTime, at), s = AC.createBufferSource(), g = AC.createGain(); s.buffer = q.b; s.playbackRate.value = 2 ** ((midi - q.midi) / 12); s.loop = q.loop; let f = null;
    if (q.loop || a > .01) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); } else g.gain.setValueAtTime(v, t);
    if (lp) { f = AC.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = .3; if (lp0) { f.frequency.setValueAtTime(lp0, t); f.frequency.linearRampToValueAtTime(lp, t + a + .05); } else f.frequency.value = lp; s.connect(f).connect(g); } else s.connect(g); g.connect(out); s.start(t, q.loop ? Math.random() * q.b.duration * .8 : 0);
    const n = { s, g, f, stop(rel = r, when = 0) { const w = Math.max(AC.currentTime, when); try { g.gain.cancelScheduledValues(w); g.gain.setTargetAtTime(0, w, rel / 3); s.stop(w + rel * 2 + .05); } catch (_) {} } }; if (dur) { const e = t + dur; g.gain.setTargetAtTime(0, Math.max(e, t + a), r / 3); s.stop(e + r * 2 + .05); } return n;
  }
  // a convolver with one of the rendered rooms
  room(name) { const L = this.s.get(name); if (!L || !AC) return null; const c = AC.createConvolver(); let b = L[0].b; if (b.sampleRate !== AC.sampleRate) { const n = Math.floor(b.duration * AC.sampleRate), k = b.sampleRate / AC.sampleRate, o = AC.createBuffer(b.numberOfChannels, n, AC.sampleRate); for (let c2 = 0; c2 < b.numberOfChannels; c2++) { const x = b.getChannelData(c2), y = o.getChannelData(c2); for (let i = 0; i < n; i++) y[i] = x[Math.min(x.length - 1, i * k | 0)]; } b = o; } c.normalize = false; c.buffer = b; return c; }
}

// ---------- posable people, drawn as instances of body parts ----------
const floats = a => { if (a.array instanceof Float32Array && !a.isInterleavedBufferAttribute) return a; const o = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { o[i * 3] = a.getX(i); o[i * 3 + 1] = a.getY(i); o[i * 3 + 2] = a.getZ(i); } return new THREE.BufferAttribute(o, 3); };       // slimmed models store normals as bytes
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TINT = { cloth: 1, skin: 1, hair: 1 };
const _x = V(), _y = V(), _z = V(), _d = V(), _e = V(), _p = V(), _m = new THREE.Matrix4(), _n = new THREE.Matrix4(), _S = V(), _T = V();
// matrix that puts a thing at `o` with its forward (+z) along f and its top (+y) as close to u as possible
export function lay(m, o, f, u) { _z.copy(f).normalize(); _x.crossVectors(u, _z).normalize(); _y.crossVectors(_z, _x); m.makeBasis(_x, _y, _z); m.setPosition(o); return m; }
// same for limbs: they point along −y from a to b, with `pole` roughly in front
function bone(m, a, b, pole, len) { _y.subVectors(a, b); const L = _y.length() || 1; _y.divideScalar(L); _x.crossVectors(_y, pole).normalize(); _z.crossVectors(_x, _y); const k = len ? L / len : 1; m.makeBasis(_x, _d.copy(_y).multiplyScalar(k), _z); m.setPosition(a); return m; }
const UP = .275, LO = .24;
export class Crew {
  constructor(scene, root, max, { shadow = true, cast = null } = {}) { Object.assign(this, { scene, root, max, parts: new Map(), folk: [], shadow, cast, lib: new Map() }); }
  geo(name) {              // merge a model's pieces into: one mesh per tint, one plain, one metal
    if (this.lib.has(name)) return this.lib.get(name); const o = this.root.getObjectByName(name), G = new Map(); if (!o) { console.warn('no part', name); return []; }
    o.traverse(c => { if (!c.isMesh) return; const m = c.material, key = TINT[m.name] ? m.name : m.metalness > .5 ? 'metal' : m.roughness < .3 ? 'shiny' : 'plain', g = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone(), n = g.attributes.position.count, col = new Float32Array(n * 3), vc = g.attributes.color; for (let i = 0; i < n; i++) { const k = vc ? vc.getX(i) : 1; if (TINT[key]) col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k; else { col[i * 3] = m.color.r * k; col[i * 3 + 1] = m.color.g * k; col[i * 3 + 2] = m.color.b * k; } } const h = new THREE.BufferGeometry(); h.setAttribute('position', g.attributes.position); h.setAttribute('normal', floats(g.attributes.normal)); h.setAttribute('color', new THREE.BufferAttribute(col, 3)); G.has(key) ? G.get(key).push(h) : G.set(key, [h]); });
    const R = [...G].map(([key, gs]) => ({ key, g: gs.length > 1 ? mergeGeometries(gs) : gs[0] })); this.lib.set(name, R); return R;
  }
  static mats = null;
  mat(key) { Crew.mats ||= { cloth: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82 }), skin: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55 }), hair: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 }), plain: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62 }), shiny: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .24, clearcoat: .7, clearcoatRoughness: .12 }), metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .2, metalness: 1 }) }; return Crew.mats[key]; }
  slot(name, person) {
    let P = this.parts.get(name); if (!P) { P = { n: 0, max: this.max, meshes: this.geo(name).map(({ key, g }) => { const m = new THREE.InstancedMesh(g, this.mat(key), this.max); m.castShadow = this.shadow && (!this.cast || this.cast.test(name)); m.receiveShadow = this.shadow; m.frustumCulled = false; m.count = 0; m.key = key; this.scene.add(m); return m; }) }; this.parts.set(name, P); }
    const i = P.n++; for (const m of P.meshes) { m.count = P.n; if (TINT[m.key]) m.setColorAt(i, person[m.key] || new THREE.Color(1, 1, 1)); } return { P, i };
  }
  // spec: { at:[x,y,z], ry, parts:{legs,torso,hair,...}, cloth, skin, hair, hip }
  add(spec) {
    const p = { ...spec, M: new THREE.Matrix4(), torsoM: new THREE.Matrix4(), headM: new THREE.Matrix4(), lean: 0, side: 0, twist: 0, nod: 0, turn: 0, tilt: 0, breath: 0, hand: [V(-.22, .05, .25), V(.22, .05, .25)], pole: [V(-.5, -.6, -.3), V(.5, -.6, -.3)], palm: [null, null], S: {}, X: [] };
    p.hip = spec.hip || .52; for (const c of ['cloth', 'skin', 'hair']) if (p[c] != null) p[c] = new THREE.Color(p[c]); const s = (k, n) => { if (n) p.S[k] = this.slot(n, p); };
    s('legs', spec.legs); s('torso', spec.torso); s('head', 'head'); s('face', 'face'); s('hairS', spec.hairPart); s('extra', spec.extra); const sk = spec.bare ? 'Skin' : ''; for (const k of [0, 1]) { s('up' + k, 'armUp' + sk); s('lo' + k, 'armLow' + sk); s('ha' + k, 'hand'); } this.folk.push(p); return p;
  }
  // something held or standing near: its matrix is in the space of 'torso', 'root' or 'head'
  give(p, name, space = 'torso') { const x = { s: this.slot(name, p), m: new THREE.Matrix4(), space }; p.X.push(x); return x; }
  put(s, m) { if (s) for (const q of s.P.meshes) m.toArray(q.instanceMatrix.array, s.i * 16); }
  pose(p) {
    _m.makeRotationY(p.ry || 0); _m.setPosition(p.at[0], p.at[1] + (p.hop || 0), p.at[2]); p.M.copy(_m); if (p.scale) p.M.scale(_d.setScalar(p.scale));
    p.torsoM.copy(p.M).multiply(_n.makeRotationFromEuler(_eu.set(p.lean, p.twist, p.side)).setPosition(0, p.hip, 0)); this.put(p.S.legs, _n.copy(p.M).multiply(_m.makeTranslation(0, p.hip, 0)));
    const b = 1 + p.breath * .018; this.put(p.S.torso, _n.copy(p.torsoM).scale(_d.set(b, 1, 1 + p.breath * .035)));
    p.headM.copy(p.torsoM).multiply(_n.makeRotationFromEuler(_eu.set(p.nod, p.turn, p.tilt)).setPosition(0, .545, .0)); for (const k of ['head', 'face', 'hairS', 'extra']) this.put(p.S[k], p.headM);
    for (const k of [0, 1]) {
      _S.set(k ? .183 : -.183, .408, 0); _T.copy(p.hand[k]); _e.subVectors(_T, _S); let d = _e.length(); _e.divideScalar(d || 1); const f = Math.max(1, d / (UP + LO - .004)), a = UP * f, l = LO * f; const c = clamp((a * a + d * d - l * l) / (2 * a * d), -1, 1), sn = Math.sqrt(1 - c * c); _p.copy(p.pole[k]).addScaledVector(_e, -p.pole[k].dot(_e)).normalize(); const E = _E.copy(_S).addScaledVector(_e, a * c).addScaledVector(_p, a * sn);
      _q.copy(_p).negate(); this.put(p.S['up' + k], bone(_m, _S, E, _q, UP).premultiply(p.torsoM)); this.put(p.S['lo' + k], bone(_m, E, _T, _q, LO).premultiply(p.torsoM));
      const hd = p.palm[k]; if (hd) { _y.copy(hd[0]).normalize().negate(); _x.crossVectors(_y, hd[1]).normalize(); _z.crossVectors(_x, _y); _m.makeBasis(_x, _y, _z); _m.setPosition(_T); } else bone(_m, _T, _d2.copy(_T).add(_T).sub(E), _q, 0); this.put(p.S['ha' + k], _m.premultiply(p.torsoM));
    }
    for (const x of p.X) this.put(x.s, _n.multiplyMatrices(x.space === 'root' ? p.M : x.space === 'head' ? p.headM : p.torsoM, x.m));
  }
  flush() { for (const P of this.parts.values()) for (const m of P.meshes) m.instanceMatrix.needsUpdate = true; }
  // things that never move: many copies at given matrices
  props(name, Ms) { const G = []; for (const { key, g } of this.geo(name)) { const m = new THREE.InstancedMesh(g, this.mat(key), Ms.length); Ms.forEach((q, i) => m.setMatrixAt(i, q)); m.castShadow = this.shadow; m.receiveShadow = this.shadow; m.frustumCulled = false; this.scene.add(m); G.push(m); } return G; }
}
const _eu = new THREE.Euler(0, 0, 0, 'YXZ'), _E = V(), _q = V(), _d2 = V();
export const SKINS = [0xf2c6a0, 0xe0a478, 0xc98a5c, 0xa8683e, 0x7a4a2c, 0xf6d4b4], HAIRS = [0x1a1210, 0x3a2214, 0x6a3c1c, 0xa87838, 0xd8b068, 0x8a8a90, 0xc4c2c0, 0x7a2c14];

// ---------- a crowd that bounces, claps, waves and stands up, animated on the graphics card ----------
// spots: [[x,y,z,ry]]. set({ energy 0..1, stand 0..1, arms 0..1, clap 0..1 })
export function audience(scene, spots, { palette = [0x2a2436, 0x3a2a3a, 0x24303e, 0x4a2c2c, 0x5a4a3a], bright = 1, seated = true, beat = null } = {}) {
  const N = spots.length, merge = a => mergeGeometries(a.map(g => { const h = g.index ? g.toNonIndexed() : g; h.deleteAttribute('uv'); return h; })), sph = (r, x, y, z, sx = 1, sy = 1, sz = 1, a = 8, b = 6) => { const g = new THREE.SphereGeometry(r, quality.lite ? Math.max(5, a * .6 | 0) : a, quality.lite ? Math.max(3, b * .6 | 0) : b); g.scale(sx, sy, sz); g.translate(x, y, z); return g; };
  const lathe = new THREE.LatheGeometry([[.13, 0], [.15, .05], [.135, .14], [.165, .28], [.19, .38], [.15, .45], [.05, .49]].map(q => new THREE.Vector2(...q)), quality.lite ? 6 : 10); lathe.scale(1.02, 1, .68); const body = merge([lathe]), head = merge([sph(.108, 0, .62, .01, .92, 1.08, 1, 10, 8), sph(.05, 0, .5, 0), sph(.02, 0, .6, .115)]), hair = merge([sph(.118, 0, .655, -.018, .96, .92, 1, 10, 6)]);
  const seg = (a, b, r) => { const d = V(...b).sub(V(...a)), g = new THREE.CylinderGeometry(r * .8, r, d.length(), quality.lite ? 4 : 6, 1); g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()))); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return g; };
  const arm = s => { const g = merge([seg([s * .18, .4, 0], [s * .22, .2, .08], .042), seg([s * .22, .2, .08], [s * .1, .24, .28], .036)]), h = merge([sph(.04, s * .06, .26, .31, .8, 1, 1.1, 6, 5)]); return [g, h]; }, [la, lh] = arm(-1), [ra, rh] = arm(1), side = (g, v) => { g.setAttribute('sd', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(v), 1)); return g; };
  const sleeves = mergeGeometries([side(la, -1), side(ra, 1)]), hands = mergeGeometries([side(lh, -1), side(rh, 1)]); for (const g of [body, head, hair]) side(g, 0);
  const U = { t: { value: 0 }, en: { value: 0 }, st: { value: 0 }, ar: { value: 0 }, cl: { value: 0 }, bt: { value: 0 }, sway: { value: 0 } }, ph = new Float32Array(N * 2); for (let i = 0; i < N * 2; i++) ph[i] = Math.random();
  const make = (g, col, rough) => { const m = new THREE.MeshLambertMaterial(); m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = 'attribute float sd; attribute vec2 ph; uniform float t, en, st, ar, cl, bt, sway;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float up = smoothstep(ph.x * .7, ph.x * .7 + .3, st), k = ph.y, w = 5.5 + k * 3., raise = clamp(ar * 1.5 - k * .5, 0., 1.);
      if (abs(sd) > .5) { vec3 o = vec3(sd * .18, .4, 0.); vec3 q = transformed - o; float c = cl * (1. - raise); q.x -= sd * c * (.035 + .05 * abs(sin(t * (13. + k * 4.) + ph.x * 6.3))) * smoothstep(0., .25, q.z); q.y += c * .1 * smoothstep(0., .3, q.z);
        float a = -raise * (2.1 + .35 * sin(t * w * .7 + ph.x * 6.3 + sd)); q.yz = mat2(cos(a), sin(a), -sin(a), cos(a)) * q.yz; q.x += sd * raise * .06; transformed = o + q; }
      float j = mix(abs(sin(t * w + k * 6.3)), bt, .65); transformed.y += up * .34 + en * j * (.06 + .16 * up); float r = sin(t * (.6 + k) + ph.x * 6.3) * .03 + sway * sin(t * 1.6 + position.y * .3) * .16; transformed.x += r * transformed.y; transformed.z += en * .05 * sin(t * w * .5 + k * 6.) * transformed.y;`); }; const I = new THREE.InstancedMesh(g, m, N); I.frustumCulled = false; g.setAttribute('ph', new THREE.InstancedBufferAttribute(ph, 2)); const c = new THREE.Color(); spots.forEach((q, i) => { _m.makeRotationY((q[3] || 0) + rand(-.12, .12)); const s = rand(.92, 1.08); _m.scale(_d.set(s, s, s)); _m.setPosition(q[0] + rand(-.05, .05), q[1], q[2]); I.setMatrixAt(i, _m); I.setColorAt(i, c.set(col(i)).multiplyScalar(bright)); }); scene.add(I); return I; };
  const cl = spots.map(() => palette[Math.random() * palette.length | 0]), sk = spots.map(() => SKINS[Math.random() * SKINS.length | 0]), hr = spots.map(() => HAIRS[Math.random() * HAIRS.length | 0]);
  const M = [make(body, i => cl[i]), make(head, i => sk[i]), make(hair, i => hr[i]), make(sleeves, i => cl[i]), make(hands, i => sk[i])], S = { energy: 0, stand: 0, arms: 0, clap: 0, sway: 0 }, T = { ...S };
  return { M, set(o) { Object.assign(T, o); }, excite(v) { S.energy = Math.max(S.energy, v); }, snap() { Object.assign(S, T); }, show(v) { M.forEach(m => { m.visible = v; }); }, bright(v) { M.forEach(m => m.material.color.setScalar(v)); },
    update(dt, t, b = 0) { for (const k in S) S[k] = lerp(S[k], T[k], 1 - Math.exp(-dt * (k === 'stand' ? 1.2 : 2.4))); U.t.value = t % 1000; U.en.value = S.energy; U.st.value = S.stand; U.ar.value = S.arms; U.cl.value = S.clap; U.sway.value = S.sway; U.bt.value = b; } };
}
export { loadModel };

// ---------- one Blender object → a Group of at most one mesh per finish, colours and baked shadows in the vertices ----------
// Materials called 'tint…' stay separate and are returned as g.tint so that a game can colour them. Emissive ones become g.lit.
const FIN = {}; const finish = k => FIN[k] ||= k === 'metal' ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .3, metalness: .72, color: 0xffffff }) : k === 'gloss' ? new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .34, clearcoat: .7, clearcoatRoughness: .16 }) : k === 'lit' ? new THREE.MeshBasicMaterial({ vertexColors: true }) : k === 'satin' ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .36 }) : k === 'glass' ? new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .05, transparent: true, opacity: .34, clearcoat: 1, depthWrite: false }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72 });
export function melt(src, { shadow = true, cast = shadow, own = false, cheap = false } = {}) {
  const G = new THREE.Group(), by = new Map(); src.updateMatrixWorld(true); const inv = src.matrixWorld.clone().invert(), m4 = new THREE.Matrix4();
  src.traverse(o => { if (!o.isMesh) return; const m = o.material, k = /^tint/.test(m.name) ? m.name : m.emissiveIntensity > 0 && m.emissive && m.emissive.r + m.emissive.g + m.emissive.b > .01 ? 'lit' : m.transparent && m.opacity < 1 ? 'glass' : m.metalness > .6 ? 'metal' : cheap && (m.clearcoat > .2 || m.roughness < .34) ? 'satin' : m.clearcoat > .2 || m.roughness < .34 ? 'gloss' : 'plain', g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(m4.multiplyMatrices(inv, o.matrixWorld)), n = g.attributes.position.count, vc = g.attributes.color, col = new Float32Array(n * 3), e = k === 'lit' ? Math.min(3, m.emissiveIntensity) : 1, c = k === 'lit' ? m.emissive : m.color, t = /^tint/.test(k); for (let i = 0; i < n; i++) { const a = vc && k !== 'lit' ? vc.getX(i) : 1; col[i * 3] = (t ? 1 : c.r * e) * a; col[i * 3 + 1] = (t ? 1 : c.g * e) * a; col[i * 3 + 2] = (t ? 1 : c.b * e) * a; } const h = new THREE.BufferGeometry(); h.setAttribute('position', g.attributes.position); h.setAttribute('normal', floats(g.attributes.normal)); h.setAttribute('color', new THREE.BufferAttribute(col, 3)); by.has(k) ? by.get(k).push(h) : by.set(k, [h]); });
  for (const [k, gs] of by) { const t = /^tint/.test(k), mat = t ? new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .3, clearcoat: .8, clearcoatRoughness: .12 }) : own ? finish(k).clone() : finish(k), M = new THREE.Mesh(gs.length > 1 ? mergeGeometries(gs) : gs[0], mat); M.castShadow = cast && k !== 'lit' && k !== 'glass'; M.receiveShadow = shadow; M.name = k; G.add(M); if (t) G.tint = M; if (k === 'lit') G.lit = M; }
  return G;
}

// ---------- start screens: a row of big pictures to point at ----------
import { ctx, view, text, rrect, fit, keycap, pointer, inp } from './core.js?v=42';
export function cardBoxes(n, { y = .3, h = .44, max = .29 } = {}) { const { W, H } = view, g = W * .022, w = Math.min(W * max, (W * .9 - g * (n - 1)) / n), x0 = (W - w * n - g * (n - 1)) / 2; return Array.from({ length: n }, (_, i) => ({ x: x0 + i * (w + g), y: H * y, w, h: H * h })); }
export const overBox = B => B.findIndex(c => inp.x > c.x && inp.x < c.x + c.w && inp.y > c.y && inp.y < c.y + c.h);
const lift = [];
export function drawCards(items, B, hover, t, { title, sub, col = '#ffd84a', ink = '12,16,40', foot = '', prompt = true, best = null }) {
  const { W, H } = view, g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, `rgba(${ink},.82)`); g.addColorStop(.24, `rgba(${ink},.12)`); g.addColorStop(.7, `rgba(${ink},.12)`); g.addColorStop(1, `rgba(${ink},.8)`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  text(title, W / 2, H * .115, H * .115, '#fff', 'center', 800, H * .014, `rgba(${ink},.9)`); if (sub) text(sub, W / 2, H * .215, H * .036, col, 'center', 700, H * .008, `rgba(${ink},.9)`);
  items.forEach((m, i) => {
    const c = B[i], on = i === hover; lift[i] = lerp(lift[i] || 0, on ? 1 : 0, .2); const k = lift[i], s = 1 + k * .045; ctx.save(); ctx.translate(c.x + c.w / 2, c.y + c.h / 2 - k * H * .008); ctx.scale(s, s); const w = c.w, h = c.h, r = H * .035;
    ctx.fillStyle = 'rgba(0,0,0,.28)'; rrect(-w / 2 + 4, -h / 2 + 10, w, h, r); ctx.fill(); ctx.fillStyle = `rgba(${ink},.94)`; rrect(-w / 2, -h / 2, w, h, r); ctx.fill(); ctx.save(); rrect(-w / 2, -h / 2, w, h, r); ctx.clip(); const q = ctx.createLinearGradient(0, -h / 2, 0, h * .2); q.addColorStop(0, m.col); q.addColorStop(1, m.col + '55'); ctx.fillStyle = q; ctx.fillRect(-w / 2, -h / 2, w, h * .6); ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.beginPath(); ctx.ellipse(-w * .1, -h * .52, w * .8, h * .3, -.2, 0, 7); ctx.fill(); if (m.icon) { ctx.save(); ctx.translate(0, -h * .2); m.icon(Math.min(h * .4, w * .5), t, k); ctx.restore(); } ctx.restore();
    if (on || k > .05) { ctx.globalAlpha = k; ctx.lineWidth = H * .007; ctx.strokeStyle = '#fff'; rrect(-w / 2, -h / 2, w, h, r); ctx.stroke(); ctx.globalAlpha = 1; } fit(m.name, 0, h * .21, H * .056, w * .88, '#fff'); fit(m.sub, 0, h * .36, H * .031, w * .88, '#d6e0ff', 600); if (m.note) fit(m.note, 0, -h * .43 + H * .01, H * .026, w * .8, '#fff', 700); ctx.restore();
  });
  if (foot) fit(foot, W / 2, H * .845, H * .034, W * .9, '#fff', 700); if (prompt && !inp.touch) keycap('A', 'Point and press', W / 2, H * .925, H * .034); if (prompt) pointer(col);
}
