# House Floors

Cutaway renders of the Laurel Grove house, raw input for the painterly pass (see `../cues.md`).

- `00_Exploded` — four levels pulled apart: Garden, Subfloor, Ground floor, Bedrooms. Angled view, not a map.
- `01_Garden` — the backyard down the hill: terrain, bush, piles under the house, boardwalk, front yard. `Garden_Site`, `_Backyard`, `_Front_Yard`, `_Boardwalk` show the garden level alone; `_Front_Deck` and `_West_Deck_and_Stairs` show the decks with the garden below.
- `02_Subfloor` — lower level: bedroom and deck.
- `03_GroundFloor` — overview plus each room.
- `04_Bedrooms` — first floor: overview plus each room.

Room views: camera straight down, north up (plan up), 1920x1080, flat even light, walls cut 1.25 m above the floor, ceilings and roofs removed.
Exploded view: 2560x1440.

Notes
- Heights are assumed (floor to floor 2.6 m, walls 2.44 m); no section drawing exists.
- The lower bedroom's position under the house is a guess.
- Garden planting is seeded (20260203), not surveyed. Terrain is the GIS-mapped `ground` object; positions of the boardwalk, tanks, vegetable bed and front fence are approximate.
- Furniture is loose and from listing photos. Textures are flat stand-ins.

Made by `K:\Projects\LaurelGrove\scripts\blender\render_floors.py` from `models/house.blend` (temporary scene, working scene untouched).
