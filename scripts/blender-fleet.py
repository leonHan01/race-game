"""Assemble the game's actual indexed meshes into an editable, Z-up Blender fleet."""
import json
import math
from pathlib import Path
import sys
import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from blender_mesh import geometry, material

source, output, *preview = map(Path, sys.argv[sys.argv.index('--') + 1:])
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
scene.render.resolution_x, scene.render.resolution_y = 1080, 700
scene.render.image_settings.file_format = 'PNG'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.world = bpy.data.worlds.new('Studio')
scene.world.color = (.42, .49, .59)
scene.render.image_settings.color_mode = 'RGB'
scene.render.filepath = '//fleet.png'
bpy.context.preferences.filepaths.save_version = 0


def attach(name, mesh=None, parent=None):
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)
    obj.parent = parent
    if mesh is None:
        obj.empty_display_size = .35
    return obj


def folder(name, parent):
    group = bpy.data.collections.new(name)
    parent.children.link(group)
    return group


groups = {name: folder(name, scene.collection) for name in ['Road', 'Air']}
models = {}
fleet = json.loads(source.read_text())
counts = {kind: sum(item['kind'] == kind for item in fleet) for kind in groups}
for item in fleet:
    category = groups[item['kind']]
    i = len(category.children)
    collection = folder(item['name'], category)
    root = attach(item['name'])
    models[item['kind'], item['id']] = root
    x, y, z = item['scale']
    root.scale = (x, z, y)
    if item['kind'] == 'Air':
        root.location = ((i % 4 - 1.5)*9, 7 + 12*(i//4), 1)
    else:
        root.location = ((i - (counts['Road'] - 1) / 2)*5, -3, 0)
    collection.instance_offset = root.location
    collection.asset_mark()
    collection.asset_data.description = item['kind'] + ' / ' + item['name'] + ' / Dustline'
    for spec in item['meshes']:
        attach(spec['name'], geometry(spec), root)
    if 'wheels' in item:
        wheel_parts = [geometry(s) for s in item['wheels']]
        sx, sy, sz = item['wheelScale']
        axles = attach('Axles', parent=root)
        axles.scale = (sx, sz, sy)
        for name, (x, y, z), yaw in zip(['Front L', 'Front R', 'Rear L', 'Rear R'],
                                        item['wheelCenters'], item['wheelYaw'], strict=True):
            wheel = attach(name, parent=axles)
            wheel.location = (x, -z, y)
            wheel.rotation_euler.z = yaw
            for part in wheel_parts:
                attach(part.name, part, wheel)

# Store edit-friendly collections in native units. Preview transformations below are temporary.
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            view = area.spaces.active
            view.shading.color_type = 'MATERIAL'
            view.overlay.show_extras = False
            view.region_3d.view_location = (0, 14, 0)
            view.region_3d.view_distance = 56
            view.region_3d.view_rotation = Vector((.18, .38, -1)).to_track_quat('-Z','Y')
            view.region_3d.view_perspective = 'ORTHO'
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str(output.resolve()), compress=True)
if preview:
    poses = {
        ('Air', 'falcon'): (-4.5, 3.4, .66, 2.29, .94),
        ('Air', 'tomcat'): (4.5, 3.4, .66, -.89, .82),
        ('Road', 'vortex'): (-4.5, -5.55, 0, 2.29, 1.42),
        ('Road', 'thunder'): (4.5, -5.55, 0, -.93, 1.36),
    }
    for key, root in models.items():
        if key not in poses:
            root.users_collection[0].hide_render = True
            continue
        x, y, z, angle, size = poses[key]
        root.location = (x, y, z)
        root.rotation_euler.z = angle
        root.scale *= size
    collection = folder('Studio', scene.collection)
    bpy.ops.mesh.primitive_plane_add(size=200, location=(0,0,-.005))
    floor = bpy.context.object
    floor.data.materials.append(material(dict(name='Slate', color=(.065,.085,.11), roughness=.5,
                                              metallic=.12, coat=0, tint=None, emission=None)))
    scene.camera = attach('Study', bpy.data.cameras.new('Orthographic camera'))
    scene.camera.data.type = 'ORTHO'
    scene.camera.data.ortho_scale = 18.6
    scene.camera.location = (0, -24, 18)
    scene.camera.rotation_euler = (-scene.camera.location).to_track_quat('-Z','Y').to_euler()
    for name, location, color, energy, w, h in [
            ('Key', (-8,-6,13), (1,.88,.74), 3800, 9, 5),
            ('Rim', (5,9,10), (.68,.83,1), 4800, 12, 2),
            ('Strip', (10,-7,6), (.83,.93,1), 1550, 7, 2)]:
        light = attach(name, bpy.data.lights.new(name, type='AREA'))
        light.location = location
        light.rotation_euler = (-light.location).to_track_quat('-Z','Y').to_euler()
        light.data.shape = 'RECTANGLE'
        light.data.size, light.data.size_y = w, h
        light.data.energy, light.data.color = energy, color
    if str(preview[0]) != '-':
        scene.render.filepath = str(preview[0].resolve())
        bpy.ops.render.render(write_still=True)
    if len(preview) > 1:
        for key, root in models.items():
            root.users_collection[0].hide_render = True
        for key, x, angle in [('j20', -4.5, 2.25), ('su35', 4.5, -0.92)]:
            root = models['Air', key]
            root.users_collection[0].hide_render = False
            root.location = (x, -1.45, 0.42)
            root.rotation_euler.z = angle
        scene.render.resolution_x, scene.render.resolution_y = 1280, 560
        scene.camera.data.ortho_scale = 19.5
        scene.render.filepath = str(preview[1].resolve())
        bpy.ops.render.render(write_still=True)

# Reopen the saved file to check that studio staging did not leak into the asset library.
bpy.ops.wm.open_mainfile(filepath=str(output.resolve()), load_ui=False)
for kind, count in counts.items():
    collections = bpy.data.collections[kind].children
    assert len(collections) == count
    for item in collections:
        assert item.asset_data and not item.hide_render
        assert (item.instance_offset - bpy.data.objects[item.name].location).length < .0001
        if kind == 'Road':
            wheels = [o for o in item.objects if o.parent and o.parent.name.startswith('Axles')]
            assert len(wheels) == 4
            for wheel in wheels:
                scale = wheel.matrix_world.to_scale()
                assert max(scale) - min(scale) < 1e-5, wheel.name
                tyre = next(o for o in wheel.children if o.name.startswith('Tyre'))
                assert abs(min((tyre.matrix_world @ v.co).z for v in tyre.data.vertices)) < 1e-5
                rim = next(o for o in wheel.children if o.name.startswith('Rim'))
                outer = max(rim.data.vertices, key=lambda v: v.co.x)
                assert abs((rim.matrix_world @ outer.co).x - wheel.parent.parent.location.x) > abs(wheel.location.x) * scale.x
        assert sum(o.type == 'MESH' for o in item.objects) >= (6 if kind == 'Air' else 15)
print('Verified saved Blender collections and their instance origins:', counts)
