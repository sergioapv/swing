// The duelling terrace above the clouds, shared by Saber Duel and Saber Versus: five places with their own light, sky and props.
//   const arena = await makeArena(scene, { z: -1, both: false });  arena.set(2);  arena.update(dt, t);  arena.pulse(1)
import { THREE, rand, quality, renderer, AC, master, getNoise } from './core.js?v=44';
import { loadModel, part, instances } from './assets.js?v=44';
import { sky, reflections, motes } from './look.js?v=44';
import { surface, pic } from './surface.js?v=44';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { load, loop, end } from './baked.js?v=44';

const C = c => new THREE.Color(c);
export const THEMES = [
  { name: 'The Gear Loft', set: ['set_rusty', 'gear0', 'gear1', 'gear2'], top: 0x0e2230, mid: 0x1f5560, low: 0xe08a4a, sun: 0xffc078, sd: [-.35, .16, -.9], cl: .5, cc: 0x9a6a5a, hemi: [0x7ab0c0, 0x3a2418, 1.0], key: [0xffc890, 2.6], rim: 0xff8a3a, fire: 0xffb050, cloth: 0xc8783a, mote: 0xffc070, stars: 0 },
  { name: 'The Banner Hall', set: ['set_mira'], top: 0x101a4a, mid: 0x3a3f9a, low: 0xff8fa0, sun: 0xffd0c0, sd: [.4, .14, -.9], cl: .55, cc: 0xb87aa0, hemi: [0xa0a8ff, 0x3a2030, 1.0], key: [0xffd8d0, 2.5], rim: 0x3ae0c8, fire: 0x7affe0, cloth: 0x17a090, mote: 0xffd0e0 },
  { name: 'The Giant Garden', set: ['set_brumble'], top: 0x0a2430, mid: 0x1c5a5a, low: 0xb8d080, sun: 0xfff0b0, sd: [-.5, .3, -.8], cl: .45, cc: 0x6a9a80, hemi: [0x9ad8b0, 0x2a3018, 1.0], key: [0xfff0c0, 2.6], rim: 0x9aff6a, fire: 0xd8ff8a, cloth: 0xe85a7a, mote: 0xe8ff9a },
  { name: 'The Sky Harbour', set: ['set_saffron', 'ship0', 'ship1'], top: 0x2a1248, mid: 0xa03a5a, low: 0xffa040, sun: 0xffe0a0, sd: [.12, .12, -1], cl: .6, cc: 0xe07a50, hemi: [0xd89ac8, 0x4a2010, .95], key: [0xffc080, 2.8], rim: 0xff5a7a, fire: 0xffa040, cloth: 0xe8a02a, mote: 0xffd890 },
  { name: 'The Moon Palace', set: ['set_regent', 'set_regent_glow'], top: 0x04051a, mid: 0x14185a, low: 0x5a4ac0, sun: 0xdfe6ff, sd: [.22, .3, -.9], sunSize: 7, cl: .38, cc: 0x4a4aa8, hemi: [0x8a94ff, 0x1a1440, 1.1], key: [0xcfd8ff, 2.4], rim: 0xb87aff, fire: 0xb8a0ff, cloth: 0x4a3ab8, mote: 0xd8d0ff, stars: 1 }
];
// real skies (tools/models/surfaces.py): colour of the haze, of the high sky and of the sun, how strongly it lights the scene, how bright the picture itself is
const AIR = [[0x7a5240, 0x3a3e4c, 0xffa860, .85, .62], [0x9a6470, 0x403c5a, 0xffb8a0, .8, .5], [0x64868a, 0x34525e, 0xfff0d0, .7, .55], [0x94623c, 0x443c48, 0xffa850, .85, .5], [0x25285a, 0x10122e, 0xa8b8ff, 1.3, .8]];
function dome(scene) {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { map: { value: null }, moon: { value: new THREE.Vector4(0, 0, -1, 0) }, g: { value: 1 } },
    vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 d; uniform sampler2D map; uniform vec4 moon; uniform float g; void main(){ vec3 v = normalize(d); vec2 u = vec2(atan(v.x, -v.z) / 6.2831853 + .5, max(asin(clamp(v.y, 0., 1.)) / 1.5707963, .002));
      vec3 c = textureLod(map, u, 0.).rgb; c = min(c / (1.04 - c), vec3(3.)) * g; c = c / (1. + max(max(c.r, c.g), c.b) * .55); if (moon.w > 0.) { float s = dot(v, moon.xyz); float k = smoothstep(.9958, .9966, s); vec3 q = v * 38.; float cr = .82 + .18 * sin(q.x * 3. + sin(q.y * 4.)) * sin(q.y * 2.3 + sin(q.x * 2.7)); c = mix(c, vec3(1.5, 1.6, 1.95) * cr, k * moon.w) + vec3(.5, .56, .9) * (pow(max(s, 0.), 300.) * .5 + pow(max(s, 0.), 26.) * .16) * moon.w; }
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const o = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), m); o.frustumCulled = false; o.renderOrder = -10; o.visible = false; scene.add(o); return o;
}
// a slow sea of clouds around and below the terrace
export function cloudSea(scene) {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { t: { value: 0 }, a: { value: C(0) }, b: { value: C(0) }, sd: { value: new THREE.Vector3() }, s: { value: C(0) } },
    vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `varying vec3 w; uniform float t; uniform vec3 a, b, s, sd; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fb(vec2 p){ float k = .5, v = 0.; for (int i = 0; i < ${quality.lite ? 2 : 4}; i++) { v += k * n(p); p = p * 2.1 + 9.; k *= .5; } return v; }
      void main(){ vec2 p = w.xz * .07 + vec2(t * .02, t * .008); float d = fb(p + fb(p * 1.7) * .8), l = fb(p + fb(p * 1.7) * .8 + sd.xz * .16), r = length(w.xz);
        vec3 c = mix(b, a, smoothstep(.25, .75, d)); c += s * max(d - l, 0.) * 2.2; float far = smoothstep(30., 150., r); c = mix(c, a, far); gl_FragColor = vec4(c, mix(smoothstep(.12, .42, d) * .95, 1., far) * smoothstep(170., 120., r) );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const q = new THREE.Mesh(new THREE.CircleGeometry(170, 40), m); q.rotation.x = -Math.PI / 2; q.position.y = -3.4; q.renderOrder = -5; scene.add(q); return m;
}
export async function makeArena(scene, { z = 0, both = false } = {}) {
  const kit = await loadModel('duel/arena.glb'), HQ = quality.high, floorLight = { value: null };
  const skies = [], loadSky = i => skies[i] = skies[i] || Promise.all([pic(`sky/${i}.webp`, { srgb: true, repeat: false }), pic(`sky/${i}_floor.webp`, { repeat: false }), new RGBELoader().loadAsync(new URL(`../assets/sky/${i}.hdr?v=44`, import.meta.url).href)]).then(([map, floor, h]) => { map.generateMipmaps = false; map.minFilter = THREE.LinearFilter; h.mapping = THREE.EquirectangularReflectionMapping; const g = new THREE.PMREMGenerator(renderer), env = g.fromEquirectangular(h).texture; g.dispose(); return { map, floor, env }; }).catch(() => (skies[i] = null));
  const first = quality.lite ? null : await loadSky(0); if (first) floorLight.value = first.floor;
  // scanned stone, metal, wood and cloth over the plain model colours
  const LOOK = { stone: ['stone', { s: .42, bump: .9, bake: floorLight }], stoned: ['rock', { s: .4, bump: .8, bake: floorLight }], gold: ['metal', { s: .9, bump: .5, k: .6 }], brass: ['brass', { s: .7, bump: .6, k: .7 }], wood: ['wood', { s: .7, bump: 1 }], cloth: ['cloth', { s: 2.6, bump: .8, k: .6 }], ground: ['moss', { s: .35, bump: 1 }], leaf: ['moss', { s: .5, bump: 1.4, k: .8 }], petal: ['cloth', { s: 2, bump: .5, k: .4 }] };
  const dress = m => { const q = LOOK[m.name.replace(/[._]\d+$/, '')]; if (!q || !HQ || !first) return Promise.resolve(m); if (m.name.startsWith('stone')) m.color.lerp(_w.set(m.name === 'stone' ? 0xa8a096 : 0x6c6864), .75); return surface(m, ...q); };
  { const M = new Set(); kit.traverse(o => { if (o.isMesh && !/glow/.test(o.material.name)) M.add(o.material); }); if (!kit.userData.dressed) { kit.userData.dressed = true; await Promise.all([...M].map(dress)); } else for (const m of M) dress(m); }
  const G = new THREE.Group(); G.position.z = z; scene.add(G); const glows = [], P = n => part(kit, n), take = (n, shadow = true) => { const o = P(n).clone(); o.traverse(q => { if (q.isMesh) { q.castShadow = shadow; q.receiveShadow = true; if (/glow/.test(q.material.name)) { q.material = new THREE.MeshBasicMaterial(); q.castShadow = q.receiveShadow = false; glows.push(q.material); } } }); return o; };
  const inst = (n, pl, shadow) => { const o = instances(take(n, shadow), pl); G.add(o); return o; };
  G.add(take('floor', false));
  const cols = []; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + Math.PI / 8; cols.push({ p: [Math.sin(a) * 5.65, 0, Math.cos(a) * 5.65] }); } inst('pillar', cols, false); const fires = inst('pillar_fire', cols, false);
  const gs = both ? [{ p: [0, 0, -6.1] }, { p: [0, 0, 6.1], ry: Math.PI }] : [{ p: [0, 0, -6.1] }]; inst('gate', gs, false); inst('gate_glow', gs, false);
  const ls = []; for (const s of [-1, 1]) for (const q of both ? [-1, 1] : [-1]) { ls.push({ p: [s * 1.25, 4.15, q * 5.4], s: 1 }, { p: [s * 3.4, 4.3, q * 4.4], s: 1.15 }, { p: [s * 4.6, 4.1, q * 2.6], s: .95 }); } inst('lantern', ls, false); inst('lantern_glow', ls, false);
  const is = [{ p: [-17, .4, -19], s: 1.3, ry: .4 }, { p: [19, 2.4, -26], s: 1.6, ry: 1.2 }, { p: [7, 5, -44], s: 1.5, ry: 2 }, { p: [-26, 5, -46], s: 2, ry: .8 }]; if (both) is.push(...is.map(q => ({ ...q, p: [-q.p[0], q.p[1], -q.p[2]] }))); const isles = [inst('isle', is, false), inst('isle_glow', is, false)]; if (HQ && first) isles[0].traverse(o => { if (o.isMesh && /cloth/.test(o.material.name)) { o.material = o.material.clone(); o.material.color.set(0x8a3a34); surface(o.material, 'roof', { s: .8, bump: 1.2, k: .9 }); } });
  // garlands between the pillars
  { const pts = []; for (let i = 0; i < 8; i++) { const a = cols[i].p, b = cols[(i + 1) % 8].p; if (!both && a[2] > 3 && b[2] > 3) continue; for (let k = 0; k < 10; k++) for (const u of [k, k + 1]) { const f = u / 10; pts.push(a[0] + (b[0] - a[0]) * f, 3.75 - Math.sin(f * Math.PI) * .55, a[2] + (b[2] - a[2]) * f); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); G.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x3a2a30 }))); }
  // themed props; the same set stands behind both players in Versus
  const sets = THEMES.map(th => { const g = new THREE.Group(); for (const n of th.set) g.add(take(n, false)); g.traverse(o => { if (o.isMesh && /cloth/.test(o.material.name)) { o.material = o.material.clone(); o.material.color.set(th.cloth); o.material.side = THREE.DoubleSide; dress(o.material); } }); if (both) { const h = g.clone(); h.rotation.y = Math.PI; g.add(h); } g.visible = false; G.add(g); return g; });
  const gears = [], ships = []; sets.forEach(s => s.traverse(o => { if (/^gear\d$/.test(o.name)) gears.push(o); if (/^ship\d$/.test(o.name)) { o.userData.y = o.position.y; ships.push(o); } }));
  const plain = sky(scene, THEMES[0]), real = dome(scene), sk = plain.material.uniforms, sea = cloudSea(scene).uniforms, hemi = new THREE.HemisphereLight(0xffffff, 0, 1), key = new THREE.DirectionalLight(0xffffff, 2); scene.fog = new THREE.Fog(0, 14, 95); scene.add(hemi, key, key.target);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 16 }); key.shadow.bias = -.0008; key.shadow.normalBias = .025; key.position.set(-2.6, 6, z + 3.4); key.target.position.set(0, .5, z);
  const back = [-1, 1].map(s => { const l = new THREE.PointLight(0xffffff, 16, 9, 1.6); l.position.set(s * 3.2, 2.6, z - 3.2); scene.add(l); return l; });
  if (both) back[1].position.z = z + 3.2;
  reflections(scene, { top: 0x4a4a8a, mid: 0x8a6a8a, ground: 0x3a3048, lamp: 0xfff0e0, lampPower: 6, intensity: .5 });
  const dust = motes(scene, 160, [-5, 5, .1, 4.5, z - 5.5, z + (both ? 5.5 : 1)], { size: .035, opacity: .75 });
  const st = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: .9 })); { const p = []; for (let i = 0; i < 500; i++) { const a = rand(0, 6.283), y = rand(.12, 1); const r = Math.sqrt(1 - y * y); p.push(Math.cos(a) * r * 150, y * 150, Math.sin(a) * r * 150); } st.geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); st.renderOrder = -9; scene.add(st); }
  const fc = C(0); let p = 0, anger = 0;
  const useSky = (i, q) => { if (!q) return; const A = AIR[i]; real.visible = true; plain.visible = false; st.visible = i === 4; real.material.uniforms.map.value = q.map; real.material.uniforms.g.value = A[4]; real.material.uniforms.moon.value.set(.2, .34, -.92, 0).normalize().setW(i === 4 ? 1 : 0); floorLight.value = q.floor; scene.environment = q.env; scene.environmentIntensity = A[3]; scene.fog.color.set(A[0]); sea.a.value.set(A[0]).multiplyScalar(1.15); sea.b.value.set(A[1]).multiplyScalar(.9); sea.s.value.set(A[2]); hemi.intensity = THEMES[i].hemi[2] * .32; back.forEach(l => { l.userData.k = .42; l.color.lerp(_w.set(0xffffff), .35); }); };
  return { G, key, i: 0, theme: THEMES[0],
    set(i) {
      const th = this.theme = THEMES[i]; this.i = i; sets.forEach((s, k) => { s.visible = k === i; }); sk.top.value.set(th.top); sk.mid.value.set(th.mid); sk.low.value.set(th.low); sk.sun.value.set(th.sun); sk.sd.value.set(...th.sd).normalize(); sk.cl.value = th.cl; sk.cc.value.set(th.cc); sk.ss.value = th.sunSize || 2;
      sea.a.value.set(th.low).multiplyScalar(.8); sea.b.value.set(th.mid).multiplyScalar(.7); sea.s.value.set(th.sun); sea.sd.value.set(...th.sd); scene.fog.color.set(th.low).multiplyScalar(.75);
      hemi.color.set(th.hemi[0]); hemi.groundColor.set(th.hemi[1]); hemi.intensity = th.hemi[2]; key.color.set(th.key[0]); key.intensity = th.key[1]; back.forEach(l => l.color.set(th.rim)); fc.set(th.fire); dust.material.color.set(th.mote); st.visible = !!th.stars; anger = 0; if (HQ) { useSky(0, i ? null : first); if (i) loadSky(i).then(q => { if (this.i === i) useSky(i, q); }); }
    },
    turn(a, dz) { G.rotation.y = real.rotation.y = plain.rotation.y = a; G.position.z = z + dz; },
    showAll(v) { sets.forEach((s, k) => { s.visible = v || k === this.i; }); },
    pulse(v) { p = Math.max(p, v); }, anger(v) { anger = v; },
    update(dt, t) {
      p = Math.max(0, p - dt * 2.2); sea.t.value = t; const f = 1.25 + Math.sin(t * 9) * .06 + Math.sin(t * 23) * .05 + p * 1.4; for (const m of glows) m.color.copy(fc).multiplyScalar(f); if (anger) back.forEach(l => l.color.set(this.theme.rim).lerp(_red, anger * (.6 + .4 * Math.sin(t * 5)))); back.forEach(l => { l.intensity = (16 + p * 40 + anger * 14) * (l.userData.k || 1); });
      gears.forEach((g, i) => { g.rotation.z += dt * (i % 2 ? -.34 : .23); }); ships.forEach((s, i) => { s.position.y = s.userData.y + Math.sin(t * .5 + i * 2) * .5; s.rotation.z = Math.sin(t * .4 + i) * .03; }); isles.forEach(o => { o.position.y = Math.sin(t * .25) * .5; }); st.rotation.y = t * .004; dust.visible = quality.high;
    } };
}
const _red = C(0xff2a2a), _w = C(0);

// ---------- fight music: drums, a low string and a plucked line, louder as it gets tense ----------
const SCALE = [0, 1, 5, 7, 8, 12, 13, 17];
export class FightMusic {
  constructor(root = 38, bpm = 96) { const a = AC; this.g = a.createGain(); this.g.gain.value = 0; this.g.connect(master); this.root = root; this.q = 60 / bpm / 4; this.n = 0; this.at = a.currentTime + .1; this.k = .3; this.g.gain.setTargetAtTime(.5, a.currentTime, .6); this.key = `fight-${root}-${bpm}`; this.p = null; this.dead = false; this.upd = 0; if (quality.lite) load(this.key); }
  _osc(type, f, at, d, v, f2, lp) { const a = AC, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, at); if (f2) o.frequency.exponentialRampToValueAtTime(f2, at + d * .7); g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(v, at + .008); g.gain.exponentialRampToValueAtTime(.0001, at + d); let e = o; if (lp) { const l = a.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = lp; o.connect(l); e = l; } e.connect(g).connect(this.g); o.start(at); o.stop(at + d + .02); }
  _hit(at, v, f) { const a = AC, s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain(); s.buffer = getNoise(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = .8; g.gain.setValueAtTime(v, at); g.gain.exponentialRampToValueAtTime(.0001, at + .09); s.connect(b).connect(g).connect(this.g); s.start(at, Math.random()); s.stop(at + .1); }
  update(k) {                                 // k 0..1 = how tense it is
    if (this.dead || AC.state !== 'running') return; if (quality.lite) return this.updateBaked(k); this.k += (k - this.k) * .02; const now = AC.currentTime; if (this.at < now - .3) this.at = now + .05; const f = m => 440 * Math.pow(2, (m - 69) / 12);
    while (this.at < now + .2) {
      const i = this.n++, s = i % 16, bar = (i >> 4) % 8, t = this.at, r = this.root + [0, 0, 5, 0, 8, 7, 1, 0][bar], K = this.k; this.at += this.q;
      if (s === 0 || s === 6 || (s === 10 && bar % 2) || (K > .5 && s === 12)) this._osc('sine', 118, t, .42, s ? .5 : .8, 44); if (s % 4 === 2 && K > .25) this._hit(t, .1 + K * .12, 2400); if ((s === 4 || s === 12) && K > .15) this._hit(t, .3, 900); if (K > .6 && s % 2) this._hit(t, .05, 6000);
      if (s === 0) { this._osc('sawtooth', f(r), t, this.q * 16, .13, 0, 300 + K * 500); this._osc('sawtooth', f(r) * 1.504, t, this.q * 16, .05, 0, 420); }
      if ([0, 3, 6, 8, 11, 14].includes(s) && (bar % 4 !== 3 || s < 8) && (K > .2 || bar % 2)) { const m = this.root + 24 + SCALE[(s * 5 + bar * 3) % 7]; this._osc('triangle', f(m), t, .38, .11, 0); this._osc('square', f(m), t, .12, .022, 0, 1800); }
    }
  }
  updateBaked(k) { const ms = performance.now(); if (ms < this.upd) return; this.upd = ms + 100; const e = load(this.key); if (!e.buf) return; if (!this.p) this.p = loop(e, 0, this.g); if (Number.isFinite(k)) this.p.g.gain.setTargetAtTime(e.g * (.6 + .4 * Math.min(1, Math.max(0, k))), AC.currentTime, .4); }
  stop() { this.dead = true; if (this.p) end(this.p, .4); try { this.g.gain.setTargetAtTime(0, AC.currentTime, .15); const g = this.g; setTimeout(() => g.disconnect(), 900); } catch (_) {} }
}
