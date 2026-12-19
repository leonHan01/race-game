"""Rear lighting and air outlets, in the same axle frame as the body shell."""
from math import cos, sin, pi, tau
import __main__ as b
from __main__ import (patch, piece, steps, mix, ease, black, dark, ruby, red,
                      chrome, nickel, alloy, glass, lettering)
from blender_coachwork import strip
from blender_racers import sides
from blender_sports_front import ribbon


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


def side_return(c,s):
    # Match the height of the lens wrapping over the rear corner.
    reach,low,high,guide = {'m4':(.361,.765,.911,.861),
                            'amggt':(.318,.682,.803,.766),
                            'p911':(.241,.766,.851,.824)}[c.key]
    def section(t,v,h):
        z = c.z-t*reach
        return c.side(s,z,mix(c.sill,c.fender(z),v),h)
    rows = []
    for t in steps(0,1,9):
        h = mix(guide,high+.016,t)
        rows.append((t,h-(guide-low)*(1-.96*t),h+(high-guide)*(1-.96*t)))
    panel(ruby,section,rows,.008)
    patch(red, [[section(t,mix(guide,high+.016,t)+k*.011*(1-.73*t),.012) for k in sides]
                for t,_,_ in rows])
    if c.key!='p911':
        ribbon(black,section,[(t,lo) for t,lo,_ in rows],.009,.004)


def round_lamp(c,s,u,v,r,tilt,inner=False):
    # A circular lens in a rigid lamp carrier. Only the socket follows the
    # curved rear skin. Projecting a circle in bumper UVs stretches it vertically.
    x,y,z = c.bumper(1,s*u,v)
    count = {'veyron':22,'gtr':24}.get(c.key,32)
    angles = steps(0,tau,count)
    reach = .046 if c.key=='f458' else .029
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
    if c.key=='gtr':
        shell(red,[(.906,.013),(.85,.018),(.723,.018),(.685,.012)])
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
        shell(red,[(.88,.015),(.695,.016)])
        shell(nickel,[(.58,.011),(.468,.013)])
        shell(chrome if inner else ruby,[(.466,.013),(.01,.017)])
    # Individual facets on the inside of the luminous annulus.
    n = 16 if c.key in ('veyron','gtr') else 24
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
        blue = b.material("Roundel blue","147ccf",.26,.21)
        for i in range(4):
            patch(chrome if i%2 else blue,[circle(k,.007,i*pi/2,(i+1)*pi/2,4) for k in (.01,.644)])
    elif c.key=='amggt':
        for t in (0,tau/3,2*tau/3):
            piece(chrome,[(x+a*sin(t)+w*cos(t),y+a*cos(t)-w*sin(t),z+h) for a,w,h in
                  [(-.005,-.009,.006),(radius*.93,0,.006),(-.005,.009,.006),(0,0,.015)]],
                  [(0,1,3),(3,1,2)])
    else:
        b.box(alloy,(x,y,z+.006),(.12,.031,.009))
        lettering('NISSAN',.027,chrome,lambda u,v:(u,y+v,z+.012))


def m4(lamp):
    rows = [(.254,.861,.883),(.312,.803,.879),(.421,.731,.864),(.518,.698,.859),
            (.669,.686,.866),(.799,.699,.889),(.901,.743,.913),(.958,.778,.914),
            (.997,.765,.911)]
    housing(lamp,rows)
    # Upper eyebrow and a single folded L, with the clear reversing strip beneath.
    ribbon(red,lamp,[(.292,.849),(.418,.827),(.56,.821),(.713,.827),
                     (.82,.848),(.922,.865),(.994,.861)],.03,.012)
    ribbon(red,lamp,[(.349,.803),(.474,.788),(.543,.745),(.58,.733),
                     (.774,.747),(.852,.778),(.931,.818)],.031,.017)
    ribbon(dark,lamp,[(.522,.798),(.68,.785),(.79,.804),(.89,.836)],.027,.015)
    ribbon(nickel,lamp,[(.53,.797),(.68,.785),(.79,.804),(.879,.833)],.03,.007)
    ribbon(black,lamp,[(.462,.856),(.523,.711)],.033,.003)
    def shut_line(u,v,h):
        return lamp(u,v,h+.032*ease((.421-u)/.115))
    ribbon(black,shut_line,[(.523,.711),(.506,.655),(.495,.611),(.409,.59),(.344,.587),
                            (.285,.582),(.204,.578),(.1,.578),(0,.578)],.015,.0028)


def amg(lamp):
    rows = [(.304,.798,.829),(.326,.746,.86),(.405,.711,.868),(.52,.694,.86),
            (.687,.68,.842),(.844,.67,.82),(.934,.676,.808),(.997,.682,.803)]
    housing(lamp,rows)
    ribbon(red,lamp,[(.97,.767),(.825,.786),(.66,.802),(.491,.813),(.381,.813),
                     (.362,.793),(.387,.768),(.501,.749),(.68,.725),(.84,.711),(.926,.709)],.031,.013)
    ribbon(black,lamp,[(.445,.783),(.6,.769),(.74,.755),(.928,.739)],.028,.016)
    for i in range(3):
        u = .486+.124*i
        v = .779-.094*(u-.486)
        ribbon(nickel,lamp,[(u,v),(u+.099,v-.009)],.031,.006)
    # Vertical air curtain in the bumper, just ahead of the tip surround.
    rows = [(.829,.298,.32),(.876,.279,.526),(.932,.305,.589),(.962,.389,.602)]
    housing(lamp,rows,.018,dark)
    for i in range(3):
        v = .367+i*.058
        ribbon(alloy,lamp,[(.876,v),(.911,v+.012),(.94,v+.027)],.026,.006)


def carrera(c,end):
    # The central light bridge sits above recessed, lettered black trim.
    rows = [(u,.636+.075*ease((abs(u)-.423)/.24),.872-.023*abs(u)**4)
            for u in steps(-1,1,40)]
    housing(end,rows,.015,black)
    xs = steps(-1,1,40)
    patch(ruby,[[end(u,v,.021) for v in (.787,.851)] for u in xs])
    patch(red,[[end(u,v,.025) for v in (.812,.836)] for u in xs])
    lettering('P O R S C H E',.07,nickel,lambda u,v:end(u/c.w,.713+v/.63,.025))
    for i in range(-9,10):
        b.rail(red if abs(i)==1 else black,[c.deck(z,i*.045,.011)
               for z in steps(2.017,2.192,5)],.012,5)
    for s in sides:
        def lamp(u,v,h):
            return end(s*u,v,h)
        ribbon(red,lamp,[(.542,.812),(.651,.786),(.76,.783),(.884,.783),(.979,.801)],.028,.012)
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
    # Deep hexagonal exhaust-air opening with an angular lamp shelf above it.
    rows = [(.014,.563,.903),(.148,.562,.91),(.283,.552,.914),(.41,.547,.918),
            (.583,.55,.908),(.728,.556,.888),(.849,.568,.868),(.927,.59,.849),
            (.988,.683,.745)]
    housing(lamp,rows,.018,dark,6)
    lattice(lamp,.057,.353,.599,.86,.027,7,6)
    lattice(lamp,.354,.915,.601,.689,.027,14,2)
    ribbon(alloy,lamp,[(.05,.592),(.241,.584),(.464,.574),(.719,.578),(.879,.598),
                      (.95,.64)],.027,.004)
    housing(lamp,[(.329,.816,.877),(.375,.714,.888),(.519,.704,.887),(.683,.695,.872),
                  (.832,.686,.851),(.923,.711,.824),(.96,.76,.799)],.028,ruby)
    for i in range(3):
        u = .367+.181*i
        v = .797-.012*i
        ribbon(red,lamp,[(u,v+.061),(u+.056,v),(u,v-.061)],.037,.012)
        ribbon(red,lamp,[(u+.05,v),(u+.168,v-.007)],.038,.013)
    ribbon(nickel,lamp,[(.418,.717),(.573,.709),(.788,.701)],.034,.005)


def mclaren(lamp):
    # Light blade continues down around the hollow edge of the flying buttress.
    path = [(.202,.812),(.345,.821),(.497,.841),(.65,.869),(.762,.89),(.829,.896),
            (.876,.876),(.912,.836),(.934,.783),(.941,.712),(.934,.65),(.911,.579),
            (.877,.514),(.828,.464),(.761,.423),(.667,.386),(.553,.348),(.465,.319)]
    ribbon(black,lamp,path,.026,.032)
    ribbon(ruby,lamp,path,.031,.021)
    ribbon(red,lamp,path,.036,.011)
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
        strip(black,end,-.258,.258,.759,.087,.028,n=12)
        lettering('Lamborghini',.064,nickel,lambda u,v:end(u+.32*v,.76+v/.74,.035))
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
        if c.key!='p1':
            strip(ruby,lamp,.702,.938,.39,.014,.017,tilt=.02,n=9)


def coupe_trim(c,end):
    if c.key=='p911':
        carrera(c,end)
    else:
        roundel(c,end)
    for s in sides:
        def lamp(u,v,h):
            x,y,z = end(s*u,v,h)
            # Taper the depth into the quarter extension at the body corner.
            bend = ease((u-.942)/.058)
            return x+s*h*bend*.52,y,z-h*bend*.77
        if c.key!='gtr':
            side_return(c,s)
        if c.key=='m4':
            m4(lamp)
        elif c.key=='amggt':
            amg(lamp)
        elif c.key=='gtr':
            # Rear bumper ridge above the extraction slot.
            ribbon(alloy,lamp,[(.291,.402),(.413,.43),(.609,.433),(.754,.43),(.812,.392)],.023,.007)
            round_lamp(c,s,.503,.78,.087,.137,True)
            round_lamp(c,s,.763,.78,.107,.294)
        if c.key in ('m4','gtr'):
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
    for t in steps(-1,1,20):
        u = span*t
        top = shoulder(t)
        rows.append([end(u,v,h) for v,h in [(.019,.022),(top-.018,.024),(top,.032)]])
    patch(dark,rows)
    # A folded metal lip along the kick of the diffuser, broad on the R35.
    lip = .017 if c.key=='gtr' else .006
    patch(nickel if c.key=='gtr' else alloy,
          [[end(span*t,shoulder(t)+v,.033) for v in (0,lip)] for t in steps(-1,1,20)])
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
            b.slab(black,[wall(y,t,0) for y,t in [(top,-.188),(top,-.021),
                   (bottom+.033,.004),(bottom,-.017),(bottom+.006,-.251)]],(s*.016,0,0))
            patch(alloy,[[wall(y,t,v) for v in (.003,.013)] for y,t in
                         [(top,-.019),(bottom+.033,.006),(bottom+.002,-.014)]])
