"""Blender 4.3 --background --factory-startup --disable-autoexec -P tools/vegetation.py -- MODEL_DIR
MODEL_DIR obsahuje realistic_trees1.fbx, Grass.fbx a SM_LittleRock_01.fbx.
Ukladáme iba zjednodušenú geometriu v mm. Textúry sa zo zdrojových scén neexportujú.
"""
from pathlib import Path
import base64
import random
import struct
import sys
import bpy
import bmesh

root = Path(sys.argv[sys.argv.index('--') + 1])
out = Path(__file__).resolve().parents[1] / 'src/098k_meshdata.js'
randomizer = random.Random(1837)
data = bytearray()


def load(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=str(root / name), use_anim=False)
    bpy.context.view_layer.update()
    return sorted((o for o in bpy.context.scene.objects if o.type == 'MESH'), key=lambda o: o.name)


def write(points):
    data.extend(struct.pack('<H', len(points)))
    for p in points:
        data.extend(struct.pack('<hhh', *(round(v * 1000) for v in (p.x, p.z, -p.y))))


def mesh(obj, mat, ratio):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    if mat is not None:
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index != mat], context='FACES')
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=.0002)
    # Na prvom modeli sú aj tisíce samostatných drobných konárikov.
    if obj.name == 'tree1':
        seen, small = set(), []
        for v in bm.verts:
            if v in seen:
                continue
            group, stack = set(), [v]
            while stack:
                a = stack.pop()
                if a in group:
                    continue
                group.add(a)
                stack.extend(e.other_vert(a) for e in a.link_edges)
            seen.update(group)
            if len(group) < 56:
                small.extend(group)
        bmesh.ops.delete(bm, geom=small, context='VERTS')
    bm.to_mesh(obj.data)
    bm.free()
    if ratio < 1:
        m = obj.modifiers.new('LOD', 'DECIMATE')
        m.ratio = ratio
    evaluated = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    result = evaluated.to_mesh()
    result.calc_loop_triangles()
    write([obj.matrix_world @ v.co - origin for v in result.vertices])
    data.extend(struct.pack('<H', len(result.loop_triangles)))
    for tri in result.loop_triangles:
        data.extend(struct.pack('<3H', *tri.vertices))
    print(obj.name, len(result.vertices), len(result.loop_triangles))
    evaluated.to_mesh_clear()


for obj in load('realistic_trees1.fbx'):
    pts = [obj.matrix_world @ v.co for v in obj.data.vertices]
    roots = [p for p in pts if p.z < .1]
    origin = sum(roots, roots[0].copy() * 0) / len(roots)
    # Pôvodný priestorový tvar koruny a smery okrajových listov.
    leaves = [p for p in obj.data.polygons if p.material_index == 0]
    sample = randomizer.sample(leaves, 720)
    write([pts[i] - origin for p in sample for i in p.vertices])
    mesh(obj, 1, .19 if obj.name == 'tree1' else 1)

for obj in load('Grass.fbx'):
    pts = [obj.matrix_world @ v.co for v in obj.data.vertices]
    blades = []
    for i in range(0, len(pts)-5, 6):
        base = (pts[i] + pts[i+1]) * .5
        blade = [v - base for v in pts[i:i+6]]
        if .044 < blade[-1].z < .2:
            blades.append(blade)
    write([v for blade in randomizer.sample(blades, 24) for v in blade])

stone = load('SM_LittleRock_01.fbx')[0]
origin = sum((stone.matrix_world @ v.co for v in stone.data.vertices), stone.location * 0) / len(stone.data.vertices)
mesh(stone, None, .21)
out.write_text('// Generované cez tools/vegetation.py\nconst GROVE_DATA = "'+base64.b64encode(data).decode()+'";\n')
