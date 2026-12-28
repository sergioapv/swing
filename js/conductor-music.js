// The scores for Conductor. Every piece is by a composer who died long ago (all public domain) and was written out by hand here.
// Pure data and arithmetic, no imports: also runs in Node.
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = s => { const m = /^([A-G])(#|b)?(\d)$/.exec(s); if (!m) throw new Error('bad note ' + s); return SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (m[3] * 1 + 1) * 12; };
// "F#4 G4:.5 -:1" → [[beat, length, midi], ...]; k scales everything (1/3: three quarters to one beat of the baton)
function line(str, unit = 1, k = 1) { let b = 0; const out = []; for (const tk of str.trim().split(/\s+/)) { if (tk === '|') continue; const [n, d] = tk.split(':'), L = (d ? +d : unit) * k; if (n !== '-') out.push([b, L, midi(n)]); b += L; } out.len = Math.round(b * 1000) / 1000; return out; }
const join = (...L) => { const o = []; let at = 0; for (const l of L) { for (const [b, d, n] of l) o.push([b + at, d, n]); at += l.len; } o.len = at; return o; };
const CH = { D: [50, 57, 62, 66], A: [45, 57, 61, 64], A7: [45, 55, 61, 64], Bm: [47, 54, 59, 62], E: [40, 56, 59, 64], G: [43, 55, 59, 62], C: [48, 55, 60, 64], F: [41, 57, 60, 65], G7: [43, 53, 59, 62], Fs: [42, 54, 58, 61], Em: [40, 55, 59, 64], Bmi: [35, 54, 59, 62], Gmi: [43, 55, 58, 62], B7: [47, 57, 63, 66], Csm: [49, 56, 61, 64], D7: [38, 54, 57, 60], Fsm: [42, 57, 61, 66] };
// lays phrases one after another; each: { mel, more: [{ mel, who }], ch: [[chord, beats]…], who: [[section, transpose, level, instrument?]…], style, tempo, tempo2, dyn, dyn2, cue, timp, perc }
function compose(def) {
  const ev = [], marks = []; let at = 0;
  for (const p of def.phrases) {
    const m = p.mel, tr = p.tr || 0;
    for (const L of [{ mel: m, who: p.who }, ...(p.more || [])]) for (const [who, up, vol, inst] of L.who) for (const [b, d, n] of L.mel) ev.push({ b: at + b, d, n: n + tr + up, s: who, v: vol, i: inst, lead: true, short: d <= .3 || !!L.short });
    let c = 0; for (const [name, len] of p.ch) {
      const [bass, ...up] = CH[name].map(x => x + tr), low = n => { while (n > 47) n -= 12; return n; };
      if (p.style === 'march') for (let k = 0; k < len; k++) { ev.push({ b: at + c + k, d: .45, n: k % 2 ? bass + 7 : bass, s: 'cello', v: .7, short: true }); up.forEach(n => ev.push({ b: at + c + k + .5, d: .3, n, s: p.pad || 'wind', v: .26, short: true, i: p.pad ? undefined : 'clar' })); }
      else if (p.style === 'pluck') for (let k = 0; k < len; k++) ev.push({ b: at + c + k, d: .3, n: k % 2 ? bass + 7 : bass, s: 'cello', v: .8, short: true, i: 'pizz' });
      else if (p.style === 'waltz') for (let k = 0; k < len; k++) { ev.push({ b: at + c + k, d: .5, n: low(k % 2 ? bass + 7 : bass), s: 'cello', v: .8, short: true, i: p.dyn < .5 ? 'pizz' : undefined }); for (const q of [1, 2]) up.forEach(n => ev.push({ b: at + c + k + q / 3, d: .2, n, s: q === 1 && p.dyn > .6 ? 'brass' : 'violin', v: .26, short: true, i: q === 1 && p.dyn > .6 ? 'horn' : undefined })); }
      else if (p.style === 'harp') { const N = p.arp || 4, T = [bass, up[0], up[1], up[2], up[0] + 12, up[2], up[1], up[0]]; for (let k = 0; k < len * N; k++) ev.push({ b: at + c + k / N, d: 1, n: T[k % (N === 3 ? 6 : 8)], s: 'harp', v: k % N ? .5 : .75, i: 'harp' }); ev.push({ b: at + c, d: len, n: low(bass), s: 'cello', v: .55 }); up.forEach(n => ev.push({ b: at + c, d: len, n, s: p.pad || 'violin', v: .17 })); }
      else { ev.push({ b: at + c, d: len * .98, n: bass, s: 'cello', v: .7 }); up.forEach(n => ev.push({ b: at + c, d: len * .98, n, s: p.pad || 'violin', v: .24 })); }
      if (p.dyn >= .6 && bass >= 40 && p.style !== 'waltz' && p.style !== 'harp') ev.push({ b: at + c, d: len * .95, n: low(bass) > 39 ? low(bass) - 12 : low(bass), s: 'cello', v: .5 });       // the basses join when it gets big
      if (p.timp) for (let k = 0; k < len - .01; k += p.timp) { let n = low(bass); if (n < 38) n += 12; ev.push({ b: at + c + k, d: .4, n, s: 'timp', v: k ? .6 : .85, i: 'timp' }); }
      c += len;
    }
    if (Math.abs(c - m.len) > .01) throw new Error(def.id + ': chords ' + c + ' / melody ' + m.len);
    const P = p.perc || ''; if (/c/.test(P)) ev.push({ b: at, d: 3, n: 0, s: 'timp', v: .7, i: 'cym' }); for (let k = 0; k < m.len; k++) { if (/b/.test(P) && k % 2 === 0) ev.push({ b: at + k, d: 1, n: 0, s: 'timp', v: .7, i: 'bd' }); if (/t/.test(P) && k % 2) ev.push({ b: at + k, d: 1, n: 0, s: 'timp', v: .25, i: 'tri' }); if (/s/.test(P)) for (const q of [0, .5, .75]) ev.push({ b: at + k + q, d: .2, n: 0, s: 'timp', v: q ? .22 : .34, i: 'sd' }); }
    marks.push({ b: at, len: m.len, tempo: p.tempo, tempo2: p.tempo2 || p.tempo, dyn: p.dyn, dyn2: p.dyn2 ?? p.dyn, cue: p.cue }); at += m.len;
  }
  at = Math.round(at); ev.sort((a, b) => a.b - b.b); const f = CH[def.fin].map(x => x + (def.finTr || 0)); return { ...def, ev, marks, len: at, fin: f };
}
// ---------- Beethoven, Ode to Joy (1824) ----------
const O1 = line('F#4 F#4 G4 A4 | A4 G4 F#4 E4 | D4 D4 E4 F#4 | F#4:1.5 E4:.5 E4:2'), O2 = line('F#4 F#4 G4 A4 | A4 G4 F#4 E4 | D4 D4 E4 F#4 | E4:1.5 D4:.5 D4:2'), O3 = line('E4 E4 F#4 D4 | E4 F#4:.5 G4:.5 F#4 D4 | E4 F#4:.5 G4:.5 F#4 E4 | D4 E4 A3:2');
const oc1 = [['D', 4], ['A7', 4], ['D', 4], ['A', 4]], oc2 = [['D', 4], ['A7', 4], ['D', 2], ['Bm', 2], ['A7', 2], ['D', 2]], oc3 = [['A', 2], ['D', 2], ['A', 2], ['D', 2], ['A', 2], ['Fs', 2], ['Bm', 1], ['E', 1], ['A', 2]];
// ---------- Grieg, In the Hall of the Mountain King and Morning Mood (1875) ----------
const K1 = line('B3 C#4 D4 E4 F#4 D4 F#4:1 | F4 C#4 F4:1 E4 C4 E4:1 | B3 C#4 D4 E4 F#4 D4 F#4 B4 | A4 F#4 D4 F#4 A4:2', .5), K2 = line('F#4 G#4 A#4 B4 C#5 A#4 C#5:1 | D5 A#4 D5:1 C#5 A#4 C#5:1 | F#4 G#4 A#4 B4 C#5 A#4 C#5:1 | D5 A#4 D5:1 C#5:2', .5);
const kc1 = [['Bmi', 4], ['Fs', 2], ['C', 2], ['Bmi', 4], ['D', 4]], kc2 = [['Fs', 4], ['Gmi', 2], ['Fs', 2], ['Fs', 4], ['Gmi', 2], ['Fs', 2]];
const M1 = line('B5 G#5 F#5 | E5 F#5 G#5 | B5 G#5 F#5 | E5 F#5:.5 G#5:.5 F#5:.5 G#5:.5 | B5 G#5 B5 | C#6 G#5 C#6 | B5 G#5 F#5 | E5:3', 1, 1 / 3), mc = [['E', 4], ['E', 1], ['Csm', 1], ['B7', 1], ['E', 1]];
// ---------- Offenbach, Galop from Orpheus (the Can-Can, 1858) ----------
const C1 = line('C5:2 | D5 F5 E5 D5 | G5:1 G5:1 | G5 A5 E5 F5 | D5:1 D5:1 | D5 F5 E5 D5 | C5 C6 B5 A5 | G5 F5 E5 D5', .5), C2 = line('C5:2 | D5 F5 E5 D5 | G5:1 G5:1 | G5 A5 E5 F5 | D5:1 D5:1 | D5 F5 E5 D5 | C5 G5 D5 E5 | C5:2', .5);
const cc1 = [['C', 2], ['G7', 2], ['C', 2], ['F', 2], ['G7', 2], ['G7', 2], ['C', 2], ['G7', 2]], cc2 = [['C', 2], ['G7', 2], ['C', 2], ['F', 2], ['G7', 2], ['G7', 2], ['G7', 2], ['C', 2]];
// ---------- Johann Strauss II, The Blue Danube (1866), one beat of the baton to a bar ----------
const T = 1 / 3, D0 = line('-:11 D4', 1, T), DA = line('D4 F#4 A4 | A4:2 - | -:3 | -:2 D4 | D4 F#4 A4 | A4:2 - | -:3 | -:2 C#4 | C#4 E4 B4 | B4:2 - | -:3 | -:2 C#4 | C#4 E4 B4 | B4:2 - | -:3 | -:2 D4', 1, T), Da = line('-:5 A5 | A5 - F#5 | F#5 -:2 | -:5 A5 | A5 - G5 | G5 -:2 | -:5 B5 | B5 - G5 | G5 -:2 | -:5 B5 | B5 - F#5 | F#5 -:2', 1, T);
const DB = line('D4 F#4 A4 | D5:2 - | -:3 | -:2 D4 | D4 F#4 A4 | D5:2 - | -:3 | -:2 E4 | E4 G4 B4 | B4:3 | B4 G#4 A4 | F#5:3 | F#5:2 D5 | F#4:2 E4 | B4:2 A4 | D4:2 D4', 1, T), Db = line('-:5 D6 | D6 - A5 | A5 -:2 | -:5 D6 | D6 - B5 | B5 -:2 | -:24', 1, T);
const dcA = [['D', 6], ['A7', 8], ['D', 2]], dcB = [['D', 6], ['G', 2], ['Em', 2], ['A7', 1], ['D', 2], ['A7', 2], ['D', 1]];
// ---------- Tchaikovsky, Swan Lake, scene by the lake (1876) ----------
const S1 = line('F#5:2 B4 C#5 D5 E5 | F#5:1.5 D5 F#5:1.5 D5 | F#5:1.5 B4 D5 B4 G4 D5 | B4:2.5 E5 D5 C#5', .5), S2 = line('F#5:2 B4 C#5 D5 E5 | F#5:1.5 D5 F#5:1.5 D5 | F#5:1.5 B4 D5 B4 G4 D5 | B4:4', .5), sc = [['Bm', 4], ['Bm', 4], ['Bm', 2], ['G', 2], ['Bm', 4]];
// ---------- Mozart, A Little Night Music (1787) ----------
const N1 = line('G4:1 - D4 G4:1 - D4 | G4 D4 G4 B4 D5:1 -:1 | C5:1 - A4 C5:1 - A4 | C5 A4 F#4 A4 D4:1 -:1', .5), N2 = line('G4:1 G4:1.5 B4 A4 G4 | G4 F#4 F#4:2 -:1 | F#4:1 A4:1.5 C5 F#4 A4 | A4 G4 G4:2 -:1', .5), nc1 = [['G', 8], ['D7', 8]], nc2 = [['G', 4], ['D7', 4], ['D7', 4], ['G', 4]];
// ---------- Rossini, William Tell, the gallop from the overture (1829) ----------
const R0 = line('E5:.5 E5 E5 E5:1 | G#5:.5 G#5 G#5 G#5:1 | B5:.5 G#5 G#5 E5:.5 G#5:.5 | B4:1.5 B4 B4', .25), ra = 'B4:.5 B4 B4 B4:.5 B4 B4 | E5:.5 F#5:.5 G#5:.5', R1 = line(`${ra} B4 B4 | B4:.5 B4 B4 B4:.5 E5 G#5 | G#5:.5 F#5:.5 D#5:.5 B4 B4 | ${ra} E5 G#5 | B5:1.25 A5 G#5 F#5 | E5:.5 G#5:.5 E5:.5 B4 B4`, .25), rc = [['E', 6], ['B7', 2], ['E', 4], ['A', 1], ['B7', 1], ['E', 2]];

const both = (v, w) => [['violin', 0, v], ['wind', 0, w, 'flute']];
export const PIECES = [
  compose({ id: 'ode', name: 'Ode to Joy', by: 'Beethoven', level: 'Easy', col: '#ffd84a', fin: 'D', phrases: [
    { mel: O1, ch: oc1, who: [['cello', 0, 1]], pad: 'cello', tempo: 92, dyn: .3 }, { mel: O2, ch: oc2, who: [['cello', 0, .8], ['violin', 0, .8]], tempo: 92, dyn: .4, cue: 'violin' },
    { mel: O3, ch: oc3, who: [['wind', 12, .9], ['violin', 0, .4]], tempo: 96, dyn: .5, cue: 'wind' }, { mel: O2, ch: oc2, who: [['violin', 12, .8], ['wind', 12, .6]], tempo: 100, dyn: .6 },
    { mel: O3, ch: oc3, who: [['violin', 12, .7], ['cello', 0, .5]], pad: 'wind', tempo: 104, dyn: .45, dyn2: .75 }, { mel: O1, ch: oc1, who: [['brass', 0, 1], ['violin', 12, .7]], style: 'march', timp: 2, tempo: 112, dyn: .85, cue: 'brass' },
    { mel: O2, ch: oc2, who: [['brass', 0, 1], ['violin', 12, .8], ['wind', 24, .3], ['choir', 12, .55, 'choir']], style: 'march', timp: 1, perc: 'cb', tempo: 112, dyn: 1 }] }),
  compose({ id: 'morning', name: 'Morning Mood', by: 'Grieg', level: 'Slow and gentle', col: '#ffb48a', fin: 'E', phrases: [
    { mel: M1, ch: mc, who: [['wind', 0, 1, 'flute']], style: 'harp', arp: 3, tempo: 56, dyn: .2 }, { mel: M1, ch: mc, who: [['wind', 0, 1, 'oboe']], style: 'harp', arp: 3, tempo: 56, dyn: .25, dyn2: .38 },
    { mel: M1, ch: mc, tr: 5, who: [['violin', -12, .9]], style: 'harp', arp: 3, tempo: 60, dyn: .4, dyn2: .8, cue: 'violin' }, { mel: M1, ch: mc, who: [['cello', -12, 1], ['violin', 0, .8]], style: 'harp', arp: 3, timp: 4, tempo: 62, dyn: .9, cue: 'cello' },
    { mel: M1, ch: mc, who: [['brass', -12, .9, 'horn']], style: 'harp', arp: 3, tempo: 58, dyn: .5, dyn2: .35, cue: 'brass' }, { mel: M1, ch: mc, who: [['wind', 0, 1, 'flute'], ['violin', -12, .35]], style: 'harp', arp: 3, tempo: 54, dyn: .3, dyn2: .18, cue: 'wind' }] }),
  compose({ id: 'danube', name: 'Blue Danube', by: 'Strauss', level: 'A waltz: one beat a bar', col: '#6ab8ff', fin: 'D', phrases: [
    { mel: D0, ch: [['D', 4]], who: [['cello', 0, .9]], style: 'waltz', tempo: 58, dyn: .3 }, { mel: DA, ch: dcA, who: [['cello', 0, .9], ['brass', 0, .5, 'horn']], more: [{ mel: Da, who: [['wind', 0, .6, 'flute'], ['wind', -12, .5, 'clar']], short: 1 }], style: 'waltz', tempo: 58, dyn: .3 },
    { mel: DB, ch: dcB, who: [['violin', 0, .9], ['cello', 0, .5]], more: [{ mel: Db, who: [['wind', 0, .6, 'flute'], ['wind', -12, .5, 'clar']], short: 1 }], style: 'waltz', tempo: 60, dyn: .4, dyn2: .65, cue: 'violin' },
    { mel: DA, ch: dcA, who: [['violin', 12, .85], ['violin', 0, .6]], more: [{ mel: Da, who: [['wind', 0, .8, 'flute'], ['violin', -12, .5]], short: 1 }], style: 'waltz', perc: 't', tempo: 62, dyn: .65, cue: 'wind' },
    { mel: DB, ch: dcB, who: [['brass', 0, .8], ['violin', 12, .9], ['cello', 0, .6]], more: [{ mel: Db, who: [['brass', -12, .6, 'tpt'], ['wind', 0, .7, 'flute']], short: 1 }], style: 'waltz', timp: 1, perc: 'ct', tempo: 64, dyn: .9, dyn2: 1, cue: 'brass' }] }),
  compose({ id: 'swan', name: 'Swan Lake', by: 'Tchaikovsky', level: 'From whisper to storm', col: '#a8c0ff', fin: 'Bmi', phrases: [
    { mel: join(S1, S2), ch: [...sc, ...sc], who: [['wind', 0, 1, 'oboe']], style: 'harp', tempo: 76, dyn: .2, dyn2: .3 }, { mel: S1, ch: sc, who: [['violin', 0, .9], ['cello', -12, .5]], style: 'harp', tempo: 80, dyn: .4, dyn2: .5, cue: 'violin' },
    { mel: S2, ch: sc, who: [['cello', -12, 1], ['wind', 0, .5, 'clar']], tempo: 82, dyn: .5, dyn2: .75, timp: 2, cue: 'cello' }, { mel: S1, ch: sc, who: [['brass', 0, .9, 'tpt'], ['brass', -12, .8, 'horn'], ['violin', 12, .6]], style: 'march', timp: 1, perc: 'c', tempo: 88, dyn: .95, cue: 'brass' },
    { mel: S2, ch: sc, who: [['brass', 0, 1, 'tpt'], ['brass', -12, .9, 'tbn'], ['violin', 12, .8], ['wind', 12, .4]], style: 'march', timp: .5, perc: 'cb', tempo: 92, dyn: 1 }] }),
  compose({ id: 'night', name: 'Little Night Music', by: 'Mozart', level: 'Bright and tidy', col: '#c89aff', fin: 'G', phrases: [
    { mel: N1, ch: nc1, who: [['violin', 0, .9], ['cello', -12, .8]], pad: 'violin', tempo: 116, dyn: .75 }, { mel: N2, ch: nc2, who: [['violin', 12, .9]], style: 'march', pad: 'violin', tempo: 116, dyn: .45 },
    { mel: N2, ch: nc2, who: [['wind', 12, .8], ['violin', 0, .4]], style: 'pluck', tempo: 118, dyn: .25, cue: 'wind' }, { mel: N1, ch: nc1, tr: -5, who: [['cello', 0, 1], ['wind', 12, .4]], style: 'pluck', tempo: 120, dyn: .5, cue: 'cello' },
    { mel: N2, ch: nc2, tr: -5, who: [['violin', 12, .8], ['wind', 12, .4]], style: 'march', pad: 'violin', tempo: 122, dyn: .4, dyn2: .8 }, { mel: N1, ch: nc1, who: [['brass', 0, .8, 'horn'], ['violin', 12, .9], ['violin', 0, .6], ['cello', -12, .7]], timp: 2, tempo: 124, dyn: .9, cue: 'brass' },
    { mel: N2, ch: nc2, who: [['violin', 12, .9], ['violin', 0, .5], ['brass', 0, .5, 'horn']], style: 'march', timp: 2, tempo: 126, dyn: .95 }] }),
  compose({ id: 'king', name: 'Mountain King', by: 'Grieg', level: 'Creeps up, then runs', col: '#7ef0a4', fin: 'Bmi', phrases: [
    { mel: K1, ch: kc1, who: [['cello', -12, 1, 'pizz'], ['wind', -12, .45, 'bassoon']], style: 'pluck', tempo: 76, dyn: .15 }, { mel: K1, ch: kc1, who: [['cello', -12, .9, 'pizz'], ['wind', -12, .7, 'bassoon']], style: 'pluck', tempo: 80, dyn: .2, cue: 'wind' },
    { mel: K2, ch: kc2, who: [['violin', 0, .8, 'pizz'], ['violin', 0, .25]], style: 'pluck', tempo: 88, dyn: .35, cue: 'violin' }, { mel: K1, ch: kc1, who: [['violin', 0, .8], ['wind', 12, .5]], style: 'march', tempo: 98, dyn: .5 },
    { mel: K2, ch: kc2, who: [['wind', 0, .8], ['violin', 0, .7]], style: 'march', timp: 2, tempo: 110, dyn: .65 }, { mel: K1, ch: kc1, who: [['brass', 0, 1], ['violin', 12, .8]], style: 'march', timp: 1, perc: 'c', tempo: 124, dyn: .85, cue: 'brass' },
    { mel: K2, ch: kc2, who: [['brass', 0, .9], ['violin', 12, .8], ['wind', 12, .5]], style: 'march', timp: 1, perc: 'b', tempo: 138, dyn: .95 }, { mel: K1, ch: kc1, who: [['brass', 0, 1], ['violin', 12, .9], ['wind', 24, .4]], style: 'march', timp: .5, perc: 'cb', tempo: 150, dyn: 1 }] }),
  compose({ id: 'cancan', name: 'Can-Can', by: 'Offenbach', level: 'Fast', col: '#ff7aa8', fin: 'C', phrases: [
    { mel: C1, ch: cc1, who: [['wind', 0, .9]], style: 'pluck', tempo: 116, dyn: .4 }, { mel: C2, ch: cc2, who: [['wind', 0, .8], ['violin', 0, .6]], style: 'march', perc: 't', tempo: 120, dyn: .5, cue: 'violin' },
    { mel: C1, ch: cc1, tr: 5, who: [['violin', 0, .9]], style: 'march', tempo: 126, dyn: .55 }, { mel: C2, ch: cc2, tr: 5, who: [['violin', 0, .8], ['brass', -12, .7]], style: 'march', timp: 2, perc: 's', tempo: 130, dyn: .75, cue: 'brass' },
    { mel: C1, ch: cc1, who: [['cello', -12, .9], ['wind', 0, .5]], style: 'march', tempo: 124, dyn: .4, cue: 'cello' }, { mel: C1, ch: cc1, who: [['brass', -12, .9], ['violin', 0, .9]], style: 'march', timp: 1, perc: 'cb', tempo: 138, dyn: .9 },
    { mel: C2, ch: cc2, who: [['brass', -12, 1], ['violin', 0, .9], ['wind', 12, .4]], style: 'march', timp: 1, perc: 'cbs', tempo: 146, dyn: 1 }] }),
  compose({ id: 'tell', name: 'William Tell', by: 'Rossini', level: 'The fastest gallop', col: '#ff9a4a', fin: 'E', phrases: [
    { mel: R0, ch: [['E', 6], ['B7', 2]], who: [['brass', 0, 1, 'tpt'], ['brass', -12, .7, 'horn']], timp: 2, tempo: 132, dyn: .8 }, { mel: R1, ch: rc, who: both(.8, .3), style: 'pluck', tempo: 134, dyn: .3, cue: 'violin' },
    { mel: R1, ch: rc, who: [['wind', 0, .9, 'clar'], ['wind', 12, .5, 'flute']], style: 'march', pad: 'violin', tempo: 136, dyn: .45, cue: 'wind' }, { mel: R1, ch: rc, tr: 5, who: [['violin', 0, .9]], style: 'march', perc: 't', tempo: 138, dyn: .5, dyn2: .7 },
    { mel: R1, ch: rc, who: [['cello', -12, 1], ['wind', 0, .5, 'clar']], style: 'march', tempo: 138, dyn: .35, dyn2: .6, cue: 'cello' }, { mel: R1, ch: rc, who: [['brass', 0, .9, 'tpt'], ['violin', 0, .8], ['violin', 12, .5]], style: 'march', timp: 1, perc: 'cs', tempo: 144, dyn: .85, cue: 'brass' },
    { mel: R1, ch: rc, tr: 5, who: [['violin', 0, .9], ['wind', 12, .5]], style: 'march', perc: 's', tempo: 146, dyn: .6, dyn2: .9 }, { mel: R1, ch: rc, who: [['brass', 0, 1, 'tpt'], ['brass', -12, .8, 'tbn'], ['violin', 12, .9], ['wind', 12, .5]], style: 'march', timp: .5, perc: 'cbs', tempo: 152, dyn: 1 }] })
];
// what the score asks for at beat b: { tempo, dyn }
export function ask(P, b, o = {}) { let k = P.marks.length - 1; while (k > 0 && P.marks[k].b > b) k--; const m = P.marks[k], f = Math.min(1, Math.max(0, (b - m.b) / m.len)); o.tempo = m.tempo + (m.tempo2 - m.tempo) * f; o.dyn = m.dyn + (m.dyn2 - m.dyn) * f; o.k = k; return o; }
