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
    b.rotor(rim,pi/count+sweep*.74)
    if b.key=='kite':
        # Shallow dished aero cover and centre lock, shared by both tyre widths.
        b.lathe(black,[(.667*w,.051),(.818*w,.069),(.94*w,.142),(.962*w,.215),
                       (.959*w,rim),(.886*w,rim),(.648*w,.064)],56)
        b.lathe(alloy,[(.852*w,.043),(.928*w,.052),(.874*w,.063),(.797*w,.062),
                       (.658*w,.05)],32)
        tube(dark,(-.985*w,0,0),(.898*w,0,0),.044,20)
        tube(gold,(.88*w,0,0),(.955*w,0,0),.024,6)
        hoop(black,.957*w,.018,.011,.005,12)
        hoop(b.ruby,.964*w,.226,.219,.003,56)
        hoop(gold,.993*w,r-.044,r-.052,.003,56)
        b.sidewall_script(1,profile,r-.078,.028,'DUSTLINE')
        return rim
    if b.key!='mammoth':
        b.centre(rim,5,metal)
    x = w
    b.lathe(metal,[(.873*x,rim),(.951*x,rim*1.007),(.989*x,rim*.983),
                   (.966*x,rim*.944),(.872*x,rim*.933)],48)
    b.face_ring(chrome,x*.989,rim*.973,rim*.99)
    b.shoulder_cuts([(.69*w,r),*profile[9:13]],48)
    # Moulded lettering follows the actual bulge of the sidewall.
    height = min(.027,(r-rim)*.245)
    baseline = mix(r,rim,.48)
    b.sidewall_script(1,profile,baseline,height,'DUSTLINE')
    if b.key != 'laurel':
        patch(b.tyre,[[(x*.997,(r-u)*cos(t),(r-u)*sin(t)) for u in [.034,.037]] for t in steps(0,2*pi,48)])
    if b.key == 'laurel':
        hoop(white,x*.974,r-.092,r-.1,.006,48)
    if b.key == 'mammoth':
        # Pressed truck rim with ten recessed cooling ports, ten fasteners
        # and a raised axle cap. The polished lip stays above the casting.
        b.lathe(chrome,[(.734*x,.082),(.887*x,.108),(.926*x,.173),(.953*x,.226),
                         (.973*x,.254),(.983*x,.27),(.919*x,.271),(.684*x,.085)],56)
        tube(black,(.371*x,0,0),(.938*x,0,0),.098,20)
        tube(alloy,(.924*x,0,0),(.998*x,0,0),.079,20)
        hoop(b.nickel,x,.072,.063,.005,24)
        for j in range(10):
            a = pi*j/5
            y,z = .129*cos(a),.129*sin(a)
            tube(black,(.891*x,y,z),(.958*x,y,z),.019,10)
            tube(b.nickel,(.955*x,y,z),(.997*x,y,z),.012,6)
            y,z = .217*cos(a+.1*pi),.217*sin(a+.1*pi)
            tube(alloy,(.921*x,y,z),(.968*x,y,z),.026,12)
            tube(dark,(.964*x,y,z),(.97*x,y,z),.022,12)
        return rim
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


def exhausts(offset=0, radius=None, inset=0, rim_finish=None):
    y = b.spec['exhaustY']
    z = b.tail-b.spec['exhaustInset']-inset
    distance = b.spec['exhaustX']+offset
    for x in ((-distance,distance) if distance else (0,)):
        # Rolled metal lip surrounding a recessed bore.
        rad = radius or (.052 if b.key in ('quartz','laurel','anvil') else .067)
        # The M4 has projecting gunmetal tips. Keep the bore on the flame datum.
        segments,finish,lip = (40,alloy,.022) if b.key=='m4' else (40,rim_finish or chrome,.003)
        if b.spec.get('gt3'):
            # The flare origin stays inside the mouth. Give the tip a rolled
            # edge, a second heat shield and a dark annulus behind the rim.
            n = 44
            def shell(mat,profile):
                patch(mat,[[(x+rad*k*cos(a),y+rad*k*sin(a),z+d)
                            for a in steps(0,2*pi,n)] for d,k in profile])
            if b.key=='m4':
                # The paired tips have just 15 mm of space between them.
                shell(black,[(-.181,1.126),(-.024,1.126),(-.012,1.07)])
                shell(alloy,[(-.014,1.09),(-.007,1.08),(-.014,1.04)])
            else:
                shell(black,[(-.186,1.53),(-.044,1.53),(-.019,1.37),(-.012,1.26),(-.012,1.07)])
                shell(alloy,[(-.038,1.19),(-.009,1.14),(-.007,1.08),(-.014,1.04)])
            shell(dark,[(-.014,1.04),(-.018,.988)])
            # Roll outwards, not into the flame aperture.
            shell(finish,[(-.018,.988),(lip-.006,1.016),(lip-.001,1.0),
                          (lip,.957),(lip-.001,.91),(lip-.005,.892)])
            shell(dark,[(lip-.005,.892),(-.012,.874),(-.046,.86)])
            if b.spec.get('rearPrint'):
                # Float a second brushed ring outside the bore with visible
                # breaks for the spring clips. Keep both M4 tips separate.
                k = 1.09 if b.key=='m4' else 1.285
                for j in range(6):
                    patch(b.nickel,[[(x+rad*r*cos(a),y+rad*r*sin(a),z+d)
                                    for r,d in ((k,-.011),(k+.045,-.009),(k+.07,-.015))]
                                    for a in steps(j*pi/3+.04,(j+1)*pi/3-.04,6)])
            tube(dark,(x,y,z-.005),(x,y,z-.001),rad*.902,n)
            continue
        for mat,levels in [(alloy,[(-.198,.943),(-.031,.99),(-.024,1.045),(-.019,1.045),(-.015,1)]),
                           (finish,[(-.015,1),(lip-.005,1.014),(lip-.001,.99),
                                    (lip,.952),(lip-.001,.912),(lip-.004,.89)]),
                           (dark,[(lip-.004,.89),(-.013,.869),(-.052,.84)])]:
            patch(mat,[[(x+rad*k*cos(a),y+rad*k*sin(a),z+dz) for a in steps(0,2*pi,segments)] for dz,k in levels])
        tube(dark,(x,y,z-.005),(x,y,z-.001),rad*.89,segments)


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
    numbers = b.material('Stock 09','fff0c9',.16)
    from blender_coachwork import pod, strip
    import blender_kite as kite
    # Longitudinal sections for the survival cell, tapered nose and engine fairing.
    def loft(mat, sections):
        profile = fairing([(-.69,0),(-.98,.18),(-1,.56),(-.86,.89),(-.54,.985),(0,1),
                           (.54,.985),(.86,.89),(1,.56),(.98,.18),(.69,0),(0,0)],True)
        rings(mat,[[(x*w,mix(low,high,h),z) for x,h in profile]
                   for z,w,low,high in fairing(sections)])

    chassis = [(-2.598,.044,.183,.221),(-2.57,.091,.154,.255),(-2.446,.118,.163,.286),(-2.12,.144,.242,.364),
                (-1.64,.18,.236,.508),(-1.14,.251,.139,.606),(-.68,.323,.102,.717),
                (-.52,.35,.097,.738),(-.48,.35,.097,.43),(.24,.359,.104,.394),
                (.29,.358,.105,.831),(.48,.349,.108,.866),(.92,.273,.121,.682),
                (1.59,.167,.18,.482),(2.124,.151,.217,.462)]
    loft(paint,chassis)
    nose = fairing(chassis)[:19]
    def bonnet(x,z):
        # The numerals and stripes follow the same longitudinal sections
        # as the nose, including the roll across the crown.
        for a,d in zip(nose,nose[1:]):
            if z<=d[0]:
                t = (z-a[0])/(d[0]-a[0])
                _,w,low,high = [mix(v,u,t) for v,u in zip(a,d)]
                return x,high+.004-.049*(high-low)*(x/w)**2,z
        raise ValueError(z)
    kite.airbox(loft)
    tube(alloy,(0,.694,-.826),(0,.955,-.881),.004,6)
    tube(black,(0,.714,-.718),(0,.831,-.759),.006,6)
    box(black,(0,.293,-.125),(.601,.353,.8),.041)
    box(black,(0,.306,-.567),(.556,.352,.097),.031)
    seat(0)
    # Halo, cockpit lip, head restraint and mirrors.
    rail(black,[(0,.682,-.546),(0,.912,-.47),(0,1.063,-.387)],.026)
    rail(paint,[(.334*sin(t),1.061-.023*sin(t)**2,.212-.60*cos(t))
                for t in steps(-pi/2,pi/2,22)],.032)
    for s in sides:
        rail(paint,[(s*.334,1.038,.211),(s*.306,.936,.249),(s*.263,.765,.306)],.033)
        rail(paint,[(s*.278,.694,-.603),(s*.318,.668,-.38),(s*.329,.691,.08),(s*.27,.85,.331)],.054)
        tube(black,(s*.28,.65,-.44),(s*.558,.786,-.398),.012)
        tube(black,(s*.338,.702,-.268),(s*.559,.786,-.398),.009)
        box(black,(s*.576,.797,-.4),(.207,.072,.106),.019)
        box(paint,(s*.576,.797,-.449),(.183,.048,.018),.009)
        pod(chrome,(s*.576,.797,-.346),(.088,.027,.009),12)
        # Tie rod, lower pushrod collars and the carbon brake duct.
        tube(alloy,(s*.177,.346,-1.561),(s*.607,.337,-1.555),.011)
        for d in sides:
            tube(black,(s*.561,.355,d*b.base),(s*.584,.355,d*b.base),.122,20)
            tube(alloy,(s*.558,.355,d*b.base),(s*.563,.355,d*b.base),.094,16)
            tube(black,(s*.551,.355,d*b.base),(s*.560,.355,d*b.base),.079,16)
        # Keep both ends of the rear wishbones inside the wider slicks.
        for d in sides:
            out = .621 if d<0 else .568
            for h in [.255,.462]:
                for dz in [-.319,.312]:
                    tube(black,(s*.141,h,b.base*d+dz),(s*out,h-.019,b.base*d),.019)
            tube(alloy,(s*.182,.511,b.base*d+.128),(s*out,.239,b.base*d),.014)
            tube(black,(s*out,.231,b.base*d),(s*out,.452,b.base*d),.025)
            tube(black,(s*.30,.355,b.base*d),(s*(out+.024),.355,b.base*d),.012)
        kite.sidepod(s,fairing)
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
        slab(paint,[(s*.987,y,z) for y,z in [(.084,-2.531),(.155,-2.488),(.299,-2.321),
                         (.305,-2.059),(.136,-2.067),(.094,-2.283)]],(s*.012,0,0),.004)
        kite.rear_support(s,numbers)
        patch(numbers,[[bonnet(s*w*t,z) for t in (.469,.583)]
                       for z,w,_,_ in nose[2:]])
        # White wing flashes on the tip fences.
        patch(numbers, [[(s*1.0005,y,k) for y in [.126,.218]] for k in [-2.376,-2.323]])
        # Split the wing-tip fence into an upper painted section and a
        # rolled carbon lower edge sweeping up to the trailing vane.
        rail(black,[(s*.999,.097+.055*t**3,-2.546+.41*t) for t in steps(0,1,15)],.008,6)
        for i in range(3):
            tube(alloy,(s*(.459+i*.204),.153,-2.413),(s*(.459+i*.204),.233,-2.262),.008,6)
    lettering('09',.168,numbers,lambda u,v:bonnet(-u,-1.31+v))
    kite.front_wing()
    kite.rear_wing()
    # Taper the crash structure down to the rain light, with a lipped surround.
    loft(black,[(1.895,.204,.144,.419),(2.015,.184,.141,.408),
                (2.146,.128,.176,.403),(2.181,.087,.197,.394)])
    strip(alloy,lambda u,v,h:(u,v,2.182+h),-.069,.069,.31,.083,.001,power=6)
    strip(dark,lambda u,v,h:(u,v,2.182+h),-.063,.063,.31,.078,.003,power=6)
    rings(black,[[(u*.581,.102+rise+.039*u*u,1.755+t+.023*u*u)
                  for t,rise in [(0,0),(.185,.019),(.32,.053),(.45,.11),
                                  (.45,.09),(.32,.032),(.185,-.002),(0,-.021)]]
                 for u in steps(-1,1,40)])
    for i in range(-3,4):
        # The kick of each fence meets the ascending floor.
        slab(black,[(i*.183-.01,y+.032*(i/3)**2,z) for y,z in
              ((.051,1.834),(.052,2.151),(.073,2.204),(.127,2.224),
               (.203,2.216),(.198,2.153),(.143,1.905))],(.02,0,0),.004)
    kite.rain_light()


def body():
    if b.key == 'kite':
        formula()
        exhausts(radius=.063,rim_finish=alloy)
    else:
        from blender_coachwork import Coach
        Coach().build()
        exhausts()
