"""Flip Kitchen: a plasticine kitchen. Everything is soft and rounded, a bit lumpy, like it was made by thumbs. +y is away from the player."""
import sys, math, random; sys.path.insert(0, 'tools'); from bl import *
import numpy as np
random.seed(4)
def clay(o, amt=.012, f=3.1, sub=0):
    if sub: m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = sub
    apply(o); 
    for v in o.data.vertices: p = v.co; q = math.sin(p.x*f*2.1+p.y*3.7*f)+math.sin(p.y*f*1.7+p.z*f*2.9+1.3)+math.sin(p.z*f*2.3+p.x*f*3.1+4.); v.co = p + v.normal*amt*q
    for p in o.data.polygons: p.use_smooth = True
    return o
def cap(name, a, b, r, m, r2=None): # a sausage between two points
    a, b = Vector(a), Vector(b); d = b-a; r2 = r if r2 is None else r2; prof = [(0, -r)] + [(r*math.cos(t), r*math.sin(t)) for t in (-1.1, -.7, -.35, 0)] + [(r2*math.cos(t), d.length + r2*math.sin(t)) for t in (0, .35, .7, 1.1)] + [(0, d.length + r2)]
    o = lathe(name, prof, mat=m, seg=18); o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); o.location = a; return o
_join = join
def join(objs, name): # with the turn and size baked in, so the game can animate from zero
    o = _join(objs, name); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); return o
which = sys.argv[1:] or ['props', 'room', 'crew', 'food']
if 'props' in which:
    reset(); iron = mat('iron', '#2c3038', rough=.42, metal=.55); steel = mat('steel', '#cfd6dc', rough=.3, metal=.9); wood = mat('wood', '#c8783a', rough=.55); red = mat('enamel', '#f0503a', rough=.35, coat=.6); cream = mat('cream', '#fff1d6', rough=.5, coat=.3); dark = mat('dark', '#30242c', rough=.7); brass = mat('knob', '#ffc83a', rough=.35, coat=.5); mit = mat('mitt', '#ffffff', rough=.9)
    # pan: inner floor at z=0, radius .5; handle runs towards −y (the player)
    pan = lathe('pan', [(0, -.035), (.47, -.035), (.535, -.01), (.60, .105), (.625, .115), (.632, .098), (.60, .02), (.52, -.06), (.48, -.075), (0, -.075)], mat=iron, seg=56); 
    h1 = box('neck', (.09, .24, .035), at=(0, -.70, .075), rot=(-10, 0, 0), mat=steel, bevel=.015); h2 = cap('grip', (0, -.80, .085), (0, -1.38, .17), .052, wood, .062); h3 = torus('hook', .035, .012, at=(0, -1.47, .185), mat=steel, seg=16, seg2=8)
    for x in (-.03, .03): ball('rv%g' % x, .014, at=(x, -.585, .075), mat=steel, seg=10)
    m1 = clay(ball('palm', .13, at=(.0, -1.12, .10), scale=(1.15, 1.35, .85), mat=mit)); m2 = cap('thumb', (.10, -1.13, .16), (-.02, -.96, .22), .048, mit); m3 = cap('cuff', (0, -1.30, .07), (0, -1.55, .02), .125, mit, .15); fs = [cap('f%d' % i, (-.13, -1.0-.085*i, .09), (.03, -1.0-.085*i, .215), .045, mit) for i in range(3)]
    root = bpy.data.objects.new('panroot', None); bpy.context.collection.objects.link(root); export('chef/pan.glb')
    preview('/home/claude/qa/work/papkit/c1.png', (1.6, -2.4, 1.6), (0, -.4, 0), (420, 320), 8)
    # station: a chunky stove with a burner, a plate shelf on its right
    reset(); red = mat('enamel', '#ffffff', rough=.35, coat=.6); cream = mat('cream', '#fff1d6', rough=.5, coat=.3); dark = mat('dark', '#30242c', rough=.7); steel = mat('steel', '#cfd6dc', rough=.3, metal=.9); brass = mat('knob', '#ffc83a', rough=.35, coat=.5); cloth = mat('cloth', '#fff8ec', rough=.95)
    b = box('body', (1.7, 1.45, 1.0), at=(0, 0, -.62), mat=red, bevel=.12); t = box('top', (1.76, 1.5, .10), at=(0, 0, -.12), mat=cream, bevel=.045); hob = cyl('hob', .56, .05, at=(0, 0, -.06), mat=dark, bevel=.02, seg=40); r1 = torus('grate', .40, .025, at=(0, 0, -.02), mat=dark, seg=32, seg2=8)
    for i in range(6): a = i/6*math.tau; box('bar%d' % i, (.26, .035, .035), at=(math.cos(a)*.36, math.sin(a)*.36, .0), rot=(0, 0, math.degrees(a)), mat=dark, bevel=.012)
    for i in range(3): k = cyl('kn%d' % i, .085, .09, at=(-.5+i*.27, -.76, -.33), rot=(90, 0, 0), mat=brass, bevel=.025, seg=20); box('kt%d' % i, (.022, .03, .09), at=(-.5+i*.27, -.815, -.32), rot=(0, 20*i, 0), mat=cream, bevel=.008)
    box('oven', (1.1, .05, .42), at=(-.1, -.74, -.76), mat=dark, bevel=.05); cap('rail', (-.55, -.82, -.50), (.35, -.82, -.50), .03, steel)
    export('chef/stove.glb')
    reset(); por = mat('porcelain', '#fffaf0', rough=.22, coat=.8); rim = mat('rim', '#ffffff', rough=.3, coat=.8); wd = mat('wood', '#c8783a', rough=.55)
    lathe('plate', [(0, 0), (.26, 0), (.30, .015), (.36, .03), (.52, .075), (.535, .09), (.52, .10), (.36, .055), (.30, .042), (0, .035)], mat=por, seg=48); torus('band', .475, .012, at=(0, 0, .082), mat=rim, seg=48, seg2=6); cyl('board', .62, .07, at=(0, 0, -.04), mat=wd, bevel=.025, seg=40); export('chef/plate.glb')
if 'room' in which:
    reset(); wall = mat('wall', '#2f9a94', rough=.9); tile = mat('tile', '#ffe9c8', rough=.35, coat=.5); tile2 = mat('tile2', '#ff9a5a', rough=.35, coat=.5); wood = mat('wood', '#c07038', rough=.6); wl = mat('woodl', '#e8a860', rough=.6); red = mat('red', '#e8462f', rough=.4, coat=.5); yel = mat('yel', '#ffc234', rough=.45, coat=.4); grn = mat('grn', '#5fae48', rough=.7); cream = mat('cream', '#fff3dc', rough=.6); steel = mat('steel', '#d4a860', rough=.3, metal=.9); blue = mat('blue', '#3a7ad0', rough=.4, coat=.5); pink = mat('pink', '#ff8aa0', rough=.5); dk = mat('dk', '#4a2a38', rough=.7)
    O = []
    O.append(box('wallL', (9.0, .3, 6.2), at=(-6.3, 3.0, 1.4), mat=wall, bevel=.05)); O.append(box('wallR', (9.0, .3, 6.2), at=(6.3, 3.0, 1.4), mat=wall, bevel=.05)); O.append(box('wallT', (4, .3, 1.5), at=(0, 3.0, 3.85), mat=wall, bevel=.05)); O.append(box('wallB', (4, .3, 2.6), at=(0, 3.0, -.45), mat=wall, bevel=.05))
    for i in range(-15, 16): 
        for j in range(3): O.append(box('t%d_%d' % (i, j), (.52, .12, .36), at=(i*.56+(.28 if j % 2 else 0), 2.86, -.15+j*.40), rot=(0, random.uniform(-1.5, 1.5), 0), mat=tile2 if (i*2+j*3) % 7 == 0 else tile, bevel=.05))
    # window with bars, sill, curtains
    for x in (-1.75, 1.75, 0): O.append(cap('wb%g' % x, (x, 2.9, .9), (x, 2.9, 3.1), .08 if x else .05, cream))
    for z in (.9, 3.1, 2.0): O.append(cap('wh%g' % z, (-1.8, 2.9, z), (1.8, 2.9, z), .08 if z != 2 else .05, cream))
    O.append(box('sill', (4.1, .5, .12), at=(0, 2.75, .82), mat=wl, bevel=.05))
    for s in (-1, 1):
        for k in range(4): O.append(clay(cap('cu%d%d' % (s, k), (s*(1.15+k*.24), 2.66, 1.35+.12*k), (s*(1.0+k*.27), 2.66, 3.2), .17, red if k % 2 else cream, .14), .01))
    O.append(cap('rod', (-2.3, 2.66, 3.28), (2.3, 2.66, 3.28), .05, steel))
    # shelves with jars, pots, plants
    for x, z in ((-3.9, 1.6), (-3.9, 2.75), (3.9, 1.6), (3.9, 2.75)):
        O.append(box('sh%g%g' % (x, z), (2.5, .6, .12), at=(x, 2.6, z), rot=(0, random.uniform(-1.2, 1.2), 0), mat=wl, bevel=.05))
        px = x-1.0
        while px < x+1.0:
            m = random.choice([red, yel, blue, cream, pink, grn]); r = random.uniform(.13, .2); h = random.uniform(.25, .5); O.append(clay(lathe('jar%g%g' % (px, z), [(0, 0), (r*.9, 0), (r, .05), (r, h-.05), (r*.8, h), (0, h)], at=(px, 2.6, z+.06), mat=m, seg=20), .006, 5)); O.append(cyl('lid%g%g' % (px, z), r*.85, .07, at=(px, 2.6, z+h+.09), mat=wood, bevel=.02, seg=18)); px += r*2+.12
    # hanging utensils + pans
    O.append(cap('rail', (-3.0, 2.62, 1.18), (-1.95, 2.62, 1.18), .025, steel)); O.append(cap('rail2', (1.95, 2.62, 1.18), (3.0, 2.62, 1.18), .025, steel))
    for i, x in enumerate((-2.85, -2.5, -2.15, 2.1, 2.45, 2.8)): O.append(cap('ut%d' % i, (x, 2.58, 1.14), (x, 2.58, .72), .022, wood)); O.append(ball('uh%d' % i, .11, at=(x, 2.58, .62), scale=(1, .35, 1.2), mat=[red, steel, yel][i % 3], seg=16))
    # back counter
    O.append(box('counter', (17, 1.1, .16), at=(0, 2.35, -.62), mat=wl, bevel=.05)); O.append(box('cab', (17, .9, 1.2), at=(0, 2.45, -1.3), mat=red, bevel=.05))
    for i in range(-7, 8): O.append(box('dr%d' % i, (.98, .06, .85), at=(i*1.12, 1.98, -1.28), mat=cream, bevel=.06)); O.append(ball('dk%d' % i, .055, at=(i*1.12+.33, 1.9, -1.2), mat=steel, seg=12))
    # plant pots on the sill, a fruit bowl, bread, bottles
    for x, m in ((-1.3, yel), (1.25, blue)):
        O.append(lathe('pot%g' % x, [(0, 0), (.13, 0), (.19, .28), (.21, .28), (.21, .34), (0, .32)], at=(x, 2.72, .88), mat=m, seg=20))
        for k in range(9): a = k*2.4; O.append(ball('lf%g%d' % (x, k), .1, at=(x+math.cos(a)*.13, 2.72+math.sin(a)*.1, 1.33+.05*(k % 3)), scale=(1, .8, 1.1), mat=grn, seg=12))
    O.append(lathe('bowl', [(0, 0), (.16, 0), (.4, .2), (.43, .22), (.36, .16), (.12, .04), (0, .04)], at=(-2.7, 2.2, -.53), mat=blue, seg=28))
    for k, (dx, dy, m) in enumerate(((-.14, 0, red), (.13, .05, yel), (0, -.12, grn), (0, .1, red))): O.append(clay(ball('fr%d' % k, .15, at=(-2.7+dx, 2.2+dy, -.30+.05*(k == 3)), mat=m, seg=16), .004))
    for k, (x, m) in enumerate(((2.35, grn), (2.62, red), (2.95, yel))): O.append(clay(lathe('bot%d' % k, [(0, 0), (.12, 0), (.13, .05), (.13, .38), (.05, .52), (.05, .66), (0, .67)], at=(x, 2.3, -.54), mat=m, seg=18), .004))
    for o in O:
        for m in o.modifiers:
            if m.type == 'BEVEL': m.segments = 1 if o.name[0] == 't' else 2
    ao(O, strength=.85, samples=10, dist=.8); 
    by = {}
    for o in O: by.setdefault(o.data.materials[0].name, []).append(o)
    J = [join(l, 'room_'+k) for k, l in by.items()]
    export('chef/room.glb'); preview('/home/claude/qa/work/papkit/c2.png', (0, -5, 1.8), (0, 2.5, 1.0), (640, 360), 8)
if 'crew' in which:
    reset(); skin = mat('skin', '#ffb48a', rough=.75); white = mat('white', '#fff8ee', rough=.85); red = mat('red', '#f0453a', rough=.6); hair = mat('hair', '#5a3020', rough=.8); eye = mat('eye', '#ffffff', rough=.2, coat=.8); pup = mat('pup', '#1c1018', rough=.15, coat=1); nose = mat('nose', '#ff8f78', rough=.6); mou = mat('mouth', '#8a2030', rough=.5)
    def grp(name, objs, at): o = join(objs, name); m = Matrix.Translation(-Vector(at)); o.data.transform(m); o.location = Vector(o.location)+Vector(at); bpy.context.view_layer.update(); return o
    body = [clay(lathe('torso', [(0, -.9), (.62, -.9), (.72, -.5), (.66, 0), (.42, .38), (.18, .5), (0, .5)], mat=white), .012)] + [ball('bt%d%d' % (i, s), .045, at=(s*.16, -.66+abs(i-1)*.02, -.35+i*.24), mat=red, seg=10) for i in range(3) for s in (-1, 1)] + [clay(torus('scarf', .27, .09, at=(0, 0, .42), rot=(8, 0, 0), mat=red, seg=24, seg2=10), .01), clay(cap('sk', (.05, -.3, .38), (.15, -.42, .12), .07, red), .008)]
    apply(body[0]); b = join(body, 'body')
    hd = [clay(ball('skull', .42, at=(0, 0, .88), scale=(1.05, .95, 1), mat=skin, seg=28), .01), clay(ball('no', .13, at=(0, -.44, .83), scale=(1.1, 1, .95), mat=nose, seg=16), .004)] + [clay(ball('ear%d' % s, .1, at=(s*.43, 0, .86), scale=(.5, .9, 1.1), mat=skin, seg=12), .003) for s in (-1, 1)] + [clay(cap('mus%d' % s, (s*.05, -.42, .71), (s*.33, -.33, .69), .085, hair, .045), .008) for s in (-1, 1)] + [clay(ball('ck%d' % s, .1, at=(s*.27, -.33, .79), scale=(1, .4, .8), mat=nose, seg=12), .002) for s in (-1, 1)]
    hat = [clay(lathe('hb', [(.40, 1.12), (.43, 1.12), (.42, 1.36), (.36, 1.36)], mat=white, seg=28), .006)] + [clay(ball('hp%d' % i, .27, at=(math.cos(i*1.257)*.24, math.sin(i*1.257)*.24, 1.5), scale=(1, 1, .82), mat=white, seg=18), .01) for i in range(5)] + [clay(ball('hpt', .3, at=(0, 0, 1.62), scale=(1, 1, .7), mat=white, seg=18), .01)]
    for o in hd + hat: apply(o)
    grp('head', hd + hat, (0, 0, .5))
    for s, n in ((-1, 'l'), (1, 'r')):
        o = ball('eye_'+n, .085, at=(s*.15, -.365, .97), scale=(1, .6, 1.15), mat=eye, seg=16); p = ball('pup_'+n, .042, at=(s*.145, -.415, .965), scale=(1, .55, 1.1), mat=pup, seg=12); br = cap('brow_'+n, (s*.07, -.40, 1.10), (s*.25, -.35, 1.11), .032, hair, .02)
        arm = [clay(cap('a1', (s*.5, 0, .16), (s*.86, -.12, -.28), .15, white, .13), .008), clay(ball('hand', .14, at=(s*.90, -.17, -.42), mat=skin, seg=16), .006), cap('th', (s*.86, -.26, -.42), (s*.78, -.32, -.36), .045, skin)]
        for a in arm: apply(a)
        grp('arm_'+n, arm, (s*.5, 0, .16))
    ball('mouth', .09, at=(0, -.385, .61), scale=(1, .4, .7), mat=mou, seg=14); export('chef/chef.glb'); preview('/home/claude/qa/work/papkit/c3.png', (1.2, -4, .9), (0, 0, .4), (360, 360), 8)
    reset(); fur = mat('fur', '#ff9a3c', rough=.85); fur2 = mat('fur2', '#fff0d8', rough=.85); st = mat('stripe', '#d8641e', rough=.85); pup = mat('pup', '#1c1018', rough=.15, coat=1); eye = mat('eye', '#c8f07a', rough=.2, coat=.8); pink = mat('pink', '#ff7a90', rough=.6)
    B = [clay(lathe('b', [(0, 0), (.32, 0), (.38, .12), (.34, .36), (.2, .58), (0, .62)], mat=fur, seg=24), .01), clay(ball('bel', .2, at=(0, -.22, .26), scale=(1, .7, 1.2), mat=fur2, seg=16), .005)] + [clay(ball('pw%d' % s, .09, at=(s*.15, -.33, .06), scale=(1, 1.3, .7), mat=fur2, seg=12), .003) for s in (-1, 1)] + [torus('st%d' % i, .33-.05*i, .022, at=(0, .03, .3+.12*i), mat=st, seg=24, seg2=6) for i in range(2)]
    [apply(o) for o in B]; join(B, 'cat')
    H = [clay(ball('h', .27, at=(0, -.05, .8), scale=(1.12, .95, .92), mat=fur, seg=22), .007), clay(ball('mz', .11, at=(0, -.28, .73), scale=(1.3, .7, .8), mat=fur2, seg=14), .003), ball('ns', .032, at=(0, -.37, .77), mat=pink, seg=10)] + [lathe('er%d' % s, [(0, .24), (.05, .16), (.11, 0), (0, -.02)], at=(s*.17, -.03, .98), rot=(0, s*18, 0), mat=fur, seg=12) for s in (-1, 1)] + [cap('wh%d%d' % (s, i), (s*.12, -.33, .72+.03*i), (s*.36, -.32, .70+.07*i), .006, fur2) for s in (-1, 1) for i in range(2)]
    [apply(o) for o in H]; o = join(H, 'cathead'); o.data.transform(Matrix.Translation((0, 0, -.6))); o.location.z += .6
    for s, n in ((-1, 'l'), (1, 'r')): ball('ceye_'+n, .06, at=(s*.11, -.285, .85), scale=(1, .5, 1.1), mat=eye, seg=14); ball('cpup_'+n, .03, at=(s*.11, -.315, .85), scale=(.6, .5, 1.3), mat=pup, seg=10)
    ta = [cap('t%d' % i, (.3+.1*math.sin(i*.7), .12, .08+i*.12), (.3+.1*math.sin((i+1)*.7), .12, .08+(i+1)*.12), .06, st if i % 2 else fur) for i in range(5)]; [apply(o) for o in ta]; o = join(ta, 'tail'); o.data.transform(Matrix.Translation((-.3, -.12, -.08))); o.location += Vector((.3, .12, .08)); export('chef/cat.glb')
    preview('/home/claude/qa/work/papkit/c4.png', (.8, -2.4, 1), (0, 0, .5), (360, 360), 8)
    reset(); en = mat('shade', '#ffc83a', rough=.35, coat=.6); inn = mat('inner', '#fff0c8', emit=1.4); bl = mat('bulb', '#ffe8b0', emit=7); dk = mat('dk', '#4a2a38', rough=.7); lathe('shade', [(.55, -.32), (.57, -.31), (.40, -.04), (.14, .12), (.08, .2), (0, .2)], mat=en, seg=36); lathe('in', [(.54, -.31), (.38, -.05), (0, .06)], mat=inn, seg=36); ball('bulb', .13, at=(0, 0, -.2), mat=bl, seg=16); cap('cord', (0, 0, .2), (0, 0, 3), .018, dk); export('chef/lamp.glb')
if 'food' in which:
    reset(); car = mat('carrot', '#ff7a1e', rough=.45, coat=.3); car2 = mat('carrot2', '#ffa448', rough=.45); gr = mat('broc', '#3f9a3a', rough=.8); gr2 = mat('stalk', '#a8d070', rough=.6); pep = mat('pepper', '#f0302a', rough=.25, coat=.7); mus = mat('mush', '#fff0dc', rough=.6); mus2 = mat('mush2', '#c89060', rough=.6); fi = mat('fish', '#4aa8e8', rough=.3, coat=.7); fi2 = mat('fish2', '#ffe0b0', rough=.4, coat=.4); ey = mat('eye', '#ffffff', rough=.2); pu = mat('pup', '#1c1018', rough=.2); st = mat('steak', '#d84a48', rough=.45, coat=.4); fat = mat('fat', '#ffe8d8', rough=.5); bone = mat('bone', '#fff6e4', rough=.5)
    def one(n, l): [apply(o) for o in l]; return join(l, n)
    one('carrot', [clay(cyl('c', .13, .07, mat=car, bevel=.025, seg=22), .003, 8), cyl('ci', .06, .074, mat=car2, bevel=.01, seg=14)])
    one('broccoli', [cap('s', (0, 0, -.1), (0, 0, .02), .04, gr2, .055)] + [clay(ball('b%d' % i, .062, at=(math.cos(i*1.26)*.065, math.sin(i*1.26)*.065, .06), mat=gr, seg=12), .006, 14) for i in range(5)] + [clay(ball('bt', .07, at=(0, 0, .1), mat=gr, seg=12), .006, 14)])
    one('pepper', [clay(torus('p', .1, .042, mat=pep, seg=28, seg2=10), .012, 5)]); one('mushroom', [lathe('m', [(0, .11), (.07, .1), (.12, .04), (.12, .005), (.09, -.005), (0, 0)], mat=mus2, seg=20), cap('ms', (0, 0, -.09), (0, 0, .01), .04, mus, .035)])
    f = clay(ball('fb', .2, scale=(.62, 1.65, .30), mat=fi, seg=22), .004); one('fish', [f, clay(ball('fbel', .17, at=(0, .02, -.02), scale=(.6, 1.5, .28), mat=fi2, seg=16), .002), extrude('ft', [(-.02, 0), (.02, 0), (.16, -.2), (0, -.14), (-.16, -.2)], .035, at=(0, -.29, -.018), mat=fi, bevel=.012)] + [ball('fe%d' % s, .035, at=(s*.055, .21, .035), mat=ey, seg=12) for s in (-1, 1)] + [ball('fp%d' % s, .017, at=(s*.066, .22, .062), mat=pu, seg=8) for s in (-1, 1)])
    pts = [(math.cos(a)*(.34+.05*math.sin(a*2+.5)+.03*math.sin(a*3)), math.sin(a)*(.25+.04*math.cos(a*2))) for a in [i/28*math.tau for i in range(28)]]; one('steak', [clay(extrude('sf', [(x*1.07, y*1.08) for x, y in pts], .075, at=(0, 0, -.0375), mat=fat, bevel=.03), .002), extrude('sm', pts, .085, at=(0, 0, -.0425), mat=st, bevel=.025), clay(cap('sb', (-.05, .02, 0), (.12, .08, 0), .045, bone), .002)])
    export('chef/food.glb')
