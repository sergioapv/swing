"""Cars and roadside models for Coast Rally.  python3 tools/models/racer.py car|props|cockpit [preview]"""
import sys; sys.path.insert(0, 'tools'); from bl import *
A = sys.argv[1:]; PV = 'preview' in A; OUT = '/home/claude/qa/work/racerfp/'
def loft(name, secs, m, sub=1, at=(0, 0, 0)):
    """secs: [(y, [(x, z) half profile, bottom centre → top centre])]; mirrored to a closed body"""
    n = len(secs[0][1]); V, F = [], []
    for y, p in secs: V += [(x, y, z) for x, z in p] + [(-x, y, z) for x, z in reversed(p[1:-1])]
    k = 2 * n - 2
    for i in range(len(secs) - 1):
        for j in range(k): F.append((i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j))
    F += [tuple(range(k)), tuple(reversed(range((len(secs) - 1) * k, len(secs) * k)))]
    o = mesh(name, V, F, at, mat=m); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
    if sub: s = o.modifiers.new('ss', 'SUBSURF'); s.levels = s.render_levels = sub; apply(o)
    return sharp(o, 50)
def mirror2(f): return [f(s) for s in (-1, 1)]
def mats():
    return dict(paint=mat('paint', '#e8402a', rough=.22, metal=.1, coat=1), dark=mat('dark', '#15171c', rough=.55), glass=mat('glass', '#0c1a26', rough=.04, metal=.6, coat=1), trim=mat('trim', '#c9ced6', rough=.25, metal=1),
                lamp=mat('lamp', '#fff3d6', rough=.1, emit=3), tail=mat('tail', '#ff2418', rough=.2, emit=2.5), white=mat('stripe', '#f6f2e8', rough=.3, coat=.8), tyre=mat('tyre', '#17181b', rough=.9), rim=mat('rim', '#dfe3ea', rough=.22, metal=1))
def wheel(M, r=.43, w=.36):
    ty = lathe('tyre', [(r * .64, -w / 2 + .02), (r * .84, -w / 2), (r * .96, -w * .43), (r, -w * .3), (r, w * .3), (r * .96, w * .43), (r * .84, w / 2), (r * .64, w / 2 - .02)], mat=M['tyre'], seg=28)
    rim = [lathe('barrel', [(r * .66, -w * .46), (r * .6, -w * .3), (r * .56, w * .1), (r * .6, w * .4), (r * .68, w * .49), (r * .66, w * .42)], mat=M['rim'], seg=28), cyl('hub', r * .16, .1, at=(0, 0, w * .36), mat=M['rim'], bevel=.015, seg=12), cyl('disc', r * .56, .03, at=(0, 0, 0), mat=M['dark'], seg=20)]
    for i in range(5):
        a = i / 5 * math.tau
        for da in (-.13, .13): rim.append(box('sp', (r * .56, r * .1, .05), at=(math.cos(a + da) * r * .33, math.sin(a + da) * r * .33, w * .34), rot=(0, 8, math.degrees(a + da * .2)), mat=M['rim'], bevel=.012))
    o = join([ty] + rim, 'wheel'); o.data.transform(Matrix.Rotation(math.radians(90), 4, 'Y')); return o
def arches(body, M, wb, tr, r):
    for y in wb:
        for s in (-1, 1):
            t = cyl('arch', r, .62, at=(s * (tr + .12), y, .43), rot=(0, 90, 0), mat=M['dark'], seg=36); apply(t); body.data.materials.append(M['dark']) if len(body.data.materials) < 2 else None; cut(body, t)
def flare(M, x, y, r, m):
    s = 1 if x > 0 else -1; V, F, n = [], [], 18
    for i in range(n + 1):
        a = math.radians(-8 + 196 * i / n); c, z = math.cos(a), math.sin(a)
        for rr, xx in ((r, -.1), (r, .045), (r + .035, .07), (r + .1, .05), (r + .13, -.36)): V.append((s * xx, c * rr, z * rr))
    for i in range(n):
        for j in range(4): F.append((i * 5 + j, i * 5 + j + 1, i * 5 + j + 6, i * 5 + j + 5))
    o = mesh('flare', V, F, at=(x, y, .43), mat=m); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if sum((f.normal.dot(Vector((s, 0, .6))) for f in bm.faces)) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(o.data); bm.free(); return o
def P(w, zb, zs, zt, r=.8, crown=.05):   # half profile of the lower body: sill, bulging side, shoulder, crowned top
    return [(0, zb), (w * .86, zb), (w * .97, zb + (zs - zb) * .3), (w, zb + (zs - zb) * .62), (w * .955, zs), (w * r, zt), (w * .4, zt + crown * .8), (0, zt + crown)]
def G(w, zb, wt, zt):
    return [(0, zb), (w, zb), (w * .99, zb + .03), (lerp(w, wt, .5) + .015, (zb + zt) / 2), (wt, zt - .05), (wt * .86, zt), (wt * .4, zt + .025), (0, zt + .03)]
def lerp(a, b, t): return a + (b - a) * t
def shrink(secs, d): return [(y + (d if i == 0 else -d if i == len(secs) - 1 else 0), [(max(0, x - d), z - (d if k > 3 else 0)) for k, (x, z) in enumerate(p)]) for i, (y, p) in enumerate(secs)]
def cabin(M, secs, side, front, rear, y0, y1):
    """painted shell with real window openings, and one piece of glass just inside it. side: list of (y, z) polygons; front/rear: (x, z) polygons cut from y0 forward / y1 back"""
    g = loft('glasshouse', shrink(secs, .022), M['glass'], 2); b = loft('shell', secs, M['paint'], 2)
    for poly in side: t = extrude('w', poly, 3, mat=M['dark'], bevel=0); t.data.transform(Matrix(((0, 0, 1, -1.5), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))); fixn(t); cut(b, t)
    for poly, a, z in ((front, -3, y0), (rear, y1, 3)): t = extrude('w', poly, z - a, mat=M['dark']); t.data.transform(Matrix(((1, 0, 0, 0), (0, 0, 1, a), (0, 1, 0, 0), (0, 0, 0, 1)))); fixn(t); cut(b, t)
    return [g, sharp(b, 45)]
def fixn(o): bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
def decal(on, m, x0, x1, y0, y1, up=True, off=.007):
    """a painted stripe that follows the surface below it"""
    n, k = 14, 4; V = [(lerp(x0, x1, i / k), lerp(y0, y1, j / n), 3) for j in range(n + 1) for i in range(k + 1)]; F = [(j * (k + 1) + i, j * (k + 1) + i + 1, (j + 1) * (k + 1) + i + 1, (j + 1) * (k + 1) + i) for j in range(n) for i in range(k)]
    o = mesh('decal', V, F, mat=m); w = o.modifiers.new('sw', 'SHRINKWRAP'); w.target = on; w.wrap_method = 'PROJECT'; w.use_project_z = True; w.use_negative_direction = True; w.use_positive_direction = False; w.offset = off; apply(o)
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z > 2.9], context='VERTS'); bm.to_mesh(o.data); bm.free(); return o
def finish(parts, M, name, W):
    """melt everything into one mesh per material, keep wheels separate"""
    by = {}
    for o in parts:
        if o.name.split('.')[0] in ('body', 'shell', 'glasshouse', 'cab'): d = o.modifiers.new('dec', 'DECIMATE'); d.ratio = .42 if o.name.startswith('body') else .5
        apply(o)
    o = join(parts, 'car'); ao([o], strength=.75, samples=20, dist=.7)
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.separate(type='MATERIAL'); bpy.ops.object.mode_set(mode='OBJECT')
    for q in bpy.context.scene.objects:
        if q.type == 'MESH' and q.name.startswith('car') and q.data.materials: q.name = q.data.name = q.data.materials[q.data.polygons[0].material_index].name
    w = wheel(M)
    if PV:
        ws = [w] + [w.copy() for _ in range(3)]
        for i, q in enumerate(ws):
            if i: bpy.context.collection.objects.link(q)
            q.location = ((-1, 1)[i % 2] * W['tr'], W['wb'][i // 2], .43); q.rotation_euler = (0, 0, 0 if i % 2 else math.pi)
        fl = box('floor', (30, 30, .1), at=(0, 0, -.05), mat=mat('floor', '#8a8f96', rough=.5)); preview(OUT + name + '.png', eye=(4.4, -5.2, 2.5), look=(0, 0, .6), size=(640, 400), samples=8); preview(OUT + name + '_b.png', eye=(-3.6, 5.6, 2.6), look=(0, 0, .6), size=(640, 400), samples=8)
        for q in ws[1:] + [fl]: bpy.data.objects.remove(q)
        w.location = (0, 0, 0); w.rotation_euler = (0, 0, 0)
    if name != 'hatch': bpy.data.objects.remove(w)
    for q in bpy.context.scene.objects:
        while q.type == 'MESH' and q.data.uv_layers: q.data.uv_layers.remove(q.data.uv_layers[0])
    print(name, {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.context.scene.objects if o.type == 'MESH'}); export('racer/' + name + '.glb')

def hatch():
    reset(); M = mats(); wb, tr = (-1.28, 1.24), .84; W = dict(wb=wb, tr=tr)
    b = loft('body', [(-2.12, P(.78, .3, .52, .62)), (-2.05, P(.93, .22, .64, .75)), (-1.75, P(.97, .2, .74, .86)), (-1.1, P(.96, .2, .8, .94)), (-.55, P(.93, .2, .86, 1.0)), (.3, P(.93, .2, .88, 1.02)), (1.1, P(.97, .2, .9, 1.02)), (1.75, P(.98, .24, .9, 1.0)), (2.02, P(.93, .3, .84, .95)), (2.08, P(.8, .36, .76, .88))], M['paint'], 2); arches(b, M, wb, tr, .52)
    S = [(-1.02, G(.8, .88, .76, .93)), (-.3, G(.84, .93, .66, 1.5)), (.2, G(.86, .94, .68, 1.6)), (.95, G(.86, .94, .68, 1.58)), (1.5, G(.84, .93, .66, 1.44)), (1.98, G(.8, .9, .72, .98))]
    c = cabin(M, S, [[(-.7, 1.05), (.36, 1.05), (.36, 1.46), (-.3, 1.41)], [(.45, 1.05), (1.22, 1.05), (1.08, 1.41), (.45, 1.46)]], [(-.66, 1.0), (.66, 1.0), (.56, 1.42), (-.56, 1.42)], [(-.62, 1.05), (.62, 1.05), (.53, 1.38), (-.53, 1.38)], -.12, 1.3); ps = [b] + c
    for s in (-1, 1):
        for y in wb: ps.append(flare(M, s * (tr + .1), y, .52, M['paint']))
        ps += [box('sill', (.1, 1.5, .12), at=(s * .93, 0, .24), mat=M['dark'], bevel=.03),
               cyl('lampring', .155, .1, at=(s * .64, -2.05, .67), rot=(80, 0, s * 8), mat=M['dark'], bevel=.015), cyl('lamp', .125, .11, at=(s * .64, -2.07, .672), rot=(80, 0, s * 8), mat=M['lamp'], bevel=.02), cyl('fog', .1, .1, at=(s * .24, -2.2, .5), rot=(90, 0, 0), mat=M['lamp'], bevel=.02), cyl('fogr', .125, .1, at=(s * .24, -2.18, .5), rot=(90, 0, 0), mat=M['trim'], bevel=.01),
               box('tail', (.3, .08, .12), at=(s * .66, 2.06, .8), rot=(-10, 0, -s * 14), mat=M['tail'], bevel=.02), box('taild', (.36, .08, .17), at=(s * .66, 2.045, .8), rot=(-10, 0, -s * 14), mat=M['dark'], bevel=.025), box('mirror', (.22, .11, .14), at=(s * 1.0, -.56, 1.08), mat=M['paint'], bevel=.035), box('mstalk', (.2, .05, .04), at=(s * .88, -.55, 1.02), mat=M['dark'], bevel=.01), cyl('exh', .065, .16, at=(s * .3, 2.12, .27), rot=(90, 0, 0), mat=M['trim'], bevel=.01, seg=14), box('flap', (.3, .03, .22), at=(s * .84, wb[1] + .56, .25), mat=M['dark'], bevel=.008),
               box('wingpost', (.05, .24, .2), at=(s * .5, 1.55, 1.52), rot=(14, 0, 0), mat=M['dark'], bevel=.012), box('handle', (.03, .14, .035), at=(s * .925, .28, .9), mat=M['dark'], bevel=.01), decal(b, M['white'], s * .1, s * .3, -2.0, -.95), decal(c[1], M['white'], s * .1, s * .3, -.28, 1.4)]
    ps += [box('wing', (1.56, .34, .05), at=(0, 1.68, 1.65), rot=(9, 0, 0), mat=M['paint'], bevel=.02), box('grille', (.8, .08, .14), at=(0, -2.12, .68), mat=M['dark'], bevel=.03), box('splitter', (1.7, .3, .05), at=(0, -2.06, .2), mat=M['dark'], bevel=.02), box('diff', (1.3, .2, .17), at=(0, 2.02, .27), mat=M['dark'], bevel=.03), box('scoop', (.46, .34, .1), at=(0, -1.25, .975), rot=(8, 0, 0), mat=M['dark'], bevel=.035), box('roofscoop', (.3, .3, .11), at=(0, .05, 1.63), mat=M['dark'], bevel=.04), box('plate', (.42, .02, .12), at=(0, 2.11, .6), mat=M['white'], bevel=.01), cyl('ant', .008, .4, at=(.4, 1.1, 1.76), rot=(-25, 0, 0), mat=M['dark'], seg=6)]
    finish(ps, M, 'hatch', W)

def coupe():
    reset(); M = mats(); wb, tr = (-1.34, 1.3), .86; W = dict(wb=wb, tr=tr)
    b = loft('body', [(-2.28, P(.76, .28, .42, .48)), (-2.18, P(.94, .2, .52, .6)), (-1.8, P(.99, .18, .64, .74, .82)), (-1.3, P(.99, .18, .76, .82, .86)), (-.7, P(.93, .18, .74, .86)), (.2, P(.92, .18, .77, .9)), (.8, P(.97, .18, .82, .92)), (1.3, P(1.0, .2, .88, .95, .86)), (1.85, P(.99, .26, .85, .93)), (2.14, P(.93, .34, .78, .88)), (2.2, P(.82, .4, .72, .82))], M['paint'], 2); arches(b, M, wb, tr, .52)
    S = [(-1.0, G(.8, .76, .76, .82)), (-.2, G(.83, .82, .6, 1.26)), (.22, G(.84, .84, .6, 1.36)), (.65, G(.82, .85, .59, 1.32)), (1.25, G(.74, .85, .56, 1.12)), (1.9, G(.64, .84, .56, .9))]
    c = cabin(M, S, [[(-.62, .95), (.5, .95), (.42, 1.23), (-.16, 1.2)], [(.58, .95), (1.0, .95), (.52, 1.21)]], [(-.66, .88), (.66, .88), (.5, 1.21), (-.5, 1.21)], [(-.5, .98), (.5, .98), (.46, 1.2), (-.46, 1.2)], -.05, .98); ps = [b] + c
    for s in (-1, 1):
        for y in wb: ps.append(flare(M, s * (tr + .11), y, .52, M['paint']))
        ps += [box('sill', (.1, 1.6, .1), at=(s * .93, 0, .21), mat=M['dark'], bevel=.03), box('lamp', (.42, .12, .06), at=(s * .66, -2.17, .56), rot=(24, 0, s * 22), mat=M['lamp'], bevel=.02), box('lampd', (.5, .12, .12), at=(s * .66, -2.155, .55), rot=(24, 0, s * 22), mat=M['dark'], bevel=.03), box('vent', (.06, .36, .18), at=(s * .945, .56, .62), mat=M['dark'], bevel=.025), box('mirror', (.22, .11, .11), at=(s * .98, -.46, .95), mat=M['paint'], bevel=.035), box('mstalk', (.2, .05, .03), at=(s * .86, -.45, .9), mat=M['dark'], bevel=.01),
               cyl('exh', .07, .16, at=(s * .2, 2.24, .34), rot=(90, 0, 0), mat=M['trim'], bevel=.01, seg=14), box('post', (.05, .22, .26), at=(s * .56, 1.92, 1.02), rot=(12, 0, 0), mat=M['dark'], bevel=.012), box('endp', (.03, .36, .18), at=(s * .84, 2.0, 1.16), mat=M['paint'], bevel=.01)]
    ps += [box('tail', (1.6, .06, .07), at=(0, 2.19, .75), mat=M['tail'], bevel=.015), box('taild', (1.68, .05, .15), at=(0, 2.18, .75), mat=M['dark'], bevel=.02), box('wing', (1.68, .32, .045), at=(0, 1.99, 1.17), rot=(9, 0, 0), mat=M['paint'], bevel=.018), box('mouth', (1.1, .1, .15), at=(0, -2.25, .36), mat=M['dark'], bevel=.03), box('splitter', (1.8, .3, .04), at=(0, -2.16, .18), mat=M['dark'], bevel=.015), box('diff', (1.4, .22, .18), at=(0, 2.1, .3), mat=M['dark'], bevel=.03), decal(b, M['white'], -.22, .22, -2.12, -.9), decal(c[1], M['white'], -.22, .22, -.18, 1.0), box('plate', (.42, .02, .12), at=(0, 2.22, .56), mat=M['white'], bevel=.01)]
    for i in range(3): ps.append(box('louv', (.8, .06, .03), at=(0, 1.28 + i * .17, 1.12 - i * .06), rot=(-18, 0, 0), mat=M['dark'], bevel=.008))
    finish(ps, M, 'coupe', W)

def truck():
    reset(); M = mats(); wb, tr = (-1.3, 1.34), .92; W = dict(wb=wb, tr=tr)
    b = loft('body', [(-2.14, P(.82, .46, .74, .84)), (-2.06, P(.93, .4, .82, .95)), (-1.6, P(.95, .38, .92, 1.07)), (-.8, P(.93, .38, .97, 1.12)), (.2, P(.92, .36, .98, 1.13)), (.8, P(.92, .36, .98, 1.11)), (1.9, P(.95, .42, .98, 1.1)), (2.1, P(.92, .48, .94, 1.06)), (2.14, P(.86, .54, .9, 1.02))], M['paint'], 2); arches(b, M, wb, tr, .58)
    bed = box('bed', (1.46, 1.12, .6), at=(0, 1.42, 1.1), mat=M['dark']); apply(bed); cut(b, bed)
    S = [(-.95, G(.8, 1.0, .78, 1.08)), (-.42, G(.86, 1.04, .7, 1.7)), (.1, G(.86, 1.05, .72, 1.82)), (.55, G(.86, 1.05, .72, 1.8)), (.76, G(.84, 1.04, .7, 1.7)), (.84, G(.8, 1.02, .74, 1.12))]
    c = cabin(M, S, [[(-.66, 1.2), (.1, 1.2), (.1, 1.66), (-.36, 1.62)], [(.19, 1.2), (.62, 1.2), (.58, 1.63), (.19, 1.66)]], [(-.68, 1.16), (.68, 1.16), (.58, 1.63), (-.58, 1.63)], [(-.6, 1.24), (.6, 1.24), (.54, 1.6), (-.54, 1.6)], -.2, .7); ps = [b] + c
    for s in (-1, 1):
        for y in wb: ps.append(flare(M, s * (tr + .07), y, .58, M['dark']))
        ps += [cyl('lampring', .16, .1, at=(s * .66, -2.12, .84), rot=(86, 0, 0), mat=M['trim'], bevel=.015), cyl('lamp', .125, .11, at=(s * .66, -2.14, .84), rot=(86, 0, 0), mat=M['lamp'], bevel=.02), box('tail', (.13, .08, .28), at=(s * .8, 2.12, .86), mat=M['tail'], bevel=.02), box('mirror', (.2, .11, .18), at=(s * 1.03, -.52, 1.26), mat=M['dark'], bevel=.035), box('mstalk', (.2, .05, .04), at=(s * .9, -.51, 1.18), mat=M['dark'], bevel=.01), cyl('bar', .035, 1.05, at=(s * .6, 1.13, 1.5), rot=(32, 0, 0), mat=M['trim'], seg=12), box('step', (.14, 1.3, .06), at=(s * .97, .02, .34), mat=M['dark'], bevel=.02), box('handle', (.03, .14, .04), at=(s * .925, .02, 1.0), mat=M['dark'], bevel=.01)]
    for i in range(4): ps.append(cyl('rl', .1, .1, at=(-.45 + i * .3, -.3, 1.92), rot=(90, 0, 0), mat=M['lamp'], bevel=.02, seg=20)); ps.append(cyl('rlr', .12, .08, at=(-.45 + i * .3, -.28, 1.92), rot=(90, 0, 0), mat=M['dark'], bevel=.01, seg=20))
    ps += [cyl('hoop', .04, 1.26, at=(0, .86, 1.93), rot=(0, 90, 0), mat=M['trim'], seg=12), box('grille', (.98, .08, .22), at=(0, -2.14, .84), mat=M['dark'], bevel=.03), box('bull', (1.4, .12, .16), at=(0, -2.22, .54), mat=M['trim'], bevel=.05), box('bumper', (1.7, .14, .16), at=(0, 2.16, .5), mat=M['trim'], bevel=.05), box('skid', (1.0, .3, .04), at=(0, -2.06, .4), rot=(-28, 0, 0), mat=M['trim'], bevel=.01), torus('spare', .3, .12, at=(0, 1.36, 1.14), rot=(70, 0, 0), mat=M['tyre'], seg=24, seg2=10), decal(b, M['white'], -.26, .26, -2.0, -.9), decal(c[1], M['white'], -.26, .26, -.4, .74), box('plate', (.42, .02, .12), at=(0, 2.16, .76), mat=M['white'], bevel=.01)]
    finish(ps, M, 'truck', W)
# ---------- roadside: every object becomes one instanced mesh with its colours baked in ----------
def props():
    reset(); C = {k: mat(k, v, rough=.8) for k, v in dict(wall='#f4ead8', wallb='#e9b98a', wallc='#d98a6a', roof='#c4532e', roofd='#a84022', blue='#2f6fa8', teal='#2a8f86', wood='#6b4428', stone='#b3a68f', dark='#2a2c33', win='#2b4660', leaf='#5f8f34', leafd='#3e6b2c', pine='#2f5a34', trunk='#7a5636', white='#fbf6ea', red='#d8382a', yellow='#ffc23a', rock='#a08c76', green='#3f8a4a', sail='#fff8ea', flower='#e8488a').items()}
    out = []
    def melt(parts, name, dist=1.6, st=.7):
        for q in parts:
            for md in q.modifiers:
                if md.type == 'BEVEL': md.segments = 1; md.harden_normals = False
        o = join(parts, name); ao([o], strength=st, samples=16, dist=dist); out.append(o); return o
    def win(x, y, z, w, h, sh, face=0):      # face 0 = −y wall, 1 = +x wall
        r = (0, 0, 90) if face else (0, 0, 0); f = lambda a, b, c: (x - b, y + a, z + c) if face else (x + a, y + b, z + c)
        return [box('w', (w, .08, h), at=f(0, 0, 0), rot=r, mat=C['win']), box('sill', (w + .24, .2, .09), at=f(0, -.06, -h / 2 - .05), rot=r, mat=C['white'], bevel=.02), box('s1', (w * .42, .06, h), at=f(-w * .72, -.05, 0), rot=r, mat=C[sh], bevel=.015), box('s2', (w * .42, .06, h), at=f(w * .72, -.05, 0), rot=r, mat=C[sh], bevel=.015), box('m', (.06, .1, h), at=f(0, -.01, 0), rot=r, mat=C['white'])]
    def gable(w, d, h, z, m, over=.35):
        o = extrude('roof', [(-w / 2 - over, 0), (w / 2 + over, 0), (w / 2 + over, .16), (0, h + .16), (-w / 2 - over, .16)], d + over * 2, at=(0, d / 2 + over, z), rot=(90, 0, 0), mat=m, bevel=.05); ps = [o]
        for i in range(int((d + over * 2) / .45)): 
            for s in (-1, 1): L = math.hypot(w / 2 + over, h); ps.append(cyl('tile', .07, L, at=(s * (w / 4 + over / 2), -d / 2 - over + .25 + i * .45, z + h / 2 + .17), rot=(0, s * (90 + 0) + s * math.degrees(math.atan2(h, w / 2 + over)) if s > 0 else -90 - math.degrees(math.atan2(h, w / 2 + over)), 0), mat=C['roofd'], seg=6))
        return ps
    def house(name, w, d, h, wall, sh, fl=2, balcony=False):
        ps = [box('b', (w, d, h), at=(0, 0, h / 2), mat=C[wall], bevel=.06), box('band', (w + .06, d + .06, .5), at=(0, 0, .25), mat=C[sh], bevel=.03)] + gable(w, d, w * .27, h, C['roof'])
        for f in range(fl):
            z = 1.6 + f * 2.7
            for i in range(2 + (w > 7)):
                x = (i - (1 + (w > 7)) / 2) * w / (2.3 + (w > 7) * .8)
                if f == 0 and i == 0: ps += [box('door', (1.05, .12, 2.1), at=(x, -d / 2 - .02, 1.05), mat=C[sh], bevel=.03), box('frame', (1.3, .1, 2.3), at=(x, -d / 2, 1.12), mat=C['white'], bevel=.02), box('stp', (1.6, .6, .18), at=(x, -d / 2 - .3, .09), mat=C['stone'], bevel=.03)]
                else: ps += win(x, -d / 2 - .02, z, .95, 1.25, sh)
            for y in (-d / 4, d / 4): ps += win(w / 2 + .02, y, z, .85, 1.15, sh, 1); 
        ps += [box('ch', (.6, .6, 1.5), at=(w * .25, d * .2, h + w * .2), mat=C[wall], bevel=.04), box('cht', (.76, .76, .14), at=(w * .25, d * .2, h + w * .2 + .8), mat=C['roof'], bevel=.03)]
        if balcony:
            ps += [box('bal', (w * .8, 1.0, .14), at=(0, -d / 2 - .5, 2.85), mat=C['white'], bevel=.03), box('rail', (w * .8, .06, .07), at=(0, -d / 2 - .97, 3.75), mat=C['dark'])] + [box('p', (.045, .045, .85), at=(-w * .4 + i * w * .8 / 10, -d / 2 - .97, 3.32), mat=C['dark']) for i in range(11)] + [ball('fl', .16, at=(-w * .35 + i * w * .1, -d / 2 - 1.02, 2.98), mat=C['flower'], seg=8) for i in range(8)]
        else: ps += [extrude('aw', [(0, 0), (1.3, -.45), (1.3, -.55), (0, -.12)], w * .5, at=(w * .02, -d / 2, 2.6), rot=(90, 0, -90), mat=C['red'], bevel=.01)]
        melt(ps, name)
    house('houseA', 6.5, 6, 5.6, 'wall', 'blue', 2, True); house('houseB', 8.5, 6.5, 5.4, 'wallb', 'teal', 2); house('houseC', 6, 7, 8.2, 'wallc', 'green', 3, True)
    # lighthouse
    rz = lambda z: 3.0 - z * .085 + z * z * .0016
    ps = [lathe('tw', [(rz(17 * i / 6), 17 * i / 6), (rz(17 * (i + 1) / 6), 17 * (i + 1) / 6)], mat=C['red' if i % 2 else 'white'], seg=28) for i in range(6)]
    ps += [cyl('gal', 2.9, .35, at=(0, 0, 17.1), mat=C['dark'], bevel=.08), cyl('gl', 1.45, 2.2, at=(0, 0, 18.4), mat=C['yellow'], seg=16), lathe('dome', [(1.9, 0), (1.7, .5), (1.0, 1.2), (.25, 1.6), (.12, 2.6), (0, 2.65)], at=(0, 0, 19.5), mat=C['red'], seg=24), torus('r', 2.75, .06, at=(0, 0, 18.1), mat=C['white'], seg=32, seg2=6), box('dr', (1.2, .3, 2.2), at=(0, -2.9, 1.1), mat=C['blue'], bevel=.05), cyl('base', 4.2, .8, at=(0, 0, .2), mat=C['stone'], bevel=.12)] + [cyl('pp', .04, 1.0, at=(2.75 * math.cos(a), 2.75 * math.sin(a), 17.6), mat=C['white'], seg=6) for a in [i / 12 * math.tau for i in range(12)]]
    melt(ps, 'lighthouse', 3)
    # palm
    ps = []; X = Z = 0
    for i in range(9): a = i / 9; X = a * a * 1.5; Z = i * .82; ps.append(cyl('t', .27 - .1 * a, .9, at=(X, 0, Z + .4), rot=(0, 8 + a * 14, 0), mat=C['trunk'], r2=.21 - .1 * a, seg=9))
    X += .3; Z += .75
    for i in range(11):
        an = i / 11 * math.tau; L = 3.5 + (i % 3) * .3; el = .75 if i % 2 else .25; V, F = [], []
        for k in range(8):
            t = k / 7; r = t * L * .95; z = math.sin(t * 2.4 + .1) * el * 1.4 - t * t * (1.9 - el); w = .62 * math.sin(min(1, t * 1.15 + .12) * math.pi) ** .7 * (1 - t * .3) + .02
            for q, dz in ((-1, -.26 * w), (0, 0), (1, -.26 * w)): V.append((r, q * w, z + dz * 1.6))
        for k in range(7): F += [(k * 3, k * 3 + 3, k * 3 + 4, k * 3 + 1), (k * 3 + 1, k * 3 + 4, k * 3 + 5, k * 3 + 2)]
        o = mesh('leaf', V, F, at=(X, 0, Z), rot=(0, 0, math.degrees(an)), mat=C['leaf' if i % 2 else 'leafd']); ps.append(o)
    ps += [ball('co', .2, at=(X + .25 * math.cos(a), .25 * math.sin(a), Z - .15), mat=C['trunk'], seg=8) for a in (0, 2, 4)]; melt(ps, 'palm', 1.2, .5)
    # umbrella pine and cypress
    import random; random.seed(4)
    def blob(r, at, sc, m, seg=14):
        o = ball('bl', r, at=at, scale=sc, mat=m, seg=seg)
        for v in o.data.vertices: n = math.sin(v.co.x * 3.1 + at[0]) * math.sin(v.co.y * 2.7) * math.sin(v.co.z * 4 + 1); v.co *= 1 + .16 * n + random.uniform(-.05, .05)
        return o
    ps = [cyl('t', .32, 4.6, at=(0, 0, 2.3), rot=(0, 4, 0), mat=C['trunk'], r2=.2, seg=9)] + [cyl('b', .13, 1.9, at=(.55 * s, .2 * s, 4.9), rot=(0, 38 * s, 20), mat=C['trunk'], seg=7) for s in (-1, 1)] + [blob(1.7, (x, y, 5.9 + z), (1.25, 1.15, .55), C['pine' if i % 2 else 'leafd']) for i, (x, y, z) in enumerate([(0, 0, .5), (1.5, .4, 0), (-1.4, -.5, .1), (.2, 1.4, -.1), (-.3, -1.5, 0)])]; melt(ps, 'pine', 2)
    ps = [cyl('t', .16, 1, at=(0, 0, .5), mat=C['trunk'], seg=8), blob(1, (0, 0, 3.6), (.85, .85, 3.3), C['pine'], 16)]; melt(ps, 'cypress', 1)
    ps = [blob(.9, (x, y, z), (1.2, 1.1, .8), C[m], 10) for x, y, z, m in ((0, 0, .5, 'leaf'), (1.0, .3, .35, 'leafd'), (-.9, .2, .4, 'leafd'))] + [ball('f', .1, at=(math.cos(i * 2.4) * (.3 + i * .1), math.sin(i * 2.4) * (.3 + i * .08), 1.12 - i * .04), mat=C['flower'], seg=6) for i in range(10)]; melt(ps, 'bush', .8)
    # rocks
    o = ball('rock', 1, mat=C['rock'], seg=18); [setattr(v, 'co', v.co * (.72 + .5 * abs(math.sin(v.co.x * 2.3 + 1) * math.cos(v.co.y * 2.9)) + random.uniform(-.06, .06))) for v in o.data.vertices]
    for p in o.data.polygons: p.use_smooth = False
    melt([o], 'rock', 1)
    # sailing boat, parasol, stall
    hull = loft('hull', [(-3.2, [(0, .7), (.03, .7), (.05, .95), (0, 1.0)]), (-1.8, [(0, .05), (.55, .2), (.8, .95), (0, 1.0)]), (.4, [(0, -.15), (.95, .1), (1.15, .9), (0, .95)]), (2.6, [(0, .15), (.7, .25), (.95, .95), (0, 1.0)])], C['white'], 1)
    ps = [hull, box('dk', (1.3, 1.6, .5), at=(0, .3, 1.1), mat=C['blue'], bevel=.12), cyl('mast', .06, 7.5, at=(0, -.5, 4.6), mat=C['wood'], seg=8), mesh('sl', [(0, -.4, 1.7), (0, 2.6, 1.7), (.12, -.4, 8.1), (.4, 1.2, 3.2)], [(0, 1, 3), (1, 2, 3), (2, 0, 3)], mat=C['sail']), mesh('jb', [(0, -.7, 1.5), (0, -3.1, 1.1), (.05, -.6, 7), (.35, -1.6, 2.6)], [(0, 3, 1), (1, 3, 2), (2, 3, 0)], mat=C['red'])]; melt(ps, 'boat', 1, .4)
    ps = [cyl('p', .04, 2.4, at=(0, 0, 1.2), mat=C['white'], seg=6)]
    for i in range(10): a, b = i / 10 * math.tau, (i + 1) / 10 * math.tau; ps.append(mesh('g', [(0, 0, 2.55), (1.35 * math.cos(a), 1.35 * math.sin(a), 2.05), (1.35 * math.cos(b), 1.35 * math.sin(b), 2.05), (0, 0, 2.4)], [(0, 1, 2), (3, 2, 1)], mat=C['white' if i % 2 else 'red'], smooth=False))
    ps += [box('lb', (.65, 1.9, .14), at=(1.1, .1, .3), rot=(8, 0, 10), mat=C['white'], bevel=.03)]; melt(ps, 'parasol', 1, .5)
    for q in bpy.context.scene.objects:
        while q.type == 'MESH' and q.data.uv_layers: q.data.uv_layers.remove(q.data.uv_layers[0])
    print({o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in out}); export('racer/props.glb')
    if PV:
        for i, o in enumerate(out): o.location = ((i % 6) * 9 - 22, (i // 6) * 12, 0)
        box('fl', (90, 60, .1), at=(0, 0, -.05), mat=mat('fl', '#8a8f7a')); preview(OUT + 'props.png', eye=(0, -48, 22), look=(2, 5, 4), size=(1000, 560), samples=8)

# ---------- the cockpit: seen from the driver's seat. Same axes as the cars (x + = left, y − = forward) ----------
WC, TILT = (.36, -.29, .872), 24                                            # steering wheel centre, and how far its face leans back
def tube(name, pts, r, m, seg=10, cyc=False):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = max(1, seg // 4); cu.use_fill_caps = True; sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1); sp.use_cyclic_u = cyc
    for b, p in zip(sp.bezier_points, pts): b.co = p; b.handle_left_type = b.handle_right_type = 'AUTO'
    sp.resolution_u = 5; o = bpy.data.objects.new(name, cu); bpy.context.collection.objects.link(o); o.data.materials.append(m); apply(o)
    for p in o.data.polygons: p.use_smooth = True
    return o
def across(name, prof, xs, m, crown=0, bevel=0):
    """a profile [(y, z)] carried across the car; crown pulls the ends back a little"""
    V, F, n = [], [], len(prof)
    for x in xs:
        e = (abs(x) / max(abs(xs[0]), .01)) ** 2
        V += [(x, y + crown * e, z - crown * .12 * e) for y, z in prof]
    for i in range(len(xs) - 1):
        for j in range(n): F.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
    F += [tuple(range(n)), tuple(reversed(range((len(xs) - 1) * n, len(xs) * n)))]; o = mesh(name, V, F, mat=m, bevel=bevel); fixn(o); return sharp(o, 40)
def hand(s, M):
    """a gloved fist round the rim at 3 (s=1, right) or 9 o'clock; in the wheel's own axes: x right, y up the rim, z towards the driver"""
    R, L = .176, []; from math import sin, cos, radians
    for i, y in enumerate((-.036, -.0125, .011, .034)):
        P = [(R - .0 + cos(radians(a)) * .0285, y + .002 * k, sin(radians(a)) * .0275) for k, a in enumerate((52, 10, -35, -80, -125, -170, -212, -236))]; L.append(tube('f', P, .0118 - abs(i - 1.5) * .0006, M['glove'], 12))
    L.append(ball('palm', .03, at=(R + .026, -.002, .024), scale=(.86, 1.62, 1.02), mat=M['glove'], seg=24)); L.append(ball('back', .028, at=(R + .036, -.004, -.004), scale=(.6, 1.6, 1.0), mat=M['glove'], seg=24))
    L.append(ball('heel', .026, at=(R + .036, -.026, .046), scale=(.95, 1.1, 1.1), mat=M['glove'], seg=20)); L.append(tube('thumb', [(R + .026, -.004, .044), (R + .006, .022, .046), (R - .008, .046, .036), (R - .010, .066, .028)], .0128, M['glove'], 12))
    L.append(tube('wrist', [(R + .034, -.02, .04), (R + .052, -.05, .078)], .0265, M['glove'], 16))
    o = join(L, 'fist'); r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = .0026; r.use_smooth_shade = True; q = o.modifiers.new('s', 'SMOOTH'); q.factor = .5; q.iterations = 4; d = o.modifiers.new('d', 'DECIMATE'); d.ratio = .11; apply(o); o.data.materials.clear(); o.data.materials.append(M['glove']); o.data.materials.append(M['glove2'])
    for p in o.data.polygons:
        c = p.center; a = math.degrees(math.atan2(c.z, c.x - R)); p.use_smooth = True
        if -70 < a < 20 and c.x > R + .036 and c.z < .03: p.material_index = 1                         # a coloured pad over the knuckles
    cu = lathe('cuff', [(.028, -.012), (.0305, -.01), (.031, .012), (.029, .016)], mat=M['glove2'], seg=20); cu.location = (R + .05, -.047, .073); cu.rotation_euler = Vector((.018, -.03, .038)).to_track_quat('Z', 'Y').to_euler(); o = join([o, cu], 'hand')
    if s < 0: o.data.transform(Matrix.Scale(-1, 4, (1, 0, 0))); fixn(o)
    return o
def split_mats(objs, pre, **k):
    o = join(objs, pre); ao([o], **k); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.separate(type='MATERIAL'); bpy.ops.object.mode_set(mode='OBJECT')
    return [q for q in bpy.context.scene.objects if q.type == 'MESH' and q.name.split('.')[0] == pre]
def cockpit():
    reset(); L = lambda a, b, n: [lerp(a, b, i / n) for i in range(n + 1)]
    M = dict(dash=mat('dash', '#23262d', rough=.78), soft=mat('soft', '#8a3a26', rough=.7), liner=mat('liner', '#4a4844', rough=.95), dark=mat('dark', '#101216', rough=.5), trim=mat('trim', '#c4c9d1', rough=.28, metal=1), paint=mat('paint', '#e8402a', rough=.24, metal=.1, coat=1), stripe=mat('stripe', '#f6f2e8', rough=.3, coat=.8), cage=mat('cage', '#e6e2d8', rough=.35, coat=.4),
             glove=mat('glove', '#e7d3ae', rough=.8), glove2=mat('glove2', '#c23a22', rough=.7), suit=mat('suit', '#263a5e', rough=.9), leather=mat('leather', '#1d1f24', rough=.62), red=mat('red', '#e8402a', rough=.4), duck=mat('duck', '#ffc21f', rough=.35, coat=.5), beak=mat('beak', '#ff7a1a', rough=.4))
    I = []; X = L(-.78, .78, 24)
    # dash: a soft top, a leather band with a metal line under it, a dark lower half
    I.append(across('dtop', [(-.90, .80), (-.90, .845), (-.70, .872), (-.50, .882), (-.425, .876), (-.405, .858), (-.41, .842), (-.47, .83), (-.6, .8)], X, M['dash'], .05)); I.append(across('band', [(-.5, .838), (-.412, .841), (-.398, .815), (-.40, .765), (-.415, .752), (-.5, .75)], X, M['soft'], .05)); I.append(across('line', [(-.42, .751), (-.402, .752), (-.399, .745), (-.402, .738), (-.42, .738)], X, M['trim'], .05)); I.append(across('low', [(-.5, .74), (-.42, .738), (-.47, .56), (-.6, .5)], X, M['dash'], .05))
    # binnacle over the dials
    V, F, n = [], [], 18
    for j, (y, k) in enumerate(((-.66, .72), (-.60, .92), (-.47, 1.0), (-.452, 1.0), (-.452, .93), (-.54, .90))):
        for i in range(n + 1): a = math.pi * i / n; V.append((.36 + math.copysign(abs(math.cos(a)) ** .55, math.cos(a)) * .188 * k, y, .862 + max(0, math.sin(a)) ** .62 * .113 * k))
    for j in range(5):
        for i in range(n): F.append((j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i))
    h = mesh('hood', V, F, mat=M['dash']); I.append(sharp(h, 45)); fx = box('face', (.35, .012, .15), at=(.36, -.552, .885), rot=(14, 0, 0), mat=M['dark']); I.append(fx)
    I.append(tube('col', [(.36, -.56, .80), (.36, -.33, .862)], .036, M['dark'], 14))
    for s in (-1, 1): I.append(tube('stalk', [(.36 + s * .03, -.37, .85), (.36 + s * .11, -.355, .865), (.36 + s * .15, -.345, .872)], .006, M['dark'], 8)); I.append(ball('knob', .0095, at=(.36 + s * .153, -.344, .873), mat=M['trim'], seg=12))
    # vents, switches with guards, a radio panel
    for x, y in ((-.05, -.392), (-.19, -.390), (-.66, -.357), (.68, -.355)):
        I.append(torus('vent', .043, .0075, at=(x, y, .797), rot=(82, 0, 0), mat=M['trim'], seg=24, seg2=8)); I.append(cyl('vd', .041, .02, at=(x, y - .006, .797), rot=(82, 0, 0), mat=M['dark'], seg=24)); I.append(ball('vh', .012, at=(x, y + .006, .797), mat=M['trim'], seg=12))
        for k in range(4): I.append(box('fin', (.076 if k in (1, 2) else .058, .012, .0035), at=(x, y + .005, .797 + (k - 1.5) * .017), rot=(25, 0, 0), mat=M['dash']))
    I.append(box('panel', (.29, .02, .085), at=(-.12, -.425, .692), rot=(-14, 0, 0), mat=M['trim'], bevel=.006))
    for k in range(5): x = -.225 + k * .0525; I.append(cyl('sw0', .0095, .01, at=(x, -.41, .692), rot=(76, 0, 0), mat=M['dark'], seg=12)); I.append(tube('sw', [(x, -.412, .692), (x, -.385, .702 if k % 2 else .684)], .0042, M['red'] if k == 4 else M['trim'], 8))
    I.append(box('box', (.36, .012, .012), at=(-.46, -.385, .835), mat=M['trim'], bevel=.005)); [I.append(cyl('bp', .009, .035, at=(-.46 + s * .165, -.398, .835), rot=(90, 0, 0), mat=M['trim'], seg=10)) for s in (-1, 1)]
    # gear lever and tall handbrake
    I.append(tube('hb', [(.06, -.12, .5), (.075, -.17, .66), (.08, -.2, .755)], .011, M['trim'], 10)); I.append(tube('hbg', [(.079, -.192, .725), (.082, -.215, .83)], .0165, M['leather'], 12)); I.append(tube('gl', [(-.04, -.15, .5), (-.02, -.2, .69)], .008, M['trim'], 10)); I.append(ball('gk', .025, at=(-.018, -.204, .705), mat=M['soft'], seg=18))
    # pillars, roof, cage, doors
    for s in (-1, 1):
        P = [(s * .80, -.86, .84), (s * .745, -.52, 1.10), (s * .655, -.13, 1.345)]
        for a, b in zip(P, P[1:]):
            d = Vector(b) - Vector(a); I.append(box('pil', (.062, .045, d.length + .03), at=(Vector(a) + Vector(b)) / 2, rot=[math.degrees(q) for q in d.to_track_quat('Z', 'Y').to_euler()], mat=M['liner'], bevel=.014))
        I.append(tube('cage', [(s * .70, -.42, .5), (s * .705, -.46, .86), (s * .66, -.32, 1.12), (s * .60, -.06, 1.31), (s * .58, .3, 1.33)], .017, M['cage'], 12)); I.append(tube('cross', [(s * .70, -.40, .60), (s * .73, .2, .84), (s * .72, .7, .9)], .016, M['cage'], 12))
        I.append(across('rail', [(-.9, 0), (-.9, .02), (.9, .02), (.9, 0)], [-.03, .03], M['liner'])); I[-1].location = (s * .655, .8, 1.335); I.append(box('door', (.05, 1.6, .36), at=(s * .80, -.02, .70), mat=M['dash'], bevel=.02)); I.append(box('dtopp', (.075, 1.6, .035), at=(s * .795, -.02, .888), mat=M['paint'], bevel=.013)); I.append(box('dsoft', (.02, .9, .16), at=(s * .772, .05, .74), mat=M['soft'], bevel=.01)); I.append(box('bpil', (.05, .09, .5), at=(s * .72, .62, 1.12), rot=(0, -s * 13, 0), mat=M['liner'], bevel=.012))
        # door mirrors
        I.append(box('mst', (.09, .03, .03), at=(s * .855, -.60, .915), mat=M['dark'], bevel=.008)); mm = ball('mir', .08, at=(s * .955, -.625, .965), scale=(1.12, .62, .74), mat=M['paint'], seg=24); apply(mm); t = box('c', (.4, .1, .4), at=(s * .955, -.548, .965), rot=(0, 0, s * 10)); apply(t); cut(mm, t); I.append(mm); I.append(box('mrim', (.158, .006, .102), at=(s * .955, -.600, .965), rot=(0, 0, s * 10), mat=M['dark'], bevel=.003))
    I.append(across('head', [(-.17, 1.352), (-.15, 1.335), (-.05, 1.33), (-.05, 1.385), (-.15, 1.385)], L(-.67, .67, 10), M['liner'], .03)); I.append(across('roof', [(-.1, 1.38), (1.3, 1.36), (1.3, 1.39), (-.1, 1.41)], L(-.68, .68, 6), M['liner'])); I.append(tube('cx', [(-.6, -.06, 1.31), (0, -.08, 1.325), (.6, -.06, 1.31)], .017, M['cage'], 12))
    for x in (.36, -.36): I.append(box('visor', (.36, .11, .014), at=(x, -.075, 1.322), rot=(-16, 0, 0), mat=M['liner'], bevel=.006))
    I.append(across('cowl', [(-.955, .815), (-.955, .84), (-.86, .846), (-.86, .81)], X, M['dark'], .06))
    # rear-view mirror: only its shell; the picture is added in the game
    I.append(tube('mstem', [(.0, -.20, 1.345), (.03, -.285, 1.318)], .008, M['dark'], 8)); I.append(box('mshell', (.272, .03, .084), at=(.04, -.318, 1.292), rot=(-10, 0, -20), mat=M['dark'], bevel=.013))
    # bonnet, wings and a scoop
    B = []
    def bon(y): t = (y + .92) / -1.12; return .842 - .035 * t - .085 * t ** 2.6
    V, F, nx, ny = [], [], 16, 10
    for j in range(ny + 1):
        y = lerp(-.92, -2.05, j / ny); w = lerp(.88, .80, (j / ny) ** 2)
        for i in range(nx + 1): u = i / nx * 2 - 1; z = bon(y) + .03 * (1 - u * u) + .045 * math.exp(-((abs(u) - .86) / .13) ** 2) * math.exp(-((y + 1.36) / .42) ** 2) - .06 * max(0, abs(u) - .93) / .07 - (.012 if .60 < abs(u) < .64 else 0); V.append((u * w, y, z))
    for j in range(ny):
        for i in range(nx): F.append((j * (nx + 1) + i, (j + 1) * (nx + 1) + i, (j + 1) * (nx + 1) + i + 1, j * (nx + 1) + i + 1))
    b = mesh('bonnet', V, F, mat=M['paint']); s = b.modifiers.new('ss', 'SUBSURF'); s.levels = s.render_levels = 1; apply(b); fixn(b)
    if sum(f.normal.z for f in b.data.polygons) < 0: b.data.flip_normals()
    B.append(b)
    for x in (-.115, .115): B.append(decal(b, M['stripe'], x - .065, x + .065, -.95, -2.04, off=.004))
    sc = box('scoop', (.32, .28, .044), at=(0, -1.34, .864), rot=(1.5, 0, 0), mat=M['paint'], bevel=.022); B += [sc, box('scin', (.27, .02, .024), at=(0, -1.205, .864), mat=M['dark'], bevel=.006)]
    for x in (-.52, .52): B += [cyl('pin', .02, .012, at=(x, -1.9, .80), mat=M['trim'], seg=14, bevel=.003)]
    body = split_mats(I + B, 'in', strength=.85, samples=24, dist=.45)
    for q in body: q.name = q.data.name = 'in_' + q.data.materials[q.data.polygons[0].material_index].name
    # steering wheel in its own axes, then the hands and sleeves
    S = [torus('rim', .176, .0165, mat=M['leather'], seg=48, seg2=10), cyl('hub', .043, .03, at=(0, 0, -.012), mat=M['dark'], bevel=.008, seg=28), cyl('badge', .026, .008, at=(0, 0, .006), mat=M['soft'], bevel=.003, seg=24), torus('br', .03, .003, at=(0, 0, .006), mat=M['trim'], seg=28, seg2=6), box('mark', (.022, .036, .0362), at=(0, .176, 0), mat=M['red'], bevel=.006)]
    for a in (0, 180, 270): c, s_ = math.cos(math.radians(a)), math.sin(math.radians(a)); S.append(box('spoke', (.125, .034, .007), at=(c * .10, s_ * .10, -.006), rot=(0, 0, a), mat=M['trim'], bevel=.003)); S += [cyl('hole', .0085, .009, at=(c * r, s_ * r, -.006), mat=M['dark'], seg=12) for r in (.075, .1, .125)]
    st = split_mats(S + [], 'steer', strength=.6, samples=16, dist=.1)
    for q in st: q.name = q.data.name = 'st_' + q.data.materials[q.data.polygons[0].material_index].name
    H = []
    for s, n in ((1, 'R'), (-1, 'L')): q = hand(s, M); H += split_mats([q], 'hand' + n, strength=.7, samples=16, dist=.05)
    sl = lathe('sleeve', [(.026, -.02), (.034, 0), (.036, .02), (.039, .10), (.046, .2), (.05, .30), (.05, .34)], mat=M['suit'], seg=20); band_ = lathe('sb', [(.0385, .055), (.0395, .056), (.0405, .08), (.0395, .081)], mat=M['stripe'], seg=20); arm = split_mats([sl, band_], 'arm', strength=.4, samples=12, dist=.1)
    # a duck for the dashboard
    D = [ball('dk', .03, at=(0, 0, .026), scale=(1, 1.25, .86), mat=M['duck'], seg=20), ball('dh', .0205, at=(0, -.018, .066), mat=M['duck'], seg=18), ball('tl', .012, at=(0, .036, .043), scale=(.8, 1.2, .9), rot=(35, 0, 0), mat=M['duck'], seg=12), ball('bk', .0095, at=(0, -.041, .063), scale=(1.15, 1.2, .5), mat=M['beak'], seg=12)] + [ball('ey', .0042, at=(x, -.033, .073), mat=M['dark'], seg=8) for x in (-.011, .011)] + [ball('wg', .015, at=(x, .004, .03), scale=(.45, 1.25, .8), mat=M['duck'], seg=12) for x in (-.028, .028)]
    dk = split_mats(D, 'duck', strength=.6, samples=16, dist=.05)
    W_ = [box('arm', (.40, .010, .008), at=(.2, 0, .012), mat=M['dark'], bevel=.002), box('blade', (.47, .007, .014), at=(.275, 0, .004), mat=M['dark'], bevel=.002), cyl('piv', .014, .02, at=(0, 0, .008), mat=M['dark'], seg=12)]; wp = join(W_, 'wiper')
    if PV:
        def grp(L, mx): [setattr(q, 'matrix_world', mx @ q.matrix_world) for q in L]
        T = math.radians(TILT); mw = Matrix.Translation(WC) @ Matrix(((-1, 0, 0, 0), (0, -math.sin(T), math.cos(T), 0), (0, math.cos(T), math.sin(T), 0), (0, 0, 0, 1)))
        grp(st + H, mw); grp(dk, Matrix.Translation((-.16, -.56, .882))); [setattr(q, 'hide_render', True) for q in arm + [wp]]
        preview(OUT + 'ck.png', eye=(.36, .44, 1.15), look=(.30, -1.5, .97), size=(960, 540), samples=16); preview(OUT + 'ck2.png', eye=(-.5, .9, 1.25), look=(.3, -.6, .9), size=(960, 540), samples=12)
        preview(OUT + 'ck3.png', eye=(.36 + .3, .1, 1.05), look=(.52, -.29, .87), size=(640, 400), samples=12)
        grp(st + H, mw.inverted()); grp(dk, Matrix.Translation((-.16, -.56, .882)).inverted())
    for q in bpy.context.scene.objects:
        while q.type == 'MESH' and q.data.uv_layers: q.data.uv_layers.remove(q.data.uv_layers[0])
    export('racer/cockpit.glb')
if 'props' in A: props()
if 'cockpit' in A: cockpit()
for n, f in (('hatch', hatch), ('coupe', coupe), ('truck', truck)):
    if n in A or 'car' in A: f()
