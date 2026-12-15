"""Walls, levels, lint (difficult terrain) and crossings for three battlemaps, as plans for the reload macro.

    python tools/battlemap-plans.py [overlay_dir]

Maps (pictures in art/Battlemaps, 1344x756, grid 28 px = 5 ft):
  UnderFridge    fridge-g (floor), fridge-1 (Folk platforms), fridge-2 (inside the fridge)
  SpiderwebCorner  Spider corner-g (ground), Spider corner-sub (the gap below). No crossings.
  Wallspace1     wall1.jpg, one level
Writes art/Battlemaps/battlemap-plans.json, copies the pictures to Foundry's Data/Scenes/<map>/ as webp, and puts the plan
into Data/underfoot/finish.js between the markers BATTLEMAPS BEGIN / END. The pictures are traced by eye and by colour, so
expect a nudge in Foundry (the reload only adds what is missing and never moves the GM's edits).
"""
import json
import math
import os
import re
import sys

import cv2
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = os.path.join(ROOT, "art", "Battlemaps")
DATA = os.path.join(os.environ.get("LOCALAPPDATA", ""), "FoundryVTT", "Data")
W, H = 1344, 756


def ellipse(cx, cy, rx, ry, n=16):
    return [[round(cx + rx * math.cos(2 * math.pi * i / n)), round(cy + ry * math.sin(2 * math.pi * i / n))] for i in range(n)]


# fridge-1: the walkable platforms. Rough boxes round the decks and lines down the bridges say where to look; the timber colour inside
# them gives the edge. Poles, ropes and the ladders that go off the platforms are left out.
DECKS = [((108, 238), (240, 360)), ((121, 448), (194, 584)), ((118, 586), (293, 672)), ((562, 78), (634, 225)),
         ((584, 269), (634, 356)), ((555, 356), (634, 535))]
BRIDGES = [([(236, 250), (300, 250), (360, 238), (420, 222), (480, 205), (540, 185), (566, 174)], 40),
           ([(236, 322), (330, 348), (430, 372), (500, 392), (560, 400)], 40),
           ([(562, 516), (500, 540), (430, 570), (360, 595), (290, 622)], 38),
           ([(150, 356), (142, 400), (150, 450)], 26)]


def platform_outline(eps=9):
    """One ring of a few points round every deck and bridge of fridge-1 (they join up into one shape)."""
    a = np.array(Image.open(os.path.join(ART, "fridge-1.png")).convert("RGBA"))
    hsv = cv2.cvtColor(a[..., :3], cv2.COLOR_RGB2HSV)
    col = ((a[..., 3] > 128) & (hsv[..., 1] > 70) & (hsv[..., 0] >= 5) & (hsv[..., 0] <= 28) & (hsv[..., 2] > 90)).astype(np.uint8) * 255
    col[:, 640:] = 0
    el = lambda k: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))
    col = cv2.morphologyEx(col, cv2.MORPH_CLOSE, el(25))
    near = np.zeros_like(col)
    for (x0, y0), (x1, y1) in DECKS:
        cv2.rectangle(near, (x0 - 6, y0 - 6), (x1 + 6, y1 + 6), 255, -1)
    for pts, w in BRIDGES:
        cv2.polylines(near, [np.array(pts, np.int32)], False, 255, w + 50)
    m = cv2.morphologyEx(cv2.bitwise_and(near, col), cv2.MORPH_OPEN, el(11))
    for pts, w in BRIDGES:                # a bridge is one piece even where something (a pea) hides the timber
        cv2.polylines(m, [np.array(pts, np.int32)], False, 255, w - 12)
    cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    return [[[int(x), int(y)] for x, y in cv2.approxPolyDP(c, eps, True)[:, 0, :]] for c in cs if cv2.contourArea(c) > 1500]


def plank_gaps(min_area=300):
    """Bridge stretches inside the platform outline where there are no planks (rope only), as small polygons. Gaps beside a
    deck are the void between bridge starts, not part of the walk, and are left out."""
    a = np.array(Image.open(os.path.join(ART, "fridge-1.png")).convert("RGBA"))
    hsv = cv2.cvtColor(a[..., :3], cv2.COLOR_RGB2HSV)
    wood = ((a[..., 3] > 128) & (hsv[..., 1] > 70) & (hsv[..., 0] >= 5) & (hsv[..., 0] <= 28) & (hsv[..., 2] > 90)).astype(np.uint8) * 255
    el = lambda k: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))
    wood = cv2.morphologyEx(wood, cv2.MORPH_CLOSE, el(13))
    inside = np.zeros_like(wood)
    for ring in platform_outline():
        cv2.fillPoly(inside, [np.array(ring, np.int32)], 255)
    band = np.zeros_like(wood)            # only the strip down each bridge, not the void the outline chords across
    for pts, w in BRIDGES:
        cv2.polylines(band, [np.array(pts, np.int32)], False, 255, w - 4)
    gap = cv2.bitwise_and(cv2.bitwise_and(cv2.erode(inside, el(5)), band), cv2.bitwise_not(wood))
    gap = cv2.morphologyEx(gap, cv2.MORPH_OPEN, el(9))
    cs, _ = cv2.findContours(gap, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    out = []
    for c in cs:
        if cv2.contourArea(c) < min_area:
            continue
        cx, cy = c[:, 0, 0].mean(), c[:, 0, 1].mean()
        if any(x0 - 30 <= cx <= x1 + 30 and y0 - 30 <= cy <= y1 + 30 for (x0, y0), (x1, y1) in DECKS):
            continue
        out.append([[int(x), int(y)] for x, y in cv2.approxPolyDP(c, 4, True)[:, 0, :]])
    return out


# wall1.jpg: the lashed boards that bridge the cord bundle (boxes), and the cardboard sheet (polygon), both read off the picture
WALL1_BRIDGES = [(206, 402, 254, 452), (590, 362, 650, 434), (706, 466, 754, 512), (922, 432, 966, 500)]
WALL1_CARDBOARD = [[638, 220], [748, 206], [772, 268], [770, 288], [757, 296], [726, 288], [660, 292], [646, 284]]


def cord_band():
    """The cord bundle of wall1.jpg as one band round the white cord (copper above it, black below): [ring]."""
    a = np.array(Image.open(os.path.join(ART, "wall1.jpg")).convert("RGB"))
    hsv = cv2.cvtColor(a, cv2.COLOR_RGB2HSV)
    h, w = a.shape[:2]
    white = ((hsv[..., 1] < 45) & (hsv[..., 2] > 160)).astype(np.uint8) * 255
    white = cv2.morphologyEx(white, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_RECT, (15, 3)))
    white[:300] = 0
    white[535:] = 0
    n, lab, st, _ = cv2.connectedComponentsWithStats(white)
    cord = np.zeros_like(white)
    for i in range(1, n):
        if st[i, 2] > 150:
            cord[lab == i] = 255
    ys = np.full(w, np.nan)
    for x in range(w):
        c = np.where(cord[:, x] > 0)[0]
        if len(c):
            ys[x] = np.median(c)
    xs = np.arange(w)
    ok = ~np.isnan(ys)
    ys = np.interp(xs, xs[ok], ys[ok])
    ys = cv2.GaussianBlur(ys.reshape(1, -1).astype(np.float32), (0, 0), 6).ravel()
    poly = np.array([[x, ys[x] - 30] for x in range(0, w, 2)] + [[x, ys[x] + 21] for x in range(w - 1, -1, -2)], np.int32)
    m = np.zeros((h, w), np.uint8)
    cv2.fillPoly(m, [poly], 255)
    m[:216] = 0
    m[540:] = 0
    c = max(cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea)
    return [[int(x), int(y)] for x, y in cv2.approxPolyDP(c, 5, True)[:, 0]]


def wire_band():
    """The black cable and the white tube along the bottom of the wall bay (wall2.jpg), traced as one band: upper edge, then lower edge back."""
    top = [(0,503),(24,503),(48,503),(72,503),(96,502),(120,502),(144,503),(168,503),(192,504),(216,505),(240,506),(264,508),(288,509),(312,510),(336,510),(360,513),(384,514),(408,514),(432,514),(456,513),(480,512),(504,510),(528,508),(552,506),(576,504),(600,501),(624,498),(648,495),(672,493),(696,491),(720,491),(744,489),(768,487),(792,486),(816,485),(840,485),(864,484),(888,484),(912,483),(936,485),(960,486),(984,487),(1008,489),(1032,490),(1056,493),(1080,500),(1104,506),(1128,511),(1200,516),(1272,522),(1344,527)]
    bottom = [(0,523),(24,523),(48,524),(72,523),(96,522),(120,522),(144,523),(168,523),(192,524),(216,525),(240,526),(264,527),(288,529),(312,530),(336,531),(360,533),(384,534),(408,534),(432,534),(456,533),(480,532),(504,530),(528,528),(552,526),(576,524),(600,521),(624,518),(648,515),(672,513),(696,511),(720,509),(744,508),(768,507),(792,506),(816,505),(840,505),(864,504),(888,504),(912,505),(936,506),(960,507),(984,508),(1008,510),(1032,512),(1056,514),(1080,516),(1104,519),(1128,523),(1200,528),(1272,534),(1344,538)]
    return [[x, y] for x, y in top] + [[x, y] for x, y in reversed(bottom)]


def box_ring(b):
    x0, y0, x1, y1 = b
    return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]


def edge_ring(poly, grow=14):
    """The outer and inner outline of a band `grow` px either side of a polygon's edge: (outer, inner)."""
    m = np.zeros((H, W), np.uint8)
    cv2.fillPoly(m, [np.array(poly, np.int32)], 255)
    el = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (grow * 2 + 1, grow * 2 + 1))
    ring = lambda mask: [[int(x), int(y)] for x, y in cv2.approxPolyDP(max(cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea), 3, True)[:, 0]]
    return ring(cv2.dilate(m, el)), ring(cv2.erode(m, el))


def pink_outlines(src, top=200, bottom=545):
    """Outlines of the pink insulation in a wall picture, found by colour."""
    a = np.array(Image.open(os.path.join(ART, src)).convert("RGB"))
    hsv = cv2.cvtColor(a, cv2.COLOR_RGB2HSV)
    h = hsv[..., 0].astype(int)
    m = ((h >= 150) | (h <= 6)) & (hsv[..., 1] > 50) & (hsv[..., 2] > 140)
    m = m.astype(np.uint8) * 255
    m[:top] = 0
    m[bottom:] = 0
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
    cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    return [[[int(x), int(y)] for x, y in cv2.approxPolyDP(c, 3.0, True)[:, 0, :]] for c in cs if cv2.contourArea(c) > 1500]


def wall(level, pts, closed=False, move=20, sight=0, tag="", replaces=None, light=0, sound=0, also=None):
    """`also`: more levels the wall stands through (it acts on its own level and on these)."""
    return {"level": level, "pts": pts, "closed": closed, "move": move, "sight": sight, "light": light, "sound": sound, "tag": tag, "replaces": replaces, "also": also or []}


def floor(at, name, poly, levels=None, holes=None, more=None):
    """A floor (Define Surface, bottom only) at the bottom of level `at`. It counts as a floor on every level in `levels`
    (default: just `at`), so a token on a higher level over no floor of its own falls to the highest one below it."""
    return {"level": at, "name": name, "poly": poly, "levels": levels or [at], "holes": holes or [], "more": more or []}


def lint(level, name, poly, more=None, holes=None):
    """Difficult terrain. Names starting with Web are cobweb; the reload adds them as their own group."""
    kind = "web" if name.startswith("Web") else "rope" if name.startswith("No planks") else "tray" if name.startswith("Tray") else "carpet" if name.startswith("Carpet") else "cords" if name.startswith("Cords") else "cardboard" if name.startswith("Cardboard top") else "wires" if name.startswith("Wires") else "edge" if name.startswith("Cardboard edge") else "lint"
    return {"level": level, "name": name, "poly": poly, "kind": kind, "more": more or [], "holes": holes or []}


def carpet(level):
    """Deep plush carpet, outside the wall bay (above and below it): always difficult terrain. One region, two strips."""
    return lint(level, "Carpet: deep plush", [[0, 0], [W, 0], [W, 150], [0, 150]], more=[[[0, 605], [W, 605], [W, H], [0, H]]])


BOARDS = [[113, 375], [160, 332], [395, 345], [435, 358], [436, 465], [405, 490], [168, 488], [120, 478]]   # Wallspace3: the stack of boards
# the floor of the pile level as the GM reshaped it in Foundry (2026-12-15): the stack of boards plus the little ladder platform at its left
PILE_FLOOR = [[117, 458], [81, 459], [79, 425], [116, 422], [113, 375], [160, 332], [395, 345], [435, 358], [436, 465], [405, 490], [168, 488], [120, 478]]
CARDBOARD = [[1022, 455], [1143, 480], [1135, 538], [1010, 530]]   # Wallspace3: the flat piece of cardboard


CARD_RING = edge_ring(CARDBOARD)   # the strip round it, to climb onto it: difficult terrain


WALL3_WIRES = ([(0, 274), (100, 265), (200, 254), (300, 258), (400, 275), (500, 291), (600, 299), (650, 295), (700, 290), (800, 276), (900, 277), (1000, 285), (1100, 298), (1180, 314), (1256, 329), (1344, 342)],
               [(0, 307), (100, 296), (200, 289), (300, 295), (400, 311), (500, 324), (600, 329), (650, 328), (700, 326), (800, 310), (900, 312), (1000, 321), (1100, 334), (1180, 348), (1256, 363), (1344, 376)])   # Wallspace3: the copper, white and black cables, upper edge and lower edge


def plans():
    under = {
        # heights as the GM set them in Foundry (2026-12-15): 0-20, 20-100, 100-120. The reload never changes level heights.
        "name": "UnderFridge", "dir": "underfridge", "start": "floor",
        "levels": [
            {"key": "floor", "name": "1 Floor", "bottom": 0, "top": 20, "bg": ("fridge-g.png", "ground.webp"), "sees": []},
            {"key": "deck", "name": "2 Platforms", "bottom": 20, "top": 100, "bg": ("fridge-1.png", "platforms.webp"), "sees": ["floor"]},
            {"key": "inside", "name": "3 Condensation", "bottom": 100, "top": 120, "bg": ("fridge-2.png", "inside.webp"), "sees": ["deck", "floor"]},
        ],
        "walls": (
            # floor: baseboard on the left and at the bottom stop movement and sight; the caster too; planks and tomato stop movement
            [wall("floor", [[165, 0], [165, 630], [1344, 630]], sight=20, tag="baseboard"),
             wall("floor", [[740, 405], [918, 405], [918, 515], [740, 515]], True, sight=20, tag="caster"),
             wall("floor", [[182, 70], [355, 92], [350, 157], [205, 148]], True, tag="plank"),
             wall("floor", [[707, 155], [811, 193], [800, 232], [688, 197]], True, tag="plank"),
             wall("floor", ellipse(293, 415, 53, 53), True, tag="tomato")]
            # platforms: round every deck and bridge, movement only
            + [wall("deck", ring, True, tag="platform2", replaces="walls:deck:platform") for ring in platform_outline()]
            # inside the fridge: round the compartment, movement only
            + [wall("inside", [[640, 115], [697, 100], [990, 100], [997, 112], [997, 640], [985, 650], [697, 650], [640, 600]], True, tag="compartment")]
        ),
        "lint": [
            lint("floor", "Lint: top left", ellipse(215, 42, 60, 38)),
            lint("floor", "Lint: left wall", ellipse(182, 235, 25, 50)),
            lint("floor", "Lint: corner", ellipse(228, 585, 72, 48)),
            lint("floor", "Lint: by the caster", ellipse(672, 500, 38, 52)),
        ] + [lint("floor", f"Lint: baseboard {i + 1}", ellipse(cx, 618, rx, 12, 10))
             for i, (cx, rx) in enumerate([(448, 45), (684, 20), (770, 25), (990, 25), (1083, 25), (1177, 17), (1273, 34)])],
        # a trigger on each side sends the token to the other side's landing (28 px squares, top-left corners)
        # Positions as the GM has them in Foundry (read back 2026-12-15; all of them are in art/Battlemaps/battlemap-foundry.json, made by tools/battlemap-readback.py). The reload never moves or re-adds a crossing that exists.
        "links": [
            {"name": "Ladder: platform to the fridge", "a": {"level": "deck", "trigger": [640, 444], "land": [609, 440]},
             "b": {"level": "inside", "trigger": [640, 444], "land": [657, 450]}},
            {"name": "Ramp: floor to the lowest deck", "a": {"level": "floor", "trigger": [212, 464], "land": [233, 463]},
             "b": {"level": "deck", "trigger": [221, 466], "land": [200, 468]}},
            {"name": "Ladder: top-left deck to the floor", "a": {"level": "deck", "trigger": [256, 137], "land": [240, 158]},
             "b": {"level": "floor", "trigger": [246, 160], "land": [276, 166]}},
            {"name": "Ladder: lowest deck to the floor", "a": {"level": "deck", "trigger": [271, 541], "land": [254, 550]},
             "b": {"level": "floor", "trigger": [270, 532], "land": [286, 500]}},
        ],
    }
    bay = [[0, 0], [W, 0], [W, H], [0, H]]
    # the whole top of the drip tray (the "bucket" of water inside the fridge) is difficult terrain
    under["lint"].append(lint("inside", "Tray top", [[750, 226], [918, 226], [928, 236], [928, 520], [918, 530], [752, 530], [742, 520], [742, 236]]))
    # the bridge stretches with no planks (rope only) are difficult terrain, one region with a shape for each
    gaps = plank_gaps()
    under["lint"].append(lint("deck", "No planks", gaps[0], more=gaps[1:]))
    # walls the GM traced round the caster in Foundry have no level, so they act on every level (a sight shadow on the platforms):
    # the reload puts them on the floor level, once
    under["levelWalls"] = [{"key": "wheel-walls", "level": "floor", "box": [728, 392, 930, 528]}]
    under["surfaceV"] = 3          # the first floors were one region per timber piece, replaced by one
    under["surfaces"] = (
        [floor("floor", "Floor", bay, levels=["floor", "deck", "inside"])]
        + [floor("deck", "Platforms", platform_outline()[0], levels=["deck", "inside"], more=platform_outline()[1:])]
        + [floor("inside", "Inside the fridge", [[640, 115], [697, 100], [990, 100], [997, 112], [997, 640], [985, 650], [697, 650], [640, 600]])]
    )
    spider = {
        "name": "SpiderwebCorner", "dir": "spiderweb", "start": "ground",
        "levels": [
            {"key": "sub", "name": "1 The gap", "bottom": -10, "top": 0, "bg": ("Spider corner-sub.png", "sub.webp"), "sees": []},
            {"key": "ground", "name": "2 Ground", "bottom": 0, "top": 10, "bg": ("Spider corner-g.png", "ground.webp"), "sees": ["sub"]},
        ],
        "walls": [
            # ground: window glass stops movement; the frame beam, plank end board and the white board stop movement and sight
            wall("ground", [[462, 0], [462, 756]], tag="window"),
            wall("ground", [[462, 165], [668, 165], [672, 128], [897, 128], [985, 125], [985, 0]], sight=20, tag="beam"),
            # the gap edges: movement only, so nobody walks off by accident (nothing crosses levels by itself)
            wall("ground", [[569, 756], [569, 171], [661, 171], [661, 756]], tag="gap"),
            wall("sub", [[569, 756], [569, 172], [661, 172], [661, 756]], tag="gap-sub"),
        ],
        "lint": [lint("ground", n, ellipse(cx, cy, rx, ry)) for n, cx, cy, rx, ry in [
            ("Lint: plank top", 695, 350, 22, 16), ("Lint: plank low 1", 700, 600, 25, 25), ("Lint: plank low 2", 700, 685, 28, 40),
            ("Lint: floor top", 1045, 115, 30, 30), ("Lint: floor right", 1262, 360, 20, 28), ("Lint: floor wisp", 1135, 55, 15, 25)]],
        # a floor over the ground except the gap, and the gap's own floor, which the ground level also sees: a token over the gap falls
        "surfaces": [
            floor("ground", "Ground", [[0, 0], [W, 0], [W, H], [0, H]], holes=[[[569, 171], [661, 171], [661, H], [569, H]]]),
            floor("sub", "Gap floor", [[569, 172], [661, 172], [661, H], [569, H]], levels=["sub", "ground"]),
        ],
        "links": [],
    }
    # the GM redrew the gap floor on level 1 only, so a token on Ground over the gap finds no floor below it (it falls only when one
    # lies below it on its own level): the reload adds Ground to it, and drops a stray hole shape left off the map in the ground floor
    spider["fixFalling"] = {"box": [560, 160, 670, 760], "from": "sub", "add": "ground", "bounds": [W, H]}
    # cobweb (difficult terrain too): the fan web in the corner, strands along the plank edge, the gap, and top right
    spider["lint"] += [
        lint("ground", "Web: corner", [[462, 167], [545, 167], [568, 167], [568, 200], [540, 250], [500, 290], [465, 230]]),
        lint("ground", "Web: gap", [[570, 172], [661, 172], [661, 290], [570, 290]]),
        lint("ground", "Web: plank edge", [[672, 130], [745, 125], [740, 170], [710, 230], [690, 270], [672, 250]]),
        lint("ground", "Web: top right", [[825, 128], [880, 118], [890, 145], [840, 150]]),
    ]
    ring = edge_ring(WALL1_CARDBOARD)
    wallspace = {
        "name": "Wallspace1", "dir": "wallspace1", "start": "wall",
        "levels": [{"key": "wall", "name": "1 Wall bay", "bottom": 0, "top": 10, "bg": ("wall1.jpg", "wall1.webp"), "sees": []}],
        "walls": [
            # terrain walls (limited sight, light and sound; movement stopped) on both faces of the plasterboard, so a token sees the board
            # but not past it. The doorway in the top board (x 190 to 268) is open. Replaces the single normal-sight walls first made.
            wall("wall", [[190, 150], [190, 215], [8, 215], [8, 540], [1336, 540], [1336, 215], [268, 215], [268, 150]], sight=10, light=10, sound=10, tag="terrain-inner", replaces="walls:wall:plasterboard"),
            wall("wall", [[190, 150], [8, 150], [8, 215]], sight=10, light=10, sound=10, tag="terrain-outer"),
            wall("wall", [[268, 150], [1336, 150], [1336, 215]], sight=10, light=10, sound=10, tag="terrain-outer"),
            wall("wall", [[8, 540], [8, 605], [1336, 605], [1336, 540]], sight=10, light=10, sound=10, tag="terrain-outer"),
            # the cardboard: terrain walls round it (limited sight, movement free so it can be mounted)
            wall("wall", WALL1_CARDBOARD, True, move=0, sight=10, light=10, sound=10, tag="cardboard"),
        ],
        "lint": ([lint("wall", f"Insulation {i + 1}", r) for i, r in enumerate(pink_outlines("wall1.jpg", 200, 565))]
                 + [lint("wall", "Cords", cord_band(), holes=[box_ring(b) for b in WALL1_BRIDGES])]
                 + [lint("wall", "Cardboard edge", ring[0], holes=[ring[1]])] + [carpet("wall")]),
        "darkness": [{"level": "wall", "name": "Inside the wall", "poly": [[8, 215], [1336, 215], [1336, 540], [8, 540]], "modifier": 0.8}],
        "links": [],
    }
    wall2 = {
        "name": "Wallspace2", "dir": "wallspace2", "start": "floor",
        "levels": [
            {"key": "floor", "name": "1 Wall bay", "bottom": 0, "top": 10, "bg": ("wall2.jpg", "wall2.webp"), "sees": []},
            {"key": "walk", "name": "2 Plank walkway", "bottom": 10, "top": 20, "bg": ("wall2-1.webp", "walkway.webp"), "sees": ["floor"]},
        ],
        "walls": [
            # terrain walls (limited sight, light and sound; movement stopped), so a token sees what blocks its view. Each replaces the single
            # normal-sight wall made first (after asking). The plasterboard has one on each face; the ball, the offcuts and the pipe have one.
            wall("floor", [[6, 215], [6, 540], [1338, 540], [1338, 215]], True, sight=10, light=10, sound=10, tag="terrain-inner", replaces="walls:floor:plasterboard", also=["walk"]),
            wall("floor", [[6, 215], [6, 150], [1338, 150], [1338, 215]], sight=10, light=10, sound=10, tag="terrain-outer", also=["walk"]),
            wall("floor", [[6, 540], [6, 605], [1338, 605], [1338, 540]], sight=10, light=10, sound=10, tag="terrain-outer", also=["walk"]),
            # the two upright offcuts and the pipe stand through the floor level up to the walkway
            wall("floor", [[8, 268], [62, 268], [62, 482], [8, 482]], True, sight=10, light=10, sound=10, tag="terrain-offcut", replaces="walls:floor:offcut"),
            wall("floor", [[698, 268], [742, 268], [742, 482], [698, 482]], True, sight=10, light=10, sound=10, tag="terrain-offcut", replaces="walls:floor:offcut"),
            wall("floor", ellipse(1117, 332, 37, 37), True, sight=10, light=10, sound=10, tag="terrain-pipe", replaces="walls:floor:pipe"),
            wall("floor", ellipse(950, 261, 27, 27), True, sight=10, light=10, sound=10, tag="terrain-ball", replaces="walls:floor:ball"),
        ],
        "lint": [lint("floor", f"Insulation {i + 1}", ring) for i, ring in enumerate(pink_outlines("wall2.jpg"))] + [lint("floor", "Wires", wire_band()), carpet("floor")],
        # a shadow over the whole inside of the wall bay, on both levels
        "darkness": [{"levels": ["floor", "walk"], "name": "Inside the wall", "poly": [[6, 215], [1338, 215], [1338, 540], [6, 540]], "modifier": 0.8}],
        # the walkway is a floor on its level, so a token on it is not falling
        "surfaces": [
            floor("floor", "Floor", [[6, 215], [1338, 215], [1338, 540], [6, 540]], levels=["floor", "walk"]),
            floor("walk", "Plank walkway", [[8, 258], [750, 258], [750, 492], [8, 492]]),
        ],
        # one square at the foot of the rope ladder (its head rests on the second offcut), joining just these two levels
        "ladders": [{"name": "Ladder: floor to the plank walkway", "levels": ["floor", "walk"], "foot": [866, 360]}],
        "links": [],
    }
    wall3 = {
        "name": "Wallspace3", "dir": "wallspace3", "start": "floor",
        "levels": [
            {"key": "floor", "name": "1 Wall bay", "bottom": 0, "top": 10, "bg": ("wall3.png", "wall3.webp"), "sees": []},
            {"key": "pile", "name": "2 Plank pile", "bottom": 10, "top": 20, "bg": ("wall3-1.webp", "pile.webp"), "sees": ["floor"]},
            {"key": "bridge", "name": "3 Plank bridge", "bottom": 20, "top": 30, "bg": ("wall3-2.webp", "bridge.webp"), "sees": ["pile", "floor"]},
        ],
        "walls": [
            # terrain walls (limited sight, light and sound; movement stopped), so a token sees what blocks its view. Each replaces the single
            # normal-sight wall made first (after asking). The plasterboard has one on each face and stands through every level.
            wall("floor", [[6, 215], [6, 540], [1338, 540], [1338, 215]], True, sight=10, light=10, sound=10, tag="terrain-inner", replaces="walls:floor:plasterboard", also=["pile", "bridge"]),
            wall("floor", [[6, 215], [6, 150], [1338, 150], [1338, 215]], sight=10, light=10, sound=10, tag="terrain-outer", also=["pile", "bridge"]),
            wall("floor", [[6, 540], [6, 605], [1338, 605], [1338, 540]], sight=10, light=10, sound=10, tag="terrain-outer", also=["pile", "bridge"]),
            # the stack of boards: the GM made its walls terrain walls in Foundry (floor level only), so the reload leaves them as they are
            # the cardboard: terrain walls round it (limited sight; movement free, so it can be climbed onto), on the pile level it sits on
            wall("pile", CARDBOARD, True, move=0, sight=10, light=10, sound=10, tag="cardboard"),
            # and on the floor level, where the picture of it is, the same as the cardboard in Wallspace1
            wall("floor", CARDBOARD, True, move=0, sight=10, light=10, sound=10, tag="cardboard-floor"),
        ],
        "lint": [lint("floor", f"Insulation {i + 1}", ring) for i, ring in enumerate(pink_outlines("wall3.png"))] + [lint("pile", "Cardboard top", CARDBOARD), lint("floor", "Cardboard edge", CARD_RING[0], holes=[CARD_RING[1]]), lint("floor", "Wires", [list(p) for p in WALL3_WIRES[0] + WALL3_WIRES[1][::-1]]), carpet("floor")],
        # a shadow over the whole inside of the wall bay, on every level
        "darkness": [{"levels": ["floor", "pile", "bridge"], "name": "Inside the wall", "poly": [[6, 215], [1338, 215], [1338, 540], [6, 540]], "modifier": 0.8}],
        "surfaces": [
            floor("floor", "Floor", [[6, 215], [1338, 215], [1338, 540], [6, 540]], levels=["floor", "pile", "bridge"]),
            floor("pile", "Plank pile", PILE_FLOOR, levels=["pile", "bridge"]),
            floor("pile", "Cardboard", CARDBOARD, levels=["pile", "bridge"]),
            floor("bridge", "Plank bridge", [[8, 217], [55, 217], [55, 257], [840, 257], [840, 217], [888, 217], [888, 540], [840, 540], [840, 455], [55, 455], [55, 540], [8, 540]]),
        ],
        "ladders": [{"name": "Ladder: floor to the plank pile", "levels": ["floor", "pile"], "foot": [34, 426]}],
        "links": [],
    }
    for pl in (under, spider, wallspace, wall2, wall3):
        pl.setdefault("levelWalls", [])
        pl.setdefault("fixFalling", None)
        pl.setdefault("darkness", [])
    for pl in (under, spider, wallspace):
        pl.setdefault("surfaces", [])
        pl.setdefault("ladders", [])
    return [under, spider, wallspace, wall2, wall3]


def convert(plan):
    out = os.path.join(DATA, "Scenes", plan["dir"])
    os.makedirs(out, exist_ok=True)
    for lv in plan["levels"]:
        src, dst = lv["bg"]
        Image.open(os.path.join(ART, src)).save(os.path.join(out, dst), "WEBP", quality=92)
        lv["src"] = f"Scenes/{plan['dir']}/{dst}"
        del lv["bg"]


def overlay(plan, folder):
    names = {"UnderFridge": {"floor": "fridge-g.png", "deck": "fridge-1.png", "inside": "fridge-2.png"},
             "SpiderwebCorner": {"sub": "Spider corner-sub.png", "ground": "Spider corner-g.png"}, "Wallspace1": {"wall": "wall1.jpg"}, "Wallspace2": {"floor": "wall2.jpg", "walk": "wall2-1.webp"}, "Wallspace3": {"floor": "wall3.png", "pile": "wall3-1.webp", "bridge": "wall3-2.webp"}}[plan["name"]]
    for lv in plan["levels"]:
        a = np.array(Image.open(os.path.join(ART, names[lv["key"]])).convert("RGBA")).astype(float)
        al = a[..., 3:4] / 255
        im = (a[..., :3] * al + np.array([255, 0, 255]) * (1 - al)).astype(np.uint8)[..., ::-1].copy()
        for w in (w for w in plan["walls"] if w["level"] == lv["key"]):
            cv2.polylines(im, [np.array(w["pts"], np.int32)], w["closed"], (0, 255, 0) if w["sight"] else (255, 200, 0), 2)
        shade = im.copy()
        for r in (r for r in plan["lint"] if r["level"] == lv["key"]):
            cv2.fillPoly(shade, [np.array(g, np.int32) for g in [r["poly"]] + r.get("more", [])], (0, 140, 255))
        im = cv2.addWeighted(im, 0.6, shade, 0.4, 0)
        for s in (s for s in plan["surfaces"] if s["level"] == lv["key"]):
            cv2.polylines(im, [np.array(s["poly"], np.int32)] + [np.array(h, np.int32) for h in s.get("holes", [])], True, (255, 0, 0), 2)
        for ld in (ld for ld in plan["ladders"] if lv["key"] in ld["levels"]):
            x, y = ld["foot"]
            cv2.rectangle(im, (x, y), (x + 28, y + 28), (0, 0, 255), 2)
        for k in plan["links"]:
            for side in ("a", "b"):
                if k[side]["level"] == lv["key"]:
                    for key, col in (("trigger", (0, 0, 255)), ("land", (0, 255, 0))):
                        x, y = k[side][key]
                        cv2.rectangle(im, (x, y), (x + 28, y + 28), col, 2)
        cv2.imwrite(os.path.join(folder, f"ov_{plan['dir']}_{lv['key']}.png"), im)


def block(data):
    return f"// BATTLEMAPS BEGIN\n{BLOCK.replace('__PLANS__', json.dumps(data, separators=(',', ':')))}// BATTLEMAPS END\n"


BLOCK = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "battlemap-reload.js"), encoding="utf-8").read()


# Maps the GM has called done: no longer in the reload (the way they stand in Foundry is saved by tools/battlemap-readback.py --full).
DONE = ("UnderFridge", "SpiderwebCorner", "Wallspace1", "Wallspace2", "Wallspace3")


def main():
    ps = [p for p in plans() if p["name"] not in DONE]
    for p in ps:
        convert(p)
    if len(sys.argv) > 1:
        os.makedirs(sys.argv[1], exist_ok=True)
        for p in ps:
            overlay(p, sys.argv[1])
    with open(os.path.join(ART, "battlemap-plans.json"), "w", encoding="utf-8") as f:
        json.dump(ps, f, separators=(",", ":"))
    fin = os.path.join(DATA, "underfoot", "finish.js")
    text = open(fin, encoding="utf-8").read()
    text = re.sub(r"// BATTLEMAPS BEGIN.*?// BATTLEMAPS END\n", "", text, flags=re.S)
    # Frondfall is done: its blocks are gone from finish.js (tools/frondfall-*.js are kept for history).
    open(fin, "w", encoding="utf-8").write(text.rstrip(chr(10)) + chr(10) + (block(ps) if ps else ""))
    print({p["name"]: {"walls": len(p["walls"]), "segments": sum(len(w["pts"]) for w in p["walls"]), "lint": len(p["lint"]), "links": len(p["links"]), "ladders": len(p["ladders"])} for p in ps})


if __name__ == "__main__":
    main()
