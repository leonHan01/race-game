"""Grand tourers for blender-offroad.py -- --sports. Heights are above the road."""
from math import sin, cos, pi, sqrt
import __main__ as b
import blender_m4, blender_amg, blender_911
from __main__ import (box, patch, rail, steps, mix, ease, black, dark,
                      red, ruby, alloy, nickel, lettering)
from blender_coachwork import Coach, strip, pod, hermite, bell, mirror
from blender_racers import sides, exhausts
from blender_sports_aero import rear_wing
from blender_sports_front import front_end
from blender_sports_rear import coupe_trim, diffuser_fences

# Deck and shoulder heights, belt slope, flare, window posts and roof rail splines.
profiles = {
    'm4': (.708,.713,.903,.948,.038,.055,(-.773,1.365,.546),[
        (-1.077,.813,.562),(-.418,1.192,.499),(-.105,1.291,.082),(.28,1.307,0),
        (.716,1.279,-.122),(1.218,1.144,-.393),(1.755,.942,-.296)]),
    'amggt': (.615,.676,.814,.769,.006,.1,(-.421,1.214,.68),[
        (-.655,.755,.568),(-.176,1.088,.536),(.116,1.191,.171),(.421,1.218,0),
        (.852,1.171,-.209),(1.336,1.018,-.39),(1.63,.907,-.346),
        (1.886,.839,-.179)]),
    'p911': (.533,.602,.851,.748,.018,.065,(-.552,1.133,.496),[
        (-.865,.837,.525),(-.46,1.077,.601),(-.106,1.215,.178),(.189,1.241,0),
        (.742,1.196,-.158),(1.24,1.063,-.326),(1.612,.935,-.346),(1.811,.871,-.293)]),
    'gtr': (.633,.665,.924,1.016,.037,.048,(-.636,1.197,.577),[
        (-.92,.889,.492),(-.429,1.183,.473),(-.14,1.282,.148),(.302,1.308,0),
        (.599,1.297,-.105),(.874,1.239,-.309),(1.373,1.066,-.338),(1.675,.953,-.292)]),
}


def panel(mat, surface, rows, depth, cuts=8):
    """Project a shaped aperture through transverse stations on a curved panel."""
    patch(mat,[[surface(u,mix(lo,hi,v),depth) for v in steps(0,1,cuts)]
               for u,lo,hi in rows])


# Rail lift, lower seal above the belt and upper seal below the rail (m).
# Match by actual body: many completely different cars share GT-R tooling.
window_fits = {}
for fit, bodies in [
    ((.033,.013,.019), ('hevo2','huracan','aventador','temerario')),
    ((.029,.017,.021), ('veyron','bugattivgt','jaguarsv','rcfgt3','grgt3','atsvr')),
    ((.025,.019,.022), ('mustanggt3','bentleygt3','b6gt3','tlxgt','mcgt3','xkrgt3','ae86')),
    ((.024,.021,.023), ('z4gt3','amggt3','slsgt3','vantagegt3','vipergt3r','g55gt3','morgangt3')),
    ((.021,.024,.024), ('f296','z06gt3','nsxgt3','kz1r','f488gt3','c7gt3r','venturigt3')),
    ((.016,.029,.026), ('m720gt3','scg003c','rs01','exigegt3','nismogt3')),
]:
    window_fits.update(dict.fromkeys(bodies,fit))


class SportsCar(Coach):
    profiles = profiles

    def __init__(self,model=None):
        self.key = b.key
        self.rail_lift,self.lower_seal,self.upper_seal = window_fits.get(
            model or self.key,(0,.044,.029 if self.key=='m4' else .041))
        # Several unrelated editions use GT-R tooling for the trim only.
        self.road_m4 = self.key=='m4' and not b.editions
        self.road_r35 = self.key=='gtr' and model in (None,'r35zero')
        self.single_pane = self.key in ('m4','amggt','aventador','p1','veyron')
        self.gt = self.lm = self.pickup = self.hill = self.rally = self.low = False
        self.w, self.sill = b.spec['bodyWidth']/2, .139
        self.arch = b.r+{'m4':.029,'amggt':.024,'p911':.03,'gtr':.035}.get(self.key,.04)
        self.f = -b.nose+(.127 if self.key=='amggt' else .054)
        self.z = b.tail
        (self.nose, front, self.belt, self.tail, self.slope, self.flare,
         self.side_window, self.roof) = self.profiles[self.key]
        if self.road_m4:
            # G82 road car. Keep the racing shells on their own window and
            # bonnet stations so their wraps still register with the panels.
            self.belt,self.slope = .907,.061
            self.side_window = (-.667,1.354,.563)
            self.roof = [(-.924,.906,.544),(-.373,1.211,.438),(-.089,1.296,.123),
                         (.324,1.308,0),(.806,1.269,-.148),(1.284,1.152,-.321),
                         (1.886,.948,-.246)]
        self.a, self.c = self.roof[0][0], self.roof[-1][0]
        self.shoulder = [(self.f,front,.402),(-b.base,max(.798,self.belt-.063),.018),
                         (-.52,self.belt-.051,self.slope),(.31,self.belt-.03,.05),
                         (b.base,self.belt+.05,0),(self.z,self.tail,-.058)]
        if self.key=='p911':
            self.shoulder = [(self.f,front,.384),(-1.61,.769,.246),(-1.103,.844,0),
                             (-.28,.843,.013),(1.24,.881,0),(1.82,.835,-.162),(self.z,self.tail,-.057)]
            self.post_rake = .067
        if self.key=='gtr':
            self.shoulder = [(self.f,front,.249),(-1.72,.77,.168),(-.91,.862,.068),
                             (.43,.903,.059),(1.47,.97,.025),(self.z,self.tail,.012)]
        if self.road_r35:
            # R35 road body: raked glass, broad roof and a distinct rear shelf.
            self.a,self.c = -1.026,1.62
            self.roof = [(self.a,.866,.33),(-.57,1.093,.535),(-.14,1.273,.233),
                         (.319,1.308,0),(.718,1.276,-.185),(1.103,1.159,-.354),
                         (1.438,1.038,-.376),(self.c,.98,-.154)]
            self.side_window = (-.628,1.058,.572)
            self.quarter_window = (.012,.425,.045)
            self.post_rake = .041
            self.wiper_park = .145
            if not b.editions:
                self.pinstripe = b.material('Copper edge','ed7928',.31,.34)
            self.shoulder[1:5] = [(-1.72,.772,.168),(-1.365,.835,.101),(-.91,.849,.07),
                                   (.43,.911,.063),(1.327,.985,.02),(1.88,.986,.031)]
        if self.key=='amggt':
            # Keep room for the falcon across the Black Series rear quarter.
            self.shoulder = [(self.f,front,.402),(-b.base,.798,.018),(-.52,.812,.016),
                             (.31,.827,.022),(1.41,.854,0),(1.94,.824,-.136),
                             (self.z,self.tail,-.094)]
            if not b.editions:
                self.cabin_half_width = self.glass_width(self.c,self.roof[-1][1])
        if self.key=='m4' and not self.road_m4:
            # Keep the bonnet low between the arches, then lift the shoulder
            # into a single broad crest just aft of the rear axle.
            self.shoulder = [(self.f,front,.25),(-b.base,.813,.046),(-.63,.85,.042),
                             (.31,.875,.048),(1.53,.972,0),(self.z,self.tail,-.021)]

        if self.road_m4:
            self.shoulder = [(self.f,.713,.313),(-1.852,.832,.211),(-1.42,.898,.061),
                             (-.88,.893,-.021),(-.49,.889,.025),(.38,.932,.065),
                             (1.49,.989,0),(2.065,.96,-.045),(self.z,self.tail,-.021)]

    def width(self,z,t):
        w = super().width(z,t)
        # A folded shoulder on the two boxier coupes, rolled haunches on the others.
        waist = ease((b.base-abs(z)-.16)/.69)
        if self.road_m4:
            # Tuck the door below the shoulder, then flare the sill at the rear.
            y = mix(self.sill,self.fender(z),t)
            belt = .702+.055*z
            kick = .237+.096*ease((z-.38)/.596)
            crease = .018*bell((y-belt)/.054)-.022*bell((y-belt+.102)/.137)
            scoop = .033*bell((y-kick-.076)/.086)
            return (w+.042*ease((-z-b.base-.18)/.69)+.026*ease((z-b.base)/.92)
                    +.016*bell((abs(z)-b.base)/.423)*ease((.99-t)/.16)
                    +waist*(.019+crease-scoop)-.033*ease((.224-y)/.084))
        if self.key=='m4':
            # Keep the arch lip close to the tyre. The broadest part of
            # the rear flare sits behind the wheel, over the air outlet.
            span = .59 if z<0 else .85 if z<b.base else 1.017
            swell = ease((span-abs(abs(z)-b.base))/.309)
            shoulder = .042+.028*ease((z-1.572)/.284) if z>0 else .046
            scoop = .049*ease((z-1.832)/.32)*ease((.681-t)/.202)
            # Fold the belt below the graphics. Above it the skin runs
            # straight to the shoulder instead of curling through the type.
            fold = min(1,max(0,(t-.795)/.205))
            middle = waist*(.013*ease((t-.526)/.267)-.012*bell((t-.553)/.112))
            panel = .056*ease((t-.85)/.15)+middle-(.056+.013*waist)*fold
            blend = ease((z+1.22)/.52)*ease((2.134-z)/.329)
            return (w+.042*ease((-z-b.base-.18)/.69)+.026*ease((z-b.base)/.92)
                    +swell*shoulder*ease((.852-t)/.129)*(.7+.3*ease(t/.46))
                    +blend*panel-scoop)
        if self.key=='gtr':
            if self.road_r35:
                # Keep the rolled arches and the projecting rocker within 1895 mm.
                w -= .015*ease((abs(z)-.68)/.29)+.054*ease((.147-t)/.10)
                w -= .0108*waist*ease((.55-t)/.21)+.015*bell((z-.53)/.17)*ease((t-.55)/.15)
                # Tuck the doors behind both guards. Raise a sharp waist
                # over the recessed flank and sweep it up onto the rear arch.
                flare = ease((abs(z)-.57)/.56)
                w -= (.049*bell((t-.353)/.202)+.028*bell((t-.744)/.108))*(1-flare)
                w += .022*bell((t-.61)/.265)*(1-flare)
                w += .0049*bell((abs(z)-1.24)/.287)
                w -= .048*bell((z+.746)/.165)*bell((t-.52)/.24)
                w -= .033*bell((z-.873)/.229)*bell((t-.614)/.143)
            return (w+.052*ease((-z-b.base-.18)/.69)+.016*ease((z-b.base)/.92)
                    -.054*bell((z+1.974)/.205)-.026*bell((z-1.91)/.238)
                    +waist*(.017+.013*bell((t-.81)/.098)-.005*bell((t-.64)/.13)))
        # Carry the front wheel pods forward to the corners of the lamps.
        if self.key=='amggt':
            # Keep the lamps on their optical plane. Widen the arches instead
            # of uniformly scaling the grille, side glazing and tail panel.
            front = ease((-z-b.base-.19)/.654)
            rear = ease((z-b.base)/.963)
            # Spectral GT RS lower character line, reparameterised between
            # the AMG wheel openings. The crease rises into each wheel pod.
            u = (z+b.base-self.arch)/(2*(b.base-self.arch))
            level = hermite([(0,.61,-.194),(.191,.54,-.098),(.574,.53,.026),(1,.58,.156)],u)
            y = mix(self.sill,self.fender(z),t)
            scallop = .018*bell((y-level+.052)/.097)-.009*bell((y-level-.052)/.076)
            # The projecting carbon rail sits below the door, inside the
            # mirrors. Roll the metal inwards before adding its 81 mm lip.
            rocker = .065*ease((.333-y)/.114)*ease((1.195-abs(z))/.249)
            return w+.0255*front-.0795*rear+waist*(.037-.013*bell((t-.38)/.33)-scallop)-rocker
        # The door crease climbs from the front arch to the rear intake.
        y = mix(self.sill,self.fender(z),t)
        if getattr(self,'model',None) in ('gt3r','gt3rs'):
            # Inset the rocker behind its carbon blade and the guide vanes.
            w -= .032*ease((.316-y)/.116)*ease((1.13-abs(z))/.232)
            crease = .67+.047*z
            relief = .017*bell((y-crease)/.039)-.011*bell((y-crease+.059)/.075)
        else:
            crease = .693+.062*z
            relief = .012*bell((y-crease)/.048)-.009*bell((y-crease+.067)/.055)
        return (w+.026*ease((-z-b.base-.19)/.685)+(.013+relief)*waist
                -.057*bell((z+1.871)/.219)-.061*bell((z-1.818)/.26)
                -.044*ease((z-b.base)/.963))

    def crown(self,z,u):
        base = super().crown(z,u)
        x = abs(u)
        if self.key=='p911':
            base += .016*bell((z-1.243)/.445)*bell((x-.795)/.169)*(1-x**14)
            # Round fender tops above a scooped bonnet and a narrow engine lid.
            trough = .024*ease((.469-x)/.1)*ease((z-self.f-.084)/.32)
            return base+(.029*bell((x-.788)/.189)-.021*(1-x*x)-trough)*ease((-z-.87)/.52)*(1-x**14)
        # Pair the bonnet creases with the inboard corners of the lamps.
        arch = ease((-z-.76)/.57)*ease((z-self.f)/.4)*(1-x**14)
        if self.key=='amggt':
            return base+arch*(.021*bell((x-.262)/.076)-.025*bell((x-.461)/.157)+.022*bell((x-.842)/.127))
        if self.key=='m4':
            if self.road_m4:
                return base+arch*(.013*bell((x-.105)/.054)+.015*bell((x-.51)/.068))
            ridge = .127+.184*(z-self.f)
            ribs = .036*bell((x-ridge)/.076)-.021*bell((x-ridge-.15)/.097)
            if b.spec.get('gt3'):
                # Keep a flat printing area between the twin race extractors.
                ribs *= .54*ease((z-self.f-.224)/.338)
            return base+arch*ribs
        if self.key=='gtr':
            return base+arch*(.022*bell((x-.498)/.079)-.016*bell((x-.344)/.124))
        return base

    def boot_lip(self,z,u):
        # Integrate a shallow kick into the deck, fading it out above the lamps.
        return .026*ease((z-2.145)/.29)*(1-u**6)

    def deck(self,z,u,dh=0):
        if self.key=='p911' and z>1.32:
            # Continue the swept backlight into the engine cover, then roll
            # the lip down onto the original light bridge at the bumper weld.
            x,y,w = super().deck(z,u,dh)
            lid = hermite([(1.32,1.068,-.315),(1.96,.928,-.224),
                           (2.133,.884,-.175),(self.z,self.tail+.022,-.781)],w)
            blend = ease((z-1.32)/.464)*ease((.968-abs(u))/.353)
            blend *= ease((self.z-z)/.117)
            return x,mix(y,lid-.069*u*u+dh,blend),w
        if self.key=='amggt' and z>1.21:
            # The centre of the backlight sweeps 151 mm beyond each side.
            # Match its slope across the full hatch width before rounding off.
            x,y,w = super().deck(z,u,dh)
            rail = hermite([(1.21,1.122,-.313),(1.72,.969,-.324),
                            (2.037,.899,-.179),(2.239,.79,-.637)],w)
            cover = ease((z-1.41)/.484)*ease((.889-abs(u))/.338)
            cover *= 1-ease((z-2.057)/.259)
            return x,mix(y,rail-.054*u*u+dh,cover),w
        if self.key=='m4':
            dh += self.boot_lip(z,u)
        return super().deck(z,u,dh)

    def setback(self,d,u,v):
        # Recess the diffuser behind the exhaust tips. Keep the belt of
        # the grille nearly planar so that the bars read as straight lines.
        if d>0:
            # Pull the corners back beneath the lamp shelf. Carry each
            # crease onto the quarter so the bumper and side skin still meet.
            corner = ease((abs(u)-.431)/.288)
            sculpt = {'m4':.025,'amggt':.032,'p911':.023,'gtr':.016}.get(self.key,0)
            return (super().setback(d,u,v)+.056*ease((.365-v)/.105)
                    +sculpt*corner*bell((v-.515)/.101)
                    +.012*ease((v-.54)/.13))
        curve = {'gtr':.179,'m4':.193,'p911':.229,'amggt':.188}[self.key]
        chin = .045*max(0,1-v/.194)**2
        # A defined bumper beam separates the recessed intakes and lamp shelf.
        pocket = .034*bell((v-.342)/.19)*ease((abs(u)-.39)/.2)
        if self.key=='m4':
            pocket += .035*bell((v-.289)/.138)*ease((abs(u)-.44)/.14)
            if self.road_m4:
                # Sweep the cheek out from the grille into the air curtain.
                ridge = .552+.198*(abs(u)-.47)
                pocket -= .048*bell((v-ridge)/.089)*ease((abs(u)-.42)/.34)*ease((1-abs(u))/.094)
        if self.key=='gtr':
            pocket += .021*bell((v-.683)/.249)
        if self.key=='amggt':
            pocket += .041*abs(u)**2+.038*bell((v-.378)/.23)*ease((abs(u)-.7)/.165)
        pocket += .024*bell((v-.772)/.163)*ease((abs(u)-.458)/.199)
        if self.key=='p911':
            pocket += .014*bell((v-.389)/.19)-.021*bell((v-.613)/.118)
        return curve*abs(u)**3.42+chin+.115*max(0,(v-.661)/.339)**2+pocket

    def height(self,z):
        if self.key=='p911':
            return hermite([(self.f,self.nose,.48),(-1.78,.72,.366),(-1.326,.844,.109),
                            (-.78,.877,0),(1.344,.887,0),(1.96,.848,-.181),(self.z,self.tail,-.124)],z)
        if self.road_r35:
            return hermite([(self.f,self.nose,.42),(-1.92,.772,.28),(-1.386,.856,.105),
                            (self.a,.903,.168),(1.47,.988,.061),(1.817,1.019,0),
                            (self.z,self.tail,0)],z)
        if self.key=='gtr':
            return hermite([(self.f,self.nose,.386),(-1.674,.836,.19),(-.967,.931,.089),
                            (1.47,1.004,.037),(self.z,self.tail,0)],z)
        if self.road_m4:
            return hermite([(self.f,self.nose,.388),(-1.77,.854,.17),(-1.267,.919,.062),
                            (self.a,.929,0),(.52,.95,.028),(1.782,.979,0),(self.z,self.tail,0)],z)
        slope = .197 if self.key=='m4' else .39
        return hermite([(self.f,self.nose,slope),(self.a,self.line(self.a),self.slope),
                        (self.c,self.line(self.c),0),(self.z,self.tail,0)],z)

    def glass_width(self,z,h):
        t = max(0,min(1,(h-self.line(z))/(b.spec['height']-self.line(z))))
        inset = .124 if self.key in ('m4','gtr') else .176
        if self.key=='amggt':
            inset = .194
        if self.key=='p911':
            return .793-.192*t-.152*ease((z-.445)/1.236)-.08*ease((-z-.27)/.64)
        if self.key=='gtr':
            return .815-.162*t-.082*ease((z-.63)/1.067)-.056*ease((-z-.28)/.679)
        taper = .126 if self.key=='amggt' else .056
        return self.w-inset-.153*t-taper*ease((z-.52)/1.15)

    def window_band(self,z):
        # Shape the quarter glass independently of the roof and rear wheel.
        start,end,_ = self.side_window
        if self.road_m4:
            # Low, nearly straight belt with a short hooked return at the C-pillar.
            low = self.line(z)+.035+.013*ease((z-1.165)/.189)
            high = hermite(self.roof,z)-.031-.034*ease((z-1.164)/.19)-.069*ease((-.53-z)/.137)
            return low,high
        rise,reach,corner = {
            'm4':(.009,.52,.146), 'amggt':(.012,.67,.206),
            'p911':(.038,.626,.135), 'gtr':(.046,.413,.055),
            'f458':(.056,.655,.157), 'aventador':(.075,.577,.044),
            'p1':(.088,.622,.197), 'veyron':(.012,.548,.261),
        }[self.key]
        if hasattr(self,'quarter_window'):
            rise,reach,corner = self.quarter_window
        low = self.line(z)+self.lower_seal+rise*ease(1-(end-z)/reach)
        if self.key=='m4':
            low += .021*ease(1-(end-z)/.102)
        if self.key=='p1':
            low -= .054*bell((z+.247)/.345)
        high = self.roof_edge(z)-self.upper_seal
        if getattr(self,'model',None)=='brz':
            # The quarter light ends in a tapered corner below the roof rail.
            high -= .081*ease((z-.442)/.467)
            low += .027*ease((z-.693)/.201)
        if self.road_r35:
            # The R35 has a small, swept quarter light cut into a broad sail panel.
            high -= .124*ease((z-.624)/.48)
            low -= .018
        low = min(low,high-.012)
        lead = max(0,1-(z-start)/.07)
        trail = max(0,1-(end-z)/corner)
        edge = .456*(high-low)*(1-sqrt(max(0,1-lead**2-trail**2)))
        return low+edge,high-edge

    def wing_mirror(self,s,z):
        race = b.spec.get('gt3')
        if getattr(self,'model',None)=='m4clubsport':
            return blender_m4.mirror_cap(s,self.w+.016,1.002,-.341)
        if self.key=='m4' and not race:
            return mirror(s,self.w+.025,self.line(z)+.111,z)
        # Front door vs sail-panel mount, head width, height, sweep, outboard rise.
        mount,span,h,sweep,rise = {
            'm4':(.057,.216,.104,.041,.011),
            'amggt':(.04,.178,.117,.061,.021), 'p911':(-.048,.208,.112,.029,.018),
            'gtr':(.062,.231,.123,.037,.005), 'f458':(.049,.217,.091,.093,.025),
            'aventador':(.025,.234,.087,.116,.029), 'p1':(.031,.198,.086,.131,.032),
            'veyron':(.064,.214,.107,.056,.009),
        }[self.key]
        if getattr(self,'model',None) in ('gt3r','gt3rs'):
            mount,h,sweep = -.068,.124,.104
        z += mount
        y = self.line(z)
        outer = 1.038 if self.key=='amggt' else self.w+.142
        if self.road_r35:
            outer,span = 1.01,.176
        if getattr(self,'model',None)=='gt3rs':
            outer,span = 1.0135,.187
        x = outer-span
        def local(u,v,d):
            if getattr(self,'model',None) in ('gt3r','gt3rs'):
                return s*(x+span*u),y+.053+h*v+rise*u,z+sweep*(.04+.91*u)+1.42*d
            return s*(x+span*u),y+.079+h*v+rise*u,z+sweep*(.67+.55*u)+d
        # A broad foot narrows towards the housing. Sink it into the door skin.
        foot = self.side(s,z,self.fender(z)-.038)
        if self.key=='p911':
            foot = self.side(s,z,self.fender(z)-.012)
        if self.key=='amggt':
            # The mirror pedestal grows from the window triangle, inboard of the door crown.
            foot = (s*(self.glass_width(z,y)+.004),y+.018,z-.04)
        b.rings(black,[[(a+s*dx*t,c,d+dz*w) for dx,dz in [(-1,-1),(1,-.6),(1,1),(-1,.72)]]
                       for (a,c,d),t,w in [(foot,.031,.07),(local(.09,-.61,.007),.019,.037),
                                            (local(.19,-.12,0),.026,.041)]])
        angular = self.key in ('gtr','aventador')
        sections = [(0,.44),(.16,.91),(.61,1),(.88,.93 if angular else .78),(1,.54 if angular else .29)]
        rows = [[local(u,v*k,d*k) for v,d in [(-.45,.043),(-.49,-.012),(-.21,-.069),
                (.22,-.068),(.51,-.027),(.43,.047),(.32,.061),(-.36,.061)]] for u,k in sections]
        b.rings(black,rows)
        cap = black if self.road_r35 or self.key in ('p1','amggt') else b.paint
        if race:
            from blender_gt3 import print_layer
            layer = print_layer()
            cap = b.paint
        elif getattr(self,'model',None)=='gt3rs':
            cap = black
        vertices = patch(cap,[[local(u,v*k+.022,d*k-.002) for v,d in
                   [(-.12,-.071),(.22,-.069),(.51,-.027),(.43,.047)]] for u,k in sections])
        if race:
            for vertex in vertices:
                vertex[layer] = (1518,1600,1)
        patch(nickel,[[local(u,v*k,.061*k+.002) for v in (-.317,.286)] for u,k in sections[1:4]])

    def r35_flank(self,s):
        from blender_sports_front import curve, ribbon
        def side(z,y,h=0):
            return self.side(s,z,y,h)
        shut = curve((-.619,.863),(-.679,.734),(-.637,.415),(-.584,.238),12)
        shut += [(-.575,.222),(.382,.227),(.43,.246)]
        shut += curve((.43,.246),(.562,.469),(.765,.775),(.57,.927),15)[1:]
        rail(dark,[side(z,y,.005) for z,y in shut],.003,4)
        pod(black,side(.504,.788,.012),(.012,.016,.103),10)
        # A folded extraction duct and a rear sill outlet bookend the door.
        panel(black,side,[(-.908,.536,.554),(-.846,.381,.596),(-.769,.244,.644),
                          (-.72,.228,.395),(-.604,.211,.233)],.008,3)
        patch(b.paint,[[side(z,y,h) for y,h in ((lo,-.004),(lo+.015,.024),(hi,.016))]
                       for z,lo,hi in [(-.874,.512,.535),(-.83,.398,.462),(-.743,.285,.353),
                                       (-.565,.265,.311),(.178,.268,.303),(.443,.271,.299)]])
        panel(black,side,[(.457,.203,.207),(.696,.197,.297),(.86,.188,.286),(.95,.186,.196)],.009,3)
        if s==1:
            rail(dark,[side(1.831+.084*cos(t),.816+.084*sin(t),.004) for t in steps(0,2*pi,22)],.003,4)
        # The rocker turns sharply upwards into the rear quarter.
        patch(black,[[side(z,y,h) for y,h in ((.145,.054),(.168,.058),(hi,.009))]
                     for z,hi in [(.413,.181),(.684,.3),(.858,.292),(.969,.234)]])
        if not b.editions:
            # R35 side vent. The swept metal spine follows the rear of the arch.
            rail(nickel,[side(z,y,.031) for z,y in
                         [(-.88,.534),(-.781,.615),(-.751,.582),(-.728,.39),(-.69,.309)]],.009,6)
            for i in range(4):
                y = .365+.051*i
                z = -.819-.013*i
                patch(alloy,[[side(mix(z,-.746,t),y+t*.041+dy,h)
                              for dy,h in [(-.009,.013),(.002,.024),(.008,.012)]]
                             for t in steps(0,1,6)])
            lettering('R',.046,ruby,lambda u,v:side(-.784-s*u,.557+v,.037))
            pod(nickel,side(.504,.79,.02),(.009,.009,.081),12)
            rail(alloy,[side(z,y,.012) for z,y in
                        [(.413,.181),(.684,.3),(.858,.292),(.969,.234)]],.005,6)
            ribbon(self.pinstripe,side,[(z,.15) for z in steps(-.982,.982,21)],.071,.006)
            ribbon(self.pinstripe,side,[(z,.148) for z in steps(self.f,-1.815,10)],.012,.006)

    def door(self,s):
        if self.road_m4:
            return blender_m4.flank(self,s)
        if getattr(self,'model',None)=='m4clubsport':
            return blender_m4.club_flank(self,s)
        if self.road_r35:
            return self.r35_flank(s)
        if self.key=='p911':
            return blender_911.flank(self,s)
        start,end,post = self.side_window
        # Drop the trailing shut line forward around the scoops, following the skin.
        sweep = {'m4':.057,'amggt':.026,'gtr':-.027,
                 'f458':-.143,'aventador':-.338,'p1':-.266,'veyron':.052}[self.key]
        leading = max(start+.014,self.arch-b.base+.067)
        trailing = post+.025
        bottom = self.sill+(.063 if self.key=='m4' else .099)
        def seam(z0,t):
            z = z0+(.026*t if z0==leading else sweep*ease(t))
            return self.side(s,z,mix(self.fender(z),bottom,t),.005)
        path = [seam(leading,t) for t in steps(0,1,12)]
        path.extend(self.side(s,z,bottom,.006) for z in steps(leading+.054,trailing+sweep-.018,15))
        path.extend(seam(trailing,t) for t in steps(1,0,13))
        rail(dark,path,.0038,4)
        if self.key=='gtr':
            # Near-vertical flush pull below the B-pillar.
            rail(nickel,[self.side(s,post-.082+.034*t,.635+.184*t,.018) for t in steps(0,1,7)],.016)
        elif self.key not in ('p1','aventador'):
            z = post-.107
            y = self.fender(z)-.059
            pod(black,self.side(s,z,y,.005),(.018,.021,.092),10)
            pod(nickel if self.key=='veyron' else b.paint,self.side(s,z,y+.006,.016),(.02,.014,.085),10)
        if self.key=='m4':
            blender_m4.track_trim(self,s)
            return
        if not self.low:
            # Lower body-coloured sill folds outward toward the rear tyre.
            length = b.base-self.arch-.031
            if getattr(self,'model',None)=='nismogt3':
                # The GT3 has a flat vented rocker in place of the rolled
                # road sill. Its pipe and mesh share the same outer plane.
                return
            patch(black,[[self.side(s,z,self.sill+y,dx) for y,dx in
                         [(.019,.052),(.026,.079),(.054,.071),(.094+.026*t**3,.006)]]
                         for t in steps(0,1,18) for z in [mix(-length,length,t)]])
            if self.key=='amggt':
                # Carbon kick-up in front of the rear arch.
                patch(black,[[self.side(s,z,y,dx) for y,dx in
                             [(.152,.076),(.204,.081),(top,.016)]]
                             for z,top in [(.556,.222),(.711,.253),(.82,.313),(.909,.398)]])
            if self.key=='gtr':
                rail(b.paint,[self.side(s,mix(-length,length,t),.298+.137*t**2,.009)
                              for t in steps(0,1,24)],.009,5)
            if s==1:
                centre,drop,rx,ry = b.base-.337,.105,.079,.081
                if self.key=='amggt' and b.spec.get('gt3'):
                    # Fit the racing filler between the shoulder lettering and diagonal stripe.
                    centre,drop,rx,ry = b.base-.452,.139,.058,.058
                rail(dark,[self.side(s,centre+rx*cos(t),self.fender(centre)-drop+ry*sin(t),.004)
                           for t in steps(0,2*pi,20)],.0034,4)

    def valance(self,z,u,t):
        # Carry the kicked-up lower corners across the side/bumper boundary.
        rise = .068 if self.low else .054
        return rise*ease((z-b.base-self.arch-.01)/.39)*ease((abs(u)-.53)/.47)*ease(1-t/.44)

    def side(self,s,z,y,dx=0):
        x,_,w = super().side(s,z,y,dx)
        return x,y+self.valance(z,1,(y-self.sill)/(self.fender(z)-self.sill)),w

    def bumper(self,d,u,v,dz=0):
        x,y,z = super().bumper(d,u,v,dz)
        if self.key=='m4' and d>0:
            y += self.boot_lip(self.z,u)*ease((v-.913)/.087)
        return x,y+self.valance(self.z if d>0 else self.f,u,v),z

    def interior(self,s):
        x = s*.372
        y = b.spec['height']-.244
        z = b.spec.get('driver',{}).get('z',-.065)+.225
        if self.key in ('m4','amggt'):
            # One folded bucket per side with red piping on the head bolster.
            rows = []
            for h,w,rake in [(-.483,.202,-.109),(-.16,.214,-.048),(-.101,.125,-.028),
                              (.04,.102,.003),(.064,.084,.012)]:
                rows.append([(x+u*w,y+h,z+rake+v) for u,v in
                             [(-1,-.091),(-.73,-.055),(.73,-.055),(1,-.091),
                              (.926,.019),(.64,.047),(-.64,.047),(-.926,.019)]])
            b.rings(black,rows)
            rail(ruby,[row[0] for row in rows[1:]]+[row[3] for row in rows[:0:-1]],.009,4)
            return
        box(black,(x,y-.33,z-.054),(.423,.598,.145),.056,-.165)
        pod(black,(x,y-.038,z),(.146,.144,.077),12)
        for d in sides:
            pod(black,(x+d*.181,y-.323,z-.131),(.062,.217,.092),8)

    def splitter(self,face):
        # Run the lower lip back under the bumper at the corners. The centre
        # remains the frontmost point, so every nose fits its collision box.
        reach = -b.nose-face(0,.02)[2]
        wing,wrap = {'m4':(.092,.012),'amggt':(.137,.026),'gtr':(.029,.019),
                     'p911':(.009,.088),'f458':(.018,.073),'aventador':(.042,.016),
                     'p1':(.034,.084),'veyron':(.012,.079)}[self.key]
        rows = []
        for u in steps(-1,1,36):
            x,_,z = face(u,.02)
            shoulder = ease((abs(u)-.32)/.55)
            corner = ease((abs(u)-.786)/.214)
            lip = max(-b.nose,z+reach+wrap*shoulder+corner*.048)
            rim = x*(1+wing*shoulder)
            rise = .018*shoulder if self.key in ('aventador','p1','gtr') else .008*corner
            rows.append([(x,self.sill+.047,z+.031),(rim,self.sill+.021+rise,lip+.014),
                         (rim,self.sill+.009+rise,lip),(rim,self.sill-.009+rise,lip+.005),
                         (x,self.sill-.011,z+.124)])
        patch(black,rows)

    def nose_trim(self):
        front_end(self)
        for s in sides:
            if self.key=='p911' and not b.editions:
                # Slim lateral marker in the leading front bumper return.
                def marker(z,y,h):
                    return self.side(s,z,y,h)
                strip(black,marker,-2.087,-1.807,.415,.021,.008,tilt=.013,n=12)
                strip(b.amber,marker,-2.057,-1.829,.415,.014,.012,tilt=.013,n=10)
            if self.key=='amggt':
                if b.spec.get('gt3'):
                    # Return the splitter along the underside of the bumper
                    # to the arch lip, below the leading dive plane.
                    patch(black,[[self.side(s,z,self.sill+h,dx) for h,dx in
                                 [(-.011,-.034),(-.006,.025),(.011,.032),(.037,.002)]]
                                 for z in steps(self.f,-b.base-self.arch-.019,18)])
                patch(black,[[self.side(s,z,y+h,dx) for h,dx in [(0,.008),(.024,.034),(.042,.004)]]
                             for z,y in [(-2.155,.181),(-2.085,.204),(-1.992,.245),(-1.899,.323)]])
            if self.road_r35:
                continue
            if self.key in ('amggt','gtr'):
                def fin(z,y,h):
                    return self.side(s,z,y,h)
                start = -b.base+self.arch+.04
                if self.key=='gtr':
                    if getattr(self,'model',None)=='nismogt3':
                        # Slotted GT3 fender in place of the street-car gill.
                        rail(black,[fin(start+.32*t,.666-.014*t,.011)
                                    for t in steps(0,1,9)],.006,5)
                        continue
                    panel(black,fin,[(start,.439,.597),(start+.078,.275,.693),(start+.178,.318,.725),
                                     (start+.217,.646,.733)],.007)
                    rail(nickel,[fin(start+.18*t,.501+.167*t,.016) for t in steps(0,1,6)],.014)
                    continue
                if b.spec.get('gt3'):
                    # Terminate the race extractor at the wheel return.
                    # The street blade extended across the timing panel.
                    panel(black,fin,[(start,.491,.687),(start+.062,.394,.69),
                                     (start+.126,.327,.646),(start+.15,.571,.632)],.013)
                    rail(alloy,[fin(start+.019+.08*t,.494-.108*t,.019)
                                for t in steps(0,1,5)],.007,5)
                    continue
                # Thin blade below a body-coloured fender vent.
                strip(black,fin,start-.023,start+.428,.482,.009,.016,tilt=.02)
                strip(dark,fin,start+.059,start+.393,.647,.008,.008,tilt=.046)
                lettering('V8 BITURBO',.026,black,lambda u,v:fin(start+.22-s*u,.544+v,.009),1)

    def diffuser(self,end):
        # Fold the undertray up to meet the rear corners. Keep the vertical
        # fences inside the tray instead of leaving them hanging below it.
        kick = {'m4':.327,'amggt':.378,'p911':.299,'gtr':.421,
                'f458':.318,'aventador':.347,'p1':.39,'veyron':.303}[self.key]
        def boundary(u):
            edge = abs(u)
            if self.key=='m4':
                return kick-.174*ease((edge-.697)/.199)-.051*ease((.422-edge)/.147)
            if self.key in ('aventador','gtr'):
                return kick-.194*ease((edge-.753)/.169)-.079*ease((.401-edge)/.146)
            if self.key=='f458':
                return kick-.108*ease((edge-.532)/.24)+.111*ease((.286-edge)/.145)
            return kick-.159*ease((edge-.774)/.152)-.047*ease((.471-edge)/.157)
        stations = steps(-1,1,36 if b.spec.get('gt3') else 68)
        panel(black,end,[(u,.002,boundary(u)) for u in stations],.014,5)
        rail(alloy,[end(u,boundary(u),.016) for u in stations],.004,4)
        for s in sides:
            if self.key=='m4':
                blender_m4.rear_skirt(self,s)
                continue
            start = b.base+self.arch+.025
            if self.key=='amggt' and b.spec.get('gt3'):
                # Fold the carbon edge into the upswept diffuser corner.
                # Its lower edge continues the height of the side skirt.
                patch(black,[[self.side(s,z,self.sill+h,dx) for h,dx in
                             [(.079+.019*t,.002),(.036,.021),(-.002-.04*t,.023),
                              (-.017-.04*t,-.047)]]
                             for t in steps(0,1,24) for z in [mix(start,self.z,t)]])
                continue
            patch(black,[[self.side(s,z,self.sill+h,dx) for h,dx in
                         [(.096,.003),(.048,.025),(.009,.028),(-.016,-.053)]]
                         for z in steps(start,self.z,12)])
        if b.spec.get('gt3'):
            # The race undertray and its channel walls are one assembly.
            return
        # The upper return sits under the bumper skin, tapering to a blade.
        rows = []
        for u in steps(-1,1,60):
            x,y,z = end(u,.023,.017)
            h = self.sill-.012+.029*abs(u)**4
            inset = 0 if getattr(self,'model',None)=='gt3rs' else .002
            lip = mix(self.z-inset-.183*u*u,z,ease((abs(u)-.46)/.54))
            rows.append([(x,h,b.base+self.arch+.04),(x,h,z-.057),(x,h+.007,lip-.011),(x,h+.015,lip),
                         (x,h+.022,lip),(x,h+.031,lip-.006),(x,h+.034,lip-.012),(x,y+.031,z-.016),(x,h+.034,b.base+self.arch+.04)])
        b.rings(black,rows)
        diffuser_fences(self,end)

    def rear_quarters(self,s):
        # Lower marker on the rear quarter behind the wheel opening.
        def flank(z,t,h):
            return self.side(s,z,mix(self.sill,self.fender(z),t),h)
        if getattr(self,'model',None) in ('gt3r','gt3rs'):
            return
        if self.key in ('gtr','amggt','p911'):
            length = min(.32,self.z-b.base-self.arch-.056)
            strip(dark,flank,self.z-length,self.z-.022,.32,.039,.006,tilt=.05,n=10)
            strip(ruby,flank,self.z-length+.023,self.z-.052,.326,.015,.012,tilt=.047,n=9)

    def tail_trim(self):
        def end(u,v,h=0):
            return self.bumper(1,u,v,h)
        self.diffuser(end)
        for s in sides:
            self.rear_quarters(s)
        if self.key=='gtr':
            # The plate bridges the recessed pocket without following its kick.
            patch(black,[[(u,self.sill+v*(self.tail-self.sill),self.z-.102-.026*(u/.355)**4)
                          for v in (.302,.646)] for u in steps(-.335,.335,12)])
            panel(black,end,[(u,.269,.398) for u in steps(-.318,.318,14)],.024,5)
            strip(red,end,-.083,.083,.127,.043,.027,n=10)
            lettering('GT',.081,nickel,lambda u,v:end(.291+u,.807+v,.024))
            lettering('R',.086,ruby,lambda u,v:end(.304+u,.751+v,.025))
        if self.key=='amggt':
            blender_amg.tail(self,end)
        elif self.key=='m4':
            blender_m4.tail_details(self,end)
        else:
            label = dict(p911='911',gtr='GT-R')[self.key]
            if getattr(self,'model',None)=='gt3rs':
                label = 'GT3 RS'
            y = self.sill+.478*(self.tail-self.sill)
            box(black,(0,y,self.z-.107),(.488,.144,.018),.007)
            lettering(label,.106,b.white,lambda u,v:(u,y+v,self.z-.096))
        coupe_trim(self,end)
        rear_wing(self)
        if self.key in ('m4','gtr'):
            radius = .053 if self.key=='m4' else .065
            exhausts(radius=radius)
            exhausts(2.21*radius,radius,.049 if self.key=='gtr' else .012)
        elif self.key=='amggt':
            exhausts(radius=.058)
            exhausts(.131,.058,.029)
        else:
            exhausts()

    def build(self):
        self.skin()
        if self.key=='amggt':
            blender_amg.livery(self)
        self.greenhouse()
        if self.key=='m4':
            blender_m4.aerial()
        elif self.key=='amggt':
            blender_amg.banners(self)
        self.nose_trim()
        self.tail_trim()
