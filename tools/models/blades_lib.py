"""Character maker for the fighting games (duel, versus, boxing, wizard): smooth bodies from blended shapes, one shared skeleton.

Everything is in Blender axes: z up, the character faces -y, its own left is +x. A Char collects parts:
    c = Char(height=1.8, ...)                         joints in c.J
    c.blob('body', [cap(...), ell(...)], col, cls)    organic part: shapes melted together, skin weights from the shapes' bones
    c.rigid(obj, 'head', col, cls)                    any bl.py object stuck to one bone (helmet, belt, badge…)
    c.export('duel/mira.glb')
Classes (materials): matte skin gloss metal glow. Colour lives in the vertices, so a whole character is at most 5 draw calls.
"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from bl import *
from bl import _lin
import numpy as np
A = lambda *v: np.array(v, float)
rgb = lambda h: np.array(_lin(h)[:3])
CLS = {'matte': dict(rough=.78), 'skin': dict(rough=.5), 'gloss': dict(rough=.26, coat=.5), 'metal': dict(rough=.3, metal=1.), 'glow': dict(emit=3)}

# ---------- shapes: each returns a dict with a distance function ----------
def _rot(r): return np.array(Euler([math.radians(a) for a in r]).to_matrix())
def cap(a, b, ra, rb=None, bone='chest', k=.03, op='+'):
    a, b = A(*a), A(*b); rb = ra if rb is None else rb; ab = b - a; L = ab @ ab
    def f(P): t = np.clip(((P - a) @ ab) / max(L, 1e-9), 0, 1); return np.linalg.norm(P - a - t[:, None] * ab, axis=1) - (ra + (rb - ra) * t)
    m = max(ra, rb); return dict(f=f, lo=np.minimum(a, b) - m, hi=np.maximum(a, b) + m, bone=bone, k=k, op=op)
def ell(c, r, rot=(0, 0, 0), bone='chest', k=.03, op='+'):
    c, r, R = A(*c), A(*r), _rot(rot)
    def f(P): q = (P - c) @ R; k0 = np.linalg.norm(q / r, axis=1); k1 = np.linalg.norm(q / r**2, axis=1); return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
    m = max(r); return dict(f=f, lo=c - m, hi=c + m, bone=bone, k=k, op=op)
def rbox(c, h, r=.02, rot=(0, 0, 0), bone='chest', k=.02, op='+'):
    c, h, R = A(*c), A(*h) - r, _rot(rot)
    def f(P): q = np.abs((P - c) @ R) - h; return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r
    m = np.linalg.norm(h) + r; return dict(f=f, lo=c - m, hi=c + m, bone=bone, k=k, op=op)
def cone(z0, z1, prof, c=(0, 0), sy=1., th=.02, bone='hips', k=.02, op='+', wave=None):
    """a hollow skirt/robe: prof(t)->radius for t 0..1 from z0 up to z1; sy squeezes it front to back; wave(angle, t) adds folds"""
    def f(P):
        t = np.clip((P[:, 2] - z0) / (z1 - z0), 0, 1); x, y = P[:, 0] - c[0], (P[:, 1] - c[1]) / sy; r = np.hypot(x, y); R = prof(t)
        if wave: R = R + wave(np.arctan2(y, x), t)
        return np.maximum((np.abs(r - R) - th) * .8, np.maximum(z0 - P[:, 2], P[:, 2] - z1))
    m = max(prof(np.linspace(0, 1, 30))) + .1; return dict(f=f, lo=A(c[0] - m, c[1] - m * sy, z0), hi=A(c[0] + m, c[1] + m * sy, z1), bone=bone, k=k, op=op)
def flip(s):
    s = dict(s); f = s['f']; s['f'] = lambda P: f(P * A(-1, 1, 1)); lo, hi = s['lo'].copy(), s['hi'].copy(); lo[0], hi[0] = -s['hi'][0], -s['lo'][0]; s['lo'], s['hi'] = lo, hi
    b = s['bone']; s['bone'] = (b[:-1] + 'R') if b.endswith('L') else b; return s
def sym(*ss): return [t for s in ss for t in (s, flip(s))]
def field(S, P):
    d = np.full(len(P), 1e3)
    for s in S:
        e, k = s['f'](P), s['k']
        if s['op'] == '-': h = np.clip(.5 - .5 * (d + e) / k, 0, 1); d = d + (-e - d) * h + k * h * (1 - h)
        else: h = np.clip(.5 + .5 * (e - d) / k, 0, 1); d = e + (d - e) * h - k * h * (1 - h)
    return d
def surface(S, h):
    """surface nets"""
    add = [s for s in S if s['op'] == '+']; lo = np.min([s['lo'] for s in add], 0) - 3 * h; hi = np.max([s['hi'] for s in add], 0) + 3 * h
    n = np.ceil((hi - lo) / h).astype(int) + 1; ax = [lo[i] + np.arange(n[i]) * h for i in range(3)]
    P = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3); F = np.concatenate([field(S, P[i:i + 400000]) for i in range(0, len(P), 400000)]).reshape(n); G = F < 0
    cnt = np.zeros(n - 1); acc = np.zeros((*(n - 1), 3)); C = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    sl = lambda c: tuple(slice(c[i], n[i] - 1 + c[i]) for i in range(3))
    for a in C:
        for d in range(3):
            if a[d]: continue
            b = list(a); b[d] = 1; fa, fb = F[sl(a)], F[sl(b)]; m = (fa < 0) != (fb < 0); t = np.where(m, fa / np.where(m, fa - fb, 1), 0)
            p = np.zeros((*(n - 1), 3)); p += A(*a); p[..., d] += t; cnt += m; acc += p * m[..., None]
    on = cnt > 0; idx = np.full(n - 1, -1); idx[on] = np.arange(on.sum()); V = lo + (np.argwhere(on) + acc[on] / cnt[on][:, None]) * h; Q = []
    for d in range(3):
        u, v = (d + 1) % 3, (d + 2) % 3; a = [slice(None)] * 3; b = [slice(None)] * 3; a[d], b[d] = slice(0, -1), slice(1, None); m = G[tuple(a)] != G[tuple(b)]; I = np.argwhere(m); I = I[(I[:, u] > 0) & (I[:, v] > 0) & (I[:, u] < n[u] - 1) & (I[:, v] < n[v] - 1)]
        q = []
        for du, dv in ((1, 1), (0, 1), (0, 0), (1, 0)): J = I.copy(); J[:, u] -= du; J[:, v] -= dv; q.append(idx[J[:, 0], J[:, 1], J[:, 2]])
        q = np.stack(q, 1); inside = G[I[:, 0], I[:, 1], I[:, 2]]; q[~inside] = q[~inside][:, ::-1]; Q.append(q)
    e = h * .2                                               # one projection step onto the true surface
    for _ in range(2):
        f = field(S, V); g = np.stack([field(S, V + e * np.eye(3)[i]) - field(S, V - e * np.eye(3)[i]) for i in range(3)], 1) / (2 * e); V = V - (np.clip(f, -h, h) / np.maximum((g * g).sum(1), .3))[:, None] * g
    return V, np.concatenate(Q)

BONES = [('hips', None), ('spine', 'hips'), ('chest', 'spine'), ('neck', 'chest'), ('head', 'neck')] + [x for s in 'LR' for x in ((f'arm{s}', 'chest'), (f'fore{s}', f'arm{s}'), (f'hand{s}', f'fore{s}'), (f'leg{s}', 'hips'), (f'shin{s}', f'leg{s}'), (f'foot{s}', f'shin{s}'))]
class Char:
    def __init__(c, h=1.8, sw=.2, hw=.1, arm=(.29, .27), leg=(.43, .42), torso=1., head=1., adeg=52):
        reset(); c.o = []; c.mats = {}; c.extra = []; z0 = leg[0] + leg[1] + .09; T = (h - z0 - .24 * head) / .60 * torso; d = A(math.cos(math.radians(adeg)), 0, -math.sin(math.radians(adeg))); c.d = d; c.hs = head
        J = c.J = {'hips': A(0, 0, z0), 'spine': A(0, .005, z0 + .13 * T), 'chest': A(0, .01, z0 + .29 * T), 'neck': A(0, .012, z0 + .52 * T), 'head': A(0, 0, z0 + .60 * T)}
        s = A(sw, .01, z0 + .46 * T); J['armL'] = s; J['foreL'] = s + d * arm[0]; J['handL'] = J['foreL'] + d * arm[1]
        J['legL'] = A(hw, 0, z0 - .02); J['shinL'] = A(hw * 1.08, -.012, .09 + leg[1]); J['footL'] = A(hw * 1.12, .015, .085); J['headtop'] = J['head'] + A(0, 0, .24 * head)
        for b in ('arm', 'fore', 'hand', 'leg', 'shin', 'foot'): J[b + 'R'] = J[b + 'L'] * A(-1, 1, 1)
        c.T = T
    def bone(c, name, parent, at): c.extra.append((name, parent)); c.J[name] = A(*at); return name
    def _mat(c, cls, col):
        key = cls if cls != 'glow' else 'glow' + col
        if key in c.mats: return c.mats[key]
        if cls == 'glow': m = mat('glow' if not any(k.startswith('glow') for k in c.mats) else 'glow' + str(len(c.mats)), col, **CLS['glow'])
        else:
            m = mat(cls, '#ffffff', **CLS[cls]); t = m.node_tree; b = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'); a = t.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Color'; t.links.new(a.outputs['Color'], b.inputs['Base Color'])
        c.mats[key] = m; return m
    def _keep(c, o, W, col, cls):
        """W: {bone: weights}; col: hex, or function of positions giving rgb"""
        for b, w in W.items():
            g = o.vertex_groups.new(name=b)
            if np.isscalar(w): g.add(range(len(o.data.vertices)), float(w), 'REPLACE')
            else: [g.add([int(i)], float(w[i]), 'REPLACE') for i in np.nonzero(w > .01)[0]]
        o.data.materials.clear(); o.data.materials.append(c._mat(cls, col if isinstance(col, str) else '#ffffff'))
        P = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', P); P = P.reshape(-1, 3); k = np.tile(rgb(col), (len(P), 1)) if isinstance(col, str) else col(P)
        if cls == 'glow': k = np.ones_like(k)
        c.o.append((o, k)); return o
    def blob(c, name, S, col, cls='matte', h=.012, tris=3000, soft=.03):
        V, Q = surface(S, h); o = mesh(name, V.tolist(), Q.tolist()); n = len(Q) * 2
        if tris and n > tris: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris / n; apply(o)
        for p in o.data.polygons: p.use_smooth = True
        P = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', P); P = P.reshape(-1, 3); D = {}
        for s in S:
            if s['op'] == '+' : e = s['f'](P); D[s['bone']] = np.minimum(D[s['bone']], e) if s['bone'] in D else e
        N = list(D); M = np.stack([D[b] for b in N], 1); W = np.exp(-(M - M.min(1, keepdims=True)) / soft); r = np.argsort(-W, 1)[:, 4:]; np.put_along_axis(W, r, 0, 1); W[W < .02] = 0; W /= W.sum(1, keepdims=True)
        return c._keep(o, {b: W[:, i] for i, b in enumerate(N)}, col, cls)
    def rigid(c, o, bone, col='#ffffff', cls='matte', weights=None):
        apply(o); o.data.transform(o.matrix_world); o.matrix_world = Matrix(); return c._keep(o, weights(np.array([v.co[:] for v in o.data.vertices])) if weights else {bone: 1.}, col, cls)
    def mirror(c, o, bone, col, cls='matte'):
        """a rigid part and its mirror image"""
        apply(o); o.data.transform(o.matrix_world); o.matrix_world = Matrix(); q = o.copy(); q.data = o.data.copy(); bpy.context.collection.objects.link(q); q.data.transform(Matrix.Diagonal((-1, 1, 1, 1))); q.data.flip_normals(); c._keep(o, {bone: 1.}, col, cls); c._keep(q, {(bone[:-1] + 'R') if bone.endswith('L') else bone: 1.}, col, cls)
    # ---- a face with moving brows, lids, mouth ----
    def face(c, skin, r=.118, wide=1., jaw=.8, chin=0., cheek=.3, nose=(.02, .026, .018), nosey=0., ear=1., eye=.03, gap=.044, eyez=.0, iris='#3a6a9a', brow='#3a2416', browt=.009, lash=False, mouth=.03, lip=None, blush=.35, tris=2900, extra=()):
        H = c.J['head'] + A(0, -.005, .118 * c.hs); k = r / .118; H = H + A(0, 0, (k - 1) * .06); c.H, c.k = H, k; q = lambda x, y, z: H + A(x, y, z) * k; hb = 'head'
        S = [ell(q(0, .012, .02), A(.098 * wide, .115, .108) * k, bone=hb), ell(q(0, -.02, -.052), A(.078 * wide * jaw * 1.15, .078, .062) * k, bone='jaw', k=.05 * k), ell(q(0, -.075 - chin * .022, -.092 - chin * .012), A(.03 * jaw * 1.3, .022, .02) * k, bone='jaw', k=.035 * k),
             *sym(ell(q(.05 * wide, -.066, -.022), A(.028, .026, .024) * k * (1 + cheek * .4), bone=hb, k=.03 * k)), *sym(ell(q(.041, -.086, .038 + eyez), A(.034, .02, .012) * k, bone=hb, k=.022 * k)),
             ell(q(0, -.1, .012 + nosey), A(.012, .016, .03) * k, bone=hb, k=.018 * k), ell(q(0, -.112 - nose[1] * .4, -.012 + nosey), A(*nose) * k, bone=hb, k=.014 * k), *sym(ell(q(nose[0] * .8, -.106, -.016 + nosey), A(.010, .011, .009) * k, bone=hb, k=.008 * k)),
             *sym(ell(q(gap, -.108, .012 + eyez), A(eye * 1.1, eye * .8, eye * 1.08) * k, bone=hb, k=.012 * k, op='-')), *extra]
        if ear: S += sym(ell(q(.1 * wide, .012, .0), A(.014, .024, .034) * k * ear, rot=(0, 12, 20), bone=hb, k=.012 * k), ell(q(.108 * wide, .004, .002), A(.007, .013, .02) * k * ear, rot=(0, 12, 20), bone=hb, k=.008 * k, op='-'))
        for b, p in (('jaw', q(0, .02, -.03)), ('browL', q(gap, -.1, .046 + eyez)), ('browR', q(-gap, -.1, .046 + eyez)), ('lidL', q(gap, -.082, .012 + eyez)), ('lidR', q(-gap, -.082, .012 + eyez)), ('eyeL', q(gap, -.082, .012 + eyez)), ('eyeR', q(-gap, -.082, .012 + eyez))): c.bone(b, 'head', p)
        base, red = rgb(skin), rgb(skin) * A(1.0, .55, .5)
        def col(P):
            m = np.zeros(len(P))
            for x, z, s, a in ((.056 * wide, -.024, .026, 1), (-.056 * wide, -.024, .026, 1), (0, -.014 + nosey, .02, .9)): p = q(x, -.1, z); m += a * np.exp(-((P[:, [0, 2]] - p[[0, 2]])**2).sum(1) / (s * k)**2) * (P[:, 1] < H[1] - .03)
            m += .7 * np.exp(-((np.abs(P[:, 0]) - .105 * wide * k)**2 + (P[:, 2] - H[2])**2) / (.022 * k)**2); return base + (red - base) * np.clip(m * blush, 0, 1)[:, None]
        c.blob('head', S, col, 'skin', h=.0075 * k, tris=tris, soft=.016)
        ec = q(gap, -.082, .012 + eyez); er = eye * k
        c.mirror(ball('ew', er, at=ec, seg=16), 'eyeL', '#f8f6f0', 'gloss'); c.mirror(ball('ei', er * .52, at=ec + A(-.02 * er, -er * .875, 0), scale=(1, .22, 1), seg=20), 'eyeL', iris, 'gloss'); c.mirror(ball('ep', er * .29, at=ec + A(-.02 * er, -er * .955, 0), scale=(1, .2, 1), seg=16), 'eyeL', '#080608', 'gloss'); c.mirror(ball('eg', er * .1, at=ec + A(er * .15, -er * .99, er * .2), seg=6), 'eyeL', '#ffffff', 'gloss')
        lid = ball('lid', er * 1.13, at=(0, 0, 0), seg=16); bm = bmesh.new(); bm.from_mesh(lid.data); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, er * .66), plane_no=(0, .1, 1), clear_inner=True); bm.to_mesh(lid.data); bm.free(); lid.rotation_euler = (math.radians(6), 0, 0); lid.location = ec; sm = lid.modifiers.new('s', 'SOLIDIFY'); sm.thickness = er * .1; c.mirror(lid, 'lidL', skin if not lash else '#8a4a50', 'skin')
        bp = q(gap, -.112, .058 + eyez + eye * .45); c.mirror(cap_obj([bp + A(-.026, .002, -.004) * k, bp + A(-.006, -.004, .004) * k, bp + A(.024, .012, -.002) * k], [browt * k * 1.05, browt * k * 1.15, browt * k * .5]), 'browL', brow, 'matte')
        my = q(0, -.099 - chin * .006, -.058); w = mouth * k
        c.rigid(cap_obj([my + A(-w, .016 * k, .006 * k), my + A(-w * .5, .003 * k, -.001 * k), my + A(0, 0, -.003 * k), my + A(w * .5, .003 * k, -.001 * k), my + A(w, .016 * k, .006 * k)], [.0032 * k, .0055 * k, .006 * k, .0055 * k, .0032 * k]), 'jaw', lip or '#7a3030', 'skin'); return q
    def fist(c, side_col, cls='skin', s=1., grip=True, tris=900):
        """closed hands. The grip axis points forward (-y) in the rest pose"""
        w, d = c.J['handL'], c.d; n = A(d[2], 0, -d[0]) * -1; g = A(0, -1, 0); p = w + d * .062 * s; S = [ell(w + d * .052 * s, A(.03, .044, .042) * s, bone='handL', k=.02), cap(w - d * .02, w + d * .03, .027 * s, .03 * s, bone='handL', k=.02)]
        for i in range(4): f = p + g * (.031 - i * .021) * s; S.append(cap(f + n * .03 * s + d * .02 * s, f + n * .018 * s + d * .05 * s - n * .02 * s, .0125 * s, bone='handL', k=.006)); S.append(cap(f - n * .022 * s + d * .042 * s, f - n * .026 * s + d * .008 * s, .0115 * s, bone='handL', k=.006))
        S.append(cap(p + g * .042 * s - d * .02 * s + n * .01, p + g * .05 * s + d * .02 * s - n * .012, .0135 * s, bone='handL', k=.01)); c.blob('hands', sym(*S), side_col, cls, h=.0075, tris=tris * 2, soft=.012)
    def finish(c, path=None, prev=None, eye=(.9, -3.2, 1.6), look=(0, 0, 1.), size=(420, 640), dist=.35, strength=.75):
        cols = {o.name: k for o, k in c.o}; objs = [o for o, _ in c.o]
        for o in objs:
            if o.data.color_attributes: [o.data.color_attributes.remove(a) for a in list(o.data.color_attributes)]
        ao([o for o in objs], strength=strength, samples=12, dist=dist)
        for o in objs:
            k = cols[o.name]; L = np.empty(len(o.data.loops), int); o.data.loops.foreach_get('vertex_index', L); a = o.data.color_attributes[0]; v = np.empty(len(L) * 4); a.data.foreach_get('color', v); v = v.reshape(-1, 4)
            if len(k) != len(o.data.vertices): raise Exception('vertex count changed: ' + o.name)
            s = np.zeros((len(k), 3)); np.add.at(s, L, v[:, :3]); s /= np.maximum(np.bincount(L, minlength=len(k)), 1)[:, None]; v[:, :3] = k[L] * s[L]; v[:, 3] = 1; a.data.foreach_set('color', v.ravel())
        body = join(objs, 'body'); bpy.ops.object.select_all(action='DESELECT'); ar = bpy.data.objects.new('rig', bpy.data.armatures.new('rig')); bpy.context.collection.objects.link(ar); bpy.context.view_layer.objects.active = ar; ar.select_set(True); bpy.ops.object.mode_set(mode='EDIT')
        used = {g.name for g in body.vertex_groups}
        for n, par in BONES + c.extra: b = ar.data.edit_bones.new(n); b.head = c.J[n]; b.tail = c.J[n] + A(0, 0, .06); b.parent = ar.data.edit_bones[par] if par else None
        bpy.ops.object.mode_set(mode='OBJECT'); body.parent = ar; m = body.modifiers.new('arm', 'ARMATURE'); m.object = ar
        print('tris', sum(len(p.vertices) - 2 for p in body.data.polygons), 'mats', len(body.data.materials))
        if prev: preview(prev, eye=eye, look=look, size=size, samples=12)
        if path: export(path)
def cap_obj(pts, rs, seg=8):
    """a smooth tube through points with varying radius (rounded ends)"""
    pts = [A(*p) for p in pts]; P, R = [], []
    for i in range(len(pts) - 1):
        for t in np.linspace(0, 1, 4)[:-1] if i < len(pts) - 2 else np.linspace(0, 1, 4):
            p0, p1, p2, p3 = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, len(pts) - 1)]; P.append(.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t**3)); R.append(rs[i] + (rs[i + 1] - rs[i]) * t)
    P = [P[0]] + P + [P[-1]]; d0, d1 = P[2] - P[1], P[-2] - P[-3]; P[0] = P[1] - d0 / np.linalg.norm(d0) * R[0] * .8; P[-1] = P[-2] + d1 / np.linalg.norm(d1) * R[-1] * .8; R = [R[0] * .3] + R + [R[-1] * .3]; V, F, u = [], [], A(.123, .456, .88)
    for i, p in enumerate(P):
        t = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]; t = t / max(np.linalg.norm(t), 1e-9); a = np.cross(t, u); a /= np.linalg.norm(a); b = np.cross(t, a); u = np.cross(a, t) if False else u
        V += [tuple(p + (a * math.cos(j / seg * math.tau) + b * math.sin(j / seg * math.tau)) * R[i]) for j in range(seg)]
    n = len(P); F = [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j) for i in range(n - 1) for j in range(seg)] + [tuple(reversed(range(seg))), tuple((n - 1) * seg + j for j in range(seg))]; o = mesh('tube', V, F); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
    for p in o.data.polygons: p.use_smooth = True
    return o
def preview(path='/tmp/preview.png', eye=(6, -8, 5), look=(0, 0, .8), size=(900, 600), samples=16):
    """like bl.preview, with a studio key and a coloured rim"""
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = samples; s.cycles.use_denoising = True; s.render.resolution_x, s.render.resolution_y = size; s.render.filepath = path; s.view_settings.view_transform = 'Standard'
    c = bpy.data.objects.new('_cam', bpy.data.cameras.new('_cam')); bpy.context.collection.objects.link(c); c.location = eye; c.rotation_euler = (Vector(look) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler(); s.camera = c; G = [c]
    for e, r, col in ((2.6, (.9, .1, .5), (1, .95, .85)), (2.2, (-1.2, .3, 3.6), (.5, .7, 1))): l = bpy.data.objects.new('_sun', bpy.data.lights.new('_sun', 'SUN')); l.data.energy = e; l.data.color = col; l.data.angle = .15; l.rotation_euler = r; bpy.context.collection.objects.link(l); G.append(l)
    if not s.world: s.world = bpy.data.worlds.new('w')
    s.world.use_nodes = True; bg = next((n for n in s.world.node_tree.nodes if n.type == 'BACKGROUND'), None)
    if bg: bg.inputs[0].default_value = (.12, .14, .22, 1); bg.inputs[1].default_value = 1.2
    bpy.ops.render.render(write_still=True); [bpy.data.objects.remove(o) for o in G]
import json as _js, struct as _st
def squeeze(p):
    """Rewrite a .glb with small integer attributes (KHR_mesh_quantization, which three.js reads natively): about half the size"""
    D = open(p, 'rb').read(); n = _st.unpack('<I', D[12:16])[0]; g = _js.loads(D[20:20 + n]); B = D[28 + n:]; A_, V_ = g['accessors'], g['bufferViews']; TY = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}; CT = {5120: 'i1', 5121: 'u1', 5122: 'i2', 5123: 'u2', 5125: 'u4', 5126: 'f4'}
    def get(i): a = A_[i]; v = V_[a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); k = TY[a['type']]; return np.frombuffer(B, '<' + CT[a['componentType']], a['count'] * k, o).reshape(-1, k).copy()
    N = {}
    skinned = {nd['mesh']: nd['skin'] for nd in g.get('nodes', []) if 'skin' in nd and 'mesh' in nd}
    for mi, m in enumerate(g.get('meshes', [])):
        pos = [q['attributes']['POSITION'] for q in m['primitives']]; S = max(np.abs(get(i)).max() for i in pos) * 1.0001; us = [nd for nd in g['nodes'] if nd.get('mesh') == mi]
        if mi not in skinned:
            if any(nd.get('children') or 'matrix' in nd for nd in us): S = 0
            else:
                for nd in us: nd['scale'] = [float(v * S) for v in nd.get('scale', [1, 1, 1])]
        for q in m['primitives']:
            q['attributes'].pop('TEXCOORD_0', None)
            for k, i in q['attributes'].items():
                if i in N: continue
                x = get(i).astype(float); t = CT[A_[i]['componentType']]
                if k == 'POSITION' and S: N[i] = (np.pad(np.round(x / S * 32767), ((0, 0), (0, 1))).astype('<i2'), 5122, True, 3)
                elif k == 'NORMAL': N[i] = (np.pad(np.round(np.clip(x, -1, 1) * 32767), ((0, 0), (0, 1))).astype('<i2'), 5122, True, 3)
                elif k == 'COLOR_0': x = x / {'f4': 1, 'u2': 65535, 'u1': 255}[t]; x = x if x.shape[1] == 4 else np.pad(x, ((0, 0), (0, 1)), constant_values=1); N[i] = (np.round(np.clip(x, 0, 1) * 255).astype('u1'), 5121, True, 4)
                elif k == 'WEIGHTS_0': x = x / {'f4': 1, 'u2': 65535, 'u1': 255}[t]; w = np.round(x * 255); w[np.arange(len(w)), x.argmax(1)] += 255 - w.sum(1); N[i] = (w.astype('u1'), 5121, True, 4)
                elif k == 'JOINTS_0': N[i] = (x.astype('u1'), 5121, False, 4)
            if 'indices' in q and A_[q['indices']]['componentType'] == 5125 and get(q['indices']).max() < 65535: N[q['indices']] = (get(q['indices']).astype('<u2'), 5123, False, 1)
        if S and mi in skinned: ib = g['skins'][skinned[mi]]['inverseBindMatrices']; M = get(ib).copy(); M[:, :12] *= S; N[ib] = (M.astype('<f4'), 5126, False, 16)
    used = set(); [used.update([*q['attributes'].values(), q.get('indices')]) for m in g.get('meshes', []) for q in m['primitives']]; [used.add(s['inverseBindMatrices']) for s in g.get('skins', [])]; used.discard(None); [used.update((s['input'], s['output'])) for a in g.get('animations', []) for s in a['samplers']]
    out, views, acc, mp = b'', [], [], {}
    for i in sorted(used):
        a = dict(A_[i]); 
        if i in N:
            x, ct, nz, k = N[i]; a['componentType'] = ct; a['type'] = {1: 'SCALAR', 3: 'VEC3', 4: 'VEC4', 16: 'MAT4'}[k]; a.pop('normalized', None)
            if nz: a['normalized'] = True
            if 'min' in a: y = x[:, :k].astype(float); a['min'], a['max'] = y.min(0).tolist(), y.max(0).tolist()
        else: x = get(i)
        b = x.tobytes(); v = {'buffer': 0, 'byteOffset': len(out), 'byteLength': len(b)}
        if i in N and N[i][3] == 3: v['byteStride'] = 8
        out += b + b'\0' * (-len(b) % 4); a['bufferView'] = len(views); a.pop('byteOffset', None); views.append(v); mp[i] = len(acc); acc.append(a)
    for m in g.get('meshes', []):
        for q in m['primitives']: q['attributes'] = {k: mp[i] for k, i in q['attributes'].items()}; q.update({'indices': mp[q['indices']]} if 'indices' in q else {})
    for s in g.get('skins', []): s['inverseBindMatrices'] = mp[s['inverseBindMatrices']]
    for a in g.get('animations', []):
        for s in a['samplers']: s['input'], s['output'] = mp[s['input']], mp[s['output']]
    if g.get('images'): raise Exception('squeeze: textures not handled')
    g['accessors'], g['bufferViews'], g['buffers'] = acc, views, [{'byteLength': len(out)}]
    for k in ('extensionsUsed', 'extensionsRequired'): g[k] = sorted(set(g.get(k, []) + ['KHR_mesh_quantization']))
    J = _js.dumps(g, separators=(',', ':')).encode(); J += b' ' * (-len(J) % 4); open(p, 'wb').write(_st.pack('<4sII', b'glTF', 2, 28 + len(J) + len(out)) + _st.pack('<I4s', len(J), b'JSON') + J + _st.pack('<I4s', len(out), b'BIN\0') + out); print('squeezed', os.path.basename(p), len(D) // 1024, '->', os.path.getsize(p) // 1024, 'KB')
def export(path, objs=None):
    import bl; p = bl.export(path, objs); squeeze(p); return p
