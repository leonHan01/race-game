"""Offline single-threaded studio sheet from the flight meshes. Optional IDs select close-ups."""
import bpy
import json
import math
from mathutils import Vector
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from blender_mesh import geometry, material

source, output, *selection = sys.argv[sys.argv.index('--') + 1:]
fleet = {item['id']: item for item in json.loads(Path(source).read_text()) if item['kind'] == 'Air'}
ids = selection or ['swift','falcon','comet','nomad','thunder','vortex',
                    'summit','manta','kestrel','specter','lancer','tomcat']
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.threads_mode = 'FIXED'
scene.render.threads = 1
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 5
scene.cycles.max_bounces = 3
scene.cycles.use_denoising = True
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.world = bpy.data.worlds.new('Hangar')
scene.world.color = (.48,.56,.65)


def attach(name, data, position):
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.location = position
    return obj


cols = min(3, len(ids)) if not selection else min(2, len(ids))
rows = math.ceil(len(ids) / cols)
tile = 520 if not selection else 720
scene.render.resolution_x, scene.render.resolution_y = tile * cols, round(tile * .74 * rows)
camera = attach('Catalogue', bpy.data.cameras.new('Studio'), (0, -44, 34 if selection else 47))
scene.camera = camera
camera.data.type = 'ORTHO'
camera.data.ortho_scale = 11 * max(cols, rows * .74)
camera.rotation_euler = (-camera.location).to_track_quat('-Z','Y').to_euler()
basis = camera.rotation_euler.to_matrix()
bpy.ops.mesh.primitive_plane_add(size=220, location=(0,0,-.005))
bpy.context.object.data.materials.append(material(dict(name='Floor', color=(.034,.049,.065),
    roughness=.57, metallic=.16, coat=0, tint=None)))
text_mat = material(dict(name='Type', color=(.78,.86,.95), roughness=.85, metallic=0,
                         coat=0, tint=None, emission=(.6,.69,.77)))
for i, key in enumerate(ids):
    item = fleet[key]
    x = (i % cols - (cols-1)/2) * 11
    y = ((rows-1)/2 - i//cols) * 8.14
    size = min(1.13, 9.72 / (max(item['meshes'][0]['p'][2::3]) - min(item['meshes'][0]['p'][2::3])))
    angle = -.97 if (selection and i % 2) or (not selection and i//cols % 2) else 2.17
    root = attach(key, None, (0,0,.27))
    root.rotation_euler.z = angle
    root.scale *= size
    verts = []
    for spec in item['meshes']:
        obj = attach(spec['name'], geometry(spec), (0,0,0))
        obj.parent = root
        verts.extend(basis.transposed() @ (root.rotation_euler.to_matrix() @ v.co * size + root.location)
                     for v in obj.data.vertices)
    root.location.x = x - (min(p.x for p in verts)+max(p.x for p in verts))/2
    root.location.y = (y+.35 - (min(p.y for p in verts)+max(p.y for p in verts))/2) / basis[1][1]
    caption = attach('Caption', bpy.data.curves.new('Label','FONT'), basis @ Vector((x, y-3.43, 22)))
    caption.rotation_euler = camera.rotation_euler
    caption.visible_shadow = False
    caption.data.body = item['name']
    caption.data.align_x = 'CENTER'
    caption.data.size = .34
    caption.data.space_character = 1.24
    caption.data.materials.append(text_mat)

for name, loc, color, power, width, height in [
        ('Key',(-14,-18,23),(1,.91,.8),9600,20,8), ('Skylight',(4,18,17),(.72,.84,1),9300,25,3),
        ('Strip',(16,-16,14),(.8,.93,1),5800,13,4)]:
    lamp = attach(name,bpy.data.lights.new(name,'AREA'),loc)
    lamp.rotation_euler = (-lamp.location).to_track_quat('-Z','Y').to_euler()
    lamp.data.shape = 'RECTANGLE'
    lamp.data.color, lamp.data.energy = color, power
    lamp.data.size, lamp.data.size_y = width, height
scene.render.filepath = str(Path(output).resolve())
bpy.ops.render.render(write_still=True)
