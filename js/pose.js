// The 3D "how to hold your phone" picture on the how-to screen: a gloved hand and a phone doing the move, with the TV in front of it.
//   howto.pose: remote · bow · sword · paddle · club · rod · stick · wand · baton · fist · yoke/wheel · flat · dial · pan · iron · lens · throw · lift · twohand
//   howto.anim (optional): t => ({ hold: 'point'|'wheel'|'flat'|'floor'|'up'|'mirror', yaw, pitch, roll, x, y, z, hands: 1|2 })  degrees / phone lengths, same signs as the test rig
import { THREE, view, renderer, D2R, clamp } from './core.js?v=27';
import { reflections } from './look.js?v=27';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const S = Math.sin, ease = k => k * k * (3 - 2 * k), beat = (t, T, a, b) => { const u = t % T; return u < a ? ease(u / a) : u < a + b ? 1 - ease((u - a) / b) : 0; };   // up in a, back in b, once every T
const P = {
  remote: t => ({ pitch: 6 + 5 * S(t * 1.3), yaw: 16 * S(t * .9) }), bow: t => ({ pitch: 4 + 2 * S(t), yaw: 9 * S(t * .7), z: .22 * beat(t, 3, 1.6, .12) }),
  sword: t => { const k = beat(t, 1.7, .55, .22); return { pitch: 62 - 78 * (1 - k), yaw: 34 * S(t * 1.85) * (1 - k * .4), roll: -14 }; },
  paddle: t => { const k = beat(t, 2.1, .7, .28); return { hold: 'mirror', pitch: -8 - 26 * k, yaw: -20 + 46 * (1 - k), x: .5 - .9 * (1 - k), z: .5 * k }; },
  club: t => { const k = beat(t, 2.6, 1, .34); return { hold: 'floor', roll: -8 + 66 * k, x: .0 + .3 * k, y: .35 + .16 * k, hands: 1 }; },
  rod: t => { const k = beat(t, 2.4, .8, .2); return { pitch: 26 + 58 * k, y: .1 * k }; }, stick: t => ({ pitch: 34 * Math.abs(S(t * 3.4)) - 8, yaw: 14 * S(t * 1.7) }),
  wand: t => ({ pitch: 8 + 16 * S(t * 2.6), yaw: 19 * Math.cos(t * 2.6) }), baton: t => ({ pitch: 26 + 24 * S(t * 3.4), yaw: 12 * S(t * 1.7) }), fist: t => { const k = beat(t, 1.3, .12, .3); return { pitch: 3, z: .35 - .95 * k, y: .05 * k, yaw: -8 }; },
  yoke: t => t % 6 < 3 ? { hold: 'wheel', roll: 32 * S(t * 2.1), hands: 2 } : { hold: 'wheel', pitch: 24 * S(t * 2.1), hands: 2 }, wheel: t => ({ hold: 'wheel', roll: 38 * S(t * 1.7), hands: 2 }),
  flat: t => ({ hold: 'flat', roll: 20 * S(t * 1.5), pitch: 16 * S(t * 1.1 + 1) }), dial: t => ({ pitch: 4, roll: 62 * S(t * 1.2) }), pan: t => { const k = beat(t, 1.9, .25, .35); return { hold: 'flat', pitch: 34 * k - 4, y: .3 * k, z: -.2 * k }; },
  iron: t => ({ pitch: -42 + 5 * S(t * 1.6), yaw: 14 * S(t * .8), y: .28 }), lens: t => ({ hold: 'up', yaw: 26 * S(t * .9), pitch: 8 * S(t * .6), y: -.2 }), throw: t => { const k = beat(t, 2.2, .9, .16); return { pitch: 8 + 52 * k, z: .4 * k }; },
  lift: t => ({ pitch: 26 * S(t * 1.2), y: .22 * S(t * 1.2), yaw: 10 * S(t * .7) }), twohand: t => ({ hold: 'wheel', roll: 14 * S(t * 1.4), y: .12 * S(t * 1.4), hands: 2 })
};
let sc = null, back, cam, rig, phone, h1, h2, tvM, glove, cuff, scrT, scrC, shade, last = '', tex = null, fadeK = 0;
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion(), qd = new THREE.Quaternion();
const m4 = new THREE.Matrix4(), v = (x, y, z) => new THREE.Vector3(x, y, z), BASE = {
  point: new THREE.Quaternion(), flat: new THREE.Quaternion(), wheel: new THREE.Quaternion().setFromRotationMatrix(m4.makeBasis(v(0, 1, 0), v(0, 0, 1), v(1, 0, 0))),
  floor: new THREE.Quaternion().setFromAxisAngle(X, -Math.PI / 2), up: new THREE.Quaternion().setFromAxisAngle(X, Math.PI / 2), mirror: new THREE.Quaternion().setFromAxisAngle(Y, Math.PI).multiply(new THREE.Quaternion().setFromAxisAngle(X, Math.PI / 2))
};
const finger = (g, pts, r) => { const c = new THREE.CatmullRomCurve3(pts.map(p => v(...p))), m = new THREE.Mesh(new THREE.TubeGeometry(c, 14, r, 12), glove); m.castShadow = true; g.add(m); for (const e of [pts[0], pts[pts.length - 1]]) { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), glove); b.position.set(...e); b.castShadow = true; g.add(b); } };
const blob = (g, w, h, d, x, y, z, mat = glove, r = .12) => { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 5, r), mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
function sleeve(g, from, dir) { const q = new THREE.Quaternion().setFromUnitVectors(Y, v(...dir).normalize()); for (const [r, h, off, mat] of [[.235, .16, .1, cuff], [.2, .5, .4, cuffDark]]) { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, h * .5, 8, 22), mat); m.quaternion.copy(q); m.position.set(...from).addScaledVector(v(...dir).normalize(), off); m.castShadow = true; g.add(m); } }
let cuffDark;
function init() {
  sc = new THREE.Scene(); cam = new THREE.PerspectiveCamera(30, 1, .1, 60); glove = new THREE.MeshPhysicalMaterial({ color: 0xf6f1ea, roughness: .55, sheen: .6, sheenRoughness: .5, sheenColor: 0xffffff }); cuff = new THREE.MeshPhysicalMaterial({ color: 0xffd84a, roughness: .35, clearcoat: .6 }); cuffDark = new THREE.MeshStandardMaterial({ color: 0x26305c, roughness: .7 });
  reflections(sc, { top: 0x5a78c8, mid: 0x26305c, ground: 0x0b0e24, lampPower: 9, intensity: .75 });
  const key = new THREE.DirectionalLight(0xfff2dc, 2.6); key.position.set(-3, 5, 3); const rim = new THREE.DirectionalLight(0x7fb0ff, 2.2); rim.position.set(4, 2, -4); sc.add(key, rim);
  shade = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, uniforms: { k: { value: 1 }, c: { value: new THREE.Color() }, side: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform float k, side; uniform vec3 c; varying vec2 u; void main(){ vec3 b = vec3(.018, .022, .07); float g = exp(-dot((u - vec2(.27, .5)) * vec2(1.5, 1.7), (u - vec2(.27, .5)) * vec2(1.5, 1.7)) * 5.) * side; float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) / 255.;
      gl_FragColor = vec4(b + c * g * .32 + n, k * mix(.8, .93, smoothstep(.2, .75, u.x) )); }` })); shade.frustumCulled = false; back = new THREE.Scene(); back.add(shade);
  rig = new THREE.Group(); sc.add(rig); phone = new THREE.Group(); rig.add(phone);
  const body = new THREE.Mesh(new RoundedBoxGeometry(.76, .1, 1.56, 6, .05), new THREE.MeshPhysicalMaterial({ color: 0x232a44, metalness: .75, roughness: .28, clearcoat: 1 })); body.castShadow = true; phone.add(body);
  scrC = document.createElement('canvas'); scrC.width = 256; scrC.height = 540; scrT = new THREE.CanvasTexture(scrC); scrT.colorSpace = THREE.SRGBColorSpace; scrT.anisotropy = 8;
  const g = new THREE.Shape(), w = .345, h = .745, r = .07; g.moveTo(-w + r, -h); g.lineTo(w - r, -h); g.quadraticCurveTo(w, -h, w, -h + r); g.lineTo(w, h - r); g.quadraticCurveTo(w, h, w - r, h); g.lineTo(-w + r, h); g.quadraticCurveTo(-w, h, -w, h - r); g.lineTo(-w, -h + r); g.quadraticCurveTo(-w, -h, -w + r, -h);
  const sg = new THREE.ShapeGeometry(g), p = sg.attributes.position, uv = sg.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (2 * w) + .5, p.getY(i) / (2 * h) + .5);
  const s = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ map: scrT, toneMapped: false })); s.rotation.x = -Math.PI / 2; s.position.y = .0515; phone.add(s);
  const tip = new THREE.Mesh(new RoundedBoxGeometry(.5, .06, .05, 3, .02), new THREE.MeshBasicMaterial({ color: 0xffd84a, toneMapped: false })); tip.position.z = -.79; phone.add(tip); phone.userData.tip = tip;
  // one hand under the lower half, thumb on the screen
  h1 = new THREE.Group(); blob(h1, .66, .26, .72, .02, -.2, .42); [.66, .47, .28, .09].forEach((z, i) => finger(h1, [[-.22, -.2, z], [-.42, -.17, z - .02], [-.475, -.02, z - .04], [-.4, .095, z - .05], [-.25 + i * .012, .105, z - .06]], .092)); finger(h1, [[.24, -.18, .6], [.44, -.12, .42], [.47, .05, .25], [.33, .15, .08], [.12, .14, -.04]], .105); sleeve(h1, [.02, -.2, .8], [0, -.12, 1]);
  // two hands, one at each short end
  h2 = new THREE.Group(); for (const s of [-1, 1]) { const g = new THREE.Group(); blob(g, .62, .24, .3, -.05, -.05, s * .9, glove, .11); [-.27, -.09, .09, .26].forEach(x => finger(g, [[x, -.1, s * .9], [x, -.16, s * .72], [x, -.13, s * .45]], .088)); finger(g, [[.0, .02, s * .97], [.08, .13, s * .84], [.14, .13, s * .62], [.15, .11, s * .48]], .1); sleeve(g, [-.22, -.06, s * .98], [-1, -.1, s * .55]); h2.add(g); } phone.add(h1, h2);
  tvM = new THREE.Group(); const frame = new THREE.Mesh(new RoundedBoxGeometry(2.7, 1.6, .08, 3, .04), new THREE.MeshStandardMaterial({ color: 0x0c1026, roughness: .4 })), pic = new THREE.Mesh(new THREE.PlaneGeometry(2.56, 1.46), new THREE.MeshBasicMaterial({ color: 0x8090c0 })); pic.position.z = .045; tvM.add(frame, pic); tvM.userData.pic = pic; tvM.position.set(.1, .5, -4.6); sc.add(tvM); h1.position.z = .13; h1.scale.setScalar(.92);
}
function skin(color, img) {
  const x = scrC.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 540); g.addColorStop(0, color); g.addColorStop(1, '#141a3c'); x.fillStyle = g; x.fillRect(0, 0, 256, 540); x.fillStyle = 'rgba(255,255,255,.95)'; for (const [y, a] of [[70, 1], [135, .5], [200, .22]]) { x.globalAlpha = a; x.beginPath(); x.moveTo(128, y - 34); x.lineTo(196, y + 34); x.lineTo(168, y + 34); x.lineTo(128, y - 4); x.lineTo(88, y + 34); x.lineTo(60, y + 34); x.fill(); } x.globalAlpha = 1; x.beginPath(); x.arc(128, 350, 62, 0, 7); x.fill(); x.fillStyle = '#141a3c'; x.font = "800 74px 'Baloo 2', system-ui"; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('A', 128, 355); scrT.needsUpdate = true;
  cuff.color.set(color); shade.material.uniforms.c.value.set(color); const pic = tvM.userData.pic.material; if (tex) tex.dispose(); tex = null; pic.map = null; pic.color.set(color).multiplyScalar(.28); if (img && img.complete && img.naturalWidth) { const c = document.createElement('canvas'); c.width = 448; c.height = 256; const s = Math.max(448 / img.width, 256 / img.height); c.getContext('2d').drawImage(img, 224 - img.width * s / 2, 128 - img.height * s / 2, img.width * s, img.height * s); tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; pic.map = tex; pic.color.set(0xffffff).multiplyScalar(.85); } pic.needsUpdate = true;
}
const st = { yaw: 0, pitch: 0, roll: 0, x: 0, y: 0, z: 0 };
// draws the dim background, and (unless pose is null) the hand, over the finished picture of the game
export function renderPose(howto, img, t, { pose = howto.pose || 'remote', fade = 1 } = {}) {
  if (!sc) init(); const key = howto.title + (img && img.complete ? 1 : 0); if (key !== last) { last = key; skin(howto.color || '#ffd84a', img); }
  const f = howto.anim || P[pose] || P.remote, a = f(t), hold = a.hold || (pose === 'flat' ? 'flat' : 'point'), two = a.hands === 2; for (const k in st) st[k] = a[k] || 0;
  shade.material.uniforms.k.value = fade; shade.material.uniforms.side.value = pose ? 1 : .4; rig.visible = tvM.visible = !!pose;
  const wheel = hold === 'wheel', roll = -st.roll * D2R; qa.setFromAxisAngle(Y, -st.yaw * D2R); qb.setFromAxisAngle(X, (wheel ? -1 : 1) * st.pitch * D2R); qc.setFromAxisAngle(Z, roll); if (hold === 'mirror') qb.setFromAxisAngle(X, st.pitch * D2R);
  phone.quaternion.copy(qa).multiply(qb).multiply(qc).multiply(BASE[hold] || BASE.point); h1.visible = !two; h2.visible = two; const pivot = two ? 0 : .5; phone.position.set(0, 0, -pivot).applyQuaternion(phone.quaternion).add(qd2.set(st.x, st.y + (hold === 'point' || hold === 'flat' ? 0 : hold === 'up' || hold === 'mirror' ? -.35 : 0), st.z));
  const e = ease(clamp(t / .5, 0, 1)), up = wheel || hold === 'up' || hold === 'mirror' ? 1 : 0; rig.position.set(0, -.12 - (1 - e) * 1.2, 0); rig.scale.setScalar(.62 + .26 * e); tvM.position.y = (up ? .95 : .42) + (1 - e) * .4;
  cam.aspect = view.W / view.H; const d = Math.max(1, 1.5 / cam.aspect); cam.position.set(1.7 * (1 - up * .45) * d, (2.5 - up * 1.4) * d, 5.5 * d); cam.lookAt(0, .3 + up * .06, -.9); cam.setViewOffset(view.W, view.H, view.W * .235, -view.H * .02, view.W, view.H);
  const ac = renderer.autoClear, sh = renderer.shadowMap.autoUpdate; renderer.autoClear = false; renderer.setRenderTarget(null); renderer.render(back, cam); renderer.clearDepth(); if (pose) renderer.render(sc, cam); renderer.autoClear = ac; renderer.shadowMap.autoUpdate = sh;
}
const qd2 = new THREE.Vector3();
export const warmPose = async () => { if (!sc) init(); try { await renderer.compileAsync(sc, cam); await renderer.compileAsync(back, cam); } catch (_) {} };
export const poses = Object.keys(P);
