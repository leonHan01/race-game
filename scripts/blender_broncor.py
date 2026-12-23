"""Ford Bronco R 2069. Body coordinates relative to the axle carrier.

Profile and plan based on the H12P studio views linked in docs/mountain.md.
The wheelbase fixes scale. Keep the open cage, red beadlocks and single
full-size spare of the supplied model, including the rim on the spare.
"""
import __main__ as b
from math import cos, sin, pi, radians, atan2
from mathutils import Vector
from __main__ import (material, box, rail, tube, rings, slab, patch, steps, lettering,
                      black, dark, skirt, alloy, nickel, tyre, rubber, ruby, window,
                      red, led, amber)

sides = (-1, 1)
carbon = material('Baja carbon', '1c2029', .36, .203)
blue = material('Baja cage', '047eff', .19, .226)
snow = material('Race white', 'fafcff', .06, .29)
slate = material('Dazzle grey', '606571', .2, .32)
mist = material('Dazzle silver', 'b5c4d3', .21, .32)
ash = material('Dazzle graphite', '3e424c', .28, .295)
ring = material('Beadlock red', 'f53b1a', .32, .227)


def wheel(spare=False):
    r, w, rim = b.r, b.tw, .295
    contour = [(0,r-.051),(.63*w,r-.051),(.846*w,r-.058),(.95*w,.86*r),
               (w,.763*r),(.982*w,.604*r),(.9*w,rim),(.69*w,rim-.012)]
    b.tyre_shell(contour,60)
    # Offset pairs of square centre blocks and hooked lugs folded down the sidewall.
    count = 32
    for s in sides:
        for i in range(count):
            a = (i + (.5 if s>0 else 0))*2*pi/count
            # Alternating stepped blocks and transverse sipes interrupt the
            # four tracks across the crown. Each shoulder wraps onto a rib.
            lead = .022 if i%2 else -.021
            b.lug(s,a,.014,.433,-.034,lead,.052,count)
            b.lug(s,a,.484,.974,lead+.014,-.019,.054,count)
            offset = a+lead+.013
            for u,v in [(.141,.367),(.609,.794)]:
                rad = r-(.001 if u<.4 else .006)
                patch(dark,[[(s*w*t,rad*cos(q),rad*sin(q)) for q in [offset-.005,offset+.006]]
                              for t in (u,v)])
            rings(tyre,[[(s*w*x,rad*cos(a+t),rad*sin(a+t))
                         for x,t in [(lo,-h),(hi,-h),(hi,h),(lo,h)]]
                        for rad,lo,hi,h in [(.454 if i%2 else .476,.963,1.026,.036),
                                             (.523,.88,1.061,.059),(.561,.789,.954,.048)]])
        b.hoop(rubber,s*w,.439,.434,.007)
    if not spare:
        b.sidewall_script(1,contour,.68*r,.077*r,'BFGoodrich',pi)
        b.sidewall_script(1,contour,.68*r,.076*r,'BAJA  T/A')
        b.rotor(rim,.343)
        b.centre(rim,6,black)
    else:
        b.hoop(black,0,rim,.252,w*1.85,36)
        b.hoop(black,.137,.098,.053,.045,24)
        tube(black,(0,0,0),(.153,0,0),.081,20)
        b.hoop(nickel,.198,.119,.108,.012,32)
    # Deep pressed steel disc, ten round ventilation windows and an outer bolt ring.
    b.lathe(black,[(w*.71,.261),(w*.93,.338),(w,.328),(w,.239),(w*.91,.233)])
    b.lathe(ring,[(w*.977,.322),(w*1.019,.324),(w*1.035,.318),
                  (w*1.035,.269),(w*1.019,.265),(w*.97,.268)])
    # Join a recessed circular lip to the four edges of each radial sector.
    # Leave the openings clear to the drum instead of printing black dots.
    b.lathe(black,[(.152,.08),(.206,.091),(.193,.138),(.168,.142)])
    b.hoop(black,.193,.267,.234,.04)
    for a in steps(0,2*pi,10)[:-1]:
        paths = [[],[],[],[]]
        for k in range(17):
            phi = pi/4 + k*pi/8
            u,v = cos(phi),sin(phi)
            factor = max(abs(u),abs(v))
            def polar(x,rad,theta):
                return (x,rad*cos(a+theta),rad*sin(a+theta))
            paths[0].append(polar(.195,.186+.05*u/factor,.1*pi*v/factor))
            for path,x,radius in zip(paths[1:],[.203,.198,.154],[.044,.039,.035]):
                path.append(polar(x,.186+radius*u,atan2(radius*v,.186+radius*u)))
        patch(black,paths)
    for a in steps(0,2*pi,6)[:-1]:
        y,z = .096*cos(a),.096*sin(a)
        tube(nickel,(.195,y,z),(.221,y,z),.014,6)
    for a in steps(0,2*pi,16)[:-1]:
        y,z = cos(a),sin(a)
        tube(nickel,(w*1.027,.295*y,.295*z),(w*1.067,.295*y,.295*z),.015,6)
        tube(black,(w*1.066,.295*y,.295*z),(w*1.071,.295*y,.295*z),.005,6)
    return rim


def numbers(project, normal, scale=1):
    for i,segments in enumerate(('abged','abcdef','afgecd','abfgcd')):
        for k,(x,y,w,h) in zip('abcdefg',[(0,.087,.165,.031),(.067,.044,.031,.089),
                (.067,-.044,.031,.089),(0,-.087,.165,.031),(-.067,-.044,.031,.089),
                (-.067,.044,.031,.089),(0,0,.165,.031)]):
            if k in segments:
                slab(snow,[project(scale*((i-1.5)*.19+x+du*w),scale*(y+dv*h))
                           for du,dv in [(-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5)]],normal)


def wordmark(project, scale):
    for text,ink,x in [('/',snow,-.468),('FORD',snow,-.31),('PERFORMANCE',ring,.148)]:
        lettering(text,.098*scale,ink,lambda u,v:project(scale*x+u*1.04+v*.26,v*.76),3,.0014*scale)


def roof():
    # Rolled roof edges, level spine and clipped corners on the long overhang.
    stations = [(-.541,.787,1.494),(-.498,.804,1.531),(-.43,.815,1.567),
                (-.329,.825,1.591),(-.164,.828,1.603),(1.827,.824,1.603),
                (1.899,.81,1.599),(2.076,.638,1.583),(2.107,.563,1.565)]
    rings(carbon,[[(s*x,y,z) for s in sides for x,y in [
        (.412,1.457),(w-.016,1.455),(w,1.475),(w-.012,h-.012),
        (w-.083,h-.004),(w-.113,h),(.388,h)][::s]] for z,w,h in stations],.005)
    for s in sides:
        rail(carbon,[(s*(w-.069),h-.004,z) for z,w,h in stations[3:7]],.014)
    wordmark(lambda u,v:(-u,1.523+v,-.515+v*1.18),.921)
    # White reveal rolls around a stamped red inset with six raised extractor slots.
    for mat,w,f,end,y in [(snow,.596,.292,2.022,1.606),(b.paint,.552,.334,1.99,1.614)]:
        rings(mat,[[(s*x,h,z) for s in sides for x,z in [
            (.274,f),(.374,f+.012),(.478,f+.062),(w-.022,f+.182),
            (w,f+.278),(w,end-.171),(w-.067,end-.048),(.409,end)][::s]]
            for h in [1.572,y]],.004)
    for s in sides:
        for j in range(3):
            z = 1.535+j*.151
            rings(b.paint,[[(s*x,h,z+d) for x,h in [
                (.061,1.606),(.094,top),(.396,top),(.447,1.606)]]
                for d,top in [(-.066,1.618),(-.029,1.662),(.044,1.687),(.061,1.648)]],.006)
            box(ring,(s*.249,1.643,z+.059),(.313,.027,.01),.004)
    # Horse in plan. Curled tail and kicked-up hind legs point at the bonnet.
    outline = [
        (495,296),(492,290),(492,285),(494,279),(498,274),(504,271),(509,271),
        (515,274),(519,280),(522,286),(528,283),(534,284),(539,286),(537,281),
        (535,273),(541,277),(546,284),(549,291),(554,291),(563,289),(559,294),
        (555,297),(548,296),(544,293),(545,300),(550,304),(553,309),(562,314),
        (579,315),(589,313),(594,317),(593,321),(587,320),(582,320),(570,321),
        (557,319),(564,322),(581,324),(590,327),(592,333),(591,335),(584,331),
        (577,329),(556,326),(551,329),(552,334),(558,337),(562,336),(566,332),
        (572,331),(575,335),(572,340),(565,344),(560,349),(551,352),(542,351),
        (536,354),(538,350),(530,350),(533,347),(525,345),(530,342),(525,339),
        (521,335),(529,336),(522,330),(519,324),(526,328),(519,317),(515,308),
        (512,301),(512,295),(514,289),(511,284),(507,281),(502,282),(499,286),
        (500,294),(496,290)]
    slab(snow,[((312-v)*.008,1.616,(u-419)*.008) for u,v in outline],(0,.002,0))
    # The rear number sits on the extended dark brow, clear of the red scoop.
    slab(carbon,[(x,1.619,z) for x,z in [(-.546,2.001),(.546,2.001),(.526,2.188),
          (.471,2.225),(-.471,2.225),(-.526,2.188)]],(0,-.082,0),.011)
    numbers(lambda u,v:(u,1.621,2.11-v),(0,.003,0),.864)
    rail(snow,[(-.469,1.624,2.043),(-.459,1.624,2.166),(-.411,1.624,2.198),
               (.411,1.624,2.198),(.459,1.624,2.166),(.469,1.624,2.043)],.005,6,normal=(0,1,0))


def lightbar(x,y,z,width):
    box(black,(x,y,z),(width,.105,.102),.013)
    box(alloy,(x,y,z-.05),(width-.039,.069,.013),.005)
    box(led,(x,y,z-.059),(width-.071,.04,.01),.004)


def nose():
    # Open grille with two banks of horizontal lamps behind the centre bar.
    for i in [-1,0,1]:
        for y in [.575,.822]:
            lightbar(i*.51,y,-2.274,.398)
    for s in sides:
        lightbar(s*.392,1.413,-.436,.464)
        box(black,(s*.843,.694,-2.221),(.094,.399,.177),.025)
        for x in [.238,.72]:
            box(black,(s*x,.692,-2.227),(.037,.378,.064),.007)
    box(black,(0,.699,-2.307),(1.789,.121,.079),.011)
    box(dark,(0,.701,-2.348),(1.706,.099,.009),.003)
    for i,ch in enumerate('BRONCO'):
        lettering(ch,.106,ring if i==1 else ash,lambda u,v: ((2.5-i)*.226-2.1*u,
                  .697+v,-2.357),4,.006)
    # Raised shoulders and a deep central bonnet ramp inside the U-shaped stripe.
    rings(carbon,[[(s*x,y,z) for s in sides for x,y in [
        (.378,.884),(w-.037,.881),(w,h-.058),(w-.038,h-.015),(w-.092,h),
        (w-.132,h-.012),(.48,h-.019)][::s]]
        for z,w,h in [(-2.397,.531,.961),(-2.37,.73,.992),(-2.303,.839,1.03),
                      (-2.167,.862,1.056),(-1.867,.868,1.072),(-.804,.87,1.079)]],.012)
    for mat,w,f,h in [(b.paint,.708,-1.826,1.092),(black,.682,-1.715,1.099)]:
        rings(mat,[[(s*x,y,z) for s in sides for x,z in [
            (.356,f),(.456,f+.03),(w-.041,f+.249),(w,f+.382),(w,-.878)][::s]]
            for y in [1.048,h]],.007)
    rings(carbon,[[(s*x,y,z) for s in sides for x,y in [
        (.351,1.088),(.569,1.092),(.515,h-.012),(.403,h)][::s]]
        for z,h in [(-1.588,1.112),(-1.527,1.17),(-1.445,1.182),(-.891,1.178)]],.009)
    for s in sides:
        rail(black,[(s*.492,1.172,-1.541),(s*.539,1.188,-1.435),(s*.55,1.187,-.907)],.013)
        for i in range(4):
            box(dark,(s*.536,1.147,-.98-i*.07),(.041,.017,.042),.005,0)
    # Low angular bumper, amber bar and twin blue D shackles.
    rings(black,[[(s*x,y,z) for y,z in [(.203+d,-2.446+o),(.408,-2.459+o),
                (.469,-2.413+o),(.459,-2.218),(.231+d,-2.201)]]
                for s in sides for x,d,o in [(0.31,0,0),(.463,.012,0),(.583,.056,.014),
                    (.878,.079,.044),(.992,.131,.121)][::s]],.011)
    box(skirt,(0,.334,-2.456),(.662,.112,.037),.009)
    for x in steps(-.725,.725,16):
        box(skirt,(x,.468,-2.324),(.044,.012,.12),.004)
    for x in steps(-.247,.247,7):
        box(amber,(x,.331,-2.479),(.065,.039,.013),.005)
    for s in sides:
        x = s*.466
        rail(blue,[(s*.98,.349,-2.313),(s*.924,.245,-2.364),(s*.528,.204,-2.4),
                   (s*.411,.134,-2.315),(0,.134,-2.315)],.017)
        box(black,(x,.357,-2.453),(.135,.156,.123),.016)
        tube(blue,(x-.063,.326,-2.528),(x+.063,.326,-2.528),.019)
        rail(blue,[(x+.05*sin(a),.269+.077*cos(a),-2.531) for a in steps(.61,2*pi-.61,16)],
             .014,8,normal=(0,0,1))


# Work in the side view of the shell. Wheel centres are at 261 and 637,
# so the number plates, shoulder seam and stripe all use the same datum.
def height(v):
    return (376-v)*3/376-b.lift


def depth(p):
    return (449-p)*3/376


def width(p,v):
    # The broad, nearly flat fender tops narrow into a tucked-in door.
    flare = max(b.ease((377-p)/76),b.ease((p-508)/88))
    roll = b.ease((v-236)/36)
    return .908+roll*(.034+.114*flare)-.038*b.ease((v-281)/37)-.028*b.ease((v-320)/16)


def flank(s):
    def at(p,v,d=0):
        return (s*(width(p,v)+d),height(v),depth(p))
    # Each band is cut on the same oblique grid. At a colour change the
    # adjoining patches share positions, without a second skin over the paint.
    inks = [b.paint,carbon,ash,slate,mist,snow]
    cuts = [341,368,399,417,443,466,491,513,540,562,584,608,633,660,683]
    def band(a,c,pattern):
        left,v,right = a
        end,t,far = c
        shift = lambda y: (y-236)*.555
        def knot(q):
            return (at(max(left,min(right,q+shift(v))),v),
                    at(max(end,min(far,q+shift(t))),t))
        keys = [-100,*cuts,1000]
        for q,r,k in zip(keys,keys[1:],pattern):
            u,w = knot(q),knot(r)
            points = list(dict.fromkeys([u[0],u[1],w[1],w[0]]))
            if len(points)>2:
                b.piece(inks[int(k)],points,[list(range(len(points)))])
    # Bridge the flared shoulder to the rolled hood and the cowl. The
    # vertical return at the leading corner sits behind the grille.
    patch(carbon,[[at(p,236),(s*.79,height(236)-.004,depth(p))] for p in [538,611,661,668]])
    patch(mist,[[at(r,v),(s*.828,height(v)-.014,depth(r))]
                for r,v in [(668,236),(697,239),(718,244),(728,253),(731,264),(731,270)]])
    # Arches have long flat crowns with short radiused returns at their ends.
    upper = [(186,236,668),(184,239,697),(181,244,718),(178,253,728),
             (176,264,731),(175,270,731)]
    for a,c in zip(upper,upper[1:]):
        band(a,c,'0232115445554343' if a[1]<244 else '0123115544455434')
    middle = [(293,270,596),(302,272,586),(312,277,576),(319,283,568),
              (324,290,563),(333,306,555),(338,318,548),(343,328,541),(347,336,534)]
    for a,c in zip(middle,middle[1:]):
        pattern = ('0122315445554444' if a[1]<283 else
                   '0233215444454444' if a[1]<290 else
                   '0332221111111111' if a[1]<306 else '1222222111111111')
        band(a,c,pattern)
    band((679,270,731),(690,274,731),'4444444444444434')
    band((690,274,731),(701,287,729),'4444444444444444')
    band((701,287,729),(705,291,729),'5555555555555555')
    # Under the shoulder the arch rolls into a thin wheel-well lip.
    for p,q in [(175,293),(596,679)]:
        patch(black,[[at(x,270),at(x,272,-.032),at(x,272,-.122)] for x in (p,q)])
    # Short black returns inside both arches, folded red sill stripe.
    for path in [[(293,270)]+[(p,v) for p,v,_ in middle[1:]],
                 [(r,v) for _,v,r in reversed(middle)],
                 [(679,270),(690,274),(701,287),(705,291),(729,291)]]:
        patch(skirt,[[at(p,v),at(p,v+1,-.055)] for p,v in path])
    patch(mist,[[at(p,v),at(p-6,v,-.093)] for p,v in
                [(r,v) for _,v,r in upper]+[(731,274),(729,291)]])
    patch(b.paint,[[at(p,v,.005),at(q,t,.005)] for p,v,q,t in [
        (326,293,333,307),(344,292,349,307),(359,291,363,307),(381,295,384,309),
        (423,306,424,318),(454,314,454,325),(479,316,479,326),(548,315,542,325)]])
    patch(skirt,[[at(p,336),at(p,337,-.124)] for p in [347,450,534]])
    for p,v in [(346,300),(395,303),(479,321),(532,320)]:
        tube(black,at(p,v,.002),at(p,v,.014),.018,10)
    # A short black flush latch on each side of the cowl.
    slab(black,[at(p,v,.008) for p,v in [(571,259),(591,249),(595,254),(575,264)]],
         (s*.009,0,0),.003)
    def logo(p,v,u,h):
        return at(p+s*u*376/3,v-h*376/3,.008)
    wordmark(lambda u,v:logo(516,298,u,v),.581)
    for i,(text,size) in enumerate([('BFGoodrich',.054),('RIGID',.057),('FOX',.065)]):
        lettering(text,size,snow,lambda u,v:logo(329+6*i,256+i*12,u,v),3,.001)
    for v in [260,262]:
        patch(snow,[[at(p,t,.007) for t in [v,v+.87]] for p in [318,350]])
    # The rear upright has a straight edge. Close the underside of the corner.
    patch(b.paint,[[at(p,v),(.841*s,height(v)-.03,depth(192))] for p,v,_ in upper])


def cabin(s):
    # The sail panel extends behind the B pillar in one piece. The red field
    # cuts diagonally through both the panel and its pressed-in number board.
    def side(p,v,d=0):
        return (s*(.908-.00168*(236-v)+d),height(v),depth(p))
    def panel(mat,points,d=0):
        slab(mat,[side(p,v,d) for p,v in points],(-s*.02,0,0),.004)
    panel(b.paint,[(186,236),(195,179),(310,179),(341,236)])
    panel(ash,[(310,179),(405,179),(405,236),(341,236)])
    frame = [(220,223),(224,188),(228,184),(367,184),(371,188),(372,224),
             (369,228),(224,228),(220,223)]
    rail(black,[side(p,v,.002) for p,v in frame],.006)
    panel(ring,[(222,225),(226,187),(314,187),(335,225)],.007)
    panel(ash,[(314,187),(368,187),(370,225),(335,225)],.007)
    def decal(u,v):
        return side(278+s*u*376/3,213-v*376/3,.013)
    numbers(decal,(s*.002,0,0),.899)
    # Small Ford oval and flag directly above the numerals.
    for m,w,h,d in [(snow,10.7,4.1,.013),(blue,9.8,3.58,.015)]:
        slab(m,[side(265+w*cos(a),196+h*sin(a),d) for a in steps(0,2*pi,24)[:-1]],(s*.001,0,0))
    lettering('Ford',.053,snow,lambda u,v:side(265+s*(u+.29*v)*126,196-v*126,.018),3,.0007)
    for j in range(5):
        y = 192+j*1.59
        panel(snow if j%2 else ring,[(236,y),(248,y),(248,y+1.59),(236,y+1.59)],.016)
    panel(blue,[(236,192),(242,192),(242,196),(236,196)],.019)
    panel(carbon,[(388,231),(392,179),(508,179),(514,188),(412,188),(407,193),(405,231)],.004)
    panel(ash,[(389,230),(403,230),(412,236),(393,236)])
    panel(b.paint,[(188,229),(195,183),(207,183),(201,229)],.012)
    panel(ring,[(191,226),(197,186),(203,186),(198,226)],.017)
    rail(carbon,[side(550,237),side(514,186),side(504,179),side(396,179)],.041)
    rail(black,[side(552,237),side(406,237),side(397,233)],.012)
    rail(black,[side(405,233),side(406,194),side(411,188),side(509,188)],.012)
    # Open side windows expose the blue cross-braces and seats.
    tube(blue,(s*.785,.585,-.084),(s*.758,1.477,-.435),.032)
    tube(blue,(s*.774,1.463,-.457),(s*.491,.846,-.936),.027)
    tube(blue,(s*.128,1.459,-.443),(s*.403,1.027,-.813),.024)
    tube(blue,(s*.789,.284,.527),(s*.734,1.46,.527),.034)
    tube(blue,(s*.729,1.439,-.389),(s*.729,1.431,1.911),.034)
    tube(blue,(s*.73,1.424,.591),(-s*.732,.577,1.258),.035)
    # Webbing between the forward post and the blue main hoop.
    for z in steps(-.39,.477,7):
        slab(black,[(s*x,y,z+u) for x,y,u in [(.792,1.033,-.009),(.792,1.033,.009),
                          (.755,1.457,.009),(.755,1.457,-.009)]],(-s*.004,0,0))
    for y in (1.06,1.182,1.304,1.425):
        x = s*(.798-.087*(y-1.033))
        slab(black,[(x,y+h,z) for h,z in [(-.006,-.413),(.006,-.413),(.006,.53),(-.006,.53)]],
             (-s*.005,0,0))
    box(black,(s*.942,1.056,-.885),(.173,.049,.133),.012)
    x = s*.382
    box(skirt,(x,.54,.017),(.5,.121,.526),.044)
    box(black,(x,.855,.23),(.489,.787,.131),.052,-.151)
    box(skirt,(x,1.27,.237),(.349,.253,.157),.048,-.153)
    for d in sides:
        box(skirt,(x+d*.203,.896,.112),(.098,.503,.166),.04,-.14)
        box(black,(x+d*.09,1.098,.135),(.109,.049,.054),.021)
        box(blue,(x+d*.09,.846,.103),(.052,.47,.024),.008,-.146)


def rack():
    # Raised cradle, tilted spare and slim triangulated returns at the hitch.
    existing = set(b.bm.verts)
    wheel(spare=True)
    for v in set(b.bm.verts) - existing:
        x,z,y = v.co
        v.co = Vector((-y,-2.282+z*cos(.452)-x*sin(.452),.947+x*cos(.452)+z*sin(.452)))
    for s in sides:
        rail(blue,[(s*.729,1.431,1.892),(s*.751,1.313,2.057),(s*.755,.526,2.365),
                   (s*.731,.371,2.401),(s*.671,.364,2.437),(s*.357,.572,2.969)],.032,12)
        rail(blue,[(s*.75,.873,1.92),(s*.761,.866,2.292),(s*.643,.861,2.714),
                   (s*.327,.86,3.012),(0,.86,3.043)],.031,12)
        rail(blue,[(s*.753,1.293,2.049),(s*.704,1.172,2.374),
                   (s*.659,.997,2.592),(s*.644,.861,2.714)],.029,12)
        rail(blue,[(s*.746,.524,2.363),(s*.601,.56,2.716),(s*.347,.584,2.99),(0,.593,3.035)],.029)
        tube(blue,(s*.627,.562,2.704),(s*.643,.861,2.714),.031)
        tube(blue,(s*.75,.519,2.36),(s*.408,.37,1.851),.031)
        tube(black,(s*.38,.887,1.682),(s*.38,.419,2.549),.04)
        tube(black,(s*.408,.381,1.703),(s*.391,.449,2.536),.04)
        tube(black,(s*.38,.419,2.549),(s*.357,.572,2.969),.029)
        tube(black,(s*.701,.529,2.356),(s*.804,.529,2.356),.063,16)
        tube(nickel,(s*.798,.529,2.356),(s*.807,.529,2.356),.023,6)
        # Red vertical reflectors at the sail panel, paired square lamps below.
        box(b.paint,(s*.863,1.143,2.067),(.136,.545,.106),.023,.125)
        box(ruby,(s*.866,1.219,2.109),(.092,.32,.041),.015,.125)
        box(red,(s*.866,1.219,2.134),(.043,.292,.015),.006,.125)
        box(skirt,(s*.915,.613,2.147),(.193,.325,.128),.03)
        for y,m in [(.682,red),(.558,snow)]:
            box(black,(s*.915,y,2.208),(.125,.12,.037),.013)
            box(m,(s*.915,y,2.229),(.091,.089,.022),.012)
        box(black,(s*.841,.618,2.018),(.098,.301,.136),.012)
    box(black,(0,.729,3.022),(.69,.383,.105),.033)
    box(skirt,(0,.73,3.08),(.622,.314,.023),.012)
    for x in [-.303,.303]:
        for y in [.589,.87]:
            tube(black,(x,y,3.081),(x,y,3.098),.013,8)
    box(black,(0,1.458,2.089),(1.246,.086,.16),.015)
    box(red,(0,1.466,2.173),(1.153,.021,.009),.004)


def body():
    # Upswept rails leave the rear cradle and live axles visible. Route the
    # pipes through the rocker panels so the exhaust ports follow the mesh.
    for s in sides:
        rail(black,[(s*.408,.316,-2.274),(s*.408,.343,-1.872),(s*.408,.357,-1.275),
                    (s*.408,.152,-.611),(s*.408,.152,.648),(s*.408,.385,1.317),
                    (s*.408,.372,1.885),(s*.408,.477,2.209)],.088,8)
        for z in [-b.base,b.base]:
            for d in [-.31,.31]:
                tube(black,(s*.408,.329,z+d),(s*b.mount,b.tower,z),.036)
            tube(black,(s*b.mount,b.tower,z-.092),(s*b.mount,b.tower,z+.092),.067)
        b.blender_wagons.side_pipes(s,b.spec['sideExhaust'])
        cabin(s)
        flank(s)
    # Rear bulkhead closes the sight line into the wheel wells.
    box(skirt,(0,.828,1.171),(1.523,.691,.114),.032)
    box(black,(0,.228,0),(1.618,.129,1.524),.036)
    box(black,(0,.584,-.805),(1.724,.651,.118),.034)
    box(black,(0,.89,-.752),(1.759,.271,.291),.042)
    box(skirt,(0,.975,-.769),(1.744,.143,.336),.039)
    box(black,(0,.742,1.275),(1.718,.325,.167),.027)
    box(carbon,(0,1.043,-.884),(1.783,.052,.154),.017)
    for s in sides:
        tube(black,(s*.884,1.055,-.827),(s*.815,1.47,-.513),.028)
        tube(black,(s*.86,1.451,-.452),(s*.801,1.427,1.877),.024)
    box(black,(0,.344,-2.23),(1.231,.223,.159),.017)
    box(skirt,(0,.616,2.059),(1.561,.303,.173),.023)
    # Slightly bowed windscreen. Keep the brace visible behind a single pane.
    patch(window,[[(u*w,y,z-.036*(1-u*u)) for u in steps(-1,1,10)]
                  for w,y,z in [(.819,1.469,-.524),(.853,1.287,-.663),(.893,1.061,-.821)]])
    rail(skirt,[(.89*u,1.071,-.822-.036*(1-u*u)) for u in steps(-1,1,10)],.014,8,normal=(0,1,0))
    nose()
    roof()
    rack()


def preview(rig):
    scene = b.scene
    color, exposure = tuple(scene.world.color), scene.view_settings.exposure
    scene.world.color = (.21,.228,.269)
    scene.view_settings.exposure = -.54
    pane = window.node_tree.nodes['Principled BSDF'].inputs['Alpha']
    original_alpha, pane.default_value = pane.default_value, .343
    # Centre the longer rear overhang in every orthographic projection.
    def turn(angle):
        rig.rotation_euler.z = radians(angle)
        rig.location = rig.rotation_euler.to_matrix() @ Vector((0,.276,0))
    turn(-49)
    b.render(b.out/'broncor.png',528,316,7.31,1.113,.246,6,61)
    b.camera.data.type = 'ORTHO'
    if '--views' in b.sys.argv:
        target = b.out if b.draft else b.root/'public/showroom'
        settings = scene.render.image_settings
        fmt, quality = settings.file_format, settings.quality
        settings.file_format, settings.quality = 'WEBP', 90
        floor = b.bpy.data.materials['Studio'].node_tree.nodes['Principled BSDF'].inputs
        # White seamless background for the low studio views.
        emission = floor['Emission Strength']
        floor['Emission Color'].default_value = (1,1,1,1)
        emission.default_value = .85
        for view,angle,w,h,span,tilt in [
                ('f',0,650,530,3.456,.068),('s',-90,960,476,6.532,.059),
                ('r',180,650,530,3.456,.068),('t',-114,900,608,5.472,.714)]:
            turn(angle)
            if view=='t':
                emission.default_value = .025
                rig.location.x -= .04
            b.render(target/('broncor-'+view+'.webp'),w,h,span,1.127,tilt,7,53 if view=='t' else None)
        b.camera.data.type = 'ORTHO'
        turn(90)
        b.camera.location = (0,0,12)
        b.camera.rotation_euler = (0,0,0)
        b.camera.data.ortho_scale = 6.412
        scene.render.resolution_x, scene.render.resolution_y = 920,510
        scene.render.filepath = str(target/'broncor-overhead.webp')
        b.bpy.ops.render.render(write_still=True)
        settings.file_format, settings.quality = fmt, quality
        emission.default_value = 0
    rig.location = (0,0,0)
    pane.default_value = original_alpha
    scene.world.color, scene.view_settings.exposure = color, exposure
