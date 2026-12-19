"""A level stretch of test track for the offline driving-camera comparison."""
from math import sin, cos, pi
import bpy
from random import Random


def test_track(root, obj, material, block, white):
    # Use the game's cylindrical mountain panorama at its native angular scale.
    # Camera-only emission keeps the light on the road identical in both passes.
    sky = material('Alpine horizon', (.4,.6,.95))
    nodes = sky.node_tree.nodes
    link = sky.node_tree.links.new
    tex = nodes.new('ShaderNodeTexImage')
    tex.image = bpy.data.images.load(str(root/'public/scenery/mountains.webp'))
    coord = nodes.new('ShaderNodeTexCoord')
    link(coord.outputs['UV'], tex.inputs['Vector'])
    split = nodes.new('ShaderNodeSeparateXYZ')
    link(coord.outputs['UV'], split.inputs[0])
    ramp = nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (.86,1.12,1.35,1)
    ramp.color_ramp.elements[1].color = (.105,.32,.82,1)
    link(split.outputs['Y'], ramp.inputs[0])
    mix = nodes.new('ShaderNodeMixRGB')
    link(tex.outputs['Alpha'], mix.inputs[0])
    link(ramp.outputs[0], mix.inputs[1])
    link(tex.outputs[0], mix.inputs[2])
    emission = nodes.new('ShaderNodeEmission')
    link(mix.outputs[0],emission.inputs['Color'])
    emission.inputs['Strength'].default_value=1.9
    link(emission.outputs[0],nodes.get('Material Output').inputs[0])
    mesh=bpy.data.meshes.new('Horizon')
    pts,uv,faces=[],[],[]
    for i in range(81):
        a=(i-40)*.035
        for j in range(17):
            b=j/(16*1.567)
            pts.append((240*sin(a)*cos(b),240*cos(a)*cos(b),240*sin(b)-2))
            uv.append((.5+a/(2*pi),j/16))
            k=len(pts)-1
            if i and j:
                faces.append((k-18,k-1,k,k-17))
    mesh.from_pydata(pts,[],faces)
    mesh.materials.append(sky)
    mapping=mesh.uv_layers.new()
    for loop in mesh.loops:
        mapping.data[loop.index].uv=uv[loop.vertex_index]
    backdrop=obj('Summits',mesh)
    backdrop.visible_shadow=backdrop.visible_diffuse=backdrop.visible_glossy=False

    grass=material('Grass',(.104,.177,.043),.83)
    nodes=grass.node_tree.nodes
    link=grass.node_tree.links.new
    noise=nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value=.184
    noise.inputs['Detail'].default_value=7
    noise.inputs['Roughness'].default_value=.72
    link(nodes.new('ShaderNodeTexCoord').outputs['Object'],noise.inputs['Vector'])
    tones=nodes.new('ShaderNodeValToRGB')
    tones.color_ramp.elements[0].position=.28
    tones.color_ramp.elements[0].color=(.035,.066,.012,1)
    tones.color_ramp.elements[1].position=.7
    tones.color_ramp.elements[1].color=(.44,.48,.14,1)
    link(noise.outputs['Fac'],tones.inputs[0])
    link(tones.outputs[0],nodes.get('Principled BSDF').inputs['Base Color'])
    # Layered foothills break up the line where the in-game panorama meets the road.
    rng=Random(54)
    for side in (-1,1):
        for row in range(3):
            pts,faces=[],[]
            for j in range(241):
                y=j-6
                x=side*(17+row*12+3*sin(y*.11))
                z=(2+row*2.1)*(1+.37*sin(y*.12+row)+.24*cos(y*.25))+rng.uniform(-.27,.27)
                pts.extend([(side*(9+row*3),y,0),(x,y,z),(x*1.6,y,0)])
                k=3*j
                if j: faces.extend([(k-3,k,k+1,k-2),(k-2,k+1,k+2,k-1)])
            mesh=bpy.data.meshes.new('Ridge')
            mesh.from_pydata(pts,[],faces if side<0 else [f[::-1] for f in faces])
            hillside=grass if row==0 else material('Fir',(.06,.125+.026*row,.102),.98)
            hillside.node_tree.nodes.get('Principled BSDF').inputs['Specular IOR Level'].default_value=.035
            mesh.materials.append(hillside)
            mesh.polygons.foreach_set('use_smooth',[True]*len(mesh.polygons))
            obj('Verge',mesh)
    scarlet=material('Kerb',(.59,.022,.009))
    barrier=material('Brushed steel',(.38,.42,.46),.38,.65)
    navy=material('Gantry',(.017,.026,.04))
    gold=material('Signal',(.97,.24,.012))
    for mat,color,strength in [(gold,(1,.25,.035),.55),(white,(1,.97,.91),.25)]:
        bsdf=mat.node_tree.nodes.get('Principled BSDF')
        bsdf.inputs['Emission Color'].default_value=(*color,1)
        bsdf.inputs['Emission Strength'].default_value=strength
        mat.cycles.emission_sampling='NONE'
    for side in (-1,1):
        block(grass,(side*131,115,.006),(248,280,.01))
        block(white,(side*6.18,100,.01),(.15,250,.019))
        for i in range(-5,68):
            block(white if i%2 else scarlet,(side*6.69,2*i,.027),(.58,2,.053))
        for i in range(0,42):
            block(barrier,(side*8.4,i*4,.42),(.15,.14,.84))
        for z in (.35,.58,.81):
            block(barrier,(side*8.28,80,z),(.13,170,.205))
        for y in (4,15,26,37,48,59,70):
            block(navy,(side*8.78,y,2.37),(.066,.066,4.74))
            block(gold,(side*9.22,y,3.15),(.85,.045,3.2))
            for z in (1.91,2.17,2.43):
                block(navy,(side*9.22,y-.029,z),(.85,.024,.115)).rotation_euler.y=side*.19
        for i in range(12):
            y=10+8*i+(4 if side==1 else 0)
            block(white,(side*3.23,y,.006),(2.38,.115,.012))
            for x in (2.08,4.38):
                block(white,(side*x,y-.27,.006),(.08,.55,.012))
        block(navy,(side*7.74,33,3),(.64,1,6))
        block(gold,(side*7.74,32.48,3),(.26,.06,6))
    block(navy,(0,33,6.38),(16.65,1.28,2.1))
    block(gold,(0,32.33,5.36),(16.65,.07,.12))
    for side in (-1,1):
        for i in range(3):
            block(gold,(side*(5.81+.49*i),32.31,6.4),(.27,.08,1.21)).rotation_euler.y=.34
    title=bpy.data.curves.new('Circuit','FONT')
    title.body='D U S T L I N E'
    title.size=1.53
    title.align_x=title.align_y='CENTER'
    title.materials.append(white)
    obj('Name',title,(0,32.28,6.4)).rotation_euler.x=pi/2
