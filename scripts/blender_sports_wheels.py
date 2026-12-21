"""Outboard wheel faces and knuckle-mounted brakes for the sports fleet."""
from math import pi, cos, sin, tau
from typing import NamedTuple
import __main__ as b
from __main__ import (alloy, black, chrome, dark, nickel, steel, material, lathe,
                      rings, piece, face_ring, lettering, tube, patch, steps)


class Design(NamedTuple):
    lip: float            # outer radius, including the bead lip (metres)
    disc: float           # friction ring radius
    phase: float          # clocking of the pattern at rest
    paint: str
    mark: str
    arc: float            # half-angle occupied by the casting
    pistons: int          # outboard bank


designs = {
    'm4':        Design(.268, .195, pi/10, 'c11520', 'M',           .59, 3),
    'amggt':     Design(.266, .201, pi/10, '36383b', 'AMG',         .61, 3),
    'p911':      Design(.257, .175, pi/10, 'ef1215', 'PORSCHE',     .58, 3),
    'gt3rs':     Design(.254, .203, -.116, 'ffcf00', 'PORSCHE',     .67, 3),
    'gtr':       Design(.258, .195, .122,  'f28a27', 'brembo',      .61, 3),
    'f458':      Design(.256, .199, .036,  'ffcd06', 'Ferrari',     .63, 3),
    'aventador': Design(.261, .200, pi/10, 'a0ed0c', 'Lamborghini', .61, 3),
    'p1':        Design(.248, .195, pi/10, 'ff6406', 'McLaren',     .59, 3),
    'veyron':    Design(.264, .200, pi/12, '1353b0', 'BUGATTI',     .70, 4),
}

roundel_blue = material('Roundel blue','147ccf',.26,.21)
satin = material('Satin aluminium', 'c4c8cb', .69, .264)
smoke = material('Gunmetal', '60646b', .7, .242)
onyx = material('Black lacquer', '292d33', .57, .19)
ceramic = material('Ground steel', '777a7c', .54, .43)
finishes = {key:material("Ceramic caliper", d.paint, .265, .245) for key,d in designs.items()}
# Give the wrap a stable target independent of Blender's material suffixes.
finishes['gt3rs'].name = 'Ceramic caliper RS'



def point(x, radius, angle, offset=0):
    return (x, radius*cos(angle)-offset*sin(angle), radius*sin(angle)+offset*cos(angle))


def coin(mat, x, y, z, radius, n=8):
    piece(mat, [(x, y+radius*cos(i*tau/n), z+radius*sin(i*tau/n)) for i in range(n)],
          [tuple(range(n))])


def tyre(rim):
    w, r = b.tw, b.r
    profile = [(0,r),(.245*w,r),(.31*w,r-.009),(.375*w,r),(.555*w,r),(.617*w,r-.009),
               (.68*w,r),(.761*w,r),(.853*w,r-.003),(.923*w,r-.012),(.988*w,r-.032),
               (w,b.mix(r,rim,.497)),(.966*w,rim+.013),(.942*w,rim),(.61*w,rim-.012)]
    # Simplify only the inboard bead behind the suspension.
    lathe(b.rubber, profile+[(-.93*w,rim),(-w,r-.039)]+[(-x,y) for x,y in reversed(profile[1:11])], 40)
    b.shoulder_cuts([(.69*w,r),*profile[7:11]],40)
    b.sidewall_script(1,profile,b.mix(r,rim,.48),(r-rim)*.245,'DUSTLINE')
    patch(b.tyre,[[(x*w,(r-u)*cos(t),(r-u)*sin(t)) for x,u in [(1,.032),(1.002,.035)]]
                  for t in steps(0,tau,40)])


def rotor(d,half_width=None):
    w, r = half_width or b.tw, d.disc
    # A recessed hat, floating bobbins and three staggered bands of drillings.
    coin(dark,-.36*w,0,0,d.lip*.93,40)
    tube(black,(.23*w,0,0),(.523*w,0,0),r*.553,24)
    surface = steel if b.key in ('m4','p911','gtr') else ceramic
    lathe(surface,[(.326*w,.53*r),(.326*w,r),(.444*w,r),(.468*w,.982*r),
                 (.468*w,.53*r)],48)
    face_ring(alloy,.472*w,.563*r,.589*r,40)
    face_ring(nickel,.472*w,.967*r,.983*r)
    for i in range(14):
        angle = i*tau/14
        coin(nickel,*point(w*.527,r*.486,angle),.005,6)
        for j in range(3):
            a = angle+.068*j+.019*j*j
            coin(dark,*point(.474*w,r*(.663+.118*j),a),.0037,6)


def barrel(d, finish,half_width=None):
    w, r = half_width or b.tw, d.lip
    lathe(black,[(-.92*w,.97*r),(.929*w,.977*r),(.918*w,.915*r),(-.9*w,.915*r)],40)
    lathe(finish,[(.83*w,r),(.954*w,1.007*r),(.992*w,.991*r),(.988*w,.956*r),
                  (.91*w,.932*r),(.803*w,.924*r)],48)
    if b.key not in ('aventador','p1','gtr','m4','gt3rs'):
        face_ring(chrome,.994*w,.978*r,.994*r)
    angle = d.phase + (pi/12 if b.key=='veyron' else pi)
    tube(black,point(.80*w,.94*r,angle),point(.96*w,.874*r,angle),.0048,6)
    tube(nickel,point(.958*w,.876*r,angle),point(.99*w,.86*r,angle),.0053,6)


def badge(radius):
    w = b.tw
    def crest(mat, outline):
        piece(mat,[(.829*w,y*.001,-x*.001) for x,y in outline],[tuple(range(len(outline)))])

    coin(black,.813*w,0,0,radius+.004,24)
    face_ring(nickel,.817*w,radius-.002,radius+.001,24)
    if b.key=='m4':
        for i in range(4):
            arc = [point(.821*w,.023,t) for t in steps(i*pi/2,(i+1)*pi/2,5)]
            piece(b.white if i%2 else roundel_blue,[(.821*w,0,0)]+arc,[tuple(range(len(arc)+1))])
    elif b.key=='amggt':
        face_ring(chrome,.82*w,.022,.025,24)
        for i in range(3):
            a = i*tau/3
            piece(chrome,[point(.825*w,u,a,v) for u,v in [(-.003,-.004),(.024,0),(-.003,.004)]],[(0,1,2)])
    elif b.key in ('aventador','p911'):
        piece(b.gold,[(.824*w,y,z) for y,z in [(.021,0),(.017,.016),(-.008,.013),
               (-.023,0),(-.008,-.013),(.017,-.016)]],[tuple(range(6))])
        if b.key=='p911':
            for y in (4,10):
                crest(b.ruby,[(-14,y),(-14,y+3),(-3,y+3),(-3,y)])
            crest(black,[(2,-10),(2,1),(13,1),(12,-7),(7,-13)])
        else:
            crest(black,[(-13,14),(0,16),(13,14),(10,-6),(0,-19),(-10,-6)])
            piece(b.gold,[(.835*w,y*.001,-x*.001) for x,y in
                          [(-11,4),(-6,2),(6,6),(9,4),(6,-8),(4,-2),(-3,-2),(-7,-6)]],[tuple(range(8))])
    elif b.key=='f458':
        coin(finishes[b.key],.82*w,0,0,.029,24)
        crest(black,[(-11,13),(-6,16),(-6,20),(2,14),(4,4),(8,-3),(14,5),(14,-2),
                     (8,-7),(5,-11),(10,-19),(5,-19),(0,-11),(-4,-18),(-9,-18),(-3,-7),
                     (-5,2),(-13,6),(-14,0),(-17,8),(-12,10),(-4,7),(-3,13),(-11,10)])
    elif b.key=='p1':
        crest(chrome,[(-22,-6),(-8,3),(6,9),(18,10),(23,8),(21,2),(11,-11),
                      (12,-2),(8,1),(-2,1)])
    else:
        mark = 'GT' if b.key=='gtr' else 'EB'
        lettering(mark,.032,chrome,lambda u,v:(.827*w,v,-u))


def hub(d, finish):
    w = b.tw
    # Recess the centre below the outer lip. Five countersunk sockets sit
    # on the mounting circle, independent of the number of rim branches.
    pcd = {'p911':.130,'f458':.1143,'gtr':.1143,'p1':.112}.get(b.key,.112)
    lathe(finish,[(.51*w,.029),(.515*w,.074),(.726*w,.076),(.792*w,.069),
                  (.808*w,.046),(.797*w,.029)],30)
    badge(.039 if b.key=='veyron' else .032)
    if b.key=='veyron':
        return
    for j in range(5):
        a = d.phase+(j+.5)*tau/5
        _,y,z = point(0,pcd*.5,a)
        coin(dark,.809*w,y,z,.014,10)
        tube(nickel,(w*.81,y,z),(w*.849,y,z),.0087,6)
        coin(alloy,w*.851,y,z,.0047,6)


def blade(d, mat, angle, stations, cut=None,half_width=None):
    """Station = fraction of radius, sweep (rad), half width (mm), axial depth.
    The rear surfaces clear the entire brake envelope, even at full rotation.
    """
    loops, crown = [], []
    w = half_width or b.tw
    for u, sweep, width, depth in stations:
        a, r, h = angle+sweep, u*d.lip, width*.001
        loops.append([point(w*(depth+dx),r,a,h*t) for t,dx in
                      [(-1,-.121),(-1,-.036),(-.65,0),(.65,0),(1,-.036),(1,-.121)]])
        if cut:
            crown.append([point(w*depth+.00055,r,a,h*t) for t in (-.62,.62)])
    rings(mat,loops)
    if cut:
        patch(cut,crown)


rs_blue = material('RS blue','113873',.67,.25)
rs_edge = material('RS blue edge','2b63ab',.56,.23)


def rs_wheel(axle):
    # Five split spokes surround one centre lock. Front and rear barrels
    # use separate bead diameters, with more dish on the wider rear wheel.
    w = axle['width']/2
    d = designs['gt3rs']._replace(lip=axle['rimInches']*.0127)
    blue,edge = rs_blue,rs_edge
    barrel(d,blue,w)
    rotor(d,w)
    # Rolled outer flange sits proud of the bead. A narrow bright edge
    # catches the light around the deep blue recessed channel.
    lathe(blue,[(.968*w,d.lip-.009),(1.007*w,d.lip-.004),
                (1.013*w,d.lip+.008),(.991*w,d.lip+.014),(.94*w,d.lip+.014)],64)
    face_ring(edge,1.014*w,d.lip+.003,d.lip+.008,64)
    face_ring(black,1.003*w,d.lip-.006,d.lip-.003,64)
    for i in range(5):
        angle = d.phase+i*tau/5
        blade(d,blue,angle,[(.17,0,32,.78),(.31,0,22,.852),(.46,0,12,.916)],edge,w)
        for s in (-1,1):
            blade(d,blue,angle,[(.314,.046*s,17,.845),(.45,.115*s,12,.923),
                                 (.73,.244*s,8,.988),(.965,.307*s,8,.968)],edge,w)
        coin(nickel,*point(.834*w,.052,angle+pi/5),.004,8)
    tube(blue,(.28*w,0,0),(.83*w,0,0),.062,32)
    tube(black,(.82*w,0,0),(.986*w,0,0),.042,12)
    face_ring(alloy,.987*w,.023,.033,24)
    tube(nickel,(.987*w,0,0),(w,0,0),.016,6)
    return d.lip


def wheel():
    d = designs[b.key]
    metal = {'m4':onyx, 'amggt':onyx, 'p911':smoke, 'gtr':onyx,
             'f458':satin, 'aventador':onyx, 'p1':smoke, 'veyron':chrome}[b.key]
    tyre(d.lip)
    barrel(d,metal)
    rotor(d)
    hub(d,metal)
    count = 12 if b.key=='veyron' else 5
    for i in range(count):
        a = d.phase + i*tau/count
        if b.key=='f458':
            # Five broad, arched paddles with a raised longitudinal ridge.
            blade(d,metal,a,[(.223,0,25,.788),(.38,-.012,22,.91),(.68,-.025,15,.996),
                             (.865,-.02,16,.994),(.972,0,24,.955)],chrome)
        elif b.key=='veyron':
            blade(d,metal,a,[(.24,0,16,.787),(.44,0,12,.93),(.79,0,12,.984),(.969,0,18,.958)])
        elif b.key=='gtr':
            # RAYS centre blade flanked by two shoulders, fifteen tips in total.
            blade(d,metal,a,[(.225,0,16,.782),(.43,0,10,.903),(.72,0,8,.96),(.967,0,10,.94)])
            for s in (-1,1):
                blade(d,metal,a,[(.23,.19*s,14,.782),(.445,.273*s,11,.914),
                                 (.77,.355*s,8,.975),(.966,.39*s,11,.955)])
        elif b.key=='aventador':
            # Dione-style angular shoulders around pentagonal openings.
            blade(d,metal,a,[(.216,0,28,.78),(.38,0,22,.89),(.499,0,19,.938)],smoke)
            for s in (-1,1):
                blade(d,metal,a,[(.416,.061*s,15,.91),(.587,.158*s,13,.966),
                                 (.77,.33*s,12,1),(.967,.37*s,16,.944)],smoke)
        elif b.key=='m4':
            # Gloss black web. Each half of a double spoke splits again at the knee.
            for s in (-1,1):
                blade(d,metal,a,[(.224,.183*s,15,.78),(.43,.207*s,12,.889),
                                 (.667,.312*s,10,.976),(.967,.429*s,9,.956)])
                blade(d,metal,a,[(.585,.284*s,8,.949),(.715,.198*s,7,.987),
                                 (.967,.149*s,6,.957)])
        elif b.key=='amggt':
            for s in (-1,1):
                blade(d,metal,a,[(.21,.122*s,13,.777),(.43,.167*s,11,.886),
                                 (.78,.28*s,9,.978),(.968,.321*s,11,.943)])
        elif b.key=='p911':
            for s in (-1,1):
                blade(d,metal,a,[(.222,.11*s,13,.778),(.401,.154*s,13,.888),
                                 (.76,.23*s,12,.988),(.964,.255*s,17,.951)],chrome)
        elif b.key=='p1':
            for s in (-1,1):
                blade(d,metal,a,[(.214,.296*s,12,.784),(.453,.34*s,9,.927),
                                 (.74,.326*s,7,.989),(.966,.255*s,9,.953)])
    return d.lip


def caliper():
    """Local X is offset .371 tyre half-width from the hub by the knuckle."""
    d, paint = designs[b.key], finishes[b.key]
    w, r = b.tw, d.disc

    def at(x, radius, a):
        return (x*w,radius*r*sin(a),radius*r*cos(a))

    # A C-section straddles the friction ring. Keep both pad faces clear
    # of the disc, with the crossover above its outside diameter.
    loops = []
    # The low scallops expose the piston housings, while the flatter
    # ceramic castings carry a broad bridge across the pad openings.
    scalloped = b.key in ('m4','gtr','p911','p1')
    end = .797 if scalloped else .718
    waist = .708 if scalloped else .634
    peak = 1.116 if b.key in ('p911','veyron') else 1.088
    stations = [(0,.649,peak,.286),(.24,waist,peak,.286),(.49,.632,1.09,.286),
                (.71,waist,1.073,.264),(.89,waist,1.056,.228),(1,end,1.042,.179)]
    for t,lo,hi,depth in [(-t,*row) for t,*row in stations[:0:-1]]+stations:
        loops.append([at(x,u,t*d.arc) for x,u in
                      [(-.171,lo),(-.171,hi-.023),(-.136,hi),(depth-.066,hi),
                       (depth,hi-.047),(depth,lo+.054),(depth-.041,lo),
                       (.125,lo),(.125,1.021),(-.079,1.021),(-.079,lo)]])
    rings(paint,loops)
    for i in range(d.pistons):
        a = d.arc*.507*(2*i/(d.pistons-1)-1)
        tube(paint,at(.146,.733,a),at(.273,.733,a),r*(.141 if scalloped else .116),10)
    for sign in (-1,1):
        a = sign*d.arc*.754
        tube(dark,at(.235,.802,a),at(.274,.802,a),.009,8)
        tube(nickel,at(.269,.802,a),at(.285,.802,a),.0056,6)
        # Pad inspection slots under the outer bridge.
        if b.key in ('f458','veyron','amggt'):
            for u in (.706,.979):
                patch(nickel,[[at(.292,v,sign*d.arc*t) for v in (u,u+.015)]
                              for t in (0,.23,.47)])
        else:
            patch(dark,[[at(.289,u,sign*d.arc*t) for u in (.962,1.023)]
                        for t in (.085,.23,.394)])
            a = sign*d.arc*.23
            tube(nickel,at(.294,.958,a),at(.294,1.026,a),.0018,5)
    ink = b.white if b.key in ('m4','p911','veyron','amggt') else dark
    size = min(.037, 1.68*d.arc*r/len(d.mark))
    if b.key=='m4':
        for i,color in enumerate((b.white,dark,b.ruby)):
            piece(color,[at(.294,.849+v/r,(-.047+i*.009+u)/(.85*r)) for u,v in
                         [(0,-.012),(.008,-.012),(.019,.012),(.011,.012)]],[(0,1,2,3)])
    def script(u,v):
        if b.key in ('m4','amggt','p1','aventador'):
            u += .19*v
        if b.key=='m4':
            u += .015
        return at(.294,.849+v/r,u/(.85*r))

    lettering(d.mark,size,ink,script)
