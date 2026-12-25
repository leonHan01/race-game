"""COBRA RC. Tube chassis in axle-local metres, front at negative Z."""
import __main__ as b
import bmesh
from math import cos, sin, pi
from __main__ import (alloy, black, dark, led, nickel, ruby, silver, white,
                      box, lettering, rail, rings, slab, steps, tube)
from blender_4x4_lights import blade, outline
from blender_crawlers import enamel, sides
from blender_utv import seat


def chassis():
    # No ladder frame across the live axle. Carry the belly pan only as
    # far as the trailing-arm brackets and pick up the rack on the cage.
    b.belt(black,[(-.024,.533,-.836,.363),(.052,.677,-.78,.434),(.176,.674,-.727,.528)],.014)
    box(black,(0,.598,-.615),(1.294,.205,.232),.034)
    box(alloy,(0,.608,-.489),(.275,.143,.026),.009)
    box(dark,(0,.611,-.47),(.246,.117,.015),.005)
    for s in sides:
        def path(*points):
            return [(s*x,y,z) for x,y,z in points]
        # Low boxed sill with replaceable side armour.
        slab(black,path((.723,.182,-.754),(.723,.182,.476),(.723,.016,.323),
                        (.723,.016,-.694)),(-s*.132,0,0),.012)
        tube(alloy,(s*.728,.173,-.739),(s*.728,.173,.463),.017)
        rail(black,path((.321,-.043,-b.base-.28),(.321,-.043,-b.base+.28),
                        (.52,.058,-.727),(.51,.088,.17),(.52,.274,.32),(.59,.693,.75)),.036)
        slab(black,path((.629,.114,-.713),(.629,.31,-1.052),(.629,.697,-.864),
                        (.629,.674,-.464),(.629,.147,-.408)),(-s*.06,0,0),.009)
        for d in sides:
            z=d*b.base
            if d<0:
                for t in sides:
                    tube(alloy,(s*.321,-.043,z+t*.28),(s*.29,.199,z+t*.18),.043)
                    tube(nickel,(s*.321,-.043,z+t*.28-.044),(s*.321,-.043,z+t*.28+.044),.048)
                tube(black,(s*.29,.199,z-.18),(s*.29,.199,z+.18),.036)
                tube(black,(s*.29,.199,z-.18),(s*.49,b.tower,z),.032)
                tube(black,(s*.321,-.043,z+.28),(s*.49,b.tower,z+.202),.028)
            # Both eyes follow the two moving shocks in Offroader.
            rail(black,path((.677,.705,d*.817),(.49,b.tower,z-d*.202),
                            (.49,b.tower,z),(.431,.397,z+d*.34)),.036)
            for depth in (z,z-d*.202):
                tube(alloy,(s*.441,b.tower,depth),(s*.549,b.tower,depth),.047,12)
                tube(nickel,(s*.544,b.tower,depth),(s*.561,b.tower,depth),.021,6)
            # Remote oil canisters, with anodised caps and return hoses.
            x=s*.668
            for mat,lo,hi,r in [(silver,.394,.623,.037),(b.paint,.38,.42,.041),
                                (b.paint,.603,.641,.041),(black,.538,.562,.04)]:
                tube(mat,(x,lo,z-d*.13),(x,hi,z-d*.13),r,12)
            rail(black,[(x,.641,z-d*.13),(x,.674,z-d*.164),
                        (s*.55,.683,z-d*.18),(s*.51,b.tower,z-d*.202)],.011,7)
            tube(alloy,(x,.551,z-d*.13),(s*.49,b.tower,z-d*.13),.014)


def cabin():
    # Lower both seats by the same amount as the animated driver.
    start=len(b.bm.verts)
    for s in sides:
        seat(s*.326)
    bmesh.ops.translate(b.bm,verts=list(b.bm.verts)[start:],vec=(0,0,-.076))
    for s in sides:
        def path(*points):
            return [(s*x,y,z) for x,y,z in points]
        # Keep the tubes inside the 730 mm door return, including their radii.
        rail(black,path((.691,.085,-.674),(.696,.707,-.854),(.627,1.154,-.483),
                        (.619,1.191,-.427),(.614,1.201,-.352),(.614,1.201,.547),
                        (.613,1.18,.634),(.592,.727,1.228),(.459,.408,1.76)),.029,12)
        rail(black,path((.615,1.196,.294),(.696,.728,.187),(.68,.162,.34)),.029,12)
        tube(black,(s*.604,1.185,.555),(-s*.576,.316,.565),.026)
        tube(black,(0,1.192,-.44),(s*.323,.72,-.85),.021)
        tube(black,(s*.687,.702,-.543),(s*.603,1.188,-.37),.023)
        tube(black,(s*.702,.718,-.856),(s*.702,.718,.843),.023)
        tube(black,(s*.697,.709,.833),(s*.697,.164,.429),.025)
        tube(black,(s*.699,.176,-.68),(s*.699,.701,.416),.021)
        # One broad folded trapezoid, with an inset rear sail above it.
        slab(b.paint,path((.752,.707,-.864),(.752,.707,.844),(.752,.181,.437),
                          (.752,.181,-.714)),(-s*.019,0,0),.006)
        slab(b.paint,path((.735,.734,.174),(.651,1.19,.281),(.651,1.19,.594),
                          (.735,.734,.871)),(-s*.018,0,0),.005)
        for y,lo,hi in [(.687,-.827,.793),(.199,-.68,.415)]:
            for z in steps(lo,hi,6):
                tube(alloy,(s*.752,y,z),(s*.757,y,z),.0075,6)
        for y,z in [(.758,.21),(.758,.826),(1.167,.319),(1.167,.57)]:
            x=s*(.735-.184*(y-.734))
            tube(nickel,(x,y,z),(x+s*.006,y,z),.006,6)
        # Flat woven straps inside a second, more upright A-post.
        for z in steps(-.492,.142,7):
            slab(black,path((.687,.724,z-.008),(.687,.724,z+.008),
                            (.596,1.172,z+.132),(.596,1.172,z+.116)),(-s*.004,0,0))
        for t in (.28,.56,.84):
            x=.692-.091*t
            y=.724+.448*t
            slab(black,path((x,y-.006,-.542+.169*t),(x,y+.006,-.542+.169*t),
                            (x,y+.006,.183+.107*t),(x,y-.006,.183+.107*t)),(-s*.004,0,0))
        tube(black,(s*.681,.822,-.756),(s*.808,.877,-.752),.012)
        tube(black,(s*.809,.877,-.784),(s*.809,.877,-.742),.066,18)
        tube(nickel,(s*.809,.877,-.743),(s*.809,.877,-.738),.056,18)
        # White race board supported on the rear diagonal.
        tube(black,(s*.598,.829,1.092),(s*.623,.991,1.139),.014)
        slab(white,path((.64,1.097,1.012),(.64,1.076,1.264),(.64,.876,1.228),
                        (.64,.897,.976)),(-s*.018,0,0),.01)
        lettering('04',.192,black,lambda u,v:(s*.644,.986+v+.084*s*u,1.12-s*u+.18*v))
    for z in (-.43,.579):
        tube(black,(-.616,1.195,z),(.616,1.195,z),.028,12)
    rings(black,[[(u*w,1.245-.024*u**4+dy,z) for dy,k in [(0,1),(-.026,-1)]
                  for u in steps(-k,k,16)]
                 for z,w in [(-.489,.592),(-.446,.655),(.544,.651),(.64,.606)]])
    tube(black,(-.688,.719,-.852),(.688,.719,-.852),.026)
    tube(black,(-.674,.718,.56),(.674,.718,.56),.028)


def nose():
    # The hood overhangs the shock eyes, leaving the wishbones visible.
    stations=[(-1.784,.536,.706),(-1.729,.601,.742),(-1.46,.662,.765),
              (-1.157,.701,.774),(-.839,.735,.776),(-.736,.676,.76)]
    rings(black,[[(w*u,y-.032*u*u+dy,z) for dy,k in [(0,1),(-.039,-1)]
                  for u in steps(-k,k,16)] for z,w,y in stations])
    for s in sides:
        rail(alloy,[(s*w,y-.044,z) for z,w,y in stations],.012)
        tube(black,(s*.548,.664,-1.75),(s*.442,.389,-1.725),.027)
        tube(black,(s*.698,.69,-.838),(s*.49,.24,-1.18),.027)
        for z,w,y in stations[1:5]:
            tube(nickel,(s*w*.885,y-.029,z),(s*w*.885,y-.021,z),.008,6)
        # Flush hood pins and their spring clips.
        tube(alloy,(s*.379,.734,-1.53),(s*.379,.759,-1.53),.032,14)
        tube(nickel,(s*.379,.759,-1.53),(s*.379,.774,-1.53),.009,8)
        tube(silver,(s*.355,.768,-1.511),(s*.405,.768,-1.548),.004,6)
    z=-1.789
    slab(black,[(x,y,z) for x,y in [(-.55,.686),(-.47,.713),(.47,.713),(.55,.686),
                                   (.498,.393),(.448,.345),(-.448,.345),(-.498,.393)]],(0,0,.126),.012)
    # Deep capsule slots, surrounded by rolled edges.
    for j in range(-2,3):
        x=j*.096
        slot=[(x+.037*cos(a),h+.037*sin(a),z-.007)
              for h,lo in [(.623,0),(.407,pi)] for a in steps(lo,lo+pi,8)]
        slab(dark,slot,(0,0,.01))
        rail(alloy,slot+[slot[0]],.005,6,normal=(0,0,1))
        for h in (.453,.503,.553,.603):
            tube(black,(x-.037,h,z-.008),(x+.037,h,z-.008),.005,6)
    for s in sides:
        x=s*.396
        for mat,r,d in [(dark,.121,.013),(alloy,.111,.019),(ruby,.102,.027)]:
            tube(mat,(x,.57,z),(x,.57,z-d),r,28)
        for j in range(12):
            u=x+.079*cos(j*pi/6)
            h=.57+.079*sin(j*pi/6)
            tube(enamel,(u,h,z-.026),(u,h,z-.032),.014,8)
        for j in range(7):
            u=x+(.044*cos(j*pi/3) if j else 0)
            h=.57+(.044*sin(j*pi/3) if j else 0)
            tube(led if not j else enamel,(u,h,z-.026),(u,h,z-.034),.018,10)
        tube(alloy,(x,.403,z),(x,.403,z-.016),.044,16)
        tube(dark,(x,.403,z-.015),(x,.403,z-.021),.035,16)
        tube(black,(s*.41,.333,z-.085),(s*.321,-.043,-b.base-.28),.026)
        tube(black,(s*.41,.333,z-.085),(s*.431,.397,-b.base-.34),.023)
    # Stinger hoop, roller fairlead and skid plate mounted between the A-arms.
    rail(alloy,[(x,y,z-.09) for x,y in [(-.37,.333),(-.176,.52),(-.126,.542),
                 (.126,.542),(.176,.52),(.37,.333)]],.021,10,normal=(0,0,1))
    tube(alloy,(-.454,.333,z-.085),(.454,.333,z-.085),.024)
    box(black,(0,.267,z-.012),(.478,.124,.173),.017)
    tube(alloy,(-.152,.264,z-.093),(.152,.264,z-.093),.046,16)
    for dy in (-.032,.032):
        tube(nickel,(-.132,.268+dy,z-.134),(.132,.268+dy,z-.134),.009)
    # Set the hook forward of the rollers on a short clevis and pivot pin.
    tube(alloy,(-.049,.268,z-.109),(-.049,.278,z-.176),.014)
    tube(nickel,(-.068,.278,z-.176),(-.028,.278,z-.176),.009)
    rail(enamel,[(-.074+.043*cos(t),.254+.043*sin(t),z-.178) for t in steps(.98,2*pi+.41,17)],.011)
    slab(alloy,[(x,y,d) for x,y,d in [(-.243,.224,-1.906),(.243,.224,-1.906),
                (.156,-.148,-1.669),(-.156,-.148,-1.669)]],(0,-.026,0),.009)
    box(white,(0,.102,-1.84),(.308,.222,.018),.008,-.567)
    lettering('04',.218,black,lambda u,v:(-u,.102+.844*v,-1.856-.537*v))


def tail():
    # A shallow cradle below the roof line. The spare shares the hub mesh.
    pitch,level,depth=.273,.838,1.445
    spare=b.link(b.wheel_mesh,'cobra_cargo',(0,b.r+level,depth))
    spare.rotation_mode='YXZ'
    spare.rotation_euler.y=-pi/2
    spare.rotation_euler.x=pitch
    def rack(x,y,d):
        return (x,level+y*cos(pitch)-d*sin(pitch),depth+d*cos(pitch)+y*sin(pitch))
    for s in sides:
        x=s*.321
        tube(black,rack(x,-.22,-.395),rack(x,-.22,.407),.025)
        tube(alloy,rack(x,-.22,-.38),rack(-x,-.22,.399),.018)
        tube(black,(s*.57,.398,1.775),rack(x,-.22,.407),.022)
        tube(black,(s*.58,.724,.845),rack(x,-.22,-.395),.028)
        rail(black,[(s*.698,.715,.786),(s*.586,.722,1.057),
                    (s*.555,.356,1.768),(s*.476,.343,1.895)],.024)
        tube(black,(s*.465,.226,.515),(s*.586,.722,1.057),.026)
        # Brace the front of the rack without crossing the live axle's sweep.
        pin=(s*.587,.42,1.122)
        tube(black,(s*.465,.226,.515),pin,.023)
        tube(black,pin,(s*.49,b.tower,b.base-.202),.024)
        tube(alloy,(s*.676,.706,.817),pin,.034)
        tube(silver,(s*.65,.623,.905),pin,.021)
        tube(black,(s*.666,.674,.851),(s*.646,.61,.919),.042)
        # Short side tanks and recessed stop lights beside the spare.
        box(alloy,(s*.492,.459,1.616),(.218,.198,.383),.019)
        box(black,(s*.492,.453,1.82),(.249,.139,.075),.015)
        outline(s*.492,.453,1.866,.176,.078,.032,.012)
        blade(s*.492,.453,1.863,.134,.016)
        tube(black,(s*.491,.351,1.794),(s*.206,.494,1.818),.021)
        tube(black,(s*.206,.494,1.818),(s*.138,.339,1.881),.019)
        # Three-point webbing follows the shoulder of the tyre.
        rail(black,[rack(s*.029,.217,0),rack(s*.279,.209,.333),
                    rack(s*.351,.132,.424),rack(s*.351,-.128,.424),
                    rack(s*.322,-.219,.401)],.018,6)
    rail(black,[rack(0,.219,0),rack(0,.207,-.438),rack(0,.132,-.55),
                rack(0,-.13,-.55),rack(0,-.221,-.39)],.018,6)
    tube(nickel,rack(0,.205,0),rack(0,.236,0),.058,12)
    tube(black,(-.594,.338,1.895),(.594,.338,1.895),.029)
    tube(black,(-.581,.72,1.061),(.581,.72,1.061),.027)
    tube(black,(-.206,.494,1.818),(.206,.494,1.818),.021)
    slab(black,[(x,y,z) for x,y,z in [(-.541,.33,1.895),(.541,.33,1.895),
                (.388,.214,1.663),(-.388,.214,1.663)]],(0,-.019,0),.005)
    lettering('COBRA',.144,white,lambda x,h:(x,.251+.448*h,1.795+.894*h))
    # Twin centre outlets inside the triangular guard. Match the flame
    # origins on the axle-local Offroader, above the rear skid plate.
    for s in sides:
        x=s*.064
        rail(alloy,[(s*.235,.514,1.162),(s*.226,.553,1.47),
                    (x,.422,1.704),(x,.422,1.865)],.041,12)
        tube(nickel,(x,.422,1.834),(x,.422,1.886),.047,20)
        tube(dark,(x,.422,1.886),(x,.422,1.888),.039,20)


def body():
    chassis()
    cabin()
    nose()
    tail()
