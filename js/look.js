// Shared look: sky with clouds, reflections, glow + grading, crowds, grass, light beams, faces.
import { THREE, view, renderer, quality, rand } from './core.js?v=44';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const C = c => new THREE.Color(c);

// ---------- glow + colour grading (one composer shared by every game that uses it) ----------
let comp = null, rp, bloom, grade, sized = '';
function build() {
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  comp = new EffectComposer(renderer, rt);
  rp = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera()); comp.addPass(rp);
  bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .4, .5, .8); comp.addPass(bloom);
  { const m = bloom.materialHighPassFilter; m.fragmentShader = m.fragmentShader.replace('texture2D( tDiffuse, vUv );', 'texture2D( tDiffuse, vUv ); if (!(texel.r + texel.g + texel.b < 1e4)) texel = vec4(0.);'); }      // one broken pixel must never spread over the whole picture
  comp.addPass(new OutputPass());
  grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, vig: { value: .35 }, sat: { value: 1.1 }, con: { value: 1.05 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float vig, sat, con; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(.3, .59, .11));
        c = mix(vec3(l), c, sat); c = (c - .5) * con + .5; vec2 d = vUv - .5;
        c *= 1. - vig * smoothstep(.25, .95, length(d) * 1.35); gl_FragColor = vec4(c, 1.); }`
  });
  comp.addPass(grade);
}
export function glow(game, { strength = .35, radius = .5, threshold = .85, vignette = .35, sat = 1.1, contrast = 1.05 } = {}) {
  game.render = function () {
    if (!quality.high) { renderer.render(game.scene, game.camera); return; }
    if (!comp) build();
    const pr = Math.min(window.devicePixelRatio || 1, 1.5), k = view.W + 'x' + view.H + '@' + pr;
    if (k !== sized) { sized = k; comp.setPixelRatio(pr); comp.setSize(view.W, view.H); bloom.resolution.set(view.W / 2, view.H / 2); }
    rp.scene = game.scene; rp.camera = game.camera;
    bloom.strength = strength; bloom.radius = radius; bloom.threshold = threshold;
    grade.uniforms.vig.value = vignette; grade.uniforms.sat.value = sat; grade.uniforms.con.value = contrast;
    comp.render();
  };
}

// ---------- reflections: a tiny studio in the scene's own colours, baked once ----------
export function reflections(scene, { top, mid, ground, lamp = 0xffffff, lampPower = 6, intensity = .6 }) {
  if (quality.lite) return;
  const s = new THREE.Scene();
  const g = new THREE.SphereGeometry(10, 24, 16), p = g.attributes.position, col = new Float32Array(p.count * 3), c = C(0);
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 10; if (y > 0) c.copy(C(mid)).lerp(C(top), Math.min(1, y * 1.6)); else c.copy(C(mid)).lerp(C(ground), Math.min(1, -y * 6)); c.toArray(col, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  for (const [x, y, z, w] of [[-4, 6, 3, 3], [5, 5, -3, 2.4], [0, 7, -5, 2]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w), new THREE.MeshBasicMaterial({ color: C(lamp).multiplyScalar(lampPower), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  }
  const gen = new THREE.PMREMGenerator(renderer);
  scene.environment = gen.fromScene(s, .03).texture; scene.environmentIntensity = intensity; gen.dispose();
}

// ---------- sky ----------
// light mode: noise read from a small random picture instead of worked out with sin() per pixel
let _nz = null;
const noiseTex = () => { if (!_nz) { const d = new Uint8Array(128 * 128 * 4); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 256 | 0; _nz = new THREE.DataTexture(d, 128, 128); _nz.wrapS = _nz.wrapT = THREE.RepeatWrapping; _nz.magFilter = _nz.minFilter = THREE.LinearFilter; _nz.needsUpdate = true; } return _nz; };
export function sky(scene, { top, mid, low, sun = 0xfff2d0, sunDir = [-.4, .35, -.8], clouds = .5, cloudCol = 0xffffff, sunSize = 1, stars = 0 }) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { t: { value: 0 }, top: { value: C(top) }, mid: { value: C(mid) }, low: { value: C(low) }, sun: { value: C(sun) }, sd: { value: new THREE.Vector3(...sunDir).normalize() }, cl: { value: clouds }, cc: { value: C(cloudCol) }, ss: { value: sunSize } },
    vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 d; uniform float t, cl, ss; uniform vec3 top, mid, low, sun, sd, cc;
      ${quality.lite ? 'uniform sampler2D nz; float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return texture2D(nz, (i + f + .5) / 128.).r; }' : `float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }`}
      float fb(vec2 p){ float a = .5, s = 0.; for(int i=0;i<${quality.lite ? 2 : 4};i++){ s += a*n(p); p = p*2.03+17.; a *= .5; } return s; }
      void main(){ vec3 v = normalize(d); float y = max(v.y, 0.);
        vec3 c = mix(low, mid, smoothstep(0., .16, y)); c = mix(c, top, smoothstep(.12, .7, y));
        float s = max(dot(v, sd), 0.);
        c += sun * (pow(s, 900. / ss) * 5. + pow(s, 40.) * .22 + pow(s, 6.) * .12);
        if (cl > 0.) { vec2 p = v.xz / (v.y + .18) * 1.6 + vec2(t * .012, 0.);
          float k = smoothstep(1. - cl, 1.25 - cl, fb(p) + .06) * smoothstep(.02, .22, v.y);
          float sh = ${quality.lite ? '.4' : 'fb(p + sd.xz * .25)'}; c = mix(c, cc * (1.08 - sh * .45) + sun * pow(s, 8.) * .4, k * .85); }
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, quality.lite ? 16 : 32, quality.lite ? 10 : 20), m); mesh.frustumCulled = false; mesh.renderOrder = -10;
  if (quality.lite) { m.uniforms.nz = { value: noiseTex() }; mesh.renderOrder = 1000; }       // after the solid things, so only the sky that shows is painted
  mesh.onBeforeRender = () => { m.uniforms.t.value = performance.now() / 1000; };
  scene.background = null; scene.add(mesh); return mesh;
}

// ---------- grass that sways ----------
export function grass(parent, n, place, { h = .28, a = 0x3f7a2a, b = 0x9ad052 } = {}) {
  if (quality.lite) n = Math.ceil(n * .2);
  const g = new THREE.BufferGeometry(), v = [];
  for (let k = 0; k < 3; k++) { const r = k * 2.1, x = Math.cos(r) * .03, z = Math.sin(r) * .03, ox = Math.cos(r + 1.3) * .05, oz = Math.sin(r + 1.3) * .05; v.push(ox - x, 0, oz - z, ox + x, 0, oz + z, ox * 2.4, 1 - k * .2, oz * 2.4); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 9 }, () => [0, 1, 0]).flat(), 3));
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), time = { value: 0 };
  mat.onBeforeCompile = s => { s.uniforms.gt = time; s.vertexShader = 'uniform float gt;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    vec4 gw = instanceMatrix * vec4(0., 0., 0., 1.); float gs = position.y * position.y;
    transformed.x += (sin(gt * 1.7 + gw.x * .6 + gw.z * .4) * .16 + sin(gt * 4.1 + gw.x * 2.) * .05) * gs;`); };
  const m = new THREE.InstancedMesh(g, mat, n), o = new THREE.Object3D(), c = C(0);
  let k = 0;
  for (let i = 0; i < n * 4 && k < n; i++) { const p = place(); if (!p) continue; o.position.set(p[0], p[2] || 0, p[1]); o.rotation.y = rand(0, 6.3); const s = h * rand(.6, 1.4); o.scale.set(s * 2.2, s, s * 2.2); o.updateMatrix(); m.setMatrixAt(k, o.matrix); m.setColorAt(k, c.copy(C(a)).lerp(C(b), Math.random())); k++; }
  m.count = k; m.receiveShadow = true; m.frustumCulled = false;
  m.onBeforeRender = () => { time.value = performance.now() / 1000; m.count = quality.lite ? k : quality.high ? k : quality.min ? 0 : k * .4 | 0; };
  parent.add(m); return m;
}

// ---------- leafy trees (merged blobs, instanced) ----------
export function trees(parent, spots, { leaf = [0x2c6a30, 0x5a9a3a], trunk = 0x5a3b22 } = {}) {
  const N = spots.length, B = quality.lite ? 3 : 5, o = new THREE.Object3D(), c = C(0);
  const bark = new THREE.InstancedMesh(new THREE.CylinderGeometry(.16, .3, 3.2, 7), new THREE.MeshLambertMaterial({ color: trunk }), N);
  const geo = new THREE.IcosahedronGeometry(1.5, quality.lite ? 0 : 1), p = geo.attributes.position, seen = {};
  for (let i = 0; i < p.count; i++) { const key = [p.getX(i), p.getY(i), p.getZ(i)].map(q => q.toFixed(2)).join(); const s = seen[key] = seen[key] || rand(.85, 1.15); p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * .85, p.getZ(i) * s); }
  geo.computeVertexNormals();
  const crown = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ flatShading: true }), N * B);
  spots.forEach(([x, z, s], i) => {
    o.position.set(x, 1.5 * s, z); o.rotation.set(0, rand(0, 6), 0); o.scale.setScalar(s); o.updateMatrix(); bark.setMatrixAt(i, o.matrix);
    const base = C(leaf[0]).lerp(C(leaf[1]), Math.random());
    for (let k = 0; k < B; k++) { const a = k * 1.7, r = k ? 1.05 : 0; o.position.set(x + Math.cos(a) * r * s, (k ? 3.5 + (k % 2) * .8 : 4.7) * s, z + Math.sin(a) * r * s); o.rotation.y = rand(0, 6); o.scale.setScalar(s * (k ? .85 : 1)); o.updateMatrix(); crown.setMatrixAt(i * B + k, o.matrix); crown.setColorAt(i * B + k, c.copy(base).multiplyScalar(.8 + k * .08)); }
  });
  crown.castShadow = true; parent.add(bark, crown);
}

// ---------- a 3D crowd in raked rows; crowd.excite(0..1) makes them jump ----------
export function crowd(scene, { rows = 5, per = 34, z = -7, width = 18, y = .3, rise = .55, curve = .04, tint = .55 }) {
  if (quality.lite) per = Math.ceil(per * .6);
  const n = rows * per, o = new THREE.Object3D(), c = C(0);
  const body = new THREE.InstancedMesh(new THREE.CapsuleGeometry(.2, .4, 1, quality.lite ? 4 : 6), new THREE.MeshLambertMaterial(), n);
  const head = new THREE.InstancedMesh(new THREE.SphereGeometry(.13, quality.lite ? 5 : 7, quality.lite ? 4 : 5), new THREE.MeshLambertMaterial(), n);
  const P = [];
  for (let r = 0; r < rows; r++) for (let i = 0; i < per; i++) { const x = (i / (per - 1) - .5) * width + rand(-.12, .12); P.push([x, y + r * rise, z - r * .75 + x * x * curve, rand(0, 6), rand(3, 6)]); }
  P.forEach((q, i) => { body.setColorAt(i, c.setHSL(Math.random() < .5 ? rand(.55, .7) : Math.random(), rand(.1, .5), rand(.15, .42)).multiplyScalar(tint)); head.setColorAt(i, c.setHSL(.07, .4, rand(.3, .65)).multiplyScalar(tint)); });
  scene.add(body, head);
  let e = 0, fr = 0;
  const upd = t => { P.forEach((q, i) => { const j = Math.abs(Math.sin(t * q[4] + q[3])) * (.03 + e * .3); o.position.set(q[0], q[1] + j, q[2]); o.updateMatrix(); body.setMatrixAt(i, o.matrix); o.position.y += .5; o.updateMatrix(); head.setMatrixAt(i, o.matrix); }); body.instanceMatrix.needsUpdate = head.instanceMatrix.needsUpdate = true; };
  upd(0); body.frustumCulled = head.frustumCulled = false;
  return { excite(v) { e = Math.max(e, v); }, update(dt, t) { e = Math.max(0, e - dt * .6); if (quality.min ? e > .05 : (++fr & 1)) upd(t); } };
}

// ---------- visible light beams ----------
export function beam(scene, from, to, color, r = .9, opacity = .1) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), len = a.distanceTo(b);
  const g = new THREE.ConeGeometry(r, len, 28, 1, true); g.translate(0, -len / 2, 0);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: C(color) }, o: { value: opacity }, len: { value: len } },
    vertexShader: 'varying float y; varying vec3 n, e; void main(){ y = position.y; n = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.); e = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform vec3 c; uniform float o, len; varying float y; varying vec3 n, e; void main(){ float k = 1. + y / len; gl_FragColor = vec4(c, o * k * k * pow(abs(dot(n, e)), 1.6)); }' });
  const cone = new THREE.Mesh(g, m); cone.position.copy(a); cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), b.sub(a).normalize()); cone.userData.fancy = true; if (quality.lite) m.visible = false; scene.add(cone);
  return { cone, set(v) { m.uniforms.o.value = v; }, color(x) { m.uniforms.c.value.set(x); } };
}

// ---------- floating dust / pollen ----------
let _dot = null;
export function dot() { if (_dot) return _dot; const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(.4, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return _dot = new THREE.CanvasTexture(c); }
export function motes(scene, n, box, { color = 0xffffff, size = .02, opacity = .5 } = {}) {
  if (quality.lite) n = Math.ceil(n * .25);
  const g = new THREE.BufferGeometry(), a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = rand(box[0], box[1]); a[i * 3 + 1] = rand(box[2], box[3]); a[i * 3 + 2] = rand(box[4], box[5]); }
  g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ map: dot(), color, size, transparent: true, opacity, depthWrite: false }));
  p.onBeforeRender = () => { const t = performance.now() / 1000; p.position.set(Math.sin(t * .13) * .5, Math.sin(t * .21) * .25, Math.cos(t * .11) * .4); };
  p.frustumCulled = false; scene.add(p); return p;
}

// ---------- a friendly face on a head of radius r (looking along +z) ----------
export function face(head, r, { brow = 0x3a2412, eye = 0x2a4a6a } = {}) {
  const add = (geo, col, x, y, z, s, rough = .4) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: col, roughness: rough })); m.position.set(x * r, y * r, z * r); if (s) m.scale.set(...s); head.add(m); return m; };
  const ball = new THREE.SphereGeometry(r, 14, 10), brows = [];
  for (const s of [-1, 1]) {
    add(ball, 0xffffff, s * .36, .12, .84, [.19, .22, .12], .2); add(ball, eye, s * .35, .11, .94, [.1, .12, .06], .2); add(ball, 0x080808, s * .35, .11, .985, [.05, .06, .04], .1);
    const b = add(new THREE.CapsuleGeometry(r * .06, r * .28, 3, 6), brow, s * .36, .44, .88, null, .9); b.rotation.z = Math.PI / 2 - s * .15; brows.push(b);
  }
  add(ball, 0xd99a6c, 0, -.1, .97, [.13, .16, .14], .6);
  const mouth = add(new THREE.CapsuleGeometry(r * .05, r * .3, 3, 6), 0x7a2a2a, 0, -.46, .86, null, .6); mouth.rotation.z = Math.PI / 2;
  return { brows, mouth };
}

// ---------- expanding shock rings ----------
export class Rings {
  constructor(scene, n = 6) { this.a = Array.from({ length: n }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 48), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); m.visible = false; scene.add(m); return { m, t: 1, d: .3, r: 1 }; }); this.i = 0; }
  spawn(p, { color = 0xffffff, r = .5, d = .3, flat = false, quat = null } = {}) { const q = this.a[this.i++ % this.a.length]; q.m.position.copy(p); q.m.material.color.set(color); if (quat) q.m.quaternion.copy(quat); else q.m.rotation.set(flat ? -Math.PI / 2 : 0, 0, 0); q.t = 0; q.d = d; q.r = r; q.m.visible = true; }
  update(dt) { for (const q of this.a) if (q.m.visible) { q.t += dt / q.d; if (q.t >= 1) { q.m.visible = false; continue; } q.m.scale.setScalar(q.r * (1 - Math.pow(1 - q.t, 3)) + .001); q.m.material.opacity = (1 - q.t) * .9; } }
}

// ---------- tiling ripple normals for water ----------
let _wn = null;
export function rippleNormals() {
  if (_wn) return _wn;
  const n = 256, H = new Float32Array(n * n), W = Array.from({ length: 26 }, () => [Math.round(rand(-14, 14)), Math.round(rand(-14, 14)), rand(0, 6.3)]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let h = 0; for (const [a, b, p] of W) h += Math.sin((a * x + b * y) / n * 6.2832 + p) / (2 + Math.hypot(a, b)); H[y * n + x] = h; }
  const d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const dx = H[y * n + (x + 1) % n] - H[y * n + x], dy = H[((y + 1) % n) * n + x] - H[y * n + x], v = new THREE.Vector3(-dx * 5, -dy * 5, 1).normalize(), i = (y * n + x) * 4; d[i] = v.x * 127 + 128; d[i + 1] = v.y * 127 + 128; d[i + 2] = v.z * 127 + 128; d[i + 3] = 255; }
  _wn = new THREE.DataTexture(d, n, n); _wn.wrapS = _wn.wrapT = THREE.RepeatWrapping; _wn.magFilter = THREE.LinearFilter; _wn.minFilter = THREE.LinearMipmapLinearFilter; _wn.generateMipmaps = true; _wn.anisotropy = 8; _wn.needsUpdate = true;
  return _wn;
}

// merge every mesh under `root` (except inside `keep`) into one or two meshes with the colours baked in: far fewer draws
const matte = new THREE.MeshLambertMaterial({ vertexColors: true }), gloss = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .28, metalness: .45, side: THREE.DoubleSide });
export function bake(root, keep = []) {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), B = new Map(), gone = [];
  (function walk(o) { if (keep.includes(o)) return; if (o.isMesh) { const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(inv.clone().multiply(o.matrixWorld)); g.deleteAttribute('uv'); const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) o.material.color.toArray(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const m = o.material.isMeshStandardMaterial ? gloss : matte; B.has(m) || B.set(m, []); B.get(m).push(g); gone.push(o); } o.children.slice().forEach(walk); })(root);
  gone.forEach(o => o.parent.remove(o)); for (const [m, gs] of B) root.add(new THREE.Mesh(mergeGeometries(gs), m));
}
