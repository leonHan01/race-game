"""Competition bodywork for blender-offroad.py -- --racers. All distances in metres."""
import __main__ as b
from __main__ import (box, tube, rings, slab, patch, hoop, rail, steps, mix, ease, lettering,
                      black, dark, rubber, chrome, white, gold, red, led, lamp, window, alloy)
from math import pi, cos, sin, sqrt

sides = (-1, 1)


def wheel():
    """One outward-facing wheel per car, instanced at all four hubs."""
    rim, count, sweep, metal = {
        'kite': (.235, 8, .08, alloy), 'chisel': (.253, 5, .13, alloy),
        'quartz': (.211, 12, .07, gold), 'anvil': (.251, 5, -.16, chrome),
        'laurel': (.198, 18, .23, chrome), 'clipper': (.228, 6, -.13, gold),
        'spire': (.232, 7, .17, white), 'mammoth': (.286, 9, .04, chrome),
    }[b.key]
    r, w = b.r, b.tw
    split = b.key in ('chisel','spire','anvil')
    profile = [(0,r)]
    if b.key != 'kite':
        for f in (.31,.617):
            profile.extend([(w*(f+t),r-y) for t,y in [(-.055,0),(-.032,.009),(.032,.009),(.055,0)]])
    profile.extend([(.761*w,r),(.853*w,r-.003),(.923*w,r-.012),(.988*w,r-.032),
                    (w,mix(r,rim,.497)),(.966*w,rim+.013),(.942*w,rim),(.61*w,rim-.012)])
    b.lathe(rubber, profile+[(-x,y) for x,y in reversed(profile[1:])], 48)
    if b.key == 'kite':
        tube(black,(-.182,0,0),(.182,0,0),.022,10)
    b.rotor(rim,pi/count+sweep*.74)
    b.centre(rim,5,metal)
    x = w
    b.lathe(metal,[(.873*x,rim),(.951*x,rim*1.007),(.989*x,rim*.983),
                   (.966*x,rim*.944),(.872*x,rim*.933)],48)
    b.face_ring(chrome,x*.989,rim*.973,rim*.99)
    if b.key != 'kite':
        b.shoulder_cuts([(.69*w,r),*profile[9:13]],48)
    # Moulded lettering follows the actual bulge of the sidewall.
    height = min(.027,(r-rim)*.245)
    # Leave a full lettering height between the slick's stripe and bead.
    baseline = mix(r,rim,.675 if b.key=='kite' else .48)
    b.sidewall_script(1,profile,baseline,height,'DUSTLINE')
    if b.key != 'laurel':
        patch(b.tyre,[[(x*.997,(r-u)*cos(t),(r-u)*sin(t)) for u in [.034,.037]] for t in steps(0,2*pi,48)])
    if b.key == 'kite':
        hoop(gold,x*.998,r-.047,r-.059,.004,48)
    if b.key == 'laurel':
        hoop(white,x*.974,r-.092,r-.1,.006,48)
    if b.key == 'mammoth':
        tube(alloy,(x*.75,0,0),(x*1.032,0,0),.126,24)
        hoop(chrome,x,.119,.107,.018,24)
    for i in range(count):
        # Split spokes with a recessed centre and a chamfered outer face.
        for fork in (sides if split else [0]):
            loops = []
            for u, depth, width in [(.178,.723,1.31),(.45,.849,.79),(.755,.955,.55),(.97,.933,.57)]:
                a = 2*pi*i/count+sweep*u*u+fork*.196*u
                span = width/count*(.491 if split else .921)
                loops.append([(x*(depth+v),rim*u*cos(a+j*span),rim*u*sin(a+j*span))
                              for j,v in [(-1,-.139),(-1,-.029),(-.727,0),(.72,0),(1,-.036),(1,-.139)]])
            rings(metal,loops)
    return rim


def foil(mat, span, y, z, chord, rise, sweep=0):
    # Cambered blades with swept tips and a thin trailing edge.
    rings(mat,[[(u*span,y+h+rise*t,z+chord*t+sweep*u*u)
                for t,h in [(0,0),(.13,.023),(.39,.031),(1,.006),(1,-.009),(.37,-.012),(.06,-.01)]]
               for u in steps(-1,1,10)])


def exhausts(offset=0, radius=None, inset=0):
    y = b.spec['exhaustY']
    z = b.tail-b.spec['exhaustInset']-inset
    for s in sides:
        x = s*(b.spec['exhaustX']+offset)
        # Rolled stainless tips, with a dark bore rather than a flat silver cap.
        rad = radius or (.052 if b.key in ('quartz','laurel','anvil') else .067)
        for mat,levels in [(alloy,[(-.198,.943),(-.015,1)]),(chrome,[(-.015,1),(.002,.99),(.003,.89)]),
                           (dark,[(.003,.89),(-.052,.84)])]:
            patch(mat,[[(x+rad*k*cos(a),y+rad*k*sin(a),z+dz) for a in steps(0,2*pi,20)] for dz,k in levels])
        tube(dark,(x,y,z-.005),(x,y,z-.001),rad*.89,20)


def seat(x):
    box(black,(x,.534,.104),(.402,.606,.14),.052,-.16)
    box(black,(x,.868,.184),(.26,.26,.118),.048,-.15)
    for s in sides:
        box(black,(x+.194*s,.565,.038),(.063,.383,.21),.03,-.13)


def fairing(rows, closed=False, cuts=3):
    """Cubic sections with tangent continuity through each design station."""
    path = [b.Vector(row) for row in rows]
    points = []
    for i in range(len(rows) if closed else len(rows)-1):
        a = path[i-1] if closed or i>0 else path[0]
        p,q = path[i],path[(i+1)%len(path)]
        c = path[(i+2)%len(path)] if closed or i+2<len(path) else path[-1]
        for t in steps(0,1,cuts)[:-1]:
            points.append(p+(q-p)*ease(t)+.5*t*(1-t)*((1-t)*(q-a)-t*(c-p)))
    if not closed:
        points.append(path[-1])
    return points


def formula():
    paint = b.paint
    from blender_coachwork import pod, strip
    # Longitudinal sections for the survival cell, tapered nose and engine fairing.
    def loft(mat, sections):
        profile = fairing([(-.69,0),(-.98,.18),(-1,.56),(-.86,.89),(-.54,.985),(0,1),
                           (.54,.985),(.86,.89),(1,.56),(.98,.18),(.69,0),(0,0)],True)
        rings(mat,[[(x*w,mix(low,high,h),z) for x,h in profile]
                   for z,w,low,high in fairing(sections)])

    loft(paint,[(-2.598,.044,.183,.221),(-2.57,.091,.154,.255),(-2.446,.118,.163,.286),(-2.12,.144,.242,.364),
                (-1.64,.18,.236,.508),(-1.14,.251,.139,.606),(-.68,.323,.102,.717),
                (-.52,.35,.097,.738),(-.48,.35,.097,.43),(.24,.359,.104,.394),
                (.29,.358,.105,.831),(.48,.349,.108,.866),(.92,.295,.121,.692),
                (1.59,.196,.18,.53),(2.124,.151,.217,.462)])
    loft(paint,[(.263,.137,.706,1.175),(.41,.162,.666,1.221),(.673,.134,.613,1.126),
                (1.264,.083,.41,.796),(1.792,.042,.375,.544)])
    loft(black,[(.239,.111,.965,1.154),(.287,.126,.937,1.16)])
    loft(dark,[(.236,.094,.988,1.137),(.246,.1,.986,1.137)])
    tube(alloy,(0,.694,-.826),(0,.955,-.881),.004,6)
    tube(black,(0,.714,-.718),(0,.831,-.759),.006,6)
    box(black,(0,.293,-.125),(.601,.353,.8),.041)
    box(black,(0,.306,-.567),(.556,.352,.097),.031)
    seat(0)
    # Halo, cockpit lip, head restraint and mirrors.
    rail(black,[(0,.682,-.546),(0,.912,-.47),(0,1.063,-.387)],.026)
    rail(black,[(.334*sin(t),1.061-.023*sin(t)**2,.212-.60*cos(t))
                for t in steps(-pi/2,pi/2,22)],.032)
    for s in sides:
        rail(black,[(s*.334,1.061,.211),(s*.306,.936,.249),(s*.263,.765,.306)],.033)
        rail(paint,[(s*.278,.694,-.603),(s*.318,.668,-.38),(s*.329,.691,.08),(s*.27,.85,.331)],.054)
        tube(black,(s*.28,.65,-.44),(s*.535,.78,-.398),.016)
        pod(paint,(s*.56,.783,-.4),(.102,.048,.064))
        pod(chrome,(s*.56,.784,-.356),(.088,.034,.014),12)
        # Tie rod, lower pushrod collars and the carbon brake duct.
        tube(alloy,(s*.177,.346,-1.561),(s*.607,.337,-1.555),.011)
        for d in sides:
            tube(black,(s*.561,.355,d*b.base),(s*.584,.355,d*b.base),.122,20)
            tube(alloy,(s*.558,.355,d*b.base),(s*.563,.355,d*b.base),.094,16)
            tube(black,(s*.551,.355,d*b.base),(s*.560,.355,d*b.base),.079,16)
        # Wishbones converge behind the wheel's inside face.
        for d in sides:
            for h in [.255,.462]:
                for dz in [-.319,.312]:
                    tube(black,(s*.141,h,b.base*d+dz),(s*.621,h-.019,b.base*d),.023)
            tube(chrome,(s*.182,.511,b.base*d+.128),(s*.621,.239,b.base*d),.015)
            tube(black,(s*.621,.231,b.base*d),(s*.621,.452,b.base*d),.032)
            tube(black,(s*.30,.355,b.base*d),(s*.659,.355,b.base*d),.012)
        # Undercut sidepods narrowing toward the rear axle.
        profile = fairing([(0,0),(.61,0),(.78,.22),(.987,.56),(1,.826),(.938,.958),(.72,1),(0,.978)],True)
        stations = fairing([(-.668,.689,.393),(-.599,.745,.455),(-.302,.808,.477),(.167,.789,.447),
                            (.571,.682,.362),(.86,.514,.276),(1.171,.333,.183)])
        rings(paint,[[(s*(.281+(w-.281)*u),h*k+.122,z) for u,k in profile] for z,w,h in stations])
        def port(u,v,h):
            return s*u,v,-.666-h
        strip(black,port,.311,.685,.411,.084,.008,power=4)
        strip(dark,port,.334,.657,.419,.068,.011,power=4)
        # An inlet return and recessed vanes behind the leading edge.
        for i in range(6):
            x=.365+i*.052
            patch(alloy,[[port(x+.017*t+dx,.369+t*.093,h)
                         for dx,h in [(0,.014),(.007,.024),(.01,.014)]] for t in [0,.5,1]])
        rail(white,[(s*x,.494,-.679) for x in steps(.344,.632,6)],.007,6)
        for i in range(8):
            z = -.36+i*.092
            y = .601-.047*(z+.243)-.103*(z+.243)**2
            rail(black,[(s*x,y-.04*(x-.486),z+.177*(x-.49)) for x in steps(.41,.681,6)],.014,6)
        patch(white,[[(s*(.281+(w-.281)*u),h*k+.122,z) for u,k in [(1.022,.67),(1.021,.78)]]
                     for z,w,h in stations])
        # Additional curved floor stays and die-cut bargeboards.
        for i in range(3):
            slab(black,[(s*(.644+.052*i),y,z) for y,z in
                        [(.112,-.934),(.273,-.793),(.314,-.552),(.11,-.184)]],(.009*s,0,0),.004)
        tube(alloy,(s*.718,.111,.765),(s*.339,.623,.383),.006,6)
        slab(black,[(s*.18,.086,-1.033),(s*.68,.086,-1.011),(s*.827,.086,-.634),
                    (s*.827,.086,1.095),(s*.471,.086,1.344),(s*.176,.086,1.772)],(0,.038,0),.009)
        # Front wing flap adjusters and chordwise slits in the end fences.
        for j in range(3):
            z = -2.452+.089*j
            y = .147+.022*j
            tube(black,(s*.995,y,z),(s*.999,y,z),.017,10)
            tube(chrome,(s*.998,y,z),(s*1.0007,y,z),.008,6)
        # Light aerofoil sections fair in the top suspension links.
        for dz in [-.319,.312]:
            rings(black,[[(s*mix(.14,.621,u),.462-.019*u+y,
                         -b.base+dz*(1-u)+z*(1-.35*u)) for y,z in
                         [(0,-.041),(.011,-.022),(.013,.004),(0,.041),(-.015,.004),(-.011,-.022)]]
                         for u in [0,.28,.78,1]])
        # Endplates and rear wing pylons.
        slab(paint,[(s*.987,y,z) for y,z in [(.081,-2.564),(.191,-2.54),(.292,-2.342),(.284,-2.111),(.092,-2.128)]],(s*.012,0,0),.004)
        slab(paint,[(s*.568,y,z) for y,z in [(.747,1.88),(1.113,1.888),(1.119,2.37),(.825,2.36)]],(s*.022,0,0),.007)
        slab(black,[(s*.127,y,z) for y,z in [(.343,1.776),(.435,1.921),(.944,2.172),(.92,2.056)]],(s*.019,0,0))
        for j in range(6):
            box(red,(s*.572,.887+j*.024,2.369),(.021,.014,.008))
        lettering('09',.17,white,lambda u,v: (s*.591,.957+v,2.143-s*u))
        patch(white,[[(s*x,h+.003,z) for x in [.048,.071]]
                     for z,h in [(-2.515,.277),(-2.12,.364),(-1.64,.508),(-1.14,.606),(-.68,.717)]])
        # White wing flashes on the tip fences.
        patch(white, [[(s*1.0005,y,k) for y in [.126,.218]] for k in [-2.376,-2.323]])
        # Split the wing-tip fence into an upper painted section and a
        # rolled carbon lower edge sweeping up to the trailing vane.
        rail(black,[(s*.999,.097+.055*t**3,-2.546+.41*t) for t in steps(0,1,15)],.008,6)
        for i in range(3):
            tube(alloy,(s*(.459+i*.204),.153,-2.413),(s*(.459+i*.204),.233,-2.262),.008,6)
    lettering('09',.187,white,lambda u,v:(-u,.466+v*.30,-1.801-v))
    for j,mat in enumerate([black,paint,black,paint]):
        rings(mat,[[(u*.987,.078+.019*u*u+j*.049+.046*t+h+.027*sin(pi*u)**2,
                      -b.nose+.142*u*u+j*.088+t*(.249-.028*j)) for t,h in
                    [(0,0),(.149,.014),(.49,.016),(1,.005),(1,-.006),(.37,-.008)]]
                   for u in steps(-1,1,24)])
    foil(black,.57,.852,1.888,.396,.105)
    foil(paint,.57,1.003,2.104,.237,.09)
    box(black,(0,1.031,2.337),(1.127,.121,.019),.007)
    lettering('K I T E',.112,white,lambda u,v:(u,1.031+v,2.349))
    # Taper the crash structure down to the rain light, with a lipped surround.
    loft(black,[(1.895,.204,.144,.419),(2.015,.184,.141,.408),
                (2.146,.128,.176,.403),(2.181,.087,.197,.394)])
    strip(alloy,lambda u,v,h:(u,v,2.182+h),-.069,.069,.31,.083,.001,power=6)
    strip(dark,lambda u,v,h:(u,v,2.182+h),-.063,.063,.31,.078,.003,power=6)
    rings(black,[[(u*.626,.102+rise+.039*u*u,1.755+t+.023*u*u)
                  for t,rise in [(0,0),(.185,.019),(.32,.053),(.45,.11),
                                  (.45,.09),(.32,.032),(.185,-.002),(0,-.021)]]
                 for u in steps(-1,1,20)])
    for i in range(-3,4):
        box(black,(i*.183,.143,2.031),(.019,.172,.378),.006,-.22)
    for j in range(4):
        box(red,(0,.261+.035*j,2.191),(.099,.022,.018),.004)


def body():
    if b.key == 'kite':
        formula()
    else:
        from blender_coachwork import Coach
        Coach().build()
    exhausts()
