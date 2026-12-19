"""Add a baked player motion study to a Blender file containing the editable controls."""
import json
from pathlib import Path
import sys
import bpy
from mathutils import Matrix, Quaternion, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from blender_mesh import geometry, material

args = sys.argv[sys.argv.index('--') + 1:]
if '--controls' in args:
    controls = args.pop(args.index('--controls') + 1)
    args.remove('--controls')
    bpy.ops.wm.read_factory_settings(use_empty=True)
    with bpy.data.libraries.load(str(Path(controls).resolve())) as (_, imported):
        imported.collections = ['Motion curves']
    bpy.context.scene.collection.children.link(imported.collections[0])
source, output, *preview = map(Path, args)
data = json.loads(source.read_text())
scene = bpy.context.scene
assert 'Motion curves' in bpy.data.collections
scene.render.fps = data['fps']
scene.frame_start, scene.frame_end = 1, len(data['frames'])
for name, seconds in data['markers'].items():
    scene.timeline_markers.new(name, frame=1 + round(seconds * scene.render.fps))

rider = bpy.data.collections.new('Downhill / baked motion')
scene.collection.children.link(rider)
# Keep rigid equipment on local bones. The target skeleton follows the game's
# solved 3D transforms, including the joint poles and exact hand contacts.
links = {'rider-pelvis': (None, .12), 'rider-torso': ('rider-pelvis', .43),
         'rider-neck': ('rider-torso', .12), 'helmet-shell': ('rider-neck', .14),
         'smoked-wraparound-visor': ('helmet-shell', .06)}
for side in ('left-', 'right-'):
    links.update({
        side+'upper-arm': ('rider-torso', .29), side+'forearm': (side+'upper-arm', .28),
        side+'elbow': (side+'forearm', .06), side+'slide-glove': (side+'forearm', .09),
        side+'thigh': ('rider-pelvis', .41), side+'shin': (side+'thigh', .39),
        side+'knee': (side+'shin', .08), side+'foot': (side+'shin', .1),
    })

def rigid(values):
    return Matrix.Translation(values[:3]) @ Quaternion(values[3:7]).normalized().to_matrix().to_4x4()

arm = bpy.data.armatures.new('Downhill athlete')
rig = bpy.data.objects.new('Rider / solved IK', arm)
rider.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='EDIT')
indices = {spec['name']: i for i, spec in enumerate(data['meshes'])}
# Blender bones point along Y. The imported segment geometry points along Z.
axes = Matrix.Rotation(1.57079632679, 4, 'X')
for name, (parent, length) in links.items():
    bone = arm.edit_bones.new(name)
    bone.tail = (0, length, 0)
    bone.matrix = rigid(data['frames'][0][indices[name]]) @ axes
    if parent:
        bone.parent = arm.edit_bones[parent]
bpy.ops.object.mode_set(mode='OBJECT')
arm.display_type = 'STICK'
rig.show_in_front = False
parts = []
for index, spec in enumerate(data['meshes']):
    obj = bpy.data.objects.new(spec['name'], geometry(spec))
    rider.objects.link(obj)
    parts.append(obj)
    name = spec['name']
    driver = obj
    parent = None
    if name in links:
        parent, length = links[name]
        driver = rig.pose.bones[name]
        obj.parent = rig
        obj.parent_type = 'BONE'
        obj.parent_bone = name
        obj.matrix_parent_inverse = Matrix.Translation((0, -length, 0)) @ axes.inverted()
        # Pose basis is parent-relative with the rest transform removed.
        basis = arm.bones[name].matrix_local.inverted()
        if parent:
            basis = basis @ arm.bones[parent].matrix_local
    driver.rotation_mode = 'QUATERNION'
    # Garment scale stays on the mesh, never on its child bones.
    animated_scale = any(f[index][7:] != data['frames'][0][index][7:] for f in data['frames'][1:])
    previous = None
    for frame, transforms in enumerate(data['frames'], 1):
        values = transforms[index]
        if name in links:
            local = rigid(values) @ axes
            if parent:
                local = (rigid(transforms[indices[parent]]) @ axes).inverted() @ local
            transform = basis @ local
            driver.location = transform.to_translation()
            rotation = transform.to_quaternion()
        else:
            driver.location = values[:3]
            rotation = Quaternion(values[3:7]).normalized()
        if previous and rotation.dot(previous) < 0:
            rotation.negate()
        previous = rotation
        driver.rotation_quaternion = rotation
        driver.keyframe_insert(data_path='location', frame=frame)
        driver.keyframe_insert(data_path='rotation_quaternion', frame=frame)
        if frame == 1 or animated_scale:
            obj.scale = values[7:]
        if animated_scale:
            obj.keyframe_insert(data_path='scale', frame=frame)
for obj in [rig, *parts]:
    if not obj.animation_data:
        continue
    action = obj.animation_data.action
    for curve in action.layers[0].strips[0].channelbag(action.slots[0]).fcurves:
        for key in curve.keyframe_points:
            key.interpolation = 'LINEAR'

for frame in (1, 34, 128, 229, 516, 645, 745, 762, 825, 835, 838, 843, 960, 1051, 1124):
    scene.frame_set(frame)
    for part, values in zip(parts, data['frames'][frame - 1]):
        expected = rigid(values) @ Matrix.Diagonal((*values[7:], 1))
        error = max(abs(x) for row in part.matrix_world - expected for x in row)
        assert error < .00002, (frame, part.name, error)

scene.render.threads_mode = 'FIXED'
scene.render.threads = 1
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 5
scene.cycles.max_bounces = 3
scene.cycles.use_denoising = True
scene.render.resolution_percentage = 100
scene.render.resolution_x = scene.render.resolution_y = 640
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.render.filepath = '//rider.png'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.world = bpy.data.worlds.new('Studio')
scene.world.color = (.41, .48, .59)
studio = bpy.data.collections.new('Studio')
scene.collection.children.link(studio)


def aim(obj, position, height):
    obj.location = position
    obj.rotation_euler = (Vector((0, 0, height)) - obj.location).to_track_quat('-Z', 'Y').to_euler()


for name, pos, power, size in [('Key', (2, 3, 5), 420, 4), ('Edge', (-2, -2, 3), 260, 3)]:
    light = bpy.data.lights.new(name, 'AREA')
    light.energy, light.shape, light.size = power, 'DISK', size
    lamp = bpy.data.objects.new(name, light)
    studio.objects.link(lamp)
    aim(lamp, pos, .6)

bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, -.002))
floor = bpy.context.object
floor.name = 'Slate'
floor.data.materials.append(material(dict(name='Slate', color=(.115, .155, .20), metallic=0,
                                         roughness=.68, coat=0, tint=None)))
studio.objects.link(floor)
scene.collection.objects.unlink(floor)
camera = bpy.data.objects.new('Study', bpy.data.cameras.new('Study'))
studio.objects.link(camera)
scene.camera = camera
camera.data.type = 'ORTHO'
camera.data.ortho_scale = 2.15
aim(camera, (6, 3, 2.4), .72)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            view = area.spaces.active
            view.shading.color_type = 'VERTEX'
            view.overlay.show_extras = False
            view.region_3d.view_location = (0, 0, .74)
            view.region_3d.view_distance = 3.0
            view.region_3d.view_rotation = camera.rotation_euler.to_quaternion()
bpy.ops.object.select_all(action='DESELECT')
scene.frame_set(34)
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(output.resolve()), compress=True)

# Only the still uses duplicate poses. Keep the editable file to one animated rider.
def contact_sheet(output_path, poses, width, height, camera_width, focus=.67):
    copies = []
    for frame, x, angle in poses:
        scene.frame_set(frame)
        offset = Matrix.Translation((x, 0, 0)) @ Matrix.Rotation(angle, 4, 'Z')
        for part in parts:
            copy = bpy.data.objects.new(part.name, part.data)
            studio.objects.link(copy)
            copies.append(copy)
            copy.matrix_world = offset @ part.matrix_world
    rider.hide_render = True
    camera.data.ortho_scale = camera_width
    aim(camera, (0, -9, 3.05), focus)
    scene.render.resolution_x, scene.render.resolution_y = width, height
    scene.render.filepath = str(output_path.resolve())
    bpy.ops.render.render(write_still=True)
    for copy in copies:
        bpy.data.objects.remove(copy, do_unlink=True)


if preview:
    contact_sheet(preview[0], [(34, -1.88, 2.12), (128, .02, 2.05), (229, 2, .12)], 1200, 426, 6.1)
if len(preview) > 1:
    contact_sheet(preview[1], [(148, -2.42, .65), (154, -.93, .65), (160, .76, .65),
                               (176, 2.35, .65)], 1280, 392, 6.6)
if len(preview) > 2:
    contact_sheet(preview[2], [(1, -.88, 3.55), (1, 0, 1.72), (1, .95, .58)],
                  1360, 503, 2.9, 1.21)
if len(preview) > 3:
    contact_sheet(preview[3], [(128, -2.53, 1.60), (470, -.87, -.22),
                               (229, .76, 3.08), (516, 2.59, 3.20)],
                  1480, 390, 7.4, .68)
if len(preview) > 4:
    contact_sheet(preview[4], [(581, -3.00, 0), (595, -1.56, 0), (614, -.14, 0),
                               (645, 1.26, 0), (694, 3.04, 0)], 1620, 396, 7.95, .66)
if len(preview) > 5:
    contact_sheet(preview[5], [(229, -.91, 3.08), (516, .92, 3.20)], 1240, 570, 3.69, .67)
if len(preview) > 6:
    contact_sheet(preview[6], [(478, -2.55, -.16), (489, -.88, -.16),
                               (516, .85, -.16), (531, 2.55, -.16)], 1440, 436, 7.05, .69)

if len(preview) > 7:
    contact_sheet(preview[7], [(745, -3.12, 0), (762, -1.48, 0), (825, .03, 0),
                               (838, 1.60, 0), (843, 3.18, 0)], 1680, 406, 8.1, .67)
if len(preview) > 8:
    # Repeat the same apex from the side to reveal the grip between the feet.
    contact_sheet(preview[8], [(745, -2.55, 0), (762, -1.05, 0),
                               (762, .65, 4.36), (838, 2.55, 3.12)], 1512, 390, 6.78, .56)

if len(preview) > 9:
    contact_sheet(preview[9], [(1, -1.29, 3.48), (34, 0, .3), (1, 1.32, -.15)], 1400, 728, 3.8, .81)
if len(preview) > 10:
    contact_sheet(preview[10], [(762, -.69, .05), (838, .85, 3.12)], 1200, 478, 3.25, .56)

bpy.ops.wm.open_mainfile(filepath=str(output.resolve()), load_ui=False)
assert len(bpy.data.collections['Downhill / baked motion'].objects) == len(data['meshes']) + 1
assert len(bpy.data.objects['Rider / solved IK'].pose.bones) == len(links)
assert bpy.context.scene.frame_end == len(data['frames'])
assert bpy.data.objects['Curve.Push'].animation_data.action
print('Validated motion study:', len(data['frames']), 'frames')
