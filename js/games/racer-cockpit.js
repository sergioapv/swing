// Coast Rally, seen from inside: one Cabin per player (its own layer, so only that player's camera draws it).
// Cabin axes are the car's: x + = left, y up, z forward. The driver sits on the left.
import { THREE, clamp, lerp, canvasTex, quality, AC, master, getNoise, noise, tone } from '../core.js?v=37';
import { noiseTex } from './wheels-kit.js?v=37';
import { loadModel } from '../assets.js?v=37';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = c => new THREE.Color(c), PI = Math.PI, damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const EYE = V(.36, 1.17, -.4), NOSE = V(0, 1.17, .72);
const GL = await loadModel('racer/cockpit.glb'), P0 = [.785, .862, .852], P1 = [.645, 1.338, .13], GLASS = Math.hypot(P1[1] - P0[1], P1[2] - P0[2]);            // half width, y, z of the windscreen's lower and upper edge
const RIM = V(.36, .872, .29), TILT = 24 * PI / 180, FINE = quality.high;

// geometry from the model: everything matte goes into one mesh with vertex colours, metal and paint stay apart
const KIND = n => n === 'paint' ? 'paint' : n === 'trim' ? 'trim' : 'matte', PARTS = {};
GL.updateMatrixWorld(true); GL.traverse(o => {
  if (!o.isMesh) return; const nm = o.name.split(/[._\d]/)[0], grp = nm === 'in' ? 'in' : nm === 'st' || nm.startsWith('hand') ? 'steer' : nm, k = KIND(o.material.name.split('.')[0]), key = grp + ':' + k; if (grp === 'wiper') { PARTS.wiper = o.geometry; return; }
  const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(o.matrixWorld); const a = g.attributes, c = o.material.color, n = a.position.count, q = PARTS[key] = PARTS[key] || { p: [], n: [], c: [] }, sh = o.material.name.split('.')[0];
  for (let i = 0; i < n; i++) { q.p.push(a.position.getX(i), a.position.getY(i), a.position.getZ(i)); q.n.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i)); const v = a.color, r = v ? [v.getX(i), v.getY(i), v.getZ(i)] : [1, 1, 1]; k === 'paint' ? q.c.push(...r) : q.c.push(c.r * r[0], c.g * r[1], c.b * r[2]); }
});
for (const k in PARTS) if (PARTS[k].p) { const q = PARTS[k], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(q.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(q.c, 3)); PARTS[k] = g; }
for (const k of ['steer:matte', 'steer:trim', 'arm:matte']) if (PARTS[k]) PARTS[k].rotateX(PI / 2);          // back to: x right, y up the rim, z towards the driver

// light that comes in through the windows: a ray towards the lamp must miss the roof, the doors and the pillars
const CAB = `uniform mat4 uInv; uniform vec3 uSun, uLamp, uLampC, uGlow; uniform float uDim; varying vec3 vCab;
  float thru(vec3 p, vec3 L){ if (p.z > .84 || abs(p.x) > .83) return 1.; if (L.y < .02) return 0.; float t = (1.34 - p.y) / L.y, s = 1.; vec3 q = p + L * t;
    s *= 1. - (1. - smoothstep(.62, .68, abs(q.x))) * (1. - smoothstep(.09, .15, q.z)) * smoothstep(-1.4, -1.3, q.z);
    float sx = L.x < 0. ? -1. : 1.; if (abs(L.x) > .02) { t = (.77 * sx - p.x) / L.x; q = p + L * t; if (t > 0. && q.z < .84) s *= smoothstep(.88, .92, q.y); s *= 1. - .9 * smoothstep(.05, .03, abs(q.z + .62)) * step(0., t); }
    vec3 n = vec3(0., ${(P0[2] - P1[2]).toFixed(3)}, ${(P1[1] - P0[1]).toFixed(3)}); float dn = dot(L, n); if (dn > .001) { t = dot(vec3(0., ${P0[1]}, ${P0[2]}) - p, n) / dn; q = p + L * t; if (t > 0.) { float h = (q.y - ${P0[1]}) / ${(P1[1] - P0[1]).toFixed(3)}, w = mix(${P0[0]}, ${P1[0]}, h); if (h > -.1 && h < 1.05) s *= smoothstep(.025, .055, abs(abs(q.x) - w)); s *= smoothstep(-.06, .0, h) + step(.86, p.z); } }
    return clamp(s, 0., 1.); }`;
function cabinLit(m, U) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); s.vertexShader = 'uniform mat4 uInv; varying vec3 vCab;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vCab = (uInv * modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = CAB + '\n' + s.fragmentShader.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= thru(vCab, uSun) * (vCab.z > .84 ? 1. : 1.75);'))
      .replace('#include <opaque_fragment>', `vec3 lp = uLamp - vCab; float ld = length(lp); vec3 lv = lp / max(ld, .1); outgoingLight = outgoingLight * uDim * (vCab.z > .84 ? 1. : .86) + diffuseColor.rgb * (uLampC * exp(-lp.z * lp.z * .016) * thru(vCab, lv) * (.25 + .75 * max(0., (vec4(normal, 0.) * viewMatrix).y)) + uGlow * exp(-dot(vCab - vec3(.36, .92, .46), vCab - vec3(.36, .92, .46)) * 22.));
      #include <opaque_fragment>\n gl_FragColor.rgb = min(max(gl_FragColor.rgb, vec3(0.)), vec3(12.));`);
  }; m.customProgramCacheKey = () => 'cabin'; m.userData.cap = 1; return m;
}

// ---------- dials ----------
const F = "'Baloo 2',system-ui", dialTex = canvasTex(1024, 512, (c, w, h) => {
  c.fillStyle = '#07080c'; c.fillRect(0, 0, w, h); for (const [cx, max, step, red, unit, col] of [[256, 8, 1, 6.6, 'x1000', '#ffb45a'], [768, 280, 40, 999, 'km/h', '#ffb45a']]) {
    const g = c.createRadialGradient(cx, 256, 20, cx, 256, 250); g.addColorStop(0, '#1a1d26'); g.addColorStop(.9, '#0c0e14'); g.addColorStop(1, '#0c0e14'); c.fillStyle = g; c.beginPath(); c.arc(cx, 256, 246, 0, 7); c.fill(); c.lineWidth = 10; c.strokeStyle = '#d8dce4'; c.beginPath(); c.arc(cx, 256, 240, 0, 7); c.stroke();
    const A = v => PI * .75 + v / max * PI * 1.5; if (red < max) { c.lineWidth = 22; c.strokeStyle = '#ff3a26'; c.beginPath(); c.arc(cx, 256, 212, A(red), A(max)); c.stroke(); }
    c.textAlign = 'center'; c.textBaseline = 'middle'; for (let v = 0; v <= max + 1e-6; v += step / 2) { const a = A(v), big = Math.abs(v / step - Math.round(v / step)) < .01, r = big ? 184 : 202; c.lineWidth = big ? 9 : 5; c.strokeStyle = '#fff6e4'; c.beginPath(); c.moveTo(cx + Math.cos(a) * r, 256 + Math.sin(a) * r); c.lineTo(cx + Math.cos(a) * 224, 256 + Math.sin(a) * 224); c.stroke(); if (big) { c.fillStyle = '#fff6e4'; c.font = `800 ${max > 9 ? 46 : 60}px ${F}`; c.fillText(String(v), cx + Math.cos(a) * 144, 260 + Math.sin(a) * 144); } }
    c.fillStyle = col; c.font = `700 32px ${F}`; c.fillText(unit, cx, 392);
  }
}); dialTex.anisotropy = 8;
const swept = (R, A) => { let a = A % (2 * PI); if (a < 0) a += 2 * PI; return a; };

export class Cabin {
  constructor(scene, layer) {
    const g = this.g = new THREE.Group(); g.visible = false; scene.add(g); this.layer = layer; this.inv = new THREE.Matrix4();
    const U = this.U = { uInv: { value: this.inv }, uSun: { value: V(0, 1, 0) }, uLamp: { value: V(0, 6, 0) }, uLampC: { value: C(0) }, uGlow: { value: C(0) }, uDim: { value: 1 } };
    const matte = cabinLit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, envMapIntensity: .42 }), U), trim = cabinLit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .3, metalness: 1, envMapIntensity: .8 }), U); this.paint = cabinLit(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .26, metalness: .1, envMapIntensity: .7, clearcoat: FINE ? .7 : 0, clearcoatRoughness: .1 }), U);
    const mk = (k, m, p = g) => { if (!PARTS[k]) return null; const q = new THREE.Mesh(PARTS[k], m); q.receiveShadow = true; q.frustumCulled = false; p.add(q); return q; }; mk('in:matte', matte); mk('in:trim', trim); mk('in:paint', this.paint);
    const fl = new THREE.PlaneGeometry(1.6, 1.9).rotateX(-PI / 2); fl.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(12).fill(.012), 3)); const floor = new THREE.Mesh(fl, matte); floor.position.set(0, .5, -.12); floor.frustumCulled = false; g.add(floor);
    // steering wheel with the hands on it
    const st = this.steer = new THREE.Group(), a = new THREE.Matrix4().makeBasis(V(-1, 0, 0), V(0, Math.cos(TILT), Math.sin(TILT)), V(0, Math.sin(TILT), -Math.cos(TILT))); st.position.copy(RIM); st.quaternion.setFromRotationMatrix(a); this.sq = st.quaternion.clone(); g.add(st); mk('steer:matte', matte, st); mk('steer:trim', trim, st);
    this.arms = [1, -1].map(s => { const m = mk('arm:matte', matte); m.userData.s = s; m.scale.set(1, 1, 1.7); return m; });
    this.duck = new THREE.Group(); this.duck.position.set(-.14, .884, .57); this.duck.rotation.order = 'YXZ'; g.add(this.duck); mk('duck:matte', cabinLit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35, envMapIntensity: .9 }), U), this.duck); this.dk = { x: 0, z: 0, vx: 0, vz: 0 };
    // dials
    const f = this.face = new THREE.Group(); f.position.set(.36, .9, .525); f.rotation.set(-14 * PI / 180, PI, 0, 'YXZ'); g.add(f); const basic = o => new THREE.MeshBasicMaterial({ ...o }); this.dialM = basic({ map: dialTex, color: 0xffffff }); const dm = new THREE.Mesh(new THREE.PlaneGeometry(.272, .136), this.dialM); f.add(dm);
    const nd = new THREE.Shape(); nd.moveTo(-.0032, -.012); nd.lineTo(.0032, -.012); nd.lineTo(.0011, .052); nd.lineTo(-.0011, .052); const ng = new THREE.ShapeGeometry(nd), nm = this.needM = basic({ color: C(0xff4a1a).multiplyScalar(1.5) }), cap = new THREE.CircleGeometry(.0095, 20), cm = basic({ color: 0x15171d }); this.need = [-.068, .068].map(x => { const n = new THREE.Mesh(ng, nm); n.position.set(x, 0, .003); const q = new THREE.Mesh(cap, cm); q.position.set(x, 0, .0045); f.add(n, q); return n; });
    this.gc = document.createElement('canvas'); this.gc.width = this.gc.height = 64; this.gt = new THREE.CanvasTexture(this.gc); this.gt.colorSpace = THREE.SRGBColorSpace; const gp = new THREE.Mesh(new THREE.PlaneGeometry(.03, .03), basic({ map: this.gt })); gp.position.set(0, -.051, .004); f.add(gp); this.gear(1);
    // lamps: ten for the revs along the hood, eight for the boost between the dials
    this.led = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), basic({ color: 0xffffff }), 18); const m4 = new THREE.Matrix4(); for (let i = 0; i < 10; i++) m4.makeScale(.013, .0055, .004).setPosition((i - 4.5) * .0185, .0745 - Math.abs(i - 4.5) ** 2 * .0004, .012), this.led.setMatrixAt(i, m4); for (let i = 0; i < 8; i++) m4.makeScale(.0125, .0062, .003).setPosition(0, -.03 + i * .0095, .004), this.led.setMatrixAt(10 + i, m4); for (let i = 0; i < 18; i++) this.led.setColorAt(i, C(0)); f.add(this.led);
    // mirrors: one small picture of what's behind, shown in all three
    this.rt = new THREE.WebGLRenderTarget(FINE ? 384 : 256, FINE ? 104 : 72, { type: THREE.HalfFloatType, samples: 0 }); this.rt.texture.generateMipmaps = false; this.cam = new THREE.PerspectiveCamera(17, 3.7, .5, 260); this.cam.layers.set(3); scene.add(this.cam); this.mirM = basic({ map: this.rt.texture, color: 0xd8dde6, fog: false });
    const mir = (w, h, u0, u1, p, ry, rx) => { const q = new THREE.PlaneGeometry(w, h), u = q.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) < .5 ? u1 : u0); const m = new THREE.Mesh(q, this.mirM); m.position.set(...p); m.rotation.set(rx, ry, 0, 'YXZ'); m.translateZ(.0168); g.add(m); }; mir(.252, .066, 0, 1, [.04, 1.292, .318], PI - 20 * PI / 180, 10 * PI / 180); mir(.146, .09, .62, 1, [.955, .965, .592], PI + 10 * PI / 180, 0); mir(.146, .09, 0, .38, [-.955, .965, .592], PI - 10 * PI / 180, 0);
    // windscreen: rain, what the wipers leave, low sun on the dust
    const G = new THREE.BufferGeometry(), e = .02, sl = (P1[0] - P0[0]) / 1; G.setAttribute('position', new THREE.Float32BufferAttribute([P0[0], P0[1] - e, P0[2], -P0[0], P0[1] - e, P0[2], -P1[0], P1[1], P1[2], P1[0], P1[1], P1[2]], 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute([P0[0], 0, -P0[0], 0, -P1[0], GLASS, P1[0], GLASS], 2)); G.setIndex([0, 1, 2, 0, 2, 3]);
    const gu = this.GU = { T: { value: 0 }, wet: { value: 0 }, sp: { value: 0 }, sun: { value: V() }, sunC: { value: C(0) }, gN: { value: noiseTex() }, uInv: U.uInv, eye: { value: EYE.clone() }, lamp: U.uLampC }; this.glass = new THREE.Mesh(G, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: gu,
      vertexShader: 'varying vec2 p; varying vec3 q; void main(){ p = uv; q = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 p; varying vec3 q; uniform float T, wet, sp; uniform vec3 sun, sunC, eye, lamp; uniform sampler2D gN;
        float h1(vec2 v){ return fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5453); }
        const float PER = 1.5; float ago(vec2 c){ vec2 d = p - c; float r = length(d); if (r > .505 || r < .045 || d.y < -.01) return 99.; float a = clamp((atan(d.y, -d.x) - .06) / 1.95, 0., 1.); if (atan(d.y, -d.x) > 2.05) return 99.; float ph = acos(1. - 2. * a) / 6.2832 * PER; return min(mod(T - ph, PER), mod(T + ph, PER)); }
        vec4 drops(vec2 u, float S, float den, float since, float seed, float run){ float col = floor(u.x * S); u.y -= run * (.25 + h1(vec2(col, seed))); vec2 c = floor(u * S), f = fract(u * S); float k = h1(c + seed), k2 = h1(c * 1.7 + seed + 3.); float born = k * 2.6; float on = step(1. - den, k2) * smoothstep(born, born + .12, since); vec2 ce = .5 + (vec2(h1(c + 7.), h1(c + 13.)) - .5) * .42; float r = .13 + .2 * h1(c + 21.); vec2 d = (f - ce) / r; d.y /= 1. + sp * .5; float m = smoothstep(1., .72, length(d)) * on; return vec4(d, m, k); }
        void main(){ vec3 c = vec3(0.); float a = 0.;
          if (wet > 0.) { float s = min(ago(vec2(.43, .0)), ago(vec2(-.2, .0))); float run = T * sp * .05; for (int i = 0; i < 2; i++) { vec4 d = i == 0 ? drops(p, 74., .5, s, 1., run * .3) : drops(p, 30., .46, s, 9., run); float e = dot(d.xy, d.xy); vec3 t = mix(vec3(1., .28, .62), vec3(.3, .85, 1.), step(.5, fract(d.w * 9.))); vec3 k = mix(vec3(.015, .02, .045), t * .42 + .1 + lamp * .25, smoothstep(.1, 1., -d.y * .75 + .25 * d.x)) + vec3(.9, .95, 1.) * smoothstep(.34, .1, length(d.xy - vec2(-.35, .4))) * .7; float m = d.z * (.42 + .4 * e); c = mix(c, k, m); a = max(a, m); }
            float film = exp(-s * 5.) * .1 * texture2D(gN, vec2(length(p - vec2(.43, 0.)) * 9., .3)).r; c += vec3(.5, .6, .9) * film; a = max(a, film); a *= wet; }
          vec3 v = normalize(q - eye); float g = max(dot(v, sun), 0.); float du = texture2D(gN, p * 1.7).r * .7 + texture2D(gN, p * 9.).r * .5; vec3 gl = sunC * (pow(g, 14.) * .3 + pow(g, 90.) * .5) * du; float edge = smoothstep(.0, .05, p.y) * smoothstep(${GLASS.toFixed(3)}, ${(GLASS - .06).toFixed(3)}, p.y); float ga = clamp(max(gl.r, max(gl.g, gl.b)), 0., .6); c = c * a + gl; a = max(a, ga * .55); float band = smoothstep(${(GLASS - .15).toFixed(3)}, ${GLASS.toFixed(3)}, p.y); a = max(a, band * .5); c *= 1. - band * .6;
          float dash = smoothstep(.16, .0, p.y) * .1; c += (sunC * .25 + .02) * dash; a = max(a, dash);
          gl_FragColor = vec4(min(max(c, vec3(0.)), vec3(8.)), clamp(a, 0., 1.)); }`, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); this.glass.renderOrder = 20; this.glass.frustumCulled = false; g.add(this.glass);
    // wipers turn in the plane of the glass, just outside it
    const up = V(0, P1[1] - P0[1], P1[2] - P0[2]).normalize(), nr = V().crossVectors(up, V(-1, 0, 0)).normalize(); if (nr.y < 0) nr.negate(); const wq = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(-1, 0, 0), up, V().crossVectors(V(-1, 0, 0), up))), wg = PARTS.wiper.clone().rotateX(PI / 2); if (V().crossVectors(V(-1, 0, 0), up).dot(nr) < 0) wg.scale(1, 1, -1); this.wip = [.43, -.2].map(x => { const w = new THREE.Group(), m = new THREE.Mesh(wg, matte); m.material.side = THREE.DoubleSide; m.frustumCulled = false; w.position.set(x, P0[1], P0[2]).addScaledVector(nr, .012); w.quaternion.copy(wq); w.add(m); g.add(w); w.userData.m = m; return w; });
    g.traverse(o => o.layers.set(layer)); this.rv = 0; this.kmh = 0; this.gn = 1; this._e = V(); this._w = V(); this._q = new THREE.Quaternion(); this._y = V(0, 1, 0);
  }
  gear(n) { const x = this.gc.getContext('2d'); x.fillStyle = '#0a0c11'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#ffd84a'; x.font = `800 58px ${F}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(n), 32, 36); this.gt.needsUpdate = true; this.gn = n; }
  // s: { pos, q, wheel (radians), rev 0..1, kmh, tank 0..1, boost, gear, sun, sunC, lamp (world), lampC, dim, wet, speed 0..1, ax, az, night, t }
  update(dt, s) {
    if (quality.min && this.mirM.map) { this.mirM.map = null; this.mirM.color.set(s.night ? 0x2a2c4a : 0xb59a88); this.mirM.needsUpdate = true; }      // the weakest machines get plain mirrors
    const g = this.g, U = this.U; g.position.copy(s.pos); g.quaternion.copy(s.q); g.updateMatrixWorld(); this.inv.copy(g.matrixWorld).invert(); const iq = this._q.copy(s.q).invert(); U.uSun.value.copy(s.sun).applyQuaternion(iq); this.GU.sun.value.copy(U.uSun.value); this.GU.sunC.value.copy(s.sunC); U.uLamp.value.copy(s.lamp).applyMatrix4(this.inv); U.uLampC.value.copy(s.lampC); U.uDim.value = s.dim; const gl = s.night ? .5 : s.dim < .7 ? .25 : 0; U.uGlow.value.setRGB(gl * 1.1, gl * .55, gl * .22);
    this.steer.quaternion.copy(this.sq).multiply(iq.setFromAxisAngle(this._w.set(0, 0, 1), -s.wheel)); this.arms.forEach(m => { const k = m.userData.s, p = this._w.set(k * .233, -.052, .083).applyQuaternion(this.steer.quaternion).add(RIM); m.position.copy(p); const e = this._e.set(.36 - k * .30, .70, -.24).sub(p).normalize(); m.quaternion.setFromUnitVectors(V3Z, e); });
    this.rv = damp(this.rv, s.rev, 14, dt); this.kmh = damp(this.kmh, s.kmh, 12, dt); this.need[0].rotation.z = PI * .75 - clamp(this.rv, 0, 1.02) * PI * 1.5 + (s.rev > .95 ? Math.random() * .03 : 0); this.need[1].rotation.z = PI * .75 - clamp(this.kmh / 280, 0, 1.02) * PI * 1.5; if (s.gear !== this.gn) this.gear(s.gear); const lum = s.night ? .9 : 1.15; this.dialM.color.setScalar(lum);
    const on = Math.floor(clamp((this.rv - .45) / .5, 0, 1) * 10 + .01), bn = s.tank * 8, fl = this.rv > .96 && Math.floor(s.t * 14) & 1; for (let i = 0; i < 10; i++) this.led.setColorAt(i, LC.set(i < on && !fl ? i < 5 ? 0x30ff60 : i < 8 ? 0xffb020 : 0xff3020 : 0x11151a).multiplyScalar(i < on ? 1.7 : 1)); for (let i = 0; i < 8; i++) this.led.setColorAt(10 + i, LC.set(i < bn - .3 ? 0x28b8ff : 0x10161e).lerp(LD, i < bn - .3 ? i / 9 : 0).multiplyScalar(i < bn - .3 ? s.boost ? 2.6 : 1.4 : 1)); this.led.instanceColor.needsUpdate = true;
    // the duck leans the other way and springs back
    const d = this.dk, n = Math.ceil(dt / .017), h = dt / n; for (let i = 0; i < n; i++) { d.vx += (-d.x * 190 - d.vx * 5 - s.ax * 42) * h; d.vz += (-d.z * 190 - d.vz * 5 - s.az * 42 + (Math.random() - .5) * s.speed * 60) * h; d.x = clamp(d.x + d.vx * h, -.5, .5); d.z = clamp(d.z + d.vz * h, -.5, .5); } this.duck.rotation.set(d.z, PI + .55, d.x, 'YXZ');
    const PER = 1.5; this.wt = s.wet ? (this.wt || 0) + dt : 0; this.GU.T.value = this.wt + 30; this.GU.wet.value = s.wet ? 1 : 0; this.GU.sp.value = s.speed; const a = s.wet ? .06 + 1.95 * (.5 - .5 * Math.cos((this.wt + 30) / PER * 2 * PI)) : 0; this.wip.forEach(w => { w.userData.m.rotation.z = a; }); return s.wet && Math.floor(this.wt / PER * 2) !== Math.floor((this.wt - dt) / PER * 2);
  }
  show(v) { this.g.visible = v; }
  // the picture in the mirrors
  reflect(renderer, scene) {
    const c = this.cam, g = this.g; c.position.set(.04, 1.36, -2.35).applyMatrix4(g.matrixWorld); this._e.set(.0, 1.12, -20).applyMatrix4(g.matrixWorld); c.up.copy(this._y); c.lookAt(this._e); const o = renderer.getRenderTarget(), au = renderer.shadowMap.autoUpdate; renderer.setRenderTarget(this.rt); renderer.shadowMap.autoUpdate = false; renderer.render(scene, c); renderer.shadowMap.autoUpdate = au; renderer.setRenderTarget(o);
  }
}
const V3Z = V(0, 0, 1), LC = C(0), LD = C(0xff5ac8);

// ---------- sounds you only hear inside: rain on the roof, the wind round the pillars, the wiper's thump ----------
export class CabinAir {
  start() { if (this.on || !AC || AC.state !== 'running') return; this.on = true; const mk = (type, f, q) => { const b = AC.createBufferSource(), l = AC.createBiquadFilter(), g = AC.createGain(); b.buffer = getNoise(); b.loop = true; l.type = type; l.frequency.value = f; l.Q.value = q; g.gain.value = 0; b.connect(l).connect(g).connect(master); b.start(); return { b, g, l }; }; this.rain = mk('bandpass', 2600, .5); this.hum = mk('lowpass', 140, 1.2); }
  set(rain, hum) { if (!this.on) return; const t = AC.currentTime; this.rain.g.gain.setTargetAtTime(rain, t, .15); this.hum.g.gain.setTargetAtTime(hum, t, .1); }
  stop() { if (!this.on) return; this.on = false; for (const n of [this.rain, this.hum]) { n.g.gain.setTargetAtTime(0, AC.currentTime, .1); const b = n.b; setTimeout(() => { try { b.stop(); } catch (_) {} }, 600); } }
  wipe() { noise(.09, { f: 420, type: 'bandpass', q: 1.5, vol: .05 }); }
  shift() { noise(.05, { f: 900, type: 'bandpass', q: 1, vol: .16 }); tone(120, .07, { type: 'triangle', vol: .14, f2: 70 }); }
}
