"""Orthographic bedding tile. Linear R = relief, G = soil cover,
B = organic debris (> .55) or exposed stone (< .45).
"""
import bpy
import numpy as np
from math import cos, sin, tau
from pathlib import Path
from random import Random

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
side, res = 8, 1024
rng = np.random.default_rng(70361)
rand = Random(90147).uniform
v,u = (np.indices((res,res),dtype=np.float32)+.5)/res


def field(n):
    values = rng.standard_normal((n,n),dtype=np.float32)
    x,y = u*n,v*n
    i,j = x.astype('i'),y.astype('i')
    a,b = (i+1)%n,(j+1)%n
    x,y = x-i,y-j
    x,y = x*x*(3-2*x),y*y*(3-2*y)
    return (values[j,i]*(1-x)+values[j,a]*x)*(1-y)+(values[b,i]*(1-x)+values[b,a]*x)*y


def material(name):
    mat = bpy.data.materials.new(name)
    if not mat.node_tree: mat.use_nodes = True
    tree = mat.node_tree
    light = tree.nodes.new('ShaderNodeEmission')
    tree.links.new(light.outputs[0],tree.nodes.get('Material Output').inputs[0])
    return mat, tree, light


# The soil matrix itself wraps. Sub-centimetre grains sit on broader
# clumps with a dark seam where moist soil meets dry grass.
turf = .48 + .14*field(5) + .092*field(12) + .066*field(41) + .056*field(115)
grain = .068*field(215)+.061*rng.standard_normal(u.shape)
h = .49+grain+.065*field(75)+.056*field(18)+.18*(turf-.5)
h -= .09*np.exp(-((turf-.38)/.038)**2)
soil = bpy.data.images.new('Humus and turf',width=res,height=res,alpha=False)
soil.colorspace_settings.name='Non-Color'
rgba = np.stack((h,turf+grain*.39,np.full_like(u,.5),np.ones_like(u)),axis=-1)
soil.pixels.foreach_set(np.clip(rgba,0,1).astype('f').ravel())
soil.pack()
mat,tree,light = material('Moist earth')
tex = tree.nodes.new('ShaderNodeTexImage')
tex.image = soil
tree.links.new(tex.outputs[0],light.inputs[0])
bpy.ops.mesh.primitive_plane_add(size=side,location=(4,4,0))
bpy.context.object.data.materials.append(mat)

points, colors, faces = [], [], []


def face(corners, tones):
    first = len(points)
    points.extend(corners)
    colors.extend(tones)
    faces.append(tuple(range(first,first+len(corners))))


def scatter(x,y,r,a,z,kind):
    # Wrap full pieces, including the contact rim, across both seams.
    def p(t,s,h):
        return (x+r*(t*cos(a)-s*sin(a)),y+r*(s*cos(a)+t*sin(a)),z+.01*h)
    if kind == 'gravel':
        tint = rand(.52,.81)
        ring = [(cos(i*tau/6)*rand(.8,1.15),sin(i*tau/6)*rand(.48,.87)) for i in range(6)]
        for i,(t,s) in enumerate(ring):
            b,c = ring[i-1]
            face([p(0,.1,.84),p(b,c,.17),p(t,s,.17)],
                 [(tint,.43,.09),(.44+.124*b,.42,.24),(.44+.124*t,.42,.24)])
            face([p(b,c,.17),p(b*1.24,c*1.24,0),p(t*1.24,s*1.24,0),p(t,s,.17)],
                 [(.22,.34,.36),(.43,.42,.5),(.43,.42,.5),(.22,.34,.36)])
    else:
        slender = kind == 'needle'
        width = rand(.035,.086) if slender else rand(.22,.53)
        t = rand(.49,.83)
        for sign in (-1,1):
            w = sign*width
            face([p(-1,0,.13),p(-.13,-w,.47),p(.58,-w*.65,.17),p(1,.04,.36),p(-.17,0,.87)],
                 [(.27,.31,.69),(.37+.078*sign,.38,.78),(t,.51,.91),(.44,.52,.73),(.86,.59,.94)])


for _ in range(227):
    cx,cy = rand(0,side),rand(0,side)
    angle = rand(0,tau)
    for j in range(36):
        kind = 'gravel' if j < 12 else 'leaf' if j < 19 else 'needle'
        r = rand(.014,.069) if kind == 'gravel' else rand(.043,.142)
        x = (cx+rand(-.55,.55))%side
        y = (cy+rand(-.34,.34))%side
        a = angle+rand(-1.8,1.8)
        z = rand(.015,.171)
        start = len(points)
        first = len(faces)
        scatter(x,y,r,a,z,kind)
        end = len(points)
        last = len(faces)
        for ox in ([0,side] if x < .25 else [0,-side] if x > side-.25 else [0]):
            for oy in ([0,side] if y < .25 else [0,-side] if y > side-.25 else [0]):
                if ox or oy:
                    shift = len(points)-start
                    points.extend([(px+ox,py+oy,pz) for px,py,pz in points[start:end]])
                    colors.extend(colors[start:end])
                    faces.extend([tuple(i+shift for i in f) for f in faces[first:last]])

mesh = bpy.data.meshes.new('Leaf litter, needles and gravel')
mesh.from_pydata(points,[],faces)
mesh.update()
layer = mesh.color_attributes.new('Bedding','FLOAT_COLOR','POINT')
layer.data.foreach_set('color',[v for c in colors for v in (*c,1)])
obj = bpy.data.objects.new(mesh.name,mesh)
scene.collection.objects.link(obj)
mat,tree,light = material('Scatter masks')
tint = tree.nodes.new('ShaderNodeVertexColor')
tint.layer_name = 'Bedding'
tree.links.new(tint.outputs[0],light.inputs[0])
mesh.materials.append(mat)
bpy.ops.object.camera_add(location=(4,4,10))
scene.camera = bpy.context.object
scene.camera.data.type = 'ORTHO'
scene.camera.data.ortho_scale = side
scene.render.engine = 'CYCLES'
scene.cycles.samples = 3
scene.cycles.max_bounces = 0
scene.cycles.use_denoising = False
scene.render.resolution_x = scene.render.resolution_y = res
scene.render.resolution_percentage = 100
scene.render.image_settings.color_mode = 'RGB'
scene.view_settings.view_transform = 'Raw'
scene.render.filepath = str(root/'public/scenery/forest-floor.png')
bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art/forest-floor.blend'),compress=True)
