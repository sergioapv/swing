"""Fast test rig for Swing! games. The page's clock is faked, so N seconds of play are simulated as fast as the CPU allows and
only the frames you ask for are drawn. Phones are simulated through the game's REAL input path (quaternion stream, smoothing, buttons).

    import asyncio, sys; sys.path.insert(0,'/home/claude/qa')
    from qa import Rig
    async def main():
        async with Rig(players=1) as r:                       # Rig(players=4), Rig(touch=True) = phone alone 844x390
            await r.open('racer')                              # opens the game and shows its intro
            await r.shot('intro'); await r.tap('a')            # tap = press and release a button (a b c v), player 0 by default
            await r.run(3, "t=>({hold:'wheel', roll:20*Math.sin(t*2), pitch:0, a:1})")   # simulate 3 s; motion function of t, or a list with one per player
            await r.shot('drive')                              # → /home/claude/qa/out/<game>/drive.png  (look at it with Read)
            print(await r.js('G.state'))                       # G = the game object, S = window.__swing
            print(await r.stats())                             # draw calls, triangles, update cost; page errors
            await r.strip('jump', 1.2, 6, "t=>({pitch:t<.15?-600*t:0})")      # filmstrip: 6 frames over 1.2 s in one picture
    asyncio.run(main())

Motion result keys: hold: 'point' (default; screen up, top edge at the TV) | 'wheel' (sideways, screen facing you) | 'flat' (tray)
  yaw (+ = right), pitch (+ = up), roll (+ = right side down) in degrees; for 'wheel', pitch + = top edge away from you (push, nose down) · a b c v: 0/1 · jx jy: thumbstick · acc: shake in m/s²
  q: [x,y,z,w] raw device quaternion instead of angles. Events: r.hit(v) (drum-like strike), r.punch(m).
touch=True: r.finger('down'|'move'|'up', x, y); r.button('a',1/0) presses on-screen buttons; motion functions drive the gyro.
Real-time things (WebAudio clock, setTimeout, network) are NOT faked; pass realtime=True for music-synced games.
Only two browsers may run at once on this machine: Rig waits for a free slot. Keep sessions short, never leave one open.
"""
import asyncio, fcntl, json, os, time, pathlib, math
from playwright.async_api import async_playwright
Q = pathlib.Path('/home/claude/qa'); L = Q/'libs'; REPO = pathlib.Path('/home/claude/swing-repo')
LIBS = {'peerjs@': L/'peerjs-1.5.4/package/dist/peerjs.min.js', 'mqtt@': L/'mqtt-5.10.1/package/dist/mqtt.min.js', 'qrcode': L/'qrcodejs-1.0.0/package/qrcode.min.js',
        'three@0.170.0/build': L/'three-0.170.0/package/build/three.module.min.js', 'rapier3d-compat': L/'new/package/rapier.es.js'}
MIME = {'.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.css': 'text/css', '.wasm': 'application/wasm'}
async def route(r):
    u = r.request.url
    if 'three@0.170.0/examples/jsm/' in u: return await r.fulfill(path=L/'three-0.170.0/package/examples/jsm'/u.split('examples/jsm/')[1].split('?')[0], content_type='text/javascript')
    for k, v in LIBS.items():
        if k in u: return await r.fulfill(path=v, content_type='text/javascript')
    if u.startswith('http://swing.local/'):
        p = REPO/(u[19:].split('?')[0].split('#')[0] or 'index.html')
        return await (r.fulfill(path=p, content_type=MIME.get(p.suffix, 'application/octet-stream')) if p.is_file() else r.fulfill(status=404, body='no ' + str(p)))
    await r.abort()
FAKE = r"""
(() => { let T = 1000; const q = []; let id = 1; window.__qa = { now: () => T };
  Performance.prototype.now = function () { return T; }; const D0 = Date.now(); Date.now = () => D0 + T;
  window.requestAnimationFrame = f => { q.push([id, f]); return id++; }; window.cancelAnimationFrame = i => { const k = q.findIndex(e => e[0] === i); if (k >= 0) q.splice(k, 1); };
  __qa.tick = ms => { T += ms; const l = q.splice(0); for (const [, f] of l) try { f(T); } catch (e) { (window.__errs = window.__errs || []).push(String(e && e.stack || e).slice(0, 400)); } };
})();"""
PADS = r"""
(() => { const S = __swing, D = Math.PI / 180, mul = (a, b) => [a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1], a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0], a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3], a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]], ax = (x, y, z, d) => { const s = Math.sin(d * D / 2); return [x * s, y * s, z * s, Math.cos(d * D / 2)]; };
  // world: x right, y towards the TV, z up. Device: x right edge, y top edge, z out of the screen.
  const quat = m => { if (m.q) return m.q; const y = ax(0, 0, 1, -(m.yaw || 0)), p = ax(1, 0, 0, m.pitch || 0), r = ax(0, 1, 0, m.roll || 0); if (m.hold === 'wheel') { // sideways, screen facing you: top edge to the left
      const base = mul(ax(1, 0, 0, 90), ax(0, 0, 1, 90)), roll = ax(0, 1, 0, m.roll || 0), pit = ax(1, 0, 0, -(m.pitch || 0)); return mul(y, mul(pit, mul(roll, base))); } return mul(y, mul(p, r)); };
  const ang = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3]))) / D, st = [{}, {}, {}, {}], sent = []; __qa.sent = sent; __qa.st = st;
  __qa.connect = n => { for (let i = 0; i < n; i++) { const p = S.players[i]; p.reset(); p.mode = 'phone'; p.id = 'qa' + i; p.needCal = true; p.conn = { open: true, send: s => { const m = JSON.parse(s); sent.push([i, m]); if (sent.length > 400) sent.shift(); }, close() {} }; __qa.feed(i, {}, 16); } };
  __qa.feed = (i, m, ms) => { const s = st[i]; Object.assign(s, { a: 0, b: 0, c: 0, v: 0, ...(s.keep || {}), ...m }); const q = quat(m), w = s.q ? ang(s.q, q) / (ms / 1000) : 0; s.q = q; S.players[i].onMsg({ t: 's', ts: performance.now(), q, s: Math.round(w), g: m.acc || 0, b: s.a | s.b << 1 | s.c << 2 | s.v << 3, j: [m.jx || 0, m.jy || 0] }); };
  const R = S.renderer, real = R.render.bind(R); let skip = false; R.render = (s, c) => { if (!skip) real(s, c); };
  __qa.run = (sec, fns, n, ms, touch) => { const F = fns.map(f => typeof f === 'string' ? eval('(' + f + ')') : f), N = Math.round(sec * 1000 / ms), t0 = performance.now(); skip = true; let cost = 0; const c0 = __qa.wall();
    for (let k = 0; k < N; k++) { if (k === N - 1) skip = false; const t = (k + 1) * ms / 1000; if (touch) { const f = F[0]; if (f) { const q = quat(f(t)), [x, y, z, w] = q, m21 = 2*(x*y+z*w), m22 = 1-2*(x*x+z*z), m12 = 2*(x*y-z*w), m32 = 2*(y*z+x*w), m31 = 2*(x*z-y*w), m33 = 1-2*(x*x+y*y); dispatchEvent(new (window.DeviceOrientationEvent||class extends Event{constructor(n,o){super(n);Object.assign(this,o)}})('deviceorientation', { alpha: Math.atan2(-m12, m22) / D, beta: Math.asin(Math.max(-1, Math.min(1, m32))) / D, gamma: Math.atan2(-m31, m33) / D })); } }
      else for (let i = 0; i < n; i++) { const f = F[i] || F[0]; __qa.last = __qa.last || []; const m = f ? f(t) : __qa.last[i] || {}; __qa.last[i] = m; __qa.feed(i, m || {}, ms); }
      if (k === N - 1) { const w = __qa.wall(); __qa.cost = N > 1 ? (w - c0) / (N - 1) : 0; R.info.autoReset = false; R.info.reset(); } __qa.tick(ms); }
    return N; };
})();"""
class Rig:
    def __init__(self, players=1, touch=False, w=1280, h=720, realtime=False, fps=60, quality='high', keep_intro=True):
        self.n, self.touch, self.rt, self.ms, self.q = players, touch, realtime, 1000 / fps, quality; self.w, self.h = (844, 390) if touch else (w, h); self.game = 'misc'
    async def __aenter__(self):
        self.lock = None; t0 = time.time()
        while not self.lock:
            for i in range(2):
                f = open(Q/f'slot{i}.lock', 'w')
                try: fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB); self.lock = f; break
                except BlockingIOError: f.close()
            if not self.lock: await asyncio.sleep(.5)
        self.pw = await async_playwright().start()
        self.b = await self.pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'])
        cx = await self.b.new_context(viewport={'width': self.w, 'height': self.h}, has_touch=self.touch, is_mobile=self.touch, screen={'width': 390, 'height': 844} if self.touch else None); self.pg = pg = await cx.new_page(); pg.set_default_timeout(90000)
        self.errs = []; pg.on('pageerror', lambda e: self.errs.append(str(e)[:400])); pg.on('console', lambda m: self.errs.append('console: ' + m.text[:400]) if m.type == 'error' and 'ERR_FAILED' not in m.text and 'WebSocket' not in m.text else None)
        await pg.add_init_script("window.__wall=performance.now.bind(performance);window.MQTT_URLS=[];window.PEER_OPTS={host:'127.0.0.1',port:1,path:'/',secure:false};" + ('' if self.rt else FAKE) + "window.__qaWall=1;" + ("Object.defineProperty(screen,'orientation',{value:{angle:90,lock:async()=>{}},configurable:true});" if self.touch else ''))
        await pg.route('**/*', route); await pg.goto('http://swing.local/index.html', wait_until='commit'); await pg.wait_for_function("window.__swing", polling=100)
        if self.rt: await pg.evaluate("window.__qa={wall:()=>performance.now()};0")
        else: await self.pg.evaluate("__qa.wall=window.__wall;0")
        await pg.evaluate(PADS); await pg.evaluate("window.S=__swing;0")
        if self.touch: await pg.evaluate("document.getElementById('here').click();0"); await asyncio.sleep(.3)
        else: await pg.evaluate(f"document.getElementById('lobby').style.display='none';0"); await pg.click('#mouse', force=True, timeout=3000) if False else await pg.evaluate("document.getElementById('mouse').click();0"); await pg.evaluate(f"__qa.connect({self.n});0")
        if self.q != 'high': await pg.evaluate("S.quality.high=false;0")
        await self.run(.1); return self
    async def __aexit__(self, *a):
        try: await self.b.close(); await self.pw.stop()
        finally: self.lock.close()
    async def js(self, s): return await self.pg.evaluate(s)
    async def open(self, id, start=False):
        self.game = id; ok = await self.pg.evaluate(f"S.open('{id}')"); await self.pg.evaluate("window.G=S.current();0"); await self.run(.2)
        if not ok or self.errs: print('OPEN PROBLEM', ok, self.errs, await self.js("(window.__errs||[]).slice(-3)"))
        if start: await self.start()
    async def start(self): await (self.finger_tap(self.w / 2, self.h * .7) if self.touch else self.tap('a')); await self.run(.1)
    async def run(self, sec, motion=None):
        if self.rt:
            t0 = time.time()
            fs = motion if isinstance(motion, list) else [motion] if motion else []
            if fs and not self.touch: await self.pg.evaluate("([fs,n,sec])=>new Promise(res=>{const F=fs.map(f=>eval('('+f+')')),t0=performance.now();let l=t0;(function k(){const w=performance.now(),t=(w-t0)/1000;for(let i=0;i<n;i++){const f=F[i]||F[0];__qa.feed(i,f(t)||{},Math.max(4,w-l))}l=w;t<sec?requestAnimationFrame(k):res()})()})", [fs, self.n, sec])
            else: await asyncio.sleep(sec)
            return
        fs = motion if isinstance(motion, list) else [motion] if motion else []; left = sec
        while left > 1e-6:                                    # in chunks, so async things (loading, promises) get a turn
            s = min(left, 2.0); off = sec - left; g = [f"(t=>({f})(t+{off}))" if f else None for f in fs]
            await self.pg.evaluate("([s,f,n,ms,t])=>{__qa.run(s,f,n,ms,t)}", [max(s, self.ms / 1000), g, self.n, self.ms, self.touch]); left -= s
    async def tap(self, k='a', n=0, ms=80):
        await self.js(f"(()=>{{const s=__qa.st[{n}];s.keep={{...(s.keep||{{}}),{k}:1}};}})();0"); await self.run(ms / 1000); await self.js(f"(()=>{{delete __qa.st[{n}].keep.{k};}})();0"); await self.run(.05)
    async def hold(self, k, on=1, n=0): await self.js(f"(()=>{{const s=__qa.st[{n}];s.keep=s.keep||{{}};{'s.keep.'+k+'=1' if on else 'delete s.keep.'+k};}})();0")
    async def hit(self, v=700, n=0): await self.js(f"S.players[{n}].onMsg({{t:'hit',v:{v}}});0")
    async def punch(self, m=25, n=0): await self.js(f"S.players[{n}].onMsg({{t:'punch',m:{m},a:[0,{m},0],aw:[0,{m},0],r:[0,0,0]}});0")
    async def finger(self, what, x, y, i=1): await self.js(f"document.getElementById('gl').dispatchEvent(new PointerEvent('pointer{what}',{{pointerId:{i},clientX:{x},clientY:{y},bubbles:true}}));0")
    async def finger_tap(self, x, y): await self.finger('down', x, y); await self.run(.06); await self.finger('up', x, y); await self.run(.1)
    async def button(self, k, on=1): await self.js(f"document.querySelector('#touchui [data-k={k}]').dispatchEvent(new PointerEvent('pointer{'down' if on else 'up'}',{{pointerId:7,bubbles:true}}));0")
    def path(self, name): d = Q/'out'/self.game; d.mkdir(parents=True, exist_ok=True); return d/f'{name}.png'
    async def shot(self, name):
        await self.run(self.ms / 1000); p = self.path(name); await self.pg.screenshot(path=p); print('shot', p); return p
    async def strip(self, name, sec, n=6, motion=None, cols=3):
        from PIL import Image
        ims = []; fs = motion if isinstance(motion, list) else [motion] if motion else []
        for k in range(n): await self.run(sec / n, [f"(t=>({f})(t+{k*sec/n}))" for f in fs] or None); p = self.path('_f'); await self.pg.screenshot(path=p); ims.append(Image.open(p).convert('RGB').resize((640, int(640 * self.h / self.w))))
        w, h = ims[0].size; out = Image.new('RGB', (w * cols, h * math.ceil(n / cols)))
        for i, m in enumerate(ims): out.paste(m, (i % cols * w, i // cols * h))
        p = self.path(name); out.save(p); print('strip', p); return p
    async def card(self):
        """Save the current frame, without the HUD, as this game's menu picture."""
        from PIL import Image
        await self.js("document.getElementById('hud').style.visibility='hidden';0"); await self.run(self.ms / 1000); p = self.path('_c'); await self.pg.screenshot(path=p); await self.js("document.getElementById('hud').style.visibility='';0")
        im = Image.open(p).convert('RGB'); w, h = im.size; W = int(h * 1.25); im.crop(((w - W) // 2, 0, (w + W) // 2, h)).resize((640, 512), Image.LANCZOS).save(REPO/'assets/cards'/f'{self.game}.jpg', quality=86); print('card saved')
    async def stats(self):
        await self.run(1); i = await self.js("({calls:S.renderer.info.render.calls,tris:S.renderer.info.render.triangles,programs:S.renderer.info.programs.length,textures:S.renderer.info.memory.textures,geometries:S.renderer.info.memory.geometries,updateMs:+(__qa.cost||0).toFixed(2)})"); i['errors'] = self.errs + (await self.js("window.__errs||[]")); return i
