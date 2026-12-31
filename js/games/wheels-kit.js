// Shared parts for the three speed games (racer, drone, snow): GPU particles, ground ribbons, speed streaks, a small music
// sequencer, an engine voice, terrain noise, and split screen through one ArrayCamera (so bloom and grading still work).
import { THREE, view, renderer, quality, clamp, lerp, AC, master, getNoise } from '../core.js?v=41';
import { DEFS, songKey, load, loop, end, engineBuf, noiseBandBuf, REF } from '../baked.js?v=41';

// ---------- noise ----------
export const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const hs = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return lerp(lerp(hs(i, j), hs(i + 1, j), f), lerp(hs(i, j + 1), hs(i + 1, j + 1), f), g); };
export const fbm = (x, y) => vn(x, y) * .53 + vn(x * 2.1 + 5, y * 2.1) * .27 + vn(x * 4.3, y * 4.3 + 9) * .13 + vn(x * 9, y * 9) * .07;
export function rng(seed) { let a = seed | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// a tiling grey noise picture, used to give big surfaces some grain
let _nt = null;
export function noiseTex() {
  if (_nt) return _nt; const n = 256, d = new Uint8Array(n * n * 4), w = (x, y, p) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const q = (a, b) => hs((a % p + p) % p + p * 7, (b % p + p) % p); return lerp(lerp(q(i, j), q(i + 1, j), f), lerp(q(i, j + 1), q(i + 1, j + 1), f), g); };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n, a = w(u * 8, v * 8, 8) * .4 + w(u * 16, v * 16, 16) * .27 + w(u * 32, v * 32, 32) * .18 + w(u * 64, v * 64, 64) * .15, b = w(u * 4 + 9, v * 4, 4) * .5 + w(u * 12, v * 12, 12) * .5, i = (y * n + x) * 4; d[i] = a * 255; d[i + 1] = b * 255; d[i + 2] = hs(x, y) * 255; d[i + 3] = 255; }
  _nt = new THREE.DataTexture(d, n, n); _nt.wrapS = _nt.wrapT = THREE.RepeatWrapping; _nt.magFilter = THREE.LinearFilter; _nt.minFilter = THREE.LinearMipmapLinearFilter; _nt.generateMipmaps = true; _nt.anisotropy = 4; _nt.needsUpdate = true; return _nt;
}
// add world-space grain to any lit material: s1 fine scale, s2 broad scale, amount
export function grain(m, { s1 = .22, s2 = .021, k = .38, extra = '' } = {}) {
  m.onBeforeCompile = s => {
    s.uniforms.gN = { value: noiseTex() }; s.vertexShader = 'varying vec3 gW; varying vec3 gNw;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n gW = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz; gNw = mat3(modelMatrix) * mat3(instanceMatrix) * normal;\n#else\n gW = (modelMatrix * vec4(position, 1.)).xyz; gNw = mat3(modelMatrix) * normal;\n#endif');
    s.fragmentShader = 'uniform sampler2D gN; varying vec3 gW; varying vec3 gNw;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 gA = abs(normalize(gNw)); vec2 gP = gA.y > .55 ? gW.xz : gA.x > gA.z ? gW.zy : gW.xy;
      float gF = texture2D(gN, gP * ${s1.toFixed(4)}).r, gB = texture2D(gN, gP * ${s2.toFixed(4)}).g; diffuseColor.rgb *= 1. + ${k.toFixed(3)} * ((gF - .5) * 1.3 + (gB - .5) * 1.1);
      ${extra}`);
  }; m.customProgramCacheKey = () => 'grain' + s1 + s2 + k + extra; return m;
}

// ---------- particles that move on the GPU: only spawning costs anything ----------
export class Puffs {
  constructor(scene, max = 400, { additive = false, map = null, soft = 1.6, streak = 0 } = {}) {
    this.n = max; this.i = 0; this.t = 0; this.dirty = 0; const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = (k, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; };
    this.A = at('aP', 4); this.B = at('aV', 4); this.C = at('aS', 4); this.D = at('aC', 4); for (let i = 0; i < max; i++) { this.A.array[i * 4 + 3] = -99; this.B.array[i * 4 + 3] = .01; } g.instanceCount = max;
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), T: { value: 0 } },
      vertexShader: `attribute vec4 aP, aV, aS, aC; uniform float T; varying vec4 vC; varying vec2 vU; varying float vA;
        #include <fog_pars_vertex>
        void main(){ float a = T - aP.w, l = aV.w, k = a / l; vU = position.xy; vC = aC; vA = k; if (k < 0. || k > 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
          float dr = aS.w, f = dr > 0. ? (1. - exp(-dr * a)) / dr : a; vec3 p = aP.xyz + aV.xyz * f; p.y += .5 * aS.z * a * a; float s = mix(aS.x, aS.y, sqrt(k)); vec4 mvPosition = viewMatrix * vec4(p, 1.);
          ${streak ? `vec3 v = mat3(viewMatrix) * (aV.xyz * exp(-dr * a) + vec3(0., aS.z * a, 0.)); vec2 d = length(v.xy) > .01 ? normalize(v.xy) : vec2(0., 1.); mvPosition.xy += d * position.y * (s + length(v.xy) * ${streak.toFixed(3)}) + vec2(-d.y, d.x) * position.x * s;` : `float r = aP.x * 3. + aP.w * 7.; mat2 R = mat2(cos(r), -sin(r), sin(r), cos(r)); vU = position.xy; mvPosition.xy += R * position.xy * s;`}
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `varying vec4 vC; varying vec2 vU; varying float vA;
        #include <fog_pars_fragment>
        void main(){ float r = length(vU); if (r > 1.) discard; float a = pow(1. - r, ${soft.toFixed(2)}) * vC.a * smoothstep(0., .08, vA) * (1. - vA); gl_FragColor = vec4(vC.rgb * ${streak || additive ? '1.' : '(1. + .12 * vU.y)'}, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }` });
    if (additive) this.m.fog = false; this.mesh = new THREE.Mesh(g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; scene.add(this.mesh); this._c = new THREE.Color();
  }
  // position, velocity, start size, end size, seconds, colour, opacity, gravity, drag
  spawn(x, y, z, vx, vy, vz, s0, s1, life, col, alpha = 1, grav = 0, drag = 0) {
    const i = this.i * 4; this.i = (this.i + 1) % this.n; const c = col.isColor ? col : this._c.set(col); this.A.array.set([x, y, z, this.t], i); this.B.array.set([vx, vy, vz, life], i); this.C.array.set([s0, s1, grav, drag], i); this.D.array.set([c.r, c.g, c.b, alpha], i); this.dirty = 1;
  }
  update(dt) { this.t += dt; this.m.uniforms.T.value = this.t; if (this.dirty) { this.dirty = 0; this.A.needsUpdate = this.B.needsUpdate = this.C.needsUpdate = this.D.needsUpdate = true; } }
  clear() { for (let i = 0; i < this.n; i++) this.A.array[i * 4 + 3] = -99; this.A.needsUpdate = true; this.t = 0; }
}

// ---------- a ribbon laid down behind something (skid marks, snow tracks, light trails) ----------
export class Ribbon {
  constructor(scene, n, mat) {
    this.n = n; this.i = 0; this.on = false; const g = this.g = new THREE.BufferGeometry(); this.P = new Float32Array(n * 12); this.K = new Float32Array(n * 4); const idx = []; for (let i = 0; i < n; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2);
    this.pa = new THREE.BufferAttribute(this.P, 3); this.ka = new THREE.BufferAttribute(this.K, 1); this.pa.setUsage(THREE.DynamicDrawUsage); this.ka.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.pa); g.setAttribute('k', this.ka); const u = new Float32Array(n * 8), nr = new Float32Array(n * 12); for (let i = 0; i < n; i++) { u[i * 8 + 2] = 1; u[i * 8 + 5] = 1; u[i * 8 + 6] = 1; u[i * 8 + 7] = 1; for (let j = 0; j < 4; j++) nr[i * 12 + j * 3 + 1] = 1; } g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setAttribute('normal', new THREE.BufferAttribute(nr, 3)); g.setIndex(idx); this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; scene.add(this.mesh); this.l = new Float32Array(7);
  }
  // next cross-section: left and right edge and a strength 0..1; a new strip starts after stop()
  add(lx, ly, lz, rx, ry, rz, k) {
    const l = this.l; if (this.on) { const i = this.i; this.i = (i + 1) % this.n; const P = this.P, o = i * 12; P[o] = l[0]; P[o + 1] = l[1]; P[o + 2] = l[2]; P[o + 3] = l[3]; P[o + 4] = l[4]; P[o + 5] = l[5]; P[o + 6] = lx; P[o + 7] = ly; P[o + 8] = lz; P[o + 9] = rx; P[o + 10] = ry; P[o + 11] = rz; this.K[i * 4] = this.K[i * 4 + 1] = l[6]; this.K[i * 4 + 2] = this.K[i * 4 + 3] = k; this.pa.needsUpdate = this.ka.needsUpdate = true; }
    l[0] = lx; l[1] = ly; l[2] = lz; l[3] = rx; l[4] = ry; l[5] = rz; l[6] = k; this.on = true;
  }
  stop() { this.on = false; }
  clear() { this.P.fill(0); this.K.fill(0); this.pa.needsUpdate = this.ka.needsUpdate = true; this.on = false; this.i = 0; }
}
export const ribbonMat = (color, { opacity = .5, additive = false } = {}) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { c: { value: new THREE.Color(color) }, o: { value: opacity } },
  vertexShader: 'attribute float k; varying float vK; varying vec2 vU; void main(){ vK = k; vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 c; uniform float o; varying float vK; varying vec2 vU; void main(){ float e = smoothstep(0., .25, vU.x) * smoothstep(1., .75, vU.x); gl_FragColor = vec4(c, vK * o * e);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }' });

// ---------- air rushing past: lines in a tube around the camera (add .mesh to a camera or the scene) ----------
export class Streaks {
  constructor(parent, n = 90, { color = 0xffffff, r0 = 2.6, r1 = 9, len = 70 } = {}) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 0, 1, -1, 0, 1], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { a[i * 4] = Math.random() * 6.283; a[i * 4 + 1] = lerp(r0, r1, Math.random()); a[i * 4 + 2] = Math.random(); a[i * 4 + 3] = .5 + Math.random(); } g.setAttribute('a', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { T: { value: 0 }, k: { value: 0 }, c: { value: new THREE.Color(color) } },
      vertexShader: `attribute vec4 a; uniform float T, k; varying float o; void main(){ float z = fract(a.z + T * a.w); vec3 p = vec3(cos(a.x) * a.y, sin(a.x) * a.y, -${len.toFixed(1)} * (1. - z)); p.z -= position.z * (3. + 9. * k); vec2 t = vec2(-sin(a.x), cos(a.x)); p.xy += t * position.x * .018; o = (1. - position.z) * smoothstep(0., .3, z) * smoothstep(1., .85, z) * k; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`, fragmentShader: 'uniform vec3 c; varying float o; void main(){ gl_FragColor = vec4(c, o * .55); }' });
    this.mesh = new THREE.Mesh(g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; parent.add(this.mesh);
  }
  set(dt, k) { this.m.uniforms.T.value += dt * (.6 + k * 1.6); this.m.uniforms.k.value = k; this.mesh.visible = k > .02; }
}

// ---------- split screen in one render pass ----------
// const split = new Split(); split.set([cam1, cam2]) before rendering; use split.cam as the game's camera
export class Split {
  constructor() { this.cam = new THREE.ArrayCamera([]); this.cam.near = .1; this.cam.far = 9000; this.fr = [new THREE.Frustum(), new THREE.Frustum()]; this.m = new THREE.Matrix4(); this.cull = []; }
  layout(cams) {
    const pr = quality.high ? Math.min(window.devicePixelRatio || 1, 1.5) : view.DPR, W = view.W * pr, H = view.H * pr; this.cam.cameras.length = 0;
    cams.forEach((c, i) => { c.viewport = c.viewport || new THREE.Vector4(); c.viewport.set(Math.round(i * W / 2), 0, Math.round(W / 2), Math.round(H)); c.aspect = view.W / 2 / view.H; c.updateProjectionMatrix(); c.updateMatrixWorld(); this.cam.cameras.push(c); this.fr[i].setFromProjectionMatrix(this.m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); });
    const o = this.cam; o.position.copy(cams[0].position); o.quaternion.identity(); o.updateMatrixWorld(); const s = 1 / 20000; o.projectionMatrix.set(s, 0, 0, 0, 0, s, 0, 0, 0, 0, -s, 0, 0, 0, 0, 1); o.projectionMatrixInverse.copy(o.projectionMatrix).invert();       // sees everything: we cull by hand below
    for (const q of this.cull) { const b = q.geometry.boundingSphere, B = this._b = this._b || new THREE.Sphere(); q.visible = !q.userData.off; if (!b || !q.visible) continue; B.copy(b).applyMatrix4(q.matrixWorld); q.visible = this.fr[0].intersectsSphere(B) || this.fr[1].intersectsSphere(B); }
  }
  uncull() { for (const q of this.cull) q.visible = !q.userData.off; }
}

// ---------- music: a step sequencer that schedules a little ahead ----------
// song: { bpm, bars, bass: ['..'], chords: [[midi…] per bar], lead: [midi or 0 per step] , drums: { k: 'x...', s:'', h:'' } }
const HZ = m => 440 * Math.pow(2, (m - 69) / 12);
export class Song {
  constructor(s) { this.s = s; this.on = false; this.vol = s.vol || .5; this.rate = 1; this.up = 0; this.level = 1; this.v = 1; this.want = false; this.p = null; this.key = songKey(s); DEFS.set(this.key, s); if (quality.lite) load(this.key); }
  start() { this.want = true; if (this.on || !AC || AC.state !== 'running') return; if (quality.lite) return this.startBaked(); this.on = true; this.out = AC.createGain(); this.out.gain.value = this.vol * this.v; this.lp = AC.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 16000; this.out.connect(this.lp).connect(master); this.d = AC.createDelay(1); this.d.delayTime.value = 60 / this.s.bpm * .75; const fb = AC.createGain(); fb.gain.value = .32; this.dg = AC.createGain(); this.dg.gain.value = .3; this.dg.connect(this.d); this.d.connect(fb).connect(this.d); this.d.connect(this.out); this.step = 0; this.next = AC.currentTime + .06; }
  // light graphics: the baked loop, one source and one gain
  startBaked() { const e = load(this.key); if (e.failed) this.want = false; if (!e.buf) return; this.on = true; this.e = e; this.p = loop(e, 0, master); this.upd = 0; this.sync(); }
  sync() { const now = performance.now(); if (now < this.upd) return; this.upd = now + 100; const t = AC.currentTime, r = Math.max(this.rate, Math.pow(2, this.up / 12)) || 1; this.p.src.playbackRate.setTargetAtTime(Math.min(2, Math.max(.5, r)), t, .05); const g = this.e.g * this.v * (.55 + .45 * this.level) * (this.dk ? .75 : 1); if (Number.isFinite(g)) this.p.g.gain.setTargetAtTime(g, t, .1); }
  stop(fade = .4) { this.want = false; this.v = 1; this.dk = false; if (!this.on) return; this.on = false; if (this.p) { end(this.p, fade); this.p = null; return; } const o = this.out, d = this.d; try { o.gain.setTargetAtTime(0, AC.currentTime, fade / 3); setTimeout(() => { o.disconnect(); d.disconnect(); }, fade * 1000 + 600); } catch (_) {} }
  duck(hz, k = .1) { this.dk = hz < 8000; if (this.on && !this.p) this.lp.frequency.setTargetAtTime(hz, AC.currentTime, k); }
  volume(v) { this.v = v; if (this.on && !this.p) this.out.gain.setTargetAtTime(v * this.vol, AC.currentTime, .1); }
  note(f, t, d, type, v, { echo = 0, a = .005, cut = 0, det = 0 } = {}) { const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.value = f; o.detune.value = det; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setTargetAtTime(0, t + d * .55, d * .22); let n = o; if (cut) { const l = AC.createBiquadFilter(); l.type = 'lowpass'; l.Q.value = 5; l.frequency.setValueAtTime(cut * 2.2, t); l.frequency.exponentialRampToValueAtTime(cut * .5, t + d); n = o.connect(l); } n.connect(g); g.connect(this.out); if (echo) g.connect(this.dg); o.start(t); o.stop(t + d * 1.6 + .05); }
  hit(t, k) {
    if (k === 'k') { const o = AC.createOscillator(), g = AC.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + .11); g.gain.setValueAtTime(.8, t); g.gain.exponentialRampToValueAtTime(.001, t + .2); o.connect(g).connect(this.out); o.start(t); o.stop(t + .22); return; }
    const b = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(), L = k === 's' ? .16 : k === 'o' ? .22 : .045; b.buffer = getNoise(); f.type = k === 's' ? 'bandpass' : 'highpass'; f.frequency.value = k === 's' ? 1900 : 8200; f.Q.value = .7; g.gain.setValueAtTime(k === 's' ? .42 : .13, t); g.gain.exponentialRampToValueAtTime(.001, t + L); b.connect(f).connect(g).connect(this.out); b.start(t, Math.random() * .5); b.stop(t + L + .02); if (k === 's') this.note(190, t, .07, 'triangle', .22);
  }
  tick() {
    if (!this.on && this.want) this.start(); if (!this.on || !AC) return; if (this.p) return this.sync(); const s = this.s, n16 = 60 / (s.bpm * this.rate) / 4; if (this.next < AC.currentTime - .3) this.next = AC.currentTime + .03;
    while (this.next < AC.currentTime + .14) {
      const t = this.next, k = this.step, b = Math.floor(k / 16), i = k % 16, ch = s.chords[b % s.chords.length], u = this.up, D = s.drums, L = this.level, sec = Math.floor(b / 4);
      for (const q in D) { const p = D[q], c = p[(k) % p.length]; if (c === 'x' && (L > .5 || q === 'h')) this.hit(t, q); } if (L > .8 && b % 4 === 3 && i > 11) this.hit(t, i & 1 ? 'h' : 's');
      const bp = s.bass[b % s.bass.length][i]; if (bp && bp !== '.') this.note(HZ(ch[0] - 24 + u + (bp === '8' ? 12 : bp === '5' ? 7 : 0)), t, n16 * 1.7, s.bassWave || 'sawtooth', .2, { cut: s.bassCut || 500 });
      if (i === 0 && s.pad !== 0) for (const m of ch) for (const d of [-7, 7]) this.note(HZ(m + u), t, n16 * 15, s.padWave || 'sawtooth', .022 * (s.pad || 1), { a: .12, det: d, cut: s.padCut || 1100 });
      if (s.arp && s.arp[i % s.arp.length] !== '.' && L > .3) this.note(HZ(ch[+s.arp[i % s.arp.length] % ch.length] + 12 * (1 + (+s.arp[i % s.arp.length] / ch.length | 0)) + u), t, n16 * 1.5, s.arpWave || 'triangle', .065 * (s.arpVol || 1), { echo: 1 });
      if (s.lead && sec % 2 === 1 && L > .6) { const m = s.lead[k % s.lead.length]; if (m) this.note(HZ(m + u), t, n16 * 2.6, s.leadWave || 'square', .05 * (s.leadVol || 1), { echo: 1, a: .012, cut: 2600 }); }
      this.step++; this.next += n16 * (s.swing ? (i & 1 ? 1 - s.swing : 1 + s.swing) : 1);
    }
  }
}

// ---------- motor voice: car engine or drone rotors ----------
export class Motor {
  constructor({ waves = [['sawtooth', 1], ['sawtooth', 1.007], ['square', .5]], q = 1.2 } = {}) { this.w = waves; this.q = q; this.on = false; this.want = false; this.pan = 0; this.lt = null; }
  start(pan = 0) { this.want = true; this.pan = pan; if (this.on || !AC || AC.state !== 'running') return; if (quality.lite) return this.startLite(); this.on = true; const g = this.gn = AC.createGain(), f = this.f = AC.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = this.q; g.gain.value = 0; this.os = this.w.map(([t, k, v = 1]) => { const o = AC.createOscillator(), a = AC.createGain(); o.type = t; o.k = k; a.gain.value = v; o.connect(a).connect(f); o.start(); return o; }); const p = AC.createStereoPanner ? AC.createStereoPanner() : null; if (p) { p.pan.value = pan; f.connect(g).connect(p).connect(master); } else f.connect(g).connect(master);
    const nz = (type, fr, Q) => { const b = AC.createBufferSource(), l = AC.createBiquadFilter(), v = AC.createGain(); b.buffer = getNoise(); b.loop = true; l.type = type; l.frequency.value = fr; l.Q.value = Q; v.gain.value = 0; b.connect(l).connect(v).connect(master); b.start(); return { b, l, v }; }; this.wind = nz('bandpass', 700, .5); this.sq = nz('bandpass', 1500, 7); }
  // light graphics: an engine loop plus at most one noise loop (wind or squeal, whichever is louder)
  startLite() { this.on = true; this.lt = { e: loop({ buf: engineBuf(this.w) }, 0, master), n: null, kind: '' }; this.upd = 0; }
  setLite(f, vol, wind, squeal) { const now = performance.now(); if (now < this.upd) return; this.upd = now + 100; const t = AC.currentTime, L = this.lt; L.e.src.playbackRate.setTargetAtTime(Math.min(8, Math.max(.1, f / REF)), t, .08); L.e.g.gain.setTargetAtTime(vol, t, .08);
    const kind = squeal > wind * .7 && squeal > .002 ? 'sq' : wind > .002 ? 'wind' : L.kind, v = kind === 'sq' ? squeal : wind;
    if (kind !== L.kind) { if (L.n) end(L.n, .15); L.n = loop({ buf: kind === 'sq' ? noiseBandBuf(1500, 7) : noiseBandBuf(700, .5) }, 0, master); L.kind = kind; }
    if (L.n) L.n.g.gain.setTargetAtTime(v, t, .1); }
  set({ f = 80, cut = 600, vol = .08, wind = 0, windF = 700, squeal = 0, squealF = 1400 }) { if (!this.on && this.want) this.start(this.pan); if (!this.on) return;
    const fin = (x, d, hi) => Number.isFinite(x) ? Math.min(hi, Math.max(0, x)) : d; f = fin(f, 80, 8000); cut = fin(cut, 600, 20000); vol = fin(vol, 0, 2); wind = fin(wind, 0, 2); windF = fin(windF, 700, 20000); squeal = fin(squeal, 0, 2); squealF = fin(squealF, 1400, 20000);
    if (this.lt) return this.setLite(f, vol, wind, squeal); const t = AC.currentTime; for (const o of this.os) o.frequency.setTargetAtTime(f * o.k, t, .03); this.f.frequency.setTargetAtTime(cut, t, .05); this.gn.gain.setTargetAtTime(vol, t, .05); this.wind.v.gain.setTargetAtTime(wind, t, .1); this.wind.l.frequency.setTargetAtTime(windF, t, .1); this.sq.v.gain.setTargetAtTime(squeal, t, .04); this.sq.l.frequency.setTargetAtTime(squealF, t, .05); }
  stop() { this.want = false; if (!this.on) return; this.on = false; if (this.lt) { end(this.lt.e, .3); if (this.lt.n) end(this.lt.n, .3); this.lt = null; return; } const o = this; try { const t = AC.currentTime; for (const g of [o.gn, o.wind.v, o.sq.v]) g.gain.setTargetAtTime(0, t, .08); const os = o.os, b = [o.wind.b, o.sq.b]; setTimeout(() => { os.forEach(x => x.stop()); b.forEach(x => x.stop()); }, 500); } catch (_) {} }
}
// merge plain geometries [{g, m?: Matrix4, c: colour}] into one with vertex colours
export function meld(list) {
  let n = 0; const G = list.map(q => { const g = q.g.index ? q.g.toNonIndexed() : q.g.clone(); if (q.m) g.applyMatrix4(q.m); n += g.attributes.position.count; return g; }), P = new Float32Array(n * 3), N = new Float32Array(n * 3), K = new Float32Array(n * 3), c = new THREE.Color(); let o = 0;
  G.forEach((g, i) => { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); c.set(list[i].c); for (let k = 0; k < g.attributes.position.count; k++) c.toArray(K, (o + k) * 3); o += g.attributes.position.count; g.dispose(); });
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.BufferAttribute(P, 3)); r.setAttribute('normal', new THREE.BufferAttribute(N, 3)); r.setAttribute('color', new THREE.BufferAttribute(K, 3)); return r;
}
export const M4 = (x, y, z, sx = 1, sy = 1, sz = 1, ry = 0, rx = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz));
