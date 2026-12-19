"""Continuous body panels, compound-curved glazing and surface-mounted fixtures.
Author in metres in the axle frame, with heights measured from the road.
"""
from math import pi, sin, cos, exp, sqrt
import bmesh
import __main__ as b
from __main__ import (box, tube, rings, slab, patch, rail, steps, mix, ease, lettering,
                      black, dark, chrome, white, red, led, window, alloy, ruby, nickel, glass, amber)
from blender_racers import sides, foil, seat


def bell(x):
    return exp(-x*x)


def hermite(nodes,z):
    for (a,p,m),(c,q,n) in zip(nodes,nodes[1:]):
        if z <= c:
            t = max(0,(z-a)/(c-a))
            return mix(p,q,ease(t))+(c-a)*t*(1-t)*((1-t)*m-t*n)
    return nodes[-1][1]


def pod(mat,p,r,n=16):
    # Low pole count, close to circular in plan with a flatter underside.
    x,y,z = p
    rings(mat,[[(x+r[0]*cos(v)*cos(t),y+r[1]*sin(v),z+r[2]*cos(v)*sin(t))
                for t in steps(0,2*pi,n)[:-1]] for v in (-1.53,-1.02,-.49,0,.49,1.02,1.53)])


def mirror(s,x,y,z,sport=False):
    p = (s*x,y,z)
    tube(black,(s*(x-.192),y-.117,z-.042),p,.015 if sport else .022,8)
    pod(black,p,(.118,.054,.082))
    pod(b.paint,(s*x,y+.016,z-.009),(.12,.048,.082))
    pod(nickel,(s*x,y,z+.052),(.097,.043,.019),12)
    rail(nickel,[(s*(x+.116*sin(t)),y-.004,z-.087*cos(t)) for t in steps(-.24,1.37,8)],.003,4)


def strip(mat,fn,lo,hi,mid,radius,offset,tilt=0,curve=0,power=6,n=16):
    """Rounded edge strip in the local coordinates of a panel."""
    rows = []
    for a in steps(0,pi,n):
        t = (1-cos(a))*.5
        u = mix(lo,hi,t)
        y = mid+tilt*(t-.5)+curve*t*(1-t)
        span = radius*sqrt(max(.00001,1-(2*t-1)**power))
        rows.append([fn(u,y+v*span,offset) for v in steps(-1,1,4 if radius>.09 else 2)])
    patch(mat,rows)


# Splitter overhangs, floor, lip, cowl, tail, arch flare, upper glass stations.
# The stations are (longitudinal position, roof rail height, tangent).
profiles = {
    'chisel': (.135,.046,.091,.458,.801,.837,.086,[
        (-1.209,.712,.52),(-.502,1.126,.489),(-.254,1.194,.079),(.04,1.201,0),
        (.478,1.166,-.167),(.812,1.044,-.458),(1.342,.767,-.511)]),
    'quartz': (.062,.042,.17,.706,.882,.918,.095,[
        (-1.205,.792,.654),(-.568,1.269,.745),(-.263,1.399,.134),(.296,1.426,0),
        (1.172,1.375,-.113),(1.392,1.272,-1.19),(1.705,.814,-1.52)]),
    'anvil': (.068,.05,.115,.856,.962,.969,.087,[
        (-.913,.845,.93),(-.506,1.271,1.017),(-.326,1.373,.09),(.108,1.385,0),
        (.487,1.374,-.083),(.605,1.277,-3.02),(.659,.889,-7.63)]),
    'spire': (.278,.392,.102,.685,.873,.884,.127,[
        (-1.041,.777,.794),(-.544,1.222,.731),(-.315,1.311,.046),(.325,1.323,0),
        (1.044,1.308,-.063),(1.317,1.248,-.583),(1.653,.795,-1.549)]),
    'clipper': (.049,.016,.083,.349,.663,.719,.096,[
        (-1.297,.549,.36),(-.558,.961,.555),(-.234,1.088,.189),(-.023,1.108,0),
        (.296,1.068,-.222),(.969,.847,-.319),(1.712,.637,-.165)]),
}


class Coach:
    side_window = None
    def __init__(self):
        self.key = b.key
        self.gt = b.key=='chisel'
        self.lm = b.key=='clipper'
        self.low = self.gt or self.lm
        self.pickup = b.key=='anvil'
        self.rally = b.key=='quartz'
        self.hill = b.key=='spire'
        front,back,self.sill,self.nose,self.belt,self.tail,self.flare,self.roof = profiles[b.key]
        self.f,self.z = -b.nose+front,b.tail-back
        self.w = b.spec['bodyWidth']/2
        self.arch = b.r+(.054 if self.rally else .038)
        self.a,self.c = self.roof[0][0],self.roof[-1][0]
        self.accent = b.material('Sulphur','cfe52d',.29,.29) if self.hill else b.gold if self.rally else white

        self.slope = dict(anvil=0,quartz=.042,chisel=.035,clipper=.019,spire=.016)[self.key]
        # The outboard shoulder and the centre of the nose have different
        # longitudinal sections. Neither follows the circular wheel cutout.
        if self.gt:
            self.shoulder = [(self.f,.432,.642),(-1.376,.774,0),(-.647,.746,0),
                             (.153,.774,.061),(1.368,.838,0),(self.z,.804,-.037)]
        elif self.lm:
            self.shoulder = [(self.f,.398,.492),(-1.326,.769,0),(-.484,.628,0),
                             (.318,.651,.062),(1.327,.766,0),(self.z,.682,-.013)]

    def line(self,z):
        return self.belt+self.slope*z

    def height(self,z):
        f = max(0,(self.a-z)/(self.a-self.f))
        if self.pickup:
            return self.belt-(self.belt-self.nose)*f**2
        if self.low or self.hill:
            # Ease into a level tail without reversing the slope at the cowl.
            return hermite([(self.f,self.nose,.38 if self.low else .34),
                            (self.a,self.line(self.a),self.slope),
                            (self.z,self.tail,0)],z)
        rear = ease((z-self.c+.23)/(self.z-self.c+.23))
        return mix(mix(self.line(z),self.nose,f**1.63),self.tail,rear)

    def fender(self,z):
        if self.pickup or self.rally:
            # Keep the upper crease independent of the wheel cutouts. The
            # arches flare in plan only, below the flat bed or rising belt.
            return self.height(z)-(.039 if self.pickup else .031)
        if self.hill:
            return self.height(z)-.038
        return hermite(self.shoulder,z)

    def width(self,z,t):
        f = max(0,(-z-b.base-.235)/(-self.f-b.base-.235))
        r = max(0,(z-b.base-.199)/(self.z-b.base-.199))
        if self.pickup or self.rally:
            # One folded belt, a gently hollowed door and a straight sill.
            # Blend the shoulder back into the rolled bed without a hump.
            reach = .779 if self.pickup else .687
            swell = 1-ease((abs(abs(z)-b.base)-.087)/reach)
            flare = swell*self.flare*(1-.32*ease((t-.69)/.29))
            body = self.w-self.flare-.045*f*f-.036*r*r
            return (body+flare-.047*ease((t-.88)/.12)-.048*ease((.224-t)/.224)
                    -.017*bell((t-.393)/.241)+.009*bell((t-.86)/.086))
        # Flare above a parallel rocker. The wide, flat lip over each tyre
        # blends into the door once, without corrugating the whole side.
        span = .476 if self.hill else .758
        # Carry the outer edge to the bumper instead of pinching behind
        # the wheel. On the long tail the two fins land inside this ledge.
        swell = 1-ease((b.base-abs(z)-.128)/span)
        flare = self.flare*mix(1,swell,ease((t-.086)/.43))
        roll = (.039 if self.hill else .056)*ease((t-.85)/.15)
        undercut = (.013 if self.hill else .029)*(1-swell)*bell((t-.419)/.257)
        return (self.w-self.flare+flare-roll-undercut-.056*ease((.197-t)/.197)
                -(.078 if self.hill else .128)*f*f-.068*r*r)

    def setback(self,d,u,v):
        # The centre of the bumper leads the corners. Turn the chin under,
        # leave a shallow waist at the cooling aperture and fold the deck edge.
        end = -self.f if d<0 else self.z
        room = end-b.base-self.arch-.046
        span = min(.287 if self.pickup or self.rally else .225,room*.69)
        corner = span*abs(u)**3.52
        if d<0:
            mid = .059*bell((v-.439)/.217)*ease((.96-abs(u))/.314)
            profile = .077*max(0,1-v/.22)**2+.162*max(0,(v-.618)/.382)**2+mid
        else:
            pocket = 0 if self.low else .072*ease((.402-abs(u))/.12)*ease((.169-abs(v-.478))/.052)
            profile = (.114*max(0,1-v/.279)**2 + .063*ease((v-.277)/.103)
                       -.039*ease((v-.58)/.179)+.065*max(0,(v-.819)/.181)**3 + pocket)
        return corner+mix(profile,.027+.045*(v-.5)**2,abs(u)**5)

    def wrap(self,z,u,v):
        d = -1 if z<0 else 1
        start = b.base+self.arch+.023
        if abs(z)<=start:
            return z
        span = (-self.f if d<0 else self.z)-start
        t = (abs(z)-start)/span
        off = self.setback(d,u,v)
        return z-d*off*t*t/(t+(1-t)*(1-off/span)*(1-.73*u*u))

    def crown(self,z,u):
        # Each transverse section meets the shoulder at zero offset.
        x = abs(u)
        if self.pickup or self.rally:
            # Wide, level shoulders. The upper return of the pickup bed is
            # straight in elevation, with a shallow crown at the tailgate.
            deck = ease((z-.422)/.31) if self.pickup else 0
            end = ease((z-1.92)/.315)
            crest = (.067 if self.pickup else .057)*(1-.535*x*x-.465*x**10)
            hood = ease((-z-.839)/.41)*(1-ease((-z-1.59)/.427))
            bonnet = crest+hood*(.011*bell((x-.773)/.125)-.008*bell((x-.59)/.114))*(1-x**12)
            return mix(bonnet,.057*(1-x**14),deck*(1-end))
        if self.hill:
            return .059*(1-.449*x*x-.551*x**10)
        # A single smooth ramp up to each wheel pod. Run it out into the
        # convex rear deck, retaining a horizontal tangent at the centre.
        gap = self.height(z)-self.fender(z)
        ramp = ease((x-(.36 if self.lm else .439))/(.496 if self.lm else .427))
        middle = gap+.021-.016*x*x
        wing = (.047 if self.lm else .039)*(1-x**14)
        lid = (gap+.022)*(1-.459*x*x-.541*x**10)
        return mix(mix(middle,wing,ramp),lid,ease((z-b.base-.138)/.481))

    def deck(self,z,u,dh=0):
        return (u*self.width(z,1),self.fender(z)+self.crown(z,u)+dh,self.wrap(z,u,1))

    def side(self,s,z,y,dx=0):
        t = (y-self.sill)/(self.fender(z)-self.sill)
        return (s*(self.width(z,t)+dx),y,self.wrap(z,1,t))

    def bumper(self,d,u,v,dz=0):
        z = self.f if d<0 else self.z
        h = self.fender(z)-self.sill
        # Keep cooling vanes parallel through the lower fascia. Limit the
        # compound curvature to the region above the top of the intake.
        crown = ease((v-.63)/.37)*v**3 if d<0 else v**5
        return (u*self.width(z,v),self.sill+h*v+self.crown(z,u)*crown,
                self.wrap(z,u,v)+d*dz)

    def arch_liner(self,s,x,y,z):
        return [(s*.491,y,z),(x,y,z)]

    def skin(self):
        count = len(b.bm.verts)
        opening = self.arch
        a = b.base+opening
        us = [sin(t) for t in steps(-pi/2,pi/2,28)]
        vs = [0,.047,.113,.162,.196,.234,.293,.35,.413,.518,.625,.715,.789,.84,.896,.95,.988,1]
        zs = steps(self.f,-a-.0003,10)
        for axle in [-b.base,b.base]:
            zs += [axle+opening*sin(t) for t in steps(-pi/2,pi/2,26)]
            if axle<0:
                zs += steps(-b.base+opening+.0003,b.base-opening-.0003,19)
        zs += steps(a+.0003,self.z,11)
        first = len(b.bm.faces)
        patch(b.paint,[[self.deck(z,u) for u in us] for z in zs])
        b.cabin_trim(first,self.a+.088,self.c-.122,self.w-(.415 if self.lm else .296 if self.low else .21))
        for d in sides:
            patch(b.paint,[[self.bumper(d,u,v) for u in us] for v in vs])
        for s in sides:
            verts,faces,last = [],[],[]
            for z in zs:
                dz = abs(abs(z)-b.base)
                cut = b.r+sqrt(max(0,opening**2-dz**2)) if dz<=opening+.00001 else self.sill
                ids = []
                for t in vs:
                    y = mix(self.sill,self.fender(z),t)
                    if not ids or y>cut+.00001:
                        verts.append(self.side(s,z,max(cut,y)))
                    ids.append(len(verts)-1)
                for i in range(len(ids)-1) if last else ():
                    face = tuple(dict.fromkeys([last[i],ids[i],ids[i+1],last[i+1]]))
                    if len(face)>2:
                        faces.append(face)
                last = ids
            b.piece(b.paint,verts,faces)
        # Weld only the common skin edges, before fitting the arch returns.
        boundary = [v for v in list(b.bm.verts)[count:] if v.is_boundary]
        bmesh.ops.remove_doubles(b.bm,verts=boundary,dist=.00002)
        box(black,(0,self.sill+.053,0),(1.062,.111,2*min(-self.f,self.z)-.46),.018)
        for s in sides:
            for axle in [-b.base,b.base]:
                liner,lip = [],[]
                for t in [-pi/2-.1,*steps(-pi/2,pi/2,26),pi/2+.1]:
                    def edge(extra,dx):
                        a = min(pi/2,max(-pi/2,t))
                        y = b.r+(opening+extra)*cos(a) if a==t else self.sill
                        return self.side(s,axle+(opening+extra)*sin(a),y,dx)
                    x,y,z = edge(0,0)
                    liner.append(self.arch_liner(s,x,y,z))
                    lip.append([edge(0,-.018),edge(.002,.004),edge(.012,.011),edge(.032,-.004)])
                patch(dark,liner)
                b.splash_shield(s,.491,self.sill-.004,[row[0] for row in liner])
                patch(black if self.rally else b.paint,lip)
                if self.rally:
                    box(black,(s*b.track,.217,axle+opening+.043),(.23,.23,.024),.006,-.112)
            length = b.base-opening-.009
            patch(black,[[self.side(s,z,self.sill+y,dx) for y,dx in
                [(.09,-.012),(.051,.025),(.024,.066),(.006,.066),(.001,-.15)]]
                for z in steps(-length,length,18)])
            rail(self.accent if self.hill or self.rally else alloy,
                 [self.side(s,z,self.sill+.022,.068) for z in steps(-length,length,19)],.005,5)

    def glass_width(self,z,h):
        t = max(0,min(1,(h-self.line(z))/(b.spec.get('roofHeight',b.spec['height'])-self.line(z))))
        if self.pickup or self.rally:
            foot = self.w-(.168 if self.pickup else .153)
            return foot-(.097 if self.pickup else .124)*(.692*t+.308*t*t)
        if self.lm:
            # Pull both ends of the canopy inboard, clear of the wheel pods.
            taper = .121*ease((-z-.397)/.9)+.233*ease((z-.16)/1.55)
            return .678-.171*(.603*t+.397*t*t)-taper
        foot = .802 if self.gt else .846
        return foot-(.166 if self.gt else .115)*(.74*t+.26*t*t)-.031*ease(z)

    def screen(self,z,u,dy=0):
        h = hermite(self.roof,z)
        bow = 1-u*u
        f = ease((self.roof[2][0]-z)/(self.roof[2][0]-self.a))
        r = ease((z-self.roof[4][0])/(self.c-self.roof[4][0]))
        if self.rally or self.pickup:
            sweep = .052 if self.pickup else .091
            return (u*self.glass_width(z,h),h+.062*(1-.55*u*u-.45*u**8)+dy-.068*bow*f*f,
                    z+bow*(sweep*r-(.159 if self.pickup else .202)*f))
        sweep = .291 if self.lm else .195 if self.gt else .146
        return (u*self.glass_width(z,h),h+.062*(1-.48*u*u-.52*u**8)+dy-.069*bow*f*f,
                z+bow*((.082 if self.hill else .151)*r-sweep*f))

    def greenhouse(self):
        a,c = self.a,self.c
        l = self.roof[2][0]-.071
        r = self.roof[4][0]-.056
        for s in sides:
            for lo,hi,mat,n in [(a,l,window,14),(l,l+.045,black,1),(l+.045,r,b.paint,11),
                                (r,r+.04,black,1),(r+.04,c,window,15)]:
                rows = [[],[],[]]
                for z in steps(lo,hi,n):
                    inset = (.244 if self.gt else .126)*ease((z-r)/(c-r))
                    cuts = [0,.889-inset,.922-inset,1]
                    for i in range(3):
                        rows[i].append([self.screen(z,s*u) for u in steps(cuts[i],cuts[i+1],10 if i==0 else 3)])
                for m,row in zip([mat,black if mat!=b.paint else mat,b.paint],rows):
                    patch(m,row)
            # The daylight opening is trimmed into the curved sail panel.
            if self.side_window:
                start,end,post = self.side_window
            elif self.pickup:
                start,end,post = a+.274,.505,.409
            elif self.rally:
                start,end,post = a+.358,1.258,.356
            elif self.hill:
                start,end,post = -.788,1.372,.352
            elif self.gt:
                start,end,post = -.879,.793,.336
            else:
                start,end,post = -.824,.879,.356
            def side(z,y,dx=0):
                return (s*(self.glass_width(z,y)+dx),y,z)
            def band(z):
                if self.side_window:
                    return self.window_band(z)
                if self.pickup or self.rally:
                    base = self.line(z)+(.054 if self.pickup else .048)
                    peak = hermite(self.roof,z)-(.044 if self.pickup else .057)
                    # Radius only at the corners; leave the window base straight.
                    lead = max(0,1-(z-start)/.085)
                    trailing = max(0,1-(end-z)/(.104 if self.pickup else .196))
                    # Keep both edges ordered even at the narrow A-pillar.
                    radius = min(.46*(peak-base),.037*lead**2+.058*trailing**3)
                    rake = 0 if self.pickup else .093*trailing**2
                    return base+radius,peak-radius-rake
                base = self.line(z)+(.04 if self.lm else .053)
                peak = hermite(self.roof,z)-(.057 if self.hill else .048)
                # Quarter ellipses round the ends without pinching the
                # opening to a point or changing the slope of the belt.
                lead = max(0,1-(z-start)/.082)
                trail = max(0,1-(end-z)/(.156 if self.hill else .109))
                base += (.028 if self.hill else .033)*ease((z-end+.472)/.472)
                radius = .458*(peak-base)*(1-sqrt(max(0,1-lead*lead-trail*trail)))
                return base+radius,peak-radius
            bays = [(a,start,b.paint,7),(start,post,window,21),
                    (post,post+.053,black,2),(post+.053,end,window,12),(end,c,b.paint,10)]
            if self.pickup:
                bays = [(a,start,b.paint,7),(start,end,window,23),(end,c,b.paint,10)]
            elif self.lm or (self.side_window and self.single_pane):
                bays = [(a,start,b.paint,7),(start,end,window,30),(end,c,b.paint,11)]
            for lo,hi,mat,n in bays:
                rows = [[],[],[]]
                stations = steps(lo,hi,n)
                if mat==window:
                    stations = [mix(lo,hi,.5-.5*cos(t)) for t in steps(0,pi,n)]
                for z in stations:
                    low,high = band(z)
                    h = hermite(self.roof,z)
                    cuts = [self.line(z)-.098,low,high,h]
                    cuts[0] = min(cuts[0],h-.018)
                    if mat!=b.paint:
                        assert cuts[0]<low<high<h, (self.key,z,cuts)
                    if mat==b.paint:
                        cuts = [cuts[0],h]
                    for i in range(len(cuts)-1):
                        rows[i].append([side(z,y) for y in steps(cuts[i],cuts[i+1],5 if i==1 or mat==b.paint else 2)])
                for m,row in zip([b.paint,mat,b.paint],rows):
                    if row:
                        patch(m,row)
            for i in [0,1]:
                stations = [mix(start,end,.5-.5*cos(t)) for t in steps(0,pi,26)]
                rail(black,[side(z,band(z)[i],.002) for z in stations],.009,5)
            # A dark return on the front side glass carries the mirror foot.
            patch(black,[[side(z,mix(*band(z),v),.004) for v in [0,.28*(1-t)**2+.025]]
                         for t in steps(0,1,6) for z in [start+.24*t]])
            # Pillars, mirror pod, flush latch and narrow shut lines.
            z = start+.208
            if self.low:
                tube(black,(s*(self.w-.301),self.line(z)+.026,z-.043),
                     (s*(self.w-.124),self.line(z)+.087,z),.015,7)
            mirror(s,self.w+.025,self.line(z)+.111,z,self.low)
            if self.side_window:
                self.door(s)
                self.interior(s)
                continue
            for z0 in [start+.016,post+.027]:
                path = []
                for t in steps(0,1,18):
                    if self.rally or self.pickup or self.hill:
                        z = z0+(.032 if z0<0 else -.026)*t
                    else:
                        z = mix(z0,max(.068+self.arch-b.base,z0+.068),ease(t*1.357))
                    path.append(self.side(s,z,mix(self.fender(z),self.sill+.081,t),.002))
                rail(dark,path,.0035,4)
            if self.pickup:
                rail(dark,[self.side(s,.694,y,.003) for y in steps(self.sill+.066,self.fender(.694),13)],.004,4)
            z = post-.121
            y = self.fender(z)-.074
            pod(black,self.side(s,z,y,.002),(.015,.018,.092),10)
            pod(b.paint,self.side(s,z,y+.006,.008),(.019,.013,.083),10)
            self.interior(s)
        for x in [-.428,.39]:
            rail(black,[self.screen(a+.22+.034*t,x+.36*t,.011) for t in steps(-1,1,14)],.007,5)
        box(black,(0,self.belt-.053,a+.23),(1.35,.151,.281),.039)

    def interior(self,s):
        seat(s*.372)
        tube(alloy,(s*.557,.716,.35),(-s*.488,b.spec.get('roofHeight',b.spec['height'])-.112,.43),.017,7)

    def graphics(self):
        # Wrap numbers, lacquer stripes and pinstripes onto the panels.
        num = dict(chisel='27',quartz='04',anvil='88',spire='46',clipper='71')[self.key]
        for s in sides:
            # Short captive bonnet pins land directly on the curved skin.
            def pin(dx,dz,dy):
                z = self.f+.296+dz
                return self.deck(z,s*(.371+dx/self.w),dy)
            b.bonnet_catch(pin)
            for u in [.45,.69]:
                rail(black if u>.5 else b.paint,[self.deck(z,s*(u+.092*ease((z-self.f)/.89)),.001)
                      for z in steps(self.f+.034,self.a-.129,21)],.003 if u>.5 else .006,4)
            if not self.hill:
                for lo,hi in [(.031,.164),(.188,.202)]:
                    patch(black if self.lm else self.accent,[[self.deck(z,s*u,.003)
                          for u in [lo,hi]] for z in steps(self.f,self.a-.143,27)])
            z0 = -.223
            y0 = .49 if self.rally or self.pickup else .334 if self.lm else .404
            def door(u,v,h=.004):
                return self.side(s,z0-s*u,y0+v,h+.006)
            strip(white,door,-.131,.131,0,.119,.005,power=16,n=12)
            lettering(num,.195,black,lambda u,v:door(u,v,.015))
            for i,mat in enumerate([black,self.accent]):
                run = .238 if self.low else .427
                offset = .004 if self.rally or self.pickup else .008
                patch(mat,[[self.side(s,.025+i*.095+t*run+u,mix(self.sill+.077,self.fender(.28)-.104,t),offset)
                     for u in [0,.082 if not i else .037]] for t in steps(0,1,15)])
            if self.low:
                # A broad, swept cooling mouth at the base of the rear haunch.
                def vent(z,y,h):
                    return self.side(s,z+.51*(y-mid),y,h)
                mid = .357 if self.lm else .436
                strip(black,vent,.413,.789,mid,.159,.01,.048,power=8)
                strip(dark,vent,.451,.755,mid,.134,.015,.048,power=8)
                for i in range(3):
                    rail(alloy,[vent(.478+.251*t,mid-.075+.059*i+.038*t,.02) for t in steps(0,1,6)],.006,4)

    def nose_trim(self):
        def face(u,v,h=0):
            return self.bumper(-1,u,v,h)
        # Splitter follows the plan of the nose and returns under the fenders.
        reach = -b.nose-face(0,.02)[2]
        patch(black,[[ (x,self.sill+y,z+dz) for y,dz in [
                (.05,.011),(.041,reach*.76),(.027,reach),(-.009,reach),(-.018,.139)]]
                for x,_,z in [face(u,.02) for u in steps(-1,1,36)]])
        # The splitter tip is the longitudinal datum.
        def intake(u,v,h):
            shape = (.64+v*.71) if self.gt else (1.261-v*.659) if self.hill else 1
            return face(u*shape,v,h)
        strip(dark,intake,-.559,.559,.376,.245,.012,power=10,n=28)
        # Lower corner air curtains return into the splitter.
        for side in sides:
            patch(black,[[face(side*u,.176+.024*t+dy,h) for dy,h in
                         [(.018,.003),(0,.034),(-.01,.025)]]
                         for t in steps(0,1,10) for u in [.622+.315*t]])
        # Project a folded intake lip back to the bumper. Its highlight
        # follows the same section as the recessed radiator core.
        for direction in sides:
            patch(alloy,[[intake(u,.376+direction*dy,h)
                         for dy,h in [(.219,.017),(.231,.031),(.244,.006)]]
                         for u in steps(-.448,.448,18)])
        # Folded blades have a narrow highlight over a deeper, matte core.
        # Straight vertical dividers sit behind them on rally and pickup cars.
        for i in range(5):
            v = .202+i*.081
            patch(black if self.low or self.hill else alloy,
                  [[intake(u,v+dv,h) for dv,h in [(-.009,.015),(-.004,.024),(.004,.024),(.011,.017)]]
                   for u in steps(-.492,.492,14)])
        if self.rally or self.pickup or self.lm:
            for i in range(-8,9):
                patch(black,[[intake(i*.056+du,v,.0155) for du in (-.004,.004)]
                             for v in steps(.171,.576,5)])
        if self.hill or self.gt:
            for i in range(-7,8):
                rail(alloy,[intake(i*.068,.189+.365*t,.019) for t in steps(0,1,6)],.0027,4)
        if self.pickup:
            strip(black,face,-.872,.872,.768,.107,.013,power=14,n=24)
            for v in [.716,.824]:
                rail(chrome,[face(u,v,.023) for u in steps(-.47,.47,18)],.006,4)
        for s in sides:
            def p(u,v,h):
                return face(s*u,v,h)
            strip(black,p,.592,.966,.389,.221,.009,.033,power=6)
            for j in range(3):
                rail(alloy,[p(.648+.26*t,.272+.087*j+.053*t,.021) for t in steps(0,1,9)],.009,5)
            def optic(u,v,h):
                rake = .403 if self.gt else -.053 if self.pickup else .097
                return p(u,v+rake*(u-.652),h+(.009 if self.pickup else 0))
            strip(black,optic,.414,.989,.795,.134,.012,power=4,n=23)
            strip(glass,optic,.443,.963,.797,.106,.018,power=4,n=21)
            if self.rally or self.pickup or self.lm:
                # Recessed projector bezels with a smaller illuminated core.
                for u in [.589,.777]:
                    for mat,scale,h in [(nickel,1,.023),(dark,.811,.03),(led,.471,.034)]:
                        strip(mat,optic,u-.069*scale,u+.069*scale,.784,.082*scale,h,power=2,n=10)
            else:
                for i in range(3):
                    u = .619+i*.094
                    rail(led,[optic(u+.052*t,.736+.097*t,.028) for t in steps(0,1,4)],.008,5)
            if not self.lm:
                rail(led,[optic(u,.846+.02*sin((u-.493)*6),.029) for u in steps(.495,.913,16)],.008,6)
            rail(nickel,[optic(.51+.36*t,.725-.016*sin(t*pi),.024) for t in steps(0,1,9)],.004,4)
            rail(amber,[optic(.912+.021*t,.813-.071*t,.029) for t in steps(0,1,4)],.006,4)
            if self.gt or self.hill:
                for i in range(5):
                    z = self.f+.418+i*.081
                    patch(dark,[[self.deck(z+v,s*u,.006) for u in steps(.29,.527,7)] for v in [-.024,.024]])
                    rail(black,[self.deck(z+.023,s*u,.009) for u in steps(.29,.527,7)],.008,5)
                for j in range(2):
                    patch(black,[[p(u,.128+j*.138+.138*t**2,h) for h in [.003,.081-.04*t]]
                          for t in steps(0,1,12) for u in [.718+.271*t]])
        if self.rally:
            for x in [-.38,-.129,.129,.38]:
                z = self.f+.004+.077*x*x
                y = .574+.052*(1-6*x*x)
                for mat,r,h in [(black,.117,.021),(alloy,.106,.002),(glass,.098,-.005)]:
                    tube(mat,(x,y,z+.142 if mat==black else z+h+.01),(x,y,z+h-.012),r,20)
                for j in range(-2,3):
                    dx = .029*j
                    h = sqrt(.082**2-dx*dx)
                    tube(nickel,(x+dx,y-h,z-.019),(x+dx,y+h,z-.019),.008,5)
                tube(led,(x,y,z-.02),(x,y,z-.024),.023,14)

    def tail_trim(self):
        def end(u,v,h=0):
            return self.bumper(1,u,v,h)
        strip(black,end,-.961,.961,.769,.131,.01,power=12,n=38)
        strip(dark,end,-.916,.916,.209,.19,.008,power=8,n=36)
        lettering(self.key.upper(),.081,nickel,lambda u,v:end(u/self.w,.759+v/(self.tail-self.sill),.019))
        if not self.low:
            y = self.sill+.478*(self.fender(self.z)-self.sill)
            z = self.z-.105
            box(black,(0,y,z),(.487,.151,.015),.005)
            lettering('DL  '+dict(quartz='04',spire='46',anvil='88')[self.key],.1,white,lambda u,v:(u,y+v,z+.011))
        for s in sides:
            def lens(u,v,h):
                return end(u*s,v+.073*(u-.612),h)
            strip(ruby,lens,.313,.934,.756,.098,.018,power=5)
            if self.lm:
                for u in [.544,.769]:
                    for mat,r,h in [(red,.087,.027),(ruby,.063,.031),(red,.031,.036)]:
                        strip(mat,lens,u-r,u+r,.76,r*1.45,h,power=2,n=12)
            elif self.rally or self.hill:
                for i in range(4):
                    u = .419+.125*i
                    rail(red,[lens(u+.038*t,.692+.13*t,.034) for t in steps(0,1,4)],.016,5)
            else:
                for j in range(2):
                    rail(red,[lens(.362+t*.504,.733+j*.061+.026*t*t,.029) for t in steps(0,1,18)],.01,6)
            rail(dark,[end(s*u,.336,.004) for u in steps(0,.948,19)],.004,4)
            if self.low:
                strip(black,lens,.427,.919,.479,.108,.012,power=8)
                for j in range(3):
                    rail(alloy,[lens(u,.409+.055*j,.019) for u in steps(.478,.868,10)],.006,4)
        for i in range(-3,4):
            x = i*.204
            z = b.tail-.018-.075*abs(i/3)**2
            slab(black,[(x,self.sill+y,z+k) for y,k in [(-.027,-.439),(.081,-.374),(.124,0),(.018,0)]],(.013,0,0))
        reach = b.tail-end(0,.045)[2]
        patch(black,[[end(u,v,h) for v,h in [(.109,.017),(.045,reach),(.004,reach)]] for u in steps(-1,1,32)])

    def equipment(self):
        if self.rally or self.hill:
            # The reveal sits directly on the glass, following the screen bow.
            start = self.c-(.168 if self.rally else .21)
            rail(black,[self.screen(start,u,.009) for u in steps(-.667,-.033,16)],.009,6)
            tube(black,self.screen(start,-.34,.009),self.screen(start+.06,-.063,.012),.011,6)
        if self.gt:
            for s in sides:
                slab(black,[(s*.482,y,z) for y,z in [(.797,1.64),(.79,1.827),(1.174,2.104),
                     (1.168,1.995)]],(s*.028,0,0),.007)
                slab(black,[(s*.969,y,z) for y,z in [(1.044,1.842),(1.219,1.874),(1.256,2.305),
                     (1.077,2.295)]],(s*.012,0,0),.005)
                lettering('27',.123,white,lambda u,v:(s*.983,1.148+v,2.102-s*u))
            foil(black,.975,1.119,1.842,.394,.091,.051)
        elif self.pickup:
            # With a fixed-width bed the cover and both side rails are
            # parallel. Sink the feet of the stays into the rolled ledge.
            patch(black,[[(x,.985-.006*(x/.749)**2,z) for x in steps(-.749,.749,8)]
                         for z in [.713,1.312,1.975,2.18]])
            for s in sides:
                box(b.paint,(s*.762,.988,1.467),(.068,.064,1.569),.017)
                tube(black,(s*.656,.967,.764),(s*.656,1.364,.764),.032)
                tube(black,(s*.656,1.364,.764),(s*.682,.968,2.083),.033)
                tube(nickel,(s*.656,1.364,.764),(-s*.656,.968,1.943),.016)
            tube(black,(-.656,1.364,.764),(.656,1.364,.764),.033)
            foil(black,.787,.974,2.295,.204,.064,.018)
        elif self.rally:
            rings(b.paint,[[(x*w,y+h*t,z) for x,t in [(-1,0),(-.94,.71),(-.73,.964),(0,1),(.73,.964),(.94,.71),(1,0)]]
                   for z,y,w,h in [(-.176,1.457,.218,.102),(-.1,1.457,.224,.11),(.089,1.463,.204,.072),(.332,1.469,.15,.016)]])
            strip(dark,lambda u,v,h:(u,v,-.178),-.185,.185,1.517,.026,0,power=8)
            for s in sides:
                slab(black,[(s*.488,y,z) for y,z in [(1.264,1.398),(1.39,1.269),(1.557,1.519),(1.535,1.654)]],(.029,0,0),.007)
            foil(black,.815,1.497,1.32,.32,.077,.041)
            tube(black,(0,1.444,.744),(0,1.573,1.131),.006)
        elif self.lm:
            for s in sides:
                slab(b.paint,[(s*.788,y,z) for y,z in [(.718,1.19),(.799,1.298),(.929,2.573),
                     (.692,2.571),(.644,2.388)]],(s*.022,0,0),.009)
            for j in range(5):
                z = 1.874+.078*j
                patch(black,[[self.deck(z+v,u,.011+.208*v) for u in steps(-.583,.583,14)] for v in [-.033,.034]])
            foil(black,.806,.803,2.244,.311,.089,.021)
        else:
            for s in sides:
                # Two stays per side leave an open triangle above the hatch.
                x = s*.663
                for outline in [[(.817,1.546),(.798,1.695),(1.504,2.166),(1.496,2.093)],
                                [(.807,1.75),(.807,1.844),(1.335,2.112),(1.329,2.047)]]:
                    slab(black,[(x,y,z) for y,z in outline],(s*.026,0,0),.006)
                slab(b.paint,[(s*1.004,y,z) for y,z in [(1.244,1.782),(1.617,1.933),(1.651,2.39),
                     (1.318,2.374)]],(s*.017,0,0),.006)
                lettering('46',.184,white,lambda u,v:(s*1.023,1.452+v,2.133-s*u))
                tube(nickel,(s*.452,.137,-2.178),(s*.373,.491,-1.941),.009)
            foil(black,1.016,1.281,1.772,.432,.108,.041)
            foil(self.accent,1.016,1.463,2.053,.276,.129,.042)

    def build(self):
        self.skin()
        self.greenhouse()
        self.graphics()
        self.nose_trim()
        self.tail_trim()
        self.equipment()
