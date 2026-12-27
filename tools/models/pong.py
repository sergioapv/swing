"""Ping Pong: paddle + hand, table, and four opponents (vinyl-toy animals and a robot). python3 tools/models/pong.py [part…]"""
import sys; sys.path.insert(0, 'tools'); from bl import *
WHAT = sys.argv[1:] or ['paddle', 'table', 'bear', 'fox', 'owl', 'robot']; OUT = '/home/claude/qa/work/sports/'
_ex = export
def export(p):                                       # no textures here, so no UVs either: a quarter smaller
    for o in bpy.data.objects:
        while o.type == 'MESH' and o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    return _ex(p)
def tube(name, pts, r, m, taper=None, res=6):
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 3; c.resolution_u = res; c.use_fill_caps = True
    s = c.splines.new('BEZIER'); s.bezier_points.add(len(pts) - 1)
    for i, (b, p) in enumerate(zip(s.bezier_points, pts)): b.co = p; b.handle_left_type = b.handle_right_type = 'AUTO'; b.radius = taper[i] if taper else 1
    o = bpy.data.objects.new(name, c); bpy.context.collection.objects.link(o); o.data.materials.append(m); bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.convert(target='MESH')
    for p in o.data.polygons: p.use_smooth = True
    return o
def blob(name, r, at, scale=(1, 1, 1), rot=(0, 0, 0), mat=None, seg=20): return ball(name, r, at, scale, rot, mat, seg)
def pivot(o, at):                                    # move an object's origin (its joint) without moving it
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); o.data.transform(Matrix.Translation(-Vector(at))); o.location = at; return o

def blade_outline(k=1., n=44):
    P = []
    for i in range(n):
        a = -math.pi / 2 + (i + .5) / n * math.tau; x, y = .0755 * math.cos(a), .079 * math.sin(a)
        s = max(0, (-y / .079) - .72) / .28; y -= s * .007                       # shoulders running into the handle
        P.append((x * k, y * k))
    return P
def paddle(red='#c8202c', with_hand=True):
    wood = mat('wood', '#d9a866', rough=.45, coat=.3); edge = mat('edge', '#1b2540', rough=.4); rr = mat('red', red, rough=.55); bk = mat('black', '#15161a', rough=.5); grip = mat('grip', '#a8632c', rough=.5, coat=.3); line = mat('line', '#f2e4c8', rough=.5)
    O = [extrude('core', blade_outline(1), .0066, at=(0, .0033, 0), rot=(90, 0, 0), mat=wood, bevel=.0008), extrude('tape', blade_outline(1.012), .0036, at=(0, .0018, 0), rot=(90, 0, 0), mat=edge, bevel=.0006),
         extrude('front', [(x, y) for x, y in blade_outline(.975)], .0042, at=(0, .0075, 0), rot=(90, 0, 0), mat=bk, bevel=.0008), extrude('back', blade_outline(.975), .0042, at=(0, -.0033, 0), rot=(90, 0, 0), mat=rr, bevel=.0008)]
    prof = [(0, -.186), (.0168, -.185), (.0178, -.178), (.0145, -.15), (.0132, -.12), (.0138, -.09), (.0135, -.072), (0, -.071)]
    h = lathe('handle', prof, mat=grip, seg=28); h.data.transform(Matrix.Diagonal((1, .78, 1, 1))); O.append(h)
    for s in (-1, 1): O.append(box('stripe', (.0035, .0012, .1), at=(s * .004, -.0106, -.128), mat=line, bevel=.0004))
    O.append(cyl('collar', .0145, .006, at=(0, 0, -.073), mat=edge, bevel=.001))
    return O
if 'paddle' in WHAT:
    reset(); P = join(paddle(), 'paddle')
    skin = mat('skin', '#e8a878', rough=.55); band = mat('band', '#ffd23a', rough=.8); band2 = mat('band2', '#ffffff', rough=.8); sl = mat('sleeve', '#e0263a', rough=.7)
    F = []
    # palm wraps the handle from the right; the fingers curl round the front, the thumb lies along the back of the blade
    F.append(blob('palm', 1, (.021, .001, -.132), (.017, .027, .042), (0, -6, 0), skin)); F.append(blob('heel', 1, (.016, -.004, -.165), (.023, .025, .024), (0, 0, 0), skin))
    for i in range(4):
        z = -.1 - i * .0195; r = .0094 - .0007 * abs(i - 1); F.append(tube(f'f{i}', [(.03, .016, z - .002), (.014, .027, z), (-.012, .024, z - .001), (-.0235, .006, z - .002), (-.016, -.0115, z - .003)], r, skin, [1.05, 1.08, 1.04, .98, .86]))
        F.append(blob(f'k{i}', r * 1.12, (.03, .014, z - .002), mat=skin, seg=12)); F.append(blob(f't{i}', r * .84, (-.016, -.0115, z - .003), mat=skin, seg=12))
    F.append(tube('thumb', [(.03, -.012, -.135), (.021, -.021, -.112), (.006, -.0195, -.092), (-.004, -.0165, -.08)], .0108, skin, [1.2, 1.12, 1, .85])); F.append(blob('tt', .0093, (-.005, -.0163, -.079), mat=skin, seg=12))
    H = join(F, 'hand'); m = H.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = .0022; m.use_smooth_shade = True; s = H.modifiers.new('s', 'SMOOTH'); s.iterations = 6; s.factor = .5; d = H.modifiers.new('d', 'DECIMATE'); d.ratio = .3; apply(H)
    W = join([lathe('wrist', [(0, -.0), (.0225, 0), (.0215, -.03), (.0245, -.09), (.0315, -.17), (.0345, -.24), (.031, -.3), (0, -.3)], mat=skin, seg=24), lathe('wb', [(.0225, -.022), (.0285, -.026), (.0295, -.045), (.029, -.064), (.0245, -.068)], mat=band, seg=24), lathe('wb2', [(.0288, -.041), (.0304, -.043), (.0304, -.049), (.0288, -.051)], mat=band2, seg=24), lathe('sl', [(.03, -.2), (.046, -.205), (.048, -.215), (.053, -.33), (.05, -.42), (0, -.42)], mat=sl, seg=24)], 'forearm')
    W.data.transform(Matrix.Diagonal((1, 1.12, 1, 1)))
    ao([P, H, W], .75, 24, .05); export('pong/paddle.glb'); W.location = (.03, -.0, -.175); W.rotation_euler = (math.radians(-28), math.radians(-14), 0); preview(OUT + 'pad.png', (.12, -.42, .05), (0, 0, -.07), (700, 620)); preview(OUT + 'pad2.png', (-.2, .4, .05), (0, 0, -.07), (700, 620))

if 'table' in WHAT:
    reset(); top = mat('top', '#0f7f86', rough=.32, coat=.25); wh = mat('white', '#f4f4ee', rough=.5); steel = mat('steel', '#2b3140', rough=.35, metal=.7); br = mat('brass', '#e8b04a', rough=.3, metal=.9); dark = mat('dark', '#171b26', rough=.6); net = mat('tape', '#f6f6f2', rough=.7)
    O = []; hw, hl, t = .7625, 1.37, .76
    for s in (-1, 1): O.append(box('top', (hw * 2, hl - .004, .026), at=(0, s * (hl / 2 + .002), t - .013), mat=top, bevel=.004))
    for x in (-hw + .01, hw - .01): O.append(box('l', (.02, hl * 2 - .002, .0016), at=(x, 0, t + .0004), mat=wh))
    for y in (-hl + .01, hl - .01): O.append(box('l', (hw * 2 - .002, .02, .0016), at=(0, y, t + .0004), mat=wh))
    O.append(box('c', (.005, hl * 2, .0014), at=(0, 0, t + .0004), mat=wh))
    for s in (-1, 1):
        O.append(box('apron', (hw * 2 - .1, .03, .06), at=(0, s * (hl - .09), t - .055), mat=steel, bevel=.006)); O.append(box('apron2', (hw * 2 - .1, .03, .06), at=(0, s * .1, t - .055), mat=steel, bevel=.006))
        for x in (-hw + .09, hw - .09):
            O.append(box('rail', (.03, hl - .2, .05), at=(x, s * hl / 2, t - .055), mat=steel, bevel=.006))
            O.append(tube('leg', [(x, s * (hl - .2), t - .06), (x, s * (hl - .22), .4), (x, s * (hl - .33), .06)], .026, steel)); O.append(cyl('foot', .036, .05, at=(x, s * (hl - .335), .03), mat=br, bevel=.006)); O.append(tube('brace', [(x, s * (hl - .26), .28), (x, s * .7, .5), (x, s * .16, t - .08)], .015, br))
        O.append(tube('cross', [(-hw + .09, s * (hl - .28), .22), (hw - .09, s * (hl - .28), .22)], .015, br))
    for x in (-1, 1):
        O.append(box('post', (.02, .03, .19), at=(x * .905, 0, t + .068), mat=dark, bevel=.004)); O.append(box('clamp', (.16, .05, .018), at=(x * .83, 0, t + .012), mat=dark, bevel=.004)); O.append(ball('knob', .018, (x * .905, 0, t + .172), mat=br, seg=14)); O.append(cyl('screw', .014, .05, at=(x * .8, 0, t - .05), mat=br, bevel=.003))
    O.append(box('band', (1.8, .008, .014), at=(0, 0, t + .1475), mat=net, bevel=.002))
    T = join(O, 'table'); ao([T], .55, 24, .5, 0); export('pong/table.glb'); preview(OUT + 'table.png', (2.6, -3, 1.9), (0, 0, .5), (800, 560))

# ---------- opponents: 1.45 m tall, origin on the floor, facing −y ----------
def eyes(C, y, z, x, r, look='#1a1420', white=False, tilt=0):
    for s in (-1, 1):
        if white: C.append(blob('w', r * 1.5, (s * x, y + r * .4, z), (1, .55, 1.12), mat=mat('white', '#ffffff', rough=.15, coat=1)))
        C.append(blob('e', r, (s * x, y - (r * .28 if white else 0), z), (1, .6, 1.15), mat=mat('eye', look, rough=.08, coat=1))); C.append(blob('h', r * .3, (s * x + r * .32, y - r * (.92 if white else .56), z + r * .42), (1, .5, 1), mat=mat('glint', '#ffffff', rough=.3)))
def arm(name, col, hand, side, r=.062, L=.36):       # pivots at the shoulder, hangs down
    x = side * .235; o = join([tube('u', [(x, 0, .92), (x + side * .045, -.02, .92 - L * .5), (x + side * .03, -.06, .92 - L)], r, col, [1.15, 1, .86]), blob('s', r * 1.16, (x, 0, .92), mat=col), blob('h', r * 1.12, (x + side * .03, -.066, .92 - L - .015), (1, 1.05, 1.05), mat=hand)], name); return pivot(o, (x, 0, .92))
def finish(nm, body, head, extra, eye):
    B = join(body, 'body'); Hd = pivot(join(head, 'head'), (0, 0, 1.0)); parts = [B, Hd] + extra; ao(parts, .8, 24, .35)
    for o in extra: parent(o, B)
    parent(Hd, B); export(f'pong/{nm}.glb'); preview(OUT + nm + '.png', eye, (0, 0, .82), (520, 640))
def legs(col, foot, w=.12, r=.075):
    L = []
    for s in (-1, 1): L += [tube('leg', [(s * w, 0, .45), (s * (w + .01), -.01, .2), (s * (w + .015), 0, .07)], r, col, [1.25, 1, .95]), blob('foot', .1, (s * (w + .02), -.05, .055), (.95, 1.45, .6), mat=foot)]
    return L
if 'bear' in WHAT:                                    # Bramble: sleepy, cuddly, headband
    reset(); fur = mat('fur', '#9a5f38', rough=.6, coat=.15); lt = mat('light', '#f0cf9e', rough=.6); red = mat('red', '#f0503a', rough=.6); wh = mat('w', '#fff6e8', rough=.6); nose = mat('nose', '#2a1712', rough=.15, coat=1); sh = mat('shorts', '#2f64c8', rough=.6)
    b = legs(fur, lt) + [lathe('torso', [(0, .36), (.2, .37), (.29, .47), (.315, .6), (.3, .74), (.24, .9), (.16, 1.0), (0, 1.04)], mat=fur, seg=32), blob('belly', .235, (0, -.115, .68), (.95, .93, 1.12), mat=lt, seg=44), lathe('shorts', [(.235, .345), (.302, .42), (.327, .52), (.332, .565), (.318, .575)], mat=sh, seg=32), blob('tail', .07, (0, .3, .52), mat=fur)]
    h = [blob('skull', .285, (0, 0, 1.2), (1.05, .95, .93), mat=fur, seg=28), blob('muzzle', .135, (0, -.215, 1.13), (1.12, .85, .8), mat=lt), blob('nose', .045, (0, -.325, 1.175), (1.25, .8, .85), mat=nose), tube('smile', [(-.055, -.31, 1.09), (0, -.332, 1.074), (.055, -.31, 1.09)], .007, nose)]
    for s in (-1, 1): h += [blob('ear', .1, (s * .215, .01, 1.415), (1, .6, 1), mat=fur), blob('inner', .066, (s * .215, -.036, 1.412), (1, .5, 1), mat=lt), tube('brow', [(s * .07, -.262, 1.315), (s * .12, -.258, 1.33), (s * .165, -.235, 1.318)], .012, nose)]
    eyes(h, -.252, 1.235, .112, .033); h += [lathe('band', [(.272, 1.305), (.288, 1.31), (.281, 1.345), (.258, 1.362), (.248, 1.36)], mat=red, seg=32), lathe('band2', [(.2872, 1.322), (.2905, 1.324), (.2865, 1.336), (.2825, 1.336)], mat=wh, seg=32)]
    for o in h[-2:]: o.data.transform(Matrix.Diagonal((1.05, .95, 1, 1)))
    finish('bear', b, h, [arm('armR', fur, lt, -1), arm('armL', fur, lt, 1)], (1.0, -2.5, 1.35))
if 'fox' in WHAT:                                     # Zip: quick, cheeky, scarf
    reset(); fur = mat('fur', '#f0742a', rough=.55, coat=.15); wh = mat('white', '#fff4e6', rough=.6); dk = mat('dark', '#3a2030', rough=.5); nose = mat('nose', '#1c1018', rough=.15, coat=1); sc = mat('scarf', '#1fb8a8', rough=.7); sc2 = mat('scarf2', '#f6e8b0', rough=.7)
    b = legs(dk, dk, .1, .06) + [lathe('torso', [(0, .36), (.15, .37), (.215, .46), (.228, .58), (.205, .74), (.165, .9), (.12, 1.0), (0, 1.03)], mat=fur, seg=32), blob('belly', .17, (0, -.085, .7), (.9, .9, 1.45), mat=wh, seg=44), tube('tail', [(0, .16, .48), (.1, .36, .5), (.22, .47, .72), (.24, .43, .98)], .1, fur, [.5, 1.1, 1.35, .75]), blob('tip', .095, (.242, .425, 1.02), (.95, .95, 1.5), (0, 0, 0), wh), torus('scarf', .148, .05, (0, -.005, .965), (6, 0, 0), sc, 32, 12), tube('end', [(.09, -.17, .94), (.115, -.215, .84), (.1, -.215, .72)], .042, sc, [.8, 1, 1.05]), tube('end2', [(.102, -.219, .75), (.1, -.219, .735)], .046, sc2)]
    h = [blob('skull', .25, (0, 0, 1.2), (1.12, .95, .9), mat=fur, seg=28), blob('cheekL', .13, (-.15, -.115, 1.12), (1.05, .95, .8), mat=wh, seg=30), blob('cheekR', .13, (.15, -.115, 1.12), (1.05, .95, .8), mat=wh, seg=30), tube('snout', [(0, -.14, 1.145), (0, -.26, 1.135), (0, -.35, 1.14)], .085, wh, [1.25, .85, .45]), tube('top', [(0, -.13, 1.19), (0, -.25, 1.17), (0, -.335, 1.158)], .066, fur, [1.4, .85, .45]), blob('nose', .034, (0, -.375, 1.158), (1.15, .9, .9), mat=nose), tube('smile', [(-.1, -.225, 1.092), (-.05, -.262, 1.07), (0, -.282, 1.084)], .006, nose)]
    for s in (-1, 1):
        h += [cyl('ear', .11, .25, at=(s * .165, .015, 1.45), rot=(0, s * 14, 0), mat=fur, seg=20, r2=.012), cyl('inn', .07, .175, at=(s * .162, -.052, 1.425), rot=(-6, s * 14, 0), mat=dk, seg=20, r2=.008), tube('brow', [(s * .065, -.215, 1.31), (s * .115, -.21, 1.333), (s * .165, -.18, 1.335)], .011, dk)]
    for o in h: 
        if o.name.startswith(('ear', 'inn')): o.data.transform(Matrix.Diagonal((1, .55, 1, 1)))
    eyes(h, -.212, 1.228, .108, .031); finish('fox', b, h, [arm('armR', fur, dk, -1, .05), arm('armL', fur, dk, 1, .05)], (1.0, -2.5, 1.35))
if 'owl' in WHAT:                                     # Professor Hoot: spin, bow tie, glasses
    reset(); fe = mat('feather', '#5b4a9a', rough=.55, coat=.15); lt = mat('light', '#e8dcf6', rough=.6); lt2 = mat('light2', '#b8a4e0', rough=.6); gold = mat('gold', '#f6b93a', rough=.3, metal=.5); bk = mat('beak', '#ff9a2a', rough=.35, coat=.5); bow = mat('bow', '#e8385a', rough=.5)
    b = [lathe('torso', [(0, .12), (.16, .13), (.27, .24), (.325, .42), (.325, .62), (.28, .82), (.2, .97), (0, 1.04)], mat=fe, seg=36), blob('belly', .27, (0, -.115, .52), (.95, .93, 1.3), mat=lt, seg=44), tube('tail', [(0, .24, .24), (0, .42, .12)], .09, fe, [1, .8])]
    for r in range(4):
        for i in range(-2 + r % 2, 3 - r % 2 + (r % 2)):
            x = (i - (.5 if r % 2 else 0)) * .085; y = -.115 - .251 * math.sqrt(max(0, 1 - (x / .251) ** 2 - ((.34 + r * .1 - .52) / .351) ** 2)); b.append(blob('chev', .032, (x, y - .002, .34 + r * .1), (1, .35, .8), mat=lt2, seg=10))
    for s in (-1, 1):
        for k in (-1, 0, 1): b.append(blob('toe', .042, (s * .115 + k * .045, -.2, .06), (.85, 1.7, .9), (0, 0, k * -16), bk, 12))
        b.append(cyl('leg', .035, .14, at=(s * .115, -.1, .1), mat=bk)); b.append(cyl('bow', .068, .085, at=(s * .058, -.23, .935), rot=(0, s * -90, 0), mat=bow, seg=16, r2=.022, bevel=.01))
    b.append(blob('knot', .032, (0, -.24, .935), mat=bow))
    h = [blob('skull', .3, (0, 0, 1.2), (1.08, .92, .86), mat=fe, seg=28), tube('beak', [(0, -.265, 1.17), (0, -.33, 1.14), (0, -.32, 1.085)], .05, bk, [1, .75, .12])]
    for s in (-1, 1):
        h += [blob('disc', .145, (s * .125, -.2, 1.215), (1, .5, 1), mat=lt), torus('rim', .118, .012, (s * .125, -.285, 1.215), (90, 0, 0), gold, 32, 8), tube('tuft', [(s * .16, -.04, 1.4), (s * .24, -.03, 1.49), (s * .33, 0, 1.55)], .062, fe, [1.2, .8, .12]), tube('brow', [(s * .03, -.262, 1.335), (s * .12, -.25, 1.375), (s * .22, -.2, 1.405)], .02, lt2, [.7, 1, .4])]
    h.append(tube('bridge', [(-.012, -.29, 1.225), (0, -.3, 1.232), (.012, -.29, 1.225)], .01, gold)); eyes(h, -.262, 1.215, .118, .056)
    def wing(n, s): o = join([blob('w', .19, (s * .32, .01, .7), (.42, .85, 1.55), (0, s * -8, 0), fe), blob('w2', .1, (s * .335, -.03, .5), (.5, 1, 1.4), (0, s * -8, 0), lt2)], n); return pivot(o, (s * .27, 0, .93))
    finish('owl', b, h, [wing('armR', -1), wing('armL', 1)], (1.0, -2.5, 1.35))
if 'robot' in WHAT:                                   # VOLT-9: the champion
    reset(); sh = mat('shell', '#eef1f6', rough=.25, coat=1); dk = mat('dark', '#232a3a', rough=.35, metal=.6); red = mat('accent', '#ff3d5a', rough=.3, coat=1); glass = mat('glass', '#0a1020', rough=.05, coat=1); led = mat('led', '#5af0ff', emit=3, ao=False); gold = mat('gold', '#ffb83a', rough=.25, metal=.9)
    b = [cyl('base', .27, .09, at=(0, 0, .12), mat=dk, bevel=.03), torus('skirt', .235, .04, (0, 0, .07), (0, 0, 0), dk, 36, 10), torus('ring', .245, .012, (0, 0, .115), (0, 0, 0), led, 40, 8), cyl('col', .085, .3, at=(0, 0, .3), mat=gold, bevel=.01), torus('c1', .09, .02, (0, 0, .26), mat=dk), torus('c2', .09, .02, (0, 0, .34), mat=dk), torus('c3', .09, .02, (0, 0, .42), mat=dk), box('torso', (.46, .34, .46), at=(0, 0, .74), mat=sh, bevel=.1), box('plate', (.3, .06, .22), at=(0, -.155, .77), mat=red, bevel=.028), text('nine', '9', .2, .02, (0, -.19, .77), (90, 0, 0), sh, .003), box('belt', (.4, .3, .05), at=(0, 0, .53), mat=dk, bevel=.02), cyl('neck', .07, .1, at=(0, 0, 1.0), mat=dk)]
    h = [box('skull', (.5, .4, .34), at=(0, 0, 1.21), mat=sh, bevel=.13), box('visor', (.4, .08, .2), at=(0, -.18, 1.21), mat=glass, bevel=.038), cyl('ant', .012, .12, at=(0, 0, 1.43), mat=dk), ball('tip', .034, (0, 0, 1.5), mat=led, seg=14), box('fin', (.05, .24, .06), at=(0, .02, 1.385), mat=red, bevel=.02)]
    for s in (-1, 1): h += [cyl('ear', .075, .06, at=(s * .26, 0, 1.21), rot=(0, 90, 0), mat=red, bevel=.015), cyl('ear2', .04, .08, at=(s * .265, 0, 1.21), rot=(0, 90, 0), mat=dk, bevel=.01), box('eye', (.055, .02, .085), at=(s * .085, -.218, 1.215), mat=led, bevel=.009)]
    h.append(box('mouth', (.09, .02, .012), at=(0, -.218, 1.145), mat=led, bevel=.005))
    def ra(n, s):
        x = s * .285; o = join([ball('sh', .085, (x, 0, .9), mat=red, seg=20), tube('u', [(x, 0, .9), (x + s * .05, 0, .75), (x + s * .05, -.02, .72)], .038, dk), ball('el', .055, (x + s * .05, -.01, .72), mat=gold, seg=16), tube('f', [(x + s * .05, -.02, .7), (x + s * .045, -.05, .58)], .058, sh, [.9, 1.1]), ball('ha', .058, (x + s * .04, -.065, .54), mat=dk, seg=16)], n); return pivot(o, (x, 0, .9))
    finish('robot', b, h, [ra('armR', -1), ra('armL', 1)], (1.0, -2.5, 1.35))
