// ---------- cheap audio for quality.lite: pre-rendered music loops (tools/audio/bake.py) and tiny engine / noise loops ----------
import { AC, audio } from './core.js?v=44';

export const DEFS = new Map();   // every Song definition seen, for the baker
export function songKey(s) { let h = 5381; for (const c of JSON.stringify(s)) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return 'song-' + h.toString(36); }

let meta = null; const cache = new Map(), rhythm = [];
const getMeta = () => meta || (meta = fetch('assets/audio/music.json').then(r => r.ok ? r.json() : {}).catch(() => ({})));
// entry.buf appears when ready; entry.failed if there is no file or it will not decode. Never blocks.
export function load(id) {
  let e = cache.get(id); if (e) return e;
  e = { buf: null, failed: false }; if (!audio()) { e.failed = true; return e; }
  cache.set(id, e);
  if (id.startsWith('track-')) { rhythm.push(id); while (rhythm.length > 1) cache.delete(rhythm.shift()); }   // full songs are big: keep one decoded
  getMeta().then(async m => {
    const q = m[id]; if (!q) throw new Error('not baked');
    const r = await fetch('assets/audio/' + id + '.mp3'); if (!r.ok) throw new Error(r.status);
    const data = await r.arrayBuffer();
    const buf = await new Promise((ok, no) => { const p = AC.decodeAudioData(data, ok, no); if (p) p.catch(no); });
    Object.assign(e, q, { buf });
  }).catch(err => { e.failed = true; console.warn('audio', id, String(err)); });
  return e;
}
// one looping source and one gain
export function loop(e, gain, dest) {
  const src = AC.createBufferSource(), g = AC.createGain(); src.buffer = e.buf; src.loop = true;
  if (e.le) { src.loopStart = e.ls; src.loopEnd = e.le; }
  g.gain.value = gain; src.connect(g).connect(dest); src.start(0, e.ls || 0); return { src, g };
}
export function end(p, fade) { try { const t = AC.currentTime; p.g.gain.setTargetAtTime(0, t, fade / 3); p.src.stop(t + fade + .1); p.src.onended = () => p.g.disconnect(); } catch (_) {} }

// ---------- engine: one rich periodic tone at REF Hz, pitched with playbackRate ----------
export const REF = 100;
const made = new Map(), SR = 22050;
export function engineBuf(waves) {
  const key = 'e' + JSON.stringify(waves); if (made.has(key)) return made.get(key);
  const L = 2, n = SR * L, b = AC.createBuffer(1, n, SR), d = b.getChannelData(0);
  for (const [type, k, v = 1] of waves) {
    const f = Math.round(REF * k * L) / L;                       // whole cycles in the loop: no click
    for (let h = 1; h * f < 1600 && h <= 24; h++) {
      let a = type === 'sine' ? (h === 1 ? 1 : 0) : type === 'sawtooth' ? (h & 1 ? 1 : -1) * .637 / h : h % 2 === 0 ? 0 : type === 'square' ? 1.273 / h : .81 * (h % 4 === 1 ? 1 : -1) / (h * h);
      a *= v / Math.sqrt(1 + Math.pow(h * f / 800, 4)); if (!a) continue;
      const w = 2 * Math.PI * f * h / SR; for (let i = 0; i < n; i++) d[i] += a * Math.sin(w * i);
    }
  }
  made.set(key, b); return b;
}
// band-passed noise (wind, tyre squeal), same level as the live filter would give
export function noiseBandBuf(f0, Q) {
  const key = 'n' + f0 + '/' + Q; if (made.has(key)) return made.get(key);
  const n = SR * 2, fade = SR / 10, b = AC.createBuffer(1, n, SR), d = b.getChannelData(0), x = new Float32Array(n + fade);
  const w = 2 * Math.PI * f0 / SR, al = Math.sin(w) / (2 * Q), b0 = al / (1 + al), a1 = -2 * Math.cos(w) / (1 + al), a2 = (1 - al) / (1 + al);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const s = Math.random() * 2 - 1, y = b0 * (s - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = s; y2 = y1; y1 = y; x[i] = y; }
  for (let i = 0; i < n; i++) d[i] = i < fade ? x[i] * (i / fade) + x[n + i] * (1 - i / fade) : x[i];
  made.set(key, b); return b;
}
