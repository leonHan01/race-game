"""Blender surface tools for the long-hood cars. All dimensions in metres."""
import math
from collections import defaultdict
import bmesh
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
import numpy as np


def close_vents(mesh, radius):
    """Replace all three shark gills on each F12 quarter with continuous sheet metal."""
    bm = bmesh.new()
    bm.from_mesh(mesh)
    paint = mesh.materials.find('Paint_f12berlinetta')
    assert paint >= 0
    # The tdf donor has black inserts laid over the standard painted
    # air bridge and a carbon extension below the doors.
    daylight=mesh.materials.find('Daylight')
    smoked=mesh.materials.find('Smoked')
    if smoked == -1:
        import bpy
        mesh.materials.append(bpy.data.materials.get('Smoked') or bpy.data.materials.new('Smoked'))
        smoked=mesh.materials.find('Smoked')
    for v in bm.verts:
        x,y,h=v.co
        if y>1.71 and h+radius<.299:
            v.co.x*=1-.096*smooth(abs(x),.798,.952)*(1-smooth(h+radius,.142,.299))
            # Bring the projecting track splitter back inside the nose.
            v.co.y-=.103*smooth(y,1.87,2.255)*(1-smooth(h+radius,.143,.295))
            v.co.x*=1-.084*smooth(y,1.82,2.112)*smooth(abs(x),.65,.886)*(1-smooth(h+radius,.188,.305))
        if abs(y)<1.05 and abs(x)>.725 and h+radius<.24:
            # Roll the skirt inward under the door, keeping the upper crease.
            w=(1-smooth(h+radius,.164,.232))*smooth(abs(x),.729,.904)
            inner=.881+.044*(y+.23)**2
            target=min(abs(x),inner+.18*(abs(x)-inner))
            v.co.x=math.copysign(abs(x)+w*(target-abs(x)),x)
    for f in bm.faces:
        if f.material_index==daylight and f.calc_center_median().y>1.47:
            f.material_index=smoked
    forged=mesh.materials.find('Forged')
    remove=[]
    for f in bm.faces:
        if f.material_index!=forged:
            continue
        x,y,h=f.calc_center_median()
        if (abs(x)>.795 and .55<y<1.155 and .545<h+radius<.837) or (
                abs(x)>.726 and 1.798<y<2.13 and .153<h+radius<.29):
            remove.append(f)
        elif abs(x)>.797 and abs(y)<.992 and h+radius<.26:
            f.material_index=paint
    bmesh.ops.delete(bm,geom=remove,context='FACES')
    for side in (-1, 1):
        # The donor has UV and material splits. Weld just this panel; leave
        # the wheel return, glazing and all of the door boundaries separate.
        def zone(v, margin=0):
            x,y,h = v.co
            return (side*x > .775-margin and 1.219-margin < -y < 1.709+margin
                    and .811-margin < h+radius < 1.001+margin)
        bmesh.ops.remove_doubles(bm, verts=[v for v in bm.verts if zone(v,.16)], dist=.00006)
        cut = [v for v in bm.verts if zone(v)]
        assert len(cut)>40
        border = {e.other_vert(v) for v in cut for e in v.link_edges} - set(cut)
        bmesh.ops.delete(bm,geom=cut,context='VERTS')
        edges = [e for v in border if v.is_valid for e in v.link_edges if e.is_boundary
                 and e.verts[0] == v and e.verts[1] in border]
        adj = defaultdict(list)
        for a,b in (e.verts[:] for e in edges):
            adj[a].append(b)
            adj[b].append(a)
        assert adj and all(len(n)==2 for n in adj.values())
        ring=[next(iter(adj))]
        while True:
            nxt=next(v for v in adj[ring[-1]] if len(ring)==1 or v!=ring[-2])
            if nxt==ring[0]:
                break
            ring.append(nxt)
        assert len(ring)==len(adj)
        fill_skin(bm,ring,side,paint)
        # Smooth the join around the patch, including the old supporting
        # ring. Lock the wheel return and trunk cut to their original lines.
        bm.normal_update()
        near=[v for v in bm.verts if zone(v,.093) and v.is_manifold and
              all(f.material_index==paint for f in v.link_faces) and
              all(e.calc_face_angle(0)<.62 for e in v.link_edges)]
        for _ in range(5):
            moves=[]
            for v in near:
                x,y,h=v.co
                w=smooth(-y,1.13,1.315)*(1-smooth(-y,1.62,1.796))
                w*=smooth(h+radius,.8,.88)*(1-smooth(h+radius,.99,1.063))
                offsets=[e.other_vert(v).co-v.co for e in v.link_edges]
                mass=sum(1/max(.001,d.length) for d in offsets)
                dist=sum(v.normal.dot(d.normalized()) for d in offsets)/mass
                moves.append(v.normal*(.58*w*dist))
            for v,move in zip(near,moves):
                v.co+=move
            bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()


def fill_skin(bm, ring, side, paint):
    # Rotate the projection plane so it follows the crown of the fender.
    # Solve for a minimum-bending surface from the actual boundary points.
    def local(v):
        x,y,h=v.co
        return (-y,.8*h-.6*side*x,.6*h+.8*side*x)
    # Include an outer band to constrain the tangent along the cut. The
    # extra samples guide the fit but do not change the triangulated rim.
    refs=dict.fromkeys(ring)
    for v in ring:
        for e in v.link_edges:
            w=e.other_vert(v)
            if e.calc_length()<.112 and all(f.material_index==paint for f in w.link_faces):
                refs[w]=None
    pts=np.array([local(v) for v in refs])
    xy=pts[:,:2]
    def kernel(p):
        d=np.sum((p[:,None]-xy[None,:])**2,axis=2)
        return d*np.log(d+1.e-13)
    def linear(p):
        return np.column_stack((p,np.ones(len(p))))
    basis=linear(xy)
    system=np.block([[kernel(xy)+np.eye(len(xy))*.00018,basis],[basis.T,np.zeros((3,3))]])
    weights=np.linalg.lstsq(system,np.r_[pts[:,2],0.,0.,0.],rcond=None)[0]
    lo,hi=xy.min(axis=0),xy.max(axis=0)
    grid=np.mgrid[lo[0]:hi[0]:.024,lo[1]:hi[1]:.017].reshape(2,-1).T
    # Keep the exact edge loop so adjacent panels share every boundary vertex.
    n=len(ring)
    uv=np.vstack((xy[:n],grid))
    coords,_,faces,origin,_,_=delaunay_2d_cdt([Vector(p) for p in uv],[],[list(range(n))],1,1e-6)
    p=np.array(coords)
    depth=np.column_stack((kernel(p),linear(p)))@weights
    vertices={}
    for i in sorted({i for face in faces for i in face}):
        z,t=coords[i]
        a=depth[i]
        vertices[i]=ring[origin[i][0]] if origin[i] and origin[i][0]<n else bm.verts.new(
            (side*(.8*a-.6*t),-z,.6*a+.8*t))
    for tri in faces:
        f=bm.faces.new([vertices[j] for j in tri])
        f.normal_update()
        if f.normal.x*side<0:
            f.normal_flip()
        f.smooth=True
        f.material_index=paint
    assert all(not e.is_boundary for v in ring for e in v.link_edges if e.other_vert(v) in ring)


def smooth(v,a,b):
    t=min(1,max(0,(v-a)/(b-a)))
    return t*t*(3-2*t)


def sagaris_shell(mesh, radius):
    """Remove the SE aero parts and return the sill to the road-car section."""
    bm=bmesh.new()
    bm.from_mesh(mesh)
    paint=mesh.materials.find('Paint_sagaris')
    recess=mesh.materials.find('Recess')
    smoked=mesh.materials.find('Smoked')
    delete=[]
    for face in bm.faces:
        x,y,h=face.calc_center_median()
        x,z,h=abs(x),-y,h+radius
        # Rear-screen louvres, endplates, wing struts, underfloor fences.
        if ((face.material_index==recess and z>.94 and h>.753 and x<.609)
            or (z>1.69 and h>.855)
            or (z>1.675 and x<.728 and .43<h<.786) or (z>1.775 and h<.837)
            or (z>1.527 and h<.432 and x>.522)
            or (z>1.54 and h<.326)
            or (z< -1.536 and h<.358 and x>.634)
            or (z>1.59 and x>.475 and h<.518 and face.material_index!=paint)
            or (z< -1.58 and h<.317 and x>.29)
            or (abs(z)<.802 and h<.269 and x>.605)):
            delete.append(face)
        elif face.material_index==mesh.materials.find('Daylight'):
            face.material_index=smoked
    bmesh.ops.delete(bm,geom=delete,context='FACES')
    for v in bm.verts:
        x,y,h=v.co
        h+=radius
        z=-y
        if z>1.59 and h<.588:
            v.co.x*=1-.22*(1-smooth(h,.414,.588))
        if z>1.55 and h<.323:
            v.co.z+=.12*(1-smooth(h,.193,.323))
        if z< -1.526 and h<.372:
            v.co.x*=1-.14*(1-smooth(h,.238,.372))
        if z>1.48:
            v.co.y-=.144*smooth(z,1.48,1.88)
        if -1.915>z:
            v.co.y-=.045*smooth(-z,1.915,1.973)
        if abs(z)<.83 and abs(x)>.59:
            # Draw the racing louvres inboard, behind the new door skin.
            fade=(1-smooth(h,.542,.675))*(1-smooth(abs(z),.722,.828))
            target=.794-.49*(h-.474)**2
            v.co.x=math.copysign(min(abs(x),abs(x)*(1-fade)+target*fade),x)
        if h<.165:
            v.co.z+=.082*(1-smooth(h,.048,.165))
    bm.to_mesh(mesh)
    bm.free()


def tube_section(patch,name,mat,side,centre,ry,rz,x1,x2,inside=False):
    z,h=centre
    def wall(u,v):
        angle=math.tau*u
        return (side*(x1+(x2-x1)*v),-z+ry*math.cos(angle),h+rz*math.sin(angle))
    patch(name,mat,wall,28,2,(side<0)!=inside)


def sagaris_road(side,patch,tube):
    paint='Paint_sagaris'
    sin,cos,pi=math.sin,math.cos,math.pi
    def door(u,v):
        z=-.825+1.66*u
        h=.119+.608*v
        x=.828-.476*(h-.455)**2-.065*(1-smooth(h,.114,.232))
        x+=.029*(1-smooth(u,0,.276))+.031*smooth(u,.806,1)
        x+=.028*smooth(h,.451,.619)*(1-smooth(u,.052,.265))
        x-=.033*smooth(v,.675,.945)+.067*smooth(v,.807,1)
        x-=.036*(1-smooth(u,0,.148))+.023*smooth(u,.911,1)
        x-=.012*smooth(u,.799,1)*smooth(v,.514,.876)
        x-=.019*math.exp(-((u-.64)/.36)**2-((v-.25-.235*u)/.24)**2)
        x-=.016*math.exp(-((z+.388-.144*v**5)/.082)**2)*smooth(v,.27,.93)
        return (side*x,-z,h)
    patch('Continuous lower door',paint,door,64,24,side>0)
    for rear in (False,True):
        def shut(t):
            z=.579+.145*t if rear else -.378-.052*sin(pi*t)+.114*t**3
            x,y,h=door((z+.825)/1.66,.045+.834*t)
            return (x+side*.002,y,h)
        tube('Lower door reveal','Recess',[shut(i/32) for i in range(33)],.0036)
    def liner(u,v):
        angle=pi*u
        return (side*(.574+.249*v),-1.1805+.365*cos(angle),.322+.358*sin(angle))
    patch('Rear wheelhouse liner','Recess',liner,36,3,side<0)
    tube('Rocker edge',paint,[door(i/48,.061) for i in range(49)],.008)
    # One continuous superelliptical section through the upper and
    # lower bumper. The original separate corner patch stopped well short
    # of the apron. Use one common row at the shoulder instead.
    def rear_section(u,h):
        a=u*pi/2
        w=.832-.057*(1-smooth(h,.121,.323))-.12*smooth(h,.395,.824)
        depth=.398+.128*sin((h-.136)*3.93)
        z=1.539+depth*sin(a)**.84
        return (side*w*cos(a)**.75,-z,h)
    def tail(u,v):
        return rear_section(u,.136+.339*v+.027*u*u)
    patch('Rounded rear apron',paint,tail,48,17,side>0)
    def nose(u,v):
        a=u*pi/2
        x=(.812+.034*sin(v*pi))*cos(a)**.68
        z=1.533+(.383+.051*sin(v*2.96)-.096*smooth(v,.36,1))*sin(a)
        return (side*x,z,.119+.293*v+.018*sin(pi*u))
    patch('Swept chin',paint,nose,40,16,side<0)
    for name,mat,h,w in [('Front lip','Graphite',.014,.008),('Bumper crease',paint,.78,.007)]:
        tube(name,mat,[nose(i/36,h) for i in range(37)],w)
    def grille(u,v):
        x,y,h=nose(.281+u*.541,.132+.519*v*(.76+.24*sin(pi*u)))
        return x+.006*side,y+.008,h
    patch('Twin radiator inlet','Recess',grille,32,9,side<0)
    for j in range(5):
        tube('Vertical vane','Graphite',[grille((j+1)/6,k/11) for k in range(12)],.007)
    def plate(u,v):
        x,y,h=nose(.876+.124*u,.19+.377*v)
        return x,y+.013,h
    patch('Nose registration plate','Forged',plate,12,5,side<0)
    def diffuser(u,v):
        x,y,h=tail(.36+u*.64,.02+.168*v*(.48+.52*u))
        return x,y-.012,h
    patch('Lower diffuser','Graphite',diffuser,18,6,side>0)
    # A continuous return closes the SE wing recess below the rear glass.
    def boot(u,v):
        lower=.475+.027*u*u
        h=lower+(.797-.04*cos(u*pi/2)**2-lower)*v
        return rear_section(u,h)
    patch('Hatch return',paint,boot,48,18,side>0)
    def cap(u,v):
        x,y,h=boot(u,1)
        return x*(1-.19*v),y+.258*v,h-.036*v
    patch('Hatch sill',paint,cap,48,5,side<0)
    def number(u,v):
        x,y,h=boot(.888+.112*u,.31+.327*v)
        return x,y-.007,h
    patch('Registration plate','Forged',number,16,6,side<0)
    for j in (0,1):
        tube('Number plate rim','Graphite',[number(i/16,j) for i in range(17)],.007)
    def lens(t,v,d):
        x,y,h=boot(t,v)
        return x+side*d*.19,y-d*.4,h
    def pod(u,v):
        a=math.tau*u
        return lens(.496+.054*v*cos(a),.54+.394*v*sin(a),.019)
    patch('Upright tail pod','Smoked',pod,32,9,side<0)
    for j in (-1,0,1):
        def red(u,v):
            a=math.tau*u
            return lens(.496+.032*v*cos(a),.54+.233*j+.085*v*sin(a),.031)
        patch('Tail lens','Garnet lens' if j==0 else 'Brake',red,22,3,side<0)
    def marker(u,v):
        return lens(.647+.023*v*cos(u*math.tau),.291+.073*v*sin(u*math.tau),.015)
    patch('Round reflector','Brake',marker,22,3,side<0)
    # Twin transverse outlets. The black mouth is recessed behind the rolled edge.
    centre=(1.859,.286)
    for ry,rz,x1,x2,mat in [(.083,.066,.54,.828,'Forged'),(.078,.061,.781,.829,'Recess')]:
        tube_section(patch,'Side exit',mat,side,centre,ry,rz,x1,x2,mat=='Recess')
    def mouth(u,v):
        return (side*.824,-centre[0]+.082*v*cos(2*pi*u),centre[1]+.065*v*sin(2*pi*u))
    patch('Exhaust throat','Recess',mouth,32,2,side>0)
    tube('Rolled exhaust rim','Polished chrome',[(side*.830,-centre[0]+.082*cos(i*pi/16),
         centre[1]+.065*sin(i*pi/16)) for i in range(32)],.005,True)


def sagaris_hatch(patch,tube):
    # Convex, flush rear window instead of the five slats on the track donor.
    def rear(u,v):
        s=2*u-1
        z=.863+.958*v-.161*s*s*(1-.55*v)
        h=1.113-.301*v-.054*s*s-.038*v*v
        return (s*(.465+.101*v),-z,h)
    patch('Fastback screen','Tinted glass',rear,32,22,True)
    for edge in (0,1):
        def surround(u,v):
            x,y,h=rear(edge,u)
            return x*(1+.116*v),y,h-.08*v
        patch('Screen pillar','Paint_sagaris',surround,32,5,edge==1)
        tube('Screen gasket','Graphite',[rear(edge,i/32) for i in range(33)],.011)
        tube('Window reveal','Paint_sagaris',[rear(i/32,edge) for i in range(33)],.012)


def f12_chin(side,patch,tube):
    # Continue the lower bumper from the grille corners to the wheel.
    # Each row runs across the car from the inner intake to the arch.
    sections=[
        (.144,[(.282,2.278),(.436,2.259),(.603,2.188),(.751,2.091),(.839,1.926),(.866,1.789)]),
        (.183,[(.297,2.301),(.449,2.276),(.61,2.213),(.753,2.103),(.856,1.94),(.878,1.795)]),
        (.225,[(.314,2.293),(.46,2.268),(.61,2.211),(.75,2.09),(.854,1.934),(.87,1.808)]),
        (.257,[(.346,2.274),(.475,2.263),(.61,2.21),(.731,2.087),(.833,1.942),(.858,1.823)]),
        (.294,[(.422,2.224),(.488,2.205),(.61,2.17),(.704,2.091),(.791,1.951),(.837,1.838)]),
    ]
    def line(i,u):
        h,points=sections[i]
        k=min(int(5*u),4)
        t=5*u-k
        p,q=Vector(points[k]),Vector(points[k+1])
        a,b=Vector(points[max(0,k-1)]),Vector(points[min(5,k+2)])
        x,y=p.lerp(q,t*t*(3-2*t))+.5*t*(1-t)*((1-t)*(q-a)-t*(b-p))
        return Vector((x*side,y,h))
    def skin(u,v):
        i=min(int(v*4),3)
        return line(i,u).lerp(line(i+1,u),v*4-i)
    patch('Lower grille return','Paint_f12berlinetta',skin,40,12,side>0)
    tube('Chin edge','Graphite',[skin(i/40,0) for i in range(41)],.009)
