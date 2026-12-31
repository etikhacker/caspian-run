"""Blender 5 headless model source. Local axes in metres: right, up, forward."""
from pathlib import Path
from math import sin, cos, pi, atan2, hypot
import gzip, json, bpy
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
models = {}
INK='111924'
DARK='243449'
METAL='91a4af'
ICE='46e5ff'
GOLD='ff9f37'
RED='ff2813'
GLASS='16304a'

def part(name):
    global mesh, parts
    mesh = models[name] = []
    parts = []

def add(obj, color, kind, bevel=0):
    if bevel:
        mod = obj.modifiers.new('Machined edges','BEVEL')
        mod.width = bevel
        mod.segments = 2
    parts.append((obj,color,kind))

def box(pos, size, color=INK, kind=0, bevel=0, angle=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=pos)
    ob=bpy.context.object
    for v in ob.data.vertices:
        v.co=Vector([v.co[i]*size[i] for i in range(3)])
    ob.rotation_euler.z=angle
    add(ob,color,kind,bevel)

def disc(pos, radius, depth, color, kind=0, axis=0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=radius,depth=depth,location=pos,rotation=(0,axis,0))
    add(bpy.context.object,color,kind,min(depth*.2,.006))

def ring(pos, radius, tube, color, kind=0, axis=0):
    bpy.ops.mesh.primitive_torus_add(major_segments=48,minor_segments=8,major_radius=radius,minor_radius=tube,
                                     location=pos,rotation=(0,axis,0))
    add(bpy.context.object,color,kind)

def beam(a,b,width,depth,color,kind=0):
    d=Vector(b)-Vector(a)
    box((Vector(a)+Vector(b))*.5,(width,depth,d.length),color,kind,min(.006,width*.18))
    parts[-1][0].rotation_euler=d.to_track_quat('Z','Y').to_euler()

def finish():
    deps=bpy.context.evaluated_depsgraph_get()
    for ob,color,k in parts:
        final=ob.evaluated_get(deps)
        data=final.to_mesh()
        data.calc_loop_triangles()
        pts=[[round(c*10000) for c in final.matrix_world@v.co] for v in data.vertices]
        mesh.append([color,k,pts,[list(t.vertices) for t in data.loop_triangles]])
        final.to_mesh_clear()
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)

part('Cabin')
box((.35,-.45,.96),(2.06,.39,.45),'172638',0,.065)
box((.35,-.28,.96),(2.02,.069,.38),DARK,0,.03)
box((.35,-.346,.729),(2.02,.038,.04),METAL,3,.012)
box((.35,-.322,.729),(2.02,.006,.027),ICE,1)
# Gauge binnacle with twin dials and a central digital speed readout.
box((0,-.25,.806),(.547,.223,.155),INK,0,.05)
box((0,-.237,.717),(.515,.174,.029),'08121c',4,.014)
for x in [-.149,.149]:
    disc((x,-.235,.693),.076,.018,INK)
    ring((x,-.235,.681),.074,.0045,METAL,3)
    for i in range(25):
        a=(215-i*10.4)*pi/180
        box((x+.061*cos(a),-.235+.061*sin(a),.679),(.012 if i%3==0 else .006,.0023,.002),
            RED if i>20 else ICE,1,0,a)
    disc((x,-.235,.664),.009,.008,METAL,3)
box((0,-.275,.694),(.079,.004,.002),GOLD,1)
for x in [-.398,.389,.65,1.1]:
    box((x,-.295,.71),(.208,.086,.039),INK,0,.012)
    for i in range(5):
        box((x,-.322+i*.013,.687),(.192,.004,.008),'647789',3)
    box((x,-.296,.676),(.026,.012,.009),METAL,3)
# Passenger console and a small backlit street map.
box((.52,-.454,.698),(.436,.219,.079),INK,0,.027)
box((.52,-.451,.654),(.407,.18,.014),'13324a',4,.006)
for j in range(10): box((.345+.038*j,-.45,.645),(.002,.164,.002),'296083',1)
for j in range(5): box((.52,-.52+.035*j,.644),(.38,.002,.002),'296083',1)
for x,y,w,h in [(.422,-.494,.006,.065),(.496,-.462,.151,.006),(.57,-.427,.006,.07),(.627,-.392,.116,.006)]:
    box((x,y,.642),(w,h,.002),ICE,1)
disc((.685,-.392,.639),.009,.003,GOLD,1)
for x in [-.64,1.34]:
    beam((x,-.29,.86),(x*.78+.07,.389,.26),.084,.095,DARK)
    box((x,-.4,.18),(.114,.35,1.34),INK,0,.045)
    box((x,-.232,.36),(.126,.008,.89),ICE,1)
box((.35,.353,.35),(1.93,.115,.67),INK,0,.041)
box((.34,-.415,1.91),(1.82,.076,1.39),'bc502a',3,.035)
for x in [-.28,.98]: box((x,-.37,1.93),(.035,.023,1.15),'622f23',3,.008)
finish()
part('Steering')
ring((0,0,0),.18,.022,'222e3d')
ring((0,0,-.018),.18,.003,'bd6c38',3)
for side in [-1,1]:
    box((side*.123,.008,0),(.113,.046,.038),DARK,0,.013,side*.13)
    box((side*.115,.006,-.019),(.072,.027,.012),METAL,3,.005,side*.13)
    for j in range(3): box((side*(.098+j*.014),.007,-.027),(.006,.009,.003),ICE,1)
    box((side*.139,.087,.021),(.032,.084,.011),METAL,3,.005)
box((0,-.116,0),(.046,.117,.03),METAL,3,.01)
disc((0,0,-.015),.073,.058,INK)
ring((0,0,-.047),.048,.003,METAL,3)
for s in [-1,1]: box((s*.014,.001,-.048),(.033,.006,.007),GOLD,1,0,s*.67)
box((0,.18,-.002),(.016,.047,.046),GOLD,1,.005)
finish()

def roof(z0,z1,tint):
    verts=[(s*w,y,z) for y,w,a,b in [(.86,.866,z0,z1),(1.42,.685,z0+.43,z1-.68)]
           for s,z in [(-1,a),(1,a),(1,b),(-1,b)]]
    data=bpy.data.meshes.new('Cabin glass')
    data.from_pydata(verts,[],[[i,(i+1)%4,4+(i+1)%4,4+i] for i in range(4)]+[[4,5,6,7]])
    ob=bpy.data.objects.new('Glass',data)
    bpy.context.collection.objects.link(ob)
    add(ob,GLASS,4)
    for j in range(4): beam(verts[j],verts[j+4],.071,.076,tint,3)
    box((0,1.438,(z0+z1-.25)/2),(1.44,.112,z1-z0-1.02),tint,3,.049)

for name,tint in [('Taxi','ec9927'),('Wagon','44a7ac'),('Sedan','833d5c')]:
    part(name)
    box((0,.571,0),(1.86,.624,4.34),tint,3,.129)
    box((0,.332,0),(1.89,.15,4.29),INK,0,.055)
    box((0,.854,.02),(1.838,.141,4.116),tint,3,.061)
    roof(-1.956 if name=='Wagon' else -1.594,1.328,tint)
    for side in [-1,1]:
        beam((side*.857,.899,-.13),(side*.682,1.438,-.13),.065,.07,INK)
        box((side*.933,.732,-.01),(.02,.032,3.95),INK)
        box((side*.94,.984,.87),(.228,.124,.234),tint,3,.043)
        for z in [-1.04,.067]: box((side*.934,.806,z),(.022,.032,.197),METAL,3)
        for z,col in [(2.158,'c5eaff'),(-2.158,RED)]:
            box((side*.65,.708,z),(.444,.147,.058),INK,0,.026)
            box((side*.65,.716,z*1.015),(.386,.058,.023),col,1,.009)
            box((side*.808,.51,z*.998),(.095,.038,.042),GOLD,1)
    box((0,.603,2.161),(.793,.202,.055),INK,0,.024)
    for j in range(5): box((0,.524+.038*j,2.195),(.728,.012,.009),METAL,3)
    box((0,.568,-2.179),(.42,.12,.021),METAL,3)
    if name=='Taxi':
        box((0,1.566,-.184),(.64,.18,.24),GOLD,1,.038)
        for j in range(7): box((-.243+j*.081,1.56,-.31),(.041,.055,.009),INK)
    if name=='Wagon':
        for s in [-1,1]: box((.57*s,1.52,-.44),(.06,.085,1.751),METAL,3,.016)
    finish()

part('StreetWheel')
disc((0,0,0),.348,.213,INK,0,pi/2)
for s in [-1,1]:
    ring((s*.106,0,0),.225,.017,'8a98a7',3,pi/2)
    disc((s*.112,0,0),.071,.027,METAL,3,pi/2)
    for i in range(7):
        a=i*2*pi/7
        beam((s*.115,0,0),(s*.115,.22*sin(a),.22*cos(a)),.036,.032,METAL,3)
finish()
output=Path(__file__).with_name('night.mesh.gz')
raw=json.dumps(models,separators=(',',':')).encode()
output.write_bytes(gzip.compress(raw,compresslevel=9,mtime=0))
print('Night models:',list(models),output.stat().st_size)
