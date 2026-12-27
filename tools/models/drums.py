"""Air Drums: the kit you sit behind and the festival stage in front of you. Output: assets/models/drums/{kit,stage}.glb (band.glb comes from people.py).
Kit parts have their origin at the middle of the playing surface, exactly where js/drums.js puts them. Game x,y,z = Blender x, z, −y."""
import sys; sys.path.insert(0, 'tools'); from bl import *
import numpy as np
LOOK = '--look' in sys.argv; reset()
def P(x, y, z): return (x, -z, y)
def group(objs, name):
    o = join(objs, name); bpy.context.view_layer.update(); o.data.transform(o.matrix_world); o.matrix_world = Matrix(); [o.data.uv_layers.remove(u) for u in list(o.data.uv_layers)]; o.data.validate(); return o
def tube(name, pts, r, m, res=2):
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '3D'; s = c.splines.new('POLY'); s.points.add(len(pts) - 1); c.bevel_depth = r; c.bevel_resolution = res; c.use_fill_caps = True
    for i, q in enumerate(pts): s.points[i].co = (*q, 1)
    o = bpy.data.objects.new(name, c); bpy.context.collection.objects.link(o); apply(o); o = bpy.context.object; o.data.materials.clear(); o.data.materials.append(m); sharp(o, 50); return o
shell = mat('tint', '#ffffff', rough=.18, coat=1); chrome = mat('chrome', '#eef1f6', rough=.14, metal=1); black = mat('black', '#121218', rough=.4, coat=.4); rubber = mat('rubber', '#1c1c22', rough=.8); steel = mat('steel', '#5a6070', rough=.35, metal=.9); wood = mat('wood', '#e8b878', rough=.4, coat=.5); gold = mat('gold', '#ffc23a', rough=.22, metal=1)
OUT = []
def drum(name, r, h, lugs):
    # shell hangs below the head; hoops, lugs and tension rods
    o = [lathe('s', [(r * .985, -h), (r * .985, -.012), (r * .95, -.012), (r * .95, -h)], mat=shell, seg=44)]
    for z in (.004, -h - .004): o += [lathe('hp', [(r * .97, z - .016), (r * 1.035, z - .016), (r * 1.04, z + .008), (r * 1.015, z + .012), (r * .985, z + .008), (r * .985, z - .01)], mat=chrome, seg=44)]
    for i in range(lugs):
        a = (i + .5) / lugs * math.tau; c, s = math.cos(a), math.sin(a); o += [cyl('rd', .0032, h, (c * r * 1.035, s * r * 1.035, -h / 2), mat=chrome, seg=6), box('lg', (.018, .02, min(.06, h * .4)), (c * r * 1.02, s * r * 1.02, -h / 2), (0, 0, math.degrees(a)), chrome, .006), cyl('nt', .0065, .014, (c * r * 1.035, s * r * 1.035, .012), mat=chrome, seg=8)]
    OUT.append(group(o, name)); return OUT[-1]
drum('snare', .19, .14, 10); drum('tom1', .16, .2, 8); drum('tom2', .16, .2, 8); drum('floor', .22, .34, 8)
# bass drum, lying: front face towards the crowd, you see the batter side. origin at its middle
def bass():
    r, d = .31, .4; o = [lathe('s', [(r * .97, -d / 2), (r * .97, d / 2)], (0, 0, 0), (90, 0, 0), shell, 52)]
    for y in (-d / 2, d / 2): o += [torus('hp', r, .021, (0, y, 0), (90, 0, 0), shell, 52, 10), torus('h2', r * .955, .008, (0, y * 1.05, 0), (90, 0, 0), chrome, 52, 8), cyl('hd', r * .95, .012, (0, y * .97, 0), (90, 0, 0), mat('hd%d' % (y > 0), '#f2ead8' if y < 0 else '#16141c', rough=.55), 0, 44)]
    for i in range(10): a = (i + .5) / 10 * math.tau; o += [box('lg', (.02, .09, .022), (math.cos(a) * r * 1.02, 0, math.sin(a) * r * 1.02), (0, -math.degrees(a), 0), chrome, .006), cyl('rd', .004, d, (math.cos(a) * r * 1.05, 0, math.sin(a) * r * 1.05), (90, 0, 0), chrome, 0, 6)]
    o += [tube('sp', [(s * .26, .1, -.18), (s * .4, .2, -.33)], .012, chrome) for s in (-1, 1)] + [cyl('tm', .016, .3, (0, 0, .4), mat=chrome, seg=14)] + [tube('ta', [(0, 0, .5), (s * .16, .0, .56)], .013, chrome) for s in (-1, 1)]
    o += [box('pd', (.09, .26, .02), (0, -.36, -.27), (-14, 0, 0), chrome, .008), tube('pa', [(0, -.25, -.3), (0, -.25, -.05)], .008, chrome), ball('bt', .035, (0, -.225, .02), mat=mat('felt', '#f7f0e0', rough=.9), seg=14)]; return group(o, 'kick')
OUT.append(bass())
# stands: tripods with a boom. name, height of the top, reach
def stand(name, h, boom=0, tri=.24):
    o = [tube('p', [(0, 0, .1), (0, 0, h - .02)], .011, chrome), cyl('c1', .017, .05, (0, 0, h * .55), mat=black, seg=12), cyl('c2', .016, .04, (0, 0, h * .8), mat=black, seg=12), cyl('fl', .013, .03, (0, 0, h + .006), mat=rubber, seg=12)]
    for i in range(3): a = i / 3 * math.tau + .5; o += [tube('l', [(0, 0, .3), (math.cos(a) * tri, math.sin(a) * tri, .012)], .008, chrome), ball('ft', .018, (math.cos(a) * tri, math.sin(a) * tri, .014), mat=rubber, seg=8)]
    return group(o, name)
for n, h in (('st_hihat', .95), ('st_snare', .6), ('st_floor', .3), ('st_crash', 1.42), ('st_ride', 1.3)):
    if n == 'st_floor': o = group([tube('l', [(math.cos(a) * .235, math.sin(a) * .235, .5), (math.cos(a) * .245, math.sin(a) * .245, .02)], .009, chrome) for a in (.6, 2.7, 4.8)], n)
    elif n == 'st_snare': o = group([stand('x', .56), *[tube('b', [(0, 0, .54), (math.cos(a) * .19, math.sin(a) * .19, .6), (math.cos(a) * .2, math.sin(a) * .2, .64)], .008, chrome) for a in (.4, 2.5, 4.6)]], n)
    else: o = stand(n, h)
    OUT.append(o)
st = [lathe('s', [(.0, -.005), (.0068, 0), (.0072, .02), (.0072, .29), (.0046, .385), (.004, .4), (.0062, .408), (.0064, .418), (.0, .428)], (0, 0, 0), (90, 0, 0), wood, 14), torus('b', .0073, .0012, (0, -.1, 0), (90, 0, 0), black, 14, 6)]; o = group(st, 'stick'); o.data.transform(Matrix.Rotation(math.pi, 4, 'Z')); OUT.append(o)
if LOOK:
    for i, o in enumerate(OUT): o.location = ((i % 6) * .75 - 1.9, (i // 6) * 1.1, .4 if 'st_' not in o.name else 0)
    preview('/home/claude/qa/work/stage2/k_kit.png', (0, -4.2, 2.3), (0, .3, .4), (1000, 560), 24)
    for o in OUT: o.location = (0, 0, 0)
ao(OUT, .6, 14, .15); export('drums/kit.glb', OUT)
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
# =================================================== the stage (you look from the drum riser at the band's backs and the crowd)
S = []; deck = mat('deck', '#2a2438', rough=.45, coat=.4); edge = mat('edge', '#3a3450', rough=.5); lit1 = mat('lit1', '#ff4a8a', emit=2.2); lit2 = mat('lit2', '#3ac8ff', emit=2.2); lens = mat('lens', '#fff0d0', emit=3); grille = mat('grille', '#26222e', rough=.95); case_ = mat('case', '#14121a', rough=.55, coat=.2); red = mat('red', '#c8283c', rough=.4, coat=.4)
S += [cyl('riser', 1.75, .3, P(0, -.15, -.35), mat=deck, bevel=.03, seg=64), torus('rl', 1.76, .022, P(0, -.06, -.35), mat=lit1, seg=64, seg2=8), torus('rl2', 1.76, .012, P(0, -.2, -.35), mat=lit2, seg=64, seg2=6)]
S += [box('fl', (1.17, 6.2, .16), (-7.0 + i * 1.2, 2.2, -.38), mat=deck if i % 2 else edge, bevel=.012) for i in range(13)] + [box('fe', (15.6, .1, .14), P(0, -.36, -5.36), mat=lit2, bevel=.02), box('fw', (15.6, .06, .9), P(0, -.85, -5.34), mat=case_)]
def cab(x, z, ry, n=2):
    o = []
    for k in range(n): y = -.3 + .36 + k * .72; o += [box('cb', (.8, .4, .7), (0, 0, y), mat=case_, bevel=.03), box('gr', (.7, .03, .58), (0, -.2, y), mat=grille)] + [cyl('sp', .125, .02, (sx * .175, -.215, y + sz * .14), (90, 0, 0), black, 0, 18) for sx in (-1, 1) for sz in (-1, 1)] + [cyl('sc', .05, .03, (sx * .175, -.222, y + sz * .14), (90, 0, 0), steel, 0, 10) for sx in (-1, 1) for sz in (-1, 1)]
    y = -.3 + n * .72 + .16; o += [box('hd', (.8, .32, .27), (0, 0, y), mat=red, bevel=.03), box('hp', (.7, .02, .1), (0, -.165, y - .03), mat=gold, bevel=.004)] + [cyl('kb', .017, .03, (-.28 + i * .08, -.18, y - .03), (90, 0, 0), black, 0, 8) for i in range(8)] + [ball('pl', .012, (.36, -.18, y - .03), mat=lit1, seg=8)]
    g = join(o, 'cab'); g.location = P(x, 0, z); g.rotation_euler = (0, 0, ry); return g
S += [cab(-2.75, -1.6, .9), cab(2.75, -1.6, -.9), cab(-3.7, -2.6, 1.05), cab(3.7, -2.6, -1.05)]
for x in (-.95, .95, -2.6, 2.6): S += [mesh('wd', [P(x - .3, -.3, -5.0), P(x + .3, -.3, -5.0), P(x + .3, -.3, -4.6), P(x - .3, -.3, -4.6), P(x - .3, .0, -5.0), P(x + .3, .0, -5.0)], [(0, 1, 2, 3), (0, 4, 5, 1), (4, 3, 2, 5), (0, 3, 4), (1, 5, 2)], mat=case_, bevel=.01)]     # floor monitors
def truss(a, b, w=.24):
    a, b = Vector(P(*a)), Vector(P(*b)); d = (b - a).normalized(); u = d.orthogonal().normalized(); v = d.cross(u); L = (b - a).length; n = max(2, int(L / .75)); c = [(u * sx + v * sy) * w / 2 for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; o = [tube('t', [a + q, b + q], .022, steel, 0) for q in c]
    for i in range(n):
        for k in range(4): p = a + d * L * (i / n) + c[k]; q = a + d * L * ((i + 1) / n) + c[(k + 1) % 4]; o.append(tube('t', [p, q], .011, steel, 0))
    return o
S += truss((-5.2, -.3, -5.0), (-5.2, 4.6, -5.0)) + truss((5.2, -.3, -5.0), (5.2, 4.6, -5.0)) + truss((-5.3, 4.6, -5.0), (5.3, 4.6, -5.0)) + truss((-4.6, 4.1, -2.2), (4.6, 4.1, -2.2))
for x in (-4.4, -3.2, -2, -.8, .8, 2, 3.2, 4.4): S += [box('yk', (.2, .2, .12), P(x, 4.35, -5.0), mat=black, bevel=.02), cyl('hd', .13, .3, P(x, 4.12, -4.95), (18, 0, 0), black, .03, 18, .1), cyl('ln', .1, .02, P(x, 3.98, -4.9), (18, 0, 0), lens, .004, 18)]
for s in (-1, 1):       # line arrays beside the stage, seen from behind
    for k in range(6): S.append(box('la', (1.1, .55, .34), P(s * 6.6, 4.3 - k * .37, -5.4 + k * k * .02), (k * 2.5, 0, 0), case_, .03))
stage = group(S, 'stage'); ao([stage], .7, 14, .6); export('drums/stage.glb', [stage]); print(len(stage.data.polygons))
if LOOK: preview('/home/claude/qa/work/stage2/k_stage.png', P(0, 1.5, .75), P(0, .95, -3), (1000, 560), 24)
