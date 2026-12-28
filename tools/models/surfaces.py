"""Scanned materials and real skies for the saber arena, from ambientCG.com (CC0), and the light baked onto its floor.
    python3 tools/models/surfaces.py tex sky bake     (reads the unpacked downloads in $RAW)
tex:  assets/tex/<name>.webp   = colour relative to its own average (so any model colour can be multiplied in), <name>_n.webp = normal xy + roughness
sky:  assets/sky/<n>.webp      = 360° picture of the half above the horizon, bright parts squeezed with x/(1+x), middle = straight ahead (-z);  <n>.hdr = tiny HDR version for reflections
bake: assets/sky/<n>_floor.webp = light and shadow on the floor seen from above, x and z from -6.4 to 6.4 m"""
import os, sys, glob, json, numpy as np, cv2
from PIL import Image
RAW = os.environ.get('RAW', '/home/claude/qa/work/gfx/raw/'); H = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../'); T, S = H + 'assets/tex/', H + 'assets/sky/'
SETS = {'stone': ('Concrete034', 1024), 'rock': ('Rock058', 512), 'metal': ('Metal050C', 512), 'brass': ('Metal054A', 512), 'wood': ('Planks037A', 512), 'cloth': ('Fabric061', 512), 'moss': ('Ground068', 512), 'roof': ('RoofingTiles013A', 512)}
def tex():
    for n, (a, s) in SETS.items():
        f = lambda k: next(iter(glob.glob(f'{RAW}tx/{a}/*_{k}.jpg')), None); rd = lambda k, d=128: np.asarray(Image.open(f(k)).convert('RGB').resize((s, s), Image.LANCZOS)).astype(np.float32) / 255 if f(k) else np.full((s, s, 3), d / 255, np.float32)
        c = rd('Color') ** 2.2 * (.35 + .65 * rd('AmbientOcclusion', 255)); c = c / c.mean((0, 1)); Image.fromarray((np.clip(np.sqrt(c / 4), 0, 1) * 255).astype(np.uint8)).save(T + n + '.webp', quality=80, method=6)
        q = rd('NormalGL'); r = rd('Roughness')[..., :1]; Image.fromarray((np.clip(np.concatenate([q[..., :2], r / max(r.mean(), .01) * .5], 2), 0, 1) * 255).astype(np.uint8)).save(T + n + '_n.webp', quality=82, method=6)
# picture, sun direction left/right (radians), middle brightness, contrast, colour of the shadows, colour of the lights
SKY = [('EveningSkyHDRI046B', -.37, .26, 1.25, (1.1, .9, .82), (1.35, 1.0, .72)), ('MorningSkyHDRI011B', .3, .2, 1.15, (.8, .72, 1.12), (1.25, .95, 1.02)), ('EveningSkyHDRI048B', -.55, .3, 1.35, (.72, 1.02, 1.), (1.12, 1.12, .88)), ('EveningSkyHDRI049B', .12, .3, 1.3, (1.12, .78, .82), (1.45, 1., .62)), ('NightSkyHDRI008', 0, .075, 1.5, (.62, .6, 1.35), (1.05, .95, 1.4))]
def rgbe(p, a):
    m = a.max(2); e = np.ceil(np.log2(np.maximum(m, 1e-9))); k = 2. ** e; o = np.zeros((*m.shape, 4), np.uint8); o[..., :3] = np.clip(a / k[..., None] * 256, 0, 255); o[..., 3] = np.clip(e + 128, 0, 255); o[m < 1e-8] = 0; open(p, 'wb').write(b'#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y %d +X %d\n' % m.shape + o.tobytes())
def sky():
    import OpenEXR; meta = []
    for i, (n, az, mid, con, sh, hi) in enumerate(SKY):
        c = OpenEXR.File((glob.glob(f'{RAW}sky/{n}_4K/*.exr') + glob.glob(f'{RAW}sky/{n}/*.exr'))[0]).channels(); k = list(c); a = (c[k[0]].pixels[..., :3] if len(k) == 1 else np.dstack([c[q].pixels for q in 'RGB'])).astype(np.float32); a = np.nan_to_num(a); h, w = a.shape[:2]; L = a.mean(2, keepdims=True); med = np.median(L[:h // 2])
        if 'Night' in n: a = np.minimum(a, med * 9); a = cv2.GaussianBlur(cv2.erode(a, np.ones((5, 5))), (0, 0), 3)       # only the milky way's glow: the game draws the stars sharp
        a = np.roll(a, int((az / 6.2832) * w), 1); a = a / med; L = a.mean(2, keepdims=True); a = a * np.maximum(L, 1e-4) ** (con - 1) * mid; L = a.mean(2, keepdims=True); m = np.clip(L / (L + mid * 1.3), 0, 1); a = a * (np.array(sh) * (1 - m) + np.array(hi) * m); a = np.minimum(a, 60)
        if 'Night' not in n: a[int(h * .52):] = a[int(h * .5):int(h * .52)].mean(0)      # below the horizon there are only our clouds
        q = (a / (1 + a))[:h // 2]; Image.fromarray((np.clip(q, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).save(S + f'{i}.webp', quality=84 if 'Night' not in n else 70, method=6)
        e = cv2.resize(np.roll(a, -w // 4, 1), (128, 64), interpolation=cv2.INTER_AREA); rgbe(S + f'{i}.hdr', e); hz = a[int(h * .46):int(h * .5)].reshape(-1, 3); front = a[int(h * .44):int(h * .5), int(w * .3):int(w * .7)].reshape(-1, 3); meta.append(dict(horizon=np.median(front, 0).round(3).tolist(), avg=a[:h // 2].mean((0, 1)).round(3).tolist(), top=np.median(a[:h // 4], (0, 1)).round(3).tolist())); print(i, n, meta[-1], os.path.getsize(S + f'{i}.webp') // 1000, 'KB')
THEME = [('set_rusty', 'gear0', 'gear1', 'gear2'), ('set_mira',), ('set_brumble',), ('set_saffron', 'ship0', 'ship1'), ('set_regent', 'set_regent_glow')]
SUN = [((-.35, .36, -.9), (1, .62, .34)), ((.4, .34, -.9), (1, .7, .62)), ((-.5, .5, -.8), (1, .95, .75)), ((.12, .34, -1), (1, .62, .3)), ((.22, .5, -.9), (.62, .68, 1))]; FIRE = [(1, .6, .2), (.3, 1, .8), (.8, 1, .35), (1, .5, .15), (.6, .5, 1)]; AMB = [(.55, .5, .6), (.6, .5, .75), (.5, .62, .6), (.6, .42, .5), (.3, .3, .62)]
def bake():
    import bpy, math, OpenEXR; from mathutils import Vector
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=H + 'assets/models/duel/arena.glb'); O = {o.name: o for o in bpy.data.objects}; s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = 128; s.cycles.use_denoising = True; s.cycles.diffuse_bounces = 3; s.render.resolution_x = s.render.resolution_y = 512; s.render.image_settings.file_format = 'OPEN_EXR'
    w = bpy.data.materials.new('white'); w.use_nodes = True; w.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.7, .7, .7, 1); w.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1; w.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0
    f = O['floor']; [f.material_slots[i].__setattr__('material', w) for i in range(len(f.material_slots))]
    def copy(n, x, z): q = O[n].copy(); bpy.context.collection.objects.link(q); q.location = (O[n].location.x + x, O[n].location.y - z, O[n].location.z); return q
    G = []
    for i in range(8): a = i / 8 * math.tau + math.pi / 8; G += [copy('pillar', math.sin(a) * 5.65, math.cos(a) * 5.65), copy('pillar_fire', math.sin(a) * 5.65, math.cos(a) * 5.65)]
    G += [copy('gate', 0, -6.1), copy('gate_glow', 0, -6.1)]
    for n in O: O[n].hide_render = n != 'floor' and O[n].type == 'MESH'
    for q in list(G) + [O[n] for n in O if n != 'floor']: q.visible_camera = False
    s.world = bpy.data.worlds.new('w'); s.world.use_nodes = True; bg = s.world.node_tree.nodes['Background']; l = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); bpy.context.collection.objects.link(l); l.data.angle = .06
    c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); bpy.context.collection.objects.link(c); s.camera = c; c.data.type = 'ORTHO'; c.data.ortho_scale = 12.8; c.location = (0, 0, 20)
    glow = [m for m in bpy.data.materials if m.name.startswith('glow')]
    for i in range(5):
        for t in THEME:
            for n in t: O[n].hide_render = t is not THEME[i]
        d, col = SUN[i]; l.rotation_euler = Vector((-d[0], d[2], -d[1])).to_track_quat('-Z', 'Y').to_euler(); l.data.color = col; l.data.energy = 4.2; bg.inputs[0].default_value = (*AMB[i], 1); bg.inputs[1].default_value = .75
        for m in glow: b = m.node_tree.nodes.get('Principled BSDF'); b.inputs['Emission Color'].default_value = (*FIRE[i], 1); b.inputs['Emission Strength'].default_value = 22
        p = f'/tmp/fl{i}.exr'; s.render.filepath = p; bpy.ops.render.render(write_still=True); c_ = OpenEXR.File(p).channels(); k = list(c_); a = np.nan_to_num((c_[k[0]].pixels[..., :3] if len(k) == 1 else np.dstack([c_[q].pixels for q in 'RGB'])).astype(np.float32)); m = np.percentile(a.max(2)[100:412, 100:412], 97); a = np.clip(a / m, 0, 1.6) / 1.6; Image.fromarray((np.sqrt(a) * 255).astype(np.uint8)).save(S + f'{i}_floor.webp', quality=86, method=6); print('floor', i, m)
for a in sys.argv[1:]: {'tex': tex, 'sky': sky, 'bake': bake}[a]()
