"""Photo-specific panels on the seven original coupés. Blender coordinates are
X transverse, Y toward the front, Z above the road. Longitudinal dimensions
in the landmark tables increase from nose to tail, as in the GLB exporter.
"""
from math import pi, tau, sin, cos, exp, sqrt
from mathutils import Vector


def ease(x,a,b):
    t=min(1,max(0,(x-a)/(b-a)))
    return t*t*(3-2*t)


def line(n):
    return [i/n for i in range(n+1)]


# Distance behind the nose, reach, inner and outer stations as fractions of
# half width, aperture half width, number of circular reflector bowls.
headlamps={
    'tz3':            (.133,.38,.47,.776,.118,2),
    'z8coupe':        (.13,.326,.59,.722,.107,2),
    'f12cilindri':    (.094,.437,.515,.808,.042,0),
    'vipergts':       (.137,.418,.49,.792,.097,2),
    'peugeot907':     (.142,.68,.415,.808,.116,3),
    'devongtx':       (.213,.331,.544,.733,.132,2),
}
# Rear lamp height / shoulder crease and intensity of the carved door.
profiles={
    'tz3':(.782,.713,.025), 'z8coupe':(.718,.772,.015),
    'f12cilindri':(.811,.718,.033),'bristolfighter':(.743,.672,.015),
    'vipergts':(.742,.693,.038),'peugeot907':(.723,.678,.017),
    'devongtx':(.745,.514,.021),
}


def shape(body,key,spec):
    radius=spec['radius']
    base=spec['halfBase']
    nose,tail=spec['nose'],spec['tail']
    _,crease,strength=profiles[key]
    # Keep all panel seams, glazing and lamps attached during the reshape.
    for vertex in body.data.vertices:
        x,y,h=vertex.co
        h+=radius
        z=-y
        if abs(x)>.57 and abs(z)<base:
            falloff=ease(abs(x),.57,.76)*(1-ease(abs(z),base-.6,base-.045))
            t=h-crease-.045*z
            delta=strength*(.36*exp(-(t/.076)**2)-.78*exp(-((t+.107)/.16)**2))
            vertex.co.x+=(1 if x>0 else -1)*delta*falloff
        # The power bulge belongs to the hood itself. Taper it down
        # before the windscreen and leave the glass and pillars untouched.
        if key in ('tz3','bristolfighter','vipergts','peugeot907') and z<-.69:
            reach=ease(-z,.69,1.06)*(1-ease(-z,nose-.53,nose-.28))
            span=.223+.091*ease(-z,.8,1.8)
            crest=.026 if key in ('vipergts','bristolfighter') else .016
            vertex.co.z+=reach*crest*exp(-((abs(x)-span)/.069)**2)*ease(h,.54,.73)
        if z< -base-.34:
            # Draw in the grille below the nose and turn the splitter back out.
            reach=ease(-z,base+.37,nose)
            if key in ('z8coupe','bristolfighter','devongtx'):
                vertex.co.y+=reach*(.072*exp(-((h-.311)/.151)**2)-.046*ease(h,.458,.684))
            elif key=='f12cilindri':
                vertex.co.y+=reach*(.114*exp(-((h-.167)/.085)**2)-.021*exp(-((h-.332)/.05)**2))
            else:
                vertex.co.y+=reach*(.067*exp(-((h-.15)/.101)**2)+.029*exp(-((h-.402)/.05)**2))
        if z>base+.34:
            w=ease(z,base+.345,tail)
            # Softer corners on the roundbacks; a crisp Kamm edge on TZ3.
            if key=='tz3':
                vertex.co.y-=w*(.12*ease(h,.14,.399)+.056*ease(h,.766,.981))
            elif key=='peugeot907':
                vertex.co.y-=w*(.151*exp(-((h-.344)/.194)**2))
            elif key in ('z8coupe','bristolfighter','vipergts'):
                vertex.co.y-=w*(.135*exp(-((h-.329)/.217)**2)+.035*ease(h,.612,.844))
            elif key=='devongtx':
                vertex.co.y-=w*(.094*exp(-((h-.359)/.172)**2)+.116*ease(h,.646,.792))
            else:
                vertex.co.y-=w*(.165*exp(-((h-.226)/.108)**2)-.04*exp(-((h-.512)/.124)**2))
        if key=='tz3' and z>1.71:
            vertex.co.z-=.052*ease(z,1.71,2.24)*(1-ease(h,.25,.556))
        if key=='vipergts' and z<-1.664:
            vertex.co.z+=.038*ease(-z,1.68,2.13)*ease(h,.289,.54)
        if key=='bristolfighter' and z<-1.718:
            vertex.co.y+=.093*ease(-z,1.78,2.1)*(1-ease(h,.172,.434))
        if key=='devongtx' and z<-1.756:
            vertex.co.z-=.037*ease(-z,1.76,2.08)*(1-ease(h,.199,.53))
        if key=='peugeot907' and z>base+.27:
            # Raise the outer light pockets into the rear haunch.
            vertex.co.z+=.077*ease(z,base+.294,tail-.12)*ease(h,.22,.585)
        if key=='vipergts' and z>base+.29:
            vertex.co.z-=.048*ease(z,1.515,2.034)*ease(h,.633,.928)
        if key=='f12cilindri' and z>base+.27:
            vertex.co.z-=.044*ease(z,1.669,2.12)*ease(h,.713,.925)
    body.data.update()


def lamps(key,spec,side,hull,patch,tube):
    rad=spec['radius']
    width=spec['bodyWidth']/2
    a,length,x0,x1,w,count=headlamps[key]
    # Drape the glazing and an inset reflector cluster over the double
    # curvature of the bonnet. Shoot vertically to keep a smooth perimeter.
    def cover(u,v,d=.006):
        arc=sin(pi*u)**(.35 if key=='f12cilindri' else .62)
        x=width*(x0+(x1-x0)*u+.043*sin(pi*u))+w*arc*(v-.5)*2
        y=spec['nose']-a-length*u+.041*(v-.5)*arc
        # Cast from above and slightly outboard so the lens can continue
        # down a steeply rolled fender without missing its outer edge.
        hit=hull.ray_cast((side*(x+.41*(.95+rad)),y,1.55),(-side*.41,0,-1))[0]
        if not hit or hit.z+rad<.135:
            raise ValueError((key,'lamp outside bonnet',x,y,u,v))
        return hit.x+side*d*.41,y,hit.z+rad+d
    patch('Inset headlight bezel','Smoked',cover,32,10,side<0)
    rim='Forged' if key in ('peugeot907','z8coupe','devongtx') else 'Graphite'
    for edge in (0,1):
        tube('Lamp gasket',rim,[cover(t,edge,.009) for t in line(32)],.004)
    if key=='f12cilindri':
        tube('Smoked headlight blade','Graphite',[cover(.053+t*.91,.48,.012) for t in line(32)],.006)
        for i in range(5):
            tube('Diode',[ 'Bright rim','Daylight'][i%2],[cover(.38+i*.091+t*.03,.61,.014) for t in line(4)],.004)
    else:
        for j in range(count):
            c=.29+.431*j/max(1,count-1)
            def bowl(u,v):
                t=c+cos(tau*u)*v*.032/length
                return cover(t,.505+.254*sin(tau*u)*v,.016+.012*(1-v*v))
            patch('Optical projector','Forged',bowl,18,4,side>0)
            tube('Projector ring','Bright rim',[bowl(i/20,.92) for i in range(20)],.004,True)
            def pupil(u,v):
                return Vector(bowl(u,v*.55))+Vector((side*.003,0,.006))
            patch('Projector lens','Smoked',pupil,16,3,side>0)
            tube('Lens highlight','Daylight',[pupil(.08+.3*t,.87) for t in line(8)],.003)
        tube('Light guide','Daylight',[cover(.073+.735*t,.84,.01) for t in line(31)],.0045)
    # A single tapered wrap around the corner, fixed to the actual side
    # surface on each side of the car, including the sloping tail of the 907.
    if key not in ('z8coupe','f12cilindri','vipergts','peugeot907'):
        return
    # Walk around the rear corners rather than projecting through them.
    # Each section terminates inboard of the old donor lamp positions.
    span,reach,h0,h1,depth={
        'vipergts':(.407,1.01,.689,.641,.071),
        'z8coupe':(.346,.833,.657,.608,.022),
        'f12cilindri':(.49,.998,.797,.742,.034),
        'peugeot907':(.423,.836,.765,.67,.091),
    }[key]
    def wrap(u,v,d=.009):
        if key=='f12cilindri':
            d+=.023
        a=reach*u**1.38
        z=spec['tail']-span
        h=h0+(h1-h0)*u**1.32+depth*(2*v-1)*sin(pi*u)**.58
        normal=Vector((side*cos(a),-sin(a),0))
        centre=Vector((0,-z,h-rad))
        hit=hull.ray_cast(centre+1.57*normal,-normal)[0]
        if hit is None:
            raise ValueError((key,'rear lens',z,h))
        return hit+normal*d+Vector((0,0,rad))
    patch('Outer taillight','Garnet lens',wrap,56,10,side>0)
    for j in ((.25,.75) if key=='vipergts' else (.5,)):
        tube('Red guide','Brake',[wrap(.071+.862*t,j,.016) for t in line(51)],.007)
    if key=='vipergts':
        tube('Reverse light','Bright rim',[wrap(.368+.435*t,.5,.016) for t in line(26)],.006)


def two_tone(side,spec,hull,patch,tube):
    # Ivory inserts are separate curved panels bounded by the arch lip and
    # the black scallop. The black hood rolls over the top of the wheel.
    for end in (-1,1):
        r=spec['radius']
        base=spec['halfBase']
        def point(u,v):
            angle=0 if u<.095 else pi
            z=base-(r+.028)*cos(angle)
            h=r+(r+.028)*sin(angle)
            # Extend the bottom of the opening down the vertical arch legs.
            if u<.095:
                z=base-r-.028
                h=.156+(r-.156)*u/.095
            elif u>.902:
                z=base+r+.028
                h=r-(r-.156)*(u-.902)/.098
            else:
                angle=pi*(u-.095)/.807
                z=base-(r+.028)*cos(angle)
                h=r+(r+.028)*sin(angle)
            q=cos(angle)
            span=.346 if end<0 else .335
            reach=span if q>0 else .244
            outer_z=base-(r+.028+reach)*q
            if u<.095:
                t=u/.095
                outer_z=base-r-.203-(reach+.028-.203)*sin(t*pi/2)
                outer_h=.148+.306*u/.095
            elif u>.902:
                outer_z=base+r+.272-.139*((u-.902)/.098)**1.55
                outer_h=.448-.186*(u-.902)/.098
            elif q>0:
                outer_h=.454+.304*sin(angle)**1.63
            else:
                outer_h=.448+.31*sin(angle)**1.64
            z=end*(z+(outer_z-z)*v)
            h=h+(outer_h-h)*v
            hit=hull.ray_cast((1.39*side,-z,h-r),(-side,0,0))[0]
            if not hit or abs(hit.x)<.655:
                raise ValueError(('Devon arch',z,h))
            return hit.x+side*.011,-z,h
        patch('Porcelain arch','Ivory',point,92,11,side==end)
        tube('Arch reveal','Graphite',[point(t,1) for t in line(92)],.004)
