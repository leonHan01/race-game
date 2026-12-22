"""Recessed bonnet openings, in the same coordinates as Coach.deck."""
from math import ceil, sqrt
import bmesh
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
import __main__ as b
from __main__ import black, dark, mix, steps, patch

# Blade count, depth in metres and (distance from nose, inner and outer
# half-width fractions). Leave metal between the two centre outlets.
ducts = {
    'supragt500': (3,.067,[(.371,.256,.394),(.453,.204,.456),(.72,.229,.486),(.834,.308,.449)]),
    'gt3rs': (1,.078,[(.512,.126,.341),(.596,.089,.402),(.859,.128,.414),
                       (1.034,.205,.394),(1.116,.296,.372)]),
    'm4gt3': (3,.079,[(.402,.178,.259),(.463,.153,.392),(.613,.193,.555),
                       (.816,.333,.566),(.882,.424,.521)]),
    'r8lms': (2,.084,[(.393,.091,.194),(.46,.074,.372),(.742,.065,.444),(.802,.065,.37)]),
    'f296': (1,.073,[(.378,.087,.199),(.424,.078,.312),(.65,.062,.437),(.699,.065,.397)]),
    'z06gt3': (3,.085,[(.429,.073,.204),(.52,.062,.382),(.783,.06,.412),(.861,.074,.307)]),
    'm720gt3': (2,.078,[(.49,.082,.155),(.576,.075,.249),(.771,.06,.391),(.831,.073,.362)]),
    'bentleygt3': (5,.069,[(.497,.27,.41),(.587,.222,.467),(.952,.276,.525),(1.017,.302,.481)]),
    'vantagegt3': (6,.079,[(.452,.303,.379),(.544,.266,.449),(.912,.292,.559),(1.115,.36,.504)]),
    'rcfgt3': (2,.082,[(.609,.274,.346),(.695,.23,.482),(.941,.248,.539),(1.09,.339,.489)]),
    'hevo2': (3,.074,[(.38,.198,.278),(.47,.154,.389),(.702,.093,.455),(.76,.099,.386)]),
    'z4gt3': (3,.073,[(.563,.312,.477),(.632,.281,.521),(.888,.277,.507),(.948,.333,.46)]),
    'gt3r': (3,.074,[(.474,.195,.353),(.554,.157,.423),(.726,.171,.417),(.79,.209,.406),(.849,.217,.391)]),
    'mustanggt3': (2,.085,[(.411,.347,.497),(.491,.304,.579),(.821,.221,.508),(.896,.26,.408)]),
    'gtr': (1,.06,[(.474,.316,.372),(.538,.311,.379),(.666,.302,.386),(.737,.272,.412),(.804,.268,.412)]),
    'm4': (0,.063,[(.284,.172,.427),(.339,.15,.462),(.653,.145,.483),
                    (.986,.152,.49),(1.156,.168,.472)]),
    'm4clubsport': (3,.068,[(.837,.452,.634),(.879,.408,.669),(1.064,.424,.657),(1.107,.479,.629)]),
    'amggt': (5,.086,[(.418,.324,.455),(.477,.297,.629),(.556,.30,.68),
                       (.84,.313,.68),(1.181,.334,.666),(1.318,.36,.631)]),
    'p1': (2,.078,[(.414,.151,.221),(.511,.142,.31),(.646,.156,.367),(.752,.179,.399),
                    (.831,.226,.391),(.853,.286,.361)]),
    'senna': (3,.077,[(.36,.312,.466),(.491,.274,.533),(.761,.229,.493),(.811,.276,.45)]),
    'chisel': (5,.062,[(.39,.29,.477),(.445,.279,.499),(.716,.283,.519),(.774,.303,.501)]),
}
ducts['nismogt3'] = ducts['r35zero'] = ducts['gtr']
ducts['bugattivgt'] = ducts['mclarenvgt'] = ducts['senna']
ducts['spire'] = ducts['chisel']


def cut(c,skin,zs,us):
    model = getattr(c,'model',c.key)
    if b.spec.get('gaha'):
        # Broad, nearly rectangular extractors, with a single turning vane.
        cut_openings(c,skin,zs,us,1,.089,[(.58,.251,.662),(.63,.224,.697),
                                          (1.06,.303,.69),(1.134,.325,.66)])
        return
    if model not in ducts:
        return
    cut_openings(c,skin,zs,us,*ducts[model])
    if model=='amggt':
        # One transverse slot between the two long ducts on the safety car.
        cut_openings(c,skin,zs,us,0,.046,[(.845,-.161,.161),(.869,-.188,.188),
                                         (.896,-.188,.188),(.922,-.16,.16)])


def cut_openings(c,skin,zs,us,count,depth,stations):
    front,rear = stations[0][0],stations[-1][0]
    inner,outer = min(a for _,a,_ in stations),max(d for _,_,d in stations)
    # Keep the original perimeter grid. Its vertices will weld to the collar
    # with the rest of the skin, including the dense wheel arch samples.
    def span(values,lo,hi):
        start = max(i for i,x in enumerate(values) if x<=lo-.019)
        end = min(i for i,x in enumerate(values) if x>=hi+.019)
        return range(start,end+1)
    rows = span(zs,c.f+front,c.f+rear)
    sides = (1,) if inner<0 else (-1,1)
    for side in sides:
        cols = span(us,*sorted((side*inner,side*outer)))
        remove = [skin[i*len(us)+j] for i in rows[1:-1] for j in cols[1:-1]]
        bmesh.ops.delete(b.bm,geom=remove,context='VERTS')
        grid = [(zs[i]-c.f,us[j]*side) for i in rows for j in cols]
        build(c,side,grid,stations,count,depth)


def build(c,side,grid,stations,count,depth):
    front,rear = stations[0][0],stations[-1][0]
    length = rear-front
    width = max(hi-lo for _,lo,hi in stations)
    ts = steps(-1,1,max(7,ceil(length/.039)))
    vs = steps(-1,1,max(3,ceil(width/.054)))
    outline = ([(ts[0],v) for v in vs]+[(t,1) for t in ts[1:-1]]
               +[(ts[-1],v) for v in reversed(vs)]+[(t,-1) for t in ts[-2::-1]])

    def section(z):
        for a,d in zip(stations,stations[1:]):
            if z<=d[0]:
                f = (z-a[0])/(d[0]-a[0])
                return mix(a[1],d[1],f),mix(a[2],d[2],f)
        return stations[-1][1:]

    def uv(t,v,inset):
        # Round the four corners, taper the walls and leave a flush rim.
        k = (1+(t*v)**10)**(-.1)
        z = (front+rear)/2+t*k*(length/2-inset*min(.031,length*.08))
        lo,hi = section(z)
        return z,mix(lo,hi,.5+.5*v*k*(1-.22*inset))

    def deck(z,u):
        return c.deck(c.f+z,side*u)

    # Constrain triangulation to the rolled edge. Keep the old grid outside
    # the opening so tapered tips don't flatten the surrounding fender.
    rim = [uv(t,v,0) for t,v in reversed(outline[:-1])]
    # CDT marks the left side of a counterclockwise loop as its interior.
    points = [Vector(p) for p in rim]
    for z,u in grid:
        lo,hi = section(z)
        if z<front-.012 or z>rear+.012 or u<lo-.012 or u>hi+.012:
            points.append(Vector((z,u)))
    verts,_,faces,_,_,inside = delaunay_2d_cdt(points,[],[list(range(len(rim)))],0,1e-7)
    if sum(bool(ids) for ids in inside) != len(rim)-2:
        raise ValueError(f'{c.key}: unexpected vertices inside bonnet opening')
    b.piece(b.paint,[deck(*p) for p in verts],[f for f,ids in zip(faces,inside) if not ids])

    def point(t,v,inset,drop):
        x,y,z = deck(*uv(t,v,inset))
        # At the outboard edge the liner can run directly under the duct.
        if abs(x)>.48 and abs(z+b.base)<c.arch:
            clearance = y-b.r-sqrt(c.arch**2-(z+b.base)**2)-.009
            drop *= min(1,max(.012,clearance)/depth)
        return x,y-drop,z

    def ring(inset,h):
        return [point(t,v,inset,h) for t,v in outline]
    edge = ring(.23,.005)
    patch(b.paint,[ring(0,0),edge])
    if c.key=='m4' and not b.editions:
        # A painted ramp rises flush with the bonnet at the windscreen end.
        # Its two dark returns vanish with the depth of the stamping.
        def floor(t,v):
            return point(t,v,1,depth*(1-t)*.5)
        patch(black,[edge,[floor(t,v) for t,v in outline]])
        patch(b.paint,[[floor(t,v) for v in vs] for t in ts])
        return
    patch(black,[edge,ring(1,depth)])
    patch(dark,[[point(t,v,1,depth) for v in vs] for t in ts])
    # Inclined vanes reach the side walls. Space them by available length
    # and scale their chord to suit short slots as well as long race ducts.
    if not count:
        return
    chord = min(.043/length,.45/count)
    for i in range(count):
        mid = 2*(i+.5)/count-1 if count>1 else .38
        patch(black,[[point(mid+dt*chord,v,1,depth*h)
                      for dt,h in [(-.86,1.04),(.38,.62),(.76,.61),(.87,1.04)]]
                     for v in vs])
