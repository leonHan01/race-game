"""Grand tourers for blender-offroad.py -- --sports. Heights are above the road."""
from math import sin, cos, pi, sqrt
import __main__ as b
from __main__ import (box, patch, rail, steps, mix, ease, black, dark,
                      red, ruby, alloy, nickel, lettering)
from blender_coachwork import Coach, strip, pod, hermite, bell
from blender_racers import sides, exhausts
from blender_sports_aero import rear_wing
from blender_sports_front import front_end
from blender_sports_rear import coupe_trim, diffuser_fences

# Deck and shoulder heights, belt slope, flare, window posts and roof rail splines.
profiles = {
    'm4': (.708,.713,.903,.948,.038,.055,(-.695,1.252,.579),[
        (-1.013,.837,.587),(-.475,1.218,.557),(-.147,1.312,.086),(.261,1.329,0),
        (.683,1.298,-.117),(1.181,1.153,-.422),(1.698,.941,-.352)]),
    'amggt': (.615,.676,.814,.769,.006,.1,(-.368,1.163,.68),[
        (-.655,.755,.519),(-.172,1.108,.542),(.095,1.197,.137),(.487,1.224,0),
        (.83,1.179,-.239),(1.347,.957,-.431),(1.807,.758,-.289)]),
    'p911': (.518,.627,.779,.748,.016,.105,(-.687,1.189,.462),[
        (-1.027,.704,.56),(-.524,1.089,.589),(-.22,1.204,.194),(.132,1.241,0),
        (.571,1.206,-.173),(1.244,1.01,-.388),(1.904,.739,-.326)]),
    'gtr': (.698,.72,.923,1.016,.044,.065,(-.71,1.028,.543),[
        (-1.065,.822,.623),(-.491,1.214,.541),(-.24,1.291,.096),(.241,1.308,0),
        (.591,1.303,-.041),(.812,1.225,-.49),(1.619,.959,-.363)]),
}


def panel(mat, surface, rows, depth, cuts=8):
    """Project a shaped aperture through transverse stations on a curved panel."""
    patch(mat,[[surface(u,mix(lo,hi,v),depth) for v in steps(0,1,cuts)]
               for u,lo,hi in rows])


class SportsCar(Coach):
    profiles = profiles

    def __init__(self):
        self.key = b.key
        self.single_pane = self.key in ('amggt','aventador','p1','veyron')
        self.gt = self.lm = self.pickup = self.hill = self.rally = self.low = False
        self.w, self.sill, self.arch = b.spec['bodyWidth']/2, .139, b.r+.04
        self.f = -b.nose+(.075 if self.key=='amggt' else .054)
        self.z = b.tail
        (self.nose, front, self.belt, self.tail, self.slope, self.flare,
         self.side_window, self.roof) = self.profiles[self.key]
        self.a, self.c = self.roof[0][0], self.roof[-1][0]
        self.shoulder = [(self.f,front,.402),(-b.base,max(.798,self.belt-.063),.018),
                         (-.52,self.belt-.051,self.slope),(.31,self.belt-.03,.05),
                         (b.base,self.belt+.05,0),(self.z,self.tail,-.058)]

    def width(self,z,t):
        w = super().width(z,t)
        # A folded shoulder on the two boxier coupes, rolled haunches on the others.
        waist = ease((b.base-abs(z)-.16)/.69)
        if self.key in ('m4','gtr'):
            squared = .066 if self.key=='gtr' else .042
            return (w+squared*ease((-z-b.base-.18)/.69)+.026*ease((z-b.base)/.92)
                    +waist*(.025*bell((t-.81)/.098)-.011*bell((t-.64)/.13)))
        # Carry the front wheel pods forward to the corners of the lamps.
        pod = .058 if self.key=='amggt' else .049
        return (w+pod*ease((-z-b.base-.19)/.685)-.028*waist*bell((t-.38)/.33)
                -.047*ease((z-b.base)/.963))

    def crown(self,z,u):
        base = super().crown(z,u)
        x = abs(u)
        if self.key=='p911':
            base += .037*bell((z-1.305)/.515)*bell((x-.795)/.169)*(1-x**14)
            # Round fender tops above a scooped bonnet and a narrow engine lid.
            trough = .024*ease((.469-x)/.1)*ease((z-self.f-.084)/.32)
            return base+(.065*bell((x-.788)/.189)-.035*(1-x*x)-trough)*ease((-z-.87)/.52)*(1-x**14)
        # Pair the bonnet creases with the inboard corners of the lamps.
        arch = ease((-z-.76)/.57)*ease((z-self.f)/.4)*(1-x**14)
        if self.key=='amggt':
            return base+arch*(.035*bell((x-.298)/.088)+.028*bell((x-.816)/.141))
        if self.key=='m4':
            ridge = .183+.128*(z-self.f)
            return base+arch*(.029*bell((x-ridge)/.062)-.014*bell((x-ridge-.136)/.082))
        if self.key=='gtr':
            return base+arch*(.022*bell((x-.498)/.079)-.016*bell((x-.344)/.124))
        return base

    def setback(self,d,u,v):
        # Recess the diffuser behind the exhaust tips. Keep the belt of
        # the grille nearly planar so that the bars read as straight lines.
        if d>0:
            # Pull the corners back beneath the lamp shelf. Carry each
            # crease onto the quarter so the bumper and side skin still meet.
            corner = ease((abs(u)-.431)/.288)
            sculpt = {'m4':.018,'amggt':.032,'p911':.023,'gtr':.016}.get(self.key,0)
            return (super().setback(d,u,v)+.056*ease((.365-v)/.105)
                    +sculpt*corner*bell((v-.515)/.101)
                    +.012*ease((v-.54)/.13))
        curve = {'gtr':.179,'m4':.193,'p911':.229,'amggt':.188}[self.key]
        chin = .045*max(0,1-v/.194)**2
        # A defined bumper beam separates the recessed intakes and lamp shelf.
        pocket = .034*bell((v-.342)/.19)*ease((abs(u)-.39)/.2)
        if self.key=='gtr':
            pocket += .021*bell((v-.683)/.249)
        if self.key=='amggt':
            pocket += .041*abs(u)**2
        pocket += .024*bell((v-.772)/.163)*ease((abs(u)-.458)/.199)
        if self.key=='p911':
            pocket += .014*bell((v-.389)/.19)-.021*bell((v-.613)/.118)
        return curve*abs(u)**3.42+chin+.115*max(0,(v-.661)/.339)**2+pocket

    def height(self,z):
        return hermite([(self.f,self.nose,.39),(self.a,self.line(self.a),self.slope),
                        (self.c,self.line(self.c),0),(self.z,self.tail,0)],z)

    def glass_width(self,z,h):
        t = max(0,min(1,(h-self.line(z))/(b.spec['height']-self.line(z))))
        inset = .124 if self.key in ('m4','gtr') else .176
        taper = .126 if self.key in ('amggt','p911') else .056
        return self.w-inset-.153*t-taper*ease((z-.52)/1.15)

    def window_band(self,z):
        # Shape the quarter glass independently of the roof and rear wheel.
        start,end,_ = self.side_window
        rise,reach,corner = {
            'm4':(.024,.48,.196), 'amggt':(.015,.71,.26),
            'p911':(.032,.637,.139), 'gtr':(.072,.482,.065),
            'f458':(.056,.655,.157), 'aventador':(.075,.577,.044),
            'p1':(.088,.622,.197), 'veyron':(.012,.548,.261),
        }[self.key]
        low = self.line(z)+.044+rise*ease(1-(end-z)/reach)
        if self.key=='m4':
            low += .046*ease(1-(end-z)/.143)
        if self.key=='p1':
            low -= .054*bell((z+.247)/.345)
        high = hermite(self.roof,z)-.041
        low = min(low,high-.012)
        lead = max(0,1-(z-start)/.07)
        trail = max(0,1-(end-z)/corner)
        edge = .456*(high-low)*(1-sqrt(max(0,1-lead**2-trail**2)))
        return low+edge,high-edge

    def door(self,s):
        start,end,post = self.side_window
        # Drop the trailing shut line forward around the scoops, following the skin.
        sweep = {'m4':.057,'amggt':.026,'p911':.101,'gtr':-.027,
                 'f458':-.143,'aventador':-.338,'p1':-.266,'veyron':.052}[self.key]
        leading = max(start+.014,self.arch-b.base+.067)
        trailing = post+.025
        def seam(z0,t):
            z = z0+(.026*t if z0==leading else sweep*ease(t))
            return self.side(s,z,mix(self.fender(z),self.sill+.099,t),.005)
        path = [seam(leading,t) for t in steps(0,1,12)]
        path.extend(self.side(s,z,self.sill+.099,.006) for z in steps(leading+.054,trailing+sweep-.018,15))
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
        if not self.low:
            # Lower body-coloured sill folds outward toward the rear tyre.
            length = b.base-self.arch-.031
            patch(black,[[self.side(s,z,self.sill+y,dx) for y,dx in
                         [(.019,.052),(.026,.079),(.054,.071),(.094+.026*t**3,.006)]]
                         for t in steps(0,1,18) for z in [mix(-length,length,t)]])
            if self.key in ('m4','gtr'):
                rail(b.paint,[self.side(s,mix(-length,length,t),.298+.137*t**2,.009)
                              for t in steps(0,1,24)],.009,5)
            if s==1:
                centre = -b.base+.327 if self.key=='p911' else b.base-.337
                rail(dark,[self.side(s,centre+.079*cos(t),self.fender(centre)-.105+.081*sin(t),.004)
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
        return x,y+self.valance(self.z if d>0 else self.f,u,v),z

    def interior(self,s):
        x = s*.372
        y = b.spec['height']-.244
        z = b.spec.get('driver',{}).get('z',-.065)+.225
        box(black,(x,y-.33,z-.054),(.423,.598,.145),.056,-.165)
        pod(black,(x,y-.038,z),(.146,.144,.077),12)
        for d in sides:
            pod(black,(x+d*.181,y-.323,z-.131),(.062,.217,.092),8)

    def splitter(self,face):
        # Run the lower lip back under the bumper at the corners. The centre
        # remains the frontmost point, so every nose fits its collision box.
        reach = -b.nose-face(0,.02)[2]
        wing,wrap = {'m4':(.024,.031),'amggt':(.017,.066),'gtr':(.029,.019),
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
            if self.key in ('amggt','gtr','m4'):
                def fin(z,y,h):
                    return self.side(s,z,y,h)
                start = -b.base+self.arch+.04
                span = .432 if self.key=='amggt' else .159
                if self.key=='gtr':
                    panel(black,fin,[(start,.439,.597),(start+.078,.275,.693),(start+.178,.318,.725),
                                     (start+.217,.646,.733)],.007)
                    rail(nickel,[fin(start+.18*t,.501+.167*t,.016) for t in steps(0,1,6)],.014)
                    continue
                strip(black,fin,start,start+span,.609,.084,.007,tilt=.047)
                for y in [.599,.642]:
                    strip(nickel,fin,start+.031,start+span-.015,y,.009,.013,tilt=.04)

    def diffuser(self,end):
        # Fold the undertray up to meet the rear corners. Keep the vertical
        # fences inside the tray instead of leaving them hanging below it.
        kick = {'m4':.327,'amggt':.341,'p911':.299,'gtr':.421,
                'f458':.318,'aventador':.347,'p1':.39,'veyron':.303}[self.key]
        def boundary(u):
            edge = abs(u)
            if self.key in ('aventador','gtr'):
                return kick-.194*ease((edge-.753)/.169)-.079*ease((.401-edge)/.146)
            if self.key=='f458':
                return kick-.108*ease((edge-.532)/.24)+.111*ease((.286-edge)/.145)
            return kick-.159*ease((edge-.774)/.152)-.047*ease((.471-edge)/.157)
        stations = steps(-1,1,36)
        panel(black,end,[(u,.002,boundary(u)) for u in stations],.014,5)
        rail(alloy,[end(u,boundary(u),.016) for u in stations],.004,4)
        for s in sides:
            start = b.base+self.arch+.025
            patch(black,[[self.side(s,z,self.sill+h,dx) for h,dx in
                         [(.096,.003),(.048,.025),(.009,.028),(-.016,-.053)]]
                         for z in steps(start,self.z,12)])
        # The upper return sits under the bumper skin, tapering to a blade.
        rows = []
        for u in steps(-1,1,28):
            x,y,z = end(u,.023,.017)
            h = self.sill-.012+.029*abs(u)**4
            lip = mix(self.z-.002-.183*u*u,z,ease((abs(u)-.46)/.54))
            rows.append([(x,h,b.base+self.arch+.04),(x,h,z-.057),(x,h+.015,lip),
                         (x,h+.034,lip-.012),(x,y+.031,z-.016),(x,h+.034,b.base+self.arch+.04)])
        b.rings(black,rows)
        diffuser_fences(self,end)

    def rear_quarters(self,s):
        # Lower marker on the rear quarter behind the wheel opening.
        def flank(z,t,h):
            return self.side(s,z,mix(self.sill,self.fender(z),t),h)
        if self.key in ('m4','gtr','amggt','p911'):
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
            lettering('AMG',.062,nickel,lambda u,v:end(-.417+u,.617+v,.014))
            lettering('GT',.062,nickel,lambda u,v:end(.466+u,.617+v,.014))
        if self.key=='m4':
            lettering('M4',.067,black,lambda u,v:end(.416+u,.645+v,.019))
        label = dict(m4='M4',amggt='AMG  GT',p911='911',gtr='GT-R')[self.key]
        y = self.sill+.478*(self.tail-self.sill)
        box(black,(0,y,self.z-.107),(.488,.144,.018),.007)
        lettering(label,.106,b.white,lambda u,v:(u,y+v,self.z-.096))
        coupe_trim(self,end)
        rear_wing(self.key)
        if self.key in ('m4','gtr'):
            radius = .053 if self.key=='m4' else .065
            exhausts(radius=radius)
            exhausts(2.21*radius,radius,.049 if self.key=='gtr' else .012)
        elif self.key=='amggt':
            for s in sides:
                z = self.z-b.spec['exhaustInset']
                # Blend each pair of rectangular tips into a common recess.
                patch(black,[[(s*x,y,z+dz) for x,y in
                       [(.49,.174),(.491,.277),(.514,.306),(.734,.306),
                        (.772,.277),(.772,.163),(.49,.174)]] for dz in (-.259,-.017)])
                for dx in [0,.123]:
                    x = s*(b.spec['exhaustX']+dx)
                    def lip(k,d):
                        return [(x+s*.059*k*u,b.spec['exhaustY']+.047*k*v,z+d) for u,v in
                               [(-1,-.67),(-.88,.77),(-.69,1),(.97,1),(.83,-.73),(.634,-1),(-.835,-1),(-1,-.67)]]
                    patch(black,[lip(1,-.197),lip(1,0)])
                    patch(nickel,[lip(1,0),lip(.88,.002)])
                    b.rings(dark,[lip(.88,.002)[:-1],lip(.82,-.003)[:-1]])
        else:
            exhausts()

    def build(self):
        self.skin()
        self.greenhouse()
        self.nose_trim()
        self.tail_trim()
