"""Builds the splash picture (a Village under a cabinet) as a 3D scene in Blender.

Source: docs/RawMaps/splash.png. Run inside Blender:
    ns = {}; exec(open(r".../tools/blender-splash-scene.py", encoding="utf-8").read(), ns)
    ns["build"](seed=1)          # replaces every UF_splash_ resource
    ns["render"](path)           # renders from the matched camera

Shapes are traced in the picture's pixels and set at chosen depths in front of
a level camera, so the camera view lines up with the picture. The matchbox
label and the two signs show pieces of the picture; everything else uses
procedural materials. No sun lamp, so the light stays near this scene.
Rebuilding keeps where the root sits. Does not save the .blend.
"""
import math
import os
import random

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector, noise

ROOT = r"K:\UnityProjects\Underfoot"
SOURCE = os.path.join(ROOT, "docs", "RawMaps", "splash.png")
BASE = "UF_splash_"
ORIGIN = (-12.0, 24.0, 0.0)
SCALE = 0.1

IW, IH = 1376, 768
F, CX, HOR, CAMH = 1150.0, 688.0, 360.0, 1.0      # focal length and horizon, in pixels

# cabinet front: a vertical plane through A, N points into the cabinet
FA = Vector((-1.156, 2.34, 0.0))
FD = Vector((0.517, 0.856, 0.0)).normalized()
FN = Vector((-0.856, 0.517, 0.0)).normalized()
UP = Vector((0, 0, 1))


# ---------------------------------------------------------------- picture to space
def pt(u, v, y):
    return Vector(((u - CX) * y / F, y, CAMH - (v - HOR) * y / F))


def depth(v):
    return F * CAMH / (v - HOR)


def fl(u, v, z=0.0):
    return pt(u, v, F * (CAMH - z) / (v - HOR))


def front(u, v, back=0.0):
    cam = Vector((0, 0, CAMH))
    d = Vector(((u - CX) / F, 1.0, -(v - HOR) / F))
    t = (back - FN.dot(cam - FA)) / FN.dot(d)
    return cam + d * t


def lin(c):
    def f(x):
        x /= 255.0
        return x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4
    return (f(c[0]), f(c[1]), f(c[2]), 1.0)


# ---------------------------------------------------------------- materials
def new_mat(name):
    m = bpy.data.materials.new(BASE + name)
    m.use_nodes = True
    return m, m.node_tree.nodes, m.node_tree.links


def ramp(nodes, stops):
    r = nodes.new("ShaderNodeValToRGB")
    el = r.color_ramp.elements
    while len(el) < len(stops):
        el.new(0.5)
    for e, (pos, col) in zip(el, stops):
        e.position, e.color = pos, lin(col)
    return r


def noisy(name, stops, scale=6.0, rough=0.8, bump=0.3, metal=0.0, detail=6.0, bump_scale=None):
    m, n, l = new_mat(name)
    b = n["Principled BSDF"]
    tc = n.new("ShaderNodeTexCoord")
    no = n.new("ShaderNodeTexNoise")
    no.inputs["Scale"].default_value = scale
    no.inputs["Detail"].default_value = detail
    no.inputs["Roughness"].default_value = 0.65
    l.new(tc.outputs["Object"], no.inputs["Vector"])
    r = ramp(n, stops)
    l.new(no.outputs["Fac"], r.inputs["Fac"])
    l.new(r.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if bump:
        n2 = n.new("ShaderNodeTexNoise")
        n2.inputs["Scale"].default_value = bump_scale or scale * 4
        n2.inputs["Detail"].default_value = 4
        l.new(tc.outputs["Object"], n2.inputs["Vector"])
        bp = n.new("ShaderNodeBump")
        bp.inputs["Strength"].default_value = bump
        bp.inputs["Distance"].default_value = 0.004
        l.new(n2.outputs["Fac"], bp.inputs["Height"])
        l.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m


def wood(name, stops, rough=0.6, along=0.45, across=7.0, bump=0.6, grain_dark=0.35):
    """Grain runs along U of the UVs made by `grain_uv`."""
    m, n, l = new_mat(name)
    b = n["Principled BSDF"]
    tc = n.new("ShaderNodeTexCoord")

    def streak(sx, sy, det, dist):
        mp = n.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = (sx, sy, 1)
        l.new(tc.outputs["UV"], mp.inputs["Vector"])
        no = n.new("ShaderNodeTexNoise")
        no.inputs["Scale"].default_value = 1.0
        no.inputs["Detail"].default_value = det
        no.inputs["Roughness"].default_value = 0.68
        no.inputs["Distortion"].default_value = dist
        l.new(mp.outputs["Vector"], no.inputs["Vector"])
        return no

    broad = streak(along, across, 7, 0.9)
    fine = streak(along * 3, across * 7, 3, 0.2)
    r = ramp(n, stops)
    l.new(broad.outputs["Fac"], r.inputs["Fac"])
    dark = n.new("ShaderNodeMapRange")
    dark.inputs["From Min"].default_value = 0.36
    dark.inputs["From Max"].default_value = 0.52
    dark.inputs["To Min"].default_value = grain_dark
    dark.inputs["To Max"].default_value = 1.0
    l.new(fine.outputs["Fac"], dark.inputs["Value"])
    mix = n.new("ShaderNodeVectorMath")
    mix.operation = "SCALE"
    l.new(r.outputs["Color"], mix.inputs[0])
    l.new(dark.outputs["Result"], mix.inputs["Scale"])
    l.new(mix.outputs["Vector"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = rough
    bp = n.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = bump
    bp.inputs["Distance"].default_value = 0.003
    l.new(fine.outputs["Fac"], bp.inputs["Height"])
    l.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m


def flat(name, col, rough=0.7, metal=0.0):
    m, n, _ = new_mat(name)
    b = n["Principled BSDF"]
    b.inputs["Base Color"].default_value = lin(col)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    return m


def glow(name, col, strength):
    m, n, _ = new_mat(name)
    b = n["Principled BSDF"]
    b.inputs["Base Color"].default_value = lin(col)
    b.inputs["Emission Color"].default_value = lin(col)
    b.inputs["Emission Strength"].default_value = strength
    return m


def window_mat(name, strength):
    """Lamp-lit pane: uneven, so a window reads as a room behind it."""
    m, n, l = new_mat(name)
    b = n["Principled BSDF"]
    tc = n.new("ShaderNodeTexCoord")
    no = n.new("ShaderNodeTexNoise")
    no.inputs["Scale"].default_value = 11
    l.new(tc.outputs["Object"], no.inputs["Vector"])
    r = ramp(n, [(0.35, (120, 48, 8)), (0.52, (240, 135, 30)), (0.68, (255, 215, 125))])
    l.new(no.outputs["Fac"], r.inputs["Fac"])
    b.inputs["Base Color"].default_value = (0, 0, 0, 1)
    l.new(r.outputs["Color"], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = strength
    return m


def picture_patch(photo, name, quad, size, lift=0.8):
    """The picture inside `quad` (top left, top right, bottom right, bottom left), squared up."""
    w, h = size
    src = [(0, 0), (1, 0), (1, 1), (0, 1)]
    rows, rhs = [], []
    for (x, y), (u, v) in zip(src, quad):
        rows.append([x, y, 1, 0, 0, 0, -u * x, -u * y]); rhs.append(u)
        rows.append([0, 0, 0, x, y, 1, -v * x, -v * y]); rhs.append(v)
    k = np.append(np.linalg.solve(np.array(rows, float), np.array(rhs, float)), 1.0).reshape(3, 3)
    gx, gy = np.meshgrid(np.linspace(0, 1, w), np.linspace(0, 1, h))
    p = np.stack([gx, gy, np.ones_like(gx)], -1) @ k.T
    u, v = p[..., 0] / p[..., 2], p[..., 1] / p[..., 2]
    u0, v0 = np.floor(u).astype(int), np.floor(v).astype(int)
    a, b = (u - u0)[..., None], (v - v0)[..., None]
    q = lambda i, j: photo[np.clip(v0 + j, 0, IH - 1), np.clip(u0 + i, 0, IW - 1)]
    out = (q(0, 0) * (1 - a) * (1 - b) + q(1, 0) * a * (1 - b)
           + q(0, 1) * (1 - a) * b + q(1, 1) * a * b)
    rgb = np.clip(out[..., :3], 0, 1) ** lift
    grey = rgb.mean(axis=-1, keepdims=True)
    out[..., :3] = np.clip(grey + (rgb - grey) * 1.35, 0, 1)
    img = bpy.data.images.new(BASE + name, w, h, alpha=True)
    img.pixels.foreach_set(out[::-1].astype(np.float32).ravel())
    img.pack()
    m, n, l = new_mat(name)
    bs = n["Principled BSDF"]
    t = n.new("ShaderNodeTexImage")
    t.image = img
    t.extension = "EXTEND"
    l.new(t.outputs["Color"], bs.inputs["Base Color"])
    l.new(t.outputs["Color"], bs.inputs["Emission Color"])
    bs.inputs["Emission Strength"].default_value = 0.02
    bs.inputs["Roughness"].default_value = 0.65
    return m


def make_materials():
    M = {}
    M["floor"] = wood("floor", [(0.30, (84, 52, 28)), (0.47, (138, 96, 56)), (0.62, (172, 130, 82)),
                                (0.75, (196, 158, 108))], rough=0.40, along=0.22, across=1.9, bump=0.5, grain_dark=0.68)
    M["cab"] = wood("cabinet", [(0.30, (34, 24, 16)), (0.47, (74, 55, 38)), (0.62, (107, 83, 60)),
                                (0.76, (146, 120, 90))], rough=0.62, along=0.55, across=4.4, bump=1.0, grain_dark=0.3)
    M["cabdark"] = wood("cabinet_dark", [(0.35, (16, 11, 8)), (0.55, (40, 28, 19)), (0.75, (62, 44, 29))],
                        rough=0.85)
    M["cabdark"].node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value = 0.08
    M["stick"] = noisy("stick", [(0.35, (52, 32, 17)), (0.55, (112, 74, 40)), (0.72, (158, 112, 64))], 14)
    M["plank"] = noisy("plank", [(0.35, (40, 25, 14)), (0.55, (88, 58, 33)), (0.75, (130, 92, 52))], 9)
    M["ground"] = noisy("ground", [(0.35, (30, 20, 12)), (0.55, (70, 50, 32)), (0.75, (118, 90, 60))], 7, bump=0.8)
    M["straw1"] = flat("straw_light", (201, 160, 88), 0.75)
    M["straw2"] = flat("straw_mid", (150, 108, 54), 0.8)
    M["straw3"] = flat("straw_dark", (88, 60, 31), 0.85)
    M["brass"] = noisy("brass", [(0.35, (70, 45, 18)), (0.55, (150, 105, 45)), (0.75, (196, 154, 80))], 10,
                       rough=0.42, metal=0.9, bump=0.3)
    M["iron"] = noisy("iron", [(0.35, (28, 22, 17)), (0.6, (72, 55, 40)), (0.8, (112, 84, 55))], 12,
                      rough=0.5, metal=0.7)
    M["shell"] = noisy("shell", [(0.35, (62, 34, 15)), (0.55, (128, 80, 38)), (0.72, (184, 133, 74))], 9,
                       rough=0.55, bump=1.0, bump_scale=18)
    M["ivory"] = noisy("ivory", [(0.4, (170, 146, 110)), (0.65, (219, 200, 163))], 8, rough=0.5, bump=0.15)
    M["bread"] = noisy("bread", [(0.30, (146, 102, 44)), (0.47, (210, 171, 94)), (0.64, (237, 211, 142))], 7,
                       rough=0.92, bump=1.0, bump_scale=26)
    M["crust"] = noisy("crust", [(0.35, (104, 64, 18)), (0.55, (170, 118, 40)), (0.72, (218, 176, 88))], 7,
                       rough=0.8, bump=1.0, bump_scale=24)
    M["card"] = noisy("card_grey", [(0.4, (118, 104, 86)), (0.6, (150, 134, 111))], 9, rough=0.85, bump=0.2)
    M["cardred"] = noisy("card_red", [(0.4, (96, 42, 28)), (0.65, (134, 64, 42))], 9, rough=0.7, bump=0.2)
    M["cardedge"] = flat("card_edge", (214, 196, 160))
    M["yellow"] = noisy("pencil_yellow", [(0.30, (178, 128, 18)), (0.43, (226, 174, 26)), (0.75, (240, 192, 40))], 4,
                        rough=0.34, bump=0.15, bump_scale=30)
    M["pencilwood"] = noisy("pencil_wood", [(0.35, (150, 96, 54)), (0.65, (208, 156, 100))], 9, rough=0.6)
    M["graphite"] = flat("graphite", (38, 36, 36), 0.35, 0.6)
    M["ink"] = flat("ink", (14, 16, 14), 0.45)
    M["leaf"] = noisy("leaf", [(0.35, (24, 45, 14)), (0.55, (50, 82, 24)), (0.75, (104, 126, 44))], 2.2,
                      rough=0.42, bump=0.2)
    M["stem"] = flat("stem", (72, 96, 38), 0.6)
    M["pot"] = noisy("pot", [(0.4, (196, 184, 164)), (0.65, (226, 217, 198))], 3, rough=0.35, bump=0.1)
    M["soil"] = noisy("soil", [(0.4, (30, 18, 10)), (0.65, (70, 46, 28))], 8)
    M["wall"] = noisy("room_wall", [(0.4, (208, 189, 156)), (0.65, (231, 216, 186))], 0.8, rough=0.8, bump=0.1)
    M["stone"] = noisy("stone", [(0.35, (66, 52, 38)), (0.55, (130, 108, 82)), (0.75, (180, 156, 120))], 11)
    M["gourd"] = noisy("gourd", [(0.35, (104, 48, 14)), (0.55, (178, 94, 28)), (0.75, (214, 140, 52))], 9, rough=0.5)
    M["red"] = noisy("cloth_red", [(0.4, (140, 34, 20)), (0.65, (200, 58, 32))], 20, rough=0.9)
    M["cloth"] = noisy("cloth_tan", [(0.4, (122, 100, 70)), (0.65, (176, 152, 110))], 20, rough=0.9)
    M["grey"] = flat("coat_grey", (140, 138, 130), 0.85)
    M["orange"] = flat("coat_orange", (186, 96, 32), 0.85)
    M["green"] = flat("coat_green", (74, 108, 62), 0.85)
    M["brown"] = flat("coat_brown", (100, 66, 40), 0.85)
    M["skin"] = flat("skin", (190, 142, 108), 0.7)
    M["window"] = window_mat("window", 3.0)
    M["windowfar"] = window_mat("window_far", 4.0)
    M["flame"] = glow("flame", (255, 188, 88), 14.0)
    M["mote"] = glow("mote", (255, 214, 150), 1.6)
    return M


# ---------------------------------------------------------------- meshes
class Mesh:
    def __init__(self):
        self.v, self.f, self.m, self.mats, self.uv = [], [], [], [], {}

    def slot(self, mat):
        if mat not in self.mats:
            self.mats.append(mat)
        return self.mats.index(mat)

    def face(self, pts, mat, uv=None):
        i = len(self.v)
        self.v += [Vector(p) for p in pts]
        if uv:
            self.uv[len(self.f)] = uv
        self.f.append(list(range(i, i + len(pts))))
        self.m.append(self.slot(mat))

    def solid(self, verts, faces, mat):
        i = len(self.v)
        self.v += [Vector(p) for p in verts]
        s = self.slot(mat)
        for f in faces:
            self.f.append([i + j for j in f])
            self.m.append(s)

    def prism(self, poly, ext, mat, side=None):
        n = len(poly)
        pts = [Vector(p) for p in poly] + [Vector(p) + ext for p in poly]
        self.solid(pts, [list(range(n)), [n + i for i in range(n)][::-1]], mat)
        self.solid(pts, [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)], side or mat)

    def box(self, c, x, y, z, mat):
        """Centre and three half-edge vectors."""
        c = Vector(c)
        base = [c - x - y - z, c + x - y - z, c + x + y - z, c - x + y - z]
        self.prism(base, z * 2, mat)

    def tube(self, pts, radius, mat, sides=7, taper=1.0, caps=True):
        pts = [Vector(p) for p in pts]
        rings = []
        for i, p in enumerate(pts):
            d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            a = d.orthogonal().normalized() if i == 0 else (a - d * a.dot(d)).normalized()
            b = d.cross(a)
            r = radius * (1 + (taper - 1) * i / max(len(pts) - 1, 1))
            rings.append([p + (a * math.cos(t) + b * math.sin(t)) * r
                          for t in (2 * math.pi * k / sides for k in range(sides))])
        verts = [v for ring in rings for v in ring]
        faces = []
        for i in range(len(pts) - 1):
            for k in range(sides):
                j = (k + 1) % sides
                faces.append([i * sides + k, i * sides + j, (i + 1) * sides + j, (i + 1) * sides + k])
        if caps:
            faces.append([k for k in range(sides)][::-1])
            faces.append([(len(pts) - 1) * sides + k for k in range(sides)])
        self.solid(verts, faces, mat)

    def lump(self, c, radii, mat, rng, rough=0.2, sub=3, flat_bottom=None, rot=None, freq=1.6, crust=None):
        """A noisy ball. `crust` takes the faces that point to one side."""
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0)
        off = Vector((rng.uniform(-50, 50), rng.uniform(-50, 50), rng.uniform(-50, 50)))
        rot = rot or Matrix.Rotation(rng.uniform(0, 6.3), 3, "Z")
        verts, dirs = [], []
        for v in bm.verts:
            d = v.co.normalized()
            k = 1.0
            for fq, amp in ((freq, 1.0), (freq * 2.7, 0.5), (freq * 7, 0.22)):
                k += rough * amp * noise.noise(d * fq + off)
            p = Vector((d.x * radii[0] * k, d.y * radii[1] * k, d.z * radii[2] * k))
            if flat_bottom is not None:
                p.z = max(p.z, -radii[2] * flat_bottom)
            verts.append(Vector(c) + rot @ p)
            dirs.append(d)
        faces = [[v.index for v in f.verts] for f in bm.faces]
        bm.free()
        if not crust:
            self.solid(verts, faces, mat)
            return
        mat2, side, cut = crust
        i = len(self.v)
        self.v += verts
        for f in faces:
            hit = sum((dirs[j] for j in f), Vector()).normalized().dot(side) > cut
            self.f.append([i + j for j in f])
            self.m.append(self.slot(mat2 if hit else mat))

    def obj(self, name, coll, parent, anchor=Vector(), smooth=False, grain=None, bevel=0.0, rng=None):
        me = bpy.data.meshes.new(BASE + name)
        me.from_pydata([tuple(v - anchor) for v in self.v], [], self.f)
        for m in self.mats:
            me.materials.append(m)
        me.polygons.foreach_set("material_index", self.m)
        bm = bmesh.new()
        bm.from_mesh(me)
        bm.faces.ensure_lookup_table()
        weld = smooth
        if weld:
            bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
        if smooth:
            me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
        if grain is not None:
            grain_uv(me, grain.normalized(), rng)
        elif self.uv:
            layer = me.uv_layers.new(name="UVMap")
            for fi, uv in self.uv.items():
                for li, c in zip(me.polygons[fi].loop_indices, uv):
                    layer.data[li].uv = c
        me.update()
        o = bpy.data.objects.new(BASE + name, me)
        o.parent = parent
        coll.objects.link(o)
        if bevel:
            b = o.modifiers.new("Bevel", "BEVEL")
            b.width, b.segments, b.limit_method = bevel, 2, "ANGLE"
        return o


def grain_uv(me, grain, rng):
    layer = me.uv_layers.new(name="UVMap")
    ox, oy = (rng.uniform(0, 60), rng.uniform(0, 60)) if rng else (0, 0)
    for p in me.polygons:
        n = p.normal
        t = grain - n * grain.dot(n)
        if t.length < 0.2:
            t = n.orthogonal()
        t.normalize()
        b = n.cross(t)
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            layer.data[li].uv = (co.dot(t) + ox, co.dot(b) + oy)


# ---------------------------------------------------------------- scene helpers
class Group:
    """An empty with its parts and lights under it, so one thing moves as one."""

    def __init__(self, s, name, coll, anchor):
        self.s, self.name, self.coll, self.anchor = s, name, coll, Vector(anchor)
        self.e = bpy.data.objects.new(BASE + name, None)
        self.e.location = self.anchor
        self.e.parent = s.root
        self.e.empty_display_size = 0.15
        s.coll[coll].objects.link(self.e)
        self.n = 0

    def add(self, mesh, part, **kw):
        return mesh.obj(self.name + "_" + part, self.s.coll[self.coll], self.e, self.anchor, **kw)

    def light(self, pos, power, col=(1.0, 0.50, 0.16), radius=0.04, part="Light"):
        self.n += 1
        name = BASE + "%s_%s%d" % (self.name, part, self.n)
        d = bpy.data.lights.new(name, "POINT")
        d.energy, d.color, d.shadow_soft_size = power, col, radius * SCALE
        o = bpy.data.objects.new(name, d)
        o.location = Vector(pos) - self.anchor
        o.parent = self.e
        self.s.coll["Lights"].objects.link(o)
        return o


class Scene:
    def __init__(self, root, coll, mats, rng):
        self.root, self.coll, self.M, self.rng = root, coll, mats, rng


def toward_cam(p, d):
    return p + (Vector((0, 0, CAMH)) - p).normalized() * d


def window(g, mesh, u0, v0, u1, v1, y, power, mat="window", bars=True):
    M = g.s.M
    c = [pt(u0, v0, y), pt(u1, v0, y), pt(u1, v1, y), pt(u0, v1, y)]
    mesh.face(c, M[mat])
    r = 0.010 * y / 6
    fwd = Vector((0, -r, 0))
    for a, b in ((0, 1), (1, 2), (2, 3), (3, 0)):
        mesh.tube([c[a] + fwd, c[b] + fwd], r, M["stick"], 5)
    if bars:
        mesh.tube([(c[0] + c[1]) / 2 + fwd, (c[3] + c[2]) / 2 + fwd], r * 0.6, M["stick"], 5)
        mesh.tube([(c[0] + c[3]) / 2 + fwd, (c[1] + c[2]) / 2 + fwd], r * 0.6, M["stick"], 5)
    if power:
        mid = (c[0] + c[2]) / 2
        g.light(mid + Vector((0.02, -0.14, 0)), power)


def lantern(g, mesh, pos, r, power):
    M = g.s.M
    mesh.lump(pos, (r, r, r * 1.35), M["flame"], g.s.rng, rough=0.05, sub=2)
    mesh.tube([pos + UP * r * 1.2, pos + UP * r * 1.9], r * 0.8, M["iron"], 8, taper=0.4)
    mesh.tube([pos - UP * r * 1.9, pos - UP * r * 1.2], r * 0.55, M["iron"], 8, taper=1.5)
    g.light(pos + Vector((0.03, -r * 2.6, 0)), power, part="Lamp")


def thatch(s, mesh, ea, eb, rb, ra, count, length=0.16, width=0.007, mix=(5, 4, 2)):
    """A roof slope from eave (ea, eb) up to ridge (ra, rb), covered in straw."""
    rng, M = s.rng, s.M
    ea, eb, rb, ra = map(Vector, (ea, eb, rb, ra))
    n = (eb - ea).cross(ra - ea).normalized()
    if n.z < 0:
        n.negate()
    mesh.face([ea, eb, rb, ra], M["straw3"])
    for _ in range(count):
        a, t = rng.uniform(-0.04, 1.04), rng.uniform(-0.02, 1.0)
        low, high = ea.lerp(eb, a), ra.lerp(rb, a)
        p = low.lerp(high, t) + n * rng.uniform(0.004, 0.05)
        down = (low - high).normalized()
        d = (down + Vector((rng.uniform(-0.3, 0.3), rng.uniform(-0.3, 0.3), rng.uniform(-0.15, 0.22)))).normalized()
        side = d.cross(n).normalized() * width * rng.uniform(0.5, 1.2)
        ln = length * rng.uniform(0.5, 1.4)
        mat = M[rng.choices(["straw1", "straw2", "straw3"], mix)[0]]
        mesh.face([p - side, p + side, p + d * ln + side * 0.2, p + d * ln - side * 0.2], mat)


def logs(s, mesh, a, b, z0, z1, r=0.022, mat="stick"):
    z = z0 + r
    while z < z1:
        j = s.rng.uniform(-0.03, 0.03)
        d = (Vector(b) - Vector(a)).normalized()
        mesh.tube([Vector((a[0], a[1], z)) - d * j, Vector((b[0], b[1], z + s.rng.uniform(-0.008, 0.008))) + d * j],
                  r * s.rng.uniform(0.8, 1.1), s.M[mat], 6)
        z += r * 1.85


def ladder(s, mesh, a0, a1, b0, b1, rungs=7, r=0.012):
    """Rails run a0 to a1 and b0 to b1."""
    a0, a1, b0, b1 = map(Vector, (a0, a1, b0, b1))
    mesh.tube([a0, a1], r, s.M["stick"], 6)
    mesh.tube([b0, b1], r, s.M["stick"], 6)
    for i in range(1, rungs + 1):
        t = i / (rungs + 1)
        mesh.tube([a0.lerp(a1, t), b0.lerp(b1, t)], r * 0.75, s.M["stick"], 5)


def gear(s, mesh, c, r, teeth, thick, mat, tilt=(0.0, 0.0), spin=0.0):
    rot = Matrix.Rotation(tilt[0], 3, "Z") @ Matrix.Rotation(tilt[1], 3, "X")
    place = lambda a, rad, y: Vector(c) + rot @ Vector((math.cos(a) * rad, y, math.sin(a) * rad))
    n = teeth * 4
    outer = [(spin + 2 * math.pi * i / n, r if i % 4 in (1, 2) else r * 0.86) for i in range(n)]
    for i in range(n):
        (a, ra), (b, rb) = outer[i], outer[(i + 1) % n]
        if i == n - 1:
            b += 2 * math.pi
        q = [place(a, ra, 0), place(b, rb, 0), place(b, r * 0.62, 0), place(a, r * 0.62, 0)]
        mesh.prism(q, rot @ Vector((0, thick, 0)), s.M[mat])
    for k in range(5):
        a = spin + k * 2 * math.pi / 5
        mesh.tube([place(a, r * 0.12, thick / 2), place(a, r * 0.66, thick / 2)], r * 0.075, s.M[mat], 6)
    mesh.tube([place(0, 0, -thick * 0.3), place(0, 0, thick * 1.1)], r * 0.2, s.M[mat], 12)
    mesh.tube([place(0, 0, -thick * 0.45), place(0, 0, -thick * 0.2)], r * 0.08, s.M["ink"], 10)


def wheel(s, mesh, c, r, thick, mat="shell", holes=5, axis=(0, -1, 0)):
    """A button or spool end: a disc with holes, facing `axis`."""
    d = Vector(axis).normalized()
    a = d.orthogonal().normalized()
    b = d.cross(a)
    c = Vector(c)
    mesh.tube([c, c + d * thick], r, s.M[mat], 20)
    rim = [c + d * thick + (a * math.cos(t) + b * math.sin(t)) * r * 0.9
           for t in (2 * math.pi * i / 20 for i in range(21))]
    mesh.tube(rim, r * 0.09, s.M["iron"], 6, caps=False)
    for i in range(holes):
        t = 2 * math.pi * i / holes
        p = c + d * thick + (a * math.cos(t) + b * math.sin(t)) * r * 0.45
        mesh.tube([p - d * 0.004, p + d * 0.005], r * 0.14, s.M["ink"], 8)


def figure(s, name, u, v, height_px, coat, y=None):
    """Feet at pixel (u, v): on the ground, or at depth `y` when off it."""
    foot = pt(u, v, y) if y else fl(u, v - 3, 0.04)
    h = height_px * foot.y / F
    g = Group(s, name, "Buildings", foot)
    m = Mesh()
    P = lambda x, z, y=0.0: foot + Vector((x * h, y * h, z * h))
    lean = s.rng.uniform(-0.04, 0.04)
    for side in (-1, 1):
        m.tube([P(side * 0.13, 0), P(side * 0.07, 0.43)], h * 0.05, s.M["brown"], 7)
        m.tube([P(side * 0.14 + lean, 0.72), P(side * 0.23, 0.55), P(side * 0.25, 0.40, -0.04)],
               h * 0.038, s.M[coat], 6)
    m.tube([P(0, 0.40), P(lean, 0.60), P(lean, 0.76)], h * 0.14, s.M[coat], 9, taper=0.75)
    m.lump(P(lean, 0.86), (h * 0.095, h * 0.09, h * 0.11), s.M["skin"], s.rng, rough=0.04, sub=2)
    m.lump(P(lean, 0.92, 0.015), (h * 0.11, h * 0.11, h * 0.08), s.M["brown" if coat != "brown" else "cloth"],
           s.rng, rough=0.1, sub=2)
    g.add(m, "Body", smooth=True)


def flag(s, g, mesh, base, top, fw, fh, mat):
    mesh.tube([base, top], 0.009 * top.y / 6, s.M["stick"], 6)
    d = Vector((fw, 0, 0))
    n = 6
    up = [top + d * (i / n) + Vector((0, math.sin(i * 1.3) * fw * 0.08, -i / n * fh * 0.25)) for i in range(n + 1)]
    dn = [p - UP * fh * (1 - 0.25 * i / n) for i, p in enumerate(up)]
    for i in range(n):
        mesh.face([up[i], up[i + 1], dn[i + 1], dn[i]], s.M[mat])


# ---------------------------------------------------------------- room
SEAMS = [-8.2, -6.7, -5.25, -3.8, -2.36, -0.91, 0.52, 2.30, 3.85, 5.45, 7.0, 8.6, 10.1, 11.7, 13.2, 14.8,
         16.3, 17.9, 19.4, 21.0]


def build_floor(s):
    g = Group(s, "Floor", "Floor", (0, 0, 0))
    under = Mesh()
    under.box((6.4, 13.2, -0.14), Vector((14.8, 0, 0)), Vector((0, 13.2, 0)), Vector((0, 0, 0.05)), s.M["cabdark"])
    g.add(under, "Under", grain=Vector((0, 1, 0)))
    k = 0
    for x0, x1 in zip(SEAMS, SEAMS[1:]):
        y = 0.3
        while y < 26.2:
            y1 = min(y + s.rng.uniform(6.5, 13.0), 26.2)
            m = Mesh()
            gap = 0.016
            m.box(((x0 + x1) / 2, (y + y1) / 2, -0.05 + s.rng.uniform(-0.003, 0.0)),
                  Vector(((x1 - x0) / 2 - gap, 0, 0)), Vector((0, (y1 - y) / 2 - gap / 2, 0)),
                  Vector((0, 0, 0.05)), s.M["floor"])
            g.add(m, "Plank%02d" % k, grain=Vector((0, 1, 0)), bevel=0.012, rng=s.rng)
            y, k = y1, k + 1


TOP = None                    # a corner out of frame: the cabinet's flat top
CAB_HEIGHT = 6.3


def corner(u, v, back=0.0):
    if v is TOP:
        p = front(u, 0, back)
        p.z = CAB_HEIGHT
        return p
    return front(u, v, back)


def cab_part(s, g, name, poly, back, thick, grain, mat="cab", bevel=0.025):
    m = Mesh()
    m.prism([corner(u, v, back) for u, v in poly], FN * thick, s.M[mat])
    g.add(m, name, grain=grain, bevel=bevel, rng=s.rng)


def build_cabinet(s):
    g = Group(s, "Cabinet", "Furniture", FA)
    rail = lambda a, b: (front(*b) - front(*a)).normalized()

    # the near leg curves in to a narrow foot
    leg = [corner(u, v) for u, v in [(-130, TOP), (124, TOP), (121, 40), (118, 150), (112, 235), (104, 320),
                                    (91, 405), (74, 475), (56, 555), (40, 640), (27, 715), (18, 790), (16, 850)]]
    foot = leg[-1]
    leg += [Vector((foot.x + 0.015, foot.y + 0.01, 0.0)),
            Vector((front(-95, 800).x, front(-95, 800).y, 0.0))]
    leg += [front(u, v) for u, v in [(-125, 620), (-140, 300)]]
    m = Mesh()
    m.prism(leg, FN * 0.34, s.M["cab"])
    g.add(m, "LegNear", grain=UP, bevel=0.05, rng=s.rng)

    along = rail((120, 140), (1185, 322))
    cab_part(s, g, "Apron", [(112, -14), (500, 94), (930, 214), (1180, 285), (1180, 325), (900, 283),
                             (500, 213), (112, 150)], -0.05, 0.36, along, bevel=0.04)
    cab_part(s, g, "ApronBead", [(112, 128), (500, 196), (900, 270), (1180, 313), (1180, 322), (900, 281),
                                 (500, 209), (112, 145)], -0.085, 0.05, along, bevel=0.012)
    cab_part(s, g, "DoorA_BottomRail", [(120, -120), (320, -62), (932, 101), (932, 208), (500, 88), (120, -22)],
             0.0, 0.14, along)
    cab_part(s, g, "DoorA_Panel", [(110, TOP), (918, TOP), (920, 106), (322, -55), (110, -118)],
             0.13, 0.05, UP, bevel=0.0)
    cab_part(s, g, "DoorA_Bead", [(320, -70), (922, 92), (922, 103), (320, -59)], 0.03, 0.12, along, bevel=0.012)
    cab_part(s, g, "DoorA_Stile", [(933, TOP), (984, TOP), (984, 224), (933, 211)], -0.02, 0.17, UP)
    cab_part(s, g, "DoorA_Gap", [(984, TOP), (999, TOP), (999, 229), (984, 225)], 0.12, 0.05, UP, "cabdark", 0.0)
    cab_part(s, g, "DoorB_StileL", [(999, TOP), (1040, TOP), (1040, 237), (999, 228)], -0.02, 0.17, UP)
    cab_part(s, g, "DoorB_Panel", [(1038, TOP), (1168, TOP), (1168, 220), (1038, 172)], 0.2, 0.05, UP, bevel=0.0)
    cab_part(s, g, "DoorB_BottomRail", [(1040, 163), (1168, 214), (1168, 279), (1040, 236)], 0.0, 0.14, along)
    cab_part(s, g, "DoorB_StileR", [(1167, TOP), (1176, TOP), (1177, 284), (1167, 280)], -0.03, 0.18, UP, bevel=0.01)
    cab_part(s, g, "LegFar", [(1174, TOP), (1198, TOP), (1199, 300), (1197, 436), (1186, 437), (1183, 326),
                              (1174, 322)], -0.06, 0.4, UP, bevel=0.04)
    for i, (u, v) in enumerate(((968, 120), (1018, 128))):
        m = Mesh()
        c = front(u, v, -0.05)
        m.tube([c, c - FN * 0.08], 0.035, s.M["brass"], 12)
        m.lump(c - FN * 0.1, (0.07, 0.07, 0.07), s.M["brass"], s.rng, rough=0.02, sub=3)
        g.add(m, "Knob%d" % i, smooth=True)

    # the underside, the back and the two ends of the space beneath
    D = 4.9
    on = lambda a, back, z: Vector((FA.x, FA.y, 0)) + FD * a + FN * back + UP * z
    top = Mesh()
    top.prism([on(-1.2, 0.2, 1.47), on(14.9, 0.2, 1.47), on(15.9, D + 0.3, 1.47), on(-2.4, D + 0.3, 1.47)],
              UP * 0.14, s.M["cabdark"])
    g.add(top, "Underside", grain=FD, rng=s.rng)
    z, k = 0.0, 0
    while z < 1.47:
        h = min(s.rng.uniform(0.15, 0.24), 1.47 - z)
        a = -2.4
        while a < 17.0:
            b = min(a + s.rng.uniform(1.0, 3.2), 17.0)
            m = Mesh()
            m.box(on((a + b) / 2, D + s.rng.uniform(0, 0.04), z + h / 2), FD * ((b - a) / 2 - 0.008),
                  FN * 0.08, UP * (h / 2 - 0.007), s.M["cabdark"])
            g.add(m, "Back%02d" % k, grain=FD, bevel=0.012, rng=s.rng)
            a, k = b, k + 1
        z += h
    m = Mesh()
    m.prism([on(14.95, 0.25, 0), on(15.9, D, 0), on(15.9, D, 1.47), on(14.95, 0.25, 1.47)], FD * 0.2, s.M["cabdark"])
    g.add(m, "EndFar", grain=UP, rng=s.rng)
    m = Mesh()
    m.prism([on(-0.15, 0.36, 0), on(-2.2, D, 0), on(-2.2, D, 1.47), on(-0.15, 0.36, 1.47)], -FD * 0.2, s.M["cabdark"])
    g.add(m, "EndNear", grain=UP, rng=s.rng)
    m = Mesh()
    m.prism([corner(115, TOP, 0.3), corner(1195, TOP, 0.3), front(1195, 300, 0.3), front(115, 100, 0.3)],
            FN * 0.1, s.M["cabdark"])
    g.add(m, "Carcass", grain=FD, rng=s.rng)


def build_wall(s):
    g = Group(s, "RoomWall", "Furniture", (13.0, 26.0, 0))
    m = Mesh()
    m.box((15.0, 26.3, 6.0), Vector((8.5, 0, 0)), Vector((0, 0.1, 0)), Vector((0, 0, 6.0)), s.M["wall"])
    g.add(m, "Back")
    m = Mesh()
    m.box((15.0, 26.12, 0.3), Vector((8.5, 0, 0)), Vector((0, 0.12, 0)), Vector((0, 0, 0.3)), s.M["wall"])
    for u in (1214, 1266, 1332, 1398, 1470):
        x = pt(u, 360, 26.0).x
        m.box((x, 26.16, 5.0), Vector((0.07, 0, 0)), Vector((0, 0.07, 0)), Vector((0, 0, 4.6)), s.M["wall"])
    g.add(m, "Panels", bevel=0.05)


# ---------------------------------------------------------------- plant
def monstera_leaf(s, g, name, base, tip, width, face, cup=0.12):
    """A split leaf from `base` to `tip`, its blade facing `face`."""
    rng = s.rng
    base, tip = Vector(base), Vector(tip)
    along = tip - base
    ln = along.length
    along.normalize()
    side = along.cross(Vector(face).normalized()).normalized()
    nrm = side.cross(along).normalized()
    m = Mesh()
    lobes = 5
    for sgn in (-1, 1):
        for i in range(lobes):
            t0, t1 = i / lobes, (i + 1) / lobes
            edge = []
            for j in range(6):
                t = t0 + (t1 - t0) * (0.04 + 0.78 * j / 5)
                sweep = min(t + 0.16 * (1 - t), 1.0)
                w = width * 0.5 * math.sin(math.pi * min(0.12 + 0.88 * sweep, 0.995)) ** 0.6
                w *= (0.9 if j in (0, 5) else 1.0) * rng.uniform(0.94, 1.05)
                edge.append((sweep, w))
            P = lambda a, w: base + along * (a * ln) + side * (sgn * w) + nrm * (cup * ln * (w / width) ** 2 * 2
                                                                                - 0.10 * ln * a * a)
            pts = [P(t0, 0)] + [P(a, w) for a, w in edge] + [P(t1, 0)]
            for j in range(1, len(pts) - 1):
                m.face([pts[0], pts[j], pts[j + 1]], s.M["leaf"])
    spine = [base + along * (t * ln) + nrm * (0.012 - 0.10 * ln * t * t) for t in (0, .25, .5, .75, .98)]
    m.tube(spine, width * 0.018, s.M["stem"], 6, taper=0.2)
    g.add(m, name, smooth=True)


def build_plant(s):
    Y = 18.0
    g = Group(s, "Monstera", "Plant", fl(1208, 424))
    c = Vector((pt(1203, 360, Y).x, Y, 0))
    m = Mesh()
    zs = [(0.0, 0.34), (0.08, 0.40), (0.9, 0.46), (1.75, 0.50), (1.86, 0.52), (1.90, 0.47), (1.78, 0.44)]
    for (z0, r0), (z1, r1) in zip(zs, zs[1:]):
        m.tube([c + UP * z0, c + UP * z1], r0, s.M["pot"], 28, taper=r1 / r0, caps=False)
    m.tube([c + UP * 1.70, c + UP * 1.76], 0.44, s.M["soil"], 28)
    g.add(m, "Pot", smooth=True)
    leaves = [  # leaf base (u, v), tip (u, v), width in pixels, depth
        ((1236, 40), (1216, -30), 74, 17.6), ((1300, 10), (1372, 48), 96, 17.2), ((1232, 85), (1285, 118), 92, 17.0),
        ((1240, 150), (1196, 205), 66, 17.8), ((1252, 140), (1300, 205), 80, 17.4),
        ((1318, 95), (1378, 150), 74, 18.4), ((1338, 160), (1372, 226), 46, 17.9),
        ((1222, 235), (1210, 302), 54, 17.5), ((1302, 232), (1340, 280), 30, 18.6),
        ((1262, 22), (1215, 62), 60, 19.0), ((1330, -20), (1400, -50), 90, 18.0),
        ((1215, 110), (1180, 160), 60, 19.2),
    ]
    for i, (b, t, w, y) in enumerate(leaves):
        base, tip = pt(*b, y), pt(*t, y - 0.4)
        monstera_leaf(s, g, "Leaf%02d" % i, base, tip, w * y / F * 1.05,
                      (s.rng.uniform(-0.25, 0.15), -1, s.rng.uniform(0.05, 0.7)))
        stem = Mesh()
        a = c + Vector((s.rng.uniform(-0.15, 0.15), s.rng.uniform(-0.15, 0.15), 1.72))
        mid = a.lerp(base, 0.55) + Vector((-0.1, 0.1, 0.45))
        stem.tube([a, a.lerp(mid, 0.6) + UP * 0.2, mid, mid.lerp(base, 0.65) + UP * 0.1, base], 0.04,
                  s.M["stem"], 8, taper=0.45)
        g.add(stem, "Stem%02d" % i, smooth=True)


# ---------------------------------------------------------------- foreground
def build_crumbs(s):
    rng = s.rng
    big = [  # centre u, floor contact v, width px, height px, crusted
        (98, 737, 150, 150, False), (212, 658, 94, 74, True), (331, 668, 114, 90, False), (471, 720, 102, 94, True),
        (178, 721, 56, 42, False), (798, 741, 42, 34, False), (897, 530, 22, 16, True), (957, 515, 24, 21, False),
        (576, 744, 30, 22, True), (631, 699, 28, 20, False), (333, 718, 30, 20, False), (437, 733, 26, 22, True),
    ]
    for i, (u, v, w, h, crust) in enumerate(big):
        y = depth(v)
        rx, rz = w * y / F * 0.5, h * y / F * 0.52
        ry = rx * 0.8
        yc = y + ry * 0.75
        c = Vector(((u - CX) * yc / F, yc, rz * 0.74))
        g = Group(s, "Crumb%02d" % i, "Foreground", (c.x, c.y, 0))
        m = Mesh()
        side = Vector((0.8, 0.1, 0.35)).normalized()
        m.lump(c, (rx * 0.94, ry * 0.94, rz * 0.94), s.M["bread"], rng, rough=0.17,
               sub=6 if w > 80 else 4, flat_bottom=0.78, freq=1.9,
               rot=Matrix.Rotation(rng.uniform(-0.35, 0.35), 3, "Z"),
               crust=(s.M["crust"], side, 0.72) if crust else None)
        for _ in range(int(w * 1.4)):                       # loose grains of the crumb
            d = Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 1))).normalized()
            if d.z < -0.5:
                continue
            p = c + Vector((d.x * rx * 0.9, d.y * ry * 0.9, d.z * rz * 0.9)) * rng.uniform(0.9, 1.08)
            r = rx * rng.uniform(0.025, 0.085)
            m.lump(p, (r, r, r * 0.8), s.M["bread"], rng, rough=0.35, sub=1)
        g.add(m, "Bread", smooth=False)
    g = Group(s, "Scatter", "Foreground", (0, 0, 0))
    spots = [(930, 528, 14), (888, 541, 12), (1003, 498, 18), (1236, 590, 16), (993, 662, 15), (216, 668, 16),
             (300, 707, 14), (405, 662, 18), (541, 636, 12), (517, 641, 9), (663, 712, 16), (215, 748, 14),
             (40, 750, 20), (366, 690, 10), (410, 645, 12), (618, 668, 9), (500, 735, 10), (856, 520, 9),
             (875, 505, 8), (945, 498, 7), (1018, 510, 9), (255, 680, 8)]
    for u, v, w in spots:
        for k in range(rng.randint(2, 5)):
            uu, vv = u + (rng.gauss(0, 22) if k else 0), v + (rng.gauss(0, 9) if k else 0)
            y = depth(vv)
            r = w * y / F * 0.5 * (1.0 if not k else rng.uniform(0.18, 0.5))
            m = Mesh()
            m.lump((((uu - CX) * y / F), y, r * 0.55), (r, r * 0.85, r * 0.72), s.M["bread"], rng, rough=0.3,
                   sub=3, flat_bottom=0.75)
            g.add(m, "Bit")
    m = Mesh()
    for _ in range(300):
        u, v = rng.uniform(60, 1100), 780 - abs(rng.gauss(0, 100))
        if v < 525 or (u > 760 and rng.random() < 0.6):
            continue
        y = depth(v)
        r = rng.uniform(0.004, 0.014)
        m.lump(((u - CX) * y / F, y, r * 0.5), (r, r * rng.uniform(0.7, 1.4), r * 0.55), s.M["bread"], rng,
               rough=0.35, sub=1)
    g.add(m, "Dust")


def build_pencil(s):
    r = 0.098                                              # corner radius of the hexagon
    p0, p1 = fl(682, 568, r * 0.9), fl(1500, 712, r * 0.9)
    axis = (p1 - p0).normalized()
    side = axis.cross(UP).normalized()
    if side.y > 0:
        side.negate()                                      # toward the camera
    g = Group(s, "Pencil", "Foreground", p0)
    # one flat face leans to the camera and carries the lettering
    lean = math.radians(18)
    normal = (side * math.cos(lean) + UP * math.sin(lean)).normalized()
    across = axis.cross(normal).normalized()
    if across.z < 0:
        across.negate()
    def hexa(c, rad):
        return [c + (normal * math.cos(a) + across * math.sin(a)) * rad
                for a in (math.radians(30 + 60 * i) for i in range(6))]
    body = Mesh()
    a, b = hexa(p0, r), hexa(p1, r)
    body.prism(a, p1 - p0, s.M["yellow"])
    g.add(body, "Body", bevel=0.012)
    tip = p0 - axis * 0.50
    point = Mesh()
    mid = hexa(p0.lerp(tip, 0.74), r * 0.27)
    wavy = [p - axis * (0.05 if i % 2 else -0.0) for i, p in enumerate(a)]
    for i in range(6):
        j = (i + 1) % 6
        half = (a[i] + a[j]) / 2 - axis * 0.075
        point.face([wavy[i], half, mid[j], mid[i]], s.M["pencilwood"])
        point.face([half, wavy[j], mid[j]], s.M["pencilwood"])
        point.face([wavy[i], wavy[j], half], s.M["yellow"])
        point.face([mid[i], mid[j], tip], s.M["graphite"])
    g.add(point, "Point")

    path = r"C:\Windows\Fonts\ARIALNB.TTF"
    font = bpy.data.fonts.load(path, check_existing=True) if os.path.exists(path) else None
    flat_r = r * math.cos(math.radians(30))
    for word, u0, v0, u1, v1 in (("DIXON", 914, 608, 989, 621), ("TICONDEROGA\u00ae", 1019, 624, 1229, 655)):
        def along_at(u, v):
            d = Vector(((u - CX) / F, 1.0, -(v - HOR) / F))
            cam = Vector((0, 0, CAMH))
            face_c = p0 + normal * flat_r
            t = normal.dot(face_c - cam) / normal.dot(d)
            return (cam + d * t - p0).dot(axis)
        s0, s1 = along_at(u0, v0), along_at(u1, v1)
        cu = bpy.data.curves.new(BASE + "Pencil_Text_" + word[:5], "FONT")
        cu.body, cu.size, cu.align_x, cu.align_y = word, 0.1, "LEFT", "CENTER"
        if font:
            cu.font = font
        cu.materials.append(s.M["ink"])
        o = bpy.data.objects.new(cu.name, cu)
        s.coll["Foreground"].objects.link(o)
        bpy.context.view_layer.update()
        wide = o.dimensions.x or 0.3
        sx = (s1 - s0) / wide
        x = axis
        z = normal
        y = z.cross(x).normalized()
        rot = Matrix((x, y, z)).transposed().to_4x4()
        loc = p0 + axis * s0 + normal * (flat_r + 0.003)
        o.parent = g.e
        o.matrix_basis = Matrix.Translation(loc - g.anchor) @ rot @ Matrix.Diagonal((sx, 1.08, 1, 1))


def build_matchbox(s, photo):
    bl, br, sl = fl(147, 607), fl(230, 577), fl(76, 603)
    h = 0.475
    back = br - bl
    g = Group(s, "Matchbox", "Foreground", bl)
    label = picture_patch(photo, "matchbox_label", [(145, 489), (229, 475), (230, 577), (147, 607)], (320, 240), 1.05)
    T = UP * h
    m = Mesh()
    m.face([bl, br, br + T, bl + T], label, [(0, 0), (1, 0), (1, 1), (0, 1)])
    sr = sl + back
    m.face([sl, bl, bl + T, sl + T], s.M["card"])
    m.face([br, sr, sr + T, br + T], s.M["card"])
    m.face([sr, sl, sl + T, sr + T], s.M["card"])
    m.face([bl + T, br + T, sr + T, sl + T], s.M["cardedge"])
    g.add(m, "Box")
    m = Mesh()
    d = (bl - sl).normalized()
    n = d.cross(UP).normalized()
    if n.y > 0:
        n.negate()
    for a, b in ((sl, bl), (sl + T, bl + T), (sl, sl + T), (bl, bl + T)):
        m.tube([a + n * 0.004, b + n * 0.004], 0.011, s.M["card"], 6)
    for a, b in ((bl, br), (bl + T, br + T), (br, br + T)):
        m.tube([a, b], 0.008, s.M["cardedge"], 6)
    m.box((sl + bl) / 2 + T * 0.47 + n * 0.006, d * (bl - sl).length * 0.40, n * 0.004, UP * h * 0.38, s.M["card"])
    g.add(m, "Edges")


# ---------------------------------------------------------------- village
def build_ground(s):
    g = Group(s, "VillageGround", "Buildings", fl(500, 555))
    edge = [(80, 585), (150, 590), (232, 574), (300, 576), (352, 563), (420, 566), (492, 556), (560, 562),
            (610, 553), (668, 556), (708, 545), (760, 543), (802, 527), (850, 524), (884, 514), (905, 500),
            (898, 482)]
    pts = [fl(u, v, 0.035) for u, v in edge]
    pts += [Vector((1.9, 10.4, 0.035)), Vector((-0.8, 11.0, 0.035)), Vector((-3.6, 8.8, 0.035)),
            Vector((-4.6, 6.4, 0.035))]
    m = Mesh()
    m.prism(pts, -UP * 0.035, s.M["ground"])
    g.add(m, "Mat")
    m = Mesh()
    for (u0, v0), (u1, v1) in zip(edge, edge[1:]):
        for _ in range(5):
            t = s.rng.random()
            p = fl(u0 + (u1 - u0) * t, v0 + (v1 - v0) * t - s.rng.uniform(-2, 6), 0.045)
            r = s.rng.uniform(0.015, 0.06)
            m.lump(p, (r, r * 0.8, r * 0.4), s.M[s.rng.choice(["stone", "plank", "ground"])], s.rng, rough=0.3, sub=2)
    for i in range(9):                                     # boardwalk up the street
        v = 548 - i * 8.5 - i * i * 0.1
        a, b = fl(522 + i * 8, v, 0.05), fl(640 + i * 3, v - 5, 0.05)
        d = (b - a) / 2
        n = d.cross(UP).normalized() * 0.075 * (1 + i * 0.04)
        m.box((a + b) / 2, d, n, UP * 0.012, s.M["plank"])
    g.add(m, "Litter")
    m = Mesh()
    for _ in range(420):                                   # twigs, pebbles and scraps
        u, v = s.rng.uniform(100, 880), s.rng.uniform(478, 556)
        p = fl(u, v, 0.045)
        if s.rng.random() < 0.5:
            r = s.rng.uniform(0.008, 0.028)
            m.lump(p, (r, r, r * 0.6), s.M[s.rng.choice(["stone", "shell", "straw2"])], s.rng, rough=0.3, sub=1)
        else:
            d = Vector((s.rng.uniform(-1, 1), s.rng.uniform(-1, 1), s.rng.uniform(-0.1, 0.15))).normalized()
            m.tube([p, p + d * s.rng.uniform(0.05, 0.16)], s.rng.uniform(0.004, 0.009), s.M["straw2"], 4)
    g.add(m, "Scraps")


def build_scrap_pile(s):
    """Gears, buttons and nut shells heaped behind the matchbox."""
    rng = s.rng
    g = Group(s, "ScrapHeap", "Buildings", fl(190, 548))
    m = Mesh()
    P = pt
    R = lambda px, y: px * y / F
    gear(s, m, P(166, 394, 6.0), R(31, 6.0), 22, 0.07, "brass", (0.25, 0.05), 0.1)
    gear(s, m, P(185, 427, 5.75), R(30, 5.75), 18, 0.08, "brass", (0.15, -0.05), 0.4)
    gear(s, m, P(174, 455, 5.6), R(19, 5.6), 14, 0.07, "iron", (0.2, 0.0), 0.2)
    gear(s, m, P(232, 470, 5.95), R(17, 5.95), 12, 0.05, "brass", (-0.1, 0.0), 0.7)
    wheel(s, m, P(134, 468, 5.75), R(21, 5.75), 0.12, "shell", 5, (0.45, -1, 0.05))
    m.tube([P(88, 462, 6.0), P(130, 468, 5.8)], R(24, 5.9), s.M["iron"], 18)
    wheel(s, m, P(213, 403, 5.9), R(21, 5.9), 0.09, "shell", 4, (0.2, -1, 0.1))
    m.tube([P(212, 402, 6.0), P(262, 396, 6.5)], R(20, 6.1), s.M["shell"], 14, taper=0.75)
    for k in range(9):                                     # winding on the spool
        a = P(222 + k * 5, 384 + k * 1.2, 6.0 + k * 0.05)
        m.tube([a, a + Vector((0.03, -0.02, -0.19))], 0.011, s.M["straw2"], 5)
    m.lump(P(243, 421, 5.8), (R(14, 5.8), 0.1, R(18, 5.8)), s.M["ivory"], rng, rough=0.04, sub=4,
           rot=Matrix.Rotation(0.3, 3, "Y"))
    for u, v, y, rx, rz, tilt in ((288, 368, 6.5, 27, 15, 0.35), (281, 421, 6.2, 33, 20, -0.15),
                                  (322, 418, 6.0, 24, 18, 0.5), (112, 432, 6.8, 30, 20, 0.2),
                                  (258, 448, 6.6, 30, 18, 0.0)):
        m.lump(P(u, v, y), (R(rx, y), R(rz, y) * 1.1, R(rz, y)), s.M["shell"], rng, rough=0.22, sub=4,
               rot=Matrix.Rotation(tilt, 3, "Y"), freq=2.4)
    for u, v, y, r in ((292, 372, 6.2, 11), (326, 422, 5.78, 11)):
        m.lump(P(u, v, y), (R(r, y), R(r * 0.5, y), R(r * 0.7, y)), s.M["ink"], rng, rough=0.15, sub=3)
    for _ in range(90):                                    # what the heap rests on
        u, v = rng.uniform(80, 330), rng.uniform(440, 520)
        y = rng.uniform(6.5, 7.2)
        r = R(rng.uniform(7, 17), y)
        if rng.random() < 0.25:
            wheel(s, m, P(u, v, y), r, 0.06, rng.choice(["iron", "shell", "brass"]), rng.choice([3, 4, 5]))
        else:
            m.lump(P(u, v, y), (r, r, r * 0.65), s.M[rng.choice(["shell", "iron", "plank", "ground"])], rng,
                   rough=0.3, sub=2)
    m.tube([P(70, 485, 6.4), P(90, 430, 6.6), P(128, 420, 6.7), P(120, 470, 6.5)], 0.045, s.M["straw3"], 8)
    g.add(m, "Parts")


def build_lamp_stall(s):
    y = depth(546)
    g = Group(s, "LampStall", "Buildings", fl(300, 546))
    R = lambda px: px * y / F
    X = Vector((1, 0, 0))
    D = Vector((0, 1, 0))
    m = Mesh()
    def box_px(u0, v0, u1, v1, d0, dd, mat):
        a, b = pt(u0, v0, y + d0), pt(u1, v1, y + d0)
        c = (a + b) / 2 + D * dd / 2
        m.box(c, X * (b.x - a.x) / 2, D * dd / 2, UP * (a.z - b.z) / 2, s.M[mat])
    box_px(214, 446, 266, 547, 0.28, 0.3, "ivory")
    box_px(270, 441, 345, 547, 0.05, 0.4, "plank")
    box_px(266, 439, 350, 450, -0.01, 0.44, "card")
    box_px(266, 450, 272, 547, -0.02, 0.1, "cardedge")
    box_px(340, 450, 347, 547, -0.02, 0.1, "cardedge")
    box_px(212, 441, 268, 448, 0.22, 0.4, "stick")
    g.add(m, "Boxes", bevel=0.008)
    m = Mesh()
    gear(s, m, pt(307, 490, y + 0.0), R(21), 20, 0.05, "brass", (0.0, 0.0), 0.0)
    wheel(s, m, pt(307, 490, y + 0.08), R(26), 0.02, "ivory", 0)
    wheel(s, m, pt(229, 470, y + 0.26), R(14), 0.05, "iron", 5)
    wheel(s, m, pt(243, 502, y + 0.18), R(13), 0.05, "shell", 4)
    wheel(s, m, pt(223, 512, y + 0.22), R(10), 0.05, "brass", 5)
    wheel(s, m, pt(257, 522, y + 0.12), R(11), 0.04, "iron", 3)
    # the table the lamp stands on
    for dy in (-0.28, -0.04):
        for u in (240, 296):
            m.tube([fl(u, depth_v(y + dy)), pt(u + 3, 519, y + dy)], 0.017, s.M["stick"], 6)
    a, b = pt(233, 519, y - 0.16), pt(303, 519, y - 0.16)
    m.box((a + b) / 2, X * (b.x - a.x) / 2, D * 0.17, UP * 0.014, s.M["stick"])
    m.tube([pt(273, 517, y - 0.2), pt(273, 499, y - 0.2)], R(8), s.M["brass"], 12, taper=0.8)
    g.add(m, "Fittings")
    m = Mesh()
    lantern(g, m, pt(272, 487, y - 0.2), R(6.5), 0.16)
    g.add(m, "Lamp", smooth=True)
    g.light(pt(307, 490, y - 0.2), 0.02, part="DialLight")


def depth_v(y):
    return HOR + F * CAMH / y


def build_tall_house(s):
    rng = s.rng
    y = 6.15
    g = Group(s, "TallHouse", "Buildings", pt(430, 548, y))
    R = lambda px, d=0.0: px * (y + d) / F
    m = Mesh()
    post = lambda u, v0, v1, d, r=3.6: m.tube([pt(u, v0, y + d), pt(u, v1, y + d)], R(r), s.M["stick"], 8)
    for u in (355, 396, 484, 497):
        post(u, 551, 424, 0.0)
    for u in (362, 420, 505, 537):
        post(u, 535, 424, 0.55, 3.0)
    for u in (401, 495, 508):
        post(u, 428, 352, 0.06)
    for u in (412, 520, 541):
        post(u, 428, 345, 0.55, 2.6)
    # walls
    logs(s, m, pt(358, 545, y + 0.5), pt(500, 545, y + 0.5), 0.04, pt(0, 428, y + 0.5).z, 0.026)
    logs(s, m, pt(403, 428, y + 0.34), pt(497, 428, y + 0.34), pt(0, 428, y + 0.34).z, pt(0, 352, y + 0.34).z, 0.022)
    logs(s, m, pt(499, 548, y + 0.1), pt(540, 536, y + 0.56), 0.04, pt(0, 436, y + 0.3).z, 0.022, "plank")
    # decks and rails
    for v, u0, u1 in ((427, 346, 505), (434, 349, 502)):
        m.tube([pt(u0, v, y - 0.04), pt(u1, v + 1, y - 0.04)], R(3.2), s.M["stick"], 8)
    a, b, c, d = pt(348, 429, y - 0.03), pt(503, 429, y - 0.03), pt(546, 424, y + 0.55), pt(356, 424, y + 0.55)
    m.prism([a, b, c, d], -UP * 0.03, s.M["plank"])
    for k in range(9):
        t = k / 8
        base = pt(499, 429, y - 0.02).lerp(pt(546, 424, y + 0.5), t)
        m.tube([base, base + UP * R(27)], R(1.2), s.M["stick"], 5)
    for h in (14, 27):
        m.tube([pt(499, 429, y - 0.02) + UP * R(h), pt(546, 424, y + 0.5) + UP * R(h)], R(1.4), s.M["stick"], 5)
    ladder(s, m, pt(398, 551, y - 0.42), pt(421, 423, y - 0.08), pt(425, 550, y - 0.42), pt(444, 423, y - 0.08), 8,
           R(1.9))
    # knife, pots and hanging things
    m.tube([pt(352, 330, y + 0.1), pt(364, 358, y + 0.1)], R(2.2), s.M["stick"], 6)
    m.tube([pt(364, 358, y + 0.1), pt(381, 398, y + 0.1)], R(3.4), s.M["card"], 5, taper=0.2)
    m.tube([pt(345, 430, y), pt(342, 505, y - 0.1), pt(366, 548, y - 0.2)], R(5), s.M["plank"], 8, taper=0.6)
    wheel(s, m, pt(391, 461, y + 0.4), R(16), 0.06, "iron", 6)
    wheel(s, m, pt(465, 521, y - 0.08), R(18), 0.12, "shell", 0)
    wheel(s, m, pt(414, 378, y + 0.28), R(8), 0.04, "iron", 0)
    wheel(s, m, pt(527, 462, y + 0.28), R(15), 0.05, "iron", 6, (0.7, -1, 0))
    for k in range(14):                                    # woven basket bands
        v = 478 + k * 5
        m.tube([pt(436 + rng.uniform(-4, 4), v, y + 0.3), pt(484 + rng.uniform(-4, 4), v + rng.uniform(-3, 3), y + 0.3)],
               R(2.1), s.M["straw2"], 5)
    g.add(m, "Frame")
    m = Mesh()
    m.lump(pt(369, 416, y + 0.02), (R(16), R(14), R(11)), s.M["ivory"], rng, rough=0.06, sub=3)
    m.lump(pt(398, 409, y + 0.1), (R(12), R(12), R(19)), s.M["shell"], rng, rough=0.08, sub=3)
    m.tube([pt(398, 395, y + 0.1), pt(396, 377, y + 0.1)], R(4), s.M["shell"], 9, taper=0.6)
    m.lump(pt(493, 408, y + 0.05), (R(7), R(7), R(14)), s.M["green"], rng, rough=0.1, sub=2)
    for u, v, r in ((452, 541, 9), (436, 546, 6), (478, 545, 7), (370, 546, 8)):
        m.lump(pt(u, v, y - 0.15), (R(r), R(r), R(r * 0.75)), s.M["stone"], rng, rough=0.15, sub=3)
    g.add(m, "Goods", smooth=True)
    # the painted sign on the lower wall
    sign = picture_patch(g.s.photo, "house_sign", [(431, 446), (468, 446), (468, 486), (431, 487)], (96, 104), 0.85)
    m = Mesh()
    c = [pt(431, 487, y + 0.24), pt(469, 486, y + 0.24), pt(469, 446, y + 0.24), pt(431, 446, y + 0.24)]
    m.face(c, sign, [(0, 0), (1, 0), (1, 1), (0, 1)])
    g.add(m, "Sign")
    # light
    m = Mesh()
    window(g, m, 489, 462, 508, 526, y + 0.18, 0.09, bars=False)
    window(g, m, 509, 366, 529, 405, y + 0.28, 0.045)
    window(g, m, 531, 372, 540, 398, y + 0.5, 0.0)
    g.add(m, "Windows")
    m = Mesh()
    lantern(g, m, pt(458, 384, y + 0.16), R(4.5), 0.07)
    lantern(g, m, pt(468, 381, y + 0.18), R(3.8), 0.02)
    g.add(m, "Lanterns", smooth=True)
    # roofs
    m = Mesh()
    ridge_a, ridge_b = pt(402, 295, y + 0.28), pt(508, 290, y + 0.28)
    thatch(s, m, pt(364, 358, y - 0.18), pt(503, 366, y - 0.18), ridge_b, ridge_a, 1900, R(30), R(1.0))
    thatch(s, m, pt(384, 350, y + 0.78), pt(525, 355, y + 0.78), ridge_b, ridge_a, 400, R(28), R(1.0))
    thatch(s, m, pt(545, 386, y + 0.3), pt(540, 380, y + 0.75), pt(512, 292, y + 0.5), ridge_b, 420, R(20), R(0.9))
    for u in (398, 430, 478, 504):
        top = pt(u + rng.uniform(-5, 5), 288, y + 0.2)
        for sg in (-1, 1):
            m.tube([top - UP * R(14), top + Vector((sg * R(8), 0, R(rng.uniform(8, 18))))], R(1.4), s.M["stick"], 5)
    for a_, b_ in (((508, 290), (503, 366)), ((508, 290), (545, 386))):
        m.tube([pt(*a_, y - 0.14), pt(*b_, y - 0.14)], R(2.6), s.M["stick"], 7)
    g.add(m, "Roof")
    m = Mesh()
    gable = [pt(503, 366, y + 0.1), pt(541, 382, y + 0.5), pt(509, 295, y + 0.3)]
    m.face(gable, s.M["plank"])
    for k in range(1, 6):
        t = k / 6
        m.tube([toward_cam(gable[0].lerp(gable[2], t), 0.03), toward_cam(gable[1].lerp(gable[2], t), 0.03)],
               R(1.5), s.M["stick"], 5)
    g.add(m, "Gable")
    m = Mesh()
    flag(s, g, m, pt(515, 305, y + 0.25), pt(528, 228, y + 0.25), R(36), R(24), "cloth")
    g.add(m, "Flag")


def build_flags_and_trays(s):
    g = Group(s, "Landing", "Buildings", fl(705, 540))
    def tray(a, b, c, h, part):
        """Front left, front right and back right floor corners, in pixels."""
        a, b, c = fl(*a, 0.04), fl(*b, 0.04), fl(*c, 0.04)
        d = a + (c - b)
        T = UP * h
        m = Mesh()
        m.prism([a, b, c, d], T, s.M["cardred"])
        for p, q in ((a, b), (b, c), (c, d), (d, a)):
            m.tube([p + T, q + T], 0.016, s.M["cardedge"], 6)
        for p in (a, b, c):
            m.tube([p, p + T], 0.012, s.M["cardedge"], 6)
        m.face([a.lerp(c, 0.08) + T * 1.02, b.lerp(d, 0.08) + T * 1.02, c.lerp(a, 0.08) + T * 1.02,
                d.lerp(b, 0.08) + T * 1.02], s.M["plank"])
        g.add(m, part)
    tray((627, 530), (665, 548), (706, 535), 0.13, "TrayA")
    tray((692, 521), (722, 533), (787, 522), 0.16, "TrayB")
    m = Mesh()
    y = 6.35
    flag(s, g, m, pt(667, 520, y), pt(655, 380, y), -27 * y / F, 21 * y / F, "red")
    flag(s, g, m, pt(574, 470, 7.6), pt(581, 338, 7.6), 28 * 7.6 / F, 18 * 7.6 / F, "cloth")
    flag(s, g, m, pt(731, 440, 9.2), pt(732, 348, 9.2), 19 * 9.2 / F, 17 * 9.2 / F, "cardred")
    g.add(m, "Flags")
    sign = picture_patch(s.photo, "pole_sign", [(661, 424), (682, 424), (682, 443), (661, 443)], (64, 56), 0.85)
    m = Mesh()
    c = [pt(661, 443, 6.25), pt(682, 443, 6.25), pt(682, 424, 6.25), pt(661, 424, 6.25)]
    m.face(c, sign, [(0, 0), (1, 0), (1, 1), (0, 1)])
    g.add(m, "PoleSign")
    m = Mesh()
    for u, v, r, mat in ((617, 531, 16, "gourd"), (601, 538, 13, "stone"), (628, 522, 11, "gourd"),
                         (594, 524, 9, "shell"), (577, 500, 10, "gourd"), (556, 540, 8, "stone")):
        y = depth(v + 4)
        m.lump(pt(u, v - 6, y), (r * y / F, r * y / F, r * y / F * 0.82), s.M[mat], s.rng, rough=0.07, sub=3)
    g.add(m, "Gourds", smooth=True)


def build_hut(s):
    rng = s.rng
    y = depth(522)
    g = Group(s, "Hut", "Buildings", pt(790, 522, y))
    R = lambda px, d=0.0: px * (y + d) / F
    m = Mesh()
    for u, v0, d in ((729, 512, 0.0), (800, 524, 0.0), (851, 510, 0.55), (772, 505, 0.6)):
        m.tube([pt(u, v0, y + d), pt(u, 444, y + d)], R(4, d), s.M["stick"], 8)
    logs(s, m, pt(803, 515, y + 0.04), pt(850, 505, y + 0.55), 0.04, pt(0, 449, y + 0.25).z, 0.025)
    logs(s, m, pt(729, 505, y + 0.34), pt(749, 505, y + 0.34), 0.04, pt(0, 449, y + 0.3).z, 0.025)
    logs(s, m, pt(772, 505, y + 0.34), pt(800, 505, y + 0.34), 0.04, pt(0, 449, y + 0.3).z, 0.025)
    ladder(s, m, pt(814, 524, y - 0.14), pt(805, 462, y + 0.0), pt(836, 520, y - 0.06), pt(826, 460, y + 0.08), 6,
           R(1.5))
    ladder(s, m, pt(733, 506, y - 0.1), pt(735, 474, y - 0.1), pt(748, 508, y - 0.1), pt(750, 474, y - 0.1), 3, R(1.4))
    gable = [pt(724, 447, y - 0.02), pt(806, 449, y - 0.02), pt(766, 389, y - 0.02)]
    m.face([g_ + Vector((0, 0.07, 0)) for g_ in gable], s.M["plank"])
    for a_, b_ in ((0, 1), (1, 2), (2, 0)):
        m.tube([gable[a_], gable[b_]], R(2.8), s.M["stick"], 7)
    wheel(s, m, pt(757, 426, y), R(10), 0.05, "straw1", 0)
    wheel(s, m, pt(775, 435, y + 0.01), R(9), 0.04, "brass", 5)
    # antler twigs and the seed head on the roof
    for path, r in (([(772, 396), (781, 372), (768, 352), (757, 345)], 3.2),
                    ([(803, 408), (806, 372), (808, 336), (801, 326)], 3.0),
                    ([(833, 428), (843, 396), (848, 368)], 2.6), ([(849, 440), (862, 420), (874, 398)], 2.0),
                    ([(851, 470), (868, 448), (872, 425)], 1.8), ([(868, 448), (884, 438)], 1.2)):
        m.tube([pt(u, v, y + 0.2) for u, v in path], R(r), s.M["stick"], 7, taper=0.45)
    g.add(m, "Frame")
    m = Mesh()
    m.lump(pt(795, 341, y + 0.2), (R(14), R(9), R(12)), s.M["straw2"], rng, rough=0.14, sub=3)
    g.add(m, "SeedHead")
    m = Mesh()
    ra, rb = pt(766, 385, y - 0.1), pt(800, 388, y + 0.6)
    thatch(s, m, pt(810, 455, y - 0.14), pt(868, 446, y + 0.58), rb, ra, 1300, R(24), R(0.95))
    thatch(s, m, pt(720, 450, y - 0.1), pt(742, 440, y + 0.62), rb, ra, 380, R(18), R(0.9))
    g.add(m, "Roof")
    m = Mesh()
    window(g, m, 750, 456, 771, 501, y + 0.22, 0.10, bars=False)
    g.add(m, "Door")
    m = Mesh()
    m.box(pt(765, 481, y + 0.16), Vector((R(4), 0, 0)), Vector((0, 0.01, 0)), UP * R(18), s.M["plank"])
    g.add(m, "DoorLeaf")
    # dry leaves banked against the end
    m = Mesh()
    for _ in range(46):
        u, v = rng.gauss(868, 16), rng.gauss(497, 11)
        d = y + rng.uniform(-0.1, 0.5)
        a = rng.uniform(-0.9, 0.9)
        m.lump(pt(u, v, d), (R(rng.uniform(7, 17)), R(6), R(rng.uniform(1.5, 4))),
               s.M[rng.choice(["straw2", "shell", "straw1"])], rng, rough=0.25, sub=2,
               rot=Matrix.Rotation(a, 3, "Y") @ Matrix.Rotation(rng.uniform(-0.6, 0.6), 3, "Z"))
    for u, v, r in ((852, 515, 9), (867, 510, 7), (840, 520, 6)):
        m.lump(fl(u, v, 0.07), (R(r), R(r), R(r * 0.7)), s.M["ivory"], rng, rough=0.25, sub=3)
    g.add(m, "Leaves")


def back_house(s, name, u0, u1, v_eave, v_ridge, y, windows, deck=False, power=0.05, straw=380):
    """A thatched house seen from the front, `u0` to `u1` across."""
    rng = s.rng
    vf = depth_v(y)
    g = Group(s, name, "Buildings", pt((u0 + u1) / 2, vf, y))
    R = lambda px: px * y / F
    w = u1 - u0
    m = Mesh()
    base_v = vf - (18 if deck else 0)
    for u in (u0 + 3, u0 + w * 0.5, u1 - 3):
        m.tube([pt(u, vf, y), pt(u, v_eave, y)], R(2.6), s.M["stick"], 7)
        m.tube([pt(u, vf - 4, y + 0.6), pt(u, v_eave, y + 0.6)], R(2.2), s.M["stick"], 6)
    logs(s, m, pt(u0 + 5, base_v, y + 0.25), pt(u1 - 5, base_v, y + 0.25), pt(0, base_v, y).z, pt(0, v_eave, y).z, 0.045,
         "plank")
    logs(s, m, pt(u1 - 4, vf, y + 0.1), pt(u1 + 3, vf - 4, y + 0.75), 0.03, pt(0, v_eave, y).z, 0.04, "plank")
    if deck:
        a, b = pt(u0 - 4, base_v, y - 0.12), pt(u1 + 4, base_v, y - 0.12)
        m.box((a + b) / 2 + Vector((0, 0.3, 0)), (b - a) / 2, Vector((0, 0.34, 0)), UP * 0.03, s.M["plank"])
        for k in range(8):
            p = a.lerp(b, k / 7)
            m.tube([p, p + UP * R(11)], R(0.9), s.M["stick"], 5)
        m.tube([a + UP * R(11), b + UP * R(11)], R(1.1), s.M["stick"], 5)
    g.add(m, "Frame")
    m = Mesh()
    lean, in_a, in_b = rng.uniform(-7, 7), rng.uniform(-0.04, 0.34), rng.uniform(-0.04, 0.34)
    drop_a, drop_b = rng.uniform(-3, 9), rng.uniform(-3, 9)
    ra = pt(u0 + w * in_a, v_ridge + max(lean, 0), y + 0.35)
    rb = pt(u1 - w * in_b, v_ridge + max(-lean, 0), y + 0.35)
    ea, eb = pt(u0 - 8, v_eave + drop_a, y - 0.2), pt(u1 + 8, v_eave + drop_b, y - 0.2)
    mix = (0, 2, 5) if y > 10 else (2, 4, 3)
    thatch(s, m, ea, eb, rb, ra, straw, R(15), R(1.1), mix)
    thatch(s, m, pt(u0, v_eave - 2, y + 0.9), pt(u1, v_eave - 2, y + 0.9), rb, ra, straw // 4, R(12), R(1.0), mix)
    for ridge, end, far, v_end in ((ra, ea, u0, v_eave), (rb, eb, u1, v_eave)):
        m.face([end, pt(far, v_end - 2, y + 0.9), ridge], s.M["plank"])
        m.tube([toward_cam(end, 0.05), toward_cam(ridge, 0.05)], R(1.8), s.M["stick"], 6)
    for _ in range(4):
        u = rng.uniform(u0 + w * 0.2, u1 - w * 0.2)
        m.tube([pt(u, v_ridge + 6, y + 0.35), pt(u + rng.uniform(-8, 8), v_ridge - rng.uniform(6, 16), y + 0.35)],
               R(1.1), s.M["stick"], 5)
    g.add(m, "Roof")
    m = Mesh()
    for u, v, du, dv in windows:
        window(g, m, u - du / 2, v - dv / 2, u + du / 2, v + dv / 2, y + 0.14, power,
               "windowfar" if y > 10 else "window", bars=du > 9)
    g.add(m, "Windows")
    m = Mesh()
    for _ in range(14):
        u = rng.uniform(u0 - 8, u1 + 8)
        r = R(rng.uniform(3, 8))
        m.lump(pt(u, vf - rng.uniform(-1, 5), y - 0.15), (r, r, r * 0.75),
               s.M[rng.choice(["stone", "shell", "plank", "gourd"])], rng, rough=0.2, sub=2)
    g.add(m, "Yard")
    return g


def build_far_houses(s):
    back_house(s, "House_StreetA", 540, 632, 408, 362, 8.7,
               [(560, 436, 11, 30), (610, 421, 12, 17), (590, 455, 9, 14)], True, 0.09, 650)
    back_house(s, "House_StreetB", 622, 690, 418, 378, 11.0, [(650, 440, 9, 15), (673, 446, 7, 12)], False, 0.07)
    back_house(s, "House_Behind", 684, 752, 420, 380, 8.6,
               [(710, 452, 11, 24), (729, 445, 8, 18)], False, 0.08, 650)
    back_house(s, "House_FarA", 846, 898, 392, 358, 12.6, [(866, 401, 8, 9), (881, 402, 6, 10)], True, 0.09)
    back_house(s, "House_FarB", 899, 973, 405, 372, 11.6, [(930, 418, 15, 14), (952, 434, 7, 11)], False, 0.12, 600)
    back_house(s, "House_FarC", 1002, 1076, 404, 374, 12.4, [(1000, 415, 5, 6), (1048, 421, 8, 10)], False, 0.07, 500)
    back_house(s, "House_FarD", 1087, 1146, 402, 376, 13.2, [(1100, 413, 9, 10), (1128, 409, 6, 8)], False, 0.07)
    back_house(s, "House_Gap", 955, 1010, 413, 388, 14.2, [(985, 424, 6, 8)], False, 0.05, 220)
    back_house(s, "House_Deep", 780, 850, 420, 385, 12.0, [(815, 437, 8, 10)], False, 0.07, 260)
    g = Group(s, "StreetLamps", "Buildings", pt(620, 480, 8.2))
    m = Mesh()
    for u, v, y, r, p in ((620, 374, 8.0, 5.5, 0.09), (618, 391, 8.0, 3.8, 0.03), (1127, 408, 12.5, 3.0, 0.03),
                          (952, 433, 11.3, 4.0, 0.05), (868, 394, 12.3, 3.0, 0.03)):
        lantern(g, m, pt(u, v, y), r * y / F, p)
        m.tube([pt(u + 6, v - 10, y + 0.05), pt(u + 8, depth_v(y), y + 0.05)], 1.6 * y / F, s.M["stick"], 6)
    m.tube([pt(1125, 440, 12.0), pt(1124, 345, 12.0)], 1.8 * 12 / F, s.M["stick"], 7)
    m.tube([pt(1113, 358, 12.0), pt(1137, 355, 12.0)], 1.3 * 12 / F, s.M["stick"], 6)
    g.add(m, "Posts")


def build_folk(s):
    for name, u, v, h, coat in (("Folk_Grey", 313, 553, 52, "grey"), ("Folk_Green", 349, 549, 38, "green"),
                                ("Folk_Orange", 537, 523, 46, "orange"), ("Folk_Walker", 552, 536, 55, "grey"),
                                ("Folk_Porter", 520, 520, 40, "brown"), ("Folk_Flag", 674, 513, 36, "cloth"),
                                ("Folk_Hut", 725, 508, 34, "brown")):
        figure(s, name, u, v, h, coat)
    figure(s, "Folk_Upper", 478, 427, 36, "brown", 6.18)


def build_motes(s):
    g = Group(s, "Motes", "Lights", (0, 0, 0))
    m = Mesh()
    rng = s.rng
    for _ in range(260):
        u, v = rng.gauss(850, 240), rng.gauss(370, 85)
        y = rng.uniform(3.5, 12)
        p = pt(u, v, y)
        if p.z < 0.05 or (u < 1180 and p.z > 1.38):
            continue
        r = rng.uniform(0.0012, 0.0042) * (y / 7)
        m.lump(p, (r, r, r), s.M["mote"], rng, rough=0.0, sub=1)
    g.add(m, "Dust")


def build_lights(s):
    def area(name, pos, aim, power, size, col):
        d = bpy.data.lights.new(BASE + name, "AREA")
        d.energy, d.color, d.size = power, col, size
        o = bpy.data.objects.new(BASE + name, d)
        o.location = pos
        o.rotation_euler = (Vector(aim) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
        o.parent = s.root
        s.coll["Lights"].objects.link(o)
    area("Window_Key", (15.5, 10.0, 5.0), (2.5, 7.5, 0.0), 70.0, 1.6, (1.0, 0.76, 0.46))
    area("Window_Wall", (17.5, 20.0, 4.5), (13.5, 26.0, 2.0), 48.0, 4.0, (1.0, 0.87, 0.64))
    area("Window_Back", (12.0, 21.0, 2.6), (4.0, 10.0, 0.0), 34.0, 2.0, (1.0, 0.78, 0.48))
    area("Room_Fill", (2.6, -0.6, 3.2), (-0.6, 5.0, 0.2), 1.6, 2.2, (1.0, 0.80, 0.60))
    area("Floor_Glance", (6.0, 3.5, 1.7), (-1.2, 4.6, 0.1), 2.4, 0.8, (1.0, 0.66, 0.34))
    g = Group(s, "VillageGlow", "Lights", fl(500, 540))
    for u, v, y, p in ((300, 505, 5.3, 0.035), (450, 470, 5.4, 0.04), (640, 455, 6.4, 0.07),
                       (800, 430, 6.3, 0.045), (560, 380, 7.6, 0.05), (960, 400, 9.6, 0.08),
                       (160, 380, 5.2, 0.05)):
        g.light(pt(u, v, y), p, (1.0, 0.56, 0.22), 0.3, "Glow")


# ---------------------------------------------------------------- build
SUBS = ("Reference", "Floor", "Furniture", "Plant", "Buildings", "Foreground", "Lights")


def purge():
    """Deletes every UF_splash_ resource. Anything else in the collection stays."""
    sc = bpy.data.scenes.get(BASE + "Render")
    if sc:
        bpy.data.scenes.remove(sc)
    for o in list(bpy.data.objects):
        if o.name.startswith(BASE):
            bpy.data.objects.remove(o)
    d = bpy.data
    for group in (d.meshes, d.curves, d.lights, d.cameras, d.materials, d.worlds, d.images):
        for item in list(group):
            if item.name.startswith(BASE):
                group.remove(item)


def build_camera(s, photo_img):
    cam = bpy.data.cameras.new(BASE + "Camera")
    cam.sensor_width, cam.sensor_fit = 36, "HORIZONTAL"
    cam.lens = F * 36 / IW
    cam.shift_y = (HOR - IH / 2) / IW
    cam.clip_start = 0.01
    cam.dof.use_dof = True
    cam.dof.focus_distance = 5.0 * s.root.scale.x
    cam.dof.aperture_fstop = 7.0
    bg = cam.background_images.new()
    bg.image, bg.alpha, bg.display_depth = photo_img, 0.5, "FRONT"
    cam.show_background_images = False
    o = bpy.data.objects.new(BASE + "Camera", cam)
    o.location = (0, 0, CAMH)
    o.rotation_euler = (math.radians(90), 0, 0)
    o.parent = s.root
    s.coll["Reference"].objects.link(o)


def build(seed=1):
    parent = bpy.data.collections["Underfoot"]
    top = bpy.data.collections.get("splash")
    if top and top.name not in parent.children:
        raise RuntimeError("A 'splash' collection exists outside Underfoot; not touching it")
    old = bpy.data.objects.get(BASE + "Root")
    placed = (old.location.copy(), old.rotation_euler.copy(), old.scale.copy()) if old and old.children else None
    purge()
    if not top:
        top = bpy.data.collections.new("splash")
        parent.children.link(top)
    colls = {}
    for n in SUBS:
        c = bpy.data.collections.get("splash_" + n)
        if not c:
            c = bpy.data.collections.new("splash_" + n)
        if c.name not in top.children:
            top.children.link(c)
        colls[n] = c

    root = bpy.data.objects.new(BASE + "Root", None)
    if placed:
        root.location, root.rotation_euler, root.scale = placed
    else:
        root.location, root.scale = ORIGIN, (SCALE,) * 3
    root["seed"] = seed
    top.objects.link(root)

    img = bpy.data.images.load(SOURCE, check_existing=True)
    img.filepath = bpy.path.relpath(SOURCE)
    photo = np.empty(IW * IH * 4, dtype=np.float32)
    img.pixels.foreach_get(photo)
    photo = photo.reshape(IH, IW, 4)[::-1]

    rng = random.Random(seed)
    s = Scene(root, colls, make_materials(), rng)
    s.photo = photo
    build_camera(s, img)
    build_floor(s)
    build_cabinet(s)
    build_wall(s)
    build_plant(s)
    build_crumbs(s)
    build_pencil(s)
    build_matchbox(s, photo)
    build_ground(s)
    build_scrap_pile(s)
    build_lamp_stall(s)
    build_tall_house(s)
    build_flags_and_trays(s)
    build_hut(s)
    build_far_houses(s)
    build_folk(s)
    build_motes(s)
    build_lights(s)
    render_scene()
    bpy.context.view_layer.update()
    objs = list(top.all_objects)
    return {
        "objects": len(objs),
        "meshes": sum(o.type == "MESH" for o in objs),
        "lights": sum(o.type == "LIGHT" for o in objs),
        "faces": sum(len(o.data.polygons) for o in objs if o.type == "MESH"),
    }


# ---------------------------------------------------------------- render
def render_scene():
    """The splash scene alone, in its own dim room. F12 in it gives the picture."""
    top = bpy.data.collections["splash"]
    sc = bpy.data.scenes.get(BASE + "Render")
    if not sc:
        sc = bpy.data.scenes.new(BASE + "Render")
        world = bpy.data.worlds.new(BASE + "RenderWorld")
        world.use_nodes = True
        bg = world.node_tree.nodes["Background"]
        bg.inputs["Color"].default_value = lin((150, 112, 78))
        bg.inputs["Strength"].default_value = 0.35
        sc.world = world
        r = sc.render
        r.engine = "BLENDER_EEVEE"
        r.resolution_x, r.resolution_y = IW, IH
        r.image_settings.file_format = "PNG"
        r.filepath = "//"
        sc.eevee.taa_render_samples = 96
        sc.eevee.use_raytracing = True
        sc.view_settings.view_transform = "AgX"
        sc.view_settings.look = "AgX - Medium High Contrast"
        sc.view_settings.exposure = -0.1
    if top.name not in sc.collection.children:
        sc.collection.children.link(top)
    sc.camera = bpy.data.objects[BASE + "Camera"]
    return sc


def render(path):
    """Renders the scene as it stands, hand edits included, to `path`."""
    sc = render_scene()
    keep = sc.render.filepath
    sc.render.filepath = path
    try:
        bpy.ops.render.render(write_still=True, scene=sc.name)
    finally:
        sc.render.filepath = keep
