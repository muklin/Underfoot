"""Builds the Birdhouse battlemap in Blender from docs/RawMaps/birdhouse*.

Run inside Blender:
    ns = {}; exec(open(r".../tools/blender-birdhouse-map.py", encoding="utf-8").read(), ns)
    ns["build"](seed=1)          # deletes every Birdhouse resource, then rebuilds
    ns["render_map"](path)       # renders the model as it stands

Layout comes from birdhouse3.png, the birdhouse itself from birdhouse2.png. Its
entry wall faces the garden: the front of picture 3's birdhouse, turned about
and leaned out beyond the far edge of the roof so the camera sees it. The photo,
birdhouse.jpg, is kept for reference. Coordinates are pixels of pictures 2 and 3,
with the same straight-down camera as the Deck. Rebuilding replaces the Birdhouse
collection, hand edits included, but keeps where its root sits. Does not save the
.blend.
"""
import math
import os
import random

import bpy
import numpy as np
from mathutils import Vector

ROOT = r"K:\UnityProjects\Underfoot"
RAW = os.path.join(ROOT, "docs", "RawMaps")
TEXDIR = os.path.join(ROOT, "models", "textures", "birdhouse")
BASE = "UF_Birdhouse_"
ORIGIN = (-14.0, 22.4, 0.0)
SCALE = 0.313                # the Deck root's scale, so the maps share a grid


def _load(name):
    path = os.path.join(ROOT, "tools", name)
    ns = {}
    with open(path, encoding="utf-8") as f:
        exec(compile(f.read(), path, "exec"), ns)
    return ns


lib = _load("blender-deck-map.py")           # projection, meshes, materials
lib.update(BASE=BASE, TEXDIR=TEXDIR)
paint = _load("blender-banana-map.py")       # painting out, slabs, mounds

IW, IH, S, HFOV, CAMH = (lib[k] for k in ("IW", "IH", "S", "HFOV", "CAMH"))
P, uv_photo, Mesh, prism = lib["P"], lib["uv_photo"], lib["Mesh"], lib["prism"]
rect, material, save_tex = lib["rect"], lib["material"], lib["save_tex"]
slab, mound = paint["slab"], paint["mound"]
polys_mask, paint_out, patch_fill = paint["polys_mask"], paint["paint_out"], paint["patch_fill"]


# ---------------------------------------------------------------- traced shapes
# the birdhouse of picture 3, with its braces: replaced by picture 2's surroundings
HOUSE_3 = [(525, 362), (805, 364), (815, 375), (840, 376), (906, 453), (905, 482), (868, 485), (884, 520),
           (904, 560), (934, 610), (959, 660), (992, 749), (965, 756), (930, 725), (945, 742), (878, 742),
           (878, 768), (436, 768), (436, 742), (404, 742), (378, 756), (346, 750), (372, 708), (397, 662),
           (429, 598), (444, 548), (462, 494), (453, 480), (453, 450)]
ROOF = [(469, 466), (600, 467), (837.5, 470.5), (847, 498), (882.5, 502), (900, 570), (917.5, 650),
        (935, 731), (927, 736), (875, 733), (830, 730), (650, 730), (450, 728.5), (440, 737),
        (402.5, 736), (401, 726), (420, 652), (448, 545), (458, 505)]
ROOF_Z = (466, 0.190, 737, 0.235)            # v, height at the far edge; the same at the near edge
LEDGE = [(441, 732), (872, 731), (876, 754), (700, 756), (441, 755)]
FEET = {"Foot_1": rect(441, 754, 480, 772), "Foot_2": rect(647, 754, 702, 772),
        "Foot_3": rect(832, 754, 873, 772)}

# entry wall: its quad in picture 3 and where it lies on the map; (v, left u, right u)
WALL_FROM = ((480, 470, 858), (728, 372, 968))          # by the roof, at the base
WALL_TO = ((472, 476, 834), (345, 508, 802))            # by the roof, at the base
WALL_Z = (0.188, 0.130)
PERCH = [(677, 646), (687, 643), (703, 643), (710, 652), (715, 668), (713, 700), (716, 718), (708, 729),
         (693, 732), (679, 728), (665, 716), (667, 700), (671, 665)]
PERCH_PATCH = (590, 646, 650, 722)                      # clean wood beside it

# timbers: lit face, outline at their foot, height
BEAMS = {
    "Beam_1": ([(145, -8), (180, -8), (160, 60), (135, 160), (105, 330), (80, 450), (52, 560), (22, 560),
                (50, 420), (75, 300), (110, 120)],
               [(145, -8), (232, -8), (200, 100), (150, 330), (112, 500), (62, 620), (22, 560), (50, 420),
                (75, 300), (110, 120)], 0.095),
    "Beam_2": ([(293, -8), (322, -8), (300, 150), (283, 330), (270, 500), (272, 672), (237, 668),
                (245, 500), (258, 330), (272, 150)],
               [(293, -8), (372, -8), (345, 200), (327, 420), (320, 660), (272, 674), (237, 668),
                (245, 500), (258, 330), (272, 150)], 0.105),
    "Beam_3": ([(533, -8), (566, -8), (556, 150), (546, 360), (532, 650), (497, 650), (510, 360),
                (521, 150)],
               [(533, -8), (593, -8), (580, 150), (567, 360), (554, 650), (497, 650), (510, 360),
                (521, 150)], 0.105),
    "Beam_4": ([(783, -8), (824, -8), (825, 360), (827, 650), (788, 650), (786, 360)],
               [(767, -8), (824, -8), (825, 360), (827, 650), (769, 650), (767, 360)], 0.105),
    "Beam_5": ([(1040, -8), (1073, -8), (1074, 300), (1077, 668), (1042, 655), (1041, 300)],
               [(999, -8), (1073, -8), (1074, 300), (1077, 668), (1003, 640), (1000, 300)], 0.125),
}
TIMBERS = {   # smaller wood: outline, height
    "Lattice_Post": ([(957, -8), (999, -8), (1000, 458), (976, 462), (966, 250)], 0.082),
    "Brace_Upper": ([(884, 150), (958, 76), (964, 108), (892, 184)], 0.088),
    "Brace_Lower": ([(848, 369), (972, 328), (975, 354), (852, 389)], 0.088),
    "Rail_Left": ([(188, 520), (240, 524), (240, 536), (188, 532)], 0.045),
    "Rail_Middle": ([(316, 529), (450, 532), (450, 545), (316, 541)], 0.045),
    "Rail_Right": ([(1079, 462), (1186, 468), (1186, 484), (1079, 480)], 0.045),
}
LATTICE = [(897, -8), (958, -8), (966, 250), (976, 455), (928, 452), (918, 330), (905, 200)]
PANEL = [(577, 276), (622, 242), (636, 250), (656, 440), (595, 456)]
BOARDS = [(-8, 656), (100, 645), (170, 655), (237, 668), (320, 658), (400, 655), (560, 655), (900, 655),
          (968, 640), (1012, 638), (1170, 776), (-8, 776)]
LEDGER = [(968, 640), (1012, 638), (1170, 776), (1108, 776)]

AIRCON_TOP = [(1082, 557), (1188, 549), (1240, 570), (1130, 576)]
AIRCON_FOOT = [(1082, 622), (1188, 551), (1240, 640), (1129, 643)]

# foliage lifted off the ground: height at the middle, resting height, outline
PLANTS = {
    "Vine_Left_Top": (0.030, 0.098, [(125, 45), (150, 60), (140, 110), (145, 150), (150, 200), (135, 260),
                      (140, 320), (115, 340), (95, 345), (60, 330), (50, 300), (65, 250), (58, 230),
                      (75, 190), (80, 130), (100, 100), (120, 90)]),
    "Vine_Left_Low": (0.040, 0.060, [(30, 345), (60, 350), (85, 400), (100, 450), (105, 500), (90, 560),
                      (75, 600), (60, 660), (-8, 660), (-8, 460), (20, 430), (40, 380)]),
    "Moss_Beam": (0.035, 0.045, [(225, 50), (280, 45), (284, 100), (264, 150), (264, 210), (248, 290),
                  (232, 350), (228, 430), (205, 470), (160, 465), (150, 430), (165, 380), (160, 330),
                  (170, 280), (185, 260), (180, 220), (200, 150), (205, 100)]),
    "Moss_Corner": (0.045, 0.020, [(90, 520), (130, 470), (170, 490), (215, 530), (234, 545), (234, 600),
                    (222, 645), (150, 650), (80, 640), (75, 600), (95, 560)]),
    "Moss_Low": (0.035, 0.015, [(322, 548), (345, 540), (420, 548), (445, 560), (430, 600), (400, 645),
                 (345, 655), (320, 640), (318, 580)]),
    "Ivy_Upper": (0.030, 0.108, [(272, 185), (298, 182), (312, 215), (340, 235), (325, 255), (345, 270),
                  (330, 300), (335, 330), (318, 345), (300, 320), (285, 330), (275, 355), (265, 340),
                  (268, 300), (255, 290), (262, 255), (262, 230), (278, 215)]),
    "Ivy_Lower": (0.032, 0.108, [(262, 350), (285, 345), (300, 362), (330, 360), (338, 380), (320, 400),
                  (325, 430), (318, 450), (335, 470), (320, 490), (340, 520), (330, 545), (305, 550),
                  (300, 590), (285, 640), (270, 664), (236, 660), (238, 640), (262, 615), (275, 580),
                  (262, 555), (268, 520), (250, 505), (240, 480), (250, 440), (235, 400), (232, 375),
                  (250, 372)]),
    "Pot_Plant": (0.050, 0.020, [(397, 62), (410, 90), (430, 100), (466, 110), (468, 130), (440, 140),
                  (463, 150), (455, 162), (432, 165), (468, 185), (465, 200), (450, 216), (430, 232),
                  (410, 230), (394, 212), (380, 220), (362, 215), (372, 190), (360, 170), (376, 140),
                  (366, 120), (385, 115), (386, 85)]),
    "Moss_Stones": (0.025, 0.006, [(392, 316), (430, 310), (475, 330), (470, 380), (450, 400), (445, 450),
                    (450, 520), (420, 524), (372, 522), (360, 480), (375, 450), (380, 410), (400, 370),
                    (385, 340)]),
    "Bush_Middle": (0.055, 0.012, [(600, 5), (660, -8), (740, -8), (763, 40), (764, 150), (755, 200),
                    (763, 260), (764, 340), (740, 362), (680, 362), (658, 355), (645, 300), (625, 258),
                    (610, 200), (620, 160), (590, 130), (588, 80), (600, 40)]),
    "Bush_Slim": (0.040, 0.012, [(829, 55), (870, 60), (895, 100), (870, 130), (880, 180), (900, 200),
                  (884, 250), (865, 290), (870, 330), (842, 362), (829, 340)]),
    "Bush_Big": (0.065, 0.015, [(830, 390), (880, 388), (930, 400), (955, 430), (996, 458), (998, 540),
                 (975, 600), (960, 640), (930, 645), (902, 600), (888, 520), (850, 480), (830, 462)]),
    "Right_Top": (0.055, 0.020, [(1180, -8), (1384, -8), (1384, 120), (1330, 170), (1270, 150),
                  (1230, 100), (1190, 80), (1160, 40)]),
    "Right_Branches": (0.035, 0.010, [(1080, 110), (1130, 100), (1165, 150), (1180, 200), (1150, 230),
                       (1190, 280), (1180, 330), (1130, 340), (1080, 330)]),
    "Right_Fern": (0.030, 0.008, [(1180, 160), (1250, 150), (1300, 200), (1290, 260), (1230, 270),
                   (1190, 240)]),
    "Right_Leaves": (0.040, 0.010, [(1160, 318), (1210, 310), (1240, 370), (1222, 430), (1180, 440),
                     (1150, 400), (1130, 380)]),
    "Right_Flower": (0.040, 0.012, [(1270, 260), (1384, 250), (1384, 430), (1330, 470), (1290, 420),
                     (1250, 360)]),
    "Right_Grasses": (0.045, 0.010, [(1285, 470), (1384, 460), (1384, 640), (1300, 650), (1260, 600),
                      (1270, 520)]),
    "Right_Low": (0.030, 0.034, [(1082, 648), (1150, 646), (1190, 645), (1240, 646), (1300, 640),
                  (1384, 650), (1384, 776), (1180, 776), (1120, 700), (1087, 680)]),
}


# ---------------------------------------------------------------- pictures
def load_picture(name):
    img = bpy.data.images.load(os.path.join(RAW, name), check_existing=True)
    img.name = BASE + os.path.splitext(name)[0]
    img.filepath = bpy.path.relpath(os.path.join(RAW, name))
    return img


def pixels(img):
    w, h = img.size
    a = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(a)
    return a.reshape(h, w, 4)[::-1, :, :3].copy()


def mask_of(polys, n=0):
    """Mask of picture polygons grown by n pixels, without wrapping round the frame."""
    m = np.pad(polys_mask(polys), n + 1)
    return paint["grow"](m, n)[n + 1:-n - 1, n + 1:-n - 1]


def leaves_fill(img, mask, rng, radius=34, step=20):
    """Covers masked pixels with overlapping dabs of open foliage."""
    sources = [(590, 20, 760, 345), (1085, 40, 1370, 430)]
    out = img.copy()
    out[mask] = img[20:345, 590:760].mean((0, 1)) * 0.7
    vs, us = np.nonzero(mask)
    spots = [(u, v) for v in range(vs.min(), vs.max() + step, step)
             for u in range(us.min(), us.max() + step, step)]
    rng.shuffle(spots)
    r = radius
    yy, xx = np.mgrid[-r:r, -r:r] + 0.5
    soft = np.clip((r - np.hypot(xx, yy)) / 9, 0, 1)
    for u, v in spots:
        u, v = u + rng.randint(-6, 6), v + rng.randint(-6, 6)
        u0, v0, u1, v1 = rng.choice(sources)
        a, b = rng.randint(u0 + r, u1 - r), rng.randint(v0 + r, v1 - r)
        dab = img[b - r:b + r, a - r:a + r][:, ::rng.choice((1, -1))]
        ya, yb = max(v - r, 0), min(v + r, IH)
        xa, xb = max(u - r, 0), min(u + r, IW)
        if yb <= ya or xb <= xa:
            continue
        cut = (slice(ya - v + r, yb - v + r), slice(xa - u + r, xb - u + r))
        k = (soft[cut] * mask[ya:yb, xa:xb])[..., None]
        out[ya:yb, xa:xb] = out[ya:yb, xa:xb] * (1 - k) + dab[cut] * k
    return out


def boards_fill(img, mask, vanish=(688, 150)):
    """Wall boards running toward the middle, striped like the open ones to the left."""
    vv, uu = np.nonzero(mask)
    angle = np.arctan2(uu + 0.5 - vanish[0], vv + 0.5 - vanish[1])
    n = 300
    i = (angle * 330).astype(int) % (2 * n - 2)
    i = np.where(i < n, i, 2 * n - 2 - i)
    grain = 1 + 0.05 * np.sin(np.hypot(uu - vanish[0], vv - vanish[1]) * 0.09 + i * 0.4)
    out = img.copy()
    out[vv, uu] = np.clip(img[715, 40 + i] * grain[:, None], 0, 1)
    return out


def make_textures(two, three, seed):
    """Layers for the ground, wall boards, timbers and entry wall."""
    os.makedirs(TEXDIR, exist_ok=True)
    full = np.ones((IH, IW), bool)
    t = {}

    # picture 3's layout, with picture 2 showing what its birdhouse hid
    layout = np.where(mask_of([HOUSE_3])[..., None], two, three)

    # under that: leaves behind, boards near the house wall
    hidden = mask_of([ROOF, LEDGE, *FEET.values()], 2)   # picture 2's birdhouse
    low = mask_of([rect(0, 655, IW, IH)])
    patched = leaves_fill(layout, hidden & ~low, random.Random(seed + 2))
    patched = boards_fill(patched, hidden & low)
    t["boards"] = save_tex("boards", patched)

    # timbers carry on down under the roof
    timber = mask_of([b[1] for b in BEAMS.values()])
    t["timber"] = save_tex("timber", paint_out(layout, hidden, [(timber, "y")]))

    # ground: what stands on it is painted out from either side
    lifted = [b[1] for b in BEAMS.values()] + [PANEL, AIRCON_TOP, AIRCON_FOOT,
              [AIRCON_FOOT[0], AIRCON_TOP[0], AIRCON_TOP[1], AIRCON_TOP[2], AIRCON_FOOT[2], AIRCON_FOOT[3]]]
    ground = paint_out(patched, mask_of(lifted, 3), [(full, "x")])
    t["ground"] = save_tex("ground", ground)

    wood = three.copy()
    perch = mask_of([PERCH], 3)
    wood = patch_fill(wood, perch, mask_of([rect(560, 620, 800, 740)]), PERCH_PATCH)
    t["entry"] = save_tex("entry", wood)
    return t


# ---------------------------------------------------------------- scene parts
def blurred_light(photo):
    lum = photo.mean(-1)
    for _ in range(2):
        lum = sum(np.roll(lum, d, a) for a in (0, 1) for d in (-3, -1, 0, 1, 3)) / 10
    return np.clip((lum - 0.08) / 0.45, 0, 1)


def build_ground(coll, root, mats, lum, step=6):
    """Garden floor in gentle relief, a little past the frame on every side."""
    us = np.linspace(-10, IW + 10, int((IW + 20) / step) + 1)
    vs = np.linspace(-10, IH + 10, int((IH + 20) / step) + 1)

    def vert(i, k):
        u, v = us[i], vs[k]
        L = lum[int(np.clip(v, 0, IH - 1)), int(np.clip(u, 0, IW - 1))]
        return P(u, v, 0.014 * float(L) - 0.007), uv_photo(u, v)

    m = Mesh()
    for i in range(len(us) - 1):
        for k in range(len(vs) - 1):
            q = [vert(i, k), vert(i, k + 1), vert(i + 1, k + 1), vert(i + 1, k)]
            m.face([a for a, _ in q], [b for _, b in q], mats["ground"])
    m.obj("Ground", coll, root, smooth=True, centre="all")


def build_timbers(coll, root, mats):
    for name, (top, foot, h) in BEAMS.items():
        # lit face and foot differ in corner count: face on top, skirt between the two outlines
        m = Mesh()
        raised(m, top, h, mats["timber"])
        skirt(m, foot, 0.012, h - 0.004, mats["timber"])
        m.obj(name, coll, root, bevel=0.002, centre="all")
    for name, (poly, h) in TIMBERS.items():
        m = Mesh()
        slab(m, poly, poly, h, mats["timber"], floor=h - 0.018)
        m.obj(name, coll, root, bevel=0.002, centre="all")


def clockwise(poly):
    """Order that faces up in the world, image v pointing down."""
    area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(poly, poly[1:] + poly[:1]))
    return poly[::-1] if area > 0 else poly


def raised(m, poly, z, mat):
    poly = clockwise(poly)
    m.face([P(u, v, z) for u, v in poly], [uv_photo(u, v) for u, v in poly], mat)


def skirt(m, poly, z0, z1, mat):
    """The whole painted outline just under the top, with walls down to z0."""
    poly = clockwise(poly)
    top = [P(u, v, z1) for u, v in poly]
    uvs = [uv_photo(u, v) for u, v in poly]
    m.face(top, uvs, mat)
    for i in range(len(poly)):
        j = (i + 1) % len(poly)
        low_i, low_j = P(*poly[i], z0), P(*poly[j], z0)
        m.face([top[i], low_i, low_j, top[j]], [uvs[i], uvs[i], uvs[j], uvs[j]], mat)


def build_wallwork(coll, root, mats):
    m = Mesh()
    slab(m, BOARDS, BOARDS, 0.032, mats["boards"], floor=-0.004)
    m.obj("Wall_Boards", coll, root, centre="all")
    m = Mesh()
    slab(m, LEDGER, LEDGER, 0.046, mats["boards"], floor=0.030)
    m.obj("Ledger", coll, root, bevel=0.002, centre="all")
    m = Mesh()
    slab(m, LATTICE, LATTICE, 0.060, mats["photo3"], floor=0.052)
    m.obj("Lattice", coll, root, centre="all")


def build_panel(coll, root, mats):
    """The leaning sheet: its far end rests higher than its foot."""
    m = Mesh()
    poly = clockwise(PANEL)

    def height(v):
        return 0.075 + (0.012 - 0.075) * (v - 242) / (456 - 242)

    top = [P(u, v, height(v)) for u, v in poly]
    uvs = [uv_photo(u, v) for u, v in poly]
    m.face(top, uvs, mats["layout"])
    for i in range(len(poly)):
        j = (i + 1) % len(poly)
        a = top[i] - Vector((0, 0, 0.009))
        b = top[j] - Vector((0, 0, 0.009))
        m.face([top[i], a, b, top[j]], [uvs[i], uvs[i], uvs[j], uvs[j]], mats["layout"])
    m.obj("Leaning_Sheet", coll, root, centre="all")


def build_aircon(coll, root, mats):
    m = Mesh()
    slab(m, AIRCON_TOP, AIRCON_FOOT, 0.075, mats["photo3"], floor=0.008)
    m.obj("Aircon", coll, root, bevel=0.003, centre="all")


def build_plants(coll, root, mats, lum):
    rng = random.Random(root["seed"] + 3)
    for name, (h, base, poly) in PLANTS.items():
        m = Mesh()
        mound(m, poly, h, mats["boards"], lum, base=base, ramp=18, relief=0.9, rng=rng)
        m.obj(name, coll, root, smooth=True, centre="all")


def roof_height(v):
    v0, z0, v1, z1 = ROOF_Z
    return z0 + (z1 - z0) * (v - v0) / (v1 - v0)


def wall_point(u, v, lift=0.0):
    """Where a pixel of picture 3's front wall lies on the entry wall, turned about."""
    (va, la, ra), (vb, lb, rb) = WALL_FROM
    (ta, tla, tra), (tb, tlb, trb) = WALL_TO
    t = (v - va) / (vb - va)
    left, right = la + (lb - la) * t, ra + (rb - ra) * t
    s = (u - left) / (right - left)
    tl, tr = tla + (tlb - tla) * t, tra + (trb - tra) * t
    z = WALL_Z[0] + (WALL_Z[1] - WALL_Z[0]) * t
    return P(tr - s * (tr - tl), ta + (tb - ta) * t, z + lift)


def build_birdhouse(coll, root, mats, grid=(16, 12)):
    # roof and ledge, painted as in picture 2
    m = Mesh()
    poly = clockwise(ROOF)
    top = [P(u, v, roof_height(v)) for u, v in poly]
    uvs = [uv_photo(u, v) for u, v in poly]
    m.face(top, uvs, mats["photo2"])
    under = [p - Vector((0, 0, 0.014)) for p in top]
    m.face(under[::-1], uvs[::-1], mats["dark"])
    for i in range(len(poly)):
        j = (i + 1) % len(poly)
        m.face([top[i], under[i], under[j], top[j]], [uvs[i], uvs[i], uvs[j], uvs[j]], mats["photo2"])
    m.obj("Roof", coll, root, bevel=0.002, centre="all")

    m = Mesh()
    slab(m, LEDGE, LEDGE, 0.205, mats["photo2"], floor=0.185)
    m.obj("Ledge", coll, root, bevel=0.002, centre="all")
    for name, poly in FEET.items():
        m = Mesh()
        slab(m, poly, poly, 0.170, mats["photo2"], floor=0.120)
        m.obj(name, coll, root, bevel=0.002, centre="all")

    # box under the roof: sides and back, out of the camera's sight
    (va, la, ra), (vb, lb, rb) = WALL_TO
    corners = [(la + 3, va + 4), (ra - 3, va + 4), (905, 722), (432, 722)]
    m = Mesh()
    for i, j in ((1, 2), (2, 3), (3, 0)):
        (ua, vva), (ub, vvb) = corners[i], corners[j]
        a, b = P(ua, vva, roof_height(vva) - 0.015), P(ub, vvb, roof_height(vvb) - 0.015)
        c, d = Vector((b.x, b.y, WALL_Z[1])), Vector((a.x, a.y, WALL_Z[1]))
        m.face([a, b, c, d], [uv_photo(500, 560), uv_photo(560, 560), uv_photo(560, 700), uv_photo(500, 700)],
               mats["photo3"])
    m.obj("Box_Sides", coll, root, centre="all")

    # the entry wall
    across, down = grid
    (sa, l0, r0), (sb, l1, r1) = WALL_FROM

    def corner(i, k):
        t = k / down
        v = sa + (sb - sa) * t
        left, right = l0 + (l1 - l0) * t, r0 + (r1 - r0) * t
        u = left + (right - left) * i / across
        return wall_point(u, v), uv_photo(u, v)

    m = Mesh()
    for i in range(across):
        for k in range(down):
            q = [corner(i, k), corner(i + 1, k), corner(i + 1, k + 1), corner(i, k + 1)]
            pts = [a for a, _ in q]
            if (pts[1] - pts[0]).cross(pts[2] - pts[0]).z < 0:
                q = q[::-1]
            m.face([a for a, _ in q], [b for _, b in q], mats["entry"])
    # edge of the wall's thickness, round the three open sides
    rim = [(l0, sa)] + [(l0 + (l1 - l0) * k / 6, sa + (sb - sa) * k / 6) for k in range(1, 7)]
    rim += [(r1 + (r0 - r1) * k / 6, sb + (sa - sb) * k / 6) for k in range(0, 7)]
    for a, b in zip(rim, rim[1:]):
        p, q = wall_point(*a), wall_point(*b)
        drop = Vector((0, 0, 0.012))
        m.face([p, p - drop, q - drop, q], [uv_photo(400, 700)] * 4, mats["dark"])
    m.obj("Entry_Wall", coll, root, centre="all")

    # perch under the entry hole, standing out from the wall
    poly = PERCH
    flat = [wall_point(u, v, 0.002) for u, v in poly]
    top = [wall_point(u, v, 0.006 + 0.020 * min((v - 643) / 60, 1.0)) for u, v in poly]
    uvs = [uv_photo(u, v) for u, v in poly]
    if sum(a.x * b.y - b.x * a.y for a, b in zip(top, top[1:] + top[:1])) < 0:
        flat, top, uvs = flat[::-1], top[::-1], uvs[::-1]
    m = Mesh()
    m.face(top, uvs, mats["photo3"])
    for i in range(len(poly)):
        j = (i + 1) % len(poly)
        m.face([top[i], flat[i], flat[j], top[j]], [uvs[i], uvs[i], uvs[j], uvs[j]], mats["photo3"])
    m.obj("Perch", coll, root, bevel=0.003, centre="all")


def build_reference(coll, root, pictures):
    for n, name in enumerate(("birdhouse3", "birdhouse2")):
        z = -0.09 - n * 0.01
        ref = bpy.data.objects.new(BASE + "Ref_" + name, None)
        ref.empty_display_type = "IMAGE"
        ref.data = pictures[name]
        ref.empty_display_size = IW * S * (CAMH - z) / CAMH
        ref.location = (0, 0, z)
        ref.parent = root
        ref.hide_render = True
        coll.objects.link(ref)
        ref.hide_set(True)

    # the photo, turned to match the paintings, beside the map
    photo = pictures["birdhouse"]
    ref = bpy.data.objects.new(BASE + "Ref_birdhouse", None)
    ref.empty_display_type = "IMAGE"
    ref.data = photo
    ref.empty_display_size = IH * S * 4 / 3           # its long side, the map's height tall once turned
    ref.location = (IW * S * 0.5 + IH * S * 4 / 3 * 0.5 + 0.1, 0, 0)
    ref.rotation_euler = (0, 0, -math.pi / 2)
    ref.parent = root
    ref.hide_render = True
    coll.objects.link(ref)
    ref.hide_set(True)

    cam = bpy.data.cameras.new(BASE + "Camera")
    cam.sensor_width = 36
    cam.sensor_fit = "HORIZONTAL"
    cam.angle = HFOV
    cam.clip_start = 0.02
    bg = cam.background_images.new()
    bg.image = pictures["birdhouse3"]
    bg.alpha = 0.5
    bg.display_depth = "FRONT"
    cam.show_background_images = False
    co = bpy.data.objects.new(BASE + "Camera", cam)
    co.location = (0, 0, CAMH)
    co.parent = root
    coll.objects.link(co)


# ---------------------------------------------------------------- build
def purge():
    """Deletes every Birdhouse resource: render scene, objects, data, textures."""
    sc = bpy.data.scenes.get(BASE + "Render")
    if sc:
        bpy.data.scenes.remove(sc)
    top = bpy.data.collections.get("Birdhouse")
    if top:
        colls = [top] + list(top.children_recursive)
        for c in colls:
            for o in list(c.objects):
                bpy.data.objects.remove(o)
        for c in colls[::-1]:
            bpy.data.collections.remove(c)
    d = bpy.data
    for group in (d.meshes, d.cameras, d.materials, d.worlds, d.images):
        for item in list(group):
            if item.name.startswith(BASE):
                group.remove(item)
    if os.path.isdir(TEXDIR):
        for f in os.listdir(TEXDIR):
            if f.lower().endswith(".png"):
                os.remove(os.path.join(TEXDIR, f))


def build(seed=1):
    parent = bpy.data.collections["Underfoot"]
    existing = bpy.data.collections.get("Birdhouse")
    if existing and existing.name not in parent.children:
        raise RuntimeError("A 'Birdhouse' collection exists outside Underfoot; not touching it")
    old = bpy.data.objects.get(BASE + "Root")
    placed = (old.location.copy(), old.rotation_euler.copy(), old.scale.copy()) if old else None
    purge()
    top = bpy.data.collections.new("Birdhouse")
    parent.children.link(top)
    sub = {}
    for n in ("Reference", "Ground", "Timber", "Plants", "House", "Props"):
        sub[n] = bpy.data.collections.new("Birdhouse_" + n)
        top.children.link(sub[n])

    root = bpy.data.objects.new(BASE + "Root", None)
    if placed:
        root.location, root.rotation_euler, root.scale = placed
    else:
        root.location = ORIGIN
        root.scale = (SCALE,) * 3
    root.empty_display_size = 0.3
    root["seed"] = seed
    top.objects.link(root)

    pictures = {n.split(".")[0]: load_picture(n) for n in ("birdhouse.jpg", "birdhouse2.png", "birdhouse3.png")}
    two, three = pixels(pictures["birdhouse2"]), pixels(pictures["birdhouse3"])

    tex = make_textures(two, three, seed)
    mats = {k: material(k, v, glow=0.07, repeat=False) for k, v in tex.items()}
    layout = np.where(mask_of([HOUSE_3])[..., None], two, three)
    mats["layout"] = material("layout", save_tex("layout", layout), glow=0.07, repeat=False)
    mats["photo2"] = material("photo2", pictures["birdhouse2"], glow=0.07, repeat=False)
    mats["photo3"] = material("photo3", pictures["birdhouse3"], glow=0.07, repeat=False)
    mats["dark"] = material("dark", save_tex("dark", np.full((4, 4, 3), (0.09, 0.06, 0.04), np.float32)))
    lum = blurred_light(layout)

    build_reference(sub["Reference"], root, pictures)
    build_ground(sub["Ground"], root, mats, lum)
    build_wallwork(sub["Timber"], root, mats)
    build_timbers(sub["Timber"], root, mats)
    build_plants(sub["Plants"], root, mats, lum)
    build_panel(sub["Props"], root, mats)
    build_aircon(sub["Props"], root, mats)
    build_birdhouse(sub["House"], root, mats)

    render_scene()
    bpy.context.view_layer.update()
    objs = list(top.all_objects)
    return {
        "objects": len(objs),
        "faces": sum(len(o.data.polygons) for o in objs if o.type == "MESH"),
        "collections": {c.name: len(c.objects) for c in top.children},
    }


# ---------------------------------------------------------------- render
def render_scene(ambient=1.0, size=(1920, 1080)):
    """The Birdhouse map alone, evenly lit on a transparent film. F12 in it gives the map."""
    top = bpy.data.collections["Birdhouse"]
    sc = bpy.data.scenes.get(BASE + "Render")
    if not sc:
        sc = bpy.data.scenes.new(BASE + "Render")
        world = bpy.data.worlds.new(BASE + "RenderWorld")
        world.use_nodes = True
        bg = world.node_tree.nodes["Background"]
        bg.inputs["Color"].default_value = (1, 1, 1, 1)
        bg.inputs["Strength"].default_value = ambient
        sc.world = world
        r = sc.render
        r.engine = "BLENDER_EEVEE"
        r.film_transparent = True
        r.resolution_x, r.resolution_y = size
        r.image_settings.file_format = "WEBP"
        r.image_settings.color_mode = "RGBA"
        r.image_settings.quality = 92
        r.filepath = "//"
        sc.eevee.taa_render_samples = 64
        sc.eevee.use_raytracing = True
        sc.eevee.use_fast_gi = True
        sc.eevee.fast_gi_method = "AMBIENT_OCCLUSION_ONLY"
        sc.eevee.fast_gi_distance = 0.012
        sc.view_settings.view_transform = "Standard"
    if top.name not in sc.collection.children:
        sc.collection.children.link(top)
    sc.camera = bpy.data.objects[BASE + "Camera"]
    return sc


def render_map(path, fmt="WEBP"):
    """Renders the model as it stands, hand edits included, to `path`."""
    sc = render_scene()
    keep = sc.render.filepath, sc.render.image_settings.file_format
    sc.render.filepath = path
    sc.render.image_settings.file_format = fmt
    try:
        bpy.ops.render.render(write_still=True, scene=sc.name)
    finally:
        sc.render.filepath, sc.render.image_settings.file_format = keep
    root = bpy.data.objects[BASE + "Root"]
    square = 5 * 0.3048 / 72                  # real metres per square, 72 to 1 (open, question 1)
    squares = IW * S * root.scale.x / square
    w, h = sc.render.resolution_x, sc.render.resolution_y
    return w, h, w / squares
