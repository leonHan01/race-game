"""Assemble the motorcycles from their indexed game meshes, with local steering and wheel pivots."""
import json
import sys
from pathlib import Path
import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from blender_mesh import geometry, material

source, output, *shots = map(Path, sys.argv[sys.argv.index('--') + 1:])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.render.threads_mode = 'FIXED'
scene.render.threads = 1
scene.cycles.device = 'CPU'
scene.cycles.samples = 8
scene.cycles.max_bounces = 3
scene.cycles.use_denoising = True
scene.render.resolution_x, scene.render.resolution_y = 1240, 680
scene.render.resolution_percentage = 100
scene.render.image_settings.color_mode = 'RGB'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.world = bpy.data.worlds.new('Studio')
scene.world.color = (.24, .29, .38)


def assemble(node, parent=None):
    mesh = meshes[node['mesh']] if 'mesh' in node else None
    obj = bpy.data.objects.new(node['name'] or mesh.name, mesh)
    collection.objects.link(obj)
    obj.parent = parent
    obj.empty_display_size = .12
    x, y, z = node['position']
    obj.location = (x, -z, y)
    x, y, z = node['scale']
    obj.scale = (x, z, y)
    for child in node['children']:
        assemble(child, obj)
    return obj


roots = {}
bikes = json.loads(source.read_text())
for item in bikes:
    collection = bpy.data.collections.new(item['root']['name'])
    scene.collection.children.link(collection)
    meshes = [geometry(spec) for spec in item['meshes']]
    root = assemble(item['root'])
    root.location.x = (len(roots) - (len(bikes)-1)/2) * 2.08
    collection.instance_offset = root.location
    collection.asset_mark()
    collection.asset_data.description = 'Dustline / ' + root.name + ' / Motorcycle with rider'
    roots[item['id']] = root

for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            view = area.spaces.active
            view.shading.color_type = 'MATERIAL'
            view.overlay.show_extras = False
            view.region_3d.view_location = (0, 0, 1)
            view.region_3d.view_distance = 11
            view.region_3d.view_rotation = Vector((-.62, 1, -.4)).to_track_quat('-Z', 'Y')
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str(output.resolve()), compress=True)

# Studio props and turntable angles are for previews only.
if shots:
    bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, -.001))
    bpy.context.object.data.materials.append(material(dict(name='Slate', color=(.072,.084,.105),
        roughness=.36, metallic=.1, coat=0, tint=None)))
    for location, size, height, energy, color in [
            ((-3,-3,5), 5, 2, 480, (1,.9,.8)), ((1,3,4), 6, 1, 780, (.69,.82,1)),
            ((4,-2,2), 4, .6, 210, (.78,.9,1)), ((-1,-4,1.8), 3, 1, 80, (1,.96,.91))]:
        bpy.ops.object.light_add(type='AREA', location=location)
        light = bpy.context.object
        light.rotation_euler = (-light.location).to_track_quat('-Z', 'Y').to_euler()
        light.data.shape = 'RECTANGLE'
        light.data.size, light.data.size_y = size, height
        light.data.energy, light.data.color = energy, color
    bpy.ops.object.camera_add(location=(0, -10, 3.25))
    camera = scene.camera = bpy.context.object
    camera.data.lens = 59
    camera.rotation_euler = (Vector((0,0,1.04)) - camera.location).to_track_quat('-Z', 'Y').to_euler()
    # Optional third and fourth outputs reproduce the original sport/enduro pair.
    for i, path in enumerate(shots):
        if i < 2:
            group = ('ember', 'iron', 'north')
            angles = (2.17, 2.03, 2.33) if i == 0 else (-.85, -1.06, -.64)
            scene.render.resolution_x, scene.render.resolution_y = 1560, 570
            camera.data.lens = 40
        else:
            group = ('apex', 'trail')
            angles = (2.18, 2.30) if i == 2 else (-.82, -.73)
            scene.render.resolution_x, scene.render.resolution_y = 1240, 680
            camera.data.lens = 59
        for key, root in roots.items():
            root.users_collection[0].hide_render = key not in group
        for j, key in enumerate(group):
            root = roots[key]
            root.location.x = (j - (len(group)-1)/2) * 2.83
            root.rotation_euler.z = angles[j]
        scene.render.filepath = str(path.resolve())
        bpy.ops.render.render(write_still=True)


# Check the saved hierarchy, independent of the temporary preview poses.
bpy.ops.wm.open_mainfile(filepath=str(output.resolve()), load_ui=False)
for item in bikes:
    collection = bpy.data.collections[item['root']['name']]
    assert collection.asset_data
    wheels = [o for o in collection.objects if o.name.startswith(('front-wheel', 'rear-wheel'))]
    assert len(wheels) == 2
    tyres = []
    for wheel in wheels:
        scale = wheel.matrix_world.to_scale()
        assert max(scale) - min(scale) < 1e-6
        tyre = next(obj for obj in wheel.children if obj.name.startswith('Tyre'))
        assert abs(min((tyre.matrix_world @ v.co).z for v in tyre.data.vertices)) < 1e-5
        tyres.append(tyre.data)
    assert tyres[0] == tyres[1]
    print('Verified wheel pivots, ground contact and shared tyres:', collection.name)
