"""Render the hero's four glazed toboggan figurines and five independent poses.

Run with Blender 4.2+ in background mode. Packing uses a regular Python with
Pillow; RIDER_PACK_PYTHON can select that interpreter. The temporary PNGs stay
outside the site. The saved atlas uses top-to-bottom rows and left-to-right
columns, and the point directly below the seat is registered in every pose.
"""
import math
import os
import shutil
import subprocess
import sys
import tempfile
import traceback
from pathlib import Path

SITE = Path(__file__).resolve().parents[1]
OUTPUT = SITE / "assets" / "hero-riders"
TEMP = Path(tempfile.gettempdir()) / "website-hero-rider-casts"
TILE = 128
ANCHOR_Y = .82
CAMERA_SPAN = 2.57
POSES = ("idle", "held", "launch", "slide", "settled")
# Coat, nearly white trim, neckerchief, trousers, shoes, complexion, hair, sled.
PALETTES = {
    "sun":   ("FFB938", "FFF0B7", "C3403E", "31465A", "A74535", "9C6046", "392B36", "DD6244"),
    "paper": ("E9E1C5", "FFFAE5", "138881", "565B73", "455574", "CA8C68", "382F37", "579D96"),
    "jade":  ("42BDA5", "BDEACF", "F0AD33", "264D61", "C57536", "804732", "28232B", "EDB044"),
    "coral": ("F57467", "FFD7B5", "705098", "504568", "664F72", "E4AF89", "793F36", "A27DA5"),
}


def pack():
    """Downsample the production frames in premultiplied alpha to avoid halos."""
    from PIL import Image
    OUTPUT.mkdir(parents=True, exist_ok=True)
    atlas = Image.new("RGBA", (TILE * len(POSES), TILE * len(PALETTES)))
    for row, variant in enumerate(PALETTES):
        for column, pose in enumerate(POSES):
            with Image.open(TEMP / f"{variant}-{pose}.png") as frame:
                tile = frame.convert("RGBa").resize((TILE, TILE), Image.Resampling.LANCZOS).convert("RGBA")
            atlas.paste(tile, (column*TILE, row*TILE))
            if pose == "idle":
                tile.save(OUTPUT / f"{variant}.webp", lossless=True, method=6)
    atlas.save(OUTPUT / "riders.webp", lossless=True, method=6)


if __name__ == "__main__" and "--pack" in sys.argv:
    pack()
    sys.exit(0)

import bpy
from mathutils import Vector


def shader(name, colour, rough=.30, metal=.05):
    """Glossy moulded resin with a physically separate clear-coat highlight."""
    rgb = [int(colour[n:n+2],16)/255 for n in (0,2,4)]
    rgba = tuple(v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4 for v in rgb) + (1,)
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    node = mat.node_tree.nodes["Principled BSDF"]
    node.inputs["Base Color"].default_value = rgba
    node.inputs["Roughness"].default_value = rough
    node.inputs["Metallic"].default_value = metal
    node.inputs["Coat Weight"].default_value = .38
    node.inputs["Coat Roughness"].default_value = .15
    return mat


def polished(obj, mat, parent=None):
    """Apply the shared finish and keep modelling coordinates local to the part."""
    obj.data.materials.append(mat)
    if obj.type == "MESH":
        for face in obj.data.polygons:
            face.use_smooth = True
    if parent:
        obj.parent = parent
    return obj


def oval(name, at, size, mat, parent=None, rotation=(0,0,0)):
    """A simple ellipsoid for small glazed features or the sole of a boot."""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=14, location=at)
    obj = bpy.context.object
    obj.name, obj.scale, obj.rotation_euler = name, size, rotation
    return polished(obj, mat, parent)


def stroke(name, points, radius, mat, parent=None, taper=None):
    """A smooth, rounded extrusion, from the sled runners to an eyelid or seam."""
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = radius
    curve.bevel_resolution = 3
    curve.resolution_u = 6
    curve.use_fill_caps = True
    spline = curve.splines.new("BEZIER")
    spline.bezier_points.add(len(points)-1)
    for i, (p, at) in enumerate(zip(spline.bezier_points, points)):
        p.co = at
        p.handle_left_type = p.handle_right_type = "AUTO"
        p.radius = taper[i] if taper else 1
    obj = bpy.data.objects.new(name,curve)
    bpy.context.collection.objects.link(obj)
    return polished(obj, mat, parent)


def shell(name, rings, mat, parent=None):
    """Loft elliptical sections for a tapered jaw, puffer coat or knitted cap."""
    verts, faces = [], []
    count = 32
    for i,(z,x,y,rx,ry) in enumerate(rings):
        for j in range(count):
            a = math.tau*j/count
            verts.append((x+rx*math.cos(a),y+ry*math.sin(a),z))
            if i:
                k=(i-1)*count
                faces.append((k+j,k+(j+1)%count,k+count+(j+1)%count,k+count+j))
    faces += [tuple(reversed(range(count))),tuple(range(len(verts)-count,len(verts)))]
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    mod=obj.modifiers.new("Soft cast","SUBSURF")
    mod.levels=mod.render_levels=2
    return polished(obj,mat,parent)


def sled(m):
    """A varnished wood deck bends into a high nose above two metal runners."""
    profile=[(-1.06,.02,.28),(-1.00,.31,.23),(-.83,.41,.19),(.40,.41,.19),
             (.73,.39,.24),(.89,.36,.33),(1,.33,.46),(1.04,.28,.53),(1.03,.22,.55)]
    verts,faces=[],[]
    for i,(x,w,z) in enumerate(profile):
        verts.extend([(x,-w,z),(x,w,z),(x,w,z-.068),(x,-w,z-.068)])
        if i:
            a=(i-1)*4
            faces.extend((a+j,a+4+j,a+4+(j+1)%4,a+(j+1)%4) for j in range(4))
    faces += [(3,2,1,0),tuple(range(len(verts)-4,len(verts)))]
    mesh=bpy.data.meshes.new("Curved laminate")
    mesh.from_pydata(verts,[],faces)
    obj=bpy.data.objects.new("Toboggan",mesh)
    bpy.context.collection.objects.link(obj)
    polished(obj,m["sled"])
    obj.data.materials.append(m["wood"])
    for face in mesh.polygons:
        face.material_index=0 if face.index%4!=0 else 1
    bevel=obj.modifiers.new("Glazed edge","BEVEL")
    bevel.width=.025
    bevel.segments=3
    for side in (-1,1):
        y=side*.29
        stroke("Steel runner",[(-.94,y,.11),(-.79,y,.055),(.45,y,.055),(.78,y,.095),(.97,y,.23)],.039,m["steel"])
        stroke("Front strut",[(.75,y,.12),(.72,y,.23)],.037,m["sled"])
        stroke("Back strut",[(-.75,y,.07),(-.70,y,.20)],.037,m["sled"])
    for y in (-.22,0,.22):
        stroke("Ash deck stripe",[(-.85,y,.195),(-.1,y,.196),(.43,y,.199),(.7,y,.245),(.88,y,.34),(1.01,y,.49)],.011,m["trim"])


def head(m,variant,at,yaw,roll):
    """Model the sitter in a local face plane, with separately posed brows and hair."""
    pivot=bpy.data.objects.new("Head pose",None)
    bpy.context.collection.objects.link(pivot)
    pivot.location=at
    pivot.rotation_euler=(.035,roll,yaw)
    shell("Face",[(-.32,0,-.015,.09,.11),(-.27,0,-.01,.22,.22),(-.12,0,0,.32,.29),
          (.08,0,0,.34,.30),(.25,0,.02,.29,.26),(.33,0,.02,.13,.14)],m["skin"],pivot)
    for sign in (-1,1):
        oval("Ear",(sign*.315,0,-.045),(.073,.073,.106),m["skin"],pivot)
        x=sign*.125
        oval("Dark glass eye",(x,-.274,.025),(.041,.032,.054),m["dark"],pivot)
        oval("Catchlight",(x-.008,-.301,.045),(.013,.009,.014),m["snow"],pivot)
        stroke("Eyebrow",[(x-.068,-.25,.102),(x-.016,-.277,.127),(x+.057,-.256,.11)],.014,m["hair"],pivot,[.35,1,.5])
    oval("Nose",(0,-.292,-.052),(.070,.073,.060),m["skin"],pivot)
    stroke("Smile",[(-.065,-.261,-.146),(-.014,-.272,-.164),(.048,-.263,-.149),(.082,-.25,-.13)],.012,m["mouth"],pivot,[.3,1,.9,.3])
    oval("Hair cap",(0,.043,.158),(.342,.29,.231),m["hair"],pivot)
    if variant in ("sun","jade"):
        # A scalloped hairline turns into a crown of curls or a braided top knot.
        n=8 if variant=="sun" else 10
        for j in range(n):
            a=math.tau*j/n
            oval("Curl",(.27*math.cos(a),.04+.23*math.sin(a),.224+.025*math.cos(a*3)),
                 (.102,.095,.105),m["hair"],pivot)
        if variant=="jade":
            oval("Braided bun",(-.06,.17,.395),(.19,.16,.154),m["hair"],pivot)
            stroke("Headband",[(-.31,-.06,.18),(-.21,-.19,.25),(0,-.254,.258),(.21,-.18,.25),(.30,-.045,.18)],.031,m["scarf"],pivot)
    elif variant=="paper":
        shell("Watch cap",[(.12,0,.018,.331,.277),(.16,0,.016,.355,.306),(.23,0,.018,.344,.301),
              (.35,-.02,.06,.27,.25),(.42,-.07,.095,.14,.12)],m["scarf"],pivot)
        oval("Pom",(-.07,.095,.423),(.088,.082,.084),m["trim"],pivot)
        stroke("Ribbed hat brim",[(-.32,-.085,.18),(-.20,-.23,.181),(0,-.273,.18),(.20,-.22,.177),(.32,-.08,.177)],.025,m["trim"],pivot)
    else:
        for j in range(4):
            x=-.19+.108*j
            oval("Side-swept fringe",(x,-.208,.201+.025*j),(.138,.072,.077),m["hair"],pivot,(0,-.42,-.22))
        oval("Ponytail",(-.09,.27,-.015),(.15,.16,.22),m["hair"],pivot,(.18,.18,0))


def rider(variant,pose,m):
    """Build the whole gesture from grounded shoes, a low seat and bent elbows."""
    lean={"idle":0,"held":-.08,"launch":.24,"slide":.13,"settled":-.10}[pose]
    neck=-.31+lean
    shell("Padded jacket",[(.35,-.36,0,.20,.25),(.40,-.37,0,.285,.32),(.68,-.34+lean*.42,0,.29,.34),
          (.90,neck-.025,0,.253,.34),(.985,neck,0,.19,.28),(1.015,neck,0,.13,.14)],m["coat"])
    stroke("Coat zipper",[(-.09,0,.39),(-.053+lean*.42,0,.65),(neck+.25,0,.86),(neck+.17,0,.97)],.018,m["trim"])
    oval("Scarf collar",(neck,0,1.005),(.197,.232,.078),m["scarf"])
    stroke("Scarf tail",[(neck-.13,-.09,1.01),(neck-.31,-.17,.944),(neck-.48,-.17,.97 if pose=="slide" else .85)],.063,m["scarf"],taper=[1,1,.48])
    head(m,variant,(neck+.014,0,1.31 if pose!="launch" else 1.25),
         {"idle":.46,"held":.34,"launch":.89,"slide":.75,"settled":.42}[pose],
         {"idle":-.035,"held":-.10,"launch":.14,"slide":.07,"settled":-.08}[pose])
    for side in (-1,1):
        speed=pose in ("launch","slide")
        y=.173*side
        toe=.56+(.12 if side<0 else -.05)+(.10 if speed else 0)
        knee=.18+(.11 if side>0 else 0)
        stroke("Bent trousers",[(-.39,y,.43),(-.14,y*1.12,.47),(knee,y*1.34,.59),(.29,y*1.47,.47),(toe-.15,y*1.5,.345)],
               .127,m["pants"],taper=[1.15,1.1,1,.90,.8])
        oval("Boot sole",(toe,y*1.5,.26),(.198,.128,.059),m["steel"])
        oval("Laced boot",(toe-.012,y*1.5,.304),(.196,.13,.096),m["boot"])
        stroke("Boot strap",[(toe-.06,y*1.5-.105,.33),(toe-.07,y*1.5,.393),(toe-.07,y*1.5+.105,.33)],.024,m["trim"])
        shoulder=(neck,.27*side,.873)
        if side < 0:
            elbow,hand={
                "idle":((neck-.10,-.44,.78),(neck+.01,-.54,1.09)),
                "held":((neck-.18,-.51,1.00),(neck-.26,-.59,1.20)),
                "launch":((neck+.13,-.385,.73),(.49,-.31,.67)),
                "slide":((neck-.22,-.43,.88),(neck-.52,-.53,1.03)),
                "settled":((neck-.10,-.38,.67),(.03,-.39,.60))}[pose]
        else:
            elbow,hand={
                "idle":((neck+.11,.39,.73),(.22,.27,.68)),
                "held":((neck+.10,.49,.98),(neck+.21,.58,1.17)),
                "launch":((neck+.19,.37,.77),(.47,.27,.70)),
                "slide":((neck+.15,.39,.74),(.39,.30,.71)),
                "settled":((neck+.14,.37,.69),(.18,.24,.63))}[pose]
        shoulder,elbow,hand=map(Vector,(shoulder,elbow,hand))
        cuff=elbow.lerp(hand,.76)
        stroke("Quilted sleeve",[shoulder,shoulder.lerp(elbow,.70),elbow,cuff],.115,m["coat"],taper=[1.08,1.10,1,.76])
        stroke("Cuff",[elbow.lerp(hand,.69),elbow.lerp(hand,.84)],.095,m["trim"])
        oval("Mitten",hand,(.100,.083,.112),m["scarf"])
        oval("Mitten thumb",hand+Vector((.068,-.024,.019)),(.054,.047,.061),m["scarf"])
    stroke("Leather pull loop",[(.97,-.24,.47),(.75,-.26,.60),(.50,-.22,.70),(.41,.1,.69),(.73,.235,.59),(.97,.24,.47)],.024,m["leather"])


def light(name,position,energy,size,tint):
    """Large studio softboxes give the small figures readable form and rim light."""
    data=bpy.data.lights.new(name,"AREA")
    data.energy,data.shape,data.size,data.color=energy,"DISK",size,tint
    obj=bpy.data.objects.new(name,data)
    bpy.context.collection.objects.link(obj)
    obj.location=position
    obj.rotation_euler=(Vector((0,0,.70))-obj.location).to_track_quat("-Z","Y").to_euler()


def setup():
    """Configure a transparent miniature product-photography stage."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.world=bpy.data.worlds.new("Soft studio fill")
    scene.world.use_nodes=True
    scene.world.node_tree.nodes["Background"].inputs["Color"].default_value=(.51,.59,.65,1)
    scene.world.node_tree.nodes["Background"].inputs["Strength"].default_value=.31
    light("Window",(-2.2,-4.3,5.4),430,3.1,(1,.91,.79))
    light("Fill",(4,-2.5,2.7),185,2.7,(.83,.91,1))
    light("Rim",(-1.4,2.6,4.0),430,2.5,(1,.85,.64))
    camera=bpy.data.cameras.new("Matched perspective")
    camera.type,camera.ortho_scale="ORTHO",CAMERA_SPAN
    obj=bpy.data.objects.new("Camera",camera)
    bpy.context.collection.objects.link(obj)
    view=Vector((3.7,-8.3,3.25)).normalized()
    rotation=(-view).to_track_quat("-Z","Y")
    up=rotation@Vector((0,1,0))
    obj.location=view*8+up*((ANCHOR_Y-.5)*CAMERA_SPAN)
    obj.rotation_euler=rotation.to_euler()
    scene.camera=obj
    scene.render.engine="CYCLES"
    scene.cycles.samples=16
    scene.cycles.use_denoising=True
    try:
        prefs=bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type="OPTIX"
        prefs.get_devices()
        if any(device.type=="OPTIX" for device in prefs.devices):
            for device in prefs.devices:
                device.use=device.type=="OPTIX"
            scene.cycles.device="GPU"
    except (AttributeError,TypeError):
        pass
    scene.render.resolution_x=scene.render.resolution_y=TILE*2
    scene.render.resolution_percentage=100
    scene.render.film_transparent=True
    scene.render.image_settings.file_format="PNG"
    scene.render.image_settings.color_mode="RGBA"
    return scene


def render():
    """Render whole gestures, register all twenty frames, then package the atlas."""
    TEMP.mkdir(parents=True,exist_ok=True)
    with (TEMP/"render.log").open("w",encoding="utf-8",buffering=1) as log:
        try:
            for variant,colours in PALETTES.items():
                for pose in POSES:
                    scene=setup()
                    m={name:shader(name,col) for name,col in zip(("coat","trim","scarf","pants","boot","skin","hair","sled"),colours)}
                    m.update({"dark":shader("Eye","272533",.13),"snow":shader("Eye gleam","FFFBEC"),
                              "mouth":shader("Smile","813F43"),"steel":shader("Iron","405265",.24,.44),
                              "wood":shader("Varnish","DA9850"),"leather":shader("Binding","724832")})
                    sled(m)
                    rider(variant,pose,m)
                    scene.render.filepath=str(TEMP/f"{variant}-{pose}.png")
                    bpy.ops.render.render(write_still=True)
                    print(variant,pose,file=log)
            python=os.environ.get("RIDER_PACK_PYTHON") or shutil.which("python")
            subprocess.run([python,str(Path(__file__).resolve()),"--pack"],check=True)
            print("DONE",file=log)
        except Exception:
            print(traceback.format_exc(),file=log)
            raise


if __name__=="__main__":
    render()
