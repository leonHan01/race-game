"""Continuous body panels, compound-curved glazing and surface-mounted fixtures.
Author in metres in the axle frame, with heights measured from the road.
"""
from math import pi, sin, cos, exp, sqrt
import bmesh
import blender_bonnet
from blender_side_windows import OPENINGS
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
    if b.key=='m4':
        from blender_m4 import mirror_cap
        return mirror_cap(s,x,y,z)
    if b.key=='anvil':
        # Rectangular work-truck mirrors on short bent arms.
        rail(black,[(s*(x-.185),y-.127,z),(s*x,y-.099,z),(s*x,y-.041,z)],.011,6)
        box(black,(s*x,y,z),(.172,.119,.066),.021)
        box(nickel,(s*x,y,z+.033),(.149,.098,.009),.004)
        return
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
        (-1.251,.712,.52),(-.487,1.107,.475),(-.223,1.19,.091),(.086,1.201,0),
        (.518,1.168,-.16),(.857,1.044,-.436),(1.409,.767,-.488)]),
    'quartz': (.062,.042,.17,.706,.882,.918,.095,[
        (-1.205,.792,.654),(-.568,1.269,.745),(-.263,1.399,.134),(.296,1.426,0),
        (1.122,1.347,-.162),(1.36,1.242,-.913),(1.705,.814,-1.52)]),
    'anvil': (.068,.05,.115,.856,.962,.969,.087,[
        (-.866,.845,1.01),(-.521,1.271,1.037),(-.348,1.373,.09),(.108,1.385,0),
        (.487,1.374,-.083),(.605,1.277,-3.02),(.659,.889,-7.63)]),
    'spire': (.278,.392,.102,.685,.873,.884,.127,[
        (-1.239,.772,.65),(-.556,1.173,.515),(-.196,1.291,.116),(.325,1.323,0),
        (1.049,1.306,-.082),(1.306,1.222,-.652),(1.653,.795,-1.549)]),
    'clipper': (.049,.016,.083,.349,.663,.719,.096,[
        (-1.297,.549,.36),(-.558,.961,.555),(-.234,1.088,.189),(-.023,1.108,0),
        (.279,1.074,-.206),(.989,.879,-.292),(1.712,.637,-.165)]),
}


class Coach:
    side_window = None
    rail_lift = 0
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
            self.shoulder = [(self.f,.432,.642),(-1.376,.774,0),(-.647,.778,.012),
                             (.153,.797,.037),(1.368,.838,0),(self.z,.804,-.037)]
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
        elif self.lm:
            # A nearly planar detachable rear panel between the fins.
            return .043+.039*abs(u)**6+.022*ease((v-.872)/.128)
        elif self.pickup:
            # Shallow stamped tailgate, with returns at the jambs and a
            # recessed chassis below the bed instead of a licence pocket.
            return (.119*abs(u)**5+.018+.033*ease((v-.858)/.142)
                    +.143*(1-ease((v-.172)/.171))+.019*bell((v-.511)/.089))
        else:
            centre = .61 if self.key=='m4' else .478
            pocket = 0 if self.low or self.key=='amggt' else .072*ease((.402-abs(u))/.12)*ease((.169-abs(v-centre))/.052)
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
        if b.spec.get('gt3'):
            # C2 blend between the bonnet valley and the wing. Let the
            # shoulder rise over a broader section as it nears the headlamp.
            valley = self.valley
            t = min(1,max(0,(x-valley)/(.948-valley)))
            ramp = t**3*(10+t*(6*t-15))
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
        if d>0 and not b.spec.get('gt3'):
            # Scallop beneath the light shelf. Keep both the displacement
            # and slope zero where the fascia joins the quarter or deck.
            level = .506 if self.low else .582
            if self.key in ('m4','gtr','p911'):
                level = .628
            x = abs(u)
            roll = ease((x-.26)/.39)*ease((1-x)/.18)*ease((1-v)/.09)*ease(v/.15)
            # The P1 perimeter lamp and Veyron pods sit on rigid frames.
            # Preserve their mounting planes, including the P1 lower return.
            if self.key in ('p1','veyron'):
                roll *= ease((.39-x)/.11)
            else:
                roll *= ease((.69-v)/.13)
            dz += roll*((.012 if self.low else .008)*bell((v-.355)/.101)
                        -(.022 if self.low else .015)*bell((v-level-.048*x*x)/.076))
        return (u*self.width(z,v),self.sill+h*v+self.crown(z,u)*crown,
                self.wrap(z,u,v)+d*dz)

    def arch_liner(self,s,x,y,z):
        if self.lm and z<0:
            # Dip under the bonnet valley, inboard of the tyre shoulder.
            drop = .058*ease((y-.481)/.201)
            return [(s*.491,y-drop,z),(s*.633,y,z),(x,y,z)]
        return [(s*.491,y,z),(x,y,z)]

    def deck_skin(self,zs,us):
        skin = patch(b.paint,[[self.deck(z,u) for u in us] for z in zs])
        blender_bonnet.cut(self,skin,zs,us)
        return skin

    def skin(self):
        count = len(b.bm.verts)
        # Tyre radii and mouth centres may differ at the two axles.
        rear_radius = b.spec.get('rearAxle',b.spec)['radius']
        front_opening = self.arch
        rear_opening = front_opening + (rear_radius-b.r)
        a = b.base+front_opening
        race = b.spec.get('gt3')
        us = [sin(t) for t in steps(-pi/2,pi/2,52 if race else 34 if self.lm else 40)]
        if race:
            # At the centre of the bonnet the sine grid is coarsest. Split
            # just these spans so concave ducts do not bridge across the paint.
            us = sorted(us+[(a+c)/2 for a,c in zip(us,us[1:]) if abs(a+c)<1.08])
        vs = [0,.047,.113,.162,.196,.234,.293,.35,.413,.518,.625,.715,.789,.84,.896,.95,.988,1]
        supra = getattr(self,'model',None)=='grsupra'
        if race or supra:
            # Sample both sides of the belt crease and rolled edge of the bonnet.
            vs = sorted(vs+[.462,.568,.675,.749,.812,.868,.924,.972,.995])
        if self.lm:
            # The straight long-tail flanks and enclosed rear arches need
            # fewer stations than the exposed pods on the other racers.
            vs = [0,.047,.113,.196,.293,.413,.518,.625,.789,.896,.95,.988,1]
        # Sample the Aventador's tightly rolled front corners on both
        # sides of the lamp seam. Keep the arch returns on their own grid.
        aventador = b.key == 'aventador' and not b.editions
        italia = b.key=='f458' and not b.editions
        if aventador:
            vs = sorted(vs+[.869,.921])
            us = sorted(us+[(a+c)/2 for a,c in zip(us,us[1:]) if 1.4 < abs(a+c) < 1.94])
        # The body cut, liner and rolled lip must use the same angular grid.
        def arch_angles(axle):
            return steps(-pi/2,pi/2,44 if race else 26 if self.lm or axle<0 else 40)
        # Give the Italia enough stations to round the headlamp return
        # without touching the adjacent arch or increasing the whole mesh.
        nose_steps = 24 if race else 20 if aventador else 15 if italia else 10
        zs = steps(self.f,-a-.0003,nose_steps)
        for axle in [-b.base,b.base]:
            opening = front_opening if axle<0 else rear_opening
            zs += [axle+opening*sin(t) for t in arch_angles(axle)]
            if axle<0:
                zs += steps(-b.base+opening+.0003,b.base-rear_opening-.0003,32 if race or supra else 19)
        zs += steps(b.base+rear_opening+.0003,self.z,15 if race or self.lm else 23)
        first = len(b.bm.faces)
        self.deck_skin(zs,us)
        if self.lm:
            # The bubble narrows before the fan. Keep the exposed shoulders painted.
            b.cabin_trim(first,-1.068,.61,.49)
        else:
            trim_width = self.w-(.296 if self.low else .21)
            b.cabin_trim(first,self.a+.088,self.c-.122,getattr(self,'cabin_half_width',trim_width))
        for d in sides:
            start_rear = len(b.bm.faces)
            if d>0 and not race and not self.lm:
                rows = sorted(vs+[mix(lo,hi,t) for lo,hi in zip(vs,vs[1:])
                                  for t in ((.33,.67) if .275<lo<.865 else (.5,))])
                b.rear_panel(lambda u,v:self.bumper(1,u,v),us,rows,vs)
            else:
                patch(b.paint,[[self.bumper(d,u,v) for u in us] for v in vs])
            if d>0 and b.editions:
                b.blender_editions.mark_rear(start_rear)
        if race:
            # Carry longitudinal stripes over the bumper fold without switching
            # to a door UV mid-stripe. Mark panels before welding their edges.
            bonnet = b.bm.faces.layers.int.new('Bonnet')
            for face in list(b.bm.faces)[first:]:
                face[bonnet] = 1
        for s in sides:
            verts,faces,last = [],[],[]
            for z in zs:
                dz = abs(abs(z)-b.base)
                radius,opening = (b.r,front_opening) if z<0 else (rear_radius,rear_opening)
                cut = radius+sqrt(max(0,opening**2-dz**2)) if dz<=opening+.00001 else self.sill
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
        if race or italia:
            bmesh.ops.recalc_face_normals(b.bm,faces=list(b.bm.faces)[first:])
            self.fair_skin(list(b.bm.verts)[count:])
        box(black,(0,self.sill+.053,0),(1.062,.111,2*min(-self.f,self.z)-.46),.018)
        for s in sides:
            for axle in [-b.base,b.base]:
                radius,opening = (b.r,front_opening) if axle<0 else (rear_radius,rear_opening)
                liner,lip = [],[]
                for t in [-pi/2-.1,*arch_angles(axle),pi/2+.1]:
                    def edge(extra,dx):
                        a = min(pi/2,max(-pi/2,t))
                        y = radius+(opening+extra)*cos(a) if a==t else self.sill
                        return self.side(s,axle+(opening+extra)*sin(a),y,dx)
                    x,y,z = edge(0,0)
                    liner.append(self.arch_liner(s,x,y,z))
                    if race or axle>0:
                        # Round the exposed fold before running flush into the flare.
                        lip.append([edge(d,h) for d,h in ((0,-.018),(0,-.002),(.002,.005),
                            (.006,.009),(.011,.011),(.016,.0095),(.024,.003),(.032,-.004))])
                    else:
                        lip.append([edge(0,-.018),edge(.002,.004),edge(.012,.011),edge(.032,-.004)])
                patch(dark,liner)
                b.splash_shield(s,.491,self.sill-.004,[row[0] for row in liner])
                patch(black if self.rally else b.paint,lip)
                if self.rally:
                    box(black,(s*b.track,.217,axle+opening+.043),(.23,.23,.024),.006,-.112)
            if self.key=='m4' or getattr(self,'painted_rocker',False) or getattr(self,'model',None) in ('gt3r','gt3rs','r8lms','mustanggt3'):
                continue  # These bodies have their own continuous rocker.
            length = b.base-max(front_opening,rear_opening)-.009
            patch(black,[[self.side(s,z,self.sill+y,dx) for y,dx in
                [(.09,-.012),(.051,.025),(.024,.066),(.006,.066),(.001,-.15)]]
                for z in steps(-length,length,18)])
            rail(self.accent if self.hill or self.rally else black if self.side_window else alloy,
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

    def edge_lift(self,z):
        # Flatten the transverse arch over the doors. Both side panels and
        # screens meet here, tapering back to the original cowl and deck.
        return self.rail_lift*ease((z-self.a)/.66)*ease((self.c-z)/.72)

    def roof_edge(self,z):
        return hermite(self.roof,z)+self.edge_lift(z)

    def screen(self,z,u,dy=0):
        h = self.roof_edge(z)
        bow = 1-u*u
        f = ease((self.roof[2][0]-z)/(self.roof[2][0]-self.a))
        r = ease((z-self.roof[4][0])/(self.c-self.roof[4][0]))
        if self.rally or self.pickup:
            sweep = .052 if self.pickup else .091
            return (u*self.glass_width(z,h),h+.062*(1-.55*u*u-.45*u**8)+dy-.068*bow*f*f,
                    z+bow*(sweep*r-(.159 if self.pickup else .202)*f))
        sweep = .291 if self.lm else .195 if self.gt else .146
        camber = .043 if self.key=='m4' else .062
        camber -= self.edge_lift(z)  # preserve the roof centreline
        return (u*self.glass_width(z,h),h+camber*(1-.48*u*u-.52*u**8)+dy-.069*bow*f*f,
                z+bow*((.082 if self.hill else .151)*r-sweep*f))

    def greenhouse(self):
        race = b.spec.get('gt3')
        opening = OPENINGS.get(b.paint.name.removeprefix('Paint_'))
        roof_finish = black if self.key in ('m4','amggt') else b.paint
        a,c = self.a,self.c
        l = self.roof[2][0]-.071
        r = self.roof[4][0]-.056
        rear = [(r,r+.04,black,1),(r+.04,c,window,15)]
        if self.lm:
            rear = [(r,.503,b.paint,5),(.503,c,b.paint,18)]
        for s in sides:
            for lo,hi,mat,n in [(a,l,window,14),(l,l+.045,black,1),(l+.045,r,roof_finish,11),*rear]:
                if self.lm and hi==c:
                    self.longtail_engine_cover(s,lo,hi)
                    continue
                rows = [[],[],[]]
                for z in steps(lo,hi,round(1.5*n) if race and n>1 else n):
                    inset = (.244 if self.gt else .126)*ease((z-r)/(c-r))
                    cuts = [0,.889-inset,.922-inset,1]
                    for i in range(3):
                        across = (15 if race else 10) if i==0 else 3
                        rows[i].append([self.screen(z,s*u) for u in steps(cuts[i],cuts[i+1],across)])
                for m,row in zip([mat,black if mat!=b.paint else mat,b.paint],rows):
                    patch(m,row)
            # The daylight opening is trimmed into the curved sail panel.
            if self.side_window:
                start,end,post = self.side_window
                if opening and opening.contour:
                    end = opening.contour[-1][0]
                elif opening and opening.tip:
                    end = opening.tip[0]
            elif self.pickup:
                start,end,post = a+.274,.505,.409
            elif self.rally:
                start,end,post = a+.358,1.258,.356
            elif self.hill:
                start,end,post = -.918,1.246,.347
            elif self.lm:
                start,end,post = -.668,.281,.231
            elif self.gt:
                start,end,post = -.879,.793,.336
            else:
                start,end,post = -.824,.879,.356
            def side(z,y,dx=0):
                return (s*(self.glass_width(z,y)+dx),y,z)
            contour = opening.contour if opening else ()
            sill = [(z,y,m) for z,y,m,_,_ in contour]
            header = [(z,y,m) for z,_,_,y,m in contour]
            def band(z):
                if contour and z >= contour[0][0]:
                    return hermite(sill,z),hermite(header,z)
                if self.side_window:
                    edges = self.window_band(z)
                    return opening.edges(z,*edges) if opening else edges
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
                if self.hill:
                    base += .13*ease((z-start)/(end-start))
                else:
                    base += .033*ease((z-end+.472)/.472)
                radius = .458*(peak-base)*(1-sqrt(max(0,1-lead*lead-trail*trail)))
                return base+radius,peak-radius
            post_width = .053
            rake = getattr(self,'post_rake',0) if self.side_window and not self.single_pane else 0
            if opening and opening.post:
                post,rake,post_width = opening.post
                assert start < post < post+post_width < end
            bays = [(a,start,b.paint,7),(start,post,window,21),
                    (post,post+post_width,black,2),(post+post_width,end,window,12),(end,c,b.paint,10)]
            if self.pickup:
                bays = [(a,start,b.paint,7),(start,end,window,23),(end,c,b.paint,10)]
            elif self.lm or (self.side_window and self.single_pane and not (opening and opening.post)):
                bays = [(a,start,b.paint,7),(start,end,window,30),(end,c,b.paint,11)]
            for lo,hi,mat,n in bays:
                rows = [[],[],[]]
                if race and n>2:
                    n = round(1.5*n)
                stations = steps(lo,hi,n)
                if mat==window:
                    stations = [mix(lo,hi,.5-.5*cos(t)) for t in steps(0,pi,n)]
                if contour and mat==window and hi==end:
                    stations = sorted(set(stations + [z for z,*_ in contour if lo<z<hi]))
                for z in stations:
                    low,high = band(z)
                    h = self.roof_edge(z)
                    cuts = [self.line(z)-.098,low,high,h]
                    cuts[0] = min(cuts[0],h-.018)
                    if (self.gt or self.key=='f458') and z < start:
                        # The A-pillar lands on the front tub. Keep the hidden
                        # edge inside the deck, above the steered tyre shoulder.
                        cuts[0] = max(cuts[0],min(h-.012,b.r*2))
                    if mat!=b.paint:
                        assert cuts[0]<low<high<h, (self.key,z,cuts)
                    if mat==b.paint:
                        cuts = [cuts[0],h]
                    if rake and mat!=b.paint:
                        # Shear the two panes with the pillar. Evaluate both
                        # ends of each column on the actual seals and roof.
                        top = z+rake*ease((z-start)/(post-start))*ease((end-z)/(end-post-post_width))
                        upper = band(top)[1]
                        rows[0].append([side(z,y) for y in steps(cuts[0],low,2)])
                        rows[1].append([side(mix(z,top,t),mix(low,upper,t)) for t in steps(0,1,5)])
                        rows[2].append([side(top,y) for y in steps(upper,self.roof_edge(top),2)])
                        continue
                    for i in range(len(cuts)-1):
                        rows[i].append([side(z,y) for y in steps(cuts[i],cuts[i+1],5 if i==1 or mat==b.paint else 2)])
                for m,row in zip([b.paint,mat,b.paint],rows):
                    if row:
                        patch(m,row)
            if opening:
                opening.fittings(side,band)
            stations = [mix(start,end,.5-.5*cos(t)) for t in steps(0,pi,52 if opening else 40 if race else 26)]
            if contour:
                # A continuous U section also covers the short vertical return.
                stations = sorted(set(stations + [z for z,*_ in contour]))
                rim = [side(z,band(z)[i],.002) for i in (0,1) for z in stations[::1-2*i]]
                rail(black,rim,.009,7)
            else:
                for i in [0,1]:
                    rail(black,[side(z,band(z)[i],.002) for z in stations],.009,7 if race else 5)
            # A dark return on the front side glass carries the mirror foot.
            patch(black,[[side(z,mix(*band(z),v),.004) for v in [0,.28*(1-t)**2+.025]]
                         for t in steps(0,1,6) for z in [start+.24*t]])
            # Pillars, mirror pod, flush latch and narrow shut lines.
            z = start+.208
            # The split Lamborghini windows have a complete door-mounted
            # mirror. A second brace here would end in the clear pane.
            if (self.low and not getattr(self,'concept',False) and self.key!='aventador'
                    and b.key!='f458' and getattr(self,'model',None)!='morgangt3'):
                tube(black,(s*(self.w-.301),self.line(z)+.026,z-.043),
                     (s*(self.w-.124),self.line(z)+.087,z),.015,7)
            if self.side_window:
                self.wing_mirror(s,z)
                self.door(s)
                self.interior(s)
                continue
            mirror(s,self.w+.025,self.line(z)+.111,z,self.low)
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
        if race:
            self.race_wiper()
        elif self.lm:
            self.longtail_fan()
            # A single pivot below the bubble screen, with a diagonal blade.
            rail(black,[self.screen(a+.023+.52*t,.048+.413*t,.014) for t in steps(0,1,20)],.008,6)
            rail(black,[self.screen(a+.055+.722*t,.283+.287*t,.015) for t in steps(0,1,24)],.009,6)
            tube(nickel,self.screen(a+.04,.067),self.screen(a+.04,.067,.023),.014,10)
        else:
            park = getattr(self,'wiper_park',.084 if self.key in ('m4','amggt') else .22)
            for x in [-.428,.39]:
                rail(black,[self.screen(a+park+.034*t,x+.36*t,.011) for t in steps(-1,1,14)],.007,5)
        # A short instrument binnacle between the Le Mans wheel housings.
        dash_width = 1.096 if self.lm or getattr(self,'concept',False) else 1.35
        dash_width = getattr(self,'dash_width',dash_width)
        box(black,(0,self.belt-.053,a+.23),(dash_width,.151,.281),.039)
        if self.gt or self.lm or self.rally or self.hill:
            # A shallow anti-glare strip below the header. Preserve the sightline.
            patch(black,[[self.screen(l-dz,u,.004) for u in steps(-.891,.891,18)]
                         for dz in (0,.073,.141)])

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
            for u in [.515 if self.gt or self.hill else .45,.69]:
                rail(black if u>.5 else b.paint,[self.deck(z,s*(u+.092*ease((z-self.f)/.89)),.001)
                      for z in steps(self.f+.034,self.a-.129,21)],.003 if u>.5 else .006,4)
            if not self.hill:
                for lo,hi in [(.031,.164),(.188,.202)]:
                    patch(black if self.lm else self.accent,[[self.deck(z,s*u,.003)
                          for u in [lo,hi]] for z in steps(self.f,self.a-.143,27)])
            z0 = -.223
            y0 = .49 if self.rally or self.pickup else .357 if self.lm else .404
            def door(u,v,h=.004):
                return self.side(s,z0-s*u,y0+v,h+.006)
            if self.lm:
                strip(white,door,-.221,.221,.027,.219,.005,power=2,n=32)
                lettering(num,.304,black,lambda u,v:door(u,v+.027,.016))
            else:
                strip(white,door,-.131,.131,0,.119,.005,power=16,n=12)
                lettering(num,.195,black,lambda u,v:door(u,v,.015))
            for i,mat in enumerate([black,self.accent]):
                run = .238 if self.low else .427
                offset = .004 if self.rally or self.pickup else .008
                patch(mat,[[self.side(s,.025+i*.095+t*run+u,mix(self.sill+.077,self.fender(.28)-.104,t),offset)
                     for u in [0,.082 if not i else .037]] for t in steps(0,1,15)])
            if self.lm:
                def channel(z,y,h):
                    return self.side(s,z+.21*(y-.402),y,h)
                strip(dark,channel,.349,.684,.392,.089,.012,.018,power=4)
                rail(black,[channel(.353+.388*t,.297+.024*t,.014) for t in steps(0,1,9)],.008)
            elif self.low:
                # A broad, swept cooling mouth at the base of the rear haunch.
                def vent(z,y,h):
                    return self.side(s,z+.51*(y-mid),y,h)
                mid = .436
                strip(black,vent,.413,.789,mid,.159,.01,.048,power=8)
                strip(dark,vent,.451,.755,mid,.134,.015,.048,power=8)
                for i in range(3):
                    rail(alloy,[vent(.478+.251*t,mid-.075+.059*i+.038*t,.02) for t in steps(0,1,6)],.006,4)

    def longtail_nose(self,face):
        # Keep the original race number on a roundel shaped over the rising lid.
        def hood(x,z,h):
            return self.deck(z,x/self.width(z,1),h)
        path = steps(0,2*pi,44)
        patch(white,[[hood(r*cos(t),-1.942+r*sin(t),.008) for r in steps(.001,.263,7)] for t in path])
        lettering('71',.32,black,lambda u,v:hood(-u,-1.942+v,.015))

        strip(black,face,-.533,.533,.396,.19,.013,power=12,n=32)
        for x in (-.161,.161):
            rail(alloy,[face(x,v,.02) for v in steps(.214,.579,9)],.01,6)
        for s in sides:
            def corner(u,v,h):
                return face(s*u,v,h)
            strip(dark,corner,.56,.782,.385,.171,.013,power=6)
            strip(dark,corner,.811,.923,.388,.151,.014,power=2)
            # The lamp covers climb along the tops of the front wings.
            # Map both reflectors onto the same curved pod below the highlight.
            def lens(u,v,h):
                return self.deck(self.f+v,s*u,h)
            for mat,k,h in [(black,1,.007),(nickel,.969,.01),(glass,.941,.013)]:
                strip(mat,lens,.787-.199*k,.787+.199*k,.329,.324*k,h,power=6,n=24)
            for u,v in [(.699,.235),(.868,.316)]:
                for mat,r,h in [(nickel,.081,.018),(black,.076,.021),(alloy,.068,.024),
                                (b.silver,.055,.027),(led,.037,.03)]:
                    strip(mat,lens,u-r,u+r,v,1.91*r,h,power=2,n=14)
                rail(chrome,[lens(u+.053*cos(t),v+.104*sin(t),.032)
                             for t in steps(.33,2.578,12)],.004,5)
            strip(dark,lens,.42,.527,.137,.031,.011,power=6)
            # Recessed side marker and louvres over the front tyres.
            strip(amber,lens,.878,.913,.109,.041,.021,power=2,n=9)
            for z in steps(-1.66,-1.254,6):
                patch(b.paint,[[self.deck(z+dz,s*u,h) for dz,h in
                              ((-.025,.003),(-.011,.016),(.025,.002))]
                              for u in steps(.721,.908,9)])
                rail(black,[self.deck(z-.022,s*u,.007) for u in steps(.728,.897,9)],.003,5)


    def hill_nose(self,face):
        from blender_sports_front import insert, rounded
        # The wide top of the radiator sits between the two pointed lamps.
        insert(face,rounded([(-.532,.679,.719),(-.483,.416,.746),(-.327,.192,.742),
               (-.238,.181,.742),(.238,.181,.742),(.327,.192,.742),
               (.483,.416,.746),(.532,.679,.719)],.23),.021,rim=nickel)
        for i in range(-9,10):
            u=.047*i
            rail(black,[face(u,v,.022) for v in steps(.237+max(0,abs(u)-.29)*1.5,.684,7)],.004,5)
        for s in sides:
            def corner(u,v,h):
                return face(s*u,v,h)
            insert(corner,[(.493,.721,.743),(.637,.696,.862),(.806,.691,.978),
                           (.893,.717,.953),(.925,.773,.819)],.017,centre=glass)
            for x,v,r in [(.701,.786,.049),(.816,.829,.063)]:
                for mat,k,d in [(nickel,1,.023),(black,.827,.029),(led,.447,.033)]:
                    strip(mat,corner,x-r*k,x+r*k,v,r*k*1.37,d,power=2,n=12)
            rail(led,[corner(u,.724+.022*t*t,.036) for t in steps(0,1,14)
                      for u in [.557+.306*t]],.008,6)
            strip(dark,corner,.64,.891,.604,.027,.014,.024,power=8)
            patch(black,[[corner(u,v,d) for v,d in [(.137,.006),(.105,.034),(.061,.044)]]
                         for u in steps(.469,.98,14)])
            # The vertical end fence closes the outside of the long splitter.
            slab(black,[(s*.919,y,z) for y,z in [(.115,-2.261),(.253,-2.148),
                 (.427,-1.816),(.323,-1.705),(.108,-1.674)]],(s*.024,0,0),.006)
            patch(black,[[(s*u,.109,z) for u in (.549,.933)]
                         for z in (-2.273,-2.025,-1.684)])

    def pickup_nose(self,face):
        # The lamp buckets sit inside a single rectangular grille surround.
        strip(black,face,-.887,.887,.592,.257,.012,power=20,n=36)
        strip(dark,face,-.851,.851,.578,.176,.021,power=20,n=36)
        strip(black,face,-.908,.908,.198,.128,.012,power=16,n=32)
        strip(alloy,face,-.191,.191,.145,.039,.022,power=10)
        lettering('A N V I L',.072,nickel,lambda u,v:face(-1.56*u/self.w,.806+v/.702,.028))
        strip(nickel,face,-.875,.875,.766,.01,.029,power=16,n=32)
        for s in sides:
            def grille(u,v,h):
                return face(s*u,v,h)
            strip(amber,grille,.678,.853,.804,.026,.029)
            for u in (.027,.223,.411,.592):
                rail(black,[grille(u,v,.032) for v in (.414,.575,.743)],.014,5)
            for v in (.504,.619):
                rail(alloy,[grille(u,v,.036) for u in steps(.028,.588,10)],.007,5)
            for mat,r,h in [(nickel,.106,.027),(black,.094,.036),(glass,.081,.041),(led,.053,.047)]:
                strip(mat,grille,.731-r,.731+r,.571,1.23*r,h,power=2,n=16)
            for d in sides:
                rail(black,[grille(.731+t,.571+d*1.23*t,.055)
                            for t in steps(-.068,.068,6)],.01,6)
            # Bellmouth and compressor case, sunk into a raised bonnet recess.
            x,y,z = self.deck(-1.259,s*.498,.038)
            box(black,(x,y-.054,z+.065),(.264,.061,.463),.022)
            tube(alloy,(x,y,z-.067),(x,y,z+.19),.092,20)
            tube(black,(x,y,z+.134),(x,y,z+.196),.098,20)
            rings(ruby,[[(x+r*cos(a),y+r*sin(a),z+dz) for dz,r in
                         [(-.049,.074),(-.101,.086),(-.104,.068),(-.066,.051)]]
                        for a in steps(0,2*pi,22)])
            tube(dark,(x,y,z-.065),(x,y,z-.068),.056,20)
        _,y,z = self.deck(-1.148,0)
        box(black,(0,y+.058,z),(.236,.187,.404),.054)
        box(alloy,(0,y+.072,z-.201),(.148,.047,.011),.005)

    def nose_trim(self):
        def face(u,v,h=0):
            return self.bumper(-1,u,v,h)
        # Splitter follows the plan of the nose and returns under the fenders.
        reach = -b.nose-face(0,.02)[2]
        patch(black,[[ (x,self.sill+y,z+dz) for y,dz in [
                (.05,.011),(.041,reach*.76),(.027,reach),(-.009,reach),(-.018,.139)]]
                for x,_,z in [face(u,.02) for u in steps(-1,1,36)]])
        if self.hill:
            return self.hill_nose(face)
        if self.lm:
            return self.longtail_nose(face)
        if self.pickup:
            return self.pickup_nose(face)
        # The splitter tip is the longitudinal datum.
        def intake(u,v,h):
            shape = (.64+v*.71) if self.gt else 1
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
        # Straight vertical dividers sit behind them on rally cars.
        for i in range(5):
            v = .202+i*.081
            patch(black if self.low else alloy,
                  [[intake(u,v+dv,h) for dv,h in [(-.009,.015),(-.004,.024),(.004,.024),(.011,.017)]]
                   for u in steps(-.492,.492,14)])
        if self.rally:
            for i in range(-8,9):
                patch(black,[[intake(i*.056+du,v,.0155) for du in (-.004,.004)]
                             for v in steps(.171,.576,5)])
        if self.gt:
            for i in range(-7,8):
                rail(alloy,[intake(i*.068,.189+.365*t,.019) for t in steps(0,1,6)],.0027,4)
        for s in sides:
            def p(u,v,h):
                return face(s*u,v,h)
            strip(black,p,.592,.966,.389,.221,.009,.033,power=6)
            for j in range(3):
                rail(alloy,[p(.648+.26*t,.272+.087*j+.053*t,.021) for t in steps(0,1,9)],.009,5)
            def optic(u,v,h):
                rake = .403 if self.gt else .097
                return p(u,v+rake*(u-.652),h)
            strip(black,optic,.414,.989,.795,.134,.012,power=4,n=23)
            strip(glass,optic,.443,.963,.797,.106,.018,power=4,n=21)
            if self.rally:
                # Recessed projector bezels with a smaller illuminated core.
                for u in (.589,.777):
                    radius = .069
                    for mat,scale,h in [(nickel,1,.023),(dark,.811,.03),(led,.471,.034)]:
                        strip(mat,optic,u-radius*scale,u+radius*scale,.784,radius*1.19*scale,h,power=2,n=16)
            else:
                for i in range(3):
                    u = .619+i*.094
                    rail(led,[optic(u+.052*t,.736+.097*t,.028) for t in steps(0,1,4)],.008,5)
            rail(led,[optic(u,.846+.02*sin((u-.493)*6),.029) for u in steps(.495,.913,16)],.008,6)
            rail(nickel,[optic(.51+.36*t,.725-.016*sin(t*pi),.024) for t in steps(0,1,9)],.004,4)
            rail(amber,[optic(.912+.021*t,.813-.071*t,.029) for t in steps(0,1,4)],.006,4)
            if self.gt:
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

    def longtail_engine_cover(self,s,start,end):
        # Cut the aperture into the sloping fairing, and turn the rim down
        # to the engine tray. Leave painted shoulders above each cylinder bank.
        front,rear = .663,1.325
        def edge(z):
            width = .274-.027*ease((abs(z-.994)-.273)/.058)
            return width/self.glass_width(z,hermite(self.roof,z))
        def surface(z,u):
            return self.screen(z,s*u)
        for lo,hi,n in ((start,front,3),(front,rear,14),(rear,end,8)):
            zs = steps(lo,hi,n)
            patch(b.paint,[[surface(z,u) for u in steps(edge(z),1,7)] for z in zs])
            if lo!=front:
                patch(b.paint,[[surface(z,u) for u in steps(0,edge(z),6)] for z in zs])
        rim = ([surface(front,u) for u in steps(0,edge(front),6)[:-1]]
               +[surface(z,edge(z)) for z in steps(front,rear,14)]
               +[surface(rear,u) for u in steps(edge(rear),0,6)[1:]])
        patch(black,[[p,(p[0],.744,p[2])] for p in rim])
        rail(alloy,rim,.009,5,normal=(0,1,0))
        for z in (.717,.931,1.135,1.281):
            u=edge(z)+.031
            tube(nickel,self.screen(z,s*u,-.004),self.screen(z,s*u,.008),.008,8)
        # Twin quarter windows forward of the opening.
        for m,lo,hi,d in [(black,.35,.821,.005),(glass,.377,.794,.009)]:
            patch(m,[[self.screen(z,s*u,d) for u in steps(lo,hi,6)]
                     for z in steps(.255+d,.492-d,5)])

    def longtail_fan(self):
        # A horizontal cooling fan between the two exposed cylinder banks.
        z = 1.053
        box(dark,(0,.733,z),(.598,.076,.958),.017)
        for s in sides:
            box(black,(s*.226,.795,z),(.087,.083,.624),.013)
            for i in range(6):
                d=z+(i-2.5)*.091
                box(alloy,(s*.228,.836,d),(.084,.02,.057))
                tube(nickel,(s*.228,.839,d),(s*.228,.853,d),.018,8)
        def ring(r,y):
            return [(r*cos(t),y,z+r*sin(t)) for t in steps(0,2*pi,32)]
        patch(b.gold,[ring(.181,.768),ring(.185,.827),ring(.176,.843),ring(.167,.838),ring(.165,.787)])
        for i in range(16):
            a=2*pi*i/16
            patch(b.gold,[[(r*cos(a+t),y,z+r*sin(a+t)) for t,y in
                            ((bias,.795),(bias+.213,.822),(bias+.318,.826))]
                          for r,bias in ((.045,0),(.114,.146),(.168,.191))])
        for mat,r,y in ((alloy,.062,.841),(black,.044,.854),(nickel,.019,.862)):
            tube(mat,(0,.773,z),(0,y,z),r,18)

    def longtail_floor(self,y,z):
        # Curl the underside up behind the rear axle. Keep the landing
        # for the outer fins and the horizontal deck at their original height.
        ramp = ease((z-b.base-.19)/1.128)
        return y+.363*ramp*max(0,(.655-y)/(.655-self.sill))

    def longtail_rear(self):
        def back(u,v,h):
            x,y,z = self.bumper(1,u,v)
            return x,self.longtail_floor(y,z),z+h
        strip(black,back,-.978,.978,.086,.028,.007,power=16,n=36)
        # Flat closure with a rolled perimeter. Keep it above the compound
        # curve where the tail curls up out of the underbody.
        # Sample the curved tips densely and span the flat centre directly.
        span = steps(-.861,-.788,6)+steps(.788,.861,6)
        rings(white,[[(x,.566+(y-.566)*(1-.34*ease((abs(x)-.788)/.073)),z)
                     for y,z in ((.465,2.58),(.462,2.649),(.469,2.657),
                                 (.655,2.657),(.666,2.642),(.663,2.58))]
                     for x in span])
        for y in (.478,.652):
            rail(alloy,[(x,.566+(y-.566)*(1-.34*ease((abs(x)-.788)/.073)),2.658)
                        for x in span],.004,5,normal=(0,0,1))
        lettering('C L I P P E R',.095,black,lambda x,y:(x,.566+y,2.661))
        for s in sides:
            # Two latch plates secure the flat tail panel. Keep each light
            # in a short rectangular housing with its amber lens outboard.
            x = s*.416
            box(alloy,(x,.563,2.667),(.033,.175,.019),.005)
            box(nickel,(x,.56,2.679),(.018,.097,.009),.003)
            for y in (.496,.632):
                tube(alloy,(x-.019,y,2.676),(x+.019,y,2.676),.008,10)
                tube(black,(x,y,2.674),(x,y,2.686),.009,8)
            tube(nickel,(x,.534,2.68),(x,.534,2.69),.006,8)
            box(black,(s*.754,.571,2.647),(.192,.088,.054),.012)
            box(ruby,(s*.722,.571,2.674),(.117,.076,.023),.01)
            def stop_lens(u,v,h):
                crown = 1-(u/.048)**2-((v-.571)/.029)**2
                return s*(.72+u),v,2.688+.0018*crown+h
            strip(red,stop_lens,-.048,.048,.571,.029,0,power=8,n=20)
            box(amber,(s*.813,.571,2.678),(.055,.069,.022),.009)
            for u in (.682,.829):
                tube(nickel,(s*u,.571,2.687),(s*u,.571,2.694),.005,10)
            for u in (-.026,0,.026):
                rail(ruby,[stop_lens(u,v,0) for v in steps(.546,.596,6)],.002,6)
            # Follow the arch roll at the perimeter and keep the inner
            # surface outside the tyre shoulder across the whole opening.
            rows = []
            for a in steps(-1.276,1.367,36):
                z = b.base+.418*sin(a)
                lo = .421-.006*sin(a)
                hi = b.r+.413*cos(a)
                edge = self.width(z,(hi-self.sill)/(self.fender(z)-self.sill))
                rows.append([(s*mix(self.w+.021,edge+.008,v**4),mix(lo,hi,v),z)
                             for v in steps(0,1,9)])
            patch(b.paint,rows)
            # Roll the perimeter of the removable spat into the rear pod.
            for edge in [[r[-1] for r in rows],rows[0],rows[-1]]:
                patch(b.paint,[[p,(p[0]-s*.097,p[1]-.009,p[2])] for p in edge])
            patch(black,[[row[0],(row[0][0]-s*.024,row[0][1]+.001,row[0][2])] for row in rows])
            rail(black,[row[0] for row in rows],.007,6)
            for z in (.96,1.65):
                box(alloy,(s*(self.w+.019),.497,z),(.009,.083,.019),.003)
                tube(nickel,(s*1.02,.497,z),(s*1.026,.497,z),.009,8)
            # Tuck the original two outlets beneath the long overhang.
            tube(alloy,(s*.162,.318,2.304),(s*.166,.318,2.116),.057,20)
            tube(black,(s*.166,.318,2.136),(s*.218,.412,1.92),.058,20)
            tube(black,(s*.241,.426,2.328),(s*.208,.301,2.358),.017,8)
            tube(alloy,(s*.551,.425,2.347),(s*.208,.299,2.374),.012,6)

    def pickup_tail(self,end):
        # One-piece pressed tailgate with a rolled lower edge. Vertical
        # lens faces remain parallel to the rear plane, even at the jambs.
        # Fold the ends of the recessed name panel back into the stamping.
        patch(black,[[end(u,.518+v*(1-.42*ease((abs(u)-.679)/.127)),h)
                      for v,h in ((-.078,.001),(-.067,.01),(-.032,.011),(.033,.011),(.066,.01),(.074,.001))]
                     for u in steps(-.806,.806,42)])
        lettering('A N V I L',.139,nickel,lambda x,y:end(1.7*x,.518+y/.797,.028))
        for v in (.388,.621,.798):
            patch(b.paint,[[end(u,v+j,h) for j,h in ((-.023,.002),(-.01,.013),(.008,.016),(.023,.002))]
                           for u in steps(-.817,.817,32)])
        # Leave the mounting crossmember and braces visible below the bed.
        strip(dark,end,-.945,.945,.158,.173,.01,power=16,n=42)
        box(black,(0,.208,2.422),(.886,.058,.085),.009)
        box(black,(0,.311,2.461),(.103,.092,.111),.008)
        tube(chrome,(0,.349,2.503),(0,.421,2.503),.019,10)
        pod(chrome,(0,.43,2.503),(.033,.033,.033),10)
        for s in sides:
            def lens(u,v,h):
                return s*(.884+u),v,2.464+h-.014*(u/.06)**2
            rail(dark,[end(s*.844,v,.008) for v in steps(.358,.926,16)],.005,5)
            box(black,(s*.884,.585,2.401),(.119,.359,.107),.018)
            strip(black,lens,-.063,.063,.585,.184,0,power=8)
            strip(ruby,lens,-.048,.048,.585,.166,.01,power=8)
            strip(white,lens,-.034,.034,.481,.022,.016,power=6)
            for y in (.616,.669,.722):
                strip(red,lens,-.036,.036,y,.024,.018,power=6,n=10)
            for u in (-.025,-.013,0,.013,.025):
                rail(ruby,[lens(u,.595,.02),lens(u,.738,.02)],.0015,4)
            for y in (.437,.752):
                tube(chrome,lens(0,y,.017),lens(0,y,.021),.005,6)
            tube(alloy,(s*.052,.334,2.467),(s*.395,.237,2.421),.011,8)
            tube(black,(s*.356,.377,2.353),(s*.328,.187,2.457),.029,8)
            tube(black,(s*.115,.354,2.403),(s*.753,.232,2.386),.018,7)
            for x in (.271,.392):
                tube(nickel,(s*x,.209,2.462),(s*x,.209,2.471),.009,6)
            # Four slender adjustable stays support the swept aluminium spoiler.
            for x in (.218,.657):
                a,y,z = end(s*x,.63)
                base = (s*x,y,z+.024)
                tube(black,(a,y,z-.002),base,.018,8)
                tip = (s*x,1.116,2.525)
                tube(black,base,tip,.008,7)
                for a,y,z in (base,tip):
                    tube(nickel,(a,y,z-.009),(a,y,z+.013),.014,8)
            slab(alloy,[(s*.863,y,z) for y,z in
                 ((.893,2.362),(.966,2.255),(1.14,2.556),(.985,2.52))],(.007*s,0,0))
        rings(alloy,[[(u,y,z) for y,z in ((.948,2.247),(.985,2.277),(1.14,2.556),
                     (1.126,2.557),(.954,2.271))] for u in (-.864,.864)])

    def tail_trim(self):
        if self.lm:
            return self.longtail_rear()
        def end(u,v,h=0):
            return self.bumper(1,u,v,h)
        if self.pickup:
            return self.pickup_tail(end)
        strip(black,end,-.961,.961,.769,.131,.01,power=12,n=38)
        strip(dark,end,-.916,.916,.209,.19,.008,power=8,n=36)
        lettering(self.key.upper(),.081,nickel,lambda u,v:end(u/self.w,.759+v/(self.tail-self.sill),.019))
        if not self.low:
            y = self.sill+.478*(self.fender(self.z)-self.sill)
            z = self.z-.105
            box(black,(0,y,z),(.487,.151,.015),.005)
            lettering('DL  '+dict(quartz='04',spire='46')[self.key],.1,white,lambda u,v:(u,y+v,z+.011))
        for s in sides:
            def lens(u,v,h):
                return end(u*s,v+.073*(u-.612),h)
            if self.hill:
                strip(ruby,lens,.621,.921,.778,.154,.019,.042,power=4)
            else:
                strip(ruby,lens,.313,.934,.756,.098,.018,power=6,n=34)
            # Use the same physical-width sweep as the road cars.
            from blender_sports_rear import light_pipe
            from blender_sports_front import rounded
            if self.rally:
                light_pipe(lens,rounded([(.374,.796),(.843,.805),(.879,.788),
                           (.831,.702),(.619,.696)],.22),.036,.009)
                for u in (.482,.566,.65):
                    light_pipe(lens,[(u,.726),(u+.031,.772)],.033,.007)
            elif self.hill:
                for u in (.681,.77,.859):
                    light_pipe(lens,rounded([(u-.023,.674),(u-.014,.789),
                               (u+.024,.894)],.18),.036,.018,.8)
            else:
                light_pipe(lens,rounded([(.365,.8),(.827,.807),(.876,.794),
                           (.841,.711),(.591,.706),(.466,.731)],.24),.035,.011,.76)
                strip(nickel,lens,.474,.684,.757,.01,.027,n=12)
            if self.gt:
                for t in steps(0,1,8):
                    x,y,z = lens(.706+.112*t,.76,.03)
                    tube(ruby,(x,y,z-.012),(x,y,z+.002),.006,12)
                # The louvres return into the lower opening at either end.
                for j in range(3):
                    patch(black,[[end(s*u,.15+.051*j+.028*t*t+dy,h*ease(t*8)*ease((1-t)*8)+.006)
                          for dy,h in ((-.021,.001),(-.01,.024),(.001,.032),(.01,.029),(.018,.004))]
                          for t in steps(0,1,36) for u in [.286+.557*t]])
            rail(dark,[end(s*u,.336,.004) for u in steps(0,.948,19)],.004,4)
            if self.low:
                strip(black,lens,.427,.919,.479,.108,.012,power=8)
                for j in range(3):
                    rail(alloy,[lens(u,.409+.055*j,.019) for u in steps(.478,.868,10)],.006,4)
        if self.hill:
            # The wing sets b.tail. End the diffuser at the hatch instead,
            # following the bumper's return on both outer channels.
            def channel(x,t):
                return self.z-.287+t*(.249-.075*(abs(x)/.844)**2)
            patch(black,[[(u,.185+.042*t,channel(u,t)) for t in (0,.3,.94,1)]
                         for u in steps(-.844,.844,16)])
            for x in (-.815,0,.815):
                slab(black,[(x-.012,y,channel(x,t)) for y,t in [(.102,0),(.189,0),
                          (.23,1),(.131,1.03),(.098,.89)]],(.024,0,0),.004)
            for s in sides:
                rail(alloy,[(s*.83,.19+.042*t,channel(.83,t)) for t in (0,.6,1)],.006,6)
            return
        for i in range(-3,4):
            x = i*(.185 if self.rally else .204)
            z = b.tail-.018-.075*abs(i/3)**2
            slab(black,[(x-.007,self.sill+y,z+k) for y,k in [(-.027,-.439),(.081,-.374),
                 (.124,-.036),(.118,-.008),(.101,0),(.018,0),(-.016,-.032)]],(.014,0,0),.003)
        # Rolled upper sill over the channels, following the vent sweep.
        rise = .06 if self.gt else .024
        patch(alloy,[[end(u,.243+rise*(1-u**4)+v,h) for v,h in
                      ((-.009,.009),(-.006,.022),(.002,.026),(.008,.018),(.012,.005))]
                     for u in steps(-.826,.826,44)])
        reach = b.tail-end(0,.045)[2]
        patch(black,[[end(u,v,h) for v,h in [(.109,.017),(.076,.021),(.054,reach-.004),(.045,reach),
              (.014,reach),(.004,reach-.009),(.002,reach-.135)]] for u in steps(-1,1,58)])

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
        elif self.rally:
            rings(b.paint,[[(x*w,y+h*t,z) for x,t in [(-1,0),(-.94,.71),(-.73,.964),(0,1),(.73,.964),(.94,.71),(1,0)]]
                   for z,y,w,h in [(-.176,1.457,.218,.102),(-.1,1.457,.224,.11),(.089,1.463,.204,.072),(.332,1.469,.15,.016)]])
            strip(dark,lambda u,v,h:(u,v,-.178),-.185,.185,1.517,.026,0,power=8)
            for s in sides:
                slab(black,[(s*.488,y,z) for y,z in [(1.264,1.398),(1.39,1.269),(1.557,1.519),(1.535,1.654)]],(.029,0,0),.007)
            foil(black,.815,1.497,1.32,.32,.077,.041)
            tube(black,(0,1.444,.744),(0,1.573,1.131),.006)
        elif self.lm:
            # The two fins grow out of the pod shoulders and sweep aft at
            # the trailing edge. Match the bridge height at the top of each stay.
            for s in sides:
                rings(b.paint,[[(s*x,y,z) for x,z in ((.813,a),(.834,a+.009),
                                   (.837,q-.006),(.818,q),(.809,q-.012))]
                    for y,a,q in ((.646,1.464,2.497),(.718,1.17,2.533),(.766,1.218,2.548),
                                  (.807,1.611,2.568),(.863,1.879,2.597),(.934,2.098,2.625),
                                  (.978,2.333,2.644),(.988,2.507,2.648))])
                for z,y in ((2.321,.968),(2.533,.973)):
                    tube(nickel,(s*.813,y,z),(s*.843,y,z),.009,9)
                x = s*.281
                tube(black,(x,.714,2.508),(x,.958,2.52),.01,8)
                tube(alloy,(x,.734,2.51),(x,.757,2.51),.019,8)
                tube(nickel,(x,.888,2.517),(x,.938,2.519),.012,8)
                box(alloy,(x,.949,2.519),(.075,.013,.043),.004)
                for z in (1.832,2.213):
                    x,y,d=self.deck(z,s*.561,.003)
                    tube(nickel,(x,y-.008,d),(x,y+.013,d),.018,12)
            # A rotated number reads from the rear across the central tail ramp.
            def tail_mark(u,v,h):
                z=2.032-.437*u-.899*v
                return self.deck(z,(.899*u-.437*v)/self.width(z,1),h)
            patch(white,[[tail_mark(r*cos(a),r*sin(a),.006) for r in steps(.001,.244,6)]
                         for a in steps(0,2*pi,44)])
            lettering('71',.299,black,lambda u,v:tail_mark(u,v,.013))
            foil(black,.822,.929,2.324,.283,.048)
        else:
            # Roof-fed intake with a recessed opening and tapered duct.
            rings(b.paint,[[(u*w,y+h,z) for u,h in
                 [(-1,-.037),(-.953,.004),(-.69,.013),(0,.016),(.69,.013),(.953,.004),(1,-.037),
                  (.93,-.112),(-.93,-.112)]] for z,w,y in
                 [(.226,.202,1.448),(.273,.213,1.451),(.496,.198,1.421),(.898,.139,1.36)]])
            strip(dark,lambda x,y,h:(x,y,.225-h),-.174,.174,1.42,.026,.003,power=6)
            # Let the hatch lip descend from the crown with the rear glass.
            rings(b.paint,[[(u*.692,y-.057*u*u,z+.021*u*u) for z,y in
                        [(1.024,1.357),(1.115,1.351),(1.24,1.342),(1.373,1.331),
                         (1.373,1.317),(1.212,1.308),(1.024,1.303)]]
                         for u in steps(-1,1,16)])
            for s in sides:
                # Two central stays leave the rear glass visible at either side.
                x = s*.222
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
        first = len(b.bm.verts)
        self.skin()
        if self.lm:
            for v in list(b.bm.verts)[first:]:
                v.co.z = self.longtail_floor(v.co.z,-v.co.y)
        self.greenhouse()
        self.graphics()
        self.nose_trim()
        self.tail_trim()
        self.equipment()
