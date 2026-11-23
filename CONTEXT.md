# Underfoot

A tabletop game for 4-5 Players: inch-high folk living in a human house. Played weekly in Foundry VTT. The Guild Wars Table layer, if used, runs between sessions. This file is the language of the game. The general Guild Wars terms (Guild, Patron, Token, Encounter, Tender, Session, Month, Weather, Operation...) are in `docs/reference/guild-wars-table-CONTEXT.md` and are used here unchanged unless this file renames them.

**Status:** concept. Four decisions are open (`docs/decisions.md`). Anything marked *(open)* below depends on them.

## Standing constraints (inherited, not up for debate here)

- A Player controls exactly one Guild. There are 3-5 rival Guilds per table (one per Player), never one shared Guild.
- Every Encounter has 2+ sides. The Encounter Master is a Player not involved in it.
- Randomness is always seeded. Never `Math.random`.
- If the Guild Wars world is used, ground changes are audited and the ground stays manifold.

## Language

**Folk**:
The inch-high people. Ordinary player-character races at their normal rules size; the *world* is what is big. See Scale.
_Avoid_: minis, tinies, shrunk humans

**Colony**:
Underfoot's name for a Guild, in text a Player reads. In contracts, saves and code it stays `guild`. One Colony per Player.
_Avoid_: party (a Colony is not a party, see decision 1), tribe, clan

**Household**:
The humans, pets and the house's own machinery. Never a Player, never a Guild, never negotiates. It is Weather made of habits: a schedule that Colonies read, plan around and sometimes break.
_Avoid_: the DM, the world, NPCs (a Household member is not an NPC; it has no stat block until it is a Threat)

**House**:
The whole map: one house and its garden, as a graph of Rooms joined by Routes, on several Levels. The house is the dungeon; modern objects are the furniture.
_Avoid_: dungeon, level (a Level is a floor of the House)

**Room**:
The Underfoot kind of District: a space with a use (kitchen, pantry, bathroom, garage) and the Terrain a Colony can stand on (carpet, lino, tile, shelf, soil). Each Colony lives in a Room's nook.
_Avoid_: zone, area

**Route**:
A way between Rooms the Folk can use: skirting board, pipe, cable run, vent, stairs edge, the gap under a door. The Underfoot kind of street. Some Routes are only open by Weather or by the Household's schedule.
_Avoid_: path, corridor

**Nook**:
Where a Colony's HQ is: behind the skirting board, in the airing cupboard, under the sink. Chosen in Session Zero.
_Avoid_: base, den

**Warm spot**:
A place that is warm and dry only some of the year: the radiator, sunlit sill, back of the fridge. Colonies fight for them. Heating season and sunlight move them.
_Avoid_: resource node

**Household Spirit**:
The Underfoot kind of Patron. Each Colony's is a different one: the Hearth, the Pilot Light, the Cuckoo Clock, the Dust. Wants its Colony to thrive, has no power over the Household.
_Avoid_: god, ghost

**Household Clock**:
The Household's schedule as a seeded calendar: who is home, when the heating goes on, the weekly clean, the monthly big clean, holidays, a new pet. Readable in advance by Folk who watch it. Drives Weather and Month-scale Threats.
_Avoid_: timer, event deck

**Big Event**:
A Month-scale Threat that comes from the Household Clock and is not an enemy: the vacuum cleaner, the spring clean, the exterminator, the move-out. No Colony fights it; they prepare or flee. It hits every Colony at once.
_Avoid_: boss (a boss is a Foundry Encounter)

**Menace**:
How dangerous a creature is by its real size against the Folk. A rat, a cat, a dog are a Menace of the world: avoided, lured, never casually fought. A spider or an ant is fightable.
_Avoid_: CR (CR still exists as the rules number; Menace is what makes a creature feel wrong to fight)

**Raid**:
A Colony's Operation against another Colony, or against a Household store (the pantry, the biscuit tin). Raiding another Colony is an Encounter with two sides.
_Avoid_: attack, heist (a heist is one kind of Raid)

## Scale

*(proposed, not yet agreed)* One inch of the real world is six feet of play: **72 to 1**. A Folk is a normal Medium creature; the house is enormous. Foundry keeps its 5-foot squares. A 30 cm book is a 70-foot wall. A house spider is a Small beast; a wolf spider is a Large one. A rat is Gargantuan. A cat is far past it. The scale rule is `.claude/skills/scale-check`.

## Play (shape, subject to the open decisions)

- Between sessions: Colonies plan Operations; Household Clock ticks; Weather runs.
- Session night: one Encounter Master per Encounter, from Players not involved. Boss fights and large set pieces are played in Foundry. Smaller skirmishes may be resolved in the side-view platformer combat service *(open, decision 4)*.
- Session Zero builds the world around what the Players pick *(open, decision 3)*.

## Not in scope

- Real-world accuracy of house plans, measurements or pest control.
- Any game that is not Underfoot. Other concepts live in `Guild-Wars-Table/docs/IDEAS/ideas.md`.
