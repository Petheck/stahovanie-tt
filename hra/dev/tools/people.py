"""blender -b --disable-autoexec -P tools/people.py -- extracted-directory output-directory"""
import bpy,bmesh,sys,glob,os,struct,json,subprocess,re
root,dest=map(os.path.abspath,sys.argv[-2:])
for name in sorted(os.listdir(root)):
 if '(' in name or name.startswith('michael-'):continue
 os.chdir(root+'/'+name)
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.import_scene.fbx(filepath=os.path.abspath(glob.glob('source/*.fbx')[0]),use_anim=False)
 bpy.context.view_layer.update()
 obs=[o for o in bpy.context.scene.objects if o.type=='MESH']
 pts=[o.matrix_world@v.co for o in obs for v in o.data.vertices]
 floor=min(v.z for v in pts); scale=1.83/(max(v.z for v in pts)-floor)
 textures={os.path.basename(f).lower()[:-4]:f for f in glob.glob('textures/*png')}
 if name=='gta-v-claude':
  # Zdrojový model končí pri manžetách. Doplň ruky z prvej dodanej postavy.
  before=set(bpy.context.scene.objects)
  agent=root+'/gta-v-agent-ulp/'
  bpy.ops.import_scene.fbx(filepath=glob.glob(agent+'source/*.fbx')[0],use_anim=False)
  hand=next(o for o in bpy.context.scene.objects if o not in before and o.type=='MESH' and o.data.materials[0].name.startswith('hand'))
  hand.matrix_world.translation.z+=floor
  obs.append(hand); textures['hand_diff_000_a_whi']=agent+'textures/hand_diff_000_a_whi.png'
 mats={}; idx={}; data=bytearray(); groups={}
 for o in obs:
  if len(o.data.vertices)>4000:
   bm=bmesh.new();bm.from_mesh(o.data)
   bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.000001)
   bm.to_mesh(o.data);bm.free()
  if len(o.data.vertices)>5000:
   mod=o.modifiers.new('lod','DECIMATE');mod.ratio=5000/len(o.data.vertices)
  ob=o.evaluated_get(bpy.context.evaluated_depsgraph_get());m=ob.to_mesh()
  m.calc_loop_triangles()
  bones=[g.name.lower() for g in o.vertex_groups]
  for t in m.loop_triangles:
   mat=m.materials[t.material_index]; key=re.sub(r'\.\d+$','',mat.name.lower())
   if key not in mats:
    tex=textures.get(key)
    if 'survivor' in name:tex=textures['olho_basecolor' if key=='olho' else 'personagem_basecolor']
    if key=='2222':tex=textures['head_diff_000_a_whi']
    if 'lance' in name and key=='uppr_diff_011_a_whi':tex=textures['hand_diff_000_a_bla']
    if key=='jbib_normal_008':tex=textures['jbib_diff_008_a_uni']
    if not tex:tex=next((v for k,v in textures.items() if k.startswith(key.split('_')[0]+'_diff')),None)
    if not tex:print('MISSING',name,key,flush=True)
    mats[key]=tex
   group=groups.setdefault(key,[])
   for vi,li in zip(t.vertices,t.loops):
    v=m.vertices[vi]; p=ob.matrix_world@v.co
    x,y,z=-p.x*scale,(p.z-floor)*scale,p.y*scale
    u,w=m.uv_layers.active.data[li].uv
    weights={}
    for g in v.groups:
     b=bones[g.group];side=4 if x>0 else 0
     j=0
     if any(q in b for q in ['thigh','calf','foot','toe','knee']):j=1+side+int('thigh' not in b)
     elif any(q in b for q in ['upperarm','forearm','hand','finger','elbow','wrist']):j=3+side+int('upperarm' not in b)
     elif 'head' in b or 'hair' in b or 'facial' in b:j=9
     weights[j]=weights.get(j,0)+g.weight
    if not weights:
     j=(4 if x>0 else 0)
     weights={j+1+int(y<.46) if y<.93 else j+3+int(y<1.24) if abs(x)>.245 else 9 if y>1.55 else 0:1}
    # Konzistentný ohyb cez švy saka a rukavíc aj pri rozdielnych názvoch kostí.
    if abs(x)>.265 and y>.71:
     j=7 if x>0 else 3
     bend=min(1,max(0,(1.31-y)/.16))
     weights={j:1-bend,j+1:bend}
    if 'survivor' in name and y>.8 and abs(x)>.15:
     j=7 if x>0 else 3
     arm=min(1,max(0,(abs(x)-.161)/.074))*min(1,max(0,(1.56-y)/.092))
     bend=min(1,max(0,(1.31-y)/.16))
     weights={0:1-arm,j:arm*(1-bend),j+1:arm*bend}
    if 'survivor' in name and y<.95 and abs(x)<.255:
     j=5 if x>0 else 1
     knee=min(1,max(0,(.555-y)/.12))
     hip=min(1,max(0,(y-.76)/.19))
     weights={0:hip,j:(1-hip)*(1-knee),j+1:knee}
    pair=sorted(weights,key=weights.get,reverse=True)[:2]
    a=pair[0];b=pair[-1];f=round(255*weights[b]/(weights[b]+weights[a]+1e-8)) if a!=b else 0
    code=struct.pack('<5h3B',*[round(k*10000) for k in (x,y,z,max(-3,min(u,3)),max(-3,min(w,3)))],a,b,f)
    if code not in idx:idx[code]=len(idx);data.extend(code)
    group.append(idx[code])
  ob.to_mesh_clear()
 out=dest+'/'+name;os.makedirs(out,exist_ok=True)
 info=[]
 for k,indices in groups.items():
  tex=mats[k]
  if tex:
   subprocess.run(['convert',tex,'-thumbnail','512x512>' if k.startswith(('head','uppr','jbib','tripo')) else '256x256>','-quality','85',out+'/'+k+'.webp'],check=True)
  info.append([k,len(indices),bool(tex)])
  data.extend(struct.pack('<%dH'%len(indices),*indices))
 open(out+'/mesh','wb').write(data)
 json.dump([len(idx),info],open(out+'/info','w'))
 print('DONE',name,len(idx),flush=True)
