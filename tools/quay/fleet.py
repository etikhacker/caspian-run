"""Five vehicles with independent shells, glass, trim, rims and light signatures."""
from forms import *

# length / 2, half-width, belt, roof, colour, rear and front roof stations
spec={
    'GT':(2.355,1.052,.856,1.365,'ff620d',-.77,.17),
    'Unit':(2.35,1.044,1.089,1.799,'172d45',-1.75,.48),
    'Taxi':(2.137,.950,.939,1.536,'ffb017',-.90,.27),
    'Wagon':(2.188,.954,.937,1.507,'0c9399',-1.62,.28),
    'Sedan':(2.197,.961,.935,1.436,'ac2443',-.74,.16)
}
def wheels(model,side,stock=False):
    # Wheel object at local origin. Model front is +X.
    start(model)
    sport=model.startswith('GT.Rim')
    police=model.startswith('Unit.Rim')
    r=.348 if stock else .391
    depth=.106 if stock else .123
    inner=r*(.72 if stock else .705 if police else .776)
    n=24 if stock else 36
    def band(name,section,c,k=8):
        rings=[]
        for radius,y in section:
            rings.append([(radius*cos(2*pi*j/n),y,radius*sin(2*pi*j/n)) for j in range(n)])
        skin(name,rings,c,k,True,False,True)
    band('Tyre',[(inner,-depth),(r-.016,-depth),(r,-depth+.031),(r,depth-.031),
        (r-.016,depth),(inner,depth),(inner,-depth)],rubber)
    cylinder('Barrel',(0,0,0),inner,.145,ink,8,n,'y')
    for s in ([-1,1] if stock else [side]):
        d=depth*s
        band('Diamond cut lip',[(inner-.021,d),(inner-.009,d+s*.008),(inner,d+s*.007),(inner+.004,d-s*.004)],chrome)
        cylinder('Disc',(0,d-s*.042,0),inner*.84,.02,'58616a',8,n,'y')
        cylinder('Hub',(0,d,0),.071,.026,ink,8,16,'y')
        cylinder('Lock',(0,d+s*.015,0),.029,.009,chrome,8,10,'y')
        count=6 if stock else 8 if police else 5
        for j in range(count):
            a=j*2*pi/count
            for sign in ([-1,1] if sport else [1]):
                def pt(radius,angle,offset):
                    return (radius*cos(angle),d+s*offset,radius*sin(angle))
                off=.21*sign if sport else .07
                pts=[pt(.052,a-.21,-.001),pt(.052,a+.21,-.001),
                     pt(inner-.012,a+off+.066,.003),pt(inner-.012,a+off-.066,.003)]
                panel('Forged spoke',pts,chrome if not police else '7f95a7',8)
            if not stock:
                cylinder('Lug',(.048*cos(a),d+s*.015,.048*sin(a)),.008,.01,chrome,8,6,'y')
        if not stock:
            for j in range(3):
                a=j*.14
                panel('Rim index',[(rr*cos(t),d+s*.012,rr*sin(t)) for rr,t in
                    [(inner-.01,a),(inner+.008,a),(inner+.008,a+.14),(inner-.01,a+.14)]],blue if police else gold,9)
            for j in range(22):
                a=j*2*pi/22
                panel('Tread',[(r*cos(t),y,r*sin(t)) for y,t in [(-.078,a),(.078,a+.08),(.078,a+.105),(-.078,a+.025)]],'2b3441',8)

def car(name):
    start(name)
    L,W,B,H,body,ra,rb=spec[name]
    gt=name=='GT'
    cop=name=='Unit'
    long=cop or name=='Wagon'
    big=gt or cop
    A,R=(1.46,.391) if big else (1.285,.352)
    gap=R+.051
    floor=.192 if cop else .151
    # Fenders and arch cutouts share the suspension hard points.
    def waist(x):
        hood=max(0,x-.71)/(L-.71)
        tail=max(0,-x-1.54)/(L-1.54)
        over=max(0,1-((abs(x)-A)/.69)**2)**2
        w=W-(.066 if gt else .027)*(1-over)-.068*hood**4-.066*tail**4
        h=B-(.229 if gt else .123)*hood**2-.039*tail+.041*over
        return w,h
    samples=sorted(set(round(v,5) for v in [-L,-L+.07,-L+.22,-.78,-.45,0,.54,.79,L-.22,L-.07,L]+
                       [s*A+gap*cos(j*pi/14) for s in (-1,1) for j in range(15)]+
                       [s*(A+t*(gap+.009)) for t in (-1,1) for s in (-1,1)]))
    rings=[]
    for x in samples:
        w,h=waist(x)
        dist=abs(abs(x)-A)
        low=R+sqrt(max(0,gap*gap-dist*dist)) if dist<gap+.00001 else floor
        crest=max(low+.064,h+.028)
        side=[(w*.966,low),(w*.998,low+.02),(w,crest-.043),
              (w*.974,crest-.008),(w*.921,crest+.009),(w*.808,crest),(w*.67,h-.002),(w*.45,h-.017)]
        rings.append([(x,y,z) for y,z in side]+[(x,0,h-.006)]+[(x,-y,z) for y,z in reversed(side)])
    skin('Pressed body shell',rings,body,3,False,False,True)
    box('Chassis',(0,0,floor+.175),(2*L-.05,2*(W-.28),.37),ink,0,.09)
    for s in [-1,1]:
        xx=s*(L-.175)
        w,h=waist(s*L)
        box('Bumper',(xx,0,(h+floor)*.5-.01),(.36,w*2+.018,h-floor+.03),body,3,.085)
        box('Lower lip',(s*(L-.11),0,floor),(.33,2*w+.036,.078),ink,0,.08)
        for ax in [-A,A]:
            bands=[]
            for j in range(19):
                a=pi*j/18
                bands.append([(ax+rad*cos(a),s*(waist(ax+rad*cos(a))[0]+offset),R+rad*sin(a))
                              for rad,offset in [(gap-.006,-.064),(gap,.012),(gap+.029,.012),(gap+.045,-.012)]])
            skin('Arch surround',bands,ink if long else body,0 if long else 3,False,False,True)
        rocker=2*(A-gap)
        box('Rocker',(0,s*(W-.047),floor+.012),(rocker,.11,.117),ink,0,.05)
        box('Sill highlight',(0,s*(W+.01),floor+.051),(rocker-.04,.013,.02),chrome if not gt else gold,3)
    # Greenhouse, dark glass, crown and tapered pillars
    back=-L+.114 if long else (-1.91 if gt else -1.75)
    front=1.22 if cop else 1.105
    low=B-.02
    section=[(back,.80,B+.066),(ra-.17,.88,H-.114),(ra,.85,H-.032),
        (ra+.21,.839,H-.005),((ra+rb)/2,.843,H),(rb,.836,H-.018),
        (rb+.218,.844,H-.088),(front,.805,B+.021)]
    def v(x,w,z,side,f):
        return (x,side*W*(.898*(1-f)+w*.824*f),low+(z-.056-low)*f)
    rings=[]
    for x,w,z in section:
        half=[v(x,w,z,1,0),v(x,w,z,1,.23),v(x,w,z,1,.82),v(x,w,z,1,1),
              (x,W*w*.69,z-.023),(x,W*w*.37,z-.003)]
        rings.append(half+[(x,0,z)]+[(x,-y,h) for x,y,h in reversed(half)])
    skin('Glazing',rings,glass,4,False,False,True)
    roof=[[(x,y,z+.016) for x,y,z in line[3:10]] for line in rings[2:6]]
    skin('Roof',roof,ink if gt or name=='Taxi' else body,3,False,False,True)
    for s in [-1,1]:
        path('Roof cant rail',[v(x,w,z,s,1) for x,w,z in section],.049,body,3)
        path('Window trim',[(x,s*.901*W,B+.01) for x,w,z in section],.024,ink if gt else chrome,3)
        for x in ([-.61] if gt else [-.24]+([-1.15] if long else [])):
            bar('Pillar',(x,s*.905*W,B),(x-.055,s*.697*W,H-.061),.072,ink)
        skin('C pillar',[[(x,y+s*.013,z+.008) for x,y,z in [v(*q,s,f) for f in [0,.4,.82,1]]] for q in section[:3]],body,3,False)
        for x in ([-.55] if gt else [-.998,-.036]):
            box('Door pull',(x,s*(waist(x)[0]+.011),B-.104),(.204,.027,.033),chrome,3,.01)
        for x in ([-.77,.719] if gt else [-.174,.806]):
            bar('Door seam',(x,s*waist(x)[0],floor+.127),(x,s*waist(x)[0],B-.012),.011,ink)
        bar('Mirror stalk',(.69,s*.84*W,B+.017),(.622,s*1.018*W,B+.099),.055,ink)
        box('Mirror',(.633,s*1.05*W,B+.127),(.185,.218,.098),ink,0,.047)
        box('Mirror glass',(.54,s*1.05*W,B+.13),(.01,.151,.068),chrome,3)
        if long:
            bar('Roof rack',(ra+.08,.55*s,H+.053),(rb-.06,.55*s,H+.053),.043,chrome,3)
            for a in [ra+.12,rb-.10]:box('Rack foot',(a,.55*s,H+.017),(.122,.05,.064),ink)
        if gt:
            panel('Quarter intake',[(x,s*(waist(x)[0]+.013),z) for x,z in [(-.974,.24),(-.9,.663),(-.655,.567),(.523,.266)]],ink)
            for j in range(3):
                x=1.246+j*.097
                box('Bonnet louvre',(x,s*.535,waist(x)[1]+.001),(.049,.209,.027),ink,0,.017)
        if cop:
            panel('Patrol door',[(x,s*(waist(x)[0]+.009),z) for x,z in [(-.98,.29),(.927,.29),(.927,1.036),(-.98,1.036)]],'ebf5f9',3)
            for j in range(3):
                x=-.95+.19*j
                panel('Azure chevron',[(u,s*(W+.001),z) for u,z in [(x,.33),(x+.124,.33),(x+.55,.846),(x+.426,.846)]],'0059b5',3)
            box('Service stripe',(.058,s*(W+.002),.809),(1.89,.011,.082),'0a64be',3)
        if name=='Taxi':
            for t in range(2):
                for j in range(12):
                    box('Checker',(-.87+j*.145+t*.072,s*(W-.013),.629+t*.072),(.072,.018,.072),ink)

    # Fascias and light signatures
    box('Lamp mask',(-L-.009,0,B-.151),(.057,1.676,.229),ink,0,.017)
    box('Plate tray',(-L-.023,0,.449),(.038,.555,.181),ink)
    box('Number plate',(-L-.046,0,.452),(.012,.42,.104),'e4dcbe')
    for i in range(7):box('Serial',(-L-.054,(i-3)*.047,.452),(.006,.026,.056),ink)
    intakeWidth={'GT':1.04,'Unit':1.56,'Wagon':.87,'Taxi':1.25,'Sedan':1.1}[name]
    box('Intake',(L+.009,0,.389),(.053,intakeWidth,.355 if cop else .252),ink,0,.021)
    if not cop:
        for s in (-1,1):
            if gt:
                panel('Splitter vane',[(L+.069,s*y,z) for y,z in [(.38,.53),(.57,.526),(.706,.184),(.512,.183)]],body,3)
                panel('Nose blade',[(L+.074,s*y,z) for y,z in [(.48,.511),(.635,.467),(.829,.515),(.66,.525)]],ink)
                bar('Splitter accent',(L+.063,.47*s,.182),(L+.068,.86*s,.191),.028,gold,3)
            else:
                box('Air duct',(L+.042,s*.736,.328),(.04,.189,.129),ink,0,.018)
                bar('Running light',(L+.064,s*.654,.343),(L+.064,s*.811,.343),.014,white,1)
                bar('Upper grille accent',(L+.06,s*.01,.585),(L+.06,s*.403,.64),.033,chrome,3)
        for s in (-1,1):
            bar('Emblem',(L+.069,0,.532),(L+.069,s*.085,.571),.021,chrome,3)
    if name=='Wagon':
        bar('Diagonal',(L+.058,-.393,.477),(L+.058,.393,.306),.036,chrome,3)
    if name=='Sedan':
        for j in range(-6,7):box('Flute',(L+.046,j*.078,.391),(.012,.014,.236),chrome,3)
    for i in range(5):
        box('Grille',(L+.039,0,.294+.044*i),(.015,intakeWidth*.94,.013),'455567',3)
    for s in [-1,1]:
        if gt:
            for j in range(3):box('Air guide',(L+.058,s*.748,.301+j*.042),(.025,.174,.012),alloy,3)
            for x in [.482,.713]:
                cylinder('Lamp socket',(-L-.05,s*x,B-.164),.103,.037,alloy,0,24,'x')
                cylinder('Roundel',(-L-.077,s*x,B-.164),.089,.022,red,1,24,'x')
                cylinder('Centre',(-L-.092,s*x,B-.164),.057,.012,ink,0,24,'x')
            bar('Split rear blade',(-L-.05,s*.04,B-.099),(-L-.05,s*.338,B-.099),.022,red,1)
            cylinder('Exhaust',(-L-.042,s*.69,.256),.086,.135,chrome,3,18,'x')
            cylinder('Pipe',(-L-.115,s*.69,.256),.069,.019,ink,0,18,'x')
            box('Wing support',(-L+.138,s*.59,B+.11),(.122,.048,.247),ink,0,.017,(0,-.24,0))
            box('End plate',(-L+.083,s*.93,B+.238),(.243,.037,.116),ink)
            box('Side vent',(L+.04,s*.67,.371),(.03,.284,.172),ink)
        else:
            for j in range(2):
                box('Brake strip',(-L-.049,s*(.55+j*.10),B-.112-.067*j),(.026,.53-j*.18,.036),red,1)
            if long:
                bar('Vertical tail lamp',(-L-.03,s*.796,B-.13),(-L+.092,s*.771,B+.311),.056,red,1)
        # Headlamps with amber corner markers
        z=waist(L)[1]-.058
        if gt:
            x0=L-.14
            path('Corner signature',[(L+.058,s*.819,z+.034),(L-.053,s*.907,z+.047),(x0,s*.926,z+.085),(L-.35,s*.972,z+.136)],.028,white,1)
        box('Lamp housing',(L+.023,s*.607,z),(.045,.476,.133),ink,0,.014)
        box('Daylight',(L+.052,s*.602,z+.034),(.019,.424,.026),white,1)
        for j in range(3 if gt else 2):
            box('Projector',(L+.053,s*(.496+.115*j),z-.023),(.014,.083,.044),white,1)
        box('Turn signal',(L+.051,s*.827,z),(.02,.034,.082),gold,1)
        if cop:
            if s>0:box('Upper grille',(L+.019,0,.684),(.052,.739,.172),ink)
            bar('Push bumper',(L+.136,s*.474,.235),(L+.136,s*.474,.913),.075,ink)
            box('Grille strobe',(L+.064,s*.314,.672),(.028,.152,.057),red if s==1 else blue,5 if s==1 else 6)
    if gt:
        box('Airfoil',(-L+.11,0,B+.236),(.223,1.88,.044),ink,3,.039,(0,.103,0))
        for j in range(-3,4):box('Diffuser',(-L+.061,.14*j,.193),(.273,.026,.15),ink,0,0,(0,-.21,0))
    if cop:
        for z in [.33,.738]:box('Bull bar',(L+.148,0,z),(.065,1.06,.059),ink)
        box('Lightbar mount',(0,0,H+.062),(.325,1.42,.096),ink,0,.05)
        for i in range(10):
            box('Lightbar',(0,(i-4.5)*.139,H+.151),(.295,.132,.091),red if i<5 else blue,5 if i<5 else 6,.025)
        bar('Radio',(-1.32,0,H),(-1.43,0,H+.466),.013,ink)
    elif name=='Taxi':
        box('Taxi sign',(-.34,0,H+.091),(.24,.62,.183),'ffcc47',1,.04)
        for i in range(6):box('Sign stencil',(-.465,(i-2.5)*.079,H+.096),(.018,.038,.084),ink)
    elif long:
        box('Rear visor',(ra-.067,0,H-.005),(.235,1.54,.057),body,3,.062)
    else:
        box('Lip spoiler',(-L+.075,0,B-.009),(.164,1.63,.075),ink,3,.048)

def build():
    for model in spec:car(model)
    for name in ['GT','Unit']:
        for s in [-1,1]:wheels(name+'.Rim'+str(s),s)
    wheels('StreetWheel',1,True)

def vehicle(name):
    body=packed(name)
    for x in (-1.46,1.46):
        for s in (-1,1):
            for c,k,p,faces in packed(name+'.Rim'+str(s)):
                body.append([c,k,[[a+round(x*1000),b+391,d-s*940] for a,b,d in p],faces])
    return body
