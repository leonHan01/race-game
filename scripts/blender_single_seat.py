"""Single-seat prototype. Coordinates in metres about the axle midpoint."""
from math import cos, sin, pi
import __main__ as b
from blender_coachwork import pod
from __main__ import (mix, ease, steps, patch, rings, rail, tube, lathe, slab,
                      black, dark, alloy, nickel, ruby, white)
from blender_racers import exhausts, sides
from blender_sports_cars import panel
from blender_sports_front import running_light, ribbon, curve
from blender_sports_rear import light_pipe


def wheel(w,rim,orange):
    # Thin radial vanes, a dished centre and a separate central locking ring.
    for i in range(20):
        angle = pi*i/10
        rings(alloy,[[(w*x,rim*t*cos(a+angle),rim*t*sin(a+angle))
                      for a,x in ((-d,h-.13),(-d,h),(.6*d,h+.018),(d,h-.14))]
                     for t,d,h in ((.21,.092,.76),(.39,.059,.849),(.86,.036,.938),(1,.021,.942))])
    lathe(nickel,[(.95*w,rim-.008),(.993*w,rim-.008),(.999*w,rim+.002),(.941*w,rim+.003)],56)
    lathe(orange,[(.941*w,.046),(.974*w,.047),(.977*w,.058),(.94*w,.059)],36)


def flank(fn):
    # Upper air channel and the rising lower blade meet behind the front arch.
    def level(t):
        return .176+.394*t+.097*sin(pi*t)
    def point(t,v,h):
        # Return the blade into the body before it reaches either arch.
        return fn(mix(-1.021,1.014,t),v,.009+(h-.009)*sin(pi*t)**1.3)
    ts = steps(0,1,52)
    for mat,levels,h in ((black,lambda t:(.092+.035*t,.304+.602*t+.221*sin(pi*t)),.013),
                         (dark,lambda t:(level(t)+.028,.291+.572*t+.195*sin(pi*t)),.02)):
        panel(mat,point,[(t,*levels(t)) for t in ts],h,12)
    # A twisted blade with a satin leading edge below the aperture.
    patch(nickel,[[point(t,level(t)+k*sin(pi*t)*.218,h) for k,h in
                  ((-1,.032),(-.62,.078),(-.08,.11),(0,.096))]
                 for t in ts])
    rail(nickel,[point(t,level(t),.102) for t in ts],.005,5)
    for t in (.807,.841,.875):
        ribbon(black,point,[(t-.029,.615),(t,.759)],.033,.009)


def nose(c,front,orange):
    # The dark opening descends from a shallow V between the wheel pods.
    def top(x):
        return .589+.166*ease(x/.767)
    def foot(x):
        return .037+.105*(1-ease((x-.163)/.438))+.088*ease((x-.683)/.083)
    xs = steps(-.766,.766,72)
    panel(dark,front,[(u,foot(abs(u)),top(abs(u))) for u in xs],.013,12)
    rail(orange,[front(u,foot(abs(u)),.038) for u in xs],.006,6)
    rail(black,[front(u,top(abs(u)),.025) for u in xs],.016,7)
    ribbon(black,front,[(0,.138),(0,.56)],.029,.019)
    for s in sides:
        def face(u,v,h):
            return front(s*u,v,h)
        for v,k in ((.234,-.051),(.322,.079),(.47,-.04)):
            rail(black,[face(.14+.503*t,v+k*t,.028) for t in steps(0,1,14)],.012,6)
        for a,d in ((.138,.052),(.597,.041),(.742,-.14)):
            rail(black,[face(a+d*t,.149+.433*t,.032) for t in steps(0,1,9)],.014,7)
        path = [(u,top(u)+.039) for u in steps(.429,.709,17)]
        ribbon(black,face,path,.039,.047)
        running_light(face,path,.052,.009)
        # Dark inner return separates the silver pods from the bonnet.
        patch(black,[[face(.766-.179*t+d,.133+.854*t,.022) for d in (0,.022,.042)]
                     for t in steps(0,1,24)])
        def hood(z,u,h):
            return c.deck(z,s*u,h)
        for j in range(3):
            z = -1.862+.097*j
            patch(black,[[hood(z+.028*t+dz,.619+.104*t,h) for dz,h in
                         ((-.024,.004),(.014,.02),(.026,.003))]
                         for t in steps(0,1,11)])


def tail(c,back,orange):
    # The two large floor tunnels terminate just below the exhaust bridge.
    panel(black,back,[(u,.113,.861+.101*u*u) for u in steps(-.967,.967,90)],.012,26)
    for s in sides:
        def face(u,v,h):
            return back(s*u,v,h)
        path = curve((.109,.541),(.25,.728),(.602,.658),(.858,.738),28)
        ribbon(alloy,face,path,.034,.011)
        light = curve((.151,.828),(.397,.806),(.691,.836),(.877,.914),28)
        ribbon(ruby,face,light,.032,.031)
        light_pipe(face,light,.04,.009,.25)
        # Slim reflective facets trailing each light guide.
        for i in range(9):
            u = .242+i*.049
            ribbon(ruby,face,[(u,.789),(u+.046,.823+.053*u*u)],.037,.006)
        rail(black,[face(.855+.093*t,.221+.661*t,.036) for t in steps(0,1,19)],.021,6)
        for z in steps(c.c+.119,c.z-.302,6):
            patch(black,[[c.deck(z+d,s*u,y) for d,y in ((-.027,.005),(.016,.024),(.028,.005))]
                         for u in steps(.111,.414,10)])
        x = s*b.spec['exhaustX']
        y = b.spec['exhaustY']
        z = b.tail-b.spec['exhaustInset']
        # Shrouded outlets project from the bridge, leaving an air gap between tips.
        patch(alloy,[[(x+r*cos(a),y+r*sin(a),z+d) for a in steps(0,2*pi,36)]
                     for d,r in ((-.093,.063),(-.026,.063),(-.018,.059),(-.018,.053))])
        patch(black,[[(s*x,h,z) for x,h,z in ((.758,.701,2.176),(.917,.556,2.203),(.967,.578,2.233))],
                     [(s*x,h,z) for x,h,z in ((1.014,.985,2.295),(1.029,.999,2.303),(1.038,.997,2.309))]])
    exhausts(radius=.056,rim_finish=nickel)
    # The centre rain lamp sits between the outlets and the lower keel.
    b.box(black,(0,.328,2.379),(.124,.132,.041),.011)
    for i in range(-2,3):
        for j in range(-2,3):
            y = .328+j*.019
            tube(ruby,(i*.019,y,2.397),(i*.019,y,2.402),.0075,7)
    slab(black,[(-.008,h,z) for h,z in ((.697,1.314),(.807,1.347),(.846,1.956),
              (.889,2.189),(.716,2.312))],(.016,0,0))


def wing(orange):
    # The small inlet sits above the driver and flows into the centre spine.
    rings(black,[[(w*cos(a),y+h*sin(a),z) for a in steps(0,2*pi,20)[:-1]]
                 for z,w,y,h in ((.154,.081,1.057,.051),(.223,.091,1.054,.059),
                                 (.428,.093,1.014,.069),(.726,.072,.921,.067),
                                 (1.092,.064,.849,.048),(1.455,.03,.735,.039))])
    pod(dark,(0,1.074,.153),(.064,.027,.004),13)
    rail(alloy,[(.066*cos(a),1.074+.028*sin(a),.149) for a in steps(0,2*pi,27)],.0025,5)
    # The main plane sits on the outer shoulders, dipping between the tips.
    def section(u,t,h):
        return (1.042*u,.891+.103*ease((abs(u)-.46)/.429)+.065*t+h,
                1.875+.442*t+.039*u*u)
    us = steps(-1,1,48)
    rings(black,[[section(u,t,h) for t,h in ((0,0),(.09,.027),(.43,.024),
                 (1,.003),(1,-.011),(.42,-.017),(.089,-.016))] for u in us])
    rail(orange,[section(u,1,.003) for u in us],.007,6)
    for s in sides:
        # Leaned endplates, broad where they carry the load into the wheel pods.
        def x(y):
            return .921+.278*(y-.681)
        rows = [(.513,1.991,2.23),(.698,1.767,2.34),(.818,1.666,2.364),
                (1.013,1.949,2.373),(1.096,2.074,2.344),(1.113,2.246,2.321)]
        rings(black,[[(s*(x(y)+d),y,z) for z,d in ((a,0),(a+.02,.009),
                     (q,.008),(q,-.012),(a+.02,-.016))] for y,a,q in rows])
        b.lettering('91',.167,white,lambda u,v:(s*(x(.948+v)+.012),.948+v,2.135-s*u))
