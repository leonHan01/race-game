"""blender -b -t 1 --factory-startup --python-exit-code 1 -P scripts/blender-pass-furniture.py
Metres, +X across the road, +Y downhill, Z up. Front faces look towards -Y.
"""
import bpy
import json
import numpy as np
from pathlib import Path
from math import pi, sin, cos

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
parts, pts, faces, colors = {}, [], [], []
steel, dark, zinc = (.33,.38,.405), (.08,.099,.108), (.61,.66,.67)
black, amber, white = (.009,.013,.016), (1.16,.59,.025), (.91,.95,.92)

def face(coords, tint):
    coords = list(coords)
    faces.append(tuple(range(len(pts),len(pts)+len(coords))))
    pts.extend(coords)
    colors.extend([tint]*len(coords))

def finish(name, dx):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(pts,[],faces)
    assert not mesh.validate(), name
    mesh.update()
    obj = bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    obj.location.x = dx
    layer = mesh.color_attributes.new('Tint','FLOAT_COLOR','POINT')
    for v,c in zip(layer.data,colors):
        v.color = (*c,1)
    mat = bpy.data.materials.new(name)
    if not mat.node_tree: mat.use_nodes=True
    t = mat.node_tree
    tint = t.nodes.new('ShaderNodeVertexColor')
    tint.layer_name = 'Tint'
    t.links.new(tint.outputs[0],t.nodes.get('Principled BSDF').inputs['Base Color'])
    mesh.materials.append(mat)
    mesh.calc_loop_triangles()
    parts[name] = dict(p=[round(a*1000) for x,y,z in pts for a in (x,z,-y)],
                       c=[round(a*1000) for c in colors for a in c],
                       i=[i for tri in mesh.loop_triangles for i in tri.vertices])
    print(name,len(mesh.loop_triangles))
    pts.clear()
    colors.clear()
    faces.clear()
    return mesh

def walls(path,z0,z1,tint):
    for a,b in zip(path,path[1:]):
        face([(*a,z0),(*b,z0),(*b,z1),(*a,z1)],tint)

def plate(path,y,tint):
    face(((x,y,z) for x,z in path),tint)

def rect(x,z,w,h,y,c):
    plate([(x+w*s*.5,z+h*t*.5) for s,t in [(-1,-1),(1,-1),(1,1),(-1,1)]],y,c)

# Open galvanised C section with return lips, block-out and a folded
# top bracket. A single instance serves either side by rotating 180 degrees.
post = [(.287,.046),(.287,.076),(.172,.076),(.172,-.076),(.287,-.076),(.287,-.046)]
walls(post,-.46,.854,steel)
face([(x,y,.855) for x,y in post[1:-1]],zinc)
for s in [-1,1]:
    rect(.13,.62,.092,.205,.059*s,dark)
    rect(.198,.915,.068,.21,.019*s,steel)
    rect(.157,.983,.146,.166,.021*s,black)
    rect(.157,.983,.116,.137,.024*s,zinc)
    rect(.157,.983,.096,.118,.027*s,(1.55,.35,.023) if s<0 else (1.25,1.3,1.27))
    rect(.157,1.019,.084,.013,.029*s,(1.61,.73,.15) if s<0 else (1.5,1.52,1.45))
finish('post',0)

# Formed W-beam with rolled edges. Export its cross section for sweeping
# through the track stations, preserving the two contact crests at X=0.
section=[(.125,.466,.42),(.087,.447,.66),(.008,.49,.86),(0,.526,1.11),
         (.083,.617,.41),(.083,.641,.62),(0,.725,1.13),(.009,.762,.91),
         (.097,.805,1.29),(.129,.783,.63)]
for a,b in zip(section,section[1:]):
    face([(a[0],-2,a[1]),(a[0],2,a[1]),(b[0],2,b[1]),(b[0],-2,b[1])],
         tuple(v*(a[2]+b[2])*.5 for v in zinc))
beam = finish('beam',0)
# Unfold along the steel, not the vertical axis, to keep fasteners circular.
path = np.array(section)[:,:2]
arc = np.r_[0,np.cumsum(np.linalg.norm(np.diff(path,axis=0),axis=1))]
parts['beam'] = [(*row,round(.01+.98*t/arc[-1],6)) for row,t in zip(section,arc)]

# Tile the overlapped seam, washers, domed bolts and streaks once per
# steel panel. The baked relief takes no extra triangles along the route.
h,w = 128,1024
v,u = (np.indices((h,w),dtype=np.float32)+.5)/(np.array([h,w],dtype=np.float32)[:,None,None])
x,z = (u-.5)*4,(v-.01)*arc[-1]/.98
rng = np.random.default_rng(9157)
def bell(t): return np.exp(-t*t)
a = .845 + .03*rng.standard_normal(u.shape) + .013*rng.standard_normal((h,1))
a += .058*np.sin(13*z+2*pi*u) + .015*np.sin(z*460+sin(pi*.2))
a -= .48*bell((x-.158)/.007)+.135*bell((x-.171)/.017)
a += .14*bell((x-.148)/.005)
a -= .089*(x<.157)*(x>-.145)
rust = .12*bell((z-arc[1])/.035)
for xx,height in [(s*.102,h) for s in [-1,1] for h in [.506,.571,.686,.743]]+[(0,.628)]:
    zz=np.interp(height,path[1:-1,1],arc[1:-1])
    dx,dz = x-xx,z-zz
    r = np.hypot(dx,dz)
    a -= .46*bell((r-.021)/.005)+.26*bell((dx-.005)/.022)*bell((dz+.017)/.016)
    a += .18*(r<.016)+.24*bell((r-.014)/.003)
    a += np.clip(dz*27,-.48,.4)*(r<.016)
    rust += .36*bell(dx/.009)*bell(dz/.067)*(dz<-.02)
rust += .18*bell((x-.168)/.014)
img = bpy.data.images.new('Spliced zinc',width=w,height=h,alpha=False)
img.colorspace_settings.name='Non-Color'
img.pixels.foreach_set(np.clip(np.stack([a-.11*rust,a-.47*rust,a-.72*rust,np.ones_like(a)],-1),0,1).astype(np.float32).ravel())
img.filepath_raw=str(root/'public/scenery/guardrail.png')
img.file_format='PNG'
img.save()
img.pack()
uv=beam.uv_layers.new(name='Panel')
for loop in beam.loops:
    p=beam.vertices[loop.vertex_index].co
    k=np.argmin(np.linalg.norm(path-(p.x,p.z),axis=1))
    uv.data[loop.index].uv=(p.y/4+.5,parts['beam'][k][3])
tree=beam.materials[0].node_tree
tex=tree.nodes.new('ShaderNodeTexImage')
tex.image=img
mix=tree.nodes.new('ShaderNodeMixRGB')
mix.blend_type='MULTIPLY'
mix.inputs[0].default_value=1
shader=tree.nodes.get('Principled BSDF')
tree.links.new(shader.inputs['Base Color'].links[0].from_socket,mix.inputs[1])
tree.links.new(tex.outputs[0],mix.inputs[2])
tree.links.new(mix.outputs[0],shader.inputs['Base Color'])

def rounded(w,h,r,z,angle=0):
    coords=[]
    for j in range(4):
        for k in range(3):
            a=(j+k*.5)*pi/2
            x=(w/2-r)*(1 if j in (0,3) else -1)+r*cos(a)
            t=(h/2-r)*(1 if j<2 else -1)+r*sin(a)
            coords.append((x*cos(angle)-t*sin(angle),z+x*sin(angle)+t*cos(angle)))
    return coords

def panel(w,h,z,color,angle=0):
    shape=rounded(w,h,.072,z,angle)
    plate(reversed(shape),.009,steel)
    for a,b in zip(shape,shape[1:]+shape[:1]):
        face([(a[0],-.036,a[1]),(a[0],.009,a[1]),(b[0],.009,b[1]),(b[0],-.036,b[1])],zinc)
    # Concentric rings share edges, avoiding coplanar layered sign faces.
    for inset,c in [(.019,color),(.043,black)]:
        inner=rounded(w-2*inset,h-2*inset,.072-inset,z,angle)
        for j in range(len(shape)):
            plate([shape[j-1],shape[j],inner[j],inner[j-1]],-.036,c)
        shape=inner
    plate(shape,-.036,color)

def support(z,height,spacing,width):
    path=[(.051*cos(i*pi/4),.088+.051*sin(i*pi/4)) for i in range(8)]
    walls(path+[path[0]],-.53,height,steel)
    face([(x,y,height) for x,y in path],zinc)
    for s in [-1,1]:
        h=z+spacing*s
        rect(0,h,width,.078,.035,zinc)
        face([(x,y,h+.039) for x,y in [(-width/2,.009),(width/2,.009),(width/2,.035),(-width/2,.035)]],steel)
        rect(0,h,.141,.092,.148,dark)
        for x in [-.043,.043]:
            rect(x,h,.023,.023,.153,zinc)
        for x in [-.36*width,.36*width]:
            plate([(x+.015*cos(i*pi/3),h+.015*sin(i*pi/3)) for i in range(6)],-.044,steel)

panel(1.05,1.31,1.93,amber)
support(1.93,2.47,.37,.86)
plate([(-.37,1.93),(.068,1.364),(.397,1.364),(-.03,1.93),(.397,2.496),(.068,2.496)],-.041,black)
finish('chevron',2)

def label(text,z,height,y,color):
    curve=bpy.data.curves.new('type','FONT')
    curve.body=text
    curve.align_x='CENTER'
    curve.align_y='CENTER'
    curve.resolution_u=2
    curve.fill_mode='FRONT'
    ob=bpy.data.objects.new('lettering',curve)
    bpy.context.collection.objects.link(ob)
    deps=bpy.context.evaluated_depsgraph_get()
    obj=ob.evaluated_get(deps)
    mesh=obj.to_mesh()
    mesh.calc_loop_triangles()
    vertices=[v.co for v in mesh.vertices]
    mid=(max(v.y for v in vertices)+min(v.y for v in vertices))/2
    scale=height/(max(v.y for v in vertices)-min(v.y for v in vertices))
    for f in mesh.loop_triangles:
        plate([(vertices[i].x*scale,z+(vertices[i].y-mid)*scale) for i in f.vertices],y,color)
    obj.to_mesh_clear()
    bpy.data.objects.remove(ob,do_unlink=True)
    bpy.data.curves.remove(curve)

for side,name in [(-1,'left'),(1,'right')]:
    panel(1.09,1.09,2.28,amber,pi/4)
    support(2.28,2.81,.236,.79)
    # Continuous bent arrow with a closed head.
    line=[(-.137,-.406),(-.137,-.075)]
    for i in range(1,8):
        a=i*pi/14
        line.append((-.337+.2*cos(a),-.075+.2*sin(a)))
    line.extend([(-.337,-.01),(-.567,.213),(-.337,.433),(-.337,.3)])
    for i in range(6,-1,-1):
        a=i*pi/14
        line.append((-.337+.375*cos(a),-.075+.375*sin(a)))
    line.append((.038,-.406))
    plate([(-side*(x+.144),2.28+z) for x,z in line],-.042,black)
    panel(.85,.35,1.301,white)
    label('80 m',1.301,.175,-.042,black)
    finish(name,4 if side<0 else 6)

for n in range(1,5):
    panel(.93,1.21,1.99,(.018,.189,.149))
    support(1.99,2.49,.404,.81)
    rect(0,2.16,.753,.012,-.042,white)
    label('SPLIT',2.349,.153,-.043,white)
    label('0'+str(n),1.799,.468,-.043,white)
    finish('split'+str(n),6+1.55*n)

bpy.ops.wm.save_as_mainfile(filepath=str(root/'art/pass-furniture.blend'),compress=True)
(root/'src/render/generated/pass-furniture.json').write_text(json.dumps(parts,separators=(',',':'))+'\n')
