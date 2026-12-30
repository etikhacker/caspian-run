"""Run with Blender in background mode. X is forward and Z is up."""
import bpy
import math
import json
from pathlib import Path
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
if not bpy.app.background:
    raise RuntimeError("Build with blender -b --factory-startup --python tools/build_car.py")
bpy.ops.wm.read_factory_settings(use_empty=True)
materials = {}
palette = dict(paint='ff5209', rim='ddc79b', trim='172232', glass='102c49',
               light='ddffff', tail='ff183c', rubber='0e1220', accent='ffb131',
               dark='080f1b', steel='6a889b', white='fbf4d8')
for tag, hx in palette.items():
    material = bpy.data.materials.new(tag)
    color = [pow(int(hx[i:i+2], 16)/255, 2.2) for i in (0,2,4)]+[1.]
    material.diffuse_color = color
    material.use_nodes = True
    bs = material.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value = color
    bs.inputs['Metallic'].default_value = .44 if tag in ('paint','steel','rim') else .1
    bs.inputs['Roughness'].default_value = .85 if tag=='rubber' else .16 if tag=='glass' else .25
    if tag in ('glass','paint'):
        bs.inputs['Coat Weight'].default_value=.64
        bs.inputs['Coat Roughness'].default_value=.12
    if tag in ('light','tail'):
        bs.inputs['Emission Color'].default_value = color
        bs.inputs['Emission Strength'].default_value = 3
    materials[tag] = material

def mesh(name, vertices, faces, color):
    data=bpy.data.meshes.new(name)
    data.from_pydata(vertices, [], faces)
    data.update()
    obj=bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    data.materials.append(materials[color])
    return obj

def loft(name, sections, color):
    verts=[]
    for x,w,z0,h,r in sections:
        verts.extend([(x,-w*.93,z0),(x,w*.93,z0),(x,w,h-r),
                      (x,w-r,h),(x,-w+r,h),(x,-w,h-r)])
    n=len(verts)
    faces=[tuple(reversed(range(6))), tuple(range(n-6,n))]
    for i in range(0,n-6,6):
        for j in range(6):
            a=i+j
            b=i+(j+1)%6
            faces.append((a,b,b+6,a+6))
    return mesh(name,verts,faces,color)

def block(name,color,x,y,z,a,b,c,pitch=0,roll=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z),rotation=(roll,pitch,0))
    obj=bpy.context.object
    obj.name=name
    obj.scale=(a,b,c)
    obj.data.materials.append(materials[color])
    return obj

from math import sin, cos, pi, sqrt

def skin(name, rings, mat, closed=True, caps=False):
    n=len(rings[0])
    faces=[]
    for i in range(len(rings)-1):
        for j in range(n if closed else n-1):
            a=i*n+j
            b=i*n+(j+1)%n
            faces.append((a,b,b+n,a+n))
    if caps:
        end=(len(rings)-1)*n
        faces.extend([tuple(reversed(range(n))),tuple(range(end,end+n))])
    obj=mesh(name,sum(rings,[]),faces,mat)
    for f in obj.data.polygons:
        f.use_smooth=len(f.vertices)==4
    return obj

# The GT's beltline rises over both axles. Cut the lower edge of each
# body section using the outer wheel radius, leaving room for the tires.
profile=[(-2.34,.79,.70),(-2.29,.94,.78),(-2.12,1.01,.84),(-1.73,1.07,.93),
 (-1.46,1.08,.965),(-1.13,1.035,.937),(-.78,.988,.86),(-.28,.956,.79),
 (.35,.97,.753),(.9,1.012,.787),(1.19,1.05,.851),(1.46,1.067,.892),
 (1.72,1.04,.83),(2.09,.958,.642),(2.31,.86,.535),(2.38,.73,.478)]
def surface(x):
    for (u,w0,h0),(v,w1,h1) in zip(profile,profile[1:]):
        if x<=v:
            t=(x-u)/(v-u)
            return (w0+(w1-w0)*t,h0+(h1-h0)*t)
    return profile[-1][1:]

def arch(x):
    return abs(abs(x)-1.46)
samples=sorted(set([r[0] for r in profile]+[round(k*1.46+.465*cos(j*pi/16),5) for j in range(17) for k in [-1,1]]))
rings=[]
for x in samples:
    w,h=surface(x)
    t=arch(x)
    floor=.192 if t>.46501 else .39+sqrt(max(0,.465**2-t*t))
    shoulder=max(h,floor+.075)
    half=[(0,h-.015),(.43*w,h-.025),(.63*w,h),(.8*w,shoulder+.035),(.915*w,shoulder+.011),
          (.979*w,shoulder-.03),(w,shoulder-.069),(w*.986,floor+.015),(w*.96,floor)]
    rings.append([(x,-y,z) for y,z in reversed(half[1:])]+[(x,y,z) for y,z in half])
skin('GT / flared monocoque',rings,'paint',False)
loft('Undertray',[(-2.31,.78,.14,.646,.032),(-2.0,.912,.12,.706,.05),
    (-1.86,.69,.126,.714,.052),(-1.01,.69,.125,.692,.059),
    (-.88,.94,.134,.698,.053),(.87,.94,.137,.663,.04),(.99,.689,.134,.645,.04),
    (1.94,.69,.14,.565,.04),(2.01,.885,.148,.56,.025),(2.36,.741,.125,.447,.04)],'trim')
# Curved panoramic glazing and a contrasting double bubble roof.
cabin=[(-1.85,.64,.913,.924),(-1.56,.75,.903,1.011),(-1.18,.815,.85,1.183),
       (-.806,.82,.813,1.306),(-.51,.84,.77,1.361),(-.04,.828,.76,1.355),
       (.236,.817,.739,1.309),(.52,.805,.752,1.18),(.873,.78,.764,.965),(1.125,.699,.79,.838)]
def canopy(x,w,b,h):
    return [(x,k*w,b+(h-b)*f) for k,f in [(-1,0),(-.979,.18),(-.869,.74),(-.791,.91),(-.64,.972),(-.38,.994),(0,1),(.38,.994),(.64,.972),(.791,.91),(.869,.74),(.979,.18),(1,0)]]
skin('Glazed canopy',[canopy(*r) for r in cabin],'glass',False)
skin('Black panoramic roof',[[ (x,y,z+.012) for x,y,z in canopy(*r)[3:10]] for r in cabin[3:7]],'dark',False)
for k in [-1,1]:
    skin('Canopy rail',[[(x,k*(w*a+.013),b+(h-b)*f+.01) for a,f in [(.764,.94),(.805,.93),(.857,.809)]] for x,w,b,h in cabin[2:]],'paint',False)
    skin('Flying buttress',[[(x,k*w*a,z) for a,z in [(1.003,b),(.978,b+(h-b)*.39),(.875,h-.028),(.766,h+.016)]] for x,w,b,h in cabin[:4]],'paint',False)
    block('Window divider','dark',-.58,k*.743,1.074,.06,.04,.543,0,k*.323)
    block('Side mirror stem','trim',.613,k*.902,.896,.085,.265,.043)
    block('Side mirror','paint',.608,k*1.052,.94,.19,.204,.076,.1)
    block('Mirror glass','steel',.511,k*1.052,.94,.015,.174,.055)
    # Contrasting side blades and window base.
    for col,points in [('trim',[(-.95,.25),(-.93,.731),(-.74,.63),(.86,.358),(.92,.22)]),
                       ('accent',[(-.92,.215),(-.86,.259),(.89,.273),(.86,.213)])]:
        mesh('Side blade',[(x,k*(surface(x)[0]+.012),z) for x,z in points], [tuple(range(len(points)))],col)
    block('Carbon sill','dark',0,k*.977,.16,1.92,.103,.086)
    block('Door handle','steel',-.59,k*.991,.743,.215,.024,.034)
    for j in range(3):
        block('Side gill','dark',.696+j*.075,k*1.015,.562,.048,.02,.192,-.31)
    # Hood channels and small heat extractors.
    skin('Hood inlay',[[(x,k*w*f,h-.011) for f in (.23,.32)] for x,w,h in profile[-5:]],'trim',False)
    for j in range(3):
        block('Vent','dark',1.296+j*.081,k*.489,.879+j*.013,.055,.191,.017,-.16)
    block('Rear lip post','trim',-2.13,k*.635,.903,.101,.043,.2,-.33)
    block('Diffuser end','trim',-2.27,k*.82,.23,.143,.163,.186)
    block('Exhaust housing','steel',-2.358,k*.622,.261,.13,.256,.104)
    block('Exhaust','dark',-2.432,k*.622,.261,.018,.218,.074)
    block('Intake','dark',2.336,k*.582,.324,.093,.291,.222)
    for j in range(3):
        block('Intake rib','steel',2.385,k*.588,.25+.066*j,.013,.23,.012)
    # Swept twin headlamp ribbons.
    for y0,y1,x0,x1,z0,z1 in [(.309,.684,2.39,2.341,.458,.533),(.684,.871,2.341,2.139,.533,.641)]:
        for col,dz,thick in [('dark',0,.068),('light',.023,.018),('light',-.027,.009)]:
            v=[]
            for x,y,z in [(x0,y0,z0),(x1,y1,z1)]:
                v.append([(x+(.014 if col=='dark' else .026),k*y,z+dz+u*thick) for u in [-1,1]])
            skin('Light bar',v,col,False)

block('Spoiler','trim',-2.186,0,1.021,.195,1.989,.05,.096)
block('Spoiler edge','accent',-2.28,0,1.038,.017,1.982,.022)
block('Rear panel','dark',-2.345,0,.588,.044,1.652,.273)
block('Horizon lamp','tail',-2.374,0,.681,.015,1.604,.033)
block('Rear valance','paint',-2.343,0,.397,.05,1.627,.089)
block('Plate','white',-2.377,0,.52,.024,.33,.087)
block('Center grille','dark',2.35,0,.316,.099,.814,.19)
block('Front blade','trim',2.321,0,.136,.201,1.789,.063)
block('Blade trim','accent',2.429,0,.151,.009,1.586,.022)
for i in range(-3,4):
    block('Diffuser fin','dark',-2.294,i*.147,.209,.22,.027,.19,-.21)
for k in [-1,1]:
    for i in range(4):
        block('Tail matrix','tail',-2.378,k*(.466+.094*i),.581,.024,.051,.089,-.1,k*.37)

# Directional diamond-cut wheels, concentric lip, tyre shoulder and brake rotor.
for axle in [-1.46,1.46]:
    for side in [-1,1]:
        def point(r,angle,y):
            return (axle+r*cos(angle),side*y,.391+r*sin(angle))
        def wheel(name,mat,section,n=28):
            rings=[[point(r,a*2*pi/n,y) for a in range(n)] for r,y in section]
            skin('Wheel / '+name,rings,mat)
        wheel('Tyre','rubber',[(.275,.737),(.37,.747),(.39,.79),(.39,1.001),(.366,1.04),(.304,1.046),(.275,.737)])
        wheel('Lip','rim',[(.312,1.041),(.313,1.053),(.296,1.055),(.288,1.039)])
        wheel('Rotor','steel',[(.261,1.016),(.259,1.023),(.029,1.023)])
        wheel('Hub','trim',[(.089,1.026),(.082,1.066),(.006,1.067)],16)
        wheel('Hub ring','accent',[(.058,1.07),(.043,1.071)],16)
        for a in range(8):
            t=a*pi/4
            for direction in [-1,1]:
                ring=[point(.07,t-.135,1.065),point(.07,t+.135,1.065),point(.299,t+.2*direction+.041,1.052),point(.299,t+.2*direction-.041,1.052)]
                mesh('Wheel / diamond spoke',ring,[(0,1,2,3)],'rim')
        # Arch follows the tire cut in the bodywork.
        arch_rings=[]
        for j in range(19):
            t=j*pi/18
            ring=[]
            for r,offset in [(.437,.009),(.451,.024),(.468,.017)]:
                x=axle+r*cos(t)
                ring.append((x,side*(surface(x)[0]+offset),.391+r*sin(t)))
            arch_rings.append(ring)
        skin('Fender flare',arch_rings,'paint',False)


# Bake all object transforms and quantize positions to millimetres.
# Each material has its own list of polygon indices to allow a second livery.
bpy.context.view_layer.update()
points,indices,faces=[],{},{}
for obj in bpy.context.scene.objects:
    geo=obj.data
    ids=[]
    for vertex in geo.vertices:
        v=obj.matrix_world @ vertex.co
        point=tuple(round(q*1000) for q in (v.x,v.z,-v.y))
        if point not in indices:
            indices[point]=len(points)
            points.append(point)
        ids.append(indices[point])
    tag=geo.materials[0].name
    group=faces.setdefault(('wheel_' if obj.name.startswith('Wheel /') else '')+tag,[])
    group.extend([[ids[i] for i in face.vertices] for face in geo.polygons])
payload=json.dumps(dict(points=points,faces=faces,colors=palette),separators=(',',':'))
(ROOT/'assets/coupe.js').write_text('// Generated by tools/build_car.py\nexport default '+payload+';\n',encoding='utf8')
print('CAR:',len(points),'vertices',sum(map(len,faces.values())),'polygons')
# Keep an editable authoring file, independent from the runtime.
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'assets/CaspianGT.blend'),compress=True)
