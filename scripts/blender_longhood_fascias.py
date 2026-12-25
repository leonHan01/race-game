"""Vehicle-specific bumper skins and optics. Coordinates measured in half-widths
and metres above the ground from the views in docs/longhood-photos.md.
The surface is sampled after the bumper and fender deformations, before trim.
"""
from math import cos, sin, tau, exp
from mathutils import Vector

DARK='Recess'
METAL='Polished chrome'
GREY='Forged'
GLASS='Smoked'
RED='Garnet lens'


def smooth(t):
    t=max(0,min(1,t))
    return t*t*(3-2*t)


def form(mesh,key,spec):
    """Recess the grille and plate well. Keep the returns continuous with the shell."""
    grille={
        'tz3':(.71,.296,.096), 'z8coupe':(.576,.406,.074),
        'bristolfighter':(.42,.277,.076),'f12cilindri':(.838,.303,.092),
        'vipergts':(.693,.295,.092),'peugeot907':(.658,.304,.113),
        'devongtx':(.72,.224,.071)
    }
    span,centre,r=grille[key]
    for v in mesh.vertices:
        x,y,z=v.co
        h=z+spec['radius']
        u=abs(x)*2/spec['bodyWidth']
        if y>spec['nose']-.52:
            q=smooth((y-spec['nose']+.52)/.40)
            fall=exp(-((h-centre)/r)**4-(u/span)**8)
            v.co.y-=q*(.026*fall+.053*u**4)
            # The Viper, TZ3 and 907 have raised fenders framing a lower hood.
            if key in ('vipergts','tz3','peugeot907'):
                v.co.z+=.041*exp(-((u-.687)/.183)**2)*smooth((h-.32)/.22)*q
        if -y>spec['tail']-.52:
            q=smooth((-y-spec['tail']+.52)/.39)
            v.co.y+=q*(.031*exp(-((h-.50)/.117)**4-(u/.27)**8)+.092*u**4)
            if key in ('vipergts','z8coupe','peugeot907','bristolfighter'):
                v.co.y+=q*.047*smooth((h-.678)/.24)
    mesh.update()


def finish(key,spec,side,hull,patch,tube,front):
    width=spec['bodyWidth']/2
    rad=spec['radius']
    direction=1 if front else -1
    rev=side==direction
    paint='Paint_'+key
    def place(u,h,d=.009):
        x=width*side*u
        loc=hull.ray_cast((x,3*direction,h-rad),(0,-direction,0))[0]
        if loc is None or loc.y*direction < spec['halfBase']+.2:
            raise ValueError((key,'end panel outside shell',front,u,h))
        # Keep a shallow reveal on sloping noses and the Kamm tail.
        depth=.61*d if key not in ('sagaris','f12berlinetta') else d
        return Vector((x,loc.y+direction*depth,h))

    def path(name,mat,fn,r=.005,n=24,closed=False):
        tube(name,mat,[fn(i/n) for i in range(n+int(not closed))],r,closed)

    # A row is a transverse station and the lower/upper traced contours.
    # Interpolate the two curves together so lines and their bezels coincide.
    def panel(name,mat,rows,d=.009,rim=None,thickness=.006,res=28):
        def surface(t,v,offset=0):
            s=t*(len(rows)-1)
            i=min(int(s),len(rows)-2)
            a,b=rows[i],rows[i+1]
            u,l,h=[x+(y-x)*(s-i) for x,y in zip(a,b)]
            return place(u,l+v*(h-l),d+offset)
        patch(name,mat,surface,res,9,rev)
        if rim:
            for v in (0,1):
                path(name+' moulding',rim,lambda t:surface(t,v,.005),thickness,res)
            for t in (0,1):
                if rows[-1 if t else 0][0]>.001:
                    path(name+' return',rim,lambda v:surface(t,v,.005),thickness,8)
        return surface

    def bars(s,n,m,mat=GREY,r=.003):
        for j in range(n):
            path('Grille louvre',mat,lambda t:s(t,(j+1)/(n+1),.006),r,21)
        for j in range(m):
            path('Grille upright',mat,lambda t:s((j+.5)/m,t,.004),r,8)

    def optic(x,h,rx,rh,mat,edge=None,d=.017,bulge=.009):
        def face(u,v):
            a=u*tau
            return place(x+rx*v*cos(a),h+rh*v*sin(a),d+bulge*(1-v*v))
        patch('Convex lens',mat,face,28,4,not rev)
        if edge:
            path('Lens bezel',edge,lambda t:face(t,1),.005,30,True)
        return face

    def projector(x,h,r):
        optic(x,h,r,r*.98,DARK,METAL,.011)
        optic(x,h,r*.84,r*.84,GREY,'Bright rim',.023)
        optic(x,h,r*.55,r*.55,GLASS,METAL,.033)
        optic(x-.008,h+.009,.014,.012,'Daylight',None,.044)

    def plate(h,w=.233):
        panel('Registration recess',DARK,[(0,h-.075,h+.074),(w,h-.075,h+.074),(w+.019,h-.054,h+.072)],.012,GREY,.005,16)
        panel('Plate',GREY,[(0,h-.052,h+.052),(w-.012,h-.052,h+.052)],.023,res=12)
        optic(w-.041,h+.031,.005,.005,METAL,None,.032)
        path('Plate lamp',METAL,lambda t:place(t*w,h+.079,.021),.005)

    def pipe(x,h,rx=.058,rh=.053):
        # The outside tip of a pipe on a rounded bumper is further aft
        # than its centre. Seat the whole lip beyond the sheet metal.
        centre=place(x,h,.031)
        edge=max(abs(place(x+rx/width*cos(i*tau/16),h+rh*sin(i*tau/16),.012).y)
                 for i in range(16))
        centre.y=direction*edge
        def bore(t,v):
            a=t*tau
            return centre+Vector((side*rx*cos(a),direction*(v-1)*.117,rh*sin(a)))
        patch('Tailpipe barrel',GREY,bore,32,4,not rev)
        path('Rolled exhaust lip',METAL,lambda t:bore(t,1),.005,32,True)
        patch('Pipe interior',DARK,lambda t,v:centre+Vector((side*rx*v*cos(t*tau),
              -direction*.003,rh*v*sin(t*tau))),32,3,not rev)

    def splitter(rows,fins=0):
        diffuser=panel('Lower valance',DARK,rows,.011,GREY,.006)
        for j in range(fins):
            t=(j+.42)/(fins+1)*(.435 if key=='f12cilindri' else .87)
            def blade(u,v):
                p=diffuser(t,u,.005+.032*v*(1-.81*u))
                p.z-=.025*v*(1-u)
                return p
            fin=patch('Diffuser strake',GREY,blade,8,2,rev)
            fin.modifiers.new('Fin section','SOLIDIFY').thickness=.012

    if key=='sagaris':
        for x,h,r in [(.498,.465,.045),(.613,.529,.042),(.649,.625,.029)]:
            projector(x/width,h,r)
        return
    if key=='f12berlinetta':
        projector(.659/width,.666,.048)
        path('Running light','Daylight',lambda t:place((.558+.182*t)/width,.58+.062*t+.128*t*t,.021),.007)
        for i in range(5):
            optic((.706+.012*i)/width,.69+.018*i,.009,.007,'Bright rim',None,.016)
        return
    if front:
        if key=='vipergts':
            # The central ram air snorkel follows the raised hood.
            panel('Ram air intake',DARK,[(0,.657,.707),(.124,.657,.706),(.173,.675,.697)],.017,GREY)
        if key=='tz3':
            mouth=panel('Trilobo intakes',DARK,[(0,.155,.386),(.39,.159,.396),(.617,.172,.386),
                         (.70,.201,.367),(.734,.243,.321)],.011,GREY)
            bars(mouth,4,13,'Graphite')
            for u in (.326,.577):
                path('Intake vane',GREY,lambda t:place(u,.177+.205*t,.021),.008)
            panel('Scudetto',DARK,[(0,.204,.463),(.045,.218,.463),(.116,.328,.451),
                  (.141,.387,.425)],.028,METAL,.011)
            if side>0:
                optic(0,.503,.031,.029,GLASS,METAL,.013)
        elif key=='z8coupe':
            if side>0:
                optic(0,.524,.034,.031,GLASS,METAL,.018)
            kidney=panel('Horizontal kidney',DARK,[(.018,.365,.456),(.047,.334,.479),
                    (.428,.342,.478),(.536,.355,.472),(.58,.395,.440)],.012,METAL,.009)
            bars(kidney,3,5,GREY)
            projector(.495,.408,.066)
            panel('Indicator','Bright rim',[(.637,.392,.413),(.784,.398,.429),(.826,.416,.43)],.014,GREY,.004)
            bars(panel('Lower radiator',DARK,[(0,.169,.268),(.52,.171,.266),(.598,.172,.245),(.648,.176,.207)]),4,0)
        elif key=='bristolfighter':
            for x,h,r in [(.529,.545,.077),(.709,.565,.082)]:
                projector(x,h,r)
            bars(panel('Oval grille',DARK,[(0,.195,.353),(.285,.197,.346),(.377,.222,.326),(.408,.25,.295)],
                       .013,METAL,.006),4,9)
            panel('Signal lens','Bright rim',[(.502,.308,.345),(.763,.326,.367),(.793,.343,.367)],.014,GREY,.004)
            plate(.425,.192)
            path('Chin fillet',METAL,lambda t:place(.744*t,.174+.031*t*t,.013),.006)
        elif key=='peugeot907':
            mouth=panel('Wide smiling grille',DARK,[(0,.174,.404),(.34,.18,.406),(.475,.215,.412),
                 (.582,.27,.42),(.661,.349,.425),(.673,.396,.421)],.012,METAL,.006)
            bars(mouth,4,8,'Graphite',.004)
            panel('Vertical running light','Bright rim',[(.714,.219,.262),(.756,.21,.368),(.793,.241,.371)],.016,METAL,.004)
            panel('Bonnet shield',GLASS,[(0,.517,.604),(.072,.523,.604),(.112,.59,.606)],.012,METAL)
        elif key=='vipergts':
            mouth=panel('Crosshair intake',DARK,[(0,.171,.396),(.514,.184,.394),(.602,.195,.368),
                (.68,.224,.318),(.688,.251,.287)],.012,'Graphite')
            bars(mouth,2,0,GREY,.009)
            panel('Viper centre blade','Graphite',[(0,.153,.403),(.024,.196,.403),(.058,.36,.405)],.025,GREY,.004)
            panel('Air curtain',DARK,[(.719,.319,.337),(.764,.217,.369),(.81,.231,.382),(.836,.28,.381)])
        elif key=='f12cilindri':
            panel('Black front visor',DARK,[(0,.438,.597),(.415,.451,.602),(.676,.484,.615),
                  (.796,.538,.629),(.839,.577,.612)],.016,'Graphite',.005,48)
            path('Daylight strip','Daylight',lambda t:place(.474+.354*t,.461+.085*t,.026),.009)
            mouth=panel('Lower intake',DARK,[(0,.193,.372),(.448,.191,.379),(.664,.188,.395),
                  (.809,.178,.407),(.858,.228,.286)],.013,'Graphite')
            bars(mouth,4,17,'Graphite')
            panel('Inlet guide',GREY,[(.398,.184,.375),(.452,.187,.381),(.503,.345,.388)],.025)
            path('Splitter rim',paint,lambda u:place(.812*u,.169+.008*u,.015),.009)
        else:
            panel('Central duct',DARK,[(0,.177,.255),(.244,.173,.251),(.277,.178,.224)])
            panel('Corner scoop',DARK,[(.289,.163,.243),(.429,.166,.289),(.648,.176,.318),(.716,.199,.307)],.013)
            panel('Chrome scoop throat',DARK,[(.301,.179,.226),(.328,.176,.26),
                  (.421,.183,.283),(.452,.198,.273)],.025,METAL,.007)
        return

    if key=='tz3':
        panel('Kamm tail inset',DARK,[(0,.399,.943),(.318,.386,.912),(.619,.404,.855),
              (.739,.437,.815),(.813,.526,.756),(.832,.599,.693)],.016,'Graphite',.01,40)
        optic(.687,.641,.102,.106,RED,METAL,.034)
        optic(.687,.641,.078,.081,'Brake',RED,.044)
        optic(.687,.641,.049,.051,RED,None,.056)
        optic(.687,.641,.019,.02,'Bright rim',None,.069)
        plate(.555,.19)
        splitter([(0,.216,.347),(.479,.216,.326),(.664,.243,.256)],4)
    elif key=='bristolfighter':
        panel('Hatch latch trim',DARK,[(0,.747,.785),(.302,.744,.776),(.38,.752,.763)],.008)
        for x,h,r,mat in [(.737,.627,.082,RED),(.514,.66,.062,GREY)]:
            optic(x,h,r,r*.922,mat,METAL)
            optic(x,h,r*.66,r*.59,'Brake' if mat==RED else 'Bright rim',None,.034)
        plate(.564,.277)
        splitter([(0,.223,.353),(.51,.226,.352),(.584,.261,.314)])
        pipe(.709,.348,.059,.059)
        path('Tailgate reveal','Graphite',lambda t:place(.61-.078*t**4,.837-.372*t,.006),.004)
    elif key=='z8coupe':
        if side>0:
            optic(0,.599,.034,.031,GLASS,METAL,.018)
        plate(.431)
        path('Bumper seam',GREY,lambda t:place(.762*t,.362+.022*t*t,.006),.004)
        panel('Reflector',RED,[(.526,.332,.352),(.733,.341,.365)],.013)
        pipe(.646,.264)
    elif key=='vipergts':
        panel('Tail lamp cove','Graphite',[(0,.496,.708),(.289,.49,.711),(.464,.548,.714),
              (.697,.56,.705),(.766,.601,.677)],.012)
        plate(.578,.204)
        splitter([(0,.224,.37),(.554,.229,.355),(.692,.272,.319)],2)
        panel('Reverse bar','Bright rim',[(.403,.31,.344),(.563,.313,.346)],.023)
        path('Central brake light','Brake',lambda t:place(.267*t,.831,.012),.007)
    elif key=='peugeot907':
        plate(.481,.252)
        splitter([(0,.215,.317),(.422,.214,.312),(.626,.245,.274)],4)
        panel('Reverse lens','Bright rim',[(.557,.348,.375),(.712,.361,.388)],.014)
        for j in (0,1):
            x=.527+.138*j
            optic(x,.693,.058,.056,RED,'Brake',.025)
            optic(x,.693,.035,.033,'Brake',RED,.037)
        path('Tailgate edge',GREY,lambda t:place(.493*t,.611-.015*t*t,.01),.004)
    elif key=='f12cilindri':
        panel('Black rear deck',DARK,[(0,.717,.868),(.376,.711,.869),(.58,.702,.856),(.778,.734,.821)],
              .018,None,res=48)
        path('Trunk break',GREY,lambda t:place(t*.603,.679-.045*t*t,.017),.004)
        path('Spine light','Brake',lambda t:place(.38*t,.777,.023),.005)
        plate(.527,.238)
        splitter([(0,.221,.369),(.432,.219,.378),(.581,.234,.505),(.731,.238,.557),(.819,.278,.535)],3)
        for x in (.597,.734):
            pipe(x,.319,.063,.046)
        path('Lateral reflector',RED,lambda t:place(.566+.221*t,.432+.057*t,.027),.009)
    else:
        panel('Deck lip','Graphite',[(0,.789,.852),(.565,.792,.842),(.754,.766,.815)],.014)
        panel('Inset rear lamp',RED,[(.575,.612,.763),(.699,.606,.781),(.758,.637,.792)],.014)
        panel('Rear light guide','Brake',[(.59,.639,.745),(.724,.641,.754)],.023)
        plate(.522,.201)
        splitter([(0,.217,.346),(.132,.222,.344),(.227,.243,.296)],1)
        panel('Corner diffuser',DARK,[(.347,.225,.336),(.403,.213,.389),(.666,.23,.399),(.724,.278,.37)],.014)
        pipe(.511,.298,.106,.048)
