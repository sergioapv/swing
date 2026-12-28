"""Realistic people for the fighting games, on the same skeleton as blades_lib.py (js/fighter.js drives them the same way).
Bodies, skins, hair and clothes come from the MakeHuman project (all CC0: https://static.makehumancommunity.org/assets/assetpacks.html).
Needs, unpacked in $MH (default /home/claude/qa/work/gfx/raw): mpfb2/ (git clone makehumancommunity/mpfb2) and P/<pack>/ for the asset packs.
    python3 tools/models/humans.py [name…] [--prev]
Everything is y up, +z forward, the character's own left is +x, in metres (three.js axes)."""
import numpy as np, json, gzip, glob, os, sys, io, struct, math
from PIL import Image
R = os.environ.get('MH', '/home/claude/qa/work/gfx/raw/'); D = R + 'mpfb2/src/mpfb/data/'; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/models/')
A = lambda *v: np.array(v, float)

def obj(path):
    V, T, F, g = [], [], [], ''
    for l in open(path, errors='ignore'):
        s = l.split()
        if not s: continue
        if s[0] == 'v': V.append([float(x) for x in s[1:4]])
        elif s[0] == 'vt': T.append([float(x) for x in s[1:3]])
        elif s[0] == 'g': g = s[1] if len(s) > 1 else ''
        elif s[0] == 'f': q = [x.split('/') for x in s[1:]]; F.append((g, [int(x[0]) - 1 for x in q], [int(x[1]) - 1 if len(x) > 1 and x[1] else 0 for x in q]))
    return np.array(V), np.array(T) if T else np.zeros((1, 2)), F
BV, BT, BF = obj(D + '3dobjs/base.obj'); GRP = {}
for g, f, _ in BF: GRP.setdefault(g, set()).update(f)
GRP = {g: np.array(sorted(s)) for g, s in GRP.items()}
def target(n):
    p = D + 'targets/' + n + '.target.gz'; d = np.zeros_like(BV)
    for l in gzip.open(p, 'rt'):
        s = l.split()
        if len(s) == 4 and s[0].isdigit(): d[int(s[0])] = [float(x) for x in s[1:]]
    return d

RIG = json.load(open(D + 'rigs/standard/rig.default.json')); RIG = RIG.get('bones', RIG); WTS = json.load(open(D + 'rigs/standard/weights.default.json'))['weights']
BONES = [('hips', None), ('spine', 'hips'), ('chest', 'spine'), ('neck', 'chest'), ('head', 'neck'), ('jaw', 'head'), ('browL', 'head'), ('browR', 'head'), ('lidL', 'head'), ('lidR', 'head'), ('eyeL', 'head'), ('eyeR', 'head')] + [x for s in 'LR' for x in ((f'arm{s}', 'chest'), (f'fore{s}', f'arm{s}'), (f'hand{s}', f'fore{s}'), (f'leg{s}', 'hips'), (f'shin{s}', f'leg{s}'), (f'foot{s}', f'shin{s}'))]
def mapbone(b):
    s = b[-1] if b[-2:] in ('.L', '.R') else ''; n = b[:-2] if s else b
    for k, v in (('finger', 'hand'), ('metacarpal', 'hand'), ('wrist', 'hand'), ('lowerarm', 'fore'), ('upperarm', 'arm'), ('upperleg', 'leg'), ('lowerleg', 'shin'), ('foot', 'foot'), ('toe', 'foot')):
        if n.startswith(k): return {v + s: 1.}
    if n.startswith('shoulder'): return {'chest': .55, 'arm' + s: .45}
    if n.startswith(('clavicle', 'breast', 'spine01', 'spine02')): return {'chest': 1.}
    if n.startswith(('spine03', 'spine04')): return {'spine': 1.}
    if n.startswith(('spine05', 'root', 'pelvis')): return {'hips': 1.}
    if n.startswith('neck'): return {'neck': 1.} if n != 'neck03' else {'neck': .5, 'head': .5}
    if n.startswith(('jaw', 'tongue', 'special04', 'oris04', 'oris06', 'oris07', 'oris02')): return {'jaw': 1.}
    if n == 'eye': return {'eye' + s: 1.}
    return {'head': 1.}

def img(p, size=None, gain=None, sat=None, hue=None, fn=None, flat=0.):
    """load a texture; gain multiplies the colour, sat scales saturation, hue paints it one colour (keeps the shading), flat = how much detail to lose"""
    i = Image.open(p); al = i.getchannel('A') if i.mode in ('RGBA', 'LA') else None; a = np.asarray(i.convert('RGB').resize((size, size) if size else i.size, Image.LANCZOS)).astype(np.float32) / 255; al = al.resize((size, size) if size else i.size, Image.LANCZOS) if al else None
    L = (a @ A(.3, .59, .11).astype(np.float32))[..., None]
    if hue is not None: a = np.clip(L / max(L[L > .02].mean(), 1e-3), 0, 2.2) ** .8 * np.array(hue, np.float32)
    if sat is not None: a = L + (a - L) * sat
    if gain is not None: a = a * np.array(gain, np.float32)
    if fn: a = fn(a, L)
    i = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)); 
    if al: i.putalpha(al)
    return i

class Human:
    def __init__(s, targets, height, fist=1.):
        s.V = BV.copy(); [s.V.__iadd__(target(t) * w) for t, w in targets.items()]; s.parts = []; s.hide = np.zeros(len(BV), bool); s.extra = []
        s.J0 = {b: s.joint(r['head']) for b, r in RIG.items()}
        W = np.zeros((len(BV), len(BONES) + 8)); s.names = [b for b, _ in BONES]; I = {b: i for i, b in enumerate(s.names)}; s.I = I
        for b, l in WTS.items():
            l = np.array(l); 
            if len(l):
                for m, k in mapbone(b).items(): W[l[:, 0].astype(int), I[m]] += l[:, 1] * k
        s.W = W; s.height = height; s.eyes(); s.close(fist)
        J = s.J0; m = lambda *b: np.mean([J[x] for x in b], 0); s.J = {'hips': m('upperleg01.L', 'upperleg01.R') + A(0, .6, 0), 'spine': J['spine04'].copy(), 'chest': J['spine02'].copy(), 'neck': J['neck01'].copy(), 'head': J['head'].copy(), 'jaw': J['jaw'].copy()}
        for q in 'LR': s.J.update({'arm' + q: J['upperarm01.' + q], 'fore' + q: J['lowerarm01.' + q], 'hand' + q: J['wrist.' + q], 'leg' + q: J['upperleg01.' + q], 'shin' + q: J['lowerleg01.' + q], 'foot' + q: J['foot.' + q], 'eye' + q: J['eye.' + q], 'lid' + q: J['eye.' + q], 'brow' + q: s.browp[q]})
    def joint(s, h):
        if h['strategy'] == 'CUBE': return s.V[GRP[h['cube_name']]].mean(0)
        if h['strategy'] in ('MEAN', 'VERTEX') : return s.V[np.atleast_1d(h.get('vertex_indices', h.get('vertex_index')))].mean(0)
        x = h['default_position']; return A(x[0], x[2], -x[1]) * 10
    def eyes(s):
        """eyelids that really close and brows that move: weights measured from MakeHuman's own expressions"""
        s.browp = {}
        for q, n in (('L', 'left'), ('R', 'right')):
            c = s.J0['eye.' + q]; d = target(f'expression/units/caucasian/eye-{n}-closure'); on = np.linalg.norm(d, axis=1) > 1e-3; P = s.V - c; a0 = np.arctan2(P[:, 1], P[:, 2]); a1 = np.arctan2((P + d)[:, 1], (P + d)[:, 2]); k = np.clip((a0 - a1) / 1.25, 0, .8) * on * (np.linalg.norm(P, axis=1) < .45)
            s.W *= (1 - k)[:, None]; s.W[:, s.I['lid' + q]] += k
            b = target(f'expression/units/caucasian/eyebrows-{n}-up'); m = np.linalg.norm(b, axis=1); m = np.clip(m / max(m.max(), 1e-6) * 1.15, 0, 1) * (s.V[:, 1] > c[1] + .12); s.W *= (1 - m)[:, None]; s.W[:, s.I['brow' + q]] += m; s.browp[q] = (s.V * m[:, None]).sum(0) / m.sum()
    def close(s, k):
        """curl the fingers round a hilt, before anything is fitted to the hands"""
        def rot(v, ax, a): ax = ax / np.linalg.norm(ax); return v * math.cos(a) + np.cross(ax, v) * math.sin(a) + np.outer(v @ ax, ax) * (1 - math.cos(a))
        T = {b: np.zeros(len(BV)) for b in RIG if b.startswith('finger')}
        for b in T: l = np.array(WTS.get(b, [])); T[b][l[:, 0].astype(int)] = l[:, 1] if len(l) else 0
        for q in 'LR':
            J = s.J0; across = J[f'finger2-1.{q}'] - J[f'finger5-1.{q}']; along = J[f'finger3-1.{q}'] - J[f'wrist.{q}']; palm = np.cross(along, across); palm = palm if palm @ (J[f'finger1-3.{q}'] - J[f'finger3-1.{q}']) > 0 or q == 'x' else -palm
            palm = palm * (1 if palm[1] < 0 or True else -1); palm /= np.linalg.norm(palm); down = A(-1 if q == 'L' else 1, -.6, 0); palm = palm if palm @ down > 0 else -palm; pdir = palm.copy(); side = across / np.linalg.norm(across); side = side - pdir * (side @ pdir); side /= np.linalg.norm(side)
            for f in range(1, 6):
                ch = [f'finger{f}-{i}.{q}' for i in (1, 2, 3)]; P = [J[c].copy() for c in ch]; M = [T[c] for c in ch]
                for i, a in enumerate((1.35, 1.6, 1.0) if f > 1 else (.55, .75, .8)):
                    w = np.sum(M[i:], 0); d = (P[i + 1] if i < 2 else P[i] + (P[i] - P[i - 1])) - P[i]; ax = -side * np.sign(np.cross(side, along) @ -pdir) if f > 1 else np.cross(d, pdir * .7 - side * .7); on = w > 1e-4
                    s.V[on] = P[i] + (s.V[on] - P[i]) * (1 - w[on])[:, None] + rot(s.V[on] - P[i], ax, a * k) * w[on][:, None]
                    for j in range(i + 1, 3): P[j] = P[i] + rot((P[j] - P[i])[None], ax, a * k)[0]
    def fit(s, path, delete=True):
        """a .mhclo garment on this body → (positions, uvs, faces, weights)"""
        c = glob.glob(R + 'P/' + path + '/*.mhclo')[0]; sc = np.ones(3); I, W, O = [], [], []; mode = ''; ob = None; dele = []
        for l in open(c, errors='ignore'):
            q = l.split()
            if not q or q[0][0] == '#': continue
            if q[0] == 'obj_file': ob = l.split(None, 1)[1].strip()
            elif q[0] in ('x_scale', 'y_scale', 'z_scale'): i = 'xyz'.index(q[0][0]); a, b = int(q[1]), int(q[2]); sc[i] = abs(s.V[a, i] - s.V[b, i]) / float(q[3])
            elif q[0] in ('verts', 'refverts'): mode = 'v' if q[0] == 'verts' or not I else mode
            elif q[0] == 'delete_verts': mode = 'd'
            elif mode == 'v' and q[0].lstrip('-').isdigit():
                if len(q) == 1: I.append([int(q[0])] * 3); W.append([1, 0, 0]); O.append([0, 0, 0])
                else: I.append([int(x) for x in q[:3]]); W.append([float(x) for x in q[3:6]]); O.append([float(x) for x in q[6:9]])
            elif mode == 'd' and (q[0].isdigit()):
                i = 0
                while i < len(q):
                    if i + 2 < len(q) and q[i + 1] == '-': dele.append((int(q[i]), int(q[i + 2]))); i += 3
                    else: dele.append((int(q[i]), int(q[i]))); i += 1
            elif mode == 'd' and not q[0][0].isdigit(): mode = ''
        I, W, O = np.array(I), np.array(W), np.array(O); P = (s.V[I] * W[..., None]).sum(1) + O * sc; w = np.maximum((s.W[I] * W[..., None]).sum(1), 0)
        if delete: [s.hide.__setitem__(slice(a, b + 1), True) for a, b in dele]
        _, T, F = obj(os.path.join(os.path.dirname(c), ob)); return P, T, [(f, t) for _, f, t in F], w
    def wear(s, path, mat, delete=True, edit=None, grow=0., keep=None):
        P, T, F, w = s.fit(path, delete); g = dict(P=P, T=T, F=F, W=w, m=mat)
        if grow or edit or keep:
            N = np.zeros_like(P); [N.__setitem__(f, N[f] + np.cross(P[f[1]] - P[f[0]], P[f[2]] - P[f[0]])) for f, _ in F]; N /= np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]; g['P'] = P = P + N * grow; g['N0'] = N
        if keep: g['F'] = [(f, t) for f, t in F if keep(P[f].mean(0), s)]
        if edit: edit(g, s)
        s.parts.append(g); return g
    def skin(s, mat):
        F = [(f, t) for g, f, t in BF if g == 'body' and not s.hide[f].all()]; s.parts.insert(0, dict(P=s.V, T=BT, F=F, W=s.W, m=mat))
    def bone(s, name, parent, at): s.extra.append((name, parent)); s.J[name] = A(*at); s.names.append(name); s.I[name] = len(s.names) - 1; return s.I[name]
    def export(s, path, mats):
        """mats: name → dict(tex=PIL or [(part image, …)], normal=, mr=, rough=, metal=, mask=bool, col=)"""
        allP = np.concatenate([p['P'][np.unique(np.concatenate([f for f, _ in p['F']]))] for p in s.parts]); y0, y1 = allP[:, 1].min(), s.V[GRP['body']][:, 1].max(); k = s.height / (y1 - y0); base = A(0, y0, s.J['hips'][2]); tr = lambda P: (P - base) * k
        B = bytearray(); views, acc, prim, M, Tx, Im = [], [], [], [], [], []
        def view(b, target=None):
            while len(B) % 4: B.append(0)
            views.append({'buffer': 0, 'byteOffset': len(B), 'byteLength': len(b), **({'target': target} if target else {})}); B.extend(b); return len(views) - 1
        def ac(a, ct, ty, norm=False, mm=False, target=34962): acc.append({'bufferView': view(a.tobytes(), target), 'componentType': ct, 'count': len(a), 'type': ty, **({'normalized': True} if norm else {}), **({'min': a.min(0).tolist(), 'max': a.max(0).tolist()} if mm else {})}); return len(acc) - 1
        def tex(i, q=82): o = io.BytesIO(); i.save(o, 'WEBP', quality=q, method=6, **({'alpha_quality': 90} if i.mode == 'RGBA' else {})); Im.append({'bufferView': view(o.getvalue()), 'mimeType': 'image/webp'}); Tx.append({'extensions': {'EXT_texture_webp': {'source': len(Im) - 1}}, 'sampler': 0}); return {'index': len(Tx) - 1}
        tris = 0; by = {}
        for p in s.parts: by.setdefault(p['m'], []).append(p)
        for mn, ps in by.items():
            m = mats[mn]; PP, NN, UU, JJ, WW, II = [], [], [], [], [], []; off = 0
            for p in ps:
                P = tr(p['P']); N = np.zeros_like(P); t3 = []
                for f, t in p['F']:
                    for i in range(1, len(f) - 1): t3.append(((f[0], t[0]), (f[i], t[i]), (f[i + 1], t[i + 1])))
                t3 = np.array(t3); fv = t3[..., 0]; n = np.cross(P[fv[:, 1]] - P[fv[:, 0]], P[fv[:, 2]] - P[fv[:, 0]]); [np.add.at(N, fv[:, i], n) for i in range(3)]
                if p.get('N') is not None: N = p['N']
                key, inv = np.unique(t3.reshape(-1, 2), axis=0, return_inverse=True); vi = key[:, 0]; uv = p['T'][key[:, 1]].copy(); uv[:, 1] = 1 - uv[:, 1]
                if 'uv' in p: x0, y0_, x1, y1_ = p['uv']; uv = uv % 1.00001 * A(x1 - x0, y1_ - y0_) + A(x0, y0_)
                w = p['W'][vi][:, :len(s.names)].copy(); o = np.argsort(-w, 1)[:, :4]; w4 = np.take_along_axis(w, o, 1); w4 /= np.maximum(w4.sum(1, keepdims=True), 1e-9); b4 = np.round(w4 * 255); b4[:, 0] += 255 - b4.sum(1); o[b4 == 0] = 0
                PP.append(P[vi]); NN.append(N[vi] / np.maximum(np.linalg.norm(N[vi], axis=1), 1e-12)[:, None]); UU.append(uv); JJ.append(o); WW.append(b4); II.append(inv.reshape(-1) + off); off += len(vi)
            idx = np.concatenate(II); tris += len(idx) // 3; P, N, U = np.concatenate(PP), np.concatenate(NN), np.concatenate(UU)
            if m.get('crop'):      # keep only the part of the picture that is used
                a, b = np.clip(U.min(0) - .004, 0, 1), np.clip(U.max(0) + .004, 0, 1); U = (U - a) / (b - a); m['box'] = (a, b)
            crop = lambda i: i.crop((int(m['box'][0][0] * i.width), int(m['box'][0][1] * i.height), int(m['box'][1][0] * i.width), int(m['box'][1][1] * i.height))) if 'box' in m else i
            fitm = lambda i: (lambda j: j.resize(tuple(max(4, int(x * min(1, m.get('size', 1024) / max(j.size)))) // 4 * 4 for x in j.size), Image.LANCZOS))(crop(i))
            N8 = np.pad(np.round(N * 127), ((0, 0), (0, 1))).astype('i1'); at = {'POSITION': ac(P.astype('<f4'), 5126, 'VEC3', mm=True), 'NORMAL': None, 'TEXCOORD_0': ac(U.astype('<f4'), 5126, 'VEC2'), 'JOINTS_0': ac(np.concatenate(JJ).astype('u1'), 5121, 'VEC4'), 'WEIGHTS_0': ac(np.concatenate(WW).astype('u1'), 5121, 'VEC4', True)}
            views_n = view(N8.tobytes(), 34962); views[views_n]['byteStride'] = 4; acc.append({'bufferView': views_n, 'componentType': 5120, 'normalized': True, 'count': len(N8), 'type': 'VEC3'}); at['NORMAL'] = len(acc) - 1
            pb = {'metallicFactor': m.get('metal', 0.), 'roughnessFactor': m.get('rough', .8), 'baseColorFactor': [*m.get('col', (1, 1, 1)), 1]}; mt = {'name': mn, 'pbrMetallicRoughness': pb}
            if m.get('tex'): pb['baseColorTexture'] = tex(fitm(m['tex']), m.get('q', 82))
            if m.get('normal'): mt['normalTexture'] = {**tex(fitm(m['normal'].convert('RGB')), 80), 'scale': m.get('nscale', 1.)}
            if m.get('mr'): pb['metallicRoughnessTexture'] = tex(fitm(m['mr']), 75)
            if m.get('mask'): mt['alphaMode'] = 'MASK'; mt['alphaCutoff'] = m['mask']
            if m.get('two') or m.get('mask'): mt['doubleSided'] = True
            M.append(mt); prim.append({'attributes': at, 'indices': ac(idx.astype('<u2' if off < 65535 else '<u4'), 5123 if off < 65535 else 5125, 'SCALAR', target=34963), 'material': len(M) - 1})
        par = dict(BONES + s.extra); J = {b: tr(s.J[b]) for b in s.names}; nodes = [{'name': b, 'translation': (J[b] - (J[par[b]] if par[b] else 0)).tolist()} for b in s.names]
        for b in s.names:
            if par[b]: nodes[s.I[par[b]]].setdefault('children', []).append(s.I[b])
        ib = np.tile(np.eye(4), (len(s.names), 1, 1)); ib[:, 3, :3] = -np.stack([J[b] for b in s.names]); iba = ac(ib.reshape(-1, 16).astype('<f4'), 5126, 'MAT4', target=None); n = len(nodes)
        nodes += [{'name': 'body', 'mesh': 0, 'skin': 0}, {'name': 'rig', 'children': [0, n]}]
        g = {'asset': {'version': '2.0', 'generator': 'swing humans.py (MakeHuman CC0)'}, 'scene': 0, 'scenes': [{'nodes': [n + 1]}], 'nodes': nodes, 'meshes': [{'name': 'body', 'primitives': prim}], 'skins': [{'joints': list(range(n)), 'inverseBindMatrices': iba, 'skeleton': 0}], 'materials': M, 'textures': Tx, 'images': Im, 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}], 'accessors': acc, 'bufferViews': views, 'extensionsUsed': ['EXT_texture_webp', 'KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization']}
        while len(B) % 4: B.append(0)
        g['buffers'] = [{'byteLength': len(B)}]; j = json.dumps(g, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); p = OUT + path; open(p, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(B)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(B), b'BIN\0') + bytes(B))
        print(path, f'{os.path.getsize(p) / 1e3:.0f} KB', tris, 'tris', len(prim), 'materials', 'arm y', round(J['armL'][1], 3), 'x', round(J['armL'][0], 3), 'head y', round(J['head'][1], 3), 'hips', round(J['hips'][1], 3)); s.Jm = J; return p

def stack(parts, size=1024):
    """several pictures in one: [(PIL, height share)] → (picture, uv boxes)"""
    H = sum(h for _, h in parts); o = Image.new('RGBA', (size, int(size * H))); y = 0; box = []
    for i, h in parts: q = i.convert('RGBA').resize((size, int(size * h)), Image.LANCZOS); o.paste(q, (0, int(y))); box.append((0, y / o.height, 1, (y + q.height) / o.height)); y += q.height
    # bleed colour under the transparent parts so edges don't go dark
    a = np.asarray(o).copy(); al = a[..., 3:4] / 255.; import cv2; w = cv2.GaussianBlur(al.astype(np.float32), (0, 0), 6)[..., None]; c = cv2.GaussianBlur((a[..., :3] * al).astype(np.float32), (0, 0), 6) / np.maximum(w, 1e-3); a[..., :3] = np.where(al > .5, a[..., :3], np.where(w > .004, np.clip(c, 0, 255), a[..., :3][al[..., 0] > .5].mean(0))); return Image.fromarray(a), box
def head(h, skin, eye, hair=None, haircol=None, brow='eyebrow001', browcol=(.25, .16, .1), lash='eyelashes02', hairimg=None, hairh=1., **sk):
    """skin, eyes with teeth, and one see-through material for hair, brows and lashes. Returns the materials"""
    P = lambda *p: glob.glob(R + 'P/' + os.path.join(*p))[0]; e0 = img(P('mh/eyes/materials', eye + '_eye.png'), 512); ea = np.asarray(e0.convert('RGBA'))[..., 3]; e = e0.convert('RGB'); te = img(P('mh/teeth/teeth_base/teeth.png'), 512).convert('RGB'); g, bx = stack([(e, 1), (te, 1)], 512)
    ey = h.wear('mh/eyes/high-poly', 'gloss'); ey['uv'] = bx[0]; ey['F'] = [(f, t) for f, t in ey['F'] if ea[int(np.clip(1 - ey['T'][t][:, 1].mean(), 0, .999) * 512), int(np.clip(ey['T'][t][:, 0].mean(), 0, .999) * 512)] > 128]; h.wear('mh/teeth/teeth_base', 'gloss')['uv'] = bx[1]
    L = []; br = img(P('mh/eyebrows', brow, '*.png')).convert('RGBA'); la = img(P('mh/eyelashes', lash, '*.png')).convert('RGBA')
    flat = lambda i, c: Image.merge('RGBA', [Image.new('L', i.size, int(x * 255)) for x in c] + [i.getchannel('A')])
    if hair: L.append((img(hairimg or P(hair, '*diffuse.png'), hue=haircol), hairh))
    L += [(flat(br, browcol), .25), (flat(la, (.06, .04, .04)), .125)]; t, bx = stack(L); k = 0
    if hair: h.hairp = h.wear(hair, 'hair'); h.hairp['uv'] = bx[0]; k = 1
    h.wear('mh/eyebrows/' + brow, 'hair')['uv'] = bx[k]; h.wear('mh/eyelashes/' + lash, 'hair')['uv'] = bx[k + 1]
    return {'skin': dict(tex=img(P(skin, '*.png'), **sk).convert('RGB'), rough=.52, crop=True, size=1024, q=86), 'gloss': dict(tex=g.convert('RGB'), rough=.12), 'hair': dict(tex=t, rough=.55, mask=.42)}
F_ = lambda *p: glob.glob(R + 'P/' + os.path.join(*p))[0]
def mrtex(rough, metal=None, size=1024, r=(0, 1)):
    a = Image.open(rough).convert('L').resize((size, size)); b = Image.open(metal).convert('L').resize((size, size)) if metal else Image.new('L', (size, size), 0); a = a.point(lambda v: int(255 * (r[0] + (r[1] - r[0]) * v / 255))); return Image.merge('RGB', [Image.new('L', (size, size), 255), a, b])
def bumps(i, k=2.5, size=1024):
    """a normal map from the brightness of a photo, for clothes that came without one"""
    import cv2; g = cv2.GaussianBlur(np.asarray(i.convert('L').resize((size, size), Image.LANCZOS)).astype(np.float32) / 255, (0, 0), 1.); x = cv2.Sobel(g, cv2.CV_32F, 1, 0) * k; y = cv2.Sobel(g, cv2.CV_32F, 0, 1) * k; n = np.dstack([-x, y, np.ones_like(g)]); n /= np.linalg.norm(n, axis=2, keepdims=True); return Image.fromarray(((n * .5 + .5) * 255).astype(np.uint8))
S2 = 'suits02/clothes/'
def tail(h, names, y0, z0, y1):
    """ponytail: hang the hair behind the knot on a chain of little springs"""
    g = h.hairp; P = g['P']; on = (P[:, 2] < z0) & (P[:, 1] < y0 + .6); top = P[(P[:, 2] < z0)][:, 1].max(); lo = P[on][:, 1].min(); n = len(names); path = []
    for i in range(n): y = top + (lo - top) * i / n; m = on & (abs(P[:, 1] - y) < (top - lo) / n * .5); path.append(P[m].mean(0) if m.any() else path[-1] + A(0, (lo - top) / n, 0))
    ids = [h.bone(b, names[i - 1] if i else 'head', path[i]) for i, b in enumerate(names)]; W = g['W'].copy(); u = np.clip((top - P[:, 1]) / (top - lo) * n - .25, 0, n - 1.001); i0 = u.astype(int); f = u - i0; k = np.clip((z0 - P[:, 2]) / .12, 0, 1) * on
    W *= (1 - k)[:, None]
    for i in range(n): W[:, ids[i]] += k * ((i0 == i) * (1 - f) + (i0 + 1 == i) * f)
    g['W'] = W
def mira():
    h = Human({'macrodetails/caucasian-female-young': 1, 'macrodetails/universal-female-young-maxmuscle-averageweight': .5, 'macrodetails/universal-female-young-averagemuscle-averageweight': .5, 'expression/units/caucasian/mouth-corner-puller': .35, 'expression/units/caucasian/eye-left-opened-up': .12, 'expression/units/caucasian/eye-right-opened-up': .12, 'cheek/l-cheek-bones-incr': .3, 'cheek/r-cheek-bones-incr': .3}, 1.72)
    b = S2 + 'matcreator_mc-skinsuit_2022'; a = S2 + 'matcreator_mc-scifi-armor_jupiter7'; h.wear(b, 'cloth'); h.wear(a, 'armor')
    m = head(h, 'mh/skins/young_caucasian_female2', 'bluegreen', 'mh/hair/ponytail01', (.78, .3, .1), browcol=(.42, .19, .08)); tail(h, ['tail0', 'tail1', 'tail2', 'tail3'], h.J['head'][1] + 1.2, h.J['head'][2] - 1.15, 0); h.skin('skin'); g = lambda d, k: F_(d, '*' + k + '*')
    m['cloth'] = dict(tex=img(g(b, 'diffuse'), hue=(.03, .2, .21)), normal=img(g(b, 'normal')), mr=mrtex(g(b, 'roughness'), None, 512, (.45, .95)), metal=0, rough=1)
    m['armor'] = dict(tex=img(g(a, 'color'), gain=(.9, 1.04, 1.0)), normal=bumps(Image.open(g(a, 'color')), .7), metal=.6, rough=.38); return h, m, 'duel/mira.glb'
def brumble():
    h = Human({'macrodetails/caucasian-male-old': .55, 'macrodetails/caucasian-male-young': .45, 'macrodetails/universal-male-young-maxmuscle-maxweight': .75, 'macrodetails/universal-male-young-maxmuscle-averageweight': .25, 'expression/units/caucasian/mouth-corner-puller': .5, 'head/head-square': .4, 'chin/chin-width-incr': .4}, 1.98)
    t, p, b = S2 + 'rehmanpolanski_viking_tunic', S2 + 'rehmanpolanski_viking_pants', S2 + 'rehmanpolanski_viking_boots'; h.wear(p, 'pants'); h.wear(b, 'boots'); h.wear(t, 'cloth'); m = head(h, 'mh/skins/old_caucasian_male', 'green', 'mh/hair/short02', (.8, .78, .74), brow='eyebrow010', browcol=(.8, .78, .74), lash='eyelashes01'); h.skin('skin'); I = lambda d: F_(d, '*[vV]iking.png')
    m['cloth'] = dict(tex=img(I(t), gain=(.95, 1.3, .78), sat=1.0), normal=bumps(Image.open(I(t))), rough=.85); m['pants'] = dict(tex=img(I(p), gain=(1.15, 1.05, .95)), normal=bumps(Image.open(I(p))), rough=.9, size=512); m['boots'] = dict(tex=img(I(b), gain=(1.2, 1.05, .9)), normal=bumps(Image.open(I(b))), rough=.7, size=512); return h, m, 'duel/brumble.glb'
def saffron():
    h = Human({'macrodetails/african-male-young': 1, 'macrodetails/universal-male-young-maxmuscle-averageweight': .5, 'macrodetails/universal-male-young-averagemuscle-averageweight': .5, 'expression/units/caucasian/mouth-corner-puller': .3, 'head/head-rectangular': .3}, 1.84)
    c, b, g = S2 + 'thegreatengineer_galactic_warrior_uniform', 'shoes01/clothes/culturalibre_male_boots', 'gloves01/clothes/toigo_gloves_short'; h.wear(c, 'cloth', keep=lambda q, h: q[1] > h.J['shinL'][1] - 1.55); h.wear(b, 'boots', grow=.14); h.wear(g, 'gloves', grow=.03); m = head(h, 'mh/skins/middleage_african_male', 'brown', 'mh/hair/short04', (.07, .06, .06), brow='eyebrow009', browcol=(.05, .04, .04), lash='eyelashes01'); h.skin('skin')
    t = [f for f in glob.glob(R + 'P/' + c + '/*.*g') if not any(k in f.lower() for k in ('norm', 'spec', 'rough', 'metal', 'ao', 'thumb'))][0]; nm = [f for f in glob.glob(R + 'P/' + c + '/*.*g') if 'norm' in f.lower()]
    m['cloth'] = dict(tex=img(t, gain=(1.12, .78, .42)), normal=img(nm[0]) if nm else bumps(Image.open(t), 1.), rough=.7); m['boots'] = dict(tex=img(F_(b, 'boot.png'), gain=(1.1, .7, .55)), rough=.45, size=512); m['gloves'] = dict(tex=img(F_(g, '*UV.png'), hue=(.25, .05, .06)), rough=.5, size=256); return h, m, 'duel/saffron.glb'
def regent():
    h = Human({'macrodetails/caucasian-male-old': .5, 'macrodetails/caucasian-male-young': .5, 'macrodetails/universal-male-young-maxmuscle-averageweight': .5, 'macrodetails/universal-male-young-averagemuscle-averageweight': .5, 'head/head-invertedtriangular': .4}, 1.92)
    r, hl, g, b = S2 + 'donitz_monk_robe', 'hats02/clothes/grinsegold_corinthian_helmet', 'gloves01/clothes/toigo_gloves_short', 'shoes01/clothes/culturalibre_male_boots'; h.wear(b, 'boots'); h.wear(r, 'cloth'); h.wear(g, 'gloves', grow=.02); h.wear(hl, 'armor'); m = head(h, 'mh/skins/old_caucasian_male', 'ice', brow='eyebrow009', browcol=(.7, .7, .75), lash='eyelashes01', hue=None, sat=.35, gain=(.85, .88, 1.)); h.skin('skin')
    m['cloth'] = dict(tex=img(F_(r, '*diffuse.png'), hue=(.09, .07, .22)), normal=img(F_(r, '*normal*')), rough=.88, two=True); m['armor'] = dict(tex=img(F_(hl, '*DIF.png'), sat=.35, gain=(1.05, 1.0, 1.1)), normal=img(F_(hl, '*NOR.png')), mr=mrtex(F_(hl, '*ROUGH.png'), None, 512, (.2, .6)).convert('RGB'), metal=0, rough=1, size=512); mr = m['armor']['mr'].split(); m['armor']['mr'] = Image.merge('RGB', (mr[0], mr[1], mr[0])); m['armor']['metal'] = 1.
    m['gloves'] = dict(tex=img(F_(g, '*UV.png'), hue=(.08, .07, .13)), rough=.45, size=256); m['boots'] = dict(tex=img(F_(b, 'boot.png'), hue=(.07, .06, .1)), rough=.45, size=512); return h, m, 'duel/regent.glb'
ALL = dict(mira=mira, brumble=brumble, saffron=saffron, regent=regent)
def slim(p, tris=30000):
    """fewer triangles, keeping seams and outlines: npm i -g @gltf-transform/cli"""
    import subprocess; g = lambda: json.loads((lambda b: b[20:20 + struct.unpack('<I', b[12:16])[0]])(open(p, 'rb').read())); n = lambda j: sum(j['accessors'][q['indices']]['count'] // 3 for m in j['meshes'] for q in m['primitives']); t = n(g())
    if t > tris: subprocess.run(['gltf-transform', 'simplify', p, p, '--ratio', str(tris / t), '--error', '0.004'], check=True, stdout=subprocess.DEVNULL)
    subprocess.run(['gltf-transform', 'prune', p, p, '--keep-leaves', 'true', '--keep-attributes', 'true'], check=True, stdout=subprocess.DEVNULL); print('slim', t, '→', n(g()), f'{os.path.getsize(p) / 1e3:.0f} KB')
def preview(path, name, H):
    import bpy; from mathutils import Vector; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=path); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = 16; s.cycles.use_denoising = True; s.view_settings.view_transform = 'Standard'
    s.world = bpy.data.worlds.new('w'); s.world.use_nodes = True; b = s.world.node_tree.nodes['Background']; b.inputs[0].default_value = (.5, .55, .7, 1); b.inputs[1].default_value = .6
    for e, r in ((3., (.9, .2, .5)), (2., (-1.1, .3, 3.4))): l = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); l.data.energy = e; l.rotation_euler = r; bpy.context.collection.objects.link(l)
    c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); bpy.context.collection.objects.link(c); s.camera = c
    for k, eye, look, sz in (('', (1.0, -3.7, 1.3), (0, 0, .95), (420, 640)), ('_h', (.2, -.62, H - .08), (0, 0, H - .13), (420, 640)), ('_f', (.95, -.75, H * .55), (.42 * H / 1.8, 0, H * .53), (420, 640))): c.location = eye; c.rotation_euler = (Vector(look) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler(); s.render.resolution_x, s.render.resolution_y = sz; s.render.filepath = f'/home/claude/qa/work/gfx/pv_{name}{k}.png'; bpy.ops.render.render(write_still=True)
if __name__ == '__main__':
    for n in [a for a in sys.argv[1:] if a[0] != '-'] or ALL:
        h, m, p = ALL[n](); p = h.export(p, m); slim(p)
        if '--prev' in sys.argv: preview(p, n, h.height)
