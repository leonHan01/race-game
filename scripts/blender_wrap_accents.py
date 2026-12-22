"""Keep Blender gallery colours in sync with RoadCar's selected wrap."""
import json
from pathlib import Path
import bpy

root = Path(__file__).resolve().parents[1]
accents = json.loads((root/'src/content/wrap-accents.json').read_text())


def linear(hexcode):
    return tuple(((v/255+.055)/1.055)**2.4 for v in bytes.fromhex(hexcode[1:]))+(1,)


def material_accents():
    # Capture each car's neutral channels once so changing liveries restores
    # the original rim and lamps before applying a different colour scheme.
    channels = []
    fields = {'Carbon rim':'rim','Daylight':'lights','RS blue':'rim','RS blue edge':'rimEdge'}
    for mat in bpy.data.materials:
        # Blender suffixes the per-car brake materials in a multi-car export.
        key = 'caliper' if mat.name.startswith('Ceramic caliper') else fields.get(mat.name)
        if not key:
            continue
        node=next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
        for field in (['Base Color','Emission Color'] if key=='lights' else ['Base Color']):
            channel=node.inputs[field]
            if channel.is_linked:
                mix=channel.links[0].from_node
                # Imported glTF vertex occlusion multiplies the base colour.
                if mix.type=='MIX':
                    channel=next(i for i in mix.inputs if i.type=='RGBA' and not i.is_linked)
            channels.append((key,channel,tuple(channel.default_value)))
    teeth = bpy.data.materials.get('Pinky teeth')
    if teeth:
        tooth_shader = next(n for n in teeth.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    def apply(key):
        if teeth:
            tooth_shader.inputs['Alpha'].default_value = float(key=='gt3rpinky')
        style=accents.get(key,{})
        for attr,channel,default in channels:
            channel.default_value=linear(style[attr]) if attr in style else default
    return apply
