"""Fit the welded metal skin before projecting trim onto the finished surface.
Body-local coordinates use the wheel centre as Z=0. Paths are (aft, height)
in metres, traced from the side reference and checked from both quarter views.
"""
import math
import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def ease(x,a,b):
    t=max(0,min(1,(x-a)/(b-a)))
    return t*t*(3-2*t)


# Lower door outline. The front shoulder and the radius below the handle
# differ even between cars that share the same door pivot in the rig.
doors={
    'tz3': [(-.394,.818),(-.448,.757),(-.46,.53),(-.447,.34),(-.394,.285),
            (-.14,.272),(.397,.278),(.67,.317),(.768,.418),(.868,.78),(.869,.865)],
    'z8coupe': [(-.408,.886),(-.468,.79),(-.496,.596),(-.507,.34),(-.479,.299),
                (-.33,.289),(.33,.29),(.559,.332),(.684,.47),(.75,.742),(.713,.89)],
    'f12cilindri': [(-.435,.89),(-.51,.782),(-.524,.596),(-.495,.323),(-.419,.259),
                    (.032,.247),(.459,.284),(.615,.374),(.81,.738),(.766,.89)],
    'bristolfighter': [(-.206,.837),(-.261,.709),(-.458,.435),(-.494,.384),
                        (-.443,.36),(.381,.356),(.584,.39),(.735,.565),(.816,.825)],
    'vipergts': [(-.301,.85),(-.398,.758),(-.496,.612),(-.52,.431),(-.456,.328),
                 (-.33,.311),(.403,.321),(.581,.357),(.75,.603),(.807,.881)],
    'peugeot907': [(-.318,.795),(-.382,.755),(-.368,.577),(-.292,.306),
                   (-.22,.263),(.41,.269),(.598,.302),(.788,.666),(.829,.854)],
    'devongtx': [(-.401,.794),(-.423,.666),(-.395,.537),(-.234,.47),(.319,.472),
                 (.584,.51),(.709,.641),(.76,.837)],
}

# Amount of roll at bumper corners, shoulder and sill. The sharp TZ3 tail
# and the edge above the 12Cilindri diffuser are intentionally retained.
rolls={
    'tz3':(.56,.23,.31),'z8coupe':(.67,.66,.44),'f12cilindri':(.42,.29,.25),
    'bristolfighter':(.67,.57,.44),'vipergts':(.47,.43,.39),
    'peugeot907':(.58,.66,.42),'devongtx':(.56,.51,.39),
}


def fair(mesh,key,spec):
    bm=bmesh.new()
    bm.from_mesh(mesh)
    metal=mesh.materials.find('Paint_'+key)
    glass=mesh.materials.find('Tinted glass')
    assert metal>=0 and glass>=0
    shell=[v for v in bm.verts if any(f.material_index in (metal,glass) for f in v.link_faces)]
    count=len(bm.verts)
    # Only the UV duplicates and coincident rails are welded. The threshold
    # is one hundredth of a millimetre, far below the narrowest panel gap.
    bmesh.ops.remove_doubles(bm,verts=shell,dist=.00001)
    bm.normal_update()
    joined=count-len(bm.verts)
    assert joined>250, (key,joined)
    base,r=spec['halfBase'],spec['radius']
    front,back,side=rolls[key]
    active=[]
    for v in bm.verts:
        if not v.is_manifold or any(f.material_index!=metal for f in v.link_faces):
            continue
        x,y,z=v.co
        h=z+r
        at_end=ease(abs(y),base+.30,base+.54)
        outer=ease(abs(x),.52,.725)
        if h<.163 or h>1.1 or (not at_end and not outer):
            continue
        # Never contract an opening, a panel gap or its first supporting row.
        dist=math.hypot(abs(y)-base,max(h-r,0))
        weight=(front if y>0 else back)*at_end+side*(1-at_end)*outer
        weight*=ease(dist,r+.025,r+.109)*ease(h,.163,.245)
        if weight>.005:
            active.append((v,weight,[e.other_vert(v) for e in v.link_edges]))
    # Normal-only, inverse-edge-weighted relaxation does not bunch the dense
    # rows near the wheel lips. Limit displacement from each source station.
    start=[v.co.copy() for v,_,_ in active]
    for _ in range(8):
        moves=[]
        for (v,weight,near),origin in zip(active,start):
            n=v.normal
            value=denom=0.
            for other in near:
                delta=other.co-v.co
                w=1/max(.0006,delta.length)
                value+=w*delta.dot(n)
                denom+=w
            shift=n*(weight*value/denom)
            limit=.022 if abs(v.co.y)>base+.34 else .009
            total=v.co+shift-origin
            if total.length>limit:
                total.length=limit
            moves.append(origin+total)
        for (v,_,_),point in zip(active,moves):
            v.co=point
        bm.normal_update()
    for f in bm.faces:
        if f.material_index in (metal,glass):
            f.smooth=True
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    print('Welded',key,joined,'vertices. Faired',len(active),'stations.')


def metal_tree(mesh,key):
    metal=mesh.materials.find('Paint_'+key)
    faces=[p.vertices[:] for p in mesh.polygons if p.material_index==metal]
    return BVHTree.FromPolygons([v.co for v in mesh.vertices],faces,all_triangles=True)


def door(key,spec,side,tree,tube):
    path=[Vector(p) for p in doors[key]]
    pts=[]
    def sample(z,h):
        # Tip the ray down on the shoulder. This follows the top of the door
        # around the waist instead of jumping directly to the side window.
        slope=.82*ease(h,.64,.866)
        origin=(side*1.4,-z,h-spec['radius']+slope*(1.4-spec['bodyWidth']*.422))
        p,n,_,_=tree.ray_cast(origin,(-side,0,-slope))
        if p is None or side*p.x<.545:
            return
        if n.x*side<0:
            n.negate()
        point=p+n*.0011+Vector((0,0,spec['radius']))
        if pts and (point-pts[-1]).length>.042:
            if len(pts)>2:
                tube('Door reveal','Recess',pts,.0031)
            pts.clear()
        pts.append(point)
    for i in range(len(path)-1):
        b,c=path[i:i+2]
        a=path[max(0,i-1)]
        d=path[min(len(path)-1,i+2)]
        length=(c-b).length
        m=(c-a).normalized()*length
        n=(d-b).normalized()*length
        steps=max(9,math.ceil(length/.019))
        for j in range(steps):
            t=j/steps
            sample(*(b.lerp(c,t*t*(3-2*t))+t*(1-t)*((1-t)*m-t*n)))
    sample(*path[-1])
    if len(pts)>2:
        tube('Door reveal','Recess',pts,.0031)


def wheel_tubs(key,spec,side,patch):
    # The flat inner liner ends below the tread crown. Close the band above
    # it well inside the tyre, including at full steering lock. Keep these
    # caps separate from the moving wheel and the painted arch return.
    radius=spec['radius']
    for axle in (-1,1):
        inset=.19 if axle<0 else .057
        x=side*(spec['halfTrack']-spec['width']*.55-inset)
        y=-axle*spec['halfBase']
        def cap(u,v):
            a=math.pi*u
            r=radius-.085+v*(.131 if key in doors else .116)
            return x,y+r*math.cos(a),radius+r*math.sin(a)
        patch('Wheel tub crown','Recess',cap,48,3,side>0)
