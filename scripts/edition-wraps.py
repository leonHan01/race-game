"""Generate the three UV islands for each race wrap. Requires Pillow with WebP."""
from pathlib import Path
from random import Random
from math import sin, cos, pi, exp
from functools import lru_cache
import json
import sys
from PIL import Image, ImageChops, ImageDraw, ImageFont
import festival_wraps as festival
import club_wraps as club
import works_wraps as works
import grid_wraps as grid

root = Path(__file__).resolve().parents[1]
out = root / 'public/editions'
out.mkdir(exist_ok=True)
lineup = json.loads((root/'src/content/editions.json').read_text())
white,black,red,blue,gold = '#f9fafb','#11141b','#df1526','#1349a5','#f2b531'
mint,pink,lime,cyan = '#36d2c6','#ffadc3','#b1ec33','#00a8eb'
bases = dict(gt3rsmist='#566b80',su7ultra='#ffbd08',amgblk='#25292f',gt3rsakura=pink,gt3reva='#592183',
             f296rosso='#28292f',f296oro='#141519',m4gt3=blue,z4gt3='#101218',bugattivgt='#0082db',
             valkyrie='#0b624e',missionx='#79665a',mclarenvgt='#151a21',fvision='#c0d5dc',
             corvettecx='#b5bcc5',corvettecxr='#f2a115',mustang63='#535e41',mustanggt3='#102c59')
navy, scarlet, lemon, jade, papaya = '#0b1b44','#da101c','#ffce02','#006557','#f77b15'
bases.update(m4gt388=lemon, r8rowe='#134986', r8snap='#c00721', r8cat=papaya, f296piloti='#dbdcd7',
             z06gt3='#ffcf06',hgold='#101214',m720gt3=black,vantagegt3='#00654f',amgcamo='#2a322c')
# Car number, screen title, sunstrip and wing endplate colours.
race = {
    'amgbull':('','AMG',black,black),'amgblk':('3','AMG',black,mint),
    'amgrowe':('77','AMG   CUSTOMER RACING',black,black),'amgcamo':('85','AMG',black,black),
    'gt3rsakura':('22','PORSCHE',mint,pink),'gt3reva':('911','PORSCHE',black,black),
    'gt3rconspit':('22','PORSCHE',black,black),'z4gt3':('4','GOODSMILE RACING',black,black),
    'mustanggt3':('65','FORD PERFORMANCE',navy,'#df0021'),
    'mustang63':('63','GRAN TURISMO',black,black),'r8lms':('16','Audi Sport',black,red),
    'r8rowe':('16','ROWE   RACING',navy,lemon),'r8snap':('610','Audi Sport',scarlet,black),
    'r8cat':('68','Audi Sport',red,papaya),'m4gt3':('10','BMW M MOTORSPORT',blue,lemon),
    'm4gt388':('88','M  Motorsport',black,jade),'hevo2':('29','SQUADRA CORSE',blue,white),
    'hgold':('63','DTM',black,gold),'hart':('63','ABSOLUTE RACING',black,lemon),
    'nismogt3':('500','NISSAN   NISMO',navy,navy),'nismo23':('','NISSAN   NISMO',black,black),
    'f296rosso':('25','FERRARI',black,red),'f296oro':('72','FERRARI',black,gold),
    'f296piloti':('21','Ferrari',lemon,black),'z06gt3':('74','CORVETTE',white,red),
    'rcfgt3':('54','LEXUS RACING',navy,navy),'m720gt3':('59','McLaren',white,scarlet),
    'vantagegt3':('007','FANATEC',black,lemon)
}


# Small, separate print panels share the existing atlas with the wrap.
# The wing lettering and bumper stickers can differ on the same chassis.
partners = {
    'm4gt388':('LIQUI MOLY','RAVENOL'), 'm4gt3':('BMW M','PIRELLI'),
    'r8rowe':('ROWE','PIRELLI'), 'r8snap':('Snap-on','PIRELLI'),
    'r8cat':('HARMONY','PIRELLI'), 'r8lms':('Audi Sport','PIRELLI'),
    'f296piloti':('Ferrari','V-Power'), 'f296oro':('Ferrari','PIRELLI'),
    'f296rosso':('VAJEV','PIRELLI'), 'z06gt3':('CORVETTE','Mobil 1'),
    'rcfgt3':('LEXUS','DUNLOP'), 'm720gt3':('McLaren','MOTUL'),
    'hgold':('GRT','PIRELLI'), 'hart':('ABSOLUTE','PIRELLI'), 'hevo2':('FastFwd','PIRELLI'),
    'mustanggt3':('FORD PERFORMANCE','MICHELIN'),
    'mustang63':('bundeswehrkarriere.de','RAVENOL'),
    'amgcamo':('UNDEFEATED','PIRELLI'), 'amgbull':('UNDEFEATED','PIRELLI'),
    'amgrowe':('ROWE','PIRELLI'), 'amgblk':('BLK','AMG'),
    'gt3rsakura':('PORSCHE','PIRELLI'), 'gt3reva':('PORSCHE','PIRELLI'),
    'gt3rconspit':('PORSCHE','CONSPIT'), 'vantagegt3':('COMTOYOU','PIRELLI'),
    'nismogt3':('5ZIGEN','MOTUL'), 'nismo23':('nismo','nismo'), 'z4gt3':('GSR','YOKOHAMA')
}


for key, (base,number,title,strip,wing,brand,sticker) in (festival.entries | club.entries | works.entries | grid.entries).items():
    bases[key] = base
    race[key] = number,title,strip,wing
    partners[key] = brand,sticker


def labels(atlas,key):
    if key not in race:
        return
    number,title,bar,wing = race[key]
    d = ImageDraw.Draw(atlas)
    brand,sticker = partners[key]
    paper,letter = {'PIRELLI':(lemon,red),'RAVENOL':(white,navy),'MOTUL':(red,white),
                    'DUNLOP':(lemon,black),'V-Power':(white,red),'Mobil 1':(white,navy),
                    'nismo':(black,white)}.get(sticker,(black,white))
    tab = {'m4gt388':jade,'hgold':gold,'r8rowe':lemon,'mustang63':navy,
           'z06gt3':red,'m720gt3':red,'f296piloti':red}.get(key)
    # Use the wing end as a second viewing distance. Long names belong
    # on the blade. Endplates carry a short team mark or the race number.
    endmark = {'gt3rbox':'aws','m4panther':'RECARO','r8rowe':'ADAC','amgcamo':'','z4gt3':'GSR','gt3reva':'aws',
               'mustanggt3':'FORD','mustang63':'FORD','m720gt3':'59','vantagegt3':'GT3',
               'm4gt388':'88','hgold':'TGI','rcfgt3':'GT','amgblk':'BLK'}.get(key,works.ends.get(key,number or title))
    endmark = grid.endmarks.get(key,endmark)
    if key in ('gt3rpinky','amgbull3','m4blue33','temerario','r8azure','mustang64'):
        tab = dict(gt3rpinky=red,amgbull3=red,m4blue33=lemon,temerario=red,r8azure=lemon,mustang64=navy)[key]
    for a,z,y,h,bg,label,size,ink in [(0,256,1536,80,'#121921',number or brand,83 if number else 53,'#ebff11' if number else white),
            (0,256,1616,48,black,brand,41,white),
            (260,952,1536,128,bar,title,99,black if bar in (white,lemon,mint,grid.white,grid.yellow) else white),
            (1236,1498,1536,77,wing,endmark,63,black if wing in (white,lemon,gold,pink,grid.white,grid.yellow) else white),
            (1236,1498,1613,51,paper,sticker,43,letter)]:
        d.rectangle((a,y,z,y+h-1),fill=bg)
        style = 'bold' if not a and y==1536 else 'sport'
        width = face(size,style).getlength(label)
        size = min(size,int(size*(z-a-(200 if a==260 and (tab or key=='m4gt3') else 18))/max(1,width)))
        shift = -33 if a==260 and key=='z06gt3' else 0
        if a==1236 and y==1536 and key=='gt3rpinky':
            d.line([(1331,1592),(1347,1553),(1369,1583),(1384,1553),(1401,1592),(1331,1592)],fill=white,width=6,joint='curve')
        elif a==1236 and y==1536 and key=='amgcamo':
            for x in range(1315,1410,20):
                d.line((x,1596,x,1553),fill=white,width=11)
            d.line((1301,1597,1409,1553),fill=white,width=8)
        elif label:
            # Vertically centre actual ink rather than the typeface ascender.
            font = face(size,style)
            l,t,r,b = font.getbbox(label)
            d.text(((a+z-l-r)//2+shift,y+(h-t-b)//2),label,fill=ink,font=font)
    if key in ('hgold','r8rowe','m4gt388','amgcamo','amgrowe','r8lms','f296piloti'):
        for j,c in enumerate((black,red,gold) if key!='f296piloti' else (jade,white,red)):
            d.rectangle((286+j*16,1546,301+j*16,1560),fill=c)
    if key in ('z06gt3','m720gt3'):
        d.polygon([(260,1536),(330,1536),(303,1663),(260,1663)],fill=red)
    if key=='mustang63':
        d.text((606,1642),'THE REAL DRIVING SIMULATOR',font=face(18,'bold'),fill=white,anchor='mm')
    # Corner tabs stay inside the mapped sunstrip, clear of the lettering.
    if key in ('m4gt388','m4gt3'):
        for j,color in enumerate((cyan,navy,red)):
            x = 279+j*14
            d.polygon([(x,1632),(x+18,1568),(x+30,1568),(x+12,1632)],fill=color)
    if tab:
        margin = 23 if key=='m4gt388' else 0
        d.polygon([(862+margin,1541),(950,1541),(950,1659),(842+margin,1659)],fill=tab)
        d.text((899+margin//2,1598),number,font=face(50,'narrow'),anchor='mm',
               fill=black if tab in (lemon,gold) else white)
    d.rectangle((955,1536,1232,1663),fill=black)
    # Separate class panel and race number. Use the same colours as the
    # corresponding door boards, including the orange GT World entries.
    plate = {'amgcamo':'#c74714','r8cat':'#c74714','r8snap':'#c74714','hart':'#c74714',
             'm4gt388':jade,'f296piloti':jade,'r8rowe':jade,'mustang63':jade,
             'm720gt3':scarlet,'gt3rsakura':'#ec641d','rcfgt3':navy,'z4gt3':'#ed1977',
             'gt3reva':'#682e94','gt3rconspit':'#da6c95','amgblk':'#008e87',
             'nismogt3':blue,'hevo2':navy,'m4gt3':blue,'f296oro':'#926f23'}.get(key,grid.accents.get(key,works.accents.get(key,red)))
    d.rectangle((970,1556,1084,1644),fill=plate)
    d.text((1027,1599),'GT3',font=face(46,'sport'),fill=black if plate==grid.silver else white,anchor='mm')
    d.rectangle((1097,1556,1100,1644),fill='#91949a')
    d.rectangle((1116,1641,1214,1645),fill=plate)
    fallback = grid.codes.get(key,'AMG' if key=='amgbull' else 'GT-R')
    d.text((1164,1596),number or fallback,
           font=face(60 if number else 43,'narrow'),fill=white,anchor='mm')
    mirror = {'m4gt388':'#00934c','m4gt3':lemon,'r8rowe':'#dfc06b','r8lms':red,
              'nismogt3':red,'z06gt3':red,'vantagegt3':'#e6f426','m720gt3':red,
              'f296piloti':red,'hart':lemon,'gt3reva':lime,'mustang63':white,'mustanggt3':'#e10022',
              'gt3rsakura':white,'gt3rconspit':mint,'hevo2':gold,'rcfgt3':white}
    mirror.update(grid.mirrors)
    d.rectangle((1500,1536,1535,1663),fill={'gt3rbox':gold,'gt3racid':club.silver,'m4panther':'#193042'}.get(key,works.mirrors.get(key,festival.mirrors.get(key,mirror.get(key,black)))))
    if key=='mustanggt3':
        d.rectangle((0,1536,255,1615),fill='#202730')
        d.rectangle((1236,1536,1498,1612),fill=wing)
        # Compact lettering fills the long red panel below the wing.
        d.text((1367,1575),'FORD',font=face(60,'sport'),fill=white,anchor='mm',stroke_width=1)
        d.text((128,1575),'65',font=face(74,'narrow'),fill='#b72139',anchor='mm')
    if key in works.entries:
        works.endplate(d,key)


fonts = Path('/System/Library/Fonts')
@lru_cache(None)
def face(size,style):
    font = {'jp':fonts/'ヒラギノ角ゴシック W7.ttc','cn':fonts/'Hiragino Sans GB.ttc',
            'script':fonts/'Supplemental/Brush Script.ttf','narrow':fonts/'Supplemental/Arial Narrow Bold.ttf',
            'bold':fonts/'Supplemental/Arial Black.ttf','sport':fonts/'Supplemental/Arial Bold Italic.ttf'}[style]
    if not font.exists():
        return ImageFont.truetype('DejaVuSans-Bold.ttf',size)
    return ImageFont.truetype(str(font),size)


class Island:
    # Design in 1000 x 300 coordinates. Reverse longitudinal positions on the
    # opposite flank, but keep the glyphs and racing numbers reading forwards.
    def __init__(self,atlas,row,base):
        self.row = row
        self.variant = None
        self.scale = atlas.width/1000
        self.dy = 512
        self.tile = atlas
        self.draw = ImageDraw.Draw(atlas)
        self.rect(0,0,1000,300,base)

    def xy(self,x,y):
        return round((1000-x if self.row==1 else x)*self.scale), round(y/300*self.dy)

    def poly(self,color,*coords):
        self.draw.polygon([self.xy(x,y) for x,y in zip(coords[::2],coords[1::2])],fill=color)

    def rect(self,x,y,w,h,c):
        self.poly(c,x,y,x+w,y,x+w,y+h,x,y+h)

    def dot(self,x,y,r,c):
        a,b = self.xy(x,y)
        k = r*self.scale
        self.draw.ellipse((a-k,b-k,a+k,b+k),fill=c)

    def line(self,c,w,*coords):
        self.draw.line([self.xy(x,y) for x,y in zip(coords[::2],coords[1::2])],
                       fill=c,width=max(1,round(w*self.scale)),joint='curve')

    def text(self,x,y,label,size,c=white,style='sport',stroke=0,outline=black):
        self.draw.text(self.xy(x,y),label,fill=c,anchor='mm',font=face(round(size*self.scale),style),
                       stroke_width=round(stroke*self.scale),stroke_fill=outline)

    def plate(self,x,y,num,accent=red,bg=white,ink=black,w=67):
        if self.variant in race:
            header = {'m4gt388':'ENDURANCE','r8snap':'GT  WORLD','r8cat':'GT  WORLD',
                      'z06gt3':'CORVETTE','m720gt3':'McLAREN','vantagegt3':'FANATEC',
                      'amgcamo':'GT  WORLD','hgold':'DEKRA','hart':'GT  WORLD',
                      'gt3rsakura':'AM   GT3','f296piloti':'PILOTI','z4gt3':'GSR'}.get(self.variant,'ROWE')
            self.rect(x-w/2-2,y-32,w+4,64,white if bg!=white else black)
            self.rect(x-w/2,y-30,w,60,bg)
            self.rect(x-w/2,y-30,w,12,accent)
            self.text(x,y-24,header,8,black if accent in (white,lemon) else white,'bold')
            self.text(x,y+5,num,40 if len(num)>2 else 44,ink,'narrow')
            # The classification band belongs below, outside the numerals.
            footer = {'hgold':('ADAC',lemon,black),'f296piloti':('WEC',white,navy),
                      'gt3rsakura':('PIRELLI',lemon,red),'amgcamo':('PIRELLI',lemon,red),
                      'hart':('PIRELLI',lemon,red),'r8snap':('PIRELLI',lemon,red),
                      'r8cat':('PIRELLI',lemon,red),'rcfgt3':('LEXUS RACING',black,white),
                      'z06gt3':('GT3.R',black,white),'m720gt3':('GT3 EVO',black,white),
                      'vantagegt3':('PRO',black,white),'z4gt3':('GOODSMILE',white,black)}
            if self.variant in footer:
                label,paper,colour = footer[self.variant]
                self.rect(x-w/2,y+30,w,11,paper)
                self.text(x,y+35,label,8,colour,'bold')
            return
        self.rect(x-w/2,y-30,w,60,bg)
        self.rect(x-w/2,y-30,w,12,accent)
        self.text(x,y-24,'GT   RACING',8,white,'bold')
        self.text(x,y+4,num,44,ink,'narrow')

    def camo(self):
        rng = Random(637+self.row//2)
        colors = ['#394533','#7f905a','#515941','#abab71','#2d342c','#627847','#78854d','#525635']
        def grid(y):
            return [(x+rng.randint(-19,19),y+rng.randint(-14,14)) for x in range(-50,1101,63)]
        row = grid(-25)
        for y in range(27,373,51):
            prev,row = row,grid(y)
            for a,b,c,d in zip(prev,prev[1:],row,row[1:]):
                for p in (a,d):
                    self.poly(rng.choice(colors),*b,*c,*p)

    def blossom(self,x,y,r):
        for i in range(5):
            a = i*pi*.4+.29
            self.dot(x+r*.59*cos(a),y+r*.59*sin(a),r*.426,white if i%2 else '#ffdfeb')
        self.dot(x,y,r*.225,'#ef547f')

    def singer(self):
        # Twin tails, headset, tie and racing suit on the Z4 door.
        hair = '#17c6c8'
        self.poly(hair,472,113,398,125,283,252,394,213,465,188,570,114,687,147,622,165,745,194,554,203)
        self.poly('#087d99',473,124,390,162,316,240,405,177,457,166,577,128,673,152,571,139)
        self.poly(white,430,244,473,198,530,192,592,251,508,239)
        self.poly(black,450,245,465,208,499,223,533,207,549,246)
        self.poly(mint,498,215,511,215,521,249,495,243)
        self.dot(505,153,54,'#15303e')
        self.dot(505,152,50,hair)
        self.poly('#ffdfd7',467,143,511,120,553,148,538,185,506,206,474,181)
        for x in (486,526):
            self.dot(x,161,9,'#143049')
            self.dot(x,163,6,cyan)
            self.dot(x-2,158,3,white)
        self.poly(hair,460,159,476,116,522,104,553,138,543,155,527,127,503,157,507,130,480,151,488,130)
        self.poly('#e95264',495,179,517,178,507,190)
        for x in (456,551):
            self.rect(x-5,138,10,36,black)
            self.rect(x-3,140,4,31,'#fc2579')
        self.line(black,3,455,162,468,181,489,183)

    def oro(self):
        # Door and haunch share one continuous dragon. The head stays
        # forward of the latch, with the tail running above the arch.
        p,l,d = self.poly,self.line,self.dot
        bronze,mid,light,ink = '#966028','#e0aa4c','#ffe4a0','#141519'
        p('#080a0e',0,229,286,215,411,223,563,211,811,123,1000,165,1000,300,0,300)
        l(mid,4,0,194,156,138,262,123,364,211,544,221,674,147)
        l(light,1,0,201,154,144,261,129,362,215,544,225,674,151)
        # Taper a double contour around the spine, with offset gold scales.
        def spine(t):
            y = 162+21*sin(3*pi*t)-58*min(1,t*2.25)
            return 520+406*t,y+14*exp(-((t-.49)/.15)**2),20*(1-t)**1.32
        for colour,lo,hi in ((bronze,-1,1),(mid,-1,.52),(light,-1,-.78)):
            edge = []
            for sign in (lo,hi):
                for i in range(101):
                    x,y,w = spine(i/100 if sign==lo else 1-i/100)
                    edge.extend((x,y+sign*w))
            p(colour,*edge)
        for i in range(28):
            u = .044+i*.029
            x,y,w = spine(u)
            _,next_y,_ = spine(u+.016)
            p(mid,x-3,y-w+1,x+14,y-w-w*.7,x+8,next_y-w+2)
            l(ink,1.6,x,y-w*.58,x+7,next_y,x,y+w*.61)
        # Antlers, swept mane, open jaws, eye and paired whiskers.
        p(bronze,471,153,494,117,494,132,527,106,514,128,559,108,533,138,
          570,126,540,155,580,150,543,170,560,179,508,179,485,205,491,178)
        p(light,467,150,477,130,470,115,484,126,507,107,488,135)
        p(mid,487,144,523,118,515,137,545,128,516,150,550,141,511,165,536,174,
          504,171,479,193,484,170,454,168,438,177,424,171,428,156,450,153,468,135)
        p(ink,448,155,470,147,494,146,472,158,469,153)
        p(light,466,150,484,148,471,154)
        d(473,151,2,ink)
        p(light,428,158,450,154,441,162,430,164)
        d(433,160,2.2,ink)
        p(mid,436,189,458,182,476,173,462,194,444,199,452,191)
        p(light,442,173,451,169,448,180)
        l(light,2,443,164,461,163,490,154,513,134)
        l(mid,2,442,177,423,186,427,201,459,206,484,197,521,161)
        self.text(536,201,'天鹅投资',16,light,'cn',1)
        self.plate(376,167,'72',mid,white,ink,70)

    def flank(self,k):
        self.variant = k
        p,t,l,d,r,n = self.poly,self.text,self.line,self.dot,self.rect,self.plate
        if k=='m4gt388':
            p(blue,0,158,67,147,232,92,351,142,625,106,822,31,745,172,682,237,295,276,219,145,0,203)
            l(lemon,9,7,163,200,109,351,156,632,115,773,51)
            for x in range(6):
                l(blue,6,257+x*14,99,302+x*14,166)
                l(lemon,7,598+15*x,217,618+15*x,248)
                l(blue,10,706+x*16,84,741+x*16,139)
            l('#082f65',8,326,169,638,129,707,102)
            n(395,178,'88',white,jade,white,82)
            l(lemon,6,365,225,659,184)
            t(521,173,'DiCHEZ',40,lemon,'sport',1,navy)
            l(lemon,3,447,193,604,184)
            t(631,207,'GT',14,white,'bold')
            r(358,202,74,14,white)
            t(395,209,'LIQUI MOLY',10,blue,'bold')
            t(603,126,'GT3',15,white,'bold',1)
            t(487,121,'KÄRCHER',13,black,'bold')
            r(850,96,68,23,red)
            t(883,108,'MOTUL',14)
        elif k=='r8rowe':
            p(navy,0,166,265,91,470,252,736,74,943,147,633,282,0,300)
            p(white,291,95,461,80,596,157,532,261,342,245)
            p('#307fb6',556,64,704,106,663,160,726,257,572,232,621,144)
            l(white,2,618,169,670,174,727,137,814,129)
            l('#76b7ed',3,397,244,573,236,639,215)
            t(471,173,'ROWE',32,navy,'bold')
            l(navy,3,431,192,522,190)
            l(white,3,578,117,618,129,592,213)
            r(316,126,95,104,white)
            r(316,126,95,29,jade)
            t(364,140,'DEKRA',18)
            t(364,180,'16',46,black,'narrow')
            r(316,204,95,25,lemon)
            t(364,216,'ADAC',17,black,'bold')
            l('#6dbce7',4,584,111,701,122,832,105)
            t(706,159,'OMEN',17,white,'bold')
            t(701,180,'ADAC',13)
            t(806,104,'RING',24)
        elif k=='r8snap':
            p(black,0,0,619,0,459,300,0,300)
            for j in range(19):
                for i in range(14):
                    d(421+i*13-j*3,78+j*10,1+i*.35,'#aa1021')
            t(486,186,'S',84,white,'sport',2)
            t(565,133,'Snap-on',34,white,'sport',1,'#88000c')
            l(white,2,506,149,614,144)
            t(464,119,'ABSOLUTE',11)
            t(708,109,'TOP SPEED',12)
            n(364,172,'610',white,'#c74714',white,80)
        elif k=='r8cat':
            p('#d54407',0,142,585,53,441,143,694,81,587,144,809,90,574,219,651,263,0,235)
            for j in range(6):
                p(white if j%2 else '#543323',557+j*26,142,694+j*23,82,615+j*23,132)
            n(356,167,'68',white,red,white)
            # Orange tabby on the rear of the door, with tipped ears and sleepy eyelids.
            for x in (470,551):
                d(x,142,24,black)
                d(x,142,19,papaya)
            d(512,174,58,black)
            d(512,174,55,papaya)
            for x in (496,532):
                d(x,170,24,black)
                d(x,170,21,white)
                d(x+6,174,7,black)
                r(x-20,150,40,20,papaya)
                l(black,3,x-20,170,x+20,170)
                d(x,199,22,'#ffdf60')
            for x in (478,545):
                l(black,2,x-15,194,x+12,197)
                l(black,2,x-14,201,x+12,200)
            for i in (-1,0,1):
                p('#9f3913',504+i*16,122,514+i*16,122,513+i*12,140)
            for x in (479,550):
                l('#9f3913',4,x-4,181,x+4,178)
                l('#9f3913',4,x-4,186,x+4,183)
            d(515,188,9,black)
            d(515,187,7,pink)
            d(513,185,2,white)
            l(black,3,483,204,500,210,516,205,539,206,552,199)
            t(602,192,'33',34,white,'bold',2,'#8e3619')
            t(599,213,'HARMONY',10,black,'bold')
        elif k=='f296piloti':
            p(scarlet,0,202,271,107,541,83,574,0,698,0,592,143,401,157,224,129,0,219)
            l(red,4,0,225,227,137,396,164,608,143,695,23)
            l('#782321',3,252,129,391,162,577,144,690,35)
            p(black,322,184,393,173,384,231,319,234)
            for y in range(185,229,6):
                l('#494a4e',1,332,y,381,y-6)
            t(465,173,'PILOTI',23,black,'bold')
            for i,c in enumerate((jade,white,red)):
                r(396+6*i,166,6,14,c)
            t(495,122,'RICHARD MILLE',11)
            t(537,223,'Ferrari',16,black,'script')
            n(566,166,'21',white,jade,white,69)
            p(red,401,237,392,208,429,187,461,209,453,237)
            for x in range(6):
                l(lemon,5,427,232,398+11*x,209-12*sin(pi*x/5))
            t(760,104,'CANTINE',17,black)
            for j,c in enumerate((jade,white,red)):
                r(700+j*12,113,12,6,c)
            t(303,142,'V-Power',14,red)
        elif k=='nismo23':
            p(red,308,201,727,189,686,213,328,224)
            for i in range(4):
                p(white,518+32*i,215,535+32*i,202,552+32*i,202,536+32*i,215)
            t(490,155,'GT3',79,red,'sport',3,black)
            for j in range(3):
                p('#971924',582+j*19,193,594+j*19,193,581+j*19,201,569+j*19,201)
            t(413,212,'nismo',17)
            t(649,222,'nismo',13,navy)
            l(red,3,307,251,731,245)
            for j in range(3):
                p('#36383b',278+12*j,201,283+12*j,205,300+12*j,239,293+12*j,237)
            r(0,253,1000,47,black)
            l(red,5,0,264,1000,264)
        elif k in ('hgold','hart'):
            if k=='hgold':
                p('#c49a36',0,184,0,29,846,0,532,131,323,151,308,88)
                for j in range(10):
                    l('#f5cd71',2,226+j*9,132,567+j*8,19)
                p('#ad812e',304,174,628,99,775,103,678,123,340,224)
                p(black,336,163,655,120,615,196,331,235)
                t(497,176,'TGI',86,'#edbd54','bold')
                t(492,218,'GRASSER RACING TEAM',10,gold,'bold')
                t(722,122,'Grasser',23,white,'sport',2)
                t(721,137,'RACING TEAM',10,white,'bold',1)
                l(gold,6,324,239,629,219,866,97)
            else:
                p(black,0,182,0,0,1000,0,862,109,747,94,546,110,335,139)
                p(lemon,0,185,168,90,321,234,631,234,745,105,1000,164,1000,263,0,271)
                t(509,167,'BASQUIAT',43,black,'script',1)
                for i in range(3):
                    l(black,2,465+i*19,169,461+i*19,190+i*5)
                t(396,113,'ABSOLUTE',15)
                t(673,107,'TOP SPEED',10)
                for i in range(4):
                    l(black,3,648+i*24,85,632+i*24,111)
                l(black,16,533,258,568,201,584,216,624,157)
                l(lemon,9,533,258,568,201,584,216,624,157)
                l(black,4,429,146,421,119,439,129,451,111,462,130,482,119,478,144,429,146)
            n(355,176,'63',jade if k=='hgold' else white,white if k=='hgold' else '#cd471c',black if k=='hgold' else white,65)
        elif k in ('z06gt3','rcfgt3','m720gt3','vantagegt3'):
            if k=='rcfgt3':
                for i in range(14):
                    pts=[]
                    for j in range(51):
                        x=208+14*j+i*3
                        pts.extend([x,74+155*exp(-((x-532-i*6)/88)**2)+i*2])
                    l(navy if i%4 else '#73809a',6 if i in (1,2,5,6,9,10) else 3,*pts)
                n(412,166,'54',navy,white,black,91)
                r(367,124,91,18,navy)
                t(413,133,'premium',14,lemon)
                # Leave the front wing extractor clear on both UV islands.
                r(466,151,36,22,navy)
                t(484,162,'H&R',13,white,'bold')
                r(487,233,109,17,black)
                for x in range(491,595,8): l('#696b74',1,x,235,x,248)
            elif k=='z06gt3':
                # Follow the upper door crease onto the rear wheel pod.
                p(black,309,135,431,123,568,108,704,79,793,55,1000,41,
                  1000,181,933,189,894,220,820,210,744,206,648,214,
                  533,224,426,230,334,229)
                p('#282a30',323,223,544,213,611,199,568,216,439,227)
                l('#efa000',3,330,233,445,234,541,228,627,216,711,211)
                p(black,650,242,684,225,703,246)
                p(black,874,273,943,228,967,187,1000,163,1000,300,880,300)
                for j in range(7):
                    for i in range(8-j):
                        d(346+8*i+2*j,141+j*10,2.35-.22*j,lemon)
                n(442,171,'74',white,red,white,70)
                r(370,158,30,33,'#303239')
                t(385,175,'GT',16,white,'narrow')
                p(lemon,511,165,532,137,527,158,541,155,515,182,522,164)
                t(523,193,'OSHKOSH',13,white,'bold')
                t(533,206,'CORVETTE RACING',7,lemon,'sport')
                t(774,84,'Mobil 1',13,lemon,'bold')
                t(694,197,'GT3.R',11,white,'sport')
            elif k=='m720gt3':
                # A continuous papaya shoulder above the double-skin door.
                blue_edge = '#00b9e7'
                r(0,276,30,24,blue_edge)
                p(papaya,0,256,0,0,247,0,298,102,458,98,612,88,826,60,
                  759,123,655,130,528,141,421,152,352,162,314,214,298,253)
                p(papaya,311,213,356,167,337,207,336,261,315,261)
                p('#252932',352,161,466,149,666,132,608,170,531,189,397,217)
                l(blue_edge,4,323,197,352,162,414,153,541,139,634,131,728,127,808,64)
                l(blue_edge,3,21,252,99,247,154,239)
                p(papaya,346,252,453,229,568,211,685,202,593,222,493,244,422,264)
                l(blue_edge,2,345,248,453,226,566,208,676,199)
                n(396,190,'59',white,red,white,64)
                t(529,179,'driveway.com',23,white,'sport')
                t(520,201,'McLAREN   GT3 EVO',10,white,'bold')
                t(486,124,'RICHARD MILLE',9,black,'bold')
                r(749,89,72,18,red)
                t(785,98,'MOTUL',16)
                r(86,191,47,14,blue)
                t(109,198,'MICHELIN',8)
            else:
                r(0,238,1000,62,black)
                r(0,246,1000,9,lemon)
                l(lemon,4,226,189,533,181,616,160,817,84)
                t(444,155,'comtoyou',31,lemon)
                l(lemon,3,358,174,499,167)
                t(443,201,'RACING',16,lemon)
                t(534,221,'ASTON MARTIN',12)
                for i in range(3): l(lemon,2,330,193+i*5,375,191+i*5)
                n(608,173,'007',red,white,black,78)
        elif k=='su7prototype':
            p(black,840,114,709,120,674,97,608,167,687,161,578,252)
            r(0,246,1000,54,black)
            t(595,177,'Ultra',49,black,'script')
            t(638,150,'PROTOTYPE',10,black,'bold')
            r(349,128,99,97,white)
            r(349,128,99,23,black)
            t(399,139,'xiaomi',19)
            t(399,187,'01',78,black,'narrow')
            t(224,118,'Xiaomi HyperOS',16,black)
            t(488,256,'CATL     BOSCH     BILSTEIN     nexteer',15)
        elif k in ('amgbull','amgcamo'):
            if k=='amgcamo':
                self.camo()
                p(black,122,184,644,85,836,174,508,217,302,253)
            d(288,168,91,'#ffc000')
            p(red,0,136,0,111,451,68,399,107,208,108)
            p(red,286,163,308,137,310,122,353,108,384,136,414,147,448,181,422,183,447,213,
              416,207,378,169,346,181,325,201,302,193,316,181,297,182)
            l(red,7,422,160,454,174,467,161,458,141,479,126)
            l(red,5,319,168,289,174,267,164)
            p(red,318,134,272,127,307,148,353,161,413,209,386,183,377,154)
            l(white,3,277,130,308,145,337,121,363,125)
            d(314,153,3,white)
            if k=='amgcamo':
                n(372,169,'85',white,'#cd471c',white,72)
            t(565,158,'UNDEFEATED',34,white if k=='amgcamo' else black,'bold')
            l(white,3,320,189,327,201,338,202,348,193)
            l(red,6,382,177,402,211,426,224,439,222)
            p(red,309,149,294,181,322,194,323,186,308,178,321,164)
            for j in range(5):
                l(black if k=='amgcamo' else white,2,542,168+4*j,705,141+4*j)
            t(336,226,'Uno',20,black,'script')
        elif k=='amgblk':
            p('#161719',386,144,921,101,848,172,331,232)
            l(mint,7,785,113,298,137,332,231,757,197,886,181,983,159)
            for i in range(7):
                for j in range(6):
                    x,y = 649+37*i+13*(j%2),92+19*j
                    l('#778282',1,x-3,y+3,x,y,x+3,y+3)
            t(562,171,'BLK',87,white,'sport')
            n(365,173,'3',mint)
            r(0,254,1000,14,mint)
        elif k=='amgrowe':
            p(red,0,88,289,65,442,222,293,249,0,169)
            p(red,597,0,909,0,803,113,708,110)
            for x in (669,701,733):
                l(white,5,x,7,x+103,111)
            p(black,0,157,288,167,407,229,708,204,698,254,0,278)
            t(541,175,'ROWE',62,red,'bold')
            t(719,110,'AXON',21,blue)
            n(365,154,'77')
        elif k.startswith('gt3r'):
            if k=='gt3rsakura':
                p(mint,0,74,825,0,957,104,690,125,534,138,353,115,0,121)
                p(mint,0,247,514,225,647,140,1000,190,1000,300,0,300)
                l(white,6,307,227,531,217,595,169,526,132)
                rng=Random(22)
                for i in range(66):
                    x,y=rng.randint(465,731),rng.randint(103,206)
                    if x>576 or y<142:
                        self.blossom(x,y,rng.randint(5,16))
                for j in range(12):
                    self.blossom(455+14*j,135+9*sin(j*1.7),10)
                for j in range(9):
                    self.blossom(567+11*j,206+12*sin(j),12)
                t(482,177,'AR box',30,black,'bold')
                for i in range(6):
                    self.blossom(618+i*18,115+8*sin(i),9+i%4)
                t(486,197,'ALMOST REAL',11,black)
                n(379,179,'22','#ef7d15','#ec641d',white)
            elif k=='gt3reva':
                p('#8a4fbe',271,112,549,122,672,183,554,239,314,247)
                l(lime,6,343,230,556,226,637,182,568,137,518,126)
                l(lime,9,642,108,807,128,936,175,1000,172)
                r(0,251,1000,11,gold)
                t(476,169,'EVA',54,white,'sport',2)
                t(551,169,'R',53,red,'sport',2)
                t(511,202,'AR box',23)
                n(352,150,'911')
            else:
                p(pink,0,0,884,0,617,196,545,246,0,234)
                for j in range(6):
                    l(white,2,317,194+j*7,539,194+j*7,632,157+j*5)
                t(511,165,'CONSPIT',31,white,'sport',1,'#cc5c87')
                t(733,191,'KILO',19,black,'bold')
                n(391,161,'22',w=59)
        elif k=='ae86':
            # Leave the white reveal between the lower paint and the rub strip.
            r(0,186,1000,114,'#191c21')
            t(482,133,'藤原とうふ店 (自家用)',16,black,'jp')
        elif k=='m4gt3':
            p('#04264c',0,255,662,119,987,115,657,216,1000,236,1000,300,0,300)
            p(cyan,158,165,875,83,423,177)
            l('#e8ff09',5,219,151,792,111,929,162)
            n(377,163,'10')
            t(488,199,'GTO',25)
            for x,y,rad in [(599,157,25),(599,199,31),(581,226,11),(621,225,11)]:
                d(x,y,rad+3,black)
                d(x,y,rad,'#d4b251')
            p('#47864d',564,146,574,133,600,123,625,135,633,151,616,142,599,145,579,140)
            p('#97c144',567,147,578,133,615,131,633,145,611,141,584,143)
            l(black,3,589,174,590,170,602,173,609,167)
            l(gold,6,573,181,555,198,522,209)
            l(gold,6,630,178,644,199,665,165)
            for x in (589,608):
                d(x,157,6,black)
                d(x-2,155,2,white)
            l(black,4,569,144,592,129,627,140,634,155)
        elif k in ('huracan','hevo2'):
            p(blue,0,241,181,90,339,147,152,189,0,285)
            p(blue,436,300,687,120,1000,72,1000,300)
            p(black,303,242,589,203,731,108,620,253,351,268)
            l(gold,7,347,242,585,212,708,119)
            if k=='huracan':
                l(black,5,267,184,396,151,467,103,721,65)
                t(480,173,'JUMBO',36,black)
                n(346,142,'30',blue)
            else:
                p(blue,262,0,861,0,657,108,378,124)
                t(494,170,'恭候您的移居启航',21,black,'cn')
                t(763,114,'FastFwd',22,navy,'sport',1,white)
                t(491,193,'www.providentm2h.com',13,blue)
                n(371,154,'29')
        elif k=='f296oro':
            self.oro()
        elif k=='f296rosso':
            p('#101116',0,246,599,195,905,221,1000,300,0,300)
            l(red,5,0,167,231,144,391,212,524,205,661,92,916,121)
            t(467,170,'VAJEV',35)
            n(373,151,'25')
            p(red,364,198,571,187,482,213,509,195)

        elif k in ('r35zero','nismogt3'):
            p(blue,0,212,243,137,337,165,634,99,1000,0,1000,300,719,223,237,271)
            p(blue,0,123,201,84,557,116,732,0,0,0)
            l(gold if k=='r35zero' else red,7,0,170,202,98,473,159,872,87)
            if k=='r35zero':
                p('#55a6d7',279,219,676,112,879,112,382,244)
                t(517,167,'RACING ZERO',43,'#143473','sport',2,white)
                t(548,208,'GReddy',32,gold,'sport',2)
                t(358,124,'ZERO',14,black)
            else:
                p(red,0,240,609,145,1000,179,1000,225,528,208,0,289)
                p(white,236,195,1000,81,1000,141,359,238)
                t(524,176,'5ZIGEN',45,blue,'sport',2,white)
                t(528,202,'MOTORSPORT',15,black)
                n(389,152,'500')
        elif k=='z4gt3':
            p('#ed1977',111,131,885,22,807,125,485,266,0,221)
            p(mint,0,170,447,93,274,244,0,119)
            l(white,11,298,225,577,205,753,144)
            self.singer()
            for x,y in [(663,124),(691,116),(710,133)]:
                d(x-3,y,4,navy)
                d(x+3,y,4,navy)
                p(navy,x-7,y,x+7,y,x,y+9)
            t(591,205,'GOODSMILE RACING',11,black,'bold')
            n(619,156,'4',red,black,white)
            t(366,195,'GSR',33,white,'sport',1)
            for x in range(7):
                for y in range(2):
                    r(325+x*7,125+y*7,7,7,white if (x+y)%2 else black)
            t(505,247,'GOODSMILE RACING',16,white,'sport',1)
        elif k=='senna':
            p(red,0,0,395,0,293,163,163,191,0,274)
            p(red,598,208,712,70,1000,29,1000,300,629,300)
            t(510,122,'SENNA',17,black)
            n(347,183,'12',black,black,white)
            t(725,195,'GTR',26)
            r(358,223,31,19,'#058644')
            d(373,232,8,gold)
            d(373,232,4,blue)
        elif k=='a3sport':
            p(black,0,194,389,111,211,284,0,300)
            p(black,397,262,585,106,701,106,571,268)
            p(red,339,265,528,127,645,127,519,265)
            p(black,394,165,471,213,437,205,403,220,418,193)
            n(329,142,'20',black,black,white)
            t(648,177,'HIOB',18,black)
            for i in range(8):
                l(black,3,721+i*8,238,805+i*8,169)
        elif k=='mustang63':
            self.camo()
            l(white,2,503,172,564,131,627,136,692,105,779,129,837,106,927,114,884,134,
              833,131,782,147,764,175,693,195,731,241,703,237,647,196,581,185,543,203,533,174,501,172)
            r(369,117,103,100,'#f5cf0d')
            r(375,138,91,52,white)
            r(375,191,91,21,'#0a8661')
            t(421,129,'RAVENOL',15,blue)
            t(421,163,'63',46,black,'narrow')
            t(421,201,'DEKRA',16)
            r(544,171,108,52,red)
            t(598,185,'Jetzt',16)
            t(598,202,'bewerben!',16)
            t(495,230,'FORD   RACING',16,white,'sport',1)
            l(black,2,371,137,465,137,465,191,371,191,371,137)
            t(568,120,'#BundeswehrKarriere',12)
            r(869,210,100,21,black)
            t(919,220,'YOKOHAMA',12,white,'sport')
            for j in range(3):
                l(white,2,287+j*11,176,293+j*11,173)
            t(308,194,'Cordius',12)
            t(309,213,'RAVENOL',10)
            t(902,195,'DEKRA',14)
        elif k=='r8lms':
            p(red,0,0,215,0,335,149,236,275,0,219)
            p(red,519,0,1000,0,1000,300,638,233)
            # Follow the new blade rather than extending it above the belt line.
            p(black,586,235,628,123,742,116,687,235)
            r(197,229,600,48,black)
            t(476,162,'FAW Audi',26,red,'bold')
            t(478,190,'一汽奥迪',23,red,'cn')
            n(369,161,'16')
        elif k=='bugattivgt':
            p('#060d18',0,282,527,237,654,117,551,6,1000,0,1000,300,0,300)
            for j in range(2):
                pts=[]
                for i in range(32):
                    a=i*pi/31
                    pts.extend((498+(166+j*13)*sin(a),132-115*cos(a)))
                l(blue if j else black,7,*pts)
            r(517,115,27,13,red)
            t(733,195,'DALLARA',15)
        elif k in ('tomahawkx','tomahawkr'):
            p('#676970' if k=='tomahawkx' else '#550918',343,142,592,109,641,116,703,151,587,218,375,228)
            t(513,157,'SRT',58,black if k=='tomahawkx' else white)
            l('#9da0a4',3,345,147,375,229,588,217,701,152)
            if k=='tomahawkr':
                t(309,182,'93',32,black,'narrow')
                l(red,5,10,285,641,199,697,151,611,111)
        elif k=='valkyrie':
            p('#062422',252,212,676,142,816,300,0,300)
            l('#448ce0',8,438,0,751,47,872,102)
        elif k=='jaguarsv':
            t(404,116,'JAGUAR',21,black)
            p('#102129',305,269,556,237,695,164,798,103,916,63,1000,49,1000,300,0,300,0,279)
            l('#25aaba',3,317,265,554,235,696,162,796,102)
            for j in range(5):
                y = 163-13*j
                x = 579-28*(j%3)
                l('#4a5155',1,x,y,594+9*j,y,621+9*j,y-17,694+8*j,y-17)
                d(x,y,2,'#33363b')
            for y in (191,208,225):
                r(314,y,9,3,black)
        elif k=='corvettecxr':
            p(black,490,228,753,120,1000,0,1000,300,567,300)
            p(white,315,144,443,124,433,162,317,174)
            p('#eea419',319,151,431,134,426,158,322,169)
            t(354,154,'03',27,black,'sport')
            for i in range(9):
                l('#976318',3,591+i*11,183,716+i*11,82)
        elif k=='missionx':
            t(439,234,'Mission X',20,'#d3bf93','script')
            l('#997a58',4,304,244,608,244,743,175)
        elif k=='mclarenvgt':
            # The endplate carries the number. Keep the flank free of duplicate digits.
            p('#abc0ce',0,0,354,0,333,115,291,217,285,300,0,300)
            p('#abc0ce',645,0,1000,0,1000,300,780,300,726,169)
            l('#ff8800',5,14,271,66,264,116,248)
            l('#ff8800',5,869,237,930,202,1000,191)
        elif k in ('fvision','fvision75'):
            # The arch stripes follow the 3D fender, above the side island.
            pass
        elif k=='corvettecx':
            p('#373941',287,267,758,131,838,195,545,269)
            l('#999ea6',5,334,247,617,213,737,151)
        else:
            assert k=='su7ultra'
            r(0,251,1000,49,black)
        if k in race:
            # Keep the corner decals behind the tyre and below the lamp tip.
            # The paired lines are ordered by height on both sides of the car.
            corner = {
                'amgbull':('Uno','AMG'), 'amgblk':('BLK','SAUCE'), 'amgrowe':('AXON','ROWE'),
                'amgcamo':('RACING','AMG'), 'm4gt388':('LIQUI','MOLY'), 'm4gt3':('AXON','SRO'),
                'r8snap':('Snap-on','GT3'), 'r8cat':('68','GT3'), 'r8rowe':('OMEN','KILO'),
                'r8lms':('Audi','Sport'), 'hgold':('TGI','GRT'), 'hart':('TOP SPEED','GT3'),
                'hevo2':('FastFwd','GT3'), 'f296oro':('KW','PILOTI'), 'f296rosso':('KW','OMP'),
                'f296piloti':('V-Power','PILOTI'), 'gt3reva':('EVA','RACING'),
                'gt3rsakura':('AR BOX','MOTUL'), 'gt3rconspit':('KILO','CONSPIT'),
                'z06gt3':('Mobil 1','GT3.R'), 'rcfgt3':('DUNLOP','H&R'), 'm720gt3':('59','GT3'),
                'z4gt3':('GSR','RACING'), 'vantagegt3':('RACING','007'),
                'nismogt3':('MOTUL','NGK'), 'nismo23':('nismo','GT3')
            }
            if k in corner:
                # At these heights the side UV ends just beyond x=935.
                # Start clear of the trailing edge of each rear arch.
                left = {'m4gt3':898,'m4gt388':898,'m720gt3':910,'hevo2':896,'hgold':896,'hart':896,
                        'z06gt3':896,'vantagegt3':886,'z4gt3':880}.get(k,901 if k.startswith('r8') else 875)
                width = (902 if k=='gt3rconspit' else 935)-left
                for j,label in enumerate(corner[k]):
                    color = (blue,red)[j] if k=='m4gt388' else (red,black)[j]
                    # The M4 has a tall black vane behind the wheel.
                    y = {'m4gt388':142,'m4gt3':170}.get(k,181)+17*j
                    r(left,y,width,16,color)
                    size = min(13,(width-4)*100/face(100,'bold').getlength(label))
                    t(left+width/2,y+8,label,size,white,'bold')
        if k in ('z06gt3','m720gt3'):
            ink = black if k=='z06gt3' else white
            for x,label in zip((381,442,513,575),('MOTUL',partners[k][0],partners[k][1],'OMP')):
                t(x,261,label,8,ink,'bold')
        if k in ('r8rowe','r8cat','r8snap','f296piloti','rcfgt3',
                 'amgcamo','hart','hgold','vantagegt3','m4gt388'):
            # Door sill sponsors stop ahead of the rear arch. Print each
            # label separately so the right side retains the graphic order.
            start = 410 if k in ('m4gt388','vantagegt3') else 385
            brand,sticker = partners[k]
            team = {'m4gt388':'MICHELIN','rcfgt3':'premium',
                    'f296piloti':'PILOTI','r8rowe':'ADAC',
                    'vantagegt3':'ASTON MARTIN','hgold':'TGI','amgcamo':'H&R'}.get(k,'GT3')
            for j,(label,bg,ink) in enumerate([('MOTUL',red,white),(brand,black,white),
                                                (sticker,lemon,red),(team,navy,white)]):
                x = start+j*54
                r(x-25,234,51,15,bg)
                t(x,241,label,min(10,65/len(label)),ink,'bold')
            if k in ('r8snap','r8cat','hart','amgcamo'):
                x = {'r8snap':406,'r8cat':392,'hart':390,'amgcamo':410}[k]
                r(x,176,27,19,white)
                t(x+13,185,'GT3',10,black,'bold')
            if k=='m4gt388':
                p(jade,289,170,309,165,320,222,300,226)
                t(311,202,'GT',12)
        if k in ('f296oro','f296rosso','gt3rsakura','gt3reva','m4gt3','amgrowe','nismogt3','hevo2','huracan','r8lms'):
            name = partners[k][0] if k in partners else 'RACING TEAM'
            t(486,240,'PIRELLI      •      MOTUL      •      '+name,11,white,'bold',1)
            if k=='huracan':
                r(889,151,67,16,gold)
                t(922,159,'PIRELLI',12,red,'bold')
            elif k=='r8lms':
                r(899,151,37,16,gold)
                t(917,159,'PIRELLI',8,red,'bold')
            else:
                r(883,151,52,16,gold)
                t(909,159,'PIRELLI',10,red,'bold')

    def hood_mark(self,x,y,label,size,ink=white,style='bold',bg=None):
        # X points towards the rear, Y towards the driver's right. Lay
        # the type across the car, readable from in front of the bumper.
        font = face(round(size*self.scale),style)
        a,b,c,d = font.getbbox(label)
        w,h = c-a,d-b
        pad = max(3,h//6)
        mark = Image.new('RGBA',(w+2*pad,h+2*pad),bg)
        ImageDraw.Draw(mark).text((pad-a,pad-b),label,font=font,fill=ink)
        mark = mark.transpose(Image.Transpose.TRANSVERSE)
        u,v = self.xy(x,y)
        self.tile.paste(mark,(u-mark.width//2,v-mark.height//2),mark)

    def hood_number(self,x,y,k):
        number,_,_,bar = race[k]
        bg = {'m4gt388':red,'m720gt3':scarlet,'z06gt3':red,'f296piloti':jade,
              'r8rowe':white,'hart':'#ce4118','hgold':white}.get(k,white)
        self.rect(x-26,y-28,52,56,black)
        self.rect(x-24,y-26,48,52,bg)
        self.hood_mark(x-5,y,number,30,black if bg==white else white,'narrow')
        self.rect(x+14,y-26,10,52,navy if bar!=navy else red)
        self.hood_mark(x+19,y,'GT3',9)

    def top(self,k):
        p,t,l,r = self.poly,self.hood_mark,self.line,self.rect
        if k=='m4gt388':
            for s in (-1,1):
                p(blue,28,150+s*68,149,150+s*89,311,150+s*143,282,150+s*150,109,150+s*109)
                l(blue,4,65,150+s*66,215,150+s*102,292,150+s*133)
                t(162,150+s*103,'MICHELIN',10,white,'sport',blue)
            t(61,150,'LIQUI MOLY',18,blue,'bold')
            t(174,150,'MOLY',16,white,'bold',red)
            t(193,150,'LIQUI',16,white,'bold',blue)
            self.hood_number(239,150,k)
        elif k=='r8rowe':
            p(white,136,0,245,0,634,300,510,300)
            p(navy,0,45,323,81,346,229,80,187)
            t(59,150,'ROWE',31)
            for y in (57,243):
                t(107,y,'HYLO',13,white,'bold',navy)
            self.hood_number(221,150,k)
            for s in (-1,1):
                l('#80ccff',3,61,150+s*58,186,150+s*85,299,150+s*121)
                p('#2566a2',63,150+s*68,103,150+s*89,82,150+s*73)
        elif k in ('r8snap','r8cat'):
            p(black if k=='r8snap' else '#d24207',0,0,364,0,281,300,0,300)
            t(526,154,'S' if k=='r8snap' else '68',108,white,'bold')
            t(66,150,'Snap-on' if k=='r8snap' else 'HARMONY',21,white,'sport')
            self.hood_number(198,77,k)
        elif k=='f296piloti':
            p(red,68,89,331,21,436,0,417,300,318,292,68,209)
            for y,col in [(126,jade),(143,white),(160,red)]:
                r(32,y,265,17,col)
            self.hood_number(190,232,k)
            for y in (53,247):
                l(red,3,16,y,74,y,89,y+(4 if y<150 else -4))
                t(106,y,'V-Power',11,red,'sport',white)
            t(69,150,'PILOTI',15,black,'bold',white)
            t(201,150,'RICHARD MILLE',12,white,'narrow',black)
            for j,c in enumerate((jade,white,red)):
                r(129,64+7*j,17,7,c)
        elif k=='nismo23':
            r(0,173,1000,13,red)
            t(96,136,'nismo',19,black,'bold')
            r(0,169,1000,2,'#870f1b')
            r(0,188,1000,2,'#870f1b')
            for j in range(4):
                p(red,136+j*24,189,149+j*24,189,140+j*24,201,127+j*24,201)
        elif k=='hgold':
            r(0,0,302,300,'#d6aa46')
            t(77,150,'TGI',37,black,'bold')
            t(47,150,'GRT',13,black,'sport',white)
            for y in (46,244):
                l(gold,6,0,150,234,y,612,y,966,150)
            p(black,110,133,217,69,264,74,264,226,217,231,110,167)
            r(100,144,617,12,red)
            r(100,148,617,4,white)
            # Smaller offset plate fits between the outer extractor and the wheel louvres.
            r(125,226,50,41,black)
            r(126,227,48,39,white)
            t(150,246,'63',24,black,'narrow')
            t(168,246,'DEKRA',9,white,'bold',jade)
            t(132,246,'ADAC',9,black,'bold',lemon)
            t(133,57,'brose',15,black,'sport')
        elif k=='hart':
            r(313,0,455,300,white)
            l(lemon,23,76,271,207,202,339,231,537,84,766,133,961,23)
            p(black,0,0,160,0,43,145,154,300,0,300)
            t(554,152,'63',72,black,'bold')
            self.hood_number(201,150,k)
        elif k=='amgcamo':
            self.camo()
            self.dot(226,101,75,lemon)
            self.hood_number(197,153,k)
            t(77,150,'UNDEFEATED',17)
            for j in range(5):
                l(white,6,824+j*14,187,865+j*14,114)
            l(white,5,838,126,917,186)
            for y in (39,261):
                t(147,y,'AMG',13,white,'sport',black)
            for j in range(5):
                l(white,7,478+j*13,193,525+j*13,115)
            l(white,6,483,119,596,188)
        elif k=='z06gt3':
            r(322,84,349,132,black)
            p(black,657,0,1000,0,1000,300,657,300,745,228,745,72)
            l(lemon,9,853,89,899,150,853,211)
            for s in (-1,1):
                l(lemon,4,880,150+s*61,926,150)
                p('#30333a',737,150+s*101,789,150+s*65,814,150+s*65,762,150+s*101)
                l(black,3,102,150+s*26,161,150+s*40,282,150+s*57)
            self.hood_number(218,225,k)
            t(78,150,'CORVETTE',16,black)
            for j,color in enumerate((red,white,navy)):
                r(173+6*j,64,6,34,color)
            p(black,167,117,251,90,283,132,283,180,243,204,167,186)
            t(225,150,'OSHKOSH',14)
            p(black,46,131,46,141,37,151,46,161,46,171,31,151)
        elif k=='rcfgt3':
            for s in (-1,1):
                for j,w in enumerate((9,3,2)):
                    y = 150+s*(70+j*10)
                    l(navy if j!=1 else '#6178af',w,33,y,193,y+s*5,417,y+s*39,646,y+s*23,861,y+s*31)
            self.hood_number(166,150,k)
            t(79,151,'LEXUS',16,navy)
            for y in (70,230):
                t(115,y,'ROWE',12,red,'bold',white)
        elif k=='m720gt3':
            r(0,0,289,300,papaya)
            p('#242933',42,116,246,53,296,56,296,244,246,247,42,184)
            for s in (-1,1):
                l('#00b9e7',3,43,150+s*34,246,150+s*97,305,150+s*97)
                p(papaya,255,150+s*99,323,150+s*121,717,150+s*135,
                  795,150+s*150,253,150+s*150)
            t(82,150,'driveway.com',15,white,'sport')
            self.hood_number(191,237,k)
            t(224,150,'MOTUL',14,white,'sport',red)
        elif k=='vantagegt3':
            for y,w in [(105,2),(113,4),(121,6),(130,9),(141,18),(161,9),(173,6),(183,4),(193,2)]:
                r(0,y,1000,w,'#e6f426')
            self.hood_number(164,150,k)
            for y in (86,214):
                l(lemon,2,39,y,95,y,171,y,238,y)
            t(105,150,'comtoyou',14,black,'sport')
            for y in (53,247):
                t(154,y,'RACING',10,lemon,'sport')
        elif k=='mustang63':
            self.camo()
            for j in (0,90):
                self.rect(105+j,36,32,228,'#303823')
            for y in (37,263):
                r(129,y-18,121,39,black)
            for j in range(4):
                a = j*pi/2
                arm = []
                for x,y in ((-8,-8),(-17,-34),(17,-34),(8,-8)):
                    arm.extend((108+x*cos(a)-y*sin(a),150+x*sin(a)+y*cos(a)))
                p(white,*arm)
            r(99,141,18,18,white)
            self.hood_number(226,194,k)
            t(244,194,'RAVENOL',9,lemon,'bold',navy)
            t(204,194,'DEKRA',10,white,'bold',jade)
            t(59,150,'BUNDESWEHR',16,white,'bold','#263521')
            for y in (66,234):
                r(51,y-4,17,8,black)
                t(59,y,'↑',10,lemon)
            t(545,150,'MIT UNS DEN',20)
            t(514,150,'DIENST WAGEN',20)
        elif k=='su7prototype':
            r(0,145,1000,10,black)
        elif k in ('amgbull','amgrowe','senna','r8lms'):
            p(red,0,0,307,0,49,300,0,300)
            p(red,642,0,1000,0,1000,300,903,300)
            if k=='amgbull':
                self.dot(194,124,102,gold)
        elif k=='amgblk':
            for y in (74,217):
                r(0,y,1000,7,mint)
        elif k in ('gt3rsakura','gt3rconspit','gt3reva'):
            for y in (32,246):
                r(0,y,1000,22,white if k=='gt3rconspit' else lime if k=='gt3reva' else mint)
            if k=='gt3rsakura':
                for i in range(6):
                    self.blossom(141+16*i,169+23*sin(i),16)
        elif k in ('r35zero','nismogt3','huracan','hevo2'):
            for y in (0,204):
                p(blue,0,y,784,y+23,983,y+86,465,y+42,0,y+65)
                l(red if k=='nismogt3' else gold,6,0,y+71,695,y+28)
        elif k=='a3sport':
            r(333,0,388,300,black)
        elif k=='z4gt3':
            p(mint,0,0,324,0,147,300,0,300)
            r(135,0,22,300,'#e91b76')
        elif k=='f296oro':
            for side in (-1,1):
                r(0,150+side*9-6,1000,12,'#dba54a')
                r(0,150+side*19-1,1000,2,'#ffe299')
                p('#c89742',51,150+side*74,129,150+side*109,284,150+side*124,
                  146,150+side*103)
        elif k in ('f296rosso','m4gt3'):
            r(0,130,1000,26,lime if k=='m4gt3' else red)
        elif k=='bugattivgt':
            r(441,0,559,300,black)
            r(0,148,1000,4,black)
        elif k=='jaguarsv':
            t(118,150,'JAGUAR',18,black,'sport')
            t(101,150,'electrifies',12,'#10898f','script')
            for j in range(6):
                y = 118+12*j
                l('#323e43',1,316,y,264,y,224+j*7,y-13,199+j*8,y-13)
                self.dot(199+j*8,y-13,2,black)
        elif k=='fvision75':
            # Offset bonnet number on the silver show car.
            t(116,78,'75',43,'#a8acb0','sport')
        elif k=='tomahawkr':
            r(0,145,320,12,red)
            self.plate(173,144,'93',red)
        elif k=='mclarenvgt':
            for s in (-1,1):
                p('#abc0ce',0,150+s*150,0,150+s*95,166,150+s*75,265,150+s*79,344,150+s*110,355,150+s*150)
                p('#abc0ce',634,150+s*150,717,150+s*85,832,150+s*68,1000,150+s*90,1000,150+s*150)
                l('#ff8800',4,0,150+s*95,166,150+s*75,265,150+s*79,344,150+s*110,355,150+s*150)
                l('#ff8800',4,634,150+s*150,717,150+s*85,832,150+s*68,1000,150+s*90)
            t(79,150,'91',32,'#ff980e','sport')
        elif k=='corvettecxr':
            p(white,119,83,189,76,176,133,110,132)
            p('#eaa20d',160,82,182,79,172,131,155,131)
            t(139,111,'03',31,black,'sport')
            r(693,0,307,300,black)
        if k in ('amgrowe','amgblk','r8lms','nismogt3','m4gt3','z4gt3','hevo2',
                 'gt3rsakura','gt3rconspit','gt3reva','f296oro','f296rosso'):
            x = {'r8lms':223,'f296oro':214,'f296rosso':214,'hevo2':212}.get(k,201 if k.startswith('gt3r') else 182)
            self.hood_number(x,150,k)
            title = {'amgrowe':'ROWE','amgblk':'BLK','r8lms':'FAW Audi','nismogt3':'5ZIGEN',
                     'm4gt3':'BMW M','z4gt3':'GSR','hevo2':'FastFwd','gt3rconspit':'CONSPIT',
                     'gt3rsakura':'AR box','gt3reva':'EVA R','f296rosso':'VAJEV','f296oro':'72'}[k]
            ink = white if k in ('amgblk','m4gt3','gt3reva','f296rosso') else black if k=='f296oro' else navy
            t(81,150,title,22,ink,'sport')
        if k in ('r8rowe','f296piloti','z06gt3','hgold','z4gt3'):
            # Only the short panel between the two screens is painted.
            x = {'r8rowe':508,'f296piloti':487,'hgold':498,
                 'z06gt3':491,'z4gt3':571}[k]
            t(x,150,race[k][0],59,white if k in ('r8rowe','hgold','z06gt3','z4gt3') else black,'narrow')
        if k=='gt3rsakura':
            for y in (31,270):
                for i in range(12):
                    self.blossom(57+16*i,y+13*sin(i*2),8+i%4)
            t(104,150,'ALMOST REAL',10,navy,'sport')
            for y in (46,254):
                for j in range(4):
                    self.blossom(746+31*j,y+9*sin(2*j),10-j)
        if k=='z4gt3':
            l(white,7,0,35,186,221,346,283)
            l('#e91b76',4,0,30,186,216,346,278)
            t(54,150,'GOODSMILE RACING',11,navy,'sport')
            r(683,24,317,252,white)
            for i,color in enumerate((cyan,navy,'#e91b76')):
                p(color,693,36+i*16,1000,64+i*19,1000,84+i*19,693,53+i*16)


def rear_print(atlas,key):
    # These corners above the front wheels are outside both flank UVs.
    # Artwork has a gutter on all four sides to tolerate mip filtering.
    tile = Image.new('RGB',(1536,512))
    a = Island(tile,0,bases.get(key,white))
    if key in grid.entries:
        grid.rear(a,key)
    elif key in works.entries:
        works.rear(a,key)
    elif key in club.entries or key in festival.entries:
        club.rear(a,key)
    else:
        # Preserve the older longitudinal graphics across the boot fold.
        for x in range(1536):
            y = 1024+round(511*x/1535)
            a.draw.line((x,0,x,511),atlas.getpixel((1502,y)))
    panel = tile.resize((384,116),Image.Resampling.LANCZOS)
    for y in range(116):
        a0,a1 = panel.getpixel((0,y)),panel.getpixel((383,y))
        atlas.paste(a0,(0,y+8,8,y+9))
        atlas.paste(a1,(392,y+8,400,y+9))
    atlas.paste(panel,(8,8))
    for y,t in [(0,8),(124,123)]:
        atlas.paste(atlas.crop((0,t,400,t+1)).resize((400,8)),(0,y))
    if key not in partners:
        return
    brand = partners[key][0]
    d = ImageDraw.Draw(atlas)
    if key in ('suprasanyo','supradenso','brzstars','brzsilver'):
        bg = white if key!='brzstars' else navy
        d.rectangle((1137,512,1535,635),fill=bg)
        title = {'suprasanyo':'TOY·OTA','supradenso':'BRIDGESTONE','brzstars':'STI   /   12','brzsilver':'BRZ'}[key]
        d.text((1336,573),title,font=face(42 if key=='supradenso' else 56,'narrow'),
               anchor='mm',fill=white if bg==navy else black)
        return
    accent = {'gt3racid':club.acid,'gt3rbox':lemon,'m4panther':pink,'amg711':jade,
              'amgpudding':'#ffc149','amgredsuns':lemon,'m4robo':cyan,
              'gt3rtempo':cyan,'gt3rrex':gold,'m720gulf':papaya,'hwar':papaya,
              'gt3r75':'#8293b6','m4helix':lemon}.get(key,grid.accents.get(key,works.accents.get(key,race[key][3])))
    if accent==black:
        accent=red
    bg = blue if key=='gt3rbox' else navy if key=='gt3r75' else black
    d.rectangle((1136,512,1535,555),fill=bg)
    d.rectangle((1136,556,1535,584),fill=accent)
    n=min(31,int(22800/max(1,face(100,'sport').getlength(brand))))
    d.text((1336,533),brand,fill=white,font=face(n,'sport'),anchor='mm')
    for s in (-1,1):
        for j in range(3):
            x=1336+s*(127+22*j)
            c=red if s>0 and key=='gt3rbox' else accent
            d.polygon([(x,518),(x+14,518),(x+5,550),(x-9,550)],fill=c)


def gaha_atlas(atlas):
    """CHINA GT #6. All coordinates are pixels on the M4 race shell."""
    grey, carbon, ink, yellow = '#626969','#14191c','#0a0e11','#ffdd05'
    d = ImageDraw.Draw(atlas)
    d.rectangle((0,0,1535,1535),fill=grey)

    def print_mark(label, centre, size, color, hood=False, outline=False):
        # Shear the heavy face before resampling. The bonnet reads toward
        # the nose, across the two pins, perpendicular to the door prints.
        font = face(112,'bold')
        mask = Image.new('L',(round(font.getlength(label))+100,148))
        ImageDraw.Draw(mask).text((25,119),label,anchor='ls',font=font,fill=255)
        mask = mask.transform(mask.size,Image.Transform.AFFINE,(1,.32,-42,0,1,0))
        mask = mask.crop(mask.getbbox()).resize(size,Image.Resampling.LANCZOS)
        if hood:
            mask = mask.transpose(Image.Transpose.TRANSVERSE)
        x,y = centre[0]-mask.width//2,centre[1]-mask.height//2
        if outline:
            for dx,dy in ((-2,0),(2,0),(0,2),(0,-2),(-1,2),(1,2)):
                atlas.paste(ink,(x+dx,y+dy),mask)
        atlas.paste(color,(x,y),mask)

    team = 'GAHA RACING'
    for side in (0,1):
        flank = Island(Image.new('RGB',(1536,512)),side,grey)
        flank.poly(carbon,0,239,333,253,538,239,670,193,628,261,1000,235,1000,300,0,300)
        flank.line('#424b4c',3,322,247,517,235,661,190)
        # The shorter nose shifts both doors forward on the new atlas.
        flank.rect(336,146,69,69,carbon)
        flank.rect(336,146,69,14,'#d4d8d8')
        flank.text(371,153,'CHINA GT',10,ink)
        atlas.paste(flank.tile,(0,512*side))
        def at(x,y):
            u,v = flank.xy(x,y)
            return u,v+512*side
        print_mark('6',at(371,187),(54,72),yellow)
        print_mark(team,at(490,180),(230,27),white,outline=True)

    # Carbon roof and the outer wheel vents.
    d.rounded_rectangle((616,1119,1032,1441),radius=37,fill=carbon)
    for s in (-1,1):
        y = 1280+s*209
        d.rounded_rectangle((216,y-24,304,y+24),radius=9,fill=carbon)
        y = 1280+s*117
        d.rounded_rectangle((101,y-7,135,y+7),radius=6,fill=carbon)
        d.line((108,y,123,y),fill='#a12a35',width=3)
    print_mark(team,(118,1280),(217,27),white,hood=True,outline=True)
    d.rounded_rectangle((362,1119,395,1198),radius=4,fill=carbon)
    for i,c in enumerate((cyan,blue,red)):
        y = 1193-i*3
        d.polygon([(372,y),(372,y+2),(384,y-1),(384,y-3)],fill=c)
    print_mark('M Motorsport',(378,1151),(59,11),white,hood=True)
    # Dedicated rear lip, front-facing blade, sunstrip and timing displays.
    d.rectangle((1136,512,1535,584),fill=carbon)
    print_mark(team,(1336,534),(292,22),white)
    d.rectangle((0,1536,1535,1663),fill=ink)
    print_mark('6',(128,1576),(103,64),yellow)
    print_mark(team,(128,1640),(222,28),white)
    d.rectangle((260,1536,952,1663),fill='#d4d8d9')
    print_mark('CHINA GT',(606,1598),(465,64),ink)
    print_mark('GT3',(1035,1600),(108,39),white)
    print_mark('6',(1160,1600),(59,72),yellow)
    print_mark('GAHA',(1366,1639),(172,30),'#aeaba4')


def rs_stripe(island):
    """Wide slanted GT3 and outlined RS, reversing out of the black sill band."""
    if island.row==2:
        return
    # The side islands have opposite UV directions. Swap the band slope
    # while keeping the lettering readable on both sides.
    x0,x1 = sorted([island.xy(x,0)[0] for x in (350,660)])
    width = x1-x0
    scale = 4
    band = Image.new('L',(width*scale,80*scale))
    mark = Image.new('L',band.size)
    def xy(x,y):
        rise = (x/266 if island.row==0 else 1-x/266)*9
        return round(scale*width*x/266),round(scale*(10+2*y-rise))
    ImageDraw.Draw(band).polygon([xy(0,13),xy(266,13),xy(266,29),xy(0,29)],255)
    pen = ImageDraw.Draw(mark)
    def glyph(x,points,ink=255):
        pen.polygon([xy(x+u+.94*(22-v),v) for u,v in points],ink)

    glyph(17,[(40,1),(17,1),(9,2),(4,4),(1,8),(0,13),(2,18),(7,21),(15,22),
              (40,22),(40,10),(20,10),(20,14),(30,14),(30,18),(16,18),(11,16),
              (10,12),(11,8),(15,6),(21,5),(40,5)])
    glyph(60,[(0,1),(39,1),(39,5),(25,5),(25,22),(14,22),(14,5),(0,5)])
    glyph(101,[(1,1),(30,1),(36,2),(39,5),(38,9),(34,11),(39,13),(40,17),
               (37,20),(30,22),(0,22),(0,18),(25,18),(29,17),(29,14),(26,13),
               (9,13),(9,9),(25,9),(28,8),(28,6),(25,5),(1,5)])
    # Hollow strokes leave a thin line of the door colour inside each letter.
    glyph(149,[(0,22),(0,0),(32,0),(38,2),(41,6),(40,10),(36,13),(29,14),
               (43,22),(28,22),(15,12),(15,10),(27,10),(30,9),(30,5),(11,5),(11,22)])
    glyph(149,[(3,20),(3,2),(32,2),(38,4),(39,8),(36,11),(25,13),(36,20),
               (29,20),(18,12),(29,12),(32,9),(32,3),(8,3),(8,20)],0)
    glyph(193,[(41,0),(12,0),(5,1),(1,4),(0,8),(3,12),(10,13),(29,13),
               (29,17),(0,17),(0,22),(30,22),(37,21),(41,18),(42,14),(39,10),
               (32,9),(12,9),(12,5),(41,5)])
    glyph(193,[(39,2),(13,2),(6,3),(3,5),(3,8),(8,11),(12,11.5),(30,11.5),
               (32,14),(31,18),(28,19),(2,19),(2,20),(31,20),(38,18),(39,14),
               (36,11),(31,10.5),(12,10.5),(9,9),(9,5),(12,3),(39,3)],0)
    mask = ImageChops.difference(band,mark).resize((width,80),Image.Resampling.LANCZOS)
    island.tile.paste(black,(x0,341,x1,421),mask)


def mustang65(island,spec):
    """Register both door prints to the wheel centres in the 688 x 235 photo."""
    blue,cyan,ice = '#102c59','#00b8ef','#e9eff7'
    crimson = '#ce002e'
    if island.row==2:
        for side in (-1,1):
            def band(c,*coords):
                island.poly(c,*(v for x,y in zip(coords[::2],coords[1::2]) for v in (x,150+side*y)))
            band('#005aab',88,148,189,68,342,75,392,146)
            band(cyan,131,150,214,94,341,93,371,150)
            band(blue,81,116,204,74,338,87,344,91,212,81)
            band(ice,725,157,917,28,959,0,996,0,1000,156)
            band(crimson,848,153,974,0,1000,0,1000,158)
            for x in range(775,920,12):
                band(blue,x-56,154,x+55,32,x-48,154)
        island.text(185,150,'FORD',38,white)
        island.text(185,171,'PERFORMANCE',13,white)
        island.text(547,150,'65',81,white,'narrow')
        return

    ppm = 293/(2*spec['halfBase'])
    length = ppm*(spec['nose']+spec['tail'])
    def uv(x,y):
        # Remove camera roll before mapping onto the vertical UV island.
        return (1000*(x-328.5+ppm*spec['nose'])/length,
                300*(1-(211.4-.01*(x-328.5)-y)/(ppm*spec['roofHeight'])))
    def points(coords):
        return [v for x,y in zip(coords[::2],coords[1::2]) for v in uv(x,y)]
    def fill(c,*coords):
        island.poly(c,*points(coords))
    def stroke(c,w,*coords):
        island.line(c,w*1000/length,*points(coords))
    def word(x,y,label,size,c=white,style='sport'):
        island.text(*uv(x,y),label,size*1000/length,c,style)

    fill('#004993',133,127,233,97,317,114,308,151,250,167,226,146,198,125)
    fill(cyan,150,127,237,110,309,123,285,150,251,159,224,146,212,126)
    fill('#0058ab',222,146,247,146,276,153,273,168,245,172)
    fill(blue,163,136,183,126,197,121,214,122,221,151,224,168,195,158)
    for i in range(18):
        x = 257+3*i
        fill(blue,x,121,x+.55+i*.11,121,x+21,157,x+20-i*.12,157)
    stroke(crimson,1.6,156,121,194,119,199,117)
    fill(ice,352,173,444,171,444,181,390,184,264,186,264,174)
    fill(ice,399,169,404,161,417,157,436,143,430,158,425,170,415,175,405,175,414,164)
    fill(ice,377,162,386,170,377,169)
    fill(blue,380,166,383,169,380,169)
    # Side graphic follows the shoulder and fans into the rear haunch.
    fill(ice,390,131,459,121,512,105,609,101,610,181,475,179,452,136,423,133)
    fill(crimson,502,181,515,156,557,118,602,115,610,183)
    fill(blue,505,179,543,176,566,163,589,129,610,147,605,186,516,189)
    for i in range(28):
        x = 419+i*4.6
        fill(blue,x,132,x+46,88,x+50,88,x+4.3-i*.15,132)
    for i in range(8):
        x = 508+4.5*i
        fill(ice,x,161,x+35,121,x+38,121,x+1.4,161)
    stroke(blue,2.5,529,139,533,147)
    stroke(ice,2,540,157,549,151,545,165)
    island.dot(*uv(530,162),10,'#798499')
    word(530,162,'VP',4.5,blue,'bold')
    word(545,185,'ALCON',5.7)
    for i in range(6):
        x = 343+3.7*i
        fill(ice,x,174,x+12,161,x+1.5,174)
    stroke(ice,2.1,265,174,364,173,370,171,371,159,369,152,365,147,359,143,
           354,142,344,146,333,153,330,157,324,157,320,153,321,149,326,144,
           333,134,341,126,350,119,351,124,365,117,364,121,384,117,382,120,
           400,119,396,124,401,125,394,129,418,128,450,124,478,124)
    stroke(ice,2,368,170,370,177,389,178)
    fill(ice,75,160,90,161,96,164,108,184,149,184,150,190,105,191,94,168,90,165,75,164)
    fill('#0b1019',95,192,148,192,148,199,95,199)
    # Readable number and partner names on both sides of the car.
    fill(white,271.5,132.5,309.5,132.5,309.5,171,271.5,171)
    fill('#db0020',272,138,309,138,309,160,272,160)
    word(290.5,135.3,'WeatherTech',4.1,black,'bold')
    word(290.5,149,'65',22,white,'narrow')
    fill(blue,273,161,291,161,291,170,273,170)
    word(282,165.5,'IMSA',5)
    word(300,165.5,'GT D',5.3,blue,'bold')
    flip = 1 if island.row==0 else -1
    word(310-27*flip,178,'FORD',6.1,blue)
    word(310+11*flip,178,'PERFORMANCE',5.6,'#c01832')
    word(243,174,'sparco',5.7)
    word(118,195,'MICHELIN',4.8)
    word(410,178,'MOTORCRAFT',4.2,blue)
    word(361,80,'F O R D   P E R F O R M A N C E',3.1)
    for x in (329,397):
        stroke(crimson,2.3,x,81,x+3,81)
        stroke(white,2.3,x+3,81,x+5,81)
    island.dot(*uv(239,161),11.6,'#b8c0cb')
    word(239,161,'VP',5.5,blue,'bold')


formula = json.loads((root/'src/content/formula-wraps.json').read_text())
for entry in [*lineup.values(), {'type':'formula', 'liveries':formula}]:
    if '--rear-print' in sys.argv and not entry.get('rearPrint'):
        continue
    if '--gt3-only' in sys.argv and entry['type']!='GT3':
        continue
    for key in entry['liveries']:
        if '--only' in sys.argv and key!=sys.argv[sys.argv.index('--only')+1]:
            continue
        if '--grid' in sys.argv and key not in grid.collection:
            continue
        if '--works' in sys.argv and key not in works.entries:
            continue
        if '--festival' in sys.argv and key not in festival.entries and key not in club.entries and key not in formula:
            continue
        atlas = Image.new('RGB',(1536,1664))
        if key=='m4gaha':
            gaha_atlas(atlas)
            atlas.save(out/(key+'.webp'),lossless=True,method=3)
            continue
        for row in range(3):
            tile = Image.new('RGB',(1536,512))
            island = Island(tile,row,bases.get(key,white))
            if key=='mustanggt3':
                mustang65(island,entry['spec'])
            elif key in ('gt3rs','gt3rsmist'):
                rs_stripe(island)
            elif key in grid.entries:
                (grid.side if row<2 else grid.deck)(island,key)
            elif key in works.entries:
                (works.side if row<2 else works.deck)(island,key)
            elif key in club.entries:
                (club.side if row<2 else club.deck)(island,key)
            elif key in festival.entries or key in formula:
                festival.paint(island,key)
            elif row<2:
                island.flank(key)
            else:
                island.top(key)
            if key in grid.collection:
                grid.details(island,key)
            atlas.paste(tile,(0,row*512))
        labels(atlas,key)
        if key in formula:
            festival.formula_wing(ImageDraw.Draw(atlas),key,face(112,'sport'))
        if entry.get('rearPrint'):
            rear_print(atlas,key)
        atlas.save(out/(key+'.webp'),lossless=True,method=3)

