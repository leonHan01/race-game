"""Rework the original Blender exports without changing their local pivots.
Run after blender-{map-details,granite-pass,hillside,roadside}.py.
"""
import bpy
import bmesh
import json
from math import sin, cos
from mathutils import Vector, Color
from pathlib import Path
from random import Random

root = Path(__file__).resolve().parents[1]
assets = root / 'src/render/generated'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
library = {}
stone = bpy.data.materials.new('Weathered stone • linear tints')
if not stone.node_tree: stone.use_nodes = True
tree = stone.node_tree
pigment = tree.nodes.new('ShaderNodeVertexColor')
pigment.layer_name = 'Tint'
tree.links.new(pigment.outputs[0], tree.nodes.get('Principled BSDF').inputs[0])


def make(name, points, faces, colors, mat):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces)
    mesh.update()
    layer = mesh.color_attributes.new('Tint', 'FLOAT_COLOR', 'POINT')
    for data, rgb in zip(layer.data, colors):
        data.color = (*rgb, 1)
    mesh.materials.append(mat)
    ob = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(ob)
    return ob


def triples(items):
    return list(zip(*[iter(items)]*3))


def weather(source, key, name, ratio):
    model = json.loads((assets / (source+'.json')).read_text())[key]
    if 'palette' in model:
        palette = [Color([v/255 for v in bytes.fromhex(code)]).from_srgb_to_scene_linear()
                   for code in model['palette']]
        pigment = [Vector(palette[i]) for i in model['c']]
    else:
        pigment = [Vector(c)/(100 if source == 'hillside' else 1000) for c in triples(model['c'])]
    # Join colour seams before subdivision. Keep separate stones in export
    # order, including the three core blocks of the five-piece talus fan.
    points = triples(model['p'])
    colors = {}
    for p, c in zip(points, pigment):
        colors.setdefault(p, []).append(c)
    faces = [tuple(points[i] for i in face) for face in triples(model['i'])]
    adjacency = {}
    for i, face in enumerate(faces):
        for p in face:
            adjacency.setdefault(p, []).append(i)
    seen, parts = set(), []
    for i in range(len(faces)):
        if i in seen:
            continue
        stack, part = [i], []
        while stack:
            j = stack.pop()
            if j in seen:
                continue
            seen.add(j)
            part.append(faces[j])
            for p in faces[j]:
                stack.extend(adjacency[p])
        parts.append(part)

    out, tint, indices = [], [], []
    for part in parts:
        lookup = dict.fromkeys(p for face in part for p in face)
        xyz = [Vector((x,-z,y))*.001 for x,y,z in lookup]
        rgb = [sum(colors[p], Vector())/len(colors[p]) for p in lookup]
        lookup = {p:i for i,p in enumerate(lookup)}
        tris = [tuple(lookup[p] for p in face) for face in part]
        base = len(out)
        # Blades, stems and petals interspersed with the small stones.
        if len(part) < 20:
            out.extend(xyz)
            tint.extend(rgb)
            indices.extend(base+i for f in tris for i in f)
            continue
        ob = make(key, xyz, tris, rgb, stone)
        sub = ob.modifiers.new('Worn edges', 'SUBSURF')
        sub.levels = 1
        sub.boundary_smooth = 'ALL'
        reduce = ob.modifiers.new('Screen budget', 'DECIMATE')
        reduce.ratio = ratio / 6
        reduce.use_collapse_triangulate = True
        dg = bpy.context.evaluated_depsgraph_get()
        result = ob.evaluated_get(dg).data
        result.calc_loop_triangles()
        center = sum(xyz, Vector())/len(xyz)
        for v, value in zip(result.vertices, result.color_attributes['Tint'].data):
            # Restore some bulk lost to erosion, more at the buried foot.
            p = center + (v.co-center)*1.035
            ripple = sin(3*p.x + p.y)*cos(2*p.y - p.z) + .41*sin(5*p.z - p.x)
            p += v.normal * min(.052, .017*(p-center).length) * ripple
            out.append(p)
            tint.append(Vector(value.color[:3])*(.98 + .086*ripple))
        indices.extend(base+i for f in result.loop_triangles for i in f.vertices)
        mesh = ob.data
        bpy.data.objects.remove(ob, do_unlink=True)
        bpy.data.meshes.remove(mesh)
    record(name, out, tint, indices)


def record(name, points, colors, indices):
    obj = make(name, points, triples(indices), colors, stone)
    for f in obj.data.polygons:
        f.use_smooth = True
    obj.hide_render = True
    obj.location = (9 + len(library)%5*20, 10 + len(library)//5*23, 0)
    library[name] = dict(p=[round(v*1000) for x,y,z in points for v in (x,z,-y)],
                         c=[round(v*1000) for c in colors for v in c], i=indices)
    print(name, len(indices)//3, 'triangles')


for key in ['serac', 'butte', 'basalt', 'saxifrage', 'frost', 'ferns', 'bracken', 'agave', 'scoria', 'strata']:
    weather('map-details', key, key, 1.6 if key in ('serac','butte','basalt') else 1.27)
for key in ['scarp', 'talus', 'gneiss']:
    weather('hillside', key, key, 1.21)
for key in ['scarp', 'talus', 'tor']:
    weather('granite', key, 'pass_'+key, 1.16)
weather('roadside', 'scree', 'scree', 1.24)
bm = bmesh.new()
bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1)
bm.verts.index_update()
points, colors = [], []
for v in bm.verts:
    x,y,z = v.co
    wear = .94 + .096*sin(4*x+2*y)*cos(3*z-y) + .039*sin(7*y-z)
    points.append((x*wear+.12*z, y*wear, z*(wear-.12*z*z)))
    k = .89 + .18*z + .12*sin(5*y + 3*z)
    colors.append((k*1.046, k, k*.935))
record('erratic', points, colors, [v.index for f in bm.faces for v in f.verts])
bm.free()
(assets/'ecology.json').write_text(json.dumps(library, separators=(',', ':'))+'\n')

# Two variants per species. The silhouettes have different tuft centres,
# gaps and seed heights so the crossed sprays do not form a solid wall.
rand = Random(314159).uniform
points, faces, colors = [], [], []


def ribbon(path, widths, tone, depth, warmth=0):
    start = len(points)
    for i, (p, width) in enumerate(zip(path, widths)):
        d = (path[min(len(path)-1,i+1)] - path[max(0,i-1)]).normalized()
        for side in (-1, 1):
            x,y = p + Vector((-d.y,d.x))*width*side
            points.append((col + x, row + y, depth))
            k = tone * (.9+.1*side)*(.42 + .65*y + .24*i/len(path))
            colors.append((k*(.8+.18*y+warmth), k, k*(1.02-.32*y-.58*warmth)))
        if i:
            a = start+2*i
            faces.append((a-2,a-1,a+1,a))


def leaf(origin, dx, dy, curl, width, tone, z, warmth=0):
    path = [origin + Vector((dx*t*(.49+.51*t),dy*t+curl*t*(1-t))) for t in (0,.23,.5,.77,1)]
    ribbon(path,[width*k for k in (.49,1,.86,.42,.014)],tone,z,warmth)
    return path[-1]


for tile in range(8):
    species, variant = divmod(tile,2)
    col, row = tile%4, tile//4
    start = len(points)
    if species == 3:
        # Branch forks bend away from the centre. A few bare tips break
        # the contour, and paired leaflets sit at different angles to the light.
        for i in range(21):
            base = Vector((rand(.33,.66),.013))
            drift = rand(.074,.92)-base.x
            top = rand(.46,.88)*(1-.77*abs(drift)) + .047*sin(i)
            z = .003*i
            path = [base+Vector((drift*t**1.31, top*t + .045*sin(3*t))) for t in (0,.25,.5,.75,1)]
            ribbon(path,[.009,.007,.005,.003,.001],.53,z,.43)
            for j in range(8):
                a = path[1+j//3].lerp(path[2+j//3],(j%3)*.34)
                sign = (-1)**(j+i)
                b = a+Vector((sign*rand(.046,.174), rand(.034,.204)))
                ribbon([a,b],[.0028,.0006],.62,z+.0001,.24)
                light = rand(.54,1.38)
                for k in range(9):
                    p = a.lerp(b,.21+.097*k)
                    dy = rand(.018,.091) * (1 if k%2 else -.68)
                    leaf(p,sign*rand(.022,.068),dy,.04,rand(.006,.017)*(1.14-.34*variant),
                         light*rand(.78,1.09),z+.0003+k*.00017,rand(-.09,.11))
    else:
        for clump in range(7):
            root_x = .12 + clump*.125 + rand(-.046,.046)
            age = rand(.43,.96)*(1-.87*abs(root_x-(.34+.27*variant)))
            lean = .24*(root_x-.5)+.055*sin(2*clump+tile)
            for i in range(27 if species != 1 else 19):
                z = .004*clump+.00013*i
                x = root_x+rand(-.077,.077)
                dx = lean + rand(-.154,.145)
                h = age*rand(.27,.8)
                thickness = rand(.0021,.0059)*(1.55 if species == 2 else .92)
                origin = Vector((x,rand(.0,.034)))
                light = rand(.63,1.27)
                if i < (2 if species==1 else 1):
                    tip = origin+Vector((dx*.57,age*rand(.8,.99)))
                    ribbon([origin,origin.lerp(tip,.53)+Vector((-.035,.012)),tip],
                           [.0047,.0039,.0028],1.03,z)
                    stem = Vector((dx*.31,rand(.071,.149)))
                    ribbon([tip,tip+stem],[.0021,.0002],1.27,z+.00002,.26)
                    for j in range(10):
                        bud = tip+stem*j*.09
                        leaf(bud,(-1)**j*rand(.007,.026),rand(.018,.043),.018,.0039,
                             rand(1.1,1.48),z+.00004,.31)
                else:
                    leaf(origin,dx,h,rand(.09,.53),thickness,light,z,rand(-.03,.16))
                    if i%4==0:
                        leaf(origin,-dx*.7,h*.37,.49,thickness,light*.86,z+.00003)
    # Fit the entire silhouette without clipping the tallest seed heads.
    patch = points[start:]
    left, right = min(p[0] for p in patch), max(p[0] for p in patch)
    height = max(p[1] for p in patch)-row
    points[start:] = [(col+.022+.956*(x-left)/(right-left),row+.013+.964*(y-row)/height,z)
                      for x,y,z in patch]

green = bpy.data.materials.new('Leaf light')
if not green.node_tree: green.use_nodes = True
tree = green.node_tree
tint = tree.nodes.new('ShaderNodeVertexColor')
tint.layer_name = 'Tint'
light = tree.nodes.new('ShaderNodeEmission')
tree.links.new(tint.outputs[0], light.inputs[0])
tree.links.new(light.outputs[0], tree.nodes.get('Material Output').inputs[0])
make('Meadow • oats • sedges • scrub', points, faces, colors, green)
bpy.ops.object.camera_add(location=(2,1,3))
scene.camera = bpy.context.object
scene.camera.data.type = 'ORTHO'
scene.camera.data.ortho_scale = 4
scene.render.engine = 'CYCLES'
scene.cycles.samples = 4
scene.cycles.max_bounces = 0
scene.cycles.use_denoising = False
scene.render.resolution_x = 1536
scene.render.resolution_y = 768
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'Standard'
scene.render.filepath = str(root/'public/scenery/understory.png')
bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art/ecology.blend'),compress=True)
