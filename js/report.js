// "TV report": what this TV is and how each game really ran, shown on the phone on request. Nothing is sent anywhere else and nothing personal is in it.
const clock = window.__wall || performance.now.bind(performance);
const games = [];                       // the last few games played
let G = null, env = null, bench = null, benching = false, fpsEl = null, fpsAt = 0, fpsN = 0, fpsMax = 0;
export const T = { u: 0, h: 0, r: 0, m: 0, msgs: 0 };                    // this frame's JavaScript time, filled by core.js
export function init(e) { env = e; try { if (localStorage.getItem('swing-fps') === '1') showFps(true); } catch (_) {} }
export function game(id) {
  G = games.find(g => g.id === id);
  if (G) games.splice(games.indexOf(G), 1); else G = { id, n: 0, sum: 0, max: 0, over: 0, u: 0, h: 0, r: 0, m: 0, msgs: 0, lvl: '', calls: 0, tris: 0, link: '' };
  games.push(G); if (games.length > 6) games.shift();
}
export function frame(ms, level, info, link) {
  if (G && ms < 1000) { G.n++; G.sum += ms; if (ms > G.max) G.max = ms; if (ms > 40) G.over++; G.u += T.u; G.h += T.h; G.r += T.r; G.m += T.m; G.msgs += T.msgs; G.lvl = level; G.calls = info.render.calls; G.tris = info.render.triangles; G.link = link; }
  T.u = T.h = T.r = T.m = T.msgs = 0;
  if (!fpsEl) return;
  fpsN++; fpsMax = Math.max(fpsMax, ms); const now = clock(); if (now - fpsAt < 500) return;
  fpsEl.textContent = Math.round(fpsN * 1000 / (now - fpsAt)) + ' fps · worst ' + Math.round(fpsMax) + ' ms · ' + level + ' · ' + info.render.calls + ' calls'; fpsAt = now; fpsN = 0; fpsMax = 0;
}
export function showFps(on) {
  try { localStorage.setItem('swing-fps', on ? '1' : '0'); } catch (_) {}
  if (on === !!fpsEl) return;
  if (!on) { fpsEl.remove(); fpsEl = null; return; }
  fpsEl = document.createElement('div'); fpsEl.style.cssText = 'position:fixed;left:4px;bottom:2px;z-index:7;font:600 14px monospace;color:#fff;background:rgba(0,0,0,.6);padding:1px 6px;pointer-events:none'; document.body.appendChild(fpsEl);
}

// ---------- one-second benchmark ----------
const spin = (ms, f) => { const t0 = clock(); let n = 0, t; do { f(n); n++; t = clock() - t0; } while (t < ms && n < 1e6); return [n, t || 1]; };
export function runBench(done) {
  if (bench || benching) return done && done(); benching = true; const B = {};
  const gl2 = () => {
    const c = document.createElement('canvas'); c.width = 960; c.height = 540; const gl = c.getContext('webgl2') || c.getContext('webgl'); if (!gl) return;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }, pr = gl.createProgram();
    gl.attachShader(pr, sh(35633, 'attribute vec2 p;uniform float s;void main(){gl_Position=vec4(p*s,0.,1.);}')); gl.attachShader(pr, sh(35632, 'precision mediump float;void main(){gl_FragColor=vec4(.3,.5,.7,.5);}')); gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(34962, gl.createBuffer()); gl.bufferData(34962, new Float32Array([-1, -1, 3, -1, -1, 3]), 35044); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, 5126, false, 0, 0); gl.enable(3042); gl.blendFunc(770, 771);
    const s = gl.getUniformLocation(pr, 's'), px = new Uint8Array(4), sync = () => gl.readPixels(0, 0, 1, 1, 6408, 5121, px);
    gl.uniform1f(s, 1); gl.drawArrays(4, 0, 3); sync();
    let [n, t] = spin(220, () => { for (let i = 0; i < 4; i++) gl.drawArrays(4, 0, 3); sync(); }); B.fill = Math.round(n * 4 * 960 * 540 / t / 1000) + ' Mpix/s';
    gl.uniform1f(s, .002); [n, t] = spin(220, () => { for (let i = 0; i < 100; i++) { gl.uniform1f(s, .002 + i * 1e-6); gl.drawArrays(4, 0, 3); } sync(); }); B.draws = Math.round(n * 100 / t) + ' draw calls/ms';
    const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext();
  };
  const steps = [
    () => { let a = 0; const [n, t] = spin(200, () => { for (let i = 0; i < 1000; i++) a += Math.sin(i) * Math.sqrt(i); }); B.js = Math.round(n / t * 1000) / 1000 + ' Mloop/ms' + (a === 1 ? ' ' : ''); },
    () => { const c = document.createElement('canvas'); c.width = 960; c.height = 540; const g = c.getContext('2d'); g.font = '800 40px sans-serif'; g.lineWidth = 6; const [n, t] = spin(200, i => { g.strokeText('Score 12345', 20 + i % 500, 60 + i % 400); g.fillText('Score 12345', 20 + i % 500, 60 + i % 400); if (i % 20 === 19) g.getImageData(0, 0, 1, 1); }); B.text = Math.round(n / t * 10) / 10 + ' outlined texts/ms'; },
    gl2
  ];
  const next = () => { const f = steps.shift(); if (!f) { bench = B; benching = false; return done && done(); } try { f(); } catch (e) { B.error = String(e).slice(0, 60); } setTimeout(next, 30); };
  next();
}

export function text() {
  const { renderer, view, quality, audio } = env, gl = renderer.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info'), AC = audio();
  const r1 = v => Math.round(v * 10) / 10, L = [
    'Swing! TV report v' + (window.SWING_V || '?') + ' · ' + (quality.lite ? 'light' : 'full') + ' (' + quality.look + ')',
    'UA: ' + navigator.userAgent.slice(0, 220),
    'GPU: ' + String(gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER)).slice(0, 90),
    (window.WebGL2RenderingContext && gl instanceof WebGL2RenderingContext ? 'WebGL2' : 'WebGL1') + ' · max texture ' + gl.getParameter(gl.MAX_TEXTURE_SIZE) + ' · cores ' + (navigator.hardwareConcurrency || '?'),
    'Screen ' + screen.width + 'x' + screen.height + ' · window ' + innerWidth + 'x' + innerHeight + ' · dpr ' + r1(window.devicePixelRatio || 1),
    '3D ' + renderer.domElement.width + 'x' + renderer.domElement.height + ' · HUD ' + Math.round(view.W * view.HD) + 'x' + Math.round(view.H * view.HD),
    'Audio: ' + (AC ? AC.state + ' ' + AC.sampleRate + ' Hz, clock ' + (env.audioRate() == null ? '?' : env.audioRate() > .5 ? 'advancing' : 'stuck') : 'not started'),
    'Bench: ' + (bench ? Object.values(bench).join(' · ') : 'not run'),
    '', 'Games (ms per frame; js = update/hud/render/messages):'
  ];
  for (const g of games) if (g.n) L.push(g.id + ': ' + Math.round(g.sum / 1000) + 's · avg ' + r1(g.sum / g.n) + ' worst ' + Math.round(g.max) + ' · >40ms ' + Math.round(g.over * 100 / g.n) + '% · js ' + [g.u, g.h, g.r, g.m].map(v => r1(v / g.n)).join('/') + ' · ' + g.lvl + ' · ' + g.calls + ' calls ' + Math.round(g.tris / 1000) + 'k tris · phone ' + Math.round(g.msgs * 1000 / Math.max(1, g.sum)) + '/s ' + g.link);
  if (window.__errs && window.__errs.length) L.push('Errors: ' + window.__errs.slice(-3).join(' | ').slice(0, 300));
  return L.join('\n').slice(0, 3000);
}
