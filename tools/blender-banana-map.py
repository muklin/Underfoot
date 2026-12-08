"""Builds the Banana battlemap (a wall cavity) in Blender from docs/RawMaps/banana.htm.

Run inside Blender:
    ns = {}; exec(open(r".../tools/blender-banana-map.py", encoding="utf-8").read(), ns)
    ns["build"](seed=1)          # deletes every Banana resource, then rebuilds
    ns["render_map"](path)       # renders the model as it stands

The source is a picture despite its name. Coordinates are traced in its pixels,
with the same straight-down camera as the Deck, whose mesh and texture helpers
this borrows. Wood, pipes, insulation and carpet show the picture itself, with
whatever lies over them painted out. Cables and ladders are rebuilt as solids in
tones read from the picture. The chewed holes are left open. Rebuilding replaces
the Banana collection, hand edits included, but keeps where its root sits. Does
not save the .blend.
"""
import math
import os
import random
import shutil

import bpy
import numpy as np
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt

ROOT = r"K:\UnityProjects\Underfoot"
SOURCE = os.path.join(ROOT, "docs", "RawMaps", "banana.htm")
TEXDIR = os.path.join(ROOT, "models", "textures", "banana")
BASE = "UF_Banana_"
ORIGIN = (-14.0, 24.0, 0.0)
SCALE = 0.313                # the Deck root's scale, so both maps share a grid

lib = {}
_deck = os.path.join(ROOT, "tools", "blender-deck-map.py")
with open(_deck, encoding="utf-8") as _f:
    exec(compile(_f.read(), _deck, "exec"), lib)
lib.update(BASE=BASE, TEXDIR=TEXDIR, PHOTO=os.path.join(TEXDIR, "banana.jpg"))

IW, IH, S, HFOV, CAMH = (lib[k] for k in ("IW", "IH", "S", "HFOV", "CAMH"))
P, px, uv_photo, to_photo = lib["P"], lib["px"], lib["uv_photo"], lib["to_photo"]
Mesh, prism, smooth_path = lib["Mesh"], lib["prism"], lib["smooth_path"]
raster, bbox, rect, material, save_tex = (lib[k] for k in ("raster", "bbox", "rect", "material", "save_tex"))
FULL = (0, 0, IW, IH)

# heights above the back boards
H_MOULD, H_WOOD, H_TRIM = 0.130, 0.085, 0.095


# ---------------------------------------------------------------- traced shapes
HOLES = [
    [(282, 58), (277, 50), (280, 37), (293, 32), (310, 31), (328, 37), (340, 47), (345, 57), (348, 65), (285, 65)],
    [(1058, 64), (1064, 52), (1065, 43), (1075, 32), (1090, 27), (1104, 29), (1116, 34), (1117, 42),
     (1121, 46), (1117, 55), (1116, 64)],
]

# timber and moulding: outline of the near face, outline at the boards, height, grain
FRAME = {
    "TopPlate": ([(92, 65), (1385, 65), (1385, 113), (92, 113)],
                 [(92, 65), (1385, 65), (1385, 124), (104, 124)], H_WOOD, "x"),
    "Stud_1": ([(441, 112), (487, 112), (487, 422), (441, 422)],
               [(441, 112), (496, 123), (496, 422), (441, 422)], H_WOOD, "y"),
    "Stud_2": ([(819, 112), (864, 112), (867, 785), (820, 785)],
               [(807, 124), (864, 112), (867, 785), (808, 785)], H_WOOD, "y"),
    "Stud_3": ([(1179, 112), (1224, 112), (1225, 422), (1180, 422)],
               [(1143, 136), (1224, 112), (1225, 422), (1143, 422)], H_WOOD, "y"),
    "Stud_Lower": ([(490, 421), (535, 421), (537, 785), (492, 785)],
                   [(488, 421), (546, 429), (546, 785), (488, 785)], H_WOOD, "y"),
    "Plate_Left": ([(73, 421), (490, 421), (490, 449), (73, 449)], None, H_WOOD, "x"),
    "Plate_Right": ([(864, 421), (1385, 421), (1385, 449), (866, 449)], None, H_WOOD, "x"),
    "Trim_Left": ([(75, 449), (488, 449), (488, 785), (476, 785), (476, 464), (75, 464)], None, H_TRIM, "x"),
    "Trim_Right": ([(867, 449), (1385, 449), (1385, 464), (882, 464), (882, 785), (867, 785)], None, H_TRIM, "x"),
}
WALL_FACE = [[(73, 57), (73, 421), (128, 421), (128, 125)], [(73, 463), (73, 785), (128, 785), (128, 463)]]

PLANKS = [104, 245, 424, 583, 730, 790]
CELLS = [(120, 124, 446, 424), (487, 124, 819, 424), (535, 424, 822, 785), (864, 124, 1180, 424),
         (1222, 124, 1385, 424)]

PIPES = {"Pipe_1": (764, 122, 404, 18.0), "Pipe_2": (935.5, 126, 423, 16.0)}      # u, top v, bottom v, radius
BRACKET = [(865, 224), (915, 223), (919, 220), (953, 220), (957, 224), (1001, 224), (1001, 245),
           (957, 245), (953, 248), (919, 248), (915, 245), (865, 246)]

# insulation: height, outline. Later ones lie higher where they meet
FLUFF = {
    "Left_Top": (0.040, [(253, 130), (273, 124), (300, 128), (322, 121), (340, 124), (357, 130), (377, 121),
                         (402, 125), (422, 121), (435, 128), (439, 145), (428, 157), (434, 173), (439, 190),
                         (433, 213), (438, 237), (439, 276), (400, 275), (392, 252), (380, 213), (366, 175),
                         (346, 188), (318, 192), (292, 201), (266, 192), (272, 180), (284, 172), (262, 161),
                         (244, 161), (246, 150), (260, 141)]),
    "Left_Main": (0.052, [(113, 132), (141, 124), (175, 122), (202, 124), (219, 131), (224, 144), (238, 157),
                          (255, 173), (265, 193), (275, 214), (262, 231), (253, 251), (238, 269), (218, 261),
                          (200, 268), (188, 284), (172, 291), (156, 280), (138, 273), (126, 260), (128, 241),
                          (144, 233), (139, 216), (132, 205), (141, 191), (143, 172), (151, 162), (138, 157),
                          (122, 150), (112, 142)]),
    "Left_Corner": (0.030, [(138, 312), (157, 309), (168, 330), (188, 338), (202, 354), (216, 368), (219, 379),
                            (202, 394), (198, 424), (147, 424), (139, 394), (143, 366), (135, 348)]),
    "Left_Low": (0.040, [(328, 276), (354, 271), (368, 280), (391, 275), (414, 286), (438, 291), (439, 322),
                         (428, 335), (432, 362), (436, 386), (402, 380), (377, 386), (370, 368), (358, 359),
                         (345, 347), (332, 360), (315, 364), (298, 355), (296, 340), (308, 329), (320, 318),
                         (316, 305), (331, 292)]),
    "Left_Middle": (0.060, [(262, 224), (285, 212), (305, 217), (326, 220), (322, 241), (306, 255), (290, 264),
                            (286, 284), (302, 293), (310, 287), (292, 311), (277, 325), (284, 348), (266, 355),
                            (250, 351), (240, 362), (232, 372), (226, 352), (216, 338), (199, 330), (198, 316),
                            (213, 309), (205, 292), (214, 281), (234, 279), (247, 266), (259, 251), (254, 235)]),
    "Mid_Top": (0.032, [(495, 132), (512, 124), (530, 132), (550, 137), (574, 134), (580, 157), (571, 163),
                        (553, 158), (543, 166), (550, 181), (548, 197), (557, 208), (551, 219), (537, 229),
                        (518, 233), (510, 224), (502, 220), (496, 209), (495, 196), (504, 182), (495, 176),
                        (498, 159), (492, 146)]),
    "Mid_Main": (0.048, [(627, 142), (641, 130), (668, 132), (672, 156), (680, 167), (669, 179), (657, 184),
                         (648, 201), (628, 205), (608, 211), (597, 221), (609, 231), (628, 246), (642, 263),
                         (659, 279), (663, 301), (649, 308), (637, 315), (625, 309), (612, 304), (598, 298),
                         (586, 281), (572, 273), (564, 281), (575, 297), (570, 312), (550, 322), (530, 318),
                         (515, 325), (503, 317), (498, 303), (506, 286), (514, 279), (509, 266), (522, 262),
                         (537, 248), (540, 238), (551, 229), (557, 212), (574, 202), (580, 189), (591, 179),
                         (603, 166), (616, 152)]),
    "Lower": (0.028, [(544, 692), (556, 682), (571, 688), (577, 700), (589, 714), (601, 723), (608, 732),
                      (624, 737), (637, 746), (645, 785), (544, 785)]),
    "Right": (0.048, [(1273, 144), (1283, 130), (1303, 134), (1321, 125), (1347, 123), (1385, 126),
                      (1385, 276), (1364, 284), (1347, 268), (1341, 246), (1343, 220), (1329, 202),
                      (1312, 190), (1300, 186), (1296, 172), (1280, 162)]),
}

DUST = [
    [(272, 262), (283, 247), (300, 242), (318, 245), (329, 257), (326, 271), (311, 281), (297, 292),
     (280, 293), (270, 282), (269, 271)],
    [(326, 235), (336, 223), (355, 220), (369, 228), (378, 242), (377, 256), (364, 267), (349, 269),
     (334, 258), (326, 247)],
    [(655, 199), (665, 171), (680, 157), (694, 156), (708, 166), (714, 180), (704, 194), (687, 198),
     (673, 197), (661, 206), (649, 201)],
    [(511, 340), (520, 331), (535, 327), (546, 332), (553, 345), (549, 352), (536, 363), (529, 367),
     (514, 357), (509, 348)],
]

TRINKETS = {
    "Match": [(644, 445), (649, 442), (653, 446), (671, 490), (667, 494), (663, 491), (648, 451)],
    "Screw": [(681, 443), (687, 436), (694, 437), (697, 443), (722, 467), (722, 473), (716, 474),
              (691, 453), (683, 450)],
    "Clip_Lower": [(659, 508), (666, 498), (682, 477), (689, 470), (695, 469), (698, 474), (695, 481),
                   (678, 505), (670, 515), (662, 515)],
    "Clip_Right": [(1267, 249), (1274, 244), (1282, 246), (1283, 253), (1275, 271), (1263, 301),
                   (1255, 308), (1246, 308), (1242, 302), (1243, 295), (1250, 279), (1260, 257)],
}
SCREWHEAD = (1207, 222, 13)

STICKS = {   # name: tone, width, height, path
    "Pin_1": ((176, 150, 108), 4, 0.006, [(546, 529), (561, 507), (578, 484)]),
    "Pin_2": ((166, 140, 100), 4, 0.009, [(554, 515), (588, 538), (626, 563)]),
    "Wire_1": ((122, 104, 76), 3.2, 0.012, [(1228, 188), (1258, 181), (1289, 175)]),
    "Wire_2": ((122, 104, 76), 3.2, 0.009, [(1238, 187), (1262, 196), (1289, 207)]),
    "Wire_3": ((122, 104, 76), 3.2, 0.011, [(1284, 195), (1272, 220), (1258, 246)]),
    "Wire_4": ((122, 104, 76), 3.2, 0.007, [(1227, 243), (1250, 252), (1274, 261)]),
}

CREAM, WHITE, BLACK = (198, 180, 128), (200, 195, 180), (54, 54, 52)
COPPER, RED, TIE = (146, 94, 66), (124, 60, 50), (132, 82, 58)
# name: tones along the run, width, default height, path of (u, v) or (u, v, height)
CABLES = {
    "Cable_Cream": ([CREAM, CREAM, WHITE, WHITE, WHITE], 11, 0.108, [
        (92, 259, 0.095), (106, 266, 0.085), (130, 270, 0.075), (160, 283, 0.060), (190, 303, 0.032),
        (220, 322, 0.026), (250, 345, 0.026), (282, 365, 0.040), (320, 384, 0.075), (362, 398, 0.100),
        (420, 408), (470, 405), (500, 398), (540, 391), (580, 382), (620, 373), (660, 366), (700, 361),
        (740, 358), (780, 360), (820, 355), (860, 352), (900, 351), (960, 352), (1020, 351), (1070, 360),
        (1100, 366), (1140, 375), (1180, 383), (1220, 389), (1260, 394), (1300, 395), (1330, 390),
        (1360, 384), (1395, 377)]),
    "Cable_White_1": ([CREAM, WHITE, WHITE], 9.5, 0.104, [
        (94, 268, 0.088), (112, 280, 0.084), (140, 303, 0.080), (170, 328, 0.078), (205, 352, 0.080),
        (245, 372, 0.085), (300, 393, 0.095), (362, 411), (420, 420), (470, 420), (520, 415), (560, 406),
        (600, 394), (640, 383), (700, 372), (760, 366), (820, 362), (860, 366), (900, 374), (930, 380),
        (960, 388), (990, 391), (1020, 385), (1050, 374), (1090, 356), (1120, 347), (1160, 338),
        (1200, 332), (1230, 331), (1260, 337), (1300, 349), (1340, 364), (1395, 380)]),
    "Cable_White_2": ([WHITE, (170, 165, 150)], 8, 0.092, [
        (700, 378, 0.090), (800, 372), (870, 372), (940, 374), (980, 368), (1040, 361), (1120, 364),
        (1190, 361), (1240, 350), (1290, 340), (1340, 331), (1395, 320)]),
    "Cable_Black_Top": ([BLACK, BLACK], 10, 0.113, [
        (697, 355), (730, 342), (760, 334), (800, 330), (840, 330), (880, 334), (920, 340), (960, 347),
        (990, 356), (1020, 364), (1060, 370), (1100, 376), (1135, 377), (1180, 372), (1240, 360, 0.095),
        (1300, 356, 0.090)]),
    "Cable_Black_Main": ([BLACK, BLACK], 11, 0.100, [
        (91, 255, 0.090), (110, 266, 0.088), (140, 287, 0.086), (170, 308, 0.084), (200, 331, 0.084),
        (220, 348, 0.085), (240, 364, 0.088), (270, 382, 0.090), (300, 396, 0.095), (330, 410),
        (362, 421), (420, 428), (480, 429), (520, 424), (580, 413), (620, 400), (660, 388), (700, 375),
        (730, 373), (780, 368), (830, 369), (860, 376), (900, 385), (940, 392), (970, 394), (1000, 386),
        (1030, 374), (1060, 356), (1100, 344), (1140, 333), (1180, 326), (1220, 323), (1260, 323),
        (1300, 329), (1340, 340), (1395, 356)]),
    "Cable_Black_Left": ([BLACK, BLACK], 9, 0.082, [
        (93, 262, 0.088), (130, 274), (170, 298), (200, 321), (230, 346), (262, 368), (300, 387),
        (340, 404), (380, 415, 0.095)]),
    "Cable_Copper_1": ([COPPER, COPPER], 4.5, 0.097, [
        (250, 374, 0.075), (300, 402), (330, 421), (360, 433), (400, 437), (450, 434), (490, 427),
        (530, 418), (570, 408), (610, 397), (650, 386), (697, 373), (720, 381), (760, 389), (800, 389),
        (840, 384), (870, 383), (910, 388), (950, 386, 0.090)]),
    "Cable_Copper_2": ([COPPER, COPPER], 4.5, 0.097, [
        (697, 362), (760, 366), (800, 360), (860, 360), (900, 365), (940, 372), (980, 375), (1030, 362),
        (1080, 354), (1120, 351), (1160, 356), (1200, 364), (1240, 368), (1270, 364), (1300, 355),
        (1340, 342), (1395, 332)]),
    "Cable_Lead": ([BLACK, BLACK], 5.5, 0.112, [
        (626, 299, 0.035), (645, 314, 0.050), (662, 321, 0.070), (678, 332, 0.092), (688, 342),
        (698, 356)]),
    "Cable_Drop": ([BLACK, BLACK], 9, 0.080, [
        (1047, 116, 0.055), (1047, 145, 0.060), (1052, 173), (1060, 205), (1064, 245), (1060, 277),
        (1053, 303), (1043, 329), (1031, 350, 0.095), (1018, 366, 0.092)]),
    "Cable_Drop_Cream": ([(180, 160, 128), (160, 140, 110)], 9, 0.045, [
        (1047, 117), (1040, 137), (1027, 160), (1010, 186)]),
    "Cable_Drop_Cream_Cut": ([(190, 172, 140), (190, 172, 140)], 6, 0.030, [
        (1049, 120), (1045, 150), (1038, 172), (1028, 193), (1017, 219)]),
    "Cable_Drop_Copper": ([COPPER, COPPER], 5.5, 0.072, [
        (1011, 185), (999, 202), (982, 231), (966, 263), (955, 297), (951, 325), (950, 350), (948, 372, 0.080)]),
    "Cable_Strut_1": ([(66, 66, 64), BLACK], 7, 0.035, [(180, 428, 0.012), (196, 400), (214, 378), (232, 358)]),
    "Cable_Strut_2": ([(66, 66, 64), BLACK], 6, 0.025, [(246, 428, 0.012), (257, 408), (272, 386), (286, 374)]),
    "Loop_Black": ([BLACK, BLACK], 8, 0.040, [
        (534, 566), (545, 572), (563, 580), (579, 593), (593, 611), (605, 632), (614, 656), (620, 681),
        (625, 705), (625, 726), (621, 746), (615, 770), (610, 795)]),
    "Loop_White_1": ([(150, 148, 144), WHITE], 6, 0.044, [
        (534, 578), (544, 584), (561, 593), (577, 604), (591, 621), (601, 645), (608, 668), (614, 695),
        (617, 720), (616, 744), (611, 770), (606, 795)]),
    "Loop_White_2": ([WHITE, WHITE], 6.5, 0.036, [
        (612, 660), (621, 676), (625, 690), (633, 707), (642, 723), (651, 741), (658, 761), (665, 790)]),
    "Loop_Red": ([RED, RED], 5.5, 0.048, [
        (540, 580), (560, 593), (579, 614), (592, 640), (599, 666), (604, 695), (608, 720), (606, 746),
        (600, 773), (596, 795)]),
    "Loop_Thin": ([(120, 70, 52), (120, 70, 52)], 3.8, 0.038, [
        (540, 628), (551, 636), (556, 652), (561, 668), (573, 681), (588, 694), (598, 710), (602, 732),
        (600, 750, 0.020)]),
    "Tie_1": ([TIE, TIE], 5, 0.124, [(692, 348, 0.104), (695, 357), (699, 374), (702, 386, 0.098)]),
    "Tie_2": ([TIE, TIE], 4.5, 0.123, [(699, 346, 0.104), (703, 356), (707, 373), (709, 384, 0.098)]),
}

RAIL, RUNG = (124, 78, 52), (188, 142, 102)


def along(path, key, x):
    """Point on a polyline where coordinate `key` equals x."""
    pts = sorted(path, key=lambda p: p[key])
    xs = [p[key] for p in pts]
    other = float(np.interp(x, xs, [p[1 - key] for p in pts]))
    return (x, other) if key == 0 else (other, x)


def ladder(rail_a, rail_b, key, at, slant=0.0, z=(0.108, 0.108), frame=()):
    """Rails as polylines; rungs where coordinate `key` takes the values in `at`."""
    rungs = [(along(rail_a, key, x), along(rail_b, key, x + slant)) for x in at]
    return dict(rails=[rail_a, rail_b], rungs=rungs, z=z, frame=list(frame))


LADDERS = {
    "Ladder_A": ladder([(372, 256), (441, 240), (500, 243), (542, 247)],
                       [(397, 276), (440, 273), (500, 278), (536, 282)], 0,
                       [453, 466, 478, 490, 502, 513, 524, 533]),
    "Ladder_B": ladder([(741, 253), (800, 250), (854, 249)], [(739, 279), (800, 277), (858, 276)], 0,
                       [746, 757, 770, 784, 797, 809, 822, 838]),
    "Ladder_C": ladder([(856, 279), (900, 281), (956, 282)], [(849, 312), (900, 311), (958, 312)], 0,
                       [865, 871, 878, 885, 892, 899, 907, 914, 922, 930, 938]),
    "Ladder_D": ladder([(1080, 85), (1070, 193), (1064, 293), (1063, 378)],
                       [(1109, 87), (1102, 193), (1095, 293), (1086, 378)], 1,
                       [95, 109, 124, 135, 147, 158, 170, 182, 192, 204, 215, 227, 240, 251, 265, 277,
                        287, 299, 312, 324, 337], z=(0.106, 0.126)),
    "Ladder_E": ladder([(358, 385), (417, 381), (475, 379)], [(361, 421), (417, 416), (471, 411)], 0,
                       [365, 373, 380, 388, 396, 404, 412, 420, 428, 437, 448, 456, 464], z=(0.126, 0.126)),
    "Ladder_F": ladder([(752, 340), (744, 400), (742, 470), (737, 567), (736, 667), (737, 775)],
                       [(781, 340), (776, 400), (772, 470), (766, 567), (767, 667), (771, 775)], 1,
                       [355, 367, 380, 396, 410, 422, 432, 443, 453, 463, 473, 483, 493, 503, 514, 526,
                        537, 548, 558, 570, 582, 602, 612, 622, 632, 642, 652, 662, 676, 687, 697, 707,
                        717, 726, 735, 744, 753, 762], z=(0.122, 0.030)),
}
LADDERS["Ladder_G"] = dict(
    rails=[[(574, 623), (615, 599), (657, 573), (676, 562)], [(593, 647), (635, 626), (678, 603), (690, 595)]],
    rungs=[((590, 614), (602, 641)), ((600, 608), (612, 636)), ((609, 603), (621, 630)),
           ((617, 598), (630, 626)), ((626, 593), (639, 621)), ((635, 587), (648, 616)),
           ((645, 581), (658, 611))],
    z=(0.062, 0.030),
    frame=[((657, 571), (677, 562)), ((677, 562), (691, 595)), ((659, 570), (677, 603))])


# ---------------------------------------------------------------- painting out
def line_mask(path, radius, mask):
    """Marks pixels within `radius` of a polyline."""
    pts = [(p[0], p[1]) for p in path]
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        u0, u1 = max(int(min(ax, bx) - radius - 1), 0), min(int(max(ax, bx) + radius + 2), IW)
        v0, v1 = max(int(min(ay, by) - radius - 1), 0), min(int(max(ay, by) + radius + 2), IH)
        if u1 <= u0 or v1 <= v0:
            continue
        uu, vv = np.meshgrid(np.arange(u0, u1) + 0.5, np.arange(v0, v1) + 0.5)
        dx, dy = bx - ax, by - ay
        L2 = dx * dx + dy * dy or 1.0
        t = np.clip(((uu - ax) * dx + (vv - ay) * dy) / L2, 0, 1)
        mask[v0:v1, u0:u1] |= np.hypot(uu - ax - t * dx, vv - ay - t * dy) <= radius


def grow(mask, n):
    for _ in range(n):
        mask = mask | np.roll(mask, 1, 0) | np.roll(mask, -1, 0) | np.roll(mask, 1, 1) | np.roll(mask, -1, 1)
    return mask


def polys_mask(polys, n=0):
    m = np.zeros((IH, IW), bool)
    for poly in polys:
        m |= raster(poly, FULL)
    return grow(m, n)


def overlay_mask():
    """Everything strung over the rest: cables, ties and ladders."""
    m = np.zeros((IH, IW), bool)
    for name, (_, width, _, path) in CABLES.items():
        line_mask(path, width / 2 + 3, m)
    for d in LADDERS.values():
        for rail in d["rails"]:
            line_mask(rail, 5, m)
        for a, b in d["rungs"] + d["frame"]:
            dx, dy = b[0] - a[0], b[1] - a[1]
            L = math.hypot(dx, dy)
            ex, ey = dx / L * 5, dy / L * 5
            line_mask([(a[0] - ex, a[1] - ey), (b[0] + ex, b[1] + ey)], 4.5, m)
    return m


def paint_out(img, mask, zones):
    """Fills masked pixels of each zone with its own open pixels, along the grain.

    `zones` holds (region mask, grain axis). A line with nothing open borrows from
    the nearest line that has.
    """
    pingpong = lib["pingpong"]
    out = img.copy()
    for region, axis in zones:
        todo = mask & region
        if not todo.any():
            continue
        free = region & ~mask
        src, t_, f_ = img, todo, free
        o = out
        if axis == "y":
            src, o = img.transpose(1, 0, 2), out.transpose(1, 0, 2)
            t_, f_ = todo.T, free.T
        left = np.zeros(t_.shape, bool)
        for r in range(t_.shape[0]):
            need = np.nonzero(t_[r])[0]
            if not len(need):
                continue
            open_ = np.nonzero(f_[r])[0]
            if len(open_) < 6:
                left[r, need] = True
                continue
            for run in np.split(need, np.nonzero(np.diff(need) > 1)[0] + 1):
                a, b = run[0], run[-1] + 1
                lo = open_[open_ < a][::-1]               # nearest first
                hi = open_[open_ >= b]
                # mirror in from each side: the pixel k past an edge takes the k-th open one
                sides = [(d[:90], k) for d, k in ((lo, run - a), (hi, b - 1 - run)) if len(d) >= 6]
                if not sides:
                    sides = [(lo, run - a) if len(lo) > len(hi) else (hi, b - 1 - run)]
                vals = [src[r, [d[pingpong(int(i), len(d))] for i in k]] for d, k in sides]
                if len(vals) == 2:
                    t = np.linspace(0, 1, len(run))[:, None]
                    t = t * t * (3 - 2 * t)
                    o[r, run] = vals[0] * (1 - t) + vals[1] * t
                else:
                    o[r, run] = vals[0]
        if left.any():
            known = (f_ | (t_ & ~left)).copy()
            todo_rows = np.nonzero(left.any(1))[0]
            for r in todo_rows:
                for c in np.nonzero(left[r])[0]:
                    col = np.nonzero(known[:, c])[0]
                    if len(col):
                        o[r, c] = o[col[np.argmin(np.abs(col - r))], c]
    return np.clip(out, 0, 1).astype(np.float32)


def box_sum(a, r):
    """Sum over a square of radius r about each pixel."""
    s = np.pad(a, ((r + 1, r), (r + 1, r)) + ((0, 0),) * (a.ndim - 2)).cumsum(0).cumsum(1)
    n = 2 * r + 1
    return s[n:, n:] - s[:-n, n:] - s[n:, :-n] + s[:-n, :-n]


def patch_fill(img, mask, region, patch):
    """Lays a mirrored tile of open painting over masked pixels, toned to its surroundings."""
    todo = mask & region
    u0, v0, u1, v1 = patch
    tile = img[v0:v1, u0:u1]
    pingpong = lib["pingpong"]
    rows = [pingpong(v - v0, v1 - v0) for v in range(IH)]
    cols = [pingpong(u - u0, u1 - u0) for u in range(IW)]
    laid = tile[np.ix_(rows, cols)]
    free = (region & ~mask).astype(np.float64)
    local = np.zeros(img.shape, np.float64)
    local[:] = tile.mean((0, 1))
    for r in (110, 55):                           # nearer surroundings win where there are any
        count = box_sum(free, r)
        near = box_sum(img * free[..., None], r) / np.maximum(count, 1)[..., None]
        k = np.clip(count / (r * r * 0.3), 0, 1)[..., None]
        local = local * (1 - k) + near * k
    toned = laid * np.clip(local / tile.mean((0, 1)), 0.5, 1.7)
    soft = np.clip(box_sum(todo.astype(np.float64), 2) / 12, 0, 1) * region
    soft = np.where(todo, 1.0, soft)[..., None]
    return np.clip(img * (1 - soft) + toned * soft, 0, 1).astype(np.float32)


def make_textures(photo):
    os.makedirs(TEXDIR, exist_ok=True)
    base = photo[..., :3].copy()
    over = overlay_mask()
    pipes = {n: rect(int(u - r - 1), v0, int(u + r + 2), v1) for n, (u, v0, v1, r) in PIPES.items()}
    fluff = [poly for _, poly in FLUFF.values()]
    t = {}

    # back boards: everything else in the cavity is a thing lying on them
    wood = polys_mask([f[1] or f[0] for f in FRAME.values()])
    hide = over | polys_mask(fluff + DUST, 5) | polys_mask(list(pipes.values()) + [BRACKET], 5)
    hide |= polys_mask(list(TRINKETS.values()), 4)
    for _, width, _, path in STICKS.values():
        line_mask(path, width / 2 + 3, hide)
    hide = grow(hide, 3)                          # take the painted shadows too
    cells = polys_mask([rect(*c) for c in CELLS]) & ~wood
    upper = polys_mask([rect(0, 0, IW, 424)])
    boards = patch_fill(base, hide, cells & upper, (700, 254, 742, 322))
    boards = patch_fill(boards, hide, cells & ~upper, (684, 612, 726, 660))
    t["boards"] = save_tex("boards", boards)

    head = (SCREWHEAD[0], SCREWHEAD[1])
    uu, vv = np.meshgrid(np.arange(IW) + 0.5, np.arange(IH) + 0.5)
    wood_hide = grow(over, 4) | (np.hypot(uu - head[0], vv - head[1]) < SCREWHEAD[2] + 3)
    frame_zones = [(polys_mask([f[1] or f[0]]), f[3]) for f in FRAME.values()]
    frame_zones += [(polys_mask([q]), "y") for q in WALL_FACE]
    t["frame"] = save_tex("frame", paint_out(base, wood_hide, frame_zones))

    # a pipe looks alike all along: one clean cross-section covers what is hidden
    tubes = base.copy()
    hidden = grow(over, 2) | polys_mask([BRACKET], 3)
    for poly in pipes.values():
        u0, _, u1, _ = bbox(poly)
        section = np.median(base[140:215, u0:u1], axis=0)
        sel = hidden[:, u0:u1] & polys_mask([poly])[:, u0:u1]
        tubes[:, u0:u1] = np.where(sel[..., None], section[None, :, :], tubes[:, u0:u1])
    t["pipes"] = save_tex("pipes", tubes)

    covered = grow(over, 3) | polys_mask(DUST, 3)
    soft = polys_mask(fluff)
    right = polys_mask([rect(1200, 0, IW, 424)])
    mid = polys_mask([rect(470, 0, 1200, IH)])
    wool = patch_fill(base, covered, soft & ~right & ~mid, (150, 152, 204, 198))
    wool = patch_fill(wool, covered, soft & mid, (598, 176, 642, 206))
    wool = patch_fill(wool, covered, soft & right, (1325, 150, 1370, 200))
    t["fluff"] = save_tex("fluff", wool)
    return t


# ---------------------------------------------------------------- painted solids
def rod_texture(name, tones, rs, w=256, h=48):
    """A painted rod seen from above: dark outline, tone along u, highlight across v."""
    cols = np.array(tones, np.float32) / 255
    x = np.linspace(0, 1, w)
    xs = np.linspace(0, 1, len(cols))
    base = np.stack([np.interp(x, xs, cols[:, i]) for i in range(3)], -1)[None, :, :]
    q = (np.arange(h) + 0.5) / h
    shade = 0.70 + 0.28 * np.sin(q * math.pi) + 0.30 * np.exp(-((q - 0.62) / 0.11) ** 2)
    edge = np.clip((np.abs(q - 0.5) - 0.31) / 0.08, 0, 1)
    shade = shade * (1 - edge) + 0.20 * edge
    grain = lib["value_noise"](rs, w, h, 22, 5) * 0.16 + 0.92
    return save_tex(name, np.clip(base * shade[:, None, None] * grain[..., None], 0, 1).astype(np.float32))


def rod(m, pts, radius, mat, sides=10):
    """Tube whose texture runs along u, with v across it as seen from above."""
    pts = [Vector(p) for p in pts]
    lengths = [0.0]
    for a, b in zip(pts, pts[1:]):
        lengths.append(lengths[-1] + (b - a).length)
    total = lengths[-1] or 1.0
    rings = []
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        side = d.cross(Vector((0, 0, 1)))
        side = side.normalized() if side.length > 1e-6 else Vector((1, 0, 0))
        up = side.cross(d).normalized()
        ring = []
        for k in range(sides + 1):
            a = math.tau * k / sides
            ring.append((p + (side * math.cos(a) + up * math.sin(a)) * radius,
                         (lengths[i] / total, 0.5 + 0.5 * math.cos(a))))
        rings.append(ring)
    for r0, r1 in zip(rings, rings[1:]):
        for k in range(sides):
            quad = [r0[k], r0[k + 1], r1[k + 1], r1[k]]
            m.face([q[0] for q in quad], [q[1] for q in quad], mat)
    for ring, flip, u in ((rings[0], True, 0.0), (rings[-1], False, 1.0)):
        r = ring[:-1][::-1] if flip else ring[:-1]
        m.face([q[0] for q in r], [(u, 0.5 + 0.2 * (q[1][1] - 0.5)) for q in r], mat)


def points(path, z):
    return [P(p[0], p[1], p[2] if len(p) > 2 else z) for p in path]


def build_cables(coll, root, rs):
    for name, (tones, width, z, path) in CABLES.items():
        mat = material(name.lower(), rod_texture(name.lower(), tones, rs), glow=0.12, repeat=False)
        m = Mesh()
        rod(m, smooth_path(points(path, z), 4), px(width / 2, z), mat)
        m.obj(name, coll, root, smooth=True, centre="all")


def build_sticks(coll, root, rs):
    for name, (tone, width, z, path) in STICKS.items():
        mat = material(name.lower(), rod_texture(name.lower(), [tone, tone], rs, 128), glow=0.1, repeat=False)
        m = Mesh()
        rod(m, smooth_path(points(path, z), 3), px(width / 2, z), mat, sides=8)
        m.obj(name, coll, root, smooth=True, centre="all")


def build_ladders(coll, root, rs):
    rail = material("ladder_rail", rod_texture("ladder_rail", [RAIL, (112, 70, 48), RAIL], rs), glow=0.05,
                    repeat=False)
    rung = material("ladder_rung", rod_texture("ladder_rung", [RUNG, (172, 128, 90)], rs, 96), glow=0.05,
                    repeat=False)
    for name, d in LADDERS.items():
        everything = [p for r in d["rails"] for p in r]
        key = 0 if np.ptp([p[0] for p in everything]) > np.ptp([p[1] for p in everything]) else 1
        lo, hi = min(p[key] for p in everything), max(p[key] for p in everything)

        def height(p):
            return d["z"][0] + (d["z"][1] - d["z"][0]) * (p[key] - lo) / (hi - lo)

        def at(p, lift=0.0):
            return P(p[0], p[1], height(p) + lift)

        m = Mesh()
        for r in d["rails"]:
            rod(m, smooth_path([at(p) for p in r], 3), px(2.7, d["z"][0]), rail, sides=8)
        for a, b in d["rungs"]:
            dx, dy = b[0] - a[0], b[1] - a[1]
            L = math.hypot(dx, dy)
            ex, ey = dx / L * 3.5, dy / L * 3.5          # rungs poke past the rails
            a2, b2 = (a[0] - ex, a[1] - ey), (b[0] + ex, b[1] + ey)
            rod(m, [at(a2, 0.003), at(b2, 0.003)], px(2.4, d["z"][0]), rung, sides=8)
        for a, b in d["frame"]:
            rod(m, [at(a, 0.004), at(b, 0.004)], px(3.4, d["z"][0]), rung, sides=8)
        m.obj(name, coll, root, smooth=True, centre="all")


# ---------------------------------------------------------------- scene parts
def build_boards(coll, root, mats):
    rng = random.Random(root["seed"] + 1)
    for i, (v0, v1) in enumerate(zip(PLANKS, PLANKS[1:])):
        m = Mesh()
        z = rng.uniform(-0.0008, 0.0004)
        prism(m, rect(112, v0 + 0.6, 1392, v1 - 0.6), z - 0.02, z, mats["boards"], mats["dark"], uv_photo)
        m.obj(f"Board_{i + 1}", coll, root, bevel=0.0012, centre="all")
    m = Mesh()                                     # closes the seams between boards
    prism(m, rect(114, 108, 1390, 788), -0.045, -0.03, mats["dark"], mats["dark"], uv_photo)
    m.obj("UnderBoards", coll, root, centre="all")


def build_carpet(coll, root, mats, photo, step=4):
    lum = photo[..., :3].mean(-1)
    for _ in range(2):
        lum = sum(np.roll(lum, d, a) for a in (0, 1) for d in (-2, -1, 0, 1, 2)) / 10
    for name, (u0, v0, u1, v1) in (("Carpet_Left", (96, 455, 484, 788)), ("Carpet_Right", (872, 455, 1392, 788))):
        us = np.linspace(u0, u1, int((u1 - u0) / step) + 1)
        vs = np.linspace(v0, v1, int((v1 - v0) / step) + 1)

        def vert(i, k):
            u, v = us[i], vs[k]
            L = lum[min(int(v), IH - 1), min(int(u), IW - 1)]
            return P(u, v, 0.008 + 0.030 * float(L)), uv_photo(u, v)

        m = Mesh()
        for i in range(len(us) - 1):
            for k in range(len(vs) - 1):
                q = [vert(i, k), vert(i, k + 1), vert(i + 1, k + 1), vert(i + 1, k)]
                m.face([a for a, _ in q], [b for _, b in q], mats["photo"])
        m.obj(name, coll, root, smooth=True, centre="all")


def slab(m, top, base, h, mat, floor=0.0):
    """Timber: near face at height h, sides sloping to `base` on the boards, all from the picture.

    Without `base` the sides drop straight down, to `floor`.
    """
    straight = base is None
    base = top if straight else base
    area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(top, top[1:] + top[:1]))
    if area > 0:
        top, base = top[::-1], base[::-1]
    t = [P(u, v, h) for u, v in top]
    b = [Vector((q.x, q.y, floor)) for q in t] if straight else [P(u, v, floor) for u, v in base]
    m.face(t, [uv_photo(*p) for p in top], mat)
    m.face(b[::-1], [uv_photo(*p) for p in base[::-1]], mat)
    for i in range(len(top)):
        j = (i + 1) % len(top)
        m.face([t[i], b[i], b[j], t[j]],
               [uv_photo(*top[i]), uv_photo(*base[i]), uv_photo(*base[j]), uv_photo(*top[j])], mat)


def build_frame(coll, root, mats):
    for name, (top, base, h, _) in FRAME.items():
        m = Mesh()
        slab(m, top, base, h, mats["frame"])
        m.obj(name, coll, root, bevel=0.0025, centre="all")

    left, right = HOLES
    lower = ([(1385, 57), (1118, 57)] + [p for p in right[::-1] if p[1] < 57]
             + [(1061, 57), (346, 57)] + [p for p in left[::-1] if 30 < p[1] < 57] + [(279, 57)])
    m = Mesh()
    # thin, so no side walls show inside the holes
    slab(m, [(73, 57), (-12, -10), (1385, -10)] + lower, None, H_MOULD, mats["frame"], floor=H_MOULD - 0.003)
    # the lip falling from the moulding to the top plate, broken by the holes
    for u0, u1 in ((73, 279), (346, 1061), (1118, 1385)):
        lip = [(u0, 57), (u1, 57), (u1, 65.5), (max(u0, 92), 65.5)]
        pts = [P(u0, 57, H_MOULD), P(lip[3][0], 65.5, H_WOOD), P(u1, 65.5, H_WOOD), P(u1, 57, H_MOULD)]
        m.face(pts, [uv_photo(*lip[0]), uv_photo(*lip[3]), uv_photo(*lip[2]), uv_photo(*lip[1])], mats["frame"])
    m.obj("Moulding_Top", coll, root, centre="all")

    m = Mesh()
    slab(m, [(-12, -10), (73, 57), (73, 785), (-12, 785)], None, H_MOULD, mats["frame"])
    for q in WALL_FACE:
        z = (H_MOULD, H_MOULD, 0.0, 0.0)
        m.face([P(u, v, h) for (u, v), h in zip(q, z)], [uv_photo(*p) for p in q], mats["frame"])
    m.obj("Moulding_Left", coll, root, centre="all")

    # grey behind the chewed holes, off by default so they render as openings
    for n, hole in enumerate(HOLES, 1):
        m = Mesh()
        prism(m, hole, -0.004, -0.002, mats["photo"], mats["dark"], uv_photo)
        ob = m.obj(f"HoleFill_{n}", coll, root, centre="all")
        ob.hide_render = True
        ob.hide_set(True)


def build_pipes(coll, root, mats):
    for name, (u, v0, v1, r) in PIPES.items():
        z = px(r) + 0.001
        pts = [P(u, v, z) for v in np.linspace(v0, v1, 12)]
        m = Mesh()
        lib["tube"](m, pts, px(r, z), mats["pipes"], sides=28, uvf=uv_photo)
        m.obj(name, coll, root, smooth=False, centre="all")

    u, r = PIPES["Pipe_2"][0], PIPES["Pipe_2"][3]
    top = px(r) * 2 + 0.001
    m = Mesh()
    prism(m, [(865, 224), (919, 223), (919, 246), (865, 246)], 0.001, 0.008, mats["photo"], mats["dark"], uv_photo)
    prism(m, [(953, 223), (1001, 224), (1001, 245), (953, 246)], 0.001, 0.008, mats["photo"], mats["dark"], uv_photo)
    us = np.linspace(915, 956, 22)

    def arch(a, v):
        t = min(abs(a - u) / (r + 4), 1.0)
        h = 0.006 + (top - 0.001) * math.sqrt(max(1 - t ** 4, 0))
        return P(a, v, h), uv_photo(a, v)

    for a, b in zip(us, us[1:]):
        q = [arch(a, 220.5), arch(a, 247.5), arch(b, 247.5), arch(b, 220.5)]
        m.face([p for p, _ in q], [t for _, t in q], mats["photo"])
    m.obj("Pipe_Bracket", coll, root, centre="all")


def edge_distance(poly, pts):
    d = np.full(len(pts), 1e9)
    for (ax, ay), (bx, by) in zip(poly, poly[1:] + poly[:1]):
        dx, dy = bx - ax, by - ay
        t = np.clip(((pts[:, 0] - ax) * dx + (pts[:, 1] - ay) * dy) / (dx * dx + dy * dy or 1), 0, 1)
        d = np.minimum(d, np.hypot(pts[:, 0] - ax - t * dx, pts[:, 1] - ay - t * dy))
    return d


def mound(m, poly, h, mat, lum, base=0.002, ramp=22.0, relief=0.8, step=4.5, rng=None):
    """Soft lump over a traced outline; brighter paint stands higher."""
    inside = lib["inside"]
    area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(poly, poly[1:] + poly[:1]))
    ring = []
    for a, b in zip(poly, poly[1:] + poly[:1]):
        n = max(int(math.hypot(b[0] - a[0], b[1] - a[1]) / step), 1)
        ring += [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(n)]
    if area > 0:                 # counter-clockwise once v points up
        ring = ring[::-1]
    u0, v0, u1, v1 = bbox(poly)
    inner = []
    for j, v in enumerate(np.arange(v0 + step / 2, v1, step)):
        for u in np.arange(u0 + (j % 2) * step / 2, u1, step):
            u2 = u + (rng.uniform(-1, 1) if rng else 0)
            if inside(poly, u2, v):
                inner.append((u2, v))
    if inner:
        keep = edge_distance(poly, np.array(inner)) > step * 0.45
        inner = [p for p, k in zip(inner, keep) if k]
    flat = [Vector((u, -v)) for u, v in ring + inner]
    n = len(ring)
    verts, _, faces = delaunay_2d_cdt(flat, [], [list(range(n))], 1, 1e-4)[:3]
    uvs = np.array([(p.x, -p.y) for p in verts])
    t = np.clip(edge_distance(poly, uvs) / ramp, 0, 1)
    L = lum[np.clip(uvs[:, 1].astype(int), 0, IH - 1), np.clip(uvs[:, 0].astype(int), 0, IW - 1)]
    z = base + h * np.sqrt(1 - (1 - t) ** 2) * (1 - relief / 2 + relief * L)
    pos = [P(u, v, zz) for (u, v), zz in zip(uvs, z)]
    for f in faces:
        m.face([pos[i] for i in f], [uv_photo(*uvs[i]) for i in f], mat)


def build_fluff(coll, root, mats, photo):
    rng = random.Random(root["seed"] + 3)
    lum = photo[..., :3].mean(-1)
    for _ in range(2):
        lum = sum(np.roll(lum, d, a) for a in (0, 1) for d in (-3, -1, 0, 1, 3)) / 10
    lum = np.clip((lum - 0.15) / 0.55, 0, 1)
    for name, (h, poly) in FLUFF.items():
        m = Mesh()
        mound(m, poly, h, mats["fluff"], lum, rng=rng)
        m.obj(f"Insulation_{name}", coll, root, smooth=True, centre="all")
    for n, poly in enumerate(DUST, 1):
        cu = sum(p[0] for p in poly) / len(poly)
        cv = sum(p[1] for p in poly) / len(poly)
        under = [h for h, q in FLUFF.values() if lib["inside"](q, cu, cv)]
        base = max(under) * 0.85 if under else 0.002
        m = Mesh()
        mound(m, poly, 0.022, mats["photo"], lum, base=base, ramp=14, relief=0.4, rng=rng)
        m.obj(f"Dust_{n}", coll, root, smooth=True, centre="all")


def build_trinkets(coll, root, mats):
    for name, poly in TRINKETS.items():
        m = Mesh()
        prism(m, poly, 0.001, 0.011, mats["photo"], mats["dark"], uv_photo)
        m.obj(name, coll, root, bevel=0.002, centre="all")
    u, v, r = SCREWHEAD
    ring = [(u + r * math.cos(a), v + r * math.sin(a)) for a in np.linspace(0, math.tau, 24, endpoint=False)]
    m = Mesh()
    prism(m, ring, H_WOOD, H_WOOD + 0.009, mats["photo"], mats["dark"], uv_photo)
    m.obj("ScrewHead", coll, root, bevel=0.003, centre="all")


def build_reference(coll, root, photo_img):
    z = -0.09
    ref = bpy.data.objects.new(BASE + "BaseImage", None)
    ref.empty_display_type = "IMAGE"
    ref.data = photo_img
    ref.empty_display_size = IW * S * (CAMH - z) / CAMH
    ref.location = (0, 0, z)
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
    bg.image = photo_img
    bg.alpha = 0.5
    bg.display_depth = "FRONT"
    cam.show_background_images = False
    co = bpy.data.objects.new(BASE + "Camera", cam)
    co.location = (0, 0, CAMH)
    co.parent = root
    coll.objects.link(co)


# ---------------------------------------------------------------- build
def purge():
    """Deletes every Banana resource: render scene, objects, data, textures."""
    sc = bpy.data.scenes.get(BASE + "Render")
    if sc:
        bpy.data.scenes.remove(sc)
    top = bpy.data.collections.get("Banana")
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
    for img in list(d.images):
        path = os.path.normcase(os.path.normpath(bpy.path.abspath(img.filepath)))
        if path == os.path.normcase(lib["PHOTO"]):
            d.images.remove(img)
    if os.path.isdir(TEXDIR):
        for f in os.listdir(TEXDIR):
            if f.lower().endswith(".png"):
                os.remove(os.path.join(TEXDIR, f))


def build(seed=1):
    parent = bpy.data.collections["Underfoot"]
    existing = bpy.data.collections.get("Banana")
    if existing and existing.name not in parent.children:
        raise RuntimeError("A 'Banana' collection exists outside Underfoot; not touching it")
    old = bpy.data.objects.get(BASE + "Root")
    placed = (old.location.copy(), old.rotation_euler.copy(), old.scale.copy()) if old else None
    purge()
    os.makedirs(TEXDIR, exist_ok=True)
    shutil.copyfile(SOURCE, lib["PHOTO"])         # under a name that says it is a picture
    top = bpy.data.collections.new("Banana")
    parent.children.link(top)
    sub = {}
    for n in ("Reference", "Floor", "Walls", "Pipes", "Insulation", "Cables", "Ladders", "Props"):
        sub[n] = bpy.data.collections.new("Banana_" + n)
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

    photo_img, photo = lib["load_photo"]()
    photo_img.filepath = bpy.path.relpath(lib["PHOTO"])
    tex = make_textures(photo)
    mats = {k: material(k, v, glow=0.06, repeat=False) for k, v in tex.items()}
    mats["photo"] = material("photo", photo_img, glow=0.1, repeat=False)
    mats["dark"] = material("dark", save_tex("dark", np.full((4, 4, 3), (0.09, 0.06, 0.04), np.float32)))
    rs = np.random.default_rng(seed)

    build_reference(sub["Reference"], root, photo_img)
    build_boards(sub["Floor"], root, mats)
    build_carpet(sub["Floor"], root, mats, photo)
    build_frame(sub["Walls"], root, mats)
    build_pipes(sub["Pipes"], root, mats)
    build_fluff(sub["Insulation"], root, mats, photo)
    build_cables(sub["Cables"], root, rs)
    build_ladders(sub["Ladders"], root, rs)
    build_trinkets(sub["Props"], root, mats)
    build_sticks(sub["Props"], root, rs)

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
    """The Banana map alone, evenly lit on a transparent film. F12 in it gives the map."""
    top = bpy.data.collections["Banana"]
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
