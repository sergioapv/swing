"""Paper Planes: hero props. Forward is +y here (= -z in the game). The paper look itself (fibres, creases, light through the sheet) is a shader in the game."""
import sys, math; sys.path.insert(0, 'tools'); from bl import *
def flat(o):
    for p in o.data.polygons: p.use_smooth = False
    return o
def sheet(name, V, F, m): return flat(mesh(name, V, F, mat=m, smooth=False))
# ---- the plane: a real dart, folded layers and all
reset(); w = mat('white', '#fbf6ea', rough=.95); s = mat('stripe', '#f0563a', rough=.95); b = mat('blue', '#2f7fc8', rough=.95); u = mat('under', '#dfe8ee', rough=.95)
N = (0, 1.75, .02)
for k in (-1, 1):
    K, I, W, L = (0, -1.35, -.46), (k*.075, -1.35, .06), (k*1.12, -1.35, .25), (k*1.20, -1.35, .52)
    on = lambda A, B, t, dz=0: (A[0]+(B[0]-A[0])*t, A[1]+(B[1]-A[1])*t, A[2]+(B[2]-A[2])*t+dz)
    n = 'r' if k > 0 else 'l'
    sheet('keel_'+n, [N, K, I], [(0, 1, 2)], u); sheet('wing_'+n, [N, I, W], [(0, 1, 2)], w)
    sheet('fold1_'+n, [N, on(N, I, .62, .012), on(N, W, .62, .014)], [(0, 1, 2)], w); sheet('fold2_'+n, [N, on(N, I, .33, .022), on(N, W, .33, .024)], [(0, 1, 2)], s)
    sheet('stripe_'+n, [on(I, W, .62, .012), on(I, W, .80, .012), on(on(N, W, .5), on(N, I, .5), .2, .016), on(on(N, W, .5), on(N, I, .5), .4, .016)], [(0, 1, 2, 3)], b)
    sheet('winglet_'+n, [on(N, W, .45), W, L], [(0, 1, 2)], s)
export('paper/plane.glb'); 
# ---- origami crane
reset(); a = mat('body', '#ffffff', rough=.95); B = mat('wing', '#ffffff', rough=.95)
T, F, R, D = (0, 0, .24), (0, .46, .02), (0, -.46, .02), (0, 0, -.26)
for k in (-1, 1):
    S = (k*.15, 0, -.02); n = 'r' if k > 0 else 'l'
    sheet('body_'+n, [T, F, R, D, S], [(0, 1, 4), (0, 4, 2), (3, 4, 1), (3, 2, 4)], a)
    sheet('neck_'+n, [(0, .18, .12), (0, .42, -.08), (0, 1.12, .82), (k*.085, .34, .03)], [(0, 3, 2), (3, 1, 2)], a)
    sheet('head_'+n, [(0, 1.12, .82), (0, 1.50, .60), (k*.05, 1.10, .72), (0, 1.02, .70)], [(0, 2, 1), (1, 2, 3)], a)
    sheet('tail_'+n, [(0, -.18, .12), (0, -.42, -.08), (0, -1.35, .78), (k*.08, -.34, .03)], [(0, 3, 2), (3, 1, 2)], a)
    r1, r2, m1, tip, m0 = (k*.03, .36, .10), (k*.03, -.36, .10), (k*.78, .16, .24), (k*1.62, -.30, .30), (k*.72, -.34, .20)
    sheet('wing_'+n, [r1, r2, m1, tip, m0, (k*.05, 0, .20)], [(5, 0, 2), (5, 2, 4), (5, 4, 1), (2, 3, 4)], B)
export('paper/crane.glb')
# ---- boat
reset(); h = mat('hull', '#fff4e0', rough=.95); c = mat('hull2', '#ffd9c8', rough=.95)
for k in (-1, 1):
    sheet('side%d' % k, [(0, -2.2, 1.1), (0, 2.2, 1.1), (0, 1.1, -.1), (0, -1.1, -.1), (k*.72, 0, .75), (k*.4, 0, -.1)], [(0, 5, 4), (0, 3, 5), (1, 4, 5), (1, 5, 2)], h if k > 0 else c); sheet('sail%d' % k, [(0, -1.0, .5), (0, 1.0, .5), (0, 0, 2.1), (k*.34, 0, .55)], [(0, 3, 2), (3, 1, 2)], c if k > 0 else h)
export('paper/boat.glb')
# ---- scissors: two halves around a screw at the origin, blades along +y
reset(); st = mat('steel', '#dfe6ee', rough=.22, metal=.95); red = mat('grip', '#ff3f34', rough=.32, coat=.7); br = mat('brass', '#e8b04a', rough=.3, metal=1)
for n, k in (('half_a', 1), ('half_b', -1)):
    bl = extrude('blade'+n, [(-.42, -.7), (.34, -.7), (.42, .4), (.30, 2.6), (.02, 4.9), (-.06, 4.9), (-.12, 2.2), (-.34, .3)], .12, at=(0, 0, .02 if k > 0 else -.14), mat=st, bevel=.035); g = extrude('stem'+n, [(-.36, -2.0), (-.02, -2.1), (.32, -.5), (-.40, -.5)], .26, at=(0, 0, -.07 if k > 0 else -.19), mat=red, bevel=.08)
    ring = torus('ring'+n, .82, .19, at=(-.62, -2.75, .06 if k > 0 else -.06), mat=red, seg=28, seg2=10); ring.scale = (.92, 1.2, 1); o = join([bl, g, ring], n)
    if k < 0: o.data.transform(Matrix.Diagonal((-1, 1, 1, 1))); o.data.flip_normals()
cyl('screw', .2, .42, mat=br, bevel=.05, seg=20); export('paper/scissors.glb')
for o in bpy.data.objects:
    if o.name.startswith('half'): o.rotation_euler[2] = .35 * (1 if o.name.endswith('b') else -1)
preview('/home/claude/qa/work/papkit/sc.png', (3, -4, 12), (0, 1, 0), (420, 420), 8)
# ---- the desk lamp at the end of the book
reset(); en = mat('enamel', '#e8452f', rough=.28, coat=.8); cr = mat('brassL', '#e8b860', rough=.25, metal=1); bulb = mat('bulb', '#ffe2a0', emit=9); inn = mat('inner', '#fff0cc', emit=1.6)
lathe('base', [(0, 0), (2.3, 0), (2.4, .16), (2.25, .4), (.7, .62), (.35, .95), (0, 1.0)], mat=en)
def rod(nm, p, q, r, m): v = Vector(q) - Vector(p); o = cyl(nm, r, v.length, mat=m, seg=16); o.location = (Vector(p) + Vector(q)) / 2; o.rotation_euler = v.to_track_quat('Z', 'Y').to_euler(); return o
P0, P1, P2 = (0, 0, .9), (0, 2.4, 5.4), (0, -1.6, 9.2)
for dx in (-.22, .22): rod('arm%g' % dx, (dx, *P0[1:]), (dx, *P1[1:]), .09, cr); rod('fore%g' % dx, (dx, *P1[1:]), (dx, *P2[1:]), .09, cr)
for p in (P0, P1, P2): cyl('j%g' % p[2], .36, .75, at=p, rot=(0, 90, 0), mat=en, bevel=.06, seg=20)
sh = lathe('shade', [(1.95, -2.5), (2.05, -2.5), (1.75, -1.4), (.95, -.35), (.5, .05), (.42, .5), (0, .55)], at=P2, rot=(-24, 0, 0), mat=en); si = lathe('shade_in', [(1.93, -2.48), (1.65, -1.4), (.85, -.4), (0, -.1)], at=P2, rot=(-24, 0, 0), mat=inn); ball('bulb', .62, at=(0, -2.15, 7.9), mat=bulb, seg=16)
export('paper/lamp.glb'); preview('/home/claude/qa/work/papkit/lamp.png', (13, -14, 7), (0, 0, 4.8), (420, 420), 8)
# ---- the stack of books you throw from (top at z=0)
reset(); pg = mat('pages', '#f6ead0', rough=.95); z = 0
for i, (c, W, D, H, r, dx) in enumerate([('#d8443a', 15, 11, 3.2, 5, 0), ('#2f6fa8', 17, 12.5, 4.2, -7, .6), ('#e8a838', 16, 12, 3.4, 3, -.5), ('#3a8a6a', 19, 14, 5, -2, .3), ('#8a4a8a', 21, 15, 40, 4, 0)]):
    m = mat('cover%d' % i, c, rough=.6); z -= H; rr = (0, 0, r)
    box('p%d' % i, (W-.7, D-.6, H-.5), at=(dx+.1, 0, z+H/2), rot=rr, mat=pg); 
    for q in (.15, H-.15): box('c%d%g' % (i, q), (W, D, .3), at=(dx, 0, z+q), rot=rr, mat=m, bevel=.08)
    a = math.radians(r); box('s%d' % i, (.35, D, H), at=(dx-math.cos(a)*W/2, -math.sin(a)*W/2, z+H/2), rot=rr, mat=m, bevel=.1)
export('paper/books.glb')
