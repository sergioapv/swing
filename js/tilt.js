// Steering by tilting, the same call for every way of playing:
//   const s = tilt(player, 'wheel')  → { x, y } in degrees.  x: + = right.  y: + = away from you (push / nose down), − = towards you
//   'wheel': phone held sideways in two hands like a steering wheel · 'flat': phone flat like a tray, screen up
// Call level(player, hold) when play begins, so the way you hold it then is the middle.
// Works with a phone controller, with the phone alone (touch.tilt: 'raw' in the game's touch config), and with the mouse or a finger as fallback.
import { THREE, view, clamp, D2R } from './core.js?v=31';
const u = new THREE.Vector3(), q = new THREE.Quaternion(), S = new WeakMap(), asin = v => Math.asin(clamp(v, -1, 1)) / D2R;
function read(p, hold) {
  if (p.mode === 'mouse') { if (p.touch && p.tilt) return hold === 'wheel' ? [p.tilt.roll, -p.tilt.lean] : [p.tilt.roll, -p.tilt.lean]; return null; }
  u.set(0, 1, 0).applyQuaternion(q.copy(p.qRaw).invert());                                  // which way is up, seen from the phone: x right edge, y out of the screen, −z top edge
  if (hold === 'flat') return [asin(-u.x), asin(u.z)];
  const s = u.x < 0 ? -1 : 1; return [Math.hypot(u.x, u.z) < .25 ? 0 : Math.atan2(-u.z * s, Math.abs(u.x)) / D2R, asin(u.y)];
}
export function level(p, hold = 'wheel') { const r = read(p, hold); S.set(p, { hold, x: hold === 'flat' && r ? clamp(r[0], -20, 20) : 0, y: r ? r[1] : 0 }); if (p.touch && p.tilt) S.get(p).y = r[1]; }
export function tilt(p, hold = 'wheel') {
  const r = read(p, hold); if (!r) return { x: (p.mx / view.W - .5) * 90, y: (.5 - p.my / view.H) * 60 };      // mouse: middle of the screen is level, up = push
  let l = S.get(p); if (!l || l.hold !== hold) { level(p, hold); l = S.get(p); } return { x: r[0] - l.x, y: r[1] - l.y };
}
