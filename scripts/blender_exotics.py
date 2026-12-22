"""Road specials. Run through blender-offroad.py --exotics. Dimensions in metres."""
from math import cos, sin, pi, tau
import sys
import bpy
import __main__ as b
from __main__ import (steps, rail, slab, tube, box, patch, mix, ease, dark, black, glass,
                      chrome, alloy, nickel, led, red, ruby)
from blender_coachwork import Coach, bell, pod
from blender_racers import sides, foil, exhausts
from blender_sports_cars import SportsCar
from blender_sports_front import insert, optic, running_light, horseshoe, rounded
from blender_sports_rear import light_pipe
import blender_sports_wheels as wheels

lime = b.material('Acid green', 'b7e83a', .27, .25)
blue = b.material('Atlantic carbon', '0a1737', .52, .21)
copper = b.material('Champagne', 'c1a178', .71, .23)
jeskos = ('jeskoabsolut', 'jesko')


def wheel():
    # Spoke count, fork, rim radius, disc, caliper, face.
    count, fork, lip, disc, code, metal = {
        'jesko': (5, .135, .264, .205, 'b0d629', wheels.onyx),
        'jeskoabsolut': (5, .092, .264, .205, 'e74812', wheels.smoke),
        'chiron': (8, .092, .264, .206, '165ddd', wheels.satin),
        'huayra': (7, .123, .252, .191, 'c22c14', copper),
        'gemera': (7, 0.173, 0.257, 0.197, 'ffd116', wheels.onyx),
        'amgone': (10, 0, 0.248, 0.191, 'df2015', wheels.smoke),
        'miura': (5, 0, 0.211, 0.163, 'df2015', wheels.satin),
        'one1': (5, 0.173, 0.249, 0.192, 'ffd116', copper),
        'rimac': (8, 0, 0.246, 0.189, 'df2015', wheels.onyx),
        'cayman': (5, 0.173, 0.247, 0.19, 'df2015', wheels.smoke),
        'turbo930': (5, 0, 0.208, 0.161, 'ffd116', wheels.satin),
        'vulcan': (10, 0, 0.25, 0.192, 'df2015', copper),
        'veneno': (7, 0.173, 0.252, 0.194, 'df2015', wheels.onyx),
        'r8': (5, 0.173, 0.243, 0.187, 'ffd116', wheels.smoke),
        'fordgt': (5, 0.173, 0.246, 0.189, 'df2015', wheels.satin),
        'm570s': (10, 0.173, 0.24, 0.185, 'df2015', copper),
        'dbs': (10, 0, 0.249, 0.192, 'ffd116', wheels.onyx),
        'mx5': (6, 0, 0.223, 0.171, 'df2015', wheels.smoke),
        'r35nismo': (6, .132, 0.256, 0.197, 'df2015', wheels.onyx),
        'wrxsti': (10, 0, 0.235, 0.181, 'ffd116', copper),
        'centenario': (5, .19, .259, .201, 'ffc019', wheels.onyx),
        'zonda': (10, 0, .243, .195, 'df2015', copper),
        'countach': (5, .157, .258, .202, 'ffbe1d', wheels.smoke),
        's13drift': (6, 0, .226, .168, 'ef1122', wheels.satin),
        'svj': (7, .102, .258, .199, 'f36518', wheels.onyx),
        'p918': (10, .061, .265, .202, 'abda07', wheels.smoke),
        'f40': (5, 0, .225, .165, 'ad1a18', wheels.satin),
        'gallardo': (5, .123, .249, .182, 'ffa400', wheels.satin),
        'sesto': (5, .151, .251, .192, 'd61b1a', wheels.onyx),
        'agera': (5, .074, .262, .196, '18a0e1', wheels.smoke),
        'nsx90': (5, 0, .202, .142, 'b92618', wheels.satin),
        'sl300': (15, 0, .197, .139, '42454a', wheels.satin),
        'zproto': (5, .101, .259, .18, 'ee2122', wheels.onyx),
        'rx7fc': (7, 0, .208, .143, '961c0c', wheels.satin),
        'rx7fd': (6, 0, .214, .147, 'dd3618', wheels.smoke),
    }[b.key]
    d = wheels.Design(lip, disc, pi/2, code, b.key.upper(), .595, 3)
    wheels.designs[b.key] = d
    wheels.finishes[b.key] = b.material('Caliper '+b.key, code, .35, .26)
    wheels.tyre(lip)
    wheels.barrel(d, metal)
    wheels.rotor(d)
    w = b.tw
    for j in range(count):
        a = tau*j/count
        for sign in sides if fork else [1]:
            span = 10 if fork else 26
            wheels.blade(d,metal,a,[(.18,0,span+6,.824),(.41,.018,span,.862),
                          (.76,.062+sign*fork*.72,span*.71,.96),
                          (.99,.055+sign*fork,span,.934)],nickel if fork else None)
    tube(metal,(.55*w,0,0),(.94*w,0,0),.058,24)
    tube(dark,(.94*w,0,0),(.99*w,0,0),.035,20)
    b.hoop(chrome,.983*w,.036,.031,.006,32)
    for i in range(5):
        a = tau*i/5
        tube(nickel, wheels.point(.93*w,.046,a), wheels.point(.99*w,.046,a),.007,6)
    if b.key=='sl300':
        tube(nickel,(.72*w,0,0),(.99*w,0,0),.132,48)
        tube(b.paint,(.985*w,0,0),(w,0,0),.087,40)
        b.hoop(chrome,w,.075,.069,.005,40)
        for j in range(3):
            a = pi/2+tau*j/3
            tube(chrome,(w,0,0),wheels.point(w,.074,a),.006,8)
    if b.key=='jeskoabsolut':
        b.hoop(nickel,.986*w,.242,.236,.004,48)


def mazda():
    """Adapt Lexyc16's CC BY 4.0 RX-7 FD body. See public/exotics-credits.txt."""
    path = sys.argv[sys.argv.index('--rx7-source')+1]
    previous = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    imported = set(bpy.data.objects)-previous
    # The four exported wheel centres are at y=-1.7135 and -.0725.
    # Convert the source to the game's axle midpoint and tyre contact plane.
    materials = {5:glass,6:dark,7:alloy,8:b.paint,10:b.paint,11:black,12:dark,13:glass,
                 14:nickel,15:ruby,16:ruby,17:alloy,18:black,19:black,21:black,22:glass,24:dark}
    for i,mat in materials.items():
        obj = bpy.data.objects['Object_'+str(i)]
        assert obj in imported
        verts = []
        for v in obj.data.vertices:
            x,y,h = obj.matrix_world @ v.co
            verts.append(((x-1.6227)*1.48,(h+1.16)*1.44,(y+.893)*2*b.base/1.641))
        faces = [p.vertices[:] for p in obj.data.polygons]
        if i==11:
            # The source uses one opaque material for the glass and lower trim.
            glazing = [min(verts[v][1] for v in face)>.794 for face in faces]
            for finish, pane in ((b.window,True),(black,False)):
                b.piece(finish,verts,[face for face,g in zip(faces,glazing) if g==pane])
        else:
            b.piece(mat,verts,faces)
    for obj in imported:
        bpy.data.objects.remove(obj,do_unlink=True)
    for s in sides:
        box(black,(s*.352,.62,.308),(.416,.608,.145),.057,-.165)
        pod(black,(s*.352,.935,.356),(.14,.134,.072))
    box(black,(0,.69,-.366),(1.27,.126,.22),.029)
    # Round lamps below the smoked hatch trim.
    for s in sides:
        running_light(lambda x,h,d:(s*x,h,-2.071+.407*x*x-d),
                      [(x,.453+.047*(x-.525)) for x in steps(.516,.693,12)],.011,.009)
        for x in (.444,.635):
            z = 2.129-.24*x*x
            tube(ruby,(s*x,.748,z-.13),(s*x,.748,z),.073,24)
            tube(red,(s*x,.748,z),(s*x,.748,z+.003),.051,24)


# Front centre, fender, belt, tail, rising waist, flare, side window and
# roof-rail splines (station, height, tangent). Rail centre is 62 mm higher.
jesko_profile = (.433,.496,.769,.805,.028,.091,(-.82,.661,.388),[
    (-1.103,.751,.38),(-.579,1.016,.375),(-.253,1.115,.15),(.058,1.148,0),
    (.343,1.121,-.172),(.786,.989,-.36),(1.339,.825,-.173)])
profiles = {
    'jeskoabsolut': jesko_profile, 'jesko': jesko_profile,
    'chiron': (.558,.598,.828,.796,.012,.075,(-.786,.777,.518),[
        (-1.06,.819,.43),(-.596,1.013,.362),(-.258,1.114,.188),(.16,1.15,0),
        (.525,1.115,-.17),(.799,1.024,-.55),(1.032,.848,-.528)]),
    'huayra': (.457,.508,.742,.779,.019,.101,(-.72,.702,.416),[
        (-1.007,.741,.543),(-.565,.97,.416),(-.225,1.081,.173),(.075,1.107,0),
        (.381,1.075,-.18),(.943,.913,-.293),(1.467,.785,-.179)]),
    'f40': (.447,.482,.765,.849,.045,.047,(-.743,.812,.453),[
        (-.996,.733,.484),(-.547,.954,.43),(-.27,1.049,.092),(.021,1.062,0),
        (.36,1.051,-.105),(1.055,.973,-.144),(1.789,.848,-.151)])
}


class Exotic(SportsCar):
    profiles = profiles
    height = Coach.height
    crown = Coach.crown
    deck = Coach.deck

    def __init__(self):
        super().__init__()
        self.model = b.key
        self.attack = self.model=='jesko'
        self.longtail = self.model=='jeskoabsolut'
        self.low = True
        self.single_pane = self.model!='f40'
        self.sill = .104 if self.model!='chiron' else .119
        self.arch = b.r+.032
        # Reuse mirror mount and shut-line tooling from the sports fleet.
        self.key = {'chiron':'veyron','f40':'f458',
                    'huayra':'p1','jesko':'aventador','jeskoabsolut':'aventador'}[self.model]
        rear = {'f40':.827,'chiron':.882,'huayra':.896}.get(self.model,.917)
        self.shoulder = [(self.f,self.shoulder[0][1],.43),(-b.base,max(.759,self.belt),.042),
                         (-.52,self.belt-.023,-.012),(.22,self.belt+.014,.085),
                         (b.base,rear,0),(self.z,self.tail,-.102)]

        if self.model=='f40':
            self.shoulder = [(self.f,.482,.403),(-1.612,.697,.26),(-1.225,.747,.06),
                             (-.718,.77,.031),(.82,.818,.031),(b.base,.83,.014),(self.z,.849,.006)]
            self.roof[1:5] = [(-.46,.996,.488),(-.301,1.054,.101),(-.062,1.062,0),
                              (.41,1.057,-.044)]
            self.quarter_window = (.022,.403,.06)

    def setback(self,d,u,v):
        if d>0:
            return (.086 if self.model=='f40' else .17)*abs(u)**4 + .044 + .065*ease(1-v/.35)
        roundness = {'f40':.108,'huayra':.261,'chiron':.203}.get(self.model,.195)
        return (roundness*abs(u)**3+.023*bell((v-.443)/.257)
                +.107*ease((v-.653)/.347)+.059*ease(1-v/.18))

    def width(self,z,t):
        w = Coach.width(self,z,t)
        waist = bell((z-.265)/.685)*bell((t-.547)/.373)
        return w+.049*ease((-z-b.base-.27)/.68)-(.011 if self.model=='f40' else .036)*waist

    def glass_width(self,z,h):
        height = max(0,min(1,(h-self.line(z))/(b.spec['height']-self.line(z))))
        foot, pinch = {'chiron':(.824,.167),'huayra':(.743,.196),
                       'f40':(.804,.157)}.get(self.model,(.769,.198))
        return foot-pinch*height-.104*ease((z-.372)/(self.c-.372))

    def door(self,s):
        super().door(s)
        def flank(z,v,h=0):
            return self.side(s,z,mix(self.sill,self.fender(z),v),h)
        if self.model=='chiron':
            # The intake follows the silver C from the sill over the shoulder.
            insert(flank,[(.14,.13,.19),(.52,.12,.83),(.783,.261,.94),(.91,.68,.83)],.029,blue,blue)
            sweep = [flank(z,.122,.048) for z in steps(-.838,.321,21)]
            sweep += [flank(.32+.564*sin(t),.972-.85*cos(t),.054) for t in steps(.04,pi/2,20)]
            sweep += [(s*x,y,z) for x,y,z in [(.804,.913,.874),(.724,1.017,.755),
                      (.669,1.096,.523),(.661,1.138,.224),(.66,1.133,-.082)]]
            rail(chrome,sweep,.021,10)
        elif self.model=='f40':
            insert(flank,[(.275,.706,.786),(.552,.632,.863),(.733,.581,.867)],.018)
            insert(flank,[(.374,.254,.313),(.635,.136,.401),(.74,.156,.408)],.018)
            # The moulding is horizontal in axle space, independent of the haunch.
            for start,stop in ((self.f+.06,-b.base-.338),(-b.base+.337,b.base-.345),
                               (b.base+.353,self.z-.072)):
                rail(black,[self.side(s,z,.489,.009) for z in steps(start,stop,28)],.011)
            for i in range(4):
                z=1.623+i*.069
                insert(flank,[(z,.31,.763),(z+.044,.369,.78)],.014)
        else:
            start = -.36 if self.model in jeskos else .031
            insert(flank,[(start,.201,.254),(.21,.132,.473),(.53,.221,.714),
                          (.82,.407,.835),(.91,.656,.814)],.026)
            rail(b.paint,[flank(z,v,.038) for z,v in rounded([(start,.26),(.228,.5),
                 (.536,.758),(.875,.891)])],.023)
        if self.model in jeskos:
            rail(lime if self.attack else copper,[flank(z,.036,.073) for z in steps(-.872,.862,28)],.008)

    def nose_trim(self):
        face = lambda u,v,h=0:self.bumper(-1,u,v,h)
        self.splitter(face)
        if self.model=='chiron':
            horseshoe(face)
        elif self.model=='huayra':
            insert(face,[(-.51,.126,.588),(-.336,.121,.637),(0,.18,.411),
                         (.336,.121,.637),(.51,.126,.588)],.021)
        elif self.model=='f40':
            insert(face,[(-.514,.139,.531),(-.387,.083,.545),(.387,.083,.545),(.514,.139,.531)],.021)
        else:
            insert(face,[(-.56,.39,.52),(-.34,.088,.612),(0,.088,.602),(.34,.088,.612),
                         (.56,.39,.52)],.024)
            for u in steps(-.29,.29,12):
                rail(alloy,[face(u,v,.024) for v in steps(.151,.554,6)],.0026,5)
        for s in sides:
            side = lambda u,v,h=0:face(s*u,v,h)
            outer = {'chiron':.298,'huayra':.571}.get(self.model,.602)
            insert(side,[(outer,.167,.526),(outer+.065,.11,.562),(.865,.15,.614),(.962,.36,.606)],.023)
            for v in (.268,.387,.501):
                rail(alloy,[side(u,v,.026) for u in steps(outer+.071,.864,9)],.005,5)
            hood = lambda u,z,h=0:self.deck(self.f+z,s*u,h)
            if self.model=='chiron':
                insert(side,[(.36,.733,.84),(.461,.691,.874),(.876,.711,.927),(.964,.806,.932)],.021)
                for i in range(4):
                    u=.444+i*.128
                    insert(side,[(u,.745,.838),(u+.089,.751,.844)],.035,chrome,led)
            elif self.model=='f40':
                insert(side,[(.565,.68,.934),(.878,.67,.942),(.956,.772,.912)],.017,black,glass)
                for u in (.643,.786):
                    optic(side,u,.793,.037,.21)
                insert(hood,[(.524,.166,.448),(.861,.113,.407)],.008,black,b.paint,bevel=(.02,.02))
                insert(hood,[(.234,.561,.679),(.371,.545,.734),(.435,.566,.632)],.011)
            elif self.model=='huayra':
                insert(hood,rounded([(.678,.304,.39),(.729,.209,.514),(.866,.286,.594),(.926,.461,.5)]),.024,black,glass)
                for u,z in ((.762,.304),(.85,.392),(.795,.477)):
                    optic(hood,u,z,.043,.845,.22,.048)
            else:
                insert(hood,rounded([(.491,.134,.184),(.706,.143,.43),(.884,.273,.623),(.931,.465,.598)]),.023,black,glass)
                running_light(hood,[(.535+.351*t,.173+.22*t**2) for t in steps(0,1,17)],.042,.012)
                for i in range(3):
                    optic(hood,.73+.054*i,.301+.064*i,.024,.847,.23,.041)
                insert(hood,[(.063,.516,.753),(.224,.499,.863),(.416,.542,.643)],.019)
                for i in range(4):
                    rail(black,[hood(u,.921+i*.075,.01) for u in steps(.721,.887,9)],.012)
            rail(dark,[hood(.476-.099*t,.147+(self.a-self.f-.206)*t,.004)
                       for t in steps(0,1,22)],.0032,5)
        if self.model in jeskos:
            for s in sides:
                patch(black,[[self.deck(z,s*u,.006) for u in (0,.043)] for z in steps(self.f,self.a,28)])

    def tail_trim(self):
        end = lambda u,v,h=0:self.bumper(1,u,v,h)
        # Split raised diffuser, floor strakes and the upper mesh screen.
        insert(end,[(-.924,.063,.232),(-.641,.041,.35),(0,.038,.39),
                    (.641,.041,.35),(.924,.063,.232)],.024)
        for s in sides:
            for x in (.269,.492,.657):
                slab(black,[(s*x,y,b.tail-z) for y,z in
                     ((.094,.441),(.091,.03+x*x*.14),(.266,.044+x*x*.14),(.212,.353))],(.012,0,0))
        insert(end,[(-.972,.679,.811),(-.864,.468,.911),(-.427,.449,.909),
                   (0,.446,.908),(.427,.449,.909),(.864,.468,.911),(.972,.679,.811)],.018)
        for u in steps(-.847,.847,48):
            rail(black,[end(u,v,.021) for v in (.53,.692,.86)],.0035,5)
        if self.model=='chiron':
            light_pipe(end,[(-.954,.775),(-.61,.725),(0,.718),(.61,.725),(.954,.775)],.036,.012)
            rail(chrome,[self.screen(z,0,.006) for z in steps(-.26,.996,33)],.008)
            for s in sides:
                patch(blue,[[self.deck(z,u*s,.011) for u in steps(.016,.635,12)]
                             for z in steps(1.082,2.162,26)])
                for z in steps(1.31,1.82,6):
                    rail(nickel,[self.deck(z,s*u,.023) for u in steps(.09,.41,9)],.007)
            exhausts(radius=.087)
        elif self.model in jeskos:
            for s in sides:
                fn = lambda u,v,h:end(s*u,v,h)
                light_pipe(fn,[(.338,.736),(.558,.796),(.819,.809),(.924,.752),(.868,.634),(.628,.62)],.034,.011)
                if self.attack:
                    slab(black,[(s*.37,y,z) for y,z in [(.817,1.38),(1.15,1.729),(1.167,1.96),
                         (1.09,1.969),(1.071,1.815),(.811,1.654)]],(.024,0,0),.006)
                    slab(black,[(s*.956,y,z) for y,z in [(1.05,1.814),(1.178,1.858),
                         (1.199,2.117),(1.014,2.117)]],(.017,0,0),.005)
                else:
                    slab(b.paint,[(s*.493,y,z) for y,z in [(.81,1.36),(1.11,2.133),
                         (1.113,2.189),(.824,2.256),(.78,2.171)]],(.021,0,0),.006)
                for z in steps(1.427,1.952,7):
                    rail(black,[self.deck(z,s*u,.011) for u in steps(.096,.433,12)],.013)
            if self.attack:
                foil(black,.975,1.077,1.727,.279,.044,.104)
                rail(lime,[(x*.967,1.123,2.008+.104*x*x) for x in steps(-1,1,24)],.009)
            else:
                foil(black,.824,.802,2.248,.113,.018,.016)
            exhausts(radius=.095)
        else:
            f40 = self.model=='f40'
            for s in sides:
                # Four round lights across the F40, two triangular clusters on the Huayra.
                lights = [(.573,.706,.087),(.784,.706,.087)] if f40 else [
                    (.638,.742,.06),(.794,.76,.063),(.719,.566,.045)]
                for u,v,r in lights:
                    x,y,z = end(s*u,v,.033)
                    for mat,k,depth in ((black,1.12,0),(ruby,1,.009),(red,.812,.013),(ruby,.548,.017)):
                        tube(mat,(x,y,z-.064),(x,y,z+depth),r*k,32)
                if f40:
                    slab(b.paint,[(s*.848,y,z) for y,z in
                         ((.793,1.508),(1.103,1.872),(1.103,2.042),(.796,1.965))],(s*.043,0,0),.009)
                else:
                    patch(b.paint,[[self.deck(z,s*u,.017+.043*t) for u in steps(.341,.831,14)]
                                   for t in steps(0,1,7) for z in [1.794+.381*t]])
            if f40:
                foil(b.paint,.871,1.081,1.854,.19,.009)
                for z in steps(.643,1.706,11):
                    rail(black,[self.screen(z,u,.012) for u in steps(-.712,.712,24)],.012)
                exhausts(radius=.045)
                exhausts(.105,.053)
            else:
                for y in (-.052,.052):
                    for s in sides:
                        x,h,z = s*.052,b.spec['exhaustY']+y,b.tail-.005
                        tube(chrome,(x,h,z-.165),(x,h,z),.049,28)
                        tube(dark,(x,h,z),(x,h,z+.001),.041,28)
        label = {'jesko':'JESKO','jeskoabsolut':'ABSOLUT',
                 'huayra':'HUAYRA','chiron':'CHIRON','f40':'F40'}[self.model]
        b.lettering(label,.043,nickel,lambda u,v:end(u/self.w,.484+v if self.model=='huayra' else .649+v,.034))


def body():
    if b.key=='rx7fd':
        mazda()
        # One exhaust tip to the left of the registration recess.
        x,y = -b.spec['exhaustX'], b.spec['exhaustY']
        z = b.tail-b.spec['exhaustInset']
        tube(nickel,(x,y,z-.125),(x,y,z),.061,32)
        tube(dark,(x,y,z),(x,y,z+.001),.054,32)
    else:
        Exotic().build()
