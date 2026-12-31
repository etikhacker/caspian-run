"""Run from Blender background mode. See art/README.md."""
import bpy, sys, os
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
import studio as st
import fleet
from forms import *
if not bpy.app.background:raise RuntimeError('Use blender --background --factory-startup')
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else ['fleet','map','export']
fleet.build()
if 'fleet' in args:
    scene=st.empty()
    start('Hangar')
    box('Wet concrete',(0,0,-.052),(120,140,.1),'293745',7)
    box('Wall',(-9,0,5),(.28,80,10),'14263a')
    for i in range(-13,14):
        y=i*1.37
        box('Purlin',(-8.82,y,4.7),(.28,.21,10),'203551')
        if abs(i)%3==0:box('Service lights',(-8.62,y,2.75),(.06,.041,5.1),'99ddff',1)
    for i in [-1,1]:
        box('Crash rail',(-8.41,8.6*i,1.15),(.15,15.9,.083),gold,1)
        for j in range(16):
            box('Floor marks',(-4+j*.75,8.82*i,.003),(.45,.075,.005),'ffb95d')
    st.put('Hangar')
    for name,x,y,a in [('GT',3.5,0,-36),('Unit',.86,-3.95,28),('Wagon',.94,4.15,-25),
                       ('Taxi',-1.64,-7.95,28),('Sedan',-1.76,8.06,-32)]:
        st.vehicle(name,x,y,a,True)
    st.camera('Motor pool',(22.9,0,6.75),(.8,0,.78),40)
    st.area((3,-3,8),(0,0,0),1960,'ffe4bc',9,4)
    st.area((1,7,7),(0,3,0),1850,'ccecff',8,2)
    st.area((-5,0,5),(0,0,0),2450,'77bcff',14,1)
    st.area((6,0,4),(3,0,.7),480,'c4e6ff',8,.58)
    for i in [-1,1]:st.area((-1,i*10,3),(0,i*4,0),1150,'79baff' if i==1 else 'ff9b50',7,1.3)
    st.save('Caspian-Fleet')
    st.render('Motor-Pool')

if 'map' in args or 'export' in args:
    import docks
    docks.build()
if 'map' in args:
    scene=st.empty()
    for group in ['Terminal','Water','Skyline']:st.put(group,unique=True)
    for name,poses in docks.instances.items():
        for pos in poses:st.put(name,pos)
    for pos in docks.lamps:st.put('Lamp',pos)
    for name,x,y,a in [('GT',119.52,-56.84,2),('Unit',126.8,-53.75,180),('Taxi',139,-57.12,0),
                       ('Sedan',107.9,-36.14,-90),('Wagon',110.8,-46.73,90)]:
        st.vehicle(name,x,y,a)
    st.sun((36,-29,-32),1.76,'ffddae')
    st.sun((20,25,123),.69,'92bfff')
    for x,y,z in docks.lamps:
        st.area((x,y+1.41,4.94),(x-1,y+5,0),150,'ffb476',1.1)
    for x in [116,129]:
        for y in [-55.75,-93.75]:
            st.area((x,y,9.67),(x,y,0),632,'7cdcff',5.59,.32)
    st.area((119,-60,5),(119,-56,0),624,'ffb66b',4.3,1.43)
    st.area((121,-54,3.5),(118,-57,.5),263,'96e3ff',4.5,1.07)
    st.area((126,-53,2.5),(124,-54,.4),145,'2f79ff',1)
    st.area((126,-54,2.5),(124,-55,.4),112,'ff2841',1)
    for s in [-1,1]:
        st.area((117.07,-56.92+s*.565,.719),(116,-56.92+s*.68,0),25,'ff2532',.34)
    for x in [3,166]:
        for y in [-42,-83,-115]:
            st.area((x,y,18),(x,y,0),3093,'ffb160',8)
    drive=st.camera('02  •  Crossing',(113.48,-59.345,1.796),(120.29,-56.84,1.00),32)
    aerial=st.camera('01  •  Terminal',(195,-264,212),(85,-74.7,2),46,292)
    st.save('Caspian-Harbor')
    st.render('Terminal')
    scene.camera=drive
    st.render('Crossing')
if 'export' in args:
    st.empty()
    write_js(st.root/'assets/coupe.js',{key:fleet.vehicle(key) for key in ('GT','Unit')})
    write_js(st.root/'src/render/blocks.js',docks.data())
    import runpy
    runpy.run_path(str(st.root/'Unity/Models/build_night.py'))
    st.empty()
    st.vehicle('GT',0,0,0,True)
    st.camera('GT',(6.1,-5.3,2.7),(0,0,.75),48)
    st.area((2,-4,5),(0,0,0),760,'ffead3',6,2.5)
    st.area((-2,3,4),(0,0,0),920,'a1cfff',5,1.4)
    st.save('../assets/CaspianGT')
