// Bowling in a 1960s space station, for 1 to 4 people. Point to choose a line, hold A, swing your arm, let go of A.
//   speed = how fast the arm swings · direction = the line you chose, bent a little by a crooked swing · hook = how much the wrist twists at the end
// The ball rolls down the oil by its own small model (skid, then hook); from just before the pins everything is real rigid-body physics (Rapier).
import RAPIER from 'rapier';
import { THREE, view, ctx, inp, players, renderer, quality, sfx, buzz, go, games, text, rrect, results, pop, toScreen, pointer, Particles, canvasTex, store, clamp, lerp, rand, pick, fx, audio, tone, noise, getNoise, AC, master, PCOLORS, D2R } from '../core.js?v=26';
import { glow, reflections, motes, Rings } from '../look.js?v=26';
import { loadModel, part, merge } from '../assets.js?v=26';
const [, hall0, pin0, machine] = await Promise.all([RAPIER.init(), loadModel('bowling/hall.glb'), loadModel('bowling/pin.glb'), loadModel('bowling/machine.glb')]);

const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, ease = k => k * k * (3 - 2 * k), LW = 1.066, HL = LW / 2, BR = .1085, HEAD = -18.29, SP = .3048, PITCH = 1.96;
const PINS = [[0, 0]]; for (let r = 1; r < 4; r++) for (let i = 0; i <= r; i++) PINS.push([(i - r / 2) * SP, -r * SP * .866]);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x05061a); scene.fog = new THREE.Fog(0x1a1440, 16, 60); const camera = new THREE.PerspectiveCamera(42, view.W / view.H, .05, 400);
reflections(scene, { top: 0x4a3a7a, mid: 0xc87a6a, ground: 0x1a2048, lamp: 0xffd8a8, lampPower: 9, intensity: .42 });

// ---------- light ----------
const R1 = o => { o.layers.enable(1); return o; };                                    // layer 1 = things the polished lane reflects
const hemi = R1(new THREE.HemisphereLight(0xffcdb0, 0x26265a, .42)), key = R1(new THREE.DirectionalLight(0xffe2bc, 1.15)); key.position.set(2.2, 9, -5); key.target.position.set(0, 0, -9.4); key.castShadow = true; key.shadow.mapSize.set(512, 2048); Object.assign(key.shadow.camera, { left: -1.9, right: 1.9, top: 13, bottom: -13, near: 1, far: 14 }); key.shadow.bias = -.0006; key.shadow.normalBias = .02; key.shadow.radius = 5; scene.add(hemi, key, key.target);
const pinLight = R1(new THREE.SpotLight(0xfff2dc, 17, 9, .62, .7, 1.2)); pinLight.position.set(0, 2.9, -15.2); pinLight.target.position.set(0, .15, -18.7); scene.add(pinLight, pinLight.target);
const lampL = [[-2.9, 3.2, -4], [2.9, 3.2, -4], [0, 2.7, -14.5]].map(([x, y, z], i) => { const l = R1(new THREE.PointLight(i < 2 ? 0xffa868 : 0xff4a80, i < 2 ? 14 : 9, 13, 1.6)); l.position.set(x, y, z); scene.add(l); return l; });

// ---------- space, seen through the portholes ----------
const planet = new THREE.Group(); {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(180, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 d; float h(vec3 p){ p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); } float n(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
    void main(){ vec3 v = normalize(d); float a = n(v * 3.) * .6 + n(v * 7.) * .3 + n(v * 15.) * .1; vec3 c = mix(vec3(.012, .014, .06), vec3(.32, .07, .28), smoothstep(.45, .8, a)); c = mix(c, vec3(.04, .24, .34), smoothstep(.5, .85, n(v * 4. + 9.)) * .8); for (int k = 0; k < 2; k++) { vec3 g = v * (k == 0 ? 210. : 95.), i = floor(g), f = fract(g) - .5; float s = h(i + 3.7); c += step(.986, s) * vec3(1., .92, .85) * smoothstep(.34, .0, length(f)) * (k == 0 ? 1.3 : 2.6); } gl_FragColor = vec4(c, 1.); }` })); scene.add(sky);
  const tex = canvasTex(1024, 512, (c, w, h) => { const G = c.createLinearGradient(0, 0, 0, h); [['0', '#e8a05a'], ['.2', '#f6d09a'], ['.34', '#d8744a'], ['.5', '#f8dcae'], ['.62', '#c8584a'], ['.8', '#f0b878'], ['1', '#a8504a']].forEach(([a, b]) => G.addColorStop(+a, b)); c.fillStyle = G; c.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(${pick(['255,236,200', '150,50,50', '240,150,90'])},${rand(.04, .18)})`; const y = rand(0, h), k = rand(80, 500), x = rand(-100, w); c.beginPath(); c.ellipse(x, y, k, rand(2, 9), rand(-.02, .02), 0, 7); c.fill(); } c.fillStyle = 'rgba(255,240,220,.65)'; c.beginPath(); c.ellipse(620, 330, 60, 22, 0, 0, 7); c.fill(); });
  const b = new THREE.Mesh(new THREE.SphereGeometry(16, 48, 32), new THREE.MeshStandardMaterial({ map: tex, roughness: 1, fog: false, envMapIntensity: .2, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .42 })), ring = new THREE.Mesh(new THREE.RingGeometry(20, 31, 96, 1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, fog: false, map: canvasTex(256, 4, (c, w) => { for (let i = 0; i < w; i++) { c.fillStyle = `rgba(255,${200 + Math.random() * 40 | 0},${150 + Math.random() * 60 | 0},${(.25 + .5 * Math.random()) * Math.sin(i / w * Math.PI)})`; c.fillRect(i, 0, 1, 4); } }) }));
  { const p = ring.geometry.attributes.position, u = ring.geometry.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, (Math.hypot(p.getX(i), p.getY(i)) - 20) / 11, .5); } ring.rotation.set(1.25, .25, 0); planet.add(b, ring); planet.ball = b; planet.position.set(-62, 14, -70); scene.add(planet);
}

// ---------- the hall ----------
const maskTex = canvasTex(2048, 352, (c, w, h) => {
  const G = c.createLinearGradient(0, 0, 0, h); G.addColorStop(0, '#14163e'); G.addColorStop(.55, '#5a2560'); G.addColorStop(.86, '#f0644a'); G.addColorStop(1, '#ffb25a'); c.fillStyle = G; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(255,240,210,${rand(.2, .9)})`; const s = rand(1, 3.4); c.fillRect(rand(0, w), rand(0, h * .7), s, s); }
  const sun = (x, y, r) => { const g = c.createLinearGradient(0, y - r, 0, y + r); g.addColorStop(0, '#ffe08a'); g.addColorStop(1, '#ff6a5a'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.fillStyle = '#5a2560'; for (let i = 0; i < 5; i++) c.fillRect(x - r, y + r * (.05 + i * .2), r * 2, 4 + i * 2.6); }; sun(w / 2, h * .62, 118);
  c.strokeStyle = '#ffd9a0'; c.lineWidth = 7; c.beginPath(); c.ellipse(w / 2, h * .6, 260, 46, -.14, 0, 7); c.stroke();
  const pinS = (x, y, s, a) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); c.fillStyle = '#fff3dc'; c.beginPath(); c.moveTo(0, -60); c.bezierCurveTo(22, -60, 17, -34, 11, -20); c.bezierCurveTo(8, -4, 28, 12, 26, 36); c.bezierCurveTo(25, 54, 14, 62, 0, 62); c.bezierCurveTo(-14, 62, -25, 54, -26, 36); c.bezierCurveTo(-28, 12, -8, -4, -11, -20); c.bezierCurveTo(-17, -34, -22, -60, 0, -60); c.fill(); c.fillStyle = '#f0443a'; c.fillRect(-11, -24, 22, 7); c.fillRect(-10, -12, 20, 6); c.restore(); };
  for (const s of [-1, 1]) { pinS(w / 2 + s * 420, h * .52, 1.7, s * .35); pinS(w / 2 + s * 520, h * .56, 1.35, s * .7); c.fillStyle = s < 0 ? '#2fb8c0' : '#ff8a3a'; c.beginPath(); c.arc(w / 2 + s * 690, h * .42, 44, 0, 7); c.fill(); c.strokeStyle = '#ffe9c4'; c.lineWidth = 5; c.beginPath(); c.ellipse(w / 2 + s * 690, h * .42, 82, 16, s * .4, 0, 7); c.stroke(); c.strokeStyle = 'rgba(255,220,160,.9)'; for (let i = 0; i < 7; i++) { c.lineWidth = 9 - i; c.beginPath(); c.moveTo(w / 2 + s * 850, h * (.2 + i * .1)); c.lineTo(w / 2 + s * 1000, h * (.12 + i * .13)); c.stroke(); } }
});
const GLOW = {}, hall = merge(hall0); hall.traverse(o => {
  if (!o.isMesh) return; const m = o.material, n = m.name; if (n === 'mask') { m.map = maskTex; m.color.set(0xffffff); m.emissive.set(0xffffff); m.emissiveMap = maskTex; m.emissiveIntensity = .3; m.envMapIntensity = .2; maskTex.flipY = false; m.side = THREE.DoubleSide; maskTex.wrapT = THREE.RepeatWrapping; maskTex.needsUpdate = true; R1(o); }
  if (n.startsWith('g_')) { GLOW[n] = m; m.userData.e = m.emissiveIntensity; o.castShadow = false; R1(o); } if (n === 'navy') { m.side = THREE.DoubleSide; } o.castShadow = false; if (['brass', 'chrome', 'cream'].includes(n)) R1(o);
}); scene.add(hall);

// ---------- polished wood that mirrors the scene ----------
const mirrorRT = new THREE.WebGLRenderTarget(960, 540, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), mCam = new THREE.PerspectiveCamera(), texM = new THREE.Matrix4(), _a = V(0, 0, 0), _b = V(0, 0, 0), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _e = new THREE.Euler(); mCam.layers.set(1);
function drawMirror() {
  _a.setFromMatrixPosition(camera.matrixWorld); _b.set(0, 0, -1).transformDirection(camera.matrixWorld); mCam.up.set(0, 1, 0).transformDirection(camera.matrixWorld); mCam.up.y *= -1; mCam.position.set(_a.x, -_a.y, _a.z); _b.y *= -1; mCam.lookAt(_b.add(mCam.position)); mCam.projectionMatrix.copy(camera.projectionMatrix); mCam.updateMatrixWorld();
  texM.set(-.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(mCam.projectionMatrix).multiply(mCam.matrixWorldInverse); renderer.shadowMap.autoUpdate = false; const f = scene.fog; renderer.setRenderTarget(mirrorRT); renderer.clear(); renderer.render(scene, mCam); renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = !quality.min; scene.fog = f;
}
const shine = { value: 1 };
function woodMat(map, k) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: .34, envMapIntensity: .25 }); m.onBeforeCompile = s => {
    s.uniforms.tM = { value: mirrorRT.texture }; s.uniforms.tMat = { value: texM }; s.uniforms.shine = shine;
    s.vertexShader = 'uniform mat4 tMat; varying vec4 vM; varying vec3 vW;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vec4 wm = modelMatrix * vec4(transformed, 1.); vM = tMat * wm; vW = wm.xyz;');
    s.fragmentShader = 'uniform sampler2D tM; uniform float shine; varying vec4 vM; varying vec3 vW;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `
      vec2 u = vM.xy / vM.w; float board = fract(sin(floor(vW.x * 26.) * 91.7 + floor(vW.z * .5) * 7.3) * 4375.5); u.x += (board - .5) * .006; vec3 vv = normalize(cameraPosition - vW); float fr = .05 + .75 * pow(1. - clamp(vv.y, 0., 1.), 4.); float dry = smoothstep(-11., -16., vW.z);
      float l = 1.6 + dry * 1.4; vec3 rf = textureLod(tM, u, l).rgb * .4 + textureLod(tM, u + vec2(0., .006), l + .6).rgb * .3 + textureLod(tM, u - vec2(0., .006), l + .6).rgb * .3; outgoingLight += min(rf, vec3(6.)) * fr * shine * ${k.toFixed(2)};
      #include <opaque_fragment>`);
  }; return m;
}
{
  const boards = canvasTex(1024, 2048, (c, w, h) => { const n = 39; for (let i = 0; i < n; i++) { const dark = i % 13 === 6; let y = -rand(0, 900); while (y < h) { const L = rand(700, 1300); c.fillStyle = `hsl(${rand(29, 34)},${rand(50, 60)}%,${rand(58, 66) - (dark ? 9 : 0)}%)`; c.fillRect(i * w / n, y, w / n + 1, L); y += L; c.fillStyle = 'rgba(70,35,10,.5)'; c.fillRect(i * w / n, y - 1, w / n, 1.6); } } for (let i = 0; i < 9000; i++) { c.fillStyle = Math.random() < .6 ? `rgba(110,60,20,${rand(.03, .13)})` : 'rgba(255,236,200,.07)'; c.fillRect(rand(0, w), rand(0, h), rand(.6, 1.8), rand(30, 240)); } c.fillStyle = 'rgba(70,36,12,.55)'; for (let i = 1; i < n; i++) c.fillRect(i * w / n - .6, 0, 1.3, h); }, [1, 4]);
  const lane = new THREE.PlaneGeometry(LW, 19.5).rotateX(-Math.PI / 2), L = new THREE.InstancedMesh(lane, null, 5), wm = woodMat(boards, 1); L.material = wm; for (let i = 0; i < 5; i++) L.setMatrixAt(i, _m.makeTranslation((i - 2) * PITCH, 0, -9.75)); wm.onBeforeCompileOrig = 0; L.receiveShadow = true; L.frustumCulled = false; scene.add(L);
  { const f = wm.onBeforeCompile; wm.onBeforeCompile = s => { f(s); s.vertexShader = s.vertexShader.replace('modelMatrix * vec4(transformed, 1.); vM', 'modelMatrix * instanceMatrix * vec4(transformed, 1.); vM'); }; }
  const fl = canvasTex(1024, 1024, (c, w, h) => { const n = 14; for (let i = 0; i < n; i++) { let y = -rand(0, 500); while (y < h) { const l = rand(260, 620); c.fillStyle = `hsl(${rand(18, 25)},${rand(42, 52)}%,${rand(26, 33)}%)`; c.fillRect(i * w / n, y, w / n + 1, l); y += l; c.fillStyle = 'rgba(20,8,2,.7)'; c.fillRect(i * w / n, y - 2, w / n, 2.5); } } for (let i = 0; i < 5000; i++) { c.fillStyle = `rgba(${pick(['20,8,4', '220,150,90'])},${rand(.03, .1)})`; c.fillRect(rand(0, w), rand(0, h), rand(1, 2.4), rand(20, 160)); } c.fillStyle = 'rgba(20,8,2,.7)'; for (let i = 1; i < n; i++) c.fillRect(i * w / n - 1, 0, 2, h); }, [3.4, 2]);
  const ap = new THREE.Mesh(new THREE.PlaneGeometry(10.2, 6).rotateX(-Math.PI / 2), woodMat(fl, .8)); ap.position.set(0, .001, 3); ap.receiveShadow = true; scene.add(ap);
  // foul line, dots and arrows, inlaid
  const S = [], tri = (x, z, w, l) => S.push(x - w, z, x + w, z, x, z - l), quad = (x, z, w, d) => S.push(x - w, z - d, x - w, z + d, x + w, z + d, x - w, z - d, x + w, z + d, x + w, z - d), P = []; for (let i = -2; i <= 2; i++) { const x = i * PITCH; quad(x, -.02, HL, .012); for (let k = -3; k <= 3; k++) { tri(x + k * .133, -4.75 + Math.abs(k) * .25, .017, .15); if (k) tri(x + k * .133, -2.1, .009, .02); } } for (let k = -4; k <= 4; k++) quad(k * .2, 2.6, .012, .012);
  for (let i = 0; i < S.length; i += 2) P.push(S[i], .003, S[i + 1]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); const mk = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x3a1a10, roughness: .3, side: THREE.DoubleSide })); mk.receiveShadow = true; scene.add(mk);
}

// ---------- pins, machine, balls ----------
const pinParts = []; pin0.updateMatrixWorld(true); pin0.traverse(o => o.isMesh && pinParts.push(o)); const NP = 10;
const pinI = pinParts.map(o => { const I = new THREE.InstancedMesh(o.geometry, o.material, NP); I.castShadow = I.receiveShadow = true; I.frustumCulled = false; R1(I); scene.add(I); o.material.envMapIntensity = .7; return I; });
pinParts.forEach(o => { const I = new THREE.InstancedMesh(o.geometry, o.material, 40); I.frustumCulled = false; R1(I); let k = 0; for (const x of [-2, -1, 1, 2]) for (const p of PINS) I.setMatrixAt(k++, _m.makeTranslation(x * PITCH + p[0], 0, HEAD + p[1])); scene.add(I); });
const table = part(machine, 'table'), sweep = part(machine, 'sweep'); for (const o of [table, sweep]) { scene.add(o); o.traverse(q => { if (q.isMesh) { R1(q); if (q.material.name.startsWith('g_')) q.material.emissiveIntensity = 1.3; } }); } table.position.set(0, 1.0, HEAD); sweep.position.set(0, .95, HEAD + .42);
const ballTex = c => canvasTex(512, 256, (x, w, h) => { const base = new THREE.Color(c), hs = {}; base.getHSL(hs); const H = hs.h * 360; x.fillStyle = `hsl(${H},85%,30%)`; x.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { x.strokeStyle = `hsla(${H + rand(-28, 28)},95%,${pick([18, 45, 60, 80])}%,${rand(.12, .5)})`; x.lineWidth = rand(2, 16); x.beginPath(); let a = rand(0, w), b = rand(0, h); x.moveTo(a, b); for (let k = 0; k < 3; k++) x.quadraticCurveTo(a + rand(-90, 90), b + rand(-60, 60), a += rand(-130, 130), b += rand(-70, 70)); x.stroke(); } });
const ballGeo = (() => { const g = new THREE.SphereGeometry(BR, 40, 28); return g; })();
const balls = PCOLORS.map(c => { const g = new THREE.Group(), m = R1(new THREE.Mesh(ballGeo, new THREE.MeshPhysicalMaterial({ map: ballTex(c), roughness: .12, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 1 }))); m.castShadow = true; g.add(m); const hm = new THREE.MeshStandardMaterial({ color: 0x08060a, roughness: .9 }); for (const [a, b] of [[-.16, .1], [.16, .1], [0, -.34]]) { const h = R1(new THREE.Mesh(new THREE.CircleGeometry(.0135, 18), hm)); _a.set(Math.sin(a), Math.cos(a) * Math.cos(b), Math.sin(b)).normalize(); h.position.copy(_a).multiplyScalar(BR + .0006); h.quaternion.setFromUnitVectors(_b.set(0, 0, 1), _a); g.add(h); } g.visible = false; scene.add(g); return g; });
const bumpers = [-1, 1].map(s => { const m = R1(new THREE.Mesh(new THREE.CapsuleGeometry(.045, 18.2, 4, 12).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1f98a8, emissive: 0x18a8c0, emissiveIntensity: .7, roughness: .3 }))); m.position.set(s * (HL + .06), -.2, -9.3); scene.add(m); return m; });
// the line you're about to bowl along
const lineU = { t: { value: 0 }, a: { value: 0 }, c: { value: new THREE.Color(1, 1, 1) } }, line = new THREE.Mesh(new THREE.PlaneGeometry(.2, 12).rotateX(-Math.PI / 2).translate(0, 0, -6), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: lineU, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; uniform float t, a; uniform vec3 c; void main(){ float x = abs(u.x - .5) * 2.; float k = fract(u.y * 11. + x * .55 - t * 1.6); float s = smoothstep(.0, .08, k) * smoothstep(.42, .3, k) * smoothstep(1., .8, x); gl_FragColor = vec4(c * 1.6, a * (s + .10 * smoothstep(1., .2, x)) * (1. - u.y) * smoothstep(0., .04, u.y)); }' })); line.position.y = .006; scene.add(line);
motes(scene, 90, [-4.5, 4.5, .2, 3.8, -16, 3], { size: .014, opacity: .35, color: 0xffd0b0 });
const conf = new Particles(scene, 260, true), chips = new Particles(scene, 120, false), rings = new Rings(scene, 5);

// ---------- physics around the pins ----------
let W = null, ev = null, ballB = null, sweepB = null, tableB = null, pinB = []; const G9 = 9.81, DT = 1 / 240;
const hull = (z0, z1, n = 10) => { const a = [], prof = [[0, .0285], [.0572, .0478], [.0857, .0560], [.1145, .0605], [.149, .0572], [.216, .0318], [.2375, .0252], [.298, .0288], [.335, .0324], [.363, .0258], [.374, .0165]].filter(p => p[0] >= z0 && p[0] <= z1); for (const [y, r] of prof) for (let i = 0; i < n; i++) a.push(Math.cos(i / n * TAU) * r, y, Math.sin(i / n * TAU) * r); return new Float32Array(a); }, HA = hull(0, .2375), HB = hull(.2375, .38);
function makeWorld() {
  if (W) W.free(); W = new RAPIER.World({ x: 0, y: -G9, z: 0 }); W.timestep = DT; const st = (hx, hy, hz, x, y, z, f = .3, r = .3, rot) => { const c = RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setFriction(f).setRestitution(r); if (rot) c.setRotation(rot); W.createCollider(c); };
  st(HL, .1, 1.5, 0, -.1, -18.0, .34, .25); st(HL, .1, 8, 0, -.1, -8.5, .1, .2); for (const s of [-1, 1]) { st(.13, .1, 10, s * (HL + .13), -.194, -9.5, .3, .2); st(.05, .6, 1.3, s * (HL + .30), .4, -18.7, .3, .45); } st(1, .1, 1, 0, -.42, -20.4, .7, .05); st(1, 1, .08, 0, .5, -20.95, .5, .02);
  sweepB = W.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, .95, HEAD + .42)); W.createCollider(RAPIER.ColliderDesc.cuboid(.78, .14, .03).setTranslation(0, .13, 0).setFriction(.2), sweepB);
  pinB = PINS.map(p => { const b = W.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p[0], 0, HEAD + p[1]).setCcdEnabled(true).setAngularDamping(.35).setLinearDamping(.05)); for (const h of [HA, HB]) W.createCollider(RAPIER.ColliderDesc.convexHull(h).setDensity(760).setFriction(.28).setRestitution(.62), b); return b; });
  ballB = W.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, -5, 5).setCcdEnabled(true).setGravityScale(0)); W.createCollider(RAPIER.ColliderDesc.ball(BR).setDensity(6.6 / (4 / 3 * Math.PI * BR ** 3)).setFriction(.12).setRestitution(.18), ballB); ballB.sleep();
}
makeWorld();
const pv = PINS.map(() => ({ x: 0, y: 0, z: 0 }));

// ---------- scoring ----------
// rolls per frame → running totals. The last frame gets up to three balls.
export function tally(fr, n) {
  const flat = []; fr.forEach((f, i) => f.forEach(r => flat.push(r))); let k = 0, sum = 0; const out = []; for (let i = 0; i < n; i++) {
    const f = fr[i]; if (!f || !f.length) { out.push(null); continue; } let s = null; if (i === n - 1) { if (f.length === 3 || (f.length === 2 && f[0] + f[1] < 10)) s = f.reduce((a, b) => a + b, 0); } else if (f[0] === 10) { if (flat[k + 2] != null) s = 10 + flat[k + 1] + flat[k + 2]; } else if (f.length === 2) { if (f[0] + f[1] === 10) { if (flat[k + 2] != null) s = 10 + flat[k + 2]; } else s = f[0] + f[1]; }
    k += f.length; if (s == null) { out.push(null); while (out.length < n) out.push(null); break; } sum += s; out.push(sum);
  } return { out, sum };
}
const marks = (f, last) => { const o = []; f.forEach((r, i) => { const fresh = i === 0 || (last && (i === 1 ? f[0] === 10 : f[1] === 10 || f[0] + f[1] === 10 && f[0] !== 10)); o.push(r === 10 && fresh ? 'X' : !fresh && f[i - 1] + r === 10 ? '/' : r ? String(r) : '–'); }); return o; };
const STR = ['', 'STRIKE!', 'DOUBLE!', 'TURKEY!', 'FOUR IN A ROW!', 'FIVE IN A ROW!'];

// ---------- lounge music + rolling sound ----------
const mus = { on: false, next: 0, i: 0, g: null }, CH = [[48, 55, 59, 64, 67], [45, 55, 60, 64, 67], [50, 53, 57, 60, 64], [43, 53, 59, 62, 69]], hz = m => 440 * 2 ** ((m - 69) / 12);
function music() {
  if (!AC || AC.state !== 'running') return; if (!mus.g) { mus.g = AC.createGain(); mus.g.gain.value = .5; mus.g.connect(master); mus.next = AC.currentTime + .1; } if (mus.next < AC.currentTime - .5) mus.next = AC.currentTime + .05;
  while (mus.next < AC.currentTime + .15) { const b = mus.i % 32, c = CH[(mus.i >> 3) % 4], at = mus.next, o = mus.g; if (b % 8 === 0 || b % 8 === 3 || b % 8 === 6) tone(hz(c[b % 8 === 3 ? 1 : 0] - 12), .3, { at, vol: .2, type: 'triangle', out: o }); if ([0, 3, 5].includes(b % 8)) c.slice(2).forEach(m => tone(hz(m), .5, { at, vol: .035, out: o })); if (b % 2) noise(.04, { at, f: 7000, type: 'highpass', vol: .035, out: o }); if ([1, 4, 6, 10, 13, 18, 21, 22, 26].includes(b)) { const m = c[2 + (mus.i * 7 % 3)] + 12; tone(hz(m), .9, { at, vol: .06, out: o }); tone(hz(m) * 4, .15, { at, vol: .012, out: o }); } mus.next += .19 + (mus.i % 2 ? -.02 : .02); mus.i++; }
}
const roll = { s: null, g: null, f: null }; function rumble(v) { if (!AC || AC.state !== 'running') return; if (!roll.s) { if (!v) return; roll.s = AC.createBufferSource(); roll.s.buffer = getNoise(); roll.s.loop = true; roll.f = AC.createBiquadFilter(); roll.f.type = 'lowpass'; roll.g = AC.createGain(); roll.g.gain.value = 0; roll.s.connect(roll.f).connect(roll.g).connect(master); roll.s.start(); } roll.g.gain.setTargetAtTime(clamp(v / 10, 0, 1) * .55, AC.currentTime, .05); roll.f.frequency.setTargetAtTime(150 + v * 42, AC.currentTime, .05); }
function quiet() { try { roll.s && roll.s.stop(); mus.g && mus.g.disconnect(); } catch (_) {} roll.s = null; mus.g = null; }
const tock = v => { const f = rand(850, 1500); tone(f, .07, { vol: .16 * v, f2: f * .6, type: 'triangle' }); tone(f * 2.4, .03, { vol: .06 * v }); noise(.05, { f: rand(1500, 2800), q: 1.2, vol: .28 * v }); };

const REC = 260, FL = 77, rec = new Float32Array(REC * FL); // replay: ball (7) + 10 pins × 7, at 60 a second
export const Game = {
  id: 'bowling', scene, camera, swingOn: 1e9, tally,
  howto: { title: 'Bowling', color: '#ff6a8a', pose: 'remote', phone: 'Bowling: point to aim, hold A, swing your arm, let go of A.', lines: ['Point the phone left or right to choose your line. The stick moves your feet.', 'Hold A and swing your arm back, then forward, like a real bowling ball.', 'Let go of A as your hand comes forward. A faster arm is a faster ball.', 'Twist your wrist as you let go and the ball curves.', 'Up to 4 people take turns. One phone is enough: pass it round.'] },
  touch: { drag: 'abs', b: [], lines: ['Slide your finger left or right to choose your line.', 'Then swipe up the lane to bowl. A faster swipe is a faster ball.', 'Curve the end of the swipe and the ball curves too.'] },
  enter() { this.n = clamp(players.filter(p => p.active).length, 1, 4); Object.assign(this, { state: 'setup', t: 0, hover: '', frames: this.frames || 5, bump: this.bump == null ? true : this.bump, picked: false, P: [], cur: 0, party: 0, hist: players.map(() => []), hold: null, rel: null, think: 0 }); this.rack(); balls.forEach(b => { b.visible = false; }); line.visible = false; this.cam = { p: V(-2.6, 1.5, -13.4), l: V(.4, .5, -18.6), f: 38 }; this.want = { p: V(-2.6, 1.5, -13.4), l: V(.4, .5, -18.6), f: 38, k: 1 }; },
  begin() { audio(); this.n = clamp(players.filter(p => p.active).length, 1, 4); },
  exit() { quiet(); },
  onJoin() { if (this.state === 'setup' && !this.picked) this.n = clamp(players.filter(p => p.active).length, 1, 4); },
  onLeave() { this.hold = null; },
  picking() { return ['setup', 'over'].includes(this.state); },
  ph(i = this.cur) { return players[i].active ? i : 0; },
  rack() { makeWorld(); this.still = 0; this.up = PINS.map(() => 1); this.sync(1); table.position.y = 1; sweep.position.set(0, .95, HEAD + .42); },

  // ---- the match ----
  start() { this.P = Array.from({ length: this.n }, () => ({ fr: Array.from({ length: this.frames }, () => []), row: 0, strikes: 0, best: 0 })); this.cur = 0; this.f = 0; sfx.cheer(); this.rack(); this.turn(true); },
  turn(fresh) {
    const P = this.P[this.cur]; this.state = 'aim'; this.t = 0; this.x = this.x0 = 0; this.tx = 0; this.hold = this.rel = null; this.throwT = 0; this.first = this.up.reduce((a, b) => a + b, 0) === 10; const share = this.n > 1 && !players[this.cur].active && fresh; this.share = share; this.intro = fresh ? share ? 2.6 : 1.5 : 0; this.ball = balls[this.cur]; balls.forEach(b => { b.visible = b === this.ball; }); this.ball.scale.setScalar(1); ballB.setTranslation({ x: 0, y: -5, z: 5 }, false); ballB.setGravityScale(0); ballB.setLinvel({ x: 0, y: 0, z: 0 }, false);
    const ph = this.ph(); players.forEach((p, i) => p.active && p.send({ t: 'hint', text: i === ph ? 'Player ' + (this.cur + 1) + ': point to aim, hold A, swing, let go' : 'Player ' + (this.cur + 1) + ' is bowling' })); if (fresh) { buzz(80, ph); tone(660, .12, { vol: .15 }); tone(880, .2, { vol: .15, delay: .1 }); } lineU.c.value.set(PCOLORS[this.cur]);
  },
  press(k) {
    if (this.state === 'over') { if (this.t > 1) k === 'a' ? this.start() : this.enter(); return; } if (k === 'b') { this.state === 'setup' ? go(games.menu) : this.enter(); return; } if (this.state === 'setup') { if (k === 'a') this.choose(); return; } this.pressP(0, k);
  },
  choose() { const h = this.hover; if (h[0] === 'n') { this.n = +h[1]; this.picked = true; } else if (h[0] === 'f') this.frames = h === 'f5' ? 5 : 10; else if (h[0] === 'b') this.bump = h === 'b1'; else if (h === 'go') return this.start(); else return; sfx.blip(); },
  release(k) { this.releaseP(0, k); },
  pressP(n, k) { if (k !== 'a') return; if (this.state === 'replay') { if (this.t > .3) this.endReplay(); return; } if (this.state !== 'aim' || this.ph() !== n || this.intro > .9) return; this.intro = 0; this.hold = { t0: performance.now(), a: null, x: this.x, tx: this.tx, my: inp.my, mx: inp.mx, back: 0, peak: 0 }; buzz(20, n); noise(.05, { f: 900, vol: .2 }); },
  releaseP(n, k) { if (k !== 'a' || !this.hold || this.ph() !== n) return; const p = players[n]; this.rel = this.rel || { at: performance.now() + (p.mode === 'mouse' ? 0 : p.latency || 0) }; },
  onKey(k) { if (this.state === 'aim' && (k === 'q' || k === 'e')) this.keySpin = k === 'q' ? 1 : -1; },

  // ---- arm swing ----
  // hist: [time, arm angle in degrees (0 = hanging straight down, 90 = pointing at the TV, minus = behind you), sideways, forward, twist °/s, turn speed °/s]
  sample(n, dt) {
    const p = players[n], h = this.hist[n], now = performance.now(), ms = p.mode === 'mouse'; let a, sx, sz, tw = 0, w; if (ms) { a = lerp(120, -70, clamp(p.my / view.H, 0, 1)); sx = p.mx / view.H; sz = -p.my / view.H; w = 0; }
    else { _a.set(0, 0, -1).applyQuaternion(p.q); a = Math.atan2(-_a.z, -_a.y) / D2R; sx = _a.x; sz = _a.z; if (!p._bq) p._bq = p.qRaw.clone(); _q.copy(p._bq).invert().multiply(p.qRaw); if (_q.w < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w); tw = clamp(2 * _q.z / Math.max(dt, .004) / D2R, -900, 900); w = 2 * Math.acos(Math.min(1, _q.w)) / D2R / Math.max(dt, .004); p._bq.copy(p.qRaw); }
    const e = h.length > 70 ? h.shift() : [0, 0, 0, 0, 0, 0]; e[0] = now; e[1] = a; e[2] = sx; e[3] = sz; e[4] = tw; e[5] = w; h.push(e); return e;
  },
  evaluate(n) { // turn the last half second of movement into a throw
    const p = players[n], h = this.hist[n], now = performance.now(), ms = p.mode === 'mouse', win = h.filter(e => now - e[0] < (ms ? 260 : 480) && e[0] > this.hold.t0 - 40); if (win.length < 4) return null;
    if (ms) { let i0 = win.length - 1; while (i0 > 0 && win[i0 - 1][3] >= win[i0][3] - .0005) i0--; const a = win[i0], z = win[win.length - 1], dy = a[3] - z[3], T = (z[0] - a[0]) / 1000; if (dy < .06 || T <= 0) return null; const dx = z[2] - a[2], v = dy / T, m = win[Math.round((i0 + win.length - 1) / 2)], bow = (m[2] - (a[2] + z[2]) / 2) / Math.max(.1, dy); return { v: lerp(5, 9.6, clamp((v - .5) / 2.6, 0, 1)), dev: Math.atan2(dx, dy) / D2R, hook: clamp((this.keySpin || 0) * .8 + (Math.abs(bow) > .02 ? bow * 9 : 0), -1, 1) }; }
    let lo = 0; win.forEach((e, i) => { if (e[1] < win[lo][1]) lo = i; }); const z = win[win.length - 1], a = win[lo]; let pk = 0; for (let i = lo; i < win.length; i++) { const e = win[Math.max(lo, i - 5)], T = (win[i][0] - e[0]) / 1000; if (T > .02) pk = Math.max(pk, (win[i][1] - e[1]) / T); } if (pk < 130 || z[1] - a[1] < 18) return null;
    let tw = 0, k = 0; for (const e of win) if (now - e[0] < 170) { tw += e[4]; k++; } tw /= Math.max(1, k); const s = Math.sign(tw), hk = clamp((Math.abs(tw) - 70) / 330, 0, 1); return { v: lerp(5, 9.8, clamp((pk - 170) / 480, 0, 1) ** .85), dev: Math.atan2(z[2] - a[2], Math.max(.05, a[3] - z[3])) / D2R, hook: s * hk, pk };
  },
  bowl(q) {
    const soft = Math.sign(q.dev) * Math.max(0, Math.abs(q.dev) - 5), dir = Math.atan2(this.tx - this.x, 18.3) + clamp(soft * (this.bump ? .035 : .055), -2.2, 2.2) * D2R, b = this.ball.position; this.hold = this.rel = null; this.state = 'roll'; this.t = 0; this.throwT = performance.now(); this.v = q.v; this.hook = q.hook; this.S = { x: b.x, y: clamp(b.y, BR, .42), z: Math.min(b.z, .1), vx: Math.sin(dir) * q.v, vy: -.3, vz: -Math.cos(dir) * q.v, sp: 0, gut: 0, hit: false, first: 0, dx: this.x - b.x }; this.phys = false; this.touchT = 0; this.keySpin = 0; this.recN = 0; this.kmh = Math.round(q.v * 3.6); this.told = 0; noise(.12, { f: 500, vol: .3 }); buzz(35, this.ph()); this.taught = true; rings.spawn(V(b.x, .02, b.z), { color: PCOLORS[this.cur], r: .5, d: .4, flat: true });
  },
  // one small step of the ball on the lane, before the pins
  lane(dt) {
    const S = this.S; if (S.dx) { const k = Math.min(1, dt * 9); S.x += S.dx * k; S.dx *= 1 - k; } if (S.y > BR || S.vy > 0) { S.vy -= G9 * dt; S.y += S.vy * dt; if (S.y <= BR && !S.gut) { S.y = BR; if (S.vy < -.6) { noise(.12, { f: 180, type: 'lowpass', vol: .8 }); tone(75, .16, { vol: .5, f2: 45 }); fx.hit(.15, { stop: 0 }); S.vy *= -.22; } else S.vy = 0; } }
    const dry = clamp((-S.z - 10.5) / 2.5, .1, 1); if (!S.gut) S.vx -= this.hook * 1.75 * dry * dt * (this.v / 7.5); S.vz *= 1 - .012 * dt; S.x += S.vx * dt; S.z += S.vz * dt;
    if (this.bump && Math.abs(S.x) > HL - BR * .55 && S.z < 0) { const s = Math.sign(S.x); S.x = s * (HL - BR * .55); if (S.vx * s > 0) { S.vx *= -.8; this.hook *= .4; tone(300, .12, { vol: .3, f2: 170 }); bumpers[s > 0 ? 1 : 0].userData.k = 1; buzz(25, this.ph()); } }
    else if (!this.bump && !S.gut && Math.abs(S.x) > HL && S.z < 0) { S.gut = Math.sign(S.x); noise(.2, { f: 260, vol: .7 }); sfx.miss(); } if (S.gut) { S.vy -= 6 * dt; S.y = Math.max(BR - .094, S.y + S.vy * dt); const c = S.gut * (HL + .12); S.vx += ((c - S.x) * 60 - S.vx * 7) * dt; }
    _e.set(S.vz * dt / BR, 0, -S.vx * dt / BR); _q.setFromEuler(_e); this.ball.quaternion.premultiply(_q); _q.setFromAxisAngle(_a.set(0, 0, 1), this.hook * 9 * dt * (1 - dry * .6)); this.ball.quaternion.premultiply(_q); this.ball.position.set(S.x, S.y, S.z);
  },
  handOver() { const S = this.S; ballB.setGravityScale(1); ballB.setTranslation({ x: S.x, y: S.y, z: S.z }, true); ballB.setRotation(this.ball.quaternion, true); ballB.setLinvel({ x: S.vx, y: S.vy, z: S.vz }, true); ballB.setAngvel({ x: S.vz / BR, y: 0, z: -S.vx / BR + this.hook * 6 }, true); this.phys = true; pv.forEach(v => { v.x = v.y = v.z = 0; }); },
  simulate(dt) {
    this.acc = Math.min(.1, (this.acc || 0) + dt); let loud = 0, hits = 0; while (this.acc >= DT) { this.acc -= DT; if (this.phys && !this.S.gut) { const z = ballB.translation().z; if (z > -19.5) ballB.applyImpulse({ x: -this.hook * 6.6 * 1.5 * DT, y: 0, z: 0 }, true); } W.step(); for (let i = 0; i < NP; i++) { if (!this.up[i]) continue; const b = pinB[i], v = b.linvel(), o = pv[i], d = Math.hypot(v.x - o.x, v.y - o.y, v.z - o.z); if (d > .55 && hits < 5) { hits++; loud = Math.max(loud, d); tock(clamp(d / 5, .15, 1)); } o.x = v.x; o.y = v.y; o.z = v.z; } }
    if (loud && !this.touchT) this.contact(loud);
  },
  contact(d) { this.touchT = .001; const p = ballB.translation(), solo = this.v / 9; fx.hit(.45 + solo * .5, { stop: .05, dir: [0, .5] }); noise(.35, { f: 900, f2: 300, q: .5, vol: .5 + solo * .3 }); tone(110, .25, { vol: .5, f2: 60 }); buzz(120, this.ph()); _a.set(p.x, .2, p.z); chips.spawn(_a, 14, ['#fff6e0', '#ffd8a8'], 2.4, .012, -6, .5); rings.spawn(_a, { color: 0xffd0a0, r: .8, d: .3 }); fx.slow(.55, .3); },
  standing() { return pinB.map((b, i) => { if (!this.up[i]) return 0; const r = b.rotation(), t = b.translation(), uy = 1 - 2 * (r.x * r.x + r.z * r.z); return uy > .93 && t.y > -.03 && t.y < .06 && Math.abs(t.x) < HL ? 1 : 0; }); },
  calm() { let m = 0; for (let i = 0; i < NP; i++) if (this.up[i]) { const b = pinB[i], v = b.linvel(), w = b.angvel(), y = b.translation().y; if (y < -.12) continue; m = Math.max(m, Math.hypot(v.x, v.y, v.z) + Math.hypot(w.x, w.y, w.z) * .06); } return m < .09; },
  sync(force) { for (let i = 0; i < NP; i++) { const b = pinB[i], t = b.translation(), r = b.rotation(); if (this.up[i]) _m.compose(_a.set(t.x, t.y, t.z), _q.set(r.x, r.y, r.z, r.w), _b.set(1, 1, 1)); else _m.makeScale(0, 0, 0); for (const I of pinI) I.setMatrixAt(i, _m); } for (const I of pinI) I.instanceMatrix.needsUpdate = true; if (this.phys) { const t = ballB.translation(), r = ballB.rotation(); this.ball.position.set(t.x, t.y, t.z); this.ball.quaternion.set(r.x, r.y, r.z, r.w); } },
  record() { if (this.recN >= REC) return; let o = this.recN++ * FL; const w = (t, r) => { rec[o++] = t.x; rec[o++] = t.y; rec[o++] = t.z; rec[o++] = r.x; rec[o++] = r.y; rec[o++] = r.z; rec[o++] = r.w; }; w(this.ball.position, this.ball.quaternion); for (const b of pinB) w(b.translation(), b.rotation()); },
  play(f) { const i = clamp(Math.floor(f), 0, this.recN - 2), u = clamp(f - i, 0, 1), get = k => { const a = i * FL + k * 7, b = a + FL; _a.set(lerp(rec[a], rec[b], u), lerp(rec[a + 1], rec[b + 1], u), lerp(rec[a + 2], rec[b + 2], u)); _q.set(rec[a + 3], rec[a + 4], rec[a + 5], rec[a + 6]).slerp(_q2.set(rec[b + 3], rec[b + 4], rec[b + 5], rec[b + 6]), u); }; get(0); this.ball.position.copy(_a); this.ball.quaternion.copy(_q); for (let k = 0; k < NP; k++) { get(k + 1); _m.compose(_a, _q, _b.set(1, 1, 1)); for (const I of pinI) I.setMatrixAt(k, _m); } for (const I of pinI) I.instanceMatrix.needsUpdate = true; },

  // ---- after the ball ----
  count() {
    const P = this.P[this.cur], fr = P.fr[this.f], st = this.standing(), before = this.up.reduce((a, b) => a + b, 0), left = st.reduce((a, b) => a + b, 0), n = before - left; this.fell = n; this.st = st; fr.push(n); const last = this.f === this.frames - 1, c = PCOLORS[this.cur]; let msg = '', big = 0;
    if (before === 10 && n === 10) { P.row++; P.strikes++; msg = STR[Math.min(P.row, 5)] || 'STRIKE!'; big = 2; } else if (left === 0) { P.row = 0; msg = 'SPARE!'; big = 1; } else { P.row = 0; msg = n ? n + (n === 1 ? ' pin' : ' pins') : this.S.gut ? 'Gutter ball' : 'Missed'; if (before === 10 && !st[0] && this.split(st)) msg = 'Split! ' + n; }
    this.msg = { s: msg, big, t: 0, c: big ? '#ffd84a' : n > 6 ? '#fff' : n ? '#e8eefc' : '#ffb0a0' }; if (big) { this.party = big; sfx.cheer(); for (const x of [-1.4, 0, 1.4]) conf.spawn(V(x, 1, HEAD + 1.2), big * 26, ['#ffd84a', '#ff5a7a', '#3fe0e8', c, '#ffffff'], 3.8, .045, -3.2, 1.9); [0, 4, 7, 12].forEach((s, i) => tone(hz(72 + s), .4, { vol: .16, delay: i * .08, type: 'triangle' })); buzz(big * 160, this.ph()); } else if (n > 6) { tone(784, .2, { vol: .15 }); } else if (!n) sfx.miss();
    // what's next: same frame, or the next person
    let end; if (!last) end = fr.length === 2 || fr[0] === 10; else { const three = fr[0] === 10 || fr[0] + fr[1] === 10; end = fr.length === 3 || (fr.length === 2 && !three); } this.endFrame = end; this.fresh = end || left === 0; this.up = this.fresh ? this.up : this.up.map((u, i) => u && st[i] ? 1 : u ? 2 : 0); this.state = 'show'; this.t = 0; this.replayable = big === 2 || (before < 10 && left === 0 && before > 1) || (n >= 9);
  },
  split(st) { const on = PINS.filter((_, i) => st[i]); if (on.length < 2 || on.length > 5) return false; const xs = on.map(p => p[0]).sort((a, b) => a - b); for (let i = 1; i < xs.length; i++) if (xs[i] - xs[i - 1] > SP * .9) return true; return false; },
  endReplay() { this.state = 'clean'; this.t = 0; this.cl = 0; this.play(this.recN - 1); this.sync(); if (this.phys && this.ball.position.z < -19) this.ball.visible = false; },
  clean(dt) { // sweep bar and table, the way the real machine does it
    const t = this.t, keep = !this.fresh, k = (a, b) => ease(clamp((t - a) / (b - a), 0, 1)), sy = lerp(.95, .01, k(0, .4)) + (.94) * k(keep ? 2.9 : 1.75, keep ? 3.3 : 2.1), sz = lerp(HEAD + .42, HEAD - 1.75, k(keep ? 1.35 : .5, keep ? 1.95 : 1.15) - k(keep ? 2.0 : 1.2, keep ? 2.5 : 1.65)); sweep.position.set(0, sy, sz); sweepB.setNextKinematicTranslation({ x: 0, y: sy, z: sz }); let ty = 1;
    if (keep) { ty = 1 - (1 - .4) * (k(.25, .7) - k(.85, 1.3) + k(2.1, 2.55) - k(2.7, 3.1)); for (let i = 0; i < NP; i++) if (this.up[i] === 1) { const b = pinB[i]; if (!b._h) { b._h = b.translation(); b._r = b.rotation(); b.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true); } const l = t < .85 ? 0 : t < 2.7 ? Math.max(0, ty - .4) : 0; b.setNextKinematicTranslation({ x: b._h.x, y: l, z: b._h.z }); } } else ty = 1 - .6 * (k(1.7, 2.15) - k(2.35, 2.75));
    if (!keep && t > 1.68 && this.cl < 1) { this.cl = 1; makeWorld(); this.up = PINS.map(() => 1); pinB.forEach((b, i) => { b.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true); }); } if (!keep && this.cl === 1) pinB.forEach((b, i) => b.setNextKinematicTranslation({ x: PINS[i][0], y: Math.max(0, ty - .4), z: HEAD + PINS[i][1] }));
    table.position.y = ty; for (const [a, f] of [[.02, 90], [keep ? 1.35 : .5, 130], [keep ? 2.1 : 1.7, 100]]) if (t >= a && t - dt < a) { tone(f, .35, { vol: .14, type: 'sawtooth', f2: f * 1.4 }); noise(.3, { f: 500, vol: .12 }); } if (t >= (keep ? 2.68 : 2.32) && t - dt < (keep ? 2.68 : 2.32)) { noise(.06, { f: 1200, vol: .35 }); tone(420, .07, { vol: .2 }); }
    if (t > (keep ? 3.15 : 2.8)) { if (keep) { this.up = this.up.map(u => u === 1 ? 1 : 0); for (let i = 0; i < NP; i++) { const b = pinB[i]; if (this.up[i]) { b.setBodyType(RAPIER.RigidBodyType.Dynamic, true); b.setTranslation({ x: b._h.x, y: 0, z: b._h.z }, true); b.setRotation(b._r, true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true); b._h = null; } else { b.setTranslation({ x: 3 + i, y: -8, z: -30 }, false); b.setGravityScale(0); b.sleep(); } } } else this.rack(); this.advance(); }
  },
  advance() { if (!this.endFrame) return this.turn(false); this.cur++; if (this.cur >= this.n) { this.cur = 0; this.f++; if (this.f >= this.frames) return this.finish(); } this.turn(true); },
  finish() {
    this.state = 'over'; this.t = 0; balls.forEach(b => { b.visible = false; }); line.visible = false; const S = this.P.map((p, i) => [tally(p.fr, this.frames).sum, i]).sort((a, b) => b[0] - a[0]), solo = this.n === 1, w = S[0], tie = !solo && S[0][0] === S[1][0], key = 'bowling' + this.frames, best = w[0] > store.get(key); if (best) store.set(key, w[0]); this.party = 2; sfx.cheer(); buzz(300, this.ph(w[1])); const s = this.P[w[1]].strikes;
    this.over = { title: solo ? w[0] + ' points' : tie ? 'It’s a tie!' : 'Player ' + (w[1] + 1) + ' wins!', lines: solo ? [w[0] > this.frames * 15 ? 'Brilliant!' : w[0] > this.frames * 8 ? 'Great game!' : 'Nice rolling!', s + (s === 1 ? ' strike' : ' strikes'), 'Best: ' + Math.max(w[0], store.get(key))] : S.map(([p, i]) => 'Player ' + (i + 1) + ': ' + p), best: solo && best, col: tie || solo ? '#e8436a' : PCOLORS[w[1]] };
  },

  // ---- every frame ----
  update(dt, t) {
    const real = Math.min(.05, dt); this.t += dt; music(); if (this.party > 0) this.party = Math.max(0, this.party - dt * .45); const pk = Math.min(1, this.party), b = this.want;
    if (this.state === 'setup') { const h = this.buttons().find(q => inp.x > q.x && inp.x < q.x + q.w && inp.y > q.y && inp.y < q.y + q.h), id = h ? h.id : ''; if (id && id !== this.hover) sfx.blip(); this.hover = id; this.drift(t); }
    else if (this.state === 'over') this.drift(t);
    else if (this.state === 'aim') this.aim(dt, t);
    else {
      if (this.state === 'roll') {
        const S = this.S; if (!this.phys) { const n = Math.max(1, Math.ceil(dt / .004)); for (let i = 0; i < n; i++) this.lane(dt / n); if (S.z < -17.35 && !S.gut) this.handOver(); if (S.gut && S.z < -19.9) { this.ball.visible = false; this.count(); } } if (this.phys) this.simulate(dt); if (this.state === 'roll') this.sync(); const z = this.ball.position.z;
        if (z < -16.6) { this.recT = (this.recT || 0) + dt; while (this.recT > 1 / 60) { this.recT -= 1 / 60; this.record(); } } rumble(z > -19.6 && this.S.y < BR + .03 ? this.v : 0); if (this.phys) { if (this.touchT) this.touchT += dt; if (z < -20) this.passT = (this.passT || 0) + dt; if ((this.passT > .9 && this.calm()) || this.passT > 3.2 || this.t > 9) { this.passT = 0; this.count(); } }
        // camera chases the ball, then waits beside the pins
        const u = clamp((-z - 11) / 5, 0, 1), e = ease(u); b.p.set(lerp(S.x * .4, -.75, e), lerp(1.15, .92, e), Math.max(lerp(z + 3.4, -15.6, e), -15.9)); b.l.set(lerp(S.x * .5, 0, e), .15, Math.max(z - 3, -18.75)); b.f = lerp(44, 36, e); b.k = 5;
      } else if (this.state === 'show') { this.simulate(dt); this.sync(); rumble(0); b.p.set(-.6, .85, -15.9); b.l.set(0, .2, -18.7); b.f = 36; b.k = 3; if (this.t > (this.msg.big ? 1.35 : 1)) { if (this.replayable && this.recN > 40) { this.state = 'replay'; this.t = 0; this.rf = 0; this.ball.visible = true; this.rcam = pick([0, 1, 2]); let i = 0; while (i < this.recN && Math.abs(rec[i * FL + 2] - HEAD) > .55) i++; this.r0 = Math.max(0, i - 16); this.r1 = Math.min(this.recN - 2, i + 88); this.rf = this.r0; } else { this.state = 'clean'; this.t = 0; this.cl = 0; } } }
      else if (this.state === 'replay') { const mid = this.r0 + 18; this.rf += dt * 60 * (this.rf < mid ? .55 : .3 + .5 * clamp((this.rf - mid - 26) / 30, 0, 1)); this.play(this.rf); const bz = this.ball.position, u = (this.rf - this.r0) / (this.r1 - this.r0); if (this.rcam === 0) { b.p.set(-.62 + u * .3, .16 + u * .15, -16.9 - u * .3); b.l.set(0, .2, -18.7); b.f = 48; } else if (this.rcam === 1) { b.p.set(.1 + u * .5, 1.5 - u * .1, -17.2 - u * .6); b.l.set(0, .05, -18.75); b.f = 46; } else { b.p.set(.9 - u * .5, .3, -17.35 + u * .4); b.l.set(-.05, .17, -18.72); b.f = 42; } b.k = this.t < dt * 2 ? 1e3 : 5; if (this.rf >= this.r1) this.endReplay(); }
      else if (this.state === 'clean') { this.clean(dt); if (this.state === 'clean') { this.acc = (this.acc || 0) + dt; while (this.acc >= DT) { this.acc -= DT; W.step(); } this.sync(); if (this.t > .8) this.ball.visible = false; b.p.set(-.35, 1.1, -14.6); b.l.set(0, .3, -18.7); b.f = 38; b.k = 2.4; } }
      if (this.msg) this.msg.t += dt;
    }
    if (this.state !== 'roll') rumble(0); if (this.state !== 'aim') { lineU.a.value = Math.max(0, lineU.a.value - dt * 5); } line.visible = lineU.a.value > .01;
    this.place(dt, t); conf.update(dt, .01); chips.update(dt, .01); rings.update(dt); planet.ball.rotation.y = t * .02;
    // lights: a chase down the hall when something good happens
    const beat = .5 + .5 * Math.sin(t * 14); GLOW.g_warm.emissiveIntensity = 1.9 + pk * beat * 5; GLOW.g_pink.emissiveIntensity = 2.4 + Math.sin(t * 1.3) * .3 + pk * (1 - beat) * 6; GLOW.g_cyan.emissiveIntensity = 2.2 + pk * beat * 6; lampL[2].intensity = 9 + pk * 22 * beat; hemi.intensity = .42 - pk * .12; bumpers.forEach((m, i) => { const k = m.userData.k = Math.max(0, (m.userData.k || 0) - dt * 3), on = this.state !== 'setup' && this.bump; m.position.y = lerp(m.position.y, on ? .06 : -.2, Math.min(1, dt * 4)); m.visible = m.position.y > -.15; m.material.emissiveIntensity = .65 + k * 5; });
  },
  drift(t) { const b = this.want; b.p.set(-1.7 + Math.sin(t * .13) * 1.1, 1.15 + Math.sin(t * .2) * .15, -12.6 + Math.sin(t * .11) * 1.6); b.l.set(.35, .62, -18.6); b.f = 40; b.k = 1.2; },
  place(dt, t) { const c = this.cam, b = this.want, k = 1 - Math.exp(-dt * b.k); c.p.lerp(b.p, k); c.l.lerp(b.l, k); c.f = lerp(c.f, b.f, k); camera.position.copy(c.p); camera.position.y += Math.sin(t * .7) * .004; const nf = c.f * (view.W / view.H < 1.5 ? 1.12 : 1); if (Math.abs(camera.fov - nf) > .01) { camera.fov = nf; camera.updateProjectionMatrix(); } camera.lookAt(c.l); },
  aim(dt, t) {
    const n = this.ph(), p = players[n], ms = p.mode === 'mouse', e = this.sample(n, dt), b = this.want; this.intro = Math.max(0, this.intro - dt); this.throwT = 0; const H = this.hold;
    if (!H) { if (!(p.touch && this.touching)) this.x = clamp(this.x + p.jx * dt * .55, -.4, .4); const yaw = ms ? p.ayaw : p.sayaw, near = ms || (e[1] > 40 && e[1] < 150 && p.angSpeed < 260); if (near) this.tx = lerp(this.tx, clamp(yaw / 16 * .62, -.62, .62) + this.x * .4, 1 - Math.exp(-dt * 9)); }
    // the ball hangs from your arm, and the arm does exactly what the phone does
    let a = ms ? H ? lerp(100, -55, clamp(p.my / view.H, 0, 1)) : 62 : e[1]; if (!H && !ms) a = clamp(a, 20, 95); if (a > 180) a -= 360; this.arm = this.arm == null ? a : lerp(this.arm, a, 1 - Math.exp(-dt * (H ? 40 : 10))); const r = this.arm * D2R, sx = ms ? 0 : clamp(e[2], -.5, .5) * .35; const bx = this.x + .0 + sx, by = 1.12 - Math.cos(r) * .92, bz = 1.15 - Math.sin(r) * .86; this.ball.position.set(bx, Math.max(BR + .01, by), bz); if (!ms) this.ball.quaternion.slerp(p.q, 1 - Math.exp(-dt * 25)); else this.ball.rotation.set(-r * .5, 0, 0); this.ball.visible = true;
    lineU.t.value = t; lineU.a.value = lerp(lineU.a.value, H ? .55 : .85, dt * 6); line.position.set(this.x, .006, 0); line.rotation.y = -Math.atan2(this.tx - this.x, 18.3); line.scale.z = this.bump ? 1.35 : .8;
    if (H) {
      H.peak = Math.max(H.peak, e[5]); H.lo = Math.min(H.lo == null ? 999 : H.lo, a); const now = performance.now(); if (this.rel && now >= this.rel.at) { const q = this.evaluate(n); if (q) this.bowl(q); else { this.hold = this.rel = null; this.tip = { s: ms ? 'Swipe up the lane, then let go' : 'Swing your arm, then let go of A', t: 2.4 }; tone(240, .15, { vol: .2 }); } }
      else if (!this.rel && !ms && H.lo < 45 && a > 62 && e[1] - H.lo > 60 && now - H.t0 > 250) { const q = this.evaluate(n); if (q && (a > 100 || e[5] < q.pk * .45)) this.bowl(q); }        // forgot to let go: bowl anyway
    }
    if (this.tip && (this.tip.t -= dt) <= 0) this.tip = null; b.p.set(this.x * .5, 1.62, 3.45); b.l.set(this.x * .3 + this.tx * .25, .22, -9); b.f = 40; b.k = this.t < .05 && this.first ? 6 : 4.5;
  },

  // ---- words and numbers ----
  buttons() { const { W, H } = view, s = H * .1, B = [], row = (y, w, ids) => ids.forEach((id, i) => B.push({ id, x: W * .56 + i * (w + H * .022), y, w, h: s })); row(H * .29, s, ['n1', 'n2', 'n3', 'n4']); row(H * .46, s * 2.12, ['f5', 'f10']); row(H * .63, s * 2.12, ['b1', 'b0']); B.push({ id: 'go', x: W * .56, y: H * .79, w: s * 4.24 + H * .022 * 1, h: s * 1.15 }); return B; },
  draw2d(t) {
    const { W, H } = view, st = this.state; if (st === 'setup') {
      const px = W * .3, pw = W * .56 + H * .52 - px; ctx.fillStyle = 'rgba(16,12,44,.86)'; rrect(px, H * .05, pw, H * .9, 28); ctx.fill(); ctx.strokeStyle = '#ff6a8a'; ctx.lineWidth = 4; rrect(px, H * .05, pw, H * .9, 28); ctx.stroke(); text('Orbit Lanes', px + pw / 2, H * .15, H * .1, '#ffd9a0', 'center', 800, 8, '#8a1a3e'); const L = [['People', .34], ['Frames', .51], ['Bumpers', .68]]; L.forEach(([s, y]) => text(s, W * .535, H * y, H * .044, '#ffe8d8', 'right', 700)); const nm = { n1: '1', n2: '2', n3: '3', n4: '4', f5: 'Quick 5', f10: 'Full 10', b1: 'On', b0: 'Off', go: 'Start bowling' };
      for (const b of this.buttons()) { const on = b.id === 'n' + this.n || b.id === 'f' + this.frames || b.id === 'b' + (this.bump ? 1 : 0), h = b.id === this.hover, g = b.id === 'go'; ctx.fillStyle = g ? h ? '#ff8aa4' : '#e8436a' : on ? '#ffd84a' : h ? 'rgba(255,255,255,.35)' : 'rgba(255,255,255,.14)'; rrect(b.x, b.y, b.w, b.h, 16); ctx.fill(); if (h) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke(); } text(nm[b.id], b.x + b.w / 2, b.y + b.h / 2, b.h * (b.id[0] === 'n' ? .6 : .46), on && !g ? '#3a1024' : '#fff', 'center', 800); } if (!inp.touch) pointer('#ffd84a'); return;
    }
    if (st === 'over') { results(this.over.title, this.over.lines, this.over.best, this.over.col); return; }
    this.card(W, H); const c = PCOLORS[this.cur];
    if (st === 'aim') {
      if (this.intro > 0) { const k = Math.min(1, this.intro * 3) * Math.min(1, (this.t) * 5); ctx.globalAlpha = k; text(this.n === 1 ? 'Frame ' + (this.f + 1) : 'Player ' + (this.cur + 1), W / 2, H * .44, H * .13, c, 'center', 800, 14); if (this.share) text('Pass the phone to Player ' + (this.cur + 1), W / 2, H * .56, H * .05, '#fff', 'center', 700, 8); ctx.globalAlpha = 1; }
      else { const s = this.tip ? this.tip.s : this.hold ? this.taught ? '' : inp.touch ? 'Swipe up the lane!' : 'Swing back… then forward, and let go of A' : this.taught ? '' : inp.touch ? 'Slide to aim, then swipe up' : 'Point to aim · Hold A and swing'; if (s) { ctx.font = `800 ${H * .045}px 'Baloo 2', system-ui`; const w = ctx.measureText(s).width + H * .07; ctx.fillStyle = 'rgba(16,12,44,.8)'; rrect(W / 2 - w / 2, H * .885, w, H * .078, H * .039); ctx.fill(); text(s, W / 2, H * .926, H * .045, this.tip ? '#ffb0a0' : '#fff', 'center', 800); } }
      const left = this.up.reduce((a, b) => a + (b ? 1 : 0), 0); if (!this.first) this.deck(W * .93, H * .33, H * .02);
    }
    if (st === 'roll' && !this.touchT && this.t < 2.2) { const k = clamp(this.t * 5, 0, 1) * clamp((2.2 - this.t) * 2, 0, 1); ctx.globalAlpha = k; text(this.kmh + ' km/h', W / 2, H * .9, H * .062, '#fff', 'center', 800, 8); if (Math.abs(this.hook) > .12) text(this.hook > 0 ? '⟲ curving left' : 'curving right ⟳', W / 2, H * .82, H * .04, c, 'center', 800, 7); ctx.globalAlpha = 1; }
    if ((st === 'show' || st === 'clean') && this.msg) { const m = this.msg, k = clamp(m.t * 6, 0, 1), o = 1.7 - .7 * k, a = st === 'clean' ? clamp(1 - this.t * 2, 0, 1) : 1; ctx.globalAlpha = k * a; text(m.s, W / 2, H * .42, H * (m.big ? .19 : .1) * o, m.c, 'center', 800, m.big ? 22 : 12); ctx.globalAlpha = 1; }
    if (st === 'replay') { ctx.fillStyle = '#05040f'; ctx.fillRect(0, 0, W, H * .075); ctx.fillRect(0, H * .925, W, H * .075); ctx.fillStyle = '#ff4a5a'; ctx.beginPath(); ctx.moveTo(W * .03, H * .945); ctx.lineTo(W * .03, H * .98); ctx.lineTo(W * .03 + H * .032, H * .9625); ctx.fill(); text('Replay', W * .03 + H * .05, H * .964, H * .04, '#fff', 'left', 800); text(inp.touch ? '' : 'A · skip', W * .97, H * .964, H * .034, '#c8c0e0', 'right', 700); }
  },
  deck(x, y, r) { ctx.fillStyle = 'rgba(16,12,44,.75)'; rrect(x - r * 5.6, y - r * 5, r * 11.2, r * 10.4, r * 1.2); ctx.fill(); PINS.forEach((p, i) => { ctx.fillStyle = this.up[i] ? '#fff6e0' : 'rgba(255,255,255,.16)'; ctx.beginPath(); ctx.arc(x + p[0] / SP * r * 2.6, y + r * 3.3 + p[1] / SP * r * 2.6, this.up[i] ? r : r * .5, 0, 7); ctx.fill(); }); },
  card(W, H) { // the score sheet: everyone's frames, the person bowling is bigger and brighter
    if (this.state === 'replay') return; const N = this.frames, solo = this.n === 1, w = Math.min(W * (N === 5 ? .5 : .82), H * (N === 5 ? .95 : 1.5)), hh = H * (solo ? .125 : this.n === 2 ? .1 : .082), x0 = (W - w) / 2, tag = hh * .75, tot = hh * 1.35, fw = (w - tag - tot) / N; let y = H * .022;
    this.P.forEach((p, i) => { const on = i === this.cur, T = tally(p.fr, N); ctx.fillStyle = on ? 'rgba(24,18,62,.95)' : 'rgba(16,12,44,.72)'; rrect(x0, y, w, hh, 10); ctx.fill(); ctx.fillStyle = PCOLORS[i]; rrect(x0, y, tag, hh, 10); ctx.fill(); text(String(i + 1), x0 + tag / 2, y + hh / 2, hh * .56, '#1a1030', 'center', 800);
      for (let f = 0; f < N; f++) { const x = x0 + tag + f * fw, m = marks(p.fr[f], f === N - 1), now = on && f === this.f; if (now) { ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.fillRect(x + 1, y + 2, fw - 2, hh - 4); } ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(x, y + hh * .12, 1.5, hh * .76); const sl = f === N - 1 ? 3 : 2, sw = fw / (sl + .3); for (let k = 0; k < sl; k++) if (m[k]) text(m[k], x + fw * .06 + sw * (k + .5), y + hh * .29, hh * .4, m[k] === 'X' ? '#ffd84a' : m[k] === '/' ? '#7ef0e0' : '#fff', 'center', 800); if (T.out[f] != null) text(String(T.out[f]), x + fw / 2, y + hh * .72, hh * .4, '#c8c0ec', 'center', 700); }
      text(String(T.sum), x0 + w - tot / 2, y + hh * .53, hh * .66, on ? '#fff' : '#b8b0dc', 'center', 800); if (on) { ctx.strokeStyle = PCOLORS[i]; ctx.lineWidth = 3; rrect(x0, y, w, hh, 10); ctx.stroke(); } y += hh * 1.1; });
  }
};
const _q2 = new THREE.Quaternion();
glow(Game, { strength: .26, radius: .55, threshold: 1.0, vignette: .4, sat: 1.12, contrast: 1.06 }); { const r = Game.render; Game.render = function () { if (quality.high) drawMirror(); shine.value = quality.high ? 1 : 0; r.call(this); }; }

