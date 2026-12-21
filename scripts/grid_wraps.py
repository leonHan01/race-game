"""GT grid liveries. Both side islands read from nose to tail, in 1000×300 units."""
from math import cos, sin, pi
from club_wraps import gradient

white,black,coal,silver = '#fbfbff','#0e1017','#272930','#c1c6ce'
red,navy,blue,yellow = '#e21224','#0b2055','#145ec4','#ffda07'
pink,rose,magenta = '#fc268f','#ed93ac','#db087d'
green,aqua,gold = '#046345','#12beef','#e8ac40'

# Body, timing number, windscreen text, banner, endplate, wing, sponsor.
entries = {
    'gt3rpinky':(pink,'77','PORSCHE',white,'#aa103a','PORSCHE','Mobil 1'),
    'amgbull3':('#112e75','3','AMG   CUSTOMER RACING',black,red,'Red Bull','sparco'),
    'r8azure':('#0966c2','16','Audi Sport',black,blue,'Audi Sport','PIRELLI'),
    'm4blue33':('#0b8be0','33','BMW M MOTORSPORT',black,black,'M  Motorsport','PIRELLI'),
    'vantageamr':('#054d40','007','FANATEC',black,yellow,'CONNAYGHT','PIRELLI'),
    'bentleysilver':(silver,'','BENTLEY',black,green,'BENTLEY','GT'),
    'mustang64':(white,'64','GRAN TURISMO',black,white,'MUSTANG','H&R'),
    'temerario':(rose,'85','LAMBORGHINI',white,black,'UNDEFEATED','PIRELLI'),
    'grgt3':(red,'','GR   GT3',black,coal,'TOYOTA','GR'),
    'nsxgt3':(magenta,'92','HONDA',coal,black,'HONDA','BRIDGESTONE'),
    'kz1r':(silver,'22','SPORT TUNING',red,coal,'ASCARI','GT'),
    'exigegt3':('#fc6214','98','LOTUS',black,black,'LOTUS','GT'),
    'xkrgt3':('#052754','','JAGUAR',black,black,'JAGUAR','R'),
    'c7gt3r':('#434852','','CALLAWAY',black,coal,'CALLAWAY','GT3-R'),
    'scg003c':('#ffd122','','SCG',black,black,'SCG','003C'),
    'venturigt3':('#154e96','10','VENTURI',black,black,'VENTURI','GT'),
    'g55gt3':('#ff5915','','GINETTA',black,black,'GINETTA','G55'),
    'tlxgt':(white,'42','ACURA',navy,black,'ACURA','GT'),
    'atsvr':('#191b21','3','CADILLAC',black,black,'CADILLAC','V'),
    'b6gt3':('#7dd981','','ALPINA',navy,black,'ALPINA','B6'),
    'mcgt3':(red,'33','MASERATI',white,black,'MASERATI','MC'),
    'slsgt3':(white,'','AMG',white,black,'AMG','SLS'),
    'vipergt3r':(silver,'91','SRT',black,'#a31829','SRT','Mobil 1'),
    'rs01':('#ffbf2a','01','RENAULT SPORT',black,black,'RENAULT','R.S.'),
    'f488gt3':(white,'9','FERRARI',red,black,'PACIFIC','YOKOHAMA'),
    'morgangt3':('#303c30','','MORGAN','#ceb785',black,'MORGAN','GT')
}
mirrors=dict(gt3rpinky=red,amgbull3=red,r8azure=yellow,m4blue33=blue,vantageamr=yellow,
             bentleysilver=green,mustang64=white,nsxgt3=magenta,xkrgt3=silver,tlxgt='#ff6815',
             atsvr=blue,b6gt3=navy,slsgt3=white,vipergt3r=red,morgangt3='#26352a')
accents=dict(gt3rpinky=pink,amgbull3=red,r8azure=yellow,m4blue33=blue,vantageamr=yellow,
             bentleysilver=green,mustang64=navy,temerario=rose,nsxgt3=magenta,kz1r=blue,
             exigegt3='#ff601a',xkrgt3=navy,scg003c=yellow,venturigt3=navy,tlxgt='#f65c10',
             b6gt3=navy,mcgt3=gold,slsgt3=silver,vipergt3r=green,rs01=yellow,f488gt3=aqua,morgangt3=gold)


def bull(a,x,y,k,c,border):
    def pts(*xy):
        return [v*k+(x if i%2==0 else y) for i,v in enumerate(xy)]
    shape=pts(-126,-16,-95,-9,-66,-39,-32,-47,2,-26,51,-29,84,-13,88,13,
              111,36,81,32,50,9,22,27,-8,29,-28,52,-63,48,-33,36,-60,17,
              -82,29,-109,20,-93,0)
    a.line(border,6*k,*shape,*shape[:2])
    a.poly(c,*shape)
    a.line(c,6*k,*pts(46,-21,84,-32,96,-18,123,-26,131,-42))
    a.line(c,7*k,*pts(13,16,47,41,83,49))
    a.line(border,3*k,*pts(-106,-16,-77,0,-52,-17))
    a.dot(x-82*k,y+4*k,2.3*k,border)


def portrait(a,x,y,hair,light):
    # Small three-colour portraits with separate highlights, eyes and jacket piping.
    skin='#ffe4d3'
    a.poly(hair,x-18,y-17,x+19,y-19,x+31,y+33,x-28,y+38)
    a.dot(x,y,24,hair)
    a.poly(white,x-23,y+24,x,y+14,x+23,y+24,x+31,y+59,x-31,y+59)
    a.poly(blue,x-24,y+24,x,y+33,x+21,y+24,x+16,y+56,x-16,y+59)
    a.line(aqua,4,x-13,y+21,x+2,y+34,x+16,y+20)
    a.dot(x,y,18,skin)
    for dx in (-7,7):
        a.dot(x+dx,y+3,3.9,navy)
        a.dot(x+dx-1,y+2,1.6,white)
    a.line('#d56367',1.5,x-3,y+10,x,y+11,x+3,y+10)
    a.poly(hair,x-20,y+7,x-22,y-13,x-3,y-20,x+17,y-14,x+20,y+6,x+5,y-9,x-1,y,x-4,y-7)
    a.line(light,3,x-17,y-11,x-8,y-16,x+6,y-17)
    a.poly(white,x+13,y-18,x+23,y-21,x+19,y-13,x+22,y-6,x+11,y-10)


def side(a,m):
    p,l,r,t,d=a.poly,a.line,a.rect,a.text,a.dot
    num=entries[m][1]
    def board(x,y,base=white,ink=black,bar=None,w=71):
        r(x-w/2-2,y-33,w+4,66,white if base!=white else black)
        r(x-w/2,y-31,w,62,base)
        if bar:
            r(x-w/2,y-31,w,12,bar)
            t(x,y-25,'GT   WORLD',8,black if bar in (white,yellow) else white,'bold')
        t(x,y+(5 if bar else 0),num,43 if len(num)<3 else 36,ink,'narrow')
    if m=='gt3rpinky':
        l('#b70051',9,0,195,51,204,106,193,136,176)
        p(black,0,195,53,208,112,192,129,184,99,223,0,236)
        for j in range(8):
            x=j*15
            y=196+10*sin(j*.57)
            p(white,x,y,x+12,y+2,x+7,y+17)
        board(429,176,'#c0183e',white,white)
        l('#7a113d',6,483,178,497,143,511,150,528,130,542,137,567,118,587,131)
        l('#ffd4de',2,483,175,497,140,511,147,528,127,542,134,567,115,587,128)
        for x in (552,586,620):
            d(x,254,17,black)
            d(x,254,14,'#fff8dc')
        t(409,244,'RACING   TEAM',9,black)
    elif m in ('amgbull3','temerario'):
        if m=='amgbull3':
            d(425,178,104,'#ffbc02')
            p(red,0,106,350,70,304,101,94,128)
            p(red,582,0,765,0,921,123,858,117)
            l(red,10,0,263,605,261,763,240)
            t(691,128,'Red Bull',24,red,'bold',2,white)
            bull(a,570,164,.94,red,white)
            board(444,178,white,black,black)
        else:
            p(coal,296,151,465,80,830,42,1000,86,1000,213,717,197,442,256)
            p(black,274,106,398,125,694,100,495,163)
            l(black,7,322,261,695,238,975,128)
            bull(a,504,181,.77,silver,coal)
            t(746,104,'UNDEFEATED',27,silver,'bold')
            for j in range(5):
                l(black,4,112+8*j,146,101+8*j,178)
            l(black,4,95,174,151,148)
            board(381,186,'#bc4b20',white,white)
    elif m=='r8azure':
        p(navy,0,165,253,39,437,151,796,95,625,221,316,248)
        p('#178bdf',0,86,232,149,304,77,628,0,419,116,956,116,821,56,1000,70,1000,0,0,0)
        l(white,2,81,149,300,103,460,146,625,125,704,94,930,65)
        l(white,2,356,254,617,232,741,132,569,163)
        for j in range(3):
            l(yellow,5,0,204+j*20,77,218+j*15,125,204+j*8)
        r(365,143,81,77,yellow)
        board(405,181,white,black,navy,74)
    elif m=='m4blue33':
        gradient(a,[(0,'#087ec8'),(377,'#098dec'),(639,'#0049ad'),(945,navy)])
        p('#139fef',341,254,624,212,759,88,795,100,649,236)
        l(white,2,341,240,631,220,759,104,872,112)
        for x in (473,518):
            p(white,x,213,x+29,213,x+44,193,x+13,193)
        p(white,453,155,442,122,522,116,545,146,521,150,505,130,470,134,477,154)
        board(399,193,white,black,white,60)
        r(368,224,62,9,yellow)
        t(399,228,'ADAC',8,black,'bold')
    elif m=='vantageamr':
        p('#032827',237,217,478,213,842,170,714,259,306,270)
        l(yellow,6,0,249,86,245,126,216)
        l(yellow,5,275,259,697,259)
        l(yellow,2,385,221,529,215)
        t(498,167,'CONNAYGHT',17,yellow)
        t(505,196,'Prodrive',15,yellow)
        board(603,179,white,black,red,72)
    elif m=='bentleysilver':
        l(green,24,0,244,433,244,742,217,1000,205)
        l('#13ad56',4,0,240,433,240,742,213,1000,201)
        l(green,5,39,198,129,118,264,93,404,110)
        l(green,5,684,216,741,133,827,96,965,107)
    elif m=='mustang64':
        l(navy,12,0,206,342,230,672,238)
        l(blue,9,433,96,712,76,1000,125)
        for i in range(36):
            x=235+i*11
            l(navy,2,x,260,x+18,210+i*.85)
        for i in range(4):
            l(blue,5,604+i*12,184,617+i*12,157)
        t(799,107,'MUSTANG',19,navy)
        t(463,245,'FORD PERFORMANCE',10)
        board(427,178,white,black,navy)
    elif m=='grgt3':
        p(coal,284,40,1000,0,1000,235,727,164,574,133,427,85)
        p(black,0,253,295,183,491,266,0,281)
        l(white,3,51,104,416,103,515,127,904,59)
        for j in range(5):
            x,y=363+51*j,211-14*j
            l(white,4,x,y,x+28,y-54,x+109,y-75,x+80,y-21,x,y)
    elif m=='nsxgt3':
        p(coal,0,218,243,207,562,138,731,73,1000,76,1000,300,0,300)
        for c,w in [(white,37),(magenta,26)]:
            l(c,w,512,279,652,178,727,99,663,49)
        l(white,6,0,208,342,187,549,145,561,131,704,96)
        l(magenta,15,0,257,421,254,470,220)
        board(423,192,white,black,black)
    elif m=='kz1r':
        for c,w in [(navy,9),(white,5)]:
            l(c,w,464,130,573,126,549,223,474,224,490,175,464,130)
        p(aqua,467,132,572,128,548,223,521,199,536,154,501,176)
        p('#1999db',476,220,497,174,521,191,514,218)
        board(412,176,red,white,black)
    elif m=='exigegt3':
        board(448,184)
    elif m=='xkrgt3':
        l(white,10,393,155,386,219)
        l(silver,3,326,252,653,235)
        t(517,248,'S P E E D',14)
        for i in range(3):
            l(white,4,664+i*23,163,676+i*23,133,718+i*23,112)
        l(white,5,719,124,675,134,652,173,667,190,690,165,707,166,730,144,774,136)
    elif m=='c7gt3r':
        p(navy,0,284,222,197,475,69,646,80,434,300)
        p(white,369,296,598,35,845,94,569,276)
        p(red,537,270,763,84,1000,67,1000,267,755,175,635,260)
        l(silver,15,318,300,604,33)
    elif m=='scg003c':
        for c,w in [(black,24),(white,8)]:
            l(c,w,65,237,108,134,216,94,340,83)
            l(c,w,945,218,713,231,660,180,688,130,940,92)
        r(353,232,283,37,black)
        p(red,0,188,95,211,29,223,0,215)
        for j in range(6):
            p(white,j*12,193+j*3,j*12+10,195+j*3,j*12+5,207+j*2)
    elif m=='venturigt3':
        board(438,178,white,'#901926')
    elif m=='g55gt3':
        p(coal,252,167,396,131,452,259,338,267)
        for j in range(4):
            r(455+j*63,246,52,9,black)
        l(black,11,869,81,1000,113)
    elif m=='tlxgt':
        gradient(a,[(431,white),(571,navy),(1000,'#11296c')])
        for j in range(32):
            x,y=244+(j*139)%548,87+(j*37)%159
            rad=7+j%6*2
            l('#e55b45' if j%2 else '#4960a0',1,*[v for i in range(21) for v in (x+rad*cos(i*pi/10),y+rad*sin(i*pi/10))])
        t(632,151,'ACURA',52,white,'sport',1,navy)
        t(418,186,num,48,black,'narrow')
        p('#ff581a',0,221,108,204,146,262,0,271)
    elif m=='atsvr':
        for j,c in enumerate((gold,blue,red)):
            x=475+113*j
            p(c,x,253,x+126,99,x+235,91,x+117,249)
        p(coal,310,142,733,154,675,192,318,218)
        t(418,187,num,33,white,'narrow')
    elif m=='b6gt3':
        p(silver,146,90,750,64,970,116,581,154,421,114)
        p(navy,308,255,346,233,596,210,690,156,901,110,962,163,657,239)
    elif m=='mcgt3':
        p(white,0,99,1000,44,1000,132,722,175,529,244,0,248)
        p('#191b23',89,97,467,111,821,87,931,137,771,149,274,181)
        p(red,0,175,457,180,418,276,0,278)
        r(424,220,138,19,red)
        board(394,179,gold,black)
    elif m=='vipergt3r':
        p(red,430,232,572,86,702,66,549,229)
        l(white,9,348,171,765,106)
        d(489,176,57,white)
        board(489,176,green,white)
    elif m=='rs01':
        p(coal,304,110,744,109,664,211,472,230)
        t(661,164,num,40,white,'narrow')
    elif m=='f488gt3':
        for j,c in enumerate((navy,'#6927aa',aqua,blue,white,'#715bbf',aqua)):
            p(c,0,254-j*9,484,219-j*8,916,11+j*15,532,239-j*10)
        l(navy,21,19,264,411,242,602,225,940,46)
        for x,y,h,q in [(474,182,'#c64d65','#faacbd'),(530,159,'#795661','#f5e5db'),(583,174,'#263879',aqua)]:
            portrait(a,x,y,h,q)
        board(401,184,yellow,black,red,58)
        t(655,181,'PACIFIC',21,white,'sport',2,navy)
        t(660,207,'hololive',19,aqua,'bold',1,navy)


def deck(a,m):
    p,l,r,t,d=a.poly,a.line,a.rect,a.text,a.dot
    def stripe(mid,w,c,left=0,right=1000):
        r(left,mid-w/2,right-left,w,c)
    if m=='gt3rpinky':
        r(157,112,72,76,'#c0143e')
        t(193,150,'77',50,white,'narrow')
        for y in (101,199):
            stripe(y,4,white,153,352)
    elif m in ('amgbull3','temerario'):
        if m=='amgbull3':
            d(216,150,52,yellow)
            for s in (-1,1):
                y=150+s*115
                l(red,19,12,y,231,y+s*13,440,y-s*31,842,y+s*5)
            bull(a,208,149,.59,red,white)
            t(119,151,'AMG',27)
            t(288,151,'Red Bull',21,red,'bold',2,white)
        else:
            p(coal,0,105,276,66,496,93,987,60,1000,235,380,207,231,231,0,195)
            bull(a,127,150,.47,silver,coal)
            t(513,150,'85',62,white,'narrow')
    elif m=='r8azure':
        for s in (-1,1):
            p(navy,0,150,278,150+s*143,559,150+s*122,1000,150+s*138,1000,150+s*156,67,150+s*154)
            p('#1d9afb',0,150,230,150+s*94,99,150+s*101)
            l(white,2,0,150,190,150+s*112,551,150+s*109)
            l(yellow,10,143,150+s*81,256,150+s*61)
    elif m=='m4blue33':
        gradient(a,[(0,'#0e97eb'),(413,'#047ada'),(1000,navy)])
        for x in (118,154):
            p(white,x,121,x+23,121,x+15,177,x-9,177)
        p(white,178,114,210,114,200,183,153,183,155,169,185,169)
    elif m=='vantageamr':
        stripe(150,51,yellow)
        for y in (128,138,162,172):
            stripe(y,3,green)
        r(209,116,65,68,white)
        t(241,150,'007',32,black,'narrow')
    elif m=='bentleysilver':
        for s in (-1,1):
            stripe(150+s*5,7,green)
            l(green,4,0,150+s*98,184,150+s*129,365,150+s*112,1000,150+s*126)
    elif m=='mustang64':
        for y in (133,167):
            stripe(y,32,'#133776')
        t(213,150,'FORD',22,white,'bold')
    elif m in ('grgt3','nsxgt3'):
        p(black,0,98,301,49,599,67,813,29,1000,0,1000,300,821,273,540,232,282,255,0,202)
        if m=='nsxgt3':
            for s in (-1,1):
                l(white,14,0,150+s*57,311,150+s*106)
        else:
            for s in (-1,1):
                for j in range(3):
                    l(white,3,102+j*27,150+s*121,136+j*27,150+s*105,141+j*27,150+s*126)
    elif m=='kz1r':
        p(blue,66,133,238,96,207,201,95,181,159,161)
        p(aqua,82,134,232,107,153,160)
        l(white,10,214,133,148,148,172,158,118,169)
    elif m=='xkrgt3':
        stripe(150,11,navy)
        stripe(150,4,red,0,82)
    elif m=='c7gt3r':
        for s in (-1,1):
            l(white,38,0,150+s*48,317,150+s*99,742,150+s*78,1000,150+s*136)
            l(red if s<0 else navy,20,0,150+s*37,317,150+s*91,742,150+s*69,1000,150+s*123)
    elif m=='scg003c':
        stripe(150,72,black)
        stripe(150,47,white)
        stripe(150,6,black)
        for s in (-1,1):
            l(black,12,0,150+s*85,145,150+s*91,314,150+s*134)
            l(white,4,0,150+s*97,145,150+s*101,314,150+s*144)
    elif m=='tlxgt':
        gradient(a,[(403,white),(671,navy),(1000,navy)])
        l('#ff6327',6,274,65,143,97,120,159,152,203,263,231)
        t(586,150,'42',64,white,'narrow')
    elif m=='atsvr':
        for i,c in enumerate((gold,blue,red)):
            p(c,706+i*53,0,747+i*53,0,995+i*53,300,937+i*53,300)
    elif m=='b6gt3':
        stripe(150,197,navy,454,668)
    elif m=='mcgt3':
        stripe(150,213,white)
        for s in (-1,1):
            l(black,21,0,150+s*133,277,150+s*102,719,150+s*133,1000,150+s*126)
        r(429,14,231,270,black)
        stripe(150,42,white,429,660)
        t(558,149,'33',45,black,'narrow')
    elif m=='vipergt3r':
        stripe(150,174,black,361,742)
        for s in (-1,1):
            p(black,117,150+s*33,298,150+s*24,259,150+s*75,129,150+s*48)
            l(red,2,93,150+s*39,242,150+s*83,336,150+s*66)
    elif m=='rs01':
        for s in (-1,1):
            p(coal,7,150+s*87,103,150+s*137,158,150+s*135,51,150+s*91)
    elif m=='f488gt3':
        for s in (-1,1):
            for j,c in enumerate((navy,blue,aqua,'#603594')):
                l(c,8,0,150+s*(28+j*9),228,150+s*(94-j*17),422,150+s*92,730,150+s*(75-j*11),1000,150+s*(137-j*13))
        t(182,150,'PACIFIC',28,aqua,'bold',2,navy)
    elif m=='morgangt3':
        p('#cdb687',0,99,306,86,455,46,625,56,738,110,738,190,625,244,455,254,306,214,0,201)


def rear(a,m):
    number=entries[m][1]
    accent=accents.get(m,red)
    p,l,r=a.poly,a.line,a.rect
    if m=='scg003c':
        for width,ink in ((240,black),(157,white),(20,black)):
            r(500-width/2,0,width,300,ink)
    elif m=='bentleysilver':
        for x in (472,505):
            r(x,0,23,300,green)
        l(green,11,0,214,152,206,246,234,754,234,848,206,1000,214)
    elif m=='nsxgt3':
        r(0,0,1000,300,coal)
        for x,s in ((0,1),(1000,-1)):
            p(magenta,x,0,x+s*241,0,x+s*78,293,x,300)
            l(white,11,x+241*s,0,x+s*78,293)
    elif m=='grgt3':
        r(0,0,1000,300,coal)
        for x,s in ((0,1),(1000,-1)):
            p(red,x,39,x+209*s,300,x,300)
            l(white,6,x,69,x+187*s,300)
    elif m=='c7gt3r':
        for x,s,c in ((0,1,navy),(1000,-1,red)):
            l(white,123,x+s*111,0,x+s*298,300)
            l(c,68,x+s*142,0,x+s*329,300)
    elif m=='mcgt3':
        r(0,0,1000,87,black)
        r(0,86,1000,74,white)
        r(0,264,1000,36,coal)
    elif m=='f488gt3':
        for x,s in ((0,1),(1000,-1)):
            for j,c in enumerate((navy,blue,aqua,'#64359c')):
                l(c,21,x,26+j*41,x+274*s,188+j*22,x+439*s,252+j*8)
    elif m=='atsvr':
        for i,c in enumerate((gold,blue,red)):
            p(c,670+i*53,0,710+i*53,0,1000+i*53,299,954+i*53,299)
    elif m=='b6gt3':
        r(0,0,1000,60,silver)
        l(navy,22,0,180,311,233,733,234,1000,183)
    elif m=='morgangt3':
        r(0,0,1000,24,'#cdb687')
    elif m=='gt3rpinky':
        for x,s in ((0,1),(1000,-1)):
            p('#bd1557',x,177,x+s*201,201,x+s*242,248,x,283)
            l(black,8,x,195,x+s*118,228,x+s*231,226)
    elif m=='temerario':
        p(black,0,30,217,21,314,42,689,42,783,21,1000,30,1000,300,0,300)
        for x,s in ((0,1),(1000,-1)):
            p(rose,x,94,x+s*163,173,x+s*117,287,x,296)
            l(black,10,x,113,x+s*118,188,x+s*71,274)
    elif m=='tlxgt':
        r(0,0,1000,300,navy)
        l('#ff6327',10,0,200,287,235,699,235,1000,191)
        for x in (100,900):
            a.text(x,145,'42',32,white,'narrow')
    elif m=='vipergt3r':
        p(black,81,23,919,23,798,122,202,122)
        for x,s in ((0,1),(1000,-1)):
            p(red,x,107,x+125*s,151,x+178*s,231,x,191)
            l(white,6,x,115,x+139*s,166)
    elif m in ('amgbull3','m4blue33','rs01'):
        for x,s in ((0,1),(1000,-1)):
            p(black,x,0,x+175*s,0,x+305*s,297,x,300)
            l(accent,16,x,237,x+153*s,231,x+249*s,172)
            if number:
                a.text(x+118*s,146,number,34,white,'narrow')


# Earlier garage liveries appearing in the same eight reference panels.
collection = set(entries) | {'m720gt3','hgold','f296piloti','z06gt3','nismo23','rcfgt3'}
# The class board on unnumbered cars has room for a model code.
codes = dict(bentleysilver='GT',grgt3='GR',xkrgt3='XKR',c7gt3r='C7',
             scg003c='003C',g55gt3='G55',b6gt3='B6',slsgt3='SLS',morgangt3='AERO')
endmarks = {'gt3rpinky':'77','amgbull3':'','m720gt3':'','temerario':'',
            'r8azure':'','m4blue33':'','vantageamr':'AMR','z06gt3':'','rcfgt3':'GT',
            'grgt3':'','nsxgt3':'H','bentleysilver':'','kz1r':'ASCARI','exigegt3':'',
            'xkrgt3':'','c7gt3r':'','scg003c':'003C','venturigt3':'','g55gt3':'',
            'tlxgt':'','atsvr':'','mustang64':'Ford','b6gt3':'','mcgt3':'',
            'slsgt3':'','vipergt3r':'SRT','rs01':'','f488gt3':'PIG','morgangt3':''}


def details(a,m):
    p,l,r,t,d=a.poly,a.line,a.rect,a.text,a.dot
    if a.row==2:
        # Thin outlines and secondary pinstripes on the hood and deck.
        for s in (-1,1):
            y=lambda n:150+s*n
            if m=='gt3rpinky':
                l('#be105e',3,17,y(59),117,y(65),249,y(91),373,y(105))
                l('#ffacd2',2,35,y(64),108,y(69),243,y(95))
            elif m=='temerario':
                p(black,0,y(33),101,y(65),228,y(80),78,y(48))
                l('#f5c1c8',3,0,y(71),160,y(83),325,y(107))
            elif m=='amgbull3':
                p(red,0,y(93),79,y(111),203,y(106),103,y(128),0,y(135))
                l(white,2,13,y(92),82,y(109),180,y(105))
                l(blue,4,35,y(74),199,y(87),322,y(77))
            elif m=='r8azure':
                p('#143d84',66,y(32),218,y(92),289,y(44),144,y(53))
                l(white,2,72,y(31),218,y(89),271,y(52))
            elif m=='m4blue33':
                l(aqua,3,132,y(86),309,y(76),465,y(113),812,y(114))
            elif m=='mustang64':
                l(navy,2,0,y(38),997,y(38))
                for j in range(12):
                    x=29+j*13
                    l(blue,2,x,y(112),x+14,y(97))
            elif m=='vantageamr':
                l('#f6ce0d',2,0,y(29),998,y(29))
            elif m=='bentleysilver':
                l('#26b177',2,0,y(12),996,y(12))
            elif m=='grgt3':
                l('#c6c9d1',3,0,y(52),74,y(63),303,y(99),545,y(88))
                p('#292a30',52,y(21),211,y(53),284,y(42),98,y(19))
            elif m=='nsxgt3':
                l('#f347a9',4,19,y(68),303,y(115),469,y(117))
            elif m=='c7gt3r':
                l('#1c2027',3,0,y(70),318,y(121),737,y(101),997,y(149))
            elif m=='f488gt3':
                l(white,3,24,y(64),295,y(45),414,y(87),819,y(86),994,y(103))
                t(105,y(86),'NAC',13,red,'bold',1,white)
            elif m=='m720gt3':
                l('#208ca7',3,26,y(51),178,y(84),294,y(73),423,y(112))
                l('#fe9e41',2,51,y(86),248,y(87),379,y(114))
            elif m=='hgold':
                for j in range(7):
                    l('#eec05e',2,256+8*j,y(88),308+8*j,y(135))
            elif m=='f296piloti':
                l(white,3,69,y(62),332,y(130),421,y(149))
                l(red,2,68,y(67),330,y(135))
            elif m=='z06gt3':
                p(coal,87,y(45),117,y(51),133,y(43),106,y(40))
            elif m=='rcfgt3':
                l('#6176a8',2,10,y(42),87,y(54),214,y(54),344,y(88))
            elif m=='vipergt3r':
                l('#474957',3,17,y(14),114,y(41),167,y(52))
        if m=='nsxgt3':
            p(white,129,68,166,59,182,88,145,96)
            t(156,78,'92',19,black,'narrow')
        if m=='r8azure':
            p(yellow,186,75,252,91,256,153,185,122)
            p(white,192,80,249,96,250,144,191,118)
            t(220,108,'16',29,black,'narrow')
        if m=='nismo23':
            # Continue the offset red dart over the deck surface.
            p(red,704,196,771,196,810,210,741,210)
            p(red,791,196,835,196,876,210,831,210)
        return

    if m in ('amgbull3','temerario','gt3rpinky','vantageamr','nsxgt3','f488gt3'):
        x,y={'amgbull3':(444,217),'temerario':(381,225),'gt3rpinky':(429,216),
             'vantageamr':(603,218),'nsxgt3':(423,231),'f488gt3':(401,223)}[m]
        label=entries[m][-1]
        sheet,ink=(yellow,red) if label=='PIRELLI' else (white,navy)
        r(x-32,y-5,64,11,sheet)
        t(x,y,label,8,ink,'bold')
    if m=='gt3rpinky':
        l('#7d183c',3,492,161,499,193,511,206,503,167)
        l('#f8b2c5',3,497,160,503,187,510,201)
        for x in (552,586,620):
            p('#fff8dc',x-11,253,x+11,252,x+16,264,x-6,264)
    elif m=='amgbull3':
        for x in (403,449):
            r(x,225,39,13,white)
            r(x+2,227,35,9,green)
        l(red,5,63,226,303,252,555,249,769,231)
    elif m=='temerario':
        for j in range(7):
            l(silver,2,675+j*16,133,691+j*16,112)
        l(rose,5,394,256,602,221,771,155)
        l(black,3,407,261,603,227,767,167)
    elif m=='nsxgt3':
        p(black,44,204,122,168,116,193,87,208)
        l(white,3,532,271,658,183,742,101,693,66)
        t(536,244,'BRIDGESTONE',11,white)
    elif m=='kz1r':
        l(white,3,469,133,513,162,480,178,532,213)
        l(black,3,110,240,332,256,659,242)
    elif m=='r8azure':
        l('#9adcf8',3,291,123,399,146,612,111,766,107)
        p('#148ae1',439,230,616,211,686,168,624,223)
    elif m=='m4blue33':
        for i,c in enumerate((aqua,navy,red)):
            p(c,89+9*i,188,97+9*i,188,110+9*i,169,102+9*i,169)
    elif m=='vantageamr':
        t(511,241,'AMR   •   GT3',12,white)
        for i in range(5):
            l(silver,2,636+6*i,229,644+6*i,239)
    elif m=='bentleysilver':
        l('#164732',3,0,260,429,259,739,234,982,222)
        l('#35c48a',2,361,230,655,211,785,196)
    elif m=='mustang64':
        t(457,231,'HAUPT RACING',10,navy,'bold')
        for i in range(26):
            x=394+12*i
            l(blue,2,x,110,x+10,95-i*.64)
    elif m=='grgt3':
        for j in range(4):
            p('#a80d1d',489+j*20,236,502+j*20,212,507+j*20,211,495+j*20,235)
    elif m=='xkrgt3':
        l(white,3,689,137,705,145,693,170,675,183,665,165,681,154,685,170)
        l(silver,2,330,237,566,225,674,186)
    elif m=='c7gt3r':
        l(navy,4,315,269,548,72,694,91)
        l(white,5,553,265,783,92,985,104)
    elif m=='scg003c':
        l(black,5,633,219,695,117,926,79)
        l(white,4,6,251,91,240,143,209)
    elif m=='g55gt3':
        l(black,4,308,148,368,148,424,267)
        p(black,664,227,686,224,702,194,697,229)
    elif m=='tlxgt':
        p('#ff6228',0,190,75,190,141,233,109,265,0,268)
        l(black,5,0,194,77,194,135,228)
        l('#ff6228',4,0,262,344,265,579,253)
        l(white,3,594,235,730,223,931,161)
    elif m=='atsvr':
        for i,c in enumerate((gold,blue,red)):
            l(c,3,453+i*113,251,506+i*113,194)
        l('#e1ded7',2,298,234,633,227,764,196)
    elif m=='b6gt3':
        l('#213d8e',3,299,260,659,245,899,146)
        l('#c4f4cd',3,297,124,602,158,904,138)
    elif m=='mcgt3':
        p(red,0,139,57,149,138,182,105,251,0,273)
        l(white,4,43,169,366,175)
        l(gold,6,609,259,703,255)
        p(green,730,104,777,93,818,124,789,136,754,123)
        t(776,115,'MC',13,white)
    elif m=='vipergt3r':
        l('#811c23',3,525,230,672,91,766,78)
        t(554,245,'SRT   MOTORSPORTS',11,navy)
    elif m=='rs01':
        for j in range(6):
            l('#38393c',3,544+11*j,206,556+11*j,142)
    elif m=='f488gt3':
        for i in range(14):
            x,y=596+i*13,146-23*sin(i*.39)
            p(white,x-6,y,x-1,y-2,x,y-8,x+2,y-2,x+7,y,x+1,y+2,x,y+8,x-2,y+2)
        t(99,205,'YOKOHAMA',10,white,'sport',1,navy)
