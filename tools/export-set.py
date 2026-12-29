import bpy as b,numpy as np,json,gzip,collections
from pathlib import Path
dest=Path(__file__).resolve().parents[1]/'public/production.bin'
parts=collections.defaultdict(list)
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from backstage import backstage
for name,vertices in backstage().items():
 parts[(1,name,False)].append(np.array(vertices))
for sc in list(b.data.scenes):
 k=int(sc.name[:2])
 if k<3:continue
 b.context.window.scene=sc
 sc.frame_set(1)
 dg=b.context.evaluated_depsgraph_get()
 for obj in sc.objects:
  if obj.type!='MESH' or obj.name.startswith(('Fan_','Performer','Line array','CORE AVL','Stage haze','Shaft','Atmosphere','Concrete','Dark console','Defocused stage','Meter')):continue
  o=obj.evaluated_get(dg);m=o.data
  if not o.material_slots:print('skip',obj.name);continue
  mat=o.material_slots[0].material.name
  v=np.empty(len(m.vertices)*3,'f');m.vertices.foreach_get('co',v)
  M=np.array(o.matrix_world)
  v=v.reshape(-1,3)@M[:3,:3].T+M[:3,3]
  m.calc_loop_triangles()
  idx=np.empty(len(m.loop_triangles)*3,'i');m.loop_triangles.foreach_get('vertices',idx)
  if k==3:v=v*2.1+[0,-13.794,1.15]
  if not idx.size:continue
  v=v[:,[0,2,1]];v[:,2]*=-1
  if k==3 and obj.name.startswith(('Monitor','Signal')): mat='screen/'+mat
  if k==4 and obj.name.startswith(('DJ booth','Booth trim','CDJ','Deck controls')): mat='booth/'+mat
  parts[(k,mat,obj.name.startswith('Switch'))].append(v[idx])
buf=[];meta=[]
for key,vs in parts.items():
 p=np.concatenate(vs)
 low=p.min(axis=0);span=np.maximum(p.max(axis=0)-low,.00001)
 q=np.round((p-low)*65535/span).astype('uint16')
 q,i=np.unique(q,axis=0,return_inverse=True)
 meta.append([*key,low.tolist(),span.tolist(),len(q),i.size])
 buf.extend((q.tobytes(),i.astype('uint32').tobytes()))
 print(key,len(q),len(i))
with gzip.open(dest,'wb',compresslevel=6) as f:f.write(json.dumps(meta).encode()+b'\n'+b''.join(buf))
