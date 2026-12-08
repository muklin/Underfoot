# Open decisions

Two. Each has the options, what it costs, and a recommendation. When one is settled, write an ADR in `docs/adr/` and delete it from here. Numbers stay fixed; 1 and 2 are settled in `docs/adr/0001-one-party-one-standing-dm.md`.

## 3. How many classes?

Today's list: Rogue, Ranger, Barbarian, Druid, Fighter.

| | Fixed five | Cut to two or three | Open pick, world built around it |
|---|---|---|---|
| World | Same for any table | Tight, hand-made theme | Different house per table |
| Prep | Least | Little | Session Zero must generate |
| Replay | Low | Low | High |
| Risk | Unused classes | Players locked out | Needs generator and rules to be ready |

**Recommendation: open pick at Session Zero from the five, minimum three distinct picks across the table, world built from the picks** (skill `world-from-picks`). Each pick weights the House:

- Rogue: locks, vents, the Household's valuables, a thieves' economy in the pipes.
- Ranger: pantry trails, the garden edge, tracking Menace.
- Barbarian: the shed and garage, brute Routes, the loud places.
- Druid: houseplants, damp, mould, the airing cupboard garden.
- Fighter: the Colony line: Routes to hold, doors to guard, Raid targets.

The five are small enough to leave open. Cutting them buys little and costs the Player their choice.

## 4. How much Guild Wars app?

| | Pure Foundry | Between-session layer | Live app too |
|---|---|---|---|
| In the session | Foundry | Foundry | Foundry plus app on screen |
| Between sessions | Spreadsheet/chat | App: Operations, Weather, Household Clock, Tenders | Same |
| Build cost | None | Moderate: reuse the orchestrator with an Underfoot pack | High |
| Fits table direction | Partly | Yes (`docs/reference/foundry-table-direction.md`) | Not wanted there |

The existing split makes the middle option cheap: the Household Clock, Weather, Operations, the Encounter board and Tender already live in `gw-orchestrator`, and a game pack picks the service behind each slot. Underfoot would need:

- A **house world** service: Rooms and Routes as a graph with levels, instead of the city's Groundplane. Its contract is the same `world.*` messages where they make sense; `world.dig` and the manifold audit may not apply to a room graph (decision for later).
- A **pack** (`packs/underfoot.json`) naming the combat, world, build and character services and profiles.
- A **combat choice per Encounter**: the platformer service for small skirmishes, Foundry for bosses. That is the same swap the contract was built for, applied to one Encounter instead of one game.

**Recommendation: start pure Foundry for Session Zero and Month one, run the Household Clock and Operations by hand, then add the between-session layer once the table has played one Month.** What the table is actually tired of doing by hand tells you which service to build first. A live app is not recommended: it competes with the table for attention.
