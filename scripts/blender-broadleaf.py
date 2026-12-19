"""Orthographic branch bake and folded, wind-ready broadleaf crown.
nice -n 15 blender -b -t 1 --factory-startup --python-exit-code 1 -P scripts/blender-broadleaf.py
"""
from pathlib import Path
from random import Random
from math import sin,cos,tau
from mathutils import Vector
import json
import bpy

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
rng = Random(82324)
rand = rng.uniform
verts,faces,colors = [],[],[]


def facet(points, brightness):
    faces.append(tuple(range(len(verts),len(verts)+len(points))))
    verts.extend(points)
    colors.extend([(v*1.04,v,v*.88,1.) for v in brightness])


def twig(a,b,w):
    d = b-a
    side = Vector((-d.y,d.x,0)).normalized()*w
    facet([a-side,a+side,b+side*.42,b-side*.42],[.12,.23,.32,.17])


def leaf(p,angle,length,tone):
    step = Vector((cos(angle),sin(angle),.01))*length
    side = Vector((-step.y,step.x,0))*rand(.24,.42)
    mid = p+step*.51
    facet([p,mid-side,p+step,mid],[.62*tone,.88*tone,tone,.73*tone])
    facet([p,mid,p+step,mid+side],[.57*tone,.83*tone,1.09*tone,1.18*tone])


for tile in range(2):
    first = len(verts)
    base = Vector((tile+.018,.5,0))
    tip = Vector((tile+.92,.5+rand(-.05,.05),.01))
    twig(base,tip,.016)
    for i in range(23):
        s = i/27
        side = (-1 if i%2 else 1)
        start = base.lerp(tip,.13+.83*s)
        length = (.33 if tile else .37)*(1-s)**.52*rand(.7,1.03)
        end = start+Vector((.2-.14*s,side*length,rand(-.024,.031)))
        twig(start,end,.007)
        value = rand(.66,1.27)
        for k in range(8):
            a = start.lerp(end,.23+.11*k)
            b = a + Vector((rand(-.075,.098)*(1-.6*s),side*rand(.016,.072),rand(-.012,.015)))
            twig(a,b,.0028)
            for j in range(13):
                angle = j*2.4+rand(-.5,.5)
                pos = a.lerp(b,j/13)
                pos.z += j*.001
                leaf(pos,angle,rand(.016,.048),value*rand(.61,1.34))
# Keep an empty gutter on all sides of each island for the mip chain.
    for v in verts[first:]:
        v.x = min(tile+.987,max(tile+.013,v.x))
        v.y = max(.013,min(.987,v.y))
first_tree = len(verts)

# The upper atlas row is for small trees further up the bank. Build
# branching crowns from clusters with different heights and exposures.
for tile in range(2):
    base = Vector((tile+.5,.016,0))
    fork = base + Vector((.017,.28,.01))
    twig(base,fork,.019)
    for i in range(21):
        a = (i*2.4+1.6)%tau
        dx = cos(a)*rand(.116,.31)
        rise = (.337+sin(a)*rand(.103,.208))*(.89 if tile else 1)
        p = fork + Vector((dx*.47,rise*.6,.002))
        end = fork + Vector((dx,rise,.009*i))
        twig(fork,p,.009)
        twig(p,end,.006)
        for k in range(19):
            b = k*2.4
            t = end + Vector((cos(b)*rand(.014,.114),sin(b)*rand(.018,.121),.00027*k))
            twig(end,t,.003)
            for j in range(12):
                tone = rand(.58,1.48)*(.49+t.y*.67)
                leaf(t,2.4*j,rand(.016,.055),tone)
    # Faces share vectors at their midribs. Translate each vertex exactly
    # once, independent of how many times it occurs in the triangle list.
    verts[first_tree:] = [Vector((max(tile+.021,min(tile+.979,x)),
                                  1 + max(.017,min(.981,y)),z))
                          for x,y,z in verts[first_tree:]]
    first_tree = len(verts)
mesh = bpy.data.meshes.new('Broadleaf branch plates')
mesh.from_pydata(verts,[],faces)
mesh.update()
attr = mesh.color_attributes.new('LeafTone','FLOAT_COLOR','POINT')
attr.data.foreach_set('color',[n for rgba in colors for n in rgba])
obj = bpy.data.objects.new(mesh.name,mesh)
scene.collection.objects.link(obj)
mat = bpy.data.materials.new('Leaf light')
if not mat.node_tree: mat.use_nodes = True
tree = mat.node_tree
tint = tree.nodes.new('ShaderNodeVertexColor')
tint.layer_name = 'LeafTone'
light = tree.nodes.new('ShaderNodeEmission')
tree.links.new(tint.outputs[0],light.inputs[0])
tree.links.new(light.outputs[0],tree.nodes.get('Material Output').inputs[0])
mesh.materials.append(mat)
bpy.ops.object.camera_add(location=(1,1,3))
scene.camera = bpy.context.object
scene.camera.data.type = 'ORTHO'
scene.camera.data.ortho_scale = 2
scene.render.engine = 'CYCLES'
scene.cycles.max_bounces = 0
scene.cycles.samples = 4
scene.cycles.use_denoising = False
scene.render.resolution_x = 1024
scene.render.resolution_y = 1024
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'Standard'
scene.render.filepath = str(root/'public/scenery/broadleaf.png')
bpy.ops.render.render(write_still=True)

# Each twig forks upward, then rolls down at the tips. Tilt and stagger the
# rows, including a final whorl to close the top from a high camera angle.
points,triangles,uv,values = [],[],[],[]
for j in range(34):
    f = j/33
    a = j*2.39996 + rand(-.24,.24)
    tile = j%2
    r = rand(3.08,4.38)*(1-.61*f**3)
    h = 3.35 + f*4.37 + rand(-.29,.34)
    width = r*rand(.51,.78)
    rise = rand(.7,1.97)+.75*f
    roll = rand(-.68,.68)
    start = len(points)
    for v in (0,.5,1):
        for u in (0,1):
            s = r*u
            t = (v*2-1)*width*(.56+.44*u)
            z = h + u*rise - abs(t)*.37 + t*roll
            points.append((s*cos(a)-t*sin(a),s*sin(a)+t*cos(a),z))
            uv.extend([round((u+tile)*.5,3),v*.5])
            k = (.89+1.06*f)*(.72+.67*u)*(1.18 if v==.5 else .87)
            values.extend(round(x*100) for x in (k*(.92+.24*f),k,k*(1.16-.28*f)))
    for i in (start,start+2):
        triangles.extend([(i,i+1,i+2),(i+2,i+1,i+3)])
crown = bpy.data.meshes.new('Folded broadleaf crown')
crown.from_pydata(points,[],triangles)
crown.update()
assert not crown.validate()
obj = bpy.data.objects.new(crown.name,crown)
scene.collection.objects.link(obj)
obj.location = (0,0,0)
obj.hide_render = True
layer = crown.uv_layers.new()
for loop in crown.loops:
    i = loop.vertex_index*2
    layer.data[loop.index].uv = uv[i:i+2]
foliage = bpy.data.materials.new('Summer foliage')
if not foliage.node_tree: foliage.use_nodes = True
tex = foliage.node_tree.nodes.new('ShaderNodeTexImage')
tex.image = bpy.data.images.load(scene.render.filepath)
tex.image.pack()
shader = foliage.node_tree.nodes.get('Principled BSDF')
shader.inputs['Base Color'].default_value = (.17,.34,.068,1)
foliage.node_tree.links.new(tex.outputs['Alpha'],shader.inputs['Alpha'])
crown.materials.append(foliage)
model = dict(p=[round(n*1000) for x,y,z in points for n in (x,z,-y)],
             i=[n for face in triangles for n in face],c=values,uv=uv)
(root/'src/render/generated/broadleaf.json').write_text(json.dumps(model,separators=(',',':'))+'\n')

# Root flare, a leaning bole and bifurcating scaffold limbs. Each complete
# tree uses one instanced mesh for bark and a second for the leafy sprays.
def trunk(name, evergreen):
    xyz, rgb, faces = [], [], []
    def limb(nodes, sides):
        first = len(xyz)
        axis = (Vector(nodes[-1][:3])-Vector(nodes[0][:3])).normalized()
        u = axis.orthogonal().normalized()
        v = axis.cross(u)
        for j, (x,y,z,r) in enumerate(nodes):
            for i in range(sides):
                a = tau*i/sides
                k = 1 + .13*cos(3*a+.7*j)
                xyz.append(Vector((x,y,z))+(u*cos(a)+v*sin(a))*r*k)
                value = (.84+.29*sin(5*a)+.1*j)*(.63 if z < .1 else 1)
                rgb.append((value,value*.93,value*.84))
                if j:
                    m = first+j*sides+i
                    n = first+j*sides+(i+1)%sides
                    faces.extend([(m-sides,n-sides,n),(m-sides,n,m)])
    if evergreen:
        limb([(0,0,-.94,.41),(0,0,.42,.245),(.042,0,4.4,.143),(0,0,11.84,.019)],6)
    else:
        limb([(0,0,-.94,.56),(0,0,.36,.31),(.17,-.05,2.15,.24),
              (-.11,.08,3.65,.185),(.29,.16,6.04,.112),(.1,0,8.36,.027)],7)
        for j in range(5):
            a = j*2.4
            h = 1.91 + .46*j
            x,y = cos(a),sin(a)
            limb([(.13-.055*j,0,h,.141-.009*j),(x*.87,y*.87,h+.76,.081),
                  (x*2.22,y*2.22,h+2.34,.019)],4)
    bark = bpy.data.meshes.new(name)
    bark.from_pydata(xyz,[],faces)
    bark.update()
    for polygon in bark.polygons:
        polygon.use_smooth = True
    ob = bpy.data.objects.new(name,bark)
    scene.collection.objects.link(ob)
    ob.location.x = 9 if evergreen else 0
    ob.hide_render = True
    finish = bpy.data.materials.new(name+' bark')
    finish.diffuse_color = (.13,.076,.042,1)
    bark.materials.append(finish)
    return dict(p=[round(d*1000) for x,y,z in xyz for d in (x,z,-y)],
                c=[round(v*100) for color in rgb for v in color],i=[k for f in faces for k in f])


wood = {key: trunk(key,key=='spruce') for key in ['spruce','broadleaf']}
(root/'src/render/generated/tree-bark.json').write_text(json.dumps(wood,separators=(',',':'))+'\n')
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art/broadleaf.blend'),compress=True)
