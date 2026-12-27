// Instruments rendered from scratch into sample buffers: an orchestra (bowed ensembles, winds, brass, choir, plucked and struck things),
// a drum kit, a rock band and a concert hall echo. No recordings anywhere, only arithmetic.
// Runs in a worker so that nothing stutters while it works; conductor.js, drums.js and darts.js play the results.
// Pure functions, no imports: also runs in Node (see tools at the bottom).
const TAU = Math.PI * 2, mtof = m => 440 * 2 ** ((m - 69) / 12), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
let seed = 1; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, bi = () => rnd() * 2 - 1;
const F = n => new Float32Array(n | 0);
function norm(chs, peak = .9) { let m = 1e-9; for (const c of chs) for (let i = 0; i < c.length; i++) { const a = Math.abs(c[i]); if (a > m) m = a; } const k = peak / m; for (const c of chs) for (let i = 0; i < c.length; i++) c[i] *= k; return chs; }
function rmsNorm(chs, rms = .16) { let s = 0, n = 0; for (const c of chs) { for (let i = 0; i < c.length; i++) s += c[i] * c[i]; n += c.length; } const k = rms / Math.sqrt(s / n + 1e-12); for (const c of chs) for (let i = 0; i < c.length; i++) c[i] *= k; return chs; }
// second-order filter, in place. type: lp hp bp pk(gain dB)
function biquad(x, fs, type, f, q = .7, gain = 0) {
  const w = TAU * Math.min(f, fs * .49) / fs, s = Math.sin(w), c = Math.cos(w), al = s / (2 * q), A = 10 ** (gain / 40); let b0, b1, b2, a0 = 1 + al, a1 = -2 * c, a2 = 1 - al;
  if (type === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; } else if (type === 'hp') { b1 = -(1 + c); b0 = b2 = -b1 / 2; } else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; } else { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a2 = 1 - al / A; }
  b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; } return x;
}
const noiseBuf = n => { const x = F(n); for (let i = 0; i < n; i++) x[i] = bi(); return x; };

// ---------- sustained instruments: a band-limited wavetable per note, played by several slightly different people ----------
// res: body resonances [Hz, width in octaves, dB]; slope: dB per octave of the source; odd: weight of even harmonics (clarinet); air: breath or bow noise
const TIMBRE = {
  high: { slope: -6.5, res: [[275, .22, 7], [460, .2, 6], [560, .2, 5], [1100, .5, 3], [2600, .75, 8]], cut: 6500, vib: [5.6, .0042], det: .0024, air: .02, band: [3500, .8], n: 8 },
  low: { slope: -6, res: [[110, .35, 6], [190, .25, 6], [320, .4, 3], [650, .5, 4], [1500, .8, 5]], cut: 4200, vib: [5.1, .0036], det: .002, air: .018, band: [1800, .7], n: 6 },
  flute: { slope: -13, res: [[900, 1.2, 5]], cut: 6500, vib: [5.2, .003], trem: .09, det: .001, air: .05, band: [0, 1.2], n: 2 },
  oboe: { slope: -3.5, res: [[1050, .5, 13], [2900, .4, 9], [450, .5, -6]], cut: 6000, vib: [5.4, .003], trem: .05, det: .0008, air: .008, band: [3000, 1], n: 2 },
  clar: { slope: -7, res: [[1500, .7, 4], [3200, .5, 3]], cut: 5500, vib: [4.5, .0006], det: .001, air: .012, band: [2200, 1], n: 2, even: .16 },
  bassoon: { slope: -5, res: [[480, .45, 12], [1200, .4, 5]], cut: 3800, vib: [5, .0022], det: .001, air: .008, band: [1500, 1], n: 2 },
  horn: { slope: -9, res: [[420, .8, 7], [900, .6, 3]], cut: 2800, vib: [4.8, .0012], det: .0018, air: .006, band: [900, 1], n: 3 },
  tpt: { slope: -4, res: [[1300, .8, 8], [2600, .7, 5]], cut: 8000, vib: [5.3, .0014], det: .0016, air: .006, band: [3000, 1], n: 3 },
  tbn: { slope: -4.5, res: [[550, .7, 7], [1300, .8, 5]], cut: 5000, vib: [4.8, .001], det: .0016, air: .006, band: [1400, 1], n: 3 },
  choir: { slope: -6.5, res: [[720, .28, 14], [1150, .26, 12], [2850, .25, 13], [3700, .25, 9]], cut: 5000, vib: [5.5, .006], det: .005, air: .03, band: [3000, .8], n: 9, per: 1 },
  organ: { slope: -8, res: [[800, 1.5, 3]], cut: 5000, vib: [6.4, .0016], det: .0009, air: .006, band: [2000, 1], n: 3 }
};
const N = 2048;
function table(f, T, fs, shift = 1) {
  const t = F(N + 1), H = Math.min(64, Math.floor(fs * .46 / f));
  for (let h = 1; h <= H; h++) {
    const q = h * f, o = Math.log2(h); let dB = T.slope * o; for (const [rf, bw, g] of T.res) { const d = Math.log2(q / (rf * shift)) / bw; dB += g * Math.exp(-d * d); } if (q > T.cut) dB -= 14 * Math.log2(q / T.cut); if (T.even && h % 2 === 0) dB += 20 * Math.log10(lerpEven(T.even, f));
    const a = 10 ** (dB / 20); if (a < 2e-4) continue; const ph = rnd() * TAU, w = TAU * h / N, k = 2 * Math.cos(w); let y1 = Math.sin(ph - w), y0 = Math.sin(ph - 2 * w); for (let i = 0; i < N; i++) { const y = k * y1 - y0; y0 = y1; y1 = y; t[i] += a * y; }
  } t[N] = t[0]; return t;
}
const lerpEven = (e, f) => e + (1 - e) * clamp((f - 350) / 700, 0, .8);
export function sustain(kind, midi, fs, sec, stereo = true) {
  const T = TIMBRE[kind], f = mtof(midi), n = Math.round(sec * fs), X = Math.round(.45 * fs), L = n + X, out = stereo ? [F(L), F(L)] : [F(L)]; seed = midi * 131 + kind.length * 977 + kind.charCodeAt(0);
  const one = T.per ? null : table(f, T, fs);
  for (let p = 0; p < T.n; p++) {
    const tb = one || table(f, T, fs, 1 + bi() * .07), pan = T.n > 1 ? (p / (T.n - 1) - .5) * 1.1 : 0, gl = Math.cos((pan + .5) * Math.PI / 2 * .8 + .16), gr = Math.sin((pan + .5) * Math.PI / 2 * .8 + .16), det = 1 + bi() * T.det, vr = T.vib[0] * (1 + bi() * .12), vd = T.vib[1] * (.7 + rnd() * .6), v0 = rnd() * TAU, w1 = rnd() * TAU, w2 = rnd() * TAU, inc = f * det / fs * N; let ph = rnd() * N; const g = .85 + rnd() * .3;
    let am = 1, m = inc; const a = out[0], b = out[1];
    for (let i = 0; i < L; i++) {
      if (!(i & 15)) { const t = i / fs, v = Math.sin(TAU * vr * t + v0); m = inc * (1 + vd * v * (.75 + .25 * Math.sin(1.3 * t + w1)) + T.det * .35 * Math.sin(2.1 * t + w2)); am = g * (1 + (T.trem || .02) * v + .06 * Math.sin(3.1 * t + w2) + .03 * Math.sin(7.7 * t + w1)); }
      ph += m; if (ph >= N) ph -= N; const k = ph | 0, s = (tb[k] + (tb[k + 1] - tb[k]) * (ph - k)) * am; a[i] += s * gl; if (b) b[i] += s * gr;
    }
  }
  rmsNorm(out, .2); for (const c of out) { const z = noiseBuf(L); biquad(z, fs, 'bp', T.band[0] || f * 2, T.band[1]); biquad(z, fs, 'lp', 7000); rmsNorm([z], T.air * .2); for (let i = 0; i < L; i++) c[i] += z[i]; }
  // fold the tail over the start so that it loops without a seam
  return out.map(c => { const o = c.slice(0, n); for (let i = 0; i < X; i++) { const k = i / X * Math.PI / 2; o[i] = c[i] * Math.sin(k) + c[n + i] * Math.cos(k); } return o; });
}

// ---------- plucked and struck ----------
export function pluck(midi, fs, sec, { bright = .5, damp = .996, body = 1, pos = .18, pick = .4 } = {}) {
  const f = mtof(midi), P = fs / f, n = Math.round(sec * fs), D = Math.floor(P - .5), fr = P - .5 - D, d = F(D), o = F(n), cut = Math.max(2, D * pos); seed = midi * 71 + 5;
  // the string is pulled into a triangle and let go; a brighter pluck has more of the sharp corner in it
  let mean = 0; for (let i = 0; i < D; i++) { const tri = i < cut ? i / cut : (D - i) / (D - cut), edge = i < cut ? 1 : -cut / (D - cut); d[i] = tri * (1 - bright * .8) + edge * bright * .55 + bi() * .05 * pick; mean += d[i] / D; } for (let i = 0; i < D; i++) d[i] -= mean;
  let k = 0, last = 0, ap = 0, apx = 0; const g = damp ** Math.max(.25, 110 / f), al = (1 - fr) / (1 + fr), lo = .5 + bright * .3;
  for (let i = 0; i < n; i++) { const x = d[k], y = (x * lo + last * (1 - lo)) * g; last = x; const z = al * y + apx - al * ap; apx = y; ap = z; d[k] = z; o[i] = x; if (++k >= D) k = 0; }
  const c = noiseBuf(.02 * fs); biquad(c, fs, 'bp', 2200, .8); for (let i = 0; i < c.length; i++) o[i] += c[i] * pick * Math.exp(-i / (.003 * fs)) * 1.2; if (body) { biquad(o, fs, 'pk', 220, 1.5, 5 * body); biquad(o, fs, 'pk', 480, 2, 3 * body); biquad(o, fs, 'pk', 2600, 1, 3 * body); } biquad(o, fs, 'hp', f * .6); const r = Math.min(n, .06 * fs); for (let i = 0; i < r; i++) o[n - 1 - i] *= i / r; return norm([o]);
}
// modes: [ratio, level, decay s] of f
export function modal(f, modes, fs, sec, { click = 0, cf = 2500, cd = .006, bend = 0, bt = .03 } = {}) {
  const n = Math.round(sec * fs), o = F(n); for (const [r, a, d] of modes) { if (r * f > fs * .46) continue; const k = Math.exp(-1 / (d * fs)), w = TAU * f * r / fs, nb = bend ? Math.min(n, bt * fs * 7 | 0) : 0, kb = Math.exp(-1 / (bt * fs)); let ph = 0, e = a, bb = bend, i = 0; for (; i < nb; i++) { ph += w * (1 + bb); bb *= kb; o[i] += Math.sin(ph) * e * (i < 24 ? i / 24 : 1); e *= k; } const c = 2 * Math.cos(w) * k, k2 = k * k, end = Math.min(n, d * fs * 10 | 0); let y1 = Math.sin(ph) * e, y0 = Math.sin(ph - w) * e / k; for (; i < end; i++) { const y = c * y1 - k2 * y0; y0 = y1; y1 = y; o[i] += y * (i < 24 ? i / 24 : 1); } }
  if (click) { const z = noiseBuf(Math.min(n, cd * 8 * fs)); biquad(z, fs, 'bp', cf, .8); for (let i = 0; i < z.length; i++) o[i] += z[i] * click * 3 * Math.exp(-i / (cd * fs)); } const r = Math.min(n, .02 * fs); for (let i = 0; i < r; i++) o[n - 1 - i] *= i / r; return o;
}
export function timpani(midi, fs) { seed = midi; const o = modal(mtof(midi), [[1, 1, 1.5], [1.504, .62, 1.1], [1.742, .22, .7], [2, .34, .9], [2.245, .13, .5], [2.494, .16, .6], [2.98, .06, .4], [.85, .3, .12]], fs, 2.6, { click: .3, cf: 420, cd: .012, bend: .05, bt: .025 }); return norm([biquad(o, fs, 'lp', 2600)]); }
const CEL = [[1, 1, 1.3], [2.01, .12, .7], [4.05, .32, .35], [6.9, .08, .12], [10.4, .05, .06]], GLO = [[1, 1, 1.6], [2.756, .4, .8], [5.404, .2, .35], [8.93, .08, .15]];
export const celesta = (m, fs) => norm([modal(mtof(m), CEL, fs, 1.8, { click: .05, cf: 3500 })]), glock = (m, fs) => norm([modal(mtof(m), GLO, fs, 2, { click: .08, cf: 6000 })]);
export const triangle = fs => norm([modal(1380, [[1, .3, 2.2], [2.21, .5, 2.4], [2.93, .6, 2], [4.02, .7, 1.8], [4.91, .6, 1.4], [6.4, .4, 1.1], [7.9, .35, .8]], fs, 2.4, { click: .12, cf: 8000 })]);

// hundreds of clashing modes: every kind of cymbal
export function cymbal(fs, sec, { lo = 220, hi = 15000, n = 240, dLo = 2.4, dHi = .5, rise = .012, tilt = 0, ping = 0, bell = 0, wash = .5, sd = 7 } = {}) {
  seed = sd; const L = Math.round(sec * fs), A = F(L), B = F(L);
  for (let m = 0; m < n; m++) {
    const u = (m + rnd()) / n, f = lo * (hi / lo) ** (u ** .8), d = dLo * (dHi / dLo) ** u * (.6 + rnd() * .8), a = 10 ** ((tilt * u + bi() * 7 - Math.abs(u - .55) * 9) / 20), w = TAU * f / fs, k = Math.exp(-1 / (d * fs)), c = 2 * Math.cos(w) * k, k2 = k * k, ph = rnd() * TAU, pan = rnd(), gl = Math.sqrt(1 - pan * .85), gr = Math.sqrt(.15 + pan * .85), end = Math.min(L, d * fs * 7 | 0), ra = Math.exp(-1 / (rise * (.3 + u * 1.6) * fs)); let q = .93, y1 = a * Math.sin(ph), y0 = a * Math.sin(ph - w) / k;
    for (let i = 0; i < end; i++) { const y = c * y1 - k2 * y0; y0 = y1; y1 = y; const s = y * (1 - q); q *= ra; A[i] += s * gl; B[i] += s * gr; }
  }
  rmsNorm([A, B], .1); if (wash) for (const c of [A, B]) { const z = noiseBuf(L); biquad(z, fs, 'hp', 4200); biquad(z, fs, 'lp', 13000); let p = 0; for (let i = 0; i < L; i++) p = Math.max(p, Math.abs(z[i])); for (let i = 0; i < L; i++) c[i] += z[i] / p * wash * (Math.exp(-i / (.28 * fs)) * .7 + Math.exp(-i / (dHi * 1.4 * fs)) * .3); }
  if (ping || bell) { const q = modal(bell ? 720 : 3150, bell ? [[1, 1, .9], [1.52, .7, .8], [2.23, .8, .6], [3.17, .6, .45], [4.6, .4, .3]] : [[1, 1, .12], [1.27, .8, .1], [1.71, .7, .07], [2.6, .5, .05]], fs, Math.min(sec, 1.4), { click: .6, cf: 7000, cd: .004 }); for (let i = 0; i < q.length; i++) { A[i] += q[i] * (ping || bell) * .8; B[i] += q[i] * (ping || bell) * .8; } }
  const r = Math.min(L, .08 * fs); for (let i = 0; i < r; i++) { A[L - 1 - i] *= i / r; B[L - 1 - i] *= i / r; } return norm([A, B]);
}
const soft = (x, k) => { for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * k) / Math.tanh(k); return x; };
const add = (o, x, g = 1, at = 0) => { for (let i = 0; i < x.length && i + at < o.length; i++) o[i + at] += x[i] * g; return o; };
export function kick(fs, orch = false) {
  seed = 3; const n = (orch ? 1.9 : .62) * fs | 0, o = F(n); let ph = 0; for (let i = 0; i < n; i++) { const t = i / fs, f = orch ? 44 + 30 * Math.exp(-t / .03) : 49 + 120 * Math.exp(-t / .012) + 34 * Math.exp(-t / .06); ph += TAU * f / fs; o[i] = Math.sin(ph) * (orch ? Math.exp(-t / .5) : Math.exp(-t / .16)) * Math.min(1, i / 20); }
  if (orch) { add(o, modal(44, [[1.6, .3, .3], [2.3, .15, .2]], fs, 1, { click: .25, cf: 200, cd: .02 })); return norm([o]); }
  add(o, modal(49, [[1.59, .16, .09], [2.9, .1, .05], [8.6, .09, .02]], fs, .4)); const c = noiseBuf(.05 * fs); biquad(c, fs, 'bp', 3400, .9); for (let i = 0; i < c.length; i++) c[i] *= Math.exp(-i / (.0035 * fs)); add(o, c, 1.5); const b = noiseBuf(.12 * fs); biquad(b, fs, 'lp', 260); for (let i = 0; i < b.length; i++) b[i] *= Math.exp(-i / (.03 * fs)); add(o, b, .9); soft(o, 1.7); return norm([o]);
}
export function snare(fs, { f = 186, rim = 0, wires = 1, sd = 11, ghost = 0 } = {}) {
  seed = sd; const n = .42 * fs | 0, o = modal(f, [[1, .9, .075], [1.59, .55, .055], [2.14, .3, .05], [2.3, .24, .04], [2.65, .2, .035], [2.92, .16, .03], [3.6, .1, .02]], fs, .42, { bend: .22, bt: .009 }), w = noiseBuf(n), h = noiseBuf(n); biquad(w, fs, 'hp', 900, .6); biquad(w, fs, 'pk', 2300, 1, 5); biquad(w, fs, 'pk', 5200, 1, 5); biquad(w, fs, 'lp', 11500);
  for (let i = 0; i < n; i++) { const t = i / fs; w[i] *= (.75 * Math.exp(-t / .048) + .3 * Math.exp(-t / .13)) * (1 - Math.exp(-t / .0008)); h[i] *= Math.exp(-t / .0016); } biquad(h, fs, 'hp', 2500); add(o, w, .95 * wires); add(o, h, .55); if (rim) add(o, modal(1720, [[1, .8, .03], [1.47, .6, .025], [2.1, .5, .02], [.27, .5, .05]], fs, .3), rim); soft(o, 1.5 - ghost); const r = .03 * fs | 0; for (let i = 0; i < r; i++) o[n - 1 - i] *= i / r; return norm([o]);
}
export function tom(fs, f, d) {
  seed = f | 0; const o = modal(f, [[1, 1, d], [1.012, .4, d * .8], [1.59, .5, d * .45], [2.14, .26, d * .3], [2.3, .2, d * .26], [2.65, .12, d * .2], [3.16, .08, d * .15]], fs, d * 5, { bend: .3, bt: .028, click: .5, cf: 2600, cd: .004 }); const z = noiseBuf(.16 * fs); biquad(z, fs, 'bp', f * 4, .7); for (let i = 0; i < z.length; i++) z[i] *= Math.exp(-i / (.022 * fs)); add(o, z, .7); soft(o, 1.4); return norm([o]);
}
// ---------- rooms ----------
export function room(fs, sec, { pre = .02, lo = 2.4, hi = .9, early = 14, spread = .08, sd = 21 } = {}) {
  seed = sd; const n = sec * fs | 0, o = [F(n), F(n)]; for (const c of o) {
    const bands = [[250, lo], [900, lo * .85], [2600, (lo + hi) / 2], [6500, hi]]; bands.forEach(([f, rt], k) => { const z = noiseBuf(n); if (k === 0) biquad(z, fs, 'lp', 420); else if (k === 3) { biquad(z, fs, 'hp', 4200); biquad(z, fs, 'lp', 9500); } else biquad(z, fs, 'bp', f, .8); const g = [1.3, 1, .7, .4][k], K = -6.91 / rt; for (let i = 0; i < n; i++) { const t = i / fs - pre; if (t > 0) c[i] += z[i] * g * Math.exp(K * t) * Math.min(1, t / .035); } });
    for (let e = 0; e < early; e++) { const t = pre * .6 + rnd() * spread, i = t * fs | 0; if (i < n) c[i] += (rnd() < .5 ? -1 : 1) * 3.2 * Math.exp(-t / .05); }
  } let s = 0; for (const c of o) for (let i = 0; i < n; i++) s += c[i] * c[i]; const k = 1 / Math.sqrt(s / 2); for (const c of o) for (let i = 0; i < n; i++) c[i] *= k; return o;
}
// people clapping: many hands, each with its own rhythm. together: 0 = scattered applause, 1 = in time
export function applause(fs, sec, people, { loop = true, sd = 5, cheer = 0 } = {}) {
  seed = sd; const n = sec * fs | 0, o = [F(n), F(n)], hands = []; for (let h = 0; h < 10; h++) { const z = noiseBuf(.03 * fs), f = 900 + rnd() * 1500; biquad(z, fs, 'bp', f, 1.1); for (let i = 0; i < z.length; i++) z[i] *= Math.exp(-i / (.0055 * fs)); norm([z]); hands.push(z); }
  for (let p = 0; p < people; p++) { const per = .2 + rnd() * .13, pan = rnd(), g = .25 + rnd() * .75; let t = rnd() * per; const h = hands[rnd() * 10 | 0]; while (t < sec) { const at = t * fs | 0, a = g * (.7 + rnd() * .5); for (let i = 0; i < h.length; i++) { const k = loop ? (at + i) % n : at + i; if (k >= n) break; o[0][k] += h[i] * a * Math.sqrt(1 - pan); o[1][k] += h[i] * a * Math.sqrt(pan); } t += per * (1 + bi() * .12); } }
  if (cheer) for (const c of o) { const z = noiseBuf(n); biquad(z, fs, 'bp', 1050, .7); biquad(z, fs, 'pk', 750, 2, 6); rmsNorm([z], .12 * cheer); let e = 0; for (let i = 0; i < n; i++) c[i] += z[i] * (1 + .5 * Math.sin(i / fs * 5.1) * Math.sin(i / fs * 1.7)); } return norm(o, .8);
}
// ---------- what to render ----------
const range = (a, b, s) => { const o = []; for (let m = a; m <= b; m += s) o.push(m); return o; };
export const SETS = {
  orchestra: fs => { const R = 32000, J = []; const sus = (name, kind, ms, sec, st) => ms.forEach(m => J.push([name, m, R, true, () => sustain(typeof kind === 'function' ? kind(m) : kind, m, R, sec, st)]));
    J.push(['hall', 0, fs, false, () => room(fs, 2.9, { pre: .024, lo: 2.5, hi: 1 })]);
    sus('str', m => m < 55 ? 'low' : 'high', range(28, 96, 4), 2.8, true); for (const m of range(36, 88, 5)) J.push(['pizz', m, fs, false, () => pluck(m, fs, .9, { bright: .35, damp: .978, body: 1, pick: .15 })]); for (const m of range(26, 60, 6)) J.push(['timp', m, fs, false, () => timpani(m, fs)]);
    sus('flute', 'flute', range(60, 96, 4), 1.6, false); sus('oboe', 'oboe', range(58, 90, 4), 1.6, false); sus('clar', 'clar', range(50, 90, 4), 1.6, false); sus('bassoon', 'bassoon', range(34, 66, 4), 1.6, false); sus('horn', 'horn', range(34, 78, 4), 1.8, true); sus('tpt', 'tpt', range(52, 88, 4), 1.8, true); sus('tbn', 'tbn', range(30, 66, 4), 1.8, true);
    for (const m of range(36, 96, 5)) J.push(['harp', m, fs, false, () => pluck(m, fs, 2.6, { bright: .3, damp: .9965, body: .6, pick: .1, pos: .4 })]); for (const m of range(60, 100, 5)) J.push(['cel', m, fs, false, () => celesta(m, fs)]); for (const m of range(72, 102, 5)) J.push(['glock', m, fs, false, () => glock(m, fs)]);
    J.push(['tri', 0, fs, false, () => triangle(fs)], ['bd', 0, fs, false, () => kick(fs, true)], ['cym', 0, fs, false, () => cymbal(fs, 3.4, { n: 260, lo: 260, hi: 13000, dLo: 2.8, dHi: .8, rise: .02, wash: .9 })], ['sd', 0, fs, false, () => snare(fs, { f: 215, sd: 17 })]); sus('choir', 'choir', range(48, 84, 4), 2.6, true);
    J.push(['clap', 0, fs, true, () => applause(fs, 3.4, 26)], ['ovation', 0, fs, true, () => applause(fs, 4.2, 150, { cheer: 1, sd: 9 })]); return J; },
  drums: fs => [['room', 0, fs, false, () => room(fs, .75, { pre: .006, lo: .6, hi: .45, early: 22, spread: .05, sd: 4 })],
    ['kick', 0, fs, false, () => [kick(fs)[0]]], ['snare', 0, fs, false, () => snare(fs)], ['snare', 1, fs, false, () => snare(fs, { f: 183, sd: 12, rim: .18 })], ['rim', 0, fs, false, () => snare(fs, { f: 190, sd: 13, rim: .9 })],
    ['hihat', 0, fs, false, () => cymbal(fs, .28, { lo: 480, hi: 16000, n: 170, dLo: .05, dHi: .035, rise: .0006, tilt: 6, wash: .8, sd: 31 })], ['hihat', 1, fs, false, () => cymbal(fs, .28, { lo: 500, hi: 16000, n: 170, dLo: .055, dHi: .032, rise: .0006, tilt: 6, wash: .8, sd: 32 })], ['open', 0, fs, false, () => cymbal(fs, 1.1, { lo: 420, hi: 16000, n: 190, dLo: .4, dHi: .28, rise: .002, tilt: 5, wash: .7, sd: 33 })],
    ['tom1', 0, fs, false, () => tom(fs, 172, .26)], ['tom2', 0, fs, false, () => tom(fs, 128, .31)], ['floor', 0, fs, false, () => tom(fs, 82, .42)],
    ['ride', 0, fs, false, () => cymbal(fs, 2.4, { lo: 330, hi: 12000, n: 170, dLo: 1.7, dHi: .5, rise: .02, tilt: -3, ping: 1.1, wash: .1, sd: 41 })], ['bell', 0, fs, false, () => cymbal(fs, 2, { lo: 400, hi: 9000, n: 90, dLo: 1.2, dHi: .4, rise: .01, bell: 1.2, wash: .06, sd: 42 })],
    ['crash', 0, fs, false, () => cymbal(fs, 3, { lo: 330, hi: 15000, n: 250, dLo: 1.7, dHi: .7, rise: .006, tilt: 3, wash: 1, sd: 51 })], ['sticks', 0, fs, false, () => norm([modal(1900, [[1, 1, .018], [1.5, .6, .014], [2.4, .4, .01]], fs, .15, { click: .5, cf: 4000 })])], ['cowbell', 0, fs, false, () => norm([modal(562, [[1, 1, .09], [1.504, .9, .08], [2.4, .3, .04], [3.8, .25, .03]], fs, .4, { click: .3 })])], ['tamb', 0, fs, false, () => cymbal(fs, .3, { lo: 3500, hi: 15000, n: 60, dLo: .09, dHi: .06, rise: .001, wash: .3, sd: 61 })], ['clap', 0, fs, false, () => { seed = 9; const n = .3 * fs | 0, o = F(n), z = noiseBuf(n); for (let i = 0; i < n; i++) { const t = i / fs; let e = Math.exp(-Math.max(0, t - .03) / .05) * (t > .03 ? 1 : 0); for (const k of [0, .011, .021]) if (t > k) e = Math.max(e, Math.exp(-(t - k) / .004)); o[i] = z[i] * e; } biquad(o, fs, 'bp', 1300, 1); return norm([o]); }],
    ...range(28, 52, 4).map(m => ['bass', m, fs, false, () => { const o = pluck(m, fs, 2.2, { bright: .55, damp: .9975, body: 0, pick: .35, pos: .12 })[0]; biquad(o, fs, 'pk', 90, .8, 6); biquad(o, fs, 'pk', 800, 1, 4); biquad(o, fs, 'lp', 3600); soft(o, 1.6); return norm([o]); }]),
    ...range(40, 76, 4).map(m => ['gtr', m, fs, false, () => pluck(m, fs, 3, { bright: .75, damp: .9985, body: 0, pick: .5, pos: .13 })]), ...range(40, 76, 4).map(m => ['mute', m, fs, false, () => pluck(m, fs, .5, { bright: .5, damp: .955, body: 0, pick: .6, pos: .13 })]), ...range(48, 88, 4).map(m => ['organ', m, 32000, true, () => sustain('organ', m, 32000, 1.6, true)]), ...range(55, 91, 4).map(m => ['tpt', m, 32000, true, () => sustain('tpt', m, 32000, 1.6, true)]), ['crowd', 0, fs, true, () => applause(fs, 3.6, 90, { cheer: 1.6, sd: 77 })]],
  pub: fs => [['room', 0, fs, false, () => room(fs, .5, { pre: .004, lo: .42, hi: .3, early: 18, spread: .03, sd: 6 })], ['clap', 0, fs, true, () => applause(fs, 3, 14, { cheer: .5, sd: 71 })], ['thud', 0, fs, false, () => norm([soft(add(modal(118, [[1, 1, .045], [1.7, .5, .03], [2.9, .3, .018], [5.2, .2, .01]], fs, .35, { click: 1, cf: 950, cd: .005, bend: .5, bt: .01 }), biquad(noiseBuf(.09 * fs), fs, 'bp', 1500, .7).map((v, i) => v * Math.exp(-i / (.007 * fs)) * 2.4)), 1.4)])], ['wire', 0, fs, false, () => norm([modal(2350, [[1, 1, .16], [1.41, .7, .13], [2.13, .5, .09], [3.3, .3, .05]], fs, .7, { click: .3 })])], ['clunk', 0, fs, false, () => norm([modal(240, [[1, 1, .04], [1.9, .6, .03], [3.4, .4, .02], [6, .3, .01]], fs, .3, { click: .8, cf: 1800 })])], ['glass', 0, fs, false, () => norm([modal(2100, [[1, 1, .3], [2.3, .6, .2], [3.9, .4, .12]], fs, .9, { click: .2, cf: 6000 })])], ['pop', 0, fs, false, () => { seed = 8; const n = .22 * fs | 0, o = noiseBuf(n); for (let i = 0; i < n; i++) o[i] *= Math.exp(-i / (.012 * fs)); biquad(o, fs, 'lp', 5200); add(o, modal(190, [[1, 1, .03], [2.2, .5, .02]], fs, .2, { bend: 1.5, bt: .012 }), 1.2); return norm([o]); }], ...range(48, 84, 4).map(m => ['piano', m, fs, false, () => { const o = pluck(m, fs, 1.8, { bright: .42, damp: .9955, body: .5, pick: .25, pos: .12 })[0]; const p = pluck(m, fs, 1.8, { bright: .4, damp: .9955, body: .5, pick: 0, pos: .12 })[0]; for (let i = 0; i < o.length - 7; i++) o[i] = o[i] * .6 + p[Math.min(p.length - 1, (i * 1.0021) | 0)] * .5; return norm([o]); }])]
};
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = e => { const { set, fs } = e.data, J = SETS[set](fs); J.forEach(([name, midi, rate, loop, f], i) => { const ch = f(); self.postMessage({ name, midi, rate, loop, ch, left: J.length - 1 - i }, ch.map(c => c.buffer)); }); };
