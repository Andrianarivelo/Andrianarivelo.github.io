"""Rebuild the five ligand-facing views with Blender 4.2+ in background mode.

blender --background --python tools/render-binding.py
Set BINDING_PDB_DIR to use cached PDBs named by accession or by target key.
With no cache, coordinates are retrieved from the RCSB Protein Data Bank.
The ligand is used only to register the view. The viewer draws it separately.
"""
import json
import math
import os
import tempfile
import traceback
from pathlib import Path
from urllib.request import urlretrieve

import bpy
import numpy as np
from mathutils import Vector


SITE = Path(__file__).resolve().parents[1]
OUTPUT = SITE / "assets" / "binding"
CACHE = Path(os.environ.get("BINDING_PDB_DIR", Path(tempfile.gettempdir()) / "binding-pdb"))
LOG = Path(tempfile.gettempdir()) / "site-binding-render.log"
RESOLUTION = 768
ANCHOR = (0.50, 0.36)
# The last column changes the silk and lining hues between individual casts.
TARGETS = {
    "d2": ("8TZQ", "R", "LDP", 501, ("99B4AA", "D2E0B9", "536F76", "EE9A69")),
    "5ht": ("7E2Y", "R", "SRO", 501, ("A9B6D1", "E2DAD1", "61788B", "EDAC79")),
    "adh": ("1HSZ", "A", "ZN", 1376, ("BBA994", "E6D1AA", "887666", "E4A350")),
    "dat": ("9EO4", "B", "COC", 707, ("B9B8C2", "D6D9B6", "687588", "E9AD77")),
    "sert": ("7MGW", "A", "SRO", 712, ("B1ABA3", "E7CDBD", "747687", "ECA26F")),
}


def log(message):
    """Keep feedback available with the silent Windows Store launcher."""
    with LOG.open("a", encoding="utf8") as handle:
        handle.write(str(message) + "\n")


def unit(v):
    """Safely normalize a three-vector."""
    return v / max(np.linalg.norm(v), 1e-10)


def coordinates(key, accession, chain, name, number):
    """Read one chain and the actual observed ligand, excluding alternate sites."""
    CACHE.mkdir(parents=True, exist_ok=True)
    path = CACHE / (key + ".pdb")
    if not path.exists():
        path = CACHE / (accession + ".pdb")
    if not path.exists():
        urlretrieve(f"https://files.rcsb.org/download/{accession}.pdb", path)
    residues = {}
    ligand = []
    for row in path.read_text().splitlines():
        if not row.startswith(("ATOM  ", "HETATM")) or row[16] not in " A" or row[21] != chain:
            continue
        atom = row[12:16].strip()
        xyz = np.array([float(row[a:a+8]) for a in (30, 38, 46)])
        if row.startswith("ATOM"):
            residues.setdefault(row[22:27], {})[atom] = xyz
        elif row[17:20].strip() == name and int(row[22:26]) == number:
            ligand.append(xyz)
    if not ligand or not residues:
        raise ValueError(f"{key}: incomplete coordinates in {path}")
    return [res for res in residues.values() if "CA" in res], np.array(ligand)


def orient(ca, center):
    """Search viewing directions for an unobstructed view into the pocket.

    Roll the model until its projected mass falls below the ligand, then choose
    an orthographic scale that includes all backbone coordinates around ANCHOR.
    """
    offsets = ca - center
    outward = unit(-offsets.mean(axis=0))
    best = None
    for i in range(520):
        z = 1 - 2 * (i + .5) / 520
        r = math.sqrt(1 - z*z)
        longitude = i * 2.39996323
        view = np.array([r*math.cos(longitude), r*math.sin(longitude), z])
        depth = offsets @ view
        lateral2 = np.maximum(0, (offsets*offsets).sum(axis=1) - depth**2)
        # A three-angstrom central corridor carries more weight than the periphery.
        score = np.exp(-lateral2[depth > 0] / 24).sum() - 0.9 * (view @ outward)
        if best is None or score < best[0]:
            best = (score, view)
    view = best[1]
    vertical = unit(outward - view * (view @ outward))
    right = unit(np.cross(vertical, view))
    basis = np.stack((right, vertical, view), axis=1)
    local = offsets @ basis
    span = max((np.abs(local[:,0]).max()+3)/.47, (local[:,1].max()+3)/.33,
               (-local[:,1].min()+3)/.61)
    return basis, span


def material(name, colour):
    """Tint a lightly satin surface with a print-like, low-gloss finish."""
    rgb = [(int(colour[i:i+2],16)/255) for i in (0,2,4)]
    rgba = tuple(v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4 for v in rgb) + (1,)
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = rgba
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = rgba
    shader.inputs["Metallic"].default_value = .18
    shader.inputs["Roughness"].default_value = .40
    return mat


def ribbon(points, mats, part):
    """Construct a faceted oval ribbon swept along a continuous C-alpha trace.

    Nearby four-residue positions estimate the helical axis. A broader face
    marks compact helical runs; connectors taper, and missing residues are split.
    """
    if len(points) < 3:
        return
    vertices, faces, materials = [], [], []
    previous = None
    for i, current in enumerate(points):
        before, after = points[max(0,i-1)], points[min(len(points)-1,i+1)]
        tangent = unit(after-before)
        axis = points[min(len(points)-1,i+3)] - points[max(0,i-3)]
        width_axis = axis - tangent * (axis @ tangent)
        if np.linalg.norm(width_axis) < .15:
            width_axis = np.cross(tangent, [0.2,.9,.13])
        width_axis = unit(width_axis)
        if previous is not None and width_axis @ previous < 0:
            width_axis *= -1
        previous = width_axis
        normal = unit(np.cross(tangent, width_axis))
        a = min(max(i - 1, 0), len(points)-3)
        compact = np.linalg.norm(points[min(len(points)-1,a+3)]-points[a]) < 6.6
        width = 2.0 if compact else .98
        for j in range(8):
            phi = 2*math.pi*j/8
            vertices.append(current + width*math.cos(phi)*width_axis + .37*math.sin(phi)*normal)
            if i:
                a0 = (i-1)*8
                faces.append((a0+j,a0+(j+1)%8,a0+8+(j+1)%8,a0+8+j))
                materials.append(2 if j in (3,4) else (part+i//38)%2)
    mesh = bpy.data.meshes.new("C-alpha ribbon")
    mesh.from_pydata(vertices,[],faces)
    obj = bpy.data.objects.new("Folded protein ribbon",mesh)
    bpy.context.collection.objects.link(obj)
    for mat in mats[:3]:
        mesh.materials.append(mat)
    for face,mid in zip(mesh.polygons,materials):
        face.material_index=mid
        face.use_smooth=True
    modifier=obj.modifiers.new("Smooth the trace", "SUBSURF")
    modifier.levels=2
    modifier.render_levels=2


def pocket_skin(residues, ligand, center, basis, mat):
    """A local, illustrative molecular envelope from ligand-neighbouring atoms.

    Show only the pocket walls: atoms near the center of the view corridor are
    omitted from the envelope so the separate ligand remains legible.
    """
    shell=bpy.data.metaballs.new("Pocket wall")
    shell.resolution=.42
    shell.render_resolution=.32
    shell.threshold=.62
    obj=bpy.data.objects.new("Ligand-contact envelope",shell)
    bpy.context.collection.objects.link(obj)
    shell.materials.append(mat)
    for res in residues:
        for atom,xyz in res.items():
            distance=np.min(np.linalg.norm(ligand-xyz,axis=1))
            if distance>5.3:
                continue
            here=(xyz-center)@basis
            if here[2]>-1 and np.linalg.norm(here[:2])<4.2:
                continue
            bead=shell.elements.new()
            bead.co=here.tolist()
            bead.radius=2 if atom.startswith("C") else 1.8


def lamp(name, position, energy, size, colour):
    """Large softboxes model depth without a surrounding background."""
    source=bpy.data.lights.new(name,"AREA")
    source.energy=energy
    source.shape="DISK"
    source.size=size
    source.color=colour
    obj=bpy.data.objects.new(name,source)
    bpy.context.collection.objects.link(obj)
    obj.location=position
    obj.rotation_euler=(-Vector(position)).to_track_quat("-Z","Y").to_euler()


def render(key, spec):
    """Frame the registered scene and render the product with alpha."""
    accession,chain,ligand_name,number,swatches=spec
    residues,ligand=coordinates(key,accession,chain,ligand_name,number)
    center=ligand.mean(axis=0)
    ca=np.array([res["CA"] for res in residues])
    basis,span=orient(ca,center)
    measured=(ligand-center)@basis
    angle=None
    if len(measured)>1:
        _,axes=np.linalg.eigh(np.cov(measured[:,:2].T))
        angle=round(math.degrees(math.atan2(-axes[1,-1],axes[0,-1]))%180,1)
    log(json.dumps({"target":key,"angstroms_per_image":round(span,2),"ligand_axis_degrees":angle}))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mats=[material("Binding ink "+c,c) for c in swatches]
    local=(ca-center)@basis
    gaps=np.flatnonzero(np.linalg.norm(np.diff(local,axis=0),axis=1)>5.5)+1
    for i,run in enumerate(np.split(local,gaps)):
        ribbon(run,mats,i)
    pocket_skin(residues,ligand,center,basis,mats[3])
    lamp("Silk softbox",(-42,65,84),150000,62,(1,.91,.80))
    lamp("Cool bounce",(57,-14,49),61000,56,(.65,.85,1))
    lamp("Edge light",(15,30,-54),145000,40,(1,.86,.65))
    scene=bpy.context.scene
    scene.world=bpy.data.worlds.new("Transparent studio")
    scene.world.use_nodes=True
    scene.world.node_tree.nodes["Background"].inputs["Color"].default_value=(.42,.48,.52,1)
    scene.world.node_tree.nodes["Background"].inputs["Strength"].default_value=.38
    camera=bpy.data.cameras.new("Orthographic registration")
    camera.type="ORTHO"
    camera.ortho_scale=span
    camera.clip_end=400
    camera_obj=bpy.data.objects.new("Camera",camera)
    bpy.context.collection.objects.link(camera_obj)
    camera_obj.location=((.5-ANCHOR[0])*span,(ANCHOR[1]-.5)*span,110)
    scene.camera=camera_obj
    scene.render.engine="CYCLES"
    scene.cycles.samples=24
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
    scene.render.resolution_x=scene.render.resolution_y=RESOLUTION
    scene.render.resolution_percentage=100
    scene.render.film_transparent=True
    scene.render.image_settings.file_format="WEBP"
    scene.render.image_settings.color_mode="RGBA"
    scene.render.image_settings.quality=93
    scene.render.filepath=str(OUTPUT/(key+".webp"))
    bpy.ops.render.render(write_still=True)
    log("Rendered "+key)


if __name__=="__main__":
    LOG.write_text("",encoding="utf8")
    OUTPUT.mkdir(parents=True,exist_ok=True)
    try:
        for target,info in TARGETS.items():
            render(target,info)
        log("DONE")
    except Exception:
        log(traceback.format_exc())
        raise
