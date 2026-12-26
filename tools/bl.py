"""Blender helpers for making game models. Run with: python3 tools/models/<game>.py   (Blender 5.3 as a module; no GPU, no window)

    import sys; sys.path.insert(0, 'tools'); from bl import *
    reset()
    red = mat('red', '#d8302a', rough=.25, metal=0, coat=.6); steel = mat('steel', '#c8ccd4', rough=.3, metal=1); glow = mat('lamp', '#ffe0a0', emit=6)
    body = box('body', (2, 4, .8), at=(0, 0, .6), mat=red, bevel=.12)          # sizes in metres, Blender axes: z is up, −y is "forward" → becomes +z in the game
    wheel = cyl('wheel_fl', .35, .25, at=(.9, 1.3, .35), rot=(0, 90, 0), mat=steel, bevel=.03)
    ao([body, wheel]); export('racer/car.glb')                                     # assets/models/racer/car.glb; object names survive, so the game can find 'wheel_fl'
Everything else in bpy is available too (modifiers, booleans, curves, text, sculpt-like displacement, geometry from numpy…).
"""
import bpy, bmesh, math, os, sys, contextlib
from mathutils import Vector, Matrix, Euler
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)
def _lin(h): h = h.lstrip('#'); f = lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4; return tuple(f(int(h[i:i+2], 16) / 255) for i in (0, 2, 4)) + (1,)
def mat(name, color='#ffffff', rough=.6, metal=0., emit=0., coat=0., alpha=1., ao=True):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); c = _lin(color)
    b.inputs['Base Color'].default_value = c; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = c; b.inputs['Emission Strength'].default_value = emit
    if coat: b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .08
    if alpha < 1: b.inputs['Alpha'].default_value = alpha; m.surface_render_method = 'BLENDED'
    return m
def _done(o, name, at, rot, m, bevel, smooth, seg=3):
    o.name = o.data.name = name; o.location = at; o.rotation_euler = [math.radians(r) for r in rot]
    if m: o.data.materials.clear(); o.data.materials.append(m)
    if bevel: b = o.modifiers.new('bevel', 'BEVEL'); b.width = bevel; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(40); b.harden_normals = True
    for p in o.data.polygons: p.use_smooth = smooth
    if smooth: sharp(o)
    return o
def sharp(o, deg=40):
    bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(deg)); return o
def box(name, size, at=(0, 0, 0), rot=(0, 0, 0), mat=None, bevel=0.): bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.data.transform(Matrix.Diagonal((*size, 1))); return _done(o, name, at, rot, mat, bevel, True)
def cyl(name, r, h, at=(0, 0, 0), rot=(0, 0, 0), mat=None, bevel=0., seg=32, r2=None):
    bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r if r2 is None else r2, depth=h, vertices=seg); return _done(bpy.context.object, name, at, rot, mat, bevel, True)
def ball(name, r, at=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), mat=None, seg=24): bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=seg, ring_count=seg // 2); o = bpy.context.object; o.data.transform(Matrix.Diagonal((*scale, 1))); return _done(o, name, at, rot, mat, 0, True)
def torus(name, R, r, at=(0, 0, 0), rot=(0, 0, 0), mat=None, seg=48, seg2=14): bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=seg, minor_segments=seg2); return _done(bpy.context.object, name, at, rot, mat, 0, True)
def mesh(name, verts, faces, at=(0, 0, 0), rot=(0, 0, 0), mat=None, bevel=0., smooth=True): m = bpy.data.meshes.new(name); m.from_pydata(verts, [], faces); m.update(); o = bpy.data.objects.new(name, m); bpy.context.collection.objects.link(o); return _done(o, name, at, rot, mat, bevel, smooth)
def lathe(name, profile, at=(0, 0, 0), rot=(0, 0, 0), mat=None, seg=48):
    """profile: [(radius, z), …] from bottom to top, spun around z"""
    V, F, n = [], [], len(profile)
    for i in range(seg): a = i / seg * math.tau; V += [(r * math.cos(a), r * math.sin(a), z) for r, z in profile]
    for i in range(seg):
        j = (i + 1) % seg; F += [(i * n + k, j * n + k, j * n + k + 1, i * n + k + 1) for k in range(n - 1)]
    o = mesh(name, V, F, at, rot, mat); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.to_mesh(o.data); bm.free(); return o
def extrude(name, outline, depth, at=(0, 0, 0), rot=(0, 0, 0), mat=None, bevel=0.):
    """outline: [(x, y), …] drawn flat, extruded along z"""
    n = len(outline); V = [(x, y, 0) for x, y in outline] + [(x, y, depth) for x, y in outline]; F = [tuple(reversed(range(n))), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]; o = mesh(name, V, F, at, rot, mat, bevel); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o
def text(name, s, size=1., depth=.1, at=(0, 0, 0), rot=(0, 0, 0), mat=None, bevel=.01): bpy.ops.object.text_add(); o = bpy.context.object; d = o.data; d.body = s; d.size = size; d.extrude = depth / 2; d.bevel_depth = bevel; d.align_x = d.align_y = 'CENTER'; bpy.ops.object.convert(target='MESH'); return _done(bpy.context.object, name, at, rot, mat, 0, True)
def cut(o, tool, op='DIFFERENCE'): m = o.modifiers.new('bool', 'BOOLEAN'); m.object = tool; m.operation = op; m.solver = 'EXACT'; apply(o); bpy.data.objects.remove(tool); return o
def apply(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.convert(target='MESH'); return o
def parent(child, par): child.parent = par; child.matrix_parent_inverse = par.matrix_world.inverted(); return child
def join(objs, name):
    for o in objs: apply(o)
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = o.data.name = name; return o
def ao(objs, strength=.8, samples=24, dist=1.0, subdiv=0):
    """Bake soft contact shadows into vertex colours (multiplied into the material in the game). Needs enough vertices: subdiv=1..2 adds some."""
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = samples
    if not s.world: s.world = bpy.data.worlds.new('w')
    s.world.light_settings.distance = dist
    for o in objs:
        if subdiv: m = o.modifiers.new('sub', 'SUBSURF'); m.subdivision_type = 'SIMPLE'; m.levels = m.render_levels = subdiv
        apply(o)
        for a in list(o.data.color_attributes): o.data.color_attributes.remove(a)
        o.data.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER'); o.data.color_attributes.active_color_index = 0
        if not o.data.materials: o.data.materials.append(mat(o.name + '_m'))
    for o in objs:
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; s.render.bake.target = 'VERTEX_COLORS'
        with open(os.devnull, 'w') as n, contextlib.redirect_stdout(n): bpy.ops.object.bake(type='AO')
        for d in o.data.color_attributes[0].data: v = 1 - strength * (1 - d.color[0]); d.color = (v, v, v, 1)
def export(path, objs=None):
    p = os.path.join(ROOT, 'assets/models', path); os.makedirs(os.path.dirname(p), exist_ok=True); bpy.ops.object.select_all(action='SELECT' if objs is None else 'DESELECT'); [o.select_set(True) for o in objs or []]
    bpy.ops.export_scene.gltf(filepath=p, export_format='GLB', use_selection=True, export_apply=True, export_yup=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True); print('exported', p, os.path.getsize(p) // 1024, 'KB'); return p
def preview(path='/tmp/preview.png', eye=(6, -8, 5), look=(0, 0, .8), size=(900, 600), samples=24):
    """Render what you've made (Cycles, CPU) so you can look at it before using it."""
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = samples; s.cycles.use_denoising = True; s.render.resolution_x, s.render.resolution_y = size; s.render.filepath = path
    c = bpy.data.objects.new('_cam', bpy.data.cameras.new('_cam')); bpy.context.collection.objects.link(c); c.location = eye; c.rotation_euler = (Vector(look) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler(); s.camera = c
    l = bpy.data.objects.new('_sun', bpy.data.lights.new('_sun', 'SUN')); l.data.energy = 3; l.data.angle = .2; l.rotation_euler = (.8, .2, .6); bpy.context.collection.objects.link(l)
    if not s.world: s.world = bpy.data.worlds.new('w')
    s.world.use_nodes = True; bg = next((n for n in s.world.node_tree.nodes if n.type == 'BACKGROUND'), None)
    if bg: bg.inputs[0].default_value = (.6, .75, 1, 1); bg.inputs[1].default_value = .6
    bpy.ops.render.render(write_still=True); [bpy.data.objects.remove(o) for o in (c, l)]; print('preview', path)
