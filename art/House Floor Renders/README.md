# House Floors

Cutaway renders of the Laurel Grove house, raw input for the painterly pass (see `../cues.md`).

- `00_Exploded` — four levels pulled apart: Garden, Subfloor, Ground floor, Bedrooms. Angled view, not a map.
- `01_Garden` — the backyard down the hill: terrain, bush, piles under the house, boardwalk, front yard. `Garden_Site`, `_Backyard`, `_Front_Yard`, `_Boardwalk` show the garden level alone; `_Front_Deck` and `_West_Deck_and_Stairs` show the decks with the garden below. Trees that would hide a path, stair, bench, handrail or deck are left out.
- `02_Subfloor` — lower level: office and deck.
- `03_GroundFloor` — overview plus each room.
- `04_Bedrooms` — first floor: overview plus each room.

Room views: camera straight down, north up (plan up), 1920x1080, flat even light, walls cut 1.25 m above the floor, ceilings and roofs removed. Each stair shows on every level it joins.
Exploded view: 2560x1440.

Notes
- Heights are assumed (floor to floor 2.6 m, walls 2.44 m); no section drawing exists.
- The office's position under the house is a guess.
- Garden planting is seeded (20260203), not surveyed. Terrain is the GIS-mapped `ground` object; positions of the boardwalk, tanks, vegetable bed and front fence are approximate.
- Furniture is loose and from listing photos. Textures are flat stand-ins.

Made by `K:\Projects\LaurelGrove\scripts\blender\render_floors_all.py` from `models/house.blend` (temporary scene, working scene untouched).

## 05_World_Map
Campaign world map: the four levels as separate cutaway islands, none stacked. 1920x1080, one scale for all four.
- `World_Map.png` clean (input for the painterly pass); `World_Map_labelled.png` with level, room and way-between-levels labels.
- `layers/` each level alone, transparent background.
- Same compass on all four: seen from the north-west, 36 degrees above level, street to the upper right.
- Each stair is shown on every level it joins. The neighbour's side past the front gate runs off the right edge.
- Trees are shown unless they hide a path, stair, bench, handrail or garden feature.

Made by `world_map.py` (layers) then `compose_world_map.py` (layout, labels) in the same scripts folder.
