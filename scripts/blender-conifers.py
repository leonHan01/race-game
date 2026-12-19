"""blender -b -t 1 --factory-startup --python-exit-code 1 -P scripts/blender-conifers.py

Bake four original spruce silhouettes in one orthographic pass. Top row:
treeline trees. Bottom row: individual sprays for the folded 3D boughs.
The mesh in the second collection is the runtime crown, in metres.
"""
from pathlib import Path
from random import Random
from math import pi, sin, cos, hypot
import json
import bpy

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
rng = Random(41027)
rand = rng.uniform
scene = bpy.context.scene
coords, colors, faces = [], [], []

# Outline a tapered stem in the projection plane. Layer depth follows the
# parent twig so shadowed and sunlit shoots interleave through the crown.
def stem(x,y,u,v,w,t,depth,shade,wood=False):
    n = len(coords)
    r = max(.00001, hypot(u-x,v-y))
    a,b = (y-v)/r,(u-x)/r
    coords.extend([(x+a*w,y+b*w,depth),(x-a*w,y-b*w,depth),
                   (u-a*t,v-b*t,depth+.00001),(u+a*t,v+b*t,depth+.00001)])
    dark,light = ((.12,.067,.038),(.23,.153,.085)) if wood else ((.019,.059,.043),(.161,.248,.078))
    colors.extend([tuple(k*shade for k in tone) for tone in (dark,dark,light,light)])
    faces.append((n,n+1,n+2,n+3))

def spray(x,y,dx,dy,width,z,tone,dense):
    # Alternating lateral shoots, each with its own fan of fine needles.
    stem(x,y,x+dx,y+dy,width*.085,.0006,z,tone,True)
    length = hypot(dx,dy)
    ax,ay = dx/length,dy/length
    count = 42 if dense else 26
    for i in range(count):
        f = .046 + i*.872/count
        side = (-1 if i%2 else 1) * width * (1-f)**.49 * rand(.44,1.06)
        x0,y0 = x+dx*f,y+dy*f
        forward = rand(.085,.25)*(1.27-.5*f)
        a,b = dx*forward-ay*side,dy*forward+ax*side
        shade = tone*rand(.5,1.18)*(.71+.55*f)
        level = z + rand(.0001,.0008)
        radius = (.008 if dense else .027)*length
        stem(x0,y0,x0+a,y0+b,radius,radius*.24,level,shade)
        for j in range(22 if dense else 6):
            u = rand(.04,1.)
            off = rand(-.53,.53)
            front = rand(.19,.52)
            p,q = x0+a*u,y0+b*u
            stem(p,q,p+front*a-b*off,q+front*b+a*off,radius*.93,.0004,
                 level+.00012*j,shade*rand(.7,1.4))

for ix in range(2):
    spray(ix+.031,.501,.735,.018 if ix else -.021,.312 if ix else .296,.1,1.14,True)
    x = ix+.5
    base = 1.015
    stem(x,base,x+.009,1.95,.013,.001,-.079,.88,True)
    for j in range(96):
        f = j/96
        angle = j*2.39996
        span = (.415 if ix else .398)*(1-f**(1.28 if ix else .9))**.74
        span *= rand(.55,1.13)
        y = base+(.19 if ix else .173)+(.684 if ix else .696)*f+rand(-.009,.009)
        if ix and j<16 and j%3: continue
        dx = cos(angle)*span
        dy = (.017 if ix else -.018)+.056*f + rand(-.092,-.028)*(1-f)
        spray(x+.009*f,y,dx,dy,.056*(1-.76*f),.21*sin(angle)+.024*f,rand(.62,1.03)*(.69+.72*f),False)

mesh = bpy.data.meshes.new('Sprays and whole trees')
mesh.from_pydata(coords,[],faces)
mesh.update()
layer = mesh.color_attributes.new('Needle', 'FLOAT_COLOR','POINT')
layer.data.foreach_set('color',[n for c in colors for n in (*c,1)])
obj = bpy.data.objects.new(mesh.name,mesh)
scene.collection.objects.link(obj)
mat = bpy.data.materials.new('Baked needle colour')
if not mat.node_tree: mat.use_nodes=True
tree = mat.node_tree
node = tree.nodes.new('ShaderNodeVertexColor')
node.layer_name='Needle'
emission=tree.nodes.new('ShaderNodeEmission')
tree.links.new(node.outputs[0],emission.inputs[0])
tree.links.new(emission.outputs[0],tree.nodes.get('Material Output').inputs[0])
mesh.materials.append(mat)
bpy.ops.object.camera_add(location=(1,1,3))
scene.camera=bpy.context.object
scene.camera.data.type='ORTHO'
scene.camera.data.ortho_scale=2
scene.render.engine='CYCLES'
scene.cycles.samples=8
scene.cycles.max_bounces=0
scene.cycles.use_denoising=False
scene.render.resolution_x=scene.render.resolution_y=1024
scene.render.film_transparent=True
scene.render.image_settings.color_mode='RGBA'
scene.view_settings.view_transform='Standard'
scene.render.filepath=str(root/'public/scenery/conifers.png')
bpy.ops.render.render(write_still=True)

# Three ridges per branch follow the taper and hang lower towards the
# outside. Warp every spray across four triangles, leaving the trunk clear.
p,uv,idx,tint=[],[],[],[]
for j in range(54):
    f = j/53
    a = j*2.39996+rand(-.17,.17)
    length = (3.24-2.93*f**1.19)*rand(.78,1.18)
    half = length*rand(.49,.76)
    h = 2.26+f*9.71+rand(-.31,.31)
    droop = rand(.12,.46)-.98*f**3
    roll = rand(-.34,.34)
    start = len(p)
    tile = rng.randrange(2)
    for v in [0,.5,1]:
        for u in [0,1]:
            x = u*length
            y = (2*v-1)*half*(.76+.24*u)
            z = h-x*droop-abs(y)*rand(.39,.72) + y*roll
            p.append((x*cos(a)-y*sin(a),x*sin(a)+y*cos(a),z))
            uv.append(((tile+u)/2,v/2))
            k = (.69+.67*f)*(.74+.63*u)*(.79 if v!=.5 else 1.21)
            tint.append((k*(.9+.23*f),k,k*(1.13-.32*f)))
    for k in [start,start+2]:
        idx.extend([(k,k+1,k+2),(k+2,k+1,k+3)])
mesh = bpy.data.meshes.new('Spruce canopy')
mesh.from_pydata(p,[],idx)
mesh.update()
layer = mesh.uv_layers.new(name='UVMap')
for loop in mesh.loops:
    layer.data[loop.index].uv=uv[loop.vertex_index]
canopy = bpy.data.objects.new(mesh.name,mesh)
scene.collection.objects.link(canopy)
canopy.location.x=7
mat=bpy.data.materials.new('Needle sprays')
if not mat.node_tree: mat.use_nodes=True
tree=mat.node_tree
tex=tree.nodes.new('ShaderNodeTexImage')
tex.image=bpy.data.images.load(scene.render.filepath)
tex.image.pack()
shader=tree.nodes.get('Principled BSDF')
tree.links.new(tex.outputs[0],shader.inputs['Base Color'])
tree.links.new(tex.outputs['Alpha'],shader.inputs['Alpha'])
mesh.materials.append(mat)
payload = dict(p=[round(v*1000) for x,y,z in p for v in (x,z,-y)],
               uv=[v for pair in uv for v in pair], c=[round(v*100) for rgb in tint for v in rgb],
               i=[k for face in idx for k in face])
(root/'src/render/generated/spruce.json').write_text(json.dumps(payload,separators=(',',':'))+'\n')
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art/conifers.blend'),compress=True)
