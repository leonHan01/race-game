"""Retarget rear-view Vision tracks onto fixed-length rider controls in Blender's XZ plane."""
import json
from pathlib import Path

import bpy
from mathutils import Matrix, Vector


def capture_tracks(collection):
    clips = json.loads(Path(__file__).with_name('longboard-capture.json').read_text())
    arm = bpy.data.armatures.new('Projected rider controls')
    rig = bpy.data.objects.new('Retarget / corner', arm)
    collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    lengths = {'spine': .454, 'shoulders': .346, 'upper.L': .29, 'forearm.L': .28,
               'pelvis.in': .12, 'wrist.outside': .05, 'pelvis.out': .12}
    for name, size in lengths.items():
        bone = arm.edit_bones.new(name)
        bone.head = (0, 0, 0)
        bone.tail = (0, 0, size)
    arm.edit_bones['forearm.L'].parent = arm.edit_bones['upper.L']
    arm.edit_bones['forearm.L'].use_connect = True
    bpy.ops.object.mode_set(mode='POSE')
    bones = rig.pose.bones
    up = Vector((0, 0, 1))

    def place(name, start, direction=up):
        bone = bones[name]
        # Remove perspective foreshortening. Transfer direction only, never pixel length.
        rotation = up.rotation_difference(direction.normalized()).to_matrix().to_4x4()
        bone.matrix = Matrix.Translation(start) @ rotation @ bone.bone.matrix_local.to_3x3().to_4x4()
        for channel in ('location', 'rotation_quaternion'):
            bone.keyframe_insert(data_path=channel, frame=frame, group=name)
        bpy.context.view_layer.update()
        return bone

    def samples(key):
        clip = clips[key]
        rig[key] = f"{clip['source']} @ {clip['start'] + clip['first']/clip['fps']:.3f}s"
        for i, row in enumerate(clip['samples']):
            assert all(conf >= 50 for x, y, conf in row)
            yield round(i * 60 / (len(clip['samples']) - 1)) + 1, [Vector((x, 0, -y)) for x, y, _ in row]

    values = {}
    def record(channel, value):
        values.setdefault(channel, []).append((frame - 1, value))

    for frame, (hip, neck, left, right) in samples('bank'):
        spine = place('spine', Vector((-1, 0, .55)), neck - hip)
        axis = (right - left).normalized()
        shoulders = place('shoulders', spine.tail - axis * lengths['shoulders'] / 2, axis)
        record('incline', spine.vector.x)
        record('shoulderDip', -shoulders.vector.z)
    for frame, (hip, neck, shoulder, elbow, wrist) in samples('support'):
        root = Vector((0, 0, .54))
        upper = place('upper.L', root + (shoulder - hip) * (.35 / (neck - hip).length), elbow - shoulder)
        lower = place('forearm.L', upper.tail, wrist - elbow)
        record('puckReach', root.z - lower.tail.z)
    # Height ratios cancel the tracking camera's distance to the rider.
    for key, x, name, channel in [('load', .55, 'pelvis.in', 'edgeLoad'), ('exit', 1.2, 'pelvis.out', 'rise')]:
        for frame, (ankle, hip, neck, *hand) in samples(key):
            scale = .84 / (neck.z - ankle.z)
            pelvis = place(name, Vector((x, 0, .25 + (hip.z - ankle.z) * scale)))
            record(channel, pelvis.head.z)
            if hand:
                outside = place('wrist.outside', Vector((x + .18, 0, .25 + (hand[0].z - ankle.z) * scale)))
                record('railReach', outside.head.z)
    bpy.ops.object.mode_set(mode='OBJECT')
    rig.hide_render = True
    rig.hide_viewport = True
    # Low-pass the projected tracks before normalization. Each clip spans one
    # loading or unloading phase, so don't replay tracking jitter as a reversal.
    result = {}
    for channel, rows in values.items():
        times, raw = zip(*rows)
        smooth = [sum(w * raw[min(len(raw)-1, max(0, i+j-2))] for j, w in enumerate((1,4,6,4,1))) / 16
                  for i in range(len(raw))]
        peak = 0
        result[channel] = []
        for t, y in zip(times, smooth):
            peak = max(peak, min(1, (y - smooth[0]) / (smooth[-1] - smooth[0])))
            result[channel].append((t, round(peak, 5)))
    return result
