import bpy, sys, math, random
from mathutils import noise, Vector
a=sys.argv[sys.argv.index('--')+1:]; mode,size,samples,out=a[0],int(a[1]),int(a[2]),a[3]
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
def lin(h): 
    c=[int(h[i:i+2],16)/255 for i in (1,3,5)]; return [x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c]
mix=lambda a,b,t:[x+(y-x)*t for x,y in zip(a,b)]
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(max(0,min(1,(x-a)/(b-a))))
# base colour, tip colour, vein colour
PAL={'dark':[('#5a2fe0','#b193ff','#e6dbff'),('#e0336f','#ff9cc0','#ffe0ea'),('#14b896','#8ff7e0','#dcfff5'),('#0b7d5e','#45d6a4','#c8f7e4')],
     'light':[('#5428d8','#9f7dff','#d9ccff'),('#d42a66','#ff8fb4','#ffd6e2'),('#0ea98c','#70efd4','#c9f7ec'),('#07704f','#2fb98c','#b4ead5')]}[mode]
P=lambda x,y:((x-512)/100,(512-y)/100)
def leaf(name,tip,base,W,z,roll,pal,seed,bend,curl,sway,FOLD=.82):
    (tx,ty),(bx,by)=P(*tip),P(*base); dx,dy=tx-bx,ty-by; L=math.hypot(dx,dy); ax=(dx/L,dy/L); nx=(ax[1],-ax[0])
    NU,NV=520,240; pk=(.5/1.4)**.5*(1-.5/1.4)**.9; vs=[];cols=[];c0,c1,cv=map(lin,pal); N=11
    for i in range(NU+1):
        u=i/NU*.9995; w=max(.004,W/100*((u+.0006)**.5*(1-u)**.9)/pk); tp=ss(.03,.34,w)   # relief fades out where the leaf is thin
        for j in range(NV+1):
            s=-1+2*j/NV; k=abs(s); side=1 if s>0 else -1
            n=noise.noise(Vector((u*7+seed*5,s*3,seed))); n2=noise.noise(Vector((u*22+seed*3,s*9,seed+4)))
            # side veins leave the midrib and sweep towards the tip, a little irregular and not quite opposite each other
            t=u*N+(.22 if side>0 else 0)+.16*noise.noise(Vector((u*6,side*3,seed)))-1.5*k**1.35*(1-.3*u); fr=t-round(t); d=abs(fr)
            vw=.062*(1-.55*k); vein=math.exp(-(d/vw)**2)*(1-ss(.62,.98,k))*ss(.02,.1,u)*(1-ss(.84,.95,u))
            rib=.034*(1.15-u)+.007; mid=math.exp(-(s*w/rib)**2); groove=math.exp(-(s*w/(rib*3.2))**2); quilt=math.cos(fr*math.pi)**2
            h=w*(FOLD*k-.38*k*k)
            h+=tp*(.050*quilt*(1-k)**.5*k**.5-.018*vein-.07*groove+.085*mid+.035*n*k+.006*n2)
            h+=tp*.075*math.sin(u*11+seed*2+(2.2 if side>0 else 0))*k**3
            h+=bend*math.sin(math.pi*u**.85)+curl*ss(.55,1,u)**2+roll*s*w
            sw=s*w*(1+.012*math.sin(u*38+seed)*ss(.05,.3,u)*(1-u)); sy=sway*math.sin(math.pi*u)
            vs.append((bx+ax[0]*u*L+nx[0]*(sw+sy),by+ax[1]*u*L+nx[1]*(sw+sy),z/100+h))
            c=mix(c0,c1,min(1,.75*ss(.0,1,u)+.22*quilt*k**.5+.10*n)); c=mix(c,[x*.55 for x in c0],.38*(1-quilt)*(1-vein)*(1-k))
            c=mix(c,cv,min(1,.20*vein*(1-.5*k)+.62*mid)); c=mix(c,c1,.45*ss(.93,1,k)); c=[max(0,x*(1+.14*n2+.10*n)) for x in c]
            cols.append((*c,1))
    F=[(i*(NV+1)+j,i*(NV+1)+j+1,(i+1)*(NV+1)+j+1,(i+1)*(NV+1)+j) for i in range(NU) for j in range(NV)]
    m=bpy.data.meshes.new(name); m.from_pydata(vs,[],F); at=m.color_attributes.new('col','FLOAT_COLOR','POINT')
    for q,c in zip(at.data,cols): q.color=c
    m.polygons.foreach_set('use_smooth',[True]*len(m.polygons)); o=bpy.data.objects.new(name,m); sc.collection.objects.link(o)
    so=o.modifiers.new('t','SOLIDIFY'); so.thickness=.022; so.offset=-1
    mt=bpy.data.materials.new(name); mt.use_nodes=True; nt=mt.node_tree; nt.nodes.clear(); A=nt.nodes.new; K=nt.links.new
    col=A('ShaderNodeVertexColor'); col.layer_name='col'; b=A('ShaderNodeBsdfPrincipled'); tr=A('ShaderNodeBsdfTranslucent'); mx=A('ShaderNodeMixShader'); ou=A('ShaderNodeOutputMaterial')
    nz=A('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=9; nz.inputs['Detail'].default_value=4; bp=A('ShaderNodeBump'); bp.inputs['Strength'].default_value=.16; bp.inputs['Distance'].default_value=.05
    vo=A('ShaderNodeTexVoronoi'); vo.feature='DISTANCE_TO_EDGE'; vo.inputs['Scale'].default_value=7.5; mr=A('ShaderNodeMapRange'); mr.inputs['From Max'].default_value=.09; K(vo.outputs[0],mr.inputs[0]); ad=A('ShaderNodeMath'); K(nz.outputs[0],ad.inputs[0]); K(mr.outputs[0],ad.inputs[1]); K(ad.outputs[0],bp.inputs['Height']); K(bp.outputs[0],b.inputs['Normal']); K(col.outputs[0],b.inputs['Base Color']); K(col.outputs[0],tr.inputs['Color'])
    b.inputs['Roughness'].default_value=.42; b.inputs['Coat Weight'].default_value=.22; b.inputs['Coat Roughness'].default_value=.22; b.inputs['Specular IOR Level'].default_value=.45
    mx.inputs[0].default_value=.18; K(b.outputs[0],mx.inputs[1]); K(tr.outputs[0],mx.inputs[2]); K(mx.outputs[0],ou.inputs[0]); m.materials.append(mt)
leaf('violet',(150,232),(356,776),96,0,.05,PAL[0],1,.25,.35,-.20)
leaf('green',(874,232),(668,776),96,0,-.05,PAL[3],2,.25,.35,.20)
leaf('pink',(510,318),(330,806),94,80,-.05,PAL[1],3,.40,.15,-.22)
leaf('mint',(514,318),(694,806),94,84,.05,PAL[2],4,.40,.15,.22)
bpy.ops.mesh.primitive_plane_add(size=40,location=(0,0,-.25)); bpy.context.object.is_shadow_catcher=True; floor=bpy.context.object
def area(loc,size,e,col=(1,1,1)):
    l=bpy.data.lights.new('l','AREA'); l.energy=e; l.size=size; l.color=col; o=bpy.data.objects.new('l',l); o.location=loc; o.rotation_euler=(Vector((0,-.6,0))-Vector(loc)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(o)
area((-7,7,7),4.5,1250,(1,.965,.92)); area((9,4,4),4,420,(.88,.93,1)); area((0,-9,4),5,150,(1,.94,1))
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.8,.84,1,1); w.node_tree.nodes['Background'].inputs[1].default_value=.5
cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=9.8; co=bpy.data.objects.new('c',cam); co.location=(0,0,20); sc.collection.objects.link(co); sc.camera=co
r=sc.render; r.engine='CYCLES'; r.resolution_x=r.resolution_y=size; r.film_transparent=True; r.image_settings.color_mode='RGBA'; r.filepath=out
sc.view_settings.view_transform='Standard'; c=sc.cycles; c.samples=samples; c.use_denoising=True
try:
    pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='METAL'; pr.get_devices(); [setattr(d,'use',True) for d in pr.devices]; c.device='GPU'
except Exception as e: print('cpu',e)
bpy.ops.render.render(write_still=True); floor.hide_render=True; r.filepath=out.replace('.png','-leaves.png'); bpy.ops.render.render(write_still=True)
