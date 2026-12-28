// Nature kit shared by the outdoor games (archery, golf, fishing, whip): terrain with splat colours, grass and leafy trees that
// bend in one common wind, rocks, mountain rings, clear water with reflections and ripples, birds, steady aiming, and small generative music.
import { THREE, renderer, quality, clamp, lerp, AC, master, getNoise, view, D2R } from './core.js?v=39';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = c => new THREE.Color(c), TAU = Math.PI * 2;
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export function rng(s) { return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// ---------- noise ----------
const hsh = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function noise2(x, y) { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = hsh(i, j), b = hsh(i + 1, j), c = hsh(i, j + 1), d = hsh(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
export function fbm(x, y, o = 4) { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise2(x, y); x = x * 2.03 + 17.3; y = y * 2.03 + 9.1; a *= .5; } return s; }
export function ridge(x, y, o = 4) { let s = 0, a = .5; for (let i = 0; i < o; i++) { const n = 1 - Math.abs(noise2(x, y) * 2 - 1); s += a * n * n; x = x * 2.1 + 5.3; y = y * 2.1 + 1.7; a *= .5; } return s; }
// one tiling texture used for everything: RG = bump, B = soft noise, A = fine noise
let _d = null;
export function detail() {
  if (_d) return _d; const n = 256, f = new Float32Array(n * n), g = new Float32Array(n * n), per = (x, y, p, s) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const h = (a, b) => hsh((a % p) + s * 91, (b % p) + s * 57); const a = h(i, j), b = h(i + 1, j), c = h(i, j + 1), d = h(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0, a = .5, p = 8; for (let o = 0; o < 5; o++) { s += a * per(x / n * p, y / n * p, p, o + 1); a *= .5; p *= 2; } f[y * n + x] = s; g[y * n + x] = per(x / n * 64, y / n * 64, 64, 9) * .6 + per(x / n * 128, y / n * 128, 128, 8) * .4; }
  const d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, dx = f[y * n + (x + 1) % n] - f[i], dy = f[(y + 1) % n * n + x] - f[i]; d[i * 4] = clamp(128 - dx * 900, 0, 255); d[i * 4 + 1] = clamp(128 - dy * 900, 0, 255); d[i * 4 + 2] = clamp((f[i] - .22) / .52 * 255, 0, 255); d[i * 4 + 3] = g[i] * 255; }
  _d = new THREE.DataTexture(d, n, n); _d.wrapS = _d.wrapT = THREE.RepeatWrapping; _d.magFilter = THREE.LinearFilter; _d.minFilter = THREE.LinearMipmapLinearFilter; _d.generateMipmaps = true; _d.anisotropy = 8; _d.needsUpdate = true; return _d;
}
// ---------- one wind for everything ----------
export const air = { t: { value: 0 }, w: { value: new THREE.Vector2(1, 0) }, d: { value: null } };        // w = direction × strength (0 calm … 3 strong)
export function setWind(x, z) { air.w.value.set(x, z); } export function blow(t) { air.t.value = t; }
const GUST = `uniform float uT; uniform vec2 uW; uniform sampler2D uD;
  float gust(vec2 p){ float s = length(uW); vec2 d = uW / max(s, .01); vec2 q = p - d * uT * (1.6 + s * 2.2); return texture2D(uD, q * .022).b * .7 + texture2D(uD, q * .06 + .4).b * .3; }
`;
const windU = s => { air.d.value = detail(); s.uniforms.uT = air.t; s.uniforms.uW = air.w; s.uniforms.uD = air.d; };

// ---------- ground ----------
export function land({ grass = [0x4a7a2c, 0x86a844], dirt = 0x8a6a44, rock = 0x7a7268, rock2 = 0x5a5048, sand = 0xe2cc98, snow = 0xf4f8ff, rough = .95, slope = [.72, .86], bump = .5, wind = .5, head = '', extra = '', uniforms = {} } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: rough, metalness: 0 }), cols = { gA: grass[0], gB: grass[1], cD: dirt, cR: rock, cS: rock2, cN: sand, cW: snow }; m.envMapIntensity = .5;
  m.onBeforeCompile = s => { windU(s); for (const k in cols) s.uniforms[k] = { value: C(cols[k]) }; Object.assign(s.uniforms, uniforms);
    s.vertexShader = 'attribute vec3 aS; varying vec3 vWP, vWN, vS;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWP = (modelMatrix * vec4(position, 1.)).xyz; vWN = normalize(mat3(modelMatrix) * normal); vS = aS;');
    const L = quality.lite;
    s.fragmentShader = `varying vec3 vWP, vWN, vS; uniform vec3 gA, gB, cD, cR, cS, cN, cW;\n${GUST}\n${head}\nvec4 d1, d2, d3; float wet = 0., rockK = 0.;\n` + s.fragmentShader.replace('#include <color_fragment>', L ? `
      d2 = texture2D(uD, vWP.xz * .061); d1 = d2; d3 = d2; float n1 = d2.b; vec3 c = mix(gA, gB, smoothstep(.25, .75, d2.b)) * (.92 + .2 * n1); float ny = vWN.y;
      c = mix(c, cD, smoothstep(.35, .65, vS.x)); c = mix(c, cN, smoothstep(.4, .6, vS.y));
      rockK = 1. - smoothstep(${slope[0].toFixed(2)}, ${slope[1].toFixed(2)}, ny); vec4 r1 = d2, r2 = d2; vec3 rk = mix(cS, cR, step(.5, fract(vWP.y * .35 + n1 * .6))); c = mix(c, rk, rockK); float sn = smoothstep(.35, .65, vS.z - rockK * .35); c = mix(c, cW, sn);
      ${extra}
      diffuseColor.rgb *= c;` : `
      d1 = texture2D(uD, vWP.xz * .43); d2 = texture2D(uD, vWP.xz * .061); d3 = texture2D(uD, vWP.xz * .0113 + .3);
      float n1 = d1.b * .55 + d1.a * .45; vec3 c = mix(gA, gB, smoothstep(.25, .75, d2.b * .45 + d3.b * .55)); c *= .72 + .5 * n1; c *= 1. + ${wind.toFixed(2)} * (gust(vWP.xz) - .5);
      float ny = vWN.y + (d2.b - .5) * .14; vec4 r1 = texture2D(uD, vec2(vWP.x + vWP.z * .7, vWP.y * 1.7) * .09), r2 = texture2D(uD, vec2(vWP.x - vWP.z, vWP.y * 2.) * .37); vec3 rk = mix(cS, cR, smoothstep(.2, .75, r1.b * .6 + r2.b * .4)) * (.75 + .45 * r2.a);
      c = mix(c, cD * (.7 + .55 * n1), smoothstep(.35, .65, vS.x + (n1 - .5) * .5)); c = mix(c, cN * (.86 + .24 * n1), smoothstep(.4, .6, vS.y + (d2.b - .5) * .35));
      rockK = 1. - smoothstep(${slope[0].toFixed(2)}, ${slope[1].toFixed(2)}, ny); c = mix(c, rk, rockK); float sn = smoothstep(.35, .65, vS.z + (d2.b - .5) * .5 - rockK * .35); c = mix(c, cW * (.9 + .12 * n1), sn);
      ${extra}
      diffuseColor.rgb *= c;`).replace('#include <normal_fragment_begin>', L ? '#include <normal_fragment_begin>' : `#include <normal_fragment_begin>\n { vec2 b = (d1.xy + d2.xy - 1.) * ${bump.toFixed(2)} * (1. + rockK); normal = normalize(normal + mat3(viewMatrix) * vec3(b.x, 0., b.y)); }`); };
  return m;
}
// a height field as one mesh. h(x,z) → y, splat(x,z,y,ny) → [dirt, sand, snow] 0..1
export function terrain({ x0, x1, z0, z1, step = 1, h, splat = () => [0, 0, 0], mat, grade = null }) {
  const nx = Math.round((x1 - x0) / step), nz = Math.round((z1 - z0) / step), P = new Float32Array((nx + 1) * (nz + 1) * 3), N = P.slice(), S = P.slice(), I = new Uint32Array(nx * nz * 6), H = new Float32Array((nx + 1) * (nz + 1)), gz = k => grade ? grade(k / nz) * (z1 - z0) + z0 : z0 + k * (z1 - z0) / nz, sx = (x1 - x0) / nx;
  for (let j = 0, q = 0; j <= nz; j++) for (let i = 0; i <= nx; i++, q++) { const x = x0 + i * sx, z = gz(j); H[q] = h(x, z); P[q * 3] = x; P[q * 3 + 1] = H[q]; P[q * 3 + 2] = z; }
  for (let j = 0, q = 0; j <= nz; j++) for (let i = 0; i <= nx; i++, q++) { const l = i ? q - 1 : q, r = i < nx ? q + 1 : q, u = j ? q - nx - 1 : q, d = j < nz ? q + nx + 1 : q, ax = (H[r] - H[l]) / ((P[r * 3] - P[l * 3]) || 1), az = (H[d] - H[u]) / ((P[d * 3 + 2] - P[u * 3 + 2]) || 1), k = 1 / Math.hypot(ax, 1, az); N[q * 3] = -ax * k; N[q * 3 + 1] = k; N[q * 3 + 2] = -az * k; const s = splat(P[q * 3], P[q * 3 + 2], H[q], k); S[q * 3] = s[0]; S[q * 3 + 1] = s[1]; S[q * 3 + 2] = s[2]; }
  for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; I[k++] = a; I[k++] = b; I[k++] = a + 1; I[k++] = b; I[k++] = b + 1; I[k++] = a + 1; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('aS', new THREE.BufferAttribute(S, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;
}
// a ring of mountains around the place
export function mountains(parent, { r0 = 160, r1 = 320, h = 70, seed = 1, seg = 150, rows = 14, rock = 0x6a6a7a, rock2 = 0x4a4a5c, snow = .55, grass = 0x4a6a3a, from = 0, to = TAU, base = -4, freq = 5, x = 0, z = 0 } = {}) {
  const mat = land({ grass: [grass, grass], rock, rock2, slope: [.8, .93], bump: .8, wind: 0 }), P = [], I = [], S = [], f = (a, k) => { const X = Math.cos(a) * freq + seed * 7, Z = Math.sin(a) * freq + seed * 3, e = Math.sin(Math.min(1, k * 1.25) * Math.PI * .62); return e * (ridge(X + k * 1.2, Z + k * .8, 5) * 1.15 - .12) * h * (.55 + .75 * noise2(X * .7 + 9, Z * .7)); };
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) { const a = from + (to - from) * i / seg, k = j / rows, r = lerp(r0, r1, k), y = f(a, k); P.push(x + Math.sin(a) * r, base + y, z - Math.cos(a) * r); S.push(0, 0, snow < 1 ? ss(snow * h - h * .08, snow * h + h * .08, y + (noise2(a * 40, k * 9) - .5) * h * .16) : 0); }
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 3)); g.setIndex(I); g.computeVertexNormals(); mat.side = THREE.DoubleSide; const m = new THREE.Mesh(g, mat); parent.add(m); return m;
}

// ---------- grass ----------
const _o = new THREE.Object3D(), _c = new THREE.Color();
export function meadow(parent, n, place, { h = .4, a = 0x3f6a22, b = 0x9ab848, tip = 0xd8dc88, blades = 5, wide = 1, flowers = null, seed = 3 } = {}) {
  if (quality.lite) { n = Math.ceil(n * .25); blades = 3; wide *= 1.6; }
  const P = [], N = [], R = rng(seed); for (let k = 0; k < blades; k++) { const r = R() * TAU, d = R() * .16, x = Math.cos(r) * d, z = Math.sin(r) * d, q = R() * TAU, w = .018 * wide * (.7 + R() * .6), dx = Math.cos(q) * w, dz = Math.sin(q) * w, H = .65 + R() * .35, lx = Math.sin(q) * .16 * (R() + .3), lz = -Math.cos(q) * .16 * (R() + .3), p = [[x - dx, 0, z - dz], [x + dx, 0, z + dz], [x + dx * .75 + lx * .35, H * .55, z + dz * .75 + lz * .35], [x - dx * .75 + lx * .35, H * .55, z - dz * .75 + lz * .35], [x + lx, H, z + lz]]; for (const i of [0, 1, 2, 0, 2, 3, 3, 2, 4]) { P.push(...p[i]); N.push(0, 1, 0); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), tc = { value: C(tip) };
  mat.onBeforeCompile = s => { windU(s); s.uniforms.tipC = tc; s.vertexShader = GUST + '\nvarying float vY, vG;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec4 gw = instanceMatrix * vec4(0., 0., 0., 1.); float k = position.y * position.y, g = gust(gw.xz), st = length(uW); vY = position.y; vG = g; mat3 im = mat3(instanceMatrix); float sc = 1. / max(.0001, dot(im[0], im[0]));
      vec3 push = vec3(uW.x, 0., uW.y) * (.05 + .34 * smoothstep(.3, .8, g)) + vec3(sin(uT * 2.3 + gw.x * 1.7), 0., cos(uT * 1.9 + gw.z * 2.1)) * (.03 + .03 * st); push.y = -dot(push.xz, push.xz) * .5; transformed += (push * im) * sc * k * length(im[1]); }`);
    s.fragmentShader = 'varying float vY, vG; uniform vec3 tipC;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb * .42, mix(diffuseColor.rgb, tipC, .35 + .45 * smoothstep(.45, .8, vG)), vY * (.55 + .45 * vY));').replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };
  const m = new THREE.InstancedMesh(g, mat, n), A = C(a), B = C(b); let k = 0; const at = [];
  for (let i = 0; i < n * 5 && k < n; i++) { const p = place(R); if (!p) continue; _o.position.set(p[0], p[2] || 0, p[1]); _o.rotation.set(0, R() * TAU, 0); const s = h * (.65 + R() * .8) * (p[3] || 1); _o.scale.set(s * 1.5, s, s * 1.5); _o.updateMatrix(); m.setMatrixAt(k, _o.matrix); m.setColorAt(k, _c.copy(A).lerp(B, clamp(noise2(p[0] * .13, p[1] * .13) * 1.2 - .1 + (R() - .5) * .4, 0, 1))); at.push([p[0], _o.position.y, p[1], s]); k++; }
  m.count = k; m.receiveShadow = true; m.frustumCulled = false; m.onBeforeRender = () => { m.count = quality.high ? k : quality.min ? k * .15 | 0 : k * .45 | 0; }; parent.add(m);
  if (flowers) { const fg = new THREE.PlaneGeometry(1, 1); fg.rotateX(-1.1); const fm = new THREE.MeshLambertMaterial({ map: petals(), alphaTest: .5, side: THREE.DoubleSide }); fm.onBeforeCompile = s => { windU(s); s.vertexShader = GUST + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vec4 gw = instanceMatrix * vec4(0., 0., 0., 1.); transformed.xz += uW * .5 * gust(gw.xz) + sin(uT * 2. + gw.x * 3.) * .08;'); }; const F = new THREE.InstancedMesh(fg, fm, flowers.n); for (let i = 0; i < flowers.n; i++) { const q = at[R() * at.length | 0] || [0, 0, 0, .1]; _o.position.set(q[0] + (R() - .5) * .3, q[1] + q[3] * (.75 + R() * .4), q[2] + (R() - .5) * .3); _o.rotation.set((R() - .5) * .7, R() * TAU, 0); _o.scale.setScalar(.09 + R() * .09); _o.updateMatrix(); F.setMatrixAt(i, _o.matrix); F.setColorAt(i, _c.set(flowers.c[R() * flowers.c.length | 0])); } F.frustumCulled = false; parent.add(F); }
  return m;
}
let _pt = null; function petals() { if (_pt) return _pt; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.translate(32, 32); x.fillStyle = '#fff'; for (let i = 0; i < 6; i++) { x.rotate(TAU / 6); x.beginPath(); x.ellipse(0, -17, 9, 14, 0, 0, 7); x.fill(); } x.fillStyle = '#ffd23a'; x.beginPath(); x.arc(0, 0, 9, 0, 7); x.fill(); _pt = new THREE.CanvasTexture(c); _pt.colorSpace = THREE.SRGBColorSpace; return _pt; }

// ---------- trees: real leaf clusters on soft crowns ----------
const _lf = {};
function leafTex(kind) {
  if (_lf[kind]) return _lf[kind]; const c = document.createElement('canvas'), n = c.width = c.height = 256, x = c.getContext('2d'), R = rng(kind.length * 77 + 5); 
  const leaf = (px, py, a, l, w, v) => { x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath(); x.moveTo(0, -l); x.quadraticCurveTo(w, -l * .2, 0, l); x.quadraticCurveTo(-w, -l * .2, 0, -l); x.fill(); x.restore(); };
  if (kind === 'needle') { for (let i = 0; i < 5; i++) { const y0 = 30 + i * 46; for (let j = 0; j < 60; j++) { const u = j / 60, px = 128 + (u - .5) * (230 - i * 8), v = 150 + R() * 105 | 0; x.strokeStyle = `rgb(${v},${v},${v})`; x.lineWidth = 4; x.beginPath(); const py = y0 + Math.abs(u - .5) * 46; x.moveTo(px, py); x.lineTo(px + (u - .5) * 30 + (R() - .5) * 10, py + 26 + R() * 22); x.stroke(); } } }
  else if (kind === 'palm') { x.strokeStyle = '#ddd'; x.lineWidth = 5; x.beginPath(); x.moveTo(128, 256); x.lineTo(128, 6); x.stroke(); for (let i = 0; i < 38; i++) { const y = 250 - i * 6.4, l = 118 * Math.sin(Math.min(1, (i + 5) / 14) * 1.57) * (1 - Math.pow(i / 38, 3) * .75), v = 170 + R() * 80 | 0; for (const s of [-1, 1]) { x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath(); x.moveTo(128, y); x.lineTo(128 + s * l, y - 34 + R() * 8); x.lineTo(128, y - 8); x.fill(); } } }
  else { const big = kind === 'round' ? 1 : kind === 'maple' ? 1.25 : .62; for (let i = 0; i < 150 / big; i++) { const r = Math.sqrt(R()) * 108, a = R() * TAU, v = 130 + (i / (150 / big)) * 100 + R() * 25 | 0; leaf(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, R() * TAU, 19 * big, 15 * big, Math.min(255, v)); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return _lf[kind] = t;
}
function leafMat(kind, sway) {
  const m = new THREE.MeshLambertMaterial({ map: leafTex(kind), alphaTest: .42, side: THREE.DoubleSide, vertexColors: true });
  m.onBeforeCompile = s => { windU(s); s.vertexShader = GUST + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n { vec4 gw = instanceMatrix * vec4(0., 0., 0., 1.); float g = gust(gw.xz), hh = position.y * .16; mat3 im = mat3(instanceMatrix); float sc = 1. / dot(im[0], im[0]); vec3 pu = vec3(uW.x, 0., uW.y) * (.06 + .3 * g) * hh * ${sway.toFixed(2)} + vec3(sin(uT * 2.6 + position.x * 3. + gw.x), sin(uT * 3.1 + position.z * 2.7), cos(uT * 2.2 + position.y * 3.)) * .045 * (.5 + length(uW)); transformed += pu * im * sc; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };
  return m;
}
function tube(pts, r0, r1, seg = 7) { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), Math.max(3, pts.length * 2), 1, seg, false), p = g.attributes.position, rows = Math.max(3, pts.length * 2), cv = g.parameters.path; const q = V(); for (let i = 0; i < p.count; i++) { const k = Math.floor(i / (seg + 1)) / rows; cv.getPointAt(Math.min(1, k), q); const r = lerp(r0, r1, k); p.setXYZ(i, q.x + (p.getX(i) - q.x) * r, q.y + (p.getY(i) - q.y) * r, q.z + (p.getZ(i) - q.z) * r); } g.computeVertexNormals(); g.deleteAttribute('uv'); return g; }
// kinds: oak, maple, birch, pine, palm, blossom, cypress. Returns { wood, leaf } geometries, about 5–8 m tall
const _tg = {};
function treeGeo(kind, v = 0) {
  const key = kind + v; if (_tg[key]) return _tg[key]; const R = rng(v * 131 + kind.length * 17 + kind.charCodeAt(0)), P = [], N = [], U = [], K = [], W = [], card = (c, size, n, shade, quat) => { const q = quat || new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * TAU, R() * TAU, R() * TAU)), Q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => V(a * size, b * size, 0).applyQuaternion(q).add(c)); for (const i of [0, 1, 2, 0, 2, 3]) { P.push(Q[i].x, Q[i].y, Q[i].z); N.push(n.x, n.y, n.z); U.push([0, 1, 1, 0][i], [0, 0, 1, 1][i]); K.push(shade, shade, shade); } };
  if (kind === 'pine') { W.push(tube([V(0, 0, 0), V(0, 3.5, 0), V(.05, 7.4, 0)], .17, .03)); const L = 9; for (let i = 0; i < L; i++) { const k = i / (L - 1), y = lerp(1.3, 7.3, k), r = lerp(1.75, .32, Math.pow(k, .85)), n = Math.round(lerp(9, 4, k)); for (let j = 0; j < n; j++) { const a = (j + i * .43) / n * TAU + (R() - .5) * .3, d = V(Math.cos(a), 0, Math.sin(a)), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(-d.z, 0, d.x), V(-d.x * .78, .62, -d.z * .78).normalize(), V(d.x * .62, .78, d.z * .62).normalize())); card(d.clone().multiplyScalar(r * .55).setY(y - r * .12), r * .62, V(d.x * .7, .72, d.z * .7).normalize(), .62 + .38 * k + R() * .12, q); } } }
  else if (kind === 'palm') { const top = V(.9, 6.2, .2); W.push(tube([V(0, 0, 0), V(.15, 2, 0), V(.5, 4.4, .1), top], .2, .11)); for (let i = 0; i < 13; i++) { const a = i / 13 * TAU + R() * .3, d = V(Math.cos(a), 0, Math.sin(a)), up = .55 - (i % 3) * .5; const p0 = top.clone(), mid = top.clone().addScaledVector(d, 1.3).add(V(0, up * .9 + .2, 0)), end = top.clone().addScaledVector(d, 2.6).add(V(0, up * .6 - .9, 0)), s = V(-d.z, 0, d.x).multiplyScalar(.62); for (const [A, B, v0, v1] of [[p0, mid, 0, .5], [mid, end, .5, 1]]) { const q = [A.clone().sub(s), A.clone().add(s), B.clone().add(s), B.clone().sub(s)]; for (const i2 of [0, 1, 2, 0, 2, 3]) { P.push(q[i2].x, q[i2].y - (i2 === 0 || i2 === 1 || i2 === 2 || i2 === 3 ? 0 : 0), q[i2].z); N.push(d.x * .3, .95, d.z * .3); U.push([0, 1, 1, 0][i2], [v0, v0, v1, v1][i2]); const sh = .7 + v0 * .4; K.push(sh, sh, sh); } } } }
  else if (kind === 'cypress') { W.push(tube([V(0, 0, 0), V(0, 1.2, 0)], .14, .1)); for (let i = 0; i < 90; i++) { const k = R(), y = .7 + k * 6, r = .62 * Math.sin(Math.min(1, k * 2.4 + .25) * 1.57) * (1 - Math.pow(k, 2.2) * .85), a = R() * TAU, n = V(Math.cos(a), .35, Math.sin(a)).normalize(); card(V(Math.cos(a) * r, y, Math.sin(a) * r), .42, n, .65 + .4 * k); } }
  else {
    const thin = kind === 'birch', H = thin ? 3.1 : 2.3, lean = (R() - .5) * .5; W.push(tube([V(0, 0, 0), V(lean * .3, H * .5, 0), V(lean, H + .5, lean * .4)], thin ? .12 : .24, thin ? .06 : .13)); const B = []; const nb = thin ? 6 : 7; for (let i = 0; i < nb; i++) { const a = i / nb * TAU + R() * .6, up = i === 0 ? 1 : R(), r = i === 0 ? 0 : (thin ? .75 : 1.45) * (.7 + R() * .5), y = (thin ? 3.4 : 3.1) + up * (thin ? 2.3 : 1.5), c = V(lean + Math.cos(a) * r, y, Math.sin(a) * r); B.push([c, (thin ? .85 : 1.3) * (.75 + R() * .4)]); if (i) W.push(tube([V(lean * .8, H * (.75 + R() * .25), lean * .3), V(lean + Math.cos(a) * r * .5, y - .9, Math.sin(a) * r * .5), c], thin ? .035 : .09, .02, 5)); }
    const cen = V(lean, thin ? 4.4 : 3.9, 0); for (const [c, r] of B) { const m = Math.round(20 * r * r + 8); for (let i = 0; i < m; i++) { const u = R() * 2 - 1, a = R() * TAU, s = Math.sqrt(1 - u * u), d = V(Math.cos(a) * s, u, Math.sin(a) * s), p = c.clone().addScaledVector(d, r * (.72 + R() * .22)), n = d.clone().multiplyScalar(.55).add(p.clone().sub(cen).normalize().multiplyScalar(.55)).add(V(0, .3, 0)).normalize(); card(p, r * (thin ? .5 : .52) * (.8 + R() * .5), n, clamp(.5 + .32 * (p.y - cen.y + 1.6) / 2 + (R() - .5) * .16, .34, 1.1)); } }
  }
  const leaf = new THREE.BufferGeometry(); leaf.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); leaf.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); leaf.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); leaf.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); return _tg[key] = { wood: mergeGeometries(W), leaf };
}
const TEX = { oak: 'round', maple: 'maple', birch: 'small', blossom: 'small', pine: 'needle', palm: 'palm', cypress: 'small' }, BARK = { oak: 0x5a4230, maple: 0x4a3428, birch: 0xe4ded0, blossom: 0x5a3c34, pine: 0x5a3f2c, palm: 0x9a7a54, cypress: 0x5a4230 };
// spots: [x, z, scale, y]; cols: leaf colours to mix
export function forest(parent, kind, spots, cols, { shadow = true, sway = 1, variants = 2 } = {}) {
  const G = new THREE.Group(), bark = new THREE.MeshLambertMaterial({ color: BARK[kind] }), lm = leafMat(TEX[kind], kind === 'palm' ? .7 : sway), R = rng(spots.length * 7 + 1);
  for (let v = 0; v < variants; v++) { const S = spots.filter((_, i) => i % variants === v); if (!S.length) continue; const g = treeGeo(kind, v), w = new THREE.InstancedMesh(g.wood, bark, S.length), l = new THREE.InstancedMesh(g.leaf, lm, S.length); S.forEach(([x, z, s, y = 0], i) => { _o.position.set(x, y - .08, z); _o.rotation.set(0, R() * TAU, 0); _o.scale.set(s * (.9 + R() * .2), s * (.88 + R() * .3), s * (.9 + R() * .2)); _o.updateMatrix(); w.setMatrixAt(i, _o.matrix); l.setMatrixAt(i, _o.matrix); l.setColorAt(i, _c.set(cols[R() * cols.length | 0]).multiplyScalar(.9 + R() * .25)); }); w.castShadow = l.castShadow = shadow; l.receiveShadow = false; w.computeBoundingSphere(); l.computeBoundingSphere(); G.add(w, l); }
  parent.add(G); return G;
}
// ---------- rocks ----------
let _rk = null; function rockGeo(v) { _rk = _rk || []; if (_rk[v]) return _rk[v]; const g = new THREE.IcosahedronGeometry(1, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .72 + .42 * noise2(x * 1.6 + v * 9 + 20, y * 1.7 + z * 1.5 + 20) + .16 * noise2(x * 4 + 40 + v, z * 4 + y * 3 + 40), fl = y < -.35 ? .6 : 1; p.setXYZ(i, Math.max(-.86, Math.min(.9, x * k)) * 1.15, Math.max(-.5, Math.min(.72, y * k)) * fl, Math.max(-.84, Math.min(.88, z * k))); } g.computeVertexNormals(); g.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(p.count * 3), 3)); return _rk[v] = g; }
export function rocks(parent, spots, o = {}) {      // [x, y, z, scale, flat?]
  const mat = land({ slope: [.62, .9], rock: 0x8a8478, rock2: 0x5c564e, grass: [0x55703a, 0x7c8c4a], wind: 0, bump: 1.1, ...o }); mat.onBeforeCompile = (f => s => { f(s); s.vertexShader = s.vertexShader.replace('vWP = (modelMatrix * vec4(position, 1.)).xyz; vWN = normalize(mat3(modelMatrix) * normal);', 'vWP = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz; vWN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);'); })(mat.onBeforeCompile);
  const G = new THREE.Group(), R = rng(spots.length + 11); for (let v = 0; v < 2; v++) { const S = spots.filter((_, i) => i % 2 === v); if (!S.length) continue; const m = new THREE.InstancedMesh(rockGeo(v), mat, S.length); S.forEach(([x, y, z, s, f = 1], i) => { _o.position.set(x, y, z); _o.rotation.set((R() - .5) * .3, R() * TAU, (R() - .5) * .3); _o.scale.set(s, s * f, s * (.8 + R() * .4)); _o.updateMatrix(); m.setMatrixAt(i, _o.matrix); }); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); G.add(m); } parent.add(G); return G;
}

// ---------- water: see into the shallows, reflect the world, ripples where things touch it ----------
export class Lake {
  // depth(x,z) in metres · reflect: size of the mirror picture (0 = use the sky colours only)
  constructor(scene, { x0, x1, z0, z1, y = 0, step = 2, depth = () => 5, deep = 0x0a3a4c, shallow = 0x3fa8a0, skyTop = 0x6aa8d8, skyLow = 0xdfeaf0, sunDir = [-.4, .5, -.7], sun = 0xfff0c8, reflect = 0, clear = .32, chop = 1, foam = 1, flow = [0, 0] }) {
    this.scene = scene; this.y = y; this.size = reflect; this.hide = []; const nx = Math.ceil((x1 - x0) / step), nz = Math.ceil((z1 - z0) / step), g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2); const p = g.attributes.position, D = new Float32Array(p.count); for (let i = 0; i < p.count; i++) D[i] = depth(p.getX(i), p.getZ(i)); g.setAttribute('aD', new THREE.BufferAttribute(D, 1)); g.deleteAttribute('uv'); g.deleteAttribute('normal');
    this.rip = Array.from({ length: 14 }, () => new THREE.Vector4(0, 0, -99, 0)); this.ri = 0; this.mirror = reflect ? new THREE.WebGLRenderTarget(reflect, Math.round(reflect * 9 / 16), { type: THREE.HalfFloatType, samples: 0 }) : null; this.tm = new THREE.Matrix4(); this.cam = new THREE.PerspectiveCamera();
    const U = this.u = { uT: air.t, uW: air.w, uD: air.d, deep: { value: C(deep) }, shal: { value: C(shallow) }, sT: { value: C(skyTop) }, sL: { value: C(skyLow) }, sd: { value: V(...sunDir).normalize() }, sc: { value: C(sun) }, mir: { value: this.mirror && this.mirror.texture }, mK: { value: 0 }, tm: { value: this.tm }, clr: { value: clear }, chop: { value: chop }, foam: { value: foam }, rain: { value: 0 }, flow: { value: new THREE.Vector2(...flow) }, rip: { value: this.rip }, fogC: { value: C(0) }, fogN: { value: 50 }, fogF: { value: 500 }, glint: { value: 1 } }; air.d.value = detail();
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U, vertexShader: `attribute float aD; varying float vD; varying vec3 wp; varying vec4 mp; uniform mat4 tm; void main(){ vD = aD; vec4 w = modelMatrix * vec4(position, 1.); wp = w.xyz; mp = tm * w; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: quality.lite ? `varying float vD; varying vec3 wp; uniform float uT, clr, foam, fogN, fogF; uniform sampler2D uD; uniform vec3 deep, shal, sT, sL, sd, sc, fogC; uniform vec4 rip[14];
        void main(){ vec3 v = cameraPosition - wp; float dist = length(v); v /= dist; vec4 t = texture2D(uD, wp.xz * .06 + uT * .02); vec2 n = (t.xy - .5) * .5;
          for (int i = 0; i < 14; i++) { float a = uT - rip[i].z; if (a > 0. && a < 3.) { vec2 d = wp.xz - rip[i].xy; float r = length(d); n += d / max(r, .05) * max(0., 1. - abs(r - a * 1.5) * 2.) * (1. - a / 3.) * rip[i].w * .5; } }
          vec3 N = normalize(vec3(n.x, 1., n.y)); float f1 = 1. - max(dot(N, v), 0.), F = .05 + .9 * f1 * f1 * f1; vec3 R = reflect(-v, N);
          vec3 refl = mix(sL, sT, clamp(abs(R.y) * 1.8, 0., 1.)), body = mix(shal, deep, clamp(vD * clr * .9, 0., 1.)) * (.9 + n.x * .5);
          float al = clamp(max(clamp(vD * clr * 1.6, 0., 1.), F), 0., 1.); vec3 c = mix(body, refl, F) + sc * step(.985, dot(R, sd)) * .6;
          float fo = foam * smoothstep(.3, .02, vD + (t.b - .5) * .45) * smoothstep(-.35, 0., vD); c = mix(c, vec3(.92), fo); al = max(al, fo);
          float fg = smoothstep(fogN, fogF, dist); gl_FragColor = vec4(mix(c, fogC, fg), mix(al, 1., fg));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` : `varying float vD; varying vec3 wp; varying vec4 mp; uniform float uT, mK, clr, chop, foam, rain, fogN, fogF, glint; uniform vec2 uW, flow; uniform sampler2D uD, mir; uniform vec3 deep, shal, sT, sL, sd, sc, fogC; uniform vec4 rip[14];
        void main(){ vec3 v = normalize(cameraPosition - wp); float dist = length(cameraPosition - wp), far = 1. / (1. + dist * .012); vec2 p = wp.xz - flow * uT, w = uW * .25 + .12;
          vec2 n = (texture2D(uD, p * .021 + w * uT * .03).xy - .5) * 1.2 + (texture2D(uD, p * .057 - w.yx * uT * .06).xy - .5) * .9 + (texture2D(uD, p * .19 + w * uT * .12).xy - .5) * .55 * far + (texture2D(uD, p.yx * .63 + uT * .05).xy - .5) * .3 * far * far; n *= chop * (.22 + .1 * length(uW));
          for (int i = 0; i < 14; i++) { float a = uT - rip[i].z; if (a > 0. && a < 4.) { vec2 d = wp.xz - rip[i].xy; float r = length(d), e = exp(-abs(r - a * 1.5) * 3.2) * exp(-a * 1.1) * rip[i].w; n += d / max(r, .05) * sin((r - a * 1.5) * 13.) * e * .7; } }
          if (rain > 0.) { vec2 c = floor(wp.xz * 2.2), f = fract(wp.xz * 2.2) - .5; float h = fract(sin(dot(c, vec2(12.9, 78.2))) * 43758.5), a = fract(uT * 1.3 + h * 7.), r = length(f); n += f / max(r, .05) * sin((r - a * .5) * 40.) * exp(-abs(r - a * .5) * 14.) * (1. - a) * rain * .5 * far; }
          vec3 N = normalize(vec3(n.x, 1., n.y)); float nv = max(dot(N, v), 0.), F = .03 + .97 * pow(1. - nv, 5.); F = mix(F, .5 * F + .12, smoothstep(200., 20., dist) * 0.); vec3 R = reflect(-v, N); R.y = abs(R.y);
          vec3 refl = mix(sL, sT, smoothstep(0., .55, R.y)); if (mK > 0.) { vec2 uv = mp.xy / mp.w + n * vec2(.32, .5) * min(1., 6. / dist + .32); refl = mix(refl, texture2D(mir, clamp(uv, .002, .998)).rgb, mK); }
          float dp = max(vD, 0.) / max(.22, v.y); float ab = 1. - exp(-dp * clr); vec3 body = mix(shal, deep, smoothstep(0., 1., 1. - exp(-vD * clr * 1.1))); body *= .75 + .35 * max(sd.y, .15) + n.x * .4;
          float sp = pow(max(dot(R, sd), 0.), 420.) * 9. + pow(max(dot(R, sd), 0.), 60.) * .35; vec3 c = mix(body, refl, F) ; float al = clamp(max(ab, F), 0., 1.); c = mix(body * ab, refl, F) / max(al, .02); c += sc * sp * glint; al = clamp(al + sp * .5, 0., 1.);
          float edge = vD + (texture2D(uD, p * .11 + uT * .012).b - .5) * .45 + sin(uT * 1.1 + wp.x * .3) * .05; float fo = foam * smoothstep(.3, .02, edge) * smoothstep(-.35, 0., vD) * smoothstep(.35, .7, texture2D(uD, p * .33 - uT * .02).b + .12); c = mix(c, vec3(1.) * (.6 + .4 * sL), fo); al = max(al, fo * .9); al *= smoothstep(-.02, .06, vD);
          float fg = smoothstep(fogN, fogF, dist); gl_FragColor = vec4(mix(c, fogC, fg), mix(al, 1., fg));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.position.y = y; this.mesh.renderOrder = 2; this.mesh.frustumCulled = false; this.mesh.onBeforeRender = (r, s, c) => { const f = this.scene.fog; if (f) { U.fogC.value.copy(f.color); U.fogN.value = f.near; U.fogF.value = f.far; } }; scene.add(this.mesh);
  }
  ripple(x, z, a = 1) { const r = this.rip[this.ri++ % 14]; r.set(x, z, air.t.value, a); }
  // draw the mirrored world; call before the main picture (render())
  reflect(scene, camera) {
    const U = this.u; if (!this.mirror || !quality.high) { U.mK.value = 0; return; } U.mK.value = 1; const c = this.cam; camera.updateMatrixWorld(); c.copy(camera, false); const y = this.y, p = V().setFromMatrixPosition(camera.matrixWorld), f = V(0, 0, -1).applyQuaternion(camera.quaternion).add(p); c.position.set(p.x, 2 * y - p.y, p.z); c.up.set(0, 1, 0).applyQuaternion(camera.quaternion); c.up.y *= -1; c.lookAt(f.x, 2 * y - f.y, f.z); c.updateMatrixWorld(); c.projectionMatrix.copy(camera.projectionMatrix);
    this.tm.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(V(0, 1, 0), V(0, y - .03, 0)).applyMatrix4(c.matrixWorldInverse), cp = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), pm = c.projectionMatrix, e = pm.elements, q = new THREE.Vector4((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cp.multiplyScalar(2 / cp.dot(q)); e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w; c.projectionMatrixInverse.copy(pm).invert();
    const vis = this.hide.map(o => o.visible), sm = renderer.shadowMap.autoUpdate, rt = renderer.getRenderTarget(); this.hide.forEach(o => { o.visible = false; }); this.mesh.visible = false; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(this.mirror); renderer.render(scene, c); renderer.setRenderTarget(rt); renderer.shadowMap.autoUpdate = sm; this.mesh.visible = true; this.hide.forEach((o, i) => { o.visible = vis[i]; });
  }
}

// ---------- birds ----------
export function birds(parent, n, { at = [0, 22, -60], r = 24, col = 0x2a3040, size = .55 } = {}) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .5, .16, 0, 0, -.16, 0, 0, 0, 0, -.6, -.16, 0, 0, .16, 0, 0, .08, 0, .25, 1.5, 0, -.15, .08, 0, -.25, -.08, 0, -.25, -1.5, 0, -.15, -.08, 0, .25], 3)); const m = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }); m.onBeforeCompile = s => { s.uniforms.uT = air.t; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.y += abs(position.x) * sin(uT * 9. + instanceMatrix[3][0] * .35 + instanceMatrix[3][2]) * .55;'); };
  const I = new THREE.InstancedMesh(g, m, n), S = Array.from({ length: n }, (_, i) => [i * .13 + Math.random() * .1, Math.random() * 5, (Math.random() - .5) * 5]); I.frustumCulled = false; parent.add(I); return { mesh: I, update(t) { S.forEach(([o, a, b], i) => { const q = t * .16 + o; _o.position.set(at[0] + Math.cos(q) * (r + a), at[1] + b + Math.sin(q * 2.3) * 2, at[2] + Math.sin(q) * (r + a) * .6); _o.rotation.set(0, -q, .3); _o.scale.setScalar(size); _o.updateMatrix(); I.setMatrixAt(i, _o.matrix); }); I.instanceMatrix.needsUpdate = true; } };
}

// ---------- steady aiming: 1:1 with the hand, but tremor is ironed out ----------
export class Aim {
  constructor(n) { this.n = n; this.x = this.y = 0; this.init = false; }
  update(p, dt, calm = 1) {      // degrees right / up from where you recentred
    const ms = p.mode === 'mouse', x = ms ? p.ayaw : p.sayaw, y = ms ? p.apitch : p.sapitch - p.pitch0; if (!this.init) { this.x = x; this.y = y; this.init = true; } if (Math.abs(x - this.x) > 180) this.x += x > this.x ? 360 : -360; const v = Math.hypot(x - this.x, y - this.y), k = ms ? 1 : 1 - Math.exp(-dt * (5 / calm + v * 9)); this.x += (x - this.x) * k; this.y += (y - this.y) * k; return this;
  }
  dir(out) { const a = this.x * D2R, b = this.y * D2R; return out.set(Math.sin(a) * Math.cos(b), Math.sin(b), -Math.cos(a) * Math.cos(b)); }
}

// ---------- sound: wind, and quiet music that plays itself ----------
export class Ambience {
  constructor({ bpm = 84, chords = [[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 16], [7, 11, 14, 17]], root = 50, pad = .05, pluck = .06, bass = .07, drum = 0, wave = 'triangle', windVol = .05 } = {}) { Object.assign(this, { bpm, chords, root, pad, pluck, bass, drum, wave, windVol, on: false, step: 0, next: 0, level: 1 }); }
  start() { if (this.on || !AC) return; this.on = true; this.out = AC.createGain(); this.out.gain.value = .0001; this.out.gain.linearRampToValueAtTime(1, AC.currentTime + 1.5); this.out.connect(master); const d = AC.createDelay(1), f = AC.createGain(), lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200; d.delayTime.value = 60 / this.bpm * .75; f.gain.value = .33; this.wet = AC.createGain(); this.wet.gain.value = .5; this.wet.connect(d); d.connect(lp).connect(f).connect(d); lp.connect(this.out); this.next = AC.currentTime + .2; this.step = 0; const s = AC.createBufferSource(), b = AC.createBiquadFilter(); this.wg = AC.createGain(); s.buffer = getNoise(); s.loop = true; b.type = 'bandpass'; b.frequency.value = 480; b.Q.value = .6; this.bp = b; this.wg.gain.value = 0; s.connect(b).connect(this.wg).connect(this.out); s.start(); this.src = s; }
  note(m, t, d, v, type, wet) { const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.value = 440 * Math.pow(2, (m - 69) / 12); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.02, d * .1)); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g); g.connect(this.out); if (wet) g.connect(this.wet); o.start(t); o.stop(t + d + .05); }
  hold(m, t, d, v) { for (const c of [-6, 7]) { const o = AC.createOscillator(), g = AC.createGain(), l = AC.createBiquadFilter(); o.type = 'sawtooth'; o.detune.value = c; o.frequency.value = 440 * Math.pow(2, (m - 69) / 12); l.type = 'lowpass'; l.frequency.value = 700; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + d * .35); g.gain.linearRampToValueAtTime(.0001, t + d * 1.15); o.connect(l).connect(g).connect(this.out); o.start(t); o.stop(t + d * 1.2); } }
  update() {      // call every frame
    if (!AC) return; if (!this.on) { if (AC.state === 'running') this.start(); return; } const w = air.w.value.length(); this.wg.gain.setTargetAtTime(this.windVol * (.35 + w * .5) * (.7 + .5 * Math.sin(air.t.value * .6)), AC.currentTime, .4); this.bp.frequency.setTargetAtTime(320 + w * 160 + 120 * Math.sin(air.t.value * .37), AC.currentTime, .5); if (this.next < AC.currentTime - 1) this.next = AC.currentTime + .05; const s8 = 30 / this.bpm;
    while (this.next < AC.currentTime + .15) { const i = this.step++, bar = Math.floor(i / 16) % this.chords.length, c = this.chords[bar], k = i % 16, t = this.next, L = this.level; if (k === 0) { if (this.pad) c.slice(0, 3).forEach(n => this.hold(this.root + 12 + n, t, s8 * 16, this.pad * .35 * L)); if (this.bass) this.note(this.root - 12 + c[0], t, s8 * 7, this.bass * L, 'triangle'); } if (k === 10 && this.bass) this.note(this.root - 12 + c[0] + (i % 32 > 16 ? 7 : 0), t, s8 * 4, this.bass * .7 * L, 'triangle');
      if (this.pluck && hsh(i % 128, 5) < .55) this.note(this.root + 12 + c[(i * 5 + (i >> 3)) % c.length] + (hsh(i % 64, 9) > .7 ? 12 : 0), t, s8 * 3.5, this.pluck * (.5 + hsh(i, 3) * .5) * L, this.wave, true);
      if (this.drum) { if (k % 8 === 0) { const o = AC.createOscillator(), g = AC.createGain(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(42, t + .12); g.gain.setValueAtTime(this.drum * L, t); g.gain.exponentialRampToValueAtTime(.001, t + .22); o.connect(g).connect(this.out); o.start(t); o.stop(t + .25); } if (k % 2 === 0) { const s = AC.createBufferSource(), h = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = getNoise(); h.type = 'highpass'; h.frequency.value = k % 8 === 4 ? 1800 : 7000; g.gain.setValueAtTime(this.drum * (k % 8 === 4 ? .55 : .16) * L, t); g.gain.exponentialRampToValueAtTime(.001, t + (k % 8 === 4 ? .14 : .05)); s.connect(h).connect(g).connect(this.out); s.start(t, hsh(i, 1) * .7); s.stop(t + .2); } } this.next += s8; }
  }
  stop() { if (!this.on) return; this.on = false; const o = this.out, s = this.src; try { o.gain.cancelScheduledValues(AC.currentTime); o.gain.setTargetAtTime(0, AC.currentTime, .15); } catch (_) {} setTimeout(() => { try { s.stop(); o.disconnect(); } catch (_) {} }, 900); }
}
// free the memory of a place that's gone
export function dispose(root) { root.traverse(o => { if (o.geometry && !o.userData.keep) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); root.parent && root.parent.remove(root); }
export const panel = (ctx, rrect, x, y, w, h, r = 16, a = .62) => { ctx.fillStyle = `rgba(12,18,34,${a})`; rrect(x, y, w, h, r); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.stroke(); };
