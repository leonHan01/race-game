"""Jaguar Vision GT SV. The integrated rear aerofoil is in its resting position."""
from math import sin, cos, pi
import __main__ as b
from __main__ import patch, rings, steps, mix, ease, black, dark, alloy, glass, nickel, ruby, rail
from blender_racers import sides
from blender_sports_front import insert, ribbon, curve, running_light
from blender_sports_cars import panel
from blender_sports_rear import light_pipe, lattice

cyan = b.material('SV turquoise','1096a8',.52,.24)
indicator = b.material('SV centre light','0ea6f2',.19,.165,1.7)


def wheel(w,rim):
    # Five swept, faceted wheel covers with a short cyan arc over each gap.
    for i in range(5):
        def point(t,a,d):
            phi = i*2*pi/5+a
            return w*d,rim*t*cos(phi),rim*t*sin(phi)
        rows = ((.148,0,.303),(.38,.171,.408),(.698,.18,.549),(.861,.142,.537),(.978,.103,.493))
        rings(black,[[point(t,a+u*span,d) for u,d in
                    ((-1,.64),(-1,.965),(-.27,.993),(.88,.944),(1,.839),(1,.643))]
                    for t,a,span in rows])
        patch(nickel,[[point(t,a+u*span,d) for u,d in
                      ((-.812,.975),(-.317,1),(.273,.981),(.611,.963))]
                      for t,a,span in rows[1:]])
        rail(cyan,[point(.967,a,.995) for a in steps(.297,.884,12)],.005,5)


def front(c,face):
    # Thin oval main grille floats above the venturi channel.
    half = [(0,.343,.733),(.319,.356,.74),(.494,.407,.736),
            (.582,.529,.707),(.612,.615,.673)]
    insert(face,[(-x,l,h) for x,l,h in half[:0:-1]]+half,.023,black,dark,bevel=(.038,.059))
    lattice(face,-.491,.491,.444,.673,.027,26,5)
    insert(face,[(-.876,.061,.081),(-.491,.038,.315),(0,.05,.294),
                 (.491,.038,.315),(.876,.061,.081)],.023)
    for s in sides:
        def side(u,v,h):
            return face(s*u,v,h)
        def hood(d,u,h):
            return c.deck(c.f+d,s*u,h)
        insert(side,[(.719,.381,.431),(.827,.257,.572),(.873,.201,.589),
                     (.933,.118,.429),(.969,.112,.142)],.019)
        ribbon(black,side,curve((.679,.259),(.827,.151),(.848,.068),(.949,.122),12),.027,.029)
        # Curved turquoise lip lies ahead of the black lower blade.
        def edge(u):
            x,_,z = side(u,.02,0)
            k = ease((u-.32)/.55)
            lip = z-face(0,.02)[2]-b.nose+.084*k+.048*ease((u-.786)/.214)
            return x*(1+.034*k),c.sill+.01+.018*k,lip
        rail(cyan,[edge(u) for u in steps(.298,.967,21)],.005,5)
        ribbon(black,side,[(.322+.027*t,.292-.254*t) for t in steps(0,1,9)],.039,.009)
        insert(side,[(.636,.749,.771),(.754,.791,.872),(.868,.854,.953),(.932,.976,.998)],
               .022,centre=glass)
        running_light(side,curve((.649,.762),(.802,.803),(.889,.864),(.922,.995),22),.036,.008)
        for j in range(3):
            d = .073+.067*j
            ribbon(alloy,hood,[(0,.907-.042*j),(d,.901-.035*j),(d+.093,.849-.034*j)],.012,.005)
        # Shallow power bulge in the middle of the long, low bonnet.
        patch(b.paint,[[hood(d,u,.005+h*(1-(u/.202)**2)**2) for u in steps(0,.202,9)]
                       for d,h in ((.49,0),(.542,.019),(.795,.037),(1.076,.021),(1.29,0))])


def flank(fn):
    # Vertical fence behind the front tyre. The intake tapers into the door.
    insert(fn,[(-.913,.117,.743),(-.739,.159,.708),(-.551,.249,.641),
               (-.313,.379,.529),(-.244,.419,.472)],.019,cuts=10)
    ribbon(black,fn,[(-.884+.038*t,.088+.666*t) for t in steps(0,1,17)],.036,.029)
    ribbon(alloy,fn,[(-.842,.436),(-.614,.449),(-.346,.451)],.031,.009)
    path = curve((-.828,.105),(.069,.089),(.689,.242),(.902,.478),30)
    panel(black,fn,[(z,.033,v) for z,v in path],.021,8)
    ribbon(cyan,fn,path,.03,.007)


def rear(c,back):
    panel(black,back,[(u,.196,.897+.066*u*u) for u in steps(-.976,.976,60)],.013,16)
    ribbon(nickel,back,[(u,.693) for u in steps(-.463,.463,32)],.032,.026)
    ribbon(black,back,[(u,.737) for u in steps(-.468,.468,32)],.029,.009)
    for s in sides:
        def face(u,v,h):
            return back(s*u,v,h)
        insert(face,[(.401,.639,.719),(.653,.628,.791),(.827,.632,.872),
                     (.954,.681,.837)],.022,centre=glass)
        path = curve((.391,.703),(.621,.709),(.773,.751),(.926,.813),30)
        ribbon(ruby,face,path,.034,.027)
        light_pipe(face,path,.041,.012,.61)
        ribbon(ruby,face,[(u,.493+.073*(u-.616)) for u in steps(.621,.951,17)],.022,.009)
        ribbon(alloy,face,curve((.094,.246),(.121,.449),(.169,.488),(.204,.556),14),.032,.009)
    b.tube(indicator,back(0,.538,.022),back(0,.538,.043),.021,14)


def wing(c):
    # A horseshoe in plan, with no free-standing pedestals or rectangular tips.
    def section(u):
        f = abs(u)
        z = b.tail-.011-.141*f**3
        h = .861+.062*ease((f-.443)/.542)
        chord = .357+.147*f**3
        return [(1.086*u,h+y,z+chord*t) for t,y in
                ((-1,-.017),(-.804,.004),(-.388,.011),(-.063,.015),(0,.01),
                 (-.022,-.019),(-.607,-.027),(-1,-.039))]
    rings(black,[section(u) for u in steps(-1,1,52)])
    for s in sides:
        # The vertical panel carries the rearward extension of the wheel fairing.
        patch(black,[[(s*x,y,z) for x,y in ((.923,lo),(1.084,lo+.031),(1.093,lo+.069),
                                          (1.093,hi-.028),(1.086,hi),(.965,hi-.013),(.914,hi-.082))]
                     for z,lo,hi in ((1.664,.653,.758),(1.741,.54,.797),(1.831,.343,.855),
                                     (2.053,.364,.924),(2.333,.396,.932),(2.523,.43,.936),
                                     (2.536,.537,.936))])
        rail(cyan,[(s*1.097,.615+.165*sin(t),2.128+.168*cos(t))
                   for t in steps(-pi*.25,pi*1.75,48)],.006,5)
        b.lettering('SV',.174,nickel,lambda x,y:(s*1.097,.613+y,2.128-s*x))
        b.lettering('JAGUAR',.066,nickel,lambda x,y:(s*1.097,.844+y,2.254-s*x))
        rail(black,[c.deck(1.795,s*.084,.009),(s*.063,.845,2.025),(s*.047,.873,2.49)],.018,7)


def tail_taper():
    # Bend the lower fairings and diffuser as a unit so their seams agree.
    # Begin behind the rear wheel opening, leaving the crown and light bar fixed.
    for vertex in b.bm.verts:
        x,neg_z,y = vertex.co
        span = ease((-neg_z-1.786)/.688)
        # Preserve the two diffuser mouths around +/-570 mm.
        lift = .074+.195*ease((abs(x)-.63)/.346)
        vertex.co.z += lift*span*ease((.57-y)/.498)
