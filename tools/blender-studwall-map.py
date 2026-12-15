"""Studwall: a real-size stud wall in Blender, and four wall maps cut from it.

Run inside Blender:
    ns = {}; exec(open(r".../tools/blender-studwall-map.py", encoding="utf-8").read(), ns)
    ns["build"](seed=1)                 # purges and rebuilds Studwall_BM
    ns["render_map"](1, path)           # map 1, every level seen together
    ns["render_map"](3, path, level=2)  # map 3, level 2 only (Foundry layer)
    ns["render_all"]()                  # all maps and levels into art/Battlemaps/Studwall

The wall copies the "wall model" object (Wallspace_BM) at real size, in metres: 2.00 m long, 2.13 m
high, a 156 mm frame between two plasterboard skins. Skirting boards and carpet are on the OUTSIDE
of the plasterboard, never inside the cavity. One cavity thick: a single row of bays.

A map is plan view: a straight-down orthographic camera looks into one bay, and the camera's clip
planes slice the wall (everything above the cut is gone, as if the top plate were lifted away). Each
map lies inside one height band of the wall; none crosses the dwang (the staggered blocking about
halfway up). Levels inside a map are Folk-made only: platforms, ladders, offcut piles left from the
build. One square is 10 mm, so a map frame of 640 x 360 mm is 64 x 36 squares.

    Map 1  Insulation Run   1 level   bay 2, below the dwang, floor = bottom plate
    Map 2  Dwang Walk       1 level   bay 2, above the dwang, floor = top of the dwang board
    Map 3  Platform Bay     2 levels  bay 3, below the dwang, Folk platform on a stud cleat
    Map 4  Stack and Span   3 levels  bay 3, above the dwang, offcut pile and a plank deck

Carpet and skirting are cut from Wallspace.png (models/textures/studwall); timber, insulation and
cardboard are made in the shader, in the colours of the two pictures. Does not save the .blend.
"""
import math
import os
import random

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector, noise

ROOT = r"K:\UnityProjects\Underfoot"
SRC_A = os.path.join(ROOT, "art", "Battlemaps", "image_baefe6c.jpeg")
SRC_B = os.path.join(ROOT, "art", "Battlemaps", "Wallspace.png")
TEXDIR = os.path.join(ROOT, "models", "textures", "studwall")
OUTDIR = os.path.join(ROOT, "art", "Battlemaps", "Studwall")
BASE = "UF_Studwall_"
ORIGIN = Vector((-16.681, 31.0, -1.351))      # wall start, front face, floor top; beside the wall model

# ------------------------------------------------------------------ the wall, metres, root-local
# x along the wall, y through it (front = room side 1), z up from the floor top
LENGTH = 2.0
SKIRT_F, DRY_F, FRAME, DRY_B, SKIRT_B = (0.0, 0.021), (0.021, 0.031), (0.031, 0.187), (0.187, 0.197), (0.197, 0.218)
YC = (FRAME[0] + FRAME[1]) / 2                # middle of the cavity
H_WALL, H_SKIRT = 2.130, 0.104
PLATE = (0.0, 0.063)
TOP = (2.067, 2.130)
STUDS = [(0.224, 0.287), (0.924, 0.988), (1.626, 1.689)]
DWANG = {2: (0.964, 1.027), 3: (1.029, 1.093)}            # staggered, one per bay
BAY = {2: (0.287, 0.924), 3: (0.988, 1.626)}              # between studs
FLOOR_PLATE = PLATE[1]
MAP_W, MAP_H = 0.64, 0.36                                 # 64 x 36 squares

CAM_Z = 2.6


def bay_c(n):
    return (BAY[n][0] + BAY[n][1]) / 2


# map: bay, floors (top of each level's floor)
MAPS = {
    1: dict(name="Insulation Run", bay=2, floors=[PLATE[1]]),
    2: dict(name="Dwang Walk", bay=2, floors=[DWANG[2][1]]),
    3: dict(name="Platform Bay", bay=3, floors=[PLATE[1], PLATE[1] + 0.10]),
    4: dict(name="Stack and Span", bay=3, floors=[DWANG[3][1], DWANG[3][1] + 0.10, DWANG[3][1] + 0.20]),
}
HEAD = 0.12                                               # height shown above the top floor


def cut_of(m, level):
    """Slice height of a level (0-based): just under the next floor, else HEAD above its own."""
    f = MAPS[m]["floors"]
    return (f[level] + HEAD) if level == len(f) - 1 else f[level + 1] - 0.012


# ------------------------------------------------------------------ pictures
def _top_down(img):
    w, h = img.size
    return np.array(img.pixels[:], np.float32).reshape(h, w, 4)[::-1, :, :3]


def _save(name, arr):
    h, w = arr.shape[:2]
    rgba = np.ones((h, w, 4), np.float32)
    rgba[:, :, :3] = arr
    img = bpy.data.images.new(BASE + name + "_tmp", w, h, alpha=False)
    img.pixels.foreach_set(np.ascontiguousarray(rgba[::-1]).ravel())
    img.filepath_raw = os.path.join(TEXDIR, name + ".jpg")
    img.file_format = "JPEG"
    img.save()
    bpy.data.images.remove(img)


def make_textures():
    """Cuts material samples from the two pictures into models/textures/studwall."""
    os.makedirs(TEXDIR, exist_ok=True)
    b = bpy.data.images.load(SRC_B, check_existing=False)
    B = _top_down(b)
    _save("carpet", B[800:1060, 1200:1880])
    _save("skirt", B[100:180, 40:1800])
    bpy.data.images.remove(b)


# ------------------------------------------------------------------ materials
def add_clip(m):
    """Lets the shader cut away everything above a world height (node 'ClipZ'; 1000 = no cut). Used by
    the perspective views, where the camera's clip planes cannot make a level cut."""
    nt = m.node_tree
    out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
    src = out.inputs["Surface"].links[0].from_socket
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    gt = nt.nodes.new("ShaderNodeMath")
    gt.operation = "GREATER_THAN"
    val = nt.nodes.new("ShaderNodeValue")
    val.name = val.label = "ClipZ"
    val.outputs[0].default_value = 1000.0
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(geo.outputs["Position"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Z"], gt.inputs[0])
    nt.links.new(val.outputs[0], gt.inputs[1])
    nt.links.new(gt.outputs[0], mix.inputs["Fac"])
    nt.links.new(src, mix.inputs[1])
    nt.links.new(tr.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs["Surface"])
    m.use_transparent_shadow = True


def mat_image(name, file, rough=0.85):
    m = bpy.data.materials.new(BASE + name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = rough
    img = bpy.data.images.load(os.path.join(TEXDIR, file + ".jpg"), check_existing=True)
    img.colorspace_settings.name = "sRGB"
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    tex.extension = "MIRROR"                            # mirrored tiles hide the seams of a cut-out sample
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    add_clip(m)
    return m


def mat_wood(name, dark, light, rough=0.8, grain=(6.0, 50.0)):
    """Plank grain from noise stretched along the UV's u axis (u runs along the board). Colours are
    the dark and light ends of the timber in the two pictures."""
    m = mat_color(name, light, rough)
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (grain[0], grain[1], 1.0)
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = 1.0
    n.inputs["Detail"].default_value = 4
    n.inputs["Roughness"].default_value = 0.65
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.30
    ramp.color_ramp.elements[1].position = 0.70
    ramp.color_ramp.elements[0].color = (*dark, 1)
    ramp.color_ramp.elements[1].color = (*light, 1)
    nt.links.new(tc.outputs["UV"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], n.inputs["Vector"])
    nt.links.new(n.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    return m


def mat_insulation():
    """Pink fibreglass: fine noise between two pinks, with a bump. Object coordinates, so no UVs."""
    m = mat_color("Insulation", (0.8, 0.5, 0.5), 0.95)
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = 90
    n.inputs["Detail"].default_value = 6
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (0.60, 0.26, 0.27, 1)
    ramp.color_ramp.elements[1].color = (0.96, 0.62, 0.58, 1)
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.5
    nt.links.new(tc.outputs["Object"], n.inputs["Vector"])
    nt.links.new(n.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(n.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def mat_color(name, rgb, rough=0.5, metal=0.0):
    m = bpy.data.materials.new(BASE + name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    add_clip(m)
    return m


def materials():
    M = {}
    M["timber"] = mat_wood("Timber", (0.09, 0.05, 0.027), (0.27, 0.16, 0.085))      # the old framing
    M["beam"] = mat_wood("Beam", (0.42, 0.28, 0.14), (0.74, 0.54, 0.30), 0.7, (4.0, 36.0))   # new wood Folk work
    M["carpet"] = mat_image("Carpet", "carpet", 0.95)
    M["skirt"] = mat_image("Skirting", "skirt", 0.45)
    M["insul"] = mat_insulation()
    M["card"] = mat_color("Cardboard", (0.55, 0.40, 0.23), 0.9)
    M["plaster"] = mat_color("Plasterboard", (0.78, 0.76, 0.70), 0.9)
    M["subfloor"] = mat_color("Subfloor", (0.20, 0.13, 0.08), 0.9)
    M["dark"] = mat_color("Dark", (0.02, 0.02, 0.02), 0.9)
    M["twine"] = mat_color("Twine", (0.62, 0.50, 0.32), 0.95)
    M["black"] = mat_color("CableBlack", (0.025, 0.025, 0.03), 0.35)
    M["white"] = mat_color("CableWhite", (0.78, 0.77, 0.72), 0.35)
    M["brown"] = mat_color("CableBrown", (0.32, 0.14, 0.06), 0.4)
    M["copper"] = mat_color("Copper", (0.62, 0.30, 0.17), 0.3, 1.0)
    M["pvc"] = mat_color("Pvc", (0.58, 0.60, 0.62), 0.4)
    M["steel"] = mat_color("Steel", (0.50, 0.50, 0.52), 0.35, 1.0)
    M["chip"] = mat_color("Chips", (0.62, 0.45, 0.27), 0.9)
    M["dust"] = mat_color("Dust", (0.38, 0.36, 0.33), 1.0)
    M["chalk"] = mat_color("PlasterChips", (0.60, 0.59, 0.55), 0.95)
    M["spool"] = mat_color("Spool", (0.55, 0.12, 0.10), 0.6)
    return M


# ------------------------------------------------------------------ geometry builder
class Builder:
    """Collects solids (boxes, rods, lumps) in root-local metres, then becomes one mesh object."""

    def __init__(self):
        self.bm = bmesh.new()
        self.uv = self.bm.loops.layers.uv.new("UV")

    def box(self, c, size, rot=(0, 0, 0), grain=0, tile=(1.0, 0.07), off=(0.0, 0.0)):
        bm = self.bm
        verts = bmesh.ops.create_cube(bm, size=1.0)["verts"]
        for v in verts:
            v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
        bm.normal_update() if hasattr(bm, "normal_update") else None
        faces = {f for v in verts for f in v.link_faces}
        for f in faces:
            n = max(range(3), key=lambda k: abs(f.normal[k]))
            a, b = [k for k in range(3) if k != n]
            u, w = (grain, b if a == grain else a) if grain in (a, b) else (a, b)
            for loop in f.loops:
                co = loop.vert.co
                loop[self.uv].uv = (co[u] / tile[0] + off[0], co[w] / tile[1] + off[1])
        T = Matrix.Translation(c) @ Euler(rot).to_matrix().to_4x4()
        bmesh.ops.transform(bm, matrix=T, verts=verts)

    def rod(self, p0, p1, r, seg=8):
        p0, p1 = Vector(p0), Vector(p1)
        d = p1 - p0
        if d.length < 1e-6:
            return
        geom = bmesh.ops.create_cone(self.bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=d.length)["verts"]
        T = Matrix.Translation((p0 + p1) / 2) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4()
        bmesh.ops.transform(self.bm, matrix=T, verts=geom)

    def lump(self, c, radii, rng, lump=0.35, subdiv=3):
        geom = bmesh.ops.create_icosphere(self.bm, subdivisions=subdiv, radius=1.0)["verts"]
        s = rng.uniform(0, 100)
        for v in geom:
            d = v.co.normalized()
            co = d * (1 + lump * noise.noise(d * 1.9 + Vector((s, s, s))))
            co.z = max(co.z, -0.25)                      # flat-ish base
            v.co = Vector((co.x * radii[0], co.y * radii[1], co.z * radii[2]))
        bmesh.ops.transform(self.bm, matrix=Matrix.Translation(c), verts=geom)

    def finish(self, name, mat, coll, parent, smooth=False):
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces[:])
        me = bpy.data.meshes.new(BASE + name)
        self.bm.to_mesh(me)
        self.bm.free()
        for p in me.polygons:
            p.use_smooth = smooth
        ob = bpy.data.objects.new(BASE + name, me)
        if mat:
            me.materials.append(mat)
        coll.objects.link(ob)
        ob.parent = parent
        return ob


def curve(name, pts, r, mat, coll, parent):
    cu = bpy.data.curves.new(BASE + name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = r
    cu.bevel_resolution = 2
    cu.resolution_u = 10
    cu.use_fill_caps = True
    sp = cu.splines.new("BEZIER")
    sp.bezier_points.add(len(pts) - 1)
    for bp, p in zip(sp.bezier_points, pts):
        bp.co = p
        bp.handle_left_type = bp.handle_right_type = "AUTO"
    ob = bpy.data.objects.new(BASE + name, cu)
    cu.materials.append(mat)
    coll.objects.link(ob)
    ob.parent = parent
    return ob


# ------------------------------------------------------------------ the wall
def strips(a0, a1, holes, lo, hi):
    """x-strips of [a0,a1] and, per strip, the z-intervals left once the holes are cut."""
    xs = sorted({a0, a1} | {x for h in holes for x in (h[0], h[1]) if a0 < x < a1})
    out = []
    for xa, xb in zip(xs, xs[1:]):
        z, start = [], lo
        for h in sorted((h for h in holes if h[0] <= xa and h[1] >= xb), key=lambda h: h[2]):
            if h[2] > start:
                z.append((start, h[2]))
            start = max(start, h[3])
        if start < hi:
            z.append((start, hi))
        out.append((xa, xb, z))
    return out


def sheet(name, y, z0, z1, holes, mat, coll, root, tile):
    b = Builder()
    for xa, xb, zs in strips(0.0, LENGTH, holes, z0, z1):
        for za, zb in zs:
            b.box(((xa + xb) / 2, (y[0] + y[1]) / 2, (za + zb) / 2), (xb - xa, y[1] - y[0], zb - za), grain=0, tile=tile)
    return b.finish(name, mat, coll, root)


def timber(name, x0, x1, y0, y1, z0, z1, mat, coll, root, rng):
    b = Builder()
    size = (x1 - x0, y1 - y0, z1 - z0)
    grain = max(range(3), key=lambda k: size[k])
    across = max(s for k, s in enumerate(size) if k != grain)      # one board image across the widest face
    b.box(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), size, grain=grain,
          tile=(1.48 * across / 0.07, across), off=(rng.random(), 0.0))
    return b.finish(name, mat, coll, root)


# openings: Folk-sized gaps through the plasterboard (and the skirting where they reach the floor)
HOLES_FRONT = [(1.10, 1.22, 0.0, 0.090),               # map 3: a door at floor level
               (1.40, 1.52, 1.100, 1.190)]             # map 4: a gap above the dwang
HOLES_BACK = [(0.45, 0.60, 1.030, 1.120)]              # map 2: a gap at dwang height


def build_wall(M, coll, root, rng):
    for n, (x0, x1) in enumerate(STUDS, 1):
        timber(f"Stud_{n}", x0, x1, *FRAME, PLATE[1], TOP[0], M["timber"], coll, root, rng)
    timber("Plate_Bottom", 0, LENGTH, *FRAME, *PLATE, M["timber"], coll, root, rng)
    timber("Plate_Top", 0, LENGTH, *FRAME, *TOP, M["timber"], coll, root, rng)
    for n in (2, 3):
        timber(f"Dwang_{n}", BAY[n][0] + 0.003, BAY[n][1] - 0.003, *FRAME, *DWANG[n], M["timber"], coll, root, rng)
    sheet("Plasterboard_Front", DRY_F, 0.002, H_WALL, HOLES_FRONT, M["plaster"], coll, root, (1, 1))
    sheet("Plasterboard_Back", DRY_B, 0.002, H_WALL, HOLES_BACK, M["plaster"], coll, root, (1, 1))
    sheet("Skirting_Front", SKIRT_F, 0.0, H_SKIRT, [h for h in HOLES_FRONT if h[2] < H_SKIRT], M["skirt"], coll, root, (2.29, 0.104))
    sheet("Skirting_Back", SKIRT_B, 0.0, H_SKIRT, [], M["skirt"], coll, root, (2.29, 0.104))
    # subfloor under everything, carpet only outside the skirting
    b = Builder()
    b.box((LENGTH / 2, YC, -0.015), (LENGTH + 0.2, 1.12, 0.03), grain=0, tile=(1.48, 0.07))
    b.finish("Subfloor", M["subfloor"], coll, root)
    for tag, y0, y1 in (("Front", -0.45, 0.0), ("Back", SKIRT_B[1], SKIRT_B[1] + 0.45)):
        c = Builder()
        c.box((LENGTH / 2, (y0 + y1) / 2, 0.006), (LENGTH + 0.2, y1 - y0, 0.012), tile=(0.20, 0.077))
        c.finish("Carpet_" + tag, M["carpet"], coll, root)


# ------------------------------------------------------------------ small things
def mound(b, cx, cy, z0, rx, ry, h, rng, n=6, lump=0.4):
    for _ in range(n):
        b.lump((cx + rng.uniform(-0.6, 0.6) * rx, cy + rng.uniform(-0.6, 0.6) * ry, z0 + 0.004),
               (rx * rng.uniform(0.4, 0.7), ry * rng.uniform(0.4, 0.7), h * rng.uniform(0.7, 1.0)), rng, lump)


def nail(b, p, ang, length=0.045, r=0.0012):
    """A nail lying on the floor at p, pointing along `ang`."""
    d = Vector((math.cos(ang), math.sin(ang), 0))
    p = Vector(p) + Vector((0, 0, r))
    b.rod(p, p + d * length, r, 6)
    b.rod(p - d * 0.0015, p + d * 0.0005, r * 2.6, 8)


def chips(b, rng, region, z, n, size=(0.002, 0.006)):
    x0, x1, y0, y1 = region
    for _ in range(n):
        w, l = rng.uniform(*size) * 0.6, rng.uniform(*size)
        b.box((rng.uniform(x0, x1), rng.uniform(y0, y1), z + 0.0007), (l, w, 0.0012),
              rot=(0, 0, rng.uniform(0, math.pi)), grain=0, tile=(0.05, 0.02))


def paperclip(b, c, ang):
    pts = [(0.000, 0.000), (0.020, 0.000), (0.020, 0.008), (0.004, 0.008), (0.004, -0.003), (0.015, -0.003)]
    ca, sa = math.cos(ang), math.sin(ang)
    P = [(c[0] + x * ca - y * sa, c[1] + x * sa + y * ca, c[2]) for x, y in pts]
    for p0, p1 in zip(P, P[1:]):
        b.rod(p0, p1, 0.0004, 5)


def vertical_pipe(M, name, x, y, z0, z1, r, mat, coll, root, clips=(), cuts=()):
    """A pipe standing in the cavity. `cuts` are the slice heights of the maps it crosses: a disc just
    under each one closes the cut pipe, so the plan view shows metal, not the floor through it."""
    b = Builder()
    b.rod((x, y, z0), (x, y, z1), r, 20)
    for z in cuts:
        b.rod((x, y, z - 0.0008), (x, y, z - 0.0002), r, 20)
    ob = b.finish(name, mat, coll, root, smooth=True)
    for z in clips:                                      # strap and tab
        c = Builder()
        c.rod((x, y, z), (x, y, z + 0.006), r + 0.0012, 20)
        c.box((x, y + r + 0.004, z + 0.003), (0.012, 0.008, 0.0015))
        c.finish(f"{name}_Clip_{int(z * 100)}", M["steel"], coll, root)
    return ob


def hole_ring(M, name, p, r, axis, coll, root):
    b = Builder()
    p = Vector(p)
    d = {"x": Vector((0.0008, 0, 0)), "z": Vector((0, 0, 0.0008))}[axis]
    b.rod(p, p + d, r, 16)
    b.finish(name, M["dark"], coll, root)


def rope_ladder(M, name, top, foot, width, coll, root, rung=0.008, cord=0.0007, rung_r=0.0012):
    top, foot = Vector(top), Vector(foot)
    side = Vector((0, 1, 0)) * (width / 2)
    cords, rungs = Builder(), Builder()
    for s in (side, -side):
        cords.rod(top + s, foot + s, cord, 5)
    n = max(2, int((top - foot).length / rung))
    for i in range(n + 1):
        c = foot + (top - foot) * (i / n)
        rungs.rod(c - side, c + side, rung_r, 6)
    cords.finish(name + "_Cords", M["twine"], coll, root)
    rungs.finish(name + "_Rungs", M["beam"], coll, root)


def plank_ladder(M, name, top, foot, width, coll, root, rung=0.010):
    top, foot = Vector(top), Vector(foot)
    side = Vector((0, 1, 0)) * (width / 2)
    b = Builder()
    for s in (side, -side):
        b.rod(top + s, foot + s, 0.0016, 6)
    n = max(2, int((top - foot).length / rung))
    for i in range(1, n + 1):
        c = foot + (top - foot) * (i / n)
        b.box(c, (0.0035, width + 0.004, 0.0018), grain=1, tile=(0.1, 0.01))
    b.finish(name, M["beam"], coll, root)


def planks(M, name, x0, x1, y0, y1, ztop, rng, coll, root, thick=0.004, w=0.0085):
    """A deck of lolly-stick planks laid across, with two bearers underneath. Folk-made."""
    b = Builder()
    x = x0
    while x + w <= x1 + 1e-6:
        b.box((x + w / 2, (y0 + y1) / 2 + rng.uniform(-0.002, 0.002), ztop - thick / 2),
              (w - 0.0008, (y1 - y0) + rng.uniform(-0.004, 0.004), thick), grain=1, tile=(0.20, 0.0085), off=(rng.random(), 0))
        x += w
    b.finish(name, M["beam"], coll, root)
    s = Builder()
    for y in (y0 + 0.012, y1 - 0.012):
        s.box(((x0 + x1) / 2, y, ztop - thick - 0.003), (x1 - x0, 0.006, 0.006), grain=0, tile=(0.2, 0.01))
    s.finish(name + "_Bearers", M["timber"], coll, root)


def post(b, x, y, z0, z1, w=0.010):
    b.box((x, y, (z0 + z1) / 2), (w, w, z1 - z0), grain=2, tile=(0.15, 0.012))


def lashing(M, name, p, coll, root, r=0.0014):
    b = Builder()
    for k in range(3):
        b.rod((p[0] - 0.006, p[1], p[2] + k * 0.0012), (p[0] + 0.006, p[1], p[2] + k * 0.0012), r, 5)
    b.finish(name, M["twine"], coll, root)


def cable_bundle(M, name, base_pts, z, colours, coll, root, spread=0.0055, r=0.0018):
    """Several cables on a shared path, side by side in y, lying at height z."""
    for k, col in enumerate(colours):
        off = (k - (len(colours) - 1) / 2) * spread
        pts = [(x, y + off, z + r + (0.0004 if k % 2 else 0)) for x, y in base_pts]
        curve(f"{name}_{col}", pts, r, M[col], coll, root)


# ------------------------------------------------------------------ the four maps
def map1(M, coll, root, rng):
    """Insulation Run: bay 2 below the dwang. One level, the bottom plate."""
    z = FLOOR_PLATE
    b = Builder()
    mound(b, 0.36, 0.085, z, 0.060, 0.060, 0.075, rng, n=7)
    mound(b, 0.44, 0.150, z, 0.050, 0.030, 0.060, rng, n=4)
    mound(b, 0.86, 0.120, z, 0.050, 0.070, 0.070, rng, n=6)
    b.finish("Insulation", M["insul"], coll, root, smooth=True)
    vertical_pipe(M, "Pipe_Copper", 0.80, 0.075, 0.0, 2.10, 0.0075, M["copper"], coll, root, clips=(0.30, 0.70),
                  cuts=(cut_of(1, 0), cut_of(2, 0)))
    hole_ring(M, "Pipe_Collar", (0.80, 0.075, z), 0.0115, "z", coll, root)
    # cables slack across the floor, in at one stud and out at the other
    path = [(0.287, 0.150), (0.38, 0.150), (0.48, 0.130), (0.57, 0.100), (0.64, 0.100), (0.72, 0.130), (0.82, 0.160), (0.924, 0.140)]
    cable_bundle(M, "Cable", path, z, ("black", "white", "brown"), coll, root)
    for y in (0.150, 0.140):
        hole_ring(M, f"CableHole_{int(y * 1000)}", (0.2875, y, z + 0.006), 0.0075, "x", coll, root)
    d = Builder()
    for _ in range(6):
        nail(d, (rng.uniform(0.34, 0.88), rng.uniform(0.045, 0.175), z), rng.uniform(0, 6.28))
    paperclip(d, (0.70, 0.050, z + 0.0004), 0.3)
    paperclip(d, (0.42, 0.120, z + 0.0004), 2.0)
    d.finish("Hardware", M["steel"], coll, root)
    c = Builder()
    chips(c, rng, (0.30, 0.91, 0.04, 0.18), z, 70)
    c.finish("Sawdust", M["chip"], coll, root)
    p = Builder()
    chips(p, rng, (0.50, 0.91, 0.04, 0.18), z, 22, size=(0.003, 0.008))
    p.finish("PlasterChips", M["chalk"], coll, root)
    o = Builder()
    o.box((0.62, 0.050, z + 0.006), (0.050, 0.022, 0.012), rot=(0, 0, 0.35), grain=0, tile=(0.3, 0.02), off=(rng.random(), 0))
    o.finish("Offcut", M["beam"], coll, root)


def map2(M, coll, root, rng):
    """Dwang Walk: bay 2 above the dwang. One level, the top of the dwang board."""
    z = DWANG[2][1]
    hole_ring(M, "Pipe_Collar_Dwang", (0.80, 0.075, z), 0.0115, "z", coll, root)    # map 1's pipe carries on up
    b = Builder()
    mound(b, 0.865, 0.135, z, 0.040, 0.040, 0.055, rng, n=5)
    mound(b, 0.33, 0.160, z, 0.030, 0.025, 0.040, rng, n=3)
    b.finish("Insulation", M["insul"], coll, root, smooth=True)
    path = [(0.287, 0.060), (0.36, 0.070), (0.44, 0.110), (0.52, 0.130), (0.60, 0.085), (0.68, 0.050), (0.74, 0.070), (0.924, 0.050)]
    cable_bundle(M, "CableRun", path, z, ("black", "white", "brown", "copper"), coll, root, spread=0.0052)
    for y in (0.047, 0.056, 0.062, 0.070):
        hole_ring(M, f"CableHole_{int(y * 1000)}", (0.2875, y, z + 0.006), 0.0075, "x", coll, root)
    curve("CableDrop", [(0.40, 0.165, 1.55), (0.405, 0.165, 1.30), (0.41, 0.150, z + 0.01), (0.46, 0.125, z + 0.0025)], 0.0018, M["black"], coll, root)
    d = Builder()
    for p0 in ((0.40, 0.080), (0.55, 0.170), (0.70, 0.150)):          # nails driven through from above
        d.rod((p0[0], p0[1], z), (p0[0], p0[1], z + 0.022), 0.0012, 6)
        d.rod((p0[0], p0[1], z + 0.022), (p0[0], p0[1], z + 0.0235), 0.0032, 8)
    paperclip(d, (0.78, 0.040, z + 0.0004), 1.1)
    d.finish("Hardware", M["steel"], coll, root)
    c = Builder()
    chips(c, rng, (0.30, 0.91, 0.04, 0.18), z, 55)
    c.finish("Sawdust", M["chip"], coll, root)
    p = Builder()
    chips(p, rng, (0.44, 0.64, 0.04, 0.18), z, 35, size=(0.003, 0.009))
    p.finish("PlasterChips", M["chalk"], coll, root)
    card = Builder()
    card.box((0.62, 0.170, z + 0.0015), (0.060, 0.034, 0.003), rot=(0, 0, 0.12), grain=0, tile=(0.1, 0.05))
    card.finish("Card", M["card"], coll, root)


def map3(M, coll, root, rng):
    """Platform Bay: bay 3 below the dwang. Two levels: the plate, and a Folk platform on a stud cleat."""
    z0, z1 = MAPS[3]["floors"]
    x0 = BAY[3][0]
    b = Builder()
    mound(b, 1.54, 0.085, z0, 0.050, 0.050, 0.065, rng, n=6)
    mound(b, 1.20, 0.165, z0, 0.045, 0.020, 0.040, rng, n=3)
    b.finish("Insulation", M["insul"], coll, root, smooth=True)
    vertical_pipe(M, "Pipe_Drain", 1.52, 0.130, 0.0, 2.10, 0.0165, M["pvc"], coll, root, clips=(0.35, 0.80),
                  cuts=(cut_of(3, 0), cut_of(3, 1)))
    hole_ring(M, "Pipe_Collar", (1.52, 0.130, z0), 0.020, "z", coll, root)
    path = [(0.988, 0.045), (1.06, 0.045), (1.20, 0.040), (1.34, 0.052), (1.46, 0.052), (1.626, 0.030)]
    cable_bundle(M, "Cable", path, z0, ("black", "white"), coll, root, spread=0.006)
    for y in (0.042, 0.048):
        hole_ring(M, f"CableHole_{int(y * 1000)}", (0.9885, y, z0 + 0.006), 0.0075, "x", coll, root)
    # Folk platform: cleat on the stud, posts at the far end, planks, rope ladder down
    p = Builder()
    p.box((x0 + 0.014, 0.110, z1 - 0.014), (0.028, 0.100, 0.012), grain=1, tile=(0.15, 0.02))          # cleat
    p.box((x0 + 0.007, 0.110, z1 - 0.024), (0.006, 0.100, 0.012), grain=2, tile=(0.15, 0.02))
    for y in (0.070, 0.150):
        post(p, 1.330, y, z0, z1 - 0.004)
    p.box((1.330, 0.110, z1 - 0.010), (0.020, 0.100, 0.008), grain=1, tile=(0.15, 0.02))              # cap beam
    p.finish("Platform_Support", M["timber"], coll, root)
    planks(M, "Platform_Deck", x0 + 0.025, 1.345, 0.058, 0.162, z1, rng, coll, root)
    for y in (0.070, 0.150):
        lashing(M, f"Lashing_{int(y * 100)}", (1.330, y, z1 - 0.030), coll, root)
    rope_ladder(M, "RopeLadder", (1.355, 0.110, z1 - 0.002), (1.395, 0.110, z0), 0.016, coll, root)
    curve("Rail", [(1.335, 0.062, z1 + 0.028), (1.33, 0.110, z1 + 0.024), (1.335, 0.158, z1 + 0.028)], 0.0006, M["twine"], coll, root)
    r = Builder()
    for y in (0.062, 0.158):
        r.rod((1.335, y, z1), (1.335, y, z1 + 0.030), 0.0012, 5)
    r.finish("Rail_Posts", M["beam"], coll, root)
    d = Builder()                                                    # left over from the build
    for _ in range(5):
        nail(d, (rng.uniform(1.0, 1.60), rng.uniform(0.045, 0.175), z0), rng.uniform(0, 6.28))
    paperclip(d, (1.10, 0.150, z0 + 0.0004), 0.9)
    d.finish("Hardware", M["steel"], coll, root)
    s = Builder()                                                    # a spool of thread
    s.rod((1.44, 0.165, z0 + 0.0018), (1.44, 0.165, z0 + 0.0238), 0.012, 16)
    s.finish("Spool", M["spool"], coll, root, smooth=True)
    c = Builder()
    chips(c, rng, (1.0, 1.60, 0.04, 0.18), z0, 60)
    c.finish("Sawdust", M["chip"], coll, root)
    q = Builder()
    chips(q, rng, (1.10, 1.30, 0.03, 0.08), z0, 20, size=(0.003, 0.008))
    q.finish("PlasterChips", M["chalk"], coll, root)


def map4(M, coll, root, rng):
    """Stack and Span: bay 3 above the dwang. Three levels: the dwang, an offcut pile, a plank deck."""
    z0, z1, z2 = MAPS[4]["floors"]
    x0 = BAY[3][0]
    b = Builder()
    mound(b, 1.55, 0.140, z0, 0.045, 0.035, 0.055, rng, n=5)
    b.finish("Insulation", M["insul"], coll, root, smooth=True)
    path = [(0.988, 0.150), (1.10, 0.160), (1.25, 0.140), (1.40, 0.150), (1.626, 0.120)]
    cable_bundle(M, "Cable", path, z0, ("black", "white", "brown"), coll, root, spread=0.0055)
    for y in (0.144, 0.150, 0.156):
        hole_ring(M, f"CableHole_{int(y * 1000)}", (0.9885, y, z0 + 0.006), 0.0075, "x", coll, root)
    # level 2: a pile of offcuts left by the builder, cross-laid, 100 mm high
    p = Builder()
    layers = [(0.150, 0.050), (0.110, 0.070), (0.140, 0.052), (0.100, 0.066), (0.120, 0.056)]
    z = z0
    cx, cy = 1.12, 0.090
    for i, (sx, sy) in enumerate(layers):
        if i % 2:
            sx, sy = sy + 0.04, sx - 0.04
        p.box((cx + rng.uniform(-0.004, 0.004), cy + rng.uniform(-0.004, 0.004), z + 0.010), (sx, sy, 0.020),
              rot=(0, 0, rng.uniform(-0.06, 0.06)), grain=0 if not i % 2 else 1, tile=(0.3, 0.04), off=(rng.random(), rng.random()))
        z += 0.020
    p.finish("Offcut_Pile", M["beam"], coll, root)
    rope_ladder(M, "RopeLadder", (cx - 0.060, 0.080, z1 - 0.002), (cx - 0.100, 0.080, z0), 0.016, coll, root)
    # level 3: a deck on posts, with a cleat on the stud, standing clear over the pile
    t = Builder()
    t.box((x0 + 0.014, 0.120, z2 - 0.014), (0.028, 0.090, 0.012), grain=1, tile=(0.15, 0.02))          # cleat
    for x, y in ((1.40, 0.090), (1.40, 0.150)):
        post(t, x, y, z0, z2 - 0.004, 0.012)
    t.box((1.40, 0.120, z2 - 0.010), (0.020, 0.090, 0.008), grain=1, tile=(0.15, 0.02))
    t.finish("Deck_Support", M["timber"], coll, root)
    planks(M, "Deck", x0 + 0.025, 1.415, 0.075, 0.165, z2, rng, coll, root)
    for x, y in ((1.40, 0.090), (1.40, 0.150)):
        lashing(M, f"Lashing_{int(y * 100)}", (x, y, z2 - 0.030), coll, root)
    plank_ladder(M, "PlankLadder", (1.10, 0.060, z2 - 0.004), (cx + 0.050, 0.060, z1 - 0.002), 0.018, coll, root)
    d = Builder()                                                    # left over from the build
    for _ in range(5):
        nail(d, (rng.uniform(1.25, 1.60), rng.uniform(0.045, 0.175), z0), rng.uniform(0, 6.28))
    paperclip(d, (1.28, 0.050, z0 + 0.0004), 2.6)
    d.finish("Hardware", M["steel"], coll, root)
    c = Builder()
    chips(c, rng, (1.0, 1.60, 0.04, 0.18), z0, 55)
    c.finish("Sawdust", M["chip"], coll, root)
    q = Builder()
    chips(q, rng, (1.25, 1.45, 0.04, 0.18), z0, 25, size=(0.003, 0.008))
    q.finish("PlasterChips", M["chalk"], coll, root)
    card = Builder()
    card.box((1.50, 0.050, z0 + 0.0015), (0.058, 0.034, 0.003), rot=(0, 0, -0.2), grain=0, tile=(0.1, 0.05))
    card.finish("Card", M["card"], coll, root)


MAP_FUNCS = {1: map1, 2: map2, 3: map3, 4: map4}


# ------------------------------------------------------------------ assembly
def purge():
    sc = bpy.data.scenes.get(BASE + "Render")
    if sc:
        bpy.data.scenes.remove(sc)
    for o in [o for o in bpy.data.objects if o.name.startswith(BASE)]:
        bpy.data.objects.remove(o)
    top = bpy.data.collections.get("Studwall_BM")
    if top:
        for c in list(top.children_recursive)[::-1] + [top]:
            bpy.data.collections.remove(c)
    for group in (bpy.data.meshes, bpy.data.curves, bpy.data.cameras, bpy.data.lights, bpy.data.materials,
                  bpy.data.images, bpy.data.worlds):
        for item in list(group):
            if item.name.startswith(BASE):
                group.remove(item)


def build(seed=1, textures=True):
    parent = bpy.data.collections["Battlemaps"]
    old = bpy.data.collections.get("Studwall_BM")
    if old and old.name not in parent.children:
        raise RuntimeError("A 'Studwall_BM' collection exists outside Underfoot/Battlemaps; not touching it")
    purge()
    if textures:
        make_textures()
    noise.seed_set(seed)
    M = materials()
    top = bpy.data.collections.new("Studwall_BM")
    parent.children.link(top)
    root = bpy.data.objects.new(BASE + "Root", None)
    root.location = ORIGIN
    top.objects.link(root)
    wall = bpy.data.collections.new("Studwall_Wall")
    top.children.link(wall)
    build_wall(M, wall, root, random.Random(seed))
    cams = bpy.data.collections.new("Studwall_Cameras")
    top.children.link(cams)
    for m, spec in MAPS.items():
        coll = bpy.data.collections.new(f"Studwall_Map{m}_{spec['name'].replace(' ', '')}")
        top.children.link(coll)
        MAP_FUNCS[m](M, coll, root, random.Random(seed * 100 + m))
        add_camera(m, cams, root)
    render_scene()
    return {"objects": len(top.all_objects), "maps": {m: s["name"] for m, s in MAPS.items()}}


def add_camera(m, coll, root):
    spec = MAPS[m]
    cx = bay_c(spec["bay"])
    cam = bpy.data.cameras.new(BASE + f"Cam{m}")
    cam.type = "ORTHO"
    cam.ortho_scale = MAP_W
    co = bpy.data.objects.new(BASE + f"Cam{m}", cam)
    co.location = (cx, YC, CAM_Z)
    co.parent = root
    coll.objects.link(co)
    lo, hi = spec["floors"][0], cut_of(m, len(spec["floors"]) - 1)
    fr = bpy.data.objects.new(BASE + f"Frame{m}", None)          # the volume this map is cut from
    fr.empty_display_type = "CUBE"
    fr.location = (cx, YC, (lo + hi) / 2)
    fr.scale = (MAP_W / 2, MAP_H / 2, (hi - lo) / 2)
    fr.parent = root
    coll.objects.link(fr)
    set_clip(m, 0, False)


def set_clip(m, level, only):
    """Camera slice: everything from the first floor up to the top cut, or one level's slab only."""
    cam = bpy.data.objects[BASE + f"Cam{m}"].data
    f = MAPS[m]["floors"]
    cam.clip_start = CAM_Z - cut_of(m, level if only else len(f) - 1)
    cam.clip_end = CAM_Z - ((f[level] - 0.004) if only else -0.04)


def render_scene(size=(1920, 1080)):
    top = bpy.data.collections["Studwall_BM"]
    sc = bpy.data.scenes.get(BASE + "Render")
    if not sc:
        sc = bpy.data.scenes.new(BASE + "Render")
        world = bpy.data.worlds.new(BASE + "RenderWorld")
        world.use_nodes = True
        bg = world.node_tree.nodes["Background"]
        bg.inputs["Color"].default_value = (1, 1, 1, 1)
        bg.inputs["Strength"].default_value = 0.8
        sc.world = world
        r = sc.render
        r.engine = "BLENDER_EEVEE"
        r.film_transparent = True
        r.resolution_x, r.resolution_y = size
        r.resolution_percentage = 100
        r.image_settings.file_format = "PNG"
        r.image_settings.color_mode = "RGBA"
        sc.eevee.taa_render_samples = 48
        sc.eevee.use_raytracing = True
        sc.eevee.use_fast_gi = True
        sc.eevee.fast_gi_method = "AMBIENT_OCCLUSION_ONLY"
        try:
            sc.eevee.fast_gi_distance = 0.04
        except AttributeError:
            pass
        sc.view_settings.view_transform = "Standard"
    if top.name not in sc.collection.children:
        sc.collection.children.link(top)
    if BASE + "Sun" not in bpy.data.objects:                       # a gentle slant, no shadows
        li = bpy.data.lights.new(BASE + "Sun", "SUN")
        li.energy = 1.4
        li.use_shadow = False
        lo = bpy.data.objects.new(BASE + "Sun", li)
        lo.rotation_euler = (math.radians(25), math.radians(-20), 0)
        top.objects.link(lo)
    return sc


def render_map(m, path, level=None, fmt="PNG"):
    """Map `m` through its straight-down camera. level=None: every level together; level=1..n: that
    level's layer only (its floor and what stands on it, transparent elsewhere)."""
    sc = render_scene()
    sc.camera = bpy.data.objects[BASE + f"Cam{m}"]
    set_clip(m, 0 if level is None else level - 1, level is not None)
    keep = sc.render.filepath, sc.render.image_settings.file_format
    sc.render.filepath = path
    sc.render.image_settings.file_format = fmt
    try:
        bpy.ops.render.render(write_still=True, scene=sc.name)
    finally:
        sc.render.filepath, sc.render.image_settings.file_format = keep
        set_clip(m, 0, False)


def render_all():
    os.makedirs(OUTDIR, exist_ok=True)
    done = []
    for m, spec in MAPS.items():
        slug = spec["name"].lower().replace(" ", "-")
        p = os.path.join(OUTDIR, f"map{m}-{slug}.png")
        render_map(m, p)
        done.append(p)
        if len(spec["floors"]) > 1:
            for lv in range(1, len(spec["floors"]) + 1):
                p = os.path.join(OUTDIR, f"map{m}-{slug}-L{lv}.png")
                render_map(m, p, level=lv)
                done.append(p)
    return done


# ------------------------------------------------------------------ moody perspective views
# eye, look-at (root-local metres), lens mm, roll degrees, torch position, torch colour
MOODY = {
    1: dict(eye=(0.42, -0.12, 0.58), look=(0.58, 0.10, 0.07), lens=24, roll=-4, torch=(0.30, -0.02, 0.30), col=(1.0, 0.60, 0.28)),
    2: dict(eye=(0.52, -0.09, 1.46), look=(0.60, 0.10, 1.04), lens=24, roll=4, torch=(0.32, 0.00, 1.28), col=(1.0, 0.70, 0.38)),
    3: dict(eye=(1.00, -0.15, 0.50), look=(1.30, 0.11, 0.15), cut=0.20, lens=24, roll=-4, torch=(0.92, -0.08, 0.42), col=(1.0, 0.62, 0.30)),
    4: dict(eye=(1.00, -0.15, 1.66), look=(1.25, 0.11, 1.30), cut=1.33, lens=24, roll=4, torch=(0.92, -0.10, 1.60), col=(0.95, 0.72, 0.40)),
}


def _bounds_z(ob):
    ws = [ob.matrix_world @ Vector(c) for c in ob.bound_box]
    return min(w.z for w in ws), max(w.z for w in ws)


def _visible_for(m, ob):
    """Wall, the map's own things, and the pipe of its bay (a pipe runs through both maps of a bay)."""
    coll = [c for c in ob.users_collection]
    names = {c.name for c in coll}
    if "Studwall_Wall" in names or any(n.startswith(f"Studwall_Map{m}_") for n in names):
        return True
    bay = MAPS[m]["bay"]
    short = ob.name[len(BASE):]
    return short.startswith("Pipe_") and (("Copper" in short or "Collar_Dwang" in short or short == "Pipe_Collar") if bay == 2 else ("Drain" in short or short == "Pipe_Collar"))


def _cutaway(m, top):
    """Prepares a perspective view of map `m`: only its own things stay, and every material cuts away
    what is above `top` (root-local metres). Returns the undo function."""
    zc = ORIGIN.z + top
    scn = bpy.data.collections["Studwall_BM"]
    hidden = []
    for ob in list(scn.all_objects):
        if ob is None or ob.type not in {"MESH", "CURVE"} or ob.hide_render:
            continue
        if not _visible_for(m, ob) or _bounds_z(ob)[0] >= zc:
            ob.hide_render = True
            hidden.append(ob)
    clips = []
    for mat in bpy.data.materials:
        node = mat.node_tree.nodes.get("ClipZ") if mat.use_nodes and mat.name.startswith(BASE) else None
        if node:
            node.outputs[0].default_value = zc
            clips.append(node)

    def undo():
        for ob in hidden:
            ob.hide_render = False
        for node in clips:
            node.outputs[0].default_value = 1000.0
    return undo


def _moody_world():
    w = bpy.data.worlds.new(BASE + "MoodWorld")
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.05, 0.07, 0.10, 1)
    bg.inputs["Strength"].default_value = 0.6
    vol = w.node_tree.nodes.new("ShaderNodeVolumePrincipled")       # a little dust in the air
    vol.inputs["Density"].default_value = 0.5
    vol.inputs["Anisotropy"].default_value = 0.5
    w.node_tree.links.new(vol.outputs["Volume"], w.node_tree.nodes["World Output"].inputs["Volume"])
    return w


def render_moody(m, path, fog=True):
    """Map `m` in perspective: a high, wide, slightly tilted view over the cut-away wall, one warm
    torch beam from the side, a cold fill, dark air with a little dust. Not a map: a picture."""
    spec = MOODY[m]
    sc = render_scene()
    top = bpy.data.collections["Studwall_BM"]
    keep = dict(world=sc.world, cam=sc.camera, film=sc.render.film_transparent, path=sc.render.filepath,
                fmt=sc.render.image_settings.file_format, mode=sc.render.image_settings.color_mode,
                samples=sc.eevee.taa_render_samples)
    sun = bpy.data.objects[BASE + "Sun"]
    sun_hidden = sun.hide_render
    world = _moody_world()
    if not fog:
        world.node_tree.links.remove(world.node_tree.nodes["World Output"].inputs["Volume"].links[0])
    undo = _cutaway(m, spec.get("cut", cut_of(m, len(MAPS[m]["floors"]) - 1)))
    made = []

    def local(p):
        return ORIGIN + Vector(p)

    try:
        look = local(spec["look"])
        cd = bpy.data.cameras.new(BASE + "MoodCam")
        cd.lens, cd.clip_start, cd.clip_end = spec["lens"], 0.01, 20
        cd.dof.use_dof = spec.get("dof", True)
        cd.dof.focus_distance = (local(spec["eye"]) - look).length
        cd.dof.aperture_fstop = 5.0
        co = bpy.data.objects.new(BASE + "MoodCam", cd)
        top.objects.link(co)
        co.location = local(spec["eye"])
        q = (look - co.location).to_track_quat("-Z", "Y")
        co.rotation_euler = (q @ Euler((0, 0, math.radians(spec["roll"]))).to_quaternion()).to_euler()
        made.append((co, cd, bpy.data.cameras))

        def light(name, kind, pos, power, col, target=None, size=0.0, spot=None):
            ld = bpy.data.lights.new(BASE + name, kind)
            ld.energy, ld.color = power, col
            ld.shadow_soft_size = size
            if kind == "SPOT":
                ld.spot_size, ld.spot_blend = spot, 0.6
            lo = bpy.data.objects.new(BASE + name, ld)
            top.objects.link(lo)
            lo.location = local(pos)
            if target is not None:
                lo.rotation_euler = (look - lo.location).to_track_quat("-Z", "Y").to_euler()
            made.append((lo, ld, bpy.data.lights))

        light("Torch", "SPOT", spec["torch"], spec.get("power", 5.0), spec["col"], target=True, size=0.004, spot=math.radians(62))
        x, y, z = spec["look"]
        light("Eye", "POINT", spec["eye"], 0.6, (0.55, 0.65, 0.95), size=0.05)       # faint cold light from the lens
        light("Fill", "POINT", (x + 0.30, 0.30, z + 0.25), 2.5, (0.35, 0.50, 0.95), size=0.05)

        sun.hide_render = True
        sc.world = world
        sc.camera = co
        r = sc.render
        r.film_transparent = False
        r.image_settings.color_mode = "RGB"
        r.image_settings.file_format = "PNG"
        r.filepath = path
        sc.eevee.taa_render_samples = 96
        sc.view_settings.view_transform = "AgX" if "AgX" in [v.identifier for v in sc.view_settings.bl_rna.properties["view_transform"].enum_items] else "Standard"
        sc.view_settings.look = "None"
        bpy.ops.render.render(write_still=True, scene=sc.name)
    finally:
        for ob, data, pool in made:
            bpy.data.objects.remove(ob)
            pool.remove(data)
        undo()
        sun.hide_render = sun_hidden
        r = sc.render
        sc.world, sc.camera = keep["world"], keep["cam"]
        r.film_transparent, r.filepath = keep["film"], keep["path"]
        r.image_settings.file_format, r.image_settings.color_mode = keep["fmt"], keep["mode"]
        sc.eevee.taa_render_samples = keep["samples"]
        sc.view_settings.view_transform = "Standard"
        bpy.data.worlds.remove(world)


def render_all_moody(folder=OUTDIR):
    done = []
    for m, spec in MAPS.items():
        p = os.path.join(folder, f"map{m}-{spec['name'].lower().replace(' ', '-')}-moody.png")
        render_moody(m, p)
        done.append(p)
    return done
