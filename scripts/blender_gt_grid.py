"""Additional GT bodies. Stations use the axle frame of blender_editions."""
from math import cos, sin, pi
import __main__ as b
from __main__ import (patch, steps, mix, black, dark, chrome, nickel, alloy, led,
                      ruby, glass, rail, lettering)
from blender_racers import exhausts, sides
from blender_sports_front import insert, rounded, running_light, optic, ribbon, curve
from blender_sports_rear import lattice, light_pipe, housing
import blender_gt3 as gt
import blender_gt3_rear as rear
import blender_bonnet
from blender_body_sections import SECTIONS

# Nose, corner, belt and deck elevations, windscreen base, peak, hatch,
# side glass end and roof half span. The last three control the rear view too.
profiles = {
    'temerario': (.436,.521,.795,.854,-1.263,.103,1.58,.901,.573),
    'grgt3':     (.552,.656,.847,.905,-.608,.442,1.721,1.097,.581),
    'nsxgt3':    (.471,.587,.797,.881,-1.191,.066,1.574,.895,.59),
    'kz1r':      (.49,.611,.779,.848,-1.079,.072,1.411,.84,.552),
    'exigegt3':  (.411,.521,.713,.822,-1.039,.142,1.628,.819,.538),
    'xkrgt3':    (.563,.648,.85,.888,-.742,.318,1.895,1.232,.612),
    'c7gt3r':    (.433,.57,.774,.87,-.631,.402,1.715,1.084,.549),
    'scg003c':   (.392,.598,.754,.783,-1.135,.034,1.522,.722,.462),
    'venturigt3':(.457,.567,.745,.797,-1.01,.146,1.534,.861,.557),
    'g55gt3':    (.474,.609,.797,.843,-.681,.297,1.511,.967,.545),
    'tlxgt':     (.656,.716,.923,.97,-.967,.247,1.878,1.369,.672),
    'atsvr':     (.667,.747,.935,.977,-.883,.319,1.749,1.249,.643),
    'b6gt3':     (.623,.686,.901,.941,-.796,.344,1.819,1.264,.635),
    'mcgt3':     (.542,.626,.864,.906,-.823,.307,1.939,1.315,.612),
    'slsgt3':    (.594,.675,.834,.847,-.476,.547,1.643,1.125,.576),
    'vipergt3r': (.495,.63,.799,.881,-.548,.484,1.679,1.042,.543),
    'rs01':      (.508,.612,.782,.862,-1.104,.086,1.496,.882,.541),
    'f488gt3':   (.429,.567,.788,.829,-1.157,.096,1.426,.87,.559),
    'morgangt3': (.684,.685,.755,.748,-.231,.433,1.609,1.012,.583),
}

# Wing chord, shoulder relief, crest rise, hood channel centre, section
# setback, upper fascia turn, spoke count, rear emblem and lamp configuration.
styles = {
    'temerario': (.322,.038,.015,.219,.195,.085,10,'TEMERARIO','hex'),
    'grgt3':     (.358,.021,.019,.301,.145,.107,8,'GR GT','bridge'),
    'nsxgt3':    (.297,.043,.017,.218,.232,.12,7,'NSX','bridge'),
    'kz1r':      (.283,.032,.019,.26,.218,.12,16,'ASCARI','pair'),
    'exigegt3':  (.379,.033,.019,.236,.234,.133,12,'LOTUS','pair'),
    'xkrgt3':    (.31,.019,.021,.328,.225,.134,16,'JAGUAR','split'),
    'c7gt3r':    (.32,.028,.022,.199,.248,.102,8,'CORVETTE','quad'),
    'scg003c':   (.371,.061,.048,.39,.264,.147,12,'SCG','blade'),
    'venturigt3':(.236,.027,.013,.17,.154,.086,16,'VENTURI','block'),
    'g55gt3':    (.34,.031,.018,.28,.189,.101,10,'GINETTA','pair'),
    'tlxgt':     (.303,.012,.011,.333,.137,.09,10,'ACURA','blade'),
    'atsvr':     (.324,.014,.01,.284,.12,.064,10,'CADILLAC','fin'),
    'b6gt3':     (.29,.016,.014,.364,.16,.092,18,'ALPINA','blade'),
    'mcgt3':     (.28,.02,.018,.278,.207,.124,12,'MASERATI','wedge'),
    'slsgt3':    (.313,.023,.022,.38,.163,.09,7,'AMG','blade'),
    'vipergt3r': (.299,.031,.03,.327,.23,.134,8,'VIPER','claw'),
    'rs01':      (.348,.057,.026,.264,.167,.082,12,'RENAULT','bridge'),
    'f488gt3':   (.328,.042,.028,.253,.259,.126,8,'FERRARI','halo'),
    'morgangt3': (.436,.065,.022,.174,.155,.078,16,'MORGAN','single'),
}
touring = ('tlxgt','atsvr','b6gt3','mcgt3','xkrgt3')
mid = ('temerario','nsxgt3','kz1r','exigegt3','scg003c','venturigt3','rs01','f488gt3')
wings = {}
for key, profile in profiles.items():
    # Some archived profiles are no longer in the active edition catalogue.
    if key not in b.lineup:
        continue
    spec = b.lineup[key]['spec']
    chord,tuck,rise,channel,sweep,turn,count,name,lamps = styles[key]
    w = spec['bodyWidth']/2
    span = {'morgangt3':.85,'exigegt3':.849}.get(key,w-.034)
    wings[key] = (spec['height']-.107,chord,span)
    gt.sections[key] = (tuck,rise*.54,rise*.91)
    gt.returns[key] = .162 if key in touring else .209
    gt.pods[key] = (.31,.799,rise)
    gt.rear_sections[key] = (.012+rise*.25,sweep*.28,tuck*.52)
    length = .195 if key in mid else .292
    centre = .579 if key in mid else .802
    gt.draws[key] = (centre,length,channel,.165,.027)
    if key not in ('morgangt3','b6gt3','tlxgt'):
        span = .077 if key in ('exigegt3','venturigt3') else .136
        blender_bonnet.ducts[key] = (1 if key in mid else 3,.066,[
            (centre-length,channel-.54*span,channel+.2*span),
            (centre-length*.7,channel-span,channel+.83*span),
            (centre+length*.71,channel-.74*span,channel+span),
            (centre+length,channel-.28*span,channel+.76*span)])
    SECTIONS[key] = (round(spec['roofHeight']*1000)-15,6 if key in touring else 9,
                     round(tuck*520),9 if key in touring else 13,round(rise*430))
    rear.mounts[key] = (-.589,.429)
    rear.diffusers[key] = ((.115,.293,.521,w*.729),.246,.329,sweep*.71,.055)
    if key in mid:
        rear.vents[key] = (.078,.431,4 if key=='exigegt3' else 6,.051)


# Longitudinal height at the centre of the hood and its tangent. The
# prototype leaves a deeper channel between the wheel pods, whereas the
# saloons carry the grille height further back to the base of the screen.
hoods = {
    'temerario': [(-1.81,.561,.318)], 'grgt3':[(-1.77,.73,.197),(-1.23,.794,.084)],
    'nsxgt3':[(-1.81,.626,.254)], 'kz1r':[(-1.574,.694,.171)],
    'exigegt3':[(-1.56,.592,.365)], 'xkrgt3':[(-1.61,.773,.126)],
    'c7gt3r':[(-1.738,.63,.211),(-1.141,.723,.115)],
    'scg003c':[(-1.776,.501,.231)], 'venturigt3':[(-1.613,.621,.232)],
    'g55gt3':[(-1.622,.67,.169)], 'tlxgt':[(-1.594,.86,.137)],
    'atsvr':[(-1.627,.862,.143)], 'b6gt3':[(-1.652,.802,.153)],
    'mcgt3':[(-1.537,.774,.178)], 'slsgt3':[(-1.669,.764,.108),(-.92,.815,.046)],
    'vipergt3r':[(-1.643,.701,.135),(-1.116,.746,.077)],
    'rs01':[(-1.721,.625,.214)], 'f488gt3':[(-1.669,.613,.245)],
    'morgangt3':[(-1.745,.639,.024),(-1.03,.675,.057)]}


def nose_relief(model,x,v):
    # Roll a proud nose into recessed cooling cheeks. Fade before the
    # deck, splitter and outer return so their seams remain continuous.
    radius,depth,level={
        'temerario':(.591,.039,.403),'nsxgt3':(.513,.044,.348),
        'scg003c':(.533,.062,.501),'exigegt3':(.547,.024,.235),
        'rs01':(.509,.05,.493),'morgangt3':(.397,.064,.546),
        'vipergt3r':(.637,.046,.376),'grgt3':(.531,.037,.473),
        'tlxgt':(.576,.03,.514),'c7gt3r':(.673,.035,.322),
        'f488gt3':(.471,.032,.32),'mcgt3':(.583,.026,.396)
    }.get(model,(.527,.021,.386))
    return depth*(1-x**8)*sin(pi*v)**2*b.ease(1-abs(v-level)/.6)*b.ease(1-abs(x-radius)/.325)


def flank(c,s):
    m = c.model
    limit = b.base-c.arch-.061
    def side(z,v,h):
        return c.side(s,z,mix(c.sill,c.fender(z),v),h)
    start = max(-limit,c.side_window[0])
    end = min(limit,c.side_window[2]+.068)
    for z in (start,end):
        rail(dark,[side(z+.035*(1-t),t,.004) for t in steps(.17,.986,16)],.003,4)
    rail(dark,[side(z,.165,.004) for z in steps(start+.03,end+.03,24)],.003,4)
    rail(black,[side(z,.878,.014) for z in steps(end-.171,end-.061,7)],.009,6)
    if m=='tlxgt':
        rail(dark,[side(limit-.064,t,.004) for t in steps(.17,.993,16)],.003,4)
    if m in mid:
        a = {'nsxgt3':.49,'scg003c':.216,'rs01':.019,'exigegt3':.342,
             'venturigt3':.223,'f488gt3':.395}.get(m,.306)
        upper = m=='f488gt3'
        low = .559 if upper else .198
        rows = [(a,low,low+.058),(mix(a,limit,.44),low+.026,.788),
                (limit-.104,low+.14,.882),(limit,low+.265,.857)]
        if m=='exigegt3':
            rows = [(.23,.234,.259),(.373,.267,.582),(.498,.311,.797),
                    (limit-.052,.448,.861),(limit,.547,.821)]
            patch(b.paint,[[side(z,v+t,d) for t,d in
                            ((-.092,.002),(-.04,.027),(-.012,.039),(.009,.022))]
                           for z,v,_ in rows])
        if m=='rs01':
            rows = [(-.331,.763,.862),(.053,.151,.849),(.397,.234,.826),(.537,.528,.757)]
        insert(side,rounded(rows,.32),.019,cuts=8)
        if m in ('kz1r','rs01','scg003c'):
            for j in range(3):
                z=(.49 if m=='rs01' else limit-.11)-j*.045
                ribbon(alloy,side,[(z-.084,.39),(z,.76)],.028,.007)
    elif m=='morgangt3':
        # The Aero's front wing flows down into a long horizontal running
        # board. Its trailing edge meets the rear arch just above the pipe.
        def wing(z):
            return .232+.601*((limit-z)/(2*limit))**2
        def fillet(z):
            return b.ease((z+limit)/.262)*b.ease((.499-z)/.176)
        patch(b.paint,[[side(z,wing(z)+t,(d+.004)*fillet(z)-.004) for t,d in
                        ((-.102,.001),(-.032,.049),(-.009,.061),(.013,.058),
                         (.069,.035),(.157,.009),(.164,.001))]
                       for z in steps(-limit,.499,38)])
        rail(black,[side(z,wing(z)-.032,.056*fillet(z)-.006) for z in steps(-limit,.499,38)],.006,6)
    elif m in ('grgt3','xkrgt3','slsgt3','vipergt3r','g55gt3','c7gt3r','atsvr'):
        low = .153 if m=='g55gt3' else .421
        insert(side,[(-limit,low,.84),(-limit+.131,low+.019,.837),
                     (-limit+.307,low+.179,.773),(-limit+.374,.727,.766)],.018)
        if m in ('slsgt3','xkrgt3'):
            for t in (.68,.749):
                ribbon(nickel,side,[(-limit,t),(-limit+.272,t+.015)],.029,.008)
    patch(black,[[side(z,v,d) for v,d in ((.098,.007),(.046,.058),(.008,.056),(.004,-.088))]
                 for z in steps(-limit,limit,24)])


def oval(surface,x,y,rx,ry,material,depth=.025,shape=2):
    def point(t):
        return (1 if t>0 else -1)*abs(t)**(2/shape)
    def ring(k,h):
        return [surface(x+k*rx*point(cos(t)),y+k*ry*point(sin(t)),h) for t in steps(0,2*pi,40)]
    patch(black,[ring(1.1,.001),ring(1.07,depth),ring(.94,depth)])
    patch(material,[ring(.94,depth),ring(.67,depth-.004),ring(.005,depth-.007)])


# Horizontal runs in rear elevation, with independent start, tangent,
# return and tip. A separate folded panel carries the indicator/reverse lens.
runs = {
    'grgt3': ((0,.806),(.38,.806),(.782,.824),(.961,.794)),
    'nsxgt3': ((0,.811),(.421,.811),(.732,.824),(.934,.88)),
    'scg003c': ((.338,.646),(.524,.651),(.804,.724),(.96,.748)),
    'tlxgt': ((.311,.823),(.58,.852),(.804,.823),(.96,.88)),
    'b6gt3': ((.342,.718),(.559,.715),(.733,.809),(.944,.853)),
    'mcgt3': ((.346,.849),(.535,.863),(.776,.834),(.942,.88)),
    'slsgt3': ((.329,.683),(.491,.68),(.819,.686),(.94,.765)),
    'vipergt3r': ((.358,.831),(.598,.83),(.893,.848),(.952,.759)),
}
returns = {
    'nsxgt3':[(.531,.695),(.726,.703),(.875,.74),(.934,.88)],
    'tlxgt':[(.359,.806),(.506,.709),(.719,.692),(.93,.756)],
    'mcgt3':[(.346,.849),(.562,.621),(.757,.684),(.942,.88)],
    'vipergt3r':[(.358,.831),(.481,.691),(.798,.718),(.952,.759)],
}


def xkr_lamp(c,s,clear):
    # XKR rear and side references: round inboard optic, diagonal hatch
    # joint and a two-tone lens that continues forward along the quarter.
    def surface(u,y,h):
        if u<=1:
            span = c.fender(c.z)-c.sill
            v = (y-c.sill)/span
            # Compensate for the rolled upper edge of the bumper.
            for _ in range(2):
                v += (y-c.bumper(1,s*u,v)[1])/span
            x,_,z = c.bumper(1,s*u,v)
        else:
            x,_,z = c.side(s,c.z-2.25*(u-1),y)
        angle = 1.27*b.ease((u-.48)/.61)
        return x+s*h*sin(angle),y,z+h*cos(angle)

    def bounds(u):
        t = max(0,(u-.55)/.59)
        lo = .686-.017*t
        hi = .85-.026*t-.149*t**3
        if u<.46:
            half = .082*(1-((u-.46)/.092)**2)**.5
            lo,hi = .768-half,.768+half
        return lo,hi

    def lens(u,v,h):
        lo,hi = bounds(u)
        # Rake only the hatch cut. Keep the outer point and inner circle fixed.
        rake = .078*b.ease((u-.468)/.08)*b.ease((.925-u)/.375)
        return surface(u+rake*v,mix(lo,hi,v),h)

    inner = [.46-.092*cos(a) for a in steps(.065,pi/2,12)]+[.485,.51,.53,.545]
    outer = steps(.555,1,56)+steps(1,1.14,16)[1:]
    stations = inner+outer
    # Fold both lips into the paint and cap the two short ends.
    rim = [(0,-.003),(0,.008),(.045,.013),(.955,.013),(1,.008),(1,-.003)]
    patch(black,[[lens(u,v,h) for v,h in rim] for u in stations])
    for u in (stations[0],stations[-1]):
        patch(black,[[lens(u,v,h) for h in (-.003,.013)] for v in (0,1)])
    patch(ruby,[[lens(u,v,h) for v,h in ((.045,.013),(.5,.017),(.955,.013))]
                for u in inner])

    # The white reflector narrows faster than the red lower chamber.
    # Both rows share the same convex cover and wrap around the body seam.
    rows = []
    for i,u in enumerate(outer):
        lo,hi = bounds(u)
        # Keep the colour break nearly level until the two bands converge.
        split = (.762-.021*(u-.55)-lo)/(hi-lo)
        split = min(split,.88)-max(0,.12-abs(.88-split))**2/.48
        flute = .0012*(i%2)*b.ease((.98-u)/.14)
        rows.append([lens(u,v,h) for v,h in (
            (.045,.013),(.107,.016),(.5*split,.018),(split-.024,.017),
            (split,.016),(split+.02,.017),(.5*split+.4875,.016+flute),(.955,.013))])
    for mat,a,d in ((ruby,0,1),(b.red,1,3),(ruby,3,4),(nickel,4,5),(clear,5,7)):
        patch(mat,[row[a:d+1] for row in rows])

    # Concentric brake ring, polished retaining lip and dished clear centre.
    def ring(r,h):
        return [surface(.46+1.08*r*cos(a),.768+r*sin(a),h) for a in steps(0,2*pi,48)]
    patch(ruby,[ring(.075,.012),ring(.072,.022)])
    patch(b.red,[ring(.072,.022),ring(.065,.025),ring(.058,.023)])
    patch(nickel,[ring(.058,.023),ring(.054,.022),ring(.051,.025)])
    patch(clear,[ring(.051,.025),ring(.044,.028),ring(.026,.022),ring(.011,.024)])
    b.piece(clear,ring(.011,.024)[:-1],[range(48)])


def rear_cluster(m,kind,lamp):
    if m in runs:
        path=curve(*runs[m],36)
        if m in ('grgt3','scg003c'):
            housing(lamp,[(u,v-.058,v+.054) for u,v in path],.022,glass)
            for x in steps(.66,.909,6):
                ribbon(ruby,lamp,[(x-.013,.769),(x,.843)] if m=='grgt3' else
                       [(x-.009,.637+.29*(x-.66)),(x,.72+.29*(x-.66))],.031,.006)
        elif m=='slsgt3':
            housing(lamp,rounded([(.302,.68,.706),(.405,.633,.799),(.751,.634,.874),
                                   (.906,.67,.853),(.973,.761,.811)]))
            ribbon(nickel,lamp,curve((.425,.755),(.58,.78),(.746,.809),(.9,.786),18),.03,.012)
        elif m=='b6gt3':
            housing(lamp,rounded([(.318,.71,.74),(.47,.652,.769),(.857,.631,.927),(.968,.671,.866)]))
            for j in range(11):
                u=.532+.035*j
                ribbon(ruby,lamp,[(u,.681),(u-.008,.74+j*.011)],.032,.009)
            light_pipe(lamp,curve((.489,.696),(.68,.677),(.814,.707),(.93,.72),22),.035,.006)
        else:
            lower=returns[m]
            if m=='nsxgt3':
                housing(lamp,[(u,v-.04-.131*b.ease((u-.487)/.115),v+.052) for u,v in path],.022,glass)
            else:
                housing(lamp,rounded([(lower[0][0]-.012,lower[0][1]-.05,lower[0][1]+.049),
                        (lower[1][0],lower[1][1]-.042,.89),(lower[2][0],lower[2][1]-.046,.9),
                        (.971,lower[-1][1]-.06,lower[-1][1]+.059)]),.021,glass if m=='vipergt3r' else ruby)
            light_pipe(lamp,rounded(lower,.34),.036,.009)
            ribbon(nickel,lamp,curve((.581,.763),(.718,.755),(.798,.786),(.859,.795),18),.031,.011)
        light_pipe(lamp,path,.036,.009 if m!='slsgt3' else .014,.95)
    elif m=='rs01':
        housing(lamp,rounded([(0,.76,.88),(.315,.747,.879),(.585,.573,.883),
                                (.896,.605,.89),(.966,.632,.888)]),.022,glass)
        light_pipe(lamp,rounded([(.097,.819),(.331,.815),(.623,.646),(.917,.674),(.929,.823)],.31),.036,.012)
        ribbon(nickel,lamp,[(.603,.784),(.822,.784),(.873,.811)],.032,.014)
    elif m=='venturigt3':
        insert(lamp,[(.491,.641,.86),(.921,.642,.861)],.024,centre=glass)
        for j,mat in enumerate((nickel,ruby,ruby,ruby,b.amber)):
            u=.511+.079*j
            insert(lamp,[(u,.659,.839),(u+.076,.659,.839)],.031,centre=mat)
        for y in (.696,.759):
            light_pipe(lamp,[(.595,y),(.817,y)],.04,.009)
    elif kind in ('pair','halo','single'):
        if m in ('exigegt3','f488gt3'):
            # Follow the rear tumblehome all the way to the outer ring.
            # A single chord across the panel disappears into the quarter.
            housing(lamp,[(u,.602+.068*u**12,.907-.063*u**14)
                          for u in steps(0,.967,32)],.016,dark,7)
        rings={'morgangt3':[(.533,.078)],'f488gt3':[(.735,.129)],
               'exigegt3':[(.587,.094),(.814,.094)],'kz1r':[(.51,.096),(.771,.096)],
               'g55gt3':[(.512,.096),(.769,.096)]}
        for x,r in rings[m]:
            y=.593 if m=='morgangt3' else .768
            ratio=lamp(1,y,0)[0]/(lamp(.5,1,0)[1]-lamp(.5,0,0)[1])
            h=r*abs(ratio)
            oval(lamp,x,y,r,h,ruby,.028)
            oval(lamp,x,y,r*.48,h*.48,glass if kind=='halo' else nickel,.032)
            if m=='kz1r' and x>.7:
                oval(lamp,x,y,r*.64,h*.64,nickel,.037)
            elif kind!='halo':
                oval(lamp,x,y,r*.33,h*.33,ruby,.036)
            path=[(x+r*.76*cos(a),y+h*.76*sin(a)) for a in steps(0,2*pi,44)]
            light_pipe(lamp,path[:-1]+path[:1],.04,.012 if kind=='halo' else .009)
        if m=='morgangt3':
            oval(lamp,.823,.684,.047,.218,nickel,.019,3)
            insert(lamp,[(.129,.551,.599),(.302,.557,.605)],.015)
    elif kind in ('hex','quad'):
        for x in ((.501,.781) if kind=='quad' else (.69,)):
            w=.121 if kind=='quad' else .207
            oval(lamp,x,.768,w,.113,glass,.022,4)
            contour=[(-.97,0),(-.72,1),(.72,1),(.97,0),(.72,-1),(-.72,-1),(-.97,0)] if kind=='hex' else [
                (-.93,.8),(.61,.95),(.96,.53),(.91,-.8),(-.55,-.81),(-.93,.8)]
            path=[(x+w*u,.768+.081*v) for u,v in contour]
            light_pipe(lamp,rounded(path,.24),.036,.009)
            if kind=='quad':
                for j in range(4):
                    u=x-.063+.042*j
                    ribbon(ruby,lamp,[(u,.741),(u+.011,.801)],.028,.012)
        if kind=='quad':
            insert(lamp,[(.602,.462,.516),(.885,.459,.518)],.024,centre=nickel)
    elif kind=='fin':
        housing(lamp,[(.744,.647,.86),(.821,.365,.962),(.942,.528,.961)],.026)
        for x in (.833,.881):
            light_pipe(lamp,[(x-.013,.53),(x,.9)],.037,.012)
        for v in steps(.58,.876,6):
            ribbon(nickel,lamp,[(.844,v),(.865,v+.009)],.034,.006)
    else:
        raise ValueError(m)


def tail(c,back):
    m=c.model
    name,kind=styles[m][-2:]
    # Keep the painted rear panel visible between the lamps and floor.
    heights={'morgangt3':.285,'slsgt3':.314,'c7gt3r':.396,'temerario':.659,
             'exigegt3':.376,'scg003c':.564,'rs01':.451,'g55gt3':.415,
             'venturigt3':.498,'f488gt3':.639,'grgt3':.489,'nsxgt3':.523}
    h=heights.get(m,.59 if m in mid else .382)
    w=.937 if m in mid or m=='g55gt3' else .777
    insert(back,gt.reflected([(0,.144,h),(.6*w,.179,h-.017),
                  (.863*w,.209,h+.006),(w,.259,h+.019)]),.016,cuts=8)
    lattice(back,-.714*w,.714*w,.224,h-.04,.02,28,5 if h>.45 else 2)
    level=.665 if m in ('grgt3','nsxgt3','rs01','scg003c') else .732
    if m=='g55gt3':
        insert(back,gt.reflected([(0,.649,.893),(.234,.666,.894),(.319,.851,.886)]),.016)
    if m=='temerario':
        # High twin pipes between the hexagons, on a single inset panel.
        insert(back,gt.reflected([(0,.592,.91),(.371,.611,.899),(.629,.718,.876)]),.015)
        level=.939
    lettering(name,.049 if len(name)<8 else .038,nickel if m in mid or m in ('g55gt3','atsvr','xkrgt3','morgangt3') else black,
              lambda x,y:back(x,level+1.19*y,.026),2,.0008)
    if kind=='split':
        clear = b.material('XKR clear lens','e6e6df',.28,.18)
    for s in sides:
        def lamp(u,v,d):
            return back(s*u,v,d)
        if kind=='split':
            xkr_lamp(c,s,clear)
        else:
            rear_cluster(m,kind,lamp)
        if m in ('grgt3','mcgt3','slsgt3','atsvr','g55gt3'):
            insert(lamp,[(.707,.525,.565),(.804,.202,.603),(.945,.194,.593),(.963,.47,.565)],.021)
            for i in range(3):
                u=.807+.047*i
                ribbon(alloy,lamp,[(u,.257),(u+.01,.547)],.026,.005)
        if m in ('scg003c','temerario','f488gt3'):
            insert(lamp,[(.628,.404,.575),(.854,.249,.586),(.934,.315,.54)],.024)
            lattice(lamp,.727,.897,.419,.541,.027,6,3)
    if 'sideExhaust' not in b.spec:
        exhausts(radius=.059)


def grille(m,face):
    if m in ('xkrgt3','mcgt3','slsgt3','morgangt3'):
        x,y,h,n = {'xkrgt3':(.394,.646,.156,2),'mcgt3':(.488,.488,.298,2.6),
                   'slsgt3':(.447,.58,.238,3.4),'morgangt3':(.19,.539,.454,2.5)}[m]
        oval(face,0,y,x,h,dark,.026,n)
        if m=='morgangt3':
            # Upright grille with a rolled horseshoe and recessed crossbar.
            rail(nickel,[face(x*cos(t),y+h*sin(t),.035) for t in steps(0,pi,32)],.009,6)
            for side in sides:
                rail(nickel,[face(side*x,v,.035) for v in steps(.17,y,9)],.008,6)
            for v in (.423,.741):
                ribbon(black,face,[(u,v) for u in steps(-.167,.167,12)],.038,.019)
        if n==2:
            rail(nickel,[face(x*.984*cos(t),y+h*.97*sin(t),.032) for t in steps(0,2*pi,56)],.005,6)
        for u in steps(-.89,.89,19):
            dy=h*(1-abs(u)**n)**(1/n)*.91
            ribbon(alloy if m=='mcgt3' else black,face,[(x*u,y+dy*t) for t in steps(-1,1,8)],.029,.006)
        if m=='slsgt3':
            ribbon(nickel,face,[(u,y) for u in steps(-x,x,30)],.039,.028)
            oval(face,0,y,.115,.196,dark,.044)
            rail(chrome,[face(.11*cos(t),y+.19*sin(t),.051) for t in steps(0,2*pi,38)],.009,6)
            for j in range(3):
                a=j*2*pi/3
                ribbon(chrome,face,[(0,y),(.107*sin(a),y+.184*cos(a))],.053,.012)
        elif m=='mcgt3':
            for j in (-1,0,1):
                ribbon(chrome,face,[(0,.324),(0,.53),(.05*j,.608+.033*(j==0))],.047,.009)
        if m in ('mcgt3','morgangt3'):
            return
    if m in ('tlxgt','atsvr','nsxgt3','rs01'):
        # The ATS has a deep pentagonal mesh. The TLX beak sits above a
        # smaller shield and the NSX carries a much flatter centre bridge.
        rows={
            'tlxgt':[(0,.463,.889),(.212,.543,.881),(.336,.627,.889),(.394,.814,.906)],
            'atsvr':[(0,.483,.868),(.272,.561,.899),(.397,.639,.911),(.476,.828,.901)],
            'nsxgt3':[(0,.437,.709),(.162,.455,.728),(.31,.579,.761),(.414,.762,.804)],
            'rs01':[(0,.334,.788),(.164,.366,.764),(.302,.556,.768),(.481,.632,.825)]}[m]
        insert(face,gt.reflected(rows),.024,black if m in ('nsxgt3','rs01') else nickel,cuts=9)
        lattice(face,-.215,.215,.584 if m!='rs01' else .472,.696 if m=='nsxgt3' else .749,.027,14,4)
        if m=='rs01':
            for r,mat in ((1.32,black),(1,chrome)):
                rail(mat,[face(r*u,.725+r*v,.046) for u,v in
                          [(0,.199),(.073,0),(0,-.199),(-.073,0),(0,.199)]],.021,8)
            for s in sides:
                ribbon(alloy,face,[(0,.311),(.207*s,.331),(.372*s,.561),(.586*s,.598)],.032,.029)
        elif m=='atsvr':
            insert(face,gt.reflected([(0,.623,.788),(.077,.677,.789),(.09,.773,.794)]),.037,chrome)
            for i,mat in enumerate((gt.tyre_gold,ruby,nickel)):
                ribbon(mat,face,[(-.058,.761-.03*i),(.058,.761-.03*i)],.044,.011)
        else:
            y=.663 if m=='nsxgt3' else .758
            ribbon(chrome,face,[(u,y+.108*abs(u)/.39) for u in steps(-.39,.39,24)],.032,.018 if m=='nsxgt3' else .037)
            if m=='tlxgt':
                oval(face,0,y,.055,.092,dark,.043)
                ribbon(nickel,face,[(-.031,.707),(0,.824),(.031,.707)],.048,.006)
    w,hi={'grgt3':(.478,.704),'scg003c':(.523,.67),'temerario':(.433,.658),
          'exigegt3':(.353,.491),'xkrgt3':(.463,.391),'slsgt3':(.532,.284),
          'nsxgt3':(.598,.459),'vipergt3r':(.619,.555),'c7gt3r':(.663,.576),
          'b6gt3':(.381,.417),'venturigt3':(.401,.431),'f488gt3':(.845,.46)}.get(m,(.491,.432))
    throats={
        'temerario':[(0,.036,.59),(.284,.042,.589),(.359,.201,.61),(.471,.289,.592)],
        'grgt3':[(0,.061,.714),(.39,.057,.701),(.474,.14,.68),(.509,.182,.507)],
        'nsxgt3':[(0,.064,.418),(.269,.094,.434),(.413,.203,.517),(.558,.466,.607)],
        'rs01':[(0,.032,.282),(.291,.061,.263),(.383,.079,.106)],
        'f488gt3':[(0,.117,.458),(.314,.091,.44),(.668,.102,.466),(.84,.261,.423),(.88,.331,.371)],
        'exigegt3':[(0,.028,.643),(.358,.038,.644),(.451,.224,.641),(.473,.494,.608)],
        'g55gt3':[(0,.071,.469),(.356,.067,.474),(.406,.089,.342)],
        'kz1r':[(0,.173,.431),(.216,.175,.438),(.279,.244,.346)],
        'venturigt3':[(0,.047,.439),(.323,.046,.437),(.419,.097,.181)],
        'vipergt3r':[(0,.072,.596),(.437,.096,.59),(.535,.111,.472),(.617,.175,.267)],
        'c7gt3r':[(0,.12,.567),(.523,.096,.571),(.636,.23,.552),(.68,.311,.42)],
        'atsvr':[(0,.047,.44),(.389,.056,.473),(.494,.07,.193)],
        'b6gt3':[(0,.051,.463),(.322,.07,.479),(.352,.097,.427)],
        'slsgt3':[(0,.052,.278),(.446,.061,.259),(.554,.084,.114)]}
    rows=throats.get(m,[(0,.064,hi),(.82*w,.081,hi-.012),(w,.119,hi-.129)])
    insert(face,gt.reflected(rounded(rows,.16)),.023,cuts=8)
    span=rows[1][0]*.951
    lattice(face,-span,span,.14,min(rows[0][2],rows[1][2])-.035,.027,max(8,int(span*46)),5)
    if m in ('temerario','grgt3','nsxgt3','f488gt3','scg003c','vipergt3r','c7gt3r'):
        for s in sides:
            x={'temerario':.314,'grgt3':.382,'nsxgt3':.243,'f488gt3':.438,
               'scg003c':.252,'vipergt3r':.324,'c7gt3r':.507}[m]
            top=rows[0][2]
            patch(black,[[face(s*(x+.044*t+dx),mix(.109,top,t),d) for dx,d in
                          ((-.016,.015),(-.011,.041),(.007,.044),(.017,.019))]
                         for t in steps(0,1,9)])
            if m in ('grgt3','vipergt3r'):
                ribbon(nickel,face,[(s*u,.116+.007*u) for u in steps(.061,x,11)],.046,.006)
    if m=='b6gt3':
        for s in sides:
            def kidney(u,v,h):
                return face(s*u,v,h)
            insert(kidney,rounded([(.018,.661,.819),(.055,.537,.848),(.27,.551,.858),(.356,.737,.82)]),.027,chrome)
            for i in range(7):
                u=.052+.035*i
                ribbon(alloy,kidney,[(u,.58),(u+.019,.811)],.032,.009)
    if m in ('vipergt3r','grgt3','scg003c'):
        ribbon(black,face,[(0,.081),(0,hi)],.043,.021)
        if m!='scg003c':
            ribbon(alloy,face,[(u,.338) for u in steps(-w,w,28)],.037,.007)


def nose(c,face):
    m=c.model
    grille(m,face)
    if m=='g55gt3':
        def scoop(z,u,h):
            return c.deck(c.f+z,u,h)
        insert(scoop,[(.318,-.035,.035),(.517,-.122,.122),(.586,-.129,.129)],.018)
        patch(black,[[scoop(z,u,h) for z,h in ((.558,.016),(.571,.054),(.619,.003))]
                     for u in steps(-.136,.136,12)])
    elif m=='exigegt3':
        for s in sides:
            ribbon(black,face,[(s*.21,.097),(s*.174,.591)],.032,.012)
            # Ducts turn up to follow the outer corners of the splitter.
            insert(lambda u,v,h:face(s*u,v,h),
                   [(.546,.123,.216),(.642,.068,.455),(.849,.091,.622),(.901,.162,.586)],.026)
    # Long lenses wrap onto the bonnet. Slim transverse clusters remain on
    # the upper bumper, with individually spaced optics and a light pipe.
    swept={'f488gt3':(.467,.817,.653),'kz1r':(.432,.766,.415),
           'exigegt3':(.486,.769,.368),'venturigt3':(.518,.754,.307),
           'c7gt3r':(.429,.839,.561),'g55gt3':(.469,.786,.416),
           'vipergt3r':(.472,.812,.411),'scg003c':(.627,.834,.462)}
    for s in sides:
        def lens(u,v,h):
            return face(s*u,v,h)
        if m in swept:
            x,y,length=swept[m]
            def hood(z,u,h):
                return c.deck(c.f+z,s*u,h)
            w={'c7gt3r':.084,'f488gt3':.084,'exigegt3':.158,
               'kz1r':.162,'venturigt3':.158,'g55gt3':.147}.get(m,.136)
            insert(hood,[(.014,x,x+.049),(.137,x+.02,x+w*1.82),
                         (length*.81,y-w,y+w), (length,y-.021,y+.053)],.015,centre=glass)
            path=curve((.038,x+.037),(.164,x+.029),(length*.75,y-w),(length-.048,y-.047),20)
            running_light(hood,path,.028,.009)
            # A bright inner bezel and individual projector cups follow
            # the lens instead of projecting a flat line across the hood.
            rim=curve((.052,x+.075),(.18,x+1.77*w),(length*.74,y+w),(length-.017,y+.039),19)
            ribbon(nickel,hood,rim,.025,.004)
            for t,r in ((.406,.03),(.617,.042),(.815,.029)):
                optic(hood,length*t,mix(x+.074,y,t),r,1.018,.23,.032,16)
            if m in ('c7gt3r','f488gt3','vipergt3r'):
                for t in steps(.278,.71,6):
                    u=mix(x+.034,y-w,t)
                    b.tube(led,hood(length*t,u,.023),hood(length*t,u,.032),.007,8)
            if m=='scg003c':
                # Shark mouth between the centre inlet and the vertical lamp.
                ink=rear.vermilion
                insert(lens,[(.504,.473,.557),(.558,.372,.612),(.708,.489,.51)],.031,ink,ink)
                for i in range(5):
                    u=.529+.03*i
                    h=.076-i*.012
                    for d in (-1,1):
                        patch(b.white,[[lens(u+t*k,.5+d*v,.039) for t in (-1,1)]
                                       for k,v in ((.014,h),(.001,h*.21))])
                oval(lens,.752,.553,.115,.392,glass)
                for v in (.369,.585,.811):
                    optic(lens,.752,v,.043)
        elif m=='morgangt3':
            oval(lens,.548,.818,.145,.206,glass)
            optic(lens,.548,.818,.095,.41,.29,.041,24)
            running_light(lens,[(.548+.121*cos(t),.818+.18*sin(t)) for t in steps(.03,2*pi,36)],.04,.008)
            # Shadow gap between the cycle wing and the headlamp nacelle.
            ribbon(black,lens,[(.739+.025*t,.08+.883*t) for t in steps(0,1,38)],.034,.012)
        elif m=='atsvr':
            insert(lens,[(.506,.416,.524),(.691,.414,.884),(.816,.487,.987),(.882,.753,.982)],.02,centre=glass)
            for i in range(3):
                optic(lens,.653+i*.054,.552+.142*i,.041)
            running_light(lens,[(.782,.473),(.858,.95)],.037,.009)
        else:
            inner,low,rise,width,num={
                'temerario':(.31,.777,.121,.091,2),'grgt3':(.374,.719,.16,.106,4),
                'nsxgt3':(.357,.683,.163,.153,7),'xkrgt3':(.483,.537,.148,.254,2),
                'mcgt3':(.514,.638,.121,.219,3),'slsgt3':(.542,.579,.197,.213,2),
                'rs01':(.387,.649,.062,.192,3),'b6gt3':(.416,.579,.097,.204,2),
                'tlxgt':(.411,.676,.094,.147,5)}[m]
            rows=[(inner,low+.022,low+.064),(inner+.093,low,low+width),
                  (.796,low+rise*.46,low+rise+width*.844),(.971,low+rise+.049,low+rise+width)]
            insert(lens,rows,.019,centre=glass)
            running_light(lens,curve((inner+.042,low+.032),(.664,low+.015),
                (.846,low+.5*rise),(.942,low+rise+.052),21),.032,.009)
            for t in steps(.23,.81,num-1):
                optic(lens,mix(inner,.94,t),low+width*.61+rise*t*t,min(.044,width*.189))
            if m in ('xkrgt3','b6gt3','mcgt3','slsgt3'):
                for t in (.298,.608):
                    x=mix(inner,.94,t)
                    y=low+width*.583+rise*t*t
                    rail(nickel,[lens(x+.053*cos(a),y+.083*sin(a),.032) for a in steps(.1,2*pi,23)],.004,5)
            if m in ('tlxgt','nsxgt3','grgt3'):
                # Individually framed jewel modules under the eyebrow.
                for t in steps(.23,.81,num-1):
                    x=mix(inner,.94,t)
                    y=low+width*.61+rise*t*t
                    ribbon(nickel,lens,[(x-.033,y+.038),(x+.03,y+.048)],.031,.005)
            if m=='rs01':
                running_light(lens,rounded([(.456,.274),(.816,.298),(.917,.714)]),.049,.012)
        if m=='kz1r':
            oval(lens,.467,.337,.071,.129,glass)
            optic(lens,.467,.337,.047,.24,.18,.038,16)
            insert(lens,[(0,.081,.152),(.613,.091,.168),(.757,.124,.166)],.019)
            ribbon(alloy,lens,[(.289,.093),(.296,.174)],.023,.009)
        elif m=='g55gt3':
            oval(lens,.568,.314,.063,.119,dark)
            insert(lens,[(.736,.48,.506),(.842,.072,.501),(.933,.062,.562),(.982,.514,.641)],.021)
            patch(black,[[lens(.812+.176*t,.486+.181*t*t+dy,d)
                          for dy,d in ((.008,.008),(.002,.081),(-.014,.083))]
                         for t in steps(0,1,12)])
            b.tube(alloy,lens(.912,.066,.061),lens(.912,.54,.069),.005,8)
        elif m=='exigegt3':
            oval(lens,.651,.218,.095,.073,dark,.018)
        elif m=='venturigt3':
            oval(lens,.572,.261,.061,.113,dark)
        elif m not in ('morgangt3','scg003c','f488gt3','c7gt3r'):
            openings={
                'temerario':[(.391,.256,.53),(.581,.115,.631),(.772,.128,.638),(.839,.339,.502)],
                'grgt3':[(.522,.437,.534),(.604,.139,.564),(.853,.154,.569),(.928,.278,.441)],
                'nsxgt3':[(.428,.115,.169),(.582,.149,.429),(.856,.194,.572),(.917,.47,.551)],
                'tlxgt':[(.485,.135,.301),(.59,.107,.443),(.841,.107,.44),(.937,.163,.264)],
                'atsvr':[(.601,.091,.188),(.768,.087,.352),(.927,.191,.396),(.943,.243,.337)],
                'b6gt3':[(.406,.086,.419),(.606,.086,.398),(.673,.117,.363)],
                'rs01':[(.364,.15,.338),(.508,.162,.586),(.896,.195,.636),(.956,.447,.629)],
                'slsgt3':[(.598,.337,.496),(.787,.337,.497),(.832,.358,.479)],
                'vipergt3r':[(.599,.157,.278),(.699,.098,.556),(.864,.139,.584),(.955,.322,.49)],
                'mcgt3':[(.59,.308,.413),(.793,.338,.439),(.872,.439,.485)],
                'xkrgt3':[(.576,.363,.427),(.673,.139,.441),(.812,.182,.449),(.863,.383,.44)]}
            insert(lens,rounded(openings[m],.17),.023)
            if m=='grgt3':
                for u in (.681,.794):
                    oval(lens,u,.342,.053,.11,glass,.03,4)
                    for dx in (-.021,.021):
                        for dy in (-.043,.043):
                            optic(lens,u+dx,.342+dy,.017,.14,.16,.039)
            elif m in ('vipergt3r','nsxgt3'):
                optic(lens,.789 if m=='vipergt3r' else .705,.331,.074 if m=='vipergt3r' else .038,.148,.206,.04)
            elif m=='tlxgt':
                # Orange cooling inlet surround, using the same swatch as
                # the mirror caps. The circular duct remains recessed.
                layer=gt.print_layer()
                rim=patch(b.paint,[[lens(u,mix(lo,hi,t),.029) for t in steps(0,1,5)]
                                  for u,lo,hi in rounded(openings[m],.17)])
                for vertex in rim:
                    vertex[layer]=(1518,1600,1)
                oval(lens,.772,.265,.077,.119,dark,.035)
            elif m=='mcgt3':
                ribbon(chrome,lens,[(.606,.345),(.763,.366),(.862,.445)],.03,.005)
            if m not in ('mcgt3','b6gt3','grgt3'):
                for v in ((.186,.382) if m=='temerario' else (.102,.216)):
                    patch(black,[[lens(.748+.244*t,v+.136*t*t+h,d) for h,d in
                                  ((.016,.008),(.008,.062),(-.009,.069))]
                                 for t in steps(0,1,12)])
