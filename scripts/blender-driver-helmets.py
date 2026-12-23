"""Rebuild with blender -b -t 1 -noaudio --factory-startup --python-exit-code 1 -P scripts/blender-driver-helmets.py"""
import json
from math import cos, sin, radians, tau
from pathlib import Path

import bpy
import bmesh

ROOT = Path(__file__).resolve().parents[1]
designs = json.loads((ROOT / 'src/content/driver-helmets.json').read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'

# Local Y up, -Z forward, millimetres. The mould rolls under the chin and
# rises behind the collar. Rows 6 to 9 form the wraparound eye port.
# Half width, nose depth, rear depth, height at nose, height at nape.
sections = [
    (84,151,53,-134,-88), (96,164,76,-123,-78), (108,173,95,-108,-53),
    (116,174,110,-91,-35), (124,168,125,-77,-20), (132,158,141,-52,-7),
    (136,163,148,-43,2), (141,171,154,-10,17), (141,169,155,30,32),
    (136,156,154,57,45), (132,146,151,66,54), (121,121,139,96,90),
    (99,90,116,124,120), (70,55,89,144,143), (34,18,54,155,155),
]
# Eyebrow drop, jaw flare, upper exhaust lip, pivot diameter.
profiles = {
    'heritage': (0, 0, 0, 52), 'apex': (9, 6, 12, 48),
    'flag': (5, 3, 6, 54), 'gulf': (2, -4, 0, 50),
    'night': (12, 4, 14, 46), 'sprint': (7, -3, 9, 48),
    'carbon': (11, 0, 12, 44), 'rally': (-3, 8, 3, 56),
}
angles = [0,12,17,35,53,69,75,90,114,138,163,168,180]
crown = [0,37,50,61,70,78,84,90,100,116,130,143,180]
half = len(angles)-1
count = half*2
BASE, STRIPE, EDGE, GASKET, INTAKE, VISOR, METAL = range(7)


def panel(style, row, lane, upper=False):
    if row == 0:
        return GASKET
    if 5 <= row < 10 and lane < 6:
        return GASKET if row in (5,9) or lane == 5 else VISOR
    if row in (2,3) and lane < 2:
        return INTAKE
    center = min(lane, 11-lane)
    if style == 'heritage':
        if 2 <= row <= 4:
            return BASE if lane < 2 else STRIPE if row == 3 else EDGE
        return center+1 if center < 2 and (row >= 10 or lane >= 10) else BASE
    if style == 'apex':
        if row >= 10:
            return EDGE if center == 1 else STRIPE if center == 2 else BASE
        sweep = row - lane
        if row <= 2 or sweep == -2:
            return EDGE
        return STRIPE if sweep in (-1,0) or row == 9 else BASE
    if style == 'flag':
        if 6 <= row <= 9:
            return EDGE if (row+lane) % 2 else BASE
        return STRIPE if row in (2,5,10) or (row > 10 and center == 0) else BASE
    if style == 'gulf':
        if row <= 3:
            return STRIPE if row == 3 else EDGE
        return STRIPE if center == 0 else EDGE if center == 1 else BASE
    if style == 'night':
        if row >= 10:
            return EDGE if center == 0 else STRIPE if center == 1 else BASE
        bolt = row+lane+upper
        if row == 1 or bolt in (12,15):
            return STRIPE
        return EDGE if bolt in (13,14) or row == 4 else BASE
    if style == 'sprint':
        if row in (3,4,7,8):
            return EDGE if row in (4,8) else STRIPE
        return STRIPE if center == 2 else EDGE if center == 1 else BASE
    if style == 'carbon':
        if row in (2,9) or center == 1:
            return STRIPE
        return EDGE if row == 3 or (row < 9 and (row+lane) % 2 == 0) else BASE
    if style == 'rally':
        if row >= 10:
            return EDGE if center < 2 else STRIPE if center == 2 else BASE
        if row <= 3 or row in (6,7):
            return EDGE
        return STRIPE if row in (4,8) else BASE
    raise ValueError(style)


def rgb(code):
    return tuple(int(code[i:i+2], 16)/255 for i in (1,3,5))


def materials(style):
    scheme = designs[style]
    result = []
    for label, color, rough, metal in [
        ('Shell', scheme['paint'][0], .29, .06), ('Stripe', scheme['paint'][1], .29, .06),
        ('Edge', scheme['paint'][2], .29, .06), ('Seal', '#121c27', .72, 0),
        ('Intake', '#080f19', .72, 0), ('Visor', scheme['lens'][2], .14, .58),
        ('Alloy', '#9aaebb', .28, .61),
    ]:
        mat = bpy.data.materials.new(style+' '+label)
        mat.diffuse_color = tuple(((v+.055)/1.055)**2.4 if v > .04045 else v/12.92 for v in rgb(color)) + (1,)
        mat.roughness, mat.metallic = rough, metal
        if label == 'Visor':
            mat.use_nodes = True
            tree = mat.node_tree
            tint = tree.nodes.new('ShaderNodeVertexColor')
            tint.layer_name = 'Mirror'
            tint.location = (-450, 240)
            bsdf = tree.nodes.get('Principled BSDF')
            tree.links.new(tint.outputs['Color'], bsdf.inputs['Base Color'])
            bsdf.inputs['Roughness'].default_value = rough
            bsdf.inputs['Metallic'].default_value = metal
        result.append(mat)
    return result


def part(group, name, points, panels, mats, smooth=True):
    mesh = bpy.data.meshes.new(group.name+' '+name)
    mesh.from_pydata([(x/1000,-z/1000,y/1000) for x,y,z in points], [], [f for f,m in panels])
    for mat in mats:
        mesh.materials.append(mat)
    for poly, (_, slot) in zip(mesh.polygons, panels):
        poly.material_index = slot
        poly.use_smooth = smooth
    assert not mesh.validate(), mesh.name
    mesh.update()
    obj = bpy.data.objects.new(mesh.name, mesh)
    group.objects.link(obj)
    return obj


def mould(group, style, mats):
    drop, flare, lip, diameter = profiles[style]
    points, panels = [], []
    for row, (width, nose, back, low, high) in enumerate(sections):
        spread = {12:.1, 13:.33, 14:1}.get(row,0)
        width += flare * max(0, 1-abs(row-3)/3)
        back += lip * {9:.22, 10:1, 11:.66}.get(row,0)
        low -= drop * {8:.35, 9:1, 10:1, 11:.25}.get(row,0)
        for i in range(count):
            lane = min(i, count-i)
            corner = 6 if row in (9,10) and lane in (5,6) else 0
            angle = radians(angles[lane]*(1-spread) + crown[lane]*spread - corner)
            t = (1-cos(angle))/2
            recess = 7 if row == 3 and lane < 2 else 0
            points.append((width*sin(angle)*(-1 if i > half else 1),
                           low+(high-low)*t, -nose+(nose+back)*t+recess))
    for row in range(len(sections)-1):
        for i in range(count):
            lane = min(i,count-1-i)
            a, b = row*count+i, row*count+(i+1)%count
            c, d = a+count, b+count
            first, second = panel(style,row,lane), panel(style,row,lane,True)
            if panel('night',row,lane) == panel('night',row,lane,True):
                panels.append(((a,c,d,b),first))
            elif i < half:
                panels.extend([((a,c,b),first), ((b,c,d),second)])
            else:
                panels.extend([((a,d,b),first), ((a,c,d),second)])
    # Carry the paint over the crown in strips and close the underside.
    for side in (-1,1):
        for lane in range(half//2):
            cols = [lane, half-lane, half-lane-1, lane+1]
            face = tuple(dict.fromkeys(14*count+(side*k)%count for k in cols))
            panels.append((face if side > 0 else face[::-1],panel(style,14,lane)))
    panels.append((tuple(range(count)),GASKET))
    obj = part(group,'Monocoque',points,panels,mats)
    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    assert all(e.is_manifold and e.is_contiguous for e in bm.edges)
    bm.free()
    mirror = mesh.color_attributes.new(name='Mirror',type='BYTE_COLOR',domain='POINT')
    lens = [rgb(code) for code in designs[style]['lens']]
    for row in range(6,10):
        for i in range(count):
            fade = min(.72,.72*(min(i,count-i)/5)**3)
            mirror.data[row*count+i].color_srgb = tuple(
                a*(1-fade)+b*fade for a,b in zip(lens[row-6],lens[0]))+(1,)

    slats = [(x,y+u*3.5,-174+abs(x)*.34+u) for y in (-99,-90) for u in (0,1) for x in (-33,0,33)]
    part(group,'Chin louvres',slats,[((i,i+3,i+4,i+1), METAL) for i in (0,1,6,7)],mats,False)
    for side in (-1,1):
        pins, faces = [], []
        for depth, radius in [(122,diameter/2),(143,diameter/2),(148,16),(149,9)]:
            for i in range(10):
                a = tau*i/10
                pins.append((side*depth,16+radius*cos(a),-39+side*radius*sin(a)))
        for band, slot in enumerate((GASKET,METAL,GASKET)):
            for i in range(10):
                a,b = band*10+i,band*10+(i+1)%10
                faces.append(((a,b,b+10,a+10),slot))
        faces.append((tuple(range(30,40)),STRIPE))
        part(group,'Cam lock '+('L' if side < 0 else 'R'),pins,faces,mats)


models = {}
for index, style in enumerate(designs):
    group = bpy.data.collections.new(style)
    scene.collection.children.link(group)
    mould(group,style,materials(style))
    models[style] = list(group.objects)
    for obj in group.objects:
        obj.location = ((index%4-1.5)*.43, 0, (.5-index//4)*.39)

for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            space = area.spaces.active
            space.region_3d.view_distance = 1.52
            space.region_3d.view_rotation = (0,0,.643,.766)
            space.region_3d.view_perspective = 'ORTHO'
            space.shading.color_type = 'MATERIAL'
            space.overlay.show_overlays = False
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'art/driver-helmets.blend'), compress=True)

# Bake common indices. Split a vertex if ANY design changes finish there.
# Use the same triangulation for all sizes so a swap keeps the driver's rig.
def sample(mesh, slot, loop):
    v = mesh.loops[loop].vertex_index
    point = mesh.vertices[v].co
    normal = mesh.corner_normals[loop].vector
    mat = mesh.materials[slot]
    if slot == VISOR:
        rgb = mesh.color_attributes['Mirror'].data[v].color_srgb
    else:
        rgb = tuple(
            1.055*x**(1/2.4)-.055 if x > .0031308 else 12.92*x for x in mat.diffuse_color[:3])
    color = sum(round(x*255) << shift for x,shift in zip(rgb,(16,8,0)))
    return (tuple(round(x*100000) for x in (point.x,point.z,-point.y)),
            tuple(round(x*32767) for x in (normal.x,normal.z,-normal.y)),color)


def export():
    indices, surfaces, lookup = [], [], {}
    variants = {style:dict(p=[],n=[],c=[]) for style in designs}
    for objects in zip(*models.values()):
        meshes = [o.data for o in objects]
        source = meshes[0]
        source.calc_loop_triangles()
        for tri in source.loop_triangles:
            assert tri.area > 1e-10
            slots = [m.polygons[tri.polygon_index].material_index for m in meshes]
            mat = source.materials[slots[0]]
            for loop in tri.loops:
                samples = tuple(sample(m,slot,loop) for m,slot in zip(meshes,slots))
                finish = round(mat.roughness*255),round(mat.metallic*255)
                key = samples,finish
                if key not in lookup:
                    lookup[key] = len(lookup)
                    surfaces.extend(finish)
                    for data,(p,n,c) in zip(variants.values(),samples):
                        data['p'].extend(p)
                        data['n'].extend(n)
                        data['c'].append(c)
                indices.append(lookup[key])
    assert len(indices) <= 864*3
    path = ROOT/'src/render/generated/driver-helmets.json'
    path.write_text(json.dumps(dict(i=indices,s=surfaces,variants=variants),separators=(',',':'))+'\n')
    print(len(variants),'helmets,',len(lookup),'vertices,',len(indices)//3,'triangles each,',path.stat().st_size,'bytes')


export()
