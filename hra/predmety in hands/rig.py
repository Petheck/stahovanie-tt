"""blender -b --disable-autoexec -P rig.py -- /path/to/extracted-archives"""
import bpy,bmesh,glob,sys,json,base64,os
from mathutils import Vector
from pathlib import Path
src=Path(sys.argv[-1])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=str(next((src/'gta-v-agent-ulp/source').glob('*.fbx'))),use_anim=False)
bpy.context.view_layer.update()
objects=bpy.context.scene.objects
arm=next(o for o in objects if o.type=='ARMATURE')
hand=next(o for o in objects if o.type=='MESH' and o.data.materials[0].name.startswith('hand'))
bones=['SKEL_R_Hand']+['SKEL_R_Finger%d%d'%(i,j) for i in range(5) for j in range(3)]
heads=[arm.matrix_world@arm.data.bones[n].head_local for n in bones]
origin=(heads[4]+heads[13])*.5
z=(heads[0]-origin).normalized()
y=(heads[4]-heads[13]).normalized()
x=y.cross(z).normalized()
y=z.cross(x)
def point(q):
 return [round(940*(q-origin).dot(axis),2) for axis in (x,y,z)]
joints=[point(q) for q in heads]
print('JOINTS',joints)
bm=bmesh.new();bm.from_mesh(hand.data)
bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.000001)
bm.to_mesh(hand.data);bm.free()
mod=hand.modifiers.new('smooth','SUBSURF');mod.levels=1
ob=hand.evaluated_get(bpy.context.evaluated_depsgraph_get());m=ob.to_mesh()
m.calc_loop_triangles()
verts=[];idx=[];seen={};uv=m.uv_layers.active.data
for face in m.loop_triangles:
 if (ob.matrix_world@m.vertices[face.vertices[0]].co).x>0:continue
 for j,li in zip(face.vertices,face.loops):
  u,t=uv[li].uv
  k=(j,round(u,5),round(1-t,5))
  if k not in seen:
   seen[k]=len(verts)
   vert=m.vertices[j];pos=point(ob.matrix_world@vert.co)
   weights={}
   for g in vert.groups:
    name=hand.vertex_groups[g.group].name
    b=bones.index(name) if name in bones else 0
    weights[b]=weights.get(b,0)+g.weight
   pairs=sorted(weights.items(),key=lambda pair:-pair[1])[:4]
   verts.append(pos+list(k[1:])+[num for i,w in pairs if w>.0005 for num in (i,round(w,4))])
  idx.append(seen[k])
print('RANGES',len(verts),[(min(r[i] for r in verts),max(r[i] for r in verts)) for i in range(5)])
bm=bmesh.new();bm.from_mesh(m)
print('BOUNDARY',[point(ob.matrix_world@v.co) for v in bm.verts if v.is_boundary and (ob.matrix_world@v.co).x<0][:28]);bm.free()
def png(name):
 return 'data:image/png;base64,'+base64.b64encode((src/'gta-v-michael-de-santa-2025/textures'/name).read_bytes()).decode()
data=dict(verts=verts,idx=idx,joints=joints,color=png('hand_diff_000_a_whi.png'),normal=png('hand_normal_000.png'),spec=png('hand_spec_000.png'))
Path(__file__).with_name('rig.js').write_text('const PALM='+json.dumps(data,separators=(',',':'))+';\n')
