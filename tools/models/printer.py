"""Print Rush: an open 3D printer (the bed sinks, the head moves) and a bright maker lab.  python3 tools/models/printer.py [preview]
Game axes through G(x, y up, z towards the viewer). The printing plane is y = 0."""
import sys, random; sys.path.insert(0, 'tools'); from bl import *
PRE = 'preview' in sys.argv; W = '/home/claude/qa/work/workshop/'; random.seed(7)
G = lambda x, y, z: (x, -z, y)
def bx(n, s, at, m, b=.03, rot=(0, 0, 0)): return box(n, (s[0], s[2], s[1]), G(*at), rot, m, b)
def cx(n, r, h, at, m, b=.0, seg=32, r2=None): return cyl(n, r, h, G(*at), (0, 90, 0), m, b, seg, r2)
def cy(n, r, h, at, m, b=.0, seg=32, r2=None): return cyl(n, r, h, G(*at), (0, 0, 0), m, b, seg, r2)
def cz(n, r, h, at, m, b=.0, seg=32, r2=None): return cyl(n, r, h, G(*at), (90, 0, 0), m, b, seg, r2)
def origin(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.context.scene.cursor.location = (0, 0, 0); bpy.ops.object.origin_set(type='ORIGIN_CURSOR'); return o
def beam(n, s, at, m):                                       # aluminium extrusion: a bar with a dark slot on every side
    ax = max(range(3), key=lambda i: s[i]); o = [bx(n, s, at, m, .025)]; k = [i for i in range(3) if i != ax]
    for i in k:
        t = list(s); t[i] = s[i] + .012; j = [q for q in k if q != i][0]; t[j] = s[j] * .22; o.append(bx(n + 's', t, at, SLOT, 0))
    return o
def make_printer():
    global SLOT
    reset(); SLOT = mat('slot', '#15181c', rough=.6); alu = mat('alu', '#c4cad0', rough=.32, metal=1); blk = mat('black', '#1d2126', rough=.42, coat=.3); wht = mat('white', '#f2f4f6', rough=.35, coat=.5); org = mat('orange', '#ff6a1a', rough=.35, coat=.5); steel = mat('steel', '#dde2e6', rough=.18, metal=1); brass = mat('brass', '#e0aa4c', rough=.22, metal=1); teal = mat('teal', '#12a5a0', rough=.35, coat=.5); red = mat('red', '#e03a2a', rough=.4); fil = mat('filament', '#ffffff', rough=.3, coat=.4); led = mat('led', '#ffffff', emit=4); scr = mat('screen', '#0a1420', rough=.15); gum = mat('rubber', '#101214', rough=.9)
    S = []; H = 1.95; X, ZB, ZF = 3.25, -2.7, 2.35
    for x in (-X, X):
        for z in (ZB, ZF): S += beam('post', (.34, 6.0, .34), (x, -1.05, z), alu)
        S += beam('rail', (.34, .34, ZF - ZB - .34), (x, H - .17, (ZB + ZF) / 2), alu); S += [bx('lin', (.12, .1, ZF - ZB - .6), (x * .955, H - .39, (ZB + ZF) / 2), steel, .01)]
        S += [bx('corner', (.46, .46, .46), (x, H - .17, z), org, .06) for z in (ZB, ZF)]
        S += [bx('side', (.08, 3.1, ZF - ZB - .3), (x * 1.0, -2.35, (ZB + ZF) / 2), blk, .02)]
        S += [cy('pul', .15, .14, (x * .9, H + .06, z * .94), steel, .02, 24) for z in (ZB, ZF)]
    S += beam('back', (2 * X - .34, .34, .34), (0, H - .17, ZB), alu); S += beam('back2', (2 * X - .34, .34, .34), (0, -3.7, ZB), alu)
    S += [bx('backp', (2 * X - .3, 5.2, .06), (0, -1.05, ZB - .1), blk, .01), bx('ledb', (4.6, .06, .1), (0, H - .37, ZB + .2), led, .01)]
    for x in (-1.9, 1.9): S += [cy('rod', .075, 5.2, (x, -1.1, ZB + .42), steel, 0, 20)]
    S += [cy('screw', .09, 5.2, (0, -1.1, ZB + .42), steel, 0, 16)] + [torus('th', .1, .018, G(0, -3.5 + i * .1, ZB + .42), (0, 0, 0), steel, 16, 6) for i in range(0)]
    # base with screen
    S += [bx('base', (2 * X + .34, .95, ZF - ZB + .34), (0, -4.15, (ZB + ZF) / 2), wht, .1), bx('stripe', (2 * X + .36, .09, ZF - ZB + .36), (0, -3.86, (ZB + ZF) / 2), org, .02), bx('scrb', (1.7, .74, .1), (-1.5, -4.18, ZF + .2), blk, .04), bx('knobb', (.5, .5, .06), (.1, -4.18, ZF + .2), blk, .03), cz('knob', .18, .2, (.1, -4.18, ZF + .3), org, .04)]
    for x in (-X, X):
        for z in (ZB, ZF): S.append(cy('foot', .24, .16, (x, -4.7, z), gum, .03))
    # spool holder on the right
    S += [bx('arm', (.9, .14, .2), (X + .5, .95, -.9), alu, .03), bx('armb', (.16, 1.1, .5), (X + .22, .5, -.9), org, .04)]
    # the bed (sinks as the print grows): steel sheet with grid, clips, frame
    B = [bx('plate', (4.7, .07, 4.3), (0, -.035, 0), blk, .02), bx('edge', (4.86, .05, 4.46), (0, -.09, 0), org, .02), bx('alu', (4.7, .16, 4.3), (0, -.2, 0), alu, .03), bx('bf1', (.3, .22, 4.2), (-1.4, -.4, -.4), alu, .03), bx('bf2', (.3, .22, 4.2), (1.4, -.4, -.4), alu, .03), bx('bf3', (3.4, .24, .34), (0, -.42, -2.1), alu, .03), bx('tab', (.9, .05, .5), (0, -.09, 2.35), org, .03)]
    for x in (-2.1, 2.1):
        for z in (-1.9, 1.9): B.append(cy('bk', .17, .14, (x, -.42, z), teal, .02, 16)); B.append(cy('bs', .05, .3, (x, -.35, z), steel, 0, 10))
    # X beam (moves front/back) and the head (moves left/right). Nozzle tip at the origin
    XB = beam('xb', (2 * X - .5, .3, .3), (0, H - .32, -.42), alu) + [bx('xl', (2 * X - 1, .08, .1), (0, H - .32, -.24), steel, .01)] + [bx('xe', (.42, .4, .66), (s * (X - .32), H - .3, -.36), org, .05) for s in (-1, 1)] + [bx('belt', (2 * X - .9, .04, .1), (0, H - .1, -.42), SLOT, 0)]
    HD = [lathe('noz', [(0, 0), (.035, 0), (.05, .025), (.13, .13), (.13, .2), (.09, .2), (.09, .3)], mat=brass, seg=24), bx('heat', (.36, .2, .42), (0, .38, -.03), alu, .03), bx('sock', (.4, .16, .46), (0, .39, -.03), org, .05), cy('hb', .06, .16, (0, .55, 0), steel, 0, 16)] + [cy('fin', .19, .032, (0, .66 + i * .068, 0), alu, .006, 28) for i in range(8)] + [cy('core', .09, .6, (0, .9, 0), alu, 0, 20)]
    HD += [bx('shell', (.66, .62, .56), (0, 1.5, -.02), wht, .1), bx('shello', (.68, .12, .58), (0, 1.32, -.02), org, .04), cz('fan', .24, .05, (0, 1.55, .27), blk, .01), cz('fanh', .08, .07, (0, 1.55, .285), org, .02), bx('plateb', (.7, .8, .1), (0, 1.55, -.32), blk, .02), cy('tubeb', .08, .16, (0, 1.88, -.02), steel, .01, 16)]
    for i in range(7): a = i / 7 * 360; b = box('bl', (.05, .012, .17), (0, 0, 0), (0, 0, 0), SLOT, 0); b.data.transform(Matrix.Translation((0, 0, .13))); b.rotation_euler = (0, math.radians(a), 0); b.location = G(0, 1.55, .3); HD.append(b)
    HD += [bx('led', (.3, .03, .05), (0, 1.16, .2), led, 0), bx('duct', (.1, .5, .16), (.27, .85, .12), wht, .03, (0, 0, 0)), bx('duct2', (.1, .5, .16), (-.27, .85, .12), wht, .03)]
    # spool: turns around x at the origin
    SP = [torus('sf', .92, .05, (0, 0, 0), (0, 90, 0), blk, 48, 8), torus('sf2', .92, .05, (.62, 0, 0), (0, 90, 0), blk, 48, 8), cx('sh', .34, .7, (.31, 0, 0), blk, .02), cx('coil', .78, .5, (.31, 0, 0), fil, .02, 48)] + [torus('w', .785, .028, (.09 + i * .055, 0, 0), (0, 90, 0), fil, 40, 6) for i in range(9)]
    for sx in (0, .62):
        for i in range(5): a = i * 72; b = box('sp', (.05, .16, .62), (0, 0, 0), (0, 0, 0), blk, .015); b.data.transform(Matrix.Translation((0, 0, .62))); b.rotation_euler = (math.radians(a), 0, 0); b.location = (sx, 0, 0); SP.append(b)
    ao(S + B + XB + HD + SP, strength=.6, samples=16, dist=.9)
    out = [origin(join(o, n)) for o, n in ((S, 'frame'), (B, 'bed'), (XB, 'xbeam'), (HD, 'head'), (SP, 'spool'))]
    if PRE:
        out[4].location = G(3.55, .95, -.9); preview(W + 'printer.png', eye=G(2.2, 5.6, 9), look=G(.2, -1.3, 0), size=(900, 800), samples=16); out[4].location = (0, 0, 0)
    export('printer/printer.glb')
def make_lab():
    reset(); wall = mat('wall', '#dfe7ec', rough=.95); desk = mat('desk', '#e6d3b4', rough=.55); edge = mat('edge', '#b98f5c', rough=.6); wht = mat('white', '#f5f7f8', rough=.4, coat=.4); blk = mat('black', '#22262b', rough=.45); peg = mat('peg', '#2b8f96', rough=.7); alu = mat('alu', '#c4cad0', rough=.32, metal=1); steel = mat('steel', '#dde2e6', rough=.22, metal=1); wood = mat('wood', '#c99a63', rough=.6); scr = mat('screen', '#ffffff', emit=1.0); red = mat('c_red', '#ee4035', rough=.35, coat=.4); org = mat('c_orange', '#ff8a1a', rough=.35, coat=.4); yel = mat('c_yellow', '#ffc928', rough=.35, coat=.4); grn = mat('c_green', '#35b06a', rough=.35, coat=.4); blu = mat('c_blue', '#2f7fe0', rough=.35, coat=.4); pur = mat('c_purple', '#8a55d8', rough=.35, coat=.4); pnk = mat('c_pink', '#ff6fa0', rough=.35, coat=.4); leaf = mat('leaf', '#3f9a5a', rough=.6); gum = mat('mat', '#1f5f66', rough=.9)
    A = []; a = A.append; DY = -4.78; WZ = -7.6; cols = [red, org, yel, grn, blu, pur, pnk]
    a(bx('desk', (24, .3, 13), (0, DY - .15, -1.2), desk, .06)); a(bx('deskedge', (24, .32, .12), (0, DY - .16, 5.3), edge, .02)); a(bx('wall', (30, 16, .3), (0, 1.5, WZ - .15), wall, 0)); a(bx('skirt', (24, .5, .12), (0, DY + .25, WZ + .06), wht, .03))
    # pegboard with tools
    a(bx('peg', (6.6, 4.4, .12), (-7.6, .1, WZ + .08), peg, .05))
    for i in range(5): x = -10 + i * .8; a(cy('sdh', .13, .7, (x, .9, WZ + .35), cols[i], .05, 16)); a(cy('sds', .045, 1.0, (x, .1, WZ + .35), steel, .01, 12))
    for i, (x, y) in enumerate(((-5.9, 1.0), (-5.2, 1.1))): a(extrude('plier', [(-.05, 0), (.05, 0), (.22, -.9), (.1, -1.6), (-.02, -1.6), (.05, -.9), (-.05, -.4), (-.15, -.9), (-.02 - .1, -1.6), (-.24, -1.6), (-.32, -.9)], .12, G(x + .1, y, WZ + .3), (90, 0, 0), [red, blu][i], .03)); a(bx('pj', (.16, .5, .1), (x + .1, y + .2, WZ + .24), steel, .03))
    a(bx('ruler', (3.4, .3, .04), (-8, -1.4, WZ + .2), yel, .01)); [a(bx('tk', (.02, .12 if i % 2 else .18, .05), (-9.6 + i * .2, -1.32, WZ + .2), blk, 0)) for i in range(17)]
    # shelves full of filament
    def spool(x, y, z, m):
        o = [cx('c', .62, .42, (x, y, z), m, .03, 36), cx('h', .3, .6, (x, y, z), blk, .02, 20)] + [cx('f', .8, .06, (x + s * .26, y, z), wht if random.random() < .6 else blk, .015, 36) for s in (-1, 1)]; A.extend(o)
    for r, y in enumerate((-2.3, .2)):
        a(bx('shelf', (9, .16, 2), (7, y - .88, WZ + 1.1), wood, .03))
        for i in range(11): spool(3 + i * .78, y, WZ + 1.15, cols[(i * 3 + r * 2) % 7]) if not (r == 0 and i in (6, 7)) else None
    a(bx('sup1', (.14, 5.4, 1.9), (2.5, -.9 - .6, WZ + 1.1), wood, .02)); a(bx('sup2', (.14, 5.4, 1.9), (11.4, -.9 - .6, WZ + 1.1), wood, .02))
    # monitor with the slicer on it (left, behind)
    a(bx('mon', (4.0, 2.5, .16), (-5.6, DY + 2.3, -5.6), blk, .06, (0, 0, 14))); a(bx('mons', (.5, 1.2, .2), (-5.6, DY + .7, -5.75), alu, .04, (0, 0, 14))); a(bx('monb', (1.6, .08, 1.0), (-5.6, DY + .05, -5.6), alu, .03, (0, 0, 14)))
    a(bx('kb', (2.6, .1, .9), (-5.7, DY + .06, -3.7), wht, .04, (0, 0, 10))); [a(bx('key', (.2, .05, .16), (-6.7 + (i % 9) * .245, DY + .13, -3.96 + (i // 9) * .22), alu, .02, (0, 0, 10))) for i in range(27)]
    # cutting mat, calipers, small prints, plant, mug
    a(bx('cmat', (4.2, .03, 3), (6.6, DY + .02, .6), gum, .01, (0, 0, -8)))
    a(bx('cal', (2.4, .06, .18), (6.4, DY + .08, 1.2), steel, .01, (0, 0, 22))); a(bx('cal2', (.5, .1, .5), (6.1, DY + .1, 1.1), blk, .03, (0, 0, 22)))
    V = [(math.cos(i / 24 * math.tau) * (.52 if i % 4 < 2 else .4), math.sin(i / 24 * math.tau) * (.52 if i % 4 < 2 else .4)) for i in range(24)]; a(extrude('gear', V, .22, G(7.8, DY + .02, .3), (0, 0, 10), org, .02)); a(extrude('gear2', [(x * .7, y * .7) for x, y in V], .22, G(7.0, DY + .02, -.3), (0, 0, 40), blu, .02))
    a(lathe('pot', [(0, 0), (.5, 0), (.62, .8), (.68, .82), (.68, .98), (.56, .98), (.5, .8), (0, .8)], G(-8.6, DY, -2.6), mat=wht, seg=32))
    for k in range(16): t = k * 2.4; a(ball('lf', .55, G(-8.6 + math.cos(t) * .45, DY + 1.35 + (k % 4) * .28, -2.6 + math.sin(t) * .4), (.42, 1, .1), (random.uniform(-50, 50), random.uniform(-50, 50), k * 57), leaf, 12))
    a(lathe('mug', [(0, 0), (.36, 0), (.4, .06), (.4, .8), (.34, .8), (.34, .1), (0, .1)], G(-5.6, DY, -.6), mat=yel, seg=32)); a(torus('mh', .22, .06, G(-6.05, DY + .42, -.6), (90, 0, 0), yel, 20, 8))
    a(cy('lampb', .5, .1, (9.6, DY + .05, -3), blk, .03)); a(cyl('lamp1', .06, 2.8, G(9.3, DY + 1.4, -3), (0, -14, 0), alu, 0, 12)); a(cyl('lamp2', .06, 2.4, G(8.1, DY + 3.2, -3), (0, -62, 0), alu, 0, 12)); a(cyl('lamps', .2, .7, G(7.0, DY + 3.6, -3), (0, 25, 0), org, .03, 28, .55))
    ao(A, strength=.75, samples=16, dist=1.6); join(A, 'lab')
    if PRE: preview(W + 'lab.png', eye=G(0, 4, 10), look=G(0, -2.4, -3), size=(960, 560), samples=16)
    export('printer/lab.glb')
def slim(name):                                              # drop unused texture coordinates, pack normals into bytes: about half the download
    import json, struct, numpy as np
    p = os.path.join(ROOT, 'assets/models/printer', name + '.glb'); b = open(p, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); B = b[28 + n:]; out = bytearray(); views, acc = [], []
    if 'KHR_mesh_quantization' in J.get('extensionsUsed', []): return
    T = {5120: np.int8, 5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; W = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
    def read(i): a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; k = W[a['type']]; return a, np.frombuffer(B, T[a['componentType']], a['count'] * k, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, k)
    def put(arr, a, target, stride=0):
        while len(out) % 4: out.append(0)
        v = {'buffer': 0, 'byteOffset': len(out), 'byteLength': arr.nbytes, 'target': target}; v.update({'byteStride': stride} if stride else {}); out.extend(arr.tobytes()); views.append(v); a['bufferView'] = len(views) - 1; a.pop('byteOffset', None); acc.append(a); return len(acc) - 1
    for m in J['meshes']:
        for q in m['primitives']:
            A = q['attributes']; new = {}; a, d = read(A['POSITION']); new['POSITION'] = put(d, dict(a), 34962)
            a, d = read(A['NORMAL']); e = np.zeros((len(d), 4), np.int8); e[:, :3] = np.round(d * 127); new['NORMAL'] = put(e, {'componentType': 5120, 'normalized': True, 'count': len(d), 'type': 'VEC3'}, 34962, 4)
            if 'COLOR_0' in A: a, d = read(A['COLOR_0']); d = d.astype(float) / {5121: 255, 5123: 65535}.get(a['componentType'], 1); e = np.full((len(d), 4), 255, np.uint8); e[:, :3] = np.round(np.clip(d[:, :3], 0, 1) * 255); new['COLOR_0'] = put(e, {'componentType': 5121, 'normalized': True, 'count': len(d), 'type': 'VEC4'}, 34962, 4)
            a, d = read(q['indices']); q['indices'] = put(d.copy(), dict(a), 34963); q['attributes'] = new
    while len(out) % 4: out.append(0)
    J['bufferViews'], J['accessors'], J['buffers'] = views, acc, [{'byteLength': len(out)}]
    for k in ('extensionsUsed', 'extensionsRequired'): J[k] = J.get(k, []) + ['KHR_mesh_quantization']
    j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); open(p, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(out)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(out), 0x004E4942) + out); print('slim', name, os.path.getsize(p) // 1024, 'KB')
which = [a for a in sys.argv[1:] if a not in ('preview', 'slim')] or ['printer', 'lab']
for w in which:
    if 'slim' not in sys.argv: globals()['make_' + w]()                      # 'slim' alone: only repack the files that are there
    slim(w)
