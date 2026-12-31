import bpy, math, os
from mathutils import Vector
from forms import bank
from pathlib import Path
from functools import lru_cache
from collections import defaultdict

root=Path(__file__).resolve().parents[2]
out=root/'art'
out.mkdir(exist_ok=True)
def empty():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    material.cache_clear()
    model.cache_clear()
    s=bpy.context.scene
    s.render.engine='CYCLES'
    s.cycles.samples=int(os.getenv('PORT_SAMPLES','12'))
    s.cycles.use_denoising=True
    s.cycles.max_bounces=4
    s.cycles.glossy_bounces=3
    s.cycles.diffuse_bounces=1
    s.cycles.sample_clamp_indirect=6
    s.render.resolution_x=int(os.getenv('PORT_WIDTH','1600'))
    s.render.resolution_y=round(s.render.resolution_x*.5625)
    s.render.resolution_percentage=100
    s.render.image_settings.file_format='PNG'
    s.view_settings.view_transform='AgX'
    s.view_settings.look='AgX - Medium High Contrast'
    world=s.world=bpy.data.worlds.new('Marine blue')
    world.use_nodes=True
    world.node_tree.nodes['Background'].inputs[0].default_value=(.065,.113,.21,1)
    world.node_tree.nodes['Background'].inputs[1].default_value=.45
    return s

def rgb(c):
    return tuple((int(c[i:i+2],16)/255.)**2.2 for i in [0,2,4])
@lru_cache(None)
def material(c,k):
    mat=bpy.data.materials.new(c+' / '+str(k))
    mat.use_nodes=True
    tree=mat.node_tree
    bs=tree.nodes.get('Principled BSDF')
    color=rgb(c)+(1.,)
    mat.diffuse_color=color
    bs.inputs['Base Color'].default_value=color
    bs.inputs['Roughness'].default_value={3:.229,4:.122,8:.26,12:.193,7:.23}.get(k,.39)
    if k in [3,4,8,12] and c!='161b24':
        bs.inputs['Metallic'].default_value=.52 if k==3 else .78
        bs.inputs['Coat Weight'].default_value=.54
        bs.inputs['Coat Roughness'].default_value=.115
    if c=='161b24':bs.inputs['Roughness'].default_value=.65
    if k in [1,5,6,9]:
        bs.inputs['Emission Color'].default_value=color
        bs.inputs['Emission Strength'].default_value=2.9 if k==1 else 5.2 if k!=9 else .42
    if k in [7,2]:
        tex=tree.nodes.new('ShaderNodeTexNoise')
        tex.inputs['Scale'].default_value=3.8 if k==7 else 1.65
        tex.inputs['Detail'].default_value=5
        coord=tree.nodes.new('ShaderNodeTexCoord')
        stretch=tree.nodes.new('ShaderNodeVectorMath')
        stretch.operation='MULTIPLY'
        stretch.inputs[1].default_value=(1,1 if k==7 else 3.3,1)
        tree.links.new(coord.outputs['Object'],stretch.inputs[0])
        tree.links.new(stretch.outputs[0],tex.inputs['Vector'])
        bump=tree.nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value=.32 if k==7 else .65
        bump.inputs['Distance'].default_value=.025 if k==7 else .17
        tree.links.new(tex.outputs['Fac'],bump.inputs['Height'])
        tree.links.new(bump.outputs[0],bs.inputs['Normal'])
        bs.inputs['Metallic'].default_value=.44 if k==7 else .68
        if k==2:bs.inputs['Roughness'].default_value=.125
    return mat

@lru_cache(None)
def model(name):
    col=bpy.data.collections.new(name+' • parts')
    groups=defaultdict(list)
    for part in bank[name]:groups[part[0]].append(part)
    for title,parts in groups.items():
        verts=[]; faces=[]; ids=[]; mats=[]; sm=[]
        for _,v,f,c,k,soft in parts:
            m=material(c,k)
            if m not in mats:mats.append(m)
            start=len(verts)
            verts.extend(v)
            faces.extend(tuple(j+start for j in t) for t in f)
            ids.extend([mats.index(m)]*len(f))
            sm.extend([soft and len(t)==4 for t in f])
        data=bpy.data.meshes.new(title)
        data.from_pydata(verts,[],faces)
        data.update()
        if data.validate():raise ValueError('check topology '+name+' '+title)
        for m in mats:data.materials.append(m)
        data.polygons.foreach_set('material_index',ids)
        data.polygons.foreach_set('use_smooth',sm)
        ob=bpy.data.objects.new(title,data)
        col.objects.link(ob)
        if name in ['GT','Unit','Sedan','Wagon','Taxi'] and len(faces)>=6 and not any(sm) and title not in ['Roof','C pillar']:
            mod=ob.modifiers.new('Cast edge','BEVEL')
            mod.width=.006
            mod.segments=2
            mod.harden_normals=True
    return col
def put(name,pos=(0,0,0),angle=0,parent=None,unique=False):
    ob=bpy.data.objects.new(name,None)
    bpy.context.scene.collection.objects.link(ob)
    ob.empty_display_size=.22
    ob.location=pos
    ob.rotation_euler[2]=math.radians(angle)
    ob.parent=parent
    if unique:
        sub=bpy.data.collections.new(name+' • editable')
        bpy.context.scene.collection.children.link(sub)
        for piece in model(name).objects:
            o=piece.copy()
            o.parent=ob
            sub.objects.link(o)
    else:
        ob.instance_type='COLLECTION'
        ob.instance_collection=model(name)
    return ob
def vehicle(name,x,y,angle,editable=False,z=.012):
    base=put(name,(x,y,z),angle,unique=editable)
    big=name in ['GT','Unit']
    for ax in [-1,1]:
        for s in [-1,1]:
            wheel=put(name+'.Rim'+str(s) if big else 'StreetWheel',
                      (ax*(1.46 if big else 1.285),s*(.94 if big else .87),.391 if big else .352),0,base,editable)
            wheel.name=name+(' • front' if ax>0 else ' • rear')+(' left' if s>0 else ' right')
    return base
def look(o,target):o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
def camera(name,p,t,lens=42,ortho=0):
    data=bpy.data.cameras.new(name)
    ob=bpy.data.objects.new(name,data)
    bpy.context.scene.collection.objects.link(ob)
    data.lens=lens
    data.clip_end=1200
    if ortho:
        data.type='ORTHO'
        data.ortho_scale=ortho
    ob.location=p
    look(ob,t)
    bpy.context.scene.camera=ob
    return ob
def area(p,t,power,color,size,length=None):
    light=bpy.data.lights.new('Softbox','AREA')
    light.energy=power
    light.color=rgb(color)
    light.shape='RECTANGLE'
    light.size=size
    light.size_y=length or size
    ob=bpy.data.objects.new('Softbox',light)
    ob.location=p
    look(ob,t)
    bpy.context.scene.collection.objects.link(ob)
def sun(angle,strength,color):
    light=bpy.data.lights.new('Last light','SUN')
    light.energy=strength
    light.angle=.12
    light.color=rgb(color)
    ob=bpy.data.objects.new('Last light',light)
    ob.rotation_euler=tuple(map(math.radians,angle))
    bpy.context.scene.collection.objects.link(ob)
def save(name):
    for screen in bpy.data.screens:
        for a in screen.areas:
            if a.type=='VIEW_3D':
                a.spaces.active.clip_end=1500
                a.spaces.active.region_3d.view_perspective='CAMERA'
                a.spaces.active.overlay.show_overlays=False
                a.spaces.active.shading.color_type='MATERIAL'
    bpy.ops.wm.save_as_mainfile(filepath=str(out/(name+'.blend')),compress=True)
def render(name):
    bpy.context.scene.render.filepath=str(out/(name+'.png'))
    bpy.ops.render.render(write_still=True)
