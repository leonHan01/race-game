"""Specialist racing bodies. Run from blender-offroad.py with -- --legends."""
import __main__ as b
from __main__ import (box, tube, rings, slab, patch, rail, steps, mix, ease, lettering,
                      black, dark, chrome, white, gold, red, led, lamp, window, alloy, amber)
from blender_racers import sides, fairing, exhausts
from blender_coachwork import pod, strip
from math import pi, cos, sin, sqrt


def round_light(x,y,z,r,mat,front=False):
    d = -1 if front else 1
    # Rolled bezels, reflector dishes and convex optical elements.
    def ring(scale,h):
        return [(x+r*scale*cos(a),y+r*scale*sin(a),z+d*h) for a in steps(0,2*pi,24 if front else 56)]
    patch(black,[ring(1.065,-.089),ring(1.04,-.009)])
    patch(chrome,[ring(1.04,-.009),ring(.978,.004),ring(.88,.006),ring(.821,-.008)])
    patch(b.glass if front else b.ruby,[ring(.826,-.008),ring(.634,-.002),ring(.438,.002)])
    if front:
        patch(mat,[ring(.76,0),ring(.712,.004)])
    else:
        patch(mat,[ring(.788,-.002),ring(.76,.004),ring(.723,.006),ring(.672,.004),ring(.649,0)])
        # Fluted red reflector behind the smooth outer lens.
        teeth = 18 if b.key=='laurel' else 24
        patch(b.ruby,[[ (x+r*k*cos(a),y+r*k*sin(a),z+h+.002*cos(a*teeth))
                        for k,h in ((.805,.002),(.826,.004),(.862,.001))]
                      for a in steps(0,2*pi,teeth*4)])
        patch(b.ruby,[ring(.644,0),ring(.586,.005),ring(.526,0),ring(.477,.003)])
    rings(mat,[ring(scale,h)[:-1] for scale,h in [(.489,.001),(.389,.008),(.115,.012)]])
    if front and r>.1:
        for i in range(-3,4):
            u = i*.023
            h = sqrt((.8*r)**2-u*u)
            tube(b.nickel,(x+u,y-h,z-.013),(x+u,y+h,z-.013),.0019,5)


def shell(stations, floor, trim, gap=.049):
    """Loft through (z, half-width, deck, shoulder) stations with tangent wheel cuts."""
    arc = b.r+gap
    start,end = stations[0][0], stations[-1][0]
    samples = set(steps(start,end,47)) | set(steps(b.base,end,24)) | {p[0] for p in stations}
    for axle in [-b.base,b.base]:
        samples.update(axle+arc*sin(t) for t in steps(-pi/2,pi/2,22))
        for s in sides:
            samples.add(axle+s*(arc+.016))

    def section(z):
        i = next((i for i,p in enumerate(stations[1:]) if z<=p[0]),len(stations)-2)
        a,lo,hi,c = stations[max(0,i-1)],stations[i],stations[i+1],stations[min(len(stations)-1,i+2)]
        dz = hi[0]-lo[0]
        t = (z-lo[0])/dz
        def sample(k):
            m = (hi[k]-a[k])/(hi[0]-a[0]) if lo[k] != a[k] else 0
            n = (c[k]-lo[k])/(c[0]-lo[0]) if hi[k] != c[k] else 0
            return mix(lo[k],hi[k],ease(t))+t*(1-t)*dz*((1-t)*m-t*n)
        return sample(1),sample(2),sample(3)

    def flank(z):
        w,top,edge = section(z)
        d = abs(abs(z)-b.base)
        cut = d<=arc
        low = b.r+sqrt(max(0,arc*arc-d*d)) if cut else floor+.1*ease((abs(z)-1.55)/.48)
        edge = max(edge,low+.066)
        inset = ease((d-arc)/.145)
        side = [(1, mix(low,edge,.634)),(.997-.009*inset,mix(low,edge,.394)),
                (.99-.031*inset,mix(low,edge,.185)),(.973-.074*inset,mix(low,edge,.049)),
                (.95-.122*inset,low)]
        return w,top,edge,low,side

    def row(z):
        w,top,edge,low,side = flank(z)
        depth = .419*ease((z+.269)/.084)*ease((.68-z)/.082)
        crown = [(0,top-depth),(.32,top-.006-depth),(.6,top-.021-depth),(.734,top-.017-depth),
                 (.757,mix(top,edge,.32)-.012),(.822,mix(top,edge,.915)),(.871,edge),
                 (.917,edge-.007),(.959,mix(low,edge,.932)),(.989,mix(low,edge,.821))]
        crown += side+[(.577,low),(.501,floor)]
        return [(s*u*w,y,z) for s,points in [(1,crown),(-1,crown[:0:-1])] for u,y in points]

    def width(z,y):
        w,top,edge,low,side = flank(z)
        path = [(.917,edge-.007),(.959,mix(low,edge,.932)),(.989,mix(low,edge,.821))]+side
        for (a,h),(c,k) in zip(path,path[1:]):
            if y>=k:
                return w*mix(a,c,max(0,(h-y)/(h-k)))
        return w*side[-1][0]

    rings(b.paint,[row(z) for z in sorted(samples)])
    box(black,(0,floor+.033,(start+end)/2),(.98,.091,end-start-.106),.016)
    for s in sides:
        for axle in [-b.base,b.base]:
            path = []
            for t in steps(-pi/2,pi/2,22):
                z = axle+arc*sin(t)
                path.append((s*(section(z)[0]-.021),b.r+arc*cos(t)+.009,z))
            rail(trim,path,.012,6)
            b.splash_shield(s,.413,floor,[ (x,y-.009,z) for x,y,z in path])
    return section,width


def stripes(section,z0,z1,x,width,mat):
    for s in sides:
        def point(u,z):
            w,top,_ = section(z)
            a = x+width*u
            return s*a,top-.006*a/(.32*w)+.004,z
        patch(mat,[[point(u,z) for u in [0,1]] for z in steps(z0,z1,42)])


def laurel():
    paint = b.paint
    section,width = shell([(-1.943,.468,.556,.505),(-1.88,.689,.604,.657),(-1.749,.794,.663,.744),
                     (-1.203,.856,.757,.805),(-.617,.792,.839,.802),(-.307,.786,.853,.801),
                     (.01,.782,.781,.752),(.531,.831,.789,.776),(.816,.904,.802,.827),
                     (1.195,.923,.815,.871),(1.677,.906,.774,.831),(1.908,.842,.693,.726),
                     (2.012,.723,.592,.639),(2.048,.477,.534,.51)],.183,chrome,.038)
    stripes(section,-1.943,-.286,.029,.092,white)
    stripes(section,.689,2.047,.029,.092,white)
    # A rolled oval grille surround, deep black mesh and two bumperettes.
    def mouth(k,z):
        return [(.46*k*cos(a),.407+.158*k*sin(a),z+.062*cos(a)**2) for a in steps(0,2*pi,40)]
    patch(paint,[mouth(1.23,-1.927),mouth(1.113,-1.991),mouth(1,-2.004)])
    patch(chrome,[mouth(1,-2.004),mouth(.958,-2.016),mouth(.899,-2.014),mouth(.87,-2.003)])
    strip(dark,lambda u,y,h:(u,y,-2.002+.062*(u/.46)**2),-.409,.409,.407,.14,0,power=2,n=30)
    for i in range(-12,13):
        x = i*.031
        h = .132*sqrt(1-(x/.398)**2)
        z = -2.006+.062*(x/.46)**2
        tube(alloy,(x,.407-h,z),(x,.407+h,z),.0028,6)
    for j in range(-2,3):
        h = .396*sqrt(1-(j/3)**2)
        rail(alloy,[(x,.407+j*.043,-2.007+.062*(x/.46)**2) for x in steps(-h,h,12)],.003,5)
    for s in sides:
        rail(chrome,fairing([(s*.449,.245,-1.99),(s*.616,.255,-1.955),
                             (s*.75,.269,-1.866),(s*.79,.29,-1.752)]),.021)
        # Rolled chrome brow above each period louvre opening.
        for i in range(6):
            z = -1.13+.047*i
            strip(black,lambda u,v,h:(s*u,section(v)[1]+h,v),.215,.403,z,.012,-.003,tilt=.009,n=8)
            patch(chrome,[[(s*x,section(z)[1]+dy,z+dz+(x-.31)*.048)
                           for dy,dz in [(-.006,-.014),(.004,-.012),(.006,-.006)]]
                           for x in steps(.222,.396,6)])
        # Narrow inset hood seam follows the changing height of the crown.
        rail(black,[(s*.534*section(z)[0],section(z)[1]-.013,z)
                    for z in steps(-1.75,-.441,22)],.003,5)
    tube(chrome,(.543,.787,1.109),(.543,.843,1.109),.083,24)
    tube(alloy,(.543,.844,1.109),(.543,.852,1.109),.065,24)
    box(chrome,(.543,.858,1.11),(.022,.012,.096),.004)
    # Curved laminated screen with a polished surround.
    def screen(u,t):
        return (u*(.694-.115*t),.789+.384*t-.052*u*u,-.326+.284*t+.133*u*u)
    patch(window,[[screen(u,t) for u in steps(-1,1,20)] for t in steps(0,1,4)])
    # Small wind deflectors hinged at the two screen posts.
    for s in sides:
        def deflector(t,v):
            x,y,z = screen(s,t)
            return x+s*(.012+.056*v),y,z+v*(.154-.045*t)
        patch(window,[[deflector(t,v) for v in (0,1)] for t in steps(.09,.92,5)])
        for t in (.185,.779):
            tube(chrome,screen(s,t),deflector(t,.19),.007)
    for t in [0,1]:
        rail(chrome,[screen(u,t) for u in steps(-1,1,20)],.016)
    box(black,(0,.426,-.015),(1.208,.126,1.076),.041)
    box(black,(0,.687,-.339),(1.187,.143,.148),.029)
    for s in sides:
        x = s*.34
        tube(chrome,screen(s,0),screen(s,1),.017)
        # Pleated seat centres inside curved bolsters, with piping.
        pod(black,(x,.642,.424),(.232,.188,.083))
        pod(black,(x,.812,.434),(.14,.052,.072))
        for j in range(-3,4):
            pod(b.rubber,(x+j*.04,.654,.351),(.023,.128,.024),8)
        for sign in sides:
            rail(black,fairing([(x+sign*.181,.49,-.105),(x+sign*.199,.52,.243),
                                (x+sign*.195,.759,.314),(x+sign*.133,.822,.38)]),.042)
        for i in [-1,1]:
            u = x+.088*i
            tube(chrome,(u,.691,-.481),(u,.691,-.442),.066,18)
            tube(black,(u,.691,-.442),(u,.691,-.438),.058,18)
            tube(white,(u,.691,-.437),(u+.026,.725,-.437),.0027)
        rail(black,[(s*.76*section(z)[0],section(z)[1]-.021,z) for z in steps(-.31,.639,16)],.015)
        # Single driver hoop and a rearward diagonal stay, as on the Cobra.
        if s < 0:
            hoop = [(x-.166,.544,.663),(x-.166,1.032,.514)]
            hoop.extend((x-.166*cos(a),1.032+.166*sin(a),.514) for a in steps(0,pi,20)[1:])
            rail(chrome,hoop+[(x+.166,.544,.663)],.018)
            tube(chrome,(x-.066,1.18,.514),(x+.108,.748,1.057),.014)
        tube(chrome,(s*.628,.763,-.275),(s*.692,.838,-.298),.009)
        b.oval(chrome,(s*.71,.843,-.301),(.048,.033,.045),12)
        # Raised round lamps sit in tapered pods above the front arches.
        rings(paint,[[(s*cx+rx*cos(a),y+ry*sin(a),z) for a in steps(0,2*pi,24)[:-1]]
                     for z,cx,y,rx,ry in [(-1.955,.632,.584,.14,.14),(-1.922,.636,.58,.156,.16),
                         (-1.822,.64,.583,.162,.181),(-1.695,.654,.615,.158,.166),
                         (-1.495,.675,.663,.142,.14),(-1.276,.705,.742,.119,.072),(-1.12,.707,.72,.073,.045)]])
        round_light(s*.632,.584,-1.967,.135,lamp,True)
        # Rolled brow around the top of the round headlamp nacelle.
        rail(chrome,[(s*(.632+.149*cos(t)),.584+.149*sin(t),-1.963+.018*cos(t)**2)
                     for t in steps(-.16,pi+.16,22)],.007,6)
        round_light(s*.619,.373,-1.955,.046,amber,True)
        def surface(z,y,h=0):
            return (s*(width(z,y)+h),y,z)
        for i in range(4):
            z = -.677+i*.048
            rail(dark,[surface(z+.035*t,.439+.143*t,.002) for t in steps(0,1,4)],.012,6)
            rail(chrome,[surface(z-.011+.035*t,.439+.143*t,.009) for t in steps(0,1,4)],.004,5)
        # The bright side pipe emerges behind the front arch and turns
        # outward before the rear wheel. Keep the central sill visible.
        rail(chrome,fairing([(s*.681,.326,-.743),(s*.796,.31,-.713),
                            (s*.83,.236,-.608),(s*.835,.222,-.483)]),.039,10)
        tube(chrome,(s*.832,.222,-.512),(s*.843,.222,.542),.048,14)
        rail(chrome,[(s*.843,.222,.534),(s*.862,.222,.612),(s*.907,.222,.651)],.039,12)
        tube(dark,(s*.906,.222,.65),(s*.909,.222,.653),.032,12)
        path = fairing([(-.406,.691),(-.411,.462),(-.346,.321),(.183,.313),
                        (.396,.349),(.495,.559),(.503,.695)],cuts=6)
        rail(black,[surface(z,y,.002) for z,y in path],.0035,5)
        rail(chrome,[surface(z,.615,.013) for z in steps(.254,.393,5)],.01)
        strip(white,surface,-.144,.186,.481,.165,.009,power=2,n=24)
        lettering('62',.236,black,lambda u,v:surface(.021-s*u,.481+v,.014))
        # Boot hinges, curved shut line and tapered brightwork.
        def lid(z,k):
            return (s*k,section(z)[1]-.006*k/(.32*section(z)[0])+.003,z)
        rail(dark,[lid(z,k) for z,k in fairing([(1.175,.001),(1.192,.346),(1.26,.391),
            (1.695,.386),(1.872,.344),(1.922,.261),(1.923,.001)],cuts=5)],.003,5)
        rail(chrome,[lid(z,.244) for z in steps(1.141,1.249,6)],.011,8)
        # Vertical capsule tail lens set into the curved rear haunch.
        for mat,rx,ry,z in [(chrome,.055,.091,2.025),(b.ruby,.046,.082,2.035),
                            (red,.036,.069,2.043)]:
            pod(mat,(s*.63,.532,z-.023),(rx,ry,.028),14)
        rail(chrome,fairing([(s*.203,.316,2.073),(s*.44,.314,2.068),(s*.719,.299,1.993),
                     (s*.784,.307,1.82)],cuts=8),.022,12)
    box(black,(0,.385,2.054),(.436,.148,.049),.012)
    lettering('L  6 2',.116,white,lambda u,v:(u,.385+v,2.08))


def truck_cooling():
    # The cab leaves the top of the chassis open. A narrow radiator, header
    # tank and exposed hoses occupy the wall immediately behind the driver.
    box(black,(0,1.053,-.624),(.824,.87,.167),.037)
    box(alloy,(0,1.065,-.526),(.728,.788,.041),.012)
    for y in steps(.711,1.426,29):
        box(b.nickel,(0,y,-.498),(.665,.008,.017))
    for s in sides:
        box(black,(s*.349,1.061,-.496),(.028,.785,.031))
        tube(alloy,(s*.322,.813,-.485),(s*.48,.636,-.033),.037,8)
    box(b.nickel,(.696,1.533,-.624),(.238,.326,.154),.026)
    for x,finish in ((.637,black),(.754,b.glass)):
        tube(finish,(x,1.627,-.557),(x,1.627,-.522),.031,10)
    rail(alloy,[(.702,1.394,-.562),(.702,1.319,-.492),(.491,1.303,-.426),
                (.473,1.206,-.335),(.422,1.044,-.219)],.031,8)
    tube(black,(-.358,.827,-.161),(.358,.827,-.161),.216,18)
    for x in (-.284,.284):
        tube(alloy,(x-.017,.827,-.161),(x+.017,.827,-.161),.224,16)
    rail(alloy,[(.338,.843,-.161),(.506,.822,-.113),(.544,.745,.094),(.542,.656,.177)],.057)
    box(b.paint,(0,2.264,-.703),(1.121,.109,.086),.017)
    for s in sides:
        x = s*.097
        tube(black,(x,2.26,-.659),(x,2.26,-.626),.051,14)
        tube(red,(x,2.26,-.625),(x,2.26,-.612),.037,14)
    box(black,(0,2.312,-.675),(.079,.055,.092),.007)
    tube(b.glass,(0,2.312,-.631),(0,2.312,-.62),.017,10)


def truck_guard():
    # Fold the bottom rail up at both corners, clear of the twin outlets.
    # The centre plate is carried by two uprights, leaving open ends.
    z = b.tail-.027
    arc = [(0,.698),(.81,.698),(.876,.694),(.913,.677),(.93,.643),
           (.93,.488),(.919,.426),(.891,.387),(.748,.284),(.695,.265),(0,.265)]
    for s in sides:
        rail(black,[(s*x,y,z) for x,y in arc],.027,9)
        tube(black,(s*.319,.258,z),(s*.319,.708,z),.023,8)
        tube(black,(s*.331,.529,z),(s*.931,.529,z),.019,8)
        for y in (.293,.66):
            tube(black,(s*.318,y,z),(s*.445,.478,2.091),.028,8)
            tube(alloy,(s*.32,y,z),(s*.32,y,z+.026),.011,6)
        # Separate pairs of red LED clusters immediately above the guard.
        x = s*.225
        box(black,(x,.761,2.386),(.196,.087,.078),.011)
        box(b.ruby,(x,.761,2.428),(.164,.057,.013),.004)
        for i in range(-3,4):
            for y in (.749,.773):
                tube(red,(x+i*.022,y,2.434),(x+i*.022,y,2.443),.008,6)
        tube(alloy,(x,.719,2.371),(s*.413,.583,2.201),.017,7)
    slab(black,[(x,y,z-.023) for x,y in ((-.304,.675),(.304,.675),(.304,.511),
         (.127,.334),(-.127,.334),(-.304,.511))],(0,0,.017),.005)
    for s in sides:
        slab(dark,[(s*x,y,z-.005) for x,y in ((.101,.49),(.112,.567),(.241,.652),(.214,.571))],
             (0,0,.006))
        rail(alloy,[(0,.335,z),(.123*s,.335,z),(.274*s,.473,z)],.006,6)
    box(black,(0,.472,2.327),(.187,.185,.389),.016)
    # Compact triangular trestle bridging the air gap to the frame rails.
    for s in sides:
        tube(alloy,(s*.399,.499,2.127),(0,.562,2.203),.033,8)
        tube(black,(s*.392,.627,2.221),(0,.803,2.259),.026,8)
    box(black,(0,.258,2.478),(.143,.079,.127),.011)
    tube(alloy,(-.079,.238,2.509),(.079,.238,2.509),.023,10)
    tube(black,(0,.632,2.183),(0,.896,2.321),.031,8)
    tube(alloy,(0,.579,2.327),(0,.74,2.236),.019,7)
    tube(red,(0,.896,2.312),(0,.896,2.344),.026,12)


def mammoth():
    paint = b.paint
    f = -b.nose
    # Twin frame rails, an exposed fifth wheel and rear cooling pack.
    for s in sides:
        box(black,(s*.428,.509,.087),(.154,.263,4.855),.028)
        box(alloy,(s*.482,.637,.157),(.113,.044,4.639),.012)
        for i in range(4):
            box(black,(s*.674,.81,.347+.104*i),(.244,.324,.053),.013,.21)
    box(black,(0,.767,1.474),(1.201,.174,1.018),.039)
    tube(alloy,(0,.846,1.56),(0,.912,1.56),.395,24)
    tube(dark,(0,.906,1.56),(0,.926,1.56),.132,16)
    # Front and back lettering sit on opposite sides of the cab.
    lettering('M A M M O T H',.164,white,lambda u,v:(u,2.024+v,-.696))
    strip(white,lambda x,y,h:(x,y,-.699+h),.629,.872,2.041,.124,.005,power=10)
    lettering('16',.18,black,lambda u,v:(.75+u,2.041+v,-.69))
    truck_cooling()
    for s in sides:
        tube(black,(s*.42,.831,.002),(s*.428,.544,.457),.045,9)
        tube(alloy,(s*.589,1.01,-.704),(s*.478,.821,-.252),.019,7)
    # Each wheel arch has a rounded lip and a finite-width inner surface.
    for axle in [-b.base,b.base]:
        for s in sides:
            rings(paint,[[(s*x,b.r+radius*cos(a),axle+radius*sin(a))
                          for x,radius in [(.691,.544),(1.124,.544),(1.152,.57),(1.152,.613),
                                           (1.119,.638),(.691,.638)]]
                         for a in steps(-1.82,1.82,28)])
            # The wide front tyre sweeps inboard at steering lock.
            liner=[[(s*x,b.r+.55*cos(t),axle+.55*sin(t)) for x in (.505,.699)]
                   for t in steps(-pi/2,pi/2,24)]
            patch(dark,liner)
            b.splash_shield(s,.505,b.r-.16,[row[0] for row in liner])
            rail(white,[(s*1.154,b.r+.59*cos(t),axle+.59*sin(t)) for t in steps(-1.79,1.79,28)],.011,6)
    # One swept section carries the grille, door shoulders and panoramic screen.
    # The tighter radius at each corner wraps the face around the cab sides.
    box(black,(0,.738,-1.531),(1.212,.889,2.002),.064)
    def face(u,y,h=0):
        t = max(0,y-1.31)
        flare = 1-ease((y-.269)/.207)
        w = 1.102+.026*flare-.059*ease((y-1.24)/.27)-.065*t
        z = f+.069-.046*flare+.069*ease((y-.907)/.448)+.219*t
        # Sink the lower radiator panel behind the tubular crash beam.
        recess = .055*(1-ease((y-.332)/.215))*(1-ease((abs(u)-.608)/.204))
        return (u*w,y,z+.092*u*u+.194*u**10+recess-h)
    U = steps(-1,1,32)
    def band(mat,ys,h=0):
        patch(mat,[[face(u,y,h) for u in U] for y in ys])
    shoulder = [.21,.259,.29,.324,.392,.45,.523,.82,.93,1.006,1.083,1.172,1.235,1.28,1.31,1.372]
    band(paint,shoulder)
    band(black,[.179,.221,.252,.258],.023)
    for s in sides:
        patch(white,[[face(s*u,y,.009) for y in (.271,.296,.316)] for u in steps(.677,1,13)])
    strip(dark,face,-.499,.499,1.297,.049,.013,power=20,n=32)
    for y in (1.283,1.311):
        strip(black,face,-.481,.481,y,.005,.021,n=20)
    # Separate, oppositely tapered openings above and below the crash beam.
    def mask(u,y,h):
        return face(u*(1.039+.277*(y-.905)),y,h)
    def duct(u,y,h):
        return face(u*(1-.607*(y-.396)),y,h)
    strip(black,mask,-.62,.62,.892,.325,.008,power=34,n=32)
    strip(dark,mask,-.597,.597,.896,.295,.015,power=28,n=32)
    for y in (.696,.775,.856,1.117):
        strip(black,mask,-.551,.551,y,.011,.022,n=20)
    # Stepped metallic brow above the trapezoid, with the central badge
    # dropped between the two little shoulders.
    def brow(x):
        return 1.197-.069*(1-ease((abs(x)-.087)/.064))-.035*ease((abs(x)-.518)/.078)
    patch(b.nickel,[[mask(x,brow(x)+y,h) for y,h in ((-.016,.019),(-.004,.041),(.012,.038),(.016,.024))]
                    for x in steps(-.597,.597,64)])
    strip(alloy,mask,-.083,.083,1.168,.028,.029,power=4)
    lettering('T 1 6',.169,b.nickel,lambda u,v:face(-u,.977+v,.045))
    strip(dark,duct,-.574,.574,.393,.14,.019,power=10,n=28)
    rail(black,[duct(x,.295,.048) for x in steps(-.588,.588,24)],.032,8)
    rail(alloy,[duct(.161-.612*t,.534-.227*t,.032) for t in steps(0,1,14)],.022,7)
    # Glass, seals, visor and roof return.
    roof = [1.372,1.425,1.61,1.901,2.107,2.183,2.264,2.313]
    band(window,roof[::-1])
    band(black,[1.372,1.425],.006)
    # Three parked blades across the wide cab screen, with separate pivots.
    for u in (-.592,0,.592):
        tube(alloy,face(u+.181,1.396,.012),face(u+.181,1.396,.041),.021,10)
        rail(black,[face(u+.18,1.401,.044),face(u+.086,1.465,.048),
                    face(u-.024,1.487,.041)],.009,6)
        rail(b.rubber,[face(u+.239*t,1.483+.036*t,.032) for t in steps(-1,1,9)],.012,6)

    band(black,[2.107,2.183,2.264],.019)
    band(paint,[2.264,2.313],.026)
    lettering('M A M M O T H',.141,white,lambda u,v:face(-u,2.183+v,.036))
    box(black,(0,1.339,-2.266),(1.937,.19,.482),.038)
    box(black,(0,1.211,-1.611),(1.941,.155,1.704),.02)
    box(black,(0,1.326,-.861),(1.899,.192,.151),.013)
    box(black,(0,1.631,-.909),(1.882,.704,.061),.016)
    for s in sides:
        tube(black,(s*.748,1.251,-.948),(s*.748,2.264,-.948),.034,8)
        tube(black,(s*.748,1.28,-.948),(-s*.748,2.221,-.948),.027,8)
    # Follow the entire upper seal, including the rounded windscreen corners.
    patch(paint,[[face(u,2.313,.026),(u*.993,2.396-.079*u**6,-2.326+.187*u**6),
                  (u*.992,2.408-.061*u**6,-2.119)] for u in U])
    rings(paint,[[(w*u,2.425-d-.052*u**6,z) for u in U]+[(w,2.253,z),(-w,2.253,z)]
                 for z,w,d in [(-2.336,.83,.107),(-2.298,.933,.069),(-2.219,.977,.03),
                    (-2.096,1.007,.01),(-1.84,1.012,.002),(-1.192,1.007,0),(-.932,.997,.009),
                    (-.818,.985,.048),(-.753,.919,.14)]])
    box(paint,(0,1.735,-.818),(1.998,1.261,.213),.073)
    for s in sides:
        def side(z,y,h=0):
            return (s*(face(1,y)[0]+h),y,z)
        # Split the lower door above the tyre. Keep a full width sill over the arch.
        for ys,end in [(shoulder[:11],-2.131),(shoulder[10:],-.813)]:
            patch(paint,[[face(s,y),side(end,y)] for y in ys])
        for lo,hi,end in [(.271,.332,-2.131),(1.259,1.291,-.816)]:
            patch(white,[[side(face(s,y)[2]-.009,y,.005),side(end,y,.005)] for y in (lo,hi)])
        patch(window,[[face(s,y),side(-.84,y)] for y in (roof if s<0 else roof[::-1])])
        rail(paint,[face(s,y,.01) for y in roof],.048)
        rail(black,[face(s*.955,y,.009) for y in roof],.022)
        def sill(z):
            return 1.388+.163*(z+2.349)
        rail(black,[side(-1.086,y) for y in [sill(-1.086),1.92,2.187]],.023)
        # The lower door skin returns around the curved wheel arch.
        patch(paint,[[side(z,y) for y in (b.r+sqrt(.593**2-(z+b.base)**2),1.083)]
                     for z in steps(-b.base-.593,-b.base+.593,44)])
        patch(paint,[[side(z,y,.017) for y in (sill(z),1.997,2.295)] for z in (-1.067,-.847)])
        patch(paint,[[side(z,y,.018) for y in (2.185,2.313)]
                     for z in steps(-2.156,-.844,10)])
        rail(paint,[side(-.84,y) for y in roof],.063)
        patch(paint,[[side(z,y,.004) for y in (1.367,sill(z))]
                     for z in steps(-2.348,-.836,15)])
        rail(black,[side(z,sill(z),.009) for z in steps(-2.348,-.836,15)],.017)
        # Tension the net on the inside of the passenger window.
        if s>0:
            for z in steps(-2.018,-1.094,10):
                rail(black,[side(z,y,-.018) for y in (sill(z),1.6,2.188)],.009,4)
            for y in steps(1.624,2.187,7):
                tube(black,side(-2.05,y,-.017),side(-1.072,y,-.017),.009,4)
        strip(black,side,-1.299,-1.055,1.232,.045,.009)
        strip(chrome,side,-1.259,-1.084,1.241,.012,.016)
        rail(black,[side(-.935,y,.003) for y in shoulder[10:]],.004)
        # Lamp recesses follow the compound-curved bumper.
        def cheek(u,y,h):
            return face(s*u,y,h)
        strip(black,cheek,.736,.947,.766,.042,.012,tilt=.018)
        strip(b.glass,cheek,.753,.929,.772,.029,.019,tilt=.015)
        strip(led,cheek,.769,.883,.774,.012,.029,tilt=.01)
        strip(amber,cheek,.895,.926,.777,.014,.03)
        # Hexagonal openings follow the corner of the real truck's lower
        # radiator panel. Leave a continuous strip of paint between holes.
        for row in range(6):
            y = .341+.066*row
            for col in range(4):
                u = .722+.061*col+.03*(row%2)+.011*(2-row)
                if u>.967: continue
                outline = ((0,-.033),(.026,-.016),(.026,.016),(0,.033),(-.026,.016),(-.026,-.016))
                rings(dark,[[cheek(u+du,y+dy,h) for du,dy in outline] for h in (.002,.014)])
        for u in [.255,.733]:
            strip(lamp,cheek,u-.063,u+.063,2.263,.01,.053)
        box(black,(s*.488,1.602,-1.013),(.481,.669,.15),.044)
        pod(black,(s*.488,1.964,-.959),(.159,.148,.097))
        for y in [1.766,1.948]:
            tube(black,side(-2.055,y),(s*1.171,y,-2.137),.019,8)
        box(paint,(s*1.174,1.861,-2.14),(.169,.295,.159),.043)
        box(black,(s*1.174,1.861,-2.081),(.166,.29,.066),.024)
        box(chrome,(s*1.174,1.861,-2.047),(.144,.258,.027),.012)
        for i in range(3):
            y = .411+i*.235
            strip(black,side,-2.422,-2.144,y,.087,.004)
            strip(alloy,side,-2.409,-2.152,y-.055,.014,.012)
        # Sculpted skirts between the axles, with brake cooling louvres.
        rings(paint,[[(s*x,y,z) for x,y in [(.664,.23),(1.026,.23),(1.112,.301),
                   (1.108,.38),(1.085,.523),(1.105,.858),(1.092,.957),(.995,1.035),(.664,1.035)]]
                    for z in [-.907,-.816,.782,.907]])
        def skirt(z,y,h):
            return (s*(1.085+.02*abs(y-.523)/.33+h),y,z)
        strip(white,skirt,-.881,.879,.364,.047,.02)
        strip(white,skirt,-.751,-.096,.704,.221,.006)
        lettering('16',.397,black,lambda u,v:skirt(-.421-s*u,.708+v,.015))
        strip(black,skirt,-.033,.772,.701,.205,.011,tilt=.05)
        for j in range(6):
            z = .042+.119*j
            rail(alloy,[skirt(z+.091*t,.529+.341*t,.023) for t in steps(0,1,3)],.014,6)
        # Flat blade above the rear axle. Mudguard returns follow the tyre,
        # and the flexible flap is inset beneath the trailing edge.
        box(black,(s*.388,.972,1.467),(.697,.049,.507),.014,-.159)
        for dz in (-.166,.134):
            tube(black,(s*.327,.811,1.508+dz),(s*.467,.98,1.431+dz),.023,7)
        rings(black,[[(s*(.916+w*u),y,z+v) for u,v in ((-1,0),(1,0),(1,.023),(-1,.023))]
                     for w,y,z in ((.199,.114,2.191),(.221,.154,2.176),(.229,.351,2.134),(.226,.581,2.102))])
        for j in range(-3,4):
            x = s*(.916+.05*j)
            rail(b.rubber,[(x,.163,2.196),(x,.293,2.166),(x,.54,2.133)],.006,5)
        tube(alloy,(s*.721,.426,2.148),(s*1.113,.426,2.148),.014,8)
    truck_guard()


def body():
    if b.key == 'laurel':
        laurel()
        # Short front apron and longer, rounded boot. Start beyond the
        # rolled arch lips to keep both tyre openings concentric.
        for v in b.bm.verts:
            z = -v.co.y
            if z < -1.6:
                v.co.y -= .118*(-z-1.6)/.416
            elif z > 1.6:
                v.co.y -= .092*(z-1.6)/.495
    elif b.key == 'mammoth':
        mammoth()
    else:
        from blender_coachwork import Coach
        Coach().build()
    exhausts()
