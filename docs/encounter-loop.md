# Encounter loop

How a weekly session runs and how content keeps ahead of it. Terms: `../CONTEXT.md`. Agreed by grilling, 2026-12-07. The tools it needs are not built unless marked.

## Two kinds of Encounter

| | Mission Encounter | Random Encounter |
|---|---|---|
| Comes from | a Mission Players joined, or voted for | the Encounter draw (`deck/rules.md`) |
| Prepared | between sessions | not at all; drawn at the table |
| Map | the Mission's own Scenes | a fitting Scene, else the Room kind's stock map |

## The loop

1. **Play an Encounter**, Mission or random: the GM chooses.
2. **Encounter Closure.**
3. Back to 1.

With time left in a session: send the Pitch vote and play a random Encounter. Build the winner during the week.

## Encounter Closure

One GM-only window in Foundry, top to bottom:

1. Hand any Boon won to a Player's hand. *(Built, on the cards window.)*
2. Bring the Home scene up to date:
   - Missions: known, current, finished
   - places found: reveal hotspots *(hotspots built)*
   - status notes
   - counters the GM names, each shown to Players or not
3. Decide what is next, privately: Pitch vote, Danger check, or Start Encounter *(Start Encounter built)*.

If this ends a Mission successfully, the party gains a character level (`adr/0006-levels-from-missions-not-xp.md`).

## New Random Encounter

*Built (`foundry-module/underfoot/README.md`).* From a place's Missions list, for a group passing through: three cards (a Threat, a Threat modifier and a Boon, `adr/0009-three-cards-a-threat-modifier.md`). The GM sees them and plays them now (with a chosen or random map), keeps them in their hand, or discards them. Playing adds the foes of the Threat and a line at the top of the Schedule. Double-click sets up the combat (not started); ending it opens the reward dialog (Boon, then XP or Guild Points, per question 8) and removes the map. It draws from all cards and leaves the Deck and Encounter stack alone, unlike the Encounter draw.

## Missions and the Schedule

*Built (`foundry-module/underfoot/README.md`).*

- The GM lists Missions at a Hotspot. A Player joins there.
- Each Mission says how many Players it needs, one or more.
- Its first Encounter joins the Schedule when the first Player joins. When that is played, the next joins at the end. Players see no further ahead. Confirmed Encounters (all Players in) sit above pending ones, newest at the bottom. The GM may reorder at any time.
- The Schedule is painted on the Home scene, where a Player can join or leave; the GM reorders in its window.
- Players who are not in an Encounter are invited to run its foes (`adr/0008-missions-are-joined.md`).

## Pitch vote

*Built: **Pitch vote** button in the token tools (`foundry-module/underfoot/README.md`).*

- The GM sets up the options before sending: new Pitches, or old ones ticked from the private list.
- A Pitch is a title and a few lines. Nothing is built until it wins.
- One vote each. The GM picks open or secret when sending.
- It closes when every connected Player has voted, or when the GM says.
- The GM breaks ties.
- Losing Pitches stay in the list, to edit or delete.
- The GM can call it at any time; best before the current Mission ends, to leave time to build.
- The same window asks a Yes/No question. It leaves the Pitches alone.

## Random Encounters

**Danger check**, for night, camp, travel, ambush:

| Mood | Chance |
|---|---|
| Quiet | 1 in 6 |
| Uneasy | 1 in 3 |
| Dangerous | 1 in 2 |

Seeded. The GM may overrule. A yes starts an Encounter draw. The GM may also start one without a check.

**No map:** each Room kind gets a stock map, made ahead over time.

## Preparing a Mission

Between sessions, with AI, over up to a week or two:

1. Storyline.
2. Maps, imported with floors and walls.
3. Creatures and other people placed in their Encounters.
4. Other challenges.

Each Scene follows `scene-workflow.md`. Its 15-minute build is also the exception for use mid-session, when Players head somewhere unplanned and no stock map will do.

## Open

- Guild Points: depends on `../CONTEXT.md`, question 8.
- Who gets a Boon when several Players take part. The GM chooses for now.
- Whether Players who did not join a Mission gain its level.
- Until a Room kind has its stock map, an Encounter there is described aloud *(proposed)*.

## To build

| Tool | Needs |
|---|---|
| Closure window | gathers the steps above |
| Home scene Missions and counters | Status and Missions journals exist |
| Danger check | seeded, three moods |
| Stock maps | content, one per Room kind |
