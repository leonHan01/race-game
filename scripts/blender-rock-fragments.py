"""Build four closed granite fracture meshes. Run from Blender in background mode."""
from pathlib import Path
from random import Random
import json
import bpy
import bmesh
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
material = bpy.data.materials.new('Granite • fresh cleavage and weathered rind')
if not material.node_tree:
    material.use_nodes = True
nodes = material.node_tree.nodes
tint = nodes.new('ShaderNodeVertexColor')
tint.layer_name = 'Minerals'
material.node_tree.links.new(tint.outputs[0], nodes.get('Principled BSDF').inputs[0])
nodes.get('Principled BSDF').inputs['Roughness'].default_value = .92

# Each primary cut leaves one broad, flat face. Smaller oblique cuts
# remove the corners. Bevels catch light when a shard turns over.
cuts = {
    'Wedge': [((.69, -.25, .83), .39), ((-.93,.6,-.12),.81), ((.9,.85,.18),.7)],
    'Slab': [((-.36,.28,1),.62), ((.11,-.28,-1),.56), ((.74,.98,0),.71), ((-.82,-.61,.17),.73), ((.91,-.38,-.22),.78)],
    'Knuckle': [((-.7,.22,.8),.68), ((.58,-.61,-.56),.66), ((.31,.97,-.42),.67)],
    'Spall': [((.15,-.92,.62),.53), ((-.3,.94,.58),.43), ((-.82,.23,-.52),.63)],
}
models = []
for variant,(name,planes) in enumerate(cuts.items()):
    rng = Random(1537+variant)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2)
    for v in bm.verts:
        v.co += Vector([rng.uniform(-.18,.18) for _ in range(3)])
    # Keep the large fracture planes intact through the subsequent bevel.
    bmesh.ops.triangulate(bm, faces=list(bm.faces))
    for j in range(9):
        normal = Vector([rng.uniform(-1,1) for _ in range(3)]).normalized()
        planes.append((normal,rng.uniform(.92,1.17)))
    for normal,d in planes:
        n = Vector(normal).normalized()
        split = bmesh.ops.bisect_plane(bm, geom=[*bm.verts,*bm.edges,*bm.faces],
            plane_co=n*d, plane_no=n, dist=.0001, clear_outer=True)
        edge = [e for e in split['geom_cut'] if isinstance(e,bmesh.types.BMEdge) and e.is_boundary]
        if edge:
            bmesh.ops.holes_fill(bm, edges=edge, sides=0)
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=.055)
    bmesh.ops.dissolve_limit(bm, angle_limit=.14, verts=list(bm.verts), edges=list(bm.edges))
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=.055+.014*variant, segments=1,
                    profile=.56, affect='EDGES', clamp_overlap=True)
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=.009)
    bmesh.ops.triangulate(bm, faces=list(bm.faces))
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    assert all(e.is_manifold for e in bm.edges)
    for axis in range(3):
        lo = min(v.co[axis] for v in bm.verts)
        hi = max(v.co[axis] for v in bm.verts)
        for v in bm.verts:
            v.co[axis] = (2*v.co[axis]-hi-lo)/(hi-lo)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    colors = mesh.color_attributes.new('Minerals','FLOAT_COLOR','POINT')
    p,c = [],[]
    for v in mesh.vertices:
        x,y,z = v.co
        rind = .72 + .16*z + .13*x + rng.uniform(-.09,.09)
        quartz = .2 if abs(.53*x+y+.38*z)<.16 else 0
        rgb = (rind+quartz,rind*.976+quartz,rind*.914+quartz)
        colors.data[v.index].color = (*rgb,1)
        c.extend(round(n*100) for n in rgb)
        p.extend(round(n*1000) for n in (x,z,-y))
    obj = bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = ((variant%2)*3-1.5,(variant//2)*3-1.5,1)
    mesh.materials.append(material)
    indices = [i for f in mesh.polygons for i in f.vertices]
    assert len(indices) <= 540
    models.append(dict(name=name,p=p,c=c,i=indices))
    print(name,len(p)//3,'vertices',len(indices)//3,'triangles')
(root/'src/render/generated/rock-fragments.json').write_text(json.dumps(models,separators=(',',':'))+'\n')
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art/rock-fragments.blend'), compress=True)
