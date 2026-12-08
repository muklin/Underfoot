# Underfoot: concept

*History: an older direction, kept for reference. Current: `CONTEXT.md` and `docs/adr/`.*

*Status: expanded from the first pitch. Not agreed. See `docs/decisions.md`.*

## Pitch

Inch-high folk live behind the skirting boards of one human house. The house is a modern, residential one. The Players choose at Session Zero whether their Colonies live together in one Village or spread across Rooms.
Other rooms, including the Living Room, the Kitchen, the Garden, the Shed, Subterranean Basements, Attics, Bedrooms, Games Rooms have other Villages of little people.  The Colonies trade, raid and ally over the pantry routes and the warm spots, while the Household's habits (the heating, the weekly clean, the vacuum) move over all of them. 

Combat is mostly avoided because it can be very fatal: the Menace of the world (rats, cats, dogs) is the reason Colonies have Operations and not wars. Fights that are meant to be fights are Colony against Colony, or against smaller denziens, spiders and swaming ants, centipedes and mosquitos, or occasionally something truly deadly, a Rat or a Wren.

## Look and feel

- Macro photography: shallow focus, dust in sunlight, a crumb as a boulder. Giant legible clutter: every object readable at a glance (a mug, a plug, a pencil, a dog toy).
- Scale jokes and real menace together. A fallen pencil is like a fallen tree trunk; and the cat's paw on the ground brings a roll of dread.
- Cutaway dollhouse isometric view for exploring, and includes a side-views across carpet, shelf, pipe and cable.

## The House (map)

A graph, not a street grid. Rooms are nodes, Routes are edges, Levels stack them.

- **Levels:** cellar, ground floor, upper floor, loft, garden and shed.
- **Rooms (examples):** kitchen, pantry, bathroom, living room, the airing cupboard, utility, garage, the bedroom, the hall.
- **Routes:** skirting boards, pipes, cables, vents, the stair edge, the gap under a door, the cat flap. Some close with the Household Clock (a door shut at night) or Weather (a leak, a draught).
- **Terrain inside a Room:** carpet, lino, tile, wood, shelf, soil, bath, sink. Each changes movement and cover, as Terrain does elsewhere.
- **Guild Wars mapping:** a Room is a District, a Route is a street between Districts, the Colony's Nook is its HQ, a Room's sub-spaces (the cutlery drawer, under the fridge) are Sites. This is a proposal; the house world is a new world implementation (`decisions.md`, 4).

## Weather

Weather is the house, not the sky. The Household Clock and the real Weather both drive it.

| Guild Wars Weather | Underfoot                                                                  |
| ------------------ | -------------------------------------------------------------------------- |
| Sun / clear        | Sunlight through glass: warm spots on sills; dazzle                        |
| Rain               | Rain on windows: gutters overflow, damp spreads, the garden Route floods   |
| Fog                | Steam from the kettle, shower or dishwasher                                |
| Snow / cold        | Heating season starts or fails: radiators are warm spots, cold rooms close |
| Dust               | The clean: dust cloud, the broom, the vacuum                               |
| Extreme            | A leak, a power cut, a party                                               |

A forecast is the family's calendar pinned on the fridge: a Colony that can read it knows when the vacuum is coming.

## Threats

Month-scale Big Events are the Household Clock's, not any Colony's enemy: the spring clean, the vacuum, the exterminator, the move-out, a new puppy, a new baby (everything moves), a house guest. Daily Threats are creatures with a Menace: ant trails, spider webs, mould, a rat, the cat. Each has a pattern the Folk can learn and plan around.

## Operations

Operations (what a Colony does between sessions) become: raid the pantry, cross the cat's hallway, plant a seed tray, tap the radiator pipe, strip a lost watch for Cogs, build a ladder up the sofa. The tier and the DC come from the Operation's risk against the Menace and the Household Clock that day.

## Colonies and Spirits (examples to seed Session Zero)

| Room                      | Spirit           | Leaning            |
| ------------------------- | ---------------- | ------------------ |
| Kitchen behind the cooker | the Hearth       | Fighter, Barbarian |
| Airing cupboard           | the Pilot Light  | Druid              |
| Under the stairs          | the Cuckoo Clock | Rogue              |
| Garden shed               | the Weathervane  | Ranger             |
| The loft                  | the Dust         | any                |

They are suggestions only; Session Zero picks the real ones from what the Players choose.

## Encounters

- **Colony against Colony** (Raids, defending a Route, a Warm spot): two sides.
- **Colony against Menace** (a creature that hunts): usually an escape or a trap, not a duel.
- **Boss fights and set pieces:** Foundry, run by the standing DM.
- **Small skirmishes:** platformer combat service *(open, decision 4)*.

## Session shape *(open)*

Session Zero: class picks, histories (the notes' "weird questions" about other Colonies), threat and boon pairs, the Nook. Each Month after: a planning session (announce Operations), then Encounters played, then results written to the save. Details in the `session-zero` and `session-prep` skills.
