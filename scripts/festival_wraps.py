"""Festival liveries for the shared 1000 x 300 side and bonnet islands."""
from math import cos, sin, pi
from random import Random

white, black, navy = '#fbfcff','#10121c','#081837'
red, gold, orange, green = '#df101f','#ffcb35','#ff8100','#006747'
silver, cyan, cobalt = '#cad1da','#00c7f4','#0035ab'
yellow, brown, cream = '#ffeb00','#451922','#fff0aa'
# Paint, race number, windshield, strip, wing ends, wing blade and bumper.
entries = {
    'gt3r75': (silver,'92','PORSCHE',white,navy,'PORSCHE','MOTUL'),
    'gt3rtempo': (cobalt,'911','ABSOLUTE RACING',cobalt,cobalt,'Tempo','PIRELLI'),
    'gt3rrex': ('#b2081c','8','CHIJIN REX',black,black,'AO PERFORMANCE','PIRELLI'),
    'm4robo': ('#49b6ff','33','DTM',navy,navy,'RoboMarkets','PIRELLI'),
    'm4helix': (white,'31','BMW M MOTORSPORT',black,black,'GEN M','PIRELLI'),
    'amg711': (white,'711','AMG CUSTOMER RACING',white,red,'POP RACE','PIRELLI'),
    'amgpudding': (cream,'76','TARMAC CARDS',brown,brown,'ixo','PIRELLI'),
    'amgredsuns': (yellow,'77','RedSuns',black,red,'RedSuns','MOTUL'),
    'm720gulf': ('#ff9100','5','McLaren',navy,white,'OPTIMUM','PIRELLI'),
    'hwar': ('#ffe557','63','SQUADRA CORSE',black,black,'ABSOLUTE CORSE','PIRELLI'),
    'f296win': ('#c3c7d0','96','WINHERE',black,red,'WINHERE','PIRELLI'),
}
mirrors = dict(gt3r75=white,gt3rtempo=white,gt3rrex=gold,m4robo='#57bfff',
               amg711=green,amgpudding=brown,amgredsuns=yellow,m720gulf=white,hwar=orange,f296win=red)


def badge(a,x,y,number):
    w = 56 if len(number)==3 else 44
    a.rect(x-2,y-2,w+58,38,black)
    a.rect(x,y,w,34,white)
    a.text(x+w/2,y+16,number,27,black,'narrow')
    a.rect(x+w,y,54,34,'#f18eac')
    a.text(x+w+15,y+16,'73',19,black,'narrow')
    for i in range(5):
        for j in range(4):
            if (i+j)%2==0:
                a.rect(x+w+28+4*i,y+8+4*j,4,4,navy)


def wave(a):
    for offset,color in [(0,white),(13,cyan),(38,'#03a8df'),(54,navy)]:
        rim = [coord for x in range(0,1001,10) for coord in (x,offset+189+33*sin(.0076*x-1.45))]
        a.poly(color,*rim,1000,300,0,300)


def jaws(a,x,y,w,h):
    a.poly(black,x,y,x+w*.5,y+h*.25,x+w,y,x+w*.76,y+h*.7,x+w*.22,y+h,x,y+h*.68)
    for i in range(10):
        u = x+i*w/10
        v = y+sin(pi*(i+.5)/10)*h*.24
        a.poly(white,u+1,v+2,u+.087*w,v+3,u+.046*w,v+h*.36)
    a.line(gold,3,x,y,x+w*.5,y+h*.25,x+w,y)


def pudding(a,x,y,s=1):
    # Rounded ears, tiny beret, short paws and a separate face outline.
    def circle(dx,dy,r,c):
        a.dot(x+s*dx,y+s*dy,r*s,c)
    for dx,dy,r in [(-39,-4,18),(39,-4,18),(0,17,37),(0,-5,37),(-27,36,12),(27,36,12)]:
        circle(dx,dy,r+2,brown)
    for dx,dy,r in [(-39,-4,18),(39,-4,18),(0,17,37),(0,-5,37),(-27,36,12),(27,36,12)]:
        circle(dx,dy,r,'#ffdc64')
    for i in (-1,1):
        circle(i*16,-5,2.25,brown)
        a.line(brown,1.6*s,x,y+4*s,x+4*s*i,y+8*s,x+8*s*i,y+5*s)
    circle(0,2,2.7,brown)
    for i in range(-9,10):
        circle(8+i,-42+i*.18,10-abs(i)*.27,brown)
    circle(11,-53,3,brown)


def seven(a,x,y):
    a.rect(x-46,y-46,92,92,white)
    a.poly(orange,x-31,y-37,x+24,y-37,x+10,y-20,x-31,y-20)
    a.poly(red,x+31,y-37,x+31,y-17,x+10,y+4,x+7,y+37,x-12,y+37,x-8,y,x+9,y-24)
    a.rect(x-38,y-5,76,21,white)
    a.text(x,y+5,'ELEVEN',14,green,'bold')


def crest(a,x,y,s=1):
    for j in range(6):
        th=j*pi/3
        def pt(r,v):
            return x+s*(r*cos(th)-v*sin(th)),y+s*(r*sin(th)+v*cos(th))
        a.poly(white,*pt(8,-6),*pt(28,-9),*pt(34,0),*pt(28,9),*pt(8,6))
        a.line(red,2,*pt(19,0),*pt(36,0))
    a.dot(x,y,s*10,black)


def flank(a,k):
    p,r,l,t,d = a.poly,a.rect,a.line,a.text,a.dot
    base,num = entries[k][:2]
    if k=='gt3r75':
        p('#7c899c',0,220,220,122,392,203,814,98,1000,138,1000,300,0,300)
        l(white,3,0,227,221,128,392,210,814,105,1000,145)
        d(507,174,61,white)
        t(507,174,'75',67,navy,'sport')
        r(326,142,77,75,'#009968')
        t(364,174,num,47,white,'bold')
        t(365,207,'WEC',12,white,'sport')
        t(710,117,'RACEBORN',15,navy,'bold')
        t(504,242,'M A N T H E Y',13,white,'bold')
    elif k=='gt3rtempo':
        wave(a)
        badge(a,358,122,num)
        t(470,183,'Tempo',50,white,'script',1,white)
        l(white,3,392,204,476,208,536,194)
        t(741,100,'ALMOST REAL',13)
    elif k=='gt3rrex':
        rng=Random(8)
        for i in range(54):
            d(rng.randrange(45,990),rng.randrange(105,260),rng.randrange(3,12),'#780615')
        for j in range(3):
            for x in range(505+j*23,736,46):
                d(x,237+j*21,23,gold)
                d(x,237+j*21,20,base)
        jaws(a,10,197,131,61)
        badge(a,333,141,num)
        l(gold,4,448,179,471,164,490,164,527,140,553,139,570,117)
        for i in range(3):
            l(gold,3,469+i*9,166,456+i*9,184,455+i*9,196)
        t(430,239,'CHIJIN REX',21)
        t(731,107,'赤金恐龙',18,gold,'cn')
        l(gold,4,0,158,191,109,345,127,610,92,813,69,1000,109)
    elif k=='m4robo':
        p(navy,0,278,282,185,395,261,510,142,700,106,855,0,1000,0,1000,300,0,300)
        for j,c in enumerate((white,cobalt,'#1679d2')):
            l(c,9,259+j*18,95,357+j*18,244,536+j*18,114,744+j*18,65)
        p('#078be6',374,218,615,113,672,145,514,262,400,262)
        t(523,161,'R',85,white,'sport')
        t(531,212,'RoboMarkets',23,white,'bold',1,navy)
        r(344,139,72,80,white)
        r(344,139,72,17,'#00884d')
        t(380,147,'DEKRA',12)
        t(380,174,'33',38,black,'bold')
        r(344,197,72,20,gold)
        t(380,207,'ADAC',12,black,'bold')
        t(733,93,'RoboMarkets',16)
    elif k=='m4helix':
        p('#a2071d',0,0,530,0,314,130,561,109,291,186,430,235,0,246)
        for i in range(10):
            y=98+i*14
            p([red,gold,white][i%3],0,y+32,261,y,538-i*7,y-27,279,y+18,0,y+50)
        p(gold,242,146,588,114,386,174,543,206,298,220)
        badge(a,349,143,num)
        t(541,162,'Shell',22,red,'bold')
        t(552,190,'HELIX',41,red,'bold')
        t(554,217,'壳牌喜力',17,red,'cn')
        for j in range(4):
            t(650+j*53,120,('动力','喜力','极速','壳牌')[j],13,red,'cn')
            t(650+j*53,136,'HELIX',9,'#d48601','bold')
        r(290,241,473,23,black)
        t(476,252,'M   Motorsport',14)
    elif k=='amg711':
        for j,c in enumerate((green,red,orange)):
            y=222-32*j
            l(c,24 if j else 41,0,y+19,210,y,600,y,714,y-7,1000,y-14)
            l(c,29,567+j*40,164,616+j*40,98,739+j*40,21)
        seven(a,508,178)
        t(766,109,'POP RACE',16,black,'bold')
        t(312,227,'711',18,white,'bold')
    elif k=='amgpudding':
        for i in range(32):
            for j in range(4):
                x=i*32+16*(j%2)
                y=151+23*j-0.056*x
                p(('#ffb240','#ff942b','#ffc36a')[(i+j)%3],x-16,y,x,y-23,x+16,y,x,y+23)
        for x,y in [(352,209),(458,138),(673,155),(853,124)]:
            d(x,y,5,brown)
            for dx,dy in [(-8,-5),(-3,-10),(3,-10),(8,-5)]: d(x+dx,y+dy,2,brown)
        pudding(a,580,178,1.05)
        pudding(a,742,102,.38)
        t(423,176,'TARMAC',26,white,'bold',3,brown)
        t(425,201,'C A R D S',13,gold,'bold',2,brown)
        t(363,130,'76',20,brown,'bold')
        r(0,253,1000,47,brown)
        t(539,245,'P O M P O M P U R I N',10,brown,'bold')
    elif k=='amgredsuns':
        for j in range(4):
            p(black,0,258+j*6,273,207+j*16,403,229+j*9,704+j*56,144-j*18,628+j*48,174-j*14,461,225+j*6,351,247+j*9)
        p(black,248,148,308,171,392,144,316,189)
        r(369,153,121,36,red)
        t(429,171,'MOTUL',26)
        t(565,171,'TARMAC',21,white,'bold',3,black)
        t(562,189,'W O R K S',10,white,'bold',2,black)
        t(728,107,'RedSuns',25,red,'bold')
        t(328,190,'頭文字 D',15,black,'jp')
        t(398,118,'77',20,black,'bold')
    elif k=='m720gulf':
        d(592,208,42,white)
        t(592,210,'5',56,black,'narrow')
        t(449,191,'McLAREN CARS',22,navy,'bold')
        t(482,145,'Bruce McLaren',16,navy,'script')
        badge(a,342,127,num)
        for i in range(4):
            for j in range(4):
                r(679+i*11+j*2,84+j*11,12,12,black if (i+j)%2 else white)
        d(753,106,29,white)
        d(753,106,25,orange)
        r(719,97,69,18,white)
        t(753,106,'Gulf',18,navy,'bold')
    elif k=='hwar':
        p(orange,213,300,434,128,756,0,1000,0,1000,300)
        p('#a9b0bb',0,300,0,236,241,115,357,149,767,54,592,127,386,214,0,273)
        p(white,262,126,352,154,683,88,469,162,305,185)
        p('#dee1e5',0,271,442,237,604,172,1000,152,1000,300,0,300)
        for i in range(6):
            x=620+i*57
            p('#e0461c',x,243,x+27,175,x+71,174,x+50,243)
            l(black,3,x,243,x+27,175)
        l(black,17,462,188,516,140,549,169,578,136)
        l(black,15,485,148,529,185)
        badge(a,324,155,num)
        t(690,98,'Fastron',20,black,'bold')
        t(550,211,'DIGIMON',17,gold,'bold',3,navy)
        t(418,221,'ABSOLUTE CORSE',13,black,'bold')
    elif k=='f296win':
        p(black,0,252,328,124,515,91,575,0,683,0,410,184,271,270)
        p(red,0,233,377,176,565,168,660,94,1000,88,1000,300,0,300)
        l(white,4,0,238,393,184,554,175,666,107,939,98)
        l(red,6,0,208,179,124,337,157,566,79)
        badge(a,379,134,num)
        t(464,213,'WINHERE',32,white,'sport')
        crest(a,601,192,1.31)
        t(756,105,'WINHERE',17,black,'sport')
    else:
        raise KeyError(k)
    for x,y in [(65,248),(911,195)]:
        r(x-28,y-8,56,16,gold)
        t(x,y,'PIRELLI',11,red,'bold')
    for i in range(3):
        r(307+6*i,236,5,11,(red,white,black)[i])


def bonnet(a,k):
    p,r,l,t = a.poly,a.rect,a.line,a.hood_mark
    num,team = entries[k][1],entries[k][5]
    ink = navy
    if k=='gt3r75':
        p(black,99,88,278,53,273,247,99,212)
        r(153,114,108,72,'#00a685')
        t(205,150,'92',48,white,'bold')
        t(120,150,'MOTUL',17)
        t(62,150,'THE BEND',22,navy)
        a.dot(515,150,77,white)
        t(515,150,'75',68,navy,'sport')
        for y in (39,261):
            a.dot(786,y,36,white)
            t(786,y,'75',30,navy)
        return
    if k=='gt3rtempo':
        for s in (-1,1):
            for j,c in enumerate([white,cyan]):
                l(c,17,0,150+s*(74+18*j),164,150+s*(91+18*j),401,150+s*(117+18*j),955,150+s*(102+18*j))
        t(150,150,'Tempo',42,white,'script')
        ink=white
    elif k=='gt3rrex':
        for y in (41,259):
            for i in range(9):
                a.dot(101+i*17,y+11*sin(i),6,'#780615')
            l(gold,3,3,y,111,y+(.27*(150-y)),322,y)
        for y in range(90,224,12):
            p(white,9,y,15,y+10,35,y+4)
        t(138,150,'REX',43,gold,'sport')
        ink=gold
    elif k=='m4robo':
        for i,c in enumerate((navy,cobalt,white)):
            l(c,8,0,133+i*14,245,111+i*14,498,47+i*14,907,114+i*14)
        t(166,150,'R',87,white,'sport')
        t(94,150,'RoboMarkets',20)
        ink=white
    elif k=='m4helix':
        r(0,0,362,300,'#b60816')
        for j in range(21):
            y=15*j
            p([gold,red,white][j%3],249+j%4*22,y,552+(j*47)%228,y,278,y+18)
        t(157,150,'HELIX',40)
        t(203,150,'Shell',23,gold)
        ink=black
    elif k=='amg711':
        for j,c in enumerate((orange,red,green)):
            l(c,22,0,12+28*j,410,12+28*j,802,211+28*j,1000,211+28*j)
        t(143,167,'7',68,red,'bold',white)
        t(136,167,'ELEVEN',14,green,'bold',white)
    elif k=='amgpudding':
        for j in range(28):
            x=j*39
            for y in (12,288):
                p('#f4a139',x-18,y,x,y+18,x+18,y,x,y-18)
        pudding(a,193,150,1.05)
        t(78,150,'TARMAC',24,brown)
        ink=brown
    elif k=='amgredsuns':
        for s in (-1,1):
            p(black,0,150+s*112,190,150+s*55,70,150+s*109,470,150+s*71,195,150+s*121,0,150+s*146)
        t(159,150,'RedSuns',26,red)
        t(208,150,'頭文字 D',19,black,'jp')
        ink=black
    elif k=='m720gulf':
        a.dot(152,150,59,white)
        t(152,150,'5',65,black,'narrow')
        t(67,150,'McLAREN CARS',16,navy)
        a.dot(504,150,63,white)
    elif k=='hwar':
        for s in (-1,1):
            p(orange,72,150+s*150,375,150+s*20,735,150+s*114,1000,150,1000,150+s*150)
            l(black,7,102,150+s*150,270,150+s*66,251,150+s*99,408,150+s*70)
        t(151,150,'Fastron',24,black)
        t(194,150,'DIGIMON',20,gold,'bold',navy)
        ink=black
    elif k=='f296win':
        for s in (-1,1):
            p(red,0,150+s*108,331,150+s*44,703,150+s*134,1000,150+s*51,1000,150+s*150,0,150+s*150)
            l(black,9,0,150+s*99,326,150+s*34,722,150+s*122)
        crest(a,192,150,.92)
        t(110,150,'WINHERE',25,red)
        ink=black
    if k!='m720gulf':
        r(192,36,55,51,white)
        t(220,61,num,24,navy,'narrow')
    t(509,150,num,52,ink,'narrow')
    t(867,150,team,19,ink,'sport')


numbers = {'kitemiami':'3','kitevegas':'30','kitepeach':'6'}


def formula_wing(d,k,font):
    # The stock KITE wordmark stays in the middle of the movable flap.
    bg,side,accent = {
        'kitemiami':('#401064','#fd3baf','#04ecff'),
        'kitevegas':('#0e285f','#066c99','#52f3df'),
        'kitepeach':('#be1059','#ff77a3','#fff2ec'),
    }[k]
    d.rectangle((0,1536,1535,1663),fill=bg)
    for sign in (1,-1):
        def x(t):
            return t if sign==1 else 1535-t
        d.polygon([(x(0),1536),(x(387),1536),(x(286),1663),(x(0),1663)],fill=side)
        for i in (0,39):
            d.polygon([(x(401+i),1536),(x(421+i),1536),(x(321+i),1663),(x(301+i),1663)],fill=accent)
        d.text((x(157),1598),numbers[k],fill=white,anchor='mm',font=font)


def formula(a,k):
    number = numbers[k]
    stops = {
        'kitemiami': ['#21ecf5','#52208b','#00bee6','#180959','#b812d3','#fe699b','#fda329','#4825aa','#ff287f'],
        'kitevegas': ['#1ae8d9','#0868d1','#5bf4eb','#00489d','#152770','#00a9ee','#0aa7b3','#031434','#0589a9'],
        'kitepeach': ['#ff117d','#ff8ab6','#fff4ee','#ffe6f3','#ffa4ca','#ff4a95','#f0116e','#e7005a','#ff68a3']
    }[k]
    colors = [tuple(bytes.fromhex(stop[1:])) for stop in stops]
    top = a.row==2
    # Longitudinal colour ramps follow the engine cover and sidepods.
    for step in range(1536):
        f = step/1536*(len(colors)-1)
        i = int(f)
        color = tuple(round(x+(y-x)*(f-i)) for x,y in zip(colors[i],colors[i+1]))
        x = 1535-step if a.row==1 else step
        a.draw.line((x,0,x,511),color)
    if k=='kitevegas':
        rng=Random(30)
        for i in range(7600):
            a.dot(rng.randrange(1000),rng.randrange(300),rng.choice((.2,.36,.6)),rng.choice(('#78c8ff','#abe8ed','#22619b')))
    bright = '#ffb6df' if k=='kitepeach' else '#67d9eb'
    dark = '#870338' if k=='kitepeach' else '#040932'
    if top:
        for sign in [-1,1]:
            a.line(white,4,0,150+sign*9,341,150+sign*19,582,150+sign*65,925,150+sign*16)
            a.line(bright,5,0,150+sign*13,342,150+sign*23,580,150+sign*73,936,150+sign*24)
        a.hood_mark(185,150,'VISA',14,white,'sport')
        a.hood_mark(273,150,number,23,dark,'bold',white)
        a.hood_mark(953,150,'V I S A',31,white,'sport')
        return
    a.poly(dark,0,300,0,254,406,179,582,222,745,249,1000,181,1000,300)
    a.line(bright,5,0,250,406,173,582,215,743,244,1000,176)
    a.poly(white,73,155,327,107,465,120,398,177,135,190)
    a.line(white,8,480,79,636,92,807,85,922,109)
    a.text(552,189,'VISA',39,white,'sport',.8,dark)
    a.text(319,164,'HUGO',16,red,'bold')
    a.text(701,136,'HONDA',11,white,'bold')
    a.text(683,60,number,24,white,'narrow')
    a.text(955,65,'VISA',13,white,'sport')
    a.text(953,85,number,21,white,'narrow',.9,dark)
    a.text(52,239,'Cash App',10,white,'bold')


def paint(island,key):
    if key.startswith('kite'):
        formula(island,key)
    elif island.row==2:
        bonnet(island,key)
    else:
        flank(island,key)
