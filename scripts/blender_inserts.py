"""Indexed Y-up inserts shared by the Blender vehicle exporters."""
import bpy
import bmesh

parts = {}


def bake(name, vertices, faces, *, bevel=0, perimeter=False, smooth=False, closed=True, crease=None, accent_faces=()):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([(x, -z, y) for x, y, z in vertices], [], faces)
    for i in accent_faces:
        mesh.polygons[i].material_index = 1
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=0.000001)
    if closed:
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        assert all(e.is_manifold for e in bm.edges), name
    if bevel:
        edges = [e for e in bm.edges if not perimeter or abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-6]
        bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=2 if perimeter else 1,
                        profile=0.5, affect='EDGES', clamp_overlap=True)
    for f in bm.faces:
        f.smooth = smooth
    bm.normal_update()
    if perimeter or crease is not None:
        # Split sharp transitions without interrupting highlights on the rounded sections.
        for e in bm.edges:
            e.smooth = e.calc_face_angle(0) < (crease if crease is not None else 1.1)
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    mesh.calc_loop_triangles()
    # Split by finish only after computing normals across all panel seams.
    batches = {}
    for tri in mesh.loop_triangles:
        if tri.area < 1e-10:
            continue
        key = name + '-accent' if tri.material_index else name
        if key not in batches:
            batches[key] = {}, [], [], []
        ids, positions, normals, indices = batches[key]
        for loop in tri.loops:
            point = mesh.vertices[mesh.loops[loop].vertex_index].co
            normal = mesh.corner_normals[loop].vector
            p = tuple(round(n, 6) for n in (point.x, point.z, -point.y))
            n = tuple(round(v * 32767) for v in (normal.x, normal.z, -normal.y))
            if (p, n) not in ids:
                ids[p, n] = len(ids)
                positions.extend(p)
                normals.extend(n)
            indices.append(ids[p, n])
    for key, (_, positions, normals, indices) in batches.items():
        parts[key] = dict(p=positions, n=normals, i=indices)
    bpy.data.meshes.remove(mesh)


def prism(name, profile, a, b, axis, **opts):
    count = len(profile)
    points = []
    for depth in [a, b]:
        for u, v in profile:
            co = [u, v]
            co.insert(axis, depth)
            points.append(co)
    faces = [tuple(range(count)), tuple(range(count, count * 2))]
    faces.extend((i, (i+1) % count, (i+1) % count + count, i+count) for i in range(count))
    bake(name, points, faces, **opts)
