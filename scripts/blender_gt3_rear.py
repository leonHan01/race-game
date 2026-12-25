"""Rear screen, deck and bumper details for the competition shells only."""
from math import sin, cos, pi, sqrt
import __main__ as b
from __main__ import (mix, steps, ease, patch, black, dark, alloy, nickel,
                      lettering)
from blender_racers import sides
from blender_sports_front import curve, ribbon, insert
from blender_sports_wheels import roundel_blue
from blender_coachwork import strip


# Usable cooling aperture at each transverse station, inside the rolled lip.
# Keep the lamp recess and bumper beam clear. Interpolate the mask rather
# than stretching the hexagons to fit the taper at the two ends.
screens = {
    'r8lms': [(0,.329,.614),(.647,.319,.602),(.887,.368,.573),(.932,.502,.532)],
    'hevo2': [(0,.405,.637),(.51,.401,.647),(.739,.34,.628),(.923,.561,.634)],
    'f296': [(0,.505,.709),(.561,.472,.769),(.838,.553,.762),(.924,.707,.772)],
    'm720gt3': [(0,.522,.689),(.351,.496,.692),(.606,.458,.661),(.812,.492,.654),(.917,.648,.723)],
    'z06gt3': [(0,.304,.498),(.465,.218,.467),(.727,.247,.505),(.918,.457,.551)],
    'rcfgt3': [(0,.157,.288),(.41,.176,.294),(.723,.149,.436),(.884,.244,.523)],
    'vantagegt3': [(0,.178,.428),(.428,.17,.388),(.756,.253,.377),(.884,.433,.47)],
    'z4gt3': [(0,.145,.313),(.416,.127,.299),(.794,.153,.39),(.888,.235,.313)]
}


screen_metal = b.material('Outlet mesh','373e43',.38,.62)


def honeycomb(m,back,rows=None,pitch=None):
    rows = rows or screens[m]
    pitch = pitch or (.036 if m in ('f296','r8lms','hevo2','m720gt3') else .033)
    # Convert physical spacing into local bumper coordinates. Offset alternate
    # rows by half a cell. Shared edges have half a web on either side.
    dx = pitch/back(1,.4,0)[0]
    dy = pitch/(back(0,.8,0)[1]-back(0,.2,0)[1])*.6/sqrt(3)
    corners = [(0,1),(.5,.5),(.5,-.5),(0,-1),(-.5,-.5),(-.5,.5),(0,1)]
    n = int(rows[-1][0]/dx)
    for i in range(-2*n,2*n+1):
        u = .5*i*dx
        for (a,l,h),(z,r,t) in zip(rows,rows[1:]):
            if a<=abs(u)<=z:
                f = (abs(u)-a)/(z-a)
                low,high = mix(l,r,f),mix(h,t,f)
                break
        else:
            continue
        for j in range(i%2,int(high/(1.5*dy))+1,2):
            v = 1.5*j*dy
            if v<low:
                continue
            patch(screen_metal,[[back(u+x*k*dx,v+y*k*dy,d) for x,y in corners]
                         for k,d in ((1,.019),(.885,.0205))])


# Gap at the centre, outer width, number of slats, sweep of each end.
vents = {
    'r8lms': (.057,.445,4,.038), 'hevo2': (.027,.422,3,.063),
    'f296': (.104,.439,7,-.048), 'm720gt3': (.039,.403,5,.044),
    'z06gt3': (.161,.448,6,-.027)
}


def engine_cover(c,m):
    gap,width,count,sweep = vents[m]
    start,stop = c.c+.175,c.z-.113
    for s in sides:
        def panel(u,t,h):
            x = mix(gap+.036*t,width-.063*t*t,u)
            return c.deck(mix(start,stop,t)+sweep*(u-.5),s*x,h)
        # Carbon surround, recessed bed and individual folded blades. Keep a
        # strip of painted spine between the banks and clear both wing feet.
        us = steps(0,1,12)
        patch(black,[[panel(u,t,h) for u,h in ((0,.001),(.033,.012),(.97,.012),(1,.001))]
                     for t in steps(0,1,12)])
        patch(dark,[[panel(.035+.93*u,t,.013) for u in us] for t in steps(.024,.976,12)])
        for j in range(count):
            patch(black,[[panel(.04+.92*u,.04+.92*(j+t)/count,h)
                          for t,h in ((0,.012),(.12,.017),(.61,.034),(.69,.033),(.73,.012))]
                         for u in us])


def rear_screen(c,m,decal):
    start,end = c.roof[4][0],c.c
    def pane(u,v,h):
        return c.screen(mix(start,end,v),u,h)
    # Rubber lower seal and slim bowed retainers, following the same
    # longitudinal spline and horizontal sweep as the glazing.
    patch(black,[[pane(u,v,h) for v,h in ((.951,.002),(.96,.007),(1,.006),(1,-.008))]
                 for u in steps(-.782,.782,40)])
    for s in sides:
        if m=='xkrgt3':
            # Close the painted ends of the swept seal against the haunches.
            patch(b.paint,[[pane(s*u,1,h) for h in (0,-.018)]
                           for u in [.78,*steps(.796,1,3)]])
        def brace(t,dx,h):
            return pane(s*(.515+.086*t+dx),t,h)
        patch(black,[[brace(t,x,h) for x,h in ((-.019,.003),(-.014,.012),(.014,.012),(.019,.003))]
                     for t in steps(0,.99,24)])
        for t in (.045,.483,.944):
            b.tube(alloy,brace(t,0,.01),brace(t,0,.016),.007,8)
    # Keep timing numbers clear of the wing sightline. Use a physical height
    # along the glass so the shorter canopies don't squash the artwork.
    at = end-{'grgt3':.207,'kz1r':.209,'slsgt3':.207,'rs01':.213,
              'gt3r':.392,'amggt3':.417,'nismogt3':.388,'z06gt3':.528,
              'z4gt3':.31,'f296':.284,'m720gt3':.627,'hevo2':.302}.get(m,.346)
    # Shorten the footprint on steeply raked panes without moving its centre.
    length = {'z4gt3':.12,'vantagegt3':.137}.get(m,.188)
    decal(lambda u,v:c.screen(at+.094+length*(v-.5),.349*(u-.5),.01),(6,250),10,(1540,1611))
    if m in vents:
        engine_cover(c,m)
        if m=='r8lms':
            # Small upturned deck lip below the main wing.
            rows = []
            for u in steps(-.97,.97,50):
                k = 1-.83*u**12
                row = []
                for d,h,dz in ((.149,-.006,0),(.092,.016,0),(.036,.043,.079),
                               (.015,.048,.106),(.009,.034,.105),(.002,-.021,.015)):
                    x,y,z = c.deck(c.z-d,u,h*k)
                    row.append((x,y,z+dz*k))
                rows.append(row)
            patch(b.paint,rows)
    elif m=='gt3r':
        patch(dark,[[c.deck(z,u,.005) for z in steps(2.013,2.197,9)]
                    for u in steps(-.42,.42,24)])
    else:
        # On front-engined cars the deck ends in a rolled lip, not a
        # bank of engine vents. Taper it into the painted rear haunch.
        reach = {'m4gt3':.84,'mustanggt3':.934,'amggt3':.65,'z4gt3':.79,
                 'bentleygt3':.873,'rcfgt3':.837,'nismogt3':.818,'vantagegt3':.722}.get(m,.824)
        patch(black,[[c.deck(c.z-d-.052*u*u,reach*u,h*(1-.87*u**6))
                      for d,h in ((.094,.002),(.064,.012),(.026,.024),(.019,.02),(.016,.001))]
                     for u in steps(-1,1,44)])


# Small recovery fittings use a non-emissive finish, independent of Brake.
vermilion = b.material('Recovery red','e82521',.08,.46)
mounts = {
    'm4gt3':(-.602,.382), 'nismogt3':(.705,.357), 'amggt3':(.465,.359),
    'gt3r':(-.389,.406), 'mustanggt3':(.494,.389), 'z4gt3':(.652,.31),
    'rcfgt3':(-.394,.311), 'vantagegt3':(.396,.362), 'hevo2':(-.414,.502),
    'm720gt3':(.507,.559), 'r8lms':(-.338,.539), 'f296':(.383,.585),
    'z06gt3':(-.524,.349), 'bentleygt3':(-.412,.382)
}


def tow_eye(back,m):
    u,v = mounts[m]
    x,y,z = back(u,v,.026)
    z = min(b.tail-.032,z)
    b.box(black,(x,y,z-.023),(.098,.046,.054),.008)
    for sign in sides:
        b.tube(nickel,(x+sign*.036,y,z),(x+sign*.036,y,z+.008),.0055,8)
    # A hinged eye, pitched slightly out from its socket, with a flattened
    # section. Limit projection at the corner nearest to the rear extent.
    b.tube(vermilion,(x-.023,y,z+.007),(x+.023,y,z+.007),.009,10)
    def loop(t,r,h):
        k = .041-r*cos(t)
        return x+r*sin(t)-.18*k,y-k,z+.007+.183*k+h
    patch(vermilion,[[loop(t,r,h) for r,h in ((.029,-.004),(.028,.003),
                      (.031,.006),(.04,.006),(.043,.003),(.043,-.004),(.029,-.004))]
                     for t in steps(0,2*pi,28)])


def badges(back,m):
    def word(text,u,v,size,mat=nickel,d=.018):
        lettering(text,size,mat,lambda x,y:back(u+x+.2*y,v+1.28*y,d),2,.0009)

    def oval(u,v,w,h):
        patch(nickel,[[back(u+w*r*cos(t),v+h*r*sin(t),d) for t in steps(0,2*pi,36)]
                      for r,d in ((1,.012),(.964,.019),(.874,.02))])
        patch(black,[[back(u+w*r*cos(t),v+h*r*sin(t),.017) for t in steps(0,2*pi,36)]
                     for r in (.897,.001)])

    if m=='m4gt3':
        for j,tone in enumerate((roundel_blue,black,vermilion)):
            u = .333+j*.018
            ribbon(tone,back,[(u,.886),(u+.018,.922)],.015,.007)
        word('M4',.438,.902,.049,black)
    elif m=='amggt3':
        strip(b.ruby,back,-.136,.136,.943,.012,.017)
        for s in sides:
            u = s*.233
            strip(black,back,u-.067,u+.067,.794,.046,.013,power=3)
            strip(dark,back,u-.056,u+.056,.794,.035,.016,power=3)
        for j in range(5):
            u = -.312+j*.015
            ribbon(nickel,back,[(u,.877),(u+.016,.912)],.013,.005)
        word('AMG',-.183,.894,.044)
        word('GT3',.237,.894,.047)
    elif m=='nismogt3':
        word('GT',.32,.817,.047,black)
        word('R',.32,.762,.072,vermilion)
    elif m=='z4gt3':
        oval(0,.773,.056,.066)
        for j in range(4):
            patch(nickel if j%2 else roundel_blue,[[back(.038*r*cos(t),.773+.045*r*sin(t),.021)
                  for t in steps(j*pi/2,(j+1)*pi/2,8)] for r in (.001,1)])
        word('Z4',.367,.892,.047,black)
    elif m=='rcfgt3':
        # Upper cooling screen under the boot badge, separate from the
        # lower diffuser outlet. The two outer returns meet the L lamps.
        upper = [(0,.422,.704),(.316,.422,.705),(.43,.449,.715),(.486,.614,.712)]
        insert(back,[(-x,l,h) for x,l,h in reversed(upper[1:])]+upper,
               .015,cuts=7,bevel=(.028,.054))
        honeycomb(m,back,[(0,.464,.663),(.341,.465,.667),(.406,.49,.672)],.069)
        oval(0,.767,.079,.065)
        ribbon(nickel,back,curve((.012,.823),(-.056,.729),(-.067,.74),(.059,.74),18),.022,.009)
        word('RC F',.608,.564,.044,black)
    elif m=='vantagegt3':
        # The full-width dark tail panel turns up into the lamp corners.
        for s in sides:
            patch(black,[[back(s*u,v,.009) for v in steps(.494+.047*u**4,.724+.012*u,6)]
                         for u in steps(0,.877,40)])
        # Feathered wings with a central enamel tablet above the wordmark.
        for s in sides:
            for i in range(4):
                ribbon(nickel,back,curve((s*.028,.65+.014*i),(s*.079,.65+.013*i),
                       (s*.107,.702+.007*i),(s*(.12+.014*i),.722),10),.018,.004)
        patch(black,[[back(u,v,.02) for u in (-.045,.045)] for v in (.66,.706)])
    elif m=='z06gt3':
        for s in sides:
            patch(black,[[back(s*u,v,.015) for v in (lo,hi)] for u,lo,hi in
                  ((0,.799,.824),(.062,.841,.879),(.106,.856,.889))])
            ribbon(vermilion if s>0 else nickel,back,[(s*.023,.829),(s*.064,.86),(s*.1,.87)],.017,.01)
    elif m=='m720gt3':
        patch(vermilion,[[back(u,v+h,.034) for h in (0,k)] for u,v,k in
                 ((.082,.785,.001),(.118,.807,.013),(.143,.806,.014),(.131,.779,.001))])
    elif m=='r8lms':
        word('R8',.25,.745,.051,nickel)
        ribbon(vermilion,back,[(.181,.718),(.2,.761)],.014,.013)


def finish(c,m,decal):
    def back(u,v,h):
        return c.bumper(1,u,v,h)
    if m!='gt3r':
        diffuser(m,back)
    rear_screen(c,m,decal)
    badges(back,m)
    tow_eye(back,m)
    if b.spec.get('rearPrint'):
        # A narrow team-colour edge along the floor. Follow the tunnel exit
        # radius so it stays flush with the upsweep at each outer blade.
        if m!='gt3r':
            ribs,_,_,sweep,_ = diffusers[m]
            def edging(u,v):
                t = (2*u-1)*.986
                y = .068+.043*abs(t)**3
                return ribs[-1]*t,y+.016-.011*v,b.tail-.001-sweep*abs(t)**2.7-.002*v
            decal(edging,(1146,1526),56,(560,574))
        if m in ('hevo2','m720gt3','f296'):
            # Pair of exposed split pins beside the heat extraction screens.
            for s in sides:
                u,v = {'hevo2':(.831,.495),'m720gt3':(.811,.566),'f296':(.804,.632)}[m]
                b.tube(black,back(s*u,v,.019),back(s*u,v,.032),.024,12)
                b.tube(nickel,back(s*u,v,.031),back(s*u,v,.035),.016,12)
                ribbon(dark,back,[(s*u-.01,v-.006),(s*u+.01,v+.006)],.036,.004)
        if m in ('gt3r','m4gt3','amggt3'):
            # Flush quick releases at the join between lid and rear wing.
            for s in sides:
                for t in (.195,.245):
                    def stud(h):
                        return c.deck(c.z-t,s*.741,h)
                    b.tube(black,stud(-.003),stud(.009),.017,12)
                    b.tube(nickel,stud(.008),stud(.012),.009,6)
    for s in sides:
        def side(u,v,d):
            return back(s*u,v,d)
        if m=='amggt3':
            insert(side,[(.81,.134,.251),(.851,.096,.438),(.921,.089,.56),
                         (.978,.101,.593)],.021)
        if m=='mustanggt3':
            # Raised trapezoidal carbon infill below the tri-bars.
            insert(side,[(0,.314,.55),(.296,.316,.549),(.456,.317,.359)],
                   .015,centre=black)
            strip(dark,side,.244,.37,.417,.049,.019,power=3)
        if m=='rcfgt3':
            insert(side,[(.756,.519,.55),(.804,.275,.587),(.897,.263,.609),
                         (.926,.267,.339)],.027)
            ribbon(black,side,[(.039,.342),(.507,.35),(.692,.396),(.807,.612)],.022,.009)
        if m=='m4gt3':
            insert(side,[(.501,.485,.503),(.624,.471,.553),(.798,.495,.592),
                         (.812,.528,.596)],.015,bevel=(.048,.111))
            for i in range(5):
                u = .606+i*.038
                ribbon(alloy,side,[(u,.492+.004*i),(u+.026,.541+.009*i)],.019,.005)
        if m in ('m4gt3','gt3r'):
            # Keep the partner tabs above the extraction slots, clear of
            # the outer reflector and the boot opening.
            x,v = (.677,.631) if m=='m4gt3' else (.656,.581)
            decal(lambda u,t:back(s*x+(u-.5)*.183,v+(.5-t)*.056,.016),
                  (1242,1491),8,(1619,1659))
        if m in ('rcfgt3','z4gt3','nismogt3','mustanggt3'):
            # Shut line under the lamps. The Mustang's full-width black
            # panel finishes above this seam, the R35's rounds stay outside.
            span,v,rise = {'rcfgt3':(.472,.641,.071),'z4gt3':(.485,.576,.107),
                           'nismogt3':(.381,.656,.254),'mustanggt3':(.452,.552,.046)}[m]
            path = curve((0,v),(.85*span,v),(.91*span,v),(span,v+rise),24)
            ribbon(black,side,path,.011,.0035)
        if m=='gt3r':
            insert(side,[(.471,.357,.384),(.546,.33,.46),(.711,.395,.477),
                         (.75,.439,.471)],.012)
            for i in range(4):
                u = .516+.045*i
                ribbon(alloy,side,[(u,.361+.014*i),(u+.038,.437+.008*i)],.018,.006)


def gt911_floor(c,back,decal):
    # Keep the blade below the two exhausts, then lift the corners into the
    # bumper. In profile the floor continues smoothly from the sill.
    span = c.w-.159
    def edge(t):
        return .139+.046*t*t, c.z-.025-.174*t*t
    def point(t,h,d):
        y,z = edge(t)
        return span*t,y+h,z-d
    stations = steps(-1,1,72)
    b.rings(black,[[point(t,h,d) for h,d in
                    ((.001,.423),(0,.203),(0,.045),(.007,.008),
                     (.016,0),(.026,.008),(.03,.061),(.026,.423))]
                   for t in stations])
    if decal:
        # Follow the new trailing edge with the team-colour pinstripe.
        decal(lambda u,v:point((2*u-1)*.976,.02-.009*v,-.002),
              (1146,1526),56,(560,574))
    # Continuous rear valance. Its top edge arches around the exhausts,
    # and its outer corners fold into the carbon side panels.
    def top(t):
        return .286+.044*ease((.306-abs(t)*span)/.15)-.031*t**6
    patch(dark,[[back(t,(mix(.14,top(t),f)-c.sill)/(c.tail-c.sill),.014)
                 for f in steps(0,1,9)] for t in stations])
    patch(black,[[point(t,h,d) for h,d in
                  ((.019,.108),(.054,.081),(top(t)-edge(t)[0]-.026,.059),
                   (top(t)-edge(t)[0]-.009,.065),(top(t)-edge(t)[0],.102))]
                 for t in stations])
    for s in sides:
        # Short fins contained between the tunnel roof and lower lip.
        for f in ((.342,.55,.754) if decal else (.393,.691)):
            t = f*s
            height = top(f)-edge(f)[0]
            b.rings(black,[[(x+w,y,z) for h,d in
                     ((.019,.269),(height-.016,.193),(height-.016,.062),
                      (.071,.035),(.027,.024)) for x,y,z in [point(t,h,d)]]
                     for w in (-.008,.008)],.002)
        # One rolled outer rail, with no exposed end fence or hanging tip.
        start = b.base+c.arch+b.spec.get('rearAxle',b.spec)['radius']-b.r+.006
        rows = []
        for t in steps(0,1,28):
            z = mix(start,c.z,t)
            y = .127+.052*t**1.65
            x,_,w = c.side(s,z,y+.052)
            end = ease((t-.68)/.32)
            x = mix(x,s*(span+.019),end)
            w = mix(w,edge(1)[1],end)
            rows.append([(x+dx*s,y+h,w) for dx,h in
                        ((-.196,.001),(-.006,0),(.023,.012),(.026,.039),
                         (.022,.058),(.012,.081),(-.043,.09),(-.197,.07))])
        b.rings(black,rows)


# Coordinates in metres, so a bay stays registered to the exhaust even
# where the bumper width changes. Fence stations, exit roof at the centre
# and outer shoulder, rearward sweep, outward cant at full height.
diffusers = {
    'm4gt3':      ((.102,.235,.573,.738),.255,.322,.139,.050),
    'amggt3':     ((.125,.295,.457,.735),.265,.319,.152,.070),
    'nismogt3':   ((.124,.269,.411,.697),.278,.335,.131,.047),
    'r8lms':      ((.126,.283,.539,.715),.287,.318,.148,.062),
    'f296':       ((.104,.247,.434,.624,.767),.324,.361,.136,.089),
    'z06gt3':     ((.278,.435,.624,.779),.259,.311,.174,.063),
    'hevo2':      ((.145,.293,.433,.717),.316,.368,.134,.085),
    'm720gt3':    ((.126,.341,.539,.744),.302,.372,.184,.093),
    'z4gt3':      ((.119,.316,.602,.733),.262,.286,.159,.044),
    'mustanggt3': ((.117,.286,.487,.762),.252,.323,.105,.054),
    'vantagegt3': ((.162,.337,.508,.803),.246,.304,.123,.033),
    'bentleygt3': ((.139,.312,.514,.748),.249,.331,.157,.052),
    'rcfgt3':     ((.151,.345,.451,.706),.248,.334,.167,.046)
}


def diffuser(m,back):
    ribs,centre,peak,sweep,cant = diffusers[m]
    # The Mustang endplate overhangs the diffuser by 100 mm in profile.
    trailing_edge = b.tail - (.1 if m=='mustanggt3' else 0)
    def section(x):
        t = abs(x)/ribs[-1]
        floor = .068+.043*t**3
        # An arched heat shield over each low exhaust. Round off the
        # shoulder of the tunnel as it reaches the rear tyre.
        top = mix(centre,peak,ease(t/.8))-.056*ease((t-.83)/.21)
        if m=='vantagegt3':
            top = .218-.025*ease((t-.916)/.097)
        if 'sideExhaust' not in b.spec and b.spec['exhaustY']<.4:
            gap = abs(abs(x)-b.spec['exhaustX'])
            top = mix(top,b.spec['exhaustY']+.094,ease((.163-gap)/.105))
        z = trailing_edge-.002-sweep*t**2.7
        return floor,top,z

    # The return and the underfloor share one continuous trailing edge.
    # The folded roof recedes around the rain cassette. Keep every return
    # behind the bore plane, including the high centre outlets of the 296.
    stations = steps(-ribs[-1],ribs[-1],108)
    def roof(x):
        bottom,top,z = section(x)
        z = min(z-.024,b.tail-.055-.039*(1-ease((abs(x)-.088)/.07)))
        return [(x,bottom+.019,z-.092),(x,top-.059,z-.077),
                (x,top-.032,z-.013),(x,top-.022,z-.003),
                (x,top-.011,z),(x,top-.004,z-.004),(x,top,z-.014),(x,top,z-.102)]
    profile = [roof(x) for x in stations]
    patch(dark,[r[:3] for r in profile])
    patch(black,[r[2:] for r in profile])
    lip = vermilion if m=='nismogt3' else alloy
    if m=='vantagegt3':
        lip = b.material('Diffuser lime','c5ef18',.24,.29)
        for s in sides:
            _,top,z = section(ribs[-1])
            patch(lip,[[(s*(ribs[-1]+w),y,z-.024+d) for w,d in
                        ((-.009,-.013),(-.007,.001),(.006,.001),(.009,-.013))]
                       for y in (top-.008,top-.03,.116,.068)])
    patch(lip,
          [[(x,y,z+.001) for x,y,z in r[3:5]] for r in profile])
    def floor_strip(x):
        y,_,z = section(x)
        return [(x,y+h,z-d) for d,h in ((.323,.004),(.112,.014),(.028,.022),
                (.006,.019),(0,.012),(.003,.003),(.016,0),(.31,-.003))]
    floor = [floor_strip(x) for x in stations]
    patch(black,floor)
    patch(vermilion if m=='nismogt3' else alloy,
          [[(x,y,z+.001) for x,y,z in r[4:6]] for r in floor])

    for s in sides:
        # Carry the undertray outboard into the raised bumper corners.
        # The exposed edge follows the floor at its root, then curls up
        # to the air outlet behind the rear wheel.
        start = ribs[-1]
        y,_,z = section(start)
        end_x,end_y,end_z = back(s*.962,.204,.015)
        span = abs(end_x)-start
        def wing(t,h,d):
            return (s*(start+span*t),mix(y+.011,end_y,t*t)+h,
                    mix(z-.012,end_z,t)+.028*t*(1-t)-d)
        profiles = [[wing(t,h,d) for h,d in
                     ((-.006,.196),(-.007,.015),(-.003,0),(.009,0),(.016,.012),
                      (.025,.062),(.032,.174))] for t in steps(0,1,16)]
        patch(black,profiles)
        patch(vermilion if m=='nismogt3' else alloy,
              [[(x,v,w+.001) for x,v,w in row[2:4]] for row in profiles])
        # Close the gap between the bumper skin and the last tunnel.
        patch(black,[[back(s*u,v,d) for v,d in
              ((.003,.003),(.022,.025),(.098,.024),(.167,.017),(.192,.004))]
              for u in steps(.563,.972,24)])

        for x in ribs:
            base,top,z = section(x)
            outer = x==ribs[-1]
            # Inner blades blend into the roof. Outer end fences curl up
            # and forward to close the wheel wake and the end of the floor.
            lead = .085 if outer else .061
            def wall(h,d,w):
                return s*(x+w+cant*x*h*h),mix(base,top,h),z-d
            contour = [(.012,.32),(.55,.246),(.96,.16),(1,lead+.024),
                       (.94,lead),(.69,.028),(.22,.009),(.09,.013),(.015,.033)]
            thick = .015 if outer else .009
            b.rings(black,[[wall(h,d,w) for h,d in contour]
                           for w in (-thick,thick)],.003)
            patch(alloy,[[wall(h,d-.001,q) for q in (-thick*.46,thick*.46)]
                         for h,d in contour[4:8]])
        # Small triangular gussets tie the blade roots into the undertray.
        for x in ribs[1:]:
            y,_,z = section(x)
            b.slab(black,[(s*x,y+.019,z-.04),(s*(x-.042),y+.019,z-.04),
                          (s*x,y+.065,z-.04)],(0,0,-.049),.003)
