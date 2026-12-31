// Fire Crew, the town: the Blender kit turned into vertex colours, and the six stages welded into one mesh each.
import { THREE, quality, canvasTex, clamp } from '../core.js?v=42';
import { loadModel, part } from '../assets.js?v=42';

const kit = await loadModel('fire/kit.glb', { shadow: false });
kit.updateMatrixWorld(true);
const PARTS = {};
function partData(name) {
  if (PARTS[name]) return PARTS[name];
  const o = part(kit, name), pos = [], nor = [], col = [], tint = [], v = new THREE.Vector3(), M = new THREE.Matrix4(), N = new THREE.Matrix3();
  o.traverse(m => {
    if (!m.isMesh) return; const g = m.geometry, P = g.attributes.position, Nn = g.attributes.normal, C = g.attributes.color, I = g.index, c = m.material.color, t = /^tint2/.test(m.material.name) ? 2 : /^tint/.test(m.material.name) ? 1 : 0;
    M.copy(m.matrixWorld); N.getNormalMatrix(M);
    for (let i = 0, n = I ? I.count : P.count; i < n; i++) {
      const k = I ? I.getX(i) : i; v.fromBufferAttribute(P, k).applyMatrix4(M); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(Nn, k).applyMatrix3(N).normalize(); nor.push(v.x, v.y, v.z);
      const a = C ? C.getX(k) : 1; col.push((t ? 1 : c.r) * a, (t ? 1 : c.g) * (C ? C.getY(k) : 1), (t ? 1 : c.b) * (C ? C.getZ(k) : 1)); tint.push(t);
    }
  });
  return PARTS[name] = { pos, nor, col, tint };
}
const _M = new THREE.Matrix4(), _N = new THREE.Matrix3(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _c = new THREE.Color(), _c2 = new THREE.Color();
// collects triangles with colours; build() gives one BufferGeometry
export class Builder {
  constructor(mul) { this.P = []; this.N = []; this.C = []; this.mul = new THREE.Color(mul || 0xffffff); }
  push(d, tint, tint2) {
    _N.getNormalMatrix(_M); const c1 = _c.set(tint == null ? 0xffffff : tint), c2 = _c2.set(tint2 == null ? 0xdddddd : tint2), m = this.mul;
    for (let i = 0; i < d.tint.length; i++) {
      _v.set(d.pos[i * 3], d.pos[i * 3 + 1], d.pos[i * 3 + 2]).applyMatrix4(_M); this.P.push(_v.x, _v.y, _v.z); _v.set(d.nor[i * 3], d.nor[i * 3 + 1], d.nor[i * 3 + 2]).applyMatrix3(_N).normalize(); this.N.push(_v.x, _v.y, _v.z);
      const t = d.tint[i] === 1 ? c1 : d.tint[i] === 2 ? c2 : null; this.C.push(d.col[i * 3] * (t ? t.r : 1) * m.r, d.col[i * 3 + 1] * (t ? t.g : 1) * m.g, d.col[i * 3 + 2] * (t ? t.b : 1) * m.b);
    }
  }
  add(name, x, y, z, { s = 1, sx, sy, sz, ry = 0, rz = 0, rx = 0, t, t2 } = {}) { _M.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx || s, sy || s, sz || s)); this.push(partData(name), t, t2); return this; }
  geo(g, color, x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0 } = {}) {
    const n = g.index ? g.toNonIndexed() : g, P = n.attributes.position.array, Nn = n.attributes.normal.array, len = P.length / 3, col = new Float32Array(len * 3).fill(1);
    _M.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(1, 1, 1)); this.push({ pos: P, nor: Nn, col, tint: new Array(len).fill(1) }, color); g.dispose(); return this;
  }
  box(w, h, d, color, x, y, z, o) { return this.geo(new THREE.BoxGeometry(w, h, d), color, x, y, z, o); }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3)); g.computeBoundingSphere(); return g; }
}
export const partGeo = (name, t, t2) => new Builder().add(name, 0, 0, 0, { t, t2 }).build();

// ---------- stages ----------
export const STAGES = [
  { id: 'bakery', name: 'Bakery Awning', time: 'Morning', c: '#f0964a', sky: ['#5ab8f0', '#ffe2b8'], sun: [0xfff0d0, 2.6], hemi: [0xdfefff, 0xb07850, 1.1], mul: 0xffffff, ground: '#9a8a92', hint: 'Point at the fire and hold A', safe: true },
  { id: 'flats', name: 'Apartment Block', time: 'Noon', c: '#3aa0d8', sky: ['#2f8ad8', '#bfe8ff'], sun: [0xffffff, 2.7], hemi: [0xe0f0ff, 0x808098, 1.1], mul: 0xf4f8ff, ground: '#7f8496', hint: 'Put out the fire round a window: they jump!' },
  { id: 'paint', name: 'Paint Warehouse', time: 'Afternoon', c: '#b060c8', sky: ['#7a86c8', '#ffc890'], sun: [0xffd8a0, 2.5], hemi: [0xffe8d0, 0x806070, 1.05], mul: 0xfff2e4, ground: '#8a7a78', hint: 'Cool glowing barrels with a WIDE spray: twist your wrist' },
  { id: 'hotel', name: 'Hotel by Night', time: 'Night', c: '#4a58c8', sky: ['#080c2c', '#34306a'], sun: [0xa8c0ff, 1.9], hemi: [0x8898e0, 0x403050, 1.0], mul: 0x8088c0, ground: '#4a4a70', hint: 'Up we go! The ladder carries you', night: true, ladder: true },
  { id: 'farm', name: 'Windmill Farm', time: 'Evening', c: '#c8902a', sky: ['#6a78c0', '#ffb860'], sun: [0xffc878, 2.6], hemi: [0xffd8b0, 0x6a7040, 1.0], mul: 0xfff0d8, ground: '#86a03e', hint: 'Shoot flying embers before they land', wind: 1 },
  { id: 'tower', name: 'Big Tower', time: 'Sunset', c: '#d8402a', sky: ['#2a2460', '#ff7a58'], sun: [0xffa878, 2.3], hemi: [0xc8a0e0, 0x603848, 1.05], mul: 0xd8c0d0, ground: '#6a5a70', hint: 'All the way to the top!', ladder: true, wind: .4 }
];

// builds stage i: static and glowing meshes' geometry, burnable spots, shutters, barrels, water colliders, windows for people and the waves of fire
export function buildStage(i) {
  const S = STAGES[i], B = new Builder(S.mul), G = new Builder(), spots = [], boxes = [], windows = [], shutters = [], barrels = [], pets = [];
  const spot = (x, y, z, kind, o = {}) => { spots.push({ x, y, z, kind, s: o.s || 1, ...o }); return spots.length - 1; };
  const solid = (x0, x1, y0, y1, z1, z0 = -4) => boxes.push([x0, x1, y0, y1, z0, z1]);
  // a house: front wall at z = 0
  const house = (cx, w, floors, o) => {
    const fh = o.fh || 2.35, g = o.g || 2.7, H = g + floors * fh + .25, cols = o.cols, cw = w / cols, x0 = cx - w / 2;
    B.box(w, H, 3, o.wall, cx, H / 2, -1.5); solid(x0, x0 + w, 0, H, .02);
    B.box(w + .3, .28, 3.3, o.trim, cx, H + .1, -1.45); B.box(w + .06, .5, .1, o.base || o.trim, cx, .25, .03); if (floors) B.box(w + .12, .16, .2, o.trim, cx, g, .03);
    if (o.pitched) { const sh = new THREE.Shape([new THREE.Vector2(-w / 2 - .35, 0), new THREE.Vector2(w / 2 + .35, 0), new THREE.Vector2(0, o.pitched)]); B.geo(new THREE.ExtrudeGeometry(sh, { depth: 3.4, bevelEnabled: false }), o.roof, cx, H + .2, -3.2); solid(cx - w * .3, cx + w * .3, H, H + o.pitched * .6, .2);
      for (const k of [-1, 1]) B.box(Math.hypot(w / 2 + .35, o.pitched) + .1, .18, .3, o.trim, cx + k * (w / 4 + .17), H + .2 + o.pitched / 2 + .04, .22, { rz: -k * Math.atan2(o.pitched, w / 2 + .35) }); if (o.roofFire !== false) { spot(cx - w * .22, H + .2 + o.pitched * .35, .45, 'roof', { s: 1.2 }); spot(cx + w * .22, H + .2 + o.pitched * .35, .45, 'roof', { s: 1.2 }); spot(cx, H + .2 + o.pitched * .8, .45, 'roof', { s: 1.1 }); } }
    else { B.add('chim', x0 + .9, H + .2, -1, { t: o.wall }); if (o.roofFire !== false) for (let c = 0; c < cols; c++) spot(x0 + cw * (c + .5), H + .35, .25, 'roof', { s: 1.1 }); }
    for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) {
      const x = x0 + cw * (c + .5), y = g + f * fh + 1.15, kind = o.deco ? o.deco(f, c) : '', lit = S.night && (f * 7 + c * 3) % 5 < 3;
      B.add('win', x, y, .02, {}); if (lit) G.box(1.08, 1.28, .02, (f + c) % 2 ? '#ffd070' : '#ffb850', x, y, .095), B.add('flower', x, y - 5, -2, {});
      const id = spot(x, y - .3, .42, 'win', { wy: y }); windows.push({ x, y: y - .68, z: .3, spot: id, balc: kind === 'balc', f });
      if (kind === 'shut') { shutters.push({ x, y, z: .12, spot: id, c: o.shut || '#2f8f6a' }); spots[id].shut = 1; }
      else if (kind === 'awn') { B.add('awn', x, y + .5, .05, { s: .6, t: o.awn || '#e8402a' }); spot(x, y + .75, .65, 'awn', { s: .8 }); }
      else if (kind === 'balc') B.add('balc', x, y - .78, .02, { s: Math.min(1, cw / 2.3) });
      else if (kind === 'flower') B.add('flower', x, y - .9, .02, {});
    }
    return H;
  };
  const shop = (x, o = {}) => { B.add('shop', x, 0, .02, { t: o.t || '#2f7a68' }); spot(x - .7, .9, .45, 'shop'); spot(x + .7, .9, .45, 'shop'); if (o.awn !== false) { B.add('awn', x, 2.35, .1, { s: 1.1, t: o.awn || '#e8402a' }); spot(x - .8, 2.5, 1.0, 'awn'); spot(x + .8, 2.5, 1.0, 'awn'); } };
  const door = (x, t = '#8a4a2a') => { B.add('door', x, 0, .02, { t, t2: '#c88a4a' }); spot(x, 1.0, .45, 'door'); };
  const prop = (name, x, z, o = {}) => { B.add(name, x, o.y || 0, z, o); const h = o.h || 1, w = o.w || .5; solid(x - w, x + w, 0, h, z + .45, z - .6); if (o.fire !== false) spot(x, h * .7, z + .6, name, { s: o.fs || 1 }); };
  const trees = xs => xs.forEach(([x, z, s]) => B.add('tree', x, 0, z, { s }));
  // the street and the far town
  B.box(70, .4, 40, S.ground, 0, -.2, 8);
  if (i !== 4) { for (let x = -16; x < 17; x += 1.6) B.box(1.56, .06, 1.9, '#cfc0b4', x, .02, .9); B.box(40, .05, .18, '#f4e8c0', 0, .02, 7.5); }
  if (i === 4) for (let k = 0; k < 7; k++) B.geo(new THREE.SphereGeometry(7, 14, 8), ['#6a9048', '#7aa050', '#5a8048'][k % 3], -30 + k * 10, -3.6 + (k % 3), -17); else for (let k = 0; k < 15; k++) { const x = -28 + k * 4 + (k % 3), h = 3 + (k * 7) % 5; B.box(3.4, h, 1, ['#8aa4c8', '#a898c0', '#90b0b8'][k % 3], x, h / 2, -11); B.geo(new THREE.ConeGeometry(2.5, 1.6, 4), '#7a7aa8', x, h + .8, -11, { ry: Math.PI / 4 }); if (S.night) for (let j = 0; j < 4; j++) G.box(.35, .45, .02, '#c89848', x - 1 + (j % 2) * 1.6, 1.2 + j * .8, -10.45); }
  // sun or moon and soft clouds
  G.geo(new THREE.CircleGeometry(S.night ? 1.1 : 1.6, 24), S.night ? '#f4f0d8' : i > 3 ? '#ffd078' : '#fff4c0', S.night ? -11 : i % 2 ? 13 : -13.5, S.night ? 15 : 10.5, -16);
  if (!S.night) for (const [x, y, s] of [[-9, 11, 1.2], [6, 12.5, 1], [15, 9, .8], [-19, 8, 1]]) for (let k = 0; k < 4; k++) G.geo(new THREE.SphereGeometry(s * (k % 3 ? .8 : 1.1), 8, 6), i > 3 ? '#ffd8c8' : '#ffffff', x + k * s * 1.1, y + (k % 2) * .4, -15);
  else for (let k = 0; k < 70; k++) G.box(.09, .09, .01, '#dfe4ff', Math.sin(k * 91.7) * 24, 8 + Math.abs(Math.sin(k * 17.3)) * 17, -17);

  if (i === 0) {
    house(0, 8.4, 1, { wall: '#f6c870', trim: '#fdf0d8', base: '#b06038', roof: '#c8482e', pitched: 2.1, cols: 4, roofFire: false, deco: (f, c) => c === 3 ? 'shut' : c === 0 ? 'flower' : '', shut: '#3a8a68' });
    shop(-2.2); shop(2.2, { awn: '#e8402a' }); door(0, '#2f6a8a'); B.add('sign', 0, 3.05, .1, { s: .6, t: '#8a3a20' }); B.add('loaf', 0, 3.05, .5, { s: .8 });
    house(-7.4, 4.6, 1, { wall: '#8ec8b0', trim: '#fdf6e8', roof: '#5a6aa8', pitched: 1.5, cols: 2, roofFire: false, deco: () => 'flower' }); door(-7.4); house(7.6, 4.8, 1, { wall: '#e89a90', trim: '#fdf6e8', roof: '#6a4a78', pitched: 1.7, cols: 2, roofFire: false, deco: () => '' }); door(7.6, '#3a6a4a');
    prop('crate', -4.9, 1.5, { h: .9 }); prop('crate', 4.9, 1.6, { h: .9, ry: .4 }); B.add('lamp', -10, 0, 1.6); G.add('bulb', -10, 0, 1.6); trees([[10.8, .6, 1.2], [-11.5, -.5, 1.3]]);
  } else if (i === 1) {
    house(0, 11, 3, { wall: '#f0d8b0', trim: '#fff8ea', base: '#8a5a50', cols: 5, fh: 2.15, g: 2.6, deco: (f, c) => c === 2 || (f === 1 && (c === 0 || c === 4)) ? 'balc' : f === 0 ? 'awn' : (c + f) % 3 === 0 ? 'shut' : 'flower', awn: '#2a8ac8', shut: '#d86a4a' });
    door(0); shop(-3.4, { t: '#b04a5a', awn: '#ffb428' }); shop(3.4, { t: '#3a6ab0', awn: '#2fa86a' });
    house(-8.2, 4.6, 2, { wall: '#d87a68', trim: '#fdf0e0', cols: 2, roof: '#4a5a8a', pitched: 1.4, roofFire: false }); house(8.3, 4.8, 1, { wall: '#80b8c8', trim: '#fdf6e8', cols: 2, roofFire: false }); B.add('hydrant', 6.4, 0, 2); trees([[-11.5, 1, 1], [11.5, .8, 1.15]]);
  } else if (i === 2) {
    house(0, 13.5, 1, { wall: '#b86a50', trim: '#e8d8c0', base: '#70504a', roof: '#5a5a70', pitched: 2.3, cols: 6, g: 3.2, fh: 2.3, deco: (f, c) => c === 1 || c === 4 ? 'shut' : c === 0 || c === 5 ? 'awn' : '', shut: '#6a6a9a', awn: '#8a4ac8' });
    for (const x of [-3.4, 3.4]) { B.box(3, 2.7, .1, '#5a6a80', x, 1.35, .05); for (let k = 0; k < 7; k++) B.box(3, .09, .06, '#8898b0', x, .3 + k * .36, .13); spot(x - .7, 1.2, .5, 'door'); spot(x + .7, 2.0, .5, 'door'); }
    B.add('sign', 0, 4.0, .15, { t: '#7a3a9a' }); ['#ff4a6a', '#ffd020', '#30c8e8', '#60d860'].forEach((c, k) => B.geo(new THREE.CircleGeometry(.24, 12), c, -1.05 + k * .7, 4.0, .4));
    door(0, '#3a5a6a');
    ['#ff4a8a', '#30c8e8', '#ffd020', '#60d860', '#a060f0', '#ff8020'].forEach((c, k) => { const x = [-6, -4.7, -1.8, 1.8, 4.7, 6][k]; B.box(1.0, .45, 1, '#8a6a48', x, .22, 1.5); solid(x - .5, x + .5, 0, 1.5, 1.95, 1); barrels.push({ x, y: .45, z: 1.5, c, spot: spot(x, 1.1, 2.0, 'barrel', { s: .7, barrel: k }) }); });
    prop('crate', -8.2, 1, { h: .9 }); prop('crate', 8.2, 1.2, { h: .9, ry: .5 }); B.add('lamp', 10.2, 0, 1); trees([[-10.8, -.4, 1.2], [11.6, -1, 1.1]]);
  } else if (i === 3) {
    house(0, 12, 6, { wall: '#e8b8c8', trim: '#fff0e0', base: '#704a78', cols: 5, fh: 2.3, g: 3.0, deco: (f, c) => c === 2 && f % 2 ? 'balc' : f === 0 ? 'awn' : (c * 2 + f) % 5 === 0 ? 'shut' : '', awn: '#c82a4a', shut: '#3a8a9a', roofFire: false });
    door(0, '#8a2a3a'); shop(-3.6, { t: '#5a3a70', awn: '#c82a4a' }); shop(3.6, { t: '#5a3a70', awn: '#c82a4a' }); G.box(5.2, .75, .06, '#ff4a78', 0, 17.9, .2); for (let k = 0; k < 5; k++) G.box(.5, .42, .03, '#fff0a0', -1.8 + k * .9, 17.9, .26);
    for (let c = 0; c < 5; c++) spot(-4.8 + c * 2.4, 17.2, .3, 'roof');
    house(-9, 4.8, 3, { wall: '#6a80b0', trim: '#c8d0f0', cols: 2, roofFire: false }); house(9, 4.8, 2, { wall: '#80689a', trim: '#e0d0f0', cols: 2, roofFire: false }); for (const x of [-10.2, 10.2]) { B.add('lamp', x, 0, 1.8); G.add('bulb', x, 0, 1.8); }
  } else if (i === 4) {
    B.box(.9, .05, 8, '#c8a868', 1.2, .02, 4); house(-4.6, 6.2, 1, { wall: '#c8402e', trim: '#fdf0d8', base: '#7a3020', roof: '#6a4a40', pitched: 2.4, cols: 3, g: 2.6, deco: (f, c) => c === 1 ? 'shut' : '', shut: '#fdf0d8' }); door(-4.6, '#e8d8b8'); prop('hay', -6.6, 1.5, { h: 1.45, w: .75 }); prop('hay', -2.6, 1.6, { h: 1.45, w: .75 });
    B.add('mill', 4.6, 0, -1.2, { s: 1.05 }); const mz = y => -1.2 + (1.9 - .65 * Math.min(1, y / 6.4)) * 1.05; solid(3, 6.2, 0, 7.6, -.2);
    for (const [dx, y] of [[-1.0, 1.4], [1.0, 2.2], [0, 3.6], [-.8, 4.8], [.8, 5.4], [0, 7.4]]) { const z = y > 7 ? .1 : mz(y) - .02; B.add('win', 4.6 + dx * .9, y, z, { s: .55 }); spot(4.6 + dx * .9, y, z + .4, 'win'); windows.push({ x: 4.6 + dx * .9, y: y - .4, z: z + .2, spot: spots.length - 1, f: 1, pet: 1 }); }
    B.add('door', 4.6, 0, mz(.6), { t: '#8a5a30', t2: '#c88a4a' }); spot(4.6, 1.0, mz(1) + .4, 'door'); prop('hay', 1.7, 1.4, { h: 1.45, w: .75 }); prop('hay', 8, 1.2, { h: 1.45, w: .75 }); prop('hay', 9.6, 1.9, { h: 1.45, w: .75, s: .85 });
    for (const x of [-10, -1.2, .8, 10.4]) prop('tree', x, -.6, { h: 3, w: .9, s: 1.1, fs: 1.3 }); for (let x = -13; x < 14; x += 2.05) B.add('fence', x, 0, 4.2); trees([[-13, -3, 1.5], [13, -3, 1.6], [-7, -7, 1.2], [8, -8, 1.3]]); for (let k = -3; k < 4; k++) B.add('pine', k * 4.5 + 1, 0, -9, { s: 1.6 });
    pets.push({ x: -8.6, z: 2 }, { x: 6.4, z: 3 });
  } else {
    house(0, 9, 8, { wall: '#5ab0c0', trim: '#fff0d8', base: '#2a5a70', cols: 4, fh: 2.25, g: 3.0, deco: (f, c) => f % 3 === 1 && (c === 1 || c === 2) ? 'balc' : (c + f * 3) % 7 === 0 ? 'shut' : f === 0 ? 'awn' : '', awn: '#ffb428', shut: '#e86a48', roofFire: false });
    door(0, '#c84a2a'); shop(-2.8, { t: '#2a5a70', awn: '#ffb428' }); shop(2.8, { t: '#2a5a70', awn: '#ffb428' }); for (let c = 0; c < 4; c++) spot(-3.4 + c * 2.25, 21.6, .35, 'roof', { s: 1.5 });
    B.box(5, .9, 2.4, '#fff0d8', 0, 21.9, -1.8); B.box(.14, 3, .14, '#3a4058', 0, 23.8, -1.6); G.geo(new THREE.SphereGeometry(.28, 10, 8), '#ff3a30', 0, 25.4, -1.6);
    house(-7.6, 4.8, 3, { wall: '#d88a58', trim: '#fdf0d8', cols: 2, roofFire: false }); house(7.6, 4.8, 4, { wall: '#a870a0', trim: '#f0e0f0', cols: 2, roofFire: false }); B.add('hydrant', -5.4, 0, 2.2);
  }
  // street life
  B.add('flower', -9.6, .1, 3, {}); B.add('flower', 9.8, .1, 3.2, {});

  // neighbours: who can catch fire from whom
  spots.forEach((a, k) => { a.nb = []; spots.forEach((b, j) => { if (j === k) return; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d > 3) return; a.nb.push([j, (1.15 - d / 3.2) * (dy > .6 ? 1.7 : dy < -.6 ? .4 : 1) * (S.wind && dx > .3 ? 1 + S.wind : S.wind && dx < -.3 ? 1 - S.wind * .5 : 1)]); }); });
  return { S, geo: B.build(), glowGeo: G.build(), spots, boxes, windows, shutters, barrels, pets };
}

export function skyTex(S) {
  return canvasTex(32, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, S.sky[0]); g.addColorStop(.85, S.sky[1]); c.fillStyle = g; c.fillRect(0, 0, w, h); });
}
