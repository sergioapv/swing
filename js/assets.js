// 3D models made in Blender (tools/models/*.py → assets/models/*.glb), plus a few helpers for using them.
//   const car = await loadModel('racer/car.glb');   // top-level await in a game module is fine: open() waits for it
//   scene.add(car.clone());  part(car, 'wheel_fl')  // named objects from Blender keep their names
import { THREE, quality } from './core.js?v=40';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const L = new GLTFLoader(), T = new THREE.TextureLoader(), cache = new Map(), V = '?v=40';
const url = p => new URL('../assets/' + p + V, import.meta.url).href;
export async function loadModel(path, { shadow = true, env = 1 } = {}) {
  if (!cache.has(path)) cache.set(path, (quality.lite ? L.loadAsync(url('lite/models/' + path)).catch(() => L.loadAsync(url('models/' + path))) : L.loadAsync(url('models/' + path))).then(g => { g.scene.animations = g.animations; g.scene.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = shadow; if (o.material) o.material.envMapIntensity = env; } }); return g.scene; }));
  return cache.get(path);
}
export const loadTexture = async (path, { srgb = true, repeat } = {}) => { const t = await T.loadAsync(url(path)); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); } t.anisotropy = quality.lite ? 1 : 8; return t; };
export const part = (root, name) => root.getObjectByName(name);
// many copies of one model in a handful of draw calls. place: [{p:[x,y,z], ry, s}] or Matrix4[]
export function instances(root, place) {
  const G = new THREE.Group(), M = place.map(q => q.isMatrix4 ? q : new THREE.Matrix4().compose(new THREE.Vector3(...q.p), new THREE.Quaternion().setFromEuler(new THREE.Euler(q.rx || 0, q.ry || 0, q.rz || 0)), new THREE.Vector3().setScalar(q.s || 1))), m = new THREE.Matrix4(); root.updateMatrixWorld(true);
  root.traverse(o => { if (!o.isMesh) return; const I = new THREE.InstancedMesh(o.geometry, o.material, M.length); I.castShadow = o.castShadow; I.receiveShadow = o.receiveShadow; M.forEach((q, i) => I.setMatrixAt(i, m.multiplyMatrices(q, o.matrixWorld))); I.computeBoundingSphere(); G.add(I); }); return G;
}
// melt a static model/scene into one mesh per material
export function merge(root) {
  root.updateMatrixWorld(true); const by = new Map(), G = new THREE.Group(); root.traverse(o => { if (!o.isMesh || o.isInstancedMesh) return; const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld), k = o.material.uuid + Object.keys(g.attributes).sort(); if (!by.has(k)) by.set(k, { m: o.material, g: [], c: o.castShadow }); by.get(k).g.push(g); });
  for (const { m, g, c } of by.values()) { const M = new THREE.Mesh(mergeGeometries(g), m); M.castShadow = c; M.receiveShadow = true; G.add(M); } return G;
}
