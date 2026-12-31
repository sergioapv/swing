// Drone Rush: the building site at dusk, the three courses, and everything you can bump into.
import { THREE, renderer, view, quality, canvasTex, clamp, lerp } from '../core.js?v=42';
import { reflections, sky } from '../look.js?v=42';
import { loadModel, part, instances } from '../assets.js?v=42';
import { grain, rng, noiseTex, ss } from './wheels-kit.js?v=42';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI;
const [DRONE, GATE, CRANE, SITE] = await Promise.all(['drone', 'gate', 'crane', 'site'].map(n => loadModel('drone/' + n + '.glb')));

export const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(92, view.W / view.H, .08, 1500);
export const SUN = V(.78, .2, -.6).normalize();
scene.fog = new THREE.Fog(0x9a8478, 90, 720); scene.add(camera);
sky(scene, { top: 0x0a3a50, mid: 0x3f8f96, low: 0xff9a4a, sun: 0xffb060, sunDir: SUN.toArray(), clouds: .52, cloudCol: 0xe08a62, sunSize: 2.2 });
reflections(scene, { top: 0x2a7a8a, mid: 0xff9c58, ground: 0x3a2c26, lamp: 0xffc890, lampPower: 5, intensity: .62 });
scene.add(new THREE.HemisphereLight(0x6ac4cc, 0x6a4634, 1.25));
export const sun = new THREE.DirectionalLight(0xffa35c, 4.2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0005; sun.shadow.normalBias = .09; Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 10, far: 320 }); scene.add(sun, sun.target);

// ---------- things you can hit: boxes, axis aligned. near: passing close to it earns a bonus ----------
export const solids = [];
const solid = (x, y, z, w, h, d, near = 1) => { const b = { x, y, z, hx: w / 2, hy: h / 2, hz: d / 2, near, cool: 0 }; solids.push(b); return b; };
const R = rng(77), rr = (a, b) => a + (b - a) * R(), M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
const boxes = { conc: [], steel: [], teal: [], lamp: [], cool: [], ply: [] };
const put = (k, x, y, z, w, h, d, hit = 0) => { boxes[k].push(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion(), V(w, h, d))); if (hit) solid(x, y, z, w, h, d, hit > 1 ? 0 : 1); };

// ---------- the skyscraper: 12 floors of 7 m, a hole down the middle ----------
export const FH = 7, FLOORS = 12; const XS = [-24, -12, 0, 12, 24], ZS = [-18, -6, 6, 18];
for (let f = 0; f <= FLOORS; f++) {
  const y = f * FH, top = f === FLOORS; if (f > 0) {
    if (f < 11 || top) { for (const s of [-1, 1]) { put('conc', s * 18.4, y - .2, 0, 12.8, .4, 37.4, 2); put('conc', 0, y - .2, s * 12.3, 24, .4, 12.8, 2); } } else put('conc', -18.4, y - .2, 0, 12.8, .4, 37.4, 2);
    for (const z of ZS) put(f > 8 ? 'steel' : 'conc', 0, y - .62, z, 49, .46, .42); for (const x of XS) put(f > 8 ? 'steel' : 'conc', x, y - .62, 0, .42, .46, 37);
  }
  if (top) { for (const x of XS) for (const z of ZS) if (x && R() < .8) { const h = rr(1.4, 5); put('steel', x, y + h / 2, z, .42, h, .42, 1); } continue; }
  for (const x of XS) for (const z of ZS) { if (!x && Math.abs(z) < 7) continue; put(f > 7 ? 'steel' : 'conc', x, y + FH / 2, z, f > 7 ? .5 : .85, FH, f > 7 ? .5 : .85, 1); }
  for (const x of [-18, -6, 6, 18]) for (const z of [-12, 12]) if (R() < .72) put(R() < .6 ? 'lamp' : 'cool', x, y + FH - .98, z, 2.6, .07, .16);
  for (const s of [-1, 1]) { if (f) for (const h of [.55, 1.1]) { put('teal', 0, y + h, s * 18.5, 48.6, .05, .05); put('teal', s * 24.6, y + h, 0, .05, .05, 37); } }
}
// a concrete lift shaft on one side, some plywood and board walls
for (let f = 0; f < 13; f++) { if (f > 11) continue; put('conc', 18, f * FH + 3.5, -9, 5, 7, .3, 1); put('conc', 20.4, f * FH + 3.5, -11.4, .3, 7, 4.6, 1); }
for (let i = 0; i < 46; i++) { const f = 1 + (R() * 9 | 0), s = R() < .5 ? -1 : 1, x = -18 + 12 * (R() * 4 | 0), z = -12 + 12 * (R() * 3 | 0); if (R() < .5) put('ply', x, f * FH + 1.1, s * 18.2, 5.2, 2.2, .1); else put(f < 4 ? 'conc' : 'ply', s * 24.3, f * FH + 1.3, z, .12, 2.6, 5.4); }
// blocks and stacks on the floors
for (let i = 0; i < 60; i++) { const f = (R() * 12 | 0), x = (R() < .5 ? -1 : 1) * rr(13.6, 22), z = (R() < .5 ? -1 : 1) * rr(7.5, 16.5); if (f === 0 && Math.abs(x) < 12) continue; put(R() < .5 ? 'ply' : 'conc', x, f * FH + .5, z, rr(1, 2.4), 1, rr(1, 2)); }
const I = new THREE.Shape(); { const w = .5, t = .16; [[-w, -w], [w, -w], [w, -w + t], [t / 2, -w + t], [t / 2, w - t], [w, w - t], [w, w], [-w, w], [-w, w - t], [-t / 2, w - t], [-t / 2, -w + t], [-w, -w + t]].forEach((p, i) => i ? I.lineTo(...p) : I.moveTo(...p)); }
const mats = { conc: grain(new THREE.MeshStandardMaterial({ color: 0xb4aaa0, roughness: .92 }), { s1: .19, s2: .03, k: .5 }), steel: grain(new THREE.MeshStandardMaterial({ color: 0xd06028, roughness: .5, metalness: .25 }), { s1: .4, k: .3 }), teal: new THREE.MeshStandardMaterial({ color: 0x1aa79c, roughness: .5 }), ply: grain(new THREE.MeshStandardMaterial({ color: 0xc8965c, roughness: .85 }), { s1: .5, k: .35 }), lamp: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc27a).multiplyScalar(3) }), cool: new THREE.MeshBasicMaterial({ color: new THREE.Color(0x7af4ff).multiplyScalar(2.4) }) };
const unit = new THREE.BoxGeometry(1, 1, 1);
for (const k in boxes) { const L = boxes[k], m = new THREE.InstancedMesh(unit, mats[k], L.length); L.forEach((q, i) => m.setMatrixAt(i, q)); m.castShadow = k === 'conc' || k === 'steel' || k === 'ply'; m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); }

// ---------- safety nets, wrapped round some floors ----------
{ const t = canvasTex(64, 64, c => { c.clearRect(0, 0, 64, 64); c.strokeStyle = 'rgba(255,140,60,.9)'; c.lineWidth = 5; for (let i = -64; i < 128; i += 16) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 64, 64); c.moveTo(i + 64, 0); c.lineTo(i, 64); c.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: .35, side: THREE.DoubleSide, roughness: .9 }), L = [];
  const add = (x, y, z, w, ry) => { const g = new THREE.PlaneGeometry(w, 1.5, 12, 1), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { p.setZ(i, Math.sin(p.getX(i) * 1.9 + y) * .12); u.setXY(i, u.getX(i) * w / 1.5, u.getY(i)); } g.rotateY(ry); g.translate(x, y, z); L.push(g); };
  for (let f = 1; f < 12; f++) { for (const x of [-18, -6, 6, 18]) for (const s of [-1, 1]) if (R() < .45) add(x, f * FH + .75, s * 18.75, 11.6, 0); for (const z of [-12, 0, 12]) for (const s of [-1, 1]) if (R() < .4) add(s * 24.85, f * FH + .75, z, 11.6, PI / 2); }
  const { mergeGeometries } = await import('three/addons/utils/BufferGeometryUtils.js'); const n = new THREE.Mesh(mergeGeometries(L), m); n.receiveShadow = true; scene.add(n); }

// ---------- ground ----------
{ const S = 1024, W = 260, k = S / W, t = canvasTex(S, S, c => {
    c.fillStyle = '#7b6450'; c.fillRect(0, 0, S, S); for (let i = 0; i < 900; i++) { const x = rr(0, S), y = rr(0, S), r = rr(10, 90), g = c.createRadialGradient(x, y, 0, x, y, r), q = R() < .5 ? '58,42,34' : '176,146,112'; g.addColorStop(0, `rgba(${q},.16)`); g.addColorStop(1, `rgba(${q},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
    c.lineCap = 'round'; for (let i = 0; i < 26; i++) { const a = rr(0, 6.3), q = rr(34, 100), x = S / 2 + Math.cos(a) * q * k, y = S / 2 + Math.sin(a) * q * k, b = a + PI / 2 + rr(-.6, .6), L = rr(70, 240); for (const s of [-1, 1]) { c.setLineDash([3, 3]); c.strokeStyle = 'rgba(40,28,22,.5)'; c.lineWidth = 3.2; c.beginPath(); c.moveTo(x + s * 4.5 * Math.cos(a), y + s * 4.5 * Math.sin(a)); c.quadraticCurveTo(x + Math.cos(b) * L * .5 + rr(-20, 20), y + Math.sin(b) * L * .5, x + Math.cos(b) * L + s * 4.5 * Math.cos(a), y + Math.sin(b) * L + s * 4.5 * Math.sin(a)); c.stroke(); } } c.setLineDash([]);
    c.fillStyle = '#8f8a84'; c.fillRect(S / 2 - 30 * k, S / 2 - 24 * k, 60 * k, 48 * k); c.strokeStyle = 'rgba(40,40,44,.35)'; for (let i = -30; i <= 30; i += 6) { c.beginPath(); c.moveTo(S / 2 + i * k, S / 2 - 24 * k); c.lineTo(S / 2 + i * k, S / 2 + 24 * k); c.stroke(); } for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(50,36,28,.12)'; c.beginPath(); c.ellipse(S / 2 + rr(-28, 28) * k, S / 2 + rr(-22, 22) * k, rr(4, 24), rr(3, 12), rr(0, 3), 0, 7); c.fill(); }
  }); t.anisotropy = 8;
  const g = new THREE.Mesh(new THREE.PlaneGeometry(W, W).rotateX(-PI / 2), grain(new THREE.MeshStandardMaterial({ map: t, roughness: .95 }), { s1: .12, s2: .02, k: .55 })); g.receiveShadow = true; scene.add(g); solid(0, -5, 0, 900, 10, 900, 0);
  const far = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400).rotateX(-PI / 2), grain(new THREE.MeshStandardMaterial({ color: 0x3e4448, roughness: .9 }), { s1: .05, s2: .006, k: .5 })); far.position.y = -.25; scene.add(far); }

// ---------- the city around it, windows coming on ----------
{ const L = [], g = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0); for (let i = 0; i < 250; i++) { const a = R() * 6.283, d = 160 + Math.pow(R(), .8) * 420, h = 14 + Math.pow(R(), 2.2) * (d > 230 ? 150 : 60), w = rr(16, 34); const x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.abs(x) < 145 && Math.abs(z) < 145) continue; L.push([x, z, w, h, rr(16, 34)]); }
  const m = new THREE.MeshStandardMaterial({ color: 0x4f5f68, roughness: .55, metalness: .1 }); m.onBeforeCompile = s => { s.vertexShader = 'varying vec3 wP, wN;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n wP = (instanceMatrix * vec4(position, 1.)).xyz; wN = normal;'); s.fragmentShader = 'varying vec3 wP, wN; float hh(vec3 p){ p = fract(p * vec3(.1031, .1137, .1379)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (abs(wN.y) < .5) { float u = abs(wN.x) > .5 ? wP.z : wP.x; vec2 q = vec2(u / 2.3, wP.y / 3.1), f = fract(q), c = floor(q); float w = step(.18, f.x) * step(f.x, .82) * step(.25, f.y) * step(f.y, .8), k = hh(vec3(c, floor(wP.x * .02) + wN.x * 3. + wN.z * 7.)); float dd = smoothstep(420., 160., vFogDepth);
        diffuseColor.rgb *= 1. - .45 * w * dd; totalEmissiveRadiance += (w * step(.86, k) * mix(vec3(1.25, .58, .2), vec3(.25, .9, 1.), step(.97, k)) * (.5 + k)) * mix(.45, 1., dd); }`).replace('#include <common>', '#include <common>\n').replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= .75 + .5 * hh(vec3(floor(wP.x * .03), 3., floor(wP.z * .03)));'); };
  const I2 = new THREE.InstancedMesh(g, m, L.length); L.forEach((q, i) => I2.setMatrixAt(i, M.compose(V(q[0], -.3, q[1]), Q.identity(), V(q[2], q[3], q[4])))); I2.computeBoundingSphere(); scene.add(I2); }

// ---------- fence round the plot ----------
{ const t = canvasTex(256, 64, c => { c.fillStyle = '#158a82'; c.fillRect(0, 0, 256, 64); c.fillStyle = '#f08a24'; c.fillRect(0, 50, 256, 14); c.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i < 256; i += 32) c.fillRect(i, 0, 2, 64); c.fillStyle = '#eafffb'; c.font = '800 26px "Baloo 2", system-ui'; c.textBaseline = 'middle'; c.fillText('HIGHLINE WORKS', 18, 27); }); t.wrapS = THREE.RepeatWrapping; t.repeat.set(22, 1); const m = new THREE.MeshStandardMaterial({ map: t, roughness: .7 }); for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(240, 3, .2), m), a = i * PI / 2; f.position.set(Math.sin(a) * 120, 1.5, Math.cos(a) * 120); f.rotation.y = a; f.receiveShadow = true; scene.add(f); if (i % 2) solid(f.position.x, 1.5, 0, .3, 3, 240, 0); else solid(0, 1.5, f.position.z, 240, 3, .3, 0); } }

// ---------- models standing about ----------
const many = {}, stand = (n, x, z, ry = 0, y = 0, s = 1) => (many[n] = many[n] || []).push({ p: [x, y, z], ry, s });
const cont = (x, z, q, y = 0) => { stand('container', x, z, q ? PI / 2 : 0, y * 2.62); solid(x, y * 2.62 + 1.3, z, q ? 6.1 : 2.5, 2.6, q ? 2.5 : 6.1); };
for (const z of [-26, -19.5, -13]) for (let h = 0; h < 2; h++) { if (z === -13 && h) continue; cont(80, z, 0, h); } for (const z of [12, 18.5]) for (let h = 0; h < 3; h++) if (h < 2 || z > 13) cont(77, z, 0, h); cont(50, 6, 0); cont(50, -2, 1); cont(50, 6, 0, 1); cont(22, 84, 1); cont(28.5, 84, 1); cont(24, 84, 1, 1); cont(-70, 20, 0); cont(-70, 13.4, 0); cont(-70, 17, 0, 1); cont(-66, -60, 1);
for (const [x, z, r] of [[-60, 66, PI / 2], [-49, 66, PI / 2], [96, 40, PI]]) { stand('cabin', x, z, r); solid(x, 1.6, z, r === PI ? 2.8 : 6.6, 3.2, r === PI ? 6.6 : 2.8); } stand('cabin', -60, 66, PI / 2, 3.1); solid(-60, 4.7, 66, 6.6, 3.2, 2.8);
stand('digger', 34, -66, -2.2); solid(34, 1.7, -66, 4.4, 3.4, 4.4); stand('digger', -62, -20, .8); solid(-62, 1.7, -20, 4.4, 3.4, 4.4); stand('digger', 88, 66, 2.6); solid(88, 1.7, 66, 4.4, 3.4, 4.4);
stand('mixer', -14, 60, 2.6); solid(-14, 2, 60, 4.6, 4, 7); stand('mixer', 60, -72, 1.2); solid(60, 2, -72, 8, 4, 4.4); stand('mixer', -34, -70, -.7);
for (const [x, z, r] of [[-4, 40, 0], [18, 34, .4], [36, -34, -1], [84, -44, -2], [84, 36, 2.4], [52, 78, 2.8], [-30, 62, .6], [-40, -22, 1.4], [0, -74, PI]]) { stand('flood', x, z, r); solid(x, 4, z, .5, 8, .5); }
for (const [x, z, r] of [[-34, 8, 0], [-38, 8, .1], [64, -26, 0], [44, 52, PI / 2]]) { stand('pipes', x, z, r); solid(x, 1.7, z, r > 1 ? 7 : 4, 3.4, r > 1 ? 4 : 7); }
for (const [x, z] of [[30, 26], [33, 27.5], [30.5, 29], [-32, 24], [70, 44], [71.5, 46.5], [12, -60], [-20, -34]]) { stand('spool', x, z, R() * 6, 0, 1.3); solid(x, 1.2, z, 2, 2.4, 2); }
for (let y = 0; y < 13; y++) for (let i = 0; i < 6; i++) { stand('scaff', 25.7, 9 + i * 1.0 * 2.5 - 4.9 + 3.2, PI / 2, y * 2.5); } for (let y = 0; y < 9; y++) for (let i = 0; i < 5; i++) stand('scaff', -22 + i * 2.5, -19.6, 0, y * 2.5);
solid(25.7, 16, 13.5, 1.3, 32.5, 15); solid(-17, 11, -19.6, 12.6, 22.5, 1.3);
for (let i = 0; i < 7; i++) stand('beam', -40 + (i % 4) * .7, -8, .02 * i, .35 + (i / 4 | 0) * .62); solid(-39, .7, -8, 3, 1.6, 8);
for (const n in many) { const g = instances(part(SITE, n), many[n]); if (n === 'scaff' || n === 'flood') for (const o of g.children) o.castShadow = false; scene.add(g); }

// ---------- tower cranes ----------
export const tops = []; const crane = (x, z, n, a) => { const mast = []; for (let i = 0; i < n; i++) mast.push({ p: [x, i * 6, z] }); scene.add(instances(part(CRANE, 'mast'), mast)); const t = part(CRANE, 'top').clone(); t.position.set(x, n * 6, z); t.rotation.y = a; scene.add(t); tops.push({ t, a, x, z, y: n * 6 }); solid(x, n * 3, z, 2, n * 6, 2); };
crane(-44, 44, 10, -2.4); crane(40, 34, 17, 2.1);
// red lamps on the cranes and on the tower
{ const p = []; for (const q of tops) p.push(q.x, q.y + 8.8, q.z); for (const x of [-24, 24]) for (const z of [-18, 18]) p.push(x, 89, z); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const t = canvasTex(64, 64, c => { const q = c.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(.2, 'rgba(255,90,60,.9)'); q.addColorStop(1, 'rgba(255,40,20,0)'); c.fillStyle = q; c.fillRect(0, 0, 64, 64); }); const m = new THREE.PointsMaterial({ map: t, size: 7, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); const P = new THREE.Points(g, m); P.onBeforeRender = () => { m.opacity = .35 + .65 * Math.pow(.5 + .5 * Math.sin(performance.now() / 420), 3); }; scene.add(P); }

// ---------- moving things ----------
const MV = 10, beamI = instances(part(SITE, 'beam'), Array.from({ length: MV }, () => ({ p: [0, -99, 0] }))), hookI = instances(part(SITE, 'hook'), Array.from({ length: MV }, () => ({ p: [0, -99, 0] }))), liftI = instances(part(SITE, 'container'), [{ p: [0, -99, 0] }, { p: [0, -99, 0] }]), rope = new THREE.InstancedMesh(new THREE.CylinderGeometry(.045, .045, 1, 5).translate(0, -.5, 0), new THREE.MeshBasicMaterial({ color: 0x1a1c20 }), MV * 3); rope.frustumCulled = false; scene.add(beamI, hookI, liftI, rope); for (const G of [beamI, hookI, liftI]) for (const o of G.children) { o.frustumCulled = false; o.getMatrixAt(0, M); o.userData.base = new THREE.Matrix4().makeTranslation(0, 99, 0).multiply(M); }
export const movers = [];
export function moveThings(t, dt) {
  let b = 0, l = 0, r = 0; const set = (G, i, m) => { for (const o of G.children) o.setMatrixAt(i, M2.multiplyMatrices(m, o.userData.base)); };
  for (const m of movers) {
    const px = m.box.x, py = m.box.y, pz = m.box.z;
    if (m.k === 'swing') { const a = m.amp * Math.sin(t * m.w + m.ph), x = m.x + Math.sin(a) * m.len * m.ax, z = m.z + Math.sin(a) * m.len * m.az, y = m.y - Math.cos(a) * m.len; m.box.x = x; m.box.y = y; m.box.z = z; E.set(m.az * -a, m.ry, m.ax * a, 'YXZ'); set(beamI, b, M.compose(V(x, y, z), Q.setFromEuler(E.set(0, m.ry, 0)), V(1, 1, 1))); set(hookI, b, M.compose(V(x, y + 2.2, z), Q, V(1.1, 1.1, 1.1))); b++;
      const up = V(m.x - x, m.y - y - 3.4, m.z - z), L = up.length(); rope.setMatrixAt(r++, M.compose(V(m.x, m.y, m.z), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), up.normalize()), V(1, L, 1))); for (const s of [-1, 1]) { const e = V(x + Math.sin(m.ry) * s * 2.6, y + .25, z + Math.cos(m.ry) * s * 2.6), h = V(x, y + 2.3, z), d = h.clone().sub(e), q = d.length(); rope.setMatrixAt(r++, M.compose(h, new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, q, 1))); } }
    else { const k = .5 - .5 * Math.cos(t * m.w + m.ph); m.box.y = lerp(m.y, m.y2, k); set(liftI, l++, M.compose(V(m.box.x, m.box.y - 1.3, m.box.z), Q.identity(), V(1, 1, 1))); for (const s of [-1, 1]) rope.setMatrixAt(r++, M.compose(V(m.box.x + s, 84, m.box.z), Q.identity(), V(1.6, 84 - m.box.y - 1.3, 1.6))); }
    m.vx = dt > 0 ? (m.box.x - px) / dt : 0; m.vy = dt > 0 ? (m.box.y - py) / dt : 0; m.vz = dt > 0 ? (m.box.z - pz) / dt : 0;
  }
  M.makeTranslation(0, -99, 0); for (; b < MV; b++) { set(beamI, b, M); set(hookI, b, M); } for (; l < 2; l++) set(liftI, l, M); for (; r < MV * 3; r++) rope.setMatrixAt(r, M);
  for (const G of [beamI, hookI, liftI]) for (const o of G.children) o.instanceMatrix.needsUpdate = true; rope.instanceMatrix.needsUpdate = true;
  tops.forEach((q, i) => { q.t.rotation.y = q.a + Math.sin(t * .11 + i * 2) * .07; });
}

// ---------- courses ----------
const swing = (x, y, z, len, ax, amp, w, ph, ry = 0) => ({ k: 'swing', x, y: y + len, z, len, ax: ax ? 1 : 0, az: ax ? 0 : 1, amp, w, ph, ry, half: Math.abs(Math.sin(ry)) > .5 ? [4, .45, .4] : [.4, .45, 4] });
export const COURSES = [
  { name: 'Ground Floor', sub: 'The yard, low and fast', laps: 3, c: '#2af0dc', medal: [44, 54, 72], g: [[6, 6, 46], [6, 3.7, 18], [6, 3.7, -18], [20, 7, -46], [54, 9, -50], [70, 8, -14], [64, 7.5, 28], [38, 10, 68], [15, 8, 72]], mv: [swing(37, 8, -51, 18, 0, .3, 1.1, 0, PI / 2), swing(69, 8, 8, 16, 1, .32, 1.25, 1), swing(52, 9, 52, 20, 1, .26, 1, 2)] },
  { name: 'Steel Core', sub: 'Through the tower and out again', laps: 2, c: '#ffb03a', medal: [43, 53, 74], g: [[6, 6, 46], [6, 3.7, 18], [6, 3.7, -18], [17, 11, -46], [46, 17, -36], [60, 21, -14], [46, 24.4, 0], [-24, 24.4, 0], [-52, 29, -16], [-34, 35, -42], [-18, 38.4, -18], [-18, 38.4, 18], [-19, 26, 46], [-6, 14, 72]], mv: [{ k: 'lift', x: 0, z: 0, y: 5, y2: 46, w: .75, ph: 0, half: [1.3, 1.35, 3.05] }, swing(32, 14, -43, 24, 0, .28, 1.1, .6, PI / 2), swing(-42, 26, -3, 22, 0, .24, 1, 1.4, PI / 2), swing(-20, 31, 33, 20, 1, .3, 1.2, 0)] },
  { name: 'Skyhook', sub: 'Over the roof, off the edge', laps: 2, c: '#ff5a7a', medal: [47, 58, 80], g: [[18, 92, 50], [6, 88, 10], [6, 88, -18], [15, 78, -46], [46, 62, -40], [58, 49, -8], [44, 45.4, 12], [-24, 45.4, 12], [-54, 52, 0], [-44, 62, -34], [-16, 70, -42], [-6, 73.4, -18], [-6, 73.4, 18], [-6, 80, 46], [6, 88, 66]], mv: [swing(6, 88, -4, 14, 1, .42, 1.3, 0), swing(32, 69, -46, 30, 0, .24, 1, 1, PI / 2), swing(-52, 57, -18, 24, 1, .3, 1.15, 0), swing(-6, 77, 32, 20, 1, .3, 1.25, 1)] }];
const gateFrames = new THREE.Group(); scene.add(gateFrames); export let gates = [], leds = null, path = null; const ledM = new THREE.MeshBasicMaterial({ color: 0xffffff }), ledG = (() => { let g; part(GATE, 'led').traverse(o => { if (o.isMesh && !g) { o.updateWorldMatrix(true, false); g = o.geometry.clone().applyMatrix4(o.matrixWorld); } }); g.deleteAttribute('color'); return g; })();
export class Path {              // a closed curve through the gates, one point about every metre
  constructor(g) { const c = new THREE.CatmullRomCurve3(g.map(p => V(...p)), true, 'centripetal'); c.arcLengthDivisions = 1200; this.L = c.getLength(); const n = this.n = Math.round(this.L); this.d = this.L / n; this.p = c.getSpacedPoints(n).slice(0, n); this.s = g.map(p => { let b = 0, bd = 1e9; this.p.forEach((q, i) => { const e = (q.x - p[0]) ** 2 + (q.y - p[1]) ** 2 + (q.z - p[2]) ** 2; if (e < bd) { bd = e; b = i; } }); return b; }); }
  at(i, out = V()) { const n = this.n; i = ((i % n) + n) % n; const a = Math.floor(i), b = (a + 1) % n; return out.lerpVectors(this.p[a], this.p[b], i - a); }
  dir(i, out = V()) { return this.at(i + 2, out).sub(this.at(i - 2, _d)).normalize(); }
}
const _d = V();
export function setCourse(ci) {
  const C = COURSES[ci]; path = new Path(C.g); gates = C.g.map((p, i) => { const f = path.dir(path.s[i]), a = Math.atan2(f.x, f.z); return { p: V(...p), a, n: V(Math.sin(a), 0, Math.cos(a)), r: V(-Math.cos(a), 0, Math.sin(a)), s: path.s[i], f: 0 }; });
  gateFrames.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); gateFrames.clear(); const place = gates.map(g => ({ p: g.p.toArray(), ry: g.a + PI })); const fr = instances(part(GATE, 'gate'), place); for (const o of fr.children) o.castShadow = /org/.test(o.material.name); leds = new THREE.InstancedMesh(ledG, ledM, gates.length); place.forEach((q, i) => { leds.setMatrixAt(i, M.compose(V(...q.p), Q.setFromEuler(E.set(0, q.ry, 0)), V(1, 1, 1))); leds.setColorAt(i, new THREE.Color(1, 1, 1)); }); leds.computeBoundingSphere(); gateFrames.add(fr, leds);
  // legs for the gates near the ground, wires for those in the air
  const legs = []; for (const g of gates) if (g.p.y < 13 && g.p.y > 3.8) for (const s of [-1, 1]) { const h = g.p.y - 2.2; legs.push(new THREE.Matrix4().compose(V(g.p.x + g.r.x * s * 2.9, h / 2, g.p.z + g.r.z * s * 2.9), new THREE.Quaternion(), V(.22, h, .22))); } if (legs.length) { const L = new THREE.InstancedMesh(unit, mats.steel, legs.length); legs.forEach((q, i) => L.setMatrixAt(i, q)); L.castShadow = true; L.computeBoundingSphere(); gateFrames.add(L); }
  movers.length = 0; for (const m of C.mv) { m.box = { x: m.x, y: m.y, z: m.z, hx: m.half[0], hy: m.half[1], hz: m.half[2], near: 1, cool: 0, m }; movers.push(m); } moveThings(0, 0);
}
// ---------- the drone ----------
export function makeDrone(ghost = 0) {
  const g = new THREE.Group(), b = part(DRONE, 'drone').clone(), pr = []; b.rotation.y = 0; const w = new THREE.Group(); w.rotation.y = PI; w.add(b); g.add(w); const blur = new THREE.Mesh(new THREE.CircleGeometry(.2, 24).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: ghost ? 0x7af4ff : 0x9adfe0, transparent: true, opacity: ghost ? .2 : .16, side: THREE.DoubleSide, depthWrite: false }));
  for (const x of [-1, 1]) for (const z of [-1, 1]) { const p = part(DRONE, 'prop').clone(); p.position.set(x * .31, .125, z * .3); w.add(p); pr.push(p); const d = blur.clone(); d.position.set(x * .31, .13, z * .3); w.add(d); }
  if (ghost) { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x4af0ff).multiplyScalar(1.1), transparent: true, opacity: .34, blending: THREE.AdditiveBlending, depthWrite: false }); w.traverse(o => { if (o.isMesh && o.material !== blur.material) { o.material = m; o.castShadow = o.receiveShadow = false; } }); }
  g.scale.setScalar(1.25); g.spin = dt => pr.forEach((p, i) => { p.rotation.y += dt * (i % 3 ? 47 : -47); }); return g;
}
export const cityReady = noiseTex;

// ---------- the camera on the drone: glow, grading, a slightly round lens, and static when something hits it ----------
let comp = null, rp, bloom, lens, sized = ''; export const cam = { bad: 0, fish: 1, t: 0 };
function build() {
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); comp = new EffectComposer(renderer, rt); rp = new RenderPass(scene, camera); comp.addPass(rp); bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .42, .55, .9); { const m = bloom.materialHighPassFilter; m.fragmentShader = m.fragmentShader.replace('texture2D( tDiffuse, vUv );', 'texture2D( tDiffuse, vUv ); if (!(texel.r + texel.g + texel.b < 1e4)) texel = vec4(0.);'); } comp.addPass(bloom); comp.addPass(new OutputPass());
  lens = new ShaderPass({ uniforms: { tDiffuse: { value: null }, bad: { value: 0 }, fish: { value: 1 }, T: { value: 0 }, asp: { value: 1.7 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float bad, fish, T, asp; varying vec2 vUv; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ vec2 d = vUv - .5; float r2 = dot(d * vec2(1., 1. / asp), d * vec2(1., 1. / asp)); vec2 k = d * (1. - .17 * fish + .52 * fish * r2 );
        float row = floor(vUv.y * 90.), tear = (h(vec2(row, floor(T * 24.))) - .5) * step(1. - bad * .8, h(vec2(floor(vUv.y * 14.), floor(T * 17.)))); k.x += tear * bad * .22; k.y += bad * bad * .05 * sin(T * 40.);
        vec2 u = k + .5; float ca = .0016 * fish * r2 * 4. + bad * .008; vec3 c = vec3(texture2D(tDiffuse, u + vec2(ca, 0.)).r, texture2D(tDiffuse, u).g, texture2D(tDiffuse, u - vec2(ca, 0.)).b);
        float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l), c, 1.16 - bad * .9); c = (c - .5) * 1.07 + .5; c = mix(c, c * vec3(.9, 1.03, 1.05), (1. - l) * .5); c *= 1. - .52 * smoothstep(.16, .5, r2 + .06);
        float n = h(vUv * vec2(917., 541.) + fract(T) * 91.); c += (n - .5) * (.025 * fish + bad * .75); c *= 1. - .05 * fish * step(.5, fract(vUv.y * 180.)); gl_FragColor = vec4(c, 1.); }` }); comp.addPass(lens);
}
export function render() {
  if (!quality.high) { renderer.render(scene, camera); return; } if (!comp) build(); const pr = Math.min(window.devicePixelRatio || 1, 1.5), k = view.W + 'x' + view.H + '@' + pr; if (k !== sized) { sized = k; comp.setPixelRatio(pr); comp.setSize(view.W, view.H); bloom.resolution.set(view.W / 2, view.H / 2); }
  const u = lens.uniforms; u.bad.value = cam.bad; u.fish.value = cam.fish; u.T.value = cam.t % 100; u.asp.value = view.W / view.H; comp.render();
}
export function dropPost() { if (comp) { comp.passes.forEach(p => p.dispose && p.dispose()); comp.dispose(); comp = null; sized = ''; } }
