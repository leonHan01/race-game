"""Competition bodywork and concept cars. Dimensions in metres about the axle midpoint."""
from math import pi, sin, cos, radians
import bpy
import bmesh
import __main__ as b
from __main__ import (patch, rings, box, lathe, tube, rail, steps, mix, ease, material,
                      black, dark, alloy, nickel, chrome, ruby, led, glass)
from blender_coachwork import Coach, bell, hermite, strip, pod
from blender_sports_cars import SportsCar, panel
from blender_supercars import Supercar
from blender_sports_front import insert, curve, ribbon, running_light, optic, horseshoe
from blender_sports_rear import coupe_trim, housing
from blender_sports_aero import upright
from blender_racers import sides, foil, exhausts
import blender_gt3 as gt3
import blender_m4
import blender_ae86
import blender_gt_grid as grid
import blender_corvette_cx as cx
import blender_showcars as show
import blender_jaguar_sv as jag
import blender_single_seat as solo

yellow = material('Endurance lamps','ffeb22',.1,.17,2.2)
bronze = material('Magnesium','ba8840',.78,.23)
carbon = material('Carbon rim','26282d',.61,.24)
lock_green = material('Centre lock','89d137',.49,.23)
orange = material('Papaya','ff9208',.38,.24)


club_models = ('brz','grsupra','supragt500')
fastbacks = (*club_models,'xkrgt3')
show_models = (*show.models,'mclarenvgt','corvettecx','corvettecxr','jaguarsv')


def wheel(model,axle=None):
    if model=='m4gaha':
        model='m4gt3'
    axle = axle or b.spec
    r,w = axle['radius'],axle['width']/2
    inches = axle.get('rimInches',b.spec.get('rimInches'))
    rim = inches*.0127 if inches else r*(.788 if model in concepts else .729)
    if model=='m4clubsport':
        rim = .263
    if model=='r8lms':
        rim += .012  # outer flange beyond the bead seat
    tread = [(w*x,r-d) for x,d in [(0,0),(.55,0),(.59,.006),(.62,0),(.8,.001),
              (.925,.009),(.975,.022),(1,.04),(1,r-rim),(.81,r-rim+.016)]]
    b.tyre_shell(tread,56)
    if model=='ae86':
        blender_ae86.wheel(rim,w)
        return rim
    if model=='gt3rs':
        from blender_sports_wheels import rs_wheel
        return rs_wheel(axle)
    finish = {'missionx':show.champagne, 'tomahawkr':bronze,
              'z4gt3':nickel, 'bugattivgt':alloy}.get(model,carbon)
    lathe(finish,[(-.8*w,rim-.015),(.91*w,rim-.017),(.98*w,rim-.006),(.95*w,rim+.005),(-.8*w,rim+.005)],56)
    lathe(alloy,[(.25*w,.041),(.26*w,rim*.76),(.34*w,rim*.76),(.34*w,.041)],40)
    count = {'su7ultra':5,'brz':5,'grsupra':5,'tomahawkr':7,
             'bugattivgt':8,'mustanggt3':10,'z4gt3':7}.get(model,10)
    if model=='r8lms':
        count = 5
    if model in grid.styles:
        count = grid.styles[model][6]
    if model=='m4clubsport':
        blender_m4.club_wheel(w,rim,finish)
        count = 0
    elif model=='mclarenvgt':
        solo.wheel(w,rim,orange)
        count = 0
    elif model=='jaguarsv':
        jag.wheel(w,rim)
        count = 0
    elif model in ('corvettecx','corvettecxr'):
        cx.spokes(w,rim,model=='corvettecxr')
        count = 0
    elif model in show.models:
        show.spokes(w,rim,model=='missionx')
        count = 0
    elif model=='grsupra':
        lathe(finish,[(.938*w,rim-.016),(.993*w,rim-.009),(.993*w,rim-.004),(.965*w,rim)],60)
    for j in range(count):
        angle = j*2*pi/count
        def point(t,da,x):
            return (w*x,rim*t*cos(angle+da),rim*t*sin(angle+da))
        if model=='z4gt3':
            # Seven Y-spokes, with a short shared stem at the centre lock.
            for fork in sides:
                rings(finish,[[point(t,a*fork,x) for a,x in
                       ((spread-width,.76),(spread-width*.73,.974),
                        (spread+width*.73,.974),(spread+width,.76))]
                       for t,spread,width in ((.22,.119,.117),(.48,.068,.067),
                                              (.72,.147,.052),(.974,.231,.045))])
            continue
        if model=='r8lms':
            for branch in sides:
                rings(finish,[[point(t,da+branch*spread,x) for da,x in
                             ((-width,.75),(-width*.73,.967),(width*.73,.967),(width,.75))]
                             for t,width,spread in ((.21,.188,.177),(.47,.102,.138),
                                                    (.78,.061,.228),(.983,.067,.319))])
            for sign in sides:
                tube(alloy,point(.199,.24*sign,.92),point(.199,.24*sign,.994),.006,8)
            continue
        if model=='grsupra':
            # The forks share a root, then fan out to meet the bead at two
            # distinct points. Roll the face back into the rim at the tips.
            for fork in sides:
                rows = []
                for t,spread,width,face in ((.242,.16,.166,.936),(.402,.122,.123,.964),
                                            (.594,.162,.094,.991),(.861,.23,.066,.996),
                                            (.97,.272,.085,.961)):
                    a = fork*spread+.078*(t-.242)
                    rows.append([point(t,a+k*width,x) for k,x in
                                 ((-1,.733),(-1,face-.046),(-.69,face),(.45,face),
                                  (1,face-.058),(1,.733))])
                rings(finish,rows)
            continue
        broad = model=='su7ultra'
        for fork in (sides if model=='brz' or count in (7,8,10) else [1]):
            rows = []
            for t,d,spread in [(.15,.123,0),(.49,.06,.016),(.775,.035,.104),(.966,.03,.151)]:
                a = spread*fork+.103*t if model!='brz' else fork*(.061+.115*t)
                width = d+(.024 if model=='brz' else 0)+(.21*t if broad else .026 if count==6 else 0)
                rows.append([point(t,a+u*width,x) for u,x in [(-1,.72),(-.8,.929),(.8,.929),(1,.72)]])
            rings(finish,rows)
        if broad:
            patch(nickel,[[point(t,.09*t+q,.94) for q in (-.04,.033)] for t in [.23,.9]])
    if model=='mustanggt3':
        lathe(nickel,[(.957*w,rim-.008),(1.01*w,rim-.005),(1.012*w,rim+.001),(.968*w,rim+.006)],64)
        lathe(alloy,[(.91*w,.052),(.982*w,.051),(.985*w,.045)],32)
        tube(lock_green,(w,0,0),(w+.006,0,0),.021,6)
    if model not in ('brz','mustanggt3') and (b.lineup[model]['type']=='GT3' or model in ('mclarenvgt',*club_models)):
        gt3.tyre_marks(model,w,r)
    if model=='r8lms':
        lathe(black,[(.961*w,rim-.01),(.994*w,rim-.004),(.994*w,rim+.003),(.944*w,rim+.006)],64)
        lathe(alloy,[(.919*w,.069),(.965*w,.066),(.959*w,.058)],36)
    tube(finish,(.23*w,0,0),(.95*w,0,0),.068,20)
    tube(nickel,(.95*w,0,0),(.99*w,0,0),.04,12)
    tube(black,(.99*w,0,0),(w,0,0),.029,8)
    if model=='r8lms':
        lathe(gt3.rear_trim.vermilion,[(.992*w,.036),(1.005*w,.034),(1.005*w,.03),(.994*w,.029)],28)
    if model in club_models:
        for i in range(5):
            t = 2*pi*i/5
            y,z = .051*cos(t),.051*sin(t)
            tube(nickel,(.946*w,y,z),(.994*w,y,z),.009,6)
    return rim


# Nose centre, nose corner, belt, tail, glass start, roof peak, end of glass,
# end of side window, roof radius in plan. A hatch needs a steep rear return.
profiles = {
    'brz':        (.513,.566,.836,.866,-.874,.288,1.616,.89,.59),
    'supragt500': (.458,.565,.738,.824,-.922,.194,1.643,1.074,.548),
    'grsupra':    (.543,.557,.822,.902,-.834,.305,1.705,1.012,.577),
    'a3sport':    (.674,.744,.934,.992,-.943,.266,1.969,1.538,.713),
    'z4gt3':      (.591,.634,.824,.842,-.535,.51,1.467,1.159,.574),
    'mustanggt3': (.658,.673,.9,.85,-.697,.282,1.933,1.242,.638),
    'senna':      (.423,.535,.77,.792,-1.184,.049,1.212,.769,.504),
    'r8lms':      (.543,.617,.847,.88,-.968,.101,1.726,.627,.661),
    'f296':       (.402,.572,.783,.832,-1.137,-.047,1.278,.505,.534),
    'huracan':    (.459,.517,.818,.882,-1.274,.135,1.692,.765,.586),
    'hevo2':      (.416,.543,.81,.845,-1.359,.094,1.699,.731,.589),
    'bugattivgt': (.566,.64,.781,.842,-1.167,.129,1.515,1.032,.549),
    'tomahawkx':  (.327,.451,.624,.743,-1.301,.034,1.211,.609,.365),
    'tomahawkr':  (.345,.454,.643,.758,-1.269,.069,1.298,.669,.389),
    'valkyrie':   (.348,.544,.681,.748,-.992,.145,1.124,.665,.37),
    'fvision75':  (.427,.536,.708,.789,-1.172,.098,1.392,.725,.411),
    'jaguarsv':   (.517,.641,.778,.79,-1.157,.279,1.947,1.109,.527),
    'corvettecx': (.352,.524,.725,.808,-1.296,.133,1.463,.786,.506),
    'corvettecxr':(.366,.532,.73,.838,-1.296,.133,1.463,.786,.506),
    'missionx':   (.415,.559,.789,.786,-1.009,.123,1.289,.693,.531),
    'mclarenvgt': (.362,.544,.637,.721,-1.312,.041,1.447,.719,.353),
    'fvision':    (.394,.529,.665,.762,-1.117,.091,1.373,.706,.41),
    'z06gt3':     (.477,.596,.786,.905,-1.044,.104,1.473,.911,.592),
    'm720gt3':    (.425,.602,.775,.853,-1.262,.037,1.448,.812,.552),
    'vantagegt3': (.526,.673,.819,.901,-.742,.353,1.604,1.082,.593),
    'bentleygt3': (.662,.718,.898,.91,-.866,.363,1.895,1.215,.645),
    'rcfgt3':     (.621,.684,.894,.932,-.827,.299,1.752,1.138,.639),
}
concepts = {model for model, data in b.lineup.items() if '概念' in data['type'] or model=='valkyrie'}
wings = {
    'brz':(1.176,.271,.842),'supragt500':(1.041,.337,.949),
    # blade height, chord, span / 2
    'amggt3':(1.213,.303,.984),'gt3r':(1.261,.416,.992),
    'huracan':(1.077,.217,.97),'f296':(1.175,.312,1),'r35zero':(1.263,.31,.939),
    'z4gt3':(1.211,.298,.984),'senna':(1.16,.358,.969),'a3sport':(1.371,.281,.883),
    'mustanggt3':(1.222,.407,1.011),'r8lms':(1.144,.409,.991),'m4gt3':(1.333,.309,1.012),
    'hevo2':(1.094,.326,.968),'nismogt3':(1.321,.295,.975),'bugattivgt':(1.108,.346,1.031),
    'z06gt3':(1.117,.354,.991),'rcfgt3':(1.176,.333,.987),
    'bentleygt3':(1.248,.362,1.012),
    'm720gt3':(1.073,.374,1.005),'vantagegt3':(1.236,.463,1.09),
    'fvision':(1.053,.341,.861),'fvision75':(1.059,.341,.861),'corvettecxr':(1.039,.334,1.019),
}


profiles.update(grid.profiles)
wings.update(grid.wings)


class Edition(gt3.CompetitionBody):
    profiles = {**SportsCar.profiles, **Supercar.profiles}

    def __init__(self,model):
        super().__init__(model)
        self.model = model
        self.concept = model in concepts
        self.nose,corner,self.belt,self.tail,self.a,peak,self.c,end,self.top_width = profiles[model]
        if model in show_models:
            # Keep the black cabin floor inside the tapered canopy.
            self.cabin_half_width = self.top_width-.063
        self.low = model not in (*grid.touring,'a3sport','rcfgt3','mustanggt3','bentleygt3')
        self.sill = .086 if self.concept else .108
        self.f = -b.nose+.062
        self.arch = b.r+.035
        if model in club_models:
            # Reserve the rolled wheel-arch lip inside the published panel width.
            self.w -= .011
        if model=='mclarenvgt':
            # Reserve clearance for the rolled arch and the carbon rocker.
            self.w -= .015
        if model=='supragt500':
            self.sill = .073
            self.f = -b.nose+.119
        self.single_pane = self.low
        self.side_window = (self.a+.226,end,min(end-.214,peak+.276))
        if model in ('hevo2','huracan'):
            # Keep both the dash and the dark cabin lining inside the A-pillars.
            self.cabin_half_width = self.top_width
            self.dash_width = 2*self.top_width
            self.single_pane = False
            self.side_window = (-1.066 if model=='hevo2' else -.991,end,.199)
            self.post_rake = -.067
        if model in ('z4gt3','m720gt3'):
            self.single_pane = False
            self.post_rake = .097 if model=='z4gt3' else -.034
        if model in show.ferraris:
            self.side_window = (-.773,.673,.35)
            self.dash_width = .766
        self.flare = .044 if not self.low else .139 if self.concept else .086
        self.slope = .018
        h = b.spec['height']-.062
        back = self.c-peak
        front = peak-self.a
        flat = model=='a3sport'
        start = self.line(self.a)-.031
        self.roof = [(self.a,start,.44),(peak-front*.503,h-.057,.329 if flat else .222),
                     (peak-front*.263,h-.011,.072),(peak,h,0),
                     (peak+back*(.681 if flat else .287),h-.016,-.068),
                     (peak+back*(.875 if flat else .669),mix(h,self.tail,.43),-.638 if flat else -.311),
                     (self.c,self.tail-.039,-.93 if model=='a3sport' else -.27)]
        if model=='xkrgt3':
            # XKR side reference, registered on the hubs. Carry the shallow
            # rear rake past the swept glass seal onto the painted hatch.
            self.roof = [(self.a,start,.504),(-.318,1.066,.534),(.012,h-.027,.185),
                         (peak,h,0),(.814,h-.03,-.121),(1.32,1.083,-.251),
                         (self.c,.93,-.26),(2.055,.89,-.228),(2.265,.854,-.057)]
        if model=='rcfgt3':
            # Short boot, continuous roof arc and a lower cowl than the R35.
            self.rail_lift = .023
            self.roof = [(self.a,start,.443),(-.512,1.058,.511),(-.167,1.189,.211),
                         (.258,h,0),(.63,1.184,-.149),(1.144,1.057,-.344),
                         (self.c,self.tail-.031,-.083)]
        if model=='hevo2':
            # Carry the roof down into the louvred engine cover behind the scoop.
            self.rail_lift = .023
            self.roof[4:] = [(.374,h-.014,-.118),(.896,.963,-.266),
                             (self.c,self.tail-.032,-.072)]
        if model=='z4gt3':
            # E89 hardtop. The header rises gradually out of the long bonnet,
            # then the backlight falls steeply to a distinct, level boot.
            self.side_window = (-.321,end,.765)
            self.roof = [(self.a,.793,.492),(-.109,1.01,.457),(.205,h-.026,.174),
                         (peak,h,0),(.769,h-.016,-.166),(1.124,.993,-.527),
                         (self.c,.812,-.324)]
        if model=='mustanggt3':
            self.f = -b.nose+.122
            self.side_window = (-.471,end,.654)
            self.post_rake = .054
            self.roof = [(self.a,.869,.48),(-.33,1.046,.528),(.012,1.182,.207),
                         (peak,h,0),(.713,h-.026,-.114),(1.283,1.036,-.309),
                         (self.c,.826,-.243)]
        if model=='morgangt3':
            # The Aero's screen rises close to the axle midpoint. Carry
            # the shallow roof over the entire door before turning down.
            self.side_window = (.086,1.183,.78)
            self.single_pane = False
            self.roof = [(self.a,.724,.39),(.014,.835,.697),(.32,1.062,.424),
                         (.573,h,0),(.847,h-.023,-.146),(1.197,.99,-.374),(self.c,.738,-.213)]
        if model=='exigegt3':
            # The engine cover is almost level with the back of the roof.
            self.roof = [(self.a,.665,.31),(-.69,.844,.546),(-.33,h-.056,.29),
                         (peak,h,0),(.55,h-.014,-.081),(1.125,.986,-.214),(self.c,.845,-.171)]
            self.side_window = (-.637,end,.278)
            self.single_pane = False
        if model=='vantagegt3':
            self.roof = [(self.a,.777,.388),(-.435,.973,.566),(-.112,h-.063,.272),
                         (peak,h,0),(.695,h-.034,-.164),(1.088,1.063,-.286),(self.c,.875,-.267)]
        if model=='bentleygt3':
            self.side_window = (-.578,1.21,.679)
            self.roof = [(self.a,.851,.39),(-.305,1.136,.391),(.064,1.229,.094),
                         (.372,h,0),(.81,1.223,-.126),(1.38,1.075,-.349),(self.c,.894,-.26)]
        if model=='missionx':
            # Keep the concept's single pane independent of the 911 quarter glass.
            self.quarter_window = (.023,.574,.166)
        if model=='brz':
            # Stretch the A-pillar transition into the header, preserving the
            # crown height. Stations 2 and 4 also locate the two glass seals.
            self.roof = [(self.a,.768,.356),(-.522,.964,.647),(-.11,h-.039,.266),
                         (peak,h,0),(.64,h-.018,-.165),(1.13,1.07,-.37),
                         (1.443,.962,-.31),(1.702,.889,-.232),
                         (1.906,.858,-.063),(2.06,.848,-.092)]
            self.quarter_window = (.033,.478,.097)
            self.single_pane = False
            self.post_rake = .045
            self.side_window = (-.62,end,.289)
            self.wiper_park = .138
        if model=='grsupra':
            # A90 side profile. Hold the crown over the seats, then carry
            # the rear rake past the axle to the swept lower glass seal.
            h -= .0012  # keep the twin crowns at the specified 1299 mm
            self.roof = [(self.a,.765,.36),(-.47,.986,.68),(-.063,h-.034,.237),
                         (peak,h,0),(.688,h-.027,-.178),(.952,1.139,-.341),
                         (1.30,1.004,-.37),(1.562,.916,-.281),(self.c,.881,-.185),
                         (1.864,.866,0),(2.132,.919,0)]
            self.rail_lift = .014
            self.side_window = (-.51,end,.719)
            self.wiper_park = .138
        if model=='supragt500':
            # Extend the screen over the cowl and keep the header and trailing
            # seal on stations 2 and 4, independent of the road A90.
            self.roof = [(self.a,.701,.321),(-.566,.881,.547),(-.159,h-.029,.219),
                         (peak,h,0),(.612,h-.021,-.123),(1.078,.958,-.29),
                         (1.465,.855,-.204),(self.c,.825,-.135),
                         (1.892,.807,.006),(2.157,.818,.041)]
            self.side_window = (-.613,end,.546)
            self.quarter_window = (.048,.474,.099)
            self.wiper_park = .14
        if model=='f296':
            # The 296 has a long, shallow screen and a short, forward roof.
            # Keep the side rail high enough to clear the removable window.
            self.side_window = (-.898,end,.363)
            self.roof = [(self.a,start,.386),(-.719,.921,.432),(-.378,1.063,.332),
                         (peak,h,0),(.344,h-.019,-.103),(.772,.998,-.277),
                         (self.c,self.tail-.025,-.252)]
        if model=='senna':
            self.roof[4:] = [(peak+.294,h-.021,-.129),(self.c-.441,h-.16,-.39),
                             (self.c,self.tail-.021,-.235)]
        if model=='z06gt3':
            # Short side glass, flat roof and the long painted C8 buttress.
            self.side_window = (-.713,.607,.394)
            self.roof = [(self.a,.745,.492),(-.615,1.012,.451),(-.283,1.111,.133),
                         (peak,h,0),(.361,1.114,-.129),(.89,.992,-.255),
                         (self.c,.876,-.166)]
        if model=='m720gt3':
            # The canopy peaks ahead of the axle midpoint. The rear screen
            # drops in one uninterrupted arc between the flying buttresses.
            self.roof = [(self.a,.724,.365),(-.734,.944,.47),(-.362,1.09,.223),
                         (-.092,h,0),(.271,1.104,-.134),(.891,.937,-.286),
                         (self.c,.83,-.136)]
        self.painted_rocker = model in ('z06gt3','m720gt3')
        if model in ('tomahawkx','tomahawkr',*show.ferraris,'mclarenvgt','jaguarsv','valkyrie','corvettecx','corvettecxr'):
            # Tangent canopy instead of the flatter touring-car windscreen header.
            self.roof[1:3] = [(peak-.57*front,mix(start,h,.645),.385),
                              (peak-.278*front,h-.028,.175)]
        wheel_top = max(self.belt-.041,2*b.r+.086)
        self.shoulder = [(self.f,corner,.378),(-b.base,wheel_top,0),
                         (-.431,self.belt-.046,0),(.41,self.belt-.024,.072),
                         (b.base,max(wheel_top+.047,self.tail-.011),0),(self.z,self.tail,-.077)]

        # Door heights at the cowl and latch, with the tangent at the latch.
        # The wheel opening sets a minimum at the axle, not the depth of a
        # trough beside the A-pillar. Keep the low prototype pods independent.
        door_lines = {
            'bentleygt3':(.86,.876,.031), 'senna':(.771,.789,.029),
            'vantagegt3':(.801,.836,.056),
            'supragt500':(.752,.769,.041), 'missionx':(.786,.804,.036),
            'bugattivgt':(.782,.799,.037),
        }
        if model=='f296':
            self.shoulder = [(self.f,corner,.315),(-1.832,.713,.196),(-b.base,.765,0),
                             (-.84,.754,0),(-.15,.769,.029),(.391,.811,.161),
                             (.914,.882,.049),(1.266,.891,0),(1.808,.863,-.093),
                             (self.z,self.tail,-.115)]
        if model=='morgangt3':
            self.shoulder = [(self.f,.668,.462),(-1.764,.695,.074),(-b.base,.739,0),
                             (-.437,.727,-.039),(.216,.713,0),(b.base,.788,0),(self.z,.715,-.223)]
        if model=='exigegt3':
            self.shoulder = [(self.f,.463,.714),(-1.727,.623,.418),(-b.base,.711,0),
                             (-.451,.717,.036),(.409,.758,.058),(b.base,.808,.03),(self.z,.815,.016)]
        if model=='z4gt3':
            self.shoulder = [(self.f,corner,.397),(-1.772,.731,.155),(-b.base,.788,.065),
                             (-.495,.805,.012),(.253,.814,.019),(b.base,.852,0),
                             (1.827,.86,-.014),(self.z,self.tail,-.143)]
        if model in door_lines:
            cowl,latch,slope = door_lines[model]
            self.shoulder[2:4] = [(-.431,cowl,max(0,(cowl-wheel_top)/(b.base-.431))),
                                  (.41,latch,slope)]
        if model=='rcfgt3':
            self.shoulder = [(self.f,corner,.33),(-1.867,.824,.219),(-1.385,.868,.023),
                             (-.691,.851,.015),(.42,.875,.046),(1.299,.947,.02),
                             (1.745,.941,-.061),(self.z,.894,-.127)]
        if model=='hevo2':
            self.shoulder = [(self.f,corner,.453),(-1.859,.725,.23),(-1.299,.789,.009),
                             (-.729,.756,0),(.225,.793,.068),(1.028,.846,.019),
                             (1.373,.844,-.034),(self.z,.805,-.083)]
        if model=='z06gt3':
            self.shoulder = [(self.f,corner,.241),(-1.824,.713,.179),(-b.base,.777,0),
                             (-.86,.771,.012),(-.26,.788,.047),(.37,.837,.126),
                             (.91,.895,.066),(1.366,.909,0),(self.z,self.tail,-.089)]
        if model=='m720gt3':
            self.shoulder = [(self.f,corner,.243),(-1.873,.714,.195),(-b.base,.763,0),
                             (-.788,.759,0),(-.156,.782,.055),(.661,.837,.071),
                             (1.236,.871,0),(1.773,.846,-.072),(self.z,self.tail,.083)]
        # Keep individual wheel pods, but carry the upper door on its own
        # tangent. Do not copy the wheel-arch crest into the window rail.
        if model=='fvision':
            self.shoulder[1:5] = [(-b.base,wheel_top,0),(-.71,.696,-.024),
                                  (.46,.715,.034),(b.base,.789,0)]
            self.side_window = (-.695,.558,.264)
        elif model=='tomahawkx':
            self.shoulder[1:5] = [(-b.base,wheel_top,0),(-.78,.663,-.011),
                                  (.435,.692,.042),(b.base,.785,0)]
        elif model=='corvettecxr':
            self.shoulder[1:5] = [(-b.base,wheel_top,0),(-.737,.724,.009),
                                  (.565,.786,.066),(b.base,.854,0)]
            self.side_window = (-1.014,.652,.347)
        if model=='brz':
            # Keep a rising fender line from the swept headlamp to the cowl.
            # Leave room for the arch return above the loaded front tyre.
            self.shoulder[:3] = [(self.f,corner,.258),(-1.695,.658,.174),
                                 (-b.base,.709,.108),(-.834,.765,.116),(-.431,.798,.045)]

        if model=='mustanggt3':
            self.shoulder = [(self.f,corner,.47),(-1.93,.781,.273),(-1.58,.846,.084),
                             (-1.1,.875,0),(-.65,.873,-.018),(.37,.848,.036),
                             (b.base,.855,-.012),(2.072,.818,0),(self.z,self.tail,.148)]
        if model=='supragt500':
            self.shoulder[:3] = [(self.f,corner,.315),(-1.838,.677,.214),
                                 (-b.base,.757,.046),(-.826,.767,-.018),(-.431,.752,0)]
        if model=='grsupra':
            self.shoulder = [(self.f,corner,.265),(-1.67,.661,.19),(-b.base,.748,.139),
                             (-.804,.794,.088),(-.431,.804,.008),(.218,.806,.02),
                             (.665,.851,.135),(1.17,.89,0),(1.752,.875,-.016),(self.z,self.tail,.08)]

    # Avoid inheriting the donor coupe's model-specific hatch over the new splines.
    def deck(self,z,u,dh=0):
        x,y,w = Coach.deck(self,z,u,dh)
        if self.model in fastbacks and z>1.30:
            # Run the hatch out onto the short deck between the rear haunches.
            # Keep it just under the glass until the swept lower seal.
            edge = self.glass_width(self.c,hermite(self.roof,self.c))
            q = min(1,abs(x)/edge)
            _,seal,end = self.screen(self.c,q)
            rail = seal + hermite(self.roof,w) - hermite(self.roof,end)
            rail -= .0015+.012*ease((end-w)/.15)
            cover = ease((z-1.30)/.31)*ease((1-q)/.18)
            if self.model=='xkrgt3':
                # Leave the parcel shelf below the long transparent backlight.
                cover *= ease((w-end+.36)/.29)
            runout = max(1.886,self.c+.151)
            cover *= 1-ease((z-runout)/(self.z-runout))
            y = mix(y,rail+dh,cover)
        return x,y,w

    def screen(self,z,u,dy=0):
        x,y,w = super().screen(z,u,dy)
        if self.model=='mclarenvgt':
            y -= .042*u*u*(1-u**4)*ease((z-self.a)/.641)*ease((self.c-z)/.555)
        if self.model=='grsupra':
            # Twin crowns over the seats. Fade the centre channel at both seals.
            shape = .0064*bell((abs(u)-.47)/.22)-.014*bell(u/.245)
            y += shape*(1-u**8)*ease((z+.134)/.28)*(1-ease((z-.373)/.18))
        if self.model in fastbacks and z>self.roof[4][0]:
            # The centre of the rear glass projects 151 mm past the pillars.
            # Sample the same curve at the swept position as on the hatch.
            y += hermite(self.roof,w)-hermite(self.roof,z)
        return x,y,w

    def window_band(self,z):
        if self.model=='z06gt3':
            low = .836+.055*z+.029*ease((z-.16)/.32)
            high = self.roof_edge(z)-.034-.046*ease((-.29-z)/.365)
            return min(low,high-.008),high
        if self.model=='m720gt3':
            low = .802+.025*z+.051*ease((z-.147)/.628)
            high = self.roof_edge(z)-.024-.031*ease((-.434-z)/.462)
            return min(low,high-.009),high
        if self.model=='z4gt3':
            # The small fixed pane kicks up into the sail at the trailing edge.
            _,end,_ = self.side_window
            low = .849+.013*z+.043*ease((z-1.041)/(end-1.041))
            high = self.roof_edge(z)-.027-.035*ease((z-1.055)/(end-1.055))
            return min(low,high-.012),high
        if self.model=='f296':
            # A straight sill turns sharply up into the buttress, just aft
            # of the timing number. Keep the trailing corner under the rail.
            tip = ease((z-.234)/.271)
            low = .812+.019*z+.052*tip+.024*ease((-.758-z)/.14)
            high = self.roof_edge(z)-.026-.038*ease((-.43-z)/.468)
            high -= .186*max(0,(z-.339)/.166)**2
            return min(low,high-.012),high
        if self.model=='mustanggt3':
            # Swept A pillar, straight sill and pointed quarter light.
            low = hermite([(-.471,.921,.014),(.657,.939,.016),(1.08,.956,.081),(1.242,1.008,.68)],z)
            high = hermite([(-.471,.94,.64),(-.137,1.121,.388),(.216,1.169,.023),
                            (.643,1.145,-.093),(1.097,1.078,-.265),(1.242,1.023,-.61)],z)
            return low,high
        if self.model in ('hevo2','huracan'):
            # The sill turns up at the mirror triangle, then climbs gently
            # towards the engine cover. The quarter light ends in a wedge.
            start,end,_ = self.side_window
            low = self.belt+.026+.068*z+.063*ease((start+.237-z)/.237)
            low += .048*ease((z-.32)/(end-.32))
            high = self.roof_edge(z)-self.upper_seal-.048*ease((-.4-z)/.51)
            high -= .137*max(0,(z-end+.34)/.34)**2
            return min(low,high-.011),high
        if self.model=='morgangt3':
            # Axle-aligned green GT3 photograph. The lower seal turns up
            # under the fixed pane, with no dip in the roof-side edge.
            low = hermite([(.086,.794,-.13),(.174,.789,.021),(.77,.817,.061),
                           (1.004,.842,.194),(1.146,.891,.58),(1.183,.926,1.51)],z)
            high = hermite([(.086,.801,.85),(.286,.995,.765),(.458,1.081,.194),
                            (.584,1.096,0),(.874,1.066,-.202),(1.135,.974,-.429),
                            (1.183,.933,-1.44)],z)
            return low,high
        if self.model=='exigegt3':
            start,end,_ = self.side_window
            # Finish the quarter light in a raked point below the roof rail.
            t = max(0,1-(end-z)/.44)
            low = self.line(z)+(.018+.024*z)
            high = self.roof_edge(z)-self.upper_seal
            low += .031*ease((start+.105-z)/.105)
            low += .086*t*t
            high -= .122*t*t
            low = min(high-.02,low)
            return mix(low,high-.009,t**7),high
        if self.model not in show.ferraris:
            return super().window_band(z)
        # The Monaco show car has a kink at the base of the side glass
        # and a short diagonal trailing edge above the rising shoulder.
        start,end,_ = self.side_window
        roof = hermite(self.roof,z)
        sill = self.line(z)+.047+.057*ease((-z-.204)/.479)+.019*ease((z-.273)/.194)
        high = roof-.034-.027*ease((z-.58)/.093)
        low = min(sill,high-.014)
        return mix(low,high-.009,ease((z-end+.213)/.213)),high

    def glass_width(self,z,h):
        k = max(0,min(1,(h-self.line(z))/(b.spec['height']-self.line(z))))
        if self.model=='morgangt3':
            # A convex door pane breaks up the reflection of the softbox.
            return (self.top_width+.155*(1-k)+.056*k*(1-k)
                    -.104*ease((z-self.roof[4][0])/(self.c-self.roof[4][0])))
        if self.model=='vantagegt3':
            # The backlight narrows before the raised ducktail.
            return .536+.158*(1-k)-.144*ease((z-.399)/1.19)-.091*ease((-z-.22)/.57)
        if self.model=='mclarenvgt':
            # Narrow the upper edge of the wraparound canopy.
            return .451-.182*k*k-.099*ease((-z-.291)/.942)-.139*ease((z-.355)/1.046)
        bow = .046*k*(1-k) if self.model in ('hevo2','rcfgt3') else 0
        return (self.top_width+(.113 if self.concept else .155)*(1-k)+bow
                -.104*ease((z-self.roof[4][0])/(self.c-self.roof[4][0]))
                -.117*ease((-z-.21)/max(.27,-self.a-.2)))

    def width(self,z,t):
        w = Coach.width(self,z,t)
        waist = bell((z-.133)/.698)
        if self.model=='m720gt3':
            # Double skin. Tuck in the centre of the door between the long
            # descending upper blade and the diagonal lower channel.
            span = ease((z+.92)/.41)*ease((.96-z)/.49)
            w += span*(.026*bell((t-.728+.116*z)/.091)
                       -.057*bell((t-.487+.126*z)/.185)
                       +.023*bell((t-.245+.167*z)/.1))
            # Sink the inlet floor into the haunch before the rolled arch.
            w -= .061*bell((z-.774)/.155)*bell((t-.658)/.136)*ease((.954-z)/.102)
        if self.model=='z06gt3':
            w -= .087*bell((z-.357)/.326)*bell((t-.493)/.295)
        if self.model=='f296':
            # Pull the door under the rear haunch. The lower crease rises
            # into the wheel opening, leaving the arch lip and sill intact.
            sweep = ease((z+.794)/1.55)
            w -= .052*bell((z-.416)/.4)*bell((t-.395-.217*sweep)/.211)
            w += .021*bell((z+.054)/.625)*bell((t-.21-.122*sweep)/.091)
        # A curved lower door crease turns up towards the rear wheel. Keep
        # the relief inside the rolled lip and away from the upper shut line.
        if self.model=='grsupra':
            reach = ease((z+.58)/.58)*ease((.844-z)/.246)
            fold = .181+.665*min(1,max(0,(z+.144)/.93))**2
            w += reach*(.014*bell((t-fold)/.081)-.029*bell((t-fold-.133)/.179))
        elif self.model=='brz':
            reach = ease((z+.84)/.45)*ease((.934-z)/.41)
            fold = .184+.167*ease((z+.058)/.791)
            w -= .022*reach*bell((t-fold)/.122)
        inset = {'valkyrie':.216,'mclarenvgt':.191,'fvision':.149,'fvision75':.146,'missionx':.034,'senna':.112,
                 'tomahawkr':.131,'tomahawkx':.144,'corvettecx':.094,'corvettecxr':.1}.get(self.model,.016)
        if self.model=='mclarenvgt':
            w -= .087*bell((z+.387)/.581)*bell((t-.537)/.312)
            w -= .022*ease((.214-t)/.111)
        if self.model in show.ferraris:
            # Tuck the floor beneath the silver bridge before the rear wheel.
            w -= .126*bell((z-.341)/.324)*bell((t-.292)/.214)
        # Fade the duct back into the wheel shoulders, leaving the sill intact.
        # Hold the front flare inside the rolled arch and allow for the
        # projecting carbon rocker below it. Neither includes the mirrors.
        if self.model in club_models:
            w -= .01*ease((self.sill+.101-mix(self.sill,self.fender(z),t))/.056)
            widening = .032
        else:
            widening = .048
        return self.contour(w-inset*waist*bell((t-.49)/.32)+widening*ease((-z-b.base-.2)/.78),z,t)

    def height(self,z):
        cowl = self.line(self.a)
        # Heights are at the panel centre before adding the crown. Match measured
        # bonnet stations without forcing a road-car roof onto a GT3 body.
        hood = {
            'grsupra':[(-1.70,.601,.23),(-1.235,.705,.18),(-1.00,.756,.265)],
            'brz':[(-1.72,.625,.247),(-1.29,.721,.168),(-1.041,.771,.225)],
            'supragt500':[(-1.737,.602,.179),(-1.25,.66,.114)],
            'bentleygt3':[(-1.5,.833,.105)], 'mustanggt3':[(-1.89,.803,.203),(-1.46,.858,.048),(-.97,.897,.02)],
            'senna':[(-1.94,.668,.212)], 'r8lms':[(-1.902,.686,.294),(-1.458,.798,.119)],
            'huracan':[(-1.789,.704,.268)], 'hevo2':[(-1.776,.683,.257)],
            'z4gt3':[(-1.81,.696,.206),(-1.21,.776,.069)], 'rcfgt3':[(-1.465,.831,.098)],
            'vantagegt3':[(-1.45,.738,.131)], 'm720gt3':[(-1.87,.695,.21),(-1.43,.755,.131)],
            'z06gt3':[(-1.52,.716,.165)], 'f296':[(-1.91,.56,.311),(-1.54,.683,.246)]
        }.get(self.model,grid.hoods.get(self.model,[]))
        slope = .304 if self.model=='supragt500' else .398 if self.model in ('brz','grsupra') else .128
        return hermite([(self.f,self.nose,.15 if self.model=='grsupra' else .394),*hood,(self.a,cowl,slope),
                        (self.c,self.tail,0),(self.z,self.tail,-.069)],z)

    def setback(self,d,u,v):
        if d>0:
            if self.model=='mustanggt3':
                # Pull the tail in below the ducktail. The diffuser extends
                # beyond the bumper, with the wing projecting furthest aft.
                return (.203+.096*abs(u)**4+.081*bell((v-.837)/.089)
                        -.042*bell((v-.591)/.124)+.058*ease((.48-v)/.28))
            offset = Coach.setback(self,d,u,v)
            if b.spec.get('gt3'):
                # Recess the diffuser and its mesh behind the rolled exhaust
                # lip, including the high pipes on the 296 and 720S.
                port = b.spec['exhaustY']
                y = mix(self.sill,self.tail,v)
                inset = .039+.053*ease((.54-v)/.24)
                socket = 0 if 'sideExhaust' in b.spec else ease((.226-abs(y-port))/.14)*ease((.94-abs(u))/.262)
                # Blend the two lips into the exhaust pocket without the hard
                # ridge left by a pointwise maximum of intersecting surfaces.
                for lip in (inset,.094*socket):
                    offset = max(offset,lip)+max(0,.032-abs(offset-lip))**2/.128
                return self.tail_return(offset,u,v)
            # Radius the return below the lamp shelf and sink the exhaust
            # surround behind the rolled tips, including high-mounted outlets.
            lip = .05 if self.model in show_models else .023+.011*ease((v-.42)/.27)
            if 'exhaustX' in b.spec and 'sideExhaust' not in b.spec:
                dx = abs(abs(u)*self.width(self.z,v)-b.spec['exhaustX'])
                dy = abs(mix(self.sill,self.tail,v)-b.spec['exhaustY'])
                lip += .051*ease((.19-dx)/.105)*ease((.183-dy)/.104)
            roll = .026 if self.concept else .014 if self.low else .008
            if self.model in club_models:
                lip += .029*(1-u**4)*(1-v**6)
            return (max(lip,offset)+max(0,.021-abs(lip-offset))**2/.084
                    +roll*max(0,(abs(u)-.71)/.29)**3)
        if b.spec.get('gt3'):
            # Radius at the outer headlamp and depth of the turnover into the hood.
            # The upright Ford and Lexus retain a flatter, more vertical front.
            if self.model=='mustanggt3':
                return .149*abs(u)**3+.053*bell((v-.761)/.158)+.087*ease((.45-v)/.41)
            if self.model=='z06gt3':
                # Recess the underside of the pointed nose over the splitter.
                return .222*abs(u)**3+.116*max(0,(v-.62)/.38)**2+.118*ease((.61-v)/.56)
            if self.model=='m720gt3':
                return .266*abs(u)**3+.126*max(0,(v-.62)/.38)**2+.094*ease((.5-v)/.43)
            sweep,turn = grid.styles[self.model][4:6] if self.model in grid.styles else {
                'f296':(.262,.135), 'hevo2':(.207,.092),
                'z4gt3':(.186,.089),
                'bentleygt3':(.158,.081), 'vantagegt3':(.238,.139), 'rcfgt3':(.152,.095)
            }[self.model]
            inset = grid.nose_relief(self.model,abs(u),v) if self.model in grid.styles else 0
            return inset+sweep*abs(u)**3+turn*max(0,(v-.62)/.38)**2+.05*max(0,1-v/.241)**2
        if self.model=='grsupra':
            # Project the centre of the nose between the swept headlamps.
            brow = .054+.033*ease(abs(u)/.56)
            intake = .043*bell((v-.31)/.251)*(.91+.09*cos(10*u))
            return .185*abs(u)**3+brow*max(0,(v-.62)/.38)**2+intake+.04*ease(1-v/.19)
        if self.model=='brz':
            return .185*abs(u)**3+.085*max(0,(v-.62)/.38)**2+.05*max(0,1-v/.241)**2
        rake = .091 if self.model in ('a3sport','mustanggt3') else .243
        return rake*abs(u)**3+.107*max(0,(v-.633)/.367)**2+.05*max(0,1-v/.241)**2

    def crown(self,z,u):
        wing = self.quarter(Coach.crown(self,z,u),z,u)
        x = abs(u)
        if self.model=='grsupra':
            # Form the lip in the continuous deck and bumper surface.
            # Fade the rise laterally into the two outer lamp corners.
            wing += .058*ease((z-1.91)/(self.z-1.91))*(1-x**4)**2
        if self.model in ('hevo2','huracan'):
            # Clear the lower seal between the wheel crest and the mirror.
            wing -= .055*bell((z+.693)/.42)*ease((x-.41)/.23)*(1-x**12)
        if self.model=='morgangt3':
            # Form the valley between the bonnet spine and the independent
            # wheel housings. Both shapes merge before the windscreen.
            wing -= (.052*bell((x-.698)/.052)+.036*bell((x-.234)/.048))*ease((-z-.55)/.479)*(1-x**12)
        if not b.spec.get('gt3'):
            # Run each wheel pod back into the shoulder without disturbing
            # the shared deck seam or the straight centre of a light bar.
            rise = .032 if self.concept else .021 if self.low else .009
            wing += rise*ease((z-b.base+.38)/.63)*bell((x-.785)/.165)*(1-x**12)
        trough = {'mclarenvgt':.104,'missionx':.022,'bugattivgt':.014,'valkyrie':.087,
                  'jaguarsv':.026,'fvision75':.019,'corvettecx':.012,'corvettecxr':.014}.get(
                  self.model,.058 if self.concept else .023 if self.low else 0)
        # Run out the wheel pods before the nose. A steep cross-section there
        # otherwise puts a crease through the headlight and the grille header.
        fade = ease((z-self.f)/(.52 if self.concept else .29))
        return wing+(1-x**12)*fade*ease((-z-.72)/.638)*(
            (.056 if self.concept else .007 if b.spec.get("gt3") else .014)*bell((x-.799)/.149)-trough*bell((x-.314)/.22))

    def arch_liner(self,s,x,y,z):
        if z>0 or (self.model not in show_models and self.model!='morgangt3'):
            return super().arch_liner(s,x,y,z)
        # Dip under the valley between the canopy and the raised wheel pod.
        # Recover the full arch radius before reaching the tyre shoulder.
        inner = b.track-b.spec['width']/2-.016
        def point(d):
            hood = self.deck(z,d/self.width(z,1))[1]
            return s*d,min(y,hood-.023),z
        return [point(d) for d in steps(.491,inner,5)]+[(x,y,z)]

    def interior(self,s):
        if 'driver' not in b.spec:
            return super().interior(s)
        seat = b.spec['driver']
        x = abs(seat['x'])
        if x or s==1:
            z = seat['z']+.214
            box(black,(s*x,seat['y']-.313,z),(.419,.533,.124),.039,-.146)
            pod(black,(s*x,seat['y']-.023,z),(.129,.143,.071),10)

    def wing_mirror(self,s,z):
        if self.model=='morgangt3':
            z -= .113
            for tip in self.side_window[:2]:
                rail(black,[(s*(self.glass_width(tip,h)+.002),h,tip)
                            for h in self.window_band(tip)],.009,7)
        if self.model=='mustanggt3':
            z -= .066
        if self.model in ('morgangt3','exigegt3','vantagegt3','z4gt3'):
            # Small race mirrors mount on the sail panel, inboard of the flares.
            x,y,span = {'morgangt3':(.696,.851,.076),'exigegt3':(.745,.866,.068),
                        'vantagegt3':(.925,.97,.076),'z4gt3':(.91,.908,.081)}[self.model]
            foot = self.glass_width(z,self.line(z))
            tube(black,(s*(foot-.025),self.line(z)-.018,z),(s*x,y-.014,z-.05),.012,8)
            pod(black,(s*x,y,z-.06),(span,.043,.054),12)
            pod(nickel,(s*x,y,z-.026),(.83*span,.032,.023),10)
            layer = gt3.print_layer()
            cap = patch(b.paint,[[(s*(x+span*cos(a)*cos(t)),y+.044*sin(t),z-.06-.055*sin(a)*cos(t))
                                  for a in steps(.12,pi-.12,12)] for t in steps(.01,1.52,6)])
            for vertex in cap:
                vertex[layer] = (1518,1600,1)
        elif self.model=='missionx':
            # Short camera stalks sit level with the lower edge of the windscreen.
            tube(black,(s*.493,.873,z),(s*.745,.927,z-.046),.011,7)
            pod(black,(s*.769,.929,z-.051),(.067,.022,.04),10)
            pod(show.champagne,(s*.779,.933,z-.036),(.048,.015,.03),9)
        elif self.model=='grsupra':
            # Low swept shell on a short door-mounted pedestal.
            foot = self.side(s,-.388,self.fender(-.388)-.022,.002)
            pod(black,foot,(.031,.042,.068),14)
            tube(black,foot,(s*.934,.889,-.321),.029,12)
            pod(black,(s*.934,.909,-.324),(.113,.063,.084),22)
            pod(nickel,(s*.934,.913,-.273),(.096,.049,.036),18)
            rail(alloy,[(s*(.934+.113*cos(t)),.903,-.324-.084*sin(t))
                        for t in steps(.12,1.97,13)],.004,6)
        elif not self.concept:
            # Place the BRZ mirror foot at the new lower corner of the glass.
            super().wing_mirror(s,z-.148 if self.model=='brz' else z)

    def door(self,s):
        if self.model in grid.profiles:
            return grid.flank(self,s)
        if self.model in club_models:
            from blender_clubsport import brz_door, supra_door
            return brz_door(self,s) if self.model=='brz' else supra_door(self,s)
        start,end,post = self.side_window
        limit = b.base-self.arch-.052
        a = max(-limit,start)
        back = min(limit, post+.038)
        if self.model in ('hevo2','huracan'):
            back = .426  # door latch sits aft of the raked window post
        if self.model=='mustanggt3':
            a = -.695
            # Carbon return under the door and the rear bumper cut-out.
            patch(black,[[(s*x,y,z) for x,y in ((.95,.154),(1.021,.112),(1.022,.084),(.897,.084))]
                         for z in steps(-.975,.975,12)])
            patch(black,[[self.side(s,z,h,d) for h,d in ((.281+.125*t,.003),(.24,.019),(.107,.011),(.09,-.121))]
                         for t in steps(0,1,18) for z in [1.76+.79*t]])
        if not self.concept:
            for z in (a,back):
                if self.model=='z4gt3':
                    # Curve the latch forward at the sill, clear of the rear flare.
                    rail(dark,[self.side(s,z-(.343 if z==back else .042)*(1-t)**2,
                               mix(.238,self.fender(z),t),.003) for t in steps(0,1,12)],.003,4)
                else:
                    rail(dark,[self.side(s,z,y,.003) for y in steps(.211,self.fender(z),12)],.003,4)
            if self.model=='mustanggt3':
                pod(black,self.side(s,.566,.705,.012),(.015,.016,.118),12)
            elif self.model=='z4gt3':
                pod(black,self.side(s,.602,.762,.007),(.012,.018,.092),14)
                pod(nickel,self.side(s,.602,.766,.016),(.008,.011,.071),14)
                # Leave clear paint between the roundel and the GSR chequer strip.
                def disc(t,r,h):
                    return self.side(s,-.503+r*cos(t),.585+r*sin(t),h)
                for mat,outer,inner,d in ((nickel,.046,.041,.008),(black,.041,.026,.01)):
                    patch(mat,[[disc(t,r,d) for t in steps(0,2*pi,28)] for r in (outer,inner)])
                for j in range(4):
                    patch(nickel if j%2 else gt3.roundel_blue,
                          [[disc(t,r,.01) for t in steps(j*pi/2,(j+1)*pi/2,7)] for r in (.026,.0002)])
            elif self.model=='rcfgt3':
                # Flush handle just under the rear edge of the front light.
                pod(black,self.side(s,.456,.831,.009),(.013,.022,.086),12)
                pod(nickel,self.side(s,.457,.836,.017),(.01,.01,.075),12)
            elif self.model in ('a3sport','bentleygt3'):
                pod(black,self.side(s,back-.133,self.fender(back)-.039,.012),(.013,.016,.083),9)
            if self.model=='a3sport':
                pod(black,self.side(s,.865,.868,.012),(.014,.016,.084),9)
                rail(dark,[self.side(s,.906,y,.004) for y in steps(.349,.887,12)],.003,4)
        if self.low:
            def flank(z,t,d):
                return self.side(s,z,mix(self.sill,self.fender(z),t),d)
            if self.model=='f296':
                import blender_f296
                blender_f296.flank(self,s)
            elif self.model in ('z06gt3','m720gt3'):
                gt3.race_flank(self,s)
            elif self.model=='tomahawkx':
                # Recessed inlet with a separate painted upper return.
                path = [(-.655,.35,.37),(-.57,.211,.441),(-.338,.171,.544),
                        (.411,.254,.762),(.667,.421,.839),(.767,.667,.828)]
                insert(flank,path,.026,rim=b.paint,centre=b.paint,cuts=9)
                patch(b.paint,[[flank(z,hi+t,d) for t,d in
                                ((-.012,.028),(.013,.049),(.043,.036),(.088,.002))]
                               for z,lo,hi in path])
                ribbon(carbon,flank,[(z,lo) for z,lo,hi in path],.024,.012)
            elif self.model=='valkyrie':
                # Two steeply raked passages, separated by the lower door shell.
                for path in ([(-.776,.64,.686),(-.611,.22,.698),(-.514,.106,.701),
                              (-.307,.09,.477),(-.173,.083,.103)],
                             [(.092,.701,.722),(.252,.21,.759),(.324,.084,.776),
                              (.683,.083,.821),(.821,.131,.853),(.894,.742,.849)]):
                    rows = [tuple(mix(x,y,t) for x,y in zip(a,c))
                            for a,c in zip(path,path[1:]) for t in steps(0,1,5)[:-1]]
                    panel(black,flank,rows+[path[-1]],.025,14)
                ribbon(carbon,flank,[(z,.078) for z in steps(-.618,.788,20)],.023,.022)
                strip(dark,flank,-.852,-.459,.826,.041,.018,tilt=.051)
            elif self.model in ('corvettecx','corvettecxr'):
                cx.flank(flank,self.model=='corvettecxr')
            elif self.model=='jaguarsv':
                jag.flank(flank)
            elif self.model in show.models:
                show.flank(flank,self.model=='missionx')
            elif self.model=='mclarenvgt':
                solo.flank(flank)
            elif self.model=='senna':
                # The lower tinted insert sits forward of the folded carbon scoop.
                pane = [(-.622,.48,.523),(-.524,.347,.566),(-.382,.267,.611),
                        (-.137,.291,.676),(.102,.377,.72),(.242,.529,.742),(.287,.697,.725)]
                insert(flank,pane,.027,rim=black,centre=glass,cuts=9)
                ribbon(alloy,flank,[(z,lo) for z,lo,_ in pane],.031,.007)
                scoop = [(-.38,.153,.161),(.067,.115,.253),(.315,.119,.497),
                         (.519,.132,.745),(.697,.166,.764),(.834,.327,.652)]
                insert(flank,scoop,.034,cuts=10)
                for t in (.3,.53,.76):
                    ribbon(carbon,flank,[(z,mix(lo,hi,t)) for z,lo,hi in scoop[2:]],.042,.014)
                patch(carbon,[[flank(z,hi+dt,h) for dt,h in
                               [(-.039,.029),(-.012,.069),(.022,.063),(.053,.01)]]
                              for z,lo,hi in scoop])
                ribbon(alloy,flank,curve((-.414,.151),(.177,.14),(.711,.066),(.823,.33),18),.041,.012)
            elif self.model=='hevo2':
                # Long diagonal carbon ramp below a narrow painted waist.
                # Keep the lower inlet ahead of the arch and the upper
                # slot behind the door, clear of the number panel.
                path = [(-.228,.072,.091),(.172,.094,.151),(.462,.151,.353),
                        (.673,.344,.684),(.773,.571,.749),(.821,.719,.763)]
                insert(flank,path,.022,cuts=10)
                ribbon(carbon,flank,[(z,lo) for z,lo,hi in path],.029,.015)
                panel(black,flank,[(.387,.804,.815),(.588,.794,.86),
                                   (.816,.835,.937),(.886,.91,.944)],.014)
                # Scallop leading into the intake above the rear wheel.
                patch(b.paint,[[flank(z,hi+dt,dx) for dt,dx in
                       ((-.018,.002),(0,.029),(.021,.016),(.042,.002))]
                       for z,_,hi in path])
            elif self.model=='huracan':
                # Preserve the painted diagonal blade separating the two side intakes.
                path = [(.177,.136,.154),(.41,.143,.256),(.642,.171,.546),
                        (.768,.308,.726),(.826,.634,.716)]
                insert(flank,path,.023,cuts=9)
                ribbon(carbon,flank,[(z,lo) for z,lo,hi in path],.031,.018)
                panel(black,flank,[(.131,.807,.82),(.476,.751,.859),(.769,.769,.921),
                                   (.918,.856,.939)],.016)
            elif self.model not in ('tomahawkx','tomahawkr','bugattivgt','z4gt3','vantagegt3'):
                panel(black,flank,[(.393,.249,.29),(.608,.328,.783),(.822,.453,.866),
                                  (.851,.646,.802)],.019,4)
            if self.model=='senna':
                panel(black,flank,[(.421,.781,.803),(.648,.717,.927),(.974,.756,.971)],.012,3)
        # The Mustang has a separate rocker box. Keep the inner return
        # inboard of its low oval side pipe, including at full flare.
        if self.model not in ('mustanggt3','f296') and not self.painted_rocker:
            patch(black,[[self.side(s,z,self.sill+y,x) for x,y in [(.009,.074),(.057,.032),(.052,.002)]]
                         for z in steps(-limit,limit,18)])
        if self.model=='mclarenvgt':
            rail(orange,[self.side(s,z,self.sill+.032,.059) for z in steps(-limit,limit,36)],.005,6)

    def nose_trim(self):
        def front(u,v,h=0):
            return self.bumper(-1,u,v,h)
        if self.model in ('z06gt3','m720gt3'):
            gt3.endurance_splitter(self.model,front)
        else:
            self.splitter(front)
        if self.model in grid.profiles:
            return grid.nose(self,front)
        m = self.model
        if m in ('corvettecx','corvettecxr'):
            cx.nose(front,m=='corvettecxr')
            return
        if m=='mclarenvgt':
            solo.nose(self,front,orange)
            return
        if m=='jaguarsv':
            jag.front(self,front)
            return
        if m in show.models:
            show.nose(self,front)
            return
        if m in club_models:
            from blender_clubsport import nose
            nose(self,front)
            return
        if m in gt3.fronts:
            gt3.front(self,front)
            return
        if m=='bugattivgt':
            horseshoe(front)
        elif m=='z4gt3':
            for s in sides:
                def kidney(u,v,h):
                    return front(s*u,v,h)
                insert(kidney,gt3.rounded([(.012,.637,.764),(.035,.566,.846),(.107,.544,.877),
                       (.311,.565,.889),(.428,.616,.882),(.479,.776,.855)],.33),
                       .032,nickel,black,bevel=(.044,.053))
                for x in steps(.052,.423,10):
                    ribbon(alloy,kidney,[(x,.57+.38*x*x),(x+.008,.715),(x+.014,.852)],.039,.005)
        elif m in ('a3sport','mustanggt3'):
            opening = .776 if m=='a3sport' else .579
            insert(front,[(-.626,.313,.495),(-.476,.103,opening),(.476,.103,opening),(.626,.313,.495)],.024)
            for v in steps(.19,opening-.033,7):
                ribbon(alloy,front,[(u,v) for u in steps(-.483,.483,14)],.028,.004)
            if m=='mustanggt3':
                insert(front,[(-.619,.82,.858),(-.49,.601,.9),(.49,.601,.9),(.619,.82,.858)],.026)
                for s in sides:
                    # Recessed auxiliary lenses sit in black cups with a gold rim.
                    x = s*.382
                    strip(black,front,x-.083,x+.083,.738,.105,.032,power=2)
                    strip(bronze,front,x-.061,x+.061,.738,.081,.038,power=2)
                    strip(yellow,front,x-.05,x+.05,.738,.067,.042,power=2)
                    strip(nickel,front,x-.027,x+.027,.77,.006,.044,power=2,n=6)
            else:
                for s in sides:
                    rail(nickel,[front(s*x,v,.036) for x,v in
                                 ((0,.103),(.476,.103),(.626,.313),(.626,.495),(.476,opening),(0,opening))],.008,6)
                for j in range(4):
                    rail(nickel,[front(.071*(j-1.5)+.048*cos(t),opening-.129+.077*sin(t),.043)
                                 for t in steps(0,2*pi,18)],.004,5)
        elif m=='valkyrie':
            # Full-width aero tunnel with sloping pillars and a floating lower blade.
            extent = .91
            lip = .71
            insert(front,[(-extent,.073,.159),(-extent*.764,.028,lip),(-.304,.04,lip+.032),
                          (.304,.04,lip+.032),(extent*.764,.028,lip),(extent,.073,.159)],.025)
            for s in sides:
                ribbon(carbon,front,[(s*(.468+.125*t),mix(lip,.045,t)) for t in steps(0,1,7)],.04,.019)
            for v in (.171,.276,.381):
                ribbon(carbon,front,[(u,v+.075*u*u) for u in steps(-.671,.671,24)],.032,.009)
            ribbon(alloy,front,[(u,.083+.093*u*u) for u in steps(-.805,.805,26)],.036,.008)
        elif m.startswith('tomahawk'):
            outer = .623 if m=='tomahawkx' else .556
            insert(front,[(-outer,.098,.237),(-.281,.073,.561),(0,.093,.397),
                          (.281,.073,.561),(outer,.098,.237)],.026)
            for s in sides:
                x,y,z = front(s*.145,.085,.054)
                upright(x,[(y,z),(y+.142,z+.042),(y+.113,z+.178),(y,z+.133)],.024)
        elif m=='huracan':
            # Tecnica has a triangular outer opening at each end of the radiator.
            insert(front,[(-.889,.059,.14),(-.493,.052,.593),(-.374,.054,.631),
                          (.374,.054,.631),(.493,.052,.593),(.889,.059,.14)],.028)
            for s in sides:
                def scoop(u,v,h):
                    return front(s*u,v,h)
                insert(scoop,[(.529,.626,.659),(.706,.403,.763),(.896,.167,.781),
                              (.968,.064,.536)],.024,cuts=6)
                ribbon(carbon,scoop,[(.518,.598),(.867,.124),(.954,.119)],.036,.017)
                for y in (.164,.268,.372,.476):
                    ribbon(black,scoop,[(u,y) for u in steps(0,.681-.39*y,10)],.033,.013)
        elif m in ('hevo2','senna'):
            insert(front,[(-.945,.04,.621),(-.553,.04,.412),(-.332,.04,.524),
                          (.332,.04,.524),(.553,.04,.412),(.945,.04,.621)],.024)
            for s in sides:
                ribbon(carbon,front,[(s*.689,.538),(s*.543,.071)],.039,.034)
        else:
            insert(front,[(-.697,.326,.389),(-.467,.099,.529),(-.15,.074,.565),(.15,.074,.565),
                          (.467,.099,.529),(.697,.326,.389)],.022,cuts=4)
        for s in sides:
            def lens(u,v,h):
                return front(s*u,v,h)
            def hood(z,u,h):
                return self.deck(self.f+z,s*u,h)
            if m in ('mustanggt3','a3sport','bugattivgt'):
                insert(lens,[(.596,.111,.277),(.686,.067,.531),(.944,.084,.611),(.982,.124,.264)],.021)
                for v in (.18,.274,.368,.462):
                    ribbon(carbon,lens,[(u,v+.046*(u-.69)) for u in steps(.704,.928,6)],.03,.009)
            elif m.startswith('tomahawk'):
                insert(lens,[(.467,.184,.219),(.648,.139,.383),(.854,.437,.582)],.019)
            if m=='z4gt3':
                # Small outboard brake ducts leave a painted bridge below each lamp.
                insert(lens,[(.516,.327,.389),(.617,.194,.413),(.867,.221,.454),
                             (.89,.269,.436)],.017,cuts=6)
                gt3.lattice(lens,.62,.858,.24,.393,.022,10,4)
                insert(lens,[(.469,.672,.707),(.561,.685,.913),(.739,.707,.93),
                             (.898,.766,.987),(.932,.866,.974)],.019,centre=glass)
                # Different diameters for the inner projector and main beam.
                for u,v,r in ((.602,.794,.046),(.773,.841,.057)):
                    optic(lens,u,v,r*.79,.327,.246,.035,18)
                    arc = [(u+r*1.14*cos(a),v+r*1.81*sin(a)) for a in steps(0,2*pi,36)]
                    running_light(lens,arc,.045,.0054)
                ribbon(nickel,lens,curve((.514,.833),(.606,.949),(.774,.896),(.905,.98),18),.033,.005)
                strip(b.amber,lens,.858,.906,.867,.014,.035,tilt=.041,n=6)
            elif m=='hevo2':
                strip(black,lens,.653,.856,.255,.109,.044,power=8)
                for u in (.706,.789):
                    strip(yellow,lens,u-.033,u+.033,.255,.059,.048,power=6,n=8)
                insert(lens,[(.394,.727,.743),(.535,.674,.835),(.81,.718,.973),(.907,.816,.977),(.95,.949,.968)],.021,centre=glass)
                optic(lens,.692,.839,.029,.51,.299,.034)
                ribbon(nickel,lens,curve((.411,.753),(.556,.877),(.755,.862),(.909,.956),13),.031,.006)
                for u,v in ((.486,.719),(.714,.772)):
                    fork = (u+.072,v+.028)
                    running_light(lens,gt3.rounded([(u,v+.057),fork,(u+.126,v+.131)],.11),.042,.006)
                    running_light(lens,[fork,(u+.143,v+.019)],.042,.006)
                # Flared triangular brake duct below the outboard Y.
                insert(lens,[(.421,.402,.413),(.634,.144,.407),(.907,.137,.514),
                             (.958,.213,.32)],.029,centre=dark)
                ribbon(alloy,lens,[(.437,.408),(.65,.151),(.901,.135)],.037,.007)
            elif m=='valkyrie':
                insert(hood,gt3.rounded([(.038,.684,.708),(.118,.651,.828),(.225,.685,.856),
                                         (.339,.769,.842),(.373,.809,.816)]),.019,centre=glass)
                optic(hood,.166,.753,.045,.737,.216,.039,16)
                running_light(hood,curve((.094,.695),(.059,.742),(.087,.816),(.225,.843),11),.032,.008)
            elif m in ('tomahawkx','tomahawkr','huracan'):
                insert(hood,[(.016,.453,.516),(.133,.549,.806),(.314,.687,.869),
                             (.479,.839,.88),(.534,.87,.878)],.015,centre=glass)
                optic(hood,.178,.704,.046,.709,.245,.037)
                if m=='huracan':
                    for u,z in ((.582,.111),(.711,.223)):
                        fork = (z+.042,u+.048)
                        running_light(hood,[(z,u),fork,(z+.166,u+.085)],.04,.008)
                        running_light(hood,[fork,(z+.049,u+.115)],.04,.008)
                    insert(hood,[(.411,.207,.296),(.537,.169,.421),(.824,.123,.531),
                                 (.928,.133,.478)],.012,centre=carbon)
                    ribbon(carbon,lens,[(.889,.919),(.811,.681),(.839,.413),(.932,.199)],.043,.036)
                else:
                    running_light(hood,curve((.053,.532),(.236,.665),(.363,.801),(.446,.845),9),.032,.009)
                    if m.startswith('tomahawk'):
                        ribbon(black,lens,[(.843,.986),(.742,.641),(.594,.439)],.032,.024)
            else:
                if m=='bugattivgt':
                    insert(lens,[(.413,.87,.879),(.526,.726,.891),(.898,.791,.942),(.948,.893,.952)],.022)
                else:
                    insert(lens,[(.48,.749,.82),(.54,.683,.89),(.82,.716,.959),(.944,.856,.947)],.019,centre=glass)
                if m=='mustanggt3':
                    for u in [.598,.714,.83]:
                        v0 = .8+.146*(u-.604)
                        strip(alloy,lens,u-.052,u+.052,v0,.061,.028,power=6,n=8)
                        for i in (-1,1):
                            for v in (v0-.023,v0+.023):
                                strip(yellow,lens,u+.023*i-.015,u+.023*i+.015,v,.016,.037,power=4,n=8)
                        ribbon(nickel,lens,[(u-.042,v0+.048),(u+.042,v0+.059)],.038,.004)
                    strip(black,lens,.672,.899,.36,.079,.034,n=14)
                    for j in range(4):
                        u = .691+j*.049
                        strip(yellow,lens,u,u+.044,.36,.053,.042,n=10)
                elif m=='bugattivgt':
                    for u in (.552,.65,.748,.846):
                        strip(led,lens,u-.043,u+.043,.808+.11*(u-.65),.031,.034,power=4,n=8)
                else:
                    for u in (.613,.763):
                        optic(lens,u,.802+.11*(u-.664),.031,.36,.19,.028,10)
                    guide = curve((.52,.801),(.647,.872),(.784,.887),(.908,.916),10)
                    if m=='a3sport':
                        guide += [(.837,.774),(.764,.763)]
                    running_light(lens,guide,.036,.008)
            if m in ('senna','mustanggt3'):
                # The Mustang has short canards beside the auxiliary lamps.
                heights, rise = ((.269,.321),.142) if m=='mustanggt3' else ((.225,.386),.258)
                for v in heights:
                    patch(black,[[lens(u,v+rise*t,d) for d in (.012,.105*t+.014)]
                                 for t in steps(0,1,8) for u in [.671+t*.312]])

    def undertray(self,back):
        # Side by side channels share the same rolled trailing edge. Keep
        # the fins inboard of the exhausts on the two upright hatchbacks.
        reach = .915 if self.low else .865
        # Mouth height, throat centre, and depth of the twin venturi exits.
        # Keep hatchback valances shallow. The Valkyrie has large open arches.
        kick,centre,lift = {
            'brz':(.237,.41,.065), 'grsupra':(.288,.433,.067), 'supragt500':(.347,.407,.012),
            'a3sport':(.237,.35,.038),
            'huracan':(.322,.32,.086), 'senna':(.368,.45,.139),
            'bugattivgt':(.375,.56,.099), 'jaguarsv':(.36,.623,.163),
            'missionx':(.357,.55,.131), 'valkyrie':(.389,.525,.224),
            'tomahawkx':(.377,.481,.117), 'tomahawkr':(.419,.482,.165),
            'fvision75':(.314,.671,.102), 'fvision':(.374,.541,.206),
            'corvettecx':(.361,.44,.116), 'corvettecxr':(.402,.474,.161),
            'mclarenvgt':(.507,.55,.175),
        }[self.model]
        def top_level(t):
            if self.model=='mclarenvgt':
                return kick-lift*(1-ease((abs(t)-.15)/.145))-.211*ease((abs(t)-.783)/.159)+.058*t*t
            if self.model=='jaguarsv':
                return .214+.244*ease((abs(t)-.151)/.136)-.205*ease((abs(t)-.71)/.181)
            if self.model in show.ferraris:
                return .439-.212*ease((abs(t)-.764)/.096)
            if self.model=='missionx':
                return .246+.182*ease((abs(t)-.207)/.11)-.208*ease((abs(t)-.689)/.19)
            if self.model=='corvettecxr':
                return .269+.201*ease((abs(t)-.067)/.19)+.046*t*t-.109*ease((abs(t)-.886)/.114)
            if self.model=='corvettecx':
                return .411+.084*t*t-.142*ease((abs(t)-.85)/.15)
            if self.model=='supragt500':
                # Flat centre exit steps down at the inner fences. Keep the
                # outer pockets tall right out to the bodywork returns.
                return kick+lift*(1-t*t)-.05*ease((abs(t)-.633)/.074)
            window = min(.33,1-centre)
            arch = max(0,1-((abs(t)-centre)/window)**2)**2
            return kick*(1-.53*t**6)+lift*arch

        def sample(t,level,depth):
            x,y,z = back(t*reach,level,depth)
            return x,y,min(z,b.tail-.005)

        def section(t):
            v = top_level(t)
            x,y,z = sample(t,.055,.013)
            bottom = self.sill-.013+.031*t**4
            # A chord across the exhaust pocket can sink through the body.
            # Sample the same curved fascia at every level of the tunnel.
            wall = [sample(t,mix(.065,v-.022,k),.024) for k in steps(0,1,14)]
            return [(x,bottom,z-.248),(x,bottom,z-.018),(x,bottom+.011,z+.009),
                    (x,bottom+.024,z+.013),*wall,
                    sample(t,v-.008,.031),sample(t,v,.028),sample(t,v+.012,.001)]
        rows = [section(t) for t in steps(-1,1,108)]
        patch(black,rows)
        patch(alloy,[[(x,y,z+.002) for x,y,z in row[-4:-2]] for row in rows])
        if self.model=='mclarenvgt':
            for s in sides:
                rail(orange,[sample(s*t,top_level(t)-.01,.036) for t in steps(.177,.893,44)],.005,6)
        if self.model=='corvettecxr':
            for s in sides:
                rail(cx.gold,[sample(s*t,top_level(t)-.011,.034) for t in steps(.108,.99,52)],.006,6)
        # Recessed inner face, raised return and a bevel at the kick.
        for side in sides:
            tunnel = [side*t for t in steps(centre-.264,centre+.264,38)]
            for mat,levels in [(dark,[(k,.029) for k in steps(.05,.898,12)]),
                               (alloy,((.885,.028),(.911,.032),(.94,.033),(.97,.027)))]:
                patch(mat,[[sample(t,mix(.065,top_level(t)-.022,k),depth)
                            for k,depth in levels] for t in tunnel])
        ribs = (0,centre-.213,centre+.206,.87) if self.concept and centre<.61 else (0,centre-.184,centre+.19)
        if self.model in ('corvettecx','corvettecxr'):
            ribs = (.126,.881) if self.model=='corvettecxr' else (.148,.772)
        if self.model=='supragt500':
            ribs = (0,.161,.356,.654,.844)
        if self.model in show.ferraris:
            ribs = (0,.336,.542,.724)
        if self.model=='missionx':
            ribs = (0,.238,.829)
        if self.model=='mclarenvgt':
            ribs = (0,.193,.85)
        if self.model=='jaguarsv':
            ribs = (0,.174,.823)
        for t in ribs:
            x,h,z = section(t)[2]
            top = section(t)[-4]
            # Stop below the opening even for a pair of low-set pipes.
            y = top[1]-.016
            if 'sideExhaust' not in b.spec and abs(x-b.spec.get('exhaustX',-1))<.105:
                y = min(y,b.spec['exhaustY']-.075)
            tip = b.tail+(.00035 if self.model in club_models else -.001)-.13*t*t
            for s in sides if t else (1,):
                upright(s*x,[(h-.014,z-.307),(h-.017,z-.011),(h,tip-.01),
                        (h+.025,tip),(y,min(top[2]+.014,tip-.005)),(y,top[2]-.113)],.016)

    def lamp_surround(self,back):
        # Sections are in fascia coordinates. A zero start joins the halves
        # across the boot. Detached lamp pods wrap over the rear shoulders.
        m = self.model
        stations = {
            'senna':[(.346,.791,.825),(.452,.74,.83),(.793,.728,.812),(.964,.828,.903)],
            'valkyrie':[(.642,.477,.774),(.697,.421,.883),(.887,.435,.902),
                         (.964,.512,.868),(.988,.614,.743)],
            'bugattivgt':[(0,.736,.852),(.748,.733,.853),(.98,.756,.842)],
            'tomahawkx':[(.354,.633,.673),(.526,.575,.821),(.668,.569,.94),(.976,.876,.928)],
            'tomahawkr':[(.352,.627,.705),(.54,.602,.913),(.743,.613,.96),(.985,.888,.94)],
        }[m]
        for s in sides:
            def face(u,v,h):
                return back(s*u,v,h)
            insert(face,gt3.rounded(stations,.2),.015,centre=glass,cuts=5)
        if m=='bugattivgt':
            b.lettering('EB',.065,nickel,lambda x,y:back(x/self.w,.659+y/(self.tail-self.sill),.028))

    def tail_trim(self):
        def back(u,v,h=0):
            return self.bumper(1,u,v,h)
        m = self.model
        if b.spec.get('gt3'):
            if m in grid.profiles:
                return grid.tail(self,back)
            gt3.apron(m,back)
        else:
            self.undertray(back)
        if m in ('corvettecx','corvettecxr'):
            cx.tail(self,back,m=='corvettecxr')
            if m=='corvettecxr':
                exhausts(radius=.052,rim_finish=black)
            return
        if m=='mclarenvgt':
            solo.tail(self,back,orange)
            return
        if m=='jaguarsv':
            jag.rear(self,back)
            return
        if m in show.models:
            show.tail(self,back)
            return
        if m in club_models:
            from blender_clubsport import tail
            tail(self,back)
            if 'sideExhaust' not in b.spec:
                exhausts(radius=.061)
            return
        if self.concept or m=='senna':
            self.lamp_surround(back)
            if m=='valkyrie':
                for s in sides:
                    def grille(u,v,h):
                        return back(s*u,v,h)
                    panel(dark,grille,[(u,.506-.24*u*u,.847-.19*u*u)
                                       for u in steps(0,.706,22)],.014,10)
                    ribbon(carbon,grille,[(u,.878-.224*u*u) for u in steps(0,.723,16)],.022,.022)
        elif m=='a3sport':
            # A recessed plate panel and the loading ledge under the hatch.
            strip(black,back,-.273,.273,.46,.099,.016,n=24)
            strip(alloy,back,-.253,.253,.46,.079,.022,n=22)
            b.lettering('A 3',.087,black,
                        lambda x,y:back(x/self.w,.46+y/(self.tail-self.sill),.028))
            ribbon(black,back,[(u,.324+.226*ease((abs(u)-.47)/.213))
                               for u in steps(-.683,.683,56)],.007,.004)
        for s in sides:
            def lamp(u,v,h):
                return back(s*u,v,h)
            if gt3.tail(m,lamp):
                continue
            if m=='mustanggt3':
                for u in [.535,.666,.797]:
                    # Progressively rake the outer pair into the quarter panel.
                    fan = .068*(u-.618)
                    # Fold each tri-bar around a single vertical tangent.
                    bend = (u+.018,.752)
                    path = curve((u+.05+fan,.625),(u+.041,.659),
                                 (u+.018,.721),bend,14)
                    path += curve(bend,(u+.018,.785),(u+.034,.851),
                                  (u+.045-fan,.899),14)[1:]
                    ribbon(black,lamp,path,.024,.065)
                    ribbon(ruby,lamp,path,.033,.05)
                    ribbon(black,lamp,path,.036,.009)
                    for offset in (-.021,.021):
                        gt3.light_pipe(lamp,[(x+offset,y) for x,y in path],.043,.009,.86)
            elif m=='a3sport':
                housing(lamp,gt3.rounded([(.326,.706,.826),(.467,.637,.853),
                        (.936,.664,.863),(.99,.708,.824)]),cuts=5)
                path = [(.365,.777),(.661,.802),(.935,.811),(.88,.72),(.615,.703)]
                gt3.light_pipe(lamp,gt3.rounded(path,.175),.035,.009,.74)
                for u in steps(.53,.78,6):
                    patch(ruby,[[lamp(u+.023*t+k,.728+.053*t,h)
                                 for k,h in ((-.011,.026),(0,.033),(.011,.027))]
                                for t in steps(0,1,5)])
                strip(nickel,lamp,.412,.518,.735,.009,.031,n=10)
            elif m in ('huracan','hevo2'):
                if m=='hevo2':
                    # EVO2 has one long light guide feeding an outboard fork.
                    insert(lamp,[(.327,.808,.879),(.63,.712,.881),(.832,.622,.858),
                                 (.952,.626,.782)],.03,centre=glass,bevel=(.029,.064))
                    fork = (.774,.763)
                    for path in (curve((.367,.824),(.524,.813),(.692,.799),fork,24),
                                 gt3.rounded([(.87,.818),fork,(.861,.656)],.122)):
                        ribbon(ruby,lamp,path,.036,.02)
                        gt3.light_pipe(lamp,path,.043,.009,.82)
                    continue
                panel(black,lamp,[(0,.328,.858),(.38,.321,.866),(.647,.353,.859),
                                  (.828,.389,.862),(.956,.687,.851)],.016)
                ribbon(b.paint,lamp,[(.517,.674),(.647,.624),(.854,.406),(.936,.368)],.041,.026)
                strip(black,lamp,.194,.963,.763,.125,.024,n=20)
                housing(lamp,gt3.rounded([(.25,.751,.828),(.354,.67,.852),(.882,.678,.856),
                                    (.956,.735,.821)]),.026,glass,4)
                housing(lamp,[(.276,.523,.56),(.362,.486,.623),(.79,.485,.621),
                              (.949,.534,.607)],.017,dark)
                gt3.lattice(lamp,.368,.794,.501,.603,.023,16,3)
                for u in (.313,.522,.731):
                    gt3.light_pipe(lamp,gt3.rounded([(u,.824),(u+.09,.759),(u,.693)],.18),.038,.009)
                    gt3.light_pipe(lamp,[(u+.077,.759),(u+.194,.759)],.039,.008,.87)
            else:
                def bridge(u,v,h):
                    x,y,z = lamp(u,v,h)
                    return x,mix(lamp(0,v,h)[1],y,ease((u-.54)/.38)),z
                if m=='valkyrie':
                    # Nine illuminated cells per side below a separate upper reflector.
                    strip(ruby,lamp,.705,.913,.826,.031,.026,tilt=.014)
                    for u in (.724,.811,.898):
                        for v in (.594,.651,.708):
                            strip(ruby,lamp,u-.036,u+.036,v,.023,.024,n=8)
                            gt3.light_pipe(lamp,[(u-.028,v),(u+.028,v)],.031,.006,.87)
                elif m=='bugattivgt':
                    strip(dark,lamp,.061,.881,.675,.083,.021,n=34)
                    gt3.lattice(lamp,.117,.833,.627,.731,.026,24,4)
                    path = curve((0,.815),(.706,.815),(.881,.821),(.969,.796),44)
                    gt3.light_pipe(bridge,path,.029,.008,1)
                else:
                    gt3.light_pipe(lamp,curve((.336,.805),(.535,.804),(.791,.813),(.955,.873),28),.032,.008)
                    gt3.light_pipe(lamp,[(.643,.75),(.895,.777)],.031,.0055)
        if 'exhaustX' in b.spec and 'sideExhaust' not in b.spec:
            exhausts(radius=.071 if m=='huracan' else .057)
            if m=='huracan':
                # Hexagonal finisher around the round tailpipe.
                for s in sides:
                    x,y,z = s*b.spec['exhaustX'],b.spec['exhaustY'],b.tail-b.spec['exhaustInset']
                    patch(alloy,[[(x+rx*cos(t),y+ry*sin(t),z+dz) for t in steps(0,2*pi,6)]
                                 for rx,ry,dz in ((.112,.1,-.063),(.105,.096,0),(.092,.083,.002))])
            if m=='bugattivgt':
                # The existing boost points are the outer pair of the four tips.
                exhausts(offset=-.14,radius=.057,inset=-.022)
        if self.low and not b.spec.get('gt3'):
            for z in steps(self.c+.04,self.z-.207,5):
                patch(black,[[self.deck(z+d,u,y) for d,y in [(-.026,.006),(.016,.024),(.029,.005)]]
                             for u in steps(-.414,.414,10)])
        if m=='bugattivgt':
            upright(0,[(.828,1.876),(1.115,.354),(1.137,1.991)],.022)
        if m=='hevo2':
            # The snorkel rises above the skin and tapers into the engine cover.
            h = b.spec['height']
            def duct(z,w,top,bottom):
                return [(w*u,h+mix(bottom,top,v),z) for u,v in
                        ((-.96,0),(-1,.69),(-.77,.97),(0,1),(.77,.97),(1,.69),(.96,0))]
            rings(black,[duct(z,w,t,a) for z,w,t,a in
                  ((.042,.138,.058,-.004),(.105,.153,.071,-.02),
                   (.245,.164,.057,-.042),(.51,.175,.01,-.083),(.87,.197,-.088,-.159))])
            patch(carbon,[duct(.04,.139,.059,-.003),duct(.035,.121,.048,.009)])
            patch(dark,[duct(.034,.12,.047,.01),duct(.033,.12,.011,.009)])


class R8LMS(Edition):
    """Short side glass and flat engine cover of the mid-engined Audi."""
    def __init__(self):
        super().__init__('r8lms')
        self.sill = .081
        self.arch = b.r+.024
        self.flare = .063
        self.slope = .009
        self.side_window = (-.761,.627,.473)
        self.roof = [(self.a,.827,.49),(-.562,1.084,.487),(-.267,1.169,.117),
                     (.101,1.181,0),(.567,1.139,-.182),(1.145,.982,-.258),(self.c,.849,-.169)]
        self.shoulder = [(self.f,.612,.282),(-1.945,.714,.305),(-1.564,.816,.144),
                         (-1.252,.837,.014),(-.849,.832,-.006),(.379,.846,.017),
                         (1.344,.883,.035),(1.818,.89,-.017),(self.z,.88,-.075)]

    def window_band(self,z):
        # The trailing edge leans aft over a broad, solid sideblade.
        high = hermite(self.roof,z)-.031-.012*ease((z-.561)/.066)
        low = .888+.007*z+.009*ease((z-.22)/.26)
        return mix(low,high-.012,max(0,(z-.472)/.155)**1.15),high

    def setback(self,d,u,v):
        x = abs(u)
        if d<0:
            return .207*x**3.1+.071*max(0,(v-.71)/.29)**2+.018*ease((.21-v)/.21)
        # Cut back the rear lower corner around the mesh, leaving a hard,
        # nearly level trailing edge above the lamp.
        return (.048+.108*x**3+.047*ease((.59-v)/.24)
                +.074*ease((v-.801)/.199)+.055*x**3*ease((.53-v)/.36))

    def width(self,z,t):
        w = super().width(z,t)
        return w+.029*ease((-z-1.78)/.403)*ease((t-.34)/.42)

    def door(self,s):
        gt3.audi_flank(self,s)

    def splitter(self,face):
        rows = []
        for u in steps(-1,1,44):
            x,_,z = face(u,.036)
            lead = -b.nose+.169*abs(u)**3.45
            rows.append([(x*(1+.048*u*u),h,lead+d) for h,d in
                         ((.066,.339),(.063,.049),(.074,0),(.088,.003),(.108,.074),(.132,.322))])
        rings(black,rows)


def wing(c,model):
    if model=='m4clubsport':
        return blender_m4.club_wing(c)
    if model=='mclarenvgt':
        solo.wing(orange)
        return
    if model=='jaguarsv':
        jag.wing(c)
        return
    if model not in wings:
        return
    height,chord,w = wings[model]
    if b.spec.get('gaha'):
        height,w = 1.283,.961
    start = b.tail-chord-.067
    if model=='corvettecxr':
        cx.rear_wing(height,chord,w,start)
        return
    if model in show.ferraris:
        foil(black,w,height,start,chord,.021,.038)
        for side in sides:
            # The endplate follows the wing chord, with a swept triangular
            # foot that joins the rear haunch ahead of the brake blade.
            upright(side*w,[(c.tail-.058,start-.214),(height-.004,start+.029),
                            (height+.043,b.tail-.039),(height-.037,b.tail-.036),
                            (c.tail+.036,start+.193),(c.tail-.053,start+.127)],.018)
            patch(black,[[(side*u,c.tail+dy,z) for z,dy in
                          ((start-.229,-.031),(start-.06,.042),(start+.129,.006))]
                         for u in steps(w-.154,w+.006,9)])
        return
    if model in club_models:
        from blender_clubsport import wing
        wing(c,w,height,start,chord)
        return
    if not b.spec.get('gt3'):
        foil(black,w,height,start,chord,.039,.038)
    else:
        # The Vantage blade has a steep incidence. Pitch the lettering
        # with its surface, keeping the rear lip at the specified height.
        drop = .069 if b.spec.get('gaha') else .089 if model=='vantagegt3' else 0
        gt3.wing_section(w,height,start,chord,drop)
        # Narrow turned-up edge of the rear wing, following its plan sweep.
        patch(black,[[(w*t,height+dy,start+chord+.038*t*t+dz)
                      for dy,dz in ((.038,-.009),(.064,-.006),(.064,.002),(.035,.003))]
                     for t in steps(-1,1,20)])
        # Keep the top print outboard of the rear banner on wrapped wings.
        def wing_brand(u,v,offset=0):
            t = .205+.758*v
            span = 1.89 if b.spec.get('gaha') else 1.32 if model=='mustanggt3' else .951
            x = offset+.365*(u-.5) if offset else span*(u-.5)
            h = mix(.023,.031,(t-.13)/.26) if t<.39 else mix(.031,.006,(t-.39)/.61)
            return x,height+.039*t+h+.004-drop*(1-t),start+chord*t+.038*(x/w)**2
        if b.spec.get('rearPrint'):
            # Sloped return, printed on the face visible from the chase camera.
            # Keep the full span inside the endplates and the wing height.
            def lip(u,v):
                x = (2*u-1)*(w-.014)
                return x,height+.064-.045*v,start+chord+.038*(x/w)**2+.005+.006*v
            gt3.decal(lip,(1146,1526),36,(520,548))
            patch(black,[[(x,y-.001,z-d) for d in (0,.019)]
                         for x,y,z in (lip(u,1) for u in steps(0,1,36))])
            if b.spec.get('gaha'):
                # One full-width wordmark, read from the nose over the roof.
                gt3.decal(lambda u,v:wing_brand(1-u,1-v),(6,250),40,(1622,1659))
            for s in sides:
                if not b.spec.get('gaha'):
                    gt3.decal(lambda u,v:wing_brand(u,v,s*min(.752,w-.199)),(6,250),10,(1622,1659))
                for t in (.12,.21,.30):
                    x = s*(w-t)
                    z = start+chord+.038*(x/w)**2
                    tube(alloy,(x,height+.029,z+.006),(x,height+.029,z+.013),.005,8)
        else:
            gt3.decal(wing_brand,(6,250),24,(1622,1659))
    for side in sides:
        if model in gt3.wing_fit:
            gt3.wing_fittings(c,model,side,w,height,start,chord)
            continue
        base = c.deck(start-.051,.55)[1]-.076
        if b.spec.get('gt3'):
            gt3.wing_hardware(c,side,w,height,start,chord,False,.518,start-.057)
        upright(side*.518,[(base,start-.154),(base,start+.042),(height+.018,start+.189),
                           (height+.018,start+.12)],.033)
        if b.lineup[model]['type']=='GT3':
            gt3.decal(lambda u,v:(side*(w+.012),height+.064-.11*v,
                      mix(start+.11,b.tail-.067,u if side<0 else 1-u)),(1244,1490),3,(1542,1607))
        if model=='senna':
            upright(side*w,[(height-.06,start+.04),(height+.052,start+.089),
                            (height+.089,b.tail-.014),(height-.134,b.tail-.056),
                            (height-.197,start+.192)],.022,carbon)
            for dz in (.119,.264):
                tube(nickel,(side*w,height+.014,start+dz),
                     (side*(w+.016),height+.014,start+dz),.009,8)
            upright(side*.518,[(base+.03,start-.031),(base+.03,start+.13),
                               (height+.012,start+.246),(height+.012,start+.168)],.024,carbon)
        else:
            upright(side*w,[(height-.081,start+.052),(height+.078,start+.102),
                            (height+.107,b.tail-.014),(height-.069,b.tail-.056)],.019)


def body(model,family):
    # Shared tooling uses the original car's lamp and wheel identifiers.
    if model=='ae86':
        blender_ae86.body()
        bmesh.ops.translate(b.bm,verts=list(b.bm.verts),vec=(0,0,-b.r))
        return
    asset = model
    if asset=='m4gaha':
        model = 'm4gt3'
        b.spec['gaha'] = True
        coat = b.paint.node_tree.nodes['Principled BSDF'].inputs
        coat['Roughness'].default_value = .48
        coat['Coat Weight'].default_value = .27
        coat['Coat Roughness'].default_value = .36
    b.key = family
    try:
        if family=='su7':
            b.nose -= .049  # reserve the splitter projection ahead of the bumper
            b.road_body()
            b.nose += .049
            # The fixed production wing sits clear of the active deck.
            # Both feet start inside the boot skin and meet the blade near
            # its thickest section. Heights here are relative to the hubs.
            blade = 1.125-b.r
            foil(black,.822,blade,2.215,.196,.039,.036)
            for s in sides:
                upright(s*.475,[(.873-b.r,2.128),(.891-b.r,2.292),
                                (blade+.016,2.349),(blade+.006,2.285)],.025)
                upright(s*.816,[(blade-.018,2.248),(blade+.029,2.246),
                                (blade+.066,2.437),(blade+.016,2.433)],.014)
            return
        if model=='r8lms':
            c = R8LMS()
        else:
            c = Edition(model) if model in profiles else gt3.coupe(model)
        c.skin()
        c.greenhouse()
        if model=='senna':
            # Centre ram-air duct tapers down into the rear screen.
            def scoop(z,w,h):
                return [c.screen(z,w*cos(a),h*sin(a)-.004) for a in steps(0,pi,20)]
            patch(carbon,[scoop(*row) for row in [(.168,.215,.058),(.152,.234,.07),
                          (.206,.248,.078),(.347,.229,.081),(.53,.21,.073),
                          (.723,.193,.058),(.917,.152,.038),(1.084,.109,.002)]])
            patch(dark,[scoop(.168,.215,.058),scoop(.219,.193,.038),scoop(.23,.18,.002)])
        c.nose_trim()
        if model in profiles or model=='gt3rs':
            c.tail_trim()
        else:
            def end(u,v,h=0):
                return c.bumper(1,u,v,h)
            c.diffuser(end)
            coupe_trim(c,end)
            if 'sideExhaust' not in b.spec:
                exhausts(radius=.052)
                if family=='m4':
                    exhausts(.119,.052,.023)
            if model=='m4clubsport':
                blender_m4.club_cage(c)
        if 'sideExhaust' in b.spec:
            side_exits(c,model)
        if model=='jaguarsv':
            jag.tail_taper()
        wing(c,model)
        gt3.details(c,model)
        if model=='mustanggt3':
            x,y,z = c.screen(.244,0)
            box(black,(x,y+.009,z),(.081,.038,.081),.012)
            tube(black,(x,y+.02,z),(x,y+.03,z+.001),.004,6)
        if model in ('exigegt3','morgangt3'):
            # Carry the plate, decals and rain light with the bumper skin.
            # Turn the apron up behind the rear tyres. Keep the centre exhaust
            # and the inlet to the wheel well stationary.
            for vertex in b.bm.verts:
                x,back,h = vertex.co
                z = -back
                ramp = ease((z-b.base-.363)/.24)*ease((.65-h)/.478)
                # Keep the central diffuser floor continuous between its ribs.
                outer = ease((abs(x)-.55)/.218)
                if model=='morgangt3':
                    vertex.co.z += .091*ramp*outer
                else:
                    vertex.co.z += .224*ramp*outer
                    vertex.co.y += .143*outer*ease((z-1.59)/.35)*ease((.298-h)/.166)
                    # The Lotus has a rounded chin in place of a squared plinth.
                    vertex.co.y -= .071*ease((-z-1.58)/.41)*ease((h-.119)/.211)
                    vertex.co.x *= 1-.068*ease((-z-1.62)/.36)*ease((h-.096)/.312)
        if model in ('gt3rs','brz','grsupra'):
            from blender_touring_parts import fit
            fit(c,model)
        bmesh.ops.translate(b.bm,verts=list(b.bm.verts),vec=(0,0,-b.r))
    finally:
        b.key = asset


def rocker_screen(c,model,s,lip):
    # Straight carbon boxes between the wheel arches, with stamped openings
    # on the Lexus, mesh on the GT-R and exposed headers on the Mustang.
    length = b.base-c.arch-.046
    x = lip-.015
    height = {'nismogt3':.284,'mustanggt3':.231}.get(model,.274)
    patch(black,[[c.side(s,d,height+.014,.003),(s*(x-.003),height,d),
                  (s*x,height-.012,d),(s*x,.136,d),(s*(x+.003),.121,d),
                  (s*(x-.092),.12,d)] for d in steps(-length,length,26)])
    def flank(d,h,lift):
        return s*(x+lift),h,d
    if model=='rcfgt3':
        for pos in (-.305,.085):
            strip(dark,flank,pos-.161,pos+.161,.205,.052,.003,power=10)
            for d in steps(pos-.127,pos+.127,7):
                patch(alloy,[[flank(d+t,h,r) for t,r in ((-.016,.003),(-.01,.008),(.007,.004))]
                            for h in (.164,.243)])
    elif model=='mustanggt3':
        for j in range(6):
            d = -.798+.075*j+.021*j*j
            w = .034+.014*j
            strip(alloy,lambda u,v,h:flank(u+.58*(v-.163),v,h),
                  d-w,d+w,.163,.032,.005,power=5,n=8)
            for edge in (-1,1):
                ribbon(nickel,flank,[(d-.58*.028+edge*w*.71,.135),
                                     (d+.58*.028+edge*w*.71,.191)],.007,.003)
    else:
        for d in (-.607,-.21,.187):
            strip(dark,flank,d-.163,d+.163,.206,.055,.002,power=8)
            for h in steps(.172,.24,5):
                ribbon(alloy,flank,[(d-.148,h),(d+.148,h)],.005,.002)
            for t in steps(-.132,.132,9):
                ribbon(alloy,flank,[(d+t-.012,.161),(d+t+.012,.251)],.004,.0017)
        strip(alloy,flank,.633,.868,.213,.071,.004,power=8)


def side_exits(c,model):
    # Recess the bore behind an oval rolled tip. The shield turns back
    # onto the actual door section rather than floating above the sill.
    spec = b.spec
    outlet = spec['sideExhaust']
    lip,y,z = spec['exhaustX'],spec['exhaustY'],outlet['z']
    bore = lip-spec['exhaustInset']
    ry,rz = {'xkrgt3':(.05,.073),'slsgt3':(.056,.086),'vipergt3r':(.057,.074),
             'morgangt3':(.054,.069),'amggt3':(.052,.083),'vantagegt3':(.051,.087),'supragt500':(.069,.088),
             'bentleygt3':(.052,.091),'rcfgt3':(.048,.054),'nismogt3':(.051,.054),
             'm4gt3':(.064,.092),'m4clubsport':(.055,.058),'mustanggt3':(.049,.064)}[model]
    for s in (1,) if outlet.get('rightOnly') else sides:
        if model in ('nismogt3','mustanggt3','rcfgt3'):
            rocker_screen(c,model,s,lip)
        def rim(x,r):
            return [(s*x,y+ry*r*sin(a),z+rz*r*cos(a)) for a in steps(0,2*pi,32)]
        outer = [c.side(s,d,h,.004) for _,h,d in rim(lip,1.54)]
        patch(black,[outer,rim(lip-.012,1.32),rim(lip-.009,1.11)])
        patch(nickel,[rim(lip-.009,1.15),rim(lip-.002,1.11),rim(lip,1.05),
                      rim(lip,.994),rim(bore,.97)])
        disc = rim(bore,.974)[:-1]
        b.piece(dark,disc,[range(len(disc)) if s<0 else reversed(range(len(disc)))])


def mark_rear(first):
    # Mark faces before welding. The boot, bumper and quarters share positions,
    # but each needs its own UV at the common edge.
    if b.spec.get('rearPrint'):
        rear = b.bm.faces.layers.int.new('RearPrint')
        for face in list(b.bm.faces)[first:]:
            face[rear] = 1


def unwrap(mesh):
    # Two independent flanks keep the lettering readable from either side.
    # A third island covers the hood, roof and deck, all in axle coordinates.
    uv = mesh.uv_layers.new(name='Livery',do_init=False)
    # Blender's default square per face otherwise splits all unpainted vertices.
    uv.data.foreach_set('uv', [0.]*(2*len(mesh.loops)))
    printed = mesh.attributes.get('Print')
    bonnet = mesh.attributes.get('Bonnet')
    rear = mesh.attributes.get('RearPrint')
    if rear:
        heights = [mesh.vertices[j].co.z for f in mesh.polygons if rear.data[f.index].value for j in f.vertices]
        low,high = min(heights),max(heights)
    for face in mesh.polygons:
        if mesh.materials[face.material_index]!=b.paint:
            continue
        # Keep the complete door on one island, even at horizontal belt creases.
        h = face.center.z+b.r
        outer = abs(face.center.x) > b.spec['bodyWidth']*.34
        top = abs(face.normal.z)>.61 and h>(b.spec['height']*.67 if outer else .34)
        if bonnet and bonnet.data[face.index].value:
            top = True
        if b.key in ('tlxgt','mcgt3') and face.center.y>b.nose-.46 and h<.58:
            # Both liveries change colour vertically at the radiator.
            # Continue the side valance below the lamps on the front plane.
            top = False
        if b.key=='mustanggt3' and -face.center.y>2.06 and h>.78:
            top = True
        elif b.key in ('mustanggt3','m4clubsport') and abs(face.center.x)>.61:
            # Keep the continuous blue shoulder on the same island as the door.
            top = False
        if b.key=='gt3r' and -.5 < -face.center.y < 1.79 and abs(face.center.x)>.592:
            # Carry the side graphics continuously over the shoulder weld.
            top = False
        if b.key=='z06gt3' and .47 < -face.center.y < 1.48 and abs(face.center.x)>.49:
            # Keep the rising yellow/black boundary on one projection all
            # the way from the door to the end of the painted buttress.
            top = False
        right = face.center.x>0
        for i in face.loop_indices:
            index = mesh.loops[i].vertex_index
            if printed:
                px,py,is_print = printed.data[index].vector
                if is_print:
                    uv.data[i].uv = (px/1536,1-py/1664)
                    continue
            x,neg_z,y = mesh.vertices[index].co
            if rear and rear.data[face.index].value:
                # A 384 x 116 panel above the front wheel, with an 8 px bleed.
                px = 200 + 384*x/b.spec['bodyWidth']
                py = 8 + 116*(high-y)/(high-low)
                uv.data[i].uv = (px/1536,1-py/1664)
                continue
            u = max(.001,min(.999,(b.nose-neg_z)/(b.nose+b.tail)))
            v = (y+b.r)/b.spec['height']
            if top:
                v = (.5-x/b.spec['bodyWidth'])
            elif right:
                u = 1-u
            row = 2 if top else int(right)
            uv.data[i].uv = (u,1-(row+1-max(.007,min(.993,v)))*512/1664)
    if rear:
        mesh.attributes.remove(rear)
    if bonnet:
        mesh.attributes.remove(bonnet)
    if printed:
        mesh.attributes.remove(printed)


def gallery():
    from blender_wrap_accents import material_accents
    apply_accents = material_accents()
    b.scene.view_settings.exposure = -.32
    rear_only = '--gt3-rear-only' in b.sys.argv
    chase = rear_only or '--gt3-chase' in b.sys.argv
    front_rear = '--gt3-views' in b.sys.argv
    profile = '--gt3-profile' in b.sys.argv
    views = front_rear or chase or profile
    if views:
        view_dir = b.out if b.draft else b.root/'docs/previews/gt3'
        view_dir.mkdir(exist_ok=True,parents=True)
    for model,rig in b.fleet.items():
        for coll in bpy.data.collections:
            coll.hide_render = coll.name!=model.upper()
        paint = bpy.data.materials['Paint_'+model]
        nodes = paint.node_tree
        tex = nodes.nodes.new('ShaderNodeTexImage')
        nodes.links.new(tex.outputs['Color'], nodes.nodes['Principled BSDF'].inputs['Base Color'])
        spec = b.lineup[model]['spec']
        length = spec['nose']+spec['tail']
        for id in b.lineup[model]['liveries']:
            # Fitted variants use their own GLB in render-festival.py.
            if id in b.lineup[model].get('variantBodies', {}):
                continue
            apply_accents(id)
            tex.image = bpy.data.images.load(str(b.root/'public/editions'/(id+'.webp')))
            if views and (b.specs[model]['gt3'] or model=='gt3rs'):
                entry = b.lineup[model]
                primary = {'amggt3':'amgcamo','m4gt3':'m4gt388','f296':'f296piloti','hevo2':'hgold',
                           'nismogt3':'nismo23','r8lms':'r8sport15'}.get(model,next(iter(entry['liveries'])))
                if profile and id=='f296oro':
                    rig.rotation_euler.z = radians(-90)
                    b.camera.data.type = 'ORTHO'
                    b.render(view_dir/'f296oro-profile.png',1248,432,5.24,.675,0,5)
                if profile and id=='mustanggt3':
                    # Register the axle midpoint in the 688 x 235 side photo.
                    rig.rotation_euler.z = radians(-90)
                    metres_per_pixel = 2*spec['halfBase']/293
                    rig.location.x = (344-328.5)*metres_per_pixel
                    b.camera.data.type = 'ORTHO'
                    # Keep the studio lights and reflections, but export an
                    # alpha silhouette for overlaying the reference photo.
                    studio = [o for o in b.scene.collection.objects if o.type=='MESH' and o.visible_camera]
                    for o in studio:
                        o.visible_camera = False
                    b.scene.render.film_transparent = True
                    b.render(view_dir/(model+'-side.png'),1376,470,688*metres_per_pixel,
                             93.9*metres_per_pixel,0,7,roll=-.01)
                    b.scene.render.film_transparent = False
                    for o in studio:
                        o.visible_camera = True
                    rig.location.x = 0
                if profile and id=='gt3rs':
                    rig.rotation_euler.z = radians(-90)
                    b.camera.data.type = 'ORTHO'
                    b.render(view_dir/'gt3rs-white.png',864,304,5.46,.701,.563/12,6)
                if profile and id in ('gt3rconspit','r8sport15','r8lms'):
                    rig.rotation_euler.z = radians(-90)
                    b.camera.data.type = 'ORTHO'
                    detail = 'r8faw' if id=='r8lms' else id
                    b.render(view_dir/(detail+'-profile.png'),1200,416,5.08,.69,.016,6)
                if id==primary:
                    if profile and model=='gt3rs':
                        # Long-lens side view, framed on the wheel centres of
                        # the reference photograph. Leave the scale sheet intact.
                        rig.rotation_euler.z = radians(-90)
                        rig.location.x = .073
                        b.render(view_dir/(model+'-side.png'),931,339,4.924,.695,.02,6,lens=115)
                        rig.location.x = 0
                    if profile:
                        # Match the orthographic sports gallery for direct
                        # comparisons between the street and race bodies.
                        rig.rotation_euler.z = radians(-90)
                        b.camera.data.type = 'ORTHO'
                        b.render(view_dir/(model+'-profile.png'),864,304,5.46,.701,.563/12,6)
                    width = 348 if b.draft else 600
                    # Keep the published front/back sheets at fixed framing.
                    # Draft quarter views expose seams that sit behind each lens.
                    offset = 39 if b.draft and '--gt3-quarter' in b.sys.argv else 11
                    if chase:
                        # Centred crop of the near follow view. Keep the 3.15 m
                        # gap and eye height from frameVehicleFollow, vary only
                        # framing to inspect the lights at a useful resolution.
                        rig.rotation_euler.z = pi
                        distance = spec['tail']+3.15
                        eye = spec['height']+.12+3.15*.14
                        span = 5.65
                        size = 512 if b.draft else 800
                        b.render(view_dir/(model+'-chase.png'),size,size*5//8,span,.235,
                                 (eye-.235)/distance,4 if b.draft else 6,
                                 lens=distance*b.camera.data.sensor_width/span)
                    views_to_render = [('front',-offset)] if front_rear and not rear_only else []
                    if front_rear or rear_only:
                        views_to_render.append(('rear',180-offset))
                    for title,angle in views_to_render:
                        rig.rotation_euler.z = radians(angle)
                        b.render(view_dir/(model+'-'+title+'.png'),width,width*2//3,5.6 if offset==39 else 4.26,
                                 spec['height']*.495,.149,3 if b.draft else 6,lens=78)
            if views and (b.draft or rear_only):
                bpy.data.images.remove(tex.image)
                continue
            rig.rotation_euler.z = radians(-58)
            b.render(b.out/(id+'.png'),528,254,length*1.182,spec['height']*.475,.136,5,lens=68)
            bpy.data.images.remove(tex.image)

