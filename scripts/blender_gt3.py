"""Competition-specific aero, optical housings and UV panels for blender_editions."""
from math import cos, sin, pi
import bmesh
from mathutils import Vector
import __main__ as b
import blender_gt3_rear as rear_trim
from __main__ import (mix, ease, steps, rail, patch, lettering, black, nickel, alloy,
                      dark, chrome, red, ruby, led, glass)
from blender_racers import sides
from blender_sports_front import insert, ribbon, running_light, optic, curve, rounded, bonnet_badge, m4_race_grille
from blender_sports_front import gt911_lamp_frame, gt911_lens_height
from blender_sports_rear import lattice, light_pipe
from blender_sports_wheels import roundel_blue
from blender_coachwork import strip, bell, hermite
from blender_sports_cars import SportsCar

fronts = ('bentleygt3','rcfgt3','z06gt3','vantagegt3','m720gt3','f296','r8lms')
tyre_gold = b.material('Race tyre print','efc142',.08,.58)


# Door scallop depth, shoulder crest height and rear haunch rise (metres).
# Apply the same profile when fitting seams, ducts and the wheel arch returns.
sections = {
    'amggt3': (.009,.006,.008), 'gt3r': (.014,.006,.024),
    'm4gt3': (.008,.014,.012), 'nismogt3': (.011,.013,.009),
    'z4gt3': (.017,.012,.021), 'mustanggt3': (.025,.016,.014),
    'hevo2': (.055,.018,.022), 'f296': (.036,.007,.023),
    'r8lms': (.013,.009,.012), 'm720gt3': (.048,.008,.021),
    'rcfgt3': (.033,.019,.024), 'z06gt3': (.032,.016,.017),
    'bentleygt3': (.013,.009,.017), 'vantagegt3': (.023,.008,.022)
}


# Longitudinal centre / half-length, lateral centre / half-width and depth
# of the soft draw beneath the bonnet vents. Keep a crown along the centre
# spine. The insert, its blades and the paint all sample the same surface.
draws = {
    'm4gt3': (.618,.246,.357,.205,.034), 'r8lms': (.604,.222,.231,.222,.039),
    'f296': (.541,.181,.218,.202,.032), 'z06gt3': (.664,.225,.209,.222,.036),
    'm720gt3': (.691,.186,.177,.189,.037), 'vantagegt3': (.783,.364,.407,.161,.033),
    'rcfgt3': (.829,.253,.383,.171,.027), 'hevo2': (.594,.194,.285,.179,.036),
    'z4gt3': (.762,.207,.404,.141,.026), 'gt3r': (.673,.209,.301,.162,.031),
    'mustanggt3': (.643,.262,.399,.174,.035), 'amggt3': (.879,.474,.498,.207,.024),
    'bentleygt3': (.754,.315,.371,.178,.029), 'nismogt3': (.721,.25,.328,.132,.012)
}


# Width of the transition from the vertical flank to the wing, in fractions
# of the side panel height. The coupe noses keep their own crease positions.
returns = {
    'm4gt3':.147, 'nismogt3':.152, 'amggt3':.209, 'gt3r':.234,
    'bentleygt3':.182, 'rcfgt3':.162, 'z4gt3':.19, 'mustanggt3':.143, 'z06gt3':.173,
    'vantagegt3':.215, 'm720gt3':.228, 'f296':.22, 'hevo2':.151, 'r8lms':.175
}


# Bonnet valley width, wheel pod centre and pod height. Keep the two
# shoulders independent of the wheel cutout and the longitudinal hood line.
pods = {
    'm4gt3':(.29,.785,.009), 'nismogt3':(.34,.802,.012), 'amggt3':(.31,.794,.006),
    'bentleygt3':(.315,.8,.015), 'gt3r':(.28,.774,.019), 'rcfgt3':(.35,.819,.011), 'z4gt3':(.30,.785,.017),
    'mustanggt3':(.39,.824,.008), 'z06gt3':(.366,.817,.018),
    'vantagegt3':(.303,.783,.021), 'm720gt3':(.259,.805,.026),
    'f296':(.267,.806,.022), 'hevo2':(.397,.823,.008), 'r8lms':(.352,.814,.012)
}


# Rear shoulder height, corner setback and bumper waist in metres.
rear_sections = {
    'm4gt3':(.014,.046,.018), 'nismogt3':(.009,.038,.012),
    'amggt3':(.012,.024,.006), 'gt3r':(.023,.061,.022),
    'z4gt3':(.018,.053,.014), 'rcfgt3':(.014,.052,.019),
    'vantagegt3':(.024,.069,.023), 'mustanggt3':(.012,.033,.012),
    'hevo2':(.008,.029,.009), 'r8lms':(.014,.036,.012),
    'f296':(.019,.05,.015), 'm720gt3':(.026,.063,.022),
    'bentleygt3':(.018,.041,.012), 'z06gt3':(.016,.045,.014)
}


class CompetitionBody(SportsCar):
    @property
    def valley(self):
        return pods[self.model][0]

    def width(self,z,t):
        return self.contour(super().width(z,t),z,t)

    def contour(self,w,z,t):
        if not b.spec.get('gt3'):
            return w
        tuck,crest,_ = sections[self.model]
        # The return below the belt rises towards the rear air intake.
        door = ease((b.base-self.arch-abs(z))/.48)
        line = .759 if self.model=='amggt3' else .759+.076*z
        # A smoothstep on both sides of the shoulder made the side vertical
        # again at the bonnet weld. Run a parabola into the rolled upper edge.
        span = returns[self.model]
        turn = max(0,min(1,1-(1-t)/span))
        roll = .056*(ease((t-.85)/.15)-turn*turn)
        # Reduce the waist at the front corner. A deep lateral pull-in at
        # the top of a swept lamp made the reflection double back on itself.
        if self.model not in ('amggt3','gt3r'):
            roll += .029*turn**2*(1-ease((z-self.f)/.535))
        if self.model=='m4gt3':
            # The M4 has a separate straight, folded belt across the door.
            roll *= 1-ease((z+1.22)/.52)*ease((2.134-z)/.329)
        return w+roll+door*(crest*bell((t-line)/.104)-tuck*bell((t-line+.266)/.203))

    def setback(self,d,u,v):
        if self.model=='amggt3':
            # Keep the duct grid in the axle frame. Bring the radiator and
            # lower corners forward together, leaving a short splitter lip.
            x = abs(u)
            if d<0:
                chin = .024*ease((.24-v)/.24)
                brow = .091*max(0,(v-.63)/.37)**2
                return -.105+.152*x**3.2+chin+brow+.013*bell((v-.38)/.19)*x*x
            # Roll the tail into a continuous bumper below the light shelf.
            # Recess the lower apron around the diffuser.
            apron = .058*ease((.36-v)/.18)
            lip = .044*ease((v-.84)/.16)
            panel = .041+.162*x**3.65+.012*bell((v-.5)/.18)
            return self.tail_return(panel+apron+lip,u,v)
        if self.model=='m4clubsport':
            # Leave a broad painted cheek and a short return at the lamp.
            if d<0:
                return .069+.207*abs(u)**3.8+.022*ease((.21-v)/.21)+.083*ease((v-.766)/.234)
            # The side lens sits on a straighter quarter on this short boot.
            return .05+.067*abs(u)**3.5+.066*ease((.42-v)/.29)-.054*bell((v-.467)/.19)
        distance = super().setback(d,u,v)
        return self.tail_return(distance,u,v) if d>0 else distance

    def tail_return(self,distance,u,v):
        if not b.spec.get('gt3'):
            return distance
        # Turn the shelf behind the lights into the shoulder with a
        # continuous tangent. Match deck, bumper and side at the weld.
        _,depth,waist = rear_sections[self.model]
        x = abs(u)
        roll = max(0,(x-.72)/.28)
        shoulder = depth*roll**3*(.65+.35*ease((v-.45)/.39))
        draw = waist*bell((v-.545)/.135)*bell((x-.72)/.255)
        return distance+shoulder+draw

    def crown(self,z,u):
        return self.quarter(super().crown(z,u),z,u)

    def quarter(self,h,z,u):
        if not b.spec.get('gt3'):
            return h
        rise = sections[self.model][2]
        x = abs(u)
        # Roll the last few centimetres of the fender down towards the door.
        # The radius fades at the nose so lamp tips still meet the fascia.
        shoulder = (.48+1.8*(returns[self.model]-.15))*x**19*(1-x)
        rear = rise*bell((z-b.base+.065)/.57)*bell((x-.79)/.192)*(1-x**14)
        # Run the crown past the wheel centre into the lamp shelf. Keep
        # the edge fixed so the upper skin and the rear quarter still weld.
        tail = ease((z-b.base+.19)/.68)
        rear += rear_sections[self.model][0]*tail*bell((x-.772)/.208)*(1-x**12)
        valley,centre,depth = pods[self.model]
        # Camber the outer wing. Fade to the lamp shelf and the windscreen
        # with zero end slopes, leaving the measured nose centre unchanged.
        pod = depth*bell((x-centre)/.176)*ease((x-valley)/.31)*(1-x**14)
        pod *= ease((z-self.f)/.47)*ease((self.a+.11-z)/.63)
        z0,length,u0,width,depth = draws[self.model]
        r2 = ((z-self.f-z0)/length)**2 + ((x-u0)/width)**2
        draw = depth*max(0,1-r2)**2*ease(x/.105)
        return h+rear+pod-draw+shoulder*ease((z-self.f)/.36)*(.53+.47*ease((self.z-z)/.36))

    def deck_skin(self,zs,us):
        skin = super().deck_skin(zs,us)
        if self.model != 'amggt3':
            return
        # Cut both windows on existing grid lines. The collar, walls and
        # floor weld to the surrounding bonnet in Coach.skin.
        rows = [i for i,z in enumerate(zs) if .36 < z-self.f < 1.44]
        for side in sides:
            cols = [j for j,u in enumerate(us) if .25 < side*u < .72]
            interior = [skin[i*len(us)+j] for i in rows[1:-1] for j in cols[1:-1]]
            bmesh.ops.delete(b.bm,geom=interior,context='VERTS')
            self.amg_duct(side,[zs[i] for i in rows],sorted(side*us[j] for j in cols))

    def amg_duct(self,side,zs,us):
        # Map the rectangular cut to a tapered mouth with rounded corners.
        def perimeter(rows,cols):
            return ([(rows[0],u) for u in cols]+[(z,cols[-1]) for z in rows[1:-1]]
                    +[(rows[-1],u) for u in reversed(cols)]+[(z,cols[0]) for z in rows[-2::-1]])
        # Keep the dense wheel-arch stations on the outside only.
        ts = steps(-1,1,len(zs)-1)
        vs = steps(-1,1,len(us)-1)
        def point(t,v,inset=0,drop=0,floor=False):
            k = (1+(t*v)**8)**(-1/8)
            z = self.f+.868+t*k*(.446-inset)+.020*v*(1-t)
            u = .493+v*k*(.181-.018*t-inset)
            x,y,w = self.deck(z,side*u)
            if floor:
                # Arch over the tyre liner, then deepen towards both ends.
                y = .736-2.5*(z+b.base)**4
            return x,y-drop,w
        def ring(*args):
            return [point(t,v,*args) for t,v in perimeter(ts,vs)]
        outer = [self.deck(z,side*u) for z,u in perimeter(zs,us)]
        lip = ring(.009,.003)
        patch(b.paint,[outer,ring(-.012),ring(),lip])
        patch(black,[lip,ring(.014,.012),ring(.041,0,True)])
        patch(dark,[[point(t,v,.041,0,True) for v in vs] for t in ts])
        # The sloping blades sit below the lip, leaving the throat visible.
        for t in (-.63,-.31,.01,.33,.65):
            patch(black,[[point(t+dt,v,.041,-h,True) for dt,h in
                          ((-.043,-.003),(.022,.029),(.047,.030),(.053,-.003))]
                         for v in steps(-1,1,8)])

    def fair_skin(self,vertices):
        # Relax only the welded skin, before adding the wheel lips or optics.
        # Inverse-length weights keep densely sampled rows from drifting.
        # Move along the normal only, bounding the total movement under trim.
        samples = []
        b.bm.normal_update()
        for v in vertices:
            if v.is_boundary or len(v.link_edges)!=4:
                continue
            # The surface is tangent across the rolled belt. A hard normal
            # split on one steep quad would draw a short line in the paint.
            for e in v.link_edges:
                if e.is_manifold and e.calc_face_angle()<1.04:
                    b.round_edges.add(e)
            neighbours = [(e.other_vert(v),1/max(.001,e.calc_length())) for e in v.link_edges]
            scale = sum(w for _,w in neighbours)
            samples.append((v,v.co.copy(),v.normal.copy(),[(p,w/scale) for p,w in neighbours]))
        # Axle crowns have the longest longitudinal edges. Let those spans
        # relax further, keeping a tight tolerance at the bumper and glazing.
        for _ in range(6):
            changes = []
            for v,origin,n,neighbours in samples:
                delta = sum((p.co-v.co).dot(n)*w for p,w in neighbours)
                move = (v.co-origin).dot(n)+.52*delta
                x,z,h = abs(origin.x),abs(origin.y),origin.z
                free = ease((x-.55)/.21)*ease((h-.49)/.18)*ease((.63-abs(z-b.base))/.35)
                limit = .0035+.0035*free
                changes.append((v,origin+n*max(-limit,min(limit,move))))
            for v,p in changes:
                v.co = p

    def race_wiper(self):
        # A single parked blade with a trailing arm and a sprung hinge.
        # Both rails follow the curved windscreen and stop below the banner.
        lean = {'m4gt3':.34,'r8lms':-.25,'hevo2':.08,'vantagegt3':-.21,
                'amggt3':.22,'gt3r':-.16,'f296':-.11,'mustanggt3':.27,
                'nismogt3':.32,'m720gt3':.11,'rcfgt3':-.39,'z4gt3':.29,
                'bentleygt3':.27,'z06gt3':-.18}.get(self.model,.205)
        def at(t,offset,h):
            z = mix(self.a+.048,self.roof[2][0]-.328,t)
            return self.screen(z,lean*(t-.38)+offset,h)
        patch(black,[[at(t,u,h) for u,h in ((-.014,.005),(-.009,.017),
                      (.006,.021),(.013,.008))] for t in steps(.092,1,22)])
        rail(alloy,[at(t,.006,.021) for t in steps(.124,.965,19)],.0024,5)
        rail(black,[at(t,.102*(1-t/.56),.026) for t in steps(0,.56,14)],.009,8)
        for t,u,r in ((0,.102,.021),(.56,0,.013)):
            b.tube(black,at(t,u,.002),at(t,u,.039),r,12)
            b.tube(alloy,at(t,u,.039),at(t,u,.043),r*.48,8)

    def skin(self):
        if b.spec.get('gt3'):
            for profile in (self.roof,self.shoulder):
                if any(a[0]>=d[0] for a,d in zip(profile,profile[1:])):
                    raise ValueError(f'{self.model}: unordered spline {profile}')
        super().skin()


class GT911(CompetitionBody):
    """992 R and RS. The window seal, shoulder and wing use separate curves."""
    def __init__(self,model):
        super().__init__(model)
        self.model = model
        race = model=='gt3r'
        if not race:
            self.w -= .011  # reserve the lip within the 1900 mm envelope
        self.flare = .096 if race else .079
        self.tail = .823
        self.roof = [(-.827,.843,.49),(-.46,1.064,.596),(-.102,1.215,.186),
                     (.212,1.241,0),(.745,1.198,-.158),(1.24,1.067,-.313),
                     (1.61,.94,-.324),(1.811,.88,-.285)]
        self.a,self.c = self.roof[0][0],self.roof[-1][0]
        self.side_window = (-.539,1.164,.496)
        self.shoulder = [(self.f,.493,.176),(-1.885,.563,.36),(-1.675,.681,.68),(-1.441,.782,.159),
                         (-1.16,.821,.025),(-.63,.834,.02),(.26,.85,.036),
                         (1.26,.86 if race else .882,.028),(1.59,.882,-.041),
                         (2.07,.843,-.088),(self.z,self.tail,-.074)]

    def window_band(self,z):
        # Shallow, nearly straight sill. The two seals converge at a small
        # radiused tip, leaving a distinct strip of sail panel above the arch.
        low = hermite([(-.54,.88,.018),(.47,.912,.024),(.93,.93,.068),
                       (1.14,.952,.121),(1.164,.983,1.62)],z)
        high = hermite([(-.54,.901,.85),(-.30,1.082,.66),(-.054,1.184,.192),
                        (.212,1.207,0),(.658,1.165,-.172),(1.03,1.067,-.331),
                        (1.139,1.027,-.512),(1.164,.995,-1.72)],z)
        return low,high

    def width(self,z,t):
        # Carry the upper wing out to the far edge of the lamp socket.
        w = super().width(z,t)
        return w+.046*bell((z+1.84)/.235)*ease((-1.54-z)/.19)*ease((t-.49)/.51)

    def deck(self,z,u,dh=0):
        x,y,w = super().deck(z,u,dh)
        if z < -1.4:
            cx,rx,cz,rz = gt911_lamp_frame()
            a,t = (abs(x)-cx)/rx,(w-cz)/rz
            r = (a*a+t*t)**.5
            # Roll the wing into the gasket in physical coordinates, after
            # wrapping around the nose. Lower just the covered part of the tub.
            blend = ease((1.76-r)/.68)*ease((1-abs(u))/.061)*ease((z-self.f)/.117)
            # Continue the rake beyond the seal without extrapolating the
            # convex glass into a trough in front of the headlamp.
            seat = gt911_lens_height(a,t)+.035*max(0,r*r-1)
            seat -= .018*ease((1.12-r)/.22)
            y = mix(y,seat+dh,blend)
        return x,y,w

    def setback(self,d,u,v):
        x = abs(u)
        if d<0:
            # A shallow, planar radiator frame under the projecting nose.
            # Keep the louvres behind the leading edge of the splitter.
            return (.208*x**3.4 + .03*ease((.32-v)/.32)
                    + .104*ease((v-.69)/.31) - .021*bell((v-.62)/.17))
        # Profile through the exhaust surround, bumper beam, light shelf
        # and deck. Roll the beam in under the guide without a second ledge.
        centre = hermite([(0,.192,-.98),(.149,.095,-.24),(.34,.064,-.06),
                          (.49,.048,-.18),(.60,.001,-.07),(.625,0,0),(.65,0,0),
                          (.751,.114,.18),(.838,.12,.025),(.917,.124,.036),(1,.176,.59)],v)
        corner = hermite([(0,.316,-.38),(.247,.241,-.21),(.44,.233,-.01),
                          (.625,.19,0),(.743,.223,.062),(.918,.23,.035),
                          (1,.279,.43)],v)
        pocket = .076*ease((.41-x)/.104)*ease((v-.288)/.083)*ease((.62-v)/.055)
        return mix(centre,corner,x**3.35)+pocket

    def diffuser(self,end):
        # Both variants have a rising undertray behind the rear tyres.
        rear_trim.gt911_floor(self,end,decal if self.model=='gt3r' else None)

    def side(self,s,z,y,dx=0):
        x,y,w = super().side(s,z,y,dx)
        return x,y+.052*ease((z-1.68)/(self.z-1.68))*ease((.28-y)/.14),w

    def bumper(self,d,u,v,dz=0):
        # Raise the radiator and its horizontal blades together, fading
        # to the fixed crease where the bumper returns into the front wing.
        if d<0:
            v += .087*ease(v/.53)*ease((1-v)/.39)*ease((1-abs(u))/.12)
        x,y,z = super().bumper(d,u,v,dz)
        return x,y+(.052*ease((.28-y)/.14) if d>0 else 0),z

    def splitter(self,face):
        # One closed blade. Run the outboard ends back into the arch vanes.
        rows = []
        for u in steps(-1,1,48):
            x = face(u,.04)[0]
            t = abs(u)
            lip = -b.nose+.24*t**3.7
            x *= 1+.101*t**4
            rows.append([(x,h,lip+dz) for h,dz in
                         ((.119,.297),(.125,.047),(.134,.007),(.147,0),
                          (.162,.008),(.178,.044),(.196,.105),(.177,.297))])
        b.rings(black,rows)


class AMGGT3(CompetitionBody):
    def __init__(self):
        super().__init__('amggt3')
        self.model = 'amggt3'
        # Keep the duct mounts in the axle frame. Run one shallow tangent
        # across the door, easing into the rear deck only past the axle.
        self.f = -2.161
        self.flare = .095
        self.shoulder = [(self.f,.662,.405),(-1.795,.758,.153),(-b.base,.8,.018),(.65,.826,.012),
                         (1.42,.832,0),(1.94,.813,-.083),(self.z,self.tail,-.094)]
        self.cabin_half_width = self.glass_width(self.c,self.roof[-1][1])
        self.single_pane = False
        # Keep the showroom door cut (z=.78) inside the 53 mm pillar
        # from the sill to the header, clear of both panes.
        self.side_window = (-.184,1.309,.731)
        self.post_rake = .045

    def greenhouse(self):
        # The race screen starts aft of the bonnet crown. Leave the deck
        # and the two duct collars on their original stations in skin().
        self.a = -.494
        self.roof = [(self.a,.738,.591),(-.114,.967,.596),(.233,1.134,.268),
                     (.522,b.spec['height']-.062,0),(.852,1.143,-.195),
                     (1.336,1.012,-.36),*self.roof[6:]]
        super().greenhouse()
        for s in sides:
            self.quarter_vent(s)

    def glass_width(self,z,h):
        # Slight convexity across the door catches the studio reflection.
        # Meet the roof, cowl and mirror mounts at their original widths.
        width = super().glass_width(z,h)
        start,end,_ = self.side_window
        if start < z < end:
            t = (h-.845)/max(.01,self.roof_edge(z)-.845)
            if 0 < t < 1:
                width += .046*t*(1-t)*ease((z-start)/.38)*ease((end-z)/.4)
        return width

    def window_band(self,z):
        # No. 8 side reference, registered on the two wheel centres. The
        # sill stays almost straight until it sweeps up over the rear arch.
        low = hermite([(-.184,.869,-.39),(-.117,.859,.016),(.75,.88,.042),
                       (1.09,.902,.151),(1.275,.948,.427),(1.309,.981,1.76)],z)
        high = hermite([(-.184,.875,.84),(.095,1.038,.588),(.319,1.13,.19),
                        (.524,1.151,0),(.833,1.126,-.164),(1.21,1.042,-.321),
                        (1.285,1.012,-.59),(1.309,.985,-1.79)],z)
        return low,high

    def wing_mirror(self,s,z):
        # Keep the pedestal on the small triangle at the foot of the glass.
        super().wing_mirror(s,z-.114)

    def quarter_vent(self,s):
        # Recessed oval in the fixed pane. Follow the taper in plan as
        # well as the descending roof line, including the rolled lip.
        def oval(r,d):
            ring = []
            for a in steps(0,2*pi,32):
                dz = .116*r*cos(a)
                z = 1.084+dz
                y = .994-.191*dz+.062*r*sin(a)
                ring.append((s*(self.glass_width(z,y)+d),y,z))
            return ring
        patch(black,[oval(1,.002),oval(.948,.012),oval(.862,.012),oval(.804,.006)])
        patch(dark,[oval(.804,.006),oval(.43,.005),oval(.001,.005)])


def coupe(model):
    if model in ('gt3r','gt3rs'):
        return GT911(model)
    if model=='amggt3':
        return AMGGT3()
    c = CompetitionBody(model)
    c.model = model
    if model=='m4clubsport':
        from blender_m4 import club_profile
        club_profile(c)
    if model=='m4gt3':
        delta = c.roof[3][1]+.043-b.spec['height']
        c.roof = [(z,h-delta*ease((z-c.a)/.67)*ease((c.c-z)/.914),s) for z,h,s in c.roof]
        c.flare = .083
        c.shoulder[1] = (-b.base,.839,.021)
    if model=='nismogt3':
        c.flare = .086
        c.roof[1] = (-.398,1.155,.488)
        c.roof[2] = (-.104,1.275,.181)
        # One rising fold across both arches, with a short deck return.
        c.shoulder[1:] = [(-b.base,.824,.044),(.038,.886392,.044),
                          (b.base,.886392+(b.base-.038)*.044,.044),
                          (1.956,.969,.016),(c.z,.974,0)]
        c.quarter_window = (.025,.324,.116)
        c.roof = [(z,h-.029*ease((z-c.a)/.54),s) for z,h,s in c.roof]
    return c


def tyre_marks(model,w,r):
    # Lettering sits on the flat part of the outer sidewall and spins with it.
    label = {'brz':'YOKOHAMA','grsupra':'BRIDGESTONE','supragt500':'BRIDGESTONE','ae86':'TOYO','f296':'GOODYEAR',
             'm4gt3':'MICHELIN','m720gt3':'MICHELIN','z4gt3':'YOKOHAMA'}.get(model,'PIRELLI')
    ink = b.white if label in ('TOYO','MICHELIN','ADVAN','BRIDGESTONE','YOKOHAMA') else tyre_gold
    for a,title in [(0,label),(pi,'P ZERO' if label=='PIRELLI' else label)]:
        def at(u,v):
            y = r-.054+v
            t = a-u*(1.49 if b.spec.get("gt3") else 1)/(r-.054)
            return (w+.0018,y*cos(t),y*sin(t))
        if b.spec.get('gt3'):
            lettering(title,.031 if model=='r8lms' else .043,ink,at,2,.0014)
            # Registration strokes flank the tyre maker without crossing the tread.
            for s in sides:
                x = s*(.017+.0125*len(title))
                patch(ink,[[at(x+s*d+.27*v,v) for v in (-.011,.011)] for d in (0,.006)])
        else:
            lettering(title,.029 if model=='mclarenvgt' else .034,ink,at,1,.00065)


def audi_flank(c,s):
    # The window edge and upper blade rake back together. Put the rings
    # on the blade so they remain circular on both sides of every wrap.
    def sail(z,h,d):
        return s*(c.glass_width(z,h)+d),h,z
    def quarter(t,v,d):
        z = mix(.475+.151*v,1.491-.716*v,t)
        low = .895+.009*t
        high = hermite(c.roof,z)-.013
        h = mix(low,high,v)
        return sail(z,h,d)
    patch(black,[[quarter(t,v,.009) for v in steps(0,1,12)] for t in steps(0,1,23)])
    for i in range(4):
        rail(nickel,[sail(.753+i*.055+.038*cos(a),.977+.036*sin(a),.019)
                     for a in steps(0,2*pi,32)],.005,6)
    for k in (.01,.069):
        rail(alloy,[quarter(k,v,.014) for v in steps(.06,.922,12)],.004,5)
    def panel(z,y,d):
        return c.side(s,z,y,d)
    # A flush door and the blade share a single inclined rear shut line.
    rail(black,[panel(-.884,y,.005) for y in steps(.144,.814,10)],.003,5)
    rail(black,[panel(.321+.187*t,.192+.65*t,.005) for t in steps(0,1,15)],.003,5)
    strip(dark,panel,.152,.321,.764,.017,.009,n=14)
    for i in range(4):
        y = .277+i*.12
        ribbon(black,panel,[(-.955,y),(-.922,y+.003),(-.873,y+.005)],.011,.008)
    # The outer skin rolls into a shallow black trapezoid, with the duct
    # mouth only at its aft edge. The painted shoulder remains above it.
    def blade(t,v,d):
        z = mix(.303+.18*v,.791+.256*v,t)
        y = mix(.282+.057*t*t,.749+.031*t,v)
        return panel(z,y,d)
    patch(black,[[blade(t,v,d) for v,d in
                 ((0,.002),(.033,.016),(.117,.017),(.45,.019),(.845,.021),(.95,.02),(1,.004))]
                 for t in steps(0,1,22)])
    patch(dark,[[blade(t,v,d) for t,d in ((.882,.024),(.971,.032),(1,.009))]
                for v in steps(.098,.93,12)])
    rail(alloy,[blade(t,.032,.021) for t in steps(.04,.94,18)],.004,5)
    def badge(u,v):
        return blade(.144+.708*(u if s<0 else 1-u),.761-.13*v,.026)
    decal(badge,(6,250),16,(1623,1657))
    # Reuse the bumper tab on the outboard face of the intake below the lamp.
    def sponsor(u,t):
        return panel(-2.224+.206*(u if s<0 else 1-u),.283-.057*t,.034)
    decal(sponsor,(1242,1491),12,(1619,1659))
    # Sill end vent, a low black oval behind the door.
    def port(r,h):
        return [panel(.774+.098*r*cos(t),.169+.045*r*sin(t),h) for t in steps(0,2*pi,32)]
    patch(alloy,[port(1.2,.025),port(1.06,.053),port(.923,.055)])
    patch(dark,[port(.934,.054),port(.51,.046),port(.001,.046)])
    patch(black,[[panel(z,h,d) for h,d in ((.06,-.091),(.064,.045),(.093,.05),(.11,.013))]
                 for z in steps(-.948,.948,26)])
    # Corner inlets continue down the side of the splitter.
    insert(panel,[(-2.311,.139,.384),(-2.214,.123,.404),(-2.075,.133,.406),
                  (-1.94,.186,.447),(-1.891,.387,.46)],.018,centre=black)
    for y in (.137,.207):
        ribbon(dark,panel,[(-2.264,y),(-2.018,y+.007),(-1.91,y+.139)],.035,.021)
    patch(black,[[panel(z,h,d) for h,d in ((.066,-.102),(.071,.033),(.1,.037),(.121,.003))]
                 for z in steps(c.f,-1.746,16)])
    # Exposed rear corner behind the wheel cut-out.
    insert(panel,[(1.781,.101,.135),(1.919,.089,.224),(2.086,.081,.282),(c.z,.126,.434)],.018)
    patch(black,[[panel(z,h,d) for h,d in ((.066,-.079),(.073,.033),(.103,.04),(.122,.012))]
                 for z in steps(1.746,c.z,14)])
    b.slab(black,[(s*.826,h,z) for h,z in
                  ((.064,1.876),(.063,b.tail-.009),(.273,b.tail-.019),(.255,2.092),(.169,1.994))],
           (s*.018,0,0))
    for y in (.211,.286):
        b.slab(dark,[(s*.881,h,z) for h,z in
                     ((y-.043,2.016),(y-.021,2.16),(y,2.16),(y-.031,2.016))],(s*.019,0,0))
    for y in (.397,.471):
        ribbon(dark,panel,[(2.026,y),(2.124,y+.013),(c.z,y+.028)],.026,.017)


def endurance_splitter(model,face):
    # Let the floor run outboard of the recessed radiators, nearly to
    # the full track width. Fold the edge back beneath the dive planes.
    rows = []
    rim = []
    for u in steps(-1,1,48):
        x,_,z = face(u,.04)
        turn = ease((abs(u)-.78)/.22)
        w = u*1.022
        tip = -b.nose+.092*u*u+.153*turn
        rows.append([(x,.141,z+.03),(w,.112,tip+.008),(w,.104,tip),
                     (w,.081,tip+.006),(w,.078,z+.071),(x,.084,z+.175)])
        rim.append([(w,.114,tip+.006),(w,.105,tip-.001),(w,.09,tip+.002)])
    patch(black,rows)
    if model=='m720gt3':
        # Colour swatch at the foot of the left flank, below the floor.
        layer = print_layer()
        for vertex in patch(b.paint,rim):
            vertex[layer] = (22,491,1)


def race_flank(c,s):
    def panel(z,y,d):
        return c.side(s,z,y,d)

    # Fold the painted sill out to the flat carbon floor. Keep both ends
    # inside the arch lips and leave the centre open for the sill decals.
    corvette = c.model=='z06gt3'
    rows = []
    for z in steps(-.949,.949,42):
        y = .231+.075*ease((z-.217)/.64) if corvette else .176+.051*ease((z-.337)/.56)
        rows.append([panel(z,y+.021,-.004),panel(z,y,.012),
                     (s*1.019,.141,z),(s*1.022,.102,z)])
    patch(b.paint,rows)
    patch(black,[[(s*x,h,z) for x,h in ((1.007,.113),(1.026,.103),(1.025,.082),(.874,.081))]
                 for z in steps(-.949,.949,16)])
    if corvette:
        # The C8 intake faces forward. Its upper lip projects well past
        # the door, then rolls back into the shoulder over the rear tyre.
        path = curve((.018,.739),(.223,.719),(.536,.663),(.812,.796),26)
        insert(panel,rounded([(.333,.694,.704),(.431,.614,.705),(.461,.343,.708),
                              (.513,.315,.714),(.666,.481,.739),(.806,.783,.791)]),
               .025,centre=dark,cuts=9)
        patch(black,[[panel(z,y+dh,d) for dh,d in
                      ((.007,-.003),(.019,.045*k),(.007,.098*k),(-.014,.09*k),(-.067*k,.009))]
                     for z,y in path for k in [ease(z/.39)*ease((.824-z)/.21)]])
        rail(alloy,[panel(z,y+.008,.099*ease(z/.39)*ease((.824-z)/.21)) for z,y in path],.003,5)
        # Hot air exits vertically aft of the front wheel.
        insert(panel,[(-.938,.278,.678),(-.897,.287,.687),(-.827,.59,.694),
                      (-.814,.681,.696)],.015,centre=black)
        for y in (.39,.464,.538,.612):
            ribbon(dark,panel,[(-.931,y),(-.91+.19*(y-.32),y+.019)],.021,.009)
        # Sliding side glass, upper and lower runners and a small latch.
        def pane(z,y):
            return s*(c.glass_width(z,y)+.009),y,z
        for y,start,end in ((.853,-.368,.201),(1.025,-.219,.227)):
            rail(black,[pane(z,y+.049*z) for z in steps(start,end,10)],.006,6)
        for a,bottom in ((-.219,-.368),(.227,.201)):
            rail(black,[pane(z,.853+.172*t+.049*z) for t in steps(0,1,8)
                        for z in [mix(bottom,a,t)]],.005,5)
        rail(alloy,[pane(.186,.901),pane(.192,.943)],.009,7)
    else:
        # The McLaren door is a painted aero channel, with openings only
        # at the aft end and at the low brake feed. Leave the wrap exposed.
        path = curve((-.848,.559),(-.401,.589),(.359,.714),(.875,.684),36)
        patch(b.paint,[[panel(z,y+dh*k,d*k) for dh,d in
                        ((.048,-.005),(.011,.022),(-.009,.035),(-.024,-.006))]
                       for z,y in path for k in [.1+ease((z+.848)/.68)*ease((.889-z)/.178)]])
        insert(panel,rounded([(.558,.64,.656),(.703,.527,.675),(.833,.466,.681),
                              (.917,.479,.627),(.939,.52,.562)]),.014,centre=dark)
        # The leading tip stays below the white roundel of the No. 5.
        insert(panel,rounded([(.302,.176,.186),(.447,.145,.217),(.595,.151,.209),
                              (.716,.166,.179)]),.018,centre=black)

    # Wrap the corner dive planes around to the front wheel opening.
    for y in (.152,.229):
        path = curve((c.f,y),(c.f+.191,y+.011),(-1.89,y+.033),(-1.783,y+.227),19)
        patch(black,[[panel(z,h+dh,d) for dh,d in
                      ((.009,-.005),(.009,.046),(-.007,.047),(-.015,-.004))] for z,h in path])
    if corvette:
        insert(panel,[(c.f,.13,.493),(-2.197,.136,.48),(-1.964,.175,.516),
                      (-1.813,.33,.554),(-1.78,.458,.571)],.009,centre=black)
        # Vertical rear fence closes off the underside behind the wheel.
        patch(black,[[panel(z,y,d) for y,d in ((.268,-.014),(.195,.032),(.103,.037),(.081,-.086))]
                     for z in steps(1.752,c.z,18)])



def matrix(face,u,v,dx,dy):
    strip(black,face,u-.031,u+2*dx+.031,v+dy,dy+.055,.036,power=6,n=12)
    for i in range(3):
        for j in range(3):
            x,y = u+dx*i,v+dy*j
            strip(nickel,face,x-.019,x+.019,y,.04,.041,power=4,n=8)
            strip(led,face,x-.013,x+.013,y,.027,.045,power=2,n=8)


def continental_front(face):
    # Rounded mesh frame and two unequal circular lamps per wing.
    insert(face,rounded([(-.481,.486,.711),(-.451,.388,.843),(-.367,.367,.87),
                         (.367,.367,.87),(.451,.388,.843),(.481,.486,.711)],.18),
           .019,alloy,cuts=14)
    lattice(face,-.434,.434,.401,.837,.023,22,7)
    insert(face,[(-.541,.123,.239),(-.435,.089,.32),(.435,.089,.32),(.541,.123,.239)],.021)
    lattice(face,-.451,.451,.122,.291,.026,19,3)
    for s in sides:
        def wing(u,v,h):
            return face(s*u,v,h)
        insert(wing,[(.568,.157,.363),(.677,.099,.474),(.887,.099,.471),(.967,.208,.298)],.024)
        lattice(wing,.686,.87,.145,.408,.03,6,4)
        ribbon(black,wing,[(.64,.156),(.82,.212),(.957,.351)],.043,.018)
        for u,v,rx,ry in ((.637,.704,.126,.196),(.856,.734,.078,.133)):
            def ring(r,h):
                return [wing(u+rx*r*cos(a),v+ry*r*sin(a),h) for a in steps(0,2*pi,40)]
            patch(black,[ring(1.08,0),ring(1,.018),ring(.91,.019)])
            patch(led,[ring(.935,.022),ring(.856,.023)])
            patch(glass,[ring(.876,.021),ring(.65,.033),ring(.38,.041),ring(.001,.045)])
            patch(nickel,[ring(.49,.041),ring(.423,.044)])
            patch(dark,[ring(.428,.044),ring(.22,.05),ring(.001,.052)])
        for i in range(3):
            ribbon(nickel,wing,[(.024,.929-i*.011),(.137-i*.024,.947-i*.011)],.024,.005)
    strip(black,face,-.037,.037,.921,.048,.026,n=16)
    lettering('B',.043,nickel,lambda x,y:face(x,.921+1.62*y,.033))


def audi_headlight(c,s):
    # Sample the same height on both faces of the bumper. Turn the normal
    # around the weld, carrying the white brow into the front quarter.
    def light(t,y,h):
        if t<=1:
            v = (y-c.sill)/(c.fender(c.f)-c.sill)
            x,level,z = c.bumper(-1,s*t,v,h)
            x,_,z = c.bumper(-1,s*t,v-(level-y)/.536,h)
            return x,y,z
        a = min(1,(t-1)/.044)*pi/2
        x,_,z = c.side(s,c.f+max(0,t-1.044),y,h*sin(a))
        return x,y,z-h*cos(a)
    rows = [(.458,.526,.531),(.576,.463,.538),(.68,.456,.548),(.921,.462,.571),
            (1,.467,.58),(1.044,.467,.58),(1.218,.477,.608),(1.287,.508,.621),
            (1.388,.635,.639)]
    for left,right in zip(rows,rows[1:]):
        patch(glass,[[light(t,mix(lo,hi,v),h) for v,h in
                     ((0,.001),(.064,.017),(.291,.02),(.84,.022),(.954,.02),(1,0))]
                     for f in steps(0,1,8)
                     for t,lo,hi in [tuple(mix(a,b,f) for a,b in zip(left,right))]])
    path = [(.501,.522),(.667,.535),(.912,.556),(1,.565),(1.044,.565),(1.202,.591),(1.314,.613)]
    stations = [(mix(x,z,t),mix(y,w,t)) for (x,y),(z,w) in zip(path,path[1:]) for t in steps(0,1,8)[:-1]]
    running_light(light,stations,.028,.007)
    for t,h in ((.671,.489),(.832,.502)):
        optic(light,t,h,.033,.12,.19,.026)
    running_light(light,[(.866,.548),(.896,.477),(.96,.48)],.027,.007)
    running_light(light,[(1.205,.587),(1.158,.495),(1.079,.493)],.029,.006)
    for i in range(3):
        t = 1.065+i*.032
        ribbon(alloy,light,[(t,.506),(t+.019,.553)],.025,.008)


def front(c,face):
    m = c.model
    if m=='bentleygt3':
        return continental_front(face)
    if m=='rcfgt3':
        # Spindle surround. Build the hourglass from horizontal sections.
        def vertical(v,u,d):
            return face(u,v,d)
        insert(vertical,[(.031,-.568,.568),(.103,-.571,.571),(.235,-.53,.53),
                        (.554,-.369,.369),(.906,-.566,.566)],.029,nickel,cuts=18)
        for v in steps(.128,.801,11):
            w = .361+.39*abs(v-.554)
            ribbon(alloy,face,[(u,v+.036*abs(u)) for u in steps(-w,w,14)],.032,.005)
        rail(chrome,[face(.112*cos(a),.468+.117*sin(a),.047) for a in steps(0,2*pi,26)],.007,5)
        ribbon(chrome,face,[(.014,.568),(-.063,.424),(.079,.424)],.054,.011)
    elif m=='vantagegt3':
        rows = [(.0,.078,.719),(.379,.084,.69),(.484,.084,.631),
                (.604,.092,.479),(.744,.127,.396),(.811,.197,.272)]
        insert(face,[(-x,l,h) for x,l,h in reversed(rows[1:])]+rows,.027,cuts=7)
        rail(nickel,[face(u,.706-.049*(u/.371)**2,.036) for u in steps(-.371,.371,20)],.011)
        for v in (.178,.282,.386,.49,.594):
            span = .698-.396*v
            ribbon(black,face,[(u,v) for u in steps(-span,span,22)],.039,.016)
    elif m=='r8lms':
        insert(face,[(-.612,.362,.401),(-.526,.059,.628),(-.429,.046,.676),
                     (.429,.046,.676),(.526,.059,.628),(.612,.362,.401)],.024,alloy)
        for i in range(4):
            rail(nickel,[face(.069*(i-1.5)+.047*cos(t),.873+.076*sin(t),.019)
                        for t in steps(0,2*pi,22)],.005,5)
        for u in (-.354,-.118,.118,.354):
            strip(black,face,u-.101,u+.101,.743,.036,.021,n=8)
    elif m=='z06gt3':
        # Wide at the brow, narrowing inwards at the splitter.
        insert(face,reflected([(0,.043,.607),(.364,.047,.63),(.449,.091,.658),
                               (.553,.542,.711),(.578,.682,.719)]),.023,cuts=8)
        for u in steps(-.414,.414,14):
            ribbon(dark,face,[(u,v) for v in steps(.072,.596,8)],.034,.006)
    elif m=='m720gt3':
        insert(face,reflected([(0,.046,.464),(.39,.048,.453),(.578,.054,.398),
                               (.714,.063,.237),(.737,.08,.103)]),.023,cuts=7)
        for u in (-.436,0,.436):
            ribbon(alloy,face,[(u,v) for v in steps(.067,.428,7)],.035,.006)
        # Endurance light bar seated between the eye sockets.
        strip(black,face,-.254,.254,.544,.059,.029,power=8,n=18)
        for u in steps(-.225,.225,20):
            for v in (.527,.564):
                strip(nickel,face,u-.007,u+.007,v,.013,.034,n=5)
    else:
        w,peak = .907,.478
        insert(face,[(-w,.245,.434),(-.863*w,.054,peak),(-.19,.043,peak-.041),
                     (.19,.043,peak-.041),(.863*w,.054,peak),(w,.245,.434)],.026,cuts=6)
    for s in sides:
        def lens(u,v,h):
            return face(s*u,v,h)
        def hood(z,u,h):
            return c.deck(c.f+z,s*u,h)
        def brow(z,u,h):
            # Follow the return from the bumper to the bonnet. Rotate the
            # lens offset through the joint to keep the light pipe continuous.
            offset = z-.143
            pitch = ease((offset+.082)/.166)*pi/2
            # A short tangent fillet avoids a kink where the two panels meet.
            radius = .042
            if offset<=-radius:
                x,y,w = lens(u,1+offset/.584,0)
            elif offset>=radius:
                x,y,w = hood(offset,u,0)
            else:
                t = .5+.5*offset/radius
                p = lens(u,1-radius/.584,0)
                q = hood(0,u,0)
                r = hood(radius,u,0)
                x,y,w = (mix(mix(a,b,t),mix(b,c,t),t) for a,b,c in zip(p,q,r))
            return x,y+h*sin(pitch),w-h*cos(pitch)
        if m=='r8lms':
            audi_headlight(c,s)
        elif m=='rcfgt3':
            insert(lens,[(.505,.656,.677),(.65,.664,.794),(.849,.697,.907),(.956,.92,.934)],.021,centre=glass)
            for u,v in ((.649,.735),(.742,.759),(.832,.809)):
                cup = [(u-.043,v+.04),(u+.049,v+.06),(u+.031,v-.025),(u-.021,v-.033),(u-.043,v+.04)]
                ribbon(nickel,lens,cup,.034,.005)
                optic(lens,u,v,.022,.33,.26,.035)
            blade = [(.574,.639),(.51,.589)]+curve((.51,.589),(.48,.566),(.502,.566),(.544,.569),5)[1:]
            blade += curve((.544,.569),(.644,.577),(.79,.603),(.891,.657),13)[1:]
            ribbon(black,lens,blade,.023,.021)
            strip(b.amber,lens,.84,.905,.83,.01,.038,tilt=.065,n=8)
            running_light(lens,blade,.036,.007)
            ribbon(nickel,lens,[(.581,.708),(.752,.839),(.902,.908)],.031,.005)
        elif m=='m720gt3':
            insert(lens,rounded([(.377,.564,.602),(.472,.513,.695),(.634,.519,.821),
                         (.824,.552,.927),(.909,.733,.932),(.948,.865,.908)],.4),
                         .024,centre=dark,cuts=6)
            running_light(lens,curve((.427,.58),(.568,.595),(.761,.63),(.875,.698),19),.041,.0061)
            ribbon(alloy,lens,curve((.436,.638),(.626,.789),(.84,.923),(.904,.902),17),.035,.008)
            for u in steps(.63,.865,5):
                v = .728+.395*(u-.63)
                strip(alloy,lens,u-.019,u+.019,v,.031,.037,n=8)
                strip(led,lens,u-.011,u+.011,v,.013,.042,n=6)
            ribbon(nickel,lens,curve((.458,.56),(.61,.525),(.797,.591),(.871,.692),14),.033,.005)
            insert(lens,rounded([(.646,.206,.367),(.663,.152,.458),
                                 (.773,.15,.457),(.795,.203,.383)],.4),.035,cuts=6)
            for u in (.697,.74):
                for v in (.211,.276,.341,.406):
                    strip(nickel,lens,u-.018,u+.018,v,.047,.041,n=7)
                    strip(led,lens,u-.011,u+.011,v,.026,.045,n=6)
        elif m=='vantagegt3':
            insert(brow,rounded([(-.045,.551,.683),(.003,.495,.766),(.092,.492,.823),
                         (.147,.554,.863),(.209,.63,.862),(.262,.733,.821),(.279,.773,.786)],.39),.022,centre=dark)
            for z,u in [(.069,.606),(.121,.728)]:
                optic(brow,z,u,.057,.73,.31,.036,20)
            running_light(brow,curve((-.023,.55),(-.059,.769),(.08,.895),(.233,.824),24),.039,.007)
            for z,u in ((.177,.759),(.201,.777),(.225,.79)):
                strip(nickel,brow,z-.012,z+.012,u,.013,.036,n=6)
            ribbon(nickel,brow,curve((-.012,.516),(.082,.52),(.196,.631),(.262,.766),16),.031,.006)
        else:
            # Separate outlines for the Corvette's long, pointed brow and
            # the shorter lamp that straddles the Ferrari's leading edge.
            if m=='z06gt3':
                insert(brow,rounded([(.039,.407,.417),(.077,.467,.627),(.116,.52,.735),(.143,.561,.779),
                             (.177,.601,.79),(.313,.735,.857),(.487,.85,.877)]),.021,centre=dark)
                running_light(brow,curve((.049,.434),(.122,.522),(.274,.718),(.454,.858),21),.036,.0068)
                ribbon(nickel,brow,curve((.069,.592),(.156,.807),(.294,.83),(.448,.864),17),.033,.005)
                for z in (.103,.154,.217):
                    optic(brow,z,.514+.99*z,.023,.76,.338,.033,12)
                for z in (.267,.301,.335):
                    strip(led,brow,z-.011,z+.011,.595+.645*z,.009,.037,n=6)
            else:
                # Short inner eyebrow and a much deeper outboard matrix.
                insert(lens,[(.466,.722,.791),(.532,.681,.826),(.679,.711,.878),
                             (.787,.742,.935),(.905,.805,.972),(.934,.892,.967)],.022,centre=glass)
                running_light(lens,curve((.489,.771),(.606,.811),(.745,.872),(.897,.936),24),.04,.009)
                for u in (.565,.656):
                    optic(lens,u,.743+(u-.565)*.386,.021,.33,.22,.038,14)
                for u in (.739,.777,.815,.853,.891):
                    for v in (.772,.819):
                        strip(tyre_gold,lens,u-.013,u+.013,v+(u-.739)*.47,.017,.041,power=3,n=6)
        if m=='vantagegt3':
            insert(lens,[(.688,.409,.455),(.759,.169,.5),(.854,.119,.434),(.909,.129,.199)],.024)
            layer = print_layer()
            blades = patch(b.paint,[[lens(u+dx,v,.034) for dx in (-.014,.014)]
                                    for u,v in [(.704,.463),(.747,.43),(.836,.15),(.88,.123)]])
            for vertex in blades:
                vertex[layer] = (1518,1600,1)
        elif m=='z06gt3':
            insert(lens,[(.561,.229,.489),(.621,.157,.596),(.889,.139,.749),
                         (.948,.161,.766),(.979,.261,.731)],.027,cuts=8)
        elif m!='m720gt3':
            insert(lens,[(.557,.093,.242),(.699,.071,.498),(.918,.142,.581),(.961,.175,.214)],.028,cuts=6)
        if m=='z06gt3':
            matrix(lens,.732,.262,.054,.118)
            for u in (.635,.676):
                for v in (.183,.26):
                    strip(led,lens,u-.014,u+.014,v,.029,.042,power=2,n=7)
        for v in (.113,.242):
            patch(black,[[lens(u,v+.196*t*t,d) for d in (.015,.076*t+.036)]
                        for t in steps(0,1,11) for u in [.71+.277*t]])
        if m=='f296':
            # Square endurance lamps flanking the central grille.
            insert(lens,[(.537,.185,.382),(.687,.187,.405)],.046,cuts=4)
            for u in (.57,.61,.65):
                for v in (.238,.298,.358):
                    strip(tyre_gold,lens,u-.014,u+.014,v,.022,.052,power=3,n=6)
            # Thin splitter bridge separating the two squared brake scoops.
            insert(lens,[(.485,.071,.281),(.558,.077,.385),(.754,.122,.412),
                         (.818,.217,.34)],.037,cuts=4)
            ribbon(alloy,lens,[(.491,.078),(.56,.09),(.743,.127),(.802,.238)],.047,.009)
            # A pair of recessed quarter-turn fasteners on the leading panel.
            strip(black,hood,.07,.13,.32,.014,.012,n=9)
            strip(nickel,hood,.085,.115,.32,.003,.014,n=5)
        for t in steps(.325,.886,5):
            x,y,z = lens(t,.064,.033)
            b.tube(alloy,(x,y,z),(x,y+.115,z+.018),.005,6)


def tail(model,lamp):
    if model=='bentleygt3':
        # Concentric oval lenses with a swept upper edge.
        def oval(r):
            return [(.704+.206*r*cos(t),.734+.084*r*sin(t)+.033*r*cos(t))
                    for t in steps(0,2*pi,64)]
        patch(black,[[lamp(x,y,h) for x,y in oval(r)] for r,h in ((1.18,0),(1.1,.016),(.975,.018))])
        patch(ruby,[[lamp(x,y,h) for x,y in oval(r)] for r,h in ((1,.018),(.63,.029),(.001,.03))])
        light_pipe(lamp,oval(.828),.036,.009,1)
        return True
    if model=='f296':
        # The race car uses a single high blade above the extraction mesh.
        insert(lamp,[(.45,.791,.866),(.507,.753,.871),(.869,.756,.88),(.923,.812,.845)],.026,centre=glass)
        # A slim blade in a dark capsule. Keep both ends round and let the
        # upper and lower edges meet the smoked corner at the same height.
        path = curve((.475,.829),(.582,.836),(.802,.835),(.916,.833),34)
        ribbon(ruby,lamp,path,.031,.031)
        light_pipe(lamp,path,.038,.0081,.81)
        ribbon(ruby,lamp,curve((.508,.799),(.596,.81),(.844,.786),(.895,.815),15),.034,.006)
        for u in steps(.545,.847,9):
            strip(ruby,lamp,u-.011,u+.011,.8,.01,.037,n=4)
        for x in (.552,.796):
            strip(nickel,lamp,x,x+.052,.778,.006,.032,n=6)
    elif model=='z4gt3':
        # E89 clusters have a level lower edge and a high, chamfered outer corner.
        insert(lamp,[(.347,.676,.699),(.443,.673,.833),(.602,.677,.874),
                     (.806,.686,.919),(.943,.697,.862),(.974,.721,.817)],.022,centre=ruby)
        strip(nickel,lamp,.416,.899,.702,.011,.032,tilt=.016,n=20)
        for v in (.736,.803):
            path = curve((.377,v-.034),(.489,v+.012),(.733,v-.014),(.957,v+.03),36)
            light_pipe(lamp,path,.035,.0075,.64)
    elif model=='z06gt3':
        for x in (.347,.661):
            insert(lamp,[(x,.785,.817),(x+.068,.702,.824),(x+.212,.651,.868),(x+.277,.789,.891)],.027,centre=ruby)
            path = [(x+.023,.802),(x+.072,.748),(x+.145,.715),(x+.216,.714),
                    (x+.244,.793),(x+.253,.85),(x+.17,.825)]
            # Start on a straight to avoid an open mitre at the outer point.
            mid = (x+.099,.812)
            outline = rounded([mid]+path+[mid],.24)
            ribbon(black,lamp,outline,.03,.021)
            light_pipe(lamp,outline,.039,.0077,1)
            strip(black,lamp,x+.099,x+.218,.778,.025,.039,tilt=-.013,n=9)
            strip(nickel,lamp,x+.119,x+.204,.782,.005,.041,tilt=-.011,n=7)
    elif model=='rcfgt3':
        # The RC F has a long straight leg under the clear cells. Most of
        # the change in direction happens at the very end of the lens.
        insert(lamp,[(.273,.694,.733),(.565,.672,.806),(.866,.673,.872),
                     (.966,.691,.873)],.026,centre=glass)
        heel = (.89,.722)
        path = curve((.29,.705),(.471,.71),(.718,.716),heel,36)
        path += curve(heel,(.959,.7244),(.962,.731),(.966,.822),28)[1:]
        ribbon(ruby,lamp,path,.031,.031)
        ribbon(black,lamp,[(x,v-.012) for x,v in path],.032,.016)
        light_pipe(lamp,path,.039,.0086,.56)
        for x in steps(.564,.829,7):
            strip(nickel,lamp,x,x+.029,.763+(x-.564)*.096,.016,.036,n=4)
    elif model in ('vantagegt3','m720gt3','senna','r8lms'):
        if model=='vantagegt3':
            insert(lamp,[(.867,.292,.532),(.9,.234,.729),(.962,.212,.743),
                         (.98,.268,.677)],.019,centre=dark)
            for v in (.303,.387,.471,.555,.639):
                ribbon(alloy,lamp,[(.907,v),(.957,v-.014)],.027,.008)
            path = curve((0,.926),(.15,.926),(.25,.926),(.347,.923),22)
            path += curve(path[-1],(.498,.918),(.5,.778),(.66,.772),32)[1:]
            path += curve(path[-1],(.767,.768),(.879,.774),(.977,.811),22)[1:]
            ribbon(ruby,lamp,[(u,v-.024) for u,v in path],.032,.016)
        elif model=='r8lms':
            insert(lamp,[(.331,.813,.852),(.49,.69,.867),(.871,.688,.883),(.965,.733,.828)],.023,centre=ruby)
            path = [(.357,.827),(.56,.834),(.779,.84),(.907,.84),(.937,.735),(.761,.73),(.56,.739),(.463,.782)]
            light_pipe(lamp,rounded(path,.21),.038,.0071,.76)
            for x in steps(.538,.862,9):
                ribbon(ruby,lamp,[(x-.006,.749),(x+.031,.822)],.032,.017)
                patch(red,[[lamp(x+.028*t+k,.755+.061*t,d) for k,d in
                           ((-.007,.036),(0,.041),(.007,.036))] for t in (0,.5,1)])
            return True
        elif model=='senna':
            path = curve((.417,.805),(.643,.789),(.817,.739),(.951,.869),36)
            insert(lamp,[(.358,.581,.636),(.478,.518,.737),(.812,.516,.728),
                         (.918,.607,.752)],.018,centre=dark)
            lattice(lamp,.482,.798,.542,.709,.025,12,4)
        else:
            # The thin rear signature tracks the upper edge of the mesh
            # and rises just before the short wraparound side light.
            path = curve((.415,.849),(.604,.839),(.708,.905),(.82,.901),29)
            path += curve((.82,.901),(.887,.899),(.93,.879),(.967,.862),20)[1:]
            insert(lamp,[(.439,.793,.854),(.598,.803,.869),(.798,.838,.915),
                         (.918,.813,.888),(.961,.852,.872)],.023,centre=dark)
            ribbon(alloy,lamp,curve((.464,.815),(.685,.829),(.824,.898),(.941,.837),19),.033,.004)
            ribbon(ruby,lamp,[(u,v-.019) for u,v in path],.031,.018)
        ribbon(black,lamp,path,.026,.042)
        if model=='senna':
            light_pipe(lamp,path,.038,.0074,.63)
        else:
            if model=='vantagegt3':
                # A horizontal tangent where the two mirrored guides meet.
                def bridge(u,v,h):
                    x,y,z = lamp(u,v,h)
                    return x,mix(lamp(0,.926,h)[1],y,ease(u/.12)),z
                light_pipe(bridge,path,.041,.0075,1)
            else:
                light_pipe(lamp,path,.041,.0063,.54)
    elif model=='mclarenvgt':
        path = curve((.542,.825),(.721,.825),(.838,.874),(.978,.895),36)
        path += curve(path[-1],(.992,.897),(.983,.763),(.906,.675),16)[1:]
        ribbon(ruby,lamp,path,.023,.016)
        light_pipe(lamp,path,.032,.0067,.69)
    elif model in ('tomahawkx','tomahawkr'):
        for i in range(3):
            u = .863-.125*i
            spread = .156 if model=='tomahawkx' else .194
            path = curve((u-spread,.638+.017*i),(u-.067,.738),(u,.831),(u+.077,.902-.012*i),28)
            ribbon(ruby,lamp,path,.024,.03)
            light_pipe(lamp,path,.034,.009,.39)
    else:
        return False
    return True


def print_layer():
    # A per-vertex attribute survives conversion from BMesh. All GT3 accents
    # and lettering share the existing paint material.
    layers = b.bm.verts.layers.float_vector
    return layers.get('Print') or layers.new('Print')


def decal(point,region,n=10,rows=(1542,1658)):
    layer = print_layer()
    u0,u1 = region
    coords = [(u,v) for u in steps(0,1,n) for v in steps(0,1,4)]
    faces = [(i,i+1,i+6,i+5) for i in range(n*5) if i%5!=4]
    vertices = b.piece(b.paint,[point(u,v) for u,v in coords],faces)
    for vert,(u,v) in zip(vertices,coords):
        vert[layer] = (mix(u0,u1,u),mix(*rows,v),1)


# Last station of each lens, followed by side length and rise in metres.
# End the wrap before the rear arch. In plan the fillet changes from the
# bumper normal to the side normal instead of leaving an exposed flat cap.
lamp_returns = {
    'r8lms': (.902,.794,.793,.063,.291,.004),
    'f296': (.905,.832,.832,.019,.122,.002),
    'z4gt3': (.944,.793,.791,.083,.314,.003),
    'rcfgt3': (.961,.792,.813,.069,.24,.014),
    'z06gt3': (.913,.846,.843,.042,.176,.004),
    'm720gt3': (.961,.851,.869,.018,.161,.003),
    'vantagegt3': (.971,.805,.817,.024,.204,.011)
}


def corner_lamp(c,m,s):
    u0,v0,guide,radius,length,rise = lamp_returns[m]
    path = steps(-.25,0,16)[:-1]+steps(0,.99,36)
    def sweep(k,h):
        # Sample both faces on a shared path. Turn the offset through the
        # corner *before* reducing the lens thickness, so the red core
        # stays outside the smoked surround, even at a grazing angle.
        points = []
        for t in path:
            f = ease((t+.221)/.453)
            angle = f*pi/2
            amount = h*mix(1.38,.48,f)
            v = mix(v0,guide,ease((t+.25)/.34))
            if m=='r8lms':
                # Flat upper edge, with an angular clipped tip at the wheel.
                v += k*radius*(1-.93*ease((t-.64)/.32))
            else:
                # Radius falls only near the end, with a rounded cap.
                width = (1-.994*max(0,(t-.48)/.52)**3)**.5
                if m=='z4gt3':
                    width *= 1-.88*ease((t-.51)/.5)
                    v += .035*ease((t-.41)/.56)
                v += k*radius*width
            if t<=0:
                x,y,z = c.bumper(1,s*mix(u0,1,1+4*t),v)
            else:
                station = c.z-t*length
                # The shoulder is climbing towards the wheel. Measure the
                # lens from the bumper datum, with only the designed rise.
                y = mix(c.sill,c.fender(c.z),v)+rise*ease(t)
                x,y,z = c.side(s,station,y)
            points.append(Vector((x+s*amount*sin(angle),y,z+amount*cos(angle))))
        # Low-pass the tangent across the change of coordinates. Every
        # rail uses identical weights and both attachment points are fixed.
        for _ in range(5):
            points = [points[0],*[(a+2*p+d)*.25 for a,p,d in
                      zip(points,points[1:],points[2:])],points[-1]]
        return points
    patch(black,[sweep(k,h) for k,h in ((-1.16,0),(-1.14,.017),(1.14,.017),(1.16,0))])
    patch(ruby,[sweep(k,.022) for k in (-1,0,1)])
    patch(red,[sweep(k*.007/radius,h) for k,h in
               ((-1,.027),(-.57,.03),(0,.031),(.57,.03),(1,.027))])


def shark_teeth(c):
    # The radiator has no paint UV. Follow the intake lip and clear the
    # transverse blades. Keep this small decal mesh separate from the grille.
    teeth = b.material('Pinky teeth','fff8e8',.05,.39)
    for s in sides:
        def point(x,y):
            u,v,z=c.bumper(-1,s*x,y,.046)
            return u,v,max(-b.nose+.001,z)
        for j in range(10):
            x=.048+.094*j
            y=.69-.127*x**1.45
            height=.225-.087*x+.031*(j%2)
            patch(teeth,[[point(x+t*width,y-h*height) for t in (-1,0,1)]
                         for h,width in ((0,.039),(.25,.041),(.65,.023),(1,.001))])
        for j in range(4):
            x=.549+.101*j
            patch(teeth,[[point(x+t*width,.144+h) for t in (-1,0,1)]
                         for h,width in ((0,.04),(.074,.033),(.19-j*.018,.002))])


# Rolled edges between the painted nose and the radiator or brake duct.
# Unlike a horizontal stripe, these curves follow the individual apertures.
chin_edges = {
    'gt3r': [( .383,.112),(.433,.217),(.456,.364),(.587,.415),(.819,.399)],
    'amggt3':[(.559,.137),(.673,.158),(.725,.231),(.797,.212),(.913,.279)],
    'm720gt3':[(.17,.083),(.437,.088),(.551,.139),(.607,.299),(.698,.323)],
    'hevo2':[(.334,.077),(.412,.194),(.531,.294),(.852,.358)],
    'r8lms':[(.351,.083),(.476,.116),(.579,.36),(.626,.486),(.902,.519)],
    'm4gt3':[(.376,.183),(.434,.208),(.494,.371),(.704,.394),(.913,.321)],
    'f296':[(.217,.072),(.395,.078),(.514,.103),(.803,.219),(.914,.345)],
    'vantagegt3':[(.337,.082),(.516,.104),(.593,.133),(.663,.19),(.694,.346)],
    'z06gt3':[(.26,.085),(.369,.079),(.468,.146),(.512,.391),(.586,.448)],
    'nismogt3':[(.469,.082),(.546,.131),(.688,.136),(.739,.288),(.934,.391)],
    'rcfgt3':[(.473,.111),(.561,.15),(.704,.143),(.802,.315),(.933,.39)],
    'bentleygt3':[(.189,.128),(.414,.133),(.54,.112),(.72,.179),(.926,.188)],
    'mustanggt3':[(.346,.128),(.453,.147),(.508,.265),(.579,.452),(.824,.464)],
}


def aperture_edges(c,m,s):
    def front(u,v,d):
        return c.bumper(-1,s*u,v,d)
    path=rounded(chin_edges[m],.37)
    # Fold the exposed edge over the carbon lip to catch a fine highlight.
    patch(black,[[front(u,v+dv,h) for dv,h in ((.016,.012),(.008,.039),(-.011,.042),(-.018,.017))]
                 for u,v in path])
    ribbon(alloy,front,path,.043,.003)
    def back(u,v,d):
        return c.bumper(1,s*u,v,d)
    if m in ('m720gt3','hevo2','z06gt3','f296','r8lms','rcfgt3','vantagegt3'):
        # Visible return at the ends of the rear grille, below the lamp.
        contour=outlets[m]
        bend=rounded([(x,lo) for x,lo,hi in contour[1:]]+
                     [(contour[-1][0]+.006,contour[-1][2])],.33)
        ribbon(black,back,bend,.027,.011)
        ribbon(alloy,back,bend,.029,.0025)
    elif m=='nismogt3':
        # The circular lamps have a pair of small reversing lamps below them.
        strip(glass,back,.588,.759,.578,.035,.018,power=4)
        strip(nickel,back,.609,.741,.578,.016,.023,power=4)
    elif m=='bentleygt3':
        ribbon(nickel,back,curve((.563,.711),(.656,.681),(.786,.714),(.849,.769),18),.033,.006)
    else:
        # Low, narrow reflectors are separate from the brake circuit.
        u,v,w,rise={'gt3r':(.745,.554,.121,.037),'amggt3':(.654,.568,.134,.026),
                    'm4gt3':(.679,.435,.126,.057),'mustanggt3':(.747,.443,.115,.004)}[m]
        strip(black,back,u-w,u+w,v,.021,.02,tilt=rise)
        strip(ruby,back,u-w+.009,u+w-.009,v,.012,.027,tilt=rise)


def details(c,m):
    if b.lineup[m]['type']!='GT3':
        return
    edge = c.roof[2][0]-(.076 if m=='morgangt3' else .111)
    # Position the lettering down the slope of the glass, clear of the roof.
    # Clear the driver's eye line on steep, short windscreens.
    depth = {'morgangt3':.074, 'exigegt3':.126}.get(m,.204)
    decal(lambda u,v:c.screen(edge-depth*v,.879-1.758*u,.012),(266,945),24)
    if b.spec.get('gaha'):
        # The two centre scoops taper toward the nose between the main ducts.
        for z,w in ((-1.62,.061),(-1.36,.092)):
            patch(dark,[[c.deck(z+t*.183,u*w*(.19+.81*t),.007+.009*t)
                         for u in steps(-1,1,6)] for t in steps(0,1,6)])
            ribbon(black,lambda u,v,h:c.deck(v,u,h),[(-w,z+.183),(w,z+.183)],.016,.008)
        # Follow the screen camber beneath the sunstrip on the passenger side.
        decal(lambda u,v:c.screen(edge-depth-.006-.167*v,.866-.217*u,.011),
              (59,197),8,(1540,1611))
        # Fabric recovery loop folded over the left edge of the intake.
        strap = b.material('Tow strap','f1233b',.04,.45)
        b.box(black,(.479,.402,-2.425),(.094,.087,.071),.008)
        patch(strap,[[(x+dx,y,z) for dx in (-.027,.027)] for x,y,z in
                     ((.476,.422,-2.449),(.476,.422,-2.467),(.485,.368,-2.482),
                      (.487,.360,-2.475),(.487,.366,-2.462),(.476,.406,-2.446))])
    # Keep the plate below the lights and above the central exhaust.
    level = {'m4gt3':.567,'gt3r':.47,'f296':.398,'m720gt3':.391,
             'r8lms':.488,'hevo2':.514,'z06gt3':.567,'vantagegt3':.412,'rcfgt3':.561}.get(m,.489)
    def plate(u,v):
        return c.bumper(1,(u-.5)*.386,level+(.5-v)*.132,.031)
    # A rolled plate frame and two recessed fasteners. Keep the border
    # behind the text even on convex bumpers.
    patch(black,[[c.bumper(1,x,level+y,h) for y,h in
                 ((-.076,.009),(-.073,.032),(-.066,.024),(0,.021),(.066,.024),(.073,.032),(.076,.009))]
                 for x in steps(-.202,.202,20)])
    decal(plate,(963,1226),20)
    for x in (-.196,.196):
        b.tube(alloy,c.bumper(1,x,level,.023),c.bumper(1,x,level,.035),.005,8)
    if m=='gt3r':
        shark_teeth(c)
        # Keep both rows vertical above the steep return on the diffuser.
        y = c.bumper(1,0,.335)[1]
        b.box(black,(0,y,b.tail-.069),(.184,.079,.106),.009)
        rain_light(lambda u,v,h:(u,y+.66*v,b.tail-.041+h),0)
    else:
        # Seat the cassette above the kicked-up tunnel lip, below the
        # class plate. On the 296 the lamp sits between the high exhausts.
        lamp_v = {'f296':.635,'r8lms':.333,'z4gt3':.267,
                  'mustanggt3':.267,'z06gt3':.291}.get(m,.224)
        rain_light(lambda u,v,h:c.bumper(1,u,v,h),lamp_v)
    intake(c,m)
    if m=='hevo2':
        # Repeat the team's white wing wordmark on the central radiator mesh.
        decal(lambda u,v:c.bumper(-1,(.5-u)*.298,.268+(.5-v)*.142,.044),
              (6,250),8,(1622,1659))
    rear_trim.finish(c,m,decal)
    for s in sides:
        if m in chin_edges:
            aperture_edges(c,m,s)
        if m in lamp_returns:
            corner_lamp(c,m,s)
        def timing(u,v):
            if m=='mustanggt3':
                z = .855-s*.169*(u-.5)
                y = 1.01+.107*(.5-v)
                return s*(c.glass_width(z,y)+.009),y,z
            if m=='hevo2':
                # Keep the number on the fixed quarter light behind the driver.
                z = .423-s*.172*(u-.5)
                y = .977+.062*(.5-v)
                return s*(c.glass_width(z,y)+.009),y,z
            if m=='rcfgt3':
                z = .369-s*.211*(u-.5)
                y = 1.065+.091*(.5-v)
                return s*(c.glass_width(z,y)+.009),y,z
            # Keep both edges off the raked posts and the Exige air inlet.
            # The TLX carries its number on the rear door.
            centre = {'atsvr':.358, 'c7gt3r':.433, 'exigegt3':.155, 'f488gt3':.164,
                      'nsxgt3':.164, 'temerario':.182, 'tlxgt':.514,
                      'grgt3':.458, 'venturigt3':.169}.get(m,c.side_window[2]-.156)
            width = .18 if m in ('exigegt3','f488gt3','venturigt3') else .242
            z = centre-s*width*(u-.5)
            low,high = c.window_band(z)
            # A taller pane must not stretch the printed digits or mask
            # the entire upper half of the driver's window.
            height = min(.105,.515*(high-low)) if c.rail_lift else .515*(high-low)
            height *= width/.242
            y = mix(low,high,.5745)+height*(.5-v)
            return s*(c.glass_width(z,y)+.009),y,z
        if m not in ('r8lms','morgangt3'):
            decal(timing,(6,250),8,(1540,1611))
        # Read left-to-right on both corners when viewed head-on.
        x,v = {'m4gt3':(.666,.514),'r8lms':(.789,.345),'hevo2':(.739,.494),
               'z4gt3':(.715,.551),'gt3r':(.713,.625),'rcfgt3':(.696,.469),
               'amggt3':(.835,.603),'f296':(.683,.605),'m720gt3':(.531,.497),
               'z06gt3':(.641,.568),'vantagegt3':(.813,.578),
               'bentleygt3':(.721,.537),'mustanggt3':(.775,.566),'nismogt3':(.755,.551)}.get(m,(.707,.557))
        def sponsor(u,t):
            return c.bumper(-1,s*x+(.5-u)*.197,v+(.5-t)*.069,.043)
        if b.spec.get('gaha'):
            # The small partner marks sit on the grille crossbars.
            decal(lambda u,v:c.bumper(-1,s*.2+(.5-u)*.174,.46+(.5-v)*.041,.055),
                  (1242,1491),6,(1619,1659))
        else:
            decal(sponsor,(1242,1491),6,(1619,1659))
        if m in ('amggt3','r8lms','hevo2','mustanggt3'):
            def partner(u,t):
                level = .533 if m=='hevo2' else .386
                return c.bumper(1,s*.69+(u-.5)*.209,level+(.5-t)*.064,.039)
            decal(partner,(1242,1491),6,(1619,1659))
        # Flush louvres cover the upper tyre shoulder without crossing the arch.
        if m not in ('amggt3','gt3r','r8lms','f296'):  # model-specific wheel vents
            count,span = {'vantagegt3':(5,.251),'nismogt3':(6,.297),
                          'm4gt3':(3,.219),'hevo2':(4,.26),
                          'z06gt3':(3,.195)}.get(m,(4,.241))
            for j in range(count):
                z = -b.base-.24+j*span/count
                patch(black,[[c.deck(z+dz+.034*t,s*(.752+.179*t),h)
                              for dz,h in [(-.016,.005),(.008,.016),(.016,.004)]]
                             for t in steps(0,1,7)])
        if m in ('m4gt3','nismogt3','amggt3','mustanggt3','rcfgt3','vantagegt3','bentleygt3'):
            def vent(z,t,d):
                return c.side(s,z,mix(c.sill,c.fender(z),t),d)
            if m=='mustanggt3':
                # Quarter-window filler with recessed cap and locking ring.
                def cap(r,d):
                    row = []
                    for a in steps(0,2*pi,32):
                        z,y = 1.027+r*cos(a),1.011+r*sin(a)
                        row.append((s*(c.glass_width(z,y)+d),y,z))
                    return row
                patch(nickel,[cap(.061,.003),cap(.054,.019),cap(.041,.019)])
                patch(black,[cap(.041,.018),cap(.032,.012),cap(.001,.012)])
                insert(vent,[(-1.078,.918,.946),(-1.052,.82,.969),
                             (-1.025,.73,.973),(-.977,.947,.979)],.012)
                insert(vent,[(-.778,.759,.837),(-.747,.612,.904),
                             (-.726,.495,.928),(-.673,.911,.96)],.011)
                # Continue the smoked headlamp housing along the front wing.
                def flank(z,y,d):
                    return c.side(s,z,y,d)
                insert(flank,[(-2.277,.55,.637),(-2.17,.557,.642),
                              (-2.01,.566,.646),(-1.864,.583,.657),(-1.765,.654,.673)],.014,centre=glass)
                ribbon(nickel,flank,[(-2.26,.639),(-2.018,.647),(-1.774,.671)],.018,.005)
                for i in range(3):
                    z = -2.082+.084*i
                    ribbon(alloy,flank,[(z,.585+.006*i),(z+.023,.622+.006*i)],.019,.013)
            elif m=='rcfgt3':
                # Stacked extraction slots taper into the front door seam.
                insert(vent,[(-.967,.812,.847),(-.922,.636,.889),(-.828,.364,.922),
                             (-.743,.216,.942),(-.697,.274,.966)],.018,cuts=9)
                for z,lo,hi in [(-.915,.68,.768),(-.851,.467,.573),(-.797,.331,.388)]:
                    ribbon(alloy,vent,[(z,lo),(-.758,hi),(-.708,hi+.016)],.024,.012)
                # The long return runs into the back of the front wheel arch.
                strip(dark,vent,-1.983,-1.789,.747,.019,.006,tilt=.043,n=10)
            elif m=='bentleygt3':
                insert(vent,[(-.931,.588,.668),(-.856,.294,.691),(-.713,.241,.702),(-.689,.265,.699)],.017)
                for y in (.377,.514):
                    ribbon(alloy,vent,[(-.855,y),(-.732,y+.018)],.024,.006)
            elif m=='vantagegt3':
                insert(vent,[(-.909,.757,.836),(-.854,.58,.857),(-.711,.329,.824),
                             (-.589,.348,.796),(-.291,.691,.776),(-.119,.741,.76)],.021)
                ribbon(alloy,vent,[(-.612,.343),(-.861,.81),(-.715,.815),(-.249,.755)],.031,.01)
                patch(b.paint,[[vent(z,.777+.052*z+dv,(dh+.005)*ease((.81-z)/.346)*ease((z+.612)/.24)-.005)
                                for dv,dh in ((-.085,.002),(-.017,.021),(0,.034),(.032,.021),(.073,.001))]
                               for z in steps(-.612,.81,30)])
            elif m=='nismogt3':
                insert(vent,[(.51,.225,.271),(.573,.226,.465),(.78,.233,.482),
                             (.812,.244,.446)],.019,cuts=5)
            elif m=='m4gt3':
                insert(vent,[(.605,.185,.221),(.722,.209,.584),(.847,.331,.701),(.886,.626,.672)],.014)
            if m=='amggt3':
                for j in range(5):
                    z = -.38+.098*j
                    ribbon(nickel,vent,[(z,.07),(z+.056,.155)],.024,.014)
            elif m=='nismogt3':
                for j in range(3):
                    z = -.918+.092*j
                    ribbon(dark,vent,[(z+.081,.278),(z,.593)],.017,.024)
    if m=='m720gt3':
        # Shallow roof intake and tapered spine on the engine cover.
        def scoop(z,w,h):
            return [c.screen(z,w*cos(a),h*sin(a)-.005) for a in steps(0,pi,16)]
        patch(black,[scoop(*row) for row in [(-.102,.165,.034),(-.077,.182,.041),
                     (.101,.177,.042),(.402,.136,.03),(.627,.093,.012),(.78,.055,.002)]])
        patch(dark,[scoop(-.102,.165,.034),scoop(-.067,.148,.028),scoop(-.047,.144,.002)])
    if m=='hevo2':
        # Paired cooling slots flank the spine, leaving the rear number clear.
        for s in sides:
            for z in steps(.881,1.354,5):
                patch(black,[[c.screen(z+dz+.048*t,s*(.352+.436*t),h)
                              for dz,h in ((-.031,.005),(-.019,.022),(.026,.007))]
                             for t in steps(0,1,9)])
    if m in ('z06gt3','m720gt3','rcfgt3','hevo2'):
        # The radio aerial is the highest point, above the low rear foil.
        x,y,z = c.screen(.114,-.234)
        b.tube(black,(x,y-.004,z),(x,y+.016,z),.012,8)
        b.tube(black,(x,y+.012,z),(x,b.lineup[m]['spec']['height'],z+.018),.003,6)
    elif m in ('f296','r8lms','m4gt3'):
        x,y,z = c.screen(.756 if m=='r8lms' else .193,.21)
        b.tube(black,(x,y-.016,z),(x+.001,y+.078,z+.024),.0034,6)


# Outer edge and waist of each rear cooling outlet. The first station is
# on the centreline, the last one turns up into the rear quarter.
outlets = {
    'bentleygt3':[(0,.109,.277),(.447,.136,.296),(.785,.159,.401),(.939,.288,.444)],
    'r8lms':[(0,.282,.644),(.648,.276,.631),(.929,.329,.597),(.966,.503,.554)],
    'hevo2':[(0,.371,.878),(.452,.362,.848),(.734,.275,.873),(.965,.553,.869)],
    'f296':[(0,.472,.895),(.584,.424,.853),(.924,.535,.891),(.974,.713,.819)],
    'm720gt3':[(0,.487,.921),(.584,.406,.848),(.829,.427,.903),(.966,.622,.884)],
    'z06gt3':[(0,.264,.535),(.468,.179,.491),(.742,.208,.539),(.971,.444,.6)],
    'mustanggt3':[(0,.59,.909),(.531,.548,.918),(.961,.534,.949)],
    'vantagegt3':[(0,.143,.476),(.443,.133,.417),(.787,.218,.402),(.934,.457,.519)],
    'rcfgt3':[(0,.121,.31),(.401,.146,.319),(.729,.103,.484),(.915,.226,.586)],
    'z4gt3':[(0,.111,.342),(.412,.09,.326),(.81,.129,.422),(.931,.219,.316)],
}


def reflected(rows):
    return [(-x,l,h) for x,l,h in rows[:0:-1]]+rows


def wing_section(w,y,z,chord,drop=0):
    # Preserve the decal's upper plane and the swept gurney, but round the
    # leading edge and curve the underside back to a thin trailing lip.
    profile = [(0,0),(.012,.009),(.043,.016),(.13,.023),(.26,.029),
               (.39,.031),(.78,.015),(1,.006),(1,-.006),(.82,-.009),
               (.59,-.012),(.38,-.014),(.21,-.014),(.08,-.012),(.026,-.008)]
    b.rings(black,[[(u*w,y+h+.039*t-drop*(1-t),z+chord*t+.038*u*u) for t,h in profile]
                   for u in steps(-1,1,30)])


# Half distance between pylons, foot setback from leading edge, support
# construction and endplate outline. Positions are in the axle frame (m).
wing_fit = {
    'z4gt3':      (.476,.207,'blade','sweep'),
    'gt3r':       (.642,-.218,'911','round'),
    'amggt3':     (.492,-.069,'blade','sweep'),
    'm720gt3':    (.441,-.118,'hook','deep'),
    'hevo2':      (.521,-.134,'hook','sweep'),
    'r8lms':      (.506,-.138,'hook','round'),
    'm4gt3':      (.531,-.156,'hook','round'),
    'f296':       (.401,-.069,'hook','296'),
    'vantagegt3': (.61,-.092,'blade','deep'),
    'z06gt3':     (.547,-.065,'fork','sweep'),
    'nismogt3':   (.407,-.071,'fork','deep'),
    'rcfgt3':     (.541,-.046,'blade','sweep'),
    'bentleygt3': (.635,-.082,'blade','deep'),
    'mustanggt3': (.585,-.893,'blade','sweep'),
    'temerario':  (.519,-.181,'hook','sweep'),
    'grgt3':      (.594,-.088,'blade','round'),
    'nsxgt3':     (.536,-.161,'hook','deep'),
    'kz1r':       (.486,-.101,'blade','round'),
    'exigegt3':   (.561,-.053,'fork','square'),
    'xkrgt3':     (.426,-.042,'fork','sweep'),
    'c7gt3r':     (.374,-.124,'blade','sweep'),
    'scg003c':    (.719,-.046,'blade','deep'),
    'venturigt3': (.617,.006,'blade','square'),
    'g55gt3':     (.588,-.137,'hook','round'),
    'tlxgt':      (.593,-.083,'fork','deep'),
    'atsvr':      (.55,-.143,'blade','sweep'),
    'b6gt3':      (.498,-.03,'blade','square'),
    'mcgt3':      (.548,-.086,'blade','square'),
    'slsgt3':     (.467,-.026,'fork','sweep'),
    'vipergt3r':  (.469,-.069,'fork','square'),
    'rs01':       (.379,-.098,'blade','deep'),
    'f488gt3':    (.505,-.086,'blade','square'),
    'morgangt3':  (.518,-.015,'blade','round'),
}


def wing_fittings(c,model,s,w,y,z,chord):
    from blender_sports_aero import swan_911, upright
    x,offset,style,tip = wing_fit[model]
    if b.spec.get('gaha'):
        x,style,tip = .635,'blade','square'
    foot = z+offset
    if model=='mustanggt3':
        # The strut starts at the base of the fastback and runs rearward
        # above the short boot. The endplate drops below the foil.
        base = c.deck(foot,s*x/c.width(foot,1))[1]
        upright(s*x,[(base-.012,foot-.057),(base-.012,foot+.026),
                     (y+.03,z+.025),(y+.038,z+.167),(y+.079,z+.182),
                     (y+.088,z-.009),(base+.016,foot-.046)],.032)
        upright(s*w,[(y+.075,z+.014),(y+.078,z+.068),(y+.045,b.tail-.002),
                     (y-.098,b.tail-.026),(y-.172,z+.168),(y-.181,z+.032)],.019)
        def endplate(u,v):
            t = u if s<0 else 1-u
            return (s*(w+.011), y+.066-.214*v-.022*t+.054*t*v,
                    mix(z+.091,b.tail-.019,t)-.016*v)
        decal(endplate,(1244,1490),6,(1542,1607))
        return
    if style=='911':
        swan_911(c,s,z,y)
    else:
        wing_hardware(c,s,w,y,z,chord,style=='hook',x,foot)
        base = c.deck(foot,s*x/c.width(foot,1))[1]-.012
        if model=='f296':
            # Nearly vertical swan neck, with a short curved return over
            # the leading edge. The two feet sit just inboard of the vents.
            upright(s*x,[(base,foot-.052),(base,foot+.041),(y-.075,z-.035),
                         (y-.012,z-.017),(y+.037,z+.022),(y+.059,z+.12),
                         (y+.087,z+.121),(y+.087,z+.005),(y+.069,z-.054),
                         (y+.027,z-.096),(y-.054,z-.119)],.022)
        elif style=='hook':
            upright(s*x,[(base,foot-.066),(base,foot+.047),(y-.024,z-.041),
                         (y+.017,z-.017),(y+.049,z+.107),(y+.083,z+.12),
                         (y+.088,z-.014),(y+.067,z-.072),(y+.01,z-.104)],.028)
        elif style=='fork':
            # Two separate webs leave a real slot through the riser.
            for d in (-1,1):
                a=foot+.061*d
                p=z+.138+.034*d
                upright(s*x,[(base,a-.023),(base,a+.023),(y+.003,p+.014),
                             (y+.003,p-.014)],.023)
            upright(s*x,[(base+.022,foot-.069),(base+.045,foot+.069),
                         (base+.061,foot+.067),(base+.036,foot-.069)],.014)
        else:
            t=.019 if model in ('morgangt3','venturigt3') else .032
            seat = y-.036 if b.spec.get('gaha') else y-.058 if model=='vantagegt3' else y
            upright(s*x,[(base,foot-.085),(base,foot+.076),(seat-.046,z+.173),
                         (seat+.005,z+.193),(seat+.005,z+.101),(seat-.059,z+.071)],t)
    # Endplates enclose the entire airfoil tip. Their leading edges,
    # cutbacks and lower returns differ even in unpainted carbon.
    f=z+.028
    a=b.tail-.01
    outlines={
        '296':[(0,.009),(.004,.067),(.031,.099),(.084,.107),
               (a-f,.084),(a-f-.005,.025),(a-f-.056,-.018),
               (.161,-.054),(.049,-.057),(.012,-.034)],
        'square':[(0,-.087),(.005,.092),(.027,.107),(a-f,.107),(a-f,-.073),(a-f-.018,-.087)],
        'deep':[(0,.002),(.024,.082),(.062,.107),(a-f,.107),(a-f-.008,-.092),
                (a-f-.08,-.129),(.083,-.112),(.032,-.068)],
        'round':[(0,-.011),(.011,.041),(.046,.088),(.094,.104),(a-f-.018,.107),
                 (a-f,.076),(a-f-.014,-.036),(a-f-.042,-.068),(.123,-.093),(.056,-.074)],
        'sweep':[(0,-.024),(.043,.077),(a-f,.107),(a-f-.007,.039),
                 (a-f-.061,-.066),(.116,-.086),(.018,-.06)]}
    if model=='hevo2':
        outlines[tip] = [(0,.076),(a-f,.087),(a-f-.004,-.035),
                         (a-f-.044,-.071),(.025,-.071),(0,-.042)]
    if model=='rcfgt3':
        outlines[tip] = [(0,.065),(a-f,.092),(a-f-.01,.024),
                         (a-f-.055,-.082),(.087,-.122),(.036,-.104)]
    if model=='z4gt3':
        outlines[tip] = [(0,.054),(.021,.077),(a-f,.107),(a-f-.006,.018),
                         (a-f-.075,-.063),(.06,-.058),(.014,-.023)]
    if model=='vantagegt3':
        outlines[tip] = [(0,-.103),(.012,.071),(.044,.107),(a-f,.107),
                         (a-f,-.145),(.063,-.188),(.007,-.171)]
    upright(s*w,[(y+h,f+dz) for dz,h in outlines[tip]],.019)
    if model in ('z06gt3','m720gt3'):
        # A sloped print inset following the clipped endplate corners.
        def tip_print(u,v):
            t = u if s<0 else 1-u
            return s*(w+.011),y+.066-.123*v+.022*t,mix(f+.053+.023*v,a-.023-.046*v,t)
        decal(tip_print,(1244,1490),6,(1542,1607))
    else:
        decal(lambda u,v:(s*(w+.011),y+(.074-.089*v if model=='f296' else .062-.111*v),
                         mix(z+.105,a-.062,u if s<0 else 1-u)),(1244,1490),3,(1542,1607))
    for dz,dy in ((.049,.012),(a-f-.035,.047),(a-f-.044,.011)):
        b.tube(nickel,(s*(w+.008),y+dy,f+dz),(s*(w+.014),y+dy,f+dz),.005,8)


def wing_hardware(c,s,w,y,z,chord,swan,x,foot):
    # The foot follows the actual slope of the boot. Two webs spread the
    # load at its base, leaving the slim upper part of each pylon exposed.
    def pad(dx,dz,h):
        station = foot+dz
        return c.deck(station,s*(x+dx)/c.width(station,1),h)
    patch(black,[[pad(dx*r,t,h) for dx,h in ((-.064,-.006),(-.057,.01),
                 (-.039,.018),(.039,.018),(.057,.01),(.064,-.006))]
                 for t in steps(-.097,.099,12) for r in [1-.29*(t/.1)**4]])
    for sign in sides:
        for dz in (-.059,.061):
            b.tube(alloy,pad(sign*.039,dz,.012),pad(sign*.039,dz,.021),.009,8)
        base = pad(sign*.042,0,.01)
        b.slab(black,[base,pad(sign*.02,.054,.011),pad(sign*.015,.018,.087)],
               (s*sign*.005,0,0))
    # Clamp and adjuster at the wing, visible through the gap above the lid.
    h = y+(.064 if swan else -.009)
    if b.spec.get('gaha'):
        h -= .036
    a = z+(.064 if swan else .144)
    b.box(black,(s*x,h,a),(.076,.03,.109),.006)
    for dx in (-.023,.023):
        b.tube(alloy,(s*x+dx,h,a+.052),(s*x+dx,h,a+.058),.007,8)
    for t in (.26,.85):
        p = z+chord*t+.038
        b.tube(alloy,(s*(w-.012),y+.019,p),(s*(w+.01),y+.019,p),.008,8)


def apron(m,back):
    rows = outlets[m]
    # The step between the bumper and the diffuser is deepest under the
    # transaxle. Fold the corners up towards the rear wheel wake.
    rise = .19 if m in ('r8lms','hevo2','f296','m720gt3') else .098
    for s in sides:
        def end(u,v,h):
            return back(s*u,v,h)
        band = [(0,.014,.204+rise),(.386,.018,.218+rise),(.755,.062,.268+rise),
                (.896,.088,.316+rise),(.97,.174,.218+rise)]
        insert(end,band,.011,centre=black)
        if m in ('f296','hevo2','r8lms','z06gt3','m720gt3'):
            for i in range(3):
                u = .708+.059*i
                ribbon(alloy,end,[(u,.173),(u+.046,.292+rise*.55)],.034,.011)
        if m in ('rcfgt3','z4gt3','vantagegt3','z06gt3'):
            strip(ruby,end,.691,.897,.494 if m!='z06gt3' else .572,.015,.031,tilt=.038,n=12)
    insert(back,reflected(rows),.019,cuts=9,bevel=(.025,.063))
    if m in rear_trim.screens:
        rear_trim.honeycomb(m,back)
    if m=='f296':
        for s in sides:
            ribbon(alloy,back,[(s*u,v) for u,v in ((.134,.474),(.611,.46),(.842,.534),(.905,.726))],.03,.007)
    if m in ('f296','r8lms','hevo2','m720gt3'):
        rail(black,[back(u,.922-.036*u*u,.016) for u in steps(-.968,.968,36)],.012,5)
    if m=='r8lms':
        strip(black,back,-.957,.957,.778,.119,.011,power=12,n=58)
        for i in range(4):
            rail(nickel,[back((i-1.5)*.067+.044*cos(t),.793+.052*sin(t),.026)
                         for t in steps(0,2*pi,22)],.004,5)
    if m=='z06gt3':
        for s in sides:
            insert(lambda u,v,h:back(s*u,v,h),[(.26,.877,.884),(.443,.609,.867),
                   (.792,.572,.904),(.977,.699,.931)],.014,centre=black)
            # Continuous yellow blade below the twin dark cooling outlets.
            decal(lambda u,v:back(s*u,.423-.045*v+.009*ease((.46-u)/.2),.034),
                  (12,18),32,(1090,1096))
    if m=='m720gt3':
        for s in sides:
            def vent(u,v,d):
                return back(s*u,v,d)
            insert(vent,[(.816,.312,.623),(.85,.263,.706),(.951,.237,.762),
                         (.979,.302,.716)],.038,centre=black)
            for h in (.323,.41,.497,.584,.671):
                ribbon(dark,vent,[(.848,h),(.91,h+.009),(.966,h+.024)],.049,.012)
    if m not in ('r8lms','rcfgt3','z4gt3'):
        label = {'bentleygt3':'B E N T L E Y','f296':'F E R R A R I','m720gt3':'McLaren','hevo2':'Lamborghini',
                 'vantagegt3':'A S T O N   M A R T I N','z06gt3':'CORVETTE',
                 'mustanggt3':'MUSTANG'}[m]
        v = {'vantagegt3':.575,'m720gt3':.772}.get(m,.748)
        lettering(label,.052 if m!='vantagegt3' else .039,nickel if m in
                  ('hevo2','m720gt3','f296','mustanggt3','z06gt3') else black,
                  lambda x,y:back(x,v+y*1.38,.031),2,.0008)


def rain_light(back,v):
    # A rigid lamp cassette. Place the LED array on one plane instead
    # of letting each cell tilt with the curved lower bumper.
    _,y,z = back(0,v,.034)
    z = min(z,b.tail-.017)
    b.box(black,(0,y,z-.026),(.179,.087,.052),.007)
    b.box(ruby,(0,y,z-.003),(.154,.066,.011),.004)
    for j in range(5):
        for dy in (-.015,.015):
            x = .029*(j-2)
            patch(red,[[(x+r*cos(a),y+dy+r*sin(a),z+h)
                        for a in steps(0,2*pi,12)]
                       for r,h in ((.012,.003),(.009,.008),(.0005,.009))])
    for x in (-.083,.083):
        b.tube(alloy,(x,y,z-.01),(x,y,z+.002),.004,8)



def intake(c,m):
    def face(u,v,d):
        return c.bumper(-1,u,v,d)
    # Finite patches follow the bumper instead of spanning the cutouts with
    # a flat mesh, especially on the deep central opening of the RC F.
    grilles = {
        'r8lms':(.458,.129,.597), 'z06gt3':(.409,.12,.537),
        'm720gt3':(.562,.11,.401), 'f296':(.669,.117,.389),
        'vantagegt3':(.436,.166,.485), 'hevo2':(.395,.087,.419),
        'mustanggt3':(.451,.156,.535), 'gt3r':(.397,.133,.412),
        'nismogt3':(.444,.136,.443), 'amggt3':(.596,.249,.687),
    }
    if m in grilles:
        w,lo,hi = grilles[m]
        lattice(face,-w,w,lo,hi,.019 if m=='amggt3' else .029,int(w*46),5)
    if m=='rcfgt3':
        def spindle(u,v,d):
            return face(u*(.345+.389*abs(v-.554)),v,d)
        lattice(spindle,-1,1,.1,.811,.033,21,10)
    if m=='z4gt3':
        bonnet_badge(c,face)
        # The lower intake widens at the splitter, inside two diagonal cheeks.
        opening = [(0,.057,.448),(.319,.058,.447),(.405,.06,.395),(.554,.073,.092)]
        insert(face,rounded(reflected(opening)),.025,cuts=8,bevel=(.046,.062))
        def radiator(u,v,d):
            return face(u*(.502-.146*v),mix(.104,.408,v),d)
        lattice(radiator,-1,1,0,1,.029,23,6)
    if m=='mustanggt3':
        # Side profile on the lower radiator screen.
        pony = [(-.254,.368),(-.206,.428),(-.138,.399),(-.088,.36),(.091,.377),(.152,.338),
                (.233,.365),(.167,.305),(.108,.29),(.168,.247),(.079,.246),(.036,.302),
                (-.065,.283),(-.136,.229),(-.11,.312),(-.168,.381),(-.234,.346)]
        rail(nickel,[face(u,v,.044) for u,v in pony+[pony[0]]],.006,5)
        # Silver perforated insert inside the running horse silhouette.
        panel = [(-.144,.312,.395),(-.088,.301,.356),(.045,.303,.366),
                 (.091,.296,.375),(.112,.308,.361),(.151,.309,.339)]
        for (x,l,h),(y,mn,mx) in zip(panel,panel[1:]):
            for t in steps(0,1,max(1,round((y-x)/.012)))[:-1]:
                u = mix(x,y,t)
                ribbon(nickel,face,[(u,mix(l,mn,t)),(u,mix(h,mx,t))],.043,.003)
        strip(nickel,face,-.071,.071,.941,.039,.012,power=2,n=14)
        strip(roundel_blue,face,-.064,.064,.941,.033,.017,power=2,n=14)
    for s in sides:
        def corner(u,v,d):
            return face(s*u,v,d)
        if m=='nismogt3':
            def rear(u,v,h):
                return c.bumper(1,s*u,v,h)
            # The large mesh exits are below the sloped shelf and separated
            # from the low centre opening by a diagonal carbon rib.
            insert(rear,[(.445,.359,.375),(.574,.355,.447),(.862,.385,.553),
                         (.93,.385,.543)],.017)
            insert(rear,[(.468,.223,.251),(.576,.128,.333),(.813,.109,.364),
                         (.928,.128,.332)],.024)
            lattice(rear,.585,.864,.168,.312,.028,9,4)
            ribbon(black,rear,[(.39,.138),(.499,.344),(.88,.382)],.031,.016)
        if m=='amggt3':
            # GT3 auxiliary lamp stack outboard of the grille.
            insert(corner,[(.733,.495,.533),(.807,.282,.539),(.902,.266,.478),(.929,.289,.358)],.044,centre=glass)
            for row in range(3):
                for col in range(3):
                    x = .784+.039*col+.023*row
                    strip(nickel,corner,x-.016,x+.016,.488-row*.076,.023,.052,power=6,n=6)
        if m=='m4gt3' and not b.spec.get('gaha'):
            def kidney(u,v,d):
                return m4_race_grille(corner,u,v,d)
            lattice(kidney,.072,.389,.17,.801,.031,9,11)
        if m=='nismogt3':
            ribbon(ruby,corner,[(.498,.083),(.483,.121),(.461,.21),(.454,.366),(.397,.502)],.046,.014)
        if m=='z4gt3':
            # The Z4 has a short vertical fence outside each brake duct.
            insert(corner,[(.906,.087,.101),(.969,.096,.287),(.99,.129,.347)],.022,centre=black)
        if m in ('nismogt3','m4gt3','amggt3','hevo2') and not b.spec.get('gaha'):
            for level in (.151,.264):
                patch(black,[[corner(.731+.257*t,level+.133*t*t+lift,d)
                      for lift,d in [(0,.007),(-.018,.055+.026*t),(.002,.062+.026*t)]]
                      for t in steps(0,1,9)])
        # The same two captive bonnet pins on every competition shell.
        z = c.f+(.301 if m in ('hevo2','z06gt3','z4gt3') else .368)
        def fastener(a,r,h):
            return c.deck(z+r*cos(a),s*(.497+r*sin(a)),h)
        patch(nickel,[[fastener(a,r,h) for a in steps(0,2*pi,12)]
                      for r,h in ((.026,.003),(.022,.01),(.012,.011))])
        patch(black,[[fastener(a,r,.01) for a in steps(0,2*pi,12)] for r in (.013,.001)])

