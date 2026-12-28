// Sky Pilot: the phone, held sideways in both hands, is the yoke. Turn it like a wheel to bank, lean its top away to
// push the nose down or towards you to pull up. Five flights: land, tour the island, race the rings, put out fires, beat the storm.
import { THREE, view, ctx, inp, sfx, buzz, go, games, text, rrect, results, pop, Particles, store, clamp, lerp, rand, plate, keycap, fit, quality,
  D2R, tone, noise, fx, setRecenterHook, AC, master, audio, getNoise } from './core.js?v=39';
import { glow, dot, Rings } from './look.js?v=39';
import { Ambience, air } from './outdoor.js?v=39';
import { V, ss, RW, BRIDGE, ground, buildWorld, craftGL, pitGL } from './plane-world.js?v=39';

const GS = 3.6 * D2R;                                       // glide path angle
const glideY = z => RW.y + (z - RW.aim) * Math.tan(GS);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, view.W / view.H, .3, 16000); scene.add(camera);
const W3 = buildWorld(scene), papi = W3.papi;

// ---------- rings ----------
const RN = 22, stripe = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 8; const x = c.getContext('2d'); for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#ffffff' : '#ffb020'; x.fillRect(i * 16, 0, 16, 8); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t; })();
const ringG = new THREE.TorusGeometry(24, 1.5, 10, 56), rings = Array.from({ length: RN }, () => { const m = new THREE.Mesh(ringG, new THREE.MeshBasicMaterial({ map: stripe, transparent: true })); m.visible = false; m.renderOrder = 4; scene.add(m); return m; });
const veil = new THREE.Mesh(new THREE.CircleGeometry(23, 40), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: air.t }, vertexShader: 'varying vec2 u; void main(){ u = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; uniform float t; void main(){ float r = length(u), a = atan(u.y, u.x); float k = smoothstep(.45, 1., r) * (.6 + .4 * sin(a * 6. + t * 3. - r * 9.)); gl_FragColor = vec4(vec3(1., .72, .25) * k * .5, 1.); }' })); veil.renderOrder = 4; veil.visible = false; scene.add(veil);
const shock = new Rings(scene, 4), fire = new Particles(scene, 300, true), smoke = new Particles(scene, 260, false);
// rain streaks around the camera
const RAIN = 260, rainG = new THREE.BufferGeometry(), rainP = Array.from({ length: RAIN }, () => V(rand(-8, 8), rand(-6, 6), rand(-14, -1)));
rainG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(RAIN * 6), 3)); const rain = new THREE.LineSegments(rainG, new THREE.LineBasicMaterial({ color: 0xb8c8e8, transparent: true, opacity: .35 })); rain.frustumCulled = false; rain.renderOrder = 40; camera.add(rain);

// ---------- wildfires (one draw: flames and smoke rise in the shader) ----------
const FN = 4, fireU = { t: air.t, lv: { value: new Float32Array(FN) }, at: { value: Array.from({ length: FN }, () => V()) }, map: { value: dot() } };
const blaze = (() => { const g = new THREE.InstancedBufferGeometry(), a = []; for (let f = 0; f < FN; f++) { for (let i = 0; i < 34; i++) a.push(f, i / 34, Math.random(), 0); for (let i = 0; i < 26; i++) a.push(f, Math.random(), Math.random(), 1); } g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('ia', new THREE.InstancedBufferAttribute(new Float32Array(a), 4)); g.instanceCount = a.length / 4;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: fireU, vertexShader: `attribute vec4 ia; uniform float t; uniform float lv[${FN}]; uniform vec3 at[${FN}]; varying vec2 u; varying float ph, kind, k; void main(){ u = position.xy; int f = int(ia.x + .5); k = lv[f]; kind = ia.w; float s = ia.z * 6.28; vec3 p = at[f]; float z; if (ia.w > .5) { ph = fract(ia.y + t * (1. + ia.z * .6)); p += vec3(cos(s * 7.) * 26. * ia.z, ph * 34. * k + 3., sin(s * 7.) * 26. * ia.z); z = (1. - ph * .7) * 14. * k; } else { ph = fract(ia.y + t * .055); p += vec3(ph * 70. + cos(s) * 14., 14. + ph * 260., ph * 22. + sin(s) * 14.); z = (22. + ph * 70.) * min(1., k * 1.6); } vec4 m = viewMatrix * vec4(p, 1.); m.xy += position.xy * z; gl_Position = projectionMatrix * m; }`,
    fragmentShader: `varying vec2 u; varying float ph, kind, k; void main(){ if (k < .02) discard; float a = smoothstep(1., .1, length(u)); if (kind > .5) { gl_FragColor = vec4(mix(vec3(4., 2.2, .5), vec3(2.4, .35, .05), ph), a * (1. - ph)); } else { float g = mix(.09, .34, ph) + u.y * .05; gl_FragColor = vec4(mix(vec3(g * 1.5, g * .95, g * .8), vec3(g), min(1., ph * 4.)), a * .62 * (1. - ph) * min(1., ph * 12.)); }
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); m.frustumCulled = false; m.renderOrder = 6; m.visible = false; scene.add(m); return m; })();

// ---------- the aeroplane from outside ----------
const get = (root, n) => { const o = root.getObjectByName(n).clone(); o.position.set(0, 0, 0); return o; };
const craft = new THREE.Group(), prop = new THREE.Group(); scene.add(craft); craft.add(get(craftGL, 'body'), prop); prop.add(get(craftGL, 'prop')); prop.position.z = -2.84; craft.traverse(o => { if (o.isMesh) o.castShadow = true; });
const discM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: air.t, o: { value: .3 } }, vertexShader: 'varying vec2 u; void main(){ u = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; uniform float t, o; void main(){ float r = length(u), a = atan(u.y, u.x); float k = smoothstep(1., .96, r) * smoothstep(.12, .3, r); vec3 c = mix(vec3(.12), vec3(.9, .7, .2), smoothstep(.9, .93, r)); gl_FragColor = vec4(c, k * o * (.5 + .5 * pow(abs(sin(a * 1.5 + t * 23.)), 3.))); }' });
const disc = new THREE.Mesh(new THREE.CircleGeometry(1.24, 40), discM); disc.position.z = -2.9; disc.renderOrder = 6; craft.add(disc);
const lamp = new THREE.Points(new THREE.BufferGeometry().setFromPoints([V(5.05, .1, -.5), V(-5.05, .1, -.5), V(0, 1.55, 3.4)]), new THREE.PointsMaterial({ map: dot(), size: 1.1, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true })); lamp.geometry.setAttribute('color', new THREE.Float32BufferAttribute([.1, 2, .5, 2, .2, .1, 2, 2, 2], 3)); craft.add(lamp);

// ---------- cockpit: drawn last, over a cleared depth buffer, so it can sit close to the eye while the world stretches for 16 km ----------
const PS = 2.5, pit = new THREE.Group(), yoke = new THREE.Group(), YB = V(0, -.325, -.5); pit.scale.setScalar(PS); camera.add(pit);
const wipe = new THREE.Mesh(new THREE.PlaneGeometry(.001, .001), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthTest: false, depthWrite: false })); wipe.frustumCulled = false; wipe.renderOrder = 49; wipe.onBeforeRender = r => r.clearDepth(); pit.add(wipe);
const pitMat = new Map(), pitPart = (n, order = 50) => { const o = get(pitGL, n); o.traverse(m => { if (!m.isMesh) return; m.castShadow = m.receiveShadow = false; m.renderOrder = order; m.frustumCulled = false; if (!pitMat.has(m.material)) { const k = m.material.clone(); k.transparent = true; k.fog = false; pitMat.set(m.material, k); } m.material = pitMat.get(m.material); }); return o; };
const lever = pitPart('lever'), charm = pitPart('charm'), arms = [pitPart('arm'), pitPart('arm')]; pit.add(pitPart('cabin'), yoke, lever, charm, ...arms); yoke.add(pitPart('yoke'), pitPart('hands')); yoke.scale.setScalar(1.25); lever.position.set(.302, -.31, -.664); charm.position.set(.37, .405, -.62); charm.scale.setScalar(1.1);
const discC = discM.clone(); discC.uniforms = { t: air.t, o: { value: .1 } }; discC.fragmentShader = discM.fragmentShader.replace('smoothstep(.9, .93, r)', '0.').replace('smoothstep(1., .96, r)', 'smoothstep(1., .55, r)');
const pdisc = new THREE.Mesh(new THREE.CircleGeometry(1.24, 40), discC); pdisc.position.set(0, -.62, -2.5); pdisc.renderOrder = 48; pit.add(pdisc);
// five dials share one picture
const GC = document.createElement('canvas'); GC.width = 1280; GC.height = 256; const gx = GC.getContext('2d'), GT = new THREE.CanvasTexture(GC); GT.colorSpace = THREE.SRGBColorSpace; GT.generateMipmaps = false; GT.minFilter = THREE.LinearFilter;
[[-.172, .076], [0, .082], [.172, .076], [-.425, .07], [.425, .07]].forEach(([x, r], i) => { const g = new THREE.CircleGeometry(r * .97, 40), u = g.attributes.uv; for (let k = 0; k < u.count; k++) u.setX(k, (i + u.getX(k)) / 5); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: GT, transparent: true, fog: false, toneMapped: true })); m.position.set(x, -.3105, Math.abs(x) < .3 ? -.6715 : -.658); m.rotation.x = -.105; m.renderOrder = 51; m.frustumCulled = false; pit.add(m); });
function dial(i, v, max, label, val, band, step, red) {
  const x = i * 256 + 128, y = 128, c = gx, A = k => -Math.PI * 1.25 + clamp(k, 0, 1) * Math.PI * 1.5; c.save(); c.beginPath(); c.arc(x, y, 126, 0, 7); c.clip(); const g = c.createRadialGradient(x, y - 40, 20, x, y, 130); g.addColorStop(0, '#2b3040'); g.addColorStop(1, '#0c0e14'); c.fillStyle = g; c.fillRect(i * 256, 0, 256, 256);
  if (band) { c.lineWidth = 13; c.strokeStyle = '#58e08a'; c.beginPath(); c.arc(x, y, 108, A(band[0] / max), A(band[1] / max)); c.stroke(); } if (red) { c.lineWidth = 13; c.strokeStyle = '#ff5a4a'; c.beginPath(); c.arc(x, y, 108, A(red[0] / max), A(red[1] / max)); c.stroke(); }
  c.fillStyle = '#e8edf8'; c.strokeStyle = '#e8edf8'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 25px "Baloo 2", system-ui'; for (let q = 0; q <= max + .01; q += step) { const a = A(q / max), co = Math.cos(a), si = Math.sin(a); c.lineWidth = 5; c.beginPath(); c.moveTo(x + co * 100, y + si * 100); c.lineTo(x + co * 116, y + si * 116); c.stroke(); if (q > .01 && q < max - .01) c.fillText(String(max > 900 ? q / 100 : q), x + co * 78, y + si * 78); }
  c.font = '800 46px "Baloo 2", system-ui'; c.fillStyle = '#fff'; c.fillText(val, x, y + 62); c.font = '700 23px "Baloo 2", system-ui'; c.fillStyle = '#9fb0cc'; c.fillText(label, x, y + 98);
  const a = A(v / max); c.strokeStyle = '#ff8a2a'; c.lineCap = 'round'; c.lineWidth = 9; c.beginPath(); c.moveTo(x - Math.cos(a) * 16, y - Math.sin(a) * 16); c.lineTo(x + Math.cos(a) * 94, y + Math.sin(a) * 94); c.stroke(); c.fillStyle = '#d9a441'; c.beginPath(); c.arc(x, y, 13, 0, 7); c.fill(); c.restore();
}
function dials(g, tank) {
  const agl = Math.max(0, g.P.y - RW.y - 1.5) * 3.28; dial(0, g.V * 1.94, 140, 'KNOTS', String(Math.round(g.V * 1.94)), [50, 78], 20, [0, 40]); dial(2, agl, 1600, 'FEET ×100', String(Math.round(agl)), null, 200);
  if (tank != null) dial(3, tank * 100, 100, 'WATER %', String(Math.round(tank * 100)), [50, 100], 20); else dial(3, g.thr * 100, 100, 'POWER %', String(Math.round(g.thr * 100)), null, 20); { const v = g.vy * 196; dial(4, v + 1500, 3000, 'CLIMB', (v > 30 ? '+' : '') + Math.round(v / 50) * 50, null, 5000); gx.save(); gx.restore(); }
  { const c = gx, x = 384, y = 128; c.save(); c.beginPath(); c.arc(x, y, 126, 0, 7); c.clip(); c.translate(x, y); c.rotate(-g.ph); const o = g.th * 270; let q = c.createLinearGradient(0, o - 200, 0, o); q.addColorStop(0, '#1c5fae'); q.addColorStop(1, '#6db8f0'); c.fillStyle = q; c.fillRect(-190, o - 400, 380, 400); q = c.createLinearGradient(0, o, 0, o + 150); q.addColorStop(0, '#a87440'); q.addColorStop(1, '#5a3a20'); c.fillStyle = q; c.fillRect(-190, o, 380, 400); c.fillStyle = '#fff'; c.fillRect(-190, o - 2.5, 380, 5); for (const k of [-2, -1, 1, 2]) c.fillRect(-(k % 2 ? 22 : 40), o - k * 27 - 1.5, k % 2 ? 44 : 80, 3); for (const a of [-60, -30, 0, 30, 60]) { c.save(); c.rotate(a * D2R); c.fillRect(-2.5, -122, 5, a ? 14 : 22); c.restore(); } c.restore(); c.strokeStyle = '#ffd84a'; c.lineWidth = 10; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 74, y); c.lineTo(x - 30, y); c.lineTo(x - 14, y + 16); c.moveTo(x + 74, y); c.lineTo(x + 30, y); c.lineTo(x + 14, y + 16); c.stroke(); c.fillStyle = '#ffd84a'; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); }
  GT.needsUpdate = true;
}

// ---------- missions ----------
function course() {                                          // rings along a smooth low-level route: beach, under the bridge, the bay, over the pass, the far cape, home
  const P = [[-330, 800, 60], [-660, 600, 42], [-920, 270, 28], [-990, -20, 25], [-990, BRIDGE.z, 25], [-960, -620, 34], [-800, -900, 60], [-430, -1040, 80], [-120, -1160, 55], [180, -1160, 60], [460, -1020, 90], [740, -920, 90], [1040, -830, 90], [1260, -560, 70], [1270, -100, 40], [1010, 260, 34], [600, 470, 32], [180, 560, 40]].map(([x, z, y]) => V(x, y, z)), c = new THREE.CatmullRomCurve3(P), n = 21, L = c.getLength(), S = Array.from({ length: 141 }, (_, i) => { const p = c.getPointAt(i / 140); let g = 0; for (const [a, b] of [[0, 0], [45, 0], [-45, 0], [0, 45], [0, -45]]) g = Math.max(g, ground(p.x + a, p.z + b)); p.y = Math.max(Math.abs(p.z - BRIDGE.z) < 130 && p.x < -900 ? 0 : 32, p.y, g + 32); if (Math.abs(p.z - BRIDGE.z) < 60 && p.x < -900) p.y = 24; return p; }), d = L / 140 * .24;
  for (let i = 1; i < 141; i++) S[i].y = Math.max(S[i].y, S[i - 1].y - d); for (let i = 139; i >= 0; i--) S[i].y = Math.max(S[i].y, S[i + 1].y - d); return Array.from({ length: n }, (_, i) => S[Math.round((i + .4) / n * 140)].toArray());
}
const tourY = z => glideY(z), MISSIONS = [
  { name: 'First Landing', sub: 'Follow the rings down', icon: 'land', col: '#7ef0a4', start: [0, glideY(2300), 2300], h: 0, V: 36, thr: .3, rings: [1900, 1450, 1000, 600, 260].map(z => [0, glideY(z), z]) },
  { name: 'Island Tour', sub: 'Take off, look around, land', icon: 'tour', col: '#ffd84a', start: [0, RW.y, -25], h: 0, V: 0, thr: 0, takeoff: true,
    rings: [[0, 62, -1230], [-330, 115, -1800], [-900, 150, -1750], [-1230, 165, -1050], [-1180, 165, -150], [-1050, 160, 750], [-640, 155, 1500], [-90, tourY(1950), 1950], [0, tourY(1300), 1300], [0, tourY(650), 650]] },
  { name: 'Ring Rush', sub: 'Race low, dive under the bridge', icon: 'rush', col: '#5fd8ff', start: [-60, 95, 1010], h: -.95, V: 46, thr: .62, rush: true, rings: course(), par: [120, 96, 84] },
  { name: 'Fire Flight', sub: 'Scoop up the sea, drop it on fires', icon: 'fire', col: '#ff7a5a', start: [-820, 120, 900], h: .5, V: 40, thr: .5, fires: true, rings: [], limit: 240 },
  { name: 'Storm Landing', sub: 'Dusk, rain and a strong crosswind', icon: 'storm', col: '#b89aff', start: [-260, glideY(2500) + 20, 2500], h: 4 * D2R, V: 37, thr: .34, wind: 6.5, storm: true, rings: [1900, 1300, 750, 320].map(z => [0, glideY(z), z]) }
];
const starsOf = i => store.get('plane-s' + i) || 0;
// four woods, well apart, that the fire can start in
const HOT = (() => { const o = [], all = W3.trees.flat(); for (let i = 0; i < all.length && o.length < 14; i++) { const [x, h, z] = all[(i * 397) % all.length]; if (h > 14 && h < 95 && Math.abs(x) > 260 && x > -480 && x < 1150 && z > -1300 && z < 260 && o.every(q => Math.hypot(q.x - x, q.z - z) > 330) && all.filter(q => Math.hypot(q[0] - x, q[2] - z) < 60).length > 9) o.push(V(x, h, z)); } return o; })();

// ---------- sound ----------
let eng = null; const music = new Ambience({ bpm: 104, root: 53, chords: [[0, 4, 7, 11], [5, 9, 12, 16], [9, 12, 16, 19], [7, 11, 14, 17]], pad: .045, pluck: .05, bass: .06, windVol: .02 });
function engineOn() {
  if (!AC || !master || AC.state !== 'running' || eng) return;
  const g = AC.createGain(), f = AC.createBiquadFilter(), am = AC.createGain(), lfo = AC.createOscillator(), lg = AC.createGain(), o = [[1, 'sawtooth', .5], [1.5, 'sawtooth', .22], [2.01, 'square', .16], [3, 'triangle', .3]].map(([k, ty, v]) => { const x = AC.createOscillator(), q = AC.createGain(); x.type = ty; q.gain.value = v; x.k = k; x.connect(q).connect(f); x.start(); return x; });
  const n = AC.createBufferSource(), nf = AC.createBiquadFilter(), ng = AC.createGain(); n.buffer = getNoise(); n.loop = true; nf.type = 'bandpass'; nf.frequency.value = 500; nf.Q.value = .5; ng.gain.value = 0; n.connect(nf).connect(ng).connect(master); n.start(); const cg = AC.createGain(), cf = AC.createBiquadFilter(); cf.type = 'lowpass'; cf.frequency.value = 420; cg.gain.value = .35; n.connect(cf).connect(cg).connect(am);
  f.type = 'lowpass'; f.Q.value = 1.2; g.gain.value = 0; lfo.type = 'sine'; lg.gain.value = .38; lfo.connect(lg).connect(am.gain); lfo.start(); f.connect(am).connect(g).connect(master); eng = { g, f, o, n, nf, ng, lfo };
}
function engineSet(thr, spd, wet) { if (!eng) return; const t = AC.currentTime, hz = 34 + thr * 40 + spd * .16; eng.g.gain.setTargetAtTime(.075 + thr * .1, t, .12); eng.f.frequency.setTargetAtTime(260 + thr * 900, t, .12); eng.o.forEach(x => x.frequency.setTargetAtTime(hz * x.k, t, .14)); eng.lfo.frequency.setTargetAtTime(hz / 3, t, .14); const w = clamp(spd / 60, 0, 1.2); eng.ng.gain.setTargetAtTime(w * w * .16 + (wet ? .05 : 0), t, .2); eng.nf.frequency.setTargetAtTime(260 + spd * 17, t, .2); }
function engineOff() { if (!eng) return; const e = eng; eng = null; try { e.g.gain.setTargetAtTime(0, AC.currentTime, .1); e.ng.gain.setTargetAtTime(0, AC.currentTime, .1); setTimeout(() => { e.o.forEach(x => x.stop()); e.n.stop(); e.lfo.stop(); }, 600); } catch (_) {} }
function say(s) { try { if (AC && AC.state === 'running' && window.speechSynthesis) { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(s); u.lang = 'en-US'; u.rate = 1.25; u.pitch = .7; speechSynthesis.speak(u); } } catch (_) {} }

// ---------- yoke from the phone's orientation (gravity only, so there's nothing to drift) ----------
const _n = V(0, 0, 0), _y = V(0, 0, 0), _r = V(0, 0, 0), _u = V(0, 0, 0), UP = V(0, 1, 0);
function readYoke(q) {
  _n.set(0, 1, 0).applyQuaternion(q);                 // out of the screen
  _y.set(0, 0, -1).applyQuaternion(q);                // the phone's long axis
  _r.crossVectors(UP, _n); if (_r.lengthSq() < .015) return null; _r.normalize(); _u.crossVectors(_n, _r);
  let s = _y.dot(_r), c = _y.dot(_u); if (s < 0) { s = -s; c = -c; }          // works whichever way round you hold it
  const left = _y.dot(_r) < 0;
  return { roll: -Math.atan2(c, s) * 1, tilt: Math.asin(clamp(_n.y, -1, 1)), left };
}

const _a = V(), _b = V(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), ZERO = V(0, 1, 0), hyp = Math.hypot;
const mmss = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
export const Plane = {
  id: 'plane', scene, camera, pad: 'yoke', swingOn: 1e9, music,
  howto: {
    title: 'Sky Pilot', color: '#5fb8ff', pose: 'yoke',
    phone: 'Hold sideways with both hands, like a yoke. Power = faster, Slow = slower / brakes.',
    lines: [
      'Hold the phone sideways with both hands, screen facing you, like a yoke.',
      'Turn it like a steering wheel to bank left and right.',
      'Push: lean the top away and the nose goes down. Pull: top towards you and you climb.',
      'Power speeds up. Slow slows down, and brakes on the ground.',
      'Landing: come in slow, then pull back gently just above the runway.'
    ]
  },
  touch: { tilt: 'yoke', b: [['a', 'Power'], ['c', 'Slow'], ['v', 'View']], left: ['c'], lines: ['Hold the phone sideways in both hands, like a steering wheel.', 'Turn it to bank. Tilt it towards you to climb, away to dive.', 'Hold Power to speed up and Slow to brake.', 'Five flights: land, tour, race, fight fires, beat the storm.'] },
  enter() {
    this.state = 'select'; this.sel = this.sel ?? 0; this.view = 0; this.yr = this.yp = 0; this.t = 0; this.demo = 2.2; this.time = 0;
    setRecenterHook(() => this.capture()); this.load(MISSIONS[0], true); this.select(0, 0);
  },
  begin() { audio(); this.capture(); music.level = 1; },
  exit() { setRecenterHook(null); engineOff(); music.stop && music.stop(); rain.visible = false; },
  capture() { const y = readYoke(inp.qRaw); this.tilt0 = y ? y.tilt : .7; },
  load(m, preview) {
    Object.assign(this, { m, P: V(...m.start), h: m.h, th: 0, ph: 0, V: m.V, thr: m.thr, vy: 0, on: !!m.takeoff, ri: 0, ringsHit: 0, called: {}, td: null, over: null, crashT: 0, bounce: 0, wasAir: !m.takeoff, stall: false, tip: '', roll: 0, lifted: false, time: 0, offT: 0, rec: [], recT: 0, surge: 0, tank: m.fires ? .5 : null, camP: null, sw: 0, swv: 0, swz: 0, swzv: 0, intro: preview ? 0 : 1.5, combo: 0, rArm: -1 });
    if (m.takeoff) this.P.y = RW.y + 1.5; else this.vy = m.rush || m.fires ? 0 : -this.V * Math.tan(GS);
    rings.forEach((r, i) => { const p = m.rings[i]; r.visible = !!p && !preview; if (!p) return; r.position.set(...p); const last = i === m.rings.length - 1, nx = last ? (m.rush ? V(...p).multiplyScalar(2).sub(V(...m.rings[i - 1])) : V(0, RW.y, RW.aim)) : V(...m.rings[i + 1]), pv = V(...(m.rings[i - 1] || m.start)); r.lookAt(nx.sub(pv).normalize().multiplyScalar(50).add(r.position)); });
    W3.weather(!!m.storm); rain.visible = !!m.storm && !preview; blaze.visible = !!m.fires && !preview; if (m.fires) { const L = HOT.slice().sort(() => Math.random() - .5).slice(0, FN); this.fires = L.map((p, i) => { fireU.at.value[i].copy(p); fireU.lv.value[i] = 1; return { p, lv: 1, i }; }); }
    veil.visible = false; fire.clear(); smoke.clear();
  },
  start(i) { this.load(MISSIONS[i]); this.mi = i; this.state = 'fly'; this.view = 0; this.capture(); engineOn(); music.level = .4; sfx.beep(true); const m = MISSIONS[i]; say(m.takeoff ? 'Cleared for take off' : m.rush ? 'Course is clear. Go go go' : m.fires ? 'Fire crew, scoop up some water' : 'Cleared to land'); },
  press(k) {
    if (k === 'b') { if (this.state === 'fly' || this.state === 'replay') { this.state = 'select'; engineOff(); music.level = 1; this.load(MISSIONS[0], true); this.select(0, 0); } else go(games.menu); return; }
    if (this.state === 'select' && k === 'a') { this.start(this.sel); return; }
    if (this.state === 'replay' && k === 'a' && this.t > .5) { this.endReplay(); return; }
    if (this.state === 'over' && k === 'a' && this.t > .8) { this.start(this.over.next); return; }
    if (k === 'v') { this.view = 1 - this.view; this.camP = null; }
  },
  onKey(k) { if (k === 'v') this.press('v'); },
  readInput(dt) {
    let r, p;
    if (inp.mode === 'mouse') { r = clamp((inp.x / view.W - .5) * 2.2, -1, 1) * .9; p = clamp((inp.y / view.H - .5) * 2.2, -1, 1) * .5; this.pw = inp.a; this.sl = inp.jy < -.3 || inp.c; }
    else { const y = readYoke(inp.q); if (!y) return; r = y.roll; p = this.tilt0 - y.tilt; this.pw = inp.a; this.sl = inp.c; }
    const dz = (v, d) => Math.sign(v) * Math.max(0, Math.abs(v) - d);
    this.rawR = r; this.rawP = p;
    this.yr = clamp(dz(r, .03), -1.1, 1.1); this.yp = clamp(dz(p, .025), -.6, .6);
  },
  // the start screen: the little plane loops round the island while you choose
  select(dt, t) {
    if (inp.mode === 'mouse') { const i = this.cards().findIndex(c => inp.x > c.x && inp.x < c.x + c.w); if (i >= 0 && i !== this.sel) { this.sel = i; if (dt) sfx.blip(); } }
    else if (dt) { const f = clamp((this.rawR || 0) / .2 + 2, 0, 4), s = Math.round(f); if (s !== this.sel && Math.abs(f - this.sel) > .62) { this.sel = s; sfx.blip(); buzz(12); } }
    const w = .045; this.demo += dt * w; const a = this.demo, R = 950; this.P.set(100 + Math.cos(a) * R, 150 + Math.sin(a * 3) * 25, -350 + Math.sin(a) * R); this.h = Math.atan2(-Math.sin(a), -Math.cos(a)); this.ph = lerp(this.ph, .24 + Math.sin(t * .5) * .1, .05); this.th = Math.sin(t * .7) * .03; this.V = 43; this.thr = .5;
    const o = Math.sin(t * .11) * .7 + 2.75; _a.set(Math.sin(this.h + o) * 13, 2.6 + Math.sin(t * .17) * 1.4, -Math.cos(this.h + o) * 13); camera.position.copy(this.P).add(_a); craft.quaternion.setFromEuler(_e.set(this.th, -this.h, -this.ph, 'YXZ')); craft.position.copy(this.P); camera.lookAt(_b.copy(this.P).addScaledVector(ZERO, -1.4)); pit.visible = false; craft.visible = true; prop.rotation.z += dt * 31; disc.visible = true;
  },
  update(dt, t) {
    this.t += dt; this.readInput(dt); music.update(); shock.update(dt); fire.update(dt); smoke.update(dt); stripe.offset.x = t * .12; let live = this.state === 'fly';
    if (this.state === 'select') { this.select(dt, t); W3.update(dt, t, this.P); return; }
    if (this.state === 'replay') { this.replay(dt, t); W3.update(dt, t, craft.position); return; }
    if (this.state === 'fly') { this.time += dt; this.fly(dt, t); if (this.state === 'fly') this.jobs(dt, t); this.record(dt); }
    if (this.state === 'crash') { this.crashT += dt; this.V *= Math.exp(-dt * 3); if (this.crashT < 1.2 && Math.random() < dt * 40) { if (!this.wetCrash) fire.spawn(this.P, 3, ['#ff8a2a', '#ffd84a', '#ff4a1a'], 9, 1.1, 2, .9); smoke.spawn(this.P, 2, this.wetCrash ? ['#dff0fa', '#ffffff'] : ['#333338', '#55555c'], 6, 1.6, 5, 2); } if (this.crashT > 2.2) this.finish(); }
    if (this.state === 'win') { this.V = lerp(this.V, 44, dt); this.th = lerp(this.th, .16, dt * 1.5); this.ph = lerp(this.ph, .35, dt); this.h += dt * .05; const c = Math.cos(this.th) * this.V * dt; this.P.x += Math.sin(this.h) * c; this.P.z -= Math.cos(this.h) * c; this.P.y += Math.sin(this.th) * this.V * dt; if (this.t > 3.2) this.finish(); }
    if (live || eng) engineSet(this.state === 'fly' || this.state === 'win' ? this.thr : 0, this.V, this.m.storm); this.pose(dt, t); W3.update(dt, t, this.P);
  },
  fly(dt, t) {
    const m = this.m, P = this.P; if (!eng) engineOn();
    if (this.pw) this.thr = Math.min(1, this.thr + dt * .45); if (this.sl) this.thr = Math.max(0, this.thr - dt * .6);
    const gust = m.storm ? Math.sin(t * 1.3) * .5 + Math.sin(t * 3.1 + 1) * .3 + Math.sin(t * 7.3) * .2 : 0;
    const agl = P.y - 1.5 - Math.max(this.surf(P.x, P.z), 0); this.agl = agl;
    if (this.on) {                                         // rolling on the wheels
      const onRw = Math.abs(P.x) < RW.half + 1 && P.z < 6 && P.z > -RW.len - 4;
      this.V = Math.max(0, this.V + (this.thr * 9 - .0021 * this.V * this.V - (onRw ? .25 : 2.6) - (this.sl ? 6.5 : 0)) * dt); if (this.V < .05 && this.thr < .05) this.V = 0;
      this.h += this.yr * dt * .32 * clamp(this.V / 9, 0, 1); this.ph = lerp(this.ph, this.yr * .05, 1 - Math.exp(-dt * 6));
      const lift = clamp((this.V - 18) / 9, 0, 1); this.th = lerp(this.th, Math.max(0, this.yp) * .8 * lift, 1 - Math.exp(-dt * 3)); this.vy = 0;
      P.x += Math.sin(this.h) * this.V * dt; P.z -= Math.cos(this.h) * this.V * dt; P.y = Math.max(this.surf(P.x, P.z), 0) + 1.5; this.roll += this.V * dt;
      if (this.V > 4 && Math.random() < dt * this.V * (onRw ? .15 : .8)) buzz(onRw ? 6 : 25);
      if (!onRw && !this.td?.off && this.V > 3) { if (this.td) this.td.off = true; else this.offT = (this.offT || 0) + dt; }
      if (this.surf(P.x, P.z) < 1) { this.crash('Into the water'); return; }
      if (this.th > .055 && this.V > 26 && (!this.td || this.thr > .6)) { this.on = false; this.vy = 1.5; this.td = null; this.wasAir = true; if (m.takeoff && !this.lifted) { this.lifted = true; pop(view.W / 2, view.H * .35, 'Airborne!', '#7ef0a4', 60); sfx.cheer(); } }
      if (this.td && this.V < 2.5) { this.finish(); return; }
    } else {
      this.ph = lerp(this.ph, clamp(this.yr * 1.05, -.95, .95) + gust * .1, 1 - Math.exp(-dt * 3.2));
      const need = .105 * (30 / Math.max(this.V, 12)) ** 2 - .03;                 // nose-up angle for level flight at this speed
      this.stall = this.V < 20.5; if (this.stall && Math.random() < dt * 8) buzz(40);
      const thT = clamp(this.yp * .95 + Math.min(need, .15) - .05 * clamp(1 - this.thr / .26, 0, 1), -.5, .5) - (this.stall ? .28 : 0);
      this.th = lerp(this.th, thT, 1 - Math.exp(-dt * 2.6));
      const gam = this.th - need, bankLoss = (1 - Math.cos(this.ph)) * 3;
      let vyT = this.V * Math.sin(gam) - bankLoss + gust * .8; if (agl < 7 && vyT < 0) vyT *= lerp(.5, 1, agl / 7);      // ground effect cushions you
      this.vy = lerp(this.vy, vyT, 1 - Math.exp(-dt * 3));
      this.V = clamp(this.V + (this.thr * 9 - .0021 * this.V * this.V - 9.8 * this.vy / Math.max(this.V, 12) - (this.sl ? 1.8 : 0)) * dt, 8, 75);
      this.h += 9.8 * Math.tan(this.ph) / Math.max(this.V, 18) * 1.15 * dt;
      P.x += Math.sin(this.h) * this.V * dt + (m.wind || 0) * (1 + gust * .4) * dt * clamp(agl / 25, .25, 1); P.z -= Math.cos(this.h) * this.V * dt; P.y += this.vy * dt;
      this.checkRing(); if (P.y - 1.5 <= Math.max(this.surf(P.x, P.z), 0)) this.contact(); else if (P.y > 700) P.y = 700;
      if ((m.rush || m.fires) && this.state === 'fly') { const x = P.x + Math.sin(this.h) * this.V * 1.3, z = P.z - Math.cos(this.h) * this.V * 1.3, g = Math.max(ground(x, z), ground(P.x, P.z)), low = g + 13 - P.y; this.up = g > 6 && low > 0; if (this.up) { this.vy = lerp(this.vy, clamp(low * 1.1, 3, 24), 1 - Math.exp(-dt * 6)); this.th = lerp(this.th, .32, dt * 3); this.ph *= Math.exp(-dt * 2); } }      // the hillside pushes you up before you meet it
      if (Math.hypot(P.x, P.z) > 4300) { this.h += dt * .8; this.tip = 'Turning you back to the island'; }
      if (this.vy < 0 && Math.abs(P.x) < 60 && P.z < 300) for (const c of [30, 20, 10]) if (agl < c && agl > c - 6 && !this.called[c]) { this.called[c] = 1; say(String({ 30: 'thirty', 20: 'twenty', 10: 'ten' }[c])); if (c === 10) buzz(25); }
    }
    this.advise();
  },
  surf(x, z) { return Math.abs(x) < RW.half + 1 && z < 6 && z > -RW.len - 4 ? RW.y : ground(x, z); },
  // ---- jobs besides flying: the race clock, scooping and dropping water ----
  jobs(dt, t) {
    if (this.surge > 0 && !this.on) { this.surge -= dt; this.V = Math.min(this.V + dt * 9, 62); }
    const m = this.m; if (!m.fires) return; const P = this.P, sea = ground(P.x, P.z) < -1.5; this.scoop = sea && P.y < 11;
    if (this.scoop) { if (this.tank < 1) { const was = this.tank; this.tank = Math.min(1, this.tank + dt * .42); if (Math.floor(was * 8) !== Math.floor(this.tank * 8)) { tone(420 + this.tank * 500, .07, { vol: .16 }); buzz(18); } if (this.tank === 1) { pop(view.W / 2, view.H * .34, 'Tank full!', '#7ee0ff', 60); sfx.beep(true); } } smoke.spawn(_a.set(P.x - Math.sin(this.h) * 3, .6, P.z + Math.cos(this.h) * 3), 3, ['#ffffff', '#cfeaf6'], 7, .45, -12, .7); if (Math.random() < dt * 5) noise(.2, { f: 1400, vol: .12 }); }
    const near = this.fires.filter(f => f.lv > 0).sort((a, b) => hyp(a.p.x - P.x, a.p.z - P.z) - hyp(b.p.x - P.x, b.p.z - P.z))[0]; this.near = near;
    if (this.drop > 0) { this.drop -= dt; for (let i = 0; i < 3; i++) smoke.spawn(_a.set(P.x + rand(-2, 2), P.y - 2, P.z + rand(-2, 2)), 2, ['#8ad8ff', '#d8f4ff', '#ffffff'], 6, .8, -22, 2.2); }
    if (near && this.tank >= .45 && !(this.drop > 0)) { const lead = clamp((P.y - near.p.y) / 60, 0, 1.6) * this.V * .5, dx = P.x + Math.sin(this.h) * lead - near.p.x, dz = P.z - Math.cos(this.h) * lead - near.p.z, up = P.y - near.p.y; if (hyp(dx, dz) < 62 && up < 150) { this.tank = Math.max(0, this.tank - .5); this.drop = .7; near.out = .9; noise(.9, { f: 900, f2: 300, vol: .4 }); buzz(120); fx.hit(.4, { stop: 0 }); } }
    for (const f of this.fires) { if (f.out > 0) { f.out -= dt; if (f.out <= 0) { f.lv = 0; this.ringsHit++; pop(view.W / 2, view.H * .3, this.fires.some(q => q.lv > 0) ? 'Fire out! +300' : 'All fires out!', '#7ef0a4', 64); sfx.cheer(); smoke.spawn(_a.copy(f.p).setY(f.p.y + 10), 40, ['#ffffff', '#dfe8ee'], 16, 3, 6, 2.4); } } const k = f.out > 0 ? .55 : f.lv; fireU.lv.value[f.i] = lerp(fireU.lv.value[f.i], k, 1 - Math.exp(-dt * 2.4)); }
    if (this.fires.every(f => f.lv <= 0) && !(this.drop > 0)) this.win(); else if (this.time > m.limit) this.win();
  },
  win() { this.state = 'win'; this.t = 0; this.view = 1; this.camP = null; veil.visible = false; if (!this.m.fires || this.ringsHit === FN) { sfx.cheer(); for (let i = 0; i < 4; i++) fire.spawn(_a.copy(this.P).addScaledVector(_b.set(Math.sin(this.h), 0, -Math.cos(this.h)), 30 + i * 12), 30, ['#ffd84a', '#ff4d7a', '#4db8ff', '#7ef0a4'], 14, .7, -4, 2); } },
  target() { const m = this.m; if (m.fires) { if (this.tank < .45) { if (!this.seaP || this.seaT !== Math.floor(this.time * 2)) { this.seaT = Math.floor(this.time * 2); let b = 1e9; for (let i = 0; i < 24; i++) for (const r of [120, 260, 420, 640, 900]) { const a = i / 24 * 6.2832, x = this.P.x + Math.sin(this.h + a) * r, z = this.P.z - Math.cos(this.h + a) * r, c = r + Math.min(a, 6.2832 - a) * 130; if (c < b && ground(x, z) < -6) { b = c; this.seaP = V(x, 4, z); } } } return this.seaP || V(-900, 4, 600); } return this.near ? this.near.p : V(0, 60, 0); } return this.ri < m.rings.length ? rings[this.ri].position : _tgt; },
  checkRing() {
    const r = rings[this.ri]; if (!r || !r.visible || this.ri >= this.m.rings.length) return; const rush = this.m.rush;
    const n = _n.set(0, 0, 1).applyQuaternion(r.quaternion), d = _y.copy(this.P).sub(r.position), k = d.dot(n);
    if (k < 0) { this.rArm = this.ri; return; }
    if (d.addScaledVector(n, -k).length() < 25 && this.rArm === this.ri && k < 40) { this.ringsHit++; this.combo++; const f = rush ? 660 * Math.pow(2, Math.min(this.combo, 12) / 12) : 880; tone(f, .12, { vol: .25 }); tone(f * 1.5, .2, { vol: .25, delay: .08 }); buzz(35); pop(view.W / 2, view.H * .32, rush ? (this.combo > 2 ? 'x' + this.combo : 'Whoosh!') : '+100', '#ffd84a', 54); fx.hit(.3, { stop: 0 }); shock.spawn(r.position, { color: 0xffd84a, r: 48, d: .5, quat: r.quaternion }); if (rush) { this.surge = 1; noise(.5, { f: 500, f2: 2600, vol: .3 }); } }
    else if (this.rArm === this.ri || k < 400 && rush && this.ri === 0) { this.combo = 0; pop(view.W / 2, view.H * .32, 'Missed ring', '#ffb0a0', 36); if (rush) this.time += 2; } else return;
    r.visible = false; this.ri++; if (rush && this.ri >= this.m.rings.length) this.win();
  },
  contact() {
    const P = this.P, g = this.surf(P.x, P.z), vs = -this.vy, bank = Math.abs(this.ph), onRw = g === RW.y && Math.abs(P.x) < RW.half + 1 && P.z < 6 && P.z > -RW.len;
    if (g < .5 && this.m.fires && vs < 9 && bank < .7) { P.y = Math.max(P.y, 1.6); this.vy = Math.max(1.2, vs * .3); this.th = Math.max(this.th, .03); this.V *= .985; smoke.spawn(P, 6, ['#ffffff', '#cfeaf6'], 8, .6, -14, .8); return; }      // floats kiss the water
    if (this.m.rush || this.m.fires) { P.y = g + 3; this.vy = 13; this.V = Math.max(26, this.V * .75); this.th = .3; this.ph *= .3; this.combo = 0; if (this.m.rush) this.time += 2; fx.hit(1, { dir: [0, -1], stop: .04 }); buzz(200); noise(.3, { f: 300, vol: .6 }); this.puff(P, g, 14); pop(view.W / 2, view.H * .34, 'Bump! Pull up', '#ff9a6a', 60); return; }
    if (g < .5) return this.crash('Splash!'); if (vs > 6.2) return this.crash('Too hard: pull up gently before touching down'); if (bank > .42) return this.crash('Wing strike: level the wings before touching down'); if (!onRw && (Math.abs(ground(P.x + 8, P.z) - ground(P.x - 8, P.z)) > 4 || g > 60 || this.m.rush || this.m.fires)) return this.crash('Into the hillside'); if (this.th < -.12) return this.crash('Nose first: pull up before touching down');
    P.y = g + 1.5;
    const q = vs < 1 ? ['Butter!', '#7ef0a4'] : vs < 2 ? ['Smooth', '#7ef0a4'] : vs < 3.4 ? ['Firm', '#ffd84a'] : ['Hard bounce', '#ff9a6a'];
    if (!this.td) { this.td = { vs, x: Math.abs(P.x), z: P.z, on: onRw, spd: this.V, bounces: 0, i: this.rec.length }; if (onRw && vs < 3.4) fx.slow(.45, .5); } else { this.td.vs = Math.max(this.td.vs, vs); this.td.bounces++; }
    fx.hit(clamp(vs / 3, .2, 1.3), { dir: [0, -1], stop: 0 }); buzz(40 + vs * 50); noise(.35, { f: 2600, q: 2, vol: .4 }); noise(.2, { f: 200, vol: .6 }); this.puff(P, g, 10);
    pop(view.W / 2, view.H * .34, onRw ? q[0] : 'Off the runway', onRw ? q[1] : '#ff9a6a', 64);
    if (vs > 3.4 && this.td.bounces < 2) this.vy = vs * .45; else { this.on = true; this.vy = 0; if (vs < 1.2 && onRw) sfx.cheer(); }
  },
  puff(P, g, n) { for (const s of [-1, 1]) smoke.spawn(_a.set(P.x + s * 1.1, g + .2, P.z), n, ['#e4e4e8', '#b8b8c0'], 2.6, .4, .6, 1.1); },
  crash(why) { if (this.state !== 'fly') return; this.state = 'crash'; this.why = why; this.crashT = 0; this.view = 1; engineOff(); sfx.boom(); buzz(500); fx.hit(1.6, { stop: .12 }); this.wetCrash = why === 'Splash!' || why === 'Into the water'; if (this.wetCrash) smoke.spawn(this.P, 60, ['#dff0fa', '#ffffff'], 14, .8, -12, 1.6); else fire.spawn(this.P, 60, ['#ff8a2a', '#ffd84a', '#ff4a1a', '#ffffff'], 16, 1.3, -3, 1.4); },
  // ---- the last seconds of every landing, seen from the grass beside the runway ----
  record(dt) { this.recT += dt; if (this.recT < 1 / 30) return; this.recT = 0; const P = this.P; this.rec.push([P.x, P.y, P.z, this.th, this.h, this.ph]); if (!this.td && this.rec.length > 200) this.rec.shift(); },
  startReplay() { const T = this.td, i0 = Math.max(0, T.i - 78); this.state = 'replay'; this.t = 0; this.rp = i0; this.rEnd = Math.min(this.rec.length - 1, T.i + 75); this.rTd = T.i; this.rPuff = false; engineOff(); this.rCam = V(T.x * 0 + (this.P.x > 0 ? -27 : 27), RW.y + 2.1, T.z - 32); rain.visible = false; },
  replay(dt, t) {
    const near = Math.abs(this.rp - this.rTd) < 22 ? .4 : 1; this.rp += dt * 30 * near; const i = Math.min(this.rEnd - 1, Math.floor(this.rp)), k = clamp(this.rp - i, 0, 1), a = this.rec[i], b = this.rec[i + 1] || a, L = q => lerp(a[q], b[q], k); craft.visible = true; pit.visible = false; craft.position.set(L(0), L(1), L(2)); craft.quaternion.setFromEuler(_e.set(L(3), -L(4), -L(5), 'YXZ')); prop.rotation.z += dt * 24; if (!this.rPuff && this.rp >= this.rTd) { this.rPuff = true; this.puff(craft.position, RW.y, 26); noise(.4, { f: 2600, q: 2, vol: .35 }); }
    camera.position.copy(this.rCam); camera.lookAt(_a.copy(craft.position).addScaledVector(ZERO, .3)); this.setFov(clamp(2 * Math.atan(9 / Math.max(12, camera.position.distanceTo(craft.position))) / D2R, 9, 46)); if (this.rp >= this.rEnd - 1) this.endReplay();
  },
  endReplay() { this.setFov(62); this.finish(true); },
  setFov(f) { const k = this.fov0 && camera.fov > this.fovSet ? camera.fov / this.fovSet : 1; if (Math.abs(camera.fov - f) < .05) return; camera.fov = f; camera.updateProjectionMatrix(); },
  finish(shown) {
    const T = this.td, m = this.m, r = this.ringsHit * 100; let s = r, lines = [], title, ok = false, max = 1, next = this.mi;
    if (this.state !== 'crash' && T && T.on && !shown && this.rec.length > T.i + 20) { this.startReplay(); return; }
    if (this.state === 'crash') { title = 'Crashed'; lines = [s + ' points', this.why, m.fires ? this.ringsHit + ' of ' + FN + ' fires out' : this.ringsHit + ' of ' + m.rings.length + ' rings']; max = 1e9; }
    else if (m.rush) { const tm = this.time, miss = m.rings.length - this.ringsHit; s = r + Math.max(0, Math.round((150 - tm) * 20)); ok = true; title = miss === 0 && tm < m.par[2] ? 'Perfect run!' : tm < m.par[1] ? 'Great run' : 'Course complete'; const bt = store.get('plane-t'); if (!bt || tm < bt) store.set('plane-t', Math.round(tm * 10) / 10); lines = [mmss(tm) + '.' + Math.floor(tm * 10 % 10), this.ringsHit + ' of ' + m.rings.length + ' rings' + (bt ? ' · best ' + mmss(bt) + '.' + Math.floor(bt * 10 % 10) : '')]; this.stars = 1 + (tm < m.par[1] && miss < 5) + (tm < m.par[2] && miss < 2); }
    else if (m.fires) { ok = this.ringsHit === FN; const left = Math.max(0, m.limit - this.time); s = this.ringsHit * 300 + Math.round(ok ? left * 8 : 0); title = ok ? 'All fires out: bravo!' : 'Out of time'; lines = [s.toLocaleString() + ' points', this.ringsHit + ' of ' + FN + ' fires out' + (ok ? ' · ' + mmss(left) + ' to spare' : '')]; this.stars = ok ? 1 + (left > 60) + (left > 110) : 0; }
    else {
      const soft = Math.round(clamp(1 - (T.vs - .6) / 4.5, 0, 1) * 500), cen = T.on ? Math.round(clamp(1 - T.x / 16, 0, 1) * 300) : 0, zone = T.on ? Math.round(clamp(1 - Math.max(0, Math.abs(T.z - RW.aim) - 40) / 300, 0, 1) * 200) : 0;
      s += (T.on ? 500 : 100) + soft + cen + zone - T.bounces * 60 - (T.off ? 150 : 0) + (m.storm ? 400 : 0); s = Math.max(0, s); ok = T.on; max = m.rings.length * 100 + 1500 + (m.storm ? 400 : 0); this.stars = ok ? 1 + (s / max > .68) + (s / max > .85) : 0;
      title = !T.on ? 'Down, but off the runway' : soft + cen + zone > 850 ? 'Perfect landing!' : soft + cen + zone > 600 ? 'Great landing' : 'You made it';
      lines = [s.toLocaleString() + ' points', 'Touchdown ' + T.vs.toFixed(1) + ' m/s · ' + Math.round(T.x) + ' m off centre', this.ringsHit + ' of ' + m.rings.length + ' rings']; ok && sfx.cheer();
    }
    if (this.state === 'crash') this.stars = 0; if (this.stars > starsOf(this.mi)) store.set('plane-s' + this.mi, this.stars); if (ok && this.mi < 4) { next = this.mi + 1; lines.push('Next: ' + MISSIONS[next].name); }
    const key = this.mi ? 'plane-b' + this.mi : 'plane-b0', best = s > (store.get(key) || 0); if (best) store.set(key, s); if (s > store.get('plane')) store.set('plane', s); this.state = 'over'; this.t = 0; engineOff(); music.level = 1; this.over = { title, lines, best: best && ok, next }; this.camP = null; this.view = 1; veil.visible = false;
  },
  // one short instruction at a time
  advise() {
    const P = this.P, d = P.z - RW.aim, near = Math.abs(P.x) < 320 && P.z > -100 && P.z < 2400 && Math.cos(this.h) > .7 && !this.on && !this.m.rush && !this.m.fires, off = P.y - glideY(P.z);
    this.final = near; papi.forEach((m, i) => { const a = Math.atan2(P.y - RW.y, Math.max(1, d)) / D2R; m.material.color.set(a > [4.5, 3.9, 3.3, 2.7][3 - i] ? 0xffffff : 0xff2a1a); });
    let s = '';
    if (this.on && !this.td) s = this.V < 26 ? 'Hold Power to speed up' : 'Now pull back gently to lift off';
    else if (this.td && this.on) s = this.V > 3 ? 'Hold Slow to brake' : '';
    else if (this.stall) s = 'Too slow! Push down and add Power';
    else if (this.up) s = 'Pull up!'; else if (this.m.fires) s = this.scoop && this.tank < 1 ? 'Scooping… stay low' : this.tank < .45 ? (P.y < 45 ? 'Skim the water to fill up' : 'Fly down to the sea') : this.time < 25 || !this.ringsHit ? 'Fly over the smoke: the water drops itself' : '';
    else if (this.m.rush) s = this.time < 7 ? 'Turn to bank, then pull to turn tighter' : '';
    else if (near && this.agl < 14 && P.z < 60) s = this.agl < 7 ? 'Pull back gently…' : 'Get ready to pull';
    else if (near && this.V > 41 && P.z < 1500) s = 'Too fast: hold Slow';
    else if (near && this.V < 26) s = 'A little more Power';
    else if (near && off < -14) s = 'Too low: pull up a bit'; else if (near && off > 28) s = 'Too high: push down a bit';
    else if (P.z < -100 && !this.on && this.ri >= this.m.rings.length && Math.cos(this.h) > .7) s = 'Past the runway: turn around and try again';
    this.tip = s;
  },
  pose(dt, t) {
    const q = craft.quaternion.setFromEuler(_e.set(this.th, -this.h, -this.ph, 'YXZ')), spin = this.state === 'fly' || this.state === 'win' ? 9 + this.thr * 30 : 0; craft.position.copy(this.P); prop.rotation.z += dt * spin; disc.visible = pdisc.visible = spin > 12; discM.uniforms.o.value = .16 + this.thr * .16; lamp.material.opacity = this.m.storm ? 1 : .5;
    this.intro = Math.max(0, this.intro - dt); const out = this.view === 1 || this.intro > 0;
    // the yoke in the cockpit mirrors your hands
    yoke.position.copy(YB); yoke.position.z -= clamp(this.rawP || 0, -.6, .6) * -.14; yoke.rotation.z = -clamp(this.rawR || 0, -1.5, 1.5);
    if (!out) {
      craft.visible = false; pit.visible = true; camera.position.copy(this.P).add(_u.set(0, .75, -.2).applyQuaternion(q)); camera.quaternion.copy(q); camera.quaternion.multiply(_q.setFromEuler(_e.set(-.012, -this.ph * .05, 0, 'YXZ')));
      const v = this.on ? this.V * .0002 : .0012 * (this.stall ? 6 : 1); const jx = Math.sin(t * 61) * v * 2, jy = Math.sin(t * 73) * v * 3; camera.position.x += jx; camera.position.y += jy; this.camP = null;
      const ax = this.on ? 0 : -this.yr * .05 + this.ph * .02, vb = this.on ? this.V * .00004 : this.stall ? .0012 : .00016 + this.thr * .00012; pit.position.set((Math.sin(t * 57) * vb + ax * .1) * PS, (.045 + Math.sin(t * 71) * vb + clamp(this.vy, -8, 8) * .0006) * PS, 0); pit.rotation.set(this.yp * .012, 0, -this.yr * .012);
      this.swv += (-(this.sw - this.ph * .0) * 38 - this.swv * 1.6 + (this.yr - (this.yr0 || 0)) / Math.max(dt, .004) * -.12) * dt; this.yr0 = this.yr; this.sw += this.swv * dt; this.swzv += (-(this.swz) * 38 - this.swzv * 1.6 + (this.yp - (this.yp0 || 0)) / Math.max(dt, .004) * .15) * dt; this.yp0 = this.yp; this.swz += this.swzv * dt; charm.rotation.set(clamp(-this.th * .8 + this.swz, -1, 1), Math.sin(t * .6) * .5, clamp(this.sw + this.ph * .15, -1.2, 1.2)); lever.position.y = -.31 + (this.thr - .5) * .075;
      arms.forEach((m, i) => { const s = i ? 1 : -1; _a.set(s * .226, .025, .073); yoke.updateMatrix(); _a.applyMatrix4(yoke.matrix); _b.set(s * .36, -.72, -.06).sub(_a); m.position.copy(_a); m.quaternion.setFromUnitVectors(ZERO, _b.normalize()); }); if ((this.gk = (this.gk || 0) + 1) % (quality.high ? 3 : 8) === 1) dials(this, this.m.fires ? this.tank : null);
    } else {
      craft.visible = this.state !== 'crash' || this.crashT < .1; pit.visible = false; const io = this.view ? 0 : this.intro, win = this.state === 'win' || this.state === 'over', A = this.h + (win ? this.t * .25 + .5 : io * 1.1), D = win ? 17 : 15 - io * 4;
      const want = _b.copy(this.P).add(_a.set(Math.sin(A) * -D, 4.4 - this.th * 6 - io * 1.6, Math.cos(A) * D)); want.y = Math.max(want.y, Math.max(0, ground(want.x, want.z)) + 2.5);
      this.camP = this.camP && !io ? this.camP.lerp(want, 1 - Math.exp(-dt * (this.V > 30 ? 9 : 6))) : want.clone(); camera.position.copy(this.camP); camera.lookAt(this.P.x + Math.sin(this.h) * 12 * (win || io ? 0 : 1), this.P.y + 1, this.P.z - Math.cos(this.h) * 12 * (win || io ? 0 : 1)); camera.rotateZ(-this.ph * .25);
    }
    rings.forEach((r, i) => { if (!r.visible) return; const on = i === this.ri; r.material.color.set(on ? 0xffffff : 0x7ac8ff); r.material.opacity = on ? 1 : i < this.ri + 4 ? .4 : .16; r.scale.setScalar(on ? 1 + Math.sin(t * 4) * .03 : 1); }); const cur = rings[this.ri]; veil.visible = this.state === 'fly' && !!cur && cur.visible; if (veil.visible) { veil.position.copy(cur.position); veil.quaternion.copy(cur.quaternion); }
    if (rain.visible) { const a = rainG.attributes.position; rainP.forEach((p, i) => { p.z += dt * (10 + this.V * .5); p.y -= dt * 7; if (p.z > 0 || p.y < -6) p.set(rand(-8, 8), rand(-4, 6), -14); a.setXYZ(i * 2, p.x, p.y, p.z); a.setXYZ(i * 2 + 1, p.x, p.y + .12, p.z - .5); }); a.needsUpdate = true; }
  },
  cards() { const { W, H } = view, n = 5, g = W * .012, w = Math.min(W * .176, H * .36), x0 = (W - w * n - g * (n - 1)) / 2; return MISSIONS.map((m, i) => ({ x: x0 + i * (w + g), y: H * .52, w, h: H * .32 })); },
  icon(k, x, y, s, col) {
    const c = ctx; c.save(); c.translate(x, y); c.strokeStyle = c.fillStyle = col; c.lineWidth = s * .11; c.lineCap = c.lineJoin = 'round'; const L = (...p) => { c.beginPath(); p.forEach(([a, b], i) => i ? c.lineTo(a * s, b * s) : c.moveTo(a * s, b * s)); c.stroke(); };
    if (k === 'land') { L([-.6, -.45], [.35, .22]); L([.35, .22], [.12, -.1]); L([.35, .22], [-.02, .24]); L([-.75, .55], [.75, .55]); } else if (k === 'tour') { c.beginPath(); c.arc(0, 0, s * .6, .5, 5.9); c.stroke(); L([.5, -.62], [.56, -.24], [.2, -.2]); c.beginPath(); c.arc(0, 0, s * .17, 0, 7); c.fill(); } else if (k === 'rush') { for (const [a, r] of [[-.42, .28], [.02, .42], [.5, .58]]) { c.beginPath(); c.ellipse(a * s, 0, r * s * .42, r * s, 0, 0, 7); c.stroke(); } } else if (k === 'fire') { c.beginPath(); c.moveTo(0, -s * .72); c.bezierCurveTo(s * .2, -s * .3, s * .58, -s * .1, s * .5, s * .3); c.bezierCurveTo(s * .42, s * .72, -s * .42, s * .72, -s * .5, s * .28); c.bezierCurveTo(-s * .54, 0, -s * .3, -s * .1, -s * .26, -s * .32); c.bezierCurveTo(-s * .1, -s * .2, -s * .02, -s * .4, 0, -s * .72); c.fill(); } else { c.beginPath(); c.arc(-s * .25, -s * .12, s * .32, 0, 7); c.arc(s * .2, -s * .25, s * .38, 0, 7); c.arc(s * .45, 0, s * .25, 0, 7); c.fill(); c.fillRect(-s * .3, -s * .1, s * .8, s * .32); L([.12, .3], [-.06, .55], [.14, .55], [-.04, .84]); } c.restore();
  },
  starRow(x, y, s, n) { for (let i = 0; i < 3; i++) { ctx.save(); ctx.translate(x + (i - 1) * s * 2.3, y); ctx.fillStyle = i < n ? '#ffd84a' : 'rgba(255,255,255,.2)'; ctx.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, r = k % 2 ? s * .45 : s; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.fill(); ctx.restore(); } },
  draw2d(t) {
    const { W, H } = view;
    if (this.state === 'select') {
      const g = ctx.createLinearGradient(0, H * .4, 0, H); g.addColorStop(0, 'rgba(8,14,40,0)'); g.addColorStop(1, 'rgba(8,14,40,.72)'); ctx.fillStyle = g; ctx.fillRect(0, H * .4, W, H * .6);
      text('Sky Pilot', W / 2, H * .12, H * .12, '#fff', 'center', 800, 12); text(inp.touch ? 'Tap a flight' : inp.mode === 'mouse' ? 'Pick a flight and click' : 'Turn the yoke to choose', W / 2, H * .215, H * .038, '#eaf4ff', 'center', 700, 6);
      this.cards().forEach((c, i) => { const on = i === this.sel, m = MISSIONS[i], up = on ? H * .018 : 0, y = c.y - up, x = c.x + c.w / 2; plate(c.x, y, c.w, c.h + up, H * .03, on ? .9 : .6); if (on) { ctx.lineWidth = H * .007; ctx.strokeStyle = m.col; rrect(c.x, y, c.w, c.h + up, H * .03); ctx.stroke(); } this.icon(m.icon, x, y + c.h * .24, c.h * .17, m.col); fit(m.name, x, y + c.h * .53, H * .034, c.w * .9, '#fff'); const s = m.sub, k = s.lastIndexOf(' ', Math.ceil(s.length * .58)); fit(s.slice(0, k), x, y + c.h * .67, H * .0245, c.w * .9, '#cfe0f5', 600); fit(s.slice(k + 1), x, y + c.h * .765, H * .0245, c.w * .9, '#cfe0f5', 600); this.starRow(x, y + c.h * .9, H * .013, starsOf(i)); });
      if (!inp.touch) { if (inp.mode === 'mouse') text('Mouse = yoke (down = pull) · hold click = Power · down arrow = Slow · V = view', W / 2, H * .93, H * .028, '#eaf4ff', 'center', 600, 5); else { keycap('Power', 'Fly', W / 2 - H * .02, H * .925, H * .036, { align: 'right' }); keycap('Menu', 'Back', W / 2 + H * .03, H * .925, H * .036, { align: 'left', key: '#3c4a86', col: '#c9d5f5' }); } } return;
    }
    if (this.state === 'over') { results(this.over.title, this.over.lines, this.over.best, '#2f8fe0'); if (this.stars && this.t > .5) this.stars2(W, H); return; }
    if (this.state === 'replay') { ctx.fillStyle = '#05070f'; ctx.fillRect(0, 0, W, H * .09); ctx.fillRect(0, H * .91, W, H * .09); ctx.fillStyle = Math.sin(t * 6) > 0 ? '#ff4a4a' : 'rgba(255,74,74,.35)'; ctx.beginPath(); ctx.arc(W * .05, H * .045, H * .014, 0, 7); ctx.fill(); text('Replay', W * .068, H * .047, H * .036, '#fff', 'left', 800); text('Touchdown ' + this.td.vs.toFixed(1) + ' m/s', W * .95, H * .047, H * .034, '#ffd84a', 'right', 800); if (this.t > .6 && !inp.touch) keycap('Power', 'Skip', W / 2, H * .955, H * .03); return; }
    if (this.state === 'win') { text(this.m.fires ? (this.ringsHit === FN ? 'All fires out!' : 'Time’s up') : 'Finish! ' + mmss(this.time) + '.' + Math.floor(this.time * 10 % 10), W / 2, H * .2, H * .1, '#ffd84a', 'center', 800, 12); return; }
    if (this.state === 'crash') { text(this.why, W / 2, H * .22, H * .055, '#ffb0a0', 'center', 800, 9); return; }
    const m = this.m, tg = this.target(), pit_ = !this.view && !(this.intro > 0);
    if (!pit_) { const y = H * .93, bx = (x, l, v, c = '#fff') => { plate(x - H * .1, y - H * .05, H * .2, H * .1, H * .03); text(v, x, y - H * .008, H * .05, c, 'center', 800); text(l, x, y + H * .032, H * .024, '#a8b8dc', 'center', 700); }; bx(W / 2 - H * .22, 'knots', Math.round(this.V * 1.94), this.stall ? '#ff6b6b' : '#fff'); bx(W / 2, m.fires ? 'water' : 'power', Math.round((m.fires ? this.tank : this.thr) * 100) + '%', '#7ee0ff'); bx(W / 2 + H * .22, 'feet', Math.round(Math.max(0, this.P.y - RW.y - 1.5) * 3.28)); }
    // where to go next
    const p = _n.copy(tg).project(camera), beh = p.z > 1, sx = (p.x + 1) / 2 * W, sy = (1 - p.y) / 2 * H, dist = Math.round(tg.distanceTo(this.P) / 10) * 10;
    if (!this.on) { const offs = beh || sx < W * .04 || sx > W * .96 || sy < H * .12 || sy > H * (pit_ ? .62 : .8); if (offs) { const a = beh ? (((Math.atan2(tg.x - this.P.x, -(tg.z - this.P.z)) - this.h + 9.42478) % 6.28319) - 3.14159 > 0 ? 0 : Math.PI) : Math.atan2(sy - H / 2, sx - W / 2), pu = 1 + .12 * Math.sin(t * 7), ax = W / 2 + Math.cos(a) * W * .38, ay = H * .4 + Math.sin(a) * H * .22; ctx.save(); ctx.translate(ax, ay); ctx.rotate(a); ctx.scale(pu, pu); ctx.fillStyle = '#ffd84a'; ctx.strokeStyle = 'rgba(11,14,36,.8)'; ctx.lineWidth = H * .012; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(H * .05, 0); ctx.lineTo(-H * .03, -H * .045); ctx.lineTo(-H * .012, 0); ctx.lineTo(-H * .03, H * .045); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore(); } else if (m.fires) { ctx.strokeStyle = this.tank < .45 ? '#7ee0ff' : '#ff9a5a'; ctx.lineWidth = H * .006; const r = H * (.035 + .004 * Math.sin(t * 5)); ctx.beginPath(); ctx.arc(sx, sy, r, 0, 7); ctx.stroke(); text(this.tank < .45 ? 'Water' : 'Fire', sx, sy - r - H * .025, H * .028, '#fff', 'center', 800, 5); } }
    const job = m.fires ? 'Fires ' + this.fires.filter(f => f.lv > 0).length + '  ·  ' + mmss(Math.max(0, m.limit - this.time)) : this.ri < m.rings.length ? 'Ring ' + (this.ri + 1) + ' / ' + m.rings.length : 'Land on the runway', s1 = job + (this.on ? '' : '  ·  ' + dist + ' m'); ctx.font = `800 ${H * .036}px 'Baloo 2', system-ui, sans-serif`; const jw = ctx.measureText(s1).width + H * .06; plate(W / 2 - jw / 2, H * .025, jw, H * .068, H * .034); text(s1, W / 2, H * .061, H * .036, m.fires && m.limit - this.time < 20 ? '#ff8c7a' : '#fff', 'center', 800);
    if (m.rush) { plate(W * .03, H * .025, H * .24, H * .09, H * .03); text(mmss(this.time) + '.' + Math.floor(this.time * 10 % 10), W * .03 + H * .12, H * .073, H * .058, '#ffd84a', 'center', 800); }
    if (this.final) { // PAPI repeated on screen, large enough to read from the sofa
      const x0 = W * .97 - H * .2; plate(x0 - H * .02, H * .025, H * .2, H * .1, H * .03); papi.forEach((m, i) => { ctx.fillStyle = '#' + m.material.color.getHexString(); ctx.beginPath(); ctx.arc(x0 + H * .02 + i * H * .04, H * .055, H * .014, 0, 7); ctx.fill(); }); const w = papi.filter(m => m.material.color.g > .5).length; text(w === 2 ? 'On path' : w > 2 ? 'High' : 'Low', x0 + H * .08, H * .1, H * .028, w === 2 ? '#7ef0a4' : '#ffd84a', 'center', 800); }
    if (m.wind) { plate(W * .03, H * .025, H * .27, H * .06, H * .03); text('Wind →  ' + m.wind + ' m/s', W * .03 + H * .135, H * .057, H * .03, '#cfe0f5', 'center', 700); }
    if (this.tip && this.state === 'fly') text(this.tip, W / 2, H * .17, H * .05, this.stall ? '#ff6b6b' : '#ffd84a', 'center', 800, 9);
  },
  stars2(W, H) { const y = H * .045; plate(W / 2 - H * .15, y - H * .035, H * .3, H * .085, H * .04, .85); this.starRow(W / 2, y + H * .008, H * .03, Math.min(this.stars, Math.floor((this.t - .4) / .25))); }
};
const _tgt = V(0, RW.y, RW.aim);
glow(Plane, { strength: .2, radius: .45, threshold: 1.05, vignette: .3, sat: 1.12 });
