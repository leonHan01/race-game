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
        return [(x+r*scale*cos(a),y+r*scale*sin(a),z+d*h) for a in steps(0,2*pi,24)]
    patch(black,[ring(1.065,-.089),ring(1.04,-.009)])
    patch(chrome,[ring(1.04,-.009),ring(.978,.004),ring(.88,.006),ring(.821,-.008)])
    patch(b.glass if front else b.ruby,[ring(.826,-.008),ring(.634,-.002),ring(.438,.002)])
    patch(mat,[ring(.76,0),ring(.712,.004)])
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
    samples = set(steps(start,end,47)) | {p[0] for p in stations}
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
        depth = .419*ease((z+.602)/.084)*ease((.573-z)/.082)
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
    section,width = shell([(-1.943,.501,.483,.462),(-1.88,.69,.551,.622),(-1.749,.797,.607,.745),
                     (-1.203,.878,.712,.816),(-.617,.835,.791,.73),(.01,.803,.758,.687),
                     (.571,.834,.758,.741),(1.195,.881,.762,.834),(1.762,.808,.705,.718),
                     (1.997,.69,.617,.573),(2.048,.474,.521,.48)],.165,chrome)
    stripes(section,-1.943,-.608,.029,.092,white)
    stripes(section,.595,2.047,.029,.092,white)
    # A rolled oval grille surround, deep black mesh and two bumperettes.
    def mouth(k,z):
        return [(.46*k*cos(a),.337+.142*k*sin(a),z+.062*cos(a)**2) for a in steps(0,2*pi,40)]
    patch(paint,[mouth(1.23,-1.927),mouth(1.113,-1.991),mouth(1,-2.004)])
    patch(chrome,[mouth(1,-2.004),mouth(.958,-2.016),mouth(.899,-2.014),mouth(.87,-2.003)])
    strip(dark,lambda u,y,h:(u,y,-2.002+.062*(u/.46)**2),-.409,.409,.337,.126,0,power=2,n=30)
    for i in range(-8,9):
        x = i*.046
        h = .119*sqrt(1-(x/.398)**2)
        z = -2.006+.062*(x/.46)**2
        tube(alloy,(x,.337-h,z),(x,.337+h,z),.004,6)
    for j in range(-2,3):
        h = .396*sqrt(1-(j/3)**2)
        rail(alloy,[(x,.337+j*.039,-2.007+.062*(x/.46)**2) for x in steps(-h,h,12)],.003,5)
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
                    for z in steps(-1.75,-.657,22)],.003,5)
    tube(chrome,(.467,.732,1.109),(.467,.772,1.109),.083,24)
    tube(alloy,(.467,.773,1.109),(.467,.781,1.109),.065,24)
    box(chrome,(.467,.787,1.11),(.022,.012,.096),.004)
    # Curved laminated screen with a polished surround.
    def screen(u,t):
        return (u*(.654-.046*t),.751+.417*t-.038*u*u,-.689+.304*t+.157*u*u)
    patch(window,[[screen(u,t) for u in steps(-1,1,20)] for t in steps(0,1,4)])
    for t in [0,1]:
        rail(chrome,[screen(u,t) for u in steps(-1,1,20)],.016)
    box(black,(0,.426,-.015),(1.208,.126,1.076),.041)
    box(black,(0,.687,-.52),(1.187,.143,.148),.029)
    for s in sides:
        x = s*.34
        tube(chrome,screen(s,0),screen(s,1),.017)
        # Pleated seat centres inside curved bolsters, with piping.
        pod(black,(x,.731,.39),(.232,.304,.088))
        pod(black,(x,.998,.415),(.147,.108,.075))
        for j in range(-3,4):
            pod(b.rubber,(x+j*.04,.736,.311),(.023,.173,.024),8)
        for sign in sides:
            rail(black,fairing([(x+sign*.181,.49,-.105),(x+sign*.199,.52,.243),
                                (x+sign*.195,.814,.314),(x+sign*.133,.926,.372)]),.042)
        for i in [-1,1]:
            u = x+.088*i
            tube(chrome,(u,.691,-.481),(u,.691,-.442),.066,18)
            tube(black,(u,.691,-.442),(u,.691,-.438),.058,18)
            tube(white,(u,.691,-.437),(u+.026,.725,-.437),.0027)
        rail(black,[(s*.76*section(z)[0],section(z)[1]-.021,z) for z in steps(-.56,.549,16)],.015)
        hoop = [(x-.208,.735,.514),(x-.208,1.035,.514)]
        hoop.extend((x-.208*cos(a),1.035+.208*sin(a),.514) for a in steps(0,pi,16)[1:])
        rail(chrome,hoop+[(x+.208,.735,.514)],.025)
        tube(chrome,(x,1.186,.515),(x,.741,1.017),.019)
        tube(chrome,(s*.691,.753,-.619),(s*.826,.897,-.625),.014)
        b.oval(chrome,(s*.863,.896,-.627),(.084,.053,.068),12)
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
        rail(chrome,[surface(z,.272,.002) for z in steps(-.77,.77,30)],.01)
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
        round_light(s*.61,.473,2.054,.082,red)
        round_light(s*.61,.331,2.058,.045,amber)
        rail(chrome,[(s*.203,.316,2.073),(s*.44,.314,2.068),(s*.719,.299,1.993),
                     (s*.784,.307,1.82)],.022)
    box(black,(0,.385,2.054),(.436,.148,.049),.012)
    lettering('L  6 2',.116,white,lambda u,v:(u,.385+v,2.08))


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
    strip(black,lambda x,y,h:(x,y,-.356+h),-.798,.798,1.874,.181,.002)
    lettering('M A M M O T H',.177,white,lambda u,v:(u,1.876+v,-.349))
    box(black,(0,1.044,-.139),(1.575,.832,.421),.033)
    for j in range(8):
        box(alloy,(0,.791+j*.08,.085),(1.406,.027,.062),.007)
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
        z = f+.069-.046*flare+.069*ease((y-.907)/.448)+.426*t
        return (u*w,y,z+.092*u*u+.194*u**10-h)
    U = steps(-1,1,32)
    def band(mat,ys,h=0):
        patch(mat,[[face(u,y,h) for u in U] for y in ys])
    shoulder = [.21,.259,.29,.324,.392,.45,.523,.82,.93,1.006,1.083,1.172,1.235,1.28,1.31,1.372]
    band(paint,shoulder)
    band(black,[.179,.221,.252,.258],.023)
    band(white,[.271,.312,.332],.009)
    band(white,[1.259,1.271,1.291],.009)
    strip(dark,face,-.61,.61,.805,.433,.007,power=10,n=32)
    strip(black,face,-.584,.584,.801,.413,.014,power=10,n=32)
    for j in range(9):
        y = .478+j*.082
        w = .534-.047*((j-4)/4)**4
        strip(dark,face,-w,w,y,.032,.021,n=24)
        strip(b.mesh_trim,face,-w,w,y+.025,.009,.028,n=24)
    strip(b.nickel,face,-.582,.582,1.043,.059,.032,curve=-.093,n=28)
    strip(black,face,-.166,.166,1.018,.089,.051)
    lettering('T16',.146,white,lambda u,v:face(-u,1.018+v,.067))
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
    rings(paint,[[(w*u,2.425-d-.052*u**6,z) for u in U]+[(w,2.253,z),(-w,2.253,z)]
                 for z,w,d in [(-2.338,.833,.105),(-2.298,.941,.05),(-2.219,.979,.019),
                    (-2.096,1.007,.01),(-1.84,1.012,.002),(-1.13,1.007,0),(-.625,.997,.009),
                    (-.463,.985,.048),(-.402,.919,.14)]])
    box(paint,(0,1.735,-.491),(1.998,1.261,.244),.092)
    for s in sides:
        def side(z,y,h=0):
            return (s*(face(1,y)[0]+h),y,z)
        # Split the lower door above the tyre. Keep a full width sill over the arch.
        for ys,end in [(shoulder[:11],-2.131),(shoulder[10:],-.487)]:
            patch(paint,[[face(s,y),side(end,y)] for y in ys])
        for lo,hi,end in [(.271,.332,-2.131),(1.259,1.291,-.488)]:
            patch(white,[[side(face(s,y)[2]-.009,y,.005),side(end,y,.005)] for y in (lo,hi)])
        patch(window,[[face(s,y),side(-.527,y)] for y in (roof if s<0 else roof[::-1])])
        rail(paint,[face(s,y,.01) for y in roof],.048)
        rail(black,[face(s*.955,y,.009) for y in roof],.022)
        for z,rad in [(-.951,.027),(-.538,.063)]:
            rail(black if z<-.6 else paint,[side(z,y) for y in roof],rad)
        rail(black,[side(z,1.388,.003) for z in steps(-2.315,-.523,10)],.017)
        strip(black,side,-.937,-.649,1.192,.035,.009)
        strip(chrome,side,-.906,-.682,1.201,.012,.016)
        rail(black,[side(-.575,y,.003) for y in shoulder[10:]],.004)
        # Lamp recesses follow the compound-curved bumper.
        def cheek(u,y,h):
            return face(s*u,y,h)
        strip(black,cheek,.612,.976,.71,.228,.012,tilt=.084)
        strip(b.glass,cheek,.636,.949,.753,.118,.019,tilt=.083)
        strip(led,cheek,.643,.952,.852,.012,.026,tilt=.083)
        rail(led,[cheek(.941+.009*sin(pi*t),.884-.194*t,.031) for t in steps(0,1,10)],.01,6)
        rail(b.nickel,[cheek(.634+.288*t,.657+.065*t,.031) for t in steps(0,1,10)],.006,6)
        strip(amber,cheek,.741,.934,.601,.015,.024,tilt=.043)
        strip(dark,cheek,.631,.962,.411,.048,.015,tilt=.025)
        for u in [.717,.849]:
            round_light(*cheek(u,.744+.23*(u-.795),.061),.067,led,True)
        for u in [.255,.733]:
            strip(lamp,cheek,u-.063,u+.063,2.263,.01,.053)
        box(black,(s*.488,1.602,-1.013),(.481,.669,.15),.044)
        pod(black,(s*.488,1.964,-.959),(.159,.148,.097))
        for y in [1.638,1.977]:
            tube(black,side(-2.055,y),(s*1.231,y,-2.112),.022)
        pod(black,(s*1.227,1.81,-2.105),(.098,.252,.095))
        pod(paint,(s*1.227,1.81,-2.135),(.096,.244,.085))
        pod(chrome,(s*1.227,1.81,-2.048),(.074,.207,.028))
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
        tube(alloy,(s*.907,.939,-.212),(s*.907,2.153,-.212),.112,24)
        tube(black,(s*.907,2.099,-.212),(s*.907,2.184,-.212),.125,24)
        for i in range(6):
            y = 1.86+.04*i
            tube(black,(s*.907,y,-.212),(s*.907,y+.019,-.212),.118,20)
        tube(white,(s*.704,1.847,-.392),(s*.603,.772,1.202),.041)
        # Tapered flexible mud flap with clamping strip and reinforcing ribs.
        rings(black,[[(s*(.917+w*u),y,z+v) for u,v in [(-1,0),(1,0),(1,.022),(-1,.022)]]
                     for w,y,z in [(.199,.112,2.275),(.221,.148,2.26),(.228,.397,2.21),(.226,.612,2.189)]])
        for j in range(-3,4):
            x = s*(.917+.05*j)
            rail(b.rubber,[(x,.163,2.28),(x,.399,2.23),(x,.57,2.216)],.006,5)
        tube(alloy,(s*.721,.472,2.231),(s*1.113,.472,2.231),.014,8)
        # The rear mudguard sweeps down over a recessed pair of round lights.
        rings(paint,[[(s*(.864+w*cos(a)),y+h*sin(a),z) for a in steps(0,2*pi,24)[:-1]]
                     for z,w,y,h in [(2.048,.231,.831,.093),(2.195,.256,.761,.149),
                                       (2.393,.267,.717,.177),(2.508,.258,.703,.164),(2.551,.232,.695,.133)]])
        strip(black,lambda x,y,h:(s*x,y,2.551+h),.636,1.091,.704,.108,.005)
        for x in [.756,.971]:
            round_light(s*x,.711,2.581,.087,red)
    box(black,(0,.489,2.343),(2.065,.396,.248),.039)
    def bumper(u,y,h):
        return (u,y,2.585-.182*u**10+h)
    rings(black,[[(u,y,bumper(u,y,h)[2]) for y,h in [(.152,-.109),(.156,-.032),(.179,0),
                   (.274,0),(.298,-.026),(.312,-.112)]] for u in steps(-1.046,1.046,32)])
    strip(white,bumper,-1.041,1.041,.225,.036,.01,power=12,n=32)
    for j in range(4):
        strip(alloy,lambda x,y,h:(x,y,2.47+h),-.469,.469,.334+j*.069,.009,.008)
    for sign in sides:
        for j in range(4):
            u = sign*(.744+.07*j)
            strip(red,bumper,u-.018,u+.018,.226,.022,.016,n=6)

    box(black,(0,.728,2.407),(1.241,.302,.16),.019)
    lettering('T 1 6',.168,white,lambda u,v:(u,.766+v,2.494))


def body():
    if b.key == 'laurel':
        laurel()
    elif b.key == 'mammoth':
        mammoth()
    else:
        from blender_coachwork import Coach
        Coach().build()
    exhausts()
