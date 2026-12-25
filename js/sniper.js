// Sniper: a paint-pellet game over a toy town, for 1 to 4 people at the same time.
// Hold A to look through your own scope (a magnified, steadier view), let go to fire. B while aiming lowers it.
import { THREE, view, ctx, inp, players, renderer, quality, sfx, buzz, go, games, text, rrect, results, pop, toScreen, pointer, Particles, store, clamp, lerp, rand, pick, fx, audio, tone, noise, PCOLORS } from './core.js?v=23';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { glow, reflections, sky, Rings, trees } from './look.js?v=23';

const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfe6f2, 70, 190); const camera = new THREE.PerspectiveCamera(34, view.W / view.H, .5, 400); camera.position.set(0, 11, 27);
sky(scene, { top: 0x2f7fd8, mid: 0x86c4ee, low: 0xfbe6c4, sun: 0xffe2a8, sunDir: [-.5, .38, -.7], clouds: .55 }); reflections(scene, { top: 0x7ab8f0, mid: 0xf4e6d0, ground: 0xb09a78, lampPower: 4, intensity: .4 });
scene.add(new THREE.HemisphereLight(0xeaf4ff, 0xa08a68, 1)); const sun = new THREE.DirectionalLight(0xffeac8, 2.1); sun.position.set(-24, 34, 18); sun.target.position.set(0, 0, -20); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 30, bottom: -30, near: 5, far: 110 }); scene.add(sun, sun.target);

// ---------- everything is merged into single vertex-coloured meshes, because each scope draws the town again ----------
const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75 }), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
class Kit {
  constructor() { this.g = []; }
  add(geo, col, x = 0, y = 0, z = 0, s = 1, r = [0, 0, 0]) { let g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(_m.compose(V(x, y, z), _q.setFromEuler(_e.set(...r)), Array.isArray(s) ? V(...s) : V(s, s, s))); g.deleteAttribute('uv'); const n = g.attributes.position.count, a = new Float32Array(n * 3), c = new THREE.Color(col); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); this.g.push(g); return this; }
  geo() { const g = mergeGeometries(this.g); this.g.forEach(q => q.dispose()); this.g = []; return g; }
}
const BOX = new THREE.BoxGeometry(1, 1, 1), SPH = new THREE.SphereGeometry(1, 16, 12), CYL = new THREE.CylinderGeometry(1, 1, 1, 14), CONE = new THREE.ConeGeometry(1, 1, 14), PYR = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4);

// ---------- the town ----------
const SPOTS = [];                                                                             // where robots can pop up: position + how far away it counts as
const town = new Kit(), deco = new Kit();                                                     // deco = thin things a pellet flies past: railings, lamps, bunting
const GABLE = (() => { const s = new THREE.Shape(); s.moveTo(-.5, 0); s.lineTo(0, 1); s.lineTo(.5, 0); return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -.5); })();
function house(x, z, w, h, d, col, roof, { cols = 3, rows = 2, flat = false, balc = [], y = 0, lvl = 2 } = {}) {
  const f = z + d / 2; town.add(BOX, col, x, y + h / 2, z, [w, h, d]).add(BOX, 0xd8ccb8, x, y + .25, z, [w + .2, .5, d + .2]);
  if (flat) { town.add(BOX, roof, x, y + h + .1, z, [w + .5, .25, d + .5]); for (const s of [-1, 1]) town.add(BOX, roof, x + s * (w / 2 + .1), y + h + .45, z, [.25, .7, d + .5]); town.add(BOX, roof, x, y + h + .4, f + .1, [w + .5, .55, .22]); SPOTS.push({ p: V(x + rand(-w / 4, w / 4), y + h + .2, f - .7), lvl }); }
  else { town.add(GABLE, roof, x, y + h, z, [w + .9, w * .36, d + .9]); town.add(BOX, 0x9a5a44, x + w * .28, y + h + w * .2, z - .4, [.7, 1.8, .7]); }
  const ww = w / cols, rh = (h - 2.6) / rows; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const wx = x + (c - (cols - 1) / 2) * ww, wy = y + 3.4 + r * rh, b = balc.some(q => q[0] === c && q[1] === r); town.add(BOX, 0xfdf8ec, wx, wy + .1, f + .03, [1.35, 1.9, .1]).add(BOX, b ? 0x3a2c30 : 0x5a86a8, wx, wy + .1, f + .07, [1.05, 1.6, .1]);
    if (!b) { town.add(BOX, 0xfdf8ec, wx, wy + .1, f + .13, [.08, 1.6, .04]).add(BOX, 0xfdf8ec, wx, wy + .1, f + .13, [1.05, .08, .04]); for (const s of [-1, 1]) town.add(BOX, roof, wx + s * .95, wy + .1, f + .06, [.5, 1.8, .1]); if ((c + r) % 2) { town.add(BOX, 0x8a5a34, wx, wy - .98, f + .25, [1.4, .28, .4]); for (let i = 0; i < 5; i++) town.add(SPH, pick([0xff5a7a, 0xffd84a, 0xffffff, 0xff9a3a]), wx - .55 + i * .27, wy - .76, f + .28, .15); } }
    else { town.add(BOX, 0xe8dcc8, wx, wy - .95, f + .7, [2.3, .2, 1.4]); for (let i = 0; i < 7; i++) deco.add(BOX, 0x3a4450, wx - 1.05 + i * .35, wy - .55, f + 1.33, [.06, .65, .06]); deco.add(BOX, 0x3a4450, wx, wy - .22, f + 1.33, [2.3, .08, .1]); SPOTS.push({ p: V(wx, wy - .85, f + .7), lvl }); }
  }
  town.add(BOX, 0x7a4a2c, x, y + 1.15, f + .06, [1.3, 2.3, .14]).add(SPH, 0xffd84a, x + .42, y + 1.1, f + .15, .08);
}
{
  // near pair, then a full street, then the clock tower on its hill
  house(-14.5, -13, 8, 6.4, 6, 0xf2c14e, 0xb8463a, { rows: 1, cols: 2, balc: [[1, 0]], lvl: 1 }); house(14.5, -13, 8, 5.4, 6, 0x8fc7c0, 0x2f6a7a, { rows: 1, cols: 2, flat: true, lvl: 1 });
  house(-25, -34, 9, 9, 7, 0xe88a6a, 0x7a3a44, { balc: [[2, 1]] }); house(-14.6, -36, 9, 11.5, 7, 0xf6e7c8, 0x3a6a9a, { rows: 3, flat: true, balc: [[0, 1]] }); house(-4.6, -35, 8.6, 8.4, 7, 0xa8cf8a, 0xb8463a, { balc: [[1, 1]] });
  house(5.4, -36, 9, 12.4, 7, 0xe8a0b4, 0x6a4a8a, { rows: 3, balc: [[2, 2], [0, 0]] }); house(15.4, -35, 8.6, 9, 7, 0xf2c14e, 0x3f7a5a, { flat: true, balc: [[0, 1]] }); house(25.4, -34, 9, 10, 7, 0x9ab8e8, 0xb8463a, { balc: [[0, 1]] });
  town.add(new THREE.SphereGeometry(1, 40, 20), 0x7ab456, 6, -12, -82, [60, 24, 24]); const tx = -9, tz = -70, ty = 6.5; town.add(BOX, 0xe8dcc8, tx, ty + 6.5, tz, [5.4, 13, 5.4]).add(BOX, 0xd0c0a4, tx, ty + 13.2, tz, [6.6, .6, 6.6]).add(PYR, 0xb8463a, tx, ty + 19.4, tz, [6.4, 4.6, 6.4]); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) town.add(BOX, 0xe8dcc8, tx + a * 2.5, ty + 15.3, tz + b * 2.5, [.5, 3.8, .5]);
  town.add(CYL, 0xffffff, tx, ty + 10.4, tz + 2.75, [1.9, .2, 1.9], [Math.PI / 2, 0, 0]).add(BOX, 0x2a2a35, tx, ty + 11, tz + 2.9, [.16, 1.3, .1]).add(BOX, 0x2a2a35, tx + .4, ty + 10.4, tz + 2.9, [.9, .16, .1]); SPOTS.push({ p: V(tx, ty + 13.5, tz + 2.2), lvl: 3 }); house(27, -66, 7, 5, 6, 0xf6e7c8, 0xb8463a, { rows: 1, cols: 2, balc: [[0, 0]], y: 8.4, lvl: 3 }); town.add(BOX, 0xc8b896, 27, 5, -66, [8, 7.4, 7.4]);
  // square, fountain, market stalls, crates
  town.add(BOX, 0xd9c7a2, 0, -.06, -16, [70, .14, 32]).add(BOX, 0xe9dcc0, 0, .02, -13, [17, .08, 22]); for (let i = 0; i < 70; i++) town.add(BOX, pick([0xcdb98f, 0xe2d2ae, 0xd2bf98]), rand(-30, 30), .025, rand(-30, -1), [rand(.8, 1.8), .06, rand(.6, 1.2)]);
  town.add(CYL, 0xc4bcae, 0, .4, -13, [2.6, .8, 2.6]).add(CYL, 0x5fb8dc, 0, .75, -13, [2.3, .16, 2.3]).add(CYL, 0xc4bcae, 0, 1.3, -13, [.35, 2, .35]).add(CYL, 0xc4bcae, 0, 2.3, -13, [1.1, .2, 1.1]).add(SPH, 0x9fdcf4, 0, 2.6, -13, [.5, .5, .5]);
  for (const [x, z, c] of [[-10.5, -23, 0xd8433a], [10.5, -23.5, 0x2f7fd8], [21, -21, 0x3fa05a], [-21.5, -20, 0xe8901a]]) { town.add(BOX, 0x9a6a3c, x, .6, z, [3.4, 1.2, 1.3]); for (const s of [-1, 1]) town.add(BOX, 0x7a5230, x + s * 1.6, 1.4, z + .6, [.12, 2.8, .12]); for (let i = 0; i < 6; i++) town.add(BOX, i % 2 ? 0xffffff : c, x - 1.5 + i * .6, 2.9, z + .15, [.6, .12, 2.2], [.25, 0, 0]); for (let i = 0; i < 8; i++) town.add(SPH, pick([0xe8302a, 0xffa02a, 0x8ac83a, 0xffd84a]), x - 1.3 + i * .37, 1.32, z + rand(-.3, .35), .2); SPOTS.push({ p: V(x, 0, z - 1.2), lvl: 1 }); }
  for (const [x, z] of [[-7.5, -4.5], [7.8, -5.5], [-8, -17], [8.4, -16]]) { town.add(BOX, 0xb07a44, x, .5, z, [1.3, 1, 1.1]).add(BOX, 0xc08a50, x + .9, .4, z - .3, [.8, .8, .8], [0, .4, 0]).add(CYL, 0x8a5a34, x - .95, .55, z, [.42, 1.1, .42]); SPOTS.push({ p: V(x, 0, z - 1.1), lvl: 1 }); }
  for (const x of [-6, 6]) for (const z of [-8.5, -19]) deco.add(CYL, 0x2a3a44, x, 1.9, z, [.08, 3.8, .08]).add(SPH, 0xffefb0, x, 3.9, z, .32);
  for (let k = 0; k < 2; k++) for (let i = 0; i <= 16; i++) { const u = i / 16, x = lerp(-10.4, 10.4, u), z = k ? -20 : -9.5, y = 6 - Math.sin(u * Math.PI) * 1.4 - k * .1; deco.add(CONE, ['#ff5a7a', '#ffd84a', '#3fa9ff', '#5fd08a'][i % 4], x, y - .3, z, [.3, .6, .06], [Math.PI, 0, 0]); }
}
const townM = new THREE.Mesh(town.geo(), MAT); townM.castShadow = townM.receiveShadow = true; scene.add(townM); townM.geometry.computeBoundingSphere(); { const d = new THREE.Mesh(deco.geo(), MAT); d.castShadow = true; scene.add(d); }
{ // only keep robot spots you can really hit from the rooftop
  townM.updateMatrixWorld(true); const rc = new THREE.Raycaster(), free = (p, h) => { const q = V(p.x, p.y + h, p.z), L = q.distanceTo(camera.position); rc.set(camera.position, q.sub(camera.position).normalize()); const k = rc.intersectObject(townM, false)[0]; return !k || k.distance > L - .35; };
  for (let i = SPOTS.length - 1; i >= 0; i--) if (!free(SPOTS[i].p, 1.42) || !free(SPOTS[i].p, 2) || !free(SPOTS[i].p, 1)) SPOTS.splice(i, 1);
}
const ground = new THREE.Mesh(new THREE.CircleGeometry(230, 48), new THREE.MeshStandardMaterial({ color: 0x86b45c, roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -.14; ground.receiveShadow = true; scene.add(ground);
trees(scene, Array.from({ length: 30 }, (_, i) => [(i - 15) * 5 + rand(-1, 1), -rand(43, 52), rand(1.2, 1.9)]), { leaf: [0x3a8a44, 0x8ac04a] });

// ---------- people and robots ----------
const HATS = ['none', 'cap', 'top', 'cone'], COLS = { red: 0xe8403a, blue: 0x2f7fe8, green: 0x37a850, yellow: 0xffcf2a, purple: 0x8a4ad0, white: 0xf6f4ee }, CN = Object.keys(COLS), SKIN = [0xf4c8a0, 0xd89a6a, 0x9a6238, 0xf0b890];
function folkGeo(o) {
  const k = new Kit(), s = o.skin; k.add(SPH, COLS[o.shirt], 0, .72, 0, [.44, .52, .36]).add(SPH, s, 0, 1.42, 0, .34).add(SPH, 0xffffff, -.12, 1.46, .28, [.08, .1, .06]).add(SPH, 0xffffff, .12, 1.46, .28, [.08, .1, .06]).add(SPH, 0x1a1a22, -.12, 1.46, .335, .045).add(SPH, 0x1a1a22, .12, 1.46, .335, .045).add(SPH, s, 0, 1.37, .33, .06);
  for (const q of [-1, 1]) k.add(SPH, COLS[o.shirt], q * .46, .8, .02, [.13, .3, .13], [0, 0, q * .35]).add(SPH, s, q * .55, .53, .04, .11).add(BOX, 0x3a4668, q * .17, .18, 0, [.2, .36, .22]).add(SPH, 0x4a3020, q * .17, .06, .07, [.14, .09, .2]);
  const h = COLS[o.hatCol]; if (o.hat === 'none') k.add(SPH, 0x5a3420, 0, 1.55, -.06, [.35, .27, .34]); if (o.hat === 'cap') k.add(SPH, h, 0, 1.57, -.02, [.36, .25, .36]).add(CYL, h, 0, 1.58, .3, [.25, .05, .22]); if (o.hat === 'top') k.add(CYL, h, 0, 1.66, 0, [.5, .05, .5]).add(CYL, h, 0, 1.94, 0, [.29, .55, .29]).add(CYL, 0x2a2a35, 0, 1.74, 0, [.3, .1, .3]); if (o.hat === 'cone') k.add(CONE, h, 0, 2, 0, [.36, .8, .36]).add(SPH, 0xffffff, 0, 2.42, 0, .11);
  if (o.extra === 'balloon') k.add(CYL, 0xffffff, .62, 1.5, .04, [.012, 1.9, .012]).add(SPH, 0xff5aa8, .62, 2.72, .04, [.36, .44, .36]); if (o.extra === 'scarf') k.add(CYL, 0xff8a1a, 0, 1.12, 0, [.31, .16, .28]).add(BOX, 0xff8a1a, .14, .86, .35, [.15, .46, .07]); return k.geo();
}
const robotGeo = gold => { const a = gold ? 0xffc62a : 0x9aa6b8, b = gold ? 0xffe27a : 0xff6a2a, k = new Kit(); k.add(BOX, b, 0, .72, 0, [.8, .8, .56]).add(BOX, a, 0, 1.42, 0, [.72, .54, .56]).add(BOX, 0x1c2430, 0, 1.44, .27, [.58, .28, .05]).add(SPH, 0x7affea, -.14, 1.45, .3, .085).add(SPH, 0x7affea, .14, 1.45, .3, .085).add(CYL, a, 0, 1.8, 0, [.03, .3, .03]).add(SPH, 0xff2a3a, 0, 2.02, 0, .15).add(CYL, 0xffe27a, 0, .75, .28, [.17, .06, .17], [Math.PI / 2, 0, 0]); for (const q of [-1, 1]) k.add(CYL, a, q * .52, .8, 0, [.1, .6, .1], [0, 0, q * .3]).add(SPH, b, q * .62, .5, 0, .15).add(BOX, a, q * .2, .16, .03, [.24, .34, .36]); return k.geo(); };
const ROBOT = robotGeo(false), GOLD = robotGeo(true), mesh = g => { const m = new THREE.Mesh(g, MAT); m.castShadow = true; return m; };
const balloonM = (() => { const k = new Kit(); for (let i = 0; i < 10; i++) k.add(new THREE.SphereGeometry(2.6, 5, 16, i * TAU / 10, TAU / 10), i % 2 ? 0xffffff : 0xe8403a, 0, 5, 0, [1, 1.12, 1]); k.add(BOX, 0x9a6a3c, 0, .3, 0, [1.5, .7, 1.2]); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.add(CYL, 0x6a4a2c, a * .85, 1.6, b * .7, [.025, 2.6, .025], [b * -.12, 0, a * -.12]); return mesh(k.geo()); })(); balloonM.visible = false; scene.add(balloonM);

// ---------- effects ----------
const rings = new Rings(scene, 10), paint = new Particles(scene, 320, false), spark = new Particles(scene, 200, true);
const SPL = 90, splats = new THREE.InstancedMesh((() => { const k = [new THREE.CircleGeometry(.3, 14)]; for (let i = 0; i < 7; i++) { const a = i * .9 + rand(0, .4), r = rand(.26, .5); k.push(new THREE.CircleGeometry(rand(.06, .15), 8).translate(Math.cos(a) * r, Math.sin(a) * r, 0)); } return mergeGeometries(k); })(), new THREE.MeshStandardMaterial({ roughness: .25, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), SPL); splats.frustumCulled = false; splats.count = 0; scene.add(splats); let splN = 0; for (let i = 0; i < SPL; i++) splats.setColorAt(i, new THREE.Color(1, 1, 1));
function splat(p, n, col) { const i = splN++ % SPL; splats.setMatrixAt(i, _m.compose(p.clone().addScaledVector(n, .03), _q.setFromUnitVectors(V(0, 0, 1), n), V(1, 1, 1).multiplyScalar(rand(.9, 1.5)))); splats.setColorAt(i, new THREE.Color(col)); splats.count = Math.min(SPL, splN); splats.instanceMatrix.needsUpdate = splats.instanceColor.needsUpdate = true; }
const pellets = players.map((_, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(.11, 10, 8), new THREE.MeshBasicMaterial({ color: PCOLORS[i] })); m.visible = false; scene.add(m); return m; });

// ---------- scopes: the same view drawn again, cropped and magnified, into a round window ----------
const ZOOM = 4.5, lensCam = new THREE.PerspectiveCamera(), over = new THREE.Scene(), oCam = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1), DISC = new THREE.CircleGeometry(1, 64);
const lens = players.map(() => { const rt = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 4 }), m = new THREE.Mesh(DISC, new THREE.MeshBasicMaterial({ map: rt.texture, depthTest: false, depthWrite: false })); m.visible = false; over.add(m); return { rt, m }; });
// the "wanted" picture for Find the Spy
const cardS = new THREE.Scene(); cardS.background = new THREE.Color(0xf4e4c0); cardS.add(new THREE.HemisphereLight(0xffffff, 0xc8b090, 2.2)); { const d = new THREE.DirectionalLight(0xffffff, 1.6); d.position.set(-2, 3, 4); cardS.add(d); } const cardC = new THREE.PerspectiveCamera(26, .8, .1, 20), cardRT = new THREE.WebGLRenderTarget(400, 500, { type: THREE.HalfFloatType, samples: 4 }), cardM = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: cardRT.texture, depthTest: false, depthWrite: false })); cardM.visible = false; over.add(cardM); let cardP = null;

const MODES = [{ id: 'hunt', name: 'Robot Hunt', sub: '90 seconds, far robots score more', col: '#ff8a3a' }, { id: 'spy', name: 'Find the Spy', sub: 'Spot the person in the picture', col: '#5fd08a' }], SPYN = 8;
const _r = V(0, 0, 0), _a = V(0, 0, 0), _b = V(0, 0, 0), ray = new THREE.Raycaster();
export const Sniper = {
  id: 'sniper', scene, camera, swingOn: 1e9, spots: SPOTS,
  howto: {
    title: 'Sniper', color: '#ff8a3a', pose: 'remote', phone: 'Sniper: hold A to look through your scope, let go to fire. B lowers it.',
    lines: ['Point the phone at the TV to move your sight.', 'Hold A to look through the scope. It moves slower, so you can aim finely.', 'Let go of A to fire a paint pellet. It takes a moment to fly, so aim ahead of anything moving.', 'Don’t hold it too long: you run out of breath and start to wobble.', 'Up to 4 phones at once, each with a scope in their own colour.']
  },
  enter() { this.clear(); this.state = 'setup'; this.hover = -1; this.t = 0; this.S = players.map((p, i) => ({ i, x: view.W / 2, y: view.H / 2, ox: 0, oy: 0, z: 0, on: false, cool: 0, breath: 1, pts: 0, hits: 0, shots: 0, jam: 0, h: [], play: false })); this.shots = []; cardM.visible = false; this.crowd(16); this.view(); },
  begin() { audio(); },
  resize() { this.view(); },
  view() { camera.aspect = view.W / view.H; camera.fov = 34; camera.rotation.set(0, 0, 0); camera.lookAt(0, 4.6, -30); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); },
  clear() { (this.F || []).forEach(f => { scene.remove(f.m); f.m.geometry.dispose(); }); (this.B || []).forEach(b => scene.remove(b.m)); this.F = []; this.B = []; balloonM.visible = false; pellets.forEach(p => { p.visible = false; }); this.shots = []; splats.count = splN = 0; },
  // ---- the crowd ----
  look() { return { hat: pick(HATS), hatCol: pick(CN), shirt: pick(CN), extra: pick(['', '', 'balloon', 'scarf']), skin: pick(SKIN) }; },
  same(a, b) { return a.hat === b.hat && (a.hat === 'none' || a.hatCol === b.hatCol) && a.shirt === b.shirt && a.extra === b.extra; },
  folk(o) { const f = { o, m: mesh(folkGeo(o)), area: Math.random() < .55 ? [-8, 8, -26, -3] : [-13, 13, -27, -20], wait: 0, sp: rand(.7, 1.5), hop: 0, ph: rand(0, 6) }; f.m.position.set(...this.spot(f)); f.to = V(...this.spot(f)); scene.add(f.m); this.F.push(f); return f; },
  spot(f) { let x, z; do { x = rand(f.area[0], f.area[1]); z = rand(f.area[2], f.area[3]); } while (Math.hypot(x, z + 13) < 3.4 || (z > -26 && z < -21.5 && Math.min(...[-10.5, 10.5, 21, -21.5].map(q => Math.abs(x - q))) < 2.6)); return [x, 0, z]; },
  crowd(n) { for (let i = 0; i < n; i++) this.folk(this.look()); },
  // ---- starting ----
  start(m) { this.clear(); this.mode = MODES[m]; this.S.forEach(s => { Object.assign(s, { pts: 0, hits: 0, shots: 0, on: false, z: 0, jam: 0, best: 0, play: players[s.i].active }); }); if (!this.S.some(s => s.play)) this.S[0].play = true; this.state = 'ready'; this.t = 3.2; this.left = 90; this.round = 0; this.time = 0; this.goldT = 16; this.spawnT = 0; if (m === 0) this.crowd(12); else this.nextSpy(); players.forEach((p, i) => p.active && p.send({ t: 'hint', text: m ? 'Find the person in the picture! Hold A to zoom, let go to fire' : 'Paint the robots, not the people! Hold A to zoom, let go to fire' })); },
  onJoin(n) { if (this.state !== 'setup' && this.state !== 'over') { Object.assign(this.S[n], { play: true, pts: 0, hits: 0, shots: 0, on: false }); } },
  onLeave(n) { this.S[n].on = false; if (this.state !== 'over') this.S[n].play = false; },
  solo() { return this.S.filter(s => s.play).length === 1; },
  nextSpy() {
    this.clear(); this.round++; const spy = this.look(); if (spy.hat === 'none' && !spy.extra) spy.hat = pick(['cap', 'top', 'cone']); this.spy = null; const n = 20 + Math.min(14, this.round * 2);
    for (let i = 0; i < n; i++) { let o; do { o = this.look(); if (i < 4 + this.round) { o = { ...spy }; const k = pick(['hat', 'hatCol', 'shirt', 'extra']); o[k] = this.look()[k]; } } while (this.same(o, spy)); this.folk(o); }      // plenty of near look-alikes, never an exact double
    this.spy = this.folk(spy); if (cardP) { cardS.remove(cardP); cardP.geometry.dispose(); } cardP = mesh(folkGeo(spy)); cardP.rotation.y = -.35; cardS.add(cardP); const tall = spy.extra === 'balloon'; cardC.position.set(0, tall ? 1.75 : 1.35, tall ? 7.6 : 5.9); cardC.lookAt(0, tall ? 1.6 : 1.25, 0); this.cardDirty = true; this.rt = 0;
  },
  robot(gold) {
    const free = SPOTS.filter(s => !this.B.some(b => b.s === s)), el = 90 - this.left, w = free.filter(s => el > 14 || s.lvl < 3), s = gold ? { p: V(-34, 17, -46), lvl: 5 } : pick(w), b = { s, gold, m: mesh(gold ? GOLD : ROBOT), k: 0, life: gold ? 22 : lerp(9, 5.5, clamp(el / 80, 0, 1)) + s.lvl, ph: rand(0, 6), dead: 0 }; b.m.position.copy(s.p); b.m.scale.setScalar(.01); scene.add(b.m); this.B.push(b); if (gold) { balloonM.visible = true; tone(880, .2, { vol: .2, f2: 1320 }); }
  },
  // ---- controls ----
  press(k) {
    if (this.state === 'over') { if (this.t > .9) k === 'a' ? this.start(MODES.indexOf(this.mode)) : this.enter(); return; }
    if (this.state === 'setup') { if (k === 'b') go(games.menu); else if (k === 'a' && this.hover >= 0) this.start(this.hover); return; }
    if (k === 'b' && !this.S[0].on) return this.enter(); this.pressP(0, k);
  },
  release(k) { this.releaseP(0, k); },
  pressP(n, k) { const s = this.S[n]; if (!s.play || this.state === 'setup' || this.state === 'over') return; if (k === 'b') { s.on = false; return; } if (k === 'a' && s.jam <= 0) { s.on = true; s.breath = 1; s.zt = 0; noise(.05, { f: 2600, vol: .15 }); buzz(12, n); } },
  releaseP(n, k) { const s = this.S[n]; if (k !== 'a' || !s.on) return; s.on = false; if (this.state === 'play' && s.cool <= 0 && s.zt > .12) this.fire(s); },
  fire(s) {
    const now = performance.now(), h = s.h.find(q => now - q[0] <= 60) || [0, s.x, s.y]; s.cool = .75; s.shots++; s.kick = 1;                      // use the aim from just before the thumb lifted
    ray.setFromCamera(new THREE.Vector2(h[1] / view.W * 2 - 1, 1 - h[2] / view.H * 2), camera); const hit = ray.intersectObjects([townM, ground], false)[0], d = ray.ray.direction.clone(), sh = { s, o: camera.position.clone(), d, k: 0, max: hit ? hit.distance : 170, hit, m: pellets[s.i] }; this.shots = this.shots.filter(q => q.s !== s); this.shots.push(sh); sh.m.visible = true; noise(.09, { f: 1900, f2: 500, vol: .5 }); tone(210, .1, { vol: .35, f2: 70 }); buzz(45, s.i); if (this.solo()) fx.hit(.35, { stop: 0, dir: [0, -.6] });
  },
  // distance from the pellet's path to a round part, over the bit flown this frame
  near(p, r, a, b) { _b.subVectors(b, a); const u = clamp(_r.subVectors(p, a).dot(_b) / _b.lengthSq(), 0, 1); return a.distanceTo(p) > 0 && _r.copy(a).addScaledVector(_b, u).distanceTo(p) < r; },
  parts(m, robot) { const y = m.scale.y, P = m.position; return robot ? [[V(P.x, P.y + 2.0 * y, P.z), .3, 1], [V(P.x, P.y + 1.42 * y, P.z), .47, 0], [V(P.x, P.y + .7 * y, P.z), .56, 0]] : [[V(P.x, P.y + 1.45 * y, P.z), .4, 0], [V(P.x, P.y + .7 * y, P.z), .52, 0]]; },
  fly(sh, dt) {
    const a = _a.copy(sh.o).addScaledVector(sh.d, sh.k).clone(); sh.k += dt * 170; const end = sh.k >= sh.max, b = sh.o.clone().addScaledVector(sh.d, Math.min(sh.k, sh.max)), c = PCOLORS[sh.s.i]; sh.m.position.copy(b); sh.m.position.y -= Math.max(0, 1 - sh.k / 25) * 1.4; sh.m.scale.setScalar(1 + sh.k / 60);
    for (const r of this.B) if (!r.dead && r.k > .3) for (const [p, rad, bulb] of this.parts(r.m, true)) if (this.near(p, rad, a, b)) return this.gotRobot(sh, r, p, bulb);
    for (const f of this.F) if (!f.hop) for (const [p, rad] of this.parts(f.m)) if (this.near(p, rad, a, b)) return this.gotFolk(sh, f, p);
    if (end) { sh.done = true; if (sh.hit) { const n = sh.hit.face ? sh.hit.face.normal.clone().transformDirection(sh.hit.object.matrixWorld) : V(0, 0, 1); splat(sh.hit.point, n, c); this.burst(sh.hit.point, c, 8); noise(.06, { f: 900, vol: .14 }); } sh.s.streak = 0; }
  },
  burst(p, c, n) { paint.spawn(p, n, [c, c, '#ffffff'], 3.2, .09, -9, .6); },
  gotRobot(sh, r, p, bulb) {
    sh.done = true; const s = sh.s, n = (r.gold ? 50 : r.s.lvl * 10) * (bulb ? 2 : 1), c = PCOLORS[s.i], q = toScreen(p, camera); s.pts += n; s.hits++; s.best = Math.max(s.best || 0, n); r.dead = .001; this.burst(p, c, 26); spark.spawn(p, 18, ['#ffd84a', '#ffffff', c], 4, .08, -6, .7); rings.spawn(p, { color: c, r: 1.8, d: .4 }); pop(q.x, q.y - 34, (bulb ? 'Bullseye! ' : r.gold ? 'Gold! ' : '') + '+' + n, bulb || r.gold ? '#ffd84a' : c, bulb || r.gold ? 58 : 46); tone(300, .3, { vol: .25, f2: 90, type: 'square' }); tone(990, .14, { vol: .2 }); buzz(110, s.i); if (n > 30 && this.solo()) fx.slow(.35, .35); if (r.gold) sfx.cheer();
  },
  gotFolk(sh, f, p) {
    sh.done = true; const s = sh.s, c = PCOLORS[s.i], q = toScreen(p, camera); this.burst(p, c, 18); f.hop = 1; f.wait = 1.2;
    if (f === this.spy) { s.pts++; s.hits++; sfx.cheer(); this.state = 'found'; this.t = 2.6; this.by = s; this.time += this.rt; rings.spawn(p, { color: 0xffd84a, r: 3, d: .6 }); spark.spawn(p, 40, ['#ffd84a', c, '#ffffff'], 5, .1, -5, 1); buzz(260, s.i); fx.slow(.4, .4); return; }
    tone(520, .18, { vol: .22, f2: 260, type: 'triangle' }); buzz(200, s.i);
    if (this.mode.id === 'hunt') { s.pts = Math.max(0, s.pts - 10); pop(q.x, q.y - 34, 'Oops! That’s a friend −10', '#ffb0a0', 38); } else { s.jam = 2.5; pop(q.x, q.y - 34, 'Wrong person!', '#ffb0a0', 42); if (this.solo()) this.rt += 5; }
  },
  finish() {
    this.state = 'over'; this.t = 0; this.S.forEach(s => { s.on = false; s.z = 0; }); cardM.visible = false; const P = this.S.filter(s => s.play), hunt = this.mode.id === 'hunt', R = [...P].sort((a, b) => b.pts - a.pts), w = R[0]; sfx.cheer(); if (P.length === 1) { const sec = Math.round(this.time), sc = hunt ? w.pts : w.pts * 100 + Math.max(0, 240 - sec), best = sc > store.get('sniper-' + this.mode.id); if (best) store.set('sniper-' + this.mode.id, sc); this.over = { title: hunt ? 'Time’s up!' : 'Case closed!', lines: hunt ? [w.pts + ' points', w.hits + ' robots painted', 'Accuracy ' + Math.round(100 * w.hits / Math.max(1, w.shots)) + '%'] : [w.pts + ' of ' + SPYN + ' found', 'Total time ' + sec + ' seconds'], best, col: '#e8703a' }; }
    else { const tie = R.length > 1 && R[0].pts === R[1].pts; this.over = { title: tie ? 'It’s a tie!' : 'Player ' + (w.i + 1) + ' wins!', lines: R.map(s => 'Player ' + (s.i + 1) + ': ' + s.pts + (hunt ? ' points' : ' found')), col: tie ? '#e8703a' : PCOLORS[w.i] }; buzz(300, w.i); }
  },
  rad() { return view.H * (this.solo() ? .33 : .21); },
  aim(s, dt, t) {
    const p = players[s.i], ax = p.active || s.i === 0 ? p.x : view.W / 2, ay = p.active || s.i === 0 ? p.y : view.H / 2; if (s.px == null) { s.px = ax; s.py = ay; } const slow = s.on ? .68 : 0; s.ox -= (ax - s.px) * slow; s.oy -= (ay - s.py) * slow; s.px = ax; s.py = ay;      // through the scope, moving the phone moves the sight about a third as far
    if (!s.on) { const k = Math.exp(-dt * 5); s.ox *= k; s.oy *= k; } else { s.zt += dt; s.breath = Math.max(0, s.breath - dt / 7); }
    const wob = view.H * (s.on ? .0012 + (1 - clamp(s.breath * 4, 0, 1)) * .011 : 0); s.x = clamp(ax + s.ox + (Math.sin(t * 1.7 + s.i) + Math.sin(t * 2.9)) * wob, 0, view.W); s.y = clamp(ay + s.oy + (Math.cos(t * 1.3 + s.i * 2) + Math.sin(t * 2.3)) * wob, 0, view.H); s.z = clamp(s.z + (s.on ? dt : -dt) * 8, 0, 1); s.cool -= dt; s.jam -= dt; s.kick = Math.max(0, (s.kick || 0) - dt * 4); const now = performance.now(); s.h.push([now, s.x, s.y]); while (s.h.length > 2 && now - s.h[0][0] > 200) s.h.shift();
  },
  update(dt, t) {
    this.t += this.state === 'over' ? dt : -dt; rings.update(dt); paint.update(dt); spark.update(dt);
    if (this.state === 'setup') { const i = this.cards().findIndex(c => inp.x > c.x && inp.x < c.x + c.w && inp.y > c.y && inp.y < c.y + c.h); if (i !== this.hover && i >= 0) sfx.blip(); this.hover = i; } else if (this.state !== 'over') this.S.forEach(s => s.play && this.aim(s, dt, t));
    // people wander about
    for (const f of this.F) { const P = f.m.position; if (f.hop > 0) { f.hop = Math.max(0, f.hop - dt * .9); f.m.rotation.y += dt * 9; P.y = Math.abs(Math.sin(f.hop * 9)) * .5; continue; } if ((f.wait -= dt) > 0) { P.y = 0; continue; } _r.subVectors(f.to, P); _r.y = 0; const L = _r.length(); if (L < .3) { f.to.set(...this.spot(f)); f.wait = rand(.4, 3.5); continue; } _r.multiplyScalar(1 / L); const fx0 = P.x, fz = P.z + 13, fr = Math.hypot(fx0, fz); if (fr < 3.6) { const s = Math.sign(fx0 * _r.z - fz * _r.x) || 1; _r.x += (fx0 / fr - s * -fz / fr) * .9; _r.z += (fz / fr - s * fx0 / fr) * .9; _r.normalize(); } P.addScaledVector(_r, dt * f.sp); P.y = Math.abs(Math.sin(t * 7 * f.sp + f.ph)) * .07; const want = Math.atan2(_r.x, _r.z), dy = ((want - f.m.rotation.y + Math.PI * 3) % TAU + TAU) % TAU - Math.PI; f.m.rotation.y += dy * Math.min(1, dt * 6); }
    for (const b of this.B) { b.life -= dt; if (b.dead) b.dead += dt; else b.k = clamp(b.k + (b.life < 0 ? -dt : dt) * 4, 0, 1); const e = b.k < 1 ? b.k * (1.6 - .6 * b.k) : 1; b.m.scale.set(e, e, e); b.m.rotation.y = Math.sin(t * 2 + b.ph) * .5; if (b.gold) { b.s.p.x += dt * 3.1; balloonM.position.set(b.s.p.x, b.s.p.y + Math.sin(t) * .4 - .2, b.s.p.z); b.m.position.set(b.s.p.x, b.s.p.y + Math.sin(t) * .4 + .15, b.s.p.z); } if (b.dead) { b.m.rotation.set(-b.dead * 3, b.dead * 14, 0); b.m.scale.setScalar(Math.max(.01, 1 - b.dead * 2)); if (!b.gold) b.m.position.y += dt * 4; } }
    this.B = this.B.filter(b => { if (b.dead > .5 || (b.life < 0 && b.k <= 0)) { scene.remove(b.m); if (b.gold) balloonM.visible = false; return false; } return true; });
    for (const sh of this.shots) if (!sh.done) this.fly(sh, dt); this.shots = this.shots.filter(s => { if (s.done) s.m.visible = false; return !s.done; });
    if (this.state === 'ready') { const c = Math.ceil(this.t); if (c !== this.tick && c > 0 && c < 4) tone(520, .1, { vol: .2 }); this.tick = c; if (this.t <= 0) { this.state = 'play'; tone(1040, .3, { vol: .25 }); } }
    if (this.state === 'play') {
      if (this.mode.id === 'hunt') { const c0 = Math.ceil(this.left); this.left -= dt; if (this.left < 5 && Math.ceil(this.left) !== c0 && this.left > 0) tone(700, .08, { vol: .2 }); const want = 2 + this.S.filter(s => s.play).length + (this.left < 45 ? 1 : 0); if ((this.spawnT -= dt) <= 0 && this.B.filter(b => !b.dead && !b.gold).length < want) { this.robot(); this.spawnT = rand(.3, .9); } if ((this.goldT -= dt) <= 0) { this.goldT = 28; this.robot(true); } if (this.left <= 0) this.finish(); }
      else { this.rt += dt; if (this.rt > 40) { this.state = 'found'; this.by = null; this.t = 3.4; this.time += 40; tone(300, .4, { vol: .25, f2: 160 }); } }
    }
    if (this.state === 'found') { if (this.spy) this.spy.wait = 1; if (this.t <= 0) { if (this.round >= SPYN) this.finish(); else { this.nextSpy(); this.state = 'ready'; this.t = 1.9; } } }
  },
  cards() { const { W, H } = view, w = W * .33, g = W * .04; return MODES.map((_, i) => ({ x: W / 2 - w - g / 2 + i * (w + g), y: H * .38, w, h: H * .3 })); },
  // ---- the scopes, drawn after the main picture ----
  scopes() {
    const { W, H } = view, R = this.rad(), sm = renderer.shadowMap, au = sm.autoUpdate; let any = false; sm.autoUpdate = false;
    for (const s of this.S) { const L = lens[s.i], on = s.play && s.z > .02 && this.state !== 'over' && this.state !== 'setup'; L.m.visible = on; if (!on) continue; any = true; const r = R * s.z, px = Math.max(64, Math.round(2 * R * Math.min(view.DPR, quality.high ? 1.5 : 1) / 16) * 16); if (L.rt.width !== px) L.rt.setSize(px, px); const z = lerp(1, ZOOM, s.z), q = r / z; lensCam.copy(camera, false); lensCam.setViewOffset(W, H, s.x - q, s.y - q, 2 * q, 2 * q); lensCam.updateProjectionMatrix(); lensCam.updateMatrixWorld(); renderer.setRenderTarget(L.rt); renderer.render(scene, lensCam); L.m.position.set(s.x, H - s.y, 0); L.m.scale.set(r, r, 1); }
    const card = this.mode && this.mode.id === 'spy' && this.state !== 'over' && this.state !== 'setup'; if (card && this.cardDirty) { this.cardDirty = false; renderer.setRenderTarget(cardRT); renderer.render(cardS, cardC); } cardM.visible = !!card; if (card) { const c = this.cardBox(); cardM.position.set(c.x + c.w / 2, H - c.y - c.h / 2, 0); cardM.scale.set(c.w, c.h, 1); any = true; }
    renderer.setRenderTarget(null); if (any) { oCam.right = W; oCam.top = H; oCam.updateProjectionMatrix(); const ac = renderer.autoClear; renderer.autoClear = false; renderer.render(over, oCam); renderer.autoClear = ac; } sm.autoUpdate = au;
  },
  cardBox() { const { W, H } = view, big = this.state === 'ready' ? clamp(this.t * 2, 0, 1) : 0, h = H * lerp(.27, .52, big), w = h * .8; return { x: lerp(W * .018, W / 2 - w / 2, big), y: lerp(H * .075, H * .25, big), w, h }; },
  draw2d(t) {
    const { W, H } = view;
    if (this.state === 'setup') {
      ctx.fillStyle = 'rgba(24,34,60,.55)'; ctx.fillRect(0, 0, W, H); text('Sniper', W / 2, H * .15, H * .12, '#ff8a3a', 'center', 800, 13); text('Point and press A', W / 2, H * .28, H * .04, '#fff', 'center', 700, 6); this.cards().forEach((c, i) => { const m = MODES[i], on = i === this.hover, b = store.get('sniper-' + m.id); ctx.fillStyle = on ? 'rgba(40,56,100,.97)' : 'rgba(26,36,70,.9)'; rrect(c.x, c.y, c.w, c.h, 24); ctx.fill(); ctx.lineWidth = on ? 7 : 3; ctx.strokeStyle = m.col; rrect(c.x, c.y, c.w, c.h, 24); ctx.stroke(); text(m.name, c.x + c.w / 2, c.y + c.h * .38, c.h * .25, '#fff', 'center', 800); text(m.sub, c.x + c.w / 2, c.y + c.h * .64, c.h * .1, m.col, 'center', 700); if (b) text('Best ' + b, c.x + c.w / 2, c.y + c.h * .84, c.h * .1, '#cfd8f0', 'center', 600); });
      const n = players.filter(p => p.active).length; text(n > 1 ? n + ' players, all at the same time' : 'On your own, or up to 4 phones at the same time', W / 2, H * .8, H * .034, '#fff', 'center', 700, 6); pointer('#ffd84a'); return;
    }
    if (this.state === 'over') { results(this.over.title, this.over.lines, this.over.best, this.over.col); return; }
    const P = this.S.filter(s => s.play), hunt = this.mode.id === 'hunt', R = this.rad();
    if (this.solo() && P[0].z > 0) { const s = P[0]; ctx.fillStyle = `rgba(6,8,16,${.6 * s.z})`; ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.arc(s.x, s.y, R * s.z, 0, TAU, true); ctx.fill('evenodd'); }
    for (const s of P) {
      const c = PCOLORS[s.i], r = R * s.z; ctx.lineCap = 'round';
      if (s.z > .02) { const up = s.kick * R * .06; ctx.lineWidth = R * .075; ctx.strokeStyle = '#14161e'; ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, TAU); ctx.stroke(); ctx.lineWidth = R * .022; ctx.strokeStyle = c; ctx.beginPath(); ctx.arc(s.x, s.y, r + R * .035, 0, TAU); ctx.stroke(); const g = ctx.createRadialGradient(s.x, s.y, r * .72, s.x, s.y, r); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.6)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, TAU); ctx.fill();
        const y = s.y - up; ctx.strokeStyle = 'rgba(12,14,22,.9)'; ctx.lineWidth = Math.max(2, R * .009); ctx.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.moveTo(s.x + a * r * .1, y + b * r * .1); ctx.lineTo(s.x + a * r * .93, y + b * r * .93); } ctx.stroke(); ctx.lineWidth = Math.max(4, R * .026); ctx.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1]]) { ctx.moveTo(s.x + a * r * .55, y + b * r * .55); ctx.lineTo(s.x + a * r * .93, y + b * r * .93); } ctx.stroke(); ctx.fillStyle = '#ff2a3a'; ctx.beginPath(); ctx.arc(s.x, y, Math.max(3, R * .014), 0, TAU); ctx.fill();
        if (s.on) { ctx.lineWidth = R * .035; ctx.strokeStyle = s.breath > .3 ? '#7ef0a4' : '#ff6a5a'; ctx.beginPath(); ctx.arc(s.x, s.y, r * .9, Math.PI * .75, Math.PI * (.75 - .5 * s.breath), true); ctx.stroke(); if (s.breath <= .02) text('Out of breath!', s.x, s.y + r * .68, R * .11, '#ff9a8a', 'center', 800, 5); } }
      if (s.z < .98) { const k = 1 - s.z, q = H * .026; ctx.globalAlpha = k; for (const [w, col] of [[8, 'rgba(8,10,20,.7)'], [4, s.jam > 0 ? '#9a9aa4' : c]]) { ctx.lineWidth = w; ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(s.x, s.y, q, 0, TAU); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.moveTo(s.x + a * q * .55, s.y + b * q * .55); ctx.lineTo(s.x + a * q * 1.5, s.y + b * q * 1.5); } ctx.stroke(); } if (s.jam > 0) text('Wait…', s.x, s.y + q * 2.4, H * .03, '#fff', 'center', 800, 5); ctx.globalAlpha = 1; }
    }
    // scores along the bottom, clock or round at the top
    const n = P.length, w = W * .16, h = H * .085; P.forEach((s, i) => { const x = W / 2 + (i - (n - 1) / 2) * (w + W * .012) - w / 2, y = H * .895; ctx.fillStyle = 'rgba(18,24,44,.85)'; rrect(x, y, w, h, 14); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = PCOLORS[s.i]; rrect(x, y, w, h, 14); ctx.stroke(); text(n === 1 ? (hunt ? 'Points' : 'Found') : 'Player ' + (s.i + 1), x + w * .07, y + h * .52, h * .32, PCOLORS[s.i], 'left', 800); text(String(s.pts), x + w * .93, y + h * .54, h * .62, '#fff', 'right', 800); });
    ctx.fillStyle = 'rgba(18,24,44,.85)'; rrect(W / 2 - H * .13, H * .02, H * .26, H * .085, 14); ctx.fill(); if (hunt) text(Math.max(0, Math.ceil(this.left)) + ' s', W / 2, H * .064, H * .062, this.left < 10 ? '#ff8a7a' : '#ffd84a', 'center', 800); else text('Spy ' + this.round + ' of ' + SPYN, W / 2, H * .064, H * .042, '#ffd84a', 'center', 800);
    if (!hunt) { const c = this.cardBox(); ctx.lineWidth = H * .012; ctx.strokeStyle = '#7a4a24'; rrect(c.x, c.y, c.w, c.h, 6); ctx.stroke(); ctx.fillStyle = '#7a4a24'; ctx.fillRect(c.x, c.y, c.w, c.h * .13); text('FIND ME', c.x + c.w / 2, c.y + c.h * .07, c.h * .095, '#ffe9b8', 'center', 800); if (this.state === 'play') text(Math.ceil(40 - this.rt) + ' s', c.x + c.w / 2, c.y + c.h + H * .035, H * .036, this.rt > 30 ? '#ff9a8a' : '#fff', 'center', 800, 6); }
    if (this.state === 'ready') { if (hunt) { text('Paint the robots, not the people!', W / 2, H * .3, H * .065, '#fff', 'center', 800, 10); text(this.t > 3 ? '' : String(Math.ceil(this.t)), W / 2, H * .5, H * .2, '#ffd84a', 'center', 800, 16); } }
    if (this.state === 'play' && P.some(s => s.shots < 2 && !s.on) && (hunt ? this.left > 65 : this.round === 1)) text('Hold A to zoom in · let go to fire', W / 2, H * .85, H * .04, '#fff', 'center', 800, 8);
    if (this.state === 'found') { const p = toScreen(_r.copy(this.spy.m.position).add(V(0, 1, 0)), camera); ctx.lineWidth = 7; ctx.strokeStyle = '#ffd84a'; ctx.beginPath(); ctx.arc(p.x, p.y, H * (.06 + Math.sin(t * 7) * .008), 0, TAU); ctx.stroke(); text(this.by ? (this.solo() ? 'Got the spy!' : 'Player ' + (this.by.i + 1) + ' got the spy!') : 'The spy got away!', W / 2, H * .22, H * .085, this.by ? PCOLORS[this.by.i] : '#ffb0a0', 'center', 800, 12); }
  }
};
glow(Sniper, { strength: .08, radius: .3, threshold: 1.3, vignette: .25, sat: 1.12 }); const base = Sniper.render; Sniper.render = function () { base.call(this); this.scopes(); };
