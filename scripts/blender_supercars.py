"""Mid-engine silhouettes in the shared road-car axle frame, in metres."""
from math import cos, sin, pi, sqrt
import __main__ as b
from __main__ import (box, patch, rail, tube, steps, mix, ease, black, dark, glass,
                      nickel, chrome, alloy, lettering, slab)
from blender_coachwork import Coach, strip, pod, bell
from blender_racers import sides, foil, exhausts
from blender_sports_cars import SportsCar, panel
from blender_sports_front import front_end
from blender_sports_rear import supercar_trim


class Supercar(SportsCar):
    # Each profile controls the bonnet, outer wing, cowl, tail, waist slope,
    # lateral flare, window opening and the longitudinal curve of the roof.
    profiles = {
        'f458': (.491,.556,.753,.834,.032,.099,(-.876,.809,.389),[
            (-1.121,.679,.534),(-.548,1.071,.463),(-.302,1.142,.088),(.028,1.151,0),
            (.374,1.123,-.158),(1.013,.956,-.311),(1.613,.773,-.257)]),
        'aventador': (.408,.521,.735,.847,.054,.107,(-.807,.729,.344),[
            (-1.058,.679,.495),(-.496,1.023,.479),(-.305,1.07,.064),(.043,1.074,0),
            (.412,1.065,-.057),(.921,.979,-.221),(1.764,.81,-.187)]),
        'p1': (.411,.497,.721,.76,.015,.139,(-.775,.709,.322),[
            (-1.106,.65,.535),(-.54,1.003,.475),(-.269,1.102,.186),(.008,1.126,0),
            (.283,1.095,-.212),(.782,.892,-.458),(1.242,.688,-.342)]),
        'veyron': (.617,.633,.79,.79,.018,.085,(-.804,.783,.437),[
            (-1.14,.726,.511),(-.571,1.053,.46),(-.324,1.128,.124),(.018,1.144,0),
            (.513,1.111,-.161),(.846,.959,-.638),(1.047,.752,-1.181)]),
    }

    def __init__(self):
        super().__init__()
        self.low = True
        self.sill = .106 if self.key=='aventador' else .119
        self.arch = b.r+.045
        self.shoulder = [(self.f,self.profiles[self.key][1],.495),
                         (-b.base,.796 if self.key!='veyron' else .829,0),
                         (-.51,self.belt-.036,.009),(.184,self.belt-.014,.072),
                         (b.base,.849 if self.key=='p1' else .88,0),
                         (self.z,self.tail,-.148 if self.key=='p1' else -.028)]

    def width(self,z,t):
        # Pull in the waist between the arches. The sill sits proud of the
        # doors, and each intake flares back out into the rear wheel pod.
        w = Coach.width(self,z,t)
        front = ease((-z-b.base-.186)/.68)
        if self.key!='aventador':
            w += (.058 if self.key=='veyron' else .069)*front
        pinch = bell((z-.203)/.73)*bell((t-.518)/.313)
        if self.key=='aventador':
            return w+.099*ease((-z-b.base-.174)/.77)+.037*ease((z-b.base)/.84)-.073*pinch
        if self.key=='veyron':
            return w-.008*pinch-.059*ease((z-b.base)/.806)
        if self.key=='p1':
            return w-.083*pinch-.061*ease((z-b.base)/.887)
        return w-.032*pinch

    def glass_width(self,z,h):
        r = max(0,min(1,(h-self.line(z))/(b.spec['height']-self.line(z))))
        foot,taper = {'f458':(.777,.156),'aventador':(.807,.103),
                      'p1':(.731,.224),'veyron':(.815,.131)}[self.key]
        return foot-.142*r-taper*ease((z-.29)/(self.c-.29))-.111*ease((-z-.32)/.804)

    def crown(self,z,u):
        if self.key=='aventador':
            # Crisp longitudinal fold instead of a radiused bonnet-to-wing join.
            x = abs(u)
            centre = self.height(z)-self.fender(z)+.018
            ridge = mix(centre,.031,max(0,min(1,(x-.447)/.361)))
            ridge -= .028*ease((-z-1.19)/.619)*max(0,1-abs(x-.42)/.393)
            return mix(ridge,0,max(0,(x-.808)/.192))
        base = Coach.crown(self,z,u)
        x = abs(u)
        forward = ease((-z-.815)/.674)*(1-x**14)
        if self.key=='p1':
            return base+forward*(.043*bell((x-.809)/.159)-.057*(1-x*x)**3)
        if self.key=='f458':
            return base+forward*(.036*bell((x-.783)/.18)-.028*bell((x-.481)/.12))
        return base+forward*(.025*bell((x-.72)/.196)+.019*bell(x/.281))

    def setback(self,d,u,v):
        if d>0:
            # Recess the high central outlet and fold the tail above the diffuser.
            pocket = .036*ease((.306-abs(u))/.165)*ease((v-.553)/.13)
            if self.key=='f458':
                pocket += .023*bell((v-.604)/.095)*ease((abs(u)-.15)/.15)
            if self.key=='aventador':
                pocket += .027*ease((v-.46)/.121)*ease((.743-v)/.139)*abs(u)
            if self.key=='p1':
                pocket += .038*bell((v-.51)/.138)*bell((abs(u)-.571)/.246)
            return super().setback(d,u,v)+pocket
        curve = .187*abs(u) if self.key=='aventador' else .246*abs(u)**2.9
        if self.key=='p1':
            curve += .055*bell((abs(u)-.516)/.225)*ease((v-.362)/.419)
        if self.key=='veyron':
            curve += .048*ease((abs(u)-.168)/.217)
        opening = ease((abs(u)-.29)/.23)*bell((v-.337)/.249)
        depth = .062 if self.key in ('p1','aventador') else .026
        return curve+.048*max(0,1-v/.23)**2+.126*max(0,(v-.584)/.416)**2+depth*opening

    def arch_liner(self,s,x,y,z):
        if z>0 or self.key=='veyron':
            return super().arch_liner(s,x,y,z)
        # The inboard edge of the wheel tub follows the underside of the
        # bonnet. Preserve full arch height above the tyre shoulder.
        def inner(distance):
            hood = self.deck(z,distance/self.width(z,1))[1]
            return s*distance,min(y,hood-.024),z
        return [inner(.491),inner(.597),inner(.683),(x,y,z)]

    def intakes(self,s):
        def door(z,t,h):
            return self.side(s,z,mix(self.sill,self.fender(z),t),h)
        if self.key=='aventador':
            panel(dark,door,[(-.138,.145,.169),(.23,.146,.434),(.59,.144,.753),
                             (.797,.341,.843),(.85,.585,.738)],.012)
            patch(b.paint,[[door(-.131+.904*t,.145+.698*t+dt,h)
                            for dt,h in [(-.029,.009),(.004,.057),(.048,.003)]]
                           for t in steps(0,1,19)])
            panel(black,door,[(.418,.855,.87),(.569,.806,.939),(.849,.791,.983),
                              (1.074,.845,.965),(1.217,.953,.968)],.011)
            for z in [.648,.757,.866]:
                rail(alloy,[door(z+.06*t,.829+.118*t,.018) for t in steps(0,1,4)],.006,4)
        elif self.key=='p1':
            # A carbon blade curves through the door below the raised intake lip.
            rows = []
            for t in steps(0,1,24):
                z = -.876+1.731*t
                rows.append((z,.129+.183*t**3,.14+.796*t**1.6))
            panel(black,door,rows,.011)
            panel(dark,door,[(.308,.361,.373),(.504,.334,.518),(.712,.347,.722),(.8,.49,.774)],.023)
            patch(b.paint,[[door(z,hi+offset,h) for offset,h in
                          [(-.045,.027),(-.024,.066),(.011,.061),(.037,.002)]] for z,_,hi in rows])
            rail(alloy,[door(z,lo+.023,.027) for z,lo,_ in rows],.008,5)
        elif self.key=='veyron':
            # The contrasting centre section turns up behind the door.
            rows = []
            for t in steps(0,1,29):
                z = -.915+1.793*t
                rows.append((z,.069+.678*(1-sqrt(max(0,1-t**5))),.993-.106*t**3))
            panel(black,door,rows,.009)
            rail(nickel,[door(z,lo,.017) for z,lo,_ in rows],.009,6)
            strip(dark,door,.467,.861,.582,.237,.026,tilt=.133,power=2)
            rail(nickel,[door(z,hi,.015) for z,lo,hi in rows],.006,5)
            for t in [.483,.576,.669]:
                rail(alloy,[door(z,t+.37*(z-.698),.034) for z in steps(.591,.805,6)],.006,5)
        else:
            patch(b.paint,[[door(-.854+1.732*t,.268+.598*t**1.71+dv,h)
                           for dv,h in [(-.061,.001),(-.014,.028),(.006,.029),(.028,.003)]]
                           for t in steps(0,1,25)])
            panel(dark,door,[(.514,.136,.144),(.715,.135,.29),(.849,.166,.393)],.011)
        patch(black,[[door(z,t,h) for t,h in [(.122,.002),(.055,.069),(.014,.061)]]
                     for z in steps(-.864,.862,17)])

    def nose_trim(self):
        front_end(self)
        for s in sides:
            self.intakes(s)

    def centre_outlet(self):
        # A broad single rolled surround encloses the two flame origins.
        x,y,z = b.spec['exhaustX'],b.spec['exhaustY'],self.z-b.spec['exhaustInset']
        if self.key=='aventador':
            w,h = x+.076,.079
            corners = [(1,0),(.691,1),(-.691,1),(-1,0),(-.79,-1),(.79,-1)]
        elif self.key=='p1':
            w,h = x+.083,.068
            corners = [(1,.34),(.919,.823),(.644,1),(-.644,1),(-.919,.823),(-1,.34),
                       (-.873,-.613),(-.723,-.893),(-.414,-1),(.414,-1),(.723,-.893),(.873,-.613)]
        else:
            w,h = x+.082,.068
            corners = [(1,.582),(.941,.849),(.733,1),(-.733,1),(-.941,.849),(-1,.582),
                       (-.811,-.766),(-.691,-1),(.691,-1),(.811,-.766)]
        def loop(k,d):
            return [(w*u*k,y+h*v*k,z+d) for u,v in corners+[corners[0]]]
        patch(black,[loop(1.29,-.118),loop(1.27,-.009),loop(1.075,-.007)])
        patch(nickel,[loop(1.075,-.007),loop(1,0),loop(.928,.001)])
        patch(alloy,[loop(.928,.001),loop(.864,-.002)])
        patch(dark,[loop(.864,-.002),loop(.001,-.002)])
        if self.key=='aventador':
            for side in sides:
                for level in (-.031,.031):
                    patch(alloy,[[(side*.057+r*cos(t),y+level+r*sin(t),z+.001)
                                  for t in steps(0,2*pi,14)] for r in (.024,.029)])

    def tail_trim(self):
        def end(u,v,h):
            return self.bumper(1,u,v,h)
        self.diffuser(end)
        supercar_trim(self,end)
        if self.key=='p1':
            for s in sides:
                slab(black,[(s*.469,y,z) for y,z in [(.733,1.758),(.719,1.937),
                     (.976,2.183),(.972,2.091)]],(.023*s,0,0),.005)
            foil(black,.836,.949,2.025,.212,.054,.054)
            self.centre_outlet()
        elif self.key=='f458':
            exhausts(radius=.052)
            z = self.z-b.spec['exhaustInset']
            tube(chrome,(0,.318,z-.106),(0,.318,z),.05,20)
            tube(dark,(0,.318,z),(0,.318,z+.002),.043,20)
        else:
            self.centre_outlet()
        title = {'f458':'458  ITALIA','aventador':'AVENTADOR','p1':'P1','veyron':'VEYRON'}[self.key]
        plaque = self.sill+.478*(self.tail-self.sill)
        box(black,(0,plaque,self.z-.054),(.394,.093,.023),.009)
        lettering(title,.069,nickel,lambda u,v:(u,plaque+v,self.z-.04))
        # Transverse louvers and exposed intake pods.
        start = self.c+.139
        if self.key=='veyron':
            foil(b.paint,.735,.819,1.824,.216,.036,.039)
            for s in sides:
                pod(nickel,self.deck(1.481,s*.474,.045),(.105,.084,.261))
                pod(dark,self.deck(1.338,s*.474,.084),(.088,.053,.142))
        if self.key=='f458':
            patch(glass,[[self.deck(z,u,.008) for u in steps(-.496,.496,18)]
                         for z in steps(start,self.z-.202,9)])
            for s in sides:
                for z in steps(start,self.z-.213,4):
                    strip(black,lambda u,v,h:self.deck(v,s*u,h),.542,.701,z,.02,.009,n=8)
            return
        for i in range(6):
            z = mix(start,self.z-.137,i/5)
            span = .344 if self.key=='veyron' else .623-.046*i if self.key=='aventador' else .484
            patch(black,[[self.deck(z+dz,u,h) for u in steps(-span,span,14)]
                         for dz,h in [(-.038,.007),(.021,.028),(.036,.005)]])
