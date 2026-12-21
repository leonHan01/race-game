"""Single-seater bodywork in the KITE chassis frame, dimensions in metres."""
from math import pi, sin, cos
import __main__ as b
from __main__ import (box, tube, rail, patch, rings, slab, steps, ease, mix, black,
                      dark, white, ruby, red, chrome, alloy, gold, lettering)


def airbox(loft):
    # Oval intake above the driver's helmet. The camera bar sets the roof height.
    loft(b.paint,[(.277,.136,.734,1.116),(.439,.167,.684,1.139),(.756,.162,.597,1.128),
                  (1.034,.137,.532,1.032),(1.389,.095,.513,.849),(1.852,.056,.394,.678)])
    # Long raised shoulder over the heat exchangers ties the airbox
    # into the hot-air fairings instead of ending above the rear tyres.
    loft(b.paint,[(.321,.277,.647,.838),(.54,.361,.623,.883),(.966,.356,.502,.814),
                  (1.358,.291,.445,.724),(1.799,.238,.432,.591)])
    loft(black,[(.252,.116,.951,1.112),(.319,.128,.901,1.13)])
    loft(dark,[(.248,.094,.957,1.097),(.255,.098,.949,1.098)])
    slab(b.paint,[(-.008,h,z) for h,z in ((1.087,.73),(.759,1.614),(.758,1.789),
                 (.851,1.444),(1.092,.905))],(.016,0,0))
    box(black,(0,1.155,.413),(.046,.099,.063),.01)
    box(black,(0,1.201,.414),(.241,.046,.085),.009)
    box(gold,(0,1.202,.372),(.154,.031,.008),.004)
    for s in (-1,1):
        # Rear hot-air outlets flank the taper of the engine cover.
        loft_side = [(1.314,.163,.433,.694),(1.579,.136,.426,.669),(1.82,.095,.421,.624)]
        rings(b.paint,[[(s*(.154+rx*cos(t)),mix(lo,hi,.5+.5*sin(t)),z)
                        for t in steps(0,2*pi,16)[:-1]] for z,rx,lo,hi in loft_side])
        patch(dark,[[(s*(.154+.087*k*cos(t)),.523+.094*k*sin(t),z)
                     for t in steps(0,2*pi,20)] for k,z in ((1,1.822),(.91,1.827),(.01,1.828))])


def sidepod(s,fairing):
    # A thin overhang above the sidepod mouth. The lower corner is drawn
    # inward, keeping the black floor visible through the undercut.
    profile = fairing([(0,0),(.292,.04),(.733,.257),(.971,.509),(.996,.714),
                       (.979,.915),(.865,.986),(.564,1),(0,.949)],True,2)
    rows = fairing([(-.575,.683,.238,.65),(-.471,.759,.208,.687),(-.211,.809,.161,.693),
                    (.173,.79,.148,.668),(.508,.746,.143,.588),(.855,.604,.125,.423),
                    (1.151,.461,.127,.294),(1.362,.303,.141,.24)],cuts=4)
    def skin(z,w,lo,hi,u,v):
        return s*mix(.254,w,u),mix(lo,hi,v),z
    rings(b.paint,[[skin(*r,u,v) for u,v in profile] for r in rows])
    def opening(k,z):
        return [(s*(.49+k*x),.557+k*y,z+.053*x) for x,y in
                ((-.175,.068),(-.119,.084),(.128,.086),(.174,.078),(.19,.057),
                 (.168,-.034),(.117,-.069),(-.099,-.087),(-.151,-.066),(-.175,.068))]
    patch(black,[opening(1,-.571),opening(1.013,-.609),opening(.932,-.618),opening(.88,-.589)])
    patch(dark,[opening(.908,-.588),opening(.01,-.588)])
    for i in range(6):
        x = .368+.049*i
        tube(alloy,(s*x,.501,-.592),(s*(x+.012),.614,-.596),.002,5)
    rail(b.paint,opening(1.02,-.616)[:5],.008,6)
    # The undercut exposes the dark carbon floor as it curls up to the cooler.
    patch(black,[[skin(*r,u+.014,v) for u,v in
                  ((.291,.035),(.579,.146),(.751,.251),(.827,.329))] for r in rows[:-2]])
    # Slotted shoulder follows the falling upper section, away from the door graphics.
    for z,w,lo,hi in rows[5:19:2]:
        patch(black,[[(s*mix(.254,w,u),hi-.008+.023*(u-.48)-.11*dz,z+dz+.029*(u-.59))
                      for dz in (-.009,.009)] for u in steps(.362,.698,5)])
    rail(black,[(s*.627,.162,-.891),(s*.669,.145,-.614),(s*.862,.102,-.311),
                (s*.861,.087,.491),(s*.795,.104,1.027)],.012,6)


def front_wing():
    # The outer ends of the upper flaps twist down into the end fences.
    for j,mat in enumerate((black,b.paint,black,b.paint)):
        def point(u,t,h):
            end = ease((abs(u)-.694)/.293)
            arch = sin(pi*u)**2
            y = .113+.024*arch-.019*u*u+j*(.045-.022*end)
            y += (.035+.02*j)*(1-.86*end)*t+h
            z = -b.nose+.129*u*u+.084*j+t*(.183-.019*j)
            return .987*u,y,z
        rings(mat,[[point(u,t,h) for t,h in
                   ((0,0),(.152,.012),(.478,.014),(1,.005),(1,-.004),(.382,-.006))]
                   for u in steps(-1,1,36)])
    for s in (-1,1):
        # Short curved fairings immediately inside the front tyres.
        path = [(s*x,y,-b.base-.041) for x,y in
                ((.572,.37),(.596,.526),(.613,.677),(.661,.735),(.748,.752))]
        rail(black,path,.015,7)
        rail(b.paint,[(x,y,z-.013) for x,y,z in path],.008,6)


def rear_support(s,numbers):
    # Concave outer surface of the rear wing, beginning inside the beam wing.
    curve = [(.464,.542,2.069,2.235),(.47,.657,2.007,2.293),
             (.496,.794,1.966,2.331),(.536,.886,1.942,2.359),
             (.581,.958,1.951,2.365),(.594,1.031,2.038,2.368),
             (.59,1.106,2.211,2.366)]
    rings(b.paint,[[(s*(x+dx),y,z) for z,dx in
                 ((z0,-.014),(z0,0),(z1,0),(z1,-.014))]
                 for x,y,z0,z1 in curve])
    def cap(y):
        for a,d in zip(curve,curve[1:]):
            if y<=d[1]:
                return mix(a[0],d[0],(y-a[1])/(d[1]-a[1]))
        return curve[-1][0]
    lettering('09',.139,numbers,lambda u,v:(s*(cap(.865+v)+.004),.865+v,2.15-s*u))
    for j in range(8):
        y = .921+.023*j
        box(red,(s*(cap(y)-.008),y,2.371),(.016,.014,.005),.001)
    tube(alloy,(s*.184,.386,1.994),(s*.531,.246,2.183),.007,7)
    slab(black,[(s*.103,y,z) for y,z in
         ((.401,1.722),(.433,1.919),(.875,2.134),(.866,2.016))],(.014*s,0,0))


def rear_wing():
    from blender_racers import foil
    # The lower beam dips under the central exhaust, clearing its rolled lip.
    rings(black,[[(.478*u,.426+h+.078*t-.057*(1-ease((abs(u)-.16)/.31)),1.945+.266*t)
                  for t,h in ((0,0),(.13,.023),(.39,.031),(1,.006),(1,-.009),(.37,-.012),(.06,-.01))]
                 for u in steps(-1,1,32)])
    foil(black,.481,.623,1.989,.187,.036)
    # Spoon-shaped main plane. Leave a slot under the painted DRS flap.
    rings(black,[[(.579*u,.808+.124*u*u+.086*t+h,1.949+.305*t+.03*u*u)
                  for t,h in ((0,0),(.191,.025),(.51,.024),(1,.005),(1,-.008),(.32,-.014))]
                 for u in steps(-1,1,30)])
    rings(black,[[(.579*u,y+.029*u*u,z) for y,z in
                 ((.965,2.143),(1.09,2.321),(1.088,2.344),(.969,2.344),(.951,2.195))]
                 for u in steps(-1,1,28)])
    # Shared atlas panel on the back of the flap. Its print coordinates
    # follow the same shallow arc in unwrapFormulaPaint.
    patch(b.paint,[[(x,y+.029*(x/.579)**2,2.3475) for y in (.976,1.085)]
                   for x in steps(-.556,.556,28)])
    lettering('K I T E',.112,white,lambda u,v:(u,1.031+v+.029*(u/.579)**2,2.35))
    box(black,(0,.966,2.097),(.059,.062,.224),.014,.31)
    tube(chrome,(0,1.004,2.16),(0,1.108,2.304),.009,8)
    box(black,(0,1.099,2.299),(.044,.057,.056),.006)


def rain_light():
    # Fifteen lenses sit below the single central tailpipe.
    box(black,(0,.31,2.19),(.127,.172,.032),.01)
    for s in (-1,1):
        rail(gold,[(s*.054,.386,2.207),(s*.058,.242,2.207),(s*.043,.233,2.207),
                   (0,.233,2.207)],.006,6)
    for j in range(5):
        y = .252+.029*j
        box(ruby,(0,y,2.207),(.091,.026,.008),.002)
        for i in (-1,0,1):
            x = i*.028
            tube(red,(x,y,2.211),(x,y,2.217),.01,10)
