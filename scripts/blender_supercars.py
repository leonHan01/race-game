"""Mid-engine silhouettes in the shared road-car axle frame, in metres."""
from math import cos, sin, pi, sqrt
import __main__ as b
from __main__ import (box, patch, rail, tube, steps, mix, ease, black, dark, glass,
                      nickel, chrome, alloy, lettering, slab)
from blender_coachwork import Coach, strip, pod, bell, hermite
from blender_racers import sides, foil, exhausts
from blender_sports_cars import SportsCar, panel
from blender_sports_front import front_end
from blender_sports_rear import supercar_trim


class Supercar(SportsCar):
    # Each profile controls the bonnet, outer wing, cowl, tail, waist slope,
    # lateral flare, window opening and the longitudinal curve of the roof.
    profiles = {
        'f458': (.512,.54,.799,.896,.036,.047,(-.965,.941,.429),[
            (-1.257,.77,.428),(-.618,1.072,.365),(-.294,1.14,.101),(.018,1.151,0),
            (.327,1.122,-.16),(.927,.998,-.198),(1.581,.883,-.135)]),
        'aventador': (.498,.516,.81,.847,.059,.09,(-.864,.765,.356),[
            (-1.119,.832,.416),(-.675,.994,.265),(-.313,1.063,.077),(.014,1.074,0),
            (.466,1.056,-.084),(1.064,.952,-.211),(1.712,.829,-.149)]),
        'p1': (.437,.504,.759,.76,.018,.068,(-.847,.764,.322),[
            (-1.163,.728,.441),(-.587,1.008,.397),(-.284,1.096,.176),(.024,1.126,0),
            (.297,1.092,-.214),(.787,.909,-.403),(1.286,.723,-.266)]),
        'veyron': (.586,.624,.831,.79,.017,.119,(-.818,.859,.437),[
            (-1.128,.816,.441),(-.594,1.044,.362),(-.289,1.119,.144),(.136,1.144,0),
            (.549,1.119,-.15),(.863,1.011,-.578),(1.154,.807,-.593)]),
    }

    def __init__(self):
        super().__init__()
        self.low = True
        self.sill = .106 if self.key=='aventador' else .119
        self.arch = b.r+{'f458':.031,'aventador':.026,'p1':.03,'veyron':.034}[self.key]
        if self.key=='p1':
            self.shoulder = [(self.f,.504,.276),(-1.74,.695,.193),(-1.288,.76,0),
                             (-.594,.755,.005),(.345,.776,.042),(1.422,.818,0),
                             (1.83,.757,-.176),(self.z,self.tail,.06)]
        elif self.key=='aventador':
            self.single_pane = False
            self.post_rake = -.017
            self.shoulder = [(self.f,.516,.421),(-1.826,.698,.233),(-1.23,.793,.104),
                             (-.534,.757,.015),(.138,.79,.078),(1.253,.954,.011),(self.z,self.tail,-.18)]
        elif self.key=='veyron':
            self.shoulder = [(self.f,.624,.473),(-1.617,.779,.212),(-1.116,.827,0),
                             (-.18,.829,.014),(1.219,.871,0),(self.z,self.tail,-.112)]
        else:
            # A low front wing and a rising, nearly full-width rear deck.
            self.shoulder = [(self.f,.54,.486),(-1.61,.765,.228),(-1.26,.797,0),
                             (-.57,.799,.019),(.23,.838,.078),(1.42,.92,.009),
                             (self.z,.896,-.154)]

    def window_band(self,z):
        if self.key!='aventador':
            return super().window_band(z)
        # Rake the front edge into a narrow mirror triangle. The rear
        # glass ends above the intake instead of rounding over the arch.
        start,end,_ = self.side_window
        low = self.line(z)+self.lower_seal+.055*ease((z-.401)/.364)
        low += .061*ease((start+.256-z)/.256)
        high = self.roof_edge(z)-self.upper_seal
        high -= .099*ease((-.362-z)/.502)+.094*ease((z-end+.167)/.167)
        return min(low,high-.012),high

    def height(self,z):
        if self.key=='f458':
            return hermite([(self.f,self.nose,.542),(-1.92,.691,.258),(-1.43,.801,.223),
                            (-1.21,.848,.139),(.54,.883,.058),(1.463,.93,0),
                            (self.z,self.tail,-.151)],z)
        if self.key=='p1':
            # Carry the canopy tangent through the spine between the raised haunches.
            return hermite([(self.f,self.nose,.581),(-1.92,.64,.29),(-1.374,.716,.095),
                            (-.59,.769,.035),(1.194,.766,-.124),(1.796,.668,0),
                            (self.z,self.tail,.234)],z)
        if self.key=='aventador':
            return hermite([(self.f,self.nose,.424),(-1.94,.707,.254),(-1.257,.803,.116),
                            (-.517,.76,0),(.572,.846,.115),(1.479,.931,0),(self.z,self.tail,-.118)],z)
        return hermite([(self.f,self.nose,.427),(-1.78,.728,.336),(-1.115,.846,.088),
                        (1.294,.882,0),(self.z,self.tail,-.199)],z)

    def width(self,z,t):
        # Pull in the waist between the arches. The sill sits proud of the
        # doors, and each intake flares back out into the rear wheel pod.
        w = Coach.width(self,z,t)
        front = ease((-z-b.base-.186)/.68)
        waist = ease((1.193-abs(z))/.66)
        pinch = bell((z-.203)/.73)*bell((t-.518)/.313)
        if self.key=='aventador':
            return (w+.042*front-.092*bell((z+2.029)/.239)-.028*pinch
                    -.044*bell((z-1.91)/.246)+.023*waist*bell((z+.186)/.488))
        if self.key=='veyron':
            return (w+.052*front-.081*bell((z+1.975)/.183)-.059*ease((z-b.base)/.806)
                    -.026*pinch-.061*bell((z-1.792)/.231)-.009*waist)
        if self.key=='p1':
            return (w+.038*front-.112*bell((z+2.012)/.222)-.026*pinch
                    +.024*waist-.082*bell((z-1.927)/.188)-.025*ease((z-b.base)/.8))
        # The 458 door panels run nearly flush with the outer arch at the
        # belt. Restrict the undercut to the bottom third of the door.
        # Start tapering in front of the tyre instead of waiting for the
        # bumper seam. Fade back into the original lamp mounting section.
        tuck = .046*bell((z+1.98)/.212)*ease((z-self.f)/.201)
        return (w+waist*(.027+.011*bell((t-.69)/.211)-.018*bell((t-.384)/.149))
                +.048*front-tuck-.018*bell((z-1.776)/.19)+.022*ease((z-1.48)/.56))

    def glass_width(self,z,h):
        r = max(0,min(1,(h-self.line(z))/(b.spec['height']-self.line(z))))
        foot,taper = {'f458':(.849,.132),'aventador':(.807,.103),
                      'p1':(.731,.224),'veyron':(.815,.131)}[self.key]
        if self.key=='p1':
            return foot-.219*r-taper*ease((z-.232)/(self.c-.232))-.106*ease((-z-.35)/.82)
        if self.key=='veyron':
            return foot-.222*r-.163*ease((z-.404)/.782)-.113*ease((-z-.36)/.78)
        if self.key=='f458':
            return foot-.214*r-taper*ease((z-.417)/(self.c-.417))-.169*ease((-z-.32)/.921)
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
            return base+forward*(.009*bell((x-.809)/.159)-.017*(1-x*x)**3)
        if self.key=='f458':
            # Preserve a shallow channel inboard of the headlamp spines.
            return base+forward*(.012*bell((x-.811)/.129)-.017*bell((x-.577)/.143))
        return base+forward*(.009*bell((x-.716)/.196)+.012*bell(x/.281))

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
            panel(dark,door,[(.128,.172,.197),(.281,.15,.54),(.457,.149,.828),
                             (.684,.226,.836),(.802,.46,.81),(.881,.753,.789)],.014)
            # The outer edge is a folded blade, with a deep black return.
            patch(black,[[door(z+dz,t,h) for dz,h in [(-.053,.018),(-.025,.056),(0,.004)]]
                         for z,t in [(.457,.15),(.68,.223),(.765,.347),(.824,.544),(.884,.788)]])
            patch(b.paint,[[door(.116+.335*t,.149+.692*t+dt,h)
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
                rows.append((z,.096+.082*t**3,.122+.806*t**1.37))
            panel(black,door,rows,.011)
            panel(dark,door,[(.308,.361,.373),(.504,.334,.518),(.712,.347,.722),(.8,.49,.774)],.023)
            patch(black,[[door(z,hi+offset,h) for offset,h in
                          [(-.045,.027),(-.024,.066),(.011,.061),(.037,.002)]] for z,_,hi in rows])
            rail(alloy,[door(z,lo+.023,.027) for z,lo,_ in rows],.008,5)
        elif self.key=='veyron':
            # The contrasting centre section turns up behind the door.
            rows = []
            for t in steps(0,1,29):
                z = -.915+1.793*t
                rows.append((z,.147+.607*(1-sqrt(max(0,1-t**3))),.993-.112*t**3))
            panel(alloy,door,rows,.009)
            rail(nickel,[door(z,lo,.017) for z,lo,_ in rows],.009,6)
            # Slim crescent at the rear edge of the contrasting door skin.
            panel(dark,door,[(.512,.366,.396),(.632,.455,.493),(.744,.542,.667),
                             (.817,.631,.818),(.853,.784,.827)],.021)
            rail(nickel,[door(z,hi,.015) for z,lo,hi in rows],.006,5)
            rail(dark,[door(.463-.185*t,.987-.737*t,.014) for t in steps(0,1,16)],.004,5)
        else:
            patch(b.paint,[[door(-.854+1.732*t,.247+.571*t**1.71+dv,h)
                           for dv,h in [(-.081,.001),(-.019,.011),(.006,.013),(.031,.003)]]
                           for t in steps(0,1,25)])
            panel(dark,door,[(.41,.129,.14),(.652,.126,.274),(.852,.142,.437)],.012)
            # Roll the lower sill into the triangular rear brake duct.
            patch(b.paint,[[door(z,t+dt,h) for dt,h in [(-.024,.019),(.011,.041),(.05,.004)]]
                           for z,t in [(.397,.136),(.538,.215),(.652,.277),(.852,.438)]])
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
                slab(black,[(s*.469,y,z) for y,z in [(.685,1.589),(.662,1.768),
                     (.976,2.014),(.972,1.922)]],(.023*s,0,0),.005)
            foil(black,.836,.949,1.889,.212,.054,.054)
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
            start = self.c+.019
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
