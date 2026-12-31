"""Alat-inspired island terminal. The lane grid stays aligned with the driving graph."""
from forms import *
import random
rng=random.Random(143)
sea='075472'
concrete='526476'
slate='243649'
haze='4284a2'
ice='62e6ff'
orange='ec6425'
window='284d69'
cargo=['c94121','28809a','e39c32','255393','da5530','208079','acb7bd']
instances={name:[] for name in ('terrace','signal','refinery')}
lamps=[]
def pane(name,x,y,z,w,h,c,k=1):
    panel(name,[(x-w/2,y,z-h/2),(x+w/2,y,z-h/2),(x+w/2,y,z+h/2),(x-w/2,y,z+h/2)],c,k)
def level(name,z,w,d,h,c,k=11,r=.4):
    box(name,(0,0,z+h*.5),(w,d,h),c,k,r)
def prefab():
    start('terrace')
    level('Podium',.2,14.8,8.84,3.24,slate,11,.87)
    for i in range(7):
        z=3.44+i*2.47
        w=13-i*.62
        level('Balcony',z,w+.72,8.4,.24,'b5b5a7',11,.98)
        level('Curtain wall',z+.24,w,7.42,2.23,window,12,.905)
        for s in [-1,1]:
            if i in [0,3,6]:pane('Floor lighting',0,s*4.211,z+.155,w-1.42,.062,ice)
            for j in range(-3,4):
                box('Mullions',(j*(w-2)/7,s*3.727,z+1.32),(.083,.12,2.24),concrete)
                if rng.random()>.56:pane('Occupied',j*(w-2)/7+.37,s*3.82,z+1.39,.508,.98,rng.choice(['ffa55b','69bdda','ffdc88']))
    level('Roof',20.73,10.15,8.12,.34,chrome)
    level('Plant',21.07,5.89,5.32,1.65,slate)
    for s in [-1,1]:
        for j in [-1,1]:
            box('Exoskeleton',(s*4.02,j*4.34,10.6),(.22,.23,20.73),'dc8450')
        pane('Lobby',0,s*4.45,1.83,10,2.4,haze,4)
        box('Canopy',(0,s*4.67,2.97),(7,.96,.19),concrete)
        pane('Lobby lighting',0,s*5.155,2.92,6.7,.076,gold)
    start('signal')
    level('Control base',.2,14.5,8.6,3.21,'364859',11,.55)
    level('Awning',3.41,15.25,9.09,.39,orange,11,.9)
    for s in (-1,1):
        for j in range(-3,4):pane('Dispatch windows',1.68*j,s*4.31,2.19,1.4,1.19,ice if j%3==0 else window,1 if j%3==0 else 4)
    cylinder('Tower shaft',(0,0,7.85),3.69,8.1,concrete,11,12,'z',.58)
    for i in range(6):cylinder('Collar',(0,0,5.5+i),3.55-.173*i,.158,slate,11,12)
    cylinder('Operations deck',(0,0,12.48),2.11,1.86,orange,11,16,'z',2.04)
    cylinder('Lookout',(0,0,14.51),4.28,2.26,window,4,16,'z',1.073)
    for i in range(16):
        t=i*pi/8
        bar('Glazing supports',(4.28*cos(t),4.28*sin(t),13.38),(4.605*cos(t),4.605*sin(t),15.63),.113,slate)
    for z,c,k,r in [(13.34,gold,1,4.369),(15.66,ice,1,4.74),(15.84,concrete,11,4.86),(16.12,ink,11,3.82)]:
        cylinder('Fascia',(0,0,z),r,.18,c,k,16)
    cylinder('Radar plinth',(0,0,16.84),1.1,1.41,'c6d5d5')
    cylinder('Radio',(0,0,19),.083,3.81,chrome)
    cylinder('Flight beacon',(0,0,21),.14,.28,red,1)
    box('Radar',(0,0,18.03),(4.34,.34,.61),'e5d3b8',11,.12)
    start('refinery')
    level('Bund',.2,15.4,9.2,.36,'566673')
    for s,h in [(-1,6.62),(1,9.24)]:
        x=3.48*s
        cylinder('Tank',(x,0,.53+h/2),3.14,h,'9eaab1',11,20)
        cylinder('Conical lid',(x,0,h+.75),3.21,.47,chrome,11,20,'z',.36)
        for z in [.83,1.35,h-1,h,h+.51]:
            cylinder('Bands',(x,0,z),3.182,.13,slate,11,20)
        cylinder('Safety band',(x,0,h-.45),3.17,.69,orange,11,20)
        cylinder('Top lights',(x,0,h+.39),3.196,.092,gold,1,20)
        for dx in [-.33,.33]:bar('Ladder',(x+dx,-3.245,.7),(x+dx,-3.245,h+1.32),.066,orange)
        for i in range(int(h*2)):bar('Rung',(x-.34,-3.26,1+i*.5),(x+.34,-3.26,1+i*.5),.055,alloy)
    for i in range(3):
        y=3.41+i*.353
        path('Transfer pipes',[(-5,y,.56),(-5,y,2+i*.452),(6,y,2+i*.452),(6,y,.56)],.21,orange if i==1 else chrome)
    start('Lamp')
    box('Post',(0,0,2.64),(.14,.14,5.28),slate)
    bar('Arm',(0,0,4.83),(0,1.386,5.25),.11,chrome)
    box('Fixture',(0,1.378,5.19),(.42,.98,.172),slate)
    box('Lamp',(0,1.378,5.087),(.35,.91,.04),'ffe4af',1)

def container(x,y,z,c,detail=True):
    box('Freight',(x,y,z+1.2),(6.12,2.32,2.4),c,11)
    for s in [-1,1]:
        box('Rails',(x,y+s*1.14,z+2.389),(6.18,.123,.13),slate)
        if detail:
            for j in range(-5,6):box('Ribs',(x+.531*j,y+s*1.164,z+1.2),(.069,.053,2.22),c,11)
            pane('Freight code',x-2,y+s*1.213,z+1.74,.763,.33,'eee0b1',0)
            for t in [-.71,.71]:box('Locks',(x+s*3.082,y+t,z+1.227),(.072,.081,2.25),chrome,3)

def depot(x,y,k):
    if k in instances:
        instances[k].append((x,y,0))
    elif k=='yard':
        for i in [-1,1]:
            for j in [-1,0,1]:
                for h in range(rng.randint(1,3)):container(x+i*3.25,y+j*2.85,.23+2.47*h,rng.choice(cargo),j!=0)
    else:
        h=rng.choice([4.46,5.6,6.3])
        box('Depot',(x,y,.215+h*.5),(14.57,8.65,h),slate,11,.182)
        for s in [-1,1]:
            bar('Eaves',(x-7.46,y+s*4.48,h+.2),(x+7.46,y+s*4.48,h+.2),.153,orange)
            panel('Roof',[(x-7.47,y+s*4.53,h+.23),(x+7.47,y+s*4.53,h+.23),(x+7.47,y,h+2.13),(x-7.47,y,h+2.13)],'526e8c',11)
            panel('Gable',[(x+s*7.283,y-4.32,h+.19),(x+s*7.283,y+4.32,h+.19),(x+s*7.283,y,h+2.118)],slate,11)
            for i in range(-7,8):
                bar('Roof rib',(x+i,y+s*4.54,h+.26),(x+i,y,h+2.18),.063,alloy)
            for a in [-4.7,0,4.7]:
                pane('Loading bay',x+a,y+s*4.34,1.73,3.88,3.05,ink,0)
                for dz in range(6):pane('Shutter',x+a,y+s*4.36,.65+dz*.405,3.56,.318,'364b5d',0)
                pane('Bay lamp',x+a,y+s*4.37,3.43,2.2,.113,gold)
                for j in [-1,1]:box('Bumper',(x+a+j*1.91,y+s*4.55,.71),(.153,.162,1.12),orange)
            for j in range(-4,5):box('Clerestory',(x+s*7.29,y+j*.82,h-.532),(.05,.707,.408),ice if j%3 else gold,1)

def bridge(y,large):
    x=122.5
    box('Span',(x,y,-.347),(17.22,8.54,.66),'465c70',11)
    for s in [-1,1]:
        dy=y+s*4.185
        box('Deck edge',(x,dy,-.312),(17.1,.46,.74),'ee762b',11)
        for i in range(-8,9,2):box('Rail post',(x+i,dy,.46),(.117,.12,.92),alloy)
        for z,c,k in [(.43,chrome,3),(.89,ice,1)]:box('Safety rail',(x,dy,z),(17,.105,.09),c,k)
        for dx in [-1,1]:
            a=x+dx*6.54
            box('Pier',(a,dy,-1.48),(.81,.912,3.1),concrete)
            if not large:continue
            top=(a+dx*.76,dy+s*.58,10.35)
            bar('Pylon',(a,dy,0),top,.582,'c9ccd2')
            bar('Pylon strip',(a,dy-s*.302,.37),(top[0],top[1]-s*.302,9.949),.079,gold,1)
            box('Nav light',top,(.273,.274,.332),red,1)
            for j in range(1,7):
                bar('Cable',(a+dx*(.79-.045*j),dy+s*.519,9.84-j*.45),
                    (a-dx*j*.977,dy,.144),.048,'a2bfc8',3)
        if large:bar('Header',(x-7.29,dy+s*.58,10),(x-7.29,y-s*4.78,10),.339,concrete) if s==1 else bar('Header',(x+7.29,dy+s*.58,10),(x+7.29,y-s*4.78,10),.339,concrete)

def crane(x,y,sign):
    for j in [-1,1]:
        for k in [-1,1]:
            bar('Gantry leg',(x+j*2.1,y+k*3.48,0),(x+j*1.12,y+k*1.776,12.33),.543,orange)
            box('Bogie',(x+j*2.1,y+k*3.45,.45),(1.3,2.1,.88),slate)
        bar('Cross tie',(x+j*1.42,y-2.64,7.33),(x+j*1.42,y+2.64,7.33),.38,orange)
    box('Slew deck',(x,y,12.2),(4.86,6.03,1.41),'e95a17')
    box('Crane cab',(x+sign*1.3,y,13.55),(2.03,3.82,1.53),window,4)
    for s in [-1,1]:
        bar('A-frame',(x-s*2,y,12.93),(x,y,20.2),.389,orange)
        for h in [14.65,15.81]:bar('Boom',(x-5*sign,y+s*.53,h),(x+15*sign,y+s*.53,h),.213,orange)
        for i in range(-5,15):bar('Lattice',(x+i*sign,y+s*.53,14.65+i%2*1.16),(x+(i+1)*sign,y+s*.53,15.81-i%2*1.16),.107,orange)
        for u in [-5,7,15]:bar('Stay',(x,y,20.2),(x+u*sign,y+s*.53,15.8),.09,alloy)
        bar('Hoist',(x+sign*9,y+s*.503,14.7),(x+sign*9,y+s*.503,6.39),.054,chrome)
    box('Spreader',(x+sign*9,y,6.25),(2.18,4.96,.28),gold)
    box('Beacon',(x,y,20.39),(.34,.34,.38),red,1)

def ship(x,y):
    # A moored feeder on the inner side of the launch course.
    for h,r,c in [(-.9,1.81,'b64026'),(.48,1.37,'1d3948')]:
        box('Hull',(x,y,h),(9.4,48.6,r),c,0,4.49)
    box('Gunwale',(x,y,1.28),(9.57,48.76,.23),chrome,3,4.45)
    for i in range(-5,6):
        for j in range(rng.randint(1,3)):container(x,y+i*2.62,1.412+2.47*j,rng.choice(cargo),False)
    box('Ship house',(x,y+18,4.8),(6.44,5.9,6.74),'d6d2bc',11,.45)
    box('Bridge glass',(x,y+18,8.42),(8.07,4.19,1.33),glass,4,.62)
    box('Bridge roof',(x,y+18,9.2),(8.22,4.33,.29),chrome,3,.26)
    cylinder('Ship mast',(x,y+18,11.06),.11,3.73,alloy)
    cylinder('Ship light',(x,y+18,12.92),.18,.31,gold,1)
    for s in [-1,1]:
        for i in range(-8,9):box('Porthole',(x+s*4.722,y+2*i,.659),(.084,.334,.258),gold,1)

def road(x,y,horiz):
    dx,dy=(1,0) if horiz else (0,-1)
    length=17 if horiz else 11
    def strip(a,b,z,l,w,c,k=0):
        u,v=x+dx*a-dy*b,y+dy*a+dx*b
        ww,hh=(l/2,w/2) if horiz else (w/2,l/2)
        panel('Pavement' if k==7 else 'Line paint',[(u-ww,v-hh,z),(u+ww,v-hh,z),(u+ww,v+hh,z),(u-ww,v+hh,z)],c,k)
    strip(0,0,0,length,8,'303a4b',7)
    for s in [-1,1]:
        strip(0,s*3.625,.011,length,.085,'ffc061')
        strip(0,s*3.474,.011,length,.038,'d59b45')
        strip(s*(length/2-.29),-s*1.812,.013,.144,3.41,'c7cacf')
    for i in range(-length//6+1,length//6+1):strip(i*3,0,.013,1.43,.11,'bdc3c6')
    if int(x+y)%4==0:
        for i in range(-4,5):strip(-length/2+1.36,.737*i,.017,1.488,.386,'aabaa9')

def skyline():
    start('Skyline')
    for i in range(58):
        if i in (11,12,13,14,42,43,44):continue
        t=i*2*pi/58
        x=85+158*cos(t)
        y=-75+141*sin(t)
        box('Breakwater',(x,y,-1.68),(23,24,4),slate,11,2.5)
        h=rng.uniform(9,34)
        w=rng.uniform(8,13)
        for j in [0,1]:
            box('Promenade tower',(x,y,.32+h*(.41+.5*j)),(w-2*j,w-2*j,h*(.82-.64*j)),window if i%2 else slate,12,1.16)
        for j in range(4):
            box('Ribbon',(x,y,.34+h*(.23+.192*j)),(w+.03,w+.03,.119),gold if i%3 else ice,1,1.167)
        if i%4==0:
            bar('Mast',(x,y,h),(x,y,h+5),.115,chrome)
            box('Red light',(x,y,h+5),(.288,.28,.33),red,1)
def build():
    prefab()
    skyline()
    start('Terminal')
    for x,w in [(58.25,113.5),(149.25,38.5)]:
        box('Quay',(x,-74.75,-1.45),(w,131,2.78),slate,11)
    for i,yy in enumerate([17.75,55.75,93.75,131.75]):bridge(-yy,i in (1,2))
    # Dispatch, warehouses, container yards, tanks and a hotel terrace.
    layout=['yyywS','wywTR','STwyy','Twwys','RwTyw','yywSy']
    names={'y':'yard','w':'depot','S':'signal','s':'signal','R':'refinery','T':'terrace'}
    for row in range(7):
        for col in range(7):
            x,y=10+25*col,-17.75-19*row
            panel('Junction',[(x+i,y+j,0) for i,j in [(-4,-4),(4,-4),(4,4),(-4,4)]],'303a4b',7)
            if col<6 and (col!=4 or row%2==0):road(x+12.5,y,True)
            if row<6:road(x,y-9.5,False)
            if col in (4,6) or row==6:continue
            a,b=x+12.5,y-9.5
            box('Kerb',(a,b,.061),(16.96,10.96,.311),concrete,11,.454)
            depot(a,b,names[layout[row][min(col,4)]])
            lamps.append((x+4.7,y-4.7,0))
    for x,sign in [(1.5,1),(168.5,-1)]:
        for i in range(22):
            y=-11.7-5.99*i
            box('Rubber fender',(x,y,-.69),(.491,.67,2.22),ink)
            box('Edge block',(x+sign*.56,y,.08),(.48,5.62,.26),concrete,11)
            cylinder('Cleat',(x+sign*.58,y,.342),.259,.57,orange,11,8)
            box('Quay light',(x+sign*.59,y,.683),(.387,.38,.16),ice if sign==1 else gold,1)
    for yy in [-9.58,-139.92]:
        for i in range(28):
            xx=4.6+i*5.94
            if 115<xx<130:continue
            box('Block',(xx,yy,.124),(5.67,.56,.36),slate)
            box('Guidelight',(xx,yy,.35),(.58,.184,.18),gold,1)
    for x in [114.56,130.44]:
        for y in [-36.75,-74.75,-112.75]:
            for i in range(-7,8):
                box('Bollard',(x,y+i*2,.394),(.176,.178,.91),orange)
                if i%2==0:box('Canal lamp',(x,y+i*2,.924),(.21,.22,.18),ice,1)
            box('Canal rail',(x,y,.742),(.155,28.7,.122),alloy)
    for y in [-32,-60,-90,-119]:crane(3.59,y,-1)
    for y in [-48,-93]:crane(166.44,y,1)
    ship(-5.38,-73)
    ship(175,-78)
    start('Water')
    box('Caspian',(83,-73,-1.565),(1100,1100,.5),sea,2)

def data():
    return {'terminal':packed('Terminal'),'skyline':packed('Skyline'),'lamp':packed('Lamp'),
            'buildings':{name:[packed(name),[[x,0,-y,0] for x,y,z in poses]] for name,poses in instances.items()},
            'lights':[[x,0,-y,0] for x,y,z in lamps]}
