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
            # Road 458. Keep the GT cars using the family template above.
            # The swept windscreen corners tuck under the bonnet between
            # the front wings. Keep the centre of the screen ahead of them.
            self.a = -1.187
            self.roof = [(self.a,.757,.493),*self.roof[1:]]
            # The short quarter light ends well ahead of the rear wheel.
            self.side_window = (-.909,.681,.268)
            self.post_rake = .009
            self.painted_rocker = True
            self.shoulder = [(self.f,.54,.486),(-1.61,.765,.228),
                             (-1.21,.793,-.02),(-.65,.769,-.006),(.19,.784,.023),
                             (.745,.845,.14),(1.395,.914,0),(1.817,.903,-.063),
                             (self.z,.896,-.04)]

    def window_band(self,z):
        if self.key=='f458':
            # The two seals converge at the tip of the sail panel. The
            # lower edge rises at the post while the upper edge rolls down.
            low = hermite([(-.909,.819,-.07),(-.694,.809,.013),(-.22,.832,.079),
                           (.219,.872,.117),(.423,.919,.328),(.681,1.005,.282)],z)
            high = hermite([(-.909,.834,.604),(-.576,1.013,.47),(-.248,1.1,.107),
                            (-.04,1.112,0),(.295,1.094,-.103),(.681,1.021,-.285)],z)
            high = min(high,self.roof_edge(z)-.017)
            return min(low,high-.009),high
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
            return hermite([(self.f,self.nose,.542),(-1.92,.691,.258),(-1.43,.773,.111),
                            (-1.21,.793,.046),(.48,.813,.06),(1.463,.924,0),
                            (self.z,self.tail,-.052)],z)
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
        waist = ease((1.193-abs(z))/.66)
        pinch = bell((z-.203)/.73)*bell((t-.518)/.313)
        # Taper continuously from the wheel to the nose. Anchor the two
        # bonnet projectors at their optical centres and the Veyron at its
        # bumper plane. Keep the transverse section of the rolled edge.
        join = -b.base-.235
        if z < join:
            if self.key=='f458':
                stations = [(self.f,.8325,.286),(-2.22,.873,.126),(-1.944,.899,.067)]
            elif self.key=='aventador':
                stations = [(self.f,.8664,.145), (self.f+.096,.88016,.133), (-1.885,.943,.112)]
            elif self.key=='p1':
                stations = [(self.f,.765,.084), (self.f+.326,.7959,.157), (-1.755,.895,.248)]
            else:
                stations = [(self.f,.85538,.079), (-1.987,.88,.141), (-1.758,.931,.154)]
            stations.append((join,Coach.width(self,join,1),0))
            w += hermite(stations,z) - Coach.width(self,z,1)
        if self.key=='aventador':
            return (w-.028*pinch
                    -.044*bell((z-1.91)/.246)+.023*waist*bell((z+.186)/.488))
        if self.key=='veyron':
            return (w-.059*ease((z-b.base)/.806)
                    -.026*pinch-.061*bell((z-1.792)/.231)-.009*waist)
        if self.key=='p1':
            return (w-.026*pinch
                    +.024*waist-.082*bell((z-1.927)/.188)-.025*ease((z-b.base)/.8))
        # The 458 door panels run nearly flush with the outer arch at the
        # belt. Restrict the undercut to the bottom third of the door.
        # A shallow crease runs below the mirror and climbs over the
        # rear wheel. Form it in the skin so the reflection stays continuous.
        ridge = .824-.075*ease((z+.78)/.98)+.148*ease((z-.19)/.814)
        fold = .011*bell((t-ridge)/.071)-.006*bell((t-ridge+.127)/.12)
        fold += .011*bell((t-.685)/.24)
        return (w+waist*(.027+fold-.009*bell((t-.384)/.173))
                -.012*ease((z-1.48)/.34)+.034*ease((z-1.48)/.615))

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
            fold = mix(ridge,0,max(0,(x-.808)/.192))
            # Round the return outboard of the headlamp, keeping the crease
            # alongside the bonnet and a common edge with the bumper.
            if x <= .808 or z >= -1.585:
                return fold
            return mix(fold,.031*(1-ease((x-.808)/.192)),ease((-z-1.585)/.30))
        base = Coach.crown(self,z,u)
        x = abs(u)
        forward = ease((-z-.815)/.674)*(1-x**14)
        if self.key=='p1':
            return base+forward*(.009*bell((x-.809)/.159)-.017*(1-x*x)**3)
        if self.key=='f458':
            # Preserve a shallow channel inboard of the headlamp spines.
            dip = .063*ease((.737-x)/.282)*ease((-z-1.939)/.425)
            return base+forward*(.012*bell((x-.811)/.129)-.017*bell((x-.577)/.143))-dip
        return base+forward*(.009*bell((x-.716)/.196)+.012*bell(x/.281))

    def setback(self,d,u,v):
        if d>0:
            # Recess the high central outlet and fold the tail above the diffuser.
            pocket = .036*ease((.306-abs(u))/.165)*ease((v-.553)/.13)
            if self.key=='f458':
                # End the recess at the grille. Roll the outer bumper into
                # the quarter panel without a second step under the lamp.
                wrap = ease((abs(u)-.755)/.245)
                grille = ease((abs(u)-.15)/.15)*ease((.952-abs(u))/.244)
                pocket += .023*bell((v-.604)/.095)*grille
                pocket -= wrap*(.024*ease(v/.25)+.009*bell((v-.592)/.187))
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
        # Bring the centre of the nose forward inside the fixed headlamps.
        roll = .126
        if self.key=='f458':
            roll -= .102*ease((.641-abs(u))/.32)
            # Reduce the double setback where the bonnet rolls into the
            # bumper. Keep the projector and the centre of the nose fixed.
            corner = ease((abs(u)-.743)/.257)
            roll -= .071*corner
            curve -= .058*corner*ease((.819-v)/.291)
        return curve+.048*max(0,1-v/.23)**2+roll*max(0,(v-.584)/.416)**2+depth*opening

    def fair_skin(self,vertices):
        # Relax only the welded corners, before adding the lenses, grille,
        # arch returns or trim. Keep the silhouette and the lamp beds fixed.
        points = []
        for v in vertices:
            x,z,h = abs(v.co.x),-v.co.y,v.co.z
            if z<0:
                w = ease((-z-1.709)/.37)*ease((x-.674)/.161)*ease((h-.26)/.146)
            else:
                w = ease((z-1.703)/.225)*ease((x-.682)/.187)*ease((h-.194)/.232)
            if w<=0 or v.is_boundary or not v.link_edges:
                continue
            edges = v.link_edges
            for edge in edges:
                if edge.is_manifold:
                    b.round_edges.add(edge)
            points.append((v,[e.other_vert(v) for e in edges],.6*w/len(edges)))
        # A simultaneous update keeps the two flanks symmetric and avoids
        # pulling vertices toward the first side visited by the exporter.
        for _ in range(20):
            changes = []
            for v,near,k in points:
                co = v.co.copy()
                for p in near:
                    co += (p.co-v.co)*k
                changes.append((v,co))
            for v,co in changes:
                v.co = co

    def build(self):
        if self.key!='f458':
            return super().build()
        start = len(b.bm.verts)
        super().build()
        # Turn up the diffuser behind the wheel. The bumper and plate
        # project aft of the three outlets, tapering back below the lamps.
        for v in list(b.bm.verts)[start:]:
            x,back,h = v.co
            turn = ease((-back-1.684)/.369)*ease((.259-h)/.176)
            bumper = ease((-back-1.79)/.20)*ease((h-.37)/.085)*ease((.695-h)/.145)
            # Turn the outboard haunch in earlier without shifting the
            # rear axle, round lenses, plate or triple exhaust.
            corner = ease((abs(x)-.791)/.181)*ease((-back-1.71)/.26)
            v.co.y += .035*corner
            v.co.z += .092*turn
            v.co.y += .119*turn-.040*bumper*ease((.865-abs(x))/.51)

    def wing_mirror(self,s,z):
        if self.key!='f458':
            return super().wing_mirror(s,z)
        # A swept, painted stalk grows out of the forward door corner.
        b.rings(b.paint,[[(s*(x+dx*w),y,c+dz*r) for dx,dz in
                         [(-1,-.4),(-.6,-1),(.64,-1),(1,-.3),(.83,.85),(-.75,1)]]
                         for x,y,c,w,r in [(.93,.729,z-.026,.048,.067),
                                           (.952,.807,z-.012,.029,.048),
                                           (.983,.861,z+.046,.031,.047)]])
        pod(b.paint,(s*.986,.871,z+.059),(.096,.059,.094),20)
        pod(black,(s*.989,.865,z+.112),(.083,.041,.045),16)
        pod(nickel,(s*.989,.865,z+.124),(.078,.035,.035),16)

    def arch_liner(self,s,x,y,z):
        if z>0 or self.key=='veyron':
            return super().arch_liner(s,x,y,z)
        # The inboard edge of the wheel tub follows the underside of the
        # bonnet. Preserve full arch height above the tyre shoulder.
        def inner(distance):
            hood = self.deck(z,distance/self.width(z,1))[1]
            return s*distance,min(y,hood-.024),z
        return [inner(.491),inner(.597),inner(.683),(x,y,z)]

    def door(self,s):
        if self.key!='f458':
            return super().door(s)
        # The pull is tucked under the quarter window. The shut line turns
        # forward at the bottom and follows the top of the rocker.
        def skin(z,y,h=.006):
            return self.side(s,z,y,h)
        edge = [skin(-.898+.034*t,.772-.508*t) for t in steps(0,1,14)]
        edge += [skin(-.864+.047*(1-cos(t)),.264-.05*sin(t)) for t in steps(.1,pi/2,6)]
        edge += [skin(z,.214+.019*(z+.817),.012) for z in steps(-.80,.144,20)]
        edge += [skin(.144+.11*sin(t),.32-.088*cos(t)) for t in steps(.1,1.35,8)]
        edge += [skin(.251+.085*t+.039*sin(pi*t),.305+.481*t) for t in steps(.02,1,18)]
        rail(dark,edge,.0026,5)
        z,y = .335,.89
        rail(dark,[edge[-1],(s*(self.glass_width(z,y)+.003),y,z)],.0025,5)
        pod(dark,skin(.273,.758,.005),(.014,.016,.073),12)
        pod(b.paint,skin(.276,.764,.014),(.017,.014,.067),14)
        # Enamel wing shield, in the narrow panel behind the arch.
        from blender_sports_wheels import finishes
        for material,size,h in [(dark,1,.006),(finishes['f458'],.87,.008)]:
            vertices = [skin(-.978+z*size,.722+y*size,h) for z,y in
                        [(-.034,.036),(.034,.036),(.031,-.008),(.02,-.029),
                         (0,-.046),(-.02,-.029),(-.031,-.008)]]
            b.piece(material,vertices[::s],[tuple(range(len(vertices)))])
        for path in [[(-.013,.013),(-.006,.02),(.002,.006),(.01,-.006),(.007,-.021)],
                     [(.007,-.007),(-.006,-.004),(-.016,.002)],[(.01,-.006),(.018,.008)]]:
            rail(dark,[skin(-.978+s*z,.72+y,.011) for z,y in path],.004,5)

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
            # A rolled intake lip curves up out of the lower chrome strip.
            crescent = [(.417,.274,.29),(.569,.32,.419),(.705,.39,.617),
                        (.807,.521,.815),(.859,.656,.879),(.884,.797,.88)]
            panel(dark,door,crescent,.021,8)
            patch(nickel,[[door(z,lo+dt,h) for dt,h in
                           [(-.025,.013),(-.003,.042),(.016,.024)]] for z,lo,_ in crescent])
            for z,lo,hi in crescent[1:-1]:
                rail(alloy,[door(z-.05*t,lo+t*(hi-lo),.03) for t in steps(.13,.91,6)],.005,5)
            pod(nickel,door(.347,.907,.019),(.01,.011,.073),12)
            # Flush circular filler cap with a machined outer ring.
            cap = self.side(s,1.044,.751,.013)
            for mat,r,dx in [(black,.087,.004),(chrome,.081,.009),(alloy,.066,.012)]:
                tube(mat,cap,(cap[0]+s*dx,cap[1],cap[2]),r,24)
            rail(nickel,[door(z,hi,.015) for z,lo,hi in rows],.006,5)
            rail(dark,[door(.463-.185*t,.987-.737*t,.014) for t in steps(0,1,16)],.004,5)
        else:
            # The Italia has a painted return in front of the rear arch.
            # Sweep the highlight up to the door edge, then down to the tyre.
            patch(b.paint,[[door(z,t*k,h) for k,h in
                            [(1.14,-.005),(.99,.009),(.78,.019),(.24,.042),(.015,.035)]]
                           for z in steps(-.918,.918,40)
                           for t in [.13+.043*ease((z+.918)/1.15)-.124*ease((z-.306)/.409)]])
            patch(black,[[door(z,t,h) for t,h in [(.018,.036),(.001,.038),(0,-.09)]]
                         for z in steps(-.92,.92,24)])
            return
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

    def w16(self):
        # The twin valve covers follow the rear deck camber, straddling the spine.
        patch(dark,[[self.deck(z,u,.012) for u in steps(-.38,.38,18)]
                    for z in steps(1.243,1.844,14)])
        for s in sides:
            for mat,section in [
                (alloy,[(.062,.014),(.091,.075),(.248,.061),(.285,.016)]),
                (nickel,[(.107,.075),(.135,.084),(.187,.082),(.211,.068)])]:
                patch(mat,[[self.deck(z,s*u,h) for u,h in section]
                           for z in steps(1.274,1.797,13)])
            for z in steps(1.294,1.772,8):
                rail(black,[self.deck(z,s*u,h) for u,h in
                            [(.07,.039),(.091,.078),(.249,.066),(.278,.03)]],.005,5)
                tube(chrome,self.deck(z,s*.233,.061),self.deck(z,s*.233,.074),.01,6)
            # The twin snorkels start beside the rear glass and taper
            # into the engine cover. Keep the side window rail untouched.
            def ring(z,x,y,w,h):
                return [(s*(x+w*cos(a)),y+h*sin(a),z) for a in steps(0,2*pi,24)]
            lip = (.625,.658,1.124,.093,.052)
            patch(nickel,[ring(*p) for p in [
                lip,(.61,.658,1.124,.105,.063),(.638,.656,1.118,.117,.077),
                (.779,.642,1.087,.128,.094),(.948,.607,1.036,.14,.111),
                (1.115,.566,.976,.146,.129),(1.29,.521,.927,.143,.121),
                (1.42,.486,.892,.133,.098),(1.602,.465,.855,.11,.065),
                (1.726,.45,.801,.053,.03)]])
            patch(dark,[ring(*lip),ring(.67,.655,1.119,.082,.046),
                        ring(.692,.652,1.115,0,0)])
            tube(alloy,(s*.56,1.124,.62),(s*.756,1.124,.62),.005,8)
        lettering('W16',.071,nickel,lambda u,v:self.deck(1.548+u,v,.038))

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
            self.w16()
            return
        if self.key=='f458':
            start = self.c+.019
            patch(glass,[[self.deck(z,u,.008) for u in steps(-.496,.496,18)]
                         for z in steps(start,self.z-.202,9)])
            for s in sides:
                for z in steps(start,self.z-.213,4):
                    strip(black,lambda u,v,h:self.deck(v,s*u,h),.542,.701,z,.02,.009,n=8)
            return
        if self.key=='aventador':
            # The LP700 engine sits under a segmented cover, with side air
            # channels and cross-braces over the two banks of intake runners.
            patch(glass,[[self.screen(z,u,.005) for u in steps(-.593,.593,23)]
                         for z in steps(.716,1.666,25)])
            for s in sides:
                rail(black,[self.screen(z,s*.607,.013) for z in steps(.693,1.672,28)],.019,8)
                rail(nickel,[self.screen(.793+.688*t,s*(.459-.918*t),.012)
                             for t in steps(0,1,22)],.009,6)
                for j in range(6):
                    z = .932+.087*j
                    rail(black,[self.screen(z+.016*u,s*u,.015) for u in steps(.155,.427,7)],.015,8)
            for i in range(3):
                z = .823+i*.316
                patch(black,[[self.screen(z+.116*abs(u)+dz,u,h) for u in steps(-.608,.608,23)]
                             for dz,h in [(-.058,.008),(-.009,.038),(.017,.042),(.033,.008)]])
            for i in range(4):
                z = mix(start,self.z-.137,i/3)
                span = .606-.064*i
                patch(black,[[self.deck(z+dz+.061*abs(u),u,h) for u in steps(-span,span,21)]
                             for dz,h in [(-.038,.007),(.021,.028),(.036,.005)]])
        elif self.key=='p1':
            # The P1's tail tapers around a narrow central spine. Open the
            # louvres into two banks between it and the wing stanchions.
            for s in sides:
                for i in range(7):
                    z = mix(start,self.z-.14,i/6)
                    edge = .428-.117*(i/6)**2
                    patch(dark,[[self.deck(z+dz-.096*u,s*u,h) for u in steps(.043,edge,13)]
                                for dz,h in [(-.048,.006),(.029,.009)]])
                    patch(black,[[self.deck(z+dz-.096*u,s*u,h) for u in steps(.049,edge,13)]
                                 for dz,h in [(-.031,.01),(.012,.034),(.023,.032),(.025,.006)]])
                rail(black,[self.deck(mix(start-.025,self.z-.134,t),s*.042,.012)
                            for t in steps(0,1,28)],.008,6)
