"""Boxing hall: ring, corner posts, ropes, light rig, entrance, plus your own glove and one crowd person."""
from blades_lib import *
def _thin(o):
    for m in o.modifiers: m.segments = 1
    return o
PREV = '--prev' in sys.argv; W = '/home/claude/qa/work/blades/'
def hall():
    B0 = globals()["box"]; box = lambda *a, bevel=0., **k: _thin(B0(*a, bevel=bevel, **k))
    reset(); steel = mat('steel', '#aab2c4', rough=.28, metal=1); dark = mat('dark', '#14161f', rough=.55, metal=.3); red = mat('red', '#d8262e', rough=.35, coat=.5); blue = mat('blue', '#1f5ad8', rough=.35, coat=.5); white = mat('white', '#f2efe8', rough=.45, coat=.3); gold = mat('gold', '#e8b040', rough=.3, metal=1); navy = mat('navy', '#141a3c', rough=.8); lamp = mat('lamp', '#fff2d8', emit=9); seat = mat('seat', '#1a1d2c', rough=.8)
    O = []; Y = 1.2                       # ring centre in Blender y (game z = -1.2)
    O.append(box('apron', (6.5, 6.5, .9), at=(0, Y, -.76), mat=navy, bevel=.04)); O.append(box('lip', (6.7, 6.7, .1), at=(0, Y, -.33), mat=gold, bevel=.03))
    for i in range(12): O.append(box('ap', (.05, 6.56, .8), at=(-3 + i * .545, Y, -.78), mat=dark, bevel=.01))
    P = [(-2.95, Y - 2.95), (2.95, Y - 2.95), (2.95, Y + 2.95), (-2.95, Y + 2.95)]
    for i, (x, y) in enumerate(P):
        O.append(cyl('post', .075, 1.95, at=(x * 1.045, Y + (y - Y) * 1.045, .55), mat=steel, bevel=.02, seg=20)); O.append(ball('cap', .1, at=(x * 1.045, Y + (y - Y) * 1.045, 1.56), mat=gold, seg=16))
        for z, m in ((.42, white), (.82, red if i in (0, 2) else blue), (1.22, red if i in (0, 2) else blue)): O.append(box('pad', (.3, .15, .3), at=(x * .975, Y + (y - Y) * .975, z), rot=(0, 0, 45 if (x * (y - Y)) < 0 else -45), mat=m, bevel=.06))
    for z, m in ((.42, white), (.82, red), (1.22, blue)):
        for a in range(4):
            if a == 0: continue        # no ropes between you and the opponent
            (x0, y0), (x1, y1) = P[a], P[(a + 1) % 4]; o = cap_obj([(x0, y0, z), ((x0 + x1) / 2 * 1.0, (y0 + y1) / 2, z - .035), (x1, y1, z)], [.026] * 3, seg=10); o.data.materials.clear(); o.data.materials.append(m); O.append(o)
            for t in (.33, .67): O.append(box('strap', (.03, .03, .1), at=(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z - .03), mat=dark, bevel=.005))
    for x, y, r in ((0, Y + 2.95, 0), (-2.95, Y, 90), (2.95, Y, 90)):
        for t in (-1, 1): O.append(box('tie', (.028, .02, .86), at=(x + (t if r == 0 else 0), y + (t if r else 0), .8), mat=white, bevel=.006))
    # light rig
    for s in (-1, 1):
        for a, b in (((s * 2.4, Y - 2.4), (s * 2.4, Y + 2.4)), ((-2.4, Y + s * 2.4), (2.4, Y + s * 2.4))):
            for dz in (0, .3):
                for o in (-.13, .13): dx = o if a[0] == b[0] else 0; dy = 0 if a[0] == b[0] else o; O.append(cyl('tr', .025, 5.0, at=((a[0] + b[0]) / 2 + dx, (a[1] + b[1]) / 2 + dy, 4.5 + dz), rot=(90, 0, 0) if a[0] == b[0] else (0, 90, 0), mat=steel, seg=8))
            for i in range(10): t = (i + .5) / 10; x, y = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t; O.append(box('trx', (.02, .02, .42), at=(x, y, 4.65), rot=((45 if i % 2 else -45), 0, 0) if a[0] == b[0] else (0, 45 if i % 2 else -45, 0), mat=steel))
            for i in range(3):
                t = (i + .5) / 3; x, y = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t; O.append(cyl('can', .15, .3, at=(x, y, 4.28), rot=((-22 if y > Y else 22) if a[0] != b[0] else 0, (22 if x > 0 else -22) if a[0] == b[0] else 0, 0), mat=dark, bevel=.02, seg=18, r2=.11)); O.append(cyl('lamp', .125, .012, at=(x - (.055 * (1 if x > 0 else -1) if a[0] == b[0] else 0), y - (.055 * (1 if y > Y else -1) if a[0] != b[0] else 0), 4.135), rot=((-22 if y > Y else 22) if a[0] != b[0] else 0, (22 if x > 0 else -22) if a[0] == b[0] else 0, 0), mat=lamp, seg=18))
    # stands
    for r in range(7): 
        for s in (-1, 1): O.append(box('step', (9, .8, .34), at=(s * 5.75, 6.0 + r * .78, -.75 + r * .36), mat=seat, bevel=.02))
    for s in (-1, 1):
        for r in range(6): O.append(box('sstep', (.8, 10, .34), at=(s * (5.2 + r * .78), 1.2, -.75 + r * .36), mat=seat, bevel=.02))
    # entrance: a glowing arch at the back
    O.append(box('aisle', (1.9, 7, .06), at=(0, 7.6, .02), mat=navy, bevel=.02)); O.append(box('aisle2', (1.7, 7, .02), at=(0, 7.6, .06), mat=red, bevel=.005))
    for s in (-1, 1):
        O.append(box('rail', (.07, 7, .05), at=(s * 1.0, 7.6, .82), mat=gold, bevel=.02)); [O.append(cyl('rp', .025, .8, at=(s * 1.0, 4.4 + i * 1.3, .42), mat=gold, seg=10)) for i in range(6)]
        O.append(box('pyl', (.5, .5, 3.3), at=(s * 1.55, 11.1, 1.6), mat=dark, bevel=.05)); O.append(box('pyll', (.08, .04, 3.1), at=(s * 1.38, 10.83, 1.6), mat=lamp, bevel=.01))
    O.append(box('arch', (3.8, .5, .8), at=(0, 11.1, 3.55), mat=dark, bevel=.06)); O.append(text('sw', 'SWING!', .62, .08, at=(0, 10.82, 3.55), rot=(90, 0, 0), mat=mat('sign', '#ffc23a', emit=5), bevel=.008)); O.append(box('hole', (2.8, .1, 3.2), at=(0, 11.4, 1.6), mat=mat('hole', '#2a3a8a', emit=.8)))
    O.append(box('back', (26, .3, 7), at=(0, 12.6, 2), mat=mat('wall', '#0c0e1a', rough=.9)))
    # corner stool, bucket, bell
    O.append(cyl('stool', .2, .06, at=(2.35, Y + 2.35, .45), mat=red, bevel=.02)); [O.append(cyl('sl', .016, .46, at=(2.35 + .14 * math.cos(a), Y + 2.35 + .14 * math.sin(a), .22), mat=steel, seg=8)) for a in (0, 2.1, 4.2)]
    O.append(cyl('bucket', .12, .22, at=(1.95, Y + 2.55, .11), mat=blue, seg=20, r2=.15, bevel=.01))
    by = {}; [by.setdefault(o.data.materials[0].name, []).append(o) for o in O]; J = [join(v, 'h_' + k) for k, v in by.items()]
    ao([j for j in J if not any(e in j.name for e in ('lamp', 'sign', 'hole'))], samples=10, dist=.8)
    if PREV and 0: preview(W + "hall.png", eye=(0, -1.2, 1.7), look=(0, 4, 1.3), size=(800, 450), samples=16)
    else: export('boxing/hall.glb')
def glove():
    """Your glove and forearm. The wrist is at the origin, knuckles along +y in Blender (= -z in the game)"""
    c = Char(); c.o = []; R, H = rgb('#e8303a'), rgb('#f6f2ea')
    S = [ell((0, .105, .006), (.092, .118, .084), bone='hips', k=.03), ell((0, .175, .012), (.094, .066, .078), bone='hips', k=.03), cap((-.082, .03, -.01), (-.076, .13, -.012), .034, .034, bone='hips', k=.014), cap((0, -.09, 0), (0, .03, 0), .062, .058, bone='hips', k=.014)]
    c.blob('g', S, lambda P: np.where(((P[:, 1] < -.012) & (P[:, 1] > -.072))[:, None], H, R), 'gloss', h=.0085, tris=4200)
    for y in (-.012, -.072): c.rigid(torus('w', .0625, .0045, at=(0, y, 0), rot=(90, 0, 0), seg=30, seg2=8), 'hips', '#f4c23a', 'metal')
    for i in range(4): c.rigid(cap_obj([(-.02, -.02 - i * .013, .061), (.02, -.026 - i * .013, .061)], [.0035, .0035], seg=6), 'hips', '#d8262e', 'matte')
    c.rigid(cap_obj([(-.05, .15, .078), (0, .162, .09), (.05, .15, .078)], [.0025] * 3, seg=6), 'hips', '#8a1420', 'matte')
    c.blob('arm', [cap((0, -.07, 0), (0, -.42, -.02), .043, .056, bone='hips'), ell((.0, -.24, -.01), (.058, .13, .054), bone='hips', k=.04)], '#e8b088', 'skin', h=.012, tris=700)
    objs = [o for o, _ in c.o]; cols = {o.name: k for o, k in c.o}; ao(objs, samples=12, dist=.15, strength=.6)
    for o in objs:
        o.vertex_groups.clear(); k = cols[o.name]
        for l, d in zip(o.data.loops, o.data.color_attributes[0].data): v = d.color[0]; x = k[l.vertex_index]; d.color = (x[0] * v, x[1] * v, x[2] * v, 1)
    j = join(objs, 'glove')
    if PREV: preview(W + 'glove.png', eye=(.25, -.55, .35), look=(0, .05, 0), size=(420, 420), samples=16)
    else: export('boxing/glove.glb')
def fan():
    reset(); m = mat('fan', '#ffffff', rough=.8); A_ = [ball('b', .2, at=(0, 0, .12), scale=(1, .8, 1.35), mat=m, seg=10), ball('h', .135, at=(0, 0, .56), scale=(.92, 1, 1.1), mat=m, seg=12)]
    for s in (-1, 1): A_.append(cap_obj([(s * .19, 0, .28), (s * .3, -.04, .42), (s * .24, -.09, .66)], [.055, .05, .045], seg=6)); A_.append(ball('hd', .055, at=(s * .235, -.1, .7), mat=m, seg=6))
    for o in A_: o.data.materials.clear(); o.data.materials.append(m)
    for o in A_:
        apply(o); 
    # colour channel r: 0 clothes, 1 skin; g: arm (sways)
    for i, o in enumerate(A_):
        a = o.data.color_attributes.new('Color', 'BYTE_COLOR', 'POINT'); o.data.color_attributes.active_color_index = 0
        for d in a.data: d.color = (1. if i in (1, 3, 5) else 0., 1. if i >= 2 else 0., 0, 1)
    join(A_, 'fan'); export('boxing/fan.glb')
if __name__ == '__main__': hall(); glove(); fan() if not PREV else None
