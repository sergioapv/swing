// Music: three original synthesized tracks + beat-synced block maps, and beat detection for your own audio files.
import { AC, master, audio, getNoise } from './core.js?v=11';

export function rng(seed) {
  return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

export const TRACKS = [
  { id: 'drive', name: 'Neon Drive', bpm: 108, level: 0, label: 'Easy', root: 57, color: '#2de2ff', seed: 11, speed: 8,
    prog: [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]] },
  { id: 'rain', name: 'Laser Rain', bpm: 124, level: 1, label: 'Normal', root: 55, color: '#ff2d78', seed: 23, speed: 10,
    prog: [[0, 3, 7], [-2, 2, 5], [-4, 0, 3], [-5, -2, 2]] },
  { id: 'clock', name: 'Overclock', bpm: 140, level: 2, label: 'Hard', root: 53, color: '#ffb52d', seed: 37, speed: 12,
    prog: [[0, 3, 7], [3, 7, 10], [-4, 0, 3], [-2, 2, 5]] }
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
    ev.sort((x, y) => x.t - y.t);
    this.events = opts.noDrums ? ev.filter(e => !['kick', 'snare', 'hat', 'crash'].includes(e.k)) : ev;
    this.pulses = pulses; this.bars = b; this.bar = bar;
    this.sections = SECTIONS;
    this.duration = b * bar + 1.5;
    this.notes = flowNotes(cand.filter(t => t > 2.5), L, tr.seed, spb);
    this.speed = tr.speed;
  }
  attach() {
    this.makeBus();
    const d = AC.createDelay(1), fb = AC.createGain(), wet = AC.createGain();
    d.delayTime.value = this.spb * .75; fb.gain.value = .32; wet.gain.value = .35;
    d.connect(fb).connect(d); d.connect(wet).connect(this.bus);
    this.send = d;
    // skip to "now"; a pad or riser already sounding is restarted part-way through by scheduling it immediately
    const t = this.time();
    this.i = 0;
    while (this.i < this.events.length && this.events[this.i].t < t - .02) this.i++;
  }
  detach() { this.dropBus(); }
  pump() {
    const t = this.time(), until = t + .3;
    while (this.i < this.events.length && this.events[this.i].t < until) {
      const e = this.events[this.i++];
      const at = this.acAt(e.t);
      if (at < AC.currentTime - .02) continue;
      const v = voice(this.bus, Math.max(at, AC.currentTime));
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
    this.src = AC.createBufferSource(); this.src.buffer = this.buffer; this.src.connect(this.bus);
    if (t < 0) this.src.start(this.acAt(0)); else this.src.start(AC.currentTime, t);
  }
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
