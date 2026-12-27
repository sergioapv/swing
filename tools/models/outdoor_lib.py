"""Extra helpers for the outdoor games' models: melt(): many coloured parts → one mesh with colours × contact shadows in its vertices (one draw call per finish)."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); from bl import *
import random, colorsys
FIN = {}
def fresh(): reset(); FIN.clear()
def finish(kind):
    if kind not in FIN: FIN[kind] = {'matte': dict(rough=.8), 'satin': dict(rough=.42), 'gloss': dict(rough=.16, coat=.5), 'metal': dict(rough=.28, metal=1), 'glow': dict(rough=.6, emit=0)}[kind]; FIN[kind] = mat('fin_' + kind, '#ffffff', **FIN[kind]); t = FIN[kind].node_tree; a = t.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Color'; t.links.new(a.outputs[0], next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'])
    return FIN[kind]
def M(col, kind='matte'):
    n = col + '|' + kind; m = bpy.data.materials.get(n) or mat(n, col); m['c'] = list(_l(col)); m['k'] = kind; return m
def _l(h): h = h.lstrip('#'); f = lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4; return tuple(f(int(h[i:i+2], 16) / 255) for i in (0, 2, 4))
def melt(objs, name, strength=.75, dist=.6, samples=20, paint=None, origin=None, subdiv=0):
    """bake AO on each part (others cast shadow), multiply by its material colour (or paint(co, normal, base) → rgb), join"""
    ao(objs, strength=strength, dist=dist, samples=samples, subdiv=subdiv)
    for o in objs:
        me = o.data; ca = me.color_attributes[0].data; mw = o.matrix_world; ks = []
        for s in o.material_slots: ks.append((tuple(s.material.get('c', (1, 1, 1))), s.material.get('k', 'matte')))
        for p in me.polygons:
            c, k = ks[p.material_index] if ks else ((1, 1, 1), 'matte')
            for li in p.loop_indices:
                v = ca[li].color[0]; q = c
                if paint: r = paint(mw @ me.vertices[me.loops[li].vertex_index].co, p.normal, c); q = r if r else c
                ca[li].color = (q[0] * v, q[1] * v, q[2] * v, 1)
        for i, s in enumerate(o.material_slots): s.material = finish(ks[i][1])
    o = join(objs, name)
    # one slot per finish
    seen = {}; idx = []
    for i, s in enumerate(o.material_slots): seen.setdefault(s.material.name, len(seen)); idx.append(seen[s.material.name])
    pi = [idx[p.material_index] for p in o.data.polygons]; o.data.materials.clear()
    for n in seen: o.data.materials.append(bpy.data.materials[n])
    for p, i in zip(o.data.polygons, pi): p.material_index = i
    if origin is not None:
        d = Vector(origin); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); o.data.transform(Matrix.Translation(-d)); o.location = d
    return o
def curve(name, pts, r0, r1=None, m=None, seg=10, res=4):
    """a tapered round rod through points"""
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1; cu.bevel_resolution = max(1, seg // 4); cu.use_fill_caps = True; cu.resolution_u = res; s = cu.splines.new('BEZIER'); s.bezier_points.add(len(pts) - 1); r1 = r0 if r1 is None else r1
    for i, p in enumerate(pts): b = s.bezier_points[i]; b.co = p; b.handle_left_type = b.handle_right_type = 'AUTO'; b.radius = r0 + (r1 - r0) * i / max(1, len(pts) - 1)
    o = bpy.data.objects.new(name, cu); bpy.context.collection.objects.link(o); apply(o)
    if m: o.data.materials.clear(); o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
    return o
def grid(name, f, nu, nv, m=None, closeu=False):
    """surface from f(u, v) → (x, y, z), u, v in 0..1"""
    V = [f(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + (0 if closeu else 1))]; w = nu + (0 if closeu else 1); F = [(j * w + i, j * w + (i + 1) % w, (j + 1) * w + (i + 1) % w, (j + 1) * w + i) for j in range(nv) for i in range(nu)]
    o = mesh(name, V, F, mat=m); sharp(o, 60); return o

def sheet(files, out, w=400, h=400, cols=4):
    from PIL import Image
    o = Image.new('RGB', (w * cols, h * math.ceil(len(files) / cols)))
    for i, f in enumerate(files): m = Image.open(f).convert('RGB'); m.thumbnail((w, h)); o.paste(m, (i % cols * w, i // cols * h))
    o.save(out)
