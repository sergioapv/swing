// The golf ball: one small fixed-step simulation, used both to play a shot and to look ahead (club choice, guides, cameras).
import { clamp, D2R, THREE } from './core.js?v=37';
export const CLUBS = [
  { name: 'Driver', part: 'driver', loft: 15, v: 57.5, max: 208 }, { name: 'Wood', part: 'driver', loft: 18, v: 50.5, max: 185 }, { name: 'Iron', part: 'iron', loft: 25, v: 42.5, max: 158 },
  { name: 'Short iron', part: 'iron', loft: 35, v: 34.5, max: 124 }, { name: 'Wedge', part: 'wedge', loft: 50, v: 25, max: 71 }, { name: 'Putter', part: 'putter', loft: 0, v: 7.8, max: 29 }];
export const PUTT = 5;
export const SURF = { fairway: { e: .36, keep: .68, roll: 3.3, name: 'Fairway' }, rough: { e: .24, keep: .5, roll: 5.4, name: 'Rough', lie: .92 }, snow: { e: .1, keep: .42, roll: 6.5, name: 'Snow', lie: .92 }, waste: { e: .34, keep: .62, roll: 3.6, name: 'Desert', lie: .95 }, green: { e: .25, keep: .56, roll: 1.05, name: 'Green' }, sand: { e: .05, keep: .22, roll: 9, name: 'Sand', lie: .78 }, ice: { e: .55, keep: .93, roll: .5, name: 'Ice' }, water: { e: 0, keep: 0, roll: 9, name: 'Water' } };
const n = new THREE.Vector3(), G = 9.8, CUP = .15;
export const ball = () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, curve: 0, mode: 'rest', t: 0, tree: null, sx: 0, sz: 0, land: 0, lx: 0, lz: 0, hop: 0 });
// club, aim (radians, + = right), power 0..1, path error (radians), curve −1..1
export function launch(b, club, aim, power, path, curve, lie = 1) {
  const c = CLUBS[club], a = aim + path; b.t = 0; b.tree = null; b.land = 0; b.hop = 0; b.sx = b.x; b.sz = b.z;
  if (club === PUTT) { const v = c.v * power; b.vx = Math.sin(a) * v; b.vz = -Math.cos(a) * v; b.vy = 0; b.curve = 0; b.mode = 'roll'; return b; }
  const v = c.v * Math.sqrt(.03 + .97 * power) * (club === 4 ? 1 - (1 - lie) * .45 : lie), e = c.loft * D2R; b.vx = Math.sin(a) * v * Math.cos(e); b.vz = -Math.cos(a) * v * Math.cos(e); b.vy = v * Math.sin(e); b.curve = curve; b.mode = 'air'; return b;
}
// one step. wx, wz: wind in m/s. ev(name, strength): what happened. mag: how kindly the hole pulls a slow ball in
export function step(b, F, h, wx, wz, mag, ev) {
  b.t += h; const px = F.pin.x, pz = F.pin.z;
  if (b.mode === 'air') {
    const up = clamp((b.y - F.at(b.x, b.z)) / 14, 0, 1), rx = b.vx - wx * up, rz = b.vz - wz * up, sp = Math.sqrt(rx * rx + b.vy * b.vy + rz * rz), hs = Math.hypot(b.vx, b.vz) || 1, k = .0036 * sp, L = b.land ? 0 : .0021 * sp * Math.min(hs, 45);
    b.vx += (-rx * k - b.vz / hs * b.curve * hs * .08) * h; b.vz += (-rz * k + b.vx / hs * b.curve * hs * .08) * h; b.vy += (-G - b.vy * k + L) * h; b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h;
    if (!b.tree && b.y < 40) { const t = F.hitTree(b.x, b.y, b.z); if (t) { b.tree = t; b.vx *= .22; b.vz *= .22; b.vy *= .3; b.curve = 0; ev && ev('tree', hs); } }
    const dx = b.x - px, dz = b.z - pz; if (b.y < F.pin.y + 2.4 && b.y > F.pin.y && b.hop !== 9 && dx * dx + dz * dz < .02) { b.vx *= -.12; b.vz *= -.12; b.vy = Math.min(b.vy, 0) * .3; b.hop = 9; ev && ev('stick', hs); }
    let g = F.at(b.x, b.z), wet = g < F.wy - .02; if (wet) g = F.wy; if (b.y > g) return b.mode; b.y = g; const s = F.surf(b.x, b.z); if (!b.land) { b.land = b.t; b.lx = b.x; b.lz = b.z; } if (s === 'water') { ev && ev('water', hs); return b.mode = 'water'; }
    if (wet) n.set(0, 1, 0); else F.normal(b.x, b.z, n); const vn = b.vx * n.x + b.vy * n.y + b.vz * n.z; if (vn >= 0) return b.mode; const S = SURF[s], tx = b.vx - n.x * vn, ty = b.vy - n.y * vn, tz = b.vz - n.z * vn, e = -vn * S.e; ev && ev('land', -vn, s); b.curve = 0; b.vx = tx * S.keep + n.x * e; b.vy = ty * S.keep + n.y * e; b.vz = tz * S.keep + n.z * e; if (e < 1.3 || s === 'sand') { b.mode = 'roll'; }
    return b.mode;
  }
  if (b.mode === 'roll') {
    const s = F.surf(b.x, b.z); if (s === 'water') { ev && ev('water', 2); return b.mode = 'water'; } if (s === 'ice') n.set(0, 1, 0); else F.normal(b.x, b.z, n);
    const S = SURF[s], sp = Math.hypot(b.vx, b.vz), gx = n.x * n.y * G * .62, gz = n.z * n.y * G * .62, gs = Math.hypot(gx, gz), dx = px - b.x, dz = pz - b.z, D = Math.hypot(dx, dz);
    if (D < CUP && sp < 3.4) { ev && ev('cup', sp); return b.mode = 'cup'; } if (D < .5 && sp < 2.4 && mag) { b.vx += dx / D * mag * h; b.vz += dz / D * mag * h; }
    if (sp < S.roll * h + .03 && gs < S.roll * 1.02) { b.vx = b.vy = b.vz = 0; return b.mode = 'rest'; }
    const dec = Math.min(sp, S.roll * h); if (sp > 1e-4) { b.vx -= b.vx / sp * dec; b.vz -= b.vz / sp * dec; } b.vx += gx * h; b.vz += gz * h; b.x += b.vx * h; b.z += b.vz * h; let g = F.at(b.x, b.z); if (g < F.wy - .02 && F.H.ice) g = F.wy; const vy = (g - b.y) / h;
    if (g < b.y - .02 && vy < b.vy - G * h * 3 && sp > 2.5) { b.vy = Math.max(-1, Math.min(0, b.vy)); b.mode = 'air'; b.y -= .001; return b.mode; } b.vy = clamp(vy, -6, 6); b.y = g; if (!F.inside(b.x, b.z)) { b.vx = b.vz = b.vy = 0; b.mode = 'rest'; } if (b.t > 26) b.mode = 'rest'; return b.mode;
  }
  return b.mode;
}
export const DONE = m => m === 'rest' || m === 'water' || m === 'cup';
export function run(b, F, wx, wz, mag, h = 1 / 60, path = null, every = 6) { for (let i = 0; i < 1800 && !DONE(b.mode); i++) { step(b, F, h, wx, wz, mag, null); if (path && i % every === 0) path.push(b.x, b.y, b.z); } return b; }
