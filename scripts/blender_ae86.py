"""Three-door Sprinter Trueno. Heights from ground, Z from axle midpoint.

Side reference public/showroom/ae86-s.webp: wheel centres at 163 and 509,
cowl at 244, pillars at 417 and 576. Retain the game's axle and tyre rig.
"""
from math import cos, sin, pi, sqrt
import __main__ as b
from __main__ import (box, tube, rings, rail, lathe, patch, lettering, steps, mix,
                      black, dark, chrome, nickel, alloy, amber, led, red, ruby, window)
from blender_coachwork import hermite

SIDES = (-1, 1)
FRONT, BACK = -2.01, 2.065
COWL, HATCH = -.66, 1.79


def wheel(rim, w):
    # Six short cast spokes, recessed face, machined lip and four lug nuts.
    lathe(alloy,[(-.8*w,rim-.015),(.69*w,rim-.015),(.89*w,rim+.003),(-.8*w,rim+.003)],56)
    lathe(alloy,[(.25*w,.041),(.26*w,rim*.76),(.34*w,rim*.76),(.34*w,.041)],40)
    lathe(chrome,[(.68*w,rim-.019),(.95*w,rim-.011),(w,rim-.006),
                  (w,rim+.004),(.94*w,rim+.007),(.78*w,rim)],56)
    lathe(nickel,[(.7*w,rim-.028),(.75*w,rim-.026),(.75*w,rim-.018),(.68*w,rim-.018)],56)
    for i in range(6):
        a = i*pi/3
        rings(nickel,[[(x*w,d*cos(a)-u*sin(a),d*sin(a)+u*cos(a))
                       for x,u in [(.62,-h),(.79,-h),(.84,h),(.62,h)]]
                      for d,h in [(.045,.035),(.115,.022),(rim-.018,.034)]],.004)
    tube(nickel,(.38*w,0,0),(.86*w,0,0),.064,24)
    tube(black,(.86*w,0,0),(.94*w,0,0),.029,16)
    for i in range(4):
        a = (i+.5)*pi/2
        y,z = .046*cos(a),.046*sin(a)
        tube(dark,(.85*w,y,z),(.88*w,y,z),.012,10)
        tube(chrome,(.88*w,y,z),(.923*w,y,z),.007,6)


def belt(z):
    return hermite([(FRONT,.619,.47),(-1.86,.667,.205),(-1.25,.778,.158),
                    (COWL,.862,.06),(-.55,.866,.016),(HATCH,.904,.016),
                    (1.98,.913,.045),(BACK,.906,-.1)],z)


def edge(z):
    # The side window and top of the door share one folded edge.
    if z >= COWL:
        return .818-.303*(belt(min(z,HATCH))-.862)-.026*b.ease((z-HATCH)/.275)
    return .818-.036*b.ease((-z-1.58)/.5)


def flank(s,z,y):
    # A small shoulder fold over flat door skins, with rolled wheel openings.
    d = abs(abs(z)-b.base)
    radial = sqrt(d*d+max(0,y-b.r)**2)
    flare = .025*(1-b.ease((radial-.359)/.079))
    x = edge(z)+.045+flare-.038*b.ease((y-belt(z)+.066)/.066)-.046*b.ease((.455-y)/.29)
    # Cut the rear valance up behind the wheel for the exposed silencer.
    y += .116*b.ease((z-1.57)/.51)*b.ease((.49-y)/.32)
    return s*x,y,z


def arch(z):
    d = abs(abs(z)-b.base)
    return b.r+sqrt(max(0,.354**2-d*d))


def sides():
    # Each arch is cut into the sheet. The stripe follows its actual boundary.
    spans = [(FRONT,-b.base-.354),(-b.base+.354,b.base-.354),(b.base+.354,BACK)]
    for s in SIDES:
        for a,c in spans:
            zs = steps(a,c,32)
            patch(b.paint,[[flank(s,z,y) for y in (.177,.24,.314,.39,.49,.54,belt(z)-.066,
                                                   belt(z)-.036,belt(z)-.012,belt(z))] for z in zs])
        for axle in (-b.base,b.base):
            zs = [axle+.354*sin(t) for t in steps(-pi/2,pi/2,40)]
            patch(b.paint,[[flank(s,z,y) for y in (arch(z),mix(arch(z),belt(z)-.066,.5),
                            belt(z)-.066,belt(z)-.036,belt(z)-.012,belt(z))] for z in zs])
            lip = [(zs[0],.177)]+[(z,arch(z)) for z in zs]+[(zs[-1],.177)]
            patch(dark,[[(s*x,y,z) for x in (.516,abs(flank(s,z,y)[0])-.004)] for z,y in lip])
            patch(dark,[[(s*.516,h,z) for h in (.156,y)] for z,y in lip])
            rail(b.paint,[flank(s,z,y) for z,y in lip],.007,6)
        # Black side moulding between the wheel wells with a narrow white return.
        for a,c in spans:
            def stripe(y):
                cut = sqrt(.354**2-(y-b.r)**2)
                start = a if a==FRONT else (b.base if a>0 else -b.base)+cut
                end = c if c==BACK else (b.base if c>0 else -b.base)-cut
                lift = .011 if .548<y<.59 else .004
                return [(flank(s,z,y)[0]+s*lift,y,z) for z in steps(start,end,48)]
            patch(black,[stripe(y) for y in (.543,.552,.572,.584,.595)])
        # Recessed fuel door above the rear wheel.
        if s<0:
            rail(dark,[(flank(s,z,h)[0]+s*.003,h,z) for z,h in [
                (1.507,.816),(1.647,.816),(1.656,.806),(1.656,.722),(1.647,.712),
                (1.507,.712),(1.498,.722),(1.498,.806),(1.507,.816)]],.002,5)
        box(black,(s*.805,.19,0),(.079,.06,1.684),.013)
        box(dark,(s*.865,.778,.466),(.024,.047,.171),.01)
        box(black,(s*.88,.787,.466),(.018,.023,.148),.006)
        tube(nickel,(s*.86,.718,.526),(s*.87,.718,.526),.016,12)
        tube(dark,(s*.87,.718,.526),(s*.873,.718,.526),.009,10)
    box(dark,(0,.181,0),(1.64,.05,1.679),.012)
    box(dark,(0,.202,0),(1.025,.05,3.75),.012)
    box(dark,(0,.198,-1.78),(1.59,.05,.425),.01)
    patch(dark,[[flank(s,z,.177) for s in SIDES] for z in steps(1.554,BACK,16)])


def deck(z,u):
    h = belt(z)
    return u*(edge(z)+.007),h+.021*(1-u*u),z


def cabin():
    # The outer roof rail is shared by the screens, pillars and side panes.
    # (longitudinal station, rail height)
    profile = [(COWL,belt(COWL)),(-.613,.895),(-.127,1.203),(-.072,1.233),
               (.007,1.254),(.107,1.262),(.482,1.265),(.802,1.259),
               (.896,1.249),(.967,1.23),(1.696,.949),(HATCH,belt(HATCH))]
    def width(y):
        return .825-.303*(y-.862)
    def roof(z,y,u,lift=0):
        return u*width(y),y+.021*(1-u*u)+lift,z
    for i,((z0,y0),(z1,y1)) in enumerate(zip(profile,profile[1:])):
        screen = i in (1,2,9)
        for s in SIDES:
            for lo,hi,mat in ([(0,.916,window),(.916,.94,dark),(.94,1,b.paint)]
                              if screen else [(0,1,b.paint)]):
                patch(mat,[[roof(mix(z0,z1,t),mix(y0,y1,t),s*u) for u in steps(lo,hi,10)]
                           for t in steps(0,1,12 if screen else 1)])
        if i in (1,3,9,10):
            rail(dark,[roof(z0,y0,u,.002) for u in steps(-.931,.931,24)],.008,6)
    for s in SIDES:
        def point(z,y,dx=0):
            return s*(width(y)+dx),y,z
        # Bridge the slight curvature of the waist below each window.
        for a,c in [(COWL,.633),(.633,HATCH)]:
            patch(b.paint,[[point(z,belt(z)),point(z,mix(belt(a),belt(c),(z-a)/(c-a))+.002)]
                           for z in steps(a,c,30)])
        # Match the subdivisions of both the header and the window seals.
        for outer,inner in [
            (profile[:6]+[(.519,1.265),(.633,belt(.633))],
             [(-.587,.887),(-.581,.904),(-.09,1.207),(-.05,1.221),
              (.016,1.232),(.111,1.235),(.48,1.235),(.554,.9)]),
            ([(.633,belt(.633)),(.519,1.265)]+profile[7:],
             [(.694,.907),(.601,1.234),(.794,1.228),(.875,1.216),
              (.941,1.192),(1.644,.95),(1.619,.921)])]:
            cz = sum(z for z,y in inner)/len(inner)
            cy = sum(y for z,y in inner)/len(inner)
            pane = [(mix(z,cz,.053),mix(y,cy,.098)) for z,y in inner]
            for mat,a,c,d0,d1 in [(b.paint,outer,inner,0,0),(dark,inner,pane,.001,-.003)]:
                patch(mat,[[point(z,y,d) for z,y in loop+[loop[0]]] for loop,d in ((a,d0),(c,d1))])
            path = [point(z,y,-.003) for z,y in pane]
            # Give the pane a narrow turned-in flange so Blender can resolve
            # outward normals on both sides of the car for the showroom cut.
            n = len(path)
            b.piece(window,path+[point(z,y,-.009) for z,y in pane],
                    [list(range(n))]+[(j,(j+1)%n,(j+1)%n+n,j+n) for j in range(n)])
            rail(black,[point(z,y,.001) for z,y in inner+[inner[0]]],.005,5)
        rail(b.paint,[point(z,y) for z,y in profile],.009,6)
        # Quarter-light mount and compact rectangular mirror.
        b.slab(black,[point(-.567,.886),point(-.394,.99),point(-.37,.888)],(s*.022,0,0))
        tube(black,(s*.805,.914,-.453),(s*.925,.944,-.465),.028,8)
        box(black,(s*.946,.966,-.47),(.178,.111,.106),.024,-s*.15,'Y')
        box(nickel,(s*.951,.969,-.419),(.146,.084,.012),.005,-s*.15,'Y')
        # Seat and separate head restraint, clear of the driver's head.
        box(black,(s*.372,.693,.121),(.436,.51,.141),.052,-.15)
        box(black,(s*.372,1.005,.171),(.257,.163,.112),.039,-.105)
        box(black,(s*.372,.47,-.114),(.431,.104,.446),.036)
        box(black,(s*.738,.554,.075),(.065,.55,1.295),.016)
        # Parked wipers sit on the sloping screen.
        def wipe(u,t):
            return roof(mix(-.613,-.127,t),mix(.895,1.203,t),u,.009)
        rail(black,[wipe(.4*s+.37*t,.076+.021*t) for t in steps(-1,1,10)],.007,5)
        tube(black,wipe(.4*s-.32,0),wipe(.4*s,.076),.009,6)
    box(black,(0,.734,-.554),(1.49,.207,.33),.049)
    box(black,(0,.74,1.199),(1.462,.165,1.086),.04)
    box(dark,(0,.302,.011),(1.47,.068,1.53),.014)
    # Single rear arm on the left of the hatch glass.
    def rear(u,t):
        return roof(mix(.967,1.696,t),mix(1.23,.949,t),u,.012)
    rail(black,[rear(-.58,t) for t in steps(.15,.88,12)],.009,6)
    tube(black,rear(-.39,.985),rear(-.58,.57),.012,7)


def nose():
    # Wrap the white bumper step around both indicator corners. The separate
    # lower valance returns behind the grille rather than projecting a splitter.
    rings(black,[[(x,y,z) for x,z in [(-w+.083,f),(-w+.021,f+.029),(-w,f+.11),
                         (-w+.012,-1.818),(w-.012,-1.818),(w,f+.11),(w-.021,f+.029),(w-.083,f)]]
                 for y,w,f in [(.215,.801,-2.022),(.316,.844,-2.067),(.381,.856,-2.075),
                               (.396,.857,-2.069),(.49,.859,-2.069)]],.008)
    box(black,(0,.209,-2.005),(1.658,.059,.146),.019)
    box(dark,(0,.299,-2.063),(1.24,.071,.019),.008)
    box(alloy,(0,.251,-2.061),(1.404,.007,.008),.003)
    for x in (-.57,-.204,.204,.57):
        box(black,(x,.297,-2.074),(.015,.077,.01),.003)
    box(b.paint,(0,.517,-2.005),(1.732,.052,.178),.017)
    box(black,(0,.573,-1.996),(1.707,.069,.102),.011)
    box(dark,(0,.438,-2.072),(.984,.106,.032),.006)
    for y in (.405,.437,.469):
        box(black,(0,y,-2.089),(.974,.009,.009),.002)
    for x in steps(-.42,.42,13):
        box(black,(x,.44,-2.086),(.007,.102,.006))
    box(dark,(0,.441,-2.09),(.271,.058,.006),.002)
    lettering('TRUENO',.057,chrome,lambda x,y:(-x,.442+y,-2.094),offset=.002)
    box(dark,(0,.591,-2.044),(.93,.04,.018),.005)
    box(b.paint,(0,.619,-2.018),(.929,.035,.034),.006)
    for s in SIDES:
        box(amber,(s*.607,.437,-2.066),(.212,.086,.037),.009)
        box(chrome,(s*.775,.437,-2.066),(.109,.084,.026),.01)
        box(amber,(s*.837,.586,-1.943),(.037,.054,.158),.01)
        # Tapered buckets pivot down into the fenders. A narrow painted cap
        # covers each black housing all the way to the aft hinge.
        x = s*.617
        rings(black,[[(x+u*.151,h,z) for u,h in [(-1,.566),(1,.566),(1,y),(-1,y)]]
                     for y,z in [(.808,-2.032),(.806,-1.997),(.705,-1.709)]],.008)
        rings(b.paint,[[(x+u*.156,y+d,z) for u,d in [(-1,0),(1,0),(1,.014),(-1,.014)]]
                       for y,z in [(.806,-2.041),(.808,-2.01),(.699,-1.696)]],.004)
        box(dark,(x,.69,-2.031),(.276,.198,.017),.008)
        box(chrome,(x,.69,-2.041),(.245,.179,.014),.006)
        box(led,(x,.69,-2.05),(.218,.15,.016),.007)
        # Lens fluting and the two shallow longitudinal hood creases.
        for dx in steps(-.084,.084,7):
            box(nickel,(x+dx,.69,-2.058),(.002,.135,.001))
        rail(b.paint,[deck(z,s*.54) for z in steps(FRONT,COWL,26)],.0035,6)
        rail(dark,[deck(z,s*.944) for z in steps(-1.7,COWL,22)],.003,5)


def tail():
    rings(black,[[(x,y,z) for x,z in [(-w+.016,1.808),(-w,f-.091),(-w+.016,f-.028),
                 (-w+.095,f),(w-.095,f),(w-.016,f-.028),(w,f-.091),(w-.016,1.808)]]
                 for y,w,f in [(.296,.785,2.099),(.344,.829,2.143),(.411,.862,2.184),
                               (.423,.868,2.191),(.493,.868,2.191)]],.009)
    box(b.paint,(0,.517,2.07),(1.75,.053,.23),.018)
    box(black,(0,.661,2.072),(1.705,.244,.079),.014)
    box(dark,(0,.658,2.114),(.601,.228,.028),.011)
    box(alloy,(0,.659,2.127),(.367,.158,.017),.007)
    lettering('TRUENO',.068,nickel,lambda x,y:(x,.663+y,2.137))
    box(ruby,(0,.761,2.114),(1.683,.042,.024),.006)
    box(dark,(0,.788,2.077),(1.659,.012,.035),.003)
    box(b.paint,(0,.85,2.065),(1.631,.117,.05),.014)
    tube(chrome,(0,.862,2.084),(0,.862,2.097),.018,12)
    lettering('APEX',.044,black,lambda x,y:(x-.617,.839+y,2.091))
    lettering('TWIN CAM 16',.023,black,lambda x,y:(x-.48,.837+y,2.091))
    lettering('TOYOTA',.026,black,lambda x,y:(x+.432,.839+y,2.091))
    lettering('TRUENO',.045,black,lambda x,y:(x+.6,.839+y,2.091))
    for s in SIDES:
        box(dark,(s*.575,.677,2.111),(.547,.127,.025),.009)
        box(nickel,(s*.37,.678,2.123),(.086,.099,.016),.005)
        box(ruby,(s*.566,.678,2.124),(.296,.104,.017),.005)
        box(red,(s*.568,.678,2.132),(.272,.079,.009),.003)
        box(amber,(s*.779,.678,2.119),(.115,.1,.019),.006)
        box(ruby,(s*.848,.693,2.047),(.031,.149,.109),.01)
        box(amber,(s*.863,.675,2.06),(.012,.074,.061),.004)
        box(dark,(s*.754,.233,1.591),(.207,.215,.032),.009,-.116)
    # Low, continuous hatch lip instead of a pedestal-mounted race wing.
    rings(b.paint,[[(x,h,z) for h,z in [(.903,1.783),(.929,1.782),(.94,1.938),
                    (.995,2.16),(.968,2.181),(.93,2.08),(.894,2.081)]]
                   for x in (-.807,.807)],.009)
    # Single left exhaust. The depth of the dark bore is the flame origin.
    x,y = -b.spec['exhaustX'],b.spec['exhaustY']
    z = b.tail-b.spec['exhaustInset']
    tube(alloy,(x,y,1.685),(x,y,2.037),.095,24)
    tube(chrome,(x,y,2.032),(x,y,z-.002),.069,32)
    tube(dark,(x,y,z-.003),(x,y,z),.06,32)


def body():
    sides()
    for a,c in [(FRONT,COWL),(HATCH,BACK)]:
        patch(b.paint,[[deck(z,u) for u in steps(-1,1,40)] for z in steps(a,c,36)])
    for z in (FRONT,BACK):
        patch(b.paint,[[deck(z,u) for u in steps(-1,1,40)],
                       [(u*abs(flank(1,z,.55)[0]),.55,z) for u in steps(-1,1,40)]])
    cabin()
    nose()
    tail()
