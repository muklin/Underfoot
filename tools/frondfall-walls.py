"""Builds art/Villages/Frondfall/frondfall-walls.json (pixels of the 1344x756 pictures) from the traced walls.

    python tools/frondfall-walls.py [overlay_dir]

Sub: art/Villages/Frondfall/frondfall-sub-lines.json, lines along the edge of the dirt path (where the path ends, not where the
picture stops): the GM's own strokes for the upper and left edges, the rest traced by eye in the same way. Behind: the
tunnel floor, platforms and bridges of frondfall_behind.png, drawn by eye as thick lines and ellipses, then outlined.
Links between levels: squares chosen by eye (see LINKS).
"""
import json
import os
import sys

import cv2
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = os.path.join(ROOT, "art", "Villages", "Frondfall")
W, H = 1344, 756

# behind: tunnel floor centre line and width, bridges (centre line, width), platforms (centre, radii)
TUNNEL = ([(62, 224), (95, 200), (130, 186), (170, 174), (210, 166), (250, 158), (290, 150), (330, 141), (370, 128),
           (410, 118), (450, 113), (500, 118), (550, 125), (600, 122), (640, 108), (680, 88), (720, 68), (760, 58),
           (800, 55), (850, 58), (900, 62), (950, 70), (1000, 85), (1035, 108), (1070, 126), (1100, 140), (1150, 146),
           (1200, 142), (1240, 135), (1268, 122)], 32)
BRIDGES = [
    ([(72, 222), (88, 262), (108, 298)], 20),      # tunnel end down to the first deck
    ([(160, 341), (215, 345), (268, 351)], 18),    # first deck east, out to the litter
    ([(128, 378), (122, 405), (108, 428), (98, 448)], 20),   # first deck to the second
    ([(84, 551), (100, 580), (118, 604)], 18),     # second deck to the third
]
PLATFORMS = [((78, 234), (26, 22)), ((144, 349), (42, 46)), ((100, 495), (36, 50)), ((130, 648), (50, 52))]
# Crossings between levels. Each side has a one-square trigger and a one-square landing, as [x, y] pixels of the top-left of a 28 px
# square. Stepping on a trigger sends the token to the landing of the other side, beside that side's own trigger, so a step
# straight back returns. Positions are as the GM moved them in Foundry (read back 2026-12-12); the two right-hand tunnel
# mouths are new, placed by eye from the GM's circles on the tunnel picture.
# The crossings are the GM's, read back from Foundry into frondfall-foundry.json (2026-12-12). Only the ones not in Foundry yet are listed here;
# the reload adds a crossing only if it is missing.
LINKS = [
    {"name": "Stair: centipede ladder", "kind": "door", "level": "behind", "gnd": {"trigger": [248, 333], "land": [276, 320]}, "far": {"trigger": [248, 333], "land": [220, 333]}},
]
GRID = 28
# Leaf litter on the ground level (difficult terrain), as the GM tweaked it in Foundry: the outline and the bare patches left out.
LITTER = {
    "outline": [[245, 329], [240, 175], [399, 207], [442, 183], [398, 134], [560, 150], [640, 140], [700, 125], [765, 170], [765, 232], [873, 237], [979, 230], [954, 158], [1073, 138], [1096, 173], [1120, 170], [1125, 133], [1180, 120], [1214, 152], [1260, 135], [1344, 150], [1344, 618], [1240, 622], [1215, 608], [1160, 618], [1100, 615], [1050, 625], [990, 622], [950, 628], [940, 612], [800, 614], [640, 600], [520, 598], [380, 606], [372, 540], [240, 490], [243, 366], [351, 321], [341, 292]],
    "holes": [[[736, 549], [719, 514], [748, 491], [787, 525], [937, 524], [940, 606], [800, 612], [732, 604], [731, 581]]],
}


def contours(mask, eps):
    """Closed outlines of a mask: outer ones and holes, as point lists."""
    found, _ = cv2.findContours(mask, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    out = []
    for c in found:
        if cv2.contourArea(c) < 150:
            continue
        a = cv2.approxPolyDP(c, eps, True)[:, 0, :]
        if len(a) >= 3:
            out.append([[int(x), int(y)] for x, y in a])
    return out


def behind_mask():
    m = np.zeros((H, W), np.uint8)
    pts, w = TUNNEL
    cv2.polylines(m, [np.array(pts, np.int32)], False, 255, w, cv2.LINE_AA)
    for pts, w in BRIDGES:
        cv2.polylines(m, [np.array(pts, np.int32)], False, 255, w, cv2.LINE_AA)
    for (cx, cy), (rx, ry) in PLATFORMS:
        cv2.ellipse(m, (cx, cy), (rx, ry), 0, 0, 360, 255, -1)
    return (m > 127).astype(np.uint8) * 255


def main():
    behind = behind_mask()
    data = {
        "images": {"sub": "frondfall_sub.jpeg", "gnd": "frondfall_gnd.jpeg", "behind": "frondfall_behind.png",
                   "overhead": "frondfall_overhead.png"},
        "size": [W, H],
        "note": "Pixels of the pictures. Move-only walls: they stop a token, not sight. Traced by eye and by brightness.",
        "sub": json.load(open(os.path.join(ART, "frondfall-sub-lines.json"), encoding="utf-8")),
        "behind": contours(behind, 1.6),
        "links": LINKS,
        "litter": {"outline": [list(p) for p in LITTER["outline"]], "holes": [[list(p) for p in h] for h in LITTER["holes"]]},
    }
    with open(os.path.join(ART, "frondfall-walls.json"), "w", encoding="utf-8") as f:
        json.dump(data, f, separators=(",", ":"))
    if len(sys.argv) > 1:
        out = sys.argv[1]
        os.makedirs(out, exist_ok=True)
        subim = cv2.imread(os.path.join(ART, "frondfall_sub.jpeg"))
        subim = np.clip((subim / 255.0) ** 0.5 * 255, 0, 255).astype(np.uint8)
        for c in data["sub"]:
            cv2.polylines(subim, [np.array(c, np.int32)], False, (0, 255, 0), 2)
        cv2.imwrite(os.path.join(out, "ov_sub.png"), subim)
        a = np.array(Image.open(os.path.join(ART, "frondfall_behind.png")).convert("RGBA")).astype(float)
        al = a[..., 3:4] / 255
        comp = (a[..., :3] * al + np.array([40, 0, 60]) * (1 - al)).astype(np.uint8)[..., ::-1].copy()
        for c in data["behind"]:
            cv2.polylines(comp, [np.array(c, np.int32)], True, (0, 255, 0), 2)
        gnd = cv2.imread(os.path.join(ART, "frondfall_gnd.jpeg"))
        subim2 = cv2.imread(os.path.join(ART, "frondfall_sub.jpeg"))
        subim2 = np.clip((subim2 / 255.0) ** 0.5 * 255, 0, 255).astype(np.uint8)
        cell = lambda im, c, col: cv2.rectangle(im, (c[0], c[1]), (c[0] + GRID, c[1] + GRID), col, 2)
        for link in LINKS:
            far = comp if link["level"] == "behind" else subim2
            cell(gnd, link["gnd"]["trigger"], (0, 0, 255)); cell(gnd, link["gnd"]["land"], (0, 255, 0))
            cell(far, link["far"]["trigger"], (0, 0, 255)); cell(far, link["far"]["land"], (0, 255, 0))
        lit = gnd.copy()
        cv2.fillPoly(lit, [np.array(LITTER["outline"], np.int32)], (0, 200, 255))
        for h in LITTER["holes"]:
            cv2.fillPoly(lit, [np.array(h, np.int32)], (255, 0, 0))
        gnd2 = cv2.addWeighted(gnd, 0.6, lit, 0.4, 0)
        cv2.imwrite(os.path.join(out, "ov_gnd.png"), gnd)
        cv2.imwrite(os.path.join(out, "ov_litter.png"), gnd2)
        cv2.imwrite(os.path.join(out, "ov_sub2.png"), subim2)
        cv2.imwrite(os.path.join(out, "ov_behind.png"), comp)
    print({k: [len(c) for c in data[k]] for k in ("sub", "behind")})


if __name__ == "__main__":
    main()
