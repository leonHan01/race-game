"""Production 4x4 wheel faces in hub space, with shared tyre and brake hardware."""
import __main__ as b
from __main__ import (black, nickel, white, alloy, silver, chrome, dark,
                      rings, tube, lathe, patch, hoop, centre, steps, face_ring, lettering)
from math import pi, sin, cos

inches = dict(g63=22,defender=20,landcruiser=20,wrangler=17,bronco=17,jimny=15)
# Bolt count, spoke sectors, rim lip, casting, machined facet
styles = {
    'g63':         (5, 10, nickel, black, nickel),
    'defender':    (5, 5, alloy, alloy, silver),
    'landcruiser': (6, 6, nickel, alloy, chrome),
    'wrangler':    (5, 5, alloy, black, silver),
    'bronco':      (6, 10, white, white, white),
    'jimny':       (5, 5, alloy, alloy, nickel),
}


def hubcap(r,x):
    # Shallow enamel caps, with room for the ring of exposed wheel nuts.
    radius=.156*r
    tube(black,(x,0,0),(1.031*x,0,0),radius,24)
    face_ring(nickel,1.033*x,.88*radius,radius,32)
    def project(u,v):
        return (1.036*x,v,-u)
    if b.key=='g63':
        for a in steps(0,2*pi,3)[:-1]:
            b.piece(chrome,[project(radius*(u*cos(a)-v*sin(a)),radius*(u*sin(a)+v*cos(a)))
                            for u,v in [(-.11,0),(0,.91),(.11,0),(0,-.16)]],[(0,1,2,3)])
    elif b.key=='landcruiser':
        for rx,ry,dy in [(.86,.56,0),(.27,.49,0),(.72,.232,.21)]:
            patch(nickel,[[project(radius*rx*q*cos(a),radius*(dy+ry*q*sin(a)))
                           for q in [.84,1.06]] for a in steps(0,2*pi,20)])
    else:
        text,size={'defender':('LAND',.55),'wrangler':('Jeep',.746),
                   'bronco':('Ford',.76),'jimny':('S',1.52)}[b.key]
        lettering(text,radius*size,white if b.key=='bronco' else nickel,project)
        if b.key in ('defender','bronco'):
            patch(silver,[[project(radius*q*cos(a),radius*.56*q*sin(a))
                           for q in [.766,.841]] for a in steps(0,2*pi,24)])


def build(r,x):
    bolts,n,lip,base,face = styles[b.key]
    centre(r,bolts,black if b.key in ('g63','bronco','wrangler') else alloy)
    hubcap(r,x)
    # Distinct bead, machined flange, and the inner drop towards the barrel.
    lathe(lip,[(x*u,r*v) for u,v in [(.83,1.015),(.944,1.051),(.987,1.048),
          (1.006,1.019),(.991,.986),(.946,.978),(.882,.944),(.817,.941)]],60)
    if b.key=='wrangler':
        hoop(alloy,x*.987,r*1.025,r*.874,.014)
        face_ring(nickel,x*1.037,r*.875,r*.892)
        for a in steps(0,2*pi,24)[:-1]:
            y,z = r*.951*cos(a),r*.951*sin(a)
            tube(black,(x,y,z),(x+.007,y,z),.009,8)
            tube(nickel,(x+.006,y,z),(x+.01,y,z),.006,6)
    else:
        hoop(black,.926*x,r*.971,r*.922,.012)
        if b.key=='bronco':
            lathe(white,[(x*u,r*v) for u,v in [(.81,.933),(.895,.955),(.941,.917),
                                                (.916,.856),(.879,.831),(.777,.832)]],60)
        elif b.key in ('landcruiser','g63'):
            face_ring(chrome,x*.995,r*.979,r*1.008,60)

    sector=2*pi/n
    for i in range(n):
        def point(u,t,depth):
            a=(i+t)*sector
            return (x*depth,r*u*cos(a),r*u*sin(a))
        def spoke(rows,facets=((-.64,.64),)):
            # A raised ridge catches the light independently on each half.
            rings(base,[[point(u,t+side*w,d+drop) for side,drop in
                 [(-1,-.156),(-1,-.048),(-.8,-.018),(0,0),(.8,-.018),(1,-.048),(1,-.156)]]
                 for u,t,w,d in rows])
            for left,right in facets:
                patch(face,[[point(u,t+side*w,d+.004-.0225*abs(side))
                             for side in (left,right)] for u,t,w,d in rows])
        if b.key=='bronco':
            # Stamped dish with a continuous rolled return around each oval port.
            rows=[(.312,0,.5,.891),(.477,0,.5,.993),(.544,0,.5,1.024),
                  (.57,0,.368,1.016),(.62,0,.274,.984),(.677,0,.254,.936),
                  (.738,0,.298,.868),(.78,0,.401,.84),(.789,0,.5,.836),(.862,0,.5,.858)]
            for side in [-1,1]:
                patch(white,[[point(u,side*w*q,d-.034*max(0,4*q-3)*(w<.5))
                              for q in [0,.5,.82,1]] for u,_,w,d in rows])
                patch(white,[[point(u,side*w,d-offset) for offset in [.034,.109]]
                             for u,_,w,d in rows[2:-1]])
            # Small dark stud sockets where the steel disk meets the hub.
            tube(white,point(.432,0,.961),point(.432,0,1.001),r*.026,8)
        elif b.key=='defender':
            spoke([(.27,0,.293,.857),(.43,0,.239,.955),(.58,0,.169,1.019),
                   (.79,0,.128,1.029),(.87,0,.137,1.008),(.965,0,.208,.921)],
                  ((-.79,-.46),(.46,.79)))
        elif b.key=='jimny':
            spoke([(.286,0,.22,.893),(.457,0,.138,.963),(.616,.008,.135,.994),
                   (.849,.024,.158,1.013),(.965,.026,.211,.901)],((-.74,-.39),(.39,.74)))
        elif b.key=='g63':
            # Ten cross-spoke pairs with a stepped overlap at the waist.
            for sign in [-1,1]:
                spoke([(.277,.275*sign,.113,.837),(.501,.074*sign,.077,.93+.038*sign),
                       (.664,-.044*sign,.062,.991+.043*sign),(.861,-.158*sign,.049,1.008),
                       (.96,-.203*sign,.061,.942)],((-.47,.47),))
        elif b.key=='landcruiser':
            # Six two-tone swept pairs, each with one wider polished blade.
            for sign in [-1,1]:
                spoke([(.285,.128*sign,.134,.868),(.497,.123*sign,.13,.957),
                       (.782,.191*sign+.054,.118+.033*sign,1.027),
                       (.967,.217*sign+.094,.125+.043*sign,.952)],
                      ((-.69,.02),(.02,.69)) if sign>0 else ((-.74,-.146),))
        else:
            spoke([(.28,0,.226,.873),(.43,0,.193,.934),(.561,0,.166,.981)],
                  ((-.764,-.431),(.431,.764)))
            for sign in [-1,1]:
                spoke([(.486,.101*sign,.088,.958),(.633,.139*sign,.081,1.004),
                       (.818,.248*sign,.086,.977),(.914,.271*sign,.092,.937)],
                      ((-.748,-.066),) if sign>0 else ((.066,.748),))
