"""Author and resample normalized action curves using Blender's Bezier F-curves."""
import bpy
import json
from pathlib import Path
import sys

# A cycle runs from frame 1 to 61. Other channels use the action's blend weight.
tracks = {
    'Push': {
        'drive': [(0,0),(6,.105),(16,.59),(26,.946),(30,1),(36,.942),(47,.44),(56,.05),(60,0)],
        'lift': [(0,0),(30,0),(35,.078),(43,.225),(48,.202),(56,.034),(60,0)],
        'load': [(0,.048),(8,.079),(19,.102),(29,.128),(33,.128),(42,.062),(51,.024),(60,.048)],
        'swing': [(0,-.94),(3,-1),(12,-.47),(23,.65),(30,.972),(32,1),(43,.44),(54,-.57),(60,-.94)],
        'toe': [(0,0),(30,0),(38,-.39),(45,-.21),(53,.095),(60,0)],
        'arc': [(0,0),(30,0),(41,.043),(50,.024),(60,0)],
    },
    'Step': {
        'outward': [(0,0),(12,0),(22,.26),(32,.84),(39,1),(60,1)],
        'clearance': [(0,0),(10,0),(20,.044),(30,.061),(39,.036),(48,.007),(60,0)],
        'descend': [(0,0),(36,0),(43,.28),(53,.88),(60,1)],
        'reach': [(0,0),(13,0),(26,.22),(42,.73),(55,.99),(60,1)],
    },
    'Switch': {
        'compress': [(0,0),(11,1),(22,.49),(30,.04),(36,.13),(48,.84),(54,.53),(60,0)],
        'shoulders': [(0,0),(9,.23),(15,.30),(25,.135),(34,-.09),(44,-.198),(52,-.11),(60,0)],
    },
    'Balance': {
        # 95865208-1-208, 10:24.15–10:24.85 at 10 Hz. Relative hip height
        # (right ankle to pelvis / right ankle to neck), smoothed 1:2:1
        # and normalized. Only the timing transfers to the 3D crouch.
        'sink': [(0,0),(9,.077),(17,.161),(26,.269),(34,.475),(43,.717),(51,.926),(60,1)],
        'fold': [(0,0),(10,.055),(28,.39),(44,.83),(54,.98),(60,1)],
        'plant': [(0,0),(15,.07),(32,.42),(47,.83),(56,.985),(60,1)],
        'counter': [(0,0),(14,.31),(29,.9),(39,1),(51,.53),(60,0)],
    },
}

dest = Path(sys.argv[sys.argv.index('--')+1])
if not bpy.data.filepath:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    controls = bpy.data.collections.new('Motion curves')
    bpy.context.scene.collection.children.link(controls)
    controls.hide_render = True
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from blender_mocap import capture_tracks
    tracks['Corner'] = capture_tracks(controls)
    for name, channels in tracks.items():
        ctrl = bpy.data.objects.new('Curve.'+name, None)
        controls.objects.link(ctrl)
        ctrl.empty_display_size = .04
        for channel, keys in channels.items():
            for frame, value in keys:
                ctrl[channel] = float(value)
                ctrl.keyframe_insert(data_path='["'+channel+'"]', frame=frame+1, group=name)
        action = ctrl.animation_data.action
        action.name = 'Longboard / '+name
        for f in action.layers[0].strips[0].channelbag(action.slots[0]).fcurves:
            for key in f.keyframe_points:
                key.interpolation = 'BEZIER'
                key.handle_left_type = key.handle_right_type = 'AUTO_CLAMPED'
            f.update()
    bpy.context.scene.frame_end = 61
    bpy.context.scene.render.fps = 60
    bpy.ops.wm.save_as_mainfile(filepath=str(Path(sys.argv[sys.argv.index('--')+2]).resolve()))

else:
    tracks['Corner'] = bpy.data.objects['Curve.Corner'].keys()

data = {channel: [] for channels in tracks.values() for channel in channels}
for frame in range(1, 62):
    bpy.context.scene.frame_set(frame)
    for name, channels in tracks.items():
        ctrl = bpy.data.objects['Curve.'+name]
        for channel in channels:
            data[channel].append(round(ctrl[channel], 6))
for channel in tracks['Push']:
    assert data[channel][0] == data[channel][-1], channel
dest.write_text(json.dumps(data, separators=(',', ':'))+'\n')
print('Baked', len(data), 'action channels')
