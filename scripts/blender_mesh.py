"""Rebuild indexed Three.js meshes in Blender coordinates."""
import base64
import bpy
import numpy as np


def vectors(values):
    return [(x, -z, y) for x, y, z in zip(*[iter(values)] * 3)]


def material(spec):
    mat = bpy.data.materials.new(spec['name'])
    mat.diffuse_color = (*spec['color'], 1)
    if not mat.node_tree:
        mat.use_nodes = True
    tree = mat.node_tree
    shader = tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = mat.diffuse_color
    shader.inputs['Alpha'].default_value = spec.get('opacity', 1)
    shader.inputs['Metallic'].default_value = spec['metallic']
    shader.inputs['Roughness'].default_value = spec['roughness']
    shader.inputs['Coat Weight'].default_value = spec['coat']
    if 'coatRoughness' in spec:
        shader.inputs['Coat Roughness'].default_value = spec['coatRoughness']
    if spec.get('emission'):
        shader.inputs['Emission Color'].default_value = (*spec['emission'], 1)
        shader.inputs['Emission Strength'].default_value = 1
    if spec['tint']:
        vertex = tree.nodes.new('ShaderNodeVertexColor')
        vertex.layer_name = 'Tint'
        vertex.location = (-720, 250)
        mix = tree.nodes.new('ShaderNodeMixRGB')
        mix.location = (-410, 250)
        mix.blend_type = 'MULTIPLY'
        mix.inputs[0].default_value = 1
        mix.inputs[1].default_value = mat.diffuse_color
        tree.links.new(vertex.outputs['Color'], mix.inputs[2])
        tree.links.new(mix.outputs[0], shader.inputs['Base Color'])
    if texture := spec.get('normalMap') or spec.get('rotor'):
        name = 'Drilled rotor' if 'rotor' in spec else 'Tread ' + texture['name']
        image = bpy.data.images.get(name)
        if not image:
            image = bpy.data.images.new(name, texture['width'], texture['height'], alpha=False)
            image.colorspace_settings.name = 'Non-Color'
            pixels = np.frombuffer(base64.b64decode(texture['rgba']), dtype=np.uint8)
            image.pixels.foreach_set(pixels.astype(np.float32) / 255.)
            image.update()
            image.pack()
        source = tree.nodes.new('ShaderNodeTexImage')
        source.location = (-800, -230)
        source.image = image
        if 'rotor' in spec:
            tint = tree.nodes.new('ShaderNodeMixRGB')
            tint.blend_type = 'MULTIPLY'
            tint.inputs[0].default_value = 1
            tree.links.new(mix.outputs[0], tint.inputs[1])
            tree.links.new(source.outputs['Color'], tint.inputs[2])
            tree.links.new(tint.outputs[0], shader.inputs['Base Color'])
            source.extension = 'EXTEND'
            return mat
        node = tree.nodes.new('ShaderNodeNormalMap')
        node.location = (-430, -230)
        tree.links.new(source.outputs['Color'], node.inputs['Color'])
        tree.links.new(node.outputs['Normal'], shader.inputs['Normal'])
    return mat


def geometry(spec):
    mesh = bpy.data.meshes.new(spec['name'])
    points = vectors(spec['p'])
    mesh.from_pydata(points, [], list(zip(*[iter(spec['i'])] * 3)))
    mesh.update()
    if texture := spec.get('normalMap') or spec.get('rotor'):
        layer = mesh.uv_layers.new(name='Wheel coordinates')
        coords = np.asarray(texture['uv'], dtype=np.float32).reshape((-1, 2))
        layer.data.foreach_set('uv', coords[spec['i']].ravel())
    mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    mesh.normals_split_custom_set_from_vertices(vectors(spec['n']))
    if spec['tint']:
        colors = mesh.color_attributes.new('Tint', 'FLOAT_COLOR', 'POINT')
        colors.data.foreach_set('color', [n for rgb in zip(*[iter(spec['tint'])] * 3) for n in (*rgb, 1)])
    mesh.materials.append(material(spec))
    return mesh
