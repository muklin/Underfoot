"""Builds the Deck battlemap in Blender from docs/RawMaps/deck.jpg.

Run inside Blender:
    ns = {}; exec(open(r".../tools/blender-deck-map.py").read(), ns)
    ns["build"](seed=1)          # deletes every Deck resource, then rebuilds
    ns["render_map"](path)       # renders the model as it stands

Coordinates are traced in photo pixels. A straight-down camera maps them to
metres: the floor is z = 0 and anything above it is back-projected toward the
camera, so the camera view matches the photo. Rebuilding replaces the Deck
collection, hand edits included, but keeps where the Deck root sits. Nothing
backs the lattice, so its openings render transparent. Light is soft and even:
Foundry does the lighting. Does not save the .blend.
"""
import math
import os
import random

import bmesh
import bpy
import numpy as np
from mathutils import Vector

ROOT = r"K:\UnityProjects\Underfoot"
PHOTO = os.path.join(ROOT, "docs", "RawMaps", "deck.jpg")
TEXDIR = os.path.join(ROOT, "models", "textures", "deck")

IW, IH = 1376, 768
S = 0.0016                                   # metres per photo pixel on the floor
HFOV = math.radians(60)
CAMH = (IW / 2 * S) / math.tan(HFOV / 2)     # camera height above the floor
ORIGIN = (-14.0, 24.0, 0.0)                  # clear of the house and ground plane

# extended canvas for the cleaned floor and grass textures
EU0, EV0, EU1, EV1 = 130, 80, 1450, 810


# ---------------------------------------------------------------- projection
def P(u, v, z=0.0):
    k = S * (CAMH - z) / CAMH
    return Vector(((u - IW / 2) * k, (IH / 2 - v) * k, z))


def px(r, z=0.0):
    """Pixel length to metres at height z."""
    return r * S * (CAMH - z) / CAMH


def to_photo(p):
    """Photo pixel under a Deck-local point, seen from the camera."""
    k = S * (CAMH - p[2]) / CAMH
    return p[0] / k + IW / 2, IH / 2 - p[1] / k


def uv_photo(u, v):
    return (u / IW, 1 - v / IH)


def uv_ext(u, v):
    return ((u - EU0) / (EU1 - EU0), 1 - (v - EV0) / (EV1 - EV0))


# ---------------------------------------------------------------- polygons
def rect(u0, v0, u1, v1):
    return [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]


def inside(poly, u, v):
    c = False
    for (ax, ay), (bx, by) in zip(poly, poly[1:] + poly[:1]):
        if (ay > v) != (by > v) and u < ax + (v - ay) / (by - ay) * (bx - ax):
            c = not c
    return c


def raster(poly, box=(EU0, EV0, EU1, EV1)):
    """Boolean mask of a photo polygon over a pixel box."""
    uu, vv = np.meshgrid(np.arange(box[0], box[2]) + 0.5, np.arange(box[1], box[3]) + 0.5)
    m = np.zeros(uu.shape, bool)
    for (ax, ay), (bx, by) in zip(poly, poly[1:] + poly[:1]):
        if ay == by:
            continue
        hit = ((ay > vv) != (by > vv)) & (uu < ax + (vv - ay) / (by - ay) * (bx - ax))
        m ^= hit
    return m


def bbox(poly):
    us, vs = [p[0] for p in poly], [p[1] for p in poly]
    return min(us), min(vs), max(us), max(vs)


# ---------------------------------------------------------------- traced shapes
GRASS = {
    "A": dict(poly=[(520, 330), (540, 285), (562, 238), (588, 192), (625, 126), (640, 116),
                    (716, 116), (760, 250), (822, 385), (805, 420), (787, 456), (735, 442),
                    (660, 408), (600, 385), (550, 362)], h=0.018, lean=2.6),
    "B": dict(poly=[(707, 116), (997, 116), (1000, 250), (998, 378), (900, 382), (830, 383),
                    (770, 377), (718, 362), (704, 300), (703, 200)], h=0.030, lean=2.3),
    "C": dict(poly=[(1020, 114), (1425, 114), (1425, 376), (1300, 384), (1180, 387),
                    (1100, 390), (1030, 385), (1023, 300), (1016, 200)], h=0.022, lean=0.6),
    "D": dict(poly=[(1160, 388), (1304, 386), (1302, 520), (1300, 650), (1240, 660),
                    (1180, 656), (1159, 640), (1155, 500)], h=0.024, lean=1.4),
    "E": dict(poly=[(1316, 378), (1425, 376), (1425, 668), (1345, 662), (1306, 650),
                    (1305, 520)], h=0.030, lean=1.0),
}

# things lying on the grass: cut out of the grass texture
GRASS_CLUTTER = [
    [(1118, 100), (1160, 100), (1132, 186), (1095, 182)],
    rect(1192, 96, 1336, 200),
    rect(1305, 255, 1346, 322),
    rect(1296, 326, 1425, 372),
    rect(1200, 370, 1300, 418),
    [(1130, 360), (1172, 366), (1140, 446), (1100, 434)],
    [(1277, 598), (1328, 614), (1275, 710), (1224, 688)],
    rect(1272, 448, 1304, 482),
    rect(1060, 380, 1118, 428),
    rect(1095, 478, 1180, 612),
    [(1064, 117), (1114, 117), (1116, 180), (1092, 174)],      # ladder shadow
]

# things lying on the boards: cut out of the floor texture
FLOOR_CLUTTER = [
    [(186, 108), (478, 108), (478, 180), (445, 225), (515, 255), (545, 295), (522, 298),
     (480, 258), (425, 255), (405, 305), (325, 335), (292, 368), (212, 368), (186, 300)],
    rect(376, 108, 496, 182),
    rect(184, 428, 262, 606),
    rect(296, 556, 510, 620),
    [(770, 446), (830, 446), (845, 600), (790, 604)],
    rect(1060, 356, 1180, 614),                               # ladder, leaf, leaf pile
    rect(894, 382, 922, 432),
    rect(855, 382, 892, 418),
    [(1280, 594), (1332, 612), (1276, 712), (1220, 688)],
    rect(1264, 710, 1290, 752),
    rect(996, 112, 1028, 390),
    rect(130, 80, 1450, 121),
]

FLOOR_LEFT = 168            # boards stop under the left rail
BASE = "UF_Deck_"

# outline of the twig nest
NEST = [(263, 122), (333, 122), (380, 127), (383, 157), (393, 173), (393, 193), (420, 197), (443, 213),
        (447, 230), (413, 230), (410, 253), (400, 277), (383, 293), (380, 310), (353, 300), (333, 317),
        (313, 313), (290, 350), (267, 347), (253, 357), (233, 347), (217, 360), (207, 333), (200, 313),
        (200, 273), (213, 233), (202, 213), (200, 187), (240, 180), (267, 167), (263, 140)]

# small things that stay painted, but must not be copied into painted-out boards
NO_COPY = [rect(236, 398, 272, 432), rect(228, 560, 268, 598), rect(298, 348, 346, 378)]

# painted houses off the left lattice, set into holes by the fence corner:
# outline in the photo, and y, z of the middle on the lattice
HOUSES = [
    dict(at=(0.227, 0.302),
         poly=[(126, 229), (131, 234), (153, 245), (158, 251), (158, 261), (164, 268), (164, 281),
               (155, 283), (153, 295), (138, 291), (133, 295), (128, 290), (123, 280), (120, 269),
               (115, 259), (113, 250), (115, 240), (123, 233)]),
    dict(at=(0.230, 0.433),
         poly=[(118, 381), (132, 384), (138, 389), (141, 398), (140, 409), (143, 414), (143, 423),
               (139, 428), (134, 439), (123, 436), (118, 430), (115, 419), (110, 413), (106, 403),
               (111, 396), (115, 388)]),
]
HOUSE_X = -0.797            # just proud of the front slats
HOUSE_SIZE = 0.0008         # width seen by the camera per painted pixel, per metre of depth

UPPER_GAPS = [120, 205, 295, 382, 470, 555, 641, 729, 816, 906, 993, 1081, 1167, 1253, 1340, 1427, 1470]
LOWER_GAPS = [120, 204, 301, 398, 496, 593, 692, 790, 887, 986, 1078, 1175, 1274, 1369, 1465]


def join_v(u):
    return float(np.interp(u, [130, 380, 640, 800, 1000, 1200, 1450],
                           [563, 564, 567, 572, 575, 576, 576]))


# ---------------------------------------------------------------- textures
def load_photo():
    img = bpy.data.images.load(PHOTO, check_existing=True)
    a = np.empty(IW * IH * 4, np.float32)
    img.pixels.foreach_get(a)
    return img, a.reshape(IH, IW, 4)[::-1].copy()


def save_tex(name, arr):
    h, w = arr.shape[:2]
    if arr.shape[2] == 3:
        arr = np.dstack([arr, np.ones((h, w), np.float32)])
    full = BASE + name
    old = bpy.data.images.get(full)
    if old:
        bpy.data.images.remove(old)
    img = bpy.data.images.new(full, w, h, alpha=True)
    img.pixels.foreach_set(np.ascontiguousarray(arr[::-1], np.float32).ravel())
    path = os.path.join(TEXDIR, name + ".png")
    img.filepath_raw = path
    img.file_format = "PNG"
    img.save()
    img.source = "FILE"
    img.filepath = bpy.path.relpath(path)
    img.reload()
    return img


def extend(photo):
    cols = np.arange(EU0, EU1)
    rows = np.arange(EV0, EV1)
    cols = np.where(cols >= IW, 2 * IW - 1 - cols, cols)
    rows = np.where(rows >= IH, 2 * IH - 1 - rows, rows)
    return photo[np.ix_(rows, cols)][..., :3].copy()


def pingpong(i, n):
    i %= max(2 * n - 2, 1)
    return i if i < n else 2 * n - 2 - i


def floor_texture(photo):
    """Photo of the boards with clutter and grass painted out along the grain."""
    base = extend(photo)
    mask = np.zeros(base.shape[:2], bool)
    for poly in FLOOR_CLUTTER + [g["poly"] for g in GRASS.values()]:
        mask |= raster(poly)
    # grow the mask to swallow fringes and cast edges
    for _ in range(9):
        mask |= np.roll(mask, 1, 0) | np.roll(mask, -1, 0) | np.roll(mask, 1, 1) | np.roll(mask, -1, 1)
    avoid = mask.copy()
    for poly in NO_COPY:
        avoid |= raster(poly)
    out = base.copy()
    H, W = mask.shape
    for lo_row in (False, True):
        gaps = LOWER_GAPS if lo_row else UPPER_GAPS
        for x in range(W):
            u = x + EU0
            j = int(join_v(u)) - EV0
            r0, r1 = (j + 3, H) if lo_row else (0, j - 3)
            need = np.nonzero(mask[r0:r1, x])[0] + r0
            if not len(need):
                continue

            def donors(col):
                return np.nonzero(~avoid[r0:r1, col])[0] + r0

            for run in np.split(need, np.nonzero(np.diff(need) > 1)[0] + 1):
                a, b = run[0], run[-1] + 1
                clear_up = clear_down = 0          # open grain either side of the run
                while a - 1 - clear_up >= r0 and not avoid[a - 1 - clear_up, x]:
                    clear_up += 1
                while b + clear_down < r1 and not avoid[b + clear_down, x]:
                    clear_down += 1
                sides = []
                if clear_up >= 24:
                    sides.append((base[[a - 1 - pingpong(r - a, clear_up) for r in run], x], True))
                if clear_down >= 24:
                    sides.append((base[[b + pingpong(b - 1 - r, clear_down) for r in run], x], False))
                if len(sides) == 2:
                    t = np.linspace(0, 1, len(run))[:, None]
                    t = t * t * (3 - 2 * t)
                    out[run, x] = sides[0][0] * (1 - t) + sides[1][0] * t
                elif sides:
                    out[run, x] = sides[0][0]
                else:
                    # borrow the same spot across another board
                    src_x, good = x, donors(x)
                    i = max(k for k in range(len(gaps) - 1) if gaps[k] <= max(u, gaps[0]))
                    frac = (u - gaps[i]) / (gaps[i + 1] - gaps[i])
                    order = sorted(range(1, len(gaps) - 2), key=lambda k: (abs(k - i) < 2, abs(k - i)))
                    for k in order:
                        c = int(gaps[k] + frac * (gaps[k + 1] - gaps[k])) - EU0
                        if 0 <= c < W and len(donors(c)) >= 150:
                            src_x, good = c, donors(c)
                            break
                    if len(good):
                        out[run, x] = base[[good[pingpong(r - a, len(good))] for r in run], src_x]
    return np.clip(out, 0, 1).astype(np.float32)


def grass_texture(photo):
    base = extend(photo)
    H, W = base.shape[:2]
    grass = np.zeros((H, W), bool)
    for g in GRASS.values():
        grass |= raster(g["poly"])
    clutter = np.zeros((H, W), bool)
    for poly in GRASS_CLUTTER:
        clutter |= raster(poly)
    good = grass & ~clutter
    todo = clutter.copy()
    out = base.copy()
    for poly in GRASS_CLUTTER:
        m = raster(poly) & todo
        ys, xs = np.nonzero(m)
        if not len(ys):
            continue
        u0, v0, u1, v1 = bbox(poly)
        w, h = int(u1 - u0) + 4, int(v1 - v0) + 4
        shifts = [(dx * k, dy * k) for k in (1.0, 1.4, 2.0)
                  for dx, dy in ((-w, 0), (0, h), (w, 0), (0, -h), (-w, h), (w, h))]
        left = np.ones(len(ys), bool)
        for dx, dy in shifts:
            sx, sy = np.clip(xs + int(dx), 0, W - 1), np.clip(ys + int(dy), 0, H - 1)
            ok = left & good[sy, sx]
            out[ys[ok], xs[ok]] = base[sy[ok], sx[ok]]
            left &= ~ok
        todo &= ~m
    # board pixels showing just inside a mat edge are fine: blades cover them
    return out


def nest_texture(photo):
    """The painted nest, cut out: boards showing round its edge are transparent."""
    box = [int(x) for x in bbox(NEST)]
    u0, v0, u1, v1 = box
    rgb = photo[v0:v1, u0:u1, :3]
    shape = raster(NEST, box)
    core = shape.copy()
    for _ in range(9):
        core &= np.roll(core, 1, 0) & np.roll(core, -1, 0) & np.roll(core, 1, 1) & np.roll(core, -1, 1)
    twig = rgb[..., 0] > rgb[..., 1] * 1.32
    alpha = (core | (shape & twig)).astype(np.float32)
    return np.dstack([rgb, alpha]).astype(np.float32)


def strip(photo, p0, p1, width, length_px=512, height_px=64):
    """Rectified patch along p0 -> p1: grain runs along the texture's u."""
    p0, p1 = np.array(p0, float), np.array(p1, float)
    d = p1 - p0
    n = np.array((-d[1], d[0])) / np.linalg.norm(d)
    t = np.linspace(0, 1, length_px)[None, :, None]
    q = np.linspace(-0.5, 0.5, height_px)[:, None, None]
    pts = p0 + t * d + q * width * n
    x = np.clip(pts[..., 0], 0, IW - 1.001)
    y = np.clip(pts[..., 1], 0, IH - 1.001)
    xi, yi = x.astype(int), y.astype(int)
    fx, fy = (x - xi)[..., None], (y - yi)[..., None]
    c = photo[..., :3]
    return ((c[yi, xi] * (1 - fx) + c[yi, xi + 1] * fx) * (1 - fy)
            + (c[yi + 1, xi] * (1 - fx) + c[yi + 1, xi + 1] * fx) * fy).astype(np.float32)


def value_noise(rs, w, h, cell_x, cell_y):
    gx, gy = w // cell_x + 2, h // cell_y + 2
    g = rs.random((gy, gx))
    x = np.arange(w) / cell_x
    y = np.arange(h) / cell_y
    xi, yi = x.astype(int), y.astype(int)
    fx, fy = x - xi, (y - yi)[:, None]
    top = g[np.ix_(yi, xi)] * (1 - fx) + g[np.ix_(yi, xi + 1)] * fx
    bot = g[np.ix_(yi + 1, xi)] * (1 - fx) + g[np.ix_(yi + 1, xi + 1)] * fx
    return top * (1 - fy) + bot * fy


def noise_tex(rs, stops, w=256, h=256, cells=((48, 48), (12, 12), (3, 3))):
    n = sum(value_noise(rs, w, h, cx, cy) * k for (cx, cy), k in zip(cells, (0.5, 0.3, 0.2)))
    n = (n - n.min()) / (n.max() - n.min())
    xs = np.linspace(0, 1, len(stops))
    cols = np.array(stops) / 255.0
    return np.dstack([np.interp(n, xs, cols[:, i]) for i in range(3)]).astype(np.float32)


def make_textures(photo, seed):
    os.makedirs(TEXDIR, exist_ok=True)
    rs = np.random.default_rng(seed)
    t = {}
    t["floor"] = save_tex("floor", floor_texture(photo))
    t["grass"] = save_tex("grass", grass_texture(photo))
    t["rail"] = save_tex("rail", strip(photo, (560, 103), (1090, 103), 27))
    t["rail_left"] = save_tex("rail_left", strip(photo, (176, 520), (166, 762), 24, 384))
    t["slat_left"] = save_tex("slat_left", strip(photo, (22, 432), (92, 583), 20, 384))
    t["slat_back"] = save_tex("slat_back", strip(photo, (806, 66), (904, 31), 15, 384) * np.float32(0.74))
    t["post"] = save_tex("post", strip(photo, (55, 30), (225, 150), 34, 384))
    t["board_side"] = save_tex("board_side", strip(photo, (345, 760), (348, 580), 70, 384))
    fine = ((24, 24), (6, 6), (2, 2))
    t["russet"] = save_tex("russet", noise_tex(rs, [(40, 18, 10), (96, 44, 24), (134, 68, 38), (182, 114, 74)], cells=fine))
    t["nest"] = save_tex("nest", nest_texture(photo))
    t["stick"] = save_tex("stick", noise_tex(rs, [(66, 52, 40), (126, 104, 80), (180, 158, 128), (224, 208, 180)],
                                              cells=((96, 12), (32, 4), (12, 2))))
    t["rope"] = save_tex("rope", noise_tex(rs, [(86, 78, 62), (142, 132, 110), (190, 182, 162), (232, 226, 210)],
                                            cells=((8, 16), (3, 8), (2, 2))))
    t["bark"] = save_tex("bark", noise_tex(rs, [(40, 26, 20), (92, 60, 44), (128, 90, 66), (168, 140, 112)],
                                            cells=((96, 16), (24, 6), (6, 2))))
    t["soil"] = save_tex("soil", noise_tex(rs, [(4, 4, 3), (14, 11, 7), (30, 24, 14), (52, 40, 24)]))
    t["ladder"] = save_tex("ladder", noise_tex(rs, [(82, 54, 30), (136, 99, 60), (180, 142, 94), (216, 184, 132)],
                                                cells=((96, 12), (32, 4), (12, 2))))
    t["turf_edge"] = save_tex("turf_edge", noise_tex(rs, [(6, 8, 5), (16, 22, 12), (30, 44, 20), (50, 72, 30)],
                                                      cells=((16, 16), (4, 4), (2, 2))))
    return t


# ---------------------------------------------------------------- materials
def material(name, image, rough=0.85, metal=0.0, glow=0.0, repeat=True, alpha=False):
    full = BASE + name
    m = bpy.data.materials.get(full) or bpy.data.materials.new(full)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (320, 0)
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    tx = nt.nodes.new("ShaderNodeTexImage")
    tx.location = (-340, 0)
    tx.image = image
    tx.extension = "MIRROR" if repeat else "EXTEND"
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Specular IOR Level"].default_value = 0.0
    nt.links.new(tx.outputs["Color"], b.inputs["Base Color"])
    if alpha:
        nt.links.new(tx.outputs["Alpha"], b.inputs["Alpha"])
    if glow:
        nt.links.new(tx.outputs["Color"], b.inputs["Emission Color"])
        b.inputs["Emission Strength"].default_value = glow
    nt.links.new(b.outputs["BSDF"], out.inputs["Surface"])
    nt.nodes.active = tx
    return m


# ---------------------------------------------------------------- mesh building
class Mesh:
    def __init__(self):
        self.v, self.f, self.uv, self.mi, self.mats = [], [], [], [], []

    def slot(self, mat):
        if mat not in self.mats:
            self.mats.append(mat)
        return self.mats.index(mat)

    def face(self, pts, uvs, mat):
        n = len(self.v)
        self.v += [tuple(p) for p in pts]
        self.f.append(list(range(n, n + len(pts))))
        self.uv += uvs
        self.mi.append(self.slot(mat))

    def obj(self, name, coll, root, smooth=False, bevel=0.0, centre=False):
        """`centre` puts the object's origin under its middle, for moving by hand.

        "all" centres it in height too, for things off the floor.
        """
        me = bpy.data.meshes.new(BASE + name)
        at = Vector((0, 0, 0))
        if centre:
            lo = [min(p[i] for p in self.v) for i in range(3)]
            hi = [max(p[i] for p in self.v) for i in range(3)]
            at = Vector([(a + b) / 2 for a, b in zip(lo, hi)])
            if centre != "all":
                at.z = 0
        me.from_pydata([tuple(Vector(p) - at) for p in self.v], [], self.f)
        lay = me.uv_layers.new(name="UVMap")
        lay.uv.foreach_set("vector", np.array(self.uv, np.float32).ravel())
        for m in self.mats:
            me.materials.append(m)
        me.polygons.foreach_set("material_index", np.array(self.mi, np.int32))
        # weld so solids are closed and bevel cleanly
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        for f in bm.faces:
            f.smooth = smooth
        bm.to_mesh(me)
        bm.free()
        me.update()
        ob = bpy.data.objects.new(BASE + name, me)
        coll.objects.link(ob)
        ob.parent = root
        ob.location = at
        if bevel:
            mod = ob.modifiers.new("Bevel", "BEVEL")
            mod.width = bevel
            mod.segments = 2
            mod.limit_method = "ANGLE"
        return ob


def prism(m, poly, z0, z1, top_mat, side_mat, uvf, tile=0.25):
    """Photo polygon extruded between two heights; top takes the projected image."""
    area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(poly, poly[1:] + poly[:1]))
    if area > 0:              # image v points down, so flip to face up in world
        poly = poly[::-1]
    top = [P(u, v, z1) for u, v in poly]
    bot = [Vector((p.x, p.y, z0)) for p in top]
    m.face(top, [uvf(u, v) for u, v in poly], top_mat)
    m.face(bot[::-1], [(p.x / tile, p.y / tile) for p in bot[::-1]], side_mat)
    run = 0.0
    for i in range(len(poly)):
        j = (i + 1) % len(poly)
        d = (top[j] - top[i]).length
        h = (z1 - z0) / tile * 4
        m.face([top[i], bot[i], bot[j], top[j]],
               [(run / tile, h), (run / tile, 0), ((run + d) / tile, 0), ((run + d) / tile, h)], side_mat)
        run += d


def bar(m, a, b, width, thick, normal, mat, tile=0.5, shift=0.0):
    """Rectangular timber from a to b; `thick` is measured along `normal`."""
    a, b = Vector(a), Vector(b)
    d = (b - a).normalized()
    n = Vector(normal)
    n = (n - d * n.dot(d)).normalized()
    w = d.cross(n).normalized()
    ring = [w * width / 2 + n * thick / 2, -w * width / 2 + n * thick / 2,
            -w * width / 2 - n * thick / 2, w * width / 2 - n * thick / 2]
    L = (b - a).length
    u0, u1 = shift, shift + L / tile
    for i in range(4):
        p, q = ring[i], ring[(i + 1) % 4]
        m.face([a + p, a + q, b + q, b + p], [(u0, 1), (u0, 0), (u1, 0), (u1, 1)], mat)
    cap = [(0, 0), (0.06, 0), (0.06, 1), (0, 1)]
    m.face([a + p for p in ring][::-1], cap, mat)
    m.face([b + p for p in ring], cap, mat)


def tube(m, pts, radius, mat, sides=6, taper=1.0, tile=0.1, uvf=None):
    pts = [Vector(p) for p in pts]
    rings, run, us = [], 0.0, []
    side = None
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        if side is None:
            side = d.orthogonal().normalized()
        side = (side - d * side.dot(d)).normalized()
        up = d.cross(side)
        r = radius * (1 + (taper - 1) * i / max(len(pts) - 1, 1))
        rings.append([p + (side * math.cos(a) + up * math.sin(a)) * r
                      for a in (math.tau * k / sides for k in range(sides))])
        if i:
            run += (p - pts[i - 1]).length
        us.append(run / tile)
    def face(quad, uvs):
        m.face(quad, [uvf(*to_photo(q)) for q in quad] if uvf else uvs, mat)

    for i in range(len(pts) - 1):
        for k in range(sides):
            j = (k + 1) % sides
            face([rings[i][k], rings[i][j], rings[i + 1][j], rings[i + 1][k]],
                 [(us[i], k / sides), (us[i], (k + 1) / sides),
                  (us[i + 1], (k + 1) / sides), (us[i + 1], k / sides)])
    for ring, flip in ((rings[0], True), (rings[-1], False)):
        r = ring[::-1] if flip else ring
        face(r, [(0.5 + 0.4 * math.cos(math.tau * k / sides), 0.5 + 0.4 * math.sin(math.tau * k / sides))
                 for k in range(sides)])


def smooth_path(pts, n=4):
    """Catmull-Rom through 3D points."""
    pts = [Vector(p) for p in pts]
    out = []
    for i in range(len(pts) - 1):
        p0, p1, p2, p3 = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, len(pts) - 1)]
        for k in range(n):
            t = k / n
            out.append(0.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                              + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    out.append(pts[-1])
    return out


def ball(m, centre_uv, z, ru, rv, rz, mat, uvf, seg=16, rings=9):
    cu, cv = centre_uv
    c = P(cu, cv, z)

    def vert(i, k):
        th = math.pi * i / rings
        ph = math.tau * k / seg
        du, dv = math.sin(th) * math.cos(ph) * ru, math.sin(th) * math.sin(ph) * rv
        p = c + Vector((px(du, z), -px(dv, z), -math.cos(th) * rz))
        return p, uvf(cu + du * 0.95, cv + dv * 0.95)

    for i in range(rings):
        for k in range(seg):
            q = [vert(i, k), vert(i, k + 1), vert(i + 1, k + 1), vert(i + 1, k)]
            if i == 0:
                q = [q[0], q[2], q[3]]
            elif i == rings - 1:
                q = q[:3]
            m.face([a for a, _ in q][::-1], [b for _, b in q][::-1], mat)


def leaf(m, outline, z, curl, mat, uvf, rng):
    """Curled leaf from a photo outline."""
    area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(outline, outline[1:] + outline[:1]))
    if area > 0:
        outline = outline[::-1]
    cu = sum(p[0] for p in outline) / len(outline)
    cv = sum(p[1] for p in outline) / len(outline)
    mid, rim = [], []
    for u, v in outline:
        zr = z + curl * rng.uniform(0.3, 1.0)
        rim.append((P(u, v, zr), uvf(u, v)))
        mu, mv = (u + cu) / 2, (v + cv) / 2
        mid.append((P(mu, mv, z + curl * 0.2), uvf(mu, mv)))
    ctr = (P(cu, cv, z), uvf(cu, cv))
    n = len(outline)
    for i in range(n):
        j = (i + 1) % n
        for q in ([ctr, mid[i], mid[j]], [mid[i], rim[i], rim[j], mid[j]]):
            m.face([a for a, _ in q], [b for _, b in q], mat)


def oval(cu, cv, length, width, ang, rng, n=12, jag=0.08):
    a = math.radians(ang)
    out = []
    for i in range(n):
        t = math.tau * i / n
        r = 1 + rng.uniform(-jag, jag)
        x = math.cos(t) * length / 2 * r
        y = math.sin(t) * width / 2 * r * (1 - 0.25 * abs(math.cos(t)) ** 3)
        out.append((cu + x * math.cos(a) - y * math.sin(a), cv + x * math.sin(a) + y * math.cos(a)))
    return out


# ---------------------------------------------------------------- scene parts
def build_floor(coll, root, mats):
    rng = random.Random(root["seed"] + 1)
    for row, gaps in (("Upper", UPPER_GAPS), ("Lower", LOWER_GAPS)):
        for i, (g0, g1) in enumerate(zip(gaps, gaps[1:])):
            l, r = max(g0 + 2.2, FLOOR_LEFT), g1 - 2.2
            if row == "Upper":
                poly = [(l + 1, 96), (r + 1, 96), (r, join_v(r) - 1.5), (l, join_v(l) - 1.5)]
            else:
                poly = [(l, join_v(l) + 2.5), (r, join_v(r) + 2.5), (r - 1, 802), (l - 1, 802)]
            m = Mesh()
            z = rng.uniform(-0.0012, 0.0006)
            prism(m, poly, z - 0.028, z, mats["floor"], mats["board_side"], uv_ext)
            m.obj(f"Board_{row}_{i:02d}", coll, root, bevel=0.0018)
    m = Mesh()
    prism(m, rect(FLOOR_LEFT, 100, 1520, 860), -0.075, -0.06, mats["soil"], mats["soil"],
          lambda u, v: (u / 300, v / 300))
    m.obj("UnderDeck", coll, root)
    m = Mesh()
    prism(m, [(997, 114), (1022, 114), (1028, 385), (999, 380)], -0.001, 0.0012, mats["soil"], mats["soil"],
          lambda u, v: (u / 120, v / 120))
    m.obj("TurfGap", coll, root)


def build_walls(coll, root, mats):
    rng = random.Random(root["seed"] + 2)

    m = Mesh()
    prism(m, rect(190, 87, 1430, 120), 0.0, 0.042, mats["rail"], mats["rail"],
          lambda u, v: ((u - 560) / 530, (119 - v) / 31))
    m.obj("Rail_Back", coll, root, bevel=0.004)

    m = Mesh()
    prism(m, [(159, 150), (193, 150), (183, 800), (143, 800)], 0.0, 0.040, mats["rail_left"], mats["rail_left"],
          lambda u, v: ((v - 520) / 242, (u - 150) / 36))
    m.obj("Rail_Left", coll, root, bevel=0.004)

    # lattice slats: (x or y offset at the reference height, depth of the layer)
    def clip(p0, d, lo, hi):
        t0, t1 = -1e9, 1e9
        for p, q, a, b in zip(p0, d, lo, hi):
            r0, r1 = sorted(((a - p) / q, (b - p) / q))
            t0, t1 = max(t0, r0), min(t1, r1)
        return (t0, t1) if t1 - t0 > 0.03 else None

    m = Mesh()
    for layer, (y, x1, slope) in enumerate(((0.440, -0.336, 0.78), (0.458, -0.062, -0.78))):
        for k in range(-8, 12):
            p0, d = (x1 + k * 0.213, 0.125), (slope, 1.0)
            c = clip(p0, d, (-0.775, 0.036), (1.17, 0.62))
            if c:
                a, b = [(p0[0] + d[0] * t, y, p0[1] + d[1] * t) for t in c]
                bar(m, a, b, 0.052, 0.014, (0, -1, 0), mats["slat_back"], shift=rng.random())
    m.obj("Lattice_Back", coll, root, bevel=0.0015)

    m = Mesh()
    for layer, (x, y1, slope) in enumerate(((-0.812, -0.035, 0.78), (-0.832, 0.035, -0.78))):
        for k in range(-9, 8):
            p0, d = (y1 + k * 0.205, 0.30), (1.0, slope)
            c = clip(p0, d, (-0.80, 0.036), (0.405, 0.62))
            if c:
                a, b = [(x, p0[0] + d[0] * t, p0[1] + d[1] * t) for t in c]
                bar(m, a, b, 0.064, 0.016, (1, 0, 0), mats["slat_left"], shift=rng.random())
    m.obj("Lattice_Left", coll, root, bevel=0.0015)

    m = Mesh()
    bar(m, (-0.80, 0.455, 0.635), (1.18, 0.455, 0.635), 0.04, 0.05, (0, -1, 0), mats["rail"])
    m.obj("Rail_BackTop", coll, root, bevel=0.003)
    m = Mesh()
    bar(m, (-0.822, -0.82, 0.635), (-0.822, 0.46, 0.635), 0.04, 0.05, (1, 0, 0), mats["rail_left"])
    m.obj("Rail_LeftTop", coll, root, bevel=0.003)

    m = Mesh()
    bar(m, P(238, 151, 0.0), P(-26, -4, 0.56), 0.105, 0.075, (0.6, -0.8, 0), mats["post"], shift=0.1)
    m.obj("Post_Corner", coll, root, bevel=0.006)
    m = Mesh()
    bar(m, P(254, 112, 0.03), P(100, -22, 0.50), 0.056, 0.035, (0.2, -1, 0), mats["post"], shift=0.45)
    m.obj("Post_CornerBrace", coll, root, bevel=0.004)
    m = Mesh()
    bar(m, P(190, 187, 0.04), P(-18, 52, 0.55), 0.032, 0.032, (1, 0, 0), mats["post"], shift=0.7)
    m.obj("Post_Left", coll, root, bevel=0.004)


def build_grass(coll, root, mats):
    for idx, (key, g) in enumerate(GRASS.items()):
        rng = random.Random(root["seed"] * 100 + idx)
        poly, h = g["poly"], g["h"]
        m = Mesh()
        prism(m, poly, 0.0005, h * 0.45, mats["grass"], mats["turf_edge"], uv_ext, tile=0.06)
        u0, v0, u1, v1 = bbox(poly)
        area = abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(poly, poly[1:] + poly[:1]))) / 2
        want, done = int(area / 9), 0
        while done < want:
            u, v = rng.uniform(u0, u1), rng.uniform(v0, v1)
            if not inside(poly, u, v):
                continue
            done += 1
            ang = g["lean"] + rng.gauss(0, 0.75)
            L, w = rng.uniform(7, 15), rng.uniform(1.2, 2.1)
            z0 = h * 0.4
            zt = h * rng.uniform(0.6, 1.35)
            du, dv = math.cos(ang), math.sin(ang)
            spec = [(-dv * w, du * w, z0), (dv * w, -du * w, z0),
                    (du * L * 0.55 - dv * w * 0.7, dv * L * 0.55 + du * w * 0.7, zt),
                    (du * L * 0.55 + dv * w * 0.7, dv * L * 0.55 - du * w * 0.7, zt),
                    (du * L, dv * L, zt * rng.uniform(0.75, 1.1))]
            pts, uvs = [], []
            for a, b, z in spec:
                q = (u + a, v + b)
                pts.append(P(q[0], q[1], z))
                uvs.append(uv_ext(*(q if inside(poly, *q) else (u, v))))
            for f in ((0, 1, 3, 2), (2, 3, 4)):
                m.face([pts[i] for i in f], [uvs[i] for i in f], mats["grass"])
        m.obj(f"Turf_{key}", coll, root)


def build_twigs(coll, root, mats):
    rng = random.Random(root["seed"] + 3)
    u0, v0, u1, v1 = bbox(NEST)
    m = Mesh()
    area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(NEST, NEST[1:] + NEST[:1]))
    outline = NEST[::-1] if area > 0 else NEST
    m.face([P(u, v, 0.006) for u, v in outline],
           [((u - u0) / (u1 - u0), 1 - (v - v0) / (v1 - v0)) for u, v in outline], mats["nest"])
    n = 0
    while n < 80:
        u, v = rng.uniform(u0, u1), rng.uniform(v0, v1)
        if not inside(NEST, u, v):
            continue
        n += 1
        ang = rng.uniform(0, math.tau)
        z = rng.uniform(0.009, 0.032) * (1 - 0.6 * min(1, math.hypot(u - 295, v - 235) / 140))
        path = [P(u, v, z)]
        for _ in range(rng.randint(3, 6)):
            ang += rng.gauss(0, 0.3)
            nu, nv = u + math.cos(ang) * 11, v + math.sin(ang) * 11
            if not inside(NEST, nu, nv):
                break
            u, v = nu, nv
            z = max(0.008, z + rng.gauss(0, 0.002))
            path.append(P(u, v, z))
        if len(path) > 2:
            tube(m, smooth_path(path, 3), px(rng.uniform(1.4, 2.3)), mats["photo"], sides=5,
                 taper=0.55, uvf=uv_photo)
    m.obj("TwigNest", coll, root, centre=True)

    m = Mesh()
    long = [(372, 238, .02), (410, 229, .024), (440, 228, .018), (466, 232, .012), (490, 239, .008),
            (508, 249, .004)]
    tube(m, smooth_path([P(*p) for p in long]), px(2.8), mats["photo"], taper=0.45, uvf=uv_photo)
    tube(m, smooth_path([P(*p) for p in ((858, 386, .004), (874, 396, .005), (881, 405, .004), (887, 414, .003))]),
         px(2.0), mats["russet"], taper=0.5)
    m.obj("Twigs_Loose", coll, root, centre=True)

    m = Mesh()
    for off, r in ((0, 4.2), (6, 3.0), (-5, 2.4)):
        pts = [(1204 + off, 384 + off * 0.3, .028), (1226, 381 + off * 0.5, .036), (1252, 386 - off * 0.4, .034),
               (1272, 383 + off * 0.2, .036), (1295 - off, 381 - off * 0.3, .028)]
        tube(m, smooth_path([P(*p) for p in pts]), px(r), mats["bark"], taper=0.7)
    pts = [(1079, 574, .003), (1096, 577, .004), (1118, 571, .005), (1140, 574, .004)]
    tube(m, smooth_path([P(*p) for p in pts]), px(2.0), mats["bark"], taper=0.5)
    m.obj("Sticks", coll, root, smooth=True, centre=True)


def build_leaves(coll, root, mats):
    rng = random.Random(root["seed"] + 4)
    uvp = uv_photo
    mat = mats["photo"]

    def q2(pts):
        return [(x / 2 + 688, y / 2) for x, y in pts]

    m = Mesh()
    leaf(m, q2([(1140, 270), (1170, 215), (1200, 203), (1226, 216), (1214, 232), (1240, 258), (1292, 254),
                (1274, 276), (1290, 300), (1262, 306), (1258, 338), (1226, 320), (1196, 296), (1170, 305)]),
         0.055, 0.014, mat, uvp, rng)
    leaf(m, q2([(1026, 262), (1078, 240), (1150, 214), (1182, 218), (1140, 255), (1100, 270), (1080, 300),
                (1076, 335), (1046, 332), (1030, 312), (1048, 290)]), 0.040, 0.012, mat, uvp, rng)
    leaf(m, q2([(1090, 302), (1118, 282), (1142, 268), (1150, 290), (1124, 312), (1100, 326)]),
         0.034, 0.008, mat, uvp, rng)
    m.obj("Leaves_BackRight", coll, root, centre=True)

    m = Mesh()
    ball(m, (1275, 162), 0.034, 15, 9, 0.008, mats["photo"], uvp)
    m.obj("Pebble_BackRight", coll, root, smooth=True, centre=True)

    # (u, v, length, width, angle, height)
    groups = {
        "Leaves_Pile": [(1121, 505, 34, 17, 50, .006), (1130, 492, 30, 14, 20, .010),
                        (1121, 520, 22, 16, 0, .016), (1138, 517, 26, 18, 35, .022),
                        (1158, 505, 38, 15, 78, .028), (1155, 525, 34, 18, 40, .034),
                        (1139, 530, 30, 20, 15, .040), (1133, 548, 46, 28, -12, .046),
                        (1159, 553, 50, 22, 82, .038), (1137, 566, 34, 24, 60, .030),
                        (1154, 580, 36, 25, 40, .024), (1130, 580, 30, 20, 130, .016),
                        (1131, 592, 40, 22, 160, .010), (1129, 478, 36, 11, 55, .004)],
        "Leaves_Nest": [(308, 177, 40, 24, -35, .040), (257, 191, 38, 26, 68, .030),
                        (366, 179, 27, 16, -10, .034), (272, 134, 30, 18, 62, .012),
                        (233, 300, 16, 9, 30, .026), (345, 258, 14, 8, -50, .022)],
        "Leaves_Gap": [(1009, 303, 26, 15, 70, .004), (1015, 332, 34, 19, -48, .007),
                       (1010, 360, 26, 14, 30, .004), (1006, 245, 14, 8, 80, .003),
                       (1012, 130, 16, 11, 20, .003)],
        "Leaves_Scatter": [(1090, 403, 48, 32, -18, .006), (907, 406, 47, 13, 82, .005),
                           (1325, 280, 46, 24, 76, .034), (1342, 266, 18, 13, 20, .036),
                           (1289, 465, 24, 16, 50, .034), (1277, 730, 36, 10, 74, .004),
                           (888, 580, 13, 8, -60, .003), (989, 398, 28, 9, 78, .003),
                           (1050, 715, 20, 5, 8, .003), (823, 520, 34, 14, 86, .008),
                           (231, 590, 12, 8, 20, .004), (730, 386, 20, 15, 40, .030),
                           (762, 216, 28, 6, 40, .034), (830, 225, 15, 9, 20, .034),
                           (592, 274, 30, 6, 4, .022), (612, 214, 18, 6, -40, .022),
                           (640, 338, 13, 12, 0, .022), (611, 386, 20, 11, 10, .022)],
    }
    for name, items in groups.items():
        m = Mesh()
        for u, v, L, w, ang, z in items:
            leaf(m, oval(u, v, L, w, ang, rng), z, 0.006, mat, uvp, rng)
        m.obj(name, coll, root, centre=True)


def build_bark(coll, root, mats):
    def stack(name, k, off, pieces):
        m = Mesh()
        for poly, z0, z1 in pieces:
            prism(m, [(x / k + off[0], y / k + off[1]) for x, y in poly], z0, z1,
                  mats["photo"], mats["bark"], uv_photo, tile=0.08)
        m.obj(name, coll, root, bevel=0.002, centre=True)

    stack("BarkStack_Left", 3, (0, 360), [
        ([(572, 296), (640, 290), (680, 300), (755, 306), (750, 332), (700, 336), (688, 360), (572, 356)], .000, .052),
        ([(580, 364), (668, 362), (700, 372), (690, 396), (582, 398)], .000, .046),
        ([(568, 396), (640, 392), (708, 394), (712, 452), (660, 458), (568, 455)], .000, .058),
        ([(565, 458), (700, 460), (716, 480), (760, 476), (764, 498), (718, 526), (640, 516), (565, 500)], .000, .050),
        ([(566, 502), (640, 516), (730, 524), (752, 540), (700, 550), (566, 542)], .000, .036),
        ([(600, 544), (700, 548), (766, 546), (762, 570), (700, 566), (690, 580), (610, 562)], .000, .022),
        ([(576, 598), (612, 588), (656, 596), (660, 612), (590, 618)], .004, .020),
        ([(572, 618), (640, 616), (662, 640), (648, 660), (575, 636)], .000, .014),
        ([(562, 652), (600, 660), (636, 690), (590, 716), (562, 700)], .000, .007),
    ])
    stack("BarkStack_Back", 2, (0, 0), [
        ([(768, 258), (830, 240), (884, 238), (902, 262), (870, 284), (790, 296), (766, 276)], .020, .042),
        ([(766, 288), (850, 276), (896, 282), (884, 302), (780, 316)], .000, .024),
        ([(898, 240), (934, 246), (946, 300), (926, 346), (904, 322), (910, 290)], .000, .036),
        ([(834, 320), (866, 316), (872, 350), (838, 352)], .000, .018),
        ([(872, 322), (900, 322), (904, 348), (874, 350)], .000, .014),
        ([(800, 316), (826, 312), (832, 338), (806, 342)], .000, .010),
    ])


def build_trinkets(coll, root, mats):
    # (name, u, v, radius u, radius v, height)
    for name, u, v, ru, rv, h in (("Spool_Back", 480, 165, 10, 12, .024),
                                  ("Coil_Nest", 257, 188, 13, 18, .044),
                                  ("Button_BackRight", 1282, 185, 12, 11, .036)):
        ring = [(u + ru * math.cos(a), v + rv * math.sin(a))
                for a in (math.tau * k / 16 for k in range(16))]
        m = Mesh()
        prism(m, ring, 0.0, h, mats["photo"], mats["bark"], uv_photo, tile=0.04)
        m.obj(name, coll, root, bevel=0.002, centre=True)


def build_lamps(coll, root, mats):
    """Amber bulbs only: their light is added in Foundry."""
    # (u, v, radius, height, where the photo shows a clean bulb)
    spots = [(213, 444, 11, .026, None), (1240, 402, 12, .040, None),
             (1107, 555, 12, .020, None), (822, 521, 13, .012, (1107, 555))]
    for i, (u, v, r, z, src) in enumerate(spots, 1):
        du, dv = (src[0] - u, src[1] - v) if src else (0, 0)
        m = Mesh()
        ball(m, (u, v), z, r, r, px(r) * 0.95, mats["lamp"], lambda a, b: uv_photo(a + du, b + dv))
        m.obj(f"Lamp_{i}", coll, root, smooth=True, centre=True)


def build_ladder(coll, root, mats, at=(690, 668), length=112, width=34, rungs=8):
    """One loose ladder, flat on the boards, to be placed by hand.

    Its origin is its middle and it runs along local Y.
    """
    rng = random.Random(root["seed"] + 5)
    half, side = px(length) / 2, px(width) / 2
    z = px(2.6)
    m = Mesh()
    for x in (-side, side):
        tube(m, [(x, -half, z), (x, 0, z), (x, half, z)], px(2.6), mats["ladder"], sides=8, tile=0.05)
    for i in range(rungs):
        y = half - 2 * half * (i + 0.7) / (rungs + 0.4)
        y += rng.uniform(-1, 1) * px(1.2)
        tube(m, [(-side * 1.18, y, z * 1.9), (side * 1.18, y, z * 1.9)], px(2.1), mats["ladder"],
             sides=7, tile=0.05)
    ob = m.obj("Ladder", coll, root)
    ob.location = P(at[0], at[1], 0.0015)
    return ob


def cutout(photo, poly, scale=6, pad=2):
    """A photo polygon as a picture of its own, transparent outside, soft at the edge."""
    u0, v0, u1, v1 = bbox(poly)
    box = (u0 - pad, v0 - pad, u1 + pad, v1 + pad)
    w, h = (box[2] - box[0]) * scale, (box[3] - box[1]) * scale
    x = box[0] + (np.arange(w) + 0.5) / scale - 0.5
    y = box[1] + (np.arange(h) + 0.5) / scale - 0.5
    xi, yi = x.astype(int), y.astype(int)
    fx, fy = (x - xi)[None, :, None], (y - yi)[:, None, None]
    c = photo[..., :3]
    top = c[np.ix_(yi, xi)] * (1 - fx) + c[np.ix_(yi, xi + 1)] * fx
    bottom = c[np.ix_(yi + 1, xi)] * (1 - fx) + c[np.ix_(yi + 1, xi + 1)] * fx
    rgb = top * (1 - fy) + bottom * fy
    big = [((u - box[0]) * scale, (v - box[1]) * scale) for u, v in poly]
    alpha = raster(big, (0, 0, w, h)).astype(np.float32)
    for axis in (0, 1):
        alpha = sum(np.roll(alpha, d, axis) for d in range(-4, 5)) / 9
    return np.dstack([rgb, alpha]).astype(np.float32), box


def build_houses(coll, root, photo, grid=8):
    """Houses cut from the photo, each a flat picture on the left lattice.

    From the camera each shows its painted shape.
    """
    ex, ey, ez = bpy.data.objects[BASE + "Camera"].location
    made = []
    for n, house in enumerate(HOUSES, 1):
        pixels, box = cutout(photo, house["poly"])
        mat = material(f"house_{n}", save_tex(f"house_{n}", pixels), glow=0.15, repeat=False, alpha=True)
        y, z = house["at"]
        nx0, ny0 = (HOUSE_X - ex) / (ez - z), (y - ey) / (ez - z)

        def corner(i, k):
            s, t = i / grid, k / grid                       # across and down the picture
            nx = nx0 + (s - 0.5) * (box[2] - box[0]) * HOUSE_SIZE
            ny = ny0 - (t - 0.5) * (box[3] - box[1]) * HOUSE_SIZE
            h = (HOUSE_X - ex) / nx
            return Vector((HOUSE_X, ey + ny * h, ez - h)), (s, 1 - t)

        m = Mesh()
        for i in range(grid):
            for k in range(grid):
                quad = [corner(i, k), corner(i, k + 1), corner(i + 1, k + 1), corner(i + 1, k)]
                m.face([a for a, _ in quad], [b for _, b in quad], mat)
        made.append(m.obj(f"House_{n}", coll, root, centre="all"))
    return made


def add_houses():
    """Adds or replaces the houses, leaving everything else as it stands."""
    coll = bpy.data.collections["Deck_Props"]
    root = bpy.data.objects[BASE + "Root"]
    for o in list(coll.objects):
        if o.name.startswith(BASE + "House_"):
            mesh = o.data
            bpy.data.objects.remove(o)
            bpy.data.meshes.remove(mesh)
    os.makedirs(TEXDIR, exist_ok=True)
    return [o.name for o in build_houses(coll, root, load_photo()[1])]


def build_reference(coll, root, photo_img):
    z = -0.09
    k = (CAMH - z) / CAMH
    ref = bpy.data.objects.new("UF_Deck_BaseImage", None)
    ref.empty_display_type = "IMAGE"
    ref.data = photo_img
    ref.empty_display_size = IW * S * k
    ref.location = (0, 0, z)
    ref.parent = root
    ref.hide_render = True
    coll.objects.link(ref)
    ref.hide_set(True)                     # eye icon off: it would show through the lattice

    cam = bpy.data.cameras.new("UF_Deck_Camera")
    cam.sensor_width = 36
    cam.sensor_fit = "HORIZONTAL"
    cam.angle = HFOV
    cam.clip_start = 0.02
    bg = cam.background_images.new()
    bg.image = photo_img
    bg.alpha = 0.5
    bg.display_depth = "FRONT"
    cam.show_background_images = False
    co = bpy.data.objects.new("UF_Deck_Camera", cam)
    co.location = (0, 0, CAMH)
    co.parent = root
    coll.objects.link(co)


# ---------------------------------------------------------------- build
def purge():
    """Deletes every Deck resource: render scene, objects, data, textures."""
    sc = bpy.data.scenes.get(BASE + "Render")
    if sc:
        bpy.data.scenes.remove(sc)
    top = bpy.data.collections.get("Deck")
    if top:
        colls = [top] + list(top.children_recursive)
        for c in colls:
            for o in list(c.objects):
                bpy.data.objects.remove(o)
        for c in colls[::-1]:
            bpy.data.collections.remove(c)
    d = bpy.data
    for group in (d.meshes, d.lights, d.cameras, d.materials, d.worlds, d.images):
        for item in list(group):
            if item.name.startswith(BASE):
                group.remove(item)
    for img in list(d.images):             # the photo, so a changed file loads fresh
        path = os.path.normcase(os.path.normpath(bpy.path.abspath(img.filepath)))
        if path == os.path.normcase(PHOTO):
            d.images.remove(img)
    if os.path.isdir(TEXDIR):
        for f in os.listdir(TEXDIR):
            if f.lower().endswith(".png"):
                os.remove(os.path.join(TEXDIR, f))


def build(seed=1):
    parent = bpy.data.collections["Underfoot"]
    existing = bpy.data.collections.get("Deck")
    if existing and existing.name not in parent.children:
        raise RuntimeError("A 'Deck' collection exists outside Underfoot; not touching it")
    old = bpy.data.objects.get(BASE + "Root")
    placed = (old.location.copy(), old.rotation_euler.copy(), old.scale.copy()) if old else None
    main = bpy.context.scene
    had_camera = bool(main.camera and main.camera.name == BASE + "Camera")
    purge()
    deck = bpy.data.collections.new("Deck")
    parent.children.link(deck)
    sub = {}
    for n in ("Reference", "Floor", "Walls", "Turf", "Props"):
        sub[n] = bpy.data.collections.new("Deck_" + n)
        deck.children.link(sub[n])

    root = bpy.data.objects.new("UF_Deck_Root", None)
    if placed:
        root.location, root.rotation_euler, root.scale = placed
    else:
        root.location = ORIGIN
    root.empty_display_size = 0.3
    root["seed"] = seed
    deck.objects.link(root)

    photo_img, photo = load_photo()
    photo_img.filepath = bpy.path.relpath(PHOTO)
    tex = make_textures(photo, seed)

    clamp = {"floor", "grass", "nest"}
    lift = {"grass": 0.4, "rail": 0.08, "nest": 0.2}         # makes up for contact shade
    mats = {k: material(k, v, repeat=k not in clamp, glow=lift.get(k, 0.0), alpha=k == "nest")
            for k, v in tex.items()}
    mats["photo"] = material("photo", photo_img, repeat=False)
    mats["lamp"] = material("lamp", photo_img, rough=0.5, repeat=False)

    build_reference(sub["Reference"], root, photo_img)
    build_floor(sub["Floor"], root, mats)
    build_walls(sub["Walls"], root, mats)
    build_grass(sub["Turf"], root, mats)
    build_twigs(sub["Props"], root, mats)
    build_leaves(sub["Props"], root, mats)
    build_bark(sub["Props"], root, mats)
    build_trinkets(sub["Props"], root, mats)
    build_lamps(sub["Props"], root, mats)
    build_ladder(sub["Props"], root, mats)
    build_houses(sub["Props"], root, photo)

    if had_camera:
        main.camera = bpy.data.objects[BASE + "Camera"]
    render_scene()
    bpy.context.view_layer.update()
    objs = list(deck.all_objects)
    return {
        "objects": len(objs),
        "faces": sum(len(o.data.polygons) for o in objs if o.type == "MESH"),
        "materials": len(mats),
        "textures": len(tex),
    }


# ---------------------------------------------------------------- render
def render_scene(ambient=1.0, size=(1920, 1080)):
    """The Deck alone, evenly lit on a transparent film. F12 in it gives the map.

    Made once; later calls keep whatever has been tuned by hand.
    """
    deck = bpy.data.collections["Deck"]
    sc = bpy.data.scenes.get(BASE + "Render")
    if not sc:
        sc = bpy.data.scenes.new(BASE + "Render")
        world = bpy.data.worlds.new(BASE + "RenderWorld")
        world.use_nodes = True
        bg = world.node_tree.nodes["Background"]
        bg.inputs["Color"].default_value = (1, 1, 1, 1)
        bg.inputs["Strength"].default_value = ambient     # 1.0 shows textures as painted
        sc.world = world
        r = sc.render
        r.engine = "BLENDER_EEVEE"
        r.film_transparent = True
        r.resolution_x, r.resolution_y = size
        r.image_settings.file_format = "WEBP"
        r.image_settings.color_mode = "RGBA"
        r.image_settings.quality = 92
        sc.eevee.taa_render_samples = 64
        sc.eevee.use_raytracing = True                    # soft contact shade only
        sc.eevee.use_fast_gi = True
        sc.eevee.fast_gi_method = "AMBIENT_OCCLUSION_ONLY"
        sc.eevee.fast_gi_distance = 0.012
        sc.view_settings.view_transform = "Standard"
    if deck.name not in sc.collection.children:
        sc.collection.children.link(deck)
    sc.camera = bpy.data.objects[BASE + "Camera"]
    return sc


def render_map(path):
    """Renders the Deck as it stands, hand edits included, to `path`.

    Returns width, height and the pixels in one 5 ft square at 72 to 1
    (open, question 1).
    """
    sc = render_scene()
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True, scene=sc.name)
    root = bpy.data.objects[BASE + "Root"]
    square = 5 * 0.3048 / 72                     # real metres per square
    squares = IW * S * root.scale.x / square
    w, h = sc.render.resolution_x, sc.render.resolution_y
    return w, h, w / squares


def preview(path, eye=None, look=(0, 0, 0), lens=None, res=(IW, IH)):
    """Flat textured render in a throwaway scene; leaves the main scene alone."""
    sc = bpy.data.scenes.new("UF_Deck_Preview")
    extra = None
    try:
        sc.collection.children.link(bpy.data.collections["Deck"])
        sc.render.engine = "BLENDER_WORKBENCH"
        sc.display.shading.light = "FLAT" if eye is None else "STUDIO"
        sc.display.shading.color_type = "TEXTURE"
        sc.view_settings.view_transform = "Standard"
        sc.render.resolution_x, sc.render.resolution_y = res
        sc.render.image_settings.file_format = "PNG"
        sc.render.filepath = path
        if eye is None:
            sc.camera = bpy.data.objects["UF_Deck_Camera"]
        else:
            cam = bpy.data.cameras.new("UF_tmp_cam")
            cam.lens = lens or 35
            cam.clip_start = 0.02
            extra = bpy.data.objects.new("UF_tmp_cam", cam)
            to_world = bpy.data.objects[BASE + "Root"].matrix_world
            at, target = to_world @ Vector(eye), to_world @ Vector(look)
            extra.location = at
            extra.rotation_euler = (target - at).to_track_quat("-Z", "Y").to_euler()
            sc.collection.objects.link(extra)
            sc.camera = extra
        bpy.ops.render.render(write_still=True, scene=sc.name)
    finally:
        if extra:
            cd = extra.data
            bpy.data.objects.remove(extra)
            bpy.data.cameras.remove(cd)
        bpy.data.scenes.remove(sc)
