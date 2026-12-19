"""Render the Road collection in a temporary studio. Does not save the .blend."""
import bpy
import sys
from pathlib import Path
from mathutils import Vector

destination, *shots = sys.argv[sys.argv.index('--') + 1:]
scene = bpy.context.scene
scene.render.threads_mode = 'FIXED'
scene.render.threads = 1
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 9
scene.cycles.max_bounces = 4
scene.cycles.use_denoising = True
scene.render.resolution_x, scene.render.resolution_y = 1120, 612
scene.world.color = (.095, .115, .15)
bpy.data.collections['Air'].hide_render = True
cars = {c.name.split()[0].lower(): c for c in bpy.data.collections['Road'].children}

bpy.ops.mesh.primitive_plane_add(size=240, location=(0, 0, -.002))
floor = bpy.data.materials.new('Anthracite')
if not floor.node_tree:
    floor.use_nodes = True
shader = floor.node_tree.nodes.get('Principled BSDF')
shader.inputs['Base Color'].default_value = (.058, .068, .081, 1)
shader.inputs['Roughness'].default_value = .36
bpy.context.object.data.materials.append(floor)

# Long rectangular softboxes trace the belt line, windshield and wheel shoulders.
for location, width, height, energy, color in [
        ((-4, -4, 5.5), 6, 2.6, 620, (1, .91, .82)),
        ((1, 4, 4), 7, 1.1, 1020, (.72, .84, 1)),
        ((5, -2, 2.3), 5, .5, 320, (.78, .9, 1)),
        ((-2, -6, 1.7), 3, 1.6, 130, (1, .96, .91))]:
    bpy.ops.object.light_add(type='AREA', location=location)
    light = bpy.context.object
    light.rotation_euler = (-light.location).to_track_quat('-Z', 'Y').to_euler()
    light.data.shape = 'RECTANGLE'
    light.data.size, light.data.size_y = width, height
    light.data.energy, light.data.color = energy, color

bpy.ops.object.camera_add()
camera = scene.camera = bpy.context.object
camera.data.lens = 58
for shot in shots:
    model, view = shot.split('-')
    angle = {'front': 2.36, 'rear': -.82, 'side': 1.571, 'wheel': 1.94}[view]
    for key, collection in cars.items():
        collection.hide_render = key != model
    root = bpy.data.objects[cars[model].name]
    root.location = (0, 0, 0)
    root.rotation_euler.z = angle
    height = max((o.matrix_world @ v.co).z for o in cars[model].objects if o.type == 'MESH'
                 for v in o.data.vertices)
    distance = max(8.1, 8.65 * root.scale.y, height * 4.65)
    # Keep the top ray below the horizon even when framing the tallest roof lamps.
    camera.location = (0, -distance, height * .49 + max(1.88, distance * .205))
    target = Vector((0, 0, height * .47))
    if view == 'wheel':
        bpy.context.view_layer.update()
        hub = next(o for o in cars[model].objects if o.name.startswith('Front L'))
        target = hub.matrix_world.translation + Vector((.08, 0, .1)) * root.scale.z
        camera.location = target + Vector((0, -3.95, .49)) * root.scale.z
    camera.rotation_euler = (target - camera.location).to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = str(Path(destination, 'blender-' + shot + '.png').resolve())
    bpy.ops.render.render(write_still=True)
