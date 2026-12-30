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
palette = dict(paint='ff601a', rim='e5ebef', trim='172232', glass='235070',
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
    bs.inputs['Roughness'].default_value = .27 if tag!='rubber' else .85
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

loft('Lower aero', [(-2.32,.93,.17,.37,.08),(-1.7,1.02,.14,.39,.06),
                    (1.75,1.01,.14,.37,.04),(2.4,.90,.13,.31,.04)],'trim')
loft('Coachwork', [(-2.29,.91,.31,.86,.07),(-1.8,1.02,.26,.98,.11),
                   (-1.12,1.01,.24,.99,.12),(.56,.96,.22,.87,.07),
                   (1.4,1.02,.23,.86,.09),(2.16,.98,.25,.68,.07),
                   (2.34,.86,.31,.57,.06)],'paint')
loft('Tinted canopy',[(-1.68,.83,.87,.98,.04),(-.79,.79,.84,1.4,.13),
                      (.29,.79,.8,1.4,.14),(1.14,.88,.78,.873,.045)],'glass')
loft('Roof panel',[(-.86,.69,1.36,1.406,.035),(.30,.69,1.36,1.425,.035)],'paint')
block('Roof stripe','trim',-.27,0,1.424,1.1,.32,.012,-.016)
block('Front intake','dark',2.34,0,.397,.044,1.18,.146)
block('Front lip','accent',2.377,0,.195,.065,1.79,.035)
block('Rear grille','dark',-2.298,0,.61,.035,1.77,.32)
block('Rear light bar','tail',-2.32,0,.69,.035,1.68,.056)
block('Plate','white',-2.329,0,.495,.03,.4,.12)
block('Wing','trim',-2.16,0,1.105,.31,2.04,.07,.07)
for i in range(4):
    block('Radiator slat','steel',2.367,0,.346+.033*i,.009,1.07,.009)
    block('Louvers','trim',-1.49+.145*i,0,1.079+.068*i,.077,1.47,.024,-.433)
for k in [-1,1]:
    block('Lamp housing','dark',2.237,k*.635,.639,.249,.479,.067,.51)
    block('LED','light',2.271,k*.635,.645,.108,.425,.054,.51)
    block('Hood vent','trim',1.471,k*.408,.85,.51,.199,.028,.225)
    block('Headlight lower','light',2.333,k*.719,.418,.05,.211,.029)
    block('Wing post','trim',-2.14,k*.61,.982,.086,.058,.239)
    block('Endplate','paint',-2.14,k*1.006,1.118,.36,.055,.17)
    block('C pillar','paint',-1.075,k*.781,1.138,.16,.102,.724,-.64)
    block('Window edge','trim',-.52,k*.786,1.115,.062,.051,.498,0,k*.197)
    block('Mirror','trim',.662,k*1.01,1.01,.207,.245,.117)
    block('Mirror cap','paint',.678,k*1.036,1.066,.21,.21,.034)
    block('Door cut','trim',-.07,k*.983,.525,1.86,.04,.099)
    block('Line','accent',-.07,k*1.012,.374,1.89,.032,.05)
    block('Tail','tail',-2.32,k*.675,.608,.04,.33,.046)
    block('Exhaust','steel',-2.332,k*.647,.272,.112,.29,.118)
    block('Exit','dark',-2.392,k*.647,.272,.018,.23,.088)
    for x in [-1.453,1.473]:
        for mat,radius,width,pos in [('rubber',.431,.327,.913),('trim',.32,.038,1.075),
                                     ('steel',.272,.025,1.098),('dark',.235,.024,1.112),
                                     ('accent',.087,.04,1.138)]:
            bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=radius, depth=width,
                location=(x,k*pos,.431),rotation=(math.pi/2,0,0))
            wheel=bpy.context.object
            wheel.name='Wheel '+mat
            wheel.data.materials.append(materials[mat])
        for a in range(5):
            block('Spoke','rim',x,1.132*k,.431,.53,.024,.039,a*math.pi/5)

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
    group=faces.setdefault(geo.materials[0].name,[])
    group.extend([[ids[i] for i in face.vertices] for face in geo.polygons])
payload=json.dumps(dict(points=points,faces=faces,colors=palette),separators=(',',':'))
(ROOT/'assets/coupe.js').write_text('// Generated by tools/build_car.py\nexport default '+payload+';\n',encoding='utf8')
print('CAR:',len(points),'vertices',sum(map(len,faces.values())),'polygons')
# Keep an editable authoring file, independent from the runtime.
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'assets/CaspianGT.blend'),compress=True)
