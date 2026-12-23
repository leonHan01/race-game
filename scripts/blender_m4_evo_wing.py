"""Build the standalone M4 GT3 EVO wing in metres.

blender -b -t 1 --factory-startup --disable-autoexec --python-exit-code 1 \
    -P scripts/blender_m4_evo_wing.py
In the GLB +Y is up, +Z points rearward. The origin is midway between
the mounting pads on the boot, independent of the source car's axle height.
"""
from math import cos, pi, sin, sqrt
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector

output = Path(__file__).resolve().parents[1]/'assets/m4-sources/m4-gt3-evo-wing.glb'
half_span = 1.032
mount = .531
bpy.ops.wm.read_factory_settings(use_empty=True)
parts = []


def material(name, rgb, metallic, roughness):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    shader = m.node_tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = (*rgb, 1.)
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Metallic'].default_value = metallic
    return m


carbon = material('Satin carbon', (.026, .033, .043), .38, .30)
black = material('Anodized uprights', (.012, .016, .022), .58, .38)
titanium = material('Titanium fasteners', (.46, .51, .56), .83, .24)
stripes = [material(name, rgb, .12, .29) for name, rgb in [
    ('Sky', (.014, .43, .88)), ('Blue', (.012, .06, .41)), ('Red', (.88, .016, .034))]]


def solid(name, mat, rings, bevel=0, smooth=False):
    # Bridge closed sections, with end caps and shared vertices at each seam.
    n = len(rings[0])
    verts = [(x,-z,y) for ring in rings for x,y,z in ring]
    end = len(verts)-n
    faces = [(j+i, j+(i+1)%n, j+n+(i+1)%n, j+n+i)
             for j in range(0,end,n) for i in range(n)]
    faces.extend([tuple(reversed(range(n))), tuple(range(end,end+n))])
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    if bm.calc_volume(signed=True) < 0:
        bmesh.ops.reverse_faces(bm, faces=list(bm.faces))
    if bevel:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=2,
                        affect='EDGES', clamp_overlap=True)
    if smooth:
        for face in bm.faces:
            face.smooth = len(face.verts) == 4
    assert all(e.is_manifold for e in bm.edges), name
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    obj = bpy.data.objects.new(name,mesh)
    mesh.materials.append(mat)
    bpy.context.collection.objects.link(obj)
    parts.append(obj)


def plate(name, mat, x, thickness, outline, bevel=.001):
    solid(name, mat, [[(x+dx,y,z) for z,y in outline]
                      for dx in (-thickness/2,thickness/2)], bevel)


def bolt(pos, axis, radius):
    axis = Vector(axis)
    u = axis.orthogonal().normalized()
    v = axis.cross(u)
    def ring(depth, r):
        return [Vector(pos)+axis*depth+r*(u*cos(i*pi/3)+v*sin(i*pi/3)) for i in range(6)]
    solid('Hex bolt', titanium, [ring(-.001,radius), ring(.003,radius), ring(.004,radius*.78)])


def blade(name, chord, start, height, slope, camber, thickness):
    # Cosine spacing around the nose and trailing edge of an inverted airfoil.
    # Keep a small finite trailing edge so each blade is a closed solid.
    samples = [.5-.5*cos(i*pi/24) for i in range(25)]
    profile = [(t,1) for t in samples]+[(t,-1) for t in samples[:0:-1]]
    sections = []
    for i in range(-16,17):
        f = i/16
        section = []
        for t, surface in profile:
            half = 5*thickness*chord*(.2969*sqrt(t)-.126*t-.3516*t*t+.2843*t**3-.1015*t**4)
            y = height + slope*t - 4*camber*t*(1-t) + .014*f*f
            section.append((half_span*f, y+surface*(half+.001*t), start+chord*t+.030*f*f))
        sections.append(section)
    solid(name,carbon,sections,smooth=True)


blade('Main plane', .327, .099, .407, .046, .022, .108)
blade('Slotted flap', .129, .396, .474, .054, .007, .13)
for s in (-1,1):
    x = mount*s
    plate('Base shoe',black,x,.111,[(-.082,0),(.086,0),(.077,.014),(-.071,.014)],.003)
    for dx in (-.04,.04):
        for z in (-.052,.052):
            bolt((x+dx,.014,z),(0,1,0),.008)
    # The forward hook runs above the main plane to a saddle on its top.
    plate('Swan neck',black,x,.024,[
        (-.056,.011),(-.033,.081),(.009,.295),(.026,.409),(.044,.453),
        (.079,.473),(.211,.469),(.245,.455),(.244,.438),(.176,.437),
        (.098,.443),(.077,.432),(.069,.410),(.060,.298),(.046,.092),(.063,.011)],.003)
    plate('Saddle',carbon,x,.070,[(.156,.414),(.239,.416),(.240,.441),(.163,.442)],.002)
    for dx in (-1,1):
        for z in (.181,.22):
            bolt((x+dx*.012,.451,z),(dx,0,0),.006)
        plate('Foot gusset',black,x+.021*dx,.016,[
            (-.039,.012),(.061,.012),(.041,.104),(.001,.104)],.002)
    plate('Endplate',carbon,s*(half_span+.005),.012,[
        (.096,.344),(.102,.495),(.132,.533),(.481,.565),(.559,.555),
        (.562,.398),(.501,.356),(.217,.322),(.127,.322)],.002)
    for z,y in [(.185,.424),(.376,.426),(.47,.498),(.522,.519)]:
        bolt((s*(half_span+.011),y,z),(s,0,0),.007)
    for i,mat in enumerate(stripes):
        z = .227+.043*i
        plate('Endplate inlay',mat,s*(half_span+.0114),.001,[
            (z,.393),(z+.039,.393),(z+.093,.492),(z+.054,.492)],0)

# Join the hardware by material, keeping a single origin for fitting.
for part in parts:
    part.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.join()
wing = bpy.context.object
wing.name = 'M4_GT3_EVO_high_wing'
wing['mountSpacing'] = 2*mount
wing['units'] = 'metres'
output.parent.mkdir(exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(output),export_format='GLB',use_selection=True,
                          export_yup=True,export_extras=True,export_animations=False)
