"""Rear lighting and air outlets, in the same axle frame as the body shell."""
from math import cos, sin, pi, tau, hypot, ceil
from mathutils import Vector
import __main__ as b
from __main__ import (patch, piece, steps, mix, ease, black, dark, ruby, red,
                      chrome, nickel, alloy, glass, lettering)
from blender_coachwork import strip
from blender_racers import sides
from blender_sports_wheels import roundel_blue
from blender_sports_front import curve, ribbon, rounded


def light_pipe(surface,path,depth,width,taper=.46):
    """Lay out the lens in rear elevation. Only depth follows the bumper.

    A UV offset varies with the panel slope. Instead measure the normal to
    the centreline in the rear view, and sweep a convex diffuser in metres.
    Use arc length for the fade so it is independent of mesh resolution.
    """
    closed = path[0]==path[-1]
    # Limit the length of straight spans before smoothing the bends. This
    # keeps a tight corner from pulling a long horizontal segment off line.
    points = []
    for a,d in zip(path,path[1:]):
        n = max(1,ceil(hypot(d[0]-a[0],d[1]-a[1])/.017))
        for t in steps(0,1,n)[:-1]:
            points.append(Vector(surface(mix(a[0],d[0],t),mix(a[1],d[1],t),depth)))
    if not closed:
        points.append(Vector(surface(*path[-1],depth)))
    # Corner cutting in physical coordinates, with periodic end conditions
    # on the Corvette. Preserve open tips and the centre of the Vantage.
    for _ in range(2):
        pairs = zip(points,points[1:]+(points[:1] if closed else []))
        refined = [a.lerp(d,t) for a,d in pairs for t in (.25,.75)]
        points = refined if closed else [points[0],*refined,points[-1]]
    if not b.spec.get('gt3') and not closed:
        # The original lens stations are already dense. Keep the smoothed
        # path, filtering collinear samples within 0.075 mm in all three axes.
        # For a full-width lens, choose samples on one half only. A
        # left-to-right greedy pass can otherwise place the knots unevenly.
        bridge = path[0][0]<0<path[-1][0]
        if bridge:
            half = len(points)//2
            points = [Vector((0,points[half].y,points[half].z)),*points[half+1:]]
        keep = [points[0]]
        for i in range(1,len(points)-1):
            delta = points[i+1]-keep[-1]
            if (delta.length>.021 or
                    (points[i]-keep[-1]).cross(delta).length>.000075*delta.length):
                keep.append(points[i])
        points = keep+[points[-1]]
        if bridge:
            points = [Vector((-p.x,p.y,p.z)) for p in points[:0:-1]]+points
    lengths = [0.]
    for p,q in zip(points,points[1:]):
        lengths.append(lengths[-1]+(q-p).xy.length)
    rows = []
    for i,p in enumerate(points):
        prev = points[i-1] if i or closed else p
        nxt = points[(i+1)%len(points)] if i+1<len(points) or closed else p
        tangent = (p-prev).xy.normalized()+(nxt-p).xy.normalized()
        if tangent.length < .01:
            raise ValueError(f'{b.key}: folded light guide at {p}')
        axis = Vector((-tangent.y,tangent.x,0)).normalized()
        f = min(lengths[i],lengths[-1]-lengths[i])
        w = width if closed else width*mix(taper,1,ease(f/.045))
        rows.append([p+axis*(w*t)+Vector((0,0,h)) for t,h in
                    ((-1.48,-.004),(-1,0),(-.71,.0017),(0,.0024),
                     (.71,.0017),(1,0),(1.48,-.004))])
    if closed:
        rows.append(rows[0])
    for lo,hi,material in ((0,2,ruby),(1,6,red),(5,7,ruby)):
        patch(material,[row[lo:hi] for row in rows])


def panel(mat, surface, stations, depth, cuts=2):
    patch(mat, [[surface(u,mix(lo,hi,t),depth) for t in steps(0,1,cuts)]
                for u,lo,hi in stations])


def housing(surface, rows, depth=.022, face=ruby, cuts=2):
    """Fold the gasket down to the bumper on both edges of the lens."""
    # The grilles span a deeper recess than the lenses do. Follow its
    # curvature across the opening so the backing stays behind the wires.
    section = [(0,.002),(0,depth-.004),(.08,depth)]
    if cuts>2:
        section.extend((t,depth-.004) for t in steps(.08,.92,cuts)[1:-1])
    section.extend([(.92,depth),(1,depth-.004),(1,.002)])
    patch(black, [[surface(u,mix(lo,hi,t),h) for t,h in section]
                  for u,lo,hi in rows])
    panel(face,surface,[(u,mix(lo,hi,.1),mix(lo,hi,.9)) for u,lo,hi in rows],depth+.002,cuts)


def gt911_apron(c,s):
    # Use one continuous surface for the black apron, from the wheel vane
    # around the bumper corner. Rotate the offset around the weld itself.
    side = [(1.665,.242),(1.79,.255),(1.95,.272),(2.05,.289),
            (2.112,.329),(2.166,.482),(2.207,.529),(2.262,.548),(c.z,.562)]
    def point(t,y,h):
        if t<=c.z:
            return c.side(s,t,y,h)
        v = (y-c.sill)/(c.tail-c.sill)
        if t<c.z+.04:
            angle = (t-c.z)*pi/.08
            x,y,z = c.side(s,c.z,y,h*cos(angle))
            return x,y,z+h*sin(angle)
        u = 1-(t-c.z-.04)
        return c.bumper(1,s*u,v,h)
    stations = side+[(c.z+d,.562) for d in (.01,.02,.03,.04)]
    stations += [(c.z+.04+d, .562-.179*ease(d/.28)) for d in steps(.015,.28,16)]
    patch(black,[[point(z,mix(.147,top,t),.017+.006*sin(pi*t)) for t in steps(0,1,14)]
                 for z,top in stations])
    def reflector(z,y,h):
        return point(z,y-.065*ease((z-c.z-.04)/.23),h)
    strip(dark,reflector,2.169,c.z+.251,.435,.049,.031,n=34)
    strip(ruby,reflector,2.188,c.z+.24,.432,.014,.037,n=34)


def gt911_lights(c):
    # A single horizontal guide runs from one quarter to the other. Use
    # road heights so the camber of the deck cannot pull the ends into a V.
    span = c.tail-c.sill
    def back(u,y,h):
        v = (y-c.sill)/span
        x,level,z = c.bumper(1,u,v,h)
        x,_,z = c.bumper(1,u,v-(level-y)/span,h)
        return x,y,z

    # Walk out from the centre, rotate the lens normal around the bumper
    # corner, then taper over the haunch. All layers use the very same path.
    stations = steps(0,1,48)+steps(1,1.04,6)[1:]+steps(1.04,1.665,32)[1:]
    for s in sides:
        def point(t,dy,h):
            along = max(0,t-1.04)
            rise = ease((along-.14)/.485)
            y = .739+.042*rise+dy*(1-.955*rise**2)
            if t<=1:
                return back(s*t,y,h)
            angle = min(1,(t-1)/.04)*pi/2
            x,_,z = c.side(s,c.z-along,y,h*sin(angle))
            return x,y,z+h*cos(angle)
        for mat,profile in [
                (black,[(-.041,-.002),(-.039,.012),(-.026,.016),(.035,.016),(.039,.003)]),
                (glass,[(-.031,.017),(.004,.018),(.03,.017)]),
                (ruby,[(-.021,.019),(.014,.02)]),
                (red,[(-.0055,.021),(0,.024),(.0055,.021)]),
                (nickel,[(-.028,.019),(-.023,.02)])]:
            patch(mat,[[point(t,y,h) for y,h in profile] for t in stations])
        # Recessed lower name panel, flush with the smoked outer housing.
        patch(black,[[back(s*u,lo,.003)]+
                     [back(s*u,y,.014) for y in steps(lo+.006,.722,12)]
                     for u in steps(0,.79,34)
                     for lo in [.623+.072*ease((u-.414)/.376)]])
        gt911_apron(c,s)
    lettering('P O R S C H E',.06,nickel,lambda x,y:back(x/c.w,.673+y,.022))


def carrera_return(c,s):
    # Carry the bridge around the corner at its actual elevation. Rotate
    # the offset through the seam before running along the quarter panel.
    level = c.bumper(1,s,.792)[1]
    path = steps(-1,0,8)[:-1]+steps(0,1,26)
    def sweep(t,k,h):
        along = max(0,t)
        angle = min(1,1+t)*pi/2
        y = level+.006*ease(along)+k*(1-.87*along**4)
        depth = h*(1-.48*along**2)
        x,y,z = c.side(s,c.z-.379*along,y,depth*sin(angle))
        return x,y,z+depth*cos(angle)
    for mat,profile in [
            (black,[(-.039,0),(-.037,.012),(.031,.012),(.033,0)]),
            (ruby,[(-.032,.016),(0,.018),(.028,.016)]),
            (red,[(-.007,.021),(0,.025),(.007,.021)])]:
        patch(mat,[[sweep(t,k,h) for k,h in profile] for t in path])


def round_lamp(c,s,u,v,r,tilt,inner=False):
    # A circular lens in a rigid lamp carrier. Only the socket follows the
    # curved rear skin. Projecting a circle in bumper UVs stretches it vertically.
    x,y,z = c.bumper(1,s*u,v)
    count = 56 if c.road_r35 or c.key!='gtr' else 72 if b.spec.get('gt3') else 64
    angles = steps(0,tau,count)
    reach = .046 if c.key=='f458' else .02815 if c.road_r35 else .029
    def polar(t,k,h):
        a,bv = r*k*cos(t),r*k*sin(t)
        return x+s*a*cos(tilt),y+bv,z+reach+h-a*sin(tilt)
    def ring(k,h):
        return [polar(t,k,h) for t in angles]
    def shell(mat,levels):
        patch(mat,[ring(k,h) for k,h in levels])

    if c.key=='veyron':
        shell(black,[(1.075,-.084),(1.075,-.009),(1.018,.003)])
    else:
        shell(b.paint,[(1.23,-.087),(1.127,-.019),(1.056,-.009)])
        shell(black,[(1.057,-.009),(1.018,.003)])
    shell(nickel if c.key=='veyron' else ruby,[(1.019,.003),(.973,.009)])
    shell(ruby,[(.973,.009),(.84,.014),(.57,.008),(.29,-.002)])
    if not b.spec.get('gt3'):
        # The lens crown is separate from the flat ring of reflector cells.
        if c.key=='f458':
            shell(ruby,[(.968,.01),(.943,.016),(.899,.015)])
            shell(nickel,[(.415,.008),(.383,.012),(.344,.011)])
        elif c.key=='veyron':
            shell(chrome,[(.985,.008),(.958,.014),(.929,.014),(.888,.01)])
            shell(red,[(.88,.014),(.842,.0155),(.767,.016),(.695,.015)])
        else:
            shell(ruby,[(.979,.009),(.94,.015),(.902,.014)])
            shell(alloy,[(.51,.008),(.473,.011),(.411,.008)])
    if c.key=='gtr':
        shell(red,[(.906,.013),(.85,.018),(.723,.018),(.685,.012)])
        if b.spec.get('gt3'):
            shell(black,[(1.055,-.007),(1.049,.005),(.977,.01)])
            shell(ruby,[(.962,.01),(.919,.016)])
            shell(alloy,[(.672,.012),(.646,.015),(.607,.014)])
            shell(black,[(.565,.013),(.452,.008),(.37,.006)])
            shell(red,[(.945,.015),(.936,.017),(.918,.017)])
            # The clear inner reflector and the garnet outer hub catch
            # separate rings of light behind the main annulus.
            shell(black,[(.53,.016),(.434,.016),(.389,.009)])
            shell(nickel,[(.398,.011),(.369,.015),(.346,.012)])
        shell(dark,[(.65,.012),(.54,.008)])
        shell(nickel,[(.368,.003),(.296,.006)])
        shell(chrome if inner else ruby,[(.296,.006),(.01,.012)])
    elif c.key=='f458':
        shell(red,[(.895,.013),(.861,.017),(.692,.017),(.653,.013)])
        shell(black,[(.608,.011),(.496,.003)])
        shell(nickel,[(.497,.003),(.433,.007)])
        shell(glass,[(.433,.007),(.211,.013),(.01,.014)])
        shell(chrome,[(.298,.014),(.24,.017)])
    else:
        shell(nickel,[(.58,.011),(.468,.013)])
        shell(chrome if inner else ruby,[(.466,.013),(.01,.017)])
    # Individual facets on the inside of the luminous annulus.
    n = 32 if c.key=='gtr' else 28
    for i in range(n):
        a = i*tau/n
        piece(red,[polar(a+t*tau/n,k,.0187) for k,t in
              [(.56,.07),(.664,.07),(.664,.77),(.56,.77)]],[(0,1,2,3)])


def roundel(c,end):
    level = {'m4':.79,'amggt':.765,'gtr':.798}[c.key]
    x,y,z = end(0,level,.019)
    radius = .063 if c.key=='amggt' else .049
    def circle(k,h,start=0,stop=tau,n=20):
        return [(x+radius*k*cos(t),y+radius*k*sin(t),z+h) for t in steps(start,stop,n)]
    patch(nickel,[circle(1,-.012),circle(1,0),circle(.877,.004)])
    patch(black,[circle(.877,.004),circle(.01,.005)])
    if c.key=='m4':
        for i in range(4):
            patch(chrome if i%2 else roundel_blue,[circle(k,.007,i*pi/2,(i+1)*pi/2,4) for k in (.01,.644)])
    elif c.key=='amggt':
        for t in (0,tau/3,2*tau/3):
            piece(chrome,[(x+a*sin(t)+w*cos(t),y+a*cos(t)-w*sin(t),z+h) for a,w,h in
                  [(-.005,-.009,.006),(radius*.93,0,.006),(-.005,.009,.006),(0,0,.015)]],
                  [(0,1,3),(3,1,2)])
    else:
        b.box(alloy,(x,y,z+.006),(.12,.031,.009))
        lettering('NISSAN',.027,chrome,lambda u,v:(u,y+v,z+.012))


def m4(lamp):
    rows = [(.237,.843,.85),(.312,.781,.854),(.421,.753,.862),(.518,.75,.865),
            (.619,.723,.878),(.715,.701,.897),(.82,.698,.919),(.901,.701,.933),
            (.958,.718,.927),(1,.757,.914)]
    # Continue the very same lens across the corner onto the quarter.
    # Past u=1 the horizontal coordinate is distance along the side in metres.
    reach = .417
    # The quarter is already sampled along a smooth curve. Subdivide only
    # the corners on the boot, keeping the seam at exactly u=1.
    if not b.spec.get('gt3'):
        rows = rounded(rows,.21)
    rows.extend((1+t*reach,.757+.037*t+.094*t**5,.914-.012*t**4)
                for t in steps(0,1,16)[1:])
    housing(lamp,rows,face=glass,cuts=5 if b.editions else 3)
    for off in (-.026,0,.026):
        # Carry the three blades round the black corner without a gap.
        path = curve((.947,.865+off),(.966,.867+off),(.987,.864+off),
                     (1,.864+off),12)
        path += [(1+t*reach,.864+off*(1-t**3)+.025*t**5) for t in steps(0,1,24)[1:]]
        ribbon(red,lamp,path,.036,.0046)
    # Three nested light guides curve up and hook back down at the shoulder.
    for i in range(3):
        u = .862+.044*i
        # Each hook has a common horizontal tangent at the shoulder.
        # Space the three bends independently so the tips never cross.
        h = .781+.024*i
        crest = .842+.029*i
        path = curve((.315-.016*i,h+.005),(.445,h),(.551,h),(.602,h),12)
        path += curve((.602,h),(.74,h),(u-.115,crest),(u-.043,crest),15)[1:]
        path += curve((u-.043,crest),(u-.009,crest),(u,crest-.031),(u,.789+.014*i),12)[1:]
        path += curve((u,.789+.014*i),(u,.752+.014*i),(u-.006,.737+.012*i),
                      (u-.032,.73+.012*i),10)[1:]
        light_pipe(lamp,path,.034 if b.spec.get('gt3') else .027,.0052,.63)
    panel(ruby,lamp,[(.546,.753,.773),(.645,.726,.766),(.738,.716,.765),(.835,.726,.774)],.025)
    light_pipe(lamp,curve((.578,.754),(.651,.731),(.727,.716),(.799,.731),16),
               .03 if b.spec.get('gt3') else .024,.0058,.42)
    if not b.spec.get('gt3'):
        # Clear inner reversing segment and the ruby edge below the hooks.
        panel(nickel,lamp,[(.388,.772,.776),(.432,.761,.778),(.494,.76,.772)],.03)
        ribbon(ruby,lamp,curve((.574,.742),(.662,.707),(.719,.694),(.824,.71),24),.029,.005)
    ribbon(nickel,lamp,[(.394,.771),(.464,.771),(.498,.767)],.03,.006)
    ribbon(black,lamp,[(.533,.989),(.531,.93),(.525,.869)],.008,.0026)
    ribbon(black,lamp,[(.525,.869),(.493,.749)],.033,.003)
    ribbon(black,lamp,[(.493,.749),(.47,.657),(.443,.57),(.41,.515),
                       (.377,.481),(.356,.471),(.332,.466),(.303,.463),(.281,.462),
                       (.154,.462),(0,.462)],.012,.003)
    # Stagger the chevrons on the bumper and tuck the reflector behind them.
    for i in range(0 if b.spec.get('gt3') else 8):
        u = .403+.051*i
        ribbon(dark,lamp,[(u,.383+.007*i),(u+.049,.492+.005*i)],.009,.012)
    ribbon(black,lamp,[(.906,.184),(.886,.358),(.858,.526)],.018,.016)
    ribbon(ruby,lamp,[(.906,.195),(.886,.358),(.858,.516)],.022,.009)


def amg(lamp,span):
    # Both rails and the housing cross the seam at u=1. Keep a broad
    # shoulder, then roll the lower edge up into a short radiused end.
    reach = .296
    lower = curve((.314,.773),(.347,.651),(.591,.655),(1,.687),24)
    upper = curve((.314,.779),(.347,.868),(.591,.855),(1,.835),24)
    rows = [(x,lo,hi) for (x,lo),(_,hi) in zip(lower,upper)]
    rows.extend((1+reach*t,.687+.008*t+.101*t**5,.835-.004*t-.021*t**10)
                for t in steps(0,1,24)[1:])
    housing(lamp,rows)
    guide = (curve((1,.795),(.846,.785),(.559,.817),(.417,.808),48)
             +curve((.417,.808),(.353,.804),(.353,.737),(.417,.729),12)[1:]
             +curve((.417,.729),(.553,.712),(.808,.702),(1,.722),48)[1:])
    depth = .033 if b.spec.get('gt3') else .0286
    # Carry the upper and lower rails separately. The end cap turns back
    # inside the red lens instead of pinching both guides to a single point.
    def flank(u,v):
        return 1+reach*u,v
    path = [flank(t,.795-.003*t) for t in steps(0,.88,20)]
    path += curve(path[-1],flank(.94,.792),flank(.922,.774),flank(.855,.758),10)[1:]
    path += curve(path[-1],flank(.72,.726),flank(.35,.728),flank(0,.722),20)[1:]
    # Sweep a single closed loop, including both corner seams. Use the
    # same cross section on the bumper and wing to avoid a gap in profile.
    loop = guide[:-1]+path[::-1][:-1]
    rails = []
    for i,(u,v) in enumerate(loop):
        a,d = loop[i-1],loop[(i+1)%len(loop)]
        du,dv = d[0]-a[0],(d[1]-a[1])*span
        scale = .0073/hypot(du,dv)
        rails.append([lamp(u+dv*scale*k,v-du*scale*k/span,depth+h)
                      for k,h in [(-1,0),(-.65,.0017),(0,.0024),(.65,.0017),(1,0)]])
    patch(red,rails+[rails[0]])
    # Short clear insert between the rails, with a dark separator.
    ribbon(black,lamp,[(1+.18*t,.758+.002*t) for t in steps(0,1,14)],.025,.017)
    for a,d in ((.014,.077),(.085,.159)):
        panel(nickel,lamp,[(1+t,.749,.766) for t in steps(a,d,6)],.028)
    for i in range(14):
        x = .454+.033*i
        v = .769-.051*(x-.454)-.035*(x-.454)**2
        patch(red,[[lamp(x+k+.009*t,v-.012+.024*t,h) for k,h in
                     ((-.004,.038),(.004,.041),(.012,.038))] for t in (0,.5,1)])
    ribbon(black,lamp,curve((.425,.769),(.586,.765),(.745,.757),(.938,.739),14),.028,.018)
    # Individual prism facets between the two red light guides.
    for i in range(14):
        u = .454+.033*i
        v = .769-.051*(u-.454)-.035*(u-.454)**2
        patch(ruby,[[lamp(u+x,v+y,d) for y,d in [(-.013,.029),(.004,.036),(.013,.03)]]
                    for x in (0,.024)])
    if not b.spec.get('gt3'):
        ribbon(nickel,lamp,curve((.418,.699),(.596,.674),(.74,.68),(.889,.686),20),.027,.004)
    # Vertical air curtain in the bumper, just ahead of the tip surround.
    rows = [(.829,.298,.32),(.876,.279,.526),(.932,.305,.589),(.962,.389,.602)]
    housing(lamp,rows,.018,dark)
    for i in range(3):
        v = .367+i*.058
        ribbon(alloy,lamp,[(.876,v),(.911,v+.012),(.94,v+.027)],.026,.006)


def carrera(c,end):
    # A painted kick behind the engine grille bridges the haunches.
    if b.editions:
        # Thin trailing lip sweeping out of the engine cover. Taper both
        # its projection and height into the tops of the rear wings.
        rows = []
        for u in steps(-.91,.91,48):
            fade = 1-.965*(u/.91)**6
            row = []
            for d,h,reach in [(.115,-.006,0),(.069,.01,.005),(.032,.035,.036),
                              (.014,.053,.068),(.009,.046,.069),(.003,.012,.035),
                              (.001,-.011,-.004)]:
                x,y,z = c.deck(c.z-d,u,h*fade)
                row.append((x,y,z+reach*fade))
            rows.append(row)
        patch(b.paint,rows)
        for i in range(-9,10):
            b.rail(red if abs(i)==1 else black,[c.deck(z,i*.045,.006)
                   for z in steps(2.017,2.192,7)],.008,5)
        return gt911_lights(c)
    patch(b.paint,[[c.deck(c.z-d-.044*u*u,u,h*(1-.95*(u/.854)**6))
                    for d,h in ((.11,-.003),(.092,.016),(.06,.064),
                                (.034,.096),(.022,.089),(.033,.059),(.053,-.005))]
                   for u in steps(-.854,.854,36)])
    # The central light bridge sits above recessed, lettered black trim.
    rows = [(u,.636+.075*ease((abs(u)-.423)/.24),.872-.023*abs(u)**4)
            for u in steps(-1,1,40)]
    housing(end,rows,.015,black)
    xs = steps(-1,1,40)
    patch(ruby,[[end(u,v,.021) for v in (.787,.851)] for u in xs])
    # The light bar is level across the lid even where the rear crown rises.
    height = end(0,.824,.028)[1]
    def bridge(u,v,h):
        x,y,z = end(u,v,h)
        return x,mix(height,y,ease((abs(u)-.75)/.25)),z
    light_pipe(bridge,[(u,.824-.032*ease((abs(u)-.84)/.16))
                       for u in steps(-1,1,120)],.029 if b.spec.get('gt3') else .023,.0073,.91)
    for s in sides if b.spec.get('gt3') else ():
        for i in range(7):
            u = .592+.053*i
            cut = .032*ease((u+.026-.84)/.16)
            # End the prism under the bridge. Its two ends need their
            # own elevations, unlike the constant-height centre guide.
            ribbon(red,end,[(s*u,.759+.012*ease(i/6)-cut),
                            (s*(u+.026),.818-cut)],.032,.0056)
    lettering('P O R S C H E',.07,nickel,lambda u,v:end(u/c.w,.713+v/.63,.025))
    for i in range(-9,10):
        b.rail(red if abs(i)==1 else black,[c.deck(z,i*.045,.011)
               for z in steps(2.017,2.192,5)],.012,5)
    for s in sides:
        def lamp(u,v,h):
            return end(s*u,v,h)
        if b.spec.get('gt3'):
            ribbon(ruby,lamp,curve((.564,.797),(.716,.776),(.852,.754),(.986,.786),18),.027,.009)
        else:
            light_pipe(lamp,curve((.542,.812),(.663,.776),(.871,.77),(.979,.801),24),.0256,.0062)
        if not b.spec.get('gt3'):
            for u in steps(.589,.919,12):
                patch(ruby,[[lamp(u+.012*t+du,.755+.023*t,h) for du,h in
                            ((0,.022),(.007,.027),(.014,.022))] for t in (0,.5,1)])
        for i in range(4):
            u = .674+.063*i
            ribbon(nickel,lamp,[(u,.746),(u+.046,.75)],.023,.007)
        housing(lamp,[(.692,.33,.364),(.764,.313,.387),(.9,.345,.413),(.969,.387,.408)],.017,dark)
        ribbon(ruby,lamp,[(.737,.358),(.821,.368),(.953,.399)],.023,.011)


def lattice(surface,left,right,bottom,top,h,columns,rows):
    """Two sets of vent wires clipped against the four sides of the opening."""
    for slope in sides:
        for start in range(1-rows,columns):
            path = []
            for j in range(max(0,-start),min(rows,columns-start)+1):
                u = mix(left,right,(j+start)/columns)
                v = mix(bottom,top,j/rows if slope>0 else 1-j/rows)
                path.append((u,v))
            ribbon(alloy,surface,path,h,.0022)


def italia(c,lamp,s):
    # Separate extractor grilles below the two red pods leave a painted bridge.
    rows = [(.195,.576,.628),(.277,.535,.669),(.434,.528,.688),(.596,.527,.691),
            (.741,.526,.696),(.835,.533,.698),(.907,.556,.673),(.947,.603,.645)]
    housing(lamp,rows,.018,dark,5)
    lattice(lamp,.28,.89,.559,.661,.028,17,3)
    ribbon(alloy,lamp,[(u,lo+.015) for u,lo,hi in rows],.024,.004)
    round_lamp(c,s,.753,.839,.098,.257)
    # Reverse lamp and rear fog light in the outer diffuser blades.
    housing(lamp,[(.486,.14,.181),(.54,.135,.239),(.712,.144,.248),(.789,.174,.215)],.019,dark)
    strip(ruby,lamp,.542,.751,.195,.027,.024,tilt=.012,n=8)
    strip(nickel,lamp,.556,.626,.19,.016,.027,n=6)


def aventador(lamp):
    # LP 700-4: two deep trapezoidal outlets flank the painted plate recess.
    # The lattice follows the sloping inner jamb and leaves a painted brow.
    housing(lamp,[(.372,.345,.382),(.428,.347,.593),(.577,.339,.642),
                  (.764,.345,.651),(.922,.373,.659),(.956,.399,.595)],.019,dark,6)
    def vent(u,v,h):
        x = mix(.412+.063*v,.924-.016*v,u)
        return lamp(x,mix(.369+.022*u*u,.582+.043*u,v),h)
    lattice(vent,0,1,0,1,.026,13,5)
    ribbon(alloy,lamp,[(.386,.349),(.581,.343),(.764,.35),(.918,.377)],.026,.005)
    housing(lamp,[(.329,.816,.877),(.375,.714,.888),(.519,.704,.887),(.683,.695,.872),
                  (.832,.686,.851),(.923,.711,.824),(.96,.76,.799)],.028,ruby)
    for i in range(3):
        u = .367+.181*i
        v = .797-.012*i
        light_pipe(lamp,rounded([(u,v+.061),(u+.056,v),(u,v-.061)],.22),.0338,.0068,.74)
        light_pipe(lamp,[(u+.05,v),(u+.168,v-.007)],.034,.007,.83)
        for dv in (-.038,.038):
            ribbon(black,lamp,[(u+.064,v+dv),(u+.11,v+dv*.58),(u+.162,v+dv*.51)],.032,.004)
    ribbon(nickel,lamp,[(.418,.717),(.573,.709),(.788,.701)],.034,.005)


def mclaren(lamp):
    # Light blade continues down around the hollow edge of the flying buttress.
    path = (curve((.202,.812),(.447,.812),(.746,.897),(.817,.897),12)
            +curve((.817,.897),(.889,.897),(.941,.823),(.941,.712),10)[1:]
            +curve((.941,.712),(.941,.464),(.679,.39),(.465,.319),14)[1:])
    patch(black,[[lamp(u,v+h,d) for h,d in ((-.033,.017),(-.027,.028),(.023,.028),(.03,.017))]
                 for u,v in path[:13]])
    ribbon(black,lamp,path,.026,.032)
    ribbon(ruby,lamp,path,.031,.021)
    light_pipe(lamp,path,.0335,.0067,.68)
    lattice(lamp,.226,.782,.459,.788,.025,18,9)
    lattice(lamp,.783,.862,.539,.787,.025,3,7)
    # The orange lower haunch sweeps forward into the diffuser tunnel.
    ribbon(b.paint,lamp,[(.526,.288),(.675,.34),(.789,.391),(.874,.458),(.921,.547),
                          (.956,.637)],.025,.016)
    ribbon(alloy,lamp,[(.13,.513),(.257,.435),(.384,.409),(.554,.405),(.664,.423)],.028,.005)


def veyron(c,end):
    for v in steps(.61,.827,5):
        patch(black,[[end(u,v+dy,h) for h,dy in [(.022,-.011),(.034,0),(.035,.009)]]
                     for u in steps(-.362,.362,10)])
        ribbon(alloy,end,[(u,v+.005) for u in steps(-.362,.362,10)],.036,.004)
    strip(black,end,-.094,.094,.732,.091,.041,power=2,n=12)
    lettering('EB',.115,chrome,lambda u,v:end(u,.731+v/.685,.046))
    for s in sides:
        round_lamp(c,s,.504,.752,.074,.136,True)
        round_lamp(c,s,.765,.752,.079,.274)


def supercar_trim(c,end):
    if c.key=='p1':
        rows = [(0,.272,.94),(.3,.267,.938),(.553,.275,.944),(.697,.328,.95),
                (.819,.385,.948),(.905,.474,.904),(.961,.589,.801),(.973,.674,.742)]
    elif c.key=='veyron':
        rows = [(0,.548,.907),(.244,.548,.907),(.453,.545,.913),(.656,.544,.915),
                (.796,.556,.908),(.866,.584,.889),(.924,.636,.843),(.949,.706,.78)]
    else:
        rows = []
    if rows:
        stations = []
        for start,stop in zip(rows,rows[1:]):
            stations.extend(tuple(mix(a,b,t) for a,b in zip(start,stop))
                            for t in steps(0,1,1+int((stop[0]-start[0])/.055))[:-1])
        stations.append(rows[-1])
        panel(dark,end,[(-u,l,h) for u,l,h in stations[:0:-1]]+stations,.016,9)
    if c.key=='veyron':
        veyron(c,end)
    elif c.key=='f458':
        strip(ruby,end,-.283,.283,.932,.018,.013,n=12)
        strip(red,end,-.274,.274,.932,.008,.017,n=12)
        # Small prancing horse on the centre of the painted bridge.
        outline = [(-11,13),(-6,16),(-6,20),(2,14),(4,4),(8,-3),(14,6),(14,-2),(8,-7),
                   (5,-11),(10,-19),(5,-19),(0,-11),(-4,-18),(-9,-18),(-3,-7),(-5,2),
                   (-13,6),(-14,0),(-17,8),(-12,10),(-4,7),(-3,13),(-11,10)]
        piece(chrome,[end(x*.0023,.727+y*.0035,.021) for x,y in outline],[tuple(range(len(outline)))])
    elif c.key=='aventador':
        ribbon(black,end,[(u,.894) for u in steps(-.381,.381,16)],.014,.008)
        lettering('Lamborghini',.052,black,lambda u,v:end(u+.32*v,.768+v/.74,.035))
    else:
        lettering('McLaren',.045,nickel,lambda u,v:end(u+.22*v,.892+v/.67,.027))
    for s in sides:
        def lamp(u,v,h):
            return end(s*u,v,h)
        if c.key=='aventador':
            aventador(lamp)
        elif c.key=='p1':
            mclaren(lamp)
        elif c.key=='f458':
            italia(c,lamp,s)
        if c.key=='aventador':
            strip(ruby,lamp,.78,.919,.296,.009,.017,tilt=.02,n=9)
        elif c.key!='p1':
            strip(ruby,lamp,.702,.938,.39,.014,.017,tilt=.02,n=9)


def coupe_trim(c,end):
    if c.key=='p911':
        carrera(c,end)
    else:
        roundel(c,end)
    for s in sides:
        def lamp(u,v,h):
            if c.key in ('m4','amggt') and u>1:
                # v is relative to the fixed bumper seam. Reusing it on
                # a taller wheel arch would lift the whole lens a second time.
                station = c.z-(u-1)
                y = mix(c.sill,c.fender(c.z),v)
                scale = 1-.41*ease((u-1)/.32)
                x,y,z = c.side(s,station,y,h*.52*scale)
                return x,y,z+h*.23*scale
            x,y,z = end(s*u,v,h)
            # Taper the depth into the quarter extension at the body corner.
            bend = ease((u-.942)/.058)
            return x+s*h*bend*.52,y,z-h*bend*.77
        if c.key=='p911' and not b.editions:
            carrera_return(c,s)
        if c.key=='m4':
            m4(lamp)
        elif c.key=='amggt':
            amg(lamp,c.fender(c.z)-c.sill)
        elif c.key=='gtr':
            # Rear bumper ridge above the extraction slot.
            ribbon(alloy,lamp,[(.291,.402),(.413,.43),(.609,.433),(.754,.43),(.812,.392)],.023,.007)
            round_lamp(c,s,.503,.78,.087,.137,True)
            round_lamp(c,s,.763,.78,.107,.294)
        if c.key=='gtr':
            rows = [(.792,.27,.305),(.854,.237,.49),(.909,.234,.553),(.945,.273,.566),(.96,.327,.543)]
            housing(lamp,rows,.017,dark)
            ribbon(ruby,lamp,[(.829,.302),(.867,.378),(.924,.524)],.025,.012)
            for j in range(3):
                u,v = .857+.017*j,.308+.049*j
                ribbon(alloy,lamp,[(u,v),(u+.059,v+.035)],.023,.005)
        elif c.key=='amggt':
            strip(ruby,lamp,.64,.831,.328,.014,.02,tilt=.037,n=9)


def diffuser_fences(c,end):
    """Cut the tunnels around the exhaust positions and return each fence into the floor."""
    # Lateral ribs (metres), upper edge of the tunnel and outer edge of its opening.
    offsets,height,span = {
        'm4':        ((.083,.211),.201,.298),
        'amggt':     ((.183,.375),.184,.544),
        'p911':      ((.314,),.124,.468),
        'gtr':       ((.131,.318),.219,.483),
        'f458':      ((.219,.388),.151,.477),
        'aventador': ((.235,.408,.568),.21,.714),
        'p1':        ((.128,.338,.504),.282,.661),
        'veyron':    ((.213,.41),.18,.62),
    }[c.key]
    def shoulder(t):
        rise = height*(1-.49*t**6)
        # Leave the underside of the single outlet visible between the tunnels.
        if c.key in ('aventador','veyron'):
            rise -= .096*ease((.35-abs(t))/.16)
        return rise
    rows = []
    # Rounded grooves between the fences. Taper the stamp to zero at
    # the channel perimeter and keep the outlet aperture unchanged.
    stations = steps(-1,1,86)
    for t in stations:
        u = span*t
        top = shoulder(t)
        ridge = .009*(1-t*t)**2*cos(pi*t*(len(offsets)*2+1))**2
        rows.append([end(u,v,h) for v,h in [(.015,.022),(.28*top,.017+ridge),
                     (.48*top,.017+ridge),(.74*top,.018+ridge),(.86*top,.021),
                     (.92*top,.026),(.97*top,.031),(top,.032)]])
    patch(dark,rows)
    # A folded metal lip along the kick of the diffuser, broad on the R35.
    lip = .017 if c.key=='gtr' else .006
    patch(nickel if c.key=='gtr' else alloy,
          [[end(span*t,shoulder(t)+v,h) for v,h in ((0,.032),(lip*.41,.035),(lip,.031),(lip+.006,.013))] for t in stations])
    for s in sides:
        for dx in offsets:
            z = c.z-.016-.19*dx**2
            lean = dx*(.133 if c.key in ('p1','aventador','f458') else .057)
            top = c.sill+shoulder(dx/span)*(c.tail-c.sill)
            bottom = c.sill-.032+.029*(dx/span)**2
            x = s*dx
            # Narrow exposed edge; the leading end of each wall runs under the car.
            def wall(y,t,d):
                return x+s*(d+lean*(y-bottom)/(top-bottom)),y,z+t
            edge = [(top,-.021),(mix(top,bottom,.42),-.005),
                    (bottom+.045,.003),(bottom+.029,.004),
                    (bottom+.013,-.002),(bottom,-.017)]
            b.slab(black,[wall(y,t,0) for y,t in [(top,-.188),*edge,
                   (bottom+.006,-.251)]],(s*.016,0,0),.0025)
            patch(alloy,[[wall(y,t+h,v) for v,h in ((.002,0),(.005,.0025),
                         (.011,.0025),(.014,0))] for y,t in edge])
