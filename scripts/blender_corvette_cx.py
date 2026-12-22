"""Surfaces specific to the two Corvette show cars, in the common axle frame."""
from math import pi, sin, cos
import __main__ as b
from __main__ import (steps, patch, rings, mix, ease, black, dark, alloy, nickel,
                      ruby, glass, rail)
from blender_racers import sides
from blender_coachwork import strip
from blender_sports_front import curve, insert, ribbon, running_light
from blender_sports_rear import light_pipe
from blender_sports_cars import panel

gold = b.material('CX.R edge','efb23a',.48,.26)


def spokes(w,rim,race):
    # The five silver blades carry a second, shorter curved return. The
    # track wheels leave the brakes exposed between ten fine Y spokes.
    count = 10 if race else 5
    for j in range(count):
        def point(t,a,d):
            phi = j*2*pi/count+a
            return w*d,rim*t*cos(phi),rim*t*sin(phi)
        if race:
            for s in sides:
                rings(black,[[point(t,s*bend+a*width,d) for a,d in
                       ((-1,.68),(-.77,.93),(.77,.93),(1,.68))]
                       for t,bend,width in ((.13,0,.157),(.47,0,.056),(.67,.087,.038),(.98,.144,.029))])
                rail(nickel,[point(t,s*a,.94) for t,a in ((.47,0),(.67,.087),(.976,.144))],.0026,5)
            if j==0:
                rail(gold,[point(t,a,.973) for t,a in ((.968,-.143),(.493,0),(.968,.143),(.968,-.143))],.006,5)
        else:
            rings(black,[[point(t,a+q*width,d) for q,d in
                   ((-1,.65),(-.95,.951),(-.67,.991),(.78,.977),(1,.85),(1,.62))]
                   for t,a,width in ((.12,0,.498),(.37,.118,.347),(.669,.193,.329),
                                     (.844,.236,.373),(.972,.345,.438))])
            patch(nickel,[[point(t+dt,a,x) for dt,x in ((-.043,.996),(0,1),(.03,.952))]
                          for a,t in ((-.049,.661),(.057,.82),(.172,.908),(.29,.934),
                                      (.48,.94),(.682,.932),(.769,.916))])


def nose(face,race):
    # A shallow centre point between two high, triangular mouths. Fold
    # the silver car's outer splitter up into the opening on either side.
    half = [(0,.044,.534),(.27,.039,.575),(.57,.04,.655),(.828,.074,.72),
            (.89,.097,.655),(.972,.178,.228)]
    insert(face,[(-x,l,h) for x,l,h in half[:0:-1]]+half,.025,bevel=(.035,.042))
    for s in sides:
        def side(u,v,h):
            return face(s*u,v,h)
        blade = curve((.115,.045),(.136,.243),(.201,.456),(.226,.574),13)
        ribbon(alloy,side,blade,.038,.027)
        ribbon(nickel,side,blade,.041,.003)
        ribbon(black,side,curve((0,.555),(.301,.585),(.546,.69),(.761,.719),24),.018,.004)
        insert(side,[(.591,.695,.713),(.711,.74,.809),(.906,.834,.94),
                     (.984,.916,.956)],.019,centre=glass)
        running_light(side,curve((.62,.718),(.727,.774),(.904,.846),(.97,.931),22),.032,.006)
        if race:
            for u in (.546,.692):
                running_light(side,[(x,.566+.18*(x-.546)) for x in steps(u,u+.119,6)],.038,.009)
            rail(gold,[side(u,.05,.045) for u in steps(0,.816,24)],.006,6)
        else:
            patch(black,[[side(u,v+t,h) for t,h in ((-.021,.007),(0,.051),(.045,.054),(.14,.002))]
                         for u,v in ((.487,.176),(.609,.069),(.743,.071),(.941,.202))])
            ribbon(nickel,side,[(.499,.201),(.61,.093)],.059,.011)


def flank(fn,race):
    # The return below the door stays separate from the rising shoulder.
    upper = curve((-.836,.081),(-.395,.276),(-.073,.34),(.453,.397),24)
    upper += curve(upper[-1],(.586,.428),(.667,.469),(.741,.489),8)[1:]
    upper += curve(upper[-1],(.799,.404),(.892,.198),(.955,.147),10)[1:]
    panel(dark,fn,[(z,.069+.024*(z+.836),v) for z,v in upper],.018,8)
    ribbon(black,fn,upper,.025,.011)
    patch(black,[[fn(z,.037+k+.132*ease((z+.8)/1.75),d)
                  for k,d in ((0,.032),(.02,.062),(.074,.064),(.12,.023))]
                 for z in steps(-.822,.942,36)])
    if race:
        # Creased Z-shaped takeoff from the rocker into the rear wheel pod.
        opening = [(-.084,.168,.183),(.236,.206,.334),(.548,.295,.58),
                   (.807,.174,.733),(.934,.143,.47)]
        insert(fn,opening,.023,cuts=8)
        patch(b.paint,[[fn(z,hi+t,d if 0<z<.9 else -.004) for t,d in
                        ((-.008,.029),(.008,.054),(.058,.04),(.128,.001))]
                       for z,lo,hi in opening])
        ribbon(alloy,fn,[(.438,.522),(.787,.755),(.92,.516)],.045,.014)
    else:
        patch(nickel,[[fn(z,k,d) for k,d in ((.078,.064),(.09+.048*t,.067),(.107+.123*t,.042))]
                      for t in steps(0,1,22) for z in [mix(-.76,.397,t)]])


def tail(c,back,race):
    # Short, fluted corner lenses frame the dark open centre. The full
    # width silver bridge belongs only to the road concept.
    strip(black,back,-.961,.961,.808,.103,.012,power=14,n=60)
    for s in sides:
        def side(u,v,h):
            return back(s*u,v,h)
        inner = .536 if race else .474
        insert(side,[(inner,.846,.851),(inner+.069,.716,.87),(.767,.754,.897),
                     (.934,.811,.929),(.982,.871,.912)],.022,centre=ruby)
        line = curve((inner+.068,.732),(.67,.747),(.821,.772),(.915,.816),22)
        line += curve(line[-1],(.968,.841),(.962,.875),(.952,.902),10)[1:]
        light_pipe(side,line,.039,.012,.82)
        for u in steps(inner+.078,.91,19):
            level = .745+.057*(u-.55)+.36*(u-.55)**2
            ribbon(ruby,side,[(u,level),(u-.025,level+.096)],.03,.006)
        # Deep cooling windows on the top face of the rear wheel pods.
        patch(dark,[[c.deck(c.z-d,s*u,.009) for u in steps(lo,hi,12)] for d,lo,hi in
                    ((.051,.363,.872),(.16,.37,.819),(.29,.39,.723),(.399,.433,.594),(.43,.47,.49))])
        if not race:
            patch(b.paint,[[c.deck(c.z-d,s*u,h*(1-u**8)) for d,h in
                           ((.129,.006),(.074,.043),(.027,.055),(.012,.032),(.009,0))]
                          for u in steps(0,.934,36)])
        else:
            panel(black,side,[(u,.181+.254*ease(u/.224),.74+.081*u**4)
                              for u in steps(0,.98,47)],.013,16)
            for d in (.14,.327,.507):
                patch(alloy,[[c.deck(c.z-d+dz-.029*t,s*(.023+.293*t),h*(1-.716*t*t))
                              for dz,h in ((-.107,.007),(-.053,.053),(.025,.065),(.032,.054),(.015,.009))]
                             for t in steps(0,1,16)])
    if race:
        # Lettering sits between the outer fence and the centre return.
        b.lettering('03',.093,nickel,lambda x,y:back(.681+x/c.w,.416+y/(c.tail-c.sill),.042))
        for u in steps(-.167,.167,8):
            ribbon(dark,back,[(u,v) for v in steps(.658,.763,6)],.028,.009)
        rail(ruby,[c.deck(c.z-d,0,.068) for d in steps(.103,.61,18)],.012,6)
    strip(black,back,-.053,.053,.145,.093,.039,power=6)
    light_pipe(back,[(0,.081),(0,.199)],.043,.008,1)


def rear_wing(height,chord,w,start):
    # The centre of the trailing edge is lower than the two raised ends.
    # Lift comes from the wing profile rather than a pair of flat end plates.
    sections = []
    for t in steps(-1,1,60):
        u = abs(t)
        rise = .044+.063*ease((u-.386)/.224)-.059*ease((u-.69)/.31)
        sections.append([(w*t,height+h+v*rise,start+v*chord+.049*u*u)
                         for v,h in ((0,.005),(.11,.024),(.306,.027),(.784,.011),(1,0),
                                     (.997,-.015),(.61,-.024),(.24,-.022),(.045,-.009))])
    rings(black,sections)
    for s in sides:
        for d in (0,.117):
            b.tube(black,(s*.402,height-.249,start+.048-d),(s*.586,height+.011,start+.189-d),.021,8)
        patch(black,[[(s*x,y,z) for x,y in ((.378,height-.252),(.407,height-.246),
                       (.591,height+.014),(.565,height+.022))] for z in (start+.032,start+.071)])
