"""Deck: levels, floors, difficult terrain, walls and ladders for the scene "Deck" (1920x1080, 50 px squares), as a block for the reload macro.

    python tools/deck-plan.py            writes art/Battlemaps/deck-plan.json and the DECK block in Data/underfoot/finish.js
    python tools/deck-plan.py --check    also writes an overlay picture to art/Battlemaps/deck-overlay.png

Levels (the GM, 2026-12-15): 1 Planking 0-10 (the wood), 2 Grass 10-30, 3 Fence rail 30-40. The picture is one image on level 1.
Positions are picture pixels. The grass is traced by colour; the leaf pile and the rails are by eye.
"""
import json
import os
import re
import sys

import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(os.environ["LOCALAPPDATA"], "FoundryVTT", "Data")
PICTURE = os.path.join(DATA, "Scenes", "deck", "deck.webp")
W, H = 1920, 1080
TOP = 178          # where the planking starts under the north rail

# the pile of dead leaves and twigs, by eye
LEAF = [[500, 379], [564, 357], [629, 371], [686, 374], [743, 364], [779, 379], [757, 471], [800, 521], [857, 550], [871, 600], [836, 636],
        [793, 650], [789, 743], [743, 714], [671, 700], [629, 671], [586, 614], [543, 600], [529, 543], [507, 471]]
# the bottom rail of the fence, 30 ft up: the strip along the top, and the strip down the left of the planking
RAIL_NORTH = [[375, 150], [W, 148], [W, TOP], [375, TOP]]
RAIL_WEST = [[225, 270], [268, 270], [268, H], [225, H]]
# the foot of each ladder up to the north rail (the little rung pieces at x 648 and x 1405), on the planking just under it
LADDERS = [{"name": "Ladder: north rail west", "foot": [623, 182]}, {"name": "Ladder: north rail east", "foot": [1380, 182]}]
# a movement-only wall round the planking: down the left side, round the post in the corner, along the north rail
BOUNDARY = [[272, H], [272, 300], [335, 255], [375, 185], [375, TOP], [W, TOP]]


def grass():
    im = cv2.imread(PICTURE)
    h, s, v = cv2.split(cv2.cvtColor(im, cv2.COLOR_BGR2HSV))
    m = ((h >= 28) & (h <= 48) & (s > 120) & (v > 60)).astype(np.uint8) * 255
    m[:TOP] = 0
    m[:, :700] = 0
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (25, 25)))
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (31, 31)))
    cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    out = []
    for c in cs:
        if cv2.contourArea(c) < 20000:
            continue
        pts = [[int(x), max(int(y), TOP)] for x, y in cv2.approxPolyDP(c, 10, True)[:, 0, :]]
        out.append(sorted_ring(pts))
    return sorted(out, key=lambda r: min(p[0] for p in r))


def sorted_ring(pts):
    return pts


def plan():
    return {
        "name": "Deck", "size": 50,
        "levels": [
            {"key": "plank", "name": "1 Planking", "bottom": 0, "top": 10, "sees": []},
            {"key": "grass", "name": "2 Grass", "bottom": 10, "top": 30, "sees": ["plank"]},
            {"key": "rail", "name": "3 Fence rail", "bottom": 30, "top": 40, "sees": ["grass", "plank"]},
        ],
        "grass": grass(), "leaf": LEAF, "railNorth": RAIL_NORTH, "railWest": RAIL_WEST, "boundary": BOUNDARY, "ladders": LADDERS,
    }


def overlay(p, path):
    im = cv2.imread(PICTURE)
    for g in p["grass"]:
        cv2.polylines(im, [np.array(g)], True, (0, 0, 255), 3)
    cv2.polylines(im, [np.array(p["leaf"])], True, (255, 0, 255), 3)
    for r in (p["railNorth"], p["railWest"]):
        cv2.polylines(im, [np.array(r)], True, (255, 255, 0), 3)
    cv2.polylines(im, [np.array(p["boundary"])], False, (0, 255, 0), 3)
    for ld in p["ladders"]:
        x, y = ld["foot"]
        cv2.rectangle(im, (x, y), (x + 50, y + 50), (0, 128, 255), 3)
    cv2.imwrite(path, im)


DONE = True   # the GM called the Deck done (2026-12-15): the DECK block is taken out of finish.js and not put back


def main():
    p = plan()
    json.dump(p, open(os.path.join(ROOT, "art", "Battlemaps", "deck-plan.json"), "w"), separators=(",", ":"))
    if "--check" in sys.argv:
        overlay(p, os.path.join(ROOT, "art", "Battlemaps", "deck-overlay.png"))
    fin = os.path.join(DATA, "underfoot", "finish.js")
    text = re.sub(r"// DECK BEGIN.*?// DECK END\n", "", open(fin, encoding="utf-8").read(), flags=re.S)
    block = "" if DONE else "// DECK BEGIN" + chr(10) + open(os.path.join(ROOT, "tools", "deck-reload.js"), encoding="utf-8").read().replace("__PLAN__", json.dumps(p, separators=(",", ":"))) + "// DECK END" + chr(10)
    open(fin, "w", encoding="utf-8").write(text.rstrip(chr(10)) + chr(10) + block)
    print({"grass": [len(g) for g in p["grass"]], "leaf": len(p["leaf"])})


if __name__ == "__main__":
    main()
