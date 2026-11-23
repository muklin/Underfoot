# Open decisions

Four. Each has the options, what it costs, and a recommendation. When one is settled, write an ADR in `docs/adr/` and delete it from here. Settle them in order: 1 changes 2, 3 and 4.

## 1. Classic party or Guild?

| | A. Rival Colonies (Guild) | B. One shared party | C. Rival Colonies under one Household |
|---|---|---|---|
| Players | Each runs a Colony; 4-5 Colonies | All play one team of heroes | A, plus a shared threat that hits all |
| Who runs the table | Rotating Encounter Master | One DM | Rotating Encounter Master |
| Fits the concept text | Yes: "colony raiding colony", a Patron each | Loses rival towns and Patrons | Yes, and gives the Household teeth |
| Fits existing code | Fully (one Guild per Player, 3-5 Guilds) | Breaks the standing rule | Fully |
| Risk | Pure PvP can sour a friendly table | Becomes another dungeon crawl | More to run |

**Recommendation: C.** Rival Colonies is what the concept already describes and what the game's rules require. The Household Clock supplies the shared pressure (the vacuum cleaner, the heating going off) so the table can also cooperate, ally, and lose together. Raids stay real; the Household is why a truce is sometimes the right move.

Cheap test before committing: ask the table "would you rather win, or survive the spring clean?" If the answer is "both", it is C.

## 2. Party-led or DM-led?

A standing DM conflicts with the rule that the Encounter Master is a Player not involved in the Encounter. A fully DM-led game would need that DM to sit outside every Colony.

| | Party-led | DM-led | Mixed |
|---|---|---|---|
| Prep | Players write threat and boon pairs (see `docs/reference/party-led-play-notes.md`) | One person prepares everything | Small DM prep, big Player input |
| Encounter Master | Rotates by Tender | The DM | Rotates; DM runs the Household |
| Weight on the one person | None | All of it | Moderate |

**Recommendation: party-led, with the Household run by the seeded clock and not by a person.** Players supply the world's threats and boons in matched pairs (the notes' method); the Household Clock draws from them by seed; the Encounter Master runs only the Encounter in front of them. Nobody is the permanent DM, so nobody sits out of Colony play. If one Player really wants to DM, they can run the Household and no Colony: that is a table choice, not a rules change.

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
