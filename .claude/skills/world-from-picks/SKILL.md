---
name: world-from-picks
description: Build Underfoot's House from the Session Zero brief: Rooms, Routes, Warm spots, Nooks, threat and boon deck, Big Event calendar, weighted by the Players' class picks. Use after Session Zero, or to regenerate the House from a new seed.
---

# World from picks

Input: `docs/sessions/00-session-zero.md` (the brief). Output: `docs/sessions/01-house.md`, a plain description the facilitator can read, plus the seed. If the brief has no seed, ask for one; never invent one without writing it down.

Read `CONTEXT.md` (Room, Route, Nook, Warm spot, Household Clock, Big Event) and `docs/archive/concept.md` first.

## Steps

1. **Size.** Rooms = Colonies × 2, at least 6. Levels = Rooms / 4, rounded up, at most 5. Every Room is on a Route to at least two others; the graph is connected.
2. **Weights from picks.** For each distinct Leader class chosen, raise these odds in the Room and Route draw:
   - Rogue: vents, locks, valuables, pipe networks.
   - Ranger: pantry, garden edge, creature trails.
   - Barbarian: shed, garage, loud and heavy Routes.
   - Druid: plants, damp, mould, the airing cupboard garden.
   - Fighter: chokepoints, doors, Routes worth holding.
   A class nobody picked is not removed. It only loses its weight.
3. **Nooks.** Put each Colony's Nook where it chose. Shared Village: all Nooks in one Room. Spread: no two share a Room unless both asked to. Draw other Villages from `docs/world/village-styles.md`.
4. **Warm spots.** One per Colony, plus one more than the number of Colonies: more spots than a Colony can hold alone, fewer than all of them can.
5. **Household Clock.** Make a calendar for one Month (see `CONTEXT.md`): who is home each Day, when the heating changes, the weekly clean, one Big Event. Put the Big Event where a Colony that watches the clock can see it three Days before.
6. **Encounter stack.** Run `node tools/deck.mjs check` and report cards per Room. Draws follow `docs/deck/rules.md`. Do not tell the Players who picked which card.
7. **Hooks.** Write three hooks of four sentences or less, each built on a hope or fear in the brief.
8. **Audit.** Check: connected graph, every Colony reaches a Warm spot, no Route is closed on Day one in both directions at once, a Big Event is readable in advance. Report what failed.

## Rules

- The generator is deterministic given the seed. Say the seed in the output.
- Write only the House. Do not edit CONTEXT.md, the brief, or the Guild Wars repos.
- Colonies stay rivals. Do not write a shared Colony.
- If a Menace sits on a Route a Colony must use on Day one, soften it. Underfoot is hard, not unfair.
