// The light-blade the sword games share (model, swing trail, hum) and the blade-against-blade distance test.
import { THREE } from './core.js?v=34';

// ---------- glow: soft at the edges from every angle, also when you look along the blade ----------
const glowMat = (color, o, p) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color) }, o: { value: o }, p: { value: p }, len: { value: 1 } },
  vertexShader: `varying vec3 n, e, a; varying float y; uniform float len; void main(){ y = -position.z / len; n = normalMatrix * normal; a = normalMatrix * vec3(0., 0., 1.); vec4 q = modelViewMatrix * vec4(position, 1.); e = -q.xyz; gl_Position = projectionMatrix * q; }`,
  fragmentShader: `uniform vec3 c; uniform float o, p; varying vec3 n, e, a; varying float y;
    void main(){ vec3 A = normalize(a), E = e - A * dot(e, A); float k = abs(dot(normalize(n), E / max(length(E), 1e-4)));
      float ends = smoothstep(0., .03, y) * (1. - smoothstep(.93, 1., y)); gl_FragColor = vec4(c, o * pow(max(k, 1e-4), p) * ends); }`
});
const hiltM = { dark: new THREE.MeshStandardMaterial({ color: 0x23202e, metalness: .3, roughness: .55 }), gold: new THREE.MeshStandardMaterial({ color: 0xe8b850, metalness: 1, roughness: .26 }), steel: new THREE.MeshStandardMaterial({ color: 0xc8ccd8, metalness: 1, roughness: .24 }) };
const lathe = (pts, m, seg = 24) => { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg); g.rotateX(-Math.PI / 2); return new THREE.Mesh(g, m); };   // profile axis: + = towards the tip (−z)

export function makeSaber(color, len = 1.22, { ghost = false } = {}) {
  const g = new THREE.Group(), hilt = new THREE.Group(), blade = new THREE.Group(); g.add(hilt, blade); blade.position.z = -.08;
  const gem = new THREE.MeshBasicMaterial({ color });
  if (!ghost) {
    hilt.add(lathe([[0, -.19], [.024, -.186], [.03, -.17], [.024, -.155]], hiltM.gold), lathe([[.023, -.155], [.025, -.09], [.022, -.02], [.024, .03]], hiltM.dark), lathe([[.024, .03], [.034, .038], [.038, .052], [.03, .066], [.026, .07], [.03, .078], [.022, .092], [0, .092]], hiltM.steel));
    for (let i = 0; i < 5; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(.0245, .0035, 6, 20), hiltM.gold); r.position.z = .135 - i * .03; hilt.add(r); }
    for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.ConeGeometry(.013, .085, 4), hiltM.gold); f.position.set(s * .058, 0, -.062); f.rotation.set(0, 0, -s * Math.PI / 2 + s * .0); f.rotation.y = s * .5; f.scale.z = .6; hilt.add(f); }
    const j = new THREE.Mesh(new THREE.OctahedronGeometry(.014), gem); j.position.set(0, .034, -.05); hilt.add(j);
  }
  // a tapered crystal: hexagonal, a little flat, pointed
  const R = [[.017, 0], [.0155, len * .5], [.012, len * .9], [.0005, len]], cg = new THREE.LatheGeometry(R.map(p => new THREE.Vector2(...p)), 6); cg.rotateX(-Math.PI / 2); cg.scale(1, .72, 1);
  const core = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ toneMapped: false, transparent: ghost, opacity: ghost ? .25 : 1 })); if (!ghost) blade.add(core);
  const layers = (ghost ? [[.035, .4, 1.4]] : [[.034, .95, 1.5], [.1, .3, 2.6]]).map(([r, o, p]) => { const q = new THREE.CylinderGeometry(r, r, len * 1.03, 20, 1, true); q.rotateX(Math.PI / 2); q.translate(0, 0, -len * .505); const m = new THREE.Mesh(q, glowMat(color, o, p)); m.material.uniforms.len.value = len * 1.03; m.userData.o = o; blade.add(m); return m; });
  const u = g.userData = { blade, len, core, layers,
    color(c) { const k = new THREE.Color(c); core.material.color.copy(k).lerp(new THREE.Color(0xffffff), .5).multiplyScalar(1.9); gem.color.copy(k).multiplyScalar(1.6); layers.forEach(l => l.material.uniforms.c.value.copy(k)); },
    power(k) { layers.forEach(l => { l.material.uniforms.o.value = l.userData.o * k; }); },          // brighter for a moment after a clash
    extend(k) { blade.scale.set(1, 1, Math.max(.001, k)); blade.visible = k > .01; } };
  u.color(color); return g;
}

// ---------- the light a fast blade leaves behind ----------
export class Trail {
  constructor(scene, color, n = 18) {
    this.n = n; const g = this.geo = new THREE.BufferGeometry(); this.pos = new Float32Array(n * 6); this.k = new Float32Array(n * 2); const uv = new Float32Array(n * 2), idx = [];
    for (let i = 0; i < n; i++) { uv[i * 2] = 0; uv[i * 2 + 1] = 1; if (i < n - 1) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('k', new THREE.BufferAttribute(this.k, 1)); g.setAttribute('s', new THREE.BufferAttribute(uv, 1)); g.setIndex(idx);
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color) } },
      vertexShader: 'attribute float k, s; varying float K, S; void main(){ K = k; S = s; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform vec3 c; varying float K, S; void main(){ float e = smoothstep(0., .5, S), t = smoothstep(.86, 1., S); gl_FragColor = vec4(mix(c, vec3(1.), t * .6), K * K * (e * .5 + t * .5)); }' }));
    this.m.frustumCulled = false; scene.add(this.m); this.h = new Float32Array(n); this.set = false;
  }
  color(c) { this.m.material.uniforms.c.value.set(c); }
  reset() { this.set = false; this.k.fill(0); this.geo.attributes.k.needsUpdate = true; }
  push(a, b, strength) {                       // a: a point on the blade near the hilt, b: the tip; strength 0..1
    const p = this.pos, n = this.n; if (!this.set) { for (let i = 0; i < n; i++) { p[i * 6] = a.x; p[i * 6 + 1] = a.y; p[i * 6 + 2] = a.z; p[i * 6 + 3] = b.x; p[i * 6 + 4] = b.y; p[i * 6 + 5] = b.z; } this.h.fill(0); this.set = true; }
    p.copyWithin(6, 0, (n - 1) * 6); this.h.copyWithin(1, 0, n - 1); p[0] = a.x; p[1] = a.y; p[2] = a.z; p[3] = b.x; p[4] = b.y; p[5] = b.z; this.h[0] = strength;
    for (let i = 0; i < n; i++) this.k[i * 2] = this.k[i * 2 + 1] = this.h[i] * (1 - i / (n - 1));
    this.geo.attributes.position.needsUpdate = this.geo.attributes.k.needsUpdate = true; this.m.visible = strength > .01 || this.h[n >> 1] > .01 || this.h[n - 2] > .01;
  }
}

// closest distance between segments p1-q1 and p2-q2 (returns { d, a, b } with the closest points)
const _d1 = new THREE.Vector3(), _d2 = new THREE.Vector3(), _r = new THREE.Vector3();
export function segSeg(p1, q1, p2, q2) {
  _d1.subVectors(q1, p1); _d2.subVectors(q2, p2); _r.subVectors(p1, p2);
  const a = _d1.dot(_d1), e = _d2.dot(_d2), f = _d2.dot(_r);
  let s, t;
  const c = _d1.dot(_r), b = _d1.dot(_d2), den = a * e - b * b;
  s = den > 1e-9 ? Math.min(1, Math.max(0, (b * f - c * e) / den)) : 0;
  t = (b * s + f) / e;
  if (t < 0) { t = 0; s = Math.min(1, Math.max(0, -c / a)); }
  else if (t > 1) { t = 1; s = Math.min(1, Math.max(0, (b - c) / a)); }
  const A = p1.clone().addScaledVector(_d1, s), B = p2.clone().addScaledVector(_d2, t);
  return { d: A.distanceTo(B), a: A, b: B };
}

// a continuous saber hum whose pitch and volume follow swing speed
export class Hum {
  constructor(AC, out, base = 82) {
    this.AC = AC; this.g = AC.createGain(); this.g.gain.value = 0; this.g.connect(out);
    this.f = AC.createBiquadFilter(); this.f.type = 'lowpass'; this.f.frequency.value = 600; this.f.connect(this.g);
    this.o1 = AC.createOscillator(); this.o1.type = 'sawtooth'; this.o1.frequency.value = base;
    this.o2 = AC.createOscillator(); this.o2.type = 'sawtooth'; this.o2.frequency.value = base * 1.012;
    this.o1.connect(this.f); this.o2.connect(this.f); this.o1.start(); this.o2.start(); this.base = base;
  }
  set(speed) {
    const t = this.AC.currentTime, k = Math.min(1, speed / 900);
    this.g.gain.setTargetAtTime(.035 + k * .09, t, .03);
    this.o1.frequency.setTargetAtTime(this.base * (1 + k * .45), t, .03);
    this.o2.frequency.setTargetAtTime(this.base * 1.012 * (1 + k * .45), t, .03);
    this.f.frequency.setTargetAtTime(500 + k * 1600, t, .03);
  }
  stop() { try { this.g.gain.setTargetAtTime(0, this.AC.currentTime, .05); setTimeout(() => { this.o1.stop(); this.o2.stop(); this.g.disconnect(); }, 300); } catch (_) {} }
}

// ---------- a cut: a bright line that opens and closes along the swing ----------
export class Cuts {
  constructor(scene, n = 4) {
    const g = new THREE.PlaneGeometry(1, 1); this.i = 0; this.a = Array.from({ length: n }, () => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { k: { value: 0 }, c: { value: new THREE.Color() } }, vertexShader: 'varying vec2 u; void main(){ u = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float k; uniform vec3 c; varying vec2 u; void main(){ float w = max(1. - u.x * u.x, 0.) * (1. - k), a = max(1. - abs(u.y) / max(w * .9, .001), 0.) * step(u.x * .5 + .5, k * 5.); gl_FragColor = vec4(mix(c, vec3(1.), a) * 1.6, a * (1. - k)); }' })); m.visible = false; m.renderOrder = 6; m.frustumCulled = false; scene.add(m); return m; });
  }
  spawn(p, angle, quat, color, w = 1.5, h = .18) { const m = this.a[this.i++ % this.a.length]; m.position.copy(p); m.quaternion.copy(quat).multiply(_cq.setFromAxisAngle(_cz, angle)); m.scale.set(w, h, 1); m.material.uniforms.c.value.set(color); m.material.uniforms.k.value = 0; m.visible = true; }
  update(dt) { for (const m of this.a) if (m.visible) { const u = m.material.uniforms.k; u.value += dt * 3.6; if (u.value >= 1) m.visible = false; } }
}
const _cq = new THREE.Quaternion(), _cz = new THREE.Vector3(0, 0, 1);
