// Music: original synthesized tracks + beat-synced block maps, and beat detection for your own audio files.
import { AC, master, audio, getNoise, quality } from './core.js?v=43';
import { load } from './baked.js?v=43';

export function rng(seed) {
  return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

// mel: the tune over four bars, [16th step, semitones above the root, length in 16ths]. The blocks follow it. major: brighter arpeggio.
export const TRACKS = [
  { id: 'comet', name: 'Candy Comet', bpm: 100, level: 0, label: 'Easy', root: 60, color: '#ff9adf', seed: 7, speed: 7.5, style: 'bright', prog: [[0, 4, 7], [-5, -1, 2], [-3, 0, 4], [-7, -3, 0]],
    mel: [[0, 7, 4], [4, 9, 2], [6, 7, 2], [8, 4, 4], [12, 7, 4], [16, 14, 4], [20, 11, 4], [24, 7, 8], [32, 12, 4], [36, 9, 2], [38, 12, 2], [40, 16, 4], [44, 12, 4], [48, 9, 4], [52, 12, 4], [56, 14, 2], [58, 16, 2], [60, 14, 4]] },
  { id: 'drive', name: 'Neon Drive', bpm: 108, level: 0, label: 'Easy', root: 57, color: '#2de2ff', seed: 11, speed: 8, style: 'drive', prog: [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]],
    mel: [[0, 7, 3], [3, 10, 3], [6, 12, 2], [8, 10, 4], [12, 7, 4], [16, 8, 3], [19, 12, 3], [22, 15, 2], [24, 12, 8], [32, 7, 3], [35, 10, 3], [38, 15, 2], [40, 14, 4], [44, 10, 4], [48, 10, 3], [51, 14, 3], [54, 17, 2], [56, 14, 4], [60, 10, 4]] },
  { id: 'rain', name: 'Laser Rain', bpm: 124, level: 1, label: 'Normal', root: 55, color: '#ff2d78', seed: 23, speed: 10, style: 'club', prog: [[0, 3, 7], [-2, 2, 5], [-4, 0, 3], [-5, -2, 2]],
    mel: [[0, 12, 2], [2, 12, 2], [4, 15, 4], [8, 14, 2], [10, 12, 2], [12, 7, 4], [16, 10, 2], [18, 10, 2], [20, 14, 4], [24, 17, 4], [28, 14, 4], [32, 8, 2], [34, 12, 2], [36, 15, 4], [40, 19, 4], [44, 15, 4], [48, 7, 4], [52, 10, 4], [56, 14, 2], [58, 12, 2], [60, 10, 4]] },
  { id: 'clock', name: 'Overclock', bpm: 140, level: 2, label: 'Hard', root: 53, color: '#ffb52d', seed: 37, speed: 12, style: 'hard', prog: [[0, 3, 7], [3, 7, 10], [-4, 0, 3], [-2, 2, 5]],
    mel: [[0, 0, 2], [3, 12, 1], [4, 12, 2], [6, 7, 2], [8, 15, 2], [10, 14, 2], [12, 12, 2], [14, 7, 2], [16, 3, 2], [19, 15, 1], [20, 15, 2], [22, 10, 2], [24, 19, 2], [26, 17, 2], [28, 15, 2], [30, 10, 2], [32, 8, 2], [35, 20, 1], [36, 20, 2], [38, 15, 2], [40, 12, 2], [42, 15, 2], [44, 20, 4], [48, 10, 2], [51, 22, 1], [52, 22, 2], [54, 17, 2], [56, 14, 2], [58, 17, 2], [60, 22, 4]] }
];
const SECTIONS = [['intro', 2], ['build', 6], ['drop', 12], ['break', 4], ['build', 2], ['drop', 12], ['outro', 2]];

// ---------- cut directions (angle of the arrow in world XY: x right, y up) ----------
export const DIR = { down: -Math.PI / 2, up: Math.PI / 2, left: Math.PI, right: 0 };

// Turn a list of times into blocks with a natural swing flow (down, up, down…) for one saber.
export function flowNotes(times, level, seed, beat = .5) {
  const R = rng(seed), notes = [];
  let down = true, lane = 1, prevT = -10, hor = false;
  for (const t of times) {
    const gap = t - prevT; prevT = t;
    if (gap > 1.4) down = true;                     // after a pause, start with a fresh downswing
    let dir = down ? DIR.down : DIR.up, dot = false, row;
    const r = R();
    if (level === 0 && r < .12) dot = true;
    else if (level >= 1 && r < .26) dir += (R() < .5 ? -1 : 1) * Math.PI / 4;            // diagonals
    else if (level >= 1 && r < .34 && gap < 1.4) { hor = !hor; dir = hor ? DIR.left : DIR.right; }
    if (Math.abs(Math.sin(dir)) > .5) row = down ? (R() < .6 ? 1 : 2) : (R() < .6 ? 1 : 0);
    else row = 1;
    lane = Math.max(0, Math.min(3, lane + Math.round((R() - .5) * 2.2)));
    if (Math.abs(Math.cos(dir)) > .9) lane = dir === DIR.left ? Math.max(lane, 2) : Math.min(lane, 1); // horizontal: start on the far side
    notes.push({ t, type: 'block', dir, dot, lane, row });
    if (level >= 1 && R() < .1 && gap >= beat * .99) {
      const bl = lane < 2 ? 3 : 0;
      notes.push({ t, type: 'bomb', lane: bl, row: R() < .5 ? 0 : 2 });
    }
    down = !down;
  }
  return notes;
}

// ---------- synth voices ----------
export function voice(bus, at) {
  const a = AC;
  return {
    kick(v = 1) {
      const o = a.createOscillator(), g = a.createGain();
      o.frequency.setValueAtTime(150, at); o.frequency.exponentialRampToValueAtTime(42, at + .12);
      g.gain.setValueAtTime(.95 * v, at); g.gain.exponentialRampToValueAtTime(.001, at + .38);
      o.connect(g).connect(bus); o.start(at); o.stop(at + .4);
    },
    snare(v = 1) {
      const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
      s.buffer = getNoise(); f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = .7;
      g.gain.setValueAtTime(.42 * v, at); g.gain.exponentialRampToValueAtTime(.001, at + .18);
      s.connect(f).connect(g).connect(bus); s.start(at, Math.random() * .5); s.stop(at + .2);
      const o = a.createOscillator(), g2 = a.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(200, at);
      g2.gain.setValueAtTime(.18 * v, at); g2.gain.exponentialRampToValueAtTime(.001, at + .1);
      o.connect(g2).connect(bus); o.start(at); o.stop(at + .12);
    },
    hat(open, v = 1) {
      const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), d = open ? .2 : .045;
      s.buffer = getNoise(); f.type = 'highpass'; f.frequency.value = 7500;
      g.gain.setValueAtTime(.11 * v, at); g.gain.exponentialRampToValueAtTime(.001, at + d);
      s.connect(f).connect(g).connect(bus); s.start(at, Math.random() * .5); s.stop(at + d + .02);
    },
    crash() {
      const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
      s.buffer = getNoise(); f.type = 'highpass'; f.frequency.value = 4500;
      g.gain.setValueAtTime(.16, at); g.gain.exponentialRampToValueAtTime(.001, at + 1.6);
      s.connect(f).connect(g).connect(bus); s.start(at); s.stop(at + 1.7);
    },
    riser(dur) {
      const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
      s.buffer = getNoise(); s.loop = true; f.type = 'bandpass'; f.Q.value = 2;
      f.frequency.setValueAtTime(400, at); f.frequency.exponentialRampToValueAtTime(7000, at + dur);
      g.gain.setValueAtTime(.001, at); g.gain.exponentialRampToValueAtTime(.16, at + dur);
      s.connect(f).connect(g).connect(bus); s.start(at); s.stop(at + dur);
    },
    bass(m, dur) {
      const o = a.createOscillator(), f = a.createBiquadFilter(), g = a.createGain();
      o.type = 'sawtooth'; o.frequency.value = mtof(m);
      f.type = 'lowpass'; f.Q.value = 6; f.frequency.setValueAtTime(1100, at); f.frequency.exponentialRampToValueAtTime(220, at + dur);
      g.gain.setValueAtTime(.001, at); g.gain.linearRampToValueAtTime(.28, at + .008); g.gain.exponentialRampToValueAtTime(.001, at + dur);
      o.connect(f).connect(g).connect(bus); o.start(at); o.stop(at + dur + .02);
    },
    arp(m, dur, send, v = 1) {
      const o = a.createOscillator(), f = a.createBiquadFilter(), g = a.createGain();
      o.type = 'square'; o.frequency.value = mtof(m);
      f.type = 'lowpass'; f.frequency.setValueAtTime(3200, at); f.frequency.exponentialRampToValueAtTime(900, at + dur);
      g.gain.setValueAtTime(.055 * v, at); g.gain.exponentialRampToValueAtTime(.001, at + dur);
      o.connect(f).connect(g); g.connect(bus); if (send) g.connect(send);
      o.start(at); o.stop(at + dur + .02);
    },
    lead(m, dur, send, v = 1, style) {
      const g = a.createGain(), f = a.createBiquadFilter(), bright = style === 'bright', pk = (bright ? .1 : .075) * v; f.type = 'lowpass'; f.Q.value = 2; f.frequency.setValueAtTime(bright ? 5200 : 900, at); f.frequency.linearRampToValueAtTime(bright ? 2600 : 4200, at + .05); f.frequency.exponentialRampToValueAtTime(1300, at + dur);
      g.gain.setValueAtTime(.0001, at); g.gain.linearRampToValueAtTime(pk, at + .012); g.gain.setValueAtTime(pk, at + dur * .55); g.gain.exponentialRampToValueAtTime(.001, at + dur * 1.15); f.connect(g).connect(bus); if (send) g.connect(send);
      const lfo = a.createOscillator(), lg = a.createGain(); lfo.frequency.value = 5.6; lg.gain.setValueAtTime(0, at); lg.gain.linearRampToValueAtTime(dur > .3 ? 11 : 0, at + dur * .8); lfo.connect(lg); lfo.start(at); lfo.stop(at + dur * 1.2);
      for (const [ty, det, k] of bright ? [['triangle', 0, 1.6], ['square', 5, .3]] : [['sawtooth', -9, .7], ['sawtooth', 9, .7], ['square', -1200, .35]]) { const o = a.createOscillator(), og = a.createGain(); o.type = ty; o.frequency.value = mtof(m); o.detune.value = det; lg.connect(o.detune); og.gain.value = k; o.connect(og).connect(f); o.start(at); o.stop(at + dur * 1.2); }
    },
    bell(m, dur, send, v = 1) { for (const [r, k, d] of [[1, 1, 1], [2.76, .35, .5], [5.4, .14, .25]]) { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = mtof(m) * r; g.gain.setValueAtTime(.09 * v * k, at); g.gain.exponentialRampToValueAtTime(.0005, at + dur * d); o.connect(g).connect(bus); if (send) g.connect(send); o.start(at); o.stop(at + dur * d + .02); } },
    stab(ms, dur, send, v = 1) { const f = a.createBiquadFilter(), g = a.createGain(); f.type = 'lowpass'; f.Q.value = 3; f.frequency.setValueAtTime(3400, at); f.frequency.exponentialRampToValueAtTime(500, at + dur); g.gain.setValueAtTime(.05 * v, at); g.gain.exponentialRampToValueAtTime(.001, at + dur); f.connect(g).connect(bus); if (send) g.connect(send); for (const m of ms) for (const det of [-11, 11]) { const o = a.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = det; o.connect(f); o.start(at); o.stop(at + dur + .02); } },
    sub(m, dur) { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = mtof(m); g.gain.setValueAtTime(.001, at); g.gain.linearRampToValueAtTime(.3, at + .015); g.gain.setValueAtTime(.3, at + dur * .7); g.gain.linearRampToValueAtTime(.001, at + dur); o.connect(g).connect(bus); o.start(at); o.stop(at + dur + .02); },
    clap(v = 1) { for (const d of [0, .011, .024]) { const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), l = d > .02 ? .16 : .02; s.buffer = getNoise(); f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 1.1; g.gain.setValueAtTime(.34 * v, at + d); g.gain.exponentialRampToValueAtTime(.001, at + d + l); s.connect(f).connect(g).connect(bus); s.start(at + d, Math.random() * .5); s.stop(at + d + l + .02); } },
    impact() { const o = a.createOscillator(), g = a.createGain(); o.frequency.setValueAtTime(90, at); o.frequency.exponentialRampToValueAtTime(28, at + .9); g.gain.setValueAtTime(.8, at); g.gain.exponentialRampToValueAtTime(.001, at + 1.4); o.connect(g).connect(bus); o.start(at); o.stop(at + 1.5); },
    pad(ms, dur) {
      for (const m of ms) for (const det of [-7, 7]) {
        const o = a.createOscillator(), f = a.createBiquadFilter(), g = a.createGain();
        o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = det;
        f.type = 'lowpass'; f.frequency.value = 1400;
        g.gain.setValueAtTime(.001, at); g.gain.linearRampToValueAtTime(.028, at + dur * .3); g.gain.linearRampToValueAtTime(.001, at + dur);
        o.connect(f).connect(g).connect(bus); o.start(at); o.stop(at + dur + .05);
      }
    }
  };
}

// ---------- a playable song (synth or file) ----------
// The game runs on its own clock (performance.now), so it plays even when the TV browser blocks sound
// until someone clicks it. Audio attaches in sync whenever the AudioContext is running.
const now = () => performance.now() / 1000;
class Playback {
  constructor() { this.playing = false; this.paused = false; this.p0 = 0; this.pausedAt = 0; this.audioOn = false; this.duration = 0; }
  time() { if (!this.playing) return -99; return this.paused ? this.pausedAt : now() - this.p0; }
  hasSound() { return this.audioOn; }
  acAt(t) { return AC.currentTime + (t - this.time()); }      // song time → AudioContext time
  start(delay = .8) {
    audio();
    this.p0 = now() + delay; this.playing = true; this.paused = false;
    this.tick(); this.timer = setInterval(() => this.tick(), 40);
  }
  tick() {
    if (!this.playing) return;
    const ok = AC && AC.state === 'running' && !this.paused;
    if (ok && !this.audioOn) { this.audioOn = true; this.attach(); }
    else if (!ok && this.audioOn) { this.audioOn = false; this.detach(); }
    if (this.audioOn) this.pump();
  }
  makeBus() { this.bus = AC.createGain(); this.bus.gain.value = 1; this.bus.connect(master); }
  dropBus() {
    const b = this.bus; this.bus = null;
    if (b) { try { b.gain.setTargetAtTime(0, AC.currentTime, .03); setTimeout(() => b.disconnect(), 300); } catch (_) {} }
  }
  pause() { if (!this.playing || this.paused) return; this.pausedAt = this.time(); this.paused = true; this.tick(); }
  resume() { if (!this.paused) return; this.p0 = now() - this.pausedAt; this.paused = false; this.tick(); }
  stop() { if (this.audioOn) this.detach(); this.audioOn = false; this.playing = false; clearInterval(this.timer); }
  pump() {}
}

const DRY = { kick: 1, snare: 1, hat: 1, crash: 1, clap: 1, impact: 1 };
let _hall = null;
function hall() { if (_hall && _hall.ac === AC) return _hall.b; const n = AC.sampleRate * 1.7 | 0, b = AC.createBuffer(2, n, AC.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { y += ((Math.random() * 2 - 1) - y) * .45; d[i] = y * Math.pow(1 - i / n, 3.2); } } _hall = { ac: AC, b }; return b; }
export class SynthSong extends Playback {
  constructor(tr, opts = {}) {
    super();
    this.tr = tr; this.name = tr.name; this.opts = opts;
    const spb = 60 / tr.bpm, bar = 4 * spb;
    this.spb = spb;
    const ev = [], cand = [], pulses = [];
    let b = 0;
    const L = tr.level;
    for (const [sec, nb] of SECTIONS) {
      for (let i = 0; i < nb; i++, b++) {
        const t0 = b * bar, ch = tr.prog[b % 4], root = tr.root + ch[0];
        const last = i === nb - 1;
        if (i === 0 && (sec === 'drop' || sec === 'outro')) ev.push({ t: t0, k: 'crash' });
        if (i === 0 && sec === 'build') ev.push({ t: t0, k: 'riser', d: nb * bar });
        if (sec !== 'drop') ev.push({ t: t0, k: 'pad', ms: ch.map(c => tr.root - 12 + c), d: bar });
        for (let beat = 0; beat < 4; beat++) {
          const tb = t0 + beat * spb;
          const kick = sec === 'drop' || (sec === 'build' && (nb <= 2 || i >= nb - 4)) || (sec === 'outro' && i === 0 && beat === 0);
          if (kick) { ev.push({ t: tb, k: 'kick' }); pulses.push(tb); }
          if (sec === 'drop' && (beat === 1 || beat === 3)) ev.push({ t: tb, k: 'snare' });
          if (sec === 'drop' || (sec === 'build' && i >= 2)) {
            ev.push({ t: tb + spb / 2, k: 'hat', open: sec === 'drop' && beat === 3 });
            if (tr.level >= 1 && sec === 'drop') { ev.push({ t: tb + spb / 4, k: 'hat', v: .5 }); ev.push({ t: tb + spb * .75, k: 'hat', v: .5 }); }
          }
          if (sec === 'drop') {
            ev.push({ t: tb + spb / 2, k: 'bass', m: root - 24, d: spb * .45 });
            if (tr.level === 2 && beat % 2 === 0) ev.push({ t: tb + spb * .75, k: 'bass', m: root - 12, d: spb * .2 });
          }
          if (sec === 'build' && last) for (let s = 0; s < 4; s++) ev.push({ t: tb + s * spb / 4, k: 'snare', v: .25 + .75 * (beat * 4 + s) / 16 });
          if (sec !== 'outro') {
            const tones = [ch[0], ch[1], ch[2], ch[0] + 12, ch[2], ch[1], ch[0] + 12, ch[1] + 12];
            for (let s = 0; s < 4; s++) {
              if (sec === 'intro' && s % 2) continue;
              const vol = sec === 'intro' ? .5 : sec === 'break' ? .8 : 1;
              ev.push({ t: tb + s * spb / 4, k: 'arp', m: tr.root + tones[(beat * 4 + s) % 8], d: spb * .3, v: vol });
            }
          }
          const every = { intro: 0, build: L === 0 ? 4 : 2, drop: L === 0 ? 2 : 1, break: L === 0 ? 4 : 2, outro: 0 }[sec];
          if (sec === 'build' && nb <= 2 && L > 0) cand.push(tb);
          else if (every && (b * 4 + beat) % every === 0 && !(sec === 'build' && last && beat === 3)) cand.push(tb);
          if (L === 2 && sec === 'drop' && beat === 3 && i % 2 === 1) cand.push(tb + spb / 2);
          if (sec === 'outro' && i === 0 && beat === 0) cand.push(tb);
        }
      }
    }
    if (tr.mel) {                                                  // tune, sub bass, chord stabs, claps, impacts; the second drop is lifted
      let k = 0, drops = 0; const s16 = spb / 4, up = 12, tune = [];
      for (const [sec, nb] of SECTIONS) {
        if (sec === 'drop') { drops++; ev.push({ t: k * bar, k: 'impact' }); } if (sec === 'break') ev.push({ t: k * bar, k: 'impact' });
        for (let i = 0; i < nb; i++, k++) {
          const t0 = k * bar, ch = tr.prog[k % 4], root = tr.root + ch[0], mb = k % 4, lift = sec === 'drop' && drops === 2 && i >= 8 ? 12 : 0;
          if (sec === 'drop') { ev.push({ t: t0, k: 'sub', m: root - 24, d: bar * .96 }); for (const q of tr.style === 'club' ? [2, 6, 10, 14] : tr.style === 'hard' ? [3, 6, 10, 13] : [6, 14]) ev.push({ t: t0 + q * s16, k: 'stab', ms: ch.map(c => tr.root + c), d: s16 * 1.6, v: tr.style === 'club' ? 1 : .8 }); for (const q of [4, 12]) ev.push({ t: t0 + q * s16, k: 'clap', v: .8 }); if (i % 4 === 3) for (const q of [13, 14, 15]) ev.push({ t: t0 + q * s16, k: 'snare', v: .5 + (q - 13) * .2 }); }
          if (sec === 'intro' || sec === 'outro') continue; if (sec === 'build' && nb > 2 && i < 2) continue;
          for (const [st, n, len] of tr.mel) if ((st >> 4) === mb) { const t = t0 + (st - mb * 16) * s16; ev.push({ t, k: sec === 'drop' ? 'lead' : 'bell', m: tr.root + n + (sec === 'drop' ? lift : up), d: sec === 'drop' ? len * s16 * .95 : 1.1, v: sec === 'build' ? .7 : lift ? .7 : 1 }); if (lift) ev.push({ t, k: 'lead', m: tr.root + n, d: len * s16 * .95, v: .7 }); if (sec === 'drop') tune.push(t); }
        }
      }
      // in the drops the blocks fall on notes of the tune, never closer than a hand can follow
      const gap = [1.5, .98, .74][L] * spb, inDrop = t => { let q = 0; for (const [sec, nb] of SECTIONS) { if (t < (q + nb) * bar - .01) return sec === 'drop'; q += nb; } return false; }, keep = cand.filter(t => !inDrop(t)); let last = -9; const pickd = [];
      for (const t of tune) { const beat = Math.abs(t / spb - Math.round(t / spb)) < .02; if (t - last >= gap - .01 && (beat || L > 0)) { pickd.push(t); last = t; } } cand.length = 0; cand.push(...keep, ...pickd); cand.sort((x, y) => x - y);
      for (let i = cand.length - 1; i > 0; i--) if (cand[i] - cand[i - 1] < .3) cand.splice(i, 1);
    }
    ev.sort((x, y) => x.t - y.t);
    this.events = opts.noDrums ? ev.filter(e => !['kick', 'snare', 'hat', 'crash', 'clap', 'impact'].includes(e.k)) : ev;
    this.pulses = pulses; this.bars = b; this.bar = bar;
    this.sections = SECTIONS;
    this.duration = b * bar + 1.5;
    this.notes = flowNotes(cand.filter(t => t > 2.5), L, tr.seed, spb);
    this.speed = tr.speed;
    this.key = !opts.noDrums && quality.lite && tr.id ? 'track-' + tr.id : null; if (this.key) load(this.key);
  }
  // light graphics: the same score pre-rendered, started at the song clock's position
  playBaked(e) { const t = this.time(), s = this.src = AC.createBufferSource(), g = AC.createGain(); s.buffer = e.buf; g.gain.value = e.g; s.connect(g).connect(this.bus); const off = e.ls + Math.max(0, t); if (off < e.buf.duration) s.start(AC.currentTime + Math.max(0, -t), off); this.t0 = AC.currentTime - t; }
  stopBaked() { const s = this.src; this.src = null; if (s) try { s.stop(AC.currentTime + .1); } catch (_) {} }
  attach() {
    this.makeBus(); this.src = null; const e = this.key && load(this.key); if (e && e.buf) { this.baked = e; this.playBaked(e); return; } this.baked = null;
    const d = AC.createDelay(1), fb = AC.createGain(), wet = AC.createGain(), duck = this.duck = AC.createGain(); duck.connect(this.bus);
    d.delayTime.value = this.spb * .75; fb.gain.value = .32; wet.gain.value = .35;
    d.connect(fb).connect(d); d.connect(wet).connect(duck);
    this.send = d; if (this.tr.mel) { const r = AC.createConvolver(), rg = AC.createGain(); r.buffer = hall(); rg.gain.value = .5; d.connect(r); r.connect(rg).connect(duck); }
    // skip to "now"; a pad or riser already sounding is restarted part-way through by scheduling it immediately
    const t = this.time();
    this.i = 0;
    while (this.i < this.events.length && this.events[this.i].t < t - .02) this.i++;
  }
  // sixteen bands, 0..1, for the stage: driven by the score itself, so they move even when the TV has no sound
  levels(L, dt) {
    for (let i = 0; i < 16; i++) L[i] *= Math.exp(-dt * (i < 3 ? 7 : 5)); const t = this.time(); if (this.lt == null || t < this.lt - .1) { this.li = 0; } this.lt = t; const hit = (i, v) => { for (let d = -1; d < 2; d++) if (i + d >= 0 && i + d < 16) L[i + d] = Math.max(L[i + d], v * (d ? .6 : 1)); };
    while ((this.li || 0) < this.events.length && this.events[this.li || 0].t <= t) { const e = this.events[this.li = this.li || 0]; this.li++; if (e.t < t - .2) continue; const k = e.k; if (k === 'kick') hit(0, 1); else if (k === 'bass' || k === 'sub') hit(2, .8); else if (k === 'snare' || k === 'clap') hit(8, .9 * (e.v || 1)); else if (k === 'hat') hit(14, .6); else if (k === 'crash' || k === 'impact') for (let i = 0; i < 16; i++) L[i] = 1; else if (e.m) hit(Math.max(3, Math.min(13, Math.round((e.m - this.tr.root + 12) / 3.2) + 2)), k === 'arp' ? .5 : .95); else if (e.ms) { hit(4, .5); hit(6, .5); hit(10, .4); } }
  }
  detach() { this.stopBaked(); this.dropBus(); }
  pump() {
    if (this.baked) { if (Math.abs(AC.currentTime - this.t0 - this.time()) > .06) { this.stopBaked(); this.playBaked(this.baked); } return; }
    const t = this.time(), until = t + .3;
    while (this.i < this.events.length && this.events[this.i].t < until) {
      const e = this.events[this.i++];
      const at = this.acAt(e.t);
      if (at < AC.currentTime - .02) continue;
      const T = Math.max(at, AC.currentTime), rich = !!this.tr.mel, v = voice(rich && !DRY[e.k] ? this.duck : this.bus, T);
      if (rich && e.k === 'kick') { const g = this.duck.gain; g.setValueAtTime(.38, T); g.linearRampToValueAtTime(1, T + this.spb * .55); }      // everything else breathes with the kick
      if (e.k === 'lead') { v.lead(e.m, e.d, this.send, e.v, this.tr.style); continue; } if (e.k === 'bell') { v.bell(e.m, e.d, this.send, e.v); continue; } if (e.k === 'stab') { v.stab(e.ms, e.d, this.send, e.v); continue; } if (e.k === 'sub') { v.sub(e.m, e.d); continue; } if (e.k === 'clap') { v.clap(e.v); continue; }
      if (e.k === 'arp') v.arp(e.m, e.d, this.send, e.v);
      else if (e.k === 'bass') v.bass(e.m, e.d);
      else if (e.k === 'pad') v.pad(e.ms, e.d);
      else if (e.k === 'riser') v.riser(e.d);
      else if (e.k === 'hat') v.hat(e.open, e.v);
      else if (e.k === 'snare') v.snare(e.v);
      else v[e.k]();
    }
  }
}

export class FileSong extends Playback {
  constructor(name, buffer, times, level = 1) {
    super();
    this.name = name; this.buffer = buffer; this.duration = buffer.duration + .5;
    this.pulses = times.slice();
    this.notes = flowNotes(times, level, 99, .4);
    this.speed = [8, 10, 11][level];
  }
  attach() {
    this.makeBus();
    const t = this.time();
    if (t >= this.buffer.duration) return;
    this.src = AC.createBufferSource(); this.src.buffer = this.buffer; this.src.connect(this.bus); this.an = AC.createAnalyser(); this.an.fftSize = 512; this.an.smoothingTimeConstant = .5; this.bus.connect(this.an); this.fd = new Uint8Array(256);
    if (t < 0) this.src.start(this.acAt(0)); else this.src.start(AC.currentTime, t);
  }
  levels(L, dt) { if (this.an && this.audioOn) { this.an.getByteFrequencyData(this.fd); for (let i = 0; i < 16; i++) { const a = Math.floor(Math.pow(i / 16, 1.8) * 170), b = Math.max(a + 1, Math.floor(Math.pow((i + 1) / 16, 1.8) * 170)); let m = 0; for (let k = a; k < b; k++) m = Math.max(m, this.fd[k]); L[i] = Math.max(L[i] * Math.exp(-dt * 6), Math.pow(m / 255, 2)); } } else for (let i = 0; i < 16; i++) L[i] *= Math.exp(-dt * 5); }
  detach() { if (this.src) { try { this.src.stop(); } catch (_) {} this.src = null; } this.dropBus(); }
}

// ---------- beat detection for the player's own audio ----------
export async function analyzeFile(file, level = 1, onProgress = () => {}) {
  audio();
  const arr = await file.arrayBuffer();
  onProgress('Decoding…');
  const buf = await AC.decodeAudioData(arr);
  onProgress('Finding the beats…');
  await new Promise(r => setTimeout(r, 20));
  const sr = buf.sampleRate, n = buf.length, chs = buf.numberOfChannels;
  const c0 = buf.getChannelData(0), c1 = chs > 1 ? buf.getChannelData(1) : null;
  const hop = Math.round(sr * .01), frames = Math.floor(n / hop);
  const lowE = new Float32Array(frames), hiE = new Float32Array(frames);
  const a = 1 - Math.exp(-2 * Math.PI * 180 / sr);
  let y = 0;
  for (let f = 0, i = 0; f < frames; f++) {
    let el = 0, eh = 0;
    for (let k = 0; k < hop; k++, i++) {
      const x = c1 ? (c0[i] + c1[i]) * .5 : c0[i];
      y += a * (x - y);
      el += y * y; const h = x - y; eh += h * h;
    }
    lowE[f] = Math.log(1 + 200 * el / hop); hiE[f] = Math.log(1 + 200 * eh / hop);
  }
  const flux = new Float32Array(frames);
  for (let f = 1; f < frames; f++) flux[f] = 1.6 * Math.max(0, lowE[f] - lowE[f - 1]) + Math.max(0, hiE[f] - hiE[f - 1]);
  // adaptive threshold over ±0.5 s
  const W = 50, pre = new Float64Array(frames + 1);
  for (let f = 0; f < frames; f++) pre[f + 1] = pre[f] + flux[f];
  let mx = 0; for (let f = 0; f < frames; f++) mx = Math.max(mx, flux[f]);
  const cands = [];
  for (let f = 3; f < frames - 3; f++) {
    const lo = Math.max(0, f - W), hi = Math.min(frames, f + W), mean = (pre[hi] - pre[lo]) / (hi - lo);
    if (flux[f] < mean * 1.7 + mx * .04) continue;
    let peak = true; for (let k = -4; k <= 4; k++) if (k && flux[f + k] > flux[f]) { peak = false; break; }
    if (peak) cands.push({ t: f * hop / sr, s: flux[f] / (mean + 1e-6) });
  }
  // enforce spacing, keeping the stronger onset when two are too close
  const minGap = [.55, .38, .28][level];
  const kept = [];
  for (const c of cands) {
    if (c.t < 2.2 || c.t > buf.duration - .8) continue;
    const p = kept[kept.length - 1];
    if (p && c.t - p.t < minGap) { if (c.s > p.s * 1.25) kept[kept.length - 1] = c; continue; }
    kept.push(c);
  }
  return { buffer: buf, times: kept.map(c => c.t) };
}
