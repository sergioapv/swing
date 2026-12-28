// LIGHT MODE cartoon material. Nothing is swapped: every lit material (Standard/Physical/Phong/Lambert/Toon) keeps its own type and
// object, so .color / .emissive / .opacity / .map and every reference a game holds keep working, as do skinning, instancing, morphs,
// fog and alpha. Only its shader is rewritten when it is compiled: the lighting chunks are replaced by light worked out per vertex
// (hemisphere + the strongest sun) with a soft cartoon band per pixel. It hooks Material.prototype.onBeforeCompile, so it covers
// objects added at any time, clones, and materials with their own onBeforeCompile (theirs runs first). ShaderMaterials are untouched.
import * as THREE from 'three';

const U = { toonSunD: { value: new THREE.Vector3(.4, .8, .45).normalize() }, toonSunC: { value: new THREE.Color(.45, .45, .45) }, toonSky: { value: new THREE.Color(.7, .7, .7) }, toonGnd: { value: new THREE.Color(.5, .5, .5) } };
const VS = `{ vec3 tn = transformedNormal; float tl = length(tn); tn = tl > 1e-4 ? tn / tl : vec3(0., 1., 0.);
  vec3 tv = normalize(-mvPosition.xyz);
  #ifdef DOUBLE_SIDED
    if (dot(tn, tv) < 0.) tn = -tn;
  #endif
  vec3 wn = normalize((vec4(tn, 0.) * viewMatrix).xyz);
  vToonA = mix(toonGnd, toonSky, wn.y * .5 + .5); vToonL = vec2(dot(wn, toonSunD), pow(1. - abs(dot(tn, tv)), 2.)); }`;
const FS = `{ vec3 ta = vToonA; vec2 tl = vToonL;
  #ifdef FLAT_SHADED
    vec3 wn = normalize((vec4(normal, 0.) * viewMatrix).xyz); ta = mix(toonGnd, toonSky, wn.y * .5 + .5); tl = vec2(dot(wn, toonSunD), 0.);
  #endif
  float band = smoothstep(-.04, .1, tl.x) * .6 + smoothstep(.48, .62, tl.x) * .4;
  vec3 al = diffuseColor.rgb, lt = ta + toonSunC * band;
  #ifdef STANDARD
    al = mix(al, al * 1.15 + .05, metalnessFactor); lt += tl.y * metalnessFactor * .7;
  #endif
  reflectedLight.directDiffuse = vec3(0.); reflectedLight.directSpecular = vec3(0.); reflectedLight.indirectSpecular = vec3(0.); reflectedLight.indirectDiffuse = al * lt; }`;
function patch(s) {
  if (s.fragmentShader.includes('vToonA') || !s.vertexShader.includes('#include <fog_vertex>')) return;
  Object.assign(s.uniforms, U);
  const decl = 'varying vec3 vToonA; varying vec2 vToonL; uniform vec3 toonSunD, toonSunC, toonSky, toonGnd;\n';
  s.vertexShader = decl + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n' + VS);
  let f = s.fragmentShader;
  for (const c of ['lights_fragment_begin', 'lights_fragment_maps', 'aomap_fragment', 'envmap_fragment']) f = f.replace(`#include <${c}>`, '');
  f = f.includes('#include <lights_fragment_end>') ? f.replace('#include <lights_fragment_end>', FS) : f.replace('vec3 outgoingLight', FS + '\n vec3 outgoingLight');
  // MeshPhysical adds sheen and clearcoat after the lighting, from things that no longer exist: switch those two blocks off
  f = f.replace(/#ifdef USE_(?:SHEEN|CLEARCOAT)(\s+(?:\/\/[^\n]*\n\s*)*(?:float sheenEnergyComp|float dotNVcc|vec3 Fcc|outgoingLight))/g, '#if 0$1');
  s.fragmentShader = decl + f;
}

const lit = m => m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshToonMaterial;
const none = () => {};
export function installToon(renderer) {
  Object.defineProperty(THREE.Material.prototype, 'onBeforeCompile', { configurable: true,
    get() { const m = this, own = m._obc || none; return lit(m) ? (s, r) => { own.call(m, s, r); patch(s); } : own; },
    set(f) { this._obc = f; } });
  THREE.Material.prototype.customProgramCacheKey = function () { return (this._obc || none).toString(); };      // the default key would be the same wrapper for every material
  const render = renderer.render.bind(renderer);
  renderer.render = (scene, camera) => { if (scene.isScene) lightFrom(scene); render(scene, camera); };
}

// ---------- the scene's lights, squeezed into one sun and one sky ----------
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), lum = c => c.r * .2126 + c.g * .7152 + c.b * .0722;
const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
function fit(c, lo, hi, grey) {        // keep the hue (softened), force the brightness into a range that is never black and never burnt
  const l = lum(c); if (l < 1e-4) return c.setScalar(lo);
  c.multiplyScalar(1 / l); c.r += (1 - c.r) * grey; c.g += (1 - c.g) * grey; c.b += (1 - c.b) * grey;
  return c.multiplyScalar(Math.min(hi, Math.max(lo, l)) / lum(c));
}
const _sky = new THREE.Color(), _gnd = new THREE.Color();
function lightFrom(scene) {
  let L = scene.userData.toon;
  if (!L || --L.age < 0) { L = scene.userData.toon = { age: 90, list: [] }; scene.traverse(o => { if (o.isDirectionalLight || o.isHemisphereLight || o.isAmbientLight) L.list.push(o); }); if (!L.list.length) L.age = 3; }
  let sun = null, best = 0; _sky.setScalar(0); _gnd.setScalar(0);
  for (const o of L.list) {
    if (!shown(o)) continue;
    if (o.isDirectionalLight) { const k = o.intensity * lum(o.color); if (k > best) { best = k; sun = o; } }
    else { const k = o.intensity * .55; _sky.r += o.color.r * k; _sky.g += o.color.g * k; _sky.b += o.color.b * k; const g = o.groundColor || o.color; _gnd.r += g.r * k; _gnd.g += g.g * k; _gnd.b += g.b * k; }
  }
  U.toonSky.value.copy(fit(_sky, .55, .8, .45)); U.toonGnd.value.copy(fit(_gnd, .34, .55, .45));
  if (sun) { U.toonSunC.value.copy(fit(_sky.copy(sun.color).multiplyScalar(sun.intensity / Math.PI), .34, .55, .4)); sun.getWorldPosition(_a); sun.target.getWorldPosition(_b); U.toonSunD.value.subVectors(_a, _b).normalize(); }
  else U.toonSunC.value.setScalar(.3);
}
