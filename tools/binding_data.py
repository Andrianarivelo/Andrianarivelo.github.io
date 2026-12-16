"""Export compact, gap-aware backbone traces for the interactive viewer.

Run python tools/binding_data.py with NumPy installed. Set BINDING_PDB_DIR
to a folder containing the five PDB files to regenerate offline. Camera and
chain selection are shared with the Blender illustration script.
"""
import json
import math
import os
import tempfile
from pathlib import Path
from urllib.request import urlretrieve

import numpy as np


SITE = Path(__file__).resolve().parents[1]
OUTPUT = SITE / "assets" / "binding"
CACHE = Path(os.environ.get("BINDING_PDB_DIR", Path(tempfile.gettempdir()) / "binding-pdb"))
# The last column changes the silk and lining hues between individual casts.
TARGETS = {
    "d2": ("8TZQ", "R", "LDP", 501, ("99B4AA", "D2E0B9", "536F76", "EE9A69")),
    "5ht": ("7E2Y", "R", "SRO", 501, ("A9B6D1", "E2DAD1", "61788B", "EDAC79")),
    "adh": ("1HSZ", "A", "ZN", 1376, ("BBA994", "E6D1AA", "887666", "E4A350")),
    "dat": ("9EO4", "B", "COC", 707, ("B9B8C2", "D6D9B6", "687588", "E9AD77")),
    "sert": ("7MGW", "A", "SRO", 712, ("B1ABA3", "E7CDBD", "747687", "ECA26F")),
}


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
    segments = {}
    residues = {}
    ligand = []
    for row in path.read_text().splitlines():
        # Secondary structure annotations supplied with the deposited model.
        if row.startswith("HELIX ") and row[19] == chain:
            segments.update(dict.fromkeys(range(int(row[21:25]), int(row[33:37])+1), 1))
        if row.startswith("SHEET ") and row[21] == chain:
            segments.update(dict.fromkeys(range(int(row[22:26]), int(row[33:37])+1), 2))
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
    trace = [(res, segments.get(int(res_id[:4]), 0)) for res_id, res in residues.items() if "CA" in res]
    return [res for res, _ in trace], np.array(ligand), [kind for _, kind in trace]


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



def export(key, spec):
    accession, chain, name, number, _ = spec
    residues, ligand, kinds = coordinates(key, accession, chain, name, number)
    ca = np.array([res["CA"] for res in residues])
    center = ligand.mean(axis=0)
    basis, _ = orient(ca, center)
    # The origin always follows the observed ligand (or catalytic zinc).
    points = (ca-center) @ basis
    runs = [[]]
    for index, (point, kind) in enumerate(zip(points, kinds)):
        if index and np.linalg.norm(point-points[index-1]) > 4.5:
            runs.append([])
        runs[-1].append([*point.round(2), kind])
    data = {"pdb": accession, "chain": chain, "runs": runs}
    path = OUTPUT / (key + ".json")
    path.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(accession, len(points), "residues,", len(runs), "segments,", path.stat().st_size, "bytes")


if __name__ == "__main__":
    for key, spec in TARGETS.items():
        export(key, spec)
