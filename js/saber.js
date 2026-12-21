// Shared lightsaber model + helpers (Beat Slash look), used by the duel.
import { THREE } from './core.js?v=14';

export function makeSaber(color, len = 1.22) {
  const g = new THREE.Group();
  const hg = new THREE.CylinderGeometry(.026, .03, .24, 16); hg.rotateX(Math.PI / 2);
  const handle = new THREE.Mesh(hg, new THREE.MeshStandardMaterial({ color: 0x2a2a35, metalness: .9, roughness: .3 }));
  handle.position.z = .06; g.add(handle);
  const cg = new THREE.CylinderGeometry(.034, .034, .03, 16); cg.rotateX(Math.PI / 2);
  const collar = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ color: 0xc0c4d0, metalness: 1, roughness: .2 }));
  collar.position.z = -.07; g.add(collar);
  const blade = new THREE.Group(); g.add(blade);
  const layers = [[.011, 0xffffff, 1, false], [.028, color, .75, true], [.06, color, .22, true], [.11, color, .08, true]];
  for (const [r, c, o, add] of layers) {
    const geo = new THREE.CylinderGeometry(r, r, len, 16); geo.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: !add }));
    m.position.z = -(.08 + len / 2); blade.add(m);
  }
  g.userData = { blade, len };
  return g;
}

// closest distance between segments p1-q1 and p2-q2 (returns { d, a, b } with the closest points)
const _d1 = new THREE.Vector3(), _d2 = new THREE.Vector3(), _r = new THREE.Vector3();
export function segSeg(p1, q1, p2, q2) {
  _d1.subVectors(q1, p1); _d2.subVectors(q2, p2); _r.subVectors(p1, p2);
  const a = _d1.dot(_d1), e = _d2.dot(_d2), f = _d2.dot(_r);
  let s, t;
  const c = _d1.dot(_r), b = _d1.dot(_d2), den = a * e - b * b;
  s = den > 1e-9 ? Math.min(1, Math.max(0, (b * f - c * e) / den)) : 0;
  t = (b * s + f) / e;
  if (t < 0) { t = 0; s = Math.min(1, Math.max(0, -c / a)); }
  else if (t > 1) { t = 1; s = Math.min(1, Math.max(0, (b - c) / a)); }
  const A = p1.clone().addScaledVector(_d1, s), B = p2.clone().addScaledVector(_d2, t);
  return { d: A.distanceTo(B), a: A, b: B };
}

// a continuous saber hum whose pitch and volume follow swing speed
export class Hum {
  constructor(AC, out, base = 82) {
    this.AC = AC; this.g = AC.createGain(); this.g.gain.value = 0; this.g.connect(out);
    this.f = AC.createBiquadFilter(); this.f.type = 'lowpass'; this.f.frequency.value = 600; this.f.connect(this.g);
    this.o1 = AC.createOscillator(); this.o1.type = 'sawtooth'; this.o1.frequency.value = base;
    this.o2 = AC.createOscillator(); this.o2.type = 'sawtooth'; this.o2.frequency.value = base * 1.012;
    this.o1.connect(this.f); this.o2.connect(this.f); this.o1.start(); this.o2.start(); this.base = base;
  }
  set(speed) {
    const t = this.AC.currentTime, k = Math.min(1, speed / 900);
    this.g.gain.setTargetAtTime(.035 + k * .09, t, .03);
    this.o1.frequency.setTargetAtTime(this.base * (1 + k * .45), t, .03);
    this.o2.frequency.setTargetAtTime(this.base * 1.012 * (1 + k * .45), t, .03);
    this.f.frequency.setTargetAtTime(500 + k * 1600, t, .03);
  }
  stop() { try { this.g.gain.setTargetAtTime(0, this.AC.currentTime, .05); setTimeout(() => { this.o1.stop(); this.o2.stop(); this.g.disconnect(); }, 300); } catch (_) {} }
}

// ---------- guard: where your hand goes when you block ----------
// A phone knows exactly how it's turned but not where it is, so the hand position comes from how you hold the saber.
// While you swing, nothing changes (the hand follows the aim, 1:1 feel). When you hold the blade across your body the
// arm moves into the matching guard: flat blade = hand up and out so the blade covers your head; upright = arm forward.
// `meet` (optional) is a point an incoming strike will pass through: the arm brings the middle of the blade there.
// All in the player's own frame: x right, y up, -z forward. g = {k, off} is the per-saber state.
export const newGuard = () => ({ k: 0, off: new THREE.Vector3() });
const _t = new THREE.Vector3();
const smooth = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export function guardHand(g, hand, dir, speed, dt, meet) {
  const slow = 1 - smooth(160, 320, speed);
  const flat = smooth(.6, .85, Math.abs(dir.x)), up = smooth(.6, .85, dir.y);
  if (meet) { _t.copy(meet).addScaledVector(dir, -.65).sub(hand); _t.multiplyScalar(slow); }
  else _t.set(-Math.sign(dir.x) * .62 * flat, .5 * flat + .1 * up, -.32 * Math.max(flat, up)).multiplyScalar(slow);
  // stay within reach of the shoulder
  _t.x = Math.max(-.8, Math.min(.8, _t.x)); _t.y = Math.max(-.5, Math.min(.8, _t.y)); _t.z = Math.max(-.7, Math.min(.1, _t.z));
  g.off.lerp(_t, 1 - Math.exp(-dt * (meet ? 16 : slow < .5 ? 20 : 11)));
  hand.add(g.off);
}
