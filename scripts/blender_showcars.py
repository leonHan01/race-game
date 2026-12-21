"""Show-car surfaces shared by the two Ferrari finishes, and the Mission X."""
from math import pi, sin, cos
import __main__ as b
from __main__ import (steps, patch, rings, rail, mix, ease, black, dark, nickel,
                      alloy, glass, ruby)
from blender_racers import sides, exhausts
from blender_sports_front import insert, curve, ribbon, running_light
from blender_sports_rear import light_pipe, lattice
from blender_sports_cars import panel
from blender_coachwork import strip

ferraris = ('fvision','fvision75')
models = (*ferraris,'missionx')
stripe = b.material('Vermilion stripe','d92720',.27,.225)
champagne = b.material('Satin champagne','dac9ae',.78,.24)


def spokes(w,rim,mission):
    if not mission:
        b.lathe(black,[(.77*w,.048),(.93*w,.073),(.968*w,rim*.72),
                       (.94*w,rim*.97),(.84*w,rim*.97)],60)
        b.hoop(nickel,.982*w,rim*.997,rim*.963,.006,60)
        b.hoop(stripe,.994*w,.036,.033,.002,32)
    for j in range(5):
        def point(t,a,d):
            phi = j*2*pi/5+a
            return w*d,rim*t*cos(phi),rim*t*sin(phi)
        if mission:
            # An open trapezoid at the rim, with two machined outer faces.
            for s in sides:
                rings(champagne,[[point(t,s*a+q*span,d) for q,d in
                       ((-1,.66),(-1,.92),(-.82,.99),(.85,.99),(1,.91),(1,.66))]
                       for t,a,span in ((.17,.213,.21),(.391,.125,.105),(.536,.092,.064),
                                        (.64,.126,.053),(.933,.177,.048),(.971,.237,.078))])
                rail(black,[point(t,s*a,.994) for t,a in
                            ((.293,.256),(.546,.137),(.694,.183),(.938,.219))],.0025,5)
        else:
            # A concave silver sector between the five glossy dark blades.
            patch(nickel,[[point(mix(.936-.351*(1-u*u)**2,.984,v),
                                .421*u+.105*(1-v),.978+.017*sin(v*pi))
                           for v in steps(0,1,5)] for u in steps(-1,1,16)])
            # Three concentric returns are exposed at each cutout in the disc.
            for k in range(3):
                rail(black,[point(.936-.351*(1-u*u)**2-.038*k,.421*u+.105,.987)
                            for u in steps(-1,1,16)],.0033,5)


def flank(fn,mission):
    if mission:
        # The inlet cuts down directly behind the front arch. A separate
        # blade turns upwards from the sill into the lower door.
        insert(fn,[(-.95,.789,.894),(-.87,.463,.88),(-.796,.163,.833),
                   (-.751,.132,.716),(-.676,.178,.418),(-.531,.289,.322)],.025)
        upper = curve((-.134,.072),(.304,.135),(.535,.253),(.716,.416),21)
        panel(dark,fn,[(z,.061,v) for z,v in upper],.016)
        patch(b.paint,[[fn(z,v+t,d) for t,d in ((-.012,.041),(0,.062),(.039,.051),(.109,.002))]
                       for z,v in upper])
        ribbon(black,fn,curve((-.044,.032),(.103,.47),(.29,.731),(.348,.989),16),.011,.004)
        ribbon(alloy,fn,[(z,.636+.051*z) for z in steps(.249,.954,14)],.015,.008)
        return
    # The door is a silver bridge. Its diagonal underside meets the rear
    # wheel fairing, forming a triangular passage above the carbon floor.
    outline = [(-.94,.336),(-.723,.273),(-.301,.296),(.081,.383),(.309,.522),
               (.391,.541),(.512,.427),(.826,.164),(.948,.091)]
    upper = [(mix(z,w,t),mix(h,v,t)) for (z,h),(w,v) in zip(outline,outline[1:])
             for t in steps(0,1,6)[:-1]]+[outline[-1]]
    panel(dark,fn,[(z,.042,h) for z,h in upper],.016,10)
    patch(b.paint,[[fn(z,v+dv,h) for dv,h in
                    ((-.012,.026),(.009,.032),(.042,.027),(.092,.014),(.158,.001))]
                   for z,v in upper])
    rail(nickel,[fn(z,v,.034) for z,v in upper if z>=.06],.005,5)
    # A sharp shoulder catches light from the wheel pod up to the rear arch.
    # Fade the crease into both arches rather than leaving square cut ends.
    def shoulder(z):
        fraction = ease((.976-abs(z))/.29)
        level = .841+.082*z
        return [fn(z,level+t*fraction,.001+h*fraction) for t,h in
                ((-.076,0),(-.041,.009),(-.014,.022),(0,.029),(.016,.021),(.064,0))]
    patch(b.paint,[shoulder(z) for z in steps(-.953,.953,48)])
    patch(black,[[fn(z,.035+t*(.15+.041*z-.131*ease((z+.053)/.37)),d)
                  for t,d in ((0,.035),(.11,.054),(.87,.046),(1,.014))]
                 for z in steps(-.897,.74,32)])
    ribbon(alloy,fn,[(z,.065) for z in steps(.08,.626,12)],.057,.009)


def nose(c,front):
    mission = c.model=='missionx'
    if mission:
        insert(front,[(-.774,.161,.612),(-.325,.135,.553),(0,.135,.537),
                      (.325,.135,.553),(.774,.161,.612)],.025)
        ribbon(champagne,front,[(u,.535+.127*u*u) for u in steps(-.753,.753,35)],.039,.009)
    else:
        insert(front,[(-.917,.477,.906),(-.661,.427,.849),(-.346,.46,.809),
                      (0,.48,.776),(.346,.46,.809),(.661,.427,.849),(.917,.477,.906)],.023)
        half = [(0,.029,.387),(.435,.029,.375),(.503,.029,.329),(.561,.039,.179),(.567,.052,.089)]
        insert(front,[(-u,l,h) for u,l,h in half[:0:-1]]+half,.036,nickel,dark,bevel=(.026,.047))
        # Bright rolled lip around the flat-bottomed centre intake.
        ribbon(nickel,front,[(u,.051) for u in steps(-.536,.536,24)],.055,.012)
        ribbon(alloy,front,[(0,v) for v in steps(.061,.369,8)],.054,.008)
    for s in sides:
        def lens(u,v,h):
            return front(s*u,v,h)
        def hood(d,u,h):
            return c.deck(c.f+d,s*u,h)
        if mission:
            lattice(lens,.306,.696,.234,.506,.033,11,4)
            ribbon(alloy,lens,[(.254+.025*t,.472-.426*t) for t in steps(0,1,9)],.044,.014)
            insert(lens,[(.731,.156,.852),(.762,.122,.915),(.849,.139,.991),
                         (.891,.165,.973)],.024,centre=glass,cuts=12)
            for x in (.756,.857):
                for lo,hi in ((.178,.469),(.558,.897+.501*(x-.756))):
                    running_light(lens,[(x,v) for v in steps(lo,hi,9)],.042,.01)
            for v in (.268,.431,.617,.836):
                ribbon(nickel,lens,[(.769,v),(.847,v+.029)],.041,.014)
            continue
        ribbon(nickel,lens,[(.417,.364),(.486,.317),(.538,.169),(.541,.053)],.054,.009)
        insert(hood,[(.49,.188,.194),(.65,.149,.233),(.764,.143,.24)],.008,alloy,nickel)
        ribbon(dark,hood,[(.744,u) for u in steps(.151,.229,8)],.015,.011)
        ribbon(stripe,hood,[(d,.823-.018*d) for d in steps(0,1.633,64)],.006,.013)
        # Join the curved bonnet and lamp stripe across the rolled nose edge.
        patch(stripe,[[lens(.823+du,1,.031),hood(0,.823+du,.006)] for du in (-.012,.012)])
        ribbon(stripe,lens,[(.823,v) for v in steps(.474,.992,14)],.032,.011)
        insert(lens,[(.52,.776,.794),(.766,.852,.919),(.965,.955,.987)],.026,centre=glass)
        # A single bright arc climbs towards the tyre, crossing the red stripe.
        running_light(lens,curve((.485,.766),(.664,.804),(.828,.894),(.973,.951),22),.049,.012)
        insert(lens,[(.663,.081,.425),(.81,.069,.497),(.971,.131,.461)],.024,centre=glass)
        running_light(lens,[(.838,v) for v in steps(.132,.338,7)],.043,.012)
        if c.model=='fvision75':
            for v in (.224,.319):
                running_light(lens,[(u,v) for u in steps(.808,.874,5)],.044,.005)
        # Raised, rolled inlet behind the door, with a dark throat and
        # a contrasting inner return following the rear fender surface.
        def scoop(t,k,h):
            z = 1.054+.214*k*cos(t)
            return c.deck(z,s*(.626+.101*k*sin(t)-.026*k*cos(t)),h)
        for mat,levels in ((b.paint,[(1,.002),(.847,.024),(.753,.032)]),
                           (stripe,[(.753,.032),(.627,.023),(.563,.016)]),
                           (dark,[(.563,.016),(.001,.012)])):
            patch(mat,[[scoop(t,k,h) for k,h in levels] for t in steps(0,2*pi,26)])


def tail(c,back):
    mission = c.model=='missionx'
    # Lay the blade out in metres to prevent the crown bending its ends.
    y = .706 if mission else .644
    def bridge(u,v,h):
        if not mission:
            return c.w*u,y+(v-.824)*.574,b.tail-.052-.041*u*u+h
        x,_,z = back(u,v,h)
        return x,y+(v-.824)*(c.tail-c.sill),z
    if mission:
        strip(black,bridge,-.991,.991,.824,.077,.022,n=72,power=30)
        panel(black,back,[(u,.203,.587+.174*ease((abs(u)-.388)/.219))
                          for u in steps(-.859,.859,69)],.015,16)
        b.lettering('P O R S C H E',.069,nickel,lambda x,h:bridge(x/c.w,.824+h/(c.tail-c.sill),.041))
    else:
        # Projecting shelf with a continuous lens along the thin aft edge.
        # The rolled ends stay within the measured body width.
        rings(black,[[bridge(u,v,h) for v,h in
                     ((.751,-.292),(.784,.029),(.842,.032),(.906,-.235))]
                     for u in steps(-.994,.994,36)])
        path = [(u,.824) for u in steps(-.993,.993,48)]
        ribbon(ruby,bridge,path,.036,.032)
        light_pipe(bridge,path,.042,.011,1)
        light_pipe(back,[(0,.164),(0,.269)],.041,.014,1)
        exhausts(radius=.052,rim_finish=alloy)
        rail(dark,[c.deck(z,0,.005) for z in steps(c.c,b.tail-.18,12)],.004,5)
    for s in sides:
        def face(u,v,h):
            return back(s*u,v,h)
        if mission:
            for lo,hi in ((.298,.625),(.643,.974)):
                path = [(s*u,.824) for u in steps(lo,hi,16)]
                ribbon(nickel,bridge,path,.031,.031)
                light_pipe(bridge,path,.041,.009,1)
            insert(face,[(.242,.345,.56),(.312,.31,.597),(.608,.27,.642),
                         (.761,.092,.766),(.924,.119,.77),(.984,.226,.74)],.019,cuts=13)
            # Reinforce the rectangular diffuser entrances and the rolled shoulders.
            border = curve((.257,.113),(.265,.441),(.237,.513),(.324,.513),14)
            border += curve(border[-1],(.756,.513),(.732,.546),(.846,.242),18)[1:]
            ribbon(alloy,face,border,.04,.012)
            ribbon(alloy,face,curve((.144,.58),(.469,.58),(.477,.677),(.547,.766),14),.029,.006)
            for v in steps(.236,.691,10):
                ribbon(alloy,face,[(.879,v),(.954,v+.017)],.033,.009)
            ribbon(alloy,face,curve((.499,.767),(.746,.751),(.979,.777),(.974,.151),21),.029,.008)
        else:
            # The tie rods hold the low bridge below the vented light shelf.
            rail(alloy,[face(.466,.545,.031),face(.517,.41,.047)],.006,6)
            ribbon(ruby,face,[(.816,v) for v in steps(.146,.796,18)],.028,.011)
            panel(dark,face,[(u,.24,.559-.09*ease((u-.676)/.122))
                             for u in steps(0,.793,32)],.012,12)
            for j in range(6):
                v = .59+.032*j
                ribbon(black,face,[(u,v) for u in steps(.062,.69+.017*j,21)],.022,.008)
            ribbon(nickel,face,[(u,.405+.034*ease((u-.264)/.327)) for u in steps(0,.669,27)]+
                   curve((.669,.439),(.757,.439),(.731,.355),(.744,.071),12)[1:],.041,.009)
            # Both small apertures sit behind the curved rear window seal.
            insert(lambda z,u,h:c.deck(z,s*u,h),
                   [(c.c+.164,.122,.143),(c.c+.238,.071,.197),
                    (c.c+.282,.084,.181),(c.c+.319,.119,.146)],.012,nickel,dark)
