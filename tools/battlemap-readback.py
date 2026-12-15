"""Reads the GM's floors and level transitions back from Foundry into art/Battlemaps/battlemap-foundry.json.

    python tools/battlemap-readback.py              floors and transitions of all five maps
    python tools/battlemap-readback.py --full NAME  everything about one scene, to art/Battlemaps/<name>-foundry.json

Foundry keeps the world in LevelDB and holds a lock while it runs, so the scene folder is copied (without the lock) to a temp
folder and read with the classic-level module that ships inside Foundry. Positions are picture pixels (scene offset removed).
Floors are Define Surface regions; transitions are teleport crossings, their landing squares and change-level ladder feet.
"""
import json
import os
import sys

sys.stdout.reconfigure(encoding="utf-8")
import shutil
import subprocess
import tempfile

SCENES = ("UnderFridge", "SpiderwebCorner", "Wallspace1", "Wallspace2", "Wallspace3")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORLD = os.path.join(os.environ["LOCALAPPDATA"], "FoundryVTT", "Data", "worlds", "underfoot", "data", "scenes")
APP = r"C:/Program Files/Foundry Virtual Tabletop/resources/app/node_modules/"
JS = """
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
const { ClassicLevel } = createRequire(process.argv[2])('classic-level')
const db = new ClassicLevel(process.argv[3], { valueEncoding: 'utf8', createIfMissing: false })
await db.open()
const out = {}
for await (const [k, v] of db.iterator()) out[k] = v
await db.close()
writeFileSync(process.argv[4], JSON.stringify(out))
"""


def dump():
    tmp = tempfile.mkdtemp(prefix="uf-readback-")
    db = os.path.join(tmp, "scenes")
    os.makedirs(db)
    for name in os.listdir(WORLD):
        if name != "LOCK":
            shutil.copy(os.path.join(WORLD, name), db)
    script, out = os.path.join(tmp, "dump.mjs"), os.path.join(tmp, "dump.json")
    open(script, "w", encoding="utf-8").write(JS)
    subprocess.run(["node", script, APP, db.replace("\\", "/"), out.replace("\\", "/")], check=True)
    return json.load(open(out, encoding="utf-8"))


def main():
    d = dump()
    docs = lambda prefix, sid: {k: json.loads(v) for k, v in d.items() if k.startswith(f"{prefix}{sid}.")}
    result = {"note": "Floors (Define Surface regions) and level transitions as the GM has them in Foundry, read back from the scene "
                      "database. Picture pixels (scene offset removed), 1344x756, grid 28.", "scenes": {}}
    for k, v in d.items():
        if not k.startswith("!scenes!"):
            continue
        sc, sid = json.loads(v), k.split("!")[2]
        if sc["name"] not in SCENES:
            continue
        # padding 0.25 rounded up to whole squares: 336 and 196 at 1344x756 with 28 px squares
        sx, sy = 336, 196
        levels = {i["_id"]: i for i in docs("!scenes.levels!", sid).values()}
        regs = {k2.split(".")[-1]: r for k2, r in docs("!scenes.regions!", sid).items()}
        behs = {}
        for k2, b in docs("!scenes.regions.behaviors!", sid).items():
            behs.setdefault(k2.split(".")[-2], []).append(b)

        def shape(s):
            if s["type"] == "rectangle":
                return {"type": "rectangle", "x": round(s["x"] - sx), "y": round(s["y"] - sy), "width": round(s["width"]), "height": round(s["height"]), "hole": s.get("hole", False)}
            p = s["points"]
            return {"type": "polygon", "points": [[round(p[i] - sx), round(p[i + 1] - sy)] for i in range(0, len(p), 2)], "hole": s.get("hole", False)}

        floors, transitions = [], []
        for rid in sc["regions"]:
            r = regs.get(rid)
            if not r:
                continue
            types = {b["type"]: b for b in behs.get(rid, [])}
            e = {"name": r["name"], "levels": [levels[i]["name"] for i in r["levels"] if i in levels],
                 "elevation": [r["elevation"]["bottom"], r["elevation"]["top"]], "shapes": [shape(s) for s in r["shapes"] if s["type"] in ("rectangle", "polygon")]}
            if "defineSurface" in types:
                e["surface"] = {a: types["defineSurface"]["system"][a] for a in ("placement", "move", "sight")}
                floors.append(e)
            elif "teleportToken" in types or "changeLevel" in types or r["name"].startswith("Landing"):
                e["kind"] = "landing" if r["name"].startswith("Landing") else "teleport" if "teleportToken" in types else "change-level"
                if "teleportToken" in types:
                    e["destinations"] = types["teleportToken"]["system"]["destinations"]
                transitions.append(e)
        result["scenes"][sc["name"]] = {"levels": {l["name"]: [l["elevation"]["bottom"], l["elevation"]["top"]] for l in levels.values()},
                                        "floors": floors, "transitions": transitions}
        print(sc["name"], "floors", len(floors), "transitions", len(transitions))
    path = os.path.join(ROOT, "art", "Battlemaps", "battlemap-foundry.json")
    json.dump(result, open(path, "w", encoding="utf-8"), separators=(",", ":"), ensure_ascii=False)
    print("wrote", path)
    return result


def full(name):
    """Everything about one scene as the GM has it: levels (heights, pictures, what each can see), walls, regions with their
    behaviours. Picture pixels. Written to art/Battlemaps/<name>-foundry.json (lower case; Frondfall to art/Villages/Frondfall), for a scene the GM calls done."""
    d = dump()
    docs = lambda prefix, sid: {k: json.loads(v) for k, v in d.items() if k.startswith(f"{prefix}{sid}.")}
    for k, v in d.items():
        if not k.startswith("!scenes!"):
            continue
        sc, sid = json.loads(v), k.split("!")[2]
        if sc["name"] != name:
            continue
        sx, sy = 336, 196
        levels = {i["_id"]: i for i in docs("!scenes.levels!", sid).values()}
        lname = lambda ids: [levels[i]["name"] for i in ids if i in levels]
        behs = {}
        for k2, b in docs("!scenes.regions.behaviors!", sid).items():
            behs.setdefault(k2.split(".")[-2], []).append({"type": b["type"], "name": b.get("name", ""), "system": b["system"], "disabled": b.get("disabled", False)})

        def shape(s):
            if s["type"] == "rectangle":
                return {"type": "rectangle", "x": round(s["x"] - sx), "y": round(s["y"] - sy), "width": round(s["width"]), "height": round(s["height"]), "hole": s.get("hole", False)}
            if s["type"] == "polygon":
                p = s["points"]
                return {"type": "polygon", "points": [[round(p[i] - sx), round(p[i + 1] - sy)] for i in range(0, len(p), 2)], "hole": s.get("hole", False)}
            return {"type": s["type"]}

        walls = {w["_id"]: w for w in docs("!scenes.walls!", sid).values()}
        regs = {k2.split(".")[-1]: r for k2, r in docs("!scenes.regions!", sid).items()}
        out = {
            "note": f"{name} as the GM left it in Foundry. Picture pixels (scene offset {sx},{sy} removed), grid {sc['grid']['size']}.",
            "scene": {"name": sc["name"], "width": sc["width"], "height": sc["height"], "padding": sc["padding"], "grid": sc["grid"], "backgroundColor": sc.get("backgroundColor"),
                      "tokenVision": sc.get("tokenVision"), "environment": sc.get("environment")},
            "levels": [{"name": l["name"], "bottom": l["elevation"]["bottom"], "top": l["elevation"]["top"], "background": l["background"]["src"],
                        "foreground": l["foreground"]["src"], "canSee": lname(l["visibility"]["levels"])} for l in sorted(levels.values(), key=lambda l: l["sort"])],
            "walls": [{"c": [round(w["c"][0] - sx), round(w["c"][1] - sy), round(w["c"][2] - sx), round(w["c"][3] - sy)], "levels": lname(w.get("levels", [])),
                       "move": w["move"], "sight": w["sight"], "light": w["light"], "sound": w["sound"], "door": w.get("door", 0)} for w in (walls[i] for i in sc["walls"] if i in walls)],
            "regions": [{"name": r["name"], "levels": lname(r["levels"]), "elevation": [r["elevation"]["bottom"], r["elevation"]["top"]], "shapes": [shape(s) for s in r["shapes"]],
                         "behaviors": behs.get(r["_id"], []), "color": r.get("color")} for r in (regs[i] for i in sc["regions"] if i in regs)],
        }
        folder = os.path.join("art", "Villages", name) if name == "Frondfall" else os.path.join("art", "Battlemaps")
        path = os.path.join(ROOT, folder, f"{name.lower()}-foundry.json")
        json.dump(out, open(path, "w", encoding="utf-8"), separators=(",", ":"), ensure_ascii=False)
        print(name, "levels", len(out["levels"]), "walls", len(out["walls"]), "regions", len(out["regions"]), "->", path)
        return out


if __name__ == "__main__":
    import sys
    if len(sys.argv) > 2 and sys.argv[1] == "--full":
        full(sys.argv[2])
        sys.exit()
    res = main()
    for n, s in res["scenes"].items():
        for t in s["transitions"]:
            sh = t["shapes"][0] if t["shapes"] else {}
            print(f"  {n}: {t['kind']:12} {t['name'][:68]:68} {sh.get('x')},{sh.get('y')}")
        for f in s["floors"]:
            print(f"  {n}: floor {f['name'][:40]:40} levels={f['levels']} shapes={len(f['shapes'])}")
