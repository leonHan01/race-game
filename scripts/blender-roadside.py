"""blender -b -t 1 --factory-startup --python-exit-code 1 -P scripts/blender-roadside.py
Creates editable roadside groups and the compact, Y-up indexed meshes used by the game.
"""
import bpy
import bmesh
import json
import math
import random
from mathutils import Matrix, Vector
from pathlib import Path

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
rng = random.Random(3521)
sin, cos, pi = math.sin, math.cos, math.pi
library = {}
materials = {}


def material(hexcode):
    if hexcode not in materials:
        m = bpy.data.materials.new(hexcode)
        m.diffuse_color = tuple(((int(hexcode[i:i+2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (0, 2, 4)) + (1,)
        if not m.node_tree:
            m.use_nodes = True
        m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value = m.diffuse_color
        materials[hexcode] = m
    return materials[hexcode]


def start():
    global bm, palette
    bm, palette = bmesh.new(), []


def paint(face, color):
    if color not in palette:
        palette.append(color)
    face.material_index = palette.index(color)


def finish(name, pos):
    bm.normal_update()
    mesh = bpy.data.meshes.new(name)
    for col in palette:
        mesh.materials.append(material(col))
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    assert not mesh.validate(), name
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    obj.location = pos
    obj.rotation_euler.z = -.36
    if name == 'lodge':
        obj.scale = (.36,) * 3
    mesh.calc_loop_triangles()
    # Store mm coordinates, sharing vertices within the same finish.
    ids, coords, colors, indices = {}, [], [], []
    for tri in mesh.loop_triangles:
        for idx in tri.vertices:
            key = (idx, tri.material_index)
            if key not in ids:
                ids[key] = len(ids)
                p = mesh.vertices[idx].co
                coords.extend(round(v * 1000) for v in (p.x, p.z, -p.y))
                colors.append(tri.material_index)
            indices.append(ids[key])
    library[name] = dict(p=coords, i=indices, c=colors, palette=palette)
    print(name, len(indices) // 3, 'triangles')


def block(center, size, color, angle=0, bevel=0):
    mat = Matrix.Translation(center) @ Matrix.Rotation(angle, 4, 'Y') @ Matrix.Diagonal((*size, 1))
    verts = bmesh.ops.create_cube(bm, size=1, matrix=mat)['verts']
    for v in verts:
        for face in v.link_faces:
            paint(face, color)
    if bevel:
        edges = set(e for v in verts for e in v.link_edges)
        bmesh.ops.bevel(bm, geom=list(edges), offset=bevel, segments=1, affect='EDGES')


def boulder(x, y, length, width, height, slope, sandstone=False):
    # Sheared strata, clipped corners, weathered lip and a deeply sunk footing.
    colors = ['763b2d','b35f36','d68048','eea966'] if sandstone else ['354744','5c6967','858783','b6b5a3']
    n = 7
    radii = [rng.uniform(.79, 1.13) for i in range(n)]
    prev = []
    for row, (h, r) in enumerate([(-.8, 1.04), (.32, 1), (.86, .81), (1, .65)]):
        ring = []
        for i in range(n):
            a = 2 * pi * i / n
            reach = radii[i] * r * rng.uniform(.93, 1.07)
            vx = length * (cos(a) * reach + h * .18)
            vz = height * (h + slope * cos(a) + .08 * sin(a * 2))
            ring.append(bm.verts.new((x + vx, y + width * sin(a) * reach, vz)))
        if prev:
            for i in range(n):
                face = bm.faces.new((prev[i-1], prev[i], ring[i], ring[i-1]))
                paint(face, colors[row - (1 if radii[i] < .9 else 0)])
        else:
            paint(bm.faces.new(list(reversed(ring))), colors[0])
        prev = ring
    paint(bm.faces.new(ring), colors[3])


def tuft(x, y, z, h, count, colors, agave=False):
    for j in range(count):
        a = j * 2.4
        blade = h * rng.uniform(.56, 1.12)
        reach = h * rng.uniform(.3, 1.05)
        width = h * (.104 if agave else .044)
        def point(r, w, up):
            return bm.verts.new((x + r * reach * cos(a) - w * width * sin(a),
                                 y + r * reach * sin(a) + w * width * cos(a), z + up * blade))
        l, r = point(.08, 1, -.32), point(.08, -1, -.32)
        tip = point(1, 0, 1 - .38 * reach / h)
        crease = point(.36, 0, .52)
        paint(bm.faces.new((l, r, crease)), colors[0])
        paint(bm.faces.new((l, crease, tip)), colors[1])
        paint(bm.faces.new((crease, r, tip)), colors[2])


def blooms(x, y, h, color):
    for i in range(5):
        a = i * 2.4
        top = Vector((x + .32 * cos(a), y + .32 * sin(a), h * rng.uniform(.8, 1.13)))
        head = bm.verts.new(top)
        stem = [bm.verts.new((x + dx, y, -.1)) for dx in (-.027, .027)]
        paint(bm.faces.new((*stem, head)), '728138')
        for j in range(4):
            t = j * pi / 2
            corners = [bm.verts.new(top + Vector((.089 * cos(t + dt), .089 * sin(t + dt), .038))) for dt in (-.65, .65)]
            paint(bm.faces.new((head, *corners)), color if j != 2 else 'fdc249')


herb = ['465c30','86a04a','b6bf61']
straw = ['805528','d09942','ffe2a0']
sage = ['2e4940','628571','a7b87c']
start()
boulder(-.35, .13, 1.13, .85, 1.86, -.29)
boulder(.61, -.25, .73, .58, 1.08, -.16)
boulder(-.78, -.76, .43, .44, .56, .24)
boulder(1.28, .12, .39, .44, .49, .22)
tuft(-.18, -.82, 0, .74, 10, herb)
tuft(.96, -.75, 0, .47, 7, herb)
finish('scree', (-1.46, 2.1, 0))

start()
boulder(-.19, .07, .91, .64, .58, -.18)
for x, y, h in [(-.85,-.25,.74), (.36,-.41,.71), (.86,.18,1.03), (-.5,.46,1.1)]:
    tuft(x, y, 0, h, 10, herb)
blooms(.86, .13, .97, 'fff1d7')
blooms(-.84, -.31, .8, 'cc98e7')
finish('alpine', (2.69, 2.1, 0))

start()
boulder(-.77, .19, .61, .55, .8, -.22, True)
boulder(.61, -.4, .4, .46, .3, -.06, True)
tuft(.23, .2, 0, 1.54, 17, sage, True)
tuft(-.53, -.44, 0, .78, 12, sage, True)
tuft(1.01, .07, 0, .57, 9, straw)
finish('yucca', (6.82, 2.1, 0))

start()
for x, y in [(-.86,-.25), (-.3,.42), (.4,-.27), (.81,.24)]:
    tuft(x, y, 0, rng.uniform(.73, 1.27), 11, straw)
for i in range(8):
    x, y = rng.uniform(-.88,.78), rng.uniform(-.26,.3)
    h = rng.uniform(.87, 1.47)
    block((x, y, h * .44), (.019,.019,h * 1.15), 'b67e32', .16)
    block((x + h * .107, y, h), (.054,.055,.29), 'ffdb89', .55)
finish('oats', (-1.46, -1.9, 0))

start()
# A buckled drum, two raised hoops and a torn hazard board.
tilt = Matrix.Translation((-.41, .17, .43)) @ Matrix.Rotation(-.38, 4, 'Y')
for r, z, height, col in [(.52,0,1.53,'923f23'),(.545,.61,.064,'503835'),(.545,-.25,.064,'503835'),
                          (.524,.18,.3,'d7994e'),(.46,.77,.013,'442d24'),(.095,.8,.065,'a57147')]:
    mat = tilt @ Matrix.Translation((.21 if r < .1 else 0,0,z))
    for v in bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=r, radius2=r, depth=height, matrix=mat)['verts']:
        for face in v.link_faces:
            paint(face, col)
block((.87, .26,.32),(.11,.13,1.77),'4d3c35',.34)
block((1.01,.18,.91),(1.04,.09,.45),'9f4c27',.34,.032)
for k in (-1, 0, 1):
    block((1.01 + .27*k,.13,.91 - .096*k),(.143,.02,.38),'efaf4f',.73)
tuft(.18,-.43,0,.62,12,straw)
tuft(-.96,-.21,0,.45,6,straw)
finish('salvage', (2.69, -1.9, 0))

start()
# Alpine wayside lodge, stone undercroft and a timber viewing balcony.
block((0,0,-2.5),(8.8,6.8,8.6),'68655b')
block((0,0,3.56),(9,7,3.56),'a15c36')
block((0,0,1.92),(9.3,7.25,.28),'472e26')
block((0,0,5.25),(9.25,7.24,.21),'412a24')
for side in (-1,1):
    x = 2.63 * side
    block((x,0,6.36),(6.09,9.7,.32),'423f40',side*.46)
    block((x,-4.82,6.29),(6.16,.18,.43),'cf9050',side*.46)
    block((x,4.82,6.29),(6.16,.18,.43),'cf9050',side*.46)
    for k in range(-4,5):
        block((x,k,6.54),(6.03,.058,.075),'88705c',side*.46)
    for i in (-2,0,2):
        block((side*4.51,i,3.72),(.15,1.28,1.77),'372b28')
        block((side*4.61,i,3.72),(.1,1.06,1.51),'ebba78')
        block((side*4.69,i,3.72),(.1,.094,1.56),'553d31')
    # Boarded gables and windows with deep frames.
    for i in range(8):
        block((0,side*3.52,5.43+i*.28),(8.86-i*1.09,.22,.27),'744130')
    for i in (-3,0,3):
        block((i,side*3.55,3.54),(1.75,.22,2.23),'4a3028')
        block((i,side*3.69,3.54),(1.5,.12,1.98),'ffe1a6')
        block((i,side*3.78,3.54),(.11,.12,2.03),'714638')
        block((i,side*3.78,3.72),(1.6,.12,.096),'714638')
    block((0,side*4.2,1.87),(9.6,1.67,.27),'684839')
    block((0,side*4.94,3.01),(9.6,.17,.15),'523528')
    for i in range(-8,9):
        block((i*.56,side*4.94,2.42),(.15,.16,1.1),'915232')
    for i in (-4.31,0,4.31):
        block((i,side*4.49,-2.28),(.43,.43,8.23),'4a3b2f')
block((2.59,1.2,7.46),(.92,.92,2.84),'866156')
block((2.59,1.2,8.88),(1.16,1.16,.23),'473938')
finish('lodge', (-6.53, .2, 0))

start()
# Galvanised channel, backing block, collar, two-sided reflector and cap.
block((0,0,-.42),(.13,.16,2.69),'667278')
block((0,0,.65),(.21,.18,.35),'475459')
block((0,0,.919),(.17,.185,.182),'e8e5d7')
block((0,0,1.02),(.19,.2,.044),'35434a',bevel=.01)
for side in [-1,1]:
    block((0,side*.096,.92),(.124,.012,.11),'ff8a19')
finish('reflector', (6.82, -1.9, 0))

(root / 'src/render/generated/roadside.json').write_text(json.dumps(library, separators=(',', ':')) + '\n')
scene.render.threads_mode = 'FIXED'
scene.render.threads = 1
scene.render.engine = 'CYCLES'
scene.cycles.samples = 12
scene.cycles.use_denoising = False
scene.cycles.max_bounces = 2
scene.render.resolution_x, scene.render.resolution_y = 1080, 424
scene.world = bpy.data.worlds.new('Lightbox')
scene.world.color = (.48,.56,.72)
bpy.ops.mesh.primitive_plane_add(size=100, location=(0,0,-.03))
bpy.context.object.data.materials.append(material('c1b8a7'))
bpy.ops.object.light_add(type='SUN', rotation=(.56,-.68,-.13))
bpy.context.object.data.energy = 2.25
bpy.context.object.data.angle = .19
bpy.ops.object.camera_add(location=(0,-16,11.5))
scene.camera = bpy.context.object
scene.camera.rotation_euler = (Vector((0,0,.58)) - scene.camera.location).to_track_quat('-Z','Y').to_euler()
scene.camera.data.type = 'ORTHO'
scene.camera.data.ortho_scale = 18.6
scene.view_settings.view_transform = 'Standard'
scene.render.filepath = str(root / 'docs/previews/blender-roadside.png')
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(root / 'art/roadside.blend'), compress=True)
bpy.ops.render.render(write_still=True)
