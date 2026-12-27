"""Circuit Lab: electronic parts, hand tools, the toys the boards bring to life, and the bench.  python3 tools/models/solder.py [preview]
Game axes through G(x, y up, z towards the viewer). Every model stands on y = 0; tools touch the board with their tip at the origin."""
import sys, random; sys.path.insert(0, 'tools'); from bl import *
PRE = 'preview' in sys.argv; W = '/home/claude/qa/work/solder/'; random.seed(4)
G = lambda x, y, z: (x, -z, y)
def bx(n, s, at, m, b=.03, rot=(0, 0, 0)): return box(n, (s[0], s[2], s[1]), G(*at), rot, m, b)
def cx(n, r, h, at, m, b=0., seg=28, r2=None): return cyl(n, r, h, G(*at), (0, 90, 0), m, b, seg, r2)
def cy(n, r, h, at, m, b=0., seg=28, r2=None, rot=(0, 0, 0)): return cyl(n, r, h, G(*at), rot, m, b, seg, r2)
def cz(n, r, h, at, m, b=0., seg=28, r2=None): return cyl(n, r, h, G(*at), (90, 0, 0), m, b, seg, r2)
def pivot(o, at=(0, 0, 0)): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.context.scene.cursor.location = G(*at); bpy.ops.object.origin_set(type='ORIGIN_CURSOR'); return o
ALL = []; BEV = 2
def make(name, objs, at=(0, 0, 0)):
    for o in objs:
        for m in o.modifiers:
            if m.type == 'BEVEL': m.segments = BEV
        apply(o)
    o = join(objs, name) if len(objs) > 1 else objs[0]; o.name = o.data.name = name; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.transform_apply(location=False, rotation=True, scale=True); pivot(o, at); return o
def finish(group, dist=.6, strength=.75):             # soft contact shadows for one model, without its neighbours
    bpy.context.scene.render.engine = 'CYCLES'; ao(group, strength, 20, dist)
    for o in group:
        o.hide_render = True
        for u in list(o.data.uv_layers): o.data.uv_layers.remove(u)      # nothing here uses pictures
    ALL.append(group)
def look(name, eye, at, spread):
    if not PRE: return
    for i, g in enumerate(ALL):
        for o in g: o.hide_render = False; o['p'] = list(o.location); o.location.x += spread[i][0]; o.location.y -= spread[i][1]
    bpy.context.view_layer.update(); preview(W + name + '.png', eye, at, (1000, 560), 20)
    for g in ALL:
        for o in g: o.location = o['p']; del o['p']

# ---------- parts and tools ----------
reset()
blk = mat('epoxy', '#17191d', rough=.38, coat=.25); cer = mat('ceramic', '#e9e4d8', rough=.45); tin = mat('tin', '#dfe3e8', rough=.2, metal=1); wht = mat('ink', '#f4f4ee', rough=.6); alu = mat('alu', '#c9d0d8', rough=.24, metal=1); gold = mat('gold', '#ffc85a', rough=.22, metal=1)
res = [bx('b', (1.02, .4, .84), (0, .24, 0), blk, .05), bx('c', (1.0, .06, .8), (0, .05, 0), cer, .01)] + [bx('t', (.27, .46, .88), (s * .62, .24, 0), tin, .06) for s in (-1, 1)] + [text('r', '331', .42, .02, G(0, .445, 0), (0, 0, 0), wht, 0)]
finish([make('resistor', res)], .4)
led = [bx('b', (1.44, .3, .9), (0, .17, 0), cer, .05), cy('ring', .4, .16, (0, .36, 0), cer, .03, 32)] + [bx('t', (.24, .34, .92), (s * .66, .17, 0), tin, .04) for s in (-1, 1)] + [bx('mark', (.1, .012, .8), (.44, .325, 0), mat('green', '#19c46a', rough=.5), 0)]
lens = ball('led_lens', .37, G(0, .42, 0), (1, 1, .85), mat=mat('lens', '#ffffff', rough=.08, coat=1), seg=28)
finish([make('led', led), pivot(lens)], .4)
cap = [bx('b', (1.3, .16, 1.3), (0, .1, 0), blk, .04), lathe('can', [(0, .16), (.52, .16), (.56, .22), (.56, .34), (.5, .4), (.5, .44), (.56, .5), (.56, 1.24), (.5, 1.32), (.44, 1.3), (0, 1.29)], mat=alu, seg=40), extrude('stripe', [(math.cos(a) * .5, math.sin(a) * .5) for a in [math.radians(x) for x in range(-32, 33, 8)]] + [(.12, .1), (.12, -.1)], .01, G(0, 1.325, 0), mat=blk)] + [bx('t', (.34, .08, .34), (s * .72, .05, 0), tin, .02) for s in (-1, 1)]
finish([make('capacitor', cap)], .5)
def leg(x, z, s, w=.3): return extrude('leg', [(0, .32), (.26, .32), (.38, .1), (.62, .1), (.62, 0), (.31, 0), (.19, .22), (0, .22)], w, G(x, 0, z), (90, 0, 90 * -s), tin)
sot = [bx('b', (1.3, .46, .74), (0, .32, 0), blk, .07)] + [leg(x, .34, 1) for x in (-.42, .42)] + [leg(0, -.34, -1)]
finish([make('transistor', sot)], .4)
so = [bx('b', (3.7, .5, 1.6), (0, .36, 0), blk, .08), cy('dot', .13, .02, (-1.55, .612, .5), mat('grey', '#565b63', rough=.8), 0, 20)] + [leg(x, .78 * s, s, .36) for x in (-1.35, -.45, .45, 1.35) for s in (1, -1)]
finish([make('chip', so)], .5)
bat = [bx('b', (2.0, 1.9, 3.2), (0, .95, .15), blk, .16), bx('band', (2.03, 1.93, 1.1), (0, .95, 1.1), mat('copper', '#e8813a', rough=.25, metal=1), .16), cz('p', .27, .3, (-.48, .95, -1.55), alu, .04, 24), cz('n', .36, .26, (.48, .95, -1.55), alu, .04, 6), text('v', '9V', .95, .03, G(0, 1.92, .0), (0, 0, 0), gold, .004), bx('lk', (.5, .1, .1), (-.48, .95, -1.7), alu, .02)]
finish([make('battery', bat)], .8)
sw = [bx('b', (1.7, .62, 1.0), (0, .31, 0), alu, .06), bx('slot', (1.0, .02, .42), (0, .625, 0), blk, 0)] + [bx('t', (.2, .14, .3), (s * .9, .07, 0), tin, .02) for s in (-1, 1)]
finish([make('switch', sw), make('switch_knob', [bx('k', (.42, .5, .36), (0, .8, 0), mat('knob', '#ff5a3a', rough=.35, coat=.5), .06), bx('r', (.06, .02, .28), (0, 1.06, 0), wht, 0)])], .5)
fuse = [cx('g', .3, 1.1, (0, .36, 0), mat('glass', '#bfe4ee', rough=.05, coat=1, alpha=.32), .02), cx('w', .028, 1.1, (0, .36, 0), tin, 0, 8)] + [cx('c', .33, .34, (s * .62, .36, 0), tin, .05) for s in (-1, 1)]
finish([make('fuse', fuse)], .4)
btn = [bx('b', (1.1, .4, 1.1), (0, .2, 0), blk, .05), bx('p', (1.0, .05, 1.0), (0, .42, 0), alu, .04)]
finish([make('button', btn), make('button_cap', [cy('c', .36, .34, (0, .55, 0), mat('btn', '#ffffff', rough=.3, coat=.6), .07)])], .4)
# tools: tip at the origin, pointing down
steel = mat('steel', '#cfd5dc', rough=.2, metal=1); hot = mat('tipmetal', '#f0e4d4', rough=.18, metal=1); rub = mat('rubber', '#23272e', rough=.7); blue = mat('handle', '#1f8fe8', rough=.3, coat=.6); org = mat('orange', '#ff8a1a', rough=.35, coat=.5)
tip = lathe('tip', [(0, 0), (.07, .02), (.1, .1), (.2, .75), (.24, .95), (.24, 1.15), (0, 1.15)], mat=hot, seg=28)
iron = [tip, lathe('barrel', [(0, 1.1), (.3, 1.1), (.33, 1.16), (.33, 1.42), (.27, 1.5), (.27, 3.1), (.36, 3.16), (.36, 3.4), (0, 3.4)], mat=steel, seg=32), lathe('grip', [(0, 3.35), (.4, 3.35), (.62, 3.5), (.62, 3.66), (.48, 3.86), (.46, 4.4), (.5, 5.2), (.5, 5.9), (0, 5.9)], mat=rub, seg=36), lathe('body', [(0, 5.85), (.52, 5.85), (.56, 6.0), (.55, 7.4), (.46, 8.6), (.3, 8.9), (.16, 9), (.13, 11), (0, 11)], mat=blue, seg=36), lathe('band', [(0, 5.86), (.575, 5.9), (.575, 6.06), (0, 6.1)], mat=org, seg=36)] + [torus('rib', .485, .035, G(0, 4.1 + i * .22, 0), (0, 0, 0), rub, 32, 8) for i in range(6)]
finish([make('iron', iron)], .7)
def prong(s):
    P = [(s * .05, 0), (s * .16, 0), (s * .5, 1.5), (s * .62, 4.2), (s * .2, 7.6), (s * .06, 7.6), (s * .46, 4.2), (s * .36, 1.6)]
    if s < 0: P = P[::-1]
    return extrude('pr', P, .34, (0, 0, 0), (90, 0, 0), steel, .02)
tw = [prong(1), prong(-1), bx('end', (.36, 1.2, .4), (0, 7.8, 0), steel, .06), bx('gl', (.1, 1.5, .4), (.61, 3.7, 0), org, .03), bx('gr', (.1, 1.5, .4), (-.61, 3.7, 0), org, .03)]
finish([make('tweezers', tw)], .5)
red = mat('red', '#e8262a', rough=.35, coat=.5)
pr = [lathe('needle', [(0, 0), (.03, .05), (.075, .5), (.075, 1.5), (0, 1.5)], mat=gold, seg=20), lathe('ph', [(0, 1.4), (.14, 1.4), (.22, 1.6), (.22, 2.2), (.5, 2.4), (.5, 2.55), (.3, 2.75), (.28, 4), (.34, 6), (.26, 6.8), (.1, 7), (.08, 9), (0, 9)], mat=red, seg=32)]
finish([make('probe', pr)], .5)
export('solder/parts.glb', [o for g in ALL for o in g])
look('parts', (2, -15, 12), (2, -1, 1.2), [(-6, -3), (-4, -3), (-2, -3), (0, -3), (3, -3), (-6, 1.2), (-3.6, 0), (-1.5, 0), (.5, 0), (3, 1), (5.2, 1), (7.4, 1)])

# ---------- the toys ----------
ALL.clear(); reset()
blk = mat('dark', '#1c2028', rough=.4, coat=.4); alu = mat('alu', '#cfd6de', rough=.22, metal=1); wht = mat('white', '#f4f1ea', rough=.32, coat=.5); red = mat('red', '#e83a30', rough=.3, coat=.6); org = mat('orange', '#ff9a2a', rough=.35, coat=.5); teal = mat('teal', '#19a7a0', rough=.32, coat=.6); yel = mat('yellow', '#ffcf3a', rough=.35, coat=.5); brass = mat('brass', '#e0aa50', rough=.22, metal=1); blue = mat('blue', '#2f7fe8', rough=.3, coat=.6); wood = mat('wood', '#8a5228', rough=.45, coat=.35); cream = mat('cream', '#f3e2bd', rough=.38, coat=.45)
finish([make('moon_stand', [lathe('st', [(0, 0), (1.0, 0), (1.05, .06), (1.0, .2), (.5, .3), (.42, .42), (.62, .58), (.56, .62), (.3, .5), (0, .5)], mat=wood, seg=56), torus('r', .98, .035, G(0, .2, 0), mat=brass, seg=56, seg2=10)])], .6)
# robot
body = [bx('b', (1.5, 1.25, 1.05), (0, 1.12, 0), teal, .2), bx('chest', (.9, .6, .06), (0, 1.15, .53), blk, .05), cy('neck', .24, .2, (0, 1.8, 0), alu, .02), bx('belt', (1.54, .12, 1.09), (0, .62, 0), blk, .04)] + [cx('sh', .2, .16, (s * .8, 1.45, 0), alu, .03) for s in (-1, 1)]
for s in (-1, 1): body += [bx('tr', (.42, .56, 1.3), (s * .56, .3, 0), blk, .2)] + [cx('wh', .16, .46, (s * .56, .26, z), alu, .02, 20) for z in (-.38, 0, .38)]
body += [torus('g', .11, .022, G(.24, 1.2, .565), (90, 0, 0), brass, 24, 8), cz('gd', .1, .02, (.24, 1.2, .565), org, 0, 20), bx('v1', (.36, .04, .03), (-.18, 1.3, .565), yel, 0), bx('v2', (.28, .04, .03), (-.22, 1.2, .565), red, 0), bx('v3', (.36, .04, .03), (-.18, 1.1, .565), org, 0)]
head = [bx('h', (1.7, 1.1, 1.15), (0, 2.45, 0), teal, .26), bx('visor', (1.36, .68, .1), (0, 2.47, .55), blk, .1), cy('an', .035, .42, (0, 3.18, 0), alu, 0, 10)] + [cx('ear', .24, .16, (s * .9, 2.45, 0), org, .05) for s in (-1, 1)]
arms = [make('robot_arm' + n, [cx('j', .16, .14, (s * .96, 1.45, 0), org, .03), bx('u', (.2, .62, .24), (s * .98, 1.12, 0), alu, .08), bx('l', (.24, .24, .5), (s * .98, .8, .16), teal, .08), torus('c', .13, .05, G(s * .98, .8, .5), (90, 0, 0), alu, 20, 8)], (s * .9, 1.45, 0)) for s, n in ((-1, 'L'), (1, 'R'))]
finish([make('robot_body', body), make('robot_head', head, (0, 1.88, 0)), ball('robot_bulb', .11, G(0, 3.44, 0), mat=red, seg=18)] + arms, .7)
# radio
rad = [bx('case', (3.1, 1.9, 1.0), (0, 1.05, 0), wood, .24), bx('face', (2.86, 1.66, .08), (0, 1.05, .49), cream, .1), cz('spk', .66, .06, (-.68, 1.05, .53), blk, .02, 48)] + [torus('gr', .14 + i * .125, .022, G(-.68, 1.05, .565), (90, 0, 0), brass, 32, 5) for i in range(5)] + [cx('hs', .06, 2.3, (0, 2.42, 0), brass, 0, 14)] + [cy('hp', .06, .5, (s * 1.12, 2.2, 0), brass, 0, 14) for s in (-1, 1)] + [cy('ft', .13, .12, (s * 1.2, .06, z), blk, .03, 16) for s in (-1, 1) for z in (-.3, .3)]
rad += [bx('win', (1.16, .5, .05), (.72, 1.45, .53), blk, .04), cyl('ant', .028, 2.6, G(1.75, 2.9, -.3), (0, 18, 0), alu, 0, 10), ball('antb', .07, G(2.15, 4.13, -.3), mat=alu, seg=14)]
dial = make('radio_dial', [cz('d', .33, .2, (.72, .74, .6), brass, .04, 40), bx('dm', (.05, .24, .02), (.72, .9, .705), blk, 0)], (.72, .74, .6))
finish([make('radio', rad), dial], .7)
# pocket game: a wide little console on two feet
coral = mat('coral', '#ff6a5a', rough=.33, coat=.55)
hh = [bx('case', (3.8, 2.3, .55), (0, 1.35, 0), coral, .26), bx('bez', (2.2, 1.56, .06), (0, 1.42, .28), blk, .1), cz('st', .3, .1, (-1.48, 1.62, .3), blk, .03, 32), ball('stb', .17, G(-1.48, 1.62, .4), mat=wht, seg=18), cz('ba', .24, .14, (1.48, 1.7, .3), yel, .05, 24), cz('bb', .17, .12, (1.48, 1.05, .3), teal, .04, 24), cx('roll', .12, 1.1, (0, 2.52, -.05), alu, .03, 20)] + [bx('ft', (.5, .3, .9), (s * 1.1, .13, 0), blk, .06) for s in (-1, 1)] + [cz('lp', .07, .04, (-1.48 + i * .22, .85, .285), wht, 0, 14) for i in range(-1, 2)]
finish([make('handheld', hh)], .6)
# aeroplane carousel
base = [lathe('bs', [(0, 0), (1.5, 0), (1.56, .08), (1.5, .3), (1.2, .36), (1.15, .5), (0, .5)], mat=red, seg=64), torus('br', 1.52, .04, G(0, .2, 0), mat=brass, seg=48, seg2=6), lathe('pole', [(0, .45), (.3, .45), (.2, .7), (.16, 2.4), (.24, 2.6), (0, 2.6)], mat=brass, seg=28)]
top = []
for i in range(12):
    a, b = math.radians(i * 30), math.radians(i * 30 + 30); m = red if i % 2 else wht; e = (a + b) / 2
    top.append(mesh('cn', [(0, 0, 3.35)] + [(math.cos(a + (b - a) * k / 4) * 1.75, math.sin(a + (b - a) * k / 4) * 1.75, 2.62) for k in range(5)] + [(math.cos(a + (b - a) * k / 4) * 1.75, math.sin(a + (b - a) * k / 4) * 1.75, 2.42) for k in range(5)] + [(0, 0, 2.62)], [(0, k + 1, k + 2) for k in range(4)] + [(k + 1, k + 6, k + 7, k + 2) for k in range(4)] + [(11, k + 7, k + 6) for k in range(4)], mat=m))
top += [ball('fin', .13, G(0, 3.42, 0), mat=brass, seg=18)]
for i, m in enumerate((blue, yel, teal, org)):
    a = math.radians(i * 90); X = 1.25; pl = [cyl('rod', .02, 1.1, (X, 0, 2.0), (0, 0, 0), brass, 0, 8), ball('fu', .17, (X, 0, 1.32), (1, 2.6, 1), mat=m, seg=18), box('wing', (1.0, .22, .05), (X, .02, 1.34), (0, 0, 0), m, .02), box('tl', (.4, .13, .04), (X, -.38, 1.36), (0, 0, 0), m, .015), box('fn', (.04, .14, .2), (X, -.38, 1.46), (0, 0, 0), wht, .01), cyl('nose', .08, .1, (X, .45, 1.32), (90, 0, 0), wht, .02, 14), box('pp', (.4, .015, .05), (X, .51, 1.32), (0, 25, 0), blk, 0), ball('cn', .1, (X, .06, 1.46), mat=mat('gl', '#a8e4ff', rough=.05, coat=1) if not i else bpy.data.materials['gl'], seg=14)]
    for o in pl: apply(o); o.data.transform(o.matrix_basis); o.matrix_basis = Matrix.Rotation(a, 4, 'Z')
    top += pl
finish([make('caro_base', base), make('caro_top', top)], .7)
# rocket and its tower
rk = [lathe('b', [(0, .55), (.3, .55), (.42, .7), (.5, 1.3), (.5, 2.2), (.42, 2.85)], mat=wht, seg=44), lathe('nose', [(.425, 2.83), (.3, 3.25), (.12, 3.6), (0, 3.72)], mat=red, seg=44), lathe('nz', [(0, .56), (.2, .56), (.3, .32), (.26, .32), (.16, .5), (0, .5)], mat=blk, seg=32), torus('wr', .2, .05, G(0, 2.2, .46), (90, 0, 0), brass, 28, 10), ball('wn', .18, G(0, 2.2, .44), (1, .5, 1), mat=mat('glass', '#7fd8ff', rough=.05, coat=1), seg=20), lathe('st', [(.505, 1.0), (.515, 1.02), (.515, 1.18), (.505, 1.2)], mat=red, seg=44)]
for i in range(3): f = extrude('f', [(.42, 1.35), (.95, .55), (.95, .22), (.38, .62)], .08, (0, 0, 0), (90, 0, i * 120 + 30), red, .02); rk.append(f)
tower = [cy('pad', 1.25, .2, (0, .1, 0), alu, .05, 48), cy('hole', .62, .02, (0, .205, 0), blk, 0, 40), torus('hz', 1.02, .05, G(0, .2, 0), mat=yel, seg=40, seg2=6)] + [bx('l', (.08, 3.5, .08), (-1.0 + x * .4, 1.9, -.5 + z * .4), org, .01) for x in (0, 1) for z in (0, 1)] + [bx('h', (.48, .06, .48), (-.8, .5 + i * .5, -.3), org, .01) for i in range(7)] + [bx('sg', (.55, .05, .05), (-.8, .75 + i * .5, -.1), org, 0, (0, 45 * (-1) ** i, 0)) for i in range(6)]
finish([make('rocket', rk), make('tower', tower), make('tower_arm', [bx('a', (.6, .1, .16), (-.35, 2.6, -.18), alu, .02)], (-.65, 2.6, -.18))], .7)
export('solder/toys.glb', [o for g in ALL for o in g])
look('toys', (0, -14, 7), (0, 0, 1.6), [(-6.4, 0), (-3.8, 0), (-.5, .5), (2.7, 0), (5.2, 1.6), (6.6, -2.6)])

# ---------- bench things around the board ----------
BEV = 1
ALL.clear(); reset()
rub = mat('rubber', '#22262d', rough=.8); alu = mat('alu', '#c4ccd4', rough=.28, metal=1); sol = mat('solder', '#dfe6ec', rough=.22, metal=1); org = mat('orange', '#ff8a1a', rough=.4, coat=.4); blue = mat('blue', '#2f7fe8', rough=.35, coat=.5); brass = mat('brasswool', '#e8b04a', rough=.35, metal=1); red = mat('red', '#d8302a', rough=.35, coat=.5); wht = mat('white', '#eef0ee', rough=.5)
sp = [cy('f1', 1.7, .16, (0, .08, 0), blue, .04, 56), cy('f2', 1.7, .16, (0, 1.6, 0), blue, .04, 56), cy('core', .7, 1.5, (0, .8, 0), blue, 0, 40), cy('hub', .45, .02, (0, 1.69, 0), rub, 0, 32), cy('lab', 1.3, .012, (0, 1.685, 0), wht, 0, 48)] + [torus('w', 1.32 - .02 * (i % 2), .075, G(0, .25 + i * .118, 0), mat=sol, seg=40, seg2=6) for i in range(12)]
finish([make('spool', sp)], .8)
rng = random.Random(3); st = [lathe('cup', [(0, 0), (1.5, 0), (1.6, .1), (1.5, 1.1), (1.38, 1.15), (1.3, 1.0), (1.25, .3), (0, .3)], mat=rub, seg=48)]
for i in range(30): st.append(torus('c', rng.uniform(.18, .42), .022, G(rng.uniform(-.8, .8), rng.uniform(.75, 1.15), rng.uniform(-.8, .8)), [rng.uniform(0, 180) for _ in range(3)], brass, 13, 4))
finish([make('wool', st)], .8)
dr = [cx('sh', .12, 4.2, (2.1, .5, 0), alu, .01, 18), bx('bl', (.5, .06, .26), (4.35, .5, 0), alu, .01), cyl('hd', .5, 3.4, G(-1.7, .5, 0), (0, 90, 0), org, .16, 8), cx('hb', .4, .4, (.05, .5, 0), rub, .08, 24), cx('hc', .52, .3, (-3.2, .5, 0), rub, .1, 24)]
finish([make('driver', dr)], .8)
tr = [bx('t', (4.6, .12, 3.0), (0, .06, 0), wht, .04)] + [bx('w', (.12, .7, 3.0), (x, .35, 0), wht, .04) for x in (-2.3, -.77, .77, 2.3)] + [bx('v', (4.6, .7, .12), (0, .35, z), wht, .04) for z in (-1.5, 0, 1.5)]
col = ['#e8b98a', '#7fc3e8', '#6aa84f', '#e8c84a']; ms = [mat('c%d' % i, c, rough=.35, coat=.5) for i, c in enumerate(col)]
for i in range(36): x, z = rng.uniform(-2.0, 2.0), rng.choice((-1, 1)) * rng.uniform(.3, 1.2); k = int((x + 2.3) / 1.54); tr.append(cyl('p', .11, .34, G(x, .22 + rng.uniform(0, .2), z), (rng.uniform(60, 120), 0, rng.uniform(0, 180)), ms[(k + (z > 0) * 2) % 4], 0, 9))
finish([make('tray', tr)], .8)
hands = [cy('b', 1.1, .5, (0, .25, 0), rub, .1, 40), cy('p', .13, 1.9, (0, 1.2, 0), alu, 0, 18), ball('j', .3, G(0, 2.2, 0), mat=red, seg=22), cyl('ar', .1, 2.6, G(1.0, 2.75, 0), (0, 62, 0), alu, 0, 16), ball('j2', .24, G(2.1, 3.3, 0), mat=red, seg=20)]
finish([make('stand', hands)], .8)
export('solder/bench.glb', [o for g in ALL for o in g])
look('bench', (0, -13, 9), (0, 0, .6), [(-6, 0), (-2, 1), (1, -2), (3, 2), (6, 0)])
