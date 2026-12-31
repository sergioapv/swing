#!/usr/bin/env python3
"""Renders the game music with OfflineAudioContext into assets/audio/*.mp3 + music.json (used when quality.lite). Needs the test rig, Chrome and ffmpeg."""
import asyncio, sys, json, base64, subprocess, pathlib
sys.path.insert(0, '/home/claude/qa'); from qa import route, REPO
from playwright.async_api import async_playwright
OUT = REPO/'assets/audio'; SR = 32000; PAD = .2
JS = r"""async ([id, SR, PAD]) => {
  let now = 0, off = null, secs = 0;
  const make = len => { off = new OfflineAudioContext(1, Math.ceil(len * SR), SR); Object.defineProperty(off, 'state', { get: () => 'running' }); Object.defineProperty(off, 'currentTime', { get: () => now });
    off.createDynamicsCompressor = () => { const g = off.createGain(); for (const k of ['threshold', 'ratio', 'attack', 'release', 'knee']) g[k] = { value: 0 }; return g; }; window.AudioContext = function () { return off; }; };
  const C = await import('./js/core.js?v=25'), B = await import('./js/baked.js?v=25');
  for (const g of ['racer', 'kart', 'drone', 'snow', 'force', 'fire']) await import(`./js/games/${g}.js?v=25`);
  const M = await import('./js/music.js?v=25');
  if (!id) return [...B.DEFS.keys(), 'fight-38-92', 'fight-38-100', 'fight-40-84', ...M.TRACKS.map(t => 'track-' + t.id)];
  if (C.AC) throw new Error('context already made');
  let P = 0, from = 0;
  const open = len => { make(len); C.audio(); C.master.gain.value = 1; };
  if (id.startsWith('song-')) { const s = B.DEFS.get(id), W = await import('./js/games/wheels-kit.js?v=25'); P = 128 * 60 / s.bpm / 4; from = .06 + P; open(.06 + 2 * P + 1); const song = new W.Song(s); song.start(); while (song.next < .06 + 2 * P + .3) { song.tick(); now += .1; } }
  else if (id.startsWith('fight-')) { const [, root, bpm] = id.split('-').map(Number), A = await import('./js/arena.js?v=25'); P = 128 * 60 / bpm / 4; from = .1 + P; open(.1 + 2 * P + 1); const f = new A.FightMusic(root, bpm); f.g.gain.cancelScheduledValues(0); f.g.gain.value = .5; f.k = .7; while (f.at < .1 + 2 * P + .3) { f.update(.7); now += .1; } }
  else { const tr = M.TRACKS.find(t => 'track-' + t.id === id), song = new M.SynthSong(tr); P = song.duration; from = PAD; open(P + PAD + 1); song.time = () => now - PAD; song.attach(); while (now - PAD < P) { song.pump(); now += .2; } }
  const x = (await off.startRendering()).getChannelData(0), n = Math.round(P * SR), a = Math.round(from * SR), pad = Math.round(PAD * SR), loop = !id.startsWith('track-');
  const y = new Float32Array(n + 2 * pad); for (let i = 0; i < y.length; i++) { let j = i - pad; if (loop) j = (j + n) % n; y[i] = j >= 0 || loop ? x[a + j] || 0 : 0; }
  let pk = 0; for (const v of y) pk = Math.max(pk, Math.abs(v)); const k = .9 / (pk || 1), pcm = new Int16Array(y.length); for (let i = 0; i < y.length; i++) pcm[i] = Math.round(y[i] * k * 32767);
  const url = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(new Blob([pcm.buffer])); });
  return { pcm: url.split(',')[1], info: { ls: PAD, le: loop ? +(PAD + n / SR).toFixed(5) : 0, g: +(1 / k).toFixed(4) } };
}"""
async def main():
    OUT.mkdir(parents=True, exist_ok=True); f = OUT/'music.json'; meta = json.loads(f.read_text()) if f.exists() and '--all' not in sys.argv else {}
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        async def run(i):
            pg = await b.new_page(); await pg.route('**/*', route); await pg.goto('http://swing.local/index.html?look=full', wait_until='commit'); await pg.wait_for_function('window.__swing', polling=100)
            r = await pg.evaluate(JS, [i, SR, PAD]); await pg.close(); return r
        for i in await run(None):
            if i in meta and (OUT/(i + '.mp3')).exists(): continue
            r = await run(i); meta[i] = r['info']; rate = '48k' if i.startswith('track-') else '56k'
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', rate, str(OUT/(i + '.mp3'))], input=base64.b64decode(r['pcm']), check=True)
            (OUT/'music.json').write_text(json.dumps(meta)); print(i, (OUT/(i + '.mp3')).stat().st_size, r['info'], flush=True)
        await b.close()
    (OUT/'music.json').write_text(json.dumps(meta)); print('total', sum(f.stat().st_size for f in OUT.iterdir()))
asyncio.run(main())
