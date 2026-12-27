# Orbit Lanes: a bowling hall in a 1960s space station. Lane runs towards +y here (−z in the game). Foul line at y=0.
import sys; sys.path.insert(0, 'tools'); from bl import *; from bl import _done; sys.path.insert(0, 'tools/models'); from party_slim import slim
import numpy as np
P = '/home/claude/qa/work/party/'
def text(name, s, size=1., depth=.1, at=(0, 0, 0), rot=(0, 0, 0), mat=None, bevel=.01):      # like bl.text, with far fewer triangles
    bpy.ops.object.text_add(); o = bpy.context.object; d = o.data; d.body = s; d.size = size; d.resolution_u = 3; d.extrude = depth / 2; d.bevel_depth = bevel; d.bevel_resolution = 0; d.align_x = d.align_y = 'CENTER'; bpy.ops.object.convert(target='MESH'); return _done(bpy.context.object, name, at, rot, mat, 0, True)
def pin():
    reset(); w = mat('pin', '#f6f1e6', rough=.22, coat=.8); r = mat('stripe', '#e8432e', rough=.25, coat=.8)
    K = [(0, .0262), (.004, .0285), (.03, .0385), (.057, .0478), (.086, .0560), (.1145, .0605), (.149, .0572), (.184, .0445), (.216, .0318), (.2375, .0252), (.254, .0230), (.276, .0252), (.298, .0288), (.318, .0315), (.335, .0324), (.350, .0308), (.363, .0258), (.374, .0165), (.381, .0)]
    zs = np.concatenate([np.linspace(0, .374, 30), [.378, .3803, .381]]); a, b = np.array(K).T; prof = [(0, 0)] + [(float(np.interp(z, a, b)) if z > .374 else float(np.interp(z, a, b) * .5 + (np.interp(z - .008, a, b) + np.interp(z + .008, a, b)) * .25), float(z)) for z in zs]
    o = lathe('pin', prof, mat=w, seg=28); o.data.materials.append(r)
    for p in o.data.polygons:
        z = p.center.z
        if .218 < z < .2375 or .2565 < z < .274: p.material_index = 1
    slim(export('bowling/pin.glb')); preview(P + 'pin.png', eye=(.5, -.7, .5), look=(0, 0, .19), size=(300, 400), samples=16)
def ring(name, y, w, h, t, d, m, z0=0., n=4.2, seg=56, a0=0, a1=1):
    """a rounded-square hoop (superellipse) standing across the hall"""
    V, F = [], []; cz = z0 + h / 2 - .55
    for i in range(seg + 1):
        a = (-.5 + (a0 + (a1 - a0) * i / seg)) * math.tau + 0; c, s = math.cos(a - math.pi / 2 + math.pi), math.sin(a - math.pi / 2 + math.pi)
        e = 2 / n; x, z = abs(c) ** e * (1 if c > 0 else -1), abs(s) ** e * (1 if s > 0 else -1)
        for k, (q, yy) in enumerate([(0, -d / 2), (t, -d / 2 * .6), (t, d / 2 * .6), (0, d / 2)]): V.append((x * (w / 2 - q), y + yy, cz + z * (h / 2 - q)))
    for i in range(seg): F += [(i * 4 + k, i * 4 + k + 1, i * 4 + k + 5, i * 4 + k + 4) for k in range(3)]
    return mesh(name, V, F, mat=m)
def hall():
    reset()
    cream = mat('cream', '#efe2c8', rough=.45, coat=.25); navy = mat('navy', '#1c2350', rough=.5); teal = mat('teal', '#1f8f92', rough=.35, coat=.5); coral = mat('coral', '#f0644a', rough=.35, coat=.5)
    brass = mat('brass', '#e0a850', rough=.25, metal=1); chrome = mat('chrome', '#cfd6e2', rough=.12, metal=1); dark = mat('dark', '#0e1226', rough=.7); walnut = mat('walnut', '#6e3f22', rough=.3, coat=.5)
    warm = mat('g_warm', '#ffc27a', emit=3); pink = mat('g_pink', '#ff4a78', emit=4); cyan = mat('g_cyan', '#3fe0e8', emit=4)
    W, H, L0, L1 = 10.4, 5.4, -6.2, 21.6; A = []
    # hoops and the shell between them
    Y = [-5.6 + i * 3. for i in range(9)]
    for i, y in enumerate(Y): A.append(ring(f'hoop{i}', y, W + .02, H, .34, .62, cream)); ring(f'g_hoop{i}', y, W - .7, H - .7, .035, .09, warm)
    # shell: superellipse tube with porthole holes on both sides
    V, F, seg = [], [], 64; ys = np.linspace(L0, L1, 24); cz = H / 2 - .55
    for y in ys:
        for i in range(seg): a = i / seg * math.tau; c, s = math.cos(a), math.sin(a); V.append((abs(c) ** .476 * np.sign(c) * W / 2, y, cz + abs(s) ** .476 * np.sign(s) * H / 2))
    for j in range(len(ys) - 1): F += [(j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i) for i in range(seg)]
    shell = mesh('shell', [tuple(map(float, v)) for v in V], F, mat=navy); bm = bmesh.new(); bm.from_mesh(shell.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.reverse_faces(bm, faces=bm.faces); bm.to_mesh(shell.data); bm.free()
    m = shell.modifiers.new('s', 'SOLIDIFY'); m.thickness = -.12; apply(shell)
    holes = []
    for i in range(8):
        for s in (-1, 1):
            y = Y[i] + 1.5; h = ball('h', 1, at=(s * W / 2, y, 1.95), scale=(1.2, .98, .98), mat=navy, seg=40); holes.append(h)
            t = torus(f'port{i}{s}', 1.0, .085, at=(s * (W / 2 - .1), y, 1.95), rot=(0, 90, 0), mat=brass, seg=36, seg2=8); A.append(t)
            for k in range(8): a = k / 8 * math.tau + .39; ball('bolt', .035, at=(s * (W / 2 - .19), y + 1.0 * math.cos(a), 1.95 + math.sin(a) * 1.0), mat=chrome, seg=8)
    cut(shell, join(holes, 'holes')); A.append(shell)
    # wainscot, benches for the crowd of nobody, handrail
    for s in (-1, 1):
        box('rail', (.06, L1 - L0, .06), at=(s * (W / 2 - .42), (L0 + L1) / 2, .92), mat=brass, bevel=.02)
        A.append(box('dado', (.12, L1 - L0, .75), at=(s * (W / 2 - .2), (L0 + L1) / 2, .3), mat=walnut, bevel=.03))
        box('g_dado', (.03, L1 - L0, .03), at=(s * (W / 2 - .28), (L0 + L1) / 2, .72), mat=cyan)
    # between the lanes: low capping with a rail, and gutters
    pitch, lw, gw = 1.96, 1.066, .24
    for i in range(-2, 3):
        x = i * pitch
        for s in (-1, 1):
            g = [(-gw / 2, 0), (-gw / 2 + .02, -.05), (-.05, -.088), (0, -.094), (.05, -.088), (gw / 2 - .02, -.05), (gw / 2, 0), (gw / 2, -.12), (-gw / 2, -.12)]
            o = extrude(f'gut{i}{s}', g, 19.6, at=(x + s * (lw / 2 + gw / 2), 19.6, 0), rot=(90, 0, 0), mat=dark); A.append(o)
    for i in range(-3, 3):
        x = (i + .5) * pitch; o = box(f'cap{i}', (pitch - lw - gw * 2, 19.8, .11), at=(x, 9.9, .0), mat=cream, bevel=.03); A.append(o); box(f'g_cap{i}', (.045, 19.4, .02), at=(x, 9.8, .058), mat=pink)
    # masking unit: a floating curved wing in front of the pinsetters
    V, F, n = [], [], 40
    for i in range(n + 1):
        x = -W / 2 + .5 + (W - 1) * i / n; b = .22 * math.cos(x / W * math.pi) ; lo, hi = .72 + .10 * abs(x / 5) ** 2, 2.02 + .28 * math.cos(x / W * math.pi)
        V += [(x, 17.55 - b, lo), (x, 17.45 - b, (lo + hi) / 2), (x, 17.62 - b, hi)]
    for i in range(n): F += [(i * 3 + k, i * 3 + 3 + k, i * 3 + 4 + k, i * 3 + 1 + k) for k in (0, 1)]
    o = mesh('mask', V, F, mat=mat('mask', '#ffffff', rough=.5)); m = o.data.uv_layers.new(name='UVMap')
    for p in o.data.polygons:
        for li in p.loop_indices: v = o.data.vertices[o.data.loops[li].vertex_index].co; m.data[li].uv = ((v.x + W / 2 - .5) / (W - 1), (v.z - .72) / 1.6)
    for k, (zz, mm) in enumerate([(0, brass), (2, brass)]):
        cu = bpy.data.curves.new('c', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .035; cu.bevel_resolution = 3; sp = cu.splines.new('POLY'); sp.points.add(n)
        for i in range(n + 1): sp.points[i].co = (*V[i * 3 + zz], 1)
        ob = bpy.data.objects.new('trim%d' % k, cu); bpy.context.collection.objects.link(ob); cu.materials.append(mm); apply(ob)
    # pinsetter houses: side panels, back curtain, dark roof
    for i in range(-3, 3): x = (i + .5) * pitch; A.append(box(f'kick{i}', (.40, 2.4, 1.0), at=(x, 19.1, .45), mat=navy, bevel=.03)); box(f'kickt{i}', (.42, .05, 1.0), at=(x, 17.88, .45), mat=chrome, bevel=.01)
    A.append(box('pit', (W, .1, 3.2), at=(0, 20.6, 1), mat=dark)); A.append(box('over', (W, 3, .1), at=(0, 19.2, 1.35), mat=dark))
    back = box('wall', (W, .1, 5), at=(0, 17.9, 3.72), mat=navy)
    # sign on the wall above
    t = text('g_sign', 'ORBIT LANES', size=.86, depth=.05, at=(0, 17.55, 3.12), rot=(90, 0, 0), mat=pink, bevel=.012); text('signb', 'ORBIT LANES', size=.86, depth=.05, at=(.035, 17.62, 3.085), rot=(90, 0, 0), mat=navy, bevel=0)
    for s in (-1, 1):
        for k in range(8): a = k / 8 * math.pi; l = .62 if k % 2 == 0 else .36; cyl('ray', .014, l * 2, at=(s * 3.55, 17.62, 3.15), rot=(0, math.degrees(a), 0), mat=brass, seg=8); [ball('g_tip', .045 if k % 2 == 0 else .03, at=(s * 3.55 + q * math.sin(a) * l, 17.62, 3.15 + q * math.cos(a) * l), mat=cyan if k % 2 else warm, seg=10) for q in (-1, 1)]
        ball('hub', .1, at=(s * 3.55, 17.6, 3.15), mat=brass, seg=16)
    torus('g_orbit', 1, .022, at=(0, 17.6, 3.15), rot=(90, 0, 0), mat=cyan, seg=80, seg2=6).scale = (2.95, 1, .62)
    # approach: step, ball return, seats
    A.append(box('step', (W - .9, .16, .1), at=(0, -5.1, -.02), mat=brass, bevel=.02))
    bx = pitch / 2
    for s in (-1, 1):
        x = s * pitch * 1.5
        prof = [(-.62, 0), (-.62, .28), (-.5, .46), (.5, .52), (.68, .4), (.7, .0)]
        o = extrude('ret', prof, .5, at=(x - .25, -2.6, 0), rot=(90, 0, 90), mat=coral, bevel=.07); A.append(o); box('rettop', (.34, .95, .05), at=(x, -2.6, .515), rot=(3, 0, 0), mat=chrome, bevel=.02)
        cyl('retleg', .24, .1, at=(x, -2.6, .03), mat=chrome, bevel=.02)
        for k, c in enumerate(['#ff8a2a', '#2fb8c0', '#7a4ae0']): ball(f'rb{k}', .108, at=(x, -2.95 + k * .25, .65 + k * .012), mat=mat('rb' + c, c, rough=.08, coat=1), seg=24)
    # hanging globe lamps (atomic age)
    for i, y in enumerate((-3.2, 2.4, 8.0, 13.6)):
        for s in (-1, 1): x = s * 2.9; cyl('rod', .012, 1.0, at=(x, y, 4.1), mat=brass, seg=8); ball('g_globe', .2, at=(x, y, 3.5), mat=warm, seg=20); torus('sat', .33, .012, at=(x, y, 3.5), rot=(24, s * 12, 0), mat=brass, seg=40, seg2=6)
    ao(A, strength=.75, samples=12, dist=1.2)
    slim(export('bowling/hall.glb'), ['mask']); len(sys.argv) > 2 and preview(P + 'hall.png', eye=(0, -3.6, 1.7), look=(0, 17, 1.2), size=(640, 360), samples=12)
def machine():
    reset(); chrome = mat('chrome', '#cfd6e2', rough=.15, metal=1); coral = mat('coral', '#f0644a', rough=.35, coat=.5); dark = mat('dark', '#20263e', rough=.5, metal=.6); g = mat('g_cyan', '#3fe0e8', emit=4)
    # the table that lifts pins (origin over the head pin, bottom at 0), and the sweep bar
    o = [box('tb', (1.12, 1.08, .09), at=(0, .42, .06), mat=dark, bevel=.02), box('tr', (1.16, .05, .16), at=(0, -.14, .08), mat=coral, bevel=.02)]
    s = .3048; pins = [(0, 0)] + [(s * (k - .5), s * .866) for k in (0, 1)] + [(s * (k - 1), s * 1.732) for k in range(3)] + [(s * (k - 1.5), s * 2.598) for k in range(4)]
    for i, (x, y) in enumerate(pins): o.append(torus('cup', .062, .014, at=(x, y, -.0), mat=chrome, seg=20, seg2=6))
    o.append(box('tl', (1.0, .02, .03), at=(0, -.17, .08), mat=g)); t = join(o, 'table')
    b = [box('sb', (1.5, .05, .2), at=(0, 0, .13), mat=coral, bevel=.02), box('sl', (1.44, .012, .03), at=(0, -.028, .15), mat=g)] + [box('arm', (.05, .05, .9), at=(q * .74, 0, .6), mat=chrome, bevel=.01) for q in (-1, 1)]; join(b, 'sweep')
    slim(export('bowling/machine.glb'))
for f in (sys.argv[1:] or ['pin', 'hall', 'machine']): globals()[f]()
