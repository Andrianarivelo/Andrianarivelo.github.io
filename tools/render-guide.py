"""Generate transparent game pieces. Run from the site root with
blender -b -t 4 -P tools/render-guide.py -- /tmp/pieces
PNG files are exported at their final registration, ready for WebP encoding.
"""
import bpy
import sys
import os
import random
from math import sin, cos, tau
from mathutils import Matrix

dest = sys.argv[sys.argv.index('--') + 1]
os.makedirs(dest, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.samples = 16
sc.cycles.max_bounces = 3
sc.cycles.use_denoising = False
sc.render.film_transparent = True
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Medium High Contrast'
sc.world = bpy.data.worlds.new('Studio')
sc.world.color = (.22, .21, .29)
bpy.ops.object.camera_add(location=(0, 0, 100))
cam = sc.camera = bpy.context.object
cam.data.type = 'ORTHO'
cam.data.clip_end = 300


def light(x, y, z, power, size, color):
    bpy.ops.object.light_add(type='AREA', location=(x,y,z))
    obj = bpy.context.object
    obj.rotation_euler = (-obj.location).to_track_quat('-Z','Y').to_euler()
    obj.data.energy = power
    obj.data.size = size
    obj.data.color = color


light(-22, 38, 42, 29500, 25, (1,.81,.62))
light(30, 8, 15, 21000, 13, (.45,.75,1))
light(0,-38, 10, 18000, 9, (1,.58,.23))
light(-38, 5, -12, 26500, 12, (.38,.6,1))


def mat(code, metal=0, rough=.32, glow=0):
    m = bpy.data.materials.new(code)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF').inputs
    col = [pow(int(code[i:i+2],16)/255,2.2) for i in [0,2,4]]+[1]
    b['Base Color'].default_value = col
    b['Metallic'].default_value = metal
    b['Roughness'].default_value = rough
    b['Emission Color'].default_value = col
    b['Emission Strength'].default_value = glow
    return m


gold = mat('e69a36', .87,.23)
steel = mat('46678e', .58,.28)
edge = mat('ffcd6a', .75,.21,.14)
ink = mat('091635', .42)
wood = mat('6b3020', .25)
ivory = mat('ffeac7')
fire = mat('ffbc39', .2,.2,2)
ruby = mat('cb2850', .2)
teal = mat('1ca0b3', .37)
colors = dict(S='40ffaa', P='239aff', T='ffeaca', G='268aff', I='a069ff', A='ff2975', M='ff2975', D='ff9902')


def finish(m):
    o = bpy.context.object
    o.data.materials.append(m)
    return o


def orb(x,y,z,r,m,ratio=1,depth=1):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=14,radius=r,location=(x,y,z))
    o = finish(m)
    o.scale = (1,ratio,depth)
    bpy.ops.object.shade_smooth()
    return o


def tube(points, r, m):
    c = bpy.data.curves.new('branch','CURVE')
    c.dimensions = '3D'
    c.resolution_u = 4
    c.bevel_depth = r
    c.bevel_resolution = 2
    c.use_fill_caps = True
    spline = c.splines.new('BEZIER')
    spline.bezier_points.add(len(points)-1)
    for p, q in zip(spline.bezier_points, points):
        p.co = q[:3]
        p.handle_left_type = p.handle_right_type = 'AUTO'
        if len(q)>3:
            p.radius = q[3]
    c.materials.append(m)
    sc.collection.objects.link(bpy.data.objects.new('filament',c))


def hoop(x,y,z,r,w,m):
    bpy.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=w,major_segments=64,minor_segments=10,location=(x,y,z))
    finish(m)
    bpy.ops.object.shade_smooth()


def plate(x,y,z,w,h,d,m,bevel=.12):
    bpy.ops.mesh.primitive_cube_add(location=(x,y,z))
    o = finish(m)
    o.dimensions = (w,h,d)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    b = o.modifiers.new('edge','BEVEL')
    b.width = bevel
    b.segments = 4
    return o


def save(name, span, w, h, x=0, y=0, clear=True):
    cam.location.xy = (x,y)
    cam.data.ortho_scale = span
    sc.render.resolution_x, sc.render.resolution_y = w,h
    sc.render.resolution_percentage = 100
    if name in ('row', 'person-dim'):
        name = 'guide-' + name
    sc.render.filepath = os.path.join(dest,name+'.png')
    bpy.ops.render.render(write_still=True)
    if not clear:
        return
    for obj in list(sc.objects):
        if obj.type in ('MESH','CURVE'):
            bpy.data.objects.remove(obj,do_unlink=True)


def sailboat():
    # Clinker-built hull, high prow and curved panels of canvas.
    for i in range(6):
        w = 3.04 + .23*i
        y = -2.52 + .24*i
        tube([(-w,y+.53,0),(-1,y,0),(2,y+.08,0),(w,y+.94,0)],.17,
             [wood,gold,ink,ink,teal,edge][i])
    for i in range(-3,4):
        orb(i*.85,-1.59+.035*i*i,.18,.17,edge)
        orb(i*.85,-1.59+.035*i*i,.29,.098,ink)
    tube([(-.18,-1,0),(-.18,4.27,0)],.105,gold)
    tube([(-3.85,-.7,0),(-.18,4.15,0),(3.96,-.13,0)],.031,wood)
    tube([(-.22,4.1,.1),(-1,4.22,.1),(-2.01,4.08,.1,.06)],.28,ruby)
    for side in (-1,1):
        for j in range(33):
            t = j/32
            sign = .32*side-.18
            y = -.83+t*(4.44 if side<0 else 3.63)
            length = (3.15 if side<0 else 3.25)*(1-t*.98)
            tube([(sign,y,.1),(sign+side*length*.55,y+.11,.12+length*.27),
                  (sign+side*length,y+.19,.1)],.088,edge if j in (0,1,25,26) else ivory if side<0 else ruby)
    for i in range(2):
        tube([(-4.6,-2.64-.37*i,0,.03),(-1,-2.85-.37*i,0),(4,-2.28-.37*i,0,.04)],.16,ivory)
    save('seas-boat',10,320,320)


def neurons():
    random.seed(131)
    rnd = random.uniform

    def branch(x,y,angle,length,r,m,deep):
        dx,dy = cos(angle)*length,sin(angle)*length
        end = (x+dx,y+dy)
        z = rnd(-.1,.3)
        tube([(x,y,0,1.3),(x+dx*.5+dy*.09,y+dy*.5-dx*.09,z,.7),(*end,0,.36)],r,m)
        if deep:
            for a in [-rnd(.22,.72),rnd(.2,.8)]:
                branch(*end,angle+a,length*rnd(.46,.79),r*.59,m,deep-1)
        if not deep or rnd(0,1)<.34:
            orb(*end,.05,r*1.6,edge if deep else m)

    for name,x,y in [('S',13.78,33.68),('P',47.45,50.69),('T',82.14,45),('G',13.26,50.39),
                     ('I',27.55,66.06),('D',63.78,70.22),('M',88.78,75.58),('A',14.29,76.66)]:
        m = mat(colors[name],.28,.25,.24)
        lit = mat(colors[name],.12,.25,2.4)
        scale = dict(P=2.8,T=2.35,I=2.18,D=2.73).get(name,1.65)
        if name in 'SGAM':
            side = -1 if name=='M' else 1
            for j in range(-2,3):
                tube([((4 if side==1 else 96)-x,j*.48,0,.2),
                      (-5*side,j*.35+sin(x),0,.57),(-2*side,j*.44,0), (0,0,0)],.24,m)
        else:
            for i in range(9):
                a = i*tau/9+rnd(-.13,.13)
                if name=='P' and sin(a)>.5:
                    continue
                length = scale*rnd(1.6,2.6)
                if name=='D' and sin(a)<0:
                    length *= .65
                branch(0,0,a,length,.43,m,3)
            if name=='P':
                tube([(0,0,0,1.4),(0,6,0),(-.5,11,0,.5),(0,15,0,.2)],.69,m)
                for j in range(7):
                    branch(-.23,5+1.5*j,rnd(.25,1.3) if j%2 else rnd(1.9,2.9),rnd(2,4),.28,m,2)
        orb(0,0,.1,scale,m,1.35 if name=='P' else 1,.73)
        hoop(0,0,scale*.65,scale*.63,.115,m)
        orb(0,0,scale*.58,scale*.58,lit)
        for i in range(12):
            a = i*tau/12
            orb(cos(a)*scale*.84,sin(a)*scale*.84,scale*.46,.112,gold)
        save('circuit-cell-'+name,100,1500,1010,50-x,(y-50)*.6735)


def gauge():
    x,y = -41.84,(17.13-50)*.6735
    orb(0,0,0,5.79,ink,1,.22)
    hoop(0,0,.65,5.43,.47,steel)
    hoop(0,0,1,5.18,.09,ivory)
    for j in range(-10,11):
        a = j*.14
        tube([(sin(a)*r,cos(a)*r,1.4) for r in (3.1 if j%5==0 else 3.65,4.4)],.12,fire if j>=5 else ivory)
    tube([(0,-5,0),(-1,-9,0),(-8,-16,0)],.19,edge)
    save('circuit-dial',100,1500,1010,x,y)
    tube([(0,-1.65,2),(0,0,2),(0,4.24,2,.07)],.47,fire)
    orb(0,0,2,.92,gold)
    orb(0,0,2.8,.47,ivory)
    save('circuit-needle',100,1500,1010,x,y)


def people():
    # Miniature porcelain travellers. Each pose has a common foot anchor.
    skin = mat('b96a48')
    hair = mat('251927')
    poses = dict(lilac='9971fc',rose='fe4186',rose2='fe4186',away='494361',
                 stay='1c98ff',sun='ffae0a',dim='585977')
    for pose,code in poses.items():
        m = mat(code,.06,.37)
        back = pose=='away'
        tilt = -.42 if pose=='rose2' else .18 if pose=='rose' else 0
        low = pose=='dim'
        for side in (-1,1):
            x = .54*side
            orb(x,-2.62,0,.47,ink,1.52)
            orb(x,-3.22,.19,.52,wood,.64)
            orb(x,-3.45,.2,.52,edge,.22)
            tube([(x-.44,-2.95,.25),(x,-2.9,.52),(x+.44,-2.95,.25)],.073,gold)
            orb(x*1.63,-.52,0,.43,m)
            dy = -.22 if pose=='sun' else .43 if pose=='rose2' and side==-1 else -1.7
            dx = 1.91 if dy>-.5 else 1.26
            tube([(x*1.62,-.54,0),(side*dx,-.53+dy,.5,.75)],.39,m)
            orb(side*dx,-.6+dy,.53,.285,skin)
            orb(side*dx,-.47+dy,.54,.31,edge,.43)
        orb(0,-1.23,.1,1.11,m,1.16,.85)
        if not back:
            for j in range(3):
                orb(0,-1.38-.31*j,1.06,.091,edge)
            tube([(-.69,-.54,1.05),(-.52,-1.04,1.1),(-.84,-1.78,1.02)],.18,ivory)
        orb(0,-.52,.68,1.16,ivory,.43,.48)
        orb(0,-.42,.73,1.19,m,.4,.48)
        y = .83 if low else 1.09
        orb(tilt,y,.19,1.38,hair if back else skin,.94)
        for i in (-1,1):
            orb(tilt+i*1.33,y,.2,.22,skin,1.34)
            if not back:
                ey = y-.2+tilt*i*.32-(.49 if low else 0)
                orb(tilt+i*.55,ey,1.44,.15,hair,1.5)
                orb(tilt+i*.58,ey+.07,1.62,.043,ivory)
                tube([(tilt+i*.36,ey+.36,1.48),(tilt+i*.6,ey+.44,1.42),
                      (tilt+i*.75,ey+.4,1.31)],.056,hair)
        for j in range(9):
            a = j*.33+.22
            orb(tilt+cos(a)*1.21,y+sin(a)*.67,.88,.4,hair)
        # Cable knit hat, folded brim and brass pin.
        for j in range(21):
            a = j*tau/21
            orb(tilt+cos(a)*1.1,y+1.23,sin(a)*1.07+.25,.38,m,2.52)
        orb(tilt,y+1.9,.2,1.08,m,.5)
        orb(tilt,y+.89,.38,1.6,m,.31,1.04)
        if not back:
            orb(tilt+.55,y+.91,1.91,.236,edge)
            orb(tilt+.55,y+.91,2.09,.135,teal)
        if pose == 'stay':
            # Turn on the spot. Keep a common registration across silhouette changes.
            for j in range(1,10):
                for obj in list(sc.objects):
                    if obj.type in ('MESH','CURVE'):
                        obj.matrix_world = Matrix.Rotation(tau / 20, 4, 'Y') @ obj.matrix_world
                save('turn-'+str(j),9.3,134,160,.47,-.36,clear=False)
            for obj in list(sc.objects):
                if obj.type in ('MESH','CURVE'):
                    obj.matrix_world = Matrix.Rotation(-9*tau / 20, 4, 'Y') @ obj.matrix_world
        save('person-'+pose,9.3,268,320,.47,-.36)


def keepsakes():
    for key,code in dict(lilac='9f72ff',sky='32aaff',rose='ff4384').items():
        enamel = mat(code,.28,.21,.23)
        plate(0,0,0,6.54,5.55,1.4,enamel,.5)
        plate(0,.22,.46,6.23,5.15,1.23,enamel,.45)
        for i in range(4):
            a = i*tau/4
            tube([(0,.22,1.1,.98),(.1*cos(a),.22+.1*sin(a),1.1,.9),
                  (1.55*cos(a),.22+1.42*sin(a),1.11,.04)],.49,edge)
            orb(2.49*cos(a+.78)*1.3,2.49*sin(a+.78)+.2,1.09,.128,ivory)
        orb(0,.2,1.32,.42,ivory)
        save('year-'+key,10.45,220,210,.08,-.28)
    for name,height,y in [('row',20.65,-4.8),('bench',32.94,-7.2),('years',69.32,0)]:
        h = height*.31 if name!='years' else 62
        # Low, untrimmed slate supports keep the feet and tiles grounded.
        plate(0,y,0,92,h,1.1,ink,.51)
        save(name,100,1400,round(height*14))


def sockets():
    # Projected points of the five terminals, from the path endpoints in index.html.
    crystal = mat('0689a4',.52,.17,.22)
    glint = mat('57fff5',.22,.19,1.8)
    for u,v,r in ((38.28,46.92,2.77),(39.87,61.88,2.23),(58.04,61.98,2.23),
                  (83.77,63.94,2.34),(56.16,36.64,2.18)):
        x,y = u-50,(50-v)*.6335
        orb(x,y,0,r,ink,1,.43)
        hoop(x,y,.34,r,.24,steel)
        hoop(x,y,.88,.79*r,.085,ivory)
        orb(x,y,.53,r*.72,crystal)
        for i in range(12):
            a = i*tau/12
            orb(x+r*cos(a),y+r*sin(a),.58,.141,steel if i%3 else ivory)
        orb(x,y,.74*r+.51,r*.22,glint)
    save('cast-top',100,1600,1014)
    for z,scale,m in [(0,1.12,steel),(.17,.95,teal),(.32,.68,ink)]:
        pts = [(0,1.6),(2.3,1.02),(1.82,-.89),(0,-2.62),(-1.82,-.89),(-2.3,1.02)]
        mesh = bpy.data.meshes.new('shield')
        mesh.from_pydata([(x*scale,y*scale,z) for x,y in pts],[],[list(range(5,-1,-1))])
        obj = bpy.data.objects.new('shield',mesh)
        sc.collection.objects.link(obj)
        mesh.materials.append(m)
        tube([(x*scale,y*scale,z) for x,y in pts+[pts[0]]],.12,m)
    orb(0,-.2,.46,.74,fire,1.2)
    save('circuit-shield',100,1500,1010,-26.87,(47.48-50)*.6735)


def stimulator():
    # Cutaway illustration of the opposed windings and common handle.
    copper = mat('ed6337', .48, .3)
    white = mat('cad9fa', .23)
    led = mat('69ffff', .15, .29, 2)
    for sign in (-1,1):
        x = sign*6.05
        hoop(x,0,-.52,4.46,1.76,ink)
        hoop(x,0,0,4.5,1.74,white)
        hoop(x,0,1.25,4.54,.9,steel)
        for j in range(5):
            hoop(x,0,1.96,3.55+j*.49,.235,copper)
        for j in range(3):
            a = j*tau/3 + 1.57
            plate(x+4.54*cos(a),4.54*sin(a),2.33,2.77,.74,.5,white).rotation_euler.z = a
            orb(x+4.54*cos(a),4.54*sin(a),2.61,.23,ink,1,.65)
    plate(0,5.1,.4,3.4,11.4,2.4,ink,1)
    plate(0,5.7,1.5,2.9,10.4,1.2,white,.58)
    for j in range(8):
        plate(0,6.65+.4*j,2.1,2.45,.23,.27,steel,.1)
    plate(0,4.2,2.1,1.8,2,.4,ink)
    orb(0,4.2,2.33,.58,led,1,.5)
    plate(0,.15,1.6,3.1,3.2,1.8,teal,.8)
    for obj in list(sc.objects):
        if obj.type in ('MESH','CURVE'):
            obj.matrix_world = Matrix.Rotation(.69,4,'X') @ obj.matrix_world
    save('stimulator',26,780,480,0,1.6)


for render in (stimulator, sailboat, gauge, neurons, keepsakes, people, sockets):
    if len(sys.argv) == sys.argv.index('--') + 2 or render.__name__ in sys.argv:
        render()
