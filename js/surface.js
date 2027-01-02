// Scanned materials (stone, metal, wood, cloth…) for models that have no texture coordinates: the picture is projected from three sides.
//   await surface(material, 'stone', { s: .5, k: 1, bump: 1 });     s = repeats per metre, k = how much of the picture's colour, bump = relief
//   options: size = model units → metres (for squeezed skinned models), bake = { value: texture } light on the floor seen from above, ±6.4 m
import { THREE, quality } from './core.js?v=44';
const blank = () => { const t = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); t.needsUpdate = true; return t; };      // light mode: no scans are downloaded
const T = new THREE.TextureLoader(), cache = new Map(), url = p => new URL('../assets/' + p + '?v=44', import.meta.url).href;
export const pic = (p, { srgb = false, repeat = true } = {}) => { if (quality.lite) return Promise.resolve(blank()); if (!cache.has(p)) cache.set(p, T.loadAsync(url(p)).then(t => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; })); return cache.get(p); };
export async function surface(m, name, { s = .5, k = 1, bump = 1, size = 0, bake = null } = {}) {
  if (quality.lite) return m;
  let c, n; try { [c, n] = await Promise.all([pic(`tex/${name}.webp`), pic(`tex/${name}_n.webp`)]); } catch (_) { return m; }         // no picture: keep the plain colour
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { sC: { value: c }, sN: { value: n }, sP: { value: new THREE.Vector4(s, k, bump, size) } }); if (bake) sh.uniforms.sB = bake;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSp, vSn; uniform vec4 sP;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { mat4 im = mat4(1.);
      #ifdef USE_INSTANCING
        im = instanceMatrix;
      #endif
      vSp = (im * vec4(position, 1.)).xyz * (sP.w > 0. ? sP.w : length(modelMatrix[0].xyz)); vSn = mat3(im) * normal; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vSp, vSn; uniform sampler2D sC, sN; uniform vec4 sP; uniform mat3 normalMatrix; vec3 gSd; float gSr;
      ${bake ? 'uniform sampler2D sB;' : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 p = vSp * sP.x, N = normalize(vSn), w = pow(abs(N), vec3(5.)), dx = dFdx(p), dy = dFdy(p); w /= w.x + w.y + w.z; vec3 col = vec3(0.); gSd = vec3(0.); gSr = 0.; vec3 q;
        if (w.x > .04) { col += w.x * textureGrad(sC, p.zy, dx.zy, dy.zy).rgb; q = textureGrad(sN, p.zy, dx.zy, dy.zy).rgb; gSd += w.x * vec3(0., q.g * 2. - 1., q.r * 2. - 1.); gSr += w.x * q.b; }
        if (w.y > .04) { col += w.y * textureGrad(sC, p.xz, dx.xz, dy.xz).rgb; q = textureGrad(sN, p.xz, dx.xz, dy.xz).rgb; gSd += w.y * vec3(q.r * 2. - 1., 0., q.g * 2. - 1.); gSr += w.y * q.b; }
        if (w.z > .04) { col += w.z * textureGrad(sC, p.xy, dx.xy, dy.xy).rgb; q = textureGrad(sN, p.xy, dx.xy, dy.xy).rgb; gSd += w.z * vec3(q.r * 2. - 1., q.g * 2. - 1., 0.); gSr += w.z * q.b; }
        gSd *= sP.z; gSr = clamp(gSr * 2., .3, 1.7); diffuseColor.rgb *= mix(vec3(1.), col * col * 4., sP.y);
        ${bake ? 'float up = smoothstep(.5, .9, N.y) * step(vSp.y, .35); vec3 b = texture2D(sB, vSp.xz / 12.8 + .5).rgb; diffuseColor.rgb *= mix(vec3(1.), b * b * 1.75, up);' : ''} }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * mix(1., gSr, .85), .06, 1.);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + normalize(normalMatrix * gSd + vec3(1e-5)) * length(gSd));');
  };
  m.customProgramCacheKey = () => 'surface' + (bake ? 'B' : ''); m.needsUpdate = true; return m;
}
